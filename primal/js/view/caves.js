/* PRIMAL · view/caves.js · rock vaults over the cave corridors, cut from the same field that stops you walking through them. */
import * as THREE from "three";
import { patch } from "./gfx.js";
import { prim, surface } from "./sdf.js";
import { Mesher } from "./mesh.js";

export function buildCaves(scene, world, terrainMat, tAlb) {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, side: THREE.DoubleSide }); void terrainMat;
  patch(mat, { key: "cave", noCanopy: true, uniforms: { tAlb }, vertPars: "attribute vec2 aC; varying vec2 vC; varying vec3 vNW;", vert: "vNW = normal; vC = aC;", fragPars: "uniform highp sampler2DArray tAlb; varying vec3 vNW; varying vec2 vC; float gH; vec4 rk(vec3 p, vec3 w){ return texture(tAlb, vec3(p.zy, 4.0)) * w.x + texture(tAlb, vec3(p.xz, 4.0)) * w.y + texture(tAlb, vec3(p.xy, 4.0)) * w.z; }",
    map: `{ vec3 n = normalize(vNW), w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; vec4 a = rk(vWP * 0.16, w), b = rk(vWP * 0.047, w); float m = texture2D(uNoise, vWP.xz * 0.03 + vWP.y * 0.02).r; vec3 c = mix(a.rgb, b.rgb, 0.4) * (0.55 + b.a * 0.7) * vC.x; c = mix(c, c * vec3(0.55, 0.8, 0.36) * 1.2, smoothstep(0.45, 0.8, n.y + (m - 0.5) * 0.7) * vC.y); c *= 1.0 - 0.3 * max(uWet, 0.3 * (1.0 - vC.y)); gH = a.a; diffuseColor.rgb = c; }`,
    normal: "{ vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float b = gH * 0.16, dx = dFdx(b), dy = dFdy(b); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1); vec3 g = sign(det) * (dx * r1 + dy * r2); normal = normalize(mix(normal, normalize(abs(det) * normal - clamp(g, -abs(det) * 1.3, abs(det) * 1.3)), smoothstep(45.0, 12.0, vViewPosition.z))); }" });
  const out = []; for (const c of world.caves) {
    const y0 = Math.min(...c.line.map((p) => p.y)), R = c.len / 2 + c.rock * 0.9, cell = 1.7, P = [prim("a", [c.x, y0 + 14, c.z], 1, null, null, { s: [R, 21, R] })];
    const s = surface(P, cell, { all: 1, pad: 2, min: [c.x - R, y0 - 7, c.z - R], max: [c.x + R, y0 + c.rock * 0.95, c.z + R], field: (d, x, y, z) => -world.rock(c, x, y, z) }); const col = []; for (let i = 0; i < s.p.length; i += 3) { const q = world.lineAt(c.line, s.p[i], s.p[i + 2]), inside = q.d < c.w * 1.25 && s.p[i + 1] < q.y + c.h * 1.25, deep = Math.min(q.s, c.len - q.s); col.push(inside ? Math.max(0.42, 1 - deep * 0.05) : 1, inside ? 0 : 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(s.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(s.n, 3)); g.setAttribute("aC", new THREE.Float32BufferAttribute(col, 2)); g.setIndex(s.idx); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; scene.add(m); out.push(m); }
  void Mesher; return { mat, meshes: out };
}
/** How deep inside a cave the camera is, 0..1. */
export function caveDepth(world, x, y, z) { for (const c of world.caves) { const q = world.lineAt(c.line, x, z); if (q.d < c.w * 1.2 && y < q.y + c.h * 1.3) { const e = Math.min(q.s, c.len - q.s); return Math.max(0, Math.min(1, (e - 1) / 14)); } } return 0; }
