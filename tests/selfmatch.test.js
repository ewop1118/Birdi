/* Every answer and alias, typed exactly as written, must be accepted as that same answer.
   Catches aliases that normalise to another answer (e.g. "0^0" reading as "0/0"). */
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { browser, suite, ROOT } = require("./helpers.js");
const { t, done } = suite();

(async () => {
  const B = browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/core/config.js", "js/core/match.js", "js/core/odds.js", "js/core/seed.js", "js/data/questions.js"]);
  await B.data.loadConfig();
  const sets = fs.readdirSync(path.join(ROOT, "data/questions")).map((f) => f.replace(/\.json$/, ""));
  await t("every answer and alias matches itself", async () => {
    const bad = [];
    for (const s of sets) {
      await B.data.loadSet(s);
      B.data.prompts(s).forEach((p, i) => {
        for (const a of p.answers) for (const typed of [a.name, ...(a.aliases || [])]) {
          const m = B.data.match(p, typed), got = m.answer || m.a;
          if (m.kind === "none" || !got || got.name !== a.name) bad.push(`${s}#${i} "${typed}" (answer "${a.name}") → ${got ? `"${got.name}"` : "rejected"}`);
        }
      });
    }
    assert.strictEqual(bad.length, 0, `\n   ${bad.slice(0, 20).join("\n   ")}`);
  });
  done();
})();
