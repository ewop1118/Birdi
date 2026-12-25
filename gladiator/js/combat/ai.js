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
    if (cls === "crupellarius") { b.aggro += 0.12; b.guard += 0.08; b.dodge -= 0.15; b.patience += 0.1; }
    if (cls === "dimachaerus") { b.aggro += 0.22; b.parry += 0.14; b.guard -= 0.12; b.dodge += 0.1; }
    if (cls) GL.Six.lean(cls, b);
    ((f && f.traits) || []).forEach((t) => { const a = GL.TRAITS[t].ai; for (const k in a) b[k] += a[k]; });
    if (s.ai) for (const k in s.ai) b[k] = (b[k] || 0) + s.ai[k];
    const lvl = f ? f.lvl + f.attr.tec * 0.12 : (s.beast ? s.beast.lvl : 5), sk = clamp(lvl / 26, 0.06, 1) ;
    b.skill = clamp(sk + (s.edge || 0), 0, 1.1);
    b.react = U.lerp(0.34, 0.13, b.skill); b.parry += b.skill * 0.3;
    const a = { p: b, base: b, order: "none", plan: "", planT: 14 + g.rnd() * 6, dealt: 0, taken: 0, study: s.knows ? 5 : 0, read: "", knows: s.knows || null, next: 0, mode: "in", resp: null, seen: 0, cd: 0.4 + g.rnd() * 0.8, chain: 0, strafe: g.rnd() < 0.5 ? 1 : -1, rage: 0, hold: 0 };
    if (f) { a.plan = pickPlan(g, f, ""); mixIn(a); }
    return a;
  };
  /* the plan, the shouted order and what has been learned about you all lean on the same numbers */
  const READ = { light: { parry: 0.22, guard: 0.1 }, heavy: { dodge: 0.32, aggro: 0.1 }, bash: { dodge: 0.3, guard: -0.2 }, guard: { trick: 0.35, aggro: 0.1 }, dodge: { trick: 0.2, patience: 0.15 } };
  function mixIn(a) { const p = (a.p = { ...a.base }), k = 0.35 + p.skill * 0.65; [[a.plan && GL.PLANS[a.plan].d, k], [AI.ORDERS[a.order], 1], [a.read && READ[a.read], 0.4 + p.skill * 0.7]].forEach(([d, m]) => { if (d) for (const q in d) p[q] += d[q] * m; }); }
  function pickPlan(g, f, not) { const l = Object.entries(GL.PLANS).filter(([k, P]) => k !== not && P.w !== 0).map(([k, P]) => [k, 0.25 + (P.for.includes(f.cls) ? 1.3 : 0) + (f.traits || []).filter((t) => P.tr.includes(t)).length * 1.2]); let r = g.rnd() * l.reduce((n, x) => n + x[1], 0); for (const [k, w] of l) if ((r -= w) <= 0) return k; return l[0][0]; }
  AI.plan = (g, c, k) => { const a = c.ai; a.plan = k || pickPlan(g, c.src, a.plan); a.planT = 13 + g.rnd() * 8; a.dealt = c.stats.dealt; a.taken = c.stats.taken; mixIn(a); g.ev.push({ n: "plan", c, k: a.plan }); };
  /* watch the enemy: once one habit dominates, start answering it; when it is gone, think again */
  function study(g, c, t, dt) {
    const a = c.ai; a.planT -= dt; if (a.planT <= 0 && a.plan !== "last" && a.order === "none") { const lost = c.stats.taken - a.taken, won = c.stats.dealt - a.dealt; if (lost > won * 1.15 + 4) AI.plan(g, c); else { a.planT = 9; a.dealt = c.stats.dealt; a.taken = c.stats.taken; } }
    a.study += dt * (0.25 + a.base.skill * 1.1); if (a.study < 6) return; a.study = 4.6;
    let sum = 0, k = "", m = 0; for (const q in t.hab) { const v = t.hab[q] + (a.knows ? (a.knows[q] || 0) * 0.35 : 0); sum += v; if (v > m) { m = v; k = q; } } if (sum < 4) return; const s = m / sum;
    if (s > 0.46 && k !== a.read && READ[k]) { a.read = k; mixIn(a); g.ev.push({ n: "read", c, k, t }); } else if (a.read && (t.hab[a.read] || 0) / sum < 0.3) { a.read = ""; mixIn(a); g.ev.push({ n: "unread", c }); }
  }
  AI.order = (c, o) => { c.ai.order = o; mixIn(c.ai); };

  AI.think = (g, c, dt) => {
    const a = c.ai, p = a.p, t = c.tgt, w = { mx: 0, mz: 0 };
    if (!t) return w;
    if (c.beast) return beast(g, c, dt, w);
    const rnd = g.rnd, dx = t.x - c.x, ad = Math.abs(dx), dz = t.z - c.z, dir = Math.sign(dx) || 1, S = c.st;
    study(g, c, t, dt); a.cd -= dt; a.next -= dt; a.rage = Math.max(0, a.rage - dt); a.hold = Math.max(0, a.hold - dt);
    /* the clever ones use the weather: the sun behind them, the wind behind them, or the mist */
    const sky = !g.cond ? 0 : g.cond === "sun" ? (t.face === g.sun ? 0.2 : -0.12) : g.cond === "wind" && g.gust ? (g.gust === dir ? 0.28 : -0.2) : g.cond === "cold" && g.t < 16 ? -0.12 : 0, aggro = clamp(p.aggro + (a.rage > 0 ? 0.5 : 0) + sky * p.skill, 0.05, 1.2);

    /* somebody who is only being quarrelsome: they walk up, they swing one at a time, and they leave room to learn. 1 stands about, 2 swings now and then, 3 mostly covers up */
    if (a.tame) {
      const far = S.reach + (a.tame === 2 ? 0 : 26); if (ad > far + 14) w.mx = dir * 0.8; else if (ad < far - 26) w.mx = -dir * 0.6; if (Math.abs(dz) > 12) w.mz = Math.sign(dz) * 0.6; if (a.tame === 3 && ad < 130) w.block = 1;
      if (a.tame === 4) { /* runs in, swings once, walks off again */ if (a.off > 0) { a.off -= dt; w.block = 0; w.mx = ad < 330 ? -dir : 0; if (ad > 320) a.off = Math.min(a.off, 0.5); } else { w.mx = dir; if (ad < S.reach + 8 && c.state === "idle") { a.off = 2.6; w.press = "light"; } } return w; }
      a.tm = (a.tm ?? 1.2) - dt; if (a.tame === 2 && c.state === "idle" && a.tm <= 0 && ad < S.reach + 14 && Math.abs(dz) < 24) { a.tm = 1.5 + rnd() * 0.9; w.press = rnd() < 0.3 ? "heavy" : "light"; } return w;
    }
    /* 1. Notice incoming blows and answer after a human-like delay */
    for (const o of g.list) {
      if (o.team === c.team || o.state !== "attack" || !o.mv) continue;
      const key = o.uid + ":" + o.mvId, near = Math.abs(o.x - c.x) < (o.mv.rcAbs || o.st.reach * (o.mv.rc || 1)) + 40 + (o.mv.l || 0) * 0.6 && Math.abs(o.z - c.z) < 46;
      if (key === a.seen || !near || (c.x - o.x) * o.face < -10) continue;
      if (o.mv.k === "net" ? o.t < o.mv.w * 0.5 : false) continue;
      a.seen = key;
      const fly = GL.Six.FLY[o.mv.k], land = o.mv.w - o.t + (fly ? Math.abs(o.x - c.x) / fly : 0), r = rnd(), can = S.net || c.st.twin ? 0.6 : 1;
      const delay = a.p.react * (0.75 + rnd() * 0.6);
      if (c.state === "attack" && c.t < c.mv.w) break;
      if (o.mv.k === "yank" || o.mv.k === "call") { a.resp = null; break; } if (o.mv.k === "feat") { a.resp = null; break; } if (o.mv.k === "net" || o.mv.k === "noose" || o.mv.k === "haul") { a.resp = r < 0.25 + p.skill * 0.5 ? { at: Math.max(delay + 0.05, land - 0.14), d: "dodge", side: 1 } : null; break; }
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
    /* a rider, an archer and somebody with a rope have other things to think about */ if (GL.Feats.think(g, c, dt, w, a, p, t)) return w; if (GL.Six.think(g, c, dt, w, a, p, t)) return w;

    /* 2. Read the situation */
    const ranged = S.pole, reach = S.reach * GL.CLASSES[S.cls].range, open = (t.state === "stagger" && t.dur - t.t > 0.2) || t.state === "netted" || t.state === "taunt" || c.rip > 0;
    const lowSt = c.stam < S.maxSt * (0.2 + p.patience * 0.18), inR = ad < reach + 8 && Math.abs(dz) < 26;
    if (lowSt && a.mode !== "rest" && !open) { a.mode = "rest"; a.restTo = c.capSt * (0.62 + p.patience * 0.2); }
    if (a.mode === "rest" && (c.stam > a.restTo || open)) a.mode = "in";

    /* a heavy blow half raised is also a question: does the enemy flinch? */
    if (c.state === "attack" && c.mv && c.mv.hv && a.feint) { if (c.t > c.mv.w * 0.55) { a.feint = 0; w.cancel = 1; a.cd = 0; a.chain = 1; } return w; } a.feint = 0;
    if (t.state === "floor") { const d = reach + 46; w.mx = ad < d - 10 ? -dir : 0; if (c.state === "idle" && t.t < 0.25 && ad > 60 && rnd() < dt * (1 + p.show * 5)) { w.press = "taunt"; w.mx = 0; } return w; }

    /* what they are famous for: not at once, and more often once the bout has turned against them */
    if (c.sig && c.sigCd <= 0 && c.state === "idle" && ad < reach + c.sig.rg && Math.abs(dz) < 28 && c.stam > 26 && t.state !== "netted" && rnd() < dt * (c.hp < S.maxHp * 0.5 ? 2.6 : 1.1)) { w.block = 0; a.hold = 0; w.press = "sig"; return w; }

    /* 3. Strike */
    if (c.state === "idle" || (c.state === "attack" && c.comboT > 0)) {
      if (open && ad < reach + 26 && Math.abs(dz) < 30) {
        w.block = 0; a.hold = 0; if (c.combo >= 2 && c.comboT > 0 && c.stam > 30 && rnd() < 0.35 + p.skill * 0.4) { w.press = "heavy"; return w; }
        if (c.furor >= S.spCost && rnd() < 0.5) w.press = "special";
        else w.press = (t.state === "netted" || (t.dur || 0) - t.t > 0.5) && c.stam > 26 && c.state === "idle" ? "heavy" : "light";
        return w;
      }
      if (S.net && c.netCd <= 0 && c.stam > 24 && ad > 70 && ad < 260 && Math.abs(dz) < 40 && t.state !== "dodge" && rnd() < (0.5 + p.trick) * dt * 2.2) { w.press = "bash"; a.cd = 0.1; return w; }
      const chained = c.state === "attack";
      /* out of a dodge, into a recovery, or across open ground */
      if (!chained && inR && c.stam > 16 && ((c.slipT > 0 && rnd() < dt * (ranged ? 2 : 6 + p.skill * 14)) || (t.state === "attack" && t.mv && t.t > t.mv.w + t.mv.a && rnd() < dt * p.skill * 12) || (a.read === "dodge" && t.slipT > 0 && rnd() < dt * p.skill * 14))) { w.block = 0; a.hold = 0; w.press = "light"; a.chain = ranged ? 0 : 1; return w; }
      if (!chained && a.mode !== "rest" && a.cd <= 0 && !S.net && ad > reach + 26 && ad < reach + 140 && Math.abs(dz) < 24 && c.stam > 40 && rnd() < dt * (a.plan === "rush" || a.plan === "skirmish" || a.plan === "last" ? 1.5 : S.block > 0.7 ? 1 : 0.3) * (g.cond === "mist" ? 1.5 : 1) * (0.4 + aggro)) { w.press = "dash"; a.chain = 1; a.cd = 0.9 + p.patience; return w; }
      if (!chained && S.tech.sand && c.sandCd <= 0 && ad < 160 && c.stam > 20 && rnd() < dt * p.trick * 0.5) { w.press = "taunt"; return w; }
      if (inR && a.mode !== "rest" && (a.cd <= 0 || chained) && a.hold <= 0) {
        if (chained && c.combo >= 2 && c.comboT > 0 && c.stam > 32 && rnd() < dt * (2 + p.skill * 7)) { w.press = "heavy"; return w; }
        if (chained && (a.chain <= 0 || c.stam < 14)) return w;
        w.block = 0;
        if (!chained) {
          a.chain = Math.floor(rnd() * (1.2 + aggro * 2.6)); a.cd = 0.35 + (1 - aggro) * 0.8 + p.patience * rnd() * 1.1;
          if (c.furor >= S.spCost && rnd() < 0.2 + p.trick * 0.4) { w.press = "special"; return w; }
          if (t.guard && t.guardT > 0.3 && !S.net && (!S.noose || c.rope) && ad < 80 && rnd() < (a.plan === "bully" || a.read === "guard" ? 0.3 : 0) + 0.3 + p.trick * 0.5 + p.skill * 0.25) { w.press = "bash"; a.cd = 0.05; return w; }
          if (rnd() < 0.14 + aggro * 0.14 - (t.state === "idle" ? 0.05 : 0) && c.stam > 34) { w.press = "heavy"; a.feint = rnd() < (p.trick - 0.2) * (0.3 + p.skill) * (t.ctrl === "human" ? 1 : 0.4) ? 1 : 0; return w; }
        } else a.chain--;
        w.press = "light";
        return w;
      }
      if (c.furor >= S.spCost && ad < reach + 110 && ad > reach && ["secutor", "murmillo", "thraex", "eques", "scissor"].includes(S.cls) && rnd() < dt * (0.6 + p.trick)) { w.press = "special"; return w; }
      if (ad > 210 && rnd() < p.show * dt * 0.8 && t.state !== "attack") { w.press = "taunt"; return w; }
    }

    /* 4. Feet */
    if (a.next <= 0) { a.next = 0.4 + rnd() * 0.7; if (rnd() < 0.4) a.strafe *= -1; const y = c.way.burst; a.lean = rnd() < aggro - y * 0.3 ? 1 : rnd() < 0.5 - y * 0.3 ? 0 : -1; if (S.cls === "secutor" || S.cls === "provocator") a.lean = 1; }
    let ideal = a.mode === "rest" ? reach + 95 : a.cd > 0.35 && a.lean <= 0 ? reach + 44 : reach - 10;
    if (a.plan === "skirmish" && !ranged && a.mode !== "rest" && a.cd > 0.25) ideal = reach + 62; if (a.plan === "counter" && a.mode !== "rest" && a.cd > 0.1) ideal = reach + 24;
    if (ranged && a.mode !== "rest") ideal = a.cd > 0.2 ? reach + 14 : reach - 6;
    /* every school waits in its own way: some lean on you, some hang just out of reach and circle */
    if (a.mode !== "rest" && a.cd > 0.18) ideal += c.way.gap;
    const diff = ad - ideal;
    if (diff > 8) w.mx = dir; else if (diff < -14) w.mx = -dir * (ranged || a.mode === "rest" ? 1 : 0.7);
    if (Math.abs(dz) > 12 && (ad < 220 || a.mode !== "rest")) w.mz = Math.sign(dz) * Math.min(1, Math.abs(dz) / 30);
    else if (S.cls === "thraex" && a.mode !== "rest" && a.cd < 0.4 && Math.abs(dz) < 18 && ad < reach + 40) w.mz = a.strafe;
    else if (a.mode === "rest" || a.cd > 0.3) w.mz = a.strafe * (0.3 + c.way.circ * 0.7); if ((c.z < 24 && a.strafe < 0) || (c.z > g.D - 24 && a.strafe > 0)) a.strafe *= -1;
    if (a.mode === "rest") {
      if (S.block > 0.5 && ad < t.st.reach + 40) w.block = 1;
      if ((c.x < 110 && dir > 0) || (c.x > g.W - 110 && dir < 0)) { w.mx = 0; w.mz = c.z > g.D / 2 ? -1 : 1; if (ad < 90 && c.stam > 26 && rnd() < dt * 2) { w.press = "dodge"; w.mx = dir; } }
    }
    /* the edge of the bridge */
    if (g.ring) { const l = c.x - g.ring[0], h = g.ring[1] - c.x, near = Math.min(l, h), out = l < h ? -1 : 1; if (near < 70 && w.mx * out > 0) { w.mx = 0; w.mz = a.strafe; } if (near < 55 && dir === -out && ad < 110 && c.stam > 24 && c.state === "idle" && rnd() < dt * (0.6 + p.skill * 2)) { w.press = "dodge"; w.mx = -out; w.mz = 0.4 * a.strafe; w.block = 0; } if (h + l > 0 && Math.min(t.x - g.ring[0], g.ring[1] - t.x) < 70 && ad < 78 && !S.net && a.cd <= 0.2 && rnd() < dt * (0.5 + p.skill * 1.3)) { w.press = "bash"; w.block = 0; } }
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
