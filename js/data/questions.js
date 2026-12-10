/* Birdi · data/questions.js
   Loads the subject list (data/subjects.json) and each question set (data/questions/<id>.json)
   on demand, matches typed answers (typos, aliases), suggests answers while typing, and builds
   prompt decks: a seeded deck per set per day for Daily, and a no-repeat draw for Practice. */
window.B = window.B || {};
{
  let CONFIG = null;
  const INFO = {};   // set id -> { id, name, category, catId, file }
  const SETS = {};   // set id -> { prompts, pool }
  const BY_ID = {};  // prompt id -> prepared prompt
  const LOADING = {};

  /* ---------- Answer checking (js/match.js) ---------- */
  const { norm, lev, prepare } = B.match;
  // Known terms from the same set that are NOT answers to this prompt (other prompts' answers,
  // decoys). A typo match is refused when the typing is as close to one of these.
  function vocabFor(p) {
    if (p.vocab) return p.vocab;
    const set = SETS[p.set];
    const v = new Set();
    if (set) for (const [k] of set.pool) if (!p.keys.has(k) && !p.stems.has(B.match.stem(k))) v.add(k);
    return (p.vocab = v);
  }
  // Prompt ids come from the prompt text. This keeps the original simple normalising so ids (and
  // with them daily decks, "seen" lists and answer counts) never change when the checker does.
  const idNorm = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/&/g, " and ").replace(/\+/g, " plus ").replace(/#/g, " sharp ").replace(/['’`.]/g, "").replace(/[^a-z0-9]+/g, " ").trim()
    .replace(/^(the|a|an) /, "").replace(/^river /, "").replace(/ river$/, "").trim();
  const slug = (s) => idNorm(s).replace(/^name (a|an|one|any) /, "").split(" ").slice(0, 7).join("-");
  // exact / plural / typo → a match · none → a miss
  function match(p, raw) { return B.match.match(p, raw, vocabFor(p)); }

  /* ---------- Real answer counts (data/answer-stats.json, optional) ----------
     { "questions": { "<prompt id>": { "plays": 120, "given": { "Boston": 31 } } } }
     Built from players' exported counts with tools/merge-stats.js. Blended into the odds. */
  let STATS = {};
  async function loadStats() {
    try { const j = await getJSON("data/answer-stats.json"); STATS = (j && j.questions) || {}; } catch { STATS = {}; }
  }
  const statsFor = (id) => STATS[id] || null;
  // Score an accepted answer for its prompt: { p, est, plays, points, tier }
  const scoreAnswer = (p, a) => B.odds.score(a, statsFor(p.id));

  /* ---------- Autocomplete ----------
     Suggestions come from this prompt's accepted answers AND from the rest of the set's
     vocabulary (other prompts' answers plus "decoys"), mixed and sorted only by how well
     they match the typing. So the list never reveals which answers count or how rare they are. */
  function scoreKey(key, k) {
    if (key.startsWith(k)) return 0;
    if (key.includes(" " + k)) return 1;
    if (k.length < 4) return 99;
    const max = k.length >= 7 ? 2 : 1;
    let best = 99;
    const starts = [0];
    for (let i = 1; i < key.length; i++) if (key[i - 1] === " ") starts.push(i);
    for (const i of starts) {
      const d = lev(k, key.slice(i, i + k.length), max);
      if (d <= max) best = Math.min(best, 2 + d);
    }
    return best;
  }
  // Up to 3 suggestions once 3+ letters are typed. Candidates: this prompt's answers, its decoys,
  // the answers and decoys of other prompts on the same topic, and the set's general decoys, so a
  // suggestion showing up never means it's right. Sorted only by spelling closeness, then A–Z.
  // Only close matches are shown (starts with / word starts with / a typo or two); otherwise none.
  function suggest(p, raw, n = 3) {
    const k = norm(raw);
    if (!p || k.length < 3) return [];
    const set = SETS[p.set] || {};
    const cands = new Map();
    const add = (name) => { const key = norm(name); if (key && !cands.has(key)) cands.set(key, name); };
    for (const a of p.answers) add(a.name);
    for (const d of p.decoys || []) add(d);
    for (const [, name] of (set.topics && set.topics.get(p.topic || "")) || []) add(name);
    for (const d of set.decoys || []) add(d);
    const out = [];
    for (const [key, name] of cands) {
      let sc = scoreKey(key, k);
      // an accepted spelling (alias) that matches counts for its answer's name
      if (sc === 99) { const a = p.answers.find((x) => norm(x.name) === key); if (a) for (const al of a.aliases || []) sc = Math.min(sc, scoreKey(norm(al), k)); }
      if (sc <= 3 && key !== k) out.push({ name, sc });
    }
    return out.sort((a, b) => a.sc - b.sc || a.name.localeCompare(b.name)).slice(0, n).map((x) => x.name);
  }

  /* ---------- Decks ---------- */
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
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
  const promptsOf = (set) => (SETS[set] ? SETS[set].prompts : []);
  // Same order for everyone on the same date, per set and sport. Each play takes the next card.
  function dailyDeck(set, sport, date) {
    const ids = promptsOf(set).map((p) => p.id).sort();
    return shuffled(ids, rng(hash(`birdi|${date}|${set}|${sport}`)));
  }
  // Practice: random, never repeats a prompt in this game, and never repeats a prompt in this
  // set until the player has seen every prompt in it (progress is stored in the browser).
  function practiceNext(set, usedInGame) {
    const all = promptsOf(set);
    let seen = B.store.get("seen:" + set, []);
    let pool = all.filter((p) => !usedInGame.includes(p.id) && !seen.includes(p.id));
    if (!pool.length) {
      seen = [];
      B.store.set("seen:" + set, seen);
      pool = all.filter((p) => !usedInGame.includes(p.id));
    }
    if (!pool.length) pool = all;
    const id = pool[Math.floor(Math.random() * pool.length)].id;
    seen.push(id);
    B.store.set("seen:" + set, seen);
    return id;
  }
  const seenCount = (set) => {
    const ids = new Set(promptsOf(set).map((p) => p.id));
    return B.store.get("seen:" + set, []).filter((id) => ids.has(id)).length;
  };

  /* ---------- Loading ---------- */
  async function getJSON(url) {
    const r = await fetch(url + (url.includes("?") ? "&" : "?") + "v=20261212");
    if (!r.ok) throw new Error("HTTP " + r.status + " " + url);
    return r.json();
  }
  async function loadConfig() {
    CONFIG = await getJSON("data/subjects.json");
    const g = CONFIG.general;
    INFO[g.id] = { id: g.id, name: g.name, category: g.name, catId: g.id, blurb: g.blurb, file: g.file || `data/questions/${g.id}.json` };
    for (const c of CONFIG.categories) for (const k of c.classes) {
      INFO[k.id] = { id: k.id, name: k.name, category: c.name, catId: c.id, file: k.file || `data/questions/${k.id}.json` };
    }
    return CONFIG;
  }
  function loadSet(id) {
    if (SETS[id]) return Promise.resolve(SETS[id]);
    if (LOADING[id]) return LOADING[id];
    const info = INFO[id];
    if (!info) return Promise.reject(new Error("Unknown set " + id));
    return (LOADING[id] = getJSON(info.file).then((j) => {
      const prompts = j.questions.map((q) => prepare({
        ...q, id: q.id || `${id}:${slug(q.prompt)}`, set: id, area: info.category,
        subject: id === CONFIG.general.id ? (q.topic || info.name) : info.name, topic: q.topic || "",
      }));
      const pool = new Map();
      for (const p of prompts) {
        for (const a of p.answers) { const k = norm(a.name); if (k && !pool.has(k)) pool.set(k, a.name); }
        for (const d of p.decoys || []) { const k = norm(d); if (k && !pool.has(k)) pool.set(k, d); }
      }
      for (const d of j.decoys || []) { const k = norm(d); if (k && !pool.has(k)) pool.set(k, d); }
      // Vocabulary per topic, so suggestions stay on the prompt's topic.
      const topics = new Map();
      for (const p of prompts) {
        const t = p.topic || "", list = topics.get(t) || [];
        for (const a of p.answers) list.push([norm(a.name), a.name]);
        for (const d of p.decoys || []) list.push([norm(d), d]);
        topics.set(t, list);
      }
      for (const p of prompts) BY_ID[p.id] = p;
      SETS[id] = { prompts, pool: [...pool], topics, decoys: j.decoys || [] };
      return SETS[id];
    }).finally(() => { delete LOADING[id]; }));
  }

  B.data = {
    loadConfig, loadSet, loadStats, statsFor, scoreAnswer, norm, lev, match, suggest, dailyDeck, practiceNext, seenCount, rng, hash,
    get config() { return CONFIG; },
    info: (id) => INFO[id],
    loaded: (id) => !!SETS[id],
    count: (id) => promptsOf(id).length,
    get: (id) => BY_ID[id],
    categories: () => (CONFIG ? CONFIG.categories : []),
  };
}
