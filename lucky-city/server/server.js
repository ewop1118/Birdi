#!/usr/bin/env node
/* Lucky City · multiplayer game server
   One process, no dependencies (Node 18+). It does two jobs:
   1. Serves the game itself, so a classroom can play over the school network with nothing else: run this on
      one computer and everyone opens the address it prints.
   2. Runs multiplayer rooms over WebSocket at /mp (rooms.js holds the game logic).

   Usage:   node lucky-city/server/server.js [--port 8787] [--no-static] [--origins https://example.github.io]
   Env:     PORT, ALLOWED_ORIGINS (comma-separated; empty = any), MAX_ROOMS, STATIC=0, DEV=1 (short test battles),
            TRUST_PROXY=1 (take the client address from X-Forwarded-For, only behind your own proxy) */
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os");
const { attach } = require("./ws");
const { Hub, NET } = require("./rooms");

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2", ".mp3": "audio/mpeg", ".jpg": "image/jpeg", ".webp": "image/webp" };
// never serve these, whatever the path
const PRIVATE = /(^|\/)(\.git|\.env|node_modules|\.claude|\.github)(\/|$)/;
const ROOT = path.resolve(__dirname, "..", "..");

/** Start a server. opts: { port, static, origins: [], dev, maxRooms, pregenerate, quiet }. Returns { server, hub, close }. */
function start(opts) {
  opts = opts || {};
  const LIMITS = Object.assign({ perIp: 80, total: 1500, msgRate: 50, msgBurst: 100, idle: 45e3 }, opts.limits || {});
  const ORIGINS = opts.origins || [];
  const log = opts.quiet ? () => {} : (m) => console.log(new Date().toISOString().slice(11, 19) + " " + m);
  const hub = new Hub({ dev: !!opts.dev, maxRooms: opts.maxRooms || 200, log });
  let conns = 0;

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/mp-info") {
      res.writeHead(200, { "Content-Type": TYPES[".json"], "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" });
      return res.end(JSON.stringify({ mp: true, v: NET.VERSION, rooms: hub.rooms.size, players: conns }));
    }
    if (!opts.static) { res.writeHead(404); return res.end("Not found"); }
    if (url.pathname === "/") { res.writeHead(302, { Location: "/lucky-city/" }); return res.end(); }
    let p;
    try { p = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); return res.end(); }
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(ROOT, path.normalize(p));
    if (!file.startsWith(ROOT + path.sep) || PRIVATE.test(path.relative(ROOT, file).split(path.sep).join("/"))) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("Not found"); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff" });
      res.end(buf);
    });
  });

  /* ---------- WebSocket connections ---------- */
  const perIp = new Map(), sockets = new Set();
  const ipOf = (req) => (opts.trustProxy ? String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() : "") || req.socket.remoteAddress || "?";
  attach(server, {
    path: "/mp", maxPayload: NET.MAX_MSG,
    accept(req) {
      const origin = req.headers.origin || "";
      if (ORIGINS.length && origin && !ORIGINS.includes(origin) && origin !== "http://" + req.headers.host && origin !== "https://" + req.headers.host) return false;
      const ip = ipOf(req);
      if (conns >= LIMITS.total || (perIp.get(ip) || 0) >= LIMITS.perIp) return false;
      return true;
    },
  }, (ws, req) => {
    const ip = ipOf(req);
    conns++; perIp.set(ip, (perIp.get(ip) || 0) + 1);
    // a token bucket per connection: steady 50 messages a second, bursts to 100; flooding closes the connection
    let tokens = LIMITS.msgBurst, last = Date.now(), dropped = 0, said = false;
    const conn = {
      player: null,
      send: (s) => ws.send(s),
      get backlog() { return ws.backlog; },
      kick: (why) => { try { ws.send(JSON.stringify({ t: "err", msg: why, code: "kicked" })); } catch (e) { /* ignore */ } ws.close(4000, "replaced"); },
    };
    ws.lastMsg = Date.now();
    ws.onmessage = (text) => {
      const t = Date.now();
      ws.lastMsg = t;
      tokens = Math.min(LIMITS.msgBurst, tokens + ((t - last) / 1000) * LIMITS.msgRate); last = t;
      if (tokens < 1) { if (++dropped > 300) ws.close(1008, "rate"); return; }
      tokens--;
      let msg;
      try { msg = JSON.parse(text); } catch (e) { return; }
      if (!msg || typeof msg !== "object" || Array.isArray(msg)) return;
      if (!said) {
        if (msg.t !== "hello") return;
        said = true; hub.hello(conn, msg, ip); return;
      }
      try { hub.handle(conn.player, msg); } catch (e) { console.error("message error", e); }
    };
    ws.onclose = () => {
      conns--; sockets.delete(ws);
      const n = (perIp.get(ip) || 1) - 1; if (n > 0) perIp.set(ip, n); else perIp.delete(ip);
      hub.disconnect(conn);
    };
    sockets.add(ws);
  });
  // keep-alive: ping quiet connections; drop ones that stopped answering
  const keep = setInterval(() => {
    const t = Date.now();
    for (const ws of sockets) {
      if (!ws.open) { sockets.delete(ws); continue; }
      if (t - Math.max(ws.lastMsg, ws.lastPong) > LIMITS.idle) { ws.close(1001, "idle"); sockets.delete(ws); continue; }
      ws.ping();
    }
  }, 10e3);

  /* ---------- the game clock ---------- */
  let prev = process.hrtime.bigint();
  const clock = setInterval(() => {
    const t = process.hrtime.bigint(), dt = Number(t - prev) / 1e9; prev = t;
    try { hub.tick(dt); } catch (e) { console.error("tick error", e); }
  }, 1000 / NET.TICK);

  if (opts.pregenerate !== false) {
    log("Preparing the battlefields…");
    const t0 = Date.now();
    hub.pregenerate();
    log("Ready in " + ((Date.now() - t0) / 1000).toFixed(1) + " s.");
  }
  server.listen(opts.port || 0, opts.host);
  const close = () => new Promise((res) => { clearInterval(keep); clearInterval(clock); sockets.forEach((ws) => ws.close(1001, "shutdown")); server.close(() => res()); });
  return { server, hub, close, conns: () => conns };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
  const PORT = +(arg("--port", process.env.PORT || 8787));
  const STATIC = !args.includes("--no-static") && process.env.STATIC !== "0";
  const ORIGINS = String(arg("--origins", process.env.ALLOWED_ORIGINS || "")).split(",").map((s) => s.trim()).filter(Boolean);
  const S = start({ port: PORT, static: STATIC, origins: ORIGINS, dev: process.env.DEV === "1", maxRooms: +(process.env.MAX_ROOMS || 200), trustProxy: process.env.TRUST_PROXY === "1" });
  S.server.on("listening", () => {
    console.log("\nLucky City multiplayer server on port " + PORT + (STATIC ? " (also serving the game)" : ""));
    if (STATIC) {
      const addrs = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === "IPv4" && !i.internal).map((i) => i.address);
      console.log("Players on this network open:");
      (addrs.length ? addrs : ["localhost"]).forEach((a) => console.log("   http://" + a + ":" + PORT + "/lucky-city/#/command"));
      console.log("   (on this computer: http://localhost:" + PORT + "/lucky-city/#/command)");
    }
    if (ORIGINS.length) console.log("Accepting game pages from: " + ORIGINS.join(", "));
  });
}

module.exports = { start };
