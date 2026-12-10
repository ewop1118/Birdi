#!/usr/bin/env node
/* Birdi · tools/merge-stats.js
   Adds exported answer counts (Settings → Answer log → Export answer counts) into
   data/answer-stats.json, which the game blends into every answer's odds.
   Usage: node tools/merge-stats.js birdi-answer-counts-*.json
   Each file looks like { "questions": { "<prompt id>": { "plays": 3, "given": { "Boston": 1 } } } }.
   Only merge each export once: counts are added, not replaced. */
const fs = require("fs"), path = require("path");
const files = process.argv.slice(2);
if (!files.length) { console.log("Usage: node tools/merge-stats.js <exported counts .json> [...]"); process.exit(1); }
const out = path.join(__dirname, "..", "data", "answer-stats.json");
const base = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : {};
base.questions = base.questions || {};
let plays = 0;
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const [id, q] of Object.entries(j.questions || {})) {
    const t = base.questions[id] || (base.questions[id] = { plays: 0, given: {} });
    t.plays += q.plays || 0; plays += q.plays || 0;
    for (const [name, n] of Object.entries(q.given || {})) t.given[name] = (t.given[name] || 0) + n;
  }
}
fs.writeFileSync(out, JSON.stringify(base, null, 1) + "\n");
console.log(`Merged ${files.length} file(s): ${plays} plays added. ${Object.keys(base.questions).length} prompts now have counts.`);
