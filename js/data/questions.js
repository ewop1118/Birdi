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
  // 2–3 suggestions (or none) once 3+ letters are typed. Candidates: this prompt's answers, its decoys,
  // the answers and decoys of other prompts on the same topic, and the set's general decoys, so a
  // suggestion showing up never means it's right. Sorted only by spelling closeness, then A–Z.
  // Only close matches are shown (starts with / word starts with / a typo or two); otherwise none.
  function suggest(p, raw, n = 3) {
    const k = norm(raw);
    if (!p || k.length < 3) return [];
    const set = SETS[p.set] || {};
    const cands = new Map();   // key → { name, alts: other spellings (aliases) that also find it }
    const add = (name, aliases) => {
      const key = norm(name);
      if (!key) return;
      const c = cands.get(key) || { name, alts: new Set() };
      for (const al of aliases || []) { const ak = norm(al); if (ak && ak !== key) c.alts.add(ak); }
      cands.set(key, c);
    };
    for (const a of p.answers) add(a.name, a.aliases);
    for (const d of p.decoys || []) add(d);
    for (const [, name, aliases] of (set.topics && set.topics.get(p.topic || "")) || []) add(name, aliases);
    for (const d of set.decoys || []) add(d);
    const out = [];
    for (const [key, c] of cands) {
      // aliases count the same way for right AND wrong candidates, so typing an alternate name
      // ("Newton") never brings up only the right answers
      let sc = scoreKey(key, k);
      for (const ak of c.alts) sc = Math.min(sc, scoreKey(ak, k));
      if (sc <= 3 && key !== k) out.push({ name: c.name, sc });
    }
    if (!out.length) return [];
    // Always 2–3 or none: a lone suggestion would point straight at one term, so it gets company
    // from the same-topic terms that look most like the typing (same first letter, nearest spelling).
    if (out.length === 1) {
      const fill = [];
      for (const [key, c] of cands) {
        if (c.name === out[0].name || key === k || key[0] !== k[0]) continue;
        fill.push({ name: c.name, sc: 10 + lev(k, key.slice(0, k.length), 99) });
      }
      fill.sort((a, b) => a.sc - b.sc || a.name.localeCompare(b.name));
      out.push(...fill.slice(0, 2));
      if (out.length < 2) return [];
    }
    return out.sort((a, b) => a.sc - b.sc || a.name.localeCompare(b.name)).slice(0, n).map((x) => x.name);
  }

  /* ---------- Decks ---------- */
  const { hash, rng } = B.seed;
  const promptsOf = (set) => (SETS[set] ? SETS[set].prompts : []);
  // Same order for everyone on the same date, per set and sport. Each play takes the next card.
  function dailyDeck(set, sport, date) {
    return B.seed.dailyOrder(promptsOf(set).map((p) => p.id), date, set, sport);
  }
  // Practice: random, never repeats a prompt in this game, and never repeats a prompt in this
  // set until the player has seen every prompt in it (progress is stored in the browser). When a
  // round ends, its last RECENT prompts wait until the end of the next round, so a prompt from the
  // end of one round never shows up again at the start of the next.
  // easy: after misses in a row, draw from the prompts with the most accepted answers (the easier half),
  // so a struggling player gets back on the board. Daily decks are never changed.
  const recentSize = (n) => Math.min(30, Math.floor(n / 3));
  function practiceNext(set, usedInGame, easy = false) {
    const all = promptsOf(set);
    let seen = B.db.practice.seen(set), recent = B.db.practice.recent(set);
    const fresh = (p) => !usedInGame.includes(p.id) && !seen.includes(p.id);
    let pool = all.filter((p) => fresh(p) && !recent.includes(p.id));
    if (!pool.length) pool = all.filter(fresh);   // only the held-back prompts are left in this round
    if (!pool.length) {
      // round over: start a new one, holding back the prompts seen last
      recent = seen.slice(-recentSize(all.length));
      seen = [];
      B.db.practice.saveSeen(set, seen);
      B.db.practice.saveRecent(set, recent);
      pool = all.filter((p) => !usedInGame.includes(p.id) && !recent.includes(p.id));
      if (!pool.length) pool = all.filter((p) => !usedInGame.includes(p.id));
    }
    if (!pool.length) pool = all;
    if (easy && pool.length > 3) {
      const sizes = all.map((p) => p.answers.length).sort((x, y) => x - y);
      const mid = sizes[Math.floor(sizes.length / 2)];
      const easier = pool.filter((p) => p.answers.length >= mid);
      if (easier.length) pool = easier;
    }
    const id = pool[Math.floor(Math.random() * pool.length)].id;
    seen.push(id);
    B.db.practice.saveSeen(set, seen);
    return id;
  }
  const seenCount = (set) => {
    const ids = new Set(promptsOf(set).map((p) => p.id));
    return B.db.practice.seen(set).filter((id) => ids.has(id)).length;
  };

  /* ---------- Loading ---------- */
  async function getJSON(url) {
    const r = await fetch(url + (url.includes("?") ? "&" : "?") + "v=20261225");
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
        // every spelling the prompt accepts: names, aliases, last names ("Hoover"), initials-free
        // versions. Otherwise "Hoover" could pass as a typo of "Hooker" on a Civil War prompt.
        for (const [k, a] of p.keys) if (k && !pool.has(k)) pool.set(k, a.name);
        for (const d of p.decoys || []) { const k = norm(d); if (k && !pool.has(k)) pool.set(k, d); }
      }
      for (const d of j.decoys || []) { const k = norm(d); if (k && !pool.has(k)) pool.set(k, d); }
      // Vocabulary per topic, so suggestions stay on the prompt's topic.
      const topics = new Map();
      for (const p of prompts) {
        const t = p.topic || "", list = topics.get(t) || [];
        for (const a of p.answers) list.push([norm(a.name), a.name, a.aliases || []]);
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
    prompts: (id) => promptsOf(id),
    get: (id) => BY_ID[id],
    categories: () => (CONFIG ? CONFIG.categories : []),
  };
}
