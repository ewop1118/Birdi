/* Gladiator · combat/view.js: draws a bout and reads the controls. The engine decides everything; this makes it felt.
   Fight.run(cfg, meta) resolves with {g, out, verdict}. */
(function (GL) {
  "use strict";
  const U = GL.U, P = GL.P, Rig = GL.Rig, E = GL.Engine, sh = Rig.sh, clamp = U.clamp, lerp = U.lerp, F = (GL.Fight = {}), VH = 720, GY0 = 468, GY1 = 662;
  let cv, c, g, meta, raf = 0, last = 0, acc = 0, W = 1280, scale = 1, T = 0, cam, parts, trails, layers, done, phase, shakeV, flash, slow, verdictT, keys = {}, press = null, touch = { x: 0, z: 0, block: false }, human, callouts, lowFps = 0, frames = 0, theme, room = { l: 0, r: 1280, t: 90, b: 720, feet: 605 };
  const COLS = ["#8a3b2a", "#e2d6bc", "#5a7a6a", "#b07a3a", "#6b4a66", "#c9a86a", "#4a5a78", "#a3563a"];

  /* ---- arena layers, painted once per bout ---- */
  function build(style, th) {
    const L = {}, night = th === "night", rain = th === "rain", LW = 2000, small = style === "wood" || style === "yard"; P.seed(41);
    const sky = P.canvas(1500, 460), k = sky.getContext("2d");
    P.sky(k, 1500, 460, night ? ["#060814", "#141a38", "#3a2438"] : rain ? ["#3d4650", "#6d7880", "#98a09c"] : th === "myth" ? ["#3b2a5a", "#a3505a", "#f6b060"] : ["#4379ad", "#9fc4cf", "#f5e2b6"]);
    if (night) { k.fillStyle = "#fff"; for (let i = 0; i < 120; i++) { k.globalAlpha = P.r(0.2, 0.9); k.fillRect(P.r(0, 1500), P.r(0, 240), 1.5, 1.5); } k.globalAlpha = 1; P.glow(k, 1150, 80, 120, "rgba(230,235,255,.6)"); k.fillStyle = "#f0efe2"; k.beginPath(); k.arc(1150, 80, 22, 0, 7); k.fill(); } else P.clouds(k, 1500, 30, 130, rain ? "#59626a" : "#fff6e4", rain ? 30 : 9);
    if (small) { P.vesuvius(k, 1000, 330, 420, 160, night ? "#10142a" : "#8094a6"); P.hills(k, 1500, 320, 14, night ? "#0e1222" : "#7c8a60", 460); for (let i = 0; i < 9; i++) P.cypress(k, 60 + i * 175, 350, P.r(90, 150), night ? "#0d1210" : "#2b3c24"); }
    L.sky = sky;
    /* stands */
    const st = P.canvas(LW, 420), s = st.getContext("2d"), stone = style === "flavian" ? "#d9ccb0" : style === "stone" ? "#b8a078" : "#7a5230", rows = small ? 4 : 7, top = small ? 210 : 74; L.rows = []; const rh = (396 - top) / rows;
    if (style === "yard") { P.plaster(s, 0, 210, LW, 190, "#c99a58", "#7a2318"); P.roof(s, 0, 215, LW, 40, 0); for (let i = 0; i < 16; i++) P.column(s, 40 + i * 128, 402, 176, 26, { lower: "#8d2c1d" }); }
    else {
      if (!small) { for (let i = 0; i < 26; i++) P.column(s, 20 + i * 80, top, 62, 15, { col: stone }); s.fillStyle = sh(stone, 0.05); s.fillRect(0, 2, LW, 14); if (!night && !rain) { s.fillStyle = "rgba(230,214,180,.95)"; for (let i = 0; i < 13; i++) { s.fillStyle = i % 2 ? "rgba(138,40,30,.95)" : "rgba(236,222,190,.95)"; s.beginPath(); s.moveTo(i * 160, 0); s.lineTo(i * 160 + 160, 0); s.lineTo(i * 160 + 150, 30); s.quadraticCurveTo(i * 160 + 80, 48, i * 160 + 10, 30); s.fill(); } } }
      for (let i = 0; i < rows; i++) { const y = top + i * rh; s.fillStyle = P.lin(s, 0, y, 0, y + rh, [sh(stone, -0.12 - (rows - i) * 0.025), sh(stone, -0.4)]); s.fillRect(0, y, LW, rh + 1); s.fillStyle = sh(stone, 0.16); s.fillRect(0, y, LW, 3); s.fillStyle = "rgba(30,14,5,.3)"; s.fillRect(0, y + 3, LW, 7); L.rows.push(y + rh * 0.86); }
      for (let i = 0; i < 11; i++) { const x = 90 + i * 186; s.fillStyle = sh(stone, -0.2); s.beginPath(); s.moveTo(x - 9, top); s.lineTo(x + 9, top); s.lineTo(x + 15, 396); s.lineTo(x - 15, 396); s.fill(); for (let y = top; y < 396; y += 9) { s.fillStyle = "rgba(20,8,2,.25)"; s.fillRect(x - 14, y, 28, 2); } }
      if (!small) { s.fillStyle = sh(stone, 0.08); s.fillRect(870, 236, 260, 164); P.column(s, 884, 330, 130, 20, { rich: 1 }); P.column(s, 1116, 330, 130, 20, { rich: 1 }); s.fillStyle = "#5b1838"; s.beginPath(); s.moveTo(862, 206); s.lineTo(1138, 206); s.lineTo(1122, 240); s.quadraticCurveTo(1000, 262, 878, 240); s.fill(); s.strokeStyle = "#e8d28a"; s.lineWidth = 3; s.stroke(); P.roof(s, 862, 204, 276, 30, 6); s.fillStyle = "#3a1626"; s.fillRect(896, 262, 208, 66); [["#efe6d2", 960], ["#5b1838", 1000], ["#d8c8a4", 1044], ["#7b2a22", 1082]].forEach(([q, x]) => P.folk(s, x, 330, 58, q)); Rig.emblem(s, "laurel", 1000, 354, 15, "#8a6a2a"); }
    }
    s.fillStyle = P.lin(s, 0, 0, 0, 400, night ? ["rgba(8,8,30,.72)", "rgba(12,8,24,.5)"] : rain ? ["rgba(40,50,60,.4)", "rgba(30,36,44,.3)"] : ["rgba(30,14,6,.24)", "rgba(20,8,2,.04)"]); s.globalCompositeOperation = "source-atop"; s.fillRect(0, 0, LW, 420); s.globalCompositeOperation = "source-over"; L.stands = st;
    /* crowd sheets: seated and arms up */
    L.crowd = []; if (style !== "yard") for (let i = 0; i < 4; i++) L.crowd.push([0, 1].map((up) => { const q = P.canvas(LW / 10, 40), x = q.getContext("2d"), z = U.make(i * 91 + 7); for (let n = 0; n < 15; n++) { const px = 7 + n * 13.3 + z() * 4, py = 21 + z() * 4, col = COLS[Math.floor(z() * 8)], sk = GL.SKINS[Math.floor(z() * 5)]; if (z() < 0.08) { z(); continue; } x.fillStyle = sh(col, night ? -0.5 : -0.12); x.beginPath(); x.moveTo(px - 6.4, 40); x.quadraticCurveTo(px - 7, py + 5, px, py + 4); x.quadraticCurveTo(px + 7, py + 5, px + 6.4, 40); x.fill(); x.strokeStyle = sh(sk, night ? -0.5 : -0.15); x.lineWidth = 2.6; x.lineCap = "round"; if (up && z() < 0.8) { x.beginPath(); x.moveTo(px - 5, py + 8); x.lineTo(px - 8, py - 9); x.moveTo(px + 5, py + 8); x.lineTo(px + 8 - z() * 4, py - 10); x.stroke(); } x.fillStyle = sh(sk, night ? -0.5 : -0.05); x.beginPath(); x.arc(px, py - 1, 4.4, 0, 7); x.fill(); x.fillStyle = "#2a1a10"; x.beginPath(); x.arc(px, py - 2, 4.4, 3.3, 6.1); x.fill(); } return q; }));
    /* podium wall */
    const wl = P.canvas(LW, 124), w = wl.getContext("2d"); if (style === "yard") { w.fillStyle = "#b98a50"; w.fillRect(0, 14, LW, 110); w.fillStyle = "rgba(60,28,8,.28)"; w.fillRect(0, 14, LW, 9); } else { if (style === "wood") { for (let x = 0; x < LW; x += 34) { w.fillStyle = sh("#6e4524", +P.r(-0.25, 0.1).toFixed(2)); w.fillRect(x, 8, 32, 116); } w.fillStyle = "#4b2c15"; w.fillRect(0, 26, LW, 10); w.fillRect(0, 92, LW, 10); } else P.blocks(w, 0, 6, LW, 118, 30, style === "flavian" ? "#c9b48c" : "#9c8156"); w.fillStyle = sh(stone, 0.12); w.fillRect(0, 0, LW, 9); w.fillStyle = "rgba(20,8,2,.4)"; w.fillRect(0, 9, LW, 5);
      for (let i = 0; i < 9; i++) { const x = 120 + i * 220, D = GL.HOUSES[(i * 3 + 2) % GL.HOUSES.length]; if (i % 4 === 2) { P.arch(w, x + 100, 124, 84, 104, { in: "#120906", col: sh(stone, -0.1)[0] === "#" ? stone : "#b8a078", t: 12, n: 9 }); w.strokeStyle = "#3a2c22"; w.lineWidth = 5; for (let j = 0; j < 5; j++) { w.beginPath(); w.moveTo(x + 68 + j * 16, 30); w.lineTo(x + 68 + j * 16, 124); w.stroke(); } } else P.banner(w, x + 100, 18, 38, 82, D.col, D.col2, D.beast); }
      if (night) { w.globalCompositeOperation = "source-atop"; w.fillStyle = "rgba(10,8,30,.55)"; w.fillRect(0, 0, LW, 124); w.globalCompositeOperation = "source-over"; } }
    L.wall = wl; L.torch = night ? [110, 330, 550, 770, 990, 1210, 1430, 1650, 1870] : [];
    /* sand, drawn wide; also receives blood and scuffs */
    const gr = P.canvas(1900, 300), q = gr.getContext("2d"), base = rain ? ["#8a7350", "#5a4630"] : night ? ["#7a5f48", "#3f2c22"] : ["#e0bf88", "#b98a50"]; q.fillStyle = P.lin(q, 0, 0, 0, 300, base); q.fillRect(0, 0, 1900, 300); for (let i = 0; i < 2600; i++) { const y = P.r(0, 300); q.fillStyle = P.rnd() < 0.5 ? "rgba(255,238,200,.16)" : "rgba(70,38,12,.14)"; q.fillRect(P.r(0, 1900), y, P.r(2, 6 + y * 0.09), P.r(0.7, 1.6)); } for (let i = 0; i < 26; i++) { q.strokeStyle = "rgba(80,45,15,.1)"; q.lineWidth = P.r(1, 4); q.beginPath(); const y = P.r(20, 290), x = P.r(0, 1800); q.moveTo(x, y); q.quadraticCurveTo(x + 90, y + P.r(-10, 10), x + P.r(120, 260), y + P.r(-6, 6)); q.stroke(); } q.fillStyle = P.lin(q, 0, 0, 0, 60, ["rgba(20,8,2,.5)", "rgba(20,8,2,0)"]); q.fillRect(0, 0, 1900, 60); if (rain) for (let i = 0; i < 20; i++) { q.fillStyle = "rgba(170,190,200,.2)"; q.beginPath(); q.ellipse(P.r(0, 1900), P.r(60, 290), P.r(30, 90), P.r(4, 11), 0, 0, 7); q.fill(); } L.ground = gr; L.deep = base[1]; L.gx = q; L.small = small; L.style = style;
    return L;
  }
  const gy = (z) => lerp(GY0, GY1, z / g.D), gs = (z) => lerp(0.9, 1.12, z / g.D), wx = (x, z) => x * lerp(0.97, 1.03, z / g.D);

  /* ---- particles ---- */
  const add = (o) => { if (parts.length < (GL.set.q ? 170 : 70)) parts.push({ t: 0, ...o }); };
  const R = Math.random, burst = (x, y, z, n, col, sp, life, sz, gr = 500) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = sp * (0.3 + R()); add({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.5, life: life * (0.5 + R()), col, sz: sz * (0.5 + R()), gr, k: "dot" }); } };
  const dust = (x, z, n) => { for (let i = 0; i < n; i++) add({ x: x + (R() - 0.5) * 30, y: gy(z) - 3, z, vx: (R() - 0.5) * 70, vy: -12 - R() * 26, life: 0.5 + R() * 0.5, sz: 7 + R() * 12, k: "dust" }); };
  const call = (c1, t, col, big) => callouts.push({ x: c1.x, z: c1.z, t: 0, s: t, col, big });
  const shake = (v) => { if (GL.set.shake) shakeV = Math.min(16, shakeV + v); };
  function stain(x, z, r) { if (!GL.set.blood || meta.blunt) return; const q = layers.gx, sx = wx(x, z) + 200, sy = (gy(z) - GY0 + 34) * 1.0; q.fillStyle = "rgba(112,18,8," + (0.25 + R() * 0.3) + ")"; for (let i = 0; i < 5; i++) { q.beginPath(); q.ellipse(sx + (R() - 0.5) * r * 3, sy + (R() - 0.5) * r, r * (0.3 + R() * 0.7), r * 0.28 * (0.4 + R()), 0, 0, 7); q.fill(); } }

  function onEvent(e) {
    const A = GL.Audio.play;
    switch (e.n) {
      case "swing": A(e.mv.hv || e.c.sp ? "heavy" : "swing"); if (e.c.beast) A("roar"); break;
      case "hit": { const y = gy(e.z) - 104; flash = Math.max(flash, e.crit ? 0.3 : 0); A(meta.blunt ? "wood" : e.crit ? "crit" : e.metal ? "crash" : "cut"); shake(e.crit ? 9 : e.heavy ? 7 : 3); if (GL.set.blood && !meta.blunt) { burst(e.x, y, e.z, e.crit ? 16 : 7, "#8f1a0c", 170, 0.5, 4.5); if (e.dmg > 5) stain(e.x + e.a.face * 20, e.z, 5 + e.dmg * 0.4); } if (e.metal || meta.blunt) burst(e.x, y, e.z, 6, meta.blunt ? "#e8cf9a" : "#ffe9a8", 230, 0.25, 2.6, 200); add({ k: "ring", x: e.x, y, z: e.z, life: 0.2, sz: e.crit ? 62 : e.heavy ? 48 : 30, col: e.crit ? "255,210,120" : "255,245,220" }); if (e.a === human || e.d === human || human === null) callouts.push({ x: e.d.x + (R() - 0.5) * 30, z: e.d.z, t: 0, s: String(Math.max(1, Math.round(e.dmg))), col: e.d === human ? "#ff9d86" : e.crit ? "#ffd75e" : "#fff4dc", big: e.crit || e.heavy ? 1 : 0, num: 1 }); if (e.rip) call(e.a, "Riposte", "#ffd75e"); else if (e.counter && e.a === human) call(e.a, "Counter", "#ffd75e"); if (e.crit) slow = Math.max(slow, 0.16); break; }
      case "block": A("clang"); shake(e.heavy ? 5 : 2); burst(e.x, gy(e.z) - 104, e.z, 6, "#ffe0a0", 200, 0.22, 2.4, 300); break;
      case "parry": A("parry"); shake(6); burst(e.x, gy(e.z) - 108, e.z, 18, "#fff3c4", 340, 0.4, 3, 260); add({ k: "ring", x: e.x, y: gy(e.z) - 108, z: e.z, life: 0.3, sz: 74, col: "255,230,150" }); call(e.d, "Parry", "#ffe27a", 1); slow = Math.max(slow, 0.22); if (e.d === human) A("gasp"); break;
      case "break": A("crash"); shake(8); burst(e.x, gy(e.z) - 100, e.z, 12, "#d8b070", 260, 0.4, 4); call(e.d, "Guard broken", "#ff9d86", 1); break;
      case "evade": call(e.c, "Dodge", "#bfe3d6"); break; case "dodge": A("dodge"); dust(e.c.x, e.c.z, 5); break;
      case "throw": A("net"); break; case "netted": A("net"); call(e.c, "Netted", "#e8d8a8", 1); break; case "free": dust(e.c.x, e.c.z, 5); break;
      case "special": A("horn"); call(e.c, GL.CLASSES[e.c.st.cls].special.name, "#ffcf5a", 1); slow = Math.max(slow, 0.18); break;
      case "wound": call(e.c, { arm: "Arm wounded", legs: "Leg wounded", head: "Dazed", torso: "Ribs hurt" }[e.zone], "#ff8a70", 1); A("gasp"); break;
      case "taunted": A("cheer"); break; case "gift": A("cheer"); call(e.c, "Roses from the stands", "#ffb8a8", 1); for (let i = 0; i < 26; i++) add({ k: "petal", x: e.c.x + (R() - 0.5) * 240, y: gy(e.c.z) - 330 - R() * 90, z: e.c.z, vx: (R() - 0.5) * 40, vy: 90 + R() * 50, life: 2.4, sz: 4 + R() * 3, col: R() < 0.7 ? "#c3301f" : "#f0d6c0", gr: 0 }); break;
      case "down": A("down"); shake(10); dust(e.c.x, e.c.z, 14); A("cheer"); break;
      case "wave": A("horn"); banner(g.waves.length ? "The gate opens again" : "The last of them"); break; case "tired": if (e.c === human) { call(human, "Exhausted", "#ff9d86"); A("bad"); } break; case "nofuror": if (e.c === human) A("bad"); break;
      case "begin": A("horn"); break;
      case "end": phase = "end"; verdictT = 0; slow = 1.2; A(e.w === 0 ? "win" : "lose"); A("cheer"); break;
    }
    if (["hit", "parry", "break", "netted"].includes(e.n)) g.excite = Math.min(1, g.excite + 0.05);
  }

  /* ---- drawing ---- */
  function fighter(f) {
    const x = wx(f.x, f.z), y = gy(f.z), s = gs(f.z), t = T + f.uid; f.spec = f.spec || (f.beast ? null : { ...Rig.spec({ ...f.src, wood: meta.blunt }, f.team) });
    if (f.spec && meta.theme === "myth" && !f.myth) { f.myth = 1; f.spec.col = f.team ? "#30455a" : "#7b1f3a"; f.spec.col2 = "#f0d080"; f.spec.hq = Math.max(f.spec.hq, 4); }
    c.fillStyle = "rgba(30,12,4,.36)"; c.beginPath(); c.ellipse(x + 8, y + 3, (f.state === "down" ? 56 : 44) * s * (f.beast ? 1.5 : 1), 9 * s, 0, 0, 7); c.fill();
    if (f === human) { c.strokeStyle = "rgba(255,214,120,.55)"; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y + 3, 40 * s, 10 * s, 0, 0, 7); c.stroke(); }
    c.save(); c.translate(x, y - f.y * s); c.scale(s * f.face, s);
    const st = f.end || f.state, base = { st, t: f.end ? f.endT : f.t, time: t, moving: f.moving, walk: f.walk, back: f.vx * f.face < 0, dur: f.dur, flinch: f.flinch };
    if (f.mv) { base.mv = f.mv.n; base.w = f.mv.w; base.a = f.mv.a; base.r = f.mv.r; }
    if (f.beast) { Rig.beast(c, f.beast, base); c.restore(); return; }
    const S = f.spec; f.gk = lerp(f.gk || 0, f.guard ? 1 : 0, 0.35);
    const pose = Rig.pose({ ...base, stance: S.stance, sty: S.sty, idle: T < 2.2 ? S.idle : 0, twin: S.twin, pole: S.pole, guard: f.gk > 0.05, guardK: f.gk, tired: f.stam < f.st.maxSt * 0.2 && f.state === "idle", seed: f.uid });
    const tip = Rig.draw(c, S, pose, { time: t, guard: f.guard, netOut: f.st.net && f.netCd > 0 });
    if (f.state === "netted") { c.strokeStyle = "rgba(226,206,150,.9)"; c.lineWidth = 1.3; c.beginPath(); for (let i = -4; i <= 4; i++) { c.moveTo(i * 10 - 6, -132 + Math.abs(i) * 7); c.quadraticCurveTo(i * 15, -70, i * 13, -4); } for (let j = 0; j < 7; j++) { c.moveTo(-34 - j * 3, -116 + j * 17); c.quadraticCurveTo(4, -100 + j * 18, 40 + j * 3, -116 + j * 17); } c.stroke(); }
    if (f.bleedT > 0 && GL.set.blood && R() < 0.2) add({ k: "dot", x: f.x + (R() - 0.5) * 14, y: y - 90, z: f.z, vx: 0, vy: 30, life: 0.5, col: "#8f1a0c", sz: 3.2, gr: 500 });
    c.restore();
    /* blade trail */
    const m = f.mv, live = f.state === "attack" && m.k !== "bash" && m.k !== "net" && f.t > m.w * 0.82 && f.t < m.w + m.a + 0.05, tr = trails.get(f) || []; if (live) { const w = (px, py) => [x + px * s * f.face, y - f.y * s + py * s]; tr.push([...w(tip.x, tip.y), ...w(tip.hx, tip.hy), 0]); if (tr.length > 9) tr.shift(); } else if (tr.length) tr.shift(); trails.set(f, tr);
    if (tr.length > 1) { for (let i = 1; i < tr.length; i++) { const a = tr[i - 1], b = tr[i], q = i / tr.length; c.fillStyle = f.sp ? "rgba(255,190,80," + q * 0.5 + ")" : "rgba(255,248,226," + q * 0.34 + ")"; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(b[2], b[3]); c.lineTo(a[2], a[3]); c.fill(); } }
    /* mark for allies and enemies in a crowded ring */
    if (E.alive(f) && g.list.length > 2 && f !== human) { c.fillStyle = f.team ? "#c33b26" : "#8fb8a0"; c.beginPath(); c.moveTo(x - 7, y - 196 * s); c.lineTo(x + 7, y - 196 * s); c.lineTo(x, y - 186 * s); c.fill(); if (f.team) { const w = 46; c.fillStyle = "rgba(20,8,4,.7)"; c.fillRect(x - w / 2, y - 207 * s, w, 5); c.fillStyle = "#c8452e"; c.fillRect(x - w / 2, y - 207 * s, (w * f.hp) / f.st.maxHp, 5); } }
    if (human && f === human.tgt && f.state === "attack" && f.mv.hv && f.t < f.mv.w) { c.fillStyle = "rgba(255,90,50," + (0.5 + 0.5 * Math.sin(T * 30)) + ")"; c.font = "800 34px Cinzel,serif"; c.textAlign = "center"; c.fillText("!", x, y - 200 * s); }
  }
  function draw(dt) {
    const H = cv.height / scale; c.setTransform(scale, 0, 0, scale, 0, 0); const z = cam.z, sx = (R() - 0.5) * shakeV, sy = (R() - 0.5) * shakeV; shakeV *= Math.pow(0.0009, dt);
    /* the view keeps the sand at the bottom whatever the window shape */
    /* the middle of the sand sits on the feet line, and the pair stands in the middle of the free space */
    const FY = 590, mid = (room.l + room.r) / 2, up = (room.feet / z), hw = Math.max(mid, W - mid) / z + 20; c.save(); c.translate(mid + sx, room.feet + sy); c.scale(z, z); c.translate(0, -FY);
    const px = cam.x - g.W / 2; const bx = (l, f) => -l / 2 - px * f;
    if (up > FY - 110) { c.fillStyle = layers.night ? "#0b0c22" : layers.rain ? "#566470" : "#4379ad"; c.fillRect(-hw, FY - up - 20, hw * 2, up - FY + 140); }
    const sw = Math.max(1500, hw * 2 + 260); c.drawImage(layers.sky, bx(sw, 0.12), -110, sw, 540); c.drawImage(layers.stands, bx(2000, 0.55), -16);
    if (layers.crowd.length) { const ex = g.excite, q = GL.set.q ? 1 : 2; for (let r = 0; r < layers.rows.length; r++) { const y = layers.rows[r] - 16 - 36, sc = 0.8 + r * 0.05; for (let i = 0; i < 10; i++) { const x = bx(2000, 0.55) + i * 200; if (x > hw || x < -hw - 200) continue; if (!layers.small && r > layers.rows.length - 4 && (i === 4 || i === 5)) { if (r < layers.rows.length) { const sh2 = layers.crowd[(i + r) % 4][0]; c.drawImage(sh2, 0, 0, i === 4 ? 66 : 200, 40, i === 4 ? x : x + 134, y + 2, 66, 40); } continue; } const wv = Math.sin(T * (4 + ex * 7) + i * 1.3 + r * 0.8), up = ex > 0.45 + ((i * 7 + r * 3) % 5) * 0.09 ? 1 : 0; void q; c.drawImage(layers.crowd[(i * 3 + r) % 4][up], x, y - Math.max(0, wv) * ex * 9, 200, 40 * (0.92 + sc * 0.08)); } } }
    c.drawImage(layers.wall, bx(2000, 0.86), 384 - 16 + 2); (layers.torch || []).forEach((tx) => P.flame(c, bx(2000, 0.86) + tx, 372, 1.15, T));
    c.translate(-cam.x, 0); c.drawImage(layers.ground, -200, GY0 - 34 + (layers.style === "yard" ? -16 : 0), 1900, 300); { const gy = GY0 + 262 + (layers.style === "yard" ? -16 : 0); c.fillStyle = layers.deep; c.fillRect(-900, gy, 3300, 1200); }
    const L = g.list.slice().sort((a, b) => (E.alive(a) ? 1 : 0) - (E.alive(b) ? 1 : 0) || a.z - b.z); L.forEach(fighter);
    for (const n of g.shots) { const x = wx(n.x, n.z), y = gy(n.z) - 104 + n.t * 60, r = 24 + n.t * 60; c.strokeStyle = "#e2ce96"; c.lineWidth = 1.5; c.save(); c.translate(x, y); c.rotate(n.t * 9 * n.face); c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.7); } for (let k = 1; k < 4; k++) { c.moveTo((r * k) / 3, 0); c.ellipse(0, 0, (r * k) / 3, (r * k * 0.7) / 3, 0, 0, 6.28); } c.stroke(); c.fillStyle = "#6c6f74"; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r * 0.7, 2.6, 0, 7); c.fill(); } c.restore(); }
    for (const p of parts) { p.t += dt; const q = 1 - p.t / p.life; if (q <= 0) continue; if (p.k !== "ring") { p.x += p.vx * dt; p.y += p.vy * dt; if (p.gr) p.vy += p.gr * dt; } const x = wx(p.x, p.z || 100); if (p.k === "dust") { c.fillStyle = "rgba(214,180,128," + q * 0.34 + ")"; c.beginPath(); c.arc(x, p.y, p.sz * (1.6 - q * 0.7), 0, 7); c.fill(); } else if (p.k === "ring") { c.strokeStyle = "rgba(" + p.col + "," + q + ")"; c.lineWidth = 4 * q + 0.5; c.beginPath(); c.arc(x, p.y, p.sz * (1.1 - q * 0.8), 0, 7); c.stroke(); } else { const fl = gy(p.z || 100) + 2; if (p.y > fl) { p.y = fl; p.vx *= 0.5; p.vy = 0; } c.globalAlpha = Math.min(1, q * 2); c.fillStyle = p.col; c.beginPath(); if (p.k === "petal") c.ellipse(x + Math.sin(p.t * 5 + p.sz) * 8, p.y, p.sz, p.sz * 0.6, p.t * 3, 0, 7); else c.arc(x, p.y, p.sz * (0.4 + q * 0.6), 0, 7); c.fill(); c.globalAlpha = 1; } }
    parts = parts.filter((p) => p.t < p.life);
    c.textAlign = "center"; for (const o of callouts) { o.t += dt; const q = o.t / (o.num ? 0.8 : 1.1), y = gy(o.z) - 178 - U.outQ(Math.min(1, q)) * 40, s = o.big ? 27 : 20; c.globalAlpha = clamp(2 - q * 2, 0, 1); c.font = "800 " + s * (q < 0.12 ? 1.3 : 1) + "px Cinzel,serif"; c.lineWidth = 5; c.strokeStyle = "rgba(30,12,6,.85)"; c.lineJoin = "round"; c.strokeText(o.s, wx(o.x, o.z), y); c.fillStyle = o.col; c.fillText(o.s, wx(o.x, o.z), y); } c.globalAlpha = 1; callouts = callouts.filter((o) => o.t < 1.1);
    c.restore();
    if (theme === "night") { c.fillStyle = "rgba(10,8,34,.24)"; c.fillRect(0, 0, W, H); } if (theme === "rain") { c.strokeStyle = "rgba(200,215,225,.4)"; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 90; i++) { const x = (i * 97 + T * 300) % (W + 60) - 30, y = (i * 53 + T * 1100 + i * i) % H; c.moveTo(x, y); c.lineTo(x - 5, y + 20); } c.stroke(); }
    if (flash > 0) { c.fillStyle = "rgba(255,226,160," + flash * 0.5 + ")"; c.fillRect(0, 0, W, H); flash -= dt * 2.4; }
    if (human && human.hp < human.st.maxHp * 0.3 && E.alive(human)) { const a = 0.24 + 0.12 * Math.sin(T * 5), q = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.62); q.addColorStop(0, "rgba(130,10,0,0)"); q.addColorStop(1, "rgba(130,10,0," + a + ")"); c.fillStyle = q; c.fillRect(0, 0, W, H); }
    if (W > H) { if (layers.vig?.W !== W || layers.vig?.H !== H) { const q = P.canvas(W / 4, H / 4), d = q.getContext("2d"); d.scale(0.25, 0.25); P.vignette(d, W, H, 0.5); layers.vig = { W, H, q }; } c.drawImage(layers.vig.q, 0, 0, W, H); }
  }
  function camera(dt) {
    let focus = g.list.filter(E.alive); if (phase !== "fight" || !focus.length) focus = [g.list[0], g.list.find((f) => f.team === 1 && f.by === g.list[0]) || g.list.find((f) => f.team === 1)].filter(Boolean);
    const h = human && E.alive(human) ? human : focus[0]; let near = focus; if (focus.length > 3) near = [h, h.tgt || h]; let a = 1e9, b = -1e9; near.forEach((f) => { a = Math.min(a, f.x); b = Math.max(b, f.x); });
    const fw = room.r - room.l, span = b - a + (W > cv.height / scale ? 260 : 220), most = Math.min(phase === "end" ? 1.75 : 1.5, (room.feet - room.t) / 215); const zt = clamp(fw / span, Math.min(0.86, most), Math.max(0.6, most)); const half = fw / 2 / cam.z, xt = clamp((a + b) / 2, Math.min(g.W / 2, half - 170), Math.max(g.W / 2, g.W - half + 170)); const k = 1 - Math.pow(0.02, dt); cam.x = lerp(cam.x, xt, k); cam.z = lerp(cam.z, zt, k * 0.6); 
  }

  /* ---- controls ---- */
  const MAP = { KeyJ: "light", KeyK: "heavy", KeyU: "bash", KeyI: "special", KeyT: "taunt", Space: "dodge", KeyZ: "light", KeyX: "heavy", KeyC: "bash", KeyV: "special" };
  const gate = (e) => e.target && /INPUT|TEXTAREA/.test(e.target.tagName);
  function kd(e) { if (gate(e)) return; if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault(); keys[e.code] = 1; if (MAP[e.code] && !e.repeat) press = MAP[e.code]; if (e.code === "Escape" || e.code === "KeyP") F.pause(); }
  const ku = (e) => { delete keys[e.code]; };
  const blur = () => { keys = {}; touch.block = false; if (phase === "fight" && g && !F.paused && human) F.pause(true); };
  /* a quick swipe across the sand dodges that way */
  let swipe = null, sw = null; const sd = (e) => { if (e.pointerType === "touch" && e.target === cv) sw = [e.clientX, e.clientY, performance.now(), e.pointerId]; }, su = (e) => { if (!sw || e.pointerId !== sw[3]) return; const dx = e.clientX - sw[0], dy = e.clientY - sw[1], d = Math.hypot(dx, dy); if (d > 36 && performance.now() - sw[2] < 420 && human && phase === "fight") { swipe = [dx / d, dy / d]; press = "dodge"; } sw = null; }; addEventListener("pointerdown", sd); addEventListener("pointerup", su);
  function md(e) { if (e.target !== cv || e.pointerType === "touch") return; press = e.button === 2 ? null : "light"; if (e.button === 2) keys.Mouse2 = 1; if (e.button === 1) press = "heavy"; }
  const mu = (e) => { if (e.button === 2) delete keys.Mouse2; }, nomenu = (e) => { if (e.target === cv) e.preventDefault(); };
  const input = () => { const o = { mx: (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.x, mz: (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + touch.z, block: keys.KeyL || keys.ShiftLeft || keys.ShiftRight || keys.Mouse2 || touch.block, press }; if (swipe) { o.mx = swipe[0]; o.mz = swipe[1]; o.block = false; swipe = null; } press = null; return o; };
  F.press = (k) => { press = k; }; F.touch = touch;

  /* ---- HUD (DOM) ---- */
  let hud, el;
  const bar = (k, cls) => `<div class="fb ${cls}"><i id="${k}"></i><b id="${k}g"></b></div>`;
  function buildHud() {
    const foes = g.list.filter((x) => x.team === 1), me = g.list[0], card = (f, s) => `<div class="fc ${s}">${f.beast ? `<div class="por beast">${GL.icon("paw")}</div>` : GL.Portrait.img(f.src.id, "", GL.G.fighters[f.src.id] || f.src.id === "me" ? undefined : GL.Style.face(f.src))}<div class="fi"><div class="fn"><span>${U.esc(f.src ? GL.fname(f.src) : f.name)}</span><small>${f.beast ? "Beast" : GL.CLASSES[f.st.cls].name + ", level " + f.src.lvl}</small></div>${bar("hp" + s, "hp")}${bar("st" + s, "st")}${s === "me" ? bar("fu" + s, "fu") : ""}</div></div>`;
    hud.innerHTML = `<div class="ftop">${card(me, "me")}<div class="fmid"><div class="crowd"><span>Crowd</span><div class="cr"><i id="crI"></i></div></div><div id="fTime"></div></div><div id="foeCard">${card(foes[0], "foe")}</div></div><div id="fBan"></div>
      <div class="fbtn"><button data-f="pause" aria-label="Pause">${GL.icon("pause")}</button></div>
      ${human ? `<div class="fsk"><button data-f="light"><kbd>J</kbd>${GL.icon("sword")}Strike</button><button data-f="heavy"><kbd>K</kbd>${GL.icon("up")}Heavy</button><button data-f="block"><kbd>L</kbd>${GL.icon("shield")}Guard</button><button data-f="dodge"><kbd>Space</kbd>${GL.icon("arrow")}Dodge</button><button data-f="bash" id="kB"><kbd>U</kbd>${{ net: "Net", kick: "Kick", shield: "Bash" }[GL.CLASSES[human.st.cls].bash]}</button><button data-f="special" id="kS"><kbd>I</kbd>${GL.CLASSES[human.st.cls].special.name}</button><button data-f="taunt"><kbd>T</kbd>Taunt</button></div><div class="stick" id="stick"><i></i></div>` : `<div class="fsk coach"><span>From the box, you shout:</span>${[["press", "Press them"], ["wait", "Wait and counter"], ["tire", "Tire them out"], ["show", "Play to the crowd"], ["none", "Fight as you please"]].map(([k, t]) => `<button data-f="o:${k}" class="${k === "none" ? "on" : ""}">${t}</button>`).join("")}<button data-f="skip">Skip to the end</button></div>`}<div id="fOver"></div>`;
    el = {}; ["hpme", "hpmeg", "stme", "stmeg", "fume", "hpfoe", "hpfoeg", "stfoe", "crI", "fTime", "fBan", "fOver", "kB", "kS", "foeCard"].forEach((k) => { el[k] = document.getElementById(k); }); el.foe = foes[0]; F.card = card;
    const st = document.getElementById("stick"); if (st) { const mv = (e) => { const r = st.getBoundingClientRect(), x = clamp((e.clientX - r.left - r.width / 2) / (r.width / 2), -1, 1), y = clamp((e.clientY - r.top - r.height / 2) / (r.height / 2), -1, 1); touch.x = Math.abs(x) > 0.2 ? x : 0; touch.z = Math.abs(y) > 0.25 ? y : 0; st.firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; }; st.onpointerdown = (e) => { st.setPointerCapture(e.pointerId); st.on = 1; mv(e); }; st.onpointermove = (e) => { if (st.on) mv(e); }; st.onpointerup = st.onpointercancel = () => { st.on = 0; touch.x = touch.z = 0; st.firstElementChild.style.transform = ""; }; }
  }
  const setW = (e, v) => { const s = "scaleX(" + clamp(v, 0, 1).toFixed(3) + ")"; if (e && e.s !== s) { e.s = s; e.style.transform = s; } };
  function updHud() {
    const a = g.list[0]; let b = a.tgt && a.tgt.team === 1 ? a.tgt : el.foe; if (b !== el.foe) { el.foe = b; el.foeCard.innerHTML = F.card(b, "foe"); ["hpfoe", "hpfoeg", "stfoe"].forEach((k) => { el[k] = document.getElementById(k); }); }
    a.ghost = lerp(a.ghost ?? 1, a.hp / a.st.maxHp, 0.05); b.ghost = lerp(b.ghost ?? 1, b.hp / b.st.maxHp, 0.05);
    setW(el.hpme, a.hp / a.st.maxHp); setW(el.hpmeg, a.ghost); setW(el.stme, a.stam / a.st.maxSt); setW(el.stmeg, a.capSt / a.st.maxSt); setW(el.fume, a.furor / 100); setW(el.hpfoe, b.hp / b.st.maxHp); setW(el.hpfoeg, b.ghost); setW(el.stfoe, b.stam / b.st.maxSt); setW(el.crI, a.favor / 100);
    if (el.kS) el.kS.classList.toggle("rdy", human.furor >= human.st.spCost); if (el.kB && human.st.net) el.kB.classList.toggle("off", human.netCd > 0);
    const tx = g.cfg.touch ? (g.pts || [0, 0]).join(" – ") : g.wave > 1 || g.waves.length ? "Wave " + g.wave : Math.floor(g.t / 60) + ":" + String(Math.floor(g.t % 60)).padStart(2, "0"); if (el.tx !== tx) { el.tx = tx; el.fTime.textContent = tx; }
  }
  function banner(t, sub) { if (!el || !el.fBan) return; el.fBan.innerHTML = `<div class="ban"><b>${U.esc(t)}</b>${sub ? `<span>${U.esc(sub)}</span>` : ""}</div>`; clearTimeout(banner.t); banner.t = setTimeout(() => { if (el.fBan) el.fBan.innerHTML = ""; }, 2100); }

  const TUT = [[["Move with WASD or the arrow keys", "Slide the stick to move"], (h) => h.walk > 90 || Math.abs(h.x - g.W / 2 + 170) > 40], [["Press J to strike. Press it again to chain blows", "Tap Strike. Tap it again to chain blows"], (h) => h.stats.thrown >= 3], [["Hold L to raise your guard. Raise it late and you parry", "Hold Guard to raise your shield. Raise it late and you parry"], (h) => h.stats.block + h.stats.parry > 0], [["Space dodges. Hold a direction to choose where", "Tap Dodge. Push the stick to choose where"], (h) => h.stamD || h.stats.dodge > 0 || h.state === "dodge"], [["K is a heavy blow: slow, and it hurts. U breaks a raised guard", "Heavy is slow, and it hurts. The button above it breaks a raised guard"], (h) => h.kindMove === "heavy" || h.kindMove === "bash"], [["When the gold bar is ready, press I", "When the top right button glows gold, tap it"], () => false]];
  function tutorial() { if (!meta.tut || !human || !GL.set.hints) return; const i = meta.ti || 0; if (i >= TUT.length) return; const tc = GL.ui.touch() ? 1 : 0, sk = i + "." + tc; if (meta.shown !== sk) { meta.shown = sk; el.fBan.innerHTML = `<div class="tip">${TUT[i][0][tc]}</div>`; } if (TUT[i][1](human)) meta.ti = i + 1; }

  /* ---- loop ---- */
  function size() { const [w, h] = GL.ui.box(), d = Math.min(devicePixelRatio || 1, 2); let pw = Math.min(w * d, GL.set.q ? 1600 : 960); if (F.low) pw = Math.min(pw, 1000); cv.width = Math.round(pw); cv.height = Math.round((pw * h) / w); W = Math.max(h > w ? 720 : 940, VH * (w / h)); scale = cv.width / W; arrange(); }
  /* where the fight may happen: under the health bars, above or between the thumb controls. In the arena's own units. */
  function arrange() {
    const [w] = GL.ui.box(), u = W / w, H = cv.height / scale, tall = H > W, R0 = (s) => { const e = hud && hud.querySelector(s), r = e && e.getBoundingClientRect(); return r && r.width ? { l: r.left * u, r: r.right * u, t: r.top * u, b: r.bottom * u } : null; };
    const top = R0(".ftop"), st = R0("#stick"), pad = R0(".fsk"), t0 = top ? top.b : 90; room = { l: 0, r: W, t: t0, b: H, feet: H * 0.84 }; if (!pad) return;
    if (tall) { room.b = Math.min(pad.t, st ? st.t : H) - 14; room.feet = Math.min(room.b - 26, t0 + (room.b - t0) * 0.8); } else if (st) { if (H / u < 560) { room.l = Math.min(st.r + 10, W * 0.3); room.r = Math.max(pad.l - 10, W * 0.62); room.feet = H * 0.84; } else { room.feet = Math.min(H * 0.77, pad.t - 24); room.b = pad.t; } } else { room.b = pad.t; room.feet = Math.min(H * 0.84, pad.t - 20); }
  }
  function frame(now) {
    if (!done) return; raf = requestAnimationFrame(frame); let dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; if (F.paused) return;
    /* drop resolution once if this machine cannot keep up */
    frames++; if (dt > 0.03) lowFps++; if (frames === 240) { if (lowFps > 90 && !F.low) { F.low = 1; size(); } frames = lowFps = 0; }
    T += dt; let k = 1; if (slow > 0) { slow -= dt; k = 0.3; }
    acc += dt * k; const st = 1 / 60; let n = 0; while (acc >= st && n++ < 5) { acc -= st; if (phase === "fight" || (phase === "end" && verdictT < 0.4)) { E.step(g, st, human ? input() : null); while (g.ev.length) onEvent(g.ev.shift()); } }
    if (phase === "end") { verdictT += dt; g.excite = Math.max(g.excite, 0.55); if (verdictT > 1.5 && !meta.asked) { meta.asked = 1; closing(); } }
    g.list.forEach((f) => { if (f.end) f.endT += dt; if (f.moving && E.alive(f) && Math.floor(f.walk / 60) !== f.lastStep) { f.lastStep = Math.floor(f.walk / 60); if (R() < 0.6) dust(f.x, f.z, 1); } });
    GL.Audio.crowd(layers.crowd.length ? g.excite : 0.03); camera(dt); draw(dt); updHud(); tutorial();
  }
  function closing() {
    const w = g.winner === 0, me = g.list[0]; g.list.filter((f) => E.alive(f) && !f.beast).forEach((f) => { f.end = "win"; f.endT = 0; f.guard = 0; });
    const foe = g.list.filter((x) => x.team === 1 && x.state === "down" && !x.beast).pop(), ask = w && foe && meta.verdict && human;
    if (!ask) return setTimeout(() => finish(null), w ? 1500 : 1700);
    const m = GL.Bouts.mercy(foe.favor, foe.src, meta.tier || 1), cr = m > 0.72 ? "The crowd is on its feet, shouting for mercy." : m > 0.5 ? "Most of the crowd wants mercy." : m > 0.36 ? "The crowd is divided." : "Thumbs turn. They want an end to it."; void me; g.excite = 1;
    el.fOver.innerHTML = `<div class="verdict"><h2>${U.esc(foe.src.name)} raises a finger</h2><p>${cr} The editor waits to see what you will do.</p><div class="mm"><i style="width:${Math.round(m * 100)}%"></i><span>Mercy</span><span>Death</span></div><div class="row"><button class="btn gold" data-v="spare">Step back. Let them live</button><button class="btn red" data-v="kill">Finish it</button></div><small>${GL.free() ? "If you kill without need, you owe the owner compensation." : "Every owner remembers who killed their fighters."}</small></div>`;
    el.fOver.querySelectorAll("[data-v]").forEach((b) => { b.onclick = () => { el.fOver.innerHTML = ""; const v = b.dataset.v; if (v === "kill") { const a = g.list[0]; a.end = null; a.state = "attack"; a.mv = { ...E.M.sword.heavy, n: a.st.mv === "pole" ? "lunge" : "over", w: 0.4, a: 0.12, r: 0.7 }; a.t = 0; a.x = foe.x - a.face * 66; const go = () => { a.t += 1 / 60; if (a.t < 1.1) setTimeout(go, 16); else { a.state = "idle"; a.end = "win"; a.endT = 0; } }; go(); setTimeout(() => { foe.end = "dead"; foe.endT = 0; GL.Audio.play("crit"); shake(12); if (GL.set.blood) burst(foe.x, gy(foe.z) - 70, foe.z, 20, "#8f1a0c", 190, 0.6, 5); stain(foe.x, foe.z, 26); GL.Audio.play(m > 0.55 ? "boo" : "cheer"); }, 440); setTimeout(() => finish("kill"), 2300); } else { GL.Audio.play("cheer"); banner("Missus", "Sent away alive"); setTimeout(() => finish("spare"), 1500); } }; });
  }
  function finish(v) { if (!done) return; const d = done, o = GL.Bouts.outcome(g); stop(); d({ g, out: o, verdict: v }); }
  function stop() { done = null; cancelAnimationFrame(raf); ["keydown", "keyup", "pointerdown", "pointerup", "contextmenu", "blur"].forEach((n, i) => removeEventListener(n, [kd, ku, md, mu, nomenu, blur][i])); GL.Audio.crowd(0); GL.Audio.mood("calm"); keys = {}; layers = null; }
  F.pause = (force) => { if (!done || phase !== "fight") return; F.paused = force === true ? true : !F.paused; keys = {}; last = performance.now(); el.fOver.innerHTML = F.paused ? `<div class="verdict"><h2>Paused</h2><p class="tkeys">Slide the stick to move, or swipe the sand to dodge. Hold Guard to block, and raise it late to parry. The button glows gold when your special is ready.</p><p class="keys"><kbd>WASD</kbd> move <kbd>J</kbd> strike <kbd>K</kbd> heavy <kbd>L</kbd> guard, raise it late to parry <kbd>Space</kbd> dodge <kbd>U</kbd> break guard <kbd>I</kbd> special <kbd>T</kbd> taunt</p><div class="row"><button class="btn gold" data-f="pause">Back to the sand</button>${human ? `<button class="btn" data-f="yield">Yield the bout</button>` : ""}</div></div>` : ""; };
  F.active = () => !!done; GL.on("box", () => { if (done) { size(); requestAnimationFrame(() => done && arrange()); } });
  F.run = (cfg, m) => new Promise((res) => {
    meta = { ...m, blunt: cfg.blunt, theme: cfg.theme }; cv = document.getElementById("fight"); c = cv.getContext("2d", { alpha: false }); hud = document.getElementById("fhud"); cfg.intro = 2.2; g = E.create(cfg); human = g.list[0].ctrl === "human" ? g.list[0] : null; theme = cfg.theme; if (cfg.dmgScale && human) g.list.filter((x) => x.team === 1).forEach((x) => { x.st.dmg *= cfg.dmgScale; });
    layers = build(m.style || "wood", cfg.theme); cam = { x: g.W / 2, z: 0.9, lift: 0 }; parts = []; trails = new Map(); callouts = []; phase = "fight"; shakeV = flash = slow = acc = T = 0; press = null; keys = {}; touch.x = touch.z = 0; touch.block = false; F.paused = false; done = res; last = performance.now(); GL.ui.settle(); buildHud(); size();
    hud.onclick = (e) => { const b = e.target.closest("[data-f]"); if (!b) return; const f = b.dataset.f; if (f === "pause") return F.pause(); if (f === "yield") { F.paused = false; el.fOver.innerHTML = ""; const h = g.list[0]; h.hp = 0; h.state = "down"; h.t = 0; h.mv = null; g.list.slice(1).filter((x) => x.team === 0).forEach((x) => { x.state = "down"; x.hp = 0; x.t = 0; x.mv = null; }); return; } if (f === "skip") { let n = 0; while (!g.over && n++ < 20000) { g.stop = 0; E.step(g, 1 / 30); g.ev.length = 0; } phase = "end"; verdictT = 1; return; } if (f.startsWith("o:")) { GL.AI.order(g.list[0], f.slice(2)); hud.querySelectorAll(".coach button").forEach((x) => x.classList.toggle("on", x === b)); GL.Audio.play("click"); } };
    hud.onpointerdown = (e) => { const b = e.target.closest(".fsk [data-f]"); if (!b || !human) return; e.preventDefault(); if (b.dataset.f === "block") { touch.block = true; touch.id = e.pointerId; } else press = b.dataset.f; }; hud.onpointerup = hud.onpointercancel = (e) => { if (e.pointerId === touch.id) touch.block = false; };
    ["keydown", "keyup", "pointerdown", "pointerup", "contextmenu", "blur"].forEach((n, i) => addEventListener(n, [kd, ku, md, mu, nomenu, blur][i])); GL.Audio.mood("fight"); GL.Audio.play("drum"); banner(m.title || "To the sand", m.sub); raf = requestAnimationFrame(frame);
  });
  F.dbg = () => ({ g, cam, human });
})(globalThis.GL);
