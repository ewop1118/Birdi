/* Gladiator · ui/drills.js: five ways to sweat. Each drill is its own small game, played with one or three buttons, on glass
   or on keys. A round resolves to its quality, 0.4 (hopeless) to 1.6 (perfect), or to null when the page has gone. */
(function (GL) {
  "use strict";
  const X = (GL.Drill = {}), R = Math.random, now = () => performance.now();
  /* wait for one of a set of buttons or keys. watch(seconds) runs every frame and may end the round with a value */
  const answer = (E, labels, watch, taps) => new Promise((res) => {
    let on = 1; const t0 = now(), T = E.tact; T.innerHTML = labels.map(([n, k], i) => `<button class="btn ${labels.length > 1 ? "" : "gold"}" data-n="${i}">${n} <kbd>${k}</kbd></button>`).join("");
    const end = (v) => { if (!on) return; on = 0; removeEventListener("keydown", kd, true); E.cv.onpointerdown = null; T.querySelectorAll("button").forEach((b) => { b.disabled = true; }); res(v); }, give = (i) => end({ i, t: (now() - t0) / 1000 });
    const kd = (ev) => { const i = labels.findIndex((l) => l[1].toLowerCase() === ev.key.toLowerCase()); if (i < 0) return; ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) give(i); }; addEventListener("keydown", kd, true);
    T.querySelectorAll("button").forEach((b) => { b.onpointerdown = (ev) => { ev.preventDefault(); give(+b.dataset.n); }; }); if (taps) E.cv.onpointerdown = (ev) => { const i = taps(ev); if (i !== null) give(i); };
    const run = () => { if (!on) return; if (!E.cv.isConnected) return end(null); const v = watch && watch((now() - t0) / 1000); if (v !== undefined && v !== null && v !== false) return end(v); requestAnimationFrame(run); }; requestAnimationFrame(run);
  });
  const ring = (c, x, y, r, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); };

  /* strength: hold to lift, let go in the gold */
  X.str = { n: 5, bar: 1, tx: "Hold the button to lift the double-weight sword. Let go in the gold.", play: (E, i) => new Promise((res) => {
    const w = 0.105 - i * 0.008, c = 0.5 + R() * 0.38, sp = 0.62 + i * 0.07; E.zone(c, w); E.mark(0); E.tact.innerHTML = '<button class="btn gold hold">Hold <kbd>Space</kbd></button>'; const b = E.tact.firstChild; let on = 1, from = 0; const t0 = now();
    const end = (g) => { if (!on) return; on = 0; removeEventListener("keydown", kd, true); removeEventListener("keyup", ku, true); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); b.disabled = true; E.d.pose = null; res(g); };
    const go = () => { if (from || !on) return; from = now(); b.classList.add("down"); E.d.pose = { st: "attack", mv: "slash", w: 9, a: 1, r: 1, t: 4 }; }, p = () => (from ? ((now() - from) / 1000) * sp : 0);
    const up = () => { if (!from || !on) return; const o = Math.abs(p() - c) / w; end(o < 0.35 ? 1.6 : o < 1 ? 1.15 : o < 1.9 ? 0.7 : 0.4); };
    const kd = (ev) => { if (ev.code === "Space") { ev.preventDefault(); ev.stopPropagation(); go(); } }, ku = (ev) => { if (ev.code === "Space") { ev.preventDefault(); up(); } }; b.onpointerdown = (ev) => { ev.preventDefault(); go(); }; b.oncontextmenu = (ev) => ev.preventDefault(); addEventListener("pointerup", up); addEventListener("pointercancel", up); addEventListener("keydown", kd, true); addEventListener("keyup", ku, true);
    const run = () => { if (!on) return; if (!b.isConnected) return end(null); E.mark(Math.min(1, p())); if (p() > 1.08 || now() - t0 > 12000) return end(0.4); requestAnimationFrame(run); }; requestAnimationFrame(run);
  }) };

  /* speed: a sandbag on a rope comes in high or low */
  X.agi = { n: 6, tx: "A sandbag swings at you. Duck under the high ones. Jump over the low ones.", play: async (E, i) => {
    const low = R() < 0.5 ? 1 : 0, T = 1.45 - i * 0.13; const s0 = now();
    E.d.over = (c, cv) => { const q = Math.min(1.5, (now() - s0) / 1000 / T), h = cv.height, x = cv.width * (1.02 - q * 0.62), y = low ? h * 0.83 : h * 0.33, k = h / 330; c.save(); c.strokeStyle = "#6b4a26"; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(cv.width * 0.7, -10); c.lineTo(x, y - 24 * k); c.stroke(); c.fillStyle = "rgba(40,18,6,.28)"; c.beginPath(); c.ellipse(x, h * 0.95, 26 * k, 5 * k, 0, 0, 7); c.fill(); c.translate(x, y); c.rotate((0.5 - q) * 0.5); c.fillStyle = "#b08a52"; c.beginPath(); c.moveTo(-10 * k, -26 * k); c.quadraticCurveTo(-32 * k, 0, -20 * k, 25 * k); c.quadraticCurveTo(0, 34 * k, 20 * k, 25 * k); c.quadraticCurveTo(32 * k, 0, 10 * k, -26 * k); c.fill(); c.fillStyle = "rgba(60,30,8,.3)"; c.beginPath(); c.ellipse(9 * k, 6 * k, 10 * k, 20 * k, 0, 0, 7); c.fill(); c.strokeStyle = "#5a3a1a"; c.lineWidth = 4 * k; c.beginPath(); c.moveTo(-11 * k, -24 * k); c.lineTo(11 * k, -24 * k); c.stroke(); c.restore(); };
    const v = await answer(E, [["Duck", "S"], ["Jump", "W"]], (t) => (t > T ? { i: -1, t } : null)); if (!v) return null; const gone = v.t / T, ok = v.i === low; E.d.pose = ok ? (low ? { st: "attack", mv: "slash", w: 0.4, a: 0.3, r: 0.3, t: 0.1, lift: 1 } : { does: "squat" }) : { st: "hurt", t: 0.1 }; await GL.Talk.wait(ok ? Math.max(120, (T - v.t) * 700) : 260); E.d.pose = null; E.d.over = null; return !ok ? 0.4 : gone < 0.55 ? 1.6 : 1.15;
  } };

  /* technique: hit the mark before the ring closes */
  const AT = [0.32, 0.56, 0.84]; X.tec = { n: 6, tx: "Marks light up on the post. Hit each one before its ring closes. Tap the mark itself, or use the buttons.", play: async (E, i) => {
    const k = Math.floor(R() * 3), T = 1.5 - i * 0.13, s0 = now(); E.d.over = (c, cv) => { const q = Math.min(1, (now() - s0) / 1000 / T), h = cv.height, x = cv.width * 0.66, y = h * AT[k], u = h / 330; c.fillStyle = "#c33b26"; c.beginPath(); c.arc(x, y, 15 * u, 0, 7); c.fill(); c.fillStyle = "#f7e9c4"; c.beginPath(); c.arc(x, y, 8 * u, 0, 7); c.fill(); c.fillStyle = "#c33b26"; c.beginPath(); c.arc(x, y, 3.4 * u, 0, 7); c.fill(); ring(c, x, y, (15 + (1 - q) * 46) * u, q > 0.6 ? "#c33b26" : "#e8bc4a", 5 * u); };
    const v = await answer(E, [["Head", "1"], ["Body", "2"], ["Leg", "3"]], (t) => (t > T ? { i: -1, t } : null), (ev) => { const r = E.cv.getBoundingClientRect(), y = (ev.clientY - r.top) / r.height; return AT.reduce((b, a, j) => (Math.abs(a - y) < Math.abs(AT[b] - y) ? j : b), 0); }); E.d.over = null; if (!v) return null; if (v.i !== k) return 0.4; E.hit(); return v.t / T < 0.55 ? 1.6 : v.t / T < 0.85 ? 1.15 : 0.9;
  } };

  /* showmanship: remember the sequence */
  const FL = [["Salute", "1", { st: "win", t: 2 }], ["Stretch", "2", { does: "stretch", bare: 1 }], ["Bow", "3", { does: "squat" }]]; X.cha = { n: 3, tx: "Watch the flourishes, then repeat them in the same order.", play: async (E, i) => {
    const seq = []; for (let j = 0; j < i + 2; j++) seq.push(Math.floor(R() * 3)); const show = async (j, ms) => { E.d.pose = FL[j][2]; const b = E.tact.children[j]; if (b) b.classList.add("lit"); GL.Audio.play("click"); await GL.Talk.wait(ms); E.d.pose = null; if (b) b.classList.remove("lit"); await GL.Talk.wait(130); }; E.tact.innerHTML = FL.map(([n, k]) => `<button class="btn" disabled>${n} <kbd>${k}</kbd></button>`).join(""); E.msg.textContent = "Watch."; await GL.Talk.wait(350); for (const j of seq) { if (!E.cv.isConnected) return null; await show(j, 520); } E.msg.textContent = "Now you."; let ok = 0;
    for (const j of seq) { const v = await answer(E, FL.map((f) => [f[0], f[1]]), (t) => (t > 6 ? { i: -1, t } : null)); if (!v) return null; if (v.i !== j) { E.d.pose = null; return ok / seq.length > 0.5 ? 0.7 : 0.4; } ok++; await show(j, 230); } return i ? 1.6 : 1.4;
  } };
})(globalThis.GL);
