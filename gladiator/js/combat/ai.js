/* Gladiator · combat/ai.js: how an opponent thinks. Personality shifts the numbers, level sharpens the reactions. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp;
  const AI = (GL.AI = {});
  /* orders an owner can shout from the box */
  AI.ORDERS = { none: {}, press: { aggro: 0.35, patience: -0.3, guard: -0.15 }, wait: { aggro: -0.3, patience: 0.35, guard: 0.25, parry: 0.08 }, show: { show: 0.7, aggro: 0.1 }, tire: { aggro: -0.45, patience: 0.5, dodge: 0.25, guard: 0.1 } };
  AI.make = (s, g) => {
    const f = s.f, b = { aggro: 0.5, guard: 0.45, dodge: 0.2, parry: 0.1, patience: 0.45, show: 0.12, trick: 0.25 };
    const cls = f && f.cls;
    if (cls === "murmillo") { b.guard += 0.2; b.aggro -= 0.05; }
    if (cls === "thraex") { b.dodge += 0.12; b.parry += 0.06; }
    if (cls === "retiarius") { b.dodge += 0.25; b.guard -= 0.25; b.patience += 0.1; }
    if (cls === "secutor") { b.aggro += 0.2; b.patience -= 0.12; }
    if (cls === "hoplomachus") { b.guard += 0.1; b.patience += 0.12; }
    if (cls === "dimachaerus") { b.aggro += 0.22; b.parry += 0.14; b.guard -= 0.12; b.dodge += 0.1; }
    ((f && f.traits) || []).forEach((t) => { const a = GL.TRAITS[t].ai; for (const k in a) b[k] += a[k]; });
    if (s.ai) for (const k in s.ai) b[k] = (b[k] || 0) + s.ai[k];
    const lvl = f ? f.lvl + f.attr.tec * 0.12 : (s.beast ? s.beast.lvl : 5), sk = clamp(lvl / 26, 0.06, 1) ;
    b.skill = clamp(sk + (s.edge || 0), 0, 1.1);
    b.react = U.lerp(0.34, 0.13, b.skill); b.parry += b.skill * 0.3;
    return { p: b, base: b, order: "none", next: 0, mode: "in", resp: null, seen: 0, cd: 0.4 + g.rnd() * 0.8, chain: 0, strafe: g.rnd() < 0.5 ? 1 : -1, rage: 0, hold: 0 };
  };
  AI.order = (c, o) => { const d = AI.ORDERS[o], p = { ...c.ai.base }; for (const k in d) p[k] += d[k]; c.ai.p = p; c.ai.order = o; };

  AI.think = (g, c, dt) => {
    const a = c.ai, p = a.p, t = c.tgt, w = { mx: 0, mz: 0 };
    if (!t) return w;
    if (c.beast) return beast(g, c, dt, w);
    const rnd = g.rnd, dx = t.x - c.x, ad = Math.abs(dx), dz = t.z - c.z, dir = Math.sign(dx) || 1, S = c.st;
    a.cd -= dt; a.next -= dt; a.rage = Math.max(0, a.rage - dt); a.hold = Math.max(0, a.hold - dt);
    const aggro = clamp(p.aggro + (a.rage > 0 ? 0.5 : 0), 0.05, 1.2);

    /* 1. Notice incoming blows and answer after a human-like delay */
    for (const o of g.list) {
      if (o.team === c.team || o.state !== "attack" || !o.mv) continue;
      const key = o.uid + ":" + o.mvId, near = Math.abs(o.x - c.x) < (o.mv.rcAbs || o.st.reach * (o.mv.rc || 1)) + 40 + (o.mv.l || 0) * 0.6 && Math.abs(o.z - c.z) < 46;
      if (key === a.seen || !near || (c.x - o.x) * o.face < -10) continue;
      if (o.mv.k === "net" ? o.t < o.mv.w * 0.5 : false) continue;
      a.seen = key;
      const land = o.mv.w - o.t, r = rnd(), can = S.net || c.st.twin ? 0.6 : 1;
      const delay = a.p.react * (0.75 + rnd() * 0.6);
      if (c.state === "attack" && c.t < c.mv.w) break;
      if (o.mv.k === "net") { a.resp = r < 0.25 + p.skill * 0.5 ? { at: delay + 0.05, d: "dodge", side: 1 } : null; break; }
      if (land > delay && r < p.parry * can + (o.mv.hv ? 0.08 : 0)) a.resp = { at: Math.max(delay, land - 0.06 - rnd() * 0.05), d: "block", hold: 0.28 };
      else if (o.mv.k === "bash" || o.sp ? r < 0.3 + p.dodge + p.skill * 0.3 : r < p.parry + p.dodge * (o.mv.hv ? 1.6 : 1)) a.resp = { at: Math.min(delay, Math.max(0.02, land - 0.1)), d: "dodge", side: rnd() < 0.5 };
      else if (r < p.parry + p.dodge + p.guard + p.skill * 0.18 && S.block > 0.35) a.resp = { at: delay * 0.7, d: "block", hold: 0.45 + p.patience * 0.4 };
      else a.resp = null;
      break;
    }
    if (a.resp) {
      a.resp.at -= dt;
      if (a.resp.at <= 0) {
        if (a.resp.d === "dodge") { w.press = "dodge"; w.mx = a.resp.side && rnd() < 0.5 ? 0 : -dir; w.mz = a.resp.side ? (c.z > g.D / 2 ? -1 : 1) : 0; a.resp = null; a.cd = Math.min(a.cd, 0.15); return w; }
        a.hold = a.resp.hold; a.resp = null;
      }
    }
    if (a.hold > 0) w.block = 1;

    /* 2. Read the situation */
    const ranged = S.mv === "pole", reach = S.reach * GL.CLASSES[S.cls].range, open = (t.state === "stagger" && t.dur - t.t > 0.2) || t.state === "netted" || t.state === "taunt" || c.rip > 0;
    const lowSt = c.stam < S.maxSt * (0.2 + p.patience * 0.18), inR = ad < reach + 8 && Math.abs(dz) < 26;
    if (lowSt && a.mode !== "rest" && !open) { a.mode = "rest"; a.restTo = c.capSt * (0.62 + p.patience * 0.2); }
    if (a.mode === "rest" && (c.stam > a.restTo || open)) a.mode = "in";

    /* 3. Strike */
    if (c.state === "idle" || (c.state === "attack" && c.comboT > 0)) {
      if (open && ad < reach + 26 && Math.abs(dz) < 30) {
        w.block = 0; a.hold = 0;
        if (c.furor >= S.spCost && rnd() < 0.5) w.press = "special";
        else w.press = (t.state === "netted" || (t.dur || 0) - t.t > 0.5) && c.stam > 26 && c.state === "idle" ? "heavy" : "light";
        return w;
      }
      if (S.net && c.netCd <= 0 && c.stam > 24 && ad > 70 && ad < 260 && Math.abs(dz) < 40 && t.state !== "dodge" && rnd() < (0.5 + p.trick) * dt * 2.2) { w.press = "bash"; a.cd = 0.1; return w; }
      const chained = c.state === "attack";
      if (inR && a.mode !== "rest" && (a.cd <= 0 || chained) && a.hold <= 0) {
        if (chained && (a.chain <= 0 || c.stam < 14)) return w;
        w.block = 0;
        if (!chained) {
          a.chain = Math.floor(rnd() * (1.2 + aggro * 2.6)); a.cd = 0.35 + (1 - aggro) * 0.8 + p.patience * rnd() * 1.1;
          if (c.furor >= S.spCost && rnd() < 0.2 + p.trick * 0.4) { w.press = "special"; return w; }
          if (t.guard && t.guardT > 0.3 && !S.net && ad < 80 && rnd() < 0.3 + p.trick * 0.5 + p.skill * 0.25) { w.press = "bash"; a.cd = 0.05; return w; }
          if (rnd() < 0.14 + aggro * 0.14 - (t.state === "idle" ? 0.05 : 0) && c.stam > 34) { w.press = "heavy"; return w; }
        } else a.chain--;
        w.press = "light";
        return w;
      }
      if (c.furor >= S.spCost && ad < reach + 110 && ad > reach && ["secutor", "murmillo", "thraex"].includes(S.cls) && rnd() < dt * (0.6 + p.trick)) { w.press = "special"; return w; }
      if (ad > 210 && rnd() < p.show * dt * 0.8 && t.state !== "attack") { w.press = "taunt"; return w; }
    }

    /* 4. Feet */
    if (a.next <= 0) { a.next = 0.4 + rnd() * 0.7; if (rnd() < 0.4) a.strafe *= -1; a.lean = rnd() < aggro ? 1 : rnd() < 0.5 ? 0 : -1; }
    let ideal = a.mode === "rest" ? reach + 95 : a.cd > 0.35 && a.lean <= 0 ? reach + 44 : reach - 10;
    if (ranged && a.mode !== "rest") ideal = a.cd > 0.2 ? reach + 14 : reach - 6;
    const diff = ad - ideal;
    if (diff > 8) w.mx = dir; else if (diff < -14) w.mx = -dir * (ranged || a.mode === "rest" ? 1 : 0.7);
    if (Math.abs(dz) > 12 && (ad < 220 || a.mode !== "rest")) w.mz = Math.sign(dz) * Math.min(1, Math.abs(dz) / 30);
    else if (a.mode === "rest" || a.cd > 0.3) w.mz = a.strafe * 0.45;
    if (a.mode === "rest") {
      if (S.block > 0.5 && ad < t.st.reach + 40) w.block = 1;
      if ((c.x < 110 && dir > 0) || (c.x > g.W - 110 && dir < 0)) { w.mx = 0; w.mz = c.z > g.D / 2 ? -1 : 1; if (ad < 90 && c.stam > 26 && rnd() < dt * 2) { w.press = "dodge"; w.mx = dir; } }
    }
    /* walk up behind the shield */
    if (S.block > 0.6 && diff > 0 && ad < t.st.reach + 50 && a.cd > 0.2 && rnd() < p.guard) w.block = 1;
    return w;
  };

  function beast(g, c, dt, w) {
    const a = c.ai, t = c.tgt, dx = t.x - c.x, ad = Math.abs(dx), dz = t.z - c.z, dir = Math.sign(dx) || 1, r = g.rnd;
    a.cd -= dt; a.next -= dt;
    if (a.next <= 0) { a.next = 0.8 + r() * 1.2; a.mode = r() < 0.55 ? "in" : "circle"; a.strafe = r() < 0.5 ? 1 : -1; }
    if (a.cd <= 0 && Math.abs(dz) < 30) {
      if (ad < c.st.reach) { w.press = "light"; a.cd = 0.7 + r() * 0.9; return w; }
      if (ad > 130 && ad < 270 && c.beast !== "bear" && r() < dt * 3) { w.press = "heavy"; a.cd = 1.4 + r(); return w; }
    }
    if (a.mode === "circle" && ad < 260) { w.mx = ad < 170 ? -dir * 0.6 : 0; w.mz = a.strafe; if (c.z < 25) a.strafe = 1; if (c.z > g.D - 25) a.strafe = -1; } else { w.mx = ad > c.st.reach - 14 ? dir : 0; w.mz = Math.abs(dz) > 10 ? Math.sign(dz) : 0; }
    return w;
  }
})(globalThis.GL);
