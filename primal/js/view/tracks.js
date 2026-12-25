/* PRIMAL · view/tracks.js — footprints pressed into the ground, one drawn shape for each kind of foot. */
import * as THREE from "three";
import { FOOT } from "../sim/tracks.js";
import { dist2 } from "../core/util.js";
const N = 300, UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), QY = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4();
/** Five feet side by side: black is depth, a pale rim is pushed-up earth. The toes point up. */
function atlas() {
  const T = 128, c = document.createElement("canvas"); c.width = T * 5; c.height = T; const e2 = document.createElement("canvas"); e2.width = e2.height = T; const g0 = c.getContext("2d"), g = e2.getContext("2d", { willReadFrequently: true });
  const blur = (A, R) => { const B = new Float32Array(T * T); for (let k = 0; k < 2; k++) for (const [d, l] of [[1, T], [T, 1]]) { for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { let v = 0; for (let q = -R; q <= R; q++) { const p = i + q; if (p >= 0 && p < T) v += A[j * l + p * d]; } B[j * l + i * d] = v / (2 * R + 1); } A.set(B); } return A; };
  const shape = (i, f) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, T, T); g.translate(64, 64); g.fillStyle = g.strokeStyle = "#000"; g.lineCap = "round"; f(); const d = g.getImageData(0, 0, T, T), A = new Float32Array(T * T); for (let k = 0; k < T * T; k++) A[k] = d.data[k * 4 + 3] / 255; const rim = blur(A.slice(), 6), pit = blur(A, 2); for (let k = 0; k < T * T; k++) { const p = pit[k], r = Math.min(1, rim[k] * 2.2) * (1 - p) * 0.45, a = Math.min(1, p * 0.95 + r); d.data[k * 4] = (8 * p + 135 * r) / (a || 1); d.data[k * 4 + 1] = (6 * p + 112 * r) / (a || 1); d.data[k * 4 + 2] = (4 * p + 82 * r) / (a || 1); d.data[k * 4 + 3] = a * 255; } g0.putImageData(d, i * T, 0); };
  const e = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }, l = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  shape(0, () => { e(0, 20, 13, 15); l(15, 0, 14, 0, -26); l(12, -4, 18, -22, -12); l(12, 4, 18, 22, -12); l(5, 0, -26, 0, -44); l(5, -22, -12, -31, -27); l(5, 22, -12, 31, -27); }); shape(1, () => { e(0, 4, 36, 38); for (let i = -2; i <= 2; i++) e(i * 14, -36 + Math.abs(i) * 6, 7, 6); }); shape(2, () => { e(-9, -4, 8, 27, 0.16); e(9, -4, 8, 27, -0.16); e(-10, 32, 4, 5); e(10, 32, 4, 5); });
  shape(3, () => { e(0, 16, 21, 16); e(-23, -7, 8, 11, -0.3); e(-9, -20, 8, 12); e(9, -20, 8, 12); e(23, -7, 8, 11, 0.3); for (const [x, y] of [[-28, -24], [-10, -38], [10, -38], [28, -24]]) e(x, y, 2.5, 5); }); shape(4, () => { e(1, 28, 11, 15); e(5, 4, 9, 20); e(0, -18, 15, 14); e(-9, -38, 6, 7); e(3, -38, 4, 5); e(10, -34, 3.5, 4.5); e(16, -29, 3, 4); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export class TrackView {
  constructor(scene) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.rotateY(Math.PI); this.a = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aT", this.a);
    const m = new THREE.MeshLambertMaterial({ map: atlas(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -400 }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aT; varying float vK;").replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = vec2((uv.x + aT.x) / 5.0, uv.y); vK = aT.y;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vK;").replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.a *= vK;"); };
    this.m = new THREE.InstancedMesh(g, m, N); this.m.count = 0; this.m.frustumCulled = false; this.m.receiveShadow = true; this.m.renderOrder = 1; scene.add(this.m); this.me = []; this.t = 0;
  }
  /** Bare human feet are only drawn, never read. */
  human(x, z, yaw, day) { this.me.push({ x, z, yaw, sp: "man", z0: 0.15, day, k: 0.8 }); if (this.me.length > 60) this.me.shift(); this.t = Math.min(this.t, 0.1); }
  clear() { this.me = []; this.t = 0; }
  update(dt, s, cx, cz) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.3; const w = s.world, L = []; for (const q of s.tracks.list) { const d = dist2(q.x, q.z, cx, cz); if (d < 3600) L.push(q); } for (const q of this.me) if (dist2(q.x, q.z, cx, cz) < 900) L.push(q); let n = 0;
    for (let i = L.length - 1; i >= 0 && n < N; i--) { const q = L[i], k = s.tracks.life(q); if (k < 0.05) continue; const nr = w.normal?.(q.x, q.z), z = q.z0 * 2.1; Q.setFromUnitVectors(UP, nr ? V.set(nr.x ?? nr[0], nr.y ?? nr[1], nr.z ?? nr[2]).normalize() : UP).multiply(QY.setFromAxisAngle(UP, q.yaw)); M.compose(V.set(q.x, w.height(q.x, q.z) + 0.05, q.z), Q, S.set(z, 1, z)); this.m.setMatrixAt(n, M); this.a.setXY(n, FOOT[q.sp] ?? 4, k * 0.85); n++; }
    this.m.count = n; this.m.instanceMatrix.needsUpdate = true; this.a.needsUpdate = true;
  }
}
