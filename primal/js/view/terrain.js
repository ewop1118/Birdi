/* PRIMAL · view/terrain.js
   Terrain as a quadtree of patches cut from the height grid, shaded with five blended ground materials. */
import * as THREE from "three";
import { N, CELL, HALF, SIZE, B, DRY } from "../world/worldgen.js";
import { clamp, smooth } from "../core/util.js";
import { patch, U } from "./gfx.js";
import { groundTex } from "./textures.js";

const SEG = 32, LEVELS = 5; // node sizes 96, 192, 384, 768, 1536 m
export class Terrain {
  constructor(scene, world, size = 512) {
    this.w = world; this.scene = scene; this.nodes = new Map(); this.pool = []; this.group = new THREE.Group(); scene.add(this.group);
    this.maps(); this.material(size);
    const S1 = SEG + 1, idx = []; const q = (a, b, c, d) => idx.push(a, c, b, b, c, d);
    for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) q(j * S1 + i, j * S1 + i + 1, (j + 1) * S1 + i, (j + 1) * S1 + i + 1);
    const base = S1 * S1; // skirts hide seams between levels
    for (let i = 0; i < SEG; i++) { const s = [[i, i + 1, base + i, base + i + 1], [SEG * S1 + i + 1, SEG * S1 + i, base + S1 + i + 1, base + S1 + i], [(i + 1) * S1, i * S1, base + 2 * S1 + i + 1, base + 2 * S1 + i], [i * S1 + SEG, (i + 1) * S1 + SEG, base + 3 * S1 + i, base + 3 * S1 + i + 1]]; for (const k of s) idx.push(k[0], k[1], k[2], k[1], k[3], k[2]); }
    this.index = new THREE.Uint16BufferAttribute(idx, 1);
  }
  maps() {
    const w = this.w, A = (this.A = new Uint8Array(N * N * 4)), C = (this.C = new Uint8Array(N * N * 4)), h = w.h;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, q = k * 4, a = h[j * N + Math.max(0, i - 1)], b = h[j * N + Math.min(N - 1, i + 1)], c = h[Math.max(0, j - 1) * N + i], d = h[Math.min(N - 1, j + 1) * N + i];
      const nx = a - b, nz = c - d, l = Math.hypot(nx, 2 * CELL, nz); C[q] = (nx / l * 0.5 + 0.5) * 255; C[q + 1] = (nz / l * 0.5 + 0.5) * 255; C[q + 2] = w.canopy[k] * 255;
      const lv = w.w[k], under = lv > DRY && h[k] < lv; const wet = Math.max(w.wetland[k], under ? 1 : 0); C[q + 3] = clamp(under ? 1 : lv > DRY ? 0.8 : smooth(0.55, 1, w.wetland[k])) * 255;
      let L = 0, G = 0, M = 0, S = 0; const v = w.noise.n2(i / 7, j / 7) * 0.5 + 0.5;
      switch (w.biome[k]) { case B.FOREST: L = 0.75; G = 0.28 * v; break; case B.DEEP: L = 0.9; G = 0.12 * v; M = 0.1; break; case B.GRASS: G = 1; M = v > 0.8 ? 0.3 : 0; break; case B.SWAMP: M = 0.7; L = 0.3; G = 0.25 * v; break; case B.HIGHLAND: G = 0.72; L = 0.22; break; case B.PEAK: G = 0.12; break; case B.BANK: G = 0.55; L = 0.25; M = 0.4 * v; break; case B.CLEARING: G = 0.95; L = 0.1; break; case B.VALLEY: G = 0.8; L = 0.25; break; case B.BEACH: S = 1; break; case B.OCEAN: S = 1; break; }
      if (under && w.biome[k] !== B.OCEAN) { M = 0.85; G = 0; L = 0.05; S = lv === 0 ? 0.5 : 0.25; } else if (wet > 0.86 && w.biome[k] !== B.BEACH) { M += 0.9; G *= 0.35; L *= 0.4; }
      const tn = w.tunnel(i * CELL - HALF, j * CELL - HALF); if (tn > 2 && !under) { const f = 1 - smooth(2, 12, tn); G *= f; L *= f * 0.8; M = 0.12 + 0.2 * v * (1 - f); } else
      if (w.biome[k] !== B.PEAK) { const s = L + G + M + S || 1; L /= s; G /= s; M /= s; S /= s; }
      A[q] = L * 255; A[q + 1] = G * 255; A[q + 2] = M * 255; A[q + 3] = S * 255;
    }
    const mk = (d) => { const t = new THREE.DataTexture(d, N, N); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
    this.base = A.slice(); U.uMapA.value = mk(A); U.uMapB.value = mk(C);
  }
  /** Trodden earth around a settlement: blends the ground toward mud. */
  /** How grassy the ground is here, 0..1, after feet have worn it. */
  grassAt(x, z) { const u = clamp((x + HALF) / CELL, 0, N - 1.001), v = clamp((z + HALF) / CELL, 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, A = this.A, q = (j * N + i) * 4 + 1; return ((A[q] * (1 - a) + A[q + 4] * a) * (1 - b) + (A[q + N * 4] * (1 - a) + A[q + N * 4 + 4] * a) * b) / 255; }
  tread(list) {
    this.A.set(this.base); for (const p of list) this.w.eachCell(p.x, p.z, p.r + 3, (k, x, z) => { const f = smooth(p.r + 2.5, p.r * 0.35, Math.hypot(x - p.x, z - p.z)) * (p.k ?? 0.85), q = k * 4, A = this.A; if (f <= 0) return; for (let c = 0; c < 4; c++) A[q + c] = A[q + c] * (1 - f) + (c === 2 ? 255 * f * 0.8 : c === 3 ? 255 * f * 0.2 : 0); });
    U.uMapA.value.needsUpdate = true;
  }
  material(size) {
    const t = groundTex(size); this.tAlb = { value: t.albedo }; const m = (this.mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 })); this.burns = { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) };
    patch(m, {
      key: "terrain", uniforms: { tAlb: { value: t.albedo }, tNrm: { value: t.normal }, uBurn: this.burns },
      fragPars: `uniform highp sampler2DArray tAlb, tNrm; uniform vec4 uBurn[4]; vec3 gN; float gRough; float gPud;
        vec4 lay(vec2 p, float l){ return texture(tAlb, vec3(p, l)); } vec2 lan(vec2 p, float l){ return texture(tNrm, vec3(p, l)).xy * 2.0 - 1.0; }`,
      map: `{
        vec2 mu = mapUv(vWP.xz); vec4 A = texture2D(uMapA, mu), Bm = texture2D(uMapB, mu); vec3 n; n.xz = Bm.rg * 2.0 - 1.0; n.y = sqrt(max(0.02, 1.0 - dot(n.xz, n.xz)));
        vec4 mac = texture2D(uNoise, vWP.xz * 0.011), mid = texture2D(uNoise, vWP.xz * 0.083);
        float slope = 1.0 - n.y; float rk = smoothstep(0.17, 0.34, slope + (mid.r - 0.5) * 0.16) ; rk = max(rk, 1.0 - clamp(dot(A, vec4(1.0)) * 1.1, 0.0, 1.0));
        vec2 p = vWP.xz * 0.40, pr = vec2(p.x * 0.80 + p.y * 0.60, p.y * 0.80 - p.x * 0.60) * 0.41 + 0.37; float br = smoothstep(0.4, 0.6, texture2D(uNoise, vWP.xz * 0.037 + 0.2).r); // a second, turned copy hides the repeat
        vec4 a0 = mix(lay(p, 0.0), lay(pr, 0.0), br * 0.85), a1 = mix(lay(p * 0.93 + 0.3, 1.0), lay(pr, 1.0), br * 0.85), a2 = lay(p * 0.8 + 0.6, 2.0), a3 = mix(lay(p * 0.7, 3.0), lay(pr * 0.6, 3.0), br * 0.7);
        vec3 tw = pow(abs(n), vec3(5.0)); tw /= tw.x + tw.y + tw.z; vec4 r0 = lay(vWP.zy * vec2(0.13, 0.13), 4.0) * tw.x + lay(vWP.xy * 0.13, 4.0) * tw.z + lay(vWP.xz * 0.13, 4.0) * tw.y;
        { vec4 rb = lay(vWP.zy * 0.031, 4.0) * tw.x + lay(vWP.xy * 0.031, 4.0) * tw.z + lay(vWP.xz * 0.031, 4.0) * tw.y; float band = texture2D(uNoise, vec2(vWP.y * 0.021 + mid.r * 0.05, 0.3)).r, band2 = texture2D(uNoise, vec2(vWP.y * 0.09, 0.7 + mac.r * 0.1)).a; r0.rgb = mix(r0.rgb, rb.rgb, 0.45) * (0.5 + rb.a * 0.75); r0.rgb *= mix(vec3(0.72, 0.68, 0.66), vec3(1.22, 1.08, 0.9), smoothstep(0.35, 0.65, band)) * (0.78 + band2 * 0.45); float drip = texture2D(uNoise, vec2((vWP.x + vWP.z) * 0.045, vWP.y * 0.006)).r; r0.rgb *= mix(1.0, 0.62, smoothstep(0.55, 0.75, drip)); }
        // height-aware blending: grass grows out of the cracks, leaves lie on top
        vec4 w = A * (1.0 - rk); w *= vec4(0.35 + a0.a, 0.35 + a1.a, 0.35 + a2.a, 0.35 + a3.a); w += A * (1.0 - rk) * (vec4(mac.r, 1.0 - mac.r, mid.a, 0.5) - 0.5) * 0.5; w = max(w, 0.0); float wr = rk * (0.4 + r0.a);
        float mx = max(max(max(w.x, w.y), max(w.z, w.w)), wr); w = max(w - mx + 0.24, 0.0); wr = max(wr - mx + 0.24, 0.0); float s = w.x + w.y + w.z + w.w + wr; w /= s; wr /= s;
        vec3 c = a0.rgb * w.x + a1.rgb * w.y + a2.rgb * w.z + a3.rgb * w.w + r0.rgb * wr;
        float gt = w.y; c = mix(c, c * mix(vec3(0.86, 0.95, 0.8), vec3(1.28, 1.1, 0.86), mac.a), gt); c = mix(c, c * vec3(1.5, 1.14, 0.72), gt * uDry * 0.8);
        c *= 0.72 + mac.r * 0.36 + (mid.g - 0.5) * 0.25;
        { vec4 ms = lay(vWP.xz * 0.23, 5.0); float mk = clamp(smoothstep(0.52, 0.7, mid.a) * w.x * 0.75 + wr * smoothstep(0.42, 0.62, mac.a + (r0.a - 0.5) * 0.3) * smoothstep(0.35, 0.8, n.y) * 0.95, 0.0, 1.0) * smoothstep(0.15, 0.5, Bm.b + Bm.a); c = mix(c, ms.rgb * (0.7 + mid.g * 0.6), mk); }
        float d = distance(vWP, cameraPosition); float far = smoothstep(${"160.0, 700.0"}, d); // far forest floor reads as canopy
        c = mix(c, vec3(0.034, 0.046, 0.016) * (0.7 + mid.r * 0.9), far * smoothstep(0.25, 0.7, Bm.b));
        float wet = Bm.a; float char_ = 0.0; for (int i = 0; i < 4; i++) { vec4 b = uBurn[i]; if (b.z > 0.0) char_ = max(char_, smoothstep(b.z, b.z * 0.7, distance(vWP.xz, b.xy) + (mid.r - 0.5) * 22.0) * b.w); }
        c = mix(c, vec3(0.018, 0.016, 0.014) + c * 0.12, char_ * (0.6 + 0.4 * mid.g));
        gPud = smoothstep(0.47, 0.37, mid.r + (a2.a - 0.5) * 0.2) * smoothstep(0.045, 0.01, slope) * smoothstep(0.25, 0.9, uWet) * (1.0 - w.w) * (0.35 + 0.65 * (w.z + w.x));
        float damp_ = max(wet * 0.9, uWet * 0.8); c *= 1.0 - damp_ * 0.42; c = mix(c, c * vec3(0.55, 0.5, 0.42), gPud);
        vec2 dn = (lan(p, 0.0) * w.x + lan(p * 0.93 + 0.3, 1.0) * w.y + lan(p * 0.8 + 0.6, 2.0) * w.z + lan(p * 0.7, 3.0) * w.w) * (1.0 - smoothstep(30.0, 90.0, d));
        vec2 rn = tw.x > tw.z ? lan(vWP.zy * 0.13, 4.0) : lan(vWP.xy * 0.13, 4.0); vec3 rnn = tw.x > tw.z ? vec3(0.0, rn.y, rn.x) : vec3(rn.x, rn.y, 0.0);
        gN = normalize(n + (vec3(dn.x, 0.0, dn.y) * 0.95 + rnn * wr * 1.1) * (1.0 - gPud)); gRough = mix(mix(0.95, 0.42, damp_ * (0.5 + 0.5 * w.z)), 0.04, gPud);
        diffuseColor.rgb = c; }`,
      normalBegin: "vec3 normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz); vec3 nonPerturbedNormal = normal;",
      rough: "roughnessFactor = gRough;",
      late: `{ vec3 V = normalize(cameraPosition - vWP); float fr = 0.02 + 0.98 * pow(1.0 - max(dot(gN, V), 0.0), 5.0); vec3 rr = reflect(-V, gN); gl_FragColor.rgb += skyBase(rr) * (min(fr, 0.55) * gPud * 0.8 + min(fr, 0.2) * uWet * 0.12) * (1.0 - canopyAt(vWP) * 0.55) * (1.0 - uCave);
        #ifdef PUD
        #endif
      }`,
    });
  }
  build(node) {
    const { x, z, size } = node, st = size / SEG, S1 = SEG + 1, w = this.w; let g = this.pool.pop();
    if (!g) { g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((S1 * S1 + 4 * S1) * 3), 3)); const n = new Float32Array((S1 * S1 + 4 * S1) * 3); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute("normal", new THREE.BufferAttribute(n, 3)); g.setIndex(this.index); }
    const p = g.attributes.position.array; let k = 0, mn = 1e9, mx = -1e9;
    for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) { const X = x + i * st, Z = z + j * st, y = w.height(X, Z); p[k++] = X; p[k++] = y; p[k++] = Z; if (y < mn) mn = y; if (y > mx) mx = y; }
    const drop = 1 + st * 1.2, sk = (i, j) => { const q = (j * S1 + i) * 3; p[k++] = p[q]; p[k++] = p[q + 1] - drop; p[k++] = p[q + 2]; };
    for (let i = 0; i <= SEG; i++) sk(i, 0); for (let i = 0; i <= SEG; i++) sk(i, SEG); for (let j = 0; j <= SEG; j++) sk(0, j); for (let j = 0; j <= SEG; j++) sk(SEG, j);
    g.attributes.position.needsUpdate = true; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x + size / 2, (mn + mx) / 2, z + size / 2), Math.hypot(size * 0.71, (mx - mn) / 2 + drop));
    const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; this.group.add(m); node.mesh = m; return node;
  }
  update(cx, cz, all) {
    const want = new Set(), split = (x, z, lv) => { const size = 96 << lv, d = Math.max(Math.abs(cx - x - size / 2), Math.abs(cz - z - size / 2)) - size / 2; if (lv > 0 && d < size * 0.85) { const h = size / 2; split(x, z, lv - 1); split(x + h, z, lv - 1); split(x, z + h, lv - 1); split(x + h, z + h, lv - 1); } else want.add(`${lv}:${x}:${z}`); };
    const top = 96 << (LEVELS - 1); for (let j = 0; j < SIZE / top; j++) for (let i = 0; i < SIZE / top; i++) split(i * top - HALF, j * top - HALF, LEVELS - 1);
    let n = 0, missing = 0; for (const k of want) if (!this.nodes.has(k)) { if (all || n < 3) { const [lv, x, z] = k.split(":").map(Number); this.nodes.set(k, this.build({ x, z, size: 96 << lv })); n++; } else missing++; }
    if (!missing) for (const [k, nd] of this.nodes) if (!want.has(k)) { this.group.remove(nd.mesh); this.pool.push(nd.mesh.geometry); this.nodes.delete(k); } else nd.mesh.visible = true;
    else for (const [k, nd] of this.nodes) nd.mesh.visible = true, void k;
  }
}
