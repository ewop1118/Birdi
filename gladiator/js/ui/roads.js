/* Gladiator · ui/roads.js: the Cup of Three on screen, the fight with the school of the other one, and one last lesson at dawn. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, act = GL.act, F = GL.Flow, C3 = GL.Trio, V = GL.Rival, A = GL.Audio, X = (GL.RoadUI = {}), G_ = () => GL.G, esc = U.esc, nm = (f) => (f.id === "me" ? "You" : f.name);

  X.act = () => { const G = G_(); if (!G.schools.length) return null; const g = V.grudge(), no = C3.no(); return g ? { t: "Three against three", d: g.name + " is waiting", ic: "people", cls: "gold", run: () => act.trio() } : { t: "The Cup of Three", d: no || "Three of yours against three schools", ic: "people", cls: no ? "" : "gold", run: () => act.trio() }; };
  const yard = GL.SeasonUI.yard; GL.SeasonUI.yard = () => { const l = yard(), f = V.dawn(); return f ? [{ t: "One more with " + esc(f.name), d: "Wooden swords, seven touches, nobody watching", ic: "twin", cls: "gold", no: G_().ap < 1 ? "Your day is used up." : "", run: () => act.dawn() }, ...l] : l; };

  /* ---- choose three ---- */
  const pick = async (g) => {
    const l = C3.men().sort((a, b) => GL.power(b) - GL.power(a)); let on = l.slice(0, 3).map((f) => f.id), p = C3.prize();
    for (;;) {
      const no = g ? V.grudgeNo() : C3.no(), f2 = g && V.f2();
      const v = await ui.modal(`<h2>${g ? "Three against three" : "The Cup of Three"}</h2><p>${g ? `The ${esc(GL.houseDef(g.house).name)} is waiting, and ${esc(g.name)} is one of the three. One battle. The winner gets the money, and the last word.` : "Three rounds in one afternoon, everybody on the sand at once. Whoever is hurt in the first round is still hurt in the second."}</p>${f2 ? `<div class="keep">${GL.Portrait.img(f2.id)}<span><b>${esc(GL.fname(f2))}</b><small>and two more of the ${esc(GL.houseDef(g.house).name)}</small></span></div>` : `<div class="rcp">${[1, 2, 3].map((i) => `<span><small>${["", "One round", "Two rounds", "The cup"][i]}</small><b>${U.hs(p[i])}</b></span>`).join("")}</div>`}
        <h3>Your three: ${on.length} of 3</h3><div class="t3">${l.map((f) => `<button data-m="p:${f.id}" class="${on.includes(f.id) ? "on" : ""}" aria-pressed="${on.includes(f.id)}">${GL.Portrait.img(f.id)}<b>${esc(nm(f))}</b><small>Level ${f.lvl}, health ${Math.round(f.cond)}</small></button>`).join("")}</div>${no ? `<p class="want">${GL.icon("eye")}<span>${esc(no)}</span></p>` : ""}<div class="row end"><button class="btn" data-m="">Not now</button><button class="btn gold" data-m="go" ${no || on.length !== 3 ? "disabled" : ""}>${g ? "Go and meet them (2 hours)" : "Enter for " + U.hs(C3.fee()) + " (2 hours)"}</button></div>`, { cls: "wide" });
      if (v === "go") return on; if (!v || !v.startsWith("p:")) return null; const id = v.slice(2); A.play("click"); on = on.includes(id) ? on.filter((x) => x !== id) : on.length < 3 ? [...on, id] : [...on.slice(1), id];
    }
  };
  const side = (l, s, t) => `<div class="side3 ${s}">${l.map((id) => { const f = GL.F(id); return f ? `<div class="tf ${GL.isMine(id) ? "me" : ""}">${GL.Portrait.img(id)}<b>${esc(nm(f))}</b>${t && t.hp[id] !== undefined ? ui.meter(t.hp[id], t.hp[id] < 0.5 ? "" : "gold") : ""}</div>` : ""; }).join("")}</div>`;
  const fight = async (t) => {
    const C = GL.CITIES[t.c], f = t.foes[t.r], me = t.men.includes("me"), title = t.grudge ? "Three against three" : C3.ROUND[t.r], sub = "Against the " + GL.houseDef(f.h).name; ui.setScene("gate", [], { zoom: 1 }); A.play("horn");
    const v = await ui.modal(`<small class="over">${C.name}, ${t.grudge ? "an old quarrel" : "the Cup of Three"}</small><h2>${title}</h2><p class="big">${esc(sub)}.${!t.grudge && t.r ? " Your people have had a drink of water and half an hour." : ""}</p><div class="six">${side(t.men, "", t)}<span>against</span>${side(f.l, "")}</div><div class="row end"><button class="btn" data-m="hear">Hear how it ends</button>${me ? `<button class="btn" data-m="see">Let them fight alone, and watch</button><button class="btn gold" data-m="hand">Lead them</button>` : `<button class="btn gold" data-m="see">Watch</button>`}</div>`, { close: false, cls: "wide" });
    if (v === "hear") return C3.quick(t); ui.busy = 1; const cfg = C3.config(t, v === "hand" ? "human" : "ai"); if (v === "hand") cfg.dmgScale = GL.DIFF[G_().diff].dmg; let r; F.clear();
    try { await ui.curtain(`<b>${title}</b><small>${esc(sub)}</small>`, () => { document.body.classList.add("fighting"); }, 260); r = await GL.Fight.run(cfg, { title, sub, style: C.arena, city: t.c, tier: C.tier, grand: !t.grudge && t.r === 2 }); await ui.curtain("", () => { document.body.classList.remove("fighting"); ui.$("#fhud").innerHTML = ""; }, 60); } finally { ui.busy = 0; }
    return C3.after(t, r.g);
  };
  act.trio = async () => {
    const g = V.grudge(), on = await pick(g); if (!on) return; const e = g ? V.grudgeStart(on) : C3.enter(on); if (e.no) return ui.no(e.no); const t = e.t; ui.panel = null; ui.$("#panel").className = "";
    if (g) await fight(t); else while (!t.over) { const won = await fight(t); if (!t.over) { A.play("win"); if (!(await ui.ask(C3.ROUND[t.r - 1] + " is yours", "The next three are already on the sand. You can also take the money for the rounds you have won, and go home in one piece.", "On to " + C3.ROUND[t.r].toLowerCase(), "Take the money"))) break; } else if (!won) break; }
    const r = g ? V.grudgeEnd(t) : C3.end(t), good = g ? r.won : r.n > 2; A.mood("calm"); A.play(good ? "win" : r.n ? "cup" : "wood"); await ui.say(g ? (good ? "Yours" : "Theirs") : ["Home early", "One round", "So close", "The Cup of Three"][r.n], r.text, r.out, { cls: "small" }); F.home(); if (GL.slot) GL.Save.write();
  };
  act.dawn = async () => { const f = V.dawn(); if (!f || G_().ap < 1) return; G_().ap--; f.inj = []; f.cond = 100; ui.busy = 1; let w; try { w = await F.lesson({ name: "Before anybody is up", touch: 7 }, f); } finally { ui.busy = 0; } const r = V.dawnEnd(w); A.mood("calm"); A.play("wood"); await ui.say(w ? "You win" : f.name + " wins", r.t, r.out, { cls: "small", img: GL.Portrait.img(f.id, "ev") }); F.home(); if (GL.slot) GL.Save.write(); };
})(globalThis.GL);
