/* Gladiator · sim/roads.js: the Cup of Three, fought by three of your own people at once, and what becomes of the other one: the
   rival of your first years, who comes back with a school of their own. No DOM. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, W = GL.World, D = GL.Deeds, S = GL.School, V = GL.Rival, G_ = () => GL.G, avg = (l) => l.reduce((n, f) => n + GL.power(f), 0) / l.length, busy = (id) => G_().booked.some((m) => m.who === id || m.ally === id || (m.foes || []).includes(id));

  /* ================= the Cup of Three ================= */
  const C3 = (GL.Trio = {}); C3.ROUND = ["The first round", "The semi-final", "The final"];
  C3.men = () => { const G = G_(); return G.schools.length ? [G.me, ...GL.crew().filter((f) => f.id !== "me")].filter((f) => GL.fit(f) && f.cond >= 40) : []; };
  C3.fee = (c = G_().city) => 120 * GL.CITIES[c].tier; C3.prize = (c = G_().city) => { const t = GL.CITIES[c].tier; return [0, 260 * t, 700 * t, 1900 * t]; };
  C3.no = () => { const G = G_(); return !G.schools.length ? "You need a school of your own." : D.cool("trio", 14) ? "The benches are being mended. Again " + U.inDays(D.cool("trio", 14)) + "." : C3.men().length < 3 ? "You need three people who are fit to fight." : G.ap < 2 ? "You need two hours." : G.money < C3.fee() ? "The entry costs " + U.hs(C3.fee()) + "." : ""; };
  /* three from one house, as near to a wanted strength as the house has them */
  const three = (aim, not) => { const G = G_(); return G.houses.filter((h) => !not.includes(h.id)).map((h) => { const l = h.roster.map(GL.F).filter((f) => f && !f.dead && GL.fit(f) && f.id !== "orcus" && !busy(f.id)).sort((a, b) => Math.abs(GL.power(a) - aim) - Math.abs(GL.power(b) - aim)).slice(0, 3); return { h: h.id, l, d: l.length < 3 ? 1e9 : Math.abs(avg(l) - aim) }; }).filter((x) => x.l.length === 3).sort((a, b) => a.d - b.d)[0]; };
  C3.enter = (ids) => {
    const G = G_(), no = C3.no(); if (no) return { no }; const men = ids.map(GL.F); if (men.length !== 3 || new Set(ids).size !== 3) return { no: "Choose three." }; const p = avg(men), k = GL.DIFF[G.diff].foe, foes = [], not = []; for (const q of [0.8, 0.88, 0.95]) { const t = three(p * q * k, not); if (!t) break; not.push(t.h); foes.push({ h: t.h, l: t.l.map((f) => f.id), q: Math.min(1, (p * q * k) / avg(t.l)) }); }
    if (foes.length < 3) return { no: "Too few schools have sent anybody." }; GL.pay(-C3.fee(), "Entry: the Cup of Three", "venue"); (G.cd = G.cd || {}).trio = G.day; G.ap = Math.max(0, G.ap - 2); return { t: { c: G.city, men: ids.slice(), foes, r: 0, hp: Object.fromEntries(ids.map((i) => [i, 1])), out: [] } };
  };
  C3.config = (t, ctrl) => {
    const G = G_(), f = t.foes[t.r], list = t.men.map((id) => ({ f: GL.F(id), team: 0, hpFrac: t.hp[id], ctrl: id === "me" ? ctrl : undefined })); list.sort((a, b) => (b.f.id === "me" ? 1 : 0) - (a.f.id === "me" ? 1 : 0));
    f.l.forEach((id) => { const x = { ...GL.F(id), bonus: GL.Bouts.soft(f.q) }; list.push({ f: x, team: 1 }); }); return { fighters: list, limit: 170, seed: (G.seed + G.day * 389 + t.r * 17) >>> 0 };
  };
  /* what the sand decided. g: the finished engine */
  C3.after = (t, g) => {
    const won = g.winner === 0, f = t.foes[t.r], B = GL.Bouts; g.list.filter((x) => x.team === 0 && x.src).forEach((x, i) => { const a = GL.F(x.src.id), b = GL.F(f.l[i % 3]), q = Math.max(0, x.hp / x.st.maxHp); if (a && b) { B.elo(a, b, won, 0.6); GL.addXp(a, 26 + b.lvl * 3); if (won) a.w++; else a.l++; } t.hp[x.src.id] = Math.min(1, Math.max(0.34, q + 0.42)); if (x.state === "down" && R.chance(0.16)) { const j = a && GL.injure(a, R.pick(["arm", "legs", "torso"]), 1); if (j) t.out.push((a.id === "me" ? "You: " : a.name + ": ") + j.name.toLowerCase()); } });
    if (won) t.r++; t.won = won; t.over = !won || t.r > 2; return won;
  };
  C3.quick = (t) => C3.after(t, GL.Engine.auto(C3.config(t, "ai")));
  C3.end = (t) => {
    const G = G_(), n = t.r, T = GL.CITIES[t.c].tier, pay = C3.prize(t.c)[n], men = t.men.map(GL.F).filter(Boolean), out = [...t.out]; if (pay) out.push(...GL.fx({ money: pay, why: "The Cup of Three, " + GL.CITIES[t.c].name, cat: "arena" }));
    men.forEach((f, i) => { f.cond = U.clamp(f.cond - 14 - n * 6, 5, 100); f.lastFight = G.day; f.morale = U.clamp(f.morale + (n > 2 ? 10 : n ? 3 : -4), 0, 100); if (GL.addPop && f.id !== "me") GL.addPop(f, n * 3); men.slice(i + 1).forEach((o) => GL.bond(f, o, 3 + n * 3)); }); G.st.trioRounds = (G.st.trioRounds || 0) + n; if (n) out.push(...GL.fx({ fame: n * (2 + T), rep: n > 2 ? 6 + T : n })); if (n > 2) { G.st.trios = (G.st.trios || 0) + 1; G.st.teamWins++; const l = men.map((f) => (f.id === "me" ? G.me.name : f.name)); GL.news(l.slice(0, 2).join(", ") + " and " + l[2] + " have won the Cup of Three at " + GL.CITIES[t.c].name + ".", "title"); men.forEach((f) => GL.hist(f, "Won the Cup of Three at " + GL.CITIES[t.c].name + ".")); }
    GL.Ach.check(); return { n, out, text: n > 2 ? "Three names on one cup. It is an awkward shape for sharing, and nobody wants to put it down first." : n === 2 ? "One more, and it would have been yours. They sit against the wall, all three, and nobody wants to be the first to get up." : n === 1 ? "One round further than the bookmakers said. The bookmakers do not apologize." : "It is over before the sausages are warm. On the way home somebody begins to laugh, and then all three of them do." };
  };

  /* ================= the other one, years later ================= */
  const st2 = (n) => { const r = G_().riv2; r.st = n; r.t = G_().day; }; V.two = () => G_().riv2 || null; V.f2 = () => { const r = G_().riv2; return (r && GL.F(r.id)) || null; };
  const WAIT = { 1: 12, 2: 9, 4: 7, 5: 24, 6: 20, 8: 2 };
  V.day2 = () => {
    const G = G_(), r = G.riv; if (!G.riv2) {
      const f = r && r.st === 99 && V.f(); if (!f || f.dead || !G.schools.length || G.day - r.t < 26 || G.travel) return null; if (GL.isMine(f.id)) return null;
      const h = G.houses.filter((x) => x.id !== "corvinus" && x.id !== "magnus" && !G.flags["lost_" + GL.houseDef(x.id).city]).sort((a, b) => a.rep - b.rep)[0]; if (!h) return null; G.houses.forEach((x) => { x.roster = x.roster.filter((id) => id !== f.id); }); f.house = null; f.status = "free"; delete f.rival; G.riv2 = { id: f.id, name: f.name, house: h.id, st: 1, t: G.day, h: G.flags.rivFriend ? -10 : 15 }; h.rep += 22; return "r2door|" + f.id + "||" + h.id + "|";
    }
    const q = G.riv2, f = V.f2(); if (!f || f.dead || q.st > 90) { if (q.st < 90) q.st = 99; return null; } if (G.travel || G.day - q.t < (WAIT[q.st] || 0)) return null; const k = { 1: "r2bid", 2: "r2dare", 4: q.won ? "r2lost" : "r2won", 5: "r2debt", 6: "r2last", 8: "r2end" }[q.st]; if (!k) return null;
    if (q.st === 1) { const b = GL.crew().filter((x) => x.id !== "me" && !busy(x.id)).sort((x, y) => GL.power(y) - GL.power(x))[0]; if (!b) { q.t = G.day; return null; } q.best = b.id; return "r2bid|" + f.id + "|" + b.id + "|" + q.house + "|"; } return k + "|" + f.id + "||" + q.house + "|";
  };
  const day = V.day; V.day = () => day() || V.day2(); V.next2 = st2;
  /* three of yours against three of theirs, over an old quarrel */
  V.grudge = () => { const q = G_().riv2; return q && q.st === 3 ? q : null; };
  V.grudgeNo = () => { const G = G_(); return !V.grudge() ? "Nobody has asked." : C3.men().length < 3 ? "You need three people who are fit to fight." : G.ap < 2 ? "You need two hours." : ""; };
  V.grudgeStart = (ids) => { const G = G_(), q = V.grudge(), no = V.grudgeNo(); if (no) return { no }; const p = avg(ids.map(GL.F)), t = (() => { const l = GL.house(q.house).roster.map(GL.F).filter((f) => f && !f.dead && GL.fit(f) && f.id !== "orcus").sort((a, b) => Math.abs(GL.power(a) - p) - Math.abs(GL.power(b) - p)).slice(0, 2); return l; })(), f = V.f2(); let n = 0; while (f.lvl < G.me.lvl && n++ < 60) GL.addXp(f, GL.xpNeed(f.lvl)); f.inj = []; f.cond = 100; f.gear = { ...GL.gearFor(f.cls, f.lvl, GL.tasteOf(f)) }; while (t.length < 2) { const x = GL.Bouts.stranger(G.me, p); x.temp = 1; G.fighters[x.id] = x; t.push(x); }
    G.ap = Math.max(0, G.ap - 2); const l = [f, ...t]; return { t: { c: G.city, grudge: 1, men: ids.slice(), foes: [{ h: q.house, l: l.map((x) => x.id), q: Math.min(1, (p * 0.98 * GL.DIFF[G.diff].foe) / avg(l)) }], r: 0, hp: Object.fromEntries(ids.map((i) => [i, 1])), out: [] } }; };
  V.grudgeEnd = (t) => { const G = G_(), q = G.riv2, won = !!t.won, out = [...t.out]; q.won = won ? 1 : 0; st2(4); t.men.map(GL.F).filter(Boolean).forEach((f) => { f.cond = U.clamp(f.cond - 20, 5, 100); f.lastFight = G.day; }); GL.house(q.house).rep = Math.max(0, GL.house(q.house).rep + (won ? -10 : 12)); out.push(...GL.fx(won ? { money: 1200, why: "A bet between owners", cat: "bets", rep: 14, fame: 15 } : { money: -600, why: "A bet between owners", cat: "bets", rep: -4 })); if (won) G.st.teamWins++; GL.Ach.check(); return { won, out, text: won ? q.name + " walks across the sand, looks at the three of yours, and then at you. “I would have picked the same three,” says " + q.name + "." : q.name + " helps your people up, one after another, before anybody else can. “Same time next year?”" }; };
  /* the very last one, with wooden swords and nobody watching */
  V.dawn = () => { const q = G_().riv2; return q && q.st === 7 ? V.f2() : null; };
  V.dawnEnd = (won) => { const G = G_(), q = G.riv2; q.dawn = won ? 1 : 0; st2(8); G.flags.rivOld = 1; return { t: won ? "Seven to something. You both stop counting at the same moment, because neither of you can breathe. “Again,” says " + q.name + ", lying down." : q.name + " wins, and is so surprised that the wooden sword ends up in the horse trough. “All this time,” says " + q.name + ". “I knew that it would work.”", out: GL.fx({ morale: 14, xp: 120, attr: { tec: 1 } }) }; };
  if (GL.Life) { const next = GL.Life.next; GL.Life.next = () => { const n = next(); if (!["endday", "open:arena:me", "open:training:drill"].includes(n.go)) return n; const G = G_(); if (V.dawn() && G.ap > 0) return { t: "One more with " + q_(), why: "Before anybody is up. Wooden swords.", go: "dawn", b: "Go" }; if (V.grudge() && !V.grudgeNo()) return { t: "Three against three", why: q_() + " is waiting for your answer.", go: "trio", b: "Go" }; return n; }; } const q_ = () => G_().riv2.name;
  const wd = W.day; W.day = () => { const s = wd(), G = G_(); if (G.schools.length && !G.travel && !G.flags.trioTold && C3.men().length > 3 && !C3.no()) { G.flags.trioTold = 1; s.push(["note", "There is a cup for teams of three. Ask at the square."]); } return s; };
  void S;
})(globalThis.GL);
