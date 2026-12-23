/* Gladiator · ui/chains.js: the wall with the four posts, the wagers of Corvus, and whole battles seen from your own box. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, act = GL.act, F = GL.Flow, Ch = GL.Chains, Sh = GL.Shows, G_ = () => GL.G, esc = U.esc, ref = () => F.refresh();

  /* ---- the posts ---- */
  const yard = GL.SeasonUI.yard; GL.SeasonUI.yard = () => { const l = yard(), G = G_(); return G.phase === "slave" && G.flags.oath ? [{ t: "The four posts", d: Ch.post() ? GL.POSTS[Ch.post() - 1].n + " is yours" : "A better place for better fighters", ic: "column", cls: Ch.no() ? "" : "gold", run: () => act.posts() }, ...l] : l; };
  act.posts = async () => {
    const n = Ch.post(), no = Ch.no(), k = n < 4 ? Ch.keeper(n + 1) : null, G = G_();
    const v = await ui.modal(`<h2>The four posts</h2><p>Whoever is better stands closer to the shade. Wooden swords, first to seven touches. A lost bout costs you nothing but skin.</p><ol class="posts">${GL.POSTS.map((p, i) => { const own = i < n, cur = i === n; return `<li class="${own ? "own" : cur ? "cur" : ""}"><b>${p.n}</b><small>${p.d}</small><span>${p.got}</span><em>${own ? "Yours" : `${Math.min(G.st.wins, p.wins)} of ${U.plural(p.wins, "win")}<br>Level ${Math.min(G.me.lvl, p.lvl)} of ${p.lvl}`}</em></li>`; }).reverse().join("")}</ol>${k ? `<div class="keep">${GL.Portrait.img(k.id)}<span><b>${esc(GL.fname(k))}</b><small>stands there now. ${GL.CLASSES[k.cls].name}, level ${k.lvl}</small></span></div>` : ""}${no ? `<p class="want">${GL.icon("eye")}<span>${esc(no)}</span></p>` : ""}<div class="row end"><button class="btn" data-m="">Back</button>${n < 4 ? `<button class="btn gold" data-m="go" ${no ? "disabled" : ""}>Fight for it (1 hour)</button>` : ""}</div>`, { cls: "small" });
    if (v !== "go" || Ch.no()) return; const was = ui.panel; ui.busy = 1; let r; try { r = Ch.end(k, await F.lesson({ name: "For " + GL.POSTS[n].n.toLowerCase(), touch: 7 }, k)); } finally { ui.busy = 0; ui.panel = was; }
    GL.Audio.mood("calm"); ref(); GL.Audio.play(Ch.post() > n ? "win" : "wood"); await ui.say(Ch.post() > n ? "A better place" : "Not yet", r.t, r.out, { cls: "small" }); if (GL.slot) GL.Save.write();
  };

  /* ---- the wager ---- */
  const feat = (id) => GL.FEATS.find((x) => x.id === id);
  /* the same feats as orders instead of praise */
  const ASK = { clean: "Win with hardly a scratch: 92% of your health left", swift: "Win in under twenty-five seconds", wall: "Win, and parry four blows", ghost: "Win, and dodge five blows", arts: "Win, and land six different kinds of blow", loved: "Win with the crowd's favor at ninety", eye: "Win with four critical hits" };
  Ch.card = () => { const b = Ch.bet(), o = Ch.offer(), G = G_(); return b ? { t: "The wager: " + feat(b.on).name, d: ASK[b.on] + ". " + U.hs(b.pay) + " for your box, " + U.plural(b.until - G.day, "day") + " left", ic: "star", run: () => ui.say("The wager", ASK[b.on] + ". It has to be a real bout, with sharp weapons. The first one counts.", [], { cls: "small" }) } : o ? { t: "Hear about the wager", d: U.hs(o.pay) + " into your box if you win it", ic: "star", cls: "gold", run: () => act.wager() } : null; };
  act.wager = async () => {
    const q = Ch.offer(); if (!q) return; const v = await ui.modal(`<h2>Corvus has been drinking with the other owners</h2><p class="big">“I told them that you could do it. I may not have told them what. Choose something, and I will say that I said that.”</p><p>It counts in your next bout with sharp weapons, within nine days. Win it, and ${U.hs(q.pay)} goes into your box. Fail, and you have an unhappy owner.</p><div class="picks">${q.l.map((id, i) => `<button class="btn pk" data-m="${i}"><b>${feat(id).name}</b><small>${ASK[id]}</small></button>`).join("")}</div><div class="row end"><button class="btn" data-m="">Not this week</button></div>`, { cls: "small" });
    if (v === "" || v === undefined || v === null) return; const no = Ch.pick(+v); if (no) return ui.no(no); GL.Audio.play("coin"); GL.toast("The wager is on: " + feat(Ch.bet().on).name + ".", "good"); ref();
  };

  /* ---- three against three, all at once, from your own box ---- */
  F.battle = async (x) => {
    const t = Sh.troops(x), c = t.c, C = GL.CITIES[c], sea = t.fmt === "sea", G = G_(); const side = (l, s) => `<div class="side3 ${s}">${l.map((id) => `<div class="tf ${GL.isMine(id) ? "me" : ""}">${GL.Portrait.img(id)}<b>${esc(t.n[id])}</b></div>`).join("")}</div>`, two = (a, b) => `<div class="six">${side(t.a, a)}<span>${sea ? "and the other ship" : "against"}</span>${side(t.b, b)}</div>`;
    ui.setScene("gate", [], { zoom: 1 }); GL.Audio.play("horn");
    const v = await ui.modal(`<small class="over">${C.name}, ${U.dstr(G.day)}</small><h2>${sea ? "Two ships, one sea" : "Six in the sand"}</h2><p class="big">${U.num(t.crowd)} people, three on each side, and one empty chair with your name on it.</p>${two("", "")}<div class="row end"><button class="btn" data-m="all">Hear how it ends</button><button class="btn gold" data-m="see">Watch the battle</button></div>`, { close: false, cls: "wide" });
    let w; if (v === "see") { w = await F.troops(t.a.map(GL.F), t.b.map(GL.F), c, { title: sea ? "The sea battle" : "Battle in troops", sub: "Market day at " + C.name, theme: sea ? "sea" : undefined, seat: t.own ? 0 : 2 }); G.st.seen = (G.st.seen || 0) + 1; G.st.sixes = (G.st.sixes || 0) + 1; }
    const r = Sh.troopEnd(t, w); GL.Ach.check(); ui.setScene("gate", [], { zoom: 1 }); GL.Audio.play(!t.own || r.won ? "win" : "wood");
    const k = await ui.modal(`<small class="over">${C.name}</small><h2>${t.own ? (r.won ? "Your side is still standing" : "Your side has lost") : esc(t.n[r.won ? t.a[0] : t.b[0]]) + "'s side has won"}</h2>${two(r.won ? "won" : "lost", r.won ? "lost" : "won")}<p class="big">Three of them are waiting on one knee. The giver of the games has the last word.</p>${ui.outs(r.out)}<div class="row end"><button class="btn" data-m="crowd">Ask the crowd</button><button class="btn gold" data-m="spare">Honor the losers</button></div>`, { close: false, cls: "wide" });
    const q = Sh.troopWord(t, r, k); GL.Audio.play("win"); await ui.say("The last word", q.t, q.out, { cls: "small" }); F.home();
  };
  const show = F.show; F.show = (x) => (Sh.isTroop(x) ? F.battle(x) : show(x));
  F.troops = async (a, b, city, o) => {
    const C = GL.CITIES[city], G = G_(); ui.panel = null; ui.$("#panel").className = ""; F.clear(); await ui.curtain(`<b>${o.title}</b><small>${o.sub}</small>`, () => { document.body.classList.add("fighting"); }, 260);
    const r = await GL.Fight.run({ fighters: [...a.map((f) => ({ f, team: 0 })), ...b.map((f) => ({ f, team: 1 }))], limit: 150, theme: o.theme, seed: (G.seed + G.day * 173) >>> 0 }, { title: o.title, sub: o.sub, style: C.arena, city, tier: C.tier, seat: o.seat }); await ui.curtain("", () => { document.body.classList.remove("fighting"); ui.$("#fhud").innerHTML = ""; F.home(); }, 60); GL.Audio.mood("calm"); return !!r.out.win;
  };
})(globalThis.GL);
