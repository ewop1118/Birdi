/* PRIMAL · sim/sim.js
   The living island. Clock, weather, seasons, ground and obstacles, damage, food on the ground, and the step that
   drives every animal and person: near the player in full detail, far away in coarse strides, but always the same
   individuals. No rendering in here; it runs in Node for the tests. */
import { RNG, Bus, clamp, lerp, damp, dist2, wrap, TAU, hash2 } from "../core/util.js";
import { World, B, DRY, HALF } from "../world/worldgen.js";
import { Scatter, ND } from "../world/scatter.js";
import { SPECIES } from "../data/species.js";
import { BUILD, ITEMS } from "../data/items.js";
import { Beasts } from "./beasts.js";
import { Folk } from "./folk.js";
import { Society } from "./society.js";
import { Tracks } from "./tracks.js";
import { Player } from "./player.js";
import { Events } from "./events.js";

export const SEASONS = ["First Leaves", "High Sun", "Long Rain", "Cold Mist"], SEASON_DAYS = 6;
const SEASON = [{ temp: 25, rain: 0.3, grow: 1.3 }, { temp: 31, rain: 0.12, grow: 0.75 }, { temp: 24, rain: 0.55, grow: 1.15 }, { temp: 14, rain: 0.28, grow: 0.45 }];
const SKY = { clear: { cloud: 0.18, rain: 0, fog: 0, wind: 0.28, storm: 0 }, cloudy: { cloud: 0.62, rain: 0, fog: 0.05, wind: 0.45, storm: 0 }, fog: { cloud: 0.5, rain: 0, fog: 1, wind: 0.1, storm: 0 }, rain: { cloud: 0.88, rain: 0.6, fog: 0.2, wind: 0.55, storm: 0 }, storm: { cloud: 1, rain: 1, fog: 0.15, wind: 1, storm: 1 } };
const GC = 48, GN = 64;
export const VERSION = 1;

export class Sim {
  constructor(o = {}) {
    this.bus = new Bus(); this.o = o; const s = o.save; this.seed = s?.seed ?? o.seed ?? 7; this.world = o.world || new World(this.seed, o.onStep); this.world.flood = 0; this.scatter = o.scatter || new Scatter(this.world); this.rng = new RNG(s?.rng ?? (o.rs ?? 0) * 31 + this.seed * 977 + 13);
    this.day = s?.day ?? 0.31; this.dayLen = 720; this.mode = s?.mode ?? o.mode ?? "human"; this.difficulty = s?.difficulty ?? o.difficulty ?? 1; this.pace = s?.pace ?? o.pace ?? 1; this.nid = s?.nid ?? 1; this.time = 0;
    this.sky = { k: "clear", until: this.day + 0.35, ...SKY.clear, wet: 0 }; this.wind = { a: 0.8, s: 0.3 }; this.structs = []; this.items = []; this.nests = []; this.proj = []; this.fires = []; this.fish = []; this.noises = []; this.grid = new Map(); this.regrowT = 0; this.log = [];
    this.food = new Float32Array(GN * GN); this.foodMax = new Float32Array(GN * GN); this.initForage();
    this.beasts = new Beasts(this); this.folk = new Folk(this); this.society = new Society(this); this.tracks = new Tracks(this); this.events = new Events(this); this.player = new Player(this);
    if (s) this.load(s); else { this.beasts.populate(); this.folk.populate(); this.player.create(o.char || {}); } this.regrid();
  }
  emit(t, d) { this.bus.emit(t, d); }
  note(text, kind = "info", at) { const n = { text, kind, day: this.day, x: at?.x, z: at?.z }; this.log.push(n); if (this.log.length > 80) this.log.shift(); this.emit("note", n); }
  get hour() { return (this.day % 1) * 24; } get season() { return Math.floor(this.day / SEASON_DAYS) % 4; } get year() { return Math.floor(this.day / (SEASON_DAYS * 4)) + 1; }
  get night() { const h = this.hour; return h < 5.2 || h > 19.6 ? 1 : h < 6.4 ? (6.4 - h) / 1.2 : h > 18.4 ? (h - 18.4) / 1.2 : 0; }
  get dino() { return this.mode === "dino"; }
  get pe() { return this.player.e; }

  /* ---------- food in the undergrowth ---------- */
  fi(x, z) { return clamp(((z + HALF) / GC) | 0, 0, GN - 1) * GN + clamp(((x + HALF) / GC) | 0, 0, GN - 1); }
  initForage() { const cap = { [B.FOREST]: 0.75, [B.DEEP]: 0.8, [B.GRASS]: 1, [B.SWAMP]: 0.7, [B.BANK]: 0.95, [B.CLEARING]: 1, [B.VALLEY]: 1, [B.HIGHLAND]: 0.4, [B.PEAK]: 0.05, [B.BEACH]: 0.12 }; for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { let s = 0; for (let k = 0; k < 9; k++) { const x = (i + 0.17 + (k % 3) * 0.33) * GC - HALF, z = (j + 0.17 + ((k / 3) | 0) * 0.33) * GC - HALF; s += this.world.depth(x, z) > 0.4 ? 0 : cap[this.world.biomeAt(x, z)] || 0; } this.foodMax[j * GN + i] = this.food[j * GN + i] = s / 9; } }
  /** Take plant food at a point; returns how much was found (kg). */
  graze(x, z, kg) { const i = this.fi(x, z), have = this.food[i] * 2600, g = Math.min(kg, have * 0.5); this.food[i] -= g / 2600; return g; }

  /* ---------- space ---------- */
  key(x, z) { return (((z + HALF) / GC) | 0) * 100 + (((x + HALF) / GC) | 0); }
  regrid() { const g = this.grid; g.clear(); const add = (e) => { const k = this.key(e.x, e.z), l = g.get(k); if (l) l.push(e); else g.set(k, [e]); }; for (const d of this.beasts.list) add(d); for (const p of this.folk.list) add(p); }
  /** Living and dead bodies within r. f(entity, distance squared). */
  near(x, z, r, f) { const a = ((x - r + HALF) / GC) | 0, b = ((x + r + HALF) / GC) | 0, c = ((z - r + HALF) / GC) | 0, d = ((z + r + HALF) / GC) | 0, R = r * r; for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) { const l = this.grid.get(j * 100 + i); if (l) for (const e of l) { const q = (e.x - x) ** 2 + (e.z - z) ** 2; if (q < R && !e.gone) f(e, q); } } }
  structsNear(x, z, r, f) { const R = r * r; for (const s of this.structs) { const q = (s.x - x) ** 2 + (s.z - z) ** 2; if (q < R) f(s, q); } }
  nearStruct(x, z, r, ok) { let b = null, bd = r * r; for (const s of this.structs) { const q = (s.x - x) ** 2 + (s.z - z) ** 2; if (q < bd && ok(s)) { bd = q; b = s; } } return b; }
  /** Walkable height: terrain, or a deck laid over it. */
  ground(x, z) { let y = this.world.height(x, z); for (const s of this.structs) if (s.deck && s.done >= 1) { const dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz > 20) continue; const c = Math.cos(s.yaw), n = Math.sin(s.yaw), u = dx * c - dz * n, v = dx * n + dz * c; if (Math.abs(u) < (s.k === "bridge" ? 1.25 : 1.9) && Math.abs(v) < (s.k === "bridge" ? 3.15 : 2.3)) y = Math.max(y, s.y + 0.12); } return y; }
  depthAt(x, z) { const l = this.world.waterLevel(x, z); return l === DRY ? 0 : Math.max(0, l - this.ground(x, z)); }
  /** Push p out of everything solid. small bodies meet every trunk, giants only the great ones. */
  collide(p, rad, e, minR = 0.1) {
    this.scatter.collide(p, rad, minR); const w = this.world;
    for (const s of this.structs) { const D = BUILD[s.k]; if (s.done < 0.15 || e?.inside === s.id || (D.deck)) continue; const dx = p.x - s.x, dz = p.z - s.z, q = dx * dx + dz * dz; if (q > 36) continue;
      if (D.wall) { if (D.gate && e && e.tribe !== undefined && this.friendly(e.tribe, s.tribe)) continue; const c = Math.cos(s.yaw), n = Math.sin(s.yaw), h = D.wall / 2 + 0.12, t = clamp(dx * c - dz * n, -h, h), ax = dx - t * c, az = dz + t * n, d = Math.hypot(ax, az), R = rad + 0.24; if (d < R) { const k = d > 1e-4 ? (R - d) / d : 1; p.x += ax * k || 0.01; p.z += az * k; if (e) e.block = s; } }
      else if (D.solid) { const R = D.solid + rad * 0.9; if (q < R * R) { const d = Math.sqrt(q) || 0.01; p.x = s.x + (dx / d) * R; p.z = s.z + (dz / d) * R; if (e) e.block = s; } } }
    for (let i = 0; i < 3; i++) { const v = w.caveAt(p.x, p.z, rad * 0.6); if (v <= 0) break; const e1 = 0.6, gx = w.caveAt(p.x + e1, p.z, rad * 0.6 + 20) - w.caveAt(p.x - e1, p.z, rad * 0.6 + 20), gz = w.caveAt(p.x, p.z + e1, rad * 0.6 + 20) - w.caveAt(p.x, p.z - e1, rad * 0.6 + 20), l = Math.hypot(gx, gz) || 1, k = Math.min(v, 1.2); p.x -= (gx / l) * k; p.z -= (gz / l) * k; }
    p.x = clamp(p.x, -HALF + 40, HALF - 40); p.z = clamp(p.z, -HALF + 40, HALF - 40);
  }
  friendly(a, b) { return a === b || (this.folk.rel(a, b) > 40); }

  /* ---------- the senses ---------- */
  noise(x, z, r, src, kind = "step") { this.noises.push({ x, z, r, src, kind, t: 0.7 }); }
  /** How far away `o` can be noticed by eyes at (x,z,yaw). */
  sightOf(o, base, obs) { let k = 1; if (o.sneak) k *= 0.42; const c = this.scatter.cover(o.x, o.z), big = o.S ? Math.min(2, o.S.hip * o.size * 0.55) : 0.9; k *= 1 - c * (o.sneak ? 0.6 : 0.3); k *= 0.62 + 0.38 * clamp(big); k *= 1 - this.night * 0.4 - this.sky.fog * 0.35 - this.sky.rain * 0.2; if (o.v < 0.3) k *= 0.75; if (obs) { const a = Math.abs(wrap(Math.atan2(o.x - obs.x, o.z - obs.z) - obs.yaw)); if (a > 2) k *= 0.4; } if (o.mudded) k *= 0.8; return base * k; }
  downwind(obs, o) { return Math.cos(wrap(Math.atan2(obs.x - o.x, obs.z - o.z) - this.wind.a)); }

  /* ---------- harm ---------- */
  hurt(t, dmg, src, o = {}) {
    if (t.dead || t.gone) return 0; if (t.iframe > 0) { this.emit("dodged", { t, src }); return 0; } let d = dmg * (0.88 + this.rng.next() * 0.24);
    if (t.S) { let ar = t.S.armor; if (t.hold === "hunker") ar = 1 - (1 - ar) * 0.25; else if (t.hold === "guard") ar = 1 - (1 - ar) * 0.55; d *= 1 - ar; } else { d = this.folk.defend(t, d, src, o); if (d <= 0) return 0; }
    if (t.player) d *= [0.6, 1, 1.45][this.difficulty]; t.hp -= d; t.hurtT = 0.5; t.lastHit = this.time; t.attacker = src || null; this.emit("hit", { t, src, d, kind: o.kind || "blow", x: t.x, z: t.z, y: t.y });
    if (t.S) this.beasts.onHurt(t, d, src, o); else this.folk.onHurt(t, d, src, o); if (t.hp <= 0) this.kill(t, src, o.kind); return d;
  }
  kill(t, src, why) { if (t.dead) return; t.dead = true; t.hp = 0; t.deadAt = this.day; t.v = 0; t.act = null; if (t.S) { t.meat = Math.max(1, t.S.food * Math.pow(t.size, 2) * 0.9); t.meat0 = t.meat; t.hides = Math.max(1, Math.round((1.2 + Math.pow(t.S.food, 0.55) * 0.3) * t.size)); this.beasts.onDeath(t, src); } else this.folk.onDeath(t, src, why); this.emit("death", { t, src, why }); }

  /* ---------- things lying about ---------- */
  drop(k, n, x, z, o = {}) { if (n <= 0) return; const same = this.items.find((i) => i.k === k && !i.stuck && dist2(i.x, i.z, x, z) < 1.2 && !o.stuck); if (same) { same.n += n; return same; } const a = this.rng.next() * TAU, r = o.stuck ? 0 : 0.5 + this.rng.next() * 0.5, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, it = { id: this.nid++, k, n, x: X, z: Z, y: o.y ?? this.ground(X, Z), until: this.day + 2, ...o }; this.items.push(it); return it; }
  build(k, x, z, yaw, tribe, done = 1, o = {}) { const D = BUILD[k], s = { id: this.nid++, k, x, z, yaw, y: 0, tribe, done, hp: D.hp * Math.max(0.2, done), fuel: 0, deck: !!D.deck, ...o }; s.y = o.y ?? this.seat(k, x, z, yaw); if (done >= 1 && D.fire && o.fuel === undefined) s.fuel = 1; this.structs.push(s); if (!D.deck) this.clear(x, z, D.r + 0.8); this.emit("struct", s); return s; }
  seat(k, x, z, yaw) { const D = BUILD[k]; if (D.deck) { const wl = this.world.waterLevel(x, z), c = Math.cos(yaw), n = Math.sin(yaw), L = k === "bridge" ? 3 : 2.2, a = this.world.height(x + n * L, z + c * L), b = this.world.height(x - n * L, z - c * L); let y = Math.max(wl > DRY ? wl + 0.45 : -99, k === "bridge" ? Math.max(a, b) + 0.05 : 0, this.world.height(x, z) + 0.1); for (const s of this.structs) if (s.deck && dist2(s.x, s.z, x, z) < 60) { y = Math.max(y, s.y); break; } return y; } return this.world.height(x, z); }
  clear(x, z, r) { this.scatter.cleared.push({ x, z, r }); this.scatter.touchAround(x, z, r + 1); this.emit("cleared"); }
  unbuild(s, why) { const i = this.structs.indexOf(s); if (i < 0) return; this.structs.splice(i, 1); const c = this.scatter.cleared.findIndex((q) => q.x === s.x && q.z === s.z); if (c >= 0) this.scatter.cleared.splice(c, 1); this.scatter.touchAround(s.x, s.z, 6); for (const p of this.folk.list) { if (p.home === s.id) p.home = 0; if (p.inside === s.id) p.inside = 0; } this.emit("unstruct", { s, why }); }
  harmStruct(s, d, src) { if (s.hp <= 0) return; s.hp -= d; s.shakeT = 0.4; this.emit("structhit", { s, src }); if (s.hp <= 0) { const D = BUILD[s.k]; for (const k in D.need) this.drop(k, Math.floor(D.need[k] * 0.4 * s.done), s.x, s.z); if (s.tribe === 1) this.note(`${D.name} was destroyed`, "bad", s); this.folk.remember(s.tribe, "raid", s); this.unbuild(s, "broken"); } }

  /* ---------- weather ---------- */
  get temp() { const S = SEASON[this.season], h = this.hour; return S.temp + Math.sin(((h - 9) / 24) * TAU) * 6 - this.sky.rain * 4 - this.sky.cloud * 1.5; }
  tempAt(x, z) { return this.temp - Math.max(0, this.world.height(x, z) - 20) * 0.062 - (this.world.canopyAt(x, z) > 0.5 ? 1.5 * (1 - this.night) : 0) - (this.world.caveAt(x, z, 0) ? 0 : 0); }
  setSky(k, days) { this.sky.k = k; this.sky.until = this.day + days; this.emit("weather", k); }
  weather(dt) {
    const s = this.sky; if (this.day > s.until) { const S = SEASON[this.season], r = this.rng, u = r.next(); let k; if (u < S.rain) k = r.chance(s.k === "rain" ? 0.4 : 0.22) ? "storm" : "rain"; else if (u < S.rain + 0.25) k = "cloudy"; else if (u < S.rain + 0.25 + (this.season === 3 ? 0.25 : 0.08) && (this.hour < 9 || this.hour > 20)) k = "fog"; else k = "clear"; this.setSky(k, r.range(0.12, k === "storm" ? 0.26 : 0.5)); }
    const T = SKY[s.k]; for (const n of ["cloud", "rain", "fog", "wind", "storm"]) s[n] = damp(s[n], T[n], 0.055, dt); s.wet = clamp(s.wet + (s.rain > 0.15 ? s.rain * 0.05 : -0.0045 * (1 + (1 - s.cloud) * (1 - this.night) * 1.6)) * dt);
    this.wind.a += (hash2(Math.floor(this.day * 40), 3) - 0.5) * 0.02 * dt; this.wind.s = s.wind; this.world.flood = clamp((this.world.flood || 0) + (s.storm > 0.6 ? 0.0085 * (this.season === 2 ? 1.4 : 1) : -0.006) * dt, 0, 1.7);
  }

  /* ---------- the step ---------- */
  step(dt) {
    dt = Math.min(dt, 2.5); this.time += dt; const d0 = this.day; this.day += (dt / this.dayLen); this.weather(dt); this.rt = (this.rt || 0) - dt; if (this.rt <= 0) { this.rt = 0.25; this.regrid(); } for (const n of this.noises) n.t -= dt; if (this.noises.length) this.noises = this.noises.filter((n) => n.t > 0);
    this.player.step(dt); const px = this.pe?.x ?? 0, pz = this.pe?.z ?? 0; this.beasts.step(dt, px, pz); this.folk.step(dt, px, pz); this.projectiles(dt); this.places(dt); this.schools(dt, px, pz); this.wildfire(dt); this.events.step(dt); this.society.step(dt); this.tracks.step(dt);
    if (Math.floor(d0 * 6) !== Math.floor(this.day * 6)) this.slow(1 / 6); if (Math.floor(d0) !== Math.floor(this.day)) { this.emit("day", Math.floor(this.day)); this.beasts.daily(); this.folk.daily(); this.society.daily(); this.events.daily(); if (Math.floor(d0 / SEASON_DAYS) !== Math.floor(this.day / SEASON_DAYS)) { this.note(`The season turns: ${SEASONS[this.season]}`, "season"); this.emit("season", this.season); } }
  }
  slow(days) { this.folk.slow(days); const g = SEASON[this.season].grow * (0.55 + this.sky.wet * 0.7) * days * 0.5; for (let i = 0; i < this.food.length; i++) this.food[i] = Math.min(this.foodMax[i], this.food[i] + g * (0.12 + this.food[i]) * (1 - this.food[i] / (this.foodMax[i] + 0.01)) + g * 0.03 * this.foodMax[i]); this.scatter.regrow(this.day); this.items = this.items.filter((i) => i.until > this.day); }
  isLit(s) { return s.fuel > 0 && s.done >= 1; }
  /** Fires burn down, racks dry, gardens grow, basins fill. */
  places(dt) {
    this.pt = (this.pt || 0) + dt; if (this.pt < 0.5) return; const t = this.pt; this.pt = 0; const days = t / this.dayLen;
    for (const s of this.structs.slice()) { const D = BUILD[s.k]; if (s.done < 1) continue; if (s.ruin && this.day - s.ruin > 14 && this.rng.chance(0.0004 * t)) { this.unbuild(s, "left"); continue; }
      if (D.fire && s.fuel > 0) { s.fuel = Math.max(0, s.fuel - days * 2.1 * (D.burn || 1) * (1 + this.sky.rain * (this.covered(s) ? 0.2 : 1.6))); if (s.fuel === 0) this.emit("fireout", s); } if (D.light) s.fuel = this.night > 0.2 ? 1 : 0;
      if (D.dry && s.rack) for (const r of s.rack) if (r.p < 1) r.p = Math.min(1, r.p + days / (0.55 * (1 + this.sky.rain * 2))); if (D.grow) { s.crop = Math.min(1, (s.crop || 0) + (days / 2.4) * SEASON[this.season].grow * (0.6 + this.sky.wet * 0.6) * (s.tended > this.day ? 1.6 : 1)); }
      if (D.basin) s.water = clamp((s.water || 0) + (this.sky.rain * 0.012 - 0.0004) * t); if (this.sky.storm > 0.7 && !D.deck && this.rng.chance(0.0035 * t)) this.harmStruct(s, 24, null); if (this.world.flood > 0.6 && this.depthAt(s.x, s.z) > 0.35 && !D.deck) { if (s.fuel) s.fuel = 0; this.harmStruct(s, 2.4 * t, null); s.flooded = this.day; } }
  }
  covered(s) { return !!this.world.caves.find((c) => this.world.lineAt(c.line, s.x, s.z).d < c.w); }
  /** Warmth from fires at a point, 0..1. */
  fireAt(x, z) { let h = 0; for (const s of this.structs) if (this.isLit(s) && BUILD[s.k].fire) { const d = Math.hypot(s.x - x, s.z - z); if (d < 9) h = Math.max(h, 1 - d / 9); } return h; }
  shelterAt(e) { if (e.inside) return this.structs.find((s) => s.id === e.inside) || null; for (const c of this.world.caves) if (this.world.lineAt(c.line, e.x, e.z).d < c.w * 0.9 && this.world.lineAt(c.line, e.x, e.z).s > 1) return { k: "cave", warm: 6 }; return this.nearStruct(e.x, e.z, 1.8, (s) => s.k === "leanto" && s.done >= 1); }

  /* ---------- thrown and shot ---------- */
  shoot(src, k, dirYaw, pitch, speed, dmg) { const y = this.ground(src.x, src.z) + 1.5; this.proj.push({ id: this.nid++, k, src, x: src.x + Math.sin(dirYaw) * 0.6, y, z: src.z + Math.cos(dirYaw) * 0.6, vx: Math.sin(dirYaw) * Math.cos(pitch) * speed, vy: Math.sin(pitch) * speed, vz: Math.cos(dirYaw) * Math.cos(pitch) * speed, dmg, t: 0 }); this.emit("shoot", { src, k }); }
  projectiles(dt) {
    for (const p of this.proj) { p.t += dt; const n = Math.max(1, Math.ceil(dt * 60)), h = dt / n; for (let i = 0; i < n && !p.done; i++) { p.vy -= 11 * h; p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; let hit = null; this.near(p.x, p.z, 5, (e) => { if (hit || e === p.src || e.dead || e.inside) return; const H = e.S ? e.S.hip * e.size * 1.5 : 1.75 * (e.h || 1), R = e.S ? e.S.rad * e.size : 0.36; let q = (e.x - p.x) ** 2 + (e.z - p.z) ** 2; if (e.S && e.S.hip > 1) { const fx = Math.sin(e.yaw) * e.S.hip * e.size * 0.7, fz = Math.cos(e.yaw) * e.S.hip * e.size * 0.7; q = Math.min(q, (e.x + fx - p.x) ** 2 + (e.z + fz - p.z) ** 2, (e.x - fx - p.x) ** 2 + (e.z - fz - p.z) ** 2); } if (q < (R + 0.18) ** 2 && p.y > e.y - 0.1 && p.y < e.y + H && !(e.S === undefined && p.src.tribe === e.tribe)) hit = e; });
        if (hit) { const head = p.y > hit.y + (hit.S ? hit.S.hip * hit.size : 1.45); this.hurt(hit, p.dmg * (head ? 1.35 : 1) * (hit.alertT > 0 || hit.S?.play ? 1 : 1.4), p.src, { kind: "pierce", bleed: 0.5 }); p.done = true; if (this.rng.chance(p.k === "arrow" ? 0.45 : 0.85)) this.drop(p.k, 1, hit.x, hit.z, { dur: p.dur }); }
        else { const g = this.ground(p.x, p.z), wl = this.world.waterLevel(p.x, p.z); if (wl > DRY && p.y < wl && !p.wet) { p.wet = true; this.emit("splash", { x: p.x, z: p.z, y: wl, s: 0.4 }); for (const f of this.fish) if (dist2(f.x, f.z, p.x, p.z) < 0.9) { f.caught = true; this.drop("fish", 1, p.x, p.z); break; } } if (p.y < g || p.t > 5) { p.done = true; this.drop(p.k, 1, p.x, p.z, { y: g, stuck: Math.atan2(p.vx, p.vz) || 0.01, dur: p.dur }); this.emit("thud", p); this.noise(p.x, p.z, 16, p.src, "thud"); } else { const c = this.scatter.nearest(p.x, p.z, 3, "live", (t) => (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < t.rad * t.rad); if (c) { p.done = true; this.drop(p.k, 1, p.x - p.vx * h * 2, p.z - p.vz * h * 2, { dur: p.dur }); this.emit("thud", p); } } } } }
    if (this.proj.length) this.proj = this.proj.filter((p) => !p.done);
  }
  /* ---------- fish close by; the stock itself lives in each stretch of water ---------- */
  schools(dt, px, pz) {
    this.ft = (this.ft || 0) - dt; const F = this.fish; if (this.ft <= 0) { this.ft = 0.7; this.fish = F.filter((f) => !f.caught && dist2(f.x, f.z, px, pz) < 3600); if (this.fish.length < 16) for (let i = 0; i < 5; i++) { const a = this.rng.next() * TAU, r = this.rng.range(5, 42), x = px + Math.sin(a) * r, z = pz + Math.cos(a) * r, wl = this.world.waterLevel(x, z); if (wl > DRY && wl - this.world.height(x, z) > 0.45 && this.rng.chance(this.fishStock(x, z))) this.fish.push({ id: this.nid++, x, z, y: wl - 0.3, yaw: this.rng.next() * TAU, v: 0.4, t: 0, big: this.rng.next() }); } }
    for (const f of this.fish) { f.t -= dt; let near = 0; const e = this.pe; if (e) { const d = dist2(e.x, e.z, f.x, f.z), k = e.sneak || e.v < 0.4 ? 1.4 : 5; if (d < k * k) near = 1; } if (f.t <= 0 || near) { f.t = this.rng.range(0.8, 3); f.want = near ? Math.atan2(f.x - e.x, f.z - e.z) + this.rng.range(-0.5, 0.5) : f.yaw + this.rng.range(-1.4, 1.4); f.sp = near ? 3.4 : this.rng.range(0.15, 0.7); } f.yaw += clamp(wrap((f.want ?? f.yaw) - f.yaw), -4 * dt, 4 * dt); f.v = damp(f.v, f.sp || 0.4, 3, dt); const nx = f.x + Math.sin(f.yaw) * f.v * dt, nz = f.z + Math.cos(f.yaw) * f.v * dt, wl = this.world.waterLevel(nx, nz), h = this.world.height(nx, nz); if (wl > DRY && wl - h > 0.32) { f.x = nx; f.z = nz; f.y = damp(f.y, Math.max(h + 0.14, wl - 0.28 - f.big * 0.4), 2, dt); } else { f.want = f.yaw + 2.4; f.yaw += 2 * dt; } }
  }
  fishStock(x, z) { const k = this.fi(x, z); this.catches ||= {}; const c = this.catches[k]; if (!c) return 1; return clamp(1 - c.n * 0.12 + (this.day - c.d) * 0.6, 0.05, 1); }
  caughtAt(x, z) { const k = this.fi(x, z), c = ((this.catches ||= {})[k] ||= { n: 0, d: this.day }); c.n = Math.max(0, c.n - (this.day - c.d) * 5) + 1; c.d = this.day; }

  /* ---------- wildfire ---------- */
  ignite(x, z) { this.fires.push({ id: this.nid++, x, z, r: 3, max: this.rng.range(34, 62), t: 0 }); this.emit("wildfire", { x, z }); }
  wildfire(dt) {
    for (const f of this.fires) { f.t += dt; f.r += dt * 0.42 * (1 - this.sky.rain) * (0.5 + this.wind.s) * (f.r < f.max ? 1 : 0); f.x += Math.sin(this.wind.a) * this.wind.s * dt * 0.16; f.z += Math.cos(this.wind.a) * this.wind.s * dt * 0.16; f.bt = (f.bt || 0) - dt; if (f.bt <= 0) { f.bt = 0.6; this.near(f.x, f.z, f.r + 4, (e, q) => { const d = Math.sqrt(q); if (d > f.r - 7 && d < f.r + 1.5 && !e.dead && !e.inside) this.hurt(e, e.S ? 9 + e.S.hp * 0.012 : 6, null, { kind: "burn" }); }); this.structsNear(f.x, f.z, f.r + 1, (s) => this.harmStruct(s, 12, null)); } if (f.r >= f.max || this.sky.rain > 0.4) f.out = (f.out || 0) + dt; if (f.out > 10) { f.done = true; this.scatter.burns.push({ x: f.x, z: f.z, r: f.r, until: this.day + 9 }); this.scatter.touchAround(f.x, f.z, f.r); const k = this.around(f); for (const i of k) this.food[i] *= 0.25; this.emit("burnt", f); } }
    if (this.fires.length) this.fires = this.fires.filter((f) => !f.done);
  }
  around(f) { const s = new Set(); for (let x = -f.r; x <= f.r; x += 24) for (let z = -f.r; z <= f.r; z += 24) s.add(this.fi(f.x + x, f.z + z)); return s; }

  /* ---------- keeping ---------- */
  save() {
    const r2 = (v) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : v), pick = (o, ks) => { const q = {}; for (const k of ks) if (o[k] !== undefined && o[k] !== null && o[k] !== 0 && o[k] !== false) q[k] = r2(o[k]); return q; };
    return { v: VERSION, seed: this.seed, mode: this.mode, difficulty: this.difficulty, pace: this.pace, rng: this.rng.s, day: this.day, nid: this.nid, sky: this.sky, wind: this.wind, flood: this.world.flood, food: Array.from(this.food, (v) => Math.round(v * 100)), taken: [...this.scatter.taken].map(([a, b]) => [a, r2(b)]), burns: this.scatter.burns, cleared: this.scatter.cleared, structs: this.structs.map((s) => ({ ...pick(s, Object.keys(s)), id: s.id })), items: this.items.map((i) => pick(i, Object.keys(i))), tracks: this.tracks.save(), nests: this.nests.map((n) => ({ ...n })), beasts: this.beasts.save(pick), folk: this.folk.save(pick), player: this.player.save(), events: this.events.save(), log: this.log.slice(-40), when: Date.now() };
  }
  load(s) { Object.assign(this.sky, s.sky); Object.assign(this.wind, s.wind); this.world.flood = s.flood || 0; s.food.forEach((v, i) => (this.food[i] = v / 100)); const S = this.scatter; S.taken = new Map(s.taken); S.burns = s.burns || []; S.cleared = s.cleared || []; S.cells.clear(); this.structs = s.structs.map((o) => ({ fuel: 0, ...o })); this.items = s.items; this.nests = s.nests; this.tracks.load(s.tracks); this.log = s.log || []; this.beasts.load(s.beasts); this.folk.load(s.folk); this.events.load(s.events); this.player.load(s.player); if (!s.tracks) this.beasts.populate((sp) => SPECIES[sp].fur && !this.beasts.count(sp)); }
}
void lerp; void ND; void SPECIES; void ITEMS;
