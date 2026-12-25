/* Gladiator · render/relief.js: things with a surface. A part of a body or a piece of armor is not drawn flat: it is painted three times over,
   as color, as height and as material, and then lit as one object. So a strap presses into the shoulder below it, a scratch is a groove in the
   bronze, a scar is a change in the skin, and dirt collects where dirt collects. Every part is made once, kept, and only moved after that. */
(function (GL) {
  "use strict";
  const U = GL.U, R = (GL.Relief = {}), PI = Math.PI;
  /* what a surface is made of. The number is what the height canvas holds in blue */
  const M = (R.M = { cloth: 0, hair: 50, wet: 84, skin: 100, leather: 150, wood: 200, metal: 250 });
  /* a level of red is a layer worn on top; green is fine relief around the middle. In units of the figure */
  const KR = 12 / 255, KG = 3 / 127;
  const paths = new Map(), D = (R.D = (d) => { if (typeof d !== "string") return d; let p = paths.get(d); if (!p) { if (paths.size > 3000) paths.clear(); paths.set(d, (p = new Path2D(d))); } return p; });

  /* ---- noise, made once: a fine grain and a slow drift ---- */
  const N = 128, fine = new Float32Array(N * N), slow = new Float32Array(N * N), streak = new Float32Array(N * N);
  (() => {
    const r = U.make(4177), raw = new Float32Array(N * N); for (let i = 0; i < raw.length; i++) raw[i] = r() * 2 - 1;
    const at = (a, x, y) => a[(y & (N - 1)) * N + (x & (N - 1))];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; fine[i] = (raw[i] * 2 + at(raw, x + 1, y) + at(raw, x, y + 1)) / 2.6; let s = 0; for (let k = -6; k <= 6; k++) s += at(raw, x + k, y); streak[i] = s / 5; }
    for (const [g, w] of [[16, 0.55], [8, 0.3], [32, 0.4]]) { const m = N / g, L = new Float32Array(m * m); for (let i = 0; i < L.length; i++) L[i] = r() * 2 - 1; const q = (x, y) => L[((y + m) % m) * m + ((x + m) % m)]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = Math.floor(x / g), Y = Math.floor(y / g); let u = (x % g) / g, v = (y % g) / g; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); slow[y * N + x] += w * ((q(X, Y) * (1 - u) + q(X + 1, Y) * u) * (1 - v) + (q(X, Y + 1) * (1 - u) + q(X + 1, Y + 1) * u) * v); } }
  })();

  /* ---- the two canvases everything is painted on ---- */
  let cc, hc, c, h, W0 = 0, H0 = 0, A = null, B = null, Z = null;
  const room = (w, hh) => { if (cc && w <= W0 && hh <= H0) return; W0 = Math.max(w, W0, 256); H0 = Math.max(hh, H0, 256); cc = document.createElement("canvas"); hc = document.createElement("canvas"); for (const k of [cc, hc]) { k.width = W0; k.height = H0; } c = cc.getContext("2d", { willReadFrequently: true }); h = hc.getContext("2d", { willReadFrequently: true }); A = new Float32Array(W0 * H0); B = new Float32Array(W0 * H0); Z = new Float32Array(W0 * H0); };
  const lv = (u) => Math.max(0, Math.min(255, Math.round(u / KR)));

  /* the hand that paints. Every method marks color and height together */
  const K = (R.K = {
    both(f) { f(c); f(h); }, save() { c.save(); h.save(); }, restore() { c.restore(); h.restore(); }, translate(x, y) { c.translate(x, y); h.translate(x, y); }, rotate(a) { c.rotate(a); h.rotate(a); }, scale(x, y) { c.scale(x, y); h.scale(x, y); }, clip(d) { c.clip(D(d)); h.clip(D(d)); }, get c() { return c; },
    at(x, y, a, s, fn) { K.save(); K.translate(x, y); if (a) K.rotate(a); if (s && s !== 1) K.scale(s, s); fn(); K.restore(); },
    in(d, fn) { K.save(); K.clip(d); fn(); K.restore(); },
    /* a layer: l how far it stands off, b how round its edge is, m what it is made of. ink: a drawn edge */
    fill(d, col, o = {}) {
      const p = D(d), m = o.m ?? M.skin, l = o.l ?? 0, b = o.b ?? 0; if (o.a !== undefined) c.globalAlpha = o.a; c.fillStyle = col; c.fill(p); c.globalAlpha = 1;
      if (!o.flat) { h.fillStyle = `rgb(${lv(l)},128,${m})`; h.fill(p); if (b) { h.save(); h.clip(p); h.lineJoin = "round"; const n = b > 1.4 ? 5 : 3, dr = o.drop ?? Math.min(l, b * 0.8); for (let i = 0; i < n; i++) { const q = 1 - i / n, e = 1 - Math.sqrt(1 - q * q); h.strokeStyle = `rgb(${lv(l - dr * e)},128,${m})`; h.lineWidth = b * 2 * q; h.stroke(p); } h.restore(); } }
      if (o.ink) { c.strokeStyle = o.inkc || "rgba(34,14,6,.8)"; c.lineWidth = o.ink; c.lineJoin = "round"; c.stroke(p); }
    },
    dot(x, y, r, col, o = {}) { const k = `M${x - r} ${y} A${r} ${r} 0 1 0 ${x + r} ${y} A${r} ${r} 0 1 0 ${x - r} ${y} Z`; K.fill(k, col, { m: M.metal, l: 2.4, b: r, drop: r * 0.9, ...o }); },
    /* color only: paint, dye, dirt */
    tint(d, col, a = 1) { c.globalCompositeOperation = "source-atop"; c.globalAlpha = a; c.fillStyle = col; c.fill(D(d)); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; },
    ink(d, col, w = 1, a = 1, over = 0) { if (!over) c.globalCompositeOperation = "source-atop"; c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.lineJoin = "round"; c.stroke(D(d)); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; },
    /* a groove: deep in units, dark by a little */
    cut(d, w = 1, deep = 0.8, a = 0.35, col = "#1e0b04") { const p = D(d), g = Math.max(0, 128 - deep / KG); h.lineCap = h.lineJoin = "round"; h.globalCompositeOperation = "multiply"; h.strokeStyle = `rgb(255,${Math.round((g / 128) * 255)},255)`; h.lineWidth = w; h.stroke(p); h.globalCompositeOperation = "source-over"; if (a) K.ink(p, col, w * 0.8, a); },
    ridge(d, w = 1, up = 0.6, col, a = 1) { const p = D(d); h.lineCap = h.lineJoin = "round"; h.globalCompositeOperation = "lighter"; h.strokeStyle = `rgb(0,${Math.min(127, Math.round(up / KG))},0)`; h.lineWidth = w; h.stroke(p); h.globalCompositeOperation = "source-over"; if (col) K.ink(p, col, w, a); },
    /* what is there becomes something else, and keeps its shape */
    mat(d, m) { const p = D(d); h.globalCompositeOperation = "multiply"; h.fillStyle = "rgb(255,255,0)"; h.fill(p); h.globalCompositeOperation = "lighter"; h.fillStyle = `rgb(0,0,${m})`; h.fill(p); h.globalCompositeOperation = "source-over"; },
    /* a wet film over whatever is there. up: how thick it stands */
    coat(d, col, a = 1, up = 0.3, m = M.wet) { const p = D(d); K.tint(p, col, a); if (m !== null) K.mat(p, m); if (up) { h.globalCompositeOperation = "lighter"; h.fillStyle = `rgb(0,${Math.min(127, Math.round(up / KG))},0)`; h.fill(p); h.globalCompositeOperation = "source-over"; } },
    /* what lies at a point: its material, or -1 for nothing */
    what(x, y) { const t = h.getTransform(), X = Math.round(t.a * x + t.c * y + t.e), Y = Math.round(t.b * x + t.d * y + t.f); if (X < 0 || Y < 0 || X >= W0 || Y >= H0) return -1; if (!c.getImageData(X, Y, 1, 1).data[3]) return -1; return h.getImageData(X, Y, 1, 1).data[2]; },
    /* torn away: neither color nor height */
    rip(d) { const p = D(d); for (const x of [c, h]) { x.globalCompositeOperation = "destination-out"; x.fillStyle = "#000"; x.fill(p); x.globalCompositeOperation = "source-over"; } h.globalCompositeOperation = "destination-over"; h.fillStyle = "rgb(0,128,100)"; h.fill(p); h.globalCompositeOperation = "source-over"; },
    /* a hair or a thread: it lies on whatever is there and may stick out past the edge */
    strand(d, w, l, up, col, a = 1, m = M.hair) { const p = D(d); h.lineCap = h.lineJoin = "round"; h.strokeStyle = `rgb(${lv(l)},${128 + Math.min(120, Math.round(up / KG))},${m})`; h.lineWidth = w; h.stroke(p); K.ink(p, col, w, a, 1); },
    /* the same, for a path that is already made and a hand in a hurry */
    lay(p, w, l, up, col, a) { h.strokeStyle = `rgb(${lv(l)},${128 + Math.min(120, Math.round(up / KG))},50)`; h.lineWidth = w; h.stroke(p); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = w; c.stroke(p); c.globalAlpha = 1; },
    slab(p, l, col) { h.fillStyle = `rgb(${lv(l)},128,50)`; h.fill(p); c.fillStyle = col; c.fill(p); },
    /* a soft swelling or hollow. big: how it moves the whole layer, for muscles */
    bump(x, y, rx, ry, a, up) { h.save(); h.translate(x, y); h.rotate(a); h.scale(rx, ry); const g = h.createRadialGradient(0, 0, 0, 0, 0, 1), q = Math.abs(up) / KG; if (up > 0) { h.globalCompositeOperation = "lighter"; for (const [t, k] of [[0, 1], [0.35, 0.86], [0.7, 0.36], [1, 0]]) g.addColorStop(t, `rgb(0,${Math.min(127, Math.round(q * k))},0)`); } else { h.globalCompositeOperation = "multiply"; for (const [t, k] of [[0, 1], [0.35, 0.86], [0.7, 0.36], [1, 0]]) g.addColorStop(t, `rgb(255,${Math.max(0, Math.round(255 * (1 - (q * k) / 128)))},255)`); } h.fillStyle = g; h.beginPath(); h.arc(0, 0, 1, 0, 7); h.fill(); h.restore(); },
    blush(x, y, rx, ry, a, col, al) { c.save(); c.globalCompositeOperation = "source-atop"; c.translate(x, y); c.rotate(a); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, col); g.addColorStop(1, col + "00"); c.globalAlpha = al; c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); },
    stitch(d, col = "#e0c48a", w = 0.7) { const p = D(d); K.cut(p, w * 1.8, 0.4, 0.25); for (const x of [c, h]) x.setLineDash([1.7, 1.5]); K.ridge(p, w, 0.7, col); for (const x of [c, h]) x.setLineDash([]); },
    rivet(x, y, r, col) { K.dot(x, y, r, col, { l: 4 }); },
    /* the outer part of a shape fades out, so that two parts of one body meet without a seam */
    fade(x0, y0, x1, y1) { c.save(); c.globalCompositeOperation = "destination-out"; const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, "#000"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(-400, -400, 800, 800); c.restore(); },
  });

  const box = (S, O, w, hh, r) => { const n = 2 * r + 1; for (let y = 0; y < hh; y++) { const i0 = y * w; let s = 0; for (let k = -r; k <= r; k++) s += S[i0 + Math.min(w - 1, Math.max(0, k))]; for (let x = 0; x < w; x++) { Z[i0 + x] = s / n; s += S[i0 + Math.min(w - 1, x + r + 1)] - S[i0 + Math.max(0, x - r)]; } } for (let x = 0; x < w; x++) { let s = 0; for (let k = -r; k <= r; k++) s += Z[Math.min(hh - 1, Math.max(0, k)) * w + x]; for (let y = 0; y < hh; y++) { O[y * w + x] = s / n; s += Z[Math.min(hh - 1, y + r + 1) * w + x] - Z[Math.max(0, y - r) * w + x]; } } };

  /* something laid over the rest that stays the same while the rest changes, such as the hair over a face that frowns: painted once by itself, color and height, and then only put down */
  const layers = new Map(); let at0 = null;
  R.layer = (key, bx, paint) => {
    if (!at0) return paint(K); const Q = at0[1], id = key + "@" + Q, w = Math.ceil(bx[2] * Q), H = Math.ceil(bx[3] * Q); let L = layers.get(id); if (L) { layers.delete(id); layers.set(id, L); } else {
      const mk = () => { const k = document.createElement("canvas"); k.width = w; k.height = H; const x = k.getContext("2d"); x.scale(Q, Q); x.translate(-bx[0], -bx[1]); x.lineJoin = x.lineCap = "round"; return x; }, a = mk(), b = mk(), c0 = c, h0 = h, b0 = R.bx; c = a; h = b; R.bx = bx; try { paint(K); } finally { c = c0; h = h0; R.bx = b0; } b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "destination-in"; b.drawImage(a.canvas, 0, 0); L = [a.canvas, b.canvas]; layers.set(id, L); if (layers.size > 36) layers.delete(layers.keys().next().value); }
    const x = Math.round((bx[0] - at0[0][0]) * Q), y = Math.round((bx[1] - at0[0][1]) * Q); for (const [k, i] of [[c, 0], [h, 1]]) { k.save(); k.setTransform(1, 0, 0, 1, 0, 0); k.globalAlpha = 1; k.globalCompositeOperation = "source-over"; k.drawImage(L[i], x, y); k.restore(); }
  };

  /* box: [x, y, w, h] in units. o.form(x, y): the volume underneath. o.light: where it comes from. o.wear 0..1. o.far: the arm on the other side */
  R.make = (bx, Q, paint, o = {}) => {
    const w = Math.ceil(bx[2] * Q), H = Math.ceil(bx[3] * Q); room(w, H);
    for (const x of [c, h]) { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; } c.clearRect(0, 0, w, H); h.fillStyle = "rgb(0,128,100)"; h.fillRect(0, 0, w, H); for (const x of [c, h]) { x.save(); x.beginPath(); x.rect(0, 0, w, H); x.clip(); x.scale(Q, Q); x.translate(-bx[0], -bx[1]); x.lineJoin = x.lineCap = "round"; }
    R.bx = o.cull === 0 ? null : bx; at0 = [bx, Q]; paint(K); R.bx = at0 = null; c.restore(); h.restore(); c.setTransform(1, 0, 0, 1, 0, 0); h.setTransform(1, 0, 0, 1, 0, 0);
    const im = c.getImageData(0, 0, w, H), P = im.data, V = h.getImageData(0, 0, w, H).data, form = o.form, wear = o.wear || 0, far = o.far ? 0.74 : 1, sd = (o.seed || 0) * 37;
    for (let y = 0, i = 0, j = 0; y < H; y++) { const uy = bx[1] + (y + 0.5) / Q; for (let x = 0; x < w; x++, i++, j += 4) { if (!P[j + 3]) { A[i] = -1; continue; } const m = V[j + 2], n = (((y + sd) & 127) << 7) + ((x + sd) & 127); let f = V[j] * KR + (V[j + 1] - 128) * KG; if (o.only && (m < 75 || m > 92)) P[j + 3] = 0; if (form) f += form(bx[0] + (x + 0.5) / Q, uy); if (m < 25) f += ((x + y) & 1 ? 0.05 : -0.05) + fine[n] * 0.05; else if (m > 125 && m < 175) f += fine[n] * 0.12 + slow[n] * 0.2; else if (m > 175 && m < 225) f += streak[n] * 0.2; else if (m > 225) f += slow[n] * 0.22 * (0.5 + wear); else if (m > 75) f += fine[n] * 0.022; A[i] = f; } }
    /* smooth out the steps of the canvas, then a wide blur: what lies lower than its surroundings is in the shade */
    box(A, B, w, H, 1); const S = A; A = B; B = S; const wide = Math.max(2, Math.round(Q * 1.7)); box(A, B, w, H, wide);
    const L = o.light || [0.46, -0.62, 0.64], lx = L[0], ly = L[1], lz = L[2], hz = Math.hypot(lx, ly, lz + 1), gx = lx / hz, gy = ly / hz, gz = (lz + 1) / hz, g0 = Q * 0.5;
    for (let y = 0, i = 0, j = 0; y < H; y++) for (let x = 0; x < w; x++, i++, j += 4) {
      if (!P[j + 3]) continue; const m = V[j + 2], n = (((y + sd) & 127) << 7) + ((x + sd) & 127), h0 = A[i], hl = x ? A[i - 1] : h0, hr = x < w - 1 ? A[i + 1] : h0, hu = y ? A[i - w] : h0, hd = y < H - 1 ? A[i + w] : h0;
      let nx = (hl - hr) * g0, ny = (hu - hd) * g0, k = nx * nx + ny * ny; if (k > 9) { k = 3 / Math.sqrt(k); nx *= k; ny *= k; k = 9; } const iz = 1 / Math.sqrt(k + 1); nx *= iz; ny *= iz;
      const d = nx * lx + ny * ly + iz * lz, sp = Math.max(0, nx * gx + ny * gy + iz * gz), cav = B[i] - h0; let t = d * 0.5 + 0.5; t = (t - 0.3) / 0.62; t = t < 0 ? 0 : t > 1 ? 1 : t; t = t * t * (3 - 2 * t); let ao = 1 - Math.max(0, Math.min(0.62, cav * (m > 225 ? 0.3 : 0.4)));
      let r = P[j], g = P[j + 1], b = P[j + 2], s = 0;
      if (m > 225) { /* metal mirrors its surroundings: a bright sky, a dark rim, warm sand from below */
        const e = d, mir = e < -0.1 ? 0.3 : e < 0.35 ? 0.3 + (e + 0.1) * 0.75 : e < 0.72 ? 0.64 + (e - 0.35) * 1.25 : e < 0.9 ? 1.1 + (e - 0.72) * 0.9 : 1.26 - (e - 0.9) * 1.6; const p2 = sp * sp, p8 = p2 * p2 * p2 * p2; s = p8 * p8 * p8 * p8 * (0.95 - wear * 0.5); const st = 1 + slow[n] * (0.07 + wear * 0.22) + fine[n] * 0.03; k = mir * st; r *= k; g *= k; b *= k * (ny > 0.2 ? 0.9 : 1);
        /* rubbed bright on the edges, tarnished in the creases */ if (cav < -0.16) { const q = Math.min(0.45, (-cav - 0.16) * 0.9) * (0.6 + slow[n]); if (q > 0) { r += (255 - r) * q; g += (240 - g) * q; b += (205 - b) * q; } } if (wear > 0 && cav > 0.05) { const q = Math.min(0.55, cav * 1.4) * wear; r += (52 - r) * q; g += (58 - g) * q; b += (38 - b) * q; } if (wear > 0.3 && slow[n] > 0.5) { const q = (slow[n] - 0.5) * wear * 0.9; r += (92 - r) * q; g += (58 - g) * q; b += (30 - b) * q; }
      } else if (m > 175) { const q = 1 + streak[n] * 0.13 + slow[n] * 0.08; k = (0.46 + t * 0.7) * q; r *= k; g *= k * 0.985; b *= k * 0.96; s = sp > 0.9 ? (sp - 0.9) * 0.7 : 0; if (wear) { const z = Math.max(0, cav) * wear * 0.8; r *= 1 - z; g *= 1 - z; b *= 1 - z; }
      } else if (m > 125) { const q = 1 + slow[n] * (0.1 + wear * 0.16) + fine[n] * 0.05; k = (0.42 + t * 0.72) * q; r *= k; g *= k * 0.98; b *= k * 0.95; const p2 = sp * sp, p8 = p2 * p2 * p2 * p2; s = p8 * p8 * 0.2 * (1 - wear * 0.6); if (cav < -0.2) { const z = Math.min(0.3, (-cav - 0.2) * 0.6) * (0.4 + wear); r += (196 - r) * z; g += (150 - g) * z; b += (98 - b) * z; }
      } else if (m > 75 && m < 93) { /* blood and open flesh: dark in the hollows, and every edge has a hard wet light on it */ k = 0.34 + t * 0.74; r *= k * 1.06; g *= k * 0.94; b *= k * 0.94; const p2 = sp * sp, p8 = p2 * p2 * p2 * p2; s = p8 * p8 * p8 * 0.78 + p8 * 0.08;
      } else if (m > 75) { /* skin: the shade is never black, it is red */ const v = fine[n] * 0.018 + slow[n] * 0.035; r *= 0.6 + t * 0.5 + v; g *= 0.45 + t * 0.62 + v; b *= 0.42 + t * 0.62 + v; const p2 = sp * sp, p8 = p2 * p2 * p2 * p2; s = p8 * p2 * p2 * 0.13; ao = 1 - (1 - ao) * 0.8;
      } else if (m > 25) { k = 0.42 + t * 0.78; r *= k; g *= k; b *= k; const p2 = sp * sp, p8 = p2 * p2 * p2 * p2; s = p8 * 0.12;
      } else { const q = 1 + ((x ^ y) & 1 ? 0.018 : -0.018) + slow[n] * (0.05 + wear * 0.12); k = (0.44 + t * 0.68) * q; r *= k; g *= k * 0.985; b *= k * 0.985; if (wear > 0.2 && slow[n] > 0.35) { const z = (slow[n] - 0.35) * wear * 0.7; r += (112 - r) * z; g += (84 - g) * z; b += (52 - b) * z; } }
      if (s > 0) { r += (255 - r) * s; g += (246 - g) * s; b += (226 - b) * s; } k = ao * far; P[j] = r * k; P[j + 1] = g * (ao * 0.98 + 0.02) * far * (far < 1 ? 0.92 : 1); P[j + 2] = b * k * (far < 1 ? 0.86 : 1);
    }
    const e = document.createElement("canvas"); e.width = w; e.height = H; e.getContext("2d").putImageData(im, 0, 0); return e;
  };
  /* the drawn edge: the same silhouette, a little larger, in ink. All edges of a body go down before all of its surfaces, so an arm has one outline and not three */
  R.edge = (s, Q, w = 1.15, col = "#260f05") => { const e = document.createElement("canvas"), p = Math.ceil(w * Q) + 1; e.width = s.width + p * 2; e.height = s.height + p * 2; const x = e.getContext("2d"), r = w * Q, n = r > 3 ? 16 : 10; for (let i = 0; i < n; i++) x.drawImage(s, p + Math.cos((i / n) * 2 * PI) * r, p + Math.sin((i / n) * 2 * PI) * r); x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, e.width, e.height); e.pad = p; return e; };

  /* ---- the store. The least used goes first; what is missing is made small at once and properly as soon as there is time ---- */
  const store = new Map(), TIER = (R.TIER = [1.3, 2, 3, 4.4, 6.4]); let px = 0, spent = 0, stamp = -1; R.MAX = 9e6; R.LOT = 14; R.made = 0; R.time = 0;
  R.tier = (s) => { for (let i = 0; i < TIER.length; i++) if (TIER[i] >= s * 0.88) return i; return TIER.length - 1; };
  const now = () => performance.now(), bake = (key, q, bx, paint, o) => { const t0 = now(), Q = TIER[q], s = R.make(bx, Q, paint, o), e = { key, s, l: o.line === 0 ? null : R.edge(s, Q, o.line), Q, bx, n: s.width * s.height * 2.2 }; if (o.after) o.after(e); store.set(key + q, e); px += e.n; while (px > R.MAX && store.size > 24) { const [k0, v] = store.entries().next().value; store.delete(k0); px -= v.n; v.s.width = 0; if (v.l) v.l.width = 0; } const d = now() - t0; spent += d; R.time += d; R.made++; return e; };
  /* called at the start of every frame that has to keep moving: until the frame is over, what is missing may be stood in for by something coarser */
  R.go = () => { R.live = 1; Promise.resolve().then(() => { R.live = 0; }); };
  R.get = (key, q, bx, paint, o) => {
    const id = key + q; let e = store.get(id); if (e) { store.delete(id); store.set(id, e); return e; } const T = Math.floor(now() / 15); if (T !== stamp) { if (T - stamp > 1) spent = 0; else spent = Math.max(0, spent - 8); stamp = T; }
    if (R.live && spent > R.LOT) { R.missed = 1; if (o.alt) for (const z of [].concat(o.alt)) if (z && (e = store.get(z + q))) return e; for (let k = q - 1; k >= 0; k--) if ((e = store.get(key + k))) return e; for (let k = q + 1; k < TIER.length; k++) if ((e = store.get(key + k))) return e; if (q > 1) return bake(key, 0, bx, paint, o); }
    return bake(key, q, bx, paint, o);
  };
  R.has = (key, q) => store.has(key + q); /* has this frame used up its time for new pictures? */ R.over = () => R.live && spent > R.LOT;
  R.put = (x, e) => { const b = e.bx, Q = e.Q; x.drawImage(e.s, b[0], b[1], e.s.width / Q, e.s.height / Q); };
  R.line = (x, e) => { const b = e.bx, Q = e.Q, l = e.l; if (l) x.drawImage(l, b[0] - l.pad / Q, b[1] - l.pad / Q, l.width / Q, l.height / Q); };
  R.count = () => [store.size, Math.round(px / 1e5) / 10]; R.clear = () => { store.clear(); px = 0; };
})(globalThis.GL);
