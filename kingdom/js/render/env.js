/* Sovereign · render/env.js
   Sky, sun and moon, ocean, clouds and weather.
   - Sky dome: gradient by sun height, sun disc and halo, sunset glow, stars and moon at night.
   - Ocean: a large plane with layered moving waves in the normal, Fresnel sky reflection, sun
     glitter, colour by depth (read from the heightmap), and foam on the shoreline.
   - Clouds: a drifting noise layer whose cover follows the weather.
   - Weather: rain streaks, snowfall, fog density, storms with lightning.
   - Lighting: a shadow-casting sun (or moon) that follows the camera, sky/ground ambient. */
import * as THREE from "three";
import { W, H } from "../world/worldgen.js";
import { noiseTexture } from "./quality.js";

export function buildSky() {
  const u = { uSun: { value: new THREE.Vector3(0, 1, 0) }, uNight: { value: 0 }, uTime: { value: 0 }, uStorm: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: "varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w; }",
    fragmentShader: `varying vec3 vDir; uniform vec3 uSun; uniform float uNight; uniform float uTime; uniform float uStorm;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
void main(){
  vec3 d = normalize(vDir);
  float y = max(d.y, -0.1);
  float sunH = uSun.y;
  vec3 dayTop = vec3(0.28,0.5,0.82), dayHor = vec3(0.72,0.82,0.9);
  vec3 setTop = vec3(0.25,0.3,0.55), setHor = vec3(0.98,0.6,0.35);
  vec3 nightTop = vec3(0.02,0.04,0.10), nightHor = vec3(0.10,0.14,0.24);
  float dusk = smoothstep(0.35, 0.0, abs(sunH - 0.05));
  vec3 top = mix(dayTop, setTop, dusk); vec3 hor = mix(dayHor, setHor, dusk);
  top = mix(top, nightTop, uNight); hor = mix(hor, nightHor, uNight);
  vec3 col = mix(hor, top, pow(clamp(y,0.0,1.0), 0.55));
  float sd = max(dot(d, normalize(uSun)), 0.0);
  col += vec3(1.0,0.8,0.55) * pow(sd, 8.0) * 0.35 * (1.0 - uNight) * (0.5 + dusk);
  col += vec3(1.0,0.95,0.85) * smoothstep(0.9985, 0.9995, sd) * (1.0 - uNight);
  // moon opposite the sun
  float md = max(dot(d, normalize(-uSun)), 0.0);
  col += vec3(0.85,0.9,1.0) * smoothstep(0.9990, 0.9996, md) * uNight;
  col += vec3(0.3,0.35,0.5) * pow(md, 30.0) * 0.4 * uNight;
  // stars
  vec3 sp = floor(d * 380.0);
  float st = step(0.9965, h(sp)) * smoothstep(0.0, 0.3, y) * uNight * (0.6 + 0.4*sin(uTime*3.0 + h(sp)*40.0));
  col += vec3(st);
  col = mix(col, vec3(0.32,0.34,0.38)*(1.0-uNight*0.8), uStorm*0.75);
  gl_FragColor = vec4(col, 1.0);
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, u };
}

export function buildWater(world, opts = {}) {
  // depth texture from the heightmap
  const data = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const v = world.h[i];
    const depth = v <= 0 ? Math.min(1, -v * 2.2) : 0;
    data[i * 4] = Math.round(depth * 255); data[i * 4 + 1] = v > 0 ? 255 : 0; data[i * 4 + 2] = world.ocean[i] ? 255 : 0; data[i * 4 + 3] = 255;
  }
  const depthTex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  depthTex.magFilter = THREE.LinearFilter; depthTex.minFilter = THREE.LinearFilter; depthTex.needsUpdate = true;
  const u = {
    uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(0.6, 0.75, 0.9) },
    uDepth: { value: depthTex }, uMap: { value: new THREE.Vector2(W, H) }, uWave: { value: 0.5 }, uNight: { value: 0 },
    fogColor: { value: new THREE.Color() }, fogDensity: { value: 0.003 }, fogNear: { value: 1 }, fogFar: { value: 1000 },
    uNoise: { value: noiseTexture() }, uFog: { value: opts.fogTex || null },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, fog: true, depthWrite: true,
    defines: opts.lite ? { LITE: 1 } : {},
    vertexShader: `uniform float uTime; uniform float uWave; varying vec3 vW; varying vec2 vUv;
#include <fog_pars_vertex>
void main(){
  vec3 p = position;
  vec4 wp = modelMatrix * vec4(p,1.0);
  wp.y += (sin(wp.x*0.9 + uTime*1.3) * 0.5 + sin(wp.z*1.1 - uTime*1.1) * 0.5) * 0.03 * uWave;
  vW = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `uniform float uTime; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSky; uniform sampler2D uDepth; uniform vec2 uMap; uniform float uWave; uniform float uNight; uniform sampler2D uNoise; uniform sampler2D uFog;
varying vec3 vW;
#include <fog_pars_fragment>
// wave slopes from the baked noise texture: a few texture reads instead of a dozen noise evaluations
vec2 wv(vec2 p){ return (texture2D(uNoise, p).gb - 0.5) * 2.0; }
void main(){
  vec2 uv = vW.xz / uMap;
  // warp the lookup a little so depth contours and foam follow organic lines, not the cell grid
  vec2 uvw = uv + (texture2D(uNoise, vW.xz * 0.05).gb - 0.5) * 1.4 / uMap;
  vec4 dt = texture2D(uDepth, uvw);
  float edge = max(max(-uv.x, uv.x - 1.0), max(-uv.y, uv.y - 1.0));
  dt = mix(dt, vec4(1.0, 0.0, 1.0, 1.0), smoothstep(-0.12, 0.2, edge)); // fade gently into open sea at the map's rim
  float depth = dt.r;
  float landNear = dt.g;
  vec2 g = wv(vW.xz*0.2 + vec2(uTime*0.031, uTime*0.022)) * 0.55 + wv(vW.xz*0.044 + vec2(uTime*0.006, 0.0)) * 0.5;
  #ifndef LITE
  g += wv(vW.xz*0.54 - vec2(uTime*0.05, -uTime*0.037)) * 0.3;
  #endif
  vec3 n = normalize(vec3(-g.x*uWave*0.5, 1.0, -g.y*uWave*0.5));
  vec3 v = normalize(cameraPosition - vW);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  vec3 deep = vec3(0.03,0.13,0.2), shallow = vec3(0.12,0.38,0.4);
  vec3 col = mix(shallow, deep, smoothstep(0.0, 0.55, depth));
  col *= mix(1.0, 0.5, uNight);
  col = mix(col, uSky, fres*0.65);
  vec3 r = reflect(-normalize(uSun), n);
  float spec = pow(max(dot(r, v), 0.0), 180.0);
  col += uSunCol * spec * 2.2 * (1.0 - uNight*0.7);
  // foam along the shore
  float shore = smoothstep(0.1, 0.0, depth) * smoothstep(0.08, 0.45, landNear) * (1.0 - step(0.99, landNear));
  float foam = shore * smoothstep(0.35, 0.85, texture2D(uNoise, vW.xz*0.22 + vec2(uTime*0.02, 0.0)).b * (0.6 + 0.4*sin(uTime*1.5 + depth*40.0)));
  col = mix(col, vec3(0.92,0.95,0.95)*(1.0-uNight*0.7), foam*0.7);
  float a = mix(0.8, 1.0, smoothstep(0.0, 0.3, depth));
  // uncharted waters: a pale engraved sea with ripple lines following the coast
  // the same ragged, noise-warped edge as the land's, so the chart's border never follows the cell grid
  vec2 fwq = (texture2D(uNoise, vW.xz * 0.045).gb - 0.5) * 1.8 + (texture2D(uNoise, vW.xz * 0.16).gb - 0.5) * 0.5;
  float kn = smoothstep(0.36, 0.64, texture2D(uFog, clamp(uv + fwq / uMap, 0.0, 1.0)).r);
  if (kn < 0.998) {
    float pn = texture2D(uNoise, vW.xz * 0.03).r;
    vec3 sea = mix(vec3(0.60, 0.67, 0.64), vec3(0.53, 0.61, 0.60), pn);
    float dc = depth * 16.0; float fwd = fwidth(dc) + 1e-4; float cf = fract(dc);
    float rip = (1.0 - smoothstep(0.0, fwd * 1.4, min(cf, 1.0 - cf))) * (1.0 - smoothstep(0.15, 0.45, depth)) * (1.0 - smoothstep(0.35, 0.8, fwd));
    sea = mix(sea, vec3(0.36, 0.42, 0.44), rip * 0.5);
    float wl = vW.z * 1.6 + sin(vW.x * 0.5) * 0.6; float fww = fwidth(wl) + 1e-4; float wf = fract(wl);
    float wave = (1.0 - smoothstep(0.0, fww * 1.2, min(wf, 1.0 - wf))) * step(0.82, texture2D(uNoise, vW.xz * 0.06).g) * (1.0 - smoothstep(0.3, 0.7, fww));
    sea = mix(sea, vec3(0.40, 0.46, 0.48), wave * 0.45);
    sea *= mix(1.0, 0.62, uNight);
    col = mix(sea, col, kn);
    a = mix(1.0, a, kn);
  }
  gl_FragColor = vec4(col, a);
  #include <fog_fragment>
}`,
  });
  const geo = new THREE.PlaneGeometry(W * 3, H * 3, 120, 80);
  geo.rotateX(-Math.PI / 2);
  geo.translate(W / 2, 0, H / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  mesh.name = "water";
  return { mesh, u };
}

export function buildClouds(opts = {}) {
  const u = { uTime: { value: 0 }, uCover: { value: 0.3 }, uNight: { value: 0 }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uDark: { value: 0 }, uNoise: { value: noiseTexture() } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false,
    defines: opts.lite ? { LITE: 1 } : {},
    vertexShader: "varying vec2 vP; varying float vD; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vP = w.xz; vec4 mv = viewMatrix*w; vD = -mv.z; gl_Position = projectionMatrix*mv; }",
    // two lookups in a baked noise texture instead of ten octaves of procedural noise per pixel
    fragmentShader: `uniform float uTime; uniform float uCover; uniform float uNight; uniform vec3 uSunCol; uniform float uDark; uniform sampler2D uNoise; varying vec2 vP; varying float vD;
void main(){
  float fade = smoothstep(14.0, 45.0, vD) * smoothstep(120.0, 190.0, cameraPosition.y);
  if (fade < 0.01) discard;
  vec2 p = vP*0.0075 + vec2(uTime*0.0015, uTime*0.0006);
  vec4 n1 = texture2D(uNoise, p);
  float c = n1.r * 1.05;
  #ifndef LITE
  c = c*0.8 + texture2D(uNoise, p*2.7 + 0.37).r*0.25;
  #endif
  float a = smoothstep(1.0 - uCover, 1.0 - uCover + 0.3, c);
  float shade = 0.72 + 0.28*n1.g;
  vec3 col = mix(vec3(1.0), uSunCol, 0.35) * shade;
  col = mix(col, vec3(0.35,0.37,0.42), uDark);
  col *= mix(1.0, 0.18, uNight);
  gl_FragColor = vec4(col, a*0.5*fade);
}`,
  });
  const geo = new THREE.PlaneGeometry(W * 4, H * 4, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(W / 2, 34, H / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  return { mesh, u };
}

/* Rain, snow and lightning around the camera target. Every drop and flake is animated on the
   GPU from its seed and the clock, so weather costs no JavaScript per particle. */
export function buildWeather(opts = {}) {
  const N = opts.count || 5000;
  const seeds = new Float32Array(N * 4), rainPos = new Float32Array(N * 2 * 3), rainSeed = new Float32Array(N * 2 * 4), rainEnd = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const x = (Math.random() - 0.5) * 60, y = Math.random() * 32, z = (Math.random() - 0.5) * 60, sp = 0.7 + Math.random() * 0.6;
    seeds.set([x, y, z, sp], i * 4);
    for (let e = 0; e < 2; e++) { rainSeed.set([x, y, z, sp], (i * 2 + e) * 4); rainEnd[i * 2 + e] = e; }
  }
  const u = { uTime: { value: 0 }, uWind: { value: 0 } };
  const common = `uniform float uTime; uniform float uWind; attribute vec4 aSeed;`;
  const rg = new THREE.BufferGeometry();
  rg.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  rg.setAttribute("aSeed", new THREE.BufferAttribute(rainSeed, 4));
  rg.setAttribute("aEnd", new THREE.BufferAttribute(rainEnd, 1));
  const rainMat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `${common} attribute float aEnd;
void main(){ float y = mod(aSeed.y - uTime*28.0*aSeed.w, 32.0) - 4.0; vec3 p = vec3(aSeed.x + uWind*(y*0.08) + aEnd*0.05, y - aEnd*0.6, aSeed.z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
    fragmentShader: "void main(){ gl_FragColor = vec4(0.7,0.75,0.82,0.2); }",
  });
  const rain = new THREE.LineSegments(rg, rainMat);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  sg.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 4));
  const snowMat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `${common}
void main(){ float y = mod(aSeed.y - uTime*1.6*aSeed.w, 32.0) - 4.0; vec3 p = vec3(aSeed.x + sin(uTime*0.9 + aSeed.z)*0.4 + uWind*y*0.05, y, aSeed.z + cos(uTime*0.7 + aSeed.x)*0.3);
  vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(60.0 / -mv.z, 1.0, 6.0); }`,
    fragmentShader: "void main(){ vec2 c = gl_PointCoord - 0.5; if (dot(c,c) > 0.25) discard; gl_FragColor = vec4(1.0,1.0,1.0,0.85); }",
  });
  const snow = new THREE.Points(sg, snowMat);
  rain.frustumCulled = false; snow.frustumCulled = false;
  const group = new THREE.Group();
  group.add(rain, snow);
  let t = 0;
  return {
    group, rain, snow, flash: 0, u,
    update(dt, type, center, intensity, wind = 0) {
      t += dt;
      u.uTime.value = t; u.uWind.value = wind;
      rain.visible = type === "rain" || type === "storm";
      snow.visible = type === "snow";
      group.position.set(center.x, center.y, center.z);
      const count = Math.floor(N * Math.min(1, intensity));
      rg.setDrawRange(0, count * 2);
      sg.setDrawRange(0, count);
      if (type === "storm" && Math.random() < dt * 0.25) this.flash = 1;
      this.flash = Math.max(0, this.flash - dt * 3);
    },
  };
}
