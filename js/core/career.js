/* Birdi · core/career.js
   Career XP and levels: every game earns XP, and levels come with arcade-style titles.
   XP is stored through B.db (key "xp"). Saves from before careers existed are backfilled
   once from lifetime stats, so returning players start at the level they've earned. */
window.B = window.B || {};
{
  const PER = { broad: 10, medium: 20, niche: 40, legend: 80, inc: 2 };
  const BONUS = { win: 50, daily: 25, best: 30, fire: 5 };
  const TITLES = [[1, "Rookie"], [3, "Starter"], [6, "Varsity"], [10, "All-Conference"], [15, "All-Star"], [20, "MVP"], [30, "Hall of Famer"], [45, "Legend"], [60, "GOAT"]];

  // XP to go from level L to L+1
  const need = (L) => 150 + 50 * (L - 1);
  function level(xp) {
    let L = 1, left = Math.max(0, Math.floor(xp || 0));
    while (left >= need(L)) { left -= need(L); L++; }
    let title = TITLES[0][1];
    for (const [min, t] of TITLES) if (L >= min) title = t;
    return { lv: L, title, into: left, need: need(L), pct: Math.round((left / need(L)) * 100) };
  }
  function nextTitle(lv) { const n = TITLES.find(([min]) => min > lv); return n ? { lv: n[0], title: n[1] } : null; }

  function fromStats(s) {
    let xp = (s.wins || 0) * BONUS.win;
    for (const [t, v] of Object.entries(PER)) xp += ((s.ans || {})[t] || 0) * v;
    return xp;
  }
  function total() {
    const x = B.db.stats.xp();
    return x === null ? fromStats(B.db.stats.get()) : x;
  }

  // XP a finished game is worth: [label, xp] lines plus the sum.
  function worth(game, opts = {}) {
    const lines = [["Plays", game.plays.reduce((n, p) => n + (PER[p.tier] || 0), 0)]];
    // "On fire": every right answer from the 3rd in a row onward adds 5 XP (the score itself is unchanged)
    let run = 0, fire = 0;
    for (const p of game.plays) { run = p.tier === "inc" ? 0 : run + 1; if (run >= 3) fire += BONUS.fire; }
    if (fire) lines.push(["Streak bonus", fire]);
    const bonus = game.plays.filter((p) => p.bonus).reduce((n, p) => n + (PER[p.tier] || 0), 0);
    if (bonus) lines.push(["Bonus play", bonus]);
    if (game.result && game.result.win) lines.push(["Win", BONUS.win]);
    if (game.mode === "daily") lines.push(["Daily", BONUS.daily]);
    if (opts.best) lines.push(["Personal best", BONUS.best]);
    if (opts.missions && opts.missions.length) lines.push([opts.missions.length > 1 ? "Missions" : "Mission", opts.missions.reduce((n, m) => n + m.xp, 0)]);
    return { lines, sum: lines.reduce((n, l) => n + l[1], 0) };
  }

  // Add a game's XP. Call after B.badges.record (the backfill reads stats, which then include
  // this game's answers, so the game's own XP is not added twice for a first-time award).
  function award(game, opts = {}) {
    const w = worth(game, opts);
    const stored = B.db.stats.xp();
    const after = stored === null ? fromStats(B.db.stats.get()) + (w.sum - (w.lines[0][1] + (game.result && game.result.win ? BONUS.win : 0))) : stored + w.sum;
    const before = after - w.sum;
    B.db.stats.saveXp(after);
    const a = level(before), b = level(after);
    return { ...w, before, after, from: a, to: b, up: b.lv > a.lv, newTitle: b.title !== a.title ? b.title : null };
  }

  B.career = { level, total, worth, award, nextTitle, PER, BONUS };
}
