/* Birdi · core/badges.js
   Lifetime stats and unlockable trophies.
   To add a badge, add one object to BADGES:
     { id, name, desc, tier: "bronze" | "silver" | "gold", test: (stats, game, ctx) => true/false }
   `stats` = lifetime totals (after this game), `game` = the finished B.Game (or null when
   checking outside a game), `ctx` = { streak, longest, themeId, dailyToday } */
window.B = window.B || {};
{
  const BADGES = [
    { id: "kickoff", name: "Kickoff", desc: "Finish your first game.", tier: "bronze", test: (s) => s.games >= 1 },
    { id: "six", name: "Six Points", desc: "Score your first touchdown.", tier: "bronze", test: (s) => s.tds >= 1 },
    { id: "deep10", name: "Deep Cut", desc: "Give 10 Rare or Legendary answers.", tier: "bronze", test: (s) => s.ans.niche + (s.ans.legend || 0) >= 10 },
    { id: "deep50", name: "Walking Encyclopedia", desc: "Give 50 Rare or Legendary answers.", tier: "gold", test: (s) => s.ans.niche + (s.ans.legend || 0) >= 50 },
    { id: "perfect", name: "Perfect Drive", desc: "Score a touchdown without a single incomplete.", tier: "gold", test: (s, g) => g && g.sport === "football" && g.s.done === "td" && g.plays.every((p) => p.tier !== "inc") },
    { id: "bigplay3", name: "Highlight Reel", desc: "Give 3 Rare or Legendary answers in one game.", tier: "silver", test: (s, g) => g && g.plays.filter((p) => p.tier === "niche" || p.tier === "legend").length >= 3 },
    { id: "streak3", name: "On a Roll", desc: "Play a daily 3 days in a row.", tier: "bronze", test: (s, g, c) => c.longest >= 3 },
    { id: "streak7", name: "Iron Streak", desc: "Play a daily 7 days in a row.", tier: "gold", test: (s, g, c) => c.longest >= 7 },
    { id: "allfive", name: "Five-Sport Athlete", desc: "Finish five sport dailies for one subject in one day.", tier: "silver", test: (s, g, c) => c.dailyToday >= 5 },
    { id: "allsix", name: "Six-Sport Athlete", desc: "Finish all six sport dailies, lacrosse included, for one subject in one day.", tier: "gold", test: (s, g, c) => c.dailyToday >= 6 },
    { id: "twomin", name: "Two-Minute Drill", desc: "Win a game in under 2 minutes.", tier: "silver", test: (s, g) => g && g.result.win && g.result.time > 0 && g.result.time < 120 },
    { id: "clock", name: "Beat the Clock", desc: "Win with the 25-second play clock on.", tier: "silver", test: (s, g) => g && g.result.win && g.playClock },
    { id: "audible", name: "Audible Artist", desc: "Win a game after calling an audible.", tier: "bronze", test: (s, g) => g && g.result.win && g.audible },
    { id: "birdie", name: "Birdie Watcher", desc: "Make birdie or better in golf.", tier: "silver", test: (s, g) => g && g.sport === "golf" && g.s.done === "holed" && g.s.strokes < 5 },
    { id: "hattrick", name: "Hat Trick", desc: "Score 3 goals in one soccer match.", tier: "silver", test: (s, g) => g && g.sport === "soccer" && g.s.goals >= 3 },
    { id: "slam", name: "Grand Slam", desc: "Hit a home run with the bases loaded.", tier: "gold", test: (s, g) => g && g.sport === "baseball" && g.plays.some((p) => p.slam) },
    { id: "holiday", name: "Holiday Spirit", desc: "Play a game in the Snow Bowl theme.", tier: "bronze", test: (s, g, c) => g && c.themeId !== "retro" },
    { id: "scholar", name: "Scholar Athlete", desc: "Give a valid answer in every school category.", tier: "silver", test: (s) => B.data.categories().length > 0 && B.data.categories().every((c) => s.areas[c.name] && s.areas[c.name].valid > 0) },
    { id: "trivia", name: "Trivia Night", desc: "Give 25 valid General Knowledge answers.", tier: "bronze", test: (s) => (s.areas["General Knowledge"]?.valid || 0) >= 25 },
    { id: "games25", name: "Season Ticket", desc: "Play 25 games.", tier: "gold", test: (s) => s.games >= 25 },
    // sport signatures
    { id: "swish2", name: "Splash Brother", desc: "Hit two 3-pointers in one basketball game.", tier: "silver", test: (s, g) => g && g.sport === "basketball" && (g.s.threes || 0) >= 2 },
    { id: "mercy", name: "Mercy Rule", desc: "End a baseball game early with 10 runs.", tier: "silver", test: (s, g) => g && g.sport === "baseball" && g.s.done === "mercy" },
    { id: "lax3", name: "Top Shelf", desc: "Score 3 goals in one lacrosse game.", tier: "silver", test: (s, g) => g && g.sport === "lacrosse" && g.s.goals >= 3 },
    { id: "eagle", name: "Eagle Eye", desc: "Make eagle or better in golf.", tier: "gold", test: (s, g) => g && g.sport === "golf" && g.s.done === "holed" && g.s.strokes < 4 },
    // career, missions and rivals (checked again after XP is added, so the level counts this game)
    { id: "lv5", name: "Pro Prospect", desc: "Reach career level 5.", tier: "bronze", test: (s, g, c) => (c.lv || 1) >= 5 },
    { id: "lv10", name: "All-Conference", desc: "Reach career level 10.", tier: "silver", test: (s, g, c) => (c.lv || 1) >= 10 },
    { id: "lv20", name: "MVP Season", desc: "Reach career level 20.", tier: "gold", test: (s, g, c) => (c.lv || 1) >= 20 },
    { id: "missions3", name: "Mission Accomplished", desc: "Finish all three daily missions in one day.", tier: "silver", test: (s, g, c) => (c.missionsToday || 0) >= 3 },
    { id: "rival", name: "Rivalry Week", desc: "Beat a friend's challenge score.", tier: "silver", test: (s, g) => !!(g && g.vsWon) },
  ];

  const blank = () => ({ games: 0, wins: 0, tds: 0, plays: 0, ans: { broad: 0, medium: 0, niche: 0, legend: 0, inc: 0 }, subj: {}, areas: {}, sports: {} });
  const getStats = () => ({ ...blank(), ...B.db.stats.get() });

  // Days with at least one finished daily, walking back from today (or yesterday).
  function streaks() {
    const days = B.db.daily.all();
    const has = (k) => days[k] && Object.keys(days[k]).length > 0;
    let n = 0, k = B.time.dateKey();
    if (!has(k)) k = B.time.addDays(k, -1);
    while (has(k)) { n++; k = B.time.addDays(k, -1); }
    const longest = Math.max(n, B.db.stats.bestStreak());
    if (longest > B.db.stats.bestStreak()) B.db.stats.saveBestStreak(longest);
    return { streak: n, longest };
  }

  // Fold a finished game into lifetime stats, then return any newly unlocked badges.
  function record(game) {
    const s = getStats();
    s.games++;
    if (game.result.win) s.wins++;
    if (game.sport === "football" && game.s.done === "td") s.tds++;
    s.sports[game.sport] = (s.sports[game.sport] || 0) + 1;
    for (const p of game.plays) {
      s.plays++;
      s.ans[p.tier] = (s.ans[p.tier] || 0) + 1;
      const valid = p.tier !== "inc" ? 1 : 0;
      for (const [bucket, key] of [[s.subj, p.subject], [s.areas, p.area]]) {
        const b = bucket[key] || (bucket[key] = { n: 0, valid: 0, niche: 0 });
        b.n++; b.valid += valid; if (p.tier === "niche" || p.tier === "legend") b.niche++;
      }
    }
    B.db.stats.save(s);
    return check(game);
  }
  function check(game = null) {
    const s = getStats();
    const got = B.db.stats.badges();
    const st = streaks();
    // Most sport dailies finished today within one subject (keys look like "biology:golf").
    const per = {};
    for (const k of Object.keys(B.db.daily.on(B.time.dateKey()))) { const set = k.includes(":") ? k.split(":")[0] : ""; per[set] = (per[set] || 0) + 1; }
    const ctx = { ...st, themeId: B.themes.id(), dailyToday: Math.max(0, ...Object.values(per)),
      lv: B.career ? B.career.level(B.career.total()).lv : 1,
      missionsToday: B.missions ? B.missions.list().filter((m) => m.done).length : 0 };
    const fresh = [];
    for (const b of BADGES) {
      if (got[b.id]) continue;
      let ok;
      try { ok = !!b.test(s, game, ctx); } catch (e) { ok = false; }
      if (ok) { got[b.id] = B.time.dateKey(); fresh.push(b); }
    }
    if (fresh.length) B.db.stats.saveBadges(got);
    return fresh;
  }
  // Best subject: most points per answer (niche 3, medium 2, broad 1), at least 3 answers.
  function bestSubject(s = getStats()) {
    let best = null, score = -1;
    for (const [name, b] of Object.entries(s.subj)) {
      if (b.n < 3) continue;
      const v = (b.valid + b.niche) / b.n;
      if (v > score) { score = v; best = name; }
    }
    return best;
  }

  B.badges = { list: BADGES, record, check, getStats, streaks, bestSubject, unlocked: () => B.db.stats.badges() };
}
