/* Gladiator · sim/chains.js: the years as somebody's property. Four posts in the yard and who may stand at them, the wagers that
   Corvus makes with the other owners, and the last bout before the gate opens. No DOM. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, B = GL.Bouts, D = GL.Deeds, W = GL.World, Ch = (GL.Chains = {}), G_ = () => GL.G, slave = () => G_().phase === "slave" && !!G_().flags.oath;

  /* ================= the four posts ================= */
  Ch.post = () => (G_().phase === "slave" ? G_().post || 0 : 0);
  Ch.mods = () => { const m = {}; GL.POSTS.slice(0, Ch.post()).forEach((p) => { for (const k in p.mods) m[k] = (m[k] || 0) + p.mods[k]; }); return m; };
  const mods = GL.modsOf; GL.modsOf = (f) => { const m = mods(f); if (GL.G && f === GL.G.me && Ch.post()) { const x = Ch.mods(); for (const k in x) m[k] = (m[k] || 0) + x[k]; } return m; };
  const train = D.train; D.train = (k, q) => train(k, q * (Ch.post() > 1 ? 1.12 : 1));
  const day = W.day; W.day = () => { const s = day(), G = G_(); if (Ch.post()) G.me.cond = U.clamp(G.me.cond + 3, 0, 100); Ch.day(s); return s; };
  /* who stands at post n today: Ferox at the first while he is there, and otherwise whoever suits */
  Ch.keeper = (n) => {
    const G = G_(), l = GL.house("corvinus").roster.map(GL.F).filter((f) => f && !f.dead), fx = l.find((f) => f.id === "ferox"); if (n === 4 && fx) return fx;
    const aim = GL.power(G.me) * (0.86 + n * 0.05); return l.filter((f) => f !== fx && f.id !== "bato").sort((a, b) => Math.abs(GL.power(a) - aim) - Math.abs(GL.power(b) - aim))[0] || fx || null;
  };
  /* why not, or nothing */
  Ch.no = () => {
    const G = G_(), n = Ch.post() + 1, P = GL.POSTS[n - 1]; if (!slave()) return "These posts belong to the people of Corvus."; if (!P) return "There is no better post than yours.";
    if (G.st.wins < P.wins || G.me.lvl < P.lvl) return U.plural(P.wins, "victory", "victories") + " and level " + P.lvl + " first."; if (n === 4 && GL.F("ferox") && !G.seen.post) return "Ferox will speak to you when he is ready.";
    const c = D.cool("post", 4); if (c) return "Your ribs are still blue from the last time. Again " + U.inDays(c) + "."; if (!Ch.keeper(n)) return "Nobody is there."; return G.ap < 1 ? "Your day is used up." : G.me.cond < 30 ? "You are too worn out." : G.me.inj.some((i) => i.sev > 1) ? "Not with that wound." : "";
  };
  Ch.take = (n) => { const G = G_(); if (G.phase !== "slave" || (G.post || 0) >= n) return []; G.post = n; const P = GL.POSTS[n - 1]; GL.hist(G.me, "Took " + P.n.toLowerCase() + " in the yard of Corvus."); GL.Ach.check(); return [P.n + " is yours", P.got]; };
  /* a bout with wooden swords for the next post. won: what happened on the sand */
  Ch.end = (f, won) => {
    const G = G_(), n = Ch.post() + 1; G.ap = Math.max(0, G.ap - 1); G.me.cond = U.clamp(G.me.cond - 12, 5, 100); (G.cd = G.cd || {}).post = G.day; GL.bond(G.me, f, won ? 3 : 6);
    if (!won) return { t: f.name + " helps you up, and points at your old place with the wooden sword. Not unkindly.", out: GL.fx({ xp: 20 + f.lvl * 3 }) };
    return { t: GL.POSTS[n - 1].say.replace("{f}", f.name), out: [...Ch.take(n), ...GL.fx({ rep: 3 + n * 2, xp: 30 + f.lvl * 4, morale: 6 })] };
  };

  /* ================= what Corvus bets on ================= */
  Ch.offer = () => { const G = G_(), q = G.wag; return slave() && q && !q.on && q.until > G.day ? q : null; };
  Ch.bet = () => { const G = G_(), q = G.wag; return slave() && q && q.on ? q : null; };
  Ch.pay = () => { const G = G_(); return Math.round((90 + G.me.lvl * 14) / 10) * 10; };
  Ch.pick = (i) => { const G = G_(), q = Ch.offer(); if (!q || !q.l[i]) return "He has already gone to bed."; q.on = q.l[i]; q.until = G.day + 9; return null; };
  Ch.day = (stops) => {
    const G = G_(), q = G.wag; if (!slave()) { G.wag = null; return; }
    if (q && q.until <= G.day) { if (q.on) { GL.addRel("corvus", -1); stops.push(["note", "The wager is off: you did not win a real bout in time."]); } G.wag = null; G.wagNext = G.day + 3; }
    if (!G.wag && G.st.wins >= 2 && G.day >= (G.wagNext || 0) && G.freedom.paid < G.freedom.price) { const l = R.shuffle(GL.FEATS.map((x) => x.id).filter((id) => id !== "edge")).slice(0, 3); G.wag = { l, pay: Ch.pay(), until: G.day + 6 }; stops.push(["note", "Corvus has a wager on his mind. He is in his office."]); }
  };
  /* settled by the first real bout that could have settled it */
  GL.on("bout", (S) => {
    const G = G_(), q = G && Ch.bet(); if (!q || S.f !== G.me || GL.Bouts.TYPES[S.m.type].blunt || S.m.blunt) return; const F = GL.FEATS.find((x) => x.id === q.on), ok = S.win && (S.feats || []).includes(F); G.wag = null; G.wagNext = G.day + 4;
    if (!ok) { GL.addRel("corvus", -2); S.lines.push("Corvus had bet on “" + F.name + "”. He pays the other owners slowly, coin by coin, and looks at you."); return; }
    const n = Math.max(0, Math.min(q.pay, G.freedom.price - G.freedom.paid)); G.freedom.paid += n; G.st.wagers = (G.st.wagers || 0) + 1; GL.addRel("corvus", 3); S.lines.push("Corvus wins his wager on “" + F.name + "”, and puts " + U.hs(n) + " into your box."); GL.Ach.check();
  });

  /* ================= the last bout ================= */
  Ch.full = () => { const G = G_(); return G.phase === "slave" && G.freedom.paid >= G.freedom.price; };
  const booked = Ch.waiting = () => G_().booked.some((m) => m.story === "farewell");
  /* the gate opens when the last bout has been fought, won or lost, or has fallen through */
  Ch.gate = () => { const G = G_(); return Ch.full() && !!G.flags.oath && !!G.seen.lastbout && !booked(); };
  Ch.last = () => {
    const G = G_(), me = GL.power(G.me), l = Object.keys(G.nem).map(GL.F).filter((f) => f && !f.dead && f.id !== "orcus" && f.house !== "corvinus" && GL.power(f) / me > 0.8 && GL.power(f) / me < 1.25).sort((a, b) => G.nem[b.id] - G.nem[a.id]);
    GL.Story.book({ story: "farewell", type: "duel", city: "capua", days: 4, k: 1.02, foe: l[0] && l[0].id, purse: 1500, name: "The last bout" }); const m = G.booked.find((x) => x.story === "farewell"); m.after = { fame: 20, rep: 8, morale: 10 }; const f = GL.F(m.foes[0]); if (f) f.inj = []; return m;
  };
  const share = B.share; B.share = (m) => (m.story === "farewell" ? 1 : share(m));
  if (GL.Life) { const next = GL.Life.next; GL.Life.next = () => { const n = next(), G = G_(); if (G.phase !== "slave" || !["endday", "open:arena:me", "open:training:drill"].includes(n.go)) return n; if (Ch.offer() && G.day % 2 === 0) return { t: "Hear what Corvus is betting on", why: "It could put money into your box.", go: "find:office", b: "Go" }; if (!Ch.no()) return { t: "Fight for " + GL.POSTS[Ch.post()].n.toLowerCase(), why: "You are good enough for a better place in the yard.", go: "find:yard", b: "Go" }; return n; }; }

  /* ================= last one standing ================= */
  const make = B.make; B.make = (f, o = {}) => {
    if (o.type !== "last") return make(f, o); const m = make(f, { ...o, type: "last" }), k = (o.k || R.pick([0.8, 0.9, 1])) * GL.DIFF[G_().diff].foe; m.foes = []; for (let i = 0; i < 3; i++) m.foes.push(B.findFoe(f, { k: k * (1 - i * 0.05), city: m.city, not: m.foes }).id); return m;
  };
  const config = B.config; B.config = (m, ctrl, o) => { const c = config(m, ctrl, o); if (m.type === "last") { c.ffa = 1; const X = GL.Engine.W / 2, P = [[-200, 105], [0, 14], [200, 105], [0, 196]]; c.fighters.forEach((s, i) => { s.team = i; s.x = X + P[i][0]; s.z = P[i][1]; }); } return c; };
})(globalThis.GL);
