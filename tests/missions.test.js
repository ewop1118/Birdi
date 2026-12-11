/* Daily missions. */
const assert = require("assert");
const { browser, suite } = require("./helpers.js");
const { t, done } = suite();
const load = () => browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/core/seed.js", "js/core/career.js", "js/core/missions.js"]);
const game = (sport, tiers, win) => ({ sport, mode: "practice", result: { win }, plays: tiers.map((tier) => ({ tier })) });

(async () => {
  await t("three missions a day, same for everyone, one sport win first", () => {
    const B = load(), B2 = load();
    const a = B.missions.today("2026-12-12").map((m) => m.id), b = B2.missions.today("2026-12-12").map((m) => m.id);
    assert.strictEqual(a.join(), b.join());
    assert.strictEqual(new Set(a).size, 3);
    assert.ok(a[0].startsWith("win_"));
  });
  await t("a matching game completes a mission once, and XP includes it", () => {
    const B = load();
    const [winM] = B.missions.today();
    const sport = winM.id.slice(4);
    const g = game(sport, ["niche", "niche", "niche", "niche", "niche", "niche", "niche"], true);
    const fresh = B.missions.check(g, { dailies: 4 });
    assert.ok(fresh.some((m) => m.id === winM.id));
    assert.ok(B.missions.list().every((m) => m.done), "this game satisfies every mission type");
    assert.strictEqual(B.missions.check(g, { dailies: 4 }).length, 0, "no double completion");
    const w = B.career.worth(g, { missions: fresh });
    assert.strictEqual(w.lines.pop()[1], fresh.reduce((n, m) => n + m.xp, 0));
  });
  await t("yesterday's progress doesn't carry over", () => {
    const B = load();
    B.db.missions.save({ date: "2000-01-01", done: ["rare2"] });
    assert.ok(B.missions.list().every((m) => !m.done));
  });
  done();
})();
