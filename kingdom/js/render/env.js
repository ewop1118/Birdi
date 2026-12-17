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
  vec3 nightTop = vec3(0.01,0.02,0.06), nightHor = vec3(0.06,0.09,0.16);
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

export function buildWater(world) {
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
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, fog: true, depthWrite: true,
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
    fragmentShader: `uniform float uTime; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSky; uniform sampler2D uDepth; uniform vec2 uMap; uniform float uWave; uniform float uNight;
varying vec3 vW;
#include <fog_pars_fragment>
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float nn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x), mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x), f.y); }
vec2 grad(vec2 p){ float e=0.05; return vec2(nn(p+vec2(e,0))-nn(p-vec2(e,0)), nn(p+vec2(0,e))-nn(p-vec2(0,e)))/(2.0*e); }
void main(){
  vec2 uv = vW.xz / uMap;
  vec4 dt = texture2D(uDepth, uv);
  float depth = dt.r;
  float landNear = dt.g;
  vec2 g = grad(vW.xz*1.6 + vec2(uTime*0.25, uTime*0.18)) * 0.45 + grad(vW.xz*4.3 - vec2(uTime*0.4, -uTime*0.3)) * 0.25 + grad(vW.xz*0.35 + vec2(uTime*0.05,0.0)) * 0.6;
  vec3 n = normalize(vec3(-g.x*uWave*0.5, 1.0, -g.y*uWave*0.5));
  vec3 v = normalize(cameraPosition - vW);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  vec3 deep = vec3(0.03,0.13,0.2), shallow = vec3(0.12,0.38,0.4);
  vec3 col = mix(shallow, deep, smoothstep(0.0, 0.55, depth));
  col *= mix(1.0, 0.25, uNight);
  col = mix(col, uSky, fres*0.65);
  vec3 r = reflect(-normalize(uSun), n);
  float spec = pow(max(dot(r, v), 0.0), 180.0);
  col += uSunCol * spec * 2.2 * (1.0 - uNight*0.7);
  // foam along the shore
  float shore = smoothstep(0.12, 0.0, depth) * (1.0 - step(0.99, landNear));
  float foam = shore * smoothstep(0.35, 0.85, nn(vW.xz*7.0 + vec2(uTime*0.6, 0.0)) * (0.6 + 0.4*sin(uTime*1.5 + depth*40.0)));
  col = mix(col, vec3(0.92,0.95,0.95)*(1.0-uNight*0.7), foam*0.7);
  float a = mix(0.78, 0.96, smoothstep(0.0, 0.15, depth));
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

export function buildClouds() {
  const u = { uTime: { value: 0 }, uCover: { value: 0.3 }, uNight: { value: 0 }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uDark: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false,
    vertexShader: "varying vec2 vP; varying float vD; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vP = w.xz; vec4 mv = viewMatrix*w; vD = -mv.z; gl_Position = projectionMatrix*mv; }",
    fragmentShader: `uniform float uTime; uniform float uCover; uniform float uNight; uniform vec3 uSunCol; uniform float uDark; varying vec2 vP; varying float vD;
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float nn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x), mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=nn(p)*a; p*=2.07; a*=0.5; } return s; }
void main(){
  vec2 p = vP*0.03 + vec2(uTime*0.006, uTime*0.0025);
  float c = fb(p);
  float a = smoothstep(1.0 - uCover, 1.0 - uCover + 0.3, c);
  float shade = 0.75 + 0.25*fb(p*2.0 + 3.0);
  vec3 col = mix(vec3(1.0), uSunCol, 0.35) * shade;
  col = mix(col, vec3(0.35,0.37,0.42), uDark);
  col *= mix(1.0, 0.18, uNight);
  // fade out when the camera is close to the ground under the cloud layer
  float fade = smoothstep(14.0, 45.0, vD) * smoothstep(40.0, 70.0, cameraPosition.y);
  gl_FragColor = vec4(col, a*0.85*fade);
}`,
  });
  const geo = new THREE.PlaneGeometry(W * 4, H * 4, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(W / 2, 34, H / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  return { mesh, u };
}

/* Rain, snow and lightning around the camera target. */
export function buildWeather() {
  const N = 5000;
  const rainPos = new Float32Array(N * 6), snowPos = new Float32Array(N * 3), speeds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const x = (Math.random() - 0.5) * 60, y = Math.random() * 30, z = (Math.random() - 0.5) * 60;
    rainPos.set([x, y, z, x + 0.05, y - 0.6, z], i * 6);
    snowPos.set([x, y, z], i * 3);
    speeds[i] = 0.7 + Math.random() * 0.6;
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaab8c8, transparent: true, opacity: 0.35, fog: true }));
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, transparent: true, opacity: 0.85, sizeAttenuation: true, depthWrite: false }));
  rain.frustumCulled = false; snow.frustumCulled = false;
  const group = new THREE.Group();
  group.add(rain, snow);
  return {
    group, rain, snow, flash: 0,
    update(dt, type, center, intensity) {
      rain.visible = type === "rain" || type === "storm";
      snow.visible = type === "snow";
      group.position.set(center.x, center.y, center.z);
      const count = Math.floor(N * Math.min(1, intensity));
      if (rain.visible) {
        rg.setDrawRange(0, count * 2);
        const p = rg.attributes.position.array;
        const fall = dt * 28;
        for (let i = 0; i < count; i++) {
          const o = i * 6;
          p[o + 1] -= fall * speeds[i]; p[o + 4] -= fall * speeds[i];
          if (p[o + 4] < -4) { p[o + 1] += 32; p[o + 4] += 32; }
        }
        rg.attributes.position.needsUpdate = true;
      }
      if (snow.visible) {
        sg.setDrawRange(0, count);
        const p = sg.attributes.position.array;
        const t = performance.now() * 0.001;
        for (let i = 0; i < count; i++) {
          const o = i * 3;
          p[o + 1] -= dt * 1.6 * speeds[i];
          p[o] += Math.sin(t + i) * dt * 0.3;
          if (p[o + 1] < -4) p[o + 1] += 32;
        }
        sg.attributes.position.needsUpdate = true;
      }
      if (type === "storm" && Math.random() < dt * 0.25) this.flash = 1;
      this.flash = Math.max(0, this.flash - dt * 3);
    },
  };
}
