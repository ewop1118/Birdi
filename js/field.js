/* Birdi · field.js
   "How you stack up": the end-of-game chart that compares your result with the field.

   There's no server, so the field is simulated: thousands of games played with the real
   sport rules by players of mixed skill. The simulation is seeded by date + subject + sport,
   so everyone playing the same daily sees the same curve. If a server is added later, swap
   `field()` for real scores; the charts only need a list of numbers.

   Each sport has its own look: a football field, a hardwood court, a ballpark scoreboard,
   a soccer pitch and a putting green. */
window.B = window.B || {};
{
  const N = 5000;
  const W = 640, H = 250;

  // metric(state) → a number where higher is better. bin(state) → index into labels.
  const SPEC = {
    football: {
      metric: (s) => s.yl,
      labels: ["20", "30", "40", "50", "40", "30", "20", "10", "TD"],
      bin: (s) => (s.yl >= 100 ? 8 : Math.max(0, Math.min(7, Math.floor((s.yl - 20) / 10)))),
      unit: (s) => (s.yl >= 100 ? "touchdown" : `drive ended at the ${s.yl < 50 ? "own " + s.yl : s.yl === 50 ? "50" : "opp " + (100 - s.yl)}`),
    },
    basketball: {
      metric: (s) => s.pts + (s.pts >= 21 ? (60 - s.shots) / 100 : 0),
      labels: ["0-2", "3-5", "6-8", "9-11", "12-14", "15-17", "18-20", "21"],
      bin: (s) => Math.min(7, Math.floor(s.pts / 3)),
      unit: (s) => `${s.pts} points`,
    },
    baseball: {
      metric: (s) => s.runs,
      labels: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
      bin: (s) => Math.min(10, s.runs),
      unit: (s) => `${s.runs} run${s.runs === 1 ? "" : "s"}`,
    },
    soccer: {
      metric: (s) => s.goals,
      labels: ["0", "1", "2", "3", "4", "5+"],
      bin: (s) => Math.min(5, s.goals),
      unit: (s) => `${s.goals} goal${s.goals === 1 ? "" : "s"}`,
    },
    golf: {
      metric: (s) => -(s.done === "pickup" ? 11 : s.strokes),
      labels: ["-3", "-2", "-1", "E", "+1", "+2", "+3", "+4", "+5", "PU"],
      bin: (s) => (s.done === "pickup" ? 9 : Math.max(0, Math.min(8, s.strokes - 2))),
      unit: (s) => (s.done === "pickup" ? "picked up" : `${s.strokes} strokes`),
    },
  };

  // One simulated game. Skill (0–1) shifts answers from misses and broad toward niche.
  function simGame(sport, rnd) {
    const sp = B.SPORTS[sport], s = sp.init(), u = rnd();
    const pMiss = 0.36 - 0.24 * u, pNiche = 0.04 + 0.17 * u, pMed = 0.2 + 0.12 * u;
    for (let i = 0; i < 40 && !sp.done(s); i++) {
      const r = rnd();
      sp.play(s, r < pMiss ? null : r < pMiss + pNiche ? "niche" : r < pMiss + pNiche + pMed ? "medium" : "broad");
    }
    return s;
  }

  const cache = new Map();
  function field(sport, key) {
    const k = `${key}|${sport}`;
    if (cache.has(k)) return cache.get(k);
    const spec = SPEC[sport], rnd = B.data.rng(B.data.hash(`field|${k}`));
    const metrics = [], bins = new Array(spec.labels.length).fill(0);
    for (let i = 0; i < N; i++) { const s = simGame(sport, rnd); metrics.push(spec.metric(s)); bins[spec.bin(s)]++; }
    metrics.sort((a, b) => a - b);
    const out = { metrics, bins };
    cache.set(k, out);
    return out;
  }

  // Share of the field you beat (ties count half).
  function percentile(metrics, m) {
    let lo = 0, eq = 0;
    for (const x of metrics) { if (x < m) lo++; else if (x === m) eq++; }
    return Math.max(0, Math.min(99, Math.floor(((lo + eq / 2) / metrics.length) * 100)));
  }

  /* ---------- drawing helpers ---------- */
  const r4 = (n) => Math.round(n / 4) * 4;
  const rect = (x, y, w, h, fill, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const text = (x, y, s, fill, size = 9, anchor = "middle") => `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" text-anchor="${anchor}" font-family="'Press Start 2P', monospace">${s}</text>`;
  const light = (hex) => {
    const n = parseInt(String(hex).replace("#", "").slice(0, 6), 16);
    return (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150;
  };
  // "YOU" tag with a pointer, centred on x, sitting above y.
  const youTag = (x, y, c1, ink) => {
    const w = 40, top = Math.max(2, y - 26);
    return rect(x - w / 2, top, w, 16, c1, 'stroke="#0b0a10" stroke-width="2"') +
      `<polygon points="${x - 5},${top + 16} ${x + 5},${top + 16} ${x},${top + 22}" fill="${c1}"/>` + text(x, top + 12, "YOU", ink, 8);
  };

  // Lay out bars: bins evenly across [x0, x1] unless the sport gives its own centres.
  function layout(n, x0, x1, gap = 8) {
    const step = (x1 - x0) / n;
    return Array.from({ length: n }, (_, i) => ({ cx: x0 + step * (i + 0.5), w: Math.max(8, r4(step - gap)) }));
  }

  /* ---------- the five themes ---------- */
  const DRAW = {
    football(bins, you, t, pal) {
      const fx = (yd) => 40 + yd * 5.2; // yard 0 → 40, yard 100 → 560
      const g = pal.grass, line = pal.line, top = 26, bot = 210;
      let s = rect(0, top, W, bot - top, g[0]);
      for (let yd = 0; yd < 100; yd += 10) if ((yd / 10) % 2) s += rect(fx(yd), top, 52, bot - top, g[1]);
      s += rect(0, top, 40, bot - top, t.c2, 'opacity=".55"') + rect(560, top, 80, bot - top, t.c1);
      s += text(600, top + 16, "END", light(t.c1) ? "#0b0a10" : "#fff", 8);
      for (let yd = 0; yd <= 100; yd += 10) s += rect(fx(yd) - 1, top, 3, bot - top, line, 'opacity=".75"');
      for (let yd = 10; yd < 100; yd += 10) s += text(fx(yd), bot - 6, String(yd <= 50 ? yd : 100 - yd), line, 7);
      const barC = light(g[0]) ? "#1c2130" : "#f4f4ec";
      const cols = [25, 35, 45, 55, 65, 75, 85, 95].map((yd) => ({ cx: fx(yd), w: 40 }));
      cols.push({ cx: 600, w: 52 });
      return { s, cols, base: bot - 18, top: top + 30, barC, label: line, labelY: bot + 16 };
    },
    basketball(bins, you, t, pal) {
      const wd = pal.wood, top = 20, bot = 214;
      let s = "";
      for (let x = 0; x < W; x += 24) s += rect(x, top, 24, bot - top, wd[(x / 24) % 3]);
      for (let y = top + 12; y < bot; y += 32) s += rect(0, y, W, 2, "#00000022");
      // key + hoop on the right, over the "21" column
      s += rect(560, top + 40, 80, bot - top - 40, t.c1, 'opacity=".35"') + rect(558, top + 40, 4, bot - top - 40, "#fff");
      s += rect(604, top + 4, 6, 40, "#f4f4ec") + rect(574, top + 30, 30, 4, "#e8452c") + `<path d="M576 34h26l-4 18h-18z" fill="none" stroke="#f4f4ec" stroke-width="2" transform="translate(0 ${top})" opacity=".8"/>`;
      return { s, cols: layout(bins.length, 16, 624), base: bot - 22, top: top + 64, barC: "#e8762b", seam: "#7a3410", label: "#2a1a0e", labelY: bot - 7, labelBg: true };
    },
    baseball(bins, you, t) {
      const top = 14, bot = 226;
      let s = rect(0, top, W, bot - top, "#1f4d2e") + rect(6, top + 6, W - 12, bot - top - 12, "none", 'stroke="#f4f4ec" stroke-width="3"');
      s += text(W / 2, top + 26, "R U N S", "#f4f4ec", 10);
      return { s, cols: layout(bins.length, 20, 620, 12), base: bot - 34, top: top + 64, bulbs: true, barC: "#ffd84a", off: "#163a22", label: "#f4f4ec", labelY: bot - 16 };
    },
    soccer(bins, you, t, pal) {
      const g = pal.grass, line = pal.line, top = 20, bot = 214;
      let s = "";
      for (let x = 0; x < W; x += 40) s += rect(x, top, 40, bot - top, g[(x / 40) % 2]);
      s += rect(10, top + 8, W - 20, bot - top - 16, "none", `stroke="${line}" stroke-width="3" opacity=".8"`);
      s += `<circle cx="${W / 2}" cy="${(top + bot) / 2}" r="36" fill="none" stroke="${line}" stroke-width="3" opacity=".5"/>` + rect(W / 2 - 1, top + 8, 3, bot - top - 16, line, 'opacity=".5"');
      return { s, cols: layout(bins.length, 40, 600, 28), base: bot - 26, top: top + 56, net: true, barC: light(g[0]) ? "#1c2130" : "#f4f4ec", label: line, labelY: bot - 10 };
    },
    golf(bins, you, t, pal) {
      const g = pal.grass, top = 20, bot = 214;
      let s = rect(0, top, W, bot - top, pal.rough[0]) + `<ellipse cx="${W / 2}" cy="${bot - 30}" rx="${W / 2 - 8}" ry="120" fill="${g[0]}"/>`;
      for (let i = 0; i < 6; i++) s += `<ellipse cx="${W / 2}" cy="${bot - 30}" rx="${W / 2 - 30 - i * 44}" ry="${110 - i * 18}" fill="none" stroke="${g[1]}" stroke-width="2" opacity=".6"/>`;
      return { s, cols: layout(bins.length, 20, 620, 16), base: bot - 26, top: top + 50, flags: true, barC: "#f4f4ec", label: light(g[0]) ? "#1c2130" : "#f4f4ec", labelY: bot - 8 };
    },
  };

  function svg(sport, bins, you, t) {
    const pal = (B.themes.current() || B.themes.list.retro).pal;
    const d = DRAW[sport](bins, you, t, pal);
    const max = Math.max(...bins, 1), tot = bins.reduce((a, b) => a + b, 0) || 1;
    const ink = light(t.c1) ? "#0b0a10" : "#ffffff";
    let s = d.s, tags = "";
    d.cols.forEach((c, i) => {
      const mine = i === you, h = bins[i] ? Math.max(4, r4(((d.base - d.top) * bins[i]) / max)) : 0;
      const x = r4(c.cx - c.w / 2), y = d.base - h, fill = mine ? t.c1 : d.barC;
      if (d.bulbs) {
        const n = Math.round((d.base - d.top) / 12);
        const lit = bins[i] ? Math.max(1, Math.round((n * bins[i]) / max)) : 0;
        for (let k = 0; k < n; k++) s += rect(x, d.base - (k + 1) * 12, c.w, 8, k < lit ? fill : d.off);
        if (mine) tags += youTag(c.cx, d.base - Math.max(lit, 1) * 12 - 4, t.c1, ink);
      } else if (d.flags) {
        const px = r4(c.cx) - 1;
        if (h) {
          s += rect(px, y, 3, h, "#f4f4ec") + `<ellipse cx="${px + 1}" cy="${d.base}" rx="8" ry="3" fill="#0000004d"/>`;
          const fc = mine ? t.c1 : i < 3 ? "#e8452c" : "#f4f4ec";
          s += `<polygon points="${px + 3},${y} ${px + 23},${y + 7} ${px + 3},${y + 14}" fill="${fc}" stroke="#0b0a10" stroke-width="1"/>`;
        }
        if (mine) { s += `<circle cx="${px - 6}" cy="${d.base - 3}" r="4" fill="#fff" stroke="#0b0a10"/>`; tags += youTag(c.cx + 8, y - 4, t.c1, ink); }
      } else {
        if (h) {
          s += rect(x, y, c.w, h, fill, `${mine ? "" : 'opacity=".9"'} stroke="#0b0a10" stroke-width="2"`);
          if (d.seam) for (let k = y + 10; k < d.base - 2; k += 12) s += rect(x + 2, k, c.w - 4, 2, mine ? "#00000033" : d.seam, 'opacity=".55"');
          if (d.net) for (let k = x + 8; k < x + c.w; k += 8) s += rect(k, y + 2, 1, h - 2, "#0b0a10", 'opacity=".25"');
          if (d.net) for (let k = y + 8; k < d.base; k += 8) s += rect(x + 2, k, c.w - 4, 1, "#0b0a10", 'opacity=".25"');
        }
        if (mine) tags += youTag(c.cx, y - 4, t.c1, ink);
      }
      const pct = Math.round((bins[i] / tot) * 100);
      if (pct >= 1 && !d.flags && !d.bulbs && h > 18) s += text(c.cx, y + 14, `${pct}%`, mine ? ink : "#0b0a10", 7);
      const lab = SPEC[sport].labels[i];
      if (d.labelBg) s += rect(c.cx - 22, d.labelY - 11, 44, 15, "#f4f4ecbb");
      s += text(c.cx, d.labelY, lab, d.label, 8);
    });
    const desc = `Bar chart of ${tot} simulated ${B.SPORTS[sport].name} results. You are in the ${SPEC[sport].labels[you]} group.`;
    return `<svg class="fchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${desc}" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid meet">${s}${tags}</svg>`;
  }

  /* ---------- public ---------- */
  // Returns { pct, html, line } for a finished game.
  function compare(g, t) {
    const spec = SPEC[g.sport];
    if (!spec) return null;
    const key = g.mode === "daily" ? `${g.date}|${g.set}` : `practice|${g.set}`;
    const f = field(g.sport, key);
    const you = spec.bin(g.s), pct = percentile(f.metrics, spec.metric(g.s));
    // the most common result in the field
    const top = f.bins.indexOf(Math.max(...f.bins));
    return {
      pct,
      html: svg(g.sport, f.bins, you, t),
      you: spec.unit(g.s),
      common: spec.labels[top],
      note: `Compared with ${N.toLocaleString()} simulated ${g.mode === "daily" ? "players of today's daily" : "practice games"}, played with the same rules.`,
    };
  }

  B.field = { compare, SPEC };
}
