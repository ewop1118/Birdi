#!/usr/bin/env node
/* Birdi · tools/validate-questions.js   (npm run validate)
   Checks every question file listed in data/subjects.json:
     - each question has an id, a prompt and at least 8 answers; ids are unique everywhere
     - no prompt appears twice (within a class or across classes)
     - each answer has a "main" (or "name") and a p between 0 and 1
     - no two answers in a question normalise to the same text
     - decoys are never accepted answers
     - difficulty, when given, is easy, medium or hard
     - no duplicate or near-duplicate questions inside a class (tools/check-duplicates.js)
   Warns when a class has under 150 questions or a question has under 15 answers.
   Prints a per-class summary with the niche/broad spread. Exits 1 on errors. */
const fs = require("fs"), path = require("path");
const M = require("../js/core/match.js");
const O = require("../js/core/odds.js");
const { check: dupes } = require("./check-duplicates.js");
const ROOT = path.join(__dirname, "..");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "data/subjects.json"), "utf8"));
const sets = [{ id: cfg.general.id, file: cfg.general.file }, ...cfg.categories.flatMap((c) => c.classes.map((k) => ({ id: k.id, file: k.file || `data/questions/${k.id}.json` })))];

const errors = [], warnings = [], ids = new Map(), prompts = new Map();
const rows = [];
for (const s of sets) {
  const file = path.join(ROOT, s.file);
  if (!fs.existsSync(file)) { errors.push(`${s.id}: missing file ${s.file}`); continue; }
  let j;
  try { j = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { errors.push(`${s.file}: bad JSON (${e.message})`); continue; }
  const tiers = { broad: 0, medium: 0, niche: 0, legend: 0 };
  let answers = 0;
  for (const [i, q] of (j.questions || []).entries()) {
    const where = `${s.id} #${i + 1}`;
    if (!q.id) errors.push(`${where}: no id`);
    else if (ids.has(q.id)) errors.push(`${where}: id "${q.id}" also used in ${ids.get(q.id)}`);
    else ids.set(q.id, where);
    if (!q.prompt) { errors.push(`${where}: no prompt`); continue; }
    const pk = M.norm(q.prompt);
    if (prompts.has(pk)) errors.push(`${where}: prompt repeats ${prompts.get(pk)}: "${q.prompt}"`);
    else prompts.set(pk, where);
    if (!Array.isArray(q.answers) || q.answers.length < 8) errors.push(`${where}: needs at least 8 answers (has ${(q.answers || []).length})`);
    else if (q.answers.length < 15) warnings.push(`${where}: only ${q.answers.length} answers (aim for 15+): "${q.prompt}"`);
    if (q.difficulty !== undefined && !["easy", "medium", "hard"].includes(q.difficulty)) errors.push(`${where}: difficulty must be easy, medium or hard`);
    const seen = new Map();
    for (const a of q.answers || []) {
      const name = a.main || a.name;
      if (!name) { errors.push(`${where}: an answer has no "main"`); continue; }
      if (!(typeof a.p === "number" && a.p > 0 && a.p <= 1)) errors.push(`${where}: "${name}" needs a p between 0 and 1 (run node tools/estimate-odds.js)`);
      // Garbled text, e.g. "Limit of^n" or a lone ")" where a parenthesised part went missing.
      for (const t of [name, ...(a.aliases || [])]) {
        const opens = (t.match(/\(/g) || []).length, closes = (t.match(/\)/g) || []).length;
        // A trailing operator ("f(b) - f(a)) /") also means the end was cut off.
        if (opens !== closes || /(?:\b(?:of|is|equals)|=)\s*[/^]/i.test(t) || /(?<![=<>!])=\s*$|[/^]\s*$/.test(t) || !/[\p{L}\p{N}=<>!+*%&|]/u.test(t)) errors.push(`${where}: "${t}" looks garbled (missing text or unbalanced parentheses)`);
      }
      const k = M.norm(name);
      if (seen.has(k)) warnings.push(`${where}: "${name}" and "${seen.get(k)}" are the same answer`);
      seen.set(k, name);
      tiers[O.tierOf(O.estimate(a), 1e9)]++; answers++;
    }
    if (q.decoys && q.answers) {
      const prep = M.prepare(q);
      // like the game: a typed decoy is a known wrong answer, so it is never stretched into a typo match
      const vocab = new Set(q.decoys.map(M.norm).filter((k) => !prep.keys.has(k)));
      for (const d of q.decoys) { const m = M.match(prep, d, vocab); if (m.a) errors.push(`${where}: decoy "${d}" is accepted as an answer (${m.kind} match for "${m.a.name}")`); }
    }
  }
  const n = (j.questions || []).length;
  if (n < 150) warnings.push(`${s.id}: only ${n} questions (aim for 150+)`);
  for (const d of dupes(s.id, j.questions || [])) errors.push(d.replace(/\n\s*/g, " · "));
  rows.push([s.id, n, answers, ...["broad", "medium", "niche", "legend"].map((t) => `${Math.round((tiers[t] / Math.max(1, answers)) * 100)}%`)]);
}

console.log("class".padEnd(26) + "qs".padStart(4) + "answers".padStart(9) + "  common  solid   rare  legend (share of answers listed)");
for (const r of rows) console.log(String(r[0]).padEnd(26) + String(r[1]).padStart(4) + String(r[2]).padStart(9) + r.slice(3).map((x) => x.padStart(8)).join(""));
console.log(`\n${rows.reduce((n, r) => n + r[1], 0)} questions in ${rows.length} files.`);
if (warnings.length) console.log(`\n${warnings.length} warning(s):\n  ` + warnings.slice(0, 40).join("\n  ") + (warnings.length > 40 ? `\n  …and ${warnings.length - 40} more` : ""));
if (errors.length) { console.log(`\n${errors.length} error(s):\n  ` + errors.slice(0, 60).join("\n  ")); process.exit(1); }
console.log("\nNo errors.");
