/* PRIMAL · view/anim.js
   Movement made at run time: feet are placed on the ground and stay there while the body passes over them, joints are
   solved from the foot up, tails and necks follow through. Actions (bite, roar, chop, throw...) are layered on top. */
import * as THREE from "three";
import { clamp, lerp, damp, smooth, TAU, wrap } from "../core/util.js";

const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const bump = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));

/** Solve one leg in the plane of the body. leg: spec with L (lengths) and A (rest angles). target: ankle->toe point in hip space. */
function solve(B, leg, tx, ty, tz, metaA, bend, toeFlat, rootQ) {
  const [L1, L2, L3] = leg.L; const az = tz - Math.sin(metaA) * L3, ay = ty + Math.cos(metaA) * L3; let D = Math.hypot(az, ay); const mx = (L1 + L2) * 0.995, mn = Math.abs(L1 - L2) * 1.05 + 0.001; D = clamp(D, mn, mx);
  const dir = Math.atan2(az, -ay), c1 = clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1), c2 = clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1); const a1 = dir + bend * Math.acos(c1), a2 = a1 - bend * (Math.PI - Math.acos(c2));
  const side = Math.atan2(tx, -ay); B.th.quaternion.copy(Q.setFromAxisAngle(Z, side)).multiply(Q2.setFromAxisAngle(X, -(a1 - leg.A[0]))); B.sh.quaternion.setFromAxisAngle(X, -((a2 - leg.A[1]) - (a1 - leg.A[0]))); B.mt.quaternion.setFromAxisAngle(X, -((metaA - leg.A[2]) - (a2 - leg.A[1]))); if (B.to) B.to.quaternion.setFromAxisAngle(X, metaA - leg.A[2] + toeFlat); void rootQ;
}

/* ================= dinosaurs ================= */
export class DinoAnim {
  constructor(spec, rig, id) {
    this.sp = spec; this.id = id; const b = (this.b = rig.by), d = spec.d; this.h = d.h; this.rest = {}; for (const k in b) this.rest[k] = b[k].userData.rest; this.legs = Object.values(spec.legs).map((l) => ({ ...l, B: { th: b["th" + l.sfx], sh: b["sh" + l.sfx], mt: b["mt" + l.sfx], to: b["to" + l.sfx] }, gy: 0 }));
    const quad = this.legs.length === 4; this.quad = quad; for (const l of this.legs) l.off = quad ? { RL: 0, FL: 0.22, RR: 0.5, FR: 0.72 }[l.sfx] : l.side > 0 ? 0 : 0.5; this.necks = d.neck.map((_, i) => b["neck" + i]); this.tails = d.tail.map((_, i) => b["tail" + i]);
    this.ph = Math.random(); this.t = Math.random() * 50; this.lag = 0; this.lagP = 0; this.s = { crouch: 0, sleep: 0, eat: 0, alert: 0, sit: 0, dead: 0, swim: 0, limp: 0 }; this.ly = 0; this.lp = 0; this.jaw = 0; this.shut = spec.shut || 0; this.sp0 = 0; this.pitch = 0; this.roll = 0; this.act = null; this.stepped = 0;
    const small = this.h < 1.2; this.light = small ? 1 : clamp(1.6 / this.h, 0.18, 1); this.eatA = { brachio: [2.35, 0.55], stego: [0.28, 0.35], anky: [0.18, 0.3], trike: [0.42, 0.45], lepto: [0.4, 0.4], para: [1.35, 0.6], galli: [1.75, 0.5], dryo: [1.3, 0.5], rex: [1.15, 0.5], carno: [1.2, 0.5], spino: [0.95, 0.45], raptor: [1.45, 0.5], compy: [1.3, 0.5], smilo: [0.95, 0.5], wolf: [1.15, 0.5], bear: [0.75, 0.5], deer: [1.75, 0.45], mammoth: [0.12, 0.3], sloth: [0.6, 0.5], beaver: [0.35, 0.4] }[id] || [1, 0.5];
  }
  /** a: {speed, yawRate, action, at (0..1), look:{yaw,pitch}, sleep, eat, crouch, dead, swim, sit, limp, call, browse, ground:(x,z)=>y offset} */
  update(dt, a) {
    const { b, h, rest, s, sp } = this, d = sp.d, t = (this.t += dt);
    for (const n of ["sleep", "eat", "crouch", "swim", "sit", "browse"]) s[n] = damp(s[n] || 0, a[n] || 0, n === "sleep" || n === "sit" ? 1.6 : n === "browse" ? 2 : 3.4 * (0.5 + this.light * 0.6), dt); s.dead = damp(s.dead, a.dead ? 1 : 0, 2.6 * (0.5 + this.light), dt);
    const v = (this.sp0 = damp(this.sp0, a.speed || 0, 9, dt)), yr = (this.yr = damp(this.yr || 0, a.yawRate || 0, 6, dt)), leg = d.rear.hip[0], fr = v / Math.sqrt(9.81 * leg), run = smooth(0.7, 1.7, fr), mv = clamp(Math.max(v / (0.25 * Math.sqrt(leg)), Math.abs(yr) * 0.9)); const down = clamp(s.sleep + s.sit + s.dead);
    // stride grows with speed; frequency follows
    const eff = Math.max(v, Math.abs(yr) * leg * 0.4), S = leg * clamp(0.95 + 1.25 * Math.pow(eff / Math.sqrt(9.81 * leg), 0.85), 0.8, this.quad ? 2.9 : 3.5), f = eff / S, duty = lerp(this.quad ? 0.7 : 0.64, 0.4, run); const p0 = this.ph; this.ph = (this.ph + f * dt * (a.back ? -1 : 1) + 1) % 1; const ph = this.ph; this.step = null;
    const hipsR = rest.hips; const idle = 1 - mv; const br = Math.sin(t * TAU * (0.16 + this.light * 0.22 + run * 0.5 + (a.tired || 0) * 0.5));
    const bob = Math.cos(ph * TAU * 2) * leg * lerp(0.012, 0.045, run) * mv, sway = Math.sin(ph * TAU) * 0.045 * mv * (1 - run * 0.6);
    const act = a.action, at = a.at ?? 0; let lunge = 0, rear = 0, hx = 0, hy = 0, jaw = 0, tailS = 0, bodyY = 0, headDip = 0, crouch = s.crouch * 0.16 + s.eat * (this.quad ? 0.02 : 0.05), neckUp = 0, kick = 0, armR = 0;
    if (act) switch (act) {
      case "bite": { const w = bump(at, 0, 0.22, 0.26, 0.44), l = bump(at, 0.22, 0.42, 0.5, 0.95); jaw = bump(at, 0.05, 0.3, 0.4, 0.46) * 1; lunge = l * 0.32 - w * 0.1; headDip = l * 0.3 - w * 0.22; hy = Math.sin(at * 22) * bump(at, 0.5, 0.55, 0.75, 0.95) * 0.16; crouch += l * 0.05; break; }
      case "gore": { const w = bump(at, 0, 0.25, 0.28, 0.45), l = bump(at, 0.25, 0.45, 0.52, 0.95); headDip = w * 0.55 - l * 0.5; lunge = l * 0.4 - w * 0.14; crouch += w * 0.06; break; }
      case "claw": { const l = bump(at, 0.1, 0.35, 0.5, 0.9); lunge = l * 0.35; jaw = l * 0.8; armR = l; headDip = l * 0.15; break; }
      case "tail": { const w = bump(at, 0, 0.28, 0.3, 0.5); tailS = -w * 0.9 + bump(at, 0.28, 0.48, 0.55, 1) * 1.75; hy = -tailS * 0.18; break; }
      case "kick": { kick = bump(at, 0.1, 0.4, 0.5, 0.85); rear = -kick * 0.2; break; }
      case "stomp": { const u = bump(at, 0.02, 0.38, 0.45, 0.62); rear = u * 0.42; crouch += bump(at, 0.6, 0.66, 0.7, 1) * 0.07; break; }
      case "roar": { const u = bump(at, 0.04, 0.24, 0.78, 1); jaw = u; neckUp = u * 0.34 - bump(at, 0, 0.1, 0.12, 0.24) * 0.3; lunge = u * 0.1; hy = Math.sin(t * 27) * 0.02 * u; hx = Math.sin(t * 31) * 0.02 * u; rear = u * 0.09; break; }
      case "call": { const u = bump(at, 0.04, 0.24, 0.78, 1); jaw = u * 0.5; neckUp = u * 0.42; break; }
      case "threat": { const u = bump(at, 0, 0.2, 0.8, 1); headDip = this.quad ? u * 0.4 : -u * 0.1; jaw = this.quad ? 0.1 : u * 0.7; hy = Math.sin(at * 14) * 0.22 * u; tailS = Math.sin(at * 12) * 0.4 * u; crouch += u * 0.04; break; }
      case "hurt": { const u = bump(at, 0, 0.12, 0.2, 1); hy = u * 0.4; jaw = u * 0.6; crouch += u * 0.07; rear = -u * 0.06; break; }
      case "pounce": { const u = bump(at, 0, 0.18, 0.2, 0.35); crouch += u * 0.3; armR = bump(at, 0.25, 0.45, 0.85, 1); jaw = armR * 0.9; rear = armR * 0.3; break; }
      case "shake": { hy = Math.sin(at * 38) * 0.3 * bump(at, 0, 0.1, 0.8, 1); break; }
    }
    if (a.charge) { headDip += this.quad ? 0.32 : 0.12; jaw = Math.max(jaw, this.quad ? 0 : 0.5); }
    this.jaw = damp(this.jaw, Math.max(jaw, a.jaw || 0, s.eat * (0.35 + 0.35 * Math.sin(t * (5 + this.light * 5)))), 22, dt); this.jaw = Math.max(this.jaw, s.dead * 0.25);
    // body: height, pitch, roll
    const lieH = d.rear.hip[0] - d.spine[0][2] * 0.92, drop = down * lieH * 0.93 + crouch * leg + s.swim * leg * 0.12; const slope = a.slope || 0;
    this.pitch = damp(this.pitch, slope + (a.accel || 0) * 0.02 - rear - s.eat * (this.quad ? -0.05 : 0.0) + (this.quad ? 0 : s.eat * 0.24) - (s.browse || 0) * (this.quad ? 0.0 : 0), 7, dt); this.roll = damp(this.roll, -yr * v * 0.018 + sway * 0.5, 7, dt);
    const R = b.hips; R.position.set(hipsR.x + Math.sin(ph * TAU) * leg * 0.018 * mv, hipsR.y - drop + bob + br * leg * 0.003 + (rear > 0.1 ? rear * leg * 0.12 : 0), hipsR.z + lunge * h * 0.35); const deadR = s.dead * 1.38 * (this.deadSide ||= Math.random() < 0.5 ? 1 : -1);
    R.rotation.set(this.pitch + (rear > 0.1 && this.quad ? 0 : 0), sway * 0.6 + bodyY, this.roll + deadR); if (s.dead > 0.02) R.position.y = lerp(R.position.y, d.spine[0][2] * d.spine[0][3] * 0.86, s.dead);
    // breathing lives in the chest
    const bs = 1 + br * 0.012 * (1 + run + (a.tired || 0) * 1.5) * (1 - s.dead); b.spine.scale.set(1, 1, 1); b.chest.scale.set(bs, bs, 1); b.spine.rotation.set(-this.pitch * 0.2 + s.eat * (this.quad ? 0.04 : 0.1) - rear * 0.12, -yr * 0.12 + sway * 0.5, 0); b.chest.rotation.set(-this.pitch * 0.2 + s.eat * (this.quad ? 0.05 : 0.12), -yr * 0.14 - sway * 1.1, 0);
    // neck and head: shared look angle, grazing, drinking, sleep curl
    const ly = clamp(a.look ? wrap(a.look.yaw) : Math.sin(t * 0.31) * 0.28 * idle + Math.sin(t * 0.83 + 2) * 0.1 * idle, -1.25, 1.25), lpT = a.look ? clamp(a.look.pitch || 0, -0.7, 0.7) : Math.sin(t * 0.23) * 0.07; this.ly = damp(this.ly, ly + yr * 0.12, 4.5, dt); this.lp = damp(this.lp, lpT, 4.5, dt);
    const n = this.necks.length, up = s.alert, E = this.eatA, eat = s.eat * (a.eatHigh ? -0.25 : 1), graze = eat * E[0] * (1 - 0) + s.sleep * E[0] * 0.6 + s.dead * 0.25, chew = Math.sin(t * 2.1) * 0.04 * s.eat; const runN = run * 0.14 * (this.quad ? 0.3 : 1);
    this.necks.forEach((B, i) => { const w = 1 / n, bias = lerp(1.35, 0.65, n > 1 ? i / (n - 1) : 0.5); B.rotation.set((graze * bias + chew + headDip * 0.8 + runN - neckUp * 0.7 - up * 0.12 + Math.sin(ph * TAU * 2 + 0.6) * 0.035 * mv) * w + this.lp * w * 0.6 - this.pitch * 0.35 * w, (this.ly * 0.72 + hy * 0.5) * w + s.sleep * 0.9 * w, -(this.ly * 0.15) * w); });
    b.head.rotation.set(-graze * (1 - E[1]) * 0.75 + headDip * 0.3 - neckUp * 0.5 + this.lp * 0.4 + hx - runN - this.jaw * 0.13 - Math.sin(ph * TAU * 2) * 0.02 * mv, this.ly * 0.32 + hy * 0.55, Math.sin(t * 0.47) * 0.05 * idle); b.jaw.rotation.x = this.jaw * 0.56 - this.shut * Math.max(0, 1 - this.jaw * 4);
    if (b.trunk0) { const E2 = s.eat, up2 = act === "roar" || act === "call" ? bump(at, 0.04, 0.24, 0.78, 1) : 0, curl = 0.5 + 0.5 * Math.sin(t * 0.9); for (let i = 0; i < 5; i++) { const u = i / 4, c = Math.sin(t * 0.8 - u * 1.6) * 0.09, lift = E2 * (i < 2 ? -0.1 : lerp(0.05, 0.55, curl)) - up2 * (i < 2 ? 0.75 : 0.35) + s.sleep * 0.2; b["trunk" + i].rotation.set(-lift + Math.sin(ph * TAU * 2 - u) * 0.05 * mv + c * 0.5, c * (0.4 + idle * 0.6), Math.sin(t * 0.55 - u * 1.8) * 0.1 * (0.3 + idle)); } }
    // tail: a chain that trails behind turns
    this.lag = damp(this.lag, clamp(-yr * 0.55, -1.2, 1.2), 2.6, dt); const T = this.tails, m = T.length; T.forEach((B, i) => { const u = (i + 1) / m; const wave = Math.sin(ph * TAU - u * 2.2) * 0.085 * mv + Math.sin(t * (0.7 + this.light * 0.4) - u * 2.4) * 0.055 * (idle + 0.3) + s.swim * Math.sin(t * 5.2 - u * 3.4) * 0.3 * u; B.rotation.set((-this.pitch * 0.5) / m + Math.sin(ph * TAU * 2 - u * 2) * 0.018 * mv + down * (i === 0 ? -0.1 : 0.02) * (h > 1 ? 1 : 0.7) + (rear > 0 ? rear * 0.12 : 0), this.lag / m * (0.6 + u * 0.8) + wave + (tailS / m) * (0.7 + u * 0.75) + s.sleep * 0.24, 0); });
    // legs
    const alive = 1 - s.dead; Q.copy(R.quaternion).invert(); const invR = this._inv || (this._inv = new THREE.Quaternion()); invR.copy(Q); let landed = null;
    for (const l of this.legs) {
      const p = (ph + l.off * (1 - (this.quad ? run * 0.35 : 0)) + (this.quad && run > 0.5 && l.front ? 0.12 * run : 0)) % 1, st = p < duty, q = st ? p / duty : (p - duty) / (1 - duty), len = S * duty * mv * (v > 0.05 ? 1 : 0.0); const spin = v < 0.4 ? Math.abs(yr) * 0.3 * leg * mv : 0;
      let fz = st ? lerp(0.5, -0.5, q) * len : lerp(-0.5, 0.5, q * q * (3 - 2 * q)) * len, fy = st ? 0 : Math.sin(Math.PI * q) * (leg * lerp(0.13, 0.27, run)) * mv * (l.front && this.quad ? 0.85 : 1); void spin;
      let meta = l.A[2] + (st ? -Math.pow(Math.max(0, q - 0.55) / 0.45, 2) * 0.55 : lerp(-0.6, 0.38, q)) * mv * (d.rear.hoof ? 0.45 : 0.85); if (a.back) fz = -fz;
      const wasSt = ((p0 + l.off) % 1) < duty; if (st && !wasSt && mv > 0.3) landed = l;
      let gx = l.x * (1 - run * 0.42 * (this.quad ? 0.4 : 1)), gy = l.toeY + fy, gz = l.z + fz + lunge * h * 0.1;
      if (a.ground && down < 0.3) { const g = a.ground(gx, gz); l.gy = damp(l.gy, clamp(g, -leg * 0.4, leg * 0.4), 14, dt); gy += l.gy; }
      if (kick && !l.front && l.side > 0) { gy += kick * leg * 0.55; gz += kick * leg * (this.id === "galli" || this.id === "dryo" ? 0.7 : -0.8); meta += kick * 0.6; }
      if (act === "stomp" && l.front) { const u = bump(at, 0.02, 0.38, 0.45, 0.62); gy += u * leg * 0.5; gz += u * leg * 0.15; }
      if (act === "pounce" && at > 0.2) { const u = bump(at, 0.2, 0.4, 0.8, 1); gy += u * leg * 0.45; gz += u * leg * 0.55; meta += u * 0.8; }
      if (s.swim > 0.02) { const pz = Math.sin(t * 5 + l.off * TAU); gz = lerp(gz, l.z + pz * leg * 0.35 - leg * 0.12, s.swim); gy = lerp(gy, leg * 0.24 + Math.cos(t * 5 + l.off * TAU) * leg * 0.1, s.swim); }
      if (down > 0.02) { gz = lerp(gz, l.z + leg * (l.front ? 0.16 : 0.2), down); gx = lerp(gx, l.x * 1.45, down); meta = lerp(meta, l.A[2] + (d.rear.hoof ? 0.25 : 1.05) , down * alive); if (s.dead > 0.02) { gy = lerp(gy, hipsR.y * 0.42, s.dead); gz = lerp(gz, l.z + (l.front ? 0.25 : 0.3) * leg, s.dead); } }
      // hip position in creature space -> target in body space
      const hipB = l.front ? this._chestPoint(l) : V.set(l.hip[0], l.hip[1] - hipsR.y, l.hip[2] - hipsR.z).applyQuaternion(R.quaternion).add(R.position); const T3 = (this._t ||= new THREE.Vector3()).set(gx - hipB.x, gy - hipB.y, gz - hipB.z).applyQuaternion(l.front ? this._cq : invR);
      if (s.dead > 0.01) { T3.x = lerp(T3.x, l.side * leg * 0.05, s.dead); T3.y = lerp(T3.y, -(l.hip[1] - l.toeY) * (l.side * this.deadSide > 0 ? 0.8 : 0.68), s.dead); T3.z = lerp(T3.z, (l.front ? 0.25 : l.side > 0 ? 0.32 : 0.1) * leg, s.dead); meta = lerp(meta, l.A[2] + 0.2, s.dead); }
      solve(l.B, l, T3.x, T3.y, T3.z, meta, l.front && !l.bird ? -1 : 1, (down * 0.6 + (st ? 0 : -0.5 * Math.sin(Math.PI * q) * mv)) * (d.rear.hoof ? 0.2 : 1) * alive - (R.rotation.x || 0) * 0);
    }
    this.step = landed; if (landed) this.stepped++;
    if (b.uaL) for (const f of ["L", "R"]) { const sg = f === "L" ? 1 : -1, sw = Math.sin(ph * TAU + (sg > 0 ? Math.PI : 0)) * 0.16 * mv * (1 - run * 0.5), fold = run * 0.5; b["ua" + f].rotation.set(0.12 * br * idle * 0.2 + sw + fold * 0.6 - armR * 1.35 + s.eat * 0.2, 0, sg * (0.05 + armR * 0.35)); b["fa" + f].rotation.set(-fold * 0.8 - sw * 0.4 + armR * 0.7, 0, 0); b["ha" + f].rotation.set(armR * 0.7 + Math.sin(t * 0.9 + sg) * 0.08 * idle, 0, 0); }
  }
  _chestPoint(l) { const { b, rest } = this; const R = b.hips, q1 = (this._q1 ||= new THREE.Quaternion()), q2 = (this._q2 ||= new THREE.Quaternion()), p = (this._p ||= new THREE.Vector3()); q1.copy(R.quaternion).multiply(b.spine.quaternion); q2.copy(q1).multiply(b.chest.quaternion); this._cq = (this._cq || new THREE.Quaternion()).copy(q2).invert(); const c = this.sp.bones[2].p; p.copy(rest.spine).applyQuaternion(R.quaternion).add(R.position); V.copy(rest.chest).applyQuaternion(q1); p.add(V); V.set(l.hip[0] - c[0], l.hip[1] - c[1], l.hip[2] - c[2]).applyQuaternion(q2); return V.add(p); }
}

/* ================= people ================= */
/* Arm poses: [shoulder pitch, yaw, out, elbow, wrist]. Pitch negative = forward/up. */
const ARM = {
  idle: [0.06, 0, 0.1, -0.22, 0], carry: [-0.62, -0.28, 0.12, -1.25, 0], hold: [-0.5, -0.1, 0.16, -0.95, 0.1], up: [-2.6, 0, 0.12, -0.5, 0],
};
export class HumanAnim {
  constructor(spec, rig) { this.sp = spec; this.b = rig.by; this.rest = {}; for (const k in this.b) this.rest[k] = this.b[k].userData.rest; this.legs = Object.values(spec.legs).map((l) => ({ ...l, B: { th: this.b["th" + l.sfx], sh: this.b["sh" + l.sfx], mt: this.b["mt" + l.sfx], to: this.b["to" + l.sfx] }, gy: 0, off: l.side > 0 ? 0 : 0.5 })); this.ph = Math.random(); this.t = Math.random() * 60; this.s = {}; this.v = 0; this.yr = 0; this.ly = 0; this.lp = 0; this.A = { L: ARM.idle.slice(), R: ARM.idle.slice() }; this.hipY = 0; this.lean = 0; this.blink = 1 + Math.random() * 4; this.eye = 0; this.grip = { L: 0, R: 0 }; }
  update(dt, a) {
    const { b, rest, s } = this, t = (this.t += dt), leg = this.sp.legLen, H = this.sp.H; for (const n of ["sleep", "sit", "crouch", "swim", "dead", "kneel", "block", "carry", "armed", "sneak"]) s[n] = damp(s[n] || 0, a[n] ? (a[n] === true ? 1 : a[n]) : 0, n === "dead" ? 5 : n === "sleep" || n === "sit" ? 3.2 : 8, dt);
    const v = (this.v = damp(this.v, a.speed || 0, 11, dt)), yr = (this.yr = damp(this.yr, a.yawRate || 0, 8, dt)), fr = v / Math.sqrt(9.81 * leg), run = smooth(0.62, 1.25, fr), eff = Math.max(v, Math.abs(yr) * 0.28), mv = clamp(eff / 0.7), S = leg * clamp(0.85 + 1.32 * Math.pow(fr + 0.001, 0.8), 0.7, 3.3), f = eff / S, duty = lerp(0.62, 0.36, run); this.ph = (this.ph + f * dt * (a.back ? -1 : 1) + 1) % 1; const ph = this.ph, idle = 1 - mv, br = Math.sin(t * (1.5 + run * 4 + (a.tired || 0) * 4)); const down = clamp(s.sit * 0.98 + s.sleep + s.dead); const age = a.old || 0;
    const act = a.action, at = a.at ?? 0; const R = ARM.idle.slice(), L = ARM.idle.slice(); let tw = 0, bend = 0, side = 0, nod = 0, hop = 0, rootP = 0, legK = 0;
    // swing of the arms with the gait
    const sw = Math.sin(ph * TAU) * lerp(0.42, 0.95, run) * mv; L[0] += sw; R[0] -= sw; L[3] -= run * 1.15 + Math.max(0, -sw) * 0.35; R[3] -= run * 1.15 + Math.max(0, sw) * 0.35; L[2] += run * 0.06; R[2] += run * 0.06; L[0] += br * 0.02; R[0] += br * 0.02;
    const mixA = (A, T, w) => { for (let i = 0; i < 5; i++) A[i] = lerp(A[i], T[i], w); };
    if (a.torch) mixA(L, [-1.35, -0.2, 0.3, -0.75, 0.3], 1); if (a.spear) mixA(R, [-0.35 - sw * 0.3, 0, 0.14, -0.9 , 0.75], 0.85 * (1 - run * 0.35));
    if (s.carry > 0.01) { mixA(L, ARM.carry, s.carry); mixA(R, ARM.carry, s.carry); } if (s.armed > 0.01) { mixA(R, [-0.75, -0.15, 0.32, -1.35, 0.2], s.armed); mixA(L, [-0.55, -0.35, 0.25, -1.2, 0], s.armed); tw -= 0.25 * s.armed; } if (s.block > 0.01) { mixA(R, [-1.25, -0.75, 0.3, -1.45, 0.3], s.block); mixA(L, [-1.2, -0.6, 0.35, -1.5, 0], s.block); bend += 0.12 * s.block; }
    const B2 = (x, y, z, w) => bump(at, x, y, z, w); let crouch = s.crouch * 0.24 + s.sneak * 0.2 + run * 0.03 + s.block * 0.05 + age * 0.03;
    if (act) switch (act) {
      case "swing": { const w = B2(0, 0.28, 0.3, 0.46), l = B2(0.28, 0.5, 0.56, 1); mixA(R, [-2.5, 0.3, 0.45, -1.1, 0.3], w); mixA(R, [-0.55, -0.9, 0.05, -0.28, 0.1], l); mixA(L, [-0.5, 0, 0.35, -0.9, 0], Math.max(w, l) * 0.6); tw += -w * 0.55 + l * 0.62; bend += l * 0.28 - w * 0.08; crouch += l * 0.05; break; }
      case "chop": { const w = B2(0, 0.38, 0.42, 0.58), l = B2(0.4, 0.58, 0.68, 1); const T1 = [-2.7, -0.25, 0.1, -0.9, 0.4], T2 = [-0.75, -0.42, 0.02, -0.32, 0]; mixA(R, T1, w); mixA(L, T1, w * 0.95); mixA(R, T2, l); mixA(L, T2, l); tw += -w * 0.42 + l * 0.35; bend += -w * 0.12 + l * 0.42; crouch += l * 0.08; break; }
      case "thrust": { const w = B2(0, 0.3, 0.33, 0.5), l = B2(0.3, 0.46, 0.55, 1); mixA(R, [0.55, 0, 0.35, -1.75, 0.9], w); mixA(R, [-1.45, -0.18, 0.08, -0.12, 1.35], l); mixA(L, [-1.15, -0.55, 0.1, -0.7, 0], Math.max(w, l) * 0.9); tw += -w * 0.6 + l * 0.6; bend += l * 0.2; hop += 0; legK = l * 0.35; break; }
      case "throw": { const w = B2(0, 0.42, 0.5, 0.62), l = B2(0.5, 0.64, 0.7, 1); mixA(R, [-1.7, 0.5, 0.75, -1.6, 0.9], w); mixA(L, [-1.5, -0.1, 0.15, -0.2, 0], w); mixA(R, [-1.0, -0.5, 0.05, -0.15, 0.4], l); tw += -w * 0.75 + l * 0.6; bend += l * 0.34 - w * 0.12; legK = Math.max(w * 0.25, l * 0.4); break; }
      case "aim": { mixA(R, [-1.7, 0.5, 0.75, -1.6, 0.9], 1); mixA(L, [-1.5, -0.1, 0.15, -0.2, 0], 1); tw -= 0.75; bend -= 0.1; legK = 0.22; break; }
      case "punch": { const l = B2(0.1, 0.35, 0.42, 0.9); mixA(R, [-1.45, -0.15, 0.05, -0.1, 0], l); mixA(L, [-0.8, -0.3, 0.2, -1.8, 0], l); tw += l * 0.5; break; }
      case "gather": { const l = B2(0, 0.25, 0.8, 1), r = Math.sin(at * 26) * 0.14; mixA(R, [-1.05 + r, -0.2, 0.1, -0.42, 0], l); mixA(L, [-1.05 - r, -0.2, 0.1, -0.42, 0], l); bend += l * 0.72; crouch += l * 0.42; break; }
      case "pick": { const l = B2(0, 0.25, 0.8, 1), r = Math.sin(at * 22) * 0.2; mixA(R, [-1.6 + r, -0.1, 0.1, -0.5, 0], l); mixA(L, [-1.25 - r, -0.2, 0.1, -0.9, 0], l); break; }
      case "eat": { const l = B2(0, 0.2, 0.85, 1), r = Math.max(0, Math.sin(at * 17)); mixA(R, [-0.95 - r * 0.25, -0.75, 0.1, -1.7 - r * 0.45, 0.2], l); nod += r * 0.1 * l; break; }
      case "drink": { const l = B2(0, 0.25, 0.8, 1); mixA(R, [-1.2, -0.55, 0.05, -1.6, 0], l); mixA(L, [-1.2, -0.55, 0.05, -1.6, 0], l); bend += l * 0.62; crouch += l * 0.45; nod += l * 0.1; break; }
      case "work": { const r = Math.sin(at * 34); mixA(R, [-0.85 + r * 0.18, -0.45, 0.1, -1.15 - r * 0.2, 0.2], 1); mixA(L, [-0.8, -0.5, 0.1, -1.2, 0], 1); bend += 0.24; nod += 0.22; break; }
      case "build": { const r = Math.max(0, Math.sin(at * 30)); mixA(R, [-1.35 - r * 0.7, -0.2, 0.1, -1.0 - r * 0.3, 0.2], 1); mixA(L, [-1.15, -0.2, 0.1, -0.7, 0], 1); bend += 0.12; break; }
      case "talk": { const r = Math.sin(t * 3.1), q = Math.sin(t * 2.3 + 1); mixA(R, [-0.75 + r * 0.2, -0.25 + q * 0.2, 0.18, -1.25 + r * 0.3, 0.2], 0.75); mixA(L, [-0.45 - q * 0.25, -0.1, 0.15, -0.95 + q * 0.3, 0], 0.55); nod += Math.sin(t * 4.2) * 0.05; tw += q * 0.06; break; }
      case "wave": { const l = B2(0, 0.2, 0.8, 1); mixA(R, [-2.7, 0, 0.35, -0.55 + Math.sin(t * 11) * 0.35, 0], l); break; }
      case "cheer": { const l = B2(0, 0.15, 0.85, 1); mixA(R, [-2.85, 0, 0.3, -0.35, 0], l); mixA(L, [-2.85, 0, 0.3, -0.35, 0], l); hop += Math.abs(Math.sin(at * 14)) * 0.12 * l; nod -= 0.15 * l; break; }
      case "dance": { const r = Math.sin(t * 5.6); mixA(R, [-2.2 + r * 0.5, 0, 0.4, -1.0, 0], 1); mixA(L, [-2.2 - r * 0.5, 0, 0.4, -1.0, 0], 1); hop += Math.abs(r) * 0.09; side += r * 0.12; tw += Math.sin(t * 2.8) * 0.3; break; }
      case "hug": { const l = B2(0, 0.25, 0.8, 1); mixA(R, [-1.25, -0.75, 0.2, -0.85, 0], l); mixA(L, [-1.25, -0.75, 0.2, -0.85, 0], l); bend += l * 0.08; break; }
      case "cower": { mixA(R, [-2.1, -0.4, 0.2, -2.1, 0], 1); mixA(L, [-2.1, -0.4, 0.2, -2.1, 0], 1); bend += 0.5; crouch += 0.42; nod += 0.3; break; }
      case "hurt": { const l = B2(0, 0.12, 0.2, 1); bend -= l * 0.25; tw += l * 0.4; crouch += l * 0.1; mixA(L, [-0.9, -0.6, 0.2, -1.5, 0], l); break; }
      case "fish": { mixA(R, [-1.1 + Math.sin(t * 1.1) * 0.05, -0.1, 0.08, -0.5, 0.6], 1); mixA(L, [-0.95, -0.4, 0.05, -0.85, 0], 1); break; }
      case "pull": { const l = B2(0, 0.3, 0.6, 1); mixA(R, [-2.1, 0, 0.1, -0.8, 0.3], l); mixA(L, [-1.8, -0.2, 0.1, -0.9, 0], l); bend -= l * 0.25; break; }
      case "heal": { const r = Math.sin(at * 20) * 0.1; mixA(R, [-1.0 + r, -0.35, 0.1, -0.7, 0], 1); mixA(L, [-0.95 - r, -0.35, 0.1, -0.75, 0], 1); bend += 0.45; crouch += 0.4; break; }
      case "dodge": { const l = B2(0, 0.2, 0.55, 1); crouch += l * 0.5; bend += l * 0.55; legK = l * 0.5; mixA(R, [-0.8, 0, 0.5, -1.4, 0], l); mixA(L, [-0.8, 0, 0.5, -1.4, 0], l); break; }
      case "jump": { hop = 0; const l = B2(0, 0.2, 0.7, 1); mixA(R, [-1.0, 0, 0.6, -0.9, 0], l); mixA(L, [-1.0, 0, 0.6, -0.9, 0], l); legK = l * 0.5; break; }
    }
    if (s.swim > 0.01) { const c = t * 3.4; mixA(R, [-1.6 + Math.sin(c) * 0.5, Math.cos(c) * 0.7 - 0.2, 0.3, -0.7, 0], s.swim); mixA(L, [-1.6 + Math.sin(c) * 0.5, Math.cos(c) * 0.7 - 0.2, 0.3, -0.7, 0], s.swim); rootP += s.swim * 0.75 * (0.35 + mv * 0.65); }
    if (s.sit > 0.01) { mixA(R, [-0.72, -0.25, 0.12, -0.55, 0], s.sit * (act ? 0.1 : 0.9)); mixA(L, [-0.72, -0.25, 0.12, -0.55, 0], s.sit * (act ? 0.1 : 0.9)); bend += s.sit * 0.2; } if (s.sleep > 0.01) { mixA(R, [-0.9, -0.6, 0.0, -1.7, 0], s.sleep); mixA(L, [-0.7, -0.4, 0.0, -1.5, 0], s.sleep); }
    if (s.dead > 0.01) { mixA(R, [-0.7, 0.4, 0.75, -0.4, 0], s.dead); mixA(L, [-1.9, 0.2, 0.6, -0.7, 0], s.dead); }
    for (const [n, T] of [["L", L], ["R", R]]) { const A = this.A[n], kk = act === "swing" || act === "thrust" || act === "throw" || act === "punch" || act === "chop" ? 26 : 12; for (let i = 0; i < 5; i++) A[i] = damp(A[i], T[i], kk, dt); const g = n === "L" ? 1 : -1; b["ua" + n].rotation.set(A[0], A[1] * g, (A[2] - this.sp.armOut) * g, "YXZ"); b["fa" + n].rotation.set(A[3], 0, 0); b["ha" + n].rotation.set(A[4], 0, 0); const h = this.grip[n], hw = (n === "R" ? a.held : a.torch) ? 1 : s.carry > 0.4 ? 0.5 : 0.12 + run * 0.25 + (act === "gather" || act === "work" ? 0.35 : 0) - (act === "wave" ? 0.12 : 0); this.grip[n] = damp(h, hw, 10, dt); if (b["fg" + n]) { b["fg" + n].rotation.set(0, 0, -g * h * 1.35); b["f2" + n].rotation.set(0, 0, -g * h * 1.5); b["tb" + n].rotation.set(-h * 0.35, 0, -g * h * 0.35); } }
    this.lean = damp(this.lean, clamp(run * 0.16 + (a.accel || 0) * 0.02 + mv * 0.03, -0.2, 0.3) + age * 0.18, 7, dt); const bob = -Math.cos(ph * TAU * 2) * lerp(0.013, 0.04, run) * mv;
    // the pelvis: standing, crouched, seated, lying on one side
    const sitH = 0.13 * H / 1.72, stand = rest.hips.y; let y = stand - crouch * leg + bob + hop - s.swim * 0; y = lerp(y, sitH, s.sit); y = lerp(y, 0.13 * H / 1.72, clamp(s.sleep + s.dead)); const Rt = b.hips; Rt.position.set(Math.sin(ph * TAU) * 0.018 * mv, y, -crouch * 0.1 - bend * 0.08);
    const lie = s.sleep, dd = s.dead; Rt.rotation.set(lerp(lerp(bend * 0.45 + this.lean * 0.6 + rootP, -0.12, s.sit), dd > 0.01 ? 1.5 : 0, clamp(lie * 0 + dd)), 0, 0, "YXZ"); if (lie > 0.01) { Rt.rotation.set(lerp(Rt.rotation.x, -1.5, lie), 0, 0, "YXZ"); Rt.rotateY(lie * 1.25); }
    Rt.rotateY(tw * 0.3 + Math.sin(ph * TAU) * 0.09 * mv); Rt.rotateZ(side + Math.sin(ph * TAU) * 0.035 * mv);
    b.spine.rotation.set(bend * 0.42 + this.lean * 0.3 + age * 0.12, tw * 0.4 - Math.sin(ph * TAU) * 0.08 * mv, -side * 0.5); b.chest.rotation.set(bend * 0.2 + br * 0.012 + age * 0.15 + s.sneak * 0.1, tw * 0.45 - Math.sin(ph * TAU) * 0.11 * mv, 0); const bs = 1 + br * 0.008; b.chest.scale.set(bs, 1, bs);
    const ly = a.look ? clamp(wrap(a.look.yaw), -1.2, 1.2) : Math.sin(t * 0.4) * 0.3 * idle * Math.sin(t * 0.13), lp = a.look ? clamp(a.look.pitch || 0, -0.5, 0.5) : 0; this.ly = damp(this.ly, ly, 6, dt); this.lp = damp(this.lp, lp, 6, dt); const up = bend * 0.6 + this.lean * 0.6 + rootP * 0.9 + age * 0.3; b.neck.rotation.set(-up * 0.4 + this.lp * 0.3 + nod * 0.5, this.ly * 0.4 - tw * 0.4, 0); b.head.rotation.set(-up * 0.4 + this.lp * 0.7 + nod + (s.sleep ? 0.15 * s.sleep : 0), this.ly * 0.6 - tw * 0.35, Math.sin(t * 0.7) * 0.03 * idle);
    this.blink -= dt; if (this.blink < 0) this.blink = 1.5 + Math.random() * 4; this.eye = Math.max(s.sleep > 0.5 || s.dead > 0.5 ? 1 : 0, this.blink < 0.14 ? 1 : 0);
    // legs
    const inv = (this._inv ||= new THREE.Quaternion()).copy(Rt.quaternion).invert(); this.step = null;
    for (const l of this.legs) {
      const p = (ph + l.off) % 1, st = p < duty, q = st ? p / duty : (p - duty) / (1 - duty), len = S * duty * mv * (v > 0.06 ? 1 : 0); let gz = st ? lerp(0.52, -0.48, q) * len : lerp(-0.48, 0.52, q * q * (3 - 2 * q)) * len, gy = st ? 0 : (Math.sin(Math.PI * q) * lerp(0.06, 0.2, run) + run * 0.12 * Math.sin(Math.PI * Math.min(1, q * 1.7))) * mv, gx = l.x * (1 - 0.25 * mv + crouch * 0.7); if (a.back) gz = -gz; let meta = l.A[2] + (st ? -Math.pow(Math.max(0, q - 0.5) / 0.5, 2) * 0.75 + (1 - smooth(0, 0.16, q)) * 0.22 : lerp(-0.7, 0.25, q)) * mv; if (this._st?.[l.sfx] === false && st && mv > 0.3) this.step = l; (this._st ||= {})[l.sfx] = st;
      gz += l.side > 0 ? legK * leg * 0.55 : -legK * leg * 0.5; if (a.ground && down < 0.3) { l.gy = damp(l.gy, clamp(a.ground(gx, gz), -0.45, 0.45), 16, dt); gy += l.gy; } if (act === "jump" || a.air) { gy += 0.22; gz += l.side > 0 ? 0.18 : -0.2; meta -= 0.4; }
      if (s.swim > 0.02) { const c = Math.sin(t * 5.2 + l.off * TAU); gz = lerp(gz, -0.35 + c * 0.16, s.swim); gy = lerp(gy, 0.16 - Math.abs(c) * 0.05, s.swim); meta = lerp(meta, 0.3, s.swim); }
      const hipB = V.set(l.hip[0], l.hip[1] - rest.hips.y, l.hip[2] - rest.hips.z).applyQuaternion(Rt.quaternion).add(Rt.position); let ty = gy + l.toeY, tz = gz + l.z;
      if (s.sit > 0.02) { ty = lerp(ty, 0.06, s.sit); tz = lerp(tz, leg * 0.52 + (l.side > 0 ? 0.03 : -0.04), s.sit); gx = lerp(gx, l.x * 1.5, s.sit); } const T3 = (this._t ||= new THREE.Vector3()).set(gx - hipB.x, ty - hipB.y, tz - hipB.z).applyQuaternion(inv); const L3 = clamp(lie + dd); if (L3 > 0.01) { T3.x = lerp(T3.x, dd > 0.5 ? l.side * 0.1 : 0, L3); T3.y = lerp(T3.y, -leg * (lie > 0.5 ? 0.62 : 0.93), L3); T3.z = lerp(T3.z, lie > 0.5 ? leg * 0.42 : l.side * 0.08, L3); meta = lerp(meta, 0.6, L3); }
      solve(l.B, l, T3.x, T3.y, T3.z, meta, 1, st ? 0 : 0);
    }
    if (b.hair) { b.hair.rotation.x = -this.lean * 0.5 - run * 0.25 + Math.sin(ph * TAU * 2) * 0.08 * mv + Math.sin(t * 1.7) * 0.02; b.hair.rotation.z = Math.sin(t * 1.3) * 0.03; }
  }
}
/** Helper for the viewer: settle into a pose. */
export function poseFor(m, p) { const A = m.human ? new HumanAnim(m.spec, m.rig) : new DinoAnim(m.spec, m.rig, m.spec.id); A.ph = p.ph ?? 0.1; for (let i = 0; i < 40; i++) A.update(i < 39 ? 0.1 : 0.0001, { ...p, speed: i < 39 ? 0 : 0, ...(p.speed ? { speed: p.speed } : {}) }); A.ph = p.ph ?? 0.1; A.update(0.0001, p); }
