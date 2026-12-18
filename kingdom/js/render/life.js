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
import { grid, T_LAND, bcount } from "../sim/city.js";
import { knownSettlement } from "../sim/explore.js";
import { Mesher } from "./mesher.js";
import { clamp, dist } from "../core/util.js";

const TILE = 0.28;
const TUNICS = [0x8a3a2a, 0x3a5a8a, 0x5a7a3a, 0x8a7a4a, 0x6a4a7a, 0xa08060, 0x7a2a2a, 0x4a6a6a, 0xb0a080, 0x5a4a3a];
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export class Life {
  constructor(w3) {
    this.w3 = w3;
    const Q = w3.Q;
    this.maxPeople = Q.id === "low" ? 90 : Q.id === "high" ? 420 : 220;
    this.maxShips = Q.id === "low" ? 3 : Q.id === "high" ? 10 : 6;
    this.flocks = Q.id === "low" ? 1 : Q.id === "high" ? 4 : 2;
    // people: legs and tunic in one mesh (tinted per instance), the head in another
    const b = new Mesher();
    b.box(-0.012, 0, 0, 0.014, 0.026, 0.014, 0x9a9a9a).box(0.012, 0, 0, 0.014, 0.026, 0.014, 0x9a9a9a).box(0, 0.024, 0, 0.042, 0.03, 0.024, 0xffffff);
    const hd = new Mesher();
    hd.sphere(0, 0.064, 0, 0.012, 0xe0b890, 5);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    this.bodies = new THREE.InstancedMesh(b.build(), mat, this.maxPeople);
    this.heads = new THREE.InstancedMesh(hd.build(), mat, this.maxPeople);
    for (const m of [this.bodies, this.heads]) { m.count = 0; m.frustumCulled = false; w3.scene.add(m); }
    const c = new THREE.Color();
    for (let i = 0; i < this.maxPeople; i++) this.bodies.setColorAt(i, c.setHex(TUNICS[i % TUNICS.length]));
    this.people = [];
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
    sm.box(0, 0.014, 0, 0.044, 0.024, 0.026, 0xffffff).box(0.026, 0.02, 0, 0.012, 0.014, 0.012, 0x2a2420)
      .box(-0.014, 0, -0.008, 0.006, 0.012, 0.006, 0x2a2420).box(0.014, 0, 0.008, 0.006, 0.012, 0.006, 0x2a2420);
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
    for (const m of [this.bodies, this.heads, this.birdMesh, this.duckMesh, this.skateMesh, this.boatMesh, this.flockMesh, this.flies].filter(Boolean)) { this.w3.scene.remove(m); m.geometry.dispose(); }
    for (const sh of this.ships) this._drop(sh);
  }

  update(dt) {
    this.t += dt;
    const w3 = this.w3;
    this._people(dt, w3);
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

  /* ---------- townsfolk ---------- */
  _people(dt, w3) {
    const close = w3.cam.dist < 34;
    if (!close) { this.bodies.count = 0; this.heads.count = 0; this.people.length = 0; this._assignT = 0; return; }
    this._assignT -= dt;
    if (this._assignT <= 0) { this._assignT = 1.2; this._assign(w3); }
    const d = this.d, n = this.people.length;
    for (let i = 0; i < n; i++) {
      const p = this.people[i];
      this._walk(p, dt);
      const sp = p.spot, half = p.g.size / 2;
      const wx = sp.x + (p.x - half + 0.5) * TILE, wz = sp.y + (p.z - half + 0.5) * TILE;
      const moving = p.wait <= 0;
      d.position.set(wx, sp.h + (moving ? Math.abs(Math.sin(this.t * 9 + p.ph)) * 0.006 : 0), wz);
      d.rotation.set(0, p.face, 0);
      d.scale.setScalar(p.guard ? 1.8 : 1.6);
      d.updateMatrix();
      this.bodies.setMatrixAt(i, d.matrix);
      this.heads.setMatrixAt(i, d.matrix);
    }
    this.bodies.count = n; this.heads.count = n;
    this.bodies.instanceMatrix.needsUpdate = true; this.heads.instanceMatrix.needsUpdate = true;
    if (this._colDirty) { this._colDirty = false; this.bodies.instanceColor.needsUpdate = true; }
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
    this.marketHour = tod > 0.3 && tod < 0.5;
    for (const [st] of towns) {
      if (st.siege) continue;
      const fest = festival(st.id);
      const busy = (fest ? Math.max(rhythm, 0.6) * (fest.rich ? 1.7 : 1.1) : rhythm) * clamp(0.45 + (st.prosperity || 50) / 100 - Math.max(0, (st.unrest || 0) - 40) / 100, 0.3, 1.3);
      const n = Math.min(this.maxPeople - total, clamp(Math.round(st.pop / 90 * busy), 3, (st.type === "city" ? 46 : 26) * (fest ? 1.4 : 1)));
      if (n <= 0) break;
      want.set(st.id, n); total += n;
    }
    // keep people who still belong to a wanted town, then top up or trim
    const have = new Map();
    this.people = this.people.filter((p) => { const w = want.get(p.sid) || 0, h = have.get(p.sid) || 0; if (h >= w) return false; have.set(p.sid, h + 1); return true; });
    for (const [sid, n] of want) {
      const st = s.settlements[sid], g = grid(st), sp = w3.townSpots[sid];
      const land = [];
      for (let y = 1; y < g.size - 1; y++) for (let x = 1; x < g.size - 1; x++) if (g.tiles[y * g.size + x] === T_LAND) land.push([x, y]);
      if (!land.length) continue;
      const walled = st.type !== "village";
      for (let k = have.get(sid) || 0; k < n; k++) {
        const guard = walled && k % 7 === 0;
        const [x, y] = guard ? [0.6, 0.6 + Math.random() * (g.size - 2.2)] : land[Math.floor(Math.random() * land.length)];
        const p = { sid, spot: sp, g, land, x: x + (Math.random() - 0.5) * 0.5, z: y + (Math.random() - 0.5) * 0.5, tx: 0, tz: 0, axis: 0, face: 0, wait: Math.random() * 3, ph: Math.random() * 6.28, guard, sp: guard ? 0.55 : 0.4 + Math.random() * 0.35 };
        this._target(p);
        this.people.push(p);
      }
    }
    // guards wear their lord's colours
    const c = new THREE.Color();
    this.people.forEach((p, i) => {
      if (p.guard) { const k = K(ctrl(G.s.settlements[p.sid])); c.set(k ? k.color : "#7a2a2a"); }
      else c.setHex(TUNICS[(p.sid * 7 + i) % TUNICS.length]);
      this.bodies.setColorAt(i, c);
    });
    this._colDirty = true;
  }
  _target(p) {
    if (p.guard) {
      // pace the inside of the walls, corner to corner
      const m = 0.6, M = p.g.size - 1.6;
      const corners = [[m, m], [M, m], [M, M], [m, M]];
      p.ci = ((p.ci ?? Math.floor(Math.random() * 4)) + 1) % 4;
      [p.tx, p.tz] = corners[p.ci];
      p.axis = Math.abs(p.tx - p.x) > Math.abs(p.tz - p.z) ? 0 : 1;
      return;
    }
    // in market hours most folk head for the square
    let [x, y] = p.land[Math.floor(Math.random() * p.land.length)];
    if (this.marketHour && Math.random() < 0.55) { x = p.g.cx + Math.round((Math.random() - 0.5) * 3); y = p.g.cy + Math.round((Math.random() - 0.5) * 3); }
    p.tx = x + (Math.random() - 0.5) * 0.4; p.tz = y + (Math.random() - 0.5) * 0.4;
    p.axis = Math.random() < 0.5 ? 0 : 1; // walk along one street, then turn down the other
  }
  _walk(p, dt) {
    if (p.wait > 0) { p.wait -= dt; return; }
    const step = p.sp * dt;
    const dx = p.tx - p.x, dz = p.tz - p.z;
    if (Math.abs(dx) < 0.03 && Math.abs(dz) < 0.03) { p.wait = p.guard ? 0.8 + Math.random() : 1 + Math.random() * 5; this._target(p); return; }
    let mx = 0, mz = 0;
    if ((p.axis === 0 && Math.abs(dx) >= 0.03) || Math.abs(dz) < 0.03) mx = Math.sign(dx) * Math.min(step, Math.abs(dx));
    else mz = Math.sign(dz) * Math.min(step, Math.abs(dz));
    p.x += mx; p.z += mz;
    const f = Math.atan2(mx, mz);
    p.face += angDiff(p.face, f) * Math.min(1, dt * 10);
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
