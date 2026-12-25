/* PRIMAL · view/sky.js · sky dome, clouds, sun and moon, stars, and the light and haze they give at each hour. */
import * as THREE from "three";
import { U, GLSL_SKY } from "./gfx.js";
import { clamp, lerp, smooth } from "../core/util.js";

const C = (r, g, b) => new THREE.Color(r, g, b);
// colour keys by sun height (sine of elevation)
const KEYS = [
  { e: -0.35, zen: C(0.0045, 0.0085, 0.022), hor: C(0.012, 0.02, 0.036), sun: C(0.16, 0.23, 0.38), amb: 0.16 },
  { e: -0.12, zen: C(0.018, 0.03, 0.075), hor: C(0.1, 0.075, 0.095), sun: C(0.16, 0.2, 0.34), amb: 0.24 },
  { e: 0.0, zen: C(0.07, 0.115, 0.25), hor: C(0.62, 0.3, 0.17), sun: C(1.5, 0.52, 0.16), amb: 0.5 },
  { e: 0.13, zen: C(0.12, 0.23, 0.48), hor: C(0.72, 0.52, 0.36), sun: C(3.1, 1.75, 0.82), amb: 0.8 },
  { e: 0.4, zen: C(0.12, 0.3, 0.66), hor: C(0.56, 0.66, 0.72), sun: C(4.1, 3.25, 2.25), amb: 1.0 },
  { e: 1.0, zen: C(0.1, 0.29, 0.7), hor: C(0.52, 0.66, 0.76), sun: C(4.5, 3.9, 3.05), amb: 1.12 },
];
const mix = (a, b, t, out) => out.setRGB(lerp(a.r, b.r, t), lerp(a.g, b.g, t), lerp(a.b, b.b, t));

export class Sky {
  constructor(gfx) {
    this.gfx = gfx; const g = new THREE.SphereGeometry(3600, 32, 20);
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uSunPos: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uPhase: { value: 0.3 }, uStorm: { value: 0 }, uFlash: { value: 0 } },
      vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; gl_Position.z *= 0.99999; }",
      fragmentShader: `varying vec3 vD; uniform float uTime, uCloud, uStorm, uFlash, uPhase; uniform vec3 uWind, uSunPos, uMoon; uniform sampler2D uNoise; ${GLSL_SKY}
        float fb(vec2 p){ return texture2D(uNoise, p).r * 0.55 + texture2D(uNoise, p * 2.7 + 0.31).r * 0.27 + texture2D(uNoise, p * 7.1 + 0.7).a * 0.13 + texture2D(uNoise, p * 19.0).g * 0.05; }
        float h3(vec3 p){ p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
        void main(){ vec3 d = normalize(vD); vec3 c = skyBase(d); float s = max(dot(d, uSunPos), 0.0), up = smoothstep(-0.02, 0.05, d.y);
          float day = smoothstep(-0.1, 0.1, uSunPos.y);
          if (uNight > 0.02 && d.y > 0.0) { vec3 q = floor(d * 210.0); float st = h3(q); vec3 f = fract(d * 210.0) - 0.5; float tw = 0.7 + 0.3 * sin(uTime * 2.0 + st * 90.0); c += vec3(0.75, 0.85, 1.0) * step(0.9965, st) * smoothstep(0.42, 0.05, length(f)) * uNight * tw * 1.1 * smoothstep(0.0, 0.25, d.y); float mw = pow(texture2D(uNoise, vec2(atan(d.x + d.y * 0.6, d.z) * 0.32, d.y * 0.4)).r, 2.0) * exp(-pow((d.x * 0.7 + d.y * 0.4 - d.z * 0.3) * 2.6, 2.0)); c += vec3(0.03, 0.036, 0.055) * mw * uNight; }
          c += vec3(12.0, 9.5, 6.0) * smoothstep(0.99955, 0.99975, s) * day * (1.0 - uStorm);
          { float m = dot(d, uMoon); vec3 mx = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0))); vec3 my = cross(mx, uMoon); vec2 mp = vec2(dot(d, mx), dot(d, my)) / 0.028; float r = dot(mp, mp); if (m > 0.0 && r < 1.0) { vec3 mn = vec3(mp, sqrt(1.0 - r)); float ph = smoothstep(-0.1, 0.25, dot(mn, normalize(vec3(cos(uPhase), 0.1, sin(uPhase))))); c = mix(c, vec3(1.0, 0.97, 0.86) * (0.72 + 0.4 * texture2D(uNoise, mp * 0.13).r) * (0.03 + ph) * 0.95, max(uNight, 0.12) * (1.0 - uStorm)); } c += vec3(0.05, 0.07, 0.11) * pow(max(m, 0.0), 60.0) * uNight; }
          // two decks of cloud: tall cumulus and thin high streaks
          if (d.y > 0.005) { vec2 uv = d.xz / (d.y + 0.13); vec2 mv = uWind.xy * uTime * 0.0011; float cov = mix(0.63, 0.3, uCloud); float n = fb(uv * 0.055 + mv), n2 = fb(uv * 0.055 + mv + uSunPos.xz * 0.012); float a = smoothstep(cov, cov + 0.2, n) * smoothstep(0.0, 0.16, d.y); float lit = clamp(0.62 + (n - n2) * 5.0, 0.0, 1.25); vec3 sunc = uSunCol * 0.24; vec3 cc = mix(uHor * 0.55 + uZen * 0.25, uHor * 0.75 + sunc, lit); cc *= mix(1.0, 0.42, uStorm); cc += uSunCol * pow(s, 22.0) * (1.0 - a) * 0.9 * a; cc *= 1.0 - smoothstep(cov + 0.1, cov + 0.42, n) * 0.34; c = mix(c, cc, a * 0.94);
            float ci = smoothstep(0.5, 0.85, fb(vec2(uv.x * 0.018 + uv.y * 0.004, uv.y * 0.06) + mv * 0.5)); c = mix(c, uHor * 0.8 + sunc * 0.9, ci * 0.32 * (1.0 - a) * smoothstep(0.05, 0.3, d.y)); }
          c += vec3(0.6, 0.7, 1.0) * uFlash * (0.25 + 0.75 * texture2D(uNoise, d.xz * 0.4).r);
          c = mix(skyBase(normalize(vec3(d.x, 0.03, d.z))), c, up); gl_FragColor = vec4(c, 1.0); }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; gfx.scene.add(this.mesh); this.k = { zen: C(0, 0, 0), hor: C(0, 0, 0), sun: C(0, 0, 0) }; this.flash = 0;
  }
  /** hour 0..24, wx = {rain, cloud, fog, wind, storm}. */
  update(hour, wx, dt, env) {
    const a = ((hour - 6) / 24) * Math.PI * 2, tilt = 0.42, sy = Math.sin(a) * Math.cos(tilt * 0.6), sun = this.mat.uniforms.uSunPos.value.set(Math.cos(a), Math.sin(a) * 0.92, Math.sin(a) * tilt + 0.18).normalize(); void sy; const e = sun.y;
    const moon = this.mat.uniforms.uMoon.value.set(-Math.cos(a) * 0.9, -Math.sin(a) * 0.85 + 0.12, 0.35).normalize(); this.mat.uniforms.uPhase.value = 0.6 + (env.day % 8) * 0.28;
    let i = 0; while (i < KEYS.length - 2 && e > KEYS[i + 1].e) i++; const A = KEYS[i], Bk = KEYS[i + 1], t = clamp((e - A.e) / (Bk.e - A.e)), k = this.k; mix(A.zen, Bk.zen, t, k.zen); mix(A.hor, Bk.hor, t, k.hor); mix(A.sun, Bk.sun, t, k.sun); let amb = lerp(A.amb, Bk.amb, t);
    const gloom = clamp(wx.cloud * 0.55 + wx.storm * 0.45), night = smooth(0.02, -0.2, e), grey = (c, q, b) => { const l = (c.r + c.g + c.b) / 3; c.setRGB(lerp(c.r, l * 0.92, q) * b, lerp(c.g, l * 0.99, q) * b, lerp(c.b, l * 1.05, q) * b); };
    grey(k.zen, gloom * 0.85, 1 - gloom * 0.2 + (1 - night) * gloom * 0.35); grey(k.hor, gloom * 0.8, 1 - gloom * 0.34); k.sun.multiplyScalar(1 - gloom * 0.86);
    this.flash *= Math.exp(-dt * 7); this.mat.uniforms.uFlash.value = this.flash; this.mat.uniforms.uStorm.value = gloom;
    U.uZen.value.copy(k.zen); U.uHor.value.copy(k.hor); U.uSunCol.value.copy(k.sun); U.uSunDir.value.copy(e > -0.07 ? sun : moon); if (e > -0.14 && e < 0.02) { const f = Math.abs(e + 0.07) / 0.08; U.uSunCol.value.multiplyScalar(clamp(f)); }
    U.uGlow.value = (1 - gloom) * (1 - night * 0.8); U.uNight.value = night; U.uCloud.value = clamp(wx.cloud);
    const g = this.gfx; g.sun.color.copy(U.uSunCol.value); g.sun.intensity = 1; const fl = this.flash * 2.5;
    g.hemi.color.setRGB(k.zen.r * 0.55 + k.hor.r * 0.75 + 0.02 + fl, k.zen.g * 0.55 + k.hor.g * 0.8 + 0.025 + fl, k.zen.b * 0.55 + k.hor.b * 0.8 + 0.04 + fl); g.hemi.groundColor.setRGB(k.hor.r * 0.26 + k.sun.r * 0.045, k.hor.g * 0.25 + k.sun.g * 0.048, k.hor.b * 0.14 + k.sun.b * 0.025); g.hemi.intensity = amb * 2.2 + night * 1.5;
    const dawn = smooth(4.2, 5.8, hour) * smooth(9.4, 6.8, hour); const dens = 0.00062 + wx.fog * 0.009 + wx.rain * 0.0042 + dawn * 0.0006 + (env.humid || 0) * 0.0006;
    U.uFog.value.set(dens, 0.017, env.groundY ?? 8, dawn * 0.4 * (env.humid || 0) + wx.fog * 0.5 + night * 0.1);
    g.shaftAmt = (0.018 + 0.13 * (env.canopy || 0)) * (1 - gloom) * (1 + dawn * 1.4) * (1 - night * 0.6) * smooth(-0.05, 0.12, Math.abs(e)); const target = lerp(0.62, 2.15, night) * (1 + (env.canopy || 0) * (1.25 - night * 0.5)) * (1 + gloom * 0.25) * (1 + (env.cave || 0) * 1.1); g.exposure = g.exposure + (target - g.exposure) * (1 - Math.exp(-dt * 1.4));
    this.sunY = e; this.night = night;
  }
}
