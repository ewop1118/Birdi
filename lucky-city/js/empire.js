/* Lucky City · empire.js
   MY EMPIRE: an isometric, living map of everything you own in Lucky City.
   The map reads the holdings save directly. Each building on it is a real holdings asset on its
   saved lot, drawn by type and upgrade level. Buying, building, upgrading, selling and collecting
   all call LC.Holdings, so the map and the Holdings pages always show the same empire.
   Drawn with the 2D canvas: no images, no libraries. It only animates while the screen is open. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;
  const EM = LC.EmpireMap;
  const Hd = () => LC.Holdings;
  const H = () => S().holdings;
  const ic = (n) => LC.UI.icon(n);

  /* ================= Projection and colour ================= */
  const TW = 32, TH = 16; // half a tile, in world pixels
  const P = (x, y, z) => [(x - y) * TW, (x + y) * TH - (z || 0)];
  const TOP = 1, LEFT = 0.86, RIGHT = 0.68;
  let NIGHT = 0, SEASON = "Summer", T = 0, LOD = 1; // LOD 0 when zoomed far out
  // The light of the moment (from LC.CityTime.atmosphere): colours are graded by it, smoothly through the day.
  // Recomputed every 10 city minutes; the colour cache is cleared when it changes.
  let ATM = { mul: [1, 1, 1], add: [0, 0, 0], dark: 0, sky: ["#4f97de", "#b8def8"], glow: [0, 0, 0, 0] }, AK = "";
  // OPEN: is the building being drawn open / lived in right now (lights only show when it is);
  // LITK: share of its windows lit at night (hotel bookings, tenants at home, offices after hours)
  let OPEN = true, LITK = 1;
  const ccache = new Map();
  const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  /** A colour shaded for its face and darkened for the time of day (cached). */
  function col(hex, f) {
    f = f == null ? 1 : f;
    const k = hex + f;
    let v = ccache.get(k);
    if (v) return v;
    const c = hexRGB(hex), m = ATM.mul, ad = ATM.add, g = (i) => Math.round(Math.max(0, Math.min(255, Math.min(255, c[i] * f) * m[i] + ad[i])));
    v = "rgb(" + g(0) + "," + g(1) + "," + g(2) + ")";
    if (ccache.size > 5000) ccache.clear();
    ccache.set(k, v);
    return v;
  }
  const roof = (hex) => (SEASON === "Winter" ? "#e9f0f4" : hex);
  const LIT = () => "rgba(255,214,130," + (0.45 + 0.55 * NIGHT).toFixed(2) + ")";
  const lights = () => NIGHT > 0.3 && OPEN;
  /** Windows switch on one by one from dusk (0) until fully dark (1). */
  const dusk = () => U.clamp((NIGHT - 0.12) / 0.6, 0, 1);
  function rnd(seed) { return U.seeded(seed); }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

  /* ================= Drawing primitives ================= */
  function poly(ctx, pts) { ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }
  function fillPoly(ctx, pts, c) { ctx.beginPath(); poly(ctx, pts); ctx.fillStyle = c; ctx.fill(); }
  function flat(ctx, x0, y0, x1, y1, z, c) { fillPoly(ctx, [P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z)], c); }
  /** A box: front-left face (y = y1), front-right face (x = x1) and the top. */
  function box(ctx, x0, y0, x1, y1, z0, h, hex, o) {
    o = o || {};
    const z1 = z0 + h;
    fillPoly(ctx, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], col(o.left || hex, LEFT));
    fillPoly(ctx, [P(x1, y1, z0), P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1)], col(o.right || hex, RIGHT));
    if (!o.noTop) flat(ctx, x0, y0, x1, y1, z1, col(o.top || hex, TOP));
  }
  /** A band on the left (L) or right (R) face, e.g. a sign or a stripe. */
  function band(ctx, face, a0, a1, fixed, z0, z1, c) {
    fillPoly(ctx, face === "L" ? [P(a0, fixed, z0), P(a1, fixed, z0), P(a1, fixed, z1), P(a0, fixed, z1)] : [P(fixed, a0, z0), P(fixed, a1, z0), P(fixed, a1, z1), P(fixed, a0, z1)], c);
  }
  /** A grid of windows on a face, in two paths (dark glass and lit), so it costs two fills. */
  function windows(ctx, face, a0, a1, fixed, z0, h, rows, cols, seed, litPct, glass, o) {
    if (!LOD) return;
    o = o || {};
    const cw = (a1 - a0) / cols, rh = h / rows, ww = cw * (o.w || 0.56), wh = rh * (o.h || 0.52);
    const on = NIGHT > 0.12, dark = new Path2D(), lit = new Path2D();
    litPct = litPct * LITK * dusk();
    let nLit = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const u = a0 + c * cw + (cw - ww) / 2, z = z0 + r * rh + (rh - wh) * 0.6;
      const pts = face === "L" ? [P(u, fixed, z), P(u + ww, fixed, z), P(u + ww, fixed, z + wh), P(u, fixed, z + wh)] : [P(fixed, u, z), P(fixed, u + ww, z), P(fixed, u + ww, z + wh), P(fixed, u, z + wh)];
      const isLit = on && ((((seed + r * 7919 + c * 104729) * 2654435761) >>> 0) % 100) < litPct;
      const p = isLit ? lit : dark;
      p.moveTo(pts[0][0], pts[0][1]); p.lineTo(pts[1][0], pts[1][1]); p.lineTo(pts[2][0], pts[2][1]); p.lineTo(pts[3][0], pts[3][1]); p.closePath();
      if (isLit) nLit++;
    }
    ctx.fillStyle = col(glass, face === "L" ? LEFT : RIGHT); ctx.fill(dark);
    if (nLit) { ctx.fillStyle = LIT(); ctx.fill(lit); }
  }
  /** House-style gable roof, ridge running along x. */
  function gable(ctx, x0, y0, x1, y1, z, rh, hex, wallHex) {
    const ym = (y0 + y1) / 2;
    fillPoly(ctx, [P(x0, y0, z), P(x1, y0, z), P(x1, ym, z + rh), P(x0, ym, z + rh)], col(roof(hex), 0.78));
    fillPoly(ctx, [P(x1, y1, z), P(x1, y0, z), P(x1, ym, z + rh)], col(wallHex, RIGHT));
    fillPoly(ctx, [P(x0, ym, z + rh), P(x1, ym, z + rh), P(x1, y1, z), P(x0, y1, z)], col(roof(hex), 1));
  }
  function tree(ctx, x, y, s, seed) {
    const g = P(x, y, 0), r = 5.5 * s;
    ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(g[0] + 2, g[1], r * 1.1, r * 0.5, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = col("#5b4030"); ctx.fillRect(g[0] - 1, g[1] - 9 * s, 2, 9 * s);
    const pal = { Spring: ["#79c95e", "#f2a7c9", "#8fd46d"], Summer: ["#3f9a3e", "#4fae46", "#358a3a"], Autumn: ["#d9822b", "#c4502f", "#e0b23a"], Winter: ["#e6eef2", "#cfdbe2", "#dfe8ec"] }[SEASON];
    ctx.fillStyle = col(pal[seed % 3]);
    ctx.beginPath(); ctx.arc(g[0], g[1] - 11 * s, r, 0, 6.283); ctx.fill();
    if (LOD) { ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.beginPath(); ctx.arc(g[0] - r * 0.35, g[1] - 12.5 * s, r * 0.45, 0, 6.283); ctx.fill(); }
  }
  function textOn(ctx, face, x, y, z, text, px, color, glow) {
    if (!LOD) return;
    const p = P(x, y, z);
    ctx.save();
    ctx.setTransform(ctxScale.a, ctxScale.b, ctxScale.c, ctxScale.d, ctxScale.e, ctxScale.f);
    ctx.translate(p[0], p[1]);
    ctx.transform(1, face === "L" ? 0.5 : -0.5, 0, 1, 0, 0);
    ctx.font = "800 " + px + "px Manrope, Arial, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (glow && lights()) { ctx.shadowColor = color; ctx.shadowBlur = 8; }
    ctx.fillStyle = color; ctx.fillText(text, 0, 0);
    ctx.restore();
  }
  let ctxScale = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  // a soft light sprite for lamps and headlights, drawn additively at night
  let glowImg = null;
  function glow() {
    if (glowImg) return glowImg;
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,214,140,.85)"); gr.addColorStop(0.35, "rgba(255,190,110,.35)"); gr.addColorStop(1, "rgba(255,170,90,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (glowImg = c);
  }

  /* ================= Buildings you own ================= */
  // Each draws inside its lot rectangle (x0..x1, y0..y1) and returns its roof height for picking.
  const ins = (o, k, front) => ({ x0: o.x0 + k, y0: o.y0 + k, x1: o.x1 - k, y1: o.y1 - (front == null ? k : front) });
  function level(a) {
    const t = Hd().TYPES[a.type];
    let n = a.ups.length;
    if (a.type === "str") n = t.interiors.findIndex((x) => x.id === a.interior) * 2;
    return Math.min(4, n);
  }
  function awning(ctx, b, z, depth, c1, c2) {
    const n = Math.max(3, Math.round((b.x1 - b.x0) * 4)), w = (b.x1 - b.x0) / n;
    for (let i = 0; i < n; i++) fillPoly(ctx, [P(b.x0 + i * w, b.y1, z), P(b.x0 + (i + 1) * w, b.y1, z), P(b.x0 + (i + 1) * w, b.y1 + depth, z - 5), P(b.x0 + i * w, b.y1 + depth, z - 5)], col(i % 2 ? c2 : c1));
  }
  function acUnits(ctx, b, z, n) { for (let i = 0; i < n; i++) { const x = b.x0 + 0.2 + i * 0.35; box(ctx, x, b.y0 + 0.2, x + 0.22, b.y0 + 0.42, z, 5, "#aeb6bf"); } }
  function solar(ctx, b, z) { const p = [[b.x0 + 0.15, b.y0 + 0.15], [b.x1 - 0.15, b.y0 + 0.15], [b.x1 - 0.15, b.y1 - 0.15], [b.x0 + 0.15, b.y1 - 0.15]]; fillPoly(ctx, p.map((q) => P(q[0], q[1], z + 1)), col("#2b4f8a")); if (LOD) { ctx.strokeStyle = col("#7fa8e0"); ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 1; i < 4; i++) { const x = b.x0 + 0.15 + ((b.x1 - b.x0 - 0.3) * i) / 4; const a = P(x, b.y0 + 0.15, z + 1.2), c = P(x, b.y1 - 0.15, z + 1.2); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); } ctx.stroke(); } }
  function flag(ctx, x, y, z, c) { const p = P(x, y, z); ctx.strokeStyle = col("#ddd"); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 14); ctx.stroke(); const w = Math.sin(T * 4 + x) * 1.5; ctx.fillStyle = col(c); ctx.beginPath(); ctx.moveTo(p[0], p[1] - 14); ctx.lineTo(p[0] + 8, p[1] - 12 + w); ctx.lineTo(p[0], p[1] - 9); ctx.fill(); }
  function neon(ctx, face, a0, a1, fixed, z, c) { const on = Math.sin(T * 3 + a0 * 5) > -0.85; band(ctx, face, a0, a1, fixed, z, z + 3, on ? (lights() ? c : col(c)) : col("#333")); }
  function parkedCar(ctx, x, y, c, along) { const l = 0.42, w = 0.24; if (along === "y") box(ctx, x, y, x + w, y + l, 0, 5, c); else box(ctx, x, y, x + l, y + w, 0, 5, c); }

  const DRAW = {
    vending(ctx, o) { return 0; },
    laundromat(ctx, o) {
      const b = ins(o, 0.28), L = o.L, h = 30;
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#d9dee4", { top: roof("#9aa4ae") });
      band(ctx, "L", b.x0, b.x1, b.y1, h - 9, h - 2, col("#1fb7d6"));
      textOn(ctx, "L", (b.x0 + b.x1) / 2, b.y1, h - 5.5, "LAUNDRY", 6, "#062b36");
      windows(ctx, "L", b.x0, b.x1, b.y1, 2, 18, 1, 4, o.seed, 90, "#6fa9c9", { w: 0.75, h: 0.85 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 4, 16, 1, 3, o.seed + 3, 70, "#6fa9c9");
      if (L >= 1) awning(ctx, b, h - 10, 0.22, "#1fb7d6", "#f4f8fb");
      if (L >= 2) acUnits(ctx, b, h, 2);
      if (L >= 3) neon(ctx, "L", b.x0 + 0.1, b.x1 - 0.1, b.y1, h + 1, "#38e1ff");
      if (L >= 4) flag(ctx, b.x1 - 0.1, b.y0 + 0.1, h, "#d4af37");
      return h + 6;
    },
    carwash(ctx, o) {
      const b = ins(o, 0.22), L = o.L, h = 24;
      flat(ctx, o.x0 + 0.1, o.y0 + 0.1, o.x1 - 0.1, o.y1 - 0.1, 0.5, col("#596470"));
      const t = { x0: b.x0 + 0.1, y0: b.y0 + 0.35, x1: b.x1 - 0.1, y1: b.y1 - 0.45 };
      box(ctx, t.x0, t.y0, t.x1, t.y1, 0, h, "#2f6fb5", { top: roof("#e5edf4") });
      band(ctx, "R", t.y0 + 0.12, t.y1 - 0.12, t.x1, 0, h - 7, col("#0d1a26"));
      band(ctx, "L", t.x0, t.x1, t.y1, h - 8, h - 1, col("#7fd3ff"));
      textOn(ctx, "L", (t.x0 + t.x1) / 2, t.y1, h - 4.5, "CAR WASH", 5.2, "#06233a");
      if (!o.idle && LOD) for (let i = 0; i < 4; i++) { const k = (T * 0.6 + i / 4) % 1, p = P(t.x1 + 0.1 + k * 0.4, (t.y0 + t.y1) / 2 + Math.sin(i * 2 + T) * 0.15, 6 + k * 18); ctx.fillStyle = "rgba(220,240,255," + (0.7 - k * 0.6).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(p[0], p[1], 2 + k * 2.5, 0, 6.283); ctx.fill(); }
      if (L >= 1) for (let i = 0; i < 2; i++) box(ctx, t.x0 + 0.15 + i * 0.4, t.y1 + 0.18, t.x0 + 0.25 + i * 0.4, t.y1 + 0.28, 0, 10, "#f2b134");
      if (L >= 2) parkedCar(ctx, b.x0 + 0.05, b.y1 - 0.3, "#e0445e");
      if (L >= 3) neon(ctx, "L", t.x0 + 0.05, t.x1 - 0.05, t.y1, h + 1, "#4fb3ff");
      if (L >= 4) flag(ctx, t.x1, t.y0, h, "#d4af37");
      return h + 6;
    },
    restaurant(ctx, o) {
      const b = ins(o, 0.25, 0.5), L = o.L, h = 28;
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#c9674a", { top: roof("#6b3a2c") });
      windows(ctx, "L", b.x0, b.x1, b.y1, 2, 16, 1, 3, o.seed, 100, "#f0c27a", { w: 0.7, h: 0.8 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 4, 16, 1, 3, o.seed + 1, 90, "#f0c27a");
      awning(ctx, b, h - 8, 0.2, "#e0445e", "#fff3e0");
      band(ctx, "L", b.x0 + 0.2, b.x1 - 0.2, b.y1, h + 1, h + 8, col("#2a1a14"));
      textOn(ctx, "L", (b.x0 + b.x1) / 2, b.y1, h + 4.5, "DINER", 5.5, "#ffb35a", true);
      const cp = P(b.x0 + 0.3, b.y0 + 0.3, h); box(ctx, b.x0 + 0.2, b.y0 + 0.2, b.x0 + 0.4, b.y0 + 0.4, h, 8, "#7a4a3a");
      if (!o.idle && LOD) for (let i = 0; i < 3; i++) { const k = (T * 0.35 + i / 3) % 1; ctx.fillStyle = "rgba(200,200,200," + (0.45 - k * 0.45).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(cp[0] + 3 + k * 6, cp[1] - 10 - k * 16, 2 + k * 3, 0, 6.283); ctx.fill(); }
      if (L >= 1) for (let i = 0; i < 3; i++) { const x = b.x0 + 0.2 + i * ((b.x1 - b.x0 - 0.4) / 2), y = b.y1 + 0.3; box(ctx, x - 0.06, y - 0.06, x + 0.06, y + 0.06, 0, 5, "#8a6a4a"); const p = P(x, y, 13); ctx.fillStyle = col(i % 2 ? "#ffd23f" : "#e0445e"); ctx.beginPath(); ctx.ellipse(p[0], p[1], 7, 3.5, 0, 0, 6.283); ctx.fill(); }
      if (L >= 2) acUnits(ctx, b, h, 1);
      if (L >= 3) neon(ctx, "R", b.y0 + 0.1, b.y1 - 0.1, b.x1, h - 3, "#ff6b3d");
      if (L >= 4) flag(ctx, b.x1 - 0.1, b.y0 + 0.1, h, "#d4af37");
      return h + 10;
    },
    rental(ctx, o) {
      const r = rnd(o.seed), b = ins(o, 0.4, 0.55), L = o.L, h = 18;
      const wall = pick(r, ["#efe3c8", "#dfe7ef", "#f1d6c9", "#d9e8d2"]), rf = pick(r, ["#8c3b2a", "#3c4a5c", "#5a3c2a", "#2f5a4a"]);
      flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col(lawn("#6aa84f")));
      flat(ctx, b.x0 + 0.5, b.y1, b.x0 + 0.75, o.y1 - 0.05, 0.6, col("#c9c3b5"));
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, wall);
      gable(ctx, b.x0 - 0.06, b.y0 - 0.06, b.x1 + 0.06, b.y1 + 0.06, h, 12, rf, wall);
      band(ctx, "L", b.x0 + 0.5, b.x0 + 0.75, b.y1, 0, 11, col("#5a3a22"));
      windows(ctx, "L", b.x0 + 0.8, b.x1, b.y1, 4, 10, 1, 2, o.seed, 80, "#5b7fa6");
      windows(ctx, "R", b.y0, b.y1, b.x1, 4, 10, 1, 2, o.seed + 2, 60, "#5b7fa6");
      if (a(o).ups.includes("solar")) { const p1 = P(b.x0 + 0.1, (b.y0 + b.y1) / 2 + 0.05, h + 11), p2 = P(b.x1 - 0.1, (b.y0 + b.y1) / 2 + 0.05, h + 11), p3 = P(b.x1 - 0.1, b.y1, h + 1), p4 = P(b.x0 + 0.1, b.y1, h + 1); fillPoly(ctx, [p1, p2, p3, p4], col("#2b4f8a")); }
      tree(ctx, o.x1 - 0.3, o.y1 - 0.35, 0.9, o.seed);
      if (L >= 1 || a(o).ups.includes("garden")) { tree(ctx, o.x0 + 0.3, o.y1 - 0.3, 0.7, o.seed + 1); }
      if (L >= 2) parkedCar(ctx, b.x1 + 0.06, b.y1 - 0.25, pick(r, ["#e0445e", "#4f8cff", "#f2f2f2", "#2fd28a"]), "y");
      if (L >= 3 && LOD) { ctx.fillStyle = col("#ffffff"); for (let i = 0; i < 6; i++) { const p = P(o.x0 + 0.1 + i * 0.3, o.y1 - 0.08, 3); ctx.fillRect(p[0] - 0.5, p[1] - 3, 1, 4); } }
      if (L >= 4) { flat(ctx, o.x0 + 0.1, o.y0 + 0.1, o.x0 + 0.55, o.y0 + 0.7, 0.8, col("#3bb7e8")); }
      return h + 14;
    },
    str(ctx, o) {
      const b = ins(o, 0.3, 0.42), L = o.L, h = 46 + (L >= 2 ? 8 : 0) + (L >= 4 ? 8 : 0);
      const c = ["#f0b48a", "#e5a1b8", "#b6d7e8"][Math.min(2, Math.floor(L / 2))];
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, c, { top: roof("#8a5a4a") });
      const floors = Math.round(h / 12);
      windows(ctx, "L", b.x0, b.x1, b.y1, 3, h - 6, floors, 3, o.seed, 75, "#6c8fb2", { w: 0.6, h: 0.55 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 3, h - 6, floors, 2, o.seed + 9, 65, "#6c8fb2", { w: 0.55, h: 0.55 });
      if (LOD) for (let f = 1; f < floors; f++) band(ctx, "L", b.x0 - 0.02, b.x1 + 0.02, b.y1 + 0.06, f * 12 - 1, f * 12 + 1.5, col("#ffffff", 0.95));
      box(ctx, b.x0 + 0.3, b.y0 + 0.3, b.x1 - 0.3, b.y1 - 0.3, h, 4, "#ff9f6b");
      if (L >= 3) { flat(ctx, b.x0 + 0.1, b.y0 + 0.1, b.x0 + 0.55, b.y0 + 0.55, h + 0.5, col("#3bb7e8")); }
      if (L >= 4) flag(ctx, b.x1 - 0.1, b.y0 + 0.1, h, "#d4af37");
      tree(ctx, o.x0 + 0.25, o.y1 - 0.2, 0.75, o.seed);
      return h + 8;
    },
    commercial(ctx, o) {
      const b = ins(o, 0.25, 0.4), L = o.L, h = 38 + (L >= 2 ? 6 : 0);
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#5f6e82", { top: roof("#3b4554") });
      band(ctx, "L", b.x0, b.x1, b.y1, 1, 15, col("#9fd1ff", LEFT));
      if (lights()) band(ctx, "L", b.x0 + 0.05, b.x1 - 0.05, b.y1, 2, 14, "rgba(255,226,160,.75)");
      windows(ctx, "L", b.x0, b.x1, b.y1, 18, h - 20, 2, 4, o.seed, 60, "#8fb8e0");
      windows(ctx, "R", b.y0, b.y1, b.x1, 4, h - 6, 3, 3, o.seed + 4, 55, "#8fb8e0");
      band(ctx, "L", b.x0, b.x1, b.y1, 15, 18, col(o.tenant ? "#d4af37" : "#9aa3b2"));
      if (!o.tenant && LOD) textOn(ctx, "L", (b.x0 + b.x1) / 2, b.y1, 8, "FOR LEASE", 4.6, "#ffffff");
      if (L >= 1) awning(ctx, b, 16, 0.18, "#2b3a4f", "#9fb0cc");
      if (L >= 3) acUnits(ctx, b, h, 2);
      if (L >= 4) flag(ctx, b.x1 - 0.1, b.y0 + 0.1, h, "#d4af37");
      return h + 6;
    },
    apartment(ctx, o) {
      const b = ins(o, 0.32, 0.5), L = o.L, h = 78 + L * 8, floors = Math.round(h / 13);
      flat(ctx, o.x0 + 0.08, o.y0 + 0.08, o.x1 - 0.08, o.y1 - 0.08, 0.3, col(lawn("#69a64e")));
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#a65a3c", { top: roof("#5a3326") });
      windows(ctx, "L", b.x0, b.x1, b.y1, 4, h - 8, floors, 5, o.seed, Math.round(35 + 60 * (o.occ || 0)), "#4b6a8a", { w: 0.5, h: 0.5 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 4, h - 8, floors, 5, o.seed + 7, Math.round(30 + 60 * (o.occ || 0)), "#4b6a8a", { w: 0.5, h: 0.5 });
      band(ctx, "L", b.x0 + 0.95, b.x1 - 0.95, b.y1, 0, 10, col("#2a1a12"));
      box(ctx, b.x0 + 0.25, b.y0 + 0.25, b.x0 + 0.55, b.y0 + 0.55, h, 9, "#7a5a44");
      if (L >= 1) band(ctx, "L", b.x0, b.x1, b.y1 + 0.01, 10, 12, col("#e8d6b0"));
      if (L >= 2) { box(ctx, b.x1 - 0.8, b.y1 - 0.7, b.x1 - 0.2, b.y1 - 0.2, h, 3, "#3bb7e8"); }
      if (a(o).ups.includes("solar")) solar(ctx, { x0: b.x0 + 0.7, y0: b.y0 + 0.1, x1: b.x1 - 1, y1: b.y1 - 0.9 }, h);
      if (L >= 4) flag(ctx, b.x1 - 0.1, b.y0 + 0.1, h, "#d4af37");
      tree(ctx, o.x0 + 0.25, o.y1 - 0.22, 0.9, o.seed); tree(ctx, o.x1 - 0.22, o.y1 - 0.25, 0.9, o.seed + 1);
      return h + 12;
    },
    warehouse(ctx, o) {
      const b = ins(o, 0.2, 0.6), L = o.L, h = 30;
      flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.4, col("#6f6c66"));
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#8a939c", { top: roof("#6d757d") });
      if (LOD) { ctx.strokeStyle = col("#5d656d"); ctx.lineWidth = 0.7; ctx.beginPath(); for (let i = 1; i < 10; i++) { const x = b.x0 + ((b.x1 - b.x0) * i) / 10, p1 = P(x, b.y0, h), p2 = P(x, b.y1, h); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); } ctx.stroke(); }
      const doors = 3 + (a(o).ups.includes("docks") ? 1 : 0);
      for (let i = 0; i < doors; i++) { const w = (b.x1 - b.x0) / doors, x = b.x0 + i * w + w * 0.2; band(ctx, "L", x, x + w * 0.6, b.y1, 0, 15, col("#f2b134")); }
      if (a(o).ups.includes("solar")) solar(ctx, b, h);
      if (o.tenant) { box(ctx, b.x0 + 0.3, b.y1 + 0.1, b.x0 + 1.1, b.y1 + 0.42, 0, 12, "#e8edf2"); box(ctx, b.x0 + 1.1, b.y1 + 0.12, b.x0 + 1.35, b.y1 + 0.4, 0, 9, "#e0445e"); }
      else if (LOD) textOn(ctx, "L", (b.x0 + b.x1) / 2, b.y1, h - 6, "FOR LEASE", 6, "#ffffff");
      if (a(o).ups.includes("cold")) box(ctx, b.x1 - 0.6, b.y0 + 0.2, b.x1 - 0.2, b.y0 + 0.6, h, 6, "#bfe6ff");
      if (L >= 3) flag(ctx, b.x1 - 0.1, b.y0 + 0.1, h, "#d4af37");
      return h + 8;
    },
    hotel(ctx, o) {
      const b = ins(o, 0.35, 0.7), L = o.L, h = 140 + L * 12, floors = Math.round(h / 12);
      flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col("#cbb98f"));
      flat(ctx, o.x0 + 0.3, o.y1 - 0.62, o.x0 + 1.1, o.y1 - 0.15, 0.6, col("#38c3ea"));
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#2c3557", { top: roof("#1f2640") });
      windows(ctx, "L", b.x0, b.x1, b.y1, 14, h - 22, floors - 2, 5, o.seed, 72, "#40507a", { w: 0.55, h: 0.5 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 14, h - 22, floors - 2, 5, o.seed + 5, 66, "#40507a", { w: 0.55, h: 0.5 });
      band(ctx, "L", b.x0, b.x1, b.y1, 0, 12, col("#d4af37"));
      band(ctx, "L", b.x0 + 0.6, b.x1 - 0.6, b.y1 + 0.25, 11, 13, col("#e8c25a"));
      band(ctx, "L", b.x0 + 0.1, b.x1 - 0.1, b.y1, h - 10, h - 1, col("#121626"));
      textOn(ctx, "L", (b.x0 + b.x1) / 2, b.y1, h - 5.5, "HOTEL", 7, "#f6dc8a", true);
      if (a(o).ups.includes("pool")) flat(ctx, b.x0 + 0.15, b.y0 + 0.15, b.x1 - 0.5, b.y1 - 0.5, h + 0.5, col("#38c3ea"));
      if (a(o).ups.includes("conf")) box(ctx, o.x1 - 0.75, o.y0 + 0.2, o.x1 - 0.1, o.y0 + 1.4, 0, 18, "#3b4568");
      if (L >= 2 && lights()) { const p = P(b.x1, b.y0, h); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5 * NIGHT; ctx.drawImage(glow(), p[0] - 20, p[1] - 30, 40, 40); ctx.restore(); }
      if (L >= 4) flag(ctx, b.x1 - 0.1, b.y0 + 0.1, h, "#d4af37");
      return h + 10;
    },
    office(ctx, o) {
      const b = ins(o, 0.38, 0.6), L = o.L, h = 190 + L * 14, floors = Math.round(h / 11);
      flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col("#a6abb2"));
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#2b4a6e", { top: roof("#203a57") });
      windows(ctx, "L", b.x0, b.x1, b.y1, 8, h - 10, floors, 6, o.seed, Math.round(25 + 60 * (o.occ || 0)), "#7fb6e8", { w: 0.75, h: 0.6 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 8, h - 10, floors, 6, o.seed + 3, Math.round(20 + 60 * (o.occ || 0)), "#7fb6e8", { w: 0.75, h: 0.6 });
      const k = 0.35; box(ctx, b.x0 + k, b.y0 + k, b.x1 - k, b.y1 - k, h, 14, "#3a6290", { top: roof("#28466a") });
      const tip = P((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, h + 14);
      ctx.strokeStyle = col("#c9d1db"); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(tip[0], tip[1] - 22); ctx.stroke();
      ctx.fillStyle = Math.sin(T * 3) > 0 ? "#ff3b3b" : "#5a1010"; ctx.beginPath(); ctx.arc(tip[0], tip[1] - 22, 2, 0, 6.283); ctx.fill();
      if (L >= 2) band(ctx, "L", b.x0, b.x1, b.y1, h - 4, h, col("#d4af37"));
      if (L >= 4) neon(ctx, "R", b.y0 + 0.1, b.y1 - 0.1, b.x1, h - 8, "#7fc4ff");
      return h + 38;
    },
    mall(ctx, o) {
      const b = ins(o, 0.15, 1.05), L = o.L, h = 34;
      flat(ctx, o.x0 + 0.05, b.y1 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.4, col("#4a4f57"));
      if (LOD) { ctx.strokeStyle = col("#d8dbe0"); ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i <= 8; i++) { const x = o.x0 + 0.15 + i * 0.33, p1 = P(x, b.y1 + 0.15, 0.5), p2 = P(x, b.y1 + 0.55, 0.5); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); } ctx.stroke(); }
      const r = rnd(o.seed + 11); for (let i = 0; i < 4 + L; i++) parkedCar(ctx, o.x0 + 0.2 + Math.floor(r() * 8) * 0.33, b.y1 + 0.2 + (r() > 0.5 ? 0 : 0.45), pick(r, ["#e0445e", "#4f8cff", "#f2f2f2", "#2fd28a", "#ffd23f"]), "y");
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#6b4d8a", { top: roof("#4b3563") });
      const colors = ["#ff7ad9", "#ffd27a", "#7fc4ff", "#3fd98d", "#ff9f6b", "#c3a6ff"], n = 6, w = (b.x1 - b.x0) / n;
      for (let i = 0; i < n; i++) { const leased = i < Math.round(n * (o.occ || 0)); band(ctx, "L", b.x0 + i * w + 0.05, b.x0 + (i + 1) * w - 0.05, b.y1, 1, 15, leased ? (lights() ? colors[i] : col(colors[i], LEFT)) : col("#3a3340")); }
      band(ctx, "L", b.x0, b.x1, b.y1, h - 9, h - 1, col("#ff7ad9"));
      textOn(ctx, "L", (b.x0 + b.x1) / 2, b.y1, h - 5, "SHOPPING CENTER", 5.4, "#2a0d22");
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, ap = P(cx, cy, h + 18);
      fillPoly(ctx, [P(cx - 0.6, cy + 0.6, h), P(cx + 0.6, cy + 0.6, h), ap], col("#9fd8ff", LEFT));
      fillPoly(ctx, [P(cx + 0.6, cy + 0.6, h), P(cx + 0.6, cy - 0.6, h), ap], col("#9fd8ff", RIGHT));
      if (a(o).ups.includes("cinema")) { box(ctx, b.x1 - 0.8, b.y0 + 0.1, b.x1 - 0.1, b.y0 + 0.7, h, 10, "#2a1b38"); neon(ctx, "L", b.x1 - 0.8, b.x1 - 0.1, b.y0 + 0.7, h + 4, "#ffd23f"); }
      if (a(o).ups.includes("solar")) solar(ctx, { x0: b.x0 + 0.1, y0: b.y0 + 0.1, x1: b.x0 + 0.9, y1: b.y1 - 0.1 }, h);
      if (L >= 4) flag(ctx, b.x1 - 0.1, b.y0 + 0.1, h, "#d4af37");
      return h + 20;
    },
  };
  const a = (o) => o.a;

  /* Construction site: fenced dirt, scaffolding rising with progress, a crane. */
  function site(ctx, o, p, type) {
    flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.5, col("#8a7352"));
    const big = o.x1 - o.x0 > 2.5, b = ins(o, big ? 0.35 : 0.3, big ? 0.6 : 0.45);
    const full = { laundromat: 30, carwash: 24, restaurant: 28, rental: 30, str: 46, commercial: 38, apartment: 78, warehouse: 30, hotel: 140, office: 190, mall: 34 }[type] || 40;
    const h = Math.max(4, full * (0.08 + 0.92 * p));
    box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h * 0.85, "#b9b2a5", { top: "#8f887c" });
    if (LOD) {
      ctx.strokeStyle = col("#f2b134"); ctx.lineWidth = 0.8; ctx.beginPath();
      for (let z = 0; z <= h; z += 10) { const q = [P(b.x0, b.y1 + 0.05, z), P(b.x1 + 0.05, b.y1 + 0.05, z), P(b.x1 + 0.05, b.y0, z)]; ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(q[1][0], q[1][1]); ctx.lineTo(q[2][0], q[2][1]); }
      [[b.x0, b.y1 + 0.05], [b.x1 + 0.05, b.y1 + 0.05], [b.x1 + 0.05, b.y0], [(b.x0 + b.x1) / 2, b.y1 + 0.05]].forEach(([x, y]) => { const q1 = P(x, y, 0), q2 = P(x, y, h); ctx.moveTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]); });
      ctx.stroke();
    }
    // crane
    const cx = b.x0 + 0.15, cy = b.y0 + 0.15, mh = Math.max(full, 40) + 26, base = P(cx, cy, 0), top = P(cx, cy, mh);
    ctx.strokeStyle = col("#f2b134"); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
    const ang = T * 0.35, jl = big ? 2.4 : 1.7, jx = cx + Math.cos(ang) * jl, jy = cy + Math.sin(ang) * jl, je = P(jx, jy, mh), bx = P(cx - Math.cos(ang) * 0.6, cy - Math.sin(ang) * 0.6, mh);
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx[0], bx[1]); ctx.lineTo(je[0], je[1]); ctx.stroke();
    ctx.fillStyle = col("#555"); ctx.fillRect(bx[0] - 3, bx[1] - 2, 6, 5);
    const hook = P(jx, jy, mh - 18 - Math.sin(T) * 6); ctx.strokeStyle = col("#333"); ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(je[0], je[1]); ctx.lineTo(hook[0], hook[1]); ctx.stroke();
    ctx.fillStyle = col("#c94f3a"); ctx.fillRect(hook[0] - 3, hook[1], 6, 3);
    // fence
    if (LOD) { ctx.strokeStyle = col("#e8e8e8"); ctx.lineWidth = 0.8; ctx.beginPath(); const f = [P(o.x0 + 0.08, o.y1 - 0.08, 4), P(o.x1 - 0.08, o.y1 - 0.08, 4), P(o.x1 - 0.08, o.y0 + 0.08, 4)]; ctx.moveTo(f[0][0], f[0][1]); ctx.lineTo(f[1][0], f[1][1]); ctx.lineTo(f[2][0], f[2][1]); ctx.stroke(); }
    return mh;
  }

  /* ================= Other people's buildings and landmarks ================= */
  function filler(ctx, lot, o) {
    const r = rnd(lot.seed), d = lot.district, big = lot.s === 3;
    if (d === "suburbs") {
      flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col(lawn("#6aa84f")));
      const subs = big ? [[0, 0], [1.5, 0], [0, 1.5], [1.5, 1.5]] : [[0.2, 0.2]], sz = big ? 1.5 : 1.6;
      subs.forEach(([sx, sy], i) => {
        const wall = pick(r, ["#efe3c8", "#dfe7ef", "#f1d6c9", "#e8e0f0", "#d9e8d2"]), rf = pick(r, ["#8c3b2a", "#3c4a5c", "#5a3c2a", "#2f5a4a", "#6a4a7a"]);
        const x0 = o.x0 + sx + 0.3, y0 = o.y0 + sy + 0.3, x1 = x0 + sz - 0.65, y1 = y0 + sz - 0.75;
        box(ctx, x0, y0, x1, y1, 0, 14, wall); gable(ctx, x0 - 0.05, y0 - 0.05, x1 + 0.05, y1 + 0.05, 14, 9, rf, wall);
        windows(ctx, "L", x0, x1, y1, 3, 8, 1, 2, lot.seed + i, 65, "#5b7fa6");
        if (r() > 0.4) tree(ctx, x1 + 0.2, y1 + 0.25, 0.7, lot.seed + i);
      });
      return 26;
    }
    if (d === "downtown" && lot.area !== "oldtown") {
      flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col("#9ea3aa"));
      const k = big ? 0.4 : 0.3, b = ins(o, k), h = Math.round((big ? 110 : 70) + r() * (big ? 120 : 70)), c = pick(r, ["#4a5a70", "#5a6a7a", "#3e6a78", "#6a6f78", "#2f4f6f"]);
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, c, { top: roof("#3a4250") });
      const fl = Math.round(h / 10);
      windows(ctx, "L", b.x0, b.x1, b.y1, 4, h - 6, fl, big ? 5 : 3, lot.seed, 45, "#8fb8e0", { w: 0.7, h: 0.55 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 4, h - 6, fl, big ? 5 : 3, lot.seed + 1, 40, "#8fb8e0", { w: 0.7, h: 0.55 });
      if (big && r() > 0.4) box(ctx, b.x0 + 0.4, b.y0 + 0.4, b.x1 - 0.4, b.y1 - 0.4, h, 18, c, { top: roof("#3a4250") });
      return h + 18;
    }
    if (d === "downtown") { // Old Town brownstones
      const b = ins(o, 0.2, 0.3), h = Math.round(36 + r() * 22), c = pick(r, ["#8a5a44", "#7a4a3a", "#9a6a4a", "#6e5a4a"]);
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, c, { top: roof("#4a3228") });
      band(ctx, "L", b.x0, b.x1, b.y1, h - 4, h, col("#e8d6b0"));
      windows(ctx, "L", b.x0, b.x1, b.y1, 4, h - 8, Math.round(h / 12), 4, lot.seed, 55, "#4b6a8a", { w: 0.45, h: 0.6 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 4, h - 8, Math.round(h / 12), 3, lot.seed + 1, 50, "#4b6a8a", { w: 0.45, h: 0.6 });
      return h + 4;
    }
    if (d === "shopping") {
      flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col("#b0a89c"));
      const b = ins(o, 0.25, 0.5), h = Math.round(24 + r() * 16), c = pick(r, ["#e8dccb", "#d7e3ea", "#efd9e4", "#e9e3c8"]), accent = pick(r, ["#ff7ad9", "#4fb3ff", "#ff9f6b", "#3fd98d", "#ffd23f"]);
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, c, { top: roof("#8a8f96") });
      band(ctx, "L", b.x0 + 0.05, b.x1 - 0.05, b.y1, 2, 13, col("#9fd1ff", LEFT));
      if (lights()) band(ctx, "L", b.x0 + 0.1, b.x1 - 0.1, b.y1, 3, 12, "rgba(255,226,160,.7)");
      band(ctx, "L", b.x0, b.x1, b.y1, h - 7, h - 1, lights() ? accent : col(accent));
      awning(ctx, b, 14, 0.16, accent, "#ffffff");
      return h + 2;
    }
    if (d === "university") {
      flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col(lawn("#5f9f4a")));
      const b = ins(o, 0.3, big ? 0.7 : 0.45), h = Math.round((big ? 46 : 34) + r() * 18);
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#9a4e3a", { top: roof("#4f6a4a") });
      windows(ctx, "L", b.x0, b.x1, b.y1, 4, h - 8, Math.round(h / 13), big ? 6 : 3, lot.seed, 60, "#e8d9b0", { w: 0.4, h: 0.6 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 4, h - 8, Math.round(h / 13), big ? 5 : 3, lot.seed + 1, 50, "#e8d9b0", { w: 0.4, h: 0.6 });
      if (big) { const p = P((b.x0 + b.x1) / 2, b.y1, h); fillPoly(ctx, [P(b.x0 + 0.5, b.y1, h), P(b.x1 - 0.5, b.y1, h), [p[0], p[1] - 12]], col("#e8d9b0", LEFT)); }
      tree(ctx, o.x0 + 0.2, o.y1 - 0.2, 0.8, lot.seed); tree(ctx, o.x1 - 0.25, o.y1 - 0.2, 0.8, lot.seed + 1);
      return h + 12;
    }
    if (d === "boardwalk") {
      flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col("#e2cf9e"));
      const c = pick(r, ["#f7c6c7", "#bfe6e0", "#fde9a9", "#c9d8f7", "#f3d1b0"]), accent = pick(r, ["#e0445e", "#2bb7e0", "#ff9f6b", "#3fd98d"]);
      if (big) {
        const b = ins(o, 0.45, 0.8), h = Math.round(80 + r() * 50);
        box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, c, { top: roof("#d8d0c0") });
        windows(ctx, "L", b.x0, b.x1, b.y1, 4, h - 6, Math.round(h / 11), 5, lot.seed, 60, "#6c9fc2", { w: 0.6, h: 0.5 });
        windows(ctx, "R", b.y0, b.y1, b.x1, 4, h - 6, Math.round(h / 11), 4, lot.seed + 1, 55, "#6c9fc2", { w: 0.6, h: 0.5 });
        flat(ctx, o.x0 + 0.3, o.y1 - 0.65, o.x1 - 1.2, o.y1 - 0.2, 0.6, col("#38c3ea"));
        return h + 4;
      }
      const b = ins(o, 0.3, 0.5), h = Math.round(20 + r() * 14);
      box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, c, { top: roof("#c9b89a") });
      windows(ctx, "L", b.x0, b.x1, b.y1, 2, h - 4, 1, 3, lot.seed, 80, "#6c9fc2", { w: 0.7, h: 0.6 });
      awning(ctx, b, h - 6, 0.2, accent, "#ffffff");
      const u = P(o.x1 - 0.3, o.y1 - 0.25, 12); ctx.fillStyle = col(accent); ctx.beginPath(); ctx.ellipse(u[0], u[1], 7, 3, 0, 0, 6.283); ctx.fill();
      return h + 4;
    }
    // industrial
    flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col("#77746c"));
    const b = ins(o, 0.3, big ? 0.9 : 0.45), h = Math.round(28 + r() * 16);
    box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, pick(r, ["#8d8578", "#7d8790", "#94806a"]), { top: roof("#5d5750") });
    const n = big ? 5 : 3, w = (b.x1 - b.x0) / n;
    for (let i = 0; i < n; i++) fillPoly(ctx, [P(b.x0 + i * w, b.y0, h), P(b.x0 + i * w, b.y1, h), P(b.x0 + (i + 0.5) * w, b.y1, h + 8), P(b.x0 + (i + 0.5) * w, b.y0, h + 8)], col(roof("#6d6760"), 0.9));
    windows(ctx, "L", b.x0, b.x1, b.y1, h - 12, 8, 1, n * 2, lot.seed, 70, "#a8c2cc");
    const sx = b.x1 - 0.3, sy = b.y0 + 0.3, sh = h + 30; box(ctx, sx - 0.12, sy - 0.12, sx + 0.12, sy + 0.12, 0, sh, "#9a6a5a");
    if (LOD) { const sp = P(sx, sy, sh); for (let i = 0; i < 3; i++) { const k = (T * 0.25 + i / 3 + lot.rank) % 1; ctx.fillStyle = "rgba(210,210,210," + (0.5 - k * 0.5).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(sp[0] + k * 14, sp[1] - k * 22, 3 + k * 6, 0, 6.283); ctx.fill(); } }
    if (big) { const c = P(o.x0 + 0.7, o.y1 - 0.5, 0); ctx.fillStyle = col("#c9ccd0", RIGHT); ctx.fillRect(c[0] - 12, c[1] - 22, 24, 22); ctx.fillStyle = col("#dde0e4"); ctx.beginPath(); ctx.ellipse(c[0], c[1] - 22, 12, 6, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = col("#c9ccd0", LEFT); ctx.beginPath(); ctx.ellipse(c[0], c[1], 12, 6, 0, 0, Math.PI); ctx.fill(); }
    return sh;
  }
  function emptyLot(ctx, lot, o) {
    const paved = ["downtown", "shopping", "industrial"].includes(lot.district);
    flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col(paved ? "#9a8f78" : lawn("#78b35c")));
    const r = rnd(lot.seed);
    if (!paved) for (let i = 0; i < (lot.s === 3 ? 3 : 1); i++) tree(ctx, o.x0 + 0.4 + r() * (lot.s - 0.8), o.y0 + 0.4 + r() * (lot.s - 0.8), 0.8, lot.seed + i);
    return 10;
  }
  function forSale(ctx, lot, o, hot) {
    const paved = ["downtown", "shopping", "industrial"].includes(lot.district);
    flat(ctx, o.x0 + 0.06, o.y0 + 0.06, o.x1 - 0.06, o.y1 - 0.06, 0.3, col(paved ? "#a59b86" : lawn("#7cb662")));
    if (LOD) { const r = rnd(lot.seed); ctx.fillStyle = col(paved ? "#8f8571" : lawn("#6aa452")); for (let i = 0; i < 7; i++) { const p = P(o.x0 + 0.3 + r() * (lot.s - 0.6), o.y0 + 0.3 + r() * (lot.s - 0.6), 0.4); ctx.fillRect(p[0] - 2, p[1] - 1, 4, 2); } if (!paved && lot.s === 3) tree(ctx, o.x0 + 0.5, o.y0 + 0.6, 0.8, lot.seed); }
    if (view.showLots || hot) {
      ctx.save(); ctx.setLineDash([5, 4]); ctx.lineDashOffset = -T * 12; ctx.strokeStyle = hot ? "#fff1b8" : "rgba(246,220,138,.8)"; ctx.lineWidth = hot ? 2.4 : 1.3;
      ctx.beginPath(); poly(ctx, [P(o.x0 + 0.1, o.y0 + 0.1, 0.5), P(o.x1 - 0.1, o.y0 + 0.1, 0.5), P(o.x1 - 0.1, o.y1 - 0.1, 0.5), P(o.x0 + 0.1, o.y1 - 0.1, 0.5)]); ctx.stroke(); ctx.restore();
      ctx.fillStyle = "rgba(246,220,138," + (0.1 + 0.06 * Math.sin(T * 2.5)).toFixed(3) + ")"; ctx.beginPath(); poly(ctx, [P(o.x0 + 0.1, o.y0 + 0.1, 0.5), P(o.x1 - 0.1, o.y0 + 0.1, 0.5), P(o.x1 - 0.1, o.y1 - 0.1, 0.5), P(o.x0 + 0.1, o.y1 - 0.1, 0.5)]); ctx.fill();
    }
    // the sign
    const sx = o.x0 + lot.s / 2, sy = o.y1 - 0.3, p1 = P(sx, sy, 0), p2 = P(sx, sy, 16);
    ctx.strokeStyle = col("#5a4630"); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(p1[0] - 6, p1[1]); ctx.lineTo(p2[0] - 6, p2[1]); ctx.moveTo(p1[0] + 6, p1[1]); ctx.lineTo(p2[0] + 6, p2[1]); ctx.stroke();
    ctx.fillStyle = col("#f4efe3"); ctx.fillRect(p2[0] - 11, p2[1] - 9, 22, 10);
    ctx.fillStyle = col("#c9302c"); ctx.fillRect(p2[0] - 11, p2[1] - 9, 22, 3);
    if (LOD && view.zoom > 0.8) { ctx.fillStyle = col("#1a1406"); ctx.font = "800 4.2px Manrope, Arial"; ctx.textAlign = "center"; ctx.fillText("FOR SALE", p2[0], p2[1] - 1.6); }
    return 18;
  }
  function park(ctx, o) {
    flat(ctx, o.x0, o.y0, o.x1, o.y1, 0.2, col(lawn("#5ea84c")));
    const cx = (o.x0 + o.x1) / 2, cy = (o.y0 + o.y1) / 2;
    flat(ctx, cx - 0.25, o.y0, cx + 0.25, o.y1, 0.4, col("#d8ccb0")); flat(ctx, o.x0, cy - 0.25, o.x1, cy + 0.25, 0.4, col("#d8ccb0"));
    const c = P(cx, cy, 1); ctx.fillStyle = col("#c9c3b5"); ctx.beginPath(); ctx.ellipse(c[0], c[1], 30, 15, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = col("#4fb8e8"); ctx.beginPath(); ctx.ellipse(c[0], c[1], 24, 12, 0, 0, 6.283); ctx.fill();
    if (LOD) for (let i = 0; i < 8; i++) { const k = (T * 0.9 + i / 8) % 1, ang = (i / 8) * 6.283; ctx.fillStyle = "rgba(220,245,255," + (0.85 - k * 0.6).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(c[0] + Math.cos(ang) * k * 12, c[1] - 12 + k * k * 12 - (1 - k) * 8 + Math.sin(ang) * k * 4, 1.4, 0, 6.283); ctx.fill(); }
    const r = rnd(4242);
    for (let i = 0; i < 18; i++) { const x = o.x0 + 0.3 + r() * 5.4, y = o.y0 + 0.3 + r() * 5.4; if (Math.abs(x - cx) < 0.7 || Math.abs(y - cy) < 0.7) continue; tree(ctx, x, y, 0.8 + r() * 0.4, i); }
    return 20;
  }
  function landmark(ctx, lot, o) {
    const L = EM.LANDMARKS[lot.landmark], st = L.style;
    flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.3, col(st === "school" || st === "gym" ? lawn("#5f9f4a") : "#b4b0a8"));
    const b = ins(o, 0.35, 0.75);
    if (st === "school") {
      flat(ctx, o.x0 + 0.2, o.y0 + 0.2, o.x0 + 1.4, o.y1 - 0.9, 0.5, col("#4f9a3e")); if (LOD) { ctx.strokeStyle = col("#ffffff"); ctx.lineWidth = 0.8; ctx.beginPath(); poly(ctx, [P(o.x0 + 0.3, o.y0 + 0.3, 0.6), P(o.x0 + 1.3, o.y0 + 0.3, 0.6), P(o.x0 + 1.3, o.y1 - 1, 0.6), P(o.x0 + 0.3, o.y1 - 1, 0.6)]); ctx.stroke(); }
      const s = { x0: o.x0 + 1.5, y0: b.y0, x1: b.x1, y1: b.y1 }, h = 40;
      box(ctx, s.x0, s.y0, s.x1, s.y1, 0, h, "#b5563e", { top: roof("#6b4a3a") });
      windows(ctx, "L", s.x0, s.x1, s.y1, 4, h - 8, 3, 3, lot.seed, 50, "#e8d9b0");
      windows(ctx, "R", s.y0, s.y1, s.x1, 4, h - 8, 3, 4, lot.seed + 1, 50, "#e8d9b0");
      box(ctx, s.x0 + 0.3, s.y1 - 0.5, s.x0 + 0.8, s.y1, h, 14, "#c9c3b5"); flag(ctx, s.x1 - 0.1, s.y1 + 0.3, 0, "#4f8cff");
      return h + 16;
    }
    if (st === "bigmall") {
      const h = 40; box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#d8c9b4", { top: roof("#8a8f96") });
      band(ctx, "L", b.x0, b.x1, b.y1, 2, 18, col("#9fd1ff", LEFT)); if (lights()) band(ctx, "L", b.x0 + 0.1, b.x1 - 0.1, b.y1, 3, 17, "rgba(255,226,160,.75)");
      band(ctx, "L", b.x0, b.x1, b.y1, h - 9, h - 1, col("#d4af37")); textOn(ctx, "L", (b.x0 + b.x1) / 2, b.y1, h - 5, "GOLDEN MILE MALL", 5.5, "#1a1406");
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; box(ctx, cx - 0.5, cy - 0.5, cx + 0.5, cy + 0.5, h, 14, "#9fd8ff");
      return h + 16;
    }
    if (st === "grandhotel") {
      const h = 120; box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#efe4cc", { top: roof("#b9a57a") });
      windows(ctx, "L", b.x0, b.x1, b.y1, 12, h - 20, 10, 5, lot.seed, 70, "#7a8fa8", { w: 0.5, h: 0.5 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 12, h - 20, 10, 5, lot.seed + 1, 65, "#7a8fa8", { w: 0.5, h: 0.5 });
      band(ctx, "L", b.x0, b.x1, b.y1, h - 10, h - 2, col("#7a1f2c")); textOn(ctx, "L", (b.x0 + b.x1) / 2, b.y1, h - 6, "GRAND MERIDIAN", 5.2, "#f6dc8a", true);
      band(ctx, "L", b.x0, b.x1, b.y1, 0, 10, col("#d4af37"));
      return h + 4;
    }
    if (st === "gym") {
      const h = 30; box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#3a3f47", { top: roof("#2a2e34") });
      band(ctx, "L", b.x0, b.x1, b.y1, 3, 18, col("#9fd1ff", LEFT)); band(ctx, "L", b.x0, b.x1, b.y1, h - 9, h - 1, col("#e0445e"));
      textOn(ctx, "L", (b.x0 + b.x1) / 2, b.y1, h - 5, "IRONWORKS GYM", 5.5, "#ffffff", true);
      return h + 2;
    }
    if (st === "crown") {
      const h = 210; box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#1c2c40", { top: roof("#2a3b52") });
      windows(ctx, "L", b.x0, b.x1, b.y1, 6, h - 10, 20, 6, lot.seed, 45, "#7fb6e8", { w: 0.75, h: 0.6 });
      windows(ctx, "R", b.y0, b.y1, b.x1, 6, h - 10, 20, 6, lot.seed + 1, 40, "#7fb6e8", { w: 0.75, h: 0.6 });
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      box(ctx, cx - 0.6, cy - 0.6, cx + 0.6, cy + 0.6, h, 16, "#d4af37");
      const t = P(cx, cy, h + 16); ctx.fillStyle = col("#f6dc8a"); ctx.beginPath(); ctx.moveTo(t[0] - 10, t[1]); ctx.lineTo(t[0] - 6, t[1] - 12); ctx.lineTo(t[0], t[1] - 4); ctx.lineTo(t[0] + 6, t[1] - 12); ctx.lineTo(t[0] + 10, t[1]); ctx.fill();
      return h + 30;
    }
    if (st === "station") {
      const h = 34; box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#c9b79a", { top: roof("#7a8a9a") });
      windows(ctx, "L", b.x0, b.x1, b.y1, 4, 22, 1, 5, lot.seed, 80, "#e8d9b0", { w: 0.6, h: 0.9 });
      const tx = b.x0 + 0.3, ty = b.y1 - 0.7; box(ctx, tx, ty, tx + 0.5, ty + 0.5, 0, 70, "#b5a284", { top: roof("#5a6a7a") });
      const c = P(tx + 0.25, ty + 0.5, 58); ctx.fillStyle = col("#f4efe3"); ctx.beginPath(); ctx.arc(c[0], c[1], 5, 0, 6.283); ctx.fill();
      textOn(ctx, "L", (b.x0 + b.x1) / 2 + 0.3, b.y1, h - 4, "CENTRAL STATION", 5, "#3a2a14");
      return 72;
    }
    if (st === "casino") {
      const h = 52; box(ctx, b.x0, b.y0, b.x1, b.y1, 0, h, "#4a0f1c", { top: roof("#2a0810") });
      band(ctx, "L", b.x0, b.x1, b.y1, 0, 14, col("#d4af37")); band(ctx, "L", b.x0 + 0.1, b.x1 - 0.1, b.y1, h - 16, h - 2, col("#120408"));
      textOn(ctx, "L", (b.x0 + b.x1) / 2, b.y1, h - 9, "CASINO", 10, Math.sin(T * 4) > 0 ? "#ffd23f" : "#ff4f9a", true);
      if (LOD) { const n = 10; for (let i = 0; i < n; i++) { const on = (Math.floor(T * 6) + i) % 3 === 0; const p = P(b.x0 + ((b.x1 - b.x0) * (i + 0.5)) / n, b.y1, h + 1); ctx.fillStyle = on ? "#fff3b0" : col("#8a6a1a"); ctx.beginPath(); ctx.arc(p[0], p[1], 1.6, 0, 6.283); ctx.fill(); } }
      if (lights()) {
        // the casino is the brightest thing in town at night: a glow at the doors and more searchlights when it's busy
        const d = P((b.x0 + b.x1) / 2, b.y1 + 0.4, 0); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(1, NIGHT * (0.5 + 0.6 * NIGHTLIFE)); ctx.drawImage(glow(), d[0] - 70, d[1] - 30, 140, 60); ctx.restore();
      }
      if (lights()) { const p = P(b.x1, b.y0, h), beams = NIGHTLIFE > 0.75 ? 4 : NIGHTLIFE > 0.4 ? 3 : 2; ctx.save(); ctx.globalAlpha = 0.18 * NIGHT * (0.7 + 0.5 * NIGHTLIFE); ctx.fillStyle = "#fff1b8"; for (let i = 0; i < beams; i++) { const ang = Math.sin(T * 0.6 + i * 2) * 0.5 - 1.57; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + Math.cos(ang - 0.06) * 300, p[1] + Math.sin(ang - 0.06) * 300); ctx.lineTo(p[0] + Math.cos(ang + 0.06) * 300, p[1] + Math.sin(ang + 0.06) * 300); ctx.fill(); } ctx.restore(); }
      return h + 6;
    }
    if (st === "ferris") {
      flat(ctx, o.x0 + 0.05, o.y0 + 0.05, o.x1 - 0.05, o.y1 - 0.05, 0.4, col("#d9c48e"));
      const c = P(o.x0 + 1.5, o.y0 + 1.6, 62), base = P(o.x0 + 1.5, o.y0 + 1.6, 0), R = 52;
      ctx.strokeStyle = col("#e8e8e8"); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(base[0] - 18, base[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(base[0] + 18, base[1]); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(c[0], c[1], R * 0.8, R, 0, 0, 6.283); ctx.stroke();
      const n = 12, rot = T * 0.25;
      ctx.lineWidth = 0.6; ctx.beginPath(); for (let i = 0; i < n; i++) { const an = rot + (i / n) * 6.283; ctx.moveTo(c[0], c[1]); ctx.lineTo(c[0] + Math.cos(an) * R * 0.8, c[1] + Math.sin(an) * R); } ctx.stroke();
      for (let i = 0; i < n; i++) { const an = rot + (i / n) * 6.283, x = c[0] + Math.cos(an) * R * 0.8, y = c[1] + Math.sin(an) * R; ctx.fillStyle = lights() ? ["#ff4f9a", "#ffd23f", "#38e1ff", "#3fd98d"][i % 4] : col(["#e0445e", "#ffd23f", "#4f8cff", "#2fd28a"][i % 4]); ctx.fillRect(x - 3, y - 2, 6, 6); }
      return 120;
    }
    return 20;
  }
  function vendingMachine(ctx, x, y, mine, broken, seed) {
    box(ctx, x, y, x + 0.16, y + 0.13, 0, 10, mine ? "#ff4f9a" : "#6a6f78", { left: mine ? "#2a1f3a" : "#3a3f47" });
    if (!LOD) return;
    const p = P(x + 0.02, y + 0.13, 2), q = P(x + 0.11, y + 0.13, 2);
    const glowOn = !broken && (lights() || mine);
    const cols = ["#ff6b3d", "#3fd98d", "#4f8cff", "#ffd23f"];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { const flick = (Math.floor(T * 1.5) + r + c + seed) % 7 === 0; ctx.fillStyle = broken ? "#333" : glowOn && !flick ? cols[(r + c + seed) % 4] : col(cols[(r + c + seed) % 4], 0.6); const px = p[0] + (q[0] - p[0]) * (c / 2), py = p[1] + (q[1] - p[1]) * (c / 2) - 2 - r * 2.2; ctx.fillRect(px, py, 2, 1.6); }
  }

  /* ================= Ground ================= */
  const GROUND = { downtown: "#8d929a", shopping: "#a39a8e", industrial: "#7f7b72", boardwalk: "#d4c294", university: null, suburbs: null, park: null };
  function grass() { return { Spring: "#6cbf5b", Summer: "#5aa84a", Autumn: "#9b9f4a", Winter: "#c8d8cf" }[SEASON]; }
  const lawn = (hex) => (SEASON === "Winter" ? "#d6e2dc" : hex);
  function drawGround(ctx) {
    const N = EM.N, g = grass();
    // land and outskirts
    fillPoly(ctx, [P(-3, -3), P(N + 3, -3), P(N + 3, EM.SEA_Y), P(-3, EM.SEA_Y)], col(g, 0.82));
    fillPoly(ctx, [P(0, 0), P(N, 0), P(N, N), P(0, N)], col(g));
    // beach and sea
    fillPoly(ctx, [P(-3, EM.SEA_Y), P(N + 3, EM.SEA_Y), P(N + 3, EM.SEA_Y + 1.6), P(-3, EM.SEA_Y + 1.6)], col("#ecd9a6"));
    fillPoly(ctx, [P(-3, EM.SEA_Y + 1.6), P(N + 3, EM.SEA_Y + 1.6), P(N + 3, EM.SEA_Y + 9), P(-3, EM.SEA_Y + 9)], col(SEASON === "Winter" ? "#2a6e8e" : "#2b88b5"));
    fillPoly(ctx, [P(-3, EM.SEA_Y + 1.6), P(N + 3, EM.SEA_Y + 1.6), P(N + 3, EM.SEA_Y + 2.1), P(-3, EM.SEA_Y + 2.1)], col("#7fd0ea"));
    if (LOD) {
      ctx.strokeStyle = "rgba(255,255,255," + (0.25 - NIGHT * 0.12).toFixed(2) + ")"; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i < 14; i++) { const y = EM.SEA_Y + 2.6 + (i % 5) * 1.3, x = -2 + ((i * 7.3 + T * 0.3) % (N + 4)), p1 = P(x, y), p2 = P(x + 0.8, y); ctx.moveTo(p1[0], p1[1]); ctx.quadraticCurveTo((p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2 - 3, p2[0], p2[1]); }
      ctx.stroke();
      // pier
      flat(ctx, 23.4, EM.SEA_Y, 24.4, EM.SEA_Y + 6, 1.5, col("#8a6a4a"));
      // sailboat
      const bx = ((T * 0.25) % (N + 8)) - 4, bp = P(bx, EM.SEA_Y + 5.5, 0);
      ctx.fillStyle = col("#f4efe3"); ctx.beginPath(); ctx.moveTo(bp[0] - 8, bp[1]); ctx.lineTo(bp[0] + 8, bp[1]); ctx.lineTo(bp[0] + 5, bp[1] + 4); ctx.lineTo(bp[0] - 5, bp[1] + 4); ctx.fill();
      ctx.fillStyle = col("#ffffff"); ctx.beginPath(); ctx.moveTo(bp[0], bp[1] - 2); ctx.lineTo(bp[0], bp[1] - 20); ctx.lineTo(bp[0] + 10, bp[1] - 3); ctx.fill();
      // beach umbrellas
      for (let i = 0; i < 9; i++) { const p = P(2 + i * 3.7, EM.SEA_Y + 0.8, 8); ctx.fillStyle = col(["#e0445e", "#ffd23f", "#2bb7e0"][i % 3]); ctx.beginPath(); ctx.ellipse(p[0], p[1], 7, 3, 0, 0, 6.283); ctx.fill(); }
    }
    // blocks
    EM.BLOCKS.forEach(([bx, by, d]) => {
      const x0 = 1 + bx * EM.STEP, y0 = 1 + by * EM.STEP, c = GROUND[d];
      if (c) flat(ctx, x0, y0, x0 + EM.BLOCK, y0 + EM.BLOCK, 0, col(c));
      if (view.showDistricts && d !== "park") flat(ctx, x0, y0, x0 + EM.BLOCK, y0 + EM.BLOCK, 0.2, hexA(EM.DISTRICTS[d].color, view.focusDistrict === d ? 0.5 : 0.28));
    });
    // lake
    EM.LOTS.forEach((l) => { if (l.kind === "lake") { fillPoly(ctx, [P(l.x + 0.15, l.y + 0.15), P(l.x + l.s - 0.15, l.y + 0.15), P(l.x + l.s - 0.15, l.y + l.s - 0.15), P(l.x + 0.15, l.y + l.s - 0.15)], col("#d8cfa8")); fillPoly(ctx, [P(l.x + 0.35, l.y + 0.35), P(l.x + l.s - 0.35, l.y + 0.35), P(l.x + l.s - 0.35, l.y + l.s - 0.35), P(l.x + 0.35, l.y + l.s - 0.35)], col(SEASON === "Winter" ? "#bcd9e6" : "#3b9cc9")); } });
    // roads
    const road = col("#3b4048"), walk = col("#b6b9be");
    EM.ROADS.forEach((r) => {
      fillPoly(ctx, [P(r, 0), P(r + 1, 0), P(r + 1, N), P(r, N)], road);
      fillPoly(ctx, [P(0, r), P(N, r), P(N, r + 1), P(0, r + 1)], road);
    });
    ctx.strokeStyle = walk; ctx.lineWidth = 1.6; ctx.beginPath();
    EM.ROADS.forEach((r) => { [r + 0.04, r + 0.96].forEach((v) => { let p1 = P(v, 0), p2 = P(v, N); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); p1 = P(0, v); p2 = P(N, v); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); }); });
    ctx.stroke();
    if (LOD) {
      ctx.strokeStyle = col("#e8cf6a"); ctx.lineWidth = 0.8; ctx.setLineDash([5, 7]); ctx.beginPath();
      EM.ROADS.forEach((r) => { let p1 = P(r + 0.5, 0), p2 = P(r + 0.5, N); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); p1 = P(0, r + 0.5); p2 = P(N, r + 0.5); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); });
      ctx.stroke(); ctx.setLineDash([]);
      // crossings
      ctx.fillStyle = col("#3b4048"); EM.ROADS.forEach((r) => EM.ROADS.forEach((q) => flat(ctx, r + 0.02, q + 0.02, r + 0.98, q + 0.98, 0, ctx.fillStyle)));
    }
  }
  function hexA(hex, a) { const c = hexRGB(hex); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  function drawLamps(ctx) {
    if (!LOD && !lights()) return;
    const pts = [];
    EM.ROADS.forEach((r) => EM.ROADS.forEach((q) => { if (r < EM.N - 1 && q < EM.N - 1) pts.push([r + 1.1, q + 1.1]); }));
    ctx.strokeStyle = col("#555b64"); ctx.lineWidth = 1; ctx.beginPath();
    pts.forEach(([x, y]) => { const a = P(x, y, 0), b = P(x, y, 14); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); });
    ctx.stroke();
    if (NIGHT > 0.18) {
      // streetlights come on one by one through the evening and go off one by one at dawn
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      const g = glow(); pts.forEach(([x, y], i) => { const th = 0.2 + ((i * 37) % 11) / 40, a = U.clamp((NIGHT - th) * 4, 0, 1); if (!a) return; ctx.globalAlpha = a; const b = P(x, y, 14), c = P(x, y, 0); ctx.drawImage(g, b[0] - 5, b[1] - 5, 10, 10); ctx.drawImage(g, c[0] - 26, c[1] - 13, 52, 26); });
      ctx.restore();
    }
  }

  /* ================= Traffic and people ================= */
  let cars = [], walkers = [];
  const CAR_COLORS = ["#e0445e", "#4f8cff", "#f2f2f2", "#2fd28a", "#ffd23f", "#1c1f26", "#ff9f6b", "#9aa3b2", "#b07cff"];
  function makeCars(n) {
    const r = rnd(777), out = [];
    // g: this car only drives when city traffic is above it; night: a night owl heading for the casino
    for (let i = 0; i < n; i++) out.push({ axis: r() > 0.5 ? "x" : "y", line: EM.ROADS[Math.floor(r() * EM.ROADS.length)], pos: 0.5 + r() * (EM.N - 1), dir: r() > 0.5 ? 1 : -1, speed: 1.1 + r() * 1.1, color: pick(r, CAR_COLORS), van: r() > 0.85, g: r(), night: i % 4 === 0 });
    return out;
  }
  function stepCars(dt) {
    cars.forEach((c) => {
      const before = c.pos;
      c.pos += c.dir * c.speed * dt;
      // crossing the middle of an intersection: maybe turn
      for (const q of EM.ROADS) {
        const mid = q + 0.5;
        if ((before - mid) * (c.pos - mid) <= 0 && before !== c.pos) {
          if (U.random() < 0.3) { const ln = c.line; c.axis = c.axis === "x" ? "y" : "x"; c.line = q; c.pos = ln + 0.5; c.dir = U.random() > 0.5 ? 1 : -1; }
          break;
        }
      }
      if (c.pos < 0.3) { c.pos = 0.3; c.dir = 1; }
      if (c.pos > EM.N - 0.3) { c.pos = EM.N - 0.3; c.dir = -1; }
    });
  }
  function carXY(c) { const off = c.dir > 0 ? 0.27 : -0.27; return c.axis === "x" ? [c.pos, c.line + 0.5 + off] : [c.line + 0.5 - off, c.pos]; }
  function drawCar(ctx, c) {
    const [x, y] = carXY(c), l = c.van ? 0.3 : 0.22, w = 0.12;
    if (c.axis === "x") { box(ctx, x - l, y - w, x + l, y + w, 0.5, c.van ? 8 : 5, c.color); if (!c.van && LOD) box(ctx, x - l * 0.45, y - w * 0.8, x + l * 0.35, y + w * 0.8, 5.5, 3.5, "#2a3440"); }
    else { box(ctx, x - w, y - l, x + w, y + l, 0.5, c.van ? 8 : 5, c.color); if (!c.van && LOD) box(ctx, x - w * 0.8, y - l * 0.45, x + w * 0.8, y + l * 0.35, 5.5, 3.5, "#2a3440"); }
    if (lights()) { const fx = c.axis === "x" ? x + c.dir * (l + 0.35) : x, fy = c.axis === "y" ? y + c.dir * (l + 0.35) : y, p = P(fx, fy, 0); ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.55 * NIGHT; ctx.drawImage(glow(), p[0] - 14, p[1] - 7, 28, 14); ctx.restore(); }
  }
  function makeWalkers() {
    const out = [], r = rnd(99);
    H().assets.forEach((a) => {
      if (Hd().building(a)) return;
      const lot = a.lot ? EM.LOT[a.lot] : a.type === "vending" ? EM.SPOT_LOT[a.place] : null; if (!lot) return;
      const t = Hd().TYPES[a.type];
      let n = t.kind === "business" ? (a.broken ? 0 : 1 + Math.min(3, level(a))) : t.units ? Math.ceil((a.occ || 0) / 5) : a.tenant || a.type === "str" ? 1 : 0;
      if (a.type === "hotel") n += 3; if (a.type === "vending") n = 1;
      for (let i = 0; i < n; i++) {
        const door = a.type === "vending" ? [lot.x + 0.3 + EM.machinesAt(a.place, H().assets).indexOf(a) * 0.22 + 0.08, lot.y + lot.s - 0.05] : [lot.x + lot.s * (0.35 + r() * 0.3), lot.y + lot.s - (lot.s === 3 ? 0.75 : 0.45)];
        const from = [lot.x + lot.s * (0.1 + r() * 0.8) + (r() - 0.5) * 2, lot.y + lot.s + 0.15];
        out.push({ uid: a.uid, g: (i + r()) / Math.max(1, n), from, door, ph: r(), sp: 0.08 + r() * 0.06, color: pick(r, ["#e0445e", "#4f8cff", "#ffd23f", "#2fd28a", "#f2f2f2", "#ff9f6b", "#b07cff"]) });
      }
    });
    // passers-by on the sidewalks
    for (let i = 0; i < 24; i++) { const q = EM.ROADS[Math.floor(r() * 5)] + (r() > 0.5 ? 0.1 : 0.9), s = 1 + r() * 33, alongX = r() > 0.5; out.push({ walk: true, g: r(), a: alongX ? [s, q] : [q, s], b: alongX ? [Math.min(35, s + 2 + r() * 4), q] : [q, Math.min(35, s + 2 + r() * 4)], ph: r(), sp: 0.04 + r() * 0.04, color: pick(r, ["#e0445e", "#4f8cff", "#ffd23f", "#2fd28a", "#f2f2f2"]) }); }
    // the casino crowd: out in force at night, especially on Friday and Saturday
    const cas = EM.LOTS.find((l) => l.landmark === "casino");
    if (cas) for (let i = 0; i < 14; i++) { const door = [cas.x + cas.s * (0.3 + r() * 0.4), cas.y + cas.s - 0.5], from = [cas.x + r() * cas.s, cas.y + cas.s + 0.12 + r() * 0.2]; out.push({ casino: true, g: r(), from, door, ph: r(), sp: 0.06 + r() * 0.05, color: pick(r, ["#ff4f9a", "#ffd23f", "#f2f2f2", "#38e1ff", "#b07cff"]) }); }
    return out;
  }
  function walkerXY(w) {
    // how many people are about depends on the hour: customers follow their place's opening hours and rush,
    // passers-by follow the streets, the casino crowd follows the night
    if (w.uid != null ? w.g > (BUSY[w.uid] || 0) * 1.1 : w.casino ? w.g > NIGHTLIFE * 0.95 + 0.05 : w.g > STREET) return null;
    const k = (T * w.sp + w.ph) % 1;
    if (w.walk) { const f = k < 0.5 ? k * 2 : 2 - k * 2; return [w.a[0] + (w.b[0] - w.a[0]) * f, w.a[1] + (w.b[1] - w.a[1]) * f, 1]; }
    // walk to the door, go inside for a while, come back out
    if (k < 0.4) { const f = k / 0.4; return [w.from[0] + (w.door[0] - w.from[0]) * f, w.from[1] + (w.door[1] - w.from[1]) * f, 1]; }
    if (k < 0.6) return null;
    const f = (k - 0.6) / 0.4; return [w.door[0] + (w.from[0] - w.door[0]) * f, w.door[1] + (w.from[1] - w.door[1]) * f, 1];
  }
  function drawWalker(ctx, w, p) {
    const s = P(p[0], p[1], 0), bob = Math.abs(Math.sin(T * 8 + w.ph * 20)) * 0.8;
    ctx.fillStyle = col(w.color); ctx.fillRect(s[0] - 1, s[1] - 6 - bob, 2.2, 4.5);
    ctx.fillStyle = col("#f1c9a5"); ctx.beginPath(); ctx.arc(s[0] + 0.1, s[1] - 7.6 - bob, 1.3, 0, 6.283); ctx.fill();
  }

  /* ================= The scene ================= */
  const view = { cx: 0, cy: 560, zoom: 1, showLots: null, showDistricts: false, focusDistrict: null };
  let scene = [], dirty = true, hover = null, sel = null, effects = [];
  const lotRect = (l) => ({ x0: l.x, y0: l.y, x1: l.x + l.s, y1: l.y + l.s });
  function buildScene() {
    const as = H().assets, byLot = {}, li = Hd().levelInfo(), owned = {};
    as.forEach((a) => { if (a.lot) byLot[a.lot] = a; const d = EM.districtOf(a); owned[d] = (owned[d] || 0) + 1; });
    const objs = [];
    EM.LOTS.forEach((lot) => {
      const r = lotRect(lot), key = lot.x + lot.y + lot.s, base = Object.assign({ lot, key, h: 30 }, r);
      if (lot.kind === "p") {
        const a = byLot[lot.id];
        if (a) objs.push(Object.assign(base, { kind: "asset", a, seed: lot.seed, pick: true }));
        else objs.push(Object.assign(base, { kind: "sale", pick: true }));
      } else if (lot.kind === "f") objs.push(Object.assign(base, { kind: EM.fillerBuilt(lot, EM.development(lot.district, li.index, owned[lot.district] || 0)) ? "filler" : "empty" }));
      else if (lot.kind === "landmark") {
        const L = EM.LANDMARKS[lot.landmark];
        objs.push(Object.assign(base, { kind: "landmark", pick: !!L.spot || lot.landmark === "casino", spot: L.spot ? lot.landmark : null }));
        if (L.spot) {
          const ms = EM.machinesAt(lot.landmark, as);
          ms.forEach((m, i) => { const x = lot.x + 0.3 + i * 0.22, y = lot.y + lot.s - 0.33; objs.push({ kind: "vend", a: m, x0: x, y0: y, x1: x + 0.16, y1: y + 0.13, key: x + y + 0.3, h: 10, pick: true }); });
        }
      } else if (lot.kind === "park") objs.push(Object.assign(base, { kind: "park" }));
    });
    objs.forEach((o) => { if (o.kind === "asset") { o.L = level(o.a); } });
    scene = objs.sort((p, q) => p.key - q.key);
    walkers = makeWalkers();
    const want = Math.min(42, 10 + as.length * 2 + li.index * 3);
    if (cars.length !== want) cars = makeCars(want);
    dirty = false;
    TK = ""; // work out who is open on the new scene
  }
  function drawObj(ctx, o) {
    if (o.kind === "asset") {
      const a = o.a, t = Hd().TYPES[a.type];
      // a soft gold edge marks what you own
      ctx.fillStyle = hexA("#d4af37", 0.55); ctx.beginPath(); poly(ctx, [P(o.x0 + 0.04, o.y0 + 0.04, 0.1), P(o.x1 - 0.04, o.y0 + 0.04, 0.1), P(o.x1 - 0.04, o.y1 - 0.04, 0.1), P(o.x0 + 0.04, o.y1 - 0.04, 0.1)]); ctx.fill();
      if (Hd().building(a)) o.h = site(ctx, o, Hd().buildProgress(a).p, a.type);
      else {
        o.occ = t.units ? (a.occ || 0) / t.units : a.tenant ? 1 : 0; o.tenant = a.tenant; o.idle = a.broken || (t.kind === "business" && o.open === false);
        OPEN = o.open !== false; LITK = o.litk == null ? 1 : o.litk;
        o.h = DRAW[a.type](ctx, o);
        OPEN = true; LITK = 1;
      }
    } else if (o.kind === "sale") o.h = forSale(ctx, o.lot, o, hover === o || (sel && sel.kind === "lot" && sel.id === o.lot.id));
    else if (o.kind === "filler") o.h = filler(ctx, o.lot, o);
    else if (o.kind === "empty") o.h = emptyLot(ctx, o.lot, o);
    else if (o.kind === "landmark") {
      o.h = landmark(ctx, o.lot, o);
      if (o.spot && (view.showLots || hover === o)) { // where a vending machine can go
        const n = EM.machinesAt(o.spot, H().assets).length, x = o.lot.x + 0.3 + n * 0.22, y = o.lot.y + o.lot.s - 0.33, p = P(x + 0.08, y + 0.07, 0), k = (T * 0.8) % 1;
        if (n < 12) { ctx.strokeStyle = "rgba(246,220,138," + (1 - k).toFixed(2) + ")"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(p[0], p[1], 5 + k * 12, 2.5 + k * 6, 0, 0, 6.283); ctx.stroke(); ctx.fillStyle = "rgba(246,220,138,.9)"; ctx.beginPath(); ctx.ellipse(p[0], p[1], 4, 2, 0, 0, 6.283); ctx.fill(); }
      }
    }
    else if (o.kind === "park") o.h = park(ctx, o);
    else if (o.kind === "vend") vendingMachine(ctx, o.x0, o.y0, true, o.a.broken, o.a.no);
  }
  function outline(ctx, o, color, w) {
    const h = Math.max(6, o.h || 20);
    ctx.beginPath(); poly(ctx, [P(o.x0, o.y1, 0), P(o.x1, o.y1, 0), P(o.x1, o.y0, 0), P(o.x1, o.y0, h), P(o.x0, o.y0, h), P(o.x0, o.y1, h)]);
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.stroke();
  }
  function bbox(o) { const h = (o.h || 30) + 40; return [P(o.x0, o.y1)[0], P(o.x0, o.y0)[1] - h, P(o.x1, o.y0)[0], P(o.x1, o.y1)[1]]; }

  /* ================= Canvas, camera, loop ================= */
  let el = null, cv = null, ctx = null, W = 0, Hh = 0, DPR = 1, running = false, raf = 0, lastFrame = 0, lastT = 0, perf = { ms: 0, n: 0 };
  function size() {
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); Hh = Math.max(1, Math.round(r.height));
    let d = Math.min(2, root.devicePixelRatio || 1);
    if (W * Hh * d * d > 2.4e6) d = Math.max(1, Math.sqrt(2.4e6 / (W * Hh)));
    DPR = d;
    cv.width = Math.round(W * d); cv.height = Math.round(Hh * d);
    requestDraw();
  }
  const BOUNDS = { x0: -1300, x1: 1150, y0: -150, y1: 1250 };
  function clampView() {
    view.zoom = U.clamp(view.zoom, 0.28, 2.6);
    view.cx = U.clamp(view.cx, BOUNDS.x0, BOUNDS.x1); view.cy = U.clamp(view.cy, BOUNDS.y0, BOUNDS.y1);
  }
  const toWorld = (sx, sy) => [(sx - W / 2) / view.zoom + view.cx, (sy - Hh / 2) / view.zoom + view.cy];
  const toScreen = (wx, wy) => [(wx - view.cx) * view.zoom + W / 2, (wy - view.cy) * view.zoom + Hh / 2];
  /** The city clock (smooth, shared with the top bar so the map never shows a different time). */
  const hourNow = () => LC.Clock.hourF();
  const CTm = () => LC.CityTime;
  /* ---------- The city's rhythm: who is open, how busy, how many cars ---------- */
  let TRAFFIC = 1, STREET = 1, NIGHTLIFE = 0, BUSY = {}, TK = "";
  function updateTime(h, force) {
    const ct = CTm(), day = LC.Clock.day(), key = Math.floor(h * 6) + ":" + day + ":" + SEASON;
    if (key !== AK) { AK = key; ATM = ct.atmosphere(Math.floor(h * 6) / 6, SEASON); ccache.clear(); }
    NIGHT = ATM.dark;
    const tk = Math.floor(h * 4) + ":" + day;
    if (tk === TK && !force) return;
    TK = tk;
    const wkend = ct.isWeekend(day);
    TRAFFIC = U.clamp(0.22 + 0.85 * ct.footfall("commute", h) * (wkend ? 0.8 : 1) + 0.15 * ct.footfall("retail", h), 0.22, 1);
    STREET = U.clamp(0.15 + 0.6 * Math.max(ct.footfall("retail", h), ct.footfall("dining", h)) * (wkend ? 1.15 : 1), 0.12, 1);
    NIGHTLIFE = ct.footfall("nightlife", h) * ct.WEEK.nightlife[ct.weekday(day)];
    BUSY = {};
    for (const o of scene) {
      if (o.kind !== "asset" && o.kind !== "vend") continue;
      const a = o.a, t = Hd().TYPES[a.type], hr = ct.hoursOf(a), cur = ct.curveFor(a.type, a.place);
      if (Hd().building(a)) { o.open = false; o.litk = 0; BUSY[a.uid] = 0; continue; }
      if (t.kind === "business") {
        o.open = ct.isOpenAt(hr, h) && !a.broken;
        BUSY[a.uid] = o.open ? ct.footfall(cur, h, hr) * ct.weekFactor(a.type, a.place, day) : 0;
        o.litk = o.open ? 1 : 0.1;
        if (a.type === "hotel") { const ti = Hd().timeInfo(a); o.litk = ti ? ti.rooms / 120 * 1.25 : 0.8; o.open = true; }
      } else {
        const n = t.units ? (a.occ || 0) / t.units : a.tenant ? 1 : 0, home = ct.footfall("home", h);
        if (a.type === "str") {
          // booked tonight? decided by the day's booking chance, the same for every redraw
          const booked = ((U.hash(a.uid + ":" + day) >>> 0) % 100) < Hd().strBookChance(a, day) * 100;
          o.open = booked; o.litk = booked ? 0.5 + 0.6 * home : 0;
        } else if (hr) { o.open = n > 0 && ct.isOpenAt(hr, h); o.litk = n * (o.open ? 1 : 0.15); }
        else { o.open = n > 0; o.litk = n * (0.35 + 0.75 * home); }
        BUSY[a.uid] = o.open ? (hr ? ct.footfall(cur, h, hr) : home) : 0;
      }
    }
  }
  function draw() {
    if (!ctx) return;
    const t0 = performance.now();
    if (dirty) buildScene();
    const h = hourNow();
    SEASON = Hd().seasonName(LC.Clock.day());
    updateTime(h);
    LOD = view.zoom >= 0.5 ? 1 : 0;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSky(ctx, h);
    const z = view.zoom * DPR;
    ctxScale = { a: z, b: 0, c: 0, d: z, e: DPR * (W / 2 - view.cx * view.zoom), f: DPR * (Hh / 2 - view.cy * view.zoom) };
    ctx.setTransform(ctxScale.a, 0, 0, ctxScale.d, ctxScale.e, ctxScale.f);
    drawGround(ctx);
    // streetlights stand on the pavement, so the buildings in front of them hide them
    drawLamps(ctx);
    // visible area in world pixels
    const [vx0, vy0] = toWorld(-60, -60), [vx1, vy1] = toWorld(W + 60, Hh + 260);
    // dynamic things join the depth-sorted list
    const dyn = [];
    cars.forEach((c) => { if (c.g > TRAFFIC && !(c.night && NIGHTLIFE > 0.4)) return; const [x, y] = carXY(c); dyn.push({ key: x + y + 0.2, car: c }); });
    if (LOD && view.zoom >= 0.7) walkers.forEach((w) => { const p = walkerXY(w); if (p) dyn.push({ key: p[0] + p[1] + 0.25, w, p }); });
    dyn.sort((p, q) => p.key - q.key);
    let di = 0;
    const flushDyn = (k) => { while (di < dyn.length && dyn[di].key <= k) { const d = dyn[di++]; if (d.car) drawCar(ctx, d.car); else drawWalker(ctx, d.w, d.p); } };
    for (const o of scene) {
      flushDyn(o.key);
      const bb = bbox(o);
      if (bb[2] < vx0 || bb[0] > vx1 || bb[3] < vy0 || bb[1] > vy1) continue;
      drawObj(ctx, o);
      if (hover === o && o.pick && o.kind !== "sale") outline(ctx, o, "rgba(255,241,184,.85)", 1.5 / view.zoom);
      if (isSel(o)) outline(ctx, o, "#f6dc8a", (2.2 + Math.sin(T * 4)) / view.zoom);
    }
    flushDyn(Infinity);
    // screen-space labels on top
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawGlow(ctx);
    drawLabels(ctx);
    perf.ms = perf.ms * 0.95 + (performance.now() - t0) * 0.05; perf.n++;
  }
  /* ---------- Sky, sun, moon and stars (screen space, behind the city) ---------- */
  const STARS = (() => { const r = U.seeded(31337), o = []; for (let i = 0; i < 90; i++) o.push([r(), r() * 0.75, r() < 0.15 ? 1.7 : 1, r() * 6.28]); return o; })();
  let SKY = ATM;
  const orbXY = (o) => [W * (0.08 + 0.84 * U.clamp(o.t, 0, 1)), Hh * (0.6 - 0.5 * o.alt)];
  function drawSky(ctx, h) {
    SKY = CTm().atmosphere(h, SEASON); // exact moment, so the sky and the sun glide
    const g = ctx.createLinearGradient(0, 0, 0, Hh);
    g.addColorStop(0, SKY.sky[0]); g.addColorStop(1, SKY.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hh);
    if (SKY.stars > 0.02) {
      ctx.fillStyle = "#ffffff";
      for (const s of STARS) { ctx.globalAlpha = SKY.stars * (0.55 + 0.45 * Math.sin(T * 1.3 + s[3])); ctx.fillRect(s[0] * W, s[1] * Hh, s[2], s[2]); }
      ctx.globalAlpha = 1;
    }
    const o = SKY.sun || SKY.moon;
    if (!o) return;
    const sun = !!SKY.sun, [x, y] = orbXY(o), r = sun ? 20 : 14;
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = sun ? 0.6 : 0.3; ctx.drawImage(glow(), x - r * 4, y - r * 4, r * 8, r * 8); ctx.restore();
    ctx.fillStyle = sun ? (o.alt < 0.3 ? "#ffb070" : "#fff3c8") : "#eef1ff";
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    if (!sun) { ctx.fillStyle = SKY.sky[0]; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(x + r * 0.5, y - r * 0.25, r * 0.86, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1; }
  }
  /** Warm light washing over the city at sunrise and sunset. */
  function drawGlow(ctx) {
    const g = SKY.glow; if (!g || g[3] < 0.02) return;
    const o = SKY.sun || SKY.moon, x = o ? orbXY(o)[0] : W / 2;
    const c = Math.round(g[0]) + "," + Math.round(g[1]) + "," + Math.round(g[2]);
    const gr = ctx.createRadialGradient(x, Hh * 0.2, 0, x, Hh * 0.2, Math.max(W, Hh) * 1.05);
    gr.addColorStop(0, "rgba(" + c + "," + (g[3] * 0.85).toFixed(3) + ")"); gr.addColorStop(1, "rgba(" + c + ",0)");
    ctx.save(); ctx.globalCompositeOperation = "soft-light"; ctx.fillStyle = gr; ctx.fillRect(0, 0, W, Hh); ctx.restore();
  }
  function isSel(o) {
    if (!sel) return false;
    if (sel.kind === "asset") return (o.kind === "asset" || o.kind === "vend") && o.a.uid === sel.uid;
    if (sel.kind === "lot") return o.kind === "sale" && o.lot.id === sel.id;
    if (sel.kind === "spot") return o.kind === "landmark" && o.lot.landmark === sel.id;
    return false;
  }
  function pill(ctx, x, y, text, bg, fg) {
    ctx.font = "800 11px Manrope, Arial, sans-serif";
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - 10, w, 20, 10) : ctx.rect(x - w / 2, y - 10, w, 20); ctx.fill();
    ctx.fillStyle = fg; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x, y + 0.5);
  }
  function drawLabels(ctx) {
    // district names
    if (view.showDistricts || view.zoom < 0.5) {
      EM.DISTRICT_ORDER.forEach((d) => {
        const bl = EM.BLOCKS.filter((b) => b[2] === d); if (!bl.length) return;
        const x = bl.reduce((s, b) => s + 1 + b[0] * EM.STEP + 3, 0) / bl.length, y = bl.reduce((s, b) => s + 1 + b[1] * EM.STEP + 3, 0) / bl.length;
        const w = P(x, y, 60), s = toScreen(w[0], w[1]);
        ctx.font = "900 " + Math.round(13 + 4 * Math.min(1, view.zoom)) + "px Cinzel, Georgia, serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.6)"; ctx.strokeText(EM.DISTRICTS[d].name.toUpperCase(), s[0], s[1]);
        ctx.fillStyle = EM.DISTRICTS[d].color; ctx.fillText(EM.DISTRICTS[d].name.toUpperCase(), s[0], s[1]);
      });
    }
    // per-building pins: construction progress, money to collect, trouble
    for (const o of scene) {
      if (o.kind !== "asset" && o.kind !== "vend") continue;
      const a = o.a, top = P((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, (o.h || 30) + 16), s = toScreen(top[0], top[1]);
      if (s[0] < -40 || s[0] > W + 40 || s[1] < -40 || s[1] > Hh + 40) continue;
      if (Hd().building(a)) {
        const bp = Hd().buildProgress(a), w = 64;
        ctx.fillStyle = "rgba(8,9,12,.82)"; ctx.fillRect(s[0] - w / 2 - 4, s[1] - 12, w + 8, 24);
        ctx.fillStyle = "rgba(255,255,255,.15)"; ctx.fillRect(s[0] - w / 2, s[1] + 4, w, 4);
        ctx.fillStyle = "#f2b134"; ctx.fillRect(s[0] - w / 2, s[1] + 4, w * bp.p, 4);
        ctx.font = "800 10px Manrope, Arial"; ctx.fillStyle = "#f4efe3"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("Building " + Math.round(bp.p * 100) + "% · " + realTime(bp.left), s[0], s[1] - 3);
        continue;
      }
      if (o.kind === "vend" && view.zoom < 1.1) continue;
      const bob = Math.sin(T * 3 + o.x0) * 3;
      if (a.broken) pill(ctx, s[0], s[1] + bob, "! Repair", "#ff6b7d", "#2a0508");
      else if (a.till > 0 && view.zoom >= 0.45) pill(ctx, s[0], s[1] + bob, "$ " + U.fmtShort(a.till).replace("$", ""), "#d4af37", "#1a1406");
      else if (a.till < 0) pill(ctx, s[0], s[1] + bob, "Bills due", "#ff9f6b", "#2a1205");
      else if (o.open === false && o.kind === "asset" && Hd().TYPES[a.type].kind === "business" && view.zoom >= 0.75) { const hr = CTm().hoursOf(a); pill(ctx, s[0], s[1], "Closed · opens " + CTm().fmt12(hr[0], true), "rgba(8,9,12,.72)", "#b9b3a5"); }
    }
    // effects: dust, sparkles
    const now = performance.now();
    effects = effects.filter((e) => now - e.t0 < e.dur);
    effects.forEach((e) => {
      const k = (now - e.t0) / e.dur, w = P(e.x, e.y, e.z || 0), s = toScreen(w[0], w[1]);
      if (e.kind === "dust") for (let i = 0; i < 10; i++) { const an = (i / 10) * 6.283; ctx.fillStyle = "rgba(190,170,140," + (0.7 * (1 - k)).toFixed(2) + ")"; ctx.beginPath(); ctx.arc(s[0] + Math.cos(an) * k * 50 * view.zoom, s[1] + Math.sin(an) * k * 22 * view.zoom - k * 20, (6 + k * 10) * view.zoom, 0, 6.283); ctx.fill(); }
      else for (let i = 0; i < 12; i++) { const an = (i / 12) * 6.283 + k; ctx.fillStyle = "rgba(246,220,138," + (1 - k).toFixed(2) + ")"; const rr = k * 60 * Math.max(0.6, view.zoom); ctx.beginPath(); ctx.arc(s[0] + Math.cos(an) * rr, s[1] + Math.sin(an) * rr * 0.6 - k * 30, 2.5, 0, 6.283); ctx.fill(); }
    });
  }
  /** Real time for a number of city hours at the current clock speed ("1m 20s", or "paused"). */
  function realTime(hours) { return LC.ClockUI ? LC.ClockUI.fmtDur(LC.ClockUI.realMs(hours)) : Math.round(hours * 10) + "s"; }
  /* The clock chip on the map: same clock as the top bar, with speed controls close at hand */
  let clockKey = "";
  function paintClock(force) {
    const host = el && U.$("[data-clock]", el); if (!host) return;
    const t = LC.Clock.now(), key = t.time + t.speed + t.period;
    if (key === clockKey && !force) return;
    clockKey = key;
    const night = t.period === "night" || (t.period === "evening" && t.h >= 19.5);
    host.dataset.period = t.period;
    host.innerHTML = '<span class="emp-sun ' + (night ? "moon" : "") + '"></span><div><small>' + t.date.dayShort + ", " + t.date.monthShort + " " + t.date.dom + " · " + Hd().seasonName(t.day) + '</small><b>' + t.time + ' <em class="tod-' + t.period + '">' + t.periodName + "</em></b></div>" + LC.ClockUI.speedSeg("small emp-speed");
  }
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    // about 30 frames a second is plenty and kind to Chromebooks; slower machines drop to about 20
    if (now - lastFrame < (perf.ms > 18 ? 48 : 31)) return;
    const dt = Math.min(0.1, (now - (lastT || now)) / 1000); lastT = now; lastFrame = now;
    T += dt; stepCars(dt);
    draw();
    if (now - (frame.ck || 0) > 500) { frame.ck = now; paintClock(); }
  }
  let pending = false;
  function requestDraw() {
    if (running || pending || !ctx) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; draw(); });
  }
  function start() {
    if (running || !ctx) return;
    if (LC.motion.reduced()) { requestDraw(); return; }
    running = true; lastT = 0; raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  /* ================= Picking and input ================= */
  function inPoly(px, py, pts) { let inside = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1]; if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside; } return inside; }
  function pickAt(sx, sy) {
    const [wx, wy] = toWorld(sx, sy);
    for (let i = scene.length - 1; i >= 0; i--) {
      const o = scene[i];
      const h = Math.max(o.kind === "vend" ? 14 : 8, o.h || 20), pad = o.kind === "vend" ? 0.08 : 0;
      const pts = [P(o.x0 - pad, o.y1 + pad, 0), P(o.x1 + pad, o.y1 + pad, 0), P(o.x1 + pad, o.y0 - pad, 0), P(o.x1 + pad, o.y0 - pad, h), P(o.x0 - pad, o.y0 - pad, h), P(o.x0 - pad, o.y1 + pad, h)];
      if (inPoly(wx, wy, pts)) return o.pick ? o : null; // the first building under the pointer blocks the ones behind it
    }
    return null;
  }
  function selectObj(o) {
    if (!o) { sel = null; }
    else if (o.kind === "asset" || o.kind === "vend") sel = { kind: "asset", uid: o.a.uid };
    else if (o.kind === "sale") sel = { kind: "lot", id: o.lot.id };
    else if (o.kind === "landmark" && o.spot) sel = { kind: "spot", id: o.spot };
    else if (o.kind === "landmark" && o.lot.landmark === "casino") sel = { kind: "casino" };
    if (o) LC.Audio.play("click");
    syncHash(); paintInfo(); requestDraw();
  }
  function syncHash() {
    const h = !sel ? "#/empire" : sel.kind === "asset" ? "#/empire/a/" + sel.uid : sel.kind === "lot" ? "#/empire/lot/" + sel.id : sel.kind === "spot" ? "#/empire/spot/" + sel.id : "#/empire";
    if (location.hash !== h) history.replaceState(null, "", h);
  }
  function centerOn(x, y, z, zoom) {
    const w = P(x, y, z || 0);
    const tx = w[0], ty = w[1], tz = zoom || Math.max(view.zoom, 1);
    if (LC.motion.reduced() || !running) { view.cx = tx; view.cy = ty; view.zoom = tz; clampView(); requestDraw(); return; }
    const sx = view.cx, sy = view.cy, sz = view.zoom, t0 = performance.now(), dur = 520;
    const anim = (now) => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); view.cx = sx + (tx - sx) * e; view.cy = sy + (ty - sy) * e; view.zoom = sz + (tz - sz) * e; clampView(); if (k < 1) requestAnimationFrame(anim); };
    requestAnimationFrame(anim);
  }
  function objFor(s) { return scene.find((o) => (s.kind === "asset" && (o.kind === "asset" || o.kind === "vend") && o.a.uid === s.uid) || (s.kind === "lot" && o.kind === "sale" && o.lot.id === s.id) || (s.kind === "spot" && o.kind === "landmark" && o.lot.landmark === s.id)); }
  /** Keep the selected building clear of the info panel: to its right on wide screens, above it on phones. */
  function panelShift(z) { return W > 900 ? [-190 / z, 0] : [0, Hh * 0.22 / z]; }
  function focusSel(zoom) {
    if (dirty) buildScene();
    const o = sel && objFor(sel); if (!o) return;
    const z = zoom || Math.max(view.zoom, 1), sh = panelShift(z), w = P((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, 40);
    const tx = w[0] + sh[0], ty = w[1] + sh[1];
    if (LC.motion.reduced() || !running) { view.cx = tx; view.cy = ty; view.zoom = z; clampView(); requestDraw(); return; }
    const sx = view.cx, sy = view.cy, sz = view.zoom, t0 = performance.now();
    const anim = (now) => { const k = Math.min(1, (now - t0) / 520), e = 1 - Math.pow(1 - k, 3); view.cx = sx + (tx - sx) * e; view.cy = sy + (ty - sy) * e; view.zoom = sz + (z - sz) * e; clampView(); if (k < 1) requestAnimationFrame(anim); };
    requestAnimationFrame(anim);
  }
  function fitAll() {
    const as = H().assets;
    const pts = as.map((a) => (a.lot ? EM.LOT[a.lot] : EM.SPOT_LOT[a.place])).filter(Boolean);
    if (!pts.length) { const l = EM.SPOT_LOT.mall; centerOn(l.x + 1.5, l.y + 1.5, 20, 1.05); return; }
    const ws = []; pts.forEach((l) => { ws.push(P(l.x, l.y + l.s)); ws.push(P(l.x + l.s, l.y)); ws.push(P(l.x, l.y, 120)); ws.push(P(l.x + l.s, l.y + l.s)); });
    const x0 = Math.min(...ws.map((p) => p[0])), x1 = Math.max(...ws.map((p) => p[0])), y0 = Math.min(...ws.map((p) => p[1])), y1 = Math.max(...ws.map((p) => p[1]));
    const z = U.clamp(Math.min((W * 0.7) / Math.max(200, x1 - x0), (Hh * 0.7) / Math.max(160, y1 - y0)), 0.45, 1.3);
    view.cx = (x0 + x1) / 2; view.cy = (y0 + y1) / 2; view.zoom = z; clampView(); requestDraw();
  }
  function zoomAt(f, sx, sy) {
    const before = toWorld(sx, sy);
    view.zoom = U.clamp(view.zoom * f, 0.28, 2.6);
    const after = toWorld(sx, sy);
    view.cx += before[0] - after[0]; view.cy += before[1] - after[1];
    clampView(); requestDraw();
  }
  function wireInput() {
    const ptrs = new Map();
    let drag = null, pinch = null, moved = false;
    const local = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener("pointerdown", (e) => {
      cv.setPointerCapture && cv.setPointerCapture(e.pointerId);
      ptrs.set(e.pointerId, local(e));
      if (ptrs.size === 1) { const p = local(e); drag = { x: p[0], y: p[1], cx: view.cx, cy: view.cy }; moved = false; }
      if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: view.zoom, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; moved = true; }
    });
    cv.addEventListener("pointermove", (e) => {
      const p = local(e);
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
      if (pinch && ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        zoomAt((pinch.z * d) / pinch.d / view.zoom, pinch.mid[0], pinch.mid[1]);
        return;
      }
      if (drag && ptrs.size === 1) {
        if (Math.hypot(p[0] - drag.x, p[1] - drag.y) > 6) moved = true;
        if (moved) { view.cx = drag.cx - (p[0] - drag.x) / view.zoom; view.cy = drag.cy - (p[1] - drag.y) / view.zoom; clampView(); cv.classList.add("grabbing"); requestDraw(); }
        return;
      }
      if (e.pointerType === "mouse") {
        const o = pickAt(p[0], p[1]);
        if (o !== hover) { hover = o; cv.style.cursor = o ? "pointer" : "grab"; requestDraw(); }
        tooltip(o, p);
      }
    });
    const up = (e) => {
      const p = local(e);
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (ptrs.size === 0) {
        cv.classList.remove("grabbing");
        if (drag && !moved) selectObj(pickAt(p[0], p[1]));
        drag = null;
      }
    };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", (e) => { ptrs.delete(e.pointerId); drag = null; pinch = null; });
    cv.addEventListener("pointerleave", () => { if (hover) { hover = null; requestDraw(); } tooltip(null); });
    cv.addEventListener("wheel", (e) => { e.preventDefault(); const p = local(e); zoomAt(Math.exp(-e.deltaY * 0.0015), p[0], p[1]); }, { passive: false });
    cv.addEventListener("keydown", (e) => {
      const step = 60 / view.zoom;
      const k = e.key;
      if (k === "ArrowLeft") view.cx -= step; else if (k === "ArrowRight") view.cx += step; else if (k === "ArrowUp") view.cy -= step; else if (k === "ArrowDown") view.cy += step;
      else if (k === "+" || k === "=") zoomAt(1.2, W / 2, Hh / 2); else if (k === "-" || k === "_") zoomAt(1 / 1.2, W / 2, Hh / 2);
      else if (k === "Escape") selectObj(null); else return;
      e.preventDefault(); clampView(); requestDraw();
    });
  }
  function tooltip(o, p) {
    const tip = el && U.$("[data-tip]", el); if (!tip) return;
    if (!o) { tip.hidden = true; return; }
    let html = "";
    if (o.kind === "asset" || o.kind === "vend") { const es = Hd().estimate(o.a), st = Hd().statusOf(o.a); html = "<b>" + U.esc(Hd().title(o.a)) + "</b><span>" + U.esc(st[1]) + "</span>" + (es.building ? "" : '<span class="' + (es.net >= 0 ? "up" : "down") + '">' + U.fmtSigned(es.net) + " / day (est.)</span>"); }
    else if (o.kind === "sale") html = "<b>Lot " + o.lot.label + " · for sale</b><span>" + U.esc(Hd().AREAS[o.lot.area].name) + " · " + (o.lot.size === "l" ? "large" : "small") + " lot</span><span>Build from " + U.fmt(Math.min(...EM.typesFor(o.lot.id).map((k) => Hd().buildPrice(k, o.lot.area)))) + "</span>";
    else if (o.kind === "landmark") html = "<b>" + U.esc(EM.LANDMARKS[o.lot.landmark].name) + "</b><span>" + (o.spot ? "Vending spot · " + EM.machinesAt(o.spot, H().assets).length + " of your machines" : "Visit the casino floor") + "</span>";
    tip.innerHTML = html; tip.hidden = false;
    tip.style.left = Math.min(p[0] + 16, W - 220) + "px"; tip.style.top = Math.max(8, p[1] - 10) + "px";
  }

  /* ================= Panels ================= */
  const money = (n) => U.fmt(Math.round(n));
  let sideTab = "overview", sideOpen = true, charts = [];
  function shell(host) {
    el = host;
    el.innerHTML = '<div class="emp" data-emp>' +
      '<canvas class="emp-cv" tabindex="0" aria-label="Map of Lucky City showing your empire. Drag to move, scroll or pinch to zoom, click a building to select it. The Assets tab lists every building too."></canvas>' +
      '<div class="emp-top"><div class="emp-chip emp-level" data-level></div><div class="emp-chip emp-clock" data-clock></div><div class="emp-chip emp-collect" data-collect></div></div>' +
      '<div class="emp-tools" role="toolbar" aria-label="Map controls">' +
      '<button type="button" class="icon-btn" data-z="in" aria-label="Zoom in">' + ic("plus") + '</button><button type="button" class="icon-btn" data-z="out" aria-label="Zoom out">' + ic("minus") + '</button><button type="button" class="icon-btn" data-z="fit" aria-label="Show my whole empire">' + ic("target") + "</button>" +
      '<button type="button" class="emp-toggle" data-tog="lots" aria-pressed="true">For sale</button><button type="button" class="emp-toggle" data-tog="districts" aria-pressed="false">Districts</button></div>' +
      '<div class="emp-tip" data-tip hidden></div>' +
      '<button type="button" class="emp-sidebtn btn btn-gold btn-sm" data-sidebtn>' + ic("chart") + "Empire stats</button>" +
      '<aside class="emp-side" data-side aria-label="Empire statistics"><div class="emp-side-head"><div class="seg" data-tabs>' + [["overview", "Overview"], ["districts", "Districts"], ["growth", "Growth"], ["assets", "Assets"]].map(([k, l]) => '<button type="button" data-tab="' + k + '">' + l + "</button>").join("") + '</div><button type="button" class="icon-btn emp-side-x" data-sidex aria-label="Hide stats">' + ic("close") + '</button></div><div class="emp-side-body" data-sidebody></div></aside>' +
      '<section class="emp-info" data-info hidden aria-live="polite"></section>' +
      "</div>";
    cv = U.$("canvas", el); ctx = cv.getContext("2d");
    wireInput();
    U.$(".emp-tools", el).onclick = (e) => {
      const z = e.target.closest("[data-z]"), t = e.target.closest("[data-tog]");
      if (z) { if (z.dataset.z === "fit") fitAll(); else zoomAt(z.dataset.z === "in" ? 1.25 : 0.8, W / 2, Hh / 2); }
      if (t) { const k = t.dataset.tog; if (k === "lots") view.showLots = !view.showLots; else { view.showDistricts = !view.showDistricts; view.focusDistrict = null; } t.setAttribute("aria-pressed", String(k === "lots" ? view.showLots : view.showDistricts)); requestDraw(); }
    };
    U.$("[data-tabs]", el).onclick = (e) => { const b = e.target.closest("[data-tab]"); if (b) { sideTab = b.dataset.tab; paintSide(); } };
    U.$("[data-sidex]", el).onclick = () => { sideOpen = false; paintSide(); };
    U.$("[data-sidebtn]", el).onclick = () => { sideOpen = !sideOpen; paintSide(); };
    LC.ClockUI.bindSpeed(U.$("[data-clock]", el));
    if (root.matchMedia && root.matchMedia("(max-width: 900px)").matches) sideOpen = false;
    if (root.ResizeObserver) new ResizeObserver(() => size()).observe(cv);
  }
  function paintTop() {
    if (!el) return;
    const li = Hd().levelInfo(), next = li.next, prog = next ? Math.min(1, Math.min(li.nw / next.netWorth, next.assets ? li.n / next.assets : 1)) : 1;
    U.$("[data-level]", el).innerHTML = '<span class="emp-crest">' + ic("crown") + '</span><div><small>Empire level ' + (li.index + 1) + " · " + li.level.name + "</small><b>" + EM.STAGES[li.index] + '</b><i class="emp-bar"><i style="width:' + Math.round(prog * 100) + '%"></i></i></div>';
    paintClock(true);
    const till = H().assets.reduce((s, a) => s + a.till, 0);
    U.$("[data-collect]", el).innerHTML = "<div><small>Ready to collect</small><b class=\"" + (till < 0 ? "down" : "") + '">' + money(till) + '</b></div><button type="button" class="btn btn-gold btn-sm" data-collectall' + (till > 0 ? "" : " disabled") + ">" + ic("coins") + "Collect</button>";
    U.$("[data-collectall]", el).onclick = () => {
      const pins = H().assets.filter((a) => a.till > 0);
      const n = Hd().collectAll();
      if (n) { LC.Audio.play("cash"); LC.UI.toast("Moved " + U.fmt(n) + " to your wallet.", { title: "Collected", icon: "coins", type: "gold" }); pins.forEach((a) => sparkleAt(a)); }
      paintAll();
    };
  }
  function stat(label, value, cls) { return LC.UI.stat(label, value, cls); }
  function paintSide() {
    if (!el) return;
    const side = U.$("[data-side]", el), body = U.$("[data-sidebody]", el);
    side.classList.toggle("open", sideOpen);
    U.$("[data-sidebtn]", el).classList.toggle("on", sideOpen);
    U.$$("[data-tab]", el).forEach((b) => b.classList.toggle("on", b.dataset.tab === sideTab));
    charts.forEach((c) => c.destroy && c.destroy()); charts = [];
    if (!sideOpen) return;
    const sm = EM.summary(H().assets), li = Hd().levelInfo();
    if (sideTab === "overview") {
      const next = li.next;
      body.innerHTML = '<div class="emp-stage"><span class="eyebrow">Empire level ' + (li.index + 1) + " of 5</span><h3>" + EM.STAGES[li.index] + "</h3><p class=\"muted small\">" + (next ? "Next: <b>" + EM.STAGES[li.index + 1] + "</b>. " + next.desc + " (" + U.fmtShort(li.nw) + " / " + U.fmtShort(next.netWorth) + " net worth · " + li.n + " / " + next.assets + " holdings)" : "The skyline is yours. Top level reached.") + "</p></div>" +
        '<div class="stat-grid emp-stats">' +
        stat("Owned assets", sm.n + (sm.building ? ' <small>(' + sm.building + " building)</small>" : "")) + stat("Property value", money(sm.propValue)) + stat("Business value", money(sm.bizValue)) +
        stat("Passive income / day", money(sm.rev)) + stat("Operating costs / day", money(sm.exp)) +
        stat("Net income / day", '<span class="' + (sm.net >= 0 ? "up" : "down") + '">' + U.fmtSigned(sm.net) + "</span>") + stat("Net income / month", '<span class="' + (sm.monthly >= 0 ? "up" : "down") + '">' + U.fmtSigned(sm.monthly) + "</span>") +
        stat("Districts", sm.districtCount + " / 6") + stat("Loans", money(sm.debt), sm.debt ? "neg" : "") + stat("Empire equity", money(sm.equity), "gold") + "</div>" +
        '<p class="muted small">Income and costs are today\'s estimates from the holdings simulation (season, prices, occupancy, loan payments included). A city month is 30 city days; one city day is 4 real minutes.</p>' +
        (sm.n ? "" : '<div class="emp-empty">' + ic("building") + '<p>Your empire starts with one vending machine. Click a landmark with a <b>vending spot</b> (Golden Mile Mall, Central Station...) or a dotted gold <b>for-sale lot</b> on the map.</p></div>');
    } else if (sideTab === "districts") {
      body.innerHTML = '<ul class="emp-dlist">' + EM.DISTRICT_ORDER.map((d) => {
        const D = EM.DISTRICTS[d], s = sm.districts[d], e = EM.districtEcon(d), free = EM.LOTS.filter((l) => l.kind === "p" && l.district === d && !EM.occupant(l.id, H().assets)).length;
        return '<li><button type="button" data-d="' + d + '"><span class="emp-dot" style="background:' + D.color + '"></span><b>' + D.name + "</b><em>" + (s.n ? U.plural(s.n, "asset") : "Not yet") + "</em>" +
          '<span class="emp-dnums">' + (s.n ? "Equity " + U.fmtShort(s.value) + ' · <span class="' + (s.net >= 0 ? "up" : "down") + '">' + U.fmtSigned(s.net) + "/day</span>" : free + " lots for sale") + "</span>" +
          '<small>' + U.esc(D.desc) + "</small>" +
          '<span class="emp-chips"><i>Land ×' + e.price.toFixed(2) + "</i><i>Rents ×" + e.rent.toFixed(2) + "</i><i>Traffic " + Math.round(e.traffic * 100) + "%</i><i>Visitors " + Math.round(e.tourist * 100) + "%</i><i>Growth " + (e.app * 100 >= 0 ? "+" : "") + (e.app * 100).toFixed(1) + "%/yr</i></span></button></li>";
      }).join("") + "</ul>";
      body.onclick = (e) => { const b = e.target.closest("[data-d]"); if (!b) return; const d = b.dataset.d, bl = EM.BLOCKS.filter((x) => x[2] === d); const x = bl.reduce((s, q) => s + 1 + q[0] * EM.STEP + 3, 0) / bl.length, y = bl.reduce((s, q) => s + 1 + q[1] * EM.STEP + 3, 0) / bl.length; view.showDistricts = true; view.focusDistrict = d; U.$('[data-tog="districts"]', el).setAttribute("aria-pressed", "true"); centerOn(x, y, 0, 0.75); };
      return;
    } else if (sideTab === "growth") {
      const hist = H().hist.filter((h) => h.e != null).slice(-60);
      body.innerHTML = '<h4 class="emp-h4">Empire equity by city day</h4><div data-gchart></div><h4 class="emp-h4">Daily result</h4><div data-gbars></div><h4 class="emp-h4">Net worth</h4><div data-gnw></div><p class="muted small">Recorded once a city day (every 4 real minutes).</p>';
      if (hist.length > 1) charts.push(LC.Chart.line(U.$("[data-gchart]", body), hist.map((h) => ({ x: "Day " + h.d, v: h.e })), { height: 150, ariaLabel: "Empire equity by city day", fmt: (v) => U.fmtShort(Math.round(v)), noChange: true }));
      else U.$("[data-gchart]", body).innerHTML = '<p class="muted small">Your empire\'s growth shows here after a couple of city days.</p>';
      const bars = H().hist.filter((h) => h.n != null).slice(-30);
      if (bars.length) LC.Chart.bars(U.$("[data-gbars]", body), bars.map((h) => ({ x: "Day " + h.d, v: h.n })), { height: 110, ariaLabel: "Holdings result by city day" }); else U.$("[data-gbars]", body).innerHTML = '<p class="muted small">No city days recorded yet.</p>';
      const nw = H().hist.slice(-60);
      if (nw.length > 1) charts.push(LC.Chart.line(U.$("[data-gnw]", body), nw.map((h) => ({ x: "Day " + h.d, v: h.v })), { height: 120, ariaLabel: "Net worth by city day", fmt: (v) => U.fmtShort(Math.round(v)), noChange: true }));
      else U.$("[data-gnw]", body).innerHTML = '<p class="muted small">Not enough days yet.</p>';
    } else {
      const as = H().assets.slice();
      if (!as.length) { body.innerHTML = '<p class="muted">You don\'t own anything yet.</p>'; return; }
      body.innerHTML = EM.DISTRICT_ORDER.map((d) => {
        const list = as.filter((a) => EM.districtOf(a) === d); if (!list.length) return "";
        return '<h4 class="emp-h4"><span class="emp-dot" style="background:' + EM.DISTRICTS[d].color + '"></span>' + EM.DISTRICTS[d].name + '</h4><ul class="emp-alist">' + list.map((a) => { const st = Hd().statusOf(a), es = Hd().estimate(a); return '<li><button type="button" data-uid="' + a.uid + '" class="' + (sel && sel.uid === a.uid ? "on" : "") + '"><span class="hd-st ' + st[0] + '"></span><b>' + U.esc(Hd().title(a)) + "</b><small>" + Hd().TYPES[a.type].name + " · " + U.esc(st[1]) + '</small><em class="' + (es.net >= 0 ? "up" : "down") + '">' + (es.building ? "–" : U.fmtSigned(es.net)) + "</em></button></li>"; }).join("") + "</ul>";
      }).join("") + (as.some((a) => Hd().TYPES[a.type].lot && !a.lot) ? '<p class="muted small">Some buildings couldn\'t be placed because every lot that fits them is taken.</p>' : "");
    }
    body.onclick = (e) => { const b = e.target.closest("[data-uid]"); if (!b) return; sel = { kind: "asset", uid: b.dataset.uid }; syncHash(); paintInfo(); focusSel(1.2); if (root.matchMedia("(max-width: 900px)").matches) { sideOpen = false; paintSide(); } };
  }

  /* The info panel for whatever is selected */
  function paintInfo() {
    if (!el) return;
    const box = U.$("[data-info]", el);
    if (!sel) { box.hidden = true; return; }
    if (sel.kind === "asset") { const a = Hd().find(sel.uid); if (!a) { sel = null; box.hidden = true; return; } box.hidden = false; return infoAsset(box, a); }
    if (sel.kind === "lot") { const lot = EM.LOT[sel.id]; if (!lot || EM.occupant(lot.id, H().assets)) { const a = lot && EM.occupant(lot.id, H().assets); sel = a ? { kind: "asset", uid: a.uid } : null; return paintInfo(); } box.hidden = false; return infoLot(box, lot); }
    if (sel.kind === "spot") { box.hidden = false; return infoSpot(box, sel.id); }
    if (sel.kind === "casino") { box.hidden = false; box.innerHTML = head("Lucky City Casino", "Landmark · Downtown · Old Town", "") + '<p class="muted small">The heart of Lucky City. It isn\'t for sale, but the tables are open.</p><div class="emp-actions"><a class="btn btn-gold btn-sm" href="#/casino">' + ic("casino") + "Casino floor</a></div>"; wireClose(box); return; }
  }
  function head(title, sub, status, pic) {
    return '<button type="button" class="icon-btn emp-x" data-x aria-label="Close">' + ic("close") + '</button><div class="emp-ihead">' + (pic || "") + '<div><span class="eyebrow">' + sub + "</span><h3>" + title + "</h3>" + (status || "") + "</div></div>";
  }
  function wireClose(box) { U.$("[data-x]", box).onclick = () => selectObj(null); }
  function row(k, v, cls) { return "<div><span>" + k + '</span><b class="' + (cls || "") + '">' + v + "</b></div>"; }
  function infoAsset(box, a) {
    const t = Hd().TYPES[a.type], es = Hd().estimate(a), st = Hd().statusOf(a), d = EM.DISTRICTS[EM.districtOf(a)];
    const lot = a.lot ? EM.LOT[a.lot] : null, list = t.upgrades || t.renos || [];
    const max = a.type === "str" ? 4 : list.length, lv = a.type === "str" ? t.interiors.findIndex((x) => x.id === a.interior) * 2 : a.ups.length;
    const recent = a.log.slice(-7), avg = recent.length ? Math.round(recent.reduce((s, x) => s + x.r - x.e, 0) / recent.length) : null;
    const building = Hd().building(a), bp = Hd().buildProgress(a), ti = Hd().timeInfo(a);
    box.innerHTML = head("PROPERTY: " + U.esc(Hd().title(a)).toUpperCase(), t.name + " · " + where(Hd().placeName(a), d.name) + (lot ? " · lot " + lot.label : ""), '<span class="hd-st ' + st[0] + '">' + U.esc(st[1]) + "</span>", Hd().picture(a)) +
      (building ? '<div class="emp-build"><div class="bar"><i style="width:' + Math.round(bp.p * 100) + '%"></i></div><small>Opens in ' + U.plural(bp.left, "city hour") + " (about " + realTime(bp.left) + "). It earns nothing until then.</small></div>" : "") +
      '<div class="tk-break emp-rows">' +
      row("Purchase price", money(a.cost) + (a.spent ? ' <small>+ ' + U.fmtShort(a.spent) + " upgrades</small>" : "")) +
      row("Current estimated value", money(Hd().value(a))) +
      row("Daily revenue", money(es.rev)) + row("Daily expenses", money(es.exp)) +
      row("Net daily income", U.fmtSigned(es.net), es.net >= 0 ? "up" : "down") +
      (avg != null ? row("Last " + recent.length + " days, average", U.fmtSigned(avg) + " / day", avg >= 0 ? "up" : "down") : "") +
      row("Status", building ? "Under construction" : a.broken ? "Out of order" : t.kind === "business" ? (ti && !ti.open ? "Closed for now" : "Operating" + (ti && ti.busyText ? " · " + ti.busyText.toLowerCase() : "")) : t.units ? a.occ + "/" + t.units + " leased" : a.type === "str" ? "Listed" : a.tenant ? "Leased" : "Vacant") +
      (ti && ti.hours ? row("Opening hours", '<span class="open-dot ' + (ti.open && !building ? "on" : "") + '"></span>' + ti.hoursText + "<small>" + (building ? "From opening day" : U.esc(ti.status)) + "</small>") : "") +
      (ti && t.kind === "business" && !building ? row("Busiest", ti.peakText + (ti.week > 1.04 ? " <small>" + ti.weekday + "s +" + Math.round((ti.week - 1) * 100) + "%</small>" : ti.week < 0.96 ? " <small>" + ti.weekday + "s " + Math.round((ti.week - 1) * 100) + "%</small>" : "")) : "") +
      (ti && ti.guestText && !building ? row(a.type === "hotel" || a.type === "str" ? "Tonight" : "Right now", "<small>" + U.esc(ti.guestText) + "</small>") : "") +
      row("Upgrade level", '<span class="emp-stars">' + "★".repeat(Math.min(lv, max)) + '<i>' + "★".repeat(Math.max(0, max - lv)) + "</i></span>") +
      (a.loan ? row("Loan left", money(a.loan), "down") : "") +
      row("Ready to collect", money(a.till), a.till < 0 ? "down" : "") + "</div>" +
      '<p class="muted small">Estimates for today from the holdings simulation.</p>' +
      '<div class="emp-actions"><a class="btn btn-ghost btn-sm" href="#/holdings/a/' + a.uid + '">' + ic("gear") + 'Manage business</a><button type="button" class="btn btn-ghost btn-sm" data-act="up">' + ic("star") + 'Upgrade</button><button type="button" class="btn btn-ghost btn-sm" data-act="fin">' + ic("chart") + 'View finances</button><button type="button" class="btn btn-danger-ghost btn-sm" data-act="sell">' + ic("coins") + "Sell asset</button>" +
      (a.till ? '<button type="button" class="btn btn-gold btn-sm" data-act="collect">' + ic("coins") + (a.till > 0 ? "Collect " + money(a.till) : "Pay bills") + "</button>" : "") + "</div>";
    wireClose(box);
    U.$(".emp-actions", box).onclick = (e) => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      const k = b.dataset.act;
      if (k === "up") upgradeModal(a);
      else if (k === "fin") financeModal(a);
      else if (k === "sell") sellFlow(a);
      else if (k === "collect") { const n = Hd().collect(a.uid); if (n > 0) { LC.Audio.play("cash"); sparkleAt(a); LC.UI.toast("Moved " + U.fmt(n) + " to your wallet.", { title: "Collected", icon: "coins", type: "gold" }); } else if (n < 0) LC.UI.toast("Paid " + U.fmt(-n) + " of bills.", { icon: "check" }); else LC.UI.toast("Not enough in your wallet to pay the bills.", { type: "error" }); paintAll(); }
    };
  }
  /** "Old Town · Downtown", but just "Downtown" when the area and the district share a name. */
  function where(area, district) { return area === district || area.indexOf(district) === 0 ? U.esc(area) : U.esc(area) + " · " + district; }
  function econRows(area) {
    const A = Hd().AREAS[area];
    return '<div class="emp-chips"><i>Land ×' + A.price.toFixed(2) + "</i><i>Rents ×" + A.rent.toFixed(2) + "</i><i>Traffic " + Math.round(A.traffic * 100) + "%</i><i>Visitors " + Math.round(A.tourist * 100) + "%</i><i>Growth " + (A.app >= 0 ? "+" : "") + (A.app * 100).toFixed(1) + "%/yr</i></div>";
  }
  function tmpAsset(type, area) {
    const t = Hd().TYPES[type], price = Hd().buildPrice(type, area);
    const o = { type, place: area, ups: [], cond: 100, stock: 100, tier: "normal", broken: false, value: price, cost: price, loan: 0, pay: 0, rentLvl: 1, tenant: true, occ: t.units || 0, interior: "basic", reviews: 0, rating: 0, till: 0, log: [], ready: 0 };
    if (type === "str") o.nightly = Hd().strMarketNightly(o);
    return o;
  }
  function infoLot(box, lot) {
    const D = EM.DISTRICTS[lot.district], types = EM.typesFor(lot.id), bal = S().wallet.balance, full = H().assets.length >= 40;
    box.innerHTML = head("LOT " + lot.label + " · FOR SALE", where(Hd().AREAS[lot.area].name, D.name) + " · " + (lot.size === "l" ? "large lot (3×3)" : "small lot (2×2)"), "") +
      '<p class="muted small">' + U.esc(D.desc) + "</p>" + econRows(lot.area) +
      '<h4 class="emp-h4">What you can build here</h4><ul class="emp-blist">' + types.map((k) => {
        const t = Hd().TYPES[k], u = Hd().unlocked(k), price = Hd().buildPrice(k, lot.area), es = Hd().estimate(tmpAsset(k, lot.area)), down = t.kind === "property" ? Math.ceil(price * LC.CONFIG.holdings.minDown) : price;
        const why = !u.ok ? u.reason : full ? "You own the maximum 40 holdings" : down > bal ? "Need " + U.fmt(down) + (t.kind === "property" ? " down" : "") : "";
        return '<li class="' + (why ? "off" : "") + '">' + Hd().picture(k) + '<div><b>' + t.name + "</b><small>" + U.fmt(price) + (t.kind === "property" ? " · " + Math.round(LC.CONFIG.holdings.minDown * 100) + "% down" : "") + " · builds in " + U.plural(t.build, "city hour") + " (" + realTime(t.build) + ")</small><small>When running: about <b class=\"" + (es.net >= 0 ? "up" : "down") + '">' + U.fmtSigned(es.net) + "</b> / day" + (t.units ? " with every " + t.unitWord + " leased" : t.kind === "property" && k !== "str" ? " with a tenant" : "") + "</small>" + (why ? '<small class="emp-why">' + ic("lock") + " " + U.esc(why) + "</small>" : "") + '</div><button type="button" class="btn btn-gold btn-sm" data-build="' + k + '"' + (why ? " disabled" : "") + ">Build</button></li>";
      }).join("") + "</ul>" +
      '<p class="muted small">Building costs ' + Math.round((1 - LC.CONFIG.holdings.buildDiscount) * 100) + "% less than buying one already open in Holdings, but it earns nothing until construction finishes. Bigger buildings take longer.</p>";
    wireClose(box);
    U.$(".emp-blist", box).onclick = (e) => { const b = e.target.closest("[data-build]"); if (b && !b.disabled) buildFlow(lot, b.dataset.build); };
  }
  function infoSpot(box, spot) {
    const L = EM.LANDMARKS[spot], sp = Hd().SPOTS[spot], ms = EM.machinesAt(spot, H().assets), t = Hd().TYPES.vending, u = Hd().unlocked("vending");
    const total = H().assets.filter((a) => a.type === "vending").length;
    const why = !u.ok ? u.reason : total >= t.max ? "You own the maximum " + t.max + " machines" : H().assets.length >= 40 ? "You own the maximum 40 holdings" : t.price > S().wallet.balance ? "Need " + U.fmt(t.price) : "";
    box.innerHTML = head(U.esc(L.name).toUpperCase(), "Vending spot · " + EM.DISTRICTS[EM.SPOT_DISTRICT[spot]].name, "", Hd().picture("vending")) +
      '<p class="muted small">' + U.esc(sp.note) + ". Foot traffic " + Math.round(sp.traffic * 100) + "%.</p>" +
      '<h4 class="emp-h4">Your machines here (' + ms.length + ")</h4>" +
      (ms.length ? '<ul class="emp-alist">' + ms.map((a) => { const st = Hd().statusOf(a), es = Hd().estimate(a); return '<li><button type="button" data-uid="' + a.uid + '"><span class="hd-st ' + st[0] + '"></span><b>' + U.esc(Hd().title(a)) + "</b><small>" + U.esc(st[1]) + '</small><em class="' + (es.net >= 0 ? "up" : "down") + '">' + U.fmtSigned(es.net) + "</em></button></li>"; }).join("") + "</ul>" : '<p class="muted small">None yet. A machine earns about $30–70 a day after stock and fees.</p>') +
      '<div class="emp-actions"><button type="button" class="btn btn-gold btn-sm" data-install' + (why ? " disabled" : "") + ">" + ic("plus") + "Install a vending machine · " + U.fmt(t.price) + "</button></div>" + (why ? '<p class="emp-why small">' + ic("lock") + " " + U.esc(why) + "</p>" : "");
    wireClose(box);
    box.onclick = async (e) => {
      const m = e.target.closest("[data-uid]"); if (m) { sel = { kind: "asset", uid: m.dataset.uid }; syncHash(); paintInfo(); requestDraw(); return; }
      const ins = e.target.closest("[data-install]"); if (!ins || ins.disabled) return;
      const ok = await LC.UI.confirm("Install a vending machine?", "<p>A new machine outside <b>" + U.esc(L.name) + "</b> for <b>" + U.fmt(t.price) + "</b>, paid from your wallet. It starts selling on the next city day.</p>", "Install it");
      if (!ok) return;
      const r = Hd().buy("vending", spot);
      if (!r.ok) { LC.UI.toast(r.reason, { type: "error", icon: "info" }); LC.Audio.play("error"); return; }
      LC.Audio.play("cash"); LC.UI.toast(Hd().title(r.asset) + " is up and running.", { title: "Installed", icon: "coins", type: "gold" });
      sel = { kind: "asset", uid: r.asset.uid }; dirty = true; syncHash(); paintAll(); sparkleAt(r.asset);
    };
  }
  async function buildFlow(lot, type) {
    const t = Hd().TYPES[type], price = Hd().buildPrice(type, lot.area), minDown = Math.ceil(price * LC.CONFIG.holdings.minDown);
    let down = price;
    if (t.kind === "property") {
      down = Math.min(price, Math.max(minDown, S().wallet.balance >= price ? price : Math.floor(S().wallet.balance / 1000) * 1000));
      const node = U.h("div");
      const paint = () => {
        const loan = price - down, pay = loan ? Math.round(loan * (LC.CONFIG.holdings.loanRatePerDay + 1 / 1800) * 100) / 100 : 0;
        node.innerHTML = "<p>A new " + t.name.toLowerCase() + " on lot <b>" + lot.label + "</b> in " + U.esc(Hd().AREAS[lot.area].name) + ". Construction takes " + U.plural(t.build, "city hour") + " (" + realTime(t.build) + ").</p>" +
          '<label class="lw-slider"><span>Down payment <b>' + U.fmt(down) + " (" + Math.round((down / price) * 100) + '%)</b></span><input type="range" min="' + minDown + '" max="' + price + '" step="' + Math.max(500, Math.round(price / 100 / 500) * 500) + '" value="' + down + '" data-down></label>' +
          '<div class="tk-break">' + row("Construction cost", U.fmt(price)) + row("Paid now", U.fmt(down)) + row("Loan", U.fmt(loan)) + (loan ? row("Loan payment", U.fmtCents(pay) + " / day once open") : "") + row("Wallet after", U.fmt(S().wallet.balance - down), S().wallet.balance - down < 0 ? "down" : "") + "</div>";
        const r = U.$("[data-down]", node); r.oninput = () => { down = Number(r.value); paint(); U.$("[data-down]", node).focus(); };
      };
      paint();
      const ok = await LC.UI.modal({ title: "Build a " + t.name + "?", node, actions: [{ label: "Cancel", cls: "btn-ghost", value: false }, { label: "Start building", cls: "btn-gold", value: true }] });
      if (!ok) return;
    } else {
      const ok = await LC.UI.confirm("Build a " + t.name + "?", "<p>A new " + t.name.toLowerCase() + " on lot <b>" + lot.label + "</b> in " + U.esc(Hd().AREAS[lot.area].name) + " for <b>" + U.fmt(price) + "</b>, paid from your wallet.</p><p>Construction takes " + U.plural(t.build, "city hour") + " (" + realTime(t.build) + "). It earns nothing until it opens.</p>", "Start building");
      if (!ok) return;
    }
    const r = Hd().buy(type, lot.area, down, { lot: lot.id, build: true });
    if (!r.ok) { LC.UI.toast(r.reason, { type: "error", icon: "info" }); LC.Audio.play("error"); return; }
    LC.Audio.play("cash");
    LC.UI.toast(Hd().title(r.asset) + ": construction started. It opens in " + realTime(t.build) + ".", { title: "Groundbreaking", icon: "building", type: "gold", ms: 4000 });
    effects.push({ kind: "dust", x: lot.x + lot.s / 2, y: lot.y + lot.s / 2, t0: performance.now(), dur: 1400 });
    watching.add(r.asset.uid);
    sel = { kind: "asset", uid: r.asset.uid }; dirty = true; syncHash(); paintAll();
  }
  function upgradeModal(a) {
    const t = Hd().TYPES[a.type], node = U.h("div.emp-upg");
    const paint = () => {
      let h = '<p class="muted small">Upgrades are paid from your wallet and change how the building looks on the map.</p>';
      if (a.type === "str") {
        const cur = t.interiors.findIndex((y) => y.id === a.interior);
        h += t.interiors.map((x, i) => { const cost = x.cost - t.interiors[cur].cost; return '<div class="hd-row"><div><b>' + x.name + " interior</b><small>Guests expect about " + x.rating + "★ · nightly prices ×" + x.mult + "</small></div>" + (i <= cur ? '<span class="hd-st ok">' + (i === cur ? "Current" : "Included") + "</span>" : '<button type="button" class="btn btn-gold btn-sm" data-int="' + x.id + '"' + (cost > S().wallet.balance ? " disabled" : "") + ">" + U.fmt(cost) + "</button>") + "</div>"; }).join("");
      } else h += (t.upgrades || t.renos).map((u) => { const cost = u.cost || Math.round(a.value * u.costPct); return '<div class="hd-row"><div><b>' + u.name + "</b><small>" + u.desc + "</small></div>" + (a.ups.includes(u.id) ? '<span class="hd-st ok">Done</span>' : '<button type="button" class="btn btn-gold btn-sm" data-up="' + u.id + '"' + (cost > S().wallet.balance ? " disabled" : "") + ">" + U.fmt(cost) + "</button>") + "</div>"; }).join("");
      node.innerHTML = h + '<p class="tk-err" data-err></p>';
    };
    paint();
    node.onclick = (e) => {
      const b = e.target.closest("[data-up],[data-int]"); if (!b || b.disabled) return;
      const r = b.dataset.up ? Hd().upgrade(a.uid, b.dataset.up) : Hd().setInterior(a.uid, b.dataset.int);
      if (!r.ok) { U.$("[data-err]", node).textContent = r.reason; LC.Audio.play("error"); return; }
      LC.Audio.play("cash"); LC.UI.toast("Paid " + U.fmt(r.cost) + ". Look at it now!", { title: "Upgraded", icon: "star", type: "gold" });
      sparkleAt(a); paint(); paintAll();
    };
    LC.UI.modal({ title: (t.renos ? "Renovate " : a.type === "str" ? "Furnish " : "Upgrade ") + U.esc(Hd().title(a)), node, actions: [{ label: "Done", cls: "btn-gold", value: true }] });
  }
  function financeModal(a) {
    const node = U.h("div.emp-fin"), title = Hd().title(a);
    const txs = H().tx.filter((x) => x.label.includes(title)).slice(0, 12);
    const tot = a.log.reduce((s, d) => ({ r: s.r + d.r, e: s.e + d.e }), { r: 0, e: 0 });
    node.innerHTML = '<div class="stat-grid">' + stat("Revenue (" + a.log.length + " days)", money(tot.r)) + stat("Costs (" + a.log.length + " days)", money(tot.e)) + stat("Result", '<span class="' + (tot.r - tot.e >= 0 ? "up" : "down") + '">' + U.fmtSigned(tot.r - tot.e) + "</span>") + stat("Collected so far", money(a.earned)) + stat("Paid", money(a.cost + a.spent)) + stat("Value now", money(Hd().value(a))) + "</div>" +
      '<h4 class="emp-h4">Last 30 city days</h4><div data-fbars></div><ul class="hd-log">' + (a.log.slice(-6).reverse().map((d) => "<li><span>Day " + d.d + "</span><span>" + U.esc(d.n) + '</span><b class="' + (d.r - d.e >= 0 ? "up" : "down") + '">' + U.fmtSigned(d.r - d.e) + "</b><small>" + U.fmt(d.r) + " in · " + U.fmt(d.e) + " out</small></li>").join("") || '<li class="muted">No full city days yet.</li>') + "</ul>" +
      '<h4 class="emp-h4">Transactions</h4>' + (txs.length ? '<ul class="hd-tx">' + txs.map((x) => '<li><span class="tx-k ' + x.kind + '">' + x.kind + "</span><span>" + U.esc(x.label) + "<small>Day " + x.day + '</small></span><b class="' + (x.amount >= 0 ? "up" : "down") + '">' + U.fmtSigned(x.amount) + "</b></li>").join("") + "</ul>" : '<p class="muted small">Nothing yet.</p>');
    LC.UI.modal({ title: "Finances · " + U.esc(title), node, wide: true, actions: [{ label: "Close", cls: "btn-gold", value: true }], onOpen: (body) => { const host = U.$("[data-fbars]", body); setTimeout(() => LC.Chart.bars(host, a.log.map((d) => ({ x: "Day " + d.d, v: d.r - d.e })), { height: 140, ariaLabel: "Daily result" }), 30); } });
  }
  async function sellFlow(a) {
    const sp = Hd().sellPreview(a), t = Hd().TYPES[a.type];
    const ok = await LC.UI.confirm("Sell " + U.esc(Hd().title(a)) + "?", '<div class="tk-break">' + row("Estimated sale price", U.fmt(sp.value)) + row("Selling fee (" + Math.round(LC.CONFIG.holdings.sellFee[t.kind] * 100) + "%)", "−" + U.fmt(sp.fee)) + (sp.loan ? row("Loan repaid", "−" + U.fmt(sp.loan)) : "") + (sp.till ? row("Uncollected", U.fmtSigned(sp.till)) : "") + row("You receive", U.fmtSigned(sp.net), sp.net >= 0 ? "up" : "down") + "</div><p>The building leaves your empire and the lot goes back up for sale. This can't be undone.</p>", "Sell", true);
    if (!ok) return;
    const lot = a.lot ? EM.LOT[a.lot] : EM.SPOT_LOT[a.place];
    const r = Hd().sell(a.uid);
    if (!r.ok) { LC.UI.toast(r.reason, { type: "error", icon: "info" }); return; }
    LC.Audio.play("cash"); LC.UI.toast("Sold for " + U.fmt(r.value) + ". You received " + U.fmtSigned(r.net) + ".", { title: "Sold", icon: "coins" });
    if (lot) effects.push({ kind: "dust", x: lot.x + lot.s / 2, y: lot.y + lot.s / 2, t0: performance.now(), dur: 1400 });
    sel = a.lot ? { kind: "lot", id: a.lot } : a.type === "vending" ? { kind: "spot", id: a.place } : null;
    dirty = true; syncHash(); paintAll();
  }
  function sparkleAt(a) {
    const lot = a.lot ? EM.LOT[a.lot] : EM.SPOT_LOT[a.place]; if (!lot) return;
    effects.push({ kind: "spark", x: lot.x + lot.s / 2, y: lot.y + lot.s / 2, z: 40, t0: performance.now(), dur: 1100 });
    requestDraw();
  }
  function paintAll() { if (!el || !el.offsetParent) return; paintTop(); paintSide(); paintInfo(); requestDraw(); }

  /* ================= Construction finishing (on any screen) ================= */
  const watching = new Set();
  function checkBuilt() {
    if (!S() || !S().holdings) return;
    let any = false;
    H().assets.forEach((a) => {
      if (!a.ready) return;
      if (Hd().building(a)) { watching.add(a.uid); return; }
      if (watching.has(a.uid)) {
        watching.delete(a.uid); any = true;
        LC.UI.toast(Hd().title(a) + " is finished and open for business.", { title: "Construction complete", icon: "building", type: "gold", ms: 4500 });
        LC.Audio.play("win");
        sparkleAt(a);
      }
    });
    if (any) { dirty = true; LC.bus.emit("holdings:changed", { kind: "built" }); }
    return any;
  }

  /* ================= Screen ================= */
  function onShow(host, p) {
    if (!el) shell(host);
    p = p || [];
    document.body.classList.add("on-empire");
    dirty = true;
    size();
    let target = null;
    if (p[0] === "a" && Hd().find(p[1])) target = { kind: "asset", uid: p[1] };
    else if (p[0] === "lot" && EM.LOT[p[1]]) target = { kind: "lot", id: p[1] };
    else if (p[0] === "spot" && EM.SPOT_LOT[p[1]]) target = { kind: "spot", id: p[1] };
    const first = !shown; shown = true;
    if (view.showLots == null) { view.showLots = H().assets.length < 6; U.$('[data-tog="lots"]', el).setAttribute("aria-pressed", String(view.showLots)); }
    if (target) { sel = target; buildScene(); const o = objFor(sel); if (o) { view.zoom = Math.max(view.zoom, 1.1); const w = P((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, 40), sh = panelShift(view.zoom); view.cx = w[0] + sh[0]; view.cy = w[1] + sh[1]; clampView(); } }
    else if (first) fitAll();
    paintAll();
    start();
    setTimeout(() => cv && cv.focus({ preventScroll: true }), 50);
  }
  let shown = false;
  function onHide() { stop(); document.body.classList.remove("on-empire"); tooltip(null); }

  if (root.document && LC.Nav) {
    LC.Nav.register("empire", { render: (h) => shell(h), onShow, onHide, title: () => "My Empire" });
    LC.bus.on("holdings:changed", () => { dirty = true; if (el && el.offsetParent) paintAll(); });
    LC.bus.on("city:tick", () => { checkBuilt(); if (el && el.offsetParent) { paintTop(); if ((sel && sel.kind === "asset") || H().assets.some((a) => a.ready && Hd().building(a))) paintInfo(); requestDraw(); } });
    LC.bus.on("city:caughtup", () => { checkBuilt(); dirty = true; });
    LC.bus.on("city:speed", () => { paintClock(true); requestDraw(); });
    LC.bus.on("holdings:changed", () => { TK = ""; });
    // without the animation loop (reduced motion) the clock and the light still follow the time
    setInterval(() => { if (!running && el && el.offsetParent) { paintClock(); requestDraw(); } }, 2000);
    LC.bus.on("balance", () => { if (el && el.offsetParent && sel && sel.kind !== "asset") paintInfo(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else if (el && el.offsetParent) start(); });
    root.addEventListener("resize", () => { if (el && el.offsetParent) size(); });
  }
  if (LC.Progress) LC.Progress.addAchievements([
    { id: "em_build", name: "Groundbreaking", desc: "Start building something on an empty lot.", icon: "building", cash: 0, xp: 150, check: () => (S().holdings.stats.built || 0) >= 1 },
    { id: "em_districts", name: "All Over Town", desc: "Own something in all six districts.", icon: "target", cash: 0, xp: 800, check: () => EM.summary(S().holdings.assets).districtCount >= 6 },
  ]);

  LC.Empire = { view, buildScene, draw, perf: () => perf, select: (s) => { sel = s; paintInfo(); requestDraw(); }, checkBuilt, scene: () => scene, toScreen, P };
})(window);
