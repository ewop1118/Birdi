/* Lucky City · multiplayer server · ws.js
   A small WebSocket server (RFC 6455) with no dependencies: the HTTP upgrade handshake, masked client frames,
   fragmentation, ping/pong and close. Text frames only; anything larger than maxPayload closes the connection. */
"use strict";
const crypto = require("crypto");
const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

class Socket {
  constructor(sock, opts) {
    this.sock = sock; this.max = opts.maxPayload || 8192; this.open = true;
    this.buf = Buffer.alloc(0); this.frag = null; this.fragOp = 0;
    this.onmessage = null; this.onclose = null; this.lastPong = Date.now();
    sock.setNoDelay(true);
    sock.on("data", (d) => this._data(d));
    sock.on("close", () => this._closed());
    sock.on("error", () => this._closed());
  }
  /** Bytes queued but not yet sent: used to skip snapshots for a client on a slow link. */
  get backlog() { return this.sock.writableLength || 0; }
  _data(d) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    if (this.buf.length > this.max * 2 + 64) return this.close(1009, "too big");
    for (;;) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = (b[0] & 0x80) !== 0, op = b[0] & 0x0f, masked = (b[1] & 0x80) !== 0;
      if (b[0] & 0x70) return this.close(1002, "rsv");
      let len = b[1] & 0x7f, off = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (b.length < 10) return; const hi = b.readUInt32BE(2); if (hi) return this.close(1009, "too big"); len = b.readUInt32BE(6); off = 10; }
      if (!masked) return this.close(1002, "unmasked");
      if (len > this.max) return this.close(1009, "too big");
      if (b.length < off + 4 + len) return;
      const mask = b.subarray(off, off + 4), data = Buffer.from(b.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
      this.buf = b.subarray(off + 4 + len);
      if (op === 0x8) { this.close(1000); return; }
      if (op === 0x9) { this._frame(0xA, data); continue; }
      if (op === 0xA) { this.lastPong = Date.now(); continue; }
      if (op === 0x0) {
        if (!this.frag) return this.close(1002, "continuation");
        this.frag = Buffer.concat([this.frag, data]);
        if (this.frag.length > this.max) return this.close(1009, "too big");
        if (fin) { const m = this.frag, o = this.fragOp; this.frag = null; this._msg(o, m); }
        continue;
      }
      if (op !== 0x1 && op !== 0x2) return this.close(1002, "opcode");
      if (!fin) { this.frag = data; this.fragOp = op; continue; }
      this._msg(op, data);
      if (!this.open) return;
    }
  }
  _msg(op, data) {
    if (op !== 0x1) return this.close(1003, "text only");
    if (this.onmessage) this.onmessage(data.toString("utf8"));
  }
  _frame(op, payload) {
    if (!this.open || this.sock.destroyed) return;
    const len = payload.length;
    let head;
    if (len < 126) { head = Buffer.alloc(2); head[1] = len; }
    else if (len < 65536) { head = Buffer.alloc(4); head[1] = 126; head.writeUInt16BE(len, 2); }
    else { head = Buffer.alloc(10); head[1] = 127; head.writeUInt32BE(0, 2); head.writeUInt32BE(len, 6); }
    head[0] = 0x80 | op;
    this.sock.write(Buffer.concat([head, payload]));
  }
  send(text) { this._frame(0x1, Buffer.from(text, "utf8")); }
  ping() { this._frame(0x9, Buffer.alloc(0)); }
  close(code, reason) {
    if (!this.open) return;
    const r = Buffer.from(String(reason || ""), "utf8").subarray(0, 100), p = Buffer.alloc(2 + r.length);
    p.writeUInt16BE(code || 1000, 0); r.copy(p, 2);
    try { this._frame(0x8, p); } catch (e) { /* the socket is gone */ }
    this.open = false;
    try { this.sock.end(); } catch (e) { /* ignore */ }
    setTimeout(() => { try { this.sock.destroy(); } catch (e) { /* ignore */ } }, 1000).unref();
    this._closed();
  }
  _closed() {
    if (this._done) return;
    this._done = true; this.open = false;
    if (this.onclose) this.onclose();
  }
}

/** Accept a WebSocket upgrade on an HTTP server. accept(req) may return false to refuse (403). */
function attach(server, opts, onConnection) {
  server.on("upgrade", (req, sock, head) => {
    const fail = (code, msg) => { try { sock.write("HTTP/1.1 " + code + " " + msg + "\r\nConnection: close\r\n\r\n"); } catch (e) { /* ignore */ } sock.destroy(); };
    if (opts.path && req.url.split("?")[0] !== opts.path) return fail(404, "Not Found");
    const key = req.headers["sec-websocket-key"];
    if (!key || String(req.headers.upgrade).toLowerCase() !== "websocket" || req.headers["sec-websocket-version"] !== "13") return fail(400, "Bad Request");
    if (opts.accept && !opts.accept(req)) return fail(403, "Forbidden");
    const accept = crypto.createHash("sha1").update(key + GUID).digest("base64");
    sock.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");
    const ws = new Socket(sock, opts);
    if (head && head.length) ws._data(head);
    onConnection(ws, req);
  });
}

module.exports = { attach, Socket };
