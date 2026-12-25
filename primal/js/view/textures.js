/* PRIMAL · view/textures.js · every texture in the game is painted here at start-up: no image files. */
import * as THREE from "three";
import { Noise, RNG, clamp, lerp, smooth, TAU } from "../core/util.js";

const canvas = (s, h = s) => { const c = document.createElement("canvas"); c.width = s; c.height = h; return c; };
const NZ = new Noise(99);

/** Soft tileable noise, RGBA: r large cloudy, g fine grain, b cells, a mid. */
export function noiseTex() {
  const S = 256, d = new Uint8Array(S * S * 4), r = new RNG(4), pts = []; for (let i = 0; i < 60; i++) pts.push([r.next() * S, r.next() * S]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = (y * S + x) * 4; let m = 1e9; for (const p of pts) { let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); m = Math.min(m, dx * dx + dy * dy); }
    d[k] = clamp(NZ.tfbm(x / 64, y / 64, 4, 5) * 0.9 + 0.5) * 255; d[k + 1] = clamp(NZ.tfbm(x / 8 + 3, y / 8, 32, 3, 0.6) * 0.8 + 0.5) * 255; d[k + 2] = clamp(Math.sqrt(m) / 26) * 255; d[k + 3] = clamp(NZ.tfbm(x / 32 + 9, y / 32, 8, 4) * 0.9 + 0.5) * 255;
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** Tileable water ripples as a normal map. */
export function rippleTex() {
  const S = 256, h = new Float32Array(S * S), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = NZ.tfbm(x / 32, y / 32, 8, 4, 0.55), b = 1 - Math.abs(NZ.tfbm(x / 21.333 + 5, y / 21.333, 12, 3)); h[y * S + x] = a * 0.6 + b * b * 0.6; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4, dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]; d[k] = clamp(0.5 - dx * 3) * 255; d[k + 1] = clamp(0.5 - dy * 3) * 255; d[k + 2] = clamp(h[y * S + x] * 0.6 + 0.3) * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

function stackTex(layers, S, srgb) {
  const data = new Uint8Array(S * S * 4 * layers.length); layers.forEach((l, i) => data.set(l, i * S * S * 4));
  const t = new THREE.DataArrayTexture(data, S, S, layers.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/* ---------- ground: litter, grass, mud, sand, rock. Albedo + height in one array, normals in another ---------- */
export function groundTex(S = 512) {
  const r = new RNG(21), out = [], wrapDraw = (g, x, y, R, f) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) if (x + ox > -R && x + ox < S + R && y + oy > -R && y + oy < S + R) { g.save(); g.translate(x + ox, y + oy); f(g); g.restore(); } };
  const base = (rgb, amp, per, o = 5) => { const c = canvas(S), g = c.getContext("2d", { willReadFrequently: true }), im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const n = NZ.tfbm((x / S) * per, (y / S) * per, per, o, 0.55), f = 1 + n * amp, k = (y * S + x) * 4; for (let q = 0; q < 3; q++) im.data[k + q] = clamp((rgb[q] * f) / 255) * 255; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); return [c, g]; };
  const leaf = (g, l, w, col, dark) => { g.fillStyle = "rgba(10,8,4,.38)"; g.beginPath(); g.ellipse(2, 3, l, w, 0, 0, TAU); g.fill(); g.fillStyle = col; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(-l * 0.1, -w * 1.7, l, 0); g.quadraticCurveTo(-l * 0.1, w * 1.7, -l, 0); g.fill(); g.strokeStyle = dark; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); for (let i = -2; i < 3; i++) { g.moveTo(i * l * 0.28, 0); g.lineTo(i * l * 0.28 + l * 0.2, w * 0.7); g.moveTo(i * l * 0.28, 0); g.lineTo(i * l * 0.28 + l * 0.2, -w * 0.7); } g.stroke(); };
  { // forest litter
    const [c, g] = base([64, 48, 30], 0.55, 8);
    const cols = ["#6b4a28", "#7d5a30", "#5a3d22", "#8a6a3a", "#4c3a22", "#75602f", "#56602c", "#94713e", "#3f3520", "#4d6a2c"];
    for (let i = 0; i < 620; i++) { const l = r.range(7, 19) * (S / 512), a = r.next() * TAU; wrapDraw(g, r.next() * S, r.next() * S, 26, (g) => { g.rotate(a); g.globalAlpha = r.range(0.72, 1); leaf(g, l, l * 0.36, cols[i % cols.length], "rgba(20,14,6,.45)"); }); }
    for (let i = 0; i < 46; i++) { const l = r.range(20, 60), a = r.next() * TAU; wrapDraw(g, r.next() * S, r.next() * S, 70, (g) => { g.rotate(a); g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 4; g.beginPath(); g.moveTo(-l / 2, 3); g.quadraticCurveTo(0, 9, l / 2, 3); g.stroke(); g.strokeStyle = i % 2 ? "#6e5538" : "#8a7350"; g.lineWidth = r.range(1.5, 3.2); g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, 6, l / 2, 0); g.stroke(); }); }
    out.push(c);
  }
  { // grass turf
    const [c, g] = base([70, 88, 34], 0.4, 6);
    for (let i = 0; i < 5200; i++) { const l = r.range(8, 24), a = r.range(-0.6, 0.6) + (r.chance(0.2) ? 1.5 : 0), t = r.next(); wrapDraw(g, r.next() * S, r.next() * S, 26, (g) => { g.rotate(a); g.strokeStyle = `rgba(${lerp(48, 150, t) | 0},${lerp(74, 158, t) | 0},${lerp(24, 66, t) | 0},.75)`; g.lineWidth = r.range(0.9, 2.1); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(2, -l * 0.6, r.range(-5, 5), -l); g.stroke(); }); }
    out.push(c);
  }
  { // mud with puddled hollows and small stones
    const [c, g] = base([70, 53, 37], 0.5, 5, 6);
    for (let i = 0; i < 150; i++) { const R = r.range(2, 8); wrapDraw(g, r.next() * S, r.next() * S, 12, (g) => { g.fillStyle = "rgba(20,12,6,.4)"; g.beginPath(); g.ellipse(1, 2, R * 1.1, R * 0.85, 0, 0, TAU); g.fill(); const v = r.range(70, 120) | 0; g.fillStyle = `rgb(${v},${(v * 0.86) | 0},${(v * 0.7) | 0})`; g.beginPath(); g.ellipse(0, 0, R, R * 0.75, r.next() * 3, 0, TAU); g.fill(); }); }
    out.push(c);
  }
  { // sand with ripples and shell bits
    const [c, g] = base([205, 180, 134], 0.16, 7, 5), im = g.getImageData(0, 0, S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4, w = Math.sin(((y / S) * 14 + NZ.tfbm((x / S) * 4, (y / S) * 4, 4, 3) * 1.6) * TAU) * 0.055 + (r.next() - 0.5) * 0.1; for (let q = 0; q < 3; q++) im.data[k + q] *= 1 + w; } g.putImageData(im, 0, 0);
    for (let i = 0; i < 60; i++) wrapDraw(g, r.next() * S, r.next() * S, 6, (g) => { g.fillStyle = i % 3 ? "rgba(120,96,66,.7)" : "rgba(245,232,210,.9)"; g.beginPath(); g.ellipse(0, 0, r.range(1, 3.4), r.range(1, 2.4), r.next() * 3, 0, TAU); g.fill(); });
    out.push(c);
  }
  { // layered rock with cracks and lichen
    const c = canvas(S), g = c.getContext("2d", { willReadFrequently: true }), im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, st = NZ.tfbm(u * 3, v * 18, 3, 2, 0.5, 18) * 0.3, n = NZ.tfbm(u * 5, v * 5, 5, 6, 0.58), cr = Math.pow(1 - Math.abs(NZ.tfbm(u * 4 + 7, v * 4, 4, 4, 0.55)), 9), f = 1 + n * 0.55 + st - cr * 0.62, li = smooth(0.25, 0.5, NZ.tfbm(u * 7 + 3, v * 7, 7, 4)), k = (y * S + x) * 4; im.data[k] = clamp((lerp(122, 118, li) * f) / 255) * 255; im.data[k + 1] = clamp((lerp(112, 124, li) * f) / 255) * 255; im.data[k + 2] = clamp((lerp(99, 80, li) * f) / 255) * 255; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); out.push(c);
  }
  const A = [], Nn = []; const str = [2.4, 2, 2.2, 1.2, 3.2];
  out.forEach((c, i) => {
    const im = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, S, S).data, h = new Float32Array(S * S), n = new Uint8Array(S * S * 4); for (let k = 0; k < S * S; k++) h[k] = (im[k * 4] * 0.35 + im[k * 4 + 1] * 0.5 + im[k * 4 + 2] * 0.15) / 255; let mn = 1, mx = 0; for (let k = 0; k < S * S; k++) { mn = Math.min(mn, h[k]); mx = Math.max(mx, h[k]); }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = y * S + x, dx = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]; n[k * 4] = clamp(0.5 - dx * str[i]) * 255; n[k * 4 + 1] = clamp(0.5 - dy * str[i]) * 255; n[k * 4 + 2] = 255; n[k * 4 + 3] = 255; im[k * 4 + 3] = clamp((h[k] - mn) / (mx - mn)) * 255; }
    A.push(im); Nn.push(n);
  });
  return { albedo: stackTex(A, S, true), normal: stackTex(Nn, S, false) };
}

/* ---------- plants: bark and leaf cards in one array ---------- */
export const LAYER = { BARK: 0, FIBRE: 1, SPRAY: 2, GLOSSY: 3, FROND: 4, FERN: 5, NEEDLE: 6, GRASS: 7, BANANA: 8, VINE: 9, FLOWER: 10, REED: 11, FAN: 12 };
export function floraTex(S = 512) {
  const r = new RNG(77), L = [];
  const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
  const bark = (rgb, sx, sy, amp, lines) => { const c = canvas(S), g = c.getContext("2d", { willReadFrequently: true }), im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, n = NZ.tfbm(u * sx, v * sy, sx, 4, 0.6, sy), cr = Math.pow(1 - Math.abs(NZ.tfbm(u * sx + 3, v * sy + 1, sx, 3, 0.55, sy)), 6), mo = smooth(0.1, 0.45, NZ.tfbm(u * 5 + 1, v * 5, 5, 4)) * lines, f = 1 + n * amp - cr * 0.55, k = (y * S + x) * 4; im.data[k] = clamp((lerp(rgb[0], 74, mo) * f) / 255) * 255; im.data[k + 1] = clamp((lerp(rgb[1], 92, mo) * f) / 255) * 255; im.data[k + 2] = clamp((lerp(rgb[2], 44, mo) * f) / 255) * 255; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); return c; };
  const blade = (g, l, w, h, s, li, vein = 1) => { // one leaf along +x
    const gr = g.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, hsl(h, s, li * 1.18)); gr.addColorStop(0.49, hsl(h, s, li)); gr.addColorStop(0.51, hsl(h, s, li * 0.78)); gr.addColorStop(1, hsl(h, s, li * 0.95)); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.25, -w * 1.35, l * 0.7, -w * 0.9, l, 0); g.bezierCurveTo(l * 0.7, w * 0.9, l * 0.25, w * 1.35, 0, 0); g.fill();
    if (vein) { g.strokeStyle = hsl(h + 6, s * 0.8, li * 1.5, 0.55); g.lineWidth = Math.max(0.8, w * 0.09); g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.96, 0); g.stroke(); if (vein > 1) { g.lineWidth = 0.8; g.beginPath(); for (let i = 1; i < 8; i++) { const x = (i / 8) * l * 0.85; g.moveTo(x, 0); g.lineTo(x + l * 0.1, -w * 0.68); g.moveTo(x, 0); g.lineTo(x + l * 0.1, w * 0.68); } g.stroke(); } }
  };
  const layer = (f) => { const c = canvas(S), g = c.getContext("2d"); g.lineCap = "round"; f(g); L.push(c); };
  L.push(bark([132, 118, 98], 9, 3, 0.4, 0.75)); L.push(bark([104, 76, 50], 16, 4, 0.55, 0.25));
  layer((g) => { // SPRAY: leafy branch tip seen from the side, dense
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 74; i++) { const a = r.next() * TAU, R = Math.sqrt(r.next()) * S * 0.41, x = S / 2 + Math.cos(a) * R, y = S / 2 + Math.sin(a) * R * 0.92, l = r.range(34, 58); g.save(); g.translate(x, y); g.rotate(a + r.range(-0.9, 0.9)); blade(g, l, l * 0.23, r.range(84, 112), r.range(38, 56), 13 + pass * 8 + r.range(0, 8), 1); g.restore(); }
  });
  layer((g) => { for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 20; i++) { const a = r.next() * TAU, R = Math.sqrt(r.next()) * S * 0.3, l = r.range(90, 140); g.save(); g.translate(S / 2 + Math.cos(a) * R * 0.75, S / 2 + Math.sin(a) * R * 0.75); g.rotate(a + r.range(-0.6, 0.6)); blade(g, l, l * 0.24, r.range(96, 122), r.range(36, 52), 12 + pass * 8 + r.range(0, 6), 2); g.restore(); } });
  layer((g) => { // FROND: palm feather, stem from the bottom
    g.strokeStyle = hsl(70, 40, 34); g.lineWidth = 9; g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, 14); g.stroke();
    for (let i = 0; i < 58; i++) { const t = i / 58, y = S * 0.97 - t * S * 0.95, l = S * 0.49 * Math.pow(Math.sin(Math.PI * (0.13 + t * 0.85)), 0.6); for (const s of [-1, 1]) { g.save(); g.translate(S / 2, y); g.rotate(s > 0 ? -0.55 - t * 0.5 : Math.PI + 0.55 + t * 0.5); blade(g, l * r.range(0.9, 1.02), 6.5, r.range(78, 98), 45, r.range(20, 34), 1); g.restore(); } }
  });
  layer((g) => { // FERN: bipinnate
    g.strokeStyle = hsl(60, 35, 26); g.lineWidth = 6; g.beginPath(); g.moveTo(S / 2, S); g.lineTo(S / 2, 8); g.stroke();
    for (let i = 0; i < 27; i++) { const t = i / 27, y = S * 0.96 - t * S * 0.94, l = S * 0.48 * Math.sin(Math.PI * (0.2 + t * 0.79)); for (const s of [-1, 1]) { g.save(); g.translate(S / 2, y); g.scale(s, 1); g.rotate(-0.34 - t * 0.3); g.strokeStyle = hsl(75, 40, 26); g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.stroke(); const m = Math.max(4, Math.floor(l / 11)); for (let j = 0; j < m; j++) { const q = j / m, x = q * l, ll = 21 * (1 - q * 0.75) * (0.6 + 0.4 * (1 - t)); for (const k of [-1, 1]) { g.save(); g.translate(x, 0); g.rotate(k * 1.1); blade(g, ll, 4.6, r.range(82, 104), 50, r.range(22, 36), 0); g.restore(); } } g.restore(); } }
  });
  layer((g) => { // NEEDLE: scaly conifer branch
    const br = (x, y, a, l, d) => { g.strokeStyle = hsl(40, 30, 18); g.lineWidth = 2 + d * 2; g.beginPath(); g.moveTo(x, y); const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.lineTo(ex, ey); g.stroke(); const n = l / 5; for (let i = 0; i < n; i++) { const t = i / n; for (const s of [-1, 1]) { g.save(); g.translate(lerp(x, ex, t), lerp(y, ey, t)); g.rotate(a + s * 0.75); blade(g, r.range(16, 26), 3.4, r.range(96, 124), 34, r.range(13, 28), 0); g.restore(); } } if (d > 0) for (let i = 1; i < 7; i++) { const t = i / 7; for (const s of [-1, 1]) br(lerp(x, ex, t), lerp(y, ey, t), a + s * 0.85, l * 0.42 * (1.1 - t * 0.6), d - 1); } };
    br(S / 2, S - 4, -Math.PI / 2, S * 0.92, 1);
  });
  layer((g) => { for (let i = 0; i < 92; i++) { const x = S / 2 + r.gauss() * S * 0.24, h = S * r.range(0.5, 0.98), b = (x - S / 2) * r.range(0.3, 0.9) + r.range(-34, 34), w = r.range(4, 8.5), t = r.next(), hue = lerp(68, 94, t), gr = g.createLinearGradient(0, S, 0, S - h); gr.addColorStop(0, hsl(hue, 40, 12)); gr.addColorStop(0.5, hsl(hue, 46, 27)); gr.addColorStop(1, hsl(hue - 12, 48, 42)); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w / 2, S); g.quadraticCurveTo(x - w * 0.3 + b * 0.2, S - h * 0.6, x + b, S - h); g.quadraticCurveTo(x + w * 0.6 + b * 0.2, S - h * 0.6, x + w / 2, S); g.fill(); } });
  layer((g) => { // BANANA: a single huge leaf
    g.save(); g.translate(S / 2, S); g.rotate(-Math.PI / 2); blade(g, S * 0.98, S * 0.2, 92, 50, 30, 1); g.strokeStyle = hsl(80, 45, 44, 0.7); g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(S * 0.94, 0); g.stroke(); g.lineWidth = 1.4; for (let i = 4; i < 60; i++) { const x = (i / 62) * S; g.strokeStyle = hsl(94, 40, i % 2 ? 20 : 36, 0.5); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 26, s * S * 0.08, x + 40, s * S * 0.2); g.stroke(); } } g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 9; i++) { const x = S * r.range(0.2, 0.85), s = r.chance(0.5) ? 1 : -1; g.beginPath(); g.moveTo(x, s * S * 0.05); g.lineTo(x + 52, s * S * 0.25); g.lineTo(x + 40, s * S * 0.25); g.fill(); } g.restore();
  });
  layer((g) => { // VINE: hanging strands with leaves
    for (let i = 0; i < 9; i++) { let x = S * (0.1 + 0.8 * r.next()); const len = S * r.range(0.5, 1); g.strokeStyle = hsl(50, 28, r.range(14, 24)); g.lineWidth = r.range(2, 5); g.beginPath(); g.moveTo(x, 0); const pts = []; for (let y = 0; y < len; y += 14) { x += r.range(-3, 3); g.lineTo(x, y); pts.push([x, y]); } g.stroke(); for (const p of pts) if (r.chance(0.8)) { g.save(); g.translate(p[0], p[1]); g.rotate(r.range(0.2, 2.9)); blade(g, r.range(14, 27), 6, r.range(84, 112), 44, r.range(18, 36), 0); g.restore(); } }
  });
  layer((g) => { // FLOWER: leafy base with blossoms
    for (let i = 0; i < 64; i++) { const a = r.next() * TAU, R = Math.sqrt(r.next()) * S * 0.36; g.save(); g.translate(S / 2 + Math.cos(a) * R, S * 0.56 + Math.sin(a) * R); g.rotate(a); blade(g, r.range(34, 58), 11, r.range(90, 118), 44, r.range(16, 32), 1); g.restore(); }
    for (let i = 0; i < 17; i++) { const x = S * r.range(0.16, 0.84), y = S * r.range(0.08, 0.7), h = r.pick([42, 350, 20, 48]), R = r.range(13, 22); for (let p = 0; p < 6; p++) { g.save(); g.translate(x, y); g.rotate((p / 6) * TAU); g.fillStyle = hsl(h, 82, r.range(56, 70)); g.beginPath(); g.ellipse(R * 0.6, 0, R * 0.62, R * 0.3, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = hsl(46, 90, 58); g.beginPath(); g.arc(x, y, R * 0.26, 0, TAU); g.fill(); }
  });
  layer((g) => { for (let i = 0; i < 30; i++) { const x = S * r.range(0.12, 0.88), h = S * r.range(0.6, 0.98), b = r.range(-30, 30); g.strokeStyle = hsl(r.range(66, 90), 36, r.range(20, 38)); g.lineWidth = r.range(4, 8); g.beginPath(); g.moveTo(x, S); g.quadraticCurveTo(x, S - h * 0.6, x + b, S - h); g.stroke(); if (i % 2) { g.strokeStyle = "#5b3b1e"; g.lineWidth = 15; g.beginPath(); g.moveTo(x + b * 0.86, S - h * 0.92); g.lineTo(x + b * 0.68, S - h * 0.8); g.stroke(); } } });
  layer((g) => { g.translate(S / 2, S * 0.94); for (let i = 0; i < 25; i++) { const a = -Math.PI / 2 + ((i - 12) / 12) * 1.75, l = S * (0.86 - Math.abs(i - 12) * 0.022); g.save(); g.rotate(a); blade(g, l * 0.92, 15, r.range(80, 98), 44, r.range(22, 32), 1); g.restore(); } });
  return stackTex(L.map((c) => dilate(c, S)), S, true);
}
/** Flip to bottom-up, and spread leaf colour under transparent pixels so edges stay green at a distance. */
function dilate(c, S) {
  const src = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 4); let R = 0, G = 0, B = 0, n = 0;
  for (let k = 0; k < S * S * 4; k += 4) if (src[k + 3] > 200) { R += src[k]; G += src[k + 1]; B += src[k + 2]; n++; }
  R /= n; G /= n; B /= n;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = ((S - 1 - y) * S + x) * 4, b = (y * S + x) * 4, al = src[b + 3], f = al / 255; out[a] = src[b] * f + R * (1 - f); out[a + 1] = src[b + 1] * f + G * (1 - f); out[a + 2] = src[b + 2] * f + B * (1 - f); out[a + 3] = al; }
  return out;
}
/** Skin detail for creatures: r fine scales/pores as height, g large mottling, b wrinkles. */
export function skinTex() {
  const S = 256, d = new Uint8Array(S * S * 4), r = new RNG(8), n = 26, pts = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + 0.5 + r.range(-0.4, 0.4)) / n, (j + 0.5 + r.range(-0.4, 0.4)) / n]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, ci = Math.floor(u * n), cj = Math.floor(v * n); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const P = pts[((cj + q + n) % n) * n + ((ci + p + n) % n)]; let dx = Math.abs(P[0] - u), dy = Math.abs(P[1] - v); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const e = Math.hypot(dx, dy) * n; if (e < a) { b = a; a = e; } else if (e < b) b = e; } const k = (y * S + x) * 4; d[k] = clamp((b - a) * 1.7) * 255; d[k + 1] = clamp(NZ.tfbm(u * 5, v * 5, 5, 4) * 0.9 + 0.5) * 255; d[k + 2] = clamp(Math.abs(NZ.tfbm(u * 6, v * 14, 6, 3, 0.5, 14)) * 2.4) * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
