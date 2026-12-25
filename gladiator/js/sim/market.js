/* Gladiator · sim/market.js: what a fighter is worth, and to whom. Prices that move, haggling, auctions against the other
   owners, transfers between schools, and a book of finished deals. The other owners pay with their own money. No DOM. */
(function (GL) {
  "use strict";
  const R = GL.R, U = GL.U, S = GL.School, M = (GL.Market = {}), G_ = () => GL.G, r10 = (n) => Math.max(10, Math.round(n / 10) * 10);
  const cap1 = (t) => t[0].toUpperCase() + t.slice(1);
  /* ---- popularity, 0 to 100. People nobody has followed yet are judged by their record ---- */
  GL.pop = (f) => Math.round(f.pop ?? U.clamp((f.elo - 1040) / 11 + f.w * 0.5 + (f.famous ? 18 : 0), 0, 95));
  GL.addPop = (f, n) => { f.pop = U.clamp((f.pop ?? GL.pop(f)) + n * (n > 0 ? 1 + ((f.crs || {}).crowd || 0) * 0.15 : 1), 0, 100); };
  /* ---- the price of each kind of fighter goes up and down ---- */
  M.state = () => { const G = G_(); const x = (G.mk = G.mk || { ix: {}, hist: [], why: "Quiet. Nobody is in a hurry.", hot: null }); /* schools that a save has never heard of start at the going rate */ if (!x.six) { x.six = 1; GL.CLASS_IDS.forEach((k) => { if (!(x.ix[k] > 0)) x.ix[k] = 1; }); x.hist.forEach((h) => { while (h.length <= GL.CLASS_IDS.length) h.push(1); }); } return x; };
  M.ix = (cls) => M.state().ix[cls] || 1;
  M.worth = (f) => r10(GL.price(f) * M.ix(f.cls) * (0.88 + GL.pop(f) / 300));
  M.push = (cls, n) => { const x = M.state(); x.ix[cls] = U.clamp((x.ix[cls] || 1) + n, 0.65, 1.6); };
  const NEWS = [[(c) => "Rome has fallen in love with the " + c + ". Prices are up.", 0.2], [(c) => "Too many of the " + c + " kind for sale this month. Prices are down.", -0.17], [(c) => "A senator collects the " + c + " kind, like vases. Prices are up.", 0.14], [(c) => "The Emperor yawned during a " + c + " bout. Prices are down.", -0.13]];
  M.drift = () => {
    const x = M.state(), G = G_(); GL.CLASS_IDS.forEach((k) => { x.ix[k] = U.clamp(x.ix[k] + (1 - x.ix[k]) * 0.18 + R.n() * 0.05, 0.65, 1.6); });
    if (R.chance(0.4)) { const c = R.pick(GL.CLASS_IDS), [t, n] = R.pick(NEWS); M.push(c, n); x.hot = n > 0 ? c : null; x.why = t(GL.CLASSES[c].name.toLowerCase()); GL.news(x.why, "school"); } else x.why = "Quiet. Nobody is in a hurry.";
    x.hist.push([G.day, ...GL.CLASS_IDS.map((k) => +x.ix[k].toFixed(2))]); if (x.hist.length > 16) x.hist.shift();
  };
  M.log = (f, from, to, n, how) => { const G = G_(); (G.deals = G.deals || []).unshift({ d: G.day, who: f.name, cls: f.cls, lvl: f.lvl, from, to, n, how }); if (G.deals.length > 40) G.deals.pop(); };
  M.nameOf = (id) => { const G = G_(), s = G.schools.find((q) => q.id === id); return s ? s.name : id ? GL.houseDef(id).name : "The platform"; };
  const beds = () => { const s = GL.school(); return s ? S.cap(s) - s.roster.length : 0; };
  /* a fighter comes through your gate, from wherever */
  M.join = (f, price, how) => {
    const G = G_(), s = GL.school(), from = f.house; const h = from && GL.house(from); if (h) { h.roster = h.roster.filter((x) => x !== f.id); h.money += price; h.att = U.clamp(h.att + 1, -100, 100); M.drop(f.id); }
    GL.pay(-price, (how === "auction" ? "Auction: " : "Transfer: ") + f.name, "recruit"); f.house = s.id; f.joined = G.day; if (!s.roster.includes(f.id)) s.roster.push(f.id); delete f.forHire; delete f.temp; f.reg = f.reg || "class"; f.loyalty = f.status === "slave" ? 24 : 40; f.morale = f.status === "slave" ? 42 : 60; f.won = 0; f.earn = 0; Object.values(f.gear).forEach((x) => { if (x) delete x.mine; });
    M.log(f, from, s.id, price, how); GL.hist(f, (how === "auction" ? "Bought at auction for " : "Transferred to " + s.name + " for ") + U.hs(price) + "."); GL.Empire.sign(f); GL.news(s.name + " has paid " + U.hs(price) + " for " + GL.fname(f) + ".", "school");
  };
  /* bookings and titles that belong to somebody who has changed hands */
  M.drop = (id) => { const G = G_(); G.offers = G.offers.filter((m) => !(m.foes || []).includes(id)); G.booked.forEach((m) => { if (m.foes) m.foes = m.foes.map((x) => (x === id ? null : x)); }); };

  /* ================= haggling ================= */
  /* kind "hire": somebody at the recruiting market. kind "house": somebody who fights for another owner */
  M.canAsk = (f) => { const G = G_(), h = f.house && GL.house(f.house); if (!h) return "Not for sale."; if (f.famous || f.rival) return h.id === "corvinus" || f.rival ? "Not at any price." : "Their owner laughs, not unkindly."; if ((G.stage || 0) < 4) return "Owners only deal with owners. Become the owner of a successful school first."; if (Object.values(G.titles).includes(f.id)) return "Champions are not for sale."; if (h.roster.length < 5) return M.nameOf(h.id) + " cannot spare anybody."; if (h.att < -60) return "They would rather burn the contract than sell it to you."; if (G.booked.some((m) => (m.foes || []).includes(f.id))) return "Already booked for a bout."; return ""; };
  M.haggle = (f) => {
    const G = G_(), kind = f.forHire ? "hire" : "house", H = (G.hag = G.hag || {}); let d = H[f.id];
    if (!d || G.day - d.d > 8) { const top = kind === "hire" ? S.fee(f) : r10(M.worth(f) * (1.7 - U.clamp(GL.house(f.house).att, -40, 40) / 200) * (f.cheap >= G.day ? 0.72 : 1)); d = H[f.id] = { d: G.day, ask: top, top, low: r10(top * R.f(0.72, 0.9) * (1 - Math.min(0.08, G.me.attr.cha / 900)) * (f.traits.includes("greedy") ? 1.08 : 1)), mood: 3 }; }
    return d;
  };
  /* you name a sum. ok: they take it; else a new asking price, or they walk away */
  M.bidFor = (f, n) => {
    const d = M.haggle(f), who = f.forHire ? "The dealer" : cap1(GL.houseDef(f.house).lan); if (d.mood < 1) return { no: "They are not talking to you this week." }; n = Math.round(n);
    if (n >= d.ask || n >= d.low * R.f(1, 1.05)) { d.ok = Math.min(n, d.ask); d.ask = d.ok; return { ok: d.ok, t: n >= d.ask ? who + " puts the seal on before you can think about it." : who + " sighs, counts on ten fingers, and holds out a hand." }; }
    const far = n < d.low * 0.75; d.mood -= far ? 2 : 1; if (d.mood < 1) return { gone: 1, t: far ? who + " asks whether you came to buy or to tell jokes. The talk is over for this week." : who + " has another appointment, quite suddenly. The talk is over for this week." };
    d.ask = r10(Math.max(d.low, d.ask - (d.ask - Math.max(n, d.low * 0.8)) * R.f(0.35, 0.55))); return { t: far ? who + " laughs, and stops laughing. “" + U.hs(d.ask) + ". And I have been polite.”" : who + " looks at the fighter, and at you. “" + U.hs(d.ask) + ", because it is a nice day.”" };
  };
  M.buy = (f, price) => { const G = G_(); if (!GL.school()) return "You have no school."; if (beds() < 1) return "Your quarters are full."; if (G.money < price) return "You cannot afford it."; if (f.forHire) { const m = G.market[G.city]; if (!m || !m.people.includes(f.id)) return "Gone."; const e = S.recruit(f.id, undefined, price); if (e) return e; delete G.hag[f.id]; return null; } const e = M.canAsk(f); if (e) return e; M.join(f, price, "transfer"); delete G.hag[f.id]; return null; };

  /* ================= the auction ================= */
  const SOLD = ["hard", "sly", "vain", "def"], manner = (h) => GL.BIDDERS[{ brutal: "hard", elite: "vain", show: "vain", skill: "sly", nets: "sly", beasts: "hard" }[GL.houseDef(h).style] || "def"] || SOLD, FAV = (h, c) => (GL.SCHOOL_FAV[GL.houseDef(h).style] || []).includes(c);
  M.manner = manner;
  M.schedule = (soon) => {
    const G = G_(), open = GL.World.open().filter((c) => !G.flags["lost_" + c]), home = G.schools.map((s) => s.city).filter((c) => open.includes(c)), city = home.length && R.chance(0.65) ? R.pick(home) : R.pick(open), A = (G.auc = { day: G.day + (soon || R.i(8, 12)), city, lots: [], n: ((G.auc && G.auc.n) || 0) + 1 });
    const base = U.clamp(G.me.lvl * 0.8 + (G.schools[0] ? G.schools[0].rep / 40 : 0), 2, 22), star = (G.stage || 0) >= 5 ? 0.42 : 0.2, seen = (G.stars = G.stars || {});
    for (let i = 0; i < 4; i++) { const f = GL.makeFighter({ lvl: Math.max(1, Math.round(base * R.f(0.55, 1.2))), status: R.chance(0.6) ? "slave" : "auct", gift: R.f(0.03, 0.16) }); f.forHire = 1; f.house = null; f.cond = 95; G.fighters[f.id] = f; A.lots.push(lot(f)); }
    const left = GL.STARS.filter((x) => !seen[x.name]); if (left.length && R.chance(star)) { const x = R.pick(left); seen[x.name] = G.day; const f = GL.makeFighter({ name: x.name, ep: "", cls: x.cls, origin: x.or, f: x.f || 0, traits: x.tr.slice(), bio: x.bio, lvl: Math.max(5, Math.round(base * 1.3)), status: "auct", gift: 0.3 }); f.cap = Math.min(30, f.lvl + 12); f.star = 1; f.pop = 45; f.forHire = 1; f.house = null; f.cond = 100; G.fighters[f.id] = f; A.lots.push({ ...lot(f), star: 1 }); GL.news("A rare name is on the list for the next auction in " + GL.CITIES[city].name + ": " + f.name + ".", "title"); }
    /* now and then an owner needs money more than a fighter */
    const poor = R.shuffle(G.houses).find((h) => h.roster.length > 6 && h.money < 30000), pick = poor && poor.roster.map(GL.F).filter((f) => f && !f.famous && !f.rival && !Object.values(G.titles).includes(f.id) && !G.booked.some((m) => (m.foes || []).includes(f.id)) && !(G.bet ? G.bet.card : []).some((b) => b.a === f.id || b.b === f.id))[0]; if (pick) A.lots.push({ ...lot(pick), from: poor.id });
    return A;
  };
  const lot = (f) => ({ id: f.id, min: r10(M.worth(f) * R.f(0.4, 0.55)), lim: 0 });
  M.today = () => { const a = G_().auc; return !!(a && a.day === G_().day); };
  M.here = () => { const a = G_().auc; return !!a && a.city === G_().city && !G_().travel; };
  /* who in the hall wants this one, and how far they will go. The purse of each owner is real */
  M.hall = (l) => {
    const G = G_(), f = GL.F(l.id), w = M.worth(f); return R.shuffle(G.houses.filter((h) => h.id !== l.from && h.money > l.min * 1.3 && h.roster.length < 14)).slice(0, R.i(2, 4)).map((h) => { const b = manner(h.id); return { h: h.id, max: r10(Math.min(h.money * 0.55, w * R.f(0.66, 1.12) * b.nerve * (FAV(h.id, f.cls) ? 1.18 : 1) * (h.att < -25 ? 1.1 : 1) * (f.star ? 1.2 : 1))), pace: b.pace }; });
  };
  M.open = (i) => { const l = G_().auc.lots[i]; return { i, l, f: GL.F(l.id), price: l.min, who: null, log: [], in: M.hall(l), calls: 0, done: 0 }; };
  M.step = (p) => r10(p < 500 ? 20 : p < 1500 ? 50 : p < 5000 ? 150 : p < 15000 ? 400 : 1000);
  M.next = (L) => (L.who ? L.price + M.step(L.price) : L.price);
  M.mine = (L, n) => { const G = G_(); n = n || M.next(L); if (L.done) return "The hammer has fallen."; if (L.who === "me") return "The highest bid is already yours."; if (beds() < 1) return "Your quarters are full."; if (n < M.next(L)) return "The crier wants at least " + U.hs(M.next(L)) + "."; if (G.money < n) return "You do not have " + U.hs(n) + "."; L.price = n; L.who = "me"; L.calls = 0; L.log.unshift(["me", n]); return null; };
  /* one breath in the hall. Returns what happened: bid | out | call | sold */
  M.tick = (L) => {
    if (L.done) return { k: "end" }; const want = M.next(L), out = L.in.find((b) => !b.out && b.h !== L.who && b.max < want);
    if (out) { out.out = 1; return { k: "out", h: out.h }; }
    const can = L.in.filter((b) => !b.out && b.h !== L.who), b = can.length ? R.pick(can) : null;
    if (b && R.chance(b.pace + L.calls * 0.16)) { const jump = b.max > want * 1.35 && R.chance(0.25) ? M.step(want) * 2 : 0; L.price = Math.min(b.max, want + jump); L.who = b.h; L.calls = 0; L.log.unshift([b.h, L.price]); return { k: "bid", h: b.h, n: L.price }; }
    if (++L.calls < 3) return { k: "call", n: L.calls }; return { k: "sold", ...M.hammer(L) };
  };
  M.hammer = (L) => {
    const G = G_(), f = L.f, l = L.l; L.done = 1; l.res = { who: L.who, n: L.price };
    if (!L.who) { /* unsold: whoever still belongs to a school goes home, and only strangers leave the game */ if (!l.from && !GL.isMine(f.id) && !G.houses.some((h) => h.roster.includes(f.id))) { delete G.fighters[f.id]; if (f.star) delete G.stars[f.name]; } l.nm = [f.name, f.cls, f.lvl]; return l.res; } l.nm = [f.name, f.cls, f.lvl];
    if (L.who === "me") { M.join(f, L.price, "auction"); return l.res; }
    const h = GL.house(L.who), o = l.from && GL.house(l.from); if (o) { o.roster = o.roster.filter((x) => x !== f.id); o.money += L.price; M.drop(f.id); } h.money -= L.price; h.roster.push(f.id); delete f.forHire; M.log(f, l.from || null, h.id, L.price, "auction"); f.house = h.id; h.rep += 2; GL.hist(f, "Bought at auction by " + GL.houseDef(h.id).name + "."); M.push(f.cls, 0.02); return l.res;
  };
  /* the same auction without you: a written limit, and a messenger you trust */
  M.quiet = (i) => { const L = M.open(i), lim = L.l.lim || 0, G = G_(); let n = 0; while (!L.done && n++ < 400) { if (lim && L.who !== "me" && M.next(L) <= lim && beds() > 0 && G.money >= M.next(L)) M.mine(L); M.tick(L); } return L; };
  M.limit = (i, n) => { const G = G_(), l = G.auc.lots[i]; if (l.res) return "Already sold."; if (n && n < l.min) return "The lowest bid is " + U.hs(l.min) + "."; if (n && G.money < n) return "You do not have " + U.hs(n) + "."; l.lim = n; return null; };

  /* ================= your own fighters on the list ================= */
  M.list = (f, ask) => { if (f.status === "free") return "You cannot sell a free fighter."; if (G_().booked.some((m) => m.who === f.id || m.ally === f.id)) return "Already has a fight arranged."; f.sale = { ask: r10(ask), d: G_().day }; f.morale = U.clamp(f.morale - 6, 0, 100); f.loyalty = U.clamp(f.loyalty - 5, 0, 100); GL.hist(f, "Put on the transfer list."); return null; };
  M.unlist = (f) => { delete f.sale; f.morale = U.clamp(f.morale + 3, 0, 100); G_().bidsIn = (G_().bidsIn || []).filter((b) => b.f !== f.id); };
  M.sellTo = (f, h, n) => { const from = f.house; M.unlist(f); GL.house(h).money -= n; S.release(f, true, h, n); M.log(f, from, h, n, "transfer"); };
  M.answer = (b, how) => {
    const G = G_(), f = GL.F(b.f), l = (G.bidsIn = G.bidsIn || []); if (!l.includes(b)) return { no: "That offer is gone." }; const nm = GL.houseDef(b.h).lan; if (how !== "more") l.splice(l.indexOf(b), 1);
    if (!f || !GL.isMine(f.id)) return { no: "That offer is gone." }; if (how === "yes") { if (GL.house(b.h).money < b.n) return { no: nm + " has spent the money elsewhere." }; M.sellTo(f, b.h, b.n); return { t: f.name + " takes the blanket, and leaves the bowl.", out: ["+" + U.hs(b.n)] }; } if (how === "no") return { t: "You send the tablet back unsealed." };
    if (b.more) return { no: "You have pushed once already." }; b.more = 1; if (R.chance(0.55) && GL.house(b.h).money > b.n * 1.15) { b.n = r10(b.n * R.f(1.06, 1.16)); return { t: nm + " grumbles, and writes a new number: " + U.hs(b.n) + "." }; } if (R.chance(0.5)) { l.splice(l.indexOf(b), 1); return { t: nm + " takes the offer back." }; } return { t: nm + " will not go higher." };
  };
  /* once a day */
  M.day = (stops) => {
    const G = G_(); if (!G.schools.length) return; if (!G.auc) M.schedule(6); if (G.flags["lost_" + G.auc.city]) G.auc.city = "capua";
    if (G.auc.day < G.day) { const had = G.auc; had.lots.forEach((l, i) => { if (!l.res && GL.F(l.id)) { const L = M.quiet(i); if (L.who === "me") stops.push(["note", "Your messenger bought " + L.f.name + " for " + U.hs(L.price) + "."]); else if (l.lim) stops.push(["note", L.f.name + " went for more than your limit: " + U.hs(L.price) + "."]); } }); G.aucLast = { d: had.day, city: had.city, lots: had.lots.filter((l) => l.res).map((l) => ({ nm: l.nm, res: l.res })) }; M.schedule(); }
    else if (G.auc.day === G.day) stops.push(["note", M.here() ? "Auction day. The hall opens this morning: Fighters, Recruit, Auction." : "Auction day in " + GL.CITIES[G.auc.city].name + ". Your messenger will be there with your limits."]);
    const l = (G.bidsIn = (G.bidsIn || []).filter((b) => b.until > G.day && GL.F(b.f) && GL.isMine(b.f)));
    GL.crew().forEach((f) => { if (!f.sale || !R.chance(0.3) || l.filter((b) => b.f === f.id).length > 2) return; const w = M.worth(f), h = R.pick(G.houses.filter((x) => x.money > w * 1.2 && x.roster.length < 14 && x.att > -70 && !l.some((b) => b.f === f.id && b.h === x.id))); if (!h) return; const sweet = U.clamp(1.25 - (f.sale.ask / w) * 0.35, 0.4, 1), n = r10(Math.min(f.sale.ask, w * R.f(0.72, 1.12) * (FAV(h.id, f.cls) ? 1.15 : 1))); if (!R.chance(sweet)) return; l.push({ f: f.id, h: h.id, n, until: G.day + 5 }); stops.push(["note", GL.houseDef(h.id).name + " offers " + U.hs(n) + " for " + f.name + "."]); });
  };
})(globalThis.GL);
