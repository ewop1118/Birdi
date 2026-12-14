/* Lucky City · games/plinko.js
   "Neon Plinko": drop a ball through a triangle of pegs into a row of multiplier slots.
   8, 12 or 16 rows; low, medium or high risk.

   Fairness: the ball goes left or right at every peg with equal probability, so landing in slot k
   (counting from the left) has probability C(rows, k) / 2^rows. The whole path is drawn from the
   random generator the moment you press DROP and saved with the bet (Economy.stage), and the
   animation replays exactly that path. Closing the page mid-drop settles the saved result on the
   next visit, so animation timing can never change or repeat a payout. Plinko.logic is pure and
   tested in Node (tests/logic.test.js). */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const CFG = () => LC.CONFIG.games.plinko;
  const RISKS = ["low", "medium", "high"];

  /* ================= Logic ================= */
  function choose(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; }
  const logic = {
    RISKS,
    /** Full multiplier list for a board, left to right (rows + 1 slots). */
    table(rows, risk) {
      const half = CFG().tables[rows][risk];
      return half.concat(half.slice(0, rows / 2).reverse());
    },
    prob(rows, k) { return choose(rows, k) / Math.pow(2, rows); },
    /** Expected return per $1 (about 0.97–0.98 for every table). */
    rtp(rows, risk) { return logic.table(rows, risk).reduce((a, m, k) => a + m * logic.prob(rows, k), 0); },
    /** One bounce per row: 0 = left, 1 = right. */
    path(rows, rnd) { const r = rnd || U.random, p = []; for (let i = 0; i < rows; i++) p.push(r() < 0.5 ? 0 : 1); return p; },
    slot(path) { return path.reduce((a, b) => a + b, 0); },
    payout(bet, mult) { return Math.floor(bet * mult + 1e-9); },
    /** Decide a whole drop. */
    drop(bet, rows, risk, rnd) {
      const path = logic.path(rows, rnd), k = logic.slot(path), mult = logic.table(rows, risk)[k];
      return { path, k, mult, payout: logic.payout(bet, mult) };
    },
    /** Chance that a drop returns more than the bet. */
    profitChance(rows, risk) { return logic.table(rows, risk).reduce((a, m, k) => a + (m > 1 ? logic.prob(rows, k) : 0), 0); },
  };

  const fmtMult = (m) => (m >= 1000 ? m / 1000 + "K" : m >= 100 ? String(Math.round(m)) : String(m));
  const slotTier = (m) => (m >= 10 ? 4 : m >= 3 ? 3 : m >= 1.3 ? 2 : m >= 1 ? 1 : 0);

  /* ================= UI ================= */
  const S = () => LC.state;
  let el, canvas, ctx, slotsEl, betCtl, dropBtn, rowsSeg, riskSeg, recentEl, payEl, statsEl, bigMult, board, cabinet;
  let rows = 12, risk = "medium";
  let geo = null, pegCache = null, ball = null, glows = new Map(), ripples = [], raf = null, busy = false;

  function prefs() {
    const p = S().lastResults.plinko;
    if (!p) S().lastResults.plinko = { rows: 12, risk: "medium", recent: [] };
    return S().lastResults.plinko;
  }

  function render(host) {
    el = host;
    const p = prefs();
    rows = CFG().rows.includes(p.rows) ? p.rows : 12;
    risk = RISKS.includes(p.risk) ? p.risk : "medium";

    host.append(LC.UI.gameHeader("Neon Plinko", "Drop the ball, watch it bounce, collect the multiplier it lands on.", help));
    const wrap = U.h("div.game-layout");
    cabinet = U.h("div.plinko-cabinet.panel");
    cabinet.innerHTML =
      '<div class="pk-marquee"><span class="pk-sign">NEON <b>PLINKO</b></span><div class="pk-last" aria-live="polite"><span>Last</span><b>–</b></div></div>' +
      '<div class="pk-board"><canvas aria-label="Plinko board" role="img"></canvas><div class="pk-slots" role="list"></div><div class="pk-bigmult" aria-hidden="true"></div></div>' +
      '<div class="pk-deck">' +
      '<div class="pk-opts">' +
      '<div class="pk-opt"><span class="opt-label">Rows</span><div class="seg" role="radiogroup" aria-label="Rows" data-seg="rows">' + CFG().rows.map((r) => '<button type="button" role="radio" data-v="' + r + '">' + r + "</button>").join("") + "</div></div>" +
      '<div class="pk-opt"><span class="opt-label">Risk</span><div class="seg" role="radiogroup" aria-label="Risk" data-seg="risk">' + RISKS.map((r) => '<button type="button" role="radio" data-v="' + r + '">' + r[0].toUpperCase() + r.slice(1) + "</button>").join("") + "</div></div>" +
      "</div></div>";
    board = U.$(".pk-board", cabinet);
    canvas = U.$("canvas", cabinet);
    ctx = canvas.getContext("2d");
    slotsEl = U.$(".pk-slots", cabinet);
    bigMult = U.$(".pk-bigmult", cabinet);
    rowsSeg = U.$('[data-seg="rows"]', cabinet);
    riskSeg = U.$('[data-seg="risk"]', cabinet);
    const deck = U.$(".pk-deck", cabinet);
    betCtl = LC.UI.betControl({ options: CFG().bets, value: S().lastResults.plinkoBet || 20, onChange: (v) => { S().lastResults.plinkoBet = v; paintSide(); paintSlots(); } });
    dropBtn = U.h("button.drop-btn", { type: "button", "aria-label": "Drop ball (Space)", html: "<span>DROP</span>" });
    dropBtn.addEventListener("click", drop);
    deck.prepend(betCtl.el);
    deck.append(dropBtn);

    rowsSeg.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b && !busy) { rows = Number(b.dataset.v); LC.Audio.play("click"); changed(); } });
    riskSeg.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b && !busy) { risk = b.dataset.v; LC.Audio.play("click"); changed(); } });
    slotsEl.addEventListener("click", (e) => { const s = e.target.closest("[data-k]"); if (s) slotInfo(Number(s.dataset.k)); });

    const side = U.h("aside.game-side.panel");
    side.innerHTML =
      '<div class="pk-stats"></div>' +
      '<h3 class="side-title">' + LC.UI.icon("history") + 'Last 10 drops</h3><div class="pk-recent"></div>' +
      '<h3 class="side-title">' + LC.UI.icon("star") + 'Potential payouts</h3><div class="pk-pay"></div>';
    statsEl = U.$(".pk-stats", side);
    recentEl = U.$(".pk-recent", side);
    payEl = U.$(".pk-pay", side);

    wrap.append(cabinet, side);
    host.append(wrap);

    if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => layout()).observe(board);
    root.addEventListener("resize", () => layout());
    document.addEventListener("keydown", (e) => {
      if (LC.Nav.current() !== "plinko" || LC.UI.modalOpen() || /input|textarea|select/i.test(document.activeElement.tagName)) return;
      if ((e.code === "Space" && document.activeElement.tagName !== "BUTTON") || (e.key === "Enter" && document.activeElement === document.body)) { e.preventDefault(); drop(); }
    });
    changed(true);
  }

  function changed(first) {
    const p = prefs();
    p.rows = rows; p.risk = risk;
    if (!first) LC.Storage.save();
    U.$$("[data-v]", rowsSeg).forEach((b) => { const on = Number(b.dataset.v) === rows; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
    U.$$("[data-v]", riskSeg).forEach((b) => { const on = b.dataset.v === risk; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
    cabinet.dataset.risk = risk;
    glows.clear(); ripples = [];
    paintSlots();
    layout();
    paintSide();
  }

  function paintSlots() {
    const t = logic.table(rows, risk), bet = betCtl ? betCtl.get() : 10;
    slotsEl.style.setProperty("--n", rows + 1);
    slotsEl.innerHTML = t.map((m, k) => '<button type="button" class="pk-slot t' + slotTier(m) + '" data-k="' + k + '" role="listitem" aria-label="Slot ' + (k + 1) + ": " + m + "×, pays " + U.fmt(logic.payout(bet, m)) + '"><span>' + fmtMult(m) + "</span></button>").join("");
  }

  function paintSide() {
    if (!statsEl) return;
    const g = S().games.plinko, bet = betCtl.get(), t = logic.table(rows, risk);
    statsEl.innerHTML = '<div class="pk-stat-grid">' +
      LC.UI.stat("Balance", U.fmt(S().wallet.balance), "gold") +
      LC.UI.stat("Current bet", U.fmt(bet)) +
      LC.UI.stat(rows + " rows · risk", risk[0].toUpperCase() + risk.slice(1)) +
      LC.UI.stat("Plinko earnings", U.fmtSigned(g.net), g.net > 0 ? "pos" : g.net < 0 ? "neg" : "") +
      "</div>";
    const recent = prefs().recent;
    recentEl.innerHTML = recent.length
      ? '<div class="pk-chips">' + recent.map((r) => '<span class="pk-chip t' + slotTier(r.m) + '" title="' + r.rows + " rows · " + r.risk + " · " + U.fmt(r.win) + '">' + fmtMult(r.m) + "×</span>").join("") + "</div>"
      : '<div class="empty small"><b>No drops yet</b><span>Pick a bet and press DROP.</span></div>';
    const max = Math.max(...t), center = t[rows / 2];
    payEl.innerHTML = '<ul class="pk-paylist">' +
      "<li><span>Top slot (" + fmtMult(max) + "×)</span><b>" + U.fmt(logic.payout(bet, max)) + "</b></li>" +
      "<li><span>Center slot (" + center + "×)</span><b>" + U.fmt(logic.payout(bet, center)) + "</b></li>" +
      "<li><span>Chance to profit</span><b>" + U.pct(logic.profitChance(rows, risk), 1) + "</b></li>" +
      "<li><span>Return to player</span><b>" + U.pct(logic.rtp(rows, risk), 1) + "</b></li>" +
      '</ul><p class="muted small">Tap a slot under the board to see its exact payout and odds.</p>';
  }

  function slotInfo(k) {
    const m = logic.table(rows, risk)[k], bet = betCtl.get(), p = logic.prob(rows, k);
    LC.UI.toast(m + "× pays " + U.fmt(logic.payout(bet, m)) + " on a " + U.fmt(bet) + " bet. Chance: " + (p < 0.001 ? "1 in " + U.num(Math.round(1 / p)) : U.pct(p, 1)) + ".", { title: "Slot " + (k + 1), icon: "info", ms: 2800 });
  }

  /* ---------- Board geometry & drawing ---------- */
  function layout() {
    if (!canvas || !board.clientWidth) return;
    const W = board.clientWidth;
    const gapK = rows >= 16 ? 0.9 : rows >= 12 ? 0.86 : 0.8;
    // Keep the DROP button on screen on short laptop screens (e.g. Chromebooks): cap the board height.
    const vh = root.innerHeight || 800, maxH = root.innerWidth > 700 ? Math.max(300, vh - 330) : Infinity;
    const sp = Math.min(W / (rows + 2), maxH / (0.95 + rows * gapK));
    const rowGap = sp * gapK;
    const top = sp * 0.95;
    const H = Math.round(top + rows * rowGap - rowGap * 0.15);
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.height = H + "px";
    geo = { W, H, sp, rowGap, top, dpr, pegR: Math.max(2.2, sp * 0.11), ballR: Math.max(4, sp * 0.23) };
    slotsEl.style.setProperty("--pad", Math.max(0, (W - sp * (rows + 1)) / 2) + "px");
    pegCache = null;
    draw();
  }
  const pegX = (r, j) => geo.W / 2 + (j - (r + 2) / 2) * geo.sp;
  const pegY = (r) => geo.top + r * geo.rowGap;

  function buildPegCache() {
    const c = document.createElement("canvas");
    c.width = canvas.width; c.height = canvas.height;
    const x = c.getContext("2d");
    x.scale(geo.dpr, geo.dpr);
    for (let r = 0; r < rows; r++) for (let j = 0; j < r + 3; j++) {
      const px = pegX(r, j), py = pegY(r);
      const g = x.createRadialGradient(px - geo.pegR * 0.3, py - geo.pegR * 0.3, 0, px, py, geo.pegR);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.6, "#cfd6ea"); g.addColorStop(1, "#7a84a8");
      x.fillStyle = g;
      x.beginPath(); x.arc(px, py, geo.pegR, 0, Math.PI * 2); x.fill();
    }
    pegCache = c;
  }

  function draw() {
    if (!geo) return;
    if (!pegCache) buildPegCache();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(pegCache, 0, 0);
    ctx.setTransform(geo.dpr, 0, 0, geo.dpr, 0, 0);
    const neon = risk === "high" ? "255,72,170" : risk === "low" ? "61,255,197" : "79,227,255";
    // lit pegs
    glows.forEach((v, key) => {
      const [r, j] = key.split(",").map(Number);
      const px = pegX(r, j), py = pegY(r);
      ctx.save();
      ctx.shadowColor = "rgba(" + neon + "," + v + ")"; ctx.shadowBlur = 16 * v;
      ctx.fillStyle = "rgba(" + neon + "," + (0.35 + v * 0.65) + ")";
      ctx.beginPath(); ctx.arc(px, py, geo.pegR * (1 + v * 0.5), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    // ripples
    ripples.forEach((rp) => {
      ctx.strokeStyle = "rgba(" + neon + "," + (1 - rp.p) * 0.7 + ")";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, geo.pegR + rp.p * geo.sp * 0.5, 0, Math.PI * 2); ctx.stroke();
    });
    if (ball) {
      // trail
      ball.trail.forEach((t, i) => {
        const a = (i + 1) / ball.trail.length;
        ctx.fillStyle = "rgba(255,212,94," + a * 0.25 + ")";
        ctx.beginPath(); ctx.arc(t.x, t.y, geo.ballR * (0.4 + a * 0.5), 0, Math.PI * 2); ctx.fill();
      });
      const g = ctx.createRadialGradient(ball.x - geo.ballR * 0.35, ball.y - geo.ballR * 0.4, 0, ball.x, ball.y, geo.ballR);
      g.addColorStop(0, "#fffbe6"); g.addColorStop(0.45, "#ffd45e"); g.addColorStop(1, "#b07a12");
      ctx.save();
      ctx.shadowColor = "rgba(255,200,80,.85)"; ctx.shadowBlur = 14;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, geo.ballR, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  /** Waypoints of the drop, in board units (x: peg spacings from center, y: rows). */
  function waypoints(path) {
    const pts = [{ x: (U.random() - 0.5) * 0.16, y: -1.15, bounce: 0 }];
    let x = 0;
    for (let r = 0; r < rows; r++) {
      const dir = path[r] ? 1 : -1;
      pts.push({ x: x - dir * 0.12, y: r, peg: [r, x + (r + 2) / 2], bounce: 0.75 + U.random() * 0.5 });
      x += dir * 0.5;
    }
    pts.push({ x, y: rows - 0.2, bounce: 0.6, end: true });
    return pts;
  }
  const toPx = (p) => ({ x: geo.W / 2 + p.x * geo.sp, y: p.end ? geo.H - geo.ballR - 1 : geo.top + p.y * geo.rowGap - geo.pegR - geo.ballR * 0.92 });

  /** Animate the ball along a decided path. Resolves on landing. */
  function animate(path) {
    return new Promise((resolve) => {
      const pts = waypoints(path);
      const fast = LC.motion.reduced();
      const segT = (fast ? 0.035 : rows >= 16 ? 0.105 : rows >= 12 ? 0.125 : 0.155) * 1000;
      let i = 0, t0 = performance.now();
      ball = { x: 0, y: 0, trail: [] };
      const durOf = (k) => (k === 0 ? segT * 1.8 : pts[k + 1] && pts[k + 1].end ? segT * 1.5 : segT);
      const tick = (now) => {
        // fade glows and ripples
        glows.forEach((v, k) => { const n = v - 0.06; if (n <= 0) glows.delete(k); else glows.set(k, n); });
        ripples = ripples.filter((r) => (r.p += 0.06) < 1);
        if (!geo) { raf = requestAnimationFrame(tick); return; }
        let u = (now - t0) / durOf(i);
        while (u >= 1 && i < pts.length - 1) {
          // reached waypoint i+1
          t0 += durOf(i); i++;
          const hit = pts[i];
          if (hit.peg) {
            glows.set(hit.peg.join(","), 1);
            const pp = { x: pegX(hit.peg[0], hit.peg[1]), y: pegY(hit.peg[0]) };
            if (!fast) ripples.push({ x: pp.x, y: pp.y, p: 0 });
            LC.Audio.play("peg", hit.peg[0] / rows);
          }
          if (i >= pts.length - 1) break;
          u = (now - t0) / durOf(i);
        }
        if (i >= pts.length - 1) {
          const end = toPx(pts[pts.length - 1]);
          ball.x = end.x; ball.y = end.y;
          draw();
          raf = null;
          resolve();
          return;
        }
        const a = toPx(pts[i]), b = toPx(pts[i + 1]);
        const v0 = -(pts[i].bounce || 0) * (b.y - a.y) * 0.9;
        const g = 2 * (b.y - a.y - v0);
        ball.x = a.x + (b.x - a.x) * u;
        ball.y = a.y + v0 * u + 0.5 * g * u * u;
        if (!fast) { ball.trail.push({ x: ball.x, y: ball.y }); if (ball.trail.length > 7) ball.trail.shift(); }
        draw();
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
  }

  /** Let lit pegs fade out after landing. */
  function settleGlow() {
    if (raf) return;
    const tick = () => {
      glows.forEach((v, k) => { const n = v - 0.05; if (n <= 0) glows.delete(k); else glows.set(k, n); });
      ripples = ripples.filter((r) => (r.p += 0.06) < 1);
      if (ball) { ball.trail.shift(); }
      draw();
      if (glows.size || ripples.length || (ball && ball.trail.length)) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- Play ---------- */
  let inFlight = null; // { res, k, mult, payout, bet } while a ball is falling

  async function drop() {
    if (busy) return;
    const amount = betCtl.get();
    const chk = LC.Economy.canBet(amount);
    if (!chk.ok) { LC.Audio.play("error"); LC.UI.toast(chk.reason, { type: "error", icon: "info" }); return; }
    if (!(await LC.UI.confirmBigBet(amount))) return;
    if (busy || !LC.Economy.placeBet("plinko", amount)) return;
    busy = true;
    el.classList.add("busy");
    setControls(true);
    U.$$(".pk-slot.hit, .pk-slot.miss", slotsEl).forEach((s) => s.classList.remove("hit", "miss"));
    bigMult.className = "pk-bigmult";

    // Decide everything now, save it with the bet, then animate it.
    const d = logic.drop(amount, rows, risk);
    const label = rows + " rows · " + risk[0].toUpperCase() + risk.slice(1) + " · " + d.mult + "×";
    const tags = [];
    if (d.k === 0 || d.k === rows) tags.push("plinko-edge");
    if (d.mult >= 10) tags.push("plinko-10x");
    if (rows === 16 && risk === "high" && (d.k === 0 || d.k === 16)) tags.push("jackpot");
    LC.UI.holdBalance();
    LC.Economy.stage("plinko", amount, d.payout, label, tags);
    const p = prefs();
    p.recent.unshift({ m: d.mult, k: d.k, rows, risk, win: d.payout });
    if (p.recent.length > 10) p.recent.length = 10;
    inFlight = { d, amount };
    paintSide();
    LC.Audio.play("whoosh");

    await animate(d.path);
    land(d, amount);
  }

  function land(d, amount) {
    if (!inFlight) return;
    inFlight = null;
    const slot = slotsEl.children[d.k];
    const win = d.mult >= 1 && d.payout > amount;
    if (slot) { slot.classList.remove("hit", "miss"); void slot.offsetWidth; slot.classList.add(win ? "hit" : "miss"); }
    LC.Audio.play("slot", d.mult);
    bigMult.textContent = d.mult + "×";
    bigMult.className = "pk-bigmult show t" + slotTier(d.mult);
    const last = U.$(".pk-last b", cabinet);
    last.textContent = d.mult + "×";
    last.className = "t" + slotTier(d.mult);
    settleGlow();
    const res = LC.Economy.commit("plinko");
    busy = false;
    el.classList.remove("busy");
    setControls(false);
    betCtl.refresh();
    paintSide();
    const sub = d.payout ? "Landed on " + d.mult + "× · " + U.fmt(d.payout) + " back" : "Landed on " + d.mult + "×";
    LC.Celebrate.result(board, res, { label: d.mult + "× slot", sub: res && res.net < 0 ? sub : null, coinsFrom: slot || board });
    LC.Nav.afterRound();
  }

  function setControls(off) {
    dropBtn.disabled = off;
    betCtl.setDisabled(off);
    U.$$("button", rowsSeg).concat(U.$$("button", riskSeg)).forEach((b) => (b.disabled = off));
  }

  /** Leaving the screen mid-drop: finish the round straight away (no celebration). */
  function onHide() {
    LC.Celebrate.dismiss();
    if (!inFlight) return;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    const { d } = inFlight;
    inFlight = null;
    const res = LC.Economy.commit("plinko");
    LC.UI.releaseBalance();
    busy = false;
    el.classList.remove("busy");
    setControls(false);
    ball = null;
    if (res) LC.UI.toast("Your ball landed on " + d.mult + "×" + (res.net >= 0 ? ": +" + U.fmt(res.payout) : "") + ".", { title: "Neon Plinko", icon: "info" });
  }

  function help() {
    LC.UI.modal({
      title: "How to play Neon Plinko",
      html: "<ol class='steps'><li>Set your <b>bet</b>, then choose <b>8, 12 or 16 rows</b> and a <b>risk</b> level.</li>" +
        "<li>Press <b>DROP</b> (or Space). The ball falls through the pegs, bouncing left or right at every row.</li>" +
        "<li>It lands in a slot at the bottom. You're paid <b>bet × that slot's multiplier</b>.</li></ol>" +
        "<p><b>Rows:</b> more rows means more bounces, a wider spread and bigger edge multipliers.<br><b>Risk:</b> low risk keeps most slots near 1×; high risk makes the middle slots pay very little and the edges pay huge.</p>" +
        "<p class='muted'>Every bounce is a fair 50/50, so the middle slots are hit most often and the edges are rare. Each board returns about 97–98% of bets over the long run. One ball at a time.</p>",
      actions: [{ label: "Let's drop", cls: "btn-gold" }],
    });
  }

  const Plinko = (LC.Plinko = { logic });
  if (root.document && LC.Nav) {
    LC.Nav.register("plinko", {
      render,
      onShow() { if (betCtl) { betCtl.refresh(); paintSide(); paintSlots(); requestAnimationFrame(layout); } },
      onHide,
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = Plinko;
})(typeof window !== "undefined" ? window : globalThis);
