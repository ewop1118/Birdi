/* Sovereign · render/folk.js
   Townsfolk as small low-poly people, all of them drawn from one instanced mesh.
   Each figure has a head, hair, torso, belt, two arms with hands and two legs with shoes. Each
   trade adds its own clothes and tools: a guard's helmet, spear and shield, a merchant's hat and
   purse, a noble's cloak and circlet, a smith's apron, a farmer's straw hat, a fisher's cap and
   rod, a monk's habit. Women wear a long skirt and a headscarf.
   Every part of every outfit is in the one geometry. The vertex shader hides the parts a figure
   does not wear and swings the arms and legs about the shoulders and hips, so walking, idling,
   hammering, carrying and fishing all cost the GPU and not the CPU: per person the CPU writes one
   matrix and four numbers (phase, gait, role, pose).
   A far version (no tools, no hands, fewer boxes) is used for figures far from the camera. */
import * as THREE from "three";
import { Mesher } from "./mesher.js";

export const ROLE = { peasant: 0, merchant: 1, guard: 2, noble: 3, worker: 4, farmer: 5, fisher: 6, monk: 7 };
export const POSE = { none: 0, work: 1, carry: 2, fish: 3, hoe: 4 };
// figure height in its own units: about 0.2, the height of a door in a town model
export const FOLK_H = 0.2;

const ALL = 255;
const bit = (...r) => r.reduce((a, k) => a + (1 << k), 0);
const SKIN = 0xe0b48c, HAIR = 0x4a3222, TROUSER = 0x4f4436, SHOE = 0x2a2018, BELT = 0x3a2a1a;

/* a builder that records, for every primitive, which limb it hangs from and who wears it */
class FolkBuilder {
  constructor(far) { this.m = new Mesher(); this.part = []; this.mask = []; this.tint = []; this.far = far; }
  add(fn, { part = 0, role = ALL, pose = ALL, sex = 3, tint = 0 } = {}) {
    const n0 = this.m.count;
    fn(this.m);
    for (let i = n0; i < this.m.count; i++) { this.part.push(part); this.mask.push(role, pose, sex); this.tint.push(tint); }
    return this;
  }
  build() {
    const g = this.m.build();
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute("aMask", new THREE.Float32BufferAttribute(this.mask, 3));
    g.setAttribute("aTint", new THREE.Float32BufferAttribute(this.tint, 1));
    return g;
  }
}

function figure(far) {
  const f = new FolkBuilder(far);
  const male = { sex: 1 }, fem = { sex: 2 };
  const notMonk = bit(0, 1, 2, 3, 4, 5, 6);
  // legs (part 1 left, 2 right): trousers, shoes; hidden under a habit or skirt only by being covered
  for (const [s, part] of [[-1, 1], [1, 2]]) {
    f.add((m) => m.box(s * 0.016, 0.012, 0, 0.026, 0.078, 0.026, TROUSER), { part });
    f.add((m) => m.box(s * 0.016, 0, 0.004, 0.028, 0.014, 0.036, SHOE), { part });
  }
  // torso, tinted with the person's clothing colour; the tunic hangs over the hips
  f.add((m) => m.box(0, 0.088, 0, 0.062, 0.068, 0.036, 0xffffff), { tint: 1 });
  f.add((m) => m.box(0, 0.06, 0, 0.066, 0.032, 0.04, 0xe4e4e4), { tint: 1, ...male, role: notMonk });
  f.add((m) => m.box(0, 0.09, 0, 0.066, 0.009, 0.04, BELT), { role: notMonk });
  // a woman's long skirt, to the ankles, a shade darker than her bodice
  f.add((m) => m.box(0, 0.006, 0, 0.074, 0.088, 0.05, 0xb8b8b8), { tint: 1, ...fem, role: notMonk });
  // arms (part 3 left, 4 right): sleeve tinted, hand in skin
  for (const [s, part] of [[-1, 3], [1, 4]]) {
    f.add((m) => m.box(s * 0.041, 0.09, 0, 0.02, 0.064, 0.022, 0xf0f0f0), { part, tint: 1 });
    if (!far) f.add((m) => m.box(s * 0.041, 0.077, 0, 0.018, 0.015, 0.018, SKIN), { part });
  }
  // neck and head; hair a little larger than the head behind and above it
  f.add((m) => m.box(0, 0.152, 0, 0.022, 0.012, 0.02, SKIN));
  f.add((m) => m.box(0, 0.162, 0, 0.042, 0.044, 0.04, SKIN));
  f.add((m) => m.box(0, 0.186, -0.004, 0.046, 0.024, 0.042, HAIR), { role: bit(0, 1, 3, 4), ...male });
  // women: hair to the shoulders under a linen headscarf
  f.add((m) => m.box(0, 0.15, -0.012, 0.048, 0.06, 0.024, HAIR), { ...fem, role: notMonk });
  f.add((m) => m.box(0, 0.186, -0.002, 0.048, 0.026, 0.046, 0xe8e0cc), { ...fem, role: bit(0, 4, 5, 6) });

  // guard: steel helmet with a rim, a shield on the left arm in his lord's colours, a spear
  const guard = { role: bit(2) };
  f.add((m) => m.box(0, 0.184, 0, 0.05, 0.03, 0.048, 0x8a8e94).box(0, 0.181, 0, 0.06, 0.006, 0.058, 0x6a6e74), guard);
  f.add((m) => m.box(0, 0.1, 0, 0.068, 0.06, 0.042, 0x7a7e86), guard); // mail over the chest
  f.add((m) => m.box(-0.056, 0.07, 0.012, 0.008, 0.07, 0.056, 0xffffff), { ...guard, part: 3, tint: 1 });
  if (!far) f.add((m) => m.box(-0.061, 0.095, 0.012, 0.003, 0.018, 0.016, 0xd8c060), { ...guard, part: 3 });
  f.add((m) => m.cyl(0.05, 0.02, 0.012, 0.004, 0.27, 0x6a4a2a, 4).cone(0.05, 0.29, 0.012, 0.009, 0.03, 0xb0b4ba, 4), guard);

  // merchant: a broad felt hat, a fur trim at the neck and a fat purse
  const merch = { role: bit(1) };
  f.add((m) => m.cyl(0, 0.184, 0, 0.036, 0.006, 0x5a2a2a, 8).cyl(0, 0.188, 0, 0.022, 0.024, 0x6a2a2a, 8), merch);
  f.add((m) => m.box(0, 0.118, 0, 0.066, 0.012, 0.042, 0x8a6a4a), merch);
  if (!far) f.add((m) => m.box(0.03, 0.074, 0.022, 0.016, 0.02, 0.01, 0x7a5a2a), merch);

  // noble: a long cloak from the shoulders, a darker shade of the gown, and a gold circlet
  const noble = { role: bit(3) };
  f.add((m) => m.box(0, 0.014, -0.024, 0.074, 0.136, 0.012, 0x707070), { ...noble, tint: 1 });
  f.add((m) => m.box(0, 0.184, 0, 0.046, 0.007, 0.044, 0xe0b840), noble);

  // smith or carpenter: a leather apron, a hammer in the right hand when at work
  const work = { role: bit(4) };
  f.add((m) => m.box(0, 0.03, 0.02, 0.052, 0.094, 0.006, 0x6a4a2a), work);
  if (!far) f.add((m) => m.box(0.041, 0.05, 0.016, 0.006, 0.04, 0.006, 0x5a3a22).box(0.041, 0.042, 0.016, 0.03, 0.012, 0.012, 0x5a5e64), { role: bit(0, 4, 5), pose: bit(1), part: 4 });

  // farmer: a wide straw hat; a hoe when working the field
  const farm = { role: bit(5) };
  f.add((m) => m.cyl(0, 0.184, 0, 0.044, 0.006, 0xc8a860, 8).cone(0, 0.188, 0, 0.026, 0.026, 0xbe9c58, 8), farm);
  if (!far) f.add((m) => m.box(0.041, -0.02, 0.016, 0.006, 0.16, 0.006, 0x6a4a2a).box(0.041, -0.024, 0.03, 0.006, 0.01, 0.03, 0x6a6e74), { role: bit(0, 5), pose: bit(4), part: 4 });

  // fisher: a knitted cap, and a rod with its line when fishing
  const fish = { role: bit(6) };
  f.add((m) => m.box(0, 0.18, 0, 0.046, 0.026, 0.044, 0x3a5a6a).box(0, 0.2, -0.004, 0.02, 0.012, 0.02, 0x3a5a6a), fish);
  if (!far) f.add((m) => m.addGeo(new THREE.CylinderGeometry(0.4, 1, 1, 4).translate(0, 0.5, 0).toNonIndexed(), 0x7a5a32, 0, 0.09, 0.04, 0.0045, 0.3, 0.0045, 1.05, 0, 0).box(0, -0.02, 0.33, 0.002, 0.22, 0.002, 0xd8d8d8), { pose: bit(3) });

  // monk: a habit to the feet with a hood, a rope belt
  const monk = { role: bit(7) };
  f.add((m) => m.box(0, 0.004, 0, 0.07, 0.15, 0.046, 0xd0d0d0).box(0, 0.152, -0.012, 0.05, 0.05, 0.03, 0xc0c0c0), { ...monk, tint: 1 });
  f.add((m) => m.box(0, 0.09, 0, 0.074, 0.007, 0.05, 0xd8c8a0), monk);

  // carrying: a sack on the left shoulder, a basket for women
  if (!far) {
    f.add((m) => m.sphere(-0.03, 0.17, -0.016, 0.03, 0xb8a070, 5, 0.8), { pose: bit(2), sex: 1 });
    f.add((m) => m.cyl(0, 0.085, 0.04, 0.03, 0.03, 0x9a7a4a, 6).sphere(0, 0.114, 0.04, 0.022, 0xc04030, 5, 0.5), { pose: bit(2), sex: 2 });
  }
  return f.build();
}

/* the shader: hide what this figure doesn't wear, then swing the limbs */
function patch(mat, uTime, key) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>
uniform float uTime;
attribute float aPart; attribute vec3 aMask; attribute float aTint; attribute vec4 aFolk;
bool folkHas(float m, float k) { return m > 254.5 || mod(floor(m / exp2(k)), 2.0) > 0.5; }
// limb angle about the x axis (positive swings the hand or foot forward), and its pivot height
vec2 folkLimb() {
  float ph = aFolk.x, gait = aFolk.y, pose = aFolk.w;
  float t = uTime * (5.5 + gait * 3.5) + ph;
  float s = sin(t) * (0.12 + gait * 0.55), idle = sin(uTime * 1.3 + ph) * 0.05;
  if (aPart < 0.5) return vec2(0.0);
  if (aPart < 2.5) { float a = (aPart < 1.5 ? s : -s); if (pose > 3.5) a = 0.18 * (aPart < 1.5 ? 1.0 : -1.0); return vec2(gait > 0.05 ? a : 0.0, 0.09); }
  float a = (aPart < 3.5 ? -s : s) * 0.85 + idle;
  if (pose > 0.5 && pose < 1.5 && aPart > 3.5) a = -1.6 + max(0.0, sin(uTime * 6.0 + ph)) * 1.5; // hammering
  if (pose > 1.5 && pose < 2.5) a = aPart < 3.5 ? -2.6 : -0.6; // left hand steadies the sack, or both hold a basket
  if (pose > 2.5 && pose < 3.5) a = -1.0 + sin(uTime * 0.7 + ph) * 0.06; // holding the rod
  if (pose > 3.5) a = -0.9 + sin(uTime * 3.2 + ph) * 0.45; // working the hoe
  return vec2(a, 0.148);
}
`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
{ vec2 nl = folkLimb(); float nc = cos(nl.x), ns = sin(nl.x);
objectNormal = vec3(objectNormal.x, objectNormal.y * nc + objectNormal.z * ns, objectNormal.z * nc - objectNormal.y * ns); }`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
{
  float role = mod(aFolk.z, 8.0), sex = aFolk.z > 7.5 ? 2.0 : 1.0;
  bool show = folkHas(aMask.x, role) && folkHas(aMask.y, aFolk.w) && (aMask.z > 2.5 || abs(aMask.z - sex) < 0.5);
  if (!show) transformed = vec3(0.0);
  else {
    vec2 fl = folkLimb(); float fc = cos(fl.x), fs = sin(fl.x);
    float dy = transformed.y - fl.y, dz = transformed.z;
    transformed.y = fl.y + dy * fc + dz * fs;
    transformed.z = dz * fc - dy * fs;
    transformed.y += abs(cos(uTime * (5.5 + aFolk.y * 3.5) + aFolk.x)) * 0.006 * aFolk.y;
  }
}`)
      .replace("#include <color_vertex>", `#include <color_vertex>
#ifdef USE_INSTANCING_COLOR
vColor.xyz = color.xyz * mix(vec3(1.0), instanceColor.xyz, aTint);
#endif`);
  };
  mat.customProgramCacheKey = () => key;
}

/* A crowd: near and far meshes sharing one material. set() each person each frame, then commit(). */
export class Crowd {
  constructor(scene, max, { shadow = false } = {}) {
    this.uTime = { value: 0 };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    patch(mat, this.uTime, "folk");
    // the shadow pass must hide and swing the same parts, or everyone would cast a spear's shadow
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    patch(depth, this.uTime, "folkDepth");
    this.max = max;
    this.meshes = [figure(false), figure(true)].map((geo) => {
      const anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
      anim.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute("aFolk", anim);
      const m = new THREE.InstancedMesh(geo, mat, max);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.count = 0; m.frustumCulled = false; m.castShadow = shadow;
      if (shadow) m.customDepthMaterial = depth;
      scene.add(m);
      return m;
    });
    this.n = [0, 0];
  }
  begin(time) { this.uTime.value = time; this.n[0] = this.n[1] = 0; }
  /* lod 0 near, 1 far; role 0-7 (+8 for a woman); colour a THREE.Color */
  set(lod, matrix, color, phase, gait, role, pose) {
    const i = this.n[lod];
    if (i >= this.max) return;
    this.n[lod]++;
    const m = this.meshes[lod];
    m.setMatrixAt(i, matrix);
    m.setColorAt(i, color);
    const a = m.geometry.attributes.aFolk.array;
    a[i * 4] = phase; a[i * 4 + 1] = gait; a[i * 4 + 2] = role; a[i * 4 + 3] = pose;
  }
  commit() {
    this.meshes.forEach((m, k) => {
      m.count = this.n[k];
      if (!this.n[k]) return;
      m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
      m.geometry.attributes.aFolk.needsUpdate = true;
    });
  }
  hide() { this.n[0] = this.n[1] = 0; this.commit(); }
  dispose() { for (const m of this.meshes) { m.parent && m.parent.remove(m); m.geometry.dispose(); } this.meshes[0].material.dispose(); if (this.meshes[0].customDepthMaterial) this.meshes[0].customDepthMaterial.dispose(); }
}
