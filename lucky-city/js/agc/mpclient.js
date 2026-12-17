/* Lucky City · Air & Ground Command · mpclient.js
   The multiplayer client.
   - Conn: the WebSocket link to the game server, with a session token kept for this browser tab so a dropped
     connection (school Wi-Fi) rejoins the same seat automatically.
   - NetMatch: the battle as this device sees it. It has the same shape as a sim match, so the renderers and
     the HUD draw it unchanged. Your own aircraft is flown here (instant controls) and reported to the server
     20 times a second; everyone else is drawn a little in the past (Net.INTERP) and smoothly interpolated
     between the server's snapshots. Damage, kills, captures, scores and the result all come from the server. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const AGC = (LC.AGC = LC.AGC || {});
  const Net = AGC.Net, NET = Net.NET, Sim = AGC.Sim;
  const SID_KEY = "lc-mp-sid", ADDR_KEY = "lc-mp-server";
  // A hosted build (for example on GitHub Pages) can name its class server here, e.g. "wss://game.example.org/mp".
  // Leave it empty to use the server that served the page, or one the player types in.
  AGC.MP_SERVER = AGC.MP_SERVER || "";

  /* ================= Finding the server ================= */
  const store = (k, v) => { try { if (v === undefined) return root.localStorage.getItem(k) || ""; if (v) root.localStorage.setItem(k, v); else root.localStorage.removeItem(k); } catch (e) { /* storage blocked */ } return ""; };
  const sidGet = () => { try { return root.sessionStorage.getItem(SID_KEY) || ""; } catch (e) { return ""; } };
  const sidSet = (v) => { try { root.sessionStorage.setItem(SID_KEY, v); } catch (e) { /* storage blocked */ } };
  /** "host:port", "http(s)://host" or "ws(s)://host/mp" → a WebSocket URL ending in /mp. */
  function wsUrl(addr) {
    let s = String(addr || "").trim(); if (!s) return null;
    if (!/^[a-z]+:\/\//i.test(s)) s = (root.location && root.location.protocol === "https:" ? "wss://" : "ws://") + s;
    s = s.replace(/^http(s?):/i, "ws$1:");
    try { const u = new URL(s); if (!/^wss?:$/.test(u.protocol)) return null; if (!u.pathname || u.pathname === "/") u.pathname = "/mp"; return u.toString(); } catch (e) { return null; }
  }
  /** A server the player typed in, else the server this page came from (when server.js serves the game), else
      the default in AGC.MP_SERVER (set this for a hosted build, e.g. "wss://your-server.example/mp"). */
  async function findServer() {
    const saved = store(ADDR_KEY);
    if (saved && wsUrl(saved)) return { url: wsUrl(saved), how: "saved", addr: saved };
    const loc = root.location;
    if (loc && /^https?:$/.test(loc.protocol)) {
      try {
        const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 2500);
        const r = await fetch("/mp-info", { cache: "no-store", signal: ctl.signal });
        clearTimeout(tm);
        if (r.ok) { const j = await r.json(); if (j && j.mp) return { url: (loc.protocol === "https:" ? "wss://" : "ws://") + loc.host + "/mp", how: "page", addr: loc.host }; }
      } catch (e) { /* no server here */ }
    }
    if (AGC.MP_SERVER && wsUrl(AGC.MP_SERVER)) return { url: wsUrl(AGC.MP_SERVER), how: "default", addr: AGC.MP_SERVER };
    return { url: null, how: "none", addr: "" };
  }

  /* ================= The connection ================= */
  class Conn {
    constructor() { this.ws = null; this.h = {}; this.state = "idle"; this.rtt = 0; this.tries = 0; this.url = null; this.me = null; this.closed = true; this.pingT = 0; this.retryT = 0; this.helloInfo = () => ({}); }
    on(t, fn) { (this.h[t] = this.h[t] || []).push(fn); return () => { this.h[t] = (this.h[t] || []).filter((f) => f !== fn); }; }
    emit(t, m) { (this.h[t] || []).slice().forEach((f) => { try { f(m); } catch (e) { if (root.console) console.error(e); } }); }
    connect(url, helloInfo) { this.url = url; if (helloInfo) this.helloInfo = helloInfo; this.closed = false; this.tries = 0; this.open(); }
    open() {
      clearTimeout(this.retryT);
      this.setState(this.tries ? "reconnecting" : "connecting");
      let ws;
      try { ws = new WebSocket(this.url); } catch (e) { this.fail(); return; }
      this.ws = ws;
      ws.onopen = () => {
        this.tries = 0;
        ws.send(JSON.stringify(Object.assign({ t: "hello", v: NET.VERSION, sid: sidGet() }, this.helloInfo())));
        this.setState("open"); this.startPing();
      };
      ws.onmessage = (e) => {
        if (typeof e.data !== "string" || e.data.length > 2e6) return;
        let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (!m || typeof m.t !== "string") return;
        if (m.t === "welcome") { if (m.sid) sidSet(m.sid); this.me = Object.assign(this.me || {}, m); }
        if (m.t === "pong") { const r = performance.now() - m.c; if (r >= 0 && r < 1e4) this.rtt = this.rtt ? this.rtt * 0.7 + r * 0.3 : r; }
        if (m.t === "err" && m.code === "kicked") this.closed = true;
        this.emit(m.t, m);
      };
      ws.onclose = (e) => {
        if (this.ws !== ws) return;
        this.ws = null; this.stopPing();
        if (this.closed || (e && e.code === 4000)) { this.closed = true; this.setState("closed"); return; }
        this.fail();
      };
      ws.onerror = () => { /* onclose follows */ };
    }
    fail() {
      this.tries++; this.setState("reconnecting");
      this.retryT = setTimeout(() => this.open(), Math.min(8000, 500 * Math.pow(1.6, this.tries - 1)));
    }
    setState(s) { if (this.state !== s) { this.state = s; this.emit("state", s); } }
    get online() { return this.state === "open"; }
    send(o) { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(o)); return true; } return false; }
    close() { this.closed = true; clearTimeout(this.retryT); this.stopPing(); const ws = this.ws; this.ws = null; if (ws) { try { ws.close(1000); } catch (e) { /* closed */ } } this.setState("closed"); }
    startPing() { this.stopPing(); const go = () => this.send({ t: "ping", c: performance.now(), rtt: Math.round(this.rtt) }); go(); this.pingT = setInterval(go, 2000); }
    stopPing() { clearInterval(this.pingT); }
  }

  /* ================= The battle on this device ================= */
  const lerp = (a, b, k) => a + (b - a) * k;
  const lerpAng = (a, b, k) => a + Sim.wrap(b - a) * k;
  const r2 = (n) => Math.round(n * 100) / 100;
  /** Every pilot in a room sees the same sky: the weather comes from the battle's seed. */
  function weatherFor(seed) { const r = ((seed * 2654435761) >>> 0) / 4294967296; return r < 0.3 ? "clear" : r < 0.72 ? "fair" : r < 0.87 ? "hazy" : "overcast"; }

  class NetMatch {
    constructor(conn, start, world) {
      const def = AGC.mapDef(start.map), N = world.N;
      this.conn = conn; this.byId = new Map(); this.units = new Map(); this.lastTm = start.now; this.poseAcc = 0; this.sendT = 0; this.sent = 0; this.mid = start.mid;
      this.M = {
        id: start.mid, map: def, world, N, S: N / (def.size || 1024), t: Math.max(0, start.now - NET.INTERP), rnd: Math.random, seed: start.seed, rank: 3, skill: 0.62,
        mp: true, client: true, view: "air", team: start.team, aircraft: [], units: [], shots: [], fx: [], feed: [], notes: [], points: [],
        strength: { blue: 1000, red: 1000 }, cp: { blue: 0, red: 0 }, timeLimit: start.len, over: false, result: null,
        stats: { kills: 0, groundKills: 0, deaths: 0, captures: 0, objectives: 0, objTotal: 0, recon: 0, deployed: 0, flightSecs: 0, score: 0, hits: 0 },
        op: null, opIndex: -1, opPlan: [], opGap: 0, event: null, revealUntil: 0, player: null, lastHit: -9, flak: [], seq: 1, roster: [],
      };
      start.points.forEach((p) => this.M.points.push({ id: p.id, kind: p.kind, x: p.x, y: p.y, r: p.r, owner: null, prog: 0, contested: false }));
      this.fields = start.fields || [];
      this.roster(start.roster);
      this.begin(start);
    }
    /** (Re)take the controls: at the start, and after a reconnect (the server sends where the aircraft is now). */
    begin(start) {
      const me = this.byId.get(start.you);
      this.M.player = me || this.M.player;
      if (!me) return;
      me.isPlayer = true;
      if (start.me) this.snapTo(me, start.me);
      me.alive = !!start.me; me.downT = 0; me.crashed = false; me.predict = !!start.me;
    }
    roster(list) {
      (list || []).forEach((r) => {
        let a = this.byId.get(r.id);
        const def = AGC.aircraft(r.ac) || AGC.AIRCRAFT[0];
        if (!a) {
          a = {
            id: r.id, team: r.team, def, isPlayer: false, human: !!r.human, pid: r.pid || null, role: r.role || "fighter", name: r.name, look: r.look || null,
            x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, speed: def.cruise, throttle: 0.7, vx: 0, vy: 0, vz: 0, agl: 50,
            hp: def.hp, alive: false, downT: 0, respawn: 0, gunCd: 0, heat: 0, over: false, ord: def.ord.count, ordT: 0, ordCd: 0, outT: 0, stall: false,
            ctrl: { pitch: 0, roll: 0, yaw: 0, throttle: 0.7, fire: false, drop: false }, hitT: -9, kills: 0, deaths: 0, zones: { engine: 0, wingL: 0, wingR: 0, tail: 0 },
            buf: [], gunAcc: 0, life: null,
          };
          this.byId.set(r.id, a); this.M.aircraft.push(a);
        } else { a.name = r.name; a.look = r.look || a.look; a.team = r.team; a.human = !!r.human; }
        this.M.roster = this.M.aircraft;
      });
    }
    snapTo(a, p) {
      a.x = p.x; a.y = p.y; a.z = p.z; a.yaw = p.yaw; a.pitch = p.pitch; a.roll = p.roll; a.speed = p.speed;
      if (p.thr != null) { a.throttle = p.thr; a.ctrl.throttle = p.thr; }
      a.vx = Math.cos(a.pitch) * Math.cos(a.yaw) * a.speed; a.vy = Math.cos(a.pitch) * Math.sin(a.yaw) * a.speed; a.vz = Math.sin(a.pitch) * a.speed;
      a.agl = a.z - this.M.world.heightAt(a.x, a.y);
    }

    /* ---------- messages from the server ---------- */
    snapshot(s) {
      const M = this.M, me = M.player;
      if (s.ro) this.roster(s.ro);
      if (typeof s.tm === "number") this.lastTm = Math.max(this.lastTm, s.tm);
      const seen = new Set();
      (s.a || []).forEach((e) => {
        const d = Net.decAircraft(e), a = this.byId.get(d.id); if (!a) return;
        seen.add(a.id);
        a.buf.push({ t: s.tm, x: d.x, y: d.y, z: d.z, yaw: d.yaw, pitch: d.pitch, roll: d.roll, speed: d.speed, thr: d.thr, fire: d.fire });
        if (a.buf.length > 12) a.buf.shift();
        const hp = (d.hpPct / 100) * a.def.hp;
        if (a !== me) { if (hp < a.hp - 0.5 && a.alive) a.hitT = M.t; a.hp = hp; }
        if (d.down && !a.downT) a.downT = M.t; else if (!d.down) a.downT = 0;
        if (!a.alive && d.alive && !d.down && a !== me) { a.buf = a.buf.slice(-1); this.place(a, a.buf[0]); }
        a.alive = d.alive; a.lost = d.lost; a.stall = d.stall;
      });
      M.aircraft.forEach((a) => { if (!seen.has(a.id)) { a.alive = false; a.downT = 0; } });
      if (s.str) { M.strength.blue = s.str[0]; M.strength.red = s.str[1]; }
      if (s.u) this.unitsIn(s.u);
      if (s.pt) s.pt.forEach((e, i) => { const p = M.points[i]; if (!p) return; const d = Net.decPoint(e); p.owner = d.owner; p.prog = d.prog; p.contested = d.contested; });
      if ("ev" in s) M.event = s.ev;
      if (s.cp) { M.cp.blue = s.cp[0]; M.cp.red = s.cp[1]; }
      if (s.fx) s.fx.forEach((e) => { const f = Net.decFx(e); f.t = M.t; if (f.kind === "chute") f.vz = -1.2; if (M.fx.length > 260) M.fx.shift(); M.fx.push(f); });
      if (s.sh) s.sh.forEach((e) => {
        if (me && e[9] === me.id) return; // our own rockets are already flying here
        M.shots.push({ kind: e[0] ? "bomb" : "rocket", x: e[1], y: e[2], z: e[3], vx: e[4], vy: e[5], vz: e[6], team: e[7] ? "red" : "blue", g: e[8] || 0, life: e[0] ? 20 : 4, t: 0, owner: null });
      });
      if (s.fd) s.fd.forEach((f) => { M.feed.push({ t: M.t, text: f[0], team: f[1] }); if (M.feed.length > 8) M.feed.shift(); });
      if (s.nt) s.nt.forEach((n) => { M.notes.push({ t: M.t, text: n[0], kind: n[1] }); if (M.notes.length > 30) M.notes.shift(); });
      if (s.sc) s.sc.forEach((e) => { const a = this.byId.get(e[0]); if (a) { a.kills = e[1]; a.deaths = e[2]; a.score = e[3]; } });
      if (s.y && me) this.own(s.y, seen);
    }
    /** Our own aircraft's record: health, ammunition, respawn timer and battle statistics. */
    own(y, seen) {
      const M = this.M, me = M.player;
      const [, hp, ord, , over, respawnLeft, kills, deaths, groundKills, captures, score, spawnField, life, hits] = y;
      if (hp < me.hp - 0.5 && me.alive && !me.downT) me.hitT = M.t;
      me.hp = hp; me.ord = ord; if (over) me.over = true;
      me.respawn = respawnLeft >= 0 ? M.t + respawnLeft : 0;
      me.spawnField = spawnField;
      if (hits > M.stats.hits) M.lastHit = M.t;
      Object.assign(M.stats, { kills, deaths, groundKills, captures, score, hits });
      me.kills = kills; me.deaths = deaths;
      // a new aircraft: take it over from the server's position
      if (me.life == null) me.life = life;
      else if (life !== me.life) { me.life = life; me.crashed = false; me.predict = false; me.wantSnap = true; me.zones = { engine: 0, wingL: 0, wingR: 0, tail: 0 }; me.heat = 0; me.over = false; }
      const last = me.buf[me.buf.length - 1];
      if (me.wantSnap && seen.has(me.id) && me.alive && !me.downT && last) {
        me.wantSnap = false; me.predict = true; this.snapTo(me, last); me.buf = [];
      }
      if (me.downT || !me.alive) me.predict = false;
    }
    unitsIn(list) {
      const M = this.M, seen = new Set();
      list.forEach((e) => {
        const d = Net.decUnit(e); seen.add(d.id);
        let u = this.units.get(d.id);
        if (!u) {
          const def = AGC.unitDef(d.cls) || AGC.UNITS[0];
          u = { id: d.id, team: d.team, cls: d.cls, def, x: d.x, y: d.y, tx: d.x, ty: d.y, hp: d.hpPct, maxHp: 100, alive: d.alive, deadT: 0, heading: d.heading, th: d.heading,
            order: { type: "advance", x: d.x, y: d.y }, path: [], seenT: 0, redSeenT: 0, firing: -9, target: null, flash: -9, sel: false, tag: d.tag, cd: 0, aaCd: 0 };
          this.units.set(d.id, u); M.units.push(u);
        }
        u.tx = d.x; u.ty = d.y; u.th = d.heading; u.hp = d.hpPct; u.tag = d.tag;
        if (u.alive && !d.alive) u.deadT = M.t;
        u.alive = d.alive;
        if (d.fired) { u.firing = M.t; u.target = true; }
      });
      M.units.forEach((u) => { if (!seen.has(u.id) && u.alive) { u.alive = false; u.deadT = M.t; } });
      M.units = M.units.filter((u) => { const keep = u.alive || M.t - u.deadT < 8; if (!keep) this.units.delete(u.id); return keep; });
    }
    fix(f) { const me = this.M.player; if (me && me.predict) this.snapTo(me, f); }
    end(msg) { this.M.over = true; this.M.result = msg.result; this.M.finalRoster = msg.roster; }

    /* ---------- every frame ---------- */
    update(dt) {
      const M = this.M, me = M.player;
      // the clock runs a little behind the newest snapshot, catching up gently when it drifts
      const target = this.lastTm - NET.INTERP;
      M.t += dt;
      const err = target - M.t;
      if (Math.abs(err) > 1) M.t = target; else M.t += err * Math.min(1, dt * 2);
      // our own aircraft
      if (me && me.predict && !M.over) {
        Sim.flyMove(M, me, dt);
        if (me.agl <= 0.8001) {
          // flew into the ground: tell the server (it decides), then wait for it
          me.predict = false; me.crashed = true; me.crashT = 0; this.sendPose(me, true);
        } else {
          Sim.flyWeapons(M, me, dt);
          M.stats.flightSecs += dt;
          this.poseAcc += dt;
          if (this.poseAcc >= 1 / NET.POSE_HZ) { this.poseAcc = Math.min(this.poseAcc - 1 / NET.POSE_HZ, 1 / NET.POSE_HZ); this.sendPose(me, false); }
        }
      }
      // a crash report the server didn't take (it was flying the aircraft on autopilot): carry on from where it is
      if (me && me.crashed && (me.crashT += dt) > 2 && me.alive && !me.downT && me.buf.length) { me.crashed = false; me.predict = true; this.snapTo(me, me.buf[me.buf.length - 1]); }
      // everyone else (and us while going down or waiting for a new aircraft)
      const rt = M.t;
      M.aircraft.forEach((a) => {
        if (a === me && me.predict) return;
        if (a === me && me.crashed) return;
        this.interp(a, rt);
        if (!a.alive || a === me) return;
        // gunfire you can see (the server decides what it hits)
        if (a.ctrl.fire && !a.downT) {
          a.gunAcc += dt * a.def.gun.rate * 0.5;
          while (a.gunAcc >= 1) { a.gunAcc -= 1; this.tracer(a); }
        } else a.gunAcc = 0;
        if ((a.downT && Math.random() < dt * 20) || (a.hp < a.def.hp * 0.4 && Math.random() < dt * 10)) this.fxAdd("smoke", a.x - a.vx * 0.1, a.y - a.vy * 0.1, a.z, a.downT ? 2.2 : 1.4, 2.4);
      });
      if (me && me.downT && Math.random() < dt * 20) this.fxAdd("smoke", me.x, me.y, me.z, 2.2, 2.6);
      // ground units glide to their reported positions
      const k = Math.min(1, dt * 5);
      M.units.forEach((u) => { if (!u.alive) return; u.x = lerp(u.x, u.tx, k); u.y = lerp(u.y, u.ty, k); u.heading = lerpAng(u.heading, u.th, k); });
      // shells in flight (for the eyes only: the server works out the hits)
      const w = M.world;
      for (let i = M.shots.length - 1; i >= 0; i--) {
        const s = M.shots[i];
        s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.g) s.vz -= s.g * dt;
        s.t = (s.t || 0) + dt; s.life -= dt;
        if (s.life <= 0 || s.z < w.heightAt(s.x, s.y)) M.shots.splice(i, 1);
      }
      if (M.shots.length > 500) M.shots.splice(0, M.shots.length - 500);
      for (let i = M.fx.length - 1; i >= 0; i--) if (M.t - M.fx[i].t > M.fx[i].life || M.t < M.fx[i].t - 2) M.fx.splice(i, 1);
    }
    fxAdd(kind, x, y, z, size, life) { const M = this.M; if (M.fx.length > 260) M.fx.shift(); M.fx.push({ kind, x, y, z, size, life, t: M.t }); }
    tracer(a) {
      const M = this.M, f = Sim.fwd(a), g = a.def.gun, sp = g.spread, v = a.speed + g.speed;
      const j = () => (Math.random() - 0.5) * sp;
      M.shots.push({ kind: "bullet", team: a.team, owner: a, x: a.x + f[0] * 2, y: a.y + f[1] * 2, z: a.z + f[2] * 2, vx: (f[0] + j()) * v, vy: (f[1] + j()) * v, vz: (f[2] + j()) * v, life: g.life, dmg: 0, t: 0 });
    }
    place(a, p) {
      if (!p) return;
      a.x = p.x; a.y = p.y; a.z = p.z; a.yaw = p.yaw; a.pitch = p.pitch; a.roll = p.roll; a.speed = p.speed; a.throttle = p.thr;
    }
    /** Where another aircraft was at time t, between the two snapshots around it (a short guess past the newest). */
    interp(a, t) {
      const b = a.buf; if (!b.length) return;
      let A = null, B = null;
      for (let i = b.length - 1; i >= 0; i--) if (b[i].t <= t) { A = b[i]; B = b[i + 1] || null; break; }
      let p;
      if (!A) p = b[0];
      else if (!B) {
        const e = Math.min(0.25, t - A.t), cp = Math.cos(A.pitch);
        p = { x: A.x + Math.cos(A.yaw) * cp * A.speed * e, y: A.y + Math.sin(A.yaw) * cp * A.speed * e, z: A.z + Math.sin(A.pitch) * A.speed * e, yaw: A.yaw, pitch: A.pitch, roll: A.roll, speed: A.speed, thr: A.thr, fire: A.fire };
      } else {
        const k = Math.max(0, Math.min(1, (t - A.t) / Math.max(1e-3, B.t - A.t)));
        p = { x: lerp(A.x, B.x, k), y: lerp(A.y, B.y, k), z: lerp(A.z, B.z, k), yaw: lerpAng(A.yaw, B.yaw, k), pitch: lerp(A.pitch, B.pitch, k), roll: lerpAng(A.roll, B.roll, k), speed: lerp(A.speed, B.speed, k), thr: lerp(A.thr, B.thr, k), fire: B.fire };
      }
      a.x = p.x; a.y = p.y; a.z = p.z; a.yaw = p.yaw; a.pitch = p.pitch; a.roll = p.roll; a.speed = p.speed; a.throttle = p.thr;
      a.vx = Math.cos(a.pitch) * Math.cos(a.yaw) * a.speed; a.vy = Math.cos(a.pitch) * Math.sin(a.yaw) * a.speed; a.vz = Math.sin(a.pitch) * a.speed;
      a.ctrl.fire = !!p.fire; a.ctrl.roll = Math.max(-1, Math.min(1, a.roll / (a.def.bank || 1))); a.ctrl.throttle = a.throttle;
      a.agl = a.z - this.M.world.heightAt(a.x, a.y);
    }
    sendPose(me, crashed) {
      const c = me.ctrl, z = crashed ? this.M.world.heightAt(me.x, me.y) + 0.2 : me.z;
      this.conn.send({ t: "p", p: [r2(me.x), r2(me.y), r2(z), r2(me.yaw), r2(me.pitch), r2(me.roll), r2(me.speed), r2(me.throttle), (c.fire ? 1 : 0) | (c.drop ? 2 : 0), Math.round(performance.now())] });
      this.sent++;
    }
  }

  AGC.MP = { Conn, NetMatch, findServer, wsUrl, weatherFor, savedServer: () => store(ADDR_KEY), saveServer: (v) => store(ADDR_KEY, v || null) };
})(typeof window !== "undefined" ? window : globalThis);
