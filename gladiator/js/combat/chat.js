/* Gladiator · combat/chat.js: what is said during a fight. One line at a time, never over a blow that you have to see, and the crowd
   only when nothing is happening. Also the painted cloths on the arena wall. Looks only: it changes nothing in the fight. */
(function (GL) {
  "use strict";
  const C = (GL.Chat = {}), H = GL.Heart, R = Math.random, clamp = GL.U.clamp, pick = (l) => l[Math.floor(R() * l.length)];
  let say = [], next = 0, calm = 0, low = new Set(), cloths = [], stands = 0, me = null, used = [];
  const ok = (x) => !x.if || x.if(GL.G);
  /* style: which arena; crowd: is anybody there to shout */
  C.reset = (human, crowd) => {
    say = []; next = 6; calm = 0; low = new Set(); me = human; stands = crowd ? 1 : 0; cloths = []; used = []; if (!stands || !GL.G) return;
    const own = GL.BANNERS.filter((b) => b.if && ok(b)), any = GL.BANNERS.filter((b) => !b.if), take = (l) => l.splice(Math.floor(R() * l.length), 1)[0], L = [own.length ? take(own) : take(any), take(any), own.length ? take(own) : take(any)], /* between the things that stand along the wall */ X = [-452 + R() * 16, -20 + R() * 40, 436 + R() * 16];
    L.forEach((b, i) => { if (b) cloths.push({ t: H.fill(b.t), x: X[i], col: [["#e9dcb8", "#8a2114"], ["#7b2a22", "#f0dfb4"], ["#d8c79a", "#24425a"]][(i + Math.floor(R() * 3)) % 3], r: (R() - 0.5) * 0.05 }); });
  };
  const voice = (f) => f && !f.beast && f.src && f.src.traits && GL.VOICE[f.src.traits[0]];
  const put = (o, T) => { say = say.filter((q) => q.who !== o.who && (!o.crowd || !q.crowd || q.who !== "crowd")); say.push({ t0: T, life: 1.35 + o.t.length * 0.036, ...o }); };
  /* after a good blow, and when it is nearly over. You never speak for yourself: you are busy */
  C.event = (e, T) => {
    calm = T; if (e.n !== "hit") return; const a = e.a, d = e.d || e.c; if (d && d !== me && !low.has(d.uid) && d.hp > 0 && d.hp / d.st.maxHp < 0.28) { low.add(d.uid); const v = voice(d); if (v && R() < 0.85) { put({ who: d, t: v.low }, T + 0.25); next = T + 4; return; } }
    if (a && a !== me && T > next && (e.crit || e.heavy || R() < 0.22)) { const v = voice(a); if (v) { put({ who: a, t: v.hit }, T + 0.12); next = T + 11 + R() * 7; } }
  };
  C.tick = (T, over) => { if (over) { say = say.filter((q) => q.who !== "crowd" && T < q.t0 + q.life); return; } if (stands && T > next && T - calm > 1.5 && T > 3) { const l = GL.HECKLE.filter((x) => ok(x) && !used.includes(x.t)); if (l.length) { const w = R() < 0.55 ? l.filter((x) => x.if) : [], x = pick(w.length ? w : l); used.push(x.t); put({ who: "crowd", crowd: 1, t: H.fill(x.t), dx: (R() < 0.5 ? -1 : 1) * (0.24 + R() * 0.4), dy: R() * 34 }, T); if (GL.Audio.stands.one) GL.Audio.play(R() < 0.3 ? "laugh" : ""); } next = T + 9 + R() * 8; } say = say.filter((q) => T < q.t0 + q.life); };
  /* somebody up there always has something to say about it */
  C.gore = (how, T) => { if (!stands) return; const l = GL.GORE[how].concat(GL.GORE.any), n = R() < 0.6 ? 2 : 1; for (let i = 0; i < n; i++) put({ who: "crowd" + i, crowd: 1, t: l.splice(Math.floor(R() * l.length), 1)[0], dx: (i ? 1 : -1) * (0.3 + R() * 0.3), dy: i * 40 + R() * 14 }, T + i * 0.9); };
  /* cloths move with the wall. The origin is the middle of the picture */
  C.cloths = (c, px, hw, T) => { cloths.forEach((b, i) => { const x = b.x - px * 0.86; if (Math.abs(x) > hw + 160) return; c.save(); c.font = "800 17px Cinzel,serif"; const w = Math.min(i === 1 ? 236 : 182, c.measureText(b.t).width + 26), h = 32; c.translate(x, 398); c.rotate(b.r); c.fillStyle = "rgba(20,8,2,.3)"; c.fillRect(-w / 2 + 3, 5, w, h); c.fillStyle = b.col[0]; c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); for (let k = 0; k <= 8; k++) c.lineTo(w / 2 - (w * k) / 8, h + Math.sin(T * 2.1 + k * 1.1 + i) * 2.6); c.closePath(); c.fill(); c.strokeStyle = "rgba(40,16,6,.55)"; c.lineWidth = 1; c.stroke(); c.fillStyle = "#4a2c16"; [-w / 2 + 3, w / 2 - 5].forEach((q) => c.fillRect(q, -4, 3, 8)); c.fillStyle = b.col[1]; c.textAlign = "center"; c.fillText(b.t, 0, 22, w - 16); c.restore(); }); };
  /* bubbles, drawn in the world so that they stay with whoever speaks. o: {wx, gy, gs, at, x0, x1, top} */
  C.draw = (c, o, T) => {
    say.forEach((q) => { const t = T - q.t0; if (t < 0) return; const f = q.who, cr = q.crowd, k = o.k, fs = (cr ? 15.5 : 17) * k; c.save(); c.font = (cr ? "italic 600 " : "600 ") + fs + "px Alegreya,Georgia,serif"; const words = q.t.split(" "), max = 230 * k, L = [""]; words.forEach((w) => { const n = L[L.length - 1] ? L[L.length - 1] + " " + w : w; if (c.measureText(n).width > max) L.push(w); else L[L.length - 1] = n; }); const w = Math.max(...L.map((l) => c.measureText(l).width)) + 24 * k, lh = fs * 1.2, h = L.length * lh + 13 * k;
      let x = cr ? (o.x0 + o.x1) / 2 + (o.tall ? Math.abs(q.dx) : q.dx) * (o.x1 - o.x0) * 0.5 : o.wx(o.at(f), f.z) - f.face * 26, y = cr ? 352 - q.dy : o.gy(f.z) - 205 * o.gs(f.z); const px = x; x = clamp(x, o.x0 + w / 2 + 6, Math.max(o.x0 + w / 2 + 6, o.x1 - w / 2 - 6)); /* a tall screen has cards above the fighters and empty sand below them */ const low = !cr && o.tall; y = low ? o.gy(f.z) + 26 + h : Math.max(y, o.top + h + 6); const a = Math.min(1, t * 8, (q.life - t) * 4); c.globalAlpha = clamp(a, 0, 1) * (cr ? 0.9 : 1); c.translate(x, y); const z = 0.9 + 0.1 * Math.min(1, t * 9); c.scale(z, z);
      c.fillStyle = cr ? "rgba(34,16,8,.8)" : "#f7ecd0"; c.strokeStyle = cr ? "rgba(240,215,160,.5)" : "rgba(60,30,12,.65)"; c.lineWidth = 1.3; const r = 9 * k, tx = clamp(px - x, -w / 2 + 16, w / 2 - 16); c.beginPath(); c.moveTo(-w / 2 + r, -h); if (low) { c.lineTo(tx - 8, -h); c.lineTo(tx + f.face * 6, -h - 13); c.lineTo(tx + 8, -h); } c.arcTo(w / 2, -h, w / 2, 0, r); c.arcTo(w / 2, 0, -w / 2, 0, r); if (cr) { c.lineTo(tx + 6, 0); c.lineTo(tx, 7); c.lineTo(tx - 6, 0); } else if (!low) { c.lineTo(tx + 9, 0); c.lineTo(tx + f.face * 8, 13); c.lineTo(tx - 7, 0); } c.arcTo(-w / 2, 0, -w / 2, -h, r); c.arcTo(-w / 2, -h, w / 2, -h, r); c.closePath(); c.fill(); c.stroke(); c.fillStyle = cr ? "#f3e2b8" : "#2a1608"; c.textAlign = "center"; c.textBaseline = "alphabetic"; L.forEach((l, i) => c.fillText(l, 0, -h + 5 * k + (i + 0.86) * lh)); c.restore(); });
  };
  C.dbg = () => ({ say, cloths });
})(globalThis.GL);
