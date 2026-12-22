/* Gladiator · sim/season.js: things that go on for months. The League of the Six Gates, one rival who grows up beside you,
   the ranks and quarrels inside your school, what the town is going through, and what is hidden in it. No DOM. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, G_ = () => GL.G, D = GL.Deeds, B = GL.Bouts, E = GL.Events;

  /* ================= the league ================= */
  const L = (GL.League = {});
  L.DIV = [{ n: "Campanian League", fee: 400, prize: 2600, k: 0.9, fame: 40, d: "Small arenas and loud families." }, { n: "Italian League", fee: 1200, prize: 7500, k: 1, fame: 90, d: "Schools with marble in the bath house." }, { n: "Imperial League", fee: 3000, prize: 20000, k: 1.1, fame: 180, d: "The best houses there are. The Emperor reads the table." }];
  L.fit = () => { const G = G_(), l = GL.crew().filter(GL.fit); if (GL.fit(G.me) && !G.travel) l.unshift(G.me); return l; };
  L.no = () => { const G = G_(), d = L.DIV[G.leagueDiv || 0]; return !G.schools.length ? "You need a school of your own." : GL.crew().length < 2 ? "You need at least two fighters besides yourself." : G.money < d.fee ? "The entry fee is " + U.hs(d.fee) + "." : ""; };
  L.join = () => {
    const G = G_(), no = L.no(); if (no) return no; if (G.league && !G.league.over) return "You are already in it."; const div = G.leagueDiv || 0, d = L.DIV[div]; GL.pay(-d.fee, "Entry: " + d.n, "deals");
    const H = G.houses.filter((h) => h.roster.length >= 3).sort((a, b) => a.rep - b.rep), at = Math.round((H.length - 5) * div / 2), t = H.slice(at, at + 5).map((h) => h.id), ids = ["me", ...t];
    /* six schools, five rounds: everybody meets everybody once */
    const rounds = [], q = ids.slice(1); for (let r = 0; r < 5; r++) { const o = ["me", ...q]; rounds.push([0, 1, 2].map((i) => [o[i], o[5 - i]])); q.unshift(q.pop()); }
    G.league = { div, n: (G.league ? G.league.n : 0) + 1, round: 0, day: G.day + 6, rounds, t: Object.fromEntries(ids.map((x) => [x, { p: 0, w: 0, l: 0, b: 0 }])), log: [] };
    GL.news(GL.school().name + " has entered the " + d.n + ".", "school"); return null;
  };
  L.foe = () => { const l = G_().league; if (!l || l.over) return null; const x = l.rounds[l.round].find((p) => p.includes("me")); return x[0] === "me" ? x[1] : x[0]; };
  L.name = (id) => (id === "me" ? (GL.school() || { name: "You" }).name : GL.houseDef(id).name);
  L.due = () => { const G = G_(), l = G.league; return !!(l && !l.over && G.schools.length && (l.cur || l.day <= G.day)); };
  L.table = () => { const t = G_().league.t; return Object.keys(t).map((id) => ({ id, ...t[id] })).sort((a, b) => b.p - a.p || b.b - a.b || (a.id === "me" ? -1 : 1)); };
  /* the other side's three, in the order they will walk out */
  L.their = () => {
    const G = G_(), l = G.league, d = L.DIV[l.div], us = [G.me, ...GL.crew()].map((f) => GL.power(f)).sort((a, b) => b - a).slice(0, 3), used = [];
    if (l.foes && l.foes.every((x) => GL.F(x))) return l.foes.map(GL.F);
    const ros = GL.house(L.foe()).roster.map(GL.F).filter((f) => f && f.id !== "orcus" && !f.rival && GL.fit(f));
    us.forEach((p) => { const want = p * d.k * R.f(0.93, 1.07), x = ros.filter((f) => !used.includes(f.id)).sort((a, b) => Math.abs(Math.log(GL.power(a) / want)) - Math.abs(Math.log(GL.power(b) / want)))[0]; if (x && Math.abs(Math.log(GL.power(x) / want)) < 0.1) used.push(x.id); else { const s = B.stranger(G.me, want); used.push(s.id); } });
    l.foes = R.shuffle(used); return l.foes.map(GL.F);
  };
  /* three bouts are booked for today; pick holds up to three fighter ids, or null for an empty place */
  L.send = (pick) => {
    const G = G_(), l = G.league, foes = L.their(), city = GL.school().city; l.cur = { foe: L.foe(), res: [null, null, null], who: pick };
    foes.forEach((x, i) => { const f = pick[i] && GL.F(pick[i]); if (!f) { l.cur.res[i] = 0; return; } const m = B.make(f, { type: "duel", city, foe: x, day: G.day }); m.lethal = 0; m.league = 1; m.li = i; m.purse = Math.round(m.purse * 0.7 / 10) * 10; m.name = L.DIV[l.div].n + ", " + ["first", "second", "third"][i] + " bout"; B.accept(m, f.id); m.who = f.id; });
    G.booked.sort((a, b) => a.day - b.day || (a.li || 0) - (b.li || 0));
  };
  L.left = () => G_().booked.filter((m) => m.league).sort((a, b) => a.li - b.li);
  GL.on("bout", (S) => { const l = G_().league; if (S.m.league && l && l.cur) l.cur.res[S.m.li] = S.win ? 1 : 0; });
  const strong = (id) => { const h = GL.house(id); return h ? h.roster.map(GL.F).filter(Boolean).map((f) => GL.power(f)).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0) || 1 : 1; };
  L.settle = () => {
    const G = G_(), l = G.league, c = l.cur, w = c.res.filter((x) => x).length, win = w >= 2, S = { foe: c.foe, w, win, others: [], out: [] }; const add = (id, n, ok) => { const t = l.t[id]; t.b += n; t.p += ok ? 3 : n ? 1 : 0; t[ok ? "w" : "l"]++; };
    add("me", w, win); add(c.foe, 3 - w, !win); l.rounds[l.round].filter((p) => !p.includes("me")).forEach(([a, b]) => { const q = strong(a), z = strong(b); let n = 0; for (let i = 0; i < 3; i++) n += R.chance(U.clamp(q / (q + z) + (q - z) / (q + z), 0.1, 0.9)) ? 1 : 0; add(a, n, n >= 2); add(b, 3 - n, n < 2); S.others.push([a, n, b, 3 - n]); });
    l.log.unshift({ r: l.round + 1, foe: c.foe, w }); GL.house(c.foe).att = U.clamp(GL.house(c.foe).att + (win ? -3 : 2), -100, 100); GL.crew().forEach((f) => { f.morale = U.clamp(f.morale + (win ? 5 : -3), 0, 100); }); if (w === 3) G.flags.sweep = 1;
    delete l.cur; delete l.foes; l.round++; l.day = G.day + 8; if (l.round >= 5) { l.over = G.day; S.end = L.finish(); } return S;
  };
  L.finish = () => {
    const G = G_(), l = G.league, d = L.DIV[l.div], pos = L.table().findIndex((x) => x.id === "me") + 1, q = [1, 0.4, 0.2, 0, 0, 0][pos - 1], out = []; l.pos = pos; l.next = G.day + 14;
    if (q) out.push(...GL.fx({ money: Math.round(d.prize * q / 10) * 10, why: "Prize: " + d.n, cat: "arena", fame: Math.round(d.fame * q), rep: Math.round(d.fame * q * 0.8), inf: pos === 1 ? 6 + l.div * 8 : 0 }));
    if (pos === 1) { G.cups = G.cups || []; G.cups.push({ div: l.div, d: G.day }); const it = GL.rollItem(G.me.lvl + 4 + l.div * 3, { cls: G.me.cls, luck: 0.5 + l.div * 0.2 }); G.inv.push(it); out.push("You win " + GL.QUAL[it.q].name.toLowerCase() + " " + GL.itemName(it)); if (l.div < 2) { G.leagueDiv = l.div + 1; out.push("Promoted to the " + L.DIV[l.div + 1].n); } GL.news(GL.school().name + " has won the " + d.n + ".", "title"); }
    else GL.news(L.name(L.table()[0].id) + " has won the " + d.n + ".", "title");
    if (pos === 6 && l.div) { G.leagueDiv = l.div - 1; out.push("Relegated to the " + L.DIV[l.div - 1].n); } GL.Ach.check(); return { pos, out };
  };

  /* ================= inside the school ================= */
  const H = (GL.Hall = {});
  H.captain = () => { const G = G_(); return G.captain && GL.isMine(G.captain) ? GL.F(G.captain) : null; };
  H.lift = (s) => { const c = H.captain(); return c && s.roster.includes(c.id) ? 2 + c.attr.cha / 18 : 0; };
  H.appoint = (f) => {
    const G = G_(), was = H.captain(), out = [f.name + " leads the yard"]; if (was && was.id === f.id) return { no: f.name + " leads the yard already." }; if (D.cool("captain", 12)) return { no: "You cannot change your mind every week. Again " + U.inDays(D.cool("captain", 12)) + "." }; (G.cd = G.cd || {}).captain = G.day; G.captain = f.id; f.loyalty = U.clamp(f.loyalty + 12, 0, 100); f.morale = U.clamp(f.morale + 10, 0, 100); GL.hist(f, "Named captain of the yard.");
    if (was) { was.loyalty = U.clamp(was.loyalty - 12, 0, 100); GL.bond(was, f, -18); out.push(was.name + " takes it badly"); } const p = GL.crew().find((x) => x !== f && x.traits.includes("proud") && x.lvl >= f.lvl); if (p) { p.loyalty = U.clamp(p.loyalty - 6, 0, 100); GL.bond(p, f, -14); out.push(p.name + " expected to be asked"); }
    return { t: "You hand over the vine rod in front of everybody. " + f.name + " holds it as if it were hot.", out };
  };
  H.pupils = (f) => GL.crew().filter((x) => x.mentor === f.id);
  H.teachers = (f) => { const s = G_().schools.find((q) => q.roster.includes(f.id)); return s ? s.roster.map(GL.F).filter((x) => x && x !== f && x.lvl >= f.lvl + 2 && (x.bonds[f.id] || 0) > -30 && H.pupils(x).filter((q) => q !== f).length < 2) : []; };
  H.teach = (f, t) => { f.mentor = t ? t.id : null; if (t) { GL.bond(f, t, 6); GL.hist(f, "Took " + t.name + " as a teacher."); } };
  /* how much faster somebody learns with a teacher; called once a day for each fighter in training */
  H.lesson = (s, f) => { if (!f.mentor) return 1; const t = GL.F(f.mentor); if (!t || !s.roster.includes(t.id) || t.lvl <= f.lvl) { f.mentor = null; return 1; } GL.bond(f, t, 0.5); return 1.25 + (t.cls === f.cls ? 0.1 : 0); };
  H.feud = (s) => { let w = null; s.roster.map(GL.F).forEach((a, i, l) => l.slice(i + 1).forEach((b) => { const v = a.bonds[b.id] || 0; if (v < -25 && (!w || v < w[2])) w = [a, b, v]; })); return w; };
  H.mend = (a, b, how) => {
    const G = G_(); if (G.ap < 1) return { no: "Your day is used up." }; G.ap--; const m = (f, x, y) => { f.morale = U.clamp(f.morale + x, 0, 100); f.loyalty = U.clamp(f.loyalty + y, 0, 100); };
    if (how === "talk") { const ok = R.chance(0.45 + G.me.attr.cha / 130 + (H.captain() && ![a.id, b.id].includes(G.captain) ? 0.15 : 0)); GL.bond(a, b, ok ? 45 : 8); if (ok) { m(a, 5, 4); m(b, 5, 4); } return ok ? { t: "It turns out to be about a blanket. It has been about a blanket for two months. By evening they are laughing at it.", out: [a.name + " and " + b.name + " make peace"] } : { t: "They sit on opposite ends of the bench and agree with everything you say. Nothing has changed.", out: ["A small step"] }; }
    if (how === "fight") { const g = GL.Engine.auto({ fighters: [{ f: a, team: 0 }, { f: b, team: 1 }], blunt: 1, touch: 5, limit: 90, seed: (G.seed + G.day * 31) >>> 0 }), w = g.winner === 0 ? a : b, l = w === a ? b : a, warm = R.chance(0.6); GL.bond(a, b, warm ? 38 : -10); GL.addXp(a, 25); GL.addXp(b, 25); m(w, 7, 1); m(l, warm ? 1 : -8, 0); if (!warm && R.chance(0.4)) GL.injure(l, "head", 1); return { t: warm ? w.name + " wins, five touches to " + Math.max(0, Math.round(g.list[w === a ? 1 : 0].touches || 3)) + ", and then holds out a hand. After a moment " + l.name + " takes it." : w.name + " wins, and does not stop when the bell goes.", out: [warm ? "The quarrel is over" : "The quarrel is worse", "+25 experience each"] }; }
    GL.bond(a, b, 22); m(a, -9, -5); m(b, -9, -5); G.human = U.clamp(G.human - 3, -100, 100); return { t: "Half rations for both, and the same cell. They are united, at least, in what they think of you.", out: ["The quarrel cools", "Both resent it"] };
  };
  H.feastCost = () => 60 + GL.crew().length * 25;
  H.feast = () => { const G = G_(), c = H.feastCost(); if (D.cool("feast", 10)) return { no: "They are still washing up. Again " + U.inDays(D.cool("feast", 10)) + "." }; if (G.money < c) return { no: "You need " + U.hs(c) + "." }; if (G.ap < 1) return { no: "Your day is used up." }; G.ap--; (G.cd = G.cd || {}).feast = G.day; GL.pay(-c, "A feast for the school", "living"); const l = GL.crew(); l.forEach((f, i) => { f.morale = U.clamp(f.morale + 11, 0, 100); f.loyalty = U.clamp(f.loyalty + 3, 0, 100); if (i) GL.bond(f, l[i - 1], 6); }); G.me.morale = U.clamp(G.me.morale + 6, 0, 100); return { t: R.pick(["Pork, honey cakes and one song too many. Somebody has taught the cat to beg.", "The long table comes out into the yard. For one evening nobody counts anything.", "Two amphorae in, they begin acting out your worst defeats. It is very accurate."]), out: ["+11 morale for everyone", "+3 loyalty", "Friendships grow"] }; };
  /* games in your own yard: a small bracket with wooden swords */
  H.gamesNo = () => { const n = GL.crew().filter(GL.fit).length; return n < 4 ? "You need four healthy fighters." : D.cool("games", 9) ? "Again " + U.inDays(D.cool("games", 9)) + "." : G_().ap < 1 ? "Your day is used up." : ""; };
  H.games = (fav) => {
    const G = G_(), no = H.gamesNo(); if (no) return { no }; G.ap--; (G.cd = G.cd || {}).games = G.day; let l = R.shuffle(GL.crew().filter(GL.fit)).slice(0, 8); if (l.length < 8) l = l.slice(0, 4); if (!l.some((f) => f.id === fav)) l[0] = GL.F(fav); const rounds = [l.map((f) => f.id)]; let n = 0;
    while (l.length > 1) { const nx = []; for (let i = 0; i < l.length; i += 2) { const g = GL.Engine.auto({ fighters: [{ f: l[i], team: 0 }, { f: l[i + 1], team: 1 }], blunt: 1, touch: 5, limit: 90, seed: (G.seed + G.day * 97 + n++) >>> 0 }), w = g.winner === 0 ? l[i] : l[i + 1], o = w === l[i] ? l[i + 1] : l[i]; GL.addXp(w, 30 + o.lvl * 3); GL.addXp(o, 18); GL.bond(w, o, R.chance(0.8) ? 5 : -7); nx.push(w); } l = nx; rounds.push(l.map((f) => f.id)); }
    const w = l[0], hit = w.id === fav, out = [w.name + " wins the yard games"]; w.morale = U.clamp(w.morale + 14, 0, 100); w.loyalty = U.clamp(w.loyalty + 4, 0, 100); GL.hist(w, "Won the yard games."); G.st.yard = (G.st.yard || 0) + 1; if (hit) { w.loyalty = U.clamp(w.loyalty + 8, 0, 100); G.st.eye = (G.st.eye || 0) + 1; out.push("You called it. " + w.name + " will not forget that"); } else { const x = GL.F(fav); x.loyalty = U.clamp(x.loyalty + 3, 0, 100); out.push(x.name + " is glad that you believed it"); } out.push("Everybody gains experience"); GL.Ach.check(); return { rounds, w, hit, out };
  };

  /* ================= what the town is going through ================= */
  const T = (GL.Town = {});
  T.K = {
    market: { n: "Great market", d: "Merchants from everywhere. Weapons and armor cost 15% less.", ic: "coin" }, feast: { n: "Festival", d: "Garlands, masks and free wine. Showing off earns twice as much.", ic: "laurel" },
    storm: { n: "Storm", d: "The gutters are rivers. Unloading ships pays double.", ic: "drop" }, bread: { n: "Bread is short", d: "The queues are long. Feeding the poor counts for twice as much.", ic: "bowl" }, heat: { n: "Heat wave", d: "Nobody moves at noon. The baths do you twice as much good.", ic: "sun" },
  };
  T.now = (city = G_().city) => { const G = G_(), r = U.make((G.seed + Math.floor((G.day + city.length * 3) / 9) * 7717 + city.charCodeAt(0) * 131 + city.length) >>> 0); if (r() < 0.42) return null; const s = U.date(G.day).season, l = ["market", "feast", "bread", s === "Winter" || s === "Autumn" ? "storm" : "heat", "market", "feast"]; return l[Math.floor(r() * l.length)]; };
  T.left = (city = G_().city) => 9 - ((G_().day + city.length * 3) % 9);
  const wrap = (k, on, extra) => { const a = D.LIST[k], run = a.run; a.run = (G) => { const r = run(G); if (T.now() === on) r[1] = [...r[1], ...extra(G)]; return r; }; };
  wrap("show", "feast", (G) => GL.fx({ fame: 2, money: 12 + Math.round(G.me.attr.cha * 0.6), why: "Festival crowd", cat: "deals" })); wrap("haul", "storm", (G) => GL.fx({ money: 40 + G.me.attr.str, why: "Storm pay", cat: "deals" })); wrap("alms", "bread", () => GL.fx({ fac: { plebs: 5 }, human: 2, fame: 4 })); wrap("bath", "heat", () => GL.fx({ cond: 12, morale: 5 }));
  const price = D.buyPrice; D.buyPrice = (it) => (T.now() === "market" ? Math.round(price(it) * 0.85 / 5) * 5 : price(it));

  /* ================= hidden places ================= */
  GL.SECRETS = {
    capua: { n: "The old practice pit", d: "Behind a dye works, under brambles: a ring of posts, hacked nearly through. Someone has cut seventy-eight names into the wall. The last of them is Spartacus.", fx: { attr: { str: 2 }, fame: 10 }, hint: "The dyers say that their dog will not go into the back yard." },
    pompeii: { n: "The painted cellar", d: "A flight of steps under a bakery. The walls show a whole day of games, and in one corner the painter has put himself, asleep.", fx: { attr: { cha: 2 }, inf: 6 }, hint: "A baker complains that his floor sounds hollow." },
    puteoli: { n: "The drowned statue", d: "At low water, among the piers, a bronze boxer looks up at you. You are the first in a hundred years to look back.", fx: { attr: { end: 2 }, money: 400, why: "Finder's share", cat: "deals" }, hint: "The sponge divers will not say what they saw by the third pier." },
    rome: { n: "Under the great arena", d: "A guard owes you a favour, and a lamp. Below the sand there are lifts, winches, cages, and a silence like a held breath.", fx: { attr: { tec: 3 }, fame: 25 }, hint: "At night the ground near the great arena hums." },
    syracuse: { n: "The Ear of the Tyrant", d: "A cave shaped like an ear. A whisper at the back of it is a shout at the front. You hear two house-masters agreeing on a price.", fx: { attr: { agi: 2 }, inf: 12 }, hint: "Children here play a game of whispering in the quarry." },
    nemausus: { n: "The spring of the horned god", d: "Up behind the baths, water comes out of a stone mouth. You drink. Your shoulder stops hurting, for the first time since spring.", fx: { attr: { end: 3 }, morale: 20 }, hint: "The old women fill their jars somewhere else." },
    carthage: { n: "The house with no door", d: "One wall of the old city, the one the Romans missed. Behind it is a room, and in the room a blade wrapped in blue cloth.", fx: () => { const G = GL.G, it = GL.rollItem(G.me.lvl + 5, { cls: G.me.cls, luck: 0.8 }); G.inv.push(it); return ["You find " + GL.QUAL[it.q].name.toLowerCase() + " " + GL.itemName(it)]; }, hint: "There is a wall on the hill that belongs to no house." },
    ephesus: { n: "The gladiators' garden", d: "Outside the walls, stones with nets and helmets carved on them. Somebody still brings flowers. One stone is blank, and swept.", fx: { attr: { cha: 2, tec: 1 }, human: 6 }, hint: "A flower seller has one customer who never gives a name." },
    alexandria: { n: "The room of the machines", d: "A scholar shows you a door that opens by itself when a fire is lit, a bird that sings, and a wooden soldier that knows four strokes.", fx: { attr: { tec: 2, agi: 1 }, xp: 150 }, hint: "The library's cats all come out of the same small window." },
    londinium: { n: "The ring of old stones", d: "Half a day north, in the rain. Nobody can tell you who put them up. You walk round them once, and do not feel like doing it the other way.", fx: { attr: { str: 1, end: 2 }, morale: 15 }, hint: "The ferryman spits when you ask about the north road." },
  };
  const WALK = [["You follow a cat. The cat knows exactly where it is going, and it is nowhere.", { morale: 3 }], ["Two boys show you their secret fort. You swear an oath of silence.", { morale: 5, human: 1 }], ["You find a shorter way to the baths, and lose it again.", { morale: 2, xp: 10 }], ["An old soldier wants to show somebody his scar. You have one like it. That takes an hour.", { xp: 20 }], ["A wine cellar is being emptied, and they are one pair of arms short.", { money: 24, why: "A small job", cat: "deals" }], ["You get lost, ask the way, and are asked for your autograph on a loaf.", { fame: 2 }]];
  D.LIST.explore = { p: "street", t: "Explore the back streets", d: "Every city hides something.", ap: 1, cd: 1, run: (G) => {
    const s = GL.SECRETS[G.city], F = (G.secrets = G.secrets || {}), N = (G.walks = G.walks || {}); if (!s || F[G.city]) { const [t, e] = R.pick(WALK); return [t, GL.fx(e)]; } N[G.city] = (N[G.city] || 0) + 1;
    if (N[G.city] > 1 && R.chance(0.2 + N[G.city] * 0.15)) { F[G.city] = G.day; const out = ["Discovered: " + s.n, ...GL.fx(s.fx)]; GL.Audio && GL.Audio.play && GL.Audio.play("level"); GL.Ach.check(); return [s.d, out]; } const [t, e] = R.pick(WALK); return [t + " " + s.hint, [...GL.fx(e), "You feel that there is more here to find"]]; } };

  /* ================= one rival ================= */
  const V = (GL.Rival = {}), heat = (n, o = {}) => (G) => { G.riv.h += n; return [...GL.fx(o), n > 0 ? "It is getting personal" : n < 0 ? "Something like respect" : ""].filter(Boolean); };
  const FIGHT = { 1: 1, 4: 1, 6: 1 }, WAIT = { 0: 9, 2: 2, 3: 14, 5: 12, 7: 3, 8: 5 };
  V.f = () => { const r = G_().riv; return r && G_().fighters[r.id]; };
  V.born = (o = {}) => { const G = G_(), h = R.pick(G.houses.filter((x) => x.id !== "corvinus")), f = GL.makeFighter({ lvl: G.me.lvl + 1, house: h.id, gift: 0.2, traits: [R.pick(["proud", "cunning"])], ...o }); f.rival = 1; G.fighters[f.id] = f; h.roster.push(f.id); G.riv = { id: f.id, h: 0, st: 0, t: G.day, w: 0, l: 0, n: (G.riv ? G.riv.n : 0) + 1 }; return f; };
  const grow = (f) => { const G = G_(); let n = 0; while (f.lvl < G.me.lvl + (G.riv.st > 5 ? 1 : 0) && n++ < 60) GL.addXp(f, GL.xpNeed(f.lvl)); f.cap = Math.max(f.cap, f.lvl + 2); f.inj = []; f.cond = 100; f.gear = { ...GL.gearFor(f.cls, f.lvl) }; };
  const go = (st) => { const r = G_().riv; r.st = st; r.t = G_().day; };
  /* once a day: returns an event to play, or null */
  V.day = () => {
    const G = G_(); if (!G.flags.oath || G.me.w + G.me.l < 2 || G.flags.ended && !G.riv) return null; if (!G.riv) { V.born(); return null; } const r = G.riv, f = V.f(); if (r.st === 9 || r.st === 99) return null;
    if (!f || f.dead) { if (!r.killed) { V.born(); return null; } if (r.st < 8) { go(8); r.id = null; } if (r.st === 8 && G.day - r.t >= WAIT[8]) { const s = r.last || {}, k = V.born({ origin: s.or }); G.riv.kin = s.name || "the dead"; G.riv.h = 45; void k; go(10); G.riv.t = G.day - 1; } return null; }
    r.last = { name: f.name, or: f.origin }; if (r.st === 10) { go(1); return "rivkin|" + f.id + "|||"; } if (G.travel || G.day - r.t < (WAIT[r.st] ?? 0)) return null;
    if (FIGHT[r.st]) { if (r.wait > G.day || G.booked.concat(G.offers).some((m) => m.riv)) return null; grow(f); const m = B.make(G.me, { type: "rivalry", foe: f, city: G.phase === "slave" ? "capua" : G.city, day: G.day + 5, k: 1 }); m.riv = r.st; m.lethal = r.st === 6 && r.h >= 40 ? 1 : 0; m.name = r.st === 6 ? "The last meeting" : f.name + ", again"; if (r.st === 1) m.name = "A score to settle"; m.purse = Math.round(m.purse * (r.st === 6 ? 2 : 1.25) / 10) * 10; G.offers.unshift(m); r.wait = G.day + 6; GL.toast(f.name + " wants to fight you. See Arena.", "quest"); return null; }
    const k = r.st === 0 ? "rivmeet" : r.st === 2 ? (r.w ? "rivlost" : "rivwon") : r.st === 3 ? (r.h > 10 ? "rivcold" : "rivwarm") : r.st === 5 ? "rivlast" : r.st === 7 ? (r.h >= 40 ? "rivend" : "rivfriend") : null; return k ? k + "|" + f.id + "|||" : null;
  };
  GL.on("bout", (S) => { const G = G_(), r = G.riv; if (!r || !S.m.riv || S.f.id !== "me") return; if (S.win) r.w++; else r.l++; if (S.verdict === "kill") { r.killed = 1; G.flags.rivKilled = 1; } go(S.m.riv + 1); });
  const ev = (id, title, text, c) => E.LIST.push({ id, w: 0, if: () => false, sub: () => V.f(), title, text, c });
  const nxt = (st, fx) => (G, f) => { const o = typeof fx === "function" ? fx(G, f) : GL.fx(fx); go(st); return o; };
  ev("rivmeet", "The other one", "A young fighter is leaning on the gate with folded arms. “I am {f}. They say that you are the best to come up this year. They said it to me. That was the mistake.”", [
    { t: "“Then let us find out.”", fx: nxt(1, heat(8, { morale: 5 })), res: "“Good,” says {f}. “I was afraid that you would be polite.”" }, { t: "Offer your hand.", fx: nxt(1, heat(-12, { human: 2 })), res: "{f} looks at the hand for some time, and then shakes it, quickly, as if it might be a trick." }, { t: "Yawn.", fx: nxt(1, heat(22, { fame: 4 })), res: "The whole yard laughs. {f} does not. You will hear about this." }]);
  ev("rivlost", "A visitor with a black eye", "{f} is at the gate again, with a lip like a plum. “You drop your left shoulder before the heavy blow. I saw it too late. I will not see it too late next time.”", [
    { t: "“Come in. Show me.”", fx: nxt(3, heat(-15, { xp: 50, attr: { tec: 1 } })), res: "It is true about the shoulder. By sunset it is not true any longer, and you both know who did that." }, { t: "“Next time bring a friend to carry you.”", fx: nxt(3, heat(18, { fame: 5 })), res: "{f} nods slowly, like somebody writing something down." }]);
  ev("rivwon", "A visitor in a good mood", "{f} has brought a jug of wine. “For the loser. It is a custom at home. I invented it on the way here.”", [
    { t: "Drink it, and laugh.", fx: nxt(3, heat(-15, { morale: 10 })), res: "It is good wine. You talk until the lamps go out, mostly about shields." }, { t: "Pour it out on the sand.", fx: nxt(3, heat(20, { morale: 5 })), res: "“That was the expensive one,” says {f}, and stops smiling." }, { t: "Ask how it was done.", fx: nxt(3, heat(-5, { xp: 60 })), res: "{f} is surprised, and then flattered, and then explains a great deal too much." }]);
  ev("rivcold", "What is written on the wall", "Overnight somebody has painted it all along the street: that you pay your opponents to fall. Everybody knows whose hand it is. {f} always spells “coward” with two w's.", [
    { t: "Paint the correct spelling underneath.", fx: nxt(4, heat(4, { fame: 12, rep: 4 })), res: "By noon the whole city is laughing, and not at you." }, { t: "Go and break {f}'s nose.", fx: nxt(4, heat(20, { rep: -5, xp: 40, cond: -10 })), res: "It takes four people to pull you apart. The aediles fine you both, and one of them asks for tickets." }, { t: "Say nothing. Win.", fx: nxt(4, heat(-4, { human: 3, morale: 6 })), res: "It rains on the third night. Lime wash does not last." }]);
  ev("rivwarm", "Four against one", "Shouting, behind the tavern. {f} is up against a wall with a broken stool, and there are four of them. Gamblers, by the rings.", [
    { t: "Go in beside {f}.", fx: nxt(4, (G) => { const ok = R.chance(0.7); return [...heat(-25, { xp: 70, rep: 5, ...(ok ? {} : { injure: ["arm", 1] }) })(G)]; }), res: "Back to back, it is almost easy. “I had them,” says {f} afterwards, holding on to your shoulder in order to stand up." }, { t: "Shout for the watch.", fx: nxt(4, heat(-6, { human: 1 })), res: "The watch arrives in time for the counting of teeth. {f} still has most of them." }, { t: "Walk on.", fx: nxt(4, heat(30, { human: -6 })), res: "{f} saw you. You are quite sure of that." }]);
  ev("rivlast", "One more", "{f} sits down across from you, uninvited. “My lanista is selling me east at the end of the season. One more. Then nobody has to wonder.”", [
    { t: "“One more. And then a drink.”", fx: nxt(6, heat(-15, { morale: 6 })), res: "“Loser pays,” says {f}. “I would like that written down.”" }, { t: "“One more. To the end.”", fx: nxt(6, heat(40, { fame: 15 })), res: "It gets very quiet. “If that is how you want it,” says {f}, and leaves the wine." }]);
  ev("rivfriend", "Loser pays", "The wine is on the table. {f} turns the cup round and round. “I do not want to go east. I would rather carry your shield than somebody else's sword.”", [
    { t: "“There is a bed here for you.”", if: () => GL.school() && GL.school().roster.length < GL.School.cap(GL.school()), fx: (G, f) => { const s = GL.school(); G.houses.forEach((h) => { h.roster = h.roster.filter((x) => x !== f.id); }); f.house = s.id; f.status = "free"; f.joined = G.day; f.loyalty = 90; f.morale = 85; delete f.rival; s.roster.push(f.id); GL.bond(G.me, f, 60); GL.hist(f, "Came to " + s.name + " as a rival, and stayed as a friend."); G.flags.rivFriend = 1; go(99); return [f.name + " joins your school"]; }, res: "{f} is in the yard before dawn, correcting everybody. You recognise the voice. It is a little like your own." },
    { t: "Buy out the contract, and let {f} choose. (600 HS)", need: { money: 600 }, fx: (G, f) => { f.status = "free"; G.flags.rivFriend = 1; go(99); return GL.fx({ money: -600, why: "A contract bought and burned", human: 12, fame: 20, inf: 5 }); }, res: "{f} watches the tablet burn. “I think I will learn to fish,” says the second best fighter of the year. “Do not tell anybody.”" },
    { t: "“Go well.”", fx: (G) => { G.flags.rivFriend = 1; go(99); return GL.fx({ morale: 8, fame: 8, item: null }); }, res: "A postcard arrives every spring from then on, scratched on a potsherd. The spelling does not improve." }]);
  ev("rivend", "After the last meeting", "{f} is waiting outside the gate, on foot, with a bundle. No house wants somebody who was beaten to the ground and left alive. “You could have ended it. Why did you not?”", [
    { t: "“I got used to you.”", fx: (G) => { G.flags.rivFriend = 1; go(99); return GL.fx({ human: 10, morale: 8, rep: 10 }); }, res: "A sound comes out of {f} that might be a laugh. Then the road, and a figure getting smaller on it, and once, a raised hand." }, { t: "“So that you would have to think about it.”", fx: (G) => { go(99); return GL.fx({ human: -4, fame: 15 }); }, res: "{f} does think about it. For years, you hear, in a harbour town, to anybody who will buy the wine." }]);
  ev("rivkin", "Family", "The fighter at the gate has a face that you know. “You killed {x}. That was my family. I have joined a house, I have learned your tricks, and I have a great deal of patience.”", [
    { t: "“It was the arena. I am sorry.”", fx: (G) => { G.riv.h -= 20; return GL.fx({ human: 6 }); }, res: "“Be sorry on the sand,” says {f}, but more quietly." }, { t: "“Then get in line.”", fx: (G) => { G.riv.h += 20; return GL.fx({ fame: 8, human: -4 }); }, res: "{f} smiles. It is the same smile." }]);
  const text = E.text; E.text = (t) => { const r = G_().riv; return text(E.ctx && E.ctx.e.id === "rivkin" && r && r.kin ? t.replace("{x}", r.kin) : t); };

  /* ================= more promises and more marks ================= */
  const st = (G, k) => G.st[k] || 0, found = (G) => Object.keys(G.secrets || {}).length, since = (G, q, k) => st(G, k) - ((G.quests[q] || {}).from || 0);
  Object.assign(GL.QUESTS, {
    listen: { name: "What They Shout For", who: "lucia", at: 20, d: "Vibia sells more wine on days when the crowd gets what it asks for. Give the stands what they shout for six times.", ask: "“They shout, and you do it, and they are thirsty for a week. Six more like that and I can mend the roof.”", from: (G) => st(G, "wishes"), steps: (G) => [["Grant the crowd's wish six times (" + Math.min(6, since(G, "listen", "wishes")) + "/6)", since(G, "listen", "wishes") >= 6]], done: (G) => since(G, "listen", "wishes") >= 6, fx: { money: 600, why: "Vibia's share", cat: "deals", fame: 25, rel: { lucia: 20 } }, end: "The tavern has a new roof, and on it, in tiles, something that is meant to be you." },
    liar: { name: "The Honest Lie", who: "maro", at: 10, d: "Maro wants to see you lie with a sword. Feint in the arena ten times: begin a heavy blow, then raise your guard.", ask: "“You tell them everything with your shoulders. Learn to tell them something that is not true.”", from: (G) => st(G, "feints"), steps: (G) => [["Feint ten times in real bouts (" + Math.min(10, since(G, "liar", "feints")) + "/10)", since(G, "liar", "feints") >= 10]], done: (G) => since(G, "liar", "feints") >= 10, fx: { attr: { tec: 3 }, rel: { maro: 15 }, xp: 120 }, end: "“I nearly believed that,” says Maro, which is the highest praise he has." },
    atlas: { name: "Places Without Signs", who: "martial", at: 12, d: "Martialis is writing about what the guidebooks leave out. Find three hidden places.", ask: "“Everybody has described the temples. Find me somewhere that nobody has described. I will describe it badly, and it will be famous.”", steps: (G) => [["Discover three hidden places (" + Math.min(3, found(G)) + "/3). Explore from the square of any city", found(G) >= 3]], done: (G) => found(G) >= 3, fx: { fame: 45, inf: 12, rel: { martial: 20 } }, end: "The book sells out. All three places now have a man outside them selling figs." },
    styles: { name: "Other People's Hands", who: "achil", at: 15, d: "Achillia believes that one style is one weakness. Learn two new fighting styles from masters.", ask: "“Whoever has watched you once has watched you always. Go and be somebody else for a while.”", steps: (G) => [["Learn two styles besides the Capuan drill (" + Math.min(2, Object.keys(G.me.arts || {}).filter((x) => x !== "capuan").length) + "/2)", Object.keys(G.me.arts || {}).filter((x) => x !== "capuan").length >= 2]], done: (G) => Object.keys(G.me.arts || {}).filter((x) => x !== "capuan").length >= 2, fx: { attr: { agi: 2, tec: 2 }, rel: { achil: 20 }, xp: 150 }, end: "She spars with you for an hour and loses twice. She has never looked so pleased." },
    cup: { name: "A Table With Your Name On It", who: "varro", at: 15, if: (G) => G.schools.length > 0, d: "Varro has bet a cavalry horse that your school can win a league.", ask: "“It is a good horse. I am fond of it. Kindly win.”", steps: (G) => [["Win any league with your school", (G.cups || []).length > 0]], done: (G) => (G.cups || []).length > 0, fx: { money: 2000, why: "Varro's bet", cat: "deals", fac: { legion: 15 }, rel: { varro: 25 } }, end: "He keeps the horse. He has renamed it after you, which it does not deserve." },
  });
  Object.assign(GL.ACH, {
    art1: ["Second Language", "Learn a new fighting style", (G) => Object.keys(G.me.arts || {}).some((x) => x !== "capuan")], art5: ["Five Masters", "Know five fighting styles", (G) => Object.keys(G.me.arts || {}).length >= 5], art10: ["The Whole Empire in Two Hands", "Know every fighting style", (G) => Object.keys(G.me.arts || {}).length >= 10],
    feint: ["Honest Liar", "Feint 25 times", (G) => st(G, "feints") >= 25], wish: ["As You Wish", "Give the crowd what it shouts for ten times", (G) => st(G, "wishes") >= 10], wish2: ["Servant of the People", "Give the crowd what it shouts for fifty times", (G) => st(G, "wishes") >= 50],
    find1: ["Off the Map", "Discover a hidden place", (G) => found(G) >= 1], find5: ["Explorer", "Discover five hidden places", (G) => found(G) >= 5], findall: ["Nothing Left to Hide", "Discover every hidden place you can reach", (G) => found(G) >= (G.flags.lost_pompeii && !(G.secrets || {}).pompeii ? 9 : 10)],
    cup1: ["Six Gates", "Win a league", (G) => (G.cups || []).length > 0], cup3: ["Imperial School", "Win the Imperial League", (G) => (G.cups || []).some((c) => c.div === 2)], sweep: ["Three for Three", "Win all three bouts of a league day", (G) => G.flags.sweep], eye: ["A Good Eye", "Call the winner of your yard games three times", (G) => st(G, "eye") >= 3],
    friend: ["The Other One", "Make a friend of your rival", (G) => G.flags.rivFriend], captain: ["Chain of Command", "Name a captain of the yard", (G) => !!G.captain],
  });
})(globalThis.GL);
