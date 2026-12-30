// Every sound is made here in code. Nothing is downloaded.
const chords = [
  // A slow minor turn for the bar piano: bass note, then the right hand.
  [110, [261.6, 329.6, 392, 493.9]],
  [146.8, [261.6, 349.2, 440, 523.3]],
  [98, [246.9, 349.2, 392, 587.3]],
  [130.8, [246.9, 329.6, 392, 493.9]],
];
// Last Ferry, an original six-eight miniature for the south works.
// Each measure holds one low string and six spaces for struck glass.
// The first four measures pose a question. Kit's fate changes the reply.
const lastFerry = {
  opening: [
    [41, 0, 65, 68, 72, 0, 63], [36, 67, 0, 0, 60, 62, 0],
    [37, 0, 68, 0, 75, 72, 0], [34, 65, 0, 61, 0, 0, 0]
  ],
  pending: [
    [41, 0, 60, 0, 68, 67, 0], [39, 63, 0, 0, 0, 58, 0],
    [37, 65, 0, 63, 60, 0, 56], [36, 59, 0, 0, 0, 0, 0]
  ],
  fire: [
    [44, 72, 0, 75, 79, 0, 77], [39, 70, 0, 67, 0, 0, 63],
    [37, 68, 0, 72, 65, 0, 63], [41, 60, 0, 0, 65, 0, 0]
  ],
  press: [
    [35, 0, 71, 70, 0, 65, 0], [36, 60, 0, 66, 0, 59, 0],
    [32, 63, 0, 0, 61, 0, 55], [36, 0, 56, 55, 0, 0, 0]
  ]
};
const sound = {
  place: "",
  walkers: new WeakMap(),
  start() {
    if (!this.ctx) this.build();
    this.ctx.resume();
    this.master.gain.value = muted ? 0 : 1;
  },
  build() {
    const c = (this.ctx = new (
        window.AudioContext || window.webkitAudioContext
      )()),
      noise = (this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate)),
      v = noise.getChannelData(0);
    for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
    // Screams, pounces and heartbeats can land together. Keep them from clipping.
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -12;
    limit.ratio.value = 8;
    this.master = c.createGain();
    this.master.connect(limit).connect(c.destination);
    const bed = (gain, to = this.master) => {
      const g = c.createGain();
      g.gain.value = gain;
      g.connect(to);
      return g;
    };
    const loop = (type, hz, q, to, rate = 1) => {
      const s = c.createBufferSource(),
        f = c.createBiquadFilter();
      s.buffer = noise;
      s.loop = true;
      s.playbackRate.value = rate;
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      s.connect(f).connect(to);
      s.start(0, Math.random() * 3);
      return f;
    };
    const drift = (param, depth, hz) => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.frequency.value = hz;
      g.gain.value = depth;
      o.connect(g).connect(param);
      o.start();
    };
    // Street: wind that swells, a thin whistle and a low town hum.
    this.city = bed(0);
    this.shower = bed(0);
    loop("bandpass", 2650, .68, this.shower, .88);
    this.yard = bed(0);
    const gusts = bed(0.9, this.city);
    drift(loop("lowpass", 420, 0.5, gusts).frequency, 170, 0.07);
    drift(gusts.gain, 0.32, 0.11);
    const whistle = bed(0.16, this.city);
    drift(loop("bandpass", 760, 9, whistle).frequency, 210, 0.05);
    drift(whistle.gain, 0.13, 0.083);
    for (let hz of [55, 82.7]) {
      const o = c.createOscillator();
      o.type = "triangle";
      o.frequency.value = hz;
      o.connect(bed(0.16, this.city));
      o.start();
    }
    // Bar: a murmur of voices under the piano.
    this.bar = bed(0);
    const crowd = bed(0.2, this.bar);
    loop("bandpass", 380, 1.3, crowd, 0.6);
    loop("bandpass", 720, 2, crowd, 0.42);
    drift(crowd.gain, 0.08, 0.31);
    this.music = bed(0.9, this.bar);
    // Flat: the same tune through the floorboards, and a clock.
    this.flat = bed(0);
    const muffle = c.createBiquadFilter();
    muffle.frequency.value = 330;
    muffle.connect(this.flat);
    this.below = bed(0.55, muffle);
  },
  // Called each frame. Fades between places and schedules slow events.
  update() {
    const c = this.ctx;
    if (!c || c.state !== "running") return;
    this.master.gain.value=muted?0:1;
    this.waterfront();
    if(typeof feedScenes!=="undefined"&&feedScenes.active){this.city.gain.value=.009;this.bar.gain.value=0;return;}
    const place =
      mode === "play" ? "street" : !story ? "" : indoors() ? story.room : "street";
    const silent = place === "flat" && story?.ch === 3;
    if (place + silent !== this.place) {
      this.place = place + silent;
      const t = c.currentTime;
      this.bar.gain.setTargetAtTime(place === "bar" ? 0.85 : 0, t, 0.5);
      this.flat.gain.setTargetAtTime(
        place === "flat" && !silent ? 0.95 : 0,
        t,
        0.5,
      );
      this.nextBar = t + 0.3;
      this.nextTick = t + 1;
      this.nextFar = t + 9 + Math.random() * 10;
      this.nextNight = t + 7 + Math.random() * 9;
    }
    const now = c.currentTime;
    if (silent || !place) return;
    if (place !== "street" && now > this.nextBar - 0.3) this.phrase(place);
    if (place === "flat" && now > this.nextTick - 0.1) {
      this.puff(3100, 0.022, 0.028, this.nextTick, 9);
      this.nextTick += 1;
    }
    if (place === "street" && now > this.nextFar) {
      this.nextFar = now + 24 + Math.random() * 28;
      Math.random() < 0.6 ? this.foghorn() : this.bell();
    }
    if (place === "street" && nightStreet() && now > this.nextNight) {
      this.nextNight = now + 19 + Math.random() * 21;
      if (!muted && Math.abs(this.nextFar - now) > 3) {
        const pick = Math.floor(Math.random() * 4);
        this.lastNight = pick === this.lastNight ? (pick + 1) % 4 : pick;
        this.nightSound(this.lastNight);
      }
    }
  },
  // Keep the score under the heartbeat. Only schedule the current beat,
  // so coming back from a pause cannot play a backlog of notes.
  waterfront() {
    const t = this.ctx.currentTime;
    const outdoors = !muted && quayWeather.outside();
    const rain = outdoors ? quayWeather.strength() : 0;
    const south = outdoors ? clamp((p.z-23)/6)*clamp((p.x-12)/6)*clamp((54-p.x)/6) : 0;
    const space = victim || leap || exposure ? .15 : 1-.75*(this.focus || 0);
    const drizzle = Math.round(16*rain*space);
    const music = Math.round(16*south*space);
    if (this.rainLevel !== drizzle) {
      this.rainLevel = drizzle;
      this.shower.gain.setTargetAtTime(drizzle*.003,t,.16);
    }
    if (this.yardLevel !== music) {
      this.yardLevel = music;
      this.yard.gain.setTargetAtTime(music/16,t,music ? .36 : .09);
    }
    if (!outdoors) { this.yardBeat = -1; return; }
    const beat = Math.floor(elapsed/.36);
    if (beat === this.yardBeat) return;
    this.yardBeat = beat;
    if (rain && beat%3===1 && space>.4) {
      const side = sin(beat*13);
      this.puff(2100+side*640,.053,.038*rain*space,t,3,side*.83);
      this.tone(930+side*210,515,.086,.011*rain*space,0,"sine",side*.83);
    }
    if (!music) return;
    const kiln = clamp(1-hypot(p.x-40,p.z-30)/9);
    if (kiln && beat%2===0) {
      const pan = sin(atan2(40-p.x,p.z-30)-p.yaw);
      this.puff(445,.32,.09*kiln*space,t,.7,pan);
      this.puff(3400,.064,.047*kiln*space,t+.09,2,pan);
    }
    const page = saveData.whistle;
    const reply = page && ["wait","done","deliver"].includes(page.step) &&
      (page.branch==="press" || page.branch==="fire") ? page.branch : "pending";
    const bar = Math.floor(beat/6)%8, slot = beat%6;
    const notes = (bar<4 ? lastFerry.opening : lastFerry[reply])[bar%4];
    const hz = note => 440 * 2 ** ((note-69)/12);
    if (!slot) this.key(hz(notes[0]),t,.052,2.35,this.yard);
    if (notes[slot+1]) this.key(hz(notes[slot+1]),t,.034,1.53,this.yard);
    if (slot===3 && (hunter?.tracking || exposure))
      this.key(hz(notes[0]+7),t,.058,.32,this.yard);
  },
  // Distant, off to one side. All four go through the normal master gain.
  nightSound(kind) {
    const c = this.ctx, t = c.currentTime, pan = Math.random() < .5 ? -.65 : .65;
    if (kind === 0) {
      // Wind rising through a gap, then dying out.
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = this.noise;
      f.type = "bandpass";
      f.frequency.setValueAtTime(360, t);
      f.frequency.linearRampToValueAtTime(760, t + 1.4);
      f.frequency.linearRampToValueAtTime(320, t + 3);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(.054, t + 1.2);
      g.gain.linearRampToValueAtTime(0, t + 3);
      src.connect(f).connect(g).connect(this.out(pan));
      src.start(t, 0, 3);
    } else if (kind === 1) {
      // Two barks from across the water.
      for (const d of [0, .43]) {
        this.puff(490, .24, .086, t + d, 2, pan);
        this.tone(310 - d * 75, 135, .27, .018, d, "triangle", pan);
        this.tone(580, 290, .18, .009, d, "triangle", pan);
      }
    } else if (kind === 2) {
      for (const d of [0, .54, 1.13]) {
        this.puff(320, .12, .076, t + d, 1, pan);
        this.puff(970, .08, .019, t + d + .06, 1, pan);
      }
    } else {
      // A hanging sign strains against its pin, then swings back.
      this.tone(525, 810, .65, .009, 0, "triangle", pan);
      this.tone(791, 487, .78, .007, .61, "triangle", pan);
      this.puff(1400, .36, .022, t + .6, 5, pan);
    }
  },
  phrase(place) {
    const t = this.nextBar,
      n = (this.barCount = (this.barCount ?? -1) + 1),
      [bass, hand] = chords[n % chords.length],
      to = place === "bar" ? this.music : this.below,
      beat = 0.72;
    this.key(bass, t, 0.2, 2.6, to);
    this.key(bass * 1.5, t + beat * 2, 0.11, 1.5, to);
    hand.slice(0, 3).forEach((hz, i) =>
      this.key(hz, t + beat + i * 0.014, 0.07, 1.4, to),
    );
    // A sparse, changing melody that leaves room for the talk.
    for (let i = 0; i < 4; i++)
      if (Math.random() < 0.52)
        this.key(
          hand[Math.floor(Math.random() * 4)] * (Math.random() < 0.4 ? 2 : 1),
          t + beat * (i + (Math.random() < 0.35 ? 0.62 : 0)),
          0.085,
          1.3,
          to,
        );
    this.nextBar = t + beat * 4;
  },
  // A soft struck string: a round body with a brief, brighter edge.
  key(hz, t, vol, len, to) {
    const c = this.ctx;
    for (let [k, v, l] of [
      [1, 1, 1],
      [2.003, 0.32, 0.55],
      [4.01, 0.09, 0.22],
    ]) {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = k === 1 ? "triangle" : "sine";
      o.frequency.value = hz * k;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * v, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len * l);
      o.connect(g).connect(to);
      o.start(t);
      o.stop(t + len * l + 0.02);
    }
  },
  out(pan = 0) {
    if (!pan || !this.ctx.createStereoPanner) return this.master;
    const n = this.ctx.createStereoPanner();
    n.pan.value = clamp(pan, -1, 1);
    n.connect(this.master);
    return n;
  },
  // A short burst of filtered noise.
  puff(hz, len, vol, t = this.ctx.currentTime, q = 1, pan = 0, type = "bandpass") {
    const c = this.ctx;
    if (!c || muted || vol < 0.0005) return;
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.out(pan));
    s.start(t, Math.random() * 3, len + 0.02);
  },
  tone(hz, end, len, vol, delay = 0, type = "sine", pan = 0) {
    let c = this.ctx;
    if (!c || muted) return;
    let o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(end, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.out(pan));
    o.start(t);
    o.stop(t + len + 0.01);
  },
  foghorn() {
    for (let hz of [92, 116.5]) this.tone(hz, hz * 0.94, 3.1, 0.05, 0, "triangle");
    for (let hz of [92, 116.5])
      this.tone(hz, hz * 0.94, 3.4, 0.017, 0.7, "triangle");
  },
  bell() {
    for (let k = 0; k < 2; k++)
      for (let [m, v, l] of [
        [1, 0.032, 4.2],
        [2.4, 0.014, 2.6],
        [3.9, 0.006, 1.4],
      ])
        this.tone(196 * m, 195 * m, l, v, k * 2.6);
  },
  // The low half is felt on headphones. The upper thump carries on a phone.
  heart(near, pan) {
    if (!this.ctx || near < 0.004) return;
    for (let [delay, k] of [
      [0, 1],
      [0.17, 0.7],
    ]) {
      this.tone(96, 44, 0.21, 0.001 + near * 0.5 * k, delay, "sine", pan);
      this.tone(205, 92, 0.1, 0.001 + near * 0.2 * k, delay, "triangle", pan);
      this.puff(170, 0.07, near * 0.3 * k, this.ctx.currentTime + delay, 0.8, pan, "lowpass");
    }
  },
  scrape() {
    if (!this.ctx || muted) return;
    const c = this.ctx,
      t = c.currentTime,
      src = c.createBufferSource(),
      g = c.createGain(),
      f = c.createBiquadFilter();
    src.buffer = this.noise;
    f.type = "bandpass";
    f.frequency.setValueAtTime(920, t);
    f.frequency.exponentialRampToValueAtTime(340, t + 0.48);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.19, t + 0.08);
    g.gain.linearRampToValueAtTime(0, t + 0.52);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, 0.2, 0.52);
  },
  warn() {
    this.tone(395, 215, 0.22, 0.14, 0, "triangle");
    this.tone(515, 270, 0.27, 0.13, 0.15, "triangle");
  },
  scream() {
    this.tone(520, 1010, 0.38, 0.11, 0, "triangle");
    this.tone(990, 360, 0.62, 0.09, 0.23, "triangle");
    if (this.ctx) this.puff(1650, 0.7, 0.1, this.ctx.currentTime + 0.05, 5);
  },
  // Heel, then sole, on cobbles. No two land the same.
  step(wet, low, vol = 1, pan = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      k = vol * (1 - 0.78 * low),
      r = 0.86 + Math.random() * 0.28;
    this.puff(310 * r, 0.07, 0.42 * k, t, 1.1, pan);
    this.puff(1750 * r, 0.03, 0.11 * k, t, 1.4, pan);
    this.puff(720 * r, 0.05, 0.15 * k, t + 0.055 + 0.03 * low, 1.2, pan);
    this.tone(108 * r, 48, 0.09, 0.09 * k + 0.0005, 0, "sine", pan);
    if (wet) {
      const w = vol * (1 - 0.45 * low);
      this.puff(1100 * r, 0.2, 0.26 * w, t, 0.7, pan);
      for (let i = 0; i < 4; i++)
        this.tone(480 + Math.random() * 700, 210, 0.07, 0.035 * w + 0.0005, 0.03 + i * 0.035, "sine", pan);
    }
  },
  // The steps that stop when yours do: duller, and always behind you.
  follow(night) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      v = 0.16 + night * 0.075,
      side = (this.side = -(this.side || 0.25));
    this.puff(210, 0.12, v * 1.5, t, 0.9, side, "lowpass");
    this.puff(560, 0.05, v * 0.35, t + 0.07, 1.2, side);
    this.tone(84, 41, 0.15, v * 0.5, 0, "sine", side);
  },
  stalk(a,dt) {
    if (!this.city) return;
    const amount = a ? clamp(1-dist(p,a)/9)*clamp((p.low-.42)*2) : 0;
    this.focus = (this.focus||0)+(amount-(this.focus||0))*(1-Math.exp(-dt*4));
    this.city.gain.value=(.15-.11*p.low)*(1-.86*this.focus);
    const t=this.ctx.currentTime;
    if (!a || this.focus<.22 || t<this.nextBreath) return;
    const pan=.8*sin(angle(p,a)-p.yaw), v=.09*this.focus;
    this.puff(940,.36,v,t,.72,pan);
    this.puff(590,.63,v*1.35,t+.43,.62,pan);
    this.nextBreath=t+(a.fear>0?1.1:1.85)+Math.random()*.27;
  },
  // Other people's footsteps, placed left or right of the view.
  passer(a, weight = 1) {
    const old = this.walkers.get(a) ?? a.model.phase,
      now = a.model.phase;
    this.walkers.set(a, now);
    if (Math.floor(now / PI) === Math.floor(old / PI) || !a.speed) return;
    const d = dist(a, p);
    if (d > 16) return;
    const muffled = clear(a, p, 0.01, 1.7) ? 1 : 0.35;
    this.step(
      false,
      0,
      weight * muffled * 0.62 * (1 - d / 16) ** 2,
      0.8 * sin(angle(p, a) - p.yaw),
    );
  },
};
