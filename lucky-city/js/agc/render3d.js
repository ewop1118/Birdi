/* Lucky City · Air & Ground Command · render3d.js
   The WebGL renderer (WebGL 1, no libraries, nothing downloaded). Used whenever the browser offers
   WebGL; otherwise the game falls back to the canvas renderer in render.js.
   - Terrain: chunked level-of-detail meshes (64 cells, steps 1–16) with skirts against cracks, lit
     per pixel from textures baked at load time: colour, material masks, normals, sun shadows from
     a ray march over the heightmap (with tree and building shadows stamped in), ambient occlusion,
     and procedural detail. The land carries on past the map edge and fades into the sea.
   - Water: waves from a normal map, Fresnel sky reflection, sun glitter, depth colour, shore foam.
   - Sky: gradient, sun disc and glow, high cirrus; exponential height fog with sun in-scatter.
     Time of day comes from the map; weather (clear, fair, hazy, overcast, rain) from the battle.
   - Aircraft: detailed procedural models (models3d.js) with a livery shader (camouflage, splinter,
     stripes, metallic), roundels, fin emblems, panel lines, moving ailerons, elevators, rudders and
     propellers, nav lights, afterburner glow and projected shadows (stencil, so they darken once).
   - Trees (instanced), towns, airfield buildings, parked aircraft, 3D ground units, flags.
   - Billboard clouds lit by the sun, smoke, fire, debris, tracers, wingtip vortices.
   The existing 2D canvas stays on top as the HUD layer, so the HUD, radar and tactical map work
   unchanged. Graphics settings (low / medium / high) and an automatic resolution scale keep it
   smooth on an ordinary Chromebook. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const AGC = (LC.AGC = LC.AGC || {});
  const Models = AGC.Models;
  const clamp = (n, a, b) => (n < a ? a : n > b ? b : n);
  const lin = Models.lin;
  const mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const scl = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

  /* ---------- Settings ---------- */
  const QUALITY = {
    low: { scale: 0.6, dpr: 1, aa: false, lod: [0, 140, 340], far: 1000, trees: 100, treeDen: 0.45, clouds: 12, fx: 260, shadows: 1, trails: false, hud: 1 },
    medium: { scale: 0.82, dpr: 1.25, aa: true, lod: [80, 220, 520], far: 1400, trees: 170, treeDen: 0.75, clouds: 22, fx: 520, shadows: 4, trails: true, hud: 1.25 },
    high: { scale: 1, dpr: 1.75, aa: true, lod: [150, 340, 760], far: 1900, trees: 250, treeDen: 1, clouds: 34, fx: 900, shadows: 10, trails: true, hud: 1.5 },
  };
  const TIMES = {
    day: { el: 50, az: -0.9, sun: [1, 0.95, 0.87], si: 2.9, top: "#2f6cc0", hor: "#a9c8e6", amb: 0.5, expo: 1 },
    morning: { el: 17, az: 2.25, sun: [1, 0.84, 0.66], si: 2.5, top: "#5486cc", hor: "#ead9c4", amb: 0.55, expo: 1.05 },
    dusk: { el: 7, az: -2.45, sun: [1, 0.6, 0.34], si: 2.4, top: "#2a3270", hor: "#f0a272", amb: 0.46, expo: 1.12 },
  };
  const WEATHER = {
    clear: { name: "Clear skies", clouds: 0.45, fog: 0.9, sun: 1, cirrus: 0.7, rough: 0.8, haze: 0, rain: 0 },
    fair: { name: "Fair weather", clouds: 1, fog: 1.05, sun: 1, cirrus: 0.35, rough: 1, haze: 0.05, rain: 0 },
    hazy: { name: "Hazy", clouds: 0.6, fog: 2.1, sun: 0.85, cirrus: 0.15, rough: 0.7, haze: 0.4, rain: 0 },
    overcast: { name: "Overcast", clouds: 2, fog: 1.7, sun: 0.38, cirrus: 0, rough: 1.3, haze: 0.55, rain: 0, low: true },
    rain: { name: "Rain showers", clouds: 2.3, fog: 3, sun: 0.22, cirrus: 0, rough: 1.8, haze: 0.7, rain: 1, low: true },
  };
  const SCALE_AC = 0.23, SCALE_UNIT = 0.25;
  // world town footprints are sized for the 2D map; drawn in 3D they read as blocks bigger than the aircraft
  const townScale = (towns) => towns.map((t) => Object.assign({}, t, { w: t.w * 0.62, l: t.l * 0.62, hgt: t.hgt * 0.62, chimney: (t.chimney || 0) * 0.62 }));

  /** Body axes in world space (x east, y south, z up); the same convention as the simulation. */
  function axes(yaw, pitch, roll) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    const f = [cp * cy, cp * sy, sp];
    const r0 = [-sy, cy, 0], u0 = [-sp * cy, -sp * sy, cp];
    const r = [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, r0[2] * cr - u0[2] * sr];
    const u = [u0[0] * cr + r0[0] * sr, u0[1] * cr + r0[1] * sr, u0[2] * cr + r0[2] * sr];
    return { f, r, u };
  }
  /** Rotation and projection (camera-relative positions; no translation). */
  function viewProj(A, tanH, tanV, near, far) {
    const m = new Float32Array(16), sx = 1 / tanH, sy = 1 / tanV, c1 = (far + near) / (near - far), c2 = (2 * far * near) / (near - far);
    for (let j = 0; j < 3; j++) { m[j * 4] = sx * A.r[j]; m[j * 4 + 1] = sy * A.u[j]; m[j * 4 + 2] = -c1 * A.f[j]; m[j * 4 + 3] = A.f[j]; }
    m[14] = c2;
    return m;
  }
  const rotMat = (A) => new Float32Array([A.f[0], A.f[1], A.f[2], A.r[0], A.r[1], A.r[2], A.u[0], A.u[1], A.u[2]]);

  /* ---------- Procedural textures ---------- */
  function tileNoise(S, f, seed, oct) {
    const out = new Float32Array(S * S);
    let r = seed >>> 0, amp = 1;
    const rnd = () => ((r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let o = 0; o < oct; o++, amp *= 0.5) {
      const F = f << o, L = new Float32Array(F * F);
      for (let i = 0; i < L.length; i++) L[i] = rnd();
      for (let y = 0; y < S; y++) {
        const fy = (y * F) / S, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty), y0 = (iy % F) * F, y1 = ((iy + 1) % F) * F;
        for (let x = 0; x < S; x++) {
          const fx = (x * F) / S, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx), x0 = ix % F, x1 = (ix + 1) % F;
          const a = L[y0 + x0], b = L[y0 + x1], c = L[y1 + x0], d = L[y1 + x1];
          out[y * S + x] += amp * (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy);
        }
      }
    }
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < out.length; i++) { if (out[i] < lo) lo = out[i]; if (out[i] > hi) hi = out[i]; }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo || 1);
    return out;
  }
  function noiseData() {
    const S = 256, a = tileNoise(S, 4, 11, 4), b = tileNoise(S, 8, 23, 3), c = tileNoise(S, 16, 37, 3), d = tileNoise(S, 32, 51, 2), o = new Uint8Array(S * S * 4);
    for (let i = 0; i < S * S; i++) { o[i * 4] = a[i] * 255; o[i * 4 + 1] = b[i] * 255; o[i * 4 + 2] = c[i] * 255; o[i * 4 + 3] = d[i] * 255; }
    return { S, o };
  }
  function waveData() {
    const S = 256, h = tileNoise(S, 8, 71, 4), foam = tileNoise(S, 16, 83, 3), o = new Uint8Array(S * S * 4);
    const H = (x, y) => { x = (x + S) % S; y = (y + S) % S; return h[y * S + x] + 0.35 * Math.sin((2 * Math.PI * (3 * x + 2 * y)) / S) + 0.2 * Math.sin((2 * Math.PI * (-2 * x + 5 * y)) / S); };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const nx = (H(x - 1, y) - H(x + 1, y)) * 2.2, ny = (H(x, y - 1) - H(x, y + 1)) * 2.2, i = (y * S + x) * 4;
      o[i] = clamp(nx * 0.5 + 0.5, 0, 1) * 255; o[i + 1] = clamp(ny * 0.5 + 0.5, 0, 1) * 255; o[i + 2] = foam[y * S + x] * 255; o[i + 3] = 255;
    }
    return { S, o };
  }
  /** Particle atlas: 4 × 2 tiles of 128 px: smoke, cloud, flame, glow, parachute, streak, debris, ring. */
  function atlasData() {
    const T = 128, W = T * 4, Hh = T * 2, o = new Uint8Array(W * Hh * 4);
    const n1 = tileNoise(T, 4, 91, 4), n2 = tileNoise(T, 8, 97, 3);
    const put = (tile, fn) => {
      const ox = (tile % 4) * T, oy = Math.floor(tile / 4) * T;
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const u = (x + 0.5) / T * 2 - 1, v = (y + 0.5) / T * 2 - 1, r = Math.hypot(u, v), k = fn(u, v, r, n1[y * T + x], n2[y * T + x]);
        const i = ((oy + y) * W + ox + x) * 4;
        o[i] = clamp(k[0], 0, 1) * 255; o[i + 1] = clamp(k[1], 0, 1) * 255; o[i + 2] = clamp(k[2], 0, 1) * 255; o[i + 3] = clamp(k[3], 0, 1) * 255;
      }
    };
    const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    put(0, (u, v, r, a, b) => { const al = ss(1, 0.3, r + (a - 0.5) * 0.55) * (0.65 + 0.35 * b); const sh = 0.72 + 0.28 * (-v * 0.5 + 0.5) - (1 - a) * 0.15; return [sh, sh, sh, al]; });
    put(1, (u, v, r, a, b) => { const al = ss(1, 0.45, r + (a - 0.5) * 0.7 + (b - 0.5) * 0.25); const sh = clamp(0.55 + 0.45 * (-v * 0.6 + 0.5) + (a - 0.5) * 0.35, 0, 1); return [sh, sh, sh, al]; });
    put(2, (u, v, r, a, b) => { const k = ss(1, 0.1, r + (a - 0.5) * 0.6); const core = ss(0.55, 0, r); return [1, 0.55 + 0.45 * core, 0.2 + 0.8 * core * core, k * (0.6 + 0.4 * b)]; });
    put(3, (u, v, r) => { const k = Math.exp(-r * r * 5.5) * ss(1, 0.85, r); return [1, 1, 1, k]; });
    put(4, (u, v) => { const dome = v < 0.05 && Math.hypot(u, (v + 0.05) * 1.6) < 0.92 ? 1 : 0; const line = v >= 0.05 && v < 0.85 && (Math.abs(u - (v - 0.05) * 0.0) < 0.03 || Math.abs(Math.abs(u) - (0.85 - (v - 0.05) * 1.0)) < 0.03) ? 0.9 : 0; const pilot = Math.hypot(u, v - 0.82) < 0.1 ? 1 : 0; const s = dome ? 0.95 - Math.abs(u) * 0.2 : pilot ? 0.25 : 0.8; return [s, s, s, Math.max(dome, line, pilot)]; });
    put(5, (u, v) => { const k = Math.exp(-v * v * 40) * ss(1, 0.6, Math.abs(u)); return [1, 1, 1, k]; });
    put(6, (u, v, r, a) => { const k = r + (a - 0.5) * 0.9 < 0.55 ? 1 : 0; const s = 0.35 + a * 0.3; return [s, s * 0.9, s * 0.8, k]; });
    put(7, (u, v, r) => { const k = Math.exp(-Math.pow((r - 0.8) * 9, 2)); return [1, 1, 1, k]; });
    return { W, H: Hh, o };
  }

  /* ---------- Shaders ---------- */
  const HEAD_F = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";
  const HEAD_V = "precision highp float;\n";
  const ENV = `
uniform vec3 uSunDir, uSunCol, uSkyTop, uSkyHor, uAmbSky, uAmbGnd, uCam;
uniform float uFogDen, uFogH, uFar, uTime, uExpo;
vec3 horizon(vec3 d) {
  float s = max(dot(d, uSunDir), 0.0);
  return uSkyHor + uSunCol * (pow(s, 6.0) * 0.1 + pow(s, 48.0) * 0.28);
}
vec3 skyCol(vec3 d) {
  float e = d.z;
  vec3 c = mix(horizon(d), uSkyTop + uSunCol * pow(max(dot(d, uSunDir), 0.0), 48.0) * 0.28, pow(clamp(e, 0.0, 1.0), 0.5));
  return mix(c, horizon(d) * 0.86, clamp(-e * 4.0, 0.0, 1.0));
}
float fogAmt(vec3 rel) {
  float dist = length(rel), b = 1.0 / uFogH;
  float k = uFogDen * exp(-max(uCam.z, 0.0) * b);
  float rz = rel.z * b;
  float f = abs(rz) > 0.001 ? (1.0 - exp(-rz)) / rz : 1.0;
  return max(1.0 - exp(-k * dist * f), smoothstep(uFar * 0.72, uFar, dist));
}
vec3 applyFog(vec3 c, vec3 rel) { return mix(c, horizon(normalize(rel)), fogAmt(rel)); }
vec3 tone(vec3 c) { c *= uExpo; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(0.4545)); }
`;
  const CLOUDSH = `
uniform sampler2D uCloudSh; uniform vec4 uCSh;
float cloudShadow(vec2 xy) { return texture2D(uCloudSh, (xy - uCSh.xy) * uCSh.z).r * uCSh.w + (1.0 - uCSh.w); }
`;

  const SKY_V = `attribute vec2 aP; varying vec2 vP; void main() { vP = aP; gl_Position = vec4(aP, 0.99999, 1.0); }`;
  const SKY_F = ENV + `
uniform vec3 uCf, uCr, uCu; uniform vec2 uTan; uniform sampler2D uNoise; uniform float uCirrus, uSunVis;
varying vec2 vP;
void main() {
  vec3 d = normalize(uCf + vP.x * uTan.x * uCr + vP.y * uTan.y * uCu);
  vec3 c = skyCol(d);
  float s = dot(d, uSunDir);
  c += uSunCol * smoothstep(0.99955, 0.99975, s) * 14.0 * uSunVis;
  vec2 q = d.xy / (max(d.z, 0.0) + 0.18) * 0.22 + vec2(uTime * 0.0008, 0.0);
  float ci = texture2D(uNoise, q * vec2(0.5, 1.6)).g * texture2D(uNoise, q * 1.3 + 0.37).r;
  c = mix(c, uSunCol * 0.3 + uSkyHor * 0.95, smoothstep(0.22, 0.55, ci) * uCirrus * smoothstep(0.0, 0.3, d.z) * 0.6);
  gl_FragColor = vec4(tone(c), 1.0);
}`;

  const TER_V = `attribute vec3 aPos; attribute vec3 aNrm; uniform mat4 uVP; uniform vec3 uCam; varying vec3 vW; varying vec3 vN;
void main() { vW = aPos; vN = aNrm; gl_Position = uVP * vec4(aPos - uCam, 1.0); }`;
  const TER_F = ENV + CLOUDSH + `
uniform sampler2D uAlb, uMask, uInfo, uNoise;
uniform float uN, uK, uRwW, uSnow;
uniform vec4 uRw[4]; uniform vec4 uPts[12];
varying vec3 vW; varying vec3 vN;
void main() {
  vec3 rel = vW - uCam; float dist = length(rel);
  vec2 uv = vW.xy / uN;
  float inside = step(0.0, uv.x) * step(0.0, uv.y) * step(uv.x, 1.0) * step(uv.y, 1.0);
  vec2 tuv = uv * uK; vec4 ta = texture2D(uAlb, tuv), tm = texture2D(uMask, tuv), ti = texture2D(uInfo, tuv);
  float nA = texture2D(uNoise, vW.xy * 0.0045).r, nB = texture2D(uNoise, vW.xy * 0.027).g, nC = texture2D(uNoise, vW.xy * 0.085).b, nD = texture2D(uNoise, vW.xy * 0.31).a;
  float fine = 1.0 - smoothstep(110.0, 420.0, dist);
  vec3 n = normalize(vN); vec3 alb; vec4 mk; float sh = 1.0, ao = 1.0, farm = 0.0;
  // the map itself
  vec3 tn = vec3(ti.r * 2.0 - 1.0, ti.g * 2.0 - 1.0, 0.0); tn.z = sqrt(max(0.04, 1.0 - dot(tn.xy, tn.xy)));
  // beyond the map: colours from height and slope
  float rockO = smoothstep(0.82, 0.66, n.z), snowO = smoothstep(uSnow - 12.0, uSnow + 8.0, vW.z + nA * 25.0);
  vec4 mkO = vec4(smoothstep(0.5, 0.6, nA) * (1.0 - rockO) * step(2.5, vW.z), rockO, snowO, smoothstep(2.6, 1.2, vW.z));
  vec3 albO = mix(vec3(0.075, 0.15, 0.04), vec3(0.11, 0.17, 0.05), nB);
  albO = mix(albO, vec3(0.025, 0.06, 0.02), mkO.r); albO = mix(albO, vec3(0.18, 0.17, 0.155), mkO.g); albO = mix(albO, vec3(0.82, 0.85, 0.9), mkO.b); albO = mix(albO, vec3(0.55, 0.48, 0.3), mkO.a);
  if (inside > 0.5) { alb = pow(ta.rgb, vec3(2.2)); farm = ta.a; mk = tm; n = tn; sh = ti.b; ao = ti.a; }
  else { alb = albO; mk = mkO; }
  if (vW.z < -0.3) alb = mix(alb, vec3(0.22, 0.2, 0.13), 0.5);
  // detail
  float grass = (1.0 - mk.r) * (1.0 - mk.g) * (1.0 - mk.b) * (1.0 - mk.a);
  vec3 c = alb * (1.0 + (nA - 0.5) * 0.35 + ((nB - 0.5) * 0.4 + (nC - 0.5) * 0.3) * fine);
  c = mix(c, c * vec3(1.28, 1.1, 0.66), smoothstep(0.55, 0.78, nB * 0.6 + nA * 0.4) * grass * 0.7);
  float can = smoothstep(0.32, 0.72, nD * 0.55 + nC * 0.45);
  c = mix(c, c * mix(0.42, 1.3, can), mk.r);
  float strata = sin(vW.z * 1.25 + nB * 7.0) * 0.5 + 0.5;
  c = mix(c, c * (0.72 + strata * 0.42) * (0.82 + nD * 0.36 * fine), mk.g);
  c = mix(c, c * (0.86 + 0.14 * nD), mk.b);
  c = mix(c, c * (0.9 + 0.1 * sin(dot(vW.xy, vec2(2.3, 1.4)) + nB * 6.0)), mk.a * fine);
  float wet = smoothstep(1.3, 0.25, vW.z) * step(-0.6, vW.z);
  c *= 1.0 - wet * 0.38;
  if (farm > 0.02) {
    float alt = mod(floor(vW.x / 16.0) + floor(vW.y / 16.0), 2.0);
    float row = sin((alt > 0.5 ? vW.x : vW.y) * 3.4) * 0.5 + 0.5;
    c = mix(c, c * (0.78 + row * 0.38), farm * fine);
  }
  // runways and aprons, with markings
  float asph = 0.0;
  for (int k = 0; k < 4; k++) {
    vec4 R = uRw[k]; if (R.w <= 0.0) continue; vec2 d = vW.xy - R.xy; float ca = cos(R.z), sa = sin(R.z);
    float al = d.x * ca + d.y * sa, ac = -d.x * sa + d.y * ca, hl = R.w * 0.5, hw = uRwW * 0.5;
    if (ac > hw - 0.2 && ac < uRwW * 2.2 && al > -R.w * 0.34 && al < R.w * 0.3) {
      float j = step(0.94, fract(al / 3.0)) + step(0.94, fract(ac / 3.0));
      c = vec3(0.2, 0.2, 0.19) * (0.86 + nC * 0.2 + nD * 0.1) * (1.0 - min(j, 1.0) * 0.25 * fine);
      c = mix(c, vec3(0.55, 0.45, 0.08), step(abs(ac - uRwW * 1.32), 0.12) * fine);
      asph = 0.4;
    }
    if (abs(al) < hl && abs(ac) < hw) {
      asph = 1.0;
      c = vec3(0.06, 0.062, 0.068) * (0.82 + nC * 0.3 + nD * 0.15);
      float ends = smoothstep(hl * 0.5, hl * 0.82, abs(al)) * (1.0 - smoothstep(hl * 0.86, hl * 0.97, abs(al)));
      c *= 1.0 - ends * 0.4 * smoothstep(0.4, 0.8, texture2D(uNoise, vec2(al * 0.02, ac * 0.35)).g) * step(abs(ac), hw * 0.55);
      float m = 0.0;
      m += step(hw * 0.86, abs(ac)) * step(abs(ac), hw * 0.93);
      m += step(abs(ac), 0.13) * step(0.5, fract(al / 5.0)) * step(abs(al), hl - 8.0);
      float th = abs(al) - (hl - 4.5);
      m += step(0.0, th) * step(th, 2.6) * step(0.45, fract(ac / 0.72)) * step(abs(ac), hw * 0.8);
      float tz = abs(al) - (hl - 14.0);
      m += step(0.0, tz) * step(tz, 2.2) * step(abs(abs(ac) - hw * 0.42), hw * 0.13);
      c = mix(c, vec3(0.72, 0.72, 0.68), clamp(m, 0.0, 1.0) * 0.92 * (1.0 - smoothstep(180.0, 520.0, dist)));
    }
  }
  // lighting
  float cs = cloudShadow(vW.xy);
  float dif = max(dot(n, uSunDir), 0.0) * sh * cs;
  vec3 amb = mix(uAmbGnd, uAmbSky, n.z * 0.5 + 0.5) * ao * (0.7 + 0.3 * cs);
  vec3 col = c * (uSunCol * dif + amb);
  vec3 V = -rel / max(dist, 0.001), H = normalize(uSunDir + V);
  col += uSunCol * pow(max(dot(n, H), 0.0), 36.0) * (mk.b * 0.22 + wet * 0.35 + asph * 0.06) * sh * cs;
  // capture points and objective areas painted on the ground
  vec3 deco = vec3(0.0); float decoA = 0.0;
  for (int k = 0; k < 12; k++) {
    vec4 p = uPts[k];
    if (p.z > 0.0) {
      float d = length(vW.xy - p.xy), r = p.z, own = mod(p.w, 10.0), dash = step(10.0, p.w);
      vec3 oc = own < 0.5 ? vec3(0.85) : own < 1.5 ? vec3(0.12, 0.42, 1.0) : own < 2.5 ? vec3(1.0, 0.16, 0.12) : vec3(1.0, 0.7, 0.1);
      float ring = 1.0 - smoothstep(0.35, 1.2 + dist * 0.004, abs(d - r));
      ring *= mix(1.0, step(0.5, fract(atan(vW.y - p.y, vW.x - p.x) * 3.0 + uTime * 0.25)), dash);
      float fill = step(d, r) * (0.07 + 0.08 * smoothstep(r * 0.6, r, d));
      float a = max(ring * 0.9, fill);
      if (a > decoA) { deco = oc; decoA = a; }
    }
  }
  col = mix(col, deco * (uSunCol * 0.35 + uAmbSky * 1.6 + 0.25), decoA);
  col = applyFog(col, rel);
  gl_FragColor = vec4(tone(col), 1.0);
}`;

  const WAT_V = `attribute vec3 aPos; uniform mat4 uVP; uniform vec3 uCam; varying vec3 vW;
void main() { vW = aPos; gl_Position = uVP * vec4(aPos - uCam, 1.0); }`;
  const WAT_F = ENV + CLOUDSH + `
uniform sampler2D uHgt, uWave, uInfo; uniform float uN, uK, uRough; uniform vec3 uDeep, uShallow;
varying vec3 vW;
void main() {
  vec3 rel = vW - uCam; float dist = length(rel);
  vec2 uv = vW.xy / uN;
  float inside = step(0.0, uv.x) * step(0.0, uv.y) * step(uv.x, 1.0) * step(uv.y, 1.0);
  vec2 uvc = clamp(uv, 0.0, 1.0); float outD = length(uv - uvc) * uN;
  float hd = texture2D(uHgt, uvc * uK).r * 2.0 - 1.0; float gh = mix(max(sign(hd) * hd * hd * 200.0, -40.0), min(-30.0, max(sign(hd) * hd * hd * 200.0, -40.0)), smoothstep(0.0, 140.0, outD));
  float depth = max(0.0, -gh);
  if (depth < 0.03) discard;
  vec2 w1 = texture2D(uWave, vW.xy * 0.021 + vec2(uTime * 0.008, uTime * 0.004)).rg * 2.0 - 1.0;
  vec2 w2 = texture2D(uWave, vW.xy * 0.067 + vec2(-uTime * 0.013, uTime * 0.01)).rg * 2.0 - 1.0;
  vec2 w3 = texture2D(uWave, vW.xy * 0.23 + vec2(uTime * 0.03, -uTime * 0.021)).rg * 2.0 - 1.0;
  float fade = 1.0 - smoothstep(40.0, 600.0, dist);
  vec3 n = normalize(vec3((w1 * 0.5 + w2 * 0.35 + w3 * 0.3 * fade) * uRough * mix(0.3, 1.0, fade), 1.0));
  vec3 V = -rel / max(dist, 0.001);
  float ndv = max(dot(n, V), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec3 R = reflect(-V, n); R.z = abs(R.z);
  vec3 refl = skyCol(R);
  float sh = mix(1.0, texture2D(uInfo, uv * uK).b, inside), cs = cloudShadow(vW.xy);
  vec3 body = mix(uShallow, uDeep, smoothstep(0.4, 16.0, depth)) * (uSunCol * max(uSunDir.z, 0.05) * sh * cs * 0.55 + uAmbSky);
  vec3 H = normalize(uSunDir + V);
  float nh = max(dot(n, H), 0.0);
  vec3 col = mix(body, refl, fres) + uSunCol * (pow(nh, 420.0) * 7.0 + pow(nh, 60.0) * 0.12) * sh * cs;
  float fz = texture2D(uWave, vW.xy * 0.15 + vec2(uTime * 0.02, 0.0)).b;
  float foam = (1.0 - smoothstep(0.0, 1.3, depth)) * smoothstep(0.45, 0.8, fz + 0.3 * sin(depth * 6.5 - uTime * 1.7));
  foam += (1.0 - smoothstep(0.0, 0.35, depth)) * 0.5;
  foam *= inside;
  col = mix(col, (uSunCol * max(uSunDir.z, 0.15) * sh * cs + uAmbSky) * 0.85, clamp(foam, 0.0, 1.0) * 0.85);
  float alpha = clamp(mix(0.22, 1.0, smoothstep(0.0, 8.0, depth)) + fres * 0.5 + foam, 0.0, 1.0);
  float fa = fogAmt(rel);
  col = mix(col, horizon(V * -1.0), fa);
  gl_FragColor = vec4(tone(col), mix(alpha, 1.0, fa));
}`;

  const AIR_V = `attribute vec3 aPos; attribute vec3 aNrm; attribute vec2 aMP;
uniform mat4 uVP; uniform mat3 uR; uniform vec3 uOff; uniform float uScale, uGear, uOrd;
uniform vec4 uHinge[10]; uniform vec3 uAxis[10]; uniform vec4 uShadow; uniform vec3 uSunDir;
varying vec3 vM, vMN, vN, vRel; varying float vMat;
vec3 rot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
void main() {
  vec3 p = aPos, n = aNrm; float part = aMP.y;
  if (part > 0.5 && part < 9.5 && abs(part - 6.0) > 0.5) { int i = int(part + 0.5); vec4 h = uHinge[i]; vec3 ax = uAxis[i]; p = rot(p - h.xyz, ax, h.w) + h.xyz; n = rot(n, ax, h.w); }
  if (abs(part - 6.0) < 0.5 && uGear < 0.5) p = vec3(0.0);
  if (part > 9.5 && part - 10.0 > uOrd - 0.5) p = vec3(0.0);
  vM = p; vMN = n; vMat = aMP.x;
  vec3 rel = uR * (p * uScale) + uOff;
  vN = uR * n;
  if (uShadow.x > 0.5) { float t = (rel.z - uShadow.y) / uSunDir.z; rel -= uSunDir * t; rel.z = uShadow.y + 0.03; }
  vRel = rel;
  gl_Position = uVP * vec4(rel, 1.0);
}`;
  const AIR_F = ENV + `
uniform vec3 uC0, uC1, uC2, uUnder, uRo, uRm, uRW, uRS, uFE; uniform vec4 uBars; uniform vec2 uFinY;
uniform float uPattern, uEmblem, uFlash, uDmg, uBurn, uDiscA, uShade, uShadowA, uGlassA, uLights;
uniform sampler2D uNoise;
varying vec3 vM, vMN, vN, vRel; varying float vMat;
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float sdStar(vec2 p, float r, float rf) {
  vec2 k1 = vec2(0.809016994, -0.587785252), k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x); p -= 2.0 * max(dot(k1, p), 0.0) * k1; p -= 2.0 * max(dot(k2, p), 0.0) * k2; p.x = abs(p.x); p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float emblem(vec2 p, float id) {
  float d = 1.0;
  if (id < 0.5) d = sdStar(p * vec2(1.0, -1.0), 0.82, 0.42);
  else if (id < 1.5) d = min(length((vec2(abs(p.x), p.y) - vec2(0.42, 0.08)) * vec2(1.0, 2.6)) - 0.48, length(p) - 0.2);
  else if (id < 2.5) d = min(min(seg(p, vec2(0.28, 0.82), vec2(-0.2, 0.04)), seg(p, vec2(-0.2, 0.04), vec2(0.22, 0.02))), seg(p, vec2(0.22, 0.02), vec2(-0.28, -0.82))) - 0.12;
  else if (id < 3.5) d = min(abs(length(p) - 0.56) - 0.11, length(p - vec2(0.08, 0.06)) - 0.2);
  else if (id < 4.5) { vec2 q = p; float base = max(abs(q.x) - 0.62, abs(q.y + 0.32) - 0.2); float sp = max(abs(q.x) - 0.62, q.y - (-0.12 + 0.62 * pow(abs(cos(q.x * 3.9)), 3.0))); d = min(base, max(sp, -(q.y + 0.2))); }
  else d = min(length(p - vec2(0.3, 0.3)) - 0.3, seg(p, vec2(0.3, 0.3), vec2(-0.72, -0.72)) - 0.14 * (1.0 - 0.6 * length(p - vec2(0.3, 0.3))));
  return 1.0 - smoothstep(-0.03, 0.03, d);
}
vec3 roundel(float d) { return d < 0.36 ? uRo * 1.15 : d < 0.7 ? uRm : uRo; }
void main() {
  if (uShadowA > 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.015, uShadowA); return; }
  float m = vMat; vec3 V = normalize(-vRel), N = normalize(vN);
  vec3 base = vec3(0.5); float gloss = 48.0, specK = 0.32, refl = 0.12, alpha = 1.0; vec3 emis = vec3(0.0);
  float n1 = texture2D(uNoise, vM.xy * 0.06 + 0.31).g, n2 = texture2D(uNoise, vM.xy * 0.17 + vec2(0.13, 0.7)).r, n3 = texture2D(uNoise, vM.xy * 0.5 + vM.z * 0.3).b;
  if (m < 0.5) {
    float up = smoothstep(-0.32, 0.28, vMN.z);
    vec3 top = uC0;
    if (uPattern > 0.5 && uPattern < 1.5) top = mix(uC0, uC1, smoothstep(0.49, 0.52, n1 * 0.62 + n2 * 0.38));
    else if (uPattern > 1.5 && uPattern < 2.5) {
      vec2 q1 = mat2(0.8, -0.6, 0.6, 0.8) * vM.xy * 0.44, q2 = mat2(0.31, 0.95, -0.95, 0.31) * vM.xy * 0.57;
      float h = hash2(floor(q1)) + hash2(floor(q2) + 7.0);
      top = h > 1.18 ? uC1 : h > 0.72 ? uC0 : mix(uC0, uC2, 0.45);
    } else if (uPattern > 2.5 && uPattern < 3.5) {
      float ay = abs(vM.y);
      float s = max(step(ay, 0.1), step(abs(ay - 0.2), 0.035)) * step(0.2, vMN.z) * step(ay, 0.9);
      float band = step(abs(ay - uRW.y - uRW.z * 2.1), uRW.z * 0.4) * step(0.9, ay);
      top = mix(top, uC2, max(s, band));
    }
    base = mix(uUnder, top, up);
    if (uPattern > 3.5) { gloss = 160.0; specK = 1.1; refl = 0.55; }
    else if (uPattern < 0.5) { gloss = 90.0; specK = 0.55; refl = 0.22; }
    // panel lines and rivet rows
    float pl = (1.0 - smoothstep(0.0, 0.02, abs(fract(vM.x * 0.62) - 0.5) - 0.475)) * step(abs(vM.y), 0.9);
    float pw = (1.0 - smoothstep(0.0, 0.02, abs(fract(abs(vM.y) * 0.55) - 0.5) - 0.475)) * step(0.9, abs(vM.y));
    base *= 1.0 - 0.14 * max(pl, pw);
    // markings
    float dw = length(vec2(vM.x - uRW.x, abs(vM.y) - uRW.y)) / uRW.z;
    if (dw < 1.0 && abs(vMN.z) > 0.35) base = roundel(dw);
    float ds = length(vec2(vM.x - uRS.x, vM.z - uRS.y)) / uRS.z;
    if (ds < 1.0 && abs(vMN.y) > 0.4 && abs(vM.y) < 1.4) base = roundel(ds);
    vec2 fe = vec2(vM.x - uFE.x, vM.z - uFE.y) / uFE.z;
    float onFin = step(0.5, abs(vMN.y)) * (uFinY.x > 0.5 ? step(abs(abs(vM.y) - uFinY.y), 0.35) : step(abs(vM.y), 0.3));
    if (onFin > 0.5) {
      if (length(fe) < 1.0) base = mix(mix(uC2, uC0, 0.12), uRo, emblem(fe * vec2(-sign(vM.y + 0.0001), 1.0) * 1.12, uEmblem));
      if (fe.y > 1.25) base = uC2;
    }
    // oil streaks under the engine and soot behind the exhaust stacks
    base *= 1.0 - smoothstep(0.62, 0.9, n3) * 0.22 * (1.0 - up);
    if (uDmg > 0.0) base *= 1.0 - smoothstep(0.85 - uDmg * 0.6, 1.0 - uDmg * 0.5, n2 * 0.6 + n3 * 0.4) * 0.85;
  } else if (m < 1.5) {
    float bar = min(min(abs(vM.x - uBars.x), abs(vM.x - uBars.y)), abs(vM.x - uBars.z));
    base = vec3(0.015, 0.02, 0.028); gloss = 400.0; specK = 1.6; refl = 0.95;
    alpha = uGlassA;
    if (bar < 0.04 || abs(vM.y) < 0.025 && vM.z > 0.0 && vM.x < uBars.y) { base = uC0 * 0.9; alpha = 1.0; refl = 0.15; gloss = 40.0; }
  } else if (m < 2.5) { base = vec3(0.03, 0.032, 0.035); gloss = 70.0; specK = 0.6; refl = 0.25; }
  else if (m < 3.5) { base = uC2; gloss = 90.0; specK = 0.7; refl = 0.25; }
  else if (m < 4.5) { base = vec3(0.3, 0.0, 0.0); emis = vec3(2.2, 0.08, 0.05) * uLights; }
  else if (m < 5.5) { base = vec3(0.0, 0.3, 0.05); emis = vec3(0.08, 2.2, 0.4) * uLights; }
  else if (m < 6.5) { base = vec3(0.6); emis = vec3(1.6) * uLights; }
  else if (m < 7.5) { base = vec3(0.018); gloss = 10.0; specK = 0.05; refl = 0.02; }
  else if (m < 8.95) {
    float r = (m - 8.0) / 0.9;
    base = r > 0.86 ? uC2 * 0.7 : vec3(0.02);
    alpha = uDiscA * (0.18 + 0.55 * smoothstep(0.55, 1.0, r)) * (0.75 + 0.25 * sin(r * 46.0));
    N = dot(N, V) < 0.0 ? -N : N;
  }
  else if (m < 9.5) { base = vec3(0.02); emis = mix(vec3(0.9, 0.3, 0.08), vec3(1.0, 0.8, 0.55), uBurn) * (0.25 + 3.2 * uBurn); }
  else if (m < 10.5) { base = vec3(0.09, 0.1, 0.075); gloss = 30.0; }
  else if (m < 11.5) { base = vec3(0.1, 0.08, 0.05); gloss = 20.0; }
  else if (m < 12.5) { base = vec3(0.02, 0.015, 0.012); specK = 0.1; }
  else { base = vec3(0.004); specK = 0.0; refl = 0.0; }
  float ndl = dot(N, uSunDir);
  float dif = max(ndl, 0.0) * uShade;
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N, H), 0.0), gloss) * specK * uShade * step(0.0, ndl);
  float fres = pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 R = reflect(-V, N);
  vec3 env = R.z > 0.0 ? skyCol(R) : mix(uAmbGnd * 1.4, horizon(vec3(R.xy, 0.0)) * 0.7, exp(R.z * 5.0));
  vec3 amb = mix(uAmbGnd, uAmbSky, N.z * 0.5 + 0.5);
  vec3 col = base * (uSunCol * dif + amb) + uSunCol * spec + env * refl * (0.06 + 0.94 * fres);
  col = mix(col, vec3(3.0, 2.6, 1.9), uFlash) + emis;
  col = applyFog(col, vRel);
  gl_FragColor = vec4(tone(col), alpha);
}`;

  const LIT_V = `attribute vec3 aPos; attribute vec3 aNrm; attribute vec3 aCol; attribute vec4 aAux;
uniform mat4 uVP; uniform mat3 uR; uniform vec3 uOff, uCam; uniform float uScale, uTime;
varying vec3 vRel, vN, vCol, vW; varying vec4 vAux;
void main() {
  vec3 p = aPos;
  if (aAux.x > 3.5 && aAux.x < 4.5) { float u = aAux.y; p.y += sin(uTime * 5.0 - u * 6.0) * 0.4 * u; p.x -= abs(sin(uTime * 3.0 - u * 4.0)) * 0.12 * u; }
  vec3 rel = uR * (p * uScale) + uOff;
  vRel = rel; vW = rel + uCam; vN = uR * aNrm; vCol = aCol; vAux = aAux;
  gl_Position = uVP * vec4(rel, 1.0);
}`;
  const LIT_F = ENV + CLOUDSH + `
uniform sampler2D uInfo; uniform float uN, uK, uNight, uUseSh; uniform vec3 uTeam;
varying vec3 vRel, vN, vCol, vW; varying vec4 vAux;
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 N = normalize(vN); vec3 c = vCol; float k = vAux.x; vec3 emis = vec3(0.0);
  float gloss = 20.0, specK = 0.1;
  if (k > 0.5 && k < 1.5) c *= uTeam;
  if (k > 3.5 && k < 4.5) c = uTeam;
  if (k > 4.5) { gl_FragColor = vec4(tone(applyFog(c, vRel)), 1.0); return; }
  if (k > 1.5 && k < 2.5 && abs(N.z) < 0.5) {
    vec2 t = normalize(vec2(-N.y, N.x));
    float u = dot(vW.xy, t) / 1.15, v = (vW.z - vAux.y) / 1.05;
    float w = step(0.26, fract(u)) * step(fract(u), 0.74) * step(0.32, fract(v)) * step(fract(v), 0.76) * step(0.6, vW.z - vAux.y);
    vec3 R = reflect(normalize(vRel), N);
    c = mix(c, vec3(0.03, 0.045, 0.06) + skyCol(R) * 0.12, w);
    emis = vec3(1.0, 0.72, 0.38) * w * step(0.62, hash2(floor(vec2(u, v)) + floor(vW.xy * 0.1))) * uNight * 0.9;
    specK = 0.2 + w * 0.8; gloss = 20.0 + w * 160.0;
  }
  vec2 uv = vW.xy / uN;
  float inside = step(0.0, uv.x) * step(0.0, uv.y) * step(uv.x, 1.0) * step(uv.y, 1.0);
  float sh = mix(1.0, texture2D(uInfo, uv * uK).b, inside * uUseSh) * cloudShadow(vW.xy);
  float dif = max(dot(N, uSunDir), 0.0) * sh;
  vec3 amb = mix(uAmbGnd, uAmbSky, N.z * 0.5 + 0.5);
  vec3 V = normalize(-vRel), H = normalize(uSunDir + V);
  vec3 col = c * (uSunCol * dif + amb) + uSunCol * pow(max(dot(N, H), 0.0), gloss) * specK * sh * step(0.0, dot(N, uSunDir)) + emis;
  gl_FragColor = vec4(tone(applyFog(col, vRel)), 1.0);
}`;

  const TREE_V = `attribute vec3 aPos; attribute vec3 aNrm; attribute vec3 aCol; attribute vec4 aI; attribute vec2 aJ;
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime, uTreeFar;
varying vec3 vRel, vN, vCol; varying vec2 vB; varying float vH;
void main() {
  float c = cos(aJ.x), s = sin(aJ.x);
  float dist = length(aI.xyz - uCam);
  float k = aI.w * (1.0 - smoothstep(uTreeFar * 0.8, uTreeFar, dist));
  vec3 p = vec3(c * aPos.x - s * aPos.y, s * aPos.x + c * aPos.y, aPos.z) * k;
  p.xy += vec2(sin(uTime * 1.3 + aI.x * 0.7), cos(uTime * 1.1 + aI.y * 0.6)) * 0.03 * p.z * p.z;
  vec3 rel = aI.xyz + p - uCam;
  vRel = rel; vN = vec3(c * aNrm.x - s * aNrm.y, s * aNrm.x + c * aNrm.y, aNrm.z);
  vCol = aCol * (0.75 + 0.5 * aJ.y); vB = aI.xy; vH = aPos.z / 2.6;
  gl_Position = uVP * vec4(rel, 1.0);
}`;
  const TREE_F = ENV + CLOUDSH + `
uniform sampler2D uInfo; uniform float uN, uK;
varying vec3 vRel, vN, vCol; varying vec2 vB; varying float vH;
void main() {
  vec3 N = normalize(vN);
  float sh = texture2D(uInfo, vB / uN * uK).b;
  sh = mix(sh, 1.0, smoothstep(0.4, 1.0, vH) * 0.5) * cloudShadow(vB);
  float dif = clamp(dot(N, uSunDir) * 0.65 + 0.35, 0.0, 1.0) * sh;
  vec3 amb = mix(uAmbGnd, uAmbSky, N.z * 0.5 + 0.5) * (0.55 + 0.45 * clamp(vH, 0.0, 1.0));
  vec3 col = vCol * (uSunCol * dif * 0.85 + amb);
  gl_FragColor = vec4(tone(applyFog(col, vRel)), 1.0);
}`;

  const PART_V = ENV + `attribute vec3 aPos; attribute vec2 aUV; attribute vec4 aCol; uniform mat4 uVP;
varying vec2 vUV; varying vec4 vCol; varying float vFog; varying vec3 vFogC;
void main() { vec3 rel = aPos - uCam; vUV = aUV; vCol = aCol; vFog = fogAmt(rel); vFogC = horizon(normalize(rel)); gl_Position = uVP * vec4(rel, 1.0); }`;
  const PART_F = ENV + `uniform sampler2D uTex; uniform float uAdd;
varying vec2 vUV; varying vec4 vCol; varying float vFog; varying vec3 vFogC;
void main() {
  vec4 t = texture2D(uTex, vUV);
  if (uAdd > 0.5) { gl_FragColor = vec4(vCol.rgb * t.rgb * t.a * vCol.a * (1.0 - vFog), 1.0); return; }
  vec3 c = mix(vCol.rgb * t.rgb, vFogC, vFog);
  gl_FragColor = vec4(tone(c), t.a * vCol.a);
}`;

  const FLOOR_V = `attribute vec3 aPos; uniform mat4 uVP; uniform vec3 uCam; varying vec3 vW; void main() { vW = aPos; gl_Position = uVP * vec4(aPos - uCam, 1.0); }`;
  const FLOOR_F = ENV + `uniform sampler2D uNoise; uniform vec4 uLamp[3]; uniform vec3 uRing; uniform float uFloorA;
varying vec3 vW;
void main() {
  vec2 p = vW.xy;
  float n = texture2D(uNoise, p * 0.06).g * 0.6 + texture2D(uNoise, p * 0.35).b * 0.4;
  vec3 c = vec3(0.05, 0.052, 0.055) * (0.8 + n * 0.4);
  float j = (1.0 - smoothstep(0.0, 0.03, abs(fract(p.x / 4.0) - 0.5) - 0.47)) + (1.0 - smoothstep(0.0, 0.03, abs(fract(p.y / 4.0) - 0.5) - 0.47));
  c *= 1.0 - min(j, 1.0) * 0.35;
  float r = length(p);
  float ring = 1.0 - smoothstep(0.0, 0.06, abs(r - 8.0) - 0.08);
  float ring2 = 1.0 - smoothstep(0.0, 0.04, abs(r - 8.6) - 0.03);
  float stripes = step(0.5, fract(atan(p.y, p.x) * 6.0)) * (1.0 - smoothstep(0.0, 0.05, abs(r - 9.3) - 0.18));
  c = mix(c, uRing, max(max(ring, ring2 * 0.7), stripes * 0.8));
  vec3 light = uAmbSky * 0.8;
  for (int i = 0; i < 3; i++) { vec2 d = p - uLamp[i].xy; light += uSunCol * uLamp[i].z * exp(-dot(d, d) / (uLamp[i].w * uLamp[i].w)); }
  vec3 col = c * light;
  vec3 V = normalize(uCam - vW);
  float fres = pow(1.0 - max(V.z, 0.0), 4.0);
  float fade = 1.0 - smoothstep(14.0, 26.0, r);
  gl_FragColor = vec4(tone(col + uSkyHor * fres * 0.15), mix(uFloorA, 1.0, fres * 0.6) * fade + (1.0 - fade));
}`;

  /* ---------- GL core shared by the battle view and the hangar viewer ---------- */
  function Core(gl) {
    const C = { gl, progs: {}, buffers: {}, enabled: [] };
    C.inst = gl.getExtension("ANGLE_instanced_arrays");
    function compile(type, src) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error("Shader: " + gl.getShaderInfoLog(s));
      return s;
    }
    C.prog = function (name, vs, fs) {
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, HEAD_V + vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, HEAD_F + fs)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("Link " + name + ": " + gl.getProgramInfoLog(p));
      const P = { p, a: {}, u: {}, name };
      const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES);
      for (let i = 0; i < na; i++) { const info = gl.getActiveAttrib(p, i); P.a[info.name] = gl.getAttribLocation(p, info.name); }
      const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < nu; i++) { const info = gl.getActiveUniform(p, i); P.u[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, info.name); }
      C.progs[name] = P;
      return P;
    };
    C.use = (P) => { if (C.cur !== P) { gl.useProgram(P.p); C.cur = P; } return P; };
    C.u1 = (P, n, v) => { if (P.u[n]) gl.uniform1f(P.u[n], v); };
    C.u2 = (P, n, a, b) => { if (P.u[n]) gl.uniform2f(P.u[n], a, b); };
    C.u3 = (P, n, v) => { if (P.u[n]) gl.uniform3f(P.u[n], v[0], v[1], v[2]); };
    C.u4 = (P, n, a, b, c, d) => { if (P.u[n]) gl.uniform4f(P.u[n], a, b, c, d); };
    C.u4v = (P, n, arr) => { if (P.u[n]) gl.uniform4fv(P.u[n], arr); };
    C.u3v = (P, n, arr) => { if (P.u[n]) gl.uniform3fv(P.u[n], arr); };
    C.m3 = (P, n, m) => { if (P.u[n]) gl.uniformMatrix3fv(P.u[n], false, m); };
    C.m4 = (P, n, m) => { if (P.u[n]) gl.uniformMatrix4fv(P.u[n], false, m); };
    C.tex = (P, n, unit, t) => { if (!P.u[n]) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(P.u[n], unit); };
    C.buffer = (data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); return b; };
    C.ibuffer = (data) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data, gl.STATIC_DRAW); return b; };
    /** Bind attributes: list of [name, size, offset(floats)], stride in floats. Others are disabled. */
    C.attrs = function (P, buf, stride, list, inst) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const want = [];
      list.forEach(([name, size, off]) => {
        const loc = P.a[name]; if (loc == null || loc < 0) return;
        gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4);
        if (C.inst) C.inst.vertexAttribDivisorANGLE(loc, inst ? 1 : 0);
        want.push(loc);
      });
      return want;
    };
    C.only = function (locs) {
      for (let i = 0; i < 8; i++) if (C.enabled[i] && !locs.includes(i)) { gl.disableVertexAttribArray(i); C.enabled[i] = false; }
      locs.forEach((l) => (C.enabled[l] = true));
    };
    C.texture = function (w, h, data, o) {
      o = o || {};
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      const fmt = o.format || gl.RGBA;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, fmt, gl.UNSIGNED_BYTE, data);
      const wrap = o.clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (o.mip !== false) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      if (C.aniso && o.aniso) gl.texParameterf(gl.TEXTURE_2D, C.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, C.anisoMax));
      return t;
    };
    C.aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    if (C.aniso) C.anisoMax = gl.getParameter(C.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);

    // programs
    C.prog("sky", SKY_V, SKY_F); C.prog("ter", TER_V, TER_F); C.prog("wat", WAT_V, WAT_F); C.prog("air", AIR_V, AIR_F);
    C.prog("lit", LIT_V, LIT_F); C.prog("part", PART_V, PART_F);
    if (C.inst) C.prog("tree", TREE_V, TREE_F);
    // shared textures
    const nz = noiseData(), wv = waveData(), at = atlasData();
    C.noise = C.texture(nz.S, nz.S, nz.o); C.wave = C.texture(wv.S, wv.S, wv.o); C.atlas = C.texture(at.W, at.H, at.o, { clamp: true });
    C.white = C.texture(1, 1, new Uint8Array([255, 255, 255, 255]), { mip: false, clamp: true });
    C.fsTri = C.buffer(new Float32Array([-1, -1, 3, -1, -1, 3]));
    // quads for particles
    const MAXQ = 4000, idx = new Uint16Array(MAXQ * 6);
    for (let i = 0; i < MAXQ; i++) { idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
    C.quadIdx = C.ibuffer(idx); C.MAXQ = MAXQ;
    C.partBuf = gl.createBuffer(); C.partArr = new Float32Array(MAXQ * 4 * 9);
    // meshes
    C.acMesh = {}; C.unitMesh = {};
    C.aircraftMesh = (shape) => { if (!C.acMesh[shape]) { const m = Models.aircraft(shape); C.acMesh[shape] = { m, buf: C.buffer(m.data) }; } return C.acMesh[shape]; };
    C.litMesh = (key, make) => { if (!C.unitMesh[key]) { const m = make(); C.unitMesh[key] = { m, buf: C.buffer(m.data) }; } return C.unitMesh[key]; };
    C.env = function (P, E) {
      C.use(P);
      C.u3(P, "uSunDir", E.sunDir); C.u3(P, "uSunCol", E.sunCol); C.u3(P, "uSkyTop", E.top); C.u3(P, "uSkyHor", E.hor);
      C.u3(P, "uAmbSky", E.ambSky); C.u3(P, "uAmbGnd", E.ambGnd); C.u3(P, "uCam", E.cam);
      C.u1(P, "uFogDen", E.fogDen); C.u1(P, "uFogH", E.fogH); C.u1(P, "uFar", E.far); C.u1(P, "uTime", E.time); C.u1(P, "uExpo", E.expo);
      if (E.vp) C.m4(P, "uVP", E.vp);
      if (E.csh) { C.tex(P, "uCloudSh", 6, E.csh); C.u4(P, "uCSh", E.cshO[0], E.cshO[1], E.cshO[2], E.cshO[3]); }
    };
    const hinge = new Float32Array(40), axis = new Float32Array(30);
    /**
     * Draw one aircraft. o: { mesh, pos (camera-relative), A (axes), colors {c0,c1,c2,under,ro,rm}, pattern, emblem,
     * ail, elev, rud, prop, gear, ord, flash, dmg, burn, shade, lights, disc, pass: "opaque" | "glass" | "shadow", shadowZ, shadowA }
     */
    C.drawAircraft = function (E, o) {
      const P = C.progs.air, m = o.mesh.m;
      C.use(P);
      C.m3(P, "uR", rotMat(o.A)); C.u3(P, "uOff", o.pos); C.u1(P, "uScale", o.scale || SCALE_AC);
      hinge.fill(0); axis.fill(0);
      const set = (i, ang) => { const h = m.hinges[i]; if (!h) return; hinge[i * 4] = h.p[0]; hinge[i * 4 + 1] = h.p[1]; hinge[i * 4 + 2] = h.p[2]; hinge[i * 4 + 3] = ang; axis[i * 3] = h.axis[0]; axis[i * 3 + 1] = h.axis[1]; axis[i * 3 + 2] = h.axis[2]; };
      set(1, o.ail || 0); set(2, o.ail || 0); set(3, -(o.elev || 0)); set(8, o.elev || 0); set(4, -(o.rud || 0)); set(9, -(o.rud || 0)); set(5, o.prop || 0); set(7, -(o.prop || 0));
      C.u4v(P, "uHinge", hinge); C.u3v(P, "uAxis", axis);
      C.u1(P, "uGear", o.gear ? 1 : 0); C.u1(P, "uOrd", o.ord == null ? 99 : o.ord);
      const col = o.colors;
      C.u3(P, "uC0", col.c0); C.u3(P, "uC1", col.c1); C.u3(P, "uC2", col.c2); C.u3(P, "uUnder", col.under); C.u3(P, "uRo", col.ro); C.u3(P, "uRm", col.rm);
      C.u1(P, "uPattern", o.pattern || 0); C.u1(P, "uEmblem", o.emblem || 0);
      C.u3(P, "uRW", m.marks.wing); C.u3(P, "uRS", m.marks.side); C.u3(P, "uFE", m.marks.fin); C.u2(P, "uFinY", m.marks.twinFin ? 1 : 0, m.marks.finY);
      C.u4(P, "uBars", m.bars[0], m.bars[1], m.bars[2], 0);
      C.u1(P, "uFlash", o.flash || 0); C.u1(P, "uDmg", o.dmg || 0); C.u1(P, "uBurn", o.burn || 0); C.u1(P, "uShade", o.shade == null ? 1 : o.shade); C.u1(P, "uLights", o.lights == null ? 1 : o.lights);
      C.u1(P, "uDiscA", o.disc == null ? 0.5 : o.disc); C.u1(P, "uGlassA", 0.55);
      C.tex(P, "uNoise", 0, C.noise);
      C.only(C.attrs(P, o.mesh.buf, 8, [["aPos", 3, 0], ["aNrm", 3, 3], ["aMP", 2, 6]]));
      if (o.pass === "shadow") {
        C.u4(P, "uShadow", 1, o.shadowZ, 0, 0); C.u1(P, "uShadowA", o.shadowA);
        gl.drawArrays(gl.TRIANGLES, 0, m.opaqueCount);
        C.u4(P, "uShadow", 0, 0, 0, 0); C.u1(P, "uShadowA", 0);
        return;
      }
      C.u4(P, "uShadow", 0, 0, 0, 0); C.u1(P, "uShadowA", 0);
      if (o.pass === "glass") { gl.drawArrays(gl.TRIANGLES, m.glassStart, m.glassCount); if (m.discCount && o.disc > 0.01) gl.drawArrays(gl.TRIANGLES, m.discStart, m.discCount); }
      else gl.drawArrays(gl.TRIANGLES, 0, m.opaqueCount);
    };
    C.drawLit = function (E, mesh, R9, off, scale, team, opts) {
      const P = C.progs.lit; C.use(P);
      C.m3(P, "uR", R9); C.u3(P, "uOff", off); C.u1(P, "uScale", scale); C.u3(P, "uTeam", team || [1, 1, 1]);
      C.u1(P, "uUseSh", opts && opts.noSh ? 0 : 1);
      C.only(C.attrs(P, mesh.buf, 13, [["aPos", 3, 0], ["aNrm", 3, 3], ["aCol", 3, 6], ["aAux", 4, 9]]));
      gl.drawArrays(gl.TRIANGLES, 0, mesh.m.count);
    };
    /** Particles: quads already expanded into C.partArr (9 floats per vertex). */
    C.drawParticles = function (E, nq, add) {
      if (!nq) return;
      const P = C.progs.part; C.use(P);
      C.u1(P, "uAdd", add ? 1 : 0); C.tex(P, "uTex", 0, C.atlas);
      gl.bindBuffer(gl.ARRAY_BUFFER, C.partBuf);
      gl.bufferData(gl.ARRAY_BUFFER, C.partArr.subarray(0, nq * 36), gl.STREAM_DRAW);
      C.only(C.attrs(P, C.partBuf, 9, [["aPos", 3, 0], ["aUV", 2, 3], ["aCol", 4, 5]]));
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, C.quadIdx);
      gl.drawElements(gl.TRIANGLES, nq * 6, gl.UNSIGNED_SHORT, 0);
    };
    return C;
  }

  /** Expand a camera-facing quad into the particle array. */
  function quad(arr, q, x, y, z, s, A, tile, r, g, b, a, rot, sx, sy) {
    const o = q * 36, cr = Math.cos(rot || 0), sr = Math.sin(rot || 0);
    const hx = s * (sx || 1), hy = s * (sy || 1);
    const rx = (A.r[0] * cr + A.u[0] * sr) * hx, ry = (A.r[1] * cr + A.u[1] * sr) * hx, rz = (A.r[2] * cr + A.u[2] * sr) * hx;
    const ux = (-A.r[0] * sr + A.u[0] * cr) * hy, uy = (-A.r[1] * sr + A.u[1] * cr) * hy, uz = (-A.r[2] * sr + A.u[2] * cr) * hy;
    const u0 = (tile % 4) * 0.25 + 0.002, v0 = Math.floor(tile / 4) * 0.5 + 0.004, u1 = u0 + 0.246, v1 = v0 + 0.492;
    const P = [[-1, -1, u0, v1], [1, -1, u1, v1], [1, 1, u1, v0], [-1, 1, u0, v0]];
    for (let k = 0; k < 4; k++) {
      const p = P[k], i = o + k * 9;
      arr[i] = x + rx * p[0] + ux * p[1]; arr[i + 1] = y + ry * p[0] + uy * p[1]; arr[i + 2] = z + rz * p[0] + uz * p[1];
      arr[i + 3] = p[2]; arr[i + 4] = p[3]; arr[i + 5] = r; arr[i + 6] = g; arr[i + 7] = b; arr[i + 8] = a;
    }
  }
  /** A quad stretched between two points (tracers, streaks), facing the camera. */
  function streak(arr, q, ax, ay, az, bx, by, bz, w, cam, tile, r, g, b, a, a2) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const vx = (ax + bx) / 2 - cam[0], vy = (ay + by) / 2 - cam[1], vz = (az + bz) / 2 - cam[2];
    let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx;
    const l = Math.hypot(sx, sy, sz) || 1; sx = (sx / l) * w; sy = (sy / l) * w; sz = (sz / l) * w;
    const o = q * 36, u0 = (tile % 4) * 0.25 + 0.002, v0 = Math.floor(tile / 4) * 0.5 + 0.004, u1 = u0 + 0.246, v1 = v0 + 0.492;
    const V = [[ax - sx, ay - sy, az - sz, u0, v1, a2 == null ? a : a2], [bx - sx, by - sy, bz - sz, u1, v1, a], [bx + sx, by + sy, bz + sz, u1, v0, a], [ax + sx, ay + sy, az + sz, u0, v0, a2 == null ? a : a2]];
    for (let k = 0; k < 4; k++) { const p = V[k], i = o + k * 9; arr[i] = p[0]; arr[i + 1] = p[1]; arr[i + 2] = p[2]; arr[i + 3] = p[3]; arr[i + 4] = p[4]; arr[i + 5] = r; arr[i + 6] = g; arr[i + 7] = b; arr[i + 8] = p[5]; }
  }

  /* ---------- Paint schemes for the shader ---------- */
  const PATTERN = { plain: 0, camo: 1, splinter: 2, stripes: 3, metallic: 4 };
  const EMBLEM_IDS = ["star", "wing", "bolt", "hawk", "crown", "comet"];
  const ROUNDEL = { blue: { ro: lin("#0d2a6e"), rm: lin("#eeeeee") }, red: { ro: lin("#8e1410"), rm: lin("#e8b22a") } };
  function scheme(c, pattern, team) {
    const c0 = lin(c[0]), c1 = lin(c[1]), c2 = lin(c[2]);
    const under = pattern === "metallic" ? scl(c0, 0.78) : (c[0] === "#262b38" ? c1 : mixv(c0, lin("#a9b4bb"), 0.55));
    const R = ROUNDEL[team] || ROUNDEL.blue;
    return { c0, c1, c2, under, ro: R.ro, rm: R.rm };
  }
  const AI_SCHEMES = {
    blue: { c: ["#8d9aa6", "#6b7886", "#e8eef3"], pattern: "plain", emblem: "wing" },
    red: { c: ["#6e3a33", "#3c2420", "#d9b25a"], pattern: "splinter", emblem: "bolt" },
  };

  /* ---------- Environment (sky, sun, fog) for a time of day and weather ---------- */
  function environment(time, weatherId) {
    const T = TIMES[time] || TIMES.day, W = WEATHER[weatherId] || WEATHER.fair;
    const el = (T.el * Math.PI) / 180, sunDir = [Math.cos(el) * Math.cos(T.az), Math.cos(el) * Math.sin(T.az), Math.sin(el)];
    let top = lin(T.top), hor = lin(T.hor);
    const grey = [0.5, 0.52, 0.55];
    top = mixv(top, scl(hor, 0.75), W.haze * 0.8); hor = mixv(hor, mixv(grey, hor, 0.4), W.haze * 0.8);
    if (W.low) { top = mixv(top, scl(grey, 0.62), 0.75); hor = mixv(hor, scl(grey, 0.92), 0.7); }
    const si = T.si * W.sun, sunCol = scl(T.sun, si);
    const ambK = T.amb * (W.low ? 1.25 : 1);
    const ambSky = scl(mixv(top, hor, 0.45), ambK), ambGnd = scl([0.3, 0.27, 0.2], 0.12 * T.si * (0.4 + 0.6 * W.sun));
    return {
      time, weather: weatherId in WEATHER ? weatherId : "fair", W, T, sunDir, sunCol, top, hor, ambSky, ambGnd, expo: T.expo * (W.low ? 1.18 : 1),
      fogDen: 0.0008 * W.fog * (time === "dusk" ? 1.15 : 1), fogH: 150, deep: scl(lin("#0b3350"), 1), shallow: lin("#2a8f90"), rough: W.rough,
      cloudLit: mixv(scl(T.sun, si * 0.75), [1, 1, 1], 0.25), cloudDark: mixv(scl(ambSky, 1.1), [0.25, 0.27, 0.3], W.low ? 0.35 : 0.1),
      lights: time === "dusk" || W.low ? 1 : 0.35, night: time === "dusk" ? 1 : W.low ? 0.4 : 0,
    };
  }

  /* ================= The battle renderer ================= */
  function create(overlay, world, opts) {
    opts = opts || {};
    if (typeof document === "undefined") return null;
    const glc = document.createElement("canvas");
    glc.className = "agc-canvas agc-gl"; glc.setAttribute("aria-hidden", "true");
    const q0 = QUALITY[opts.quality] || QUALITY.medium;
    const attrs = { antialias: q0.aa, alpha: false, depth: true, stencil: true, powerPreference: "high-performance", preserveDrawingBuffer: false };
    let gl = null;
    try { gl = glc.getContext("webgl", attrs) || glc.getContext("experimental-webgl", attrs); } catch (e) { gl = null; }
    if (!gl) return null;
    let C;
    try { C = Core(gl); } catch (e) { if (root.console) console.warn("WebGL renderer unavailable:", e.message); return null; }
    overlay.parentNode.insertBefore(glc, overlay);
    const ctx = overlay.getContext("2d");
    const N = world.N, TN = Math.pow(2, Math.ceil(Math.log2(N))), townsS = townScale(world.towns);
    const R = { canvas: overlay, ctx, glCanvas: glc, world, q: null, scale: 1, gl: true, time: 0, weather: opts.weather || "fair" };
    let Q = q0, rs = q0.scale, E = environment(world.def.time, R.weather), frameNo = 0, lost = false, wantResize = false;
    R.weatherName = E.W.name;
    glc.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; }, false);

    /* ----- terrain data ----- */
    const mat = world.mat, h = world.h, hr = world.hr;
    const T = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) T[i] = mat[i] === 0 ? Math.max(h[i], -40) : mat[i] === 3 ? Math.max(h[i], 0) : hr[i];
    const tAt = (x, y) => { const xi = clamp(Math.round(x), 0, N - 1), yi = clamp(Math.round(y), 0, N - 1); return T[yi * N + xi]; };
    let maxH = 0;
    for (let i = 0; i < N * N; i++) if (T[i] > maxH) maxH = T[i];
    // smooth value noise for the land beyond the map
    const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + world.def.seed * 13; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy); const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; };
    function hAt(x, y) {
      if (x >= 0 && y >= 0 && x <= N - 1 && y <= N - 1) {
        const xi = Math.floor(x), yi = Math.floor(y);
        if (xi >= N - 1 || yi >= N - 1) return tAt(x, y);
        const fx = x - xi, fy = y - yi, i = yi * N + xi;
        return (T[i] * (1 - fx) + T[i + 1] * fx) * (1 - fy) + (T[i + N] * (1 - fx) + T[i + N + 1] * fx) * fy;
      }
      const cx = clamp(x, 0, N - 1), cy = clamp(y, 0, N - 1), e = tAt(cx, cy), d = Math.hypot(x - cx, y - cy);
      const n = vn(x * 0.006, y * 0.006) * 0.65 + vn(x * 0.021, y * 0.021) * 0.35;
      const fall = Math.exp(-d / 300);
      let v = Math.max(e, 0) * fall * (0.55 + 0.9 * n) + (n - 0.5) * 34 * (1 - fall) - d * 0.02;
      if (e < 0) v = Math.min(v, e - d * 0.03);
      return Math.max(v, -40);
    }
    R.heightAt = hAt;

    // textures: colour (+ farmland in alpha), material masks, normals/shadow/occlusion, height for the water
    const alb = new Uint8Array(world.alb.buffer.slice(0));
    {
      // the road mask is wide enough to read on the 2D map; in 3D keep a narrow, darker carriageway and give the verges
      // the colour of the nearest ground beside the road (two-pass chamfer transform carrying the source texel)
      const rm = world.roadMask, D = new Float32Array(N * N), src = new Int32Array(N * N);
      for (let i = 0; i < N * N; i++) { D[i] = rm[i] ? 1e9 : 0; src[i] = i; }
      const relax = (i, j, w) => { if (D[j] + w < D[i]) { D[i] = D[j] + w; src[i] = src[j]; } };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!D[i]) continue; if (x > 0) relax(i, i - 1, 1); if (y > 0) { relax(i, i - N, 1); if (x > 0) relax(i, i - N - 1, 1.41); if (x < N - 1) relax(i, i - N + 1, 1.41); } }
      for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) { const i = y * N + x; if (!D[i]) continue; if (x < N - 1) relax(i, i + 1, 1); if (y < N - 1) { relax(i, i + N, 1); if (x < N - 1) relax(i, i + N + 1, 1.41); if (x > 0) relax(i, i + N - 1, 1.41); } }
      for (let i = 0; i < N * N; i++) {
        if (!rm[i] || mat[i] !== 6) continue;
        if (D[i] < 3.2 && D[i] < 1e8) { const j = src[i]; for (let c = 0; c < 3; c++) alb[i * 4 + c] = alb[j * 4 + c]; }
        else { alb[i * 4] = 98; alb[i * 4 + 1] = 93; alb[i * 4 + 2] = 84; }
      }
    }
    const mask = new Uint8Array(N * N * 4), info = new Uint8Array(N * N * 4), hgt = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const m = mat[i];
      alb[i * 4 + 3] = m === 7 ? 255 : 0;
      mask[i * 4] = m === 3 ? 255 : 0; mask[i * 4 + 1] = m === 4 ? 255 : 0; mask[i * 4 + 2] = m === 5 ? 255 : 0; mask[i * 4 + 3] = m === 1 ? 255 : 0;
      hgt[i] = clamp((0.5 + Math.sign(h[i]) * Math.sqrt(Math.min(Math.abs(h[i]), 200) / 200) * 0.5) * 255, 0, 255); // square-root code: fine steps near sea level for the shoreline
    }
    const sun = E.sunDir, sxy = Math.hypot(sun[0], sun[1]) || 1, sdx = sun[0] / sxy, sdy = sun[1] / sxy, rise = sun[2] / sxy;
    {
      // ambient occlusion from a box blur (summed-area table)
      const S = new Float64Array((N + 1) * (N + 1));
      for (let y = 0; y < N; y++) { let row = 0; for (let x = 0; x < N; x++) { row += T[y * N + x]; S[(y + 1) * (N + 1) + x + 1] = S[y * (N + 1) + x + 1] + row; } }
      const rad = 5, box = (x, y) => { const x0 = Math.max(0, x - rad), y0 = Math.max(0, y - rad), x1 = Math.min(N, x + rad + 1), y1 = Math.min(N, y + rad + 1); return (S[y1 * (N + 1) + x1] - S[y0 * (N + 1) + x1] - S[y1 * (N + 1) + x0] + S[y0 * (N + 1) + x0]) / ((x1 - x0) * (y1 - y0)); };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = y * N + x, z = T[i];
        const zl = T[y * N + Math.max(0, x - 1)], zr = T[y * N + Math.min(N - 1, x + 1)], zu = T[Math.max(0, y - 1) * N + x], zd = T[Math.min(N - 1, y + 1) * N + x];
        let nx = (zl - zr) * 0.5, ny = (zu - zd) * 0.5; const l = Math.hypot(nx, ny, 1); nx /= l; ny /= l;
        info[i * 4] = (nx * 0.5 + 0.5) * 255; info[i * 4 + 1] = (ny * 0.5 + 0.5) * 255;
        // sun shadow: march toward the sun until clear of the highest peak
        let lit = 1, t = 1, base = Math.max(z, 0) + 0.25;
        while (t < 360) {
          const lz = base + rise * t;
          if (lz > maxH) break;
          const px = Math.round(x + sdx * t), py = Math.round(y + sdy * t);
          if (px < 0 || py < 0 || px >= N || py >= N) break;
          const over = T[py * N + px] - lz;
          if (over > 0) { lit = 0; break; }
          if (over > -1.5) lit = Math.min(lit, -over / 1.5);
          t += t < 16 ? 1 : t < 64 ? 2 : 3;
        }
        info[i * 4 + 2] = (0.08 + 0.92 * lit) * 255;
        const occ = clamp(1 - (box(x, y) - z) * 0.045, 0.45, 1.06);
        info[i * 4 + 3] = clamp(occ, 0, 1) * 255;
      }
    }
    // trees (positions for the whole map; drawn per chunk near the camera)
    const CH = 64, NC = N / CH;
    const treeChunks = Array.from({ length: NC * NC }, () => []);
    const stamp = (x, y, k) => { const xi = Math.round(x), yi = Math.round(y); if (xi < 0 || yi < 0 || xi >= N || yi >= N) return; const i = (yi * N + xi) * 4 + 2; info[i] = Math.min(info[i], info[i] * k); };
    const cot = 1 / Math.max(0.08, rise);
    const fieldNear = (x, y) => Object.keys(world.fields).some((t) => { const f = world.fields[t]; return Math.hypot(x - f.x, y - f.y) < f.len * 0.72; });
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
      const i = y * N + x, m = mat[i], r1 = hash(x * 7 + 1, y * 13 + 5);
      let kind = -1, den = 0;
      if (m === 3) { den = 0.19; kind = hash(x, y * 3) < (world.def.gen === "mountains" || T[i] > 55 ? 0.8 : 0.42) ? 0 : 1; }
      else if (m === 2) { den = 0.006; kind = 1; }
      else if (m === 7 && ((x & 15) === 0 || (y & 15) === 0)) { den = 0.16; kind = 1; }
      if (kind < 0 || r1 > den) continue;
      if (world.roadMask[i] || fieldNear(x, y)) continue;
      const jx = x + hash(x, y + 9) - 0.5, jy = y + hash(x + 3, y) - 0.5, z = hAt(jx, jy), s = 0.75 + hash(x + 5, y + 7) * 0.6;
      if (z < 1.2) continue;
      treeChunks[Math.floor(jy / CH) * NC + Math.floor(jx / CH)].push([jx, jy, z - 0.15, s, hash(x + 11, y) * 6.28, hash(x, y + 17), kind, r1 / den]);
      const L = Math.min(22, 2.4 * s * cot);
      for (let t = 0.6; t < L; t += 1) stamp(jx - sdx * t, jy - sdy * t, 0.62 + 0.3 * (t / L));
    }
    // building shadows
    townsS.forEach((tw) => { const L = Math.min(30, tw.hgt * cot), off = Math.max(tw.w, tw.l) * 0.5 + 0.4; for (let t = off; t < off + L; t += 0.8) for (let k = -1; k <= 1; k++) stamp(tw.x - sdx * t - sdy * k * tw.w * 0.4, tw.y - sdy * t + sdx * k * tw.w * 0.4, 0.55); });

    // WebGL 1 mipmaps only power-of-two textures: a map that isn't one (the 1536-cell Frontier) is padded, and the
    // shaders scale their lookups by uK = N / TN
    const pad = (src, ch) => { if (TN === N) return src; const o = new Uint8Array(TN * TN * ch); for (let y = 0; y < N; y++) o.set(src.subarray(y * N * ch, (y + 1) * N * ch), y * TN * ch); return o; };
    const tAlb = C.texture(TN, TN, pad(alb, 4), { clamp: true, aniso: true }), tMask = C.texture(TN, TN, pad(mask, 4), { clamp: true }), tInfo = C.texture(TN, TN, pad(info, 4), { clamp: true, aniso: true });
    const tHgt = C.texture(TN, TN, pad(hgt, 1), { clamp: true, format: gl.LUMINANCE, mip: false });
    R.shadeAt = (x, y) => { const xi = Math.round(x), yi = Math.round(y); if (xi < 0 || yi < 0 || xi >= N || yi >= N) return 1; return info[(yi * N + xi) * 4 + 2] / 255; };

    /* ----- terrain chunks ----- */
    const EXT = 12, CMIN = -EXT, CMAX = NC + EXT;
    const idxCache = {}, chunks = new Map(), bounds = {};
    function indices(n) {
      if (idxCache[n]) return idxCache[n];
      const v = n + 1, arr = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * v + i, b = a + 1, c = a + v, d = c + 1; arr.push(a, c, b, b, c, d); }
      const base = v * v, edge = (k) => base + k * v;
      const ring = [[(i) => i, 0], [(i) => n * v + i, 1], [(i) => i * v, 2], [(i) => i * v + n, 3]];
      ring.forEach(([g, e]) => { for (let i = 0; i < n; i++) { const a = g(i), b = g(i + 1), sa = edge(e) + i, sb = edge(e) + i + 1; arr.push(a, b, sa, b, sb, sa); } });
      return (idxCache[n] = { buf: C.ibuffer(new Uint16Array(arr)), count: arr.length });
    }
    function chunkBounds(ci, cj) {
      const k = ci + "," + cj; if (bounds[k]) return bounds[k];
      let lo = Infinity, hi = -Infinity;
      for (let y = 0; y <= CH; y += 8) for (let x = 0; x <= CH; x += 8) { const z = hAt(ci * CH + x, cj * CH + y); if (z < lo) lo = z; if (z > hi) hi = z; }
      return (bounds[k] = { lo: Math.min(lo, 0) - 2, hi: hi + 4 });
    }
    function buildChunk(ci, cj, s) {
      const n = CH / s, v = n + 1, x0 = ci * CH, y0 = cj * CH, inMap = ci >= 0 && cj >= 0 && ci < NC && cj < NC;
      const data = new Float32Array((v * v + 4 * v) * 6);
      const H = new Float32Array((v + 2) * (v + 2));
      for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n + 1; i++) H[(j + 1) * (v + 2) + i + 1] = hAt(x0 + i * s, y0 + j * s);
      const hh = (i, j) => H[(j + 1) * (v + 2) + i + 1];
      let o = 0;
      const put = (x, y, z, nx, ny, nz) => { data[o++] = x; data[o++] = y; data[o++] = z; data[o++] = nx; data[o++] = ny; data[o++] = nz; };
      const nrm = (i, j) => { const nx = (hh(i - 1, j) - hh(i + 1, j)) / (2 * s), ny = (hh(i, j - 1) - hh(i, j + 1)) / (2 * s), l = Math.hypot(nx, ny, 1); return [nx / l, ny / l, 1 / l]; };
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const nn = nrm(i, j); put(x0 + i * s, y0 + j * s, hh(i, j), nn[0], nn[1], nn[2]); }
      const drop = s * 1.6 + 2;
      const edges = [(i) => [i, 0], (i) => [i, n], (i) => [0, i], (i) => [n, i]];
      edges.forEach((g) => { for (let i = 0; i <= n; i++) { const [a, b] = g(i), nn = nrm(a, b); put(x0 + a * s, y0 + b * s, hh(a, b) - drop, nn[0], nn[1], nn[2]); } });
      void inMap;
      return { buf: C.buffer(data), idx: indices(n), last: frameNo };
    }
    function getChunk(ci, cj, s, allowBuild) {
      const key = ci + "," + cj + "," + s;
      let c = chunks.get(key);
      if (c) { c.last = frameNo; return c; }
      if (allowBuild) { c = buildChunk(ci, cj, s); chunks.set(key, c); return c; }
      for (const s2 of [s * 2, s / 2, s * 4, s * 8, s / 4]) { const c2 = chunks.get(ci + "," + cj + "," + s2); if (c2) { c2.last = frameNo; return c2; } }
      c = buildChunk(ci, cj, 16); chunks.set(ci + "," + cj + ",16", c); return c;
    }
    function evict() {
      chunks.forEach((c, k) => { if (frameNo - c.last > 400) { gl.deleteBuffer(c.buf); chunks.delete(k); } });
      treeBufs.forEach((c, k) => { if (frameNo - c.last > 400) { c.bufs.forEach((b) => b && gl.deleteBuffer(b.buf)); treeBufs.delete(k); } });
    }

    /* ----- trees per chunk (instanced) ----- */
    const treeBufs = new Map(), treeTpl = Models.trees().map((t) => ({ m: t, buf: C.buffer(t.data) }));
    function getTrees(ci, cj) {
      const key = ci + "," + cj + "," + Q.treeDen;
      let c = treeBufs.get(key);
      if (c) { c.last = frameNo; return c; }
      const list = treeChunks[cj * NC + ci], bufs = [0, 1].map((kind) => {
        const sel = list.filter((t) => t[6] === kind && t[7] < Q.treeDen);
        if (!sel.length) return null;
        const d = new Float32Array(sel.length * 6);
        sel.forEach((t, k) => d.set([t[0], t[1], t[2], t[3], t[4], t[5]], k * 6));
        return { buf: C.buffer(d), n: sel.length };
      });
      c = { bufs, last: frameNo };
      treeBufs.set(key, c);
      return c;
    }

    /* ----- static scenery ----- */
    const towns = C.litMesh("towns", () => Models.buildTowns(townsS));
    const fields = Models.buildAirfields(world.fields), fieldMesh = { m: fields, buf: C.buffer(fields.data) };
    const parked = fields.parked.map((p, k) => ({ ...p, shape: ["prop", "light", "heavy"][k % 3] }));
    const ocean = C.buffer(new Float32Array([-7000, -7000, 0, 8000, -7000, 0, 8000, 8000, 0, -7000, -7000, 0, 8000, 8000, 0, -7000, 8000, 0]));
    const rwU = new Float32Array(16);
    Object.keys(world.fields).slice(0, 4).forEach((t, k) => { const f = world.fields[t]; rwU.set([f.x, f.y, f.ang, f.len], k * 4); });

    /* ----- clouds ----- */
    let clouds = [], cshTex = null;
    const WRAP = N + 900, CORG = -450, wind = [1.3, 0.55];
    function makeClouds() {
      let s = world.def.seed * 31 + 7;
      const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
      clouds = [];
      const n = Math.round(Q.clouds * E.W.clouds), low = !!E.W.low;
      for (let i = 0; i < n; i++) {
        const cx = CORG + rnd() * WRAP, cy = CORG + rnd() * WRAP, base = low ? 120 + rnd() * 40 : 165 + rnd() * 90, size = (low ? 50 : 30) + rnd() * (low ? 60 : 45);
        const puffs = [];
        const np = 6 + Math.floor(rnd() * 6);
        for (let k = 0; k < np; k++) {
          const a = rnd() * 6.283, d = Math.sqrt(rnd()) * size * 0.9, ps = size * (0.42 + rnd() * 0.36) * (1 - (d / size) * 0.35);
          puffs.push({ dx: Math.cos(a) * d * 1.25, dy: Math.sin(a) * d, z: base + ps * (low ? 0.15 : 0.35) + rnd() * size * (low ? 0.08 : 0.3) * (1 - d / size), s: ps, rot: rnd() * 6.283, tile: rnd() < 0.7 ? 1 : 0, base });
        }
        clouds.push({ x: cx, y: cy, size, base, puffs });
      }
      // shadow map: 128 × 128 over the wrapped area
      const S = 128, sh = new Float32Array(S * S).fill(1);
      clouds.forEach((c) => c.puffs.forEach((p) => {
        const gx = c.x + p.dx - sdx * (p.z - 10) * cot * Math.min(1, rise * 4), gy = c.y + p.dy - sdy * (p.z - 10) * cot * Math.min(1, rise * 4);
        const u = ((gx - CORG) / WRAP) * S, v = ((gy - CORG) / WRAP) * S, r = (p.s * 0.75 / WRAP) * S;
        for (let y = Math.floor(v - r); y <= v + r; y++) for (let x = Math.floor(u - r); x <= u + r; x++) {
          const d = Math.hypot(x - u, y - v) / r; if (d > 1) continue;
          const i = ((y % S) + S) % S * S + (((x % S) + S) % S);
          sh[i] = Math.min(sh[i], 0.35 + 0.65 * d * d);
        }
      }));
      const d8 = new Uint8Array(S * S); for (let i = 0; i < S * S; i++) d8[i] = sh[i] * 255;
      if (cshTex) gl.deleteTexture(cshTex);
      cshTex = C.texture(S, S, d8, { format: gl.LUMINANCE });
    }

    /* ----- quality and size ----- */
    let ow = 0, oh = 0;
    R.setQuality = function (name) {
      Q = QUALITY[name] || QUALITY.medium; R.q = name; rs = Q.scale;
      // resizing clears the canvas; after the first frame wait for the next one so the change never shows a black frame
      if (frameNo) wantResize = true; else R.resize(true);
      makeClouds();
    };
    R.resize = function (force) {
      const cw = overlay.clientWidth || 1, ch = overlay.clientHeight || 1, dpr = root.devicePixelRatio || 1;
      const od = Math.min(dpr, 1.5), gd = Math.min(dpr, Q.dpr) * rs;
      const w1 = Math.max(1, Math.round(cw * od)), h1 = Math.max(1, Math.round(ch * od));
      if (overlay.width !== w1 || overlay.height !== h1) { overlay.width = w1; overlay.height = h1; }
      const w2 = Math.max(16, Math.round(cw * gd)), h2 = Math.max(16, Math.round(ch * gd));
      if (force || glc.width !== w2 || glc.height !== h2) { glc.width = w2; glc.height = h2; }
      ow = w1; oh = h1; R.scale = 1;
    };

    /* ----- per-aircraft visual state ----- */
    const vis = new WeakMap(), uvis = new WeakMap();
    const stateOf = (a) => { let s = vis.get(a); if (!s) { s = { prop: Math.random() * 6, ail: 0, elev: 0, rud: 0, vx: a.vx, vy: a.vy, vz: a.vz, g: 1, tips: [[], []], trailT: 0, lastT: 0 }; vis.set(a, s); } return s; };
    const parts = [], seen = new WeakSet();
    function spawn(p) { if (parts.length >= Q.fx) parts.shift(); parts.push(p); }
    const rnd = Math.random;
    function burst(e) {
      const big = e.kind === "blast" ? Math.max(1, e.size) : 2.5, air = e.kind === "flash";
      for (let k = 0; k < (air ? 7 : 6); k++) spawn({ x: e.x, y: e.y, z: e.z, vx: (rnd() - 0.5) * 6, vy: (rnd() - 0.5) * 6, vz: rnd() * 4 + (air ? 0 : 2), g: 0, t: 0, life: 0.5 + rnd() * 0.5, s0: big * 1.6, s1: big * 4, tile: 2, col: [3, 1.5, 0.5], a: 1, add: true, rot: rnd() * 6, drag: 2 });
      for (let k = 0; k < (air ? 8 : 10); k++) spawn({ x: e.x + (rnd() - 0.5) * big * 2, y: e.y + (rnd() - 0.5) * big * 2, z: e.z + rnd() * big, vx: (rnd() - 0.5) * 3, vy: (rnd() - 0.5) * 3, vz: 1 + rnd() * 3, g: -0.2, t: 0, life: 3 + rnd() * 3, s0: big * 1.5, s1: big * 5.5, tile: 0, col: air ? [0.05, 0.05, 0.05] : [0.16, 0.13, 0.1], a: 0.75, rot: rnd() * 6, vr: (rnd() - 0.5) * 0.6, drag: 0.6 });
      for (let k = 0; k < (air ? 18 : 14); k++) { const a = rnd() * 6.28, sp = 6 + rnd() * 14; spawn({ x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: rnd() * 14 + 3, g: 9.8, t: 0, life: 1 + rnd() * 1.4, s0: 0.25 + rnd() * 0.35, s1: 0.2, tile: rnd() < 0.5 ? 6 : 3, col: rnd() < 0.5 ? [0.05, 0.04, 0.03] : [3, 1.8, 0.7], a: 1, add: false, rot: rnd() * 6, vr: (rnd() - 0.5) * 12, drag: 0.3, spark: true }); }
      if (!air) spawn({ x: e.x, y: e.y, z: e.z + 0.4, vx: 0, vy: 0, vz: 0, g: 0, t: 0, life: 0.45, s0: big * 1.5, s1: big * 9, tile: 7, col: [1.4, 1.2, 0.9], a: 0.8, add: true, rot: 0, drag: 0 });
      parts.forEach((p) => { if (p.spark && p.add === false && p.col[0] > 1) p.add = true; });
    }

    /* ----- projection for the HUD (overlay pixels) ----- */
    let A = axes(0, 0, 0), tanH = 0.6, tanV = 0.4, camPos = [0, 0, 0];
    function project(x, y, z) {
      const dx = x - camPos[0], dy = y - camPos[1], dz = z - camPos[2];
      const d = dx * A.f[0] + dy * A.f[1] + dz * A.f[2];
      if (d < 0.6) return null;
      const sx = (dx * A.r[0] + dy * A.r[1] + dz * A.r[2]) / (d * tanH), sy = (dx * A.u[0] + dy * A.u[1] + dz * A.u[2]) / (d * tanV);
      return { x: (sx * 0.5 + 0.5) * ow, y: (0.5 - sy * 0.5) * oh, k: ow / 2 / (tanH * d), d };
    }
    R.project = project;
    R.toScreen = (p) => p;

    /* ----- frame ----- */
    let lastNow = 0, slow = 0, fast = 0, avgDt = 16, lastSimT = 0;
    const DEPTH = [];
    R.auto = !!opts.auto;
    R.frame = function (M, cam) {
      if (lost || gl.isContextLost()) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, overlay.width, overlay.height); return; }
      frameNo++;
      if (wantResize) { wantResize = false; R.resize(true); }
      const now = performance.now(), rdt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 1 / 60; lastNow = now;
      // automatic resolution: lower it when frames are slow, raise it again when there is room
      avgDt = avgDt * 0.92 + rdt * 1000 * 0.08;
      if (R.auto) {
        if (avgDt > 24) { slow += rdt; fast = 0; } else if (avgDt < 17.5) { fast += rdt; slow = 0; } else { slow = 0; fast = 0; }
        if (slow > 1.5 && rs > 0.5) { rs = Math.max(0.5, rs * 0.85); slow = 0; R.resize(true); }
        if (fast > 6 && rs < Q.scale) { rs = Math.min(Q.scale, rs * 1.1); fast = 0; R.resize(true); }
      }
      if (overlay.clientWidth && (Math.round(overlay.clientWidth * Math.min(root.devicePixelRatio || 1, 1.5)) !== overlay.width)) R.resize();
      if (frameNo % 120 === 0) evict();
      R.cam = cam; R.time = M.t;
      const simDt = clamp(M.t - lastSimT, 0, 0.1); lastSimT = M.t;
      const W = glc.width, Hh = glc.height;
      A = axes(cam.yaw, cam.pitch, cam.roll); camPos = [cam.x, cam.y, cam.z];
      const fov = cam.fov || (Hh > W * 1.1 ? 0.8 : 1.15);
      tanH = Math.tan(fov / 2); tanV = tanH * Hh / W;
      const far = Q.far;
      const vp = viewProj(A, tanH, tanV, 0.35, far * 1.4);
      const tt = M.t + (world.def.seed % 100);
      E.cam = camPos; E.vp = vp; E.far = far; E.time = tt; E.csh = cshTex;
      E.cshO = [CORG + wind[0] * M.t, CORG + wind[1] * M.t, 1 / WRAP, E.W.low ? 0.45 : 0.85];
      gl.viewport(0, 0, W, Hh);
      gl.clearColor(0, 0, 0, 1); gl.clearStencil(0);
      gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

      // sky
      {
        const P = C.progs.sky; C.env(P, E);
        C.u3(P, "uCf", A.f); C.u3(P, "uCr", A.r); C.u3(P, "uCu", A.u); C.u2(P, "uTan", tanH, tanV);
        C.u1(P, "uCirrus", E.W.cirrus); C.u1(P, "uSunVis", E.W.low ? 0.15 : 1); C.tex(P, "uNoise", 0, C.noise);
        gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
        C.only(C.attrs(P, C.fsTri, 2, [["aP", 2, 0]]));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.depthMask(true); gl.enable(gl.DEPTH_TEST);
      }
      // frustum test for a sphere (camera-relative centre)
      const sH = Math.sqrt(1 + tanH * tanH), sV = Math.sqrt(1 + tanV * tanV);
      const visible = (x, y, z, rad) => {
        const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
        const d = dx * A.f[0] + dy * A.f[1] + dz * A.f[2];
        if (d < -rad) return false;
        const sx = dx * A.r[0] + dy * A.r[1] + dz * A.r[2], sy = dx * A.u[0] + dy * A.u[1] + dz * A.u[2];
        return Math.abs(sx) - d * tanH < rad * sH && Math.abs(sy) - d * tanV < rad * sV;
      };

      // terrain
      const treeList = [];
      {
        const P = C.progs.ter; C.env(P, E);
        C.tex(P, "uAlb", 0, tAlb); C.tex(P, "uMask", 1, tMask); C.tex(P, "uInfo", 2, tInfo); C.tex(P, "uNoise", 3, C.noise);
        C.u1(P, "uN", N); C.u1(P, "uK", N / TN); C.u1(P, "uRwW", world.fields.blue.wid); C.u1(P, "uSnow", world.def.gen === "mountains" ? 115 : world.def.gen === "frontier" ? 165 : 95);
        C.u4v(P, "uRw", rwU);
        const pts = new Float32Array(48); let pk = 0;
        const pushPt = (x, y, r, code) => { if (pk < 12) { pts.set([x, y, r, code], pk * 4); pk++; } };
        M.points.forEach((p) => pushPt(p.x, p.y, p.r, (p.owner === "blue" ? 1 : p.owner === "red" ? 2 : 0) + (p.contested ? 10 : 0)));
        const op = M.op && M.op.state === "active" ? M.op : null;
        if (op && op.zones) op.zones.forEach((z) => { if (!z.done) pushPt(z.x, z.y, z.r, 13); });
        if (op && op.dest) pushPt(op.dest.x, op.dest.y, 14 * M.S, 13);
        C.u4v(P, "uPts", pts);
        let builds = frameNo < 3 ? 9999 : 6;
        const lod = Q.lod;
        for (let cj = CMIN; cj < CMAX; cj++) for (let ci = CMIN; ci < CMAX; ci++) {
          const x0 = ci * CH, y0 = cj * CH, cx = x0 + CH / 2, cy = y0 + CH / 2;
          const dx = Math.max(0, Math.abs(cam.x - cx) - CH / 2), dy = Math.max(0, Math.abs(cam.y - cy) - CH / 2), dist = Math.hypot(dx, dy);
          if (dist > far) continue;
          const b = chunkBounds(ci, cj), zc = (b.lo + b.hi) / 2, rad = Math.hypot(CH * 0.71, (b.hi - b.lo) / 2);
          if (!visible(cx, cy, zc, rad)) continue;
          const inMap = ci >= 0 && cj >= 0 && ci < NC && cj < NC;
          const dz = Math.max(0, cam.z - b.hi) * 0.6, d2 = Math.hypot(dist, dz);
          let s = d2 < lod[0] ? 1 : d2 < lod[1] ? 2 : d2 < lod[2] ? 4 : 8;
          if (!inMap) s = Math.max(s, d2 > far * 0.6 ? 16 : 8);
          const c = getChunk(ci, cj, s, builds-- > 0);
          C.only(C.attrs(P, c.buf, 6, [["aPos", 3, 0], ["aNrm", 3, 3]]));
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, c.idx.buf);
          gl.drawElements(gl.TRIANGLES, c.idx.count, gl.UNSIGNED_SHORT, 0);
          if (inMap && dist < Q.trees && C.inst) treeList.push([ci, cj]);
        }
      }
      // towns and airfields
      {
        const P = C.progs.lit; C.env(P, E); C.tex(P, "uInfo", 2, tInfo); C.u1(P, "uN", N); C.u1(P, "uK", N / TN); C.u1(P, "uNight", E.night); C.u1(P, "uTime", tt);
        const I = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
        C.drawLit(E, towns, I, [-cam.x, -cam.y, -cam.z], 1, null, { noSh: true });
        C.drawLit(E, fieldMesh, I, [-cam.x, -cam.y, -cam.z], 1, null, { noSh: true });
        // flags at points
        const flag = C.litMesh("flag", Models.flag), fa = axes(Math.atan2(wind[1], wind[0]), 0, 0), FR = rotMat(fa);
        M.points.forEach((p) => {
          const d = Math.hypot(p.x - cam.x, p.y - cam.y); if (d > far * 0.6) return;
          const z = world.heightAt(p.x, p.y);
          if (!visible(p.x, p.y, z + 3, 6)) return;
          const team = p.owner === "blue" ? [0.06, 0.25, 0.9] : p.owner === "red" ? [0.85, 0.08, 0.05] : [0.8, 0.8, 0.76];
          C.drawLit(E, flag, FR, [p.x - cam.x, p.y - cam.y, z - cam.z - 0.2], p.kind === "point" ? 0.6 : 0.42, team, { noSh: true });
        });
        // ground units
        C.u1(P, "uUseSh", 1);
        const blueT = [0.17, 0.22, 0.24], redT = [0.3, 0.14, 0.09], deadT = [0.03, 0.03, 0.03];
        for (const u of M.units) {
          if (!u.alive && M.t - u.deadT > 6) continue;
          if (u.alive && !AGC.Sim.visibleTo(M, "blue", u)) continue;
          const d = Math.hypot(u.x - cam.x, u.y - cam.y); if (d > Math.min(far, 600)) continue;
          const z = world.heightAt(u.x, u.y);
          if (!visible(u.x, u.y, z + 1, 3)) continue;
          let st = uvis.get(u); if (!st) { st = { x: u.x, y: u.y, dust: 0 }; uvis.set(u, st); }
          const moved = Math.hypot(u.x - st.x, u.y - st.y); st.x = u.x; st.y = u.y;
          const hd = u.heading || 0, ch = Math.cos(hd), sh = Math.sin(hd);
          const pitch = Math.atan2(world.heightAt(u.x + ch, u.y + sh) - world.heightAt(u.x - ch, u.y - sh), 2);
          const ua = axes(hd, pitch, 0);
          const sink = u.alive ? 0 : Math.max(0, M.t - u.deadT - 4) * 0.4;
          C.drawLit(E, C.litMesh("u_" + u.cls, () => Models.unit(u.cls)), rotMat(ua), [u.x - cam.x, u.y - cam.y, z - cam.z - 0.05 - sink], SCALE_UNIT, u.alive ? (u.team === "blue" ? blueT : redT) : deadT);
          if (u.alive && moved > 0.01 && d < 250 && (st.dust -= simDt) < 0) { st.dust = 0.25; spawn({ x: u.x - ch * 1.5, y: u.y - sh * 1.5, z: z + 0.3, vx: (rnd() - 0.5), vy: (rnd() - 0.5), vz: 0.6, g: 0, t: 0, life: 2.2, s0: 0.6, s1: 2.4, tile: 0, col: [0.4, 0.34, 0.25], a: 0.35, rot: rnd() * 6, drag: 1 }); }
          if (u.alive && M.t - u.firing < 0.08 && d < 400) { const tip = [u.x + ua.f[0] * 1.4, u.y + ua.f[1] * 1.4, z + 0.5]; spawn({ x: tip[0], y: tip[1], z: tip[2], vx: 0, vy: 0, vz: 0, g: 0, t: 0, life: 0.08, s0: 0.8, s1: 1.2, tile: 2, col: [3, 2, 1], a: 1, add: true, rot: rnd() * 6, drag: 0 }); }
        }
      }
      // trees
      if (treeList.length && C.inst) {
        const P = C.progs.tree; C.env(P, E); C.tex(P, "uInfo", 2, tInfo); C.u1(P, "uN", N); C.u1(P, "uK", N / TN); C.u1(P, "uTreeFar", Q.trees);
        treeList.forEach(([ci, cj]) => {
          const tr = getTrees(ci, cj);
          tr.bufs.forEach((ib, kind) => {
            if (!ib) return;
            const tpl = treeTpl[kind];
            const l1 = C.attrs(P, tpl.buf, 13, [["aPos", 3, 0], ["aNrm", 3, 3], ["aCol", 3, 6]]);
            const l2 = C.attrs(P, ib.buf, 6, [["aI", 4, 0], ["aJ", 2, 4]], true);
            C.only(l1.concat(l2));
            C.inst.drawArraysInstancedANGLE(gl.TRIANGLES, 0, tpl.m.count, ib.n);
            l2.forEach((l) => C.inst.vertexAttribDivisorANGLE(l, 0));
          });
        });
      }

      // aircraft (opaque)
      const P = C.progs.air; C.env(P, E);
      const drawn = [];
      const look = (a) => {
        if (a.isPlayer) { const l = AGC.look(a.def.id), p = (AGC.PAINTS || []).find((x) => x.id === l.paint) || { c: AGC.paintColors(a.def.id), pattern: "plain" }; return { c: p.c, pattern: p.pattern || "plain", emblem: l.emblem }; }
        if (a.look && a.look.paint) { const p = (AGC.PAINTS || []).find((x) => x.id === a.look.paint); if (p) return { c: p.c, pattern: p.pattern || "plain", emblem: a.look.emblem || "star" }; }
        return AI_SCHEMES[a.team] || AI_SCHEMES.blue;
      };
      for (const a of M.aircraft) {
        if (!a.alive) continue;
        const d = Math.hypot(a.x - cam.x, a.y - cam.y, a.z - cam.z);
        if (d > far) continue;
        const s = stateOf(a);
        const dt = simDt;
        // control surfaces follow the stick, props spin with the throttle
        const k = Math.min(1, dt * 10);
        s.ail += ((a.downT ? 0.6 : a.ctrl.roll) * 0.38 - s.ail) * k; s.elev += ((a.downT ? -0.5 : a.ctrl.pitch) * 0.35 - s.elev) * k; s.rud += ((a.ctrl.yaw || 0) * 0.3 + a.ctrl.roll * 0.06 - s.rud) * k;
        s.prop += dt * (a.downT ? 8 : 26 + a.throttle * 34);
        // load factor from the change in velocity
        if (dt > 0) { const ax = (a.vx - s.vx) / dt, ay = (a.vy - s.vy) / dt, az = (a.vz - s.vz) / dt + 0.98; const g = Math.hypot(ax, ay, az) / 0.98; s.g += (clamp(g, 0, 12) - s.g) * Math.min(1, dt * 4); s.vx = a.vx; s.vy = a.vy; s.vz = a.vz; }
        if (!visible(a.x, a.y, a.z, 5)) { drawn.push({ a, s, d, hidden: true }); continue; }
        const sc = look(a), mesh = C.aircraftMesh(a.def.shape), Aa = axes(a.yaw, a.pitch, a.roll);
        const o = {
          mesh, A: Aa, pos: [a.x - cam.x, a.y - cam.y, a.z - cam.z], colors: s.colors || (s.colors = scheme(sc.c, sc.pattern, a.team)), pattern: PATTERN[sc.pattern] || 0, emblem: Math.max(0, EMBLEM_IDS.indexOf(sc.emblem)),
          ail: s.ail, elev: s.elev, rud: s.rud, prop: s.prop, gear: false, ord: a.ord, flash: M.t - a.hitT < 0.08 ? 0.55 : 0, dmg: clamp(1 - a.hp / a.def.hp, 0, 1) * (a.downT ? 1 : 0.9),
          burn: a.def.shape === "jet" ? clamp((a.throttle - 0.55) / 0.45, 0, 1) : 0, shade: a.z - world.heightAt(a.x, a.y) < 12 ? 0.3 + 0.7 * R.shadeAt(a.x, a.y) : 1, lights: E.lights, disc: 0.32 + a.throttle * 0.35, pass: "opaque",
        };
        if (a.isPlayer && cam.inside) continue;
        C.drawAircraft(E, o);
        drawn.push({ a, s, d, o });
      }
      // parked aircraft at the airfields
      parked.forEach((p, k) => {
        const d = Math.hypot(p.x - cam.x, p.y - cam.y); if (d > 520) return;
        if (!visible(p.x, p.y, p.z + 1, 4)) return;
        const mesh = C.aircraftMesh(p.shape), st = mesh.m.stance, sc = AI_SCHEMES[p.team];
        C.drawAircraft(E, { mesh, A: axes(p.yaw, st.pitch, 0), pos: [p.x - cam.x, p.y - cam.y, p.z + st.ground * SCALE_AC - cam.z], colors: p.colors || (p.colors = scheme(sc.c, sc.pattern, p.team)), pattern: PATTERN[sc.pattern], emblem: Math.max(0, EMBLEM_IDS.indexOf(sc.emblem)), gear: true, ord: 99, prop: k, lights: 0, disc: 0, pass: "opaque" });
      });

      // water
      {
        const P2 = C.progs.wat; C.env(P2, E);
        C.tex(P2, "uHgt", 0, tHgt); C.tex(P2, "uWave", 1, C.wave); C.tex(P2, "uInfo", 2, tInfo);
        C.u1(P2, "uN", N); C.u1(P2, "uK", N / TN); C.u1(P2, "uRough", E.rough); C.u3(P2, "uDeep", E.deep); C.u3(P2, "uShallow", E.shallow);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        C.only(C.attrs(P2, ocean, 3, [["aPos", 3, 0]]));
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      // aircraft shadows on the ground (stencil: each pixel darkened once)
      {
        gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
        gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
        let n = 0;
        drawn.filter((x) => x.o && !x.a.downT).sort((p, q) => (q.a.isPlayer ? 1 : 0) - (p.a.isPlayer ? 1 : 0) || p.d - q.d).forEach((x) => {
          if (n >= Q.shadows) return;
          const a = x.a, sd = E.sunDir;
          let t, z = 0;
          for (t = 2; t < 420; t += 3) { const px = a.x - sd[0] * t, py = a.y - sd[1] * t, pz = a.z - sd[2] * t; z = world.heightAt(px, py); if (pz <= z) break; }
          const fade = 1 - t / 260; if (fade <= 0) return;
          n++;
          C.drawAircraft(E, Object.assign({}, x.o, { pass: "shadow", shadowZ: z - cam.z, shadowA: 0.42 * fade * (E.W.low ? 0.4 : 1) }));
        });
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.STENCIL_TEST);
      }
      // glass and propeller discs
      drawn.forEach((x) => { if (x.o && x.d < 500) C.drawAircraft(E, Object.assign({}, x.o, { pass: "glass" })); });

      /* ----- particles ----- */
      const arr = C.partArr, MAXQ = C.MAXQ;
      const alphaQ = [], addQ = [];
      const lit = mixv(scl(E.sunCol, 0.55), E.ambSky, 0.5);
      // sim effects
      const FX = {
        smoke: [0, [0.05, 0.05, 0.055], 0.62, 0.6, 2.6, false], puff: [0, [0.42, 0.4, 0.37], 0.55, 0.5, 2.3, false], dust: [0, [0.42, 0.35, 0.25], 0.5, 0.5, 1.9, false],
        flak: [0, [0.04, 0.04, 0.045], 0.8, 0.8, 1.7, false], flash: [2, [3, 1.6, 0.6], 1, 0.9, 2.3, true], spark: [3, [3, 2.2, 1], 1, 0.6, 0.3, true],
        blast: [2, [3, 1.5, 0.5], 1, 0.5, 2.4, true], chute: [4, [0.9, 0.9, 0.88], 1, 1, 1, false],
      };
      for (const e of M.fx) {
        if ((e.kind === "blast" || e.kind === "flash") && !seen.has(e)) { seen.add(e); burst(e); }
        const age = M.t - e.t, k = age / e.life; if (k < 0 || k > 1) continue;
        const z = e.kind === "chute" ? e.z + (e.vz || 0) * age : e.kind === "smoke" || e.kind === "puff" ? e.z + age * 1.2 : e.z;
        const d = Math.hypot(e.x - cam.x, e.y - cam.y, z - cam.z); if (d > far) continue;
        const f = FX[e.kind] || FX.puff, size = e.size * (f[3] + (f[4] - f[3]) * k) * 2.2 * (e.kind === "chute" ? 0.8 : 1);
        const a = e.kind === "flash" || e.kind === "blast" ? (1 - k) : e.kind === "spark" ? 1 - k : e.kind === "chute" ? 1 : (1 - k) * f[2] * Math.min(1, age * 6);
        const col = f[5] ? f[1] : [f[1][0] * lit[0] * 2.2, f[1][1] * lit[1] * 2.2, f[1][2] * lit[2] * 2.2];
        const item = { x: e.x, y: e.y, z, s: size, tile: f[0], col, a, rot: (e.t * 7) % 6.28 + age * 0.2, d };
        (f[5] ? addQ : alphaQ).push(item);
        if (e.kind === "flak" && age < 0.12) addQ.push({ x: e.x, y: e.y, z, s: e.size * 2.4, tile: 3, col: [3, 2, 1], a: 1 - age / 0.12, rot: 0, d });
      }
      // local particles
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i]; p.t += simDt;
        if (p.t > p.life) { parts.splice(i, 1); continue; }
        const dr = Math.exp(-(p.drag || 0) * simDt);
        p.vx *= dr; p.vy *= dr; p.vz = p.vz * dr - (p.g || 0) * simDt;
        p.x += p.vx * simDt; p.y += p.vy * simDt; p.z += p.vz * simDt; p.rot += (p.vr || 0) * simDt;
        if (p.g > 0) { const gz = world.heightAt(p.x, p.y); if (p.z < gz) { p.z = gz; p.vz *= -0.3; p.vx *= 0.5; p.vy *= 0.5; } }
        const k = p.t / p.life, d = Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z); if (d > far) continue;
        const col = p.add ? p.col : [p.col[0] * lit[0] * 2.2, p.col[1] * lit[1] * 2.2, p.col[2] * lit[2] * 2.2];
        const item = { x: p.x, y: p.y, z: p.z, s: p.s0 + (p.s1 - p.s0) * k, tile: p.tile, col, a: p.a * (p.add ? 1 - k : (1 - k) * Math.min(1, p.t * 5)), rot: p.rot, d };
        (p.add ? addQ : alphaQ).push(item);
      }
      // per-aircraft effects: muzzle flashes, nav lights, afterburner, fire, wingtip vortices
      const ribbons = [];
      drawn.forEach((x) => {
        const a = x.a, s = x.s, Aa = axes(a.yaw, a.pitch, a.roll), m = C.aircraftMesh(a.def.shape).m;
        const W2 = (p) => [a.x + (Aa.f[0] * p[0] + Aa.r[0] * p[1] + Aa.u[0] * p[2]) * SCALE_AC, a.y + (Aa.f[1] * p[0] + Aa.r[1] * p[1] + Aa.u[1] * p[2]) * SCALE_AC, a.z + (Aa.f[2] * p[0] + Aa.r[2] * p[1] + Aa.u[2] * p[2]) * SCALE_AC];
        if (x.hidden) return;
        if (a.ctrl.fire && !a.downT && !a.over && x.d < 400) m.guns.forEach((g) => { if (rnd() < 0.7) { const p = W2(g); addQ.push({ x: p[0], y: p[1], z: p[2], s: 0.35 + rnd() * 0.35, tile: 2, col: [3, 2, 1], a: 1, rot: rnd() * 6, d: x.d }); } });
        if (x.d < 260) m.lights.forEach((l) => {
          const p = W2(l.p), blink = l.c === "white" ? (((M.t + a.id * 0.37) % 1.2) < 0.08 ? 2.5 : 0.5) : 1;
          const c = l.c === "red" ? [2, 0.1, 0.05] : l.c === "green" ? [0.1, 2, 0.4] : [2, 2, 2];
          addQ.push({ x: p[0], y: p[1], z: p[2], s: (0.07 + E.lights * 0.08 + x.d * 0.0012) * blink, tile: 3, col: c, a: 0.5 + E.lights * 0.5, rot: 0, d: x.d });
        });
        if (a.def.shape === "jet" && x.o) m.exhaust.forEach((e) => { const p = W2(e), b = x.o.burn; if (b > 0.05) addQ.push({ x: p[0], y: p[1], z: p[2], s: 0.35 + b * 0.7, tile: 3, col: [2, 1.2, 0.6], a: b, rot: 0, d: x.d }); });
        if (a.downT || a.hp < a.def.hp * 0.3) { const p = W2(m.exhaust[0] || [1, 0, 0]); if (rnd() < 0.8) spawn({ x: p[0], y: p[1], z: p[2], vx: a.vx * 0.1, vy: a.vy * 0.1, vz: 0.4, g: 0, t: 0, life: 0.35, s0: 0.5, s1: 1.4, tile: 2, col: [3, 1.4, 0.4], a: 1, add: true, rot: rnd() * 6, drag: 1 }); }
        // wingtip vortices on hard turns, contrails up high
        if (Q.trails) {
          const on = !a.downT && (s.g > 3.6 || a.z > 270) && x.d < 450;
          s.trailT -= simDt;
          if (s.trailT <= 0 && simDt > 0) {
            s.trailT = 0.04;
            m.tips.forEach((tp, k) => { const p = W2(tp); s.tips[k].push({ x: p[0], y: p[1], z: p[2], t: M.t, on }); if (s.tips[k].length > 36) s.tips[k].shift(); });
          }
          ribbons.push(s);
        }
      });
      // tracers and rockets
      const strk = [];
      for (const sh of M.shots) {
        const d = Math.hypot(sh.x - cam.x, sh.y - cam.y, sh.z - cam.z); if (d > far * 0.7) continue;
        if (sh.kind === "flak") continue;
        if (sh.kind === "bullet") { strk.push({ a: [sh.x - sh.vx * 0.045, sh.y - sh.vy * 0.045, sh.z - sh.vz * 0.045], b: [sh.x, sh.y, sh.z], w: Math.max(0.07, d * 0.0016), col: sh.team === "blue" ? [2.4, 1.9, 0.9] : [2.6, 1.0, 0.6], al: 1 }); continue; }
        if (sh.kind === "rocket") {
          addQ.push({ x: sh.x, y: sh.y, z: sh.z, s: 0.55, tile: 3, col: [3, 2.2, 1.2], a: 1, rot: 0, d });
          if (rnd() < 0.85) spawn({ x: sh.x, y: sh.y, z: sh.z, vx: (rnd() - 0.5) * 0.4, vy: (rnd() - 0.5) * 0.4, vz: 0.3, g: 0, t: 0, life: 1.6, s0: 0.35, s1: 1.6, tile: 0, col: [0.7, 0.7, 0.7], a: 0.55, rot: rnd() * 6, drag: 1.5 });
        } else alphaQ.push({ x: sh.x, y: sh.y, z: sh.z, s: 0.35, tile: 6, col: [0.04, 0.04, 0.04], a: 1, rot: 0, d });
      }
      // clouds join the sorted alpha list
      const cl = E.cloudLit, cd = E.cloudDark, ox = wind[0] * M.t, oy = wind[1] * M.t;
      let inCloud = 0;
      clouds.forEach((c) => {
        let x = ((c.x + ox - CORG) % WRAP + WRAP) % WRAP + CORG, y = ((c.y + oy - CORG) % WRAP + WRAP) % WRAP + CORG;
        const d0 = Math.hypot(x - cam.x, y - cam.y);
        if (d0 > far * 1.05 + c.size) return;
        if (!visible(x, y, c.base + c.size * 0.3, c.size * 1.6)) return;
        c.puffs.forEach((p) => {
          const px = x + p.dx, py = y + p.dy, d = Math.hypot(px - cam.x, py - cam.y, p.z - cam.z);
          const near = clamp((d - p.s * 0.25) / (p.s * 0.9), 0, 1);
          inCloud = Math.max(inCloud, 1 - d / (p.s * 0.8));
          if (near <= 0) return;
          const shade = clamp((p.z - p.base) / (c.size * 0.55), 0, 1), sunSide = Math.max(0, ((px - cam.x) * E.sunDir[0] + (py - cam.y) * E.sunDir[1] + (p.z - cam.z) * E.sunDir[2]) / d);
          const lc = mixv(cd, cl, 0.45 + shade * 0.55), glow = 1 + Math.pow(sunSide, 6) * 0.5;
          alphaQ.push({ x: px, y: py, z: p.z, s: p.s, tile: p.tile, col: [lc[0] * glow, lc[1] * glow, lc[2] * glow], a: 0.92 * near * (E.W.low ? 0.95 : 0.85), rot: p.rot, d, cloud: true, top: mixv(cd, cl, 1), bot: mixv(cd, cl, 0.25 + shade * 0.4) });
        });
      });
      // alpha pass, sorted back to front
      let nq = 0;
      alphaQ.sort((p, q2) => q2.d - p.d);
      for (const it of alphaQ) { if (nq >= MAXQ - 400) break; quad(arr, nq++, it.x, it.y, it.z, it.s, A, it.tile, it.col[0], it.col[1], it.col[2], it.a, it.rot); }
      // ribbons (white, fading)
      ribbons.forEach((s) => s.tips.forEach((tp) => {
        for (let i = 1; i < tp.length && nq < MAXQ - 300; i++) {
          const p0 = tp[i - 1], p1 = tp[i]; if (!p0.on || !p1.on) continue;
          const a0 = 1 - (M.t - p0.t) / 1.4, a1 = 1 - (M.t - p1.t) / 1.4; if (a1 <= 0) continue;
          const dd = Math.hypot(p1.x - cam.x, p1.y - cam.y, p1.z - cam.z);
          streak(arr, nq++, p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, Math.max(0.05, dd * 0.0013), camPos, 5, lit[0] * 2.4, lit[1] * 2.4, lit[2] * 2.4, Math.max(0, a1) * 0.5, Math.max(0, a0) * 0.5);
        }
      }));
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      C.env(C.progs.part, E);
      C.drawParticles(E, nq, false);
      // additive pass
      nq = 0;
      for (const it of addQ) { if (nq >= MAXQ - 200) break; quad(arr, nq++, it.x, it.y, it.z, it.s, A, it.tile, it.col[0], it.col[1], it.col[2], it.a, it.rot); }
      for (const s of strk) { if (nq >= MAXQ) break; streak(arr, nq++, s.a[0], s.a[1], s.a[2], s.b[0], s.b[1], s.b[2], s.w, camPos, 3, s.col[0], s.col[1], s.col[2], s.al); }
      gl.blendFunc(gl.ONE, gl.ONE);
      C.drawParticles(E, nq, true);
      gl.depthMask(true); gl.disable(gl.BLEND);
      void DEPTH;

      /* ----- overlay effects (the HUD is drawn on top by the interface) ----- */
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ow, oh);
      if (inCloud > 0) { ctx.fillStyle = "rgba(236,240,246," + Math.min(0.8, inCloud * 1.25).toFixed(3) + ")"; ctx.fillRect(0, 0, ow, oh); }
      if (E.W.rain) {
        ctx.strokeStyle = "rgba(210,220,235,.28)"; ctx.lineWidth = Math.max(1, ow / 1200); ctx.beginPath();
        const sp = M.player ? M.player.speed : 10;
        for (let i = 0; i < 90; i++) { const x = (Math.sin(i * 12.9898 + tt * 3.1) * 0.5 + 0.5) * ow, y = ((i * 0.618 + tt * (1.6 + sp * 0.05)) % 1) * oh, L = oh * (0.03 + sp * 0.002); ctx.moveTo(x, y); ctx.lineTo(x - L * 0.18, y + L); }
        ctx.stroke();
      }
      R.inCloud = inCloud;
    };

    R.weatherInfo = () => ({ id: E.weather, name: E.W.name, time: world.def.time });
    R.destroy = function () {
      try { const ext = gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); } catch (e) { /* ignore */ }
      if (glc.parentNode) glc.parentNode.removeChild(glc);
      lost = true;
    };
    R.setQuality(opts.quality || "medium");
    return R;
  }

  /* ================= The hangar viewer ================= */
  function viewer(canvas) {
    if (typeof document === "undefined") return null;
    let gl = null;
    const attrs = { antialias: true, alpha: false, depth: true, stencil: false, premultipliedAlpha: false };
    try { gl = canvas.getContext("webgl", attrs) || canvas.getContext("experimental-webgl", attrs); } catch (e) { gl = null; }
    if (!gl) return null;
    let C;
    try { C = Core(gl); C.prog("floor", FLOOR_V, FLOOR_F); } catch (e) { if (root.console) console.warn("Hangar viewer unavailable:", e.message); return null; }
    const V = { yaw: 2.35, pitch: 0.2, dist: 17, tYaw: 2.35, tPitch: 0.2, tDist: 17, auto: true, def: null, look: null, t: 0, lastNow: 0, prop: 0, idle: 0 };
    // hangar shell: an arched roof with ribs, an open door with daylight
    const shell = (() => {
      const MM = new Models._Mesh(7);
      const L = (c, k) => [c[0], c[1], c[2], k || 0, 0, 0, 0];
      const wall = lin("#3a4048"), rib = lin("#59606a"), door = [3.2, 3.0, 2.6];
      const R0 = 24, len = 64, segs = 28;
      for (let i = 0; i < 12; i++) {
        const x0 = -len / 2 + (i / 12) * len, x1 = -len / 2 + ((i + 1) / 12) * len;
        for (let j = 0; j < segs; j++) {
          const a0 = (j / segs) * Math.PI, a1 = ((j + 1) / segs) * Math.PI;
          const p = (x, a) => [x, Math.cos(a) * R0, Math.sin(a) * R0 * 0.62 - 0.02];
          const n0 = [0, -Math.cos(a0), -Math.sin(a0)], n1 = [0, -Math.cos(a1), -Math.sin(a1)];
          const shade = 0.75 + 0.25 * Math.sin(j * 1.7 + i) * 0.2;
          const c = [wall[0] * shade, wall[1] * shade, wall[2] * shade];
          MM.tri(p(x0, a0), p(x1, a0), p(x1, a1), n0, n0, n1, L(c), L(c), L(c));
          MM.tri(p(x0, a0), p(x1, a1), p(x0, a1), n0, n1, n1, L(c), L(c), L(c));
        }
      }
      for (let i = 0; i <= 11; i++) {
        const x = -len / 2 + (i / 11) * len;
        for (let j = 0; j < segs; j++) {
          const a0 = (j / segs) * Math.PI, a1 = ((j + 1) / segs) * Math.PI, r = R0 - 0.35;
          const p = (a, dx, rr) => [x + dx, Math.cos(a) * rr, Math.sin(a) * rr * 0.62];
          const n = [0, -Math.cos((a0 + a1) / 2), -Math.sin((a0 + a1) / 2)];
          MM.poly([p(a0, -0.18, r), p(a0, 0.18, r), p(a1, 0.18, r), p(a1, -0.18, r)], L(rib), n);
          MM.poly([p(a0, 0.18, r), p(a0, 0.18, R0), p(a1, 0.18, R0), p(a1, 0.18, r)], L(rib), [1, 0, 0]);
          MM.poly([p(a0, -0.18, R0), p(a0, -0.18, r), p(a1, -0.18, r), p(a1, -0.18, R0)], L(rib), [-1, 0, 0]);
        }
      }
      // back wall and the bright door opening
      const end = (x, k, nx) => { for (let j = 0; j < segs; j++) { const a0 = (j / segs) * Math.PI, a1 = ((j + 1) / segs) * Math.PI; MM.tri([x, 0, 0], [x, Math.cos(a0) * R0, Math.sin(a0) * R0 * 0.62], [x, Math.cos(a1) * R0, Math.sin(a1) * R0 * 0.62], [nx, 0, 0], [nx, 0, 0], [nx, 0, 0], L(k === 5 ? door : wall, k)); } };
      end(-len / 2, 0, 1);
      // the open door: an outdoor view in horizontal bands (apron, a distant tree line, sky), so it never reads as a white slab
      const Hd = R0 * 0.62, dc = (z) => {
        const k = [[0, [0.42, 0.42, 0.4]], [1.1, [0.5, 0.5, 0.48]], [1.15, [0.2, 0.27, 0.18]], [2.4, [0.32, 0.42, 0.3]], [2.45, [1.05, 1.1, 1.15]], [6, [0.72, 0.88, 1.1]], [Hd, [0.36, 0.55, 0.92]]];
        for (let i = 1; i < k.length; i++) if (z <= k[i][0]) { const t = (z - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return k[i - 1][1].map((v, c) => v + (k[i][1][c] - v) * t); }
        return k[k.length - 1][1];
      };
      const zs = [0, 1.1, 1.15, 2.4, 2.45, 4, 6, 8, 10, 11.5, 12.8, 13.8, 14.5, 14.85, Hd];
      for (let i = 0; i < zs.length - 1; i++) {
        const z0 = zs[i], z1 = zs[i + 1], w = (z) => R0 * Math.sqrt(Math.max(0, 1 - (z / Hd) * (z / Hd))), x = len / 2, nx = [-1, 0, 0];
        const a = [x, -w(z0), z0], b = [x, w(z0), z0], c = [x, w(z1), z1], d = [x, -w(z1), z1];
        MM.tri(a, b, c, nx, nx, nx, L(dc(z0), 5), L(dc(z0), 5), L(dc(z1), 5)); MM.tri(a, c, d, nx, nx, nx, L(dc(z0), 5), L(dc(z1), 5), L(dc(z1), 5));
      }
      // door frame posts and header
      [-1, 1].forEach((sd) => { const y = sd * R0 * 0.55; MM.poly([[len / 2 - 0.3, y - 0.5, 0], [len / 2 - 0.3, y + 0.5, 0], [len / 2 - 0.3, y + 0.5, Hd * 0.84], [len / 2 - 0.3, y - 0.5, Hd * 0.84]], L(rib), [-1, 0, 0]); });
      // lamps
      [-9, 0, 9].forEach((x) => { const from = MM.n; const box = (c, hx, hy, hz, col, k) => { MM.poly([[c[0] - hx, c[1] - hy, c[2] - hz], [c[0] + hx, c[1] - hy, c[2] - hz], [c[0] + hx, c[1] + hy, c[2] - hz], [c[0] - hx, c[1] + hy, c[2] - hz]], L(col, k), [0, 0, -1]); }; box([x, 0, 10.4], 1.2, 0.5, 0, [6, 5.6, 4.8], 5); void from; });
      return { m: { data: new Float32Array(MM.d), count: MM.n }, buf: C.buffer(new Float32Array(MM.d)) };
    })();
    const floor = C.buffer(new Float32Array([-40, -40, 0, 40, -40, 0, 40, 40, 0, -40, -40, 0, 40, 40, 0, -40, 40, 0]));
    const E = {
      sunDir: (() => { const v = [0.35, -0.3, 0.88], l = Math.hypot(v[0], v[1], v[2]); return v.map((x) => x / l); })(), sunCol: [2.4, 2.25, 2.0],
      top: [0.03, 0.035, 0.04], hor: [0.22, 0.23, 0.25], ambSky: [0.16, 0.18, 0.22], ambGnd: [0.07, 0.06, 0.05], fogDen: 0, fogH: 100, far: 400, expo: 1.05, time: 0, cam: [0, 0, 0],
    };
    const motes = Array.from({ length: 70 }, () => ({ x: (Math.random() - 0.5) * 24, y: (Math.random() - 0.5) * 16, z: Math.random() * 9, p: Math.random() * 6 }));
    V.set = function (def, paint, emblem, team) {
      V.def = def; V.look = { c: paint.c, pattern: paint.pattern || "plain", emblem: emblem || "star", team: team || "blue" };
      V.colors = scheme(paint.c, V.look.pattern, V.look.team);
    };
    V.drag = function (dx, dy) { V.tYaw -= dx * 0.008; V.tPitch = clamp(V.tPitch + dy * 0.006, -0.05, 1.0); V.auto = false; V.idle = 0; };
    V.zoom = function (k) { V.tDist = clamp(V.tDist * k, 9, 21); V.idle = 0; };
    V.frame = function (now) {
      if (gl.isContextLost() || !V.def) return;
      const dt = V.lastNow ? Math.min(0.05, (now - V.lastNow) / 1000) : 0.016; V.lastNow = now; V.t += dt; V.idle += dt;
      if (V.idle > 4) V.auto = true;
      if (V.auto) V.tYaw += dt * 0.22;
      V.yaw += (V.tYaw - V.yaw) * Math.min(1, dt * 6); V.pitch += (V.tPitch - V.pitch) * Math.min(1, dt * 6); V.dist += (V.tDist - V.dist) * Math.min(1, dt * 6);
      V.prop += dt * 9;
      const dpr = Math.min(root.devicePixelRatio || 1, 2);
      const w = Math.max(16, Math.round(canvas.clientWidth * dpr)), h = Math.max(16, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      const mesh = C.aircraftMesh(V.def.shape), st = mesh.m.stance, k = SCALE_AC * 3.2;
      // camera orbiting the aircraft
      const target = [0, 0, 2.2], cy = Math.cos(V.yaw), sy = Math.sin(V.yaw), cp = Math.cos(V.pitch), sp = Math.sin(V.pitch);
      const cam = [target[0] + cy * cp * V.dist, target[1] + sy * cp * V.dist, target[2] + sp * V.dist + 0.6];
      const dx = target[0] - cam[0], dy = target[1] - cam[1], dz = target[2] - cam[2];
      const A = axes(Math.atan2(dy, dx), Math.atan2(dz, Math.hypot(dx, dy)), 0);
      const tanH = Math.tan(0.9 / 2) * Math.max(1, (w / h) / 1.6), tanV = tanH * h / w;
      E.cam = cam; E.vp = viewProj(A, tanH, tanV, 0.3, 300); E.time = V.t;
      gl.viewport(0, 0, w, h); gl.clearColor(0.02, 0.025, 0.03, 1);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const Pl = C.progs.lit; C.env(Pl, E); C.tex(Pl, "uInfo", 2, C.white); C.tex(Pl, "uCloudSh", 6, C.white); C.u4(Pl, "uCSh", 0, 0, 0, 0); C.u1(Pl, "uN", 1); C.u1(Pl, "uK", 1); C.u1(Pl, "uNight", 0);
      C.drawLit(E, shell, new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), [-cam[0], -cam[1], -cam[2]], 1, null, { noSh: true });
      // the aircraft and its reflection
      const yawAc = 0.0, Aa = axes(yawAc, st.pitch, 0), ground = st.ground * k;
      const o = { mesh, A: Aa, scale: k, pos: [-cam[0], -cam[1], ground - cam[2]], colors: V.colors, pattern: PATTERN[V.look.pattern] || 0, emblem: Math.max(0, EMBLEM_IDS.indexOf(V.look.emblem)), gear: true, ord: 99, prop: V.prop, disc: 0, lights: 0.6, shade: 1, ail: Math.sin(V.t * 0.9) * 0.12, elev: Math.sin(V.t * 0.7) * 0.1, rud: Math.sin(V.t * 0.5) * 0.12, pass: "opaque" };
      const Am = { f: [Aa.f[0], Aa.f[1], -Aa.f[2]], r: [Aa.r[0], Aa.r[1], -Aa.r[2]], u: [Aa.u[0], Aa.u[1], -Aa.u[2]] };
      C.env(C.progs.air, E);
      C.drawAircraft(E, Object.assign({}, o, { A: Am, pos: [-cam[0], -cam[1], -ground - cam[2]] }));
      // floor over the reflection
      const Pf = C.progs.floor; C.env(Pf, E); C.tex(Pf, "uNoise", 0, C.noise);
      C.u4v(Pf, "uLamp", new Float32Array([-9, 0, 0.55, 6, 0, 0, 0.75, 7, 9, 0, 0.55, 6])); C.u3(Pf, "uRing", [0.55, 0.42, 0.08]); C.u1(Pf, "uFloorA", 0.8);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      C.only(C.attrs(Pf, floor, 3, [["aPos", 3, 0]])); gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disable(gl.BLEND);
      C.drawAircraft(E, o);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      C.drawAircraft(E, Object.assign({}, o, { pass: "glass" }));
      // dust in the light
      gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      let nq = 0;
      motes.forEach((m) => { const z = (m.z + V.t * 0.15) % 9 + 0.5, x = m.x + Math.sin(V.t * 0.3 + m.p) * 0.6; quad(C.partArr, nq++, x, m.y, z, 0.045, A, 3, 0.9, 0.85, 0.7, 0.35 + 0.3 * Math.sin(V.t + m.p)); });
      [-9, 0, 9].forEach((x) => quad(C.partArr, nq++, x, 0, 10.2, 2.6, A, 3, 1, 0.95, 0.85, 0.35));
      C.env(C.progs.part, E); C.drawParticles(E, nq, true);
      gl.depthMask(true); gl.disable(gl.BLEND);
    };
    V.destroy = function () { try { const ext = gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); } catch (e) { /* ignore */ } };
    return V;
  }

  /** True if this browser can run the WebGL renderer. */
  let support = null;
  function supported() {
    if (support != null) return support;
    try { const c = document.createElement("canvas"), g = c.getContext("webgl") || c.getContext("experimental-webgl"); support = !!g; if (g) { const x = g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } } catch (e) { support = false; }
    return support;
  }

  AGC.Render3D = { create, viewer, supported, QUALITY, WEATHER, TIMES, environment, axes, _scheme: scheme };
})(typeof window !== "undefined" ? window : globalThis);
