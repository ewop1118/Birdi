/* Wyrmcrown · js/road.js: the months before anybody calls you a lord. Days, places, work, prices, who is where at what hour, who remembers what,
   and which story is ready to go on. The words are in js/tale.js and js/voices.js. No pictures. */
(function (GL, WY) {
  "use strict";
  const { Sim } = WY, clamp = GL.U.clamp, rnd = () => Sim.rnd(), pick = (L) => L[Math.floor(rnd() * L.length)], S = () => WY.S, R = () => WY.S.road, Rd = (WY.Road = {});
  Rd.PART = ["Morning", "Afternoon", "Evening", "Night"];
  /* the vale. x, y are on the map; to: parts of a day on foot */
  Rd.PLACES = {
    crow: { n: "The Hanged Crow", s: "an inn at a crossroads", x: 500, y: 330, inn: 2, room: "The common room", d: "Beer, beds, and every rumour in the vale, some of them true." },
    mill: { n: "Millbrook", s: "a farming village", x: 300, y: 270, d: "Forty roofs, one mill, two families who do not speak.", bed: "Godwin Reed's barn" },
    kings: { n: "Kingsferry", s: "a market town", x: 700, y: 300, inn: 3, room: "The guildhall", d: "A bridge, a market every seventh day, and people who count." },
    hall: { n: "Ravenhall", s: "Lord Edric's castle", x: 590, y: 120, room: "The great hall", d: "Old walls, eleven good arms, and a lord with a cough.", bed: "the guardroom" },
    abbey: { n: "St Osyth's", s: "an abbey", x: 215, y: 420, room: "The library", d: "Bells, bees and books. They will feed anybody once.", bed: "the pilgrims' bench" },
    wood: { n: "The Grimwood", s: "a forest", x: 410, y: 480, d: "Charcoal burners, wolves, and people with reasons to be here.", rough: 1 },
    thorn: { n: "Thornwick", s: "what is left of a village", x: 330, y: 110, d: "Ash, a well, and forty graves or none.", rough: 1 },
    harrow: { n: "Harrow Court", s: "Lord Harrow's house", x: 850, y: 170, room: "The long hall", d: "Clean gravel, good horses, and a grudge a hundred years old." },
    quay: { n: "Saint's Quay", s: "a harbour", x: 850, y: 470, inn: 2, room: "The Drowned Bell", d: "Fish, tar, foreign coins, and ships nobody asks about." },
  };
  const WAY = { "crow-mill": 1, "crow-kings": 1, "crow-hall": 1, "crow-wood": 1, "crow-abbey": 2, "mill-abbey": 1, "mill-thorn": 1, "abbey-wood": 1, "hall-thorn": 1, "hall-harrow": 2, "kings-harrow": 1, "kings-quay": 1, "kings-hall": 1, "wood-quay": 2 };
  Rd.WAY = WAY; Rd.leg = (a, b) => WAY[a + "-" + b] || WAY[b + "-" + a] || 0;
  Rd.path = (a, b) => { const D = { [a]: 0 }, P = {}, todo = Object.keys(Rd.PLACES); while (todo.length) { todo.sort((x, y) => (D[x] ?? 99) - (D[y] ?? 99)); const u = todo.shift(); if (u === b) break; for (const v of todo) { const l = Rd.leg(u, v); if (l && (D[u] ?? 99) + l < (D[v] ?? 99)) { D[v] = D[u] + l; P[v] = u; } } } const L = [b]; while (P[L[0]]) L.unshift(P[L[0]]); return { legs: L.slice(1), t: D[b] || 0 }; };
  /* a horse saves you one part of a day in every two, but never the last one */
  Rd.time = (a, b) => { const t = Rd.path(a, b).t; return S().horse ? Math.max(1, Math.ceil(t / 2)) : t; };

  /* ---- skills. You get better at what you do, and at nothing else ---- */
  Rd.SKILL = { arms: ["Arms", "Blows, blocks, and standing where you were put"], lead: ["Leading", "People go where you point"], words: ["Words", "Letters, lies, law, and knowing when to stop"], trade: ["Trade", "What a thing costs, and what it is worth"], wild: ["The wild", "Tracks, weather, wolves, and sleeping out"] };
  const NEED = [0, 4, 11, 22, 38, 60]; Rd.sk = (k) => { const v = R() ? R().sk[k] || 0 : 0; let n = 0; while (n < 5 && v >= NEED[n + 1]) n++; return n; }; Rd.skNext = (k) => { const n = Rd.sk(k); return n > 4 ? 1 : (R().sk[k] - NEED[n]) / (NEED[n + 1] - NEED[n]); };
  Rd.WAYS = { soldier: ["Soldier", "Ravenhall's wall"], merchant: ["Merchant", "Other people's wool"], village: ["Friend of the villages", "Millbrook, and people like it"], dogs: ["Sword for hire", "Tess and what is left of the Dogs"], wood: ["Friend of the wood", "Maud's people"], court: ["At court", "Harrow, and houses like it"], church: ["Friend of the abbey", "Bells and books"] };
  const RANK = { soldier: ["Stands at a gate", "Man-at-arms of Ravenhall", "Serjeant of Ravenhall", "Aldous's right hand"], merchant: ["Carries wool", "Vane's carrier", "Factor of Vane and Company", "Partner in Vane and Company"], village: ["Lends a hand at Millbrook", "Known in the villages", "Speaks for Millbrook", "The villages' own"], dogs: ["Fights for coin", "One of Tess's", "Second to One-Ear Tess", "Captain of the Dogs"], wood: ["Lets Maud's people pass", "Knows the wood", "Trusted in the wood", "The wood's friend at court"], court: ["Stands on lawns", "A face at Harrow Court", "Welcome at Harrow Court", "Spoken of in the great houses"], church: ["Eats the abbey's bread", "The abbey's friend", "Knows what the abbey knows", "Has the abbess's ear"] };
  Rd.top = () => { const w = R().way; return Object.keys(Rd.WAYS).sort((a, b) => (w[b] || 0) - (w[a] || 0))[0]; };
  Rd.title = () => { if (R().pro === 2) return "Forty silver, owed"; if (R().pro) return { peasant: "Of Thornwick", thrall: "Nobody's", sword: "A bad pedlar", bastard: S().flags.alias ? `Calling yourself ${S().flags.alias}` : "In hiding" }[S().start]; const k = Rd.top(), v = R().way[k] || 0; return v < 2 ? "Nobody in particular" : RANK[k][v > 26 ? 3 : v > 15 ? 2 : v > 6 ? 1 : 0]; };

  /* ---- the first day of it ---- */
  const base = () => ({ day: 0, t: 0, at: "crow", in: 0, q: {}, op: {}, mem: {}, met: {}, said: {}, last: {}, sk: { arms: 0, lead: 0, words: 0, trade: 0, wild: 0 }, way: {}, goods: {}, cart: 0, news: [], diary: [], done: [], enc: [], used: {}, w: {}, tired: 0, slate: 0 });
  const cast = () => (R().pro === 2 ? WY.IRON : R().pro ? WY.OLD : WY.VOICES); Rd.key = () => (R().pro ? (R().pro === 2 ? "cut" : "old") : R().at); Rd.cast = cast; Rd.start = (s) => { s.road = base(); const k = s.start; if (k === "sword") { s.road.sk.arms = 11; s.road.sk.wild = 4; } else if (k === "bastard") { s.road.sk.words = 5; s.road.sk.arms = 4; } else if (k !== "thrall") s.road.sk.wild = 5; if (s.band.includes("jory")) s.road.op.jory = 20; for (const q in WY.TALE) s.road.q[q] = { s: 0, d: 0 }; return s.road; };
  Rd.on = () => !!(S() && S().road && !S().road.over && S().stage === "nobody");
  Rd.fix = (s) => { if (!s.road) return; const b = base(); for (const k in b) if (s.road[k] === undefined) s.road[k] = b[k]; for (const q in WY.TALE || {}) if (!s.road.q[q]) s.road.q[q] = { s: 0, d: s.road.day }; };
  const M = ["June", "July", "August", "September", "October", "November", "December"], ML = [30, 31, 31, 30, 31, 30, 31]; /* r: whose road. The front door asks about a life that nobody has picked up yet */ Rd.date = (d = R().day, r = R()) => { let n = d + (r.pro === 2 ? 7 : r.pro ? 22 : 28), m = 0; while (n > ML[m] && m < 6) { n -= ML[m]; m++; } return `${n} ${M[m]}`; }; Rd.month = () => Rd.date().split(" ")[1];
  Rd.sky = () => { if (R().pro === 2) return ["grey", "mist", "rain", "grey", "storm", "mist"][R().day] || "grey"; if (R().pro) return ["fair", "mist", "grey", "fair"][R().day] || "fair"; const s = S(), d = R().day, n = (Math.imul(s.seed ^ (d * 7919), 0x5bd1e995) >>> 0) % 100; return n < 13 ? "rain" : n < 18 ? "storm" : n < 27 ? "mist" : n < 45 ? "grey" : "fair"; };
  Rd.market = () => R().day % 7 === 3; Rd.autumn = () => R().day > 74;

  /* ---- people: who, where, when ---- */
  Rd.op = (id) => (R().op[id] || 0); Rd.feel = (id) => { const v = Rd.op(id); return v > 55 ? ["Would walk through fire for you", 5] : v > 30 ? ["Trusts you", 4] : v > 10 ? ["Likes you", 3] : v > -10 ? ["Has not decided", 2] : v > -35 ? ["Does not like you", 1] : ["Hates you", 0]; };
  Rd.like = (id, n) => { const r = R(), b = r.op[id] || 0; r.op[id] = clamp(b + n, -100, 100); };
  Rd.mem = (id, k) => (R().mem[id] || []).some((m) => m[1] === k);
  /* where somebody is now: [place, inside or not, x] or null */
  Rd.where = (id, r = R()) => { const V = cast()[id]; if (!V || Sim.gone(id) || (V.if && !V.if(S(), r))) return null; const w = V.at(r, S()); return w ? { p: w[0], in: w[1] || 0, x: w[2] || 640, y: w[3] || 0, do: w[4] || "" } : null; };
  Rd.here = () => { const r = R(); return Object.keys(cast()).map((id) => [id, Rd.where(id)]).filter(([, w]) => w && w.p === r.at && !!w.in === !!r.in).map(([id, w]) => ({ id, ...w })); };

  /* ---- stories ---- */
  Rd.step = (q) => { const T = WY.TALE[q], p = R().q[q], st = T && p && !p.end && (T.pro || 0) === (R().pro || 0) ? T.steps[p.s] || null : null; if (st && st.stop && st.stop(S(), R())) { p.end = 1; R().done.push(q); return null; } return st; };
  /* is this step ready, and if not, is it at least known about? */
  Rd.ready = (q) => { const r = R(), p = r.q[q], st = Rd.step(q); if (!st) return 0; if (st.if && !st.if(S(), r)) return 0; return r.day - p.d >= (st.wait || 0) ? 2 : 1; };
  const by = (st) => (typeof st.by === "string" ? { [st.by]: st.node } : typeof st.by === "function" ? st.by(S()) : st.by || {}); Rd.by = by;
  /* what this person has to say that matters: [story, node] */
  Rd.offer = (id) => { for (const q in WY.TALE) if (Rd.ready(q) === 2) { const st = Rd.step(q), n = by(st)[id]; if (n && (st.t === undefined || R().t >= st.t)) return [q, n]; } return null; };
  /* something that happens because you are standing here */
  Rd.arrive = () => { const r = R(); for (const q in WY.TALE) if (Rd.ready(q) === 2) { const st = Rd.step(q); if (st.on && (st.on === r.at || st.on === "any") && (st.t === undefined || r.t >= st.t) && (st.in === undefined || !!st.in === !!r.in)) return [q, st.node]; } return null; };
  /* the messenger: somebody wants you, and says why */
  Rd.call = () => { const r = R(); for (const q in WY.TALE) if (Rd.ready(q) === 2) { const st = Rd.step(q), p = r.q[q]; if (st.call && p.called !== p.s) return { q, st, t: typeof st.call === "function" ? st.call(S()) : st.call }; } return null; };
  Rd.advance = (q, to) => { const r = R(), p = r.q[q], T = WY.TALE[q]; if (!p || p.end) return; const st = T.steps[p.s]; p.log = p.log || []; if (st) { const l = typeof st.log === "function" ? st.log(S()) : st.log; if (l) p.log.push([r.day, l]); } p.s = to ?? p.s + 1; p.d = r.day; while (T.steps[p.s] && T.steps[p.s].skip && T.steps[p.s].skip(S())) p.s++; if (!T.steps[p.s]) { p.end = 1; r.done.push(q); } };
  /* the open page of the journal: what you know, why it matters, where it goes */
  Rd.journal = () => { const s = S(), r = R(), out = []; for (const q in WY.TALE) { const T = WY.TALE[q], p = r.q[q], st = Rd.step(q), v = Rd.ready(q); if ((T.pro || 0) !== (r.pro || 0) && !(p.end && p.log)) continue; if (p.end || p.s > 0 || (st && st.hint) || (v && st && !st.quiet)) { const lead = !st ? "" : v === 2 || !st.soon ? (typeof st.lead === "function" ? st.lead(s, r) : st.lead) : st.soon; out.push({ q, n: T.n, main: T.main, end: p.end, log: p.log || [], lead: p.end ? T.last && (typeof T.last === "function" ? T.last(s) : T.last) : lead, at: v === 2 && st ? Rd.goal(st) : "", ats: v === 2 && st && !p.end ? Rd.goals(st) : [], ready: v === 2 }); } } return out.sort((a, b) => (a.end || 0) - (b.end || 0) || (b.main || 0) - (a.main || 0) || (b.ready ? 1 : 0) - (a.ready ? 1 : 0)); };
  /* everywhere that a story could go next: sometimes that is a choice of four people */ Rd.goals = (st) => { if (st.on && st.on !== "any") return [st.on]; return [...new Set(Object.keys(by(st)).map((id) => { const w = Rd.where(id); return w && w.p; }).filter(Boolean))]; };
  Rd.goal = (st) => { if (st.on && st.on !== "any") return st.on; const L = Object.keys(by(st)); if (L.length !== 1) return ""; const w = Rd.where(L[0]); return w ? w.p : st.at || ""; };

  /* ---- what a choice does out here ---- */
  const SAY = (id) => Sim.name(id).split(" ").slice(0, 2).join(" ");
  Rd.take = (fx, say) => {
    const r = R(); if (!r) return; if (fx.op) for (const id in fx.op) { Rd.like(id, fx.op[id]); if (!Sim.gone(id)) say(`${SAY(id)} ${fx.op[id] > 0 ? (fx.op[id] > 14 ? "will not forget that" : "likes that") : fx.op[id] < -14 ? "will not forgive that" : "does not like that"}`, fx.op[id] > 0); }
    if (fx.mem) for (const id in fx.mem) (r.mem[id] = r.mem[id] || []).push([r.day, fx.mem[id]]); if (fx.sk) for (const k in fx.sk) { const b = Rd.sk(k); r.sk[k] = (r.sk[k] || 0) + fx.sk[k]; if (Rd.sk(k) > b) say(`${Rd.SKILL[k][0]} is now ${Rd.sk(k)}`, 1); } if (fx.way) for (const k in fx.way) { const a = Rd.title(); r.way[k] = (r.way[k] || 0) + fx.way[k]; if (Rd.title() !== a) say(`You are now: ${Rd.title()}`, 1); }
    if (fx.goods) for (const k in fx.goods) r.goods[k] = Math.max(0, (r.goods[k] || 0) + fx.goods[k]); if (fx.w) Object.assign(r.w, fx.w); if (fx.news) Rd.tell(fx.news); if (fx.go) { r.at = fx.go; r.in = fx.inside || 0; } if (fx.pass) Rd.pass(fx.pass); if (fx.days) for (let i = 0; i < fx.days; i++) Rd.dawn([]); if (fx.next) Rd.advance(fx.next, fx.to);
  };
  Rd.tell = (t) => { const r = R(); r.news.push([r.day, t]); if (r.news.length > 24) r.news.shift(); };

  /* ---- time ---- */
  Rd.pass = (n = 1) => { const r = R(); r.t = Math.min(3, r.t + n); };
  /* a night, wherever you spend it. rough: 1 outside */
  Rd.bed = () => { const r = R(), P = Rd.PLACES[r.at]; if (r.pro === 2) return { k: "shed", c: 0, t: WY.Iron.tally() < WY.Iron.QUOTA ? "Short of the count" : "The long shed" }; if (r.pro) return { k: "bed", c: 0, t: S().start === "peasant" ? "Go home to bed" : "Sleep in the church barn" }; if (P.inn && !(r.w.closed === r.at)) return { k: "inn", c: r.at === "crow" && Rd.op("nan") > 45 ? 0 : P.inn, t: r.at === "crow" && Rd.op("nan") > 45 ? "Nan has stopped charging you" : `A bed, ${P.inn} gold` }; if (P.bed && (r.at !== "hall" || (r.way.soldier || 0) > 1 || S().flags.sworn)) return { k: "bed", c: 0, t: `Sleep in ${P.bed}` }; return { k: "rough", c: 0, t: "Sleep in a hedge" }; };
  Rd.sleep = (how) => { const s = S(), r = R(), out = [], b = Rd.bed(), k = how || (b.k === "inn" && s.gold < b.c ? "rough" : b.k); if (k === "inn") { s.gold -= b.c; s.hp = Math.min(1, s.hp + 0.45); if (b.c) out.push([`−${b.c} gold for a bed`, null]); } else if (k === "bed") s.hp = Math.min(1, s.hp + 0.3); else if (k === "shed") s.hp = Math.min(1, s.hp + 0.02); else { const w = Rd.sk("wild"); s.hp = clamp(s.hp + (w > 2 ? 0.16 : w > 0 ? 0.08 : -0.05) - (/rain|storm/.test(Rd.sky()) ? 0.08 : 0), 0.25, 1); r.sk.wild += 1; out.push([/rain|storm/.test(Rd.sky()) ? "You sleep in a hedge, in the rain. The hedge does not help" : "You sleep in a hedge. Something walks over you", null]); } Rd.dawn(out); return out; };
  Rd.dawn = (out) => {
    const s = S(), r = R(); r.day++; r.t = 0; if (Rd.tidy) Rd.tidy(); /* bread */ if (s.food > 0) s.food = Math.max(0, s.food - 1); else if (s.gold >= 1) s.gold -= 1; else { s.hp = clamp(s.hp - 0.1, 0.25, 1); out.push(["You have eaten nothing since yesterday", 0]); } if (r.pro === 2) WY.Iron.night(out);
    /* the country does not wait for you */ for (const E of WY.TIDES || []) if (!r.used["w:" + E.id] && r.day >= E.day && (!E.if || E.if(s, r))) { r.used["w:" + E.id] = 1; const t = typeof E.t === "function" ? E.t(s, r) : E.t; if (E.fx) Sim.apply(E.fx); if (t) { Rd.tell(t); if (E.loud) out.push([t, null]); } }
    r.shift = r.shift || {}; for (const p in Rd.PLACES) for (const g in Rd.GOODS) { const k = p + g; r.shift[k] = clamp((r.shift[k] || 0) * 0.9 + (rnd() - 0.5) * 0.12, -0.4, 0.4); }
  };

  /* ---- buying and selling. m: what a thing is worth in that place ---- */
  Rd.GOODS = { wool: { n: "Wool", i: "comb", c: 6, m: { mill: 0.7, abbey: 0.8, kings: 1, harrow: 1, quay: 1.45 } }, grain: { n: "Barley", i: "bowl", c: 3, m: { mill: 0.65, kings: 1, abbey: 0.9, crow: 1.1, quay: 1.3, hall: 1.35 } }, salt: { n: "Salt", i: "shield", c: 5, m: { quay: 0.65, kings: 1, mill: 1.35, abbey: 1.3, crow: 1.2, hall: 1.2 } }, iron: { n: "Iron", i: "hammer", c: 9, m: { quay: 0.75, kings: 1, hall: 1.4, harrow: 1.3 } }, honey: { n: "Honey", i: "drop", c: 7, m: { abbey: 0.65, kings: 1.1, crow: 1.2, harrow: 1.45, quay: 1.1 } }, pelts: { n: "Pelts", i: "paw", c: 7, m: { wood: 0.7, kings: 1.1, harrow: 1.3, quay: 1.35 } } };
  Rd.hold = () => 3 + (S().horse ? 5 : 0) + (R().cart ? 12 : 0); Rd.load = () => Object.values(R().goods).reduce((a, b) => a + b, 0);
  Rd.price = (g, p, sell) => { const G = Rd.GOODS[g], m = G.m[p]; if (!m) return 0; const r = R(), k = 1 + ((r.shift || {})[p + g] || 0) + (Rd.market() && p === "kings" ? 0.08 : 0) + (r.w.dear === g ? 0.5 : 0); return Math.max(1, Math.round(G.c * m * k * (sell ? 0.86 + Rd.sk("trade") * 0.03 : 1.06 - Rd.sk("trade") * 0.02))); };
  Rd.deal = (g, n) => { const s = S(), r = R(); if (n > 0) { const c = Rd.price(g, r.at); if (s.gold < c * n || Rd.load() + n > Rd.hold()) return false; s.gold -= c * n; r.goods[g] = (r.goods[g] || 0) + n; r.paid = r.paid || {}; r.paid[g] = c; } else { if ((r.goods[g] || 0) < -n) return false; const c = Rd.price(g, r.at, 1); s.gold += c * -n; r.goods[g] += n; if (c > ((r.paid || {})[g] || c)) { Rd.take({ sk: { trade: -n * 0.35 } }, () => 0); if (r.used.sold !== r.day) { r.used.sold = r.day; Rd.take({ way: { merchant: 0.5 } }, () => 0); } } } return true; };

  /* ---- work: always there, never the point ---- */
  Rd.jobs = () => (WY.WORK || []).filter((j) => (j.pro || 0) === (R().pro || 0) && j.at === R().at && !!j.in === !!R().in && (!j.if || j.if(S(), R())));
  Rd.jobNo = (j) => { const r = R(); if (r.t > (j.last ?? 2)) return "Too late in the day"; if (j.rest && r.day - (r.used["j:" + j.id] ?? -99) < j.rest) return j.wait || "Not again so soon"; if (j.sk && Rd.sk(j.sk[0]) < j.sk[1]) return `Needs ${Rd.SKILL[j.sk[0]][0]} ${j.sk[1]}`; return ""; };
  Rd.work = (j, q) => { const r = R(); r.used["j:" + j.id] = r.day; const n = (r.used["n:" + j.id] = (r.used["n:" + j.id] || 0) + 1), /* q: how well you did it, if you did it yourself. Nobody is paid nothing */ hand = q === undefined || q === null ? 1 : q > 0.9 ? 2 : q > 0.66 ? 1.5 : q > 0.34 ? 1 : 0.5, pay = j.pay ? Math.max(1, Math[hand > 1 ? "ceil" : "round"](j.pay * hand * (j.up ? 1 + Rd.sk(j.up) * 0.2 : 1))) : 0, out = Sim.apply({ gold: pay, ...(j.fx || {}), ...(hand > 1 ? { xp: ((j.fx || {}).xp || 0) + (hand - 1) * 12 } : {}) }); if (j.iron) out.push(...WY.Iron.work(hand)); r.t = Math.min(3, r.t + (j.long || 1)); return { t: j.t[(n - 1) % j.t.length], out }; };
  /* several days of the same thing. Stops when somebody comes looking for you */
  Rd.stay = (j, days) => { const s = S(), out = [], g0 = s.gold; let n = 0; for (let i = 0; i < days; i++) { if (!Rd.jobNo(j)) { Rd.work(j); n++; } Rd.sleep(); if (Rd.call() || Rd.arrive()) { i = days; } } const d = Math.round(s.gold - g0); out.push([`${n} day${n === 1 ? "" : "s"} of work`, null]); if (d) out.push([`${d > 0 ? "+" : "−"}${Math.abs(d)} gold, when everything is paid`, d > 0]); return { n, out }; };

  /* ---- the road itself ---- */
  Rd.meet = (from, to) => { const s = S(), r = R(), L = (WY.MEETS || []).filter((m) => !r.enc.includes(m.id) && (!m.from || r.day >= m.from) && (!m.on || m.on.includes(from) || m.on.includes(to)) && (!m.if || m.if(s, r))); if (!L.length || (r.day - (r.lastEnc ?? -9) < 2 && r.lastEnc !== undefined) || rnd() > 0.55) return null; const m = L[Math.floor(rnd() * L.length)]; r.enc.push(m.id); r.lastEnc = r.day; return m.id; };
  /* returns { met: node or null } and puts you there. Night falls on the slow */
  Rd.go = (to) => { const r = R(); if (r.pro) return { met: null, late: 0, t: 0 }; const a = r.at, t = Rd.time(a, to); let late = 0; if (r.t + t > 3) { late = 1; Rd.dawn([]); r.t = Math.min(2, Math.max(0, t - 1)); } else r.t += t; r.at = to; r.in = 0; const met = Rd.meet(a, to); r.met[to] = r.met[to] || r.day + 1; return { met, late, t }; };

  /* ---- talk. The most pressing thing first, nothing twice until everything has been said ---- */
  const val = (f) => (typeof f === "function" ? f(S(), R()) : f);
  Rd.greet = (id) => { const r = R(), V = cast()[id], first = !r.met[id]; if (first) { r.met[id] = r.day + 1; return val(V.hello); } const key = (i) => id + ":" + i, L = V.lines.map((l, i) => ({ l, i })).filter(({ l }) => !l.if || l.if(S(), r)), fresh = L.filter(({ i }) => !r.said[key(i)]), hot = fresh.filter(({ l }) => l.p), from = hot.length ? hot : fresh.length ? fresh : []; if (!from.length) { const n = V.idle || ["They nod at you."]; let i = Math.floor(rnd() * n.length); if (r.last[id] === i) i = (i + 1) % n.length; r.last[id] = i; return n[i]; } const q = hot.length ? from[0] : pick(from); r.said[key(q.i)] = r.day + 1; const t = val(q.l.t); if (q.l.fx) Sim.apply(q.l.fx); return t; };
  Rd.topics = (id) => { const r = R(); return (cast()[id].ask || []).map((a, i) => ({ a, i })).filter(({ a, i }) => (!r.said[id + "?" + i] || a.often) && (!a.if || a.if(S(), r))).slice(0, 4); };
  Rd.ask = (id, i) => { const r = R(), a = cast()[id].ask[i]; r.said[id + "?" + i] = r.day + 1; return { t: val(a.a), out: Sim.apply(a.fx || null) }; };

  /* ---- who will stand up for you ---- */
  Rd.friends = (n = 32) => Object.keys(WY.VOICES).filter((id) => !Sim.gone(id) && Rd.op(id) >= n && WY.VOICES[id].vouch);
  /* the wall at Ravenhall: everybody you ever helped, or did not */
  Rd.muster = () => { const s = S(), r = R(), f = s.flags, men = { spear: 0, sword: 0, bow: 0, knight: 0 }, who = []; const add = (t, m) => { who.push(t); for (const k in m) men[k] += m[k]; }; if (!r) return { men, who }; if (r.w.levy) add("Millbrook, with pitchforks, in step", { spear: 5 }); if (f.maudFriend && !Sim.gone("maud")) add("Green Maud's people, who say they are only here for the view", { bow: 5 }); if (f.dogsMine) add("Tess, and what is left of the Dogs", { sword: 4 }); if (f.harrowFriend) add("Forty hooves: Lord Harrow's riders, to everybody's surprise", { knight: 2, spear: 2 }); if ((r.way.merchant || 0) > 10) add("Six of Dame Oriel's carters, paid in advance", { spear: 3 }); if ((r.way.soldier || 0) > 10) add("The gate watch, who asked to stand next to you", { sword: 2, spear: 1 }); return { men, who }; };
  Rd.end = () => { const s = S(), r = R(); if (!r || r.over) return; r.over = 1; s.turn += s.turn % 2 ? 0 : 1; s.food = Math.max(s.food, 20); const m = Rd.muster(); return m; };
})(globalThis.GL, globalThis.WY);
