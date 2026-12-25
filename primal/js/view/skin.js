/* PRIMAL · view/skin.js · the living-surface material: patterned hide, human skin, feathers, fur, hair, eyes, wounds and mud. */
import * as THREE from "three";
import { patch, U } from "./gfx.js";
import { skinTex } from "./textures.js";

let tex = null; const col = (h) => new THREE.Color(h);
export function skinMaterial(o = {}) {
  tex ||= { value: skinTex() };
  const u = { tSkin: tex, uA: { value: col(o.a ?? 0x777766) }, uB: { value: col(o.b ?? 0x333322) }, uC: { value: col(o.c ?? 0xbbaa88) }, uD: { value: col(o.d ?? 0xaa5533) }, uPat: { value: o.pat ?? 0 }, uPS: { value: o.scale ?? 1 }, uSeed: { value: o.seed ?? 0 }, uH: { value: o.h ?? 1 }, uHurt: { value: 0 }, uMud: { value: 0 }, uWetB: { value: 0 }, uBlink: { value: 0 }, uIris: { value: col(o.iris ?? 0xc8901e) }, uSlit: { value: o.slit ?? 1 }, uAge: { value: 0 }, uHuman: { value: o.human ? 1 : 0 }, uPaint: { value: o.paint ?? 0 }, uPaintC: { value: col(o.paintC ?? 0x8a2a16) }, uHair: { value: col(o.hair ?? 0x1a1008) }, uHide: { value: col(o.hide ?? 0x6a4a2c) }, uFlash: { value: 0 }, uFade: { value: 0 }, uScar: { value: o.scar ?? 0 }, uBurnt: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0, side: THREE.DoubleSide, vertexColors: true }); m.userData.u = u;
  patch(m, {
    key: "skin", uniforms: u, vertPars: "attribute float aK; varying float vK; varying vec3 vR; varying vec3 vRN; uniform float uPS;", vert: "vK = aK; vR = position; vRN = normal;",
    fragPars: `varying float vK; varying vec3 vR; varying vec3 vRN; uniform sampler2D tSkin; uniform vec3 uA, uB, uC, uD, uIris, uPaintC, uHair, uHide; uniform float uPat, uPS, uSeed, uH, uHurt, uMud, uWetB, uBlink, uSlit, uAge, uHuman, uPaint, uFlash, uFade, uBurnt, uScar; float sg(vec3 p, vec3 a, vec3 b){ vec3 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * t); } float kRough; float kH;
      vec3 tri(vec3 p, vec3 n){ vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; return texture2D(tSkin, p.zy).rgb * w.x + texture2D(tSkin, p.xz).rgb * w.y + texture2D(tSkin, p.xy).rgb * w.z; }`,
    map: `{ float K = floor(vK + 0.5); vec3 N0 = normalize(vRN), P = vR / uH, S = vR * uPS; vec3 c = vColor.rgb; kRough = 0.72; kH = 0.0;
      vec3 big = tri(P * 0.42 + uSeed, N0), fine = tri(S, N0);
      if (uFade > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < uFade) discard;
      if (K < 0.5 || K > 5.5) {
        if (uHuman > 0.5) { c = uA * vColor.rgb; c *= 0.9 + 0.2 * big.g; c = mix(c, c * vec3(0.82, 0.74, 0.7), smoothstep(0.55, 0.8, tri(S * 0.13 + 0.4, N0).g) * 0.35); kRough = 0.6; kH = fine.r * 0.1 + fine.b * 0.12 * (0.3 + uAge);
          if (uScar > 0.5) { float sd = 9.0; if (uScar < 1.5) sd = min(sg(vR, vec3(0.05, 1.65, 0.09), vec3(0.028, 1.565, 0.1)), sg(vR, vec3(0.06, 1.63, 0.09), vec3(0.045, 1.56, 0.09))); else if (uScar < 2.5) for (int i = 0; i < 3; i++) sd = min(sd, sg(vR, vec3(0.11 - float(i) * 0.03, 1.38, 0.1), vec3(-0.02 - float(i) * 0.035, 1.2, 0.12))); else for (int i = 0; i < 4; i++) sd = min(sd, sg(vR, vec3(0.2, 1.3 - float(i) * 0.03, 0.06), vec3(0.26, 1.28 - float(i) * 0.03, -0.03))); c = mix(c, c * 1.15 + vec3(0.06, 0.012, 0.01), smoothstep(0.007, 0.0025, sd)); }
          if (uPaint > 0.5) { float f = 0.0; vec3 q = vR; float nn = (big.g - 0.5) * 0.02 + (fine.g - 0.5) * 0.02; if (uPaint < 1.5) f = step(abs(q.y - 1.585 + nn), 0.017) * step(0.0, q.z) ; else if (uPaint < 2.5) f = step(0.5, fract((q.y + nn) * 26.0)) * step(1.47, q.y) * step(abs(abs(q.x) - 0.045), 0.02) * step(0.03, q.z); else if (uPaint < 3.5) f = step(abs(q.x + nn), 0.011) * step(1.5, q.y) * step(0.0, q.z) + step(0.55, fract((q.y + abs(q.x) * 0.8 + nn) * 9.0)) * step(1.12, q.y) * step(q.y, 1.4) * step(0.0, q.z) * step(abs(q.x), 0.17); else f = step(length(vec2(fract(q.x * 16.0) - 0.5, fract(q.y * 16.0) - 0.5)), 0.24) * step(1.1, q.y); c = mix(c, uPaintC, clamp(f, 0.0, 1.0) * (0.65 + 0.35 * fine.g)); }
        } else {
          float up = N0.y * 0.5 + 0.5, back = smoothstep(0.42, 0.95, up), belly = smoothstep(0.42, 0.12, up); float m = 0.0; vec3 q = P * 1.0; float wob = (big.g - 0.5);
          if (uPat < 0.5) m = smoothstep(0.4, 0.72, big.g) * 0.75; else if (uPat < 1.5) m = smoothstep(0.4, 0.95, sin(q.z * 13.0 + wob * 9.0 + q.y * 2.0) * 0.5 + 0.5) * smoothstep(0.24, 0.62, up); else if (uPat < 2.5) m = max(back * 0.9, smoothstep(0.46, 0.7, big.g) * smoothstep(0.2, 0.55, up) * 0.8); else if (uPat < 3.5) m = smoothstep(0.35, 0.7, sin(q.z * 6.0 + wob * 5.0) * 0.5 + 0.5) * smoothstep(0.2, 0.7, up); else if (uPat < 4.5) m = back * 0.55 + smoothstep(0.62, 0.72, fine.g) * 0.2; else m = smoothstep(0.3, 0.42, abs(fract(q.x * 5.0 + 0.5) - 0.5)) * back * 0.7;
          m *= 0.72 + 0.28 * fine.g; c = mix(uA, uB, clamp(m, 0.0, 1.0) * 0.82); c = mix(c, uC, belly * 0.92 * (1.0 - m * 0.4)); c *= 0.7 + 0.42 * big.g + 0.14 * fine.g; c = mix(vec3(dot(c, vec3(0.33, 0.5, 0.17))), c, 0.72); c *= 0.82 + 0.22 * smoothstep(0.02, 0.3, fine.r); kH = fine.r * 0.5 + fine.b * 0.45; kRough = 0.66 + 0.15 * fine.g;
          float hd = smoothstep(0.55, 0.0, abs(big.r - 0.4)); c = mix(c, uD, hd * 0.0);
          if (K > 5.5) { c = mix(uB, uD, smoothstep(0.62, 1.05, vColor.r)) * (0.55 + 0.7 * vColor.r); c = mix(c, uA * vColor.r, 0.25); c *= 0.8 + 0.4 * big.g; c = mix(vec3(dot(c, vec3(0.33, 0.5, 0.17))), c, 0.68) * 0.85; kH = fine.b * 0.4; }
        } }
      else if (K < 1.5) { kRough = 0.42; c *= 0.8 + 0.4 * big.g; }
      else if (K < 2.5) { vec3 d = normalize(c * 2.0 - 1.0); float r = acos(clamp(dot(d, normalize(vec3(1.0, 0.05, uHuman > 0.5 ? 0.0 : 0.38))), -1.0, 1.0)); if (uHuman > 0.5) { r = acos(clamp(dot(normalize(c * 2.0 - 1.0), vec3(0.0, 0.0, 1.0)), -1.0, 1.0)); c = r < 0.2 ? vec3(0.01) : r < 0.5 ? uIris * (0.7 + 0.6 * fine.g) * smoothstep(0.55, 0.4, r) : vec3(0.62, 0.58, 0.53); } else { float pup = length(vec2(d.z - 0.36, d.y * mix(1.0, 0.24, uSlit))); c = pup < 0.17 ? vec3(0.008) : r < 0.86 ? uIris * (0.55 + 0.7 * fine.g) * smoothstep(1.0, 0.55, r) : vec3(0.025, 0.02, 0.015); } kRough = 0.05; if (d.y > (uHuman > 0.5 ? 0.4 : 0.95) - uBlink * 2.0 || (uHuman > 0.5 && d.y < -0.62)) { c = uA * (uHuman > 0.5 ? 0.85 : 0.6); kRough = 0.7; } }
      else if (K < 3.5) { float t = vUvK(); c = mix(mix(uA, uB, 0.35 + 0.65 * smoothstep(0.35, 0.65, fract(P.z * 5.0 + big.g))), uD, smoothstep(0.98, 1.08, vColor.r) * 0.5) * vColor.r; c *= 0.75 + 0.5 * fine.b; kRough = 0.5; }
      else if (K < 4.5) { float f = tri(S * vec3(0.8, 0.22, 0.8), N0).b; c = uHide * vColor.rgb * (0.55 + 0.6 * f + 0.3 * big.g); kH = f * 0.9; kRough = 0.95; }
      else { float f = tri(S * vec3(1.6, 0.25, 1.6) + 0.3, N0).b; c = uHair * (0.55 + 0.9 * f) * vColor.r; c = mix(c, vec3(0.5, 0.49, 0.47) * (0.6 + 0.6 * f), smoothstep(0.35, 0.95, uAge) * (0.7 + 0.3 * f)); kH = f * 1.1; kRough = 0.55; }
      if (K != 2.0) { float w = tri(P * 1.7 + uSeed * 1.7, N0).g; float cut = smoothstep(0.8 - uHurt * 0.34, 0.86 - uHurt * 0.34, w) * step(0.02, uHurt); c = mix(c, vec3(0.16, 0.008, 0.006) * (0.6 + fine.r), cut * 0.92); kRough = mix(kRough, 0.25, cut);
        float md = smoothstep(uMud * 0.75, uMud * 0.75 - 0.22, P.y + (big.g - 0.5) * 0.4) * step(0.01, uMud); c = mix(c, vec3(0.075, 0.05, 0.03) * (0.6 + 0.8 * fine.g), md * 0.85); }
      c *= 1.0 - 0.34 * uWetB; kRough = mix(kRough, 0.22, uWetB * 0.75); c = mix(c, vec3(1.0, 0.25, 0.15), uFlash); c = mix(c, vec3(0.02), uBurnt);
      diffuseColor = vec4(c, 1.0); }`.replace("vUvK()", "0.0"),
    normal: `{ float bh = kH * 0.0055 * uH; vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float dx = dFdx(bh), dy = dFdy(bh); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1); vec3 g = sign(det) * (dx * r1 + dy * r2); float fd = smoothstep(38.0, 6.0, vViewPosition.z / max(uH, 0.5)); normal = normalize(mix(normal, normalize(abs(det) * normal - clamp(g, -abs(det) * 1.2, abs(det) * 1.2)), fd)); }`,
    rough: "roughnessFactor = mix(kRough, 0.35, uWet * 0.6);",
    lights: `{ vec3 L = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz); float wrap = clamp(dot(normal, L) * 0.5 + 0.5, 0.0, 1.0); reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * mix(vec3(0.03), vec3(0.16, 0.05, 0.03), uHuman) * wrap * wrap; if (vK > 1.5 && vK < 2.5) { vec3 h = normalize(L + geometryViewDir); totalEmissiveRadiance += vec3(0.9) * pow(max(dot(normal, h), 0.0), 220.0); } }`,
    late: `{ vec3 N = inverseTransformDirection(normal, viewMatrix), V = normalize(cameraPosition - vWP); float fr = pow(1.0 - max(dot(N, V), 0.0), 3.5); gl_FragColor.rgb += skyBase(reflect(-V, N)) * fr * (0.07 + 0.3 * max(uWet * 0.6, uWetB)) * (0.35 + 0.65 * max(N.y, 0.0)) * (1.0 - uCave) * (1.0 - 0.6 * canopyAt(vWP)); if (vK > 1.5 && vK < 2.5) { gl_FragColor.rgb += skyBase(reflect(-V, N)) * 0.10; if (uHuman < 0.5) gl_FragColor.rgb += uIris * uNight * 0.35; } }`,
  });
  m.clone2 = () => m; return m;
}
void U;
