/* Gladiator · ui/duel.js: the way into the wild duel, from the front gate and from the practice yard. It borrows the copy of your life that trial.js makes,
   so nothing here can cost, teach or change anything. The only thing kept is how many you have beaten in a row. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, act = GL.act, T = GL.Trial, Q = GL.Brawl, D = (GL.Duel = {});
  /* you at your best against a line of people who get better: the numbers on your own sheet hardly matter here, your hands do */
  D.cfg = (base) => { const M = GL.G && GL.G.me, own = base.cls || (M && M.cls), k = Q.CLASSES.includes(own) ? own : "murmillo", who = ["Bato", "Hylas", "Mico", "Pruso", "Ajax", "Lynx", "Draco", "Rufus", "Castor", "Turbo"], foe = (n) => { const f = T.partner(k, Q.kind(n), 10); f.name = who[n % 10]; return f; }, me = T.fighter(k, base, null, 10), f = foe(0); f.tough = Q.tough(0); return { fighters: [{ f: me, team: 0, ctrl: "human" }, { f, team: 1 }], brawl: 1, foe, intro: 0.5, limit: 1e9, seed: 1 + Math.floor(Math.random() * 1e6) }; };
  D.open = async () => {
    if (T.on || ui.topModal() || GL.Fight.active() || GL.BrawlView.active()) return; const M = GL.G && GL.G.me, base = M ? { ...T.body(M), cls: M.cls } : {}, back = !!M; GL.Audio.play("click"); T.enter(base);
    try { await ui.curtain("<b>Wild duel</b><small>Beat as many as you can</small>", () => { document.body.classList.add("fighting"); }, 250); await GL.BrawlView.play(() => { const g = D.cfg(base); return g; }); } finally { await ui.curtain("", () => { document.body.classList.remove("fighting"); ui.$("#fhud").innerHTML = ""; }, 60); T.leave(); GL.Audio.mood(back ? "calm" : "title"); }
    if (back && ui.mode === "game") GL.Flow.refresh();
  };
  act.aimduel = () => D.open(); void U;
})(globalThis.GL);
