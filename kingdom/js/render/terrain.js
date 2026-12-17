/* Sovereign · render/terrain.js
   The land: a 2×-resolution heightfield with detail noise, flattened under towns; a painted colour
   map (biomes blended per pixel, rock on steep slopes, beaches, patchwork fields around villages,
   rivers and roads); a political overlay texture with borders; and a shader patch adding snow
   (seasonal, on slopes and peaks), drifting cloud shadows and the map-mode overlay. Rivers are
   their own ribbon mesh with flowing water. */
import * as THREE from "three";
import { W, H, idx, B, elev, heightAt } from "../world/worldgen.js";
import { makeNoise, clamp, RNG } from "../core/util.js";
import { G, ctrl, K } from "../sim/state.js";
import { noiseTexture } from "./quality.js";

export const RES = 2;
export const TEX_SCALE = 4;
const BIOME_COL = {
  [B.DEEP]: [38, 58, 74], [B.SEA]: [70, 96, 98], [B.BEACH]: [212, 196, 150], [B.GRASS]: [104, 136, 62], [B.FARM]: [122, 146, 64],
  [B.FOREST]: [58, 92, 44], [B.PINE]: [52, 78, 52], [B.HILLS]: [118, 120, 76], [B.MOUNTAIN]: [118, 110, 100], [B.PEAK]: [220, 224, 228],
  [B.MARSH]: [82, 102, 72], [B.STEPPE]: [158, 150, 92], [B.TUNDRA]: [156, 160, 146], [B.ARID]: [178, 156, 108],
};

export function buildTerrain(world, townSpots, opts = {}) {
  const res = opts.res || RES, TEX_SCALE = opts.texScale || 4, low = !!opts.low;
  const nz = makeNoise(world.seed ^ 0x51ed);
  const VW = W * res + 1, VH = H * res + 1;
  const geo = new THREE.PlaneGeometry(W, H, W * res, H * res);
  geo.rotateX(-Math.PI / 2);
  geo.translate(W / 2, 0, H / 2);
  const pos = geo.attributes.position;
  const heights = new Float32Array(VW * VH);
  for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) {
    const k = j * VW + i;
    const fx = i / res - 0.5, fy = j / res - 0.5;
    let y = heightAt(world, fx, fy);
    if (y > 0.1) y += nz.fbm(fx * 0.9, fy * 0.9, 3) * 0.25 * Math.min(1, y / 2) + nz.ridged(fx * 0.35, fy * 0.35, 3) * Math.max(0, y - 3) * 0.12;
    // flatten under towns
    for (const t of townSpots) {
      if (Math.abs(fx - t.x) > t.r + 1.2 || Math.abs(fy - t.y) > t.r + 1.2) continue;
      const d = Math.hypot(fx - t.x, fy - t.y);
      if (d < t.r + 1.2 && y > -0.05) {
        const f = clamp(1 - (d - t.r) / 1.2, 0, 1);
        y = y + (t.h - y) * (f * f * (3 - 2 * f));
      }
    }
    // shoreline: push the edge of the sea slightly down so beaches meet the water cleanly
    heights[k] = y;
    pos.setY(k, y);
  }
  geo.computeVertexNormals();
  // ---- baked lighting (vertex colours, computed once): valleys and hollows are darkened by an
  // ambient-occlusion term, and a soft fixed hillshade gives the relief depth. Without real-time
  // shadows (Low) the hillshade is stronger so the mountains still read as solid.
  {
    const nrm = geo.attributes.normal, vc = new Float32Array(VW * VH * 3);
    const R = Math.max(2, res * 2), lx = 0.45, ly = 0.75, lz = 0.48, ll = Math.hypot(lx, ly, lz);
    const hs = low ? 0.55 : 0.22;
    for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) {
      const k = j * VW + i, y = heights[k];
      let sum = 0, n = 0;
      for (let o = -R; o <= R; o += R) for (let p = -R; p <= R; p += R) {
        if (!o && !p) continue;
        const ii = clamp(i + o, 0, VW - 1), jj = clamp(j + p, 0, VH - 1);
        sum += heights[jj * VW + ii]; n++;
      }
      const ao = clamp(1 - Math.max(0, sum / n - y) * 0.55, 0.62, 1);
      const lam = (nrm.getX(k) * lx + nrm.getY(k) * ly + nrm.getZ(k) * lz) / ll;
      const shade = 1 - hs + hs * clamp(lam * 1.25, 0, 1.15);
      const v = y > 0 ? ao * shade : 1;
      vc[k * 3] = v; vc[k * 3 + 1] = v; vc[k * 3 + 2] = v * (y > 0 ? 0.98 + 0.04 * (1 - ao) : 1);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(vc, 3));
  }
  geo.userData.heights = heights;
  geo.userData.VW = VW;

  // ---- colour map
  const cw = W * TEX_SCALE, ch = H * TEX_SCALE;
  const can = document.createElement("canvas");
  can.width = cw; can.height = ch;
  const ctx = can.getContext("2d");
  const img = ctx.createImageData(cw, ch);
  const d = img.data;
  const rng = new RNG(world.seed + 5);
  const cellCol = (i) => {
    const bi = world.biome[i], hh = world.h[i];
    let c = BIOME_COL[bi] || [100, 120, 60];
    let r = c[0], g = c[1], b = c[2];
    if (hh > 0.5 && bi !== B.PEAK) { const t = clamp((hh - 0.5) * 3, 0, 1); r += (98 - r) * t; g += (92 - g) * t; b += (84 - b) * t; }
    if (bi === B.PEAK || hh > 0.86) { r = 232; g = 236; b = 240; }
    return [r, g, b];
  };
  const cols = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H; i++) { const c = cellCol(i); cols[i * 3] = c[0]; cols[i * 3 + 1] = c[1]; cols[i * 3 + 2] = c[2]; }
  // forest canopy painted into the ground: from a distance (and on Low, with fewer 3D trees)
  // woods still read as dense, clumpy canopy instead of flat green
  const fw = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) { const bi = world.biome[i]; fw[i] = bi === B.FOREST || bi === B.PINE ? 1 : bi === B.MARSH ? 0.35 : 0; }
  const sm = (t) => t * t * (3 - 2 * t);
  for (let py = 0; py < ch; py++) for (let px = 0; px < cw; px++) {
    let fx = px / TEX_SCALE - 0.5, fy = py / TEX_SCALE - 0.5;
    const n = nz.fbm(fx * 0.7, fy * 0.7, 3), n2 = nz.noise(fx * 3.1, fy * 3.1);
    // warp the lookup for organic biome edges, then blend the four neighbouring cells smoothly
    const wx = fx + nz.noise(fx * 1.3 + 11, fy * 1.3) * 0.45, wy = fy + nz.noise(fx * 1.3, fy * 1.3 + 5) * 0.45;
    const x0 = clamp(Math.floor(wx), 0, W - 1), y0 = clamp(Math.floor(wy), 0, H - 1);
    const x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
    const tx = sm(clamp(wx - x0, 0, 1)), ty = sm(clamp(wy - y0, 0, 1));
    const i00 = idx(x0, y0) * 3, i10 = idx(x1, y0) * 3, i01 = idx(x0, y1) * 3, i11 = idx(x1, y1) * 3;
    let v = 1 + n * 0.22 + n2 * 0.05;
    const f = (fw[i00 / 3] * (1 - tx) + fw[i10 / 3] * tx) * (1 - ty) + (fw[i01 / 3] * (1 - tx) + fw[i11 / 3] * tx) * ty;
    if (f > 0.02) {
      const cv = clamp(nz.noise(fx * 6.3 + 3, fy * 6.3 + 7) * 1.4 + 0.5, 0, 1);
      v *= 1 - f * 0.34 * (1 - cv) + f * 0.06 * cv;
    }
    const o = (py * cw + px) * 4;
    for (let k = 0; k < 3; k++) {
      const top = cols[i00 + k] * (1 - tx) + cols[i10 + k] * tx, bot = cols[i01 + k] * (1 - tx) + cols[i11 + k] * tx;
      d[o + k] = clamp((top * (1 - ty) + bot * ty) * v, 0, 255);
    }
    d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // patchwork fields around towns on good land
  for (const st of world.settlements) {
    const fr = new RNG(st.id * 131 + 7);
    const n = st.terrain.fert > 0.7 ? 26 : 12;
    for (let i = 0; i < n; i++) {
      const a = fr.next() * Math.PI * 2, rr = fr.range(1.8, 4.2);
      const x = st.x + 0.5 + Math.cos(a) * rr, y = st.y + 0.5 + Math.sin(a) * rr;
      const c = idx(clamp(Math.floor(x), 0, W - 1), clamp(Math.floor(y), 0, H - 1));
      if (world.h[c] <= 0.01 || world.biome[c] === B.MOUNTAIN || world.biome[c] === B.PEAK || world.biome[c] === B.FOREST || world.biome[c] === B.PINE) continue;
      ctx.save();
      ctx.translate(x * TEX_SCALE, y * TEX_SCALE);
      ctx.rotate(fr.range(-0.4, 0.4) + Math.round(a / 1.57) * 1.57);
      ctx.fillStyle = fr.pick(["rgba(196,176,92,0.55)", "rgba(150,164,70,0.55)", "rgba(120,140,60,0.5)", "rgba(170,150,96,0.5)", "rgba(206,190,110,0.5)"]);
      const w = fr.range(2, 5) * TEX_SCALE / 4, h = fr.range(1.5, 3.5) * TEX_SCALE / 4;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = "rgba(80,70,40,0.25)"; ctx.lineWidth = 0.5; ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  // roads: a dark verge under a pale packed-earth track, so they read clearly from any height
  const roadPath = new Path2D();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!world.road[idx(x, y)]) continue;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny >= H || nx >= W || !world.road[idx(nx, ny)]) continue;
      if (dx && dy && (world.road[idx(x + dx, y)] || world.road[idx(x, y + dy)])) continue;
      roadPath.moveTo((x + 0.5) * TEX_SCALE, (y + 0.5) * TEX_SCALE); roadPath.lineTo((nx + 0.5) * TEX_SCALE, (ny + 0.5) * TEX_SCALE);
    }
  }
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(78,60,36,0.7)"; ctx.lineWidth = Math.max(1.6, 2.2 * TEX_SCALE / 4); ctx.stroke(roadPath);
  ctx.strokeStyle = "rgba(196,172,124,0.95)"; ctx.lineWidth = Math.max(0.8, 1.1 * TEX_SCALE / 4); ctx.stroke(roadPath);
  const map = new THREE.CanvasTexture(can);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  // ---- overlay (political)
  const ocan = document.createElement("canvas");
  ocan.width = W * 4; ocan.height = H * 4;
  const overlay = new THREE.CanvasTexture(ocan);
  overlay.colorSpace = THREE.SRGBColorSpace;

  // exploration: one texel per cell, 255 where explored; the shader turns the rest into an old chart
  const fogData = new Uint8Array(W * H * 4);
  const fogTex = new THREE.DataTexture(fogData, W, H, THREE.RGBAFormat);
  fogTex.magFilter = THREE.LinearFilter; fogTex.minFilter = THREE.LinearFilter;
  fogTex.wrapS = fogTex.wrapT = THREE.ClampToEdgeWrapping;
  fogData.fill(255); fogTex.needsUpdate = true;

  const uniforms = {
    uFog: { value: fogTex }, uPaperGlow: { value: 0.05 },
    uSnow: { value: 0 }, uTime: { value: 0 }, uOverlay: { value: overlay }, uOverlayAmt: { value: 0.35 }, uCloud: { value: 0.3 }, uWind: { value: new THREE.Vector2(0.6, 0.25) }, uMapSize: { value: new THREE.Vector2(W, H) },
    uGrid: { value: 0 },
  };
  uniforms.uNoise = { value: noiseTexture() };
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.93, metalness: 0, vertexColors: true });
  if (low) mat.defines = { LOWQ: 1 };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWPos; varying vec3 vWNorm;")
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz; vWNorm = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vWPos; varying vec3 vWNorm;
uniform float uSnow; uniform float uTime; uniform sampler2D uOverlay; uniform float uOverlayAmt; uniform float uCloud; uniform vec2 uWind; uniform vec2 uMapSize; uniform float uGrid; uniform sampler2D uNoise; uniform sampler2D uFog; uniform float uPaperGlow;
float th(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float tn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(th(i),th(i+vec2(1,0)),f.x), mix(th(i+vec2(0,1)),th(i+vec2(1,1)),f.x), f.y); }
`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += paperE;")
      .replace("#include <map_fragment>", `vec3 paperE = vec3(0.0);
#include <map_fragment>
{
  // unexplored land: a ragged edge (noise-warped lookup) between the known world and the chart
  vec2 fw2 = (texture2D(uNoise, vWPos.xz * 0.045).gb - 0.5) * 1.8;
  float fogv = texture2D(uFog, (vWPos.xz + fw2) / uMapSize).r;
  float unexp = 1.0 - smoothstep(0.38, 0.62, fogv);
  float slope = 1.0 - clamp(vWNorm.y, 0.0, 1.0);
  // rocky cliffs on steep slopes
  float rock = smoothstep(0.28, 0.55, slope) * step(0.3, vWPos.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30,0.28,0.25) * (0.7 + 0.5*tn(vWPos.xz*3.0)), rock*0.8);
  #ifndef LOWQ
  // fine detail grain close up
  diffuseColor.rgb *= 0.92 + 0.16 * tn(vWPos.xz * 9.0);
  #endif
  // snow: winter everywhere above the sea, always on high peaks
  float hs = smoothstep(6.6, 8.0, vWPos.y + tn(vWPos.xz*0.7)*1.5);
  float ws = uSnow * smoothstep(0.15, 0.6, vWPos.y) * (0.6 + 0.4*tn(vWPos.xz*1.3));
  float sn = clamp(max(hs, ws) * (1.0 - smoothstep(0.55, 0.8, slope)), 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93,0.95,0.98), sn);
  // political overlay
  vec4 ov = texture2D(uOverlay, vWPos.xz / uMapSize);
  diffuseColor.rgb = mix(diffuseColor.rgb, ov.rgb, ov.a * uOverlayAmt * (1.0 - unexp * 0.6));
  // drifting cloud shadows (one lookup in the baked noise texture)
  float cl = texture2D(uNoise, vWPos.xz * 0.0075 + uWind * uTime * 0.0025).r * 1.05;
  diffuseColor.rgb *= 1.0 - uCloud * smoothstep(0.45, 0.75, cl) * 0.55 * (1.0 - unexp);
  if (unexp > 0.002) {
    float h = vWPos.y;
    float pn = texture2D(uNoise, vWPos.xz * 0.031).r;
    vec3 paper = mix(vec3(0.78, 0.70, 0.53), vec3(0.69, 0.60, 0.44), pn);
    paper = mix(paper, vec3(0.66, 0.56, 0.41), smoothstep(1.2, 5.0, h) * 0.55);
    paper = mix(paper, vec3(0.90, 0.88, 0.82), smoothstep(6.5, 8.0, h) * 0.7);
    // engraved contour lines, faded out where they would shimmer
    float hc = h * 1.15; float fwc = fwidth(hc) + 1e-4; float cf = fract(hc);
    float cln = (1.0 - smoothstep(0.0, fwc * 1.3, min(cf, 1.0 - cf))) * step(0.22, h) * (1.0 - smoothstep(0.35, 0.8, fwc));
    paper = mix(paper, vec3(0.45, 0.34, 0.22), cln * 0.5);
    // hatching on steep ground, as an engraver would shade a hillside
    float hp = fract((vWPos.x - vWPos.z) * 2.2); float fwh = fwidth((vWPos.x - vWPos.z) * 2.2) + 1e-4;
    float hatch = (1.0 - smoothstep(0.0, fwh * 1.5, min(hp, 1.0 - hp))) * smoothstep(0.18, 0.45, slope) * (1.0 - smoothstep(0.3, 0.6, fwh));
    paper = mix(paper, vec3(0.42, 0.32, 0.22), hatch * 0.25);
    // ink line along the frontier of the known world
    float rim = smoothstep(0.22, 0.5, fogv) * (1.0 - smoothstep(0.5, 0.78, fogv));
    diffuseColor.rgb = mix(diffuseColor.rgb, paper, unexp);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.24, 0.14), rim * 0.55);
    paperE = paper * unexp * uPaperGlow;
  }
  if (uGrid > 0.5) { vec2 gp = fract(vWPos.xz); float gl = step(gp.x, 0.03) + step(gp.y, 0.03); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0), min(gl,1.0)*0.18); }
}`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = opts.castShadow !== false;
  mesh.name = "terrain";
  return { mesh, uniforms, overlay, overlayCanvas: ocan, heights, VW, res, townSpots, fogTex, fogData };
}

/* Copy the explored-cells bitmap into the fog texture, softened by one cell so the frontier is a
   gentle edge rather than a staircase. */
export function updateFog(T, explored) {
  const d = T.fogData;
  if (!explored) { d.fill(255); T.fogTex.needsUpdate = true; return; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let n = 0, c = 0;
    for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; n += explored[yy * W + xx] ? (dx || dy ? 1 : 2) : 0; c += dx || dy ? 1 : 2; } }
    const v = Math.round((n / c) * 255), o = (y * W + x) * 4;
    d[o] = v; d[o + 1] = v; d[o + 2] = v; d[o + 3] = 255;
  }
  T.fogTex.needsUpdate = true;
}

/* Height of the rendered terrain at a world point (bilinear on the mesh grid). */
export function meshHeight(T, x, z) {
  const R = T.res || RES;
  const fx = clamp((x + 0.5) * R, 0, T.VW - 1.001), fz = clamp((z + 0.5) * R, 0, (T.heights.length / T.VW) - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
  const h = T.heights, V = T.VW;
  return (h[j * V + i] * (1 - tx) + h[j * V + i + 1] * tx) * (1 - tz) + (h[(j + 1) * V + i] * (1 - tx) + h[(j + 1) * V + i + 1] * tx) * tz;
}

/* Political overlay: each realm's colour, darker borders, hatching on occupied land. */
export function paintOverlay(T, mode) {
  const ctx = T.overlayCanvas.getContext("2d");
  const s = G.s, w = G.world, S = 4;
  ctx.clearRect(0, 0, W * S, H * S);
  const owner = new Int16Array(W * H).fill(-1);
  for (let i = 0; i < W * H; i++) { const p = w.prov[i]; if (p >= 0) owner[i] = ctrl(s.settlements[p]); }
  const colOf = (kid) => K(kid).color;
  if (mode !== "terrain") {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = owner[idx(x, y)];
      if (o < 0) continue;
      const st = s.settlements[w.prov[idx(x, y)]];
      ctx.globalAlpha = mode === "political" ? 0.72 : 0.0;
      if (mode === "realm") ctx.globalAlpha = o === s.player.kid ? 0.6 : K(s.player.kid).allies.includes(o) ? 0.45 : 0.25;
      ctx.fillStyle = mode === "realm" ? (o === s.player.kid ? "#3a8a3a" : K(s.player.kid).allies.includes(o) ? "#3a6aaa" : enemy(o) ? "#aa2a2a" : "#888") : colOf(o);
      if (mode === "prosperity") { ctx.globalAlpha = 0.6; ctx.fillStyle = `hsl(${Math.round(st.prosperity * 1.2)},60%,45%)`; }
      if (mode === "unrest") { ctx.globalAlpha = 0.6; ctx.fillStyle = `hsl(${Math.round(st.happy * 1.2)},65%,45%)`; }
      ctx.fillRect(x * S, y * S, S, S);
      if (st.occ != null && mode === "political" && (x + y) % 2 === 0) { ctx.fillStyle = colOf(st.occ); ctx.globalAlpha = 0.9; ctx.fillRect(x * S, y * S + 1, S, 2); }
    }
  }
  // terrain mode: a soft band of each realm's colour along its frontier, so neighbours read
  // apart without hiding the land
  if (mode === "terrain") {
    const dist = new Uint8Array(W * H).fill(9);
    let front = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = idx(x, y), o = owner[i];
      if (o < 0) continue;
      if ((x > 0 && owner[i - 1] >= 0 && owner[i - 1] !== o) || (x < W - 1 && owner[i + 1] >= 0 && owner[i + 1] !== o) || (y > 0 && owner[i - W] >= 0 && owner[i - W] !== o) || (y < H - 1 && owner[i + W] >= 0 && owner[i + W] !== o)) { dist[i] = 0; front.push(i); }
    }
    for (let d = 1; d < 3; d++) {
      const next = [];
      for (const i of front) for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && dist[j] > d && owner[j] === owner[i]) { dist[j] = d; next.push(j); }
      front = next;
    }
    // painted one pixel per cell, then scaled up with smoothing so the band has soft edges
    const A = [0.42, 0.24, 0.1];
    const bc = T._bandCanvas || (T._bandCanvas = document.createElement("canvas"));
    bc.width = W; bc.height = H;
    const bx = bc.getContext("2d"), img = bx.createImageData(W, H), d = img.data;
    const rgb = new Map();
    for (let i = 0; i < W * H; i++) {
      if (dist[i] > 2) continue;
      let c = rgb.get(owner[i]);
      if (!c) { bx.fillStyle = colOf(owner[i]); const hx = String(bx.fillStyle).replace("#", ""); c = [parseInt(hx.slice(0, 2), 16), parseInt(hx.slice(2, 4), 16), parseInt(hx.slice(4, 6), 16)]; rgb.set(owner[i], c); }
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = Math.round(A[dist[i]] * 255);
    }
    bx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 1;
    ctx.drawImage(bc, 0, 0, W * S, H * S);
  }
  // borders: thick lines between realms, thin between provinces
  ctx.globalAlpha = 1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = idx(x, y), o = owner[i];
    if (o < 0) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= W || ny >= H) continue;
      const j = idx(nx, ny), o2 = owner[j];
      const realmEdge = o2 >= 0 && o2 !== o, provEdge = o2 >= 0 && w.prov[i] !== w.prov[j];
      if (!realmEdge && !provEdge) continue;
      ctx.fillStyle = realmEdge ? "rgba(20,14,10,0.85)" : "rgba(30,24,16,0.22)";
      const t = realmEdge ? 1.4 : 0.6;
      if (dx) ctx.fillRect((x + 1) * S - t / 2, y * S, t, S); else ctx.fillRect(x * S, (y + 1) * S - t / 2, S, t);
      if (realmEdge && mode !== "terrain") {
        ctx.fillStyle = colOf(o);
        if (dx) ctx.fillRect((x + 1) * S - t / 2 - 1.2, y * S, 1.2, S); else ctx.fillRect(x * S, (y + 1) * S - t / 2 - 1.2, S, 1.2);
      }
    }
  }
  T.overlay.needsUpdate = true;
}
function enemy(kid) { const s = G.s; return s.wars.some((w) => (w.attackers.includes(kid) && w.defenders.includes(s.player.kid)) || (w.defenders.includes(kid) && w.attackers.includes(s.player.kid))); }

/* Rivers: ribbons following the drainage, with a flowing water shader. */
export function buildRivers(world, T) {
  const pos = [], uv = [], ind = [];
  let n = 0;
  for (let i = 0; i < W * H; i++) {
    if (!world.river[i]) continue;
    const cx = (i % W) + 0.5, cz = Math.floor(i / W) + 0.5;
    if ((T.townSpots || []).some((t) => Math.abs(t.x - cx) < t.r * 0.8 && Math.abs(t.y - cz) < t.r * 0.8)) continue;
    const j = world.down[i];
    if (j < 0) continue;
    const x0 = (i % W) + 0.5, z0 = Math.floor(i / W) + 0.5, x1 = (j % W) + 0.5, z1 = Math.floor(j / W) + 0.5;
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1;
    const wdt = 0.07 + world.river[i] * 0.06;
    const nx = (-dz / L) * wdt, nzz = (dx / L) * wdt;
    const ext = 0.12;
    const ax = x0 - (dx / L) * ext, az = z0 - (dz / L) * ext, bx = x1 + (dx / L) * ext, bz = z1 + (dz / L) * ext;
    const ya = Math.max(meshHeight(T, ax, az), 0.02) + 0.03, yb = Math.max(meshHeight(T, bx, bz), 0.02) + 0.03;
    pos.push(ax + nx, ya, az + nzz, ax - nx, ya, az - nzz, bx + nx, yb, bz + nzz, bx - nx, yb, bz - nzz);
    uv.push(0, 0, 1, 0, 0, L, 1, L);
    ind.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
    n += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x3e6e86, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.88, polygonOffset: true, polygonOffsetFactor: -2 });
  const u = { uTime: { value: 0 }, uFog: { value: T.fogTex }, uMapSize: { value: new THREE.Vector2(W, H) } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = u.uTime; sh.uniforms.uFog = u.uFog; sh.uniforms.uMapSize = u.uMapSize;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vRUv; varying vec2 vRW;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvRUv = uv; vRW = (modelMatrix * vec4(position, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vRUv; varying vec2 vRW; uniform float uTime; uniform sampler2D uFog; uniform vec2 uMapSize;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat fl = sin(vRUv.y*9.0 - uTime*2.5 + vRUv.x*3.0)*0.5+0.5; diffuseColor.rgb += vec3(0.08,0.1,0.1)*fl; float edge = smoothstep(0.0,0.25,vRUv.x)*smoothstep(1.0,0.75,vRUv.x); float kn = smoothstep(0.38, 0.62, texture2D(uFog, vRW / uMapSize).r); diffuseColor.rgb = mix(vec3(0.40,0.46,0.48), diffuseColor.rgb, kn); diffuseColor.a *= edge * mix(0.55, 1.0, kn);");
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  return { mesh, u };
}
export { elev };
