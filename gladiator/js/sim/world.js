/* Gladiator · sim/world.js: the passing days, rival houses, history, offers and shops. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, W = (GL.World = {});
  const near = (c) => GL.CITY_IDS.filter((x) => GL.travelDays(c, x) <= 2);
  /* which cities may invite you */
  W.open = () => { const G = GL.G; return GL.CITY_IDS.filter((c) => !G.flags["lost_" + c] && (G.phase === "slave" ? (c === "capua" || (["pompeii", "puteoli"].includes(c) && G.flags.tour)) : G.rep >= GL.CITIES[c].rep || G.schools.some((s) => s.city === c))); };
  W.canVisit = (c) => { const G = GL.G; if (G.flags["lost_" + c]) return "Buried under ash."; if (G.phase === "slave") return "You go where Corvus sends you."; if (c === "rome" && !G.flags.romePass && G.rep < 200) return "Reputation 200, or a patron's letter, opens Rome."; return null; };

  W.refreshOffers = () => {
    const G = GL.G; G.offers = G.offers.filter((m) => m.day > G.day && (m.foes || []).every((x) => x && GL.F(x)) && !(m.type === "champion" && G.titles[m.city] !== m.foes[0]));
    const slave = G.phase === "slave", cities = W.open(), me = G.me, want = slave ? 4 : 5, B = GL.Bouts;
    const local = near(G.city).filter((c) => cities.includes(c));
    const kinds = (f, tier) => {
      const k = [["duel", 5], ["exhibition", 1.2]]; if (f.lvl >= 2) k.push(["blood", 1.1]); if (f.lvl >= 3) k.push(["bridge", 0.9]); if (f.lvl >= 5) k.push(["melee", 0.7]);
      if (f.lvl >= 2) k.push(["hunt", 1.1]); if (f.lvl >= 3) k.push(["odds", 1], ["survival", 1], ["rain", 0.5], ["pairs", f.id === "me" ? 1.4 : 0]); if (f.lvl >= 4) k.push(["night", 0.9], ["myth", 0.9], ["last", 0.8]); if (f.lvl >= 5) k.push(["tourney", 0.35 + tier * 0.08]);
      return k;
    };
    let guard = 0;
    while (G.offers.filter((m) => m.for === "me").length < want && guard++ < 12) {
      const city = local.length && R.chance(0.72) ? R.pick(local) : R.pick(cities), tier = GL.CITIES[city].tier;
      let t = R.w(kinds(me, tier), (x) => x[1])[0]; const have = G.offers.filter((m) => m.for === "me").map((m) => m.type); if (t !== "duel" && have.includes(t)) t = "duel";
      const nem = Object.keys(G.nem).filter((x) => G.nem[x] >= 1 && G.fighters[x] && GL.fit(G.fighters[x]) && G.fighters[x].met < G.day - 10);
      if (nem.length && t === "duel" && R.chance(0.35)) { const x = G.fighters[R.pick(nem)], r = GL.power(x) / GL.power(me); if (r > 0.7 && r < 1.35) { G.offers.push(B.make(me, { type: "rivalry", city, foe: x })); continue; } }
      G.offers.push(B.make(me, { type: t, city, day: slave ? undefined : G.day + R.i(2, 6) + GL.travelDays(G.city, city) }));
    }
    /* title bouts for ranked fighters */
    cities.forEach((c) => {
      const h = G.titles[c] && GL.F(G.titles[c]); if (!h || h.id === "me" || h.id === "orcus" || (slave && h.house === "corvinus") || G.offers.some((m) => m.type === "champion" && m.city === c)) return;
      if (GL.isMine(h.id)) return;
      if (GL.fit(h) && GL.power(h) / GL.power(me) < 1.3 && G.rep >= GL.CITIES[c].rep + 40 && R.chance(0.3)) G.offers.push(B.make(me, { type: "champion", city: c }));
    });
    /* the next famous pair, once you are good enough to be worth their evening */
    const duo = me.lvl >= 6 && !G.offers.concat(G.booked).some((m) => m.type === "duo") && GL.DUOS.find((x) => !(G.duos || []).includes(x.id) && x.who.every((i) => { const q = G.fighters[i]; return q && !q.dead && GL.fit(q) && !GL.isMine(i); }));
    if (duo && R.chance(0.22)) { const pw = duo.who.reduce((n, i) => n + GL.power(G.fighters[i]), 0) / 2 / GL.power(me); if (pw < 1.3) { const city = R.pick(cities.filter((c) => GL.CITIES[c].tier >= Math.min(3, Math.max(...cities.map((x) => GL.CITIES[x].tier))))); G.offers.unshift(B.make(me, { type: "duo", duo: duo.id, city, day: slave ? undefined : G.day + R.i(4, 7) + GL.travelDays(G.city, city) })); GL.toast(duo.name + " are looking for opponents. See Arena.", "quest"); } }
    if (G.titles[G.city] === "me" && R.chance(0.25) && !G.offers.some((m) => m.type === "champion" && m.city === G.city)) { const f = B.findFoe(me, { k: 1.08, city: G.city }), m = B.make(me, { type: "rivalry", city: G.city, foe: f }); m.type = "champion"; m.foes = [f.id]; m.name = "Title defense: " + GL.CITIES[G.city].title; G.offers.push(m); }
    /* offers for your school */
    const crew = GL.crew().filter(GL.fit);
    if (crew.length) {
      const agent = G.schools.some((s) => GL.School.has(s, "agent")), n = Math.min(2 + Math.ceil(crew.length / 2) + (agent ? 1 : 0), 7); guard = 0;
      while (G.offers.filter((m) => m.for === "school").length < n && guard++ < 16) {
        const f = R.pick(crew), sc = G.schools.find((s) => s.roster.includes(f.id)), ns = near(sc.city).filter((c) => cities.includes(c)), city = R.chance(0.7) && ns.length ? R.pick(ns) : R.pick(cities);
        const t = R.w(kinds(f, GL.CITIES[city].tier).filter((x) => x[0] !== "survival"), (x) => x[1])[0], m = B.make(f, { type: t, city, day: G.day + R.i(2, 9) }); m.hint = f.id; if (agent) m.purse = Math.round(m.purse * 1.12 / 10) * 10; G.offers.push(m);
      }
      if (crew.length > 1 && !G.offers.some((m) => m.type === "pairs" && m.for === "school")) { const m = B.make(R.pick(crew), { type: "pairs", city: R.pick(cities), day: G.day + R.i(3, 9) }); m.for = "school"; G.offers.push(m); }
    }
    G.offers.sort((a, b) => a.day - b.day);
  };
  W.refreshShop = (city = GL.G.city) => {
    const G = GL.G, T = GL.CITIES[city].tier, lv = Math.max(1, Math.min(26, G.me.lvl + T - 1)), items = [];
    for (const slot of ["weapon", "weapon", "off", "head", "body", "arm", "legs", "charm", ...R.shuffle(["hands", "belt", "feet"]).slice(0, 2)]) items.push(GL.rollItem(lv, { cls: G.me.cls, slot }));
    for (let i = 0; i < 3 + T; i++) items.push(GL.rollItem(lv, {}));
    if (G.rep > 120 && R.chance(0.16)) { const own = new Set([...G.inv, ...Object.values(G.me.gear)].filter(Boolean).map((x) => x.u)), u = Object.keys(GL.UNIQUE).filter((k) => !["u_orcus", "u_rudis"].includes(k) && !GL.UNIQUE[k].hunt && !own.has(k)); if (u.length) items.push(GL.makeUnique(R.pick(u))); }
    return (G.shop[city] = { d: G.day, items });
  };
  W.shop = () => { const s = GL.G.shop[GL.G.city]; return s && GL.G.day - s.d < 8 ? s : W.refreshShop(); };

  /* Rival houses live their own lives: train, fight each other, recruit, retire, bury */
  W.houses = () => {
    const G = GL.G;
    G.houses.forEach((h) => {
      const D = GL.houseDef(h.id), fs = h.roster.map((x) => G.fighters[x]).filter(Boolean);
      fs.forEach((f) => {
        for (let i = 0; i < 8; i++) GL.healDay(f, 1.1); f.cond = 100; f.age += 8 / 365;
        if (f.lvl < f.cap) GL.addXp(f, (14 + D.str * 1.6) * (1 + (h.yard || 0) * 0.08));
        if (f.age > 38 && f.id !== "orcus" && R.chance(0.04)) { GL.news(f.name + " of " + D.name + " has retired" + (f.w > 15 ? " with the wooden sword." : "."), "arena"); h.roster = h.roster.filter((x) => x !== f.id); for (const c in G.titles) if (G.titles[c] === f.id) G.titles[c] = null; G.offers = G.offers.filter((m) => !(m.foes || []).includes(f.id)); G.booked.forEach((m) => { if (m.foes) m.foes = m.foes.map((x) => (x === f.id ? null : x)); }); delete G.fighters[f.id]; }
      });
      const size = 6 + Math.round(D.str / 5);
      if (h.roster.length < size && h.money > 600) { const f = GL.houseRecruit(h, R.i(1, Math.max(2, Math.round(D.str * 0.7)))); h.money -= GL.price(f); GL.Market.log(f, null, h.id, GL.price(f), "signed"); if (f.lvl > 8) GL.news(D.name + " has signed " + GL.fname(f) + ", a " + GL.CLASSES[f.cls].name.toLowerCase() + ".", "arena"); }
      h.money += 200 + h.rep * 6; h.rep = Math.max(5, h.rep * 0.985);
      if (h.money > 14000 + (h.yard || 0) * 9000 && (h.yard || 0) < 5 && R.chance(0.12)) { h.yard = (h.yard || 0) + 1; h.money -= 5000 + h.yard * 3000; h.rep += 8; GL.news(D.lan + " has rebuilt the training yard of " + D.name + ".", "town"); }
    });
    /* bouts between houses */
    const busy = new Set([...[...G.booked, ...G.offers].flatMap((m) => m.foes || []), ...(G.bet ? G.bet.card : []).flatMap((b) => [b.a, b.b]), ...(G.auc ? G.auc.lots : []).map((l) => l.id)]), pool = R.shuffle(G.houses.flatMap((h) => h.roster).filter((x) => GL.F(x) && GL.fit(GL.F(x)) && !busy.has(x))); let big = null;
    for (let n = 0; n < 9 && pool.length > 3; n++) {
      const a = GL.F(pool.pop()), i = pool.map((x, j) => [Math.abs(GL.F(x).elo - a.elo) + (GL.F(x).house === a.house ? 900 : 0), j]).sort((p, q) => p[0] - q[0])[0][1], b = GL.F(pool.splice(i, 1)[0]);
      if (a.house === b.house) continue;
      const aw = a.id === "orcus" || (b.id !== "orcus" && R.chance(GL.odds(a, b))), w = aw ? a : b, l = aw ? b : a, hw = GL.house(w.house), hl = GL.house(l.house), city = R.pick(GL.CITY_IDS.filter((c) => !G.flags["lost_" + c]));
      GL.Bouts.elo(a, b, aw, 1); w.w++; l.l++; hw.rep += 3; hw.w++; hl.l++; hw.money += 900; hl.money += 250;
      GL.addXp(w, 50); GL.Empire.rec(w, l, 1, city); GL.Empire.rec(l, w, 0, city); GL.injure(l, R.pick(["arm", "legs", "torso", "head"]), R.i(1, 2));
      if (!big || w.elo + l.elo > big[0]) big = [w.elo + l.elo, GL.fname(w) + " beat " + GL.fname(l) + " in " + GL.CITIES[city].name + "."];
      for (const c in G.titles) if (G.titles[c] === l.id && w.id !== "orcus" && R.chance(0.5)) { G.titles[c] = w.id; GL.news(GL.fname(w) + " has taken the title of " + GL.CITIES[c].title + " from " + l.name + ".", "title"); }
      if (!l.famous && !l.rival && l.lvl < 14 && R.chance(l.lvl < 5 ? 0.09 : 0.04)) { GL.kill(l, "against " + w.name); }
    }
    if (big) GL.news(big[1], "arena");
    W.crown();
  };
  /* no title stays empty: when a champion dies or retires, one of the best takes the place */
  W.crown = () => { const G = GL.G;
    for (const c in G.titles) if (!G.titles[c] || !GL.F(G.titles[c])) { const b = Object.values(G.fighters).filter((f) => f.house && f.id !== "orcus" && !GL.isMine(f.id)).sort((p, q) => q.elo - p.elo)[R.i(2, 14)]; G.titles[c] = b ? b.id : null; }
  };
  W.rank = () => { const G = GL.G; return [G.me, ...Object.values(G.fighters).filter((f) => (f.house && !f.forHire))].sort((a, b) => b.elo - a.elo); };
  W.houseRank = () => { const G = GL.G; const a = G.houses.map((h) => ({ id: h.id, name: GL.houseDef(h.id).name, rep: h.rep, roster: h.roster.length, city: GL.houseDef(h.id).city, w: h.w, l: h.l, h })); G.schools.forEach((s) => a.push({ id: s.id, name: s.name, rep: s.rep + G.rep * 0.12, roster: s.roster.length, city: s.city, mine: 1, w: s.roster.reduce((n, x) => n + G.fighters[x].w, 0), l: s.roster.reduce((n, x) => n + G.fighters[x].l, 0), s })); return a.sort((x, y) => y.rep - x.rep); };
  /* sponsors, tax and seasons */
  W.FEST = [{ m: 3, d: 21, n: "Parilia Games", c: "rome", t: 5 }, { m: 4, d: 29, n: "Ambarvalia Tournament", c: "capua", t: 1 }, { m: 6, d: 7, n: "Games of Apollo", c: "pompeii", t: 2 }, { m: 7, d: 23, n: "Neptunalia", c: "puteoli", t: 2 }, { m: 8, d: 10, n: "Roman Games", c: "rome", t: 5 }, { m: 10, d: 10, n: "Plebeian Games", c: "carthage", t: 3 }, { m: 11, d: 17, n: "Saturnalia Games", c: "rome", t: 5 }, { m: 0, d: 20, n: "Winter Laurels", c: "syracuse", t: 2 }, { m: 1, d: 18, n: "Feralia Games", c: "nemausus", t: 3 }, { m: 2, d: 24, n: "Day of Blood", c: "ephesus", t: 4 }];
  W.fests = () => { const G = GL.G, out = []; for (let i = 0; i < 90; i++) { const d = U.date(G.day + i); W.FEST.forEach((f) => { if (f.m === d.m && f.d === d.d && !G.flags["lost_" + f.c]) out.push({ ...f, day: G.day + i }); }); } return out; };

  /* one day passes. Returns what needs the player's attention. */
  W.day = () => {
    const G = GL.G, stops = [], me = G.me; G.day++; G.ap = 3;
    const sc = GL.school(), med = sc && GL.School.has(sc, "medicus");
    GL.healDay(me, (G.diff === "story" ? 1.5 : 1) * (1 + (sc ? sc.fac.clinic * 0.2 : 0) + (med ? 0.2 + med.skill * 0.1 : 0))).forEach((i) => stops.push(["note", "Your " + i.name.toLowerCase() + " has healed."]));
    me.cond = U.clamp(me.cond + 13 + (sc ? sc.fac.baths * 3 + sc.fac.kitchen * 2 : 0), 0, 100);
    me.morale = U.clamp(me.morale + (60 - me.morale) * 0.05, 0, 100);
    G.buffs = G.buffs.filter((b) => b.until > G.day);
    if (G.phase === "slave") ["ferox", "bato", "achillia"].forEach((id) => { const f = G.fighters[id]; if (f && f.house === "corvinus") f.cond = 100; });
    G.schools.forEach(GL.School.day); GL.Deeds.day(stops); GL.Life.day(); W.crown(); GL.Empire.day(stops);
    if (G.travel && G.travel.arrive <= G.day) { G.city = G.travel.to; G.place = G.schools.some((s) => s.city === G.city) || G.city === "capua" ? "ludus" : "street"; const own = G.schools.findIndex((s) => s.city === G.city); if (own >= 0) G.cur = own; stops.push(["arrive", G.travel.to]); G.travel = null; }
    if (G.day % 8 === 0) { W.houses(); GL.School.week(); GL.Empire.week(stops); for (const k in G.fac) G.fac[k] *= 0.985; if (G.schools.length) { G.schools.forEach((s) => GL.School.market(s.city)); GL.addInf(0.6 + G.arenas.length); } me.age += 8 / 365; stops.push(["week"]); }
    if (G.day % 4 === 0) W.refreshOffers(); else G.offers = G.offers.filter((m) => m.day > G.day);
    W.FEST.forEach((f) => { const d = U.date(G.day + 14); if (d.m === f.m && d.d === f.d && W.open().includes(f.c)) { const m = GL.Bouts.make(me, { type: "tourney", city: f.c, day: G.day + 14 }); m.name = f.n; m.purse = Math.round(m.purse * 1.3 / 10) * 10; G.offers.push(m); GL.news("Announced: " + f.n + " at " + GL.CITIES[f.c].name + ", a tournament of eight.", "title"); stops.push(["note", f.n + " announced at " + GL.CITIES[f.c].name + ": a tournament of eight."]); } });
    W.history(stops);
    if (G.munus && G.munus.day <= G.day) stops.push(["munus"]);
    if (G.booked.some((m) => m.day <= G.day)) stops.push(["match"]);
    if (GL.League && GL.League.due()) stops.push(["match"]);
    const rk = GL.Rival && !GL.Story.ready() && !stops.some((s) => s[0] === "match") ? GL.Rival.day() : null;
    if (GL.Story.ready()) stops.push(["story"]);
    else if (rk) stops.push(["event", rk]);
    else if (G.day >= G.nextEv && !stops.some((s) => s[0] === "match")) { const e = GL.Events.pick(); if (e) { stops.push(["event", e]); G.nextEv = G.day + R.i(5, 9); } else G.nextEv = G.day + 2; }
    GL.Ach.check();
    if (GL.slot) GL.Save.write();
    return stops;
  };
  /* dated history */
  const DATES = [
    [79, 5, 23, "vesp", (G) => { GL.news("The Emperor Vespasian is dead. His last words were a joke. His son Titus is Emperor.", "title"); G.fac.palace *= 0.7; return "Vespasian is dead. Titus is Emperor."; }],
    [79, 9, 24, "vesuvius", null], [80, 1, 9, "fire", () => { GL.news("Fire has burned in Rome for three days. The Capitol is gone.", "town"); return "Rome has burned for three days."; }],
    [81, 8, 13, "titus", () => { GL.news("The Emperor Titus is dead of a fever. His brother Domitian rules.", "title"); return "Titus is dead. His brother Domitian is Emperor."; }],
    [85, 5, 10, "dacwar", () => { GL.news("The Dacians have crossed the Danube. Rome is at war.", "title"); return "War on the Danube: the Dacians have crossed the river."; }],
  ];
  W.history = (stops) => {
    const G = GL.G, d = U.date(G.day);
    DATES.forEach(([y, m, dd, id, fn]) => { if (G.flags["h_" + id] || d.y < y || (d.y === y && (d.m < m || (d.m === m && d.d < dd)))) return; G.flags["h_" + id] = 1; if (id === "vesuvius") { G.flags.eruption = 1; W.ash(); } else { const t = fn(G); if (t) stops.push(["note", t]); } });
  };
  W.ash = () => {
    const G = GL.G; G.flags.lost_pompeii = 1; delete G.titles.pompeii; G.offers = G.offers.filter((m) => m.city !== "pompeii"); G.booked = G.booked.filter((m) => m.city !== "pompeii"); if (G.munus && G.munus.city === "pompeii") { GL.pay(G.munus.cost, "Deposit returned: games at Pompeii", "arena-own"); G.munus = null; } G.arenas = G.arenas.filter((c) => c !== "pompeii");
    if (G.city === "pompeii") { G.city = "capua"; G.place = "ludus"; }
    if (G.travel && G.travel.to === "pompeii") G.travel = null;
    /* who was still inside. Sim/ash.js decides who gets out */ G.ashd = []; G.ashDay = G.day; const h = GL.house("suranus"); h.roster.slice().forEach((id) => { const f = G.fighters[id]; if (f && !f.famous && R.chance(0.4)) G.ashd.push(id); });
    G.schools.filter((s) => s.city === "pompeii").forEach((s) => { if (G.flags.evacuated) { s.city = "capua"; Object.keys(s.fac).forEach((k) => { s.fac[k] = Math.floor(s.fac[k] / 2); }); } else { s.roster.slice().forEach((id) => { if (R.chance(0.45)) G.ashd.unshift(id); }); s.city = "capua"; Object.keys(s.fac).forEach((k) => { s.fac[k] = 0; }); } });
    GL.news("The mountain has fallen on Pompeii. There is no Pompeii.", "title");
  };
  W.travel = (c) => { const G = GL.G, n = GL.travelDays(G.city, c), cost = n * 12 + 8; if (G.money < cost) return "The journey costs " + U.hs(cost) + "."; const b = G.booked.find((m) => (m.who === "me" || m.ally === "me") && m.city !== c && m.day <= G.day + n); if (b) return "You are due in " + GL.CITIES[b.city].name + " before you could arrive."; GL.pay(-cost, "Travel to " + GL.CITIES[c].name, "travel"); G.travel = { to: c, arrive: G.day + n }; return null; };
  /* taken to a match: the journey is part of the booking */
  W.go = (c) => { const G = GL.G; if (c !== G.city) { G.city = c; G.travel = null; } G.place = "arena"; };
  W.places = (c = GL.G.city) => Object.keys(GL.PLACES).filter((p) => GL.PLACES[p].cities === "*" || GL.PLACES[p].cities.includes(c));
  W.lock = (p) => { const G = GL.G, P = GL.PLACES[p]; if (G.phase === "slave") { if (P.need === "slave") return null; if (P.need === "leave") return G.flags.oath ? null : "Slaves do not walk the streets alone. Win Corvus's trust."; if (P.need === "free") return "Not while you belong to someone."; return G.rep >= P.rep && G.flags.villaPass ? null : "You would be turned away at the door."; } if (P.need === "rep" && G.rep < P.rep && !(p === "villa" && G.flags.villaPass)) return "Reputation " + P.rep + " needed."; return null; };
})(globalThis.GL);
