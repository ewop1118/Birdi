/* Birdi · core/missions.js
   Daily missions: three small goals a day, the same for everyone (seeded by the Eastern date).
   Finishing one pays bonus XP. Progress is stored through B.db (key "missions": { date, done: [ids] }). */
window.B = window.B || {};
{
  const SPORT_NAMES = { football: "Football", basketball: "Basketball", baseball: "Baseball", soccer: "Soccer", lacrosse: "Lacrosse", golf: "Golf" };
  const rare = (g) => g.plays.filter((p) => p.tier === "niche" || p.tier === "legend").length;
  const solid = (g) => g.plays.filter((p) => p.tier !== "inc" && p.tier !== "broad").length;
  const run = (g) => { let n = 0, m = 0; for (const p of g.plays) { n = p.tier === "inc" ? 0 : n + 1; m = Math.max(m, n); } return m; };

  // Each mission: id, text, xp, test(game, ctx). ctx.dailies = dailies finished today (any subject).
  const POOL = [
    ...Object.entries(SPORT_NAMES).map(([id, name]) => ({ id: `win_${id}`, text: `Win a ${name} game`, xp: 60, test: (g) => g.sport === id && !!g.result.win })),
    { id: "rare2", text: "2 Rare answers in a game", xp: 50, test: (g) => rare(g) >= 2 },
    { id: "rare3", text: "3 Rare answers in a game", xp: 80, test: (g) => rare(g) >= 3 },
    { id: "run4", text: "Get 4 right in a row", xp: 50, test: (g) => run(g) >= 4 },
    { id: "run6", text: "Get 6 right in a row", xp: 80, test: (g) => run(g) >= 6 },
    { id: "solid4", text: "4 Solid+ answers in a game", xp: 50, test: (g) => solid(g) >= 4 },
    { id: "clean", text: "Finish a game without a miss", xp: 70, test: (g) => g.plays.length >= 3 && g.plays.every((p) => p.tier !== "inc") },
    { id: "daily2", text: "Finish 2 dailies today", xp: 50, test: (g, c) => c.dailies >= 2 },
    { id: "daily4", text: "Finish 4 dailies today", xp: 90, test: (g, c) => c.dailies >= 4 },
  ];

  // Today's three: one sport win, one skill goal, one wildcard. Seeded so everyone shares them.
  function today(date = B.time.dateKey()) {
    const r = B.seed.rng(B.seed.hash(`missions|${date}`));
    const wins = POOL.filter((m) => m.id.startsWith("win_")), rest = POOL.filter((m) => !m.id.startsWith("win_"));
    const a = B.seed.shuffled(wins, r)[0];
    const [b, c] = B.seed.shuffled(rest, r);
    return [a, b, c];
  }
  const state = (date = B.time.dateKey()) => { const s = B.db.missions.get(); return s && s.date === date ? s : { date, done: [] }; };

  // After a game: mark any newly finished missions and return them (with their XP).
  function check(game, ctx) {
    const date = B.time.dateKey(), s = state(date), fresh = [];
    for (const m of today(date)) {
      if (s.done.includes(m.id)) continue;
      let ok;
      try { ok = !!m.test(game, ctx); } catch (e) { ok = false; }
      if (ok) { s.done.push(m.id); fresh.push(m); }
    }
    if (fresh.length) B.db.missions.save(s);
    return fresh;
  }
  const list = (date) => { const s = state(date); return today(date).map((m) => ({ id: m.id, text: m.text, xp: m.xp, done: s.done.includes(m.id) })); };

  B.missions = { today, list, check, POOL };
}
