/* Wyrmcrown · js/street.js: talk that nobody stops for. Two people by a well say what they think of the war, and you may listen, or walk on. You can ask a stranger
   a thing and get an answer without the world standing still for it. What is said comes from js/hearsay.js, and is only ever true. Also: which tune goes with what. */
(function (GL, WY) {
  "use strict";
  const St = (WY.Street = {}), H = WY.Hear, Sp = WY.Speech, ui = GL.ui, clamp = GL.U.clamp, R = Math.random;
  let next = 0, busy = 0, bub = null, say = null; const free = () => !ui.talking && !(ui.topModal && ui.topModal()) && !document.hidden;
  /* o: { place, L: [{ p, v, x, y, s }], mid, half, put(p, text, seconds), turn(a, b) }. Called on every picture; does something about four times a minute */
  St.tick = (t, o) => {
    if (busy || t < next && next - t < 60 || !free() || Sp.now("page") || (St.asked && t < St.asked)) return; next = t + 6 + R() * 7; const at0 = WY.S, near = o.L.filter((q) => Math.abs(q.x() - o.mid()) < o.half() * 0.86); if (!near.length) return;
    const fit = (v, not) => near.filter((q) => !not.includes(q)).map((q) => [H.kin(q.v, v) + R() * 0.5, q]).sort((a, b) => b[0] - a[0])[0], e = H.pick(o.place, R, (v) => near.some((q) => H.kin(q.v, v) > 0)); if (!e) return; const cast = {}, used = []; for (const l of e.say) { if (cast[l.v]) continue; const f = fit(l.v, used); if (!f || f[0] < 1) { delete WY.S.heard[e.id]; next = t + 2; return; } cast[l.v] = f[1]; used.push(f[1]); }
    if (used.length > 1 && o.turn) o.turn(used[0], used[1]); busy = 1; const wide = o.hear || 620;
    Sp.air(e.say.map((l) => ({ v: l.v, t: l.t, m: l.m, at: () => { const q = cast[l.v], d = q.x() - o.mid(); return WY.S !== at0 || Math.abs(d) > wide * 1.5 ? null : { pan: clamp(d / wide, -1, 1) * 0.6, far: clamp((Math.abs(d) - 120) / wide, 0, 1) * (o.dim || 1) }; }, show: (h) => o.put(cast[l.v], l.t, h.len, h, used) })), { ok: () => free() && (!o.ok || o.ok()) }).then(() => { busy = 0; if (o.done) o.done(used); });
  };
  St.reset = (t) => { next = (t || 0) + 3 + R() * 3; bub = null; say = null; St.shut(); Sp.stop("air"); };

  /* ---- a small piece of paper over somebody's head, for the places that have none of their own ---- */
  St.put = (q, text, len, h) => { bub = { q, t: `“${text}”`, t0: ui.view.t || 0, end: (ui.view.t || 0) + len + 0.7, L: null, h }; }; St.paper = (c, t, lo, hi, z = 1) => {
    if (!bub || t > bub.end || ui.talking) return; const q = bub.q, a = Math.min(1, (t - bub.t0) * 5, (bub.end - t) * 3), S = clamp(GL.set.subSize || 1, 0.8, 1.6) * z; c.save(); c.globalAlpha = Math.max(0, a); c.font = `600 ${Math.round(18 * S)}px Alegreya, Georgia, serif`; c.textAlign = "center"; if (!bub.L || bub.z !== S) { bub.z = S; const L = [""], most = Math.min(330 * S, (hi - lo) * 0.8); for (const w of bub.t.split(" ")) { const n = (L[L.length - 1] + " " + w).trim(); if (c.measureText(n).width > most) L.push(w); else L[L.length - 1] = n; } bub.L = L; bub.w = Math.max(...L.map((l) => c.measureText(l).width)) + 24 * S; }
    const L = bub.L, g = 22 * S, h = L.length * g + 14 * S, w = bub.w, X = q.x(), x = clamp(X, lo + w / 2 + 8, Math.max(lo + w / 2 + 8, hi - w / 2 - 8)), y = q.y() - h - 14; c.fillStyle = "rgba(250,238,208,.95)"; c.beginPath(); if (c.roundRect) c.roundRect(x - w / 2, y, w, h, 7); else c.rect(x - w / 2, y, w, h); c.fill(); c.beginPath(); c.moveTo(clamp(X, x - w / 2 + 12, x + w / 2 - 12) - 6, y + h - 1); c.lineTo(X, y + h + 11); c.lineTo(clamp(X, x - w / 2 + 12, x + w / 2 - 12) + 6, y + h - 1); c.fill(); c.fillStyle = "#2a160a"; L.forEach((l, i) => c.fillText(l, x, y + g * (i + 0.86) + 4 * S)); c.restore();
  };

  /* ---- asking a stranger ---- four words at the bottom of the glass, which go away when you do */
  const box = () => { let e = document.getElementById("wyask"); if (!e) { e = document.createElement("div"); e.id = "wyask"; document.body.appendChild(e); } return e; }; St.asked = 0;
  St.shut = () => { St.asked = 0; say = null; const e = document.getElementById("wyask"); if (e) { e.className = ""; e.innerHTML = ""; } };
  /* q: { v, x }, o: { place, put(text, seconds), t() } */
  St.stop = (q, o) => {
    const e = box(), S0 = {}; say = { q, o }; St.asked = o.t() + 14; Sp.stop("air"); const tell = (k) => { const a = k === "no" ? H.NO[0] : H.answer(k, q.v, o.place, R); if (!a || !a.t) { S0[k] = 1; o.put("…", 1.6); draw(); return; } S0[k] = 1; const L = [a, ...(a.more || [])]; Sp.stop("air"); St.asked = o.t() + 16; (async () => { const me = say; for (const l of L) { if (me !== say) return; const h = Sp.say(l, { kind: "air", rank: 4, on: (n) => o.put(l.t, n.len, n) }); if (!(await h.done)) return; } })(); draw(); };
    const draw = () => { const L = Object.keys(H.ASK).filter((k) => !S0[k]); if (!L.length) { setTimeout(St.shut, 2600); e.className = ""; return; } e.className = "on"; e.innerHTML = L.map((k) => `<button data-k="${k}">${H.ASK[k]}</button>`).join(""); }; e.onpointerdown = (ev) => ev.stopPropagation(); e.onclick = (ev) => { ev.stopPropagation(); const b = ev.target.closest("[data-k]"); if (b) { GL.Audio.play("click"); tell(b.dataset.k); } }; draw();
  };
  St.keep = (t, x) => { if (!say) return 0; if (t > St.asked || Math.abs(x - say.q.x()) > 230 || ui.talking) { St.shut(); return 0; } return 1; }; St.who = () => (say ? say.q : null);

  /* ======== which tune ======== the place asks, and what is happening there may know better */
  St.tune = (w, o = {}) => {
    const S = WY.S, r = S && S.road, lost = S && S.last && !S.last.win && S.turn - S.last.t < 1 && S.last.kind !== "hunt"; let m = "vale";
    if (w === "vale") m = r.in ? { crow: "inn", quay: "inn", abbey: "nuns", harrow: "court", hall: "court" }[r.at] || "vale" : r.at === "cut" ? (r.t === 3 ? "danger" : "mourning") : r.at === "wood" ? (r.t === 3 ? "danger" : "forest") : r.at === "kings" ? "city" : r.at === "thorn" ? (r.w.thorn || r.pro ? "vale" : "mourning") : { abbey: "nuns", harrow: "court", quay: r.t === 3 ? "vale" : "city" }[r.at] || (r.t === 3 ? "forest" : "vale");
    if (w === "town") m = lost ? "mourning" : S.siege ? "council" : S.love < -45 ? "danger" : WY.Realm.lvl("market") > 1 && S.love > -10 ? "city" : "home"; if (w === "siege") m = "siege"; if (w === "court") m = "council";
    if (w === "story") { const n = o.n || {}, t = o.t || ""; m = n.dragon || n.at === "burning" ? "fight" : n.crowned ? "triumph" : n.at === "ash" || n.graves ? "mourning" : n.wedding || /\b(marry|vow|swear|oath|kneel)\b/i.test(t) && /throne|abbey|chapel|hall/.test(n.at || "") ? "oath" : /\b(poison|knife|traitor|behind you|somebody has been|not alone|do not turn round)\b/i.test(t) ? "danger" : n.at === "lair" || /\begg\b|\bhatch|under the (floor|stone)|never seen/i.test(t) ? "wonder" : /\b(died|dead|buried|grave|coffin)\b/i.test(t) ? "mourning" : /throne|r-harrow/.test(n.at || "") ? "council" : "story"; }
    GL.Audio.mood(m); return m;
  };
  /* ---- the town from the hill, and the camp ---- both draw their own people, so both only say where everybody is */
  St.over = (live, place, L, o = {}) => { const d = live.draw; let on = 0; live.draw = (c, t) => { d(c, t); if (!on) { on = 1; St.reset(t); } const V = ui.view, z = V.zm || 1, sp = ui.span() / z, mid = innerWidth < innerHeight * 0.95 ? live.cam : 640, lo = Math.max(-40, mid - sp / 2), hi = Math.min(1320, mid + sp / 2); St.tick(t, { place, L, mid: () => (lo + hi) / 2, half: () => (hi - lo) / 2, hear: 760, dim: 0.6, put: St.put, ...o, turn: (a, b) => { for (const q of [a, b]) { q.p.stop = 9; const v = Math.abs(q.p.v); q.p.v = (q === a ? b : a).x() > q.x() ? v : -v; } }, ok: () => ui.view.live === live }); St.paper(c, t, lo, hi, 0.92 / Math.sqrt(z)); }; return live; };
  const town = WY.Town.live, camp = WY.Town.siege, ears = (L, y) => L.filter((p) => p.ear).map((p) => ({ p, v: p.ear, x: () => p.x, y: () => p.y + y - 212 * p.s }));
  WY.Town.live = (...a) => { const l = town(...a); return St.over(l, "town", ears(WY.Town.folk(), 0)); }; WY.Town.siege = (o = {}) => { const l = camp(o); return o.quiet ? l : St.over(l, "siege", ears(WY.Town.folk(), 26)); };
})(globalThis.GL, globalThis.WY);
