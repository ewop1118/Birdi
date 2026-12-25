/* PRIMAL · view/humanbody.js · people: body, face, hands, hair, beards, hides and ornaments, sharing one skeleton. */
import * as THREE from "three";
import { Body, skeleton } from "./sdf.js";
import { Mesher } from "./mesh.js";
import { TAU } from "../core/util.js";
import { skinMaterial } from "./skin.js";
import { humanMaterial } from "./humanskin.js";
import { buildPerson, fingerBones } from "./people.js";

const H = 1.72, MEMO = new Map(), memo = (k, f) => { let v = MEMO.get(k); if (!v) MEMO.set(k, (v = f())); return v; };
const J = { hips: [0, 0.95, 0], spine: [0, 1.08, 0], chest: [0, 1.24, 0], neck: [0, 1.45, -0.005], head: [0, 1.535, 0.005], hip: [0.092, 0.92, 0], knee: [0.1, 0.5, 0.022], ankle: [0.1, 0.085, -0.022], toe: [0.105, 0.022, 0.115], sh: [0.176, 1.4, -0.008], el: [0.228, 1.125, -0.018], wr: [0.272, 0.872, 0.002] };
const mir = (p, s) => [p[0] * s, p[1], p[2]];
export const BONES = (() => {
  const l = [["hips", null, J.hips], ["spine", "hips", J.spine], ["chest", "spine", J.chest], ["neck", "chest", J.neck], ["head", "neck", J.head], ["hair", "head", [0, 1.6, -0.07]]];
  for (const [n, s] of [["L", 1], ["R", -1]]) l.push(["thR" + n, "hips", mir(J.hip, s)], ["shR" + n, "thR" + n, mir(J.knee, s)], ["mtR" + n, "shR" + n, mir(J.ankle, s)], ["toR" + n, "mtR" + n, mir(J.toe, s)], ["ua" + n, "chest", mir(J.sh, s)], ["fa" + n, "ua" + n, mir(J.el, s)], ["ha" + n, "fa" + n, mir(J.wr, s)]);
  return l.map(([name, parent, p]) => ({ name, parent, p }));
})();
export const SPEC = (() => {
  const legs = {}; for (const s of [1, -1]) { const q = (a, b) => Math.hypot(a[1] - b[1], a[2] - b[2]), an = (a, b) => Math.atan2(b[2] - a[2], a[1] - b[1]), sfx = "R" + (s > 0 ? "L" : "R"); legs[sfx] = { sfx, side: s, x: J.toe[0] * s, hip: mir(J.hip, s), L: [q(J.hip, J.knee), q(J.knee, J.ankle), q(J.ankle, J.toe)], A: [an(J.hip, J.knee), an(J.knee, J.ankle), an(J.ankle, J.toe)], toeY: J.toe[1], z: J.toe[2] }; }
  return { legs, legLen: J.hip[1], H, armOut: Math.atan2(J.wr[0] - J.sh[0], J.sh[1] - J.wr[1]) };
})();

/* ---------- hair ---------- */
export const HAIR = ["Shaved", "Cropped", "Swept", "Shoulder length", "Long", "Tied back", "Braids", "Coiled"], BEARD = ["None", "Short", "Full", "Long"];
/* ---------- clothes ---------- */
export const OUTFITS = ["Loincloth", "Hide tunic", "Fur mantle", "Winter furs"], ORNAMENTS = ["None", "Tooth necklace", "Feathers", "Headband", "Shell strings"];
function ornGeo(kind) {
  if (!kind) return null; return memo("o" + kind, () => {
    const b = new Body(BONES), m = new Mesher(); if (kind === 1 || kind === 4) { m.color("#3a2a18"); const pts = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU; pts.push([Math.sin(a) * 0.093, 1.41 - (Math.cos(a) * 0.5 + 0.5) * 0.052 + 0.03, Math.cos(a) * 0.1 + 0.012, 0.0028]); } m.tube(pts, 5); m.color(kind === 1 ? "#d9cba4" : "#e2c8b0"); for (let i = -4; i <= 4; i++) { const a = i * 0.17, x = Math.sin(a) * 0.094, y = 1.388 + Math.abs(i) * 0.0036, z = Math.cos(a) * 0.102 + 0.016; if (kind === 1) m.tube([[x, y, z, 0.0068], [x * 1.05, y - 0.02, z + 0.004, 0.0052], [x * 1.05, y - 0.038, z, 0.0008]], 6); else m.blob(x, y - 0.008, z + 0.003, 0.0105, 0.013, 0.006, { seg: 7, rings: 5 }); } b.addPart(m, "chest"); }
    if (kind === 2 || kind === 3) { m.color(kind === 3 ? "#6a3a1e" : "#2c1c10"); const pts = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * TAU; pts.push([Math.sin(a) * 0.09, 1.664 + Math.cos(a) * 0.01, Math.cos(a) * 0.106 - 0.006, kind === 3 ? 0.008 : 0.0045]); } m.tube(pts, 6); if (kind === 2) for (let i = 0; i < 4; i++) { m.color(["#7a4a2a", "#d8cbb0", "#2f4f5a", "#a8502a"][i]); m.push(0.06 + i * 0.008, 1.66, -0.045 - i * 0.018, -0.5 - i * 0.2, 0.6, -0.25); m.card(0, 0, 0, 0, Math.PI / 2, 0.026, 0.17, { seg: 3, droop: 0.4, fold: 0.2, k: 1 }); m.pop(); } b.addPart(m, "head"); }
    return b.build();
  });
}
export const SKINS = [0x3b2114, 0x55301c, 0x6d4026, 0x865434, 0xa06d47, 0xb98760, 0xcfa07a], HAIRC = [0x0b0806, 0x1c100a, 0x3a2010, 0x5e3417, 0x7e4a1e, 0x8f2f12, 0xa98850, 0x77706a], EYES = [0x2a1608, 0x4a2a10, 0x5a5a24, 0x35606a, 0x6a4a18], HIDES = [0x7a5a3a, 0x54402c, 0x8c6c4a, 0x3c3028, 0x9a8a70, 0x6a3e26];


/** Shoulders follow sex, build and age; everything else about the skeleton is shared so all movement is too. */
const bonesFor = (k) => { const w = k.child ? -0.012 : (k.sex ? -0.014 : 0.004) + ((k.build ?? 1) - 0.5) * 0.004, B = BONES.map((b) => (/^(ua|fa|ha)/.test(b.name) ? { ...b, p: [b.p[0] + Math.sign(b.p[0]) * w, b.p[1], b.p[2]] } : b)); return B.concat(fingerBones(k, B)); };
const GEO = new Map(); let builtAt = -1e9;
function geometry(k, lo, bones, must) {
  const key = [k.sex, k.build, k.face, k.skin, k.hair, k.beard, k.fit, k.child, k.young, k.old, k.bald, (k.seed || 0).toFixed(3), lo ? 1 : 0].join(); let G = GEO.get(key); if (G) { GEO.delete(key); GEO.set(key, G); return G; }
  if (!must && performance.now() - builtAt < 120) return null; G = buildPerson(k, lo, bones); GEO.set(key, G); builtAt = performance.now(); if (GEO.size > 90) GEO.delete(GEO.keys().next().value); return G;
}
/** look: {sex, build, face, skin, hair, hairC, beard, eyes, fit, hide, orn, paint, scar, seed, child, young 0..1, old 0..1} */
export function makeHuman(k, lo = false) {
  const g = new THREE.Group(), bones = bonesFor(k), rig = skeleton(bones), mat = humanMaterial({ a: SKINS[k.skin ?? 3], hair: HAIRC[k.hairC ?? 1], iris: EYES[k.eyes ?? 1], hide: HIDES[k.hide ?? 0], paint: k.paint || 0, scar: k.scar || 0, seed: k.seed || 0, tex: (k.old > 0.5 ? 2 : 0) + (k.sex ? 1 : 0) }); g.add(rig.arr[0]); g.human = true; g.rig = rig; g.spec = SPEC; g.look = k; g.mat = mat; g.parts = [];
  const mk = (geo, m = mat) => { const q = new THREE.SkinnedMesh(geo, m); q.bind(rig.sk, new THREE.Matrix4()); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; g.add(q); g.parts.push(q); return q; };
  g.setLod = (l, must) => { if (g.lod === l) return; const G = geometry(k, !!l, bones, must || !g.body); if (!G) return; g.lod = l; if (g.body) g.body.geometry = G.geo; else g.body = mk(G.geo); mat.userData.u.uEyeP.value.set(G.eye[0], G.eye[1]); if (!l && k.orn && !g.orn) { g.ornMat = skinMaterial({ human: 1, a: SKINS[k.skin ?? 3], h: 1, scale: 5 }); g.orn = mk(ornGeo(k.orn), g.ornMat); } if (g.orn) g.orn.visible = !l; };
  g.setLod(lo ? 1 : 0, true); return g;
}
