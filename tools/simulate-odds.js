#!/usr/bin/env node
/* Birdi · tools/simulate-odds.js  (dev only)
   Simulates fake players answering every question, each picking an answer with probability p
   (and missing with the rest), then prints how often each tier comes up:
     1. today, with only the estimates (Legendary capped at Rare: no question has real plays yet)
     2. the estimates alone, as if every question already had enough real plays
     3. after blending in the simulated players' own counts (what real data would do)
   Usage: node tools/simulate-odds.js [players=10000] [set id, e.g. biology]
   All numbers come from js/core/config.js. */
const fs = require("fs"), path = require("path");
const CONFIG = require("../js/core/config.js"), O = require("../js/core/odds.js");

const players = Number(process.argv[2]) || 10000;
const only = process.argv[3];
const dir = path.join(__dirname, "..", "data", "questions");
const qs = [];
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json") && (!only || f === only + ".json"))) {
  for (const q of JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).questions) qs.push(q.answers.map((a) => ({ ...a, name: a.main || a.name })));
}
if (!qs.length) { console.error("No questions found."); process.exit(1); }

let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
const TIERS = ["broad", "medium", "niche", "legend"];
const tally = () => ({ broad: 0, medium: 0, niche: 0, legend: 0, miss: 0, pts: 0, n: 0 });
const today = tally(), uncapped = tally(), blended = tally();

for (const answers of qs) {
  const ps = answers.map(O.estimate);
  const cum = []; let c = 0;
  for (const p of ps) cum.push((c += p));
  const given = new Array(answers.length).fill(0);
  const picks = [];
  for (let i = 0; i < players; i++) {
    const r = rnd();
    let k = -1;
    if (r < c) { let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] > r) hi = m; else lo = m + 1; } k = lo; given[k]++; }
    picks.push(k);
  }
  const stats = { plays: players, given: Object.fromEntries(answers.map((a, i) => [a.name, given[i]])) };
  for (const k of picks) {
    for (const [t, q] of [[today, null], [uncapped, { plays: 1e9, given: {} }], [blended, stats]]) {
      t.n++;
      if (k < 0) { t.miss++; continue; }
      let s;
      if (q && q.plays === 1e9) { const p = O.estimate(answers[k]); s = { tier: O.tierOf(p, 1e9), points: O.points(p) }; }
      else s = O.score(answers[k], q);
      t[s.tier]++; t.pts += s.points;
    }
  }
}

const pct = (x, n) => `${((x / n) * 100).toFixed(2).padStart(6)}%`;
function show(title, t) {
  const valid = t.n - t.miss;
  console.log(`\n${title}`);
  console.log(`  answers: ${t.n.toLocaleString()} · misses ${pct(t.miss, t.n)} · avg points per valid answer ${(t.pts / valid).toFixed(1)}`);
  for (const k of TIERS) console.log(`  ${O.LABEL[k].padEnd(10)} ${pct(t[k], valid)} of valid answers`);
}
console.log(`Birdi odds simulator: ${players.toLocaleString()} fake players × ${qs.length} questions${only ? ` (${only})` : ""}`);
console.log(`Config: blend weight ${CONFIG.blendWeight} · divisor ${CONFIG.pointsDivisor} · cutoffs solid ≤${CONFIG.tiers.solid} rare ≤${CONFIG.tiers.rare} legendary ≤${CONFIG.tiers.legendary} · Legendary needs ${CONFIG.legendaryMinPlays} real plays`);
show("1. Today (estimates only, no real plays yet, so Legendary is capped at Rare)", today);
show("2. Estimates only, if every question had enough real plays", uncapped);
show(`3. After blending in these ${players.toLocaleString()} simulated plays per question`, blended);
console.log("\nTargets: Common most · Solid ≈25% · Rare ≈8% · Legendary ≈2% or less.");
