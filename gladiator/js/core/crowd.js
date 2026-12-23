/* Gladiator · core/crowd.js: the voice of the stands. Nothing is recorded: people are synthesised one throat at a time (a buzz, three
   resonances for the vowel, a little breath), then mixed by the dozen with the echo of a stone bowl. That is what separates a crowd from hiss.
   forge() builds the sounds once, in a worker. The rest mixes them and decides who shouts when. */
(function (GL) {
  "use strict";
  /* self-contained on purpose: its source is handed to the worker as text */
  function forge() {
    const SR = 24000, TAU = 6.283185307, V = { a: [760, 1180, 2500], e: [540, 1800, 2500], i: [320, 2200, 2900], o: [540, 860, 2400], u: [350, 800, 2250] };
    let s = 1; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, r = (a, b) => a + R() * (b - a), pick = (l) => l[Math.floor(R() * l.length)];
    const make = (sec, loop) => { const n = Math.round(sec * SR); return { n, loop, l: new Float32Array(n), r: new Float32Array(n) }; };
    /* one person makes one sound. f: pitch as [start, peak, end]; v: from this vowel to that one; e: effort 0..1; c: the consonant before it */
    function voice(b, o) {
      const n = Math.floor(o.d * SR), i0 = Math.floor(o.t * SR), [f0, f1, f2] = o.f, A = V[o.v[0]], B = V[o.v[1] || o.v[0]], k = o.k || 1, e = o.e, at = Math.max(1, (o.a || 0.04) * SR), re = Math.max(1, (o.z || 0.12) * SR), gl = o.g * Math.cos((o.p * TAU) / 8 + TAU / 8), gr = o.g * Math.sin((o.p * TAU) / 8 + TAU / 8);
      let ph = R(), y = 0, jit = 0, lo = 0; const vr = r(4.4, 6.6), vd = r(0.004, 0.016) + e * 0.006, vp = R() * 6, z = [0, 0, 0, 0, 0, 0], q = [0, 0, 0, 0, 0, 0], tilt = 1 - Math.exp((-TAU * (900 + e * 3600)) / SR), rough = e * 0.012 + (o.rough || 0), G = [1, 0.62 + e * 0.6, 0.3 + e * 0.5], hp = 1 - Math.exp((-TAU * (420 + e * 760)) / SR), bw = [90, 120, 190];
      const burst = o.c && "tbkgdpc".includes(o.c) ? 0.02 * SR : o.c && "hsf".includes(o.c) ? 0.06 * SR : 0, nasal = o.c && "mnlrvw".includes(o.c) ? 0.055 * SR : 0;
      for (let i = 0; i < n; i++) {
        const u = i / n;
        if (!(i & 63)) { jit = jit * 0.7 + (R() - 0.5) * rough * 3; const w = u < 0.5 ? u * 2 : 1; for (let j = 0; j < 3; j++) { const F = (A[j] + (B[j] - A[j]) * w) * k, rr = Math.exp((-3.1416 * bw[j] * k) / SR); q[j * 2] = 2 * rr * Math.cos((TAU * F) / SR); q[j * 2 + 1] = -rr * rr; } }
        const t = i / SR, f = (u < 0.35 ? f0 + (f1 - f0) * Math.sin((u / 0.35) * 1.5708) : f1 + (f2 - f1) * ((u - 0.35) / 0.65) ** 1.4) * (1 + Math.sin(t * vr * TAU + vp) * vd + jit), dp = f / SR; ph += dp; if (ph >= 1) ph -= 1;
        /* a saw with its corner rounded off, so that high voices do not fold back into noise */
        let x = 2 * ph - 1; if (ph < dp) { const m = ph / dp; x -= m + m - m * m - 1; } else if (ph > 1 - dp) { const m = (ph - 1) / dp; x -= m * m + m + m + 1; }
        /* lips radiate the high part and keep the hum */ y += (x - y) * tilt; lo += (y - lo) * hp; const env = Math.min(1, i / at) * Math.min(1, (n - i) / re), src = (i < burst ? (R() - 0.5) * 1.5 : (y - lo * 0.96) * (i < nasal ? 0.4 : 1) + (R() - 0.5) * (0.03 + e * 0.05)) * env; let out = 0;
        for (let j = 0; j < 3; j++) { const m = src * (1 - Math.exp((-3.1416 * bw[j]) / SR)) * 2 + q[j * 2] * z[j * 2] + q[j * 2 + 1] * z[j * 2 + 1]; z[j * 2 + 1] = z[j * 2]; z[j * 2] = m; out += m * G[j]; }
        let p = i0 + i; if (p >= b.n) { if (!b.loop) break; p %= b.n; } b.l[p] += out * gl; b.r[p] += out * gr;
      }
    }
    /* two palms: a short knock with its own pitch */
    function clap(b, t, g, p) { const n = Math.floor(r(0.012, 0.024) * SR), i0 = Math.floor(t * SR), f = r(850, 2300), rr = Math.exp((-3.1416 * 620) / SR), a = 2 * rr * Math.cos((TAU * f) / SR); let z1 = 0, z2 = 0; for (let i = 0; i < n * 3; i++) { const x = i < n ? (R() - 0.5) * (1 - i / n) : 0, y = x + a * z1 - rr * rr * z2; z2 = z1; z1 = y; let q = i0 + i; if (q >= b.n) { if (!b.loop) return; q %= b.n; } b.l[q] += y * g * (1 - p * 0.5); b.r[q] += y * g * (1 + p * 0.5); } }
    /* two fingers in the mouth */
    function whistle(b, t, g, p) { const d = r(0.35, 0.8), n = Math.floor(d * SR), i0 = Math.floor(t * SR), f = r(1700, 2500), up = r(1.15, 1.5), k = R() < 0.5; let ph = 0; for (let i = 0; i < n; i++) { const u = i / n, q = i0 + i; if (q >= b.n) return; ph += (f * (k ? 1 + (up - 1) * Math.sin(u * 3.1416) : 1 + (up - 1) * Math.sin(Math.min(1, u * 1.7) * 1.5708) - (u > 0.6 ? (up - 0.8) * ((u - 0.6) / 0.4) ** 2 : 0)) * (1 + (R() - 0.5) * 0.02)) / SR; const y = Math.sin(ph * TAU) * g * Math.min(1, u * 14) * Math.min(1, (1 - u) * 6) * (0.85 + 0.15 * Math.sin(i * 0.011)); b.l[q] += y * (1 - p * 0.6); b.r[q] += y * (1 + p * 0.6); } }
    /* stone all round: early slaps from the far seats, then a tail. A loop is run twice, so that its end rings into its beginning */
    function bowl(b, wet, rt, near) {
      const go = (x, off) => {
        const n = b.n, w = new Float32Array(n), C = [0.0437, 0.0531, 0.0617, 0.0719].map((t) => ({ d: new Float32Array(Math.floor((t + off) * SR)), i: 0, y: 0, g: Math.pow(0.001, (t + off) / rt) })), P = [0.0113, 0.0047].map((t) => ({ d: new Float32Array(Math.floor((t + off / 4) * SR)), i: 0 })), e = [[0.063, 0.5], [0.097, 0.38], [0.141, 0.26]].map(([t, g]) => [Math.floor((t + off) * SR), g]);
        for (let pass = b.loop ? 0 : 1; pass < 2; pass++) for (let i = 0; i < n; i++) { let v = 0; for (const c of C) { const o = c.d[c.i]; c.y += (o - c.y) * 0.58; c.d[c.i] = x[i] + c.y * c.g; if (++c.i >= c.d.length) c.i = 0; v += o; } v *= 0.25; for (const a of P) { const o = a.d[a.i], m = v + o * 0.6; a.d[a.i] = m; v = o - m * 0.6; if (++a.i >= a.d.length) a.i = 0; } if (pass) { for (const [k, g] of e) { let j = i - k; if (j < 0) { if (!b.loop) continue; j += n; } v += x[j] * g * 0.6; } w[i] = v; } }
        /* air takes the edge off whatever comes from far away */
        let y = 0; const lp = 1 - Math.exp((-TAU * near) / SR); for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { y += (x[i] * (1 - wet * 0.55) + w[i] * wet - y) * lp; if (pass) x[i] = y; else if (!b.loop) break; }
      };
      go(b.l, 0); go(b.r, 0.0023); return b;
    }
    /* same loudness for everything, no thumps from below, never over the top */
    function level(b, rms) { const all = [b.l, b.r]; for (const x of all) { let lp = 0; const k = 1 - Math.exp((-TAU * 150) / SR); for (let pass = b.loop ? 0 : 1; pass < 2; pass++) for (let i = 0; i < b.n; i++) { lp += (x[i] - lp) * k; if (pass) x[i] -= lp; } } let e = 0, m = 0; const h = Math.floor(SR / 4); for (let j = 0; j < b.n; j += h) { let q = 0; const to = Math.min(b.n, j + h); for (let i = j; i < to; i++) q += b.l[i] * b.l[i] + b.r[i] * b.r[i]; e = Math.max(e, q / (to - j) / 2); } const g = rms / Math.sqrt(e || 1); for (const x of all) for (let i = 0; i < b.n; i++) { x[i] = Math.tanh(x[i] * g * 1.05) / 1.05; m = Math.max(m, Math.abs(x[i])); } if (!b.loop) { const f = Math.floor(0.08 * SR); for (const x of all) for (let i = 0; i < f; i++) x[b.n - 1 - i] *= i / f; } b.peak = m; return b; }

    /* a few stand close and are heard; most are far off */
    const far = () => 0.16 + 0.84 * R() ** 3.2, body = () => (R() < 0.64 ? { h: r(0.92, 1.06), f: 1 } : { h: r(1.1, 1.24), f: 1.62 });
    const talk = (b, t, w, g, p, len) => { const f = r(98, 165) * w.f; let q = t; for (let i = 0; i < len; i++) { const d = r(0.09, 0.22), m = f * r(0.88, 1.3) * (1 - (i / len) * 0.14); voice(b, { t: q, d, f: [m * 0.96, m * 1.06, m * 0.9], v: pick(["a", "e", "o", "i", "ae", "oa", "ue", "eo"]), k: w.h, e: 0.24, g, p, a: 0.02, z: 0.05, c: pick(["t", "", "m", "s", "d", "", "k", "n", "r"]) }); q += d * r(0.92, 1.25); } return q; };
    const yell = (b, t, d, g, o = {}) => { const w = body(), f = r(175, 330) * (w.f > 1 ? 1.45 : 1) * (o.hi || 1); voice(b, { t, d, f: [f * r(0.72, 0.92), f * r(1.02, 1.22), f * (o.end || r(0.7, 0.95))], v: pick(o.v || ["a", "ea", "oa", "a", "ae", "o", "ia", "uo"]), k: w.h, e: o.e ?? r(0.55, 1), g, p: r(-0.9, 0.9), a: o.a || r(0.03, 0.12), z: d * 0.42, rough: r(0, 0.02), c: pick(["", "h", "", "y"]) }); };
    const said = (b, t, w, beat, jitter, n) => { for (let j = 0; j < n; j++) { const q = body(), f = r(165, 235) * (q.f > 1 ? 1.5 : 1), g = far(), p = r(-0.9, 0.9), lag = (R() + R() - 1) * jitter; w.forEach(([c, v, len, up], i) => { const at = Math.max(0, t + beat[i] + lag + r(-0.012, 0.012)); voice(b, { t: at, d: len * r(0.9, 1.08), f: [f * up * 0.95, f * up * 1.05, f * up * 0.86], v, k: q.h, e: r(0.6, 0.95), g, p, a: 0.025, z: len * 0.35, c }); }); } };
    const claps = (b, t0, t1, rate, g, fade) => { for (let i = 0, n = (t1 - t0) * rate; i < n; i++) { const t = r(t0, t1); if (fade && R() < ((t - t0) / (t1 - t0)) ** 1.5) continue; clap(b, t, g * far(), r(-0.9, 0.9)); } };
    const WORD = {
      habet: [[["h", "a", 0.2, 1], ["b", "e", 0.36, 1.18]], [0, 0.24]], mitte: [[["m", "i", 0.24, 1.12], ["t", "e", 0.34, 0.96]], [0, 0.3]], iugula: [[["", "iu", 0.24, 1.12], ["g", "u", 0.18, 1], ["l", "a", 0.36, 1.06]], [0, 0.27, 0.47]],
    };
    const J = {
      murmur: () => { const b = make(9.1, 1); for (let i = 0; i < 46; i++) { const w = body(), g = far(), p = r(-0.95, 0.95); let t = r(0, 9); const end = t + 6.6; while (t < end) t = talk(b, t, w, g, p, Math.floor(r(3, 10))) + r(0.15, 0.9); } for (let i = 0; i < 9; i++) yell(b, r(0, 9), r(0.3, 0.7), 0.35 * far()); return level(bowl(b, 0.62, 1.5, 3600), 0.13); },
      cheer: () => { const b = make(7.3, 1); for (let i = 0; i < 230; i++) yell(b, r(0, 7.3), r(0.5, 1.7), far()); claps(b, 0, 7.3, 120, 0.42); return level(bowl(b, 0.55, 1.6, 5200), 0.15); },
      tense: () => { const b = make(6.1, 1); for (let i = 0; i < 90; i++) { const t = r(0, 6.1); yell(b, t, r(0.9, 2.2), far() * (0.6 + 0.4 * Math.sin((t / 6.1) * TAU)), { v: ["o", "u", "uo", "ou"], e: r(0.2, 0.42), hi: 0.68, a: 0.3, end: 0.95 }); } for (let i = 0; i < 16; i++) talk(b, r(0, 6), body(), far() * 0.8, r(-0.9, 0.9), 4); return level(bowl(b, 0.66, 1.7, 2900), 0.13); },
      up: () => { const b = make(2.7); for (let i = 0; i < 62; i++) yell(b, 0.02 + R() ** 1.7 * 0.7, r(0.6, 1.6), far(), { hi: r(1, 1.15) }); claps(b, 0.35, 2.4, 110, 0.4, 1); return level(bowl(b, 0.5, 1.4, 5600), 0.17); },
      roar: () => { const b = make(5); for (let i = 0; i < 170; i++) yell(b, 0.01 + R() ** 1.5 * 2.6, r(0.9, 2.1), far(), { hi: r(1, 1.2), v: ["a", "ea", "a", "oa", "ia"] }); claps(b, 0.7, 4.6, 150, 0.45, 1); for (let i = 0; i < 3; i++) whistle(b, r(0.6, 3), 0.05, r(-0.8, 0.8)); return level(bowl(b, 0.55, 1.9, 5600), 0.2); },
      ooh: () => { const b = make(1.7); for (let i = 0; i < 48; i++) yell(b, R() * 0.13, r(0.5, 0.95), far(), { v: ["o", "ou", "uo"], e: r(0.35, 0.65), hi: 0.95, end: 0.66, a: 0.06 }); return level(bowl(b, 0.5, 1.3, 4200), 0.16); },
      groan: () => { const b = make(2.7); for (let i = 0; i < 56; i++) yell(b, R() * 0.4, r(1, 1.8), far(), { v: ["ao", "ou", "o"], e: r(0.35, 0.6), hi: 0.8, end: 0.52, a: 0.12 }); return level(bowl(b, 0.55, 1.5, 3800), 0.16); },
      boo: () => { const b = make(2.9); for (let i = 0; i < 58; i++) yell(b, R() * 0.6, r(1.1, 2), far(), { v: ["u", "u", "ou"], e: r(0.3, 0.55), hi: 0.72, end: 0.8, a: 0.09 }); for (let i = 0; i < 2; i++) whistle(b, r(0.3, 1.6), 0.03, r(-0.8, 0.8)); return level(bowl(b, 0.5, 1.4, 3600), 0.16); },
      clap: () => { const b = make(3.4); claps(b, 0, 3.1, 190, 1, 1); for (let i = 0; i < 9; i++) yell(b, r(0, 1.6), r(0.3, 0.7), 0.05 * far()); return level(bowl(b, 0.34, 1, 6500), 0.12); },
      shout: () => { const b = make(1.5), w = body(), f = r(190, 300) * (w.f > 1 ? 1.4 : 1), n = pick([1, 1, 2, 2, 3]); let t = 0.02; for (let i = 0; i < n; i++) { const d = i === n - 1 ? r(0.3, 0.55) : r(0.13, 0.22); voice(b, { t, d, f: [f * 0.86, f * r(1.05, 1.3), f * 0.8], v: pick(["a", "e", "oa", "ei", "o", "ae"]), k: w.h, e: r(0.6, 1), g: 1, p: 0, a: 0.02, z: d * 0.4, rough: 0.012, c: pick(["h", "b", "", "t", "d"]) }); t += d * 1.05; } return level(bowl(b, 0.5, 1.2, 4200), 0.15); },
      talk: () => { const b = make(1.7); talk(b, 0.02, body(), 1, 0, 6); return level(bowl(b, 0.24, 0.5, 3600), 0.13); },
      whistle: () => { const b = make(1.7); whistle(b, 0.02, 1, 0); if (R() < 0.5) whistle(b, 0.5, 0.8, 0); return level(bowl(b, 0.5, 1.3, 7000), 0.1); },
      /* one man with a great deal of chest, reading names off a tablet from the editor's box */
      herald: (w, x) => { const [a, beat] = x, b = make(beat[beat.length - 1] + 2), f = 128; a.forEach(([c, v, len, up], i) => { voice(b, { t: 0.03 + beat[i], d: len, f: [f * up * 0.93, f * up * 1.06, f * up * (i === a.length - 1 ? 0.78 : 0.95)], v, k: 0.94, e: 0.8, g: 1, p: 0, a: 0.03, z: len * 0.3, rough: 0.006, c }); }); return level(bowl(b, 0.36, 1.7, 4600), 0.19); },
      /* what a body says by itself. Even takes are men, odd ones women */
      effort: (w, x, i) => { const b = make(0.7), fm = i % 2, f = (fm ? r(250, 320) : r(135, 180)); voice(b, { t: 0.01, d: r(0.13, 0.26), f: [f * 0.9, f * r(1.12, 1.35), f * 0.72], v: pick(["a", "ae", "ua", "e"]), k: fm ? 1.17 : 0.96, e: r(0.55, 0.95), g: 1, p: 0, a: 0.015, z: 0.09, rough: 0.02, c: "h" }); return level(bowl(b, 0.14, 0.4, 5200), 0.15); },
      pain: (w, x, i) => { const b = make(0.9), fm = i % 2, f = (fm ? r(290, 380) : r(165, 230)); voice(b, { t: 0.01, d: r(0.2, 0.4), f: [f * 1.05, f * r(1.15, 1.4), f * 0.6], v: pick(["a", "ao", "au", "ou"]), k: fm ? 1.17 : 0.97, e: r(0.6, 1), g: 1, p: 0, a: 0.01, z: 0.16, rough: 0.03, c: pick(["", "h"]) }); return level(bowl(b, 0.18, 0.5, 4600), 0.15); },
      fall: (w, x, i) => { const b = make(1.5), fm = i % 2, f = (fm ? r(320, 380) : r(185, 230)); voice(b, { t: 0.01, d: r(0.6, 0.85), f: [f * 1.1, f * 1.22, f * 0.46], v: pick(["ao", "au"]), k: fm ? 1.17 : 0.97, e: 0.85, g: 1, p: 0, a: 0.015, z: 0.45, rough: 0.035, c: "" }); return level(bowl(b, 0.26, 0.8, 4000), 0.15); },
      word: (w, x) => { const [a, beat] = w === "name" ? x : WORD[w], b = make(beat[beat.length - 1] + 1.5); said(b, 0.05, a, beat, 0.075, 46); return level(bowl(b, 0.45, 1.2, 4800), 0.17); },
    };
    return (k, i, x) => { s = 1 + ((i * 7919 + k.length * 104729 + k.charCodeAt(0) * 1299709 + k.charCodeAt(k.length - 1) * 15485863) % 2147483646); R(); R(); const b = J[WORD[k] || k === "name" ? "word" : /^h_/.test(k) ? "herald" : k](k, x, i); return { k, i, l: b.l, r: b.r, sr: SR, peak: b.peak }; };
  }

  const A = (GL.Audio = GL.Audio || {}), C = (A.stands = {}), rnd = Math.random, r = (a, b) => a + rnd() * (b - a);
  C.forge = forge;
  /* loops first: the stands are never quite silent */
  const LIST = [["murmur", 1], ["cheer", 1], ["up", 1], ["ooh", 1], ["tense", 1], ["roar", 1], ["shout", 8], ["groan", 1], ["clap", 2], ["up", 3], ["ooh", 3], ["whistle", 3], ["talk", 4], ["effort", 4], ["pain", 6], ["habet", 1], ["boo", 2], ["mitte", 1], ["iugula", 1], ["roar", 2], ["groan", 2], ["fall", 4], ["effort", 8]];
  let ac = null, out = null, duck = null, tone = null, bank = {}, work = null, loops = {}, live = [], size = 0, want = 0, tense = 0, now = 0, open = 0, last = {}, seen = {}, chantAt = 0, nameKey = "", timer = 0, over = 0, voice = 0;

  /* ---- building ---- */
  const keep = (d) => { if (!ac) return; const b = ac.createBuffer(2, d.l.length, d.sr); if (b.copyToChannel) { b.copyToChannel(d.l, 0); b.copyToChannel(d.r, 1); } else { b.getChannelData(0).set(d.l); b.getChannelData(1).set(d.r); } const l = (bank[d.k] = bank[d.k] || []); l[d.k === "name" || d.k === "h_name" ? 0 : d.i] = b; if (["murmur", "cheer", "tense"].includes(d.k)) { loop(d.k, b); C.onbed && C.onbed(); } };
  const ask = (jobs) => {
    if (work === null) { try { const u = URL.createObjectURL(new Blob([`const f=(${forge.toString()})();onmessage=(e)=>{for(const[k,i,x]of e.data){const d=f(k,i,x);postMessage(d,[d.l.buffer,d.r.buffer])}}`], { type: "text/javascript" })); work = new Worker(u); work.onmessage = (e) => keep(e.data); work.jobs = []; work.onerror = () => { const j = work.jobs; work = 0; ask(j); }; } catch { work = 0; } }
    if (work) { work.jobs.push(...jobs); return work.postMessage(jobs); }
    /* no worker here: one sound at a time, with room to breathe in between */
    const f = (C.f = C.f || forge()), q = (C.q = C.q || []), busy = q.length; q.push(...jobs); const go = () => { const j = q[0]; if (!j) return; try { keep(f(...j)); } catch { /* one voice fewer */ } q.shift(); if (q.length) setTimeout(go, 60); }; if (!busy) setTimeout(go, 60);
  };
  const loop = (k, b) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = r(0.98, 1.02); g.gain.value = 0; s.connect(g); g.connect(tone); s.start(0, rnd() * b.duration); loops[k] = g; };
  /* called once by Audio.start */
  C.wire = (ctx, to) => {
    ac = ctx; out = ac.createGain(); duck = ac.createGain(); tone = ac.createBiquadFilter(); tone.type = "lowpass"; tone.frequency.value = 2600; tone.Q.value = 0.3; tone.connect(duck); duck.connect(out); out.connect(to); C.vol();
    const n = {}, jobs = []; for (const [k, c] of LIST) for (let i = n[k] || 0; i < c; i++) { jobs.push([k, i]); n[k] = i + 1; } ask(jobs); timer = timer || setInterval(tick, 200);
  };
  C.vol = () => { if (out) out.gain.setTargetAtTime((GL.set.crowd ?? 0.7) * 0.64, ac.currentTime, 0.05); };
  C.bed = () => (bank.murmur || [])[0]; C.one = (k) => { const l = (bank[k] || []).filter(Boolean); return l[Math.floor(rnd() * l.length)]; }; C.bank = () => bank;

  /* ---- one reaction. Never the same take twice running, never two alike on top of each other ---- */
  const GAP = { up: 0.7, ooh: 0.6, roar: 2.4, groan: 1.6, boo: 2, clap: 2.4, shout: 0.25, whistle: 1.1, habet: 0.8, mitte: 0.8, iugula: 0.8, name: 0.8 }, RANK = { roar: 5, name: 4, habet: 4, mitte: 4, iugula: 4, groan: 4, boo: 3, up: 3, ooh: 2, clap: 2, whistle: 1, shout: 1 }, MOST = 6;
  C.say = (k, v = 1, o = {}) => {
    if (!ac || ac.state !== "running" || !(GL.set.crowd ?? 0.7)) return 0; const l = (bank[k] || []).filter(Boolean), t = ac.currentTime + (o.dl || 0); if (!l.length || (!o.dl && t - (last[k] ?? -99) < GAP[k])) return 0;
    live = live.filter((x) => x.end > ac.currentTime); if (live.length >= MOST) { const low = live.reduce((a, b) => (b.rank < a.rank ? b : a)); if (low.rank >= RANK[k]) return 0; try { low.g.gain.setTargetAtTime(0, ac.currentTime, 0.06); low.s.stop(ac.currentTime + 0.4); } catch { /* already over */ } live = live.filter((x) => x !== low); }
    let i = Math.floor(rnd() * l.length); if (l.length > 1 && i === seen[k]) i = (i + 1) % l.length; seen[k] = i; last[k] = t;
    const s = ac.createBufferSource(), g = ac.createGain(), rate = r(0.94, 1.07) * (o.rate || 1); s.buffer = l[i]; s.playbackRate.value = rate; g.gain.value = v * r(0.85, 1.05); s.connect(g); let end = g; if ((k === "shout" || k === "whistle") && ac.createStereoPanner) { end = ac.createStereoPanner(); end.pan.value = r(-0.85, 0.85); g.connect(end); } end.connect(o.out || duck); s.start(t); live.push({ s, g, rank: RANK[k], end: t + l[i].duration / rate }); return 1;
  };

  /* a fighter's own voice: k effort, pain or fall; from where they stand */
  let cried = 0; C.cry = (k, fem, v, pan = 0) => { if (!ac || ac.state !== "running" || GL.set.sfx <= 0 || ac.currentTime - cried < 0.12) return; const l = (bank[k] || []).filter((b, i) => b && (i % 2 === 1) === !!fem); if (!l.length) return; cried = ac.currentTime; let i = Math.floor(rnd() * l.length); if (l.length > 1 && i === seen[k + fem]) i = (i + 1) % l.length; seen[k + fem] = i; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = l[i]; s.playbackRate.value = r(0.93, 1.08); g.gain.value = v * 0.62; s.connect(g); const p = GL.Audio.side && GL.Audio.side(pan); if (p) g.connect(p); else g.connect(GL.Audio.bus()); s.start(); };
  /* the herald. k: name, fight or victor, after dl seconds. After "victor" comes the name of whoever has won */
  C.herald = (k, v = 1, dl = 0) => { if (!ac || !size || ac.state !== "running" || GL.set.sfx <= 0) return; const say = (q, at) => { const b = (bank["h_" + q] || [])[0]; if (!b) return 0; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = v * 0.85; s.connect(g); g.connect(GL.Audio.bus()); s.start(ac.currentTime + at); return b.duration; }; say(k, dl); C.dip(0.6); };

  /* ---- what the stands feel. Called by the fight ---- */
  /* a crowd arrives: n 0..1 is how many there are. They settle, then swell */
  C.enter = (n, name) => { size = n; open = ac ? ac.currentTime : 0; want = 0.3; tense = now = over = voice = 0; chantAt = open + r(13, 19); if (name && ac) call(name); };
  C.leave = () => { size = 0; want = tense = 0; for (const x of live) { try { x.g.gain.setTargetAtTime(0, ac.currentTime, 0.5); } catch { /* gone */ } } };
  /* every frame: how excited they are, and how close it stands */
  C.feel = (v, t) => { want = v; tense = t; };
  /* a blow is louder than any crowd */
  C.dip = (v) => { if (!ac || !size) return; const t = ac.currentTime, g = duck.gain; if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t); g.setTargetAtTime(1 - 0.42 * v, t, 0.012); g.setTargetAtTime(1, t + 0.1 + v * 0.1, 0.16); };
  /* e: what happened, p 0..1: how good it was. "good" is anything the stands enjoy, "bad" hurts their favourite */
  C.react = (e, p = 0.5) => {
    if (!size) return; const v = (0.42 + p * 0.55) * (0.6 + size * 0.4); over = Math.min(1, over + p * p * 0.24 * (1 - over));
    /* a small thing right after a big one gets a shout, not another wave: cheering is only loud if there was quiet before it */
    const at = ac ? ac.currentTime : 0, big = !["good", "bad", "ooh", "clash"].includes(e); if (!big && at - voice < 1.5 + rnd() * 1.4) { if (rnd() < 0.45) C.say("shout", v * 0.5); return; } voice = at;
    switch (e) {
      case "good": if (p > 0.72) { C.say("up", v); if (rnd() < 0.4) C.say("clap", v * 0.7, { dl: 0.5 }); } else if (rnd() < 0.35 + p) C.say(rnd() < 0.6 ? "up" : "ooh", v * 0.72); else C.say("shout", v * 0.6); break;
      case "great": C.say("up", v, { rate: 1.03 }); C.say("clap", v * 0.75, { dl: 0.35 }); if (rnd() < 0.5) C.say("whistle", 0.4 * v, { dl: 0.6 }); if (rnd() < 0.3) C.say("habet", v * 0.9, { dl: 1 }); break;
      case "bad": C.say(p > 0.7 ? "groan" : "ooh", v * 0.85); break; case "ooh": C.say("ooh", v); break; case "boo": C.say("boo", v); break;
      case "clash": C.say("ooh", v * 0.8, { rate: 1.05 }); break; case "adore": C.say("roar", v * 0.9); C.say("name", v, { dl: 1.2 }); break;
      case "fall": C.say("roar", v); C.say("habet", v * 0.9, { dl: 0.9 }); break;
      case "win": over = 1; C.say("roar", 1.05 * v, { dl: 0.05 }); C.say("clap", v, { dl: 0.8 }); C.say("whistle", 0.4 * v, { dl: 1 }); for (let i = 0; i < 3; i++) C.say("name", v * (1 - i * 0.12), { dl: 1.9 + i * 1.25 }); break;
      case "lose": over = 0.7; C.say("groan", v * 1.05); C.say("up", v * 0.5, { dl: 1 }); C.say("boo", v * 0.4, { dl: 2 }); break;
      case "mercy": for (let i = 0; i < 3; i++) C.say("mitte", v * 0.9, { dl: 0.3 + i * 1.15 }); break; case "death": for (let i = 0; i < 3; i++) C.say("iugula", v * 0.9, { dl: 0.3 + i * 1.25 }); break; case "split": C.say("mitte", v * 0.7, { dl: 0.3 }); C.say("iugula", v * 0.7, { dl: 1.3 }); C.say("mitte", v * 0.7, { dl: 2.6 }); break;
      case "word": C.say("habet", v); C.say("habet", v, { dl: 0.95 }); break;
    }
  };
  /* five times a second: move the layers, and let somebody in row forty have an opinion */
  function tick() {
    if (!ac || ac.state !== "running" || !loops.murmur) return; const t = ac.currentTime, rise = size ? Math.min(1, (t - open) / 3.6) : 1; over *= 0.955; const aim = size ? Math.max(0, Math.min(1, want * 0.24 + over * 0.84)) * rise : 0; now += (aim - now) * (aim > now ? 0.3 : 0.09); const breath = 1 + Math.sin(t * 0.37) * 0.09 + Math.sin(t * 0.13 + 2) * 0.08, s = size * (0.35 + 0.65 * rise);
    const set = (k, v) => loops[k] && loops[k].gain.setTargetAtTime(v, t, 0.28); set("murmur", s * (0.5 - now * 0.14 - tense * 0.14) * breath); set("cheer", s * Math.pow(now, 1.35) * 0.78 * breath * (1 - tense * 0.35)); set("tense", s * tense * 0.62 * (1 - now * 0.35)); tone.frequency.setTargetAtTime(1900 + now * 5200, t, 0.4);
    if (!size || rise < 0.4) return; if (rnd() < 0.05 + now * 0.15) C.say("shout", r(0.12, 0.34) * s); if (now > 0.35 && rnd() < 0.02 + now * 0.03) C.say("whistle", r(0.08, 0.2) * s); if (now > 0.4 && rnd() < 0.025) C.say("clap", r(0.3, 0.5) * s);
    if (t > chantAt) { if (now > 0.4 && tense < 0.75) { const k = bank.name && rnd() < 0.6 ? "name" : "habet", n = 3 + Math.floor(rnd() * 2), g = k === "name" ? Math.max(1.1, bank.name[0].duration - 0.4) : 1; for (let i = 0; i < n; i++) { C.say(k, (0.4 + 0.3 * Math.sin(((i + 1) / (n + 1)) * 3.14)) * s, { dl: 0.1 + i * g }); C.say("clap", 0.12, { dl: 0.1 + i * g }); } chantAt = t + r(17, 30); } else chantAt = t + 3; }
  }
  /* "Ta-mur! Ta-mur!" the name, cut into syllables they can shout */
  function call(name) { const m = (name.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "").match(/[^aeiouy]*[aeiouy]+/g) || ["a"]).slice(0, 3), key = m.join("-"); if (key === nameKey) return; nameKey = key; delete bank.name; const w = [], beat = []; let t = 0; m.forEach((s, i) => { const c = (s.match(/^[^aeiouy]*/)[0].slice(-1) || "").replace("j", "y").replace("q", "k").replace("x", "k").replace("z", "s"), v = s.replace(/^[^aeiouy]+/, "").replace(/y/g, "i").slice(0, 2), end = i === m.length - 1, d = end ? 0.36 : 0.2; w.push([c, v, d, i === m.length - 2 || m.length === 1 ? 1.14 : 1]); beat.push(t); t += d + 0.05; }); const slow = w.map(([c, v, d, u]) => [c, v, d * 1.5, u]), b2 = beat.map((x) => x * 1.5); delete bank.h_name; ask([["name", 1, [w, beat]], ["h_name", 0, [slow, b2]], ...(bank.h_fight ? [] : [["h_fight", 0, [[["p", "u", 0.26, 1], ["g", "a", 0.42, 1.2], ["t", "e", 0.4, 0.95]], [0, 0.32, 0.78]]], ["h_victor", 0, [[["v", "i", 0.34, 1.05], ["t", "o", 0.62, 1.2]], [0, 0.4]]]])]); }
  C.state = () => ({ size, now, tense, want, live: live.length, loops: Object.fromEntries(Object.entries(loops).map(([k, g]) => [k, +g.gain.value.toFixed(3)])), have: Object.fromEntries(Object.entries(bank).map(([k, l]) => [k, l.filter(Boolean).length])) });
})(globalThis.GL);
