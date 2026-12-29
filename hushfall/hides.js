// The moving parts of each hiding place, drawn with the same shapes as people.
for (const c of hides) {
  const g = (c.model = new T.Group());
  g.position.set(c.x, 0, c.z);
  c.parts = [];
  const arm = (x, y, z) => {
    const h = new T.Group();
    h.position.set(x, y, z);
    g.add(h);
    c.parts.push(h);
    return h;
  };
  if (c.kind === "crate") {
    const h = arm(0, 1.68, 0);
    prop(h, "block", 0, 0.02, 0.93, 1.9, 0.12, 1.9, 0x70503a);
    for (const x of [-0.6, 0, 0.6]) prop(h, "block", x, 0.09, 0.93, 0.1, 0.03, 1.86, 0x573b2c);
  } else if (c.kind === "dumpster") {
    const s = (c.side = c.x % 1 > 0.5 || c.x < 0 ? 1 : -1),
      h = arm(-s * 0.53, 1.27, 0);
    for (const z of [-0.47, 0.47]) {
      prop(h, "block", s * 0.53, 0.02, z, 1.08, 0.06, 0.9, 0x20272b);
      prop(h, "block", s * 0.98, 0.06, z, 0.1, 0.05, 0.4, 0x4c575b);
    }
  } else if (c.kind === "trunk") {
    const h = arm(0, 1.0, -0.36);
    prop(h, "block", 0, 0.02, 0.38, 1.82, 0.07, 0.8, dim(c.paint, 1.2));
    prop(h, "block", 0, -0.05, 0.79, 1.7, 0.2, 0.05, c.paint);
    prop(h, "block", 0, -0.02, 0.82, 0.34, 0.09, 0.02, 0xd8d2bb);
  } else if (c.kind === "sewer") {
    prop(g, "limb", 0, 0.066, 0, 0.86, 0.012, 0.86, 0x030507);
    const h = arm(0, 0.085, 0);
    prop(h, "limb", 0, 0, 0, 0.84, 0.035, 0.84, 0x4d565a);
    for (const x of [-0.22, 0, 0.22]) prop(h, "block", x, 0.02, 0, 0.05, 0.02, 0.6, 0x252c30);
  } else if (c.kind === "cellar") {
    for (const s of [-1, 1]) {
      const h = arm(s * 0.55, 0.43, 0);
      prop(h, "block", -s * 0.27, 0, 0, 0.54, 0.05, 1.56, 0x5e3a2e);
      for (const z of [-0.5, 0.5]) prop(h, "block", -s * 0.27, 0.035, z, 0.5, 0.02, 0.09, 0x23211f);
      prop(h, "ball", -s * 0.47, 0.06, 0, 0.09, 0.06, 0.09, 0xb08a4a);
    }
  } else if (c.kind === "skip") {
    const h = arm(0, 1.2, -1.56);
    for (let i = 0; i < 6; i++) prop(h, "block", 0, 0.03 + 0.07 * sin(i * 1.3), 0.26 + i * 0.52, 1.72, 0.07, 0.56, i % 2 ? 0x2f5a78 : 0x37678a);
    for (const s of [-1, 1]) prop(h, "block", s * 0.86, -0.1, 1.56, 0.04, 0.26, 3.1, 0x2a5069);
  } else {
    const bags = arm(0, 0, 0);
    [[0, 0.28, 0, 0.8], [-0.26, 0.24, 0.42, 0.62], [0.24, 0.24, 0.46, 0.6], [0.2, 0.24, -0.44, 0.64], [-0.24, 0.26, -0.4, 0.58], [0.02, 0.62, 0.1, 0.52]].forEach(([x, y, z, s], i) => {
      prop(bags, "ball", x, y, z, s, s * 0.84, s * 0.96, i % 3 ? 0x1e272c : 0x2b2f3a);
      prop(bags, "limb", x, y + s * 0.42, z, 0.08, 0.12, 0.08, 0x37424a);
    });
    prop(bags, "block", -0.36, 0.2, 0.02, 0.34, 0.36, 0.4, 0x7a5c40).rotation.y = 0.4;
  }
  scene.add(g);
  extraGroups.push(g);
}
function swingLids() {
  const on = city.visible && (!indoors() || mode !== "story");
  for (const c of hides) {
    c.model.visible = on && Math.abs(c.x - cam.position.x) < 27 && Math.abs(c.z - cam.position.z) < 27;
    if (!c.model.visible) continue;
    const o = c.open,
      [h, h2] = c.parts;
    if (c.kind === "crate") {
      h.position.set(-sin(c.axis) * 0.93, 1.68, cos(c.axis) * 0.93);
      h.rotation.set(-1.86 * o, PI - c.axis, 0, "YXZ");
    } else if (c.kind === "dumpster") {
      h.rotation.z = c.side * 1.9 * o;
      if (c.shake !== undefined) {
        c.shake = Math.max(0, c.shake - (elapsed - (c.shook ?? elapsed)) * 2.6);
        c.shook = c.shake ? elapsed : undefined;
        const n = c.shake * c.shake;
        // The bin is baked into the street, so the street shader moves it.
        const push = 0.03 * n * sin(elapsed * 61), hop = 0.016 * n * Math.abs(sin(elapsed * 43));
        c.model.position.set(c.x + push, hop, c.z);
        street.uniforms.rattle.value.set(c.x, c.z, push, hop);
        if (!n) c.shake = undefined;
      }
    }
    else if (c.kind === "trunk") h.rotation.x = -1.25 * o;
    else if (c.kind === "sewer") {
      h.position.set(sin(c.axis + PI / 2) * 0.92 * o, 0.085 + 0.05 * sin(o * PI), -cos(c.axis + PI / 2) * 0.92 * o);
    } else if (c.kind === "cellar") {
      h.rotation.z = 1.9 * o;
      h2.rotation.z = -1.9 * o;
    } else if (c.kind === "skip") {
      h.rotation.x = -0.5 * o;
      h.scale.z = 1 - 0.62 * o;
    } else {
      // The heap grows once someone is under it.
      const k = 1 + 0.16 * c.held;
      h.scale.set(k + 0.2 * o, k - 0.3 * o, k + 0.2 * o);
    }
  }
}
function hideSound(c, opening) {
  if (!sound.ctx) return;
  const t = sound.ctx.currentTime;
  if (c.kind === "sewer") {
    if (opening) sound.puff(1500, 0.5, 0.3, t, 5);
    else {
      sound.puff(520, 0.5, 0.35, t + 0.25, 0.8);
      sound.tone(300, 90, 0.3, 0.12, 0.25);
    }
  } else if (c.kind === "dumpster" || c.kind === "trunk" || c.kind === "skip") {
    sound.tone(opening ? 240 : 130, opening ? 330 : 58, opening ? 0.3 : 0.2, opening ? 0.05 : 0.3, 0, opening ? "sawtooth" : "square");
    if (!opening) sound.puff(700, 0.16, 0.34);
  } else if (c.kind === "heap") sound.puff(2600, 0.3, 0.2);
  else {
    sound.tone(opening ? 150 : 110, opening ? 95 : 50, 0.34, opening ? 0.06 : 0.26, 0, opening ? "sawtooth" : "sine");
    if (!opening) sound.puff(380, 0.12, 0.34);
  }
}

// Keep the collision point at the sill of a parked car, so every exit and
// pounce starts on reachable pavement. Only the prone rig slides under it.
const streetDoors = [...cityDoors,...Object.values(storefronts)].map(o=>o.door).concat(exits);
const cars = hides.filter(o=>o.kind==="trunk");
function findCover() {
  if (p.low<.78 || !predator.free() || predator.high || cathedral.active) return null;
  for (const c of cars)
    if (Math.abs(p.x-c.x)<1.57 && Math.abs(p.z-c.z+1.6)<.96) return c;
  if (hedges.some(o=>Math.abs(p.x-o.x)<.65 && Math.abs(p.z-o.z)<1)) return "Bush";
  if (streetDoors.some(o=>dist(o,p)<.94)) return "Door";
  if (p.lit<lightField.exposed && walls.some(o=>o.h>2 &&
      Math.abs(Math.abs(p.x-o.x)-o.w)<1.1 && Math.abs(Math.abs(p.z-o.z)-o.d)<1.1))
    return "Corner";
  return null;
}
function inCoverFrom(a,d) {
  return p.cover && d>1.45 && !(a.sawUntil>elapsed);
}
