/* Gladiator · ui/drills.js: five ways to sweat. Each drill is its own small game, played with one or three buttons, on glass
   or on keys. A round resolves to its quality, 0.4 (hopeless) to 1.6 (perfect), or to null when the page has gone.
   What it looks like is up to the stage (ui/train.js): E.d.act(name, seconds) moves the fighter, E.d.over draws in the yard. */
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
  const K = GL.LudusArt, ring = (c, x, y, r, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); };

  /* strength: hold to lift, let go in the gold */
  X.str = { n: 5, bar: 1, tx: "Hold the button to lift the double-weight sword. Let go in the gold.", play: (E, i) => new Promise((res) => {
    const w = 0.105 - i * 0.008, c = 0.5 + R() * 0.38, sp = 0.62 + i * 0.07; E.zone(c, w); E.mark(0); E.tact.innerHTML = '<button class="btn gold hold">Hold <kbd>Space</kbd></button>'; const b = E.tact.firstChild; let on = 1, from = 0; const t0 = now();
    const end = (g) => { if (!on) return; on = 0; removeEventListener("keydown", kd, true); removeEventListener("keyup", ku, true); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); b.disabled = true; res(g); };
    const go = () => { if (from || !on) return; from = now(); b.classList.add("down"); E.d.act("lift", 30); GL.Audio.play("lift"); }, p = () => (from ? ((now() - from) / 1000) * sp : 0);
    const up = () => { if (!from || !on) return; const o = Math.abs(p() - c) / w; end(o < 0.35 ? 1.6 : o < 1 ? 1.15 : o < 1.9 ? 0.7 : 0.4); };
    const kd = (ev) => { if (ev.code === "Space") { ev.preventDefault(); ev.stopPropagation(); go(); } }, ku = (ev) => { if (ev.code === "Space") { ev.preventDefault(); up(); } }; b.onpointerdown = (ev) => { ev.preventDefault(); go(); }; b.oncontextmenu = (ev) => ev.preventDefault(); addEventListener("pointerup", up); addEventListener("pointercancel", up); addEventListener("keydown", kd, true); addEventListener("keyup", ku, true);
    const run = () => { if (!on) return; if (!b.isConnected) return end(null); E.mark(Math.min(1, p())); E.d.v = Math.min(1, p()); E.d.near = Math.abs(p() - c) / w < 1; if (p() > 1.08 || now() - t0 > 12000) return end(0.4); requestAnimationFrame(run); }; requestAnimationFrame(run);
  }) };

  /* speed: a sandbag on a rope comes in high or low */
  X.agi = { n: 6, tx: "A sandbag swings at you. Duck under the high ones. Jump over the low ones.", play: async (E, i) => {
    const low = R() < 0.5 ? 1 : 0, T = 1.45 - i * 0.13; const s0 = now();
    const me = { stop: 0 }; E.d.bag = me; E.d.over = (c, V) => { if (E.d.bag !== me && !me.stop) return; const t = me.stop || (now() - s0) / 1000 / T, back = me.stop ? Math.min(1, (now() - me.at) / 520) : 0, q = Math.min(2.2, t) - back * 0.35, far = Math.max(150, V.right - V.x + 40), x = V.x + (1 - q) * far, y = low ? -30 : -150; if (q > 2.1 || (me.stop && back >= 1)) return; K.bag(c, V.x + 96, x, y, (0.5 - q) * 0.5 + Math.sin(back * 9) * 0.3 * (1 - back)); };
    const v = await answer(E, [["Duck", "S"], ["Jump", "W"]], (t) => (t > T ? { i: -1, t } : null)); if (!v) return null; const gone = v.t / T, ok = v.i === low; const left = Math.max(0, T - v.t); GL.Audio.play("creak"); if (ok) { E.d.act(low ? "jump" : "duck", left + 0.24, left); await GL.Talk.wait(left * 1000 + 90); GL.Audio.play("whoosh"); } else { if (v.i >= 0) E.d.act(low ? "duck" : "jump", left + 0.1, left); await GL.Talk.wait(left * 1000); me.stop = 1; me.at = now(); E.d.act("hurt", 0.7); E.d.fx("bag", low ? -30 : -140); } return !ok ? 0.4 : gone < 0.55 ? 1.6 : 1.15;
  } };

  /* technique: hit the mark before the ring closes */
  const AT = (X.AT = [-150, -106, -46]); X.tec = { n: 6, tx: "Marks light up on the post. Hit each one before its ring closes. Tap the mark itself, or use the buttons.", play: async (E, i) => {
    const k = Math.floor(R() * 3), T = 1.5 - i * 0.13, s0 = now(); E.d.over = (c, V) => { const q = Math.min(1, (now() - s0) / 1000 / T), x = V.tx - 8, y = AT[k]; for (const [z, col] of [[14, "#a92c1c"], [9.4, "#f7e9c4"], [4.4, "#a92c1c"]]) { c.fillStyle = col; c.beginPath(); c.arc(x, y, z, 0, 7); c.fill(); } ring(c, x, y, 14, "rgba(255,226,150,.9)", 1.6); ring(c, x, y, 14 + (1 - q) * 34, "rgba(40,14,4,.45)", 6); ring(c, x, y, 14 + (1 - q) * 34, q > 0.6 ? "#e0482c" : "#ffd268", 3.6); };
    const v = await answer(E, [["Head", "1"], ["Body", "2"], ["Leg", "3"]], (t) => (t > T ? { i: -1, t } : null), (ev) => { const y = E.d.at(ev)[1]; return AT.reduce((b, a, j) => (Math.abs(a - y) < Math.abs(AT[b] - y) ? j : b), 0); }); E.d.over = null; if (!v) return null; if (v.i !== k) { E.d.act("miss", 0.55); return 0.4; } E.d.mark = k; E.hit(v.t / T < 0.55 ? 1.6 : 1.15); return v.t / T < 0.55 ? 1.6 : v.t / T < 0.85 ? 1.15 : 0.9;
  } };

  /* showmanship: remember the sequence */
  const FL = [["Salute", "1", "salute"], ["Stretch", "2", "stretch"], ["Bow", "3", "bow"]]; X.cha = { n: 3, tx: "Watch the flourishes, then repeat them in the same order.", play: async (E, i) => {
    const seq = []; for (let j = 0; j < i + 2; j++) seq.push(Math.floor(R() * 3)); const show = async (j, ms) => { E.d.act(FL[j][2], ms / 1000 + 0.1); const b = E.tact.children[j]; if (b) b.classList.add("lit"); GL.Audio.play(j === 0 ? "draw" : j === 1 ? "whoosh" : "cloth"); await GL.Talk.wait(ms); if (b) b.classList.remove("lit"); await GL.Talk.wait(130); }; E.tact.innerHTML = FL.map(([n, k]) => `<button class="btn" disabled>${n} <kbd>${k}</kbd></button>`).join(""); E.msg.textContent = "Watch."; await GL.Talk.wait(350); for (const j of seq) { if (!E.cv.isConnected) return null; await show(j, 520); } E.msg.textContent = "Now you."; let ok = 0;
    for (const j of seq) { const v = await answer(E, FL.map((f) => [f[0], f[1]]), (t) => (t > 6 ? { i: -1, t } : null)); if (!v) return null; if (v.i !== j) { E.d.act("hurt", 0.4); return ok / seq.length > 0.5 ? 0.7 : 0.4; } ok++; await show(j, 230); } return i ? 1.6 : 1.4;
  } };
})(globalThis.GL);
