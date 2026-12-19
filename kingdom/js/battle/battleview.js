/* Sovereign · battle/battleview.js
   The tactical battlefield. Both hosts deploy as regiments in formation on ground shaped by where
   the battle happens (hills, forest, river). You command your regiments (move, attack, hold, charge,
   formations) or ride with your general's guard in third person; the enemy is led by its own AI.
   Missiles fly, cavalry charges, flanks and rears break, morale fails, regiments rout and are cut
   down in the pursuit. Field battles and assaults on town walls both end by writing their losses
   back into the simulation. */
import * as THREE from "three";
import { G, K, ST, CH, AR, ctrl, isPlayer, kname, cname } from "../sim/state.js";
import { UNITS } from "../data/defs.js";
import { applyResult, afterBattle, armySize } from "../sim/military.js";
import { siegeForces, defenders, finishAssault } from "../sim/siege.js";
import { skill } from "../sim/chars.js";
import { wallLevel, bcount } from "../sim/city.js";
import { W, idx, B as BI } from "../world/worldgen.js";
import { Mesher } from "../render/mesher.js";
import { soldier, knight, treeGeo, treeGeoLow, seasonalLeaves } from "../render/models.js";
import { h, btn, clear, num, bar, toast, modal } from "../ui/dom.js";
import { armsURL } from "../ui/heraldry.js";
import { makeNoise } from "../core/util.js";
import { buildWeather } from "../render/env.js";
import { income } from "../sim/economy.js";

const FIELD_W = 150, FIELD_D = 110;
const SHAPES = ["inf", "rng", "cav"];

export class BattleView {
  constructor(app, opts, onExit) {
    this.app = app; this.opts = opts; this.onExit = onExit;
    this.r = app.world3d.renderer;
    this.Q = app.world3d.Q;
    this.r.shadowMap.enabled = !!this.Q.battleShadow;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.3, 900);
    this.time = 0; this.speed = 1; this.over = false; this.follow = false;
    this.sel = new Set();
    this.effects = [];
    this._setupSides();
    this._terrain();
    this._figures();
    this._objective();
    this._ui();
    this._input();
    // the battle opens with the deployment: the player places the host before the first blow
    this.phase = "deploy";
    this._deployZone();
    this.renderDock();
    this.cam = { x: 0, z: this.pSign * 12, dist: 58, yaw: this.pSign > 0 ? 0 : Math.PI, pitch: 0.62 };
    this.banner(this.assault ? `The Assault on ${this.town.name}` : "Battle!", this.assault ? "Take the walls" : `${kname(this.sides[0].kid)} against ${kname(this.sides[1].kid)}`);
    // the rain weakens every bow on the field: say so, as the herald would
    const wtx = G.s.weather.type;
    if (wtx === "rain" || wtx === "storm") setTimeout(() => { if (!this.over) this.banner(wtx === "storm" ? "A Storm Breaks" : "Rain on the Field", "Wet bowstrings: every volley loses its bite"); }, 2900);
  }

  /* ---------------- forces ---------------- */
  _setupSides() {
    const s = G.s;
    if (this.opts.kind === "assault") {
      const sg = s.sieges.find((x) => x.id === this.opts.siege);
      this.sg = sg; this.town = ST(sg.sid); this.assault = true;
      this.wallLvl = sg.breach ? Math.max(0, wallLevel(this.town) - 2) : wallLevel(this.town);
      this.armiesA = sg.armies.map(AR).filter(Boolean);
      this.A = siegeForces(sg); this.D = defenders(this.town);
      this.sides = [{ kid: sg.kingdom, units: this.A, cmd: Math.max(0, ...this.armiesA.map((a) => skill(CH(a.commander), "mar"))), commander: this.armiesA[0] && this.armiesA[0].commander },
        { kid: ctrl(this.town), units: this.D, cmd: this.town.holder != null ? skill(CH(this.town.holder), "mar") : 5, commander: this.town.holder }];
      this.where = { x: this.town.x, y: this.town.y };
    } else {
      const p = s.pendingBattle;
      this.att = p.attackers.map(AR).filter(Boolean); this.def = p.defenders.map(AR).filter(Boolean);
      this.where = p.where || { x: this.att[0].x, y: this.att[0].y };
      this.A = merge(this.att); this.D = merge(this.def);
      // friendly hosts close by (not already in the fight, nor tied to a siege) march to the sound
      // of the fighting and arrive partway through it
      const inBattle = new Set(p.attackers.concat(p.defenders));
      const friend = (kid) => (a) => !inBattle.has(a.id) && a.fleet == null && a.siegeId == null && armySize(a) > 0 && (a.kingdom === kid || (K(kid).allies || []).includes(a.kingdom)) && Math.hypot(a.x - this.where.x, a.y - this.where.y) < 5;
      this.reinf = [s.armies.filter(friend(this.att[0].kingdom)), s.armies.filter(friend(this.def[0].kingdom))];
      const cmd = (l) => Math.max(0, ...l.map((a) => skill(CH(a.commander), "mar")));
      this.sides = [{ kid: this.att[0].kingdom, units: this.A, cmd: cmd(this.att), commander: this.att[0].commander, mor: avg(this.att.map((a) => a.morale)) },
        { kid: this.def[0].kingdom, units: this.D, cmd: cmd(this.def), commander: this.def[0].commander, mor: avg(this.def.map((a) => a.morale)) }];
    }
    this.pSide = isPlayer(this.sides[0].kid) ? 0 : 1;
    this.pSign = this.pSide === 0 ? -1 : 1; // the player's deployment edge (z sign)
    // one figure stands for several men so that big battles stay smooth
    const total = Math.max(armyMen(this.A), armyMen(this.D));
    this.perFig = Math.max(1, Math.ceil(total / (this.Q?.battleFigs || 420)));
    this.regs = [];
    this.sides.forEach((sd, si) => {
      const sign = si === 0 ? -1 : 1;
      const order = Object.keys(sd.units).filter((u) => sd.units[u].n > 0).sort((a, b) => clsOrder(UNITS[a].cls) - clsOrder(UNITS[b].cls));
      const lines = { rng: [], inf: [], cav: [], sup: [] };
      for (const u of order) {
        let n = sd.units[u].n;
        const parts = Math.max(1, Math.min(4, Math.round(n / 260)));
        for (let p = 0; p < parts; p++) { const men = Math.round(n / (parts - p)); n -= men; lines[UNITS[u].cls].push(this._reg(si, u, men, sd.units[u].xp, sd.mor)); }
      }
      // the general and his guard
      if (sd.commander != null && CH(sd.commander)) { const g = this._reg(si, "knight", Math.max(12, Math.round(armyMen(sd.units) * 0.02)), 0.7, sd.mor); g.general = sd.commander; g.name = "Guard of " + CH(sd.commander).name; lines.cav.push(g); }
      // deploy: missiles in front (or on the walls), infantry line, cavalry on the wings
      const baseZ = this.assault && si === 1 ? 26 : sign * 34;
      const place = (list, z) => { const wid = list.reduce((a, r) => a + r.width + 3, -3); let x = -wid / 2; for (const r of list) { r.x = x + r.width / 2; r.z = z; x += r.width + 3; } };
      if (this.assault && si === 1) { place(lines.rng.concat(lines.inf.slice(0, 1)), 23); place(lines.inf.slice(1), 31); place(lines.cav.concat(lines.sup), 38); }
      else {
        place(lines.inf.concat(lines.sup), baseZ);
        place(lines.rng, baseZ - sign * 8);
        const cav = lines.cav; cav.forEach((r, i) => { const side = i % 2 ? 1 : -1; const infW = lines.inf.reduce((a, x) => a + x.width + 3, 0); r.x = side * (infW / 2 + 8 + Math.floor(i / 2) * (r.width + 3)); r.z = baseZ + sign * 4; });
      }
      for (const l of Object.values(lines)) for (const r of l) { r.face = sign < 0 ? 0 : Math.PI; r.tx = r.x; r.tz = r.z; r.homeZ = r.z; this.regs.push(r); }
      // the enemy captain keeps a regiment of foot back as a reserve when the host is big enough
      if (si !== this.pSide && !(this.assault && si === 1)) {
        const foot = lines.inf.filter((r) => !r.general);
        if (foot.length >= 3) { const r = foot[foot.length - 1]; r.reserve = true; r.z += sign * 12; r.tz = r.z; r.homeZ = r.z; }
      }
    });
    if (this.reinf) this.reinf.forEach((list, si) => {
      if (!list.length) return;
      const u = merge(list), sign = si === 0 ? -1 : 1;
      const d = Math.min(...list.map((a) => Math.hypot(a.x - this.where.x, a.y - this.where.y)));
      let x = -30;
      for (const k of Object.keys(u).filter((k) => u[k].n > 0)) {
        const r = this._reg(si, k, u[k].n, u[k].xp, avg(list.map((a) => a.morale)));
        r.x = x + r.width / 2; x += r.width + 3; r.z = sign * 66; r.face = sign < 0 ? 0 : Math.PI;
        r.tx = r.x; r.tz = sign * 40; r.homeZ = sign * 34;
        r.state = "waiting"; r.arrive = Math.round(40 + d * 16); r.reinf = true; r.name += " (relief)";
        this.regs.push(r);
      }
      if (si === 0) { this.att = this.att.concat(list); this.A = merge(this.att); this.sides[0].units = this.A; }
      else { this.def = this.def.concat(list); this.D = merge(this.def); this.sides[1].units = this.D; }
    });
  }
  _reg(si, u, men, xp, mor = 0.8) {
    const U = UNITS[u];
    const figs = Math.max(1, Math.ceil(men / this.perFig));
    const cols = U.cls === "cav" ? Math.ceil(Math.sqrt(figs * 2.2)) : Math.ceil(Math.sqrt(figs * 3.2));
    return { stance: "steady", id: this.regs ? this.regs.length + Math.random() : Math.random(), side: si, u, U, cls: U.cls === "sup" ? "inf" : U.cls, men, men0: men, dead: 0, xp: xp || 0, morale: Math.min(1.1, (mor || 0.8) + U.mor * 0.3), figs0: figs, cols, width: cols * (U.cls === "cav" ? 1.5 : 1.0), x: 0, z: 0, face: 0, tx: 0, tz: 0, target: null, state: "idle", order: null, formation: "line", cd: Math.random() * 2, moving: 0, charged: false, name: U.name };
  }

  /* ---------------- the field ---------------- */
  _terrain() {
    const w = G.world, i = idx(Math.max(0, Math.min(W - 1, Math.floor(this.where.x))), Math.max(0, Math.min(w.H - 1, Math.floor(this.where.y))));
    const biome = w.biome[i];
    this.hills = biome === BI.HILLS || biome === BI.MOUNTAIN ? 1 : 0.35;
    this.forest = biome === BI.FOREST || biome === BI.PINE ? 1 : biome === BI.GRASS || biome === BI.FARM ? 0.25 : 0.1;
    this.river = !!w.river[i] && !this.assault;
    const season = Math.floor((G.s.day % 360) / 90), winter = season === 3;
    const nz = makeNoise(G.s.seed + Math.floor(this.where.x * 7 + this.where.y * 13));
    this.hAt = (x, z) => {
      let y = nz.fbm(x * 0.018, z * 0.018, 3) * 6 * this.hills;
      y *= Math.min(1, Math.abs(z) / 30 + 0.35); // flatter in the middle
      // the river cuts its bed, except at the ford, where a gravel bar runs across just under the water
      if (this.river && Math.abs(x - Math.sin(z * 0.04) * 8 - 25) < 4) y -= 1.2 - 0.62 * fordAt(z);
      return y;
    };
    const S = this.Q.shaderLow ? 3 : 2, gw = FIELD_W * 2.4, gd = FIELD_D * 2.4;
    function fordAt(z) { return Math.max(0, Math.min(1, (6 - Math.abs(z)) / 2.5)); }
    this.fordAt = fordAt;
    const geo = new THREE.PlaneGeometry(gw, gd, gw / S, gd / S);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, col = [];
    const base = winter ? new THREE.Color(0xdfe6ea) : biome === BI.ARID || biome === BI.STEPPE ? new THREE.Color(0xa8a060) : new THREE.Color(0x6a8c40);
    const c = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), z = pos.getZ(k);
      const y = this.hAt(x, z); pos.setY(k, y);
      const n = nz.noise(x * 0.08, z * 0.08);
      c.copy(base).multiplyScalar(0.86 + n * 0.18 + y * 0.02);
      // the patchwork of the countryside: strips of ripening corn or fresh plough among the grass
      if (!winter && this.forest < 1) {
        const pn = nz.noise(x * 0.011 + 40, z * 0.011 - 17);
        if (pn > 0.42) c.lerp(this._patch || (this._patch = new THREE.Color(season === 1 || season === 2 ? 0xb0a050 : 0x6a7a3a)), Math.min(1, (pn - 0.42) * 5) * 0.5);
      }
      // a cart track winds across the field
      const tw = Math.abs(x - (Math.sin(z * 0.013 + 1.3) * 30 - 20));
      if (tw < 2.4) c.lerp(winter ? new THREE.Color(0xc8c0b0) : new THREE.Color(0x8a7656), (1 - tw / 2.4) * 0.75);
      if (this.river && Math.abs(x - Math.sin(z * 0.04) * 8 - 25) < 5) c.setHex(winter ? 0xb8b4aa : 0x6a5a3a);
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    ground.receiveShadow = true;
    this.ground = ground;
    this.scene.add(ground);
    // sky, light, fog
    const night = this.app.world3d.night || 0;
    // the day's weather on the field: grey skies and rain, snow, or a fog that hides the far ranks
    const wt = G.s.weather.type;
    const sky = { rain: 0x8794a0, storm: 0x5e6874, snow: 0xc4ccd4, fog: 0xbcc2c6 }[wt] || 0x9fb8d0;
    const dim = { rain: 0.72, storm: 0.5, snow: 0.8, fog: 0.75 }[wt] || 1;
    this.scene.background = new THREE.Color(sky).lerp(new THREE.Color(0x1a2030), night * 0.8);
    this.scene.fog = wt === "fog" ? new THREE.Fog(this.scene.background, 25, 150) : new THREE.Fog(this.scene.background, wt === "clear" ? 120 : 70, wt === "clear" ? 330 : 260);
    this.scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x5a4a30, (0.9 - night * 0.5) * (0.85 + dim * 0.15)));
    const sun = new THREE.DirectionalLight(0xfff0d8, (2.4 - night * 1.6) * dim);
    this.sun = sun; this.sunI = sun.intensity;
    if (wt === "rain" || wt === "storm" || wt === "snow") {
      this.weather = buildWeather({ count: this.Q.weather || 1200 });
      this.weather.group.scale.setScalar(1.8); // the field is drawn larger than the map
      this.scene.add(this.weather.group);
    }
    sun.position.set(60, 90, 40); sun.castShadow = !!this.Q.battleShadow;
    sun.shadow.mapSize.set(this.Q.shadow || 1024, this.Q.shadow || 1024);
    Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 260 });
    sun.shadow.camera.updateProjectionMatrix();
    this.scene.add(sun);
    // river water
    if (this.river) {
      const rp = [];
      for (let z = -gd / 2; z <= gd / 2; z += 2) { const cx = Math.sin(z * 0.04) * 8 + 25; rp.push(cx - 3.6, -0.55, z, cx + 3.6, -0.55, z); }
      const ind = []; for (let k = 0; k < rp.length / 6 - 1; k++) { const a = k * 2; ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ind); rg.computeVertexNormals();
      // in winter the river is frozen over: pale, dull ice instead of running water
      this.scene.add(new THREE.Mesh(rg, new THREE.MeshStandardMaterial(winter ? { color: 0xb4c6d2, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide } : { color: 0x3a6e8a, roughness: 0.12, metalness: 0.25, side: THREE.DoubleSide })));
      // the ford: shallows over pale gravel, a line of big stones to mark the way across, and the
      // banks trodden down to it on either side
      const fm = new Mesher(0);
      {
        // pale shallows over the gravel bar, following the river and tapering into deep water
        const fp = [], fc = [], c1 = new THREE.Color(winter ? 0xc8d4dc : 0x6a9a9a), c2 = new THREE.Color(winter ? 0xb4c6d2 : 0x3a6e8a);
        for (let z = -7; z <= 7.01; z += 0.5) { const cx = Math.sin(z * 0.04) * 8 + 25, w = 3.62; fp.push(cx - w, -0.535, z, cx + w, -0.535, z); const t = fordAt(z); const c = c2.clone().lerp(c1, t); fc.push(c.r, c.g, c.b, c.r, c.g, c.b); }
        const ind = []; for (let k = 0; k < fp.length / 6 - 1; k++) { const a = k * 2; ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.Float32BufferAttribute(fp, 3)); sg.setAttribute("color", new THREE.Float32BufferAttribute(fc, 3)); sg.setIndex(ind); sg.computeVertexNormals();
        this.scene.add(new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.15, side: THREE.DoubleSide })));
      }
      for (let k = 0; k < 14; k++) { const zz = -4 + (k % 7) * 1.3 + Math.random() * 0.5, xx = 21.5 + (k < 7 ? 0 : 7) + Math.random() * 0.6 - 0.3; fm.sphere(xx, -0.5, zz, 0.35 + Math.random() * 0.25, 0x7a7468, 5, 0.6); }
      for (let x2 = 21.8; x2 < 28.5; x2 += 0.9) fm.sphere(x2, -0.52, -1.6 + Math.sin(x2) * 0.3, 0.22, 0x8a8478, 5, 0.5);
      const fg = new THREE.Mesh(fm.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
      fg.receiveShadow = true; this.scene.add(fg);
    }
    // woods round the edges (and in the field when it is forest)
    const trees = [];
    for (let k = 0; k < (900 * this.forest + 120) * (this.Q.trees || 1); k++) {
      const x = (Math.random() - 0.5) * gw * 0.9, z = (Math.random() - 0.5) * gd * 0.9;
      const inField = Math.abs(x) < FIELD_W / 2 && Math.abs(z) < FIELD_D / 2;
      if (inField && (Math.random() > this.forest * 0.25 || Math.abs(z) < 44 && Math.abs(x) < 60)) continue;
      if (this.river && Math.abs(x - Math.sin(z * 0.04) * 8 - 25) < 6) continue;
      trees.push([x, z]);
    }
    // trees in and around the field get full models; the distant woods are low-poly
    const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const dy = G.s.day % 360, leafU = { value: new THREE.Vector3(season === 2 ? 0.85 : 0, winter ? 1 : 0, Math.max(0, Math.min(1, 1 - Math.abs(dy - 45) / 25))) };
    treeMat.onBeforeCompile = (sh) => seasonalLeaves(sh, leafU);
    for (const kind of ["pine", "oak"]) for (const nearField of [true, false]) {
      const list = trees.filter(([x, z], i) => (i % 2 === 0) === (kind === "pine") && (Math.abs(x) < FIELD_W * 0.6 && Math.abs(z) < FIELD_D * 0.6) === nearField);
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(nearField ? treeGeo(kind) : treeGeoLow(kind), treeMat, list.length);
      const d = new THREE.Object3D();
      list.forEach(([x, z], i) => { d.position.set(x, this.hAt(x, z), z); d.scale.setScalar(9 + Math.random() * 5); d.rotation.y = Math.random() * 6; d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
      im.castShadow = !!this.Q.battleShadow && nearField;
      im.computeBoundingSphere();
      this.scene.add(im);
    }
    this._dressing(nz, winter, season);
    if (this.assault) this._walls();
  }
  /* stones, briars and tussocks scattered over the field, and a few wildflowers in summer: one mesh */
  _dressing(nz, winter, season) {
    const m = new Mesher(this.Q.shaderLow ? 1 : 0), n = this.Q.shaderLow ? 0.5 : 1;
    const rnd = (a) => (Math.random() - 0.5) * a;
    const grass = winter ? 0xc8d0d0 : season === 2 ? 0x8a8a40 : 0x5a7a30, shrub = winter ? 0x8a9488 : season === 2 ? 0x8a6a30 : 0x3e6a2a;
    for (let k = 0; k < 70 * n; k++) {
      const x = rnd(FIELD_W * 1.6), z = rnd(FIELD_D * 1.6), y = this.hAt(x, z);
      if ((this.river && Math.abs(x - Math.sin(z * 0.04) * 8 - 25) < 6) || (Math.abs(x) < FIELD_W * 0.5 && Math.abs(z) < FIELD_D * 0.5 && Math.random() < 0.85)) continue;
      const r = 0.5 + Math.random() * 1.4;
      m.sphere(x, y - r * 0.3, z, r, Math.random() < 0.5 ? 0x8a8478 : 0x9a9488, 5, 0.6);
    }
    for (let k = 0; k < 110 * n; k++) {
      const x = rnd(FIELD_W * 1.8), z = rnd(FIELD_D * 1.8), y = this.hAt(x, z);
      if ((this.river && Math.abs(x - Math.sin(z * 0.04) * 8 - 25) < 6) || (Math.abs(x) < FIELD_W * 0.5 && Math.abs(z) < FIELD_D * 0.5)) continue;
      const r = 1 + Math.random() * 1.6;
      m.sphere(x, y + r * 0.4, z, r, shrub, 6, 0.75);
    }
    for (let k = 0; k < 260 * n; k++) {
      const x = rnd(FIELD_W * 1.5), z = rnd(FIELD_D * 1.5), y = this.hAt(x, z);
      m.cone(x, y, z, 0.35 + Math.random() * 0.3, 0.8 + Math.random() * 0.8, grass, 4);
    }
    if (season < 2 && !winter) for (let k = 0; k < 160 * n; k++) {
      const x = rnd(FIELD_W * 1.4), z = rnd(FIELD_D * 1.4), y = this.hAt(x, z);
      m.box(x, y, z, 0.35, 0.35, 0.35, [0xe0d040, 0xd84a3a, 0xf0f0e8, 0x9a6ad8][k % 4]);
    }
    const mesh = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }
  _walls() {
    const m = new Mesher(), lvl = this.wallLvl;
    const H2 = lvl <= 1 ? 3 : lvl === 2 ? 5 : 7, mat = lvl <= 1 ? 0x6a4a2a : 0x9a948a;
    this.wallZ = 18; this.wallH = lvl ? H2 : 0;
    this.gaps = [];
    if (this.sg.breach) this.gaps.push({ x: -22, w: 9 });
    if (this.sg.engines.ram || lvl === 0) this.gaps.push({ x: 0, w: 6 });
    if (lvl > 0) {
      for (let x = -75; x < 75; x += 2) {
        if (this.gaps.some((g) => Math.abs(x + 1 - g.x) < g.w / 2)) { if (Math.abs(x + 1) < 3) m.box(x + 1, this.hAt(x, this.wallZ), this.wallZ, 2, 0.4, 3, 0x5a4a3a); continue; }
        const y = this.hAt(x, this.wallZ);
        if (lvl <= 1) for (let k = 0; k < 4; k++) m.cyl(x + k * 0.5, y, this.wallZ, 0.28, H2 + Math.random() * 0.5, mat, 5);
        else { m.box(x + 1, y, this.wallZ, 2, H2, 2.6, mat, 0, 0.05); if (Math.floor(x / 2) % 2 === 0) m.box(x + 1, y + H2, this.wallZ - 1, 1, 0.7, 0.6, mat); }
      }
      for (const tx of [-60, -30, 30, 60]) m.cyl(tx, this.hAt(tx, this.wallZ), this.wallZ, 3, H2 + 3, mat, 10).cone(tx, this.hAt(tx, this.wallZ) + H2 + 3, this.wallZ, 3.4, 4, 0x5a3a2a, 10);
      // the gatehouse
      m.box(-6, this.hAt(-6, this.wallZ), this.wallZ, 4, H2 + 2.5, 4, mat).box(6, this.hAt(6, this.wallZ), this.wallZ, 4, H2 + 2.5, 4, mat);
    }
    // houses behind the walls
    for (let k = 0; k < 40; k++) { const x = (Math.random() - 0.5) * 130, z = 44 + Math.random() * 40; const y = this.hAt(x, z); m.box(x, y, z, 5, 3.2, 4, 0xd8cdb4, Math.random()).gable(x, y + 3.2, z, 5.4, 2.2, 4.4, 0x6b4a3a, 0); }
    const wall = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    wall.castShadow = true; wall.receiveShadow = true;
    this.scene.add(wall);
    // ladders and siege engines the attackers built
    const e = new Mesher();
    const ladders = (this.sg.engines.ladders || 0) + (this.sg.engines.tower || 0);
    this.ladderX = [];
    for (let k = 0; k < Math.min(6, ladders * 3); k++) { const x = -50 + k * 20; this.ladderX.push(x); for (let j = 0; j < 2; j++) e.box(x + j * 0.8, this.hAt(x, this.wallZ - 3), this.wallZ - 2.4, 0.15, H2 + 1.6, 0.15, 0x6a4a2a, 0); }
    if (this.sg.engines.tower) e.box(40, this.hAt(40, this.wallZ - 4), this.wallZ - 4, 5, H2 + 3, 5, 0x5a3e24);
    if (this.sg.engines.ram) e.box(0, this.hAt(0, this.wallZ - 5), this.wallZ - 5, 2.4, 2, 6, 0x5a3e24).gable(0, this.hAt(0, this.wallZ - 5) + 2, this.wallZ - 5, 2.8, 1.2, 6.4, 0x6a5a3a, Math.PI / 2);
    if (e.count) this.scene.add(new THREE.Mesh(e.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
  }

  /* ---------------- figures ---------------- */
  _figures() {
    this.meshes = [];
    this.sides.forEach((sd, si) => {
      const tunic = new THREE.Color(K(sd.kid).color).getHex();
      const counts = { inf: 0, rng: 0, cav: 0 };
      for (const r of this.regs) if (r.side === si) counts[r.cls] += r.figs0;
      sd.mesh = {};
      const figMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1 });
      for (const cls of SHAPES) {
        if (!counts[cls]) continue;
        // two versions of every soldier: detailed for regiments near the camera, simple for the rest
        const pair = {};
        for (const lod of ["hi", "lo"]) {
          const m = new Mesher(lod === "lo" ? 1 : 0);
          if (lod === "lo") m.minSize = 0.2;
          if (cls === "cav") knight(m, 0, 0, 0, 3.2, tunic, -Math.PI / 2);
          else soldier(m, 0, 0, 0, 3.2, tunic, -Math.PI / 2, cls === "inf", cls);
          const im = new THREE.InstancedMesh(m.build(), figMat, counts[cls]);
          im.castShadow = !!this.Q.battleShadow;
          im.frustumCulled = false;
          const hide = new THREE.Matrix4().makeScale(0, 0, 0);
          for (let i = 0; i < counts[cls]; i++) im.setMatrixAt(i, hide);
          pair[lod] = im;
          this.scene.add(im);
        }
        sd.mesh[cls] = pair;
      }
      // fixed slice of instances per regiment, so a regiment that stands still costs nothing
      const at = { inf: 0, rng: 0, cav: 0 };
      for (const r of this.regs) if (r.side === si) { r.slice = at[r.cls]; at[r.cls] += r.figs0; r.lod = null; r.sig = ""; }
      // Low: a soft ground shadow under each regiment instead of a shadow map
      if (!this.Q.battleShadow) {
        if (!this.blobTex) this.blobTex = blobTexture();
        for (const r of this.regs) if (r.side === si) {
          const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.38 }));
          b.renderOrder = 1;
          r.blob = b; this.scene.add(b);
        }
      }
      // standards over each regiment
      for (const r of this.regs) if (r.side === si) {
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3, 8, 2), this.app.world3d.flagMaterial(sd.kid));
        flag.geometry.translate(1.2, 0, 0);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 6, 5), new THREE.MeshStandardMaterial({ color: 0x3a2a1a }));
        pole.position.y = -1.6;
        const g = new THREE.Group(); g.add(flag, pole);
        // a bead over the standard, green to red with the regiment's heart
        if (!this.pipTex) this.pipTex = blobTexture();
        const pip = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.pipTex, color: 0x60d040, depthWrite: false }));
        pip.position.y = 2.4; pip.scale.setScalar(1.3); g.add(pip); r.pip = pip;
        r.flag = g; this.scene.add(g);
        const ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.25, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: si === this.pSide ? 0xf0c860 : 0xff5040, transparent: true, opacity: 0.8, depthWrite: false }));
        ring.visible = false; r.ring = ring; this.scene.add(ring);
      }
    });
    // missiles
    this.arrowGeo = new THREE.BufferGeometry();
    this.arrowPos = new Float32Array(3000 * 6);
    this.arrowGeo.setAttribute("position", new THREE.BufferAttribute(this.arrowPos, 3));
    this.arrows = [];
    this.arrowLines = new THREE.LineSegments(this.arrowGeo, new THREE.LineBasicMaterial({ color: 0x2a2018 }));
    this.arrowLines.frustumCulled = false;
    this.scene.add(this.arrowLines);
    this.dustTex = this.app.world3d.smokeTex;
  }
  _layout() {
    const d = this._d || (this._d = new THREE.Object3D());
    const hide = this._hide || (this._hide = new THREE.Matrix4().makeScale(0, 0, 0));
    const cp = this.camera.position, lodDist = this.Q.townLod * 2.4 + 20;
    const dirty = new Set();
    for (const r of this.regs) {
      const sd = this.sides[r.side], pair = sd.mesh[r.cls];
      if (!pair) continue;
      const alive = r.state === "waiting" ? 0 : Math.max(0, Math.ceil((r.men - r.dead) / this.perFig));
      const lod = this.followReg || Math.hypot(r.x - cp.x, r.z - cp.z) < lodDist ? "hi" : "lo";
      if (lod !== r.lod) {
        if (r.lod) { const old = pair[r.lod]; for (let k = 0; k < r.figs0; k++) old.setMatrixAt(r.slice + k, hide); dirty.add(old); }
        r.lod = lod; r.sig = "";
      }
      const im = pair[lod];
      const cols = r.formation === "deep" ? Math.max(3, Math.ceil(r.cols * 0.6)) : r.formation === "square" ? Math.ceil(Math.sqrt(alive)) : r.cols;
      const sp = r.cls === "cav" ? 1.5 : 1.0;
      const cs = Math.cos(r.face), sn = Math.sin(r.face);
      const moving = r.moving > 0 && r.state !== "melee";
      // skip the regiment when nothing about it has changed since last frame
      const animated = moving || r.state === "melee" || r.state === "rout";
      const sig = animated ? "" : `${r.x.toFixed(2)},${r.z.toFixed(2)},${r.face.toFixed(3)},${alive},${r.state},${cols},${r.onWall ? 1 : 0}`;
      if (!animated && sig === r.sig) { this._decor(r, alive, cols, sp, cs, sn); continue; }
      r.sig = sig;
      dirty.add(im);
      for (let k = 0; k < r.figs0; k++) {
        const i = r.slice + k;
        if (k >= alive) { im.setMatrixAt(i, hide); continue; }
        const row = Math.floor(k / cols), col = k % cols;
        let lx = (col - (cols - 1) / 2) * sp + (row % 2) * 0.3, lz = -row * sp * 1.1;
        if (r.state === "rout") { lx += Math.sin(k * 7.1) * 3; lz += Math.cos(k * 3.3) * 3; }
        if (r.state === "melee") { lx += Math.sin(this.time * 3 + k) * 0.25; lz += 0.6 + Math.sin(k * 1.7) * 0.5; }
        const wx = r.x + lx * cs + lz * sn, wz = r.z - lx * sn + lz * cs;
        let y = this.hAt(wx, wz);
        if (this.assault && r.onWall) y = this.hAt(wx, this.wallZ) + this.wallH;
        const bob = moving ? Math.abs(Math.sin(this.time * (r.cls === "cav" ? 12 : 8) + k)) * 0.15 : 0;
        d.position.set(wx, y + bob, wz);
        d.rotation.set(r.state === "melee" ? Math.sin(this.time * 6 + k) * 0.1 : 0, r.face + (r.state === "rout" ? Math.PI : 0), 0);
        d.scale.setScalar(1);
        d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
      }
      this._decor(r, alive, cols, sp, cs, sn);
    }
    for (const im of dirty) im.instanceMatrix.needsUpdate = true;
  }
  /* banner, selection ring and (on Low) the ground shadow of a regiment */
  _decor(r, alive, cols, sp, cs, sn) {
    const rows = Math.ceil(alive / Math.max(1, cols));
    const back = (rows * sp * 1.1) / 2;
    const fx = r.x - sn * back, fz = r.z - cs * back;
    r.flag.position.set(fx, this.hAt(fx, fz) + 5.5 + (r.onWall ? this.wallH : 0), fz);
    r.flag.rotation.y = r.face - Math.PI / 2;
    r.flag.visible = r.state !== "dead" && r.state !== "waiting";
    r.ring.visible = this.sel.has(r) && r.state !== "dead";
    if (r.ring.visible) { r.ring.position.set(fx, this.hAt(fx, fz) + 0.3, fz); r.ring.scale.setScalar(r.width * 0.6); }
    if (r.blob) {
      r.blob.visible = alive > 0 && r.state !== "rout" && !r.onWall;
      if (r.blob.visible) {
        r.blob.position.set(fx, this.hAt(fx, fz) + 0.25, fz);
        r.blob.rotation.y = r.face;
        r.blob.scale.set(cols * sp + 2.5, 1, rows * sp * 1.1 + 2.5);
      }
    }
  }

  /* ---------------- the fighting ---------------- */
  alive(r) { return r.state !== "dead" && r.state !== "fled" && r.state !== "waiting" && r.men - r.dead > 0; }
  enemies(r) { return this.regs.filter((o) => o.side !== r.side && this.alive(o) && o.state !== "rout"); }
  _step(dt) {
    this.time += dt;
    for (const r of this.regs) {
      if (r.state === "waiting" && this.time >= r.arrive) {
        r.state = "idle"; r.z = (r.side === 0 ? -1 : 1) * 56; r.sig = "";
        if (!this._relief || this._relief[r.side] !== true) { (this._relief = this._relief || [])[r.side] = true; this.banner(r.side === this.pSide ? "Reinforcements!" : "Enemy reinforcements!", r.side === this.pSide ? "Our banners on the ridge behind us" : "Fresh men join the enemy line"); for (const o of this.regs) if (o.side === r.side && this.alive(o)) o.morale = Math.min(1.1, o.morale + 0.08); }
      }
      if (!this.alive(r)) continue;
      const men = r.men - r.dead;
      r.cd -= dt;
      if (r.side !== this.pSide || (!r.order && !this.followReg) || (r.order && r.order.type === "auto")) this._ai(r);
      if (this.followReg === r) this._steer(r, dt);
      // rout
      if (r.state === "rout") {
        r.tz = (r.side === 0 ? -1 : 1) * 90; r.tx = r.x;
        if (Math.abs(r.z) > 70) { r.state = "fled"; this.regs.filter((o) => o.side === r.side && this.alive(o) && Math.hypot(o.x - r.x, o.z - r.z) < 30).forEach((o) => (o.morale -= 0.02)); continue; }
        if (r.morale > 0.45 && Math.abs(r.z) < 55) { r.state = "idle"; r.order = null; }
        r.morale += dt * 0.012 * (1 + this.sides[r.side].cmd / 20);
      }
      // movement
      let tx = r.tx, tz = r.tz;
      if (r.target && this.alive(r.target) && r.state !== "rout") { tx = r.target.x; tz = r.target.z; }
      const dx = tx - r.x, dz = tz - r.z, L = Math.hypot(dx, dz);
      const engaged = this.regs.find((o) => o.side !== r.side && this.alive(o) && Math.hypot(o.x - r.x, o.z - r.z) < (o.width + r.width) * 0.22 + 3.5);
      if (engaged && r.state !== "rout") {
        // melee
        if (r.state !== "melee") { r.state = "melee"; if (r.cls === "cav" && r.moving > 1.5 && !r.charged) this._charge(r, engaged); }
        r.face = turn(r.face, Math.atan2(engaged.x - r.x, engaged.z - r.z), dt * 3);
        this._melee(r, engaged, dt, men);
        r.moving = 0;
      } else {
        if (r.state === "melee") r.state = "idle";
        r.charged = false;
        const sp = r.U.spd * (r.cls === "cav" ? 3.6 : 1.6) * (r.state === "rout" ? 1.3 : 1) * (r.formation === "square" ? 0.5 : 1) * this._ground(r);
        const stop = r.target ? (r.target.width + r.width) * 0.2 + 2.5 : 0.5;
        if (L > stop) {
          const step = Math.min(L - stop, sp * dt);
          let nx = r.x + (dx / L) * step, nz = r.z + (dz / L) * step;
          if (this.assault) [nx, nz] = this._wallBlock(r, nx, nz);
          r.x = nx; r.z = nz;
          r.face = turn(r.face, Math.atan2(dx, dz), dt * 2.5);
          r.moving += dt;
          if (Math.random() < dt * (r.cls === "cav" ? 1.2 : 0.4)) this._dust(r.x, r.z);
        } else r.moving = 0;
        // missiles
        if (r.U.rng && r.cd <= 0 && r.hold !== true) this._shoot(r, men);
      }
      // walls: defenders on the battlements, attackers climbing
      if (this.assault) r.onWall = r.side === 1 && Math.abs(r.z - this.wallZ) < 4 && this.wallH > 0 && !this._inGap(r.x);
      if (r.morale < 0.12 && r.state !== "rout") { r.state = "rout"; r.target = null; if (r.side === this.pSide) toast(`${r.name} break and flee!`, "bad"); this._shake(r); }
    }
    this._objStep(dt);
    // the enemy captain sends in the reserve when the line wavers, or once the fight is well joined
    for (const ai of this._auto ? [0, 1] : [1 - this.pSide]) {
    const res = this.regs.filter((r) => r.side === ai && r.reserve && this.alive(r));
    if (res.length) {
      const line = this.regs.filter((r) => r.side === ai && !r.reserve && this.alive(r));
      if (!line.length || avg(line.map((r) => r.morale)) < 0.55 || this.time > 110) { for (const r of res) { r.reserve = false; r.morale = Math.min(1.1, r.morale + 0.1); } this.banner(ai === this.pSide ? "The reserve goes in!" : "The enemy commits its reserve"); }
    }
    }
    // arrows in flight
    this.arrows = this.arrows.filter((a) => { a.t += dt / a.dur; return a.t < 1; });
    this._end();
  }
  _ground(r) {
    let f = 1;
    if (this.river && Math.abs(r.x - Math.sin(r.z * 0.04) * 8 - 25) < 4) f *= 0.4 + 0.35 * this.fordAt(r.z); // the ford is shallow
    return f;
  }
  _inGap(x) { return (this.gaps || []).some((g) => Math.abs(x - g.x) < g.w / 2 + 1); }
  _wallBlock(r, nx, nz) {
    if (!this.wallH) return [nx, nz];
    const crossing = (r.z < this.wallZ - 1.5) !== (nz < this.wallZ - 1.5) || Math.abs(nz - this.wallZ) < 1.5;
    if (!crossing || this._inGap(nx)) return [nx, nz];
    const ladder = (this.ladderX || []).some((x) => Math.abs(nx - x) < 8);
    if (r.side === 0 && ladder && r.cls !== "cav") { r.climbing = (r.climbing || 0) + 1; return [r.x + (nx - r.x) * 0.25, r.z + (nz - r.z) * 0.25]; }
    if (r.side === 1) return [nx, nz];
    return [nx, Math.min(nz, this.wallZ - 2.6)];
  }
  _charge(r, t) {
    r.charged = true;
    const men = r.men - r.dead;
    const k = men * r.U.chg * 0.06 * (t.U.antiCav && t.formation !== "loose" ? 1 / t.U.antiCav : 1) * (t.formation === "square" ? 0.4 : 1) * (1 + r.xp * 0.4);
    this._hurt(t, k, r);
    t.morale -= 0.12 * r.U.chg / 4;
    this._dust(t.x, t.z, 8);
    if (r.side === this.pSide) this.flash("Charge!");
  }
  _melee(r, t, dt, men) {
    const front = Math.min(men, r.cols * 2 * this.perFig);
    const flank = Math.abs(angDiff(t.face, Math.atan2(r.x - t.x, r.z - t.z))) > 1.9 ? 1.8 : 1;
    let k = front * r.U.atk * 0.011 * dt / (1 + t.U.def * 0.14) * (0.6 + r.xp * 0.6) * (0.5 + Math.min(1, r.morale) * 0.6) * flank * (1 + this.sides[r.side].cmd * 0.015);
    if (r.U.antiCav && t.cls === "cav") k *= r.U.antiCav;
    if (r.cls === "cav" && t.U.antiCav) k /= t.U.antiCav;
    if (t.formation === "square") k *= 0.75;
    if (this.assault && t.onWall) k *= 0.45 / Math.max(1, this.wallLvl * 0.6);
    if (this.assault && r.onWall) k *= 1.4;
    if (r.general) k *= 1.6;
    this._hurt(t, k, r, flank > 1);
  }
  _shoot(r, men) {
    const range = 55;
    const ts = this.enemies(r).filter((o) => Math.hypot(o.x - r.x, o.z - r.z) < range).sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z));
    const t = r.target && this.alive(r.target) && Math.hypot(r.target.x - r.x, r.target.z - r.z) < range ? r.target : ts[0];
    if (!t) return;
    r.cd = 2.6 + Math.random();
    let k = men * r.U.rng * 0.012 / (1 + t.U.def * (r.U.pierce ? 0.05 : 0.13)) * (0.7 + r.xp * 0.5);
    if (t.formation === "square") k *= 1.3;
    if (t.onWall) k *= 0.5;
    if (r.onWall) k *= 1.35;
    const wt = G.s.weather.type; if (wt === "rain" || wt === "storm") k *= 0.6;
    this._hurt(t, k, r);
    t.morale -= 0.015;
    // the volley in the air
    const n = Math.min(40, Math.ceil(men / this.perFig / 2));
    for (let i = 0; i < n; i++) this.arrows.push({ x0: r.x + (Math.random() - 0.5) * r.width, z0: r.z, x1: t.x + (Math.random() - 0.5) * t.width, z1: t.z + (Math.random() - 0.5) * 4, t: 0, dur: 1.1 + Math.random() * 0.3, y0: this.hAt(r.x, r.z) + 2 + (r.onWall ? this.wallH : 0), y1: this.hAt(t.x, t.z) });
  }
  _hurt(t, k, by, flank = false) {
    if (k <= 0) return;
    const before = t.men - t.dead;
    t.acc = (t.acc || 0) + k;
    const kills = Math.min(before, Math.floor(t.acc));
    t.acc -= kills;
    t.dead += kills;
    t.morale -= (kills / Math.max(20, t.men0)) * 0.95 * (flank ? 1.6 : 1) * (1 - t.xp * 0.3) * (t.general ? 0.5 : 1);
    if (t.men - t.dead <= 0) { t.state = "dead"; for (const o of this.regs) if (o.side === t.side && this.alive(o) && Math.hypot(o.x - t.x, o.z - t.z) < 35) o.morale -= t.general ? 0.12 : 0.03; if (t.general) this.flash(t.side === this.pSide ? "Our general has fallen!" : "Their general is slain!"); }
  }
  _shake(r) { for (const o of this.regs) if (o.side === r.side && o !== r && this.alive(o) && !o.reserve && Math.hypot(o.x - r.x, o.z - r.z) < 25) o.morale -= 0.03; }
  _ai(r) {
    if (r.state === "rout" || r.state === "melee") return;
    const foes = this.enemies(r);
    if (!foes.length) return;
    const near = foes.slice().sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z));
    const dDefault = Math.hypot(near[0].x - r.x, near[0].z - r.z);
    const defending = this.assault && r.side === 1;
    // a reserve waits where it was put and only fights what comes at it
    if (r.reserve) { r.target = dDefault < 12 ? near[0] : null; if (!r.target) { r.tx = r.x; r.tz = r.z; } return; }
    // stand fast: hold the ground, meet only enemies who come close
    if (r.stance === "defensive" && !r.general) {
      if (dDefault < 14 && !r.U.rng) r.target = near[0];
      else { r.target = null; r.tx = r.hx ?? r.x; r.tz = r.hz ?? r.z; }
      return;
    }
    const eager = r.stance === "aggressive";
    if (r.general) {
      // a general commands from behind the line: he only draws his sword when foes come close or the enemy breaks
      const own = this.regs.filter((o) => o.side === r.side && this.alive(o) && !o.general);
      const close = dDefault < 14, chase = foes.some((o) => o.state === "rout" && Math.hypot(o.x - r.x, o.z - r.z) < 40);
      if (close || chase || !own.length) { r.target = close ? near[0] : (foes.find((o) => o.state === "rout") || near[0]); return; }
      const cx = own.reduce((a, o) => a + o.x, 0) / own.length, cz = own.reduce((a, o) => a + o.z, 0) / own.length;
      r.target = null; r.tx = cx; r.tz = cz + (r.side === 0 ? -16 : 16);
      if (defending) r.tz = r.homeZ;
      return;
    }
    if (r.U.rng) {
      // stand off and shoot; give ground when infantry comes close
      if (dDefault > (eager ? 36 : 48) && !defending) { r.target = null; r.tx = near[0].x; r.tz = near[0].z + (r.side === 0 ? -40 : 40); }
      else if (dDefault < 10 && !defending) { r.target = null; r.tx = r.x; r.tz = r.z + (r.side === 0 ? -12 : 12); }
      else { r.target = null; r.tx = r.x; r.tz = r.z; }
      return;
    }
    if (defending && r.cls !== "cav") {
      // hold the wall; meet climbers
      const atWall = foes.filter((o) => Math.abs(o.z - this.wallZ) < 10 || o.z > this.wallZ);
      if (atWall.length) r.target = atWall.sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z))[0];
      else { r.target = null; r.tx = r.x; r.tz = r.homeZ; }
      return;
    }
    // infantry waits for the enemy to come on unless it's the attacker or outshot
    const myMissiles = this.regs.filter((o) => o.side === r.side && this.alive(o) && o.U.rng).length, theirMissiles = foes.filter((o) => o.U.rng).length;
    const attacking = eager || r.side === 0 || theirMissiles > myMissiles || this.time > 40;
    if (r.cls === "cav") {
      const soft = foes.filter((o) => !o.U.antiCav || o.state === "melee").sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z));
      if (eager || this.time > 12 || r.side === 0) r.target = soft[0] || near[0];
      return;
    }
    if (attacking) r.target = near[0];
    else if (this.obj && r.side !== this.pSide && this.obj.holder !== r.side) {
      // waiting for the enemy: take the high ground (or the ford, or the crossroads) meanwhile
      r.target = null; r.tx = this.obj.x + (r.homeX ?? (r.homeX = r.x * 0.5)); r.tz = this.obj.z + (r.side === 0 ? -6 : 6);
    }
  }
  _steer(r, dt) {
    const k = this.keys;
    if (!k) return;
    let f = 0, s = 0;
    if (k.has("w")) f += 1; if (k.has("s")) f -= 1; if (k.has("a")) s += 1; if (k.has("d")) s -= 1;
    if (!f && !s) return;
    r.order = { type: "steer" }; r.target = null;
    r.face += s * dt * 1.6;
    if (f) { r.tx = r.x + Math.sin(r.face) * 8 * f; r.tz = r.z + Math.cos(r.face) * 8 * f; }
    else { r.tx = r.x; r.tz = r.z; }
  }
  _end() {
    if (this.over) return;
    const live = [0, 1].map((s) => this.regs.filter((r) => r.side === s && this.alive(r) && r.state !== "rout").length);
    if (live[0] && live[1] && this.time < 600) return;
    this.over = true;
    const winner = live[0] && !live[1] ? 0 : live[1] && !live[0] ? 1 : this.assault ? 1 : this.obj && this.obj.holder != null ? this.obj.holder : this._menLeft(0) / this.sides[0].start > this._menLeft(1) / this.sides[1].start ? 0 : 1;
    setTimeout(() => this.finish(winner), 1800);
    this.banner(winner === this.pSide ? "Victory!" : "Defeat", winner === this.pSide ? "The enemy flees the field" : "Our lines are broken");
  }
  _menLeft(s) { return this.regs.filter((r) => r.side === s && r.state !== "dead").reduce((a, r) => a + r.men - r.dead, 0); }

  /* write the outcome back into the world */
  finish(winner) {
    const loss = [{}, {}];
    let prisoners = 0;
    for (const r of this.regs) {
      if (r.general) continue;
      let dead = r.dead;
      const left = r.men - r.dead;
      if (r.side !== winner && r.state !== "waiting") {
        if (this.retreated === r.side) dead += Math.round(left * 0.05); // an ordered withdrawal: the rearguard pays
        else if (r.state === "rout" || r.state === "fled") {
          // routed and fled men of the losing side are ridden down in the pursuit, and some are taken
          const cut = Math.round(left * (this.assault ? 0.15 : 0.3)), taken = Math.round(left * 0.12);
          dead += cut + taken; prisoners += taken;
        }
      }
      loss[r.side][r.u] = (loss[r.side][r.u] || 0) + Math.min(r.men, dead);
    }
    const res = { winner: winner === 0 ? "a" : "b", aLoss: loss[0], bLoss: loss[1] };
    const genFell = this.regs.filter((r) => r.general && r.state === "dead").map((r) => r.general);
    const s = G.s;
    if (this.assault) {
      finishAssault(this.sg, res, this.A, this.D);
    } else {
      s.pendingBattle = null;
      applyResult(this.att, this.A, loss[0]);
      applyResult(this.def, this.D, loss[1]);
      afterBattle(this.att, this.def, res, this.where);
    }
    for (const id of genFell) { const c = CH(id); if (c && c.alive) c.wounds = Math.min(3, c.wounds + 1); }
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    const mine = loss[this.pSide], theirs = loss[1 - this.pSide];
    if (this.followReg && winner === this.pSide) { const c = CH(this.sides[this.pSide].commander); if (c) c.renown = (c.renown || 0) + 25; }
    // what the day brought: prisoners held for ransom, and captains who learned their trade
    const notes = [];
    const wk = K(this.sides[winner].kid);
    if (prisoners > 0 && wk) {
      const ransom = Math.round(prisoners * 1.5);
      income(wk, "Ransoms", ransom);
      notes.push(winner === this.pSide ? `${num(prisoners)} prisoners taken; their families pay ${num(ransom)} gold in ransom.` : `${num(prisoners)} of our men were taken prisoner and ransomed home at our enemy's profit.`);
    }
    for (const [si, p] of [[winner, 0.4], [1 - winner, 0.2]]) {
      const c = CH(this.sides[si].commander);
      if (!c || !c.alive || !c.skills || genFell.includes(c.id) || Math.random() > p) continue;
      c.skills.mar = Math.min(20, (c.skills.mar || 0) + 1);
      if (si === this.pSide) notes.push(`${c.name} ${si === winner ? "learned much from the victory" : "learned hard lessons in defeat"}: martial skill rises to ${c.skills.mar}.`);
    }
    if (this.obj && this.obj.holder != null) notes.push(`${this.obj.holder === this.pSide ? "We" : "The enemy"} held ${this.obj.name} at the end of the day.`);
    if (this.retreated === this.pSide) notes.push("The withdrawal was orderly: few were lost in the pursuit.");
    const lossRows = (o) => Object.entries(o).filter(([, n]) => n > 0).map(([u, n]) => `${UNITS[u] ? UNITS[u].name : u} ${num(n)}`).join(" · ") || "none";
    const m = modal(h("div", { style: { textAlign: "center" } }, h("div.event-art", {}, winner === this.pSide ? "🏆" : "🏳"),
      h("p.event-text", {}, winner === this.pSide ? (this.assault && this.pSide === 0 ? `Our men pour over the walls of ${this.town.name}!` : "The field is ours.") : (this.assault && this.pSide === 1 ? `The walls of ${this.town.name} have fallen.` : this.retreated === this.pSide ? "We quit the field in good order." : "We are driven from the field.")),
      h("p", {}, `Our losses: ${num(sum(mine))} · Enemy losses: ${num(sum(theirs))}`),
      h("p.small", {}, "Ours: " + lossRows(mine)), h("p.small", {}, "Theirs: " + lossRows(theirs)),
      ...notes.map((t) => h("p.small", {}, t)),
      this.followReg ? h("p.small", {}, "You rode with your guard: your renown grows with the tale of the fight.") : null,
      btn("Return to the map", () => { m.close(); this.exit(); }, { cls: "gold" })), { title: winner === this.pSide ? "Victory" : "Defeat", close: false });
  }

  /* ---------------- the prize of the field ---------------- */
  // a place both hosts want: the ridge, the ford, the crossroads. Holding it heartens your men and
  // dispirits theirs, and if night falls on an undecided fight the side that holds it has the day
  _objective() {
    if (this.assault) return;
    let x = 0, z = 0, name = "the Crossroads";
    if (this.river) { x = 25; z = 0; name = "the Ford"; }
    else if (this.hills >= 1) {
      let best = -1e9;
      for (let ix = -40; ix <= 40; ix += 5) for (let iz = -12; iz <= 12; iz += 4) { const y = this.hAt(ix, iz); if (y > best) { best = y; x = ix; z = iz; } }
      name = "the Ridge";
    } else if (this.forest >= 1) name = "the Old Oak";
    const grp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 10, 6), new THREE.MeshStandardMaterial({ color: 0x3a2a1a }));
    pole.position.y = 5;
    const mat = new THREE.MeshBasicMaterial({ color: 0xe8e0c8, side: THREE.DoubleSide });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4).translate(1.8, 0, 0), mat);
    flag.position.y = 8.6;
    const ring = new THREE.Mesh(new THREE.RingGeometry(13.4, 14, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf0e0b0, transparent: true, opacity: 0.35, depthWrite: false }));
    ring.position.y = 0.4;
    grp.add(pole, flag, ring);
    // the place itself, so it is worth the name: a wayside cross and fingerpost at the crossroads,
    // a cairn with an unlit beacon on the ridge, a great oak in the forest
    const lm = new Mesher(0);
    if (name === "the Crossroads") {
      lm.box(3, 0, 2, 1.2, 0.5, 1.2, 0x8a8478).box(3, 0.5, 2, 0.35, 3.2, 0.35, 0x9a9488).box(3, 2.7, 2, 1.6, 0.35, 0.35, 0x9a9488);
      lm.box(-3, 0, -2.5, 0.2, 3, 0.2, 0x5a3e26).box(-2.6, 2.5, -2.5, 1.2, 0.35, 0.08, 0x8a6a3a, 0.4).box(-3.2, 2, -2.5, 1.1, 0.35, 0.08, 0x8a6a3a, -0.6);
      lm.plane(0, 0.12, 0, 26, 2.4, 0x8a7a54).plane(0, 0.13, 0, 2.4, 26, 0x8a7a54);
    } else if (name === "the Ridge") {
      for (let k = 0; k < 9; k++) lm.sphere(Math.cos(k) * 1.2, 0, Math.sin(k) * 1.2, 0.8 + (k % 3) * 0.2, 0x8a8478, 5, 0.7);
      lm.sphere(0, 0.8, 0, 1, 0x7a7468, 5, 0.8);
      lm.box(2.5, 0, 0, 0.3, 4.2, 0.3, 0x5a3e26).box(2.5, 4.2, 0, 1.4, 0.8, 1.4, 0x3a2a1a);
      for (let k = 0; k < 6; k++) lm.box(2.5 + Math.cos(k) * 0.3, 5, Math.sin(k) * 0.3, 0.12, 0.8, 0.12, 0x6a4a2a, k);
    } else if (name === "the Old Oak") {
      lm.cyl(4, 0, 3, 0.9, 5, 0x4a3420, 8, 0.6);
      for (const [ox, oy, oz, r] of [[0, 7, 0, 4], [2.4, 6, 1.5, 3], [-2.2, 6.2, -1, 3.2], [0.5, 8.5, -1.5, 2.8]]) lm.sphere(4 + ox, oy, 3 + oz, r, 0x3a5a24, 7, 0.8);
    }
    if (lm.count) { const lmm = new THREE.Mesh(lm.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); lmm.castShadow = lmm.receiveShadow = true; grp.add(lmm); }
    grp.position.set(x, this.hAt(x, z), z);
    this.scene.add(grp);
    this.obj = { x, z, name, c: 0, holder: null, mat, flag };
  }
  _objStep(dt) {
    const o = this.obj;
    if (!o) return;
    const m = [0, 0];
    for (const r of this.regs) if (this.alive(r) && r.state !== "rout" && Math.hypot(r.x - o.x, r.z - o.z) < 14) m[r.side] += r.men - r.dead;
    const push = m[0] > m[1] * 1.5 ? -1 : m[1] > m[0] * 1.5 ? 1 : 0;
    o.c = Math.max(-1, Math.min(1, o.c + push * dt / 20));
    const holder = o.c <= -1 ? 0 : o.c >= 1 ? 1 : o.holder != null && Math.abs(o.c) > 0.5 ? o.holder : null;
    if (holder !== o.holder) {
      o.holder = holder;
      o.mat.color.set(holder == null ? 0xe8e0c8 : new THREE.Color(K(this.sides[holder].kid).color));
      if (holder != null) this.banner(holder === this.pSide ? `We hold ${o.name}!` : `The enemy takes ${o.name}`, holder === this.pSide ? "Our men take heart" : "Our men look over their shoulders");
    }
    if (holder != null) for (const r of this.regs) if (this.alive(r)) r.morale = r.side === holder ? Math.min(1.1, r.morale + dt * 0.003) : r.morale - dt * 0.0015;
    o.flag.rotation.y = Math.sin(this.time * 1.3) * 0.3;
  }
  /* the band of ground the player may deploy on */
  _deployZone() {
    const own = this.pSide, sign = this.pSign;
    this.zone = this.assault ? (own === 0 ? { z0: -52, z1: -24 } : { z0: 21, z1: 42 }) : { z0: sign < 0 ? -54 : 20, z1: sign < 0 ? -20 : 54 };
    const geo = new THREE.PlaneGeometry(150, this.zone.z1 - this.zone.z0, 30, 8).rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, zc = (this.zone.z0 + this.zone.z1) / 2;
    for (let k = 0; k < pos.count; k++) pos.setY(k, this.hAt(pos.getX(k), pos.getZ(k) + zc) + 0.35);
    this.zoneMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xf0c860, transparent: true, opacity: 0.3, depthWrite: false }));
    this.zoneMesh.position.z = zc; this.zoneMesh.renderOrder = 2;
    // bright ropes along both edges of the ground, so the zone reads from any height
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, depthWrite: false });
    for (const ez of [this.zone.z0, this.zone.z1]) {
      const eg = new THREE.PlaneGeometry(150, 0.7, 60, 1).rotateX(-Math.PI / 2);
      const ep = eg.attributes.position;
      for (let k = 0; k < ep.count; k++) ep.setY(k, this.hAt(ep.getX(k), ep.getZ(k) + ez) + 0.45);
      const e = new THREE.Mesh(eg, edgeMat);
      e.position.z = ez - zc; e.renderOrder = 3;
      this.zoneMesh.add(e);
    }
    this.scene.add(this.zoneMesh);
  }
  begin() {
    if (this.phase !== "deploy") return;
    this.phase = "battle";
    if (this.zoneMesh) { this.scene.remove(this.zoneMesh); this.zoneMesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); this.zoneMesh.material.dispose(); this.zoneMesh.children[0]?.material.dispose(); this.zoneMesh = null; }
    for (const r of this.regs) if (r.side === this.pSide) { r.order = null; r.tx = r.x; r.tz = r.z; r.homeZ = r.z; r.hx = r.x; r.hz = r.z; }
    this.banner(this.assault ? "Forward!" : "Battle is joined!", this.obj ? `Hold ${this.obj.name}` : null);
    this.renderDock();
  }
  stance(st) {
    for (const r of this.picked()) { r.stance = st; r.hx = r.x; r.hz = r.z; if (r.order && r.order.type !== "move") r.order = null; }
    this.renderDock(); this.updateSides();
  }
  toggleReserve() {
    const list = this.picked();
    const on = !list.every((r) => r.reserve);
    for (const r of list) {
      if (r.general) continue;
      r.reserve = on;
      if (this.phase === "deploy") { r.z = Math.max(this.zone.z0 + 2, Math.min(this.zone.z1 - 2, r.z + this.pSign * (on ? 12 : -12))); r.tz = r.z; r.sig = ""; }
    }
    this.renderDock(); this.updateSides();
  }
  commitReserves() {
    const res = this.regs.filter((r) => r.side === this.pSide && r.reserve && this.alive(r));
    for (const r of res) { r.reserve = false; r.order = null; r.morale = Math.min(1.1, r.morale + 0.1); }
    if (res.length) this.banner("The reserve goes in!", "Fresh men for the line");
    this.renderDock();
  }
  retreat() {
    if (this.over) return;
    if (!this._retreatArm) { this._retreatArm = true; this.renderDock(); setTimeout(() => { this._retreatArm = false; if (!this.over) this.renderDock(); }, 3000); return; }
    this.retreated = this.pSide;
    this.over = true;
    for (const r of this.mineAlive()) { r.target = null; r.tz = this.pSign * 90; r.tx = r.x; r.order = { type: "move" }; }
    this.banner("Sound the retreat!", "We fall back in good order");
    setTimeout(() => this.finish(1 - this.pSide), 1800);
  }
  picked() { return this.sel.size ? [...this.sel].filter((r) => this.alive(r)) : this.mineAlive(); }

  /* ---------------- interface ---------------- */
  _ui() {
    this.ui = h("div.battle-ui");
    this.left = h("div.battle-side.l.parch"); this.right = h("div.battle-side.r.parch");
    this.dock = h("div.battle-dock.parch");
    this.ui.append(this.left, this.right, this.dock);
    document.getElementById("ui").appendChild(this.ui);
    for (const el of document.querySelectorAll(".topbar, .sidebar, .mapmodes, .weather-chip, .inspector, .panel, .guide-card, .where-btn, .map-legend, .tracker")) el.classList.add("hidden");
    this.app.world3d.labelLayer.style.display = "none";
    for (const s of this.sides) s.start = armyMen(s.units);
    this.renderDock();
  }
  renderDock() {
    const sel = this.picked(), st = sel.length && sel.every((r) => r.stance === sel[0].stance) ? sel[0].stance : null;
    const stanceBtns = [["aggressive", "Aggressive", "Seek out the enemy and close at once"], ["steady", "Steady", "Fight as the battle comes: hold, then advance when the moment is right"], ["defensive", "Defensive", "Hold this ground; meet only those who come close"]]
      .map(([k, t, tip]) => btn(t, () => this.stance(k), { cls: "small" + (st === k ? " on" : ""), tip }));
    if (this.phase === "deploy") {
      clear(this.dock).append(
        h("span.small", { style: { maxWidth: "240px" } }, "Deployment: click a regiment, right-click inside the gold band to place it."),
        btn("Select all", () => { this.sel = new Set(this.mineAlive()); this.renderDock(); this.updateSides(); }, { cls: "small" }),
        ...stanceBtns,
        btn("Line", () => this.formation("line"), { cls: "small", tip: "Wide front" }),
        btn("Deep", () => this.formation("deep"), { cls: "small", tip: "Narrow and deep: hard to break through" }),
        btn("Square", () => this.formation("square"), { cls: "small", tip: "Strong against cavalry, slow, an easy mark for archers" }),
        btn(sel.length && sel.every((r) => r.reserve) ? "Back to the line" : "Hold in reserve", () => this.toggleReserve(), { cls: "small", tip: "Reserves wait behind the line until you commit them, fresh and unshaken by what they've seen" }),
        btn("⚔ Begin the battle", () => this.begin(), { cls: "small red" }),
        btn("Auto-resolve", () => { this.begin(); this.autoResolve(); }, { cls: "small", tip: "Let the battle play out at once" }));
      return;
    }
    const nRes = this.regs.filter((r) => r.side === this.pSide && r.reserve && this.alive(r)).length;
    clear(this.dock).append(
      btn("⏸", () => { this.speed = 0; this.renderDock(); }, { cls: "small" + (this.speed === 0 ? " on" : ""), tip: "Pause (Space)" }),
      btn("1×", () => { this.speed = 1; this.renderDock(); }, { cls: "small" + (this.speed === 1 ? " on" : "") }),
      btn("2×", () => { this.speed = 2; this.renderDock(); }, { cls: "small" + (this.speed === 2 ? " on" : "") }),
      btn("4×", () => { this.speed = 4; this.renderDock(); }, { cls: "small" + (this.speed === 4 ? " on" : "") }),
      h("span", { style: { width: "10px" } }),
      btn("Select all", () => { this.sel = new Set(this.mineAlive()); this.renderDock(); }, { cls: "small", tip: "A" }),
      btn("⚔ Attack!", () => this.orderAll("attack"), { cls: "small red", tip: "Selected regiments engage the nearest enemy" }),
      btn("Hold", () => this.orderAll("hold"), { cls: "small", tip: "Stand fast" }),
      btn("Free order", () => this.orderAll("auto"), { cls: "small", tip: "Let the captains fight as they see fit" }),
      btn("Line", () => this.formation("line"), { cls: "small", tip: "Wide front" }),
      btn("Deep", () => this.formation("deep"), { cls: "small", tip: "Narrow and deep: hard to break through" }),
      btn("Square", () => this.formation("square"), { cls: "small", tip: "Bristling square: strong against cavalry, slow, an easy mark for archers" }),
      ...stanceBtns,
      nRes ? btn(`Commit reserves (${nRes})`, () => this.commitReserves(), { cls: "small gold" }) : null,
      btn(this._retreatArm ? "Really retreat?" : "Retreat", () => this.retreat(), { cls: "small" + (this._retreatArm ? " red" : ""), tip: "Quit the field in good order: the battle is lost, but few are cut down in the pursuit" }),
      btn(this.followReg ? "🐎 Leave the guard" : "🐎 Ride with the general", () => this.toggleFollow(), { cls: "small gold", tip: "Third person: lead your guard with WASD; right-click to charge a target" }),
      btn("Auto-resolve", () => this.autoResolve(), { cls: "small", tip: "Let the battle play out at once" }));
  }
  mineAlive() { return this.regs.filter((r) => r.side === this.pSide && this.alive(r)); }
  orderAll(type) {
    const list = this.sel.size ? [...this.sel] : this.mineAlive();
    for (const r of list) {
      if (type === "attack") { const foes = this.enemies(r).sort((a, b) => Math.hypot(a.x - r.x, a.z - r.z) - Math.hypot(b.x - r.x, b.z - r.z)); r.target = foes[0] || null; r.order = { type: "attack" }; }
      else if (type === "hold") { r.target = null; r.tx = r.x; r.tz = r.z; r.order = { type: "hold" }; }
      else r.order = { type: "auto" };
    }
  }
  formation(f) { for (const r of (this.sel.size ? [...this.sel] : this.mineAlive())) r.formation = f; }
  toggleFollow() {
    if (this.followReg) { this.followReg = null; this.renderDock(); return; }
    const g = this.regs.find((r) => r.side === this.pSide && r.general && this.alive(r)) || this.mineAlive().find((r) => r.cls === "cav") || this.mineAlive()[0];
    if (!g) return;
    this.followReg = g; this.sel = new Set([g]);
    toast("You ride at the head of your guard. W/S to advance, A/D to turn, right-click an enemy to charge it.", "info");
    this.renderDock();
  }
  autoResolve() {
    this.speed = 1; this._auto = true;
    for (let i = 0; i < 6000 && !this.over; i++) { for (const r of this.regs) if (r.side === this.pSide) r.order = { type: "auto" }; this._step(0.1); }
  }
  updateSides() {
    const side = (s) => {
      const sd = this.sides[s], k = K(sd.kid);
      const regs = this.regs.filter((r) => r.side === s);
      return [h("div.row", {}, h("img", { src: armsURL(k.arms, 26, 31) }), h("b.small", {}, k.name)), h("div.small", {}, `${num(this._menLeft(s))} of ${num(sd.start)} men${sd.commander != null ? " · " + cname(sd.commander) : ""}`),
        ...regs.map((r) => h("div.bunit" + (this.sel.has(r) ? ".sel" : ""), { onclick: (e) => { if (s !== this.pSide) return; if (!e.shiftKey) this.sel.clear(); this.sel.add(r); this.updateSides(); this.renderDock(); } },
          h("span", { style: { width: "110px", opacity: this.alive(r) ? 1 : 0.4, textDecoration: r.state === "dead" ? "line-through" : "none" } }, (r.general ? "♛ " : "") + r.name + (r.state === "rout" ? " (routing)" : r.state === "fled" ? " (fled)" : r.state === "waiting" ? ` (in ${Math.max(0, Math.ceil(r.arrive - this.time))}s)` : r.reserve ? " (reserve)" : s === this.pSide && r.stance !== "steady" ? ` (${r.stance})` : "")),
          bar((r.men - r.dead) / r.men0, 1, "red"), bar(Math.max(0, r.morale), 1.1, "blue")))];
    };
    for (const r of this.regs) if (r.pip) { const m = Math.max(0, Math.min(1, r.morale)); r.pip.material.color.setRGB(m < 0.5 ? 0.95 : 0.95 - (m - 0.5) * 1.3, m < 0.5 ? 0.25 + m * 1.2 : 0.85, 0.2); r.pip.visible = r.state !== "rout" || Math.floor(this.time * 4) % 2 === 0; }
    clear(this.left).append(...side(this.pSide));
    if (this.obj) this.left.append(h("div.small", { style: { marginTop: "6px" } }, `${this.obj.name}: ${this.obj.holder == null ? "contested" : this.obj.holder === this.pSide ? "held by us" : "held by the enemy"}`), bar((1 + (this.pSide === 0 ? -this.obj.c : this.obj.c)) / 2, 1, "gold"));
    clear(this.right).append(...side(1 - this.pSide));
  }
  banner(t, sub) {
    if (this._banner) this._banner.remove();
    const b = (this._banner = h("div.banner-big", {}, t, sub ? h("small", {}, sub) : null));
    this.ui.appendChild(b);
    setTimeout(() => b.remove(), 2600);
  }
  flash(t) { this.banner(t); }

  _input() {
    const el = this.r.domElement;
    this.keys = new Set();
    let drag = null;
    this._down = (e) => { drag = { x: e.clientX, y: e.clientY, b: e.button, cx: this.cam.x, cz: this.cam.z, yaw: this.cam.yaw, moved: 0 }; };
    this._move = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      if (drag.b === 2 || e.shiftKey) { if (drag.moved > 4) this.cam.yaw = drag.yaw - dx * 0.006; return; }
      if (drag.moved > 4 && !this.followReg) { const sc = this.cam.dist / el.clientHeight * 1.4, fx = Math.sin(this.cam.yaw), fz = Math.cos(this.cam.yaw); this.cam.x = drag.cx - (dx * fz + dy * fx) * sc; this.cam.z = drag.cz - (-dx * fx + dy * fz) * sc; }
    };
    this._up = (e) => {
      if (drag && drag.moved < 5) {
        const p = this.pick(e.clientX, e.clientY);
        if (p) {
          const near = this.regs.filter((r) => this.alive(r)).map((r) => [r, Math.hypot(r.x - p.x, r.z - p.z)]).filter(([r, d]) => d < r.width * 0.6 + 3).sort((a, b) => a[1] - b[1])[0];
          if (drag.b === 0) {
            if (near && near[0].side === this.pSide) { if (!e.shiftKey) this.sel.clear(); this.sel.add(near[0]); }
            else if (!e.shiftKey) this.sel.clear();
            this.updateSides(); this.renderDock();
          } else if (drag.b === 2) this.command(p, near && near[0].side !== this.pSide ? near[0] : null);
        }
      }
      drag = null;
    };
    this._wheel = (e) => { e.preventDefault(); this.cam.dist = Math.max(12, Math.min(180, this.cam.dist * Math.pow(1.0015, e.deltaY))); };
    this._kd = (e) => {
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === " ") { e.preventDefault(); this.speed = this.speed ? 0 : 1; this.renderDock(); }
      if (k === "a" && !this.followReg && e.ctrlKey) { this.sel = new Set(this.mineAlive()); }
      // control groups: Ctrl+1..5 remembers the selection, 1..5 calls it back
      if (k >= "1" && k <= "5") {
        this.groups = this.groups || {};
        if (e.ctrlKey) { e.preventDefault(); this.groups[k] = [...this.sel]; toast(`Group ${k} set`, "info"); }
        else if (this.groups[k]) { this.sel = new Set(this.groups[k].filter((r) => this.alive(r))); this.renderDock(); this.updateSides(); }
      }
    };
    this._ku = (e) => this.keys.delete(e.key.toLowerCase());
    el.addEventListener("pointerdown", this._down); window.addEventListener("pointermove", this._move); window.addEventListener("pointerup", this._up);
    el.addEventListener("wheel", this._wheel, { passive: false }); window.addEventListener("keydown", this._kd); window.addEventListener("keyup", this._ku);
  }
  command(p, enemy) {
    const list = [...this.sel].filter((r) => this.alive(r) && r.side === this.pSide);
    if (!list.length) return;
    if (this.phase === "deploy") {
      // placing the host: inside the band, at once
      const cx = avg(list.map((r) => r.x)), cz = avg(list.map((r) => r.z));
      for (const r of list) {
        r.x = r.tx = Math.max(-70, Math.min(70, p.x + (r.x - cx)));
        r.z = r.tz = Math.max(this.zone.z0 + 2, Math.min(this.zone.z1 - 2, p.z + (r.z - cz)));
        r.sig = "";
      }
      this._marker(p.x, Math.max(this.zone.z0, Math.min(this.zone.z1, p.z)));
      return;
    }
    if (enemy) { for (const r of list) { r.target = enemy; r.order = { type: "attack" }; } return; }
    // keep their relative positions around the clicked point
    const cx = avg(list.map((r) => r.x)), cz = avg(list.map((r) => r.z));
    for (const r of list) { r.target = null; r.order = { type: "move" }; r.tx = p.x + (r.x - cx); r.tz = p.z + (r.z - cz); }
    this._marker(p.x, p.z);
  }
  pick(cx, cy) {
    const rect = this.r.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1), this.camera);
    const hit = ray.intersectObject(this.ground)[0];
    return hit ? { x: hit.point.x, z: hit.point.z } : null;
  }
  _dust(x, z, n = 2) {
    const sm = this.Q.smoke ?? 1;
    if (this.effects.length > 160 * sm) return;
    n = Math.max(1, Math.round(n * sm));
    if (sm < 1 && Math.random() > sm) return;
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dustTex, color: 0xb8a888, transparent: true, opacity: 0.45, depthWrite: false }));
      sp.position.set(x + (Math.random() - 0.5) * 6, this.hAt(x, z) + 1, z + (Math.random() - 0.5) * 6);
      sp.scale.setScalar(4);
      sp.userData = { t: 0, life: 2.5 };
      this.scene.add(sp); this.effects.push(sp);
    }
  }
  _marker(x, z) {
    const m = new THREE.Mesh(new THREE.RingGeometry(1.5, 2, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf0c860, transparent: true, depthWrite: false }));
    m.position.set(x, this.hAt(x, z) + 0.3, z);
    m.userData = { t: 0, life: 1.2, ring: true };
    this.scene.add(m); this.effects.push(m);
  }

  frame(dt) {
    const step = dt * this.speed;
    if (!this.over && step > 0 && this.phase !== "deploy") { const n = Math.ceil(step / 0.05); for (let i = 0; i < n; i++) this._step(step / n); }
    else this.time += 0;
    this._layout();
    // arrows
    let k = 0;
    for (const a of this.arrows) {
      if (k >= 3000) break;
      const t = a.t, t2 = Math.min(1, t + 0.04);
      const P = (tt) => [a.x0 + (a.x1 - a.x0) * tt, a.y0 + (a.y1 - a.y0) * tt + Math.sin(tt * Math.PI) * 14, a.z0 + (a.z1 - a.z0) * tt];
      const p1 = P(t), p2 = P(t2);
      this.arrowPos.set([...p1, ...p2], k * 6); k++;
    }
    this.arrowGeo.setDrawRange(0, k * 2);
    this.arrowGeo.attributes.position.needsUpdate = true;
    this.effects = this.effects.filter((e) => {
      e.userData.t += dt;
      const f = e.userData.t / e.userData.life;
      if (e.userData.ring) e.material.opacity = 1 - f;
      else { e.position.y += dt * 0.8; e.scale.setScalar(4 + f * 6); e.material.opacity = 0.45 * (1 - f); }
      if (f >= 1) { this.scene.remove(e); e.material.dispose(); return false; }
      return true;
    });
    if (Math.floor(this.time * 2) !== this._ut) { this._ut = Math.floor(this.time * 2); this.updateSides(); }
    // camera
    const c = this.cam;
    if (this.followReg && this.alive(this.followReg)) {
      const r = this.followReg;
      const bx = r.x - Math.sin(r.face) * 16, bz = r.z - Math.cos(r.face) * 16;
      this.camera.position.lerp(new THREE.Vector3(bx, this.hAt(bx, bz) + 7, bz), Math.min(1, dt * 4));
      this.camera.lookAt(r.x + Math.sin(r.face) * 10, this.hAt(r.x, r.z) + 2, r.z + Math.cos(r.face) * 10);
    } else {
      if (this.keys) {
        const sp = c.dist * 0.8 * dt, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
        if (this.keys.has("w")) { c.x -= fx * sp; c.z -= fz * sp; } if (this.keys.has("s")) { c.x += fx * sp; c.z += fz * sp; }
        if (this.keys.has("a")) { c.x -= fz * sp; c.z += fx * sp; } if (this.keys.has("d")) { c.x += fz * sp; c.z -= fx * sp; }
        if (this.keys.has("q")) c.yaw += dt; if (this.keys.has("e")) c.yaw -= dt;
      }
      const y0 = this.hAt(c.x, c.z);
      this.camera.position.set(c.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, y0 + Math.sin(c.pitch) * c.dist, c.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
      this.camera.lookAt(c.x, y0, c.z);
    }
    if (this.weather) {
      const tx = this.followReg && this.alive(this.followReg) ? this.followReg.x : c.x, tz = this.followReg && this.alive(this.followReg) ? this.followReg.z : c.z;
      this.weather.update(dt, G.s.weather.type, new THREE.Vector3(tx, this.hAt(tx, tz) - 4, tz), G.s.weather.intensity || 0.8, G.s.weather.wind || 0.3);
      this.sun.intensity = this.sunI + this.weather.flash * 5;
    }
    const el = this.r.domElement;
    if (this.camera.aspect !== el.clientWidth / el.clientHeight) { this.camera.aspect = el.clientWidth / el.clientHeight; this.camera.updateProjectionMatrix(); }
    this.r.render(this.scene, this.camera);
  }
  exit() {
    const el = this.r.domElement;
    el.removeEventListener("pointerdown", this._down); window.removeEventListener("pointermove", this._move); window.removeEventListener("pointerup", this._up);
    el.removeEventListener("wheel", this._wheel); window.removeEventListener("keydown", this._kd); window.removeEventListener("keyup", this._ku);
    this.ui.remove();
    for (const e of document.querySelectorAll(".hidden")) e.classList.remove("hidden");
    this.app.world3d.labelLayer.style.display = "";
    // free GPU memory: geometry and this view's own materials (the realm flag materials are shared)
    const shared = new Set(this.app.world3d.flagMats.values());
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      for (const m of [].concat(o.material || [])) if (!shared.has(m)) { if (m.map && !m.map.isCanvasTexture) m.map.dispose(); m.dispose(); }
    });
    this.r.shadowMap.enabled = this.app.world3d.Q.shadow > 0;
    this.onExit();
  }
}
const armyMen = (u) => Object.values(u).reduce((a, x) => a + x.n, 0);
const merge = (list) => { const u = {}; for (const a of list) for (const k in a.units) { u[k] = u[k] || { n: 0, xp: 0 }; u[k].xp = (u[k].xp * u[k].n + a.units[k].xp * a.units[k].n) / Math.max(1, u[k].n + a.units[k].n); u[k].n += a.units[k].n; } return u; };
const avg = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0.8);
const clsOrder = (c) => ({ inf: 0, sup: 1, rng: 2, cav: 3 })[c];
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
const turn = (a, b, k) => a + angDiff(a, b) * Math.min(1, k);

function blobTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.55, "rgba(255,255,255,0.6)"); g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
