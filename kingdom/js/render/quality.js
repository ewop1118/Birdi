/* Sovereign · render/quality.js
   Graphics profiles, device detection and the run-time performance governor.

   Three profiles: Low (Chromebook), Medium (balanced) and High (enhanced). Every renderer
   (world map, city, battle) reads its numbers from here, so one switch changes everything.
   Low still looks good: lighting is baked into the terrain, distant trees thin out gradually,
   and cheap texture-based animations replace per-pixel noise.

   detectQuality() suggests a profile from the GPU name, core count, memory and screen.
   Governor watches the real frame time. When the game runs slow it lowers the render
   resolution a step at a time (and raises it again when there is headroom), so play stays
   smooth without the player having to touch a setting. */
import * as THREE from "three";

const DPR = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;

export const PROFILES = {
  low: {
    id: "low", label: "Low", sub: "Chromebook mode",
    desc: "Baked lighting, simple shadows, lighter forests, simpler distant towns and soldiers. Built for school Chromebooks.",
    pr: Math.min(1, DPR) * 0.85, minPr: 0.5, aa: false,
    shadow: 0, shadowSpan: 0, terrainShadow: false,
    terrainRes: 1, texScale: 3, shaderLow: true,
    props: 0.45, propFar: 38, trees: 0.5, treeFull: 16, treeFar: 70, treeThin: 0.35, treeHide: 130,
    townLod: 22, townShadowDist: 0,
    weather: 1200, smoke: 0.4, clouds: "lite",
    battleFigs: 260, battleShadow: false, cityWalkers: 30, cityShadow: 1024,
    labelsMax: 40, maxFps: 60,
  },
  medium: {
    id: "medium", label: "Medium", sub: "Balanced",
    desc: "Real-time sun shadows nearby, fuller forests, more environmental detail and balanced draw distance.",
    pr: Math.min(1.25, DPR), minPr: 0.6, aa: true,
    shadow: 1024, shadowSpan: 45, terrainShadow: false,
    terrainRes: 1.5, texScale: 4, shaderLow: false,
    props: 0.75, propFar: 55, trees: 0.75, treeFull: 30, treeFar: 110, treeThin: 0.6, treeHide: 185,
    townLod: 40, townShadowDist: 35,
    weather: 3000, smoke: 0.75, clouds: "full",
    battleFigs: 420, battleShadow: true, cityWalkers: 60, cityShadow: 1024,
    labelsMax: 80, maxFps: 60,
  },
  high: {
    id: "high", label: "High", sub: "Enhanced",
    desc: "Sharpest shadows (hills cast them too), full forests, full-resolution rendering and the longest draw distance.",
    pr: Math.min(2, DPR), minPr: 0.75, aa: true,
    shadow: 2048, shadowSpan: 90, terrainShadow: true,
    terrainRes: 2, texScale: 5, shaderLow: false,
    props: 1, propFar: 80, trees: 1, treeFull: 50, treeFar: 200, treeThin: 1, treeHide: 1e9,
    townLod: 70, townShadowDist: 80,
    weather: 5000, smoke: 1, clouds: "full",
    battleFigs: 640, battleShadow: true, cityWalkers: 110, cityShadow: 2048,
    labelsMax: 160, maxFps: 60,
  },
};
export const Q = (id) => PROFILES[id] || PROFILES.medium;

/* A recommendation with the reasons behind it (shown to the player). */
export function detectQuality() {
  const why = [];
  let score = 0; // <=0 low, 1..2 medium, >=3 high
  let gpu = "";
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
    gpu = gl ? String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch { /* no GPU info */ }
  const g = gpu.toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(g)) { score -= 3; why.push("software rendering"); }
  else if (/nvidia|geforce|rtx|gtx|quadro|radeon rx|radeon pro|apple m\d|apple gpu/.test(g)) { score += 3; why.push("dedicated or fast GPU"); }
  else if (/iris xe|iris\(r\) xe|radeon|arc/.test(g)) { score += 1.5; why.push("capable integrated GPU"); }
  else if (/intel|uhd|hd graphics/.test(g)) { why.push("integrated Intel GPU"); }
  else if (/mali|adreno|powervr|mediatek|videocore/.test(g)) { score -= 1; why.push("mobile-class GPU"); }
  const cores = navigator.hardwareConcurrency || 4;
  if (cores <= 4) { score -= 1; why.push(cores + " CPU cores"); } else if (cores >= 8) score += 1;
  const mem = navigator.deviceMemory;
  if (mem && mem <= 4) { score -= 1; why.push(mem + " GB memory"); } else if (mem && mem >= 8) score += 0.5;
  if (/CrOS/.test(navigator.userAgent)) { score -= 1.5; why.push("Chromebook"); }
  if (/Android|iPhone|iPad/.test(navigator.userAgent)) { score -= 1; why.push("mobile device"); }
  const px = screen.width * screen.height * DPR * DPR;
  if (px > 5e6) { score -= 0.5; why.push("very high-resolution screen"); }
  const id = score <= 0 ? "low" : score < 3 ? "medium" : "high";
  return { id, gpu, why };
}

/* Frame-time governor: dynamic resolution plus an optional frame cap. */
export class Governor {
  constructor(renderer, profile) {
    this.r = renderer;
    this.setProfile(profile);
    this.samples = [];
    this.fps = 60;
    this.ms = 16;
    this.cool = 0;
    this.enabled = true;
    this._last = performance.now();
  }
  setProfile(p) {
    this.p = p;
    this.scale = p.pr;
    this.r.setPixelRatio(this.scale);
  }
  /* Call once per displayed frame with the real wall-clock frame time. */
  tick(dtMs, target = 60) {
    this.target = target;
    this.samples.push(dtMs);
    if (this.samples.length < 45) return;
    const sorted = this.samples.slice().sort((a, b) => a - b);
    this.samples.length = 0;
    const med = sorted[Math.floor(sorted.length * 0.6)];
    this.ms = med;
    this.fps = 1000 / med;
    if (!this.enabled || document.hidden) return;
    // still slow at the lowest resolution: count it, so the game can suggest a lighter profile
    const lowT = this.target >= 55 ? 30 : this.target * 0.8, highT = this.target * 0.87;
    this.slow = this.fps < Math.min(24, lowT) && this.scale <= this.p.minPr + 0.01 ? (this.slow || 0) + 1 : 0;
    if (this.cool > 0) { this.cool--; return; }
    // below ~30 fps: render fewer pixels; above ~52 with room to spare: sharpen back up
    if (this.fps < lowT && this.scale > this.p.minPr + 0.01) { this.scale = Math.max(this.p.minPr, this.scale * (this.fps < 20 ? 0.8 : 0.9)); this.r.setPixelRatio(this.scale); this.cool = 2; this._resized = true; }
    else if (this.fps > highT && this.scale < this.p.pr - 0.01) { this.scale = Math.min(this.p.pr, this.scale * 1.08); this.r.setPixelRatio(this.scale); this.cool = 3; this._resized = true; }
  }
  get pct() { return Math.round((this.scale / this.p.pr) * 100); }
}

/* One shared tileable noise texture (fbm baked once): clouds, cloud shadows and water use it
   instead of computing several octaves of noise for every pixel every frame. */
let _noise = null;
export function noiseTexture() {
  if (_noise) return _noise;
  const N = 128, data = new Uint8Array(N * N * 4);
  const rnd = (x, y, s) => { const v = Math.sin((x % s) * 127.1 + (y % s) * 311.7 + s * 17.3) * 43758.5453; return v - Math.floor(v); };
  const vnoise = (x, y, s) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = rnd(xi, yi, s), b = rnd(xi + 1, yi, s), c = rnd(xi, yi + 1, s), d = rnd(xi + 1, yi + 1, s);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, a = 0.5, f = 4;
    for (let o = 0; o < 5; o++) { s += vnoise((x / N) * f, (y / N) * f, f) * a; a *= 0.5; f *= 2; }
    const g = vnoise((x / N) * 8, (y / N) * 8, 8);
    const i = (y * N + x) * 4;
    data[i] = Math.round(s * 255); data[i + 1] = Math.round(g * 255); data[i + 2] = Math.round(vnoise((x / N) * 16, (y / N) * 16, 16) * 255); data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  _noise = t;
  return t;
}
