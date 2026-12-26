/* Headless checks for Wyrmcrown: node wyrmcrown/tests/sim.test.js   (-v lists them, --only word runs some)
   Battles and rides are played by a simple bot, whole lives by a coin. */
const assert = require("assert"), fs = require("fs"), path = require("path");
const mem = {}; globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => delete mem[k] };
const load = require("./load.js"), WY = load(), { Sim, STORY: N, COURT: C, Battle: B, Ride: R } = WY, root = path.join(__dirname, "..");
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null; let n = 0;
const test = (name, f) => { if (only && !name.includes(only)) return; f(); n++; if (process.argv.includes("-v")) console.log("ok", name); };
const born = (start, seed, o = {}) => { Sim.fresh({ start, seed, name: "Tess", f: 0, mode: "brutal", look: {}, ...o }); WY.S.arms = { a: "#2a4a6e", b: "#e0b24a", emb: "stag" }; return WY.S; };
const html = fs.readFileSync(path.join(root, "index.html"), "utf8"), scripts = [...html.matchAll(/<script src="([^"?]+)\?v=(\d+)"/g)].map((m) => [m[1], m[2]]);

test("every file the page asks for exists, and one stamp covers both games", () => {
  for (const [f] of scripts) assert(fs.existsSync(path.join(root, f)), f); assert(scripts.length > 60); for (const m of html.matchAll(/(?:href|src)="([^"#:]+?)(?:\?v=\d+)?"/g)) assert(fs.existsSync(path.join(root, m[1])), m[1]);
  const theirs = fs.readFileSync(path.join(root, "../gladiator/index.html"), "utf8").match(/\?v=(\d+)/)[1], all = [...html.matchAll(/\?v=(\d+)/g)].map((m) => m[1]); assert(all.every((v) => v === theirs), "raise the ?v= stamp in both index.html files together");
});
test("the tests load the rules in the order the page does", () => {
  const page = scripts.map((s) => s[0].replace("../gladiator/js/", "").replace(/^js\//, "@").replace(".js", "")), at = load.SHARED.map((s) => page.indexOf(s)); assert(at.every((x) => x >= 0)); assert.deepEqual(at, [...at].sort((a, b) => a - b)); const own = load.OWN.map((s) => page.indexOf("@" + s)); assert(own.every((x) => x >= 0)); assert.deepEqual(own, [...own].sort((a, b) => a - b));
});
test("every road in the story leads somewhere", () => {
  const ok = (id, from) => assert(id === "" || id === "die" || N[id], `${from} leads to ${id}`);
  for (const [id, x] of Object.entries(N)) { (x.p || []).forEach((p) => { ok(p[1], id); ((p[2] && p[2].later) || []).forEach((l) => ok(l[1], id)); }); if (x.duel || x.battle || x.ride) { ok(x.win, id); ok(x.lose, id); if (x.spared) ok(x.spared, id); } else assert(x.p && x.p.length, id + " is a dead end"); }
  for (const s of Object.values(Sim.STARTS)) assert(N[s.node]); for (const k of Object.keys(N)) assert(!N[k].cast || N[k].cast.every((c) => typeof c === "string"), k);
});
test("nobody at the door is stuck, nameless or mute", () => { for (const [id, c] of Object.entries(C)) if (c && c.w && c.p) { born("peasant", 4); assert(C.person(id), id); assert(c.t.length > 20, id); assert(c.p.length > 1, id + " has one answer"); c.p.forEach((p) => assert(p[0] && p[1], id)); } });

/* a whole life: every choice is a coin, every fight goes mostly well */
const seen = new Set();
const life = (start, seed) => {
  const S = born(start, seed), Q = () => Sim.rnd(), pick = (L) => { const ok = L.filter((p) => !(p[3] && p[3].hide && p[3].hide(S)) && !(p[3] && p[3].no && p[3].no(S))); assert(ok.length, "no answer possible"); return ok[Math.floor(Q() * ok.length)]; };
  const run = (id) => { for (let g = 0; id && g < 80; g++) { if (id === "die") return "die"; const x = N[id]; assert(x, id); seen.add(id); Sim.apply(x.fx); const t = typeof x.t === "function" ? x.t(S) : x.t; if (x.t) assert(t && !/undefined|NaN/.test(t), id + ": " + t); const w = typeof x.who === "function" ? x.who(S) : x.who; if (w && w !== "morvagh") assert(WY.who(w, S), id + ": who is " + w); if (x.hatch && S.wyrm) S.wyrm.name = "Soot";
    if (x.duel) { const d = typeof x.duel === "function" ? x.duel(S) : x.duel; assert(Sim.foe(d)); const q = Q(); id = q < 0.72 ? (q < 0.3 && x.spared ? x.spared : x.win) : x.lose; } else if (x.battle) { Sim.battle(typeof x.battle === "function" ? x.battle(S) : x.battle); id = Q() < 0.75 ? x.win : x.lose; } else if (x.ride) id = Q() < 0.7 ? x.win : x.lose; else { const p = pick(x.p); Sim.apply(p[2]); id = p[1]; } } return ""; };
  let r = run(Sim.STARTS[start].node), t = 0; const lines = []; while (r !== "die" && t++ < 50) { Sim.half(); WY.neighbours(); let d, k = 0; while (r !== "die" && k++ < 8 && (d = Sim.due())) r = run(d); if (r === "die" || S.flags.dying) return "die"; for (const id of C.draw(3)) { S.done[id] = S.turn; const p = pick(C[id].p); Sim.apply(p[2]); } if (S.stage === "king" && S.dragons.morvagh.st === "alive" && Q() < 0.2) r = run("lair1"); for (const k2 of ["gold", "food", "love", "karma"]) if (!Number.isFinite(S[k2])) lines.push(k2); assert(!lines.length, lines.join()); } return r;
};
test("a hundred and twenty lives, and what is left of them", () => {
  let heirs = 0, kings = 0; for (let i = 0; i < 120; i++) { const r = life(["peasant", "sword", "bastard"][i % 3], i * 7919 + 3), S = WY.S; if (S.stage === "king") kings++; assert.doesNotThrow(() => JSON.parse(JSON.stringify(S))); if (r === "die") { Sim.end("died"); const h = Sim.heirs()[0]; if (h) { const g = S.gen; Sim.succeed(h.id); assert.equal(S.name, h.name); assert.equal(S.gen, g + 1); assert(S.me.age >= 16); heirs++; } } }
  assert(heirs > 5, "children take over: " + heirs); assert(kings > 20, "people reach the crown: " + kings); const never = Object.keys(N).filter((k) => !seen.has(k)); assert(never.length < 8, "never seen: " + never);
});
test("a save comes back the same, and the mud remembers", () => { const S = born("bastard", 9); S.gold = 123; Sim.log("Something happened."); Sim.save(); WY.S = null; assert(Sim.load()); assert.equal(WY.S.gold, 123); Sim.end("fell off a horse"); const old = WY.S; born("peasant", 10, { old }); assert.equal(WY.S.line.length, 1); assert(WY.S.turn > old.turn); assert.equal(WY.S.stage, "nobody"); });

/* battles */
const army = { spear: 14, sword: 12, bow: 10, knight: 2 };
const fight = (q, lvl, men, seed, mute) => { const S = born("peasant", seed * 77); Sim.dress("arms"); for (let i = 1; i < lvl; i++) { S.me.lvl++; for (const a in S.me.attr) S.me.attr[a] += 2; } S.men = { ...men }; Sim.apply({ join: ["aldous"] }); const g = B.create({ ...Sim.battle({ ...q, prep: {} }).cfg, seed: seed * 31 }), say = B.say; let c = 0; if (mute) B.say = () => false; try { while (!g.over && c++ < 60 * 420) { B.step(g, 1 / 60, B.auto(g, 1)); g.ev.length = 0; } } finally { B.say = say; } assert(g.over, "a battle ends"); return B.result(g); };
const wins = (q, lvl, men, mute, k = 5) => { let w = 0; for (let s = 1; s <= k; s++) if (fight(q, lvl, men, s, mute).win) w++; return w; };
test("the first siege can be won with good orders, and not by saying nothing", () => { const q = N.r6.battle, m = { spear: 11, sword: 9, bow: 9, knight: 0 }; assert(wins(q, 3, m) >= 4); assert(wins(q, 3, m, true) <= 1); });
test("walls can be taken and fields can be won", () => { assert(wins({ kind: "assault", realm: "sal", men: 28, title: "x", place: "x" }, 6, army, false, 3) >= 2); assert(wins({ kind: "field", realm: "hol", men: 36, title: "x", place: "x" }, 6, army, false, 3) >= 2); });
test("a dragon can be killed, and it does not go quietly", () => { const r = fight({ kind: "hunt", dragon: "morvagh", title: "x", place: "x" }, 9, army, 2); assert(r.win); assert(r.t > 40, "over in " + r.t); assert(r.left < 30); });
test("what a battle costs is taken from the army", () => { const S = born("peasant", 5); S.men = { ...army }; Sim.apply({ join: ["aldous"] }); const q = { kind: "field", realm: "hol", men: 30, title: "x", place: "x" }, b = Sim.army(); Sim.after({ win: true, lost: { spear: 6, sword: 2 }, fallen: ["aldous"], hp: 0.5, kills: 3, mine: 3 }, q); assert(Sim.army() < b); assert(Sim.gone("aldous")); assert(!S.band.includes("aldous")); });

test("a ride can be ridden, and sitting still does not do it", () => { const go = (k) => { let w = 0; for (let s = 1; s <= 8; s++) { const g = R.create({ seed: s * 91, len: 1, foes: 1, hp: 150, dmg: 26 }); let i = 0; while (!g.over && i++ < 9000) { R.step(g, 1 / 60, k ? R.auto(g, k) : {}); g.ev.length = 0; } if (g.win) w++; } return w; }; assert(go(0.5) >= 7); assert.equal(go(0), 0); });
test("a dragon hatches, grows, and is big enough to ride one day", () => { const S = born("peasant", 6); S.stage = "lord"; S.egg = { hue: 1, turn: S.turn }; let at = 0; for (let i = 0; i < 20 && !at; i++) { S.food = 90; Sim.half(); if (S.wyrm) S.wyrm.fed = S.turn; if (Sim.wyrmStage() === "grown") at = i; } assert(at > 3 && at < 14, "grown after " + at); });
console.log("Wyrmcrown: " + n + " checks passed");
