/* Gladiator · core/util.js: namespace, seeded random numbers, dates and small helpers. No DOM. */
globalThis.GL = globalThis.GL || {};
(function (GL) {
  "use strict";
  const U = (GL.U = {});
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.ease = (t) => t * t * (3 - 2 * t);
  U.outQ = (t) => 1 - (1 - t) * (1 - t);
  U.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  /* A small seeded generator (mulberry32). `make` returns an independent stream. */
  U.make = (seed) => {
    let s = seed >>> 0;
    const r = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.get = () => s;
    r.set = (v) => { s = v >>> 0; };
    return r;
  };
  /* The world's own random stream; its position is stored in the save. */
  GL.rng = U.make(1);
  const R = (GL.R = {
    f: (a = 0, b = 1) => a + (b - a) * GL.rng(),
    i: (a, b) => Math.floor(a + (b - a + 1) * GL.rng()),
    chance: (p) => GL.rng() < p,
    pick: (arr) => arr[Math.floor(GL.rng() * arr.length)],
    /* pick by weight: items, weight function */
    w: (arr, wf) => {
      const ws = arr.map(wf), sum = ws.reduce((a, b) => a + b, 0);
      if (sum <= 0) return arr[0];
      let x = GL.rng() * sum;
      for (let i = 0; i < arr.length; i++) { x -= ws[i]; if (x <= 0) return arr[i]; }
      return arr[arr.length - 1];
    },
    shuffle: (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(GL.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
    /* roughly bell-shaped, -1..1 */
    n: () => (GL.rng() + GL.rng() + GL.rng()) / 1.5 - 1,
  });
  U.R = R;

  U.num = (n) => Math.round(n).toLocaleString("en-US");
  U.hs = (n) => U.num(n) + " HS";
  GL.aOr = (w) => (/^[aeiou]/.test(w) ? "an " : "a ") + w;
  U.plural = (n, w, p) => n + " " + (n === 1 ? w : p || w + "s");
  U.roman = (n) => {
    let s = "";
    [[100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]].forEach(([v, r]) => { while (n >= v) { s += r; n -= v; } });
    return s;
  };
  U.list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);

  /* Calendar: day 0 is 1 March AD 79. The Roman market week (nundinae) has eight days. */
  const MD = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const MN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  U.date = (day) => {
    let y = 79, m = 2, d = day;
    for (;;) {
      const len = m === 1 && y % 4 === 0 ? 29 : MD[m];
      if (d < len) break;
      d -= len; m++;
      if (m > 11) { m = 0; y++; }
    }
    return { y, m, d: d + 1, month: MN[m], season: ["Winter", "Winter", "Spring", "Spring", "Spring", "Summer", "Summer", "Summer", "Autumn", "Autumn", "Autumn", "Winter"][m] };
  };
  U.dstr = (day) => { const d = U.date(day); return d.d + " " + d.month; };
  U.dayOf = (y, m, d) => { let n = 0; for (;;) { const x = U.date(n); if (x.y === y && x.m === m && x.d === d) return n; n++; } };
  U.inDays = (n) => (n <= 0 ? "today" : n === 1 ? "tomorrow" : "in " + n + " days");

  /* Tiny event bus */
  const subs = {};
  GL.on = (n, f) => { (subs[n] = subs[n] || []).push(f); };
  GL.emit = (n, a) => { (subs[n] || []).forEach((f) => f(a)); };
  GL.act = {};      // UI actions, called by data-a="name:arg:arg"
  GL.screens = {};  // UI screens
})(globalThis.GL);
