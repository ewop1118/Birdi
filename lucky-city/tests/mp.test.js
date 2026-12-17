#!/usr/bin/env node
/* Lucky City · tests/mp.test.js
   Multiplayer: a real server on a spare port and real WebSocket clients (Node 22's built-in WebSocket), checking
   rooms, joining, ready-up, the battle, position checks, server-decided combat and scores, reconnection, room
   isolation, abuse limits, the match result and a classroom-sized load.
   Run: node lucky-city/tests/mp.test.js */
"use strict";
const assert = require("assert");
const path = require("path");
const { start } = require(path.join(__dirname, "..", "server", "server.js"));

if (typeof WebSocket === "undefined") { console.log("  skip multiplayer tests: this Node has no built-in WebSocket (use Node 22+)"); process.exit(0); }

let passed = 0, failed = 0;
async function test(name, fn) {
  try { await fn(); passed++; console.log("  ok  " + name); }
  catch (e) { failed++; console.log("  FAIL " + name + "\n       " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n       ") : e)); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** A test pilot: a WebSocket with a message log and helpers to wait for a message. */
class Pilot {
  constructor(url, name, sid) { this.url = url; this.name = name; this.sid = sid || ""; this.log = []; this.waiters = []; this.bytes = 0; }
  open() {
    return new Promise((res, rej) => {
      const ws = (this.ws = new WebSocket(this.url));
      ws.onopen = () => { ws.send(JSON.stringify({ t: "hello", v: 1, name: this.name, sid: this.sid })); };
      ws.onmessage = (e) => {
        this.bytes += e.data.length;
        const m = JSON.parse(e.data); this.log.push(m);
        if (m.t === "welcome") { this.pid = m.pid; this.sid = m.sid; this.myName = m.name; res(this); }
        if (m.t === "room") this.room = m;
        if (m.t === "start") this.start = m;
        if (m.t === "s") this.snap = m;
        this.waiters = this.waiters.filter((w) => { if (w.f(m)) { w.res(m); return false; } return true; });
      };
      ws.onclose = (e) => { this.closed = e.code || true; };
      ws.onerror = () => rej(new Error("socket error"));
    });
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  next(f, ms, why) {
    if (typeof f === "string") { const t = f; f = (m) => m.t === t; }
    return new Promise((res, rej) => { const w = { f, res }; this.waiters.push(w); setTimeout(() => { this.waiters = this.waiters.filter((x) => x !== w); rej(new Error(this.name + ": timed out waiting for " + (why || "a message"))); }, ms || 4000); });
  }
  close() { try { this.ws.close(); } catch (e) { /* closed */ } }
  pose(p, bits) { this.send({ t: "p", p: [p.x, p.y, p.z, p.yaw, p.pitch || 0, p.roll || 0, p.speed, 0.7, bits || 0, Date.now()] }); }
}

(async () => {
  const S = start({ port: 0, static: false, dev: true, pregenerate: false, quiet: true });
  await new Promise((r) => S.server.on("listening", r));
  const URL = "ws://127.0.0.1:" + S.server.address().port + "/mp";
  const hub = S.hub;
  const pilots = [];
  const pilot = async (name, sid) => { const p = await new Pilot(URL, name, sid).open(); pilots.push(p); return p; };
  let A, B, code;

  await test("mp: names are cleaned, rude ones replaced by a generated call sign", async () => {
    const x = await pilot("  Swift <b>Kite</b> 42 "); assert.strictEqual(x.myName, "Swift bKiteb 42");
    const y = await pilot("sh1t"); assert.ok(/^[A-Z][a-z]+[A-Z][a-z]+\d\d$/.test(y.myName), y.myName);
    x.close(); y.close();
  });

  await test("mp: create a private room, wrong codes are refused, join with the code", async () => {
    A = await pilot("Heron"); B = await pilot("Kestrel");
    A.send({ t: "create", map: "saltmere", pub: false, len: 40, bots: 0 });
    const r = await A.next("room"); code = r.code;
    assert.ok(/^[A-HJ-NP-Z2-9]{5}$/.test(code), code);
    assert.strictEqual(r.host, A.pid); assert.strictEqual(r.players.length, 1);
    B.send({ t: "list" }); const l = await B.next("rooms"); assert.ok(!l.list.some((x) => x.code === code), "a private room isn't listed");
    B.send({ t: "join", code: "ZZZZZ" }); const e = await B.next("err"); assert.strictEqual(e.code, "nocode");
    B.send({ t: "join", code: code.toLowerCase() }); const r2 = await B.next((m) => m.t === "room" && m.players.length === 2);
    assert.deepStrictEqual(r2.players.map((p) => p.team).sort(), ["blue", "red"], "new pilots balance the teams");
  });

  await test("mp: only the host starts; pilots must be ready; the countdown leads to the battle", async () => {
    B.send({ t: "start" }); assert.ok(/Only the host/.test((await B.next("err")).msg));
    A.send({ t: "start" }); assert.strictEqual((await A.next("err")).code, "notready");
    B.send({ t: "me", ready: true }); await A.next((m) => m.t === "room" && m.players.every((p) => p.ready));
    A.send({ t: "start" }); await A.next((m) => m.t === "room" && m.state === "countdown");
    const [sa, sb] = await Promise.all([A.next("start", 9000, "start"), B.next("start", 9000, "start")]);
    assert.ok(sa.you && sb.you && sa.you !== sb.you);
    assert.strictEqual(sa.team, "blue"); assert.strictEqual(sb.team, "red");
    assert.ok(sa.roster.filter((x) => x.human).length === 2 && sa.points.length >= 5 && sa.fields.length >= 2);
  });

  await test("mp: snapshots carry every aircraft and this pilot's own record", async () => {
    const s = await A.next((m) => m.t === "s" && m.u, 3000, "a full snapshot");
    const ids = s.a.map((e) => e[0]);
    assert.ok(ids.includes(A.start.you) && ids.includes(B.start.you));
    assert.strictEqual(s.y[0], A.start.you); assert.ok(s.u.length > 0 && s.pt.length >= 5);
  });

  await test("mp: honest position reports are taken; impossible ones are refused with a fix", async () => {
    const M = hub.rooms.get(code).match.M, a = M.aircraft.find((x) => x.pid === A.pid);
    const p = { x: a.x + 2, y: a.y, z: a.z, yaw: a.yaw, speed: a.def.cruise };
    A.pose(p); await wait(120);
    assert.ok(Math.abs(a.x - p.x) < 1.5, "the server moved the aircraft to the report");
    A.pose({ x: a.x + 600, y: a.y, z: a.z, yaw: 0, speed: a.def.cruise });
    const f = await A.next("fix"); assert.ok(Math.abs(f.x - a.x) < 5 && Math.abs(a.x - p.x) < 6, "a teleport is refused");
    await wait(300); // fixes are sent at most four times a second
    A.pose({ x: a.x, y: a.y, z: a.z, yaw: 0, speed: 1e6 }); await A.next("fix");
    await wait(300);
    A.send({ t: "p", p: [null, "x", {}, 1, 2, 3, 4, 5, 6, 7] }); await A.next("fix");
  });

  await test("mp: the server decides hits; a shoot-down is credited to the shooter", async () => {
    const M = hub.rooms.get(code).match.M;
    const a = M.aircraft.find((x) => x.pid === A.pid), b = M.aircraft.find((x) => x.pid === B.pid);
    // put the two aircraft over open ground, A 25 cells behind B and pointing at it (a test-only shortcut)
    const gx = M.N * 0.5, gy = M.N * 0.5, gz = M.world.heightAt(gx, gy) + 80;
    const tb = { x: gx, y: gy, z: gz, yaw: 0, speed: 0.1 }, ta = { x: gx - 25, y: gy, z: gz, yaw: 0, speed: 0.1 };
    Object.assign(a, ta, { pitch: 0, roll: 0, netAt: null, netT: 0 }); Object.assign(b, tb, { pitch: 0, roll: 0, netAt: null, netT: 0 });
    const before = b.hp;
    const iv = setInterval(() => { B.pose(tb); A.pose(ta, 1); }, 50);
    try {
      await A.next((m) => m.t === "s" && m.y && m.y[6] >= 1, 12000, "a kill on A's record");
    } finally { clearInterval(iv); A.pose(ta, 0); }
    assert.ok(b.hp < before);
    assert.strictEqual(a.st.kills, 1); assert.ok(a.st.hits > 0 && a.st.score >= 100);
    assert.strictEqual(b.st.deaths, 1);
    const yb = (await B.next((m) => m.t === "s" && m.y)).y; assert.strictEqual(yb[7], 1, "B's own record shows the loss");
  });

  await test("mp: a dropped connection resumes the same seat and aircraft", async () => {
    const sid = B.sid, you = B.start.you;
    B.ws.close(); await wait(200);
    const room = hub.rooms.get(code);
    assert.strictEqual(room.players.get(B.pid).conn, null);
    const B2 = await pilot("Kestrel", sid);
    const st = B2.start || await B2.next("start").catch((e) => { throw new Error(e.message + " log: " + JSON.stringify(B2.log.map((m) => m.t))); });
    assert.strictEqual(st.resume, true); assert.strictEqual(st.you, you); assert.strictEqual(B2.pid, B.pid);
    assert.ok(room.players.get(B.pid).conn);
    B = B2;
  });

  await test("mp: rooms are isolated; another room's pilots hear nothing of this battle", async () => {
    const C = await pilot("Plover");
    C.send({ t: "create", map: "saltmere", pub: true }); const rc = await C.next("room");
    assert.notStrictEqual(rc.code, code);
    C.log.length = 0; await wait(500);
    assert.ok(!C.log.some((m) => m.t === "s" || m.t === "start"));
    C.send({ t: "list" }); const l = await C.next("rooms"); assert.ok(l.list.some((x) => x.code === rc.code));
    C.send({ t: "kick", pid: A.pid }); C.send({ t: "host", map: "granite" }); await wait(150);
    assert.ok(hub.rooms.get(code).players.has(A.pid), "a host can't reach into another room");
    C.close();
  });

  await test("mp: flooding is limited, oversized and malformed messages are dropped", async () => {
    const F = await pilot("Flood");
    for (let i = 0; i < 800; i++) F.send({ t: "list" });
    await wait(600);
    assert.ok(F.closed, "a flooding connection is closed");
    const G = await pilot("Big");
    G.ws.send("{\"t\":\"name\",\"name\":\"" + "x".repeat(6000) + "\"}");
    await wait(300); assert.ok(G.closed, "an oversized message closes the connection");
    const H = await pilot("Odd");
    ["not json", "[]", "null", "{\"t\":5}", "{\"t\":\"join\",\"code\":{\"a\":1}}", "{\"t\":\"me\",\"team\":\"green\"}"].forEach((s) => H.ws.send(s));
    H.send({ t: "ping", c: 1 }); await H.next("pong");
  });

  await test("mp: guessing room codes gets locked out", async () => {
    const G = await pilot("Guess");
    for (let i = 0; i < 9; i++) G.send({ t: "join", code: "QQQQ" + "23456789"[i % 8] });
    const e = await G.next((m) => m.t === "err" && m.code === "rate", 3000, "a lock-out");
    assert.ok(/wrong codes/.test(e.msg));
  });

  await test("mp: the battle ends with the server's result for both teams and every pilot", async () => {
    const M = hub.rooms.get(code).match.M;
    M.timeLimit = M.t + 0.5;
    const ended = A.next((m) => m.t === "room" && m.state === "ended", 6000, "the room after the battle");
    const [ea, eb] = await Promise.all([A.next("end", 5000, "the end"), B.next("end", 5000, "the end")]);
    const r = ea.result;
    assert.deepStrictEqual(ea.result, eb.result);
    assert.ok(["blue", "red", "draw"].includes(r.winner) && r.teams.blue && r.teams.red);
    const pa = r.players.find((p) => p.pid === A.pid), pb = r.players.find((p) => p.pid === B.pid);
    assert.strictEqual(pa.kills, 1); assert.strictEqual(pb.deaths, 1);
    assert.ok(pa.score >= 100 + (pa.win ? 200 : 0));
    const room = await ended;
    assert.strictEqual(room.players.length, 2);
  });

  await test("mp: the host can kick; a kicked pilot is told why", async () => {
    A.send({ t: "kick", pid: B.pid });
    const l = await B.next("left"); assert.strictEqual(l.why, "kicked");
    assert.strictEqual(hub.rooms.get(code).players.size, 1);
  });

  await test("mp: a classroom of 20 pilots in one battle stays light on the network", async () => {
    const T0 = Date.now(), list = [];
    for (let i = 0; i < 20; i++) list.push(await pilot("Pilot " + i));
    const host = list[0];
    host.send({ t: "create", map: "frontier", pub: false, len: 120, bots: 2 });
    const rc = await host.next("room");
    for (const p of list.slice(1)) p.send({ t: "join", code: rc.code });
    await host.next((m) => m.t === "room" && m.players.length === 20, 8000, "20 pilots");
    list.slice(1).forEach((p) => p.send({ t: "me", ready: true }));
    await wait(300);
    host.send({ t: "start" });
    await Promise.all(list.map((p) => p.next("start", 12000, "start")));
    const room = hub.rooms.get(rc.code), M = room.match.M;
    // everyone flies in circles and reports 20 times a second
    const t0 = Date.now(); list.forEach((p) => { p.bytes = 0; });
    let k = 0;
    const iv = setInterval(() => {
      k++;
      list.forEach((p) => {
        const a = M.aircraft.find((x) => x.pid === p.pid); if (!a || !a.alive || a.downT) return;
        const yaw = a.yaw + 0.02, sp = a.def.cruise, dt = 0.05;
        p.pose({ x: a.x + Math.cos(yaw) * sp * dt, y: a.y + Math.sin(yaw) * sp * dt, z: a.z, yaw, speed: sp }, k % 40 < 4 ? 1 : 0);
      });
    }, 50);
    const ticks0 = room.match.tick;
    await wait(4000);
    clearInterval(iv);
    const secs = (Date.now() - t0) / 1000;
    const kbps = list.reduce((n, p) => n + p.bytes, 0) / list.length / secs / 1024;
    const tickRate = (room.match.tick - ticks0) / secs;
    console.log("       20 pilots + 2 bots: " + kbps.toFixed(1) + " KB/s down per pilot, " + tickRate.toFixed(1) + " server steps/s (target 30), setup " + ((Date.now() - T0) / 1000).toFixed(1) + " s");
    assert.ok(M.aircraft.filter((a) => a.human).length === 20);
    assert.ok(kbps < 40, "under 40 KB/s per pilot");
    assert.ok(tickRate > 25, "the server keeps up");
    list.forEach((p) => p.close());
  });

  pilots.forEach((p) => p.close());
  await S.close();
  console.log("\n" + passed + " passed, " + failed + " failed");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
