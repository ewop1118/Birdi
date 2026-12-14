/* Lucky City · audio.js
   Every sound is synthesized with the Web Audio API: no audio files to download.
   The game is fully playable muted; nothing depends on sound. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  let ctx = null, master = null;

  function enabled() { return LC.state && LC.state.settings.sound; }
  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume().catch(() => {}); return ctx; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = LC.state ? LC.state.settings.volume * 0.6 : 0.4;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }

  /** One enveloped oscillator note. */
  function tone(freq, start, dur, opts) {
    opts = opts || {};
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = opts.type || "sine";
    o.frequency.setValueAtTime(freq, start);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, opts.slide), start + dur);
    const peak = opts.vol == null ? 0.25 : opts.vol;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + (opts.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(master);
    o.start(start); o.stop(start + dur + 0.05);
  }
  /** Short filtered noise burst (cards, dice, chips). */
  function noise(start, dur, opts) {
    opts = opts || {};
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = opts.filter || "bandpass"; f.frequency.value = opts.freq || 2000; f.Q.value = opts.q || 1;
    const g = ctx.createGain(); g.gain.value = opts.vol == null ? 0.3 : opts.vol;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(start);
  }

  const SOUNDS = {
    click(t) { tone(880, t, 0.05, { type: "triangle", vol: 0.08 }); },
    hover(t) { tone(1320, t, 0.03, { type: "sine", vol: 0.03 }); },
    chip(t) { noise(t, 0.05, { freq: 3500, q: 4, vol: 0.25 }); tone(2400, t, 0.06, { type: "square", vol: 0.03 }); },
    card(t) { noise(t, 0.07, { freq: 1800, q: 0.8, vol: 0.28 }); },
    flip(t) { noise(t, 0.05, { freq: 2600, q: 1.2, vol: 0.2 }); },
    tick(t) { tone(1600, t, 0.025, { type: "square", vol: 0.035 }); },
    reel(t) { tone(220, t, 0.08, { type: "triangle", vol: 0.12, slide: 140 }); noise(t, 0.04, { freq: 900, vol: 0.12 }); },
    spin(t) { for (let i = 0; i < 6; i++) tone(500 + i * 60, t + i * 0.03, 0.05, { type: "triangle", vol: 0.05 }); },
    dice(t) { for (let i = 0; i < 5; i++) noise(t + i * 0.06 + Math.random() * 0.02, 0.05, { freq: 1200 + Math.random() * 800, q: 2, vol: 0.25 }); },
    ball(t) { for (let i = 0; i < 4; i++) tone(2000 - i * 200, t + i * 0.09, 0.04, { type: "sine", vol: 0.06 }); },
    win(t) { [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.08, 0.22, { type: "triangle", vol: 0.16 })); },
    bigwin(t) {
      [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, t + i * 0.1, 0.3, { type: "triangle", vol: 0.18 }));
      for (let i = 0; i < 10; i++) tone(2000 + Math.random() * 1500, t + 0.2 + i * 0.07, 0.06, { type: "sine", vol: 0.05 });
    },
    lose(t) { tone(330, t, 0.25, { type: "sine", vol: 0.1, slide: 220 }); tone(247, t + 0.18, 0.3, { type: "sine", vol: 0.08, slide: 160 }); },
    push(t) { tone(440, t, 0.15, { type: "sine", vol: 0.08 }); tone(440, t + 0.17, 0.15, { type: "sine", vol: 0.08 }); },
    error(t) { tone(160, t, 0.12, { type: "square", vol: 0.06 }); tone(130, t + 0.1, 0.14, { type: "square", vol: 0.06 }); },
    coin(t) { tone(988, t, 0.08, { type: "square", vol: 0.06 }); tone(1318, t + 0.07, 0.25, { type: "square", vol: 0.06 }); },
    cash(t) { noise(t, 0.08, { freq: 4000, q: 3, vol: 0.2 }); [1318, 1568, 2093].forEach((f, i) => tone(f, t + 0.06 + i * 0.07, 0.2, { type: "triangle", vol: 0.1 })); },
    levelup(t) { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.09, 0.35, { type: "triangle", vol: 0.14 })); },
    achieve(t) { [784, 988, 1318].forEach((f, i) => tone(f, t + i * 0.11, 0.4, { type: "sine", vol: 0.15 })); },
    good(t) { tone(880, t, 0.08, { type: "triangle", vol: 0.1 }); tone(1320, t + 0.06, 0.12, { type: "triangle", vol: 0.1 }); },
    bad(t) { tone(200, t, 0.18, { type: "sawtooth", vol: 0.05, slide: 120 }); },
    count(t) { tone(1760, t, 0.03, { type: "sine", vol: 0.04 }); },
    whoosh(t) { noise(t, 0.25, { filter: "lowpass", freq: 900, vol: 0.15 }); },
    // Plinko peg tap: pitch rises as the ball falls (p = 0..1)
    peg(t, p) { tone(700 + (p || 0) * 900 + Math.random() * 60, t, 0.045, { type: "sine", vol: 0.05 }); },
    slot(t, p) { tone(p > 1 ? 880 : 330, t, 0.2, { type: "triangle", vol: 0.12, slide: p > 1 ? 1320 : 200 }); noise(t, 0.06, { freq: 1500, vol: 0.12 }); },
    thud(t) { noise(t, 0.09, { filter: "lowpass", freq: 500, vol: 0.4 }); tone(90, t, 0.12, { type: "sine", vol: 0.18, slide: 60 }); },
    land(t) { tone(160, t, 0.1, { type: "triangle", vol: 0.12, slide: 110 }); },
    smallwin(t) { tone(1046, t, 0.12, { type: "triangle", vol: 0.12 }); tone(1318, t + 0.07, 0.18, { type: "triangle", vol: 0.12 }); },
    drumroll(t) { for (let i = 0; i < 16; i++) noise(t + i * 0.045, 0.04, { freq: 300 + i * 20, q: 1.5, vol: 0.08 + i * 0.01 }); },
    jackpot(t) {
      // fanfare + bell shower
      [523, 659, 784, 1046, 1318, 1046, 1318, 1568, 2093].forEach((f, i) => tone(f, t + i * 0.11, 0.42, { type: "square", vol: 0.07 }));
      [262, 330, 392, 523].forEach((f) => tone(f, t + 1.0, 1.1, { type: "triangle", vol: 0.12 }));
      for (let i = 0; i < 24; i++) tone(2200 + Math.random() * 2200, t + 0.3 + i * 0.06, 0.08, { type: "sine", vol: 0.05 });
    },
    sweep(t) { noise(t, 0.35, { filter: "highpass", freq: 2500, vol: 0.08 }); },
    serve(t) { [880, 1175].forEach((f, i) => tone(f, t + i * 0.08, 0.16, { type: "sine", vol: 0.1 })); },
    honk(t) { tone(392, t, 0.14, { type: "square", vol: 0.05 }); tone(370, t + 0.16, 0.16, { type: "square", vol: 0.05 }); },
    radio(t) { noise(t, 0.12, { freq: 2200, q: 0.6, vol: 0.12 }); tone(1200, t + 0.12, 0.05, { type: "square", vol: 0.04 }); },
  };

  LC.Audio = {
    play(name, arg) {
      if (!enabled()) return;
      const c = ensure();
      if (!c || !SOUNDS[name]) return;
      try { SOUNDS[name](c.currentTime + 0.01, arg); } catch (e) { /* never let audio break gameplay */ }
    },
    setVolume(v) { if (master) master.gain.value = v * 0.6; },
    /** Browsers only allow audio after a user gesture; call this from the first click. */
    unlock() { if (enabled()) ensure(); },
  };
})(typeof window !== "undefined" ? window : globalThis);
