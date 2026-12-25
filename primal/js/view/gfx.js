/* PRIMAL · view/gfx.js
   The render pipeline. Shared shader uniforms, one patch that every material goes through (wind, haze, cloud and
   canopy shade, wetness), and the frame: world -> water and particles -> light shafts and occlusion -> bloom -> grade. */
import * as THREE from "three";
import { clamp } from "../core/util.js";

export const U = {
  uTime: { value: 0 }, uWind: { value: new THREE.Vector3(0.8, 0.6, 0.5) }, // direction xz, strength
  uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uSunCol: { value: new THREE.Color(1, 0.95, 0.85) },
  uZen: { value: new THREE.Color(0.2, 0.42, 0.8) }, uHor: { value: new THREE.Color(0.7, 0.8, 0.88) }, uGlow: { value: 0.5 },
  uFog: { value: new THREE.Vector4(0.0016, 0.022, 8, 0) }, // density, falloff per metre, base height, ground mist
  uWet: { value: 0 }, uCloud: { value: 0.4 }, uNight: { value: 0 }, uDry: { value: 0 },
  uFocus: { value: new THREE.Vector4(0, 0, 0, 1) }, // player: plants bend away; w = radius
  uFocus2: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -999, 0, 0)) }, // other large bodies moving the undergrowth
  uMapA: { value: null }, uMapB: { value: null }, uNoise: { value: null }, uCave: { value: 0 }, uShadowR: { value: 60 },
};

export const GLSL_SKY = /* glsl */`
uniform vec3 uSunDir, uSunCol, uZen, uHor; uniform float uGlow, uNight;
vec3 skyBase(vec3 d){
  float y = max(d.y, 0.0), s = max(dot(d, uSunDir), 0.0);
  vec3 c = mix(uHor, uZen, 1.0 - pow(1.0 - y, 3.2));
  float low = pow(1.0 - y, 5.0);
  c += uSunCol * (pow(s, 6.0) * 0.16 * low + pow(s, 48.0) * 0.22) * uGlow;
  return c;
}`;

export const GLSL_WORLD = /* glsl */`
uniform float uTime, uWet, uCloud, uDry, uCave; uniform vec3 uWind; uniform vec4 uFog, uFocus; uniform vec4 uFocus2[4]; uniform sampler2D uMapA, uMapB, uNoise; uniform float uShadowR;
vec2 mapUv(vec2 p){ return p / 3072.0 + 0.5 + 0.5/1024.0; }
`;
const FOG = /* glsl */`
vec3 applyHaze(vec3 col, vec3 wp){
  vec3 v = wp - cameraPosition; float d = length(v); vec3 dir = v / max(d, 1e-3);
  float k = uFog.y, h0 = cameraPosition.y - uFog.z, dy = v.y * k;
  float integ = abs(dy) > 1e-3 ? (1.0 - exp(-dy)) / dy : 1.0;
  float amt = uFog.x * exp(-max(h0, -20.0) * k) * integ * d;
  float mist = uFog.w * smoothstep(16.0, 0.0, wp.y - uFog.z) * smoothstep(10.0, 160.0, d) * 0.55;
  float f = 1.0 - exp(-amt - mist);
  vec3 hz = skyBase(normalize(vec3(dir.x, max(dir.y, 0.03) , dir.z)));
  return mix(col, hz, clamp(f, 0.0, 1.0) * (1.0 - uCave));
}`;

/** Every material passes through here. opts: { sway, leaf, wet, terrainShade, vert, frag, uniforms, key } */
export function patch(mat, o = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vWP;\n${GLSL_WORLD}\n${o.vertPars || ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${o.vert || ""}`)
      .replace("#include <project_vertex>", `${o.vertLate || ""}\n#include <project_vertex>\n{ vec4 wp4 = vec4(transformed,1.0);\n#ifdef USE_INSTANCING\n wp4 = instanceMatrix * wp4;\n#endif\n vWP = (modelMatrix * wp4).xyz; }`);
    if (o.normalVert) s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${o.normalVert}`);
    const lights = THREE.ShaderChunk.lights_fragment_begin.replace("getDirectionalLightInfo( directionalLight, directLight );", `getDirectionalLightInfo( directionalLight, directLight );
      directLight.color *= sunMask(vWP);`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vWP;\n${GLSL_WORLD}\n${GLSL_SKY}\n${FOG}
      float canopyAt(vec3 p){ return texture2D(uMapB, mapUv(p.xz)).b; }
      float sunMask(vec3 p){
        float c = texture2D(uNoise, p.xz * 0.0007 + uTime * vec2(0.0022, 0.0013)).r;
        float cl = 1.0 - smoothstep(0.62 - uCloud * 0.55, 0.86 - uCloud * 0.5, c) * 0.72;
        ${o.noCanopy ? "" : "float dd = max(abs(p.x - uFocus.x), abs(p.z - uFocus.z)); cl *= 1.0 - canopyAt(p) * 0.62 * smoothstep(uShadowR * 0.72, uShadowR * 0.96, dd);"}
        return cl; }
      ${o.fragPars || ""}`)
      .replace("#include <lights_fragment_begin>", lights)
      .replace("#include <lights_fragment_end>", `
      ${o.noCanopy ? "" : "irradiance *= mix(vec3(1.0), vec3(0.94, 0.94, 0.82), canopyAt(vWP));"} irradiance *= mix(1.0, 0.16, uCave);
      #include <lights_fragment_end>\n${o.lights || ""}`)
      .replace("#include <fog_fragment>", `${o.late || ""}\ngl_FragColor.rgb = applyHaze(gl_FragColor.rgb, vWP);`);
    if (o.map) s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", o.map);
    if (o.color) s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", o.color);
    if (o.normal) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${o.normal}`);
    if (o.normalBegin) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", o.normalBegin);
    if (o.rough) s.fragmentShader = s.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${o.rough}`);
    mat.userData.shader = s;
  };
  mat.customProgramCacheKey = () => o.key || mat.type;
  return mat;
}

/** Everyday solid material: props, buildings, rocks. Vertex colours, wetness and a hint of sky reflection. */
export function solid(opts = {}, o = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, ...opts });
  return patch(m, {
    key: "solid" + (o.key || "") + (o.grain ?? 1),
    rough: `roughnessFactor = mix(roughnessFactor, 0.32, uWet * 0.75);`,
    map: `#include <map_fragment>
      { vec3 q = vWP * ${o.grainScale || "0.9"}; float g = texture2D(uNoise, q.xy + q.z * 0.37).g * 0.6 + texture2D(uNoise, q.zy * 2.7 + 0.3).g * 0.4; diffuseColor.rgb *= mix(1.0, 0.62 + g * 0.76, ${(o.grain ?? 1).toFixed(2)}); diffuseColor.rgb *= 1.0 - uWet * 0.28; }`,
    late: `{ vec3 N = inverseTransformDirection(normal, viewMatrix), V = normalize(cameraPosition - vWP); float fr = pow(1.0 - max(dot(N, V), 0.0), 4.0); gl_FragColor.rgb += skyBase(reflect(-V, N)) * fr * (0.05 + uWet * 0.35) * (1.0 - uCave) * (0.4 + 0.6 * max(N.y, 0.0)); }`,
    ...o,
  });
}

/* ---------- the frame ---------- */
const FSQ = new THREE.BufferGeometry();
FSQ.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function pass(frag, uniforms, extra = {}) {
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.0,1.0); }", fragmentShader: "precision highp float; varying vec2 vUv;\n" + frag, depthTest: false, depthWrite: false, ...extra });
  const mesh = new THREE.Mesh(FSQ, m); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh); m.scene = sc; return m;
}

export const QUALITY = {
  low: { name: "Low", scale: 0.8, maxPx: 1.1e6, shadow: 1024, shadowR: 38, near: 26, mid: 62, far: 480, plants: 0.4, plantR: 26, bladeR: 8, bladeS: 0.6, shafts: 0, ao: 0, ssr: 0, bloom: 1, msaa: 0, lights: 2, creatures: 70 },
  medium: { name: "Medium", scale: 1, maxPx: 1.9e6, shadow: 1536, shadowR: 48, near: 34, mid: 84, far: 640, plants: 0.7, plantR: 36, bladeR: 12, bladeS: 0.5, shafts: 1, ao: 0, ssr: 10, bloom: 1, msaa: 0, lights: 3, creatures: 110 },
  high: { name: "High", scale: 1.25, maxPx: 2.9e6, shadow: 2048, shadowR: 58, near: 44, mid: 105, far: 800, plants: 1, plantR: 46, bladeR: 17, bladeS: 0.42, shafts: 1, ao: 1, ssr: 16, bloom: 1, msaa: 0, lights: 4, creatures: 150 },
  ultra: { name: "Ultra", scale: 1.5, maxPx: 5e6, shadow: 3072, shadowR: 72, near: 62, mid: 150, far: 1100, plants: 1.5, plantR: 62, bladeR: 22, bladeS: 0.4, shafts: 1, ao: 1, ssr: 24, bloom: 1, msaa: 4, lights: 4, creatures: 200 },
};

export class Gfx {
  constructor(host, quality = "medium") {
    this.host = host;
    const r = (this.r = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", stencil: false, depth: false, alpha: false }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.autoClear = false; r.info.autoReset = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    host.appendChild(r.domElement); r.domElement.className = "view";
    this.scene = new THREE.Scene(); this.fx = new THREE.Scene(); // fx: water, particles (drawn with depth read by hand)
    this.cam = new THREE.PerspectiveCamera(58, 1, 0.12, 4200);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    this.hemi = new THREE.HemisphereLight(0xbfd4ff, 0x4a4228, 1);
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.scale = 1; this.dyn = true; this.exposure = 1; this.fade = 0; this.hurt = 0; this.sense = 0; this.focusDist = 0; this.frame = 0; this.targetFps = 60;
    this.makePasses(); this.setQuality(quality);
    addEventListener("resize", () => this.resize()); addEventListener("orientationchange", () => setTimeout(() => this.resize(), 250));
  }
  setQuality(id) {
    this.qid = QUALITY[id] ? id : "medium"; const q = (this.q = QUALITY[this.qid]), s = this.sun.shadow;
    s.map?.dispose(); s.map = null; s.mapSize.set(q.shadow, q.shadow); s.radius = 1.8; s.intensity = 0.94; s.bias = -0.0006; s.normalBias = 0.05;
    const c = s.camera, R = q.shadowR; c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = 330; c.updateProjectionMatrix(); U.uShadowR.value = R;
    if (this.lights) for (const l of this.lights) this.scene.remove(l);
    this.lights = []; for (let i = 0; i < q.lights; i++) { const l = new THREE.PointLight(0xffa455, 0, 26, 1.7); this.lights.push(l); this.scene.add(l); }
    this.scale = 1; this.resize(true); this.onQuality?.(q);
  }
  resize(force) {
    const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight, q = this.q;
    let pr = Math.min(devicePixelRatio || 1, 2) * 0.62 * q.scale; pr = Math.max(pr, Math.min(1, q.scale)); const px = w * h * pr * pr; if (px > q.maxPx) pr *= Math.sqrt(q.maxPx / px); pr *= this.scale;
    const W = Math.max(64, Math.round(w * pr)), H = Math.max(64, Math.round(h * pr));
    if (!force && this.W === W && this.H === H) return;
    this.W = W; this.H = H; this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    for (const t of this.rts || []) t.dispose();
    const mk = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
    const dt = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.rtA = mk(W, H, { depthBuffer: true, depthTexture: dt, samples: q.msaa }); this.rtB = mk(W, H);
    this.rtS = mk(W / 3, H / 3); this.rtS2 = mk(W / 3, H / 3);
    this.blooms = []; let bw = W, bh = H; for (let i = 0; i < 5; i++) { bw /= 2; bh /= 2; this.blooms.push(mk(bw, bh)); }
    this.rts = [this.rtA, this.rtB, this.rtS, this.rtS2, ...this.blooms];
    this.shared = { tScene: { value: this.rtA.texture }, tDepth: { value: dt }, uRes: { value: new THREE.Vector2(W, H) }, uProjInv: { value: this.cam.projectionMatrixInverse }, uProj: { value: this.cam.projectionMatrix }, uCamWorld: { value: this.cam.matrixWorld }, uNearFar: { value: new THREE.Vector2(this.cam.near, this.cam.far) } };
    this.onTargets?.(this.shared);
  }
  makePasses() {
    this.pCopy = pass("uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, vUv); }", { t: { value: null } });
    // light shafts through the shadow map + ambient occlusion from depth
    this.pShaft = pass(`
      uniform highp sampler2D tDepth; uniform highp sampler2DShadow tShadow; uniform mat4 uShadowM, uProjInv, uCamWorld; uniform vec3 uCam, uSunDir; uniform vec2 uRes; uniform float uJit, uDoShaft, uDoAo, uMaxD, uFocal;
      vec3 vpos(vec2 uv){ float z = texture2D(tDepth, uv).r; vec4 p = uProjInv * vec4(vec3(uv, z)*2.0-1.0, 1.0); return p.xyz / p.w; }
      float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main(){
        vec3 vp = vpos(vUv); float j = fract(hash(gl_FragCoord.xy) + uJit); vec2 o = vec2(1.0, 1.0);
        if (uDoShaft > 0.5) {
          vec3 wp = (uCamWorld * vec4(vp, 1.0)).xyz, ray = wp - uCam; float L = length(ray); vec3 dir = ray / L; L = min(L, uMaxD); float s = 0.0;
          for (int i = 0; i < 14; i++) { float t = (float(i) + j) / 14.0; t = t * t * 0.55 + t * 0.45; vec3 p = uCam + dir * L * t; vec4 sp = uShadowM * vec4(p, 1.0); vec3 q = sp.xyz / sp.w; float inside = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0); s += mix(0.3, texture(tShadow, vec3(q.xy, q.z - 0.001)), inside); }
          float ph = max(dot(dir, uSunDir), 0.0); o.r = max(s / 14.0 - 0.16, 0.0) * (1.0 - exp(-L * 0.035)) * (0.42 + 1.5 * ph * ph * ph);
        } else o.r = 0.0;
        if (uDoAo > 0.5) {
          vec3 n = normalize(cross(dFdx(vp), dFdy(vp))); float occ = 0.0, rad = clamp(uFocal * 0.9 / -vp.z, 0.004, 0.14); float a = j * 6.283;
          for (int i = 0; i < 9; i++) { float r = (float(i) + 0.5) / 9.0; a += 2.4; vec2 u = vUv + vec2(cos(a), sin(a) * uRes.x / uRes.y) * rad * r; vec3 d = vpos(u) - vp; float l = length(d); occ += max(dot(n, d) / (l + 1e-3) - 0.12, 0.0) * smoothstep(1.7, 0.3, l); }
          o.g = clamp(1.0 - occ / 9.0 * 2.1, 0.0, 1.0); o.g = mix(o.g, 1.0, smoothstep(60.0, 130.0, -vp.z));
        }
        gl_FragColor = vec4(o, 0.0, 1.0);
      }`, { tDepth: { value: null }, tShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uProjInv: { value: null }, uCamWorld: { value: null }, uCam: { value: new THREE.Vector3() }, uSunDir: U.uSunDir, uRes: { value: new THREE.Vector2() }, uJit: { value: 0 }, uDoShaft: { value: 1 }, uDoAo: { value: 1 }, uMaxD: { value: 60 }, uFocal: { value: 1 } });
    this.pBlur = pass(`uniform sampler2D t; uniform vec2 d; void main(){ vec4 s = texture2D(t, vUv) * 0.28; s += (texture2D(t, vUv + d*1.4) + texture2D(t, vUv - d*1.4)) * 0.24; s += (texture2D(t, vUv + d*3.3) + texture2D(t, vUv - d*3.3)) * 0.12; gl_FragColor = s; }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.pDown = pass(`uniform sampler2D t; uniform vec2 d; uniform float th; void main(){ vec3 c = texture2D(t, vUv).rgb*4.0; c += texture2D(t, vUv+d).rgb + texture2D(t, vUv-d).rgb + texture2D(t, vUv+vec2(d.x,-d.y)).rgb + texture2D(t, vUv+vec2(-d.x,d.y)).rgb; c /= 8.0; c = min(c, vec3(14.0)); if (th > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(th, th * 2.6, l); } gl_FragColor = vec4(max(c, 0.0), 1.0); }`, { t: { value: null }, d: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.pUp = pass(`uniform sampler2D t; uniform vec2 d; void main(){ vec3 c = texture2D(t, vUv+vec2(d.x*2.0,0.0)).rgb + texture2D(t, vUv-vec2(d.x*2.0,0.0)).rgb + texture2D(t, vUv+vec2(0.0,d.y*2.0)).rgb + texture2D(t, vUv-vec2(0.0,d.y*2.0)).rgb; c += 2.0*(texture2D(t, vUv+d).rgb + texture2D(t, vUv-d).rgb + texture2D(t, vUv+vec2(d.x,-d.y)).rgb + texture2D(t, vUv+vec2(-d.x,d.y)).rgb); gl_FragColor = vec4(c/12.0, 1.0); }`, { t: { value: null }, d: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.pFinal = pass(`
      uniform sampler2D t, tBloom, tShaft; uniform vec2 px; uniform float uExp, uFade, uHurt, uSense, uTimeS, uShaftAmt, uAoOn, uNight, uCave, uDesat; uniform vec3 uSunCol;
      vec3 tone(vec3 x){ x *= uExp; vec3 a = x*(2.51*x+0.03), b = x*(2.43*x+0.59)+0.14; return clamp(a/b, 0.0, 1.0); }
      vec3 S(vec2 u){ return tone(texture2D(t, u).rgb); }
      float L(vec3 c){ return dot(c, vec3(0.299,0.587,0.114)); }
      void main(){
        // edge smoothing on the tone-mapped image
        vec3 m = S(vUv); float lM = L(m), lNW = L(S(vUv+px*vec2(-1,-1))), lNE = L(S(vUv+px*vec2(1,-1))), lSW = L(S(vUv+px*vec2(-1,1))), lSE = L(S(vUv+px*vec2(1,1)));
        float mn = min(lM, min(min(lNW,lNE),min(lSW,lSE))), mx = max(lM, max(max(lNW,lNE),max(lSW,lSE)));
        vec2 uvb = vUv;
        if (mx - mn > 0.06) { vec2 d = vec2(-((lNW+lNE)-(lSW+lSE)), (lNW+lSW)-(lNE+lSE)); float rd = max((lNW+lNE+lSW+lSE)*0.03, 0.008); d = clamp(d / (min(abs(d.x),abs(d.y))+rd), -6.0, 6.0) * px;
          vec3 a = 0.5*(S(vUv+d*(1.0/3.0-0.5)) + S(vUv+d*(2.0/3.0-0.5))), b = a*0.5 + 0.25*(S(vUv-d*0.5) + S(vUv+d*0.5)); float lb = L(b); m = (lb < mn || lb > mx) ? a : b; }
        else { vec3 n = (S(vUv+vec2(px.x,0.0))+S(vUv-vec2(px.x,0.0))+S(vUv+vec2(0.0,px.y))+S(vUv-vec2(0.0,px.y)))*0.25; m = clamp(m + (m-n)*0.22, 0.0, 1.0); }
        vec4 sh = texture2D(tShaft, vUv);
        m *= mix(1.0, sh.g, uAoOn);
        vec3 add = texture2D(tBloom, vUv).rgb * 0.16 + uSunCol * sh.r * uShaftAmt;
        m = 1.0 - (1.0 - m) * (1.0 - tone(add) * 0.9);
        // grade: warm highs, slightly green-blue lows, gentle contrast
        float l = L(m); m = mix(m, m*m*(3.0-2.0*m), 0.2);
        m = mix(m * vec3(0.95,1.0,1.04), m * vec3(1.035,1.0,0.95), smoothstep(0.1, 0.75, l));
        m = mix(vec3(L(m)), m, 0.98 - uDesat); { float gx = m.g - max(m.r, m.b); m = mix(m, vec3(L(m)) * vec3(1.0, 1.05, 0.76), 0.6 * smoothstep(0.0, 0.2, gx)); }
        { float wl = L(m), warm = smoothstep(0.02, 0.12, m.r - m.b); m = mix(m, vec3(wl) * vec3(0.62,0.80,1.18), uNight * 0.5 * (1.0 - warm)); m = mix(m, mix(vec3(wl), m, 0.72) * vec3(1.06, 1.0, 0.9), uNight * warm); }
        vec2 q = vUv - 0.5; float vig = smoothstep(0.92, 0.28, length(q * vec2(1.0, 0.86)));
        if (uSense > 0.0) { m = mix(m, vec3(l) * vec3(0.85,0.7,0.5), uSense * 0.75); vig = mix(vig, vig*vig, uSense); }
        m *= mix(0.62, 1.0, vig);
        m = mix(m, vec3(0.32,0.02,0.01) * (0.4 + l), uHurt * (1.0 - vig) * 1.3);
        m = pow(max(m, 0.0), vec3(1.0/2.2));
        m += (fract(sin(dot(gl_FragCoord.xy + uTimeS, vec2(12.9898,78.233))) * 43758.5453) - 0.5) * 0.016;
        gl_FragColor = vec4(m * (1.0 - uFade), 1.0);
      }`, { t: { value: null }, tBloom: { value: null }, tShaft: { value: null }, px: { value: new THREE.Vector2() }, uExp: { value: 1 }, uFade: { value: 0 }, uHurt: { value: 0 }, uSense: { value: 0 }, uTimeS: { value: 0 }, uShaftAmt: { value: 0.2 }, uAoOn: { value: 1 }, uNight: U.uNight, uCave: U.uCave, uDesat: { value: 0 }, uSunCol: U.uSunCol });
  }
  run(p, target) { this.r.setRenderTarget(target); this.r.render(p.scene, quadCam); }
  render(dt) {
    const { r, cam, q, sun } = this; r.info.reset(); this.frame++;
    this.govern(dt);
    // the shadow box follows the player in whole texels, so edges never crawl
    const f = U.uFocus.value, d = this.shadowDir || (this.shadowDir = new THREE.Vector3()); d.copy(U.uSunDir.value); if (d.y < 0.12) { d.y = 0.12; d.normalize(); }
    const c = sun.shadow.camera, t = (2 * q.shadowR) / q.shadow; sun.target.position.set(f.x, f.y, f.z); sun.position.copy(sun.target.position).addScaledVector(d, 170);
    sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); c.position.copy(sun.position); c.lookAt(sun.target.position); c.updateMatrixWorld();
    const v = (this._v ||= new THREE.Vector3()).copy(sun.target.position).applyMatrix4(c.matrixWorldInverse.copy(c.matrixWorld).invert()), ax = v.x - Math.round(v.x / t) * t; void ax;
    const right = (this._r ||= new THREE.Vector3()).setFromMatrixColumn(c.matrixWorld, 0), up = (this._u ||= new THREE.Vector3()).setFromMatrixColumn(c.matrixWorld, 1), px = sun.target.position.dot(right), py = sun.target.position.dot(up);
    sun.target.position.addScaledVector(right, Math.round(px / t) * t - px).addScaledVector(up, Math.round(py / t) * t - py); sun.position.copy(sun.target.position).addScaledVector(d, 170); sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
    if (this.frame % (this.qid === "low" || this.qid === "medium" ? 2 : 1) === 0 || this.frame < 4) r.shadowMap.needsUpdate = true;
    r.setRenderTarget(this.rtA); r.clear(true, true, false); r.render(this.scene, cam);
    this.pCopy.uniforms.t.value = this.rtA.texture; this.run(this.pCopy, this.rtB);
    r.setRenderTarget(this.rtB); r.render(this.fx, cam);
    const shafts = q.shafts && sun.intensity > 0.05 && sun.shadow.map;
    if (shafts || q.ao) {
      const u = this.pShaft.uniforms; u.tDepth.value = this.rtA.depthTexture; u.tShadow.value = sun.shadow.map ? sun.shadow.map.depthTexture || sun.shadow.map.texture : null; u.uShadowM.value.copy(sun.shadow.matrix); u.uProjInv.value = cam.projectionMatrixInverse; u.uCamWorld.value = cam.matrixWorld; u.uCam.value.setFromMatrixPosition(cam.matrixWorld);
      u.uRes.value.set(this.rtS.width, this.rtS.height); u.uDoShaft.value = shafts ? 1 : 0; u.uDoAo.value = q.ao; u.uMaxD.value = q.shadowR * 1.25; u.uFocal.value = cam.projectionMatrix.elements[5] * 0.5;
      this.run(this.pShaft, this.rtS); const b = this.pBlur.uniforms;
      b.t.value = this.rtS.texture; b.d.value.set(1 / this.rtS.width, 0); this.run(this.pBlur, this.rtS2); b.t.value = this.rtS2.texture; b.d.value.set(0, 1 / this.rtS.height); this.run(this.pBlur, this.rtS);
    }
    let src = this.rtB; const D = this.pDown.uniforms, P = this.pUp.uniforms;
    this.blooms.forEach((t, i) => { D.t.value = src.texture; D.d.value.set(1 / src.width, 1 / src.height); D.th.value = i ? 0 : 0.95 / this.exposure; this.run(this.pDown, t); src = t; });
    for (let i = this.blooms.length - 1; i > 0; i--) { const s = this.blooms[i]; P.t.value = s.texture; P.d.value.set(0.7 / s.width, 0.7 / s.height); this.run(this.pUp, this.blooms[i - 1]); }
    const F = this.pFinal.uniforms; F.t.value = this.rtB.texture; F.tBloom.value = this.blooms[0].texture; F.tShaft.value = this.rtS.texture; F.px.value.set(1 / this.W, 1 / this.H); F.uExp.value = this.exposure; F.uFade.value = this.fade; F.uHurt.value = this.hurt; F.uSense.value = this.sense; F.uTimeS.value = (this.frame % 61) * 1.7; F.uAoOn.value = q.ao; F.uShaftAmt.value = shafts ? (this.shaftAmt ?? 0.16) : 0; F.uDesat.value = this.desat || 0;
    this.run(this.pFinal, null);
  }
  /** Keep the frame rate steady: drop internal resolution under load, raise it again when there is room. */
  govern(dt) {
    if (!this.dyn || !(dt > 0) || dt > 0.4) return;
    this.avg = this.avg ? this.avg * 0.96 + dt * 0.04 : dt; this.gT = (this.gT || 0) + dt; if (this.gT < 2.2) return; this.gT = 0;
    const want = 1 / this.targetFps, s = this.scale;
    if (this.avg > want * 1.3) this.scale = clamp(s * 0.88, 0.55, 1); else if (this.avg < want * 1.06 && s < 1) this.scale = clamp(s * 1.06, 0.55, 1);
    if (Math.abs(this.scale - s) > 0.01) this.resize();
  }
}
