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
  await t("basketball: Common 1, Solid 2, Rare and Legendary 3", () => {
    const B = browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/core/config.js", "js/core/odds.js", "js/core/game.js"]);
    const bk = B.SPORTS.basketball;
    for (const [tier, pts] of [["broad", 1], ["medium", 2], ["niche", 3], ["legend", 3]]) { const s = bk.init(); bk.play(s, tier); assert.strictEqual(s.pts, pts, tier); }
  });
  done();
})();
