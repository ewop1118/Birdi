/* Sovereign · city/cityview.js
   The town up close: the same town plan the simulation uses, drawn tile by tile at full size, with
   townsfolk walking the streets, ships at the quay, construction scaffolding, and a builder's
   palette to lay out new buildings (ghost preview, validity, cost) or upgrade and pull down old ones. */
import * as THREE from "three";
import { noiseTexture } from "../render/quality.js";
import { buildWeather } from "../render/env.js";
import { G, K, ST, ctrl, isPlayer, seasonIdx, kname, rulerTitle } from "../sim/state.js";
import { BUILDINGS, BUILD_ORDER, RES_INFO } from "../data/defs.js";
import { canBuild, startBuild, buildCost, buildDays, canUpgrade, upgrade, demolish } from "../sim/economy.js";
import { grid, occupant, T_LAND, T_WATER, T_RIVER, housing, isPerimeter } from "../sim/city.js";
import { buildTown, buildShip, buildFestival } from "../render/models.js";
import { festival } from "../sim/spectacles.js";
import { Mesher } from "../render/mesher.js";
import { Crowd, ROLE, POSE } from "../render/folk.js";
import { h, btn, clear, num, toast, confirmBox } from "../ui/dom.js";
import { armsURL } from "../ui/heraldry.js";

const CATS = [["Civic", "🏠"], ["Royal", "♛"], ["Food", "🌾"], ["Industry", "⚒"], ["Military", "⚔"], ["Naval", "⚓"], ["Defence", "🏰"], ["Trade", "⚖"]];

export class CityView {
  constructor(app, sid, onExit) {
    this.app = app; this.st = ST(sid); this.onExit = onExit;
    this.r = app.world3d.renderer;
    this.Q = app.world3d.Q;
    // the city is a small scene, so even Low gets (modest) real shadows here
    this.r.shadowMap.enabled = !!this.Q.cityShadow;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
    this.g = grid(this.st);
    this.half = this.g.size / 2;
    this.cam = { yaw: 0.7, dist: this.g.size * 1.15, tx: 0, tz: 0 };
    this.mine = this.st.owner === G.s.player.kid && this.st.occ == null;
    this.sel = null; this.hover = null; this.cat = "Civic";
    this.time = 0;
    this._lights();
    // the same weather as on the map: rain on the roofs, snow over the square
    this.weather = buildWeather({ count: Math.min(this.Q.weather || 1500, 2500) });
    this.weather.group.scale.setScalar(0.45); // the map's weather box, packed into the small scene of a town
    this.scene.add(this.weather.group);
    this._sky(0);
    this._ground();
    this._town();
    this._walkers();
    this._ghost();
    this._ui();
    this._input();
    this.resize();
  }
  _lights() {
    const s = this.scene;
    s.background = new THREE.Color(0x9fc0dc);
    s.fog = new THREE.Fog(0x9fc0dc, this.g.size * 1.6, this.g.size * 4);
    s.add((this.hemi = new THREE.HemisphereLight(0xcfe0ff, 0x6a5a3a, 0.9)));
    const sun = (this.sun = new THREE.DirectionalLight(0xfff0d8, 2.4));
    sun.position.set(this.g.size * 0.8, this.g.size * 1.4, this.g.size * 0.5);
    sun.castShadow = !!this.Q.cityShadow;
    sun.shadow.mapSize.set(this.Q.cityShadow || 1024, this.Q.cityShadow || 1024);
    const c = sun.shadow.camera, R = this.g.size;
    c.left = -R; c.right = R; c.top = R; c.bottom = -R; c.near = 1; c.far = R * 5;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    s.add(sun);
    // lantern light pooled in the square after dark
    this.lamp = new THREE.PointLight(0xffa850, 0, this.g.size * 0.6, 1.4);
    this.lamp.position.set(this.g.cx - this.g.size / 2 + 0.5, 1.4, this.g.cy - this.g.size / 2 + 0.5);
    s.add(this.lamp);
  }
  /* the same hour as the map: the clock keeps running while you are in town, so a visit can begin in
     the cool of morning and end with lit windows under a navy sky */
  _sky(dt) {
    const w3 = this.app.world3d, R = this.g.size;
    if (dt > 0 && w3.dayLength) w3.tod = (w3.tod + dt / w3.dayLength) % 1;
    const tod = w3.tod ?? 0.4, ang = (tod - 0.25) * Math.PI * 2;
    const sunY = Math.sin(ang), sunX = Math.cos(ang);
    const night = cl01((0.05 - sunY) / 0.25), dusk = cl01(1 - Math.abs(sunY - 0.08) / 0.3);
    const snowT = seasonIdx(G.s.day) === 3 ? (G.s.weather?.type === "snow" ? 1 : 0.75) : 0;
    w3.shared.uSnow.value += (snowT - w3.shared.uSnow.value) * Math.min(1, dt * 0.3);
    const wt = G.s.weather?.type || "clear", storm = wt === "storm" ? 1 : wt === "rain" ? 0.55 : wt === "snow" ? 0.4 : wt === "fog" ? 0.3 : 0;
    const golden = cl01(1 - Math.abs(tod - 0.69) / 0.11) * (1 - night) * (1 - storm);
    const morning = cl01(1 - Math.abs(tod - 0.3) / 0.07) * (1 - storm);
    const dir = new THREE.Vector3(sunX * 0.8, sunY, 0.45).normalize();
    if (night > 0.5) dir.negate();
    if (dir.y < 0.18) dir.y = 0.18;
    dir.normalize();
    this.sun.position.copy(dir).multiplyScalar(R * 1.7);
    const sunCol = _c1.setRGB(1, 0.94 - dusk * 0.25 - golden * 0.14, 0.85 - dusk * 0.45 - golden * 0.3);
    this.sun.color.copy(sunCol).lerp(_c2.setRGB(0.55, 0.65, 0.9), night);
    this.sun.intensity = (2.5 * (1 - night) + 0.9 * night) * (1 - storm * 0.4);
    this.hemi.intensity = (0.9 * (1 - night) + 0.5 * night) * (1 - storm * 0.15);
    this.hemi.color.setRGB(0.81 - night * 0.4, 0.88 - night * 0.36, 1.0 - night * 0.15).lerp(_c2.setRGB(0.98, 0.8, 0.6), golden * 0.4);
    const sky = _c3.setRGB(0.62, 0.75, 0.86).lerp(_c2.setRGB(0.86, 0.88, 0.9), morning * 0.6).lerp(_c2.setRGB(0.95, 0.74, 0.52), golden * 0.4)
      .lerp(_c2.setRGB(0.93, 0.62, 0.42), dusk * 0.5 * (1 - night)).lerp(_c2.setRGB(0.07, 0.1, 0.19), night).lerp(_c2.setRGB(0.5, 0.53, 0.57).multiplyScalar(1 - night * 0.7), storm * 0.5);
    this.scene.background.copy(sky);
    this.scene.fog.color.copy(sky);
    const glow = cl01(night * 1.4 + dusk * 0.4);
    if (this.winMat) this.winMat.color.setRGB(0.23 + glow * 0.85, 0.16 + glow * 0.48, 0.1 + glow * 0.06);
    if (this.lamp) this.lamp.intensity = night * 7;
    this.r.toneMappingExposure = 1.05 + night * 0.3 + golden * 0.04;
    this.night = night;
  }
  _ground() {
    const g = this.g, N = g.size, half = this.half, season = seasonIdx(G.s.day);
    const m = new Mesher();
    const grass = season === 3 ? 0xdfe4e8 : season === 2 ? 0x8a8a48 : 0x6e8f45;
    const rng = mulberry(this.st.id + 9);
    // the land beyond the town plan
    const out = 14;
    for (let y = -out; y < N + out; y++) for (let x = -out; x < N + out; x++) {
      const inside = x >= 0 && y >= 0 && x < N && y < N;
      let t = T_LAND;
      if (inside) t = g.tiles[y * N + x];
      else if (g.waterDir) { // extend the sea beyond the plan
        const d = g.waterDir === "E" ? x - N + 3 : g.waterDir === "W" ? -x + 2 : g.waterDir === "S" ? y - N + 3 : -y + 2;
        if (d > 0) t = T_WATER;
      }
      if (!inside && g.riverAxis) { const k = g.riverAxis === "V" ? x : y; const col = this._riverAt(g.riverAxis === "V" ? Math.max(0, Math.min(N - 1, y)) : Math.max(0, Math.min(N - 1, x))); if (col === k) t = T_RIVER; }
      const px = x - half + 0.5, pz = y - half + 0.5;
      if (t === T_WATER || t === T_RIVER) { m.box(px, -0.35, pz, 1, 0.2, 1, 0x8a7a5a); continue; }
      const shadeV = 0.9 + rng() * 0.15;
      m.plane(px, 0, pz, 1, 1, mulHex(grass, shadeV)); // the top is all that shows: 2 triangles, not 12
      if (!inside) {
        // the countryside round the plan: tufts of rough grass, wild flowers, field stones and
        // here and there a strip field, so the town doesn't sit on a billiard table
        // (only outside the plan, so nothing pokes through what the player builds)
        const tuft = mulHex(grass, 0.72), d = Math.max(-x - 1, -y - 1, x - N, y - N);
        for (let k = 0; k < 3; k++) if (rng() < 0.6) m.cone(px + rng() * 0.9 - 0.45, 0, pz + rng() * 0.9 - 0.45, 0.04 + rng() * 0.03, 0.07 + rng() * 0.06, tuft, 4);
        if (season < 2 && rng() < 0.18) for (let k = 0; k < 4; k++) m.sphere(px + rng() * 0.6 - 0.3, 0.03, pz + rng() * 0.6 - 0.3, 0.025, [0xe8d040, 0xf0f0f0, 0xc04a6a, 0x8a6ac0][(k + x) & 3], 4, 0.7);
        if (rng() < 0.05) m.sphere(px + rng() * 0.6 - 0.3, 0, pz + rng() * 0.6 - 0.3, 0.07 + rng() * 0.08, 0x8a8478, 5, 0.6);
        if (d >= 2 && d < 6 && ((x * 7 + y * 13) & 15) === 3 && season !== 3) {
          const rot = (x + y) & 1, fc = season === 2 ? 0xc8a848 : season === 1 ? 0xb8b048 : 0x7aa040;
          for (let k = 0; k < 4; k++) m.box(px + (rot ? (k - 1.5) * 0.22 : 0), 0, pz + (rot ? 0 : (k - 1.5) * 0.22), rot ? 0.16 : 0.95, 0.03, rot ? 0.95 : 0.16, k % 2 ? fc : mulHex(fc, 0.8));
          continue;
        }
      }
      if (!inside && rng() < 0.08) { // trees around the town
        const tx = px + rng() * 0.6 - 0.3, tz = pz + rng() * 0.6 - 0.3, s = 0.7 + rng() * 0.6;
        m.cyl(tx, 0, tz, 0.06 * s, 0.4 * s, 0x5a3e26, 5);
        if (rng() < 0.5) m.cone(tx, 0.25 * s, tz, 0.32 * s, 0.9 * s, season === 3 ? 0xe8eef0 : 0x2e5230, 7);
        else m.sphere(tx, 0.6 * s, tz, 0.35 * s, season === 2 ? (rng() < 0.5 ? 0xb07a2a : 0xa04a22) : season === 3 ? 0x9a9a90 : season === 0 && rng() < 0.3 ? (rng() < 0.6 ? 0xe2a0b4 : 0xeedcd8) : 0x46742e, 6);
      }
    }
    const mesh = new THREE.Mesh(m.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    // water
    const wg = new THREE.PlaneGeometry(N + out * 2, N + out * 2);
    wg.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.MeshStandardMaterial({ color: 0x2c6a88, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.85 });
    this.waterU = { uTime: { value: 0 }, uNoise: { value: noiseTexture() } };
    const snowU = this.app.world3d.shared.uSnow;
    this.waterMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.waterU.uTime; sh.uniforms.uNoise = this.waterU.uNoise; sh.uniforms.uSnow = snowU;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime; varying vec2 vWp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWp = position.xz;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uTime; uniform sampler2D uNoise; uniform float uSnow; varying vec2 vWp;").replace("#include <color_fragment>", "#include <color_fragment>\nfloat w = texture2D(uNoise, vWp*0.09 + vec2(uTime*0.012, uTime*0.007)).b + texture2D(uNoise, vWp*0.05 - vec2(uTime*0.009, -uTime*0.004)).g; diffuseColor.rgb += vec3(0.07,0.1,0.11)*smoothstep(1.05,1.45,w) - vec3(0.03,0.03,0.02)*smoothstep(0.9,0.5,w);\n{ float ice = smoothstep(0.55, 0.8, uSnow); float im = texture2D(uNoise, vWp*0.11).r; float cr = texture2D(uNoise, vWp*0.23).g; float crack = smoothstep(0.47, 0.5, cr) * (1.0 - smoothstep(0.5, 0.53, cr)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.55,0.66,0.74), vec3(0.82,0.88,0.92), smoothstep(0.3,0.8,im)) - crack*0.15, ice * 0.92); diffuseColor.a = mix(diffuseColor.a, 1.0, ice); }");
    };
    const water = new THREE.Mesh(wg, this.waterMat);
    water.position.y = -0.12;
    this.scene.add(water);
    // tile grid shown while building
    const lines = [];
    for (let i = 0; i <= N; i++) { lines.push(-half + i, 0.012, -half, -half + i, 0.012, half, -half, 0.012, -half + i, half, 0.012, -half + i); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
    this.gridLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18 }));
    this.gridLines.visible = false;
    this.scene.add(this.gridLines);
  }
  _riverAt(k) { // the river's column/row at position k, as grid() draws it
    const g = this.g, N = g.size;
    for (let j = 0; j < N; j++) { const t = g.riverAxis === "V" ? g.tiles[k * N + j] : g.tiles[j * N + k]; if (t === T_RIVER) return j; }
    return -99;
  }
  _town() {
    if (this.townGroup) { this.scene.remove(this.townGroup); this.townGroup.traverse((o) => o.geometry && o.geometry.dispose()); }
    const st = this.st, kid = ctrl(st), k = K(kid);
    const t = buildTown(st, { season: seasonIdx(G.s.day), city: true, ground: true, fill: !isPlayer(kid), capital: !!(k && k.capital === st.id), minor: !!(k && k.minor) });
    const grp = (this.townGroup = new THREE.Group());
    if (!this.townMat) {
      // snow settles on the roofs and every upturned face in winter, as on the map
      this.townMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
      const snowU = this.app.world3d.shared.uSnow;
      this.townMat.onBeforeCompile = (sh) => {
        sh.uniforms.uSnow = snowU;
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vUpN; varying vec3 vSW;").replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvUpN = normalize(mat3(modelMatrix) * objectNormal).y;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSW = (modelMatrix * vec4(position, 1.0)).xyz;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vUpN; varying vec3 vSW; uniform float uSnow;").replace("#include <color_fragment>", "#include <color_fragment>\nfloat sdr = fract(sin(dot(floor(vSW.xz * 6.0), vec2(12.9898, 78.233))) * 43758.5);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.98), uSnow * smoothstep(0.35, 0.75, vUpN) * step(0.08, vSW.y) * (0.75 + sdr * 0.2));");
      };
    }
    const mat = this.townMat;
    if (t.geo) { const m = new THREE.Mesh(t.geo, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m); }
    this.winMat = this.winMat || new THREE.MeshBasicMaterial({ color: 0x3a2a1a, side: THREE.DoubleSide });
    if (t.win) grp.add(new THREE.Mesh(t.win, this.winMat));
    if (t.glow) grp.add(new THREE.Mesh(t.glow, new THREE.MeshBasicMaterial({ color: 0xff7a2a })));
    if (t.scaf) { const m = new THREE.Mesh(t.scaf, mat); m.castShadow = true; grp.add(m); }
    this.mills = t.mills.map((ml) => {
      const blades = new THREE.Group();
      const bm = new THREE.Mesh(new THREE.BoxGeometry(0.06, ml.r * 2, 0.02), new THREE.MeshStandardMaterial({ color: 0xe8dcc0 }));
      const b2 = bm.clone(); b2.rotation.z = Math.PI / 2;
      blades.add(bm, b2); blades.position.set(ml.x, ml.y, ml.z); grp.add(blades);
      return blades;
    });
    const flagMat = this.app.world3d.flagMaterial(kid);
    for (const f of t.flags) {
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(f.h * 1.3, f.h * 1.6, 8, 2), flagMat);
      flag.geometry.translate(f.h * 0.65, 0, 0);
      flag.position.set(f.x, f.y, f.z);
      if (f.pole) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, f.h * 3.2, 5), mat); p.position.set(f.x, f.y - f.h * 1.2, f.z); grp.add(p); }
      grp.add(flag);
    }
    this.ships = [];
    if (!st.blockaded) for (const mo of t.moor.slice(0, 3)) {
      const sp = buildShip(mo.big ? "cog" : "longship", new THREE.Color(k.color).getHex());
      const ship = new THREE.Group();
      ship.add(new THREE.Mesh(sp.hull, mat));
      for (const s of sp.sails) { const sail = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h, 4, 4), this.app.world3d.flagMaterial(kid, "sail")); sail.rotation.y = Math.PI / 2; sail.position.set(s.x, s.y, s.z); ship.add(sail); }
      ship.scale.setScalar(0.62);
      ship.position.set(mo.x, -0.12, mo.z);
      ship.rotation.y = mo.ry;
      ship.userData.bob = Math.random() * 6;
      ship.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      grp.add(ship);
      this.ships.push(ship);
    }
    this.scene.add(grp);
    this.key = this._key();
  }
  /* a feast in town: bunting over the square, the maypole, tables, and a bonfire or lanterns by night */
  _festive() {
    const f = festival(this.st.id), key = f && f.rich ? f.kind : "";
    if (key === this.festKey) return;
    this.festKey = key;
    if (this.festGrp) { this.scene.remove(this.festGrp); this.festGrp.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.isSprite || o.userData.own) o.material.dispose(); }); this.festGrp = null; this.fire = null; }
    if (!key) return;
    const g = this.g, grp = (this.festGrp = new THREE.Group());
    const b = buildFestival(f.kind, g.cx - this.half + 0.5, g.cy - this.half + 0.5, this.st.id);
    const m = new THREE.Mesh(b.geo, this.townMat); m.castShadow = true; grp.add(m);
    if (b.glow) { const gm = new THREE.Mesh(b.glow, new THREE.MeshBasicMaterial({ color: 0xffc860 })); gm.userData.own = true; grp.add(gm); }
    if (b.fire && this.app.world3d.smokeTex) {
      const fire = (this.fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.app.world3d.smokeTex, color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));
      fire.position.set(b.fire.x, 0.22, b.fire.z); grp.add(fire);
    }
    this.scene.add(grp);
  }
  _key() { return this.st.b.map((b) => b.t + b.x + "," + b.y + b.lvl + (b.prog ? "p" + Math.ceil(b.prog / Math.max(1, b.total) * 3) : "")).join("|"); }

  /* townsfolk on the streets: a handful of figures per hundred people, each in the clothes of a
     trade the town has, walking the streets and stopping to work at the places of that trade */
  _walkers() {
    const st = this.st, ok = (b) => !b.prog && b.x >= 0;
    const roads = st.b.filter((b) => b.t === "road" && ok(b)).map((b) => [b.x, b.y]);
    roads.push([this.g.cx, this.g.cy]);
    this.roads = roads;
    const n = Math.min(this.Q.cityWalkers || 70, Math.max(6, Math.round(st.pop / 70)));
    if (this.crowd) this.crowd.dispose();
    this.crowd = new Crowd(this.scene, n, { shadow: true });
    const has = (...t) => st.b.filter((b) => ok(b) && t.includes(b.t)).length;
    const walled = st.type !== "village";
    const mix = [[ROLE.peasant, 3], [ROLE.farmer, has("farm", "pasture", "mill") * 1.2 + (walled ? 0 : 1.5)], [ROLE.worker, has("blacksmith", "foundry", "armorer", "workshop", "lumber", "quarry", "mine", "docks", "shipyard") * 0.9],
      [ROLE.merchant, has("market", "guild", "warehouse") * 0.8 + 0.3], [ROLE.fisher, has("fishery", "harbor", "docks") * 0.9], [ROLE.monk, has("church") * 0.5], [ROLE.noble, has("keep", "palace") * 0.4]];
    const tot = mix.reduce((a, r) => a + r[1], 0);
    const work = { [ROLE.worker]: POSE.work, [ROLE.farmer]: POSE.hoe, [ROLE.fisher]: POSE.fish };
    // where each trade works: the street beside the door of its buildings, facing in
    const roadSet = (this.roadSet = new Set(roads.map(([x, y]) => x + "," + y)));
    const siteTypes = {
      [ROLE.worker]: ["blacksmith", "foundry", "armorer", "workshop", "lumber", "quarry", "mine", "shipyard", "docks"],
      [ROLE.farmer]: ["farm", "pasture", "mill"], [ROLE.fisher]: ["fishery", "harbor", "docks"], [ROLE.merchant]: ["market", "guild", "warehouse"],
      [ROLE.monk]: ["church"], [ROLE.noble]: ["keep", "palace"], [ROLE.guard]: ["gatehouse", "barracks", "tower", "keep"], [ROLE.peasant]: ["house", "tavern", "market"],
    };
    this.sites = {};
    for (const [role, types] of Object.entries(siteTypes)) {
      const out = [];
      for (const b of st.b) {
        if (!ok(b) || !types.includes(b.t)) continue;
        const sz = (BUILDINGS[b.t] && BUILDINGS[b.t].size) || 1;
        for (let k = 0; k < sz; k++) {
          const hit = [[k, -1], [k, sz], [-1, k], [sz, k]].map(([ox, oy]) => [b.x + ox, b.y + oy]).find(([rx, ry]) => roadSet.has(rx + "," + ry));
          if (!hit) continue;
          const [rx, ry] = hit, bx = Math.min(Math.max(rx, b.x), b.x + sz - 1), by = Math.min(Math.max(ry, b.y), b.y + sz - 1);
          out.push({ x: rx, y: ry, px: rx + (bx - rx) * 0.38 - this.half + 0.5, pz: ry + (by - ry) * 0.38 - this.half + 0.5, face: Math.atan2(bx - rx, by - ry) });
          break;
        }
      }
      this.sites[role] = out;
    }
    const k = K(ctrl(st));
    this.walkers = [];
    for (let i = 0; i < n; i++) {
      let role = ROLE.peasant;
      if (walled && i % 7 === 0) role = ROLE.guard;
      else { let r = Math.random() * tot; for (const [ro, wt] of mix) if ((r -= wt) <= 0) { role = ro; break; } }
      const fem = role !== ROLE.guard && role !== ROLE.monk && Math.random() < (role === ROLE.peasant || role === ROLE.merchant ? 0.5 : 0.25);
      const kid = role === ROLE.peasant && Math.random() < 0.18;
      const [x, y] = roads[Math.floor(Math.random() * roads.length)];
      const col = new THREE.Color();
      if (role === ROLE.guard) col.set(k ? k.color : "#7a2a2a"); else col.setHex([0x7a3a2a, 0x3a5a7a, 0x5a6a3a, 0x8a7a5a, 0x6a4a6a, 0xa08040, 0x4a4a4a, 0x9a3030][i % 8]);
      const w = { x: x - this.half + 0.5 + (Math.random() - 0.5) * 0.6, z: y - this.half + 0.5 + (Math.random() - 0.5) * 0.6, tx: 0, tz: 0, sp: (role === ROLE.guard ? 0.42 : 0.28 + Math.random() * 0.25) * (kid ? 1.3 : 1), wait: Math.random() * 3,
        role, fem, col, act: work[role] || POSE.none, route: [], leg: Math.random() < 0.5 ? 0 : 1, pose: POSE.none, carry: Math.random() < 0.3, face: Math.random() * 6.28, ph: Math.random() * 6.28, size: (kid ? 0.66 : 0.95 + Math.random() * 0.1) * 1.4 };
      w.tx = w.x; w.tz = w.z;
      this.walkers.push(w);
    }
    // after dark most go home, and those still about carry a lantern
    if (this.lanterns) { this.scene.remove(this.lanterns); this.lanterns.geometry.dispose(); }
    this.lanterns = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffc860 }), n);
    this.lanterns.count = 0;
    this.scene.add(this.lanterns);
  }
  /* the next errand: out to the place of one's trade, then back to the street or the square */
  _errand(w) {
    const R = Math.random, pick = (a) => (a && a.length ? a[Math.floor(R() * a.length)] : null);
    w.leg++;
    const site = w.leg % 2 ? pick(this.sites[w.role]) : null;
    let tx, ty, goal;
    if (site) { tx = site.x; ty = site.y; goal = { px: site.px, pz: site.pz, face: site.face, act: w.act, stay: w.act ? 6 + R() * 8 : 2 + R() * 4 }; }
    else {
      [tx, ty] = pick(this.roads);
      goal = { px: tx - this.half + 0.5 + (R() - 0.5) * 0.5, pz: ty - this.half + 0.5 + (R() - 0.5) * 0.5, face: null, act: POSE.none, stay: R() * 3 };
      // on the square, stand round the fountain or well rather than in it
      if (tx === this.g.cx && ty === this.g.cy) { const a = R() * Math.PI * 2; goal.px = tx - this.half + 0.5 + Math.cos(a) * 0.42; goal.pz = ty - this.half + 0.5 + Math.sin(a) * 0.42; goal.face = Math.atan2(-Math.cos(a), -Math.sin(a)); }
    }
    const gx = Math.round(w.x + this.half - 0.5), gy = Math.round(w.z + this.half - 0.5);
    const path = this._cvRoute(gx, gy, tx, ty);
    if (!path) { w.goal = { ...goal, stay: 1 }; w.route = [[goal.px, goal.pz]]; return; }
    // keep to one side of the street
    const lane = w.lane ?? (w.lane = (R() - 0.5) * 0.36);
    const off = (x, y) => (x === this.g.cx && y === this.g.cy ? [lane < 0 ? -0.42 : 0.42, lane < 0 ? -0.42 : 0.42] : [lane, lane * 0.6]); // around the fountain
    w.route = path.map(([x, y]) => { const [ox, oz] = off(x, y); return [x - this.half + 0.5 + ox, y - this.half + 0.5 + oz]; });
    w.route.push([goal.px, goal.pz]);
    w.goal = goal;
    if (R() < 0.2) w.carry = !w.carry;
    w.pose = w.carry ? POSE.carry : POSE.none;
  }
  /* breadth-first along the streets */
  _cvRoute(sx, sy, tx, ty) {
    const key = (x, y) => x + "," + y, prev = new Map([[key(sx, sy), null]]), q = [[sx, sy]];
    for (let h = 0; h < q.length; h++) {
      const [x, y] = q[h];
      if (x === tx && y === ty) { const out = []; for (let k = key(x, y); k; k = prev.get(k)) { const [a, b] = k.split(",").map(Number); out.push([a, b]); } return out.reverse().slice(1); }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (prev.has(k) || !(this.roadSet.has(k) || (nx === tx && ny === ty))) continue;
        prev.set(k, key(x, y)); q.push([nx, ny]);
      }
    }
    return null;
  }
  _stepWalkers(dt) {
    const d = new THREE.Object3D(), night = this.night || 0, fest = !!this.festKey;
    const shown = Math.max(2, Math.round(this.walkers.length * (fest ? 1 : 1 - night * 0.65))), lit = night > 0.35;
    this.crowd.begin(this.time);
    this.walkers.forEach((w, i) => {
      if (i >= shown) return;
      const dx = w.tx - w.x, dz = w.tz - w.z, L = Math.hypot(dx, dz);
      let gait = 0;
      if (L < 0.03) {
        if (w.route.length) [w.tx, w.tz] = w.route.shift();
        else if (w.goal) { // at the place of the errand: work there facing in, or stand a while
          if (!w.atGoal) { w.atGoal = true; w.wait = w.goal.stay; w.pose = w.goal.act; if (w.goal.face != null) w.face = w.goal.face; }
          w.wait -= dt;
          if (w.wait <= 0) { w.atGoal = false; w.goal = null; }
        } else this._errand(w);
      } else {
        const s = Math.min(L, w.sp * dt);
        w.x += (dx / L) * s; w.z += (dz / L) * s;
        let df = Math.atan2(dx, dz) - w.face;
        while (df > Math.PI) df -= Math.PI * 2;
        while (df < -Math.PI) df += Math.PI * 2;
        w.face += df * Math.min(1, dt * 8);
        gait = Math.min(1, w.sp / 0.45);
        if (w.pose !== POSE.carry) w.pose = w.carry ? POSE.carry : POSE.none;
      }
      d.position.set(w.x, 0, w.z); d.rotation.set(0, w.face, 0); d.scale.setScalar(w.size);
      d.updateMatrix();
      this.crowd.set(0, d.matrix, w.col, w.ph, gait, w.role + (w.fem ? 8 : 0), lit ? POSE.none : w.pose);
      if (lit) { d.position.set(w.x + Math.cos(w.face) * 0.06, 0.15 + Math.sin(this.time * 5 + i) * 0.008, w.z - Math.sin(w.face) * 0.06); d.rotation.set(0, 0, 0); d.scale.setScalar(1); d.updateMatrix(); this.lanterns.setMatrixAt(i, d.matrix); }
    });
    this.crowd.commit();
    this.lanterns.count = lit ? shown : 0;
    if (lit) this.lanterns.instanceMatrix.needsUpdate = true;
  }
  _ghost() {
    this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 0.6, 1).translate(0, 0.3, 0), new THREE.MeshBasicMaterial({ color: 0x40ff60, transparent: true, opacity: 0.35, depthWrite: false }));
    this.ghost.visible = false;
    this.scene.add(this.ghost);
    this.selBox = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.05, 1.04), new THREE.MeshBasicMaterial({ color: 0xf0c860, transparent: true, opacity: 0.7 }));
    this.selBox.visible = false;
    this.scene.add(this.selBox);
  }

  /* ---------------- interface ---------------- */
  _ui() {
    const st = this.st, k = K(ctrl(st));
    this.ui = h("div.city-ui");
    this.topEl = h("div.city-top.parch");
    this.dock = h("div.city-dock.parch");
    this.info = h("div.inspector.parch", { style: { top: "140px" } });
    this.info.style.display = "none";
    this.ui.append(this.topEl, this.dock, this.info);
    document.getElementById("ui").appendChild(this.ui);
    this.app.world3d.labelLayer.style.display = "none";
    for (const el of document.querySelectorAll(".inspector:not(.city-ui *), .panel, .mapmodes, .weather-chip")) el.classList.add("hidden");
    this.renderUI();
  }
  renderUI() {
    const st = this.st, k = K(ctrl(st));
    clear(this.topEl).append(h("img", { src: armsURL(k.arms, 34, 40) }), h("div", {}, h("h2", {}, st.name), h("div.small", {}, `${kname(ctrl(st))} · population ${num(st.pop)} / housing ${num(housing(st))} · happiness ${Math.round(st.happy)}`)),
      btn("⟵ Back to the map", () => this.exit(), { cls: "gold" }));
    clear(this.dock);
    this.dock.classList.toggle("foreign", !this.mine);
    if (!this.mine) { this.dock.append(h("p.small", {}, `You walk the streets of ${st.name} as a guest of ${/ of /.test(kname(ctrl(st))) ? "the " : ""}${kname(ctrl(st))}. Only its ${rulerTitle(ctrl(st)).toLowerCase()} may build here.`)); return; }
    this.dock.append(h("div.row", {}, CATS.map(([c, ic]) => btn(`${ic} ${c}`, () => { this.cat = c; this.sel = null; this.renderUI(); }, { cls: "small" + (this.cat === c ? " on" : "") })),
      h("span.grow"), h("span.small", {}, this.sel ? `Placing: ${BUILDINGS[this.sel].name} · right-click or Esc to stop` : "Pick a building, then click a tile. Click an existing building to upgrade it.")));
    const items = BUILD_ORDER.filter((t) => (BUILDINGS[t].cat || "Civic") === this.cat || (this.cat === "Civic" && (t === "road" || t === "bridge")));
    const kid = G.s.player.kid;
    this.dock.append(h("div.bgrid", { style: { marginTop: "6px" } }, items.map((t) => {
      const d = BUILDINGS[t];
      if (d.capitalOnly && K(st.owner).capital !== st.id) return null;
      return h("div.bcard" + (this.sel === t ? ".on" : ""), {
        style: this.sel === t ? { background: "linear-gradient(#f3d68a,#e0b85a)" } : {},
        tip: `<b>${d.name}</b><br>${d.desc}<br>Cost ${costText(buildCost(kid, t))} · ${buildDays(st, t)} days`,
        onclick: () => {
          if (isPerimeter(t)) { const e = startBuild(kid, st, t, -1, -1); if (e) toast(e, "bad"); else toast(`Masons begin the ${d.name.toLowerCase()}.`, "good"); this.app.hud.refresh(); this.refresh(); return; }
          this.sel = this.sel === t ? null : t; this.renderUI();
        },
      }, h("b", {}, `${d.icon} ${d.name}`), h("div.cost", {}, costText(buildCost(kid, t))), h("div.small.muted", {}, `${st.b.filter((b) => b.t === t).length} built`));
    })));
    this.gridLines.visible = !!this.sel;
  }
  showInfo(b) {
    const st = this.st, d = BUILDINGS[b.t], kid = G.s.player.kid;
    this.info.style.display = "";
    const e = canUpgrade(kid, st, b);
    clear(this.info).append(h("div.ihead", {}, h("h2", {}, `${d.icon} ${d.name}`)), h("div.pbody", {},
      h("p.small", {}, d.desc), h("div.small", {}, `Level ${b.lvl} of ${d.max}${b.prog ? ` · under construction, ${b.prog} days left` : ""}`),
      d.prod ? h("div.small", {}, "Produces: " + Object.entries(d.prod).map(([r, v]) => `${RES_INFO[r].icon} ${v * b.lvl}/day`).join(", ")) : null,
      d.conv ? h("div.small", {}, "Turns " + Object.entries(d.conv.in || {}).map(([r, v]) => `${v} ${r}`).join(" + ") + " into " + Object.entries(d.conv.out || {}).map(([r, v]) => `${v} ${r}`).join(" + ")) : null,
      this.mine ? h("div.row", { style: { marginTop: "8px" } },
        b.lvl < d.max ? btn(`Upgrade (${costText(buildCost(kid, b.t, b.lvl + 1))})`, () => { const er = upgrade(kid, st, b); if (er) toast(er, "bad"); this.app.hud.refresh(); this.refresh(); this.showInfo(b); }, { cls: "gold small", disabled: e || false }) : null,
        btn("Demolish", () => confirmBox(`Pull down the ${d.name.toLowerCase()}?`, () => { demolish(st, b); this.info.style.display = "none"; this.selBox.visible = false; this.refresh(); }), { cls: "red small" })) : null),
    h("button.x", { onclick: () => { this.info.style.display = "none"; this.selBox.visible = false; } }, "✕"));
  }
  refresh() { this._town(); this._walkers(); this.renderUI(); }

  _input() {
    const el = this.r.domElement;
    let drag = null;
    this._down = (e) => { drag = { x: e.clientX, y: e.clientY, yaw: this.cam.yaw, tx: this.cam.tx, tz: this.cam.tz, b: e.button, moved: 0 }; };
    this._move = (e) => {
      if (drag) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
        if (drag.b === 2 || e.shiftKey) this.cam.yaw = drag.yaw - dx * 0.006;
        else if (drag.moved > 4) { const sc = this.cam.dist / el.clientHeight * 1.4, fx = Math.sin(this.cam.yaw), fz = Math.cos(this.cam.yaw); this.cam.tx = clampv(drag.tx - (dx * fz + dy * fx) * sc, this.half); this.cam.tz = clampv(drag.tz - (-dx * fx + dy * fz) * sc, this.half); }
      }
      this.hover = this.pickTile(e.clientX, e.clientY);
    };
    this._up = (e) => {
      if (drag && drag.moved < 5) {
        const t = this.pickTile(e.clientX, e.clientY);
        if (drag.b === 2) { this.sel = null; this.renderUI(); }
        else if (t) this.clickTile(t);
      }
      drag = null;
    };
    this._wheel = (e) => { e.preventDefault(); this.cam.dist = Math.max(4, Math.min(this.g.size * 2.2, this.cam.dist * Math.pow(1.0015, e.deltaY))); };
    this._keyH = (e) => { if (e.key === "Escape") { if (this.sel) { this.sel = null; this.renderUI(); } else this.exit(); } };
    el.addEventListener("pointerdown", this._down); window.addEventListener("pointermove", this._move); window.addEventListener("pointerup", this._up);
    el.addEventListener("wheel", this._wheel, { passive: false }); window.addEventListener("keydown", this._keyH);
  }
  pickTile(cx, cy) {
    const rect = this.r.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1), this.camera);
    const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
    const x = Math.floor(p.x + this.half), y = Math.floor(p.z + this.half);
    if (x < 0 || y < 0 || x >= this.g.size || y >= this.g.size) return null;
    return { x, y };
  }
  clickTile(t) {
    const st = this.st, kid = G.s.player.kid;
    if (this.sel && this.mine) {
      const e = startBuild(kid, st, this.sel, t.x, t.y);
      if (e) toast(e, "bad");
      else { toast(`Work begins on a ${BUILDINGS[this.sel].name.toLowerCase()}.`, "good"); this.app.hud.refresh(); this.refresh(); }
      return;
    }
    const b = occupant(st, t.x, t.y);
    if (b && b.t !== "road") { this.showInfo(b); const sz = BUILDINGS[b.t].size || 1; this.selBox.scale.set(sz, 1, sz); this.selBox.position.set(b.x - this.half + sz / 2, 0.03, b.y - this.half + sz / 2); this.selBox.visible = true; }
    else { this.info.style.display = "none"; this.selBox.visible = false; }
  }

  frame(dt) {
    this.time += dt;
    this.waterU.uTime.value = this.time;
    this._sky(dt);
    { const wv = G.s.weather || {}; this.weather.update(dt, wv.type, new THREE.Vector3(this.cam.tx, 0, this.cam.tz), wv.intensity ?? 0.8, wv.wind || 0); this.sun.intensity += this.weather.flash * 4; }
    if ((this._fN = (this._fN || 0) + 1) % 60 === 1) this._festive();
    if (this.fire) { this.fire.scale.setScalar(0.62 + Math.sin(this.time * 9) * 0.07 + Math.sin(this.time * 23) * 0.04); this.fire.material.opacity = 0.5 + (this.night || 0) * 0.5; }
    if (this._key() !== this.key) this.refresh();
    for (const m of this.mills) m.rotation.z += dt * 1.2;
    for (const s of this.ships) { s.rotation.x = Math.sin(this.time * 1.2 + s.userData.bob) * 0.04; s.position.y = -0.12 + Math.sin(this.time + s.userData.bob) * 0.02; }
    this._stepWalkers(dt);
    // ghost
    if (this.sel && this.hover) {
      const d = BUILDINGS[this.sel], sz = d.size || 1;
      const ok = !canBuild(G.s.player.kid, this.st, this.sel, this.hover.x, this.hover.y);
      this.ghost.visible = true;
      this.ghost.scale.set(sz, d.isRoad ? 0.08 : 1, sz);
      this.ghost.position.set(this.hover.x - this.half + sz / 2, 0, this.hover.y - this.half + sz / 2);
      this.ghost.material.color.setHex(ok ? 0x40ff60 : 0xff4030);
    } else this.ghost.visible = false;
    const c = this.cam, pitch = 0.85;
    this.camera.position.set(c.tx + Math.sin(c.yaw) * Math.cos(pitch) * c.dist, Math.sin(pitch) * c.dist, c.tz + Math.cos(c.yaw) * Math.cos(pitch) * c.dist);
    this.camera.lookAt(c.tx, 0, c.tz);
    this.resize();
    this.r.render(this.scene, this.camera);
  }
  resize() {
    const el = this.r.domElement, w = el.clientWidth, h2 = el.clientHeight;
    if (this.camera.aspect !== w / h2) { this.camera.aspect = w / h2; this.camera.updateProjectionMatrix(); }
  }
  exit() {
    const el = this.r.domElement;
    el.removeEventListener("pointerdown", this._down); window.removeEventListener("pointermove", this._move); window.removeEventListener("pointerup", this._up);
    el.removeEventListener("wheel", this._wheel); window.removeEventListener("keydown", this._keyH);
    this.ui.remove();
    this.app.world3d.labelLayer.style.display = "";
    for (const e of document.querySelectorAll(".hidden")) e.classList.remove("hidden");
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
const costText = (c) => Object.entries(c).filter(([, v]) => v).map(([r, v]) => `${r === "gold" ? "🪙" : RES_INFO[r] ? RES_INFO[r].icon : r} ${num(v)}`).join(" ");
const clampv = (v, m) => Math.max(-m, Math.min(m, v));
const cl01 = (v) => Math.max(0, Math.min(1, v));
const _c1 = new THREE.Color(), _c2 = new THREE.Color(), _c3 = new THREE.Color();
function mulHex(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return c.getHex(); }
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
