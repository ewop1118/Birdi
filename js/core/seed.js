/* Birdi · core/seed.js
   Seeded randomness for the daily puzzle: the same date, subject and sport always give the same
   prompt order, on every device. Pure functions, also loaded by the Node tests. */
(function (root) {
  // FNV-1a string hash → 32-bit seed
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  // mulberry32: small, fast, good enough for shuffling
  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffled(arr, rand) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  /* Daily decks never repeat a prompt until the whole class has been used.
     Each subject + sport has one endless sequence, made of passes ("cycles") through all its prompts.
     Day n takes the SPAN[sport] prompts at positions n·span … n·span + span − 1 of that sequence: the
     most prompts one game of that sport can use (its longest possible game, plus the audible). So no
     prompt comes back until every other prompt of the class has had its turn, and everyone still
     gets the same deck on the same date.
     Each pass is a seeded shuffle of the one before, with one rule: a prompt that came late in the
     last pass can't come early in the next. A prompt at place i may only go to place j ≥ i − N/3, so
     after a prompt is used, at least two thirds of the class (N − N/3 prompts) come before it again,
     even across the seam between two passes. Passes are counted from EPOCH so there are few to build. */
  const SPAN = { football: 40, basketball: 41, baseball: 17, soccer: 13, lacrosse: 17, golf: 11 };
  const DEFAULT_SPAN = 20;
  // whole days since 1970-01-01 for a "YYYY-MM-DD" date
  const dayNumber = (date) => { const [y, m, d] = String(date).split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const EPOCH = dayNumber("2026-12-01");
  function cycles(sorted, set, sport, upTo) {
    const N = sorted.length, K = Math.ceil(N / 3), out = [];
    let prev = shuffled(sorted, rng(hash(`birdi|cycle|${set}|${sport}|0`)));
    out.push(prev);
    for (let c = 1; c <= upTo; c++) {
      const rand = rng(hash(`birdi|cycle|${set}|${sport}|${c}`)), avail = [], order = [];
      for (let j = 0, next = 0; j < N; j++) {
        while (next < N && next - K <= j) avail.push(prev[next++]);   // prompts allowed at place j
        const r = Math.floor(rand() * avail.length);
        order.push(avail[r]); avail[r] = avail[avail.length - 1]; avail.pop();
      }
      out.push((prev = order));
    }
    return out;
  }
  // Today's prompt order for one subject and sport. ids are sorted first so file order never matters.
  // Starts with today's block; the rest of the class follows (in a seeded order) so a deck never runs dry.
  function dailyOrder(ids, date, set, sport) {
    const sorted = [...ids].sort(), N = sorted.length, span = SPAN[sport] || DEFAULT_SPAN;
    const dayRand = rng(hash(`birdi|${date}|${set}|${sport}`));
    // too few prompts to keep a few days apart: a fresh shuffle each day
    if (N < 3 * span) return shuffled(sorted, dayRand);
    const start = (dayNumber(date) - EPOCH) * span;
    // before the epoch (only old dates): the plain daily shuffle
    if (start < 0) return shuffled(sorted, dayRand);
    const passes = cycles(sorted, set, sport, Math.floor((start + span - 1) / N)), out = [];
    for (let pos = start; pos < start + span; pos++) out.push(passes[Math.floor(pos / N)][pos % N]);
    const inToday = new Set(out);
    return out.concat(shuffled(sorted.filter((id) => !inToday.has(id)), dayRand));
  }

  const api = { hash, rng, shuffled, dailyOrder, dayNumber, SPAN, EPOCH };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.B = root.B || {}; root.B.seed = api; }
})(typeof window !== "undefined" ? window : globalThis);
