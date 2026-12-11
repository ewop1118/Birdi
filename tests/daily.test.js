/* Daily puzzle: Eastern-time dates and the date-seeded prompt order. */
const assert = require("assert");
const T = require("../js/utils/time.js");
const S = require("../js/core/seed.js");
const { browser, suite } = require("./helpers.js");
const { t, done } = suite();

(async () => {
  await t("today is the date in New York, not the device's zone", () => {
    assert.strictEqual(T.dateKey(new Date("2026-03-08T04:59:59Z")), "2026-03-07");   // 11:59:59 pm EST
    assert.strictEqual(T.dateKey(new Date("2026-03-08T05:00:00Z")), "2026-03-08");   // midnight EST
    assert.strictEqual(T.dateKey(new Date("2026-07-04T03:59:00Z")), "2026-07-03");   // 11:59 pm EDT
    assert.strictEqual(T.dateKey(new Date("2026-07-04T04:00:00Z")), "2026-07-04");
    assert.strictEqual(T.dateKey(new Date("2026-12-31T23:30:00Z")), "2026-12-31");   // 6:30 pm EST
  });
  await t("countdown reaches midnight Eastern, including daylight-saving days", () => {
    assert.strictEqual(T.msToMidnight(new Date("2026-07-04T03:00:00Z")), 3600000);           // 11 pm EDT → 1 h
    assert.strictEqual(T.msToMidnight(new Date("2026-03-08T05:00:00Z")), 23 * 3600000);      // spring forward: 23 h day
    assert.strictEqual(T.msToMidnight(new Date("2026-11-01T04:00:00Z")), 25 * 3600000);      // fall back: 25 h day
    assert.strictEqual(T.msToMidnight(new Date("2026-01-10T04:59:30Z")), 30000);
  });
  await t("addDays", () => {
    assert.strictEqual(T.addDays("2026-12-31", 1), "2027-01-01");
    assert.strictEqual(T.addDays("2026-03-01", -1), "2026-02-28");
    assert.strictEqual(T.addDays("2028-03-01", -1), "2028-02-29");
  });
  const ids = Array.from({ length: 50 }, (_, i) => `bio:q${i}`);
  await t("same date + subject + sport → same order, on any device", () => {
    assert.deepStrictEqual(S.dailyOrder(ids, "2026-12-11", "biology", "golf"), S.dailyOrder(ids, "2026-12-11", "biology", "golf"));
    assert.deepStrictEqual(S.dailyOrder([...ids].reverse(), "2026-12-11", "biology", "golf"), S.dailyOrder(ids, "2026-12-11", "biology", "golf"));
  });
  await t("different day or sport → different order, same prompts", () => {
    const a = S.dailyOrder(ids, "2026-12-11", "biology", "golf");
    const b = S.dailyOrder(ids, "2026-12-12", "biology", "golf");
    const c = S.dailyOrder(ids, "2026-12-11", "biology", "soccer");
    assert.notDeepStrictEqual(a, b); assert.notDeepStrictEqual(a, c);
    assert.deepStrictEqual([...a].sort(), [...ids].sort());
  });
  await t("daily: no prompt repeats until the whole class is used, and repeats stay 2/3 of the class apart", () => {
    const bank = Array.from({ length: 150 }, (_, i) => `bio:q${i}`);
    for (const sport of Object.keys(S.SPAN)) {
      const span = S.SPAN[sport], seq = [];
      for (let k = 0; k < 400; k++) {
        const deck = S.dailyOrder(bank, T.addDays("2026-12-01", k), "biology", sport);
        assert.strictEqual(new Set(deck).size, bank.length, "every deck holds the whole class");
        const day = deck.slice(0, span);
        assert.strictEqual(new Set(day).size, span, `${sport}: repeat inside one day`);
        seq.push(...day);
      }
      // each pass through the class uses every prompt once
      for (let c = 0; (c + 1) * bank.length <= seq.length; c++) assert.strictEqual(new Set(seq.slice(c * bank.length, (c + 1) * bank.length)).size, bank.length, `${sport}: pass ${c} repeats a prompt`);
      const last = new Map();
      seq.forEach((id, i) => { if (last.has(id)) assert.ok(i - last.get(id) >= 100, `${sport}: ${id} back after ${i - last.get(id)} prompts`); last.set(id, i); });
    }
  });
  await t("rng is deterministic and in [0, 1)", () => {
    const r1 = S.rng(42), r2 = S.rng(42);
    for (let i = 0; i < 1000; i++) { const x = r1(); assert.strictEqual(x, r2()); assert.ok(x >= 0 && x < 1); }
  });
  await t("daily deck from the real question bank, and practice never repeats until all seen", async () => {
    const B = browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/core/config.js", "js/core/match.js", "js/core/odds.js", "js/core/seed.js", "js/data/questions.js"]);
    await B.data.loadConfig();
    await B.data.loadSet("biology");
    const d1 = B.data.dailyDeck("biology", "football", "2026-12-11"), d2 = B.data.dailyDeck("biology", "football", "2026-12-11");
    assert.deepStrictEqual([...d1], [...d2]);
    assert.strictEqual(new Set(d1).size, B.data.count("biology"));
    const seen = new Set();
    for (let i = 0; i < B.data.count("biology"); i++) {
      const id = B.data.practiceNext("biology", []);
      assert.ok(!seen.has(id), `repeat at draw ${i + 1}: ${id}`);
      seen.add(id);
    }
    assert.strictEqual(seen.size, B.data.count("biology"));
    // after the whole set, a new cycle starts
    assert.ok(B.data.practiceNext("biology", []));
  });
  await t("practice: a new round doesn't start with the prompts that ended the last one", async () => {
    const B = browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/core/config.js", "js/core/match.js", "js/core/odds.js", "js/core/seed.js", "js/data/questions.js"]);
    await B.data.loadConfig();
    await B.data.loadSet("biology");
    const n = B.data.count("biology"), order = [];
    for (let i = 0; i < n * 3; i++) order.push(B.data.practiceNext("biology", []));
    for (let r = 0; r < 3; r++) assert.strictEqual(new Set(order.slice(r * n, (r + 1) * n)).size, n, `round ${r + 1} repeats a prompt`);
    const held = Math.min(30, Math.floor(n / 3));
    for (let r = 1; r < 3; r++) {
      const endOfLast = new Set(order.slice(r * n - held, r * n));
      const startOfNext = order.slice(r * n, (r + 1) * n - held);
      assert.ok(startOfNext.every((id) => !endOfLast.has(id)), `round ${r + 1} brought back a prompt from the end of round ${r} too soon`);
    }
  });
  await t("after misses, practice draws from the easier half (prompts with more accepted answers)", async () => {
    const B = browser(["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/core/config.js", "js/core/match.js", "js/core/odds.js", "js/core/seed.js", "js/data/questions.js"]);
    await B.data.loadConfig();
    await B.data.loadSet("biology");
    const sizes = B.data.prompts("biology").map((p) => p.answers.length).sort((x, y) => x - y);
    const mid = sizes[Math.floor(sizes.length / 2)];
    for (let i = 0; i < 20; i++) {
      const id = B.data.practiceNext("biology", [], true);
      assert.ok(B.data.get(id).answers.length >= mid, `${id} is not in the easier half`);
    }
  });
  done();
})();
