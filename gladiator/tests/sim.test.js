/* Headless checks for Gladiator: node gladiator/tests/sim.test.js
   Plays whole careers with the real engine, then checks data and saves. */
const assert = require("assert");
const mem = {};
globalThis.localStorage = { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => delete mem[k] };
const GL = require("./load.js")();
let n = 0;
/* the first process only hands out work: three parts of the checks and six careers, each in a process of its own */
const lead = !["--career", "--part", "--only"].some((k) => process.argv.includes(k)); let skip = lead || process.argv.includes("--career"), seen = 0;
/* --part 1/3 runs every third check, so that the parts can run side by side; --only word runs the checks whose name has it */
const opt = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, part = (opt("--part") || "").split("/").map(Number), only = opt("--only");
const test = (name, f) => { if (skip || (only && !name.includes(only)) || (part[1] && seen++ % part[1] !== part[0] - 1)) return; f(); n++; if (process.argv.includes("-v")) console.log("ok", name); };

/* walk a story scene, taking choice `pick(choices)`; fights are settled by the engine */
function playScene(id, log) {
  const s = GL.SCENES[id].s; let i = 0, guard = 0; const G = GL.G;
  const go = (l) => { const k = s.findIndex((x) => x.at === l); assert(k >= 0 || l === "end" || l === undefined, id + ": missing label " + l); return k < 0 ? s.length : k; };
  while (i < s.length && guard++ < 200) {
    const x = s[i];
    if (Array.isArray(x)) { assert(x[0] === "" || x[0] === "me" || GL.NPCS[x[0]] || GL.FAMOUS.some((f) => f.id === x[0]) || (x[0] === "younger" && GL.F("younger")), id + ": unknown speaker " + x[0]); assert(!/\{(?!name|home|city|class|price|old|oh|Oh|om)/.test(x[1])); i++; continue; }
    if (x.c) { const ok = x.c.filter((c) => (!c.if || c.if(G)) && (!c.need || (G.money >= (c.need.money || 0) && G.inf >= (c.need.inf || 0)))); assert(ok.length, id + ": no available choice"); const c = GL.R.pick(ok); GL.fx(c.fx); i = c.go ? go(c.go) : i + 1; if (log) log.push(id + ">" + c.t); continue; }
    if (x.run) { GL.Ash.quick(); i++; continue; }
    if (x.race) { i = go(GL.Race.duelWon(GL.Race.auto(GL.Race.duel(), GL.R.f(0.3, 0.95))) ? x.win : x.lose); continue; }
    if (x.fight) { i = go(GL.R.chance(0.6) ? x.win : x.lose); continue; }
    if (x.if && x.go) { i = x.if(G) ? go(x.go) : i + 1; continue; }
    if (x.go) { i = go(x.go); continue; }
    if (x.fx) GL.fx(x.fx);
    i++;
  }
  assert(guard < 200, id + " loops"); GL.G.seen[id] = G.day + 1;
}
function fight(m) {
  const B = GL.Bouts, f = GL.F(m.who); if (!f) return B.finish(m);
  GL.World.go(m.city);
  /* a decent player beats the plain AI: give the career bot a small edge */
  const bonus = f.id === "me" ? { dmg: 0.18, hp: 0.15 } : null;
  if (m.type === "tourney") {
    let ids = ["x"].concat(m.foes), hp = 1, foes = m.foes.filter((x) => GL.F(x));
    for (let r = 1; r <= 3; r++) { const foe = GL.F(foes.shift()); if (!foe) continue; f.bonus = bonus; const o = B.quick(m, { foes: [foe], hp, round: r }); f.bonus = null; const S = B.apply(m, o, { foes: [foe], round: r, verdict: "spare" }); if (!S.win) break; hp = Math.min(1, o.hp + 0.4); foes = B.round(foes); }
    void ids; B.finish(m); return;
  }
  f.bonus = bonus; const o = B.quick(m); f.bonus = null; B.apply(m, o, { verdict: "spare" });
}
/* an owner who tries everything: courses, contracts, the hall, transfers, arenas, bets and dares */
function empire(G, marks) {
  const E = GL.Empire, M = GL.Market, R = GL.R, crew = GL.crew(), say = (k, e) => { if (!e) marks[k] = (marks[k] || 0) + 1; };
  crew.forEach((f) => { if (!f.cur && G.money > 2500 && R.chance(0.2)) { const k = R.pick(Object.keys(GL.COURSES)); if (!E.courseNo(f, k)) say("courses", E.course(f, k)); } if (f.con && f.status !== "slave" && f.con.until - G.day < 9 && f.loyalty >= 18) say("renewed", E.renew(f, 0)); });
  if (G.auc && M.today() && M.here()) G.auc.lots.forEach((l, i) => { if (l.res || !GL.F(l.id) || GL.School.cap(GL.school()) <= GL.school().roster.length) return; const L = M.open(i), w = M.worth(L.f); let g = 0; while (!L.done && g++ < 500) { if (L.who !== "me" && M.next(L) < Math.min(w * 0.8, G.money - 3000)) M.mine(L, M.next(L)); M.tick(L); } assert(L.done, "an auction that never ends"); if (L.who === "me") { say("hall"); assert(GL.isMine(L.f.id)); } });
  (G.bidsIn || []).slice().forEach((b) => say("sold", M.answer(b, R.pick(["yes", "no", "more"])).no)); if (crew.length > 5 && R.chance(0.05)) { const f = crew.find((x) => x.status !== "free" && !x.sale); if (f) M.list(f, M.worth(f)); }
  if (!G.arenas.length && G.money > GL.School.arenaCost(G.city) + 5000 && G.inf >= 25) say("arena", GL.Deeds.buyArena(G.city));
  G.arenas.forEach((c) => { if (G.money > 6000) say("built", E.build(c, R.pick(Object.keys(GL.VEN)))); if (G.day % 24 === 0) E.set(c, "fmt", R.pick(["blunt", "pairs", "hunt", "troops"])); if (G.money > 9000 && !E.cupNo(c, 0)) E.cup(c, 0, crew.filter(GL.fit).slice(0, 2).map((f) => f.id)); });
  /* and spends what is left on more gates, more sand and presents */
  if (G.schools.length && G.schools.length < 3) { const c = GL.CITY_IDS.filter((x) => !G.flags["lost_" + x] && !G.schools.some((s) => s.city === x) && !GL.World.canVisit(x)).sort((x, y) => GL.School.cost(x) - GL.School.cost(y))[0]; if (c && G.money > GL.School.cost(c) * 1.5 + 6000) { const h = G.city; G.city = c; say("gates", GL.Deeds.buyLudus(c, "Second", {})); G.city = h; } }
  if (G.arenas.length && G.arenas.length < 3) { const c = G.schools.map((s) => s.city).find((x) => !G.arenas.includes(x) && x !== "rome"); if (c && G.inf >= 25 && G.money > GL.School.arenaCost(c) * 1.4 + 5000) say("arena", GL.Deeds.buyArena(c)); }
  if ((G.stage || 0) > 5) for (const k in GL.GIFTS) if (G.money > E.giftCost(G.city, k) * 3) { if (!E.giftNo(G.city, k)) say("gifts", E.gift(G.city, k).no); break; }
  /* people on the payroll of the sand, quarrels with the other rings, and a chair on market day */
  G.arenas.forEach((c) => { E.ven(c).see = 1; const S = GL.Shows; if (G.money > 8000) Object.keys(GL.FOLK).forEach((k) => { if (!S.folk(c)[k]) S.hire(c, k); }); if (R.chance(0.08) && G.money > 9000) { const h = R.pick(S.foes(c)), k = R.pick(["crier", "act", "truce", "buy"]); if (h) say("ring" + k, S.do(k, h, c).no); if (h) say("threes", S.three(h, c, crew.filter(GL.fit).slice(0, 3).map((f) => f.id))); } });
  const b = E.bets().card.find((x) => !x.my); if (b && G.money > 800 && R.chance(0.3)) say("bets", E.wager(b.id, R.pick(["a", "b"]), Math.min(50, E.maxBet()) || 10));
  if (R.chance(0.03)) { const h = R.pick(G.houses).id, f = crew.find((x) => GL.fit(x) && !G.booked.some((m) => m.who === x.id || m.ally === x.id)); if (f && !E.dareNo(h) && G.money > E.stake(h) * 3) say("dares", E.dare(h, f.id)); }
  const t = Object.values(E.books().tot).flat(); assert(t.every(Number.isFinite), "bad number in the books"); assert(Number.isFinite(E.wealth().all));
}
function career(seed, days, cls, log) {
  const G = GL.newGame({ seed, cls, origin: GL.R.pick(Object.keys(GL.ORIGINS)), name: "Test" });
  let freeDay = null; const marks = {};
  const flow = () => { let b, k = 0; while ((b = GL.Story.ready()) && k++ < 5) { playScene(b.id, log); marks[b.id] = marks[b.id] ?? G.day; } };
  flow();
  while (G.day < days) {
    const me = G.me;
    while (me.ap > 0) { me.attr[GL.R.pick(GL.ATTR_IDS)]++; me.ap--; }
    GL.autoSkill(me);
    G.inv.slice().forEach((it) => { const sl = GL.BASES[it.base].slot; if (GL.canUse(me.cls, it) && (!me.gear[sl] || it.q > me.gear[sl].q)) { const old = me.gear[sl]; me.gear[sl] = it; G.inv = G.inv.filter((x) => x !== it); if (old) G.inv.push(old); } });
    if (me.cond > 60) GL.train(me, GL.R.pick(GL.ATTR_IDS), 1), GL.addXp(me, 8); 
    if (G.phase === "slave" && G.flags.oath && G.money > 150) { const p = Math.min(G.money - 100, G.freedom.price - G.freedom.paid); if (p > 0) { G.freedom.paid += p; GL.pay(-p, "Freedom", "freedom"); } }
    if (G.phase !== "slave" && !G.schools.length && G.money > GL.School.cost("capua")) { GL.pay(-GL.School.cost("capua"), "ludus"); GL.School.found("capua", "Test Ludus"); }
    if (G.schools.length) {
      G.city = G.schools[0].city;
      const mk = GL.School.market(G.city), s = GL.school();
      if (s.roster.length < Math.min(6, GL.School.cap(s))) { const c = mk.people.map((x) => G.fighters[x]).filter((f) => f && GL.School.fee(f) < G.money - 1500)[0]; if (c) assert.strictEqual(GL.School.recruit(c.id), null); }
      if (G.money > 5000) GL.School.build(s, GL.R.pick(Object.keys(GL.FAC)));
    }
    if (G.flags.hunt1 && !G.flags.ev1) { G.city = "capua"; G.place = "ludus"; } else if (G.flags.hunt2 && !G.flags.ev2) { G.city = "puteoli"; G.place = "port"; } else if (G.flags.hunt3 && !G.flags.ev3) { G.city = "rome"; G.place = "tavern"; }
    if (G.flags.politics) GL.addInf(0.8);
    const off = G.offers.filter((m) => m.for === "me" && !GL.Bouts.clash(m, "me") && !G.booked.some((b) => b.who === "me" && Math.abs(b.day - m.day) < 4) && m.type !== "champion");
    if (off.length && GL.fit(me)) { const m = off[0]; const al = m.type === "pairs" ? GL.School.allies ? null : ["bato", "achillia"].find((x) => GL.F(x)) : null; if (m.type !== "pairs" || al) GL.Bouts.accept(m, "me", al); }
    G.offers.filter((m) => m.for === "school" && m.type !== "pairs").forEach((m) => { const f = GL.crew().find((x) => GL.fit(x) && !GL.Bouts.clash(m, x.id) && !G.booked.some((b) => b.who === x.id)); if (f && GL.Bouts.chance(m, f) > 0.4) GL.Bouts.accept(m, f.id); });
    if (G.schools.length) empire(G, marks);
    GL.World.day().forEach(([k, a]) => { if (k === "cup") { const r = GL.Empire.cupRun(); assert(r.w && r.crowd > 0, "a cup without a winner"); marks.cups = (marks.cups || 0) + 1; } if (k === "stage") marks["stage" + a] = G.day; if (k === "event") { if (GL.Events.load(a)) { const c = GL.Events.ctx.e.c.map((x, i) => [x, i]).filter(([x]) => (!x.if || x.if(G, GL.Events.ctx.f)) && (!x.need || (G.money >= (x.need.money || 0) && G.inf >= (x.need.inf || 0)))); if (c.length) { const r = GL.Events.choose(GL.R.pick(c)[1]); assert(!/\{/.test(r.text), "unfilled token: " + r.text); marks.events = (marks.events || 0) + 1; } } } });
    if (G.phase === "slave") { const C = GL.Chains; if (!C.no()) { const f = C.keeper(C.post() + 1); C.end(f, GL.R.chance(GL.odds(me, f))); marks.post = G.post || 0; } if (C.offer()) C.pick(GL.R.i(0, 2)); marks.wagers = G.st.wagers || 0; }
    flow(); GL.Quests.check();
    G.booked.filter((m) => m.day <= G.day).forEach(fight);
    flow();
    if (G.phase !== "slave" && freeDay === null) freeDay = G.day;
    assert(Number.isFinite(G.money) && Number.isFinite(G.fame) && Number.isFinite(G.rep), "bad number on day " + G.day);
    for (const id in G.fighters) { const f = G.fighters[id]; assert(Number.isFinite(f.elo) && f.cond >= 0 && f.cond <= 100 && Number.isFinite(f.morale), "bad fighter " + id); }
    G.houses.forEach((h) => h.roster.forEach((x) => assert(G.fighters[x], "ghost in " + h.id)));
    G.schools.forEach((h) => h.roster.forEach((x) => assert(G.fighters[x], "ghost in school")));
  }
  return { G, freeDay, marks };
}

const setup = (seed, cls = "murmillo") => { const G = GL.newGame({ seed, cls, origin: "dacia", name: "T" }); G.flags.oath = 1; G.phase = "free"; GL.addXp(G.me, 5000); GL.autoSkill(G.me); G.me.gear = { ...G.me.gear, ...GL.gearFor(cls, G.me.lvl) }; return G; };
if (!process.argv.includes("--career")) {
const pair = (o = {}, a = {}, b = {}) => GL.Engine.create({ fighters: [{ f: GL.makeFighter({ lvl: 8, ...a }), team: 0, ctrl: "human" }, { f: GL.makeFighter({ lvl: 8, ...b }), team: 1, ctrl: "x" }], seed: 5, intro: 0, ...o });
/* ---- the aimed duel ---- */
const duel = (skill, seed, plan, foe = "thraex") => { const mk = (k) => { const f = GL.makeFighter({ cls: k, lvl: 1, origin: "dacia", f: 0, traits: [], w: 0, l: 0 }); f.lvl = 8; GL.ATTR_IDS.forEach((q, i) => { f.attr[q] = 14 + GL.LEAN[k][i] * 2; }); f.gear = GL.fullKit(k, 1); return f; }, g = GL.Engine.create({ fighters: [{ f: mk("murmillo"), team: 0, ctrl: plan ? "human" : "ai" }, { f: mk(foe), team: 1 }], aim: { skill }, limit: 120, seed }); let i = 0; while (!g.over && i++ < 9000) { const [h, o] = g.list; GL.Engine.step(g, 1 / 60, plan ? plan(h, o, Math.abs(o.x - h.x)) : null); g.ev.length = 0; assert(Number.isFinite(h.hp + o.hp + h.x + o.x + h.stam + o.stam), "bad number in a duel"); } assert(g.over, "a duel that never ends"); return g; };
test("aimed duel: a blow goes where it was aimed, the shield only covers its own line, and armor comes off", () => {
  const set = (gl, block) => { const g = duel(0, 3); void g; const q = GL.Engine.create({ fighters: [0, 1].map((t) => { const f = GL.makeFighter({ cls: "thraex", lvl: 1, origin: "dacia", f: 0, traits: [], w: 0, l: 0 }); f.gear = GL.fullKit("thraex", 1); return { f, team: t, ctrl: t ? "ai" : "human" }; }), aim: { skill: 0 }, seed: 5 }), [a, d] = q.list; d.guard = block; d.gl = gl; d.glT = 1; d.guardT = 9; a.x = d.x - 70; a.face = 1; d.face = -1; return [q, a, d]; };
  const blow = (line, pow = 0.6) => ({ n: "over", k: "slash", line, pow, d: GL.Aim.worth(pow), p: 20 });
  for (const [line, z] of [[0, "head"], [1, "torso"], [2, "legs"]]) { const [g, a, d] = set(0, 0); GL.Aim.resolve(g, a, d, blow(line)); assert.equal(g.ev.find((e) => e.n === "hit").zone, z); }
  { const [g, a, d] = set(2, 1); GL.Aim.resolve(g, a, d, blow(2)); assert(g.ev.some((e) => e.n === "block"), "the shield was there"); } { const [g, a, d] = set(2, 1); GL.Aim.resolve(g, a, d, blow(0)); assert(g.ev.some((e) => e.n === "hit"), "the shield was elsewhere"); }
  { const [g, a, d] = set(1, 1); d.guardT = 0.05; GL.Aim.resolve(g, a, d, blow(1)); assert(g.ev.some((e) => e.n === "parry") && a.state === "stagger"); }
  { const [g, a, d] = set(0, 0); let i = 0; while (d.plates.head > 0 && i++ < 9) { d.state = "idle"; d.hp = d.st.maxHp; GL.Aim.resolve(g, a, d, blow(0)); } assert(i > 0 && i < 7 && g.ev.some((e) => e.n === "strip" && e.zone === "head")); }
});
test("aimed duel: letting go keeps the line, and changing it late is a lie", () => {
  for (const line of [0, 1, 2]) { const g = duel(0, 1, (h) => ({ line: h.dr || !h.aimed.all.some(Boolean) ? line : 1, draw: !(h.dr && h.dr.pow > 0.5) && !h.aimed.all.some(Boolean), pow: 1 })); assert(g.list[0].aimed.all[line] >= 1); }
  let t = 0; const q = duel(0, 2, (h) => { t++; return t < 40 ? { line: 0, draw: 1, pow: 1 } : t < 50 ? { line: 2, draw: 1, pow: 1 } : { line: 1 }; }); assert.deepEqual(q.list[0].aimed.all, [0, 0, 1]);
});
test("aimed duel: every class ends it, and one key again and again does not win", () => {
  GL.Aim.CLASSES.forEach((k, i) => { for (const s of [0.12, 0.92]) duel(s, 20 + i, null, k); });
  let w = 0; for (let i = 0; i < 16; i++) w += duel(0.5, 50 + i, (h, o, gap) => ({ mx: gap > h.st.reach ? Math.sign(o.x - h.x) : 0, line: 1, flick: h.state === "idle" ? { line: 1, pow: 0.1 } : null })).winner === 0 ? 1 : 0; assert(w <= 4, "mashing wins " + w + " of 16");
});

test("knockdowns: tapping gets you up sooner, a dodge rolls clear, nobody is felled twice in a row", () => {
  setup(3); const up = (tap) => { const g = pair(), h = g.list[0]; h.state = "floor"; h.t = 0; h.dur = 1.15; h.lieT = 0; let n = 0; while (h.state === "floor" && n++ < 200) GL.Engine.step(g, 1 / 60, tap && n % 8 === 0 ? { mx: 0, mz: 0, press: tap } : { mx: 0, mz: 0 }); return [n / 60, h.state, h.safe]; };
  const slow = up(), fast = up("light"), roll = up("dodge"); assert(slow[0] > 1.1 && slow[0] < 1.2, "slow " + slow); assert(fast[0] < 0.75, "fast " + fast); assert(fast[2] > 0, "no protection on rising"); assert.strictEqual(roll[1], "dodge"); assert(roll[0] < 0.5);
});
test("weight: feet gather speed, heavy schools slowest; a running body does not stop dead; shields shove", () => {
  setup(3); const E = GL.Engine, D = 1 / 60, go = (cls, n, w) => { const g = pair({}, { cls }), h = g.list[0]; g.list[1].x = 1300; for (let i = 0; i < n; i++) E.step(g, D, w || { mx: 1, mz: 0 }); return [g, h]; };
  const sp = (cls, n) => { const [, h] = go(cls, n); return h.vx / h.st.speed; }; for (const c of GL.CLASS_IDS) { assert(sp(c, 3) < 0.75, c + " starts at once"); assert(sp(c, 45) > 0.95, c + " never gets going"); } assert(sp("crupellarius", 10) < sp("dimachaerus", 10) * 0.6);
  { const [g, h] = go("murmillo", 40), v = h.vx, x = h.x; E.step(g, D, { mx: 0, mz: 0 }); assert(h.vx > v * 0.6 && h.vx < v, "stops dead"); for (let i = 0; i < 40; i++) E.step(g, D, { mx: 0, mz: 0 }); assert(h.vx === 0 && h.x > x + 4 && h.x < x + 70, "slides " + (h.x - x)); }
  { const g = pair({}, { cls: "murmillo" }, { cls: "retiarius" }), [a, b] = g.list, ev = []; a.guard = 1; a.ux = 100; GL.Body.meet(g, a, b, 30, 10, (_, n) => ev.push(n)); assert(b.kx > 0, "the shield does not push"); }
  { const g = pair({}, { cls: "crupellarius" }, { cls: "retiarius" }), [a, b] = g.list, ev = []; a.x = 700; b.x = 730; a.ux = 170; GL.Body.meet(g, a, b, 30, 10, (_, n) => ev.push(n)); assert.strictEqual(ev[0], "bump"); assert(b.kx > 100 && b.x - 730 > 700 - a.x, "the light one should give way"); }
});
test("getting up: a blow asked for at the last moment comes at once, and nobody is held against the wall", () => {
  setup(3); const E = GL.Engine, D = 1 / 60; { const g = pair(), h = g.list[0]; h.state = "floor"; h.t = 0; h.dur = 0.8; h.lieT = 0; let n = 0, x = 0; while (h.state === "floor" && n++ < 100) { if (h.t > 0.6 && !x) x = h.x; E.step(g, D, { mx: h.t > 0.5 ? -1 : 0, mz: 0, press: h.dur - h.t < 0.1 ? "light" : null }); } assert(h.x < x - 1, "no step while rising"); E.step(g, D, { mx: 0, mz: 0 }); assert.strictEqual(h.state, "attack"); }
  for (const wall of [52, 1448]) { const g = pair(), [h, o] = g.list, to = wall < 700 ? 1 : -1; h.x = wall; o.x = wall + to * 60; h.state = "floor"; h.t = 0; h.dur = 0.5; h.lieT = 0; o.ai.p.aggro = 0; for (let i = 0; i < 50; i++) E.step(g, D, { mx: 0, mz: 0 }); assert(Math.abs(h.x - wall) > 14, "rose with a back to the wall"); }
  { const g = pair(), [h, o] = g.list; h.x = 60; o.x = 120; let r = 0; for (let i = 0; i < 3; i++) r = GL.Body.wall(g, o, h); assert(r && o.kx > 300 && h.safe > 0.4); }
  { const g = pair(), [h, o] = g.list; h.x = 56; h.face = 1; o.x = 110; E.step(g, D, { mx: 0, mz: 0, press: "dodge" }); assert(h.dvx > 0, "a dodge into the wall"); }
});
test("thirteen ways to fight: each school has its own feet and its own knack, and uses it", () => {
  setup(4); const W = GL.Body.WAY, seen = {}, E = GL.Engine; assert.strictEqual(new Set(GL.CLASS_IDS.map((c) => JSON.stringify(W[c]))).size, 13); GL.CLASS_IDS.forEach((c) => assert(W[c].knack && W[c].tip.length > 20));
  for (const c of GL.CLASS_IDS) for (let i = 0; i < 8; i++) { const g = E.create({ fighters: [{ f: GL.makeFighter({ lvl: 9, cls: c }), team: 0 }, { f: GL.makeFighter({ lvl: 9, cls: GL.CLASS_IDS[(i * 3 + 1) % 13] }), team: 1 }], seed: i + 3 }); let n = 0; while (!g.over && n++ < 9000) { E.step(g, 1 / 60, null); for (const e of g.ev) if (e.n === "knack") seen[e.k] = 1; else if (e.n === "thud") seen.thud = 1; g.ev.length = 0; for (const f of g.list) assert(Number.isFinite(f.x + f.z + f.tilt + f.ux) && Math.abs(f.tilt) <= 1.2); } }
  for (const k of ["answer", "flow", "line", "open", "set", "side", "thud"]) assert(seen[k], "never seen: " + k); /* an iron arm that cuts a noose is rare, and also allowed */ delete seen.cut; assert.strictEqual(Object.keys(seen).length, 7);
});
test("thirteen schools: everything has a name, a price, a picture and a way of its own", () => {
  assert(GL.CLASS_IDS.length === 13); const B = GL.BASES, seen = {};
  for (const k of GL.CLASS_IDS) { const C = GL.CLASSES[k], L = GL.LORE[k]; assert(C.name && C.desc && C.plus && C.minus && C.special.desc && C.icon, k); assert(L && L.how && L.fact && L.guess && L.hard >= 1 && L.hard <= 3 && L.sure >= 1 && L.sure <= 3, "lore " + k); assert(GL.MASTERY[k].length >= 3 && GL.Body.WAY[k] && GL.Body.WAY[k].tip, "way " + k); C.good.concat(C.bad).forEach((x) => assert(GL.CLASSES[x] && x !== k, k + " " + x));
    assert(C.weapons.length >= 5, k + " has too few weapons"); const kinds = new Set(C.weapons.map((w) => B[w].mv)); assert(kinds.size >= 3, k + ": weapons handle too much alike"); for (const s in GL.LISTS) (C[GL.LISTS[s]] || []).forEach((w) => assert(B[w], k + " " + w)); }
  for (const w in B) if (B[w].slot === "weapon" && B[w].mv !== "fist" && B[w].mv !== "beast") { const b = B[w]; assert(GL.HANDLE[b.mv], "no handling text for " + b.mv); const id = [b.mv, b.dmg, b.spd, b.reach, b.st].join(); assert(!seen[id], w + " is " + seen[id] + " under another name"); seen[id] = w; if (b.side) assert(B[b.side], w); }
});
test("every weapon can be fought with to the end, by everybody who may carry it", () => {
  setup(9); let n = 0; for (const k of GL.CLASS_IDS) for (const w of GL.CLASSES[k].weapons) { const a = GL.makeFighter({ cls: k, lvl: 8 }), b = GL.makeFighter({ cls: GL.CLASS_IDS[n++ % 13], lvl: 8 }); a.gear = GL.fullKit(k, 1); a.gear.weapon = { base: w, q: 1 }; b.gear = GL.fullKit(b.cls, 1); const E = GL.Engine, g = E.create({ fighters: [{ f: a, team: 0 }, { f: b, team: 1 }], seed: n, limit: 90 }); while (!g.over && g.t < 200) { E.step(g, 1 / 30, null); g.ev.length = 0; } assert(g.over, k + " with " + w + " never ends"); assert(g.list.every((c) => isFinite(c.x) && isFinite(c.hp)), k + " " + w); assert(g.list[0].stats.thrown > 0 || g.t < 6, k + " never used " + w); }
});
test("rope, horse, arrows, javelins, chariot and hook all happen", () => {
  setup(6); const E = GL.Engine, met = new Set(), want = ["loose", "stick", "stuck", "pick", "draw", "noosed", "yank", "hauled", "cut", "unhorse", "trample", "chariot", "supply", "snag"].filter((x) => x !== "snag");
  for (let i = 0; i < 26 && !want.every((w) => met.has(w)); i++) for (const k of ["eques", "sagittarius", "laquearius", "essedarius"]) { const g = E.create({ fighters: [{ f: GL.makeFighter({ lvl: 12, cls: k }), team: 0 }, { f: GL.makeFighter({ lvl: 12, cls: GL.CLASS_IDS[(i * 5 + 3) % 13] }), team: 1 }], seed: i + 40 }); let n = 0; while (!g.over && n++ < 9000) { E.step(g, 1 / 60, null); for (const e of g.ev) met.add(e.n); g.ev.length = 0; } }
  assert.deepStrictEqual(want.filter((w) => !met.has(w)), []);
});
/* ---- techniques: every one of them does what the page says, and has an answer ---- */
const duel1 = (a, b, gap, o = {}) => { GL.newGame({ seed: 9 }); const mk = (k) => { const f = GL.makeFighter({ cls: k, lvl: 8, f: 0, traits: [] }); f.gear = GL.fullKit(k, 1); return f; }, g = GL.Engine.create({ fighters: [{ f: mk(a), team: 0, ctrl: "human" }, { f: mk(b), team: 1 }], seed: 4, ...o }), [h, d] = g.list; g.intro = 0; h.x = 640; d.x = 640 + gap; h.z = d.z = 80; h.face = 1; d.face = -1; h.stam = h.st.maxSt; d.stam = d.st.maxSt; const log = [];
  const run = (t, mine = {}, theirs = {}) => { for (let i = 0; i < t * 60; i++) { step(g, i ? { ...mine, press: null } : mine, i ? { ...theirs, press: null } : theirs); for (const e of g.ev) log.push(e); g.ev.length = 0; } }; return { g, h, d, run, log, saw: (n) => log.some((e) => e.n === n) }; };
/* the engine asks one person for input; the other one is steered by a small mind that does as it is told */
const step = (g, mine, theirs) => { const was = GL.AI.think; GL.AI.think = () => ({ mx: 0, mz: 0, block: 0, press: null, ...theirs }); try { GL.Engine.step(g, 1 / 60, { mx: 0, mz: 0, block: 0, press: null, ...mine }); } finally { GL.AI.think = was; } };
const F0 = { press: "feat" };
test("technique: the boards save up blows and give them back", () => { let r = duel1("murmillo", "thraex", 70); r.run(0.2, F0); assert.strictEqual(r.h.eff.k, "boards"); const st = r.h.stam; r.run(0.7, {}, { press: "light" }); assert(r.saw("boarded")); assert.strictEqual(r.h.hp, r.h.st.maxHp); assert(r.h.stam >= st, "costs no breath"); const hp = r.d.hp; r.run(0.7, { press: "light" }); assert(r.saw("burst") && r.d.hp < hp); const full = hp - r.d.hp; r = duel1("murmillo", "thraex", 70); r.run(0.3, F0); r.run(0.7, { press: "light" }); assert(r.d.st.maxHp - r.d.hp < full, "an empty shield pushes less"); });
test("technique: round the back ends behind them, and not through a wall", () => { let r = duel1("thraex", "murmillo", 80); r.run(0.6, F0, { block: 1 }); assert(r.saw("behind") && r.h.x > r.d.x && r.h.face === -1); const hp = r.d.hp; r.run(0.5, { press: "light" }, { block: 1 }); assert(r.d.hp < hp, "the shield is on the other side"); r = duel1("thraex", "murmillo", 70); r.d.x = r.g.W - 60; r.h.x = r.d.x - 70; r.run(0.6, F0); assert(!r.saw("behind")); });
test("technique: the pole vault leaves, and the net is back", () => { const r = duel1("retiarius", "secutor", 80); r.h.netCd = 9; const x = r.h.x; r.run(0.8, F0, { press: "light" }); assert(r.h.x < x - 150 && r.h.netCd === 0 && r.h.hp === r.h.st.maxHp); });
test("technique: head down shrugs off a net and opens a guard", () => { let r = duel1("retiarius", "secutor", 300); r.run(0.05, {}, F0); r.run(0.9, { press: "bash" }); assert.notStrictEqual(r.d.state, "netted"); assert(r.saw("glance")); r = duel1("secutor", "murmillo", 60); r.run(0.05, F0); r.run(0.6, { press: "light" }, { block: 1 }); assert(r.d.hp < r.d.st.maxHp || r.d.state === "stagger"); });
test("technique: the set spear stops whoever runs in, and nobody else", () => { let r = duel1("hoplomachus", "thraex", 330); r.run(0.1, F0); r.run(1.6, {}, { mx: -1 }); assert(r.saw("impaled") && r.d.hp < r.d.st.maxHp); r = duel1("hoplomachus", "thraex", 330); r.run(3.2, F0); assert(!r.saw("impaled") && !r.h.eff, "patience beats it"); });
test("technique: open arms give breath for blows, and no guard", () => { const r = duel1("dimachaerus", "murmillo", 60); r.h.stam = r.h.st.maxSt * 0.6; r.run(0.1, F0); r.run(0.2, { block: 1 }); assert(!r.h.guard); const a = GL.Feats.power(r.g, r.d, r.h, { k: "slash" }); assert(a > 1.2); for (let i = 0; i < 5; i++) r.run(0.3, { press: "light" }); assert(r.h.stats.fine >= 1); });
test("technique: the throw goes over a guard and lands behind", () => { let r = duel1("crupellarius", "murmillo", 60); r.run(1.1, F0, { block: 1 }); assert(r.saw("hurled") && r.d.x < r.h.x && r.d.y === 0); r = duel1("crupellarius", "murmillo", 200); r.run(0.6, F0); assert(!r.saw("hurled")); assert.strictEqual(r.h.state, "attack", "holding the air"); });
test("technique: the line holds while you stand on it", () => { const r = duel1("provocator", "thraex", 200); r.run(0.6, F0); assert.strictEqual(r.h.eff.k, "line"); const n = r.h.nerve; r.run(1); assert(r.h.nerve > n); r.run(2.2, { mx: -1 }); assert(!r.h.eff); });
test("technique: the horse rears, and comes back when it is called", () => { const r = duel1("eques", "thraex", 80); assert(r.h.mount); r.run(0.6, F0); assert.strictEqual(r.d.state, "floor"); GL.Six.unhorse(r.g, r.h, 0); r.run(1.5); assert(!r.h.mount); r.h.featCd = 0; r.h.stam = 90; r.run(3.4, F0); assert(r.saw("mounted") && r.h.mount && r.h.mount.hp < r.h.mount.max * 0.5); const on = duel1("eques", "thraex", 80, { noHorse: 1 }); on.run(0.8, F0); assert(!on.h.mount && on.h.featCd > 0); });
test("technique: thorns hurt whoever runs through them, once in a while", () => { const r = duel1("sagittarius", "murmillo", 180); r.run(0.5, F0); assert.strictEqual(r.g.thorns.length, 1); r.d.ai.base.skill = 0.2; r.run(1.6, {}, { mx: -1 }); assert(r.d.lame > 0 && r.d.hp < r.d.st.maxHp); const n = r.g.thorns[0] ? r.g.thorns[0].n : 0; assert(n >= 3); r.run(11); assert.strictEqual(r.g.thorns.length, 0); const w = duel1("sagittarius", "murmillo", 180); w.run(0.5, F0); w.d.ai.base.skill = 0.9; w.run(1.6, {}, { mx: -1 }); assert(!w.d.lame && Math.abs(w.d.z - 80) > 20, "a clever one walks round them"); });
test("technique: the humming rope keeps people out and bats arrows away", () => { let r = duel1("laquearius", "thraex", 90); r.run(1.2, F0); assert(r.d.hp < r.d.st.maxHp && r.d.x > 740); r = duel1("sagittarius", "laquearius", 420); r.run(0.05, {}, F0); r.run(1.3, { press: "light" }); assert.strictEqual(r.d.hp, r.d.st.maxHp); });
test("technique: a javelin in the shield is a step", () => { const r = duel1("essedarius", "murmillo", 240); r.h.jav = 1; r.run(0.9, F0, { block: 1 }); assert(r.d.shaft > 0); assert.strictEqual(GL.Feats.label(r.h), "Step on it"); r.run(0.6, F0, { block: 1 }); assert(r.saw("trodden") && r.d.openT > 3 && r.d.state === "stagger"); r.h.featCd = 0; r.h.jav = 0; assert(!GL.Feats.ready(r.g, r.h), "no javelin, no trick"); });
test("technique: the iron arm catches a heavy blow, and not a kick", () => { let r = duel1("scissor", "murmillo", 66); r.run(0.25, {}, { press: "heavy" }); r.run(0.5, F0); assert(r.saw("caught") && r.d.numb > 3 && r.h.hp === r.h.st.maxHp); r = duel1("scissor", "murmillo", 60); r.run(0.05, {}, { press: "bash" }); r.run(0.6, F0); assert(!r.saw("caught")); });
test("every class has a technique of its own, and people without one do not", () => { const T = GL.TECHS, ids = GL.CLASS_IDS; assert.strictEqual(new Set(ids.map((k) => T[k].id)).size, ids.length); for (const k of ids) { const t = T[k]; assert(t.name && t.how && t.plus && t.minus && t.tip.length === 2 && t.cd > 0 && t.st > 0, k); assert(GL.SPNOTE[k].length === 2 && GL.CLASSWORD[k] && GL.GUESTS[k].length === 2, k); } const g = duel1("murmillo", "thraex", 90, { fists: 1 }); assert(!g.h.feat); const b = GL.Engine.create({ fighters: [{ f: GL.makeFighter({ lvl: 3 }), team: 0 }, { beast: GL.beast("wolf", 3), team: 1 }], seed: 2 }); assert(!b.list[1].feat); });
test("the other side uses them too", () => { GL.newGame({ seed: 5 }); for (const k of GL.CLASS_IDS) { let n = 0; for (let i = 0; i < 14 && !n; i++) { const g = GL.Engine.create({ fighters: [{ f: GL.makeFighter({ lvl: 9, cls: k }), team: 0 }, { f: GL.makeFighter({ lvl: 9, cls: ["murmillo", "secutor", "thraex"][i % 3] }), team: 1 }], seed: i * 7 + 3 }); let s = 0; while (!g.over && s++ < 9000) { GL.Engine.step(g, 1 / 60, {}); if (g.ev.some((e) => e.n === "feat" && e.c === g.list[0])) n++; g.ev.length = 0; } } assert(n > 0, k + " never uses it"); } });
/* ---- animals ---- */
const hunt1 = (cls, list, lvl, seed) => GL.Engine.create({ fighters: [{ f: GL.makeFighter({ lvl, cls }), team: 0 }, ...GL.Wild.herd(list, lvl, seed).map((b, i) => ({ beast: b, team: 1, x: GL.Engine.W / 2 + 250 + i * 90, z: 40 + i * 65 }))], seed });
test("a shield held against an animal leaves nobody with a broken number", () => {
  GL.newGame({ seed: 5 }); const keys = ["hp", "stam", "capSt", "poise", "favor", "furor", "x", "z", "kx", "tilt"];
  for (const cls of GL.CLASS_IDS) for (const b of Object.keys(GL.BEASTS)) { const g = hunt1(cls, [b], 8, 3), h = g.list[0]; h.ctrl = "human"; for (let i = 0; i < 60 * 9 && !g.over; i++) { GL.Engine.step(g, 1 / 60, { block: 1 }); g.ev.length = 0; for (const f of g.list) for (const k of keys) assert(Number.isFinite(f[k]), cls + " and " + b + ": " + k); } }
});
test("animals have every number a fighter has", () => { GL.newGame({ seed: 5 }); const g = hunt1("murmillo", ["bull"], 8, 1), [a, b] = g.list; for (const k of Object.keys(a.st)) if (typeof a.st[k] === "number" && !["armor"].includes(k)) assert(b.st[k] === undefined || b.st[k] === null || Number.isFinite(b.st[k]) || b.st[k] === Infinity, k); assert.strictEqual(b.st.crush, 0); });
test("every animal fights in its own way", () => {
  GL.newGame({ seed: 5 }); const own = { wolf: ["snap", "pounce"], boar: ["rip", "charge"], lion: ["swipe", "pounce", "roar"], leopard: ["swipe2", "pounce"], bear: ["swipe", "slam"], bull: ["gore", "charge"] };
  for (const [b, L] of Object.entries(own)) { const seen = new Set(); for (let s = 1; s < 14; s++) { const g = hunt1(GL.CLASS_IDS[s % GL.CLASS_IDS.length], [b], 6, s); for (let i = 0; i < 60 * 40 && !g.over; i++) { GL.Engine.step(g, 1 / 60, {}); g.ev.forEach((e) => { if (e.n === "swing" && e.c.beast) seen.add(e.mv.n); }); g.ev.length = 0; } } for (const k of L) assert(seen.has(k), b + " should " + k + ", did " + [...seen]); }
});
test("a bull that meets the wall is sorry for it", () => {
  GL.newGame({ seed: 5 }); const g = hunt1("murmillo", ["bull"], 8, 2), [h, b] = g.list; h.ctrl = "human"; h.x = 60; h.z = 20; b.x = 380; b.z = g.D - 10; b.face = -1; b.ai.cd = 99; GL.Engine.kit.begin(g, b, GL.Wild.SET.bull.heavy); let hit = 0; for (let i = 0; i < 60 * 3; i++) { h.z = 10; h.hp = h.st.maxHp; GL.Engine.step(g, 1 / 60, {}); if (g.ev.some((e) => e.n === "crash")) { hit = 1; assert.strictEqual(b.state, "stagger"); assert.strictEqual(b.why, "wall"); } g.ev.length = 0; } assert(hit);
});
test("a hunt is a fight, and one that can be won", () => {
  GL.newGame({ seed: 5 }); for (const [list, lvl, lo] of [[["wolf", "wolf"], 3, 0.8], [["lion"], 7, 0.5], [["bear"], 12, 0.6], [["bull"], 12, 0.5], [["lion", "lion"], 20, 0.4]]) { let w = 0, left = 0; for (const c of GL.CLASS_IDS) { const g = hunt1(c, list, lvl, 7); for (let i = 0; i < 60 * 150 && !g.over; i++) { GL.Engine.step(g, 1 / 60, {}); g.ev.length = 0; } if (g.winner === 0) { w++; left += g.list[0].hp / g.list[0].st.maxHp; } } assert(w / GL.CLASS_IDS.length >= lo, list + " won " + w); assert(left / Math.max(1, w) < 0.95, list + " too easy"); }
  for (const l of [["wolf", "wolf", "wolf"], ["lion", "wolf", "wolf"], ["bull", "bull"]]) for (let d = 0; d < 12; d++) assert.strictEqual(new Set(GL.Wild.names(l, d)).size, l.length); assert(GL.Wild.odds(["wolf"]) > GL.Wild.odds(["bull", "wolf", "wolf"]));
});

/* ---- another class ---- */
test("changing class gives every point back, and keeps the sum", () => {
  const G = GL.newGame({ seed: 12, cls: "murmillo", origin: "gaul", name: "Turn" }), M = G.me; G.flags.oath = 1; M.lvl = 12; M.ap = 9; M.sp = 14; M.attr.str += 20; M.attr.end += 11; GL.autoSkill(M); M.mastery.thraex = { x: 2 };
  const sum = () => GL.ATTR_IDS.reduce((n, k) => n + M.attr[k], 0) + M.ap, sk = () => M.sp + Object.values(M.skills).reduce((a, b) => a + b, 0) + Object.values(M.mastery).flatMap((m) => Object.values(m)).reduce((a, b) => a + b, 0), a = sum(), s = sk(); G.ap = 3; G.booked = []; assert.strictEqual(GL.Deeds.setClass("scissor"), null); assert.strictEqual(M.cls, "scissor"); assert.strictEqual(sum(), a); assert.strictEqual(sk(), s); assert.strictEqual(M.sp, s); assert.deepStrictEqual([M.skills, M.mastery], [{}, {}]);
  for (const k of GL.ATTR_IDS) assert(M.attr[k] <= 12 + (GL.ORIGINS.gaul.mods[k] || 0) + 1e-9); GL.Deeds.spread(M); assert.strictEqual(M.ap, 0); assert.strictEqual(sum(), a); assert(M.attr.str > M.attr.cha); G.ap = 3; GL.Deeds.setClass("murmillo"); assert.strictEqual(sum(), a); assert.strictEqual(sk(), s); assert(GL.combatStats(M).maxHp > 0);
});
test("a guest makes the change cheap, for a while", () => { const G = GL.newGame({ seed: 14, cls: "murmillo", origin: "gaul", name: "Bed" }); G.flags.oath = 1; G.day = 9; const e = GL.Events.LIST.find((x) => x.id === "guest"); assert(e.if(G)); const t = e.text; e.c[0].fx(G); assert(t.includes(G.guest.n)); const k = G.guest.k; assert(!e.if(G)); assert.strictEqual(GL.Deeds.classCost(k), 1); G.day += 20; assert.strictEqual(GL.Deeds.classCost(k), 3); assert(e.if(G)); const seen = new Set([k]); for (let i = 0; i < 7; i++) { e.c[0].fx(G); seen.add(G.guest.k); } assert(seen.size >= 7, "somebody else each time"); });
test("every weapon draws a little blood, and the thraex draws the most", () => {
  const E = GL.Engine, loss = (cls, w, only) => { GL.newGame({ seed: 9 }); const mk = (k) => { const f = GL.makeFighter({ cls: k, lvl: 8, f: 0, traits: [] }); f.skills = {}; f.mastery = {}; f.gear = GL.fullKit(k, 1); return f; }, f = mk(cls); f.gear.weapon = { base: w, q: 1 }; const g = E.create({ fighters: [{ f, team: 0, ctrl: "human" }, { f: mk("murmillo"), team: 1 }], seed: 4 }), [h, d] = g.list; h.mount = null; let sum = 0, cut = 0; d.st.maxHp = d.hp = 1e5;
    for (let i = 0; i < 300; i++) { d.state = "idle"; d.guard = 0; d.safe = 0; d.hp = 1e5; d.poise = 1e4; d.x = 700; h.x = 640; d.z = h.z; d.face = -1; d.bleedT = d.bleedD = d.cutT = d.cutD = 0; E.kit.resolve(g, h, d, { n: "x", w: 0, a: 0, r: 0, d: 1, p: 0, k: only || "slash" }); if (d.cutT > 0) cut++; sum += d.bleedT > 0 ? d.bleedT * d.bleedD : d.cutT * d.cutD; } return { per: sum / 300 / h.st.dmg, cut }; };
  const top = loss("thraex", "sica").per; for (const k of GL.CLASS_IDS) for (const w of GL.CLASSES[k].weapons) { const r = loss(k, w); assert(r.cut > 0, k + " " + w + " never cuts"); if (k !== "thraex") assert(r.per < top, k + " with " + w + " bleeds more than a thraex: " + r.per.toFixed(3) + " / " + top.toFixed(3)); }
  assert.strictEqual(loss("murmillo", "gladius", "bash").cut, 0, "a shove does not cut");
});
test("some weapons let you walk while you use them, and the others do not", () => {
  setup(8); const E = GL.Engine, go = (cls, base) => { const a = GL.makeFighter({ cls, lvl: 8 }); a.gear = GL.fullKit(cls, 1); a.gear.weapon = { base, q: 1 }; const g = E.create({ fighters: [{ f: a, team: 0, ctrl: "human" }, { f: GL.makeFighter({ cls: "murmillo", lvl: 8 }), team: 1 }], seed: 4 }), h = g.list[0]; g.list[1].x = 1300; for (let i = 0; i < 20; i++) E.step(g, 1 / 60, {}); E.step(g, 1 / 60, { press: "light", mx: -1 }); assert.strictEqual(h.state, "attack"); const x = h.x; for (let i = 0; i < 12; i++) E.step(g, 1 / 60, { mx: -1, mz: 0 }); return x - h.x; };
  assert(go("sagittarius", "arcus_scyth") > 8); assert(Math.abs(go("sagittarius", "arcus")) < 4);
});
test("the best people of the newer schools turn up in careers that began without them, once", () => {
  const G = GL.newGame({ seed: 5 }); GL.G = G; G.day = 30; delete G.flags.six; const late = GL.FAMOUS.filter((x) => x.since === 2); assert(late.length === 6); late.forEach((x) => { delete G.fighters[x.id]; G.houses.forEach((h) => { h.roster = h.roster.filter((r) => r !== x.id); }); });
  GL.Save.import(JSON.stringify(G)); late.forEach((x) => assert(GL.G.fighters[x.id] && GL.house(x.house).roster.filter((r) => r === x.id).length === 1, x.id)); delete GL.G.fighters.ino; GL.Save.import(JSON.stringify(GL.G)); assert(!GL.G.fighters.ino, "the dead stay dead");
});
test("for work at arm's length the bow stays at home", () => { for (const k of ["sagittarius", "eques"]) { const f = GL.makeFighter({ cls: k, lvl: 3 }); f.gear = GL.fullKit(k, 1); const h = GL.atHand(f); assert(h !== f && !GL.BOW[GL.BASES[h.gear.weapon.base].mv] && GL.BASES[f.gear.weapon.base].side === h.gear.weapon.base); } const m = GL.makeFighter({ cls: "murmillo", lvl: 3 }); assert(GL.atHand(m) === m); });
test("four alone: everybody is against everybody, and only one is left", () => {
  let won = 0; for (let i = 0; i < 16; i++) { const G = setup(300 + i, GL.CLASS_IDS[i % GL.CLASS_IDS.length]), m = GL.Bouts.make(G.me, { type: "last", city: "capua" }); assert.strictEqual(new Set(m.foes).size, 3); m.who = "me"; G.booked.push(m); const cfg = GL.Bouts.config(m, "ai"); assert.strictEqual(new Set(cfg.fighters.map((f) => f.team)).size, 4); const g = GL.Engine.auto(cfg); assert(g.over); if (g.winner === 0 && !g.byTime) assert.strictEqual(g.list.filter(GL.Engine.alive).length, 1); assert(g.list.slice(1).some((x) => x.stats.taken > 0)); won += g.winner === 0; GL.Bouts.apply(m, GL.Bouts.outcome(g), { verdict: "spare" }); assert(!G.booked.includes(m)); }
  assert(won > 2 && won < 15, "won " + won + " of 16");
});
test("one against several can be won, and lost", () => {
  for (const type of ["odds", "survival"]) { let won = 0; for (let i = 0; i < 16; i++) { const G = setup(500 + i, GL.CLASS_IDS[i % GL.CLASS_IDS.length]); while (G.me.ap > 0) { G.me.attr[GL.R.pick(GL.ATTR_IDS)]++; G.me.ap--; } const m = GL.Bouts.make(G.me, { type, city: "capua" }); m.who = "me"; won += GL.Engine.auto(GL.Bouts.config(m, "ai")).winner === 0; } assert(won > 2, type + ": won " + won + " of 16"); }
});
test("the months at the wall: every event can happen, and be answered in every way", () => {
  const ids = ["tunnel", "tunnel2", "tunnel3", "shadow", "shadow2", "inspect", "chain", "rainday", "price2", "nightguard", "supper2", "sand2", "auctionday", "bareyard", "lower"], back = { tunnel2: "tunnel", tunnel3: "tunnel2", shadow2: "shadow" };
  for (const id of ids) for (let c = 0; c < 3; c++) for (let n = 0; n < 4; n++) { const G = GL.newGame({ seed: 40 + c * 5 + n, cls: "murmillo", origin: "dacia", name: "T" }); G.flags.oath = 1; G.day = 140; G.post = 2; G.fame = 90; G.money = 500; G.freedom.paid = 4000; if (back[id]) G.flags[back[id]] = 60; if (id === "supper2") GL.Story.book({ story: "x", type: "duel", city: "capua", days: 2, purse: 100 }); const e = GL.Events.LIST.find((q) => q.id === id); assert(e.if(G), id + " can happen"); if (!e.c[c]) continue; assert(GL.Events.load([id, "", "", "", ""].join("|"))); const r = GL.Events.choose(c); assert(r.text && !/[{}]|undefined|NaN/.test(r.text + r.out.join()), id + ": " + r.text + r.out.join()); assert(G.freedom.paid <= G.freedom.price && G.freedom.paid >= 0 && Number.isFinite(G.money)); }
});
test("everybody has something to say, whatever they are like", () => {
  const G = setup(17); GL.School.found("capua", "L"); const f = GL.makeFighter({ lvl: 3 }); G.fighters[f.id] = f; G.schools[0].roster.push(f.id); const said = new Set(); for (const k in GL.TRAITS) { f.traits = [k]; G.cd = {}; G.ap = 3; const r = GL.Deeds.talk(f); assert(r.t, k); said.add(r.t); } assert.strictEqual(said.size, Object.keys(GL.TRAITS).length, "two personalities share a line");
});
test("the road out: posts, wagers, one last bout, and then the gate", () => {
  const G = GL.newGame({ seed: 12, cls: "thraex", origin: "dacia", name: "T" }), C = GL.Chains; ["arrive", "oath"].forEach((k) => { G.seen[k] = 1; }); G.flags.oath = 1; assert(C.no(), "a post for nothing");
  GL.addXp(G.me, 4000); G.st.wins = 40; G.seen.post = 1; for (let i = 1; i < 5; i++) { G.cd = {}; G.ap = 3; G.me.cond = 100; assert.strictEqual(C.no(), ""); C.end(C.keeper(i), true); assert.strictEqual(C.post(), i); } assert(C.no()); assert(GL.modsOf(G.me).heal >= 0.2);
  G.wag = { l: ["clean", "swift", "wall"], pay: 200, until: G.day + 5 }; assert.strictEqual(C.pick(0), null); const m = GL.Bouts.make(G.me, { type: "duel", city: "capua" }); m.who = "me"; const S = { f: G.me, m, win: true, feats: [GL.FEATS.find((x) => x.id === "clean")], lines: [], out: { favor: 60, stats: {}, wounds: [], foes: [] } }; GL.emit("bout", S); assert.strictEqual(G.freedom.paid, 200); assert.strictEqual(G.wag, null);
  G.freedom.paid = G.freedom.price; assert(!C.gate(), "the gate opened too early"); assert.strictEqual(GL.Story.ready().id, "lastbout"); playScene("lastbout", []); const f = G.booked.find((x) => x.story === "farewell"); assert(f && !C.gate()); assert.strictEqual(GL.Story.ready(), null, "another scene pushes in front of the last bout"); GL.Story.book({ story: "tour", type: "duel", city: "pompeii", days: 4, purse: 100 }); assert(G.booked.includes(f) && !C.gate(), "the last bout was pushed off the calendar"); assert.strictEqual(GL.Bouts.share(f), 1);
  G.day = f.day; fight(f); assert(C.gate()); assert.strictEqual(GL.Story.ready().id, "freedom"); playScene("freedom", []); assert(GL.free()); assert.strictEqual(C.post(), 0);
});
test("an old save with a full box, or the old price, still gets out", () => {
  const G = GL.newGame({ seed: 14, cls: "secutor", origin: "gaul", name: "T" }); ["arrive", "oath"].forEach((k) => { G.seen[k] = 1; }); G.flags.oath = 1; G.freedom = { price: 6000, paid: 6000 }; delete G.post; assert.strictEqual(GL.Story.ready().id, "lastbout"); playScene("lastbout", []); GL.Bouts.forfeit(G.booked.find((x) => x.story === "farewell")); assert.strictEqual(GL.Story.ready().id, "freedom");
});
test("six in the sand on market day: two sides of three, nobody twice", () => {
  const G = setup(31); G.schools.length || GL.School.found("capua", "L"); G.arenas = ["capua"]; for (const fmt of ["troops", "sea"]) { GL.Empire.ven("capua").fmt = fmt; const x = ["capua", [], 3000]; assert(GL.Shows.isTroop(x)); const t = GL.Shows.troops(x); assert.strictEqual(new Set([...t.a, ...t.b]).size, 6); assert.strictEqual(GL.Shows.troops(x), t); const r = GL.Shows.troopEnd(t); ["crowd", "spare"].forEach((k) => assert(GL.Shows.troopWord(t, r, k).t)); } GL.Empire.ven("capua").fmt = "pairs"; assert(!GL.Shows.isTroop(["capua", [], 3000]));
});
test("chariots: a race always ends, the same seed gives the same race, and nobody buys what they cannot pay", () => {
  const G = setup(21), Rc = GL.Race; Rc.join("blue"); assert.strictEqual(Rc.config().cars.filter((c) => c.human).length, 1); assert.strictEqual(new Set(Rc.config().cars.map((c) => c.lane)).size, 4);
  const cfg = Rc.config(), a = Rc.auto(cfg), b = Rc.auto(cfg); assert.deepStrictEqual(a.cars.map((c) => [c.place, c.s]), b.cars.map((c) => [c.place, c.s])); let wins = 0, wrecks = 0; for (let i = 0; i < 40; i++) { G.day += 7; G.ap = 3; const g = Rc.auto(Rc.config()); assert(g.over && g.t < 200); g.cars.forEach((c) => assert(Number.isFinite(c.s) && c.y >= 0 && c.y <= 3)); const r = Rc.end(g); assert.strictEqual(r.order.length, 4); assert(r.text && !/undefined|NaN/.test(r.text + r.out.join())); assert(r.order.every((x) => x.out || x.t > 0), "somebody never came home"); if (r.place === 0 && !r.wreck) wins++; if (r.wreck) wrecks++; } assert(wins > 2 && wins < 32, "wins " + wins); assert(wrecks < 22, "wrecks " + wrecks);
  /* somebody who never touches the reins still finishes, or wrecks, and the race ends */ const g = Rc.create({ ...cfg, seed: 3 }); let n = 0; while (!g.over && n++ < 20000) { Rc.step(g, 1 / 60, {}); g.ev.length = 0; } assert(g.over); const h = Rc.create({ ...cfg, seed: 4 }); n = 0; while (!h.over && n++ < 20000) { Rc.step(h, 1 / 60, { whip: 1, ram: 1, lane: -1 }); h.ev.length = 0; } assert(h.over);
  G.money = 100; assert(Rc.buy("h")); G.money = 50000; for (let i = 0; i < 3; i++) assert.strictEqual(Rc.buy("h"), null); assert(Rc.buy("h")); for (const c of GL.CITY_IDS) { let d = 0; for (let i = 0; i < 28; i++) { G.day++; if (Rc.next(c) === 0) d++; } assert(d >= 4, c + " has no races"); }
});
test("the cup of three, and a fight between two schools", () => {
  const G = setup(22), C = GL.Trio; if (!G.schools.length) GL.School.found("capua", "L"); G.money = 20000; const s = G.schools[0]; for (let i = 0; i < 4; i++) { const f = GL.makeFighter({ lvl: 6 + i, house: s.id }); G.fighters[f.id] = f; s.roster.push(f.id); }
  const tidy = () => { G.ap = 3; G.cd = {}; C.men(); [G.me, ...GL.crew()].forEach((f) => { f.cond = 95; f.inj = []; }); }; let r = 0; for (let i = 0; i < 6; i++) { tidy(); const ids = C.men().slice(i % 2, 3 + (i % 2)).map((f) => f.id), e = C.enter(ids); assert(e.t, e.no); assert.strictEqual(new Set(e.t.foes.flatMap((f) => f.l)).size, 9); assert(C.no()); while (!e.t.over) C.quick(e.t); r += e.t.r; const x = C.end(e.t); assert(x.text && Number.isFinite(G.money)); } assert(r > 0);
});
test("the other one comes back: every road through the second half", () => {
  const V = GL.Rival, seen = new Set(); for (let run = 0; run < 14; run++) {
    const G = setup(60 + run); if (!G.schools.length) GL.School.found("capua", "L"); G.money = 20000; const s = G.schools[0]; for (let i = 0; i < 4; i++) { const f = GL.makeFighter({ lvl: 6 + i, house: s.id }); if (i > 1) f.status = "free"; G.fighters[f.id] = f; s.roster.push(f.id); } const f = V.born(); G.riv.st = 99; G.riv.t = G.day; if (run % 2) G.flags.rivFriend = 1; assert.strictEqual(V.day(), null, "too early");
    let n = 0; while (n++ < 400 && !(G.riv2 && G.riv2.st === 99)) { G.day++; G.ap = 3; [G.me, ...GL.crew()].forEach((x) => { x.cond = 95; x.inj = []; }); const k = V.day(); if (k) { const id = k.split("|")[0]; seen.add(id); assert(GL.Events.load(k), k); const e = GL.Events.ctx.e; assert(!/[{}]|undefined/.test(GL.Events.text(e.text) + GL.Events.text(e.title))); const q = GL.Events.choose(run % e.c.length); assert(q.text && !/[{}]|undefined|NaN/.test(q.text + q.out.join()), id); } if (V.grudge()) { const e = V.grudgeStart(GL.Trio.men().slice(0, 3).map((x) => x.id)); assert(e.t, e.no); GL.Trio.quick(e.t); assert(V.grudgeEnd(e.t).text.includes(f.name)); } if (V.dawn()) assert(V.dawnEnd(run % 2).t); G.money = Math.max(G.money, 5000); }
    assert.strictEqual(G.riv2.st, 99, "stuck at " + (G.riv2 && G.riv2.st)); assert(!G.houses.some((h) => h.roster.includes(f.id))); assert(G.flags.rivOld);
  } ["r2door", "r2bid", "r2dare", "r2lost", "r2won", "r2debt", "r2last", "r2end"].forEach((k) => assert(seen.has(k), k + " never happens"));
});
test("every event in the game, answered in every way, by a slave, by somebody on the road and by an owner", () => {
  const could = new Set(); for (const kind of ["slave", "road", "own"]) for (const e of GL.Events.LIST) for (let c = 0; c < e.c.length; c++) {
    const G = kind === "slave" ? GL.newGame({ seed: 70 + c, cls: "murmillo", origin: "dacia", name: "T" }) : setup(70 + c); G.flags.oath = 1; if (kind !== "slave") { G.phase = "free"; if (kind === "road") G.schools = []; else { if (!G.schools.length) GL.School.found("capua", "L"); for (let i = 0; i < 5; i++) { const f = GL.makeFighter({ lvl: 4 + i, house: G.schools[0].id }); G.fighters[f.id] = f; G.schools[0].roster.push(f.id); } } } else G.post = 2;
    G.day = 150; G.money = 9000; G.fame = 160; G.rep = 120; G.inf = 40; G.me.cond = 60; G.st.wins = 20; G.race = { col: "red", h: 1, x: 1, n: 5, w: 1, wr: 1, stars: {} }; if (kind !== "slave") { Object.assign(G.flags, { ashrun: 8, ashdog: 1, eruption: 1 }); G.ashDay = -200; } if (kind === "own") { G.heirs = [{ n: "Bato", name: "Bato", gift: "hand", d: 60, look: {} }]; GL.crew().filter((q) => q.id !== "me")[0].dr = 3; } if (/[23]$/.test(e.id)) ["room", "room2", "philo", "tunnel", "tunnel2", "shadow"].forEach((k) => { if (k !== e.id) G.flags[k] = 60; });
    let ok = false; try { ok = e.if(G); } catch (err) { assert.fail(e.id + " (" + kind + "): " + err.message); } if (!ok) continue; const x = { f: e.sub ? e.sub(G) : null }; if (e.sub && !x.f) continue; if (e.o) { x.o = GL.crew().find((q) => q.id !== "me" && q !== x.f); if (!x.o) continue; } const h = e.h ? "neronian" : "", v = e.x ? e.x(G) : ""; could.add(e.id); if (e.c[c].if && !e.c[c].if(G, x.f)) continue;
    assert(GL.Events.load([e.id, x.f ? x.f.id : "", x.o ? x.o.id : "", h, v || ""].join("|")), e.id); const all = GL.Events.text(e.title) + GL.Events.text(e.text) + GL.Events.text(e.c[c].t); let r; try { r = GL.Events.choose(c); } catch (err) { assert.fail(e.id + " answer " + c + " (" + kind + "): " + err.message); } assert(!/[{}]|undefined|NaN/.test(all + r.text + r.out.join()), e.id + " (" + kind + "): " + all + r.text + r.out.join()); assert(Number.isFinite(G.money) && Number.isFinite(G.me.cond) && Number.isFinite(G.fame), e.id);
  } const never = GL.Events.LIST.filter((e) => e.w > 0 && !could.has(e.id)).map((e) => e.id); if (process.argv.includes("-v")) console.log("not reached here:", never.join(" ")); ["room", "room2", "room3", "philo", "philo2", "firstmorn", "oldyard", "walkhome", "poster", "forsale", "letterhome", "crowdname", "wound2", "twooffers", "firstkey", "bread1", "ribbon", "axle", "stud", "ashcups", "ashname", "ashletter", "ashdog", "ashyear", "fence1", "fence2", "fence3", "whipfame", "feedman", "colorwar"].forEach((k) => assert(could.has(k), k + " cannot happen"));
});
test("signature moves: every one is legal, belongs to somebody, and lands in a real bout", () => {
  const ids = GL.FAMOUS.map((f) => f.id); for (const k in GL.SIGNS) { const s = GL.SIGNS[k]; assert(ids.includes(k), k); assert(s.name && s.d && s.tip && s.cd > 5 && s.seq.length); s.seq.forEach((m) => { assert(m.w >= 0.1 && m.a > 0 && m.r > 0, k); if (m.d) assert(m.rcAbs || m.rc, k); }); } ids.forEach((k) => assert(GL.SIGNS[k], "no signature for " + k));
  const G = setup(9); let seen = 0; for (const k of ["ferox", "murranus", "priscus", "verus", "albus", "orcus"]) { const f = GL.F(k); if (!f) continue; const g = GL.Engine.create({ fighters: [{ f: GL.makeFighter({ lvl: f.lvl }), team: 0 }, { f, team: 1 }], seed: 11, intro: 0 }); let n = 0, u = 0; while (!g.over && n++ < 18000) { GL.Engine.step(g, 1 / 60); g.ev.forEach((e) => { if (e.n === "sign") u++; }); g.ev.length = 0; } if (u) seen++; } assert(seen >= 3, "signatures used by " + seen);
  const rv = GL.Rival.born(); assert(!GL.signOf(rv), "a rival has no move before the first meeting"); G.riv.l = 1; assert(GL.signOf(rv).seq.length); GL.RIVAL_SIGNS.forEach((x) => x.seq.forEach((q) => assert(q.w > 0.1 && q.a > 0 && (q.rc || q.rcAbs), x.name)));
  G.me.sig = "verus"; assert.strictEqual(GL.specialOf(G.me).name, "The Answer"); G.me.sig = "nobody"; assert.strictEqual(GL.specialOf(G.me).name, GL.CLASSES.murmillo.special.name);
});
test("bridge, first blood and troops: they end, they pay, and the first two never cost a life", () => {
  const G = setup(21); let wet = 0, tot = 0; for (const type of ["bridge", "blood", "melee"]) for (let i = 0; i < 12; i++) { G.me.cond = 100; G.me.inj = []; const m = GL.Bouts.make(G.me, { type, city: "capua" }); m.who = "me"; const g = GL.Engine.auto({ ...GL.Bouts.config(m, "ai") }); assert(g.over, type + " never ended"); if (type === "bridge") { tot++; if (g.list.some((c) => c.out)) wet++; g.list.forEach((c) => assert(c.out || (c.x > g.ring[0] - 5 && c.x < g.ring[1] + 5))); } if (type === "melee") assert.strictEqual(g.list.length, 6); const foe = m.foes[0], inj = G.me.inj.length, S = GL.Bouts.apply(m, GL.Bouts.outcome(g), { verdict: "spare" }); assert(Number.isFinite(S.money) && Number.isFinite(S.fame)); if (type !== "melee") { assert.strictEqual(G.me.inj.length, inj, type + " wounded somebody"); assert(!S.dead && !S.died); } void foe; GL.Bouts.finish(m); } assert(wet > 0 && wet < tot * 0.95, "ring-outs " + wet + " of " + tot);
});
test("famous pairs: six of them, they answer each other, both can be learned from, and they come in order", () => {
  const G = setup(41); G.me.lvl = 14; GL.addXp(G.me, 30000); GL.autoSkill(G.me); assert.strictEqual(GL.DUOS.length, 6); GL.DUOS.forEach((d) => d.who.forEach((k) => assert(GL.SIGNS[k] && GL.F(k), k)));
  let cues = 0; GL.DUOS.forEach((d, i) => { G.me.cond = 100; G.me.inj = []; const m = GL.Bouts.make(G.me, { type: "duo", duo: d.id, city: "capua" }); GL.Bouts.accept(m, "me", "achillia"); const cfg = GL.Bouts.config(m, "ai"); assert.strictEqual(cfg.fighters.length, 4); const g = GL.Engine.create({ ...cfg, intro: 0, seed: 7 + i }); let n = 0; while (!g.over && n++ < 18000) { GL.Engine.step(g, 1 / 60); cues += g.ev.filter((e) => e.n === "cue").length; g.ev.length = 0; } assert(g.over); const o = GL.Bouts.outcome(g); if (i === 0) { o.win = true; const S = GL.Bouts.apply(m, o, { verdict: "spare" }); assert(G.sigs.includes("murranus") && G.sigs.includes("albus")); assert.deepStrictEqual(G.duos, ["ditch"]); assert(S.lines.some((l) => /1 of 6/.test(l))); } G.booked = []; }); assert(cues > 0, "they never answered each other");
  let seen = null; for (let i = 0; i < 80 && !seen; i++) { G.offers = []; ["celadus", "triton"].forEach((k) => { GL.F(k).inj = []; GL.F(k).cond = 100; }); GL.World.refreshOffers(); seen = G.offers.find((m) => m.type === "duo"); } assert(seen && seen.duo === "sigh", "the next pair is not offered");
});
test("bonuses: skill is paid for, never for practice, and beating the famous teaches their move", () => {
  const G = setup(33), m = GL.Bouts.make(G.me, { type: "duel", city: "capua" }); m.who = "me"; m.foes = ["priscus"]; const o = (x) => ({ win: true, hp: 0.95, low: 0.95, favor: 60, time: 40, stats: { hits: 9, thrown: 12, parry: 5, block: 2, dodge: 0, crit: 0, dealt: 100, taken: 3, big: 20, specials: 0 }, wounds: [], used: 2, wishes: 0, foes: [], allies: [], hab: {}, ...x }); const S = GL.Bouts.apply(m, o(), { verdict: "spare" }); assert.deepStrictEqual(S.feats.map((f) => f.id), ["clean", "wall"]); assert(S.bonus > 0); assert.deepStrictEqual(G.sigs, ["priscus"]); assert.strictEqual(G.st.feat.wall, 1);
  const L = GL.Bouts.apply(m, o({ win: false }), {}); assert(!L.feats); G.phase = "slave"; G.money = 9000; G.freedom.paid = 0; G.freedom.price = 6000; const fame = G.fame; GL.Deeds.payFreedom(3100); assert(G.flags.road0 && G.flags.road1 && !G.flags.road2 && G.fame === fame + 4); GL.Deeds.payFreedom(100); assert.strictEqual(G.fame, fame + 4);
});
test("data refers to things that exist", () => {
  for (const c in GL.CLASSES) { const C = GL.CLASSES[c]; [...C.weapons, ...C.off, ...C.heads, ...C.arms, ...C.legs].forEach((b) => assert(GL.BASES[b], c + " " + b)); assert(GL.Engine.SPECIAL[C.special.id]); assert(GL.MASTERY[c]); }
  for (const u in GL.UNIQUE) assert(GL.BASES[GL.UNIQUE[u].base]);
  GL.FAMOUS.forEach((f) => { assert(GL.CLASSES[f.cls] && GL.ORIGINS[f.or] && GL.HOUSES.some((h) => h.id === f.house)); f.tr.forEach((t) => assert(GL.TRAITS[t], t)); });
  [...GL.BEATS, ...GL.SIDEBEATS].forEach((b) => assert(GL.SCENES[b.id], "scene " + b.id));
  for (const id in GL.SCENES) { const L = GL.SCENES[id].s, at = new Set(L.map((x) => x.at)); L.forEach((x) => { [x.go, x.win, x.lose, ...(x.c || []).map((c) => c.go)].forEach((g) => assert(!g || g === "end" || at.has(g), id + " -> " + g)); }); }
  for (const q in GL.QUESTS) assert(GL.NPCS[GL.QUESTS[q].who], q);
});
test("classes are balanced within reason", () => {
  GL.newGame({ seed: 5 }); const N = 24;
  for (const L of [3, 14]) for (const a of GL.CLASS_IDS) { let w = 0, k = 0; for (const b of GL.CLASS_IDS) if (a !== b) for (let i = 0; i < N; i++) { const g = GL.Engine.auto({ fighters: [{ f: GL.makeFighter({ lvl: L, cls: a }), team: 0 }, { f: GL.makeFighter({ lvl: L, cls: b }), team: 1 }], seed: i * 13 + L }); w += g.winner === 0; k++; } const p = w / k; if (process.argv.includes("-v")) console.log("  ", L, a, p.toFixed(2)); assert(p > 0.27 && p < 0.73, a + " wins " + p); }
});
test("the odds shown match what happens", () => {
  let hi = 0, hn = 0, lo = 0, ln = 0;
  for (let i = 0; i < 260; i++) { const L = GL.R.i(1, 18), a = GL.makeFighter({ lvl: L }), b = GL.makeFighter({ lvl: Math.max(1, L + GL.R.i(-4, 4)) }), p = GL.odds(a, b), g = GL.Engine.auto({ fighters: [{ f: a, team: 0 }, { f: b, team: 1 }], seed: i }); if (p > 0.6) { hi += g.winner === 0; hn++; } else if (p < 0.4) { lo += g.winner === 0; ln++; } }
  if (process.argv.includes("-v")) console.log("   favoured win", (hi / hn).toFixed(2), "outsiders win", (lo / ln).toFixed(2));
  assert(hi / hn > 0.6 && lo / ln < 0.4);
});
test("a day's activities, money and gear", () => {
  const D = GL.Deeds, G = GL.newGame({ seed: 21, cls: "murmillo", name: "T" });
  assert(D.borrow(500), "slaves cannot borrow"); assert(D.buyLudus("capua", "X", {}), "slaves cannot buy a school");
  G.money = 700; assert.strictEqual(D.payFreedom(500), null); assert.strictEqual(G.freedom.paid, 500); assert.strictEqual(G.money, 200); assert.strictEqual(D.payFreedom(9999), null); assert.strictEqual(G.money, 0);
  G.phase = "free"; G.money = 90000; G.rep = 400; G.inf = 500; G.ap = 3; Object.keys(G.fac).forEach((k) => { G.fac[k] = 90; });
  assert.strictEqual(D.borrow(1000), null); assert.strictEqual(G.loan.left, 1200); assert(D.borrow(1000), "one loan at a time"); assert.strictEqual(D.repay(), null); assert.strictEqual(G.loan, null); assert.strictEqual(G.money, 89800);
  const it = GL.World.shop().items[0], n = G.inv.length, m = G.money, c = D.buyPrice(it); assert.strictEqual(D.buy(it.id), null); assert.strictEqual(G.inv.length, n + 1); assert.strictEqual(G.money, m - c); assert(D.buy(it.id), "sold once only");
  assert.strictEqual(D.sell(it.id), null); assert.strictEqual(G.inv.length, n); assert(G.money < m, "selling back loses money");
  const w = G.me.gear.weapon, q = w.q; if (!w.u && q < 3) { assert.strictEqual(D.forge(w), null); assert.strictEqual(w.q, q + 1); }
  assert(D.unequip(G.me, "weapon"), "never empty-handed"); assert.strictEqual(D.unequip(G.me, "arm"), null); const h = G.inv[G.inv.length - 1]; assert.strictEqual(D.equip(G.me, h.id), null); assert.strictEqual(G.me.gear.arm.id, h.id);
  assert.strictEqual(D.ship(0), null); assert(D.ship(1), "one cargo at a time"); for (let i = 0; i < 9; i++) GL.World.day(); assert(!G.cargo, "the ship comes home");
  assert.strictEqual(D.buyLudus("capua", "Test", { col: "#123456", col2: "#ffffff", beast: "claws" }), null); assert.strictEqual(G.schools.length, 1); assert(D.buyLudus("capua", "Again", {}), "one gate a city");
  G.money = 90000; G.inf = 500; assert.strictEqual(D.buyArena("capua"), null); assert(G.arenas.includes("capua")); assert(D.buyArena("rome"), "not for sale");
  for (const k in GL.FAVOURS) { G.inf = 500; Object.keys(G.fac).forEach((f) => { G.fac[f] = 90; }); if (!D.favNo(k)) { const r = D.favour(k); assert(r && !r.no, k); assert(G.inf < 500, k + " costs influence"); } }
  for (const k in D.LIST) { G.ap = 3; G.money = 90000; G.place = D.LIST[k].p; const r = D.run(k); assert(r.t || r.no, k); }
});
test("every match type runs and pays", () => {
  const G = GL.newGame({ seed: 9, cls: "thraex" }); G.me.lvl = 9; GL.ATTR_IDS.forEach((k) => { G.me.attr[k] = 26; }); G.phase = "free"; G.rep = 500;
  for (const t in GL.Bouts.TYPES) for (let i = 0; i < 3; i++) { const m = GL.Bouts.make(G.me, { type: t, city: "capua" }); if (t === "pairs") m.ally = "achillia"; GL.Bouts.accept(m, "me", m.ally); const o = GL.Bouts.quick(m, t === "tourney" ? { foes: [GL.F(m.foes[0])] } : {}); assert(o.time > 2, t); const S = GL.Bouts.apply(m, o, { verdict: "spare" }); assert(Number.isFinite(S.money) && S.xp > 0, t); G.me.inj = []; G.me.cond = 100; }
});
test("a league season, from the fee to the final table", () => {
  let G = GL.newGame({ seed: 31, cls: "murmillo" }); const L = GL.League; assert(L.join(), "no school, no league"); G.phase = "free"; G.flags.oath = 1; G.money = 90000; G.rep = 200; GL.School.found("capua", "T"); GL.School.market("capua").people.slice(0, 4).forEach((id) => GL.School.recruit(id)); assert(GL.crew().length >= 3);
  const m0 = G.money; assert.strictEqual(L.join(), null); assert(G.money < m0); assert(L.join(), "one season at a time"); const met = new Set();
  for (let r = 0; r < 5; r++) {
    for (let i = 0; i < 20 && !L.due(); i++) G.day++; assert(L.due()); met.add(L.foe()); [G.me, ...GL.crew()].forEach((f) => { f.cond = 100; f.inj = []; }); const foes = L.their(), pick = L.fit().slice(0, r === 2 ? 2 : 3).map((f) => f.id); assert.strictEqual(foes.length, 3); assert.deepStrictEqual(L.their().map((f) => f.id), foes.map((f) => f.id), "the other side does not change its mind"); L.send(pick);
    if (r === 1) { GL.slot = 2; assert(GL.Save.write(2)); assert(GL.Save.load(2)); G = GL.G; assert.strictEqual(L.left().length, 3, "a league day survives a save"); }
    let m; while ((m = L.left()[0])) GL.Bouts.apply(m, GL.Bouts.quick(m), {}); const S = L.settle(); assert(S.w >= 0 && S.w <= 3); if (r === 2) assert(S.w <= 2); assert.strictEqual(!!S.end, r === 4);
  }
  assert.strictEqual(met.size, 5, "everybody once"); const T = L.table(); assert.strictEqual(T.length, 6); T.forEach((x) => assert.strictEqual(x.w + x.l, 5)); assert.strictEqual(T.reduce((n, x) => n + x.b, 0), 45); assert(GL.crew().length >= 3, "nobody dies in the league"); assert(!L.due());
});
test("a rival's whole story, by every road", () => {
  const seen = new Set(), all = ["rivmeet", "rivlost", "rivwon", "rivcold", "rivwarm", "rivlast", "rivfriend", "rivend", "rivkin"];
  /* sixty lives, and a few more if the rarest turn (killing the rival, one life in thirty) has not come up by then */
  for (let seed = 1; seed < 60 || (seed < 300 && !all.every((k) => seen.has(k))); seed++) {
    const G = GL.newGame({ seed, cls: "thraex" }), V = GL.Rival; G.flags.oath = 1; G.phase = "free"; G.me.w = 2; G.me.lvl = 6; G.money = 9000; let guard = 0;
    while (guard++ < 400 && !(G.riv && (G.riv.st === 99 || G.riv.n > 2))) {
      G.day++; const k = V.day(); if (k) { const c = GL.Events.load(k); assert(c, k); seen.add(c.e.id); assert(!/[{}]/.test(GL.Events.text(c.e.text)), c.e.id); const l = c.e.c.map((x, i) => i).filter((i) => !c.e.c[i].if || c.e.c[i].if(G, c.f)), r = GL.Events.choose(l[(seed + guard) % l.length]); assert(r.text && !/[{}]/.test(r.text), c.e.id); }
      const m = G.offers.find((x) => x.riv); if (m) { G.me.cond = 100; G.me.inj = []; GL.Bouts.accept(m, "me"); GL.Bouts.apply(m, GL.Bouts.quick(m), { verdict: seed % 5 ? "spare" : "kill" }); }
    }
    assert(guard < 400, "stuck at stage " + JSON.stringify(G.riv));
  }
  all.forEach((k) => assert(seen.has(k), k + " never happens"));
});
test("ranks, quarrels, feasts, yard games, towns and hidden places", () => {
  const G = GL.newGame({ seed: 8, cls: "secutor" }), H = GL.Hall; G.phase = "free"; G.money = 90000; G.flags.oath = 1; const s = GL.School.found("capua", "T"); s.fac.cells = 3; GL.School.market("capua").people.slice(0, 7).forEach((id) => GL.School.recruit(id)); const c = GL.crew(); assert(c.length >= 5);
  const lift = H.lift(s); assert(H.appoint(c[0]).out); assert(H.lift(s) > lift); assert(H.appoint(c[1]).no, "not twice in a week"); c[0].lvl = c[1].lvl + 4; assert(H.teachers(c[1]).includes(c[0])); H.teach(c[1], c[0]); assert(H.lesson(s, c[1]) > 1.2); c[1].lvl += 9; assert.strictEqual(H.lesson(s, c[1]), 1);
  for (const how of ["talk", "fight", "punish"]) { GL.bond(c[2], c[3], -200); G.ap = 3; const q = H.feud(s); assert(q); const r = H.mend(q[0], q[1], how); assert(r.t && r.out.length); assert(how === "fight" || (c[2].bonds[c[3].id] || 0) > -100, how); }
  G.ap = 3; assert(H.feast().out); assert(H.feast().no); G.ap = 3; const g = H.games(c[0].id); assert(g.w && g.rounds[g.rounds.length - 1].length === 1); assert(H.games(c[0].id).no);
  const T = new Set(); for (let i = 0; i < 900; i++) { G.day++; T.add(GL.Town.now()); } assert.strictEqual(T.size, 6, "every kind of town day comes round");
  for (const city of GL.CITY_IDS) { G.city = city; let n = 0; while (!(G.secrets || {})[city] && n++ < 40) { G.day += 2; G.ap = 3; G.place = "street"; const r = GL.Deeds.run("explore"); assert(r.t, city); } assert(G.secrets[city], city); } assert(GL.ACH.findall[2](G));
});
}
/* Careers are independent, so each runs in its own process; the short checks run in this one. */
test("learned styles count towards goals, and the day still ends", () => {
  const G = GL.newGame({ seed: 8 }); GL.G = G; G.flags.met = G.flags.oath = 1; GL.Deeds.arts();
  for (const n of [1, 5, 10]) { GL.ART_IDS.slice(0, n).forEach((k) => { G.me.arts[k] = 1; }); GL.World.day(); assert.strictEqual(!!G.ach.art5, n >= 5); assert.strictEqual(!!G.ach.art10, n >= 10); }
  if (GL.QUESTS.styles) assert(GL.QUESTS.styles.done(G));
  for (const a of Object.values(GL.ACH)) if (typeof a[2] === "function") a[2](G);
});

const boss = (seed, o = {}) => { const G = setup(seed); G.money = 60000; G.rep = 300; G.fame = 400; G.inf = 200; GL.School.found("capua", "L"); G.schools[0].fac.cells = 3; G.city = "capua"; for (let i = 0; i < (o.n || 5); i++) { const f = GL.makeFighter({ lvl: 6, status: i % 2 ? "auct" : "slave" }); G.fighters[f.id] = f; f.forHire = 1; f.house = null; assert.strictEqual(GL.School.recruit(f.id), null); } return G; };
test("auctions: the hall ends, rivals pay what they bid, a limit is kept, and nobody is sold twice", () => {
  const G = boss(4), M = GL.Market; M.schedule(1); G.auc.city = G.city; G.day = G.auc.day; const A = G.auc, cash = G.money; let mine = 0;
  A.lots.forEach((l, i) => { const L = M.open(i), before = Object.fromEntries(G.houses.map((h) => [h.id, h.money])); let g = 0; while (!L.done && g++ < 500) { if (i === 0 && L.who !== "me" && M.next(L) <= G.money) assert.strictEqual(M.mine(L, M.next(L)) || null, null); M.tick(L); } assert(L.done); if (L.who === "me") { mine += L.price; assert(GL.isMine(L.f.id)); } else if (L.who) assert(GL.house(L.who).money <= before[L.who] && L.price >= l.min, "the winner pays"); });
  assert(mine > 0 && cash - G.money >= mine, "you pay what you bid"); const owners = [...G.schools, ...G.houses].flatMap((s) => s.roster); assert.strictEqual(new Set(owners).size, owners.length, "one owner each"); assert(G.deals.length > 0);
  M.schedule(1); G.day = G.auc.day; const w = M.worth(GL.F(G.auc.lots[0].id)); const low = G.auc.lots[0].min; if (!M.limit(0, low)) { const L = M.quiet(0); assert(L.who !== "me" || L.price <= low, "never above the limit"); } assert(w > 0);
});
test("haggling and transfers: patience runs out, a fair offer is taken, and prices move", () => {
  const G = boss(9), M = GL.Market; G.stage = 4; const h = G.houses.find((x) => x.roster.map(GL.F).some((q) => q && !M.canAsk(q))), f = h.roster.map(GL.F).find((q) => q && !M.canAsk(q)); let d = M.haggle(f), r, g = 0; while (g++ < 12) { r = M.bidFor(f, Math.round(d.ask * 0.3)); if (r.gone || r.no) break; } assert(g < 12, "insults end the talk");
  const f2 = h.roster.map(GL.F).find((q) => q && q !== f && !M.canAsk(q)); if (f2) { d = M.haggle(f2); assert(M.bidFor(f2, d.ask).ok, "the asking price is enough"); }
  const me = GL.crew().find((x) => x.status === "slave"); assert.strictEqual(M.list(me, 300) || null, null); for (let i = 0; i < 40 && !(G.bidsIn || []).length; i++) { G.day++; M.day([]); } assert(G.bidsIn.length, "a cheap fighter gets an offer"); const m0 = G.money, b = G.bidsIn[0]; assert(!M.answer(b, "yes").no); assert.strictEqual(G.money, m0 + b.n); assert(!GL.isMine(me.id));
  const k = GL.CLASS_IDS[0], x = M.ix(k); M.push(k, 0.3); assert(M.ix(k) > x); for (let i = 0; i < 40; i++) M.drift(); assert(GL.CLASS_IDS.every((c) => M.ix(c) > 0.5 && M.ix(c) < 1.8), "prices stay sane");
});
test("contracts and courses: they cost, they take time, they change the fight, and they run out", () => {
  const G = boss(12), E = GL.Empire, f = GL.crew().find((x) => x.status !== "slave"), a = JSON.stringify(GL.combatStats(f)); assert(f.con && f.con.until > G.day);
  for (const k of Object.keys(GL.COURSES)) { const q = GL.makeFighter({ lvl: 8 }), s = JSON.stringify(GL.combatStats(q)); q.crs = { [k]: 3 }; if (k !== "crowd") assert.notStrictEqual(JSON.stringify(GL.combatStats(q)), s, k + " does something"); }
  assert.strictEqual(E.course(f, "power") || null, null); f.reg = "tec"; f.inj = []; let d = 0; while (f.cur && d++ < 90) { f.morale = 70; f.inj = []; E.study(G.schools[0], f); } assert(d > 4 && d < 60 && f.crs.power === 1, "a first course takes days, not years: " + d); assert.notStrictEqual(JSON.stringify(GL.combatStats(f)), a);
  f.loyalty = 60; const u = f.con.until; assert.strictEqual(E.renew(f, 0) || null, null); assert(f.con.until > u); f.con.until = G.day - 1; f.loyalty = 0; for (let i = 0; i < 20 && GL.isMine(f.id); i++) { G.day++; E.people([]); } assert(!GL.isMine(f.id) || f.con.until >= G.day, "a contract that ended is renewed or over");
});
test("arenas: every upgrade helps, tickets matter, and a tournament has eight in and one out", () => {
  const G = boss(15), E = GL.Empire; G.stage = 7; G.arenas.push("capua"); const v = E.ven("capua"); v.rep = 30; const base = E.plan("capua"); for (const k of Object.keys(GL.VEN)) { const o = v[k]; v[k] = 4; const p = E.plan("capua"); assert(p.seats > base.seats || p.crowd > base.crowd || p.box > base.box || p.gate > base.gate || p.wine > base.wine, k + " is worth building"); v[k] = o; }
  const crowds = [0, 1, 2, 3].map((t) => { v.tix = t; return E.plan("capua").pull; }); assert(crowds[0] > crowds[3], "dear seats keep people away"); v.tix = 2; const m = G.money; E.night("capua"); assert(G.money !== m && v.log.length === 1);
  const own = GL.crew().filter(GL.fit).slice(0, 2).map((f) => f.id); assert.strictEqual(E.cup("capua", 0, own) || null, null); G.day = G.cup.day; const r = E.cupRun(); assert.deepStrictEqual(r.rounds.map((l) => l.length), [8, 4, 2, 1]); assert(own.every((id) => r.rounds[0].includes(id)) && !G.cup);
});
test("your own games draw more people in an arena you have improved", () => {
  const G = boss(16), m = { pairs: 4, stars: 1, beasts: 1, show: 1, notice: 1, entry: 1 }, p = GL.School.munPlan("capua", m); assert(p.crowd > 0 && p.take > 0); G.arenas.push("capua"); Object.assign(GL.Empire.ven("capua"), { seat: 3, rep: 80 }); const q = GL.School.munPlan("capua", m); assert(q.seats > p.seats && q.crowd > p.crowd);
});
test("a tournament can be watched bout by bout, and gifts stay where they are given", () => {
  const G = boss(17), E = GL.Empire; G.stage = 7; G.arenas.push("capua"); assert.strictEqual(E.cup("capua", 0, [GL.crew()[0].id]) || null, null); const t = E.cupDraw(), a = t.rounds[0][0], b = t.rounds[0][3]; assert(G.cup, "still open while it is being watched"); assert.strictEqual(E.cupBout(t, 0, true).id, a); assert.strictEqual(E.cupBout(t, 1, false).id, b); E.cupBout(t, 2); E.cupBout(t, 3); assert.deepStrictEqual(t.rounds[1].slice(0, 2), [a, b]); E.cupBout(t, 0); E.cupBout(t, 1); const w = E.cupBout(t, 0); assert.strictEqual(E.cupEnd(t).w, w); assert(!G.cup);
  G.money = 1e6; const p = E.plan("capua").pull; for (const k in GL.GIFTS) { const m = G.money, n = E.giftCost("capua", k); assert(!E.gift("capua", k).no); assert.strictEqual(m - G.money, n); assert(E.gift("capua", k).no, "only once"); } assert(E.plan("capua").pull > p); assert(G.ach.patron && G.ach.giant); JSON.parse(JSON.stringify(G));
});
test("rival rings take a share of the crowd, answer to what you do, and can be bought", () => {
  const G = boss(61), E = GL.Empire, S = GL.Shows; G.stage = 7; G.arenas.push("capua"); G.money = 1e6; G.inf = 100; const v = E.ven("capua"), h = "neronian", r = S.rings()[h]; r.rep = 70; v.rep = 20; const p0 = S.press("capua"); assert.strictEqual(p0.h, h); assert(p0.k > 0.03 && p0.k <= 0.14);
  const pull = E.plan("capua").pull; assert(!S.do("act", h, "capua").no); assert(S.press("capua").k < p0.k); assert(S.do("act", h, "capua").no, "not twice"); r.weak = 0; assert(!S.do("crier", h, "capua").no); assert(r.rep < 70); assert(!S.do("truce", h, "capua").no); assert(S.press("capua").h !== h); r.truce = 0;
  assert(S.no("buy", h)); r.rep = 10; const m = G.money; assert(!S.do("buy", h, "capua").no); assert(G.money < m && !S.open(h) && G.arenas.length === 1); S.rings().suranus.rep = 10; assert(!S.do("buy", "suranus", "capua").no); assert(G.arenas.includes("pompeii") && G.ach.ring); assert(E.plan("capua").pull >= pull);
  S.hire("capua", "medic"); assert(S.wage("capua") > 0 && E.plan("capua").up > 0); S.hire("capua", "medic"); assert.strictEqual(S.wage("capua"), 0); for (let i = 0; i < 60; i++) { G.day += 8; S.week(); } Object.values(S.rings()).forEach((x) => assert(x.rep >= 0 && x.rep <= 100)); for (const k in GL.FORMATS) { assert.strictEqual(E.set("capua", "fmt", k) || null, null); assert(Number.isFinite(E.plan("capua").net), k); }
});
test("best of three: the score adds up, the stake moves, and a missing fighter costs the bout", () => {
  const G = boss(62), S = GL.Shows; G.stage = 7; G.arenas.push("capua"); G.money = 50000; while (GL.crew().length < 4) { const f = GL.makeFighter({ lvl: 5 }), s = GL.school(); f.house = s.id; f.status = "auct"; G.fighters[f.id] = f; s.roster.push(f.id); } GL.crew().forEach((f) => { f.inj = []; f.cond = 95; });
  for (const res of [[true, true], [false, true, false]]) { const m = G.money, n = S.stake("suranus"); delete (G.cd || {}).threesuranus; assert.strictEqual(S.three("suranus", "capua", GL.crew().slice(0, 3).map((f) => f.id)), null); assert.strictEqual(G.money, m - n); G.day = G.tri.day; const t = S.triDraw(); assert.strictEqual(new Set(t.b).size, 3); res.forEach((w) => { assert(!S.over(t)); S.triBout(t, w); }); assert(S.over(t)); const e = S.triEnd(t); assert.strictEqual(e.won, res[0]); assert(!G.tri); assert.strictEqual(G.money, res[0] ? m + n : m - n); GL.crew().forEach((f) => { f.inj = []; f.cond = 95; }); GL.house("suranus").roster.forEach((id) => { GL.F(id).inj = []; }); }
  delete G.cd.threesuranus; S.three("suranus", "capua", GL.crew().slice(0, 3).map((f) => f.id)); GL.crew().forEach((f) => { f.inj = [{ part: "arm", sev: 3, days: 40, name: "Cracked wrist" }]; }); const t = S.triDraw(); assert(t.a.every((x) => !x)); S.triBout(t); S.triBout(t); assert(S.over(t) && !S.triEnd(t).won);
});
test("market day from the box, and the honors at the end of the year", () => {
  const G = boss(63), E = GL.Empire, S = GL.Shows; G.stage = 7; G.arenas.push("capua"); G.money = 20000; const v = E.ven("capua"); v.see = v.own = 1; G.day = 15; const stops = GL.World.day(), x = stops.find((q) => q[0] === "show"); assert(x, "the chair is ready"); const t = S.card(x[1]); assert.strictEqual(t.L.length, 3); assert.strictEqual(new Set(t.L.flat()).size, 6); t.L.forEach((l, i) => { S.bout(t, i, i !== 1); assert.strictEqual(t.won[i], l[i === 1 ? 1 : 0]); const r = S.word(t, i, ["purse", "crowd", "spare"][i]); assert(r.t && r.out.length); });
  G.day = GL.U.dayOf(79, 11, 31); const y = GL.World.day().find((q) => q[0] === "year"); assert(y && y[1].y === 79 && y[1].fn && y[1].s[0] && y[1].r[0]); assert(Object.values(y[1].d).every(Number.isFinite)); assert.strictEqual(G.years.length, 1); JSON.parse(JSON.stringify(G)); assert(S.look("capua") && !S.look("rome"));
});
test("the wooden sword: who may have it, what it costs, and who stays to teach", () => {
  for (const how of ["stay", "home"]) { const G = boss(64), S = GL.Shows, f = GL.crew()[0], s = GL.school(); G.money = 9000; f.w = 2; f.age = 22; f.status = "auct"; assert(S.retire(f, how).no); f.w = 12; G.booked = []; G.titles.capua = f.id; const m = G.money, n = s.staff.length, r = S.retire(f, how); assert(!r.no && r.out.length && !GL.F(f.id) && !s.roster.includes(f.id)); assert.strictEqual(s.staff.length, how === "stay" ? n + 1 : n); assert.strictEqual(G.money, how === "stay" ? m : m - S.pension({ ...f })); assert(G.hall[0].titles.length === 1 && G.ach.rudis); for (let i = 0; i < 20; i++) GL.World.day(); assert(G.titles.capua !== f.id); JSON.parse(JSON.stringify(G)); }
});
test("a guild that asks for a show pays when it has seen it twice", () => {
  const G = boss(65), E = GL.Empire, S = GL.Shows; G.stage = 7; G.arenas.push("capua"); G.ask = { c: "capua", fmt: "hunt", left: 2, who: 0, until: G.day + 30, pay: 500 }; E.set("capua", "fmt", "pairs"); E.night("capua"); assert.strictEqual(G.ask.left, 2); E.set("capua", "fmt", "hunt"); E.night("capua"); assert.strictEqual(S.want().left, 1); E.night("capua"); assert(!G.ask && G.st.asks === 1); G.ask = null; for (let i = 0; i < 40 && !G.ask; i++) { G.day += 8; E.week([]); } assert(G.ask && GL.FORMATS[G.ask.fmt] && G.ask.pay > 0);
});
test("small days: every early event reads well, can be answered in every way, and the long ones come back", () => {
  const ids = ["crow", "crow2", "crow3", "letters", "letters2", "letters3", "ratrace", "nightmare", "cook", "paint", "newboy", "lodger", "loosenail", "sculptor", "storm", "oldscar", "bed", "landlady", "bodyguard", "extra", "roadkids", "oldmate", "falseyou", "shoes", "pilgrim"], back = { crow2: "crow", crow3: "crow2", letters2: "letters", letters3: "letters2" };
  for (const id of ids) for (let c = 0; c < 3; c++) { const G = GL.newGame({ seed: 70 + c, cls: "thraex" }); GL.G = G; const e = GL.Events.LIST.find((q) => q.id === id); G.flags.oath = 1; G.day = 60; G.money = 500; G.fame = 90; G.me.w = 5; G.phase = ids.indexOf(id) > 15 ? "free" : "slave"; if (back[id]) { assert(!e.if(G), id + " waits"); G.flags[back[id]] = 10; } assert(e.if(G), id + " can happen"); if (!e.c[c]) continue; assert(!e.who || GL.NPCS[e.who] || GL.FAMOUS.some((f) => f.id === e.who), id + " " + e.who); const x = GL.Events.load(id + "||||"); assert(x); const r = GL.Events.choose(c); assert(r.text && !/undefined|[{}]/.test(r.text + e.text), id); assert(G.money >= 0); if (id in back || id === "crow" && c === 0) assert(id === "letters3" || !e.if(G), id + " happens once"); JSON.stringify(G); }
  const names = GL.Events.LIST.map((e) => e.id); assert.deepStrictEqual(names.filter((x, i) => names.indexOf(x) !== i), [], "two events with one name");
  const G = GL.newGame({ seed: 71 }); GL.G = G; G.flags.oath = 1; G.day = 25; assert(GL.Events.LIST.filter((e) => e.if(G)).length >= 16, "enough to fill the first months"); G.phase = "free"; assert(GL.Events.LIST.filter((e) => e.if(G)).length >= 11);
});
test("a famous fighter who does not sell at auction goes home to the school that sent them", () => {
  const G = boss(81), M = GL.Market, h = G.houses[1], f = GL.F(h.roster.find((x) => x !== "orcus")); f.star = 1; G.auc = { day: G.day, city: G.city, n: 1, lots: [{ id: f.id, from: h.id, min: 100 }] }; const L = M.open(0); L.who = null; M.hammer(L); assert(GL.F(f.id) && h.roster.includes(f.id));
});
test("the bookmakers: prices follow the street, bets are paid, and a careless gambler loses slowly", () => {
  const G = boss(18), E = GL.Empire; G.stage = 3; let n = 0, back = 0; for (let d = 0; d < 260; d++) { G.day++; if (d % 3 === 0) E.card(); E.bets().card.slice().forEach((b) => { if (b.day > G.day || !GL.F(b.a) || !GL.F(b.b)) return; assert(E.odd(b, "a") >= 1.05 && 1 / E.odd(b, "a") + 1 / E.odd(b, "b") > 1, "the house has an edge"); G.money = 1000; const side = GL.R.pick(["a", "b"]); if (E.wager(b.id, side, 10)) return; const r = E.settle(b); n++; back += r.n; }); } assert(n > 60, "enough bouts to bet on: " + n); assert(back / (n * 10) > 0.6 && back / (n * 10) < 1.2, "return " + (back / (n * 10)).toFixed(2));
});
test("stages, dares and the books: the climb is in order, stakes change hands, and every coin is written down", () => {
  const G = boss(21), E = GL.Empire, stops = []; E.climb(stops); assert(G.stage >= 1 && G.stage <= 7); const s = G.stage; E.climb([]); assert(G.stage >= s, "never back"); const sum = () => Object.values(E.books().tot).reduce((q, x) => q + x[0] - x[1], 0), a = sum(), m = G.money; GL.pay(-120, "x", "gear"); GL.pay(500, "y", "arena"); assert.strictEqual(sum() - a, G.money - m);
  G.stage = 5; const h = G.houses.find((x) => !E.dareNo(x.id)).id, f = GL.crew().find(GL.fit); assert.strictEqual(E.dare(h, f.id) || null, null); const b = G.booked.find((q) => q.who === f.id); assert(b); fight(b); assert(f.rec.length === 1 && G.duel[h]);
});
test("the business years: every event can be answered in every way, and every wish and stage makes sense", () => {
  const ids = ["birthday", "tipster", "fixer", "craze", "edict", "bread2", "oilsand", "feast", "lamps", "prank", "topbill", "owl", "oldmaster", "agent", "sweepers", "lionout", "critic", "sailors", "buyout", "treasury", "baby", "forged", "cushions", "blind", "lastbout", "wedding", "corvseat", "samebill", "bear", "chickens"];
  for (const id of ids) for (let c = 0; c < 3; c++) { const G = boss(30 + c); G.stage = 6; G.arenas.push("capua"); Object.assign(GL.Empire.ven("capua"), { sand: 2, shade: 2 }); GL.Empire.card(); const f = GL.crew().find((x) => x.con && x.status !== "slave"); f.traits = ["joker", "ambitious", "superstitious"]; f.pop = 40; f.cond = 95; GL.Empire.course(f, "sword"); const e = GL.Events.LIST.find((q) => q.id === id); assert(e.if(G), id + " can happen"); if (!e.c[c]) continue; const key = [id, f.id, "", G.houses[1].id, e.x ? e.x(G) : ""].join("|"); assert(GL.Events.load(key)); const r = GL.Events.choose(c); assert(r.text && !/[{}]|undefined|NaN/.test(r.text + r.out.join()), id + ": " + r.text + r.out.join()); assert(Number.isFinite(G.money)); }
  for (const k in GL.WANTS) assert(GL.WANTS[k].t && GL.WANTS[k].say); assert.strictEqual(GL.STAGES.length, 8); for (let i = 1; i < 8; i++) { boss(40); assert(GL.Empire.steps(i).every((q) => q.length === 3 && Number.isFinite(q[1]) && q[2] > 0), "stage " + i); }
});
test("a save from before the empire still loads and lives", () => {
  const G = boss(44); for (const k of ["books", "ven", "mk", "bet", "auc", "deals", "bidsIn", "hag", "stars", "stage", "cup", "arDeal", "duos", "aucLast", "duel", "rv", "tri", "yr", "years", "ask", "hall"]) delete G[k]; Object.values(G.fighters).forEach((f) => ["con", "want", "crs", "cur", "rec", "pop", "won", "earn", "sale"].forEach((k) => delete f[k])); G.arenas.push("capua"); G.houses.forEach((h) => delete h.yard); GL.G = JSON.parse(JSON.stringify(G)); for (let i = 0; i < 40; i++) { GL.World.day().forEach(([k]) => { if (k === "cup") GL.Empire.cupRun(); }); GL.G.booked.filter((m) => m.day <= GL.G.day).forEach(fight); } assert(GL.G.stage >= 3 && GL.crew().every((f) => f.status === "slave" || f.con)); JSON.parse(JSON.stringify(GL.G));
});
test("relics: the trail, the keeper, every road to them and every power", () => {
  const Q = GL.Relics, E = GL.Engine; assert.strictEqual(Q.IDS.length, 10);
  for (const [i, city] of Object.keys(Q.TRAIL).entries()) for (let way = 0; way < 4; way++) {
    const G = GL.newGame({ seed: 40 + i, cls: GL.CLASS_IDS[(i + way) % 6] }); GL.G = G; G.phase = "free"; G.flags.met = G.flags.oath = 1; G.city = city; G.place = "street"; G.money = 9000; G.me.attr.cha = G.me.attr.tec = G.me.attr.agi = G.me.attr.end = 100;
    const u = Q.of(city); let r, n = 0; while (!(r = (G.ap = 3, Q.follow())).event && n++ < 60) assert(!r.no && r.t, city + ": " + r.no); assert(r.event, city);
    const c = GL.Events.load(r.event); assert(c && c.f && c.f.gear[GL.UNIQUE[u].slot].u === u); assert(!/[{}]/.test(GL.Events.text(c.e.text)));
    const out = GL.Events.choose(way); assert(out.text && !/undefined|[{}]/.test(out.text));
    if (way === 0) { const m = G.booked.concat(G.offers).find((x) => x.relic === u); assert(m, "the duel is arranged"); G.day = m.day; GL.Bouts.apply(m, GL.Bouts.quick(m)); assert(Q.has(u) || G.hunts[city].wait > G.day); assert(!G.booked.includes(m)); }
    if (way === 1) { assert(Q.has(u)); const it = G.inv.find((x) => x.u === u), b = GL.BASES[it.base]; for (const cls of GL.CLASS_IDS) { const f = GL.makeFighter({ lvl: 9, cls }); f.gear[b.slot] = Q.fitted(f, it); assert(GL.combatStats(f).mods); assert(E.auto({ fighters: [{ f, team: 0 }, { f: GL.makeFighter({ lvl: 9 }), team: 1 }], seed: i * 9 + 1 }).winner !== undefined); } assert.strictEqual(Q.stage(city), 4); assert(!Q.follow().event); }
    JSON.stringify(G);
  }
  /* each power happens in a real bout */
  const seen = {}, G = GL.newGame({ seed: 4 }); GL.G = G; for (const u of Q.IDS) for (let k = 0; k < 14 && !(seen[u] > 1); k++) { const f = GL.makeFighter({ lvl: 12, cls: "murmillo" }), x = GL.makeFighter({ lvl: 14, cls: k % 2 ? "secutor" : "murmillo" }); f.gear[GL.UNIQUE[u].slot] = Q.make(u, f.cls); const g = E.auto({ fighters: [{ f, team: 0 }, { f: x, team: 1 }], seed: 100 + k }); const me = g.list[0]; if (me.lasted) seen.u_name = 2; if (me.opened) seen.u_ember = 2; if (me.clock > 5) seen.u_hand = 2; }
  assert(seen.u_name && seen.u_ember && seen.u_hand, JSON.stringify(seen));
  const f = GL.makeFighter({ lvl: 9, cls: "murmillo" }), hp = GL.combatStats(f).maxHp; f.gear.charm = Q.make("u_name", f.cls); f.gear.head = Q.make("u_stone", f.cls); assert.strictEqual(Q.pairs(f).length, 1); assert(GL.combatStats(f).maxHp > hp);
});

test("the last street: a run always ends, repeats itself, and settles everybody who was inside", () => {
  const X = GL.Ash; for (let i = 0; i < 25; i++) for (const inp of [{}, { shield: 1 }, { dash: 1 }, null]) { const g = X.create({ seed: i + 1, end: 5 + i * 3, agi: 5 + i * 3 }); let n = 0; while (!g.over && n++ < 20000) { X.step(g, 1 / 60, inp || { lane: (n % 3) - 1, shield: n % 7 === 0, dash: n % 90 === 0 }); g.ev.length = 0; } assert(g.over && n < 9000, "seed " + i + " never ends"); assert(Number.isFinite(g.me.x) && g.me.y >= 0 && g.me.y <= 2 && g.saved.length <= g.who.length); }
  const a = X.auto({ seed: 9 }, 0.6), b = X.auto({ seed: 9 }, 0.6); assert.deepStrictEqual([a.t, a.win, a.saved.map((p) => p.n)], [b.t, b.win, b.saved.map((p) => p.n)]);
  for (let i = 0; i < 8; i++) { const G = boss(50 + i), ids = G.schools[0].roster.slice(0, 3); G.ashd = [...ids]; G.ashDay = G.day; const g = X.auto(X.config(), i % 2 ? 0.95 : 0.3), r = X.end(g), out = g.saved.map((p) => p.id).filter(Boolean); assert(r.text && !/undefined|NaN/.test(r.text + r.out.join())); assert(!G.ashd); ids.forEach((id) => assert.strictEqual(GL.isMine(id), out.includes(id), "saved and lost are mixed up")); }
  /* and if nobody ever goes in, the news arrives anyway */ const G = boss(70), id = G.schools[0].roster[0]; G.ashd = [id]; G.ashDay = G.day; G.booked = []; for (let i = 0; i < 4; i++) { GL.World.day(); GL.G.booked = []; } assert(!G.ashd && !GL.isMine(id));
});
test("the name after yours: the sword can be handed on again and again, and the world keeps turning", () => {
  for (const [i, gift] of ["hand", "breath", "skin", "name"].entries()) {
    boss(80 + i); let G = GL.G; assert(GL.Heir.no() && !GL.Heir.open(), "too early"); G.seen.legend = 1; G.booked = []; G.titles.capua = "me"; G.riv = { id: "x", st: 2, t: 1 };
    for (let k = 0; k < 3; k++) {
      GL.crew().forEach((f) => { if (f.id !== "me") { f.loyalty = 80; f.status = "free"; f.cur = null; if (f.lvl < 5) GL.addXp(f, 3000); } }); G.booked = []; const f = GL.Heir.list().find((x) => !GL.Heir.can(x)), id = f.id, old = G.me.name, n = GL.crew().length, w = G.inv.length + Object.values(G.me.gear).filter(Boolean).length, r = GL.Heir.pass(id, gift); assert(!r.no, r.no); assert(!/undefined|NaN/.test(r.t + r.out.join()));
      assert(G.me === f && f.id === "me" && GL.F("me") === f && !G.fighters[id] && !G.schools.some((s) => s.roster.includes(id))); assert.strictEqual(GL.crew().length, n - 1); assert.strictEqual(G.inv.length, w); assert(G.schools[0].staff.some((x) => x.founder && x.name === old && !x.wage)); assert(!JSON.stringify(G).includes('"' + id + '"'), "somebody still remembers the old number " + id);
      assert(GL.Heir.no(), "twice in one day"); G = GL.G = JSON.parse(JSON.stringify(G)); assert.strictEqual(G.heirs.length, k + 1); const key = { hand: "dmg", breath: "stRegen", skin: "hp", name: "purse" }[gift], m = GL.modsOf(G.me)[key], h = G.heirs; G.heirs = []; assert(m > (GL.modsOf(G.me)[key] || 0), gift + " does nothing"); G.heirs = h;
      for (let d = 0; d < 45; d++) { GL.World.day().forEach(([q]) => { if (q === "cup") GL.Empire.cupRun(); }); G.booked.filter((q) => q.day <= G.day).forEach(fight); G.booked = G.booked.filter((q) => q.day > G.day); GL.Events.roll && GL.Events.roll(); G.money = Math.max(G.money, 30000); while (GL.crew().length < 4) { const x = GL.makeFighter({ lvl: 6, status: "auct" }); G.fighters[x.id] = x; x.forHire = 1; x.house = null; if (GL.School.recruit(x.id)) break; } } assert(Number.isFinite(G.money) && G.me.id === "me");
    } assert(GL.Heir.founder().n); }
});
test("other people's reins: drivers, bets and a season of six", () => {
  const G = boss(91), Rc = GL.Race; Rc.join("blue"); GL.crew().forEach((f) => { f.inj = []; f.cond = 95; }); assert(Rc.drivers().length); const f = Rc.drivers()[0], seen = [];
  for (let i = 0; i < 12; i++) { G.day++; f.inj = []; f.cond = 95; f.dead = 0; const who = i % 2 ? f.id : "", c = Rc.config("capua", who), k = Rc.book(c); assert.strictEqual(c.cars.filter((x) => x.human).length, 0); assert.strictEqual(Object.keys(k).length, 4); assert(Object.values(k).every((v) => v > 1 && v < 40)); if (!who) assert(Object.values(k).reduce((a, v) => a + 1 / v, 0) > 1, "the bookmaker gives money away");
    const g = Rc.create(c), me = g.cars.find((x) => x.you); let n = 0; while (!g.over && n++ < 9000) { if (me && n === 300) { assert(Rc.shout(g, me, "push")); assert(!Rc.shout(g, me, "ram"), "shouting without end"); } Rc.step(g, 1 / 30); g.ev.length = 0; } assert(g.over); if (me) assert(!me.ord || g.t < 30, "an order that never ends"); const bet = { col: "red", n: 10, price: k.red }, m0 = G.money, r = Rc.end(g, "capua", bet); assert(!/undefined|NaN/.test(r.text + r.out.join())); assert(who ? r.place >= 0 && r.driver === f.id : r.place === -1 && G.money - m0 === (r.order[0].col === "red" ? Math.round(10 * k.red) : 0) + (r.sea && r.sea.mine ? G.money - m0 - (r.order[0].col === "red" ? Math.round(10 * k.red) : 0) : 0)); if (r.sea) seen.push(i); }
  assert.deepStrictEqual(seen, [5, 11]); assert(f.dr > 2); assert.strictEqual(Rc.sea().n, 0); GL.G = JSON.parse(JSON.stringify(G)); delete GL.G.race.sea; assert(Rc.table().length === 4, "a save from before the seasons");
});

test("everybody sounds like somebody: every kind of person has every line, and no line is left with a hole in it", () => {
  const bad = /undefined|NaN|\{|\[object|—|–/, ids = Object.keys(GL.TRAITS); assert.deepStrictEqual(Object.keys(GL.VOICE).sort(), ids.sort()); const all = Object.values(GL.TEMPER).flat(); assert.strictEqual(all.length, new Set(all).size); assert(ids.every((t) => all.includes(t)), "somebody has no temper");
  for (const t of ids) { const v = GL.VOICE[t]; assert(v.y.length >= 4 && v.dare.length >= 2, t); ["does", "hurt", "won", "lost", "rain", "late", "hit", "low", "beat", "fall", "fire"].forEach((k) => assert(v[k] && !/—|–/.test(v[k]), t + " has no " + k)); }
  assert.strictEqual(GL.PAST_TALES.length, GL.PASTS.length); assert.strictEqual(GL.QUIRK_TALES.length, GL.QUIRKS.length); boss(140); const G = GL.G; G.fame = 500; G.dog = { t: 9, name: "Beans" };
  for (const l of [GL.HECKLE, GL.BANNERS, GL.NIGHTS, GL.WALL]) l.forEach((x) => { if (x.if) assert(typeof !!x.if(G) === "boolean"); assert(!bad.test(GL.Heart.fill(x.t)), x.t); }); GL.crew().forEach((f) => { ["y", "dare", "hit", "low", "beat", "fall", "fire", "late"].forEach((k) => assert(!bad.test(GL.Life.say(f, k)), k)); GL.crew().forEach((g) => { if (f !== g) assert(!bad.test(GL.Life.pair(f, g).slice(0, 2).join(" "))); }); });
});
test("corners, the wall, the dog and the shelf: curiosity is rewarded once, and an old save knows nothing about it", () => {
  boss(141); let G = GL.G; const H = GL.Heart, bad = /undefined|NaN|\{/; ["nook", "nookc", "dog", "keep", "scrib", "song", "tales", "read"].forEach((k) => delete G[k]); assert(Array.isArray(H.shelf())); assert.strictEqual(new Set(GL.NOOKS.map((n) => n.id)).size, GL.NOOKS.length);
  for (const n of GL.NOOKS) { const got = []; for (let i = 0; i < 7; i++) { const r = H.look(n.id); assert(r.t && !bad.test(r.t)); if (r.out.length) got.push(i); } assert.strictEqual(got.length, 1, n.id + " pays more than once"); } assert.strictEqual(H.nosy(), GL.NOOKS.length); assert(G.ach.nosyall !== undefined || GL.ACH.nosyall[2](G));
  assert.strictEqual(H.wall().length, 5); assert(!H.scribble(2).no); assert(H.scribble(1).no, "the paint is wet"); assert.strictEqual(H.scribbled().re, ""); G.day += 4; assert(H.scribbled().re);
  assert(!H.canName() && !H.follows()); for (let i = 0; i < 9; i++) { G.day++; ["pat", "stick", "bread"].forEach((k) => assert(!bad.test(H.dogAct(k).t))); } const t = G.dog.t; H.dogAct("pat"); assert.strictEqual(G.dog.t, t, "once a day"); assert(H.canName()); H.nameDog("  "); assert.strictEqual(G.dog.name, "Dog"); assert(H.follows()); G = GL.G = JSON.parse(JSON.stringify(G)); assert(H.shelf().length > 3 && H.shelf().every((x) => x.n && x.d && x.k));
});
test("an evening by the fire: it costs an hour, people open up in order, and the song only sings what is true", () => {
  boss(142); const G = GL.G, H = GL.Heart, bad = /undefined|NaN|\{/; G.place = "ludus"; G.ap = 3; const E = H.fire(); assert(!E.no, E.no); assert.strictEqual(G.ap, 2); assert(H.fire().no, "every evening is too often"); assert(E.folk.length >= 2 && E.open.every((o) => !bad.test(o.t)));
  const f = E.folk[0]; GL.bond(G.me, f, 60); const said = []; for (let i = 0; i < 5; i++) { const r = H.listen(f); assert(!bad.test(r.t + r.out.join()), r.t); said.push(r.t); } assert.strictEqual(new Set(said.slice(0, 3)).size, 3); assert.strictEqual((G.keep || []).length, 1, "one keepsake each"); assert.strictEqual(G.keep[0].from, f.name);
  for (const x of H.tales()) for (const tall of [0, 1]) { const r = H.tell(x.id, tall, E.folk); assert(!bad.test(r.t + r.re)); } G.song = []; const slave = GL.SONG.find((v) => v.k === "school"); assert(slave.if(G)); for (let i = 0; i < 20; i++) { const r = H.sing(E.folk); assert(!bad.test(r.v.join())); } assert(G.song.every((k) => { const v = GL.SONG.find((q) => q.k === k); return !v.if || v.if(G); })); assert.strictEqual(H.songbook().length, G.song.length);
  assert(H.wrestle(f, 1).t && H.wrestle(f, 0).t && H.quiet(E.folk).t); GL.crew().filter((x) => x.id !== "me").forEach((x) => ["praise", "fix", "dare"].forEach((k, i) => { const r = H.yard(x, k); assert(i ? r.no : !bad.test(r.t)); }));
});
test("words before a fight: for every kind of person one of them is right and one is wrong, and it is only an edge", () => {
  boss(143); const H = GL.Heart, G = GL.G, f = GL.crew()[1]; for (const g in GL.TEMPER) { f.traits = [GL.TEMPER[g][0], "tidy"]; const r = Object.keys(H.WORDS).map((k) => H.answer(f, k)); assert.strictEqual(r.filter((x) => x.hit > 0).length, 1, g); assert.strictEqual(r.filter((x) => x.hit < 0).length, 1, g); assert(r.every((x) => x.t && Math.abs(x.edge) <= 0.06 && x.favor <= 7)); assert(H.known(f, "joke") !== null); } G.read = {}; assert.strictEqual(H.known(f, "joke"), null); const o = GL.F("orcus"); if (o) assert.strictEqual(H.dare(o), "");
});
test("the one with the bucket: the story of the next name can be played to every one of its ends", () => {
  for (let e = 0; e < 4; e++) {
    boss(150 + e); const G = GL.G; G.seen.legend = 1; G.booked = []; GL.crew().forEach((f) => { if (f.id !== "me") { f.loyalty = 80; f.status = "free"; f.cur = null; if (f.lvl < 5) GL.addXp(f, 3000); } }); const f = GL.Heir.list().find((x) => !GL.Heir.can(x)); assert(!GL.Heir.pass(f.id, "hand").no); assert(GL.NPCS.old.short && !Object.keys(GL.NPCS).includes("old"));
    const met = [], spot = { y1: "tavern", y2: "ludus", y3: "ludus", y4: "street", y6: "ludus" }; for (let d = 0; d < 60 && !G.seen.y6; d++) { G.day++; G.me.cond = 100; G.me.inj = []; for (const p of ["tavern", "ludus", "street"]) { G.place = p; const b = GL.SIDEBEATS.find((x) => /^y\d/.test(x.id) && !G.seen[x.id] && x.when(G)); if (!b) continue; assert(!spot[b.id] || spot[b.id] === p, b.id); met.push(b.id); playScene(b.id); G.seen[b.id] = G.day; }
      const m = G.booked.find((x) => x.story === "younger"); if (m) { const q = GL.F("younger"), r = GL.power(q) / GL.power(G.me); assert(r > 0.8 && r < 1.1, "he does you very well: " + r.toFixed(2)); G.booked = G.booked.filter((x) => x !== m); G.flags[e % 2 ? "won_younger" : "lost_younger"] = 1; if (e === 3) GL.kill(q, "in a test"); } }
    assert.deepStrictEqual(met, ["y1", "y2", "y3", "y4", e === 3 ? "y5k" : "y5", "y6"]); const x = GL.F("younger"); if (G.flags.yend === 1) assert(GL.isMine("younger") && G.schools.some((s) => s.roster.includes("younger"))); else if (e < 3) assert(x && !x.dead); GL.G = JSON.parse(JSON.stringify(G)); for (let i = 0; i < 6; i++) GL.World.day();
  }
});

test("everybody has a day of their own, and brings it up weeks later", () => {
  const bad = /undefined|NaN|[{}]/, E = GL.Events, D0 = GL.PEOPLE_DAYS; assert.deepStrictEqual(Object.keys(D0).sort(), Object.keys(GL.TRAITS).sort());
  for (const k in D0) for (const i of [0, 1]) { const G = boss(160 + i); G.recall = undefined; G.money = 900; const f = GL.crew().find((x) => x.id !== "me"); GL.crew().forEach((x) => { x.traits = ["loyal", "tidy"].filter((t) => t !== k); }); f.traits = [k]; f.f = i; const e = E.LIST.find((x) => x.id === "day_" + k); assert(e.if(G), k); assert.strictEqual(e.sub(G), f); E.load(e.id + "|" + f.id + "|||"); const all = E.text(e.title) + E.text(e.text) + e.c.map((c) => E.text(c.t)).join(), r = E.choose(i); assert(!bad.test(all + r.text + r.out.join()), k + ": " + all + r.text + r.out.join()); assert(!e.if(G), "once");
    const q = E.LIST.find((x) => x.id === "recall"); assert(!q.if(G), "too soon"); G.day += 15; assert(q.if(G)); GL.G = JSON.parse(JSON.stringify(G)); assert(E.load(["recall", q.sub(GL.G).id, "", "", q.x(GL.G)].join("|"))); const t = E.text(q.text); assert(!bad.test(t) && t.length > 20, k + t); assert(!bad.test(E.choose(i).text)); assert(!q.if(GL.G)); }
  const G = boss(163), q = E.LIST.find((x) => x.id === "recall"); G.recall = [{ f: "f9999", k: "kind", i: 0, d: 1 }]; assert(!q.if(G), "somebody who is gone says nothing");
});
test("the way out by the harbor: a street, a boat, and nobody is counted twice", () => {
  const X = GL.Ash; let boats = 0, falls = 0; for (let i = 0; i < 24; i++) { const G = boss(170 + (i % 4)); G.ashd = GL.crew().filter((f) => f.id !== "me").slice(0, 2).map((f) => f.id); G.ashDay = G.day; const ids = [...G.ashd], cfg = { ...X.config(), seed: 31 + i * 17 }, a = X.auto({ ...cfg, harbor: 1 }, i % 3 ? 0.9 : 0.35); assert(a.len === X.HARBOR && a.over); if (!a.win) { X.end(a); continue; }
    boats++; const g = X.auto(X.boat(a, cfg, { light: i % 2 }), i % 5 ? 0.9 : 0.2); assert(g.over && g.sea); if (!g.win) falls++; assert.strictEqual(new Set(g.saved).size, g.saved.length); const r = X.end(g); assert(r.text && !/undefined|NaN/.test(r.text + r.out.join())); ids.forEach((id) => assert.strictEqual(GL.isMine(id), g.saved.some((p) => p.id === id))); assert(GL.G.flags.ashboat); for (const id of ["gaius", "ashcat"]) { const e = GL.Events.LIST.find((x) => x.id === id); GL.G.day = GL.G.ashDay + 20; if (id === "gaius") assert(e.if(GL.G)); if (!e.if(GL.G)) continue; GL.Events.load(id + "||||"); assert(GL.Events.choose(i % 2).text); assert(!e.if(GL.G), id + " comes once"); } } assert(boats > 10 && falls > 0, boats + " boats, " + falls + " falls");
});
test("race days have weather: it slows the reins, it pays, and nobody can live off betting on themselves", () => {
  const G = setup(24), Rc = GL.Race; Rc.join("green"); const seen = {}; for (let d = 0; d < 400; d++) { G.day++; if (!Rc.next("rome")) { const k = Rc.sky("rome"); assert(!k || GL.RACE_SKY[k]); seen[k] = (seen[k] || 0) + 1; } } assert(seen[""] > seen.night && seen.night > 4 && seen.rain && seen.heat, JSON.stringify(seen)); assert(Rc.purse("rome", "night")[0] > Rc.purse("rome")[0]);
  const cfg = Rc.config(), dry = Rc.create({ ...cfg, sky: "" }), wet = Rc.create({ ...cfg, sky: "rain" }); assert(Rc.safe(wet.cars[0]) < Rc.safe(dry.cars[0]) && wet.pud.length === 8 && !dry.pud.length); for (const sky of ["", "rain", "night", "heat"]) { const g = Rc.auto({ ...cfg, sky }); assert(g.over); const a = Rc.auto({ ...cfg, sky }); assert.deepStrictEqual(Rc.order(a).map((c) => c.col), Rc.order(g).map((c) => c.col)); }
  G.race.h = 3; G.race.x = 2; let bets = 0, back = 0; for (let i = 0; i < 26; i++) { G.day++; const c = Rc.config(); c.cars.forEach((x) => { if (x.human) { delete x.human; x.you = 1; x.skill = 0.92; } }); const k = Rc.book(c).green; if (!k) continue; bets++; const o = Rc.order(Rc.auto(c))[0]; if (o.you) back += k; } assert(bets < 13 || back / bets < 1.05, "he has children: " + back / bets);
  for (const k in GL.TREAT) { G.day++; const r = Rc.treat(k); assert(r.t && !/[{}]/.test(r.t)); assert(Rc.treat(k).no, "once a day"); } Rc.call("  <b>", "Turnip"); assert.deepStrictEqual([Rc.team().a, Rc.team().b], ["b", "Turnip"]); for (let h = 0; h < 4; h++) { G.race.h = h; const m = Rc.team(); assert(m.w("won").includes(m.b) && m.d.includes(m.a)); } delete G.race.nm; delete G.race.tr; delete G.race.mem; assert(Rc.team().a && Rc.mem("red").won === 0);
  for (const k in GL.REINS) { const s = GL.REINS[k]; assert(GL.Race.STABLES[k]); ["hi", "ram", "hurt", "by", "back"].forEach((q) => assert(s[q].length)); ["rain", "night", "won", "lost", "wreck", "rival"].forEach((q) => assert(s[q])); }
});

const wordless = /undefined|NaN|\[object|\{/, readable = (t) => assert(t && t.length > 4 && !wordless.test(t), "unreadable: " + t);
test("forty-one wins: Thallus can be told, taught, sold and brought home, in every color", () => {
  const ends = new Set(); let raced = 0; for (let e = 0; e < 28; e++) {
    boss(700 + e); let G = GL.G; if (e % 4 === 3) G.schools = []; G.race = { col: ["red", "blue", "green", "white"][e % 4], h: 1, x: 1, n: 3, w: 1, wr: 1, stars: {} }; assert(!Object.keys(GL.NPCS).includes("thallus"));
    const met = [], d = GL.Race.duel(); assert(d.cars.length >= 2 && d.cars.filter((x) => x.human).length === 1 && new Set(d.cars.map((x) => x.col)).size === d.cars.length, "one car of each color"); assert(d.cars.some((x) => x.name === "Thallus")); for (let i = 0; i < 160 && !G.seen.p7; i++) { G.day++; G.me.cond = 100; G.me.inj = []; G.booked = []; if (i === 40) G = GL.G = JSON.parse(JSON.stringify(G)); for (const q of ["tavern", "ludus", "street"]) { if (q === "ludus" && !G.schools.length) continue; G.place = q; const b = GL.SIDEBEATS.find((x) => /^p\d/.test(x.id) && !G.seen[x.id] && x.when(G)); if (!b) continue; met.push(b.id); if (b.id === "p5") raced++; playScene(b.id); G.seen[b.id] = G.day; GL.Story.goals().forEach((g) => assert(!wordless.test(JSON.stringify(g).replace(/[{}[\]]/g, "")))); } }
    assert.strictEqual(met.join(), "p1,p2,p3,p4,p5,p6,p7", "every scene, in order"); ends.add(G.flags.thend); assert(G.flags.thdone && G.keep.some((x) => x.k === (G.flags.thend === 4 ? "file" : "pear"))); const c = GL.Race.config(G.city); assert(c.cars.length >= 4 && c.cars.some((x) => x.human)); Object.values(GL.REINS.blue).flat().forEach(readable); assert.strictEqual(Object.keys(GL.REINS.blue).join(), Object.keys(GL.REINS.red).join()); const o = GL.Race.auto(c, 0.8); assert(o);
  } assert(raced === 28); [1, 2, 3, 4].forEach((k) => assert(ends.has(k), "ending " + k + " never came"));
});
test("the people of the city have days of their own, once, and bring them up later", () => {
  const E = GL.Events, T = GL.TOWN_DAYS; for (const k in T) for (const i of [0, 1]) { const G = boss(740); G.money = 900; const e = E.LIST.find((x) => x.id === "town_" + k); assert(GL.NPCS[T[k].who], k); assert(E.load([e.id, "", "", "", ""].join("|")), k); readable(E.text(e.text)); const r = E.choose(i); readable(r.text); assert.strictEqual(G.tmem.length, 1); assert(!e.if(G), k + " happens twice"); G.day += 4; const rel = GL.npcRel(T[k].who); GL.Deeds.greet(T[k].who); assert(!G.tmem[0].done, "too soon"); G.day += 8; const t = GL.Deeds.greet(T[k].who); assert.strictEqual(t, T[k].back[i]); readable(t); assert(GL.npcRel(T[k].who) > rel && G.tmem[0].done); }
  for (const k in GL.TOWN_YEAR) for (const s of ["Winter", "Spring", "Summer", "Autumn"]) readable(GL.TOWN_YEAR[k][s]);
});
test("friends and enemies: they find each other, get a name, and it shows when they fight side by side", () => {
  const G = boss(760), P = GL.Pairs, B = GL.Bouts, l = GL.crew().filter((f) => f.id !== "me"); assert(l.length >= 4); l.forEach((f) => { f.bonds = {}; }); assert(!P.of(l).pal && !P.of(l).foe); GL.bond(l[0], l[1], 80); GL.bond(l[2], l[3], -80); const q = P.of([G.me, ...l]); assert(q.pal.includes(l[0]) && q.foe.includes(l[2]));
  for (const [a, b] of [[l[0], l[1]], [l[2], l[3]]]) { assert(P.name(a, b) && P.name(a, b) === P.name(b, a)); for (let i = 0; i < 4; i++) { G.day++; const r = P.look(a, b); readable(r.n); readable(r.t); } for (let i = 0; i < 30; i++) GL.Life.pair(a, b).slice(0, 2).forEach(readable); } for (let i = 0; i < 3; i++) GL.World.day(); assert(Object.keys(G.pnm).length >= 2 && G.news.some((x) => JSON.stringify(x).includes(P.name(l[0], l[1]))), "nobody has heard about it");
  const m = (a, b) => ({ who: a.id, ally: b.id }); assert.strictEqual(B.tie(m(l[0], l[1])), 1); assert.strictEqual(B.tie(m(l[2], l[3])), -1); assert.strictEqual(B.tie(m(l[0], l[2])), 0); assert.strictEqual(B.tie({ who: "me" }), 0);
  const E = GL.Engine, pool = [], run = (tie, n) => { let w = 0, said = 0; for (let i = 0; i < n; i++) { const mk = (j) => (pool[i * 4 + j] = pool[i * 4 + j] || GL.makeFighter({ lvl: 6 })), g = E.create({ seed: 900 + i, tie, fighters: [{ f: mk(0), team: 0, edge: tie * 0.1 }, { f: mk(1), team: 0, edge: tie * 0.1 }, { f: mk(2), team: 1 }, { f: mk(3), team: 1 }] }); let k = 0; while (!g.over && k++ < 9000) { E.step(g, 1 / 30); said += g.ev.filter((e) => e.n === (tie > 0 ? "stand" : "shrug")).length; g.ev.length = 0; } w += g.winner === 0 ? 1 : 0; } return [w / n, said]; };
  const a = run(1, 120), b = run(-1, 120); assert(a[1] > 5 && b[1] > 5, "nobody notices: " + a[1] + " " + b[1]); assert(a[0] > b[0], "friends fight better than enemies: " + a[0] + " " + b[0]);if (process.argv.includes("-v")) console.log(a, b);
});
test("the weather in the arena: in season, on the day, and something can be done about it", () => {
  const G = boss(770), B = GL.Bouts, E = GL.Engine; for (const c of GL.CITY_IDS) for (let d = 0; d < 360; d += 30) { const s = GL.U.date(d).season; GL.condsAt(c, d).forEach((k) => assert(GL.CONDS[k].in.includes(c) && (k !== "cold" || s === "Winter") && (k !== "heat" || s === "Summer"))); }
  for (const k in GL.CONDS) { const C = GL.CONDS[k], m = { cond: k, type: "duel", city: "capua" }; [C.name, C.d, C.prep.n, C.prep.d].forEach((t) => assert(t.length > 2)); const was = G.money; assert(B.prepare(m) && m.prep && !B.prepare(m), k); assert.strictEqual(G.money, was - C.prep.cost); const r = [0, 0]; for (let i = 0; i < 16; i++) { const g = E.create({ seed: 50 + i, cond: k, sun: 1, fighters: [{ f: GL.makeFighter({ lvl: 5 }), team: 0, prep: 1 }, { f: GL.makeFighter({ lvl: 5 }), team: 1 }] }); let q = 0; while (!g.over && q++ < 12000) { E.step(g, 1 / 30); g.ev.length = 0; } assert(g.over, k + " never ends"); assert(g.list.every((c) => Number.isFinite(c.hp) && Number.isFinite(c.x) && Number.isFinite(c.stam)), k); r[g.winner === 0 ? 0 : 1]++; } }
  G.money = 0; assert(!B.prepare({ cond: "slick" }), "nobody works for nothing"); const now = GL.Town.now; try { GL.Town.now = () => "storm"; const m = { city: "capua", type: "duel" }; B.sky(m); assert.strictEqual(m.cond, "mud"); GL.Town.now = () => "heat"; B.sky(m); assert.strictEqual(m.cond, "mud", "it is only decided once"); const b = { city: "capua", type: "bridge" }; B.sky(b); assert(!b.cond); } finally { GL.Town.now = now; }
});
test("the dog: fifteen lessons, a favorite, and trouble", () => {
  let G = boss(780); const H = GL.Heart; delete G.dog; H.dog(); assert(!H.nextTrick() && !H.fav(), "she does not know you yet"); G.dog.t = 9; assert(H.fav() && H.fav().id !== "me"); readable(H.favText()); let n = 0; for (let i = 0; i < 40 && H.nextTrick(); i++) { const r = H.teachDog(); assert(!r.no); readable(r.t); assert(H.teachDog().no); G.day++; n++; } assert.strictEqual(n, 15); assert.strictEqual(H.tricks().length, 5); assert(H.teachDog().no); H.tricks().forEach((k) => { for (let i = 0; i < 3; i++) readable(H.showDog(k).t); });
  const f = H.fav(); f.dead = 1; G.schools[0].roster = G.schools[0].roster.filter((x) => x !== f.id); assert(H.fav() !== f); G = GL.G = JSON.parse(JSON.stringify(G)); assert(H.tricks().length === 5 && G.dog.fav); H.fav().inj = [{ name: "x", sev: 3, days: 9 }]; assert(/infirmary/.test(H.favText()));
});
test("the year goes round: eleven feasts, something in the yard in every season, and snow only in winter", () => {
  const G = boss(790), Y = GL.Year, seen = new Set(), lit = new Set(); let snow = 0; for (let d = 0; d < 400; d++) { G.day++; const f = Y.feast(); if (f) { seen.add(f.id); readable(f.hi); } const x = Y.litter(); lit.add(x.id); if (Y.snow()) { snow++; assert.strictEqual(Y.season(), "Winter"); } if (d % 9 === 0) readable(Y.touch().t); } assert.strictEqual(seen.size, GL.FEASTS.length); assert(lit.size >= 4 && snow < 40, lit.size + " " + snow); G.city = "alexandria"; for (let d = 0; d < 400; d++) { G.day++; assert(!Y.snow()); } G.city = "capua";
  const E = GL.Events, ids = E.LIST.filter((e) => /^feast_/.test(e.id)); assert(ids.length >= 7); for (const e of ids) { const f = GL.FEASTS.find((x) => "feast_" + x.id === e.id); let g = 0; while ((Y.feast() || {}).id !== f.id && g++ < 400) G.day++; assert(e.if(G), e.id); for (const i of [0, 1]) { G.fest = {}; G.money = 500; assert(E.load([e.id, "", "", "", ""].join("|"))); readable(E.text(e.text)); readable(E.choose(i).text); assert(!e.if(G), "twice in one year"); } }
});
test("every city has corners and jokes of its own, and every keepsake looks like itself", () => {
  const G = boss(800), H = GL.Heart; for (const c of GL.CITY_IDS) { G.city = c; const own = H.nooks("street").filter((n) => n.city); assert(own.every((n) => n.city === c) && own.length === (c === "capua" ? 0 : 2), c); assert(GL.WALL.filter((w) => w.city === c).length >= 3); for (let i = 0; i < 6; i++) { G.day += 3; const w = H.wall(); assert(w.length <= 5 && new Set(w).size === w.length); w.forEach((t) => assert(!wordless.test(t), t)); assert(GL.WALL.some((x) => x.city === c && H.fill(x.t) === w[0])); } }
  const k = [...GL.SHELF.map((x) => x[4]), ...Object.values(GL.QUIRK_TALES).map((q) => q.gift[2]), ...Object.values(GL.OWN_TALES).map((q) => q[2][2])]; assert.strictEqual(new Set(k).size, k.length, "two that look alike: " + k.filter((x, i) => k.indexOf(x) !== i)); G.keep = [{ n: "A clothes peg", t: "x", k: "wood" }]; assert.strictEqual(H.shelf().find((x) => x.n === "A clothes peg").k, "peg", "an old save");
});
test("a bout leaves word at home, and the story's memory alone", () => {
  const G = setup(23), n = Object.keys(G.seen).length, m = GL.Bouts.make(G.me, { type: "duel", city: "capua" }); m.who = "me"; fight(m); assert(G.home && G.home.d === G.day && "w" in G.home && G.home.hp >= 0 && G.home.hp <= 1); assert(Object.keys(G.seen).length >= n, "scenes already seen were forgotten"); assert(!("hp" in G.seen));
});
test("every piece of equipment is whole, and every class can fill every place", () => {
  const B = GL.BASES, S = GL.SLOTS.map((x) => x[0]); assert.strictEqual(S.length, 10); assert.strictEqual(new Set(S).size, 10);
  for (const [id, b] of Object.entries(B)) { assert(S.includes(b.slot), id + " has a slot"); assert(b.name && b.desc && b.price > 0, id + " has a name, a line and a price"); if (b.slot === "weapon") assert(b.dmg > 0 && b.spd > 0 && b.reach > 0 && b.mv, id); assert(!/—/.test(b.desc), id); }
  for (const c of GL.CLASS_IDS) { const C = GL.CLASSES[c]; for (const [slot, l] of Object.entries(GL.LISTS)) { assert(C[l].length >= 2 || slot === "arm", c + " " + slot); C[l].forEach((id) => { assert(B[id], c + " " + id); assert.strictEqual(B[id].slot, slot, c + " " + id); }); } assert(C.weapons.length >= 5, c + " has a rack to choose from"); for (const s in C.start) if (C.start[s]) assert(GL.canUse(c, { base: C.start[s] }), c + " may use " + C.start[s]); assert(B[C.start.weapon].poor && B[C.start.body].shape === "rag", c + " starts with nothing"); const k = GL.fullKit(c, 2, 1); for (const s in k) if (k[s]) assert(GL.canUse(c, k[s]), c + " picture " + k[s].base); }
});
test("weight costs something, and no weapon of a class is best at everything", () => {
  for (const c of GL.CLASS_IDS) { const L = GL.CLASSES[c].weapons.filter((id) => !GL.BASES[id].poor).map((id) => GL.BASES[id]); for (const a of L) for (const b of L) if (a !== b) assert(!(a.dmg >= b.dmg && a.spd >= b.spd && a.reach >= b.reach && a.wt <= b.wt && (a.pierce || 0) >= (b.pierce || 0) && !b.mods && !b.crush && !b.hook && a.price <= b.price), c + ": " + a.name + " leaves no reason for " + b.name); }
  const f = GL.makeFighter({ cls: "murmillo", lvl: 6 }), g = (o) => { f.gear = { ...GL.fullKit("murmillo", 1), ...o }; return GL.combatStats(f); }, bare = g({ body: null, feet: null }), heavy = g({ body: { base: "b_seg", q: 1 }, feet: { base: "f_iron", q: 1 } }); assert(heavy.prot.torso > bare.prot.torso + 0.1 && heavy.poiseMax > bare.poiseMax); assert(heavy.speed < bare.speed && heavy.regen < bare.regen && heavy.aspd < bare.aspd && heavy.dodgeCost > bare.dodgeCost, "iron is paid for in breath and footwork");
});
test("people dress by their purse and their temper", () => {
  const n = {}; for (let i = 0; i < 300; i++) { const lvl = 1 + (i % 20), c = GL.CLASS_IDS[i % 7], g = GL.gearFor(c, lvl, ["", "show", "heavy", "light"][i % 4]); for (const s in g) if (g[s]) { assert(GL.canUse(c, g[s]), c + " " + g[s].base); assert(GL.BASES[g[s].base].slot === s); if (GL.BASES[g[s].base].poor) n[lvl] = (n[lvl] || 0) + 1; } assert(g.weapon, "armed"); } assert((n[1] || 0) > 0, "beginners in rags"); assert(!n[12] && !n[20], "and nobody of rank in them");
});
test("a save from before the new places opens dressed, with nothing lost", () => {
  const G = GL.newGame({ seed: 5, cls: "thraex", origin: "gaul", name: "Old" }), old = { weapon: GL.makeItem("sica", 2), off: GL.makeItem("parmula", 1), head: GL.makeItem(GL.CLASSES.thraex.heads[0], 1), arm: null, legs: GL.makeItem("ocrea", 1), charm: null }; G.me.gear = { ...old }; const other = Object.values(G.fighters)[1]; other.gear = { weapon: other.gear.weapon }; GL.Save.import(JSON.stringify(G)); const back = GL.G;
  for (const s in old) assert.deepStrictEqual(back.me.gear[s] && back.me.gear[s].base, old[s] && old[s].base, s + " is still there"); for (const [s] of GL.SLOTS) assert(back.me.gear[s] !== undefined, "me: " + s); for (const s of ["body", "belt", "feet"]) assert(Object.values(back.fighters).every((f) => f.gear[s] !== undefined), "everybody: " + s); GL.combatStats(back.me);
});
test("the best of what you own is what you put on, and nothing goes missing", () => {
  const G = GL.newGame({ seed: 9, cls: "murmillo", origin: "gaul", name: "Rag" }), M = G.me, D = GL.Deeds; G.inv = [["falcata", 2], ["b_mail", 2], ["h_fin", 3], ["sica", 4], ["c_disc", 1]].map(([b, q]) => GL.makeItem(b, q)); const all = () => [...G.inv, ...Object.values(M.gear)].filter(Boolean).map((x) => x.id).sort().join(), was = all(), p = GL.power(M), n = D.dressBest(M); assert(n >= 2, "changed " + n); assert(GL.power(M) > p); assert.strictEqual(all(), was); assert(G.inv.some((x) => x.base === "sica"), "a murmillo leaves the sica alone"); assert.strictEqual(D.dressBest(M), 0, "and then it is done");
});
test("a slave who wins is given one real thing at a time, and freedom ends it", () => {
  for (const cls of GL.CLASS_IDS) { const G = GL.newGame({ seed: 4, cls, origin: "gaul", name: "Rag" }), M = G.me, got = []; for (let i = 0; i < 12; i++) { const g = GL.Bouts.issue(M); if (!g) break; got.push(g.it.base); assert(g.say.length > 20 && GL.canUse(cls, g.it)); } assert(got.length >= 6 && got.length <= 8, cls + " " + got); for (const [s] of GL.SLOTS) if (M.gear[s]) assert(!GL.BASES[M.gear[s].base].poor, cls + " still in " + M.gear[s].base); assert(G.inv.length >= 5, "the rags are kept"); }
  const G = GL.newGame({ seed: 4, cls: "thraex", origin: "gaul", name: "Rag" }); G.phase = "free"; assert.strictEqual(GL.Bouts.issue(G.me), null);
});
function endings() { GL.G = GL.newGame({ seed: 3 }); const G = GL.G; G.phase = "free"; G.human = 50; G.inf = 200; GL.School.found("capua", "X"); const c = GL.SCENES.legend.s.find((x) => x.c).c; assert(c.every((x) => !x.if || x.if(G))); c.forEach(() => { delete G.flags.ended; playScene("legend"); assert(G.flags.ended); }); }
const RUNS = [["murmillo", 11], ["retiarius", 22], ["dimachaerus", 33], ["thraex", 44], ["hoplomachus", 55], ["secutor", 66], ["eques", 77], ["sagittarius", 88], ["laquearius", 99]];
const DAYS = 480, arg = process.argv.indexOf("--career");
if (arg > 0) {
  skip = false;
  const r = career(+process.argv[arg + 2], DAYS, process.argv[arg + 1], []), G = GL.G;
  test("rival houses change on their own", () => { assert(G.houses.every((h) => h.roster.length >= 3)); assert(G.houses.reduce((n, h) => n + h.w, 0) > 100); assert(Object.values(G.titles).every((x) => x)); });
  test("saves round-trip", () => { const a = JSON.stringify(GL.G); GL.slot = 2; assert(GL.Save.write(2)); GL.G = null; assert(GL.Save.load(2)); const b = JSON.parse(JSON.stringify(GL.G)); delete b.rs; const c = JSON.parse(a); delete c.rs; assert.deepStrictEqual(b, c); assert(a.length < 900000, "save is " + a.length); GL.World.day(); GL.Save.import(GL.Save.export()); assert.throws(() => GL.Save.import("{}")); });
  const M = G.me; console.log(JSON.stringify({ cls: M.cls, free: r.freeDay, lvl: M.lvl, rec: M.w + "-" + M.l, money: G.money, rep: Math.round(G.rep), fame: Math.round(G.fame), crew: GL.crew().length, marks: r.marks }));
} else if (!lead) {
const lone = (f) => { if (!GL[{ mien: "Mien" }[f]]) require("vm").runInThisContext(require("fs").readFileSync(require("path").join(__dirname, "../js/render/" + f + ".js"), "utf8")); };
test("every homeland has a whole story to live", () => {
  const P = GL.PROLOGUE, bad = /undefined|NaN/, KINDS = ["herd", "haul", "strike", "pull"], seen = {}; let words = 0;
  for (const o of Object.keys(GL.ORIGINS)) { const D = P[o]; assert(D, o + " has a beginning"); for (const k of ["a", "k", "p", "n", "o", "f"]) assert(D[k].n && D[k].r && D[k].age > 0, o + " " + k); assert(GL.HOMEWEAR[o].m.length > 1 && GL.HOMEWEAR[o].f.length > 1, o + " clothes");
    const who = (l, t) => { assert(l.length, o + " " + t); l.forEach(([w, x]) => { assert(["", "me", "a", "k", "p", "n", "o", "f"].includes(w), o + " " + t + " speaker " + w); assert(x && !bad.test(x) && !/[{}]/.test(x), o + " " + t); words += x.split(" ").length; }); };
    who(D.hello, "hello"); for (const k in D.talk) who(D.talk[k], "talk"); for (const q of [D.task, D.task2]) { assert(KINDS.includes(q.k) && q.n > 0 && q.t, o + " task"); who(q.d, "task"); } assert.notStrictEqual(D.task.k + (D.task.b || ""), D.task2.k + (D.task2.b || ""), o + ": two different pieces of work");
    for (const q of [D.ask, D.row]) { who(q.q, "question"); assert.strictEqual(q.c.length, 3); assert.strictEqual(new Set(q.c.map((c) => c.tr)).size, 3, o + ": three different people"); q.c.forEach((c) => { assert(GL.TRAITS[c.tr], c.tr); seen[c.tr] = 1; who(c.l, "answer"); }); }
    who(D.win, "win"); who(D.lose, "lose"); who(D.eve, "evening"); who(D.keep.l, "keepsake"); who(D.cap.in, "alarm"); who(D.cap.k, "child"); who(D.cap.safe, "hiding"); assert(D.look.length >= 3 && D.chat.length >= 5 && D.herd.length && D.cor && D.me && D.echo.length === 2, o); assert(GL.CLASSES[D.f.cls], o); }
  assert(words > 4000, "ten stories, " + words + " words"); assert.deepStrictEqual(Object.keys(GL.TRAITS).filter((t) => !seen[t]), [], "every temper can be chosen somewhere"); const titles = Object.keys(GL.ORIGINS).map((o) => P[o].t); assert.strictEqual(new Set(titles).size, titles.length);
});
test("home comes back once, and only to somebody who lived it", () => {
  const E = GL.Events, ids = E.LIST.filter((e) => e.id.startsWith("echo_")).map((e) => e.id), bad = /[{}]|undefined|NaN/; assert.strictEqual(ids.length, 7);
  for (const o of Object.keys(GL.ORIGINS)) for (const v of [{ win: 1, free: 1, keep: "keepHid", cup: "cupGave", quick: 0 }, { win: 0, free: 0, keep: "keepGone", cup: "cupDrank", quick: 0 }, { win: 1, free: 0, keep: "keepSwap", cup: "cupHalf", quick: 1 }]) { const G = GL.newGame({ seed: 9, cls: "thraex", origin: o, name: "T" }); G.flags.oath = 1; G.day = 120; G.money = 200; for (const id of ids) assert(!E.LIST.find((e) => e.id === id).if(G), "an old save hears nothing of it"); G.flags.pro = v; let can = 0;
    for (const id of ids) for (let c = 0; c < 3; c++) { const e = E.LIST.find((q) => q.id === id); delete G.evSeen[id]; if (!e.if(G)) continue; if (!c) can++; assert.strictEqual(e.c.length, 3); assert(E.load(id + "||||")); const all = E.text(e.title) + E.text(e.text) + E.text(e.c[c].t), r = E.choose(c); assert(!bad.test(all + r.text + r.out.join()), id + " " + o + ": " + all + r.text); assert(!e.if(G), "once"); }
    assert.strictEqual(can, v.quick ? 2 : 6, o); const st = GL.SCENES.arrive.s.find((x) => x.say).say(G); assert(st.length >= (v.quick ? 2 : 6)); st.forEach(([w, t]) => assert(t && !bad.test(t) && w !== undefined)); }
  const G = GL.newGame({ seed: 9, cls: "thraex", origin: "dacia", name: "T" }); assert.deepStrictEqual(GL.SCENES.arrive.s.find((x) => x.say).say(G), []); G.pro = { at: "night", step: 0, a: 1 }; const slot = GL.slot; GL.slot = 3; assert(GL.Save.write(3) && GL.Save.load(3)); assert.deepStrictEqual(GL.G.pro, { at: "night", step: 0, a: 1 }, "a beginning can be put down and picked up"); GL.slot = slot;
});
test("bare hands: a lesson that ends, whoever wins", () => {
  const E = GL.Engine, D = 1 / 60; let won = 0; for (let i = 0; i < 24; i++) { const G = setup(700 + i), b = GL.makeFighter({ lvl: 1, cls: "murmillo", origin: "dacia" }); G.me.gear = {}; const g = E.create({ fighters: [{ f: G.me, team: 0, ctrl: "ai" }, { f: b, team: 1, edge: -0.5 }], fists: 1, blunt: 1, seed: i + 3 }); let t = 0; while (!g.over && t++ < 60 * 150) { E.step(g, D); for (const s of g.list) assert(Number.isFinite(s.hp + s.x + s.stam) && s.wounds !== null); } assert(g.over, "a quarrel ends"); assert(!g.list.some((s) => s.dead), "nobody dies of it"); if (g.winner === 0) won++; } assert(won > 12, "won " + won + " of 24");
  { setup(9); const b = GL.makeFighter({ lvl: 1, cls: "murmillo", origin: "dacia" }), g = E.create({ fighters: [{ f: GL.G.me, team: 0, ctrl: "human" }, { f: b, team: 1, edge: -0.5 }], fists: 1, blunt: 1, seed: 5 }); let t = 0; while (!g.over && t++ < 60 * 240) E.step(g, D, { mx: 0, mz: 0 }); assert(g.over && g.winner === 1, "nobody wins by standing still"); }
});
test("a face says what happened and who it happened to", () => {
  lone("mien"); const M = GL.Mien, ids = Object.keys(GL.TRAITS), D = 1 / 30, keys = ids.map((t) => JSON.stringify(M.who([t]))); assert(ids.length >= 24); ids.forEach((t) => assert(M.WHO[t], t + " has a face")); assert.strictEqual(new Set(keys).size, ids.length, "no two tempers alike"); assert.doesNotThrow(() => M.who(undefined));
  for (const t of ids) { const m = M.make([t], 3); for (const [w, p] of [["hurt", 0.9], ["landed", 0.5], ["blocked", 0.5], ["parried", 0.8], ["floor", 0.5], ["taunted", 0.5], ["fooled", 1]]) { M.feel(m, w, p); for (let i = 0; i < 40; i++) M.tick(m, D, { st: "idle", hp: 0.4, foe: 0.7, stam: 0.1, guard: 0, breath: 1, gap: 120 }); for (const k in m.v) assert(Number.isFinite(m.v[k]), t + " " + w + " " + k); } }
});
  test("every ending can be reached", endings); console.log("CHECKS " + n);
} else {
  skip = false; const { execFile } = require("child_process");
  const queue = [...[1, 2, 3].map((i) => ["--part", i + "/3"]), ...RUNS], res = []; let live = 0, failed = 0;
  const next = () => { while (live < Math.max(1, require("os").cpus().length) && queue.length) { const [c, s] = queue.shift(); live++; const unit = c === "--part", args = unit ? [c, s] : ["--career", c, s]; if (process.argv.includes("-v")) args.push("-v"); execFile(process.execPath, [__filename, ...args], (e, out, err) => { live--; if (e) { failed = 1; console.error("career " + c + " failed\n" + err); } else if (unit) { n += +/CHECKS (\d+)/.exec(out)[1]; if (process.argv.includes("-v")) console.log(out.trim()); } else res.push(JSON.parse(out.trim().split("\n").pop())); if (!queue.length && !live) finish(); else next(); }); } };
  const finish = () => {
    if (failed) process.exit(1);
    if (process.argv.includes("-v")) res.forEach((r) => console.log("  ", JSON.stringify(r)));
    const f = res.map((r) => r.free).filter((x) => x !== null);
    assert(f.length >= 5, "most careers reach freedom"); f.forEach((d) => assert(d > 45 && d < 420, "freedom on day " + d)); assert(res.every((r) => r.lvl >= 8)); assert(res.some((r) => r.marks.gate));
    test("a look survives a save, and nobody can wear what is not theirs", () => {
  const G = GL.newGame({ seed: 5, cls: "murmillo", origin: "gaul", name: "Look", nick: "the Tested" }); assert(G.me.ep === "the Tested");
  G.me.look.hs = "braid"; const back = JSON.parse(JSON.stringify(G)); GL.settle && GL.settle(back); assert.strictEqual(back.me.look.hs, "braid");
  for (const [k, list] of Object.entries(GL.Style.L)) for (const x of list) assert(x[0] && x[1], k + ": a piece without a name");
  assert(Object.values(GL.Style.L).flat().some((x) => x[2] && !GL.Style.has("title", x[0])), "something is left to earn");
});
require("vm").runInThisContext(require("fs").readFileSync(require("path").join(__dirname, "../js/render/scars.js"), "utf8"));
test("scars keep clear of each other, on any body", () => {
  const S = GL.Scars, sizes = ["s", "m", "l"], kinds = [["cut"], ["ragged"], ["stitch"], ["stab"], ["burn"]];
  for (const id of GL.Style.L.scar.map((x) => x[0])) assert(Object.values(S.IDS).flat().includes(id), id + " has a place on the body");
  for (const part of Object.keys(S.IDS)) for (const fem of [false, true]) for (const z of sizes) for (const [k] of kinds) { const sc = S.IDS[part].filter((x) => x !== "old"), scx = {}; sc.forEach((x) => (scx[x] = { k, z })); const L = S.layout(part, { sc, scx, face: 3 }, fem); assert.strictEqual(L.length, sc.length); for (const q of L) assert(q.p.every(Number.isFinite) && q.p[3] > 1); if (k === "cut" && z === "m") assert(L.every((q) => q.sc > 0), part + ": scars run into each other: " + L.filter((q) => q.sc <= 0).map((q) => q.id)); }
  const G = GL.newGame({ seed: 6, cls: "murmillo", origin: "gaul", name: "Scar", nick: "" }); G.me.look.sc = ["chest"]; delete G.me.look.scx; const back = JSON.parse(JSON.stringify(G)); GL.settle && GL.settle(back); assert.deepStrictEqual(back.me.look.sc, ["chest"]);
  assert(S.age({ d: G.day }) > S.age({ d: G.day - 40 }) && S.age({ d: G.day - 40 }) > S.age({ d: G.day - 200 }), "a scar fades");
});
console.log("Gladiator: " + n + " checks and " + res.length + " full careers passed");
  };
  next();
}
