/* Birdi · tests/match.test.js — answer-checker tests. Run: node tests/match.test.js
   Uses only Node's built-in assert; no install needed. */
const assert = require("assert");
const M = require("../js/core/match.js");

let pass = 0, fail = 0;
function t(name, fn) {
  try { fn(); pass++; } catch (e) { fail++; console.log(`✗ ${name}\n   ${e.message}`); }
}
const Q = (prompt, answers, extra = {}) => M.prepare({ prompt, answers: answers.map((a) => (typeof a === "string" ? { main: a } : a)), ...extra });
const ok = (q, typed, want, vocab) => {
  const m = M.match(q, typed, vocab && new Set(vocab.map(M.norm)));
  assert.ok(m.a, `"${typed}" should count (got ${m.kind})`);
  assert.strictEqual(m.a.name, want, `"${typed}" matched ${m.a.name}, wanted ${want}`);
};
const no = (q, typed, vocab) => {
  const m = M.match(q, typed, vocab && new Set(vocab.map(M.norm)));
  assert.ok(!m.a, `"${typed}" should NOT count (matched ${m.a && m.a.name}, ${m.kind})`);
};

/* Normalising */
t("case, spaces, punctuation", () => {
  const q = Q("Name a U.S. state capital.", ["Salt Lake City", "Saint Paul", "Baton Rouge"]);
  ok(q, "  salt   LAKE city ", "Salt Lake City");
  ok(q, "Salt-Lake-City!", "Salt Lake City");
  ok(q, "St. Paul", "Saint Paul");
  ok(q, "st paul", "Saint Paul");
  ok(q, "batonrouge", "Baton Rouge");
});
t("accents", () => {
  const q = Q("Name a French word for a family member.", ["Mère", "Frère", "Grand-père"]);
  ok(q, "mere", "Mère"); ok(q, "FRERE", "Frère"); ok(q, "grand pere", "Grand-père");
});
t("leading the / a / an", () => {
  const q = Q("Name a novel.", ["The Great Gatsby", "A Tale of Two Cities", "Animal Farm"]);
  ok(q, "great gatsby", "The Great Gatsby"); ok(q, "the great gatsby", "The Great Gatsby");
  ok(q, "Tale of Two Cities", "A Tale of Two Cities"); ok(q, "the animal farm", "Animal Farm");
});

/* Plurals */
t("plural ↔ singular", () => {
  const q = Q("Name an organelle.", ["Mitochondria", "Ribosome", "Cell membrane", "Lysosomes", "Nucleus"]);
  ok(q, "mitochondrion", "Mitochondria"); ok(q, "ribosomes", "Ribosome"); ok(q, "cell membranes", "Cell membrane");
  ok(q, "lysosome", "Lysosomes"); ok(q, "nuclei", "Nucleus");
  const c = Q("Name a unit of life.", ["Cell", "Bacteria", "Fungus", "Vertebra"]);
  ok(c, "cells", "Cell"); ok(c, "bacterium", "Bacteria"); ok(c, "fungi", "Fungus"); ok(c, "vertebrae", "Vertebra");
  const b = Q("Name a body part.", ["Feet", "Teeth", "Ovaries", "Lungs"]);
  ok(b, "foot", "Feet"); ok(b, "tooth", "Teeth"); ok(b, "ovary", "Ovaries"); ok(b, "lung", "Lungs");
});

/* Typos */
t("typo allowance by length", () => {
  const q = Q("Name a planet.", ["Mars", "Jupiter", "Neptune", "Mercury"]);
  ok(q, "Jupiterr", "Jupiter");     // 8 letters: 1 typo fine
  ok(q, "Juptier", "Jupiter");      // swap = 1 typo
  ok(q, "Neptnue", "Neptune");
  ok(q, "Mercruy", "Mercury");
  ok(q, "Mras", "Mars");            // 4 letters: one swap
  no(q, "Jpitr");                   // 5 letters, 2 typos
  const s = Q("Name an element symbol.", ["Fe", "Na", "Au"]);
  no(s, "Fa"); no(s, "Ne");          // ≤3 letters must be exact
  const l = Q("Name a scientist.", ["Archimedes", "Copernicus"]);
  ok(l, "Archimedis", "Archimedes"); ok(l, "Copernicsu", "Copernicus"); ok(l, "Kopernikus", "Copernicus");
  no(l, "Copenhagen");
});
t("typo refused when as close to a known wrong answer", () => {
  const q = Q("Name a country in the Middle East.", ["Iraq", "Jordan", "Israel"]);
  no(q, "Iran", ["Iran", "Ireland"]);       // Iran is a real (different) term in the set
  ok(q, "Irak", "Iraq");                     // one typo, nothing else close
  no(q, "Irak", ["Iran"]);                   // just as close to Iran (a wrong answer) → not stretched
});
t("Austria is not Australia", () => {
  const q = Q("Name a country in Oceania.", ["Australia", "Fiji", "Samoa"]);
  no(q, "Austria", ["Austria"]);
  no(q, "Austria");
});
t("ambiguous typo is refused", () => {
  const q = Q("Name a US state.", ["Iowa", "Ohio", "Utah"]);
  ok(q, "Ohoi", "Ohio");
  const q2 = Q("Name a body of water.", ["Bering Sea", "Baring Sea"]);
  no(q2, "Bxring Sea");
});
t("numbers must be exact", () => {
  const q = Q("Name a year the US Civil War was fought.", ["1861", "1862", "1863", "1864", "1865"]);
  ok(q, "1863", "1863"); no(q, "1866");
  const y = Q("Name a year.", ["1945"]); no(y, "1944"); no(y, "1954");
});

/* Aliases */
t("aliases in the data", () => {
  const q = Q("Name a solvent.", [{ main: "Water", aliases: ["dihydrogen monoxide"] }, "Ethanol"]);
  ok(q, "H2O", "Water"); ok(q, "dihydrogen monoxide", "Water"); ok(q, "h2o", "Water");
});
t("shared alias groups", () => {
  const q = Q("Name a permanent member of the UN Security Council.", ["United States", "United Kingdom", "Russia", "China", "France"]);
  for (const s of ["USA", "U.S.", "US", "America", "United States of America", "the united states"]) ok(q, s, "United States");
  for (const s of ["UK", "U.K.", "Britain", "Great Britain"]) ok(q, s, "United Kingdom");
  const p = Q("Name a US president.", ["Franklin D. Roosevelt", "John F. Kennedy", "Lyndon B. Johnson", "Abraham Lincoln", "Theodore Roosevelt"]);
  for (const s of ["FDR", "Franklin Roosevelt", "Franklin Delano Roosevelt", "franklin d roosevelt"]) ok(p, s, "Franklin D. Roosevelt");
  ok(p, "JFK", "John F. Kennedy"); ok(p, "John Kennedy", "John F. Kennedy"); ok(p, "LBJ", "Lyndon B. Johnson");
  ok(p, "Teddy Roosevelt", "Theodore Roosevelt"); ok(p, "Abe Lincoln", "Abraham Lincoln");
  const w = Q("Name a 20th-century war.", ["World War II", "World War I", "Korean War"]);
  for (const s of ["WWII", "WW2", "World War 2", "world war two", "Second World War"]) ok(w, s, "World War II");
  for (const s of ["WWI", "World War One", "First World War", "Great War"]) ok(w, s, "World War I");
});

/* Last names */
t("last name alone, when unambiguous", () => {
  const p = Q("Name a US president.", ["Abraham Lincoln", "Theodore Roosevelt", "Franklin D. Roosevelt", "George Washington", "John Adams", "John Quincy Adams"]);
  ok(p, "Lincoln", "Abraham Lincoln"); ok(p, "lincon", "Abraham Lincoln"); ok(p, "Washington", "George Washington");
  no(p, "Roosevelt");   // two Roosevelts
  no(p, "Adams");       // two Adamses
  const s = Q("Name a scientist.", ["Isaac Newton", "Marie Curie", "Charles Darwin", "W. E. B. Du Bois"]);
  ok(s, "Newton", "Isaac Newton"); ok(s, "curie", "Marie Curie"); ok(s, "Du Bois", "W. E. B. Du Bois");
  const n = Q("Name a city.", ["Lincoln", "Omaha"]);
  ok(n, "Lincoln", "Lincoln");
  const c = Q("Name a US city.", ["New York City", "Kansas City"]);
  no(c, "City");        // not a person prompt
});
t("Jr., middle initials", () => {
  const p = Q("Name a civil rights leader.", ["Martin Luther King Jr.", "Rosa Parks", "Ulysses S. Grant"]);
  ok(p, "Martin Luther King", "Martin Luther King Jr."); ok(p, "MLK", "Martin Luther King Jr."); ok(p, "martin luther king jr", "Martin Luther King Jr.");
  ok(p, "Ulysses Grant", "Ulysses S. Grant"); ok(p, "Grant", "Ulysses S. Grant"); ok(p, "Parks", "Rosa Parks");
});

/* Numbers */
t("digits or words", () => {
  const q = Q("Name a number of US Supreme Court justices in its history.", ["9", "6", "21", "100", "1,000"]);
  ok(q, "nine", "9"); ok(q, "Six", "6"); ok(q, "twenty-one", "21"); ok(q, "twenty one", "21"); ok(q, "one hundred", "100"); ok(q, "one thousand", "1,000"); ok(q, "1000", "1,000");
  const k = Q("Name an English king.", ["Henry VIII", "Louis XIV"]);
  ok(k, "Henry 8", "Henry VIII"); ok(k, "henry viii", "Henry VIII"); ok(k, "Louis 14", "Louis XIV");
  const r = Q("Name an amendment.", ["Fifth Amendment", "First Amendment"]);
  ok(r, "fifth amendment", "Fifth Amendment"); ok(r, "5th amendment", "Fifth Amendment"); ok(r, "1st Amendment", "First Amendment");
});
t("misc tricky", () => {
  const q = Q("Name a river.", ["Mississippi River", "Nile", "Thames"]);
  ok(q, "mississippi", "Mississippi River"); ok(q, "the nile", "Nile"); ok(q, "River Thames", "Thames"); ok(q, "Missisippi", "Mississippi River");
  const e = Q("Name an empty answer.", ["Mars"]);
  assert.strictEqual(M.match(e, "   ").kind, "empty");
  no(e, "!!!");
  const r = Q("Name a programming language.", ["C++", "C#", "C"]);
  ok(r, "c plus plus", "C++"); ok(r, "c++", "C++"); ok(r, "C#", "C#"); ok(r, "c sharp", "C#"); ok(r, "c", "C");
});

t("Jr. and Sr. stay apart", () => {
  const q = Q("Name a person who served in a U.S. war.", ["Benjamin O. Davis Jr.", "Benjamin O. Davis Sr."]);
  ok(q, "Benjamin O. Davis Jr.", "Benjamin O. Davis Jr."); ok(q, "benjamin davis sr", "Benjamin O. Davis Sr.");
  no(q, "Benjamin Davis"); no(q, "Davis");
});
t("answers that are only symbols", () => {
  const q = Q("Name a Java operator.", [")", "==", "+="]);
  ok(q, ")", ")"); ok(q, " == ", "==");
});

t("a swapped-letter typo beats a wrong answer that is only as close", () => {
  const q = Q("Name a farm animal.", ["Horse", "Cow", "Goat"]);
  ok(q, "hrose", "Horse", ["Rose", "Tulip"]);   // swap of Horse; "rose" is a known wrong answer one letter away
  no(q, "rose", ["Rose"]);                        // the wrong answer itself is still wrong
  const c = Q("Name a country in the Middle East.", ["Iraq", "Israel"]);
  no(c, "Iran", ["Iran"]);                        // a known wrong answer is never stretched into a right one
});

/* Wrong answers that used to slip through (found by typing every answer into every other prompt) */
t("math expressions keep their letters", () => {
  const q = Q("Name a function with a well-known Maclaurin series.", ["x e^x", "ln x", "sin x"]);
  no(q, "x^x"); no(q, "x x");                     // "e" is not a middle initial
  const r = Q("Name a log rule.", ["ln 1 = 0"]);
  no(r, "ln x"); no(r, "ln 10");                  // a trailing x is a letter, not Roman ten; "1 0" is not "10"
  ok(Q("Name a war.", ["World War II"]), "world war 2", "World War II");
  ok(Q("Name a number.", ["1,000"]), "1000", "1,000");
});
t("œ is oe, not a dropped letter", () => {
  const q = Q("Name a French family word.", [{ main: "Sœur", aliases: ["soeur"] }, "Frère"]);
  ok(q, "soeur", "Sœur"); ok(q, "sœur", "Sœur"); no(q, "sur");
});
t("'a' and court-case 'v.' may be left out; vs = v.", () => {
  const q = Q("Name a power of Congress or a case.", ["Override a veto", "Plessy v. Ferguson"]);
  ok(q, "override veto", "Override a veto"); ok(q, "Plessy vs Ferguson", "Plessy v. Ferguson"); ok(q, "plessy ferguson", "Plessy v. Ferguson");
});
t("a reject list beats look-alike spellings", () => {
  const q = Q("Name a Spanish question word.", ["¿Por qué?", "¿Qué?"], { reject: ["porque"] });
  no(q, "porque"); ok(q, "por que", "¿Por qué?");
});

t("the request's examples: case, spaces, punctuation, accents, 'the', typos by length", () => {
  const q = Q("Name a famous physicist.", [{ main: "Erwin Schrödinger", aliases: ["Schrodinger"] }, "Isaac Newton", "Niels Bohr"]);
  for (const s of ["schrodinger", "  SCHRÖDINGER ", "Schrödinger!", "Erwin  Schrodinger", "Schroedinger", "Shrodinger"]) ok(q, s, "Erwin Schrödinger");
  ok(q, "the isaac newton", "Isaac Newton");
  ok(q, "Bohrr", "Niels Bohr");          // 4 letters: one typo allowed
  const g = Q("Name a gas.", ["Neon", "Argon", "Ozone"]);
  assert.strictEqual(M.match(g, "Nen").kind, "none");   // 3 letters: must be exact
  ok(g, "Argn", "Argon");
});

t("French and Spanish articles may be typed in front of an answer", () => {
  const p = M.prepare({ prompt: "Name a French word for a family member.", answers: [{ main: "Mère" }, { main: "Père" }, { main: "École" }, { main: "Le lui" }, { main: "Lui" }] });
  assert.strictEqual(M.match(p, "la mère").a.name, "Mère");
  assert.strictEqual(M.match(p, "le pere").a.name, "Père");
  assert.strictEqual(M.match(p, "l'école").a.name, "École");
  assert.strictEqual(M.match(p, "une mere").a.name, "Mère");
  assert.strictEqual(M.match(p, "le lui").a.name, "Le lui");   // a whole answer wins
  assert.strictEqual(M.match(p, "la").kind, "none");
  const q = M.prepare({ prompt: "Name a Spanish word for an animal.", answers: [{ main: "Perro" }, { main: "Gato" }] });
  assert.strictEqual(M.match(q, "el perro").a.name, "Perro");
  assert.strictEqual(M.match(q, "los gatos").a.name, "Gato");
});
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
