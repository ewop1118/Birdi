// Getting a body into a dumpster. Everything is worked out from the rim:
// u is metres out from it, v is metres along it, y is height off the road.
const heaving = (() => {
  const RIM = 1.24, LENGTH = 4.75;
  // The body: time, u, hip height, spine, thighs, knees, head, arms.
  const limp = [
    [0.7, 1.24, 0.3, -1.02, -1.32, -0.3, 0.42, 0.55],
    [1.2, 1.22, 0.21, -1.3, -1.46, -0.16, 0.2, 0.3],
    [1.5, 1.2, 0.21, -1.3, -1.46, -0.16, 0.16, 0.3],
    [2.0, 0.84, 0.56, -1.06, -0.98, -0.66, -0.2, 1.1],
    [2.25, 0.87, 0.45, -1.14, -1.1, -0.56, -0.3, 1.0],
    [2.85, 0.44, 0.88, -0.74, -0.1, -0.3, -0.36, 1.05],
    [3.25, 0.41, 0.85, -0.84, -0.12, -0.36, -0.46, 1.2],
    [3.72, 0.13, 1.42, -1.9, -1.46, -0.3, -0.3, 2.1],
    [3.9, -0.1, 1.38, -2.45, -2.0, -0.75, -0.2, 2.5],
    [4.1, -0.5, 0.4, -2.0, -2.0, -1.4, 0, 2.2],
  ];
  // You: time, u, v, how far up out of a deep bend, how hard the arms hold.
  const mine = [
    [0.7, 0.62, 0.52, 1.7, 1],
    [1.2, 0.6, 0.52, 1.75, 1],
    [1.5, 0.82, 0.5, 0, 1],
    [2.0, 0.8, 0.48, 0.8, 1],
    [2.25, 0.82, 0.48, 0.5, 1],
    [2.85, 0.76, 0.44, 1.5, 1],
    [3.25, 0.78, 0.42, 1.35, 1],
    [3.72, 0.7, 0.24, 1.85, 1],
    [3.95, 0.56, 0.18, 1.6, 0.9],
    [4.22, 0.5, 0.14, 1.95, 0.9],
    [4.42, 0.5, 0.14, 1.1, 1],
    [LENGTH, 0.6, 0.12, 2.1, 0],
  ];
  const now = [], hands = [new T.Vector3(), new T.Vector3()];
  // Read a table at time t, starting from wherever things were left.
  function at(table, t, from) {
    let a = from, start = 0;
    for (const row of table) {
      if (t < row[0]) {
        const k = smooth((t - start) / (row[0] - start));
        for (let i = 1; i < row.length; i++) now[i] = a[i] + (row[i] - a[i]) * k;
        return now;
      }
      a = row;
      start = row[0];
    }
    for (let i = 1; i < a.length; i++) now[i] = a[i];
    return now;
  }
  function begin(k, a) {
    const c = k.c;
    // Work from whichever face you came to that has room to stand and lift.
    const bush = (f) => {
      const r = Math.abs(sin(f)) > 0.5 ? c.w : c.d, q = plus(c, f, r + 1);
      return hedges.some((o) => Math.abs(o.x - q.x) < 1 && Math.abs(o.z - q.z) < 1.3) ? 2 : 0;
    };
    const cost = (f) => Math.abs(delta(angle(c, p), f)) + bush(f);
    const faces = [0, 1, 2, 3].map((i) => (i * PI) / 2).sort((e, f) => cost(e) - cost(f));
    let best = null;
    for (const f of faces) {
      const edge = Math.abs(sin(f)) > 0.5 ? c.w : c.d, long = Math.abs(sin(f)) > 0.5 ? c.d : c.w;
      const place = (u, v) => ({ x: c.x + sin(f) * (edge + u) + cos(f) * v, z: c.z - cos(f) * (edge + u) + sin(f) * v });
      const off = (p.x - c.x) * cos(f) + (p.z - c.z) * sin(f), v0 = clamp(off, 0.35 - long, long - 0.35);
      for (const s of off >= v0 ? [1, -1] : [-1, 1]) {
        const q = place(0.8, v0 + s * 0.5);
        if (blocked(q.x, q.z, 0.3) || !clear(p, q, 0.2)) continue;
        best = { f, edge, place, v0, s };
        break;
      }
      if (best) break;
    }
    // Too tight to step round: lift from exactly where you are.
    if (!best) {
      const f = faces[0], edge = Math.abs(sin(f)) > 0.5 ? c.w : c.d;
      best = { f, edge, v0: 0, s: 0, place: (u, v) => ({ x: c.x + sin(f) * (edge + u) + cos(f) * v, z: c.z - cos(f) * (edge + u) + sin(f) * v }) };
    }
    const local = (o) => {
      const x = o.x - c.x, z = o.z - c.z;
      return [x * sin(best.f) - z * cos(best.f) - best.edge, x * cos(best.f) + z * sin(best.f)];
    };
    const [bu, bv] = local(a), [pu, pv] = local(p);
    k.work = { ...best, bv, pv, stay: !best.s, dir: a.dir, turn: p.dir, body: [0, bu, 0.34, -0.81, -1.29, -0.38, 0.64, 0.68], me: [0, pu, pv, 1, 1], cue: 0 };
    k.pose = {};
    k.hands = hands;
  }
  // Sounds and knocks, each at its own moment.
  const cues = [
    [0.62, (c) => hideSound(c, true)],
    [1.42, () => sound.scrape()],
    [1.62, () => strain(0.36)],
    [2.05, () => sound.scrape()],
    [2.36, () => strain(0.5)],
    [2.84, (c, k) => { knock(c, 0.35); k.bump = 0.25; sound.tone(150, 82, 0.16, 0.12, 0, "square"); }],
    [3.34, () => strain(0.4)],
    [4.08, (c, k) => {
      knock(c, 1);
      k.bump = 1;
      sound.tone(74, 27, 0.55, 0.46);
      sound.tone(188, 90, 0.34, 0.1, 0.015, "square");
      if (sound.ctx) sound.puff(240, 0.4, 0.42, sound.ctx.currentTime, 0.8);
    }],
    [4.41, (c, k) => { knock(c, 0.55); k.bump = 0.5; hideSound(c, false); }],
  ];
  function strain(len) {
    if (!sound.ctx) return;
    sound.puff(620, len, 0.07, sound.ctx.currentTime, 2.4);
    sound.tone(118, 92, len, 0.05, 0, "triangle");
  }
  function knock(c, n) {
    c.shake = Math.max(c.shake || 0, n);
  }
  function step(dt) {
    const k = carry, a = dragging, c = k.c, t = k.t;
    if (!k.work) begin(k, a);
    const w = k.work, settle = smooth(t / 0.7);
    while (w.cue < cues.length && t >= cues[w.cue][0]) cues[w.cue++][1](c, k);
    k.bump = Math.max(0, (k.bump || 0) - dt * 3.6);

    // The lid goes up in one heave and bounces off the wall behind it.
    c.open = t < 4.2 ? smooth((t - 0.6) / 0.5) + 0.05 * sin(clamp((t - 1.1) / 0.3) * PI) : Math.max(0, 1 - ((t - 4.2) / 0.21) ** 2);

    // Arms shake hardest while the weight is off the ground and nowhere yet.
    const effort = Math.max(0, sin(PI * clamp((t - 1.55) / 1.35)), 0.8 * sin(PI * clamp((t - 3.25) / 0.6)));
    const quiver = effort * sin(t * 31);

    if (!a.hidden) {
      const [, u, y, spine, leg, knee, head, arm] = at(limp, t, w.body);
      const centre = t > 3.72 ? 1 + (w.edge / 0.55 - 1) * smooth((t - 3.72) / 0.38) : 1;
      Object.assign(a, w.place(u * (u < 0 ? centre : 1), w.bv + (w.v0 - w.bv) * settle));
      a.dir = w.dir + delta(w.f + PI, w.dir) * smooth(t / 0.95);
      Object.assign(k.pose, { y: y + 0.012 * quiver, spine: spine + 0.02 * quiver, leg, knee, head, arm, roll: 0.03 * quiver });
      reachFor(w, k.pose, t, c);
    }
    if (t > 4.1 && !a.hidden) {
      a.hidden = true;
      c.held++;
      c.used = c.held >= c.room;
      a.model.root.visible = false;
    }
    if (a.hidden) reachFor(w, k.pose, t, c);

    const [, mu, mv, up, hold] = at(mine, t, w.me);
    if (!w.stay) {
      const was = p.x, wz = p.z;
      Object.assign(p, w.place(Math.max(0.42, mu), w.pv + (w.v0 + w.s * mv - w.pv) * settle));
      p.speed = Math.min(1.5, hypot(p.x - was, p.z - wz) / Math.max(dt, 0.001));
    }
    // Look at the work: the body, then the lid.
    const eye = w.place(-0.1, w.v0);
    const toBody = t < 0.55 || a.hidden ? angle(p, eye) : angle(p, { x: a.x * 0.6 + eye.x * 0.4, z: a.z * 0.6 + eye.z * 0.4 });
    p.dir += delta(toBody, p.dir) * Math.min(1, dt * 9);
    k.up = up + 0.05 * quiver;
    k.reach = hold;
    k.fold = k.height = 0;
    if (t > LENGTH) {
      c.open = 0;
      notify(c.done);
      dragging = carry = null;
    }
  }
  // Where each palm goes. One under the chest and one at the hip to lift, both
  // under the thighs to tip, and the near hand on the lid at either end.
  const grips = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  function reachFor(w, o, t, c) {
    const s = w.s || 1, near = s > 0 ? 0 : 1, far = 1 - near;
    const u = now[1], side = 0.2 * s, spine = o.spine, leg = o.leg;
    const point = (v, uu, y, vv) => { const q = w.place(uu, vv); return v.set(q.x, y, q.z); };
    const hip = o.hip ??= {};
    if (!dragging.hidden) { hip.u = u; hip.y = o.y; }
    const [chest, seat, thigh] = grips;
    point(chest, hip.u + sin(spine) * 0.4, hip.y + cos(spine) * 0.4 - 0.06, w.v0 + side);
    point(seat, hip.u + sin(spine) * 0.06, hip.y - 0.05, w.v0 + side);
    point(thigh, hip.u - sin(leg) * 0.3, hip.y - cos(leg) * 0.3 - 0.05, w.v0 + side * 0.4);
    const tip = smooth((t - 3.2) / 0.3);
    hands[near].copy(chest).lerp(seat, tip);
    hands[far].copy(seat).lerp(thigh, tip);
    // The lid's near lip, for as long as an arm can follow it.
    const lid = Math.max(smooth((t - 0.35) / 0.25) * (1 - smooth((t - 0.98) / 0.22)), smooth((t - 4.05) / 0.14));
    if (lid) {
      const open = 1.9 * Math.min(0.62, c.open), front = Math.abs(sin(w.f)) > 0.5;
      point(chest, front ? 1.08 * cos(open) - 1.1 : -0.08, RIM + 0.08 + (front ? 1.05 : 0.5) * sin(open), w.v0 + side * 0.5);
      hands[near].lerp(chest, lid);
      if (dragging.hidden) hands[far].lerp(chest, lid * 0.85);
    }
  }
  return { step, LENGTH };
})();
