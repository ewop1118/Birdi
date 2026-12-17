/* Lucky City · screens.js
   Lobby dashboard, casino floor, vault, rewards, leaderboard, statistics, profile and settings. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const C = () => LC.CONFIG;
  const S = () => LC.state;
  const ic = (n, c) => LC.UI.icon(n, c);

  const GAMES = [
    { id: "plinko", name: "Neon Plinko", tag: "Arcade", desc: "Drop a ball through the pegs. 8, 12 or 16 rows, three risk levels, edges pay up to 1,000×.", edge: "≈97.5% return" },
    { id: "slots", name: "Golden Reels", tag: "Slots", desc: "Five reels, ten paylines and a Wild that pays 5,000× the line bet.", edge: "≈95% return" },
    { id: "blackjack", name: "Blackjack", tag: "Table", desc: "Beat the dealer to 21. Blackjack pays 3:2. Double and split.", edge: "Skill game" },
    { id: "roulette", name: "Roulette", tag: "Table", desc: "European single-zero wheel. Numbers, colors, dozens, columns.", edge: "97.3% return" },
    { id: "poker", name: "Video Poker", tag: "Machine", desc: "Jacks or Better. Hold, draw, and chase the Royal Flush.", edge: "Skill game" },
    { id: "dice", name: "High Roll Dice", tag: "Dice", desc: "Call the total of two dice. Long shots pay up to 34×.", edge: "96% return" },
  ];

  /* ---------- Shared bits ---------- */
  function avatar(size) {
    const name = S().profile.name || "Guest";
    const initials = name.split(/\s+/).map((s) => s[0]).join("").slice(0, 2).toUpperCase();
    return '<span class="avatar ' + (size || "") + '" style="--av:' + S().profile.color + '">' + U.esc(initials) + "</span>";
  }
  function titleName() { const t = C().titles.find((x) => x.id === S().profile.title); return t ? t.name : "Newcomer"; }
  function vipBadge() { const v = LC.Economy.vipTier(); return '<span class="vip-badge" style="--vip:' + v.color + '">' + ic("crown") + v.name + " VIP</span>"; }
  function levelBar() {
    const L = LC.Progress.levelInfo(S().xp);
    return '<div class="lvl"><div class="lvl-top"><b>Level ' + L.level + "</b><span>" + U.num(L.into) + " / " + U.num(L.need) + ' XP</span></div><div class="bar"><i style="width:' + Math.round(L.pct * 100) + '%"></i></div></div>';
  }
  function gameArt(id) {
    switch (id) {
      case "slots": return '<div class="art art-slots"><span>7</span><span>7</span><span>7</span></div>';
      case "blackjack": return '<div class="art art-bj"><i class="mini-card">A<em>♠︎</em></i><i class="mini-card red">K<em>♥︎</em></i></div>';
      case "roulette": return '<div class="art art-roulette"><i></i></div>';
      case "poker": return '<div class="art art-poker">' + ["10", "J", "Q", "K", "A"].map((r) => '<i class="mini-card">' + r + "<em>♠︎</em></i>").join("") + "</div>";
      case "plinko": return '<div class="art art-plinko">' + [0, 1, 2, 3].map((r) => "<p>" + "<i></i>".repeat(r + 2) + "</p>").join("") + '<b></b><div class="art-pk-slots"><s></s><s></s><s></s><s></s><s></s></div></div>';
      case "dice": return '<div class="art art-dice"><i class="d2d f5"></i><i class="d2d f6"></i></div>';
    }
    return "";
  }
  function gameTile(g, big) {
    const st = S().games[g.id];
    return '<a class="game-tile' + (big ? " big" : "") + (big && g.id === "plinko" ? " featured" : "") + '" href="#/' + g.id + '" data-game="' + g.id + '">' + gameArt(g.id) +
      '<div class="gt-body"><span class="gt-tag">' + g.tag + "</span><h4>" + g.name + "</h4>" + (big ? "<p>" + g.desc + "</p>" : "") +
      '<div class="gt-meta"><span>' + U.fmt(C().minBet) + "–" + U.fmtShort(LC.Economy.maxBet()) + "</span>" + (big ? "<span>" + g.edge + "</span>" : "") + (st.rounds ? "<span>" + U.plural(st.rounds, "round") + "</span>" : "") + "</div></div>" +
      '<span class="gt-play">' + ic("play") + "</span></a>";
  }

  /* =================== Lobby =================== */
  function renderLobby(el) {
    const w = S().wallet;
    const nw = LC.Economy.netWorth();
    const daily = LC.Progress.dailyAvailable(), dp = LC.Progress.dailyPreview();
    const cur = S().jobs.current ? LC.Jobs.jobDef(S().jobs.current) : null;
    const challenges = LC.Progress.ensureChallenges();
    const achInfo = LC.Stats.achievements(), achCount = achInfo.got, achTotal = achInfo.total;
    const broke = LC.Economy.isBroke();
    // greet by the city clock, the same time shown in the top bar
    const hour = LC.Clock ? LC.Clock.hourF() : new Date().getHours();
    const greet = hour < 5 ? "Burning the midnight oil" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : hour < 21 ? "Good evening" : "Out late tonight";

    el.innerHTML = '<div class="page lobby">' +
      '<section class="hero panel">' +
      '<div class="hero-left">' + avatar("xl") + '<div class="hero-id"><span class="eyebrow">' + greet + '</span><h2>' + U.esc(S().profile.name || "Guest") + '</h2><div class="hero-tags"><span class="title-tag">' + titleName() + "</span>" + vipBadge() + "</div>" + levelBar() + "</div></div>" +
      '<div class="hero-money"><span class="eyebrow">Wallet balance</span><div class="big-money" id="lobbyBalance">' + U.fmt(w.balance) + '</div><div class="money-row"><span>Net worth <b>' + U.fmt(nw) + "</b></span><span>Money earned <b>" + U.fmt(LC.Stats.money().earned) + "</b></span></div>" +
      '<div class="hero-cta">' + (broke ? '<a class="btn btn-gold btn-lg" href="#/' + (w.vault >= C().minBet ? "vault" : "broke") + '">' + (w.vault >= C().minBet ? "Withdraw savings" : "Get back on your feet") + "</a>" : '<a class="btn btn-gold btn-lg" href="#/casino">' + ic("casino") + "Enter the casino</a>") + '<a class="btn btn-ghost" href="#/jobs">' + ic("briefcase") + "Jobs</a></div></div>" +
      "</section>" +
      (LC.ClockUI ? LC.ClockUI.card() : "") +

      '<div class="lobby-grid">' +
      // Daily reward
      '<section class="card-daily panel' + (daily ? " ready" : "") + '"><div class="cd-head">' + ic("gift") + '<div><h3>Daily reward</h3><p>' + (daily ? "Day " + dp.streak + " streak bonus is ready. Claim it before city midnight" : "Next reward at city midnight, in " + nextDaily()) + "</p></div></div>" +
      '<div class="streak">' + [1, 2, 3, 4, 5, 6, 7].map((d) => '<i class="' + (d < dp.streak || (!daily && d <= dp.streak) ? "got" : d === dp.streak && daily ? "today" : "") + '">' + d + "</i>").join("") + "</div>" +
      (daily ? '<button type="button" class="btn btn-gold" data-claim-daily>Claim ' + U.fmt(dp.amount) + "</button>" : '<div class="cd-done">' + ic("check") + " Claimed today · " + U.plural(S().daily.streak, "day") + " streak</div>") + "</section>" +
      // Job
      '<section class="card-job panel"><div class="cd-head">' + ic("briefcase") + "<div><h3>Your job</h3>" +
      (cur ? "<p>" + cur.title + " · " + LC.Jobs.rankInfo(cur.id).name + "</p></div></div>" + '<div class="cj-mini"><span>' + U.plural(LC.Jobs.record(cur.id).shifts, "shift") + " worked</span><span>" + U.fmt(LC.Jobs.record(cur.id).earned) + ' earned</span></div><a class="btn btn-ghost btn-sm" href="#/work/' + cur.id + '">Start a shift</a>'
        : "<p>Unemployed</p></div></div><p class='muted small'>Jobs are your safety net. If the casino cleans you out, a paycheck gets you back in.</p><a class='btn btn-ghost btn-sm' href='#/jobs'>Visit the employment office</a>") + "</section>" +
      // Challenges
      '<section class="card-challenges panel"><div class="cd-head">' + ic("target") + "<div><h3>This week's challenges</h3><p>" + challenges.filter((c) => c.claimed).length + " of " + challenges.length + " complete · new ones " + weekReset() + "</p></div></div>" +
      '<ul class="ch-list compact">' + challenges.map(challengeRow).join("") + "</ul></section>" +
      "</div>" +

      '<div class="section-head"><h3 class="section-title">Tonight on the floor</h3><a href="#/casino" class="link">All games ' + ic("arrow") + "</a></div>" +
      '<div class="tile-row">' + GAMES.map((g) => gameTile(g)).join("") + "</div>" +

      '<div class="lobby-grid two">' +
      '<section class="panel"><div class="section-head"><h3 class="section-title">' + ic("history") + 'Recent activity</h3><a href="#/stats" class="link">History ' + ic("arrow") + "</a></div>" + LC.UI.historyList(S().history.slice(0, 6), { showGame: true, emptyTitle: "No bets yet", emptyText: "Head to the casino floor to play your first round." }) + "</section>" +
      '<section class="panel"><div class="section-head"><h3 class="section-title">' + ic("crown") + 'Top net worth on this device</h3><a href="#/leaderboard" class="link">Full board ' + ic("arrow") + "</a></div>" +
      LC.LeaderboardUI.mini() +
      '<div class="ach-mini"><span>' + ic("trophy") + "Achievements</span><b>" + achCount + " / " + achTotal + '</b><div class="bar"><i style="width:' + Math.round((achCount / achTotal) * 100) + '%"></i></div></div></section>' +
      "</div></div>";

    const btn = U.$("[data-claim-daily]", el);
    if (btn) btn.addEventListener("click", () => claimDaily(btn));
    bindChallengeClaims(el);
    if (LC.ClockUI) LC.ClockUI.paintCard(true);
  }
  /** Real time until the next city midnight (when the daily reward resets). */
  const nextDaily = () => (LC.ClockUI ? LC.ClockUI.untilMidnight() : U.untilMidnight());
  /** When this city week's challenges are replaced (Monday 12 AM on the city clock). */
  function weekReset() {
    if (!LC.CityTime || !LC.ClockUI) return "tomorrow";
    const wd = LC.CityTime.weekday(LC.Clock.day()), hours = (6 - wd) * 24 + (24 - LC.Clock.hourF());
    return "on Monday, in " + LC.ClockUI.fmtDur(LC.ClockUI.realMs(hours));
  }

  function claimDaily(btn) {
    const amt = LC.Progress.claimDaily();
    if (!amt) return;
    LC.UI.burst(btn, 30);
    LC.UI.floatText(btn, "+" + U.fmt(amt));
    LC.UI.toast("Daily reward: +" + U.fmt(amt) + ". Day " + S().daily.streak + " streak.", { title: "Reward claimed", icon: "gift", type: "gold" });
    setTimeout(() => LC.Nav.refresh(LC.Nav.current()), 50);
  }

  function challengeRow(c) {
    const def = LC.Progress.challengeDef(c.id);
    if (!def) return "";
    const prog = def.variety ? LC.Progress.bitCount(c.progress) : c.progress;
    const pct = Math.min(1, prog / def.target);
    const reward = LC.Progress.challengeReward(def);
    const progTxt = def.money ? U.fmt(prog) + " / " + U.fmt(def.target) : prog + " / " + def.target;
    return '<li class="' + (c.claimed ? "claimed" : c.done ? "done" : "") + '"><div class="ch-main"><span>' + def.text + '</span><div class="bar"><i style="width:' + Math.round(pct * 100) + '%"></i></div><small>' + progTxt + "</small></div>" +
      (c.claimed ? '<span class="ch-ok">' + ic("check") + "</span>" : c.done ? '<button type="button" class="btn btn-gold btn-sm" data-claim-ch="' + c.id + '">+' + U.fmt(reward) + "</button>" : '<span class="ch-reward">' + U.fmt(reward) + "</span>") + "</li>";
  }
  function bindChallengeClaims(el) {
    U.$$("[data-claim-ch]", el).forEach((b) => b.addEventListener("click", () => {
      const amt = LC.Progress.claimChallenge(b.dataset.claimCh);
      if (amt) { LC.UI.burst(b, 20); LC.UI.toast("Challenge reward: +" + U.fmt(amt), { icon: "target", type: "gold" }); setTimeout(() => LC.Nav.refresh(LC.Nav.current()), 50); }
    }));
  }

  /* =================== Casino floor =================== */
  function renderCasino(el) {
    const broke = LC.Economy.isBroke();
    const v = LC.Economy.vipTier(), next = LC.Economy.nextVipTier();
    el.innerHTML = '<div class="page">' +
      (LC.ClockUI ? LC.ClockUI.casinoBanner() : "") +
      '<section class="casino-hero panel"><div class="neon-sign"><span>LUCKY</span><b>CITY</b><em>CASINO</em></div>' +
      '<div class="ch-info"><p>Six games, one wallet. Your table limit is <b>' + U.fmt(v.maxBet) + "</b> as a " + vipBadge() + " member." + (next ? " Wager " + U.fmt(next.wagered - S().wallet.totalWagered) + " more to reach " + next.name + " and raise it to " + U.fmt(next.maxBet) + "." : "") + "</p>" +
      '<p class="muted small">All games use fictional money. There is no real-money gambling in Lucky City.</p></div></section>' +
      (broke ? '<div class="closed-banner panel">' + ic("lock") + '<div><b>The cashier won\'t take an empty wallet.</b><span>You need at least ' + U.fmt(C().minBet) + " to play.</span></div><a class='btn btn-gold' href='#/" + (S().wallet.vault >= C().minBet ? "vault'>Withdraw savings" : "jobs'>Get a job") + "</a></div>" : "") +
      '<div class="tile-grid' + (broke ? " disabled" : "") + '">' + GAMES.map((g) => gameTile(g, true)).join("") + "</div></div>";
  }

  /* =================== Vault =================== */
  function renderVault(el) {
    const w = S().wallet;
    el.innerHTML = '<div class="page narrow">' +
      '<section class="vault panel"><div class="vault-door" aria-hidden="true"><i></i></div>' +
      '<div class="vault-main"><span class="eyebrow">City Vault</span><h2>Keep some of it safe</h2><p class="muted">Money in the vault can\'t be bet, so a bad night can\'t touch it. Move money in and out any time, free of charge.</p>' +
      '<div class="vault-balances">' + LC.UI.stat("Wallet", U.fmt(w.balance)) + LC.UI.stat("In the vault", U.fmt(w.vault), "gold") + LC.UI.stat("Net worth", U.fmt(w.balance + w.vault)) + "</div>" +
      '<div class="vault-form"><label for="vaultAmt">Amount</label><div class="vf-row"><span class="cur">$</span><input id="vaultAmt" inputmode="numeric" autocomplete="off" placeholder="0"></div>' +
      '<div class="vf-quick"><button type="button" data-q=".25">25%</button><button type="button" data-q=".5">50%</button><button type="button" data-q="1">All</button></div>' +
      '<div class="vf-actions"><button type="button" class="btn btn-gold" data-dep>' + ic("download") + 'Deposit</button><button type="button" class="btn btn-ghost" data-wd>' + ic("upload") + "Withdraw</button></div>" +
      '<p class="vf-err" role="alert"></p></div></div></section></div>';
    const input = U.$("#vaultAmt", el), err = U.$(".vf-err", el);
    input.addEventListener("input", () => { input.value = input.value.replace(/[^\d]/g, "").slice(0, 12); err.textContent = ""; });
    U.$$("[data-q]", el).forEach((b) => b.addEventListener("click", () => {
      // Quick amounts use the wallet for deposits, or the vault if the wallet is empty
      const src = w.balance > 0 ? w.balance : w.vault;
      input.value = Math.floor(src * Number(b.dataset.q));
      LC.Audio.play("chip");
    }));
    const amt = () => Number(input.value || 0);
    U.$("[data-dep]", el).addEventListener("click", () => {
      const a = amt();
      if (!a) { err.textContent = "Enter an amount to deposit."; return LC.Audio.play("error"); }
      if (a > w.balance) { err.textContent = "You only have " + U.fmt(w.balance) + " in your wallet."; return LC.Audio.play("error"); }
      LC.Economy.deposit(a); LC.Audio.play("cash");
      LC.UI.toast(U.fmt(a) + " moved to the vault.", { icon: "vault" });
      renderVault(el);
    });
    U.$("[data-wd]", el).addEventListener("click", () => {
      const a = amt();
      if (!a) { err.textContent = "Enter an amount to withdraw."; return LC.Audio.play("error"); }
      if (a > w.vault) { err.textContent = "The vault holds " + U.fmt(w.vault) + "."; return LC.Audio.play("error"); }
      LC.Economy.withdraw(a); LC.Audio.play("cash");
      LC.UI.toast(U.fmt(a) + " moved to your wallet.", { icon: "vault" });
      LC.Progress.checkBroke();
      renderVault(el);
    });
  }

  /* =================== Rewards =================== */
  function renderRewards(el) {
    const daily = LC.Progress.dailyAvailable(), dp = LC.Progress.dailyPreview();
    const challenges = LC.Progress.ensureChallenges();
    const list = LC.Progress.ACHIEVEMENTS;
    const got = list.filter((a) => S().achievements[a.id]).length;
    el.innerHTML = '<div class="page">' +
      '<div class="rewards-top">' +
      '<section class="card-daily panel' + (daily ? " ready" : "") + '"><div class="cd-head">' + ic("gift") + "<div><h3>Daily reward</h3><p>Claim once every city day (a city day lasts 4 real minutes at 1× speed). Streaks grow the reward up to day 7" + (LC.Economy.vipTier().dailyMult > 1 ? ", and your VIP tier multiplies it by " + LC.Economy.vipTier().dailyMult + "×" : "") + ".</p></div></div>" +
      '<div class="streak">' + [1, 2, 3, 4, 5, 6, 7].map((d) => '<i class="' + (d < dp.streak || (!daily && d <= dp.streak) ? "got" : d === dp.streak && daily ? "today" : "") + '">' + d + "</i>").join("") + "</div>" +
      (daily ? '<button type="button" class="btn btn-gold" data-claim-daily>Claim ' + U.fmt(dp.amount) + "</button>" : '<div class="cd-done">' + ic("check") + " Claimed. Next reward at city midnight, in " + nextDaily() + "</div>") + "</section>" +
      '<section class="card-challenges panel"><div class="cd-head">' + ic("target") + "<div><h3>This week's challenges</h3><p>New challenges every city Monday at midnight (" + weekReset() + ").</p></div></div><ul class='ch-list'>" + challenges.map(challengeRow).join("") + "</ul></section>" +
      "</div>" +
      '<div class="section-head"><h3 class="section-title">' + ic("trophy") + "Achievements</h3><span class='muted'>" + got + " of " + list.length + " unlocked</span></div>" +
      '<div class="ach-grid">' + list.map((a) => {
        const when = S().achievements[a.id];
        const p = !when && a.progress ? a.progress() : null;
        return '<div class="ach ' + (when ? "got" : "") + '"><div class="ach-ic">' + ic(when ? a.icon : "lock") + '</div><div class="ach-body"><b>' + a.name + "</b><span>" + a.desc + "</span>" +
          (p ? '<div class="bar"><i style="width:' + Math.round((p[0] / p[1]) * 100) + '%"></i></div><small>' + (p[1] >= 1000 ? U.fmtShort(p[0]).replace("$", "") + " / " + U.fmtShort(p[1]).replace("$", "") : p[0] + " / " + p[1]) + "</small>" : "") +
          (when ? '<small class="ach-date">Unlocked ' + new Date(when).toLocaleDateString() + "</small>" : "") + "</div>" +
          '<div class="ach-reward">' + (a.cash ? U.fmt(a.cash) : "") + (a.xp ? "<small>" + a.xp + " XP</small>" : "") + "</div></div>";
      }).join("") + "</div></div>";
    const btn = U.$("[data-claim-daily]", el);
    if (btn) btn.addEventListener("click", () => claimDaily(btn));
    bindChallengeClaims(el);
  }

  /* =================== Statistics =================== */
  function hallOfFame(n) {
    const list = S().majorWins.slice(0, n || 12);
    if (!list.length) return '<div class="panel"><div class="empty"><div class="empty-ic">' + ic("spark") + "</div><b>No big wins yet</b><span>Wins of 10× your bet or more are remembered here.</span></div></div>";
    return '<ul class="hof panel">' + list.map((m) => '<li class="' + m.tier + '"><span class="hof-tier">' + (m.tier === "jackpot" ? "JACKPOT" : "BIG WIN") + '</span><span class="hof-game">' + U.esc(LC.UI.gameName(m.game)) + '<small>' + U.esc(m.detail) + " · " + U.timeAgo(m.t) + '</small></span><span class="hof-mult">' + (m.payout / m.bet >= 100 ? Math.round(m.payout / m.bet) : (m.payout / m.bet).toFixed(1)) + '×</span><b class="hof-amt">' + U.fmt(m.payout) + "</b></li>").join("") + "</ul>";
  }

  /** Net worth, money in and out, ownership, career and playtime, all from LC.Stats (the same numbers the leaderboard uses). */
  function statsOverview() {
    const w = S().wallet, M = LC.Stats.money(), own = LC.Stats.ownership(), stk = LC.Stats.stocks(), job = LC.Stats.careers(), ach = LC.Stats.achievements();
    const parts = LC.Economy.netWorthParts();
    return '<h3 class="section-title">' + ic("coins") + "Net worth</h3>" +
      '<div class="stat-grid">' + LC.UI.stat("Net worth", U.fmt(parts.total), "gold") + parts.parts.map((p) => LC.UI.stat(p.label, U.fmt(p.value))).join("") +
      (parts.debt ? LC.UI.stat("Loans", "−" + U.fmt(parts.debt), "neg") : "") + LC.UI.stat("Peak net worth", U.fmt(w.peakNetWorth)) + "</div>" +
      '<h3 class="section-title">' + ic("chart") + "Money in and out <small>" + U.num(M.transactions) + " transactions recorded" + (M.lastAt ? " · last " + U.timeAgo(M.lastAt) : "") + "</small></h3>" +
      '<div class="stat-grid">' +
      LC.UI.stat("Money earned", U.fmt(M.earned), "pos") + LC.UI.stat("Wages", U.fmt(M.wages)) + LC.UI.stat("Rewards", U.fmt(M.rewards)) + LC.UI.stat("Business &amp; rent profits", U.fmt(M.income)) + LC.UI.stat("Dividends", U.fmt(M.dividends)) +
      LC.UI.stat("Money spent", U.fmt(M.spent), "neg") + LC.UI.stat("Upkeep &amp; upgrades", U.fmt(M.upkeep)) + LC.UI.stat("Loan payments", U.fmt(M.loans)) + (M.payroll ? LC.UI.stat("Company payroll", U.fmt(M.payroll)) : "") +
      LC.UI.stat("Invested", U.fmt(M.invested)) + LC.UI.stat("Back from sales", U.fmt(M.returned)) + "</div>" +
      '<p class="muted small">Buying shares, a business or property moves money into an asset, so it counts as invested, not spent. Casino results are listed separately below.' +
      (M.migrated ? " Detailed tracking started " + new Date(M.since).toLocaleDateString() + "; wages, rewards and casino totals from before then are included." : "") +
      (M.balanced ? "" : ' <b class="neg">The ledger is off by ' + U.fmt(M.drift) + ".</b>") + "</p>" +
      '<h3 class="section-title">' + ic("star") + "Progress</h3>" +
      '<div class="stat-grid">' + LC.UI.stat("Level", LC.Progress.level()) + LC.UI.stat("Total XP", U.num(S().xp)) + LC.UI.stat("Achievements", ach.got + " / " + ach.total) +
      LC.UI.stat("Businesses", own.businesses + (own.building ? " (" + own.building + " building)" : "")) + LC.UI.stat("Properties", own.properties) + LC.UI.stat("Passive income", U.fmt(own.passive) + "/day", own.passive >= 0 ? "pos" : "neg") +
      LC.UI.stat("Stock gain", U.fmtSigned(stk.gain), stk.gain >= 0 ? "pos" : "neg") + LC.UI.stat("Stock return", stk.invested ? U.pct(stk.pct, 1) : "–") +
      LC.UI.stat("Career", U.esc(job.title)) + LC.UI.stat("Career XP", U.num(job.xp)) + LC.UI.stat("Shifts worked", U.num(job.shifts)) +
      LC.UI.stat("Playtime", LC.Stats.fmtPlay(S().play.secs)) + LC.UI.stat("Sessions", U.num(S().play.sessions)) + "</div>";
  }

  let histFilter = "all";
  function renderStats(el) {
    const w = S().wallet;
    const totalRounds = Object.values(S().games).reduce((a, g) => a + g.rounds, 0);
    const totalWins = Object.values(S().games).reduce((a, g) => a + g.wins, 0);
    const hist = S().history.filter((h) => histFilter === "all" || h.game === histFilter);
    el.innerHTML = '<div class="page">' +
      statsOverview() +
      '<h3 class="section-title">' + ic("casino") + "Casino <small>kept apart from your progress</small></h3>" +
      '<div class="stat-grid">' +
      LC.UI.stat("Casino net", U.fmtSigned(w.gamblingWon - w.gamblingLost), w.gamblingWon >= w.gamblingLost ? "pos" : "neg") + LC.UI.stat("Won in winning rounds", U.fmt(w.gamblingWon), "pos") + LC.UI.stat("Lost in losing rounds", U.fmt(w.gamblingLost), "neg") +
      LC.UI.stat("Total bets", U.num(w.totalBets)) + LC.UI.stat("Total wagered", U.fmt(w.totalWagered)) + LC.UI.stat("Win rate", totalRounds ? U.pct(totalWins / totalRounds) : "–") +
      LC.UI.stat("Biggest win", U.fmt(w.biggestWin), "pos") + LC.UI.stat("Biggest loss", U.fmt(w.biggestLoss), "neg") + LC.UI.stat("Best win streak", S().counters.maxWinStreak) + LC.UI.stat("Times broke", S().counters.timesBroke) +
      "</div>" +
      '<h3 class="section-title">' + ic("casino") + 'Games</h3><div class="table-wrap panel"><table class="data"><thead><tr><th>Game</th><th>Rounds</th><th>Wins</th><th>Win rate</th><th>Wagered</th><th>Net</th><th>Best win</th></tr></thead><tbody>' +
      GAMES.map((g) => { const s = S().games[g.id]; return "<tr><td><a href='#/" + g.id + "'>" + g.name + "</a></td><td>" + U.num(s.rounds) + "</td><td>" + U.num(s.wins) + "</td><td>" + (s.rounds ? U.pct(s.wins / s.rounds) : "–") + "</td><td>" + U.fmt(s.wagered) + "</td><td class='" + (s.net > 0 ? "pos" : s.net < 0 ? "neg" : "") + "'>" + U.fmtSigned(s.net) + "</td><td>" + U.fmt(s.biggestWin) + "</td></tr>"; }).join("") +
      "</tbody></table></div>" +
      '<h3 class="section-title">' + ic("briefcase") + 'Work</h3><div class="table-wrap panel"><table class="data"><thead><tr><th>Job</th><th>Rank</th><th>Shifts</th><th>Good shifts</th><th>Best</th><th>Earned</th></tr></thead><tbody>' +
      C().jobs.map((j) => { const r = LC.Jobs.record(j.id); return "<tr><td>" + j.title + (S().jobs.current === j.id ? " <em class='tag'>Current</em>" : "") + "</td><td>" + (r.shifts ? LC.Jobs.rankInfo(j.id).name : "–") + "</td><td>" + r.shifts + "</td><td>" + r.good + "</td><td>" + (r.shifts ? U.pct(r.best) + " · " + U.num(r.bestScore) + " pts" : "–") + "</td><td>" + U.fmt(r.earned) + "</td></tr>"; }).join("") +
      "</tbody></table></div>" +
      '<h3 class="section-title">' + ic("spark") + "Hall of fame <small>big wins &amp; jackpots</small></h3>" + hallOfFame() +
      '<div class="section-head"><h3 class="section-title">' + ic("history") + 'Game history</h3><div class="seg small">' + [["all", "All"]].concat(GAMES.map((g) => [g.id, g.name])).map(([id, n]) => '<button type="button" data-f="' + id + '" class="' + (histFilter === id ? "on" : "") + '">' + n + "</button>").join("") + "</div></div>" +
      '<div class="panel">' + LC.UI.historyList(hist, { showGame: true, emptyTitle: histFilter === "all" ? "No rounds played yet" : "No " + LC.UI.gameName(histFilter) + " rounds yet", emptyText: "Rounds you play are listed here, newest first (last " + C().historyLimit + ")." }) + "</div></div>";
    U.$$("[data-f]", el).forEach((b) => b.addEventListener("click", () => { histFilter = b.dataset.f; renderStats(el); }));
  }

  /* =================== Profile =================== */
  function renderProfile(el) {
    const v = LC.Economy.vipTier(), next = LC.Economy.nextVipTier();
    const vp = next ? (S().wallet.totalWagered - v.wagered) / (next.wagered - v.wagered) : 1;
    el.innerHTML = '<div class="page">' +
      '<section class="profile-card panel">' + avatar("xl") +
      '<div class="pc-fields"><label for="pName">Player name</label><div class="vf-row"><input id="pName" maxlength="18" value="' + U.esc(S().profile.name) + '" placeholder="Your name" autocomplete="off"><button type="button" class="btn btn-ghost btn-sm" data-save-name>Save</button></div>' +
      '<label>Avatar color</label><div class="swatches">' + C().avatarColors.map((c) => '<button type="button" class="swatch' + (c === S().profile.color ? " on" : "") + '" data-color="' + c + '" style="--sw:' + c + '" aria-label="Color ' + c + '"></button>').join("") + "</div></div>" +
      '<div class="pc-level">' + levelBar() + '<div class="muted small">' + U.num(S().xp) + " total XP · Member since " + new Date(S().createdAt).toLocaleDateString() + "</div></div></section>" +

      '<section class="vip-card panel" style="--vip:' + v.color + '"><div class="vip-left">' + ic("crown") + "<div><span class='eyebrow'>VIP status</span><h3>" + v.name + "</h3></div></div>" +
      '<ul class="vip-perks"><li>Table limit <b>' + U.fmt(v.maxBet) + "</b></li><li>Daily reward <b>" + v.dailyMult + "×</b></li></ul>" +
      '<div class="vip-prog">' + (next ? "<span>" + U.fmt(S().wallet.totalWagered) + " of " + U.fmt(next.wagered) + " wagered to reach <b>" + next.name + "</b></span>" : "<span>Top tier reached</span>") + '<div class="bar"><i style="width:' + Math.round(U.clamp(vp, 0, 1) * 100) + '%"></i></div></div>' +
      '<div class="vip-tiers">' + C().vip.map((t) => '<span class="' + (t.id === v.id ? "on" : "") + '" style="--vip:' + t.color + '">' + t.name + "</span>").join("") + "</div></section>" +

      '<h3 class="section-title">' + ic("star") + 'Title</h3><div class="title-grid">' + C().titles.map((t) => {
        const open = LC.Progress.isUnlocked(t.unlock);
        return '<button type="button" class="title-opt' + (t.id === S().profile.title ? " on" : "") + (open ? "" : " locked") + '" data-title="' + t.id + '"' + (open ? "" : " disabled") + "><b>" + t.name + "</b><small>" + (open ? (t.id === S().profile.title ? "Equipped" : "Unlocked") : LC.Progress.ruleText(t.unlock)) + "</small></button>";
      }).join("") + "</div>" +

      '<h3 class="section-title">' + ic("spark") + 'Casino themes</h3><div class="theme-grid">' + C().themes.map((t) => {
        const open = LC.Progress.isUnlocked(t.unlock);
        return '<button type="button" class="theme-opt' + (t.id === S().cosmetics.theme ? " on" : "") + (open ? "" : " locked") + '" data-theme-id="' + t.id + '"' + (open ? "" : " disabled") + '><span class="theme-swatch" data-preview="' + t.id + '"><i></i><i></i><i></i></span><b>' + t.name + "</b><small>" + (open ? t.desc : LC.Progress.ruleText(t.unlock)) + "</small>" + (open ? "" : ic("lock", "lock-ic")) + "</button>";
      }).join("") + "</div></div>";

    const nameIn = U.$("#pName", el);
    const saveName = () => {
      const n = nameIn.value.replace(/[<>]/g, "").trim().slice(0, 18);
      if (!n) { LC.UI.toast("Your name can't be empty.", { type: "error" }); return; }
      S().profile.name = n; LC.Storage.save(); LC.Audio.play("good");
      LC.UI.toast("Name saved.", { icon: "check" });
      LC.bus.emit("profile"); renderProfile(el);
    };
    U.$("[data-save-name]", el).addEventListener("click", saveName);
    nameIn.addEventListener("keydown", (e) => { if (e.key === "Enter") saveName(); });
    U.$$("[data-color]", el).forEach((b) => b.addEventListener("click", () => { S().profile.color = b.dataset.color; LC.Storage.save(); LC.Audio.play("click"); LC.bus.emit("profile"); renderProfile(el); }));
    U.$$("[data-title]", el).forEach((b) => b.addEventListener("click", () => { S().profile.title = b.dataset.title; LC.Storage.save(); LC.Audio.play("click"); LC.bus.emit("profile"); renderProfile(el); }));
    U.$$("[data-theme-id]", el).forEach((b) => b.addEventListener("click", () => { S().cosmetics.theme = b.dataset.themeId; LC.Storage.save(); LC.App.applyTheme(); LC.Audio.play("coin"); renderProfile(el); }));
  }

  /* =================== Settings =================== */
  function renderSettings(el) {
    const st = S().settings;
    el.innerHTML = '<div class="page narrow">' +
      '<section class="panel settings">' +
      '<h3 class="section-title">' + ic("gear") + "Game settings</h3>" +
      row("Sound effects", "All sounds are generated in your browser. The game is fully playable muted.", '<label class="switch"><input type="checkbox" data-set="sound"' + (st.sound ? " checked" : "") + "><span></span></label>") +
      row("Volume", "", '<input type="range" min="0" max="1" step="0.05" value="' + st.volume + '" data-set="volume" aria-label="Volume"' + (st.sound ? "" : " disabled") + ">") +
      row("Motion", "Reduced motion skips spins, flips and particle effects. Auto follows your device setting.", '<select data-set="motion"><option value="auto"' + (st.motion === "auto" ? " selected" : "") + '>Auto</option><option value="reduced"' + (st.motion === "reduced" ? " selected" : "") + '>Reduced</option><option value="full"' + (st.motion === "full" ? " selected" : "") + ">Full</option></select>") +
      row("City clock speed", "How fast time moves in Lucky City. At 1× a city hour lasts 10 seconds and a day 4 minutes. Pause stops the market, your holdings and construction until you resume.", LC.ClockUI ? '<div data-speedhost>' + LC.ClockUI.speedSeg() + "</div>" : "") +
      row("Confirm big bets", "Ask before a single bet of half your balance or more.", '<label class="switch"><input type="checkbox" data-set="confirmBigBets"' + (st.confirmBigBets ? " checked" : "") + "><span></span></label>") +
      row("Tutorial", "See the welcome tour again.", '<button type="button" class="btn btn-ghost btn-sm" data-tour>Replay tutorial</button>') +
      "</section>" +
      '<section class="panel settings"><h3 class="section-title">' + ic("download") + "Your save</h3>" +
      '<p class="muted small">Progress saves automatically in this browser' + (LC.Storage.available() ? "." : '. <b class="neg">Saving is blocked in this browser (private mode?), so progress will be lost when you close the tab.</b>') + " Copy a backup code to move your save to another browser.</p>" +
      row("Players on this device", U.plural(LC.Storage.players().list.length, "player") + " share this browser, each with their own save. Add, switch or remove players on the leaderboard.", '<a class="btn btn-ghost btn-sm" href="#/leaderboard">' + ic("users") + "Manage players</a>") +
      row("Back up", "Copy your save as a code.", '<button type="button" class="btn btn-ghost btn-sm" data-export>' + ic("download") + "Export</button>") +
      row("Restore", "Paste a backup code.", '<button type="button" class="btn btn-ghost btn-sm" data-import>' + ic("upload") + "Import</button>") +
      "</section>" +
      '<section class="panel settings danger-zone"><h3 class="section-title">' + ic("trash") + "Danger zone</h3>" +
      row("Reset game", "Erase this player's progress and start over with " + U.fmt(C().startingBalance) + ". This can't be undone.", '<button type="button" class="btn btn-danger btn-sm" data-reset>Reset game</button>') +
      "</section>" +
      '<p class="muted small center">Lucky City v' + C().version + " · A simulation with fictional currency only. No real money can be deposited, won or withdrawn.</p></div>";

    U.$$("[data-set]", el).forEach((inp) => inp.addEventListener("change", () => {
      const k = inp.dataset.set;
      st[k] = inp.type === "checkbox" ? inp.checked : inp.type === "range" ? Number(inp.value) : inp.value;
      LC.Storage.save();
      if (k === "volume") LC.Audio.setVolume(st.volume);
      if (k === "sound") { LC.App.syncMute(); if (st.sound) LC.Audio.play("coin"); }
      if (k === "motion") LC.App.applyMotion();
      renderSettings(el);
    }));
    U.$("[data-tour]", el).addEventListener("click", () => LC.Tutorial.start(true));
    const sh = U.$("[data-speedhost]", el); if (sh) LC.ClockUI.bindSpeed(sh);
    U.$("[data-export]", el).addEventListener("click", () => {
      const code = LC.Storage.exportString();
      LC.UI.modal({
        title: "Backup code", html: '<p class="muted small">Keep this code somewhere safe. Paste it into Restore on any browser.</p><textarea class="code-box" readonly rows="6">' + code + "</textarea>",
        onOpen: (b) => { const t = U.$("textarea", b); t.focus(); t.select(); },
        actions: [{ label: "Copy", cls: "btn-gold", onClick: (b) => { const t = U.$("textarea", b); t.select(); try { navigator.clipboard.writeText(t.value).then(() => LC.UI.toast("Backup code copied.", { icon: "check" }), () => document.execCommand("copy")); } catch (e) { document.execCommand("copy"); } return false; } }, { label: "Done", cls: "btn-ghost" }],
      });
    });
    U.$("[data-import]", el).addEventListener("click", () => {
      LC.UI.modal({
        title: "Restore a save", html: '<p class="muted small">This replaces your current progress.</p><textarea class="code-box" rows="6" placeholder="Paste your backup code"></textarea><p class="vf-err" role="alert"></p>',
        actions: [{ label: "Cancel", cls: "btn-ghost" }, {
          label: "Restore", cls: "btn-gold", onClick: (b) => {
            try { LC.Storage.importString(U.$("textarea", b).value); }
            catch (e) { U.$(".vf-err", b).textContent = "That code didn't work. Check you copied all of it."; return false; }
            setTimeout(() => location.reload(), 100);
            return true;
          },
        }],
      });
    });
    U.$("[data-reset]", el).addEventListener("click", async () => {
      const ok = await LC.UI.modal({
        title: "Reset Lucky City?",
        html: "<p>This erases your balance, levels, achievements, jobs and history. You'll start over with " + U.fmt(C().startingBalance) + ".</p><label class='confirm-type'>Type <b>RESET</b> to confirm<input autocomplete='off' autofocus></label><p class='vf-err' role='alert'></p>",
        actions: [{ label: "Cancel", cls: "btn-ghost", value: false }, {
          label: "Erase everything", cls: "btn-danger", value: true,
          onClick: (b) => { if (U.$("input", b).value.trim().toUpperCase() !== "RESET") { U.$(".vf-err", b).textContent = "Type RESET to confirm."; return false; } return true; },
        }],
      });
      if (!ok) return;
      LC.Storage.reset();
      location.hash = "#/lobby";
      location.reload();
    });
  }
  function row(label, help, control) {
    return '<div class="set-row"><div><b>' + label + "</b>" + (help ? "<small>" + help + "</small>" : "") + '</div><div class="set-ctl">' + control + "</div></div>";
  }

  /* ---------- After every round: send broke players to the employment office ---------- */
  LC.Nav.afterRound = () => {
    LC.UI.renderBalance();
    if (!LC.Economy.isBroke()) return;
    const screen = LC.Nav.current();
    setTimeout(() => {
      if (LC.Nav.current() !== screen || !LC.Economy.isBroke()) return;
      if (S().wallet.vault >= C().minBet) {
        LC.UI.toast("Your wallet is empty. You still have " + U.fmt(S().wallet.vault) + " in the vault.", { title: "Out of chips", icon: "vault", ms: 4500 });
      } else LC.Nav.go("broke");
    }, LC.motion.d(2000));
  };

  function noop() {}
  LC.Screens = { GAMES, hallOfFame, avatar, titleName, vipBadge };
  LC.Nav.register("lobby", { render: noop, onShow: renderLobby });
  LC.Nav.register("casino", { render: noop, onShow: renderCasino });
  LC.Nav.register("vault", { render: noop, onShow: renderVault });
  LC.Nav.register("rewards", { render: noop, onShow: renderRewards });
  LC.Nav.register("stats", { render: noop, onShow: renderStats });
  LC.Nav.register("profile", { render: noop, onShow: renderProfile });
  LC.Nav.register("settings", { render: noop, onShow: renderSettings });
})(typeof window !== "undefined" ? window : globalThis);
