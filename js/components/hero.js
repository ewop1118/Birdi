/* Birdi · components/hero.js
   The landing page's animated background: a pixel stadium for every sport, crossfading every few
   seconds, with a flickering crowd and drifting clouds, snow or twinkling stars (by theme).
   Kept light for school Chromebooks: one 320×144 canvas, pictures built once, about 8 frames a
   second (smoother only while crossfading), paused when the landing page or the tab is hidden,
   and a still picture when reduced motion is on. */
window.B = window.B || {};
{
  const W = 320, H = 144, HOLD = 5200, FADE = 900;
  let cv = null, g = null, scenes = [], idx = 0, fadeT = -1, shownAt = 0, timer = 0, running = false;
  let amb = "clouds", bits = [], onChange = null;

  function build(team, themeId) {
    const th = B.themes.list[themeId] || B.themes.current();
    amb = th.ambient;
    scenes = B.SPORT_IDS.map((id) => ({ id, ...B.stage.snapshot(id, themeId, team) }));
    const r = B.data.rng(42);
    bits = Array.from({ length: amb === "snow" ? 46 : amb === "night" ? 26 : 5 }, () => ({ x: r() * W, y: amb === "clouds" ? 2 + r() * 8 : r() * H, s: 0.3 + r() * 0.7, p: r() * 6 }));
    if (idx >= scenes.length) idx = 0;
  }

  function drawAmbient(t) {
    if (amb === "clouds") {
      g.fillStyle = "#ffffff";
      for (const b of bits) {
        const x = ((b.x + t * 0.004 * b.s) % (W + 40)) - 30, y = Math.round(b.y);
        g.fillRect(Math.round(x), y + 2, 18, 3); g.fillRect(Math.round(x) + 4, y, 9, 3);
      }
    } else if (amb === "snow") {
      g.fillStyle = "#ffffff";
      for (const b of bits) {
        const y = (b.y + t * 0.012 * b.s) % H, x = (b.x + Math.sin(t / 900 + b.p) * 4 + W) % W;
        g.fillRect(Math.round(x), Math.round(y), b.s > 0.7 ? 2 : 1, b.s > 0.7 ? 2 : 1);
      }
    } else {
      for (const b of bits) {
        if (Math.floor(t / 400 + b.p * 3) % 4 === 0) continue;
        g.fillStyle = "#fff7d6"; g.fillRect(Math.round(b.x), Math.round(b.y % 12), 1, 1);
      }
    }
  }

  function drawScene(sc, t, alpha) {
    g.globalAlpha = alpha;
    g.drawImage(sc.still, 0, 0);
    // crowd flicker: a few people stand up at a time
    if (!B.stage.reduced) {
      for (let k = 0; k < 3; k++) {
        const ix = (Math.floor(t / 330) * 67 + k * 113) % (W - 16);
        g.drawImage(sc.up, ix, 0, 14, sc.wall, ix, 0, 14, sc.wall);
      }
    }
    g.globalAlpha = 1;
  }

  function frame() {
    timer = 0;
    if (!running || !cv) return;
    const t = performance.now();
    if (document.hidden) { timer = setTimeout(frame, 500); return; }
    const reduced = B.stage.reduced;
    if (!reduced && fadeT < 0 && t - shownAt > HOLD) { fadeT = t; }
    const cur = scenes[idx];
    drawScene(cur, t, 1);
    if (fadeT >= 0) {
      const k = Math.min(1, (t - fadeT) / FADE);
      drawScene(scenes[(idx + 1) % scenes.length], t, Math.round(k * 8) / 8); // stepped fade keeps it pixel-y
      if (k >= 1) { idx = (idx + 1) % scenes.length; fadeT = -1; shownAt = t; if (onChange) onChange(scenes[idx].id); }
    }
    if (!reduced) drawAmbient(t);
    if (reduced) return; // a still picture
    timer = setTimeout(() => requestAnimationFrame(frame), fadeT >= 0 ? 33 : 125);
  }

  B.hero = {
    init(canvas, changed) { cv = canvas; cv.width = W; cv.height = H; g = cv.getContext("2d", { alpha: false }); g.imageSmoothingEnabled = false; onChange = changed; },
    // (Re)build the pictures for the current team and theme, then start.
    start(team, themeId) {
      if (!cv) return;
      build(team, themeId);
      running = true; shownAt = performance.now(); fadeT = -1;
      if (onChange && scenes[idx]) onChange(scenes[idx].id);
      clearTimeout(timer); frame();
    },
    stop() { running = false; clearTimeout(timer); },
    // Jump straight to one sport's scene (hovering a sport card).
    show(id) {
      const i = scenes.findIndex((s) => s.id === id);
      if (i < 0 || i === idx) return;
      idx = i; fadeT = -1; shownAt = performance.now();
      if (onChange) onChange(id);
      if (B.stage.reduced && running) frame();
    },
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden && running && !timer) frame(); });
}
