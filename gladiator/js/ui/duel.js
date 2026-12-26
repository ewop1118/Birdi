/* Gladiator · ui/duel.js: the way into the aimed duel, from the front gate and from the practice yard. It borrows the copy of your life that trial.js makes,
   so nothing here can cost, teach or change anything. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, act = GL.act, A = GL.Audio, T = GL.Trial, D = (GL.Duel = {}), Q = GL.Aim, FOES = ["thraex", "secutor", "essedarius"];
  const n = (h, m, k) => (h.aimed[k] || 0) - ((m.am || {})[k] || 0);
  /* what has been done since this step was shown */
  const since = (f) => (h, o, m, t) => { if (!m.am) m.am = { ...h.aimed, all: h.aimed.all.slice() }; return f(h, o, m, t); }, thrown = (h, m, i) => h.aimed.all[i] - m.am.all[i];
  D.steps = () => [
    { t: ["Walk with <b>A</b> and <b>D</b>", "Slide the stick to walk"], tame: 1, min: 1.6, max: 9, ok: (h, f, m) => Math.abs(h.x - m.x) > 50 },
    { t: ["Pull sideways on the sand with the mouse and let go. Or hold <b>J</b>, then let go", "Pull your thumb sideways across the sand, and let go"], tame: 1, max: 22, ok: since((h, f, m) => thrown(h, m, 1) >= 2) },
    { t: ["Pull further and hold it. A full swing lands much harder, and tires you more", "Pull further and hold it. A full swing lands much harder, and tires you more"], tame: 1, max: 22, ok: since((h, f, m) => n(h, m, "full") >= 1) },
    { t: ["The shield is in the middle. Pull <b>up</b> for the head (or hold <b>W</b>)", "The shield is in the middle. Pull <b>up</b> for the head"], tame: 3, max: 22, ok: since((h, f, m) => thrown(h, m, 0) >= 1) },
    { t: ["Pull <b>down</b> for the legs (or hold <b>S</b>)", "Pull <b>down</b> for the legs"], tame: 3, max: 22, ok: since((h, f, m) => thrown(h, m, 2) >= 1) },
    { t: ["The arrow shows where they will strike. Hold <b>L</b>, with <b>W</b> for high and <b>S</b> for low", "The arrow shows where they will strike. Hold <b>Guard</b> and slide up or down to meet it"], press: ["aimguard"], tame: 2, max: 34, ok: since((h, f, m) => n(h, m, "saved") >= 3) },
    { t: ["Close to a raised shield, <b>U</b> kicks it open", "Close to a raised shield, tap <b>Kick</b> to open it"], press: ["bash"], tame: 3, max: 24, ok: since((h, f, m) => n(h, m, "opened") >= 1) },
    { t: ["Now lie. Pull <b>up</b>, and change to <b>down</b> before you let go", "Now lie. Pull <b>up</b>, slide <b>down</b>, and only then let go"], tame: 3, max: 26, ok: since((h, f, m) => n(h, m, "past") >= 1) },
  ];
  const row = (v, ic, t, d, gold) => `<button class="tro ${gold ? "gold" : ""}" data-m="${v}">${GL.icon(ic)}<b>${t}</b><small>${d}</small></button>`;
  const taught = () => !!GL.set.aimed;
  const menu = (last) => ui.modal(`<small class="over">Something new in the yard</small><h2>The aimed duel</h2>${last || ""}<p class="big">You choose where every blow goes, and where the shield waits. Break the armor off, then strike what was under it.</p>
    <div class="trs aduel">${row("learn", "scroll", "Learn it", "Eight short lessons", !taught())}${Q.FOES.map((f, i) => row(f.id, ["sword", "helmet", "laurel"][i], f.name, f.d, taught() && !i)).join("")}</div>
    <p class="trn">Nothing here counts. Your things, your money and your record stay as they are.</p><div class="row end"><button class="btn" data-m="">Leave</button></div>`, { cls: "wide trial", mat: "papyrus" });
  const PART = { head: "helmet", torso: "breastplate", arm: "arm guard", legs: "greaves" };
  /* what to try next time: read from the bout, one thing only */
  D.advice = (g) => {
    const h = g.list[0], o = g.list[1], a = h.aimed, sum = a.all[0] + a.all[1] + a.all[2], top = Math.max(...a.all), i = a.all.indexOf(top);
    if (sum > 6 && top / sum > 0.6) return `${Math.round((top / sum) * 100)} in 100 of your blows went ${["high", "to the middle", "low"][i]}. A good opponent starts to wait for that.`;
    if (h.stats.thrown > 6 && h.stats.hits / h.stats.thrown < 0.4) return "More than half of your blows met a shield or nothing at all. Wait for the shield to move, or kick it open."; if (a.saved < 3) return "You hardly met a blow with the shield. Watch the arrow in front of them, and guard that line."; if (!a.full) return "You never let a full swing go. After a parry or a kick there is time for one.";
    const bare = Object.keys(PART).find((z) => o.plates0[z] && o.plates[z] <= 0); return bare ? `You broke the ${PART[bare]}. Keep going for that spot once it is open.` : "Two blows to the same place take the armor off it. After that, everything hurts more.";
  };
  const after = (g, win, learned) => { const h = g.list[0], a = h.aimed; return learned ? `<p class="big">That is all of it. Now try it on somebody who hits back.</p>` : `<p class="big"><b>${win ? "You win." : "You lose."}</b> ${D.advice(g)}</p><p class="trn">${[[h.stats.hits, h.stats.hits > 1 ? "blows landed" : "blow landed"], [a.saved, a.saved > 1 ? "blows stopped" : "blow stopped"], [h.stats.parry, "parried"], [a.strip, a.strip > 1 ? "pieces of armor broken" : "piece of armor broken"], [a.past, "fooled"]].filter((x) => x[0]).map((x) => x[0] + " " + x[1]).join(", ")}</p>`; };
  const play = async (id, base) => {
    const learn = id === "learn", foe = Q.FOES.find((f) => f.id === id) || Q.FOES[0], M = GL.G && GL.G.me, own = base.cls || (M && M.cls), k = Q.CLASSES.includes(own) ? own : "murmillo", L = T.level(), seed = Math.floor(Math.random() * 1e6), me = T.fighter(k, base, null, L), f = T.partner("murmillo", learn ? "murmillo" : FOES[seed % 3], L); f.tag = learn ? "Practice partner" : foe.name; me.tag = GL.CLASSES[k].name;
    const cfg = { fighters: [{ f: me, team: 0, ctrl: "human" }, { f, team: 1 }], aim: { skill: foe.skill }, soft: learn ? 1 : 0, limit: learn ? 1200 : 180, seed }, meta = { title: "The aimed duel", sub: learn ? "One thing at a time" : foe.name, style: "yard", tier: 1, quit: "Stop here", stop: learn ? "Done" : "" }; if (learn) { meta.steps = D.steps(); meta.last = ["That is all of it", "Go on as you like, or press Done"]; }
    let r; await ui.curtain(`<b>The aimed duel</b><small>${meta.sub}</small>`, () => { document.body.classList.add("fighting"); }, 300); try { r = await GL.Fight.run(cfg, meta); } finally { await ui.curtain("", () => { document.body.classList.remove("fighting"); ui.$("#fhud").innerHTML = ""; }, 60); } if (learn) { GL.set.aimed = 1; GL.saveSet(); } return after(r.g, r.g.winner === 0, learn);
  };
  D.open = async () => {
    if (T.on || ui.topModal() || GL.Fight.active()) return; const M = GL.G && GL.G.me, base = M ? { ...T.body(M), cls: M.cls } : {}, back = !!M; A.play("click"); T.enter(base);
    try { let last = ""; for (;;) { const v = await menu(last); if (!v) break; last = await play(v, base); A.mood(back ? "calm" : "title"); } } finally { T.leave(); } if (back && ui.mode === "game") GL.Flow.refresh();
  };
  act.aimduel = () => D.open(); void U;
})(globalThis.GL);
