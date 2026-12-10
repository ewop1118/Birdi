/* The data layer: defaults, saving, daily progress, premium flag. */
const assert = require("assert");
const { browser, suite } = require("./helpers.js");
const { t, done } = suite();
const load = () => browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js"]);

(async () => {
  await t("settings have safe defaults", () => {
    const B = load();
    assert.strictEqual(B.db.settings.get("theme"), "retro");
    assert.strictEqual(B.db.settings.get("muted"), true);
    assert.strictEqual(B.db.settings.get("textSize"), "m");
    assert.strictEqual(B.db.team.get(), null);
  });
  await t("team and settings save", () => {
    const B = load();
    B.db.team.save({ team: "Owls", city: "Reno" });
    B.db.settings.set("theme", "christmas");
    assert.strictEqual(B.db.team.get().team, "Owls");
    assert.strictEqual(B.db.settings.get("theme"), "christmas");
    assert.ok(B.db.account.exportAll().team);
  });
  await t("daily results are kept per date and subject:sport", () => {
    const B = load();
    B.db.daily.save("2026-12-11", "biology", "golf", { score: "E" });
    B.db.daily.save("2026-12-11", "general", "golf", { score: "+1" });
    assert.strictEqual(B.db.daily.on("2026-12-11")["biology:golf"].score, "E");
    assert.strictEqual(Object.keys(B.db.daily.on("2026-12-11")).length, 2);
    assert.strictEqual(Object.keys(B.db.daily.on("2026-12-12")).length, 0);
    B.db.daily.saveLive("biology", "golf", { x: 1 });
    assert.strictEqual(B.db.daily.live("biology", "golf").x, 1);
    B.db.daily.clearLive("biology", "golf");
    assert.strictEqual(B.db.daily.live("biology", "golf"), null);
  });
  await t("premium is off by default and gates only listed extras", () => {
    const B = load();
    assert.strictEqual(B.db.premium.isPremium(), false);
    assert.strictEqual(B.db.premium.has("themes"), B.db.premium.FREE);   // free for everyone while FREE is on
    assert.strictEqual(B.db.premium.has("customColors"), B.db.premium.FREE);
    B.db.premium.setPreview(true);
    assert.strictEqual(B.db.premium.has("themes"), true);
    assert.strictEqual(B.db.premium.has("dailyGame"), false);   // core play is never a Plus feature
  });
  await t("answer log keeps the newest entries", () => {
    const B = load();
    for (let i = 0; i < 12; i++) B.db.answers.logMiss({ typed: "x" + i }, 10);
    assert.strictEqual(B.db.answers.misses().length, 10);
    assert.strictEqual(B.db.answers.misses()[9].typed, "x11");
    B.db.answers.count("q1", "Boston"); B.db.answers.count("q1", null);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(B.db.answers.counts().q1)), { plays: 2, given: { Boston: 1 } });
  });
  done();
})();
