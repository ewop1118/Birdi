/* Gladiator · ui/classes.js: thirteen ways to walk onto the sand, laid out so that you can choose one. Everybody on this page is drawn as they fight, with what they carry;
   the one you look at shows you their blows, and picks up whichever weapon you point at. The gate (title.js) and the school (you.js) use the same page. */
(function (GL) {
  "use strict";
  const U = GL.U, ui = GL.ui, act = GL.act, K = (GL.Schools = {}), thumbs = new Map();
  let cur = null;
  /* o: { on: chosen class, act: what a card does, base: the body to dress, foot: what stands under the text, mine: class you already have } */
  /* until somebody has a color of their own, every class wears another one */
  const HUE = { murmillo: "#1f4f78", thraex: "#8c2a1c", retiarius: "#2f7a78", secutor: "#4a6a2c", hoplomachus: "#b06a20", dimachaerus: "#6a2f6c", crupellarius: "#5a4a3a", provocator: "#a03a22", eques: "#7a1f2a", sagittarius: "#3a6a4a", laquearius: "#8a6a2a", essedarius: "#2c5a8a", scissor: "#44406a" };
  const person = (k, base = {}, w, q = 1) => { const g = GL.fullKit(k, q); if (w && g.weapon) g.weapon = { ...g.weapon, base: w }; return { id: "sch" + k, origin: "dacia", f: 0, age: 24, lvl: 5, attr: { str: 24, end: 24 }, ...base, ...(base.hue ? { look: { ...base.look, cloth: HUE[k] } } : null), cls: k, wear: base.wear ? { cloth: base.wear.cloth } : {}, gear: g, inj: [], scars: base.scars }; };
  const pips = (n, m, t) => `<i class="pips" role="img" aria-label="${t}">${Array.from({ length: m }, (_, i) => `<u class="${i < n ? "on" : ""}"></u>`).join("")}</i>`;
  const list = (k) => GL.CLASSES[k].weapons.slice().sort((a, b) => (GL.BASES[a].poor || 0) - (GL.BASES[b].poor || 0) || (GL.BASES[a].lvl || 1) - (GL.BASES[b].lvl || 1) || GL.BASES[a].price - GL.BASES[b].price);
  const chip = (k, w, on) => { const b = GL.BASES[w], it = { base: w, q: 1, id: "s" + w }; return `<button class="wpc ${on ? "on" : ""}" data-wpn="${w}" aria-pressed="${on ? "true" : "false"}"><span>${GL.UIx.pic(it)}</span><b>${b.name}</b><small>${(b.lvl || 1) > 1 ? "From level " + b.lvl : "From the start"}</small><em>${GL.HANDLE[b.mv] || ""}</em></button>`; };
  const gear = (k) => { const g = GL.fullKit(k, 1), C = GL.CLASSES[k], L = ["head", "off", "body", "arm", "legs"].filter((s) => g[s] && !(s === "off" && GL.BASES[g[s].base].twin)).map((s) => [GL.UIx.pic(g[s]), GL.BASES[g[s].base].name]); if (C.mount) L.unshift([GL.icon("horse"), "A white horse"]); return `<div class="sgr">${L.map(([p, n]) => `<figure>${p}<figcaption>${n}</figcaption></figure>`).join("")}</div>`; };
  K.card = (k, o) => { const C = GL.CLASSES[k], on = k === o.on; return `<button class="scd ${on ? "on" : ""}" data-a="${o.act}:${k}" data-k="${k}" aria-pressed="${on ? "true" : "false"}"><canvas width="160" height="176" data-sth="${k}"></canvas><b>${C.name}</b><small>${C.mount ? "Mounted" : C.bow ? "Archer" : C.wt}${o.mine === k ? ", yours" : ""}</small></button>`; };
  K.html = (o) => {
    const k = o.on, C = GL.CLASSES[k], L = GL.LORE[k], W = GL.Body.WAY[k], names = (a) => a.map((x) => GL.CLASSES[x].name.toLowerCase()).join(", ");
    return `<div class="sch"><div class="scl" role="group" aria-label="Classes">${GL.CLASS_IDS.map((x) => K.card(x, o)).join("")}</div>
      <div class="sst"><canvas width="560" height="640" data-sbig="${k}"></canvas><div class="stt"><h3>${GL.icon(C.icon)}${C.name}</h3><p>${L.how}</p></div><small class="swn"></small></div>
      <div class="sin"><div class="shd"><span>${pips(L.hard, 3, GL.HARD[L.hard])}${GL.HARD[L.hard]}</span><span>${GL.icon("shield")}${C.wt} armor</span></div><p class="big">${C.desc}</p>
      <ul class="spm"><li class="good">${C.plus}</li><li class="neg">${C.minus}</li></ul>
      <h4>Weapons</h4><div class="wpl">${list(k).map((w, i) => chip(k, w, !i)).join("")}</div>
      <h4>Wears and carries</h4>${gear(k)}
      <h4>How it fights</h4><p><b>${W.knack}.</b> ${W.tip}</p><p><b>${C.special.name}.</b> ${C.special.desc}</p><p class="svs">Does well against the ${names(C.good)}. Has a hard day against the ${names(C.bad)}.</p>
      <h4>How it grows</h4><p>${GL.MASTERY[k].map((m) => `<b>${m.name}.</b> ${m.desc}`).join(" ")}</p>
      <details class="slo"><summary>${GL.icon("scroll")}What history knows: ${GL.SURE[L.sure].toLowerCase()}</summary><p>${L.fact}</p><p><b>Our guess:</b> ${L.guess.charAt(0).toLowerCase() + L.guess.slice(1)}</p></details>${o.foot || ""}</div></div>`;
  };
  /* one picture per class and body, painted when there is a moment for it */
  const paint = (cv, k, base) => {
    const id = k + JSON.stringify([base.look, base.wear && base.wear.cloth, base.f, base.origin]); let p = thumbs.get(id); if (!p) { if (thumbs.size > 40) thumbs.clear(); p = GL.P.canvas(160, 176); const c = p.getContext("2d"), sp = GL.Rig.spec(person(k, base), 0), m = GL.CLASSES[k].mount, s = m ? 0.66 : 0.88, po = pose(sp, k, {}, 1.2); c.translate(m ? 70 : 72, 168); if (m) { c.fillStyle = "rgba(20,8,4,.4)"; c.beginPath(); c.ellipse(4, 2, 52, 6, 0, 0, 7); c.fill(); } else ui.cast(c, s, po, 1); c.scale(s, s); GL.Rig.draw(c, sp, po, { time: 1.2, mount: m ? horse(sp, 0, 0.2, 1.2) : null }); thumbs.set(id, p); }
    const x = cv.getContext("2d"); x.clearRect(0, 0, 160, 176); x.drawImage(p, 0, 0);
  };
  const horse = (sp, run, q, t) => GL.SixArt.mount({ c1: sp.c1, c2: sp.c2, main: sp.main }, run, q, t);
  const pose = (sp, k, st, t) => { const b = GL.BASES[sp.weapon] || { mv: "sword" }, p = GL.Rig.pose({ st: "idle", t: 0, cls: k, stance: sp.twin && sp.off === "blade" ? "twin" : b.mv, twin: sp.twin, pole: !!GL.POLE[b.mv], bow: sp.bow, time: t, seed: 3, ...st }); if (GL.CLASSES[k].mount) GL.SixArt.seat(p, st.run || 0, st.q || 0.2, st.st === "attack"); return p; };
  /* their own blows, in their own time: a few, then a breath */
  const blows = (sp, k) => { const b = GL.BASES[sp.weapon] || { mv: "sword" }, S = GL.Six.set({ st: { cls: k, mv: b.mv, twin: sp.off === "blade", shear: GL.CLASSES[k].bash === "snag", pole: !!GL.POLE[b.mv] }, mount: GL.CLASSES[k].mount ? 1 : null }), sp0 = b.spd || 1, L = [...S.light, S.heavy]; const x = { net: { n: "throw", w: 0.3, a: 0.1, r: 0.5, k: "net" }, noose: { n: "lasso", w: 0.7, a: 0.1, r: 0.5, k: "noose" }, javelin: { n: "cast", w: 0.36, a: 0.1, r: 0.4, k: "javelin" }, snag: { n: "snag", w: 0.24, a: 0.12, r: 0.4 } }[GL.CLASSES[k].bash]; if (x) L.push(x); return L.filter(Boolean).map((m) => ({ n: m.n, w: Math.max(0.24, m.w / sp0), a: Math.max(0.12, m.a), r: m.r / sp0 + 0.1, k: m.k })); };
  const stage = (cv, k, base) => {
    const me = { k, w: list(k)[0] }; cur = me; const c = cv.getContext("2d"), W = 560, H = Math.round(U.clamp((560 * cv.clientHeight) / (cv.clientWidth || 1) || 640, 380, 900)); cv.width = W; cv.height = H; let sp, L, t0 = null, last = 0, fly = []; const M = GL.CLASSES[k].mount;
    me.wield = (w) => { me.w = w; sp = GL.Rig.spec(person(k, base, w), 0); L = blows(sp, k); t0 = null; fly = []; const n = cv.parentNode.querySelector(".swn"); if (n) n.textContent = GL.BASES[w].desc; }; me.wield(me.w);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#3a2016"); g.addColorStop(0.62, "#a8743e"); g.addColorStop(0.8, "#d2a566"); g.addColorStop(1, "#b98a50");
    const run = (T) => {
      if (!cv.isConnected || cur !== me) return; requestAnimationFrame(run); if (T - last < 0.028 * 1000 || !cv.offsetWidth) return; const dt = Math.min(0.05, (T - last) / 1000); last = T; if (t0 === null) t0 = T + 500; let t = (T - t0) / 1000; const time = T / 1000, cyc = L.reduce((a, m) => a + m.w + m.a + m.r + 0.34, 0) + 1.3; let st = {}, i = 0; if (t > 0) { t %= cyc; for (; i < L.length; i++) { const m = L[i], d = m.w + m.a + m.r + 0.34; if (t < d) { if (t < d - 0.34) st = { st: "attack", mv: m.n, w: m.w, a: m.a, r: m.r, t }; break; } t -= d; } }
      const m = L[i], q = (time * 1.1) % 1; const u = 560 / (cv.clientWidth || 560), y = H - 48 * u - 14, z = Math.min(M ? 2.05 : 2.9, (y - 62 * u) / (M ? 226 : 172)), x = W / 2 - (M ? 24 : 34) * z; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = "rgba(60,26,10,.22)"; for (let j = 0; j < 5; j++) c.fillRect(0, H * 0.8 + j * 27, W, 2); GL.P.glow(c, 280, H * 0.42, 300, "rgba(255,206,128,.5)", 0.55);
      const p = pose(sp, k, { ...st, run: M ? 0 : 0, q }, time), loosed = st.st && m && st.t >= m.w; if (loosed && !m.shot && { arrow: 1, javelin: 1 }[m.k]) { fly.push({ x: x + 70 * z, y: y - (M ? 180 : 132) * z, k: m.k }); m.shot = 1; } if (!loosed && m) m.shot = 0;
      c.save(); c.translate(x, y); if (M) { c.fillStyle = "rgba(46,20,14,.3)"; c.beginPath(); c.ellipse(20, 4, 170, 17, 0, 0, 7); c.fill(); } else ui.cast(c, z, p, 1); c.scale(z, z); GL.Rig.draw(c, sp, p, { time, netOut: loosed && (m.k === "net" || m.k === "noose"), mount: M ? horse(sp, 0, q, time) : null }); if (loosed && m.k === "noose") { const u = Math.min(1, (st.t - m.w) / 0.22), hx = 52, hy = -120; GL.SixArt.rope(c, [hx, hy], [hx + 90 * u, hy + 4], 0.3 * (1 - u), 2.6); GL.SixArt.loop(c, hx + 100 * u, hy + 4, 22, 9, 0); } c.restore();
      for (const f of fly) { f.x += 1500 * dt; c.save(); c.translate(f.x, f.y); c.scale(z, z); GL.Armory.arrow(c, 0, 0, 0.03, { jav: f.k === "javelin", f: GL.Armory.FLETCH[sp.offId] }); c.restore(); } fly = fly.filter((f) => f.x < W + 200);
    }; requestAnimationFrame(run);
  };
  K.mount = (el, o) => {
    const base = o.base || {}, big = el.querySelector("[data-sbig]"); if (!big) return; stage(big, big.dataset.sbig, base); const q = [...el.querySelectorAll("[data-sth]")], next = () => { const t = performance.now(); while (q.length && performance.now() - t < 12) { const cv = q.shift(); if (cv.isConnected) try { paint(cv, cv.dataset.sth, base); } catch (e) { console.error(e); } } if (q.length) setTimeout(next, 16); }; next();
    el.querySelectorAll("[data-wpn]").forEach((b) => { b.onclick = () => { el.querySelectorAll("[data-wpn]").forEach((x) => { const y = x === b; x.classList.toggle("on", y); x.setAttribute("aria-pressed", y ? "true" : "false"); }); cur.wield(b.dataset.wpn); GL.Audio.play("click"); const s = big.parentNode; if (s.getBoundingClientRect().bottom < 60) s.scrollIntoView({ block: "nearest", behavior: "smooth" }); }; });
    const on = el.querySelector(".scd.on"), box = on && on.parentNode; if (box) { box.scrollLeft = on.offsetLeft - box.offsetLeft - (box.clientWidth - on.offsetWidth) / 2; box.scrollTop = on.offsetTop - box.offsetTop - (box.clientHeight - on.offsetHeight) / 2; }
  };
  act.clsview = (k) => { ui.tab.cls = k; GL.Audio.play("click"); GL.Flow.refresh(); };
})(globalThis.GL);
