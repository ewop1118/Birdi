/* Lucky City · charts.js
   Small SVG charts: a price/value line chart with a crosshair tooltip, a bar chart for
   daily income, and sparklines. Charts measure their host and redraw on resize. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;

  const UP = "#3fd98d", DOWN = "#ff6b7d";
  const fmtDefault = (v) => U.fmtCents(v);

  /** Round numbers for the y-axis grid. */
  function niceTicks(min, max, n) {
    if (min === max) { min -= 1; max += 1; }
    const span = max - min, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, out = [];
    for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 1e6) / 1e6);
    return out;
  }

  function sparkline(values, w, h, color) {
    if (!values || values.length < 2) return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '"></svg>';
    const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
    const c = color || (values[values.length - 1] >= values[0] ? UP : DOWN);
    const pts = values.map((v, i) => ((i / (values.length - 1)) * w).toFixed(1) + "," + (h - 2 - ((v - min) / span) * (h - 4)).toFixed(1)).join(" ");
    return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="' + c + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
  }

  /**
   * Line chart. points: [{ x: label string, v: number }]
   * opts: { height, color, fmt(v), ref: { v, label } dashed reference line, ariaLabel, zeroBased }
   * Returns { update(points, opts), destroy() }
   */
  function line(host, points, opts) {
    opts = opts || {};
    host.classList.add("chart");
    const wrap = U.h("div.chart-wrap");
    const tip = U.h("div.chart-tip", { hidden: true });
    host.replaceChildren(wrap, tip);
    let pts = points, o = opts, geo = null;

    function draw() {
      const W = Math.max(200, host.clientWidth || 600), H = o.height || 240;
      const padL = 6, padR = 58, padT = 12, padB = 24;
      wrap.innerHTML = "";
      if (!pts || pts.length < 2) { wrap.innerHTML = '<div class="chart-empty">Not enough data yet</div>'; geo = null; return; }
      const vals = pts.map((p) => p.v);
      let min = Math.min(...vals), max = Math.max(...vals);
      if (o.ref && isFinite(o.ref.v)) { min = Math.min(min, o.ref.v); max = Math.max(max, o.ref.v); }
      if (o.zeroBased) min = Math.min(0, min);
      const pad = (max - min) * 0.08 || Math.abs(max) * 0.02 || 1;
      min -= pad; max += pad;
      const ticks = niceTicks(min, max, 4).filter((t) => t >= min && t <= max);
      const x = (i) => padL + (i / (pts.length - 1)) * (W - padL - padR);
      const y = (v) => padT + (1 - (v - min) / (max - min)) * (H - padT - padB);
      const up = vals[vals.length - 1] >= vals[0];
      const col = o.color || (up ? UP : DOWN);
      const id = "g" + Math.random().toString(36).slice(2, 8);
      const fmt = o.fmt || fmtDefault;
      let d = "";
      pts.forEach((p, i) => { d += (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.v).toFixed(1); });
      const area = d + "L" + x(pts.length - 1).toFixed(1) + " " + (H - padB) + "L" + x(0).toFixed(1) + " " + (H - padB) + "Z";
      // x labels: first, middle, last
      const xl = [0, Math.floor((pts.length - 1) / 2), pts.length - 1];
      let svg = '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + U.esc(o.ariaLabel || "Chart") + '">' +
        '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".28"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>';
      ticks.forEach((t) => { svg += '<line class="ch-grid" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(t).toFixed(1) + '" y2="' + y(t).toFixed(1) + '"/><text class="ch-ylab" x="' + (W - padR + 6) + '" y="' + (y(t) + 4).toFixed(1) + '">' + U.esc(fmt(t, true)) + "</text>"; });
      xl.forEach((i, k) => { svg += '<text class="ch-xlab" x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (k === 0 ? "start" : k === 2 ? "end" : "middle") + '">' + U.esc(pts[i].x) + "</text>"; });
      if (o.ref && isFinite(o.ref.v)) svg += '<line class="ch-ref" x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(o.ref.v).toFixed(1) + '" y2="' + y(o.ref.v).toFixed(1) + '"/><text class="ch-reflab" x="' + (padL + 4) + '" y="' + (y(o.ref.v) - 5).toFixed(1) + '">' + U.esc(o.ref.label || "") + "</text>";
      svg += '<path d="' + area + '" fill="url(#' + id + ')"/><path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<circle class="ch-end" cx="' + x(pts.length - 1).toFixed(1) + '" cy="' + y(vals[vals.length - 1]).toFixed(1) + '" r="4" fill="' + col + '"/>' +
        '<g class="ch-cross" visibility="hidden"><line class="ch-vline" y1="' + padT + '" y2="' + (H - padB) + '"/><circle r="5" fill="' + col + '" stroke="#0b0d12" stroke-width="2"/></g>' +
        '<rect class="ch-hit" x="0" y="0" width="' + W + '" height="' + H + '" fill="transparent"/></svg>';
      wrap.innerHTML = svg;
      geo = { W, H, x, y, fmt, padL, padR };
    }

    function hover(e) {
      if (!geo) return;
      const svg = U.$("svg", wrap), r = svg.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * geo.W;
      const n = pts.length - 1;
      const i = U.clamp(Math.round(((px - geo.padL) / (geo.W - geo.padL - geo.padR)) * n), 0, n);
      const p = pts[i], cx = geo.x(i), cy = geo.y(p.v);
      const g = U.$(".ch-cross", svg);
      g.setAttribute("visibility", "visible");
      U.$("line", g).setAttribute("x1", cx); U.$("line", g).setAttribute("x2", cx);
      U.$("circle", g).setAttribute("cx", cx); U.$("circle", g).setAttribute("cy", cy);
      const first = pts[0].v, ch = first ? (p.v - first) / Math.abs(first) : 0;
      tip.innerHTML = "<span>" + U.esc(p.x) + "</span><b>" + U.esc(geo.fmt(p.v)) + "</b>" + (o.noChange ? "" : '<em class="' + (ch >= 0 ? "pos" : "neg") + '">' + (ch >= 0 ? "+" : "") + (ch * 100).toFixed(2) + "% in view</em>");
      tip.hidden = false;
      const left = (cx / geo.W) * r.width;
      tip.style.left = U.clamp(left, 70, r.width - 70) + "px";
      tip.style.top = Math.max(0, (cy / geo.H) * r.height - 60) + "px";
    }
    function leave() { tip.hidden = true; const g = U.$(".ch-cross", wrap); if (g) g.setAttribute("visibility", "hidden"); }
    wrap.addEventListener("pointermove", hover);
    wrap.addEventListener("pointerdown", hover);
    wrap.addEventListener("pointerleave", leave);

    let ro = null;
    if (root.ResizeObserver) { let lastW = 0; ro = new ResizeObserver(() => { const w = host.clientWidth; if (w && Math.abs(w - lastW) > 2) { lastW = w; draw(); } }); ro.observe(host); }
    draw();
    return {
      update(np, no) { pts = np; if (no) o = Object.assign({}, o, no); draw(); },
      destroy() { if (ro) ro.disconnect(); },
    };
  }

  /** Bar chart for daily income: values can be negative. bars: [{ x, v }] */
  function bars(host, data, opts) {
    opts = opts || {};
    host.classList.add("chart");
    const fmt = opts.fmt || ((v) => U.fmtSigned(Math.round(v)));
    function draw() {
      const W = Math.max(200, host.clientWidth || 500), H = opts.height || 160, padT = 10, padB = 22, padR = 50;
      if (!data.length) { host.innerHTML = '<div class="chart-empty">No days recorded yet</div>'; return; }
      const max = Math.max(1, ...data.map((d) => d.v)), min = Math.min(0, ...data.map((d) => d.v));
      const y = (v) => padT + (1 - (v - min) / (max - min || 1)) * (H - padT - padB);
      const bw = (W - padR) / data.length;
      let s = '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + U.esc(opts.ariaLabel || "Daily results") + '">';
      niceTicks(min, max, 3).filter((t) => t >= min && t <= max).forEach((t) => { s += '<line class="ch-grid" x1="0" x2="' + (W - padR) + '" y1="' + y(t).toFixed(1) + '" y2="' + y(t).toFixed(1) + '"/><text class="ch-ylab" x="' + (W - padR + 6) + '" y="' + (y(t) + 4).toFixed(1) + '">' + U.esc(U.fmtShort(t)) + "</text>"; });
      data.forEach((d, i) => {
        const top = y(Math.max(0, d.v)), bot = y(Math.min(0, d.v)), hgt = Math.max(1, bot - top);
        s += '<rect class="ch-bar ' + (d.v >= 0 ? "up" : "down") + '" x="' + (i * bw + 1).toFixed(1) + '" y="' + top.toFixed(1) + '" width="' + Math.max(1, bw - 2).toFixed(1) + '" height="' + hgt.toFixed(1) + '" rx="2"><title>' + U.esc(d.x + ": " + fmt(d.v)) + "</title></rect>";
      });
      s += '<text class="ch-xlab" x="0" y="' + (H - 6) + '">' + U.esc(data[0].x) + '</text><text class="ch-xlab" x="' + (W - padR) + '" y="' + (H - 6) + '" text-anchor="end">' + U.esc(data[data.length - 1].x) + "</text></svg>";
      host.innerHTML = s;
    }
    draw();
    return { update(nd) { data = nd; draw(); } };
  }

  LC.Chart = { line, bars, sparkline, niceTicks, UP, DOWN };
})(typeof window !== "undefined" ? window : globalThis);
