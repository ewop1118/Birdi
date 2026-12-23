/* Gladiator · render/scars.js: healed wounds. A scar is not a line on the skin but a change in it: a soft halo where the blood once was,
   one lip in shadow and one in light, paler tissue between them that puckers across the cut. Every color is mixed from the skin underneath,
   so the same scar is rosy on a pale fighter and deep brown on a dark one. The side view, the yard and the painted portraits share one brush. */
(function (GL) {
  "use strict";
  const U = GL.U, PI = Math.PI, S = (GL.Scars = {}), lerp = U.lerp, clamp = U.clamp, hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), css = (a, o) => `rgba(${a.map((v) => Math.round(v)).join()},${o.toFixed(3)})`;

  /* where a scar may sit: [x, y, angle, length, width]. The first place that keeps clear of its neighbours wins; f: for women, below or above the wrap */
  const SPOT = {
    head: { eye: [[6.7, -2.6, 1.36, 12.4, 1.5]], cheek: [[4, 3, 0.62, 7.4, 1.3], [2.4, 2.8, 0.62, 6, 1.2]], brow: [[4.6, -7.6, 1.05, 5.4, 1.2], [2.6, -8, 1.05, 4.6, 1.1]], temple: [[-0.4, -5.4, 1.3, 6.4, 1.2]], jaw: [[1.4, 7.4, 0.3, 7, 1.2]], lip: [[8.4, 5.8, 1.7, 5, 1.1], [8.6, 6.8, 1.7, 3.8, 1]], nose: [[9.4, -0.2, 0.3, 4.2, 1], [10.2, 0.4, 0.3, 2.8, 0.9]], old: [[1.6, 0.4, 2.2, 2.8, 0.8]] },
    face: { eye: [[127, 99, 1.6, 56, 5]], cheek: [[73, 119, 0.72, 32, 5]], brow: [[76, 74, 1.12, 28, 4.6]], temple: [[141, 76, 1.42, 22, 4.4]], jaw: [[121, 138, -0.62, 28, 4.6]], lip: [[109, 134, 1.4, 21, 3.8]], nose: [[100, 109, 0.2, 23, 3.6]], old: [[92, 58, 0.6, 9, 3], [70, 100, -0.7, 7, 2.6]] },
    torso: { chest: [[5, -39, 0.62, 22, 2.3], [-5, -41, -0.5, 14, 2]], claws: [[7, -31, 0.95, 19, 1.7], [3, -20, 0.8, 16, 1.6]], ribs: [[8, -21, 0.72, 15, 1.9], [-5, -22, -0.6, 13, 1.8]], collar: [[-1, -50, -0.12, 14, 1.8]], belly: [[3, -13, 0.12, 15, 2], [-4, -11, 0.1, 9, 1.7]], old: [[-7, -36, 0.6, 5, 1.1]] },
    torsoF: { chest: [[-2, -49, 0.3, 14, 2]], claws: [[4, -16, 0.7, 15, 1.5]], ribs: [[8, -19, 0.7, 12, 1.7], [-5, -18, -0.6, 11, 1.6]], collar: [[9, -50, -0.3, 10, 1.6]], belly: [[2, -12, 0.12, 13, 1.8], [-4, -14, 0.5, 9, 1.6]], old: [[-6, -20, 0.6, 5, 1.1]] },
    upper: { shoulder: [[1.5, -1, 0.72, 12, 1.9]], arm: [[20, 0.5, 0.5, 13, 1.9]] }, fore: { fore: [[13, 0, 0.3, 14, 1.7]] }, thigh: { thigh: [[31, 0, 0.42, 15, 2.1]] }, calf: { calf: [[14, 0, 0.32, 15, 1.8]] },
  };
  /* which kind of blow usually lands there, when nobody has chosen */
  const USUAL = { eye: ["cut", "cut", "ragged"], cheek: ["cut", "ragged", "stitch"], brow: ["cut", "ragged"], temple: ["ragged", "cut"], jaw: ["cut", "stitch"], lip: ["cut"], nose: ["cut"], chest: ["cut", "ragged", "stitch"], ribs: ["stab", "cut", "stitch"], collar: ["cut", "ragged"], belly: ["stab", "stitch", "cut"], shoulder: ["cut", "ragged"], arm: ["cut", "stitch"], fore: ["cut", "ragged"], thigh: ["stitch", "ragged", "cut"], calf: ["cut", "stab"], claws: ["claws"], old: ["nicks"] };
  const SIZE = { s: 0.68, m: 1, l: 1.3 }, AGE = { new: 1, healed: 0.42, old: 0.06 };
  const hash = (s) => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 99991; };
  /* a scar earned in the arena starts angry and fades over a season, unless its owner chose otherwise */
  S.age = (o) => { if (o && AGE[o.a] !== undefined) return AGE[o.a]; const d = o && o.d !== undefined && GL.G ? GL.G.day - o.d : 60; return d < 12 ? 1 : clamp(1.05 - d / 95, 0.12, 1); };
  S.style = (id, k) => { const o = (k.scx || {})[id] || {}; if (id === "claws") return "claws"; if (id === "old") return "nicks"; if (o.k && o.k !== "auto") return o.k; const l = USUAL[id] || ["cut"]; return l[hash(id + (k.face || 0)) % l.length]; };

  /* ---- laying them out ---- */
  const seg = (a, k = 1) => { const x = Math.cos(a[2]) * a[3] * 0.5 * k, y = Math.sin(a[2]) * a[3] * 0.5 * k; return [a[0] - x, a[1] - y, a[0] + x, a[1] + y]; };
  const gap = (A, B) => { let m = 1e9; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) m = Math.min(m, Math.hypot(lerp(A[0], A[2], i / 6) - lerp(B[0], B[2], j / 6), lerp(A[1], A[3], i / 6) - lerp(B[1], B[3], j / 6))); return m; };
  S.layout = (part, k, fem) => {
    const T = SPOT[part === "torso" && fem ? "torsoF" : part], have = Object.keys(T).filter((id) => (k.sc || []).includes(id)), out = [];
    for (const id of have) {
      const o = (k.scx || {})[id] || {}, st = S.style(id, k), z = SIZE[o.z] || 1, wide = st === "claws" ? 2.6 : st === "burn" ? 2.2 : st === "stab" ? 1.6 : 1; let best = null;
      for (const p0 of T[id]) for (const sz of [1, 0.8, 0.62]) { const p = p0.slice(); p[3] *= z * sz; p[4] *= (0.75 + z * 0.25) * (0.7 + sz * 0.3); const A = seg(p), room = out.reduce((m, q) => Math.min(m, gap(A, seg(q.p)) - (p[4] * wide + q.p[4] * q.wide) * 0.6), 1e9), sc = room > 0 ? 100 + sz * 10 : room; if (!best || sc > best.sc) best = { sc, id, p, st, wide, fresh: S.age(o), seed: hash(id + part + (k.face || 0)) }; }
      out.push(best);
    }
    return out;
  };

  /* ---- the brush ---- */
  const inks = (skin, f) => {
    const s = hex(skin), l = (s[0] * 0.3 + s[1] * 0.59 + s[2] * 0.11) / 255, d = clamp((0.62 - l) / 0.34, 0, 1);
    return { tissue: mix(mix(s, [255, 246, 234], lerp(0.36, 0.24, d)), d > 0.5 ? [186, 98, 82] : [222, 116, 100], lerp(0.14, 0.42, f)), halo: mix(s, d > 0.5 ? [58, 20, 14] : [176, 70, 52], 0.55), deep: mix(s, [46, 14, 8], lerp(0.56, 0.62, d)), lite: mix(s, [255, 244, 224], lerp(0.62, 0.42, d)), vein: mix(s, [150, 44, 34], 0.6), d };
  };
  /* a tapering, uneven ribbon along a bent line. Returns its spine and both sides */
  const ribbon = (r, x, y, a, len, w, wob, bend) => {
    const n = Math.max(7, Math.round(6 + len / Math.max(1, w * 1.4))), P = [], ca = Math.cos(a), sa = Math.sin(a), lean = 0.42 + r() * 0.16; let j = 0;
    for (let i = 0; i <= n; i++) { const u = i / n, t = (u - 0.5) * len; j = j * 0.45 + (r() - 0.5) * wob * w; const o = Math.sin(u * PI) * bend + j * Math.min(1, Math.sin(u * PI) * 2), th = w * 0.5 * Math.pow(Math.sin(PI * Math.pow(clamp(u, 0.02, 0.98), lean + 0.5)), 0.62) * (0.78 + r() * 0.42); P.push([x + ca * t - sa * o, y + sa * t + ca * o, th]); }
    return P;
  };
  const shape = (c, P, k = 1, dx = 0, dy = 0) => {
    const L = [], R = []; for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / h) * P[i][2] * k, ny = ((b[0] - a[0]) / h) * P[i][2] * k; L.push([P[i][0] + nx + dx, P[i][1] + ny + dy]); R.unshift([P[i][0] - nx + dx, P[i][1] - ny + dy]); }
    const A = [...L, ...R]; c.beginPath(); A.forEach((p, i) => { const q = A[(i + 1) % A.length], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (i) c.quadraticCurveTo(p[0], p[1], mx, my); else c.moveTo(mx, my); }); c.closePath();
  };
  const spine = (c, P, i0 = 0, i1 = P.length - 1) => { c.beginPath(); c.moveTo(P[i0][0], P[i0][1]); for (let i = i0 + 1; i <= i1; i++) c.lineTo(P[i][0], P[i][1]); };
  /* up: which way the light comes from, in the frame of the part */
  function cut(c, I, P, w, o, f, r, up, fine) {
    const [ux, uy] = up; c.lineCap = c.lineJoin = "round";
    for (const [k, q] of [[4.6, 0.05], [3.2, 0.07], [2.1, 0.1]]) { spine(c, P, 1, P.length - 2); c.lineWidth = w * k; c.strokeStyle = css(I.halo, q * o * (0.55 + f * 0.9)); c.stroke(); }
    /* a groove: the lip towards the light throws the shade, the far one catches it */
    shape(c, P, 1.16, ux * w * 0.26, uy * w * 0.26); c.fillStyle = css(I.deep, (0.4 + f * 0.12) * o); c.fill();
    shape(c, P, 1.12, -ux * w * 0.3, -uy * w * 0.3); c.fillStyle = css(I.lite, (0.34 + I.d * 0.06) * o); c.fill();
    shape(c, P, 0.94); c.fillStyle = css(I.tissue, (0.7 + f * 0.16) * o); c.fill();
    if (f > 0.3) { spine(c, P, 1, P.length - 2); c.lineWidth = w * 0.3; c.strokeStyle = css(I.vein, 0.5 * f * o); c.stroke(); }
    /* it never closes evenly: beads of smooth tissue, and folds that pull at the skin beside it */
    c.save(); for (let i = 1; i < P.length - 1; i++) { const [x, y, t] = P[i], a = Math.atan2(P[i + 1][1] - P[i - 1][1], P[i + 1][0] - P[i - 1][0]) + PI / 2 + (r() - 0.5) * 0.7, m = t * (0.9 + r() * (fine ? 1.1 : 0.7)); if (r() < (fine ? 0.45 : 0.75)) { c.lineWidth = w * 0.13; c.strokeStyle = css(r() < 0.55 ? I.deep : I.lite, 0.26 * o); c.beginPath(); c.moveTo(x - Math.cos(a) * m, y - Math.sin(a) * m); c.lineTo(x + Math.cos(a) * m, y + Math.sin(a) * m); c.stroke(); } if (r() < 0.5) { c.fillStyle = css(I.lite, 0.34 * o); c.beginPath(); c.ellipse(x - ux * t * 0.2, y - uy * t * 0.2, t * 0.75, t * 0.36, a - PI / 2, 0, 7); c.fill(); } } c.restore();
  }
  function pit(c, I, x, y, w, o, f, r, up) {
    const g = c.createRadialGradient(x, y, w * 0.2, x, y, w * 2.3); g.addColorStop(0, css(I.halo, 0.34 * o)); g.addColorStop(1, css(I.halo, 0)); c.fillStyle = g; c.beginPath(); c.arc(x, y, w * 2.3, 0, 7); c.fill();
    /* skin drawn together round a hole that closed from the inside */
    for (let i = 0, n = 9; i < n; i++) { const a = (i / n) * 2 * PI + r() * 0.7, l = w * (0.95 + r() * 0.5); c.lineWidth = w * (0.12 + r() * 0.12); c.strokeStyle = css(i % 2 ? I.lite : I.deep, 0.2 * o); c.beginPath(); c.moveTo(x + Math.cos(a) * w * 0.5, y + Math.sin(a) * w * 0.4); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8); c.stroke(); }
    const e = (dx, dy, k, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x + dx, y + dy, w * k, w * k * 0.74, 0.4, 0, 7); c.fill(); }; e(up[0] * w * 0.2, up[1] * w * 0.2, 0.98, css(I.deep, 0.42 * o)); e(-up[0] * w * 0.24, -up[1] * w * 0.24, 0.94, css(I.lite, 0.36 * o)); e(0, 0, 0.84, css(I.tissue, (0.68 + f * 0.15) * o)); e(up[0] * w * 0.1, up[1] * w * 0.1, 0.34, css(I.deep, 0.34 * o));
  }
  function burn(c, I, x, y, a, len, w, o, f, r, up) {
    c.save(); c.translate(x, y); c.rotate(a); const n = 26, X = len * 0.46, Y = w * 2.1; c.fillStyle = css(I.halo, 0.05 * o); for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse((r() - 0.5) * X * 1.1, (r() - 0.5) * Y * 0.8, X * (0.5 + r() * 0.5), Y * (0.5 + r() * 0.4), r() * 3, 0, 7); c.fill(); }
    for (let i = 0; i < n; i++) { const t = r() * 2 * PI, q = Math.sqrt(r()), px = Math.cos(t) * q * X, py = Math.sin(t) * q * Y, k = w * (0.24 + r() * 0.42), e = 1 - q * 0.55; c.fillStyle = css(I.deep, 0.22 * o * e); c.beginPath(); c.ellipse(px + up[0] * k * 0.3, py + up[1] * k * 0.3, k * 1.2, k * 0.8, r() * 3, 0, 7); c.fill(); c.fillStyle = css(r() < 0.35 ? I.lite : I.tissue, (0.38 + f * 0.12) * o * e); c.beginPath(); c.ellipse(px, py, k * 1.1, k * 0.7, r() * 3, 0, 7); c.fill(); } c.restore();
  }
  const one = (c, I, q, o, up, fine) => {
    const r = U.make(q.seed + 3), [x, y, a, len, w] = q.p, f = q.fresh, b = (r() - 0.5) * len * 0.16;
    switch (q.st) {
      case "ragged": { const P = ribbon(r, x, y, a, len, w * 1.2, 0.72, b * 1.7), m = P[Math.floor(P.length * (0.35 + r() * 0.25))]; cut(c, I, ribbon(r, m[0] + Math.cos(a + 0.8) * len * 0.13, m[1] + Math.sin(a + 0.8) * len * 0.13, a + 0.8, len * 0.28, w * 0.6, 0.8, 0), w * 0.6, o * 0.85, f, r, up, fine); return cut(c, I, P, w * 1.15, o, f, r, up, fine); }
      case "stitch": { const P = ribbon(r, x, y, a, len, w * 0.72, 0.35, b * 0.6), n = Math.max(3, Math.round(len / (w * 1.9))); for (let i = 0; i < n; i++) { const p = P[Math.round(lerp(1, P.length - 2, i / (n - 1)))], t = a + PI / 2 + (r() - 0.5) * 0.35, h = w * (0.8 + r() * 0.3), cx = Math.cos(t) * h, sy = Math.sin(t) * h; c.lineCap = "round"; c.lineWidth = w * 0.24; c.strokeStyle = css(I.deep, 0.3 * o); c.beginPath(); c.moveTo(p[0] - cx + up[0] * w * 0.12, p[1] - sy + up[1] * w * 0.12); c.lineTo(p[0] + cx + up[0] * w * 0.12, p[1] + sy + up[1] * w * 0.12); c.stroke(); c.strokeStyle = css(I.tissue, 0.55 * o); c.lineWidth = w * 0.2; c.beginPath(); c.moveTo(p[0] - cx, p[1] - sy); c.lineTo(p[0] + cx, p[1] + sy); c.stroke(); for (const k of [-1, 1]) { c.fillStyle = css(I.deep, 0.38 * o); c.beginPath(); c.arc(p[0] + cx * k, p[1] + sy * k, w * 0.16, 0, 7); c.fill(); } } return cut(c, I, P, w * 0.72, o, f, r, up, fine); }
      case "stab": return pit(c, I, x, y, Math.min(w * 1.25, len * 0.22), o, f, r, up);
      case "burn": return burn(c, I, x, y, a, len, w, o, f, r, up);
      case "claws": for (let i = 0; i < 3; i++) { const k = (i - 1) * w * 2, z = [0.86, 1, 0.72][i]; cut(c, I, ribbon(r, x - Math.sin(a) * k + r() - 0.5, y + Math.cos(a) * k, a + (i - 1) * 0.05, len * z, w * (0.85 + r() * 0.3), 0.5, b + len * 0.06), w, o, f, r, up, fine); } return;
      case "nicks": return;
      default: return cut(c, I, ribbon(r, x, y, a, len, w, 0.42, b), w, o, f, r, up, fine);
    }
  };
  /* small ones, wherever there is room */
  const NICK = { head: [[1.6, 0.6, 2.2, 2.6, 0.7], [-3, -7, 0.7, 2.4, 0.7], [5.6, 7.8, 0.5, 2.4, 0.7]], face: [[92, 56, 0.6, 9, 2.6], [68, 128, 0.9, 8, 2.4], [138, 118, -0.7, 8, 2.4], [116, 62, 2.4, 7, 2.2]], torso: [[-7, -36, 0.7, 5, 1], [12, -22, -0.7, 4.6, 1], [1, -26, 0.5, 4.4, 0.9], [13, -46, 0.8, 4.6, 1], [-6, -20, -0.6, 4.6, 0.9], [-9, -46, 0.3, 4, 0.9], [7, -11, 0.9, 3.6, 0.9]], torsoF: [[-7, -20, 0.7, 4.6, 0.9], [11, -21, -0.7, 4.2, 0.9], [2, -21, 0.5, 4, 0.9], [-10, -49, 0.3, 4, 0.9], [7, -11, 0.9, 3.6, 0.9]] };
  /* part: head, face, torso, upper, fore, thigh, calf. k: {skin, sc, scx, scv, face} */
  S.paint = (c, part, k, fem, only, o1 = 1) => {
    const L = S.layout(part, k, fem), v = clamp(k.scv ?? 1, 0, 1) * o1; if (!L.length || v < 0.03) return; const up = part === "torso" || part === "face" || part === "head" ? [0.6, -0.8] : [0.25, -0.97];
    for (const q of L) { if (only && !only.includes(q.id)) continue; const I = inks(k.skin, q.fresh), o = v * lerp(0.7, 1, q.fresh); if (q.id === "old") { const r = U.make(q.seed); for (const p of NICK[part === "torso" && fem ? "torsoF" : part] || []) { if (L.some((z) => z !== q && gap(seg(p), seg(z.p)) < z.p[4] * z.wide + 1)) continue; cut(c, I, ribbon(r, p[0], p[1], p[2], p[3], p[4], 0.3, 0.3), p[4], o * 0.8, q.fresh, r, up); } } else one(c, I, q, o, up, part === "face"); }
  };

  /* ---- on a moving body: painted once at four times the size, then laid on the limb like skin ---- */
  const BOX = { head: [-13, -16, 28, 34], torso: [-22, -59, 46, 62], upper: [-10, -11, 44, 22], fore: [-6, -8, 40, 16], thigh: [-6, -13, 54, 26], calf: [-6, -9, 52, 18] }, HALF = { upper: 7.6, fore: 5.4, thigh: 9.4, calf: 6 }, IDS = { head: ["eye", "cheek", "brow", "temple", "jaw", "lip", "nose", "old"], torso: ["chest", "claws", "ribs", "collar", "belly", "old"], upper: ["shoulder", "arm"], fore: ["fore"], thigh: ["thigh"], calf: ["calf"] }, Q = 4;
  const store = new Map(); S.IDS = IDS;
  S.key = (k, fem) => k.skin + (fem ? "f" : "m") + (k.face || 0) + "|" + (k.scv ?? 1);
  const sprite = (part, k, fem) => {
    const mine = IDS[part].filter((id) => k.sc.includes(id)); if (!mine.length) return null; const x = k.scx || {}, key = part + S.key(k, fem) + mine.map((id) => id + (x[id] ? (x[id].k || "") + (x[id].z || "") + Math.round(S.age(x[id]) * 12) : "")).join(); let e = store.get(key);
    if (e) return e; if (store.size > 70) { const old = store.keys().next().value; store.get(old).width = 0; store.delete(old); }
    const [bx, by, w, h] = BOX[part]; e = document.createElement("canvas"); e.width = w * Q; e.height = h * Q; const c = e.getContext("2d"); c.scale(Q, Q); c.translate(-bx, -by); S.paint(c, part, k, fem);
    /* the skin turns away from us at the edges, and the scar goes with it */
    if (HALF[part]) { const m = HALF[part], g = c.createLinearGradient(0, -m * 1.12, 0, m * 1.12); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.2, "rgba(0,0,0,.85)"); g.addColorStop(0.42, "#000"); g.addColorStop(0.72, "rgba(0,0,0,.88)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.globalCompositeOperation = "destination-in"; c.fillStyle = g; c.fillRect(bx, by, w, h); }
    if (part === "torso") { const g = c.createLinearGradient(-20, 0, 20, 0); g.addColorStop(0, "rgba(0,0,0,.1)"); g.addColorStop(0.25, "rgba(0,0,0,.8)"); g.addColorStop(0.5, "#000"); g.addColorStop(0.82, "#000"); g.addColorStop(1, "rgba(0,0,0,.25)"); c.globalCompositeOperation = "destination-in"; c.fillStyle = g; c.fillRect(bx, by, w, h); }
    store.set(key, e); return e;
  };
  /* in the frame of the part: along the bone for limbs, wide stretches it across */
  S.lay = (c, part, s, wide = 1) => { if (!s.sk.sc.length) return; const e = sprite(part, s.sk, s.fem); if (!e) return; const [x, y, w, h] = BOX[part]; c.drawImage(e, x, y * wide, w, h * wide); };
  S.count = () => store.size;
})(globalThis.GL);
