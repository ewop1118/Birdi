/* Gladiator · core/audio.js: every sound is synthesised, so there is nothing to download. */
(function (GL) {
  "use strict";
  const A = (GL.Audio = GL.Audio || {}); let ac, master, mus, sfx, amb, noise, mood = "", next = 0, bar = 0;
  A.start = () => {
    if (ac) { if (ac.state !== "running") ac.resume(); return; }
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return;
    try { ac = new C(); } catch { return; }
    /* everything meets here. The compressor only catches peaks: left at its defaults it lifts quiet sounds by some 13 dB, which is how a murmur turned into a hiss. The curve after it keeps the sum under full scale */
    master = ac.createGain(); const cmp = ac.createDynamicsCompressor(), cap = ac.createWaveShaper(), k = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1, m = Math.abs(x); k[i] = Math.sign(x) * (m < 0.7 ? m : 0.7 + 0.27 * Math.tanh((m - 0.7) / 0.27)); } cap.curve = k;
    cmp.threshold.value = -12; cmp.knee.value = 9; cmp.ratio.value = 6; cmp.attack.value = 0.004; cmp.release.value = 0.18; master.gain.value = 1.1; master.connect(cmp); cmp.connect(cap); cap.connect(ac.destination); A.last = cap; sfx = ac.createGain(); mus = ac.createGain(); amb = ac.createGain(); amb.connect(master); sfx.connect(master); mus.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.stands.wire(ac, master); A.ctx = ac;
    document.addEventListener("visibilitychange", () => { if (document.hidden) ac.suspend(); else ac.resume(); });
    A.vol(); setInterval(tick, 200); setInterval(world, 260); if (where) A.place(where);
  };
  A.vol = () => { if (!ac) return; sfx.gain.value = GL.set.sfx; mus.gain.value = GL.set.music * 0.5; amb.gain.value = (GL.set.amb ?? 0.6) * 0.9; A.stands.vol(); };
  /* a phone call or a locked screen stops the sound; the next touch brings it back. Safari only allows it inside a touch */
  ["touchend", "pointerup", "keydown"].forEach((n) => addEventListener(n, () => { if (!ac || ac.state !== "running") A.start(); }, { passive: true, capture: true }));
  /* how many sounds are in the air. Past the limit the newest is dropped: nobody would have heard it */
  /* where on the sand it happens: a handful of fixed places from left to right, made once */
  let to = null, pans = null; const side = (p) => { if (!ac.createStereoPanner || Math.abs(p) < 0.12) return null; pans = pans || [-0.75, -0.45, -0.2, 0.2, 0.45, 0.75].map((v) => { const n = ac.createStereoPanner(); n.pan.value = v; n.connect(sfx); n.at = v; return n; }); return pans.reduce((a, b) => (Math.abs(b.at - p) < Math.abs(a.at - p) ? b : a)); };
  A.bus = () => sfx; A.side = (p) => (ac ? side(p) : null);
  let busy = 0; const room = (o, n) => { if (o.out && o.out !== sfx) return 1; if (busy >= 56) return 0; busy++; n.onended = () => { busy--; }; return 1; };
  const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const tone = (f, d, v, type = "sine", o = {}) => { const t = (o.at || ac.currentTime) + (o.dl || 0), s = ac.createOscillator(); if (!room(o, s)) return; const g = ac.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d); env(g, t, o.a || 0.004, d, v); s.connect(g); g.connect(o.out || to || sfx); s.start(t); s.stop(t + d + 0.1); };
  const hiss = (f, q, d, v, o = {}) => { const t = (o.at || ac.currentTime) + (o.dl || 0), s = ac.createBufferSource(); if (!room(o, s)) return; const b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = o.type || "bandpass"; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); b.Q.value = q; env(g, t, o.a || 0.003, d, v); s.connect(b); b.connect(g); g.connect(o.out || to || sfx); s.start(t, Math.random()); s.stop(t + d + 0.1); };
  const r = (a, b) => a + Math.random() * (b - a);
  const FX = {
    swing: () => hiss(900, 1.4, 0.14, 0.16, { to: 2600, a: 0.05 }), heavy: () => hiss(500, 1.2, 0.26, 0.26, { to: 1700, a: 0.09 }),
    clang: () => { const k = r(0.9, 1.15); [1180, 1870, 2790, 3960].forEach((f, i) => tone(f * k, 0.32 - i * 0.05, 0.13 / (i + 1), "triangle")); hiss(4200, 1, 0.06, 0.25); }, parry: () => { [1560, 2340, 3480, 5210].forEach((f, i) => tone(f, 0.7 - i * 0.1, 0.15 / (i + 1), "triangle")); hiss(6000, 1, 0.09, 0.35); },
    thud: () => { tone(150, 0.16, 0.5, "sine", { to: 55 }); hiss(300, 0.8, 0.1, 0.35, { type: "lowpass" }); }, wood: () => { tone(280, 0.09, 0.3, "triangle", { to: 170 }); hiss(1100, 2, 0.05, 0.2); }, cut: () => { hiss(2300, 0.8, 0.12, 0.3, { to: 700 }); tone(120, 0.12, 0.35, "sine", { to: 60 }); }, crit: () => { FX.cut(); tone(70, 0.36, 0.7, "sine", { to: 34 }); hiss(1700, 0.6, 0.2, 0.36, { to: 350 }); },
    crash: () => { FX.clang(); FX.thud(); }, net: () => hiss(1500, 0.7, 0.34, 0.24, { to: 500, a: 0.1 }), dodge: () => hiss(420, 0.7, 0.2, 0.22, { type: "lowpass" }), step: () => hiss(240, 0.7, 0.05, 0.05, { type: "lowpass" }), down: () => { tone(90, 0.5, 0.7, "sine", { to: 30 }); hiss(200, 0.5, 0.4, 0.5, { type: "lowpass" }); }, roar: () => { tone(95, 0.7, 0.4, "sawtooth", { to: 60, a: 0.1 }); hiss(260, 0.8, 0.7, 0.4, { a: 0.1 }); },
    click: () => { tone(620, 0.05, 0.09, "triangle"); hiss(2600, 2, 0.03, 0.06); }, open: () => { hiss(700, 0.8, 0.14, 0.1, { to: 1500, a: 0.03 }); }, coin: () => { [0, 0.06, 0.13].forEach((d, i) => tone(2300 + i * 360, 0.18, 0.1, "triangle", { dl: d })); }, bad: () => tone(170, 0.3, 0.2, "triangle", { to: 110 }), anvil: () => { [900, 1810, 2730].forEach((f, i) => tone(f, 0.6, 0.14 / (i + 1), "triangle")); },
    horn: () => { [[147, 0], [220, 0.28], [294, 0.56], [220, 0.98], [294, 1.2]].forEach(([f, d]) => { [1, 2, 3].forEach((h) => tone(f * h, 0.42, 0.13 / h, "sawtooth", { dl: d, a: 0.05 })); }); }, win: () => { [[196, 0], [247, 0.18], [294, 0.36], [392, 0.54]].forEach(([f, d], i) => { [1, 2, 3].forEach((h) => tone(f * h, i === 3 ? 1.2 : 0.24, 0.12 / h, "sawtooth", { dl: d, a: 0.03 })); }); }, lose: () => { [[196, 0], [185, 0.4], [147, 0.8]].forEach(([f, d]) => tone(f, 0.7, 0.25, "triangle", { dl: d, a: 0.08 })); }, level: () => { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5, 0.13, "triangle", { dl: i * 0.09 })); }, drum: () => { tone(82, 0.3, 0.6, "sine", { to: 44 }); hiss(180, 0.6, 0.1, 0.25, { type: "lowpass" }); },
    /* what is in the hand */
    stab: () => { hiss(2600, 1.2, 0.07, 0.3, { to: 1100 }); tone(140, 0.12, 0.42, "sine", { to: 62 }); }, spear: () => { hiss(1500, 1, 0.1, 0.32, { to: 500 }); tone(110, 0.18, 0.5, "sine", { to: 48 }); tone(410, 0.07, 0.12, "triangle", { to: 260 }); }, hookcut: () => { hiss(3100, 0.9, 0.17, 0.28, { to: 800, a: 0.02 }); tone(125, 0.12, 0.34, "sine", { to: 58 }); },
    whoosh: () => hiss(420, 1, 0.24, 0.2, { to: 1300, a: 0.08 }), jingle: () => { const k = r(0.92, 1.1); [3100, 4300].forEach((f, i) => tone(f * k, 0.07, 0.018, "triangle", { dl: i * 0.02 })); hiss(230, 0.7, 0.05, 0.075, { type: "lowpass" }); }, sandstep: () => hiss(r(700, 1000), 0.5, 0.07, 0.035, { a: 0.015 }),
    /* an oak club on somebody: no edge in it, only weight */
    maul: () => { tone(96, 0.24, 0.62, "sine", { to: 38 }); hiss(420, 0.7, 0.13, 0.42, { type: "lowpass" }); tone(230, 0.07, 0.2, "triangle", { to: 120 }); hiss(1900, 1.4, 0.04, 0.12, { dl: 0.012 }); },
    swell: () => { tone(98, 0.9, 0.2, "sawtooth", { to: 147, a: 0.35 }); tone(196, 0.8, 0.09, "sawtooth", { to: 294, a: 0.4 }); hiss(300, 0.8, 0.8, 0.16, { to: 1200, a: 0.4 }); tone(62, 0.3, 0.5, "sine", { dl: 0.1, to: 40 }); },
    plunge: () => { hiss(700, 0.5, 0.9, 0.5, { to: 260, a: 0.02 }); hiss(2400, 0.6, 0.5, 0.2, { dl: 0.06, to: 900, a: 0.05 }); tone(120, 0.35, 0.4, "sine", { to: 44 }); for (let i = 0; i < 6; i++) tone(r(320, 760), 0.09, 0.07, "sine", { dl: 0.35 + i * 0.09, to: r(700, 1200) }); },
    plank: () => { tone(r(120, 165), 0.08, 0.13, "triangle", { to: 80 }); hiss(520, 1.2, 0.05, 0.08); }, stonestep: () => { hiss(r(1500, 2100), 1.4, 0.03, 0.05); tone(r(170, 220), 0.04, 0.05, "triangle", { to: 110 }); }, seat: () => { [294, 370, 440, 587].forEach((f, i) => tone(f, 0.9, 0.1, "triangle", { dl: i * 0.07 })); },
    gust: () => hiss(380, 0.9, 1.5, 0.34, { a: 0.5, to: 640 }),
    scroll: () => hiss(2400, 0.7, 0.2, 0.09, { to: 1400, a: 0.05 }), seal: () => { tone(210, 0.12, 0.28, "sine", { to: 120 }); hiss(800, 0.8, 0.06, 0.14); }, hammer: () => { tone(1240, 0.3, 0.12, "triangle"); tone(1980, 0.22, 0.06, "triangle"); hiss(2600, 1, 0.04, 0.16); }, splash: () => hiss(900, 0.6, 0.5, 0.2, { to: 420, a: 0.04 }), laugh: () => { for (let i = 0; i < 4; i++) tone(210 - i * 14, 0.09, 0.08, "sawtooth", { dl: i * 0.13, a: 0.02 }); },
  };
  /* the same sound twice within a blink only makes it louder and harsher. A hard blow pushes the crowd back for a moment */
  const LOUD = { clang: 0.5, parry: 0.7, thud: 0.5, cut: 0.5, crit: 1, crash: 0.8, stab: 0.5, spear: 0.6, hookcut: 0.5, maul: 0.8, plunge: 0.8, down: 1, horn: 0.8, wood: 0.4 }, when = {};
  const MID = /^(horn|win|lose|level|coin|click|drum|bad|swell)$/;
  A.play = (n, p = 0) => { if (!ac || GL.set.sfx <= 0 || !FX[n]) return; const t = ac.currentTime; if (t - (when[n] ?? -1) < 0.045) return; when[n] = t; if (LOUD[n]) A.stands.dip(LOUD[n]); to = p && !MID.test(n) ? side(p) : null; try { FX[n](); } catch { /* audio is optional */ } to = null; };
  A.mood = (m) => { if (m !== mood) bar = 0; mood = m; };
  /* ---- where you are: a bed of filtered noise that never stops, and small sounds that come and go ---- */
  let where = "", bed = null, folk = null, soon = 0; A.stands.onbed = () => A.place(where);
  /* bed: [filter hz, q, level, slow swell, people talking]; bits: [how often a second, sound] */
  const far = (f, d, v, type, o = {}) => tone(f, d, v, type, { ...o, out: amb }), wind = (f, q, d, v, o = {}) => hiss(f, q, d, v, { ...o, out: amb });
  /* somebody nearby, through the sound of the place */
  const clip = (k, v) => { const b = A.stands.one(k); if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = r(0.92, 1.1); g.gain.value = v; s.connect(g); g.connect(amb); s.start(); };
  const BIT = {
    bird: () => { const f = r(2300, 3900), n = 2 + Math.floor(r(0, 4)); for (let i = 0; i < n; i++) far(f * r(0.94, 1.08), 0.07, 0.035, "sine", { dl: i * r(0.09, 0.14), to: f * r(1.05, 1.3) }); },
    gull: () => { for (let i = 0; i < 3; i++) far(1250, 0.26, 0.035, "triangle", { dl: i * 0.34, a: 0.04, to: 840 }); }, cricket: () => { for (let i = 0; i < 6; i++) far(4300, 0.035, 0.022, "sine", { dl: i * 0.055 }); }, dog: () => { [0, 0.24].forEach((d) => far(330, 0.1, 0.05, "sawtooth", { dl: d, to: 190 })); },
    wood: () => { const n = 1 + Math.floor(r(0, 3)); for (let i = 0; i < n; i++) { far(r(250, 330), 0.07, 0.1, "triangle", { dl: i * 0.31, to: 170 }); wind(1100, 2, 0.04, 0.07, { dl: i * 0.31 }); } }, grunt: () => far(r(120, 160), 0.13, 0.055, "sawtooth", { to: 85, a: 0.02 }), anvil: () => { const n = 2 + Math.floor(r(0, 3)); for (let i = 0; i < n; i++) { far(1240, 0.35, 0.05, "triangle", { dl: i * 0.46 }); far(2010, 0.2, 0.025, "triangle", { dl: i * 0.46 }); } },
    cart: () => { for (let i = 0; i < 7; i++) wind(r(170, 260), 1, 0.08, 0.13, { dl: i * 0.2, type: "lowpass" }); }, hoof: () => { for (let i = 0; i < 6; i++) far(i % 2 ? 540 : 460, 0.035, 0.055, "triangle", { dl: i * 0.21 }); }, voice: () => clip("talk", r(0.1, 0.3)), cry: () => clip("shout", r(0.06, 0.16)),
    cup: () => { far(r(1500, 2300), 0.14, 0.05, "triangle"); }, laugh: () => { const f = r(180, 260); for (let i = 0; i < 4; i++) far(f - i * 12, 0.08, 0.035, "sawtooth", { dl: i * 0.13, a: 0.02 }); }, wave: () => wind(420, 0.5, 3, 0.22, { a: 1.1, to: 900 }), rope: () => far(r(190, 240), 0.4, 0.03, "sawtooth", { a: 0.15, to: 150 }), bell: () => { [523, 1046, 1410].forEach((f, i) => far(f, 2.6 - i * 0.7, 0.045 / (i + 1), "sine")); }, drip: () => far(r(1100, 1700), 0.06, 0.05, "sine", { to: 700 }), roar: () => { far(92, 0.9, 0.12, "sawtooth", { to: 58, a: 0.14 }); }, fire: () => wind(r(1800, 3400), 2, 0.03, 0.09), gust: () => wind(300, 0.7, 2.4, 0.14, { a: 0.9, to: 520 }), thunder: () => { wind(110, 0.6, 2.6, 0.5, { a: 0.1, type: "lowpass" }); }, hum: () => far(110, 3.4, 0.05, "sine", { a: 1.2 }), flute: () => { let f = 587; for (let i = 0; i < 5; i++) { far(f, 0.4, 0.03, "sine", { dl: i * 0.36, a: 0.06 }); f *= [1, 1.125, 0.89, 1.2][Math.floor(r(0, 4))]; } },
  };
  const PLACE = {
    ludus: { bed: [300, 0.5, 0.05, 0.1], bits: { wood: 0.55, grunt: 0.22, bird: 0.16, dog: 0.03, voice: 0.12 } }, street: { bed: [480, 0.5, 0.029, 0.2, 0.29], bits: { voice: 0.6, cry: 0.1, cart: 0.06, hoof: 0.07, bird: 0.1, laugh: 0.05, anvil: 0.04, dog: 0.03 } }, forum: { bed: [560, 0.5, 0.044, 0.2, 0.44], bits: { voice: 0.9, cry: 0.22, cup: 0.12, laugh: 0.08, hoof: 0.05 } }, arena: { bed: [420, 0.6, 0.018, 0.35, 0.18], bits: { gust: 0.05, roar: 0.05, wood: 0.12, voice: 0.12, bird: 0.05 } },
    smith: { bed: [240, 0.6, 0.12, 0.12], bits: { anvil: 0.4, fire: 1.4 } }, tavern: { bed: [430, 0.6, 0.037, 0.15, 0.37], bits: { voice: 0.8, cup: 0.5, laugh: 0.25, flute: 0.07 } }, slaves: { bed: [380, 0.5, 0.022, 0.2, 0.22], bits: { voice: 0.45, cry: 0.12, dog: 0.05 } }, villa: { bed: [1500, 0.4, 0.035, 0.1], bits: { bird: 0.4, drip: 0.6, flute: 0.05 } }, port: { bed: [320, 0.4, 0.12, 0.6], bits: { wave: 0.22, gull: 0.2, rope: 0.12, voice: 0.2, cry: 0.05 } },
    curia: { bed: [400, 0.5, 0.018, 0.2, 0.18], bits: { voice: 0.4, bird: 0.06 } }, temple: { bed: [180, 0.5, 0.05, 0.3], bits: { bell: 0.07, hum: 0.16, bird: 0.06, fire: 0.5 } }, road: { bed: [360, 0.4, 0.11, 0.6], bits: { hoof: 0.4, cart: 0.12, bird: 0.14, gust: 0.08 } }, night: { bed: [260, 0.5, 0.04, 0.3], bits: { cricket: 0.7, dog: 0.03, gust: 0.04 } }, rain: { bed: [2300, 0.3, 0.16, 0.2], bits: { thunder: 0.03, drip: 0.5 } }, sea: { bed: [300, 0.4, 0.16, 0.8], bits: { wave: 0.4, gull: 0.1 } }, "": { bed: [300, 0.5, 0, 0], bits: {} },
  };
  A.places = Object.keys(PLACE);
  A.place = (p) => {
    where = PLACE[p] ? p : ""; if (!ac) return; const [f, q, v, , people = 0] = PLACE[where].bed;
    if (!bed) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = "bandpass"; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(amb); s.start(); bed = { b, g }; }
    bed.b.frequency.setTargetAtTime(f, ac.currentTime, 0.5); bed.b.Q.value = q; bed.g.gain.setTargetAtTime(v, ac.currentTime, 0.6); soon = ac.currentTime + 0.8; const b = A.stands.bed(); if (b && !folk) { const s = ac.createBufferSource(); folk = ac.createGain(); folk.gain.value = 0; s.buffer = b; s.loop = true; s.playbackRate.value = 1.04; s.connect(folk); folk.connect(amb); s.start(); } if (folk) folk.gain.setTargetAtTime(people, ac.currentTime, 0.7);
  };
  function world() {
    if (!ac || ac.state !== "running" || (GL.set.amb ?? 0.6) <= 0 || !bed || document.hidden) return; const P = PLACE[where], [, , v, sw] = P.bed, t = ac.currentTime; if (v) bed.g.gain.setTargetAtTime(v * (1 + Math.sin(t * 0.5) * sw), t, 0.5);
    if (t < soon) return; for (const k in P.bits) if (Math.random() < P.bits[k] * 0.26) { try { BIT[k](); } catch { /* audio is optional */ } if (k !== "fire") break; }
  }
  /* ---- music: a lyre and frame drum in an old mode. Each mood has its own root, step and color; heat tightens a fight ---- */
  const MODES = { calm: [0, 2, 3, 5, 7, 9, 10, 12, 14, 15], story: [0, 1, 4, 5, 7, 8, 10, 12, 13, 16], fight: [0, 1, 4, 5, 7, 8, 10, 12, 13, 16], sad: [0, 2, 3, 5, 7, 8, 11, 12, 14, 15], title: [0, 2, 3, 7, 8, 10, 12, 14, 15, 19], triumph: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21], defeat: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15], home: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21] };
  const TUNE = { calm: [146.8, 0.36], story: [130.8, 0.42], fight: [110, 0.21], sad: [110, 0.52], title: [98, 0.3], triumph: [146.8, 0.22], defeat: [98, 0.5], home: [164.8, 0.34] }; let deg = 4, motif = [], heat = 0;
  A.heat = (v) => { heat = v; };
  const pluck = (f, v, at) => { tone(f, 1.5, v, "triangle", { out: mus, at }); tone(f * 2.003, 0.7, v * 0.35, "sine", { out: mus, at }); }, flute = (f, v, at, d) => { tone(f, d, v, "sine", { out: mus, at, a: 0.09 }); tone(f * 2, d * 0.8, v * 0.16, "triangle", { out: mus, at, a: 0.12 }); hiss(f * 2, 6, d * 0.5, v * 0.1, { out: mus, at, a: 0.05 }); };
  /* three men with bronze horns, not quite together */
  const brass = (f, d, v, at) => { for (const [h, q, dt] of [[1, 1, 0], [1.004, 0.6, 0.012], [2, 0.5, 0.006], [3, 0.22, 0.01]]) tone(f * h, d, v * q, "sawtooth", { out: horns(), at: at + dt, a: 0.06 }); };
  let lp = null; const horns = () => { if (!lp) { lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1500; lp.Q.value = 0.6; lp.connect(mus); } return lp; }, boom = (v, at) => { tone(70, 0.5, v, "sine", { to: 38, out: mus, at }); hiss(160, 0.6, 0.16, v * 0.4, { type: "lowpass", out: mus, at }); };
  /* tunes with a shape: steps of the mode, one for every beat, 0 for a rest */
  const SONG = { title: [1, 0, 0, 4, 0, 0, 5, 0, 4, 0, 0, 3, 0, 2, 0, 0, 1, 0, 0, 4, 0, 0, 7, 0, 6, 0, 5, 0, 4, 0, 0, 0], triumph: [1, 0, 1, 3, 4, 0, 4, 0, 6, 0, 5, 4, 6, 0, 0, 0, 7, 0, 6, 5, 4, 0, 6, 0, 5, 0, 4, 3, 1, 0, 0, 0], defeat: [5, 0, 0, 0, 4, 0, 3, 0, 2, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 3, 0, 2, 0, 1, 0, 0, 0, 0, 0, 0, 0] };
  function song(k, root, M, at, sl) {
    const n = bar % 32, turn = Math.floor(bar / 32), d = SONG[k][n], f = d ? root * Math.pow(2, M[d - 1] / 12) : 0; let len = 1; while (len < 7 && !SONG[k][(n + len) % 32]) len++;
    if (k === "title") { if (f && turn % 4 > 0) (turn % 4 === 2 ? (x, l, v) => flute(x * 2, v * 0.7, at, l) : (x, l, v) => brass(x, l, v * 0.5, at))(f, len * sl * 0.95, 0.085); if (n % 8 === 0) boom(0.42, at); if (n % 8 === 5 || (turn % 2 && n % 8 === 6)) boom(0.2, at); if (n % 4 === 0) pluck(root * Math.pow(2, M[[0, 3, 5, 3][(n >> 2) % 4]] / 12) * 2, 0.07, at); }
    if (k === "triumph") { if (f) { brass(f, len * sl * 0.9, 0.055, at); if (turn % 2) brass(f * 1.5, len * sl * 0.9, 0.026, at); } if (n % 4 === 0) boom(0.4, at); if (n % 4 === 2 || n % 16 === 15) boom(0.2, at); if (n % 2) hiss(5600, 1.4, 0.03, 0.05, { out: mus, at }); if (n % 4 === 2) pluck(root * 2 * Math.pow(2, M[(n >> 2) % 5] / 12), 0.07, at); }
    if (k === "defeat") { if (f) flute(f * 2, 0.07, at, len * sl); if (n % 16 === 0) boom(0.34, at); if (n % 16 === 1) boom(0.18, at); if (n % 8 === 4 && turn % 2) pluck(root * Math.pow(2, M[(n >> 2) % 5] / 12), 0.09, at); }
  }
  function tick() {
    if (!ac || ac.state !== "running" || GL.set.music <= 0) return; if (next < ac.currentTime) next = ac.currentTime + 0.1;
    while (next < ac.currentTime + 0.5) {
      const k = TUNE[mood] ? mood : "calm", fight = k === "fight", [root, s0] = TUNE[k], M = MODES[k], sl = fight ? s0 * (1 - heat * 0.16) : s0, b = bar % 16, step = (n) => { deg = Math.max(0, Math.min(9, deg + Math.round(r(-n, n)))); return root * Math.pow(2, M[deg] / 12); };
      /* a phrase of eight notes that is repeated, then bent, so there is something to remember */
      if (bar % 64 === 0) motif = Array.from({ length: 8 }, () => (Math.random() < 0.7 ? step(2.4) : 0));
      const mf = motif[(bar >> (fight ? 0 : 1)) % 8], on = fight || bar % 2 === 0;
      if (SONG[k]) song(k, root, M, next, sl); else if (fight) {
        /* the water organ of your own arena: slow chords, a little out of breath */
        if (A.organ && b % 8 === 0) { const o = [0, 3, 4, 2][Math.floor(bar / 8) % 4]; for (const [j, q] of [[0, 1], [2, 0.7], [4, 0.6]]) { const f = root * 2 * Math.pow(2, M[(o + j) % 10] / 12); tone(f, sl * 7.4, 0.036 * q, "square", { out: horns(), at: next, a: 0.07 }); tone(f * 2.004, sl * 7, 0.03 * q, "sine", { out: mus, at: next, a: 0.09 }); } }
        if (b % 8 === 0 || b % 8 === 3 || b % 8 === 6) tone(74, 0.24, 0.5 + heat * 0.2, "sine", { to: 42, out: mus, at: next }); if (b === 14 || (heat > 0.5 && b % 4 === 2)) tone(110, 0.14, 0.36, "sine", { to: 60, out: mus, at: next }); if (heat > 0.35 && b % 2) hiss(5200, 1.5, 0.03, 0.05 + heat * 0.05, { out: mus, at: next });
        if (mf && Math.floor(bar / 32) % 2) pluck(mf, 0.11, next); else if (Math.random() < 0.26) pluck(step(2), 0.11, next); if (heat > 0.6 && b === 0) { tone(root, 1.6, 0.07, "sawtooth", { out: mus, at: next, a: 0.3 }); tone(root * 1.059, 1.6, 0.04, "sawtooth", { out: mus, at: next, a: 0.5 }); }
      } else if (on) {
        if (Math.floor(bar / 32) % 3 !== 2) { if (mf && Math.random() < 0.85) pluck(mf, 0.15, next); } else if (Math.random() < 0.5) pluck(step(2.4), 0.14, next);
        if (k !== "sad" && b === 8 && Math.random() < 0.5) tone(82, 0.3, 0.16, "sine", { to: 50, out: mus, at: next }); if (b % 8 === 0 && Math.floor(bar / 64) % 2 && Math.random() < 0.75) flute(root * Math.pow(2, M[Math.floor(r(3, 9))] / 12), 0.06, next, sl * 5);
      }
      if (b === 0) { tone(root / 2, 5, 0.12, "triangle", { out: mus, a: 1, at: next }); tone(root * 0.75, 5, 0.06, "sine", { out: mus, a: 1.4, at: next }); } bar++; next += sl;
    }
  }
})(globalThis.GL);
