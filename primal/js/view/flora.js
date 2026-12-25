/* PRIMAL · view/flora.js · plant models: a dozen trees at two levels of detail, undergrowth and gatherables. */
import * as THREE from "three";
import { Mesher } from "./mesh.js";
import { LAYER as Y } from "./textures.js";
import { RNG, TAU, clamp, lerp } from "../core/util.js";
import { patch, U } from "./gfx.js";

/* One material for everything that grows. Leaves glow when lit from behind, sway in the wind, bend away from bodies. */
export const SWAY = /* glsl */`
  vec4 orgW = vec4(0.0,0.0,0.0,1.0);
  #ifdef USE_INSTANCING
    orgW = instanceMatrix * orgW; float iS = length(instanceMatrix[1].xyz);
  #else
    float iS = 1.0;
  #endif
  { float w = aL.y; if (w > 0.0) {
    float ph = orgW.x * 0.21 + orgW.z * 0.17, g = texture2D(uNoise, orgW.xz * 0.004 - uTime * uWind.xy * 0.035).r;
    float gust = uWind.z * (0.35 + 1.5 * g * g);
    vec2 sw = uWind.xy * gust * (0.5 + 0.5 * sin(uTime * 1.3 + ph)) * w * SWAYAMP;
    float fl = sin(uTime * 5.2 + position.x * 3.1 + position.z * 2.7 + position.y * 2.0 + ph) * gust * 0.055 * w;
    vec3 off = vec3(sw.x + fl, -abs(fl) * 0.5, sw.y + fl * 0.6);
    PUSH
    #ifdef USE_INSTANCING
      transformed += (transpose(mat3(instanceMatrix)) * off) / (iS * iS);
    #else
      transformed += off;
    #endif
  } }`;
const PUSH = /* glsl */`
    { vec3 wpp = (instanceMatrix * vec4(position, 1.0)).xyz;
      for (int i = 0; i < 5; i++) { vec4 f = i == 0 ? uFocus : uFocus2[i > 0 ? i - 1 : 0]; vec2 d = wpp.xz - f.xz; float r = f.w * 1.5 + 0.5, l = length(d); if (l < r && abs(wpp.y - f.y) < r * 2.5 + 1.0) { float k = (1.0 - l / r); k *= k; off.xz += d / max(l, 0.05) * k * r * 0.75 * w; off.y -= k * r * 0.55 * w; } }
      float fade = smoothstep(FADER, FADER * 0.72, distance(orgW.xyz, cameraPosition)); off -= (1.0 - fade) * (wpp - orgW.xyz); }`;

export function floraMaterial(tex, o = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42 }); m.alphaToCoverage = !!o.a2c;
  const sway = SWAY.replace("SWAYAMP", (o.amp ?? 0.35).toFixed(2)).replace("PUSH", o.push ? PUSH.replaceAll("FADER", "uFadeR") : "");
  const uni = { tFlora: { value: tex }, uFadeR: o.fadeR || { value: 50 } };
  // leaves fade by thinning out leaf by leaf, not by a dot screen
  const near = o.near === false ? "" : `float cd = distance(vWP, cameraPosition), jj = clamp((texture2D(uNoise, vUv2 * 0.83 + vLayer * 0.37).g - 0.5) * 1.7 + 0.5, 0.0, 1.0); if (cd < uNearCut && jj > cd / uNearCut) discard;
        { vec3 sf = uFocus.xyz + vec3(0.0, 0.9 + uFocus.w * 1.7, 0.0) - cameraPosition; float sl = dot(sf, sf), st = dot(vWP - cameraPosition, sf) / sl; if (st > 0.0 && st < 0.97) { float sr = (0.4 + uFocus.w * 1.4) * (0.35 + 0.65 * st), sd = distance(vWP, cameraPosition + sf * st) / sr; if (jj > smoothstep(0.5, 1.2, sd) + 0.02 && vWP.y > uFocus.y + 0.45 + uFocus.w * 0.5) discard; } }`;
  const MAP = `gLeaf = vLayer > 1.5 && vLayer < 12.5; { vec2 lu = gLeaf ? clamp(vUv2, 0.003, 0.997) : vUv2; vec4 tx = texture(tFlora, vec3(lu, floor(vLayer + 0.5))); vec2 du = fwidth(vUv2) * float(textureSize(tFlora, 0).x); tx.a *= 1.0 + max(0.0, log2(max(du.x, du.y))) * 0.2; if (!gLeaf) tx.a = 1.0;
        ${o.own ? `if (!gLeaf${o.own === 1 ? " || abs(vLayer - 7.0) < 0.5 || abs(vLayer - 11.0) < 0.5" : ""}) { vec4 av = textureLod(tFlora, vec3(0.5, 0.5, floor(vLayer + 0.5)), 12.0); float g = dot(tx.rgb, vec3(0.34)) / max(dot(av.rgb, vec3(0.34)), 0.004); tx.rgb = vec3(clamp(mix(1.0, g, 0.8), 0.2, 2.1)); }` : ""}
        gH = gLeaf ? 0.0 : sqrt(dot(tx.rgb, vec3(0.34))); diffuseColor = vec4(diffuseColor.rgb * tx.rgb, tx.a);
        ${near} if (abs(vLayer - 7.0) < 0.5) { float fr = (texture2D(uNoise, vUv2 * vec2(2.6, 0.3) + vWP.xz * 0.05).r - 0.5); if (abs(vUv2.x - 0.5) > 0.2 + vUv2.y * 0.75 + fr * 0.7) discard; vec4 mac = texture2D(uNoise, vWP.xz * 0.011); vec3 gc = vec3(0.105, 0.115, 0.036) * mix(vec3(0.86, 0.95, 0.8), vec3(1.28, 1.1, 0.86), mac.a) * mix(vec3(1.0), vec3(1.5, 1.14, 0.72), uDry * 0.8); float lm = dot(tx.rgb, vec3(0.34)); diffuseColor.rgb = mix(diffuseColor.rgb, gc * clamp(lm / 0.075, 0.45, 2.1), uPlantL) * mix(0.8, 1.0, smoothstep(0.0, 0.3, vUv2.y)); } }`;
  patch(m, {
    key: "flora" + (o.key || "") + (o.a2c ? "c" : ""), uniforms: { ...uni, uNearCut: NEARCUT, uPlantL: { value: o.push ? 0.8 : 0.55 } },
    vertPars: "attribute vec2 aL; varying float vLayer; varying vec2 vUv2; uniform float uFadeR;",
    vert: `vLayer = aL.x; vUv2 = uv;\n${sway}`,
    fragPars: "uniform highp sampler2DArray tFlora; varying float vLayer; varying vec2 vUv2; uniform float uNearCut, uPlantL; bool gLeaf; float gH;",
    map: MAP, normalBegin: `vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;
      if (!gLeaf && vViewPosition.z < 34.0) { vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float b = gH * 0.085, dx = dFdx(b), dy = dFdy(b); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1); vec3 g = sign(det) * (dx * r1 + dy * r2); normal = normalize(mix(normal, normalize(abs(det) * normal - clamp(g, -abs(det) * 1.6, abs(det) * 1.6)), smoothstep(34.0, 10.0, vViewPosition.z))); }`,
    lights: `if (gLeaf) { vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); float b = pow(max(dot(-geometryViewDir, L), 0.0), 3.0); reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.0, 0.95, 0.42) * (0.12 + b * 0.5); }
      reflectedLight.directDiffuse *= 1.0 - uWet * 0.12; float sp = pow(max(dot(normalize(reflect(-geometryViewDir, normal)), normalize((viewMatrix * vec4(uSunDir,0.0)).xyz)), 0.0), 18.0); reflectedLight.directDiffuse += directLight.color * sp * (gLeaf ? 0.02 + uWet * 0.12 : uWet * 0.05);`,
  });
  // matching shadow material
  const d = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uni); s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute vec2 aL; varying float vLayer; varying vec2 vUv2; uniform float uFadeR, uTime; uniform vec3 uWind; uniform sampler2D uNoise; uniform vec4 uFocus, uFocus2[4];`).replace("#include <begin_vertex>", `#include <begin_vertex>\nvLayer = aL.x; vUv2 = uv;\n${SWAY.replace("SWAYAMP", (o.amp ?? 0.35).toFixed(2)).replace("PUSH", "")}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform highp sampler2DArray tFlora; varying float vLayer; varying vec2 vUv2;`).replace("#include <map_fragment>", "if (vLayer > 1.5 && vLayer < 12.5 && texture(tFlora, vec3(clamp(vUv2, 0.003, 0.997), floor(vLayer + 0.5))).a < 0.42) discard;");
  };
  d.customProgramCacheKey = () => "floradepth" + (o.key || ""); m.userData.depth = d;
  return m;
}
export const NEARCUT = { value: 2.2 };

/* ---------- trees ---------- */
const G = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
function trunk(m, h, r0, r1, o = {}) {
  const n = o.seg || 7, pts = [], lx = o.lean || 0, rr = o.rng; for (let i = 0; i <= n; i++) { const t = i / n, q = t * t; pts.push([lx * h * q + (i && rr ? rr.range(-1, 1) * r0 * 0.35 * (i / n) : 0), t * h, (o.leanZ || 0) * h * q + (i && rr ? rr.range(-1, 1) * r0 * 0.35 * (i / n) : 0), lerp(r0, r1, Math.pow(t, o.pow || 0.8))]); }
  m.layer = o.layer ?? Y.BARK; m.col = o.col || [1, 1, 1]; m.tube(pts, o.sides || 9, { us: o.us || 2, vs: o.vs || 0.3, prof: o.prof, shade: (t) => lerp(o.k0 ?? 0.6, 1, clamp(t * 3)) * (o.dark && t > 0.7 ? 0.8 : 1), sway: (t) => t * t * 0.5, wob: 0.05 }); return pts;
}
const at = (pts, t) => { const f = clamp(t) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), q = f - i; return [0, 1, 2, 3].map((k) => lerp(pts[i][k], pts[i + 1][k], q)); };
/** A clump of leafy cards around a point, shaded as part of a rounded crown. */
function clump(m, x, y, z, s, center, r, o = {}) {
  const R = center[3] || 6; let n = o.n || 3; if (o.fine) { n = Math.round(n * 2.6); s *= 0.6; } m.layer = o.layer ?? Y.SPRAY; const d = Math.hypot(x - center[0], y - center[1], z - center[2]) / R, k = clamp(0.5 + d * 0.42 + (y - center[1]) / R * 0.26, 0.34, 1.18) * r.range(0.86, 1.12); m.col = (o.cols ? r.pick(o.cols) : [1, 1, 1]).slice();
  for (let i = 0; i < n; i++) { const ya = r.next() * TAU, pi = r.range(-0.35, 0.75), l = s * r.range(0.8, 1.25); if (o.fine) { x += r.range(-0.5, 0.5) * s; y += r.range(-0.36, 0.4) * s; z += r.range(-0.5, 0.5) * s; } const dx = Math.cos(pi) * Math.sin(ya), dy = Math.sin(pi), dz = Math.cos(pi) * Math.cos(ya); m.card(x - dx * l * 0.5, y - dy * l * 0.5, z - dz * l * 0.5, ya, pi, l, l, { center, k, seg: o.seg || 1, droop: 0.35, twist: r.range(-0.6, 0.6), sway0: 0.9, sway1: 1.1 }); }
}
function branch(m, a, dir, len, r0, r, o = {}) { const n = 4, pts = [[...a.slice(0, 3), r0]]; let p = a.slice(0, 3), d = dir.slice(); for (let i = 1; i <= n; i++) { d = [d[0] + r.range(-0.12, 0.12), d[1] + (o.rise ?? 0.08), d[2] + r.range(-0.12, 0.12)]; const l = Math.hypot(...d); d = d.map((v) => v / l); p = p.map((v, k) => v + (d[k] * len) / n); pts.push([...p, r0 * (1 - (i / n) * 0.72)]); } m.layer = o.layer ?? Y.BARK; m.col = o.col || [0.86, 0.84, 0.8]; m.tube(pts, o.sides || 5, { us: 1, vs: 0.3, shade: () => 0.72, sway: (t) => 0.3 + t * 0.6 }); return pts; }

const LEAFY = [G("#ffffff"), G("#e6f4c8"), G("#cfe8b4"), G("#f4f0c0")];
const BUILD = {
  kapok(m, r, lo) {
    const H = 30, n = 6, sp = trunk(m, H, lo ? 1.9 : 2.0, 0.62, { seg: lo ? 5 : 12, sides: lo ? 7 : 24, us: 4, vs: 0.16, pow: 0.42, rng: null, k0: 0.45, lean: 0.03, prof: lo ? null : (a, t) => { const f = Math.pow(Math.max(0, 1 - t * 5.2), 2.1); return 1 + f * 1.75 * Math.pow(Math.max(0, Math.cos(a * n / 2)) , 2) * 1 - f * 0.12; } });
    const top = at(sp, 1), C = [top[0], H + 1.5, top[2], 12]; const nb = lo ? 6 : 10;
    for (let i = 0; i < nb; i++) { const a = (i / nb) * TAU + r.range(-0.25, 0.25), s = at(sp, r.range(0.78, 0.99)), L = r.range(7, 11.5), b = branch(m, s, [Math.sin(a), r.range(0.15, 0.7), Math.cos(a)], L, 0.42, r, { sides: lo ? 3 : 6 }); const k = lo ? 3 : 7; for (let j = 0; j < k; j++) { const p = at(b, 0.42 + (j / k) * 0.6), q = lo ? 7.8 : 4.6; clump(m, p[0] + r.range(-1.6, 1.6), p[1] + r.range(0, 1.8), p[2] + r.range(-1.6, 1.6), q, C, r, { n: 2, fine: !lo, cols: LEAFY }); } }
    for (let i = 0; i < (lo ? 5 : 16); i++) { const a = r.next() * TAU, R = Math.sqrt(r.next()) * 7; clump(m, C[0] + Math.sin(a) * R, C[1] + 4.4 - R * 0.3 + r.range(-0.6, 0.6), C[2] + Math.cos(a) * R, lo ? 8 : 5, C, r, { n: 2, fine: !lo, cols: LEAFY }); }
    if (!lo) { m.layer = Y.VINE; m.col = [0.8, 0.85, 0.7]; for (let i = 0; i < 9; i++) { const a = r.next() * TAU, R = r.range(2.5, 8), l = r.range(8, 17); m.card(top[0] + Math.sin(a) * R, H + 1 - R * 0.1, top[2] + Math.cos(a) * R, r.next() * TAU, -Math.PI / 2, 2.2, -0.01, { seg: 1 }); m.card(top[0] + Math.sin(a) * R, H + 1 - l, top[2] + Math.cos(a) * R, r.next() * TAU, Math.PI / 2, 2.4, l, { seg: 3, sway0: 1.4, sway1: 0.4, k: 0.7 }); }
      m.layer = Y.FERN; m.col = [0.9, 1, 0.8]; for (let i = 0; i < 7; i++) { const t = r.range(0.2, 0.75), p = at(sp, t), a = r.next() * TAU; for (let j = 0; j < 4; j++) m.card(p[0] + Math.sin(a) * p[3], p[1], p[2] + Math.cos(a) * p[3], a + (j - 1.5) * 0.5, 0.5, 0.8, 1.7, { seg: 2, droop: 1.6, k: 0.8 }); } }
  },
  broad(m, r, lo) {
    const H = 17, sp = trunk(m, H, 0.8, 0.26, { seg: lo ? 4 : 8, sides: lo ? 6 : 12, us: 3, vs: 0.22, pow: 0.55, rng: r, lean: r.range(-0.05, 0.05), prof: lo ? null : (a, t) => 1 + Math.pow(Math.max(0, 1 - t * 7), 2) * 0.55 * (1 + Math.cos(a * 5)) }), top = at(sp, 1), C = [top[0], H + 1, top[2], 7.5], nb = lo ? 5 : 9;
    for (let i = 0; i < nb; i++) { const a = i * 2.4 + r.range(-0.3, 0.3), t = 0.56 + 0.42 * (i / nb), s = at(sp, t), L = r.range(4.2, 7) * (1.15 - (i / nb) * 0.3), b = branch(m, s, [Math.sin(a), 0.45 + 0.5 * (i / nb), Math.cos(a)], L, 0.2, r, { sides: lo ? 3 : 5 }); const k = lo ? 2 : 5; for (let j = 0; j < k; j++) { const p = at(b, 0.45 + (j / k) * 0.62); clump(m, p[0] + r.range(-1, 1), p[1] + r.range(-0.2, 1.3), p[2] + r.range(-1, 1), lo ? 6.2 : 3.7, C, r, { n: 2, fine: !lo, cols: LEAFY, layer: i % 4 === 1 ? Y.GLOSSY : Y.SPRAY }); } }
    for (let i = 0; i < (lo ? 4 : 11); i++) { const a = r.next() * TAU, R = Math.sqrt(r.next()) * 4; clump(m, C[0] + Math.sin(a) * R, C[1] + 3.6 - R * 0.35, C[2] + Math.cos(a) * R, lo ? 6 : 3.9, C, r, { n: 2, fine: !lo, cols: LEAFY }); }
    if (!lo) { m.layer = Y.VINE; m.col = [0.8, 0.9, 0.7]; for (let i = 0; i < 4; i++) { const a = r.next() * TAU, R = r.range(1.4, 4.5), l = r.range(5, 11); m.card(top[0] + Math.sin(a) * R, H - l, top[2] + Math.cos(a) * R, r.next() * TAU, Math.PI / 2, 1.5, l, { seg: 3, sway0: 1.3, sway1: 0.4, k: 0.72 }); } }
  },
  under(m, r, lo) {
    const H = 7.5, sp = trunk(m, H, 0.24, 0.08, { seg: lo ? 3 : 6, sides: lo ? 4 : 7, us: 1, rng: r, lean: r.range(-0.12, 0.12), leanZ: r.range(-0.1, 0.1) }), C = [at(sp, 1)[0], 7.6, at(sp, 1)[2], 3.6], nb = lo ? 3 : 7;
    for (let i = 0; i < nb; i++) { const a = i * 2.4, s = at(sp, 0.42 + 0.55 * (i / nb)), b = branch(m, s, [Math.sin(a), 0.6, Math.cos(a)], r.range(1.8, 3), 0.075, r, { sides: 3 }); for (let j = 0; j < (lo ? 1 : 3); j++) { const p = at(b, 0.55 + j * 0.22); clump(m, p[0], p[1] + 0.2, p[2], lo ? 3.9 : 2.3, C, r, { n: 2, fine: !lo, cols: LEAFY, layer: r.chance(0.35) ? Y.GLOSSY : Y.SPRAY }); } }
    for (let i = 0; i < (lo ? 2 : 5); i++) clump(m, C[0] + r.range(-1, 1), C[1] + r.range(0.5, 1.8), C[2] + r.range(-1, 1), lo ? 3.8 : 2.5, C, r, { n: 2, fine: !lo, cols: LEAFY });
  },
  palm(m, r, lo) {
    const H = 11, sp = trunk(m, H, 0.26, 0.16, { seg: lo ? 4 : 11, sides: lo ? 5 : 8, layer: Y.FIBRE, us: 1, vs: 0.7, lean: r.range(0.1, 0.22), leanZ: r.range(-0.08, 0.08), prof: lo ? null : (a, t) => 1 + 0.09 * Math.sin(t * 90) + Math.max(0, 0.25 - t) * 1.4 }), p = at(sp, 1), n = lo ? 8 : 17; m.layer = Y.FROND;
    for (let i = 0; i < n; i++) { const e = i / n; m.col = i % 5 === 4 ? [1.25, 1.05, 0.6] : [1, 1, 0.92]; m.card(p[0], p[1], p[2], i * 2.4, lerp(1.25, -0.25, e), 1.75, r.range(4, 5), { seg: lo ? 2 : 6, droop: lerp(1.3, 1.1, e), fold: 0.32, k: lerp(1.05, 0.72, e), k0: 0.5, sway0: 0.4, sway1: 1.7 }); }
    if (!lo) { m.color("#5a4326"); m.layer = Y.FIBRE; for (let i = 0; i < 6; i++) { const a = i * 1.05; m.blob(p[0] + Math.sin(a) * 0.32, p[1] - 0.25, p[2] + Math.cos(a) * 0.32, 0.17, 0.2, 0.17, { seg: 6, rings: 4 }); } }
  },
  treefern(m, r, lo) {
    const H = 3.6, sp = trunk(m, H, 0.21, 0.15, { seg: lo ? 2 : 6, sides: lo ? 5 : 8, layer: Y.FIBRE, us: 1, vs: 0.9, rng: lo ? null : r, k0: 0.5 }), p = at(sp, 1), n = lo ? 8 : 18; m.layer = Y.FERN;
    for (let i = 0; i < n; i++) { const e = i / n; m.col = i % 7 === 6 ? [1.2, 0.95, 0.55] : [1, 1, 0.9]; m.card(p[0], p[1], p[2], i * 2.4, lerp(1.2, 0.05, e), 1.25, r.range(2.3, 3.1), { seg: lo ? 2 : 5, droop: lerp(1.35, 1.25, e), fold: 0.18, k: lerp(1.12, 0.78, e), k0: 0.45, sway0: 0.4, sway1: 1.4 }); }
    if (!lo) { m.col = [0.5, 0.36, 0.22]; for (let i = 0; i < 6; i++) m.card(p[0], p[1] - 0.1, p[2], i * 1.05, -0.7, 0.8, 1.6, { seg: 2, droop: 0.7, k: 0.7 }); }
  },
  araucaria(m, r, lo) {
    const H = 25, sp = trunk(m, H, 0.62, 0.1, { seg: lo ? 4 : 9, sides: lo ? 6 : 10, us: 2, vs: 0.3, layer: Y.FIBRE, col: [0.95, 0.95, 0.95] }), tiers = lo ? 7 : 12; m.layer = Y.NEEDLE;
    for (let t = 0; t < tiers; t++) { const e = t / (tiers - 1), y = lerp(9, H, e), n = lo ? 5 : 7, L = lerp(5.4, 1.3, Math.pow(e, 1.25)); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + t * 0.7 + r.range(-0.2, 0.2), p = at(sp, y / H); m.layer = Y.NEEDLE; m.col = [1, 1, 1]; const K = lerp(0.72, 1.1, e); m.card(p[0], p[1], p[2], a, 0.1 + e * 0.5, L * 0.62, L, { seg: lo ? 1 : 3, droop: -0.35, k: K, k0: K * 0.55, sway0: 0.1, sway1: 0.8 }); m.card(p[0], p[1] - 0.05, p[2], a, 0.02 + e * 0.5, L * 0.55, L * 0.94, { seg: lo ? 1 : 2, droop: -0.4, twist: 1.1, k: K * 0.85, k0: K * 0.5, sway0: 0.1, sway1: 0.8 }); } }
  },
  cypress(m, r, lo) {
    const H = 14, sp = trunk(m, H, 0.72, 0.22, { seg: lo ? 4 : 9, sides: lo ? 7 : 16, us: 3, vs: 0.25, pow: 0.5, layer: Y.FIBRE, col: [0.95, 0.98, 0.92], rng: null, lean: r.range(-0.08, 0.08), prof: lo ? null : (a, t) => 1 + Math.pow(Math.max(0, 1 - t * 4), 2) * 1.05 * (0.6 + 0.4 * Math.cos(a * 7)) }), C = [at(sp, 1)[0], H - 0.5, 0, 6], nb = lo ? 6 : 10;
    for (let i = 0; i < nb; i++) { const a = i * 2.4, s = at(sp, 0.5 + 0.5 * (i / nb)), b = branch(m, s, [Math.sin(a), 0.22, Math.cos(a)], r.range(3.6, 5.8), 0.16, r, { sides: 4, layer: Y.FIBRE, rise: 0.02 }); for (let j = 0; j < (lo ? 1 : 3); j++) { const p = at(b, 0.5 + j * 0.25); clump(m, p[0], p[1] + 0.4, p[2], lo ? 5.6 : 3.1, C, r, { n: 2, fine: !lo, cols: [G("#dfe8b8"), G("#c8dca0")] }); m.layer = Y.VINE; m.col = [0.85, 0.9, 0.72]; const l = r.range(2.4, 5); if (!lo || i % 2) m.card(p[0], p[1] - l, p[2], r.next() * TAU, Math.PI / 2, 2, l, { seg: 2, sway0: 1.5, sway1: 0.4, k: 0.85 }); } }
    if (!lo) for (let i = 0; i < 7; i++) { const a = r.next() * TAU, R = r.range(1.6, 3.2); m.layer = Y.FIBRE; m.col = [0.8, 0.78, 0.7]; m.tube([[Math.sin(a) * R, -0.4, Math.cos(a) * R, 0.2], [Math.sin(a) * R, r.range(0.4, 1), Math.cos(a) * R, 0.09]], 5, { cap: true, shade: () => 0.7 }); }
  },
  umbrella(m, r, lo) {
    const H = 6.4, sp = trunk(m, H, 0.4, 0.2, { seg: lo ? 3 : 7, sides: lo ? 5 : 9, us: 2, rng: r, lean: r.range(-0.14, 0.14) }), p = at(sp, 1), C = [p[0], 6.4, p[2], 5.6], nb = lo ? 6 : 10;
    for (let i = 0; i < nb; i++) { const a = (i / nb) * TAU + r.range(-0.2, 0.2), s = at(sp, r.range(0.62, 1)), b = branch(m, s, [Math.sin(a), 0.75, Math.cos(a)], r.range(3.6, 5.4), 0.13, r, { sides: lo ? 3 : 4, rise: -0.09 }); for (let j = 0; j < (lo ? 2 : 4); j++) { const q = at(b, 0.6 + j * 0.16); clump(m, q[0] + r.range(-0.6, 0.6), q[1] + 0.45, q[2] + r.range(-0.6, 0.6), lo ? 4 : 2.6, C, r, { n: 2, fine: !lo, cols: [G("#e8ecb0"), G("#d2e09a"), G("#f2e8b0")] }); } }
    for (let i = 0; i < (lo ? 3 : 10); i++) { const a = r.next() * TAU, R = Math.sqrt(r.next()) * 3.4; clump(m, p[0] + Math.sin(a) * R, 9 - R * 0.12, p[2] + Math.cos(a) * R, lo ? 4.2 : 2.7, C, r, { n: 2, fine: !lo, cols: [G("#e8ecb0"), G("#d2e09a")] }); }
  },
  cycad(m, r, lo) { const sp = trunk(m, 0.9, 0.36, 0.3, { seg: 3, sides: lo ? 6 : 10, layer: Y.FIBRE, us: 2, vs: 1.2, k0: 0.5 }), n = lo ? 9 : 22; void sp; m.layer = Y.FROND; for (let i = 0; i < n; i++) { const e = i / n; m.col = [0.86, 0.95, 0.9]; m.card(0, 0.88, 0, i * 2.4, lerp(1.35, 0.15, e), 0.62, r.range(1.5, 2), { seg: lo ? 2 : 4, droop: 0.95, fold: 0.3, k: lerp(1.1, 0.75, e), k0: 0.5, sway0: 0.1, sway1: 0.5 }); } if (!lo) { m.color("#a5672c"); m.layer = Y.FIBRE; m.blob(0, 1.1, 0, 0.14, 0.3, 0.14, { seg: 8, rings: 6 }); } },
  fruit(m, r, lo) {
    const H = 3.4, sp = trunk(m, H, 0.34, 0.2, { seg: lo ? 3 : 6, sides: lo ? 5 : 9, us: 2, rng: r }), C = [at(sp, 1)[0], 4.9, 0, 3.4], nb = lo ? 5 : 8;
    for (let i = 0; i < nb; i++) { const a = i * 2.4, b = branch(m, at(sp, 0.55 + 0.45 * (i / nb)), [Math.sin(a), 0.6, Math.cos(a)], r.range(2.2, 3.3), 0.12, r, { sides: 4 }); for (let j = 0; j < (lo ? 1 : 3); j++) { const p = at(b, 0.5 + j * 0.24); clump(m, p[0], p[1] + 0.3, p[2], lo ? 3.7 : 2.2, C, r, { n: 2, fine: !lo, layer: Y.GLOSSY, cols: LEAFY }); if (!lo) { m.layer = Y.FIBRE; m.color(j % 2 ? "#a02a4a" : "#d2563a", 1.6); m.blob(p[0] + r.range(-0.5, 0.5), p[1] - 0.35, p[2] + r.range(-0.5, 0.5), 0.13, 0.15, 0.13, { seg: 6, rings: 5 }); } } }
    for (let i = 0; i < (lo ? 2 : 6); i++) clump(m, C[0] + r.range(-1.4, 1.4), C[1] + r.range(0.8, 2), r.range(-1.4, 1.4), lo ? 3.7 : 2.4, C, r, { n: 2, fine: !lo, cols: LEAFY });
  },
  snag(m, r, lo) { const sp = trunk(m, 11, 0.46, 0.12, { seg: lo ? 4 : 8, sides: lo ? 5 : 9, us: 2, rng: r, col: [0.82, 0.8, 0.78], lean: 0.05 }); for (let i = 0; i < (lo ? 3 : 7); i++) { const a = i * 2.4; branch(m, at(sp, 0.4 + 0.6 * (i / 7)), [Math.sin(a), 0.5, Math.cos(a)], r.range(1.4, 3.4), 0.12, r, { sides: lo ? 3 : 5, col: [0.8, 0.78, 0.76] }); } },
  banana(m, r, lo) { trunk(m, 2.1, 0.17, 0.11, { seg: 3, sides: lo ? 5 : 8, layer: Y.FIBRE, us: 1, col: [1.0, 1.25, 0.8] }); m.layer = Y.BANANA; const n = lo ? 6 : 11; for (let i = 0; i < n; i++) { const e = i / n; m.col = i % 6 === 5 ? [1.4, 1.1, 0.5] : [1, 1, 1]; m.card(0, 2.0, 0, i * 2.4, lerp(1.45, 0.45, e), 1.55, r.range(2.1, 2.9), { seg: lo ? 2 : 5, droop: lerp(0.9, 1.6, e), fold: 0.3, k: lerp(1.15, 0.8, e), k0: 0.55, sway0: 0.3, sway1: 1.6 }); } if (!lo) { m.layer = Y.FIBRE; m.color("#d8b62e", 1.4); for (let i = 0; i < 10; i++) { const a = i * 0.63; m.blob(0.36 + Math.sin(a) * 0.12, 1.75 - (i % 3) * 0.12, Math.cos(a) * 0.12, 0.045, 0.13, 0.045, { seg: 5, rings: 4 }); } } },
};
export function treeGeometry(id, lo, seed = 1) { const m = new Mesher(true); BUILD[id](m, new RNG(seed * 97 + id.length * 13), lo); return m.build(); }

/* ---------- undergrowth ---------- */
export const PLANTS = {
  fern(m, r) { m.layer = Y.FERN; for (let i = 0; i < 9; i++) { const e = i / 9; m.col = [1, 1, 0.92]; m.card(0, 0.02, 0, i * 2.4, lerp(1.2, 0.55, e), 0.56, r.range(0.85, 1.25), { seg: 3, droop: 1.35, fold: 0.15, k: lerp(1.12, 0.85, e), k0: 0.38, sway0: 0, sway1: 0.5 }); } },
  broadleaf(m, r) { m.layer = Y.BANANA; for (let i = 0; i < 7; i++) { const e = i / 7; m.col = [0.86, 1, 0.9]; m.card(0, 0, 0, i * 2.4, lerp(1.35, 0.75, e), 0.52, r.range(0.75, 1.25), { seg: 3, droop: 1.35, fold: 0.24, k: lerp(1.1, 0.8, e), k0: 0.35, sway0: 0, sway1: 0.5 }); } },
  fan(m, r) { m.layer = Y.FAN; for (let i = 0; i < 5; i++) { m.col = [0.92, 1, 0.9]; const a = i * 2.4, l = r.range(0.7, 1.2), b = [Math.sin(a) * l * 0.4, l * 0.62, Math.cos(a) * l * 0.4]; m.card(...b, a, 0.75, 1.1, 0.9, { seg: 2, droop: 0.9, k: 1, k0: 0.5, sway0: 0.3, sway1: 0.6 }); } },
  shrub(m, r) { const C = [0, 0.5, 0, 0.85]; for (let i = 0; i < 6; i++) { const a = i * 2.4, R = 0.28; clump(m, Math.sin(a) * R, 0.27 + (i % 3) * 0.24, Math.cos(a) * R, 0.95, C, r, { n: 2, layer: i % 3 ? Y.SPRAY : Y.GLOSSY, cols: LEAFY }); } },
  grass(m, r) { m.layer = Y.GRASS; for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI + 0.3; m.col = [1, 1, 1]; m.card(r.range(-0.25, 0.25), -0.08, r.range(-0.25, 0.25), a, Math.PI / 2 - 0.12, 1.15, r.range(0.4, 0.66), { seg: 2, droop: 0.4, k: 1.05, k0: 0.7, sway0: 0, sway1: 0.7, up: 0.85 }); } },
  tall(m, r) { m.layer = Y.GRASS; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI + 0.3; m.col = i % 2 ? [1.12, 1.0, 0.8] : [1.0, 0.98, 0.82]; m.card(r.range(-0.35, 0.35), -0.12, r.range(-0.35, 0.35), a, Math.PI / 2 - 0.1, 1.5, r.range(0.95, 1.35), { seg: 3, droop: 0.42, k: 1.08, k0: 0.7, sway0: 0, sway1: 1.1, up: 0.85 }); } },
  reeds(m, r) { m.layer = Y.REED; for (let i = 0; i < 3; i++) { m.col = [1, 1, 0.9]; m.card(r.range(-0.2, 0.2), -0.3, r.range(-0.2, 0.2), i * 1.05, Math.PI / 2, 1.2, r.range(1.8, 2.5), { seg: 2, droop: 0.18, k: 1.1, k0: 0.4, sway0: 0, sway1: 0.8, up: 0.8 }); } },
  flowers(m, r) { const C = [0, 0.1, 0, 0.6]; m.layer = Y.FLOWER; for (let i = 0; i < 3; i++) { m.col = [1, 1, 1]; m.card(0, -0.05, 0, i * 1.05, Math.PI / 2 - 0.1, 0.95, 0.95, { seg: 1, k: 1.1, k0: 0.5, sway0: 0, sway1: 0.4, up: 0.8 }); } void C; },
  moss(m, r) { m.layer = Y.FERN; for (let i = 0; i < 6; i++) { m.col = [0.8, 1, 0.7]; m.card(0, 0, 0, i * 1.05 + r.range(-0.2, 0.2), 0.5, 0.28, 0.45, { seg: 2, droop: 0.9, k: 0.95, k0: 0.45, sway0: 0, sway1: 0.2 }); } },
};
export function plantGeometry(id) { const m = new Mesher(true); PLANTS[id](m, new RNG(id.length * 71 + 3)); return m.build(); }

/* ---------- gatherables ---------- */
const rock = (r) => { const a = [...Array(6)].map(() => [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1), r.range(0.55, 0.9)]); return (x, y, z) => { let k = 1; for (const p of a) { const l = Math.hypot(p[0], p[1], p[2]), d = (x * p[0] + y * p[1] + z * p[2]) / l; if (d > p[3]) k = Math.min(k, p[3] / d); } return k * (1 + 0.05 * Math.sin(x * 9 + y * 7) * Math.cos(z * 8)); }; };
export const NODE_MODELS = {
  stick(m, r) { m.layer = Y.FIBRE; for (let i = 0; i < 6; i++) { const a = r.range(-0.7, 0.7) + (i % 3 === 2 ? 1.4 : 0), l = r.range(0.45, 0.85), y = 0.04 + i * 0.025, x = r.range(-0.2, 0.2), z = r.range(-0.2, 0.2); m.col = [0.34, 0.26, 0.18]; m.log([x - Math.sin(a) * l, y, z - Math.cos(a) * l], [x + Math.sin(a) * l, y + 0.05, z + Math.cos(a) * l], 0.035, { sides: 5 }); } },
  stone(m, r) { m.layer = Y.STONE; for (let i = 0; i < 6; i++) { const a = i * 2.4, R = 0.1 + i * 0.07, s = r.range(0.08, 0.17); m.color("#c9c4ba", 0.55); m.blob(Math.sin(a) * R, s * 0.5, Math.cos(a) * R, s * 1.2, s * 0.8, s, { seg: 8, rings: 6, noise: rock(r) }); } },
  flint(m, r) { m.layer = Y.STONE; for (let i = 0; i < 7; i++) { const a = i * 2.4, R = i * 0.08, s = r.range(0.12, 0.3); m.color(i % 3 ? "#4d5560" : "#d8d2c4", 0.75); m.push(Math.sin(a) * R, s * 0.4, Math.cos(a) * R, r.range(-0.5, 0.5), a, r.range(-0.5, 0.5)); m.blob(0, 0, 0, s * 0.7, s * 1.3, s * 0.5, { seg: 6, rings: 5, noise: rock(r) }); m.pop(); } },
  fibre(m, r) { m.layer = Y.GRASS; for (let i = 0; i < 3; i++) { m.col = [1.0, 1.2, 1.0]; m.card(0, -0.03, 0, i * 1.05, Math.PI / 2, 0.8, 1.05, { seg: 3, droop: 0.5, k: 1.25, k0: 0.45, sway0: 0, sway1: 0.8, up: 0.8 }); } m.layer = Y.BANANA; for (let i = 0; i < 7; i++) { m.col = [0.75, 1.05, 1.1]; m.card(0, 0, 0, i * 2.4, 1.05, 0.16, 0.95, { seg: 2, droop: 0.6, fold: 0.5, k: 1.2, k0: 0.5, sway0: 0, sway1: 0.4 }); } },
  berry(m, r) { PLANTS.shrub(m, r); m.layer = Y.FIBRE; for (let i = 0; i < 26; i++) { const a = r.next() * TAU, b = r.range(-0.1, 1.2), R = 0.62; m.color("#d11f38", 1.1); m.blob(Math.sin(a) * Math.cos(b) * R, 0.55 + Math.sin(b) * 0.5, Math.cos(a) * Math.cos(b) * R, 0.034, 0.034, 0.034, { seg: 5, rings: 4 }); } },
  herb(m, r) { m.layer = Y.GLOSSY; for (let i = 0; i < 6; i++) { m.col = [0.85, 1.35, 1.5]; m.card(0, 0, 0, i * 1.05, 0.75, 0.4, 0.42, { seg: 2, droop: 0.7, k: 1.3, k0: 0.6, sway0: 0, sway1: 0.2 }); } m.layer = Y.FIBRE; m.color("#efe6ff", 2); for (let i = 0; i < 4; i++) { const a = i * 1.6; m.tube([[0, 0, 0, 0.012], [Math.sin(a) * 0.1, 0.5, Math.cos(a) * 0.1, 0.008]], 4); m.blob(Math.sin(a) * 0.1, 0.54, Math.cos(a) * 0.1, 0.045, 0.07, 0.045, { seg: 6, rings: 5 }); } },
  mushroom(m, r) { m.layer = Y.BARK; for (let i = 0; i < 7; i++) { const a = i * 2.4, R = 0.05 + i * 0.045, h = r.range(0.08, 0.2), x = Math.sin(a) * R, z = Math.cos(a) * R; m.color("#efe2c4", 0.8); m.tube([[x, 0, z, 0.022], [x, h, z, 0.016]], 6); m.color(i % 3 ? "#c47a3a" : "#a9542b", 0.95); m.blob(x, h, z, 0.075, 0.045, 0.075, { seg: 9, rings: 6, flat: 0.15 }); } },
  tuber(m, r) { m.layer = Y.GLOSSY; for (let i = 0; i < 9; i++) { const q = r.range(0.75, 1.15); m.col = [0.8 * q, 0.95 * q, 0.62 * q]; m.card(r.range(-0.12, 0.12), 0.02, r.range(-0.12, 0.12), i * 2.4 + r.range(-0.5, 0.5), r.range(0.5, 1.25), 0.3 * q, 0.55 * q, { seg: 2, droop: 0.9, k: 1.2, k0: 0.5, sway0: 0, sway1: 0.2 }); } m.layer = Y.FIBRE; m.color("#a5794b", 1.7); for (let i = 0; i < 3; i++) m.blob(Math.sin(i * 2) * 0.17, 0.03, Math.cos(i * 2) * 0.17, 0.12, 0.07, 0.08, { seg: 7, rings: 5 }); },
  reed(m, r) { PLANTS.reeds(m, r); },
  clay(m, r) { m.layer = Y.STONE; for (let i = 0; i < 4; i++) { m.color("#b0683f", 0.8); m.blob(r.range(-0.3, 0.3), 0.02, r.range(-0.3, 0.3), r.range(0.24, 0.4), 0.15, r.range(0.24, 0.4), { seg: 9, rings: 6, noise: rock(r) }); } },
  shell(m, r) { m.layer = Y.STONE; for (let i = 0; i < 7; i++) { const a = i * 2.4, R = i * 0.06; m.color(i % 2 ? "#e9d8c2" : "#b98f86", 0.95); m.push(Math.sin(a) * R, 0.03, Math.cos(a) * R, 0.3, a, 0.2); m.blob(0, 0, 0, 0.075, 0.03, 0.095, { seg: 8, rings: 5 }); m.pop(); } },
  log(m, r) { m.layer = Y.BARK; m.col = [0.75, 0.8, 0.62]; m.tube([[-1.5, 0.2, 0, 0.3], [-0.5, 0.24, 0.05, 0.31], [0.6, 0.22, -0.04, 0.27], [1.4, 0.18, 0, 0.24]], 10, { us: 2, vs: 0.6, wob: 0.07, cap: true, capShade: 0.4, shade: (t, a) => 0.7 + 0.3 * Math.max(0, Math.sin(a)) }); m.layer = Y.FERN; for (let i = 0; i < 7; i++) { m.col = [0.9, 1.1, 0.8]; m.card(r.range(-1.2, 1.2), 0.42, r.range(-0.1, 0.1), r.next() * TAU, 0.8, 0.26, 0.5, { seg: 2, droop: 1.2, k: 1, k0: 0.5, sway0: 0, sway1: 0.2 }); } },
  boulder(m, r) { m.layer = Y.STONE; const n = rock(r); m.color("#b9b3a6", 0.5); m.blob(0, 0.32, 0, 0.95, 0.75, 0.82, { seg: 18, rings: 12, noise: n, shade: (x, y) => 0.55 + 0.45 * (y * 0.5 + 0.5) }); m.blob(0.75, 0.1, 0.35, 0.4, 0.34, 0.36, { seg: 10, rings: 8, noise: rock(r) }); m.layer = Y.FERN; for (let i = 0; i < 4; i++) { m.col = [0.9, 1.1, 0.8]; m.card(Math.sin(i * 1.7) * 0.85, 0, Math.cos(i * 1.7) * 0.75, i * 1.7, 0.8, 0.3, 0.6, { seg: 2, droop: 1.1, k: 1, k0: 0.4, sway0: 0, sway1: 0.2 }); } },
};
export function nodeGeometry(id) { const m = new Mesher(true); NODE_MODELS[id](m, new RNG(id.length * 131 + id.charCodeAt(0))); return m.build(); }
