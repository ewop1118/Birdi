/* Gladiator · ui/heart.js: the corners you can poke, the long wall, the dog, the shelf over your bed, the evening by the fire,
   and the moment before a fight when somebody has to say something. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, $ = ui.$, H = GL.Heart, X = (GL.HeartUI = {}), D = GL.Deeds, G_ = () => GL.G, esc = U.esc;
  const save = () => { if (GL.slot) GL.Save.write(); }, wait = (n) => new Promise((r) => setTimeout(r, n));
  const told = async (t, r, img = "") => { if (r.no) return ui.no(r.no); await ui.modal(`${img}<h2>${esc(t)}</h2><p class="big">${esc(r.t)}</p>${ui.outs(r.out)}<div class="row end"><button class="btn gold" data-m="ok">Good</button></div>`, { cls: "small" }); GL.Flow.hud(); save(); };

  /* ---- what can be touched in this place ---- */
  const fightday = () => { const G = G_(); return G.booked.some((m) => m.who === "me" && m.day <= G.day + 1); };
  X.things = (place, T, crowd, P_, w) => {
    const G = G_(), sl = place === "street" ? GL.Places.slots(G.city).at : [];
    H.nooks(place).forEach((n) => { if (place === "ludus" && ["mount", "tally", "wash", "jars", "bottles"].includes(n.id) && !(D.own() || G.city === "capua")) return; let x = n.at[0], y = n.at[1]; if (n.at.length === 3) { const s = sl.find((q) => q[0] === n.at[0]); if (!s) return; x = s[1] + n.at[1]; y = n.at[2]; } if (x > w - 30) return; T.push({ id: "n-" + n.id, x, y: 596, hy: y, tiny: 1, n: "", al: n.n, nook: n.id, run: () => X.look(n.id, x, y) }); });
    if (place === "ludus") {
      const dog = crowd.find((a) => a.beast === "dog"), g = H.dog(); if (dog) { dog.mine = 1; dog.follow = H.follows() && !fightday(); if (fightday() && g.t > 2) { dog.x = dog.home = 262; dog.y = 632; dog.sit = 1; } T.push({ id: "dog", a: dog, n: "", al: g.name || "A dog", tiny: 1, run: X.dog }); }
      crowd.filter((a) => a.beast === "hen").forEach((a, i) => T.push({ id: "hen" + i, a, n: "", al: "A hen", tiny: 1, run: () => X.hen(i, a) }));
      if (GL.Places) { const no = H.fireNo(); T.push({ id: "fire", x: X.FIRE, y: 640, sy: 470, n: "The fire", ic: "flame", sub: no ? "" : "Someone has laid the logs", run: X.fireSheet }); }
    } else if (H.follows() && place !== "street") { crowd.push(P_(330, 648, 1, { beast: "dog", n: 6, home: 330, follow: 1, mine: 1 })); T.push({ id: "dog", a: crowd[crowd.length - 1], n: "", al: H.dog().name, tiny: 1, run: X.dog }); }
    if (place === "street") {
      const sq = (sl.find((s) => s[0] === "square") || [0, 1100])[1]; T.push({ id: "wall", x: sq + 182, y: 596, hy: 470, tiny: 1, n: "", al: "The long wall", scrawl: 1, run: X.wall });
      const d = crowd.find((a) => a.beast === "donkey"); if (d) T.push({ id: "donkey", a: d, n: "", al: "A donkey", tiny: 1, run: () => X.donkey(d) }); if (H.follows()) { const m = GL.Realm.at(); crowd.push(P_((m && m.me.x) || sq - 200, 648, 1, { beast: "dog", n: 6, home: sq, follow: 1, mine: 1 })); T.push({ id: "dog", a: crowd[crowd.length - 1], n: "", al: H.dog().name, tiny: 1, run: X.dog }); }
    }
  };
  X.FIRE = 2050;
  /* a slow twinkle where there is still something to notice, and nothing at all where there is not */
  X.draw = (c, things, t, seen) => { things.forEach((q, i) => { if (!seen(q.x)) return; if (q.scrawl) { GL.Trinket.scrawl(c, q.x - 44, q.hy - 20, 92); } if (q.id === "fire") GL.Trinket.fire(c, q.x, q.y, t, H.fireNo() ? 0.18 : 0.62, 0.72); if (GL.Trinket.prop[q.nook]) { c.save(); c.translate(q.x, q.hy); GL.Trinket.prop[q.nook](c, t); c.restore(); } if (!q.nook || H.seen(q.nook) >= 3) return; const k = Math.max(0, Math.sin(t * 0.9 + i * 1.7)); if (k < 0.05) return; c.save(); c.globalAlpha = k * 0.8; c.translate(q.x, q.hy); c.rotate(t * 0.2); c.fillStyle = "#fff0b8"; c.beginPath(); for (let j = 0; j < 8; j++) { const r = j % 2 ? 1.8 : 5 + k * 5, a = (j * Math.PI) / 4; c[j ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.restore(); }); };
  X.look = (id, x, y) => { const r = H.look(id); if (!r) return; GL.Audio.play("click"); GL.Realm.note(r.n, r.t + (r.out.length ? " " + r.out.join(", ") + "." : "")); if (r.out.length) GL.Realm.burst(x, y); GL.Flow.hud(); save(); };
  X.hen = (i, a) => { const h = GL.HENS[i % GL.HENS.length], G = G_(), k = (G.hen = (G.hen || 0) + 1); GL.Audio.play("cluck"); a.wait = 3; GL.Realm.note(h[0], h[1][(k + i) % h[1].length]); };
  X.donkey = () => { const G = G_(), n = Math.min(GL.DONKEY.length - 1, G.donkey || 0); G.donkey = (G.donkey || 0) + 1; GL.Audio.play("bray"); GL.Realm.note("Senator", GL.DONKEY[G.donkey > GL.DONKEY.length ? G.donkey % GL.DONKEY.length : n]); };

  /* ---- the dog ---- */
  X.dog = async () => {
    const g = H.dog(), W = GL.Realm, at = W.things().find((q) => q.id === "dog"), say = (r) => { if (r.no) return ui.no(r.no); GL.Audio.play(r.out && r.out.length ? "bark" : "click"); if (at && r.out && r.out.length) W.burst(at.a.x, at.a.y - 30, 1); W.note(g.name || "The dog", r.t + (r.out && r.out.length ? " " + r.out.join(", ") + "." : "")); GL.Flow.hud(); save(); };
    const mood = g.t < 2 ? "Nobody knows whose she is. She does not seem to think that it is any of your business." : g.t < 6 ? "She has started to be wherever you are, by accident." : g.t < 10 ? "She knows the sound of your feet from the others." : "Yours. Or you are hers. It has never been settled.";
    await W.sheet({ t: g.name || "The yard dog", ic: "paw", sub: `<span class="rk">${[0, 1, 2, 3, 4].map((i) => `<i class="${g.t >= i * 3 + 1 ? "on" : ""}"></i>`).join("")}</span>How well you know each other`, text: fightday() && g.t > 2 ? "She is sitting at the gate. Nobody has told her what day it is. She will not come away from there until you are back." : mood, acts: [
      H.canName() && { t: "Give her a name", d: "She has earned one", ic: "scroll", cls: "gold", run: async () => { const n = await X.name(); if (n) say(H.nameDog(n)); } }, { t: "Pat her", d: "Once a day it counts", ic: "hand", run: () => say(H.dogAct("pat")) }, { t: "Throw a stick", d: "See what she makes of it", ic: "spear", run: () => say(H.dogAct("stick")) }, { t: "Give her some bread", d: "She is not hungry. She says", ic: "bowl", cost: "2 HS", run: () => say(H.dogAct("bread")) }, H.follows() && { t: fightday() ? "Tell her that you will be back" : "Scratch her behind the ear", ic: "heal", run: () => say({ t: fightday() ? "She looks at you for a long time. Then she puts one paw on your foot, as if to keep it there." : "She closes one eye. The other one keeps watch.", out: [] }) }] });
  };
  X.name = async () => { let v = ""; const r = await ui.modal(`<h2>What is she called?</h2><p>She has her head on one side. She is listening.</p><input id="dgn" maxlength="14" autocomplete="off" enterkeyhint="done" aria-label="Her name" placeholder="A name for the dog"><div class="chips">${GL.DOG.names.map((n) => `<button class="btn sm" data-n="${n}">${n}</button>`).join("")}</div><div class="row end"><button class="btn" data-m="">Not yet</button><button class="btn gold" data-m="y">That is it</button></div>`, { cls: "small", on: (e) => { const i = e.querySelector("input"); i.oninput = () => { v = i.value; }; i.onkeydown = (ev) => ev.stopPropagation(); e.querySelectorAll("[data-n]").forEach((b) => { b.onclick = () => { i.value = v = b.dataset.n; }; }); } }); return r === "y" ? v.trim() || GL.DOG.names[0] : ""; };

  /* ---- the long wall ---- */
  X.wall = async () => {
    const l = H.wall(), s = H.scribbled(), k = H.scribbles(), tilt = [-1.6, 0.9, -0.6, 1.4, -1.1, 0.5];
    const v = await ui.modal(`<h2>The long wall</h2><div class="gwall">${l.map((t, i) => `<p class="g${i % 4}" style="rotate:${tilt[i]}deg">${esc(t)}</p>`).join("")}${s ? `<p class="gme" style="rotate:-.8deg">${esc(s.t)}${s.re ? `<em>${esc(s.re)}</em>` : ""}</p>` : ""}</div><h3>Write something yourself</h3><div class="chs">${k.map((i) => `<button data-m="w${i}"><span>${esc(GL.SCRIBBLE[i][0])}</span></button>`).join("")}</div>`, { cls: "plaster" });
    if (v && v[0] === "w") { const r = H.scribble(+v.slice(1)); if (!r.no) GL.Audio.play("cloth"); await told("The long wall", r); }
  };

  /* ---- the shelf ---- */
  X.shelfAct = () => ({ t: "Your shelf", d: U.plural(H.shelf().length, "thing") + " on it", ic: "star", run: X.shelf });
  X.shelf = async () => {
    const L = H.shelf(); if (!L.length) return ui.say("Your shelf", "One plank over your bed, two nails, and dust. It is a very good shelf. It only has nothing to do yet.", [], { cls: "small" });
    let on = 0; const per = 5, rows = Math.max(2, Math.ceil(L.length / per));
    await ui.modal(`<h2>Your shelf</h2><canvas class="shelf" width="840" height="${rows * 150 + 26}" aria-hidden="true"></canvas><div class="shcap" aria-live="polite"></div><div class="shl">${L.map((x, i) => `<button class="lnk" data-s="${i}">${esc(x.n)}</button>`).join("")}</div>`, { cls: "wide", on: (e) => {
      const cv = e.querySelector("canvas"), c = cv.getContext("2d"), cap = () => { const x = L[on]; e.querySelector(".shcap").innerHTML = `<b>${esc(x.n)}</b><p>${esc(x.d)}</p>`; e.querySelectorAll("[data-s]").forEach((b, i) => b.classList.toggle("on", i === on)); }; cap();
      const pos = (i) => [84 + (i % per) * 168, 132 + Math.floor(i / per) * 150], run = () => { if (!cv.isConnected) return; const t = performance.now() / 1000; c.clearRect(0, 0, 840, cv.height); for (let r = 0; r < rows; r++) { const y = 133 + r * 150; c.fillStyle = "#0003"; c.fillRect(8, y + 12, 824, 10); c.fillStyle = "#7a4c26"; c.fillRect(6, y, 828, 13); c.fillStyle = "#a06a38"; c.fillRect(6, y, 828, 4); c.fillStyle = "#3d2412"; [40, 420, 800].forEach((x) => c.fillRect(x - 5, y + 13, 10, 16)); } L.forEach((x, i) => { const [a, b] = pos(i); if (i === on) GL.P.glow(c, a, b - 40, 80, "rgba(255,214,120,.55)"); GL.Trinket.draw(c, x.k, a, b, 1.35, t, i === on ? 1 : 0); }); setTimeout(run, 50); }; setTimeout(run, 0);
      cv.onclick = (ev) => { const r = cv.getBoundingClientRect(), x = ((ev.clientX - r.left) / r.width) * 840, y = ((ev.clientY - r.top) / r.height) * cv.height, i = Math.floor(x / 168) + Math.floor(Math.max(0, y - 8) / 150) * per; if (L[i]) { on = i; GL.Audio.play("click"); cap(); } }; e.querySelectorAll("[data-s]").forEach((b) => { b.onclick = () => { on = +b.dataset.s; GL.Audio.play("click"); cap(); }; });
    } });
  };

  /* ---- an evening by the fire ---- */
  X.fireSheet = () => { const no = H.fireNo(), n = (G_().song || []).length; return GL.Realm.sheet({ t: "The fire", ic: "flame", text: "Five stones, four logs, and the only hour of the day when nobody has to be brave.", acts: [{ t: "Sit down by the fire", d: "Talk, listen and sing with the others", ic: "people", cls: "red", cost: "1 hour", no, run: X.fire }, n > 0 && { t: "The song of the yard", d: U.plural(n, "verse") + " so far", ic: "star", run: X.songbook }] }); };
  X.songbook = () => ui.modal(`<h2>The song of the yard</h2><div class="song">${H.songbook().map((v) => `<p>${v.map(esc).join("<br>")}</p>`).join("")}<p><i>${GL.CHORUS.map(esc).join("<br>")}</i></p></div>`, {});
  const SEATS = [[416, 606, 1, 1.72], [858, 606, -1, 1.72], [252, 566, 1, 1.6], [1024, 566, -1, 1.6], [716, 524, -1, 1.5]], TALL = [[516, 566, 1, 1.24], [776, 566, -1, 1.24], [468, 516, 1, 1.1], [826, 516, -1, 1.1], [676, 492, -1, 1.05]], tall = () => ui.box()[1] > ui.box()[0];
  const pose = (f, i) => { const g = H.group(f), v = GL.VOICE[f.traits[0]], own = v && ["cup", "warm", "rest", "sit", "cloud"].includes(v.does) ? v.does : ""; return own || { hot: "warm", cool: "sit", vain: "rest", soft: "warm", odd: "cup" }[g] || ["sit", "cup"][i % 2]; };
  X.fire = async () => {
    const G = G_(), E = H.fire(); if (E.no) return ui.no(E.no); const T = GL.Talk, skip = { v: 0 }, all = [{ f: G.me, id: "me" }, ...E.folk.map((f) => ({ f, id: f.id }))]; let big = 0.4; const up = tall(), fy = up ? 556 : 594, fs = up ? 0.86 : 1.2;
    const folk = all.map((p, i) => { const [x, y, face, s] = (up ? TALL : SEATS)[i]; return { id: p.id, f: p.f, x, y, s, face, enter: i ? face * -1 : 0, z: 1, rest: i ? pose(p.f, i) : "sit", st: { bare: 1, does: i ? pose(p.f, i) : "sit" } }; }), order = [...folk].sort((a, b) => a.y - b.y); order.splice(1, 0, { z: 1, x: 640, y: 600, draw: (c, t) => GL.Trinket.fire(c, 640, fy, t, big, fs) });
    ui.talking = 1; document.body.classList.add("talking"); GL.Audio.mood("story"); ui.setScene("yardnight", order, { close: up ? 1 : 1.1, look: 640, aim: 640 }); if (GL.Audio.place) GL.Audio.place("fire");
    const speak = (id) => { folk.forEach((p) => { p.on = p.id === id ? 1 : 0; }); ui.view.dirty = 1; }, say = async (id, t) => { speak(id); await T.line(id, t, skip); speak(""); }, nar = async (t) => { speak(""); await T.line(null, t, skip); }, mood = (does) => folk.forEach((p) => { p.st.does = does || p.rest; }), toast = (o) => { if (o && o.length) GL.toast(o.join(", "), "good"); };
    await wait(500); const g = H.dog(); if (g.name) await nar(`${g.name} goes round everybody once, and then lies down on the feet of the one who had the sausage.`); for (const o of E.open) { big = Math.min(1, big + 0.3); await say(o.f.id, o.t); } big = 1; const heard = [];
    for (let left = E.turns; left > 0; left--) {
      skip.v = 0; const who = E.folk.filter((f) => !heard.includes(f.id)), arm = !heard.includes("arm") && E.folk.find((f) => ["hot", "vain"].includes(H.group(f))) || (!heard.includes("arm") && E.folk[E.folk.length - 1]), opt = [];
      if (!heard.includes("tell")) opt.push({ t: "Tell them a story of your own", k: "tell" }); who.slice(0, 2).forEach((f) => opt.push({ t: (f.told ? "Sit a little closer to " : "Ask about the life before this: ") + f.name, k: "ask", f })); if (!heard.includes("sing")) opt.push({ t: (G.song || []).length ? "Start the song of the yard" : "Hum something, and see what happens", k: "sing" }); if (arm && opt.length < 5) opt.push({ t: "Put your elbow on the log, and look at " + arm.name, k: "arm", f: arm }); opt.push({ t: left === E.turns ? "Say nothing, and look into the fire" : "Go to bed", k: left === E.turns ? "still" : "bed" });
      const c = opt[await T.choose(opt, `<p class="fh">The jug goes round. ${left === 1 ? "The last log is on." : left === 2 ? "It is getting late." : "There is time."}</p>`)]; if (c.k === "bed") break;
      if (c.k === "still") { const r = H.quiet(E.folk); await nar(r.t); toast(r.out); }
      if (c.k === "ask") { heard.push(c.f.id); const r = H.listen(c.f), P = folk.find((p) => p.id === c.f.id); P.st.does = "speak"; await say(r.t[0] === "“" ? c.f.id : null, r.t); P.st.does = P.rest; if (r.out.length > 1) GL.Audio.play("ding"); toast(r.out); }
      if (c.k === "tell") { heard.push("tell"); const l = H.tales(), i = await T.choose([...l.map((x) => ({ t: x.t }))], `<p class="fh">Which one?</p>`), tall = await T.choose([{ t: "The way it was" }, { t: "The way it ought to have been" }], `<p class="fh">${esc(l[i].t)}. How do you tell it?</p>`), r = H.tell(l[i].id, tall, E.folk); folk[0].st.does = "speak"; await nar(r.t); folk[0].st.does = "sit"; const P = folk.find((p) => p.id === r.f.id); if (tall) { P.st.does = "roar"; GL.Audio.play("laugh"); } await nar(r.re); P.st.does = P.rest; toast(r.out); }
      if (c.k === "sing") { heard.push("sing"); const r = H.sing(E.folk); mood("sing"); GL.Audio.mood("home"); if (r.fresh && r.n === 1) await nar("It is only a tune. Then somebody puts words to it, and somebody else says that those are not the words, and that is how a song begins."); await nar(r.v.join(" / ")); await nar(GL.CHORUS.join(" / ")); if (r.fresh && r.n > 1) await nar("That verse is new. Nobody will say who made it. Everybody is looking at the fire."); mood(""); GL.Audio.mood("story"); toast(r.out); }
      if (c.k === "arm") { heard.push("arm"); const P = folk.find((p) => p.id === c.f.id); $("#talk").className = ""; P.st.does = folk[0].st.does = "arm"; const q = await X.arm(c.f), r = H.wrestle(c.f, q); if (r.win) GL.Audio.play("win"); else GL.Audio.play("laugh"); await nar(r.t); P.st.does = P.rest; folk[0].st.does = "sit"; toast(r.out); }
      big = Math.max(0.25, big - 0.27);
    }
    skip.v = 0; big = 0.14; await nar(H.fireEnd()); $("#talk").className = ""; $("#talk").innerHTML = ""; ui.talking = 0; document.body.classList.remove("talking"); GL.Audio.mood("calm"); GL.Quests.check(); save(); GL.Flow.home();
  };
  /* arm wrestling: three shoves. The closer to the middle, the more there is behind it */
  X.arm = async (f) => {
    let sum = 0, n = 0; await ui.modal(`<h2>You against ${esc(f.name)}</h2><p>Push when the mark is in the gold. Three times.</p><div class="armb"><i></i><b></b></div><div class="arms"><span></span><span></span><span></span></div><div class="row"><button class="btn red wide" data-p="1">Push!</button></div>`, { cls: "small", close: false, on: (e, done) => {
      const b = e.querySelector(".armb b"), t0 = performance.now(), dots = e.querySelectorAll(".arms span"); let q = 0, stop = 0; const at = () => { const t = (performance.now() - t0) / 1000; return 0.5 + 0.5 * Math.sin(t * (2.6 + n * 0.8 + f.lvl * 0.03)); }; const run = () => { if (!b.isConnected || stop) return; q = at(); b.style.left = q * 100 + "%"; requestAnimationFrame(run); }; run();
      const push = () => { if (n > 2) return; const v = Math.max(0, 1 - Math.abs(at() - 0.5) * 2.4); sum += v; dots[n].className = v > 0.8 ? "g" : v > 0.45 ? "m" : "b"; dots[n].textContent = v > 0.8 ? "Yes!" : v > 0.45 ? "Good" : "Oof"; GL.Audio.play(v > 0.45 ? "creak" : "wood"); n++; if (n === 3) { stop = 1; setTimeout(() => done("ok"), 750); } };
      const btn = e.querySelector("[data-p]"); btn.onpointerdown = (ev) => { ev.preventDefault(); push(); }; btn.onclick = (ev) => { if (ev.detail === 0) push(); }; setTimeout(() => btn.focus({ preventScroll: true }), 60);
    } }); return sum / 3;
  };

  /* ---- a word before the first blow. Returns what it changes, or nothing ---- */
  X.stare = async (f, foe, bg) => {
    const T = GL.Talk, skip = { v: 0 }, up = tall(), folk = [{ f, id: "me", x: up ? 520 : 470, y: up ? 560 : 664, s: up ? 1.5 : 2.1, face: 1, st: {} }, { f: foe, id: foe.id, x: up ? 762 : 820, y: up ? 560 : 664, s: up ? 1.5 : 2.1, face: -1, st: {} }]; ui.talking = 1; document.body.classList.add("talking"); ui.setScene(bg, folk, { zoom: 1, close: up ? 1 : 1.16, look: 640, aim: 640 });
    const on = (i) => { folk.forEach((p, j) => { p.on = i === j ? 1 : 0; }); ui.view.dirty = 1; }, dare = H.dare(foe); on(1); if (dare) await T.line(foe.id, dare, skip); else await T.line(null, "Orcus says nothing. He has never said anything. Behind the bronze you can hear him breathe.", skip); on(-1);
    const keys = Object.keys(H.WORDS), i = await T.choose(keys.map((k) => { const n = H.known(foe, k); return { t: H.WORDS[k].t + (n === 1 ? " (That has worked on this kind before.)" : n === -1 ? " (That went badly last time.)" : "") }; }), `<p class="fh">You have one breath before the horn.</p>`), r = H.answer(foe, keys[i]); on(0); if (keys[i] === "threat") folk[0].st = { st: "taunt", t: 0.5 }; await wait(140); on(1); await T.line(r.t[0] === "“" && r.t.endsWith("”") ? foe.id : null, r.t, { v: 0 }); if (r.hit) GL.toast(r.hit > 0 ? foe.name + " is thinking about it instead of about you." : foe.name + " is all the more eager now.", r.hit > 0 ? "good" : "note");
    $("#talk").className = ""; $("#talk").innerHTML = ""; ui.talking = 0; document.body.classList.remove("talking"); return r;
  };
})(globalThis.GL);
