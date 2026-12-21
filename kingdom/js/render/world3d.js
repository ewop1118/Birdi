/* Sovereign · render/world3d.js
   The 3D world map. Owns the renderer, scene and camera, and keeps the scene in step with the
   simulation: towns (rebuilt from their town plans whenever they change), banners in realm colours,
   armies that march with their standards, fleets that rock on the swell with painted sails, siege
   camps with engines and smoke, beachheads, battle smoke, forests that sway and turn white in
   winter, day and night with lit windows, weather, borders and map modes. Also: strategy camera
   (pan, rotate, zoom, glide to), picking and DOM labels. */
import * as THREE from "three";
import { G, K, ST, ctrl, hostile, seasonIdx, on, inWar } from "../sim/state.js";
import { audio } from "../core/audio.js";
import { W, H, idx, B as BI, elev } from "../world/worldgen.js";
import { buildTerrain, paintOverlay, meshHeight, updateFog } from "./terrain.js";
import { buildSky, buildWater, buildClouds, buildWeather } from "./env.js";
import { buildTown, buildShip, buildArmy, buildCamp, buildSiegeRing, buildPOI, buildCaravan, buildProcession, buildFestival, treeGeo, treeGeoLow, seasonalLeaves } from "./models.js";
import { knownSettlement } from "../sim/explore.js";
import { bandOf } from "../sim/poi.js";
import { Life } from "./life.js";
import { Rainbow, Comet } from "./rainbow.js";
import { Mesher } from "./mesher.js";
import { Q as profile, Governor, noiseTexture } from "./quality.js";
import { buildRoads, buildRiverMesh, buildBridges, buildLakes } from "./landscape.js";
import { roadNetwork, riverNetwork } from "./network.js";
import { buildProps } from "./props.js";
import { buildCountry, devSig, development, countryRadii } from "./countryside.js";
import { armsCanvas } from "../ui/heraldry.js";
import { armySize } from "../sim/military.js";
import { fleetSize } from "../sim/naval.js";
import { grid } from "../sim/city.js";
import { UNITS } from "../data/defs.js";
import { RNG, clamp } from "../core/util.js";

export const TILE = 0.28;
/* smooth value noise in [0, 1] for the density of woodland */
function standNoise(x, y) {
  const h = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}

export class World3D {
  constructor(container, opts = {}) {
    this.container = container;
    this.quality = opts.quality || "medium";
    const Q = (this.Q = profile(this.quality));
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: Q.aa, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.preserve }));
    this.gov = new Governor(r, Q);
    r.shadowMap.enabled = Q.shadow > 0;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(r.domElement);
    r.domElement.className = "gl";
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 1500);
    this.scene.fog = new THREE.FogExp2(0x9fb4c8, 0.004);
    this.clock = new THREE.Timer(); this.clock.connect?.(document);
    this.time = 0;
    this.tod = opts.tod != null ? opts.tod : 0.36; // time of day 0..1 (0.5 noon)
    this.dayLength = opts.dayLength || 360; // seconds per visual day
    this.cam = { x: W / 2, z: H / 2, dist: 60, yaw: 0, tx: W / 2, tz: H / 2, tdist: 60, tyaw: 0 };
    this.mapMode = "terrain";
    this.objects = { towns: new Map(), armies: new Map(), fleets: new Map(), camps: new Map(), sieges: new Map(), pois: new Map(), effects: [] };
    this.flagMats = new Map();
    this.shared = { uTime: { value: 0 }, uSnow: { value: 0 }, uNight: { value: 0 }, uFog: { value: null }, uMapSize: { value: new THREE.Vector2(W, H) } };
    this.selection = null;
    this.labelsOn = true;
    this.handlers = {};
    this._initLights();
    this._initMaterials();
    this.labelLayer = document.createElement("div");
    this.labelLayer.className = "labels";
    container.appendChild(this.labelLayer);
    this.resize();
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(container);
    this._bindInput();
    this._unsub = on((what, data) => this._onSim(what, data));
  }

  /* ---------------- set-up ---------------- */
  _initLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0xbfd6ff, 0x5a4a30, 0.55);
    s.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
    this._applyShadows();
    s.add(this.sun, this.sun.target);
    this.fill = new THREE.DirectionalLight(0x8aa0c0, 0.25);
    s.add(this.fill);
  }
  _applyShadows() {
    const Q = this.Q;
    this.renderer.shadowMap.enabled = Q.shadow > 0;
    this.sun.castShadow = Q.shadow > 0;
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    if (Q.shadow) {
      this.sun.shadow.mapSize.set(Q.shadow, Q.shadow);
      this.sun.shadow.bias = -0.0004;
      this.sun.shadow.normalBias = 0.02;
    }
  }
  /* Switch graphics profile live: resolution, shadows and the level-of-detail ranges change at
     once; the world is rebuilt so terrain resolution and forest density follow too. */
  setQuality(id) {
    if (id === this.quality) return;
    this.quality = id;
    this.Q = profile(id);
    this.gov.setProfile(this.Q);
    this._applyShadows();
    this.scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; });
    if (this.T) { const c = { ...this.cam }; this.buildWorld(); Object.assign(this.cam, c); }
  }
  _initMaterials() {
    const snowPatch = (mat) => {
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.uSnow = this.shared.uSnow;
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vUpN; varying vec2 vSW;").replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvUpN = normalize(mat3(modelMatrix) * objectNormal).y;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSW = (modelMatrix * vec4(transformed, 1.0)).xz;");
        // snow lies thick on roofs but the ground between is trodden and patchy, so winter towns keep
        // some colour: a smooth value noise at about a house's width breaks the cover up
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vUpN; varying vec2 vSW; uniform float uSnow;\nfloat snH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat snN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(snH(i), snH(i + vec2(1.0, 0.0)), f.x), mix(snH(i + vec2(0.0, 1.0)), snH(i + vec2(1.0, 1.0)), f.x), f.y); }")
          .replace("#include <color_fragment>", "#include <color_fragment>\n{ float flat_ = smoothstep(0.96, 0.995, vUpN); float pn = snN(vSW * 4.0) * 0.65 + snN(vSW * 13.0) * 0.35; float cover = mix(0.88, smoothstep(0.25, 0.7, pn) * 0.75 + 0.1, flat_); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.86,0.89,0.95), vec3(0.95,0.96,0.98), pn), uSnow * smoothstep(0.45, 0.8, vUpN) * cover); }");
      };
      return mat;
    };
    this.townMat = snowPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.02 }));
    this.winMat = new THREE.MeshBasicMaterial({ color: 0x3a2a1a, side: THREE.DoubleSide });
    this.glowMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a });
    this.scafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.figMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.08 });
    this.shipMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    this.treeMat = snowPatch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    const sway = this.treeMat.onBeforeCompile;
    this.leafU = { value: new THREE.Vector3(0, 0, 0) };
    this.treeMat.onBeforeCompile = (sh) => {
      sway(sh);
      seasonalLeaves(sh, this.leafU);
      sh.uniforms.uTime = this.shared.uTime;
      sh.uniforms.uFog = this.shared.uFog; sh.uniforms.uMapSize = this.shared.uMapSize;
      // trees stand only on explored land: elsewhere they collapse to nothing in the vertex shader
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime; uniform sampler2D uFog; uniform vec2 uMapSize;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvec4 ip = instanceMatrix * vec4(0.0,0.0,0.0,1.0); float sw = sin(uTime*1.3 + ip.x*0.7 + ip.z*0.5) * 0.04 * position.y; transformed.x += sw; transformed.z += sw*0.6; transformed *= smoothstep(0.45, 0.6, texture2D(uFog, ip.xz / uMapSize).r);");
    };
    this.campMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xf0c860, transparent: true, opacity: 0.7, depthWrite: false, depthTest: false });
    this.pathMat = new THREE.LineDashedMaterial({ color: 0xffe9a0, dashSize: 0.4, gapSize: 0.25, transparent: true, opacity: 0.9, depthTest: false });
    this.smokeTex = makeSmokeTexture();
    this.poolMat = new THREE.MeshBasicMaterial({ map: this.smokeTex, color: 0xff8a34, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
  }
  flagMaterial(kid, kind = "banner") {
    const key = kid + kind;
    let m = this.flagMats.get(key);
    if (m) return m;
    const k = K(kid);
    const can = armsCanvas(k.arms, 128, kind === "sail" ? 128 : 160, kind === "sail" ? "rect" : "banner");
    const tex = new THREE.CanvasTexture(can);
    tex.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8, transparent: kind !== "sail", alphaTest: 0.1 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.shared.uTime;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <begin_vertex>", kind === "sail"
        ? "#include <begin_vertex>\nfloat bx = 1.0 - pow(abs(uv.x*2.0-1.0),2.0); float by = 1.0 - pow(abs(uv.y*2.0-1.0),2.0); transformed.z += bx*by*0.12 + sin(uTime*2.0 + uv.y*3.0)*0.01*bx;"
        : "#include <begin_vertex>\nfloat fx = uv.x; transformed.z += sin(uTime*4.0 - fx*6.0 + position.y*2.0) * 0.08 * fx; transformed.y += sin(uTime*3.0 - fx*5.0)*0.02*fx;");
    };
    this.flagMats.set(key, m);
    return m;
  }

  /* ---------------- world ---------------- */
  buildWorld() {
    const world = G.world, s = G.s;
    this.clearWorld();
    this.townSpots = s.settlements.map((st) => {
      const g = grid(st);
      const h0 = Math.max(0.18, heightAtCell(world, st.x + 0.5, st.y + 0.5));
      const spot = { x: st.x + 0.5, y: st.y + 0.5, r: g.size * TILE * 0.74 + 0.1, h: h0, sid: st.id, g, tile: TILE, village: st.type === "village" };
      // a dug harbour basin is joined to the open sea by a channel from the basin to the dock
      if (g.dug && g.dug.length && st.dock) {
        let bx = 0, bz = 0; for (const i of g.dug) { bx += (i % g.size) - g.size / 2 + 0.5; bz += ((i / g.size) | 0) - g.size / 2 + 0.5; }
        spot.chan = { x0: spot.x + (bx / g.dug.length) * TILE, z0: spot.y + (bz / g.dug.length) * TILE, x1: st.dock.x + 0.5, z1: st.dock.y + 0.5 };
      }
      return spot;
    });
    const Q = this.Q;
    // the road and river networks are worked out first: the terrain carves river beds and
    // wears the ground along roads from them
    const towns = s.settlements.map((st) => {
      const sp = this.townSpots[st.id], k = K(st.owner);
      return { x: sp.x, y: sp.y, r: sp.r, type: st.type, capital: !!(k && k.capital === st.id), prosperity: st.prosperity ?? 50, coastal: !!st.coastal };
    });
    this.roadNet = roadNetwork(world, { towns });
    this._towns = towns;
    this.riverChains = riverNetwork(world);
    this.T = buildTerrain(world, this.townSpots, { res: Q.terrainRes, texScale: Q.texScale, low: Q.shaderLow, castShadow: Q.terrainShadow, rivers: this.riverChains, roads: this.roadNet.chains });
    this.scene.add(this.T.mesh);
    this.shared.uFog.value = this.T.fogTex;
    updateFog(this.T, G.explored);
    G.exploreDirty = false;
    this._buildLandscape();
    this.sky = buildSky();
    this.scene.add(this.sky.mesh);
    this.water = buildWater(world, { lite: Q.shaderLow, fogTex: this.T.fogTex });
    this.scene.add(this.water.mesh);
    this.clouds = buildClouds({ lite: Q.clouds === "lite" });
    this.scene.add(this.clouds.mesh);
    this.weather = buildWeather({ count: Q.weather });
    this.scene.add(this.weather.group);
    this.rainbow = new Rainbow(this.scene);
    this.comet = new Comet(this.scene);
    this._buildTrees();
    this._buildRing();
    this.setMapMode(this.mapMode);
    this._buildSiteObjects();
    this.life = new Life(this);
    this.syncAll(true);
  }
  /* Roads, rivers and bridges as smoothed ribbons following the generated network. */
  _buildLandscape() {
    const world = G.world;
    const sh = { uFog: this.shared.uFog, uMapSize: this.shared.uMapSize, uNoise: { value: noiseTexture() }, uTime: this.shared.uTime, uNight: this.shared.uNight, uSnow: this.shared.uSnow, uWet: this.T.uniforms.uWet };
    this.rivers = buildRiverMesh(world, this.T, this.riverChains, this.townSpots, sh);
    this.scene.add(this.rivers.mesh);
    const lakes = buildLakes(world, this.T, sh);
    if (lakes) this.scene.add(lakes.mesh);
    this.roads = buildRoads(world, this.T, this.roadNet, this.townSpots, sh);
    this.scene.add(this.roads.mesh);
    // bridges inside a town are left to the town's own streets
    const inside = (x, z) => this.townSpots.some((t) => Math.hypot(t.x - x, t.y - z) < t.r * 0.95);
    const br = buildBridges(world, this.T, this.roadNet.bridges.filter((b) => !inside((b.ax + b.bx) / 2, (b.az + b.bz) / 2)));
    this.bridges = br.list;
    if (br.geo) {
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
      mat.onBeforeCompile = (c) => {
        c.uniforms.uFog = this.shared.uFog; c.uniforms.uMapSize = this.shared.uMapSize;
        c.vertexShader = c.vertexShader.replace("#include <common>", "#include <common>\nuniform sampler2D uFog; uniform vec2 uMapSize;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nif (texture2D(uFog, (modelMatrix * vec4(position,1.0)).xz / uMapSize).r < 0.5) transformed *= 0.0;");
      };
      const m = new THREE.Mesh(br.geo, mat); m.castShadow = !!this.Q.shadow; m.receiveShadow = !!this.Q.shadow; this.scene.add(m); }
    this._buildProps();
    // the roads round each town, kept for its countryside (the rest of the network is dropped)
    this._countryRoads = this.townSpots.map((sp) => {
      const R = sp.r + 4.5, out = [];
      for (const ch of this.roadNet.chains) {
        let run = [];
        for (const p of ch) { if (Math.hypot(p.x - sp.x, p.z - sp.y) < R) run.push({ x: p.x, z: p.z }); else { if (run.length > 1) out.push(run); run = []; } }
        if (run.length > 1) out.push(run);
      }
      return out;
    });
    this.country = new Map(); this._countryT = 0; this._countryI = 0;
    // the networks were only needed to build the meshes
    this.roadNet = null; this.riverChains = null;
  }
  /* Roadside, waterside and country details, merged per map chunk (see props.js). Lamps (one
     exact vertex colour) glow at night; land not yet explored hides them. */
  _buildProps() {
    const world = G.world, Q = this.Q;
    const P = buildProps(world, this.T, { roadNet: this.roadNet, rivers: this.riverChains, spots: this.townSpots, towns: this._towns, density: Q.props ?? 0.75, lakeY: (L) => elev(L.level) - 0.035 });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    mat.onBeforeCompile = (c) => {
      c.uniforms.uFog = this.shared.uFog; c.uniforms.uMapSize = this.shared.uMapSize; c.uniforms.uNight = this.shared.uNight; c.uniforms.uSnow = this.shared.uSnow; c.uniforms.uSeason = this.T.uniforms.uSeason;
      c.vertexShader = c.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPW; varying float vUpN;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvPW = (modelMatrix * vec4(transformed, 1.0)).xz;")
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvUpN = normalize(mat3(modelMatrix) * objectNormal).y;");
      // in winter snow lies on every upturned face, and the lily pads are gone under the ice
      c.fragmentShader = c.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vPW; varying float vUpN; uniform sampler2D uFog; uniform vec2 uMapSize; uniform float uNight; uniform float uSnow; uniform vec2 uSeason;")
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (texture2D(uFog, vPW / uMapSize).r < 0.5) discard;\nif (uSnow > 0.6 && all(lessThan(abs(vColor.rgb - vec3(0.0782, 0.1946, 0.0356)), vec3(0.004)))) discard;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n{ float lf = clamp((diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * 9.0, 0.0, 1.0); float lum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)); float hv = fract(sin(dot(floor(vPW * 3.0), vec2(12.9898, 78.233))) * 43758.5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum * (1.6 + hv * 0.6), lum * (1.15 - hv * 0.35), lum * 0.35), lf * uSeason.x * 0.85); }\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.94, 0.97), uSnow * smoothstep(0.35, 0.8, vUpN) * 0.8);")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nif (vColor.r > 0.99 && vColor.g > 0.6 && vColor.g < 0.76 && vColor.b < 0.2) totalEmissiveRadiance += vec3(1.0, 0.75, 0.35) * (0.15 + uNight * 1.6);");
    };
    this.propMat = mat;
    this.props = P.chunks.map((c) => {
      const m = new THREE.Mesh(c.geo, mat);
      m.receiveShadow = !!Q.shadow;
      m.userData = { cx: c.cx, cz: c.cz };
      this.scene.add(m);
      return m;
    });
    // campfire flames and lighthouse beacons
    this.campfires = P.campfires.map(([x, y, z], k) => {
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      f.position.set(x, y + 0.04, z); f.scale.setScalar(0.12); f.userData = { k, smokeT: Math.random() * 2 };
      this.scene.add(f);
      return f;
    });
    this.beacons = P.lights.filter((l) => l[3]).map(([x, y, z]) => {
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
      f.position.set(x, y, z); f.scale.setScalar(0.5);
      this.scene.add(f);
      return f;
    });
  }
  /* What the camera is looking at, for the ambient sound: the nearest known town and its kind,
     how much sea, forest and river is around, the hour, the weather and whether we are at war. */
  _audioScene() {
    const s = G.s, w = G.world, sc = audio.scene, cx = this.cam.x, cz = this.cam.z;
    let best = null, bd = 1e9;
    for (const st of s.settlements) {
      const sp = this.townSpots[st.id]; if (!sp || !knownSettlement(st)) continue;
      const d = Math.max(0, Math.hypot(sp.x - cx, sp.y - cz) - sp.r);
      if (d < bd) { bd = d; best = st; }
    }
    sc.mode = "map";
    sc.town = best && bd < 7 ? (best.type === "village" ? "village" : best.type === "castle" ? "castle" : "city") : null;
    sc.near = bd;
    sc.fest = best && bd < 7 && (s.fests || []).some((f) => f.sid === best.id && f.rich) ? 1 : 0;
    sc.size = best ? Math.min(1, 0.25 + best.pop / 5000) * (best.occ != null ? 0.5 : 1) : 0;
    sc.coastal = best && bd < 5 && best.coastal ? 1 : 0;
    sc.smithy = best && best.b.some((b) => b.t === "blacksmith" || b.t === "armorer" || b.t === "foundry");
    let sea = 0, forest = 0, river = 0, n = 0;
    for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) {
      const x = Math.floor(cx + dx), y = Math.floor(cz + dy);
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = idx(x, y); n++;
      if (w.h[i] <= 0) sea++;
      const b = w.biome[i]; if (b === BI.FOREST || b === BI.PINE) forest++;
      if (w.river[i] && Math.abs(dx) <= 2 && Math.abs(dy) <= 2) river++;
    }
    sc.sea = n ? sea / n : 0; sc.forest = n ? forest / n : 0; sc.river = Math.min(1, river / 3);
    sc.height = this.cam.dist;
    sc.night = this.night || 0;
    sc.weather = s.weather.type; sc.wind = s.weather.wind || 0.3;
    sc.season = seasonIdx(s.day);
    sc.war = inWar(s.player.kid) ? 1 : 0;
  }
  /* The country round each town (fields, farms, faubourgs, hamlets, mills): built when the camera
     first comes near, one town a frame, and redrawn when the town has changed enough to show. */
  _updateCountry(dt) {
    if (!this.country || !this.propMat) return;
    const far = (this.Q.propFar || 55) * 0.9, show = this.cam.dist < far * 1.2, s = G.s, season = seasonIdx(s.day);
    // close in, only the land round the towns in view is drawn; zoomed out, more of it; and land
    // left far behind is let go, to be laid out again if the camera comes back
    const reach = Math.min(far + 8, 12 + this.cam.dist * 1.25);
    let built = 0;
    for (const st of s.settlements) {
      const sp = this.townSpots[st.id]; if (!sp) continue;
      const d = Math.hypot(sp.x - this.cam.x, sp.y - this.cam.z), near = show && d < reach;
      let c = this.country.get(st.id);
      if (near && !c && built < 1) { c = this._buildCountry(st, season); built++; }
      if (c && c.mesh) c.mesh.visible = near;
      if (c && d > far + 40) this._dropCountry(st.id);
    }
    // now and then, see whether a town's land has changed (grown, prospered, been burnt)
    this._countryT += dt;
    if (this._countryT > 0.5) {
      this._countryT = 0;
      const ids = [...this.country.keys()];
      for (let k = 0; k < 4 && ids.length; k++) {
        const sid = ids[this._countryI++ % ids.length], c = this.country.get(sid), st = s.settlements[sid];
        if (c && c.sig !== devSig(st, this._isCapital(st), season)) { this._dropCountry(sid); this._buildCountry(st, season); }
      }
    }
  }
  _isCapital(st) { const k = K(ctrl(st)); return !!k && k.capital === st.id; }
  _buildCountry(st, season) {
    const capital = this._isCapital(st);
    const r = buildCountry(st, { T: this.T, spot: this.townSpots[st.id], spots: this.townSpots, roads: this._countryRoads[st.id] || [], capital, season, world: G.world, density: this.Q.props ?? 0.75 });
    const c = { sig: devSig(st, capital, season), mesh: null };
    if (r.geo) { c.mesh = new THREE.Mesh(r.geo, this.propMat); c.mesh.receiveShadow = !!this.Q.shadow; c.mesh.castShadow = !!this.Q.shadow && this.Q.shadowCountry !== false; this.scene.add(c.mesh); }
    this.country.set(st.id, c);
    return c;
  }
  _dropCountry(sid) { const c = this.country.get(sid); if (c && c.mesh) { this.scene.remove(c.mesh); c.mesh.geometry.dispose(); } this.country.delete(sid); }
  _updateProps(dt) {
    if (!this.props) return;
    const far = this.Q.propFar || 55, show = this.cam.dist < far * 1.1;
    for (const m of this.props) m.visible = show && Math.hypot(m.userData.cx - this.cam.x, m.userData.cz - this.cam.z) < far + 23;
    const e = G.explored, night = this.night || 0;
    const known = (x, z) => !e || e[idx(Math.min(W - 1, Math.floor(x)), Math.min(H - 1, Math.floor(z)))];
    for (const f of this.campfires) {
      const vis = show && known(f.position.x, f.position.z) && this._near(f.position.x, f.position.z, far);
      f.visible = vis;
      if (!vis) continue;
      const k = f.userData.k;
      f.scale.setScalar(0.11 + Math.sin(this.time * 12 + k) * 0.015 + Math.sin(this.time * 7.7 + k * 3) * 0.02);
      f.material.opacity = 0.6 + 0.35 * night;
      f.userData.smokeT -= dt;
      if (f.userData.smokeT <= 0) { f.userData.smokeT = 1.6 + Math.random(); this._smoke(f.position.x, f.position.y + 0.08, f.position.z, 0x8a8680, 3.5, 0.12, 0.2); }
    }
    for (const b of this.beacons) {
      b.visible = night > 0.05 && known(b.position.x, b.position.z);
      b.material.opacity = night * (0.75 + 0.25 * Math.sin(this.time * 1.7));
    }
  }
  clearWorld() {
    if (this.life) { this.life.dispose(); this.life = null; }
    this._bfKey = null; this._bfMesh = null; this.country = null;
    for (const o of [...this.scene.children]) if (o !== this.hemi && o !== this.sun && o !== this.sun.target && o !== this.fill) { this.scene.remove(o); disposeDeep(o); }
    for (const m of Object.values(this.objects)) if (m instanceof Map) m.clear();
    this.objects.effects = [];
    this.labelLayer.innerHTML = "";
    this._labelEls = null; this._labelItems = null;
  }
  /* Forests: instanced trees in square chunks, so the camera skips chunks it cannot see,
     distant chunks switch to low-poly trees and thin out gradually (instances are shuffled, so
     drawing fewer of them removes trees evenly rather than in rows), and only chunks near
     the camera cast shadows. */
  _buildTrees() {
    const world = G.world, Q = this.Q;
    const CH = 16, NX = Math.ceil(W / CH);
    const chunks = new Map();
    const rng = new RNG(world.seed + 77);
    const near = (x, y) => this.townSpots.some((t) => Math.abs(t.x - x) < t.r + 0.5 && Math.hypot(t.x - x, t.y - y) < t.r + 0.5);
    // open country round each town is farmland: the lone trees of the meadows stand back from it
    const radii = this.townSpots.map((t) => { const st = G.s.settlements[t.sid]; return countryRadii(t, development(st, this._isCapital(st)).D); });
    const tilled = (x, y) => this.townSpots.some((t, i) => Math.abs(t.x - x) < radii[i].out && Math.hypot(t.x - x, t.y - y) < radii[i].out * 0.9);
    // and the woods nearest the town were cleared for fields long ago
    const cleared = (x, y) => this.townSpots.some((t, i) => Math.abs(t.x - x) < radii[i].clear && Math.hypot(t.x - x, t.y - y) < radii[i].clear - 0.15);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = idx(x, y), b = world.biome[i];
      if (world.h[i] <= 0.02 || world.road[i] || world.river[i]) continue;
      let n = 0, kind = "oak";
      if (b === BI.FOREST) { n = 6; kind = rng.chance(0.2) ? "birch" : "oak"; }
      else if (b === BI.PINE) { n = 6; kind = "pine"; }
      else if (b === BI.HILLS) { n = rng.chance(0.4) ? 2 : 0; kind = rng.chance(0.5) ? "pine" : "oak"; }
      else if (b === BI.GRASS || b === BI.FARM) { n = rng.chance(0.18) && !tilled(x + 0.5, y + 0.5) ? 1 : 0; kind = rng.chance(0.5) ? "oak" : "bush"; }
      else if (b === BI.MOUNTAIN) { n = rng.chance(0.3) ? 1 : 0; kind = "pine"; }
      else if (b === BI.MARSH) { n = rng.chance(0.5) ? 2 : 0; kind = "birch"; }
      else if (b === BI.ARID) { n = rng.chance(0.15) ? 1 : 0; kind = world.coast[i] ? "palm" : "bush"; }
      else if (b === BI.STEPPE) { n = rng.chance(0.1) ? 1 : 0; kind = "bush"; }
      else if (b === BI.TUNDRA) { n = rng.chance(0.25) ? 1 : 0; kind = "pine"; }
      // trees line the banks of rivers and lakes through open country
      if (n < 2 && (b === BI.GRASS || b === BI.FARM || b === BI.STEPPE || b === BI.MARSH || b === BI.HILLS)) {
        let wet = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H) { const j = idx(nx, ny); if (world.river[j] >= 2 || (world.lake && world.lake[j])) wet = true; } }
        if (wet && rng.chance(0.65)) { n = 2; kind = rng.chance(0.45) ? "birch" : "oak"; }
      }
      // woods grow in stands and thin out into glades: a slow density field over the map, and within
      // each cell the trees gather round one or two clump centres rather than spreading evenly
      const dense = n >= 4 ? 0.45 + 1.1 * standNoise(x * 0.16, y * 0.16) : 1;
      // fractional densities: keep the expected count, not a rounded one
      const want = n * Q.trees * dense;
      n = Math.floor(want) + (rng.next() < want % 1 ? 1 : 0);
      const c1x = rng.next(), c1z = rng.next(), c2x = rng.next(), c2z = rng.next();
      for (let k = 0; k < n; k++) {
        const two = k % 2, sp = 0.18 + rng.next() * 0.2;
        const fx = x + Math.min(0.999, Math.max(0, (two ? c2x : c1x) + rng.gauss() * sp)), fz = y + Math.min(0.999, Math.max(0, (two ? c2z : c1z) + rng.gauss() * sp));
        if (near(fx, fz) || (n >= 2 && cleared(fx, fz))) continue;
        const kk = kind === "oak" && b === BI.FOREST && rng.chance(0.25) ? "pine" : kind;
        const key = Math.floor(fx / CH) + Math.floor(fz / CH) * NX;
        let c = chunks.get(key);
        if (!c) chunks.set(key, (c = { cx: (Math.floor(fx / CH) + 0.5) * CH, cz: (Math.floor(fz / CH) + 0.5) * CH, kinds: {} }));
        (c.kinds[kk] = c.kinds[kk] || []).push([fx, fz, rng.range(0.7, 1.35) * (dense !== 1 ? 1.15 + dense * 0.25 : 1), rng.next() * 6.28, rng.range(-0.08, 0.08)]);
      }
    }
    this.trees = [];
    this.treeGeos = {};
    for (const kind of ["pine", "oak", "birch", "palm", "bush"]) this.treeGeos[kind] = { hi: treeGeo(kind), lo: treeGeoLow(kind) };
    const dummy = new THREE.Object3D(), col = new THREE.Color();
    for (const c of chunks.values()) for (const kind in c.kinds) {
      const list = c.kinds[kind];
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      const mesh = new THREE.InstancedMesh(this.treeGeos[kind].lo, this.treeMat, list.length);
      let ymax = 0;
      list.forEach(([x, z, s, r, cc], i) => {
        const y = meshHeight(this.T, x, z) - 0.02;
        ymax = Math.max(ymax, y);
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, r, 0);
        dummy.scale.setScalar(s * 0.42);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, col.setRGB(1 + cc, 1 + cc * 0.5, 1 - cc * 0.3));
      });
      mesh.computeBoundingSphere();
      mesh.castShadow = false; mesh.receiveShadow = !!this.Q.shadow;
      mesh.userData = { kind, base: list.map((l) => l[4]), n: list.length, cx: c.cx, cz: c.cz, cy: ymax * 0.6, lod: "lo" };
      this.scene.add(mesh);
      this.trees.push(mesh);
    }
    this._treeSeason = -1;
  }
  _seasonTrees(si) {
    if (si === this._treeSeason) return;
    this._treeSeason = si;
    const col = new THREE.Color();
    for (const mesh of this.trees) {
      const k = mesh.userData.kind;
      mesh.userData.base.forEach((c, i) => {
        if (k === "oak" || k === "birch" || k === "bush") {
          // autumn and winter colours come from the leaf shader (seasonalLeaves); spring is fresher
          if (si === 0) col.setRGB(1.05 + c, 1.15 + c, 0.95);
          else col.setRGB(1 + c, 1 + c * 0.5, 1 - c * 0.3);
        } else col.setRGB(1 + c, 1 + c * 0.5, 1 - c * 0.3);
        mesh.setColorAt(i, col);
      });
      mesh.instanceColor.needsUpdate = true;
    }
  }
  /* Level of detail for forests and towns, refreshed a few times a second. */
  _updateLod() {
    const Q = this.Q, cp = this.camera.position;
    const cd = this.cam.dist, hiOK = cd < Q.treeFull * 1.6;
    const shadowR = Q.shadow ? clamp(this.cam.dist * 0.9, 12, Q.shadowSpan) : 0;
    // zoomed right out, single trees are smaller than a pixel: the canopy painted into the
    // ground carries the forests, and Low/Medium skip the 3D trees entirely
    const treesOn = cd < Q.treeHide;
    for (const m of this.trees) {
      const u = m.userData;
      m.visible = treesOn;
      if (!treesOn) continue;
      const d = Math.hypot(u.cx - cp.x, u.cy - cp.y, u.cz - cp.z);
      const dh = Math.hypot(u.cx - this.cam.x, u.cz - this.cam.z);
      const lod = hiOK && dh < Q.treeFull * 0.6 + 12 && d < cd + Q.treeFull ? "hi" : "lo";
      if (lod !== u.lod) { m.geometry = this.treeGeos[u.kind][lod]; u.lod = lod; }
      // thin out smoothly between the full and far ranges, never below the profile floor
      const t = clamp((d - cd - Q.treeFull) / Q.treeFar, 0, 1);
      const frac = 1 - t * (1 - Q.treeThin);
      m.count = Math.max(1, Math.round(u.n * frac));
      m.castShadow = shadowR > 0 && dh < shadowR + 17;
    }
    // nearest towns first, and at most a few new models per update so nothing stalls
    const towns = [...this.objects.towns.values()].map((t) => { const sp = this.townSpots[t.userData.sid]; return [t, Math.hypot(sp.x - cp.x, sp.h - cp.y, sp.y - cp.z)]; }).sort((a, b) => a[1] - b[1]);
    let builds = 0;
    const t0 = performance.now();
    this._nearTowns = [];
    for (const [t, d] of towns) {
      const u = t.userData;
      t.visible = knownSettlement(G.s.settlements[u.sid]);
      if (!t.visible) continue;
      if (d < 60) this._nearTowns.push(this.townSpots[u.sid]);
      // a little hysteresis, so a town on the threshold doesn't flicker between its two models
      const lod = d < Q.townLod * (u.lod === "hi" ? 1.12 : 1) ? "hi" : "lo";
      if (lod !== u.lod) {
        const ready = lod === "hi" ? u.near : u.far;
        // one new model per update at least, more only while the update stays under ~6 ms
        if (!ready) { if (builds >= 4 || (builds && performance.now() - t0 > 6)) { this._lodDirty = true; continue; } builds++; }
        if (lod === "hi") this._townNear(t); else this._townFar(t);
        u.lod = lod;
        if (u.near) u.near.visible = lod === "hi";
        if (u.far) u.far.visible = lod === "lo";
      }
      if (u.main) u.main.castShadow = !!Q.shadow && d < Q.townShadowDist + cd * 0.3;
    }
  }
  _buildRing() {
    const g = new THREE.RingGeometry(0.59, 0.68, 48);
    g.rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(g, this.ringMat);
    this.ring.visible = false;
    this.ring.renderOrder = 4;
    this.scene.add(this.ring);
    this.pathLine = new THREE.Line(new THREE.BufferGeometry(), this.pathMat);
    this.pathLine.visible = false;
    this.pathLine.renderOrder = 6;
    this.scene.add(this.pathLine);
  }

  /* Sites in the wild and the caravans on the roads. Each found site is one merged mesh (rebuilt
     only when it changes state); all caravans share two instanced meshes. */
  _buildSiteObjects() {
    this.objects.pois = new Map();
    const mk = (geo, n = 48) => { const m = new THREE.InstancedMesh(geo, this.figMat, n); m.count = 0; m.castShadow = !!this.Q.shadow; m.frustumCulled = false; this.scene.add(m); return m; };
    this.cvMesh = { caravan: mk(buildCaravan(false)), peddler: mk(buildCaravan(true)), procession: mk(buildProcession(false), 4), envoy: mk(buildProcession(true), 4) };
    this.cvCap = { caravan: 48, peddler: 48, procession: 4, envoy: 4 };
    this.festive = new Map();
    this.cvPos = new Map();
    this._dummy = new THREE.Object3D();
  }
  _syncPOIs() {
    const s = G.s, seen = new Set();
    for (const p of s.pois || []) {
      if (!p.found || p.hidden) continue;
      seen.add(p.id);
      const cleared = !!p.cleared || (p.type === "bandits" && !bandOf(p));
      const key = p.type + (cleared ? "c" : "") + (p.garrison != null ? "g" : "");
      let o = this.objects.pois.get(p.id);
      if (o && o.userData.key === key) continue;
      if (o) this._dropPOI(o);
      const b = buildPOI(p.type, p.id, { cleared, garrison: p.garrison != null });
      o = new THREE.Group();
      const inner = new THREE.Group();
      inner.scale.setScalar(0.72);
      if (b.geo) { const m = new THREE.Mesh(b.geo, this.campMat); m.castShadow = !!this.Q.shadow; m.receiveShadow = !!this.Q.shadow; inner.add(m); }
      if (b.win) inner.add(new THREE.Mesh(b.win, this.winMat));
      o.add(inner);
      o.position.set(p.x, meshHeight(this.T, p.x, p.y), p.y);
      o.rotation.y = (p.id * 1.7) % 6.28;
      o.userData = { key, pid: p.id, smokeT: Math.random() * 3 };
      if ((p.type === "bandits" && !cleared) || p.type === "outpost" || p.type === "hunting") {
        const fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        fire.position.set(0, 0.12, 0);
        fire.scale.setScalar(0.35);
        o.add(fire);
        o.userData.fire = fire;
      }
      this.objects.pois.set(p.id, o);
      this.scene.add(o);
    }
    for (const [id, o] of this.objects.pois) if (!seen.has(id)) { this._dropPOI(o); this.objects.pois.delete(id); }
  }
  _dropPOI(o) { this.scene.remove(o); disposeDeep(o, true); if (o.userData.fire) o.userData.fire.material.dispose(); }
  /* A town keeping its feast is hung with bunting, a bonfire burns in its square and foreign ships
     ride at its quay: added to the detailed town model while it lasts, dropped when it ends. */
  /* Where a great battle was fought, the dead lie under fresh mounds and rough crosses for a few
     years, until the grass takes them back. One merged mesh for all of them, rebuilt when the list changes. */
  _syncBattlefields() {
    const s = G.s, ex = G.explored;
    const list = (s.battles || []).filter((b) => s.day - b.day < 1080 && b.dead >= 120 && (!ex || ex[idx(Math.floor(b.x), Math.floor(b.y))]));
    const key = list.map((b) => b.day + ":" + Math.floor((s.day - b.day) / 180)).join("|");
    if (key === this._bfKey) return;
    this._bfKey = key;
    if (this._bfMesh) { this.scene.remove(this._bfMesh); this._bfMesh.geometry.dispose(); this._bfMesh = null; }
    if (!list.length) return;
    const m = new Mesher();
    for (const b of list) {
      const rng = new RNG(b.day * 7 + Math.floor(b.x * 13 + b.y)), age = (s.day - b.day) / 1080;
      const earth = new THREE.Color(0x6a5034).lerp(new THREE.Color(0x5a7a3a), age).getHex();
      const n = Math.min(9, 2 + Math.floor(b.dead / 250));
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, 6.28), r = rng.range(0.15, 0.9), x = b.x + Math.cos(a) * r, z = b.y + Math.sin(a) * r;
        const y = Math.max(0, this.groundAt(x, z));
        if (y <= 0.001) continue; // not in the water
        m.sphere(x, y - 0.03, z, 0.15, earth, 7, 0.3);
        if (rng.chance(0.7)) m.box(x, y, z - 0.1, 0.022, 0.24, 0.022, 0x5a4028).box(x, y + 0.15, z - 0.1, 0.12, 0.022, 0.022, 0x5a4028);
      }
      // a broken banner and a few spears left standing in the field
      const y0 = Math.max(0, this.groundAt(b.x, b.y));
      if (y0 > 0.001) {
        m.box(b.x + 0.3, y0, b.y - 0.25, 0.025, 0.5, 0.025, 0x3a2a1a, 0.4);
        m.box(b.x + 0.39, y0 + 0.34, b.y - 0.25, 0.17, 0.13, 0.01, age < 0.5 ? new THREE.Color(K(b.loser)?.color || "#888").getHex() : 0x7a7060, 0.4);
        for (let k = 0; k < 4; k++) m.box(b.x - 0.35 + k * 0.12, y0, b.y + 0.3, 0.016, 0.3, 0.016, 0x4a3a28, rng.range(-0.3, 0.3));
      }
    }
    if (!m.count) return;
    this._bfMesh = new THREE.Mesh(m.build(), this.townMat);
    this._bfMesh.receiveShadow = true;
    this.scene.add(this._bfMesh);
  }
  _syncFestive() {
    const s = G.s, want = new Map();
    for (const f of s.fests || []) want.set(f.sid, { f, ships: [] });
    for (const v of s.visits || []) { const w = want.get(v.sid) || { f: null, ships: [] }; w.ships.push(v); want.set(v.sid, w); }
    for (const [sid, e] of this.festive) {
      const t = this.objects.towns.get(sid), w = want.get(sid);
      const key = w ? (w.f ? w.f.kind + w.f.rich : "") + "|" + w.ships.map((v) => v.kid).join(",") : null;
      if (!w || !t || t.userData.near !== e.inner || e.key !== key) { e.inner.remove(e.grp); disposeDeep(e.grp, true); if (e.fire) e.fire.material.dispose(); this.festive.delete(sid); }
    }
    for (const [sid, w] of want) {
      if (this.festive.has(sid)) continue;
      const t = this.objects.towns.get(sid);
      const u = t && t.userData;
      if (!u || !u.near || !u.plan) continue; // decorated once the camera comes close enough to build the town
      const key = (w.f ? w.f.kind + w.f.rich : "") + "|" + w.ships.map((v) => v.kid).join(",");
      const grp = new THREE.Group(), half = u.plan.size / 2;
      const cx = u.plan.grid.cx - half + 0.5, cz = u.plan.grid.cy - half + 0.5;
      let fire = null;
      if (w.f && w.f.rich) {
        const b = buildFestival(w.f.kind, cx, cz, sid);
        const m = new THREE.Mesh(b.geo, this.townMat); m.castShadow = !!this.Q.shadow; grp.add(m);
        if (b.glow) grp.add(new THREE.Mesh(b.glow, this.glowMat));
        if (b.fire) {
          fire = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
          fire.position.set(b.fire.x, 0.2, b.fire.z); fire.scale.setScalar(0.7); grp.add(fire);
        }
      }
      // visiting ships tie up beside the town's own
      const spot = this.townSpots[sid];
      w.ships.forEach((v, i) => {
        const mo = u.plan.moor[(i + 2) % Math.max(1, u.plan.moor.length)];
        if (!mo) return;
        const ship = this._shipMesh("cog", v.kid);
        ship.scale.setScalar(0.65 / TILE * 0.45);
        // ride further out into the water than the town's own ships
        const wd = u.plan.grid.waterDir, out = 1.3 + i * 0.6, side = 1.1 * (i % 2 ? -1 : 1);
        const ox = wd === "E" ? out : wd === "W" ? -out : side, oz = wd === "S" ? out : wd === "N" ? -out : side;
        ship.position.set(mo.x + (wd === "E" || wd === "W" ? ox : side), -spot.h / TILE + 0.05 / TILE, mo.z + (wd === "N" || wd === "S" ? oz : side));
        ship.rotation.y = mo.ry + 0.3;
        ship.userData.bob = Math.random() * 6;
        grp.add(ship);
      });
      u.near.add(grp);
      this.festive.set(sid, { grp, inner: u.near, fire, key, ships: grp.children.filter((c) => c.isGroup) });
    }
  }
  _updateFestive(dt) {
    for (const e of this.festive.values()) {
      if (e.fire) { const k = 0.6 + Math.sin(this.time * 9) * 0.08 + Math.sin(this.time * 23) * 0.05; e.fire.scale.setScalar(k); e.fire.material.opacity = 0.55 + (this.night || 0) * 0.45; }
      for (const sh of e.ships) sh.rotation.x = Math.sin(this.time * 1.2 + sh.userData.bob) * 0.04;
    }
    void dt;
  }
  _updateCaravans(dt) {
    const list = G.s.caravans || [], d = this._dummy, n = { caravan: 0, peddler: 0, procession: 0, envoy: 0 };
    const live = new Set();
    for (const c of list) {
      if (!c.seen) continue;
      const kind = this.cvMesh[c.kind] ? c.kind : "caravan", m = this.cvMesh[kind];
      if (n[kind] >= this.cvCap[kind]) continue;
      live.add(c.id);
      let u = this.cvPos.get(c.id);
      if (!u) this.cvPos.set(c.id, (u = { x: c.x, z: c.y, face: 0 }));
      const dx = c.x - u.x, dz = c.y - u.z, dd = Math.hypot(dx, dz);
      const k = Math.min(1, dt * 1.5);
      if (dd > 6) { u.x = c.x; u.z = c.y; } else { u.x += dx * k; u.z += dz * k; }
      if (dd > 0.02) u.face += angDiff(u.face, Math.atan2(-dz, dx)) * Math.min(1, dt * 3);
      const moving = dd > 0.03 && c.state !== "attacked";
      d.position.set(u.x, Math.max(0, meshHeight(this.T, u.x, u.z)) + (moving ? Math.abs(Math.sin(this.time * 7 + c.id)) * 0.012 : 0), u.z);
      d.rotation.set(0, u.face, 0);
      d.scale.setScalar(0.9);
      d.updateMatrix();
      m.setMatrixAt(n[kind]++, d.matrix);
    }
    for (const kind in this.cvMesh) { const m = this.cvMesh[kind]; m.count = n[kind]; m.instanceMatrix.needsUpdate = true; }
    if (this._frameN % 120 === 0) for (const id of this.cvPos.keys()) if (!live.has(id)) this.cvPos.delete(id);
  }

  /* ---------------- sync with the simulation ---------------- */
  _onSim(what, data) {
    if (!this.T) return;
    if (what === "battle" && data && data.where) this.battleEffect(data.where.x, data.where.y, true);
    if (what === "built" && data && this.townSpots[data.sid]) this.builtEffect(data.sid);
    if (what === "charter" && data && this.townSpots[data.sid]) { this._townsDirty = true; this.builtEffect(data.sid); }
    if (what === "borders" || what === "war" || what === "diplo") this._overlayDirty = true;
    if (what === "month") { this._townsDirty = true; this._overlayDirty = true; }
  }
  syncAll(force = false) {
    this._syncTowns(force);
    this._syncArmies();
    this._syncFleets();
    this._syncCamps();
  }
  townKey(st) {
    return st.b.map((b) => b.t + b.x + "," + b.y + ":" + b.lvl + (b.prog ? "p" + Math.ceil((1 - b.prog / Math.max(1, b.total || 1)) * 3) : "")).join("|") + "|" + ctrl(st) + "|" + seasonIdx(G.s.day) + "|" + Math.round((st.prosperity || 50) / 20) + (K(ctrl(st))?.capital === st.id ? "C" : "") + (st.occ != null ? "O" : "") + (st.wallDmg > 0.15 ? "W" + Math.ceil(st.wallDmg * 4) : "") + (st.charter || "") + st.type;
  }
  _syncTowns(force) {
    const s = G.s;
    for (const st of s.settlements) {
      const key = this.townKey(st);
      let o = this.objects.towns.get(st.id);
      if (o && !force && o.userData.key === key) continue;
      if (o) { this.scene.remove(o); disposeDeep(o, true); }
      o = this._makeTown(st);
      o.userData.key = key;
      this.objects.towns.set(st.id, o);
      this.scene.add(o);
      this._lodDirty = true;
    }
  }
  /* A town is an empty group at first: its detailed (near) or simplified (far) model is built
     when the camera first needs it, a few towns per frame, so loading stays quick. */
  _makeTown(st) {
    const spot = this.townSpots[st.id];
    const grp = new THREE.Group();
    grp.position.set(spot.x, spot.h, spot.y);
    grp.userData = { sid: st.id, mills: [], lod: null, near: null, far: null };
    return grp;
  }
  /* what a town plan needs to know about its place in the realm: is it the seat of a crown, and
     how great is that crown (more banners round a mighty capital's square) */
  _townOpts(st) {
    const k = K(ctrl(st));
    const capital = !!k && k.capital === st.id;
    let power = 0;
    if (capital) for (const o of G.s.settlements) if (ctrl(o) === k.id) power++;
    // how far below the town's ground the sea lies, in plan units: the quays reach down to it
    const sp = this.townSpots && this.townSpots[st.id];
    // where the land under a village falls away to the shore (the terrain is coarser than its plan)
    const landAt = sp && st.type === "village" ? (lx, lz) => (this.groundAt(sp.x + lx * TILE, sp.y + lz * TILE) - sp.h) / TILE : null;
    return { season: seasonIdx(G.s.day), capital, minor: !!(k && k.minor), power, seaDrop: sp ? sp.h / TILE : 0.6, landAt };
  }
  _townNear(grp) {
    if (grp.userData.near) return grp.userData.near;
    const st = G.s.settlements[grp.userData.sid];
    const spot = this.townSpots[st.id];
    const t = buildTown(st, this._townOpts(st));
    const inner = new THREE.Group();
    inner.scale.setScalar(TILE);
    grp.add(inner);
    if (t.geo) { const m = new THREE.Mesh(t.geo, this.townMat); m.castShadow = !!this.Q.shadow; m.receiveShadow = !!this.Q.shadow; inner.add(m); grp.userData.main = m; }
    spot.chimneys = t.chimneys; // for the hearth smoke of townsfolk life
    // a dug harbour basin is filled with the sea's own water, a hair above sea level so the
    // coarser terrain of low quality settings never shows through it
    const g = t.grid;
    if (g && g.dug && g.dug.length && this.water) {
      const pos = [], half = g.size / 2, y = -(this.townSpots[st.id].h - 0.03) / TILE;
      for (const i of g.dug) {
        const x = (i % g.size) - half, z = ((i / g.size) | 0) - half;
        pos.push(x, y, z, x, y, z + 1, x + 1, y, z, x + 1, y, z, x, y, z + 1, x + 1, y, z + 1);
      }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      bg.computeVertexNormals();
      inner.add(new THREE.Mesh(bg, this.water.mesh.material));
    }
    if (t.win) inner.add(new THREE.Mesh(t.win, this.winMat));
    if (t.glow) inner.add(new THREE.Mesh(t.glow, this.glowMat));
    // by night each street lamp throws a warm pool of light on the cobbles, and the square glows
    if (t.lamps && t.lamps.length && g) {
      const pos = [], uv = [], add = (x, z, r) => { pos.push(x - r, 0.03, z - r, x - r, 0.03, z + r, x + r, 0.03, z - r, x + r, 0.03, z - r, x - r, 0.03, z + r, x + r, 0.03, z + r); uv.push(0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1); };
      for (let i = 0; i < t.lamps.length; i += 2) add(t.lamps[i], t.lamps[i + 1], 0.55);
      add(g.cx - g.size / 2 + 0.5, g.cy - g.size / 2 + 0.5, 1.6);
      const bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      bg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      const pm = new THREE.Mesh(bg, this.poolMat); pm.renderOrder = 2; inner.add(pm);
    }
    if (t.scaf) { const m = new THREE.Mesh(t.scaf, this.scafMat); m.castShadow = true; inner.add(m); }
    grp.userData.mills = [];
    for (const ml of t.mills) {
      const blades = new THREE.Group();
      const bm = new THREE.Mesh(new THREE.BoxGeometry(0.06, ml.r * 2, 0.02), new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.9 }));
      const bm2 = bm.clone(); bm2.rotation.z = Math.PI / 2;
      blades.add(bm, bm2);
      blades.position.set(ml.x, ml.y, ml.z);
      inner.add(blades);
      grp.userData.mills.push(blades);
    }
    const kid = ctrl(st);
    for (const f of t.flags) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, f.h * 3.2, 5), this.figMat);
      if (f.pole) { pole.position.set(f.x, f.y - f.h * 1.2, f.z); inner.add(pole); }
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(f.h * 1.3, f.h * 1.6, 8, 2), this.flagMaterial(kid));
      flag.geometry.translate(f.h * 0.65, 0, 0);
      flag.position.set(f.x, f.y + (f.pole ? f.h * 0.3 : 0), f.z);
      flag.castShadow = true;
      inner.add(flag);
    }
    // ships at their moorings
    if (!st.blockaded) for (const mo of t.moor.slice(0, 2)) {
      const ship = this._shipMesh(mo.big ? "cog" : "longship", kid);
      ship.scale.setScalar(0.65 / TILE * 0.45);
      ship.position.set(mo.x, -spot.h / TILE + 0.05 / TILE, mo.z);
      ship.rotation.y = mo.ry;
      ship.userData.bob = Math.random() * 6;
      inner.add(ship);
      (grp.userData.ships = grp.userData.ships || []).push(ship);
    }
    grp.userData.near = inner;
    grp.userData.plan = { grid: t.grid, moor: t.moor, size: t.size };
    this._festDirty = true;
    return inner;
  }
  /* The distant version of a town: one simplified mesh plus its windows, built when first needed. */
  _townFar(grp) {
    const u = grp.userData;
    if (u.far) return u.far;
    const st = G.s.settlements[u.sid];
    const t = buildTown(st, { ...this._townOpts(st), lod: true, ground: false });
    const far = new THREE.Group();
    far.scale.setScalar(TILE);
    if (t.geo) far.add(new THREE.Mesh(t.geo, this.townMat));
    if (t.win) far.add(new THREE.Mesh(t.win, this.winMat));
    if (t.glow) far.add(new THREE.Mesh(t.glow, this.glowMat));
    for (const f of t.flags.slice(0, 1)) {
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(f.h * 1.3, f.h * 1.6), this.flagMaterial(ctrl(st)));
      flag.geometry.translate(f.h * 0.65, 0, 0);
      flag.position.set(f.x, f.y + (f.pole ? f.h * 0.3 : 0), f.z);
      far.add(flag);
    }
    grp.add(far);
    u.far = far;
    return far;
  }
  _shipMesh(type, kid) {
    const k = K(kid);
    const accent = new THREE.Color(k ? k.color : "#aa3333").getHex();
    const sp = buildShip(type, accent);
    const g = new THREE.Group();
    const hull = new THREE.Mesh(sp.hull, this.shipMat);
    hull.castShadow = true;
    g.add(hull);
    const mat = k ? this.flagMaterial(kid, "sail") : new THREE.MeshStandardMaterial({ color: 0xe8e0d0, side: THREE.DoubleSide });
    for (const s of sp.sails) {
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h, 6, 6), mat);
      sail.rotation.y = Math.PI / 2;
      sail.position.set(s.x, s.y, s.z);
      sail.castShadow = true;
      g.add(sail);
    }
    return g;
  }
  _syncArmies() {
    const s = G.s, seen = new Set();
    for (const a of s.armies) {
      if (a.fleet != null || !armySize(a)) continue;
      if (!a.seen && !a._always) continue;
      seen.add(a.id);
      const n = armySize(a);
      const count = clamp(Math.round(3 + Math.log2(Math.max(1, n / 40)) * 2), 3, 15);
      const comp = {};
      for (const u in a.units) comp[UNITS[u].cls] = (comp[UNITS[u].cls] || 0) + a.units[u].n;
      const key = count + ":" + Math.round((comp.cav || 0) / n * 4) + ":" + Math.round((comp.rng || 0) / n * 4) + ":" + a.kingdom;
      let o = this.objects.armies.get(a.id);
      if (o && o.userData.key !== key) { this.scene.remove(o); disposeDeep(o, true); o = null; }
      if (!o) {
        const units = {};
        for (const u in a.units) units[u] = { n: a.units[u].n, cls: UNITS[u].cls };
        const k = K(a.kingdom);
        o = new THREE.Group();
        const body = new THREE.Mesh(buildArmy(units, new THREE.Color(k.color).getHex(), count), this.figMat);
        body.castShadow = true;
        body.scale.setScalar(0.55);
        o.add(body);
        const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.36, 8, 2), this.flagMaterial(a.kingdom));
        flag.geometry.translate(0.14, 0, 0);
        flag.position.set(0, 0.42, -0.18);
        o.add(flag);
        o.userData = { key, aid: a.id, body, x: a.x, z: a.y, face: 0 };
        this.objects.armies.set(a.id, o);
        this.scene.add(o);
      }
    }
    for (const [id, o] of this.objects.armies) if (!seen.has(id)) { this.scene.remove(o); disposeDeep(o, true); this.objects.armies.delete(id); }
  }
  _syncFleets() {
    const s = G.s, seen = new Set();
    for (const f of s.fleets) {
      if (!f.seen) continue;
      seen.add(f.id);
      const types = Object.keys(f.ships).filter((t) => f.ships[t].n > 0);
      const list = [];
      for (const t of types) for (let i = 0; i < Math.min(f.ships[t].n, 3); i++) list.push(t);
      const shown = list.slice(0, 5);
      const key = shown.join(",") + f.kingdom;
      let o = this.objects.fleets.get(f.id);
      if (o && o.userData.key !== key) { this.scene.remove(o); disposeDeep(o, true); o = null; }
      if (!o) {
        o = new THREE.Group();
        shown.forEach((t, i) => {
          const sh = this._shipMesh(t, K(f.kingdom).pirate ? f.kingdom : f.kingdom);
          sh.scale.setScalar(0.32);
          const r = Math.floor((i + 1) / 2), side = i % 2 ? 1 : -1;
          sh.position.set(-r * 0.55, 0, side * r * 0.45);
          sh.userData.bob = Math.random() * 6;
          o.add(sh);
        });
        o.userData = { key, fid: f.id, x: f.x, z: f.y, face: 0 };
        this.objects.fleets.set(f.id, o);
        this.scene.add(o);
      }
    }
    for (const [id, o] of this.objects.fleets) if (!seen.has(id)) { this.scene.remove(o); disposeDeep(o, true); this.objects.fleets.delete(id); }
  }
  _syncCamps() {
    const s = G.s, seen = new Set();
    for (const sg of s.sieges) {
      const key = "s" + sg.id + JSON.stringify(sg.engines);
      seen.add(key);
      if (this.objects.sieges.has(key)) continue;
      for (const [k2, o2] of this.objects.sieges) if (k2.startsWith("s" + sg.id)) { this.scene.remove(o2); disposeDeep(o2, true); this.objects.sieges.delete(k2); }
      const st = ST(sg.sid), spot = this.townSpots[st.id];
      const o = new THREE.Group();
      const camp = new THREE.Mesh(buildSiegeRing(spot.r * 0.64, TILE, sg.engines, sg.id, (dx, dz) => { const g = this.groundAt(spot.x + dx, spot.y + dz); return g < 0.02 ? null : Math.max(0, g - spot.h); }), this.campMat);
      camp.castShadow = true;
      o.add(camp);
      o.position.set(spot.x, spot.h, spot.y);
      o.userData = { siege: sg.id, smokeT: 0, sid: st.id };
      this.objects.sieges.set(key, o);
      this.scene.add(o);
    }
    for (const c of s.camps) {
      const key = "c" + c.id;
      seen.add(key);
      if (this.objects.sieges.has(key)) continue;
      const o = new THREE.Group();
      const camp = new THREE.Mesh(buildCamp(7, 0xe0d4b8, {}, true), this.campMat);
      camp.scale.setScalar(0.5);
      camp.castShadow = true;
      o.add(camp);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.32, 8, 2), this.flagMaterial(c.kingdom));
      flag.geometry.translate(0.125, 0, 0);
      flag.position.set(0, 0.45, 0);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 5), this.figMat);
      pole.position.set(0, 0.3, 0);
      o.add(flag, pole);
      o.position.set(c.x, meshHeight(this.T, c.x, c.y), c.y);
      this.objects.sieges.set(key, o);
      this.scene.add(o);
    }
    for (const [k2, o] of this.objects.sieges) if (!seen.has(k2)) { this.scene.remove(o); disposeDeep(o, true); this.objects.sieges.delete(k2); }
  }
  battleEffect(x, z, big = true) {
    const n = big ? 14 : 6;
    for (let i = 0; i < n; i++) this._smoke(x + (Math.random() - 0.5) * 1.2, meshHeight(this.T, x, z) + 0.1, z + (Math.random() - 0.5) * 1.2, big ? 0xb8a890 : 0x9a9a9a, 3 + Math.random() * 2, 0.9);
  }
  /* a building finished in one of our towns: a shower of gold motes and a puff of mason's dust */
  builtEffect(sid) {
    const sp = this.townSpots[sid];
    if (!this._near(sp.x, sp.y, 60)) return;
    for (let i = 0; i < 4; i++) this._smoke(sp.x + (Math.random() - 0.5) * sp.r, sp.h + 0.05, sp.y + (Math.random() - 0.5) * sp.r, 0xc8b898, 2.2, 0.25, 0.15);
    for (let i = 0; i < 10; i++) this._smoke(sp.x + (Math.random() - 0.5) * sp.r * 0.8, sp.h + 0.2 + Math.random() * 0.3, sp.y + (Math.random() - 0.5) * sp.r * 0.8, 0xffd060, 1.2 + Math.random() * 0.8, 0.06, 0.18 + Math.random() * 0.2, true);
  }
  /* a town's troubles, seen from the map: a sickly haze hangs over a plague town, and a town near
     revolt smokes with riot fires, embers rising from its streets */
  _troubles() {
    for (const st of G.s.settlements) {
      if (!st.plague && (st.unrest || 0) < 55) continue;
      const sp = this.townSpots[st.id];
      if (!sp || !this._near(sp.x, sp.y, 50) || !knownSettlement(st)) continue;
      const rx = () => (Math.random() - 0.5) * sp.r * 1.1;
      if (st.plague) this._smoke(sp.x + rx(), sp.h + 0.08, sp.y + rx(), 0x8a9a60, 5, 0.8 + Math.random() * 0.4, 0.05, false, true);
      if ((st.unrest || 0) >= 55) {
        const x = sp.x + rx() * 0.8, z = sp.y + rx() * 0.8;
        for (let k = 0; k < 2; k++) this._smoke(x + (Math.random() - 0.5) * 0.15, sp.h + 0.1, z + (Math.random() - 0.5) * 0.15, 0x2a2420, 5, 0.55, 0.28, false, true);
        if (Math.random() < (st.unrest - 45) / 60) for (let k = 0; k < 3; k++) this._smoke(x + (Math.random() - 0.5) * 0.12, sp.h + 0.06, z + (Math.random() - 0.5) * 0.12, 0xff7a2a, 0.8 + Math.random() * 0.6, 0.09, 0.35 + Math.random() * 0.2, true);
      }
    }
  }
  /* where an order was given: two rings ripple out on the ground, gold for a march, red for an attack */
  orderPing(x, z, hostile = false) {
    if (!this.T) return;
    if (!this._pingGeo) this._pingGeo = new THREE.RingGeometry(0.82, 1, 32).rotateX(-Math.PI / 2);
    const y = Math.max(meshHeight(this.T, x, z), 0) + 0.04;
    for (let k = 0; k < 2; k++) {
      const mat = new THREE.MeshBasicMaterial({ color: hostile ? 0xff5a3a : 0xffd870, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
      const ring = new THREE.Mesh(this._pingGeo, mat);
      ring.position.set(x, y, z);
      ring.userData = { t: -k * 0.18, life: 0.75 };
      ring.renderOrder = 5;
      this.scene.add(ring);
      (this._pings = this._pings || []).push(ring);
    }
  }
  _smoke(x, y, z, color, life = 3, size = 0.6, vy = 0.35, glow = false, force = false) {
    if (!glow && ((!force && Math.random() > this.Q.smoke) || this.objects.effects.length > 120 * Math.max(0.6, this.Q.smoke))) return;
    if (glow && this.objects.effects.length > 160) return;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex, color, transparent: true, opacity: 0.6, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending }));
    sp.position.set(x, y, z);
    sp.scale.setScalar(size);
    sp.userData = { life, t: 0, vy, size, op: force ? 0.85 : 0.6 };
    this.scene.add(sp);
    this.objects.effects.push(sp);
  }

  /* ---------------- per-frame ---------------- */
  frame() {
    this.clock.update(); const dt = Math.min(0.1, this.clock.getDelta());
    this.time += dt;
    this.shared.uTime.value = this.time;
    if (!this.T) return;
    const s = G.s;
    this._updateCamera(dt);
    this._updateSky(dt);
    if (this._overlayDirty) { this._overlayDirty = false; paintOverlay(this.T, this.mapMode); }
    this._frameN = (this._frameN || 0) + 1;
    if (this._townsDirty || this._frameN % 30 === 0) { this._townsDirty = false; this._syncTowns(false); }
    if (this._frameN % 10 === 0) { this._syncArmies(); this._syncFleets(); this._syncCamps(); this._syncPOIs(); }
    if (G.exploreDirty && this._frameN % 4 === 0) { G.exploreDirty = false; updateFog(this.T, G.explored); this._lodDirty = true; }
    this._updateCaravans(dt);
    if (this._festDirty || this._frameN % 30 === 7) { this._festDirty = false; this._syncFestive(); }
    if (this._frameN % 120 === 41 || (G.s.battles || []).at(-1)?.day !== this._bfN) { this._bfN = (G.s.battles || []).at(-1)?.day; this._syncBattlefields(); }
    this._updateFestive(dt);
    if (this.life) this.life.update(dt);
    this._updateProps(dt);
    this._updateCountry(dt);
    if (this._frameN % 15 === 0) this._audioScene();
    if (this._frameN % 6 === 1 || this._lodDirty) { this._lodDirty = false; this._updateLod(); }
    // armies glide towards their simulated positions
    for (const o of this.objects.armies.values()) {
      const a = G.s.armies.find((x) => x.id === o.userData.aid);
      if (!a) continue;
      const u = o.userData;
      const dx = a.x - u.x, dz = a.y - u.z;
      const d = Math.hypot(dx, dz);
      const k = Math.min(1, dt * 3);
      u.x += dx * k; u.z += dz * k;
      if (d > 0.02) u.face = Math.atan2(dx, dz);
      const moving = d > 0.03 || a.moving;
      o.position.set(u.x, meshHeight(this.T, u.x, u.z) + (moving ? Math.abs(Math.sin(this.time * 9)) * 0.02 : 0), u.z);
      o.rotation.y += angDiff(o.rotation.y, u.face - Math.PI / 2 + Math.PI) * Math.min(1, dt * 4);
    }
    for (const o of this.objects.fleets.values()) {
      const f = G.s.fleets.find((x) => x.id === o.userData.fid);
      if (!f) continue;
      const u = o.userData;
      const dx = f.x - u.x, dz = f.y - u.z, d = Math.hypot(dx, dz);
      const k = Math.min(1, dt * 2.5);
      u.x += dx * k; u.z += dz * k;
      if (d > 0.02) u.face = Math.atan2(-dz, dx);
      o.position.set(u.x, 0.02, u.z);
      o.rotation.y += angDiff(o.rotation.y, u.face) * Math.min(1, dt * 2);
      const storm = s.weather.type === "storm" ? 2.5 : 1;
      for (const sh of o.children) { sh.rotation.x = Math.sin(this.time * 1.4 + sh.userData.bob) * 0.04 * storm; sh.position.y = Math.sin(this.time * 1.1 + sh.userData.bob) * 0.02 * storm; }
    }
    for (const t of this.objects.towns.values()) {
      for (const m of t.userData.mills) m.rotation.z += dt * 0.9 * (0.5 + s.weather.wind);
      if (t.userData.ships) for (const sh of t.userData.ships) sh.rotation.x = Math.sin(this.time * 1.2 + sh.userData.bob) * 0.04;
    }
    // siege smoke and fires
    for (const o of this.objects.sieges.values()) {
      if (o.userData.siege == null) continue;
      o.userData.smokeT -= dt;
      if (o.userData.smokeT <= 0) {
        o.userData.smokeT = 0.35;
        const sp = this.townSpots[o.userData.sid];
        this._smoke(sp.x + (Math.random() - 0.5) * sp.r, sp.h + 0.3, sp.y + (Math.random() - 0.5) * sp.r, Math.random() < 0.3 ? 0xff9040 : 0x5a5550, 4, 0.5, 0.5);
      }
    }
    // chimney smoke from the towns in view: thick in winter, a few wisps the rest of the year
    const nearT = this._nearTowns || [];
    if (nearT.length && this._frameN % (seasonIdx(s.day) === 3 ? 12 : 30) === 0 && this.cam.dist < 70) {
      const sp = nearT[Math.floor(Math.random() * nearT.length)];
      const a = Math.random() * 6.28, r = Math.random() * sp.r * 0.7;
      this._smoke(sp.x + Math.cos(a) * r, sp.h + 0.25, sp.y + Math.sin(a) * r, 0xcfcac2, 4.5, 0.22, 0.18);
    }
    // camp fires flicker; outlaw camps and lodges send up a thread of smoke
    for (const o of this.objects.pois.values()) {
      const u = o.userData;
      if (!u.fire) continue;
      u.fire.scale.setScalar(0.3 + Math.sin(this.time * 13 + u.pid) * 0.04 + Math.sin(this.time * 7.3 + u.pid * 2) * 0.05);
      u.fire.material.opacity = 0.55 + 0.35 * (this.night || 0);
      u.smokeT -= dt;
      if (u.smokeT <= 0) { u.smokeT = 1.4 + Math.random(); if (this._near(o.position.x, o.position.z, 45)) this._smoke(o.position.x, o.position.y + 0.25, o.position.z, 0x8a8680, 4, 0.18, 0.25); }
    }
    this.objects.effects = this.objects.effects.filter((sp) => {
      const u = sp.userData;
      u.t += dt;
      sp.position.y += u.vy * dt;
      sp.position.x += s.weather.wind * dt * 0.3;
      sp.scale.setScalar(u.size * (1 + u.t * 0.6));
      sp.material.opacity = u.op * Math.min(1, u.t * 4) * (1 - u.t / u.life);
      if (u.t >= u.life) { this.scene.remove(sp); sp.material.dispose(); return false; }
      return true;
    });
    this._troubleT = (this._troubleT || 0) - dt;
    if (this._troubleT <= 0) { this._troubleT = 0.7; this._troubles(); }
    if (this._pings && this._pings.length) this._pings = this._pings.filter((r) => {
      const u = r.userData;
      u.t += dt;
      const f = Math.max(0, u.t / u.life);
      r.scale.setScalar(0.15 + f * 0.7 * Math.max(1, this.cam.dist / 14));
      r.material.opacity = u.t < 0 ? 0 : 0.9 * (1 - f);
      if (u.t >= u.life) { this.scene.remove(r); r.material.dispose(); return false; }
      return true;
    });
    // selection
    this._updateSelection();
    this.renderer.render(this.scene, this.camera);
    this._updateLabels();
  }
  _near(x, z, r) { return Math.hypot(x - this.cam.x, z - this.cam.z) < r; }
  _updateSky(dt) {
    const s = G.s;
    this.tod = (this.tod + dt / this.dayLength) % 1;
    const ang = (this.tod - 0.25) * Math.PI * 2;
    const sunY = Math.sin(ang), sunX = Math.cos(ang);
    const sunDir = new THREE.Vector3(sunX * 0.8, sunY, 0.45).normalize();
    const night = clamp((0.05 - sunY) / 0.25, 0, 1);
    const dusk = clamp(1 - Math.abs(sunY - 0.08) / 0.3, 0, 1);
    const wt = s.weather.type;
    const storm = wt === "storm" ? 1 : wt === "rain" ? 0.55 : wt === "snow" ? 0.4 : wt === "fog" ? 0.3 : 0;
    this.sky.u.uSun.value.copy(sunDir);
    this.sky.u.uNight.value = night;
    this.sky.u.uTime.value = this.time;
    this.sky.u.uStorm.value += (storm - this.sky.u.uStorm.value) * Math.min(1, dt);
    const st = this.sky.u.uStorm.value;
    const light = new THREE.Vector3().copy(night > 0.5 ? sunDir.clone().negate() : sunDir);
    // the moon rides high, so its shadows stay short and the streets stay readable by night
    const minY = 0.08 + night * 0.9;
    if (light.y < minY) light.y = minY;
    const t = new THREE.Vector3(this.cam.x, 0, this.cam.z);
    const span = clamp(this.cam.dist * 0.9, 12, this.Q.shadowSpan || 90);
    this.sun.position.copy(t).addScaledVector(light.normalize(), 120);
    this.sun.target.position.copy(t);
    if (this.sun.castShadow) {
      const c = this.sun.shadow.camera;
      c.left = -span; c.right = span; c.top = span; c.bottom = -span; c.near = 10; c.far = 260;
      c.updateProjectionMatrix();
    }
    // the hours have their own colours: a cool, misty first light and a long golden afternoon
    const golden = clamp(1 - Math.abs(this.tod - 0.69) / 0.11, 0, 1) * (1 - night) * (1 - storm);
    const morning = clamp(1 - Math.abs(this.tod - 0.3) / 0.07, 0, 1) * (1 - storm);
    const sunCol = new THREE.Color().setRGB(1, 0.94 - dusk * 0.25 - golden * 0.14, 0.85 - dusk * 0.45 - golden * 0.3);
    const moonCol = new THREE.Color(0.55, 0.65, 0.9);
    this.sun.color.copy(sunCol).lerp(moonCol, night);
    this.sun.intensity = (2.6 * (1 - night) + 1.05 * night) * (1 - st * 0.4) + this.weather.flash * 4;
    this.hemi.intensity = (0.62 * (1 - night) + 0.46 * night) * (1 - st * 0.15) + this.weather.flash * 1.5;
    this.hemi.color.setRGB(0.75 - night * 0.35, 0.84 - night * 0.32, 1.0 - night * 0.15).lerp(new THREE.Color(0.98, 0.8, 0.6), golden * 0.4).lerp(new THREE.Color(0.72, 0.82, 1.0), morning * 0.3);
    // by night the walls take the blue of the sky and the glow of the streets, not black
    this.hemi.groundColor.setRGB(0.35 - night * 0.1, 0.29 - night * 0.04, 0.19 + night * 0.12);
    // snow throws the light back: winter days are lower and bluer so the white doesn't glare
    const sn = this.shared.uSnow.value;
    if (sn > 0.01) {
      this.sun.intensity *= 1 - sn * 0.2;
      this.hemi.intensity *= 1 - sn * 0.12;
      this.sun.color.lerp(new THREE.Color(0.86, 0.9, 1.0), sn * 0.35 * (1 - night));
    }
    this.fill.intensity = 0.25 + night * 0.45;
    this.fill.position.copy(t).add(new THREE.Vector3(-sunDir.x, 0.6, -sunDir.z).multiplyScalar(50));
    this.fill.target = this.sun.target;
    // fog follows weather and zoom
    const fogCol = new THREE.Color(0.62, 0.72, 0.82).lerp(new THREE.Color(0.86, 0.88, 0.9), morning * 0.6).lerp(new THREE.Color(0.95, 0.72, 0.5), golden * 0.35).lerp(new THREE.Color(0.95, 0.66, 0.45), dusk * 0.5).lerp(new THREE.Color(0.10, 0.14, 0.24), night).lerp(new THREE.Color(0.5, 0.53, 0.57).multiplyScalar(1 - night * 0.7), st * 0.5);
    this.scene.fog.color.copy(fogCol);
    const fogD = (wt === "fog" ? 0.017 : wt === "storm" ? 0.009 : wt === "rain" || wt === "snow" ? 0.0065 : 0.0032 * (1 + morning * 1.4)) * (60 / Math.max(25, this.cam.dist)) ** 0.5;
    this.scene.fog.density += (fogD - this.scene.fog.density) * Math.min(1, dt * 0.8);
    // water
    const wu = this.water.u;
    wu.uTime.value = this.time; wu.uSun.value.copy(sunDir); wu.uSunCol.value.copy(sunCol).multiplyScalar(1 - st * 0.7);
    wu.uSky.value.copy(fogCol).lerp(new THREE.Color(0.45, 0.62, 0.85), (1 - night) * (1 - st) * 0.5);
    wu.uNight.value = night; wu.uWave.value = 0.4 + s.weather.wind * 0.6 + (wt === "storm" ? 1.2 : 0);
    wu.fogColor.value.copy(this.scene.fog.color); wu.fogDensity.value = this.scene.fog.density;
    // clouds and terrain
    const cover = wt === "clear" ? 0.25 : wt === "fog" ? 0.45 : wt === "rain" ? 0.7 : wt === "snow" ? 0.65 : 0.88;
    this.clouds.u.uCover.value += (cover - this.clouds.u.uCover.value) * Math.min(1, dt * 0.5);
    this.clouds.u.uTime.value = this.time; this.clouds.u.uNight.value = night; this.clouds.u.uDark.value = st; this.clouds.u.uSunCol.value.copy(sunCol);
    this.T.uniforms.uTime.value = this.time;
    this.T.uniforms.uCloud.value = this.clouds.u.uCover.value * (1 - night);
    this.T.uniforms.uPaperGlow.value = 0.03 + night * 0.1;
    this.T.uniforms.uWind.value.set(0.4 + s.weather.wind, 0.2);
    const snowT = seasonIdx(s.day) === 3 ? (wt === "snow" ? 1 : 0.75) : 0;
    this.shared.uSnow.value += (snowT - this.shared.uSnow.value) * Math.min(1, dt * 0.3);
    this.T.uniforms.uSnow.value = this.shared.uSnow.value;
    // the ground soaks up quickly in the rain and dries slowly after it
    const wetT = (wt === "rain" || wt === "storm") ? (s.weather.intensity || 0.8) : 0, wu2 = this.T.uniforms.uWet;
    wu2.value += (wetT - wu2.value) * Math.min(1, dt * (wetT > wu2.value ? 0.25 : 0.04));
    this._seasonTrees(seasonIdx(s.day));
    // the grass turns with the year: autumn gold creeps in from late summer, spring green fades into summer
    const dy = ((s.day % 360) + 360) % 360;
    const aut = dy >= 270 ? 0 : clamp((dy - 165) / 45, 0, 1), spr = dy < 90 ? 1 - dy / 110 : 0;
    // leaves turn through the autumn and fall by midwinter
    this.leafU.value.set(dy >= 270 ? 0 : clamp((dy - 190) / 50, 0, 1), dy >= 270 ? clamp((dy - 262) / 18, 0, 1) : 0, clamp(1 - Math.abs(dy - 45) / 25, 0, 1));
    const su = this.T.uniforms.uSeason.value;
    su.x += (aut - su.x) * Math.min(1, dt * 0.5); su.y += (spr - su.y) * Math.min(1, dt * 0.5);
    // windows glow at night
    const glow = clamp(night * 1.4 + dusk * 0.4, 0, 1);
    this.winMat.color.setRGB(0.23 + glow * 0.9, 0.16 + glow * 0.62, 0.1 + glow * 0.25);
    if (this.poolMat) { this.poolMat.opacity = Math.max(0, night * 1.2 - 0.2) * 0.42; this.poolMat.visible = this.poolMat.opacity > 0.01; }
    this.renderer.toneMappingExposure = 1.05 + night * 0.25 + golden * 0.04;
    this.weather.update(dt, wt, new THREE.Vector3(this.cam.x, 0, this.cam.z), (s.weather.intensity || 0.8) * (this.cam.dist < 80 ? 1 : 0.3), s.weather.wind || 0);
    this.comet.update(!!(s.comet && s.comet.until > s.day), night, this.time, this.camera);
    this.rainbow.update(dt, wt, (1 - night) * (1 - dusk * 0.5), this.camera, t, this.cam.dist, sunDir);
    this.night = night;
    this.shared.uNight.value = night;
  }

  /* ---------------- camera ---------------- */
  _updateCamera(dt) {
    const c = this.cam;
    const k = 1 - Math.exp(-dt * 7);
    c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.dist += (c.tdist - c.dist) * k; c.yaw += (c.tyaw - c.yaw) * k;
    // a long journey across the map rises into an arc, so the land is seen passing below
    // instead of a low skim; the rise eases in and out as the camera sets off and arrives
    const rem = Math.hypot(c.tx - c.x, c.tz - c.z);
    const arcT = rem > 10 ? Math.min(70, (rem - 10) * 0.45) : 0;
    c.arc = (c.arc || 0) + (arcT - (c.arc || 0)) * (1 - Math.exp(-dt * 3));
    const dist = Math.min(230, c.dist + c.arc);
    if (this._keys) {
      const sp = c.dist * 0.9 * dt;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      if (this._keys.has("w") || this._keys.has("arrowup")) { c.tx -= fx * sp; c.tz -= fz * sp; }
      if (this._keys.has("s") || this._keys.has("arrowdown")) { c.tx += fx * sp; c.tz += fz * sp; }
      if (this._keys.has("a") || this._keys.has("arrowleft")) { c.tx -= fz * sp; c.tz += fx * sp; }
      if (this._keys.has("d") || this._keys.has("arrowright")) { c.tx += fz * sp; c.tz -= fx * sp; }
      if (this._keys.has("q")) c.tyaw += dt * 1.2;
      if (this._keys.has("e")) c.tyaw -= dt * 1.2;
    }
    c.tx = clamp(c.tx, -10, W + 10); c.tz = clamp(c.tz, -10, H + 10);
    const pitch = 0.62 + clamp((dist - 6) / 140, 0, 1) * 0.68;
    const ground = Math.max(0, meshHeight(this.T, c.x, c.z));
    const tgt = new THREE.Vector3(c.x, ground, c.z);
    this.camera.position.set(c.x + Math.sin(c.yaw) * Math.cos(pitch) * dist, ground + Math.sin(pitch) * dist, c.z + Math.cos(c.yaw) * Math.cos(pitch) * dist);
    const under = meshHeight(this.T, this.camera.position.x, this.camera.position.z);
    if (this.camera.position.y < under + 1) this.camera.position.y = under + 1;
    this.camera.lookAt(tgt);
  }
  /* true when the camera has come to rest (used to idle the frame rate) */
  settled() { const c = this.cam; return Math.abs(c.tx - c.x) + Math.abs(c.tz - c.z) + Math.abs(c.tdist - c.dist) + Math.abs(c.tyaw - c.yaw) + (c.arc || 0) < 0.01 && !(this._keys && this._keys.size); }
  lookAt(x, z, dist = null) { this.cam.tx = x; this.cam.tz = z; if (dist != null) this.cam.tdist = dist; }
  jumpTo(x, z, dist = null) { this.lookAt(x, z, dist); this.cam.x = x; this.cam.z = z; if (dist != null) this.cam.dist = dist; this.cam.arc = 0; }

  /* ---------------- input & picking ---------------- */
  _bindInput() {
    const el = this.renderer.domElement;
    this._keys = new Set();
    let drag = null, moved = 0;
    const pointers = new Map();
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      drag = { x: e.clientX, y: e.clientY, b: e.button, yaw: this.cam.tyaw, tx: this.cam.tx, tz: this.cam.tz };
      moved = 0;
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; drag.pinch = Math.hypot(a.x - b.x, a.y - b.y); drag.dist = this.cam.tdist; }
    });
    el.addEventListener("pointermove", (e) => {
      if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!drag) { this._hover(e); return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      moved = Math.max(moved, Math.hypot(dx, dy));
      if (pointers.size === 2 && drag.pinch) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); this.cam.tdist = clamp(drag.dist * drag.pinch / d, 4, 230); return; }
      if (drag.b === 2 || e.shiftKey) { this.cam.tyaw = drag.yaw - dx * 0.006; return; }
      if (moved < 4) return;
      const sc = this.cam.dist / this.renderer.domElement.clientHeight * 1.5;
      const fx = Math.sin(this.cam.yaw), fz = Math.cos(this.cam.yaw);
      this.cam.tx = drag.tx - (dx * fz + dy * fx) * sc;
      this.cam.tz = drag.tz - (-dx * fx + dy * fz) * sc;
    });
    el.addEventListener("pointerup", (e) => {
      pointers.delete(e.pointerId);
      if (drag && moved < 5) {
        const hit = this.pick(e.clientX, e.clientY);
        if (drag.b === 0 && this.handlers.click) this.handlers.click(hit, e);
        if (drag.b === 2 && this.handlers.order) this.handlers.order(hit, e);
      }
      if (!pointers.size) drag = null;
    });
    el.addEventListener("wheel", (e) => {
      e.preventDefault();
      const c = this.cam, d0 = c.tdist;
      c.tdist = clamp(c.tdist * Math.pow(1.0015, e.deltaY), 4, 230);
      // zoom towards the point under the cursor, so a town can be zoomed into directly
      if (c.tdist < d0 && this.T) {
        const now = performance.now();
        if (!this._wheelHit || now - this._wheelHit.t > 120) { const p = this.pick(e.clientX, e.clientY); this._wheelHit = p ? { t: now, x: p.x, z: p.z } : { t: now }; }
        const h = this._wheelHit;
        if (h.x != null) { const f = 1 - c.tdist / d0; c.tx += (h.x - c.tx) * f; c.tz += (h.z - c.tz) * f; }
      }
    }, { passive: false });
    // double-click: swoop down onto a town (or any spot) to see its streets
    el.addEventListener("dblclick", (e) => {
      const p = this.T && this.pick(e.clientX, e.clientY);
      if (!p) return;
      const st = p.obj && p.obj.type === "settlement" ? G.s.settlements[p.obj.id] : null;
      if (st) this.lookAt(st.x + 0.5, st.y + 0.5, st.type === "city" ? 7 : 5.5);
      else this.lookAt(p.x, p.z, Math.max(6, this.cam.tdist * 0.45));
    });
    window.addEventListener("keydown", (e) => { if (e.target.closest("input,textarea,select")) return; this._keys.add(e.key.toLowerCase()); });
    window.addEventListener("keyup", (e) => this._keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => this._keys.clear());
  }
  _hover(e) {
    if (!this.handlers.hover || !this.T) return;
    const now = performance.now();
    if (now - (this._lastHover || 0) < 60) return;
    this._lastHover = now;
    this.handlers.hover(this.pick(e.clientX, e.clientY), e);
  }
  pick(cx, cy) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects([this.T.mesh, this.water.mesh], false);
    if (!hits.length) return null;
    // water is above the sea floor: prefer the nearest hit
    const p = hits[0].point;
    const x = p.x, z = p.z;
    const out = { x, z, cx: Math.floor(x), cy: Math.floor(z), water: hits[0].object === this.water.mesh || (G.world.h[idx(clamp(Math.floor(x), 0, W - 1), clamp(Math.floor(z), 0, H - 1))] <= 0) };
    // nearest object
    let best = null, bd = 1e9;
    const consider = (type, id, ox, oz, r) => { const d = Math.hypot(ox - x, oz - z); if (d < r && d < bd) { bd = d; best = { type, id }; } };
    for (const a of G.s.armies) if (a.fleet == null && (a.seen || a.kingdom === G.s.player.kid)) consider("army", a.id, a.x, a.y, 1.1);
    for (const f of G.s.fleets) if (f.seen) consider("fleet", f.id, f.x, f.y, 1.4);
    for (const c of G.s.caravans || []) if (c.seen) consider("caravan", c.id, c.x, c.y, 0.7);
    for (const p of G.s.pois || []) if (p.found && !p.hidden) consider("poi", p.id, p.x, p.y, 0.95);
    if (!best) for (const st of G.s.settlements) if (knownSettlement(st)) consider("settlement", st.id, st.x + 0.5, st.y + 0.5, this.townSpots[st.id].r + 0.6);
    out.obj = best;
    return out;
  }
  _updateSelection() {
    const sel = this.selection;
    let p = null, r = 0.6, path = null;
    if (sel) {
      if (sel.type === "army") { const a = G.s.armies.find((x) => x.id === sel.id); const o = this.objects.armies.get(sel.id); if (a) { p = o ? o.position : new THREE.Vector3(a.x, meshHeight(this.T, a.x, a.y), a.y); if (a.path && a.pathI < a.path.length - 1) path = a.path.slice(a.pathI); if (a.fleet != null) { const f = G.s.fleets.find((x) => x.id === a.fleet); if (f) p = new THREE.Vector3(f.x, 0.05, f.y); } } }
      else if (sel.type === "fleet") { const f = G.s.fleets.find((x) => x.id === sel.id); const o = this.objects.fleets.get(sel.id); if (f) { p = o ? o.position : new THREE.Vector3(f.x, 0.02, f.y); r = 0.9; if (f.path && f.pathI < f.path.length - 1) path = f.path.slice(f.pathI); } }
      else if (sel.type === "settlement") { const sp = this.townSpots[sel.id]; p = new THREE.Vector3(sp.x, sp.h, sp.y); r = sp.r + 0.3; }
      else if (sel.type === "poi") { const o = this.objects.pois?.get(sel.id); if (o) { p = o.position; r = 0.95; } }
      else if (sel.type === "caravan") { const u = this.cvPos?.get(sel.id); if (u) { p = new THREE.Vector3(u.x, Math.max(0, meshHeight(this.T, u.x, u.z)), u.z); r = 0.45; } }
    }
    this.ring.visible = !!p;
    if (p) { this.ring.position.set(p.x, Math.max(p.y, 0.05) + 0.06, p.z); this.ring.scale.setScalar(r / 0.6 * (1 + Math.sin(this.time * 3) * 0.04)); }
    if (path && path.length > 1) {
      const key = path.length + ":" + path[0];
      if (this._pathKey !== key) {
        this._pathKey = key;
        const pts = path.map((c) => { const x = (c % W) + 0.5, z = Math.floor(c / W) + 0.5; return new THREE.Vector3(x, Math.max(meshHeight(this.T, x, z), 0) + 0.12, z); });
        this.pathLine.geometry.dispose();
        this.pathLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
        this.pathLine.computeLineDistances();
      }
      this.pathLine.visible = true;
    } else this.pathLine.visible = false;
  }

  /* ---------------- labels ---------------- */
  _updateLabels() {
    if (!this.handlers.labels || !this.labelsOn) { this.labelLayer.style.display = "none"; return; }
    this.labelLayer.style.display = "";
    // the label list (HTML strings) is rebuilt a few times a second; positions follow every frame
    if (!this._labelItems || this._frameN % 8 === 0) this._labelItems = this.handlers.labels();
    const w = this.renderer.domElement.clientWidth, h = this.renderer.domElement.clientHeight;
    const v = this._lv || (this._lv = new THREE.Vector3());
    const cp = this.camera.position;
    const vis = [];
    for (const it of this._labelItems) {
      const dist = Math.hypot(it.x - cp.x, it.y - cp.y, it.z - cp.z);
      if (dist > it.maxDist) continue;
      v.set(it.x, it.y, it.z).project(this.camera);
      if (!(v.z < 1 && v.x > -1.1 && v.x < 1.1 && v.y > -1.1 && v.y < 1.1)) continue;
      vis.push([it, dist, v.x, v.y]);
    }
    if (vis.length > this.Q.labelsMax) { vis.sort((a, b) => a[1] - b[1]); vis.length = this.Q.labelsMax; }
    const used = this._labelUsed || (this._labelUsed = new Set());
    used.clear();
    for (const [it, dist, px, py] of vis) {
      let el = this._labelEls?.get(it.key);
      if (!el) { el = document.createElement("div"); el.dataset.key = it.key; this.labelLayer.appendChild(el); (this._labelEls = this._labelEls || new Map()).set(it.key, el); el.addEventListener("click", (e) => { e.stopPropagation(); if (this.handlers.labelClick) this.handlers.labelClick(el._obj); }); }
      el._obj = it.obj;
      if (el._html !== it.html) { el.innerHTML = it.html; el._html = it.html; }
      const cls = "lbl " + it.cls;
      if (el._cls !== cls) { el.className = cls; el._cls = cls; }
      const sc = clamp(32 / dist, 0.55, 1.15);
      const tf = `translate(${Math.round(((px + 1) / 2) * w)}px, ${Math.round(((1 - py) / 2) * h)}px) translate(-50%, -100%) scale(${sc.toFixed(2)})`;
      if (el._tf !== tf) { el.style.transform = tf; el._tf = tf; }
      const z = String(1000 - Math.round(dist));
      if (el._z !== z) { el.style.zIndex = z; el._z = z; }
      if (el._hid) { el.style.display = ""; el._hid = false; }
      used.add(it.key);
    }
    if (this._labelEls) for (const [k, el] of this._labelEls) if (!used.has(k) && !el._hid) { el.style.display = "none"; el._hid = true; }
  }

  setMapMode(m) { this.mapMode = m; this.T.uniforms.uOverlayAmt.value = m === "terrain" ? 0.85 : 0.55; paintOverlay(this.T, m); }
  resize() {
    const w = this.container.clientWidth || 800, h = this.container.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = w + "px"; this.renderer.domElement.style.height = h + "px";
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  groundAt(x, z) { return meshHeight(this.T, x, z); }
  dispose() { this._ro.disconnect(); this._unsub(); this.clearWorld(); this.renderer.dispose(); this.renderer.domElement.remove(); this.labelLayer.remove(); }
}

function heightAtCell(world, x, y) {
  const i = idx(clamp(Math.floor(x), 0, W - 1), clamp(Math.floor(y), 0, H - 1));
  const v = world.h[i];
  return v > 0 ? Math.pow(v, 1.35) * 8.5 + 0.06 : 0.15;
}
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
function makeSmokeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, "rgba(255,255,255,0.9)"); g.addColorStop(0.5, "rgba(255,255,255,0.35)"); g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}
export function disposeDeep(o, keepShared = false) {
  o.traverse((c) => {
    if (c.geometry) c.geometry.dispose();
    if (!keepShared && c.material) { const ms = Array.isArray(c.material) ? c.material : [c.material]; for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); } }
  });
}
