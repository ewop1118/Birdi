/* Birdi · core/match.js
   Answer checking. Pure functions with no page access, so Node tests can run them (tests/match.test.js).

   A typed answer is accepted when, after normalising both sides, it:
     1. equals an accepted spelling: the answer's main name, its aliases, a shared alias group
        (USA / US / United States / America …), a version without middle initials
        (Franklin Roosevelt), or a last name alone for people when no other answer shares it;
     2. or equals one after singular/plural folding (cells → cell, mitochondria → mitochondrion);
     3. or is within the typo allowance of exactly one answer: ≤3 letters exact, 4–7 letters one
        typo, 8+ letters two (a typo = insert, delete, change or swap two letters). Numbers must
        match exactly, and a typo match is refused when the typing is as close to another known
        term from the subject (a wrong answer elsewhere, a decoy) as to the answer.
   Normalising: lowercase, accents and punctuation dropped, spaces collapsed, leading the/a/an
   dropped, number words → digits (twenty one → 21, fifth → 5th, World War II → world war 2), St./Mt./Ft. →
   saint/mount/fort. Variants without middle initials or Jr./Sr. are accepted too, unless two
   answers would share one (Benjamin O. Davis Jr. vs Sr.). */
(function (root) {
  const CONFIG = (typeof module !== "undefined" && module.exports) ? require("./config.js") : root.B.CONFIG;

  /* ---------- Normalising ---------- */
  const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
  const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const NUMW = new Map(ONES.map((w, i) => [w, i]));
  for (const [w, n] of Object.entries(TENS)) NUMW.set(w, n);
  const ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
  const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  const ROMAN = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii", "xiii", "xiv", "xv", "xvi", "xvii", "xviii", "xix", "xx"];
  const PREFIX = { st: "saint", mt: "mount", ft: "fort" };

  // "twenty one hundred" style runs of number words → one number token
  function numberWords(tokens) {
    const out = [];
    for (let i = 0; i < tokens.length;) {
      if (!NUMW.has(tokens[i]) && !(tokens[i] === "hundred" || tokens[i] === "thousand")) { out.push(tokens[i++]); continue; }
      let total = 0, cur = 0, j = i, any = false;
      while (j < tokens.length) {
        const w = tokens[j];
        if (NUMW.has(w)) {
          const v = NUMW.get(w);
          // "twenty one" adds; "one two" is two numbers, so stop
          if (any && cur % 10 !== 0 && cur < 100 && v < 100) break;
          if (any && cur >= 20 && cur % 10 === 0 && v >= 10 && cur < 100) break;
          cur += v; any = true; j++;
        } else if (w === "hundred" && any) { cur *= 100; j++; }
        else if (w === "thousand" && any) { total += cur * 1000; cur = 0; j++; }
        else if (w === "and" && any && j + 1 < tokens.length && NUMW.has(tokens[j + 1])) j++;
        else break;
      }
      if (!any) { out.push(tokens[i++]); continue; }
      out.push(String(total + cur));
      i = j;
    }
    return out;
  }

  function norm(s) {
    let t = String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/(\d),(?=\d{3}(?!\d))/g, "$1").replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/ß/g, "ss").replace(/ø/g, "o")
      .replace(/&/g, " and ").replace(/\+/g, " plus ").replace(/#/g, " sharp ")
      .replace(/['’`.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    if (!t) return String(s == null ? "" : s).trim().toLowerCase();   // all symbols, e.g. ")": compare as typed
    let w = t.split(" ");
    if (w.length > 1 && (w[0] === "the" || w[0] === "a" || w[0] === "an")) w.shift();
    if (w.length > 1 && PREFIX[w[0]]) w[0] = PREFIX[w[0]];
    w = w.map((t, i) => ((t === "vs" || t === "versus") && i > 0 && i < w.length - 1 ? "v" : t));   // Roe vs Wade = Roe v. Wade
    w = numberWords(w).map((t) => (ORD.includes(t) ? ordinal(ORD.indexOf(t) + 1) : t));
    // trailing Roman numeral (World War II, Henry V); a lone "x" stays a letter, since "ln x" is not "ln 10"
    if (w.length > 1 && w[w.length - 1] !== "x") { const r = ROMAN.indexOf(w[w.length - 1]); if (r >= 0) w[w.length - 1] = String(r + 1); }
    // rivers: "the Nile", "Nile River", "River Thames" are the same answer
    if (w.length > 1 && w[0] === "river") w.shift();
    if (w.length > 1 && w[w.length - 1] === "river") w.pop();
    return w.join(" ");
  }

  /* ---------- Singular / plural ---------- */
  const IRREG = {
    mitochondria: "mitochondrion", bacteria: "bacterium", criteria: "criterion", phenomena: "phenomenon",
    ganglia: "ganglion", data: "datum", strata: "stratum", curricula: "curriculum", ova: "ovum", flagella: "flagellum", cilia: "cilium",
    nuclei: "nucleus", fungi: "fungus", cacti: "cactus", alumni: "alumnus", stimuli: "stimulus", foci: "focus", radii: "radius", loci: "locus", bacilli: "bacillus", nucleoli: "nucleolus", hippopotami: "hippopotamus",
    vertebrae: "vertebra", larvae: "larva", algae: "alga", antennae: "antenna", formulae: "formula", amoebae: "amoeba", novae: "nova",
    indices: "index", matrices: "matrix", vertices: "vertex", appendices: "appendix", cortices: "cortex",
    analyses: "analysis", axes: "axis", theses: "thesis", hypotheses: "hypothesis", crises: "crisis", oases: "oasis", parentheses: "parenthesis", diagnoses: "diagnosis", synapses: "synapse", ellipses: "ellipse",
    men: "man", women: "woman", children: "child", teeth: "tooth", feet: "foot", geese: "goose", mice: "mouse", lice: "louse", people: "person", oxen: "ox", dice: "die",
    leaves: "leaf", lives: "life", wives: "wife", knives: "knife", wolves: "wolf", halves: "half", selves: "self", thieves: "thief", loaves: "loaf", shelves: "shelf", calves: "calf",
    species: "species", series: "series", news: "news", physics: "physics", mathematics: "mathematics", economics: "economics", politics: "politics", ethics: "ethics", genetics: "genetics", statistics: "statistics",
  };
  function stemWord(w) {
    if (IRREG[w]) return IRREG[w];
    if (w.length <= 3 || /\d/.test(w)) return w;
    if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
    if (w.endsWith("sses")) return w.slice(0, -2);
    if (/(x|ch|sh|z)es$/.test(w)) return w.slice(0, -2);
    if (w.endsWith("oes") && w.length > 4) return w.slice(0, -2);
    if (w.endsWith("s") && !/(ss|us|is|ys)$/.test(w)) return w.slice(0, -1);
    return w;
  }
  const stem = (key) => key.split(" ").map(stemWord).join(" ");

  /* ---------- Typo distance ---------- */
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
  // How many typos a typed key may have: ≤3 letters none, 4–7 one, 8+ two.
  function allowance(key) {
    const L = key.replace(/ /g, "").length;
    return L <= CONFIG.fuzzy.exactUpTo ? 0 : L <= CONFIG.fuzzy.oneTypoUpTo ? 1 : 2;
  }
  // spaces removed ("blood cell" = "bloodcell"), except between two numbers ("ln 1 0" is not "ln 10")
  const squash = (k) => k.replace(/ (?!\d)|(?<!\d) /g, "");
  const digits = (k) => k.replace(/\D+/g, " ").trim();

  /* ---------- Shared aliases ---------- */
  // Any accepted answer that matches one spelling in a group also accepts the rest of the group.
  const GROUPS = [
    ["United States", "USA", "US", "United States of America", "America", "the States"],
    ["United Kingdom", "UK", "Britain", "Great Britain"],
    ["Soviet Union", "USSR", "Union of Soviet Socialist Republics"],
    ["United Nations", "UN"], ["European Union", "EU"], ["NATO", "North Atlantic Treaty Organization"],
    ["Washington DC", "DC", "District of Columbia", "Washington District of Columbia"],
    ["New York City", "NYC"],
    ["Franklin D. Roosevelt", "FDR", "Franklin Delano Roosevelt"],
    ["John F. Kennedy", "JFK", "John Fitzgerald Kennedy"],
    ["Martin Luther King Jr.", "MLK", "Dr. Martin Luther King", "Martin Luther King Junior"],
    ["Lyndon B. Johnson", "LBJ", "Lyndon Baines Johnson"],
    ["Theodore Roosevelt", "Teddy Roosevelt"],
    ["Abraham Lincoln", "Abe Lincoln"],
    ["World War I", "WWI", "WW1", "First World War", "Great War", "World War 1"],
    ["World War II", "WWII", "WW2", "Second World War", "World War 2"],
    ["Water", "H2O"], ["Carbon dioxide", "CO2"], ["Sodium chloride", "NaCl", "Table salt"],
    ["Deoxyribonucleic acid", "DNA"], ["Ribonucleic acid", "RNA"], ["Adenosine triphosphate", "ATP"],
    ["Gross domestic product", "GDP"], ["Central processing unit", "CPU"], ["Random access memory", "RAM"],
  ];
  const GROUP_OF = new Map();
  for (const g of GROUPS) { const keys = g.map(norm); for (const k of keys) GROUP_OF.set(k, keys); }

  // Prompts about people: a last name alone counts (when no other answer shares it).
  const PEOPLE = /\b(who|person|people|scientists?|presidents?|authors?|writers?|novelists?|poets?|artists?|painters?|sculptors?|composers?|musicians?|leaders?|philosophers?|psychologists?|sociologists?|economists?|inventors?|explorers?|figures?|activists?|justices?|founders?|mathematicians?|physicists?|chemists?|biologists?|thinkers?|playwrights?|directors?|emperors?|generals?|first lad(y|ies)|senators?|abolitionists?|reformers?|theorists?|astronomers?|journalists?|historians?|architects?|athletes?|suffragists?|spies|spy|monarchs?)\b/i;
  const PARTICLES = new Set(["de", "du", "da", "di", "van", "von", "der", "le", "la", "del", "della", "st", "saint", "mc", "mac", "o"]);
  const looksLikeName = (s) => /^[A-Z][\p{L}'’.-]*(\s+([A-Z][\p{L}'’.-]*|de|du|da|di|van|von|der|le|la|del|della))+(\s+(Jr\.?|Sr\.?))?$/u.test(String(s).trim());

  // All keys an accepted spelling stands for
  function variants(s) {
    const k = norm(s);
    if (!k) return [];
    const out = new Set([k]);
    for (const g of GROUP_OF.get(k) || []) out.add(g);
    // Jr./Sr. and middle initials are only dropped from people's names ("x e^x" is not "x x")
    if (!looksLikeName(s)) {
      // but the article "a" and the "v." of a court case may be left out: "Override veto", "Brown Board of Education"
      const w = k.split(" "), v = w.filter((t, i) => !((t === "a" || t === "v") && i > 0 && i < w.length - 1));
      if (v.length >= 2 && v.length < w.length) out.add(v.join(" "));
      return [...out];
    }
    let w = k.split(" ");
    // drop Jr./Sr.: "martin luther king jr" → "martin luther king"
    if (w.length > 2 && (w[w.length - 1] === "jr" || w[w.length - 1] === "sr")) { w = w.slice(0, -1); out.add(w.join(" ")); }
    // drop middle initials: "franklin d roosevelt" → "franklin roosevelt"
    if (w.length >= 3) { const v = w.filter((t, i) => !(t.length === 1 && /[a-z]/.test(t) && i > 0 && i < w.length - 1)); if (v.length >= 2) out.add(v.join(" ")); }
    for (const v of [...out]) for (const g of GROUP_OF.get(v) || []) out.add(g);
    return [...out];
  }

  /* ---------- Preparing a prompt ----------
     Answers may be { main, aliases, p } (current format) or { name, aliases } (older). */
  function prepare(p) {
    const answers = p.answers.map((a, i) => ({ ...a, name: a.main || a.name, i }));
    const keys = new Map();      // exact key → answer
    // spellings written in the data win; derived variants only count when no two answers share one
    for (const a of answers) for (const s of [a.name, ...(a.aliases || [])]) { const k = norm(s); if (k && !keys.has(k)) keys.set(k, a); }
    const derived = new Map();
    for (const a of answers) for (const s of [a.name, ...(a.aliases || [])]) for (const k of variants(s)) {
      if (keys.has(k)) continue;
      derived.set(k, derived.has(k) && derived.get(k) !== a ? null : a);
    }
    for (const [k, a] of derived) if (a) keys.set(k, a);
    // last names for people
    if (p.people === true || (p.people !== false && PEOPLE.test(p.prompt || ""))) {
      const last = new Map();
      for (const a of answers) {
        if (!looksLikeName(a.name)) continue;
        const w = norm(a.name).split(" ");
        if (w.length > 2 && (w[w.length - 1] === "jr" || w[w.length - 1] === "sr")) w.pop();
        if (w.length < 2) continue;
        let ln = w[w.length - 1];
        if (w.length >= 3 && PARTICLES.has(w[w.length - 2])) ln = w.slice(-2).join(" ");
        if (ln.replace(/ /g, "").length < 4) continue;
        last.set(ln, last.has(ln) ? null : a);
      }
      for (const [ln, a] of last) if (a && !keys.has(ln)) keys.set(ln, a);
    }
    const stems = new Map();     // plural/singular-folded key → answer (null when two answers share it)
    for (const [k, a] of keys) { const s = stem(k); stems.set(s, stems.has(s) && stems.get(s) !== a ? null : a); }
    const compact = new Map();   // spaces removed: "bloodcell" = "blood cell"
    for (const [k, a] of keys) { const c = squash(k); compact.set(c, compact.has(c) && compact.get(c) !== a ? null : a); }
    const fuzzy = [];
    for (const [k, a] of keys) if (k.replace(/ /g, "").length >= 4) fuzzy.push([k, stem(k), a]);
    // "reject" in the data: spellings that are always wrong for this prompt even though they look
    // like an answer (Spanish "porque" = because, not "¿por qué?" = why)
    const reject = new Set((p.reject || []).map(norm));
    return { ...p, answers, keys, stems, compact, fuzzy, reject };
  }

  /* ---------- Matching ----------
     match(prepared, typed, vocab?) → { kind: "exact" | "plural" | "typo" | "none" | "empty", a }
     vocab: normalised terms from the same subject that are NOT answers to this prompt. */
  // French and Spanish articles in front of a word ("la mère", "l'école", "el perro") are left out
  // when the whole thing isn't an answer itself ("Le lui", "La Niña" and "El Salvador" still match whole).
  const ARTICLE = /^\s*(?:(?:de\s+)?l['’]\s*|(?:le|la|les|un|une|des|du|de\s+la|el|los|las|una|unos|unas)\s+)(?=\S)/i;
  function match(p, raw, vocab) {
    const r = match1(p, raw, vocab);
    if (r.kind !== "none" || !ARTICLE.test(String(raw))) return r;
    // not for a phrase that is a wrong answer elsewhere in the subject ("le lui" isn't "lui"), and
    // only an exact or singular/plural match: no typo allowance on top of a dropped article
    const k = norm(raw);
    if (vocab && (vocab.has ? vocab.has(k) : vocab.includes(k))) return r;
    const r2 = match1(p, String(raw).replace(ARTICLE, ""), vocab);
    return r2.kind === "exact" || r2.kind === "plural" ? r2 : r;
  }
  function match1(p, raw, vocab) {
    const k = norm(raw);
    if (!k) return { kind: "empty" };
    if (p.reject && p.reject.has(k)) return { kind: "none" };
    if (p.keys.has(k)) return { kind: "exact", a: p.keys.get(k) };
    const c = squash(k);
    if (p.compact.get(c)) return { kind: "exact", a: p.compact.get(c) };
    // A term that is a known wrong answer for this prompt is never stretched into a right one.
    const isVocab = vocab && (vocab.has ? vocab.has(k) : vocab.includes(k));
    const s = stem(k);
    if (p.stems.get(s) && !isVocab) return { kind: "plural", a: p.stems.get(s) };
    const max = allowance(k);
    if (!max || isVocab) return { kind: "none" };
    const dk = digits(k);
    let bd = max + 1, best = null, tie = false;
    for (const [key, skey, a] of p.fuzzy) {
      if (digits(key) !== dk) continue;
      // short words: the first letter has to be right (Iran ≠ Uran…)
      if (k.length <= 5 && key[0] !== k[0]) continue;
      const d = Math.min(lev(k, key, max), lev(s, skey, max));
      if (d < bd) { bd = d; best = a; tie = false; }
      else if (d === bd && best && a !== best) tie = true;
    }
    if (!best || bd > max || tie) return { kind: "none" };
    // Two neighbouring letters swapped ("hrose" for "horse") is the most common typo of all, so it
    // beats a wrong answer that is only "as close" by a dropped or added letter ("rose").
    const swapped = bd === 1 && p.fuzzy.some(([key, , a]) => a === best && isSwap(k, key));
    if (vocab && !swapped) for (const v of vocab) {
      if (v.length < 3 || digits(v) !== dk) continue;
      if (lev(k, v, bd) <= bd) return { kind: "none" };   // just as close to a wrong answer
    }
    return { kind: "typo", a: best };
  }

  // true when b is a with exactly one pair of neighbouring letters swapped
  function isSwap(a, b) {
    if (a.length !== b.length || a === b) return false;
    let i = 0; while (a[i] === b[i]) i++;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  }

  const api = { norm, stem, lev, allowance, variants, prepare, match, GROUPS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.B = root.B || {}; root.B.match = api; }
})(typeof window !== "undefined" ? window : globalThis);
