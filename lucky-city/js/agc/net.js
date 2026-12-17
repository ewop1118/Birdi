/* Lucky City · Air & Ground Command · net.js
   The multiplayer protocol, shared by the game server (Node) and the browser: limits, room codes, display-name
   rules, and the compact snapshot format. Snapshots carry rounded numbers in arrays so a classroom of 20
   pilots stays light on school Wi-Fi. No DOM. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const AGC = (LC.AGC = LC.AGC || {});

  const NET = {
    VERSION: 1,
    TICK: 30,            // server simulation steps per second
    SNAP_EVERY: 2,       // a snapshot every 2 ticks (15 per second)
    UNITS_EVERY: 6,      // ground units and points every 6 ticks (5 per second)
    POSE_HZ: 20,         // how often a pilot reports their aircraft
    INTERP: 0.12,        // how far behind the newest snapshot other aircraft are drawn (seconds)
    MAX_PLAYERS: 20,
    MAX_PLAYERS_CAP: 32,
    CODE_CHARS: "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", // no 0/O or 1/I/L to misread
    CODE_LEN: 5,
    LENGTHS: [300, 480, 600, 900],
    BOTS: [0, 2, 4],
    MAX_MSG: 4096,
  };
  const FLAGS = { alive: 1, down: 2, fire: 4, drop: 8, lost: 16, stall: 32, human: 64 };
  const CLASSES = ["armor", "recon", "transport", "support", "defense"];
  const KINDS = ["smoke", "puff", "flash", "blast", "chute", "spark", "flak", "dust"];

  /* ---------- names ---------- */
  const ADJ = ["Swift", "Brave", "Quiet", "Lucky", "Bright", "Bold", "Calm", "Rapid", "Sunny", "Steady", "Clever", "Silver", "Golden", "Northern", "Misty", "Keen"];
  const BIRD = ["Falcon", "Heron", "Kestrel", "Swift", "Osprey", "Gannet", "Plover", "Wren", "Petrel", "Tern", "Merlin", "Harrier", "Kite", "Lark", "Robin", "Egret"];
  // A short list of words that never belong in a classroom display name (matched inside names, case-insensitive).
  const BLOCK = ["fuck", "shit", "bitch", "cunt", "dick", "cock", "pussy", "slut", "whore", "nigg", "fag", "rape", "nazi", "hitler", "porn", "sex", "sexy", "kill yourself", "kys", "retard", "bastard", "penis", "vagina", "boob", "tits", "anal", "damn", "crap", "piss", "ass"];
  function genName(r) { r = r || Math.random; return ADJ[Math.floor(r() * ADJ.length)] + BIRD[Math.floor(r() * BIRD.length)] + (10 + Math.floor(r() * 90)); }
  /** A safe display name: letters, digits, spaces, _ and -, 2–16 characters, nothing rude. Returns null if unusable. */
  function cleanName(s) {
    if (typeof s !== "string") return null;
    const t = s.normalize("NFKC").replace(/[^A-Za-z0-9 _-]/g, "").replace(/\s+/g, " ").trim().slice(0, 16).trim();
    if (t.length < 2) return null;
    const flat = t.toLowerCase().replace(/[^a-z]/g, "").replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s");
    const flat2 = t.toLowerCase().replace(/0/g, "o").replace(/1/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/[^a-z]/g, "");
    if (BLOCK.some((w) => { const ww = w.replace(/[^a-z]/g, ""); return ww.length >= 4 ? flat.includes(ww) || flat2.includes(ww) : new RegExp("(^|[^a-z])" + ww + "($|[^a-z])").test(t.toLowerCase()); })) return null;
    return t;
  }
  function validCode(c) { return typeof c === "string" && c.length === NET.CODE_LEN && [...c].every((ch) => NET.CODE_CHARS.includes(ch)); }
  function normCode(c) { return typeof c === "string" ? c.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, NET.CODE_LEN) : ""; }

  /* ---------- snapshots ---------- */
  const r1 = (n) => Math.round(n * 10) / 10, r2 = (n) => Math.round(n * 100) / 100;
  function encAircraft(a) {
    const f = (a.alive ? FLAGS.alive : 0) | (a.downT ? FLAGS.down : 0) | (a.ctrl && a.ctrl.fire ? FLAGS.fire : 0) | (a.ctrl && a.ctrl.drop ? FLAGS.drop : 0) | (a.lost ? FLAGS.lost : 0) | (a.stall ? FLAGS.stall : 0) | (a.human ? FLAGS.human : 0);
    return [a.id, r1(a.x), r1(a.y), r1(a.z), r2(a.yaw), r2(a.pitch), r2(a.roll), r1(a.speed), Math.max(0, Math.round((a.hp / a.def.hp) * 100)), f, r2(a.throttle)];
  }
  function decAircraft(e) {
    return { id: e[0], x: e[1], y: e[2], z: e[3], yaw: e[4], pitch: e[5], roll: e[6], speed: e[7], hpPct: e[8], flags: e[9], thr: e[10],
      alive: !!(e[9] & FLAGS.alive), down: !!(e[9] & FLAGS.down), fire: !!(e[9] & FLAGS.fire), drop: !!(e[9] & FLAGS.drop), lost: !!(e[9] & FLAGS.lost), stall: !!(e[9] & FLAGS.stall), human: !!(e[9] & FLAGS.human) };
  }
  /** t: the match clock, to flag a unit that fired in the last moment (its muzzle flash). */
  function encUnit(u, t) { return [u.id, CLASSES.indexOf(u.cls), u.team === "blue" ? 0 : 1, r1(u.x), r1(u.y), Math.max(0, Math.round((u.hp / u.maxHp) * 100)), r2(u.heading || 0), (u.alive ? 1 : 0) | (t != null && t - u.firing < 0.35 ? 2 : 0) | (u.tag === "convoy" ? 4 : 0)]; }
  function decUnit(e) { return { id: e[0], cls: CLASSES[e[1]] || "armor", team: e[2] ? "red" : "blue", x: e[3], y: e[4], hpPct: e[5], heading: e[6], alive: !!(e[7] & 1), fired: !!(e[7] & 2), tag: e[7] & 4 ? "convoy" : null }; }
  const encPoint = (p) => [p.owner === "blue" ? 1 : p.owner === "red" ? 2 : 0, Math.round(p.prog), p.contested ? 1 : 0];
  const decPoint = (e) => ({ owner: e[0] === 1 ? "blue" : e[0] === 2 ? "red" : null, prog: e[1], contested: !!e[2] });
  function encFx(f) { return [Math.max(0, KINDS.indexOf(f.kind)), r1(f.x), r1(f.y), r1(f.z), r1(f.size || 1), r1(f.life || 1)]; }
  function decFx(e) { return { kind: KINDS[e[0]] || "puff", x: e[1], y: e[2], z: e[3], size: e[4], life: e[5] }; }
  function encEvent(ev) { return ev ? { type: ev.type, name: ev.name, text: ev.text, t0: r1(ev.t0), dur: ev.dur, state: ev.state, winner: ev.winner || null, x: ev.x, y: ev.y, dest: ev.dest || null, team: ev.team || null, count: ev.count || null } : null; }

  AGC.Net = { NET, FLAGS, CLASSES, KINDS, genName, cleanName, validCode, normCode, encAircraft, decAircraft, encUnit, decUnit, encPoint, decPoint, encFx, decFx, encEvent };
  if (typeof module !== "undefined" && module.exports) module.exports = AGC.Net;
})(typeof window !== "undefined" ? window : globalThis);
