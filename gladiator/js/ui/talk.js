/* Gladiator · ui/talk.js: plays story scenes, random events and conversations. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, $ = ui.$, T = (GL.Talk = {});
  const who = (id) => { if (T.local && T.local[id]) { const q = T.local[id]; return { n: q.n, r: q.r, l: q.look }; } if (id === "herald") return { n: "The herald", r: "", np: 1 }; if (id === "me") return { n: GL.G ? GL.G.me.name : "", l: null }; const N = GL.NPCS[id]; if (N) return { n: N.short, r: N.role, l: N.look }; const f = GL.G.fighters[id] || GL.FAMOUS.find((x) => x.id === id); return { n: f ? f.name : id, r: f ? GL.CLASSES[f.cls].name : "", l: null }; };
  const box = () => $("#talk");
  /* people of a story that is not part of the game proper bring their own faces */
  const face = (id, w, feel) => (w.l && T.local && T.local[id] ? GL.Portrait.img(id, "big", { ...w.l, feel }) : GL.Portrait.felt(id, feel, "big"));
  let off = null; T.cut = () => { if (off) off(); off = null; };
  /* one line of speech; resolves when the reader moves on */
  function line(id, text, skip) {
    const feel = id ? GL.Feel.tone(text) : "";
    return new Promise((res) => {
      const w = id ? who(id) : null, e = box(); e.className = "on" + (id ? "" : " nar"); e.innerHTML = `${w && !w.np ? `<div class="tp">${face(id, w, feel)}</div>` : ""}<div class="tb">${w ? `<div class="tn">${U.esc(w.n)}${w.r ? `<small>${U.esc(w.r)}</small>` : ""}</div>` : ""}<p aria-live="polite"></p><div class="tf"><button class="lnk" data-t="ff">Skip ahead</button><button class="btn sm" data-t="n">Continue</button></div></div>`;
      const p = e.querySelector("p"); let i = 0, iv; ui.view.talk = id ? 1 : 0; const done = () => { ui.view.talk = 0; clearInterval(iv); p.textContent = text; i = text.length; };
      if (skip.v) { done(); } else iv = setInterval(() => { i += 2; p.textContent = text.slice(0, i); if (i >= text.length) done(); }, 18);
      let over = 0; const stop = () => { over = 1; off = null; removeEventListener("keydown", kd, true); e.onclick = null; clearInterval(iv); }, end = (ff) => { if (over) return; stop(); if (ff) skip.v = 1; res(); }, next = () => (i < text.length ? done() : end());
      const kd = (ev) => { if (ui.topModal()) return; if ([" ", "Enter", "ArrowRight"].includes(ev.key)) { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) next(); } }; addEventListener("keydown", kd, true); off = stop;
      e.onclick = (ev) => { GL.Audio.start(); const t = ev.target.closest("[data-t]"); if (t && t.dataset.t === "ff") return end(1); next(); }; if (skip.v) setTimeout(end, 0);
    });
  }
  function choose(list, head) {
    return new Promise((res) => {
      const G = GL.G, e = box(), ok = list.map((c, i) => ({ c, i })).filter(({ c }) => !c.if || c.if(G, GL.Events.ctx && GL.Events.ctx.f)); e.className = "on ch"; e.innerHTML = `<div class="tb">${head || ""}<div class="chs">${ok.map(({ c, i }, n) => { const no = c.need && ((c.need.money || 0) > G.money || (c.need.inf || 0) > G.inf); return `<button data-i="${i}" ${no ? "disabled" : ""}><b>${n + 1}</b><span>${U.esc(T.fill(c.t))}</span></button>`; }).join("")}</div></div>`;
      const stop = () => { off = null; removeEventListener("keydown", kd, true); e.onclick = null; }, pick = (i) => { stop(); GL.Audio.play("click"); res(i); }; const kd = (ev) => { const b = e.querySelectorAll(".chs button")[+ev.key - 1]; if (b && !b.disabled) { ev.stopPropagation(); pick(+b.dataset.i); } }; addEventListener("keydown", kd, true); off = stop; e.onclick = (ev) => { const b = ev.target.closest("[data-i]"); if (b && !b.disabled) pick(+b.dataset.i); };
    });
  }
  T.line = (id, t, skip) => line(id, t, skip || { v: 0 }); T.choose = choose;
  T.home = "dacia";
  T.fill = (t) => (GL.G ? GL.Story.text(t) : t.replace(/\{home\}/g, GL.HOMES[T.home]).replace(/\{name\}/g, "You"));
  const outToast = (o) => { if (o.length) GL.toast(o.join(", "), "good"); };
  const hide = () => { box().className = ""; box().innerHTML = ""; };
  /* who stands where: you on the left, the others on the right, the newest nearest. The camera leans towards whoever speaks. */
  let cast = [];
  const HANDS = { maro: "vine", corvus: "tablet", philaenis: "scroll", lucia: "cup", tubal: "", cotta: "scroll", martial: "cup", zosime: "tablet", laetus: "tablet", varro: "cross", priestess: "", sura: "cross", aurelia: "" };
  /* the others listen, and it shows */
  const REACT = { angry: "worry", shout: "worry", laugh: "glad", glad: "glad", sad: "sad", pain: "worry", shock: "worry" };
  const stage = (id, text = "") => {
    const V = ui.view, G = GL.G; if (!id) { cast.forEach((p) => { p.on = 0; }); V.close = 1; V.look = 640; V.talk = 0; V.dirty = 1; return; }
    let p = cast.find((q) => q.id === id); if (!p) { const N = GL.NPCS[id], f = id === "me" ? G && G.me : !N && G && GL.F(id); if (!N && !f) return stage(null); const mine = id === "me"; if (!mine) cast = cast.filter((q) => q.id === "me" || q.near).map((q) => (q.id === "me" ? q : { ...q, near: 0, x: 1095, y: 632, s: q.s * 0.93 })); p = { id, near: mine ? 0 : 1, x: mine ? 385 : 875, y: mine ? 664 : 658, s: 2.08, face: mine ? 1 : -1, enter: mine ? -1 : 1, lit: 0, ...(N ? { look: N.look, act: HANDS[id] } : { f, st: { bare: !/arena|colosseum|gate|yard/.test(V.id) } }) }; cast.push(p); if (!mine && G && !cast.some((q) => q.id === "me")) cast.push({ id: "me", x: 385, y: 664, s: 2.02, face: 1, enter: -1, lit: 0, f: G.me, st: { bare: 1 } }); }
    const fl = GL.Feel.tone(text); cast.forEach((q) => { q.on = q === p ? 1 : 0; q.feel = q === p ? fl : REACT[fl] || ""; }); V.folk = cast.map((q) => q); V.hero = null; V.close = 1.09; V.look = p.x; V.aim = p.x; V.dirty = 1;
  };
  /* the herald calls the fighters out, each under their own colors */
  T.enter = async (list, bg) => {
    const skip = { v: 0 }, folk = []; ui.talking = 1; document.body.classList.add("talking");
    for (const [n, e] of list.entries()) { const f = e.f, left = e.team0, x = left ? 400 : 880; folk.forEach((p) => { p.on = 0; }); folk.push({ f, x, y: 662, s: 1.95 * (list.length > 2 ? 0.9 : 1), face: left ? 1 : -1, enter: left ? -1 : 1, lit: 0, on: 1, st: { st: "taunt", t: 0 } }); const all = list.slice(0, n + 1), p = folk[folk.length - 1];
      ui.setScene(bg, folk, { zoom: 1, close: 1.06, look: x, aim: x, deco: (c, t) => all.forEach((q, i) => { const u = Math.min(1, (t - folk[i].t0 || 0) / 0.8), e = 1 - (1 - u) * (1 - u); const tall = ui.box()[1] > ui.box()[0], bx = tall ? (q.team0 ? 490 : 790) : q.team0 ? 170 : 1110; GL.Look.banner(c, q.f, bx, (tall ? 70 : 96) - (1 - e) * 330, tall ? 92 : 130, tall ? 170 : 236, t); if (i === n) { const T1 = t - folk[i].t0; p.st = T1 > 0.8 && T1 < 1.9 ? { st: "taunt", t: T1 - 0.8 } : {}; } }) });
      GL.Audio.play("horn"); await wait(skip.v ? 0 : 260); await line("herald", GL.Look.herald(f), skip); if (skip.v) break; }
    hide(); ui.talking = 0; document.body.classList.remove("talking");
  };
  /* story scenes */
  T.play = async (id) => {
    const S = GL.SCENES[id], s = S.s, skip = { v: 0 }; let i = 0, ending = 0; ui.talking = 1; document.body.classList.add("talking"); ui.setScene(S.bg, [], { zoom: 1 }); cast = []; GL.Audio.mood("story"); await wait(420);
    const go = (l) => { const k = s.findIndex((x) => x.at === l); return k < 0 ? s.length : k; };
    while (i < s.length) {
      const x = s[i];
      if (Array.isArray(x)) { stage(x[0], T.fill(x[1])); await line(x[0], T.fill(x[1]), skip); i++; continue; }
      /* lines that depend on the life behind you */
      if (x.say) { for (const [k, l] of x.say(GL.G) || []) { stage(k, T.fill(l)); await line(k, T.fill(l), skip); } i++; continue; }
      if (x.bg) { cast = []; ui.setScene(x.bg, [], { zoom: 1 }); await wait(skip.v ? 60 : 500); i++; continue; }
      if (x.c) { skip.v = 0; const k = await choose(x.c), c = x.c[k]; const o = GL.fx(c.fx); outToast(o); i = c.go ? go(c.go) : i + 1; continue; }
      if (x.fight) { skip.v = 0; hide(); const w = await GL.Flow.lesson(x.fight); i = go(w ? x.win : x.lose); ui.talking = 1; document.body.classList.add("talking"); continue; }
      if (x.race) { skip.v = 0; hide(); const w = await GL.RaceUI.duel(); i = go(w ? x.win : x.lose); ui.talking = 1; document.body.classList.add("talking"); cast = []; ui.setScene(S.bg, [], { zoom: 1 }); GL.Audio.mood("story"); await wait(300); continue; }
      if (x.run) { skip.v = 0; hide(); await GL.AshUI.play(); ui.talking = 1; document.body.classList.add("talking"); ui.setScene(S.bg, [], { zoom: 1 }); i++; continue; }
      if (x.if && x.go) { i = x.if(GL.G) ? go(x.go) : i + 1; continue; }
      if (x.go) { i = go(x.go); continue; }
      if (x.fx) outToast(GL.fx(x.fx).filter((q) => typeof q === "string")); if (x.ending) ending = 1; i++;
    }
    hide(); ui.talking = 0; document.body.classList.remove("talking"); GL.Audio.mood("calm"); if (GL.G) { GL.G.seen[id] = GL.G.day + 1; GL.Quests.check(); GL.Ach.check(); if (GL.slot) GL.Save.write(); } if (ending) await GL.Title.ending();
  };
  const wait = (n) => new Promise((r) => setTimeout(r, n)); T.wait = wait;
  /* random events */
  T.event = async (key) => {
    const c = GL.Events.load(key); if (!c) return; const e = c.e, L = e.who ? GL.Portrait.img(e.who, "ev") : c.f ? GL.Portrait.img(c.f.id, "ev") : `<div class="evi">${GL.icon(c.h ? "gate" : "scroll")}</div>`; const G = GL.G;
    const ok = e.c.map((x, i) => [x, i]).filter(([x]) => !x.if || x.if(G, c.f));
    const v = await ui.modal(`${L}<h2>${U.esc(GL.Events.text(e.title))}</h2><p class="big">${U.esc(GL.Events.text(e.text))}</p><div class="chs">${ok.map(([x, i], n) => `<button data-m="${i}" ${x.need && ((x.need.money || 0) > G.money || (x.need.inf || 0) > G.inf) ? "disabled" : ""}><b>${n + 1}</b><span>${U.esc(GL.Events.text(x.t))}</span></button>`).join("")}</div>`, { close: false, cls: "event" });
    const r = GL.Events.choose(+v); await ui.modal(`${L}<h2>${U.esc(GL.Events.text(e.title))}</h2><p class="big">${U.esc(r.text)}</p>${ui.outs(r.out)}<div class="row end"><button class="btn gold" data-m="ok">Go on</button></div>`, { cls: "event", close: false });
  };
  /* conversation with somebody in the room */
  T.npc = async (id) => {
    const N = GL.NPCS[id], D = GL.Deeds; let say = D.greet(id); T.with = id; T.hush = performance.now() + 2600; ui.talking = 1; document.body.classList.add("talking");
    for (;;) {
      T.hush = performance.now() + 900 + String(say).length * 42;
      T.feel = GL.Feel.tone(T.fill(say)) || GL.Feel.npc(id); const G = GL.G, rel = Math.round(GL.npcRel(id)), q = GL.Quests.offer(id), open = Object.keys(G.quests).find((k) => !G.quests[k].done && GL.QUESTS[k].who === id && GL.QUESTS[k].pay && !G.quests[k].paid), extra = GL.Politics && GL.Politics.talk ? GL.Politics.talk(id) : [];
      const opt = [...N.ask.map((a, i) => ({ k: "a" + i, t: "Ask about " + a[0], s: G.talk[id + i] ? "" : "new" })), ...(q ? [{ k: "q", t: "“Something is on your mind.”", s: "quest" }] : []), ...(open ? [{ k: "p", t: "Hand over " + U.hs(GL.QUESTS[open].pay) + " for “" + GL.QUESTS[open].name + "”", s: "quest", no: G.money < GL.QUESTS[open].pay }] : []), { k: "t", t: "Spend an hour together", s: "1 hour", no: D.cool("time" + id, 1) || G.ap < 1 }, { k: "g", t: "Bring a present", s: U.hs(D.giftCost(id)), no: D.cool("gift" + id, 4) || G.money < D.giftCost(id) }, ...extra, { k: "x", t: "Take your leave" }];
      const v = await new Promise((res) => { const e = box(); e.className = "on npc"; e.innerHTML = `<div class="tp">${GL.Portrait.felt(id, GL.Feel.tone(T.fill(say)), "big")}</div><div class="tb"><div class="tn">${U.esc(N.name)}<small>${U.esc(N.role)}</small><span class="rel" title="How they feel about you: ${rel}">${GL.icon(rel >= 0 ? "heal" : "flame")}${rel > 0 ? "+" : ""}${rel}</span></div><p>${U.esc(T.fill(say))}</p><div class="chs two">${opt.map((o, i) => `<button data-k="${o.k}" ${o.no ? "disabled" : ""}><b>${i + 1}</b><span>${U.esc(o.t)}</span>${o.s ? `<small>${o.s}</small>` : ""}</button>`).join("")}</div></div>`; const end = (k) => { removeEventListener("keydown", kd, true); e.onclick = null; GL.Audio.play("click"); res(k); }; const kd = (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); return end("x"); } const b = e.querySelectorAll(".chs button")[+ev.key - 1]; if (b && !b.disabled) { ev.stopPropagation(); end(b.dataset.k); } }; addEventListener("keydown", kd, true); e.onclick = (ev) => { const b = ev.target.closest("[data-k]"); if (b && !b.disabled) end(b.dataset.k); }; });
      if (v === "x") break; if (v[0] === "a" && v.length < 3) { say = D.ask(id, +v[1]); continue; }
      if (v === "t") { const r = D.time(id); say = r.t || r; GL.Flow && GL.Flow.hud(); continue; } if (v === "g") { const r = D.gift(id); say = r.t || r; GL.Flow.hud(); continue; }
      if (v === "p") { GL.Quests.pay(open); say = "“I will not forget this.”"; GL.Flow.hud(); continue; }
      if (v === "q") { const Q = GL.QUESTS[q]; say = Q.ask; const yes = await ui.modal(`${GL.Portrait.img(id, "ev")}<h2>${U.esc(Q.name)}</h2><p class="big">${U.esc(Q.ask)}</p><p>${U.esc(Q.d)}</p><div class="row end"><button class="btn" data-m="">Not yet</button><button class="btn gold" data-m="y">You have my word</button></div>`); if (yes) { GL.Quests.start(q); say = "“Then it is settled.”"; GL.Quests.check(); } continue; }
      const xt = extra.find((o) => o.k === v); if (xt) { say = await xt.run(); GL.Flow.hud(); }
    }
    hide(); ui.talking = 0; document.body.classList.remove("talking"); GL.Flow.home();
  };
  GL.on("quest", ({ q, out }) => { T.done = T.done || []; T.done.push([q, out]); });
  T.quests = async () => { while (T.done && T.done.length) { const [q, out] = T.done.shift(); GL.Audio.play("win"); await ui.modal(`${GL.NPCS[q.who] ? GL.Portrait.img(q.who, "ev") : ""}<small class="over">Quest complete</small><h2>${U.esc(q.name)}</h2><p class="big">${U.esc(q.end || q.d)}</p>${ui.outs(out)}<div class="row end"><button class="btn gold" data-m="ok">Good</button></div>`); } };
})(globalThis.GL);
