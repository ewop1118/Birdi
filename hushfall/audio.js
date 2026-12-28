const sound = {
  start() {
    if (!this.ctx) {
      let c = (this.ctx = new (
          window.AudioContext || window.webkitAudioContext
        )()),
        buf = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
        v = buf.getChannelData(0);
      for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
      this.master = c.createGain();
      this.master.connect(c.destination);
      let wind = c.createBufferSource(),
        filter = c.createBiquadFilter();
      wind.buffer = buf;
      this.noise = buf;
      wind.loop = true;
      filter.frequency.value = 420;
      this.city = c.createGain();
      this.city.gain.value = 0.12;
      wind.connect(filter).connect(this.city).connect(this.master);
      wind.start();
    }
    this.ctx.resume();
    this.master.gain.value = muted ? 0 : 1;
  },
  tone(hz, end, len, vol, delay = 0, type = "sine") {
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
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + len + 0.01);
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
  },
  step(wet, low) {
    this.tone(105, 37, 0.18, 0.12 - 0.09 * low);
    if (wet)
      for (let i = 0; i < 6; i++)
        this.tone(300 + Math.random() * 500, 128, 0.11, 0.05, i * 0.023);
  },
};
