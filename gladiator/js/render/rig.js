/* Gladiator · render/rig.js: the articulated fighter. Poses are hand and foot targets solved with two-bone IK,
   so every attack is a pair of poses (windup, strike) and everything in between is computed.
   Local space: feet at 0,0, facing +x, y grows downward, a fighter stands about 170 units tall. */
(function (GL) {
  "use strict";
  const U = GL.U, lerp = U.lerp, clamp = U.clamp, PI = Math.PI;
  const Rig = (GL.Rig = {});
  const shade = (Rig.shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), f = (v) => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255);
    return "rgb(" + f(n >> 16) + "," + f((n >> 8) & 255) + "," + f(n & 255) + ")";
  });
  const memo = {}, sh = (h, k) => { if (h[0] !== "#") return h; const q = h + k; return memo[q] || (memo[q] = shade(h, k)); };
  Rig.sh = sh;
  const METAL = [["#4a4038", "#7d6f5f", "#a99b86"], ["#6b4720", "#a8742f", "#e0b566"], ["#7a4d1c", "#c08a34", "#f5d48a"], ["#5d6167", "#a4abb3", "#f0f4f7"], ["#7a5510", "#dba32a", "#fff0ae"]];
  const STEEL = [["#4b4a48", "#807e79", "#b0ada6"], ["#565a60", "#98a0a8", "#dde3e8"], ["#565c66", "#a8b3be", "#f2f7fb"], ["#4f5a68", "#aebccb", "#ffffff"], ["#6a5a30", "#d8cfa8", "#fffbe6"]];

  const seg = (c, x1, y1, x2, y2, r1, r2) => { const a = Math.atan2(y2 - y1, x2 - x1); c.beginPath(); c.arc(x1, y1, r1, a + PI / 2, a - PI / 2); c.arc(x2, y2, r2, a - PI / 2, a + PI / 2); c.closePath(); };
  /* a limb with outline, core, shadow side and light edge */
  function limb(c, x1, y1, x2, y2, r1, r2, col, dark) {
    const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a), s = nx > 0 ? -1 : 1;
    c.fillStyle = sh(col, dark ? -0.3 : 0); seg(c, x1, y1, x2, y2, r1, r2); c.fill(); c.strokeStyle = "rgba(38,18,8,.75)"; c.lineWidth = 1.1; c.stroke();
    c.fillStyle = sh(col, dark ? -0.45 : -0.24); seg(c, x1 + nx * r1 * 0.42 * s, y1 + ny * r1 * 0.42 * s, x2 + nx * r2 * 0.42 * s, y2 + ny * r2 * 0.42 * s, r1 * 0.52, r2 * 0.52); c.fill();
    if (!dark) { c.strokeStyle = sh(col, 0.3); c.lineWidth = 1.3; c.beginPath(); c.moveTo(lerp(x1, x2, 0.12) - nx * r1 * 0.6 * s, lerp(y1, y2, 0.12) - ny * r1 * 0.6 * s); c.lineTo(lerp(x1, x2, 0.8) - nx * r2 * 0.6 * s, lerp(y1, y2, 0.8) - ny * r2 * 0.6 * s); c.stroke(); }
  }
  const ik = (x, y, tx, ty, l1, l2, bend) => { let dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 0.01; const m = l1 + l2 - 0.5; if (d > m) { tx = x + (dx / d) * m; ty = y + (dy / d) * m; dx = tx - x; dy = ty - y; d = m; } const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = Math.atan2(dy, dx) + a * bend; return [x + Math.cos(b) * l1, y + Math.sin(b) * l1, tx, ty]; };
  const poly = (c, p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[0], p[1]); c.closePath(); };

  /* ---- poses ---- */
  const P = (hx, hy, lean, ff, fb, hw, aw, hs, as, hd = 0) => ({ hx, hy, lean, ffx: ff[0], ffy: ff[1], fbx: fb[0], fby: fb[1], hwx: hw[0], hwy: hw[1], aw, hsx: hs[0], hsy: hs[1], as, hd });
  const BASE = {
    sword: P(-2, -79, 0.1, [20, 0], [-20, 0], [4, -92], -0.5, [31, -100], 0), sica: P(-2, -77, 0.14, [21, 0], [-21, 0], [2, -98], -0.75, [32, -104], 0), pole: P(-4, -78, 0.1, [22, 0], [-22, 0], [2, -100], -0.06, [30, -98], 0),
    dagger: P(-2, -76, 0.16, [20, 0], [-20, 0], [14, -96], -0.2, [30, -100], 0), twin: P(-2, -77, 0.13, [21, 0], [-21, 0], [6, -96], -0.7, [32, -104], -0.35), long: P(-2, -79, 0.08, [20, 0], [-20, 0], [0, -94], -0.8, [31, -100], 0),
  };
  const k = (o) => o;
  /* windup / strike pairs; missing keys keep the stance */
  const ACT = {
    thrust: [k({ hwx: -24, hwy: -106, aw: -0.06, lean: -0.05, hx: -8 }), k({ hwx: 54, hwy: -116, aw: 0.02, lean: 0.34, hx: 8, ffx: 36, hsx: 12 })],
    poke: [k({ hwx: -30, hwy: -104, aw: -0.04, lean: -0.02, hx: -8 }), k({ hwx: 46, hwy: -112, aw: 0.01, lean: 0.3, hx: 8, ffx: 34 })],
    lunge: [k({ hwx: -36, hwy: -98, aw: -0.03, lean: -0.16, hx: -14, hy: -72 }), k({ hwx: 58, hwy: -100, aw: 0.03, lean: 0.55, hx: 14, hy: -66, ffx: 54, fbx: -38, hsx: -10, hsy: -110 })],
    slash: [k({ hwx: -16, hwy: -154, aw: -2.5, lean: -0.1, hx: -6 }), k({ hwx: 42, hwy: -94, aw: 0.7, lean: 0.3, hx: 6, ffx: 30, hsx: 14 })],
    back: [k({ hwx: 26, hwy: -82, aw: 2.2, lean: 0.24, hx: 0 }), k({ hwx: 34, hwy: -140, aw: -0.7, lean: 0.12, hx: 6, ffx: 28 })],
    over: [k({ hwx: -14, hwy: -176, aw: -2.9, lean: -0.2, hx: -8, hsx: 34, hsy: -116 }), k({ hwx: 48, hwy: -82, aw: 0.95, lean: 0.5, hx: 10, hy: -72, ffx: 40, hsx: 8, hsy: -92 })],
    hook: [k({ hwx: -22, hwy: -140, aw: -2.2, lean: -0.08, hx: -8 }), k({ hwx: 50, hwy: -120, aw: 0.55, lean: 0.36, hx: 8, ffx: 36, hsx: 10 })],
    off: [k({ hsx: -4, hsy: -150, as: -2.3, hwx: -8, hwy: -88 }), k({ hsx: 52, hsy: -98, as: 0.6, lean: 0.3, hx: 6, ffx: 30, hwx: -16 })],
    cross: [k({ hwx: -20, hwy: -156, aw: -2.6, hsx: 0, hsy: -158, as: -2.4, lean: -0.15 }), k({ hwx: 44, hwy: -88, aw: 0.8, hsx: 48, hsy: -92, as: 0.5, lean: 0.42, hx: 10, ffx: 38 })],
    spin: [k({ hwx: 34, hwy: -122, aw: 0, hsx: -34, hsy: -122, as: PI }), k({ hwx: 42, hwy: -112, aw: 0.1, hsx: -42, hsy: -112, as: PI, spin: 1 })],
    bash: [k({ hsx: 4, hsy: -106, lean: -0.1, hx: -8 }), k({ hsx: 58, hsy: -110, lean: 0.36, hx: 12, ffx: 38, hwx: -20 })],
    ram: [k({ hsx: 26, hsy: -106, lean: 0.1, hy: -70 }), k({ hsx: 44, hsy: -106, lean: 0.5, hx: 6, hy: -72, hwx: -24, hwy: -98, run: 1 })],
    kick: [k({ ffx: 6, ffy: -34, lean: -0.05 }), k({ ffx: 62, ffy: -74, lean: -0.34, hx: -4, hwx: -10 })],
    leap: [k({ hwx: -26, hwy: -148, aw: -2.6, hy: -64, lean: 0.1 }), k({ hwx: 52, hwy: -96, aw: 0.9, lean: 0.5, hy: -84, ffx: 40, ffy: -20, fbx: -34, fby: -26 })],
    throw: [k({ hsx: -34, hsy: -148, as: -1, lean: -0.2, hx: -10 }), k({ hsx: 56, hsy: -128, as: 0.4, lean: 0.36, hx: 8, ffx: 36, hwx: -18 })],
  };
  const mix = (a, b, t) => { const o = { ...a }; for (const q in b) if (typeof b[q] === "number") o[q] = q in a ? lerp(a[q], b[q], t) : b[q]; return o; };
  /* s: {st: state, mv, t, w,a,r, walk, moving, guard, time, seed, flinch, back} */
  Rig.pose = (s) => {
    let p = { ...(BASE[s.stance] || BASE.sword) }; const T = s.time + (s.seed || 0), br = Math.sin(T * 2.6) * 1.3 * (s.tired ? 2 : 1);
    p.hy += br * 0.5; p.hwy += br; p.hsy += br * 0.8;
    if (s.tired) { p.lean += 0.1; p.hy += 3; p.hwy += 5; }
    if (s.moving) {
      const w = s.walk * 0.052, sw = 21;
      p.ffx = 5 + Math.cos(w) * sw; p.ffy = -Math.max(0, -Math.sin(w)) * 13; p.fbx = -5 - Math.cos(w) * sw; p.fby = -Math.max(0, Math.sin(w)) * 13;
      p.hy += Math.abs(Math.sin(w)) * -3 + 1; p.lean += s.back ? -0.06 : 0.07; p.hwx += Math.cos(w) * 2.5;
    }
    if (s.guard) { p = mix(p, { hsx: s.twin ? 26 : 35, hsy: -116, as: s.twin ? -1.1 : 0, hy: p.hy + 6, lean: 0.17, hwx: s.twin ? 20 : p.hwx - 6, hwy: s.twin ? -112 : p.hwy, aw: s.twin ? -0.5 : s.pole ? -0.5 : p.aw, hd: 0.12 }, s.guardK ?? 1); }
    const act = s.st === "attack" && ACT[s.mv];
    if (act) {
      const [W, S] = act;
      if (s.t < s.w) p = mix(p, W, U.ease(clamp(s.t / s.w, 0, 1)));
      else if (s.t < s.w + s.a) { const q = clamp((s.t - s.w) / s.a, 0, 1); p = mix(mix(p, W, 1), S, U.outQ(clamp(q * 1.5, 0, 1))); if (S.spin) p.spin = q; if (S.run) { const w = T * 22; p.ffx = Math.cos(w) * 26 + 8; p.ffy = -Math.max(0, -Math.sin(w)) * 16; p.fbx = -Math.cos(w) * 26 - 8; p.fby = -Math.max(0, Math.sin(w)) * 16; } }
      else p = mix(mix(p, S, 1), p, U.ease(clamp((s.t - s.w - s.a) / s.r, 0, 1)));
    }
    if (s.st === "stagger") { const q = Math.sin(clamp(s.t / (s.dur || 0.6), 0, 1) * PI); p = mix(p, { lean: -0.38, hx: -14, hwx: -30, hwy: -122, aw: -1.2, hsx: 6, hsy: -132, as: -0.5, ffx: 26, fbx: -32, hd: -0.35, hy: p.hy + 5 }, clamp(q * 1.6, 0, 1)); }
    if (s.flinch > 0) { p.lean -= 0.16 * (s.flinch / 0.16); p.hd -= 0.15; p.hx -= 3; }
    if (s.st === "dodge") { const q = Math.sin(clamp(s.t / 0.36, 0, 1) * PI); p = mix(p, { hy: -56, lean: s.back ? -0.25 : 0.5, ffx: 32, fbx: -34, hwx: -16, hwy: -80, hsx: 24, hsy: -88 }, q); }
    if (s.st === "netted") { const w = Math.sin(T * 17) * 4; p = mix(p, { hy: -58, lean: 0.42, hwx: 20 + w, hwy: -78, aw: 0.6, hsx: 24 - w, hsy: -92, hd: 0.3 }, 1); }
    if (s.st === "taunt") { const q = Math.sin(clamp(s.t / 0.95, 0, 1) * PI), w = Math.sin(T * 16) * 5; p = mix(p, { lean: -0.16, hwx: 14 + w, hwy: -184, aw: -1.4, hsx: 34, hsy: -112, hd: -0.2 }, clamp(q * 2, 0, 1)); }
    if (s.st === "win") { const w = Math.abs(Math.sin(T * 4)) * 10; p = mix(p, { lean: -0.1, hwx: 8, hwy: -178 - w, aw: -1.5, hsx: 30, hsy: -96, ffx: 14, fbx: -14, hd: -0.25 }, clamp(s.t * 3, 0, 1)); }
    if (s.st === "salute") { p = mix(p, { hwx: 22, hwy: -142, aw: -1.5, lean: 0, ffx: 8, fbx: -8, hy: -82 }, 1); }
    if (s.st === "down") { const q = U.outQ(clamp(s.t / 0.5, 0, 1)); p = mix(p, { hx: -4, hy: -42, lean: 0.36, ffx: 22, ffy: 0, fbx: -36, fby: -2, hwx: 22, hwy: -14, aw: 0.05, hsx: 20, hsy: -118 - Math.sin(T * 3) * 2, as: 1.2, hd: 0.4, kneel: 1 }, q); p.kneel = q > 0.5; p.finger = q > 0.8; }
    if (s.st === "dead") { p = mix(p, { hy: -42, lean: 0.3, fbx: -36, ffx: 22 }, 1); p.fall = U.outQ(clamp(s.t / 0.6, 0, 1)); }
    return p;
  };

  /* what a fighter record looks like */
  Rig.spec = (f, team) => {
    const g = f.gear || {}, L = f.look || {}, h = f.house && GL.G ? GL.G.schools.find((s) => s.id === f.house) || GL.houseDef(f.house) : GL.houseDef("none");
    const q = (i) => (i ? i.q : 0), w = g.weapon ? g.weapon.base : "pugio", mv = GL.BASES[w].mv, off = g.off ? GL.BASES[g.off.base].shape : null;
    return { skin: GL.SKINS[L.skin ?? 2], hair: L.hair || "#33241a", beard: L.beard || 0, cut: L.cut || 0, fem: f.f, weapon: w, wq: q(g.weapon), off, offW: g.off && GL.BASES[g.off.base].twin, oq: q(g.off), head: g.head ? GL.BASES[g.head.base].shape : null, hq: q(g.head), black: g.head && g.head.u === "u_orcus", arm: g.arm ? GL.BASES[g.arm.base].shape : null, aq: q(g.arm), legs: g.legs ? GL.BASES[g.legs.base].shape : null, lq: q(g.legs),
      col: f.house ? h.col || "#5b1f1a" : L.cloth || "#5b3a2a", col2: h.col2 || "#d8b25c", emb: h.beast, stance: off === "blade" ? "twin" : mv === "pole" ? "pole" : mv, twin: off === "blade" || off === "net", pole: mv === "pole", bulk: 0.94 + ((f.attr ? f.attr.str + f.attr.end : 40) / 100) * 0.16 - (f.f ? 0.08 : 0), wood: f.wood, team };
  };

  /* ---- gear ---- */
  function weapon(c, id, q, x, y, a, wood, scale = 1) {
    const S = wood ? ["#5b3a1c", "#96683a", "#c79a63"] : STEEL[q], M = METAL[Math.max(1, q)];
    c.save(); c.translate(x, y); c.rotate(a); c.scale(scale, scale); c.lineJoin = "round"; c.strokeStyle = "rgba(25,15,10,.8)"; c.lineWidth = 1;
    const mv = GL.BASES[id].mv;
    if (mv === "pole") {
      const L = id.endsWith("_war") || id.endsWith("_long") ? 118 : 108;
      c.fillStyle = "#4a2d16"; c.fillRect(-64, -2.4, 64 + L - 20, 4.8); c.fillStyle = "#8a5a2e"; c.fillRect(-64, -2.4, 64 + L - 20, 1.8);
      c.fillStyle = M[1]; c.fillRect(L - 26, -3.4, 8, 6.8); c.fillRect(-66, -3, 5, 6);
      if (id.startsWith("trident")) { c.strokeStyle = S[0]; c.lineWidth = 5; c.beginPath(); c.moveTo(L - 18, 0); c.lineTo(L + 14, 0); c.moveTo(L + 6, -12); c.quadraticCurveTo(L - 14, -12, L - 14, 0); c.quadraticCurveTo(L - 14, 12, L + 6, 12); c.stroke(); c.strokeStyle = S[2]; c.lineWidth = 2; c.stroke(); c.fillStyle = S[2]; [[14, 0], [6, -12], [6, 12]].forEach(([px, py]) => { poly(c, [L + px, py - 4, L + px + 12, py, L + px, py + 4]); c.fill(); }); }
      else { c.fillStyle = S[1]; c.beginPath(); c.moveTo(L - 18, 0); c.quadraticCurveTo(L - 6, -10, L + 16, 0); c.quadraticCurveTo(L - 6, 10, L - 18, 0); c.fill(); c.stroke(); c.fillStyle = S[2]; c.beginPath(); c.moveTo(L - 16, 0); c.quadraticCurveTo(L - 6, -8, L + 14, 0); c.fill(); }
    } else {
      const L = { gladius: 46, gladius_long: 53, spatha: 66, pugio: 27, sica: 44, sica_long: 52 }[id] || 44;
      c.fillStyle = "#3b2413"; c.fillRect(-9, -2.6, 11, 5.2); c.fillStyle = q > 2 ? "#efe6d0" : M[1]; c.beginPath(); c.arc(-10, 0, 4, 0, 7); c.fill(); c.stroke(); c.fillStyle = M[1]; c.fillRect(1, -6, 4, 12); c.strokeRect(1, -6, 4, 12);
      c.fillStyle = S[1]; c.beginPath();
      if (id === "sica") { c.moveTo(5, -3); c.quadraticCurveTo(28, -2, L, -15); c.quadraticCurveTo(34, 5, 5, 4); } else if (id === "sica_long") { c.moveTo(5, -3); c.lineTo(28, -3); c.lineTo(L, -20); c.lineTo(34, 5); c.lineTo(5, 4); } else if (id === "pugio") { c.moveTo(5, -4); c.quadraticCurveTo(14, -2, 18, -5); c.lineTo(L, 0); c.lineTo(18, 5); c.quadraticCurveTo(14, 2, 5, 4); } else { const w = id === "spatha" ? 3.6 : 4.8, n = id === "gladius_long" ? 3.3 : w; c.moveTo(5, -w); c.quadraticCurveTo(L * 0.5, -n, L - 13, -w); c.lineTo(L, 0); c.lineTo(L - 13, w); c.quadraticCurveTo(L * 0.5, n, 5, w); }
      c.closePath(); c.fill(); c.stroke(); c.strokeStyle = S[2]; c.lineWidth = 1.5; c.beginPath(); if (id.startsWith("sica")) { c.moveTo(7, -1); c.quadraticCurveTo(28, 0, L - 3, -13); } else { c.moveTo(7, -1); c.lineTo(L - 6, -0.6); } c.stroke();
    }
    c.restore();
  }
  Rig.weapon = weapon;
  Rig.tip = (id) => (GL.BASES[id].mv === "pole" ? 122 : { gladius: 46, gladius_long: 53, spatha: 66, pugio: 27, sica: 46, sica_long: 54 }[id]);

  Rig.emblem = (c, id, x, y, r, col) => {
    c.save(); c.translate(x, y); c.scale(r / 10, r / 10); c.fillStyle = c.strokeStyle = col; c.lineWidth = 2; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath();
    switch (id) {
      case "feather": c.moveTo(-6, 9); c.quadraticCurveTo(-7, -4, 5, -10); c.quadraticCurveTo(8, 1, -2, 6); c.closePath(); c.fill(); c.beginPath(); c.moveTo(-8, 10); c.lineTo(-3, 3); c.stroke(); break;
      case "claws": for (const i of [-5, 0, 5]) { c.moveTo(i + 2, -9); c.quadraticCurveTo(i - 3, 0, i - 2, 9); } c.lineWidth = 2.6; c.stroke(); break;
      case "bolt": poly(c, [3, -10, -6, 1, -1, 1, -4, 10, 6, -2, 1, -2]); c.fill(); break;
      case "laurel": for (const s of [-1, 1]) { c.beginPath(); c.arc(0, 0, 8, PI / 2, PI / 2 + s * 2.4, s < 0); c.lineWidth = 1.2; c.stroke(); for (let i = 0; i < 4; i++) { const a = PI / 2 + s * (0.5 + i * 0.55); c.beginPath(); c.ellipse(Math.cos(a) * 8, Math.sin(a) * 8, 3.2, 1.5, a + s * 1.1, 0, 7); c.fill(); } } break;
      case "anchor": c.arc(0, -7, 2.4, 0, 7); c.moveTo(0, -4); c.lineTo(0, 9); c.moveTo(-8, 3); c.quadraticCurveTo(-6, 9, 0, 9); c.quadraticCurveTo(6, 9, 8, 3); c.moveTo(-4, -1); c.lineTo(4, -1); c.stroke(); break;
      case "axe": c.moveTo(0, -9); c.lineTo(0, 10); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.moveTo(0, -6); c.quadraticCurveTo(s * 5, -7, s * 8, -10); c.quadraticCurveTo(s * 10, -3, s * 8, 3); c.quadraticCurveTo(s * 5, -1, 0, -1); c.fill(); } break;
      case "crescent": c.arc(0, 0, 9, 0.6, 5.68); c.arc(3, 0, 6.4, 5.4, 0.88, true); c.closePath(); c.fill(); break;
      case "bow": c.arc(-5, 0, 10, -1.2, 1.2); c.moveTo(-1.4, -9.3); c.lineTo(-1.4, 9.3); c.moveTo(-9, 0); c.lineTo(9, 0); c.moveTo(6, -3); c.lineTo(9, 0); c.lineTo(6, 3); c.lineWidth = 1.6; c.stroke(); break;
      case "sun": c.arc(0, 0, 4.2, 0, 7); c.fill(); for (let i = 0; i < 8; i++) { const a = i * PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); c.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); c.stroke(); } break;
      case "star": for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? 4 : 10; c[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); break;
      case "wheel": c.arc(0, 0, 8.5, 0, 7); for (let i = 0; i < 4; i++) { const a = i * PI / 4; c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.lineTo(-Math.cos(a) * 8, -Math.sin(a) * 8); } c.stroke(); break;
      case "flame": c.moveTo(0, -10); c.quadraticCurveTo(9, 0, 5, 7); c.quadraticCurveTo(0, 12, -5, 7); c.quadraticCurveTo(-9, 1, -3, -3); c.quadraticCurveTo(-2, 1, 0, 1); c.quadraticCurveTo(2, -4, 0, -10); c.fill(); break;
      case "eye": c.moveTo(-10, 0); c.quadraticCurveTo(0, -10, 10, 0); c.quadraticCurveTo(0, 10, -10, 0); c.stroke(); c.beginPath(); c.arc(0, 0, 3.4, 0, 7); c.fill(); break;
      default: for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.rotate(0.7); c.fillRect(-1.2, -11, 2.4, 17); c.fillRect(-4, 5, 8, 1.8); c.fillRect(-1.2, 6, 2.4, 5); c.restore(); }
    }
    c.restore();
  };
  Rig.EMB = ["swords", "laurel", "bolt", "star", "flame", "eye", "sun", "crescent", "wheel", "axe", "feather", "anchor"];

  function shield(c, S, x, y, a, guard) {
    const M = METAL[S.oq]; c.save(); c.translate(x, y); c.rotate(a * 0.4); c.lineJoin = "round";
    if (S.wood) { c.fillStyle = "#8a6236"; c.strokeStyle = "#3a2412"; }
    if (S.off === "scutum") {
      const w = guard ? 15 : 18, h = 50, ell = 6; c.beginPath(); c.moveTo(-w + 5, -h); c.quadraticCurveTo(2, -h - ell, w - 2, -h + 4); c.quadraticCurveTo(w + 8, 0, w - 2, h - 3); c.quadraticCurveTo(2, h + ell, -w + 5, h); c.quadraticCurveTo(-w + 14, 0, -w + 5, -h); c.closePath();
      const g = c.createLinearGradient(-w, 0, w + 6, 0), b = S.wood ? "#8a6236" : S.col; g.addColorStop(0, sh(b, -0.5)); g.addColorStop(0.6, b); g.addColorStop(0.85, sh(b, 0.22)); g.addColorStop(1, sh(b, -0.25)); c.fillStyle = g; c.fill(); c.lineWidth = 3; c.strokeStyle = M[0]; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = M[2]; c.stroke();
      if (!S.wood) { c.save(); c.clip(); c.globalAlpha = 0.9; c.scale(0.62, 1); Rig.emblem(c, S.emb, 9, -27, 10, S.col2); Rig.emblem(c, S.emb, 9, 27, 10, S.col2); c.restore(); c.globalAlpha = 1; }
      c.fillStyle = M[1]; c.beginPath(); c.ellipse(7, 0, 7, 10, 0, 0, 7); c.fill(); c.strokeStyle = M[0]; c.lineWidth = 1; c.stroke(); c.fillStyle = M[2]; c.beginPath(); c.ellipse(9, -3, 2.6, 4, 0, 0, 7); c.fill();
    } else if (S.off === "parmula") {
      c.beginPath(); c.moveTo(-9, -21); c.quadraticCurveTo(6, -25, 15, -19); c.quadraticCurveTo(20, 0, 15, 19); c.quadraticCurveTo(6, 25, -9, 21); c.quadraticCurveTo(0, 0, -9, -21); c.closePath(); const g = c.createLinearGradient(-9, 0, 18, 0), b = S.wood ? "#8a6236" : S.col; g.addColorStop(0, sh(b, -0.45)); g.addColorStop(0.7, b); g.addColorStop(1, sh(b, 0.2)); c.fillStyle = g; c.fill(); c.lineWidth = 3; c.strokeStyle = M[0]; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = M[2]; c.stroke(); if (!S.wood) Rig.emblem(c, S.emb, 6, 0, 8, S.col2);
    } else if (S.off === "clipeus") {
      const g = c.createRadialGradient(8, -8, 2, 4, 0, 27); g.addColorStop(0, M[2]); g.addColorStop(0.5, M[1]); g.addColorStop(1, M[0]); c.fillStyle = S.wood ? "#8a6236" : g; c.beginPath(); c.ellipse(4, 0, 15, 26, 0, 0, 7); c.fill(); c.strokeStyle = "rgba(30,15,5,.8)"; c.lineWidth = 1.4; c.stroke(); c.strokeStyle = M[0]; c.lineWidth = 1.2; c.beginPath(); c.ellipse(5, 0, 11, 20, 0, 0, 7); c.stroke(); Rig.emblem(c, S.emb, 6, 0, 7, sh(S.col, -0.1));
    } else if (S.off === "net") {
      c.strokeStyle = "#cdb88a"; c.lineWidth = 1.5; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(-9 + i * 5, 14, -13 + i * 6, 38 + (i % 2) * 6); c.stroke(); } c.strokeStyle = "#9b8453"; c.lineWidth = 1; for (let j = 0; j < 4; j++) { c.beginPath(); c.moveTo(-6 - j * 2, 6 + j * 8); c.quadraticCurveTo(3, 13 + j * 8, 12 + j * 2, 6 + j * 8); c.stroke(); } c.fillStyle = "#6c6f74"; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-13 + i * 6, 39 + (i % 2) * 6, 2.2, 0, 7); c.fill(); }
    }
    c.restore();
  }

  function head(c, S, x, y, a, look) {
    const M = S.black ? ["#0e0d0f", "#232126", "#55525c"] : METAL[S.hq]; c.save(); c.translate(x, y); c.rotate(a); c.lineJoin = "round"; c.scale(1.12, 1.12);
    /* neck, skull, face */
    c.fillStyle = sh(S.skin, -0.18); c.beginPath(); c.moveTo(-6, 5); c.lineTo(5, 7); c.lineTo(6, 16); c.lineTo(-8, 16); c.fill();
    const bare = !S.head || S.head === "band" || S.head === "open";
    if (bare) {
      c.fillStyle = S.skin; c.beginPath(); c.moveTo(-9, -3); c.quadraticCurveTo(-9, -13, 1, -13); c.quadraticCurveTo(9, -13, 9.5, -4); c.lineTo(12, 1.5); c.lineTo(9.6, 2.6); c.lineTo(9.4, 6); c.quadraticCurveTo(8, 11, 2, 10); c.quadraticCurveTo(-6, 8, -9, -3); c.fill(); c.strokeStyle = "rgba(38,18,8,.7)"; c.lineWidth = 1; c.stroke();
      c.fillStyle = sh(S.skin, -0.2); c.beginPath(); c.moveTo(-9, -3); c.quadraticCurveTo(-3, 6, 2, 10); c.quadraticCurveTo(-6, 8, -9, -3); c.fill();
      c.fillStyle = "#1c100a"; c.fillRect(5.4, -3, 2.6, 1.9); c.strokeStyle = S.hair; c.lineWidth = 1.6; c.beginPath(); c.moveTo(3.6, -5.4); c.lineTo(9, -5); c.stroke(); c.strokeStyle = "rgba(60,20,10,.8)"; c.lineWidth = 1; c.beginPath(); c.moveTo(6, 6); c.lineTo(9.2, 5.6); c.stroke(); c.fillStyle = sh(S.skin, -0.25); c.beginPath(); c.ellipse(-1.5, 0, 2, 3, 0, 0, 7); c.fill();
      if (S.beard) { c.fillStyle = S.hair; c.beginPath(); c.moveTo(-3, 2); c.quadraticCurveTo(1, 5, 5.5, 4); c.lineTo(9.5, 4.4); c.lineTo(9, 9 + S.beard * 1.4); c.quadraticCurveTo(4, 13 + S.beard * 2, -1, 9); c.closePath(); c.fill(); }
      if (S.head !== "open") { c.fillStyle = S.hair; c.beginPath(); if (S.fem || S.cut === 3) { c.moveTo(8.5, -7); c.quadraticCurveTo(6, -16, -3, -15); c.quadraticCurveTo(-13, -13, -11, 0); c.quadraticCurveTo(-13, 10, -17, 14); c.quadraticCurveTo(-7, 14, -5, 4); c.quadraticCurveTo(-3, -6, 8.5, -7); } else if (S.cut !== 2) { c.moveTo(9, -7); c.quadraticCurveTo(7, -15.5, -2, -15); c.quadraticCurveTo(-12, -13, -10.5, 1); c.lineTo(-6, 4); c.quadraticCurveTo(-3, -4, -1, -7); c.quadraticCurveTo(4, -9, 9, -7); } c.fill(); }
    }
    const metalFill = () => { const g = c.createLinearGradient(-10, -14, 10, 10); g.addColorStop(0, M[0]); g.addColorStop(0.5, M[1]); g.addColorStop(0.72, M[2]); g.addColorStop(1, M[1]); return g; }, ln = () => { c.strokeStyle = "rgba(25,12,5,.85)"; c.lineWidth = 1.1; c.stroke(); };
    const plume = (px, py, h, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px - 8, py - h * 0.6, px - 13, py - h); c.quadraticCurveTo(px + 2, py - h * 0.9, px + 4, py); c.fill(); c.strokeStyle = "rgba(25,12,5,.5)"; c.lineWidth = 0.8; c.stroke(); };
    if (S.head === "band") { c.strokeStyle = S.col; c.lineWidth = 3.2; c.beginPath(); c.moveTo(-10, -6); c.quadraticCurveTo(0, -10, 9.4, -7.4); c.stroke(); c.lineWidth = 2; c.beginPath(); c.moveTo(-10, -6); c.quadraticCurveTo(-16, -3, -18, 4); c.stroke(); }
    if (S.head === "open") { c.fillStyle = metalFill(); c.beginPath(); c.moveTo(10, -6); c.quadraticCurveTo(8, -17, -2, -17); c.quadraticCurveTo(-13, -15, -12, 4); c.lineTo(-14, 8); c.lineTo(-5, 7); c.lineTo(-3, -3); c.lineTo(1, 8); c.lineTo(5, 7); c.lineTo(3, -5); c.closePath(); c.fill(); ln(); plume(-3, -16, 16, S.col); }
    if (S.head === "murm") { c.fillStyle = S.black ? "#111" : S.col; c.beginPath(); c.moveTo(12, -14); c.lineTo(9, -27); c.quadraticCurveTo(-6, -36, -20, -22); c.quadraticCurveTo(-21, -10, -15, -2); c.lineTo(-10, -10); c.closePath(); c.fill(); ln(); c.strokeStyle = sh(S.col, 0.3); c.lineWidth = 1; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-14 + i * 4, -13); c.lineTo(-19 + i * 5, -25 - (i % 3)); c.stroke(); } c.fillStyle = metalFill(); c.beginPath(); c.moveTo(10, -7); c.quadraticCurveTo(8, -17, -2, -17); c.quadraticCurveTo(-13, -15, -12, 6); c.lineTo(-9, 12); c.lineTo(8, 13); c.lineTo(10.5, 4); c.closePath(); c.fill(); ln(); c.fillStyle = M[1]; c.beginPath(); c.moveTo(-17, -4); c.quadraticCurveTo(0, -12, 19, -7); c.quadraticCurveTo(18, -4, 13, -4); c.quadraticCurveTo(0, -8, -15, 1); c.closePath(); c.fill(); ln(); c.fillStyle = "#1b0f08"; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) c.fillRect(2 + i * 2.7, -2 + j * 2.8, 1.5, 1.6); }
    if (S.head === "secu") { c.fillStyle = M[0]; c.beginPath(); c.moveTo(8, -14); c.quadraticCurveTo(-4, -25, -13, -10); c.lineTo(-13, 2); c.lineTo(-8, -8); c.closePath(); c.fill(); ln(); c.fillStyle = metalFill(); c.beginPath(); c.moveTo(11, -4); c.quadraticCurveTo(10, -17, -1, -17); c.quadraticCurveTo(-13, -16, -12, 5); c.quadraticCurveTo(-15, 9, -16, 12); c.lineTo(-7, 13); c.quadraticCurveTo(4, 16, 9, 9); c.quadraticCurveTo(11.5, 4, 11, -4); c.closePath(); c.fill(); ln(); c.fillStyle = "#0a0503"; c.beginPath(); c.arc(7.6, -3, 2, 0, 7); c.arc(2, -3, 2, 0, 7); c.fill(); if (S.black) { c.fillStyle = "#c33b26"; c.fillRect(7.2, -3.6, 1.2, 1.2); } c.strokeStyle = M[2]; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-6, -13); c.quadraticCurveTo(1, -17, 6, -12); c.stroke(); }
    if (S.head === "thra" || S.head === "hopl") {
      if (S.head === "hopl") { plume(-6, -13, 26, S.col); plume(2, -15, 24, sh(S.col, 0.15)); }
      c.fillStyle = metalFill(); c.beginPath(); c.moveTo(10, -7); c.quadraticCurveTo(8, -18, -2, -18); c.quadraticCurveTo(-13, -16, -12, 5); c.lineTo(-9, 12); c.lineTo(8, 13); c.lineTo(10.5, 4); c.closePath(); c.fill(); ln(); c.fillStyle = M[1]; c.beginPath(); c.moveTo(-18, -1); c.quadraticCurveTo(-4, -10, 18, -8); c.lineTo(17, -5); c.quadraticCurveTo(-2, -5, -16, 4); c.closePath(); c.fill(); ln(); c.fillStyle = "#1b0f08"; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(3 + i * 2.7, -1 + j * 3, 0.85, 0, 7); c.fill(); }
      if (S.head === "thra") { c.fillStyle = metalFill(); c.beginPath(); c.moveTo(-13, -6); c.quadraticCurveTo(-13, -23, 3, -24); c.quadraticCurveTo(8, -33, 14, -28); c.quadraticCurveTo(19, -25, 15, -20); c.lineTo(12, -21); c.quadraticCurveTo(10, -15, 5, -16); c.quadraticCurveTo(-6, -18, -13, -6); c.closePath(); c.fill(); ln(); c.fillStyle = S.col; c.beginPath(); c.arc(12, -26, 1.4, 0, 7); c.fill(); }
      else { c.strokeStyle = M[0]; c.lineWidth = 2; c.beginPath(); c.moveTo(-11, -12); c.quadraticCurveTo(-3, -21, 5, -17); c.stroke(); }
    }
    void look; c.restore();
  }

  /* draw one fighter at the origin; returns the weapon tip */
  Rig.draw = (c, S, p, o = {}) => {
    const B = S.bulk, sk = S.skin; c.save(); c.lineCap = "round";
    if (p.fall) { c.translate(-10 * p.fall, -4 * p.fall); c.rotate(-1.25 * p.fall); }
    if (p.spin !== undefined) { const q = Math.cos(p.spin * PI * 2); c.scale(Math.abs(q) < 0.25 ? 0.25 * Math.sign(q || 1) : q, 1); }
    const hx = p.hx, hy = p.hy, sl = Math.sin(p.lean), cl = Math.cos(p.lean);
    const T = (x, y) => [hx + x * cl + -y * sl, hy + x * sl + y * cl];
    const [bsx, bsy] = T(8, -46), [fsx, fsy] = T(-9, -45); /* far (shield) and near (sword) shoulders */
    const leg = (x, y, far) => {
      const hipx = hx + (far ? 3 : -3), [kx, ky, ax, ay] = p.kneel && !far ? [hx - 6, -6, x, y - 4] : ik(hipx, hy + 2, x, y - 6, 41, 41, -1);
      limb(c, hipx, hy + 2, kx, ky, 11.5 * B, 7.6 * B, sk, far); limb(c, kx, ky, ax, ay, 7.4 * B, 4.4, sk, far);
      const a = Math.atan2(ay - ky, ax - kx); if (!(p.kneel && !far)) { c.fillStyle = sh(sk, far ? -0.38 : -0.08); c.beginPath(); c.ellipse(lerp(kx, ax, 0.32) - Math.sin(a) * -3.4, lerp(ky, ay, 0.32) + Math.cos(a) * -1, 10, 5.4 * B, a, 0, 7); c.fill(); }
      const M = METAL[S.lq];
      if (S.legs === "greave" || S.legs === "high") { if (S.legs === "high" || far) { const up = S.legs === "high" ? -0.32 : 0.04; c.save(); c.translate(lerp(kx, ax, up), lerp(ky, ay, up)); c.rotate(a); const L = 41 * (0.94 - up); const g = c.createLinearGradient(0, -8, 0, 8); g.addColorStop(0, M[2]); g.addColorStop(0.4, M[1]); g.addColorStop(1, M[0]); c.fillStyle = g; c.beginPath(); c.moveTo(0, -8); c.quadraticCurveTo(L * 0.4, -11, L, -5.4); c.lineTo(L, 3); c.quadraticCurveTo(L * 0.4, 7, 0, 5); c.closePath(); c.fill(); c.strokeStyle = "rgba(25,12,5,.85)"; c.lineWidth = 1.1; c.stroke(); c.strokeStyle = M[0]; c.beginPath(); c.moveTo(3, -2); c.lineTo(L - 3, -1.4); c.stroke(); c.restore(); } }
      if (S.legs && (S.legs === "wrap" || (S.legs === "greave" && !far))) { c.strokeStyle = far ? "#a2957c" : "#ddd0b2"; c.lineWidth = 3.4; for (let i = 0; i < 5; i++) { const q = 0.18 + i * 0.16, mx = lerp(kx, ax, q), my = lerp(ky, ay, q), w = 7.4 - i * 0.7; c.beginPath(); c.moveTo(mx - Math.sin(a) * w - 1, my + Math.cos(a) * w); c.lineTo(mx + Math.sin(a) * w + 1, my - Math.cos(a) * w + 2); c.stroke(); } }
      /* foot and sandal */
      c.fillStyle = sh(sk, far ? -0.38 : -0.1); c.beginPath(); c.moveTo(ax - 5, ay - 1); c.lineTo(ax - 6, ay + 5.4); c.lineTo(ax + 13, ay + 5.6); c.quadraticCurveTo(ax + 13, ay + 1, ax + 4, ay - 3); c.closePath(); c.fill(); c.fillStyle = "#3a2010"; c.fillRect(ax - 7, ay + 4.4, 21, 2.2); c.strokeStyle = "#4a2a14"; c.lineWidth = 1.3; c.beginPath(); c.moveTo(ax - 4, ay - 3); c.lineTo(ax + 6, ay + 4); c.moveTo(ax + 5, ay - 2); c.lineTo(ax, ay + 4); c.stroke();
    };
    const arm = (sx, sy, x, y, far) => { const [ex, ey, wx, wy] = ik(sx, sy, x, y, 29, 28, 1); limb(c, sx, sy, ex, ey, 9 * B, 6.4 * B, sk, far); limb(c, ex, ey, wx, wy, 6.6 * B, 4.2, sk, far); c.fillStyle = sh(sk, far ? -0.3 : 0.05); c.beginPath(); c.arc(sx, sy, 9.6 * B, 0, 7); c.fill(); c.fillStyle = sh(sk, far ? -0.35 : 0); c.beginPath(); c.arc(wx, wy, 5, 0, 7); c.fill(); c.strokeStyle = "rgba(38,18,8,.6)"; c.lineWidth = 0.9; c.stroke(); return [ex, ey, wx, wy]; };
    /* far leg, far arm */
    leg(p.ffx, p.ffy, true);
    let A = arm(bsx, bsy, p.hsx, p.hsy, true); const farHand = [A[2], A[3]];
    if (S.arm === "galerus") { const M = METAL[S.aq]; c.save(); c.translate(bsx, bsy); c.rotate(p.lean - 0.25); const g = c.createLinearGradient(-8, -20, 12, 8); g.addColorStop(0, M[2]); g.addColorStop(0.5, M[1]); g.addColorStop(1, M[0]); c.fillStyle = g; c.beginPath(); c.moveTo(-10, -26); c.quadraticCurveTo(6, -24, 14, -14); c.lineTo(12, 9); c.quadraticCurveTo(2, 13, -8, 8); c.closePath(); c.fill(); c.strokeStyle = "rgba(25,12,5,.85)"; c.lineWidth = 1.1; c.stroke(); c.restore(); }
    leg(p.fbx, p.fby, false);
    /* torso in its own frame */
    c.save(); c.translate(hx, hy); c.rotate(p.lean);
    const g = c.createLinearGradient(-18 * B, 0, 20 * B, 0); g.addColorStop(0, sh(sk, -0.42)); g.addColorStop(0.45, sh(sk, -0.05)); g.addColorStop(0.8, sh(sk, 0.14)); g.addColorStop(1, sh(sk, -0.1));
    c.fillStyle = g; c.beginPath(); c.moveTo(-10, 4); c.quadraticCurveTo(-12 * B, -16, -17 * B, -36); c.quadraticCurveTo(-19 * B, -50, -8, -54); c.lineTo(7, -55); c.quadraticCurveTo(17 * B, -52, 18 * B, -41); c.quadraticCurveTo(19 * B, -30, 12 * B, -18); c.quadraticCurveTo(10 * B, -8, 12, 4); c.closePath(); c.fill(); c.strokeStyle = "rgba(38,18,8,.75)"; c.lineWidth = 1.1; c.stroke();
    if (S.fem) { c.fillStyle = S.col; c.beginPath(); c.moveTo(-17 * B, -38); c.quadraticCurveTo(4, -44, 19 * B, -44); c.lineTo(18 * B, -29); c.quadraticCurveTo(0, -24, -15 * B, -24); c.closePath(); c.fill(); c.strokeStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.moveTo(-15, -32); c.quadraticCurveTo(4, -35, 18, -36); c.stroke(); }
    else { c.strokeStyle = sh(sk, -0.45); c.lineWidth = 1.4; c.beginPath(); c.moveTo(-7, -33); c.quadraticCurveTo(5, -27, 17 * B, -33); c.moveTo(6, -44); c.quadraticCurveTo(5, -36, 6, -31); c.stroke(); c.lineWidth = 1; c.beginPath(); c.moveTo(6, -28); c.lineTo(5, -6); for (let i = 0; i < 3; i++) { c.moveTo(0, -23 + i * 6.5); c.quadraticCurveTo(5, -21 + i * 6.5, 11 - i, -23 + i * 6.5); } c.stroke(); c.fillStyle = sh(sk, 0.26); c.globalAlpha = 0.55; c.beginPath(); c.ellipse(11, -40, 5, 4, 0.3, 0, 7); c.fill(); c.globalAlpha = 1; }
    if (S.head !== "band" && !S.fem) { c.strokeStyle = "#4a2a14"; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-14 * B, -48); c.quadraticCurveTo(0, -32, 11, -10); c.stroke(); c.strokeStyle = METAL[1][2]; c.lineWidth = 1; c.setLineDash([1, 5]); c.stroke(); c.setLineDash([]); }
    /* loincloth and belt */
    const sway = Math.sin(o.time * 5 || 0) * 1.5 - p.lean * 14; c.fillStyle = sh(S.col, -0.25); c.beginPath(); c.moveTo(-14, 0); c.lineTo(13, 0); c.lineTo(16 + sway * 0.3, 22); c.quadraticCurveTo(0, 27, -17 + sway * 0.3, 20); c.closePath(); c.fill(); c.strokeStyle = "rgba(25,12,5,.6)"; c.lineWidth = 1; c.stroke(); c.fillStyle = S.col; c.beginPath(); c.moveTo(-2, 0); c.lineTo(12, 0); c.lineTo(13 + sway, 30); c.lineTo(1 + sway, 32); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = S.col2; c.lineWidth = 2; c.beginPath(); c.moveTo(1 + sway, 30); c.lineTo(13 + sway, 28); c.stroke();
    const M1 = METAL[Math.max(1, S.hq)], bg = c.createLinearGradient(-14, 0, 14, 0); bg.addColorStop(0, M1[0]); bg.addColorStop(0.65, M1[1]); bg.addColorStop(0.85, M1[2]); bg.addColorStop(1, M1[0]); c.fillStyle = bg; c.beginPath(); c.moveTo(-12.5, -8); c.quadraticCurveTo(0, -5, 12.5, -8); c.lineTo(13.5, 3); c.quadraticCurveTo(0, 7, -13.5, 3); c.closePath(); c.fill(); c.strokeStyle = "rgba(25,12,5,.85)"; c.stroke(); c.fillStyle = M1[2]; c.beginPath(); c.arc(8, -1, 2.6, 0, 7); c.fill();
    c.restore();
    /* off hand in front of the body */
    const front = () => { if (S.off === "blade") weapon(c, S.offW, S.oq, farHand[0], farHand[1], p.as, S.wood); else if (S.off && !(S.off === "net" && o.netOut) && !(p.finger)) shield(c, S, farHand[0] + (S.off === "net" ? 0 : 3), farHand[1] + (S.off === "scutum" ? 12 : 0), p.as, o.guard); };
    if (!p.finger) front();
    const [nx, ny] = T(1, -56); head(c, S, nx + 2, ny - 13, p.lean * 0.4 + p.hd);
    if (p.finger) { c.strokeStyle = sk; c.lineWidth = 3; c.beginPath(); c.moveTo(farHand[0], farHand[1]); c.lineTo(farHand[0] + 3, farHand[1] - 13); c.stroke(); }
    /* near arm with the weapon */
    const drop = p.kneel || p.fall;
    const [ex0, ey0, wx0, wy0] = ik(fsx, fsy, p.hwx, p.hwy, 29, 28, 1);
    if (!drop) weapon(c, S.weapon, S.wq, wx0, wy0, p.aw, S.wood);
    arm(fsx, fsy, p.hwx, p.hwy, false);
    if (S.arm === "cloth" || S.arm === "seg") { const M = METAL[S.aq], seq = [[fsx, fsy, ex0, ey0, 0.1, 1], [ex0, ey0, wx0, wy0, 0, 0.86]]; seq.forEach(([x1, y1, x2, y2, a, b], j) => { c.lineCap = "butt"; const an = Math.atan2(y2 - y1, x2 - x1), n = 6; for (let i = 0; i < n; i++) { const q = lerp(a, b, i / (n - 1)), x = lerp(x1, x2, q), y = lerp(y1, y2, q), w = (j ? 8 - q * 2.2 : 10.4 - q * 2.2) * B, ca = Math.cos(an), sa = Math.sin(an); c.beginPath(); c.moveTo(x - sa * -w, y + ca * -w); c.quadraticCurveTo(x + ca * 3.5, y + sa * 3.5, x + sa * -w, y + ca * w); c.strokeStyle = "rgba(30,15,6,.85)"; c.lineWidth = 6.2; c.stroke(); c.strokeStyle = S.arm === "seg" ? M[1] : "#cdb98f"; c.lineWidth = 5; c.stroke(); c.save(); c.translate(-ca * 1.1, -sa * 1.1); c.strokeStyle = S.arm === "seg" ? M[2] : "#ecdfbd"; c.lineWidth = 1.6; c.stroke(); c.restore(); } c.lineCap = "round"; }); }
    c.restore();
    const tl = Rig.tip(S.weapon); return { x: wx0 + Math.cos(p.aw) * tl, y: wy0 + Math.sin(p.aw) * tl, hx: wx0 + Math.cos(p.aw) * 12, hy: wy0 + Math.sin(p.aw) * 12, ox: farHand[0] + Math.cos(p.as) * 44, oy: farHand[1] + Math.sin(p.as) * 44, spin: p.spin };
  };

  /* beasts */
  const BC = { wolf: ["#6f675c", "#3f3a33", 0.78], boar: ["#4b382b", "#271b14", 0.92], lion: ["#c18a45", "#6e3d17", 1.12], bear: ["#4d3524", "#2a1b12", 1.5] };
  Rig.beast = (c, id, s) => {
    const [col, dk, k] = BC[id], T = s.time, run = s.moving ? s.walk * 0.05 : 0, amp = s.moving ? 15 : 0; let pitch = 0, dy = 0, hd = 0, jaw = 0.1;
    if (s.st === "attack") { const q = s.t < s.w ? -s.t / s.w : s.t < s.w + s.a ? 1 : Math.max(0, 1 - (s.t - s.w - s.a) / s.r); if (s.mv === "pounce") { pitch = q > 0 ? -0.35 * q : 0.18 * -q; dy = q > 0 ? -34 * q : 8 * -q; } hd = q * 12; jaw = q > 0 ? 0.5 : 0.25; }
    if (s.st === "stagger") pitch = -0.15; const dead = s.st === "down" || s.st === "dead", br = Math.sin(T * 4) * 1;
    c.save(); c.scale(k, k); if (dead) { c.translate(0, -12); c.scale(1, 0.6); c.rotate(0.08); } c.translate(0, dy); c.rotate(pitch); c.lineCap = "round"; c.lineJoin = "round";
    const lg = (x, y, ph, far) => { const fx = x + Math.cos(run + ph) * amp + (dead ? 16 : 0), fy = dead ? -8 : -Math.max(0, -Math.sin(run + ph)) * 10 - dy * 0.4, [kx, ky, ax, ay] = ik(x, y, fx, fy - 2, 25, 25, x > 0 ? 1 : -1); limb(c, x, y, kx, ky, id === "bear" ? 11 : 9, 5, col, far); limb(c, kx, ky, ax, ay, 5, 3.8, col, far); c.fillStyle = far ? dk : sh(col, -0.1); c.beginPath(); c.ellipse(ax + 3, ay, 7, 3.6, 0, 0, 7); c.fill(); };
    const by = -48; lg(26, by + 6, 0.5, true); lg(-30, by + 4, 3.4, true);
    c.strokeStyle = dk; c.lineWidth = id === "bear" || id === "boar" ? 5 : 5; if (id !== "bear") { c.beginPath(); c.moveTo(-42, by - 8); c.quadraticCurveTo(-62, by - 4 + Math.sin(T * 5) * 6, -64, by + 16 + Math.sin(T * 5) * 8); c.stroke(); }
    const g = c.createLinearGradient(0, by - 22, 0, by + 18); g.addColorStop(0, sh(col, 0.16)); g.addColorStop(0.6, col); g.addColorStop(1, dk); c.fillStyle = g; c.beginPath(); c.moveTo(-46, by - 4); c.quadraticCurveTo(-40, by - 24 - br, -8, by - (id === "bear" ? 24 : id === "boar" ? 27 : 17) - br); c.quadraticCurveTo(24, by - 28, 40, by - 14); c.quadraticCurveTo(44, by + 10, 24, by + 18); c.quadraticCurveTo(-10, by + 10, -34, by + 16); c.quadraticCurveTo(-50, by + 10, -46, by - 4); c.fill(); c.strokeStyle = "rgba(25,12,5,.7)"; c.lineWidth = 1.2; c.stroke();
    if (id === "boar") { c.strokeStyle = dk; c.lineWidth = 2; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(-26 + i * 5, by - 24); c.lineTo(-31 + i * 5, by - 33); c.stroke(); } }
    lg(30, by + 6, 3.6, false); lg(-28, by + 4, 0.2, false);
    const X = 48 + hd, Y = by - (id === "boar" ? 2 : 18) + hd * 0.4;
    if (id === "lion") { c.fillStyle = dk; c.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * PI * 2, r = 25 + (i % 2) * 4 + Math.sin(T * 3 + i) * 1; c[i ? "lineTo" : "moveTo"](X - 5 + Math.cos(a) * r * 0.9, Y + Math.sin(a) * r); } c.fill(); c.fillStyle = sh(dk, 0.18); c.beginPath(); c.ellipse(X - 1, Y, 17, 19, 0, 0, 7); c.fill(); } else limb(c, 28, by - 6, X - 4, Y, 16, 12, col);
    c.fillStyle = sh(col, 0.08); c.beginPath(); c.arc(X, Y, 13, 0, 7); c.fill(); c.strokeStyle = "rgba(25,12,5,.7)"; c.stroke();
    const mw = id === "boar" ? 22 : 17; c.save(); c.translate(X + 7, Y + 3); c.fillStyle = sh(col, 0.05); c.beginPath(); c.moveTo(-4, -7); c.lineTo(mw, -3); c.lineTo(mw, 3); c.lineTo(-4, 5); c.fill(); c.stroke(); c.save(); c.rotate(jaw); c.fillStyle = dk; c.beginPath(); c.moveTo(-5, 3); c.lineTo(mw - 3, 5); c.lineTo(mw - 6, 9); c.lineTo(-5, 9); c.fill(); c.restore(); c.fillStyle = "#fff6e0"; poly(c, [mw - 4, 3, mw - 2, 9, mw - 1, 3]); c.fill(); if (id === "boar") { c.beginPath(); c.moveTo(12, 5); c.quadraticCurveTo(20, 2, 18, -8); c.quadraticCurveTo(14, 0, 9, 3); c.fill(); } c.fillStyle = "#150a05"; c.fillRect(mw - 3, -4, 4, 3.4); c.restore();
    c.fillStyle = "#ffd36a"; c.beginPath(); c.arc(X + 5, Y - 4, 2.2, 0, 7); c.fill(); c.fillStyle = "#150a05"; c.fillRect(X + 5, Y - 5, 1.4, 2.4); c.fillStyle = dk; if (id === "wolf") { poly(c, [X - 8, Y - 9, X - 5, Y - 24, X + 2, Y - 11]); c.fill(); } else { c.beginPath(); c.arc(X - 6, Y - 11, 5, 0, 7); c.fill(); }
    c.restore();
  };
})(globalThis.GL);
