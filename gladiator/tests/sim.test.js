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
    if (Array.isArray(x)) { assert(x[0] === "" || x[0] === "me" || GL.NPCS[x[0]] || GL.FAMOUS.some((f) => f.id === x[0]), id + ": unknown speaker " + x[0]); assert(!/\{(?!name|home|city|class)/.test(x[1])); i++; continue; }
    if (x.c) { const ok = x.c.filter((c) => (!c.if || c.if(G)) && (!c.need || (G.money >= (c.need.money || 0) && G.inf >= (c.need.inf || 0)))); assert(ok.length, id + ": no available choice"); const c = GL.R.pick(ok); GL.fx(c.fx); i = c.go ? go(c.go) : i + 1; if (log) log.push(id + ">" + c.t); continue; }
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
    GL.World.day().forEach(([k, a]) => { if (k === "event") { if (GL.Events.load(a)) { const c = GL.Events.ctx.e.c.map((x, i) => [x, i]).filter(([x]) => (!x.if || x.if(G, GL.Events.ctx.f)) && (!x.need || (G.money >= (x.need.money || 0) && G.inf >= (x.need.inf || 0)))); if (c.length) { const r = GL.Events.choose(GL.R.pick(c)[1]); assert(!/\{/.test(r.text), "unfilled token: " + r.text); marks.events = (marks.events || 0) + 1; } } } });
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

if (!process.argv.includes("--career")) {
const setup = (seed, cls = "murmillo") => { const G = GL.newGame({ seed, cls, origin: "dacia", name: "T" }); G.flags.oath = 1; G.phase = "free"; GL.addXp(G.me, 5000); GL.autoSkill(G.me); return G; };
const pair = (o = {}, a = {}, b = {}) => GL.Engine.create({ fighters: [{ f: GL.makeFighter({ lvl: 8, ...a }), team: 0, ctrl: "human" }, { f: GL.makeFighter({ lvl: 8, ...b }), team: 1, ctrl: "x" }], seed: 5, intro: 0, ...o });
test("knockdowns: tapping gets you up sooner, a dodge rolls clear, nobody is felled twice in a row", () => {
  setup(3); const up = (tap) => { const g = pair(), h = g.list[0]; h.state = "floor"; h.t = 0; h.dur = 1.15; h.lieT = 0; let n = 0; while (h.state === "floor" && n++ < 200) GL.Engine.step(g, 1 / 60, tap && n % 8 === 0 ? { mx: 0, mz: 0, press: tap } : { mx: 0, mz: 0 }); return [n / 60, h.state, h.safe]; };
  const slow = up(), fast = up("light"), roll = up("dodge"); assert(slow[0] > 1.1 && slow[0] < 1.2, "slow " + slow); assert(fast[0] < 0.75, "fast " + fast); assert(fast[2] > 0, "no protection on rising"); assert.strictEqual(roll[1], "dodge"); assert(roll[0] < 0.5);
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
  assert(D.unequip(G.me, "weapon"), "never empty-handed"); assert.strictEqual(D.unequip(G.me, "head"), null); const h = G.inv[G.inv.length - 1]; assert.strictEqual(D.equip(G.me, h.id), null); assert.strictEqual(G.me.gear.head.id, h.id);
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
  const seen = new Set();
  for (let seed = 1; seed < 60; seed++) {
    const G = GL.newGame({ seed, cls: "thraex" }), V = GL.Rival; G.flags.oath = 1; G.phase = "free"; G.me.w = 2; G.me.lvl = 6; G.money = 9000; let guard = 0;
    while (guard++ < 400 && !(G.riv && (G.riv.st === 99 || G.riv.n > 2))) {
      G.day++; const k = V.day(); if (k) { const c = GL.Events.load(k); assert(c, k); seen.add(c.e.id); assert(!/[{}]/.test(GL.Events.text(c.e.text)), c.e.id); const l = c.e.c.map((x, i) => i).filter((i) => !c.e.c[i].if || c.e.c[i].if(G, c.f)), r = GL.Events.choose(l[(seed + guard) % l.length]); assert(r.text && !/[{}]/.test(r.text), c.e.id); }
      const m = G.offers.find((x) => x.riv); if (m) { G.me.cond = 100; G.me.inj = []; GL.Bouts.accept(m, "me"); GL.Bouts.apply(m, GL.Bouts.quick(m), { verdict: seed % 5 ? "spare" : "kill" }); }
    }
    assert(guard < 400, "stuck at stage " + JSON.stringify(G.riv));
  }
  ["rivmeet", "rivlost", "rivwon", "rivcold", "rivwarm", "rivlast", "rivfriend", "rivend", "rivkin"].forEach((k) => assert(seen.has(k), k + " never happens"));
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

function endings() { GL.G = GL.newGame({ seed: 3 }); const G = GL.G; G.phase = "free"; G.human = 50; G.inf = 200; GL.School.found("capua", "X"); const c = GL.SCENES.legend.s.find((x) => x.c).c; assert(c.every((x) => !x.if || x.if(G))); c.forEach(() => { delete G.flags.ended; playScene("legend"); assert(G.flags.ended); }); }
const RUNS = [["murmillo", 11], ["retiarius", 22], ["dimachaerus", 33], ["thraex", 44], ["hoplomachus", 55], ["secutor", 66]];
const DAYS = 480, arg = process.argv.indexOf("--career");
if (arg > 0) {
  skip = false;
  const r = career(+process.argv[arg + 2], DAYS, process.argv[arg + 1], []), G = GL.G;
  test("rival houses change on their own", () => { assert(G.houses.every((h) => h.roster.length >= 3)); assert(G.houses.reduce((n, h) => n + h.w, 0) > 100); assert(Object.values(G.titles).every((x) => x)); });
  test("saves round-trip", () => { const a = JSON.stringify(GL.G); GL.slot = 2; assert(GL.Save.write(2)); GL.G = null; assert(GL.Save.load(2)); const b = JSON.parse(JSON.stringify(GL.G)); delete b.rs; const c = JSON.parse(a); delete c.rs; assert.deepStrictEqual(b, c); assert(a.length < 900000, "save is " + a.length); GL.World.day(); GL.Save.import(GL.Save.export()); assert.throws(() => GL.Save.import("{}")); });
  const M = G.me; console.log(JSON.stringify({ cls: M.cls, free: r.freeDay, lvl: M.lvl, rec: M.w + "-" + M.l, money: G.money, rep: Math.round(G.rep), fame: Math.round(G.fame), crew: GL.crew().length, marks: r.marks }));
} else if (!lead) {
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
