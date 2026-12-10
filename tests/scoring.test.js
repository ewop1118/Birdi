/* Odds-based scoring, tiers, and how points turn into plays in each sport. */
const assert = require("assert");
const C = require("../js/core/config.js");
const O = require("../js/core/odds.js");
const { browser, suite } = require("./helpers.js");
const { t, done } = suite();

(async () => {
  await t("points formula: round(100 · min(1, log10(1/p) / 2.5))", () => {
    assert.strictEqual(O.points(0.3), 21);
    assert.strictEqual(O.points(0.1), 40);
    assert.strictEqual(O.points(0.01), 80);
    assert.strictEqual(O.points(0.001), 100);
    assert.strictEqual(O.points(1), 0);
  });
  await t("tiers by p, Legendary only with enough real plays", () => {
    assert.strictEqual(O.tierOf(0.3), "broad");
    assert.strictEqual(O.tierOf(0.08), "medium");
    assert.strictEqual(O.tierOf(0.02), "niche");
    assert.strictEqual(O.tierOf(0.004, 0), "niche");                      // capped at Rare
    assert.strictEqual(O.tierOf(0.004, C.legendaryMinPlays - 1), "niche");
    assert.strictEqual(O.tierOf(0.004, C.legendaryMinPlays), "legend");
  });
  await t("blending real counts: p = (given + est·20) / (plays + 20)", () => {
    const a = { name: "Boston", p: 0.2 };
    assert.strictEqual(O.blended(a, null), 0.2);
    assert.ok(Math.abs(O.blended(a, { plays: 80, given: { Boston: 8 } }) - (8 + 0.2 * 20) / 100) < 1e-12);
    // a "rare" estimate that real players give a lot becomes common
    const s = O.score({ name: "X", p: 0.001 }, { plays: 1000, given: { X: 400 } });
    assert.strictEqual(s.tier, "broad");
  });
  await t("rarer answers score more", () => {
    let last = -1;
    for (const p of [0.5, 0.2, 0.05, 0.01, 0.002]) { const pts = O.points(p); assert.ok(pts > last); last = pts; }
  });
  await t("football yards and golf distance grow with points", () => {
    const B = browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/core/config.js", "js/core/odds.js", "js/core/game.js"]);
    const fb = B.SPORTS.football, gf = B.SPORTS.golf;
    const yards = (pts) => { const s = fb.init(); fb.play(s, "broad", pts); return s.yl - 20; };
    const dist = (pts) => { const s = gf.init(); gf.play(s, "broad", pts); return 540 - s.left; };
    assert.ok(yards(20) < yards(50) && yards(50) < yards(95));
    assert.ok(dist(20) < dist(50) && dist(50) < dist(95));
    assert.strictEqual(dist(100), C.golf.base + 100 * C.golf.perPoint);
    // a miss costs a down / a stroke and gains nothing
    const s = fb.init(); fb.play(s, null); assert.strictEqual(s.yl, 20); assert.strictEqual(s.down, 2);
  });
  const load = () => browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/core/config.js", "js/core/odds.js", "js/core/seed.js", "js/core/game.js"]);
  await t("basketball: answers move the ball into range, then the next one is the shot", () => {
    const B = load(), bk = B.SPORTS.basketball;
    // from half court any right answer reaches the wing or closer; no points yet
    for (const [tier, spot] of [["broad", 2], ["medium", 3], ["niche", 4], ["legend", 4]]) { const s = bk.init(); bk.play(s, tier); assert.strictEqual(s.spot, spot, tier); assert.strictEqual(s.pts, 0); }
    // the shot: Rare = 3 (three from the wing, and-one inside), Solid = jumper 2
    const shot = (move, tier) => { const s = bk.init(); bk.play(s, move); bk.play(s, tier); return s; };
    assert.strictEqual(shot("broad", "niche").pts, 3);
    assert.strictEqual(shot("broad", "niche").threes, 1);
    assert.strictEqual(shot("niche", "niche").pts, 3);
    assert.strictEqual(shot("niche", "legend").pts, 3);
    assert.strictEqual(shot("medium", "medium").pts, 2);
    // a weak shot can miss: it's either 2 or an empty possession, never anything else
    for (let i = 0; i < 50; i++) { const s = bk.init(); s.seed = i; bk.play(s, "broad"); bk.play(s, "broad", 10); assert.ok(s.pts === 2 || s.to === 1); assert.strictEqual(s.spot, 1); }
    // wrong answers are steals or blocks; four ends it; 10 points wins
    const s = bk.init(); for (let i = 0; i < 4; i++) bk.play(s, null);
    assert.strictEqual(s.done, "lose");
    const w = bk.init(); while (!w.done) { bk.play(w, "medium"); bk.play(w, "niche"); }
    assert.strictEqual(w.done, "win"); assert.ok(w.pts >= 10);
  });
  await t("soccer and lacrosse: rarer answers pass farther; very common ones lose ground or get picked off", () => {
    const B = load();
    for (const id of ["soccer", "lacrosse"]) {
      const sp = B.SPORTS[id];
      const gain = (t, pts) => { const s = sp.init(), x0 = s.x; const r = sp.play(s, t, pts); return [s.x - x0, r.kind]; };
      assert.ok(gain("broad", 25)[0] < gain("medium", 50)[0] && gain("medium", 50)[0] < gain("niche", 80)[0], id);
      assert.strictEqual(gain("broad", 12)[1], "back", id);
      assert.ok(gain("broad", 12)[0] < 0, id);
      assert.strictEqual(gain("broad", 4)[1], "int", id);
      assert.strictEqual(gain(null, 0)[1], "int", id);
      // reach range, then the next answer is a shot; Legendary always scores
      const s2 = sp.init(); while (sp.play(s2, "medium", 45).kind === "pass" && s2.n < 5) if (s2.x >= (id === "soccer" ? 65 : 72)) break;
      assert.ok(s2.x >= (id === "soccer" ? 65 : 72), id);
      const r = sp.play(s2, "legend", 97);
      assert.strictEqual(r.kind, "goal", id); assert.strictEqual(s2.goals, 1);
      // a shot is a goal or a save, never a pass
      for (let i = 0; i < 30; i++) { const s3 = sp.init(); s3.seed = i; while (s3.x < (id === "soccer" ? 65 : 72)) sp.play(s3, "medium", 45); assert.ok(["goal", "save"].includes(sp.play(s3, "broad", 30).kind)); }
    }
  });
  await t("soccer is 12 plays, lacrosse 16 (4 quarters); same answers, same result", () => {
    const B = load();
    for (const [id, n] of [["soccer", 12], ["lacrosse", 16]]) {
      const sp = B.SPORTS[id], run = () => { const s = sp.init(); s.seed = 7; let k = 0; while (!sp.done(s)) sp.play(s, ["broad", "medium", "niche", null][k++ % 4], [30, 50, 75, 0][(k - 1) % 4]); return s; };
      const a = run(), b = run();
      assert.strictEqual(a.n, n); assert.deepStrictEqual(a, b);
    }
  });
  done();
})();
