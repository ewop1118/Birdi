/* Gladiator · combat/view.js: draws a bout and reads the controls. The engine decides everything; this makes it felt.
   Fight.run(cfg, meta) resolves with {g, out, verdict}. */
(function (GL) {
  "use strict";
  const U = GL.U, P = GL.P, Rig = GL.Rig, E = GL.Engine, clamp = U.clamp, lerp = U.lerp, F = (GL.Fight = {}), VH = 720, GY0 = 468, GY1 = 662;
  let punch = 0, cv, c, g, meta, raf = 0, last = 0, acc = 0, W = 1280, scale = 1, T = 0, cam, parts, trails, layers, done, phase, shakeV, flash, slow, verdictT, keys = {}, press = null, touch = { x: 0, z: 0, block: false }, human, callouts, lowFps = 0, frames = 0, theme, room = { l: 0, r: 1280, t: 90, b: 720, feet: 605 };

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
      case "swing": A(e.mv.hv || e.c.sp ? "heavy" : e.c.st.mv === "pole" ? "whoosh" : "swing"); if (e.c.beast) A("roar"); break;
      case "hit": { const y = gy(e.z) - 104; flash = Math.max(flash, e.crit ? 0.3 : 0); A(meta.blunt ? "wood" : e.crit ? "crit" : e.metal ? "crash" : e.mv.k === "bash" ? "thud" : { pole: "spear", sica: "hookcut", dagger: "stab", sword: e.mv.k === "thrust" ? "stab" : "cut" }[e.a.st.mv] || "cut"); shake(e.crit ? 9 : e.heavy ? 7 : 3); if (GL.set.blood && !meta.blunt) { burst(e.x, y, e.z, e.crit ? 16 : 7, "#8f1a0c", 170, 0.5, 4.5); if (e.dmg > 5) stain(e.x + e.a.face * 20, e.z, 5 + e.dmg * 0.4); } if (e.metal || meta.blunt) burst(e.x, y, e.z, 6, meta.blunt ? "#e8cf9a" : "#ffe9a8", 230, 0.25, 2.6, 200); add({ k: "ring", x: e.x, y, z: e.z, life: 0.2, sz: e.crit ? 62 : e.heavy ? 48 : 30, col: e.crit ? "255,210,120" : "255,245,220" }); if (e.a === human || e.d === human || human === null) callouts.push({ x: e.d.x + (R() - 0.5) * 30, z: e.d.z, t: 0, s: String(Math.max(1, Math.round(e.dmg))), col: e.d === human ? "#ff9d86" : e.crit ? "#ffd75e" : "#fff4dc", big: e.crit || e.heavy ? 1 : 0, num: 1 }); if (e.rip) call(e.a, "Riposte", "#ffd75e"); else if (e.counter && e.a === human) call(e.a, "Counter", "#ffd75e"); if (e.crit) slow = Math.max(slow, 0.16); break; }
      case "block": A("clang"); shake(e.heavy ? 5 : 2); burst(e.x, gy(e.z) - 104, e.z, 6, "#ffe0a0", 200, 0.22, 2.4, 300); break;
      case "parry": A("parry"); shake(6); burst(e.x, gy(e.z) - 108, e.z, 18, "#fff3c4", 340, 0.4, 3, 260); add({ k: "ring", x: e.x, y: gy(e.z) - 108, z: e.z, life: 0.3, sz: 74, col: "255,230,150" }); call(e.d, "Parry", "#ffe27a", 1); slow = Math.max(slow, 0.22); if (e.d === human) A("gasp"); break;
      case "break": A("crash"); shake(8); burst(e.x, gy(e.z) - 100, e.z, 12, "#d8b070", 260, 0.4, 4); call(e.d, "Guard broken", "#ff9d86", 1); break;
      case "relic": call(e.c, e.t, "#8fe3ff", e.big); if (e.big) { A("cheer"); shake(8); slow = Math.max(slow, 0.5); flash = Math.max(flash, 0.35); } break;
      case "evade": call(e.c, "Dodge", "#bfe3d6"); break; case "dodge": A("dodge"); dust(e.c.x, e.c.z, 5); break;
      case "throw": A("net"); break; case "netted": A("net"); call(e.c, "Netted", "#e8d8a8", 1); break; case "free": dust(e.c.x, e.c.z, 5); break;
      case "special": A("horn"); call(e.c, GL.CLASSES[e.c.st.cls].special.name, "#ffcf5a", 1); slow = Math.max(slow, 0.18); break;
      case "wound": call(e.c, { arm: "Arm wounded", legs: "Leg wounded", head: "Dazed", torso: "Ribs hurt" }[e.zone], "#ff8a70", 1); A("gasp"); break;
      case "taunted": A("cheer"); break; case "gift": A("cheer"); call(e.c, "Roses from the stands", "#ffb8a8", 1); for (let i = 0; i < 26; i++) add({ k: "petal", x: e.c.x + (R() - 0.5) * 240, y: gy(e.c.z) - 330 - R() * 90, z: e.c.z, vx: (R() - 0.5) * 40, vy: 90 + R() * 50, life: 2.4, sz: 4 + R() * 3, col: R() < 0.7 ? "#c3301f" : "#f0d6c0", gr: 0 }); break;
      case "down": A("down"); shake(10); dust(e.c.x, e.c.z, 14); A("cheer"); break;
      case "wave": A("horn"); banner(g.waves.length ? "The gate opens again" : "The last of them"); break; case "tired": if (e.c === human) { call(human, "Exhausted", "#ff9d86"); A("bad"); } break; case "nofuror": if (e.c === human) A("bad"); break;
      case "begin": A("horn"); if (g.cond) setTimeout(() => { if (done) banner(GL.CONDS[g.cond].name, GL.CONDS[g.cond].d); }, 500); break;
      case "feint": A("swing"); call(e.c, e.fooled ? "Fooled them" : "Feint", e.fooled ? "#ffd75e" : "#d8cdb8", e.fooled ? 1 : 0); if (e.fooled) { A("gasp"); slow = Math.max(slow, 0.12); } break;
      case "clash": { A("parry"); A("clang"); shake(8); const y = gy(e.z) - 112; burst(e.x, y, e.z, 26, "#fff0b8", 420, 0.45, 3.2, 320); add({ k: "ring", x: e.x, y, z: e.z, life: 0.26, sz: 84, col: "255,240,190" }); slow = Math.max(slow, 0.14); punch = 0.07; break; }
      case "floor": A("down"); A("cheer"); shake(9); dust(e.c.x, e.c.z, 16); call(e.c, "Knocked down", "#ffd75e", 1); slow = Math.max(slow, 0.3); punch = 0.1; g.excite = Math.min(1, g.excite + 0.25); break;
      case "rise": dust(e.c.x, e.c.z, 4); break;
      case "sand": A("net"); for (let i = 0; i < 16; i++) add({ k: "dot", x: e.c.x + e.c.face * 40, y: gy(e.c.z) - 120, z: e.c.z, vx: e.c.face * (160 + R() * 220), vy: -60 + R() * 120, life: 0.45, col: "#d8b878", sz: 3.4, gr: 420 }); break;
      case "blind": call(e.c, "Blinded", "#e8d8a8", 1); A("boo"); break;
      case "read": if (e.t === human) { call(e.c, "Knows " + GL.HABIT[e.k], "#ffb08a"); chip(); } break;
      case "unread": chip(); break; case "plan": if (e.c.team === 1) chip(1); break;
      case "wind": call(e.c, "One last breath", "#ffb08a", 1); A("roar"); if (human && e.c.team === 1) banner(e.c.name + " will not go down", "They have found one last breath"); break;
      case "wish": A("chant"); wishBox(); break; case "granted": A("cheer"); wishBox(1); call(e.c, "The crowd is yours", "#ffd75e", 1); break; case "ungranted": wishBox(); break;
      case "gust": A("gust"); break;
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
    if (f.state === "stagger" && (f.why === "fooled" || f.why === "blind" || f.why === "exhaust" || f.why === "head")) for (let i = 0; i < 3; i++) { const a = T * 6 + i * 2.1; c.fillStyle = "#ffe08a"; c.beginPath(); c.arc(x + Math.cos(a) * 22 * s, y - 186 * s + Math.sin(a) * 6, 3, 0, 7); c.fill(); }
    if (human && f === human.tgt && f.state === "attack" && f.mv.hv && f.t < f.mv.w) { c.fillStyle = "rgba(255,90,50," + (0.5 + 0.5 * Math.sin(T * 30)) + ")"; c.font = "800 34px Cinzel,serif"; c.textAlign = "center"; c.fillText("!", x, y - 200 * s); }
  }
  function draw(dt) {
    const H = cv.height / scale; c.setTransform(scale, 0, 0, scale, 0, 0); const z = cam.z * (1 + punch), sx = (R() - 0.5) * shakeV, sy = (R() - 0.5) * shakeV; shakeV *= Math.pow(0.0009, dt);
    /* the view keeps the sand at the bottom whatever the window shape */
    /* the middle of the sand sits on the feet line, and the pair stands in the middle of the free space */
    const FY = 590, mid = (room.l + room.r) / 2, up = (room.feet / z), hw = Math.max(mid, W - mid) / z + 20; c.save(); c.translate(mid + sx, room.feet + sy); c.scale(z, z); c.translate(0, -FY);
    const px = cam.x - g.W / 2;  const bx = (l, f) => -l / 2 - px * f;
    GL.Arena.draw(c, layers, { bx, hw, T, ex: g.excite, up, FY });
    c.translate(-cam.x, 0); c.drawImage(layers.ground, -200, GY0 - 34, 1900, 300); { const gy = GY0 + 262; c.fillStyle = layers.deep; c.fillRect(-900, gy, 3300, 1200); } GL.Arena.props(c, layers, T);
    const L = g.list.slice().sort((a, b) => (E.alive(a) ? 1 : 0) - (E.alive(b) ? 1 : 0) || a.z - b.z); L.forEach(fighter);
    for (const n of g.shots) { const x = wx(n.x, n.z), y = gy(n.z) - 104 + n.t * 60, r = 24 + n.t * 60; c.strokeStyle = "#e2ce96"; c.lineWidth = 1.5; c.save(); c.translate(x, y); c.rotate(n.t * 9 * n.face); c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.7); } for (let k = 1; k < 4; k++) { c.moveTo((r * k) / 3, 0); c.ellipse(0, 0, (r * k) / 3, (r * k * 0.7) / 3, 0, 0, 6.28); } c.stroke(); c.fillStyle = "#6c6f74"; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r * 0.7, 2.6, 0, 7); c.fill(); } c.restore(); }
    for (const p of parts) { p.t += dt; const q = 1 - p.t / p.life; if (q <= 0) continue; if (p.k !== "ring") { p.x += p.vx * dt; p.y += p.vy * dt; if (p.gr) p.vy += p.gr * dt; } const x = wx(p.x, p.z || 100); if (p.k === "dust") { c.fillStyle = "rgba(214,180,128," + q * 0.34 + ")"; c.beginPath(); c.arc(x, p.y, p.sz * (1.6 - q * 0.7), 0, 7); c.fill(); } else if (p.k === "ring") { c.strokeStyle = "rgba(" + p.col + "," + q + ")"; c.lineWidth = 4 * q + 0.5; c.beginPath(); c.arc(x, p.y, p.sz * (1.1 - q * 0.8), 0, 7); c.stroke(); } else { const fl = gy(p.z || 100) + 2; if (p.y > fl) { p.y = fl; p.vx *= 0.5; p.vy = 0; } c.globalAlpha = Math.min(1, q * 2); c.fillStyle = p.col; c.beginPath(); if (p.k === "petal") c.ellipse(x + Math.sin(p.t * 5 + p.sz) * 8, p.y, p.sz, p.sz * 0.6, p.t * 3, 0, 7); else c.arc(x, p.y, p.sz * (0.4 + q * 0.6), 0, 7); c.fill(); c.globalAlpha = 1; } }
    parts = parts.filter((p) => p.t < p.life);
    c.textAlign = "center"; for (const o of callouts) { o.t += dt; const q = o.t / (o.num ? 0.8 : 1.1), y = gy(o.z) - 178 - U.outQ(Math.min(1, q)) * 40, s = o.big ? 27 : 20; c.globalAlpha = clamp(2 - q * 2, 0, 1); c.font = "800 " + s * (q < 0.12 ? 1.3 : 1) + "px Cinzel,serif"; c.lineWidth = 5; c.strokeStyle = "rgba(30,12,6,.85)"; c.lineJoin = "round"; const hf = c.measureText(o.s).width / 2 + 12, q0 = cam.x + (-mid) / z + hf, q1 = cam.x + (W - mid) / z - hf, ox = clamp(wx(o.x, o.z), q0, Math.max(q0, q1)); c.strokeText(o.s, ox, y); c.fillStyle = o.col; c.fillText(o.s, ox, y); } c.globalAlpha = 1; callouts = callouts.filter((o) => o.t < 1.1);
    c.restore();
    if (theme === "night") { c.fillStyle = "rgba(10,8,34,.24)"; c.fillRect(0, 0, W, H); } if (theme === "rain") { c.strokeStyle = "rgba(200,215,225,.4)"; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 90; i++) { const x = (i * 97 + T * 300) % (W + 60) - 30, y = (i * 53 + T * 1100 + i * i) % H; c.moveTo(x, y); c.lineTo(x - 5, y + 20); } c.stroke(); }
    weatherFx(H, dt);
    if (flash > 0) { c.fillStyle = "rgba(255,226,160," + flash * 0.5 + ")"; c.fillRect(0, 0, W, H); flash -= dt * 2.4; }
    if (human && human.hp < human.st.maxHp * 0.3 && E.alive(human)) { const a = 0.24 + 0.12 * Math.sin(T * 5), q = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.62); q.addColorStop(0, "rgba(130,10,0,0)"); q.addColorStop(1, "rgba(130,10,0," + a + ")"); c.fillStyle = q; c.fillRect(0, 0, W, H); }
    if (W > H) { if (layers.vig?.W !== W || layers.vig?.H !== H) { const q = P.canvas(W / 4, H / 4), d = q.getContext("2d"); d.scale(0.25, 0.25); P.vignette(d, W, H, 0.5); layers.vig = { W, H, q }; } c.drawImage(layers.vig.q, 0, 0, W, H); }
  }
  /* what the sky is doing: shafts of low sun, blown sand, shaking heat */
  function weatherFx(H, dt) {
    const k = g.cond; if (!k) return; const e = room.r - room.l; void e;
    if (k === "sun") { const x = g.sun > 0 ? W : 0, q = c.createRadialGradient(x, H * 0.12, 10, x, H * 0.12, W * 0.75); q.addColorStop(0, "rgba(255,232,170,.62)"); q.addColorStop(0.35, "rgba(255,206,120,.2)"); q.addColorStop(1, "rgba(255,190,100,0)"); c.fillStyle = q; c.fillRect(0, 0, W, H); if (human && human.face === g.sun && E.alive(human)) { c.fillStyle = "rgba(255,236,190," + (0.09 + 0.03 * Math.sin(T * 2)) + ")"; c.fillRect(0, 0, W, H); } }
    if (k === "wind") { const v = g.gust ? 1 : 0.25; c.strokeStyle = "rgba(236,212,164," + 0.42 * v + ")"; c.lineWidth = 1.6; c.beginPath(); const d = g.gust || 1; for (let i = 0; i < 26; i++) { const x = (((i * 131 + T * d * (240 + 620 * v)) % (W + 160)) + W + 160) % (W + 160) - 80, y = H * 0.35 + ((i * 71) % (H * 0.5)); c.moveTo(x, y); c.quadraticCurveTo(x + d * 30, y - 4 + Math.sin(T * 3 + i) * 5, x + d * (50 + 60 * v), y); } c.stroke(); if (g.gust && R() < dt * 30) dust(cam.x + (R() - 0.5) * 700, R() * g.D, 1); }
    if (k === "heat") { c.fillStyle = "rgba(255,190,90,.07)"; c.fillRect(0, 0, W, H); c.strokeStyle = "rgba(255,240,205,.1)"; c.lineWidth = 5; for (let j = 0; j < 4; j++) { c.beginPath(); for (let x = 0; x <= W; x += 40) c.lineTo(x, room.feet - 150 + j * 26 + Math.sin(x * 0.02 + T * 2.4 + j) * 6); c.stroke(); } }
    if (k === "slick" && theme !== "rain") { c.fillStyle = "rgba(60,80,100,.12)"; c.fillRect(0, 0, W, H); }
  }
  function camera(dt) {
    let focus = g.list.filter(E.alive); if (phase !== "fight" || !focus.length) focus = [g.list[0], g.list.find((f) => f.team === 1 && f.by === g.list[0]) || g.list.find((f) => f.team === 1)].filter(Boolean);
    const h = human && E.alive(human) ? human : focus[0]; let near = focus; if (focus.length > 3) near = [h, h.tgt || h]; let a = 1e9, b = -1e9; near.forEach((f) => { a = Math.min(a, f.x); b = Math.max(b, f.x); });
    const fw = room.r - room.l, span = b - a + (W > cv.height / scale ? 260 : 220), most = Math.min(phase === "end" ? 1.75 : 1.5, (room.feet - room.t) / 215); const zt = clamp(fw / span, Math.min(0.86, most), Math.max(0.6, most)); const half = fw / 2 / cam.z, xt = clamp((a + b) / 2, Math.min(g.W / 2, half - 170), Math.max(g.W / 2, g.W - half + 170)); const k = 1 - Math.pow(0.02, dt); cam.x = lerp(cam.x, xt, k); cam.z = lerp(cam.z, zt, k * 0.6); punch *= Math.pow(0.004, dt); 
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
    hud.innerHTML = `<div class="ftop">${card(me, "me")}<div class="fmid"><div class="crowd"><span>Crowd</span><div class="cr"><i id="crI"></i></div></div><div id="fTime"></div></div><div id="foeCard">${card(foes[0], "foe")}</div></div><div id="fPlan"></div><div id="fWish"></div><div id="fBan"></div>
      <div class="fbtn"><button data-f="pause" aria-label="Pause">${GL.icon("pause")}</button></div>
      ${human ? `<div class="fsk"><button data-f="light"><kbd>J</kbd>${GL.icon("sword")}Strike</button><button data-f="heavy"><kbd>K</kbd>${GL.icon("up")}Heavy</button><button data-f="block"><kbd>L</kbd>${GL.icon("shield")}Guard</button><button data-f="dodge"><kbd>Space</kbd>${GL.icon("arrow")}Dodge</button><button data-f="bash" id="kB"><kbd>U</kbd>${{ net: "Net", kick: "Kick", shield: "Bash" }[GL.CLASSES[human.st.cls].bash]}</button><button data-f="special" id="kS"><kbd>I</kbd>${GL.CLASSES[human.st.cls].special.name}</button><button data-f="taunt" id="kT"><kbd>T</kbd>${human.st.tech.sand ? "Sand" : "Taunt"}</button></div><div class="stick" id="stick"><i></i></div>` : `<div class="fsk coach"><span>From the box, you shout:</span>${[["press", "Press them"], ["wait", "Wait and counter"], ["tire", "Tire them out"], ["show", "Play to the crowd"], ["none", "Fight as you please"]].map(([k, t]) => `<button data-f="o:${k}" class="${k === "none" ? "on" : ""}">${t}</button>`).join("")}<button data-f="skip">Skip to the end</button></div>`}<div id="fOver"></div>`;
    el = {}; ["hpme", "hpmeg", "stme", "stmeg", "fume", "hpfoe", "hpfoeg", "stfoe", "crI", "fTime", "fBan", "fOver", "kB", "kS", "foeCard"].forEach((k) => { el[k] = document.getElementById(k); }); el.foe = foes[0]; F.card = card;
    const st = document.getElementById("stick"); if (st) { const mv = (e) => { const r = st.getBoundingClientRect(), x = clamp((e.clientX - r.left - r.width / 2) / (r.width / 2), -1, 1), y = clamp((e.clientY - r.top - r.height / 2) / (r.height / 2), -1, 1); touch.x = Math.abs(x) > 0.2 ? x : 0; touch.z = Math.abs(y) > 0.25 ? y : 0; st.firstElementChild.style.transform = `translate(${x * 34}px,${y * 34}px)`; }; st.onpointerdown = (e) => { st.setPointerCapture(e.pointerId); st.on = 1; mv(e); }; st.onpointermove = (e) => { if (st.on) mv(e); }; st.onpointerup = st.onpointercancel = () => { st.on = 0; touch.x = touch.z = 0; st.firstElementChild.style.transform = ""; }; }
  }
  const setW = (e, v) => { const s = "scaleX(" + clamp(v, 0, 1).toFixed(3) + ")"; if (e && e.s !== s) { e.s = s; e.style.transform = s; } };
  function updHud() {
    const a = g.list[0]; let b = a.tgt && a.tgt.team === 1 ? a.tgt : el.foe; if (b !== el.foe) { el.foe = b; el.foeCard.innerHTML = F.card(b, "foe"); ["hpfoe", "hpfoeg", "stfoe"].forEach((k) => { el[k] = document.getElementById(k); }); chip(); }
    a.ghost = lerp(a.ghost ?? 1, a.hp / a.st.maxHp, 0.05); b.ghost = lerp(b.ghost ?? 1, b.hp / b.st.maxHp, 0.05);
    setW(el.hpme, a.hp / a.st.maxHp); setW(el.hpmeg, a.ghost); setW(el.stme, a.stam / a.st.maxSt); setW(el.stmeg, a.capSt / a.st.maxSt); setW(el.fume, a.furor / 100); setW(el.hpfoe, b.hp / b.st.maxHp); setW(el.hpfoeg, b.ghost); setW(el.stfoe, b.stam / b.st.maxSt); setW(el.crI, a.favor / 100);
    if (el.kS) el.kS.classList.toggle("rdy", human.furor >= human.st.spCost); if (el.kB && human.st.net) el.kB.classList.toggle("off", human.netCd > 0);
    const tx = g.cfg.touch ? (g.pts || [0, 0]).join(" – ") : g.wave > 1 || g.waves.length ? "Wave " + g.wave : Math.floor(g.t / 60) + ":" + String(Math.floor(g.t % 60)).padStart(2, "0"); if (el.tx !== tx) { el.tx = tx; el.fTime.textContent = tx; }
  }
  /* under the enemy's bars: how they mean to win, and what they have learned about you */
  function chip(fresh) { const b = el && el.foe, e = document.getElementById("fPlan"); if (!e) return; const a = b && b.ai; e.innerHTML = a && a.plan && !b.beast && b.team === 1 ? `<span class="${fresh ? "new" : ""}">${GL.PLANS[a.plan].name}</span>${a.read && human && b.tgt === human ? `<span class="rd">Knows ${GL.HABIT[a.read]}</span>` : ""}` : ""; }
  function wishBox(ok) { const e = document.getElementById("fWish"); if (!e) return; const w = g.wish; e.className = ok ? "ok" : w ? "on" : ""; if (ok) { e.innerHTML = `<b>The crowd roars</b>`; setTimeout(() => { if (e.className === "ok") e.className = ""; }, 1500); } else if (w) { const [t, d] = GL.WISHES[w.k]; e.innerHTML = `<small>The crowd shouts</small><b>${t}</b><span>${w.k === "brk" ? "Use " + { net: "the net", kick: "Kick", shield: "Bash" }[GL.CLASSES[human.st.cls].bash] + " on a raised guard" : d}</span><i style="animation-duration:${w.max}s"></i>`; } }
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
    g.list.forEach((f) => { if (f.end) f.endT += dt; if (f.moving && E.alive(f) && Math.floor(f.walk / 60) !== f.lastStep) { f.lastStep = Math.floor(f.walk / 60); if (R() < 0.6) dust(f.x, f.z, 1); GL.Audio.play(f.beast || f.st.weight < 12 ? "sandstep" : "jingle"); } });
    if (human) { const q = human.hp / human.st.maxHp, z = el.foe ? el.foe.hp / el.foe.st.maxHp : 1; GL.Audio.heat(clamp(1.1 - Math.min(q, z) * 1.3, 0, 1)); }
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
  F.pause = (force) => { if (!done || phase !== "fight") return; F.paused = force === true ? true : !F.paused; keys = {}; last = performance.now(); el.fOver.innerHTML = F.paused ? `<div class="verdict"><h2>Paused</h2><p class="tkeys">Slide the stick to move, or swipe the sand to dodge. Hold Guard to block, and raise it late to parry. The button glows gold when your special is ready.</p><ul class="moves"><li><b>Run-in</b> Run at them, then Strike</li><li><b>Slip</b> Dodge, then Strike at once</li><li><b>Finisher</b> Strike, Strike, Heavy</li><li><b>Feint</b> Heavy, then Guard before it lands</li></ul><p class="keys"><kbd>WASD</kbd> move <kbd>J</kbd> strike <kbd>K</kbd> heavy <kbd>L</kbd> guard, raise it late to parry <kbd>Space</kbd> dodge <kbd>U</kbd> break guard <kbd>I</kbd> special <kbd>T</kbd> taunt</p><div class="row"><button class="btn gold" data-f="pause">Back to the sand</button>${human ? `<button class="btn" data-f="yield">Yield the bout</button>` : ""}</div></div>` : ""; };
  F.active = () => !!done; GL.on("box", () => { if (done) { size(); requestAnimationFrame(() => done && arrange()); } });
  F.run = (cfg, m) => new Promise((res) => {
    meta = { ...m, blunt: cfg.blunt, theme: cfg.theme }; cv = document.getElementById("fight"); c = cv.getContext("2d", { alpha: false }); hud = document.getElementById("fhud"); cfg.intro = 2.2; g = E.create(cfg); human = g.list[0].ctrl === "human" ? g.list[0] : null; theme = cfg.theme; if (cfg.dmgScale && human) g.list.filter((x) => x.team === 1).forEach((x) => { x.st.dmg *= cfg.dmgScale; });
    layers = GL.Arena.build(m.style || "wood", cfg.theme, m.city); cam = { x: g.W / 2, z: 0.9, lift: 0 }; parts = []; trails = new Map(); callouts = []; phase = "fight"; shakeV = flash = slow = acc = T = 0; press = null; keys = {}; touch.x = touch.z = 0; touch.block = false; F.paused = false; done = res; last = performance.now(); GL.ui.settle(); buildHud(); chip(); size();
    hud.onclick = (e) => { const b = e.target.closest("[data-f]"); if (!b) return; const f = b.dataset.f; if (f === "pause") return F.pause(); if (f === "yield") { F.paused = false; el.fOver.innerHTML = ""; const h = g.list[0]; h.hp = 0; h.state = "down"; h.t = 0; h.mv = null; g.list.slice(1).filter((x) => x.team === 0).forEach((x) => { x.state = "down"; x.hp = 0; x.t = 0; x.mv = null; }); return; } if (f === "skip") { let n = 0; while (!g.over && n++ < 20000) { g.stop = 0; E.step(g, 1 / 30); g.ev.length = 0; } phase = "end"; verdictT = 1; return; } if (f.startsWith("o:")) { GL.AI.order(g.list[0], f.slice(2)); hud.querySelectorAll(".coach button").forEach((x) => x.classList.toggle("on", x === b)); GL.Audio.play("click"); } };
    hud.onpointerdown = (e) => { const b = e.target.closest(".fsk [data-f]"); if (!b || !human) return; e.preventDefault(); if (b.dataset.f === "block") { touch.block = true; touch.id = e.pointerId; } else press = b.dataset.f; }; hud.onpointerup = hud.onpointercancel = (e) => { if (e.pointerId === touch.id) touch.block = false; };
    ["keydown", "keyup", "pointerdown", "pointerup", "contextmenu", "blur"].forEach((n, i) => addEventListener(n, [kd, ku, md, mu, nomenu, blur][i])); GL.Audio.mood("fight"); GL.Audio.heat(0); GL.Audio.place(cfg.theme === "rain" ? "rain" : cfg.theme === "night" ? "night" : m.style === "yard" ? "ludus" : ""); GL.Audio.play("drum"); banner(m.title || "To the sand", m.sub); raf = requestAnimationFrame(frame);
  });
  F.dbg = () => ({ g, cam, human });
})(globalThis.GL);
