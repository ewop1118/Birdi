#!/usr/bin/env node
/* Birdi · tools/check-duplicates.js   (npm run dupes; also part of npm run validate)
   Finds duplicate and near-duplicate questions inside each class:
     - same prompt once normalised ("Name an enzyme." / "name a enzyme")
     - near-same wording: the prompts' content words overlap a lot (Jaccard ≥ PROMPT_SIM) and so
       do their answers (≥ WORDING_ANSWERS of the smaller list; "a way Congress checks the
       president" and "a way the president checks Congress" read alike but are different questions)
     - same question in other words: the accepted answers overlap a lot. Two questions count as
       near-duplicates when at least ANSWER_SHARE of the smaller one's answers also answer the
       other AND at least BIG_SHARE of the bigger one's (both with ≥ 6 answers), since a player
       could give the same list to both. A narrow question inside a broad one ("an element named
       after a person" inside "an element") is a different question and is not flagged.
   A pair that was checked and really is two questions (WW1 countries / WW2 countries) is marked
   with "distinct": ["<other question id>"] on either question and is skipped.
   Prints each pair and exits 1 when it finds any. */
const fs = require("fs"), path = require("path");
const M = require("../js/core/match.js");
const ROOT = path.join(__dirname, "..");
const PROMPT_SIM = 0.8, WORDING_ANSWERS = 0.3, ANSWER_SHARE = 0.6, BIG_SHARE = 0.4;

const STOP = new Set("name a an the of in or and to for that is are was were be by on at with from as its it this your you one any some which what who".split(" "));
const words = (s) => new Set(M.norm(s).split(" ").filter((w) => !STOP.has(w)).map((w) => M.stem(w)));
const jaccard = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / (a.size + b.size - i || 1); };
const answerKeys = (q) => new Set(q.answers.map((a) => M.stem(M.norm(a.main || a.name))));

function check(set, questions) {
  const found = [];
  const qs = questions.map((q) => ({ q, key: M.norm(q.prompt), w: words(q.prompt), a: answerKeys(q) }));
  for (let i = 0; i < qs.length; i++) for (let j = i + 1; j < qs.length; j++) {
    const x = qs[i], y = qs[j];
    if ((x.q.distinct || []).includes(y.q.id) || (y.q.distinct || []).includes(x.q.id)) continue;
    let shared = 0; for (const k of x.a) if (y.a.has(k)) shared++;
    const small = shared / Math.max(1, Math.min(x.a.size, y.a.size)), big = shared / Math.max(1, x.a.size, y.a.size);
    let why = null;
    if (x.key === y.key) why = "same prompt";
    else if (jaccard(x.w, y.w) >= PROMPT_SIM && small >= WORDING_ANSWERS) why = `near-same wording (${Math.round(jaccard(x.w, y.w) * 100)}%)`;
    else if (Math.min(x.a.size, y.a.size) >= 6 && small >= ANSWER_SHARE && big >= BIG_SHARE) why = `${shared} shared answers (${Math.round(small * 100)}% of one list, ${Math.round(big * 100)}% of the other)`;
    if (why) found.push(`${set}: ${why}\n    "${x.q.prompt}"  (${x.q.id})\n    "${y.q.prompt}"  (${y.q.id})`);
  }
  return found;
}

function run() {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "data/subjects.json"), "utf8"));
  const sets = [{ id: cfg.general.id, file: cfg.general.file }, ...cfg.categories.flatMap((c) => c.classes.map((k) => ({ id: k.id, file: k.file || `data/questions/${k.id}.json` })))];
  const only = process.argv[2];
  const all = [];
  for (const s of sets) {
    if (only && s.id !== only) continue;
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, s.file), "utf8"));
    all.push(...check(s.id, j.questions));
  }
  if (all.length) { console.log(`${all.length} duplicate or near-duplicate pair(s):\n` + all.join("\n")); process.exit(1); }
  console.log("No duplicate or near-duplicate questions.");
}
if (require.main === module) run();
module.exports = { check };
