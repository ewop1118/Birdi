/* Gladiator · core/audio.js: every sound is synthesised, so there is nothing to download. */
(function (GL) {
  "use strict";
  const A = (GL.Audio = {}); let ac, master, mus, sfx, noise, crowdG, crowdF, mood = "", next = 0, bar = 0;
  A.start = () => {
    if (ac) { if (ac.state === "suspended") ac.resume(); return; }
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return;
    try { ac = new C(); } catch { return; }
    master = ac.createDynamicsCompressor(); master.connect(ac.destination); sfx = ac.createGain(); mus = ac.createGain(); sfx.connect(master); mus.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; crowdF = ac.createBiquadFilter(); crowdF.type = "bandpass"; crowdF.frequency.value = 520; crowdF.Q.value = 0.6; crowdG = ac.createGain(); crowdG.gain.value = 0; s.connect(crowdF); crowdF.connect(crowdG); crowdG.connect(sfx); s.start();
    A.vol(); setInterval(tick, 200);
  };
  A.vol = () => { if (!ac) return; sfx.gain.value = GL.set.sfx; mus.gain.value = GL.set.music * 0.5; };
  const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const tone = (f, d, v, type = "sine", o = {}) => { const t = (o.at || ac.currentTime) + (o.dl || 0), s = ac.createOscillator(), g = ac.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d); env(g, t, o.a || 0.004, d, v); s.connect(g); g.connect(o.out || sfx); s.start(t); s.stop(t + d + 0.1); };
  const hiss = (f, q, d, v, o = {}) => { const t = ac.currentTime + (o.dl || 0), s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = o.type || "bandpass"; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); b.Q.value = q; env(g, t, o.a || 0.003, d, v); s.connect(b); b.connect(g); g.connect(sfx); s.start(t, Math.random()); s.stop(t + d + 0.1); };
  const r = (a, b) => a + Math.random() * (b - a);
  const FX = {
    swing: () => hiss(900, 1.4, 0.14, 0.16, { to: 2600, a: 0.05 }), heavy: () => hiss(500, 1.2, 0.26, 0.26, { to: 1700, a: 0.09 }),
    clang: () => { const k = r(0.9, 1.15); [1180, 1870, 2790, 3960].forEach((f, i) => tone(f * k, 0.32 - i * 0.05, 0.13 / (i + 1), "triangle")); hiss(4200, 1, 0.06, 0.25); }, parry: () => { [1560, 2340, 3480, 5210].forEach((f, i) => tone(f, 0.7 - i * 0.1, 0.15 / (i + 1), "triangle")); hiss(6000, 1, 0.09, 0.35); },
    thud: () => { tone(150, 0.16, 0.5, "sine", { to: 55 }); hiss(300, 0.8, 0.1, 0.35, { type: "lowpass" }); }, wood: () => { tone(280, 0.09, 0.3, "triangle", { to: 170 }); hiss(1100, 2, 0.05, 0.2); }, cut: () => { hiss(2300, 0.8, 0.12, 0.3, { to: 700 }); tone(120, 0.12, 0.35, "sine", { to: 60 }); }, crit: () => { FX.cut(); tone(70, 0.36, 0.7, "sine", { to: 34 }); hiss(1700, 0.6, 0.2, 0.36, { to: 350 }); },
    crash: () => { FX.clang(); FX.thud(); }, net: () => hiss(1500, 0.7, 0.34, 0.24, { to: 500, a: 0.1 }), dodge: () => hiss(420, 0.7, 0.2, 0.22, { type: "lowpass" }), step: () => hiss(240, 0.7, 0.05, 0.05, { type: "lowpass" }), down: () => { tone(90, 0.5, 0.7, "sine", { to: 30 }); hiss(200, 0.5, 0.4, 0.5, { type: "lowpass" }); }, roar: () => { tone(95, 0.7, 0.4, "sawtooth", { to: 60, a: 0.1 }); hiss(260, 0.8, 0.7, 0.4, { a: 0.1 }); },
    click: () => { tone(620, 0.05, 0.09, "triangle"); hiss(2600, 2, 0.03, 0.06); }, open: () => { hiss(700, 0.8, 0.14, 0.1, { to: 1500, a: 0.03 }); }, coin: () => { [0, 0.06, 0.13].forEach((d, i) => tone(2300 + i * 360, 0.18, 0.1, "triangle", { dl: d })); }, bad: () => tone(170, 0.3, 0.2, "triangle", { to: 110 }), anvil: () => { [900, 1810, 2730].forEach((f, i) => tone(f, 0.6, 0.14 / (i + 1), "triangle")); },
    horn: () => { [[147, 0], [220, 0.28], [294, 0.56], [220, 0.98], [294, 1.2]].forEach(([f, d]) => { [1, 2, 3].forEach((h) => tone(f * h, 0.42, 0.13 / h, "sawtooth", { dl: d, a: 0.05 })); }); }, win: () => { [[196, 0], [247, 0.18], [294, 0.36], [392, 0.54]].forEach(([f, d], i) => { [1, 2, 3].forEach((h) => tone(f * h, i === 3 ? 1.2 : 0.24, 0.12 / h, "sawtooth", { dl: d, a: 0.03 })); }); }, lose: () => { [[196, 0], [185, 0.4], [147, 0.8]].forEach(([f, d]) => tone(f, 0.7, 0.25, "triangle", { dl: d, a: 0.08 })); }, level: () => { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5, 0.13, "triangle", { dl: i * 0.09 })); }, drum: () => { tone(82, 0.3, 0.6, "sine", { to: 44 }); hiss(180, 0.6, 0.1, 0.25, { type: "lowpass" }); },
    cheer: () => { hiss(800, 0.5, 1.7, 0.4, { a: 0.3, to: 1100 }); hiss(1500, 0.7, 1.2, 0.2, { a: 0.35 }); }, boo: () => { hiss(300, 0.8, 1.2, 0.36, { a: 0.3, to: 220 }); tone(140, 1, 0.1, "sawtooth", { a: 0.3, to: 105 }); }, gasp: () => hiss(1300, 0.6, 0.4, 0.2, { a: 0.14, to: 600 }),
  };
  A.play = (n) => { if (ac && GL.set.sfx > 0 && FX[n]) try { FX[n](); } catch { /* audio is optional */ } };
  A.crowd = (v) => { if (ac) { crowdG.gain.setTargetAtTime(v * 0.34, ac.currentTime, 0.25); crowdF.frequency.setTargetAtTime(420 + v * 520, ac.currentTime, 0.3); } };
  A.mood = (m) => { mood = m; };
  /* a wandering lyre and frame drum in an old mode */
  const MODE = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16];
  let deg = 4; const pluck = (f, v, at) => { tone(f, 1.5, v, "triangle", { out: mus, at }); tone(f * 2.003, 0.7, v * 0.35, "sine", { out: mus, at }); };
  function tick() {
    if (!ac || ac.state !== "running" || GL.set.music <= 0) return; if (next < ac.currentTime) next = ac.currentTime + 0.1;
    while (next < ac.currentTime + 0.5) {
      const fight = mood === "fight", sl = fight ? 0.21 : 0.36, root = fight ? 110 : 146.8;
      if (fight) { if (bar % 8 === 0 || bar % 8 === 3 || bar % 8 === 6) tone(74, 0.24, 0.55, "sine", { to: 42, out: mus, at: next }); if (bar % 16 === 14) tone(110, 0.14, 0.4, "sine", { to: 60, out: mus, at: next }); if (Math.random() < 0.32) { deg = Math.max(0, Math.min(9, deg + Math.round(r(-2, 2)))); pluck(root * Math.pow(2, MODE[deg] / 12), 0.12, next); } } else if (bar % 2 === 0 ? Math.random() < 0.62 : Math.random() < 0.24) { deg = Math.max(0, Math.min(9, deg + Math.round(r(-2.4, 2.4)))); pluck(root * Math.pow(2, MODE[deg] / 12), 0.17, next); }
      if (bar % 16 === 0) { tone(root / 2, 5, 0.12, "triangle", { out: mus, a: 1, at: next }); tone(root * 0.75, 5, 0.06, "sine", { out: mus, a: 1.4, at: next }); } bar++; next += sl;
    }
  }
})(globalThis.GL);
