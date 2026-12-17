/* Lucky City · economy.js
   The single player wallet. Every game, job and reward goes through here, so balance checks,
   statistics, history and XP stay consistent. All currency is fictional. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const C = () => LC.CONFIG;
  const S = () => LC.state;

  function touchPeaks() {
    const w = S().wallet;
    if (w.balance > w.peakBalance) w.peakBalance = w.balance;
    const nw = Economy.netWorth();
    if (nw > w.peakNetWorth) w.peakNetWorth = Math.round(nw);
  }

  /* Other modules (stocks, businesses, property) register what they own so net worth counts it once.
     value() = market value of what is owned; debt() = loans against it. */
  const assets = [];

  /* Ledger: every dollar that enters or leaves the wallet is recorded once, under one category.
     Moving money to and from the vault is internal and isn't recorded. So at any time:
     wallet + vault = ledger.opening + sum(in) - sum(out). Tests check this identity. */
  const LEDGER_IN = ["wages", "rewards", "casino", "income", "dividends", "sales", "stockSales", "refund"];
  const LEDGER_OUT = ["casino", "stocks", "businesses", "property", "upkeep", "loans", "payroll"];
  function record(dir, cat, amount) {
    const L = S().ledger;
    if (!L || !(amount > 0)) return;
    const book = dir === "in" ? L.in : L.out, list = dir === "in" ? LEDGER_IN : LEDGER_OUT;
    if (!list.includes(cat)) cat = dir === "in" ? "refund" : "upkeep";
    book[cat] = (book[cat] || 0) + Math.round(amount);
    L.n += 1; L.last = Date.now();
  }

  const Economy = (LC.Economy = {
    balance: () => S().wallet.balance,
    vault: () => S().wallet.vault,
    LEDGER_IN, LEDGER_OUT, record,
    registerAsset(def) { if (!assets.some((a) => a.id === def.id)) assets.push(def); },
    /** Net worth broken down: cash, vault, each registered asset class, debts. Nothing is counted twice. */
    netWorthParts() {
      const w = S().wallet;
      const parts = [{ id: "cash", label: "Wallet cash", value: w.balance }, { id: "vault", label: "City Vault", value: w.vault }];
      let debt = 0;
      assets.forEach((a) => {
        let v = 0, d = 0;
        try { v = Number(a.value()) || 0; d = a.debt ? Number(a.debt()) || 0 : 0; } catch (e) { /* a broken module never breaks the wallet */ }
        parts.push({ id: a.id, label: a.label, value: v, debt: d, group: a.group || a.id });
        debt += d;
      });
      const gross = parts.reduce((x, p) => x + p.value, 0);
      return { parts, gross, debt, total: gross - debt };
    },
    netWorth: () => (assets.length ? Economy.netWorthParts().total : S().wallet.balance + S().wallet.vault),
    lifetimeEarnings: () => { const w = S().wallet; return w.gamblingWon + w.wagesEarned + w.rewardsEarned; },

    vipTier() {
      const tiers = C().vip, wag = S().wallet.totalWagered;
      let t = tiers[0];
      for (const tier of tiers) if (wag >= tier.wagered) t = tier;
      return t;
    },
    nextVipTier() {
      const tiers = C().vip, i = tiers.indexOf(Economy.vipTier());
      return tiers[i + 1] || null;
    },
    maxBet: () => Economy.vipTier().maxBet,

    /** How big a result is, for celebrations: loss | push | small | medium | big | jackpot. */
    winTier(bet, payout, tags) {
      const net = payout - bet;
      if (net < 0) return "loss";
      if (net === 0) return "push";
      const K = C().celebrate, m = bet > 0 ? payout / bet : 0;
      if ((tags && tags.includes("jackpot")) || (m >= K.jackpot && net >= K.minBigNet)) return "jackpot";
      if (m >= K.big && net >= K.minBigNet) return "big";
      if (m >= K.medium) return "medium";
      return "small";
    },

    /** Is a NEW wager of `amount` allowed? Returns { ok, reason }. `extra` = part of a round already started. */
    canBet(amount, opts) {
      opts = opts || {};
      if (!Number.isInteger(amount) || amount <= 0) return { ok: false, reason: "Choose a bet first." };
      if (!opts.extra && amount < C().minBet) return { ok: false, reason: "The minimum bet is " + LC.util.fmt(C().minBet) + "." };
      if (!opts.extra && amount > Economy.maxBet()) return { ok: false, reason: "Your table limit is " + LC.util.fmt(Economy.maxBet()) + " (" + Economy.vipTier().name + " VIP)." };
      if (amount > S().wallet.balance) return { ok: false, reason: "Not enough money. You have " + LC.util.fmt(S().wallet.balance) + "." };
      return { ok: true };
    },

    /** Take a wager out of the wallet. Returns false (and changes nothing) if it isn't allowed. */
    placeBet(game, amount, opts) {
      opts = opts || {};
      const chk = Economy.canBet(amount, opts);
      if (!chk.ok) { LC.bus.emit("bet:rejected", { game, amount, reason: chk.reason }); return false; }
      const w = S().wallet;
      w.balance -= amount;
      w.staked += amount;
      w.totalWagered += amount;
      if (!opts.extra) w.totalBets += 1;
      if (S().games[game]) S().games[game].wagered += amount;
      LC.Storage.save();
      LC.bus.emit("balance", { delta: -amount, reason: "bet" });
      return true;
    },

    /**
     * Finish a round. `bet` is the total staked this round (already taken by placeBet),
     * `payout` the total returned to the player (0 on a loss, bet on a push).
     * `tags` lets achievements and challenges react (e.g. ["blackjack"]).
     */
    settle(game, bet, payout, detail, tags) {
      bet = Math.round(bet); payout = Math.max(0, Math.round(payout));
      const st = S(), w = st.wallet, g = st.games[game], c = st.counters;
      const net = payout - bet;
      w.balance += payout;
      w.staked = Math.max(0, w.staked - bet);
      if (net > 0) { w.gamblingWon += net; if (net > w.biggestWin) w.biggestWin = net; record("in", "casino", net); }
      if (net < 0) { w.gamblingLost += -net; if (-net > w.biggestLoss) w.biggestLoss = -net; record("out", "casino", -net); }
      if (g) {
        g.rounds += 1; g.net += net;
        if (net > 0) { g.wins += 1; if (net > g.biggestWin) g.biggestWin = net; }
        else if (net < 0) g.losses += 1; else g.pushes += 1;
      }
      if (net > 0) { c.winStreak += 1; if (c.winStreak > c.maxWinStreak) c.maxWinStreak = c.winStreak; }
      else if (net < 0) c.winStreak = 0;
      touchPeaks();

      st.history.unshift({ t: Date.now(), game, bet, payout, net, detail: detail || "" });
      if (st.history.length > C().historyLimit) st.history.length = C().historyLimit;

      // Hall of fame for big wins and jackpots
      const tier = Economy.winTier(bet, payout, tags);
      if (tier === "big" || tier === "jackpot") {
        st.majorWins.unshift({ t: Date.now(), game, bet, payout, tier, detail: detail || "" });
        if (st.majorWins.length > C().celebrate.keep) st.majorWins.length = C().celebrate.keep;
      }

      // XP for playing, a little more for winning
      const X = C().xp;
      let xp = Math.round(LC.util.clamp(bet * X.perDollarWagered, X.minPerRound, X.maxPerRound));
      if (net > 0) xp += X.winBonus;
      // Night Owl hours on the city clock: more XP late at night (never different odds or payouts)
      const xpMult = LC.CityTime && LC.Clock && st.city ? LC.CityTime.casinoXp(LC.Clock.day(), LC.Clock.hourF()) : 1;
      if (xpMult > 1) xp = Math.round(xp * xpMult);

      LC.Storage.save();
      const result = { game, bet, payout, net, detail, tags: tags || [], tier, xp, xpMult };
      LC.bus.emit("balance", { delta: payout, reason: "payout" });
      LC.bus.emit("round", result);
      if (LC.Progress) LC.Progress.addXP(xp);
      return result;
    },

    /**
     * Two-step settle for animated games (slots, roulette, dice): the outcome is decided and saved
     * the moment the bet is placed, then committed when the animation ends. If the page is closed
     * mid-animation, the saved result is committed on the next load, so a reload never changes an outcome.
     */
    stage(game, bet, payout, detail, tags) {
      const a = S().active;
      a.pending = a.pending || {};
      a.pending[game] = { bet, payout, detail, tags: tags || [] };
      LC.Storage.saveNow();
    },
    commit(game) {
      const a = S().active, p = a.pending && a.pending[game];
      if (!p) return null;
      delete a.pending[game];
      if (!Object.keys(a.pending).length) delete a.pending;
      // a game can stage several rounds at once under "game:id" keys (e.g. many Plinko balls)
      return Economy.settle(game.split(":")[0], p.bet, p.payout, p.detail, p.tags);
    },
    commitAll() {
      const a = S().active, out = [];
      if (a.pending) Object.keys(a.pending).forEach((g) => { const r = Economy.commit(g); if (r) out.push(r); });
      return out;
    },

    /**
     * Money moving between the wallet and an investment (buying shares, a business, a property).
     * Not gambling and not income, so it doesn't touch win/loss stats. Returns false if unaffordable.
     */
    spend(amount, label, cat) {
      amount = Math.round(amount);
      const w = S().wallet;
      if (!(amount > 0) || amount > w.balance) return false;
      w.balance -= amount;
      record("out", cat || "upkeep", amount);
      LC.Storage.save();
      LC.bus.emit("balance", { delta: -amount, reason: "invest", label });
      return true;
    },
    /** Money coming back from an investment (sale proceeds, rent, business profit, dividends). */
    credit(amount, label, cat) {
      amount = Math.max(0, Math.round(amount));
      if (!amount) return 0;
      S().wallet.balance += amount;
      record("in", cat || "refund", amount);
      touchPeaks();
      LC.Storage.save();
      LC.bus.emit("balance", { delta: amount, reason: "invest", label });
      return amount;
    },
    touchPeaks,

    /** Money from work, rewards and challenges. `kind` = "wage" | "reward". */
    earn(amount, kind, label) {
      amount = Math.max(0, Math.round(amount));
      if (!amount) return 0;
      const w = S().wallet;
      w.balance += amount;
      if (kind === "wage") w.wagesEarned += amount; else w.rewardsEarned += amount;
      record("in", kind === "wage" ? "wages" : "rewards", amount);
      touchPeaks();
      LC.Storage.save();
      LC.bus.emit("balance", { delta: amount, reason: kind, label });
      LC.bus.emit("earn", { amount, kind, label });
      return amount;
    },

    deposit(amount) {
      amount = Math.round(amount);
      const w = S().wallet;
      if (!(amount > 0) || amount > w.balance) return false;
      w.balance -= amount; w.vault += amount;
      S().counters.vaultDeposits += 1;
      LC.Storage.save();
      LC.bus.emit("balance", { delta: -amount, reason: "vault" });
      return true;
    },
    withdraw(amount) {
      amount = Math.round(amount);
      const w = S().wallet;
      if (!(amount > 0) || amount > w.vault) return false;
      w.vault -= amount; w.balance += amount;
      touchPeaks();
      LC.Storage.save();
      LC.bus.emit("balance", { delta: amount, reason: "vault" });
      return true;
    },

    /** Broke = can't cover the minimum bet, even with the vault, and no round in progress. */
    isBroke() {
      const st = S();
      const activeRound = st.active && (st.active.blackjack || st.active.poker || st.active.pending);
      return !activeRound && st.wallet.balance < C().minBet;
    },
    isTrulyBroke() { return Economy.isBroke() && S().wallet.vault < C().minBet; },
  });

  if (typeof module !== "undefined" && module.exports) module.exports = Economy;
})(typeof window !== "undefined" ? window : globalThis);
