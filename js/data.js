/* Birdi · data.js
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

  /* ---------- Normalising and fuzzy matching ---------- */
  function norm(s) {
    return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/&/g, " and ").replace(/\+/g, " plus ").replace(/#/g, " sharp ").replace(/['’`.]/g, "").replace(/[^a-z0-9]+/g, " ").trim()
      .replace(/^(the|a|an) /, "").replace(/^river /, "").replace(/ river$/, "").trim();
  }
  // Damerau–Levenshtein distance (insert, delete, replace, swap). Stops early past `max`.
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let before = null, prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let best = i;
      for (let j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (before && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) cur[j] = Math.min(cur[j], before[j - 2] + 1);
        best = Math.min(best, cur[j]);
      }
      if (best > max) return max + 1;
      before = prev; prev = cur;
    }
    return prev[b.length];
  }
  const slug = (s) => norm(s).replace(/^name (a|an|one|any) /, "").split(" ").slice(0, 7).join("-");
  function prepare(p) {
    const answers = p.answers.map((a, i) => ({ ...a, i }));
    const keys = new Map();
    for (const a of answers) for (const s of [a.name, ...(a.aliases || [])]) {
      const k = norm(s);
      if (k && !keys.has(k)) keys.set(k, a);
    }
    return { ...p, answers, keys, fuzzy: [...keys].filter(([k]) => k.length >= 3) };
  }
  /* exact → play it · "auto" (one slip in a long word) → play with a note ·
     "suggest" (close) → show the chip · "none" → a miss */
  function match(p, raw) {
    const k = norm(raw);
    if (!k) return { kind: "empty" };
    if (p.keys.has(k)) return { kind: "exact", a: p.keys.get(k) };
    let best = null, bd = 99;
    for (const [key, a] of p.fuzzy) {
      const d = lev(k, key, 3);
      if (d < bd) { bd = d; best = a; }
    }
    const L = k.length;
    if (best && ((bd === 1 && L >= 4) || (bd === 2 && L >= 8))) return { kind: "auto", a: best };
    if (best && ((bd === 1 && L >= 3) || (bd === 2 && L >= 5) || (bd === 3 && L >= 9))) return { kind: "suggest", a: best };
    return { kind: "none" };
  }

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
    const r = await fetch(url + (url.includes("?") ? "&" : "?") + "v=20261210");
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
    loadConfig, loadSet, norm, lev, match, suggest, dailyDeck, practiceNext, seenCount, rng, hash,
    get config() { return CONFIG; },
    info: (id) => INFO[id],
    loaded: (id) => !!SETS[id],
    count: (id) => promptsOf(id).length,
    get: (id) => BY_ID[id],
    categories: () => (CONFIG ? CONFIG.categories : []),
  };
}
