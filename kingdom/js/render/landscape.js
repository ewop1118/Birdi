/* Sovereign · render/landscape.js
   Roads, rivers and bridges as real geometry draped over the terrain:
   - roads are ribbons whose shader draws worn verges, wagon ruts, a grassy crown on little-used
     trails, cobbles near great towns and puddles on poor muddy tracks;
   - rivers and streams are ribbons that flow, with shallow bright edges, ripples, white water
     where they drop steeply and estuaries that open into the sea;
   - bridges (footbridges, timber bridges, stone arches and fortified crossings) are merged into
     one mesh and sit exactly between the two dry banks the road leaves and rejoins.
   All of it is built once per world and costs three draw calls. */
import * as THREE from "three";
import { W, H, elev } from "../world/worldgen.js";
import { meshHeight } from "./terrain.js";
import { Mesher } from "./mesher.js";
import { noiseTexture } from "./quality.js";

const inTown = (spots, x, z, f) => spots.some((t) => Math.abs(t.x - x) < t.r * f && Math.hypot(t.x - x, t.y - z) < t.r * f);

/* A strip along a polyline. side(k) gives the half width; y(x, z, k) the height of a vertex. */
function ribbon(pts, half, yOf, push) {
  let v = 0;
  for (let k = 0; k < pts.length; k++) {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
    let dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    if (k) v += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
    const hw = half(k), nx = -dz * hw, nz = dx * hw;
    const lx = pts[k].x + nx, lz = pts[k].z + nz, rx = pts[k].x - nx, rz = pts[k].z - nz;
    push(k, lx, yOf(lx, lz, k), lz, rx, yOf(rx, rz, k), rz, v);
  }
}
function stripGeometry(pos, uv, col, extra, extraSize, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  if (extra) g.setAttribute("aX", new THREE.Float32BufferAttribute(extra, extraSize));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const fogChunk = `uniform sampler2D uFog; uniform vec2 uMapSize; uniform sampler2D uNoise; uniform float uTime; uniform float uNight;`;

/* ---------------- roads ---------------- */
export function buildRoads(world, T, net, spots, shared) {
  const pos = [], uv = [], col = [], ex = [], ind = [];
  let n = 0;
  for (const chain of net.chains) {
    // stop at the edge of towns: their own streets take over inside the walls
    const parts = [];
    let cur = [];
    for (const p of chain) { if (inTown(spots, p.x, p.z, 0.7)) { if (cur.length > 1) parts.push(cur); cur = []; } else cur.push(p); }
    if (cur.length > 1) parts.push(cur);
    for (const pts of parts) {
      const base = n;
      ribbon(pts, (k) => pts[k].w / 2, (x, z) => Math.max(meshHeight(T, x, z), 0.012) + 0.022, (k, lx, ly, lz, rx, ry, rz, v) => {
        const p = pts[k], sh = 0.92 + p.n * 0.12;
        pos.push(lx, ly, lz, rx, ry, rz);
        uv.push(0, v, 1, v);
        for (let s = 0; s < 2; s++) { col.push(p.r * sh, p.g * sh, p.b * sh); ex.push(p.c / 2, p.pv, p.md, p.w); }
        n += 2;
      });
      for (let k = 0; k < pts.length - 1; k++) { const a = base + k * 2; ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
  }
  const geo = stripGeometry(pos, uv, col, ex, 4, ind);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aX; varying vec4 vX; varying vec2 vRU; varying vec2 vRW;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvX = aX; vRU = uv; vRW = (modelMatrix * vec4(position, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + fogChunk + "\nvarying vec4 vX; varying vec2 vRU; varying vec2 vRW; uniform float uWet; uniform float uSnow;")
      .replace("#include <color_fragment>", `#include <color_fragment>
{
  float x = vRU.x, v = vRU.y, ex = min(x, 1.0 - x);
  vec4 nn = texture2D(uNoise, vRW * 0.55);
  float en = (nn.r - 0.5) * 0.24;
  // grass creeping in from the verges, more on little-used ways
  float verge = 1.0 - smoothstep(0.06, 0.24, ex + en);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.33, 0.41, 0.2), verge * (0.55 - vX.x * 0.3) * (1.0 - vX.y));
  // a grassy crown down the middle of trails
  float crown = (1.0 - smoothstep(0.0, 0.09, abs(x - 0.5))) * (1.0 - smoothstep(0.0, 0.4, vX.x)) * smoothstep(0.35, 0.65, nn.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.46, 0.23), crown * 0.6);
  // wagon ruts on roads that carry carts, broken here and there
  float rutL = 1.0 - smoothstep(0.015, 0.05, abs(x - 0.3)), rutR = 1.0 - smoothstep(0.015, 0.05, abs(x - 0.7));
  float ruts = max(rutL, rutR) * step(0.2, vX.x) * smoothstep(0.25, 0.55, texture2D(uNoise, vec2(v * 0.09, x * 0.3 + 0.2)).g) * (1.0 - vX.y);
  diffuseColor.rgb *= 1.0 - ruts * 0.3;
  // footprints and hoof marks: a fine speckle
  diffuseColor.rgb *= 0.9 + 0.2 * texture2D(uNoise, vRW * 5.0).b;
  // cobbles near great towns
  if (vX.y > 0.5) {
    vec2 cp = vec2(x * vX.w, v) * 17.0;
    cp.x += step(0.5, fract(cp.y * 0.5)) * 0.5;
    vec2 f = fract(cp), id = floor(cp);
    float grout = smoothstep(0.0, 0.12, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
    float tone = 0.85 + 0.25 * fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
    diffuseColor.rgb = mix(diffuseColor.rgb * 0.62, diffuseColor.rgb * tone, grout);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.4, 0.37), (1.0 - smoothstep(0.05, 0.1, ex)) * 0.7);
  }
  // puddles on muddy tracks
  float pud = smoothstep(0.64, 0.72, texture2D(uNoise, vRW * 0.9 + 3.1).b) * vX.z * smoothstep(0.12, 0.3, ex);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.3, 0.32), pud * 0.85);
  // the road colours were picked as screen colours: bring them into linear light to sit in the land, not glow on it
  diffuseColor.rgb = pow(diffuseColor.rgb, vec3(1.45)) * 1.05;
  // winter: snow lies on the way, trodden grey-brown down the wheel ruts and the middle
  float trod = max(max(1.0 - smoothstep(0.03, 0.1, abs(x - 0.3)), 1.0 - smoothstep(0.03, 0.1, abs(x - 0.7))), (1.0 - smoothstep(0.0, 0.16, abs(x - 0.5))) * 0.6) * step(0.2, vX.x);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.88, 0.9), uSnow * (0.9 - trod * 0.55) * (0.85 + 0.15 * nn.b));
  diffuseColor.rgb *= (1.0 - uNight * 0.45) * (1.0 - uWet * 0.35); // darker by night and in the rain
  float kn = smoothstep(0.38, 0.62, texture2D(uFog, vRW / uMapSize).r);
  diffuseColor.a *= smoothstep(0.0, 0.14, ex + en * 0.6) * kn;
}`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  mesh.name = "roads";
  return { mesh };
}

/* ---------------- rivers and streams ---------------- */
export function buildRiverMesh(world, T, chains, spots, shared) {
  const pos = [], uv = [], col = [], ex = [], ind = [];
  let n = 0;
  for (const chain of chains) {
    const parts = [];
    let cur = [];
    for (const p of chain) { if (inTown(spots, p.x, p.z, 0.7)) { if (cur.length > 1) parts.push(cur); cur = []; } else cur.push(p); }
    if (cur.length > 1) parts.push(cur);
    for (const pts of parts) {
      const base = n;
      const ys = pts.map((p) => Math.max(meshHeight(T, p.x, p.z), 0) + (p.st ? 0.014 : 0.022));
      ribbon(pts, (k) => pts[k].w / 2, (x, z, k) => ys[k], (k, lx, ly, lz, rx, ry, rz, v) => {
        const p = pts[k];
        // how steeply the water falls here: rapids, and white water at falls
        const kk = Math.min(pts.length - 1, k + 1), kp = Math.max(0, k - 1);
        const drop = Math.max(0, ys[kp] - ys[kk]) / (Math.hypot(pts[kk].x - pts[kp].x, pts[kk].z - pts[kp].z) || 1);
        pos.push(lx, ly, lz, rx, ry, rz);
        uv.push(0, v, 1, v);
        for (let s = 0; s < 2; s++) { col.push(1, 1, 1); ex.push(Math.min(1, Math.max(0, drop - 0.12) * 2.2), p.mouth || 0, p.st || 0); }
        n += 2;
      });
      for (let k = 0; k < pts.length - 1; k++) { const a = base + k * 2; ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
  }
  const geo = stripGeometry(pos, uv, col, ex, 3, ind);
  const mat = new THREE.MeshStandardMaterial({ color: 0x3f6f84, roughness: 0.16, metalness: 0.1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aX; varying vec3 vX; varying vec2 vRU; varying vec2 vRW;")
      .replace("#include <uv_vertex>", "#include <uv_vertex>\nvX = aX; vRU = uv; vRW = (modelMatrix * vec4(position, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + fogChunk + "\nuniform float uSnow; varying vec3 vX; varying vec2 vRU; varying vec2 vRW;")
      .replace("#include <color_fragment>", `#include <color_fragment>
{
  float x = vRU.x, v = vRU.y, ex = min(x, 1.0 - x);
  float speed = 0.55 + vX.x * 2.5;
  // shallow, brighter water at the banks; deep and dark mid-stream
  vec3 shallow = vec3(0.17, 0.26, 0.22), deep = vec3(0.06, 0.15, 0.19);
  diffuseColor.rgb = mix(shallow, deep, smoothstep(0.0, 0.42, ex) * (1.0 - vX.z * 0.5));
  // flowing ripples, read from the noise texture moving downstream
  float r1 = texture2D(uNoise, vec2(x * 0.6, v * 0.35 - uTime * 0.22 * speed)).g;
  float r2 = texture2D(uNoise, vec2(x * 1.3 + 0.4, v * 0.8 - uTime * 0.37 * speed)).b;
  diffuseColor.rgb += vec3(0.05, 0.07, 0.07) * smoothstep(0.55, 0.85, r1 * 0.6 + r2 * 0.5);
  // white water where it falls steeply
  float foam = smoothstep(0.15, 0.6, vX.x) * smoothstep(0.35, 0.7, r2 + r1 * 0.4);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.94, 0.95), foam * 0.85);
  // a little foam where an estuary meets the tide
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.78, 0.76), vX.y * smoothstep(0.6, 0.8, r1) * 0.4);
  // winter: shelf ice creeps out from both banks, and brooks freeze over; fast water and estuaries stay open
  float frz = smoothstep(0.55, 0.8, uSnow) * (1.0 - smoothstep(0.05, 0.3, vX.x)) * (1.0 - vX.y);
  float edgeN = texture2D(uNoise, vRW * 0.8).r;
  float shelf = 1.0 - smoothstep(0.2, 0.3, ex - edgeN * 0.14 - vX.z * 0.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.6, 0.7, 0.77), vec3(0.84, 0.88, 0.92), edgeN), frz * shelf * 0.95);
  float kn = smoothstep(0.38, 0.62, texture2D(uFog, vRW / uMapSize).r);
  diffuseColor.rgb = mix(vec3(0.42, 0.47, 0.48), diffuseColor.rgb, kn);
  diffuseColor.a = smoothstep(0.0, 0.2 - frz * 0.14, ex) * mix(0.12, 0.92, kn) * (1.0 - vX.y * 0.55);
}`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  mesh.name = "rivers";
  return { mesh };
}

/* ---------------- lakes and ponds ---------------- */
/* Each lake is a flat sheet at its own level over its cells and their neighbours; the terrain
   rises through it at the shore, so the waterline follows the ground. Depth (level minus the
   ground under each vertex) colours it from clear shallows to dark water. */
export function buildLakes(world, T, shared) {
  if (!world.lakes || !world.lakes.length) return null;
  const pos = [], dep = [], ind = [];
  let n = 0;
  for (const L of world.lakes) {
    const y = elev(L.level) - 0.035;
    const cover = new Set(), core = new Set();
    for (const j of L.cells) {
      const x = j % W, z = (j / W) | 0;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { cover.add((z + b) * W + x + a); if (Math.abs(a) <= 1 && Math.abs(b) <= 1) core.add((z + b) * W + x + a); }
    }
    const vid = new Map();
    // quads span cell centre to cell centre, so lake cells (centres) are the deep middle
    const vert = (vx, vz) => {
      const k = vz * (W + 1) + vx;
      if (vid.has(k)) return vid.get(k);
      const wx = vx + 0.5, wz = vz + 0.5;
      pos.push(wx, y, wz);
      // depth, and whether the vertex is next to the lake (outer ones fade, so the sheet never
      // shows a straight edge where the ground happens to dip below the water level)
      dep.push(y - meshHeight(T, wx, wz), core.has(vz * W + vx) ? 1 : 0);
      vid.set(k, n);
      return n++;
    };
    for (const c of cover) {
      const x = c % W, z = (c / W) | 0;
      if (x < 0 || z < 0 || x >= W - 1 || z >= H - 1) continue;
      // a quad is needed only if the water could show in it
      const hs = [meshHeight(T, x + 0.5, z + 0.5), meshHeight(T, x + 1.5, z + 0.5), meshHeight(T, x + 0.5, z + 1.5), meshHeight(T, x + 1.5, z + 1.5)];
      if (Math.min(...hs) > y) continue;
      const a = vert(x, z), b = vert(x + 1, z), cc = vert(x, z + 1), d = vert(x + 1, z + 1);
      ind.push(a, cc, b, b, cc, d);
    }
  }
  if (!ind.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aDepth", new THREE.Float32BufferAttribute(dep, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x2c5566, roughness: 0.12, metalness: 0.15, transparent: true, depthWrite: false });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aDepth; varying float vDep; varying float vCore; varying vec2 vLW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDep = aDepth.x; vCore = aDepth.y; vLW = (modelMatrix * vec4(position, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + fogChunk + "\nuniform float uSnow; varying float vDep; varying float vCore; varying vec2 vLW;")
      .replace("#include <color_fragment>", `#include <color_fragment>
{
  float dd = clamp(vDep / 0.14, 0.0, 1.0);
  diffuseColor.rgb = mix(vec3(0.12, 0.21, 0.23), vec3(0.03, 0.09, 0.13), smoothstep(0.0, 0.7, dd));
  float r1 = texture2D(uNoise, vLW * 0.9 + vec2(uTime * 0.012, uTime * 0.008)).g;
  float r2 = texture2D(uNoise, vLW * 1.7 - vec2(uTime * 0.02, -uTime * 0.01)).b;
  diffuseColor.rgb += vec3(0.03, 0.04, 0.04) * smoothstep(0.6, 0.9, r1 * 0.5 + r2 * 0.6);
  // a pale line of lapping water at the shore
  float shore = (1.0 - smoothstep(0.0, 0.012, vDep)) * smoothstep(0.45, 0.6, r2);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6, 0.66, 0.62), shore * 0.35);
  // in the depths of winter the lakes freeze: grey-white ice, with darker cracks and wind-swept snow
  float ice = smoothstep(0.55, 0.8, uSnow) * 0.9;
  float crack = smoothstep(0.47, 0.5, r1) * (1.0 - smoothstep(0.5, 0.53, r1));
  float im = texture2D(uNoise, vLW * 0.21).r * 0.6 + texture2D(uNoise, vLW * 0.53).g * 0.4;
  vec3 iceCol = mix(vec3(0.52, 0.63, 0.71), vec3(0.8, 0.86, 0.9), smoothstep(0.3, 0.75, im)) - crack * 0.14;
  diffuseColor.rgb = mix(diffuseColor.rgb, iceCol, ice);
  float kn = smoothstep(0.38, 0.62, texture2D(uFog, vLW / uMapSize).r);
  diffuseColor.rgb = mix(vec3(0.42, 0.47, 0.48), diffuseColor.rgb, kn);
  diffuseColor.a = smoothstep(-0.005, 0.02, vDep) * smoothstep(0.2, 0.9, vCore) * mix(0.15, 0.92, kn);
}`);
  };
  const mesh = new THREE.Mesh(g, mat);
  mesh.renderOrder = 1;
  mesh.name = "lakes";
  return { mesh };
}

/* ---------------- bridges ---------------- */
let _arch = null;
const BOX = () => _box || (_box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed());
let _box = null;
const ARCH = () => _arch || (_arch = new THREE.TorusGeometry(1, 0.22, 4, 10, Math.PI).toNonIndexed());
const WOOD = 0x6b4a2e, WOOD_L = 0x8a6a44, STONE = 0x9a9488, STONE_D = 0x77726a;
export function buildBridges(world, T, bridges) {
  const m = new Mesher();
  const list = [];
  for (const b of bridges) {
    const dx = b.bx - b.ax, dz = b.bz - b.az, len = Math.hypot(dx, dz);
    if (len < 0.5 || len > 6) continue;
    const ux = dx / len, uz = dz / len, ry = Math.atan2(-dz, dx);
    const ya = Math.max(meshHeight(T, b.ax, b.az), 0.02) + 0.03, yb = Math.max(meshHeight(T, b.bx, b.bz), 0.02) + 0.03;
    // the water's surface under the span, and the clearance a boat would want
    let water = 0;
    for (let k = 1; k < 8; k++) { const t = k / 8; water = Math.max(water, Math.max(meshHeight(T, b.ax + dx * t, b.az + dz * t), 0) + 0.04); }
    const top = Math.max(water + (b.river >= 3 ? 0.2 : 0.12), (ya + yb) / 2 + 0.04);
    const stone = b.cls >= 2 || (b.cls === 1 && b.river >= 3);
    const foot = b.cls === 0;
    const wdt = foot ? 0.15 : b.cls === 1 ? 0.28 : 0.38;
    const deckC = stone ? STONE : WOOD_L, railC = stone ? STONE_D : WOOD;
    // the deck rises from each bank to the crown in short pieces
    const N = Math.max(6, Math.ceil(len / 0.18));
    const at = (t) => { const e = Math.sin(t * Math.PI); return { x: b.ax + dx * t, z: b.az + dz * t, y: (ya * (1 - t) + yb * t) * (1 - e) + top * e }; };
    for (let k = 0; k < N; k++) {
      const p = at((k + 0.5) / N), p0 = at(k / N), p1 = at((k + 1) / N);
      const pitch = Math.atan2(p1.y - p0.y, len / N);
      // each deck piece is tilted to the slope so the deck is one smooth hump
      m.addGeo(BOX(), deckC, p.x, p.y - 0.035, p.z, len / N / Math.cos(pitch) + 0.012, 0.045, wdt, 0, ry, pitch);
      if (!foot || k % 2 === 0) {
        // parapets or rails
        for (const s of [-1, 1]) {
          const ox = -uz * (wdt / 2) * s, oz = ux * (wdt / 2) * s;
          if (stone) m.addGeo(BOX(), railC, p.x + ox, p.y, p.z + oz, len / N / Math.cos(pitch) + 0.012, 0.06, 0.03, 0, ry, pitch);
          else { m.addGeo(BOX(), railC, p.x + ox, p.y + 0.05, p.z + oz, len / N / Math.cos(pitch) + 0.012, 0.012, 0.012, 0, ry, pitch); if (k % 2 === 0) m.box(p.x + ox, p.y - 0.01, p.z + oz, 0.012, 0.07, 0.012, railC, ry); }
        }
      }
    }
    if (stone) {
      // arches: one for a stream, two or three for a broad river
      const spans = b.river >= 3 ? 3 : b.river >= 2 ? 2 : 1;
      for (let sI = 0; sI < spans; sI++) {
        const t = (sI + 0.5) / spans, p = at(t);
        // a half ring standing in the water, its crown just under the deck
        const cy = water - 0.06, ry2 = Math.max(0.05, (p.y - 0.05 - cy) / 1.22), rx2 = (len / spans) / 2.44;
        m.addGeo(ARCH(), STONE_D, p.x, cy, p.z, rx2, ry2, wdt * 3.2, 0, ry, 0);
        if (sI) { const q = at(sI / spans); m.box(q.x, Math.min(q.y, water) - 0.4, q.z, 0.09, q.y - Math.min(q.y, water) + 0.36, wdt * 1.1, STONE_D, ry); }
      }
      // a gatehouse on great river crossings of the high roads
      if (b.cls >= 2 && b.river >= 3) {
        const p = at(0.12);
        m.box(p.x, p.y - 0.04, p.z, 0.12, 0.22, wdt + 0.08, STONE, ry).box(p.x, p.y + 0.18, p.z, 0.14, 0.03, wdt + 0.1, STONE_D, ry);
        for (const s of [-1, 1]) m.box(p.x - uz * (wdt / 2 + 0.04) * s, p.y + 0.21, p.z + ux * (wdt / 2 + 0.04) * s, 0.04, 0.03, 0.04, STONE_D, ry);
      }
    } else {
      // timber trestles down to the river bed
      for (let k = 1; k < N; k += foot ? 3 : 2) {
        const p = at(k / N);
        for (const s of [-1, 1]) m.box(p.x - uz * (wdt / 2 - 0.02) * s, Math.min(p.y, water) - 0.3, p.z + ux * (wdt / 2 - 0.02) * s, 0.025, p.y - Math.min(p.y, water) + 0.28, 0.025, WOOD, ry);
      }
    }
    list.push({ x: (b.ax + b.bx) / 2, z: (b.az + b.bz) / 2, y: top, type: stone ? (b.cls >= 2 && b.river >= 3 ? "fortified" : "stone") : foot ? "foot" : "timber" });
  }
  return { geo: m.count ? m.build() : null, list };
}
export { W, H };
