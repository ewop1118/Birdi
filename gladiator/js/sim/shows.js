/* Gladiator · sim/shows.js: what happens around an arena that belongs to you. The other owners have rings of their own and want the
   same crowd; people work for you there; market days have bouts you can sit and watch; and once a year somebody reads out names. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, E = GL.Empire, B = GL.Bouts, Sh = (GL.Shows = {}), G_ = () => GL.G, cl = (n) => U.clamp(n, 0, 100), name = (h) => GL.houseDef(h).name;
  const cool = (k, n) => { const c = (G_().cd || {})[k]; return c === undefined ? 0 : Math.max(0, c + n - G_().day); }, mark = (k) => { (G_().cd = G_().cd || {})[k] = G_().day; };

  /* ================= the people who work there ================= */
  Sh.folk = (c) => E.ven(c).folk || {};
  Sh.wage = (c) => Object.keys(Sh.folk(c)).reduce((n, k) => n + (Sh.folk(c)[k] ? Math.round(GL.FOLK[k].cost * (0.6 + GL.CITIES[c].tier * 0.4)) : 0), 0);
  Sh.hire = (c, k) => { const v = E.ven(c), f = (v.folk = v.folk || {}); f[k] = f[k] ? 0 : 1; return null; };

  /* ================= the rings of the other owners ================= */
  Sh.rings = () => { const G = G_(); if (!G.rv) { G.rv = {}; Object.keys(GL.RINGS).forEach((h) => { G.rv[h] = { rep: 18 + Math.round(GL.houseDef(h).str * 1.6), fmt: "pairs", push: 0, weak: 0, truce: 0 }; }); } return G.rv; };
  Sh.open = (h) => { const r = Sh.rings()[h], c = GL.RINGS[h].c; return !!r && !r.gone && !G_().flags["lost_" + c]; };
  const near = (a, b) => [1, 0.5, 0.25][GL.travelDays(a, b)] || 0;
  /* who takes people away from your gate in city c, and how many: a share of all the seats */
  Sh.press = (c) => {
    const G = G_(), v = E.ven(c), l = Object.keys(GL.RINGS).filter(Sh.open).map((h) => { const r = Sh.rings()[h]; return { h, n: r.truce > G.day ? 0 : r.rep * near(GL.RINGS[h].c, c) * (r.weak > G.day ? 0.5 : 1) * (r.push > G.day ? 1.6 : 1) }; }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n), t = l[0];
    return t ? { h: t.h, k: +U.clamp((t.n - v.rep * 0.4) * 0.0019, 0, 0.13).toFixed(3) } : { h: null, k: 0 };
  };
  Sh.foes = (c) => Object.keys(GL.RINGS).filter((h) => Sh.open(h) && near(GL.RINGS[h].c, c)).sort((a, b) => near(GL.RINGS[b].c, c) * Sh.rings()[b].rep - near(GL.RINGS[a].c, c) * Sh.rings()[a].rep);
  Sh.cost = (k, h) => { const T = GL.CITIES[GL.RINGS[h].c].tier; return { crier: 160 * T, act: 380 * T, buy: Math.round(GL.School.arenaCost(GL.RINGS[h].c) * 0.0065) * 100 }[k] || 0; };
  Sh.no = (k, h) => {
    const G = G_(), r = Sh.rings()[h], n = Sh.cost(k, h); if (!Sh.open(h)) return "Their gates are shut."; if (!G.arenas.length) return "You need an arena of your own.";
    if (k === "truce") return r.truce > G.day ? "You are at peace, for " + U.plural(r.truce - G.day, "more day") + "." : GL.house(h).att < -45 ? "They will not sit at a table with you." : G.inf < 12 ? "You need 12 influence." : "";
    if (k === "buy") return r.rep > 22 ? "They are doing too well to sell. Bring their name below 22." : G.money < n ? "You need " + U.hs(n) + "." : "";
    if (k === "three") return G.tri ? "One at a time." : (G.stage || 0) < 4 ? "For the owner of a successful school." : cool("three" + h, 24) ? "They want a rest. Again " + U.inDays(cool("three" + h, 24)) + "." : GL.crew().filter(GL.fit).length < 3 ? "You need three fit fighters." : G.money < Sh.stake(h) ? "You need " + U.hs(Sh.stake(h)) + "." : "";
    return cool(k + h, 16) ? "Too soon. Again " + U.inDays(cool(k + h, 16)) + "." : G.money < n ? "You need " + U.hs(n) + "." : "";
  };
  Sh.do = (k, h, c) => {
    const G = G_(), no = Sh.no(k, h), r = Sh.rings()[h], v = E.ven(c), q = GL.house(h), n = Sh.cost(k, h), T = name(h); if (no) return { no };
    const att = (x) => { q.att = U.clamp(q.att + x, -100, 100); }; mark(k + h);
    if (k === "truce") { GL.addInf(-12); r.truce = G.day + 40; r.push = 0; att(8); return { t: "You meet halfway, at a table with one leg shorter than the others. You agree on days, on prices, and on the leg.", out: ["No quarrel over the crowd for 40 days", "−12 influence"] }; }
    GL.pay(-n, { crier: "Criers sent to ", act: "Hired away from ", buy: "Bought the ring of " }[k] + T, k === "buy" ? "build" : "venue");
    if (k === "crier") { r.rep = cl(r.rep - 7); v.rep = cl(v.rep + 3); att(-8); return { t: "Your people stand at their gate and read your program aloud. They have better voices, and a drum.", out: [T + ": −7 reputation", "+3 for your arena"] }; }
    if (k === "act") { const bad = R.chance(0.25); r.weak = G.day + 24; r.rep = cl(r.rep - 4); att(-14); if (bad) GL.fx({ rep: -5 }); return { t: bad ? "Their fire-eater comes over the wall at night with everything he owns, and sets light to the wall. Everybody knows by breakfast." : "Their best act now eats at your table. Nobody is quite sure when it happened.", out: ["They draw half as many people for 24 days", ...(bad ? ["−5 reputation"] : [])] }; }
    const city = GL.RINGS[h].c; r.gone = 1; att(-10); G.st.rings = (G.st.rings || 0) + 1; GL.news(G.me.name + " has bought " + GL.RINGS[h].n + ", and " + T + " has gone home.", "title");
    if (G.arenas.includes(city) || city === "rome") { v.rep = cl(v.rep + 12); return { t: "You buy the ring, and close it. The benches go to your own arena, and so do the people who sat on them.", out: ["One rival fewer", "+12 for your arena"] }; }
    G.arenas.push(city); E.ven(city).rep = Math.max(20, r.rep); GL.Ach.check(); return { t: "They hand you the keys, a list of debts, and a goat that nobody had mentioned.", out: ["The arena at " + GL.CITIES[city].name + " is yours"] };
  };

  /* once a week the others make their own plans */
  Sh.week = () => {
    const G = G_(), J = Sh.rings(); Object.keys(GL.RINGS).filter(Sh.open).forEach((h) => {
      const r = J[h], q = GL.house(h), aim = U.clamp(16 + GL.houseDef(h).str * 1.5 + q.rep * 0.12, 20, 82); r.rep = cl(r.rep + (aim - r.rep) * 0.035 + R.n() * 1.6); if (R.chance(0.2)) r.fmt = R.pick(["blunt", "pairs", "hunt", "troops", "myth"]);
      const mine = G.arenas.filter((c) => near(GL.RINGS[h].c, c)); if (!mine.length || r.truce > G.day || r.push > G.day || q.att > 25) return; const c = R.pick(mine), v = E.ven(c), C = GL.CITIES[c].name, p = 0.09 + Math.max(0, -q.att) / 500; if (!R.chance(p)) return;
      const how = R.pick(v.cry > 1 ? ["free", "words", "voice"] : ["free", "words"]), T = name(h);
      if (how === "free") { r.push = G.day + 16; r.rep = cl(r.rep + 3); GL.news(T + " lets everybody in for nothing, for two weeks.", "school"); GL.toast(T + " is giving seats away near " + C + ".", "bad"); }
      else if (how === "words") { v.rep = cl(v.rep - 4); GL.news("Somebody has written on every wall in " + C + " that your lions are painted dogs.", "school"); GL.toast(T + " is telling stories about your arena in " + C + ".", "bad"); }
      else { v.cry = 1; GL.news(T + " has hired away the voice of your arena in " + C + ".", "school"); GL.toast("Your herald in " + C + " now works for " + T + ".", "bad"); }
    });
  };

  /* ================= three against three: school against school, best of three ================= */
  Sh.stake = (h) => Math.round((800 + GL.house(h).rep * 18) / 50) * 50;
  Sh.three = (h, c, who) => { const G = G_(), no = Sh.no("three", h), n = Sh.stake(h); if (no) return no; who = [...new Set(who)].filter((x) => GL.F(x) && GL.isMine(x) && x !== "me" && GL.fit(GL.F(x))); if (who.length !== 3) return "Choose three."; mark("three" + h); GL.pay(-n, "Stake: three bouts against " + name(h), "arena"); G.tri = { h, c, n, who, day: G.day + 6 }; GL.news(GL.school().name + " meets " + name(h) + " at " + GL.CITIES[c].name + ": three bouts, one winner.", "title"); return null; };
  Sh.triDraw = () => {
    const G = G_(), q = G.tri, spare = GL.crew().filter((f) => GL.fit(f) && !q.who.includes(f.id)).sort((a, b) => b.elo - a.elo), mine = q.who.map((id) => { const f = GL.F(id); return f && GL.isMine(id) && GL.fit(f) ? f : spare.shift() || null; }), used = [];
    const foes = mine.map((f) => { const l = GL.house(q.h).roster.map(GL.F).filter((x) => x && GL.fit(x) && x.id !== "orcus" && !x.rival && !used.includes(x)); const o = l.sort((a, b) => (f ? Math.abs(a.elo - f.elo - 30) - Math.abs(b.elo - f.elo - 30) : 0))[0] || null; if (o) used.push(o); return o; });
    return { q, a: mine.map((f) => f && f.id), b: foes.map((f) => f && f.id), n: Object.fromEntries([...mine, ...foes].filter(Boolean).map((f) => [f.id, f.name])), won: [], s: [0, 0] };
  };
  Sh.over = (t) => Math.max(...t.s) > 1 || t.won.length > 2;
  /* bout i. first: did yours win? Left out, chance decides. A side with nobody to send loses the bout */
  Sh.triBout = (t, first) => { const i = t.won.length, a = GL.F(t.a[i]), b = GL.F(t.b[i]); let w; if (!a || !b) w = !!a; else { w = first === undefined ? R.chance(GL.odds(a, b)) : first; Sh.score(a, b, w, t.q.c); if (w) G_().st.teamWins++; } t.won.push(w); t.s[w ? 0 : 1]++; return w; };
  Sh.triEnd = (t) => {
    const G = G_(), q = t.q, won = t.s[0] > t.s[1], h = GL.house(q.h), r = Sh.rings()[q.h], v = E.ven(q.c), s = GL.school(), out = []; G.tri = null; (G.duel = G.duel || {})[q.h] = (G.duel[q.h] || 0) + (won ? 1 : -1);
    if (won) { GL.pay(q.n * 2, "Three bouts against " + name(q.h), "arena"); h.money = Math.max(0, h.money - q.n); h.rep = Math.max(5, h.rep - 10); if (r) r.rep = cl(r.rep - 14); if (s) s.rep += 12; v.rep = cl(v.rep + 8); G.st.threes = (G.st.threes || 0) + 1; out.push("+" + U.hs(q.n * 2), "+8 for your arena", ...GL.fx({ fame: 30, rep: 8 })); }
    else { h.money += q.n; h.rep += 8; if (r) r.rep = cl(r.rep + 6); v.rep = cl(v.rep + 2); out.push("−" + U.hs(q.n), ...GL.fx({ fame: 6 })); }
    GL.news((won ? GL.school().name + " beat " + name(q.h) : name(q.h) + " beat " + GL.school().name) + " by " + Math.max(...t.s) + " bouts to " + Math.min(...t.s) + " at " + GL.CITIES[q.c].name + ".", "title"); GL.Ach.check(); return { won, out };
  };

  /* ================= a seat of your own on market day ================= */
  Sh.score = (a, b, w, c) => { const x = w ? a : b, o = w ? b : a; B.elo(a, b, w, 1); x.w++; o.l++; E.rec(x, o, 1, c); E.rec(o, x, 0, c); GL.addXp(x, 40 + o.lvl * 3); GL.addXp(o, 20); if (R.chance(0.14)) GL.injure(o, R.pick(["arm", "legs", "torso"]), 1); return x; };
  /* now and then a guild or a priest wants one kind of show, and pays when it has been seen twice */
  Sh.want = () => { const G = G_(), q = G.ask; return q && q.until >= G.day && G.arenas.includes(q.c) ? q : null; };
  const asked = (c) => { const G = G_(), q = Sh.want(); if (!q || q.c !== c || E.ven(c).fmt !== q.fmt || --q.left > 0) return; G.ask = null; GL.pay(q.pay, GL.ASKS[q.who][0] + " paid for " + GL.FORMATS[q.fmt].name.toLowerCase(), "arena-own"); const v = E.ven(c); v.rep = cl(v.rep + 5); GL.addInf(3); G.st.asks = (G.st.asks || 0) + 1; GL.toast(GL.ASKS[q.who][0] + " saw what they wanted, and paid " + U.hs(q.pay) + ".", "good"); };
  const wish = () => { const G = G_(); if (Sh.want() || !G.arenas.length || !R.chance(0.3)) return; const c = R.pick(G.arenas), v = E.ven(c), l = Object.keys(GL.FORMATS).filter((k) => k !== v.fmt && (GL.FORMATS[k].stage || 0) <= (G.stage || 0)), fmt = R.pick(l), T = GL.CITIES[c].tier; G.ask = { c, fmt, left: 2, who: R.i(0, GL.ASKS.length - 1), until: G.day + 30, pay: Math.round((160 * T + GL.FORMATS[fmt].cost * (0.7 + T * 0.35)) / 10) * 10 }; GL.toast(GL.ASKS[G.ask.who][0] + " would pay for " + GL.FORMATS[fmt].name.toLowerCase() + " in " + GL.CITIES[c].name + ".", "quest"); };

  /* ================= the end of a career ================= */
  Sh.retireNo = (f) => (f.id === "me" || !GL.isMine(f.id) ? "Not one of yours." : f.status === "slave" ? "Give them their freedom first." : (f.w || 0) < 8 && f.age < 34 ? "Too young, and too few wins. Eight, or 34 years." : G_().booked.some((m) => m.who === f.id || m.ally === f.id) || (G_().tri && G_().tri.who.includes(f.id)) || (G_().cup && G_().cup.who.includes(f.id)) ? "They still have a fight arranged." : "");
  Sh.pension = (f) => Math.round((150 + f.lvl * 45 + (f.w || 0) * 12) / 10) * 10;
  /* stay on as a trainer, or go home with money and a name on the wall */
  Sh.retire = (f, how) => {
    const G = G_(), no = Sh.retireNo(f), n = Sh.pension(f), s = G.schools.find((x) => x.roster.includes(f.id)); if (no) return { no }; if (how !== "stay" && G.money < n) return { no: "You need " + U.hs(n) + "." }; const out = [], titles = Object.keys(G.titles).filter((c) => G.titles[c] === f.id);
    (G.hall = G.hall || []).unshift({ name: f.name, ep: GL.fname(f), cls: f.cls, w: f.w, l: f.l, lvl: f.lvl, d: G.day, s: s.name, how: how === "stay" ? 1 : 0, titles: titles.map((c) => GL.CITIES[c].title), look: f.look, f: f.f ? 1 : 0 }); titles.forEach((c) => { G.titles[c] = null; });
    GL.School.release(f); GL.crew().forEach((x) => { x.loyalty = cl(x.loyalty + 6); x.morale = cl(x.morale + 5); }); out.push("Everybody in the yard thinks better of you"); s.rep += 4 + Math.min(10, f.lvl * 0.4);
    if (how === "stay") { const sk = f.lvl >= 14 || f.w >= 25 ? 3 : f.lvl >= 8 ? 2 : 1; s.staff.push({ id: GL.newId("h"), job: "doctor", name: f.name, skill: sk, f: f.f ? 1 : 0, cls: f.cls, wage: Math.round(GL.STAFF.doctor.wage * (0.55 + sk * 0.25)), look: { ...f.look, robe: "tunic" }, age: Math.round(f.age), was: 1 }); out.push(f.name + " is now a trainer, grade " + sk); } else { GL.pay(-n, "A farm for " + f.name, "recruit"); out.push(...GL.fx({ human: 6, fame: 8 + Math.round(f.lvl / 2) })); }
    G.st.retired = (G.st.retired || 0) + 1; GL.news(f.name + " has retired with the wooden sword, " + f.w + " won and " + f.l + " lost.", "title"); GL.Ach.check();
    return { t: how === "stay" ? "You hand over a wooden sword in front of the whole yard. " + f.name + " looks at it, looks at the recruits, and points it at the slowest one. “You. Again.”" : "There is a farm, two days south, with olives and a bad-tempered goat. " + f.name + " walks out of the gate, comes back for the wooden sword, and walks out again.", out };
  };
  let due = [];
  const night = E.night; E.night = (c) => { const p = night(c); asked(c); if (E.ven(c).see) due.push([c, p.men.map((f) => f.id), p.crowd]); return p; };
  /* three bouts: your own fighters first, then whoever the other schools have sent */
  Sh.card = ([c, men, crowd]) => {
    const G = G_(), v = E.ven(c), pool = R.shuffle(G.houses.flatMap((h) => h.roster).map(GL.F).filter((f) => f && GL.fit(f) && f.id !== "orcus" && !f.rival && !G.booked.some((m) => (m.foes || []).includes(f.id)) && !E.bets().card.some((b) => b.a === f.id || b.b === f.id))), take = (f) => { const o = pool.filter((x) => x.house !== f.house).sort((a, b) => Math.abs(a.elo - f.elo) - Math.abs(b.elo - f.elo))[0]; if (o) pool.splice(pool.indexOf(o), 1); return o; }, L = [];
    men.map(GL.F).filter((f) => f && GL.fit(f)).slice(0, 3).forEach((f) => { const o = take(f); if (o) L.push([f.id, o.id]); }); while (L.length < 3 && pool.length > 2) { const f = pool.pop(), o = take(f); if (o) L.push([f.id, o.id]); }
    return { c, crowd, fmt: v.fmt, L, won: [] };
  };
  Sh.bout = (t, i, first) => { const a = GL.F(t.L[i][0]), b = GL.F(t.L[i][1]), w = first === undefined ? R.chance(GL.odds(a, b)) : first; if (t.fmt !== "blunt") Sh.score(a, b, w, t.c); return (t.won[i] = w ? a.id : b.id); };
  /* the giver of the games has the last word on every bout */
  Sh.word = (t, i, k) => {
    const v = E.ven(t.c), w = GL.F(t.won[i]), o = GL.F(t.L[i].find((x) => x !== t.won[i])), T = GL.CITIES[t.c].tier, n = 40 * T, up = (x) => { v.rep = cl(v.rep + x); return (x > 0 ? "+" : "−") + Math.abs(x) + " for your arena"; };
    if (k === "purse" && G_().money >= n) { GL.pay(-n, "A purse for " + w.name + " and " + o.name, "venue"); [w, o].forEach((f) => { GL.addPop(f, 3); f.morale = cl(f.morale + 8); }); return { t: "Two purses, one for each. " + o.name + " looks at it as if it might be a mistake, and then holds it very tightly.", out: [up(2), "−" + U.hs(n)] }; }
    if (k === "crowd") { const good = R.chance(0.6); if (good) GL.addPop(w, 4); return { t: good ? "You raise one hand, and let them decide. They love being asked. They would applaud a broom." : "You ask the crowd. Half of them shout one thing and half another, and then a cushion hits a senator.", out: [up(good ? 2 : -1)] }; }
    o.morale = cl(o.morale + 5); return { t: "You nod to the loser first. It takes the crowd a moment to understand, and then they stand up.", out: ["They will remember your mercy", ...(GL.fx({ human: 1 }), [])] };
  };

  /* a day of troops, or of ships: three against three, all at once. Your own people first, then men of one school, then whoever is left */
  Sh.isTroop = (x) => ["troops", "sea"].includes(E.ven(x[0]).fmt) && Sh.troops(x) !== null;
  Sh.troops = (x) => {
    const G = G_(), [c, men, crowd] = x; if (x.t) return x.t; const busy = (f) => G.booked.some((m) => (m.foes || []).includes(f.id)) || E.bets().card.some((b) => b.a === f.id || b.b === f.id), ok = (f) => f && GL.fit(f) && f.id !== "orcus" && !f.rival && !busy(f);
    const a = men.map(GL.F).filter((f) => f && GL.fit(f)).slice(0, 3), own = a.length, by = G.houses.map((h) => h.roster.map(GL.F).filter(ok)), rest = by.flat(), near = (l, z) => l.filter((f) => !a.includes(f) && !z.includes(f)); while (a.length < 3) { const f = R.pick(near(rest, [])); if (!f) return null; a.push(f); }
    const aim = a.reduce((n, f) => n + f.elo, 0) / 3, dist = (l) => Math.abs(l.reduce((n, f) => n + f.elo, 0) / 3 - aim), full = by.map((l) => near(l, []).sort((p, q) => Math.abs(p.elo - aim) - Math.abs(q.elo - aim)).slice(0, 3)).filter((l) => l.length === 3 && !a.some((f) => f.house === l[0].house)).sort((p, q) => dist(p) - dist(q)), b = full[0] || near(rest, []).sort((p, q) => Math.abs(p.elo - aim) - Math.abs(q.elo - aim)).slice(0, 3);
    if (b.length < 3) return null; return (x.t = { c, crowd, fmt: E.ven(c).fmt, own, a: a.map((f) => f.id), b: b.map((f) => f.id), n: Object.fromEntries([...a, ...b].map((f) => [f.id, f.name])) });
  };
  Sh.troopEnd = (t, first) => {
    const a = t.a.map(GL.F), b = t.b.map(GL.F), p = a.reduce((n, f, i) => n + GL.odds(f, b[i]), 0) / 3, won = first === undefined ? R.chance(p) : first, v = E.ven(t.c), out = [], n = t.fmt === "sea" ? 4 : 2; a.forEach((f, i) => Sh.score(f, b[i], won, t.c)); v.rep = cl(v.rep + n); out.push("+" + n + " for your arena");
    if (t.own && won) { const l = a.filter((f) => GL.isMine(f.id)); l.forEach((f) => { GL.addPop(f, 5); f.morale = cl(f.morale + 6); l.forEach((o) => { if (o.id < f.id) GL.bond(f, o, 8); }); }); G_().st.teamWins++; out.push(l.map((f) => f.name).join(", ") + (l.length > 1 ? " are" : " is") + " the talk of the town"); } return { won, out };
  };
  Sh.troopWord = (t, r, k) => {
    const v = E.ven(t.c), o = (r.won ? t.b : t.a).map(GL.F), good = k === "spare" || R.chance(0.6), n = k === "spare" ? 1 : good ? 3 : -1; v.rep = cl(v.rep + n); if (k === "spare") o.forEach((f) => { f.morale = cl(f.morale + 6); });
    return { t: k === "spare" ? "You stand up for the three who lost. They get up one after another, and the last one has to be helped, by whoever knocked them down." : good ? "You cup a hand to your ear. The answer nearly takes the awning off." : "You ask the crowd. It has already gone to look for its sandals.", out: [(n > 0 ? "+" : "−") + Math.abs(n) + " for your arena", ...(k === "spare" ? GL.fx({ human: 2 }) : [])] };
  };

  /* ================= the last night of December ================= */
  const best3 = (l) => { const x = l.map(GL.F).filter(Boolean).sort((a, b) => b.elo - a.elo).slice(0, 3); return x.length < 3 ? 0 : x.reduce((n, f) => n + f.elo, 0) / 3; };
  Sh.count = () => { const G = G_(); return { day: G.day, fame: Math.round(G.fame), rep: Math.round(G.rep), w: G.me.w, l: G.me.l, team: G.st.teamWins || 0, all: GL.free() ? E.wealth().all : Math.round(G.money) }; };
  Sh.year = () => {
    const G = G_(), was = G.yr || { fame: 0, rep: 0, w: 0, l: 0, team: 0, all: 0 }, now = Sh.count(), y = U.date(G.day - 1).y, out = []; G.yr = now;
    const f = Object.values(G.fighters).concat(GL.F("me")).filter((x) => x && !x.dead && x.id !== "orcus" && (x.house || x.id === "me")).sort((a, b) => b.elo + GL.pop(b) * 6 - a.elo - GL.pop(a) * 6)[0], mine = f.id === "me" || GL.isMine(f.id);
    const hs = G.houses.map((h) => [name(h.id), best3(h.roster), 0]).concat(G.schools.map((s) => [s.name, best3(s.roster), 1])).sort((a, b) => b[1] - a[1])[0];
    const ar = Object.keys(GL.RINGS).filter(Sh.open).map((h) => [GL.RINGS[h].n, Sh.rings()[h].rep, 0]).concat(G.arenas.map((c) => ["The arena at " + GL.CITIES[c].name, E.ven(c).rep, 1])).sort((a, b) => b[1] - a[1])[0];
    GL.addPop(f, 12); if (mine) out.push(...GL.fx({ fame: 30, rep: 6 })); if (hs[2]) { out.push(...GL.fx({ fame: 20, inf: 8 })); GL.school().rep += 10; } if (ar[2]) out.push(...GL.fx({ fame: 20, inf: 8 })); if (mine || hs[2] || ar[2]) G.st.laurels = (G.st.laurels || 0) + (mine ? 1 : 0) + (hs[2] ? 1 : 0) + (ar[2] ? 1 : 0);
    const a = { y, f: f.id, fn: f.name, mine: mine ? 1 : 0, s: [hs[0], hs[2]], r: ar ? [ar[0], ar[2]] : null, d: { fame: now.fame - was.fame, rep: now.rep - was.rep, w: now.w - was.w, l: now.l - was.l, team: now.team - was.team, all: now.all - was.all }, out };
    (G.years = G.years || []).unshift({ y: a.y, fn: a.fn, mine: a.mine, s: a.s, r: a.r }); GL.hist(f, "Named fighter of the year AD " + y + "."); GL.news("Fighter of the year: " + f.name + ". School of the year: " + hs[0] + ".", "title"); GL.Ach.check(); return a;
  };

  /* ================= every day, every week ================= */
  const day = E.day; E.day = (stops) => { const G = G_(); day(stops); if (G.tri && G.tri.day <= G.day) { if (G.arenas.includes(G.tri.c)) stops.push(["tri"]); else { GL.pay(G.tri.n, "Stake returned", "arena"); G.tri = null; } } if (U.date(G.day).y !== U.date(G.day - 1).y) stops.push(["year", Sh.year()]); };
  const week = E.week; E.week = (stops) => { week(stops); Sh.week(); wish(); const l = due; due = []; if (stops && !G_().travel) l.slice(0, 1).forEach((x) => stops.push(["show", x])); };

  /* how your own arena looks from the sand */
  Sh.look = (c) => { const G = G_(); if (!G || !(G.arenas || []).includes(c)) return null; const v = E.ven(c), s = GL.school() || { col: "#7b2118", col2: "#e3b647", beast: "laurel" }; return { shade: v.shade, look: v.look, seat: v.seat, boxes: v.boxes, band: Sh.folk(c).band ? 1 : 0, col: s.col, col2: s.col2, beast: s.beast || "laurel" }; };

  /* ================= events ================= */
  const st = (n) => (G) => (G.stage || 0) >= n && G.arenas.length > 0, sand = st(0), L = GL.Events.LIST, ev = (id, w, cond, title, text, c, o = {}) => L.push({ id, w, if: cond, title, text, c, ...o }), need = (n) => ({ money: n });
  const arena = (n) => { const c = R.pick(G_().arenas), v = E.ven(c); v.rep = cl(v.rep + n); return (n > 0 ? "+" : "−") + Math.abs(n) + " arena reputation in " + GL.CITIES[c].name; }, pay = (n, why) => { GL.pay(n, why, "venue"); return (n > 0 ? "+" : "−") + U.num(Math.abs(n)) + " HS"; }, crew = () => { const l = GL.crew().filter(GL.fit); return l.length ? R.pick(l) : null; };
  const rival = () => { const c = R.pick(G_().arenas), l = Sh.foes(c); return l[0]; }, ring = (n) => { const h = rival(); if (!h) return "Nobody else noticed"; const r = Sh.rings()[h]; r.rep = cl(r.rep + n); return name(h) + ": " + (n > 0 ? "+" : "−") + Math.abs(n) + " reputation"; };
  ev("baby", 2, sand, "Row twelve", "In the third bout, in row twelve, a woman has had a baby. The crowd has stopped looking at the sand. So have the fighters.", [
    { t: "Free seats for the child, for life.", fx: (G) => { void G; return [arena(7), ...GL.fx({ fame: 12, human: 4 })]; }, res: "They call the baby after you. It screams through the fourth bout, and nobody minds." }, { t: "Send your surgeon up, and hold the next bout.", fx: () => [arena(4), ...GL.fx({ human: 6 })], res: "Eight thousand people whisper for a quarter of an hour. You had not known that they could." }, { t: "“Then that is two tickets.”", fx: () => [arena(-3), pay(4, "Two tickets")], res: "You meant it as a joke. It is not repeated as a joke." }]);
  ev("forged", 2.2, sand, "Too many people", "There are four hundred more people in the arena than there are seats. All of them have tickets. A very good hand has been at work.", [
    { t: "Find the hand, and give it a job.", fx: () => (R.chance(0.6) ? [arena(4), pay(260, "Better tickets")] : [{ say: "You find an empty room, wet ink, and a drawing of you, which is also very good." }, arena(1)]), res: "She is fourteen. Your new tickets cannot be copied, and they have dolphins on them." }, { t: "Let them all stand.", fx: () => [arena(3), ...GL.fx({ fac: { plebs: 5 } })], res: "It is the loudest afternoon of the year." }, { t: "Turn four hundred people out.", fx: () => [arena(-5), ...GL.fx({ fac: { plebs: -4 } })], res: "You turn out the wrong four hundred." }]);
  ev("cushions", 2, sand, "A rain of cushions", "The last bout was so careful that the crowd has begun to throw its cushions. It started with one. It is now most of them.", [
    { t: "Go down, and throw one back.", fx: () => [arena(5), ...GL.fx({ fame: 10 })], res: "You hit a baker in the ninth row. He has never been so happy." }, { t: "Send in {f}, with a pillow in each hand.", fx: (G, f) => { GL.addPop(f, 8); return [arena(4), f.name + " is talked about"]; }, res: "It is the only bout this month that nobody argues about." }, { t: "Charge for the cushions. (+140 HS)", fx: () => [pay(140, "Cushions"), arena(-3)], res: "The next week they bring their own, from home, and they are harder." }], { sub: crew });
  ev("blind", 1.8, sand, "The man who listens", "An old man has bought the same seat every market day. He cannot see. Today he asks you, politely, whether somebody could tell him who is winning.", [
    { t: "Sit next to him, and tell him.", fx: () => [...GL.fx({ human: 8, morale: 8 }), arena(2)], res: "He corrects you twice. He had heard the foot slip before you saw it." }, { t: "Pay a child to be his eyes. (60 HS)", need: need(60), fx: () => [pay(-60, "A pair of eyes"), arena(3), ...GL.fx({ human: 5 })], res: "By the summer the child describes the bouts so well that six rows around them have stopped looking." }]);
  ev("lastbout", 2, sand, "One more, on your sand", "A fighter with a white beard is at your gate. Forty bouts, he says, and he has never been told which one was the last. He would like to choose it himself. Here.", [
    { t: "Give him the best hour of the day.", fx: () => [arena(8), ...GL.fx({ fame: 14, human: 4 })], res: "He wins, slowly. Then he puts the sword down in the middle of the sand, and walks out past it, and does not look back once." }, { t: "Offer him a bench and a bowl instead, for good. (300 HS)", need: need(300), fx: () => [pay(-300, "A bench and a bowl"), ...GL.fx({ human: 10 })], res: "He sits in the sun by the gate, and tells everybody who goes in what they are doing wrong." }, { t: "Tell him that he is too old.", fx: () => [arena(-1), ...GL.fx({ human: -4 })], res: "“Yes,” he says. “That was the idea.”" }]);
  ev("wedding", 1.8, st(3), "A wedding on the sand", "Two people met in your arena, in the queue for the wine. They would like to be married in the middle of it. They have invited everybody.", [
    { t: "Rake the sand, and lend them the musicians. (120 HS)", need: need(120), fx: () => [pay(-120, "A wedding"), arena(6), ...GL.fx({ fac: { plebs: 6 } })], res: "Your fighters stand in two rows with their swords up. Two of them cry. You know which two." }, { t: "Only if it can be the interval.", fx: () => [arena(3)], res: "It is the shortest wedding in Campania, and the applause is the longest." }, { t: "No.", fx: () => [arena(-2)], res: "They marry in the queue for the wine." }]);
  ev("corvseat", 1.7, (G) => sand(G) && GL.free() && !G.flags.corvseat && !!GL.NPCS.corvus, "A cheap seat", "In the last row, behind a pillar, in a cloak that was once very good, sits Corvus. He used to own you. He has paid for his ticket in small coins.", [
    { t: "Have him brought down to the front.", fx: (G) => { G.flags.corvseat = 1; return [...GL.fx({ human: 8, rel: { corvus: 12 } }), arena(2)]; }, res: "He sits next to you for the whole afternoon, and says one thing. “I sold you too cheaply.” It is as near as he can get." }, { t: "Leave him where he is.", fx: (G) => { G.flags.corvseat = 1; return GL.fx({ morale: 4 }); }, res: "You look up twice. The second time he is gone, and there is a cushion on the seat, put straight." }, { t: "Tell the whole arena who he is.", fx: (G) => { G.flags.corvseat = 1; return GL.fx({ fame: 16, human: -8, rel: { corvus: -20 } }); }, res: "They laugh until he finds the stairs. It takes him a long time to find the stairs." }]);
  ev("samebill", 2.2, (G) => sand(G) && G.arenas.some((c) => Sh.foes(c).length), "The same poster", "A rival ring has put up a poster for the same day, with the same lion, painted by the same painter. He has sold the lion twice.", [
    { t: "Move your games to the evening, with torches. (200 HS)", need: need(200), fx: () => [pay(-200, "Torches"), arena(6)], res: "People go to both. Yours is the one they talk about on the way home." }, { t: "Pay the painter for a very small change to theirs. (90 HS)", need: need(90), fx: () => [pay(-90, "A painter"), ring(-6)], res: "It now says that the games begin yesterday." }, { t: "Do nothing. Yours is the better lion.", fx: () => (R.chance(0.5) ? [arena(3), ring(-2)] : [arena(-3), ring(2)]), res: "By evening the town has made up its mind." }]);
  ev("bear", 2, (G) => sand(G) && G.arenas.some((c) => Sh.foes(c).length), "Somebody else's bear", "There is a bear in your storeroom. It is not yours. It has a collar with the name of a rival ring on it, and it has eaten the figs.", [
    { t: "Take it home, on a rope, through the middle of town.", fx: () => [...GL.fx({ fame: 16, rep: 4 }), ring(2)], res: "Four hundred people follow you there. It is the best parade that either of you has ever had." }, { t: "Put it on the bill.", fx: () => [arena(5), ring(-5)], res: "It sits down in the middle of the sand and waves. They will not let it leave." }, { t: "Open the back door, and look the other way.", fx: () => [...GL.fx({ human: 4 }), ring(-3)], res: "Shepherds see it for years afterwards. It gets bigger every year." }]);
  ev("chickens", 1.8, st(2), "The chickens will not eat", "Before every day of games the priest offers grain to the holy chickens. Today they are looking at it. The gates open in an hour.", [
    { t: "Send everybody home.", fx: () => [pay(-240, "Tickets paid back"), arena(2), ...GL.fx({ rep: 3 })], res: "At noon a piece of the upper gallery comes down, onto nobody." }, { t: "“Perhaps they are thirsty.” Open the gates.", fx: () => (R.chance(0.55) ? [arena(5)] : [{ say: "At noon a piece of the upper gallery comes down. Nobody is hurt. Everybody remembers the chickens." }, arena(-7)]), res: "A splendid day. The chickens are moved to a quieter position." }, { t: "Try them with figs.", fx: () => [arena(1), ...GL.fx({ rep: 2 })], res: "They eat like senators. The priest writes “figs” in a very old book." }]);

  Object.assign(GL.ACH, {
    three: ["Two out of Three", "Beat another school, three against three", (G) => (G.st.threes || 0) >= 1], ring: ["The Last Ring Standing", "Buy the ring of a rival", (G) => (G.st.rings || 0) >= 1], ring3: ["All the Sand There Is", "Buy the rings of three rivals", (G) => (G.st.rings || 0) >= 3],
    laurel: ["Name of the Year", "Win one of the three honors at the end of a year", (G) => (G.st.laurels || 0) >= 1], rudis: ["The Wooden Sword", "Retire one of your own fighters with honor", (G) => (G.st.retired || 0) >= 1], asks: ["As You Wish", "Put on what a guild asked for, three times", (G) => (G.st.asks || 0) >= 3], word: ["The Best Seat", "Watch ten bouts from your own box", (G) => (G.st.seen || 0) >= 10],
  });
  Sh.near = near;
})(globalThis.GL);
