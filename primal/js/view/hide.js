/* PRIMAL · view/hide.js · what animals are covered in: scales, folds, fur, feathers, horn and wet eyes.
   aC per vertex: skin = baked shade, crease (0.5 flat), detail region; hard parts = colour. aC.a = kind:
   0 skin, 1 painted, 2 eye, 3 feather, 6 plate or sail, 8 fur layer. */
import * as THREE from "three";
import { patch } from "./gfx.js";
import { scaleTex, furTex } from "./textures.js";

let T = null; const col = (h) => new THREE.Color(h);
const VARY = "varying vec4 vC; varying vec3 vR; varying vec3 vRN; varying float vT;";
const FRAG = `${VARY} uniform sampler2D tSkin, tFur; uniform vec3 uA, uB, uC, uD, uIris; uniform float uPat, uPS, uSeed, uH, uHurt, uMud, uWetB, uBlink, uSlit, uFlash, uFade, uBurnt, uFur, uEyeF, uAge; float kRough; float kAO; vec3 kG; float kSheen;
  vec3 triW(vec3 n){ vec3 w = pow(abs(n), vec3(5.0)); return w / (w.x + w.y + w.z); }
  vec4 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z; }
  // scales: height, tint and the slope of the surface in body space
  vec2 scales(vec3 p, vec3 w, float k, inout vec3 g){ vec4 a = texture2D(tSkin, p.zy), b = texture2D(tSkin, p.xz), c = texture2D(tSkin, p.xy); vec2 x = (a.rg - 0.5) * w.x, y = (b.rg - 0.5) * w.y, z = (c.rg - 0.5) * w.z; g += k * vec3(y.x + z.x, x.y + z.y, x.x + y.y); return a.ba * w.x + b.ba * w.y + c.ba * w.z; }
  // one projection per point, chosen by facing: hair is noisy enough to hide the join, and layers stay cheap
  vec4 one(sampler2D t, vec3 p, vec3 w){ vec3 a = dFdx(p), b = dFdy(p); return w.x > w.y && w.x > w.z ? textureGrad(t, p.zy, a.zy, b.zy) : w.y > w.z ? textureGrad(t, p.xz, a.xz, b.xz) : textureGrad(t, p.xy, a.xy, b.xy); }
  float sat1(float x){ return clamp(x, 0.0, 1.0); }
  vec3 dull(vec3 c, float k){ return mix(vec3(dot(c, vec3(0.33, 0.5, 0.17))), c, k); }`;
const MAP = `{ float K = floor(vC.a * 255.0 + 0.5); vec3 N0 = normalize(vRN), P = vR / uH, W = triW(N0), c = vC.rgb; kRough = 0.72; kAO = 1.0; kG = vec3(0.0); kSheen = 0.0;
  if (uFade > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < uFade) discard;
  float dist = vViewPosition.z, near = smoothstep(46.0, 14.0, dist / max(uH, 0.7)); vec3 bp = P * 0.21 + uSeed * 0.37; vec4 big = K > 7.5 ? one(tFur, bp, W) : tri(tFur, bp, W); float mot = big.g, blot = big.b;
  float up = N0.y * 0.5 + 0.5, hy = P.y, back = smoothstep(0.42, 0.95, up), belly = smoothstep(0.46, 0.1, up);
  if (K < 0.5 || K > 7.5) {
    float m = 0.0, wob = mot - 0.5; vec3 q = P;
    if (uPat < 0.5) m = smoothstep(0.42, 0.66, mot) * 0.85; else if (uPat < 1.5) m = smoothstep(0.45, 0.8, sin(q.z * 12.0 + wob * 9.0 + q.y * 2.0) * 0.5 + 0.5) * smoothstep(0.22, 0.6, up); else if (uPat < 2.5) m = max(back * 0.95, smoothstep(0.46, 0.66, mot) * smoothstep(0.2, 0.55, up) * 0.8); else if (uPat < 3.5) m = smoothstep(0.35, 0.65, sin(q.z * 6.0 + wob * 6.0) * 0.5 + 0.5) * smoothstep(0.2, 0.7, up); else m = back * 0.5 + smoothstep(0.6, 0.68, blot) * 0.55 * smoothstep(0.15, 0.5, up);
    float ao = vC.r, cav = vC.g; kAO = ao;
    if (uFur > 0.0) {
      c = mix(uA, uB, sat1(m) * 0.5); c = mix(c, uB, back * 0.42); c = mix(c, uC, belly * 0.72 * (1.0 - m * 0.4)); c = mix(c, uB * 0.8, smoothstep(0.62, 0.9, vC.b) * smoothstep(0.42, 0.08, hy) * 0.55); c = dull(c, 0.74) * (0.8 + 0.4 * mot);
      vec3 fp = vR * uFur; vec3 fj = W + 0.35 * (texture2D(tFur, fp.zy * 0.31 + fp.x).agr - 0.5); vec4 h = one(tFur, fp * 2.7, fj), cl = one(tFur, fp * 0.55 + 0.3, W); float far = smoothstep(0.35, 1.5, length(fwidth(fp)) * 240.0); h.r = mix(h.r, 0.5, far * 0.8); h.a = mix(h.a, cl.a, 0.6);
      if (K > 7.5) { float t = vT, st = h.r * (0.62 + 0.62 * cl.r), edge = t * mix(0.72, 0.62, far) - (h.a - 0.5) * 0.18; if (t < 0.03 || st < edge) discard; c *= mix(0.55, 1.16, t) * (0.72 + 0.56 * h.a) * (0.86 + 0.28 * cl.r); c = mix(c, c * vec3(1.1, 1.03, 0.92), t); kRough = 0.78; kSheen = t; kAO = ao * mix(0.55, 1.0, t); kG = vec3(0.0); }
      else { c *= (0.62 + 0.4 * h.r) * (0.75 + 0.5 * h.a); kRough = 0.85; kSheen = 0.35; }
      c *= mix(0.72, 1.1, smoothstep(0.34, 0.6, cav));
    } else {
      vec3 g = vec3(0.0); float fine = vC.b; vec2 s1 = vec2(0.6, 0.5), s2 = vec2(0.6, 0.5); vec3 S = vR * uPS; if (near > 0.01) { s1 = scales(S, W, 1.25 * (1.0 - fine * 0.75), g); s2 = scales(S * 3.1 + 0.37, W, 0.75 * (0.4 + fine), g); }
      float wr = 0.0; { vec3 wp = vR * uPS * vec3(1.6, 0.3, 1.6); vec4 e = texture2D(tFur, wp.yz + 0.1) * W.x + texture2D(tFur, wp.yx) * (W.y + W.z); wr = e.b - 0.5; }
      m *= 0.75 + 0.25 * s1.y * 1.4; c = mix(uA, uB, sat1(m) * 0.85); c = mix(c, uC, belly * 0.85 * (1.0 - m * 0.35)); c = mix(c, uB * 0.85, smoothstep(0.35, 0.02, hy) * 0.35); c = mix(c, uD, smoothstep(0.55, 0.95, fine) * smoothstep(0.52, 0.7, blot + 0.15 * s1.y) * step(0.4, hy) * 0.3);
      c = dull(c, 0.8) * (0.76 + 0.46 * mot); float sc = mix(s1.x, s2.x, 0.35 + fine * 0.45); c *= mix(1.0, 0.6 + 0.58 * sc, near) * mix(1.0, 0.8 + 0.4 * mix(s1.y, s2.y, fine), near) * (1.0 + wr * 0.45); c *= mix(0.55, 1.2, smoothstep(0.3, 0.66, cav)); c = mix(c, c * vec3(1.18, 1.08, 0.92) + 0.012, smoothstep(0.55, 0.75, cav) * 0.6);
      kG = g * near; kRough = 0.62 + 0.2 * (1.0 - sc) - 0.08 * fine;
    }
  } else if (K < 1.5) { vec4 gr = tri(tFur, vR * uPS * vec3(1.0, 0.35, 0.35), W); c *= (0.7 + 0.6 * mot) * (0.86 + 0.28 * gr.b) * (0.9 + 0.2 * gr.a); kRough = 0.34 + 0.25 * gr.b; }
  else if (K < 2.5) { vec3 d = normalize(vC.rgb * 2.0 - 1.0), F = vec3(cos(uEyeF), 0.04, sin(uEyeF)), X = normalize(vec3(-F.z, 0.0, F.x)); vec2 e = vec2(dot(d, X), d.y - 0.04); float r = length(e), pup = length(vec2(e.x, e.y * mix(1.0, 0.26, uSlit))) - 0.02 * uNight, an = atan(e.y, e.x); float ir = 0.72 + 0.28 * sin(an * 23.0 + sin(an * 7.0) * 2.0); c = pup < mix(0.26, 0.15, uSlit) ? vec3(0.004) : uIris * ir * mix(1.25, 0.5, smoothstep(0.2, 0.62, r)); c = mix(c, vec3(0.02, 0.014, 0.01), smoothstep(0.56, 0.7, r)); kRough = 0.04; if (d.y > 1.0 - uBlink * 2.0) { c = uA * 0.55; kRough = 0.6; } }
  else if (K < 3.5) { float bar = smoothstep(0.35, 0.65, fract(P.z * 4.6 + mot * 1.6)); c = mix(uA, uB, 0.25 + 0.6 * bar); c = mix(c, uC, belly * 0.6); c = mix(c, uD, smoothstep(0.93, 1.0, vC.r) * 0.35); vec4 h = texture2D(tFur, vec2(vR.y * 1.3 + vR.x, vR.z * 0.05) * uPS * 1.2); c = dull(c, 0.85) * vC.r * (0.7 + 0.5 * h.r); kRough = 0.55; kSheen = 0.6; }
  else { vec3 g = vec3(0.0); vec2 s = scales(vR * uPS * 1.6, W, 0.5, g); c = mix(uB, dull(uD, 0.7), smoothstep(0.5, 1.0, vC.r) * (0.55 + 0.45 * mot)) * (0.5 + 0.75 * vC.r); c = mix(c, uA * vC.r, 0.36) * (0.75 + 0.5 * mot) * (0.8 + 0.3 * s.x); c = dull(c, 0.78); kG = g * near; kRough = 0.6; }
  if (K != 2.0) { float cut = smoothstep(0.8 - uHurt * 0.36, 0.84 - uHurt * 0.36, blot * 0.6 + mot * 0.45) * step(0.02, uHurt); c = mix(c, vec3(0.15, 0.008, 0.006) * (0.5 + mot), cut * 0.92); kRough = mix(kRough, 0.25, cut);
    float md = smoothstep(uMud * 0.75, uMud * 0.75 - 0.22, P.y + (mot - 0.5) * 0.4) * step(0.01, uMud); c = mix(c, vec3(0.075, 0.05, 0.03) * (0.5 + mot), md * 0.85); }
  c *= 1.0 - 0.34 * uWetB; kRough = mix(kRough, 0.2, uWetB * 0.75); c = mix(c, vec3(1.0, 0.25, 0.15), uFlash); c = mix(c, vec3(0.02), uBurnt); diffuseColor = vec4(c, 1.0); }`;
const NORMAL = `if (floor(vC.a * 255.0 + 0.5) == 8.0) normal = normalize(vNormal); else { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1), hx = dot(kG, dFdx(vR)), hy = dot(kG, dFdy(vR)); if (abs(det) > 1e-12) { vec3 g = sign(det) * (hx * r1 + hy * r2); float lim = abs(det) * 1.4; float gl = length(g); if (gl > lim) g *= lim / gl; normal = normalize(abs(det) * normal - g); } }`;
const LIGHTS = `{ vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); float nl = dot(normal, L), wrap = clamp(nl * 0.5 + 0.5, 0.0, 1.0); reflectedLight.indirectDiffuse *= 0.18 + 0.82 * kAO * kAO; reflectedLight.directDiffuse *= 0.6 + 0.4 * kAO; reflectedLight.directSpecular *= kAO; reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * mix(0.03, 0.075, kSheen) * wrap * wrap * kAO; if (kSheen > 0.0) { float rim = pow(1.0 - max(dot(normal, geometryViewDir), 0.0), 3.0); reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * rim * kSheen * 0.55 * smoothstep(-0.4, 0.5, nl) * kAO; } if (abs(vC.a * 255.0 - 2.0) < 0.5) { vec3 h = normalize(L + geometryViewDir); totalEmissiveRadiance += vec3(1.3) * pow(max(dot(normal, h), 0.0), 380.0) * step(uBlink, 0.5); } }`;
const LATE = `{ vec3 N = inverseTransformDirection(normal, viewMatrix), V = normalize(cameraPosition - vWP); float fr = pow(1.0 - max(dot(N, V), 0.0), 3.5); gl_FragColor.rgb += skyBase(reflect(-V, N)) * fr * (0.06 + 0.3 * max(uWet * 0.6, uWetB)) * (0.35 + 0.65 * max(N.y, 0.0)) * (1.0 - uCave) * (1.0 - 0.6 * canopyAt(vWP)) * kAO * (1.0 - kSheen); if (abs(vC.a * 255.0 - 2.0) < 0.5 && uBlink < 0.5) { gl_FragColor.rgb += skyBase(reflect(-V, N)) * 0.03; gl_FragColor.rgb += uIris * uNight * 0.35; } }`;

/** One animal's covering. userData.fur is the matching material for the layers of its coat. */
export function hideMaterial(o = {}) {
  T ||= { skin: { value: scaleTex() }, fur: { value: furTex() } };
  const v = (x) => ({ value: x }), u = { tSkin: T.skin, tFur: T.fur, uA: v(col(o.a)), uB: v(col(o.b)), uC: v(col(o.c)), uD: v(col(o.d)), uPat: v(o.pat ?? 0), uPS: v(o.scale ?? 1), uSeed: v(o.seed ?? 0), uH: v(o.h ?? 1), uHurt: v(0), uMud: v(0), uWetB: v(0), uBlink: v(0), uIris: v(col(o.iris ?? 0xc8901e)), uSlit: v(o.slit ?? 1), uAge: v(0), uFlash: v(0), uFade: v(0), uBurnt: v(0), uFur: v(o.fur ? 1 / (88 * o.fur * 1.15) : 0), uEyeF: v(o.eye ?? 0.36), uLen: v(o.len ?? 0) };
  const mk = (fur) => patch(new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, side: fur ? THREE.DoubleSide : THREE.FrontSide }), { key: fur ? "coat" : "hide", uniforms: u, vertPars: `attribute vec4 aC; ${VARY} ${fur ? "attribute float aL, aT; attribute vec4 aD; uniform float uLen;" : ""}`, vert: `vC = aC; vR = position; vRN = normal; ${fur ? "vT = aT; { float l = aL * uLen * aT; vec3 d = mix(normal, aD.xyz, 0.5 + 0.35 * aT); d /= max(length(d), 0.2); transformed += d * l; transformed.y -= aT * aT * 0.22 * aL * uLen; if (aL < 0.012) vT = 0.0; }" : "vT = 0.0;"}`, fragPars: FRAG, map: MAP, normal: NORMAL, rough: "roughnessFactor = mix(kRough, 0.35, uWet * 0.6);", lights: LIGHTS, late: LATE });
  const m = mk(false); m.userData.u = u; if (o.fur) m.userData.fur = mk(true); return m;
}
