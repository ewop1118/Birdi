/* Career XP and levels. */
const assert = require("assert");
const { browser, suite } = require("./helpers.js");
const { t, done } = suite();
const load = () => browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/core/career.js"]);
const game = (tiers, win, mode = "practice") => ({ mode, result: { win }, plays: tiers.map((tier) => ({ tier })) });

(async () => {
  await t("levels and titles follow the XP curve", () => {
    const B = load();
    assert.deepStrictEqual([B.career.level(0).lv, B.career.level(0).title], [1, "Rookie"]);
    assert.strictEqual(B.career.level(149).lv, 1);
    assert.strictEqual(B.career.level(150).lv, 2);
    assert.strictEqual(B.career.level(150 + 200).lv, 3);
    assert.strictEqual(B.career.level(350).title, "Starter");
    assert.strictEqual(B.career.level(1e9).title, "GOAT");
  });
  await t("a game's XP adds plays, win, daily and personal best", () => {
    const B = load();
    const w = B.career.worth(game(["broad", "niche", "inc"], true, "daily"), { best: true });
    assert.strictEqual(w.sum, 10 + 40 + 2 + 50 + 25 + 30);
  });
  await t("a run of right answers adds a streak bonus from the 3rd in a row", () => {
    const B = load();
    const w = B.career.worth(game(["broad", "broad", "broad", "broad", "inc", "broad", "broad", "broad"], false));
    const bonus = w.lines.find((l) => l[0] === "Streak bonus");
    assert.strictEqual(bonus[1], 5 * 3);   // 3rd and 4th, then (after the miss) the 3rd again
  });
  await t("the daily bonus play counts its answer XP twice", () => {
    const B = load();
    const g = game(["broad", "niche"], false);
    g.plays[1].bonus = true;
    assert.deepStrictEqual(B.career.worth(g).lines.find((l) => l[0] === "Bonus play")[1], 40);
  });
  await t("first award backfills from lifetime stats without double counting", () => {
    const B = load();
    // stats already include this game (recorded first): 1 win, broad+niche answers
    B.db.stats.save({ games: 1, wins: 1, ans: { broad: 1, medium: 0, niche: 1, inc: 0 } });
    const r = B.career.award(game(["broad", "niche"], true, "daily"));
    assert.strictEqual(r.after, 10 + 40 + 50 + 25);
    assert.strictEqual(r.before, 0);
    const r2 = B.career.award(game(["medium"], false));
    assert.strictEqual(r2.after, r.after + 20);
    assert.strictEqual(B.db.stats.xp(), r2.after);
  });
  await t("old saves without xp show backfilled total", () => {
    const B = load();
    B.db.stats.save({ wins: 2, ans: { broad: 3, niche: 1 } });
    assert.strictEqual(B.career.total(), 100 + 30 + 40);
  });
  done();
})();
