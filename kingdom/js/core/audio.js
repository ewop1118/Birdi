/* Sovereign · core/audio.js
   All of the game's sound, synthesised in the browser: no audio files are downloaded.
   - Ambience follows the camera: wind over open country and mountains, surf along the coasts,
     rain and storms, birdsong by day (a cuckoo in spring, rooks in autumn and winter) and crickets and owls at night; near a town, the murmur of a
     crowd sized to the town, church bells in cities, a smith's hammer in busy or military places,
     sheep and cattle around villages, gulls and creaking hulls in harbours, sentries' footsteps
     in castles.
   - Interface sounds: soft clicks, page turns for panels, chimes for good and bad news, coins,
     a war drum, a bell for great events.
   - Optional music: a slow, modal melody plucked over a drone, which turns darker at night and in
     war.
   Volumes (master, music, ambience, interface) are saved with the player's preferences. The audio
   context starts on the first click or key press, as browsers require, and is suspended while the
   tab is hidden. Continuous sounds are a handful of filtered noise loops; everything else is
   short, scheduled one-shots, so the cost stays small on a Chromebook. */
import { getPref, setPref } from "../sim/save.js";

const DEF = { master: 0.8, music: 0.3, ambient: 0.7, ui: 0.6, muted: false };
export const audio = {
  vol: { ...DEF, ...(getPref("audio", {}) || {}) },
  ctx: null,
  scene: { town: null, fest: 0, near: 0, size: 0, coastal: 0, sea: 0, forest: 0, height: 40, night: 0, weather: "clear", wind: 0.3, season: 1, war: 0, mode: "map" },
};
let C = null, master, busMusic, busAmb, busUi, noiseBuf;
const loops = {};
const timers = { bird: 2, gull: 4, bell: 20, smith: 6, beast: 8, steps: 3, owl: 15, cricket: 0, cuckoo: 10, crow: 9, hull: 5, voice: 3, jig: 4, music: 1 };
let started = false;

/* ---------- start-up ---------- */
function start() {
  if (started) return;
  started = true;
  try { C = new (window.AudioContext || window.webkitAudioContext)(); } catch { C = null; return; }
  audio.ctx = C;
  master = C.createGain();
  const comp = C.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 4; comp.knee.value = 10;
  // the synth voices are written at modest levels; make-up gain brings the mix to a normal loudness
  const makeup = C.createGain(); makeup.gain.value = 6;
  master.connect(makeup).connect(comp).connect(C.destination);
  // a level meter on the output (used by the automated tests to check loudness)
  audio.meter = C.createAnalyser(); audio.meter.fftSize = 2048; comp.connect(audio.meter);
  busMusic = gain(master); busAmb = gain(master); busUi = gain(master);
  applyVolumes();
  // two seconds of white noise, shared by every noisy sound
  noiseBuf = C.createBuffer(1, C.sampleRate * 2, C.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // continuous beds: wind, surf, rain, crowd (three formant bands), river
  loops.wind = bed("lowpass", 380, 0.7);
  loops.surf = bed("lowpass", 620, 0.8);
  loops.rain = bed("highpass", 1800, 0.5);
  loops.crowdA = bed("bandpass", 380, 1.4);
  loops.crowdB = bed("bandpass", 820, 1.8);
  loops.crowdC = bed("bandpass", 1500, 2.2);
  loops.water = bed("bandpass", 1100, 0.9);
  document.addEventListener("visibilitychange", () => { if (!C) return; if (document.hidden) C.suspend(); else C.resume(); });
}
for (const ev of ["pointerdown", "keydown"]) window.addEventListener(ev, () => { start(); if (C && C.state === "suspended" && !document.hidden) C.resume(); }, { capture: true });

function gain(to, v = 1) { const g = C.createGain(); g.gain.value = v; g.connect(to); return g; }
function bed(type, freq, q) {
  const src = C.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  src.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = C.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = C.createGain(); g.gain.value = 0;
  src.connect(f).connect(g).connect(busAmb);
  src.start(0, Math.random() * 2);
  return { g, f, base: freq, level: 0 };
}
function applyVolumes() {
  if (!C) return;
  const v = audio.vol, m = v.muted ? 0 : v.master;
  master.gain.setTargetAtTime(m, C.currentTime, 0.05);
  busMusic.gain.setTargetAtTime(v.music * 1.4, C.currentTime, 0.05);
  busAmb.gain.setTargetAtTime(v.ambient, C.currentTime, 0.05);
  busUi.gain.setTargetAtTime(v.ui * 2.5, C.currentTime, 0.05);
}
export function setVolume(k, val) {
  audio.vol[k] = val;
  setPref("audio", audio.vol);
  applyVolumes();
}

/* ---------- small synth helpers ---------- */
function env(g, t, a, peak, d, end = 0.0001) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(end, t + a + d);
}
function tone(bus, type, f0, f1, t, dur, peak, opts = {}) {
  const o = C.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * (opts.bend || 1));
  let node = o;
  if (opts.filter) { const f = C.createBiquadFilter(); f.type = opts.filter; f.frequency.value = opts.ff || 1000; f.Q.value = opts.q || 1; node.connect(f); node = f; }
  const g = C.createGain(); node.connect(g); g.connect(bus);
  env(g, t, opts.a || 0.01, peak, dur);
  if (opts.vib) { const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = opts.vib; lg.gain.value = opts.vibAmt || f0 * 0.03; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + 0.1); }
  o.start(t); o.stop(t + (opts.a || 0.01) + dur + 0.05);
}
function burst(bus, type, freq, q, t, dur, peak, a = 0.004) {
  const s = C.createBufferSource(); s.buffer = noiseBuf;
  const f = C.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = C.createGain();
  s.connect(f).connect(g).connect(bus);
  env(g, t, a, peak, dur);
  s.start(t, Math.random() * 1.5); s.stop(t + a + dur + 0.05);
}

/* ---------- ambient one-shots ---------- */
const SFX = {
  bird(t) { // a short phrase of chirps
    const base = 2200 + Math.random() * 2400, n = 2 + ((Math.random() * 5) | 0);
    for (let i = 0; i < n; i++) { const tt = t + i * (0.08 + Math.random() * 0.09); tone(busAmb, "sine", base * (0.9 + Math.random() * 0.3), base * (1.1 + Math.random() * 0.5), tt, 0.05 + Math.random() * 0.07, 0.035); }
  },
  gull(t) {
    for (let i = 0; i < 2 + ((Math.random() * 3) | 0); i++) { const tt = t + i * 0.32; tone(busAmb, "sawtooth", 1250, 820, tt, 0.26, 0.022, { filter: "bandpass", ff: 1500, q: 2, vib: 13, vibAmt: 40 }); }
  },
  jig(t) { // a pipe and tabor somewhere in the square: a bar or two of a dance tune in 6/8
    const scale = [0, 2, 4, 5, 7, 9, 11, 12], root = 523.25 * (Math.random() < 0.5 ? 1 : 0.89);
    let d = Math.floor(Math.random() * 3) + 2;
    const beat = 0.15, bars = 2 + ((Math.random() * 2) | 0);
    for (let i = 0; i < bars * 6; i++) {
      if (i % 6 === 5 && Math.random() < 0.5) continue;
      d = Math.max(0, Math.min(7, d + Math.round((Math.random() - 0.5) * 3)));
      if (i === bars * 6 - 1) d = 0;
      const f = root * Math.pow(2, scale[d] / 12);
      tone(busAmb, "triangle", f, f, t + i * beat, beat * (i % 3 === 0 ? 1.6 : 0.9), 0.03, { a: 0.012, vib: 5.5, vibAmt: f * 0.006 });
      if (i % 3 === 0) burst(busAmb, "bandpass", 180, 1.2, t + i * beat, 0.09, i % 6 === 0 ? 0.09 : 0.05);
    }
  },
  bell(t, n = 3) { // inharmonic church-bell partials
    const f = 196 + Math.random() * 60;
    for (let k = 0; k < n; k++) for (const [r, a] of [[1, 0.05], [2, 0.03], [2.4, 0.02], [3, 0.015], [4.2, 0.01]]) tone(busAmb, "sine", f * r, f * r, t + k * 1.6, 3.2, a, { a: 0.005 });
  },
  smith(t) { // a few hammer strokes on the anvil
    const n = 3 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) { const tt = t + i * 0.42 + Math.random() * 0.05; burst(busAmb, "bandpass", 2600, 3, tt, 0.06, 0.05); tone(busAmb, "triangle", 1720, 1700, tt, 0.35, 0.018); }
  },
  sheep(t) { tone(busAmb, "sawtooth", 430, 400, t, 0.55, 0.02, { filter: "bandpass", ff: 1100, q: 1.5, vib: 7, vibAmt: 25, a: 0.05 }); },
  cow(t) { tone(busAmb, "sawtooth", 130, 104, t, 1.3, 0.035, { filter: "lowpass", ff: 520, q: 2, a: 0.15 }); },
  steps(t) { for (let i = 0; i < 6; i++) burst(busAmb, "lowpass", 600, 1, t + i * 0.45, 0.05, 0.03); burst(busAmb, "highpass", 5000, 1, t + 0.2, 0.08, 0.008); },
  owl(t) { tone(busAmb, "sine", 410, 380, t, 0.35, 0.03, { a: 0.06 }); tone(busAmb, "sine", 400, 360, t + 0.55, 0.6, 0.03, { a: 0.06 }); },
  cuckoo(t) { // the spring call from a far wood: a falling third, twice
    for (let i = 0; i < 2; i++) { tone(busAmb, "sine", 690, 680, t + i * 0.9, 0.28, 0.022, { a: 0.03 }); tone(busAmb, "sine", 555, 545, t + i * 0.9 + 0.34, 0.42, 0.022, { a: 0.03 }); }
  },
  crow(t) { // a rook cawing over the winter fields
    const n = 2 + ((Math.random() * 2) | 0);
    for (let i = 0; i < n; i++) tone(busAmb, "sawtooth", 620, 520, t + i * 0.38, 0.22, 0.014, { filter: "bandpass", ff: 1300, q: 2.5, a: 0.01 });
  },
  cricket(t) { for (let i = 0; i < 3; i++) tone(busAmb, "sine", 4600, 4600, t + i * 0.06, 0.03, 0.008); },
  hull(t) { tone(busAmb, "sine", 150, 120, t, 0.35, 0.03, { a: 0.02 }); tone(busAmb, "triangle", 230, 190, t + 0.4, 0.5, 0.012, { a: 0.1 }); },
  voice(t) { // a distant shout or laugh in the crowd
    const f = 160 + Math.random() * 140;
    tone(busAmb, "sawtooth", f, f * (0.8 + Math.random() * 0.5), t, 0.25 + Math.random() * 0.3, 0.008, { filter: "bandpass", ff: 900, q: 3, a: 0.04 });
  },
};

/* ---------- interface sounds ---------- */
const UI = {
  click(t) { burst(busUi, "bandpass", 2400, 4, t, 0.03, 0.06, 0.002); },
  tab(t) { burst(busUi, "bandpass", 1800, 3, t, 0.04, 0.05, 0.002); },
  open(t) { burst(busUi, "bandpass", 900, 0.8, t, 0.22, 0.05, 0.04); burst(busUi, "highpass", 3000, 0.7, t + 0.05, 0.12, 0.02, 0.03); }, // a page turned
  close(t) { burst(busUi, "bandpass", 700, 0.8, t, 0.14, 0.04, 0.02); },
  good(t) { tone(busUi, "triangle", 660, 660, t, 0.35, 0.05); tone(busUi, "triangle", 990, 990, t + 0.1, 0.45, 0.04); },
  bad(t) { tone(busUi, "triangle", 330, 330, t, 0.45, 0.06); tone(busUi, "triangle", 311, 311, t + 0.15, 0.6, 0.05); },
  info(t) { tone(busUi, "sine", 880, 880, t, 0.3, 0.035); },
  coin(t) { for (let i = 0; i < 3; i++) tone(busUi, "square", 2400 + i * 300, 2400 + i * 300, t + i * 0.05, 0.08, 0.012, { filter: "highpass", ff: 1500 }); },
  drum(t) { for (let i = 0; i < 3; i++) { tone(busUi, "sine", 90, 50, t + i * 0.28, 0.4, 0.2); burst(busUi, "lowpass", 300, 1, t + i * 0.28, 0.12, 0.08); } },
  bell(t) { SFX.bell.call(null, t, 2); },
  built(t) { // three knocks of the mason's mallet, then a bright chime
    for (let i = 0; i < 3; i++) { burst(busUi, "bandpass", 700, 2, t + i * 0.13, 0.06, 0.07, 0.002); tone(busUi, "sine", 180, 120, t + i * 0.13, 0.08, 0.05); }
    tone(busUi, "triangle", 784, 784, t + 0.45, 0.4, 0.04); tone(busUi, "triangle", 1175, 1175, t + 0.55, 0.55, 0.03);
  },
  order(t) { tone(busUi, "sine", 140, 90, t, 0.14, 0.09); burst(busUi, "bandpass", 1400, 1.5, t + 0.02, 0.1, 0.04, 0.01); tone(busUi, "triangle", 587, 587, t + 0.06, 0.2, 0.025); },
  fanfare(t) { [523, 659, 784, 1046].forEach((f, i) => tone(busUi, "sawtooth", f, f, t + i * 0.16, i === 3 ? 0.9 : 0.22, 0.03, { filter: "lowpass", ff: 2200 })); },
};
let lastUi = 0;
export function sfx(name) {
  if (!C || audio.vol.muted) return;
  const t = C.currentTime;
  if (t - lastUi < 0.03 && (name === "click" || name === "tab")) return;
  lastUi = t;
  const f = UI[name] || SFX[name];
  if (f) f(t + 0.01);
}

/* ---------- music ---------- */
// modes as semitone steps from the tonic
const MODES = { dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], mixo: [0, 2, 4, 5, 7, 9, 10], phryg: [0, 1, 3, 5, 7, 8, 10] };
const mus = { deg: 0, bar: 0, drone: null, mode: "dorian", root: 146.83 };
function pluck(f, t, dur, peak) {
  // a lute-like pluck: bright attack that darkens quickly
  const o = C.createOscillator(); o.type = "sawtooth"; o.frequency.value = f;
  const o2 = C.createOscillator(); o2.type = "triangle"; o2.frequency.value = f * 2.002;
  const fl = C.createBiquadFilter(); fl.type = "lowpass"; fl.Q.value = 1;
  fl.frequency.setValueAtTime(f * 7, t); fl.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.35);
  const g = C.createGain(), g2 = C.createGain(); g2.gain.value = 0.25;
  o.connect(fl); o2.connect(g2).connect(fl); fl.connect(g).connect(busMusic);
  env(g, t, 0.006, peak, dur);
  o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
}
function musicStep() {
  const sc = audio.scene;
  const want = sc.war ? "phryg" : sc.night > 0.5 ? "aeolian" : audio.scene.town ? "mixo" : "dorian";
  if (want !== mus.mode && mus.bar % 4 === 0) mus.mode = want;
  const steps = MODES[mus.mode], t = C.currentTime + 0.05;
  const beat = sc.night > 0.5 ? 0.72 : 0.56;
  // drone on the tonic and fifth, renewed every phrase
  if (mus.bar % 4 === 0) {
    for (const r of [1, 1.5]) tone(busMusic, "sine", mus.root / 2 * r, mus.root / 2 * r, t, beat * 16, 0.035, { a: 1.2 });
  }
  // an eight-note phrase: a random walk that leans home at the end of every fourth bar
  for (let i = 0; i < 8; i++) {
    if (Math.random() < 0.22 && i % 2) continue; // breathe
    const home = mus.bar % 4 === 3 && i >= 6;
    mus.deg += home ? -Math.sign(mus.deg) * Math.min(Math.abs(mus.deg), 2) : Math.round((Math.random() - 0.5) * 3.2);
    mus.deg = Math.max(-3, Math.min(9, mus.deg));
    const oct = Math.floor(mus.deg / 7), st = steps[((mus.deg % 7) + 7) % 7] + oct * 12;
    const f = mus.root * Math.pow(2, st / 12);
    const len = i === 7 || (home && i === 6) ? beat * 2 : beat;
    pluck(f, t + i * beat, len * 1.6, 0.05);
    if (i % 4 === 0) pluck(f / 2, t + i * beat, beat * 3, 0.03); // a bass string under the strong beats
  }
  if (sc.war && mus.bar % 2 === 0) for (let i = 0; i < 4; i++) tone(busMusic, "sine", 80, 48, t + i * beat * 2, 0.4, 0.09);
  mus.bar++;
  return beat * 8 + (mus.bar % 4 === 0 ? beat * 2 : 0);
}

/* ---------- per-frame update ---------- */
let acc = 0;
export function updateAudio(dt) {
  if (!C || C.state !== "running") return;
  acc += dt;
  if (acc < 0.1) return;
  const step = acc; acc = 0;
  const s = audio.scene, now = C.currentTime, map = s.mode === "map";
  const day = 1 - s.night, far = Math.min(1, Math.max(0, (s.height - 20) / 90));
  const storm = s.weather === "storm" ? 1 : 0, wet = s.weather === "rain" || storm ? 1 : 0;
  const townAmt = s.town ? Math.max(0, 1 - s.near / 7) * (1 - far) : 0;
  const fest = s.fest ? 1 : 0; // a feast fills the streets day and night
  const lvl = {
    wind: 0.03 + far * 0.05 + s.wind * 0.04 + storm * 0.045 + (s.weather === "snow" ? 0.03 : 0),
    surf: s.sea * (0.09 - far * 0.05),
    rain: wet * (0.04 + storm * 0.03),
    crowdA: townAmt * s.size * (0.4 + Math.max(day, fest * 0.8) * 0.6) * 0.07 * (1 + fest * 0.7),
    crowdB: townAmt * s.size * (0.3 + Math.max(day, fest * 0.8) * 0.7) * 0.035 * (1 + fest * 0.9),
    crowdC: townAmt * s.size * day * 0.012,
    water: (s.river || 0) * 0.03 * (1 - far),
  };
  for (const k in loops) {
    const L = loops[k];
    // a slow swell: waves for the surf, gusts for the wind, a living murmur for crowds
    const mod = k === "surf" ? 0.55 + 0.45 * Math.sin(now * 0.9 + Math.sin(now * 0.23) * 2) : k === "wind" ? 0.65 + 0.35 * Math.sin(now * 0.31 + Math.sin(now * 0.07) * 3) : k.startsWith("crowd") ? 0.75 + Math.random() * 0.25 : 1;
    L.g.gain.setTargetAtTime(Math.max(0, (lvl[k] || 0) * mod), now, k.startsWith("crowd") ? 0.15 : 0.6);
    if (k === "wind") L.f.frequency.setTargetAtTime(L.base * (0.7 + 0.6 * mod) * (1 + storm * 0.5), now, 0.8);
    if (k === "surf") L.f.frequency.setTargetAtTime(L.base * (0.6 + 0.6 * mod), now, 0.5);
  }
  // one-shots on their own clocks, each scaled by where the camera is
  const T = timers, at = now + 0.05;
  const rural = (1 - s.sea * 0.5) * (1 - far) * (wet ? 0.25 : 1);
  for (const k in T) T[k] -= step;
  if (map || s.mode === "city") {
    if (T.bird <= 0) { T.bird = 1.5 + Math.random() * 5; if (day > 0.5 && Math.random() < rural * (s.season === 3 ? 0.3 : 1)) SFX.bird(at); }
    if (T.cricket <= 0) { T.cricket = 0.6 + Math.random() * 0.8; if (s.night > 0.6 && s.season !== 3 && !wet && Math.random() < rural) SFX.cricket(at); }
    if (T.cuckoo <= 0) { T.cuckoo = 14 + Math.random() * 22; if (s.season === 0 && day > 0.5 && s.forest > 0.1 && Math.random() < rural) SFX.cuckoo(at); }
    if (T.crow <= 0) { T.crow = 9 + Math.random() * 16; if ((s.season === 3 || s.season === 2) && day > 0.4 && Math.random() < rural * 0.7) SFX.crow(at); }
    if (T.owl <= 0) { T.owl = 12 + Math.random() * 20; if (s.night > 0.7 && s.forest > 0.2 && Math.random() < 0.6) SFX.owl(at); }
    if (T.gull <= 0) { T.gull = 4 + Math.random() * 9; if (day > 0.4 && s.sea > 0.15 && (s.coastal || Math.random() < 0.3) && Math.random() < (1 - far)) SFX.gull(at); }
    if (T.hull <= 0) { T.hull = 5 + Math.random() * 8; if (s.coastal && townAmt > 0.3) SFX.hull(at); }
    if (T.bell <= 0) { T.bell = 40 + Math.random() * 70; if (townAmt > 0.3 && s.town !== "village" && Math.random() < 0.7) SFX.bell(at, 2 + ((Math.random() * 3) | 0)); }
    if (T.smith <= 0) { T.smith = 7 + Math.random() * 12; if (townAmt > 0.3 && day > 0.5 && (s.town === "castle" || s.size > 0.5 || s.smithy)) SFX.smith(at); }
    if (T.beast <= 0) { T.beast = 6 + Math.random() * 12; if (day > 0.3 && s.town === "village" && townAmt > 0.2) (Math.random() < 0.6 ? SFX.sheep : SFX.cow)(at); }
    if (T.steps <= 0) { T.steps = 8 + Math.random() * 10; if (s.town === "castle" && townAmt > 0.4) SFX.steps(at); }
    if (T.jig <= 0) { T.jig = 3 + Math.random() * 5; if (fest && townAmt > 0.25) SFX.jig(at); }
    if (T.voice <= 0) { T.voice = 0.8 + Math.random() * 2.5; if (townAmt * s.size * day > 0.25) SFX.voice(at); }
  }
  if (T.music <= 0) { T.music = audio.vol.music > 0.01 && !audio.vol.muted ? musicStep() : 2; }
}
