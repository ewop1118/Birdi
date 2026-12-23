/* Gladiator · sim/empire.js: the business. The books, the eight stages, contracts and ambitions, courses, your own arenas and
   tournaments, the bookmakers, and what the rival owners get up to while you are asleep. No DOM. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, S = GL.School, B = GL.Bouts, M = GL.Market, D = GL.Deeds, E = (GL.Empire = {}), G_ = () => GL.G, r10 = (n) => Math.round(n / 10) * 10, cl = (v) => U.clamp(v, 0, 100);

  /* ================= the books ================= */
  E.books = () => { const G = G_(); return (G.books = G.books || { tot: {}, wk: [] }); };
  E.week_ = (d) => Math.floor((d - 1) / 8);
  E.book = (n, cat) => { const b = E.books(), G = G_(), w = E.week_(Math.max(1, G.day)), t = (b.tot[cat] = b.tot[cat] || [0, 0]); t[n > 0 ? 0 : 1] += Math.abs(n); let l = b.wk[b.wk.length - 1]; if (!l || l.w !== w) { b.wk.push((l = { w, i: 0, o: 0, c: {} })); if (b.wk.length > 40) b.wk.shift(); } l[n > 0 ? "i" : "o"] += Math.abs(n); l.c[cat] = (l.c[cat] || 0) + n; };
  /* everything you own, at what it would fetch */
  E.wealth = () => {
    const G = G_(), fac = (s) => Object.keys(s.fac).reduce((n, k) => { for (let i = 0; i < s.fac[k]; i++) n += GL.facCost(k, i); return n; }, 0);
    const w = { cash: G.money, people: GL.crew().filter((f) => f.status !== "free").reduce((n, f) => n + M.worth(f) * 0.6, 0), schools: G.schools.reduce((n, s) => n + GL.CITIES[s.city].ludus * 0.7 + fac(s) * 0.5, 0), arenas: G.arenas.reduce((n, c) => n + (GL.CITIES[c].tier ** 2 * 4500 + 9000) * 0.7 + Object.keys(GL.VEN).reduce((q, k) => { for (let i = 0; i < E.ven(c)[k]; i++) q += E.venCost(c, k, i); return q; }, 0) * 0.5, 0), gear: [...G.inv, ...Object.values(G.me.gear)].filter(Boolean).reduce((n, x) => n + GL.itemPrice(x) * 0.4, 0), debt: -(G.loan ? G.loan.left : 0) };
    for (const k in w) w[k] = Math.round(w[k]); w.all = Object.values(w).reduce((a, b) => a + b, 0); return w;
  };

  /* ================= the eight stages ================= */
  const NEED = [() => true, () => GL.free(), (G) => G.schools.length > 0 || (G.fame >= 80 && E.wealth().all >= 5000), (G) => G.schools.length > 0, (G) => GL.crew().length >= 5 && G.schools.some((s) => s.rep >= 40) && G.st.teamWins >= 10, (G) => G.st.teamWins >= 25 && E.wealth().all >= 60000, (G) => G.schools.length > 1 && G.arenas.length > 1, (G) => G.schools.length > 2 && G.arenas.length > 2 && G.rep >= 800 && E.wealth().all >= 250000];
  /* how far to the next one: [what, have, need] */
  E.steps = (n) => { const G = G_(), s = G.schools.reduce((a, x) => Math.max(a, x.rep), 0), L = [[], [["Paid towards freedom", G.freedom.paid, G.freedom.price]], [["Fame", G.fame, 80], ["Wealth", E.wealth().all, 5000]], [["Schools", G.schools.length, 1]], [["Fighters", GL.crew().length, 5], ["School reputation", s, 40], ["Wins by your team", G.st.teamWins, 10]], [["Wealth", E.wealth().all, 60000], ["Wins by your team", G.st.teamWins, 25]], [["Schools", G.schools.length, 2], ["Arenas", G.arenas.length, 2]], [["Schools", G.schools.length, 3], ["Arenas", G.arenas.length, 3], ["Reputation", G.rep, 800], ["Wealth", E.wealth().all, 250000]]]; return (L[n] || []).map(([t, a, b]) => [t, Math.max(0, Math.round(a)), b]); };
  E.reach = () => { const G = G_(); let n = 0; while (n < 7 && NEED[n + 1](G)) n++; return n; };
  E.climb = (stops) => { const G = G_(), n = E.reach(); if (G.stage === undefined) { G.stage = n; return; } while (G.stage < n) { G.stage++; const s = GL.STAGES[G.stage]; if (s.money) GL.pay(s.money, "Gifts: " + s.n.toLowerCase(), "deals"); G.fame += G.stage * 4; GL.hist(G.me, "Became: " + s.n + "."); GL.news(G.me.name + ", " + s.n.toLowerCase() + ": the town talks.", "title"); if (stops) stops.push(["stage", G.stage]); } };

  /* ================= contracts and what people want ================= */
  E.asks = (f) => Math.max(5, Math.round((12 + f.lvl * 5) * (1 + GL.pop(f) / 220 + (f.traits.includes("greedy") ? 0.18 : 0) - (f.loyalty - 40) / 420)));
  E.sign = (f, days) => { if (f.id === "me") return; if (f.status !== "slave") f.con = { until: G_().day + (days || 128), w: E.asks(f) }; if (!f.want) { const l = Object.keys(GL.WANTS).filter((k) => (!GL.WANTS[k].on || GL.WANTS[k].on(f)) && !GL.WANTS[k].ok(f, G_())); f.want = { k: f.status === "slave" && GL.idSeed(f.id + f.name) % 3 === 0 ? "free" : l[GL.idSeed(f.name + f.id) % l.length] }; } };
  E.TERMS = [[64, 2], [128, 5], [256, 11]];
  E.terms = (f) => { const w = E.asks(f); return E.TERMS.map(([d, k], i) => ({ d, w: Math.round(w * (1.06 - i * 0.05)), fee: r10(w * k * 0.8) })); };
  E.renew = (f, i) => { const t = E.terms(f)[i], G = G_(); if (f.status === "slave") return "There is no contract: you own them."; if (f.loyalty < 18) return f.name + " will not sign anything of yours. Talk first."; if (G.money < t.fee) return "You need " + U.hs(t.fee) + "."; if (f.con && f.con.until - G.day > 200) return "The contract still has a long way to run."; GL.pay(-t.fee, "New contract: " + f.name, "contracts"); f.con = { until: Math.max(G.day, f.con ? f.con.until : 0) + t.d, w: t.w }; f.warned = 0; f.loyalty = cl(f.loyalty + 5); f.morale = cl(f.morale + 5); GL.hist(f, "Signed a new contract."); return null; };
  E.people = (stops) => {
    const G = G_(); G.schools.forEach((s) => s.roster.slice().forEach((id) => {
      const f = GL.F(id); if (!f) return; if (!f.want || (f.status !== "slave" && !f.con)) E.sign(f);
      if (f.want && !f.want.done && GL.WANTS[f.want.k].ok(f, G)) { f.want.done = G.day; f.loyalty = cl(f.loyalty + 18); f.morale = cl(f.morale + 20); G.st.wants = (G.st.wants || 0) + 1; GL.hist(f, "Got what they had always wanted."); stops.push(["want", id]); }
      if (f.status === "slave" || !f.con) return; const left = f.con.until - G.day, man = S.has(s, "manager");
      if (left <= 14 && man && f.loyalty >= 25 && E.renew(f, 1) === null) return void stops.push(["note", man.name + " has renewed " + f.name + "'s contract."]);
      if (left <= 14 && !f.warned) { f.warned = 1; stops.push(["note", f.name + "'s contract ends " + U.inDays(Math.max(1, left)) + ". Renew it on the Team page."]); }
      if (left > 0) return; if (f.loyalty >= 55 || G.booked.some((m) => m.who === id || m.ally === id)) { f.con.until = G.day + 24; f.warned = 0; if (f.loyalty >= 55) stops.push(["note", f.name + " stays on without a signature, for three market weeks."]); return; }
      const h = R.pick(G.houses.filter((x) => x.roster.length < 14)) || G.houses[0]; S.release(f, true, h.id, 0); G.human += 4; f.con = null; M.log(f, s.id, h.id, 0, "left"); G.bidsIn = (G.bidsIn || []).filter((b) => b.f !== id); GL.news(f.name + " has left " + s.name + " for " + GL.houseDef(h.id).name + ".", "school"); stops.push(["note", f.name + "'s contract has run out. " + GL.houseDef(h.id).name + " was waiting at the gate with a pen."]);
    }));
  };
  /* ---- a fighter's record, bout by bout ---- */
  E.rec = (f, foe, w, city, money) => { (f.rec = f.rec || []).unshift({ d: G_().day, v: typeof foe === "string" ? foe : foe.name, w: w ? 1 : 0, c: city }); f.rec.length = Math.min(f.rec.length, f.id === "me" || GL.isMine(f.id) ? 14 : 6); const up = typeof foe === "string" ? 2 : 1.5 + Math.max(0, (GL.pop(foe) - GL.pop(f)) / 18); GL.addPop(f, w ? up + GL.CITIES[city].tier * 0.3 : -1.6); if (money) f.earn = (f.earn || 0) + money; if (w && GL.isMine(f.id)) f.won = (f.won || 0) + 1; };
  GL.on("bout", (x) => {
    if (B.TYPES[x.m.type].blunt || x.m.blunt || !x.f) return; const o = GL.F((x.m.foes || [])[0]), n = o ? o.name : x.foe || B.title(x.m); if (GL.F(x.f.id)) { E.rec(x.f, o || n, x.win, x.m.city, x.m.type === "tourney" ? 0 : Math.max(0, x.money)); x.pop = 1; } if (o && o.house) E.rec(o, x.f, !x.win, x.m.city);
    const d = x.m.dare; if (d) { const h = GL.house(d.h); if (x.win) { GL.pay(d.n * 2, "The stake against " + GL.houseDef(d.h).name, "arena"); h.rep = Math.max(5, h.rep - 6); x.lines.push(GL.houseDef(d.h).lan + " pays the stake: " + U.hs(d.n * 2) + "."); } else { h.money += d.n; h.rep += 5; x.lines.push("The stake of " + U.hs(d.n) + " goes to " + GL.houseDef(d.h).name + "."); } const s = GL.school(); if (s) s.rep = Math.max(0, s.rep + (x.win ? 8 : -3)); h.att = U.clamp(h.att + (x.win ? -6 : 4), -100, 100); (G_().duel = G_().duel || {})[d.h] = ((G_().duel || {})[d.h] || 0) + (x.win ? 1 : -1); }
  });

  /* ================= courses ================= */
  E.courseNo = (f, k) => { const G = G_(), n = (f.crs || {})[k] || 0; if (n >= 3) return "Mastered."; if (f.cur) return "Already on a course."; if (G.money < GL.COURSE.cost[n]) return "You need " + U.hs(GL.COURSE.cost[n]) + "."; return ""; };
  E.course = (f, k) => { const no = E.courseNo(f, k); if (no) return no; const n = (f.crs || {})[k] || 0; GL.pay(-GL.COURSE.cost[n], GL.COURSES[k].name + ": " + f.name, "training"); f.cur = { k, p: 0, need: GL.COURSE.days[n], since: G_().day }; if (f.reg === "rest") f.reg = "class"; return null; };
  E.stop = (f) => { delete f.cur; };
  /* how much of a course one day is worth: the trainer, the yard, and the state of the pupil */
  E.pace = (s, f) => { const doc = s.staff.filter((x) => x.job === "doctor").reduce((m, d) => Math.max(m, d.skill * 0.14 + (d.cls === f.cls ? 0.15 : 0)), 0), tr = f.traits.reduce((n, t) => n * (GL.TRAITS[t].tr || 1), 1); return +(0.7 * (1 + s.fac.yard * 0.08 + doc) * tr * (0.75 + f.morale / 240) * (f.cond < 40 ? 0.5 : 1)).toFixed(2); };
  E.study = (s, f) => {
    if (!f.cur || f.reg === "rest") return; if (f.inj.some((i) => i.sev > 1)) return; f.cur.p += E.pace(s, f); f.cond = cl(f.cond - 2); if (f.cur.p < f.cur.need) return;
    const k = f.cur.k, C = GL.COURSES[k], n = (f.crs = f.crs || {}), r = (n[k] = (n[k] || 0) + 1); delete f.cur; GL.train(f, C.attr, 2); f.morale = cl(f.morale + 8); GL.hist(f, C.name + ": now " + GL.COURSE.ranks[r].toLowerCase() + "."); GL.news(f.name + " has finished a course in " + C.name.toLowerCase() + ".", "school"); (E.done = E.done || []).push([f.id, k, r]); G_().st.courses = (G_().st.courses || 0) + 1;
  };

  /* ================= your own arenas ================= */
  E.ven = (c) => { const G = G_(); return ((G.ven = G.ven || {})[c] = G.ven[c] || { seat: 0, sand: 0, shade: 0, boxes: 0, look: 0, tix: 2, fmt: "pairs", cry: 0, own: 0, rep: 18, tired: {}, log: [] }); };
  E.venCost = (c, k, l) => Math.round(GL.VEN[k].base * Math.pow(1.75, l) * (0.6 + GL.CITIES[c].tier * 0.4) / 50) * 50;
  E.build = (c, k) => { const v = E.ven(c), G = G_(); if (v[k] >= 4) return "It cannot be made any better."; const n = E.venCost(c, k, v[k]); if (G.money < n) return "You need " + U.hs(n) + "."; GL.pay(-n, GL.VEN[k].name + ", arena at " + GL.CITIES[c].name, "venue"); v[k]++; v.rep = cl(v.rep + 2); return null; };
  E.set = (c, k, x) => { const v = E.ven(c); if (k === "fmt" && (GL.FORMATS[x].stage || 0) > (G_().stage || 0)) return "For a " + GL.STAGES[GL.FORMATS[x].stage].n.toLowerCase() + "."; v[k] = k === "fmt" ? x : +x; return null; };
  E.bill = (c) => (E.ven(c).own ? GL.crew().filter((f) => GL.fit(f) && f.cond > 55 && !G_().booked.some((m) => m.who === f.id || m.ally === f.id) && !f.cur).slice(0, 4) : []);
  /* what one market week should bring: used for the forecast and for the night itself */
  const Sk = (c) => E.ven(c).folk || {};
  E.gifts = (c) => ((G_().gifts || {})[c] || []);
  E.plan = (c, extra = 0) => {
    const G = G_(), v = E.ven(c), T = GL.CITIES[c].tier, F = GL.FORMATS[v.fmt], tk = GL.TICKETS[v.tix], cr = GL.CRIERS[v.cry], seats = Math.round(GL.SEATS[T] * (1 + v.seat * 0.25)), men = E.bill(c), tired = (v.tired || {})[v.fmt] || 0;
    const pull = U.clamp(0.2 + v.rep / 260 + v.sand * 0.05 + v.shade * 0.05 + v.look * 0.02 + F.pull + tk[2] + cr[2] + Math.min(0.08, G.fame / 8000) + men.reduce((n, f) => n + GL.pop(f) / 900, 0) - tired * 0.05 + ((G.stage || 0) >= 7 ? 0.12 : 0) + extra + E.gifts(c).length * 0.03 - (GL.Shows ? GL.Shows.press(c).k : 0), 0.05, 1), crowd = Math.round(seats * pull / 50) * 50;
    const gate = Math.round(crowd * tk[1] * (Sk(c).usher ? 1.08 : 1)), box = Math.round(v.boxes * 38 * T * (0.5 + pull)), wine = Math.round(crowd * 0.028), cost = Math.round(F.cost * (0.55 + T * 0.45) * (1 - v.sand * 0.06) * (1 - men.length * 0.09)), up = Math.round((22 + ["seat", "sand", "shade", "boxes", "look"].reduce((n, k) => n + v[k], 0) * 9) * (0.6 + T * 0.4)) + cr[1] + (GL.Shows ? GL.Shows.wage(c) : 0);
    return { seats, pull, crowd, gate, box, wine, cost, up, men, tired, net: gate + box + wine - cost - up, rep: F.rep };
  };
  E.night = (c) => {
    const G = G_(), v = E.ven(c), rain = R.chance(0.12) && v.shade < 2 ? -0.12 : 0, p = E.plan(c, R.n() * 0.07 + rain), T = GL.CITIES[c].tier, inn = p.gate + p.box + p.wine;
    if (inn) GL.pay(inn, "Gate and wine, " + GL.CITIES[c].name, "arena-own"); GL.pay(-(p.cost + p.up), "Running the arena, " + GL.CITIES[c].name, "venue");
    const joy = p.rep * 1.6 + v.shade * 0.3 + v.sand * 0.25 - [0, 0.2, 0.9, 2.4][v.tix] * (1 - v.look * 0.1) - p.tired * 0.8 + (rain ? -1 : 0) + (Sk(c).band ? 0.9 : 0); v.rep = cl(v.rep + (joy > 0 ? joy * (1 + v.look * 0.2) * (1 - v.rep / 130) : joy)); for (const k in v.tired) v.tired[k] = Math.max(0, v.tired[k] - (Sk(c).poet ? 0.8 : 0.6)); v.tired[v.fmt] = Math.min(4, (v.tired[v.fmt] || 0) + (Sk(c).poet ? 0.8 : 1));
    p.men.forEach((f) => { GL.addXp(f, 26 + T * 5); GL.addPop(f, 1.5); f.cond = cl(f.cond - 18); f.lastFight = G.day; if (v.fmt !== "blunt" && R.chance(Sk(c).medic ? 0.025 : 0.07)) { GL.injure(f, R.pick(["arm", "legs", "torso"]), 1); } }); if (v.boxes) GL.addInf(v.boxes);
    v.log.unshift({ d: G.day, crowd: p.crowd, inn, out: p.cost + p.up, fmt: v.fmt, rain: rain ? 1 : 0 }); if (v.log.length > 12) v.log.pop(); return p;
  };
  /* ---- a tournament with your name on the poster ---- */
  E.cupNo = (c, i) => { const G = G_(), K = GL.CUPS[i]; return G.cup ? "One tournament at a time." : K.stage && (G.stage || 0) < K.stage ? "For the " + GL.STAGES[K.stage].n.toLowerCase() + "." : D.cool("cup", 16) ? "The town needs a rest. Again " + U.inDays(D.cool("cup", 16)) + "." : G.money < K.prize + E.cupCost(c) ? "You need " + U.hs(K.prize + E.cupCost(c)) + "." : ""; };
  E.cupCost = (c) => 180 * GL.CITIES[c].tier;
  E.cup = (c, i, who = []) => { const no = E.cupNo(c, i), G = G_(), K = GL.CUPS[i]; if (no) return no; GL.pay(-K.prize - E.cupCost(c), K.name + " at " + GL.CITIES[c].name + ": prize and posters", "venue"); (G.cd = G.cd || {}).cup = G.day; G.cup = { c, i, day: G.day + 8, who: who.filter((x) => GL.F(x) && GL.isMine(x) && x !== "me").slice(0, 4) }; GL.news(K.name + " announced at " + GL.CITIES[c].name + ", with " + U.hs(K.prize) + " for the winner.", "title"); return null; };
  /* drawn, fought and paid out in three steps, so that any bout of it can also be watched */
  E.cupDraw = () => {
    const G = G_(), q = G.cup, K = GL.CUPS[q.i], mine = q.who.map(GL.F).filter((f) => f && GL.isMine(f.id) && GL.fit(f)), want = [1150, 1300, 1600][q.i];
    const pool = G.houses.flatMap((h) => h.roster).map(GL.F).filter((f) => f && f.id !== "orcus" && !f.rival && GL.fit(f)).sort((a, b) => Math.abs(a.elo - want) - Math.abs(b.elo - want)).slice(0, 18); const men = R.shuffle([...mine, ...R.shuffle(pool).slice(0, 8 - mine.length)]).slice(0, 8);
    return { q, K, mine, rounds: [men.map((f) => f.id)], names: Object.fromEntries(men.map((f) => [f.id, [f.name, f.cls, f.house, GL.isMine(f.id) ? 1 : 0]])), next: [] };
  };
  /* bout i of the round now open; first: did the first of the two win? Left out, chance decides */
  E.cupBout = (t, i, first) => {
    const l = t.rounds[t.rounds.length - 1], a = GL.F(l[i * 2]), b = GL.F(l[i * 2 + 1]), w = (first === undefined ? R.chance(GL.odds(a, b)) : first) ? a : b, o = w === a ? b : a; B.elo(a, b, w === a, 1); w.w++; o.l++; E.rec(w, o, 1, t.q.c); E.rec(o, w, 0, t.q.c); GL.addXp(w, 40 + o.lvl * 4); GL.addXp(o, 20); if (R.chance(0.2)) GL.injure(o, R.pick(["arm", "legs", "torso"]), 1);
    t.next[i] = w.id; if (t.next.filter(Boolean).length === l.length / 2) { t.rounds.push(t.next); t.next = []; } return w;
  };
  E.cupRun = () => { const t = E.cupDraw(); while (t.rounds[t.rounds.length - 1].length > 1) E.cupBout(t, t.next.length); return E.cupEnd(t); };
  E.cupEnd = (t) => {
    const G = G_(), { q, K, mine, rounds, names } = t, T = GL.CITIES[q.c].tier, v = E.ven(q.c), out = [], l = rounds[3].map(GL.F); G.cup = null;
    const w = l[0], won = GL.isMine(w.id), p = E.plan(q.c, 0.1), crowd = Math.round(Math.min(p.seats, p.crowd * K.pull) / 50) * 50, take = Math.round(crowd * Math.max(0.03, GL.TICKETS[v.tix][1]) * (1 + K.pull * 0.35)); GL.pay(take, "Gate: " + K.name + ", " + GL.CITIES[q.c].name, "arena-own"); if (won) { GL.pay(K.prize, w.name + " won your own " + K.name.toLowerCase(), "arena"); w.earn = (w.earn || 0) + K.prize; G.st.teamWins++; G.flags.ownCup = 1; const s = G.schools.find((x) => x.roster.includes(w.id)); if (s) s.rep += K.rep * 1.5; } else if (GL.house(w.house)) { const h = GL.house(w.house); h.money += K.prize; h.rep += K.rep; h.att = U.clamp(h.att + 4, -100, 100); }
    mine.forEach((f) => { f.cond = cl(f.cond - 35); f.lastFight = G.day; }); GL.addPop(w, 8 + q.i * 5); v.rep = cl(v.rep + K.rep); GL.hist(w, "Won the " + K.name.toLowerCase() + " at " + GL.CITIES[q.c].name + "."); GL.news(GL.fname(w) + " won the " + K.name.toLowerCase() + " at " + GL.CITIES[q.c].name + ".", "title"); G.st.cups = (G.st.cups || 0) + 1; G.st.munera++;
    out.push(...GL.fx({ fame: K.rep * 2 + T, rep: K.rep + T, inf: 2 + q.i * 3 })); return { q, K, rounds, names, w, won, crowd, take, out };
  };

  /* ================= gifts to a city: what the very rich do with their money ================= */
  E.giftCost = (c, k) => Math.round((GL.GIFTS[k].cost * (0.7 + GL.CITIES[c].tier * 0.3)) / 100) * 100;
  E.giftNo = (c, k) => { const G = G_(), n = E.giftCost(c, k); return !GL.free() ? "Slaves do not give presents to cities." : E.gifts(c).includes(k) ? "It stands already." : G.flags["lost_" + c] ? "There is nobody left to thank you." : G.city !== c && !G.schools.some((s) => s.city === c) && !G.arenas.includes(c) ? "Go there first, or own something there." : G.money < n ? "You need " + U.hs(n) + "." : ""; };
  E.gift = (c, k) => { const no = E.giftNo(c, k), G = G_(), K = GL.GIFTS[k]; if (no) return { no }; GL.pay(-E.giftCost(c, k), K.n + ", " + GL.CITIES[c].name, "gifts"); const l = ((G.gifts = G.gifts || {})[c] = E.gifts(c).slice()); l.push(k); const out = GL.fx(K.fx); if (l.length === 3) { out.push("You are named Patron of " + GL.CITIES[c].name); GL.hist(G.me, "Named Patron of " + GL.CITIES[c].name + "."); } GL.news(G.me.name + " has given " + GL.CITIES[c].name + " " + K.a + ".", "title"); GL.Ach.check(); return { t: K.say, out }; };

  /* ================= the bookmakers ================= */
  const CUT = 0.93; E.bets = () => { const G = G_(); return (G.bet = G.bet || { card: [], won: 0, lost: 0, n: 0, hit: 0, log: [] }); };
  E.priceOf = (p) => Math.max(1.05, Math.round((CUT / U.clamp(p, 0.03, 0.97)) * 20) / 20);
  E.maxBet = () => [0, 150, 500, 900, 2000, 4500, 9000, 16000][G_().stage || 0];
  /* what the street thinks: records and fame, which is not the same as the truth */
  E.street = (a, b) => { const form = (f) => { const r = (f.rec || []).slice(0, 5); return r.length ? r.reduce((n, x) => n + (x.w ? 1 : -1), 0) / r.length : 0; }, d = (a.elo - b.elo) / 210 + (GL.pop(a) - GL.pop(b)) / 55 + (form(a) - form(b)) * 0.35 + (a.lvl - b.lvl) * 0.06; return 1 / (1 + Math.exp(-d)); };
  E.card = () => {
    const G = G_(), K = E.bets(), busy = new Set([...[...G.booked, ...G.offers].flatMap((m) => m.foes || []), ...K.card.flatMap((b) => [b.a, b.b]), ...(G.auc ? G.auc.lots : []).map((l) => l.id)]), pool = R.shuffle(G.houses.flatMap((h) => h.roster).filter((x) => GL.F(x) && GL.fit(GL.F(x)) && !busy.has(x) && x !== "orcus")), open = GL.CITY_IDS.filter((c) => !G.flags["lost_" + c]);
    while (K.card.length < 5 && pool.length > 3) { const a = GL.F(pool.pop()), i = pool.map((x, j) => [Math.abs(GL.F(x).elo - a.elo) + R.f(0, 90) + (GL.F(x).house === a.house ? 900 : 0), j]).sort((p, q) => p[0] - q[0])[0][1], b = GL.F(pool.splice(i, 1)[0]); if (a.house === b.house) continue; const p = U.clamp(E.street(a, b) * 0.72 + GL.odds(a, b) * 0.28 + R.n() * 0.05, 0.06, 0.94); K.card.push({ id: GL.newId("b"), a: a.id, b: b.id, city: R.chance(0.5) && open.includes(G.city) ? G.city : R.pick(open), day: G.day + R.i(2, 6), p, h: [+p.toFixed(3)] }); }
    K.card.sort((x, y) => x.day - y.day);
  };
  E.odd = (b, side) => E.priceOf(side === "a" ? b.p : 1 - b.p);
  E.wager = (id, side, n) => { const G = G_(), b = E.bets().card.find((x) => x.id === id); n = Math.round(n); if (!GL.free()) return "The bookmakers do not take a slave's money."; if (!b || !GL.F(b.a) || !GL.F(b.b)) return "That bout is off."; if (b.my) return "You have already bet on this bout."; if (n < 1) return "Bet something."; if (n > E.maxBet()) return "They will not take more than " + U.hs(E.maxBet()) + " from you."; if (G.money < n) return "You do not have " + U.hs(n) + "."; GL.pay(-n, "Bet on " + GL.F(b[side]).name, "bets"); b.my = { side, n, o: E.odd(b, side) }; /* a big stake moves the price */ b.p = U.clamp(b.p + (side === "a" ? 1 : -1) * Math.min(0.06, n / 40000), 0.05, 0.95); return null; };
  E.settle = (b, aw) => {
    const G = G_(), K = E.bets(), a = GL.F(b.a), z = GL.F(b.b); K.card = K.card.filter((x) => x !== b); if (!a || !z || !a.house || !z.house || G.flags["lost_" + b.city]) { if (b.my) GL.pay(b.my.n, "Bet returned: the bout is off", "bets"); return b.my ? { off: 1, b } : null; }
    const w = aw === undefined ? R.chance(GL.odds(a, z)) : aw, x = w ? a : z, o = w ? z : a, hw = GL.house(x.house), hl = GL.house(o.house), odd = E.odd(b, w ? "a" : "b"); B.elo(a, z, w, 1); x.w++; o.l++; E.rec(x, o, 1, b.city); E.rec(o, x, 0, b.city); GL.addXp(x, 45); GL.addXp(o, 20); if (R.chance(0.7)) GL.injure(o, R.pick(["arm", "legs", "torso", "head"]), R.i(1, 2)); if (hw) { hw.rep += 2; hw.w++; hw.money += 700; } if (hl) { hl.l++; hl.money += 200; } M.push(x.cls, 0.012); M.push(o.cls, -0.01);
    const r = { d: G.day, w: x.name, l: o.name, wid: x.id, lid: o.id, wc: x.cls, lc: o.cls, city: b.city, odd, n: 0 }; if (b.my) { const hit = (b.my.side === "a") === !!w; r.my = b.my.n; r.on = b.my.side === "a" ? a.name : z.name; r.n = hit ? Math.round(b.my.n * b.my.o) : 0; K.n++; if (hit) { K.hit++; K.won += r.n - b.my.n; GL.pay(r.n, "Bet won: " + x.name, "bets"); } else K.lost += b.my.n; }
    K.log.unshift(r); if (K.log.length > 24) K.log.pop(); return r;
  };
  E.betDay = (stops) => {
    const G = G_(), K = E.bets(), done = []; K.card.forEach((b) => { const a = GL.F(b.a), z = GL.F(b.b); if (!a || !z) return; const t = GL.odds(a, z); b.p = U.clamp(b.p + (t - b.p) * 0.14 + R.n() * 0.035, 0.05, 0.95); b.h.push(+b.p.toFixed(3)); });
    K.card.slice().forEach((b) => { if (b.day < G.day || (b.day === G.day && !(b.my && b.city === G.city && !G.travel))) { const r = E.settle(b); if (r && (r.my || r.off)) done.push(r); } else if (b.day === G.day) stops.push(["ring", b.id]); }); if (done.length) stops.push(["bets", done]); if (G.day % 3 === 0 || !K.card.length) E.card();
  };

  /* ================= the other owners ================= */
  E.dareNo = (h) => { const G = G_(); return (G.stage || 0) < 4 ? "For the owner of a successful school." : D.cool("dare" + h, 20) ? "They have only just washed. Again " + U.inDays(D.cool("dare" + h, 20)) + "." : !GL.house(h).roster.map(GL.F).some((f) => f && GL.fit(f) && f.id !== "orcus") ? "They have nobody fit to fight." : ""; };
  E.stake = (h) => r10(U.clamp(300 + GL.house(h).rep * 14 + (G_().stage || 0) * 150, 400, 6000));
  /* they answer with whoever is closest to yours in strength */
  E.dareFoe = (h, f) => { const G = G_(), p = GL.power(f); return GL.house(h).roster.map(GL.F).filter((x) => x && GL.fit(x) && x.id !== "orcus" && !x.rival && !G.booked.some((m) => (m.foes || []).includes(x.id)) && !E.bets().card.some((b) => b.a === x.id || b.b === x.id)).sort((a, b) => Math.abs(Math.log(GL.power(a) / (p * 1.05))) - Math.abs(Math.log(GL.power(b) / (p * 1.05))))[0]; };
  E.dare = (h, who, n = E.stake(h)) => { const G = G_(), no = E.dareNo(h), f = GL.F(who); if (no) return no; if (!f || (who !== "me" && !GL.isMine(who))) return "Not one of yours."; if (!GL.fit(f)) return "Not fit to fight yet."; if (G.booked.some((m) => m.who === who || m.ally === who)) return "Already has a fight arranged."; if (G.money < n) return "You need " + U.hs(n) + "."; const foe = E.dareFoe(h, f); if (!foe) return "They have nobody free to fight."; GL.pay(-n, "Stake against " + GL.houseDef(h).name, "arena"); GL.house(h).money -= Math.min(GL.house(h).money, n); (G.cd = G.cd || {})["dare" + h] = G.day; const city = who === "me" ? G.city : G.schools.find((s) => s.roster.includes(who)).city, m = B.make(f, { type: "rivalry", city, foe, day: G.day + 4 }); m.name = "School against school"; m.dare = { h, n }; m.lethal = 0; B.accept(m, who); GL.news(GL.school().name + " has challenged " + GL.houseDef(h).name + ".", "school"); return null; };
  E.rivals = () => {
    const G = G_(), own = GL.crew(); /* they invest, they gossip, and they look over your wall */
    const sad = own.filter((f) => f.loyalty < 35 && f.status !== "slave" && !f.sale); if (sad.length && R.chance(0.3)) { const f = R.pick(sad), h = R.pick(G.houses); f.loyalty = cl(f.loyalty - 4); GL.news("Somebody from " + GL.houseDef(h.id).name + " has been buying drinks for " + f.name + ".", "school"); GL.toast(GL.houseDef(h.id).name + " is courting " + f.name + ". A talk or a bonus would help.", "bad"); }
    if (G.day % 24 === 0) { const l = R.shuffle(G.houses.flatMap((h) => h.roster).map(GL.F).filter((f) => f && GL.fit(f) && f.id !== "orcus")).sort((a, b) => b.elo - a.elo).slice(0, 8); let q = R.shuffle(l); while (q.length > 1) { const nx = []; for (let i = 0; i + 1 < q.length; i += 2) nx.push(R.chance(GL.odds(q[i], q[i + 1])) ? q[i] : q[i + 1]); q = nx; } const w = q[0]; if (w) { GL.addPop(w, 10); const h = GL.house(w.house); if (h) { h.rep += 10; h.money += 3000; } M.push(w.cls, 0.06); GL.news(GL.fname(w) + " has won the owners' cup in " + GL.CITIES[R.pick(GL.CITY_IDS.filter((c) => !G.flags["lost_" + c]))].name + ".", "title"); } }
    /* a full yard is an expensive yard: the weakest is let go, and somebody smaller picks them up */
    G.houses.forEach((h) => { if (h.roster.length <= 9 + Math.round(GL.houseDef(h.id).str / 5)) return; const f = h.roster.map(GL.F).filter((x) => x && !x.famous && !x.rival && !Object.values(G.titles).includes(x.id) && !G.booked.concat(G.offers).some((m) => (m.foes || []).includes(x.id)) && !E.bets().card.some((b) => b.a === x.id || b.b === x.id) && !(G.auc ? G.auc.lots : []).some((l) => l.id === x.id)).sort((a, b) => a.elo - b.elo)[0], to = f && G.houses.filter((x) => x !== h && x.roster.length < 7).sort((a, b) => a.roster.length - b.roster.length)[0]; if (!f) return; h.roster = h.roster.filter((x) => x !== f.id); if (to) { const n = r10(M.worth(f) * 0.6); f.house = to.id; to.roster.push(f.id); to.money = Math.max(0, to.money - n); h.money += n; M.log(f, h.id, to.id, n, "transfer"); GL.hist(f, "Transferred to " + GL.houseDef(to.id).name + "."); } else delete G.fighters[f.id]; });
    /* an arena somewhere needs a new owner */
    if (GL.free() && G.rep > 120 && !(G.arDeal && G.arDeal.until >= G.day) && R.chance(0.09)) { const l = GL.World.open().filter((c) => c !== "rome" && !G.arenas.includes(c)); if (l.length) { const c = R.pick(l); G.arDeal = { c, until: G.day + 20 }; GL.news("The owner of the arena at " + GL.CITIES[c].name + " has lost at dice. It is for sale at 30% less, for twenty days.", "title"); GL.toast("The arena at " + GL.CITIES[c].name + " is for sale at 30% less.", "quest"); } }
    Object.values(G.fighters).forEach((f) => { if (f.house && f.pop !== undefined) f.pop = U.clamp(f.pop - (f.pop > 30 ? 0.7 : 0.2), 0, 100); });
  };

  /* ================= every day, every week ================= */
  E.day = (stops) => {
    const G = G_(); if (GL.free()) E.betDay(stops); M.day(stops); if (G.schools.length) E.people(stops); if (G.cup && G.cup.day <= G.day) { if (G.arenas.includes(G.cup.c)) stops.push(["cup"]); else { GL.pay(GL.CUPS[G.cup.i].prize, "Prize money returned", "venue"); G.cup = null; } } (E.done || []).splice(0).forEach(([id, k, r]) => stops.push(["note", (GL.F(id) || { name: "Somebody" }).name + " is now " + GL.COURSE.ranks[r].toLowerCase() + " in " + GL.COURSES[k].name.toLowerCase() + "."])); E.climb(stops);
  };
  E.week = () => { const b = E.books(), l = b.wk[b.wk.length - 1], n = Object.values(G_().gifts || {}).flat().length; if (n) GL.addInf(n * 0.5); M.drift(); E.rivals(); if (l) l.v = E.wealth().all; };
})(globalThis.GL);
