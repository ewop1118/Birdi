/* PRIMAL · view/grass.js
   Real blades around the camera. Every tuft is modelled, takes its colour from the ground it stands on, leans with the
   wind and is pressed down by whatever walks through it. Further out the painted clumps take over. */
import * as THREE from "three";
import { patch } from "./gfx.js";
import { B } from "../world/worldgen.js";
import { RNG, TAU, clamp, hash2 } from "../core/util.js";

function tuft(n, seed) {
  const r = new RNG(seed), P = [], S = [], I = []; for (let i = 0; i < n; i++) { const a = r.next() * TAU, R = Math.sqrt(r.next()) * 0.34, x = Math.sin(a) * R, z = Math.cos(a) * R, yaw = r.next() * TAU, h = r.range(0.45, 1) * (1 - R * 0.7), w = r.range(0.007, 0.013), bend = r.range(0.12, 0.5), c = Math.cos(yaw), s = Math.sin(yaw), t = r.next(), b = P.length / 3; for (const [v, k] of [[0, 1], [0.5, 0.8]]) for (const d of [-1, 1]) { P.push(x + c * d * w * k + s * bend * h * v * v, h * v, z - s * d * w * k + c * bend * h * v * v); S.push(v, t, d); } P.push(x + s * bend * h, h * 0.96, z + c * bend * h); S.push(1, t, 0); I.push(b, b + 1, b + 3, b, b + 3, b + 2, b + 2, b + 3, b + 4); }
  return { P, S, I };
}
export class Grass {
  constructor(gfx, world, terrain) {
    this.w = world; this.ter = terrain; const g = new THREE.InstancedBufferGeometry(), t = tuft(17, 5); g.setAttribute("position", new THREE.Float32BufferAttribute(t.P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(t.P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute("aS", new THREE.Float32BufferAttribute(t.S, 3)); g.setIndex(t.I); this.max = 7000; this.A = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.B = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); for (const q of [this.A, this.B]) q.setUsage(THREE.DynamicDrawUsage); g.setAttribute("iA", this.A); g.setAttribute("iB", this.B); g.instanceCount = 0; this.g = g; this.R = { value: 14 }; this.cells = new Map();
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); patch(m, {
      key: "blades", uniforms: { uGR: this.R, tAlb: { value: terrain.tAlb.value } },
      vertPars: "attribute vec3 aS; attribute vec4 iA, iB; uniform float uGR; varying vec4 vG; varying vec2 vGn;",
      vert: `{ float ca = cos(iB.x), sa = sin(iB.x), hh = iA.w; vec3 q = vec3(position.x * ca + position.z * sa, position.y * hh, position.z * ca - position.x * sa); q.xz *= 0.75 + 0.35 * hh; vec3 o = iA.xyz; float dd = distance(o.xz, cameraPosition.xz), f = smoothstep(uGR, uGR * 0.62, dd); q.y *= f;
        float v = aS.x, g1 = texture2D(uNoise, (o.xz - uWind.xy * uTime * 1.6) * 0.021).r, sw = v * v * hh * (0.1 + uWind.z * (0.1 + smoothstep(0.35, 0.75, g1) * 0.55)); q.xz += uWind.xy * sw * (0.75 + 0.25 * sin(uTime * 2.6 + o.x * 1.7 + aS.y * 9.0)); q.y -= sw * 0.35 * hh;
        for (int i = 0; i < 5; i++) { vec4 F = i == 0 ? uFocus : uFocus2[i - 1]; vec2 d = o.xz + q.xz - F.xz; float r = F.w * 1.25 + 0.12, l = length(d); if (l < r && abs(F.y - o.y) < 2.5) { float p = 1.0 - l / r; q.y *= 1.0 - p * 0.85; q.xz += d / max(l, 0.05) * p * 0.22 * v; } }
        q.y -= iB.y * (q.x * iB.z + q.z * iB.w) * 0.0; transformed = o + q + vec3(0.0, (q.x * iB.z + q.z * iB.w), 0.0); vG = vec4(v, aS.y, iB.y, f); vGn = iB.zw; }`,
      fragPars: "uniform highp sampler2DArray tAlb; varying vec4 vG; varying vec2 vGn;",
      map: `{ vec4 mac = texture2D(uNoise, vWP.xz * 0.011), mid = texture2D(uNoise, vWP.xz * 0.083); vec3 c = textureLod(tAlb, vec3(0.5, 0.5, 1.0), 12.0).rgb; c *= mix(vec3(0.86, 0.95, 0.8), vec3(1.28, 1.1, 0.86), mac.a); c *= mix(vec3(1.0), vec3(1.5, 1.14, 0.72), uDry * 0.8); c *= 0.72 + mac.r * 0.36 + (mid.g - 0.5) * 0.25;
        c = mix(c, c * vec3(1.55, 1.2, 0.75), step(0.8, vG.y) * vG.x * 0.8); c *= mix(vec3(1.0), vec3(0.62, 0.86, 0.6), vG.z); c *= mix(0.62, 1.42, vG.x * (0.75 + 0.5 * fract(vG.y * 7.0))); diffuseColor.rgb = c; }`,
      normalBegin: "vec3 wn = normalize(vec3(-vGn.x, 1.0, -vGn.y) + vec3(sin(vG.y * 40.0), 0.0, cos(vG.y * 40.0)) * 0.28); vec3 normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); vec3 nonPerturbedNormal = normal;",
      lights: "{ vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); float b = pow(max(dot(-geometryViewDir, L), 0.0), 3.0); reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.0, 0.95, 0.4) * vG.x * (0.1 + b * 0.7); }",
    });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.visible = false; gfx.scene.add(this.m); this.quality(gfx.q);
  }
  quality(q) { this.R.value = q.bladeR ?? 14; this.st = q.bladeS ?? 0.5; this.cells.clear(); this.last = null; }
  reset() { this.cells.clear(); this.last = null; }
  /** Tufts are planted per 4 m cell where the ground is grassy, and remembered while near. */
  cell(cx, cz, inside) {
    const key = cx * 8192 + cz; let L = this.cells.get(key); if (L) return L; L = []; const w = this.w, n = Math.round(4 / this.st), st = 4 / n, T = this.ter;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const ix = cx * 32 + i, iz = cz * 32 + j, x = cx * 4 + (i + hash2(ix, iz, 11)) * st, z = cz * 4 + (j + hash2(ix, iz, 12)) * st, h = hash2(ix, iz, 13); const b = w.biomeAt(x, z); if (b === B.OCEAN || b === B.PEAK || w.slope(x, z) > 0.75) continue; const k = T.grassAt(x, z), d = b === B.DEEP ? 0.12 : b === B.FOREST ? 0.3 : b === B.VALLEY ? 0.55 : 1, pt = w.noise.n2(x / 5 + 9, z / 5) * 0.5 + 0.5; if (h > clamp(k * 1.25, 0, 1) * d * (0.55 + pt * 0.6) || w.depth(x, z) > 0.04 || inside(x, z) || w.caveAt(x, z, 1.5) > 0) continue; const y = w.height(x, z), e = 0.4, H = (b === B.GRASS ? 0.45 + pt * 0.55 : 0.22 + pt * 0.34) * (0.7 + hash2(ix, iz, 14) * 0.6); L.push(x, y - 0.02, z, H, hash2(ix, iz, 15) * TAU, b === B.FOREST || b === B.DEEP ? 0.8 : b === B.SWAMP ? 0.9 : 0.15, (w.height(x + e, z) - y) / e, (w.height(x, z + e) - y) / e); }
    this.cells.set(key, L); if (this.cells.size > 700) { const it = this.cells.keys(); for (let i = 0; i < 250; i++) this.cells.delete(it.next().value); } return L;
  }
  update(x, z, inside) {
    if (this.last && (x - this.last[0]) ** 2 + (z - this.last[1]) ** 2 < 2.2) return; this.last = [x, z]; const R = this.R.value + 1.5, k = Math.ceil(R / 4), tx = Math.floor(x / 4), tz = Math.floor(z / 4), a = this.A.array, b = this.B.array; let n = 0; for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { if (Math.hypot((tx + i + 0.5) * 4 - x, (tz + j + 0.5) * 4 - z) > R + 2.8) continue; const L = this.cell(tx + i, tz + j, inside); for (let o = 0; o < L.length && n < this.max; o += 8) { if ((L[o] - x) ** 2 + (L[o + 2] - z) ** 2 > R * R) continue; for (let c = 0; c < 4; c++) { a[n * 4 + c] = L[o + c]; b[n * 4 + c] = L[o + 4 + c]; } n++; } }
    this.g.instanceCount = n; this.m.visible = n > 0; for (const q of [this.A, this.B]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * 4); q.needsUpdate = true; }
  }
}
