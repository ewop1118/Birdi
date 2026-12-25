/* Gladiator · render/mien.js: what goes on behind a face, and how it shows. Every fighter has a mood that is moved by what really happens to them:
   blows, breath, luck, and who they are. The mood moves brows, lids, eyes, mouth and jaw one by one, and where a helmet hides all of that, it moves the
   head, the shoulders and the lungs instead. figure.js paints the result, feel.js holds the named expressions the rest of the game uses. */
(function (GL) {
  "use strict";
  const U = GL.U, clamp = U.clamp, S = Math.sin, M = (GL.Mien = {});
  /* the features. i, o: inner and outer end of the brow, down is positive. e: how open the eye is. gx, gy: where it looks. m: corners of the mouth, up is positive.
     w: one corner only, a smirk. j: jaw. t: teeth. c: the cheek pushed up under the eye */
  const Q = ["i", "o", "e", "gx", "gy", "m", "w", "j", "t", "c"], REST = { i: 0, o: 0, e: 1, gx: 0, gy: 0, m: 0, w: 0, j: 0, t: 0, c: 0 };
  const K = {
    focus: { i: 2.4, o: -1, e: 0.86, gx: 0.3, m: -0.8 }, anger: { i: 6.4, o: -3.2, e: 0.74, gx: 0.35, m: -4, c: 0.4 }, fear: { i: -5, o: 1.6, e: 1.24, m: -2.6, j: 1.4 }, tired: { i: -1.4, o: 3, e: 0.5, gy: 0.35, m: -2, j: 4 }, pride: { i: -1, o: -3.6, e: 0.76, gx: 0.2, m: 2.4, w: 1 },
    pain: { i: 5.4, o: 2.6, e: 0.18, m: -3.6, j: 4.6, t: 1, c: 1 }, shock: { i: -5.6, o: -4.6, e: 1.4, m: -1, j: 7 }, daze: { i: -3.6, o: 3, e: 0.46, gy: -0.2, m: -1, j: 3.4 }, strain: { i: 6, o: -2, e: 0.66, gx: 0.4, m: -3, j: 6, t: 1, c: 0.6 }, brace: { i: 5, o: 1, e: 0.56, gx: 0.3, m: -3, c: 0.8 }, joy: { i: -2, o: -1, e: 0.6, m: 6, j: 6, t: 1, c: 1 }, grief: { i: -6, o: 4, e: 0.6, gy: 0.5, m: -5 },
  };
  M.K = K;
  /* the 24 temperaments, as five leanings. fire: how fast anger comes. nerve: how easily they are frightened. calm: how little of it they let out. pride: what winning and losing do to them. fun: how much they enjoy it */
  const T = (fire, nerve, calm, pride, fun) => ({ fire, nerve, calm, pride, fun });
  M.WHO = {
    proud: T(0.3, -0.2, 0.1, 0.9, 0.1), loyal: T(0, 0, 0.2, 0, 0), hothead: T(1, -0.2, -0.5, 0.2, 0), stoic: T(-0.4, -0.5, 0.9, 0, -0.2), showman: T(0, -0.1, -0.3, 0.7, 0.8), melancholy: T(-0.3, 0.3, 0.2, -0.5, -0.6), greedy: T(0.2, 0.1, 0, 0.2, 0.2), kind: T(-0.5, 0.2, 0.1, -0.3, 0.1),
    cunning: T(-0.2, 0, 0.5, 0.4, 0.3), devout: T(-0.2, -0.2, 0.4, 0, 0), nervous: T(-0.1, 1, -0.6, -0.4, 0), brutal: T(0.8, -0.4, 0, 0.3, 0.6), diligent: T(0, 0, 0.4, 0, 0), lazy: T(-0.4, 0, 0.3, 0.2, 0.2), stubborn: T(0.5, -0.4, 0.4, 0.2, -0.1), dreamer: T(-0.4, 0.2, 0.2, -0.1, 0.1),
    restless: T(0.6, 0.2, -0.6, 0.1, 0.2), jealous: T(0.7, 0.1, -0.1, 0.5, -0.2), patient: T(-0.5, -0.3, 0.9, 0, 0), tidy: T(0, 0.1, 0.5, 0.2, 0), ambitious: T(0.3, -0.2, 0.1, 0.8, 0), generous: T(-0.3, 0, 0.1, 0, 0.3), superstitious: T(0, 0.8, -0.2, -0.1, 0), joker: T(-0.2, 0, -0.2, 0.2, 1),
  };
  M.who = (traits) => { const o = T(0, 0, 0, 0, 0); (traits || []).forEach((t, n) => { const w = M.WHO[t]; if (w) for (const k in o) o[k] += w[k] * (n ? 0.7 : 1); }); for (const k in o) o[k] = clamp(o[k], -1, 1); return o; };
  /* a new face at the start of a bout */
  M.make = (traits, seed = 0) => ({ who: M.who(traits), v: { ...REST, ...K.focus }, a: 0, f: 0, p: 0, pain: 0, shock: 0, daze: 0, luck: 0, lost: 0, tired: 0, T: seed * 7.3, blink: 1 + (seed % 5) * 0.6, shut: 0, seed, body: { hd: 0, lean: 0, up: 0, arm: 0 } });

  /* something happened. pow 0..1 */
  M.feel = (m, what, pow = 0.5) => {
    if (!m) return; const w = m.who, out = 1 - w.calm * 0.4;
    switch (what) {
      case "hurt": /* the first blow after a good spell surprises, the fifth in a row makes people angry or afraid */
        m.lost = Math.min(5, m.lost + 0.5 + pow); m.pain = Math.max(m.pain, clamp((0.45 + pow * 0.8) * out, 0.25, 1)); if (m.lost < 1.6) m.shock = Math.max(m.shock, clamp((pow * 0.7 + w.nerve * 0.4) * out, 0, 0.9)); m.luck = Math.max(-1, m.luck - 0.1 - pow * 0.35);
        m.a = clamp(m.a + (0.05 + m.lost * 0.05) * (1 + w.fire + w.pride * 0.5) * (1 - w.nerve * 0.6), 0, 1); m.f = clamp(m.f + (0.03 + pow * 0.16) * (1 + w.nerve * 1.4), 0, 1); break;
      case "landed": m.lost = Math.max(0, m.lost - 1.2); m.luck = Math.min(1, m.luck + 0.09 + pow * 0.3); m.f *= 0.75; m.a *= 0.86; break;
      case "blocked": m.a = clamp(m.a + 0.05 * (1 + w.fire), 0, 1); m.luck -= 0.03; break;
      case "parried": m.shock = Math.max(m.shock, 0.75 * out); m.luck = Math.max(-1, m.luck - 0.22); m.a = clamp(m.a + 0.12 * (1 + w.fire), 0, 1); break;
      case "saved": m.luck = Math.min(1, m.luck + 0.16); break;
      case "stagger": m.shock = Math.max(m.shock, (0.6 + pow * 0.4) * out); break;
      case "floor": m.pain = Math.max(m.pain, 0.8); m.daze = 1; m.luck = Math.max(-1, m.luck - 0.3); break;
      case "taunted": m.a = clamp(m.a + 0.28 * (1 + w.fire), 0, 1); break;
      case "fooled": m.shock = Math.max(m.shock, 0.7); m.a = clamp(m.a + 0.12, 0, 1); break;
    }
  };
  const to = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));
  /* one step. c: {st, hp, foe (their hp), stam, guard, hit (the blow has left the hand), wind (winding up), breath, gap, shut} */
  M.tick = (m, dt, c) => {
    for (const k of ["hp", "foe", "stam"]) if (!Number.isFinite(c[k])) c[k] = 1; /* a bad number here would fold the whole body into one point */
    const w = m.who; m.T += dt; m.pain = Math.max(0, m.pain - dt * (1.9 + w.calm * 0.8)); m.shock = Math.max(0, m.shock - dt * 1.7); m.daze = c.st === "floor" ? 1 : Math.max(0, m.daze - dt * 0.8); m.a = Math.max(0, m.a - dt * (0.035 + Math.max(0, w.calm) * 0.05)); m.f = Math.max(0, m.f - dt * 0.05); m.lost = Math.max(0, m.lost - dt * 0.16); m.luck = to(m.luck, 0, 0.09, dt);
    m.tired = to(m.tired, clamp((0.52 - c.stam) / 0.44, 0, 1), c.stam < 0.3 ? 2.4 : 0.9, dt);
    const lead = c.hp - c.foe, bad = clamp(-lead * 1.2 - 0.12, 0, 1), good = clamp(lead * 1.1 - 0.06, 0, 1), edge = c.hp < 0.35 && c.foe < 0.35 ? 1 : 0;
    const W = {
      anger: clamp(m.a * (1 + w.fire * 0.5) + bad * (0.2 + w.pride * 0.35 + w.fire * 0.25) + edge * 0.2 + (w.fire > 0.6 ? 0.22 : 0) - m.tired * 0.25, 0, 1), fear: clamp(m.f * 0.9 + bad * (0.25 + w.nerve * 0.6) + (c.hp < 0.3 ? 0.25 : 0) + (w.nerve > 0.5 ? 0.24 : 0) - Math.max(0, w.calm) * 0.25 - m.a * 0.35, 0, 1),
      pride: clamp((Math.max(0, m.luck) * 0.7 + good * 0.7) * (0.75 + w.pride * 0.6 + w.fun * 0.35) - m.tired * 0.4 - m.a * 0.3, 0, 1), tired: m.tired, pain: 0, shock: 0, daze: 0, strain: 0, brace: 0, joy: 0, grief: 0,
    };
    /* what the body does right now comes on top of what the mood has been */
    if (c.guard) W.brace = 0.55; if (c.wind) W.strain = 0.3; if (c.hit) W.strain = 0.95; if (c.st === "netted") { W.fear += 0.4; W.strain = 0.5; } if (c.st === "win") { W.joy = clamp(0.55 + w.fun * 0.4 - w.calm * 0.5, 0.1, 1); W.pride = 0.8; W.anger *= 0.2; W.fear = 0; W.tired *= 0.6; } if (c.st === "down") { W.grief = clamp(0.8 - w.calm * 0.3, 0.3, 1); W.pain = 0.35; W.pride = W.joy = 0; } if (c.st === "taunt") { W.pride = 1; W.joy = 0.3 + w.fun * 0.4; } if (c.st === "dodge") W.brace = 0.5;
    W.shock = m.shock; W.pain = Math.max(W.pain, m.pain * (1 - m.shock * 0.5)); W.daze = m.daze * 0.9; const hot = Math.max(W.pain, W.shock, W.daze, W.strain), cool = 1 - hot * 0.85; W.anger *= cool; W.pride *= cool; W.fear *= cool; W.tired *= 1 - hot * 0.5; if (c.st === "dead") { for (const k in W) W[k] = 0; W.daze = 1; }
    let sum = 0; for (const k in W) sum += W[k]; const n = sum > 1 ? 1 / sum : 1, rest = Math.max(0, 1 - sum), G = {}; const br = S(c.breath || m.T * 3);
    for (const q of Q) { let v = REST[q] * (1 - (sum * n + rest)) + (K.focus[q] ?? REST[q]) * rest; for (const k in W) if (W[k]) v += (K[k][q] ?? REST[q]) * W[k] * n; G[q] = v; }
    /* calm people show less of the same thing. The breath of a tired one moves the jaw */
    const show = clamp(1 - w.calm * 0.32 + (w.nerve > 0 ? w.nerve * 0.14 : 0), 0.6, 1.15); for (const q of Q) G[q] = REST[q] + (G[q] - REST[q]) * show; G.j += m.tired * (1.6 + br * 2.2); G.j = Math.max(0, G.j);
    /* the eyes: on the other one, down at somebody lying there, all over the place after a knock on the head, and a nervous one looks for the gate */
    if (c.low) G.gy += 0.6; if (m.daze > 0.2) { G.gx = S(m.T * 5) * 0.6; G.gy = S(m.T * 3.3) * 0.4; } else if (w.nerve > 0.4 && S(m.T * 1.3 + m.seed) > 0.86) G.gx = -0.6;
    m.blink -= dt * (1 + m.tired * 0.6 + Math.max(0, w.nerve) * 0.9); if (m.blink < 0) { m.blink = 1.6 + ((m.seed * 37 + Math.floor(m.T * 10)) % 24) / 10; m.shut = 0.13; } m.shut = Math.max(0, m.shut - dt);
    /* a flinch comes at once. Everything else takes its time, and coming back to oneself takes longest */
    const fast = m.pain > 0.3 || m.shock > 0.3 || c.hit, v = m.v; for (const q of Q) { const r = q === "e" || q === "j" ? (fast ? 26 : 8) : q[0] === "g" ? 14 : fast ? 22 : 5; v[q] = to(v[q], G[q], r, dt); } m.now = W;
    /* the same without a face: heads, shoulders, lungs. Twice as loud when nothing else can be seen */
    const B = m.body, L = c.shut ? 1 : 0.5, busy = c.st === "idle" || c.st === "move" ? 1 : 0.3; B.hd = to(B.hd, (W.tired * 0.3 + W.anger * 0.14 - W.pride * 0.2 + W.fear * (0.05 + S(m.T * 2.7) * 0.12) + W.grief * 0.2 + m.daze * S(m.T * 6) * 0.2) * L * busy, 6, dt); B.lean = to(B.lean, (W.anger * 0.1 + W.tired * 0.12 - W.pride * 0.11 - W.fear * 0.1) * L * busy, 4, dt); B.up = to(B.up, (W.tired * (2 + br * 3.4) - W.pride * 2.4 + W.fear * 2) * L * busy, 7, dt); B.arm = to(B.arm, (W.tired * 9 - W.fear * 7 - W.anger * 3 + W.pride * 5) * L * busy, 4, dt);
    return m;
  };
  /* and onto the pose of rig.js */
  M.pose = (m, p) => { const b = m.body; p.hd += b.hd; p.lean += b.lean; p.hy += b.up; p.hwy += b.arm + b.up; p.hsy += b.arm * 0.7 + b.up; };

  /* ---- outside the arena a face follows its named feeling, and does not jump there either ---- */
  const quiet = new WeakMap();
  M.of = (s, now) => {
    if (s.mien) return s.mien.shut > 0 ? { ...s.mien.v, e: 0.05 } : s.mien.v; const f = GL.Feel.of(s.feel); let q = quiet.get(s); if (!q) quiet.set(s, (q = { t: now, v: { ...REST } })); const dt = now - q.t; q.t = now; const v = q.v, k = dt > 0.6 || dt < 0 ? 1 : 1 - Math.exp(-9 * dt), g = 1 - Math.exp(-30 * Math.max(0, Math.min(dt, 0.2)));
    v.i += (f.i - v.i) * k; v.o += (f.o - v.o) * k; v.e += (f.e - v.e) * k; v.m += (f.m - v.m) * k; v.t = f.t && f.j ? 1 : 0; v.c += ((f.c || 0) - v.c) * k; v.w += ((f.w || 0) - v.w) * k; v.gx += ((f.gx || 0) - v.gx) * k; v.gy += ((f.gy || 0) - v.gy) * k; const jaw = s.say ? Math.max(s.say, f.j * 0.5) : f.j; v.j += (jaw - v.j) * (dt > 0.6 ? 1 : g); return s.blink ? { ...v, e: 0.05 } : v;
  };
  /* the steps a painted face knows. Small pictures need fewer of them */
  const st = (v, s) => Math.round(v / s) * s || 0;
  M.step = (v, q) => { const z = q < 2 ? 2 : q < 3 ? 1.4 : 1; return { i: st(v.i, 1.3 * z), o: st(v.o, 1.5 * z), e: v.e < 0.12 ? 0.05 : Math.max(0.2, st(v.e, 0.14 * z)), gx: st(v.gx, 0.3 * z), gy: st(v.gy, 0.3 * z), c: st(v.c, 0.5), m: st(v.m, 1.2 * z), w: v.w > 0.5 ? 1 : 0, j: v.j < 0.8 ? 0 : st(v.j, 1.3 * z), t: v.t > 0.4 && v.j > 1.6 ? 1 : 0 }; };
  /* the word that comes closest, for the painted portrait beside the health bar */
  M.word = (m) => { const W = m.now; if (!W) return ""; if (W.pain > 0.45) return "pain"; if (W.daze > 0.5) return "daze"; if (W.joy > 0.4) return "laugh"; if (W.tired > 0.62) return "tired"; let b = "", n = 0.34; for (const [k, w] of [["anger", "angry"], ["fear", "worry"], ["pride", "smirk"], ["grief", "sad"]]) if (W[k] > n) { n = W[k]; b = w; } return b; };
})(globalThis.GL);
