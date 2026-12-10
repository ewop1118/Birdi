/* Themes: the Auto (seasonal) dates and the Birdi Plus gate on Neon Night. */
const assert = require("assert");
const { browser, suite } = require("./helpers.js");
const { t, done } = suite();
const FILES = ["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/data/themes.js"];
const load = (store = {}) => browser(FILES, Object.fromEntries(Object.entries(store).map(([k, v]) => ["birdi:v1:" + k, JSON.stringify(v)])));

(async () => {
  await t("Retro is the default theme", () => {
    const B = load();
    assert.strictEqual(B.themes.pref, "retro");
    assert.strictEqual(B.themes.id(), "retro");
  });
  await t("Auto follows the season (Eastern date)", () => {
    const B = load();
    assert.strictEqual(B.themes.auto("2026-10-14"), "retro");
    assert.strictEqual(B.themes.auto("2026-10-15"), "halloween");
    assert.strictEqual(B.themes.auto("2026-10-31"), "halloween");
    assert.strictEqual(B.themes.auto("2026-11-01"), "retro");
    assert.strictEqual(B.themes.auto("2026-12-01"), "christmas");
    assert.strictEqual(B.themes.auto("2026-12-31"), "christmas");
    assert.strictEqual(B.themes.auto("2027-01-01"), "retro");
  });
  await t("Auto is saved and resolves to a real theme", () => {
    const B = load({ theme: "auto" });
    assert.strictEqual(B.themes.pref, "auto");
    assert.ok(B.themes.list[B.themes.id()]);
    assert.strictEqual(B.themes.current(), B.themes.list[B.themes.auto()]);
  });
  await t("Neon Night is open to everyone while Plus is free, and needs Plus otherwise", () => {
    const free = load({ theme: "neon" });
    if (free.db.premium.FREE) { assert.strictEqual(free.themes.id(), "neon"); return; }
    assert.strictEqual(free.themes.id(), "retro");
    free.themes.pref = "neon";
    assert.strictEqual(free.themes.pref, "retro");
    const plus = load({ theme: "neon", plus: true });
    assert.strictEqual(plus.themes.id(), "neon");
  });
  await t("old saves fall back safely", () => {
    assert.strictEqual(load({ theme: "football" }).themes.id(), "retro");
    assert.strictEqual(load({ theme: "nonsense" }).themes.id(), "retro");
    assert.strictEqual(load({ theme: "halloween" }).themes.id(), "halloween");
  });
  done();
})();
