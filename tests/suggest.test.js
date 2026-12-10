/* Autocomplete: 3+ letters, at most 3 items, stays on topic, never gives the answer away. */
const assert = require("assert");
const { browser, suite } = require("./helpers.js");
const { t, done } = suite();

(async () => {
  const B = browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/core/config.js", "js/core/match.js", "js/core/odds.js", "js/core/seed.js", "js/data/questions.js"]);
  await B.data.loadConfig();
  const sets = ["general", "biology", "us-history", "spanish-language"];
  for (const s of sets) await B.data.loadSet(s);
  const prompts = sets.flatMap((s) => B.data.prompts(s));

  await t("nothing under 3 letters", () => {
    for (const p of prompts.slice(0, 40)) for (const a of p.answers.slice(0, 3)) assert.strictEqual(B.data.suggest(p, a.name.slice(0, 2)).length, 0);
  });
  await t("never more than 3 suggestions", () => {
    for (const p of prompts) for (const a of p.answers.slice(0, 5)) assert.ok(B.data.suggest(p, a.name.slice(0, 3)).length <= 3);
  });
  await t("suggestions don't reveal which are right: wrong answers show up as often as right ones", () => {
    let withDecoy = 0, total = 0;
    for (const p of prompts) for (const a of p.answers.slice(0, 6)) {
      const out = B.data.suggest(p, a.name.slice(0, 3));
      if (out.length < 2) continue;
      total++;
      if (out.some((n) => B.data.match(p, n).kind === "none")) withDecoy++;
    }
    assert.ok(total > 50, "enough samples");
    assert.ok(withDecoy / total > 0.25, `only ${withDecoy}/${total} lists contained a wrong answer`);
  });
  await t("suggestions are sorted by spelling closeness, not by rarity", () => {
    const p = prompts.find((x) => x.answers.length > 20);
    const typed = p.answers[0].name.slice(0, 3);
    const out = B.data.suggest(p, typed);
    const starts = out.filter((n) => B.data.norm(n).startsWith(B.data.norm(typed)));
    assert.deepStrictEqual([...out.slice(0, starts.length)], [...starts]);
  });
  await t("nonsense gives no list", () => {
    for (const p of prompts.slice(0, 30)) assert.strictEqual(B.data.suggest(p, "qzxv").length, 0);
  });
  await t("a typo still gets the right spelling offered (autocorrect)", () => {
    const p = prompts.find((x) => x.answers.some((a) => a.name === "Poseidon")) || prompts[0];
    const a = p.answers.find((x) => x.name === "Poseidon") || p.answers.find((x) => x.name.length >= 7);
    const typo = a.name.slice(0, 2) + a.name[3] + a.name[2] + a.name.slice(4);
    assert.ok(B.data.suggest(p, typo).includes(a.name), `${typo} → ${B.data.suggest(p, typo)}`);
    assert.strictEqual(B.data.match(p, typo).a.name, a.name);
  });
  await t("always 2–3 suggestions or none, never a lone one", () => {
    for (const p of prompts) for (const a of p.answers) for (const L of [3, 4, 6]) {
      const n = B.data.suggest(p, a.name.slice(0, L)).length;
      assert.ok(n === 0 || (n >= 2 && n <= 3), `${p.id} "${a.name.slice(0, L)}" gave ${n}`);
    }
  });
  await t("typing an alias doesn't list only right answers more often than typing a name", () => {
    let lists = 0, onlyRight = 0;
    for (const p of prompts) for (const a of p.answers) for (const al of a.aliases || []) {
      const out = B.data.suggest(p, al.slice(0, 4));
      if (!out.length) continue;
      lists++;
      if (out.every((n) => B.data.match(p, n).kind !== "none")) onlyRight++;
    }
    assert.ok(lists > 50 && onlyRight / lists < 0.5, `${onlyRight}/${lists} alias lists were all right answers`);
  });
  done();
})();
