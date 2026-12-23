/* Gladiator · ui/shows.js: the rival rings, the people who work in your arena, best of three against another school, market days
   from your own box, and the honors at the end of the year. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, act = GL.act, X = GL.UIx, E = GL.Empire, F = GL.Flow, Sh = GL.Shows, G_ = () => GL.G, ref = () => F.refresh(), esc = U.esc; let at = null;
  const head = (c, h, t = "") => `<small class="over">${GL.CITIES[c].name}, ${U.dstr(G_().day)}</small><h2>${h}</h2>${t ? `<p class="big">${t}</p>` : ""}`;

  /* ---- on the pages of the arena ---- */
  F.folk = (c) => { const f = Sh.folk(c); return `<h3>People who work here</h3><div class="facs">${Object.keys(GL.FOLK).map((k) => { const K = GL.FOLK[k], n = Math.round(K.cost * (0.6 + GL.CITIES[c].tier * 0.4)); return `<article class="fac">${GL.icon(K.ic)}<div><h4>${K.n}</h4><p>${K.d}</p><small>${U.hs(n)} a week</small></div>${ui.btn(f[k] ? "Send home" : "Hire", "vfolk:" + c + ":" + k, { cls: f[k] ? "sm" : "gold sm" })}</article>`; }).join("")}</div>`; };
  act.vfolk = (c, k) => { Sh.hire(c, k); GL.Audio.play("coin"); ref(); };
  F.wish = (c) => { const q = Sh.want(); if (!q || q.c !== c) return ""; const A = GL.ASKS[q.who], on = E.ven(c).fmt === q.fmt; return `<p class="want ${on ? "ok" : ""}">${GL.icon("coin")}<span>${A[0]} ${A[1]}: <b>${GL.FORMATS[q.fmt].name.toLowerCase()}</b>, ${U.plural(q.left, "more time")}. They pay ${U.hs(q.pay)}. <small>${U.plural(q.until - G_().day, "day")} left</small></span></p>`; };
  /* ---- the wooden sword ---- */
  act.retire = async (id) => {
    const f = GL.F(id), no = Sh.retireNo(f); if (no) return ui.no(no); const v = await ui.modal(`${GL.Portrait.img(id, "ev")}<h2>The wooden sword for ${esc(f.name)}</h2><p class="big">${f.w} won, ${f.l} lost, and still able to walk away. Not many can say that. What comes next?</p><div class="row end"><button class="btn" data-m="">Not yet</button><button class="btn" data-m="home">A farm (${U.hs(Sh.pension(f))})</button><button class="btn gold" data-m="stay">Stay, and teach</button></div>`, { cls: "small" }); if (!v) return;
    const r = Sh.retire(f, v); if (r.no) return ui.no(r.no); GL.Audio.play("win"); act.open("rankings"); ui.tab.rankings = "wall"; ref(); await ui.say("A free afternoon, for good", r.t, r.out, { cls: "small" });
  };
  F.wall = () => { const L = G_().hall || []; return `<p class="lead">The names of those who left your yard on their own feet.</p>${L.length ? `<div class="facs">${L.map((h) => `<article class="fac">${GL.icon(h.how ? "sword" : "sun")}<div><h4>${esc(h.ep)}</h4><p>${GL.CLASSES[h.cls].name}, level ${h.lvl}. ${h.w} won, ${h.l} lost.${h.titles.length ? " " + h.titles.join(", ") + "." : ""}</p><small>${U.dstr(h.d)}. ${h.how ? "Stayed to teach" : "Went home to a farm"}</small></div></article>`).join("")}</div>` : `<p>Nobody yet. A free fighter with eight wins, or 34 years, can be given the wooden sword on their own page, under Contract.</p>`}`; };
  F.press = (c) => { const p = Sh.press(c); return p.k > 0.02 ? `<p class="want">${GL.icon("gate")}<span>${esc(GL.RINGS[p.h].n)} takes about ${Math.round(p.k * 100)} of every 100 seats from you. <button class="lnk" data-a="open:venue:foes">See the rival rings</button></span></p>` : ""; };
  const FM = (r) => (r.push > G_().day ? "Everybody goes in free, for now" : GL.FORMATS[r.fmt].name);
  F.rings = (c) => {
    at = c; const G = G_(), l = Sh.foes(c), mine = E.ven(c).rep, q = G.tri; return `<p class="lead">You are not the only one with sand. Whoever has the better name nearby gets the crowd.</p>${q ? `<p class="want ok">${GL.icon("sword")}<span>Three bouts against ${esc(GL.houseDef(q.h).name)} at ${GL.CITIES[q.c].name}, ${U.inDays(q.day - G.day)}. ${U.hs(q.n)} from each side. For you: ${q.who.map((x) => esc((GL.F(x) || { name: "nobody" }).name)).join(", ")}.</span></p>` : ""}<div class="facs rings">${l.map((h) => {
      const r = Sh.rings()[h], H = GL.houseDef(h), days = GL.travelDays(GL.RINGS[h].c, c), b = (k, n, sub, cls = "") => ui.btn(n, "ring:" + k + ":" + h, { cls: "sm " + cls, no: Sh.no(k, h), sub });
      return `<article class="fac rv ringc">${X.crest(H, 56)}<div><h4>${esc(GL.RINGS[h].n)}</h4><small>${esc(H.lan)}, ${days ? U.plural(days, "day") + " away" : "in the same city"}. ${FM(r)}.${r.truce > G.day ? " <b class='good'>At peace with you.</b>" : r.weak > G.day ? " <b class='good'>Their best act works for you.</b>" : ""}</small><div class="vs2"><span>Them</span>${ui.meter(r.rep / 100, "red")}<b>${Math.round(r.rep)}</b><span>You</span>${ui.meter(mine / 100, "gold")}<b>${Math.round(mine)}</b></div></div><div class="ringb">${b("crier", "Send criers", U.hs(Sh.cost("crier", h)))}${b("act", "Steal an act", U.hs(Sh.cost("act", h)))}${b("truce", "Make peace", "12 influence")}${b("three", "Best of three", U.hs(Sh.stake(h)), "red")}${b("buy", "Buy the ring", U.hs(Sh.cost("buy", h)), "gold")}</div></article>`;
    }).join("") || "<p>Nobody else has a ring within two days of here. Enjoy it.</p>"}</div>`;
  };
  act.ring = async (k, h) => {
    if (k === "three") return three(h); if (k === "buy" && !(await ui.ask("Buy " + esc(GL.RINGS[h].n) + "?", "It costs " + U.hs(Sh.cost("buy", h)) + ". " + (G_().arenas.includes(GL.RINGS[h].c) ? "You already own an arena there, so the ring is closed and its crowd comes to you." : "It becomes your arena in " + GL.CITIES[GL.RINGS[h].c].name + "."), "Buy it"))) return;
    const r = Sh.do(k, h, at); if (r.no) return ui.no(r.no); GL.Audio.play(k === "buy" ? "win" : k === "truce" ? "wood" : "drum"); await ui.say({ crier: "A voice at their gate", act: "A guest in the night", truce: "Peace, for now", buy: "One ring fewer" }[k], r.t, r.out, { cls: "small" }); ref();
  };
  const three = async (h) => {
    const L = GL.crew().filter(GL.fit).sort((a, b) => b.elo - a.elo), pick = new Set(L.slice(0, 3).map((f) => f.id));
    const v = await ui.modal(`<h2>Best of three against ${esc(GL.houseDef(h).name)}</h2><p>In six days, in your arena at ${GL.CITIES[at].name}. ${U.hs(Sh.stake(h))} from each side, and the winner takes both. Choose three.</p><div class="who wrap">${L.map((f) => `<button data-p="${f.id}" class="${pick.has(f.id) ? "on" : ""}" aria-pressed="${pick.has(f.id)}">${GL.Portrait.img(f.id)}<small>${esc(f.name)}</small><small>Level ${f.lvl}</small></button>`).join("")}</div><div class="row end"><button class="btn" data-m="">Not now</button><button class="btn gold" id="tg">Challenge them</button></div>`, { on: (e, done) => { e.querySelectorAll("[data-p]").forEach((b) => { b.onclick = () => { const id = b.dataset.p; if (pick.has(id)) pick.delete(id); else if (pick.size < 3) pick.add(id); else return ui.no("Three at most."); b.classList.toggle("on", pick.has(id)); b.setAttribute("aria-pressed", pick.has(id)); }; }); e.querySelector("#tg").onclick = () => (pick.size === 3 ? done("go") : ui.no("Choose three.")); } });
    if (v !== "go") return; const no = Sh.three(h, at, [...pick]); if (no) return ui.no(no); GL.Audio.play("drum"); GL.toast("They accept. In six days.", "good"); ref();
  };

  /* ---- best of three ---- */
  const card = (id, name, r) => `<div class="tf ${r}">${GL.F(id) ? GL.Portrait.img(id) : ""}<b>${esc(name || "Nobody")}</b></div>`;
  const board = (t) => `<div class="tri">${t.a.map((a, i) => { const w = t.won[i]; return `<div class="tr ${w === undefined ? (i === t.won.length && !Sh.over(t) ? "cur" : "") : "past"}">${card(a, t.n[a], w === false ? "lost" : w ? "won" : "")}<span>${w === undefined ? "against" : w ? "wins" : "loses"}</span>${card(t.b[i], t.n[t.b[i]], w ? "lost" : w === false ? "won" : "")}</div>`; }).join("")}</div>`;
  F.tri = async () => {
    if (!G_().tri) return; const t = Sh.triDraw(), c = t.q.c, H = GL.houseDef(t.q.h); let how = "", n = 0; ui.setScene("gate", [], { zoom: 1 }); GL.Audio.play("horn");
    while (!Sh.over(t)) {
      const i = t.won.length, a = GL.F(t.a[i]), b = GL.F(t.b[i]); if (how !== "all") how = await ui.modal(`${head(c, esc(GL.school().name) + " against " + esc(H.name), i ? `It stands ${t.s[0]} to ${t.s[1]}. ${t.s[0] === t.s[1] ? "One more. The whole arena is on its feet." : t.s[0] ? "One more, and it is yours." : "One more, and it is theirs."}` : `${esc(H.lan)} has taken the seat opposite yours, and is smiling at you.`)}${board(t)}<div class="row end"><button class="btn" data-m="all">Hear how it ends</button><button class="btn gold" data-m="see">${a && b ? "Watch bout " + (i + 1) : "Go on"}</button></div>`, { close: false, cls: "wide" });
      Sh.triBout(t, how === "see" && a && b ? await F.watch(a, b, c, { over: "Bout " + (i + 1) + " of 3", sub: "School against school, " + t.s[0] + " to " + t.s[1], n: ++n }) : undefined);
    }
    const r = Sh.triEnd(t); ui.setScene("gate", [], { zoom: 1 }); GL.Audio.play(r.won ? "win" : "wood"); await ui.modal(`${head(c, r.won ? "The day is yours" : "The day is theirs", r.won ? `${esc(H.lan)} counts out the money slowly, and has stopped smiling.` : `${esc(H.lan)} sends you a very kind letter. It is worse than the money.`)}${board(t)}${ui.outs(r.out)}<div class="row end"><button class="btn gold" data-m="ok">Go on</button></div>`, { close: false, cls: "wide" + (r.won ? " won" : "") });
  };

  /* ---- market day, from your own box ---- */
  const THEME = { champ: "night", myth: "myth", sea: "sea" };
  F.show = async (x) => {
    const t = Sh.card(x), c = t.c, G = G_(); if (!t.L.length || !G.arenas.includes(c)) return; const names = t.L.map((l) => l.map((id) => GL.F(id).name)); let go = "";
    const list = () => `<div class="tri">${t.L.map(([a, b], i) => { const w = t.won[i], q = (id) => (w ? (w === id ? "won" : "lost") : GL.isMine(id) ? "me" : ""); return `<div class="tr ${w ? "past" : ""}">${card(a, names[i][0], q(a))}${w || go === "all" ? `<span>${w === a ? "wins" : "loses"}</span>` : `<button class="btn sm gold" data-m="${i}">Watch</button>`}${card(b, names[i][1], q(b))}</div>`; }).join("")}</div>`;
    for (;;) {
      const left = t.L.map((_, i) => i).filter((i) => !t.won[i]); if (!left.length) break; ui.setScene("gate", [], { zoom: 1 }); go = await ui.modal(`${head(c, "Market day", `${U.num(t.crowd)} people, ${GL.FORMATS[t.fmt].name.toLowerCase()}, and one empty chair with your name on it.`)}${list()}<div class="row end"><button class="btn" data-m="all">${left.length < t.L.length ? "That is enough for today" : "Not today"}</button></div>`, { close: false, cls: "wide" });
      if (go === "all") { left.forEach((i) => Sh.bout(t, i)); break; } const i = +go, [a, b] = t.L[i].map(GL.F), w = await F.watch(a, b, c, { over: GL.FORMATS[t.fmt].name, sub: "Market day at " + GL.CITIES[c].name, seat: 2, n: i + 1, theme: THEME[t.fmt], blunt: t.fmt === "blunt" }); Sh.bout(t, i, w); G.st.seen = (G.st.seen || 0) + 1; GL.Ach.check();
      const o = w ? b : a, W = w ? a : b, n = 40 * GL.CITIES[c].tier; ui.setScene("gate", [], { zoom: 1 }); const k = await ui.modal(`<div class="tri"><div class="tr past">${card(W.id, W.name, "won")}<span>beats</span>${card(o.id, o.name, "lost")}</div></div><h2>They are looking up at you</h2><p class="big">${esc(o.name)} is waiting on one knee. ${U.num(t.crowd)} people are waiting too. The giver of the games has the last word.</p><div class="row end"><button class="btn" data-m="crowd">Ask the crowd</button><button class="btn" data-m="purse" ${G.money < n ? "disabled" : ""}>A purse for both (${U.hs(n)})</button><button class="btn gold" data-m="spare">Honor the loser</button></div>`, { close: false, cls: "small" }); const r = Sh.word(t, i, k); GL.Audio.play(k === "purse" ? "coin" : "win"); await ui.say(esc(W.name) + " and " + esc(o.name), r.t, r.out, { cls: "small" });
    }
    F.home();
  };

  /* ---- the last night of December ---- */
  F.year = async (a) => {
    const sg = (n) => `<b class="${n < 0 ? "neg" : "good"}">${n < 0 ? "−" : "+"}${U.num(Math.abs(n))}</b>`, row = (t, n, m) => `<div class="hon ${m ? "me" : ""}">${GL.icon("laurel")}<div><small>${t}</small><b>${esc(n)}</b></div>${m ? "<em>Yours</em>" : ""}</div>`; GL.Audio.play("win"); const d = a.d;
    await ui.modal(`<small class="over">The last night of the year</small><h2>AD ${a.y} is over</h2><p class="big">In every tavern in Italy somebody stands on a table and reads out three names.</p><div class="hons">${GL.F(a.f) ? GL.Portrait.img(a.f, "ev") : ""}<div>${row("Fighter of the year", a.fn, a.mine)}${row("School of the year", a.s[0], a.s[1])}${a.r ? row("Arena of the year", a.r[0], a.r[1]) : ""}</div></div><h3>Your year</h3><dl class="dl2"><dt>Bouts won and lost</dt><dd>${d.w}–${d.l}</dd>${GL.free() ? `<dt>Wins by your fighters</dt><dd>${sg(d.team)}</dd>` : ""}<dt>Fame</dt><dd>${sg(d.fame)}</dd><dt>Reputation</dt><dd>${sg(d.rep)}</dd><dt>${GL.free() ? "Everything you own" : "Money"}</dt><dd>${sg(d.all)}</dd></dl>${ui.outs(a.out)}<div class="row end"><button class="btn gold" data-m="ok">To the next one</button></div>`, { close: false, cls: "small" });
  };
})(globalThis.GL);
