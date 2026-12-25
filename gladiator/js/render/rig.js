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
    /* round, not folded: a half tone first, then the shade */ const m = dark ? 0.36 : 0.3; c.fillStyle = sh(col, dark ? -0.38 : -0.12); seg(c, x1 + nx * r1 * m * s, y1 + ny * r1 * m * s, x2 + nx * r2 * m * s, y2 + ny * r2 * m * s, r1 * 0.68, r2 * 0.68); c.fill();
    c.fillStyle = sh(col, dark ? -0.45 : -0.24); seg(c, x1 + nx * r1 * 0.42 * s, y1 + ny * r1 * 0.42 * s, x2 + nx * r2 * 0.42 * s, y2 + ny * r2 * 0.42 * s, r1 * 0.52, r2 * 0.52); c.fill();
    if (!dark) { c.globalAlpha *= 0.62; c.strokeStyle = sh(col, 0.3); c.lineWidth = 1.9; c.beginPath(); c.moveTo(lerp(x1, x2, 0.12) - nx * r1 * 0.6 * s, lerp(y1, y2, 0.12) - ny * r1 * 0.6 * s); c.lineTo(lerp(x1, x2, 0.8) - nx * r2 * 0.6 * s, lerp(y1, y2, 0.8) - ny * r2 * 0.6 * s); c.stroke(); c.globalAlpha /= 0.62; }
  }
  const ik = (x, y, tx, ty, l1, l2, bend) => { let dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 0.01; const m = l1 + l2 - 0.5; if (d > m) { tx = x + (dx / d) * m; ty = y + (dy / d) * m; dx = tx - x; dy = ty - y; d = m; } const a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), b = Math.atan2(dy, dx) + a * bend; return [x + Math.cos(b) * l1, y + Math.sin(b) * l1, tx, ty]; };
  const poly = (c, p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[0], p[1]); c.closePath(); };

  /* ---- poses ---- */
  const P = (hx, hy, lean, ff, fb, hw, aw, hs, as, hd = 0) => ({ hx, hy, lean, ffx: ff[0], ffy: ff[1], fbx: fb[0], fby: fb[1], hwx: hw[0], hwy: hw[1], aw, hsx: hs[0], hsy: hs[1], as, hd });
  const BASE = {
    sword: P(-2, -79, 0.1, [20, 0], [-20, 0], [4, -92], -0.5, [31, -100], 0), sica: P(-2, -77, 0.14, [21, 0], [-21, 0], [2, -98], -0.75, [32, -104], 0), pole: P(-4, -78, 0.1, [22, 0], [-22, 0], [2, -100], -0.06, [30, -98], 0),
    fist: P(-3, -77, 0.13, [19, 0], [-20, 0], [15, -126], 0, [32, -132], 0, 0.1),
    dagger: P(-2, -76, 0.16, [20, 0], [-20, 0], [14, -96], -0.2, [30, -100], 0), twin: P(-2, -77, 0.13, [21, 0], [-21, 0], [6, -96], -0.7, [32, -104], -0.35), maul: P(-3, -77, 0.12, [23, 0], [-22, 0], [0, -100], -2.05, [27, -96], 0), long: P(-2, -79, 0.08, [20, 0], [-20, 0], [0, -94], -0.8, [31, -100], 0),
  };
  const k = (o) => o;
  /* windup / strike pairs; missing keys keep the stance */
  const ACT = {
    thrust: [k({ hwx: -24, hwy: -106, aw: -0.06, lean: -0.05, hx: -8 }), k({ hwx: 54, hwy: -116, aw: 0.02, lean: 0.34, hx: 8, ffx: 36, hsx: 12 })],
    poke: [k({ hwx: -30, hwy: -104, aw: -0.04, lean: -0.02, hx: -8 }), k({ hwx: 46, hwy: -112, aw: 0.01, lean: 0.3, hx: 8, ffx: 34 })],
    lunge: [k({ hwx: -36, hwy: -98, aw: -0.03, lean: -0.16, hx: -14, hy: -72 }), k({ hwx: 58, hwy: -100, aw: 0.03, lean: 0.55, hx: 14, hy: -66, ffx: 54, fbx: -38, hsx: -10, hsy: -110 })],
    rush: [k({ hwx: -22, hwy: -100, aw: -0.05, lean: 0.34, hx: 4, hy: -72, hsx: 30, hsy: -108, run: 1 }), k({ hwx: 56, hwy: -112, aw: 0.02, lean: 0.5, hx: 14, hy: -70, ffx: 48, fbx: -40, hsx: 10, hsy: -104 })],
    slip: [k({ hy: -60, hwx: -20, hwy: -84, aw: 0.45, lean: 0.3, ffx: 26 }), k({ hy: -64, hwx: 48, hwy: -100, aw: -0.35, lean: 0.44, hx: 8, ffx: 42, fbx: -36 })],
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
    /* without a weapon the whole body is one: the back foot pushes, the hips turn, and the hand is only the last to know */
    jab: [k({ hsx: 22, hsy: -128, lean: 0.06, hx: -6, hwx: 17, hwy: -130 }), k({ hsx: 92, hsy: -141, lean: 0.27, hx: 9, ffx: 33, hwx: 13, hwy: -134, hd: 0.02 })],
    straight: [k({ hwx: -8, hwy: -122, lean: -0.03, hx: -9, fbx: -24, hsx: 32, hsy: -134 }), k({ hwx: 96, hwy: -141, lean: 0.4, hx: 14, hy: -74, ffx: 37, fbx: -25, fby: -5, hsx: 9, hsy: -130, hd: -0.06 })],
    gut: [k({ hsx: 6, hsy: -98, hy: -66, lean: 0.26, hx: -4, hwx: 20, hwy: -132 }), k({ hsx: 88, hsy: -104, hy: -64, lean: 0.46, hx: 11, ffx: 36, hwx: 18, hwy: -128, hd: -0.12 })],
    round: [k({ hwx: -26, hwy: -134, lean: -0.1, hx: -10, hd: 0.08, hsx: 30, hsy: -130 }), k({ hwx: 66, hwy: -146, lean: 0.34, hx: 12, ffx: 34, fbx: -22, fby: -6, hsx: 6, hsy: -122, hd: -0.1 })],
    upper: [k({ hwx: -10, hwy: -72, hy: -58, lean: 0.3, hx: -5, ffx: 26, fbx: -26, hsx: 30, hsy: -124, hd: 0.06 }), k({ hwx: 58, hwy: -164, hy: -88, lean: 0.08, hx: 15, ffx: 30, fbx: -18, fby: -9, hsx: 6, hsy: -112, hd: -0.18 })],
    shove: [k({ hwx: 12, hwy: -112, hsx: 17, hsy: -114, lean: -0.08, hx: -9, hy: -70 }), k({ hwx: 84, hwy: -120, hsx: 90, hsy: -122, lean: 0.44, hx: 14, hy: -72, ffx: 42, fbx: -34, hd: 0.08 })],
    throw: [k({ hsx: -34, hsy: -148, as: -1, lean: -0.2, hx: -10 }), k({ hsx: 56, hsy: -128, as: 0.4, lean: 0.36, hx: 8, ffx: 36, hwx: -18 })],
  };
  /* the same weapon is not the same fight. Each school stands, walks and strikes in its own way: offsets on the stance, a gait, and its own blows */
  const CLS = {
    murmillo: { hy: 5, ffx: 6, fbx: -7, lean: 0.1, hsx: 3, hsy: 2, hwx: -11, hwy: 10, aw: 0.32 },
    thraex: { hy: 10, ffx: 9, fbx: -11, lean: 0.17, hwx: -13, hwy: -30, aw: -0.75, hsx: 6, hsy: -2, hd: -0.08 },
    retiarius: { hy: 4, ffx: 11, fbx: -13, lean: 0.03, hwx: 5, hwy: 6, aw: -0.1, hsx: -6, hsy: 18, hd: -0.03 },
    secutor: { hx: 4, hy: 3, ffx: 4, fbx: -9, lean: 0.21, hsx: 7, hsy: -9, hwx: -13, hwy: 2, hd: 0.06 },
    hoplomachus: { hy: -2, ffx: 3, fbx: -6, lean: -0.05, hwx: -6, hwy: -34, aw: 0.2, hsx: 2, hsy: 2, hd: 0.04 },
    dimachaerus: { hy: 7, ffx: 11, fbx: -10, lean: 0.13, hwx: 5, hwy: -14, hsx: 5, hsy: 12, as: 0.2 },
    crupellarius: { hy: 1, ffx: 9, fbx: -13, lean: 0.05, hwx: 3, hwy: -4, hsx: 5, hsy: 6 },
  };
  /* sw: half a stride. up: how high the foot comes. bob, roll: what the body does meanwhile. lean: into the walk */
  const GAIT = { murmillo: { sw: 18, up: 8, bob: 2.4, roll: 0.02, lean: 0.05 }, thraex: { sw: 25, up: 9, bob: 2, roll: 0.015, lean: 0.1 }, retiarius: { sw: 27, up: 18, bob: 5.5, roll: 0.01, lean: 0.05 }, secutor: { sw: 23, up: 11, bob: 3, roll: 0.03, lean: 0.16 }, hoplomachus: { sw: 19, up: 9, bob: 1.6, roll: 0, lean: 0.01 }, dimachaerus: { sw: 25, up: 15, bob: 4.6, roll: 0.02, lean: 0.11 }, crupellarius: { sw: 21, up: 8, bob: 5, roll: 0.075, lean: 0.06 } }, WALK = { sw: 21, up: 13, bob: 3, roll: 0, lean: 0.07 };
  Rig.gait = (cls) => GAIT[cls] || WALK;
  const OWN = {
    murmillo: { thrust: [{ hwx: -28, hwy: -86, aw: 0.03, lean: 0.12, hx: -6, hsx: 34, hsy: -104 }, { hwx: 57, hwy: -100, aw: -0.1, lean: 0.3, hx: 10, ffx: 38, hsx: 2, hsy: -106 }], slash: [{ hwx: -20, hwy: -142, aw: -2.3, lean: -0.02, hx: -7, hsx: 32 }, { hwx: 44, hwy: -90, aw: 0.75, lean: 0.34, hx: 8, ffx: 32, hsx: 6 }] },
    secutor: { thrust: [{ hwx: -20, hwy: -124, aw: 0.12, lean: 0.14, hx: -4, hsx: 34, hsy: -112 }, { hwx: 58, hwy: -124, aw: 0.12, lean: 0.5, hx: 15, ffx: 44, fbx: -30, hsx: 20, hsy: -108 }] },
    hoplomachus: { poke: [{ hwx: -26, hwy: -150, aw: 0.13, lean: -0.1, hx: -9 }, { hwx: 46, hwy: -140, aw: 0.22, lean: 0.32, hx: 9, ffx: 36, hsx: 8 }], lunge: [{ hwx: -34, hwy: -146, aw: 0.08, lean: -0.22, hx: -14, hy: -74 }, { hwx: 60, hwy: -124, aw: 0.12, lean: 0.56, hx: 15, hy: -66, ffx: 56, fbx: -40, hsx: -8, hsy: -108 }] },
    retiarius: { poke: [{ hwx: -36, hwy: -90, aw: -0.12, lean: -0.08, hx: -11, hsx: 18, hsy: -92 }, { hwx: 52, hwy: -106, aw: -0.02, lean: 0.38, hx: 12, ffx: 46, fbx: -34, hsx: -20, hsy: -98 }] },
    thraex: { slash: [{ hwx: -20, hwy: -152, aw: -2.9, lean: 0.02, hx: -5, hy: -68 }, { hwx: 46, hwy: -84, aw: 0.95, lean: 0.44, hx: 8, hy: -66, ffx: 38 }], back: [{ hwx: 20, hwy: -62, aw: 2.5, lean: 0.42, hy: -62 }, { hwx: 38, hwy: -152, aw: -0.95, lean: 0, hx: 7, ffx: 30 }] },
    crupellarius: { slash: [{ hwx: -24, hwy: -162, aw: -2.9, lean: -0.2, hx: -12, fbx: -30 }, { hwx: 46, hwy: -80, aw: 0.95, lean: 0.48, hx: 12, ffx: 42, hsx: -8 }], back: [{ hwx: 8, hwy: -72, aw: 2.75, lean: 0.34, hx: -4 }, { hwx: 42, hwy: -146, aw: -0.8, lean: 0.06, hx: 9, ffx: 34 }] },
  };
  /* the shoulders turn with the arm that works */
  const LEFT = { jab: 1, gut: 1, bash: 1, ram: 1, off: 1, throw: 1 }, turn = (mv, v) => (mv === "cross" || mv === "spin" || mv === "kick" || mv === "shove" ? 0 : LEFT[mv] ? -v : v);
  Rig.book = { P, BASE, ACT, CLS, GAIT, OWN, LEFT };
  const mix = (a, b, t) => { const o = { ...a }; for (const q in b) if (typeof b[q] === "number") o[q] = q in a ? lerp(a[q], b[q], t) : b[q]; return o; };
  const STY = { low: { hy: 9, ffx: 7, fbx: -8, lean: 0.1, hwy: 6, hsy: 4 }, tall: { hy: -3, lean: -0.09, ffx: -9, fbx: 9, hwy: -2 }, wide: { hy: 4, ffx: 10, fbx: -11, lean: -0.03 }, lean: { hx: -4, lean: 0.18, hwx: -7, hwy: -5, hsx: 4, ffx: 5 }, proud: { hy: -3, lean: -0.14, ffx: -4, fbx: 6, hsx: -7, hsy: 7, hd: -0.12 } };
  const beat = (T, every, len) => { const q = (T % every) / len; return q < 1 ? q : -1; };
  function idle(p, k, T, s) {
    if (k === "bounce") { const b = Math.abs(Math.sin(T * 4.4)); p.hy -= b * 4; p.hwy -= b * 4; p.hsy -= b * 4; p.ffy -= Math.max(0, Math.sin(T * 4.4)) * 3; p.fby -= Math.max(0, -Math.sin(T * 4.4)) * 3; }
    if (k === "sway") { const w = Math.sin(T * 1.5); p.hx += w * 4; p.lean += w * 0.05; p.hd -= w * 0.05; }
    if (k === "roll") { const q = beat(T, 5, 1.3); if (q >= 0) { const w = Math.sin(q * PI * 2); p.lean -= Math.abs(w) * 0.07; p.hwy -= w * 9; p.hsy += w * 8; p.hd += w * 0.16; } }
    if (k === "twirl") { const q = beat(T, 4.6, 0.85); if (q >= 0) { p.aw += U.ease(q) * PI * 2 * (s.pole ? 0 : 1) + (s.pole ? Math.sin(q * PI) * -1.2 : 0); p.hwx += Math.sin(q * PI) * 12; p.hwy -= Math.sin(q * PI) * 8; } }
    if (k === "tap") { const q = beat(T, 4.2, 1.5); if (q >= 0) { const w = Math.max(0, Math.sin(q * PI * 6 - 0.6)); p.hsx += 5 - w * 3; p.hwx += 10 + w * 12; p.hwy -= 12; p.aw -= 0.5 - w * 0.35; } }
    if (k === "neck") { const q = beat(T, 4.4, 1.2); if (q >= 0) p.hd += Math.sin(q * PI * 2) * 0.34; }
    if (k === "dig") { const q = beat(T, 6, 2.2); if (q >= 0) { const w = Math.sin(q * PI); p.hy += w * 24; p.lean += w * 0.62; p.hsx += w * 6; p.hsy += w * 74; p.hd += w * 0.2; } }
    if (k === "beatc") { const q = beat(T, 4.8, 1); if (q >= 0) { const w = Math.abs(Math.sin(q * PI * 2)); p.hwx += 10 - w * 4; p.hwy -= 14; p.aw -= 0.9; p.lean -= w * 0.06; p.hd -= 0.1; } }
    if (k === "glare") { p.lean -= 0.06; p.hd += 0.1 + Math.sin(T * 0.8) * 0.05; p.hy -= 2; }
  }
  /* thrown off balance: a different shape for every reason */
  const REEL = {
    poise: { lean: -0.38, hx: -14, hwx: -30, hwy: -122, aw: -1.2, hsx: 6, hsy: -132, as: -0.5, ffx: 26, fbx: -32, hd: -0.35, step: 1 },
    head: { lean: -0.3, hx: -12, hwx: -26, hwy: -96, aw: -0.2, hsx: 12, hsy: -138, as: -0.3, ffx: 24, fbx: -30, hd: -0.62, step: 1 },
    torso: { lean: 0.42, hx: -16, hy: -72, hwx: 10, hwy: -78, aw: 0.7, hsx: 12, hsy: -92, as: 0.2, ffx: 20, fbx: -34, hd: 0.5, step: 1 },
    arm: { lean: -0.12, hx: -10, hwx: -26, hwy: -70, aw: 1.2, hsx: -6, hsy: -108, as: 0.2, ffx: 22, fbx: -28, hd: 0.3, step: 1 },
    legs: { lean: 0.3, hx: -8, hy: -60, hwx: 22, hwy: -66, aw: 0.9, hsx: 30, hsy: -78, as: 0.4, ffx: 30, fbx: -22, hd: 0.15 },
    parry: { lean: -0.44, hx: -14, hwx: -36, hwy: -160, aw: -2.5, hsx: 24, hsy: -92, as: 0.4, ffx: 32, fbx: -30, hd: -0.3, step: 1 },
    break: { lean: -0.3, hx: -12, hwx: -14, hwy: -92, aw: 0.4, hsx: -24, hsy: -128, as: -1.7, ffx: 30, fbx: -34, hd: -0.25, step: 1 },
    exhaust: { lean: 0.55, hx: -4, hy: -68, hwx: 24, hwy: -58, aw: 1.25, hsx: 16, hsy: -64, as: 0.7, ffx: 24, fbx: -26, hd: 0.5 },
    counter: { lean: 0.2, hx: -12, hwx: -30, hwy: -112, aw: -1.9, hsx: 0, hsy: -100, as: -0.3, ffx: 16, fbx: -34, hd: 0.55 },
    clash: { lean: -0.26, hx: -11, hwx: -8, hwy: -146, aw: -1.7, hsx: 26, hsy: -122, as: -0.2, ffx: 28, fbx: -34, hd: -0.1, step: 1 },
    blind: { lean: -0.12, hx: -8, hwx: 22, hwy: -112, aw: -0.3, hsx: 13, hsy: -146, as: -0.9, ffx: 24, fbx: -28, hd: 0.34, step: 1 },
    fooled: { lean: 0.36, hx: 6, hwx: -18, hwy: -96, aw: -0.2, hsx: 46, hsy: -120, as: 0.1, ffx: 34, fbx: -26, hd: 0.1 },
  };
  /* the shock of one blow: all of it at once, then a damped swing back. z: where; k: how; pow 0..1; back: struck from behind */
  function react(p, r, m) {
    const e = Math.exp(-r.t * 8) * Math.cos(r.t * 15) * (0.45 + r.pow * 0.85) * m, b = r.back ? -1 : 1; if (Math.abs(e) < 0.01) return;
    if (r.k === "block") { p.hsx -= 14 * e; p.hsy += 4 * e; p.as -= 0.22 * e; p.lean -= 0.16 * e; p.hx -= 7 * e; p.hy += 6 * Math.abs(e); p.hd += 0.16 * e; return; }
    if (r.k === "forearms") { p.hsx -= 11 * e; p.hwx -= 8 * e; p.hsy -= 3 * e; p.lean -= 0.2 * e; p.hx -= 10 * e; p.hy += 5 * Math.abs(e); p.hd += 0.2 * e; return; }
    if (r.k === "parry") { p.hsx += 17 * e; p.hsy -= 16 * e; p.as -= 0.6 * e; p.lean += 0.14 * e; p.hx += 5 * e; return; }
    if (r.k === "jar") { p.hwx -= 12 * e; p.hwy -= 6 * e; p.aw -= 0.55 * e; p.lean -= 0.1 * e; return; }
    if (r.k === "over") { p.hy += 11 * Math.abs(e); p.hd += 0.42 * e; p.lean += 0.12 * e; p.hsy += 12 * e; }
    else if (r.z === "head") { p.hd -= 0.85 * e * b; p.lean -= 0.24 * e * b; p.hx -= 8 * e * b; p.hsx -= 6 * e; }
    else if (r.z === "legs") { p.hy += 14 * Math.abs(e); p.lean += 0.2 * e * b; p.ffx -= 10 * e; p.fbx -= 5 * e; p.hd += 0.14 * e; }
    else if (r.z === "arm") { p.hwx -= 20 * e; p.hwy += 17 * e; p.aw += 0.85 * e; p.lean -= 0.12 * e * b; p.hd += 0.2 * e; }
    else if (r.k === "thrust") { p.lean += 0.34 * e * b; p.hx -= 13 * e * b; p.hy += 4 * Math.abs(e); p.hd += 0.3 * e * b; p.hwx -= 5 * e; }
    else { p.lean -= 0.3 * e * b; p.hd -= 0.26 * e * b; p.hx -= 7 * e * b; p.hwx -= 13 * e; p.hsx += 9 * e; p.hsy += 8 * e; }
  }
  /* no pose starts from nowhere: blend out of the last one */
  Rig.blend = (a, b, t) => { const o = mix(a, b, t); for (const q of ["kneel", "finger", "spin", "feel"]) o[q] = b[q]; o.fall = lerp(a.fall || 0, b.fall || 0, t) || undefined; o.tw = lerp(a.tw || 0, b.tw || 0, t); return o; };
  /* s: {st: state, mv, t, w,a,r, walk, moving, guard, time, seed, flinch, back} */
  /* the same three moments as five sorts of people live them: provoking somebody, winning, and waiting */
  const MIND = {
    hot: { taunt: (T) => { const b = Math.abs(Math.sin(T * 13)); return { lean: 0.16, hy: -78, hwx: 26 - b * 8, hwy: -104, aw: -0.9, hsx: 28 - b * 4, hsy: -104, hd: -0.25, ffx: 22, fbx: -20 }; }, win: (T) => { const w = Math.abs(Math.sin(T * 5.4)); return { lean: -0.24, hy: -76, hwx: -22, hwy: -162 - w * 9, aw: -2.2, hsx: 40, hsy: -152 - w * 9, as: -0.7, hd: -0.45, ffx: 24, fbx: -24 }; }, idle: (T, u) => { const b = Math.abs(Math.sin(u * 15)); return { lean: 0.12, hwx: 32 - b * 9, hwy: -100, aw: -1.05, hsx: 30, hsy: -102, hd: 0.06 }; } },
    cool: { taunt: (T, u) => { const b = Math.sin(u * 14) * 9; return { lean: 0.02, hwx: 44, hwy: -112 + b, aw: -0.35 - b * 0.03, hsx: 16, hsy: -84, hd: 0.02 }; }, win: (T) => ({ lean: 0.03, hy: -83, hwx: 10, hwy: -72 + Math.sin(T * 1.7), aw: 1.15, hsx: 14, hsy: -80, ffx: 10, fbx: -9, hd: 0.16 }), idle: () => ({ lean: 0.1, hy: -74, hd: 0.08, hwx: 20, hwy: -86, aw: 0.1 }) },
    vain: { taunt: (T) => { const w = Math.sin(T * 16) * 5; return { lean: -0.16, hwx: 14 + w, hwy: -184, aw: -1.4, hsx: 34, hsy: -112, hd: -0.2 }; }, win: (T, t) => { /* a bow to each side first, then the blade goes up and stays up */ const b = t < 2.4 ? Math.max(0, Math.sin(t * 2.6)) : 0, w = Math.abs(Math.sin(T * 2.6)) * 5; return { lean: -0.12 + b * 0.75, hy: -82 + b * 4, hwx: 6 - b * 26, hwy: -180 - w + b * 84, aw: -1.5 - b * 0.7, hsx: 34 + b * 8, hsy: -112 + b * 10, ffx: 18, fbx: -10, hd: -0.28 + b * 0.5 }; }, idle: (T, u) => ({ lean: -0.08, hwx: 26 + Math.cos(u * 19) * 9, hwy: -112 + Math.sin(u * 19) * 9, aw: -1.2 + Math.sin(u * 19) * 1.3, hd: -0.18 }) },
    soft: { taunt: (T) => ({ lean: -0.04, hwx: 20, hwy: -76, aw: 0.9, hsx: 42, hsy: -110, as: 0.4, hd: Math.sin(T * 9) * 0.16 }), win: (T, t) => { /* down on one knee. It is not joy so much as relief */ const k = U.ease(clamp((t - 0.5) / 0.7, 0, 1)), br = Math.sin(T * 2.4) * 1.5; return { lean: 0.08 + k * 0.2, hy: -82 + k * 36, hwx: 24, hwy: -78 + k * 40, aw: 1.3, hsx: 12, hsy: -92 + br + k * 8, ffx: 16 + k * 8, fbx: -14 - k * 20, hd: 0.1 + k * 0.22, kneel: k > 0.5 }; }, idle: (T, u) => ({ lean: -0.05, hy: -84 - Math.sin(u * PI) * 3, hwx: 16, hwy: -92, aw: -0.7, hd: -0.22 }) },
    odd: { taunt: (T) => { const h = Math.abs(Math.sin(T * 9)); return { lean: -0.1 + Math.sin(T * 9) * 0.1, hy: -82 - h * 9, ffy: -h * 9, fby: -h * 6, hwx: -18, hwy: -138, aw: -2.6, hsx: 26, hsy: -150, hd: Math.sin(T * 9) * 0.2 }; }, win: (T) => { /* nobody has taught them this dance */ const a = Math.sin(T * 6), h = Math.max(0, a); return { lean: a * 0.13, hy: -82 - Math.abs(a) * 7, ffx: 16, ffy: -h * 22, fbx: -14, fby: -Math.max(0, -a) * 22, hwx: 18 + a * 10, hwy: -150 - h * 14, aw: -1.3 + a * 0.5, hsx: 32 - a * 8, hsy: -122 - (1 - h) * 14, hd: a * 0.16 }; }, idle: (T, u) => ({ lean: 0.04 + Math.sin(u * 12) * 0.05, ffx: 26 + Math.max(0, Math.sin(u * 12)) * 10, ffy: -Math.max(0, Math.sin(u * 12)) * 7, hd: Math.sin(u * 7) * 0.26 }) },
  };
  Rig.pose = (s) => {
    let p = { ...(BASE[s.stance] || BASE.sword) }; const T = s.time + (s.seed || 0), br = Math.sin(s.breath ?? T * 2.6) * 1.3 * (s.wind !== undefined ? 1 + 1.7 * s.wind : s.tired ? 2 : 1);
    p.hy += br * 0.5; p.hwy += br; p.hsy += br * 0.8;
    if (s.tired) { p.lean += 0.1; p.hy += 3; p.hwy += 5; }
    /* how they like to stand, and what they do while they wait */
    const C = !s.bare && s.stance !== "fist" && CLS[s.cls]; if (C) for (const z in C) p[z] = (p[z] || 0) + C[z] * (s.moving ? 0.75 : 1); p.tw = 0;
    const Q = STY[s.sty]; if (Q && !s.moving) for (const z in Q) p[z] += Q[z];
    if (s.idle && s.st === "idle" && !s.moving && !s.guard) idle(p, s.idle, T, s);
    if (s.moving) {
      const G = s.bare ? WALK : Rig.gait(s.cls), w = s.ph ?? s.walk * 0.052, sw = G.sw * (s.pace ?? 1), up = G.up * (0.5 + 0.5 * (s.pace ?? 1));
      p.ffx = 5 + Math.cos(w) * sw; p.ffy = -Math.max(0, -Math.sin(w)) * up; p.fbx = -5 - Math.cos(w) * sw; p.fby = -Math.max(0, Math.sin(w)) * up;
      p.hy += Math.abs(Math.sin(w)) * -G.bob + 1; p.lean += (s.back ? -0.06 : G.lean) + Math.sin(w) * G.roll; p.hwx += Math.cos(w) * 2.5; p.tw = -Math.cos(w) * 0.4; if (!s.bare && s.cls) { p.hwy += Math.abs(Math.cos(w)) * G.bob * 0.5; p.hsy += Math.abs(Math.sin(w)) * G.bob * 0.5; p.hd -= Math.sin(w) * G.roll * 0.8; }
    }
    /* nothing in the hands: arms hang, swing with the step, talk, or stretch */
    if (s.bare) {
      const w = s.walk * 0.052, q = s.moving ? Math.cos(w) * 15 : 0, k = Math.sin(T * 0.45) * 2.5; p = mix(p, { hx: s.moving ? 0 : k, lean: s.moving ? 0.06 : 0.01, hy: s.moving ? -86 + Math.abs(Math.cos(w)) * 2.6 : -88.5 + br * 0.3, hwx: -9 - q + (s.moving ? 0 : k), hwy: -76 + br * 0.5, hsx: 9 + q + (s.moving ? 0 : k), hsy: -75 + br * 0.5, hd: Math.sin(T * 0.6) * 0.06, ...(s.moving ? {} : { ffx: 7, fbx: -7, ffy: 0, fby: 0 }) }, 1);
      if (s.talk) p = mix(p, { hsx: 27 + Math.sin(T * 3.1) * 8, hsy: -104 - Math.abs(Math.sin(T * 2.3)) * 20, hwx: Math.sin(T * 1.1) > 0 ? 18 + Math.sin(T * 2.7) * 6 : -9, hwy: Math.sin(T * 1.1) > 0 ? -98 : -76, hd: Math.sin(T * 4) * 0.07 }, 1);
      /* the hands say it too */
      const fl = s.feel; if (s.talk && (fl === "angry" || fl === "shout")) { const q = Math.max(0, Math.sin(T * 5)); p = mix(p, { hsx: 36 + q * 9, hsy: -126 - q * 8, hwx: -12, hwy: -84, lean: 0.1, hd: 0.06 }, 1); } if (fl === "sad") p = mix(p, { hd: 0.3, lean: 0.08, hsx: 12, hsy: -80, hwx: 4, hwy: -78 }, 1); if (s.talk && fl === "worry") p = mix(p, { hsx: 20, hsy: -96 + Math.sin(T * 2) * 3, hwx: 12, hwy: -93 - Math.sin(T * 2) * 3, hd: 0.1 }, 1); if (s.talk && fl === "glad") p = mix(p, { hsx: 34, hsy: -108 + Math.sin(T * 3) * 6, hwx: -17, hwy: -88 - Math.sin(T * 3) * 4, hd: -0.08 }, 1);
      if (fl === "laugh" || s.does === "laugh") { const q = Math.abs(Math.sin(T * 6.5)); p = mix(p, { hsx: 11, hsy: -92, hwx: 7, hwy: -88, lean: -0.1 + q * 0.07, hy: -83 + q * 3, hd: -0.24 + q * 0.12 }, 1); } if (fl === "shock") p = mix(p, { hsx: 24, hsy: -124, hwx: 6, hwy: -126, lean: -0.14, hd: -0.12 }, 1); if (fl === "proud" && !s.moving) p = mix(p, { hwx: -4, hwy: -86, hsx: 14, hsy: -85, lean: -0.08, hd: -0.12 }, s.talk ? 0.7 : 1);
      if (s.does === "wave") p = mix(p, { hsx: 26 + Math.sin(T * 9) * 9, hsy: -172, hd: -0.12, lean: -0.03 }, 1); if (s.does === "bow") p = mix(p, { lean: 0.5, hd: 0.3, hsx: 8, hsy: -100, hwx: -16, hwy: -80 }, 1); if (s.does === "box") { const q = (T * 2.1) % 1, n = Math.floor(T * 2.1) % 3, k = Math.sin(Math.min(1, q * 1.6) * PI); p = mix(p, { ffx: 17, fbx: -17, hy: -78 + Math.abs(Math.sin(T * 6.6)) * 3, lean: 0.12 + k * 0.1, hsx: 24 + (n === 1 ? 0 : k * 24), hsy: -128, hwx: 15 + (n === 1 ? k * 34 : 0), hwy: -126 }, 1); }
      if (s.does === "stretch") p = mix(p, { hwx: 2 + Math.sin(T) * 9, hwy: -182, hsx: 8 + Math.sin(T) * 9, hsy: -181, lean: Math.sin(T) * 0.16, hd: -0.2 }, 1); if (s.does === "squat") { const d = (1 - Math.cos(T * 3)) / 2; p = mix(p, { hy: -83 + d * 30, lean: 0.1 + d * 0.28, hwx: 26, hwy: -118 + d * 26, hsx: 30, hsy: -116 + d * 26, ffx: 16, fbx: -14 }, 1); } if (s.does === "cross") p = mix(p, { hwx: 19, hwy: -106, hsx: 4, hsy: -103 }, 1); if (s.does === "hips") p = mix(p, { hwx: -4, hwy: -86, hsx: 14, hsy: -85, lean: -0.05 }, 1);
      if (s.does && GL.Habit) p = GL.Habit.pose(p, s.does, T, mix);
    }
    if (s.stance === "fist") { /* light on the feet, hands never quite still */ if (!s.guard && (s.st === "idle" || s.st === "move")) { const b = Math.sin(T * 5.2), tired = s.wind || 0; p.hy += Math.abs(b) * 3 * (1 - tired * 0.7) + tired * 4; p.hsx += Math.sin(T * 3.1) * 3; p.hsy += b * 2 + tired * 15; p.hwy += Math.cos(T * 4.1) * 2 + tired * 11; p.hwx += Math.cos(T * 2.7) * 2; p.lean += Math.sin(T * 2.6) * 0.03; }
      if (s.guard) p = mix(p, { hsx: 25, hsy: -149, hwx: 21, hwy: -141, hy: p.hy + 9, hx: p.hx - 3, lean: 0.24, hd: 0.26 }, s.guardK ?? 1); } else if (s.guard) { p = mix(p, { hsx: s.twin ? 26 : 35, hsy: -116, as: s.twin ? -1.1 : s.bow ? 0.5 : 0, hy: p.hy + 6, lean: 0.17, hwx: s.twin ? 20 : p.hwx - 6, hwy: s.twin ? -112 : p.hwy, aw: s.twin ? -0.5 : s.pole ? -0.5 : p.aw, hd: 0.12 }, s.guardK ?? 1); }
    const act = s.st === "attack" && ((OWN[s.cls] && OWN[s.cls][s.mv]) || ACT[s.mv]);
    if (act) {
      const [W, S] = act;
      /* the stroke gathers speed before it lands: at the moment of the blow the weapon is already there */
      const lead = Math.min(0.075, s.w * 0.34), t0 = s.w - lead;
      if (s.t < t0) { const u = clamp(s.t / t0, 0, 1); p = mix(p, W, u < 0.62 ? U.ease(u / 0.62) * 0.94 : 0.94 + (u - 0.62) * 0.3); p.tw = turn(s.mv, -U.ease(Math.min(1, u / 0.7))); if (W.run) { const w = T * 24; p.ffx = Math.cos(w) * 24 + 8; p.ffy = -Math.max(0, -Math.sin(w)) * 15; p.fbx = -Math.cos(w) * 24 - 8; p.fby = -Math.max(0, Math.sin(w)) * 15; } }
      else if (s.t < s.w + s.a) { const q = clamp((s.t - s.w) / s.a, 0, 1), x = clamp((s.t - t0) / (lead + s.a * 0.42), 0, 1), e = x * x * (2.6 - 1.6 * x); p = mix(mix(p, W, 1.02), S, e); p.tw = turn(s.mv, -1 + 2.2 * Math.min(1, x * 1.3)); if (S.spin) p.spin = q; if (S.run) { const w = T * 22; p.ffx = Math.cos(w) * 26 + 8; p.ffy = -Math.max(0, -Math.sin(w)) * 16; p.fbx = -Math.cos(w) * 26 - 8; p.fby = -Math.max(0, Math.sin(w)) * 16; } }
      else { /* the weight carries on past the target before it is pulled back */ const u = clamp((s.t - s.w - s.a) / s.r, 0, 1), o = Math.sin(clamp(u / 0.42, 0, 1) * PI), sw = S.aw !== undefined && W.aw !== undefined && Math.abs(S.aw - W.aw) > 1 ? Math.sign(S.aw - W.aw) : 0; p = mix(mix(p, S, 1), p, U.ease(clamp((u - 0.14) / 0.86, 0, 1))); p.tw = turn(s.mv, 1.2 * (1 - U.ease(u))); p.lean += o * 0.07; p.aw += o * sw * 0.42; p.hwy += o * sw * 9; p.hwx += o * (sw ? -3 : 5); }
    }
    if (s.st === "stagger") {
      const u = clamp(s.t / (s.dur || 0.6), 0, 1), q = Math.min(1, s.t / 0.07) * (1 - U.ease(clamp((u - 0.58) / 0.42, 0, 1))), H = REEL[s.why] || REEL[s.react && s.react.z] || REEL.poise, st = Math.sin(T * 15) * 7 * (1 - u); p = mix(p, H, q); if (H.step) { p.ffx += st * q; p.fbx -= st * q; }
      if (s.why === "blind") { p.hwx += Math.sin(T * 9) * 10 * q; p.hwy += Math.cos(T * 7) * 8 * q; } if (s.why === "head" || s.why === "fooled") { p.hd += Math.sin(T * 7) * 0.14 * q; p.lean += Math.sin(T * 5) * 0.06 * q; }
    }
    /* the balance: the body goes where it was sent and the feet hurry after it */
    if (s.tilt && !/floor|down|dead|netted/.test(s.st)) {
      const k = s.tilt * (s.st === "attack" ? 0.75 : 1), n = Math.abs(k), st = Math.max(0, n - 0.22) * 34; p.lean += k * 0.4; p.hx += k * 10; p.hd -= k * 0.24; p.hy += n * 3; p.hsy -= n * 7; p.hsx += k * 4; p.hwy -= n * 4;
      if (k > 0) p.ffx += st; else p.fbx -= st; if (s.drag) { p.ffx -= s.drag; p.fbx -= s.drag * 0.8; }
    }
    if (s.react) react(p, s.react, s.st === "attack" ? 0.4 : s.st === "stagger" ? 0.6 : 1);
    /* knocked flat, then up again over one knee */
    if (s.st === "floor") { const u = clamp(s.t / (s.dur || 1.1), 0, 1), dn = U.outQ(clamp(u / 0.2, 0, 1)), up = U.ease(clamp((u - 0.52) / 0.48, 0, 1)); p = mix(p, { hy: -60 - up * 8, lean: 0.1 + up * 0.25, ffx: 26, fbx: -4 - up * 26, hwx: -10 + up * 24, hwy: -70, aw: 0.3, hsx: 24, hsy: -96, as: 0.6, hd: 0.3 - up * 0.3 }, dn * (1 - Math.max(0, (u - 0.86) / 0.14))); p.fall = dn * Math.max(0, 1 - up * 1.7) * 0.98; p.kneel = up > 0.15 && up < 0.8;
      /* face down: the arms go out to meet the sand, and push it away again */
      if (s.fell < 0) { const g = p.fall; p.fall = -p.fall * 0.96; p = mix(p, { hwx: 34, hwy: -132, aw: -0.5, hsx: 40, hsy: -118, as: -0.7, hd: -0.35, ffx: 6, fbx: -14, lean: 0.02 }, g); } }
    if (s.st === "dodge") { const u = clamp(s.t / 0.36, 0, 1), q = Math.min(1, u / 0.22) * (1 - U.ease(clamp((u - 0.55) / 0.45, 0, 1))); p = mix(p, s.back ? { hy: -62, hx: -16, lean: -0.42, ffx: 36, ffy: -5, fbx: -36, hwx: -26, hwy: -98, aw: -0.9, hsx: 26, hsy: -118, hd: 0.3 } : { hy: -50, hx: 4, lean: 0.62, ffx: 34, fbx: -40, hwx: -20, hwy: -72, aw: 0.1, hsx: 26, hsy: -84, hd: -0.35 }, q); }
    if (s.st === "netted") { const w = Math.sin(T * 17) * 4; p = mix(p, { hy: -58, lean: 0.42, hwx: 20 + w, hwy: -78, aw: 0.6, hsx: 24 - w, hsy: -92, hd: 0.3 }, 1); }
    if (s.st === "taunt") { const u = clamp(s.t / 0.95, 0, 1), q = Math.sin(u * PI), k = clamp(q * 2, 0, 1); p = mix(p, (MIND[s.temper] || MIND.vain).taunt(T, u), k); }
    if (s.st === "win") { const q = (MIND[s.temper] || MIND.vain).win(T, s.t); /* a spear is stood on its butt, not in the sand */ if (s.pole && q.aw > 0.5) { q.aw = -1.5; q.hwy = Math.min(q.hwy, -84); q.hwx = 26; } p = mix(p, q, clamp(s.t * 3, 0, 1)); }
    /* a quiet moment with room to spare: everybody fills it in their own way */
    if (s.quirk > 0 && (s.st === "idle" || s.st === "move")) { const u = 1 - s.quirk; p = mix(p, (MIND[s.temper] || MIND.cool).idle(T, u), clamp(Math.sin(u * PI) * 1.8, 0, 1)); }
    if (s.st === "salute") { p = mix(p, { hwx: 22, hwy: -142, aw: -1.5, lean: 0, ffx: 8, fbx: -8, hy: -82 }, 1); }
    if (s.st === "down") { /* rocked back, knees go, then the finger goes up */ const u = clamp(s.t / 0.2, 0, 1), q = U.ease(clamp((s.t - 0.14) / 0.42, 0, 1)); p = mix(p, { lean: -0.46, hx: -16, hy: -74, hwx: -28, hwy: -104, aw: 0.5, hsx: -4, hsy: -130, as: -0.9, ffx: 28, fbx: -30, hd: -0.55 }, U.outQ(u) * (1 - q)); p = mix(p, { hx: -4, hy: -42, lean: 0.36, ffx: 22, ffy: 0, fbx: -36, fby: -2, hwx: 22, hwy: -14, aw: 0.05, hsx: 43, hsy: -114 - Math.sin(T * 3) * 2, as: 1.2, hd: 0.4, kneel: 1 }, q); p.kneel = q > 0.5; p.finger = q > 0.95; }
    p.feel = s.feel || { stagger: "pain", floor: "pain", netted: "worry", taunt: "shout", win: "laugh", down: "sad", dead: "pain", dodge: "worry" }[s.st] || (s.st === "attack" ? (s.t > s.w ? "shout" : "angry") : s.flinch > 0 || (s.react && s.react.t < 0.35 && !/block|parry|jar/.test(s.react.k)) ? "pain" : s.guard ? "angry" : s.tired ? "worry" : { laugh: "laugh", wave: "glad", box: "angry", stretch: "glad" }[s.does] || "");
    if (s.st === "dead") { const fl = p.feel; p = mix(p, { hy: -74, lean: -0.06, fbx: 1, fby: 0, ffx: 13, ffy: -9, hwx: 20, hwy: -150, aw: -0.8, hsx: 15, hsy: -88, as: 0.4, hd: -0.3 }, U.ease(clamp(s.t / 0.5, 0, 1))); p.fall = U.outQ(clamp(s.t / 0.6, 0, 1)); p.feel = fl; }
    return GL.SixArt.extra(p, s);
  };

  Rig.kit = { limb, ik, poly, METAL, STEEL };

  /* the signs of the schools; dress.js adds more, and draws the fighter */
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

  /* beasts */
  const BC = { wolf: ["#6f675c", "#3f3a33", 0.78], boar: ["#4b382b", "#271b14", 0.92], lion: ["#c18a45", "#6e3d17", 1.12], bear: ["#4d3524", "#2a1b12", 1.5], leopard: ["#d2a35a", "#4a3018", 0.98], bull: ["#3a2a22", "#17100c", 1.42] };
  Rig.beast = (c, id, s) => {
    const [col, dk, k] = BC[id], T = s.time, run = s.moving ? s.walk * 0.05 : 0, amp = s.moving ? 15 : 0; let pitch = 0, dy = 0, hd = 0, jaw = 0.1;
    if (s.st === "attack") { const q = s.t < s.w ? -s.t / s.w : s.t < s.w + s.a ? 1 : Math.max(0, 1 - (s.t - s.w - s.a) / s.r); if (s.mv === "pounce") { pitch = q > 0 ? -0.35 * q : 0.18 * -q; dy = q > 0 ? -34 * q : 8 * -q; } hd = q * 12; jaw = q > 0 ? 0.5 : 0.25; }
    if (s.st === "stagger") pitch = -0.15; const dead = s.st === "down" || s.st === "dead", br = Math.sin(T * 4) * 1;
    c.save(); c.scale(k, k); if (dead) { c.translate(0, -12); c.scale(1, 0.6); c.rotate(0.08); } c.translate(0, dy); c.rotate(pitch); c.lineCap = "round"; c.lineJoin = "round";
    const lg = (x, y, ph, far) => { const fx = x + Math.cos(run + ph) * amp + (dead ? 16 : 0), fy = dead ? -8 : -Math.max(0, -Math.sin(run + ph)) * 10 - dy * 0.4, [kx, ky, ax, ay] = ik(x, y, fx, fy - 2, 25, 25, x > 0 ? 1 : -1); limb(c, x, y, kx, ky, id === "bear" ? 11 : id === "leopard" ? 7.6 : 9, 5, col, far); limb(c, kx, ky, ax, ay, 5, 3.8, col, far); c.fillStyle = far ? dk : sh(col, -0.1); c.beginPath(); c.ellipse(ax + 3, ay, 7, 3.6, 0, 0, 7); c.fill(); };
    const by = -48; lg(26, by + 6, 0.5, true); lg(-30, by + 4, 3.4, true);
    c.strokeStyle = dk; c.lineWidth = id === "bear" || id === "boar" ? 5 : 5; if (id !== "bear") { c.beginPath(); c.moveTo(-42, by - 8); c.quadraticCurveTo(-62, by - 4 + Math.sin(T * 5) * 6, -64, by + 16 + Math.sin(T * 5) * 8); c.stroke(); }
    const g = c.createLinearGradient(0, by - 22, 0, by + 18); g.addColorStop(0, sh(col, 0.16)); g.addColorStop(0.6, col); g.addColorStop(1, dk); c.fillStyle = g; c.beginPath(); c.moveTo(-46, by - 4); c.quadraticCurveTo(-40, by - 24 - br, -8, by - (id === "bear" ? 24 : id === "boar" ? 27 : id === "bull" ? 25 : 17) - br); c.quadraticCurveTo(24, by - 28, 40, by - 14); c.quadraticCurveTo(44, by + 10, 24, by + 18); c.quadraticCurveTo(-10, by + 10, -34, by + 16); c.quadraticCurveTo(-50, by + 10, -46, by - 4); c.fill(); c.strokeStyle = "rgba(25,12,5,.7)"; c.lineWidth = 1.2; c.stroke();
    if (id === "boar") { c.strokeStyle = dk; c.lineWidth = 2; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(-26 + i * 5, by - 24); c.lineTo(-31 + i * 5, by - 33); c.stroke(); } }
    if (id === "leopard") { c.strokeStyle = dk; c.lineWidth = 1.7; for (let i = 0; i < 17; i++) { const x = -38 + ((i * 29) % 72), y = by - 13 + ((i * 17) % 24) + (x > 20 ? -4 : 0); c.beginPath(); c.arc(x, y, 2.3 + (i % 3) * 0.5, i, i + 4.6); c.stroke(); } }
    if (id === "bull") { c.fillStyle = sh(col, 0.07); c.beginPath(); c.ellipse(16, by - 17 - br, 21, 13, 0.25, 0, 7); c.fill(); }
    lg(30, by + 6, 3.6, false); lg(-28, by + 4, 0.2, false);
    const X = 48 + hd, Y = by - (id === "boar" ? 2 : id === "bull" ? 7 : 18) + hd * 0.4 + (id === "bull" ? hd * 0.5 : 0);
    if (id === "lion") { c.fillStyle = dk; c.beginPath(); for (let i = 0; i <= 16; i++) { const a = (i / 16) * PI * 2, r = 25 + (i % 2) * 4 + Math.sin(T * 3 + i) * 1; c[i ? "lineTo" : "moveTo"](X - 5 + Math.cos(a) * r * 0.9, Y + Math.sin(a) * r); } c.fill(); c.fillStyle = sh(dk, 0.18); c.beginPath(); c.ellipse(X - 1, Y, 17, 19, 0, 0, 7); c.fill(); } else limb(c, 28, by - 6, X - 4, Y, 16, 12, col);
    c.fillStyle = sh(col, 0.08); c.beginPath(); c.arc(X, Y, 13, 0, 7); c.fill(); c.strokeStyle = "rgba(25,12,5,.7)"; c.stroke();
    if (id === "leopard") { c.fillStyle = dk; [[-5, -7], [-1, -9], [-8, -1], [-3, 5], [2, -8]].forEach(([x, y]) => { c.beginPath(); c.arc(X + x, Y + y, 1.3, 0, 7); c.fill(); }); }
    const mw = id === "boar" ? 22 : id === "bull" ? 19 : 17; c.save(); c.translate(X + 7, Y + 3); c.fillStyle = sh(col, 0.05); c.beginPath(); c.moveTo(-4, -7); c.lineTo(mw, -3); c.lineTo(mw, 3); c.lineTo(-4, 5); c.fill(); c.stroke(); c.save(); c.rotate(jaw); c.fillStyle = dk; c.beginPath(); c.moveTo(-5, 3); c.lineTo(mw - 3, 5); c.lineTo(mw - 6, 9); c.lineTo(-5, 9); c.fill(); c.restore(); if (id === "bull") { c.fillStyle = "#8a7a6a"; c.beginPath(); c.ellipse(mw - 2, 1, 5, 6.5, 0, 0, 7); c.fill(); c.strokeStyle = "#d8b04a"; c.lineWidth = 1.6; c.beginPath(); c.arc(mw + 1, 6, 3.2, 0, 7); c.stroke(); } else { c.fillStyle = "#fff6e0"; poly(c, [mw - 4, 3, mw - 2, 9, mw - 1, 3]); c.fill(); } if (id === "boar") { c.beginPath(); c.moveTo(12, 5); c.quadraticCurveTo(20, 2, 18, -8); c.quadraticCurveTo(14, 0, 9, 3); c.fill(); } c.fillStyle = "#150a05"; c.fillRect(mw - 3, -4, 4, 3.4); c.restore();
    c.fillStyle = "#ffd36a"; c.beginPath(); c.arc(X + 5, Y - 4, 2.2, 0, 7); c.fill(); c.fillStyle = "#150a05"; c.fillRect(X + 5, Y - 5, 1.4, 2.4); c.fillStyle = dk; if (id === "wolf") { poly(c, [X - 8, Y - 9, X - 5, Y - 24, X + 2, Y - 11]); c.fill(); } else { c.beginPath(); c.arc(X - 6, Y - 11, 5, 0, 7); c.fill(); }
    if (id === "bull") { c.lineWidth = 1; c.strokeStyle = "rgba(25,12,5,.7)"; [[0, "#b9a98c"], [1, "#efe4cb"]].forEach(([n, q]) => { const x = X - 5 + n * 6; c.fillStyle = q; c.beginPath(); c.moveTo(x - 4, Y - 9); c.quadraticCurveTo(x + 4, Y - 20, x + 24, Y - 21); c.quadraticCurveTo(x + 12, Y - 14, x + 4, Y - 7); c.closePath(); c.fill(); c.stroke(); }); }
    c.restore();
  };
})(globalThis.GL);
