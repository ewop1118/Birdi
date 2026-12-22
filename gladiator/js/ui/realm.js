/* Gladiator · ui/realm.js: the world you walk around. Tap the ground to walk, drag to look, tap a person or a building
   to do something there. Every place is a list of things; every thing answers with a conversation or a small sheet. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, $ = ui.$, act = GL.act, W = (GL.Realm = {}), L = GL.Life, D = GL.Deeds, G_ = () => GL.G;
  let live = null, eL = null, eR = null, things = [], pan = 0, bub = null, bubT = 0, sayT = 5, pend = null, tries = 0; const spots = {};

  /* ---- a small sheet: who or what this is, and what you can do here ---- */
  W.sheet = async (o) => {
    const A = (o.acts || []).filter(Boolean);
    const v = await ui.modal(`<div class="sh">${o.img || (o.ic ? `<div class="evi">${GL.icon(o.ic)}</div>` : "")}<div><h2>${U.esc(o.t)}</h2>${o.sub ? `<small>${o.sub}</small>` : ""}</div></div>${o.text ? `<p>${o.text}</p>` : ""}${o.html || ""}<div class="acts">${A.map((a, i) => `<button class="act ${a.cls || ""}" ${a.no ? `aria-disabled="true" data-a="nope" data-no="${U.esc(a.no)}"` : `data-m="${i}"`}>${GL.icon(a.ic || "arrow")}<span><b>${a.t}</b>${a.no ? `<small>${U.esc(a.no)}</small>` : a.d ? `<small>${a.d}</small>` : ""}</span>${a.cost ? `<em>${a.cost}</em>` : ""}</button>`).join("")}</div>`, { sheet: 1, cls: "sheet" });
    if (v !== "" && v !== undefined && A[+v]) await A[+v].run();
  };
  act.nope = () => {};
  const told = async (t, r, img) => { if (r.no) return ui.no(r.no); await ui.modal(`${img || ""}<h2>${U.esc(t)}</h2><p class="big">${U.esc(r.t)}</p>${ui.outs(r.out)}<div class="row end"><button class="btn gold" data-m="ok">Good</button></div>`, { cls: "small" }); GL.Flow.home(); };
  const open = (k, sub) => () => act.open(k, sub), deed = (id, ic) => { const d = D.at(G_().place).find((x) => x.id === id); return d && { t: d.t, d: d.d, ic, no: d.no, cost: [d.ap ? U.plural(d.ap, "hour") : "", d.cost ? U.hs(d.cost) : ""].filter(Boolean).join(", "), run: () => act.deed(id) }; };
  W.bars = (f) => `<div class="six">${L.six(f).map(([n, v, ic, t]) => `<div class="sx ${n.toLowerCase()} ${v < 30 && ["Morale", "Health"].includes(n) ? "low" : ""}">${GL.icon(ic)}<span>${n}</span><b>${t || v}</b>${ui.meter(v / 100)}</div>`).join("")}</div>`;

  /* ---- the buildings of a school ---- */
  const ownS = () => D.own(), isHome = () => ownS() || G_().city === "capua";
  const up = (k) => { const s = ownS(); if (!s || !GL.FAC[k]) return null; const l = s.fac[k]; if (l >= GL.FAC_MAX) return null; const c = GL.School.facCost(k, l); return { t: l ? "Improve to level " + (l + 1) : "Build it", d: GL.FAC[k].fx(l + 1), ic: "up", cls: "gold", cost: U.hs(c), no: G_().money < c ? "You need " + U.hs(c - G_().money) + " more." : "", run: async () => { const e = GL.School.build(s, k); if (e) return ui.no(e); GL.Audio.play("anvil"); GL.toast(GL.FAC[k].name + " is now level " + s.fac[k] + ".", "good"); W.burst(GL.Places.at(k), 420); GL.Flow.home(); } }; };
  const fac = (k, text, acts, html = "") => { const s = ownS(), l = GL.Places.levels()[k]; return W.sheet({ t: GL.FAC[k].name.replace("Valetudinarium", "Infirmary"), ic: GL.FAC[k].icon, sub: s ? `<span class="rk">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < l ? "on" : ""}"></i>`).join("")}</span>${l ? GL.FAC[k].fx(l) : "Not built yet"}` : "", text, html, acts: [...acts, up(k)] }); };
  const HOME = {
    gate: { n: "To the city", ic: "column", y: 176, run: () => { const l = GL.World.lock("street"); if (l) return ui.no(l); act.go("street"); } },
    cells: { n: "Sleeping quarters", ic: "bed", y: 226, run: () => { const s = ownS(); return fac("cells", s ? `${s.roster.length} of ${GL.School.cap(s)} beds are taken.` : "Your bed is the third on the left.", [deed("rest", "moon"), { t: s ? "See your fighters" : "See the others", d: s ? "Train, equip and talk to them" : "The people you live with", ic: "people", run: open("roster") }, s && { t: "Recruit", d: "Fill the empty beds", ic: "hand", run: open("recruit") }]); } },
    kitchen: { n: "Kitchen", ic: "bowl", y: 290, run: () => fac("kitchen", "Barley, beans, and something that may have been an onion.", [deed("meal", "people")]) },
    yard: { n: "Training yard", ic: "sword", y: 282, run: () => fac("yard", "Sand, posts and an unforgiving sun. Training makes you stronger for good.", [{ t: "Train", d: "A timing exercise. Raises one skill", ic: "spear", cls: "red", cost: "1 hour", run: open("training", "drill") }, { t: "Spar", d: "A friendly fight with wooden swords", ic: "twin", cost: "1 hour", run: open("training", "spar") }]) },
    armoury: { n: "Armoury", ic: "helm", y: 266, run: () => fac("armoury", "Oil, leather and sharpened iron.", [{ t: "Change equipment", d: "Weapons and armor you own", ic: "shield", cls: "red", run: open("equipment", "worn") }]) },
    office: { n: "Office", ic: "coin", y: 152, run: () => {
      const G = G_(), s = ownS(), p = L.purse(); if (!s && G.phase === "slave") { const need = G.freedom.price - G.freedom.paid; return W.sheet({ t: "Your savings box", ic: "coin", text: "Corvus keeps it, with your name on the lid. When it holds enough, you walk out free.", html: `${ui.meter(G.freedom.paid / G.freedom.price, "gold big")}<p><b>${U.num(G.freedom.paid)}</b> of ${U.hs(G.freedom.price)} saved</p>`, acts: [{ t: "Put in everything", d: "You carry " + U.hs(G.money), ic: "coin", cls: "gold", no: !G.flags.oath ? "Win your first fight." : G.money < 1 ? "Your purse is empty." : "", run: () => act.box("all") }, { t: "Put in half", ic: "coin", no: !G.flags.oath ? "Win your first fight." : G.money < 2 ? "Your purse is empty." : "", d: U.hs(Math.min(need, Math.floor(G.money / 2))), run: () => act.box(Math.floor(G.money / 2)) }] }); }
      if (!s) return W.sheet({ t: "Corvus's office", ic: "coin", text: "The chair still squeaks. One day you will have one of your own.", acts: [{ t: "Buy a school", d: "See what is for sale", ic: "gate", cls: "gold", run: open("school", "more") }] });
      return W.sheet({ t: "Your office", ic: "coin", sub: "You have " + U.hs(G.money), html: `<div class="inout"><div><small>A day brings in</small><b class="good">+${U.num(p.inn)}</b></div><div><small>A day costs</small><b class="neg">−${U.num(p.out)}</b></div></div>`, acts: [{ t: "Money", d: "Bills, loans and arenas", ic: "coin", run: open("finance") }, { t: "Staff", d: "Hire people to help", ic: "people", run: open("school", "staff") }, { t: "Buildings", d: "All improvements at a glance", ic: "gate", run: open("school", "house") }] });
    } },
    clinic: { n: "Infirmary", ic: "heal", y: 280, run: () => { const G = G_(), hurt = [G.me, ...(ownS() ? GL.crew() : [])].filter((f) => f.inj.length); return fac("clinic", hurt.length ? "" : "Every bed is empty. A good day.", [deed("massage", "heal")], hurt.length ? `<div class="hurts">${hurt.map((f) => `<div>${GL.Portrait.img(f.id, "sm")}<span><b>${f.id === "me" ? "You" : U.esc(f.name)}</b><small>${U.esc(f.inj.map((i) => i.name).join(", "))}</small></span><em>${U.plural(Math.ceil(Math.max(...f.inj.map((i) => i.days))), "day")}</em></div>`).join("")}</div>` : ""); } },
    baths: { n: "Baths", ic: "drop", y: 214, run: () => fac("baths", "Steam, oil, and gossip.", [GL.Places.levels().baths ? deed("wash", "drop") : null]) },
    shrine: { n: "Shrine", ic: "flame", y: 288, run: () => fac("shrine", "A lamp for Nemesis, and a wall of names.", [deed("lamp", "flame"), { t: "Read the names", d: "Those who did not come back", ic: "scroll", run: act.dead }]) },
  };
  /* ---- the streets ---- */
  const TOWN = {
    road: { n: "Travel", ic: "map", run: open("map") }, ludus: { n: "The school", ic: "gate", run: () => act.go("ludus") },
    square: { n: "The square", ic: "people", run: () => W.sheet({ t: "The square", ic: "people", text: "Water, shade and an audience.", acts: [deed("show", "star"), { t: "Toss a coin in the fountain", d: "For luck. One sestertius", ic: "coin", no: D.cool("fountain", 1) ? "One wish a day." : G_().money < 1 ? "You have no coin." : "", run: () => { const G = G_(); (G.cd = G.cd || {}).fountain = G.day; GL.pay(-1, "A wish", "living"); told("Plop", { t: "It turns over twice, catching the light. You do not tell anybody what you asked for.", out: GL.fx({ morale: 2 }) }); } }, { t: "Listen to the town crier", d: "News from the empire", ic: "chat", run: open("story", "news") }] }) },
    bathhouse: { n: "Public baths", ic: "drop", run: () => W.sheet({ t: "Public baths", ic: "drop", text: "Everyone is equal here, and everyone is talking.", acts: [deed("bath", "drop")] }) },
  };
  /* ---- inside the other places: what stands where ---- */
  const IN = {
    arena: [[640, 210, "Matches", "sword", open("arena", "me")], [350, 150, "Champions", "laurel", open("rankings", "men")], [930, 150, "Watch a bout", "people", "scout"]],
    forum: [[545, 330, "Weapons and armor", "sword", open("equipment", "shop")], [1045, 370, "Bread for the poor", "hand", "alms"]],
    smith: [[990, 160, "Buy weapons and armor", "sword", open("equipment", "shop")], [610, 420, "The forge", "flame", open("equipment", "forge")]],
    tavern: [[330, 160, "Drink", "bowl", "drink"], [1060, 440, "Play dice", "star", () => act.dice()]],
    temple: [[640, 200, "Make an offering", "flame", "pray"], [1050, 160, "Read the names", "scroll", () => act.dead()]],
    slaves: [[640, 270, "Recruit fighters", "people", open("recruit")]],
    villa: [[640, 420, "Dinner", "bowl", "dinner"], [380, 300, "Show your skill", "sword", "entertain"], [900, 300, "Favors", "eagle", open("politics", "fav")]],
    port: [[600, 470, "Unload a ship", "hand", "haul"], [1060, 210, "Buy into a cargo", "ship", () => act.cargo()]],
    curia: [[290, 120, "Win support", "column", "lobby"], [1010, 140, "Favors", "eagle", open("politics", "fav")]],
  };
  const mateSheet = (f) => {
    const G = G_(), mine = GL.isMine(f.id), img = GL.Portrait.img(f.id, "big"), sub = `${GL.CLASSES[f.cls].name}, level ${f.lvl}`, bk = G.booked.find((m) => m.who === f.id || m.ally === f.id);
    if (!mine) return W.sheet({ img, t: GL.fname(f), sub, text: f.bio ? U.esc(f.bio) : U.esc(GL.ORIGINS[f.origin].line), acts: [{ t: "Talk", ic: "chat", d: "Get to know each other", run: () => told(f.name, L.chat(f), GL.Portrait.img(f.id, "ev")) }, { t: "Spar", ic: "twin", cls: "red", d: "First to five touches", cost: "1 hour", no: G.ap < 1 ? "Your day is used up." : G.me.cond < 25 ? "You are too worn out." : f.inj.some((i) => i.sev > 1) ? "Hurt, and resting." : "", run: () => act.spar(f.id) }] });
    const cd = (k, n) => D.cool(k + f.id, n), offers = G.offers.some((m) => m.for === "school");
    return W.sheet({ img, t: GL.fname(f), sub: sub + (bk ? ". Fights " + U.inDays(bk.day - G.day) : "") + (f.inj.length ? ". <b class='neg'>" + U.esc(f.inj[0].name) + "</b>" : ""), html: W.bars(f), acts: [
      { t: "Train", ic: "spear", cls: "red", d: "Teach them yourself", cost: "1 hour", no: G.ap < 1 ? "Your day is used up." : cd("coach", 2) ? "Trained lately. Again " + U.inDays(cd("coach", 2)) + "." : "", run: () => act.coach(f.id) }, { t: "Fight", ic: "sword", d: "Pick a match for them", no: bk ? "Already has a fight arranged." : !GL.fit(f) ? "Not fit to fight yet." : !offers ? "No offers today." : "", run: open("arena", "school") },
      { t: "Equip", ic: "helm", d: "Weapons and armor", run: () => act.fgear(f.id) }, { t: "Talk", ic: "chat", d: "Lifts morale", cost: "1 hour", no: G.ap < 1 ? "Your day is used up." : cd("talk", 4) ? "You spoke lately." : "", run: () => act.ftalk(f.id) }, { t: "Everything about " + U.esc(f.name), ic: "person", d: "Skills, bonds, contract", run: () => { act.open("roster"); act.f(f.id); } }] });
  };
  const rivalSheet = (f) => { const G = G_(), n = G.nem[f.id] || 0, df = GL.Bouts.diff(GL.odds(G.me, f)); return W.sheet({ img: GL.Portrait.img(f.id, "big"), t: GL.fname(f), sub: `${GL.CLASSES[f.cls].name}, level ${f.lvl}, ${U.esc(GL.houseDef(f.house).name)}`, text: n >= 1 ? "There is unfinished business between you." : `${f.w} wins, ${f.l} losses. A fight would be <b>${df[0].toLowerCase()}</b> for you.`, acts: [{ t: "Challenge", ic: "sword", cls: "red", d: "In three days, here", run: async () => { const r = L.challenge(f); if (!r.no) GL.Audio.play("drum"); await told(f.name, r, GL.Portrait.img(f.id, "ev")); } }, { t: "Buy them a drink", ic: "bowl", d: "Make a friend", cost: "10 HS", run: () => told(f.name, L.drink(f), GL.Portrait.img(f.id, "ev")) }, { t: "Insult them", ic: "flame", d: "Make a rival, and a name", run: () => told(f.name, L.insult(f), GL.Portrait.img(f.id, "ev")) }] }); };

  /* ---- put the place together ---- */
  const P_ = (x, y, s, o) => ({ x, y, s, face: 1, walk: 0, wait: Math.random() * 5 + 1, ...o });
  W.build = () => {
    const G = G_(), place = G.place, wide = place === "ludus" || place === "street", bg = place === "ludus" ? "school" : place === "street" ? "city" : GL.PLACES[place].bg, w = GL.Scenes.width(bg), S = wide ? 1.06 : 1.42, T = [];
    const key = G.city + ":" + place, back = spots[key], people = [], crowd = [];
    const npc = (id, x, y) => { const N = GL.NPCS[id], a = P_(x, y, S * 1.02, { look: N.look, face: -1, still: 1, who: id }); people.push(a); T.push({ id: "npc-" + id, a, n: N.short, sub: N.role.split(",")[0].replace("Lanista of Ludus ", "Lanista, "), mark: !!GL.Quests.offer(id), run: () => GL.Talk.npc(id) }); };
    const ids = D.npcs(place).slice(0, 5);
    if (place === "ludus") {
      Object.keys(HOME).filter((k) => isHome() || ["gate", "yard"].includes(k)).forEach((k) => T.push({ id: k, x: GL.Places.at(k), y: 590, sy: HOME[k].y, n: k === "gate" ? HOME[k].n : HOME[k].n, ic: HOME[k].ic, run: HOME[k].run, mark: k === "clinic" ? GL.crew().some((f) => f.inj.some((i) => i.sev > 1)) && ownS() : 0, up: ownS() && up(k) && !up(k).no }));
      const at = { corvus: 2160, maro: 1010, philaenis: 2470, achil: 1590, sura: 2160 }; ids.forEach((id, i) => npc(id, at[id] || 1800 + i * 130, 588));
      const M = D.mates().filter((f) => GL.fit(f)).slice(0, 7); M.forEach((f, i) => { const duel = i < 2 && M.length > 1, a = P_(duel ? 1330 + (i ? 62 : -62) : [1600, 860, 1180, 2250, 640][i - 2] || 1100, duel ? 634 : 590 + (i % 3) * 22, S, { f, duel: duel ? i + 1 : 0, face: duel && i ? -1 : 1, post: i === 4 ? 1 : 0, home: [1600, 860, 1180, 2250, 640][i - 2] || 1100 }); if (a.post) { a.x = 1070; a.y = 580; a.still = 1; } people.push(a); T.push({ id: "f-" + f.id, a, n: f.name, soft: 1, run: () => mateSheet(f) }); });
      crowd.push(P_(1480, 600, 1, { cat: 1, home: 1480, follow: (G.cat || 0) >= 5 })); T.push({ id: "cat", a: crowd[0], n: "", tiny: 1, run: async () => { const [t, o] = L.pet(); GL.Audio.play("click"); ui.toastSay(t + (o.length ? " " + o.join(", ") + "." : "")); W.burst(crowd[0].x, crowd[0].y - 30, 1); GL.Flow.hud(); } });
    } else if (place === "street") {
      const sl = GL.Places.slots(G.city).at; sl.forEach(([k, x]) => { const l = GL.PLACES[k] && k !== "ludus" ? GL.World.lock(k) : null, t = TOWN[k] || { n: GL.PLACES[k].name.replace("Slave Market", "Recruiting market").replace("Temple of Nemesis", "Temple"), ic: { arena: "sword", forum: "coin", smith: "flame", tavern: "bowl", slaves: "people", villa: "eagle", port: "ship", curia: "column", temple: "laurel" }[k], run: () => act.go(k) }; T.push({ id: k, x, y: 586, sy: GL.Places.SIGN[k], n: k === "ludus" && ownS() ? ownS().name : t.n, ic: l ? "lock" : t.ic, lk: l, run: l ? () => ui.no(l) : t.run }); });
      const X = (k) => (sl.find((s) => s[0] === k) || [0, 800])[1]; ids.forEach((id, i) => npc(id, X("square") + 150 + i * 190, 590)); const rv = L.rival(); if (rv) { const a = P_(X("arena") + 130, 612, S, { f: rv, face: -1, still: 1, rival: 1 }); people.push(a); T.push({ id: "rival", a, n: rv.name, sub: GL.houseDef(rv.house).name, foe: 1, run: () => rivalSheet(rv) }); }
      const TOG = [["toga", "#efe6d2"], ["stola", "#7b2a22"], ["toga", "#4e6a5a"], ["stola", "#2f5a6a"], ["toga", "#8a6a22"], ["stola", "#5b3a5a"], ["toga", "#c9b48c"], ["stola", "#a3763a"]]; TOG.forEach(([robe, col], i) => crowd.push(P_((i + 0.5) * (w / 8), 546 + (i % 3) * 9, S * 0.86, { look: { skin: i % 5, hair: ["#2a1d15", "#6b452a", "#17110d"][i % 3], age: 25 + i * 5, robe, col, f: robe === "stola" ? 1 : 0, beard: robe === "toga" && i % 4 === 0 ? 2 : 0 }, town: 1, face: i % 2 ? -1 : 1, v: 26 + i * 4 })));
    } else {
      T.push({ id: "out", x: 96, y: 630, sy: 330, n: "Back to the street", ic: "arrow", flip: 1, run: () => act.go("street") });
      const all = D.at(place); (IN[place] || []).forEach(([x, sy, n, ic, fn], i) => { const d = typeof fn === "string" && all.find((q) => q.id === fn); if (typeof fn === "string" && !d) return; if (fn && place === "villa" && n === "Favors" && !G.flags.politics) return; T.push({ id: "s" + i, x, y: 610, sy, n, ic, run: d ? () => W.sheet({ t: n, ic, acts: [deed(fn, ic)] }) : fn }); });
      ids.forEach((id, i) => npc(id, [790, 470, 960, 330][i], [612, 604, 622, 640][i]));
    }
    if (G.visit && G.visit.place === place) { const g = L.guest(); if (g) { const a = P_(place === "ludus" ? 430 : 640, 606, S, { ...(g.f ? { f: g.f } : { look: g.look }), still: 1 }); people.push(a); T.push({ id: "visit", a, n: g.name, sub: "Wants to talk", mark: 1, run: () => W.visit() }); } }
    if (G.find && G.find.place === place) T.push({ id: "find", x: 380 + G.find.x * (w - 800), y: 655, glint: 1, n: "", tiny: 1, run: async () => { const f = L.take(); if (!f) return; W.burst(things.find((q) => q.id === "find").x, 640); GL.Audio.play("coin"); await told(f.t, { t: f.d, out: f.out }); } });
    const hero = back || { x: place === "ludus" ? 1180 : place === "street" ? GL.Places.slots(G.city).at[2][1] - 120 : 250, y: 640 };
    const me = P_(hero.x, hero.y, S * 1.03, { f: G.me, me: 1, still: 1, tx: null });
    return { bg, w, T, key, people, crowd, me, hour: G.ap };
  };
  W.visit = async () => { const G = G_(), v = G.visit; if (!v) return; G.visit = null; await GL.Talk.event(v.key); if (GL.slot) GL.Save.write(); GL.Flow.refresh(); await GL.Talk.quests(); };

  /* ---- moving about ---- */
  const parts = []; W.burst = (x, y, soft) => { for (let i = 0; i < (soft ? 7 : 22); i++) parts.push({ x: x + (Math.random() - 0.5) * 60, y, vx: (Math.random() - 0.5) * (soft ? 40 : 190), vy: -Math.random() * (soft ? 70 : 220) - 20, t: 0, c: soft ? "#e88a8a" : ["#ffd66e", "#f3d590", "#e0b654"][i % 3] }); };
  const step = (a, dt, sp) => { const dx = a.tx - a.x, dy = (a.ty ?? a.y) - a.y, d = Math.hypot(dx, dy * 1.6); if (d < 6) { a.moving = 0; a.tx = null; return true; } const v = Math.min(d, sp * dt); a.x += (dx / d) * v; a.y += (dy / d) * v; a.walk += v / a.s; a.moving = 1; if (Math.abs(dx) > 3) a.face = Math.sign(dx); return false; };
  function tick(dt, t) {
    const me = live.me, far = me.tx !== null ? Math.abs(me.tx - me.x) : 0; live.moving = 0;
    if (me.tx !== null) { live.moving = 1; if (step(me, dt, me.run || 330)) { me.run = 0; if (pend) { const p = pend; pend = null; const X = p.a ? p.a.x : p.x; me.face = X >= me.x ? 1 : -1; use(p); } } }
    void far; const want = pan !== null ? pan : me.x, c = U.clamp(want, ui.span() / 2, Math.max(ui.span() / 2, live.w - ui.span() / 2)); if (Math.abs(c - live.cam) > 0.5) { live.cam += (c - live.cam) * Math.min(1, dt * (live.hold ? 30 : 7)); live.moving = 1; }
    live.people.forEach((a) => { if (a.still || a.duel || a.busy > t) return; if (a.tx != null) { step(a, dt, 74); return; } a.wait -= dt; if (a.wait < 0) { a.wait = 4 + Math.random() * 9; a.tx = a.home + (Math.random() - 0.5) * 340; a.ty = 580 + Math.random() * 50; } });
    live.crowd.forEach((a) => { if (a.cat) { if (a.follow && Math.abs(me.x - a.x) > 150) { a.tx = me.x - me.face * 80; a.ty = me.y + 8; } if (a.tx != null) step(a, dt, a.follow ? 250 : 60); else if ((a.wait -= dt) < 0) { a.wait = 5 + Math.random() * 8; if (!a.follow) a.tx = a.home + (Math.random() - 0.5) * 300; } } else { a.x += a.v * a.face * dt; a.walk += a.v * dt; if (a.x < -60) a.x = live.w + 50; if (a.x > live.w + 60) a.x = -50; } });
    parts.forEach((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt; }); while (parts.length && parts[0].t > 1.1) parts.shift(); if (parts.length) live.moving = 1;
    /* names stay over the heads of people who walk */
    things.forEach((q) => { if (q.a && !q.a.still && q.el && (q.a.moving || !q.set)) { q.set = 1; const [x, y] = ui.px(q.a.x, q.a.y - (q.a.cat ? 40 : 205 * q.a.s)), [o] = ui.px(0, 0); q.el.style.left = x - o + "px"; q.el.style.top = y + "px"; if (q.hot) { q.hot.style.left = x - o + "px"; q.hot.style.top = ui.px(0, q.a.y - (q.a.cat ? 18 : 100 * q.a.s))[1] + "px"; } } });
    if (bub && (bubT -= dt) < 0) { bub.remove(); bub = null; if (tries) { const n = tries; tries = 0; bubble(n[0], n[1]); } }
    if ((sayT -= dt) < 0 && !bub && !ui.topModal() && !ui.panel) { sayT = 7 + Math.random() * 9; chatter(t); }
    edges();
  }
  const near = (a) => Math.abs(a.x - live.cam) < ui.span() / 2 - 40;
  function bubble(a, text) { const w = $("#folk .w"); if (!w || !live) return; if (bub) bub.remove(); bub = document.createElement("div"); bub.className = "bub"; bub.textContent = text; const [x, y] = ui.px(a.x, a.y - 208 * a.s), [o] = ui.px(0, 0); bub.style.left = x - o + "px"; bub.style.top = y - (a.still && !a.town && !a.duel ? 44 : 20) + "px"; w.append(bub); bubT = 2.6 + text.length * 0.045; a.busy = live.t0 + bubT; a.tx = null; a.moving = 0; }
  function chatter(t) { live.t0 = t; const P = live.people.filter((a) => near(a) && !a.moving), C = live.crowd.filter((a) => a.town && near(a)); const F = P.filter((a) => a.f && !a.rival); if (F.length > 1 && Math.random() < 0.4) { const [a, b] = F, [x, y] = L.pair(a.f, b.f); bubble(a, x); tries = [b, y]; return; } const a = U.make((Math.random() * 1e9) | 0), l = [...P, ...C.slice(0, 2)]; if (!l.length) return; const q = l[Math.floor(a() * l.length)]; if (q.who && q.who !== "maro") return; bubble(q, L.line(q.town ? "town" : q.rival ? "rival" : q.who || "", q.f)); }
  W.hush = () => { if (bub) bub.remove(); bub = null; tries = 0; };
  function cat(c, a, t) { c.save(); c.translate(a.x, a.y); c.scale(a.face * 0.95, 0.95); c.fillStyle = "rgba(20,8,2,.3)"; c.beginPath(); c.ellipse(0, 1, 24, 5, 0, 0, 7); c.fill(); const m = a.moving, w = a.walk * 0.16; c.strokeStyle = "#6f6a66"; c.lineCap = "round"; c.lineWidth = 5; c.beginPath(); [-12, -8, 9, 13].forEach((x, i) => { c.moveTo(x, -12); c.lineTo(x + (m ? Math.sin(w + i * 1.7) * 6 : 0), -1); }); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(-17, -18); c.quadraticCurveTo(-32, -22, -28 + Math.sin(t * 2) * 5, -40); c.stroke(); c.fillStyle = "#7f7a75"; c.beginPath(); c.ellipse(0, -17, 19, 9, 0, 0, 7); c.fill(); c.beginPath(); c.arc(19, -25, 9, 0, 7); c.fill(); c.beginPath(); c.moveTo(12, -31); c.lineTo(14, -40); c.lineTo(19, -33); c.lineTo(24, -40); c.lineTo(26, -30); c.fill(); c.strokeStyle = "#5a5450"; c.lineWidth = 2; c.beginPath(); [-8, -1, 6].forEach((x) => { c.moveTo(x, -25); c.lineTo(x - 2, -17); }); c.stroke(); c.fillStyle = "#d9e07a"; c.fillRect(20, -27, 3, 3); c.restore(); }
  function draw(c, t) {
    const me = live.me, lim = ui.span() / 2 + 120, all = [...live.people, ...live.crowd, me].filter((a) => Math.abs(a.x - live.cam) < lim).sort((a, b) => a.y - b.y), cyc = 1.5, n = Math.floor(t / cyc), q = t % cyc;
    if (me.tx !== null && !pend) { c.strokeStyle = "rgba(255,224,150,.8)"; c.lineWidth = 3; c.beginPath(); c.ellipse(me.tx, me.ty, 22 + Math.sin(t * 9) * 3, 7, 0, 0, 7); c.stroke(); }
    const gl = things.find((x) => x.glint); if (gl) { const k = 0.5 + 0.5 * Math.sin(t * 4); GL.P.glow(c, gl.x, gl.y - 6, 30 + k * 16, "rgba(255,220,120,.7)"); c.fillStyle = "#ffe9a8"; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 3 : 9 + k * 6, a = (i * Math.PI) / 4; c[i ? "lineTo" : "moveTo"](gl.x + Math.cos(a) * r, gl.y - 6 + Math.sin(a) * r); } c.fill(); }
    all.forEach((a, i) => {
      if (a.cat) return cat(c, a, t); if (a.me) { c.strokeStyle = "rgba(255,214,110,.75)"; c.lineWidth = 3; c.beginPath(); c.ellipse(a.x + 2, a.y + 3, 44 * a.s, 11 * a.s, 0, 0, 7); c.stroke(); }
      if (a.look) { const bob = a.town ? Math.abs(Math.sin(a.walk * 0.09)) * -3 : 0; ui.person(c, a.look, a.x, a.y + bob, a.s, t + i * 2.1, a.face); return; }
      let st = a.moving ? { moving: 1, walk: a.walk } : {}; if (a.duel) { const at = a.duel - 1 === n % 2, sp = ui.specOf(a.f); if (at && q < 0.75) st = { st: "attack", mv: sp.pole ? "poke" : n % 3 ? "slash" : "thrust", w: 0.24, a: 0.12, r: 0.36, t: q }; else if (!at && q > 0.1 && q < 0.7) st = { guard: 1, guardK: 1 }; } else if (a.post && q < 0.7) st = { st: "attack", mv: ui.specOf(a.f).pole ? "poke" : n % 2 ? "slash" : "thrust", w: 0.22, a: 0.1, r: 0.34, t: q };
      ui.fig(c, a.f, a.x, a.y, a.s, t + i * 3, a.face, st);
    });
    parts.forEach((p) => { c.globalAlpha = Math.max(0, 1 - p.t); c.fillStyle = p.c; c.beginPath(); c.arc(p.x, p.y, 4, 0, 7); c.fill(); }); c.globalAlpha = 1;
    /* the light changes as the hours are used up */
    const d = live.hour; if (d < 3) { c.fillStyle = d === 2 ? "rgba(255,190,110,.07)" : d === 1 ? "rgba(255,130,50,.17)" : "rgba(38,26,84,.42)"; c.fillRect(live.cam - lim, 0, lim * 2, 720); if (!d) (GL.Scenes.get(live.bg).m.torches || []).forEach(([x, y]) => { if (Math.abs(x - live.cam) < lim) GL.P.glow(c, x, y, 210, "rgba(255,160,70,.5)"); }); }
  }
  /* arrows at the edges when there is more to see that way */
  const edges = () => { const h = ui.span() / 2, l = live.cam - h > 30, r = live.cam + h < live.w - 30, off = (s) => things.some((q) => q.mark && (s < 0 ? (q.a || q).x < live.cam - h : (q.a || q).x > live.cam + h)); const a = l ? (off(-1) ? 2 : 1) : 0, b = r ? (off(1) ? 2 : 1) : 0; if (a !== eL) { eL = a; $("#eL").className = "edge l " + (a ? "on" : "") + (a > 1 ? " hot" : ""); } if (b !== eR) { eR = b; $("#eR").className = "edge r " + (b ? "on" : "") + (b > 1 ? " hot" : ""); } };
  act.look = (s) => { pan = U.clamp((pan !== null ? pan : live.cam) + s * ui.span() * 0.7, ui.span() / 2, live.w - ui.span() / 2); };

  function use(q) { if (ui.busy || ui.topModal()) return; W.hush(); live.me.tx = null; live.me.moving = 0; return q.run(); }
  act.use = (id) => {
    const q = things.find((x) => x.id === id); if (!q || !live || ui.busy) return; tip(1); const me = live.me, a = q.a || q, d = a.x - me.x, gap = q.a ? (q.tiny ? 40 : 92) : 0; if (pend === q || Math.abs(d) < gap + 46) { pend = null; if (Math.abs(d) > 4) me.face = Math.sign(d); return use(q); }
    pend = q; pan = null; me.tx = a.x - Math.sign(d) * gap; me.ty = q.a ? U.clamp(a.y + 14, 580, 668) : 596; me.run = Math.max(420, Math.abs(d) / 0.95);
  };
  /* go to a thing from anywhere: objectives use this */
  act.find = async (id) => { const G = G_(); if (id === "visit") { if (!G.visit) return; if (G.place !== G.visit.place || ui.panel) { act.close(); await act.go(G.visit.place); } } else if (HOME[id]) { act.close(); if (G.place !== "ludus") await act.go("ludus"); } setTimeout(() => act.use(id), 60); };

  /* ---- fingers: tap to walk, drag to look ---- */
  let down = null; const F = $("#folk");
  F.addEventListener("pointerdown", (e) => { if (!live || !e.isPrimary || ui.panel) return; down = { x: e.clientX, y: e.clientY, cam: live.cam, on: e.target.closest("button"), id: e.pointerId, t: performance.now() }; });
  addEventListener("pointermove", (e) => { if (!down || e.pointerId !== down.id || !live) return; const dx = e.clientX - down.x; if (!down.pan && Math.abs(dx) > 9) down.pan = 1; if (down.pan) { live.hold = 1; const v = (dx / GL.ui.box()[0]) * ui.span(); down.v = e.clientX; pan = U.clamp(down.cam - v, ui.span() / 2, live.w - ui.span() / 2); } });
  const lift = (e) => { if (!down || e.pointerId !== down.id) return; const d = down; down = null; if (!live) return; live.hold = 0; if (d.pan) { const fl = (e.clientX - d.x) / Math.max(60, performance.now() - d.t); if (Math.abs(fl) > 0.5) pan = U.clamp(pan - fl * 260, ui.span() / 2, live.w - ui.span() / 2); W.swiped = performance.now(); tip(2); return; } if (d.on || e.type === "pointercancel") return; const [x, y] = ui.world(e.clientX, e.clientY), me = live.me; pend = null; pan = null; me.tx = U.clamp(x, 60, live.w - 60); me.ty = U.clamp(y, 580, 672); me.run = Math.max(330, Math.abs(me.tx - me.x) / 1.6); GL.Audio.start(); tip(0); };
  addEventListener("pointerup", lift); addEventListener("pointercancel", lift); F.addEventListener("click", (e) => { if (performance.now() - (W.swiped || -999) < 250) { e.stopPropagation(); e.preventDefault(); } }, true);

  /* ---- a first look around ---- */
  const TIP = ["<b>Tap the ground</b> to walk", "<b>Tap a sign or a person</b> to see what you can do", "<b>Swipe</b> to look around. Tap <b>End day</b> when your hours are gone"];
  const tip = (i) => { const G = G_(); if (!G || !GL.set.hints) return; const n = G.tour ?? 0; if (n > 2) return; if (i === n) { G.tour = n + 1; showTip(); } }; const showTip = () => { const n = G_().tour ?? 0, e = $("#tour"); e.innerHTML = n < 3 && GL.set.hints ? `${TIP[n]}<button data-a="tourx" aria-label="Skip the tips">${GL.icon("x")}</button>` : ""; };
  act.tourx = () => { G_().tour = 9; showTip(); };

  /* ---- show it ---- */
  W.show = () => {
    const G = G_(), n = W.build(), same = live && live.key === n.key; if (same) { n.me.x = live.me.x; n.me.y = live.me.y; n.me.face = live.me.face; n.people.forEach((a) => { const o = live.people.find((p) => a.f && p.f && p.f.id === a.f.id && !a.duel && !a.still); if (o && !o.duel && !o.still) { a.x = o.x; a.y = o.y; } }); const c = live.crowd; if (c.length === n.crowd.length) n.crowd.forEach((a, i) => { a.x = c[i].x; a.y = c[i].y; a.face = c[i].face; }); }
    live = { ...n, cam: same ? live.cam : n.me.x, tick, draw, t0: 0, moving: 0, aim: () => { live.cam = U.clamp(live.cam, ui.span() / 2, Math.max(ui.span() / 2, live.w - ui.span() / 2)); } }; if (!same) { pan = null; pend = null; } things = n.T; eL = eR = null; W.hush();
    ui.setScene(n.bg, [], { live }); live.aim();
    F.innerHTML = `<div class="w">${things.map((q) => { const y = q.a ? q.a.y - (q.a.cat ? 40 : 205 * q.a.s) : q.sy, x = q.a ? q.a.x : q.x, hy = q.a ? q.a.y - (q.a.cat ? 18 : 100 * q.a.s) : q.glint ? q.y - 8 : (q.sy + 512) / 2 + 10; return `${q.tiny ? `<span data-t="${q.id}"></span>` : `<button class="sg ${q.a ? "who" : ""} ${q.soft ? "soft" : ""} ${q.foe ? "foe" : ""} ${q.lk ? "lk" : ""}" data-t="${q.id}" data-x="${x}" data-y="${y}" data-a="use:${q.id}">${q.ic ? GL.icon(q.ic, q.flip ? "flip" : "") : ""}<span><b>${U.esc(q.n)}</b>${q.sub ? `<small>${U.esc(q.sub)}</small>` : ""}</span>${q.mark ? "<i>!</i>" : q.up ? `<i class="u">${GL.icon("up")}</i>` : ""}</button>`}<button class="hot ${q.tiny ? "tiny" : q.a ? "body" : ""}" data-h="${q.id}" data-x="${x}" data-y="${hy}" data-a="use:${q.id}" tabindex="-1" aria-label="${U.esc(q.n || (q.glint ? "Something in the sand" : "The cat"))}"></button>`; }).join("")}</div>`;
    things.forEach((q) => { q.el = F.querySelector(`[data-t="${q.id}"]`); q.hot = F.querySelector(`[data-h="${q.id}"]`); }); ui.place(); W.keep(); showTip(); spots[n.key] = null; if (!same) sayT = 3; void G;
  };
  W.keep = () => { const T = $("#top").offsetHeight + (GL.ui.box()[1] < 520 ? 46 : 60); things.forEach((q) => { if (q.el && (!q.a || q.a.still)) { const y = parseFloat(q.el.style.top), low = GL.ui.box()[1] < 520 && live && live.w <= 1400, m = low && !q.a && parseFloat(q.el.style.left) < 200 ? T + 74 : T; if (y < m) q.el.style.top = (q.a ? ui.px(0, q.a.y)[1] + 30 : m) + "px"; } }); }; addEventListener("resize", () => setTimeout(() => live && W.keep(), 30));
  W.leave = () => { if (live) spots[live.key] = { x: live.me.x, y: live.me.y }; live = ui.view.live = null; things = []; F.innerHTML = ""; W.hush(); };
  W.at = () => live; W.things = () => things;
  ui.toastSay = (t) => GL.toast(t, "note");
})(globalThis.GL);
