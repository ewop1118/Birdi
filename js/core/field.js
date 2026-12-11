/* Birdi · core/field.js
   "How you stack up": the end-of-game chart that compares your result with the field.

   There's no server, so the field is simulated: thousands of games played with the real
   sport rules by players of mixed skill. The simulation is seeded by date + subject + sport,
   so everyone playing the same daily sees the same curve. If a server is added later, swap
   `field()` for real scores; the charts only need a list of numbers.

   Each sport has its own look: a football field, a hardwood court, a ballpark scoreboard,
   a soccer pitch, a lacrosse field and a putting green. */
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
      metric: (s) => s.pts + (s.done === "win" ? (60 - s.n) / 100 : 0),
      labels: ["0-1", "2-3", "4-5", "6-7", "8-9", "10+"],
      bin: (s) => Math.min(5, Math.floor(s.pts / 2)),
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
    lacrosse: {
      metric: (s) => s.goals,
      labels: ["0", "1", "2", "3", "4", "5", "6+"],
      bin: (s) => Math.min(6, s.goals),
      unit: (s) => `${s.goals} goal${s.goals === 1 ? "" : "s"}`,
    },
    golf: {
      metric: (s) => -(s.done === "pickup" ? 11 : s.strokes),
      bestFirst: true,
      labels: ["-3", "-2", "-1", "E", "+1", "+2", "+3", "+4", "+5", "PU"],
      bin: (s) => (s.done === "pickup" ? 9 : Math.max(0, Math.min(8, s.strokes - 2))),
      unit: (s) => (s.done === "pickup" ? "picked up" : `${s.strokes} strokes`),
    },
  };

  // One simulated game. Skill (0–1) shifts answers from misses and broad toward niche.
  function simGame(sport, rnd) {
    const sp = B.SPORTS[sport], s = sp.init(), u = rnd();
    s.seed = Math.floor(rnd() * 1e9);
    const pMiss = 0.55 - 0.35 * u, pNiche = 0.02 + 0.12 * u, pMed = 0.16 + 0.14 * u;
    // points within each tier's range (Common 4–39, Solid 40–61, Rare 62–92)
    const PT = { broad: [4, 35], medium: [40, 21], niche: [62, 30] };
    for (let i = 0; i < 40 && !sp.done(s); i++) {
      const r = rnd(), t = r < pMiss ? null : r < pMiss + pNiche ? "niche" : r < pMiss + pNiche + pMed ? "medium" : "broad";
      sp.play(s, t, t ? Math.round(PT[t][0] + rnd() * PT[t][1]) : 0);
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

  /* ---------- one look per sport ---------- */
  const DRAW = {
    football(bins, you, t, pal) {
      const fx = (yd) => 40 + yd * 5.2; // yard 0 → 40, yard 100 → 560
      const g = pal.grass, line = pal.line, top = 26, bot = 210;
      let s = rect(0, top, W, bot - top, g[0]);
      for (let yd = 0; yd < 100; yd += 10) if ((yd / 10) % 2) s += rect(fx(yd), top, 52, bot - top, g[1]);
      s += rect(0, top, 40, bot - top, t.c2, 'opacity=".55"') + rect(560, top, 80, bot - top, t.c1, 'opacity=".4"');
      for (let yd = 0; yd <= 100; yd += 10) s += rect(fx(yd) - 1, top, 3, bot - top, line, 'opacity=".75"');
      const barC = light(g[0]) ? "#1c2130" : "#f4f4ec";
      const cols = [25, 35, 45, 55, 65, 75, 85, 95].map((yd) => ({ cx: fx(yd), w: 40 }));
      cols.push({ cx: 600, w: 52 });
      return { ft: top, fb: bot, s, cols, base: bot - 8, top: top + 30, barC, label: line, labelY: bot + 16 };
    },
    basketball(bins, you, t, pal) {
      const wd = pal.wood, top = 20, bot = 214;
      let s = "";
      for (let x = 0; x < W; x += 24) s += rect(x, top, 24, bot - top, wd[(x / 24) % 3]);
      for (let y = top + 12; y < bot; y += 32) s += rect(0, y, W, 2, "#00000022");
      // key + hoop on the right, over the "21" column
      s += rect(560, top + 40, 80, bot - top - 40, t.c1, 'opacity=".35"') + rect(558, top + 40, 4, bot - top - 40, "#fff");
      s += rect(604, top + 4, 6, 40, "#f4f4ec") + rect(574, top + 30, 30, 4, "#e8452c") + `<path d="M576 34h26l-4 18h-18z" fill="none" stroke="#f4f4ec" stroke-width="2" transform="translate(0 ${top})" opacity=".8"/>`;
      return { ft: top, fb: bot, s, cols: layout(bins.length, 16, 624), base: bot - 22, top: top + 64, barC: "#e8762b", seam: "#7a3410", label: "#2a1a0e", labelY: bot - 7, labelBg: true };
    },
    baseball(bins, you, t) {
      const top = 14, bot = 226;
      let s = rect(0, top, W, bot - top, "#1f4d2e") + rect(6, top + 6, W - 12, bot - top - 12, "none", 'stroke="#f4f4ec" stroke-width="3"');
      s += text(W / 2, top + 26, "R U N S", "#f4f4ec", 10);
      return { ft: top, fb: bot, s, cols: layout(bins.length, 20, 620, 12), base: bot - 34, top: top + 64, bulbs: true, barC: "#ffd84a", off: "#163a22", label: "#f4f4ec", labelY: bot - 16 };
    },
    soccer(bins, you, t, pal) {
      const g = pal.grass, line = pal.line, top = 20, bot = 214;
      let s = "";
      for (let x = 0; x < W; x += 40) s += rect(x, top, 40, bot - top, g[(x / 40) % 2]);
      s += rect(10, top + 8, W - 20, bot - top - 16, "none", `stroke="${line}" stroke-width="3" opacity=".8"`);
      s += `<circle cx="${W / 2}" cy="${(top + bot) / 2}" r="36" fill="none" stroke="${line}" stroke-width="3" opacity=".5"/>` + rect(W / 2 - 1, top + 8, 3, bot - top - 16, line, 'opacity=".5"');
      return { ft: top, fb: bot, s, cols: layout(bins.length, 40, 600, 28), base: bot - 26, top: top + 56, net: true, barC: light(g[0]) ? "#1c2130" : "#f4f4ec", label: line, labelY: bot - 10 };
    },
    lacrosse(bins, you, t, pal) {
      const g = pal.grass, line = pal.line, top = 20, bot = 214, mid = (top + bot) / 2;
      let s = rect(0, top, W, bot - top, g[0]);
      for (let x = 0; x < W; x += 80) s += rect(x, top, 40, bot - top, g[1], 'opacity=".5"');
      s += rect(10, top + 8, W - 20, bot - top - 16, "none", `stroke="${line}" stroke-width="3" opacity=".8"`);
      s += rect(W / 2 - 1, top + 8, 3, bot - top - 16, line, 'opacity=".6"') + rect(150, top + 8, 3, bot - top - 16, line, 'opacity=".45"') + rect(487, top + 8, 3, bot - top - 16, line, 'opacity=".45"');
      for (const cx of [70, 570]) s += `<circle cx="${cx}" cy="${mid}" r="26" fill="none" stroke="${line}" stroke-width="3" opacity=".6"/>`;
      s += rect(W / 2 - 8, mid - 2, 16, 4, line, 'opacity=".6"');
      return { ft: top, fb: bot, s, cols: layout(bins.length, 30, 610, 22), base: bot - 26, top: top + 56, net: true, barC: light(g[0]) ? "#1c2130" : "#f4f4ec", label: line, labelY: bot - 10 };
    },
    golf(bins, you, t, pal) {
      const g = pal.grass, top = 20, bot = 214;
      let s = rect(0, top, W, bot - top, pal.rough[0]) + `<ellipse cx="${W / 2}" cy="${bot - 30}" rx="${W / 2 - 8}" ry="120" fill="${g[0]}"/>`;
      for (let i = 0; i < 6; i++) s += `<ellipse cx="${W / 2}" cy="${bot - 30}" rx="${W / 2 - 30 - i * 44}" ry="${110 - i * 18}" fill="none" stroke="${g[1]}" stroke-width="2" opacity=".6"/>`;
      return { ft: top, fb: bot, sky: true, s, cols: layout(bins.length, 20, 620, 16), base: bot - 26, top: top + 50, flags: true, pole: light(g[0]) ? "#1c2130" : "#f4f4ec", barC: "#f4f4ec", label: light(g[0]) ? "#1c2130" : "#f4f4ec", labelY: bot - 8 };
    },
  };

  // Worse → better results run red → orange → yellow → green → teal → blue → violet.
  const RAMP = ["#ff3b4e", "#ff7a2f", "#ffb52e", "#ffe23a", "#b6e84a", "#4fdc6e", "#2fd3c4", "#3aa8ff", "#9b6bff"];
  const rampAt = (i, n, rev) => { const f = n > 1 ? i / (n - 1) : 1; return RAMP[Math.round((rev ? 1 - f : f) * (RAMP.length - 1))]; };

  // A bouncing pixel crowd in the band above the field (three groups take turns jumping).
  function crowd(h, pal, rnd) {
    const cols = pal.crowd || RAMP, g = ["", "", ""];
    for (let y = 2; y + 6 <= h - 2; y += 7) for (let x = 0; x < W; x += 8) {
      if (rnd() < 0.12) continue;
      g[Math.floor(rnd() * 3)] += rect(x + 1, y, 6, 5, cols[Math.floor(rnd() * cols.length)]);
    }
    return rect(0, 0, W, h, pal.stands ? pal.stands[2] : "#24263a") + g.map((x, i) => `<g class="cw cw${i}">${x}</g>`).join("");
  }
  // Sky with drifting clouds and a sun, for golf.
  function sky(h, pal) {
    const c = pal.sky || ["#3f7fd6", "#5d9be6", "#86b9f0", "#b2d6f7"];
    let s = c.map((col, i) => rect(0, (h / c.length) * i, W, Math.ceil(h / c.length) + 1, col)).join("");
    s += rect(560, 4, 16, 12, "#ffe23a") + rect(556, 8, 24, 4, "#ffe23a");
    s += `<g class="cloud">${rect(60, 6, 40, 8, "#fff")}${rect(68, 2, 24, 4, "#fff")}${rect(300, 8, 48, 8, "#fff")}${rect(310, 4, 24, 4, "#fff")}</g>`;
    return s;
  }
  // Scrolling LED ad board along the bottom edge.
  function ledBoard(y, h) {
    let s = "";
    for (let x = 0; x < W * 2; x += 16) s += rect(x, y, 14, h, RAMP[(x / 16) % RAMP.length]);
    return rect(0, y - 2, W, h + 4, "#0b0a10") + `<g class="led">${s}</g>`;
  }

  function svg(sport, bins, you, t) {
    const pal = (B.themes.current() || B.themes.list.retro).pal;
    const d = DRAW[sport](bins, you, t, pal);
    const rev = !!SPEC[sport].bestFirst;
    const max = Math.max(...bins, 1), tot = bins.reduce((a, b) => a + b, 0) || 1;
    const ink = light(t.c1) ? "#0b0a10" : "#ffffff";
    const rnd = B.data.rng(B.data.hash(`crowd|${sport}`));
    let s = (d.sky ? sky(d.ft, pal) : crowd(d.ft, pal, rnd)) + d.s, tags = "";
    if (d.fb < H - 8) s += ledBoard(H - 6, 4);
    d.cols.forEach((c, i) => {
      const mine = i === you, h = bins[i] ? Math.max(4, r4(((d.base - d.top) * bins[i]) / max)) : 0;
      const x = r4(c.cx - c.w / 2), y = d.base - h, col = rampAt(i, d.cols.length, rev);
      const fill = mine ? t.c1 : col, delay = `style="animation-delay:${(i * 0.07).toFixed(2)}s"`;
      if (d.bulbs) {
        const n = Math.round((d.base - d.top) / 12);
        const lit = bins[i] ? Math.max(1, Math.round((n * bins[i]) / max)) : 0;
        for (let k = 0; k < n; k++) {
          if (k < lit) s += rect(x, d.base - (k + 1) * 12, c.w, 8, fill, `class="bulb${mine ? " mine" : ""}" style="animation-delay:${(i * 0.05 + k * 0.04).toFixed(2)}s"`) + rect(x + 2, d.base - (k + 1) * 12 + 1, c.w - 4, 2, "#ffffff", 'opacity=".45"');
          else s += rect(x, d.base - (k + 1) * 12, c.w, 8, d.off);
        }
        if (mine) tags += youTag(c.cx, d.base - Math.max(lit, 1) * 12 - 4, t.c1, ink);
      } else if (d.flags) {
        const px = r4(c.cx) - 1;
        if (h) {
          const fc = mine ? t.c1 : col;
          s += `<ellipse cx="${px + 1}" cy="${d.base}" rx="8" ry="3" fill="#0000004d"/><g class="gb" ${delay}>${rect(px, y, 3, h, d.pole)}<polygon class="flag" points="${px + 3},${y} ${px + 23},${y + 7} ${px + 3},${y + 14}" fill="${fc}" stroke="#0b0a10" stroke-width="1"/></g>`;
        }
        if (mine) { s += `<circle cx="${px - 6}" cy="${d.base - 3}" r="4" fill="#fff" stroke="#0b0a10"/>`; tags += youTag(c.cx + 8, y - 4, t.c1, ink); }
      } else {
        if (h) {
          let b = rect(x, y, c.w, h, fill, 'stroke="#0b0a10" stroke-width="2"');
          b += rect(x + 2, y + 2, c.w - 4, 4, "#ffffff", 'opacity=".4"') + rect(x + c.w - 7, y + 6, 5, Math.max(0, h - 7), "#000000", 'opacity=".18"');
          if (d.seam) for (let k = y + 12; k < d.base - 2; k += 12) b += rect(x + 2, k, c.w - 9, 2, "#000000", 'opacity=".22"');
          if (d.net && h > 8) { for (let k = x + 8; k < x + c.w - 2; k += 8) b += rect(k, y + 6, 1, h - 6, "#0b0a10", 'opacity=".25"'); for (let k = y + 12; k < d.base; k += 8) b += rect(x + 2, k, c.w - 4, 1, "#0b0a10", 'opacity=".25"'); }
          if (mine) b += rect(x - 3, y - 3, c.w + 6, h + 5, "none", 'class="glow" stroke="#ffffff" stroke-width="2"');
          s += `<g class="gb" ${delay}>${b}</g>`;
        }
        if (mine) tags += youTag(c.cx, y - 4, t.c1, ink);
      }
      const pct = Math.round((bins[i] / tot) * 100);
      if (pct >= 1 && !d.flags && !d.bulbs && h > 22) s += `<g class="fade" ${delay}>${text(c.cx, y + 18, `${pct}%`, light(fill) ? "#0b0a10" : "#ffffff", 7)}</g>`;
      const lab = SPEC[sport].labels[i];
      if (d.labelBg) s += rect(c.cx - 22, d.labelY - 11, 44, 15, "#f4f4ecbb");
      s += text(c.cx, d.labelY, lab, mine ? (d.labelBg ? "#0b0a10" : t.c1) : d.label, 9);
    });
    const desc = `Bar chart of ${tot} simulated ${B.SPORTS[sport].name} results. You are in the ${SPEC[sport].labels[you]} group.`;
    return `<svg class="fchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${desc}" shape-rendering="crispEdges" preserveAspectRatio="xMidYMid meet">${s}<g class="tag">${tags}</g></svg>`;
  }

  // A rank title and colour for the percentile.
  function rank(pct) {
    if (pct >= 95) return { name: "MVP", col: "#9b6bff" };
    if (pct >= 80) return { name: "ALL-STAR", col: "#3aa8ff" };
    if (pct >= 60) return { name: "STARTER", col: "#4fdc6e" };
    if (pct >= 35) return { name: "ROLE PLAYER", col: "#ffe23a" };
    if (pct >= 15) return { name: "BENCH", col: "#ff7a2f" };
    return { name: "ROOKIE", col: "#ff3b4e" };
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
      rank: rank(pct),
      html: svg(g.sport, f.bins, you, t),
      you: spec.unit(g.s),
      common: spec.labels[top] === "PU" ? "picked up" : spec.labels[top],
      note: `Compared with ${N.toLocaleString()} simulated ${g.mode === "daily" ? "games of today's daily" : "practice games"} (not real players), played with the same rules.`,
    };
  }

  B.field = { compare, SPEC };
}
