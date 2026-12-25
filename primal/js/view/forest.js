/* PRIMAL · view/forest.js
   Draws the forest around the camera: full trees near, light ones further, camera-facing impostors to the horizon,
   plus undergrowth and gatherables. All instanced; dithered hand-over between levels so nothing pops. */
import * as THREE from "three";
import { TREES, NODES, T, CS, CN } from "../world/scatter.js";
import { B, DRY, HALF } from "../world/worldgen.js";
import { hash2, clamp, smooth } from "../core/util.js";
import { floraTex, LAYER } from "./textures.js";
import { floraMaterial, treeGeometry, plantGeometry, nodeGeometry, PLANTS } from "./flora.js";
import { patch, U } from "./gfx.js";

const EXT = { kapok: [30, 42], broad: [20, 28], under: [9.5, 13], palm: [12, 15], treefern: [7, 6], araucaria: [12.5, 32], cypress: [15, 20], umbrella: [14, 12.5], cycad: [4.6, 3.6], fruit: [9.5, 9], snag: [8, 14], banana: [6, 5.6] };
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const put = (arr, i, x, y, z, s, r) => { const c = Math.cos(r) * s, n = Math.sin(r) * s, o = i * 16; arr[o] = c; arr[o + 1] = 0; arr[o + 2] = -n; arr[o + 3] = 0; arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0; arr[o + 8] = n; arr[o + 9] = 0; arr[o + 10] = c; arr[o + 11] = 0; arr[o + 12] = x; arr[o + 13] = y; arr[o + 14] = z; arr[o + 15] = 1; };

export class Forest {
  constructor(gfx, world, scatter, step) {
    this.gfx = gfx; this.w = world; this.sc = scatter; this.scene = gfx.scene; this.near = { value: 40 }; this.mid = { value: 100 }; this.fadeR = { value: 40 }; this.far = 700;
    this.tex = floraTex(gfx.qid === "low" ? 512 : 1024); const band = (o) => o;
    const mk = (key, lo) => { const m = floraMaterial(this.tex, { key, amp: 0.3 }); const prev = m.onBeforeCompile; m.onBeforeCompile = (s) => { prev(s); s.uniforms.uNearD = this.near; s.uniforms.uMidD = this.mid; s.vertexShader = s.vertexShader.replace("varying vec3 vWP;", "varying vec3 vWP; varying float vID;").replace("vLayer = aL.x;", "vLayer = aL.x; vID = distance(instanceMatrix[3].xz, cameraPosition.xz);"); s.fragmentShader = s.fragmentShader.replace("varying vec3 vWP;", "varying vec3 vWP; varying float vID; uniform float uNearD, uMidD;").replace("vec4 diffuseColor = vec4( diffuse, opacity );", `vec4 diffuseColor = vec4( diffuse, opacity ); { float jb = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 5.0; float dd = vID + jb; if (${lo ? "dd < uNearD || dd > uMidD" : "dd > uNearD"}) discard; }`); }; return m; };
    this.matHi = mk("hi", 0); this.matLo = mk("lo", 1); this.matPlant = floraMaterial(this.tex, { key: "plant", amp: 0.22, push: true, fadeR: this.fadeR }); this.matNode = floraMaterial(this.tex, { key: "node", amp: 0.12, push: false, near: false, own: 2 }); void band;
    const inst = (g, m, cap, cast) => { const im = new THREE.InstancedMesh(g, m, cap); im.count = 0; im.frustumCulled = false; im.castShadow = cast; im.receiveShadow = true; im.customDepthMaterial = m.userData.depth; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(im); return im; };
    this.hi = TREES.map((t, i) => inst((this.geoHi ||= [])[i] = treeGeometry(t.id, false), this.matHi, 260, true)); step?.("Growing giants");
    this.lo = TREES.map((t) => inst(treeGeometry(t.id, true), this.matLo, 900, true));
    this.nodes = NODES.map((t) => inst(nodeGeometry(t.id), this.matNode, 260, true));
    this.pk = Object.keys(PLANTS); this.plants = this.pk.map((k) => inst(plantGeometry(k), this.matPlant, k === "grass" || k === "tall" ? 9000 : 4200, false));
    this.tiles = new Map(); this.bbCells = new Map(); this.hidden = []; // hidden: cleared circles from buildings
    this.impostors();
  }
  /** Photograph each tree once; those pictures are the distant forest. */
  impostors() {
    const n = 4, rows = 3, s = 512, rt = new THREE.WebGLRenderTarget(n * s, rows * s, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType, depthBuffer: true }); rt.texture.anisotropy = 2;
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { tFlora: { value: this.tex } }, vertexShader: "in vec2 aL; in vec3 color; out vec2 u2; out vec3 c; out float l; void main(){ u2 = uv; c = color; l = aL.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }", fragmentShader: "precision highp float; precision highp sampler2DArray; uniform sampler2DArray tFlora; in vec2 u2; in vec3 c; in float l; out vec4 o; void main(){ vec4 t = texture(tFlora, vec3(u2, floor(l+0.5))); if (l > 1.5 && l < 12.5 && t.a < 0.4) discard; o = vec4(sqrt(t.rgb * c), 1.0); }" });
    const r = this.gfx.r, sc = new THREE.Scene(), mesh = new THREE.Mesh(this.geoHi[0], m); mesh.frustumCulled = false; sc.add(mesh); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    const old = r.getClearColor(new THREE.Color()), oa = r.getClearAlpha(); r.setRenderTarget(rt); r.setClearColor(new THREE.Color(0.2, 0.28, 0.12), 0); r.clear(true, true, false); rt.scissorTest = true;
    TREES.forEach((t, i) => { const [w, h] = EXT[t.id]; mesh.geometry = this.geoHi[i]; cam.left = -w / 2; cam.right = w / 2; cam.bottom = -0.3; cam.top = h; cam.position.set(0, 0, 90); cam.updateProjectionMatrix(); rt.viewport.set((i % n) * s, Math.floor(i / n) * s, s, s); rt.scissor.copy(rt.viewport); r.setRenderTarget(rt); r.render(sc, cam); });
    rt.scissorTest = false; r.setRenderTarget(null); r.setClearColor(old, oa); this.rtImp = rt; r.shadowMap.needsUpdate = true;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.bbMax = 60000; this.bbA = new THREE.InstancedBufferAttribute(new Float32Array(this.bbMax * 4), 4); this.bbB = new THREE.InstancedBufferAttribute(new Float32Array(this.bbMax * 2), 2); this.bbA.setUsage(THREE.DynamicDrawUsage); this.bbB.setUsage(THREE.DynamicDrawUsage); g.setAttribute("iA", this.bbA); g.setAttribute("iB", this.bbB); g.instanceCount = 0; this.bbG = g;
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    patch(mat, { key: "impostor", noCanopy: true, uniforms: { tImp: { value: rt.texture }, uMidD: this.mid, uExt: { value: TREES.map((t) => new THREE.Vector2(...EXT[t.id])) } },
      vertPars: "attribute vec4 iA; attribute vec2 iB; uniform float uMidD; uniform vec2 uExt[12]; varying vec3 vI; varying vec2 vQ; varying vec2 vT; varying float vH;",
      vert: `{ int t = int(iB.x + 0.5); vec2 e = uExt[t] * iA.w; vec3 to = cameraPosition - iA.xyz; float dd = length(to.xz); vec2 f = to.xz / max(dd, 0.01); vec3 rt = vec3(f.y, 0.0, -f.x); float fl = iB.y > 3.14 ? -1.0 : 1.0;
        transformed = iA.xyz + rt * position.x * e.x + vec3(0.0, position.y * (e.y + 0.3 * iA.w) - 0.3 * iA.w, 0.0); float sw = sin(uTime * 1.1 + iA.x * 0.2 + iA.z * 0.17) * uWind.z * 0.012 * e.y * position.y; transformed.xz += uWind.xy * sw;
        if (dd < uMidD - 6.0) transformed = vec3(0.0, -9999.0, 0.0); vI = vec3(rt.xz * fl, dd); vQ = vec2(position.x * fl + 0.5, position.y); vT = vec2(mod(float(t), 4.0), floor(float(t) / 4.0)); vH = iB.y; }`,
      fragPars: "uniform sampler2D tImp; uniform float uMidD; varying vec3 vI; varying vec2 vQ; varying vec2 vT; varying float vH;",
      map: `{ float jb = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 5.0; if (vI.z + jb < uMidD) discard; vec2 q = clamp(vQ, 0.01, 0.99); vec4 t = texture2D(tImp, (q + vT) / vec2(4.0, 3.0)); if (t.a < 0.36) discard; diffuseColor.rgb = t.rgb * t.rgb / max(t.a * t.a, 0.2) * mix(vec3(0.86, 0.95, 0.9), vec3(1.16, 1.06, 0.86), fract(vH * 7.31)); diffuseColor.rgb *= 0.5 + 0.6 * smoothstep(0.1, 0.85, vQ.y); }`,
      normalBegin: `vec2 qn = vec2(vQ.x * 2.0 - 1.0, (vQ.y - 0.55) * 1.7); vec3 wn = normalize(vec3(vI.x * qn.x, qn.y * 0.8 + 0.35, vI.y * qn.x) + vec3(vI.y, 0.0, -vI.x) * -0.0 + normalize(vec3(cameraPosition.x - vWP.x, 0.0, cameraPosition.z - vWP.z)) * sqrt(max(0.05, 1.0 - qn.x * qn.x)) * 0.7); vec3 normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); vec3 nonPerturbedNormal = normal;`,
      lights: "reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(0.9, 1.0, 0.4) * 0.12 * (1.0 + 2.0 * pow(max(dot(-geometryViewDir, normalize((viewMatrix * vec4(uSunDir,0.0)).xyz)), 0.0), 3.0));" });
    this.bb = new THREE.Mesh(g, mat); this.bb.frustumCulled = false; this.scene.add(this.bb);
  }
  quality(q) { this.near.value = q.near; this.mid.value = q.mid; this.far = q.far; this.fadeR.value = q.plantR; this.dens = q.plants; this.tiles.clear(); this.last = null; this.lastBB = null; this.lastT = null; }
  update(x, z) {
    const sc = this.sc; if (sc.version !== this.ver) { for (const c of sc.dirty) this.bbCells.delete(c); sc.dirty.clear(); this.ver = sc.version; this.last = this.lastBB = null; this.lastT = null; this.tiles.clear(); }
    if (!this.last || (x - this.last[0]) ** 2 + (z - this.last[1]) ** 2 > 36) { this.last = [x, z]; this.trees(x, z); }
    if (!this.lastBB || (x - this.lastBB[0]) ** 2 + (z - this.lastBB[1]) ** 2 > 900) { this.lastBB = [x, z]; this.boards(x, z); }
    const tx = Math.floor(x / 12), tz = Math.floor(z / 12); if (!this.lastT || this.lastT[0] !== tx || this.lastT[1] !== tz) { this.lastT = [tx, tz]; this.under(x, z, tx, tz); }
  }
  trees(x, z) {
    const nh = TREES.map(() => 0), nl = TREES.map(() => 0), a = this.near.value + 12, b = this.near.value - 12, c = this.mid.value + 14, A = a * a, Bq = b * b, C = c * c;
    this.sc.each(x, z, c, "live", (t, d) => { if (d < A && nh[t.t] < 260) put(this.hi[t.t].instanceMatrix.array, nh[t.t]++, t.x, t.y, t.z, t.s, t.r); if (d > Bq && d < C && nl[t.t] < 900) put(this.lo[t.t].instanceMatrix.array, nl[t.t]++, t.x, t.y, t.z, t.s, t.r); });
    const nn = NODES.map(() => 0); this.sc.each(x, z, 75, "pick", (t) => { if (nn[t.t] < 260) put(this.nodes[t.t].instanceMatrix.array, nn[t.t]++, t.x, t.y, t.z, t.s, t.r); });
    const fin = (im, n) => { im.count = n; im.visible = n > 0; im.instanceMatrix.clearUpdateRanges(); if (n) { im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true; } };
    this.hi.forEach((im, i) => fin(im, nh[i])); this.lo.forEach((im, i) => fin(im, nl[i])); this.nodes.forEach((im, i) => fin(im, nn[i]));
  }
  boards(x, z) {
    let n = 0; const A = this.bbA.array, Bq = this.bbB.array; const inner = this.mid.value - 60;
    for (const c of this.sc.around(x, z, this.far)) {
      const cx = (c % CN + 0.5) * CS - HALF - x, cz = (Math.floor(c / CN) + 0.5) * CS - HALF - z, d = Math.hypot(cx, cz); if (d > this.far || d < inner) continue;
      let e = this.bbCells.get(c); if (!e) { const L = this.sc.cell(c).live, a = new Float32Array(L.length * 4), b = new Float32Array(L.length * 2); L.forEach((t, i) => { a[i * 4] = t.x; a[i * 4 + 1] = t.y; a[i * 4 + 2] = t.z; a[i * 4 + 3] = t.s; b[i * 2] = t.t; b[i * 2 + 1] = t.r; }); e = { a, b, n: L.length }; this.bbCells.set(c, e); }
      if (n + e.n > this.bbMax) break; A.set(e.a, n * 4); Bq.set(e.b, n * 2); n += e.n;
    }
    if (this.bbCells.size > 2600) this.bbCells.clear();
    this.bbG.instanceCount = n; this.bb.visible = n > 0; for (const q of [this.bbA, this.bbB]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * q.itemSize); q.needsUpdate = true; }
  }
  /** Undergrowth is grown per 12 m tile and kept while nearby. */
  tile(tx, tz) {
    const key = tx * 4096 + tz; let e = this.tiles.get(key); if (e) return e; e = this.pk.map(() => []); const w = this.w, D = this.dens, P = Object.fromEntries(this.pk.map((k, i) => [k, i]));
    const add = (k, x, z, s, r) => { const y = w.height(x, z); e[P[k]].push(x, y - 0.03 - w.slope(x, z) * 0.12 * s, z, s, r); };
    const n = Math.round(12 / 1.15 * Math.sqrt(D)), st = 12 / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const ix = tx * 64 + i, iz = tz * 64 + j, h1 = hash2(ix, iz, 1), h2 = hash2(ix, iz, 2), h3 = hash2(ix, iz, 3), h4 = hash2(ix, iz, 4), x = tx * 12 + (i + h1) * st, z = tz * 12 + (j + h2) * st;
      const b = w.biomeAt(x, z), sl = w.slope(x, z); if (sl > 0.95 || b === B.OCEAN || b === B.PEAK && h3 > 0.12) continue; const lv = w.waterLevel(x, z), dep = lv > DRY ? lv - w.height(x, z) : -9;
      if (w.caveAt(x, z, 2.5) > 0 || w.tunnel(x, z) > 3 || this.inside(x, z) || (this.open && (x - this.open.x) ** 2 + (z - this.open.z) ** 2 < 34)) continue; const patchy = w.noise.n2(x / 9, z / 9), p2 = w.noise.n2(x / 17 + 50, z / 17), s = 0.7 + h4 * 0.65, r = h1 * 97;
      if (dep > -0.1) { if (dep < 0.6 && lv > 0 && patchy > 0.05 && h3 < 0.5) add("reeds", x, z, s, r); else if (dep < 0.5 && b === B.SWAMP && h3 < 0.25) add("reeds", x, z, s * 0.9, r); continue; }
      switch (b) {
        case B.FOREST: case B.DEEP: case B.VALLEY: { const dn = b === B.DEEP ? 0.62 : 0.46; if (h3 < dn * (0.55 + patchy)) add(p2 > 0.3 ? "broadleaf" : p2 < -0.35 ? "fan" : h4 > 0.82 ? "shrub" : "fern", x, z, s * (b === B.DEEP ? 1.35 : 1.12), r); else if (h3 < 0.8) add(patchy > 0.1 && b !== B.DEEP ? "grass" : h3 < 0.62 ? "moss" : "grass", x, z, s * 0.8, r); else if (h3 > 0.93 && patchy > 0.35) add("flowers", x, z, s * 0.65, r); break; }
        case B.GRASS: if (h3 < 0.92) add(p2 > -0.25 ? "tall" : "grass", x, z, s * (p2 > -0.25 ? 0.85 : 1), r); if (h3 > 0.86 && w.noise.n2(x / 13 + 80, z / 13) > 0.42) add("flowers", x, z, s * 0.6, r); break;
        case B.CLEARING: if (h3 < 0.8) add("grass", x, z, s, r); else if (h3 > 0.8 && w.noise.n2(x / 11 + 80, z / 11) > 0.4) add("flowers", x, z, s * 0.65, r); else if (h3 > 0.89) add("shrub", x, z, s, r); break;
        case B.BANK: if (h3 < 0.5) add("grass", x, z, s, r); else if (h3 < 0.62) add(patchy > 0 ? "fern" : "broadleaf", x, z, s * 1.2, r); else if (h3 < 0.67 && dep > -1) add("reeds", x, z, s, r); else if (h3 > 0.97) add("flowers", x, z, s, r); break;
        case B.SWAMP: if (h3 < 0.26) add("fern", x, z, s, r); else if (h3 < 0.42) add("reeds", x, z, s * 0.9, r); else if (h3 < 0.7) add("grass", x, z, s * 0.85, r); break;
        case B.HIGHLAND: if (h3 < 0.55) add("grass", x, z, s * 0.85, r); else if (h3 < 0.64) add("fern", x, z, s, r); else if (h3 > 0.965) add("flowers", x, z, s * 0.7, r); break;
        case B.BEACH: if (h3 < 0.06 && w.height(x, z) > 1.8) add("tall", x, z, s * 0.6, r); break;
        case B.PEAK: add("grass", x, z, s * 0.6, r); break;
      }
    }
    // a second, finer layer of grass where it is open, so the ground is never bare close up
    this.tiles.set(key, e); if (this.tiles.size > 500) { const it = this.tiles.keys(); for (let i = 0; i < 160; i++) this.tiles.delete(it.next().value); } return e;
  }
  inside(x, z) { for (const h of this.hidden) if ((x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r) return true; for (const b of this.sc.burns) if ((x - b.x) ** 2 + (z - b.z) ** 2 < b.r * b.r * 0.8) return hash2(x * 9, z * 9) > 0.08; return false; }
  under(x, z, tx, tz) {
    const R = this.fadeR.value, k = Math.ceil(R / 12), n = this.pk.map(() => 0);
    for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const cx = (tx + i + 0.5) * 12 - x, cz = (tz + j + 0.5) * 12 - z; if (Math.hypot(cx, cz) > R + 9) continue; const e = this.tile(tx + i, tz + j); e.forEach((l, q) => { const im = this.plants[q], cap = im.instanceMatrix.count, a = im.instanceMatrix.array; for (let o = 0; o < l.length && n[q] < cap; o += 5) put(a, n[q]++, l[o], l[o + 1], l[o + 2], l[o + 3], l[o + 4]); }); }
    this.plants.forEach((im, i) => { im.count = n[i]; im.visible = n[i] > 0; im.instanceMatrix.clearUpdateRanges(); if (n[i]) { im.instanceMatrix.addUpdateRange(0, n[i] * 16); im.instanceMatrix.needsUpdate = true; } });
  }
  /** A felled tree tips over, then fades: returned to the caller to animate. */
  falling(t, dir) { const m = new THREE.Mesh(this.geoHi[t.t], this.matNode); m.position.set(t.x, t.y, t.z); m.rotation.set(0, t.r, 0); m.scale.setScalar(t.s); m.castShadow = true; m.customDepthMaterial = this.matNode.userData.depth; const p = new THREE.Group(); p.position.copy(m.position); m.position.set(0, 0, 0); p.add(m); this.scene.add(p); return { obj: p, dir, t: 0 }; }
}
void clamp; void smooth; void T; void LAYER; void Q; void V; void S3; void UP; void M4; void U;
