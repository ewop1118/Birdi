/* Gladiator · combat/fx.js: everything that flies, falls and stays on the sand. Nothing here changes a fight.
   Particles live at (x, z) on the sand and h above it, in one capped list; what lands is painted into the ground, which slowly heals. */
(function (GL) {
  "use strict";
  const U = GL.U, P = GL.P, FX = (GL.FX = {}), R = Math.random, lerp = U.lerp, TAU = Math.PI * 2, rr = (a, b) => a + R() * (b - a);
  let L, V, list = [], bits = [], lakes = [], lens = [], clean = null, healT = 0, rain = 0, night = 0, blood = 1, puffs = null, stains = 0, haze = 0;
  const cap = () => (!GL.set.q || GL.Fight.low ? 90 : 240), lod = () => (!GL.set.q || GL.Fight.low ? 0.5 : 1);
  FX.count = () => list.length; FX.cap = cap; FX.list = () => list;

  /* ---- painted once ---- */
  const soft = (col) => { const q = P.canvas(64, 64), c = q.getContext("2d"), g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, col + "1)"); g.addColorStop(0.35, col + ".5)"); g.addColorStop(1, col + "0)"); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return q; };
  /* a rolled cloud with a lit top and a dark belly, like the rest of the painting */
  const cloud = (top, mid, low, seed) => { const q = P.canvas(96, 72), c = q.getContext("2d"), r = U.make(seed), b = []; for (let i = 0; i < 9; i++) b.push([48 + (r() - 0.5) * 52, 42 + (r() - 0.5) * 22, 9 + r() * 11]); for (const [col, dy, k] of [[low, 3, 1], [mid, 0, 0.96], [top, -4, 0.66]]) { c.fillStyle = col; c.beginPath(); for (const [x, y, s] of b) { c.moveTo(x + s, y); c.arc(x, y + dy, s * k, 0, 7); } c.fill(); } c.globalCompositeOperation = "destination-in"; const g = c.createRadialGradient(48, 40, 12, 48, 40, 46); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.6, "rgba(0,0,0,.75)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 96, 72); return q; };
  FX.reset = (layers, view, o) => {
    L = layers; V = view; list = []; bits = []; lakes = []; lens = []; healT = 0; stains = 0; rain = o.theme === "rain" || o.cond === "mud" ? 1 : 0; night = o.theme === "night" ? 1 : 0; blood = !!GL.set.blood && !o.blunt; const C = o.theme === "sea" ? ["#dcecea", "#a9cfd2", "#5f9aa4"] : rain ? (o.cond === "mud" ? ["#a08a68", "#745d40", "#4a3826"] : ["#b6ab98", "#8d8069", "#5c5141"]) : night ? ["#b99b78", "#8a6d50", "#4c3826"] : ["#f2dcb0", "#d3b07a", "#a27d4b"];
    puffs = [3, 8, 21].map((s) => cloud(...C, s)); FX.soft = FX.soft || { light: soft("rgba(255,214,140,"), red: soft("rgba(120,18,10,"), pale: soft("rgba(255,250,232,") };
    FX.stains = FX.stains || [3, 11, 19, 27].map((n) => stain(n)).concat([3, 11, 19, 27].map((n) => stain(n, 1))); wetAt.clear(); haze = 0;
    if (!FX.veil) { const q = (FX.veil = P.canvas(8, 128)), v = q.getContext("2d"), g = v.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, "rgba(232,204,152,0)"); g.addColorStop(0.55, "rgba(232,204,152,.9)"); g.addColorStop(1, "rgba(214,178,120,.2)"); v.fillStyle = g; v.fillRect(0, 0, 8, 128); }
    clean = P.canvas(L.ground.width / 2, L.ground.height / 2); clean.getContext("2d").drawImage(L.ground, 0, 0, clean.width, clean.height);
  };
  FX.end = () => { list = []; bits = []; lakes = []; lens = []; clean = null; L = null; puffs = null; };

  const add = (o) => { if (list.length < cap()) { o.t = 0; list.push(o); } };
  /* ---- the sand remembers, for a while ---- */
  const gnd = (x, z) => [V.wx(x, z) + 200, V.gy(z) - V.GY0 + 34];
  /* a stain as sand takes it: a soaked middle, a darker lip where it stopped, and grains that stayed dry */
  const stain = (seed, dry) => {
    const q = P.canvas(96, 48), c = q.getContext("2d"), r = U.make(seed), ring = (k, col) => { c.fillStyle = col; c.beginPath(); const n = 16, pt = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, w = k * (0.66 + rad[i] * 0.42); pt.push([48 + Math.cos(a) * 34 * w, 24 + Math.sin(a) * 15 * w]); } for (let i = 0; i <= n; i++) { const a = pt[i % n], b = pt[(i + 1) % n], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (i) c.quadraticCurveTo(a[0], a[1], x, y); else c.moveTo(x, y); } c.fill(); }, rad = Array.from({ length: 16 }, () => r());
    if (dry) { ring(1.02, "rgba(74,34,16,.42)"); ring(0.8, "rgba(96,46,22,.3)"); } else { ring(1.04, "rgba(70,10,5,.72)"); ring(0.9, "rgba(116,20,11,.8)"); c.globalCompositeOperation = "source-atop"; ring(0.5, "rgba(142,30,16,.65)"); c.fillStyle = "rgba(255,190,160,.34)"; c.beginPath(); c.ellipse(40, 19, 11, 1.8, -0.12, 0, TAU); c.fill(); }
    for (let i = 0; i < 5; i++) { const a = r() * TAU, d = 1.05 + r() * 0.3; c.globalCompositeOperation = "source-over"; c.fillStyle = dry ? "rgba(80,38,18,.36)" : "rgba(98,15,8,.72)"; c.beginPath(); c.ellipse(48 + Math.cos(a) * 34 * d, 24 + Math.sin(a) * 15 * d, 1 + r() * 2.4, 0.6 + r() * 1.1, 0, 0, TAU); c.fill(); }
    c.globalCompositeOperation = "destination-out"; for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.5})`; c.fillRect(r() * 96, r() * 48, 1 + r() * 2.4, 0.8 + r()); } return q;
  };
  /* where the sand is wet right now, in coarse squares, so that sandals can carry it away */
  const wetAt = new Map(), cell = (sx, sy) => ((sx / 26) | 0) * 64 + ((sy / 13) | 0);
  const splat = (x, z, r, vx = 0) => {
    if (!blood) return; const q = L.gx, [sx, sy] = gnd(x, z), i = (R() * 4) | 0, k = 1 + Math.min(1.4, Math.abs(vx) / 170), w = r * 3 * k, h = r * 1.35, fl = vx < 0 ? -1 : 1;
    q.save(); q.translate(sx, sy); q.scale(fl, 1); q.globalAlpha = rain ? 0.5 : rr(0.72, 1); q.drawImage(FX.stains[i], -w / 2, -h / 2, w, h); q.restore();
    /* it does not go away: what the fresh sand leaves behind is the dried stain */
    if (r > 1.7) { const d = clean.getContext("2d"); d.save(); d.scale(0.5, 0.5); d.translate(sx, sy); d.globalAlpha = rain ? 0.4 : 0.9; d.drawImage(FX.stains[4 + i], (-w / 2) * 1.12, (-h / 2) * 1.12, w * 1.12, h * 1.12); d.restore(); }
    if (r > 2.6) wetAt.set(cell(sx, sy), 14); stains++;
  };
  /* it goes on spreading for as long as somebody lies in it, and only then the sand drinks it. o.secs: how long */
  FX.pool = (x, z, r, secs = 3) => { if (!blood) return; const old = lakes.find((l) => Math.abs(l.x - x) < 46 && Math.abs(l.z - z) < 16); if (old) { old.r = Math.max(old.r, r) * 1.08; old.secs = Math.max(old.secs, old.t + secs); } else { if (lakes.length > 6) dry(lakes.shift()); lakes.push({ x, z: Math.max(0, z), r, t: 0, secs, i: (R() * 4) | 0, f: R() < 0.5 ? -1 : 1 }); } for (let i = 0; i < 7; i++) splat(x + rr(-1, 1) * r * 1.7, z + rr(-9, 9), rr(1.5, 4)); const [sx, sy] = gnd(x, z); for (let i = -1; i < 2; i++) wetAt.set(cell(sx + i * 24, sy), 24); };
  const lakeAt = (c, l, x, y) => { const k = (0.24 + 0.76 * U.outQ(Math.min(1, l.t / l.secs))) * l.r / 26; c.save(); c.translate(x, y); c.scale(k * l.f, k); GL.Relief.put(c, GL.Gore.pool(l.i)); c.restore(); }, dry = (l) => { for (const [q, m, a] of [[L.gx, 1, 1], [clean.getContext("2d"), 0.5, 0.7]]) { const [sx, sy] = gnd(l.x, l.z); q.save(); q.scale(m, m); q.globalAlpha = a; lakeAt(q, l, sx, sy); q.restore(); } };
  /* pieces: they fly, bounce once and stay. Small ones become part of the ground; a limb keeps its picture. o.draw(c): how it looks */
  FX.bit = (x, z, h, f, i, v = 1) => { if (!blood || !GL.Gore.on() || bits.length > 26) return; bits.push({ x, z: z + rr(-4, 6), h, vx: f * rr(30, 210) * v + rr(-50, 50), vz: rr(-26, 30), vh: rr(90, 300) * v, a: rr(0, 6), va: rr(-15, 15), i, s: rr(0.7, 1.25), t: 0 }); };
  FX.bits = (x, z, h, f, n, v, set) => { for (let i = 0; i < Math.ceil(n * lod()); i++) FX.bit(x, z, h, f, set ? set[(R() * set.length) | 0] : (R() * GL.Gore.BITS) | 0, v); };
  FX.limb = (o) => { if (blood && GL.Gore.on()) bits.push({ t: 0, big: 1, a: 0, s: 1, ...o }); };
  /* blood under pressure: one beat of the heart. a: which way, as an angle on the screen */
  FX.jet = (x, z, h, a, p, n = 3) => { if (!blood) return; n = Math.max(1, Math.round(n * lod())); for (let i = 0; i < n; i++) { const q = a + rr(-0.13, 0.13), v = p * rr(0.62, 1.06); add({ k: "drop", b: 1, c: R() < 0.55 ? "#8f1c11" : "#b8240f", x, z: z + rr(-2, 2), vz: rr(-26, 34), h, vx: Math.cos(q) * v, vh: -Math.sin(q) * v, life: 1.6, sz: rr(1.4, 3.5), g: 760 }); } };
  /* some of it reaches whoever is watching */
  FX.glass = (n) => { if (!blood || !GL.Gore.on() || GL.Fight.low) return; for (let i = 0; i < n && lens.length < 9; i++) { const e = R() < 0.5; lens.push({ x: e ? rr(0.02, 0.2) : rr(0.8, 0.98), y: rr(0.06, 0.6), s: rr(0.6, 1.7), i: (R() * 3) | 0, t: -rr(0, 0.2), life: rr(1.8, 3) }); } };
  FX.lens = (c, W, H, dt) => { if (!lens.length) return; for (const l of lens) { l.t += dt; if (l.t < 0) continue; const q = l.t / l.life; c.save(); c.globalAlpha = Math.min(0.8, l.t * 14) * Math.min(1, (1 - q) * 2.4); c.translate(l.x * W, l.y * H + q * q * 40 * l.s); c.scale(l.s, l.s * (0.4 + Math.min(1, q * 2.4) * 0.6)); GL.Relief.put(c, GL.Gore.bead(l.i)); c.restore(); } lens = lens.filter((l) => l.t < l.life); };
  /* a heel dragged through the sand */
  FX.scuff = (x, z, d, len) => { const q = L.gx, [sx, sy] = gnd(x, z); q.lineCap = "round"; q.lineWidth = 4.5; q.strokeStyle = "rgba(70,38,12,.2)"; q.beginPath(); q.moveTo(sx, sy); q.quadraticCurveTo(sx + (d * len) / 2, sy + rr(-2, 2), sx + d * len, sy + rr(-1, 1)); q.stroke(); q.lineWidth = 1.4; q.strokeStyle = "rgba(255,238,204,.24)"; q.beginPath(); q.moveTo(sx, sy - 3); q.lineTo(sx + d * len, sy - 3); q.stroke(); };
  FX.step_ = (x, z, f) => { const q = L.gx, [sx, sy] = gnd(x, z); if (f && blood) { if (wetAt.has(cell(sx, sy))) f.sole = 5; if (f.sole > 0) { f.sole--; q.save(); q.translate(sx, sy); q.scale(f.face || 1, 1); q.globalAlpha = 0.16 + f.sole * 0.11; q.fillStyle = "#6e150b"; q.beginPath(); q.ellipse(2.4, 0, 4.6, 2.1, 0, 0, TAU); q.ellipse(-5, 0.2, 2.4, 1.6, 0, 0, TAU); q.fill(); q.restore(); return; } } q.fillStyle = "rgba(76,42,14,.17)"; q.beginPath(); q.ellipse(sx, sy, 6.5, 2.4, 0, 0, TAU); q.fill(); };

  /* ---- things that fly ---- */
  FX.dust = (x, z, n, o = {}) => { haze = Math.min(1, haze + n * 0.006); n = Math.max(1, Math.round(n * lod())); for (let i = 0; i < n; i++) add({ k: "puff", x: x + rr(-1, 1) * (o.w || 16), z, h: o.h || 4, vx: (o.d || 0) * rr(40, 130) + rr(-1, 1) * (o.s || 34), vh: rr(8, 34) * (o.up || 1), life: rr(0.45, 0.95), sz: rr(16, 30) * (o.k || 1), i: (R() * 3) | 0, fl: R() < 0.5 ? -1 : 1 }); if (rain) for (let i = 0; i < n; i++) add({ k: "drop", c: "#a9bcc4", x, z, h: 3, vx: rr(-90, 90), vh: rr(60, 170), life: 0.5, sz: 1.5, g: 620 }); };
  const drops = (x, z, h, n, dir, spread, sp) => { for (let i = 0; i < n; i++) { const a = dir + rr(-1, 1) * spread, v = sp * rr(0.35, 1.15); add({ k: "drop", b: 1, c: R() < 0.7 ? "#8f1c11" : "#b32a18", x, z: z + rr(-3, 3), vz: rr(-46, 40), h, vx: Math.cos(a) * v, vh: -Math.sin(a) * v, life: 1.2, sz: R() < 0.25 ? rr(3, 4.6) : rr(1.4, 2.8), g: 760 }); } };
  FX.sparks = (x, z, h, n, dir, spread, sp, hot) => { n = Math.round(n * lod()); for (let i = 0; i < n; i++) { const a = dir + rr(-1, 1) * spread, v = sp * rr(0.35, 1.1); add({ k: "spark", x, z, h, vx: Math.cos(a) * v, vh: -Math.sin(a) * v, life: rr(0.16, 0.42), sz: rr(1, 2.2), g: 720, hot: hot || R() < 0.4 }); } };
  FX.chips = (x, z, h, n, d, col) => { n = Math.round(n * lod()); for (let i = 0; i < n; i++) add({ k: "chip", c: col[(R() * col.length) | 0], x, z, h, vx: d * rr(30, 190) + rr(-40, 40), vh: rr(40, 210), life: rr(0.6, 1.1), sz: rr(2.4, 5), g: 780, a: rr(0, 6), va: rr(-16, 16) }); };
  FX.light = (x, z, h, r, life = 0.16) => add({ k: "light", x, z, h, vx: 0, vh: 0, life, sz: r });
  FX.ghost = (o) => add({ k: "ghost", life: 0.26, vx: 0, vh: 0, h: 0, ...o });
  FX.petals = (x, z, n, w = 240) => { n = Math.round(n * lod()); for (let i = 0; i < n; i++) add({ k: "petal", x: x + rr(-w, w), z: rr(20, z + 60), h: rr(240, 420), vx: rr(-26, 26), vh: -rr(70, 130), life: 4, sz: rr(3.5, 7), c: ["#c3301f", "#a82317", "#f0d6c0", "#e0a83a"][(R() * 4) | 0], a: rr(0, 6) }); };

  /* where a blow of each kind travels, as seen from the one who strikes: angle (down is positive), length of the mark */
  const SW = { cutmid: [0.12, 1.1], cutlow: [0.2, 1.1], slash: [0.85, 1], back: [-0.7, 1], over: [1.25, 1.2], hook: [0.6, 1], off: [0.7, 0.9], cross: [0.8, 1.2], spin: [0.05, 1.2], leap: [1.1, 1.2], slip: [-0.5, 1], chop: [1.05, 1.1], fell: [1.2, 1.3], reap: [0.4, 1.1], sweep: [0.05, 1.3], twist: [-0.3, 0.8], whip: [0.7, 1.1], whip2: [-0.6, 1], lash: [0.3, 1.1], lash2: [-0.4, 1], coil: [0.9, 1.1], scythe: [0.5, 1.2], carve: [0.3, 1], snip: [0.7, 1.2], ridecut: [1, 1.2], ridecut2: [-0.6, 1], vault: [1.2, 1.2] };
  FX.SW = SW;
  const TALL = { head: 152, torso: 112, arm: 118, legs: 46 };
  FX.height = (z) => TALL[z] || 108;
  /* a clean hit. e: the engine's event; pow 0..1; h: height; f: which way the blow went */
  FX.hit = (e, pow, x, h, f) => {
    const mv = e.mv, sw = SW[mv.n], blunt = mv.k === "bash" || mv.k === "punch", dir = f > 0 ? 0 : Math.PI, ang = sw ? sw[0] : 0, z = e.d.z + 2, tilt = f > 0 ? ang : Math.PI - ang;
    add({ k: blunt ? "thump" : "slash", x, z, h, vx: 0, vh: 0, life: blunt ? 0.2 : 0.15 + pow * 0.05, sz: (sw ? 44 * sw[1] : 34) * (0.75 + pow * 0.7), a: tilt, gold: e.rip || e.counter, thin: !sw });
    if (blunt) FX.dust(x, z, 4, { h, d: f * 0.4, k: 0.7, up: 0.5 });
    if (blood && !blunt) {
      /* a thrust sprays back along the blade, a cut throws an arc after it; a heavy or well timed blow throws more */
      const n = Math.round((8 + pow * 30) * lod() * (e.rip || e.counter || e.crit ? 1.35 : 1)); if (sw) drops(x, z, h, n, dir + (f > 0 ? 1 : -1) * (ang * 0.5 - 0.55), 0.42 + pow * 0.2, 170 + pow * 290); else { drops(x, z, h, Math.ceil(n * 0.65), dir - f * 0.3, 0.26, 200 + pow * 280); drops(x, z, h, Math.floor(n * 0.35), dir + Math.PI, 0.5, 110); }
      if (pow > 0.12) for (let j = pow > 0.55 ? 2 : 1; j > 0; j--) add({ k: "gout", x: x + f * 4, z, h, vx: f * 40, vh: 0, life: 0.2 + pow * 0.14, sz: (j > 1 ? 30 : 42) + pow * 52, i: (R() * 5) | 0, a: (j > 1 ? rr(-0.7, 0.7) : 0) + (sw ? (f > 0 ? 1 : -1) * (ang * 0.5 - 0.4) + (f > 0 ? 0 : Math.PI) : f > 0 ? -0.12 : Math.PI + 0.12), fl: R() < 0.5 ? 1 : -1 });
      add({ k: "mist", x: x + f * 8, z, h, vx: f * (30 + pow * 60), vh: 12, life: 0.2 + pow * 0.16, sz: 14 + pow * 24 });
    } else if (!blunt) FX.dust(x, z, 1 + pow * 3, { h, d: f * 0.5, k: 0.55, up: 0.4 });
    if (e.metal) { FX.sparks(x, z, h, 6 + pow * 8, dir + Math.PI, 1, 300 + pow * 160); FX.light(x, z, h, 46 + pow * 30, 0.12); }
    if (pow > 0.4) FX.light(x, z, h, 34 + pow * 52, 0.1);
    if (pow > 0.5) { FX.dust(e.d.x, z, 3 + pow * 4, { d: f, w: 20 }); FX.scuff(e.d.x - f * 6, e.d.z, f, 14 + pow * 34); }
    /* a full swing keeps going, and the point throws up sand */
    if (sw && sw[0] > 0.8 && pow > 0.3) FX.dust(x + f * 26, z, 3, { h: 2, d: f * 0.7, k: 0.7, up: 1.5 });
  };
  /* shield up: wood and bronze take it. A dull arc on the shield's side */
  FX.block = (e, x, h, f, big) => { const wood = /scutum|parmula/.test(e.d.spec && e.d.spec.off); add({ k: "ward", x, z: e.d.z + 2, h, vx: 0, vh: 0, life: 0.2, sz: big ? 46 : 36, a: f > 0 ? Math.PI : 0 }); FX.sparks(x, e.d.z, h, big ? 9 : 5, f > 0 ? Math.PI : 0, 0.9, big ? 300 : 210); if (wood) FX.chips(x, e.d.z, h, big ? 6 : 2, -f, ["#b98a52", "#8a6236", "#d9b27a"]); if (big) FX.dust(e.d.x, e.d.z, 4, { d: f }); };
  FX.parry = (x, z, h, f) => { add({ k: "star", x, z: z + 3, h, vx: 0, vh: 0, life: 0.26, sz: 78, a: rr(0, 0.6) }); add({ k: "ring", x, z: z + 3, h, vx: 0, vh: 0, life: 0.3, sz: 72 }); FX.sparks(x, z, h, 20, f > 0 ? Math.PI + 0.9 : -0.9, 0.8, 480, 1); FX.light(x, z, h, 150, 0.24); };
  FX.clash = (x, z, h) => { add({ k: "star", x, z: z + 3, h, vx: 0, vh: 0, life: 0.2, sz: 60, a: 0.4 }); FX.sparks(x, z, h, 26, -Math.PI / 2, 1.5, 440, 1); FX.light(x, z, h, 170, 0.22); FX.dust(x, z, 3); };
  FX.shatter = (x, z, h, f, wood) => { FX.chips(x, z, h, 14, f, wood ? ["#b98a52", "#8a6236", "#d9b27a", "#5e4022"] : ["#d9c08a", "#8d7a52", "#f2e6bb"]); FX.sparks(x, z, h, 8, f > 0 ? 0 : Math.PI, 1, 300); add({ k: "thump", x, z: z + 2, h, vx: 0, vh: 0, life: 0.24, sz: 62, a: 0 }); FX.dust(x, z, 5, { d: f }); };
  FX.quake = (x, z, k = 1) => { add({ k: "wave", x, z: z - 1, h: 0, vx: 0, vh: 0, life: 0.42, sz: 110 * k }); FX.dust(x, z, 5 * k, { d: 1, w: 24, k: 1.15 }); FX.dust(x, z, 5 * k, { d: -1, w: 24, k: 1.15 }); };
  /* somebody goes into the water */
  FX.splash = (x, z) => { for (let i = 0; i < 34; i++) add({ k: "drop", w: 1, c: i % 3 ? "#dff0f0" : "#8fb6bc", x: x + rr(-22, 22), z, h: rr(0, 12), vx: rr(-150, 150), vh: rr(160, 470), life: 1.3, sz: rr(1.8, 4.6), g: 820 }); for (let i = 0; i < 3; i++) add({ k: "wave", x, z: z + i, h: 0, vx: 0, vh: 0, life: 0.5 + i * 0.22, sz: 80 + i * 40 }); };
  FX.sand = (x, z, f) => { for (let i = 0; i < 14; i++) add({ k: "drop", c: i % 2 ? "#d8b878" : "#b8905a", x, z, h: 120, vx: f * rr(160, 390), vh: rr(-40, 70), life: 0.6, sz: rr(1.6, 3.2), g: 420 }); FX.dust(x + f * 30, z, 3, { h: 118, d: f * 1.6, k: 0.8, up: 0.2 }); };
  FX.bleed = (x, z, h) => { if (blood) add({ k: "drop", b: 1, c: "#8f1c11", x, z, h, vx: rr(-14, 14), vh: 0, life: 1, sz: rr(1.6, 2.6), g: 620 }); };

  const bitAt = (c, b, x, y, still) => { c.save(); c.translate(x, y); if (still && !b.big) c.scale(1, 0.62); c.rotate(b.a); c.scale(b.s, b.s); if (b.draw) b.draw(c); else { const e = GL.Gore.bit(b.i); GL.Relief.line(c, e); GL.Relief.put(c, e); } c.restore(); }, stamp = (b) => { const [sx, sy] = gnd(b.x, b.z); bitAt(L.gx, b, sx, sy, 1); const d = clean.getContext("2d"); d.save(); d.scale(0.5, 0.5); bitAt(d, b, sx, sy, 1); d.restore(); };
  FX.step = (dt) => {
    for (const l of lakes) l.t += dt; while (lakes.length && lakes[0].t > lakes[0].secs + 9) dry(lakes.shift());
    let m = 0; for (const b of bits) { b.t += dt; if (b.still) { bits[m++] = b; continue; } b.vh -= 800 * dt; b.x += b.vx * dt; b.h += b.vh * dt; b.z = U.clamp(b.z + (b.vz || 0) * dt, 0, 250); b.a += b.va * dt; if (b.big && R() < dt * 34) FX.bleed(b.x, b.z, Math.max(4, b.h)); const lo = b.lo || 3; if (b.h <= lo && b.vh < 0) { b.h = lo; splat(b.x, b.z, b.big ? rr(6, 9) : rr(2.4, 4), b.vx); if (b.vh < -150 && !b.b2) { b.b2 = 1; b.vh *= -0.28; b.vx *= 0.45; b.vz = 0; b.va *= 0.5; if (b.big && b.land) b.land(b); } else { b.vx = b.vh = b.va = 0; b.still = 1; if (b.rest !== undefined) b.a = b.rest; if (b.big) FX.pool(b.x, b.z, 9, 4); else { stamp(b); continue; } } } bits[m++] = b; } bits.length = m;
    let n = 0; for (const p of list) {
      p.t += dt; if (p.t >= p.life) continue; if (p.vx || p.vh) { p.x += p.vx * dt; p.h += p.vh * dt; if (p.vz) p.z += p.vz * dt; } if (p.g) p.vh -= p.g * dt; if (p.va) p.a += p.va * dt;
      if (p.k === "puff" || p.k === "mist") { const q = Math.pow(0.05, dt); p.vx *= q; p.vh *= q; }
      if (p.h <= 0 && (p.g || p.k === "petal")) { if (p.b) { splat(p.x, p.z, p.sz * rr(1, 1.9), p.vx); continue; } if (p.k === "drop") continue; p.h = 0; if (p.k === "petal") { p.vx = p.vh = 0; } else if (p.vh < -90) { p.vh *= -0.32; p.vx *= 0.5; } else { p.vh = p.vx = p.va = p.g = 0; } }
      list[n++] = p;
    } list.length = n;
    /* fresh sand blows over old marks */
    haze *= Math.pow(0.93, dt); if ((healT += dt) > 2.5) { healT = 0; for (const [k, v] of wetAt) if (v < 3) wetAt.delete(k); else wetAt.set(k, v - 2.5); L.gx.save(); L.gx.globalAlpha = stains > 90 ? 0.14 : 0.055; L.gx.drawImage(clean, 0, 0, 1900, 300); L.gx.restore(); stains = Math.floor(stains * 0.7); }
  };

  /* back: before the fighters (waves, dust behind them). front: after them */
  FX.draw = (c, front) => {
    if (!front) { for (const l of lakes) lakeAt(c, l, V.wx(l.x, l.z), V.gy(l.z)); for (const b of bits) if (b.still) bitAt(c, b, V.wx(b.x, b.z), V.gy(b.z) - b.h); } else for (const b of bits) if (!b.still) bitAt(c, b, V.wx(b.x, b.z), V.gy(b.z) - b.h);
    let hot = 0; const back = (p) => p.k === "wave" || (p.k === "puff" && p.i === 0 && p.h < 60) || p.k === "ghost";
    for (const p of list) {
      if (back(p) === !!front) continue; const q = 1 - p.t / p.life, x = V.wx(p.x, p.z), y = V.gy(p.z) - p.h, s = p.sz;
      switch (p.k) {
        case "puff": { const w = s * (1.7 + (1 - q) * 1.5), h = w * 0.72; c.globalAlpha = Math.min(1, q * 1.5) * 0.6; c.drawImage(puffs[p.i], x - w / 2, y - h * 0.8, w, h); break; }
        case "mist": { const w = s * (1 + (1 - q) * 1.4) * 2; c.globalAlpha = q * 0.7; c.drawImage(FX.soft.red, x - w / 2, y - w / 2, w, w); break; }
case "gout": { const g = 1 - q, k = ((0.45 + U.outQ(Math.min(1, g * 2.2)) * 0.65) * s) / 84; c.save(); c.translate(x, y); c.rotate(p.a); c.globalAlpha = Math.min(1, q * 2.6); c.scale(k * (1 + g * 0.35), k * p.fl * (1 - g * 0.25)); { const e = GL.Gore.splash(p.i); GL.Relief.line(c, e); GL.Relief.put(c, e); } c.restore(); break; }
        case "drop": { const v = Math.hypot(p.vx, p.vh) || 1, l = 1 + Math.min(1.1, v * 0.0022); c.globalAlpha = 1; if (p.b || p.w) { /* a bead with a thread behind it, thinner the faster it goes */ const ux = p.vx / v, uy = -p.vh / v, w = s * 0.62, tl = s * (1.4 + Math.min(3, v * 0.009)); for (const [e, col] of p.w ? [[0, p.c]] : [[0.7, "#3d0805"], [0, p.c]]) { c.fillStyle = col; c.beginPath(); c.moveTo(x - uy * (w + e), y + ux * (w + e)); c.lineTo(x - ux * (tl + e * 2), y - uy * (tl + e * 2)); c.lineTo(x + uy * (w + e), y - ux * (w + e)); c.arc(x, y, w + e, 0, TAU); c.fill(); } break; } c.fillStyle = p.c; c.beginPath(); c.ellipse(x, y, s * l, s / Math.sqrt(l), Math.atan2(-p.vh, p.vx), 0, TAU); c.fill(); break; }
        case "spark": hot = 1; break;
        case "chip": c.globalAlpha = Math.min(1, q * 3); c.save(); c.translate(x, y); c.rotate(p.a); c.fillStyle = p.c; c.strokeStyle = "rgba(40,18,6,.7)"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-s * 1.4, -s * 0.3); c.lineTo(s * 1.3, -s * 0.5); c.lineTo(s, s * 0.4); c.lineTo(-s, s * 0.5); c.closePath(); c.fill(); c.stroke(); c.restore(); break;
        case "petal": c.globalAlpha = Math.min(1, q * 4); c.fillStyle = p.c; c.beginPath(); c.ellipse(x + (p.h ? Math.sin(p.t * 4 + p.a) * 10 : 0), y, s, s * (p.h ? 0.35 + Math.abs(Math.sin(p.t * 5 + p.a)) * 0.4 : 0.4), p.a + p.t * (p.h ? 2 : 0), 0, TAU); c.fill(); break;
        /* the mark of a blade: a tapered stroke that opens and closes */
        case "slash": { const g = 1 - q, l = s * (0.55 + Math.min(1, g * 3) * 0.4), w = (p.thin ? 6 : 10) * Math.sin(Math.min(1, q * 1.3) * Math.PI * 0.5), b = p.thin ? 0 : -l * 0.34; c.save(); c.translate(x, y); c.rotate(p.a); c.globalAlpha = 1; for (const [k, col] of [[1.7, p.gold ? "rgba(255,170,40,.8)" : "rgba(96,22,10,.5)"], [0.8, "#fff6dc"]]) { c.fillStyle = col; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, b - w * k, l, 0); c.quadraticCurveTo(0, b + w * k, -l, 0); c.fill(); } c.restore(); break; }
        case "thump": { c.save(); c.translate(x, y); c.globalAlpha = q; c.strokeStyle = "#fff0cc"; c.lineCap = "round"; c.lineWidth = 4.5 * q + 0.5; c.beginPath(); for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.2, r0 = s * (0.42 + (1 - q) * 0.5), r1 = r0 + s * 0.34 * q * (i % 2 ? 1 : 0.6); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); } c.stroke(); c.restore(); break; }
        case "ward": c.globalAlpha = q * 0.95; c.lineCap = "round"; for (const [w, col] of [[9, "rgba(214,130,46,.5)"], [3.4, "#ffe2a4"]]) { c.strokeStyle = col; c.lineWidth = w * (0.4 + q * 0.6); c.beginPath(); c.ellipse(x - Math.cos(p.a) * s * 0.55, y, s * 0.62, s * 1.1, 0, p.a - 0.95, p.a + 0.95); c.stroke(); } break;
        case "star": c.save(); c.translate(x, y); c.rotate(p.a); c.globalAlpha = Math.min(1, q * 2.2); for (const [k, col] of [[1, "rgba(255,186,70,.75)"], [0.62, "#fffdf0"]]) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < 14; i++) { const a = (i * TAU) / 14 + (i % 4 === 0 ? 0.12 : 0), r = i % 2 ? s * 0.13 : s * k * [1.15, 0.46, 0.78, 0.5, 1, 0.4, 0.7][i / 2] * (0.55 + (1 - q) * 0.55); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); } c.restore(); break;
        case "ring": c.globalAlpha = q; c.globalAlpha = q * 0.55; c.strokeStyle = "#ffe9a8"; c.lineWidth = 3 * q + 0.4; c.beginPath(); c.arc(x, y, s * (1.7 - q * 1.2), 0, TAU); c.stroke(); break;
        case "wave": c.globalAlpha = q * 0.6; c.strokeStyle = rain ? "#c8d4d8" : "#f4deb2"; c.lineWidth = 8 * q + 1; c.beginPath(); c.ellipse(x, y, s * (1.1 - q * 0.8), s * (1.1 - q * 0.8) * 0.2, 0, 0, TAU); c.stroke(); break;
        case "ghost": c.save(); c.globalAlpha = q * 0.32; c.translate(x, y); c.scale(p.s * p.f, p.s); c.strokeStyle = "#dff3ea"; FX.figure(c, p.p); c.restore(); break;
      }
    }
    c.globalAlpha = 1; if (!front) return;
    /* a hard fight hangs in the air for a while */
    if (haze > 0.06 && !rain && !GL.Fight.low) { c.globalAlpha = haze * (night ? 0.16 : 0.3); c.drawImage(FX.veil, -400, V.GY0 - 60, 3200, 210); c.globalAlpha = 1; }
    if (hot) { c.lineCap = "round"; for (const h of [0, 1]) { c.strokeStyle = h ? "#fff6cc" : "#ffab3a"; c.lineWidth = h ? 1.7 : 2.3; c.beginPath(); for (const p of list) if (p.k === "spark" && !!p.hot === !!h) { const x = V.wx(p.x, p.z), y = V.gy(p.z) - p.h, q = 0.016 + 0.02 * (1 - p.t / p.life); c.moveTo(x, y); c.lineTo(x - p.vx * q, y + p.vh * q); } c.stroke(); } }
    /* steel lights up whoever is standing near it */
    let g = 0; for (const p of list) if (p.k === "light") { if (!g) { c.save(); c.globalCompositeOperation = "lighter"; g = 1; } const q = 1 - p.t / p.life, r = p.sz * (0.8 + q * 0.5) * (night ? 1.5 : 1); c.globalAlpha = q * (night ? 0.75 : 0.5); c.drawImage(FX.soft.light, V.wx(p.x, p.z) - r, V.gy(p.z) - p.h - r, r * 2, r * 2); } if (g) c.restore();
  };
  /* one body as a single thick line, for shadows and for the trace of a dodge */
  FX.figure = (c, p) => { const sn = Math.sin(p.lean), cs = Math.cos(p.lean), nx = p.hx + sn * 54, ny = p.hy - cs * 54; c.lineCap = c.lineJoin = "round"; c.lineWidth = 13; c.beginPath(); c.moveTo(p.ffx, p.ffy - 4); c.lineTo(lerp(p.ffx, p.hx, 0.5) + 8, p.hy * 0.5); c.lineTo(p.hx, p.hy); c.lineTo(lerp(p.fbx, p.hx, 0.5) + 4, p.hy * 0.5); c.lineTo(p.fbx, p.fby - 4); c.moveTo(p.hx - 4, p.hy); c.lineTo(nx - 4, ny); c.moveTo(p.hx + 5, p.hy); c.lineTo(nx + 4, ny); c.lineTo(nx + sn * 16, ny - 15); c.moveTo(nx, ny + 8); c.lineTo(p.hwx, p.hwy); c.moveTo(nx, ny + 8); c.lineTo(p.hsx, p.hsy); c.stroke(); };
  /* the sun throws the shape of the fighter across the sand; torches throw two */
  FX.shadow = (c, x, y, s, f, p, S, air) => {
    c.fillStyle = `rgba(30,12,4,${night ? 0.3 : 0.34})`; const down = p.fall ? 0.5 + Math.abs(p.fall) * 0.5 : 0; c.beginPath(); c.ellipse(x + (p.fall ? -f * 30 * p.fall : 3), y + 3, (40 + down * 26 - air * 0.2) * s, 8.5 * s, 0, 0, TAU); c.fill(); if (rain || Math.abs(p.fall || 0) > 0.2 || !GL.set.q || GL.Fight.low) return;
    const tl = S.weapon ? GL.Rig.tip(S.weapon) : 0; for (const k of night ? [0.62, -0.62] : [-0.52]) { c.save(); c.translate(x, y + 2 + air * 0.1); c.scale(s, s); c.transform(1, 0, k, -0.24, 0, 0); c.scale(f, 1); c.strokeStyle = `rgba(38,16,8,${night ? 0.15 : 0.23})`; FX.figure(c, p); if (tl) { c.lineWidth = 5; c.beginPath(); c.moveTo(p.hwx, p.hwy); c.lineTo(p.hwx + Math.cos(p.aw) * tl, p.hwy + Math.sin(p.aw) * tl); if (S.off === "scutum") { c.moveTo(p.hsx + 6, p.hsy - 40); c.lineTo(p.hsx + 6, p.hsy + 50); } c.stroke(); } c.restore(); }
  };

})(globalThis.GL);
