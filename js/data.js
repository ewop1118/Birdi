/* Birdi · data.js
   Loads the question bank, matches typed answers (typos, aliases), and builds prompt decks:
   a seeded deck per day for Daily, and a no-repeat random draw for Practice. */
window.B = window.B || {};
{
  let PROMPTS = [], BY_ID = {};

  /* ---------- Normalising and fuzzy matching ---------- */
  function norm(s) {
    return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/&/g, " and ").replace(/['’`.]/g, "").replace(/[^a-z0-9]+/g, " ").trim()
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
  // Same order for everyone on the same date. Each play in the game takes the next card.
  function dailyDeck(sport, date) {
    const ids = PROMPTS.map((p) => p.id).sort();
    return shuffled(ids, rng(hash(`birdi|${date}|${sport}`)));
  }
  // Practice: random, never repeats a prompt already used in this game,
  // and skips the last 20 prompts this player has seen (stored in the browser).
  const RECENT = 20;
  function practiceNext(usedInGame, area) {
    const recent = B.store.get("recent", []);
    let pool = PROMPTS.filter((p) => (!area || p.area === area) && !usedInGame.includes(p.id));
    const fresh = pool.filter((p) => !recent.includes(p.id));
    if (fresh.length) pool = fresh;
    if (!pool.length) pool = PROMPTS.filter((p) => !usedInGame.includes(p.id));
    if (!pool.length) pool = PROMPTS;
    return pool[Math.floor(Math.random() * pool.length)].id;
  }
  function markSeen(id) {
    const recent = B.store.get("recent", []).filter((x) => x !== id);
    recent.push(id);
    B.store.set("recent", recent.slice(-RECENT));
  }

  async function load() {
    const r = await fetch("data/prompts.json");
    if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    PROMPTS = j.prompts.map(prepare);
    BY_ID = Object.fromEntries(PROMPTS.map((p) => [p.id, p]));
    return PROMPTS;
  }

  B.data = {
    load, norm, lev, match, dailyDeck, practiceNext, markSeen, rng, hash,
    get prompts() { return PROMPTS; },
    get: (id) => BY_ID[id],
    areas: () => [...new Set(PROMPTS.map((p) => p.area))],
  };
}
