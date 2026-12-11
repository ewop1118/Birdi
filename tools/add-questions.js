#!/usr/bin/env node
/* Birdi · tools/add-questions.js   (node tools/add-questions.js <file.txt> [more.txt…] [--dry])
   Adds questions to a class's bank from a short text file, so a batch of new prompts is quick to
   write by hand. Odds (p) come from the tier hints through the same model as tools/estimate-odds.js.

   Format (one directive per line; blank lines and lines starting with // are ignored):

     # biology                        the class id (data/questions/<id>.json), first
     @ Genetics                       topic for the questions that follow
     ? Name a genetic disorder. [m]   a new question; [e] easy · [m] medium · [h] hard
     B: Down syndrome~Trisomy 21; Sickle cell anemia~sickle cell disease
     M: Huntington's disease~Huntington disease; Hemophilia
     N: Tay-Sachs disease~Tay Sachs; Klinefelter syndrome
     X: Diabetes; Cancer               decoys: wrong answers that look right (optional)

   B: = broad (most players think of it), M: = solid, N: = niche (deep cuts). Inside a line, answers
   are split by ";" and alternate spellings by "~". List answers in rough order of popularity.
   Repeat a B:/M:/N:/X: line to continue it. Plurals, "the", accents, middle initials, small typos
   and the shared short forms in js/core/match.js (FDR, USA, WWII …) are matched automatically, so
   only add aliases the matcher can't work out (abbreviations, other names, other spellings).

   To grow an existing question, or to reword it (its id stays, so saved stats keep working):
     + biology:organelle-or-structure-of-a-eukaryotic-cell
     N: Plastid; Amyloplast
     ~ biology:organelle-or-structure-of-a-eukaryotic-cell => Name a part of a eukaryotic cell.

   Run npm run validate and node tools/check-duplicates.js afterwards. */
const fs = require("fs"), path = require("path");
const M = require("../js/core/match.js");
const { fill } = require("./estimate-odds.js");
const ROOT = path.join(__dirname, "..");
const DIFF = { e: "easy", m: "medium", h: "hard" };
const TIER = { B: "broad", M: "medium", N: "niche" };

// Same id scheme as js/data/questions.js (slug of the prompt), so ids look alike everywhere.
const idNorm = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/&/g, " and ").replace(/\+/g, " plus ").replace(/#/g, " sharp ").replace(/['’`.]/g, "").replace(/[^a-z0-9]+/g, " ").trim()
  .replace(/^(the|a|an) /, "").replace(/^river /, "").replace(/ river$/, "").trim();
const slug = (s) => idNorm(s).replace(/^name (a|an|one|any) /, "").split(" ").slice(0, 7).join("-");

function parse(text, src) {
  const out = { set: null, items: [] };
  let topic = "", cur = null;
  const err = (n, m) => { throw new Error(`${src}:${n}: ${m}`); };
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim(), n = i + 1;
    if (!line || line.startsWith("//")) return;
    const tag = line[0], rest = line.slice(1).trim();
    if (tag === "#") { out.set = rest; return; }
    if (!out.set) err(n, "start with '# <class id>'");
    if (tag === "@") { topic = rest; return; }
    if (tag === "?") {
      const m = rest.match(/^(.*?)\s*\[([emh])\]\s*$/);
      if (!m) err(n, "a question needs a difficulty tag at the end: [e], [m] or [h]");
      cur = { kind: "new", prompt: m[1], topic, difficulty: DIFF[m[2]], answers: [], decoys: [], line: n };
      out.items.push(cur); return;
    }
    if (tag === "+") { cur = { kind: "grow", id: rest, answers: [], decoys: [], line: n }; out.items.push(cur); return; }
    if (tag === "~") {
      const [id, prompt] = rest.split("=>").map((s) => s.trim());
      if (!id || !prompt) err(n, "reword as: ~ <question id> => <new prompt>");
      out.items.push({ kind: "reword", id, prompt, line: n }); cur = null; return;
    }
    const m = line.match(/^([BMNX]):\s*(.*)$/);
    if (!m) err(n, `can't read "${line.slice(0, 40)}"`);
    if (!cur) err(n, "answers must follow a '?' or '+' line");
    const parts = m[2].split(";").map((s) => s.trim()).filter(Boolean);
    if (m[1] === "X") { cur.decoys.push(...parts); return; }
    for (const p of parts) {
      const [main, ...aliases] = p.split("~").map((s) => s.trim()).filter(Boolean);
      const a = { main, tier: TIER[m[1]] };
      if (aliases.length) a.aliases = aliases;
      cur.answers.push(a);
    }
  });
  return out;
}

function apply(parsed, src, dry) {
  const file = path.join(ROOT, "data/questions", `${parsed.set}.json`);
  if (!fs.existsSync(file)) throw new Error(`${src}: no class file data/questions/${parsed.set}.json`);
  const j = JSON.parse(fs.readFileSync(file, "utf8"));
  const byId = new Map(j.questions.map((q) => [q.id, q]));
  const prompts = new Set(j.questions.map((q) => M.norm(q.prompt)));
  const problems = [];
  let added = 0, grown = 0, reworded = 0;
  for (const it of parsed.items) {
    const where = `${src}:${it.line}`;
    if (it.kind === "reword") {
      const q = byId.get(it.id);
      if (!q) { problems.push(`${where}: no question ${it.id}`); continue; }
      prompts.delete(M.norm(q.prompt)); q.prompt = it.prompt; prompts.add(M.norm(it.prompt)); reworded++;
      continue;
    }
    // one answer per meaning: two spellings that normalise alike would be the same answer twice
    const keys = new Map();
    const target = it.kind === "grow" ? byId.get(it.id) : null;
    if (it.kind === "grow" && !target) { problems.push(`${where}: no question ${it.id}`); continue; }
    for (const a of [...(target ? target.answers : []), ...it.answers]) {
      for (const s of [a.main || a.name, ...(a.aliases || [])]) {
        const k = M.norm(s);
        if (keys.has(k) && keys.get(k) !== a) problems.push(`${where}: "${s}" appears twice (also under "${keys.get(k).main || keys.get(k).name}")`);
        keys.set(k, a);
      }
    }
    if (it.kind === "grow") {
      target.answers.push(...it.answers);
      if (it.decoys.length) target.decoys = [...(target.decoys || []), ...it.decoys];
      fill(target); grown++;
      continue;
    }
    if (prompts.has(M.norm(it.prompt))) { problems.push(`${where}: prompt already in ${parsed.set}: "${it.prompt}"`); continue; }
    if (it.answers.length < 8) problems.push(`${where}: only ${it.answers.length} answers`);
    let id = `${parsed.set}:${slug(it.prompt)}`;
    for (let k = 2; byId.has(id); k++) id = `${parsed.set}:${slug(it.prompt)}-${k}`;
    const q = { id, prompt: it.prompt, topic: it.topic, difficulty: it.difficulty, answers: it.answers };
    if (it.decoys.length) q.decoys = it.decoys;
    fill(q);
    j.questions.push(q); byId.set(id, q); prompts.add(M.norm(it.prompt)); added++;
  }
  if (problems.length) throw new Error(problems.join("\n"));
  if (!dry) fs.writeFileSync(file, JSON.stringify(j, null, 1) + "\n");
  console.log(`${parsed.set}: +${added} new, ${grown} grown, ${reworded} reworded → ${j.questions.length} questions${dry ? " (dry run, nothing written)" : ""}`);
}

if (require.main === module) {
  const args = process.argv.slice(2), dry = args.includes("--dry");
  const files = args.filter((a) => a !== "--dry");
  if (!files.length) { console.log("usage: node tools/add-questions.js <file.txt> [more.txt…] [--dry]"); process.exit(1); }
  try { for (const f of files) apply(parse(fs.readFileSync(f, "utf8"), path.basename(f)), path.basename(f), dry); }
  catch (e) { console.error(e.message); process.exit(1); }
}
module.exports = { parse, slug };
