/* Birdi · components/audio.js
   Original chiptune sound effects generated live with Web Audio. No sound files. */
window.B = window.B || {};
{
  let AC = null, noise = null;
  let muted = B.db.settings.get("muted");   // sounds start off; the mute button remembers your choice

  function ctx() {
    if (!AC) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try { AC = new C(); } catch (e) { return null; }
    }
    if (AC.state === "suspended") AC.resume().catch(() => {});
    return AC;
  }
  function tone(freq, at, dur, type = "square", vol = 0.05, slide = 0) {
    if (muted) return;
    const a = ctx(); if (!a) return;
    const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.03);
  }
  // Filtered white noise: crowd roar, splash, fireworks.
  function hiss(at, dur, vol = 0.05, freq = 900, q = 0.7) {
    if (muted) return;
    const a = ctx(); if (!a) return;
    if (!noise) {
      noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = a.currentTime + at, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noise; s.loop = true;
    f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.15, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(a.destination);
    s.start(t); s.stop(t + dur + 0.05);
  }
  const arp = (notes, step, dur, type, vol) => notes.forEach((f, i) => tone(f, i * step, dur, type, vol));

  const SFX = {
    broad: () => arp([523, 659], 0.07, 0.09),
    medium: () => arp([523, 659, 784], 0.07, 0.1),
    niche: () => arp([523, 659, 784, 1047, 1319], 0.06, 0.12),
    legend: () => arp([523, 659, 784, 1047, 1319, 1568, 2093], 0.06, 0.13),
    snap: () => { tone(180, 0, 0.06, "square", 0.07); tone(90, 0.02, 0.1, "triangle", 0.08); },
    hike: () => { tone(392, 0, 0.08, "square", 0.04); tone(392, 0.12, 0.08, "square", 0.04); },
    miss: () => tone(330, 0, 0.3, "sawtooth", 0.04, -200),
    aww: () => { tone(440, 0, 0.7, "triangle", 0.05, -190); tone(330, 0.05, 0.7, "triangle", 0.04, -140); hiss(0, 0.8, 0.025, 500, 0.6); },
    cheer: () => { hiss(0, 1.3, 0.06, 1100, 0.5); arp([659, 784, 1047], 0.09, 0.12, "square", 0.035); },
    roar: () => { hiss(0, 2.2, 0.08, 900, 0.4); hiss(0.2, 1.8, 0.04, 2200, 0.8); },
    whistle: () => { tone(1760, 0.1, 0.1, "triangle", 0.07); tone(1760, 0.24, 0.22, "triangle", 0.07); },
    chains: () => { for (let i = 0; i < 5; i++) tone(1600 + i * 90, i * 0.05, 0.04, "square", 0.025); },
    swish: () => { tone(900, 0, 0.18, "triangle", 0.06, 500); hiss(0, 0.2, 0.03, 3000, 1); },
    clank: () => { tone(220, 0, 0.18, "square", 0.05); tone(233, 0, 0.18, "square", 0.04); },
    crack: () => { tone(1400, 0, 0.04, "square", 0.08); tone(700, 0.04, 0.12, "triangle", 0.06, -300); },
    kick: () => { tone(120, 0, 0.08, "square", 0.08); hiss(0, 0.08, 0.05, 1500, 1); },
    splash: () => { hiss(0, 0.6, 0.07, 700, 0.5); tone(500, 0, 0.35, "sawtooth", 0.02, -380); },
    dribble: () => tone(150, 0, 0.05, "triangle", 0.06, -30),
    clack: () => { tone(1100, 0, 0.03, "square", 0.05); tone(760, 0.03, 0.05, "square", 0.04); },
    thud: () => { tone(110, 0, 0.12, "triangle", 0.08, -40); },
    pop: () => { hiss(0, 0.35, 0.05, 2600, 1.2); tone(1200 + Math.random() * 600, 0, 0.12, "triangle", 0.03, -400); },
    tick: () => tone(1500, 0, 0.03, "square", 0.04),
    tock: () => tone(900, 0, 0.05, "square", 0.05),
    buzzer: () => { tone(160, 0, 0.5, "sawtooth", 0.06); tone(165, 0, 0.5, "square", 0.04); },
    win: () => arp([523, 523, 523, 659, 784, 659, 784, 1047], 0.12, 0.14, "square", 0.05),
    good: () => arp([392, 523, 659, 784], 0.1, 0.14, "triangle", 0.07),
    lose: () => arp([392, 349, 330, 262], 0.18, 0.22, "triangle", 0.07),
    jingle: () => {
      // Original sleigh-bell flourish for the Christmas theme.
      [1319, 1568, 1319, 1175, 1319, 1568, 1760].forEach((f, i) => { tone(f, i * 0.11, 0.1, "triangle", 0.05); tone(f * 2, i * 0.11, 0.05, "square", 0.012); });
      for (let i = 0; i < 10; i++) hiss(i * 0.08, 0.06, 0.02, 7000, 2);
    },
    spooky: () => {
      // Original minor-key organ sting for the Halloween theme.
      [294, 349, 415, 392, 330, 262].forEach((f, i) => { tone(f, i * 0.14, 0.18, "triangle", 0.06); tone(f / 2, i * 0.14, 0.18, "sawtooth", 0.015); });
      tone(523, 0.9, 0.6, "sine", 0.04, -260);
    },
    neon: () => arp([440, 554, 659, 880, 1109, 1319], 0.08, 0.16, "sawtooth", 0.03),
    badge: () => arp([784, 988, 1175, 1568], 0.08, 0.14, "square", 0.04),
    click: () => tone(660, 0, 0.03, "square", 0.03),
  };

  // Phone haptics for the moments that matter. They follow the sound switch, so "sound off" means quiet.
  const BUZZ = { miss: [70], buzzer: [120], niche: [25, 40, 25], legend: [30, 40, 30, 40, 90], badge: [20, 30, 20] };
  function buzz(name) {
    if (muted || !BUZZ[name] || typeof navigator === "undefined" || !navigator.vibrate) return;
    try { navigator.vibrate(BUZZ[name]); } catch (e) { /* not allowed yet: ignore */ }
  }

  B.sfx = {
    play(name) { try { (SFX[name] || (() => {}))(); buzz(name); } catch (e) { /* audio errors never break the game */ } },
    unlock: ctx,
    get muted() { return muted; },
    set muted(v) { muted = !!v; B.db.settings.set("muted", muted); },
  };
}
