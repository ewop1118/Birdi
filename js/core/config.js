/* Birdi · core/config.js
   Every tunable number for answer checking, odds and scoring lives here, in one object.
   Loaded first in the browser (as B.CONFIG) and by the Node tools/tests (require("./js/config.js")). */
(function (root) {
  const CONFIG = {
    // The app version shown in the footer and Settings. Bump it with each release (and package.json).
    version: "1.3.1",

    // Submitting
    graceMs: 300,            // a submit up to this long after the play clock hits 0 still counts

    // Odds → points.  p = (timesGiven + estimate * blendWeight) / (totalPlays + blendWeight)
    blendWeight: 20,
    // points = round(100 * min(1, log10(1 / p) / pointsDivisor))
    pointsDivisor: 2.5,
    // Tier cutoffs on p (an answer is in the rarest tier whose cutoff it is at or under)
    tiers: {
      solid: 0.10,           // p ≤ 0.10  → Solid      (≈40+ points)
      rare: 0.03,            // p ≤ 0.03  → Rare       (≈61+ points)
      legendary: 0.005,      // p ≤ 0.005 → Legendary  (≈92+ points)
    },
    // Legendary also needs this many real plays of the question; until then it is capped at Rare.
    legendaryMinPlays: 50,
    // Fallback estimate when an answer has no p in the data
    defaultP: 0.05,

    // How points turn into distance in the sports that have distance
    football: { perPoint: 0.42, offset: -4, min: 2 },   // yards = max(min, round(points * perPoint + offset))
    golf: { base: 40, perPoint: 2.4 },                  // yards = round(base + points * perPoint)

    // Answer checking
    fuzzy: { exactUpTo: 3, oneTypoUpTo: 7 },            // ≤3 letters exact · 4–7 one typo · 8+ two typos
    missLogMax: 500,                                    // wrong answers kept on this device

    // Practice adapts to misses: each miss adds 1 to "struggle", each accepted answer takes off
    // relief (never below 0, never above max). At struggle n the next prompt comes from the easiest
    // easiestShare[n] of the prompts left to draw (easier = more accepted answers / more real hits).
    adaptive: { relief: 1, max: 3, easiestShare: [1, 0.6, 0.35, 0.2], minPool: 3 },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = CONFIG;
  else { root.B = root.B || {}; root.B.CONFIG = CONFIG; }
})(typeof window !== "undefined" ? window : globalThis);
