// The work itself, done by hand in the game's own world.
// A "bench" is a close-up you work at: a counter, a doorstep, a lock.
// The taxi is driven through the real streets.
const benchGroup = new T.Group(),
  cabGroup = new T.Group();
extraGroups.push(benchGroup, cabGroup);
for (const g of extraGroups) {
  g.visible = false;
  scene.add(g);
}
let bench = null;
const TOP = 1.15;
const glassy = (c = 0xbfd8dc, o = 0.3) =>
  new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide });
function prop(parent, kind, x, y, z, w, h, d, c) {
  const m = new T.Mesh(shapes[kind], new T.MeshBasicMaterial({ color: c }));
  m.userData.part = kind;
  m.visible = false;
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  parent.add(m);
  return m;
}
function sign(parent, lines, x, y, z, w, h, paper = "#e9dfc6", ink = "#2b2320", size = 30) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = Math.round((256 * h) / w);
  const g = c.getContext("2d");
  g.fillStyle = paper;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = ink;
  g.textAlign = "center";
  typefaces.ready.then(() => {
    lines.forEach((l, i) => {
      g.font = (i ? size * 0.88 : size) + "px " + typefaces.story;
      g.fillText(l, 128, (c.height * (i + 1)) / (lines.length + 1) + size * 0.34, 244);
    });
    m.material.map.needsUpdate = true;
  });
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), color: 0xe6dccb }));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function emptyGroup(g) {
  g.traverse((m) => {
    if (m.geometry && !m.geometry.userData.shared) m.geometry.dispose();
    if (m.material) {
      m.material.map?.dispose();
      m.material.dispose();
    }
  });
  g.clear();
}
// at: floor position. turn: which way the work faces. z: depth of the working plane.
function openBench(o) {
  closeBench();
  bench = { items: [], held: null, t: 0, z: -0.78, fov: 46, ...o };
  benchGroup.position.set(o.at[0], 0, o.at[1]);
  benchGroup.rotation.y = o.turn || 0;
  benchGroup.updateMatrixWorld(true);
  benchGroup.visible = true;
  p.model.root.visible = false;
  walkTo = null;
  resetInput();
  document.body.classList.add("bench");
  return bench;
}
function closeBench() {
  if (!bench) return;
  bench = null;
  coach.end();
  emptyGroup(benchGroup);
  benchGroup.visible = false;
  document.body.classList.remove("bench");
  if (story) p.model.root.visible = true;
}
function item(name, x, y, r, build, grab = true) {
  const g = new T.Group(),
    it = { name, g, x, y, r, grab, home: [x, y], rest: y, tilt: 0 };
  build(g, it);
  g.position.set(x, y, bench.z);
  benchGroup.add(g);
  bench.items.push(it);
  return it;
}
function removeItem(it) {
  benchGroup.remove(it.g);
  emptyGroup(it.g);
  bench.items = bench.items.filter((o) => o !== it);
  if (bench.held?.it === it) bench.held = null;
}
const benchRay = new T.Raycaster(),
  benchHit = new T.Vector3();
function benchPoint(e) {
  const r = renderer.domElement.getBoundingClientRect();
  benchRay.setFromCamera(
    new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2),
    cam,
  );
  const o = benchGroup.worldToLocal(benchRay.ray.origin.clone()),
    q = benchGroup.worldToLocal(benchRay.ray.origin.clone().add(benchRay.ray.direction)).sub(o),
    t = (bench.z - o.z) / q.z;
  return benchHit.copy(o).addScaledVector(q, t);
}
function benchDown(e) {
  if (!bench || bench.held || bench.over !== undefined || storyLocked()) return;
  const q = benchPoint(e);
  let best = null,
    top = Infinity;
  for (const it of bench.items) {
    if (!it.grab) continue;
    const d = hypot(q.x - it.x, q.y - it.y - (it.mid || 0)) / it.r;
    if (d < 1.25 && d < top) {
      top = d;
      best = it;
    }
  }
  if (!best) return;
  coach.touched();
  if (best.tap) {
    best.tap();
    return;
  }
  const it = best.spawn ? best.spawn() : best;
  if (!it) return;
  bench.held = { it, id: e.pointerId, dx: it.x - q.x, dy: it.y - q.y, x: it.x, y: it.y };
  if (best.spawn) bench.held.dx = bench.held.dy = 0;
  sound.puff(900, 0.03, 0.07);
}
function benchMove(e) {
  const h = bench?.held;
  if (!h || h.id !== e.pointerId) return;
  const q = benchPoint(e);
  h.x = q.x + h.dx;
  h.y = Math.max(bench.floor ?? TOP, q.y + h.dy);
}
function benchUp(e) {
  const h = bench?.held;
  if (!h || (e && h.id !== e.pointerId)) return;
  bench.held = null;
  bench.drop?.(h.it);
}
function benchStep(dt) {
  if (!bench) return;
  bench.t += dt;
  const h = bench.held;
  for (const it of bench.items.slice()) {
    if (h?.it === it) {
      const k = 1 - Math.exp(-dt * 26);
      it.x += (h.x - it.x) * k;
      it.y += (h.y - it.y) * k;
    } else if (it.back) {
      const k = 1 - Math.exp(-dt * 11);
      it.x += (it.home[0] - it.x) * k;
      it.y += (it.home[1] - it.y) * k;
    } else if (it.y > it.rest) {
      it.fall = (it.fall || 0) + 9 * dt;
      it.y = Math.max(it.rest, it.y - it.fall * dt);
      if (it.y === it.rest) {
        it.fall = 0;
        it.land?.();
      }
    }
  }
  bench.step?.(dt);
  if (!bench) return;
  for (const it of bench.items) {
    it.g.position.set(it.x, it.y, bench.z + (it.lift || 0));
    it.g.rotation.z = it.tilt;
  }
}
function benchCamera() {
  const sway = 0.006 * sin(roomTime * 1.1);
  // A tablet is narrower than a phone. Open the view until both ends of the counter fit.
  cam.fov = bench.chore ? bench.fov : (Math.atan(Math.max(Math.tan((bench.fov * PI) / 360), 0.76 / cam.aspect)) * 360) / PI;
  // Step back as a door opens, so you meet a face.
  const back = clamp((bench.opening || 0) * 1.6),
    mix = (a, b) => a + (b - a) * back * back * (3 - 2 * back),
    [x, y, z] = bench.cam,
    [u, v, q] = bench.look;
  cam.position.copy(benchGroup.localToWorld(new T.Vector3(mix(x, 0.15), mix(y, 1.55) + sway, mix(z, 2.35))));
  cam.lookAt(benchGroup.localToWorld(new T.Vector3(mix(u, 0), mix(v, 1.3), q)));
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  if (city.visible) street.uniforms.focus.value.set(0, 0, 0, 0);
}
// A line from whoever you're serving, over the work.
const remarks = (i, text, time = 3.6) => say(locals[who(i)].name + ": “" + text + "”", time);

// ---------------------------------------------------------------- Bartender
const drinks = [
  { name: "Ginger ale", c: 0xd79a3c, label: 0x8d3b2c },
  { name: "Coffee", c: 0x3d2318, label: 0x9ca3a5 },
  { name: "Lemon soda", c: 0xe9d873, label: 0x4c7a45 },
  { name: "Tonic", c: 0xb7d2da, label: 0x365b86 },
];
const recipes = [
  { drink: 0, ice: 2, fruit: "lime", ask: "Two ice and a slice of lime. Please." },
  { drink: 1, ice: 0, fruit: null, mug: true, ask: "Black. Full. As bad as you can make it." },
  { drink: 2, ice: 0, fruit: "lemon", ask: "Lemon in it, dear. No ice." },
  { drink: 3, ice: 3, fruit: "lime", ask: "Three ice, if you’ve got them. I like the sound." },
];
function workBar(i, done) {
  const o = orderOf(i);
  let glass = null,
    leaving = 0;
  openBench({ at: [-3 + i * 2, 0], cam: [0, 1.92, 0.86], look: [0, 1.36, -1.5] });
  const g = benchGroup;
  sign(g, [drinks[o.drink].name, o.ice ? o.ice + " ice" : "no ice", o.fruit ? "+ " + o.fruit : "no fruit"], -1.16, TOP + 0.35, -1.22, 0.5, 0.38, "#25302e", "#fff6da", 43);
  prop(g, "block", -1.16, TOP + 0.34, -1.24, 0.56, 0.44, 0.02, 0x5d3b27);
  prop(g, "block", 0, TOP + 0.012, -0.78, 0.36, 0.02, 0.3, 0x27514f);
  // Clean glasses, or mugs, waiting upside down.
  const spare = (mug) =>
    item("spare", mug ? -0.92 : -1.2, TOP + 0.02, 0.15, (q, it) => {
      it.mid = 0.1;
      Object.assign(it, { w: 0.11, h: 0.13 });
      prop(q, "block", 0, -0.006, 0, 0.21, 0.02, 0.2, 0x3b2a25);
      const m = new T.Mesh(new T.CylinderGeometry(mug ? 0.066 : 0.062, mug ? 0.066 : 0.05, mug ? 0.14 : 0.2, 10), glassy(mug ? 0xe6d9bd : 0xbfd8dc, mug ? 0.75 : 0.4));
      m.position.y = mug ? 0.07 : 0.1;
      q.add(m);
      it.spawn = () => (glass ? (remarks(i, "One’s plenty."), null) : pour_(mug));
    });
  spare(false);
  spare(true);
  function pour_(mug) {
    glass = item("glass", mug ? -0.92 : -1.2, TOP + 0.02, 0.17, (q, it) => {
      const tall = mug ? 0.15 : 0.23,
        wide = mug ? 0.076 : 0.068;
      Object.assign(it, { mug, tall, level: 0, ice: 0, mix: null, fruit: null, mid: 0.1, spilled: 0 });
      it.liquid = prop(q, "limb", 0, 0.02, 0, wide * 1.78, 0.001, wide * 1.78, 0xffffff);
      it.foam = prop(q, "limb", 0, 0, 0, wide * 1.8, 0.0001, wide * 1.8, 0xf2e7cc);
      const shell = new T.Mesh(new T.CylinderGeometry(wide * 1.08, wide * 0.92, tall, 12, 1, true), glassy(mug ? 0xe9dcc0 : 0xcfe6ea, mug ? 0.42 : 0.27));
      shell.position.y = tall / 2 + 0.01;
      shell.renderOrder = 3;
      q.add(shell);
      prop(q, "limb", 0, 0.008, 0, wide * 2, 0.018, wide * 2, mug ? 0xd8cbae : 0xa9c3c8);
      if (mug) for (const y of [0.05, 0.11]) prop(q, "block", wide + 0.022, y, 0, 0.045, 0.018, 0.02, 0xd8cbae);
      if (mug) prop(q, "block", wide + 0.045, 0.08, 0, 0.018, 0.075, 0.02, 0xd8cbae);
      // The line to fill to.
      prop(q, "block", 0, tall * 0.8, wide * 1.02, 0.045, 0.006, 0.004, 0xf6ecd2);
    });
    return glass;
  }
  // Bottles along the left, the coffee pot on the right.
  const bottle = (k, x) =>
    item("bottle", x, TOP, 0.16, (q, it) => {
      const d = drinks[k];
      it.back = true;
      it.k = k;
      it.mid = 0.18;
      if (k === 1) {
        prop(q, "limb", 0, 0.11, 0, 0.17, 0.2, 0.17, 0x8e9698);
        prop(q, "limb", 0, 0.225, 0, 0.13, 0.03, 0.13, 0x5b6264);
        prop(q, "block", -0.1, 0.17, 0, 0.06, 0.035, 0.04, 0x8e9698);
        prop(q, "block", 0.115, 0.12, 0, 0.025, 0.14, 0.035, 0x2a2322);
      } else {
        prop(q, "limb", 0, 0.12, 0, 0.115, 0.24, 0.115, [0x6d4222, 0, 0x3c6b4c, 0x47698a][k]);
        prop(q, "limb", 0, 0.285, 0, 0.05, 0.1, 0.05, [0x6d4222, 0, 0x3c6b4c, 0x47698a][k]);
        prop(q, "limb", 0, 0.34, 0, 0.054, 0.02, 0.054, 0xc9a55c);
        prop(q, "limb", 0, 0.125, 0, 0.12, 0.1, 0.12, 0xe8dcbd);
        prop(q, "limb", 0, 0.125, 0, 0.122, 0.04, 0.122, d.label);
      }
    });
  bottle(0, -0.66);
  bottle(2, -0.48);
  bottle(3, -0.3);
  bottle(1, 1.24);
  item("bucket", 0.5, TOP, 0.17, (q, it) => {
    it.mid = 0.08;
    prop(q, "limb", 0, 0.08, 0, 0.24, 0.16, 0.22, 0x8b9597);
    prop(q, "limb", 0, 0.158, 0, 0.21, 0.01, 0.19, 0x3b4a50);
    for (let k = 0; k < 7; k++) prop(q, "block", cos(k * 2.3) * 0.055, 0.168 + (k % 2) * 0.012, sin(k * 2.3) * 0.045, 0.052, 0.045, 0.05, 0xdcecef).rotation.y = k;
    it.spawn = () =>
      item("ice", 0.5, TOP + 0.2, 0.09, (c, n) => {
        n.rest = TOP;
        prop(c, "block", 0, 0.025, 0, 0.055, 0.05, 0.05, 0xe4f1f3);
      });
  });
  for (const [kind, x, rind, flesh] of [["lime", 0.79, 0x4e7f3a, 0xbad67d], ["lemon", 0.98, 0xd9b02f, 0xf4e48c]])
    item("fruit", x, TOP, 0.12, (q, it) => {
      it.mid = 0.03;
      prop(q, "limb", 0, 0.012, 0, 0.17, 0.02, 0.17, 0xd9d2c2);
      for (let k = 0; k < 3; k++) {
        prop(q, "limb", (k - 1) * 0.034, 0.03 + k * 0.012, 0, 0.09, 0.012, 0.09, rind);
        prop(q, "limb", (k - 1) * 0.034, 0.034 + k * 0.012, 0, 0.074, 0.012, 0.074, flesh);
      }
      it.spawn = () =>
        item("slice", x, TOP + 0.1, 0.09, (c, n) => {
          n.kind = kind;
          n.rest = TOP;
          const a = prop(c, "limb", 0, 0.03, 0, 0.09, 0.014, 0.09, rind),
            b = prop(c, "limb", 0, 0.03, 0.002, 0.072, 0.018, 0.072, flesh);
          a.rotation.x = b.rotation.x = PI / 2;
        });
    });
  item("cloth", 0.27, TOP, 0.1, (q, it) => {
    it.back = true;
    it.mid = 0.02;
    prop(q, "block", 0, 0.012, 0.1, 0.17, 0.022, 0.13, 0xb7a98d);
    prop(q, "block", 0.02, 0.026, 0.1, 0.12, 0.014, 0.1, 0x9b4a3f);
  });
  const stream = prop(g, "limb", 0, 0, bench.z, 0.018, 0.001, 0.018, 0xffffff),
    puddle = prop(g, "ball", 0, TOP + 0.024, -0.74, 0.0001, 0.008, 0.0001, 0xffffff);
  let wet = 0,
    hiss = 0;
  const onMat = () => glass && Math.abs(glass.x) < 0.02 && glass.y < TOP + 0.05 && bench.held?.it !== glass;
  bench.drop = (it) => {
    const over = onMat() && Math.abs(it.x) < 0.15 && it.y > TOP + 0.03;
    if (it.name === "ice") {
      if (over && glass.ice < 4) {
        glass.ice++;
        const n = glass.ice;
        prop(glass.g, "block", (n % 2 ? -1 : 1) * 0.018, 0.045 + n * 0.036, (n % 3) * 0.012 - 0.01, 0.046, 0.04, 0.042, 0xe4f1f3).rotation.y = n;
        sound.tone(1900 + n * 160, 1500, 0.07, 0.07);
        sound.tone(2600, 2100, 0.05, 0.04, 0.05);
      } else sound.puff(1200, 0.05, 0.1);
      removeItem(it);
    } else if (it.name === "slice") {
      if (over && !glass.fruit) {
        glass.fruit = it.kind;
        const [rind, flesh] = it.kind === "lime" ? [0x4e7f3a, 0xbad67d] : [0xd9b02f, 0xf4e48c];
        for (const [w, c, z] of [[0.09, rind, 0], [0.072, flesh, 0.003]]) prop(glass.g, "limb", glass.mug ? 0.06 : 0.055, glass.tall + 0.012, z, w, 0.014, w, c).rotation.x = PI / 2;
        nice();
      }
      removeItem(it);
    } else if (it.name === "glass") {
      if (it.y > TOP + 0.36) serve_();
      else if (Math.abs(it.x) < 0.36) {
        it.home = [0, TOP + 0.022];
        it.back = true;
        sound.puff(1500, 0.05, 0.12);
      } else if (it.x < -0.7 && !it.level && !it.ice) {
        removeItem(it);
        glass = null;
      } else {
        it.home = [0, TOP + 0.022];
        it.back = true;
      }
    }
  };
  function serve_() {
    glass.home = [0, TOP + 0.022];
    glass.back = true;
    const wrong =
      !glass.level ? "It’s very light. Is there anything in it?"
      : !!o.mug !== !!glass.mug ? (o.mug ? "Coffee in a glass? Brave." : "In a mug? Is it that kind of night?")
      : glass.mix !== o.drink ? "That’s not " + drinks[o.drink].name.toLowerCase() + ", is it?"
      : glass.level < 0.66 ? "You stopped halfway. Have you gone off me?"
      : glass.ice > o.ice ? (o.ice ? "That’s a lot of ice." : "No ice, remember?")
      : glass.ice < o.ice ? "Could I get " + (o.ice - glass.ice) + " more ice?"
      : glass.fruit !== o.fruit ? (o.fruit ? "You forgot the " + o.fruit + "." : "What’s this floating in it?")
      : wet > 0.1 ? "You’ve got a bit of a lake there."
      : null;
    if (wrong) {
      oops();
      remarks(i, wrong);
      return;
    }
    glass.home = [0.1, TOP + 0.05];
    glass.away = true;
    glass.grab = false;
    learnt();
    leaving = 0.85;
    nice();
  }
  bench.step = (dt) => {
    let flowing = null;
    for (const it of bench.items) {
      if (it.name !== "bottle") continue;
      const held = bench.held?.it === it,
        near = held && onMat() && Math.abs(it.x) < 0.42 && it.y > TOP + glass.tall + 0.02;
      const want = near ? (it.x >= 0 ? 1.95 : -1.95) : 0;
      it.tilt += (want - it.tilt) * Math.min(1, dt * 9);
      // The neck swings down towards the glass.
      const mouthX = it.x - sin(it.tilt) * 0.33,
        mouthY = it.y + cos(it.tilt) * 0.33;
      if (near && Math.abs(it.tilt) > 1.5 && Math.abs(mouthX - glass.x) < 0.13) flowing = { it, mouthX, mouthY };
    }
    if (flowing) {
      const { it, mouthX, mouthY } = flowing,
        d = drinks[it.k],
        bottom = glass.y + 0.02 + glass.level * glass.tall * 0.94;
      if (glass.mix === null || !glass.level) glass.mix = it.k;
      else if (glass.mix !== it.k) glass.mix = -1;
      const c = glass.mix < 0 ? 0x7c6a45 : d.c;
      stream.material.color.setHex(d.c);
      stream.position.set((mouthX + glass.x) / 2, (Math.max(mouthY, bottom + 0.01) + bottom) / 2, bench.z);
      stream.scale.y = Math.max(0.01, mouthY - bottom);
      glass.liquid.material.color.setHex(c);
      glass.level += dt * 0.3;
      if ((hiss -= dt) < 0) {
        hiss = 0.07;
        sound.puff(700 + glass.level * 1100, 0.1, 0.1, undefined, 2.4);
      }
      if (glass.level > 1) {
        glass.level = 1;
        wet = Math.min(1, wet + dt * 1.3);
        puddle.material.color.setHex(c);
        if (!glass.told) {
          glass.told = true;
          remarks(i, "Whoa. That’ll do.");
        }
      }
    } else stream.scale.y = 0.0001;
    if (glass) {
      const h = Math.max(0.0005, glass.level * glass.tall * 0.94);
      glass.liquid.scale.y = h;
      glass.liquid.position.y = 0.018 + h / 2;
      const fizzy = glass.mix === 0 || glass.mix === 3 || glass.mix === 1;
      glass.foam.position.y = 0.018 + h;
      glass.foam.scale.y = glass.level > 0.03 && fizzy ? 0.012 + (flowing ? 0.012 : 0) : 0.0001;
      glass.foam.material.color.setHex(glass.mix === 1 ? 0x7a4c2f : 0xf4ecd6);
      if (glass.away) glass.lift = (glass.lift || 0) - dt * 0.55;
    }
    const wiping = bench.held?.it.name === "cloth" && bench.held.it.y < TOP + 0.1 && Math.abs(bench.held.it.x) < 0.4;
    if (wiping && wet > 0) {
      wet = Math.max(0, wet - dt * 1.4);
      if (Math.random() < dt * 8) sound.puff(1700, 0.09, 0.08);
    }
    puddle.scale.x = 0.0001 + wet * 0.5;
    puddle.scale.z = 0.0001 + wet * 0.3;
    if (leaving && (leaving -= dt) <= 0) {
      leaving = 0;
      closeBench();
      done();
    }
  };
  bench.again = () => {
    if (glass && !glass.away) {
      removeItem(glass);
      glass = null;
      sound.puff(500, 0.25, 0.2);
    }
  };
  const drink = drinks[o.drink].name, vessel = o.mug ? "mug" : "glass", who_ = locals[who(i)].name;
  const spoiled = () => glass && (!!glass.mug !== !!o.mug ? "They need a " + vessel : glass.level && glass.mix !== o.drink ? "That isn’t " + drink.toLowerCase() : glass.ice > o.ice ? "Too much ice" : glass.fruit && glass.fruit !== o.fruit ? "Wrong fruit" : "");
  bench.guide = () => {
    const find = (name, test = () => true) => bench.items.find((q) => q.name === name && test(q)),
      above = { x: 0, y: TOP + (glass ? glass.tall : 0.2) + 0.1, r: 0.11 }, list = bench.steps(),
      cue = (key, say, from, to, how) => ({ key, say, from, to, do: how, done: list.filter((r) => r.done).length, total: list.length });
    if (!glass) return cue("vessel", "Drag a " + vessel + " onto the green mat", find("spare", (q) => q.x > -1 === !!o.mug), { x: 0, y: TOP + 0.12, r: 0.17 }, "drag");
    if (glass.away) return cue("gone", "There you go", null, null, "");
    const wrong = spoiled();
    if (wrong) return cue("wrong", wrong + ". Tap Start over", null, null, "");
    const pouring = bench.held?.it.name === "bottle";
    if (wet > 0.1 && !pouring) return cue("wipe", "Rub the spill with the cloth", find("cloth"), { x: 0, y: TOP + 0.03, r: 0.2 }, "rub");
    if (glass.ice < o.ice) return cue("ice", "Drag ice from the bucket into the " + vessel + " · " + glass.ice + " of " + o.ice, find("bucket"), above, "drag");
    if (glass.level < 0.66 || (pouring && glass.level < 0.8)) return cue("pour", "Hold the " + drink.toLowerCase() + (o.mug ? " pot" : " bottle") + " over the " + vessel + " to pour", find("bottle", (q) => q.k === o.drink), { x: o.mug ? 0.3 : -0.3, y: TOP + 0.52, r: 0.15 }, "hold");
    if (pouring) return cue("pour", "That’s the line. Let go!", find("bottle", (q) => q.k === o.drink), null, "release");
    if (o.fruit && !glass.fruit) return cue("fruit", "Drag a slice of " + o.fruit + " onto the glass", find("fruit", (q) => (q.x > 0.9) === (o.fruit === "lemon")), above, "drag");
    return cue("serve", "Slide the " + vessel + " up the counter to " + who_, glass, { x: 0, y: TOP + 0.52, r: 0.17 }, "drag");
  };
  bench.steps = () => {
    const ok = !!glass && !!glass.mug === !!o.mug;
    return [
      { text: "Get a " + vessel, done: ok },
      ...(o.ice ? [{ text: "Add " + o.ice + " ice", done: ok && glass.ice === o.ice }] : []),
      { text: "Pour " + drink.toLowerCase(), done: ok && glass.level >= 0.66 && glass.mix === o.drink },
      ...(o.fruit ? [{ text: "Add " + o.fruit, done: ok && glass.fruit === o.fruit }] : []),
      { text: "Give it to " + who_, done: ok && !!glass.away },
    ];
  };
  const learnt = coach.order("bar", drink + " for " + who_);
  remarks(i, o.ask, 6);
}

// ---------------------------------------------------------------- Butcher
const cutsOf = [
  { name: "Two lamb chops", n: 2, size: 0.17, slack: 0.05, kind: "rack", ask: "Two chops. Not too thick. I’ve only got the one pan." },
  { name: "Bones for soup", n: 3, size: 0.2, slack: 0.065, kind: "bone", ask: "Three pieces, so they fit the pot. It’s a small pot." },
  { name: "Four slices of ham", n: 4, size: 0.085, slack: 0.034, kind: "ham", ask: "Thinner than you think, dear. Then thinner." },
  { name: "Five sausages", n: 5, size: 0.13, slack: 0.045, kind: "links", ask: "Five sausages. No, five’s too many. Five." },
];
function workButcher(i, done) {
  const o = { ...cutOf(i) }, sharp = story.rota?.sharp > 0;
  if (sharp) o.slack *= 1.65;
  let main = null,
    blade = null,
    packed = 0,
    folds = -1,
    parcel = null,
    lastY = 0,
    leaving = 0;
  openBench({ at: [-3 + i * 2, 0], cam: [0, 2.02, 0.78], look: [0, 1.27, -1.35] });
  const g = benchGroup;
  sign(g, [{ rack: "2 chops", bone: "3 bones", ham: "4 slices", links: "5 sausages" }[o.kind], "on the marks"], -1.16, TOP + 0.33, -1.22, 0.54, 0.32, "#e9dfc6", "#5a1f1f", 44);
  prop(g, "block", -1.16, TOP + 0.32, -1.24, 0.55, 0.35, 0.02, 0x4a3026);
  // Board and paper.
  prop(g, "block", -0.12, TOP + 0.03, -0.78, 1.16, 0.06, 0.42, 0xa9784a);
  for (let k = 0; k < 5; k++) prop(g, "block", -0.12, TOP + 0.061, -0.93 + k * 0.075, 1.14, 0.003, 0.008, 0x8a5e39);
  const sheet = prop(g, "block", 0.94, TOP + 0.012, -0.76, 0.5, 0.008, 0.44, 0xe5d9bd),
    flaps = [-1, 1].map((s) => {
      const h = new T.Group();
      h.position.set(0.94 + s * 0.25, TOP + 0.016, -0.76);
      prop(h, "block", s * 0.11, 0, 0, 0.22, 0.008, 0.44, 0xd9ccac);
      g.add(h);
      return h;
    });
  const mark = [0, 1].map(() => prop(g, "block", 0, TOP + 0.066, -0.6, 0.012, 0.01, 0.07, 0xfff2cf)),
    line = prop(g, "block", 0, TOP + 0.2, bench.z, 0.006, 0.001, 0.2, 0x2a1414);
  const Y = TOP + 0.062;
  function meat(q, a, b) {
    const w = b - a,
      x = (a + b) / 2;
    if (o.kind === "rack") {
      prop(q, "block", x, 0.075, 0, w, 0.13, 0.2, 0xa23f40);
      prop(q, "block", x, 0.142, 0, w * 0.98, 0.018, 0.19, 0xe8cfb9);
      prop(q, "block", x, 0.075, 0.101, w * 0.92, 0.05, 0.004, 0xc46a63);
      for (let k = Math.ceil((a + 0.02) / 0.085); k * 0.085 < b; k++) prop(q, "limb", k * 0.085, 0.13, -0.15, 0.028, 0.03, 0.16, 0xf0e4cd);
    } else if (o.kind === "bone") {
      prop(q, "limb", x, 0.055, 0, 0.09, w, 0.09, 0xeadfc6).rotation.z = PI / 2;
      for (const e of [a, b]) prop(q, "limb", e, 0.055, 0, 0.05, 0.006, 0.05, 0x9c3c3a).rotation.z = PI / 2;
      if (a < -0.4) for (const s of [-1, 1]) prop(q, "ball", a - 0.01, 0.06, s * 0.045, 0.11, 0.11, 0.1, 0xeadfc6);
    } else if (o.kind === "ham") {
      const m = prop(q, "limb", x, 0.1, 0, 0.2, w, 0.21, 0xdba79a);
      m.rotation.z = PI / 2;
      prop(q, "limb", x, 0.1, 0, 0.172, w + 0.004, 0.182, 0xc2655f).rotation.z = PI / 2;
    } else {
      const n = Math.max(1, Math.round(w / 0.13));
      for (let k = 0; k < n; k++) prop(q, "ball", a + (w * (k + 0.5)) / n, 0.045, 0, (w / n) * 1.02, 0.088, 0.088, 0x9e4b3b);
    }
  }
  function lay() {
    for (const it of bench.items.filter((q) => ["main", "piece"].includes(q.name))) removeItem(it);
    packed = 0;
    main = item("main", 0, Y, 0.01, (q, it) => {
      it.a = -0.55;
      it.b = 0.3;
      meat(q, it.a, it.b);
    }, false);
  }
  lay();
  blade = item("blade", -0.92, TOP + 0.16, 0.24, (q, it) => {
    it.back = true;
    it.mid = 0.06;
    Object.assign(it, { w: 0.13, h: 0.13 });
    prop(q, "block", 0, 0, 0.02, 0.02, 0.15, 0.27, 0xb9c1c3);
    prop(q, "block", 0, -0.075, 0.02, 0.012, 0.02, 0.27, 0xe9eeee);
    prop(q, "block", 0, 0.045, 0.2, 0.035, 0.05, 0.16, 0x4a2c22);
    for (const z of [0.16, 0.23]) prop(q, "limb", 0, 0.045, z, 0.042, 0.012, 0.012, 0xc9a55c);
  });
  function chop(x) {
    const w = main.b - x,
      good = Math.abs(w - o.size) < o.slack;
    const a = x,
      b = main.b;
    emptyGroup(main.g);
    main.b = x;
    meat(main.g, main.a, main.b);
    const n = item("piece", (a + b) / 2 + 0.05, Y + 0.05, 0.13, (q, it) => {
      it.rest = Y;
      it.good = good;
      it.mid = 0.06;
      meat(q, -w / 2, w / 2);
    });
    n.x += 0.012;
    sound.tone(120, 52, 0.11, 0.34);
    sound.puff(420, 0.08, 0.4);
    if (!reduced)
      for (let k = 0; k < 5; k++) prop(g, "block", x + Math.random() * 0.12, Y + 0.001, -0.62 - Math.random() * 0.3, 0.02, 0.002, 0.016, 0x8e2326);
    if (!good) remarks(i, w > o.size ? "Bit thick, that one." : "I can see through it. That’s not a compliment.");
    if (main.b - main.a < o.size * 0.9 && packed + bench.items.filter((q) => q.name === "piece" && q.good).length < o.n) {
      say("I’ll fetch another.", 2.4);
      const keep = packed;
      lay();
      packed = 0 * keep;
    }
  }
  bench.drop = (it) => {
    if (it.name === "piece") {
      if (Math.abs(it.x - 0.94) < 0.34 && it.good) {
        it.grab = false;
        it.packed = true;
        it.back = true;
        it.home = [0.94 + ((packed % 3) - 1) * 0.1, TOP + 0.022 + Math.floor(packed / 3) * 0.09];
        packed++;
        sound.puff(800, 0.09, 0.16);
        if (packed === o.n) {
          folds = 0;
          say("Fold the paper over.", 3);
        }
      } else if (it.y > TOP + 0.3 || it.x > 0.6) {
        if (!it.good) {
          oops();
          remarks(i, "Not that one, thanks.");
        }
        it.rest = Y;
        it.home = [clamp(it.x, -0.5, 0.5), Y];
        it.x = it.home[0];
      }
    } else if (it.name === "parcel" && it.y > TOP + 0.32) {
      it.grab = false;
      it.away = true;
      learnt();
      leaving = 0.8;
      nice();
    } else if (it.name === "parcel") it.back = true;
  };
  bench.step = (dt) => {
    const held = bench.held?.it === blade,
      edge = blade.y - 0.085,
      x = blade.x,
      over = x > main.a + 0.015 && x < main.b - 0.012;
    blade.lift = held ? 0.02 : 0;
    if (held && over && folds < 0) {
      line.position.set(x, Y + 0.075, bench.z);
      line.scale.y = 0.16;
    } else line.scale.y = 0.0001;
    // A cut is one clean stroke down through the meat.
    if (held && over && folds < 0 && lastY > Y + 0.1 && edge <= Y + 0.1) blade.armed = true;
    if (held && blade.armed && edge < Y + 0.035 && over) {
      blade.armed = false;
      chop(x);
    }
    if (!held || edge > Y + 0.12) blade.armed = false;
    lastY = edge;
    const next = main.b - o.size;
    mark[0].position.x = next;
    mark[1].position.x = main.b;
    for (const m of mark) m.scale.y = folds < 0 && packed < o.n ? 0.01 : 0.0001;
    flaps.forEach((h, k) => {
      const want = folds > k ? (k ? 1 : -1) * 2.75 : 0;
      h.rotation.z += (want - h.rotation.z) * Math.min(1, dt * 10);
    });
    if (folds === 2 && !parcel && Math.abs(flaps[1].rotation.z) > 2.6) {
      for (const it of bench.items.filter((q) => q.packed)) removeItem(it);
      flaps.forEach((h) => (h.visible = false));
      for (const h of flaps) h.children[0].scale.set(0.0001, 0.0001, 0.0001);
      sheet.scale.set(0.0001, 0.0001, 0.0001);
      parcel = item("parcel", 0.94, TOP + 0.01, 0.22, (q, it) => {
        it.mid = 0.06;
        it.home = [0.94, TOP + 0.01];
        prop(q, "block", 0, 0.065, 0, 0.36, 0.12, 0.26, 0xe0d3b4);
        prop(q, "block", 0, 0.066, 0, 0.365, 0.124, 0.014, 0x9a4a3a);
        prop(q, "block", 0, 0.066, 0, 0.014, 0.124, 0.265, 0x9a4a3a);
        for (const s of [-1, 1]) prop(q, "ball", 0.026 * s, 0.137, 0, 0.05, 0.022, 0.026, 0x9a4a3a);
      });
      sound.puff(2300, 0.14, 0.14);
    }
    if (parcel?.away) {
      parcel.lift = (parcel.lift || 0) - dt * 0.6;
      parcel.back = false;
    }
    if (leaving && (leaving -= dt) <= 0) {
      leaving = 0;
      closeBench();
      if (sharp) story.rota.sharp--;
      done();
    }
  };
  const fold = item("fold", 0.94, TOP + 0.05, 0.3, () => {});
  fold.tap = () => {
    if (folds < 0 || folds > 1) return;
    folds++;
    sound.puff(2600, 0.16, 0.16, undefined, 0.7);
  };
  bench.pick = () => (fold.grab = folds >= 0 && folds < 2);
  bench.again = () => {
    if (folds < 0) lay();
  };
  const who_ = locals[who(i)].name;
  bench.guide = () => {
    const cue = (key, say, from, to, how) => ({ key, say, from, to, do: how, done: packed + Math.max(0, folds) + (parcel?.away ? 1 : 0), total: o.n + 3 });
    if (parcel?.away) return cue("gone", "There you go", null, null, "");
    if (parcel) return cue("hand", "Slide the parcel up the counter to " + who_, parcel, { x: 0.94, y: TOP + 0.46, r: 0.2 }, "drag");
    if (folds >= 0) return cue("fold", folds ? "And tap again to fold the other side" : "Tap the paper to fold it over", { x: 0.94, y: TOP + 0.05, r: 0.26 }, null, "tap");
    const piece = bench.items.find((q) => q.name === "piece" && q.good && !q.packed);
    if (piece) return cue("pack", "Drag the cut onto the paper", piece, { x: 0.94, y: TOP + 0.07, r: 0.25 }, "drag");
    return cue("chop", blade.armed || bench.held?.it === blade ? "Line it up with the white mark, then pull straight down" : (sharp ? "Sharp blade! " : "") + "Lift the cleaver over the white mark and chop", blade, { x: main.b - o.size, y: Y + 0.07, r: 0.1 }, "chop");
  };
  bench.steps = () => {
    const cuts = packed + bench.items.filter((q) => q.name === "piece" && q.good && !q.packed).length, folded = folds >= 0;
    return [
      { text: "Cut " + o.n + " on the mark · " + Math.min(o.n, folded ? o.n : cuts) + " / " + o.n, done: folded || cuts >= o.n },
      { text: "Put them on the paper", done: folded },
      { text: "Fold the paper", done: !!parcel },
      { text: "Hand it to " + who_, done: !!parcel?.away },
    ];
  };
  const learnt = coach.order("butcher", o.name + " for " + who_);
  bench.debug = { get next() { return main.b - o.size; }, Y };
  remarks(i, o.ask, 6);
}

// ---------------------------------------------------------------- The streets
// Where each regular can be found when the job takes you outside.
const doorsteps = [
  { x: -6.7, z: -21, nx: 1, no: "12", street: "Candle Row" },
  { x: 54.7, z: 4, nx: -1, no: "31", street: "Print Lane" },
  { x: -6.7, z: -3, nx: 1, no: "8", street: "Friday Street" },
  { x: -6.7, z: 20, nx: 1, no: "4", street: "Florist Square" },
];
const streetJob = () => [false, true, true, false, true][jobIndex()];
const shiftDone = () => story.served.filter(Boolean).length === 4;
function clearShift() {
  closeBench();
  cabGroup.visible = false;
  if (cabGroup.userData.ring) cabGroup.userData.ring.visible = cabGroup.userData.arrows.visible = false;
  cab = null;
  if (sound.engine) sound.engine.gain.setTargetAtTime(0, sound.ctx.currentTime, 0.1);
  if (torch) torch.fan.visible = torch.beam.visible = torch.bulb.visible = false;
}
function setupShift(resume) {
  p.model.root.visible = true;
  story.event = 99;
  if (jobIndex() === 1) return startCab();
  Object.assign(p, { x: 22, z: -2, yaw: -PI / 2, dir: -PI / 2 });
  if (jobIndex() === 4) lightTorch();
  const left=4-story.served.filter(Boolean).length;
  say((jobIndex() === 2 ? "Letters left · " : "Doors left · ")+left, 4);
}
function shiftGoals() {
  if (jobIndex() === 1) return cabGoals();
  if (glance) return [[], "Watch the street"];
  if (shiftDone())
    return goal(22, -2, jobIndex() === 2 ? "Depot" : "Night desk", () => room("bar"), jobIndex() === 2 ? "Take the empty bag back" : "Sign off at the desk");
  const list = [];
  doorsteps.forEach((d, i) => {
    if (story.served[i]) return;
    list.push({
      label: d.no + " " + d.street,
      action: jobIndex() === 2 ? "Deliver" : "Check door",
      x: d.x + d.nx * 1.1,
      z: d.z,
      y: 2.9,
      r: 1.3,
      act: () => (jobIndex() === 2 ? workMail : workLock)(i, () => meetAtDoor(i)),
    });
  });
  return [list, (jobIndex() === 2 ? "Deliver the last letters" : "Check every door") + " · " + story.served.filter(Boolean).length + " / 4"];
}
function meetAtDoor(i) {
  serveTalk(i, () => {
    story.served[i] = true;
    if (who(i) < 4) story.met[i] = true;
    storyActors[i].model.root.visible = false;
    castOverride = castOverride.filter((a) => a !== storyActors[i]);
    persist();
  });
}
function shiftStep(dt) {
  if (jobIndex() === 4) aimTorch(dt);
}
// The regular opens up and stands in the doorway.
function answerDoor(i) {
  const d = doorsteps[i],
    a = storyActors[i];
  Object.assign(a, { x: d.x - d.nx * 0.1, z: d.z, dir: angle({ x: 0, z: 0 }, { x: d.nx, z: 0 }), speed: 0 });
  a.model.root.visible = true;
  if (!castOverride.includes(a)) castOverride.push(a);
}
function doorBench(i, extra) {
  const d = doorsteps[i];
  openBench({
    at: [d.x, d.z],
    turn: atan2(d.nx, 0),
    z: 0.5,
    floor: 0.62,
    fov: 44,
    cam: [0, 1.52, 1.86],
    look: [0, 1.08, 0],
    ...extra,
  });
  const g = benchGroup;
  prop(g, "block", 0, 1.35, -0.02, 1.5, 2.86, 0.07, 0x1d2730);
  for (const s of [-1, 1]) prop(g, "block", s * 0.67, 1.35, 0.04, 0.14, 2.8, 0.12, 0x4a4036);
  prop(g, "block", 0, 2.72, 0.04, 1.48, 0.14, 0.12, 0x4a4036);
  const hinge = new T.Group();
  hinge.position.set(-0.59, 0, 0.03);
  g.add(hinge);
  const c = [0x6d2f33, 0x2f4a63, 0x38553f, 0x7a5a30][i];
  prop(hinge, "block", 0.59, 1.33, 0, 1.18, 2.62, 0.06, c);
  for (const [y, h] of [[2.1, 0.74], [0.62, 0.86]]) for (const s of [-1, 1]) prop(hinge, "block", 0.59 + s * 0.28, y, 0.035, 0.42, h, 0.02, dim(c, 0.76));
  prop(hinge, "block", 0.59, 1.24, 0.045, 0.36, 0.1, 0.03, 0xc9a55c);
  prop(hinge, "block", 0.59, 1.24, 0.063, 0.27, 0.035, 0.006, 0x141210);
  sign(hinge, [d.no], 0.59, 1.52, 0.04, 0.2, 0.15, "#c9a55c", "#231a12", 130);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0xffa455, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.6 }));
  glow.position.set(0.95, 2.1, 0.3);
  glow.scale.setScalar(2.6);
  g.add(glow);
  prop(g, "block", 0.95, 2.1, 0.08, 0.12, 0.2, 0.12, 0xffeda5);
  bench.hinge = hinge;
  return bench;
}
function openUp(i, done) {
  bench.opening = 0.001;
  for (const q of bench.items.slice()) removeItem(q);
  answerDoor(i);
  sound.tone(150, 92, 0.5, 0.06, 0, "sawtooth");
  bench.finish = () => {
    closeBench();
    done();
  };
}
function swingDoor(dt) {
  if (!bench.opening) return false;
  bench.opening += dt;
  bench.hinge.rotation.y = -1.75 * clamp((bench.opening - 0.25) / 0.8);
  if (bench.opening > 1.5) bench.finish();
  return true;
}
// Mail carrier: find this door's letter in your hand and post it.
function workMail(i, done) {
  doorBench(i);
  const order = [i, (i + 1) % 4, (i + 2) % 4].sort((a, b) => ((a * 7 + i * 3) % 5) - ((b * 7 + i * 3) % 5));
  order.forEach((k, n) =>
    item("letter", (n - 1) * 0.47, 0.94, 0.22, (q, it) => {
      it.k = k;
      it.back = true;
      it.tilt = (1 - n) * 0.09;
      Object.assign(it, { w: 0.25, h: 0.17 });
      it.home = [(n - 1) * 0.47, 0.94];
      prop(q, "block", 0, 0, -0.008, 0.43, 0.27, 0.01, 0xcfc3a4);
      sign(q, [locals[who(k)].name, "No. " + doorsteps[k].no], -0.02, -0.01, 0, 0.42, 0.26, ["#eadfc4", "#dfe2dc", "#eccfa6", "#e6d6d0"][k], "#2b2320", 58);
      prop(q, "block", 0.165, 0.085, 0.002, 0.055, 0.065, 0.004, [0x8d3b2c, 0x365b86, 0x4c7a45, 0x8a6334][k]);
    }),
  );
  let posted = null;
  bench.drop = (it) => {
    if (hypot(it.x, it.y - 1.22) > 0.24) return;
    if (it.k !== i) {
      oops();
      say("Wrong door. This is number " + doorsteps[i].no + ".", 3);
      return;
    }
    it.back = false;
    it.grab = false;
    it.rest = 0;
    posted = { it, t: 0 };
    learnt();
    sound.puff(1900, 0.13, 0.2);
  };
  bench.step = (dt) => {
    if (swingDoor(dt)) return;
    if (!posted) return;
    posted.t += dt;
    const { it, t } = posted;
    it.x += (0 - it.x) * Math.min(1, dt * 14);
    it.y = it.rest = 1.24;
    it.lift = -0.42 * clamp(t * 2.6);
    it.g.scale.set(0.6, clamp(1 - t * 1.9, 0.01, 0.6), 1);
    if (t > 0.6) {
      removeItem(it);
      posted = null;
      sound.tone(170, 80, 0.09, 0.2);
      sound.tone(160, 76, 0.09, 0.2, 0.24);
      openUp(i, done);
    }
  };
  bench.guide = () => {
    const open = bench.opening || posted, it = open ? null : bench.items.find((q) => q.k === i), no = doorsteps[i].no;
    return open
      ? { key: "wait", say: "Someone’s coming", done: 1, total: 1 }
      : { key: "post", say: "Drag the letter marked No. " + no + " into the brass slot", rule: "Post the letter for number " + no, from: it, to: { x: 0, y: 1.24, w: 0.24, h: 0.1, r: 0.21 }, do: "drag", done: 0, total: 1 };
  };
  bench.steps = () => [{ text: "Post the letter for No. " + doorsteps[i].no, done: !!(bench.opening || posted) }, { text: "Meet " + locals[who(i)].name, done: false }];
  const learnt = coach.order("mail", "No. " + doorsteps[i].no + " " + doorsteps[i].street);
}
// Night guard: try the handle, then lock up with the right key.
function workLock(i, done) {
  doorBench(i, { cam: [0.2, 1.36, 1.24], look: [0.2, 1.1, 0], z: 0.22, floor: 0.7 });
  const plate = bench.hinge;
  prop(plate, "block", 1.02, 1.06, 0.045, 0.1, 0.36, 0.02, 0xa98a4c);
  prop(plate, "ball", 1.02, 0.96, 0.057, 0.036, 0.036, 0.01, 0x0f0d0b);
  prop(plate, "block", 1.02, 0.94, 0.057, 0.014, 0.036, 0.01, 0x0f0d0b);
  const lever = new T.Group();
  lever.position.set(1.02, 1.16, 0.09);
  prop(lever, "limb", 0, 0, 0, 0.05, 0.05, 0.05, 0xc9a55c);
  prop(lever, "block", -0.1, 0, 0.02, 0.21, 0.032, 0.032, 0xd9b76c);
  plate.add(lever);
  const right = i % 3,
    kinds = [["ball", 0xd9b76c], ["block", 0xaeb6b8], ["limb", 0xb06a48]];
  let tries = 0,
    pull = 0,
    was = false,
    inLock = null,
    turned = 0,
    locked = false,
    wait = 0;
  const handle = item("handle", 0.32, 1.16, 0.17, () => {});
  handle.back = true;
  Object.assign(handle, { w: 0.16, h: 0.08 });
  sign(benchGroup, ["Lock " + (right + 1)], 0.43, 1.33, 0.1, 0.17, 0.07, "#c9a55c", "#231a12", 78);
  kinds.forEach(([shape_, c], n) =>
    item("key", 0.62 + (n % 2) * 0.13, 0.86 + n * 0.17, 0.1, (q, it) => {
      it.n = n;
      it.back = true;
      prop(q, shape_, 0.055, 0, 0, 0.07, 0.07, 0.016, c);
      prop(q, "block", -0.03, 0, 0, 0.12, 0.018, 0.014, c);
      for (const t of [-0.07, -0.045]) prop(q, "block", t, -0.017, 0, 0.013, 0.026, 0.012, c);
      sign(q, [String(n + 1)], 0.056, 0, 0.011, 0.034, 0.034, "#1b1a18", "#f0e2c0", 180);
    }),
  );
  bench.drop = (it) => {
    if (it.name !== "key" || tries < 2) return;
    if (hypot(it.x - 0.43, it.y - 0.95) > 0.16) return;
    if (it.n !== right) {
      oops();
      say("Won’t turn. The tag on the door says " + (right + 1) + ".", 3);
      return;
    }
    it.back = true;
    it.home = [0.43, 0.95];
    it.name = "turning";
    inLock = it;
    sound.tone(1500, 900, 0.05, 0.08);
    say("Now turn it.", 2.4);
  };
  bench.step = (dt) => {
    if (swingDoor(dt)) return;
    const held = bench.held?.it;
    // Pulling the lever down rattles the bolt.
    pull = held === handle ? clamp((1.16 - bench.held.y) * 5) : Math.max(0, pull - dt * 6);
    handle.x = 0.32;
    handle.y = 1.16;
    lever.rotation.z = pull * 0.7;
    if (pull > 0.8 && !was) {
      was = true;
      tries++;
      sound.tone(210, 120, 0.08, 0.22, 0, "square");
      sound.puff(900, 0.07, 0.3);
      sound.puff(700, 0.06, 0.24, sound.ctx?.currentTime + 0.11);
      if (tries === 2) say("It gives a little. Better lock it properly.", 3.2);
    }
    if (pull < 0.3) was = false;
    plate.position.x = -0.59 + (pull > 0.8 ? 0.004 * sin(bench.t * 80) : 0);
    if (inLock && !locked) {
      if (held === inLock) turned = clamp((0.95 - bench.held.y) * 6);
      inLock.x = 0.43;
      inLock.y = 0.95;
      inLock.tilt = -PI / 2 - turned * 1.5;
      if (turned > 0.92) {
        locked = true;
        learnt();
        wait = 0.7;
        sound.tone(420, 180, 0.06, 0.24, 0, "square");
        sound.puff(480, 0.08, 0.3);
        say("Locked.", 1.6);
      }
    }
    if (locked && (wait -= dt) <= 0 && !bench.opening) openUp(i, done);
  };
  bench.guide = () => {
    const cue = (key, say, from, to, how, rule) => ({ key, say, from, to, do: how, rule, done: Math.min(2, tries) + (inLock ? 1 : 0) + (locked ? 1 : 0), total: 4 });
    if (bench.opening || locked) return cue("wait", "Someone’s behind it", null, null, "");
    if (tries < 2) return cue("test", tries ? "Once more. Pull the handle down" : "Pull the door handle down to test it", handle, { x: 0.32, y: 0.95, w: 0.14, h: 0.07, r: 0.12 }, "drag");
    if (inLock) return cue("turn", "Drag the key down to turn it", { x: 0.43, y: 0.95, r: 0.13 }, { x: 0.43, y: 0.77, r: 0.09 }, "drag");
    return cue("key", "Drag key " + (right + 1) + " into the lock", bench.items.find((q) => q.n === right), { x: 0.43, y: 0.95, r: 0.12 }, "drag", "The tag on the door says which key to use");
  };
  bench.steps = () => [
    { text: "Test the handle twice", done: tries >= 2 },
    { text: "Use key " + (right + 1), done: !!inLock },
    { text: "Turn the key", done: locked },
    { text: "Meet " + locals[who(i)].name, done: false },
  ];
  const learnt = coach.order("lock", "No. " + doorsteps[i].no + " " + doorsteps[i].street);
}
let torch = null;
function lightTorch() {
  if (!torch || torch.root !== p.model.root) {
    const a = { model: p.model };
    lampFan(a);
    torch = { root: p.model.root, fan: a.fan, beam: a.beam, bulb: p.model.root.children.at(-1), flick: 4 };
    torch.bulb.position.set(0.24, 1.05, -0.45);
    torch.bulb.scale.setScalar(1.3);
  }
  torch.fan.visible = torch.beam.visible = torch.bulb.visible = true;
}
function aimTorch(dt) {
  if (!torch) return;
  pointBeam({ x: p.x, z: p.z, dir: p.dir, fan: torch.fan, beam: torch.beam });
  torch.flick -= dt;
  const dying = story.served.filter(Boolean).length >= 2 && !story.torchScare;
  let on = true;
  if (torch.flick < 0.5 && dying) on = Math.random() > 0.55;
  if (torch.flick < 0) {
    torch.flick = 5 + Math.random() * 6;
    // On the third door's walk, the light fails, and something is standing there.
    if (dying && beginHaunt("still")) {
      story.torchScare = true;
      say("Batteries. It’s only the batteries.", 3.4);
    }
  }
  torch.fan.visible = torch.beam.visible = torch.bulb.visible = on;
}

// ---------------------------------------------------------------- Taxi
let cab = null,
  roadNodes = null;
const fares = [
  { from: [24.4, 9.5], to: [1.5, -20.5], where: "Cathedral Steps", talk: ["Straight up, then left at the top.", "You drive like my mum. That’s a compliment. Mostly."] },
  { from: [-2.4, -13], to: [24.3, -14.5], where: "the print works", talk: ["Not the bridge. I know there isn’t a bridge. Still.", "Mind the crates. I know a man who didn’t."] },
  { from: [19.6, 4.6], to: [-1.8, -4.5], where: "Friday Street", talk: ["No rush, dear. I’ve been late since 1974.", "There’s a letter I have to post. By hand."] },
  { from: [2.4, -4.6], to: [19.8, 18.2], where: "the florist’s", talk: ["Could you leave the window down? I like to hear the street.", "Slow down by the square, if you would."] },
];
function buildCab() {
  const g = cabGroup,
    y = 0xd9a32c,
    d = 0x1b2229;
  prop(g, "block", 0, 0.62, 0, 1.72, 0.52, 3.9, y);
  prop(g, "block", 0, 0.9, -1.35, 1.62, 0.12, 1.1, y);
  prop(g, "block", 0, 0.91, 1.5, 1.62, 0.1, 0.8, y);
  prop(g, "block", 0, 1.17, 0.18, 1.48, 0.52, 1.95, d);
  prop(g, "block", 0, 1.45, 0.18, 1.5, 0.08, 1.8, y);
  for (const s of [-1, 1]) {
    for (const z of [-0.72, 0.18, 1.08]) prop(g, "block", s * 0.72, 1.18, z, 0.07, 0.52, 0.08, y);
    for (let k = 0; k < 9; k++) prop(g, "block", s * 0.866, 0.7, -1.5 + k * 0.37, 0.012, 0.09, 0.18, k % 2 ? 0x17181a : 0xefe7d2);
    prop(g, "block", s * 0.6, 0.68, -1.96, 0.32, 0.2, 0.05, 0xfff2c4);
    prop(g, "block", s * 0.62, 0.7, 1.96, 0.3, 0.16, 0.05, 0xb5372c);
  }
  prop(g, "block", 0, 0.42, -1.97, 1.7, 0.14, 0.08, 0x9aa2a4);
  prop(g, "block", 0, 0.42, 1.97, 1.7, 0.14, 0.08, 0x9aa2a4);
  prop(g, "block", 0, 1.6, 0.05, 0.62, 0.2, 0.26, 0xffeeb0);
  sign(g, ["TAXI"], 0, 1.6, 0.185, 0.56, 0.17, "#ffe9a8", "#1c1a17", 66);
  cabGroup.userData.wheels = [];
  for (const s of [-1, 1])
    for (const z of [-1.25, 1.28]) {
      const h = new T.Group();
      h.position.set(s * 0.8, 0.33, z);
      const w = prop(h, "limb", 0, 0, 0, 0.64, 0.24, 0.64, 0x101418);
      w.rotation.z = PI / 2;
      prop(h, "limb", s * 0.11, 0, 0, 0.3, 0.05, 0.3, 0x8e9698).rotation.z = PI / 2;
      prop(h, "block", s * 0.137, 0, 0, 0.012, 0.26, 0.05, 0x5c6466);
      g.add(h);
      cabGroup.userData.wheels.push(h);
    }
  // Headlights on the road.
  const beam = new T.BufferGeometry();
  beam.setAttribute("position", new T.Float32BufferAttribute([-0.7, 0, -2, 0.7, 0, -2, 3, 0, -10.5, -0.7, 0, -2, 3, 0, -10.5, -3, 0, -10.5], 3));
  const m = new T.Mesh(beam, new T.MeshBasicMaterial({ color: 0xffdf9a, transparent: true, opacity: 0.17, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
  m.position.y = 0.09;
  g.add(m);
  for (const s of [-1, 1]) {
    const l = new T.Sprite(new T.SpriteMaterial({ map: halo, color: 0xffdf9a, blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
    l.position.set(s * 0.6, 0.68, -2.05);
    l.scale.setScalar(1.3);
    g.add(l);
  }
  // Painted arrows that show the way.
  const arrow = new T.Shape();
  arrow.moveTo(0, 0.55);
  arrow.lineTo(0.5, -0.1);
  arrow.lineTo(0.5, -0.42);
  arrow.lineTo(0, 0.16);
  arrow.lineTo(-0.5, -0.42);
  arrow.lineTo(-0.5, -0.1);
  const flat = new T.ShapeGeometry(arrow);
  flat.rotateX(-PI / 2);
  cabGroup.userData.arrows = new T.InstancedMesh(flat, new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.75, depthWrite: false, side: T.DoubleSide }), 12);
  cabGroup.userData.arrows.frustumCulled = false;
  scene.add(cabGroup.userData.arrows);
  const ring = new T.Mesh(new T.RingGeometry(1.75, 2.05, 28), new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.8, depthWrite: false, side: T.DoubleSide }));
  ring.rotation.x = -PI / 2;
  ring.position.y = 0.1;
  cabGroup.userData.ring = ring;
  scene.add(ring);
}
function startCab() {
  if (!cabGroup.children.length) buildCab();
  if (!roadNodes) {
    roadNodes = nodes.filter((n) => n.x < 27 && n.z < 24.5 && !blocked(n.x, n.z, 1.15)).map((n) => ({ x: n.x, z: n.z }));
    for (const n of roadNodes) n.links = roadNodes.filter((o) => o !== n && dist(n, o) < 4.2 && clear(n, o, 1.05));
  }
  const i = nextFare();
  cab = { x: 22, z: 17, dir: 0, v: 0, turn: 0, i, riding: false, stop: 0, said: 0, plan: 0, bump: 0 };
  cabGroup.visible = cabGroup.userData.ring.visible = cabGroup.userData.arrows.visible = true;
  p.model.root.visible = false;
  castOverride = castOverride.filter((a) => a !== p);
  hail(i);
  say("Push up to drive, sideways to steer, down to brake.", 5.5);
  if (sound.ctx && !sound.engine) {
    const c = sound.ctx,
      o = c.createOscillator(),
      o2 = c.createOscillator(),
      f = c.createBiquadFilter();
    sound.engine = c.createGain();
    sound.engine.gain.value = 0;
    o.type = "sawtooth";
    o2.type = "square";
    f.frequency.value = 260;
    o.connect(f);
    o2.connect(f);
    f.connect(sound.engine).connect(sound.master);
    o.start();
    o2.start();
    sound.engineHz = [o.frequency, o2.frequency];
  }
}
const nextFare = () => fares.findIndex((_, k) => !story.served[k]);
function hail(i) {
  if (i < 0) return;
  const f = fares[i],
    a = storyActors[i],
    road = { x: f.from[0], z: f.from[1] };
  // Wait on the nearest pavement, facing the road.
  const side = f.from[0] > 11 ? (f.from[0] > 22 ? 27.4 : 16.7) : f.from[0] > 0 ? 5.3 : -5.4;
  Object.assign(a, { x: side, z: road.z, dir: angle({ x: side, z: road.z }, road), speed: 0, gesture: true, stretch: false });
  a.model.root.visible = true;
  if (!castOverride.includes(a)) castOverride.push(a);
}
function cabTarget() {
  if (cab.i < 0) return { x: 22, z: 16.5 };
  const [x, z] = cab.riding ? fares[cab.i].to : fares[cab.i].from;
  return { x, z };
}
function cabGoals() {
  if (!cab) return [[], ""];
  const t = cabTarget(),
    f = fares[cab.i],
    text = cab.i < 0
      ? "Bring the cab back to the rank"
      : cab.riding
        ? "Drive " + locals[who(cab.i)].name + " to " + f.where + " · stop in the ring"
        : "Pick up " + locals[who(cab.i)].name + " · stop in the ring";
  return [[{ x: t.x, z: t.z, y: 2.1, r: 0, label: cab.i < 0 ? "Rank" : cab.riding ? f.where : locals[who(cab.i)].name, action: "Horn", act() {} }], text];
}
// Same search as people use, over ground wide enough for a car.
function roadTo(t) {
  const start = roadNodes.filter((n) => dist(n, cab) < 6 && clear(n, cab, 0.7)).sort((a, b) => dist(a, cab) - dist(b, cab)).slice(0, 6),
    cost = new Map(start.map((n) => [n, dist(n, cab)])),
    prev = new Map(),
    open = new Set(start),
    closed = new Set();
  while (open.size) {
    let v = null,
      low = Infinity;
    for (const n of open) {
      const f = cost.get(n) + dist(n, t);
      if (f < low) {
        low = f;
        v = n;
      }
    }
    open.delete(v);
    closed.add(v);
    if (dist(v, t) < 2.6 && clear(v, t, 0.6)) {
      const way = [t];
      while (v) {
        way.unshift(v);
        v = prev.get(v);
      }
      return way;
    }
    for (const n of v.links) {
      if (closed.has(n)) continue;
      const f = cost.get(v) + dist(v, n);
      if (f < (cost.get(n) ?? Infinity)) {
        cost.set(n, f);
        prev.set(n, v);
        open.add(n);
      }
    }
  }
  return [t];
}
function cabFits(x, z, f) {
  for (const k of [-1.15, 0, 1.15]) if (blocked(x + sin(f) * k, z - cos(f) * k, 0.8)) return false;
  return true;
}
function drive(dt) {
  roomTime += dt;
  const c = cab,
    steer = clamp(stick.x + +!!keys.KeyD - !!keys.KeyA, -1, 1),
    gas = clamp(stick.z + +!!keys.KeyW - !!keys.KeyS, -1, 1),
    top = 7.6;
  if (glance) return;
  // Pushing sideways still rolls forward, so a thumb never has to be exact.
  const want = gas > -0.25 ? Math.max(gas, Math.abs(steer) * 0.42) : gas;
  if (want > 0.12) c.v += (want * top - c.v) * dt * (c.v < want * top ? 1.05 : 1.8);
  else if (want < -0.25) c.v += (c.v > 0.2 ? -9.5 : -2.4 * (1 + c.v / 2.6)) * dt;
  else c.v *= Math.exp(-dt * 1.7);
  if (want < -0.25 && c.v < -2.6) c.v = -2.6;
  c.turn += (steer - c.turn) * Math.min(1, dt * 7);
  const f = c.dir + c.turn * dt * 1.75 * clamp(Math.abs(c.v) / 2.4) * Math.sign(c.v || 1) * (1.12 - 0.04 * Math.abs(c.v)),
    x = c.x + sin(f) * c.v * dt,
    z = c.z - cos(f) * c.v * dt;
  if (cabFits(x, z, f)) Object.assign(c, { x, z, dir: f });
  else if (cabFits(c.x, c.z, f)) {
    c.dir = f;
    // Scrape along instead of sticking.
    if (cabFits(x, c.z, f)) c.x = x;
    else if (cabFits(c.x, z, f)) c.z = z;
    knock();
  } else knock();
  // Ease off a corner instead of grinding against it.
  if (c.x !== x || c.z !== z)
    for (const o of [0.03, -0.03, 0.08, -0.08, 0.16, -0.16]) {
      const nx = c.x + cos(f) * o,
        nz = c.z + sin(f) * o;
      if (!cabFits(nx, nz, f) || !cabFits(nx + sin(f) * c.v * dt, nz - cos(f) * c.v * dt, f)) continue;
      Object.assign(c, { x: nx, z: nz, dir: f });
      break;
    }
  function knock() {
    if (Math.abs(c.v) > 2.2 && c.bump <= 0) {
      c.bump = 1.4;
      sound.tone(95, 40, 0.2, 0.34);
      sound.puff(640, 0.14, 0.36);
      if (c.riding) remarks(c.i, ["Whoa!", "Was that a kerb or a person?", "I’m fine. I’m fine.", "It’s all right. Nobody loved that crate."][c.i], 2.6);
    }
    c.v *= Math.exp(-dt * 9);
  }
  c.bump -= dt;
  p.x = c.x;
  p.z = c.z;
  p.dir = p.yaw = c.dir;
  p.speed = 0;
  const lean = clamp(c.turn * c.v * 0.006, -0.05, 0.05);
  cabGroup.position.set(c.x, 0.05, c.z);
  cabGroup.rotation.set(0, -c.dir, lean);
  c.roll = (c.roll || 0) + (c.v * dt) / 0.32;
  cabGroup.userData.wheels.forEach((w, k) => w.rotation.set(-c.roll, k % 2 === 0 ? -c.turn * 0.4 : 0, 0, "YXZ"));
  if (sound.engine) {
    const t = sound.ctx.currentTime,
      hz = 38 + Math.abs(c.v) * 8.5;
    sound.engineHz[0].setTargetAtTime(hz, t, 0.08);
    sound.engineHz[1].setTargetAtTime(hz * 1.503, t, 0.08);
    sound.engine.gain.setTargetAtTime(0.05 + Math.abs(c.v) * 0.008, t, 0.1);
  }
  const target = cabTarget(),
    d = dist(c, target);
  if ((c.plan -= dt) <= 0) {
    c.plan = 0.45;
    drawArrows(roadTo(target));
  }
  const ring = cabGroup.userData.ring;
  ring.position.set(target.x, 0.1, target.z);
  ring.scale.setScalar(1 + 0.05 * sin(roomTime * 4));
  // Wave them down, let them in, talk, and let them out.
  if (d < 2.3 && Math.abs(c.v) < 0.9) c.stop += dt;
  else c.stop = 0;
  if (c.riding) {
    c.trip += dt;
    const line = rideTalk(c.i)[c.said];
    if (line && c.trip > [3, 7.6][c.said]) {
      c.said++;
      remarks(c.i, line, 4.6);
    }
  }
  if (c.stop > 0.55) {
    c.stop = 0;
    c.v = 0;
    if (c.i < 0) {
      room("bar");
      return;
    }
    const a = storyActors[c.i];
    sound.tone(140, 74, 0.1, 0.22);
    if (!c.riding) {
      c.riding = true;
      c.trip = c.said = 0;
      a.gesture = false;
      a.model.root.visible = false;
      castOverride = castOverride.filter((o) => o !== a);
      remarks(c.i, "To " + fares[c.i].where + ", please.", 3);
    } else {
      const i = c.i,
        f_ = c.dir - PI / 2;
      Object.assign(a, { x: c.x + sin(f_) * 1.5, z: c.z - cos(f_) * 1.5, dir: c.dir + PI / 2, gesture: false });
      a.model.root.visible = true;
      castOverride.push(a);
      c.riding = false;
      c.i = -2;
      serveTalk(i, () => {
        story.served[i] = true;
        if (who(i) < 4) story.met[i] = true;
        a.model.root.visible = false;
        castOverride = castOverride.filter((o) => o !== a);
        c.i = nextFare();
        hail(c.i);
        persist();
      });
    }
  }
}
function drawArrows(way) {
  const mesh = cabGroup.userData.arrows,
    at = new T.Matrix4(),
    turn = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0);
  let n = 0,
    from = cab,
    left = 4.4;
  for (const to of way) {
    const d = dist(from, to),
      f = angle(from, to);
    while (left < d && n < 12) {
      at.compose(new T.Vector3(from.x + sin(f) * left, 0.1, from.z - cos(f) * left), turn.setFromAxisAngle(up, -f), new T.Vector3(1, 1, 1));
      mesh.setMatrixAt(n++, at);
      left += 2.3;
    }
    left -= d;
    from = to;
    if (n >= 12) break;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
}
function cabCamera() {
  const c = cab;
  c.look ??= c.dir;
  c.look += delta(c.dir, c.look) * 0.09;
  let far = 6.1;
  while (far > 2.6 && blocked(c.x - sin(c.look) * far, c.z + cos(c.look) * far, 0.3, 3)) far -= 0.35;
  cam.fov = 58 + Math.abs(c.v) * 0.7;
  cam.position.set(c.x - sin(c.look) * far, 2.95 + (6.1 - far) * 0.32, c.z + cos(c.look) * far);
  cam.lookAt(c.x + sin(c.look) * 3.4, 1.05, c.z - cos(c.look) * 3.4);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  street.uniforms.focus.value.set(c.x, c.z, far, 1);
}
function horn() {
  for (const hz of [392, 494]) sound.tone(hz, hz, 0.34, 0.13, 0, "square");
}
