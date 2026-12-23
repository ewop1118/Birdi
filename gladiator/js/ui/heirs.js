/* Gladiator · ui/heirs.js: handing over the sword. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, act = GL.act, F = GL.Flow, H = GL.Heir, A = GL.Audio, esc = U.esc, G_ = () => GL.G;
  const yard = GL.SeasonUI.yard; GL.SeasonUI.yard = () => { const l = yard(); return H.open() ? [...l, { t: "Hand over the sword", d: H.no() || "Choose who comes after you, and go on as them", ic: "twin", run: () => act.heir() }] : l; };
  act.heir = async () => {
    if (!H.open()) return ui.no(H.no()); const l = H.list(), G = G_(); let who = (l.find((f) => !H.can(f)) || {}).id || "", gift = "";
    for (;;) {
      const no = H.no(), v = await ui.modal(`<h2>The name after yours</h2><p>Your own story has been told. You may put your sword into somebody else's hand, and go on as them. The schools, the money and the arenas stay. You will be at the fence.</p>${G.heirs ? `<p class="want">${GL.icon("laurel")}<span>Before you: ${G.heirs.map((h) => esc(h.name)).join(", ")}</span></p>` : ""}
        <h3>Who?</h3><div class="t3">${l.map((f) => { const c = H.can(f); return `<button data-m="p:${f.id}" class="${who === f.id ? "on" : ""}" aria-pressed="${who === f.id}" ${c ? "disabled" : ""}>${GL.Portrait.img(f.id)}<b>${esc(f.name)}</b><small>${c ? esc(c) : `Level ${f.lvl}, ${GL.CLASSES[f.cls].name}`}</small></button>`; }).join("") || "<p>There is nobody here yet.</p>"}</div>
        <h3>What do you leave them?</h3><div class="gft">${Object.keys(H.GIFTS).map((k) => { const x = H.GIFTS[k]; return `<button data-m="g:${k}" class="${gift === k ? "on" : ""}" aria-pressed="${gift === k}">${GL.icon(x.ic)}<b>${x.n}</b><small>${x.d}</small></button>`; }).join("")}</div>${no ? `<p class="want">${GL.icon("eye")}<span>${esc(no)}</span></p>` : ""}<div class="row end"><button class="btn" data-m="">Not yet</button><button class="btn gold" data-m="go" ${no || !who || !gift ? "disabled" : ""}>Hand it over</button></div>`, { cls: "wide" });
      if (!v) return; if (v[1] === ":") { A.play("click"); if (v[0] === "p") who = v.slice(2); else gift = v.slice(2); continue; }
      const f = GL.F(who); if (!f || !(await ui.ask("Hand your sword to " + f.name + "?", "From now on you are " + esc(GL.fname(f)) + ". " + esc(G.me.name) + " stays as a trainer. This cannot be undone.", "Hand it over", "Not yet"))) continue;
      const old = GL.Portrait.img("me", "ev"), r = H.pass(who, gift); if (r.no) return ui.no(r.no); ui.panel = null; ui.$("#panel").className = ""; A.mood("triumph"); A.play("horn"); await ui.say("The name after yours", r.t, r.out, { cls: "small", img: old + GL.Portrait.img("me", "ev") }); A.mood("calm"); F.home(); if (GL.slot) GL.Save.write(); return;
    }
  };
})(globalThis.GL);
