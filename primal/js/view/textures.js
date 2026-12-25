/* PRIMAL · view/textures.js
   Surfaces. Ground, bark, rock and leaves are photographs (see assets/CREDITS.md), packed into texture arrays while the
   game loads. Noise, ripples and skin detail are computed here. */
import * as THREE from "three";
import { Noise, RNG, clamp } from "../core/util.js";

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
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; return t;
}

function stackTex(layers, S, srgb) {
  const data = new Uint8Array(S * S * 4 * layers.length); layers.forEach((l, i) => data.set(l, i * S * S * 4));
  const t = new THREE.DataArrayTexture(data, S, S, layers.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; return t;
}

/* ---------- photographed surfaces ---------- */
const DIR = new URL("../../assets/tex/", import.meta.url).href, IMG = new Map();
const GROUND = ["litter", "turf", "mud", "sand", "rock", "moss"];
export const LAYER = { BARK: 0, FIBRE: 1, SPRAY: 2, GLOSSY: 3, FROND: 4, FERN: 5, NEEDLE: 6, GRASS: 7, BANANA: 8, VINE: 9, FLOWER: 10, REED: 11, FAN: 12, HIDE: 13, STONE: 14 };
const FLORA = ["f_bark", "f_fibre", "f_spray", "f_glossy", "f_frond", "f_fern", "f_needle", "f_grass", "f_banana", "f_vine", "f_flower", "f_reed", "f_fan", "f_hide", "g_rock"];
const PEOPLE = ["ym", "yf", "om", "of"];
// light the photographs were taken in, taken back out: gain in linear light per surface
const GAIN = { g_litter: [1.35, 1.3, 1.25], g_turf: [1.9, 1.85, 1.9], g_mud: [1.6, 1.55, 1.5], g_sand: [1.05, 1.02, 1], g_rock: [1.5, 1.5, 1.5], g_moss: [1.45, 1.5, 1.4], f_bark: [1.5, 1.5, 1.5], f_fibre: [1.35, 1.35, 1.35], f_spray: [2.75, 2.15, 2.5], f_glossy: [2.8, 2.2, 2.6], f_frond: [2.7, 2.15, 2.5], f_fern: [2.9, 2.25, 2.6], f_needle: [2.6, 2.2, 2.5], f_grass: [2.0, 1.9, 1.9], f_banana: [2.4, 1.95, 2.3], f_vine: [2.4, 1.95, 2.3], f_flower: [1.05, 1.0, 1.0], f_reed: [2.2, 2.05, 2.0], f_fan: [2.7, 2.15, 2.5], f_hide: [1.2, 1.2, 1.2] };
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)), toS = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const lut = (g) => { const t = new Uint8Array(256); for (let i = 0; i < 256; i++) t[i] = clamp(toS(Math.min(1, toLin(i / 255) * g))) * 255 + 0.5; return t; };
/** Fetch every picture. step(k) reports progress 0..1. */
export async function loadTextures(step) {
  const names = [...GROUND.map((k) => "g_" + k), ...GROUND.map((k) => "n_" + k), ...FLORA.filter((k) => k !== "g_rock"), ...PEOPLE.map((k) => "p_skin_" + k), "p_hair"]; let n = 0;
  await Promise.all(names.map(async (k) => { if (!IMG.has(k)) { const im = new Image(); im.src = `${DIR}${k}.webp`; for (let t = 0; ; t++) { try { await im.decode(); break; } catch (e) { if (t > 2) throw new Error(`Could not load ${k}`, { cause: e }); await new Promise((r) => setTimeout(r, 400 * (t + 1))); im.src = `${DIR}${k}.webp?r=${t}`; } } IMG.set(k, im); } step?.(++n / names.length); }));
}
let CV = null;
/** Pixels of one picture at S x S (or S x 2S when colour and shape are stacked), first row at the bottom. */
function pixels(k, S, h = S) { const c = (CV ||= canvas(4)); c.width = S; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.save(); g.scale(1, -1); g.drawImage(IMG.get(k), 0, -h, S, h); g.restore(); return g.getImageData(0, 0, S, h).data; }
const tone = (d, n, k) => { const [r, g, b] = GAIN[k].map(lut); for (let i = 0; i < n; i += 4) { d[i] = r[d[i]]; d[i + 1] = g[d[i + 1]]; d[i + 2] = b[d[i + 2]]; } };
/** Albedo with height in alpha, and normals: litter, turf, mud, sand, rock, mossy rock. */
export function groundTex(S = 1024) {
  const N = S / 2, A = [], Q = []; for (const k of GROUND) { const n = pixels("n_" + k, N).slice(), a = pixels("g_" + k, S); tone(a, a.length, "g_" + k); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) a[(y * S + x) * 4 + 3] = n[((y >> 1) * N + (x >> 1)) * 4 + 2]; A.push(a.slice()); for (let i = 0; i < n.length; i += 4) { n[i + 1] = 255 - n[i + 1]; n[i + 3] = 255; } Q.push(n); }
  return { albedo: stackTex(A, S, true), normal: stackTex(Q, N, false) };
}
/** Bark, leaves, hide and stone. Leaf pictures hold colour in the upper half and shape in the lower. */
export function floraTex(S = 1024) {
  return stackTex(FLORA.map((k) => { const leaf = !["f_bark", "f_fibre", "f_hide", "g_rock"].includes(k); if (!leaf) { const d = pixels(k, S).slice(); tone(d, d.length, k); return d; } const d = pixels(k, S, S * 2), n = S * S * 4, o = new Uint8Array(n); o.set(d.subarray(n)); tone(o, n, k); for (let i = 0; i < n; i += 4) o[i + 3] = d[i]; return o; }), S, true);
}
/** Four photographs of skin: man, woman, old man, old woman. First row at the top. */
export function skinPhotos() { return PEOPLE.map((k) => { const t = new THREE.Texture(IMG.get("p_skin_" + k)); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; return t; }); }
/** Hair, brows and lashes, one style per layer: r strands, g shape. */
export function hairTex(S = 512) { const im = IMG.get("p_hair"), n = Math.round(im.height / im.width), L = []; const c = (CV ||= canvas(4)); c.width = S; c.height = S; const g = c.getContext("2d", { willReadFrequently: true }); for (let i = 0; i < n; i++) { g.drawImage(im, 0, i * im.width, im.width, im.width, 0, 0, S, S); const d = g.getImageData(0, 0, S, S).data; L.push(d.slice()); } const t = stackTex(L, S, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }
export function hideTex() { const t = new THREE.Texture(IMG.get("f_hide")); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; }
/** Skin detail for creatures: r fine scales/pores as height, g large mottling, b wrinkles. */
export function skinTex() {
  const S = 256, d = new Uint8Array(S * S * 4), r = new RNG(8), n = 26, pts = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([(i + 0.5 + r.range(-0.4, 0.4)) / n, (j + 0.5 + r.range(-0.4, 0.4)) / n]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, ci = Math.floor(u * n), cj = Math.floor(v * n); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const P = pts[((cj + q + n) % n) * n + ((ci + p + n) % n)]; let dx = Math.abs(P[0] - u), dy = Math.abs(P[1] - v); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const e = Math.hypot(dx, dy) * n; if (e < a) { b = a; a = e; } else if (e < b) b = e; } const k = (y * S + x) * 4; d[k] = clamp((b - a) * 1.7) * 255; d[k + 1] = clamp(NZ.tfbm(u * 5, v * 5, 5, 4) * 0.9 + 0.5) * 255; d[k + 2] = clamp(Math.abs(NZ.tfbm(u * 6, v * 14, 6, 3, 0.5, 14)) * 2.4) * 255; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; return t;
}
const dataTex = (d, S) => { const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; return t; };
/** Reptile hide: rg slope of the surface (0.5 flat), b height, a tint of each scale. Big scales sit among small ones. */
export function scaleTex() {
  const S = 512, n = 30, r = new RNG(21), pts = [], H = new Float32Array(S * S), I = new Uint8Array(S * S), d = new Uint8Array(S * S * 4); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const big = r.next() < 0.07; pts.push([i + 0.5 + r.range(-0.36, 0.36), j + 0.5 + r.range(-0.36, 0.36), big ? 0.42 : r.range(-0.06, 0.1), r.next() * 255]); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x / S) * n, v = (y / S) * n, ci = u | 0, cj = v | 0; let a = 9, b = 9, id = 0; for (let q = -2; q < 3; q++) for (let p = -2; p < 3; p++) { const P = pts[((cj + q + n) % n) * n + ((ci + p + n) % n)]; const dx = P[0] - ((ci + p + n) % n) + ci + p - u, dy = P[1] - ((cj + q + n) % n) + cj + q - v, e = Math.sqrt(dx * dx + dy * dy) - P[2]; if (e < a) { b = a; a = e; id = P[3]; } else if (e < b) b = e; } const g = clamp((b - a) * 1.9); H[y * S + x] = g * g * (3 - 2 * g) * 0.82 + 0.18 * clamp(1 - a * 1.1) + 0.05 * NZ.tfbm((x / S) * 60, (y / S) * 60, 60, 2); I[y * S + x] = id; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = y * S + x, k = o * 4, dx = H[y * S + ((x + 1) % S)] - H[y * S + ((x + S - 1) % S)], dy = H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]; d[k] = clamp(0.5 + dx * 1.3) * 255; d[k + 1] = clamp(0.5 + dy * 1.3) * 255; d[k + 2] = clamp(H[o]) * 255; d[k + 3] = I[o]; } return dataTex(d, S);
}
/** Hair seen end on: r height of each strand, a its tint and clump; g soft mottling, b blotches for coat patterns. */
export function furTex() {
  const S = 512, n = 88, d = new Uint8Array(S * S * 4), r = new RNG(33), P = []; for (let i = 0; i < n * n; i++) P.push([r.range(0.1, 0.9), r.range(0.1, 0.9), Math.pow(r.next(), 0.6), r.next()]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4, u = x / S, v = y / S, a = u * n, b = v * n, ci = a | 0, cj = b | 0; let h = 0, id = 0.5; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = P[((cj + q + n) % n) * n + ((ci + p + n) % n)], e = Math.hypot(ci + p + c[0] - a, cj + q + c[1] - b), w = c[2] * clamp(1.12 - e * 1.25); if (w > h) { h = w; id = c[3]; } }
    d[k] = h * 255; d[k + 1] = clamp(NZ.tfbm(u * 5, v * 5, 5, 5) * 0.95 + 0.5) * 255; d[k + 2] = clamp(NZ.tfbm(u * 9 + 4, v * 9, 9, 3) * 1.1 + 0.5) * 255; d[k + 3] = clamp(0.5 + (id - 0.5) * 0.45 + 0.75 * NZ.tfbm(u * 14 + 7, v * 14, 14, 2)) * 255; }
  return dataTex(d, S);
}
