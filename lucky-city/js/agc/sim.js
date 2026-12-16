/* Lucky City · Air & Ground Command · sim.js
   The battle simulation, with no DOM: arcade flight physics, guns and ordnance, AI pilots, ground
   units and their orders, capture points and supply sites, strength (tickets), command points and
   reinforcements, an enemy commander with a personality, and a chain of changing objectives.
   The renderer and the interface only read this state and send commands to it.

   Damage and losses are shown with smoke puffs, flashes and markers only. Pilots always bail out. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const AGC = (LC.AGC = LC.AGC || {});

  const TAU = Math.PI * 2;
  const G = 0.98;                  // gravity in cells/s² (1 cell = 10 m)
  const wrap = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
  const clamp = (n, a, b) => (n < a ? a : n > b ? b : n);
  const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  const MATCH_SECS = 720;
  const START_STRENGTH = 1000;
  const OP_NAMES = {
    capture: "Seize the line", escort: "Escort the convoy", airfield: "Defend the airfield", supply: "Secure the supply caches",
    recon: "Reconnaissance sweep", protect: "Protect the stranded column", skies: "Clear the skies",
  };

  /* ================= Match setup ================= */
  function create(opts) {
    const world = opts.world, def = opts.map, N = world.N, S = N / 1024; // S scales distances on small test maps
    const seed = opts.seed >>> 0 || 1;
    const rnd = rng(seed);
    const rank = opts.rank || 0;
    const personality = ["aggressive", "defensive", "flanking"][Math.floor(rnd() * 3)];
    const M = {
      id: opts.id || 1, map: def, world, N, S, t: 0, rnd, seed, rank, personality,
      skill: clamp(0.45 + rank * 0.045, 0.45, 0.9),
      strength: { blue: START_STRENGTH, red: START_STRENGTH }, cp: { blue: 60, red: 60 },
      aircraft: [], units: [], shots: [], fx: [], feed: [], notes: [],
      points: [], ops: [], op: null, opIndex: -1, opGap: 6, revealUntil: 0,
      stats: { kills: 0, groundKills: 0, deaths: 0, captures: 0, objectives: 0, objTotal: 0, recon: 0, deployed: 0, flightSecs: 0, score: 0, hits: 0 },
      over: false, result: null, seq: 1, timeLimit: opts.timeLimit || MATCH_SECS, allowed: opts.units || { recon: 1, armor: 1, transport: 1 },
      playerDef: opts.aircraft, look: opts.look || null, view: "air", autoDeploy: opts.autoDeploy !== false,
    };
    // capture points, supply sites and (during one objective) the airfield
    world.points.forEach((p) => M.points.push({ id: p.id, kind: "point", x: p.x, y: p.y, r: 20 * S, owner: null, prog: 0, contested: false, node: p }));
    world.supply.forEach((p) => M.points.push({ id: p.id, kind: "supply", x: p.x, y: p.y, r: 15 * S, owner: null, prog: 0, contested: false, node: p }));
    // the player
    M.player = spawnAircraft(M, "blue", opts.aircraft, { isPlayer: true, name: opts.playerName || "You" });
    // starting armies
    const start = (team, list) => list.forEach((c, i) => spawnUnit(M, team, c, { spread: i }));
    start("blue", ["armor", "armor", "recon", "recon", "transport"].concat(M.allowed.support ? ["support"] : []).concat(M.allowed.defense ? ["defense"] : []));
    start("red", ["armor", "armor", "recon", "recon", "transport", "support"].concat(rank >= 3 ? ["armor"] : []).concat(rank >= 4 ? ["defense"] : []));
    // enemy air: fighters by rank, plus friendly wingmen
    const redFighters = Math.min(5, 2 + Math.floor(rank / 2));
    for (let i = 0; i < redFighters; i++) spawnAircraft(M, "red", redFighterDef(M), { role: "fighter", name: callsign(M, "red", "fighter") });
    spawnAircraft(M, "red", AGC.aircraft("halberd"), { role: "attack", name: callsign(M, "red", "attack") });
    spawnAircraft(M, "blue", AGC.aircraft("kestrel"), { role: "fighter", name: callsign(M, "blue", "fighter"), wing: true });
    // red base air defense
    M.flak = [{ team: "red", x: world.fields.red.x, y: world.fields.red.y, r: 90 * S, cd: 0 }, { team: "blue", x: world.fields.blue.x, y: world.fields.blue.y, r: 90 * S, cd: 0 }];
    // objectives: always open with a push for the line, then three different operations
    const pool = ["escort", "airfield", "supply", "recon", "protect", "skies"];
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    M.opPlan = ["capture"].concat(pool.slice(0, 3));
    M.stats.objTotal = M.opPlan.length;
    // blue's ground units start by advancing; red's commander gives orders shortly
    M.units.filter((u) => u.team === "blue").forEach((u) => order(M, u, { type: "advance" }));
    M.cmdT = 2;
    note(M, "Battle begins on " + def.name + ". Enemy commander: " + personality + ".", "info");
    return M;
  }
  function redFighterDef(M) {
    const pool = M.rank >= 5 ? ["kestrel", "swiftlet", "vantor"] : M.rank >= 2 ? ["kestrel", "swiftlet"] : ["kestrel"];
    return AGC.aircraft(pool[Math.floor(M.rnd() * pool.length)]);
  }

  /** AI pilots fly under callsigns (always shown as bots on the scoreboard). */
  const CALLSIGNS = { blue: { fighter: "Falcon", attack: "Hammer" }, red: { fighter: "Raven", attack: "Anvil" } };
  function callsign(M, team, role) {
    M.cs = M.cs || {};
    const pre = (CALLSIGNS[team] || CALLSIGNS.red)[role] || "Raven";
    M.cs[pre] = (M.cs[pre] || (team === "blue" && pre === "Falcon" ? 1 : 0)) + 1;
    return pre + " " + M.cs[pre];
  }
  function spawnAircraft(M, team, def, o) {
    o = o || {};
    const f = M.world.fields[team], N = M.N;
    const toward = Math.atan2(N / 2 - f.y, N / 2 - f.x);
    const off = (M.rnd() - 0.5) * 40 * M.S;
    const a = {
      id: M.seq++, team, def, isPlayer: !!o.isPlayer, role: o.role || "fighter", name: o.name || def.name, wing: !!o.wing,
      x: f.x + Math.cos(toward + 1.57) * off - Math.cos(toward) * 20 * M.S, y: f.y + Math.sin(toward + 1.57) * off - Math.sin(toward) * 20 * M.S,
      z: f.level + 70 + M.rnd() * 30, yaw: toward, pitch: 0.05, roll: 0, speed: def.cruise, throttle: 0.7,
      hp: def.hp, alive: true, downT: 0, respawn: 0, gunCd: 0, heat: 0, over: false, ord: def.ord.count, ordT: 0, ordCd: 0,
      ctrl: { pitch: 0, roll: 0, yaw: 0, throttle: 0.7, fire: false, drop: false }, ai: { state: "patrol", t: 0, target: null, jink: 0 },
      hitT: -9, lastHitBy: null, kills: 0, zones: { engine: 0, wingL: 0, wingR: 0, tail: 0 }, outT: 0, vx: 0, vy: 0, vz: 0,
    };
    if (existingIndex(M, a) < 0) M.aircraft.push(a);
    return a;
  }
  const existingIndex = (M, a) => M.aircraft.indexOf(a);

  function spawnUnit(M, team, cls, o) {
    o = o || {};
    const def = AGC.unitDef(cls); if (!def || def.air) return null;
    const b = M.world.bases[team], S = M.S, k = o.spread || 0;
    const ang = k * 2.1 + (team === "blue" ? 0 : Math.PI);
    const u = {
      id: M.seq++, team, cls, def, x: o.x != null ? o.x : b.x + Math.cos(ang) * (8 + k * 3) * S, y: o.y != null ? o.y : b.y + Math.sin(ang) * (8 + k * 3) * S,
      hp: def.hp, maxHp: def.hp, alive: true, deadT: 0, order: { type: "hold", x: 0, y: 0 }, path: [], pathT: 0, goal: null,
      cd: 0, target: null, firing: 0, seenT: -99, tag: o.tag || null, heading: 0, sel: false, think: M.rnd() * 0.5, aaCd: 0, flash: -9,
    };
    u.order.x = u.x; u.order.y = u.y;
    M.units.push(u);
    return u;
  }

  /* ================= Notices ================= */
  function note(M, text, kind) { M.notes.push({ t: M.t, text, kind: kind || "info" }); if (M.notes.length > 30) M.notes.shift(); }
  function feed(M, text, team) { M.feed.push({ t: M.t, text, team }); if (M.feed.length > 8) M.feed.shift(); }
  function fx(M, kind, x, y, z, size, life, extra) { if (M.fx.length > 260) M.fx.shift(); M.fx.push(Object.assign({ kind, x, y, z, size: size || 1, t: M.t, life: life || 1 }, extra || {})); }
  function score(M, n) { M.stats.score += n; }

  /* ================= Flight ================= */
  function fly(M, a, dt) {
    const d = a.def, c = a.ctrl, w = M.world;
    a.throttle += clamp(c.throttle - a.throttle, -dt * 0.7, dt * 0.7);
    const dmgMul = a.hp < d.hp * 0.35 ? 0.82 : 1; // a damaged aircraft handles worse
    // bank toward the stick
    const targetRoll = clamp(c.roll, -1, 1) * d.bank;
    a.roll += (targetRoll - a.roll) * Math.min(1, d.roll * dt * 0.8 * dmgMul);
    const auth = clamp((a.speed - d.stall * 0.7) / (d.cruise - d.stall * 0.7), 0.25, 1.15) * dmgMul;
    const pull = clamp(c.pitch, -1, 1);
    // pitch: stick, less of it when banked; a bank without pulling slowly drops the nose
    a.pitch += pull * d.pitch * auth * Math.cos(a.roll) * dt;
    a.pitch -= Math.sin(a.roll) * Math.sin(a.roll) * 0.12 * dt;
    a.pitch = clamp(a.pitch, -1.35, 1.35);
    // turning: from the bank, tighter when pulling
    const turn = Math.sin(a.roll) * d.pitch * 0.85 * auth * (1 + 0.65 * Math.max(0, pull));
    a.yaw = wrap(a.yaw + (turn + clamp(c.yaw, -1, 1) * 0.3) * dt);
    // speed: engine, gravity along the flight path, drag from hard turns
    const level = d.stall * 0.9 + (d.max - d.stall * 0.9) * a.throttle;
    a.speed += (level - a.speed) * d.accel * 0.35 * dt;
    a.speed -= Math.sin(a.pitch) * G * 1.15 * dt;
    a.speed -= Math.abs(Math.sin(a.roll)) * Math.max(0, pull) * 0.55 * dt;
    a.speed = clamp(a.speed, 0, d.max * 1.3);
    let sink = 0;
    a.stall = a.speed < d.stall;
    if (a.stall) { a.pitch -= ((d.stall - a.speed) * 0.4 + 0.25) * dt; sink = (d.stall - a.speed) * 0.9; }
    a.vx = Math.cos(a.pitch) * Math.cos(a.yaw) * a.speed;
    a.vy = Math.cos(a.pitch) * Math.sin(a.yaw) * a.speed;
    a.vz = Math.sin(a.pitch) * a.speed - sink;
    a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
    if (a.z > 420) { a.z = 420; a.pitch = Math.min(a.pitch, 0); }
    // keep everyone over the battlefield: past the edge the aircraft turns back on its own
    const N = M.N, m = 0.04 * N;
    const out = a.x < m || a.y < m || a.x > N - m || a.y > N - m;
    a.outT = out ? a.outT + dt : 0;
    if (out && (!a.isPlayer || a.outT > 6 || a.x < 0 || a.y < 0 || a.x > N || a.y > N)) {
      const back = Math.atan2(N / 2 - a.y, N / 2 - a.x), e = wrap(back - a.yaw);
      a.yaw = wrap(a.yaw + clamp(e, -1, 1) * 0.9 * dt);
      a.roll += (Math.sign(e) * 0.8 - a.roll) * Math.min(1, 2 * dt);
    }
    // the ground
    const gh = w.heightAt(a.x, a.y);
    a.agl = a.z - gh;
    if (a.agl < 0.8) crash(M, a);
    // smoke from a damaged aircraft
    if (a.hp < d.hp * 0.4 && M.rnd() < dt * 12) fx(M, "smoke", a.x - a.vx * 0.1, a.y - a.vy * 0.1, a.z, 1 + (1 - a.hp / d.hp), 2.2);
    // guns
    a.gunCd -= dt; a.ordCd -= dt;
    if (a.over) { a.heat -= dt * 0.35; if (a.heat < 0.35) a.over = false; }
    else a.heat = Math.max(0, a.heat - dt * 0.22);
    if (c.fire && a.gunCd <= 0 && !a.over) {
      const g = d.gun;
      a.gunCd = 1 / g.rate; a.heat += 0.011 * (12 / g.rate);
      if (a.heat >= 1) { a.over = true; a.heat = 1; }
      shoot(M, a, g);
    }
    // ordnance: rockets fire forward, bombs fall; the rack refills after a while
    if (d.ord.count) {
      if (a.ord < d.ord.count) { a.ordT += dt; if (a.ordT >= d.ord.reload) { a.ord = d.ord.count; a.ordT = 0; } }
      if (c.drop && a.ord > 0 && a.ordCd <= 0) { dropOrd(M, a); a.ord--; a.ordCd = d.ord.kind === "bombs" ? 0.45 : 0.3; }
    }
  }
  function fwd(a) { return [Math.cos(a.pitch) * Math.cos(a.yaw), Math.cos(a.pitch) * Math.sin(a.yaw), Math.sin(a.pitch)]; }
  function shoot(M, a, g) {
    const f = fwd(a), sp = g.spread * (a.isPlayer ? 1 : 1.6 - M.skill);
    const jx = (M.rnd() - 0.5) * sp, jy = (M.rnd() - 0.5) * sp, jz = (M.rnd() - 0.5) * sp;
    const v = a.speed + g.speed;
    M.shots.push({ kind: "bullet", team: a.team, owner: a, x: a.x + f[0] * 2, y: a.y + f[1] * 2, z: a.z + f[2] * 2, vx: (f[0] + jx) * v, vy: (f[1] + jy) * v, vz: (f[2] + jz) * v, life: g.life, dmg: g.dmg, t: 0 });
  }
  function dropOrd(M, a) {
    const o = a.def.ord, f = fwd(a);
    if (o.kind === "rockets") M.shots.push({ kind: "rocket", team: a.team, owner: a, x: a.x + f[0] * 2, y: a.y + f[1] * 2, z: a.z - 0.5, vx: f[0] * (a.speed + 42), vy: f[1] * (a.speed + 42), vz: f[2] * (a.speed + 42) - 1, life: 4, dmg: o.dmg, radius: o.radius * M.S, g: 0.25 });
    else M.shots.push({ kind: "bomb", team: a.team, owner: a, x: a.x, y: a.y, z: a.z - 1, vx: a.vx, vy: a.vy, vz: a.vz - 1, life: 20, dmg: o.dmg, radius: o.radius * M.S, g: G * 1.4 });
  }

  function damageAircraft(M, a, dmg, by) {
    if (!a.alive || a.downT) return;
    a.hp -= dmg; a.hitT = M.t; if (by) a.lastHitBy = by;
    const z = ["engine", "wingL", "wingR", "tail"][Math.floor(M.rnd() * 4)];
    a.zones[z] = Math.min(3, a.zones[z] + dmg / (a.def.hp * 0.25));
    if (by && by.isPlayer) { M.stats.hits++; M.lastHit = M.t; }
    if (a.hp <= 0) shotDown(M, a, by);
  }
  function shotDown(M, a, by) {
    a.hp = 0; a.downT = M.t; a.ctrl.fire = false; a.deaths = (a.deaths || 0) + 1;
    fx(M, "flash", a.x, a.y, a.z, 3, 0.5); fx(M, "puff", a.x, a.y, a.z, 3, 2.5);
    fx(M, "chute", a.x, a.y, a.z - 2, 1, 9, { vz: -1.2 });
    const credit = by && by.team !== a.team ? by : null;
    if (credit) {
      credit.kills++;
      if (credit.isPlayer) { M.stats.kills++; score(M, 100); }
      feed(M, credit.name + " shot down " + a.name + ". The pilot bailed out.", credit.team);
    } else feed(M, a.name + " went down. The pilot bailed out.", a.team === "blue" ? "red" : "blue");
    M.strength[a.team] = Math.max(0, M.strength[a.team] - (a.isPlayer ? 30 : 20));
    if (M.op && M.op.type === "skies" && a.team === "red") M.op.count++;
    if (a.isPlayer) { M.stats.deaths++; note(M, "Aircraft lost. You bailed out safely; a fresh aircraft is being prepared.", "bad"); }
  }
  function crash(M, a) {
    if (a.downT) { a.alive = false; return; }
    fx(M, "puff", a.x, a.y, M.world.heightAt(a.x, a.y) + 1, 3, 3);
    a.lastHitBy = a.lastHitBy && M.t - a.hitT < 8 ? a.lastHitBy : null;
    shotDown(M, a, a.lastHitBy);
    a.alive = false;
  }

  /* ================= Projectiles ================= */
  function stepShots(M, dt) {
    const w = M.world;
    for (let i = M.shots.length - 1; i >= 0; i--) {
      const s = M.shots[i];
      const px = s.x, py = s.y, pz = s.z;
      if (s.g) s.vz -= s.g * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.life -= dt; s.t += dt;
      let dead = s.life <= 0;
      // aircraft hits (segment test)
      if (!dead && s.kind !== "bomb") {
        for (const a of M.aircraft) {
          if (!a.alive || a.downT || a.team === s.team) continue;
          if (Math.abs(a.x - s.x) > 30 || Math.abs(a.y - s.y) > 30) continue;
          const r = (s.kind === "flak" ? 4 : 1.9) * a.def.wing;
          if (segHit(px, py, pz, s.x, s.y, s.z, a.x, a.y, a.z, r)) {
            damageAircraft(M, a, s.kind === "rocket" ? s.dmg * 0.6 : s.dmg, s.owner);
            fx(M, "spark", a.x, a.y, a.z, 1, 0.25);
            if (s.kind === "flak") fx(M, "flak", s.x, s.y, s.z, 1.4, 0.8);
            dead = true; break;
          }
        }
      }
      if (!dead && s.kind === "flak" && s.t > s.fuse) { fx(M, "flak", s.x, s.y, s.z, 1.4, 0.8); dead = true; }
      // ground
      const gh = w.heightAt(s.x, s.y);
      if (!dead && s.z <= gh + 0.3) {
        dead = true;
        if (s.kind === "bullet") { hitGround(M, s, 3.5 * M.S, s.dmg * 0.5, false); if (M.rnd() < 0.3) fx(M, "dust", s.x, s.y, gh + 0.3, 0.4, 0.5); }
        else if (s.kind === "rocket" || s.kind === "bomb") { hitGround(M, s, s.radius, s.dmg, true); fx(M, "blast", s.x, s.y, gh + 1, s.radius / (6 * M.S), 1.6); fx(M, "puff", s.x, s.y, gh + 2, s.radius / (5 * M.S), 3.5); }
      }
      if (dead) M.shots.splice(i, 1);
    }
  }
  function segHit(ax, ay, az, bx, by, bz, cx, cy, cz, r) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz || 1;
    const t = clamp(((cx - ax) * dx + (cy - ay) * dy + (cz - az) * dz) / l2, 0, 1);
    const x = ax + dx * t - cx, y = ay + dy * t - cy, z = az + dz * t - cz;
    return x * x + y * y + z * z < r * r;
  }
  function hitGround(M, s, radius, dmg, area) {
    for (const u of M.units) {
      if (!u.alive || u.team === s.team) continue;
      const d = Math.hypot(u.x - s.x, u.y - s.y);
      if (d > radius) continue;
      let k = area ? 1 - (d / radius) * 0.6 : 1;
      if (!area && u.cls === "armor") k *= 0.35;
      if (!area && u.cls === "defense") k *= 0.5;
      damageUnit(M, u, dmg * k, s.owner);
      if (!area) break;
    }
  }

  /* ================= Ground units ================= */
  function order(M, u, o) {
    u.order = Object.assign({ x: u.x, y: u.y }, o);
    if (o.type === "hold") { u.order.x = u.x; u.order.y = u.y; }
    u.path = []; u.goal = null; u.think = 0;
  }
  function damageUnit(M, u, dmg, by) {
    if (!u.alive) return;
    u.hp -= dmg; u.flash = M.t; u.seenT = Math.max(u.seenT, M.t - 1);
    if (u.hp <= 0) {
      u.alive = false; u.hp = 0; u.deadT = M.t;
      fx(M, "puff", u.x, u.y, M.world.heightAt(u.x, u.y) + 1.5, 2.2, 4);
      M.strength[u.team] = Math.max(0, M.strength[u.team] - (u.cls === "armor" ? 15 : 10));
      const air = by && by.def && by.def.gun;
      if (air && by.isPlayer) { M.stats.groundKills++; score(M, 40); }
      feed(M, (u.team === "blue" ? "Our " : "Enemy ") + u.def.short.toLowerCase() + " unit was knocked out" + (air ? " from the air" : "") + ".", u.team === "blue" ? "red" : "blue");
    }
  }
  const pointById = (M, id) => M.points.find((p) => p.id === id);
  /** Where a unit wants to be, from its order. */
  function goalFor(M, u) {
    const o = u.order, team = u.team;
    const offset = (k) => ({ x: Math.cos(u.id * 2.39) * k * M.S, y: Math.sin(u.id * 2.39) * k * M.S });
    if (o.type === "advance") {
      let best = null, bd = Infinity;
      M.points.forEach((p) => { if (p.kind !== "point" || (p.owner === team && !p.contested)) return; const d = dist2(u, p); if (d < bd) { bd = d; best = p; } });
      if (!best) return { x: o.x, y: o.y };
      const of = offset(8); return { x: best.x + of.x, y: best.y + of.y };
    }
    if (o.type === "capture" || o.type === "defend") { const p = pointById(M, o.point); if (!p) return { x: u.x, y: u.y }; const of = offset(o.type === "defend" ? 10 : 7); return { x: p.x + of.x, y: p.y + of.y }; }
    if (o.type === "retreat") { const b = M.world.bases[team]; const of = offset(9); return { x: b.x + of.x, y: b.y + of.y }; }
    if (o.type === "support" || o.type === "hunt") {
      const t = M.units.find((x) => x.id === o.unit && x.alive);
      if (!t) { order(M, u, { type: "advance" }); return goalFor(M, u); }
      if (o.type === "hunt") return { x: t.x, y: t.y };
      const of = offset(7); return { x: t.x + of.x, y: t.y + of.y };
    }
    if (o.type === "attack") return { x: o.x, y: o.y };
    return { x: o.x, y: o.y }; // hold, regroup, escort
  }
  function visibleTo(M, team, u) {
    if (u.team === team) return true;
    if (team === "blue") return M.t - u.seenT < 4 || M.t < M.revealUntil;
    return M.t - u.redSeenT < 4;
  }
  function stepUnits(M, dt) {
    const w = M.world, S = M.S;
    const live = M.units.filter((u) => u.alive);
    // spotting: by ground units' sight, and by the player's aircraft from above
    live.forEach((u) => {
      for (const v of live) {
        if (v.team === u.team) continue;
        if (Math.hypot(v.x - u.x, v.y - u.y) < u.def.sight * S) { if (u.team === "blue") v.seenT = M.t; else v.redSeenT = M.t; }
      }
    });
    const p = M.player;
    if (p.alive && !p.downT) live.forEach((v) => { if (v.team === "red" && Math.hypot(v.x - p.x, v.y - p.y) < 85 * S) v.seenT = M.t; });
    M.aircraft.forEach((a) => { if (a.team === "red" && a.alive) live.forEach((v) => { if (v.team === "blue" && Math.hypot(v.x - a.x, v.y - a.y) < 70 * S) v.redSeenT = M.t; }); });

    for (const u of live) {
      const d = u.def;
      // think: refresh the goal and the route a few times a second
      u.think -= dt;
      if (u.think <= 0) {
        u.think = 0.5 + M.rnd() * 0.3;
        const g = goalFor(M, u);
        if (!u.goal || Math.hypot(g.x - u.goal.x, g.y - u.goal.y) > 10 * S || !u.path.length) {
          u.goal = g;
          u.path = Math.hypot(g.x - u.x, g.y - u.y) > 3 * S ? w.path(u.x, u.y, g.x, g.y) : [];
        }
        // pick a target: the closest enemy it can see in range
        u.target = null;
        if (d.atk > 0) {
          let bd = Infinity;
          for (const v of live) {
            if (v.team === u.team || !visibleTo(M, u.team, v)) continue;
            const dd = Math.hypot(v.x - u.x, v.y - u.y);
            if (dd < d.range * S && dd < bd) { bd = dd; u.target = v; }
          }
        }
      }
      // move
      const holding = u.order.type === "hold" || (u.order.type === "defend" && u.path.length === 0);
      if (u.path.length) {
        const nx = u.path[0], dx = nx.x - u.x, dy = nx.y - u.y, dd = Math.hypot(dx, dy);
        if (dd < 2.5 * S) u.path.shift();
        else {
          const slope = Math.abs(w.groundAt(u.x + dx / dd, u.y + dy / dd) - w.groundAt(u.x, u.y));
          let sp = d.speed * S * clamp(1.15 - slope * 0.25, 0.35, 1.1);
          if (u.target && u.order.type !== "retreat" && u.order.type !== "escort") sp *= 0.4;
          const nx2 = u.x + (dx / dd) * sp * dt, ny2 = u.y + (dy / dd) * sp * dt;
          if (!w.isWater(nx2, ny2) || w.isWater(u.x, u.y)) { u.x = nx2; u.y = ny2; }
          else u.path = w.path(u.x, u.y, u.goal.x, u.goal.y);
          u.heading = Math.atan2(dy, dx);
        }
      }
      // keep a little space between friendly units
      for (const v of live) {
        if (v === u || v.team !== u.team) continue;
        const dx = u.x - v.x, dy = u.y - v.y, dd = Math.hypot(dx, dy);
        if (dd > 0.01 && dd < 4 * S) { const k = ((4 * S - dd) / dd) * 0.5 * dt * 3; const nx = u.x + dx * k, ny = u.y + dy * k; if (!w.isWater(nx, ny)) { u.x = nx; u.y = ny; } }
      }
      // fight
      u.cd -= dt;
      if (u.target && u.target.alive && u.cd <= 0) {
        u.cd = 0.5;
        let dmg = d.atk * 0.5;
        if (u.cls === "armor" && (u.target.cls === "recon" || u.target.cls === "transport")) dmg *= 1.5;
        if (u.cls === "defense" && holding) dmg *= 1.5;
        let taken = 1;
        if (u.target.cls === "defense" && (u.target.order.type === "hold" || u.target.order.type === "defend")) taken *= 0.7;
        if (u.target.cls === "armor") taken *= 0.85;
        damageUnit(M, u.target, dmg * taken * (0.85 + M.rnd() * 0.3), u);
        u.firing = M.t;
        if (u.team === "blue") u.seenT = Math.max(u.seenT, M.t - 2); else u.redSeenT = M.t;
      }
      // support teams repair friends nearby; everyone repairs slowly at their base
      if (u.cls === "support") for (const v of live) if (v.team === u.team && v !== u && v.hp < v.maxHp && Math.hypot(v.x - u.x, v.y - u.y) < 18 * S) { v.hp = Math.min(v.maxHp, v.hp + 4 * dt); v.healT = M.t; }
      const base = w.bases[u.team];
      if (Math.hypot(u.x - base.x, u.y - base.y) < 22 * S) u.hp = Math.min(u.maxHp, u.hp + 6 * dt);
      // air defense
      if (d.aa) {
        u.aaCd -= dt;
        if (u.aaCd <= 0) {
          u.aaCd = 0.3;
          const t = nearestEnemyAir(M, u.team, u.x, u.y, d.aa * S, 140);
          if (t) fireFlak(M, u.team, u.x, u.y, w.heightAt(u.x, u.y) + 2, t, 2.2);
        }
      }
      // arriving: capture orders become a defense of the point once it's ours, regroup becomes hold
      if (!u.path.length && (u.order.type === "regroup" || u.order.type === "retreat")) order(M, u, { type: "hold" });
    }
    // airfield flak
    M.flak.forEach((f) => {
      f.cd -= dt; if (f.cd > 0) return; f.cd = 0.22;
      const t = nearestEnemyAir(M, f.team, f.x, f.y, f.r, 200);
      if (t) fireFlak(M, f.team, f.x, f.y, M.world.heightAt(f.x, f.y) + 3, t, 3);
    });
  }
  function nearestEnemyAir(M, team, x, y, r, maxAgl) {
    let best = null, bd = Infinity;
    for (const a of M.aircraft) {
      if (!a.alive || a.downT || a.team === team || a.agl > maxAgl || holding(M, a)) continue;
      const d = Math.hypot(a.x - x, a.y - y);
      if (d < r && d < bd) { bd = d; best = a; }
    }
    return best;
  }
  function fireFlak(M, team, x, y, z, t, dmg) {
    const v = 55, d = Math.hypot(t.x - x, t.y - y, t.z - z), tt = d / v;
    const lx = t.x + t.vx * tt, ly = t.y + t.vy * tt, lz = t.z + t.vz * tt;
    const err = (1.25 - M.skill * 0.5) * 0.07;
    const dx = lx - x, dy = ly - y, dz = lz - z, l = Math.hypot(dx, dy, dz) || 1;
    M.shots.push({ kind: "flak", team, owner: null, x, y, z, vx: (dx / l + (M.rnd() - 0.5) * err) * v, vy: (dy / l + (M.rnd() - 0.5) * err) * v, vz: (dz / l + (M.rnd() - 0.5) * err) * v, life: 3, dmg, t: 0, fuse: tt * (0.95 + M.rnd() * 0.1) });
  }

  /* ================= Points, supply, strength and command points ================= */
  function stepPoints(M, dt) {
    const live = M.units.filter((u) => u.alive);
    M.points.forEach((p) => {
      let b = 0, r = 0;
      for (const u of live) {
        if (Math.hypot(u.x - p.x, u.y - p.y) > p.r) continue;
        const w = u.cls === "transport" ? 2 : u.cls === "recon" ? 1.5 : 1;
        if (u.team === "blue") b += w; else r += w;
      }
      p.contested = b > 0 && r > 0;
      p.present = { blue: b, red: r };
      if (p.contested || (!b && !r)) return;
      const dir = b ? 1 : -1, n = b || r;
      const before = p.prog;
      p.prog = clamp(p.prog + dir * 9 * Math.sqrt(n) * dt, -100, 100);
      if (before < 100 && p.prog >= 100 && p.owner !== "blue") capture(M, p, "blue");
      if (before > -100 && p.prog <= -100 && p.owner !== "red") capture(M, p, "red");
      if (p.owner === "blue" && p.prog < 0) { p.owner = null; feed(M, nameOf(p) + " was neutralized.", "red"); }
      if (p.owner === "red" && p.prog > 0) { p.owner = null; feed(M, nameOf(p) + " was neutralized.", "blue"); }
    });
  }
  const nameOf = (p) => (p.kind === "point" ? "Point " + p.id : p.kind === "airfield" ? "Our airfield" : "Supply cache " + p.id.slice(1));
  function capture(M, p, team) {
    p.owner = team;
    if (team === "blue") { if (p.kind !== "airfield") { M.stats.captures++; score(M, 50); } note(M, nameOf(p) + " captured.", "good"); }
    else note(M, nameOf(p) + " was captured by the enemy.", "bad");
    feed(M, nameOf(p) + (team === "blue" ? " is ours." : " fell to the enemy."), team);
  }
  function stepEconomy(M, dt) {
    const pts = M.points.filter((p) => p.kind === "point");
    const nb = pts.filter((p) => p.owner === "blue").length, nr = pts.filter((p) => p.owner === "red").length;
    const diff = nb - nr;
    if (diff > 0) M.strength.red = Math.max(0, M.strength.red - diff * 1.1 * dt);
    if (diff < 0) M.strength.blue = Math.max(0, M.strength.blue + diff * 1.1 * dt);
    ["blue", "red"].forEach((team) => {
      const held = M.points.filter((p) => p.owner === team);
      const inc = 1.3 + held.filter((p) => p.kind === "point").length * 0.6 + held.filter((p) => p.kind === "supply").length * 1;
      M.cp[team] = Math.min(400, M.cp[team] + inc * dt);
    });
  }

  /* ================= Player commands ================= */
  function command(M, ids, type, target) {
    const list = M.units.filter((u) => u.alive && u.team === "blue" && ids.includes(u.id));
    if (!list.length) return { ok: false, reason: "Select some of your units first." };
    if (type === "regroup") {
      const cx = list.reduce((s, u) => s + u.x, 0) / list.length, cy = list.reduce((s, u) => s + u.y, 0) / list.length;
      list.forEach((u, i) => order(M, u, { type: "regroup", x: cx + Math.cos(i * 2.4) * 6 * M.S, y: cy + Math.sin(i * 2.4) * 6 * M.S }));
    } else if (type === "capture" || type === "defend") {
      const p = target && pointById(M, target.point);
      if (!p) return { ok: false, reason: "Choose a point or supply cache on the map." };
      list.forEach((u) => order(M, u, { type, point: p.id }));
    } else if (type === "support") {
      const t = target && M.units.find((x) => x.id === target.unit && x.alive && x.team === "blue");
      if (!t) return { ok: false, reason: "Choose a friendly unit to support." };
      list.filter((u) => u !== t).forEach((u) => order(M, u, { type: "support", unit: t.id }));
    } else if (type === "attack") {
      if (!target || target.x == null) return { ok: false, reason: "Choose a place on the map." };
      list.forEach((u, i) => order(M, u, { type: "attack", x: target.x + Math.cos(i * 2.4) * 5 * M.S, y: target.y + Math.sin(i * 2.4) * 5 * M.S }));
    } else list.forEach((u) => order(M, u, { type }));
    return { ok: true, n: list.length };
  }
  function deploy(M, cls, team) {
    team = team || "blue";
    const def = AGC.unitDef(cls);
    if (!def) return { ok: false, reason: "Unknown unit." };
    if (team === "blue" && !M.allowed[cls]) return { ok: false, reason: def.name + " isn't unlocked yet." };
    if (M.cp[team] < def.deploy) return { ok: false, reason: "Needs " + def.deploy + " command points." };
    if (def.air) {
      if (M.aircraft.filter((a) => a.team === team && a.alive && !a.isPlayer && a.wing).length >= 3) return { ok: false, reason: "Three air wings are already flying." };
      M.cp[team] -= def.deploy;
      spawnAircraft(M, team, AGC.aircraft(team === "blue" ? "kestrel" : "kestrel"), { role: "fighter", name: callsign(M, team, "fighter"), wing: true });
    } else {
      if (M.units.filter((u) => u.alive && u.team === team).length >= 16) return { ok: false, reason: "Your army is at full strength (16 units)." };
      M.cp[team] -= def.deploy;
      const u = spawnUnit(M, team, cls, { spread: M.seq % 6 });
      order(M, u, team === "blue" ? { type: "advance" } : { type: "advance" });
    }
    if (team === "blue") { M.stats.deployed++; feed(M, def.name + " deployed.", "blue"); }
    return { ok: true };
  }

  /* ================= Enemy commander ================= */
  function stepCommander(M, dt) {
    M.cmdT -= dt;
    if (M.cmdT > 0) return;
    M.cmdT = 10 + M.rnd() * 5;
    const reds = M.units.filter((u) => u.alive && u.team === "red" && !u.tag);
    const pts = M.points.filter((p) => p.kind === "point");
    const notOurs = pts.filter((p) => p.owner !== "red" || p.contested);
    const byDist = (list, from) => list.slice().sort((a, b) => dist2(a, from) - dist2(b, from));
    const rb = M.world.bases.red;
    reds.forEach((u, i) => {
      if (u.order.type === "hunt" && M.units.some((x) => x.id === u.order.unit && x.alive)) return;
      let o;
      if (M.personality === "aggressive") o = notOurs.length ? { type: "capture", point: byDist(notOurs, u)[i % 2 === 0 ? 0 : Math.min(1, notOurs.length - 1)].id } : { type: "advance" };
      else if (M.personality === "defensive") {
        const mine = pts.filter((p) => p.owner === "red");
        o = mine.length && i % 3 !== 0 ? { type: "defend", point: byDist(mine, rb)[i % mine.length].id } : notOurs.length ? { type: "capture", point: byDist(notOurs, rb)[0].id } : { type: "advance" };
      } else { // flanking: two groups go wide
        const sorted = notOurs.slice().sort((a, b) => (a.x - a.y) - (b.x - b.y));
        o = sorted.length ? { type: "capture", point: (i % 2 ? sorted[0] : sorted[sorted.length - 1]).id } : { type: "advance" };
      }
      if (u.hp < u.maxHp * 0.3 && u.cls !== "defense") o = { type: "retreat" };
      if (u.cls === "support") { const buddy = reds.find((x) => x !== u && x.cls === "armor"); if (buddy) o = { type: "support", unit: buddy.id }; }
      if (u.order.type !== o.type || u.order.point !== o.point || u.order.unit !== o.unit) order(M, u, o);
    });
    // reinforcements: keep an army in the field, mostly armor
    const n = M.units.filter((u) => u.alive && u.team === "red").length;
    const want = n < 6 ? "armor" : M.rnd() < 0.3 ? "recon" : M.rnd() < 0.5 ? "armor" : M.rank >= 4 && M.rnd() < 0.4 ? "defense" : "transport";
    if (n < Math.min(15, 9 + M.rank)) deploy(M, want, "red");
    // our HQ sends reinforcements on its own while auto-reinforce is on (the player can switch it off)
    if (M.autoDeploy) {
      const nb = M.units.filter((u) => u.alive && u.team === "blue").length;
      const pick = ["armor", "recon", "armor", "transport"].concat(M.allowed.support ? ["support"] : []).concat(M.allowed.defense ? ["defense"] : []);
      if (nb < 8 && M.cp.blue >= 150) deploy(M, pick[Math.floor(M.rnd() * pick.length)], "blue");
    }
  }

  /* ================= AI pilots ================= */
  function steer(M, a, tx, ty, tz, opts) {
    opts = opts || {};
    const c = a.ctrl, dx = tx - a.x, dy = ty - a.y, dz = tz - a.z;
    const yawErr = wrap(Math.atan2(dy, dx) - a.yaw), horiz = Math.hypot(dx, dy);
    const wantPitch = clamp(Math.atan2(dz, horiz), -0.75, 0.75);
    c.roll = clamp(yawErr * 2.2, -1, 1);
    c.pitch = clamp((wantPitch - a.pitch) * 3 + (Math.abs(yawErr) > 0.25 ? 0.55 : 0), -1, 1);
    c.yaw = clamp(yawErr * 2, -1, 1);
    c.throttle = opts.throttle != null ? opts.throttle : 0.85;
    // don't fly into the ground
    const ahead = M.world.heightAt(a.x + a.vx * 3, a.y + a.vy * 3), ahead2 = M.world.heightAt(a.x + a.vx * 6, a.y + a.vy * 6);
    const clear = a.z - Math.max(ahead, ahead2, M.world.heightAt(a.x, a.y));
    if (clear < (opts.low ? 10 : 28)) { c.pitch = 1; c.roll *= 0.25; c.throttle = 1; }
    return { yawErr, horiz };
  }
  function stepAI(M, a, dt) {
    const c = a.ctrl, ai = a.ai, S = M.S;
    ai.t -= dt; c.fire = false; c.drop = false;
    // evade: when hurt or chased, jink for a few seconds
    if (ai.jink > 0) {
      ai.jink -= dt; c.roll = ai.jinkDir; c.pitch = 0.9; c.throttle = 1;
      const g = M.world.heightAt(a.x, a.y); if (a.z - g < 30) { c.pitch = 1; c.roll = 0; }
      return;
    }
    const enemies = M.aircraft.filter((e) => e.alive && !e.downT && e.team !== a.team);
    const chaser = enemies.find((e) => Math.hypot(e.x - a.x, e.y - a.y, e.z - a.z) < 45 * S && Math.cos(wrap(Math.atan2(a.y - e.y, a.x - e.x) - e.yaw)) > 0.93);
    if (chaser && M.rnd() < dt * (a.hp < a.def.hp * 0.4 ? 0.9 : 0.35) * (0.6 + M.skill)) { ai.jink = 1.5 + M.rnd() * 1.5; ai.jinkDir = M.rnd() < 0.5 ? -1 : 1; return; }

    if (a.role === "attack") return attackRun(M, a, dt);
    // fighters: pick a target now and then
    if (ai.t <= 0 || !ai.target || !ai.target.alive || ai.target.downT || holding(M, ai.target)) {
      ai.t = 3 + M.rnd() * 3;
      let best = null, bd = Infinity;
      enemies.forEach((e) => { if (holding(M, e)) return; let d = Math.hypot(e.x - a.x, e.y - a.y); if (e.isPlayer) d *= 0.75 - M.skill * 0.2; if (e.role === "attack") d *= 0.8; if (d < bd) { bd = d; best = e; } });
      ai.target = bd < 650 * S ? best : null;
    }
    const t = ai.target;
    if (!t) {
      // patrol over the most contested point, at a sensible height
      const p = M.points.filter((x) => x.kind === "point").sort((x, y) => (y.contested ? 1 : 0) - (x.contested ? 1 : 0))[0] || { x: M.N / 2, y: M.N / 2 };
      const orbit = M.t * 0.15 + a.id;
      steer(M, a, p.x + Math.cos(orbit) * 60 * S, p.y + Math.sin(orbit) * 60 * S, M.world.heightAt(p.x, p.y) + 90, { throttle: 0.7 });
      if (a.team === "blue" && a.def.ord.count) groundStrafe(M, a);
      return;
    }
    // lead pursuit
    const d = Math.hypot(t.x - a.x, t.y - a.y, t.z - a.z);
    const tt = d / (a.speed + a.def.gun.speed);
    const jit = (1 - M.skill) * 6;
    const lx = t.x + t.vx * tt + Math.sin(M.t * 1.7 + a.id) * jit, ly = t.y + t.vy * tt + Math.cos(M.t * 1.3 + a.id) * jit, lz = t.z + t.vz * tt;
    steer(M, a, lx, ly, lz, { throttle: d > 80 * S ? 1 : 0.75 });
    const f = fwd(a), vx = lx - a.x, vy = ly - a.y, vz = lz - a.z, l = Math.hypot(vx, vy, vz) || 1;
    const aim = (f[0] * vx + f[1] * vy + f[2] * vz) / l;
    if (aim > 0.993 - (1 - M.skill) * 0.006 && d < 75 * S + 25) c.fire = true;
  }
  function groundStrafe(M, a) {
    const tgt = M.units.find((u) => u.alive && u.team !== a.team && Math.hypot(u.x - a.x, u.y - a.y) < 60 * M.S && visibleTo(M, a.team, u));
    if (!tgt) return;
    const g = M.world.heightAt(tgt.x, tgt.y);
    steer(M, a, tgt.x, tgt.y, g + 8, { low: true });
    const d = Math.hypot(tgt.x - a.x, tgt.y - a.y);
    if (d < 45 * M.S && a.ord > 0) a.ctrl.drop = true;
  }
  /** Bombers fly at a target on the ground, release, pass over, and come round again. */
  function attackRun(M, a, dt) {
    const ai = a.ai, S = M.S;
    if (!ai.gt || ai.t <= 0 || (ai.gt.alive === false)) {
      ai.t = 12;
      ai.gt = pickGroundTarget(M, a);
    }
    const g = ai.gt;
    if (!g) { steer(M, a, M.N / 2, M.N / 2, 120); return; }
    const gz = M.world.heightAt(g.x, g.y);
    const alt = gz + 55;
    const d = Math.hypot(g.x - a.x, g.y - a.y);
    if (ai.pass > 0) { ai.pass -= dt; steer(M, a, a.x + Math.cos(a.yaw) * 100, a.y + Math.sin(a.yaw) * 100, alt + 20); return; }
    steer(M, a, g.x, g.y, alt, { throttle: 0.8 });
    // release when the fall time matches the distance
    const fall = Math.sqrt(Math.max(0, 2 * (a.z - gz) / (G * 1.4)));
    if (a.def.ord.kind === "bombs" && a.ord > 0 && Math.abs(d - a.speed * fall) < 6 * S && Math.cos(wrap(Math.atan2(g.y - a.y, g.x - a.x) - a.yaw)) > 0.95) { a.ctrl.drop = true; }
    if (d < 10 * S) { ai.pass = 6; ai.t = 0; }
  }
  function pickGroundTarget(M, a) {
    const op = M.op, enemy = a.team === "red" ? "blue" : "red";
    if (op && op.state === "active" && a.team === "red") {
      if (op.type === "airfield") return { x: M.world.fields.blue.x, y: M.world.fields.blue.y, alive: true };
      if (op.type === "escort" || op.type === "protect") { const u = M.units.find((x) => x.alive && x.tag === op.type); if (u) return u; }
    }
    const list = M.units.filter((u) => u.alive && u.team === enemy && visibleTo(M, a.team, u));
    if (!list.length) return null;
    return list[Math.floor(M.rnd() * list.length)];
  }

  /* ================= Objectives ================= */
  function startOp(M, type) {
    const S = M.S, w = M.world, rnd = M.rnd;
    const op = { type, name: OP_NAMES[type], t0: M.t, dur: 210, state: "active", count: 0, need: 0, markers: [], text: "" };
    const pts = M.points.filter((p) => p.kind === "point");
    if (type === "capture") {
      const sorted = pts.slice().sort((a, b) => dist2(a, { x: M.N / 2, y: M.N / 2 }) - dist2(b, { x: M.N / 2, y: M.N / 2 }));
      op.targets = sorted.slice(0, 2).map((p) => p.id); op.dur = 240;
      op.text = "Capture and hold points " + op.targets.join(" and ") + " at the same time.";
    } else if (type === "escort") {
      const dest = w.supply.slice().sort((a, b) => dist2(b, w.bases.blue) - dist2(a, w.bases.blue))[1] || w.supply[0];
      op.dest = { x: dest.x, y: dest.y }; op.dur = 240;
      for (let i = 0; i < 2; i++) { const u = spawnUnit(M, "blue", "transport", { tag: "escort", spread: i + 6 }); order(M, u, { type: "escort", x: dest.x, y: dest.y }); u.hp = u.maxHp = 160; }
      const mid = { x: (w.bases.blue.x + dest.x) / 2, y: (w.bases.blue.y + dest.y) / 2 };
      const amb = w.nodes.slice().sort((a, b) => dist2(a, mid) - dist2(b, mid))[0];
      for (let i = 0; i < 2; i++) { const r = spawnUnit(M, "red", i ? "recon" : "armor", { x: amb.x + 15 * S, y: amb.y - 10 * S, tag: "ambush" }); const c = M.units.find((x) => x.tag === "escort" && x.alive); if (r && c) order(M, r, { type: "hunt", unit: c.id }); }
      spawnAircraft(M, "red", AGC.aircraft("halberd"), { role: "attack", name: callsign(M, "red", "attack") });
      op.text = "Get at least one transport to the supply depot. Enemy ambush expected.";
    } else if (type === "airfield") {
      const f = w.fields.blue;
      op.zone = { id: "AF", kind: "airfield", x: f.x, y: f.y, r: 26 * S, owner: "blue", prog: 100, contested: false };
      M.points.push(op.zone); op.dur = 150;
      for (let i = 0; i < 3; i++) { const r = spawnUnit(M, "red", i === 0 ? "armor" : "recon", { x: M.N / 2 + (rnd() - 0.5) * 40 * S, y: M.N / 2 + (rnd() - 0.5) * 40 * S, tag: "assault" }); order(M, r, { type: "attack", x: f.x, y: f.y }); }
      spawnAircraft(M, "red", AGC.aircraft("halberd"), { role: "attack", name: callsign(M, "red", "attack") });
      spawnAircraft(M, "red", AGC.aircraft("halberd"), { role: "attack", name: callsign(M, "red", "attack") });
      op.text = "An assault is heading for our airfield. Don't let it be captured for 2½ minutes.";
    } else if (type === "supply") {
      op.need = 2; op.dur = 210;
      op.text = "Hold at least 2 of the 3 supply caches at the same time.";
    } else if (type === "recon") {
      const reds = pts.slice().sort((a, b) => dist2(a, w.bases.red) - dist2(b, w.bases.red));
      op.zones = [reds[0], reds[1], { x: (w.bases.red.x + reds[2].x) / 2, y: (w.bases.red.y + reds[2].y) / 2 }].map((p, i) => ({ x: p.x + (i - 1) * 12 * S, y: p.y + 14 * S, r: 34 * S, done: false }));
      op.need = 3; op.dur = 180;
      op.text = "Fly low (under 150 m) through the 3 marked areas, or send recon units there.";
    } else if (type === "protect") {
      const p = pts.slice().sort((a, b) => dist2(a, w.bases.blue) - dist2(b, w.bases.blue))[2] || pts[0];
      const at = { x: p.x - 18 * S, y: p.y + 10 * S };
      for (let i = 0; i < 2; i++) { const u = spawnUnit(M, "blue", "armor", { x: at.x + i * 5 * S, y: at.y, tag: "protect" }); u.hp = u.maxHp * 0.45; order(M, u, { type: "hold" }); }
      for (let i = 0; i < 3; i++) { const r = spawnUnit(M, "red", i ? "recon" : "armor", { x: at.x + 70 * S, y: at.y - 50 * S, tag: "hunter" }); const c = M.units.find((x) => x.tag === "protect" && x.alive); if (r && c) order(M, r, { type: "hunt", unit: c.id }); }
      spawnAircraft(M, "red", AGC.aircraft("halberd"), { role: "attack", name: callsign(M, "red", "attack") });
      op.dur = 120; op.at = at;
      op.text = "A damaged column is stranded. Keep at least one of its two units alive for 2 minutes. Support teams can repair it.";
    } else if (type === "skies") {
      op.need = 4; op.dur = 180;
      for (let i = 0; i < 2; i++) spawnAircraft(M, "red", redFighterDef(M), { role: "fighter", name: "Red Ace " + (i + 1) });
      op.text = "Enemy fighters are massing. Shoot down 4 enemy aircraft (you or your air wings).";
    }
    M.op = op; M.ops.push(op);
    note(M, "New objective: " + op.name + ". " + op.text, "objective");
  }
  function stepOps(M, dt) {
    if (!M.op || M.op.state !== "active") {
      M.opGap -= dt;
      if (M.opGap <= 0 && M.opIndex < M.opPlan.length - 1 && M.t < M.timeLimit - 45) { M.opIndex++; startOp(M, M.opPlan[M.opIndex]); }
      return;
    }
    const op = M.op, el = M.t - op.t0, S = M.S;
    let win = false, fail = false;
    if (op.type === "capture") { op.count = op.targets.filter((id) => pointById(M, id).owner === "blue").length; op.need = 2; win = op.count >= 2; }
    else if (op.type === "escort") {
      const cs = M.units.filter((u) => u.tag === "escort");
      op.count = cs.filter((u) => u.alive).length;
      if (cs.some((u) => u.alive && Math.hypot(u.x - op.dest.x, u.y - op.dest.y) < 14 * S)) win = true;
      else if (!op.count) fail = true;
    } else if (op.type === "airfield") { if (op.zone.owner === "red") fail = true; else if (el >= op.dur) win = true; }
    else if (op.type === "supply") { op.count = M.points.filter((p) => p.kind === "supply" && p.owner === "blue").length; win = op.count >= op.need; }
    else if (op.type === "recon") {
      op.zones.forEach((z) => {
        if (z.done) return;
        const p = M.player;
        const byAir = p.alive && !p.downT && Math.hypot(p.x - z.x, p.y - z.y) < z.r && p.agl < 15;
        const byGround = M.units.some((u) => u.alive && u.team === "blue" && u.cls === "recon" && Math.hypot(u.x - z.x, u.y - z.y) < z.r * 0.6);
        if (byAir || byGround) { z.done = true; op.count++; M.stats.recon++; score(M, 60); feed(M, "Recon area photographed.", "blue"); }
      });
      win = op.count >= op.need;
    } else if (op.type === "protect") { op.count = M.units.filter((u) => u.tag === "protect" && u.alive).length; if (!op.count) fail = true; else if (el >= op.dur) win = true; }
    else if (op.type === "skies") win = op.count >= op.need;
    if (!win && !fail && el >= op.dur) fail = op.type !== "airfield" && op.type !== "protect";
    if (win) {
      op.state = "success"; M.stats.objectives++; score(M, 250);
      M.strength.red = Math.max(0, M.strength.red - 150);
      if (op.type === "recon") { M.revealUntil = M.t + 60; note(M, "Recon complete: every enemy unit is visible for 60 seconds.", "good"); }
      note(M, "Objective complete: " + op.name + ". The enemy loses 150 strength.", "good");
    } else if (fail) {
      op.state = "fail"; M.strength.blue = Math.max(0, M.strength.blue - 100);
      note(M, "Objective failed: " + op.name + ". We lose 100 strength.", "bad");
    }
    if (win || fail) {
      if (op.zone) M.points = M.points.filter((p) => p !== op.zone);
      M.units.filter((u) => u.tag && u.alive && (u.tag === "escort" || u.tag === "protect" || u.tag === "ambush" || u.tag === "assault" || u.tag === "hunter")).forEach((u) => { u.tag = null; order(M, u, { type: "advance" }); });
      M.opGap = 8;
    }
  }

  /* ================= Main step ================= */
  function step(M, dt) {
    if (M.over) return;
    M.t += dt;
    const p = M.player;
    // the player's aircraft: respawn after a short wait
    if (!p.alive || p.downT) {
      if (p.downT && M.t - p.downT > 2.5) p.alive = false;
      if (!p.alive) {
        p.respawn = p.respawn || M.t + 5;
        if (M.t >= p.respawn && M.strength.blue > 0) respawnAircraft(M, p);
      }
    }
    M.aircraft.forEach((a) => {
      if (!a.alive) {
        if (!a.isPlayer && !a.gone) {
          // enemy fighters return after a while; friendly air wings don't
          if (a.wing) { a.gone = true; return; }
          a.respawn = a.respawn || M.t + 22;
          if (M.t >= a.respawn && M.strength[a.team] > 0) respawnAircraft(M, a);
        }
        return;
      }
      if (a.downT) {
        // going down: nose drops, smoke, and it's gone when it reaches the ground
        a.ctrl.pitch = -0.6; a.ctrl.roll = 0.8; a.ctrl.throttle = 0; a.ctrl.fire = false; a.ctrl.drop = false;
        if (M.rnd() < dt * 20) fx(M, "smoke", a.x, a.y, a.z, 2.2, 2.6);
        fly(M, a, dt);
        if (M.t - a.downT > 6) a.alive = false;
        return;
      }
      if (a.isPlayer) { if (M.view !== "air" || a.autopilot) autopilot(M, a); else M.stats.flightSecs += dt; }
      else stepAI(M, a, dt);
      fly(M, a, dt);
    });
    stepShots(M, dt);
    stepUnits(M, dt);
    stepPoints(M, dt);
    stepEconomy(M, dt);
    stepCommander(M, dt);
    stepOps(M, dt);
    // the record of what happened: drop old effects
    for (let i = M.fx.length - 1; i >= 0; i--) if (M.t - M.fx[i].t > M.fx[i].life) M.fx.splice(i, 1);
    if (M.units.length > 80) M.units = M.units.filter((u) => u.alive || M.t - u.deadT < 8);
    // the end
    if (M.strength.blue <= 0 || M.strength.red <= 0 || M.t >= M.timeLimit) finish(M);
  }
  /** While the player is looking at the tactical map, their aircraft circles safely on its own. */
  /** While the player commands from the map, their aircraft holds over the home airfield under
      its flak cover. Enemy pilots and gunners leave an aircraft in that holding pattern alone. */
  const holding = (M, a) => a.isPlayer && (M.view !== "air" || !!a.autopilot);
  function autopilot(M, a) {
    const c = a.ctrl; c.fire = false; c.drop = false;
    const f = M.world.fields[a.team];
    const g = Math.max(M.world.heightAt(a.x, a.y), f.level);
    const ang = Math.atan2(a.y - f.y, a.x - f.x) + 0.6;
    steer(M, a, f.x + Math.cos(ang) * 60 * M.S, f.y + Math.sin(ang) * 60 * M.S, g + 90, { throttle: 0.6 });
  }
  function respawnAircraft(M, a) {
    const fresh = spawnAircraft(M, a.team, a.def, { isPlayer: a.isPlayer, role: a.role, name: a.name });
    const keep = { id: a.id, kills: a.kills, deaths: a.deaths || 0 };
    Object.assign(a, fresh, keep);
    M.aircraft.splice(M.aircraft.indexOf(fresh), 1);
    a.respawn = 0; a.alive = true; a.downT = 0; a.apx = null; a.apy = null;
    if (a.isPlayer) note(M, "New aircraft ready over the airfield.", "info");
  }
  function finish(M) {
    M.over = true;
    const win = M.strength.blue > M.strength.red || (M.strength.blue === M.strength.red && M.stats.objectives * 2 >= M.stats.objTotal);
    M.result = Object.assign({ id: M.id, map: M.map.id, ac: M.playerDef.id, win, secs: Math.round(M.t), reason: M.strength.red <= 0 ? "Enemy strength broken" : M.strength.blue <= 0 ? "Our strength was broken" : "Time is up" }, M.stats);
    if (win) M.result.score += 300;
    M.result.score = Math.round(M.result.score);
    M.result.flightSecs = Math.round(M.stats.flightSecs);
    note(M, win ? "Victory!" : "Defeat.", win ? "good" : "bad");
  }

  AGC.Sim = { create, step, command, deploy, order, spawnUnit, spawnAircraft, fly, fwd, visibleTo, finish, damageAircraft, damageUnit, startOp, MATCH_SECS, OP_NAMES, wrap };
  if (typeof module !== "undefined" && module.exports) module.exports = AGC.Sim;
})(typeof window !== "undefined" ? window : globalThis);
