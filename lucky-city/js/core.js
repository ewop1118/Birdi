/* Lucky City · core.js
   Shared namespace (window.LC), event bus, and small utilities used by every module.
   Nothing here touches the DOM at load time, so the pure game logic can be tested in Node. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});

  /* ---------- Event bus ---------- */
  const listeners = {};
  LC.bus = {
    on(evt, fn) { (listeners[evt] = listeners[evt] || []).push(fn); return () => LC.bus.off(evt, fn); },
    off(evt, fn) { const l = listeners[evt]; if (l) listeners[evt] = l.filter((f) => f !== fn); },
    emit(evt, data) {
      (listeners[evt] || []).slice().forEach((fn) => {
        try { fn(data); } catch (e) { console.error("[LC] listener for", evt, "failed:", e); }
      });
    },
  };

  /* ---------- Utilities ---------- */
  const U = (LC.util = {});

  U.clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.isNum = (n) => typeof n === "number" && isFinite(n);

  /** Cryptographically strong when available; Math.random otherwise. Returns [0,1). */
  U.random = (function () {
    const c = root.crypto;
    if (c && c.getRandomValues) {
      const buf = new Uint32Array(1);
      return () => { c.getRandomValues(buf); return buf[0] / 4294967296; };
    }
    return Math.random;
  })();
  U.randInt = (lo, hi) => lo + Math.floor(U.random() * (hi - lo + 1));
  U.pick = (arr) => arr[Math.floor(U.random() * arr.length)];
  U.shuffle = (arr, rnd) => {
    const r = rnd || U.random;
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  };
  /** Weighted pick: items have .weight */
  U.weighted = (items, rnd) => {
    const r = rnd || U.random;
    let total = 0;
    for (const it of items) total += it.weight;
    let x = r() * total;
    for (const it of items) { x -= it.weight; if (x < 0) return it; }
    return items[items.length - 1];
  };

  /** Deterministic PRNG (mulberry32) for seeded content such as daily challenges and the leaderboard. */
  U.seeded = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.hash = (str) => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };

  /** Money formatting. Virtual dollars are whole numbers. */
  U.fmt = (n) => {
    n = Math.round(n || 0);
    const s = Math.abs(n).toLocaleString("en-US");
    return (n < 0 ? "-$" : "$") + s;
  };
  U.fmtCents = (n) => "$" + (Math.round(n * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  U.fmtSigned = (n) => (n > 0 ? "+" : "") + U.fmt(n);
  U.fmtShort = (n) => {
    const a = Math.abs(n), sign = n < 0 ? "-" : "";
    if (a >= 1e9) return sign + "$" + (a / 1e9).toFixed(a >= 1e10 ? 0 : 1).replace(/\.0$/, "") + "B";
    if (a >= 1e6) return sign + "$" + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, "") + "M";
    if (a >= 1e4) return sign + "$" + (a / 1e3).toFixed(a >= 1e5 ? 0 : 1).replace(/\.0$/, "") + "K";
    return U.fmt(n);
  };
  U.num = (n) => Math.round(n || 0).toLocaleString("en-US");
  U.pct = (n, digits) => (n * 100).toFixed(digits == null ? 0 : digits) + "%";
  U.plural = (n, word, many) => n + " " + (n === 1 ? word : many || word + "s");

  /** Local calendar day key, e.g. "2026-12-14". */
  U.dayKey = (d) => {
    d = d || new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };
  U.daysBetween = (a, b) => {
    const pa = a.split("-").map(Number), pb = b.split("-").map(Number);
    return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
  };
  U.timeAgo = (t) => {
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 45) return "just now";
    if (s < 3600) return Math.round(s / 60) + "m ago";
    if (s < 86400) return Math.round(s / 3600) + "h ago";
    return Math.round(s / 86400) + "d ago";
  };
  U.untilMidnight = () => {
    const now = new Date(), m = new Date(now);
    m.setHours(24, 0, 0, 0);
    const s = Math.max(0, Math.round((m - now) / 1000));
    const h = Math.floor(s / 3600), mi = Math.floor((s % 3600) / 60);
    return h + "h " + String(mi).padStart(2, "0") + "m";
  };

  U.esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- DOM helpers (only used after load) ---------- */
  U.$ = (sel, ctx) => (ctx || document).querySelector(sel);
  U.$$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  /** Tiny element builder: h("div.card#id", {attrs}, children...) */
  U.h = (spec, attrs, ...kids) => {
    const m = spec.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
    const el = document.createElement((m && m[1]) || "div");
    if (m && m[2]) m[2].replace(/([.#])([\w-]+)/g, (_, t, v) => { if (t === ".") el.classList.add(v); else el.id = v; });
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "html") el.innerHTML = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "dataset") Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    kids.flat().forEach((c) => { if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c)); });
    return el;
  };

  /** Motion: respects both the OS setting and the in-game setting. */
  LC.motion = {
    reduced() {
      const pref = LC.state && LC.state.settings ? LC.state.settings.motion : "auto";
      if (pref === "reduced") return true;
      if (pref === "full") return false;
      return !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
    },
    /** Duration helper: returns a tiny duration when motion is reduced. */
    d(ms) { return LC.motion.reduced() ? Math.min(ms, 60) : ms; },
  };
  U.wait = (ms) => new Promise((r) => setTimeout(r, LC.motion.d(ms)));
  U.waitRaw = (ms) => new Promise((r) => setTimeout(r, ms));

  if (typeof module !== "undefined" && module.exports) module.exports = LC;
})(typeof window !== "undefined" ? window : globalThis);
