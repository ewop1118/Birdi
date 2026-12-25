/* Gladiator · combat/body.js: weight. Feet that take time to start and stop, a balance that blows and your own swings can
   upset, blades that travel before they arrive, shields that shove, and seven different ways of using all of it. No drawing. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp, B = (GL.Body = {});

  /* ac, br: how fast the feet gather and lose speed (px/s²). back, side, guard: share of full speed that way. mass: who moves whom.
     circ: how much an opponent of this school circles. gap: how far outside the blow they like to wait. burst: strike, then get out */
  B.WAY = {
    murmillo: { ac: 820, br: 1150, back: 0.72, side: 0.66, guard: 0.6, mass: 1.3, circ: 0.25, gap: 0, burst: 0, knack: "Answers off the shield", tip: "Block a blow and your next strike comes out faster. Walk into them behind the scutum and they give ground." },
    thraex: { ac: 1700, br: 1700, back: 0.84, side: 0.95, guard: 0.5, mass: 0.95, circ: 0.9, gap: 6, burst: 0.25, knack: "Cuts from the side", tip: "Step to the side, then cut: the hooked blade goes round the shield." },
    retiarius: { ac: 1900, br: 1400, back: 0.98, side: 0.9, guard: 0.5, mass: 0.85, circ: 0.7, gap: 20, burst: 0.8, knack: "Strikes and is gone", tip: "Pull back while the trident is still coming home. Your feet are free before your hands are." },
    secutor: { ac: 1050, br: 900, back: 0.66, side: 0.68, guard: 0.58, mass: 1.2, circ: 0.1, gap: -4, burst: 0, knack: "Never stops coming", tip: "Keep walking them down: you speed up, and small blows no longer slow you." },
    hoplomachus: { ac: 1250, br: 1600, back: 0.92, side: 0.7, guard: 0.62, mass: 1, circ: 0.35, gap: 12, burst: 0.3, knack: "The set spear", tip: "Thrust as they walk in. Their own weight drives them onto the point." },
    dimachaerus: { ac: 2100, br: 2100, back: 0.82, side: 0.98, guard: 0.55, mass: 0.88, circ: 0.8, gap: 10, burst: 0.4, knack: "Finds a rhythm", tip: "Every blow that lands makes the next one faster. A miss, or a wound, breaks the rhythm." },
    crupellarius: { ac: 430, br: 560, back: 0.6, side: 0.58, guard: 0.55, mass: 1.45, circ: 0.05, gap: 0, burst: 0, knack: "The ground shakes", tip: "Slow to start and hard to stop. A heavy blow that misses still shakes everyone standing close." },
    fist: { ac: 1700, br: 1700, back: 0.88, side: 0.92, guard: 0.55, mass: 1, circ: 0.55, gap: 8, burst: 0.3 },
    beast: { ac: 1100, br: 1000, back: 0.76, side: 0.72, guard: 0.5, mass: 1.5, circ: 0, gap: 0, burst: 0 },
  };
  /* m: how much of the body goes with the weapon. a, b: the part of the reach where it does its best work, and what that is worth */
  B.FEEL = {
    sword: { m: 0.3, a: 0.2, b: 1.2, k: 1.03 }, long: { m: 0.5, a: 0.62, b: 1.2, k: 1.1 }, sica: { m: 0.28, a: 0.3, b: 0.95, k: 1.05 }, pole: { m: 0.42, a: 0.64, b: 1.3, k: 1.1 },
    dagger: { m: 0.2, a: 0, b: 0.92, k: 1.08 }, maul: { m: 0.85, a: 0.55, b: 1.2, k: 1.12 }, beast: { m: 0.5, a: 0, b: 2, k: 1 }, fist: { m: 0.36, a: 0.45, b: 1.15, k: 1.06 },
  };
  B.way = (c) => B.WAY[c.beast ? "beast" : c.st.mv === "fist" ? "fist" : c.st.cls] || B.WAY.beast;
  B.feel = (c) => B.FEEL[c.st.mv] || B.FEEL.sword;
  B.init = (c) => { const w = B.way(c); c.ux = c.uz = 0; c.tilt = c.tiltV = 0; c.mass = w.mass * (c.beast ? GL.Wild.MASS[c.beast] || 1 : 0.86 + c.st.weight / 90); c.way = w; c.flow = 0; c.flowT = 0; c.ansT = 0; c.angT = 0; c.chase = 0; c.pin = 0; c.pinT = -9; c.bumpT = 0; c.fell = 1; };

  /* a push on the balance, in the direction it came. Heavy people hardly notice */
  B.push = (c, v) => { c.tiltV += (v * 7) / c.mass; };
  /* how far gone the balance is, in the direction of a blow: 0 steady, 1 only just standing */
  B.off = (c, dir) => clamp(c.tilt * dir, 0, 1);

  B.tick = (c, dt) => {
    c.tiltV += (-c.tilt * 58 - c.tiltV * 9.5) * dt; c.tilt = clamp(c.tilt + c.tiltV * dt, -1.2, 1.2);
    c.ansT = Math.max(0, c.ansT - dt); c.angT = Math.max(0, c.angT - dt); c.bumpT = Math.max(0, c.bumpT - dt); if (c.flowT > 0 && (c.flowT -= dt) <= 0) c.flow = 0;
  };
  const near = (v, to, d) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));
  /* c.vx, c.vz hold what the feet want. What they get depends on what they were doing a moment ago */
  B.feet = (c, dt, slick) => {
    const w = c.way, st = c.state, was = c.ux, free = st === "idle" || c.up || (st === "attack" && c.stride);
    if (free) {
      const rate = (to, v) => (Math.abs(to) > Math.abs(v) && to * v >= 0 ? w.ac : to * v < 0 ? w.br + w.ac * 0.6 : w.br) * (1 - 0.6 * slick) * dt;
      c.ux = near(c.ux, c.vx, rate(c.vx, c.ux)); c.uz = near(c.uz, c.vz, rate(c.vz, c.uz)); c.vx = c.ux; c.vz = c.uz;
      /* starting, stopping and turning all lean the body */
      c.tiltV -= ((c.ux - was) / 190) * 1.5;
    } else if (st === "dodge") { c.ux = c.vx * 0.4; c.uz = c.vz * 0.4; }
    else { /* a running body does not stop because the arm has started to move */ const d = w.br * (st === "attack" ? 0.8 : 1.6) * (1 - 0.5 * slick) * dt; c.ux = near(c.ux, 0, d); c.uz = near(c.uz, 0, d); c.vx += c.ux; c.vz += c.uz; }
    const fast = c.ux * c.face > c.st.speed * 0.7 && !c.guard; c.chase = clamp(c.chase + (fast ? dt : -dt * 2.4), 0, 1.4);
    if (Math.abs(c.uz) > 52 && st === "idle") c.angT = 0.55;
  };

  /* how much of the reach the weapon has covered, q of the way through the stroke: points are driven out, edges come round */
  B.sweep = (m, q) => (m.aoe || m.k === "bash" ? 1 : m.k === "thrust" ? 0.56 + 0.44 * Math.min(1, q / 0.5) : 0.74 + 0.26 * Math.min(1, q / 0.35));
  /* the swing takes the body with it. Nothing there to stop it, and it takes more */
  B.swing = (c, m) => { if (m.k !== "net" && m.k !== "sand") B.push(c, c.face * B.feel(c).m * (m.hv || c.sp ? 1.15 : 0.55)); };
  B.whiff = (c, m) => { if (m.k !== "net" && m.k !== "sand") B.push(c, c.face * B.feel(c).m * (m.hv ? 1.5 : 0.6)); };

  /* two bodies want the same ground: the heavier one gets it, and more of it behind a shield */
  B.meet = (g, a, b, dx, lap, ev) => {
    const dir = dx >= 0 ? 1 : -1, W = (c, to) => c.mass * (c.guard ? 1 + c.st.block * 0.9 : 1) * (c.ux * to > 40 ? 1.35 : 1), wa = W(a, dir), wb = W(b, -dir), s = wb / (wa + wb);
    a.x -= dir * lap * s; b.x += dir * lap * (1 - s);
    if (a.team === b.team) return;
    for (const [c, o, d] of [[a, b, dir], [b, a, -dir]]) {
      if (c.beast || c.state !== "idle" || o.state === "floor" || o.safe > 0) continue; const v = c.ux * d; if (v < 60) continue;
      if (c.guard && c.st.block > 0.55) { o.kx += d * v * 0.16 * clamp(c.mass / o.mass, 0.5, 1.8); if (o.ux * d < 0) o.ux *= 0.6; }
      else if (v > 150 && c.mass > o.mass * 1.12 && c.bumpT <= 0) { c.bumpT = 2.4; o.kx += (d * v * 1.7) / o.mass; B.push(o, d * 0.7); c.ux *= 0.4; ev(g, "bump", { a: c, d: o, x: (c.x + o.x) / 2, z: o.z }); }
    }
  };
  /* nobody is kept against the wall: the third blow there throws whoever is giving them back a few steps */
  B.wall = (g, a, d) => {
    if (g.ring || !a || a.beast || (d.x > 96 && d.x < g.W - 96)) return false;
    d.pin = g.t - d.pinT < 3.2 ? d.pin + 1 : 1; d.pinT = g.t; if (d.pin < 3) return false;
    const to = d.x < g.W / 2 ? 1 : -1; d.pin = 0; d.safe = Math.max(d.safe, 0.6); a.kx = to * 520; B.push(a, to * 0.8); d.kx = to * 150; return true;
  };
})(globalThis.GL);
