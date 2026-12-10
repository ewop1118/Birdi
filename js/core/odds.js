/* Birdi · core/odds.js
   Odds-based scoring. Every accepted answer has an estimated share of players who'd give it
   (p in the question data: common ≈ 0.30, obscure ≈ 0.01). Real answer counts, when there are
   any (data/answer-stats.json), are blended in:

     p      = (timesGiven + estimate × blendWeight) / (totalPlays + blendWeight)
     points = round(100 × min(1, log10(1/p) / pointsDivisor))

   Tiers come from p (cutoffs in config.js). Legendary also needs legendaryMinPlays real plays of
   the question; until then the best an answer can be is Rare.

   Internally the tiers keep their old keys so saved stats still add up:
     broad = Common · medium = Solid · niche = Rare · legend = Legendary */
(function (root) {
  const CONFIG = (typeof module !== "undefined" && module.exports) ? require("./config.js") : root.B.CONFIG;

  const LABEL = { broad: "Common", medium: "Solid", niche: "Rare", legend: "Legendary" };
  const ORDER = { broad: 1, medium: 2, niche: 3, legend: 4 };

  const estimate = (a) => (typeof a.p === "number" && a.p > 0 ? a.p : CONFIG.defaultP);

  // q: { plays, given: { "<answer name>": count } } or null
  function blended(a, q) {
    const W = CONFIG.blendWeight, plays = (q && q.plays) || 0;
    const given = (q && q.given && q.given[a.name]) || 0;
    return Math.min(1, Math.max(1e-6, (given + estimate(a) * W) / (plays + W)));
  }
  const points = (p) => Math.round(100 * Math.min(1, Math.max(0, Math.log10(1 / p) / CONFIG.pointsDivisor)));

  function tierOf(p, plays = 0) {
    const t = CONFIG.tiers;
    if (p <= t.legendary) return plays >= CONFIG.legendaryMinPlays ? "legend" : "niche";
    if (p <= t.rare) return "niche";
    if (p <= t.solid) return "medium";
    return "broad";
  }

  // Everything the game needs to score one accepted answer.
  function score(a, q) {
    const p = blended(a, q), plays = (q && q.plays) || 0;
    return { p, est: estimate(a), plays, points: points(p), tier: tierOf(p, plays) };
  }

  const api = { LABEL, ORDER, estimate, blended, points, tierOf, score };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.B = root.B || {}; root.B.odds = api; }
})(typeof window !== "undefined" ? window : globalThis);
