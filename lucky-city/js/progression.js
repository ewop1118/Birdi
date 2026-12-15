/* Lucky City · progression.js
   XP and levels, achievements, daily login reward, daily challenges, VIP, cosmetic unlocks,
   broke/comeback tracking and the simulated local leaderboard. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const C = () => LC.CONFIG;
  const S = () => LC.state;

  /* ---------- Levels ---------- */
  function xpToNext(level) { return Math.round(C().xp.levelBase * Math.pow(level, C().xp.levelExp)); }
  function levelInfo(xp) {
    let level = 1, rest = xp;
    while (rest >= xpToNext(level) && level < 999) { rest -= xpToNext(level); level++; }
    const need = xpToNext(level);
    return { level, into: rest, need, pct: rest / need };
  }

  /* ---------- Achievements ---------- */
  const nw = () => LC.Economy.netWorth();
  const rounds = () => Object.values(S().games).reduce((a, g) => a + g.rounds, 0);
  const anyRank = (n) => Object.values(S().jobs.records).some((r) => rankFor(r.xp).index >= n);
  const tag = (t) => (e) => e && e.tags && e.tags.includes(t);

  const ACHIEVEMENTS = [
    { id: "first_win", name: "First Win", desc: "Win any round.", icon: "star", cash: 50, xp: 25, onRound: (e) => e.net > 0 },
    { id: "first_blackjack", name: "Natural", desc: "Get dealt a blackjack.", icon: "cards", cash: 100, xp: 50, onRound: tag("blackjack") },
    { id: "lucky_seven", name: "Lucky Seven", desc: "Line up three or more 7s on a payline.", icon: "reels", cash: 150, xp: 60, onRound: tag("seven-line") },
    { id: "five_kind", name: "Full House of Reels", desc: "Hit five of a kind on the slots.", icon: "reels", cash: 250, xp: 100, onRound: tag("five-kind") },
    { id: "royal", name: "Royalty", desc: "Draw a Royal Flush in Video Poker.", icon: "crown", cash: 1000, xp: 400, onRound: tag("royal") },
    { id: "straight_up", name: "Straight Up", desc: "Win a single-number roulette bet.", icon: "wheel", cash: 150, xp: 60, onRound: tag("straight") },
    { id: "snake_eyes", name: "Long Shot", desc: "Win an exact dice bet on 2 or 12.", icon: "die", cash: 200, xp: 80, onRound: tag("dice-extreme") },
    { id: "double_win", name: "Double Trouble", desc: "Win a doubled-down blackjack hand.", icon: "cards", cash: 100, xp: 40, onRound: tag("double-win") },
    { id: "plinko_edge", name: "Edge Lord", desc: "Land a Plinko ball in an edge slot.", icon: "plinko", cash: 200, xp: 80, onRound: tag("plinko-edge") },
    { id: "plinko_10x", name: "Neon Bounce", desc: "Hit a 10× or bigger Plinko slot.", icon: "plinko", cash: 150, xp: 60, onRound: tag("plinko-10x") },
    { id: "big_moment", name: "Lights Out", desc: "Trigger a full-screen BIG WIN celebration.", icon: "spark", cash: 200, xp: 100, onRound: (e) => e.tier === "big" || e.tier === "jackpot" },
    { id: "jackpot", name: "Jackpot!", desc: "Hit a JACKPOT (50× your bet or more).", icon: "crown", cash: 1000, xp: 400, onRound: (e) => e.tier === "jackpot" },
    { id: "career_goals", name: "Overachiever", desc: "Complete 5 career goals at your jobs.", icon: "target", cash: 400, xp: 200, check: () => goalsDone() >= 5, progress: () => [Math.min(5, goalsDone()), 5] },
    { id: "streak5", name: "Hot Streak", desc: "Win 5 rounds in a row.", icon: "flame", cash: 200, xp: 80, check: () => S().counters.maxWinStreak >= 5, progress: () => [Math.min(5, S().counters.maxWinStreak), 5] },
    { id: "high_roller", name: "High Roller", desc: "Place a single bet of $5,000 or more.", icon: "crown", cash: 0, xp: 150, onRound: (e) => e.bet >= 5000 },
    { id: "big_winner", name: "Jackpot Energy", desc: "Win $10,000 profit in a single round.", icon: "spark", cash: 0, xp: 250, check: () => S().wallet.biggestWin >= 10000, progress: () => [Math.min(10000, S().wallet.biggestWin), 10000] },
    { id: "regular", name: "Casino Regular", desc: "Play 100 rounds.", icon: "casino", cash: 250, xp: 100, check: () => rounds() >= 100, progress: () => [Math.min(100, rounds()), 100] },
    { id: "veteran", name: "Floor Veteran", desc: "Play 1,000 rounds.", icon: "casino", cash: 1000, xp: 500, check: () => rounds() >= 1000, progress: () => [Math.min(1000, rounds()), 1000] },
    { id: "ten_k", name: "Five Figures", desc: "Reach a net worth of $10,000.", icon: "chart", cash: 250, xp: 150, check: () => nw() >= 10000, progress: () => [Math.min(10000, S().wallet.peakNetWorth), 10000] },
    { id: "hundred_k", name: "Six Figures", desc: "Reach a net worth of $100,000.", icon: "chart", cash: 1000, xp: 400, check: () => nw() >= 100000, progress: () => [Math.min(100000, S().wallet.peakNetWorth), 100000] },
    { id: "millionaire", name: "Millionaire", desc: "Reach a net worth of $1,000,000.", icon: "crown", cash: 10000, xp: 1500, check: () => nw() >= 1000000, progress: () => [Math.min(1000000, S().wallet.peakNetWorth), 1000000] },
    { id: "comeback", name: "Comeback Kid", desc: "Go broke, then climb back to $5,000.", icon: "flame", cash: 500, xp: 200, check: () => S().counters.timesBroke > 0 && nw() >= 5000 },
    { id: "hard_worker", name: "Hard Worker", desc: "Work 10 shifts.", icon: "briefcase", cash: 200, xp: 100, check: () => S().jobs.totalShifts >= 10, progress: () => [Math.min(10, S().jobs.totalShifts), 10] },
    { id: "perfect_shift", name: "Employee of the Month", desc: "Finish a shift with 95%+ performance.", icon: "star", cash: 150, xp: 80, check: () => Object.values(S().jobs.records).some((r) => r.best >= 0.95) },
    { id: "promoted", name: "Moving Up", desc: "Earn your first promotion.", icon: "briefcase", cash: 150, xp: 80, check: () => anyRank(1) },
    { id: "manager", name: "The Boss", desc: "Reach the top rank at any job.", icon: "crown", cash: 1500, xp: 500, check: () => anyRank(4) },
    { id: "all_jobs", name: "Jack of All Trades", desc: "Work a shift at every job in town.", icon: "briefcase", cash: 500, xp: 250, check: () => C().jobs.every((j) => (S().jobs.records[j.id] || {}).shifts > 0), progress: () => [C().jobs.filter((j) => (S().jobs.records[j.id] || {}).shifts > 0).length, C().jobs.length] },
    { id: "daily7", name: "Creature of Habit", desc: "Claim the daily reward 7 days in a row.", icon: "gift", cash: 300, xp: 150, check: () => S().daily.streak >= 7, progress: () => [Math.min(7, S().daily.streak), 7] },
    { id: "challenger", name: "Challenge Accepted", desc: "Complete 10 daily challenges.", icon: "target", cash: 300, xp: 150, check: () => S().counters.challengesDone >= 10, progress: () => [Math.min(10, S().counters.challengesDone), 10] },
    { id: "saver", name: "Rainy Day Fund", desc: "Put money in the City Vault.", icon: "vault", cash: 50, xp: 25, check: () => S().counters.vaultDeposits > 0 },
    { id: "vip_gold", name: "Gold Card", desc: "Reach Gold VIP status.", icon: "crown", cash: 1000, xp: 300, check: () => LC.Economy.vipTier().wagered >= 100000, progress: () => [Math.min(100000, S().wallet.totalWagered), 100000] },
    { id: "level10", name: "Local Celebrity", desc: "Reach level 10.", icon: "star", cash: 500, xp: 0, check: () => levelInfo(S().xp).level >= 10, progress: () => [Math.min(10, levelInfo(S().xp).level), 10] },
  ];

  function unlock(a) {
    if (S().achievements[a.id]) return;
    S().achievements[a.id] = Date.now();
    LC.Storage.save();
    LC.Audio.play("achieve");
    if (LC.UI) LC.UI.toast(a.desc + (a.cash ? " +" + U.fmt(a.cash) : ""), { title: "Achievement: " + a.name, icon: "trophy", type: "gold", ms: 4200 });
    if (a.cash) LC.Economy.earn(a.cash, "reward", "Achievement: " + a.name);
    if (a.xp) Progress.addXP(a.xp);
    LC.bus.emit("achievement", a);
  }
  let checking = false;
  function checkAll(evt) {
    if (checking) return; // rewards can trigger more checks
    checking = true;
    try {
      for (const a of ACHIEVEMENTS) {
        if (S().achievements[a.id]) continue;
        if ((a.onRound && evt && evt.kind === "round" && a.onRound(evt.data)) || (a.check && a.check())) unlock(a);
      }
    } finally { checking = false; }
  }

  /* ---------- Jobs: career ranks (by job XP) ---------- */
  function rankFor(xp) {
    const ranks = C().careerRanks;
    let index = 0;
    ranks.forEach((r, i) => { if ((xp || 0) >= r.xp) index = i; });
    return { index, rank: ranks[index], next: ranks[index + 1] || null };
  }
  function goalsDone() { return Object.values(S().jobs.records).reduce((a, r) => a + Object.keys(r.goals || {}).length, 0); }

  /* ---------- Daily challenges ---------- */
  const CHALLENGES = [
    { id: "slots15", text: "Spin the Golden Reels 15 times", target: 15, cash: 150, on: (k, d) => k === "round" && d.game === "slots" ? 1 : 0 },
    { id: "bj3", text: "Win 3 hands of blackjack", target: 3, cash: 200, on: (k, d) => k === "round" && d.game === "blackjack" && d.net > 0 ? 1 : 0 },
    { id: "roul5", text: "Play 5 roulette spins", target: 5, cash: 150, on: (k, d) => k === "round" && d.game === "roulette" ? 1 : 0 },
    { id: "poker3", text: "Win 3 video poker hands", target: 3, cash: 200, on: (k, d) => k === "round" && d.game === "poker" && d.net >= 0 && d.payout > 0 ? 1 : 0 },
    { id: "plinko20", text: "Drop 20 Plinko balls", target: 20, cash: 150, on: (k, d) => k === "round" && d.game === "plinko" ? 1 : 0 },
    { id: "plinko3x", text: "Hit a 3× or better Plinko slot", target: 1, cash: 200, on: (k, d) => k === "round" && d.game === "plinko" && d.payout >= d.bet * 3 ? 1 : 0 },
    { id: "dice10", text: "Roll the dice 10 times", target: 10, cash: 150, on: (k, d) => k === "round" && d.game === "dice" ? 1 : 0 },
    { id: "shift1", text: "Work a shift at any job", target: 1, cash: 150, on: (k) => k === "shift" ? 1 : 0 },
    { id: "goodshift", text: "Finish a shift with 80%+ performance", target: 1, cash: 250, on: (k, d) => k === "shift" && d.perf >= 0.8 ? 1 : 0 },
    { id: "wager2k", text: "Wager $2,000 in total", target: 2000, cash: 200, money: true, on: (k, d) => k === "round" ? d.bet : 0 },
    { id: "profit500", text: "Win $500 in profit", target: 500, cash: 200, money: true, on: (k, d) => k === "round" && d.net > 0 ? d.net : 0 },
    { id: "wins10", text: "Win 10 rounds of anything", target: 10, cash: 200, on: (k, d) => k === "round" && d.net > 0 ? 1 : 0 },
    { id: "variety", text: "Play 3 different games", target: 3, cash: 150, variety: true, on: () => 0 },
    { id: "bigbet", text: "Win a round with a $100+ bet", target: 1, cash: 200, on: (k, d) => k === "round" && d.bet >= 100 && d.net > 0 ? 1 : 0 },
  ];
  const GAME_BITS = { slots: 1, blackjack: 2, roulette: 4, poker: 8, dice: 16, plinko: 32 };
  const bitCount = (n) => { let c = 0; while (n) { c += n & 1; n >>= 1; } return c; };

  /** Challenges run for a city week (Monday 12 AM to Sunday midnight on the city clock). */
  const cityDay = () => (S().city && S().city.day) || 1;
  const weekKey = () => "w" + (LC.CityTime ? LC.CityTime.weekOf(cityDay()) : U.dayKey());
  function ensureChallenges() {
    const d = S().daily, today = weekKey();
    if (d.challengeDay === today && d.challenges.length) return d.challenges;
    // saves from before the city calendar: keep today's challenges (and their progress) for this city week
    if (d.challenges.length && d.challengeDay === U.dayKey()) { d.challengeDay = today; LC.Storage.save(); return d.challenges; }
    const rnd = U.seeded(U.hash("lc-challenges-" + today + "-" + S().createdAt));
    const pool = U.shuffle(CHALLENGES.slice(), rnd);
    // never two shift challenges on the same day
    const picked = [];
    for (const c of pool) {
      if (picked.length >= 3) break;
      if ((c.id === "shift1" || c.id === "goodshift") && picked.some((p) => p.id === "shift1" || p.id === "goodshift")) continue;
      picked.push(c);
    }
    d.challengeDay = today;
    d.challenges = picked.map((c) => ({ id: c.id, progress: 0, done: false, claimed: false }));
    LC.Storage.save();
    return d.challenges;
  }
  function challengeDef(id) { return CHALLENGES.find((c) => c.id === id); }
  function challengeReward(def) {
    const lvl = levelInfo(S().xp).level;
    return Math.round((def.cash * (1 + (lvl - 1) * 0.08)) / 10) * 10;
  }
  function trackChallenges(kind, data) {
    const list = ensureChallenges();
    let changed = false;
    list.forEach((c) => {
      if (c.done) return;
      const def = challengeDef(c.id);
      if (!def) return;
      if (def.variety) {
        if (kind === "round" && GAME_BITS[data.game]) { c.progress |= GAME_BITS[data.game]; changed = true; if (bitCount(c.progress) >= def.target) c.done = true; }
      } else {
        const inc = def.on(kind, data);
        if (inc) { c.progress = Math.min(def.target, c.progress + inc); changed = true; if (c.progress >= def.target) c.done = true; }
      }
      if (c.done) {
        LC.Audio.play("good");
        LC.UI.toast(def.text + ". Claim your reward in Rewards.", { title: "Challenge complete", icon: "target", type: "gold" });
        LC.bus.emit("challenge:done", c);
      }
    });
    if (changed) { LC.Storage.save(); LC.bus.emit("challenges"); }
  }

  /* ---------- Leaderboard (simulated, local) ---------- */
  const RIVALS = [
    ["Vivian Sterling", 4200000, "City Legend"], ["Marco Delgado", 1850000, "High Roller"], ["Dame Penelope Hart", 920000, "VIP"],
    ["Tommy Two-Dice", 410000, "Tycoon"], ["Rosa Bellamy", 188000, "Card Shark"], ["Kenji Watanabe", 96000, "Reel Spinner"],
    ["Big Sal Moretti", 52000, "Regular"], ["Ivy Lockwood", 27500, "Regular"], ["Duke Carver", 14800, "Workhorse"],
    ["Nina Fontaine", 7900, "Newcomer"], ["Lucky Lou", 3600, "Comeback Kid"], ["Pete the Rookie", 1400, "Newcomer"],
  ];
  function rivals() {
    const today = U.dayKey();
    const days = Math.max(0, U.daysBetween(U.dayKey(new Date(S().createdAt)), today));
    return RIVALS.map(([name, base, title], i) => {
      const rnd = U.seeded(U.hash(name + today));
      // slow upward drift over the days since you arrived, plus a daily wobble
      const growth = Math.pow(1 + 0.006 + i * 0.0008, Math.min(days, 400));
      const wobble = 0.93 + rnd() * 0.14;
      const worth = Math.round(base * growth * wobble);
      const biggest = Math.round(worth * (0.05 + rnd() * 0.12));
      const level = Math.max(1, Math.round(Math.log10(worth) * 6 - 14 + rnd() * 3));
      return { name, worth, biggest, level, title, npc: true };
    });
  }

  /* ---------- Cosmetics ---------- */
  function isUnlocked(rule) {
    if (!rule) return true;
    if (rule.level && levelInfo(S().xp).level < rule.level) return false;
    if (rule.vip) {
      const tiers = C().vip.map((t) => t.id);
      if (tiers.indexOf(LC.Economy.vipTier().id) < tiers.indexOf(rule.vip)) return false;
    }
    if (rule.achievement && !S().achievements[rule.achievement]) return false;
    return true;
  }
  function ruleText(rule) {
    if (rule.level) return "Reach level " + rule.level;
    if (rule.vip) return "Reach " + C().vip.find((t) => t.id === rule.vip).name + " VIP";
    if (rule.achievement) { const a = ACHIEVEMENTS.find((x) => x.id === rule.achievement); return "Achievement: " + (a ? a.name : rule.achievement); }
    return "";
  }

  const Progress = (LC.Progress = {
    ACHIEVEMENTS, CHALLENGES,
    xpToNext, levelInfo,
    level: () => levelInfo(S().xp).level,
    rankFor,
    isUnlocked, ruleText,
    rivals,
    challengeDef, challengeReward, ensureChallenges,
    bitCount,

    addXP(n) {
      n = Math.round(n);
      if (!(n > 0)) return;
      const before = levelInfo(S().xp).level;
      S().xp += n;
      const after = levelInfo(S().xp).level;
      LC.Storage.save();
      LC.bus.emit("xp", { gained: n });
      if (after > before) {
        for (let L = before + 1; L <= after; L++) {
          S().counters.levelUps += 1;
          const gift = Math.round((C().xp.levelUpCash * L) / 2);
          LC.Economy.earn(gift, "reward", "Level " + L + " bonus");
          LC.Audio.play("levelup");
          const unlocks = C().themes.filter((t) => t.unlock.level === L).map((t) => t.name + " theme")
            .concat(C().jobs.filter((j) => j.unlock.level === L).map((j) => j.title + " job"));
          // the Milestones level-up card shows this when it is loaded
          if (!LC.Milestones) LC.UI.toast("Level " + L + " bonus: +" + U.fmt(gift) + (unlocks.length ? ". Unlocked: " + unlocks.join(", ") : ""), { title: "Level up!", icon: "star", type: "gold", ms: 4500 });
          LC.bus.emit("levelup", { level: L, gift });
        }
        checkAll();
      }
    },

    /* Daily reward: once per city day. The streak continues day to day; it only resets when you
       played through most of a city day (12+ city hours) without claiming. Days that pass while
       you are away don't break it. */
    dailyAvailable: () => S().daily.cday !== cityDay(),
    dailyPreview() {
      const d = S().daily, claimed = d.cday === cityDay();
      const streak = claimed ? d.streak : d.broke || !d.streak ? 1 : d.streak + 1;
      const D = C().daily;
      const amount = Math.round((D.base + D.perStreakDay * (Math.min(streak, D.maxStreak) - 1)) * LC.Economy.vipTier().dailyMult);
      return { streak, amount };
    },
    claimDaily() {
      if (!Progress.dailyAvailable()) return 0;
      const p = Progress.dailyPreview();
      const d = S().daily;
      d.lastClaim = U.dayKey(); d.cday = cityDay(); d.streak = p.streak; d.broke = false;
      S().counters.dailyClaims += 1;
      LC.Economy.earn(p.amount, "reward", "Daily reward");
      Progress.addXP(20);
      LC.Audio.play("cash");
      checkAll();
      LC.bus.emit("daily");
      return p.amount;
    },

    claimChallenge(id) {
      const c = ensureChallenges().find((x) => x.id === id);
      if (!c || !c.done || c.claimed) return 0;
      c.claimed = true;
      S().counters.challengesDone += 1;
      const amt = challengeReward(challengeDef(id));
      LC.Economy.earn(amt, "reward", "Weekly challenge");
      Progress.addXP(40);
      LC.Audio.play("cash");
      checkAll();
      LC.bus.emit("challenges");
      return amt;
    },

    checkAll,
    /** Feature modules add their own achievements (same shape as above). */
    addAchievements(list) { list.forEach((a) => { if (!ACHIEVEMENTS.some((x) => x.id === a.id)) ACHIEVEMENTS.push(a); }); },
    achievements: () => ACHIEVEMENTS,

    init() {
      ensureChallenges();
      // the daily reward and weekly challenges follow the city calendar
      if (LC.Clock) {
        LC.Clock.onStep((day, step, catching) => { if (!catching) S().daily.live = Math.min(24, (S().daily.live || 0) + 1); });
        LC.Clock.onDay((day, catching) => {
          const d = S().daily;
          if (d.cday !== day - 1 && d.live >= 12 && d.streak) d.broke = true;
          d.live = 0;
          const newWeek = LC.CityTime && LC.CityTime.weekday(day) === 0;
          if (newWeek) ensureChallenges();
          if (catching || !root.document) return;
          LC.bus.emit("daily");
          if (newWeek) LC.bus.emit("challenges");
          const p = Progress.dailyPreview();
          LC.UI.toast((LC.CityTime ? LC.CityTime.dateLong(day) + ". " : "") + "Your daily reward of " + U.fmt(p.amount) + " is ready" + (newWeek ? ", and a new week of challenges has started." : "."), { title: newWeek ? "A new city week" : "A new city day", icon: "gift", type: "gold", ms: 4500 });
        });
      }
      LC.bus.on("round", (d) => {
        trackChallenges("round", d);
        checkAll({ kind: "round", data: d });
        Progress.checkBroke();
      });
      LC.bus.on("shift", (d) => { trackChallenges("shift", d); checkAll(); });
      LC.bus.on("earn", () => { checkAll(); Progress.checkBroke(); });
      LC.bus.on("balance", (d) => { if (d.reason === "vault" || d.reason === "invest") checkAll(); });
      LC.bus.on("invest", () => checkAll());
    },

    /** Track going broke (for the Comeback Kid achievement and the broke screen). */
    checkBroke() {
      const b = S().broke;
      if (!b.active && LC.Economy.isTrulyBroke()) {
        b.active = true; b.since = Date.now();
        S().counters.timesBroke += 1;
        LC.Storage.save();
        LC.bus.emit("broke");
      } else if (b.active && S().wallet.balance >= C().minBet) {
        b.active = false;
        S().counters.brokeRecovered += 1;
        LC.Storage.save();
        LC.bus.emit("recovered");
      }
    },
  });
})(typeof window !== "undefined" ? window : globalThis);
