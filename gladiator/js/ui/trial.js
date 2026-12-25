/* Gladiator · ui/trial.js: an afternoon in somebody else's armor. Any class can be tried before it is chosen: a lesson with every one of its blows, a practice bout, or two masters to watch.
   Everything happens in a copy of your life (GL.G is put aside and a copy steps in), so nothing done here can cost, teach or change anything. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, act = GL.act, A = GL.Audio, T = (GL.Trial = { on: 0 }); let keep = null;

  /* ================= the copy ================= */
  T.enter = (o = {}) => {
    if (T.on) return; keep = { G: GL.G, rs: GL.rng.get(), slot: GL.slot, busy: ui.busy }; T.on = 1; ui.busy = 1; GL.Save.hold = 1;
    if (GL.G) { const s = JSON.stringify(GL.G); GL.G = JSON.parse(s); } else GL.newGame({ seed: 77, cls: "murmillo", origin: o.origin || "dacia", f: o.f || 0, name: o.name || "You" }); GL.rng.set((Date.now() ^ 0x5bd1e995) >>> 0);
  };
  T.leave = () => { if (!T.on) return; GL.G = keep.G; GL.rng.set(keep.rs); GL.slot = keep.slot; ui.busy = keep.busy; GL.Save.hold = 0; T.on = 0; keep = null; };

  /* ================= who is there ================= */
  T.level = () => (keep && keep.G && keep.G.me && !keep.G.pro ? U.clamp(keep.G.me.lvl, 6, 20) : 6);
  /* you, as you would be if you had learned this instead: the usual strengths of the class, and its ordinary arms */
  T.fighter = (k, base = {}, w, L = T.level()) => {
    const f = GL.makeFighter({ cls: k, lvl: 1, origin: base.origin, f: base.f || 0, traits: [], w: 0, l: 0 }), N = GL.LEAN[k], sum = N.reduce((a, b) => a + b, 0), O = GL.ORIGINS[f.origin].mods; f.lvl = L; f.age = base.age || 24;
    GL.ATTR_IDS.forEach((q, i) => { f.attr[q] = Math.min(90, Math.round(12 + (O[q] || 0) + (6 * (L - 1) * N[i]) / sum)); }); f.id = "trial"; f.trial = 1; f.name = base.name || "You"; f.ep = ""; f.tag = GL.CLASSES[k].name + ", on trial"; f.look = { ...f.look, ...(base.look || {}) }; f.wear = base.wear && base.wear.cloth ? { cloth: base.wear.cloth } : {}; if (base.scars) f.scars = base.scars;
    f.gear = GL.fullKit(k, 1); if (w && GL.CLASSES[k].weapons.includes(w)) f.gear.weapon = { ...f.gear.weapon, base: w }; return f;
  };
  const NAME = ["Bato", "Hylas", "Mico", "Pruso"];
  /* somebody from the yard holds the other sword, if there is somebody */
  T.partner = (k, want, L = T.level()) => {
    const m = keep && keep.G && keep.G.me && !keep.G.pro ? GL.Deeds.mates().filter((f) => f && f.inj.length < 2) : [], who = m.find((f) => f.cls === want), f = T.fighter(want, who ? { origin: who.origin, f: who.f, look: who.look, age: who.age, name: who.name } : { origin: "gaul" }, null, L); f.id = "trialfoe"; f.look = { ...f.look, cloth: "#5a4a34" }; if (!who) f.name = NAME[GL.CLASS_IDS.indexOf(k) % 4]; f.tag = "Practice partner"; return f;
  };
  const FOE = { murmillo: "thraex", hoplomachus: "thraex", scissor: "thraex", provocator: "thraex" };
  /* two people who can really do it: open to anybody who has not begun yet, and later once you have met one */
  T.met = (k) => { const G = keep && T.on ? keep.G : GL.G; if (!G || !G.me || G.pro) return 1; return (G.met && G.met[k]) || G.me.cls === k || (G.me.mastery && G.me.mastery[k]) || (G.guest && G.guest.k === k) || GL.Deeds.mates().some((f) => f && f.cls === k) ? 1 : 0; };

  /* ================= the lesson ================= */
  const BASH = { net: ["<b>U</b> throws the net. Throw it from two steps away", "Tap <b>Net</b> from two steps away"], noose: ["<b>U</b> throws the noose. When it holds, press it again and pull", "Tap <b>Noose</b>. When it holds, tap again and pull"], javelin: ["<b>U</b> throws a javelin. Step back first", "Tap <b>Javelin</b>. Step back first"], snag: ["They keep the shield up. <b>U</b> hooks it down", "They keep the shield up. The button above Heavy hooks it down"] };
  const TAME = { murmillo: 2, scissor: 2, hoplomachus: 4, essedarius: 3, thraex: 3, sagittarius: 4, retiarius: 4 };
  T.steps = (k) => {
    const C = GL.CLASSES[k], F1 = GL.FIRST[k], P = GL.TECHS[k], own = BASH[C.bash] || (C.bow ? ["They stand right in front of you. <b>U</b> pushes them off", "They stand right in front of you. The button above Heavy pushes them off"] : ["They keep the shield up. <b>U</b> breaks through it", "They keep the shield up. The button above Heavy breaks through it"]);
    const n = (h, m, q) => (h.stats[q] || 0) - (m[q] || 0);
    return [
      { t: F1 ? [F1[0], F1[1] || F1[0]] : ["Walk with <b>WASD</b> or the arrows", "Slide the stick to walk"], tame: 1, min: 3.2, max: 9, ok: (h, f, m) => h.walk - m.walk > 60 || Math.abs(h.x - m.x) > 60 },
      { t: ["<b>J</b> is the ordinary blow. Press it again and again: they chain", "Tap <b>Strike</b> again and again: the blows chain"], press: ["light"], tame: 1, max: 16, ok: (h, f, m) => n(h, m, "thrown") >= 4 },
      { t: ["<b>K</b> is the heavy one. Slow, and worth it", "<b>Heavy</b> is slow, and worth it"], press: ["heavy"], tame: 1, max: 14, ok: (h) => h.kindMove === "heavy" },
      { t: ["Hold <b>L</b> while they swing. Raise it late and you parry", "Hold <b>Guard</b> while they swing. Raise it late and you parry"], press: ["block"], tame: 2, max: 18, ok: (h, f, m) => n(h, m, "block") + n(h, m, "parry") >= 2 },
      { t: ["<b>Space</b> steps out of the way. Hold a direction to choose where", "Tap <b>Dodge</b>. Push the stick to choose where"], press: ["dodge"], tame: 2, max: 14, ok: (h) => h.state === "dodge" },
      { t: own, press: ["bash"], tame: C.bash === "net" || C.bash === "noose" || C.bash === "javelin" || C.bow ? 1 : 3, max: 18, ok: (h, f, m, t) => t > 1.6 && /^(bash|net|noose|yank|jav|javelin)$/.test(h.kindMove || "") && h.state !== "attack" },
      { t: ["<b>" + P.name + ".</b> " + P.tip[0], "<b>" + P.name + ".</b> " + P.tip[1]], press: ["feat"], feat: 1, tame: TAME[k] || 1, min: 1.5, max: 34, ok: (h, f, m) => n(h, m, "fine") >= 1 && h.state !== "attack" },
      { t: ["The gold bar is full. <b>I</b> is your special: <b>" + C.special.name + "</b>", "The gold button is ready. That is your special: <b>" + C.special.name + "</b>"], press: ["special"], sp: 1, tame: 1, min: 1.2, max: 20, ok: (h, f, m, t) => n(h, m, "specials") >= 1 && (h.state !== "attack" || t > 3.5) },
    ];
  };
  /* the yard is kind: breath, Furor and arrows come back, and nobody falls */
  const tend = (all) => (g, h, dt, i, L) => {
    const s = L && L[i], f = g.list[1]; if (!h) return; if (all || (s && s.sp)) h.furor = Math.min(100, h.furor + dt * (s && s.sp ? 90 : 16)); if (s && s.feat) { h.featCd = Math.max(0, h.featCd - dt * 2.4); h.stam = Math.min(h.st.maxSt, h.stam + dt * 8); } else if (all) h.featCd = Math.max(0, h.featCd - dt * 0.6);
    h.hp = Math.min(h.st.maxHp, h.hp + h.st.maxHp * 0.03 * dt); f.hp = Math.min(f.st.maxHp, f.hp + f.st.maxHp * 0.035 * dt); h.bleedT = Math.min(h.bleedT || 0, 1); if (h.st.bow && h.ammo < 3) h.ammo = 8; if (GL.CLASSES[h.st.cls].bash === "javelin" && h.jav < 1) h.jav = 2; if (h.mount) h.mount.hp = Math.max(h.mount.hp, h.mount.max * 0.35);
  };

  /* ================= the pages ================= */
  const pl = (k) => { const c = GL.CLASSES[k]; return `<canvas class="trf" width="300" height="330" data-sth="${k}"></canvas><div><small class="over">On trial</small><h2>${c.name}</h2>`; };
  const paint = (base) => { for (const cv of document.querySelectorAll(".modal canvas[data-sth]")) GL.Schools.paint(cv, cv.dataset.sth, base); };
  const page = (html, base, o) => { const p = ui.modal(html, { cls: "wide trial", mat: "papyrus", ...o }); paint(base); return p; };
  const row = (v, ic, t, d, o = {}) => `<button class="tro ${o.cls || ""}" data-m="${o.no ? "" : v}" ${o.no ? "disabled" : ""}>${GL.icon(ic)}<b>${t}</b><small>${o.no || d}</small></button>`, home = () => (keep.G ? "Return to career" : "Back to choosing");
  const brief = (k, base) => {
    const C = GL.CLASSES[k], L = GL.LORE[k], P = GL.TECHS[k];
    return page(`<div class="trh">${pl(k)}<p class="big">${L.how}</p><p><b>${GL.HARD[L.hard]}.</b> ${GL.Body.WAY[k].tip}</p></div></div>
      <div class="trs">${row("lesson", "spear", "Practice", "Every blow, one after the other, then as long as you like", { cls: "gold" })}${row("bout", "sword", "A practice bout", "Wooden swords, against somebody who means it")}${row("demo", "people", "Watch two masters", "See it done properly", { no: T.met(k) ? "" : "Once you have met one, on the sand or in a yard" })}</div>
      <ul class="spm"><li class="good">${C.plus}</li><li class="neg">${C.minus}</li></ul>
      <div class="abl"><p>${GL.icon("star")}<b>${C.special.name}.</b> ${C.special.desc}</p><p>${GL.icon(P.ic)}<b>${P.name}.</b> ${P.how}</p></div>
      <p class="trn">Nothing here counts. Your class, your things, your money and your record stay as they are.</p>
      <div class="row end"><button class="btn" data-m="other">Try another class</button><button class="btn" data-m="home">${home()}</button></div>`, base);
  };
  const other = (k, base) => page(`<h2>Whose arms next?</h2><div class="trg">${GL.CLASS_IDS.map((x) => `<button data-m="k:${x}" class="${x === k ? "on" : ""}"><canvas width="160" height="176" data-sth="${x}"></canvas><b>${GL.CLASSES[x].name}</b><small>${GL.HARD[GL.LORE[x].hard]}</small></button>`).join("")}</div><div class="row end"><button class="btn" data-m="home">${home()}</button></div>`, base);
  const SAID = { lesson: ["The partner puts the sword down and rubs an elbow.", "Somebody hands you your own things back."], won: ["Your partner sits in the sand and laughs. “Again?”", "Three people at the fence clap. One of them is eating."], lost: ["The sand is warm, at least. “Again?” asks your partner.", "“Nobody saw,” says your partner. Everybody saw."], demo: ["They bow to each other, and go to look for shade.", "It looked easy. That is what makes them masters."] };
  const after = (k, how, r, base) => {
    const s = r.g.list[0].stats, a = SAID[how === "bout" ? (r.out.win ? "won" : "lost") : how], did = how === "demo" ? "" : `<p class="trn">${[[s.landed ?? s.hits, "blow landed", "blows landed"], [s.block, "blocked"], [s.parry, "parried"], [s.dodge, "dodged"], [s.fine, "time " + GL.TECHS[k].name + " worked", "times " + GL.TECHS[k].name + " worked"], [s.specials, "special", "specials"]].filter((x) => x[0] > 0).map((x) => Math.round(x[0]) + " " + (x[0] > 1 && x[2] ? x[2] : x[1])).join(", ")}</p>`;
    return page(`<div class="trh">${pl(k)}<p class="big">${how === "bout" ? (r.out.win ? "You win. " : "You lose. ") : ""}${a[Math.floor(Math.random() * a.length)]}</p>${did}</div></div>
      <div class="trs">${row("again", "sword", how === "demo" ? "Watch it again" : "Try again", "The same once more", { cls: "gold" })}${row("menu", "scroll", "Something else with this class", how === "bout" ? "Practice, or watch" : "A bout, practice, or watch")}${row("other", "people", "Try another class", "Twelve more are hanging on the wall")}</div>
      <div class="row end"><button class="btn gold" data-m="home">${home()}</button></div>`, base, { close: false });
  };

  /* ================= on the sand ================= */
  const play = async (k, how, base, w) => {
    const C = GL.CLASSES[k], seed = Math.floor(Math.random() * 1e6), me = T.fighter(k, base, w); let cfg, meta;
    if (how === "demo") { const L = 14, b = C.good[seed % C.good.length], x = T.fighter(k, base, w, L), y = T.partner(k, b, L); x.gear = GL.fullKit(k, 2, 1); y.gear = GL.fullKit(b, 2, 1); x.name = "The master"; x.tag = C.name; y.name = "A guest"; y.tag = GL.CLASSES[b].name; cfg = { fighters: [{ f: x, team: 0, edge: 0.15 }, { f: y, team: 1 }], blunt: 1, show: 1, limit: 90, seed }; meta = { title: C.name, sub: "Two masters, and no hurry", style: "yard", tier: 1, seat: 2 }; }
    else { const f = T.partner(k, how === "lesson" ? FOE[k] || "murmillo" : ["murmillo", "thraex", "secutor", "provocator", "hoplomachus"][seed % 5]); cfg = { fighters: [{ f: me, team: 0, ctrl: "human" }, { f, team: 1, edge: how === "lesson" ? -0.45 : -0.12 }], blunt: 1, soft: how === "lesson" ? 1 : 0, limit: how === "lesson" ? 1200 : 150, seed }; meta = { title: C.name, sub: how === "lesson" ? "Nothing here counts" : "A practice bout", style: "yard", tier: 1, stop: how === "lesson" ? "Done" : "", quit: "Stop here" }; if (how === "lesson") { meta.steps = T.steps(k); meta.last = ["Now as you like", "Press Done when you have had enough"]; meta.tend = tend(1); } }
    await ui.curtain(`<b>${C.name}</b><small>${meta.sub}</small>`, () => { document.body.classList.add("fighting"); }, 300); let r; try { r = await GL.Fight.run(cfg, meta); } finally { await ui.curtain("", () => { document.body.classList.remove("fighting"); ui.$("#fhud").innerHTML = ""; }, 60); A.mood(keep.G ? "calm" : "title"); } return r;
  };
  T.open = async (k, o = {}) => {
    if (T.on || ui.topModal() || GL.Fight.active()) return; const base = o.base || {}; let w = o.w, how = ""; A.play("click"); T.enter(base);
    try { for (;;) { let v = how ? how : await brief(k, base); if (v === "other") { v = await other(k, base); if (v.startsWith("k:")) { k = v.slice(2); w = null; how = ""; A.play("clang"); continue; } break; } if (!/lesson|bout|demo/.test(v)) break; const r = await play(k, v, base, w), n = await after(k, v, r, base); how = n === "again" ? v : n === "other" ? "other" : ""; if (n !== "again" && n !== "other" && n !== "menu") break; } } finally { T.leave(); }
    if (keep === null && o.back) o.back();
  };
  /* from any page that shows a class */
  act.trycls = (k) => { const M = GL.G && GL.G.me, c = GL.Schools.now(), b = (c && c.k === k && c.base) || (M ? T.body(M) : {}); return T.open(k, { base: b, w: c && c.k === k ? c.w : null, back: () => { if (GL.G && ui.mode === "game") GL.Flow.refresh(); } }); };
  T.body = (M) => ({ origin: M.origin, f: M.f, look: M.look, wear: M.wear, age: M.age, scars: M.scars, name: M.name });
})(globalThis.GL);
