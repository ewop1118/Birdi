#!/usr/bin/env node
/* Birdi · tools/estimate-odds.js
   Fills in "p" (the estimated share of players who'd give an answer) for answers that don't have
   one yet, and rewrites them in the { main, aliases, p } format.

   Write new answers with a rough hint instead of a p:  { "main": "Boston", "tier": "broad" }
   (broad = most people think of it · medium = solid · niche = deep cut), in rough order of how
   popular they are, then run:   node tools/estimate-odds.js
   Answers that already have a p are left alone. You can always type a p by hand instead.

   Model for a question with no p yet: each answer gets a weight from its hint and its position
   among answers with the same hint (earlier = more popular), and the weights are scaled so all
   valid answers together make up VALID_SHARE of plays (the rest are misses). The weights were
   tuned so that across all questions about 65% of answers given are Common, 25% Solid, 8% Rare
   and under 2% Legendary (check with tools/simulate-odds.js). */
const fs = require("fs"), path = require("path");

const VALID_SHARE = 0.85;
const MODEL = { broad: [1, 0.86], medium: [0.24, 0.89], niche: [0.012, 0.87] };   // [first weight, decay per position]
const SINGLE = { broad: 0.15, medium: 0.04, niche: 0.008 };                        // one new answer in a question that has p's
const round = (p) => Number(p.toPrecision(2));

function fill(q) {
  const missing = q.answers.filter((a) => typeof a.p !== "number");
  if (!missing.length) return 0;
  if (missing.length === q.answers.length) {
    const idx = { broad: 0, medium: 0, niche: 0 };
    const w = q.answers.map((a) => { const t = MODEL[a.tier] ? a.tier : "medium"; const [b, r] = MODEL[t]; return b * Math.pow(r, idx[t]++); });
    const sum = w.reduce((x, y) => x + y, 0);
    q.answers.forEach((a, i) => { a.p = round((w[i] / sum) * VALID_SHARE); });
  } else for (const a of missing) a.p = SINGLE[a.tier] || SINGLE.medium;
  q.answers = q.answers.map((a) => {
    const out = { main: a.main || a.name };
    if (a.aliases && a.aliases.length) out.aliases = a.aliases;
    out.p = a.p;
    for (const [k, v] of Object.entries(a)) if (!["main", "name", "aliases", "p", "tier"].includes(k)) out[k] = v;
    return out;
  });
  return missing.length;
}

module.exports = { fill };
if (require.main !== module) return;
const dir = path.join(__dirname, "..", "data", "questions");
let n = 0;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const file = path.join(dir, f), j = JSON.parse(fs.readFileSync(file, "utf8"));
  let c = 0;
  for (const q of j.questions) c += fill(q);
  if (c) { fs.writeFileSync(file, JSON.stringify(j, null, 1) + "\n"); console.log(`${f}: ${c} answers estimated`); n += c; }
}
console.log(n ? `Done: ${n} answers.` : "Every answer already has a p.");
