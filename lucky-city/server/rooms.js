/* Lucky City · multiplayer server · rooms.js
   Rooms, the lobby and the match, independent of the transport (server.js feeds it messages; tests can too).

   Who decides what:
   - The server runs the battle simulation (sim.js): bullets, hits, damage, shoot-downs, ground units, capture
     points, map events, strength, the clock and the result. Scores come only from that record.
   - Each pilot's device flies its own aircraft (so steering feels instant) and reports where it is 20 times a
     second. The server checks every report against what that aircraft can do (speed, distance since the last
     report, map bounds, the ground) and refuses anything impossible, snapping the pilot back. */
"use strict";
const crypto = require("crypto");
const path = require("path");

const js = (f) => path.join(__dirname, "..", "js", f);
require(js("core.js"));
require(js("agc/data.js"));
require(js("agc/world.js"));
require(js("agc/sim.js"));
require(js("agc/net.js"));
const AGC = globalThis.LC.AGC;
const Sim = AGC.Sim, Net = AGC.Net, NET = Net.NET;

const now = () => Date.now();
const LOBBY_GRACE = 30e3, MATCH_GRACE = 90e3, EMPTY_ROOM = 60e3, COUNTDOWN = 5;
const MAPS = () => AGC.MAPS.map((m) => m.id);
const clampInt = (n, a, b, d) => (Number.isFinite(+n) ? Math.max(a, Math.min(b, Math.round(+n))) : d);

class Hub {
  constructor(opts) {
    opts = opts || {};
    this.rooms = new Map(); this.sessions = new Map(); this.worlds = {};
    this.maxRooms = opts.maxRooms || 200; this.log = opts.log || (() => {}); this.dev = !!opts.dev;
    this.ipCreates = new Map(); this.ipJoinFails = new Map();
    this.stats = { rooms: 0, matches: 0, bytesOut: 0, snaps: 0 };
  }
  /** Worlds are generated once per map and shared by every room (the server keeps only what the sim needs). */
  world(def) {
    if (!this.worlds[def.id]) {
      const w = AGC.World.generate(def);
      w.col = null; w.alb = null; w.mini = null; w.mat = null;
      this.worlds[def.id] = w;
    }
    return this.worlds[def.id];
  }
  pregenerate() { AGC.MAPS.forEach((m) => this.world(m)); }

  /* ---------- connections ---------- */
  /** A new connection says hello: resume a session (reconnect) or start a fresh one. */
  hello(conn, msg, ip) {
    let p = msg && typeof msg.sid === "string" ? this.sessions.get(msg.sid) : null;
    if (p && p.conn && p.conn !== conn) { p.conn.kick("Signed in from another tab."); }
    if (!p) {
      const sid = crypto.randomBytes(18).toString("hex");
      p = { pid: "p" + crypto.randomBytes(5).toString("hex"), sid, name: Net.cleanName(msg && msg.name) || Net.genName(), conn: null, room: null, team: "blue", ac: "kestrel", look: null, ready: false, field: null, lvl: 0, ping: 0, lostAt: 0, ip, badJoins: 0, joinLockUntil: 0, creates: [], fixT: 0, bad: 0, poseT: 0 };
      this.sessions.set(sid, p);
    } else if (msg && msg.name) { const n = Net.cleanName(msg.name); if (n && !p.room) p.name = n; }
    p.conn = conn; p.lostAt = 0; p.ip = ip;
    p.lvl = clampInt(msg && msg.lvl, 0, 10, 0);
    conn.player = p;
    this.send(p, { t: "welcome", pid: p.pid, sid: p.sid, name: p.name, v: NET.VERSION, maps: AGC.MAPS.map((m) => ({ id: m.id, name: m.name, size: m.size || 1024 })) });
    const room = p.room && this.rooms.get(p.room);
    if (room) {
      const a = room.match && room.match.M.aircraft.find((x) => x.pid === p.pid);
      if (a && !a.left) a.lost = false;
      this.sendRoom(room);
      if (room.state === "playing") this.sendStart(room, p, true);
    }
    return p;
  }
  disconnect(conn) {
    const p = conn.player; if (!p || p.conn !== conn) return;
    p.conn = null; p.lostAt = now();
    const room = p.room && this.rooms.get(p.room);
    if (room) {
      const a = room.match && room.match.M.aircraft.find((x) => x.pid === p.pid);
      if (a) a.lost = true;
      if (room.host === p.pid) this.migrateHost(room);
      this.sendRoom(room);
    }
  }
  send(p, obj) { if (p && p.conn) { const s = typeof obj === "string" ? obj : JSON.stringify(obj); this.stats.bytesOut += s.length; p.conn.send(s); } }
  err(p, msg, code) { this.send(p, { t: "err", msg, code: code || null }); }

  /* ---------- messages ---------- */
  handle(p, msg) {
    if (!msg || typeof msg.t !== "string") return;
    const room = p.room ? this.rooms.get(p.room) : null;
    switch (msg.t) {
      case "list": return this.send(p, { t: "rooms", list: this.publicRooms() });
      case "create": return this.create(p, msg);
      case "join": return this.join(p, msg.code);
      case "leave": return this.leave(p, "left");
      case "ping": p.ping = clampInt(msg.rtt, 0, 9999, 0); return this.send(p, { t: "pong", c: msg.c, s: room && room.match ? room.match.M.t : 0 });
      case "name": { if (room) return this.err(p, "Change your name before joining a room."); const n = Net.cleanName(msg.name); if (!n) return this.err(p, "That name can't be used. Use 2–16 letters or numbers."); p.name = n; return this.send(p, { t: "welcome", pid: p.pid, sid: p.sid, name: p.name, v: NET.VERSION }); }
      default: break;
    }
    if (!room) return;
    switch (msg.t) {
      case "me": return this.setMe(room, p, msg);
      case "host": return this.hostSet(room, p, msg);
      case "kick": return this.kick(room, p, msg.pid);
      case "move": return this.move(room, p, msg.pid, msg.team);
      case "start": return this.start(room, p, !!msg.force);
      case "cancel": return this.cancel(room, p);
      case "p": return this.pose(room, p, msg.p);
      case "field": return this.chooseField(room, p, msg.key);
      default: return undefined;
    }
  }

  /* ---------- rooms ---------- */
  code() {
    for (let k = 0; k < 50; k++) {
      const b = crypto.randomBytes(NET.CODE_LEN);
      const c = Array.from(b, (x) => NET.CODE_CHARS[x % NET.CODE_CHARS.length]).join("");
      if (!this.rooms.has(c)) return c;
    }
    return null;
  }
  create(p, msg) {
    if (p.room) this.leave(p, "left");
    const t = now();
    p.creates = p.creates.filter((x) => t - x < 60e3);
    const ipc = (this.ipCreates.get(p.ip) || []).filter((x) => t - x < 600e3);
    if (p.creates.length >= 5 || ipc.length >= 40) return this.err(p, "Too many rooms created. Wait a minute and try again.", "rate");
    if (this.rooms.size >= this.maxRooms) return this.err(p, "The server is full right now. Try again soon.", "full");
    const code = this.code(); if (!code) return this.err(p, "Couldn't make a room code. Try again.");
    p.creates.push(t); ipc.push(t); this.ipCreates.set(p.ip, ipc);
    const map = MAPS().includes(msg.map) ? msg.map : "frontier";
    const room = {
      code, pub: !!msg.pub, host: p.pid, players: new Map(), state: "lobby", map, len: NET.LENGTHS.includes(+msg.len) || (this.dev && +msg.len >= 20 && +msg.len <= 900) ? Math.round(+msg.len) : 600,
      bots: NET.BOTS.includes(+msg.bots) ? +msg.bots : 2, max: clampInt(msg.max, 2, NET.MAX_PLAYERS_CAP, NET.MAX_PLAYERS), locked: false,
      created: t, emptyAt: 0, cdEnd: 0, match: null, mid: 0, name: p.name + "'s room",
    };
    this.rooms.set(code, room); this.stats.rooms++;
    this.addToRoom(room, p);
    this.log("room " + code + " created (" + (room.pub ? "public" : "private") + ")");
  }
  join(p, rawCode) {
    const t = now();
    if (t < p.joinLockUntil) return this.err(p, "Too many wrong codes. Wait a few seconds.", "rate");
    const code = Net.normCode(rawCode);
    const room = Net.validCode(code) ? this.rooms.get(code) : null;
    if (!room) {
      p.badJoins++;
      const ipf = (this.ipJoinFails.get(p.ip) || []).filter((x) => t - x < 600e3); ipf.push(t); this.ipJoinFails.set(p.ip, ipf);
      if (p.badJoins >= 8 || ipf.length > 150) { p.joinLockUntil = t + 30e3; p.badJoins = 0; }
      return this.err(p, "No room with that code. Check it with whoever made the room.", "nocode");
    }
    if (room.players.has(p.pid)) return this.sendRoom(room);
    if (room.locked) return this.err(p, "That room is locked by its host.", "locked");
    if (room.players.size >= room.max) return this.err(p, "That room is full.", "full");
    if (p.room) this.leave(p, "left");
    p.badJoins = 0;
    this.addToRoom(room, p);
  }
  addToRoom(room, p) {
    const n = (t) => [...room.players.values()].filter((x) => x.team === t).length;
    p.room = room.code; p.team = n("blue") <= n("red") ? "blue" : "red"; p.ready = false; p.field = p.team;
    if (!AGC.aircraft(p.ac) || AGC.aircraft(p.ac).id !== p.ac) p.ac = "kestrel";
    room.players.set(p.pid, p); room.emptyAt = 0;
    if (room.state === "playing" && room.match) {
      Sim.addPilot(room.match.M, { pid: p.pid, name: p.name, team: p.team, def: AGC.aircraft(p.ac), field: p.field, look: p.look });
      room.match.M.feed.push({ t: room.match.M.t, text: p.name + " joined " + (p.team === "blue" ? "Blue" : "Red") + ".", team: p.team });
      this.sendRoom(room);
      this.sendStart(room, p, false);
      return;
    }
    this.sendRoom(room);
  }
  leave(p, why) {
    const room = p.room && this.rooms.get(p.room); if (!room) { p.room = null; return; }
    room.players.delete(p.pid); p.room = null; p.ready = false;
    if (room.match) {
      const a = room.match.M.aircraft.find((x) => x.pid === p.pid);
      if (a) { a.left = true; a.alive = false; a.lost = true; room.match.M.feed.push({ t: room.match.M.t, text: a.name + " left the battle.", team: a.team === "blue" ? "red" : "blue" }); }
    }
    this.send(p, { t: "left", why });
    if (room.host === p.pid) this.migrateHost(room);
    if (!room.players.size) { this.closeRoom(room); return; }
    this.sendRoom(room);
  }
  migrateHost(room) {
    const next = [...room.players.values()].find((x) => x.conn) || [...room.players.values()][0];
    if (next && next.pid !== room.host) { room.host = next.pid; room.name = next.name + "'s room"; }
  }
  closeRoom(room) {
    this.rooms.delete(room.code);
    room.players.forEach((x) => { x.room = null; this.send(x, { t: "left", why: "closed" }); });
    this.log("room " + room.code + " closed");
  }
  publicRooms() {
    return [...this.rooms.values()].filter((r) => r.pub && !r.locked && r.players.size < r.max).slice(0, 50)
      .map((r) => ({ code: r.code, name: r.name, n: r.players.size, max: r.max, map: r.map, state: r.state }));
  }
  roomView(room) {
    return {
      t: "room", code: room.code, pub: room.pub, host: room.host, state: room.state, map: room.map, len: room.len, bots: room.bots, max: room.max, locked: room.locked, name: room.name,
      cd: room.state === "countdown" ? Math.max(0, (room.cdEnd - now()) / 1000) : 0, mid: room.mid,
      players: [...room.players.values()].map((x) => ({ pid: x.pid, name: x.name, team: x.team, ac: x.ac, ready: x.ready || x.pid === room.host, conn: !!x.conn, lvl: x.lvl, field: x.field, ping: x.ping, look: x.look })),
    };
  }
  sendRoom(room) { const s = JSON.stringify(this.roomView(room)); room.players.forEach((x) => this.send(x, s)); }

  /* ---------- lobby choices ---------- */
  setMe(room, p, msg) {
    let changed = false;
    if (msg.team === "blue" || msg.team === "red") {
      if (room.state === "playing" || room.state === "countdown") return this.err(p, "Teams are fixed once the battle starts.");
      const n = (t) => [...room.players.values()].filter((x) => x.team === t && x !== p).length;
      const other = msg.team === "blue" ? "red" : "blue";
      if (msg.team !== p.team && n(msg.team) > n(other) + 1) return this.err(p, "That team is already bigger. Keep the sides even.");
      if (msg.team !== p.team) { p.team = msg.team; p.field = p.team; changed = true; }
    }
    if (typeof msg.ac === "string" && AGC.AIRCRAFT.some((x) => x.id === msg.ac) && room.state !== "playing") { p.ac = msg.ac; changed = true; }
    if (msg.look && typeof msg.look === "object") {
      const paint = AGC.PAINTS.find((x) => x.id === msg.look.paint), em = AGC.EMBLEMS.find((x) => x.id === msg.look.emblem);
      p.look = { paint: paint ? paint.id : "field", emblem: em ? em.id : "star" }; changed = true;
    }
    if (typeof msg.ready === "boolean" && room.state !== "playing") { p.ready = msg.ready; changed = true; }
    if (typeof msg.field === "string") { this.chooseField(room, p, msg.field); changed = true; }
    if (changed) this.sendRoom(room);
  }
  chooseField(room, p, key) {
    const def = AGC.mapDef(room.map), w = this.world(def), f = w.fields[key];
    if (!f || f.team !== p.team) return;
    p.field = key;
    const a = room.match && room.match.M.aircraft.find((x) => x.pid === p.pid);
    if (a) a.spawnField = key;
  }
  hostSet(room, p, msg) {
    if (room.host !== p.pid) return this.err(p, "Only the host can change the room settings.");
    if (room.state === "playing" || room.state === "countdown") return this.err(p, "Settings are locked during the battle.");
    if (MAPS().includes(msg.map)) { room.map = msg.map; room.players.forEach((x) => { x.field = x.team; }); }
    if (NET.LENGTHS.includes(+msg.len)) room.len = +msg.len; else if (this.dev && +msg.len >= 20 && +msg.len <= 900) room.len = Math.round(+msg.len);
    if (NET.BOTS.includes(+msg.bots)) room.bots = +msg.bots;
    if (typeof msg.pub === "boolean") room.pub = msg.pub;
    if (typeof msg.locked === "boolean") room.locked = msg.locked;
    if (msg.max != null) room.max = clampInt(msg.max, Math.max(2, room.players.size), NET.MAX_PLAYERS_CAP, room.max);
    this.sendRoom(room);
  }
  kick(room, p, pid) {
    if (room.host !== p.pid || pid === p.pid) return;
    const x = room.players.get(pid); if (!x) return;
    this.leave(x, "kicked");
  }
  move(room, p, pid, team) {
    if (room.host !== p.pid || (team !== "blue" && team !== "red") || room.state === "playing" || room.state === "countdown") return;
    const x = room.players.get(pid); if (!x) return;
    x.team = team; x.field = team; this.sendRoom(room);
  }
  start(room, p, force) {
    if (room.host !== p.pid) return this.err(p, "Only the host can start the battle.");
    if (room.state !== "lobby" && room.state !== "ended") return;
    const notReady = [...room.players.values()].filter((x) => x.pid !== room.host && x.conn && !x.ready);
    if (notReady.length && !force) return this.err(p, notReady.length + " pilot" + (notReady.length > 1 ? "s aren't" : " isn't") + " ready yet.", "notready");
    room.state = "countdown"; room.cdEnd = now() + COUNTDOWN * 1000;
    this.sendRoom(room);
  }
  cancel(room, p) {
    if (room.host !== p.pid || room.state !== "countdown") return;
    room.state = "lobby"; room.cdEnd = 0; this.sendRoom(room);
  }

  /* ---------- the match ---------- */
  begin(room) {
    const def = AGC.mapDef(room.map), world = this.world(def);
    room.mid = (room.mid || 0) + 1;
    const seed = crypto.randomBytes(4).readUInt32LE(0) >>> 0;
    const players = [...room.players.values()].map((x) => ({ pid: x.pid, name: x.name, team: x.team, def: AGC.aircraft(x.ac), field: world.fields[x.field] && world.fields[x.field].team === x.team ? x.field : x.team, look: x.look }));
    const half = Math.floor(room.bots / 2), bots = { blue: room.bots ? Math.max(1, room.bots - half) : 0, red: room.bots ? Math.max(1, room.bots - half) : 0 };
    const M = Sim.createMP({ world, map: def, seed, timeLimit: room.len, players, bots, id: room.mid });
    room.match = { M, tick: 0, acc: 0, sentFx: new WeakSet(), sentShots: new WeakSet(), sentFeed: new WeakSet(), sentNotes: new WeakSet(), known: new Set() };
    room.state = "playing"; this.stats.matches++;
    room.players.forEach((x) => { x.ready = false; this.sendStart(room, x, false); });
    this.sendRoom(room);
    this.log("room " + room.code + " battle " + room.mid + " on " + def.id + " with " + players.length + " pilots");
  }
  roster(M) { return M.aircraft.map((a) => ({ id: a.id, pid: a.pid, name: a.name, team: a.team, ac: a.def.id, human: !!a.human, look: a.look || null, role: a.role })); }
  sendStart(room, p, resume) {
    const M = room.match.M, a = M.aircraft.find((x) => x.pid === p.pid);
    this.send(p, {
      t: "start", resume: !!resume, mid: room.mid, map: room.map, seed: M.seed, len: M.timeLimit, now: M.t,
      you: a ? a.id : null, team: p.team, roster: this.roster(M),
      points: M.points.map((x) => ({ id: x.id, kind: x.kind, x: x.x, y: x.y, r: x.r })),
      me: a ? { x: a.x, y: a.y, z: a.z, yaw: a.yaw, pitch: a.pitch, roll: a.roll, speed: a.speed, thr: a.throttle } : null,
      fields: Object.values(M.world.fields).map((f) => ({ key: f.key, team: f.team, name: f.name, x: f.x, y: f.y })),
    });
  }
  pose(room, p, arr) {
    if (!room.match || !Array.isArray(arr) || arr.length < 10) return;
    const M = room.match.M, a = M.aircraft.find((x) => x.pid === p.pid);
    if (!a || !a.alive || a.downT) return;
    // back from a hidden tab or a reconnect: take the controls back from the autopilot (the first report is
    // checked against where the autopilot left the aircraft, so the pilot gets a fix and carries on from there)
    if (a.lost && !a.left) { a.lost = false; a.netT = 0; a.netAt = null; p.poseCt = 0; }
    const ct = +arr[9], cdt = p.poseCt ? (ct - p.poseCt) / 1000 : 0; p.poseCt = ct;
    const ok = Sim.netPose(M, a, { x: +arr[0], y: +arr[1], z: +arr[2], yaw: +arr[3], pitch: +arr[4], roll: +arr[5], speed: +arr[6], thr: +arr[7], fire: (arr[8] & 1) === 1, drop: (arr[8] & 2) === 2 }, cdt);
    if (!ok) {
      p.bad++;
      const t = now();
      if (t - p.fixT > 250) { p.fixT = t; this.send(p, { t: "fix", x: a.x, y: a.y, z: a.z, yaw: a.yaw, pitch: a.pitch, roll: a.roll, speed: a.speed }); }
    }
  }
  /** Advance every room: countdowns, battles (fixed 1/30 s steps), snapshots, and clean-up. */
  tick(dtReal) {
    const t = now();
    for (const room of this.rooms.values()) {
      if (room.state === "countdown" && t >= room.cdEnd) this.begin(room);
      if (room.state === "playing" && room.match) this.stepMatch(room, dtReal);
      // pilots who don't come back in time leave the room
      room.players.forEach((x) => { if (!x.conn && x.lostAt && t - x.lostAt > (room.state === "playing" ? MATCH_GRACE : LOBBY_GRACE)) { this.leave(x, "timeout"); this.sessions.delete(x.sid); } });
      if (this.rooms.has(room.code) && ![...room.players.values()].some((x) => x.conn)) {
        room.emptyAt = room.emptyAt || t;
        if (t - room.emptyAt > EMPTY_ROOM) this.closeRoom(room);
      } else room.emptyAt = 0;
    }
    // forget sessions that left everything long ago
    for (const [sid, x] of this.sessions) if (!x.conn && !x.room && x.lostAt && t - x.lostAt > 600e3) this.sessions.delete(sid);
  }
  stepMatch(room, dtReal) {
    const m = room.match, M = m.M, step = 1 / NET.TICK;
    // a pilot whose device stops reporting (hidden tab, frozen page) hands their aircraft to the autopilot
    M.aircraft.forEach((a) => { if (a.human && a.alive && !a.downT && !a.lost && M.t - (a.netT || 0) > 2.5) a.lost = true; });
    m.acc = Math.min(m.acc + dtReal, 0.25);
    while (m.acc >= step && !M.over) {
      Sim.step(M, step); m.acc -= step; m.tick++;
      if (m.tick % NET.SNAP_EVERY === 0) this.snapshot(room, m.tick % NET.UNITS_EVERY === 0);
    }
    if (M.over) this.end(room);
  }
  snapshot(room, full) {
    const m = room.match, M = m.M;
    const body = { t: "s", tm: Math.round(M.t * 1000) / 1000, a: M.aircraft.filter((a) => a.alive || a.downT).map(Net.encAircraft), str: [Math.round(M.strength.blue), Math.round(M.strength.red)] };
    if (full) {
      body.u = M.units.filter((u) => u.alive || M.t - u.deadT < 3).map((u) => Net.encUnit(u, M.t));
      body.pt = M.points.map(Net.encPoint);
      body.ev = Net.encEvent(M.event);
      body.cp = [Math.round(M.cp.blue), Math.round(M.cp.red)];
    }
    // things that happened since the last snapshot
    const fx = M.fx.filter((f) => !m.sentFx.has(f) && f.kind !== "smoke" && f.kind !== "dust"); fx.forEach((f) => m.sentFx.add(f));
    if (fx.length) body.fx = fx.slice(-40).map(Net.encFx);
    const sh = M.shots.filter((s) => (s.kind === "rocket" || s.kind === "bomb") && !m.sentShots.has(s)); sh.forEach((s) => m.sentShots.add(s));
    if (sh.length) body.sh = sh.map((s) => [s.kind === "rocket" ? 0 : 1, +s.x.toFixed(1), +s.y.toFixed(1), +s.z.toFixed(1), +s.vx.toFixed(1), +s.vy.toFixed(1), +s.vz.toFixed(1), s.team === "blue" ? 0 : 1, s.g, s.owner ? s.owner.id : 0]);
    const fd = M.feed.filter((f) => !m.sentFeed.has(f)); fd.forEach((f) => m.sentFeed.add(f));
    if (fd.length) body.fd = fd.map((f) => [f.text, f.team]);
    const nt = M.notes.filter((n) => !m.sentNotes.has(n)); nt.forEach((n) => m.sentNotes.add(n));
    if (nt.length) body.nt = nt.map((n) => [n.text, n.kind]);
    // a roster entry for any aircraft the clients haven't heard of
    const fresh = M.aircraft.filter((a) => !m.known.has(a.id)); fresh.forEach((a) => m.known.add(a.id));
    if (fresh.length && m.tick > NET.SNAP_EVERY) body.ro = this.roster({ aircraft: fresh });
    // the scoreboard, every two seconds
    if (m.tick % (NET.TICK * 2) === 0) body.sc = M.aircraft.map((a) => [a.id, a.st ? a.st.kills : a.kills, a.st ? a.st.deaths : a.deaths || 0, a.st ? a.st.score : 0]);
    const common = JSON.stringify(body).slice(0, -1);
    this.stats.snaps++;
    room.players.forEach((x) => {
      if (!x.conn) return;
      // on a slow link, skip a snapshot rather than queue them up (the next one supersedes it)
      if (x.conn.backlog > 256 * 1024 && !full) return;
      const a = M.aircraft.find((q) => q.pid === x.pid);
      const y = a ? [a.id, Math.round(a.hp), a.ord, Math.round(a.heat * 100) / 100, a.over ? 1 : 0, !a.alive && !a.left ? Math.max(0, Math.round(((a.respawn || M.t + 5) - M.t) * 10) / 10) : -1, a.st.kills, a.st.deaths, a.st.groundKills, a.st.captures, a.st.score, a.spawnField, a.life || 0, a.st.hits] : null;
      this.send(x, common + ',"y":' + JSON.stringify(y) + "}");
    });
  }
  end(room) {
    const M = room.match.M;
    const msg = JSON.stringify({ t: "end", mid: room.mid, result: M.result, roster: this.roster(M) });
    room.players.forEach((x) => this.send(x, msg));
    room.state = "ended"; room.match = null;
    room.players.forEach((x) => { x.ready = false; });
    this.sendRoom(room);
    this.log("room " + room.code + " battle " + room.mid + " ended: " + M.result.winner);
  }
}

module.exports = { Hub, AGC, NET };
