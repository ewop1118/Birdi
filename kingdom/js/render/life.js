/* Sovereign · render/life.js
   The small life of the world map, all of it decorative and cheap:
   - townsfolk walking the streets of towns near the camera, and guards pacing inside the walls
     (two instanced meshes for every person in the world: bodies, tinted per person, and heads);
   - flocks of birds wheeling over the land by day, and skeins of geese on passage in spring and autumn;
   - merchant cogs sailing between known harbours along real sea lanes;
   - families of ducks paddling on the lakes and ponds near the camera;
   - fishing boats that row out from fishing towns in the morning, fish through the day and come
     home in the evening, lying at the shore by night.
   Nothing here touches the simulation, and the counts follow the graphics profile. */
import { festival } from "../sim/spectacles.js";
import * as THREE from "three";
import { G, ctrl, K } from "../sim/state.js";
import { W, idx, elev } from "../world/worldgen.js";
import { findPath } from "../world/path.js";
import { seaCost } from "../sim/naval.js";
import { grid, T_LAND, T_WATER, bcount } from "../sim/city.js";
import { BUILDINGS } from "../data/defs.js";
import { Crowd, ROLE, POSE } from "./folk.js";
import { knownSettlement } from "../sim/explore.js";
import { Mesher } from "./mesher.js";
import { clamp, dist } from "../core/util.js";

const TILE = 0.28;
/* clothes by trade: undyed wool and russet for the poor, madder and woad for townsfolk, deep dyes for the rich */
const DRESS = {
  0: [0x8a7a5a, 0x7a5a3a, 0x9a8a6a, 0x6a6a4a, 0x8a4a3a, 0x5a6a7a, 0xa89878],
  1: [0x6a2a2a, 0x2a4a3a, 0x5a3a1a, 0x3a3a5a, 0x7a5a2a],
  3: [0x7a1a2a, 0x1a2a6a, 0x4a1a5a, 0x1a4a2a, 0x8a6a1a],
  4: [0x6a5a4a, 0x5a5048, 0x7a6248, 0x4a4a42],
  5: [0x9a8a5a, 0x7a6a3a, 0x6a7a4a, 0xa09060],
  6: [0x4a5a6a, 0x5a6a6a, 0x3a4a5a, 0x6a6a5a],
  7: [0x5a4030, 0x3a3430, 0x6a6058, 0x2a2626],
};
const WOMEN = [0x9a3a3a, 0x3a5a8a, 0x6a7a3a, 0x8a6a8a, 0xb09060, 0x4a6a6a, 0x9a6a3a, 0x7a3a5a];
const dress = (role, fem) => { const a = fem && (role === 0 || role === 1) ? WOMEN : DRESS[role] || DRESS[0]; return a[Math.floor(Math.random() * a.length)]; };
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export class Life {
  constructor(w3) {
    this.w3 = w3;
    const Q = w3.Q;
    this.maxPeople = Q.id === "low" ? 90 : Q.id === "high" ? 420 : 220;
    this.maxShips = Q.id === "low" ? 3 : Q.id === "high" ? 10 : 6;
    this.flocks = Q.id === "low" ? 1 : Q.id === "high" ? 4 : 2;
    // people: low-poly villagers in their trades, drawn and animated by one shared crowd mesh
    this.crowd = new Crowd(w3.scene, this.maxPeople);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    this.people = [];
    this.towns = new Map();
    this._smokeInit(Q);
    // carts: a horse in the shafts of a two-wheeled cart with its load; facing +z, the way it goes
    this.cartMax = Q.id === "low" ? 8 : Q.id === "high" ? 28 : 16;
    const cm = new Mesher();
    const HORSE = 0x6a4a30, HDARK = 0x2a2018;
    cm.box(0, 0.1, 0.1, 0.07, 0.075, 0.2, HORSE).box(0, 0.16, 0.22, 0.045, 0.08, 0.05, HORSE).box(0, 0.2, 0.26, 0.04, 0.04, 0.09, HORSE).box(0, 0.19, 0.195, 0.012, 0.06, 0.05, HDARK);
    for (const [lx, lz] of [[0.025, 0.18], [-0.025, 0.18], [0.025, 0.03], [-0.025, 0.03]]) cm.box(lx, 0, lz, 0.018, 0.1, 0.018, HORSE).box(lx, 0, lz, 0.02, 0.015, 0.02, HDARK);
    cm.box(0, 0.13, -0.005, 0.012, 0.06, 0.012, HDARK); // the tail
    cm.box(0.045, 0.085, 0.02, 0.008, 0.008, 0.2, 0x5a3a22).box(-0.045, 0.085, 0.02, 0.008, 0.008, 0.2, 0x5a3a22); // shafts
    cm.box(0, 0.07, -0.13, 0.15, 0.025, 0.22, 0x8a6a44).box(0.073, 0.095, -0.13, 0.006, 0.04, 0.22, 0x6b4a2e).box(-0.073, 0.095, -0.13, 0.006, 0.04, 0.22, 0x6b4a2e);
    for (const wx of [0.085, -0.085]) cm.addGeo(new THREE.CylinderGeometry(1, 1, 1, 10).toNonIndexed(), 0x4a3422, wx, 0.055, -0.13, 0.055, 0.014, 0.055, 0, 0, Math.PI / 2);
    // the load, tinted per cart: sacks of grain, barrels, timber or hay
    cm.sphere(-0.035, 0.115, -0.08, 0.035, 0xffffff, 5, 0.8).sphere(0.03, 0.115, -0.11, 0.035, 0xffffff, 5, 0.8).cyl(0, 0.095, -0.18, 0.035, 0.07, 0xffffff, 6);
    this.cartMesh = new THREE.InstancedMesh(cm.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), this.cartMax);
    this.cartMesh.count = 0; this.cartMesh.frustumCulled = false;
    w3.scene.add(this.cartMesh);
    this.carts = [];
    const c = new THREE.Color();
    // birds: a shallow V, flapped by squashing the instance
    const bm = new Mesher();
    bm.box(-0.09, 0, 0, 0.18, 0.012, 0.05, 0x2a2420, 0).box(0.09, 0, 0, 0.18, 0.012, 0.05, 0x2a2420, 0);
    const bg = bm.build();
    // tilt the wings up into a V
    const p = bg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.abs(p.getX(i)) * 0.35);
    this.birdMesh = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0x2a2420 }), this.flocks * 9);
    this.birdMesh.count = 0; this.birdMesh.frustumCulled = false;
    w3.scene.add(this.birdMesh);
    this.birds = [];
    for (let f = 0; f < this.flocks; f++) {
      const fl = { cx: w3.cam.x + (Math.random() - 0.5) * 30, cz: w3.cam.z + (Math.random() - 0.5) * 30, r: 5 + Math.random() * 6, h: 5 + Math.random() * 4, sp: (0.18 + Math.random() * 0.12) * (Math.random() < 0.5 ? -1 : 1), a: Math.random() * 6.28, mig: f === 0 };
      for (let k = 0; k < 9; k++) this.birds.push({ fl, k, da: (k - 4) * 0.05 + Math.random() * 0.03, dr: (Math.random() - 0.5) * 1.2, dh: (Math.random() - 0.5) * 0.8, ph: Math.random() * 6.28 });
    }
    // ducks: a brown body and a green-headed drake or brown duck, in small families
    const dm = new Mesher();
    dm.sphere(0, 0.012, 0, 0.022, 0x7a5a3a, 5, 0.55).sphere(0.02, 0.028, 0, 0.011, 0xffffff, 5).box(0.032, 0.024, 0, 0.012, 0.005, 0.008, 0xd8a030);
    this.duckMax = Q.id === "low" ? 12 : Q.id === "high" ? 40 : 24;
    this.duckMesh = new THREE.InstancedMesh(dm.build(), mat, this.duckMax);
    this.duckMesh.count = 0; this.duckMesh.frustumCulled = false;
    for (let i = 0; i < this.duckMax; i++) this.duckMesh.setColorAt(i, c.setHex(i % 3 === 0 ? 0x2f6a3a : 0x8a6a48));
    w3.scene.add(this.duckMesh);
    // when the lakes freeze the ducks leave, and the townsfolk come out to skate in long loops
    const sk = new Mesher();
    sk.box(-0.01, 0, 0, 0.012, 0.026, 0.012, 0x3a3028).box(0.01, 0, 0, 0.012, 0.026, 0.012, 0x3a3028).box(0, 0.024, 0, 0.04, 0.03, 0.024, 0xffffff).sphere(0, 0.064, 0, 0.012, 0xe0b890, 5).box(0, 0.08, 0, 0.026, 0.01, 0.026, 0xffffff);
    this.skateMesh = new THREE.InstancedMesh(sk.build(), mat, this.duckMax);
    this.skateMesh.count = 0; this.skateMesh.frustumCulled = false;
    for (let i = 0; i < this.duckMax; i++) this.skateMesh.setColorAt(i, c.setHex([0xa03028, 0x2f4a7a, 0x6a7a30, 0x8a5a2a, 0x7a2a5a][i % 5]));
    w3.scene.add(this.skateMesh);
    this.duckT = 0; this.duckGroups = [];
    // fishing boats: a little hull, a mast and a patched brown sail
    const fm = new Mesher();
    fm.box(0, 0, 0, 0.16, 0.035, 0.06, 0x5a3a20).box(0, 0.035, 0, 0.15, 0.008, 0.055, 0x7a5a38).box(0.01, 0.035, 0, 0.008, 0.13, 0.008, 0x4a3420).box(0.01, 0.06, 0.004, 0.07, 0.08, 0.004, 0xb09068);
    this.boatMax = Q.id === "low" ? 6 : Q.id === "high" ? 18 : 10;
    this.boatMesh = new THREE.InstancedMesh(fm.build(), mat, this.boatMax);
    this.boatMesh.count = 0; this.boatMesh.frustumCulled = false; this.boatMesh.castShadow = false;
    w3.scene.add(this.boatMesh);
    this.harbours = new Map();
    // fireflies over the meadows on summer nights: one points cloud, blinking in the shader
    this.flyN = Q.id === "low" ? 0 : Q.id === "high" ? 140 : 70;
    if (this.flyN) {
      const fg = new THREE.BufferGeometry();
      this.flyPos = new Float32Array(this.flyN * 3);
      const ph = new Float32Array(this.flyN);
      for (let i = 0; i < this.flyN; i++) ph[i] = Math.random() * 40;
      fg.setAttribute("position", new THREE.BufferAttribute(this.flyPos, 3));
      fg.setAttribute("aPh", new THREE.BufferAttribute(ph, 1));
      this.flyU = { uT: { value: 0 }, uA: { value: 0 }, uPx: { value: 1 } };
      this.flies = new THREE.Points(fg, new THREE.ShaderMaterial({
        uniforms: this.flyU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: "attribute float aPh; uniform float uT, uPx; varying float vB; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float b = sin(uT * 1.7 + aPh) * 0.5 + 0.5; vB = pow(b, 6.0); gl_PointSize = uPx * (3.0 + 7.0 * vB) * (22.0 / -mv.z); gl_Position = projectionMatrix * mv; }",
        fragmentShader: "uniform float uA; varying float vB; void main(){ vec2 c = gl_PointCoord - 0.5; float d = 1.0 - smoothstep(0.0, 0.5, length(c)); gl_FragColor = vec4(vec3(0.85, 1.0, 0.35) * d * (0.25 + 1.4 * vB) * uA, 1.0); }",
      }));
      this.flies.frustumCulled = false; this.flies.visible = false;
      w3.scene.add(this.flies);
      this.flyCx = -999; this.flyCz = -999;
    }
    // grazing beasts round the towns that keep pastures: sheep (with lambs in spring) and cattle
    const sm = new Mesher();
    sm.sphere(0, 0.026, 0, 0.022, 0xffffff, 6, 0.72).box(0.024, 0.022, 0, 0.014, 0.016, 0.013, 0x2a2420).box(0.03, 0.032, 0, 0.004, 0.006, 0.02, 0x2a2420);
    for (const [lx, lz] of [[0.012, 0.008], [0.012, -0.008], [-0.012, 0.008], [-0.012, -0.008]]) sm.box(lx, 0, lz, 0.005, 0.014, 0.005, 0x2a2420);
    this.flockMax = Q.id === "low" ? 30 : Q.id === "high" ? 90 : 56;
    this.flockMesh = new THREE.InstancedMesh(sm.build(), mat, this.flockMax);
    this.flockMesh.count = 0; this.flockMesh.frustumCulled = false;
    w3.scene.add(this.flockMesh);
    this.flocksAt = []; this.flockT = 0;
    // merchant ships
    this.ships = [];
    this.routeT = 0;
    this._assignT = 0;
    this.d = new THREE.Object3D();
    this.t = 0;
  }
  dispose() {
    this.crowd.dispose(); this.w3.scene.remove(this.cartMesh); this.cartMesh.geometry.dispose(); this.w3.scene.remove(this.smoke); this.smoke.geometry.dispose(); this.smoke.material.dispose();
    for (const m of [this.birdMesh, this.duckMesh, this.skateMesh, this.boatMesh, this.flockMesh, this.flies].filter(Boolean)) { this.w3.scene.remove(m); m.geometry.dispose(); }
    for (const sh of this.ships) this._drop(sh);
  }

  update(dt) {
    this.t += dt;
    const w3 = this.w3;
    this._people(dt, w3);
    this._smokeStep(dt, w3);
    this._birds(dt, w3);
    this._ducks(dt, w3);
    this._grazing(dt, w3);
    this._ships(dt, w3);
    this._boats(dt, w3);
    this._fireflies(dt, w3);
  }

  /* ---------- sheep and cattle ----------
     Flocks graze in the fields outside farming towns, more and with cattle where there are pastures: each
     beast crops the grass, takes a few steps, and crops again. Lambs run with the ewes in spring;
     in winter the flocks are folded and the fields are empty. */
  _grazing(dt, w3) {
    const season = Math.floor((G.s.day % 360) / 90);
    if (season === 3 || w3.cam.dist > 40 || (w3.night || 0) > 0.55 || G.s.weather.type === "storm") { this.flockMesh.count = 0; return; }
    this.flockT -= dt;
    if (this.flockT <= 0) {
      this.flockT = 2.5;
      const wd = G.world, e = G.explored;
      const near = G.s.settlements.filter((st) => !st.siege && knownSettlement(st) && (bcount(st, "pasture") || bcount(st, "farm")) && Math.hypot(st.x - w3.cam.x, st.y - w3.cam.z) < w3.cam.dist * 0.9 + 6)
        .sort((a, b) => Math.hypot(a.x - w3.cam.x, a.y - w3.cam.z) - Math.hypot(b.x - w3.cam.x, b.y - w3.cam.z));
      const keep = new Set(near.map((st) => st.id));
      this.flocksAt = this.flocksAt.filter((f) => keep.has(f.sid));
      let used = this.flocksAt.reduce((a, f) => a + f.beasts.length, 0);
      for (const st of near) {
        if (used >= this.flockMax) break;
        if (this.flocksAt.some((f) => f.sid === st.id)) continue;
        const sp = w3.townSpots[st.id];
        const pa = bcount(st, "pasture"), groups = pa ? 1 + Math.min(2, pa) : 1;
        for (let gi = 0; gi < groups && used < this.flockMax; gi++) {
          // a patch of open, dry, gentle ground beside the town
          let fx = 0, fz = 0, okSpot = false;
          for (let tries = 0; tries < 14 && !okSpot; tries++) {
            const a = (st.id * 2.4 + gi * 2.1 + tries * 2.39) % 6.283, r = sp.r + 0.45 + ((st.id + tries) % 5) * 0.18;
            fx = sp.x + Math.cos(a) * r; fz = sp.y + Math.sin(a) * r;
            const ix = Math.floor(fx), iz = Math.floor(fz);
            if (ix < 1 || iz < 1 || ix >= W - 1 || iz >= wd.H - 1) continue;
            const c = idx(ix, iz), b = wd.biome[c];
            if (b <= 2 || b === 5 || b === 6 || b >= 8 && b <= 10 || (wd.lake && wd.lake[c]) || (e && !e[c])) continue;
            const g0 = w3.groundAt(fx, fz), g1 = w3.groundAt(fx + 0.5, fz), g2 = w3.groundAt(fx, fz + 0.5);
            if (g0 < 0.05 || Math.abs(g1 - g0) > 0.32 || Math.abs(g2 - g0) > 0.32) continue;
            okSpot = true;
          }
          if (!okSpot) continue;
          const cattle = (pa > 0 && gi === 1) || (!pa && st.id % 4 === 0);
          const n = Math.min(this.flockMax - used, cattle ? 3 + (st.id % 3) : 6 + (st.id % 6));
          const beasts = [];
          for (let k = 0; k < n; k++) {
            const lamb = !cattle && season === 0 && k % 3 === 2;
            beasts.push({ ox: (Math.random() - 0.5) * 0.8, oz: (Math.random() - 0.5) * 0.55, face: Math.random() * 6.28, wait: Math.random() * 4, tx: 0, tz: 0, lamb, cattle });
          }
          this.flocksAt.push({ sid: st.id, x: fx, z: fz, beasts });
          used += n;
        }
      }
    }
    const d = this.d;
    let i = 0;
    const col = new THREE.Color();
    for (const f of this.flocksAt) {
      for (const bt of f.beasts) {
        if (i >= this.flockMax) break;
        bt.wait -= dt;
        if (bt.wait <= 0 && !bt.walking) { bt.walking = true; const a = Math.random() * 6.28, st = 0.06 + Math.random() * 0.12; bt.tx = clamp(bt.ox + Math.cos(a) * st, -0.45, 0.45); bt.tz = clamp(bt.oz + Math.sin(a) * st, -0.32, 0.32); }
        if (bt.walking) {
          const dx = bt.tx - bt.ox, dz = bt.tz - bt.oz, dd = Math.hypot(dx, dz), spd = (bt.lamb ? 0.09 : 0.05) * dt;
          bt.face += angDiff(bt.face, Math.atan2(-dz, dx)) * Math.min(1, dt * 5);
          if (dd <= spd) { bt.ox = bt.tx; bt.oz = bt.tz; bt.walking = false; bt.wait = 2 + Math.random() * 6; } else { bt.ox += dx / dd * spd; bt.oz += dz / dd * spd; }
        }
        const x = f.x + bt.ox, z = f.z + bt.oz;
        d.position.set(x, w3.groundAt(x, z) + (bt.walking && bt.lamb ? Math.abs(Math.sin(this.t * 14 + bt.ox * 9)) * 0.008 : 0), z);
        // heads down to graze while standing
        d.rotation.set(0, bt.face, bt.walking ? 0 : -0.18, "YXZ");
        d.scale.setScalar((bt.cattle ? 1.5 : bt.lamb ? 0.6 : 1) * 1.15);
        d.updateMatrix();
        this.flockMesh.setMatrixAt(i, d.matrix);
        this.flockMesh.setColorAt(i, col.setHex(bt.cattle ? (bt.ox > 0 ? 0x6a4a30 : 0x8a6a48) : bt.lamb ? 0xf4f0e6 : 0xd8d2c4));
        i++;
      }
    }
    d.rotation.order = "XYZ";
    this.flockMesh.count = i;
    this.flockMesh.instanceMatrix.needsUpdate = true;
    if (this.flockMesh.instanceColor) this.flockMesh.instanceColor.needsUpdate = true;
  }

  /* ---------- fireflies ---------- */
  _fireflies(dt, w3) {
    if (!this.flyN) return;
    const s = G.s, season = Math.floor((s.day % 360) / 90); // 0 spring .. 3 winter
    const want = (season === 1 || (season === 0 && s.day % 90 > 60)) && s.weather.type === "clear" && w3.cam.dist < 42 ? clamp(((w3.night || 0) - 0.4) / 0.4, 0, 1) : 0;
    const u = this.flyU;
    u.uA.value += (want - u.uA.value) * Math.min(1, dt * 0.6);
    u.uT.value = this.t;
    u.uPx.value = w3.renderer.getPixelRatio();
    this.flies.visible = u.uA.value > 0.02;
    if (!this.flies.visible) return;
    // scatter them over dry land around the view when it moves far; let them drift otherwise
    const cx = w3.cam.x, cz = w3.cam.z, R = Math.min(9, w3.cam.dist * 0.32), p = this.flyPos, wd = G.world;
    const re = Math.hypot(cx - this.flyCx, cz - this.flyCz) > R * 0.6;
    if (re) { this.flyCx = cx; this.flyCz = cz; }
    for (let i = 0; i < this.flyN; i++) {
      let x = p[i * 3], z = p[i * 3 + 2];
      if (re || Math.hypot(x - cx, z - cz) > R * 1.3) {
        for (let k = 0; k < 6; k++) {
          x = cx + (Math.random() - 0.5) * 2 * R; z = cz + (Math.random() - 0.5) * 2 * R;
          const c = idx(clamp(Math.floor(x), 0, W - 1), clamp(Math.floor(z), 0, wd.H - 1));
          if (wd.h[c] > 0.01 && !wd.lake?.[c] && wd.h[c] < 0.45) break;
        }
        p[i * 3 + 1] = -1; // ground it below
      }
      const t = this.t * 0.3 + i;
      x += Math.sin(t * 1.3) * dt * 0.05; z += Math.cos(t * 0.9) * dt * 0.05;
      const g = Math.max(0, w3.groundAt(clamp(x, 0, W - 1), clamp(z, 0, wd.H - 1)));
      p[i * 3] = x; p[i * 3 + 2] = z; p[i * 3 + 1] = g + 0.06 + (Math.sin(t * 2.1) * 0.5 + 0.5) * 0.12;
    }
    this.flies.geometry.attributes.position.needsUpdate = true;
  }

  /* ---------- fishing boats ---------- */
  // where a fishing town's boats put out: from its dock straight out to sea, as far as the water goes
  _harbour(st) {
    let hb = this.harbours.get(st.id);
    if (hb !== undefined) return hb;
    hb = null;
    if (st.coastal && st.dock) {
      let dx = st.dock.x - st.x, dz = st.dock.y - st.y;
      const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      const h = G.world.h;
      let reach = 0;
      for (let k = 1; k <= 8; k++) { const x = Math.floor(st.dock.x + 0.5 + dx * k * 0.6), z = Math.floor(st.dock.y + 0.5 + dz * k * 0.6); if (x < 0 || z < 0 || x >= W || h[idx(x, z)] > 0) break; reach = k * 0.6; }
      if (reach >= 1.2) hb = { x: st.dock.x + 0.5, z: st.dock.y + 0.5, dx, dz, reach };
    }
    this.harbours.set(st.id, hb);
    return hb;
  }
  _boats(dt, w3) {
    const m = this.boatMesh;
    if (w3.cam.dist > 45 || G.s.weather.type === "storm") { m.count = 0; return; }
    const tod = w3.tod ?? 0.4;
    const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    let n = 0;
    const d = this.d;
    for (const st of G.s.settlements) {
      if (n >= this.boatMax) break;
      if (!st.coastal || st.blockaded || st.siege || !st.b.some((b) => b.t === "fishery" && !b.prog)) continue;
      if (Math.abs(st.x - w3.cam.x) > 30 || Math.abs(st.y - w3.cam.z) > 30 || !knownSettlement(st)) continue;
      const hb = this._harbour(st);
      if (!hb) continue;
      const boats = Math.min(3, 1 + st.b.filter((b) => b.t === "fishery").reduce((a, b) => a + b.lvl, 0));
      for (let i = 0; i < boats && n < this.boatMax; i++) {
        const seed = st.id * 13 + i * 7;
        const lag = ((seed % 5) - 2) * 0.012; // they do not all leave at once
        const o = ss(0.27 + lag, 0.38 + lag, tod) * (1 - ss(0.62 + lag, 0.72 + lag, tod));
        const far = 0.35 + o * hb.reach * (0.6 + (seed % 3) * 0.15);
        const side = (i - (boats - 1) / 2) * 0.45 * (0.4 + o);
        const drift = o > 0.9 ? Math.sin(this.t * 0.15 + seed) * 0.25 : 0;
        const x = hb.x + hb.dx * far - hb.dz * (side + drift), z = hb.z + hb.dz * far + hb.dx * (side + drift);
        const rowing = o > 0.05 && o < 0.95;
        d.position.set(x, 0.015 + Math.sin(this.t * 1.7 + seed) * 0.008, z);
        // facing out to sea in the morning, home in the afternoon, broadside while fishing
        const head = Math.atan2(-hb.dz, hb.dx) + (tod > 0.5 ? Math.PI : 0) + (rowing ? 0 : Math.PI / 2);
        d.rotation.set(Math.sin(this.t * 1.3 + seed) * 0.08, head, Math.sin(this.t * 1.1 + seed) * 0.05);
        d.scale.setScalar(1.6);
        d.updateMatrix();
        m.setMatrixAt(n++, d.matrix);
      }
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  }

  /* ---------- ducks ---------- */
  _ducks(dt, w3) {
    const lakes = G.world.lakes || [];
    const frozen = (w3.shared.uSnow.value || 0) > 0.6;
    if (!lakes.length || w3.cam.dist > 45 || (w3.night || 0) > 0.6) { this.duckMesh.count = 0; this.skateMesh.count = 0; return; }
    this.duckT -= dt;
    if (this.duckT <= 0) {
      // every few seconds, settle families on the explored lakes nearest the camera
      this.duckT = 3;
      const e = G.explored;
      const near = lakes.map((L, li) => {
        // the most open water: the lake cell with the most lake around it
        if (!L.mid) {
          const set = new Set(L.cells);
          let best = L.cells[0], bn = -1;
          for (const c of L.cells) { const x = c % W, y = (c / W) | 0; let n = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (set.has(c + b * W + a)) n++; if (n > bn) { bn = n; best = c; } }
          L.mid = { c: best, open: bn };
        }
        return { L, li, x: (L.mid.c % W) + 0.5, z: ((L.mid.c / W) | 0) + 0.5 };
      })
        .filter((o) => (!e || e[idx(Math.floor(o.x), Math.floor(o.z))]) && Math.hypot(o.x - w3.cam.x, o.z - w3.cam.z) < 40)
        .sort((a, b) => Math.hypot(a.x - w3.cam.x, a.z - w3.cam.z) - Math.hypot(b.x - w3.cam.x, b.z - w3.cam.z));
      const keep = new Set(near.map((o) => o.li));
      this.duckGroups = this.duckGroups.filter((g) => keep.has(g.li));
      for (const o of near) {
        if (this.duckGroups.length * 5 >= this.duckMax) break;
        if (this.duckGroups.some((g) => g.li === o.li)) continue;
        const r = o.L.mid.open >= 20 ? 0.55 : o.L.mid.open >= 12 ? 0.35 : 0.15;
        this.duckGroups.push({ li: o.li, x: o.x, z: o.z, y: elev(o.L.level) - 0.035, r, a: Math.random() * 6.28, sp: (0.08 + Math.random() * 0.08) * (Math.random() < 0.5 ? -1 : 1), n: 2 + Math.floor(Math.random() * 4) });
      }
    }
    const d = this.d;
    let i = 0;
    if (frozen) {
      // skaters glide in wide ovals, each a little behind the last, leaning into the turn
      this.duckMesh.count = 0;
      for (const g of this.duckGroups) {
        g.a += g.sp * dt * 2.2;
        const R = Math.max(0.3, g.r * 1.6);
        for (let k = 0; k < g.n + 1 && i < this.duckMax; k++) {
          const a = g.a - k * 0.5 * Math.sign(g.sp) + (k % 2) * 0.12, rr = R * (0.8 + ((k * 37) % 10) / 25);
          const x = g.x + Math.cos(a) * rr * 1.3, z = g.z + Math.sin(a) * rr * 0.8;
          d.position.set(x, g.y + 0.035, z);
          const sg = Math.sign(g.sp), tx = -Math.sin(a) * sg * 1.3, tz = Math.cos(a) * sg * 0.8;
          d.rotation.set(0.22 * sg + Math.sin(this.t * 3 + k) * 0.05, Math.atan2(-tz, tx), 0, "YXZ");
          d.scale.setScalar(1);
          d.updateMatrix();
          this.skateMesh.setMatrixAt(i++, d.matrix);
        }
      }
      d.rotation.order = "XYZ";
      this.skateMesh.count = i;
      this.skateMesh.instanceMatrix.needsUpdate = true;
      return;
    }
    this.skateMesh.count = 0;
    for (const g of this.duckGroups) {
      g.a += g.sp * dt;
      for (let k = 0; k < g.n && i < this.duckMax; k++) {
        const a = g.a - k * 0.22 * Math.sign(g.sp), rr = g.r * (1 + Math.sin(g.a * 0.7 + k) * 0.15);
        const x = g.x + Math.cos(a) * rr, z = g.z + Math.sin(a) * rr;
        d.position.set(x, g.y + Math.sin(this.t * 2 + k) * 0.003, z);
        const sg = Math.sign(g.sp), tx = -Math.sin(a) * sg, tz = Math.cos(a) * sg;
        d.rotation.set(0, Math.atan2(-tz, tx), 0);
        d.scale.setScalar(k === 0 ? 1.1 : 1);
        d.updateMatrix();
        this.duckMesh.setMatrixAt(i++, d.matrix);
      }
    }
    this.duckMesh.count = i;
    this.duckMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- townsfolk ----------
     Each person has a trade and a home, and goes about the day along the streets: farmers to their
     fields with a hoe, smiths to the forge, fishers to the quay to cast a line, merchants to the
     market, monks to the church, nobles between the keep and the square, guards to the gates and
     along the walls. Paths run over road tiles where the streets connect, and over open ground
     where they don't, never over water. */
  _town(st, g) {
    const key = st.b.map((b) => b.t[0] + b.x + "," + b.y + (b.prog ? "p" : "")).join("");
    let T = this.towns.get(st.id);
    if (T && T.key === key && T.g === g) return T;
    const n = g.size, road = new Uint8Array(n * n), occ = new Array(n * n).fill(null);
    for (const b of st.b) {
      if (b.x < 0 || !BUILDINGS[b.t]) continue;
      const sz = BUILDINGS[b.t].size || 1;
      for (let dy = 0; dy < sz; dy++) for (let dx = 0; dx < sz; dx++) {
        const i = (b.y + dy) * n + b.x + dx;
        if (i < 0 || i >= n * n) continue;
        occ[i] = b;
        if (BUILDINGS[b.t].isRoad && !b.prog) road[i] = 1;
      }
    }
    road[g.cy * n + g.cx] = 1;
    const tile = (x, y) => (x < 0 || y < 0 || x >= n || y >= n ? -1 : g.tiles[y * n + x]);
    const walk = (x, y) => { const t = tile(x, y); return t === T_LAND || (t >= 0 && t !== T_WATER && road[y * n + x]); };
    const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    // the doorstep of each finished building: the street tile beside it, stepped toward the door
    const doorsOf = (types) => {
      const out = [];
      for (const b of st.b) {
        if (b.x < 0 || b.prog || !types.includes(b.t)) continue;
        const sz = BUILDINGS[b.t].size || 1;
        let best = null;
        for (let k = 0; k < sz && !best; k++) for (const [ox, oy] of [[k, -1], [k, sz], [-1, k], [sz, k]]) {
          const rx = b.x + ox, ry = b.y + oy;
          if (!walk(rx, ry)) continue;
          const bx = clamp(rx, b.x, b.x + sz - 1), by = clamp(ry, b.y, b.y + sz - 1);
          const s = { x: rx, y: ry, px: rx + (bx - rx) * 0.4, pz: ry + (by - ry) * 0.4, face: Math.atan2(bx - rx, by - ry), b };
          if (road[ry * n + rx]) { best = s; break; }
          best = best || s;
        }
        if (best) out.push(best);
      }
      return out;
    };
    // the quayside: land tiles on open water, with the edge of the quay toward the water
    const shore = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (tile(x, y) !== T_LAND || (occ[y * n + x] && !BUILDINGS[occ[y * n + x].t].isRoad)) continue;
      for (const [dx, dy] of N4) if (tile(x + dx, y + dy) === T_WATER) { shore.push({ x, y, px: x + dx * 0.36, pz: y + dy * 0.36, face: Math.atan2(dx, dy) }); break; }
    }
    // gates: the streets nearest the edge of the plan; the guard stands facing out
    const edge = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (road[y * n + x] && tile(x, y) === T_LAND) {
      const dE = Math.min(x, y, n - 1 - x, n - 1 - y);
      if (dE <= 2) { const ox = x < 3 ? -1 : x > n - 4 ? 1 : 0, oy = y < 3 ? -1 : y > n - 4 ? 1 : 0; edge.push({ x, y, px: x, pz: y, face: Math.atan2(ox, oy), d: dE }); }
    }
    edge.sort((a, b) => a.d - b.d);
    const plaza = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (walk(g.cx + dx, g.cy + dy)) {
      // round the fountain or well at the centre, never in it
      const a = Math.random() * Math.PI * 2, c = !dx && !dy;
      plaza.push({ x: g.cx + dx, y: g.cy + dy, px: c ? g.cx + Math.cos(a) * 0.42 : g.cx + dx * 0.8, pz: c ? g.cy + Math.sin(a) * 0.42 : g.cy + dy * 0.8, face: c ? Math.atan2(-Math.cos(a), -Math.sin(a)) : Math.atan2(-dx, -dy) });
    }
    const land = [];
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) if (tile(x, y) === T_LAND && !occ[y * n + x]) land.push({ x, y, px: x, pz: y });
    T = {
      key, g, n, road, walk, plaza, shore, land,
      gates: edge.slice(0, Math.max(2, Math.ceil(edge.length / 3))), walls: edge,
      homes: doorsOf(["house"]),
      fields: doorsOf(["farm", "pasture", "mill"]).map((s) => ({ ...s, px: s.b.x + 0.3 + Math.random() * 0.4, pz: s.b.y + 0.3 + Math.random() * 0.4 })),
      shops: doorsOf(["blacksmith", "foundry", "armorer", "workshop", "lumber", "quarry", "mine", "shipyard", "docks", "stable"]),
      market: doorsOf(["market", "guild", "warehouse", "tavern"]),
      church: doorsOf(["church", "cathedral"]),
      keep: doorsOf(["keep", "palace", "barracks"]),
      harbour: st.b.some((b) => !b.prog && ["harbor", "docks", "shipyard", "warehouse"].includes(b.t)),
    };
    this.towns.set(st.id, T);
    return T;
  }
  /* breadth-first over the streets (and, failing that, over any open ground) */
  _route(T, sx, sy, tx, ty, streetsOnly = false) {
    const n = T.n, goal = ty * n + tx;
    for (const streets of streetsOnly ? [true] : [true, false]) {
      const prev = new Int16Array(n * n).fill(-1), q = [sy * n + sx];
      prev[q[0]] = q[0];
      for (let h = 0; h < q.length; h++) {
        const i = q[h];
        if (i === goal) {
          const path = [];
          for (let k = goal; k !== q[0]; k = prev[k]) path.push([k % n, (k / n) | 0]);
          return path.reverse();
        }
        const x = i % n, y = (i / n) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, j = ny * n + nx;
          if (nx < 0 || ny < 0 || nx >= n || ny >= n || prev[j] >= 0) continue;
          if (j !== goal && !(streets ? T.road[j] : T.walk(nx, ny))) continue;
          if (j === goal && !T.walk(nx, ny)) continue;
          prev[j] = i; q.push(j);
        }
      }
    }
    return null;
  }
  /* what this person does next */
  _next(p) {
    const T = p.T, R = Math.random, pick = (a) => (a && a.length ? a[Math.floor(R() * a.length)] : null);
    const tod = this.w3.tod ?? 0.4, evening = tod > 0.7 || tod < 0.26;
    let dest, stay, act = POSE.none, carry = false;
    p.leg = (p.leg || 0) + 1;
    const out = p.leg % 2 === 1; // go to work, then come back
    switch (p.role) {
      case ROLE.guard:
        if (p.watch) { dest = p.home; stay = 12 + R() * 14; } // the gate watch shifts its weight and stays
        else { dest = pick(T.walls) || pick(T.plaza); stay = 1 + R() * 2; }
        break;
      case ROLE.farmer: dest = out && !evening ? pick(T.fields) || pick(T.land) : p.home; act = out ? POSE.hoe : POSE.none; stay = out ? 10 + R() * 12 : 3 + R() * 5; carry = !out && R() < 0.5; break;
      case ROLE.fisher: dest = out && !evening ? pick(T.shore) : p.home; act = out ? POSE.fish : POSE.none; stay = out ? 14 + R() * 16 : 3 + R() * 4; carry = !out; break;
      case ROLE.worker: dest = out ? pick(T.shops) : R() < 0.5 ? pick(T.market) || pick(T.plaza) : p.home; act = out ? POSE.work : POSE.none; stay = out ? 9 + R() * 10 : 3 + R() * 4; carry = !out && R() < 0.4; break;
      case ROLE.merchant: dest = out || this.marketHour ? pick(T.plaza) || pick(T.market) : pick(T.market) || p.home; stay = 6 + R() * 10; carry = R() < 0.35; break;
      case ROLE.monk: dest = out ? pick(T.church) || pick(T.plaza) : pick(T.plaza); stay = 5 + R() * 8; break;
      case ROLE.noble: dest = out ? pick(T.plaza) || pick(T.market) : pick(T.keep) || pick(T.plaza); stay = 4 + R() * 8; break;
      default:
        // in a harbour town many go down to the quays and come back bent under a sack
        if (T.shore.length && T.harbour && R() < 0.45) { dest = out ? pick(T.shore) : pick(T.market) || pick(T.plaza); carry = !out; stay = out ? 3 + R() * 4 : 2 + R() * 3; break; }
        if (out) dest = this.marketHour && R() < 0.6 ? pick(T.plaza) : pick(R() < 0.5 ? T.market : T.homes) || pick(T.plaza);
        else dest = p.home;
        carry = R() < (out ? 0.25 : 0.5);
        stay = 2 + R() * 6;
    }
    dest = dest || p.home || pick(T.plaza) || pick(T.land);
    if (!dest) { p.wait = 5; return; }
    const sx = clamp(Math.round(p.x), 0, T.n - 1), sy = clamp(Math.round(p.z), 0, T.n - 1);
    const path = sx === dest.x && sy === dest.y ? [] : this._route(T, sx, sy, dest.x, dest.y);
    if (!path) { p.wait = 2; return; }
    // keep to one side of the street, as people do
    const g = T.g, round = (x, y, l) => (x === g.cx && y === g.cy ? [x + (l < 0 ? -0.42 : 0.42), y + (l < 0 ? -0.42 : 0.42)] : [x + l, y + l * 0.6]); // around the fountain
    p.path = path.slice(0, -1).map(([x, y]) => round(x, y, p.lane));
    p.path.push([dest.px + (R() - 0.5) * 0.14, dest.pz + (R() - 0.5) * 0.14]);
    p.dest = dest; p.act = act; p.stay = stay; p.carry = carry; p.pose = carry ? POSE.carry : POSE.none;
  }
  _walk(p, dt) {
    if (!p.path.length) {
      if (p.wait > 0) {
        p.wait -= dt; p.gait = 0;
        // people at rest turn now and then to look about; workers face their work
        if (p.dest && p.dest.face != null && p.act !== POSE.none) p.face += angDiff(p.face, p.dest.face) * Math.min(1, dt * 4);
        else if (Math.random() < dt * 0.15) p.look = p.face + (Math.random() - 0.5) * 2.5;
        if (p.look != null && p.act === POSE.none) p.face += angDiff(p.face, p.look) * Math.min(1, dt * 3);
        return;
      }
      p.look = null;
      if (p.cart) this._cartNext(p); else this._next(p);
      return;
    }
    const [tx, tz] = p.path[0];
    const dx = tx - p.x, dz = tz - p.z, L = Math.hypot(dx, dz), step = p.sp * dt;
    p.gait = Math.min(1, p.sp / 0.5);
    if (L <= step) {
      p.x = tx; p.z = tz; p.path.shift();
      if (!p.path.length) { p.wait = p.stay; p.pose = p.act; }
      return;
    }
    p.x += (dx / L) * step; p.z += (dz / L) * step;
    p.face += angDiff(p.face, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
  }
  _people(dt, w3) {
    const close = w3.cam.dist < 34;
    if (!close) { if (this.people.length) { this.crowd.hide(); this.people.length = 0; } this.carts.length = 0; this.cartMesh.count = 0; this._assignT = 0; return; }
    this._assignT -= dt;
    if (this._assignT <= 0) { this._assignT = 1.2; this._assign(w3); }
    const d = this.d, cp = w3.camera.position, crowd = this.crowd;
    // at a distance people are drawn a little larger than life, so a street still reads as busy
    const boost = TILE * (1.25 + clamp((w3.cam.dist - 8) / 22, 0, 1) * 0.75) * clamp((34 - w3.cam.dist) / 5, 0, 1); // shrink away rather than pop
    crowd.begin(this.t);
    for (const p of this.people) {
      this._walk(p, dt);
      const sp = p.spot, half = p.T.n / 2;
      const wx = sp.x + (p.x - half + 0.5) * TILE, wz = sp.y + (p.z - half + 0.5) * TILE;
      const near = Math.hypot(wx - cp.x, sp.h - cp.y, wz - cp.z) < 8 ? 0 : 1;
      d.position.set(wx, sp.h, wz);
      d.rotation.set(0, p.face, 0);
      d.scale.setScalar(boost * p.size);
      d.updateMatrix();
      crowd.set(near, d.matrix, p.col, p.ph, p.gait, p.role + (p.fem ? 8 : 0), p.pose);
    }
    crowd.commit();
    // carts on the streets
    const cm = this.cartMesh;
    let nc = 0;
    for (const c of this.carts) {
      this._walk(c, dt);
      const sp = c.spot, half = c.T.n / 2;
      const moving = c.path.length > 0;
      d.position.set(sp.x + (c.x - half + 0.5) * TILE, sp.h + (moving ? Math.abs(Math.sin(this.t * 7 + c.ph)) * 0.002 : 0), sp.y + (c.z - half + 0.5) * TILE);
      d.rotation.set(0, c.face, 0);
      d.scale.setScalar(boost);
      d.updateMatrix();
      cm.setMatrixAt(nc, d.matrix);
      cm.setColorAt(nc, c.col);
      nc++;
    }
    cm.count = nc;
    if (nc) { cm.instanceMatrix.needsUpdate = true; cm.instanceColor.needsUpdate = true; }
  }
  /* a carter's round: in at the gate with a load, to the market, a workshop or a field, a while
     unloading there, and back out through the gate */
  _cartNext(c) {
    const T = c.T, R = Math.random, pick = (a) => (a && a.length ? a[Math.floor(R() * a.length)] : null);
    c.leg = (c.leg || 0) + 1;
    const dest = c.leg % 2 ? pick(R() < 0.5 ? T.market : T.shops) || pick(T.fields) || pick(T.plaza) : pick(T.gates) || pick(T.walls) || pick(T.plaza);
    if (!dest) { c.wait = 5; return; }
    const sx = clamp(Math.round(c.x), 0, T.n - 1), sy = clamp(Math.round(c.z), 0, T.n - 1);
    const path = sx === dest.x && sy === dest.y ? [] : this._route(T, sx, sy, dest.x, dest.y, true);
    if (!path || !path.length) { c.wait = 3; return; }
    // carts keep to the middle of the street
    const g = T.g;
    c.path = path.map(([x, y]) => (x === g.cx && y === g.cy ? [x + 0.45, y + 0.45] : [x + c.lane, y + c.lane]));
    c.dest = dest; c.act = POSE.none; c.stay = 6 + R() * 10;
    c.col.setHex(pick([0xc8b890, 0xd8c890, 0x8a6a44, 0xb89a5a, 0x9a8a70]));
  }
  _assign(w3) {
    const s = G.s, cp = w3.camera.position;
    // the towns in view, nearest first, each with a crowd that grows with its population
    const towns = [];
    for (const st of s.settlements) {
      const sp = w3.townSpots[st.id];
      const dd = Math.hypot(sp.x - w3.cam.x, sp.y - w3.cam.z);
      if (dd > w3.cam.dist * 0.9 + 6 || !knownSettlement(st)) continue;
      towns.push([st, sp, Math.hypot(sp.x - cp.x, sp.h - cp.y, sp.y - cp.z)]);
    }
    towns.sort((a, b) => a[2] - b[2]);
    const want = new Map();
    let total = 0;
    // the rhythm of the day: streets fill through the morning market, thin at dinner, empty at night
    // but for the watch; a prosperous town bustles, a struggling one is half deserted
    const tod = w3.tod ?? 0.4;
    const rhythm = tod < 0.24 || tod > 0.8 ? 0.15 : tod < 0.3 ? 0.5 : tod < 0.46 ? 1 : tod < 0.55 ? 0.75 : tod < 0.7 ? 0.9 : 0.45;
    this.night = rhythm < 0.2;
    this.marketHour = tod > 0.3 && tod < 0.5;
    for (const [st] of towns) {
      if (st.siege) continue;
      const fest = festival(st.id);
      const busy = (fest ? Math.max(rhythm, 0.6) * (fest.rich ? 1.7 : 1.1) : rhythm) * clamp(0.45 + (st.prosperity || 50) / 100 - Math.max(0, (st.unrest || 0) - 40) / 100, 0.3, 1.3);
      const n = Math.min(this.maxPeople - total, clamp(Math.round(st.pop / 55 * busy), 4, (st.type === "city" ? 56 : st.type === "village" ? 24 : 34) * (fest ? 1.4 : 1)));
      if (n <= 0) break;
      want.set(st.id, n); total += n;
    }
    // keep people who still belong to a wanted town, then top up or trim
    const have = new Map();
    this.people = this.people.filter((p) => { const w = want.get(p.sid) || 0, h = have.get(p.sid) || 0; if (h >= w || p.T !== this.towns.get(p.sid)) return false; have.set(p.sid, h + 1); return true; });
    for (const [sid, n] of want) {
      const st = s.settlements[sid], g = grid(st), sp = w3.townSpots[sid];
      const T = this._town(st, g);
      if (!T.land.length && !T.plaza.length) continue;
      // who lives here follows what the town does for a living
      const walled = st.type !== "village";
      const mix = [
        [ROLE.peasant, 3],
        [ROLE.farmer, (bcount(st, "farm") + bcount(st, "pasture")) * 1.2 + (st.type === "village" ? 1.5 : 0)],
        [ROLE.fisher, T.shore.length ? (bcount(st, "fishery") + bcount(st, "harbor") + bcount(st, "docks")) * 1.2 + 0.6 : 0],
        [ROLE.worker, T.shops.length * 0.9],
        [ROLE.merchant, (bcount(st, "market") + bcount(st, "guild") + bcount(st, "warehouse")) * 0.8 + (st.type === "city" ? 1 : 0.2)],
        [ROLE.monk, T.church.length * 0.5],
        [ROLE.noble, T.keep.length * 0.35 + (st.capital ? 0.5 : 0)],
      ];
      const tot = mix.reduce((a, r) => a + r[1], 0);
      for (let k = have.get(sid) || 0; k < n; k++) {
        let role = ROLE.peasant;
        if (walled && (k % 6 === 0 || (this.night && k % 2 === 0))) role = ROLE.guard;
        else if (!this.night) { let r = Math.random() * tot; for (const [ro, w] of mix) { if ((r -= w) <= 0) { role = ro; break; } } }
        const fem = role === ROLE.guard || role === ROLE.monk ? false : Math.random() < (role === ROLE.peasant || role === ROLE.merchant ? 0.5 : 0.25);
        const kid = role === ROLE.peasant && Math.random() < 0.18;
        const watch = role === ROLE.guard && k % 12 === 0 && T.gates.length > 0;
        const home = watch ? T.gates[(k / 12) % T.gates.length | 0] : role === ROLE.guard ? T.walls[Math.floor(Math.random() * T.walls.length)] : T.homes[Math.floor(Math.random() * T.homes.length)] || T.plaza[0] || T.land[0];
        // start somewhere along the way rather than all at their doors
        const start = Math.random() < 0.5 ? home : T.plaza[Math.floor(Math.random() * T.plaza.length)] || T.land[Math.floor(Math.random() * T.land.length)] || home;
        if (!start) continue;
        const p = {
          sid, spot: sp, T, role, fem, watch, home, x: start.px ?? start.x, z: start.pz ?? start.y, path: [], face: Math.random() * 6.28,
          wait: Math.random() * 3, stay: 0, ph: Math.random() * 6.28, gait: 0, pose: POSE.none, act: POSE.none,
          lane: (Math.random() - 0.5) * 0.36, leg: Math.random() < 0.5 ? 0 : 1, size: kid ? 0.66 : 0.95 + Math.random() * 0.1,
          sp: (role === ROLE.guard ? 0.42 : role === ROLE.noble || role === ROLE.monk ? 0.3 : 0.34 + Math.random() * 0.14) * (kid ? 1.25 : 1),
          col: new THREE.Color(),
        };
        if (role === ROLE.guard) { const kk = K(ctrl(st)); p.col.set(kk ? kk.color : "#7a2a2a"); } else p.col.setHex(dress(role, fem));
        this.people.push(p);
      }
    }
    // carts: the busier and richer the town, the more of them, by day only
    const cwant = new Map();
    let ctot = 0;
    for (const [sid, n] of want) {
      const st = s.settlements[sid], T = this.towns.get(sid);
      if (!T || T.gates.length + T.walls.length === 0 || this.night) continue;
      const k = Math.min(this.cartMax - ctot, Math.round(clamp(n / 14, 0, st.type === "city" ? 4 : 2)));
      if (k > 0) { cwant.set(sid, k); ctot += k; }
    }
    const chave = new Map();
    this.carts = this.carts.filter((c) => { const w = cwant.get(c.sid) || 0, h = chave.get(c.sid) || 0; if (h >= w || c.T !== this.towns.get(c.sid)) return false; chave.set(c.sid, h + 1); return true; });
    for (const [sid, k] of cwant) {
      const T = this.towns.get(sid), sp = w3.townSpots[sid];
      for (let j = chave.get(sid) || 0; j < k; j++) {
        const start = T.gates[Math.floor(Math.random() * T.gates.length)] || T.walls[0];
        this.carts.push({ cart: true, sid, spot: sp, T, x: start.x, z: start.y, path: [], face: Math.random() * 6.28, wait: Math.random() * 6, stay: 0, ph: Math.random() * 6.28,
          gait: 0, pose: 0, act: 0, lane: (Math.random() - 0.5) * 0.2, leg: 0, sp: 0.26 + Math.random() * 0.06, col: new THREE.Color(0xc8b890) });
      }
    }
  }

  /* ---------- chimney smoke ----------
     Forges smoke all day and heavily; taverns and the hearths of homes smoke more on cold days and
     at the cooking hours of morning and evening. One point cloud for all of it: each puff rises,
     drifts with the wind, swells and fades in the vertex shader. */
  _smokeInit(Q) {
    const n = (this.smokeMax = Q.id === "low" ? 110 : Q.id === "high" ? 380 : 220);
    const g = new THREE.BufferGeometry();
    this.smokeP = new Float32Array(n * 3); this.smokeA = new Float32Array(n * 2);
    g.setAttribute("position", new THREE.BufferAttribute(this.smokeP, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aPuff", new THREE.BufferAttribute(this.smokeA, 2).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 400 }, uLight: { value: 1 } }]),
      vertexShader: `attribute vec2 aPuff; uniform float uScale; varying float vA; varying float vDark;
#include <fog_pars_vertex>
void main() {
  float age = aPuff.x;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uScale * (0.025 + age * 0.06) * (1.0 + aPuff.y * 0.6) / -mvPosition.z;
  vA = age < 0.0 ? 0.0 : smoothstep(0.0, 0.12, age) * (1.0 - age) * (0.55 + aPuff.y * 0.25);
  vDark = aPuff.y;
  gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
      fragmentShader: `uniform float uLight; varying float vA; varying float vDark;
#include <fog_pars_fragment>
void main() {
  vec2 c = gl_PointCoord - 0.5; float r = dot(c, c);
  if (r > 0.25) discard;
  float a = vA * smoothstep(0.25, 0.05, r);
  gl_FragColor = vec4(vec3(mix(0.56, 0.3, vDark), mix(0.55, 0.29, vDark), mix(0.54, 0.28, vDark)) * uLight, a);
#include <fog_fragment>
}`,
    });
    this.smoke = new THREE.Points(g, mat);
    this.smoke.frustumCulled = false;
    this.smokeAge = new Float32Array(n).fill(-1);
    this.smokeV = new Float32Array(n * 2);
    this.smokeSrc = []; this.smokeNext = 0;
    this.w3.scene.add(this.smoke);
  }
  /* the chimneys of the towns that have people in them now */
  _smokeSources(w3) {
    const tod = w3.tod ?? 0.4, season = Math.floor(((G.s.day % 360) + 360) % 360 / 90);
    const cooking = (tod > 0.24 && tod < 0.34) || (tod > 0.68 && tod < 0.82);
    const homeShare = (season === 3 ? 0.5 : season === 2 || season === 0 ? 0.22 : 0.1) + (cooking ? 0.25 : 0);
    const out = [];
    const seen = new Set();
    for (const p of this.people) {
      if (seen.has(p.sid)) continue;
      seen.add(p.sid);
      const T = p.T, sp = p.spot, half = T.n / 2, st = G.s.settlements[p.sid];
      const at = (b, k, dark) => {
        const sz = (BUILDINGS[b.t] && BUILDINGS[b.t].size) || 1;
        const fx = b.x + (sz - 1) / 2 + 0.25 * ((k % 3) - 1), fz = b.y + (sz - 1) / 2 + 0.2 * (((k >> 2) % 3) - 1);
        out.push({ x: sp.x + (fx - half + 0.5) * TILE, y: sp.h + (0.5 + 0.12 * sz) * TILE, z: sp.y + (fz - half + 0.5) * TILE, dark, rate: dark ? 0.55 : 1.4 + (k % 5) * 0.3 });
      };
      for (const s of T.shops) if (["blacksmith", "foundry", "armorer"].includes(s.b.t)) at(s.b, 1, 1);
      for (const s of T.market) if (s.b.t === "tavern") at(s.b, 2, 0.3);
      if (st.siege) continue;
      // hearths: the real chimneys of the town's houses, a share of them lit by the season and hour
      const ch = sp.chimneys || [];
      for (let k = 0, j = 0; j < ch.length; k++, j += 3) {
        if (((k * 7919 + p.sid * 31) % 100) / 100 >= homeShare) continue;
        out.push({ x: sp.x + ch[j] * TILE, y: sp.h + ch[j + 1] * TILE, z: sp.y + ch[j + 2] * TILE, dark: 0, rate: 1.3 + (k % 5) * 0.35 });
      }
    }
    // the nearest first, as many as the pool can keep going
    const cp = w3.camera.position;
    out.sort((a, b) => Math.hypot(a.x - cp.x, a.z - cp.z) - Math.hypot(b.x - cp.x, b.z - cp.z));
    this.smokeSrc = out.slice(0, Math.round(this.smokeMax / 3.2));
  }
  _smokeStep(dt, w3) {
    const on = w3.cam.dist < 30 && this.people.length;
    this.smoke.visible = !!on;
    if (!on) return;
    this._smokeT = (this._smokeT || 0) - dt;
    if (this._smokeT <= 0) { this._smokeT = 2; this._smokeSources(w3); }
    const n = this.smokeMax, P = this.smokeP, A = this.smokeA, V = this.smokeV, age = this.smokeAge;
    const wind = 0.02 + (G.s.weather.wind || 0) * 0.05, rain = G.s.weather.type === "rain" || G.s.weather.type === "storm";
    // new puffs from each chimney at its own rate
    for (const src of this.smokeSrc) {
      src.t = (src.t ?? Math.random() * src.rate) - dt;
      if (src.t > 0) continue;
      src.t = src.rate * (0.7 + Math.random() * 0.6);
      const i = this.smokeNext; this.smokeNext = (i + 1) % n;
      age[i] = 0;
      P[i * 3] = src.x + (Math.random() - 0.5) * 0.01; P[i * 3 + 1] = src.y; P[i * 3 + 2] = src.z + (Math.random() - 0.5) * 0.01;
      V[i * 2] = 0.03 + Math.random() * 0.02; V[i * 2 + 1] = src.dark;
    }
    const life = rain ? 2.5 : 4.5;
    for (let i = 0; i < n; i++) {
      if (age[i] < 0) { A[i * 2] = -1; continue; }
      age[i] += dt / life;
      if (age[i] >= 1) { age[i] = -1; A[i * 2] = -1; continue; }
      P[i * 3] += wind * dt * (0.4 + age[i]); P[i * 3 + 1] += V[i * 2] * dt * (1 - age[i] * 0.5); P[i * 3 + 2] += wind * 0.35 * dt * age[i];
      A[i * 2] = age[i]; A[i * 2 + 1] = V[i * 2 + 1];
    }
    const g = this.smoke.geometry;
    g.attributes.position.needsUpdate = true; g.attributes.aPuff.needsUpdate = true;
    const u = this.smoke.material.uniforms;
    u.uScale.value = w3.renderer.domElement.height / (2 * Math.tan((w3.camera.fov * Math.PI) / 360));
    u.uLight.value = 1 - (w3.night || 0) * 0.65;
  }

  /* ---------- birds ---------- */
  _birds(dt, w3) {
    const on = w3.cam.dist > 8 && w3.cam.dist < 130 && (w3.night || 0) < 0.5 && G.s.weather.type !== "storm";
    if (!on) { this.birdMesh.count = 0; return; }
    const d = this.d;
    // in spring and autumn the first flock is a skein of geese on passage: a V flying straight
    // north in spring and south in autumn, high over the land
    const dy = G.s.day % 360, passage = (dy > 20 && dy < 80) ? -1 : (dy > 200 && dy < 260) ? 1 : 0;
    for (const b of this.birds) {
      const fl = b.fl;
      if (fl.mig && passage && b.k === 0) {
        const sp = 1.6 * dt;
        fl.cz += passage * sp; fl.cx += 0.25 * sp;
        const R = w3.cam.dist * 0.9 + 15;
        if (Math.abs(fl.cz - w3.cam.z) > R || Math.abs(fl.cx - w3.cam.x) > R) { fl.cz = w3.cam.z - passage * R * 0.95; fl.cx = w3.cam.x + (Math.random() - 0.6) * w3.cam.dist * 0.8; }
        continue;
      }
      if (b.k === 0) {
        fl.a += fl.sp * dt;
        // drift the flock to stay near the view
        if (Math.hypot(fl.cx - w3.cam.x, fl.cz - w3.cam.z) > w3.cam.dist * 0.8 + 20) { fl.cx = w3.cam.x + (Math.random() - 0.5) * w3.cam.dist; fl.cz = w3.cam.z + (Math.random() - 0.5) * w3.cam.dist; }
        fl.cx += Math.cos(this.t * 0.05 + fl.r) * dt * 0.4; fl.cz += Math.sin(this.t * 0.04 + fl.h) * dt * 0.4;
      }
    }
    let i = 0;
    const cp = w3.camera.position;
    for (const b of this.birds) {
      const fl = b.fl, a = fl.a + b.da, r = fl.r + b.dr;
      let x, z, flap;
      if (fl.mig && passage) {
        const rank = Math.ceil(b.k / 2), side = b.k % 2 ? 1 : -1;
        x = fl.cx + side * rank * 0.55 - 0.25 * rank * 0.7; z = fl.cz - passage * rank * 0.7;
        const g = Math.max(0, w3.groundAt(clamp(fl.cx, 0, W - 1), clamp(fl.cz, 0, G.world.H - 1)));
        d.position.set(x, g + 9 + rank * 0.08, z);
        d.rotation.set(0, Math.atan2(0.25, passage), 0);
        flap = 0.4 + Math.abs(Math.sin(this.t * 4 + b.k * 0.5)) * 0.7;
      } else {
        x = fl.cx + Math.cos(a) * r; z = fl.cz + Math.sin(a) * r;
        const g = Math.max(0, w3.groundAt(clamp(x, 0, W - 1), clamp(z, 0, G.world.H - 1)));
        d.position.set(x, g + fl.h + b.dh + Math.sin(this.t * 0.7 + b.ph) * 0.3, z);
        d.rotation.set(0, -a + (fl.sp > 0 ? 0 : Math.PI), 0);
        flap = 0.35 + Math.abs(Math.sin(this.t * 7 + b.ph)) * 0.9;
      }
      // a bird passing right in front of the lens would fill the screen as a black slab: those keep out of the way
      const cd = d.position.distanceTo(cp), near = clamp((cd - w3.cam.dist * 0.3) / (w3.cam.dist * 0.25), 0, 1);
      d.scale.set(near, flap * near, near);
      d.updateMatrix();
      this.birdMesh.setMatrixAt(i++, d.matrix);
    }
    this.birdMesh.count = i;
    this.birdMesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- merchant shipping ---------- */
  _ships(dt, w3) {
    this.routeT -= dt;
    if (this.routeT <= 0) { this.routeT = 2.5; if (this.ships.length < this.maxShips) this._newShip(w3); }
    const ex = G.explored;
    for (let i = this.ships.length - 1; i >= 0; i--) {
      const sh = this.ships[i];
      sh.u += dt * 1.1 * sh.dir;
      if (sh.u >= sh.path.length - 1 || sh.u <= 0) {
        sh.u = clamp(sh.u, 0, sh.path.length - 1);
        sh.dir *= -1; sh.trips++;
        if (sh.trips > 3) { this._drop(sh); this.ships.splice(i, 1); continue; }
      }
      const k = Math.floor(sh.u), f = sh.u - k, a = sh.path[k], b = sh.path[Math.min(sh.path.length - 1, k + 1)];
      const ax = (a % W) + 0.5, az = Math.floor(a / W) + 0.5, bx = (b % W) + 0.5, bz = Math.floor(b / W) + 0.5;
      const x = ax + (bx - ax) * f, z = az + (bz - az) * f;
      const hd = Math.atan2(-(bz - az) * sh.dir, (bx - ax) * sh.dir);
      sh.face += angDiff(sh.face, hd) * Math.min(1, dt * 2);
      sh.o.position.set(x, 0.02, z);
      sh.o.rotation.set(Math.sin(this.t * 1.3 + sh.ph) * 0.04, sh.face, 0);
      sh.o.visible = !ex || !!ex[idx(Math.floor(x), Math.floor(z))];
    }
  }
  _drop(sh) { this.w3.scene.remove(sh.o); sh.o.traverse((c) => { if (c.geometry) c.geometry.dispose(); }); }
  _newShip(w3) {
    const s = G.s;
    const ports = s.settlements.filter((st) => st.coastal && st.dock && knownSettlement(st) && !st.blockaded);
    if (ports.length < 2) return;
    // prefer harbours near the camera so the sea in view has traffic
    ports.sort((a, b) => dist(a.x, a.y, w3.cam.x, w3.cam.z) - dist(b.x, b.y, w3.cam.x, w3.cam.z));
    const from = ports[Math.floor(Math.random() * Math.min(4, ports.length))];
    const cands = ports.filter((p) => p !== from && dist(p.x, p.y, from.x, from.y) < 70 && dist(p.x, p.y, from.x, from.y) > 6);
    if (!cands.length) return;
    const to = cands[Math.floor(Math.random() * cands.length)];
    const path = findPath(W, G.world.H, idx(from.dock.x, from.dock.y), idx(to.dock.x, to.dock.y), seaCost, 30000, 1);
    if (!path || path.length < 4) return;
    const kid = ctrl(from);
    const o = w3._shipMesh(Math.random() < 0.7 ? "cog" : "longship", kid);
    o.scale.setScalar(0.3);
    w3.scene.add(o);
    this.ships.push({ o, path, u: 0, dir: 1, face: 0, ph: Math.random() * 6, trips: 0 });
  }
}
