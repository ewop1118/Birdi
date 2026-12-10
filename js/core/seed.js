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
  // Today's prompt order for one subject and sport. ids are sorted first so file order never matters.
  const dailyOrder = (ids, date, set, sport) => shuffled([...ids].sort(), rng(hash(`birdi|${date}|${set}|${sport}`)));

  const api = { hash, rng, shuffled, dailyOrder };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.B = root.B || {}; root.B.seed = api; }
})(typeof window !== "undefined" ? window : globalThis);
