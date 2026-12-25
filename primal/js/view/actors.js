/* PRIMAL · view/actors.js
   Bodies for whoever is near. Keeps a limited cast on stage (nearest and most visible first), picks their detail,
   and translates what they are doing in the simulation into movement. */
import * as THREE from "three";
import { dinoGeometry } from "./dinobody.js";
import { makeHuman } from "./humanbody.js";
import { DinoAnim, HumanAnim } from "./anim.js";
import { skinMaterial } from "./skin.js";
import { skeleton } from "./sdf.js";
import { itemGeometry, LONG } from "./props.js";
import { SPECIES } from "../data/species.js";
import { ITEMS } from "../data/items.js";
import { clamp, damp, wrap, turn } from "../core/util.js";
import { U } from "./gfx.js";

const ACT = { bow: "aim", bellow: "roar", flush: "threat", chop: "chop" }, V = new THREE.Vector3(), FR = new THREE.Frustum(), PM = new THREE.Matrix4(), SP = new THREE.Sphere(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), EU = new THREE.Euler();
const lookSig = (p) => { const l = p.look; return [p.sex, l.build, l.face, l.skin, l.hair, l.hairC, l.beard, l.eyes, l.fit, l.hide, l.orn, l.paint, l.scar, p.age < 14 ? 1 : 0, p.age > 58 ? 1 : 0].join(); };

/** One animal on stage. */
export function makeDino(d) {
  const S = d.S || SPECIES[d.sp], G = dinoGeometry(d.sp), P = S.pals[(d.pal || 0) % S.pals.length], sk = skeleton(G.bones), jit = (c, k) => { const q = new THREE.Color(c), h = {}; q.getHSL(h); q.setHSL((h.h + k * 0.016 + 1) % 1, clamp(h.s * (1 + k * 0.12)), clamp(h.l * (1 + k * 0.13))); return q.getHex(); }, r = (((d.id || 1) * 0.618) % 1) * 2 - 1, v = d.vary ?? 1;
  const mat = skinMaterial({ a: jit(P.a, r * v), b: jit(P.b, -r * v * 0.6), c: P.c, d: d.sex ? P.d : jit(P.d, -0.6), pat: d.pat ?? S.pat, h: S.hip, scale: 2.2 / Math.pow(S.hip, 0.7), seed: (d.id || 0) % 17 });
  const m = new THREE.SkinnedMesh(G.hi, mat); m.add(sk.arr[0]); m.bind(sk.sk, new THREE.Matrix4()); m.bindMode = "attached"; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.rig = sk; m.spec = G.spec; const g = new THREE.Group(); g.add(m); g.mesh = m; g.mat = mat; g.geo = G; g.anim = new DinoAnim(G.spec, sk, d.sp); g.lod = 0; g.dino = true; g.setLod = (l) => { if (g.lod !== l) { g.lod = l; m.geometry = l ? G.lo : G.hi; } }; return g;
}
export function makePerson(p) { const old = p.age > 58, L = { ...p.look, sex: p.sex, child: p.age < 14 ? 1 : 0, hairC: old ? 7 : p.look.hairC, beard: p.age < 17 ? 0 : p.look.beard }; const g = makeHuman(L, false); g.anim = new HumanAnim(g.spec, g.rig); g.sig = lookSig(p); return g; }

export class Actors {
  constructor(gfx, sim, stage) { this.gfx = gfx; this.s = sim; this.st = stage; this.map = new Map(); this.f = 0; this.items = new Map(); }
  /** Build every species once, up front, so nobody pops in with a hitch. */
  static *warm() { for (const k in SPECIES) { dinoGeometry(k); yield SPECIES[k].short; } }
  drop(id) { const o = this.map.get(id); if (!o) return; this.gfx.scene.remove(o.g); o.g.mat.dispose(); (o.g.mesh ? [o.g.mesh] : o.g.parts).forEach((m) => m.skeleton.dispose()); this.map.delete(id); }
  clear() { for (const k of [...this.map.keys()]) this.drop(k); }
  hold(o, side, k) { const key = "h" + side; if (o[key] === k) return; if (o[key + "m"]) o[key + "m"].removeFromParent(); o[key] = k; o[key + "m"] = null; if (!k) return; const m = new THREE.Mesh(itemGeometry(k), this.st.propMat), b = o.g.rig.by[side === "R" ? "haR" : "haL"]; m.castShadow = true; m.customDepthMaterial = this.st.propMat.userData.depth; m.position.set(0, -0.075, 0.025); if (LONG.has(k)) { if (k === "bow") m.rotation.set(Math.PI / 2, 0, 0); else m.rotation.set(0, 0, 0); } else { m.scale.setScalar(0.5); m.position.y = -0.1; } b.add(m); o[key + "m"] = m; }
  update(dt, cam) {
    const s = this.s, pe = s.pe, q = this.gfx.q, cx = cam.position.x, cz = cam.position.z, list = [], R1 = q.mid * 1.5, R2 = Math.min(q.far * 0.75, 460); this.f++;
    PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); FR.setFromProjectionMatrix(PM);
    s.near(cx, cz, R2, (e, d2) => { if (e.gone) return; const big = e.S ? e.S.hip * e.size : 0.9 * (e.h || 1), d = Math.sqrt(d2); if (d > R1 * clamp(big / 1.1, 0.75, 4) && e !== pe) return; list.push([e === pe ? -1 : d / Math.sqrt(big) - (this.map.has(e.id) ? 4 : 0), e, d, big]); }); list.sort((a, b) => a[0] - b[0]);
    const cap = Math.round(q.creatures * 0.34); if (list.length > cap) list.length = cap; const keep = new Set(); let made = 0;
    for (const [, e, d, big] of list) { keep.add(e.id); let o = this.map.get(e.id); if (o && !e.S && (e.relook || (this.f % 90 === 0 && o.g.sig !== lookSig(e)))) { e.relook = 0; this.drop(e.id); o = null; } if (!o) { if (made >= 2 && e !== pe) continue; made++; const g = e.S ? makeDino(e) : makePerson(e); o = { g, e, x: e.x, y: e.y, z: e.z, yaw: e.yaw, acc: 0, fade: e === pe || this.f < 5 ? 0 : 1, pv: 0 }; this.gfx.scene.add(g); this.map.set(e.id, o); } this.pose(o, e, d, big, dt); }
    for (const [id, o] of this.map) if (!keep.has(id)) { this.drop(id); void o; }
  }
  get(e) { return this.map.get(e.id); }
  pose(o, e, d, big, dt) {
    const s = this.s, g = o.g, me = e === s.pe, w = s.world, k = me || !e.far ? 1 : 1 - Math.exp(-dt * 9), jump = Math.hypot(e.x - o.x, e.z - o.z) > 7 + big * 2; if (jump) { o.x = e.x; o.y = e.y; o.z = e.z; } o.x += (e.x - o.x) * k; o.z += (e.z - o.z) * k; o.y += (e.y - o.y) * k; o.yaw = me || !e.far ? e.yaw : turn(o.yaw, e.yaw, dt * 4);
    const size = e.S ? e.size : e.h || 1; g.position.set(o.x, o.y, o.z); g.rotation.y = o.yaw; g.scale.setScalar(size); SP.center.set(o.x, o.y + big, o.z); SP.radius = big * (e.S ? 3.2 : 1.6) + 0.5; const seen = FR.intersectsSphere(SP); const sh = d < this.gfx.q.shadowR * 1.25; g.visible = seen || sh; o.fade = damp(o.fade, 0, 3, dt); const u = g.mat.userData.u; u.uFade.value = o.fade < 0.04 ? (me && this.st.camFade ? this.st.camFade : 0) : o.fade; const l = me ? 0 : d / Math.sqrt(big) > this.gfx.q.near * 0.5 ? 1 : 0; g.setLod(l); for (const m of g.mesh ? [g.mesh] : g.parts) m.castShadow = sh;
    o.acc += dt; const every = seen ? (d < 30 + big * 8 || me ? 1 : d < 90 ? 2 : 4) : 6; if (!g.visible || (this.f + e.id) % every) return; const t = o.acc; o.acc = 0; const A = g.anim, a = { speed: e.v / size, yawRate: e.S ? e.yr || 0 : wrap(e.yaw - (o.y0 ?? e.yaw)) / Math.max(t, 0.001), dead: e.dead }; o.y0 = e.yaw; a.accel = (e.v - o.pv) / Math.max(t, 0.01); o.pv = e.v; a.tired = clamp(1 - (e.sta ?? 100) / 45);
    if (e.act) { a.action = ACT[e.act.k] || e.act.k; a.at = e.act.dur ? clamp(e.act.t / e.act.dur) : 0; if (e.act.k === "bow") { a.action = a.at < 0.62 ? "aim" : "throw"; } }
    if (d < 45 + big * 6 && !e.dead) { const c = Math.cos(o.yaw) * size, n = Math.sin(o.yaw) * size; a.ground = (gx, gz) => (s.ground(o.x + gx * c + gz * n, o.z - gx * n + gz * c) - o.y) / size; if (e.air) a.ground = null; }
    const j = me ? s.player.job : null, T = (e.act && e.foe) || (e.alertT > 0 && (e.foe || e.from)) || (j?.target) || (e.task?.k === "talk" && e.task.e) || (!me && d < 14 && !e.S && Math.sin(s.time * 0.21 + e.id) > 0.3 ? s.pe : null); if (T && T.x !== undefined && T !== e && !e.dead) { const D = Math.hypot(T.x - e.x, T.z - e.z), y = Math.atan2(T.x - e.x, T.z - e.z) - e.yaw; if (Math.abs(wrap(y)) < 2) a.look = { yaw: wrap(y), pitch: e.S ? 0 : clamp(Math.atan2(e.y + 1.5 * size - (T.y ?? w.height(T.x, T.z)) - (T.S ? T.S.hip * T.size : T.hp !== undefined ? 1.5 : 0.3), Math.max(1, D)), -0.5, 0.6) }; } else if (me && this.st.camYaw !== undefined && e.v < 5) { const y = wrap(this.st.camYaw - e.yaw); if (Math.abs(y) < 1.5) a.look = { yaw: y * 0.75, pitch: this.st.camPitch * 0.4 }; }
    if (e.S) {
      const st = e.st; a.sleep = st === "sleep" ? 1 : 0; a.sit = st === "rest" || st === "lie" || (me && s.player.resting) || st === "nestguard" && e.v < 0.1 ? 1 : 0; const gr = (st === "graze" || st === "eat" || st === "drink" || (j && (j.kind === "eat" || j.kind === "drink"))) && e.v < 0.5; a.eat = gr ? 1 : 0; if (gr && e.S.id === "brachio" && st !== "drink" && j?.kind !== "drink" && j?.target === undefined) { a.eat = 0; a.browse = 1; } a.crouch = e.crouch || (st === "hunt" && e.v < e.S.walk * 1.3 ? 0.7 : 0) || (e.hold ? 0.8 : 0); a.charge = e.charging > 0; a.swim = e.swim ? 1 : 0; a.limp = e.limp || 0; a.slope = e.v > 0.2 || e.S.mass > 500 ? clamp(-(e.slope || 0) * 0.55, -0.35, 0.35) : 0;
      if (e.hold === "guard" || e.hold === "hunker") a.crouch = 1; u.uHurt.value = e.dead ? 0.22 + 0.6 * clamp(1 - e.meat / (e.meat0 || 1)) : clamp(1 - e.hp / e.max) * 0.75; u.uMud.value = e.dirt || 0; u.uAge.value = clamp(e.size); const hd = g.mesh.rig.by.head; hd.scale.setScalar(1 + clamp(1 - e.size) * 0.42);
    } else {
      const st = e.st, W = ITEMS[e.hold]; a.sleep = st === "sleep" ? 1 : 0; a.sit = e.sitV || st === "sit" ? 1 : 0; a.sneak = e.sneak; a.swim = e.swim ? 1 : 0; a.block = e.blocking; a.air = e.air; a.old = e.age > 50 ? clamp((e.age - 50) / 30) : 0; a.armed = st === "fight" || (st === "hunt" && e.v < 3) ? 1 : 0; if (e.aiming && !e.act) a.action = "aim"; const an = j ? { gather: "gather", pick: "pick", work: "work", build: "build", drink: "drink", eat: "eat", heal: "heal" }[j.kind] : me && s.player.fishing ? "fish" : me && s.time - (s.player.eatT ?? -9) < 1 ? "eat" : !e.act ? { fight: null, hunt: null }[st] ?? e.anim : null; if (an && !e.act && !a.sleep) { a.action = an; a.at = (s.time * 0.42 + e.id * 0.37) % 1; if (["gather", "pick", "drink", "heal", "eat", "wave", "cheer", "hug"].includes(an)) a.at = 0.25 + ((s.time * 0.55 + e.id * 0.37) % 1) * 0.5; } if (st === "drink" && !a.action) { a.action = "drink"; a.at = 0.5; } if (st === "eat" && e.v < 0.2 && !a.action) { a.action = "eat"; a.at = 0.2 + ((s.time * 0.4) % 1) * 0.6; }
      const lit = e.torchLit || (!me && e.v > 0.2 && s.night > 0.6 && e.tribe && !e.inside && e.age > 15 && e.id % 3 === 0 && !e.far); a.torch = lit; o.lit = lit; const busy = a.sleep || a.sit || ["gather", "drink", "work", "heal", "pick", "eat"].includes(a.action) || a.swim; let held = busy ? null : e.hold; if (a.action === "build") held = "hammer"; if (a.action === "chop" && !W?.chop && !e.act) held = "axe"; if (a.action === "fish" && !me) held = "rod"; if (e.act?.k === "throw" && a.at > 0.62) held = null; a.spear = held && W?.style === "thrust" && !e.act && !e.aiming; this.hold(o, "R", held); this.hold(o, "L", lit && !a.sleep ? "torch" : e.act?.k === "bow" ? null : null); u.uHurt.value = clamp((0.75 - e.hp / 100) * 1.4); u.uAge.value = clamp((e.age - 30) / 40); u.uMud.value = 0; u.uBlink.value = A.eye || 0; if (a.sit) o.y -= 0; const bagk = e.bag; if (o.bag !== bagk) { o.bagM?.removeFromParent(); o.bag = bagk; o.bagM = null; if (bagk) { const m = new THREE.Mesh(itemGeometry(bagk), this.st.propMat); m.castShadow = true; m.customDepthMaterial = this.st.propMat.userData.depth; m.position.set(0, -0.12, -0.24); if (bagk === "pack") m.rotation.y = Math.PI; g.rig.by.chest.add(m); o.bagM = m; } }
    }
    u.uWetB.value = damp(u.uWetB.value, Math.max(U.uWet.value * 0.9, s.depthAt(e.x, e.z) > 0.3 ? 1 : 0), 0.5, t); if (u.uFlash) u.uFlash.value = e.hurtT > 0.35 && !e.dead ? 0.3 : 0; A.update(t, a); if (!e.S && o.hRm && ITEMS[o.hR]?.style === "thrust") { const up = e.aiming && !e.act, th = e.act?.k === "throw" && a.at < 0.62; if (up || th) { g.updateMatrixWorld(true); const pt = me ? s.player.in.pitch + 0.05 : 0.08; o.hRm.parent.getWorldQuaternion(Q1).invert(); Q2.setFromEuler(EU.set(-pt, me ? s.player.in.yaw : e.yaw, 0, "YXZ")); o.hRm.quaternion.copy(Q1.multiply(Q2)); o.lev = 1; } else if (o.lev) { o.lev = 0; o.hRm.rotation.set(0, 0, 0); } } if (e.S) u.uBlink.value = e.dead || a.sleep ? 1 : (s.time * 0.37 + e.id * 0.71) % 1 < 0.03 ? 1 : 0; if (A.step && seen && d < 40 + big * 12 && !e.inside) this.st.footfall(e, o, A.step, big, me);
  }
  /** World position of a named bone, for flames on torches and words over heads. */
  bone(e, n, out = V) { const o = this.map.get(e.id); if (!o) return null; const b = (o.g.rig || o.g.mesh.rig).by[n]; if (!b) return null; b.updateWorldMatrix(true, false); return out.setFromMatrixPosition(b.matrixWorld); }
}
