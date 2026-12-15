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
  let geo = null, pegCache = null, glows = new Map(), ripples = [], raf = null, ballsSeg = null, liveEl = null;
  const MAX_BALLS = 40; // balls in the air at once

  function prefs() {
    const p = S().lastResults.plinko;
    if (!p) S().lastResults.plinko = { rows: 12, risk: "medium", recent: [] };
    const q = S().lastResults.plinko;
    if (![1, 5, 10, 25].includes(q.balls)) q.balls = 1;
    return q;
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
      '<div class="pk-marquee"><span class="pk-sign">NEON <b>PLINKO</b></span><div class="pk-live" aria-live="polite" hidden></div><div class="pk-last" aria-live="polite"><span>Last</span><b>–</b></div></div>' +
      '<div class="pk-board"><canvas aria-label="Plinko board" role="img"></canvas><div class="pk-slots" role="list"></div><div class="pk-bigmult" aria-hidden="true"></div></div>' +
      '<div class="pk-deck">' +
      '<div class="pk-opts">' +
      '<div class="pk-opt"><span class="opt-label">Rows</span><div class="seg" role="radiogroup" aria-label="Rows" data-seg="rows">' + CFG().rows.map((r) => '<button type="button" role="radio" data-v="' + r + '">' + r + "</button>").join("") + "</div></div>" +
      '<div class="pk-opt"><span class="opt-label">Risk</span><div class="seg" role="radiogroup" aria-label="Risk" data-seg="risk">' + RISKS.map((r) => '<button type="button" role="radio" data-v="' + r + '">' + r[0].toUpperCase() + r.slice(1) + "</button>").join("") + "</div></div>" +
      '<div class="pk-opt"><span class="opt-label">Balls per drop</span><div class="seg" role="radiogroup" aria-label="Balls per drop" data-seg="balls">' + [1, 5, 10, 25].map((n) => '<button type="button" role="radio" data-v="' + n + '">' + (n === 1 ? "1" : "×" + n) + "</button>").join("") + "</div></div>" +
      "</div></div>";
    board = U.$(".pk-board", cabinet);
    canvas = U.$("canvas", cabinet);
    ctx = canvas.getContext("2d");
    slotsEl = U.$(".pk-slots", cabinet);
    bigMult = U.$(".pk-bigmult", cabinet);
    rowsSeg = U.$('[data-seg="rows"]', cabinet);
    riskSeg = U.$('[data-seg="risk"]', cabinet);
    ballsSeg = U.$('[data-seg="balls"]', cabinet);
    liveEl = U.$(".pk-live", cabinet);
    const deck = U.$(".pk-deck", cabinet);
    betCtl = LC.UI.betControl({ options: CFG().bets, value: S().lastResults.plinkoBet || 20, onChange: (v) => { S().lastResults.plinkoBet = v; paintSide(); paintSlots(); } });
    dropBtn = U.h("button.drop-btn", { type: "button", "aria-label": "Drop ball (Space). Hold to keep dropping", html: "<span>DROP</span><small>hold to spam</small>" });
    // Click drops once; holding the button keeps dropping until you let go.
    let holdTimer = null, repeating = false;
    const stopHold = () => { clearTimeout(holdTimer); clearInterval(holdTimer); holdTimer = null; };
    dropBtn.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      repeating = false; stopHold();
      holdTimer = setTimeout(() => { repeating = true; drop(); holdTimer = setInterval(() => drop(), 140); }, 380);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => dropBtn.addEventListener(ev, stopHold));
    dropBtn.addEventListener("click", () => { if (repeating) { repeating = false; return; } drop(); });
    deck.prepend(betCtl.el);
    deck.append(dropBtn);

    rowsSeg.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b && !balls.length) { rows = Number(b.dataset.v); LC.Audio.play("click"); changed(); } });
    riskSeg.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b && !balls.length) { risk = b.dataset.v; LC.Audio.play("click"); changed(); } });
    ballsSeg.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) { prefs().balls = Number(b.dataset.v); LC.Audio.play("click"); changed(); } });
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
    U.$$("[data-v]", ballsSeg).forEach((b) => { const on = Number(b.dataset.v) === p.balls; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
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
    balls.forEach((ball) => {
      if (!ball.started) return;
      ball.trail.forEach((t, k) => {
        const a = (k + 1) / ball.trail.length;
        ctx.fillStyle = "rgba(255,212,94," + a * 0.25 + ")";
        ctx.beginPath(); ctx.arc(t.x, t.y, geo.ballR * (0.4 + a * 0.5), 0, Math.PI * 2); ctx.fill();
      });
      const g = ctx.createRadialGradient(ball.x - geo.ballR * 0.35, ball.y - geo.ballR * 0.4, 0, ball.x, ball.y, geo.ballR);
      g.addColorStop(0, "#fffbe6"); g.addColorStop(0.45, "#ffd45e"); g.addColorStop(1, "#b07a12");
      ctx.save();
      if (balls.length < 12) { ctx.shadowColor = "rgba(255,200,80,.85)"; ctx.shadowBlur = 14; }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ball.x, ball.y, geo.ballR, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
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

  /* ---------- Balls in flight ---------- */
  // Every ball is decided and saved the moment it is dropped (bet taken, result staged), then animated.
  const balls = [];
  let seq = 0, lastPeg = 0, spree = null, confirmedAt = 0, confirmedAmt = 0;
  const segTime = () => (LC.motion.reduced() ? 0.035 : rows >= 16 ? 0.105 : rows >= 12 ? 0.125 : 0.155) * 1000;

  function launch(ball) {
    ball.pts = waypoints(ball.d.path);
    ball.i = 0; ball.t0 = performance.now(); ball.trail = []; ball.started = true;
    ball.segT = segTime();
    const p0 = toPx(ball.pts[0]); ball.x = p0.x; ball.y = p0.y;
    if (!raf) raf = requestAnimationFrame(loop);
  }
  const durOf = (b, k) => (k === 0 ? b.segT * 1.8 : b.pts[k + 1] && b.pts[k + 1].end ? b.segT * 1.5 : b.segT);

  function loop(now) {
    raf = null;
    glows.forEach((v, k) => { const n = v - 0.06; if (n <= 0) glows.delete(k); else glows.set(k, n); });
    ripples = ripples.filter((r) => (r.p += 0.06) < 1);
    if (geo) {
      const fast = LC.motion.reduced();
      for (const b of balls.slice()) {
        if (!b.started) continue;
        let u = (now - b.t0) / durOf(b, b.i);
        while (u >= 1 && b.i < b.pts.length - 1) {
          b.t0 += durOf(b, b.i); b.i++;
          const hit = b.pts[b.i];
          if (hit.peg) {
            glows.set(hit.peg.join(","), 1);
            if (!fast && ripples.length < 24) ripples.push({ x: pegX(hit.peg[0], hit.peg[1]), y: pegY(hit.peg[0]), p: 0 });
            if (now - lastPeg > 35) { lastPeg = now; LC.Audio.play("peg", hit.peg[0] / rows); }
          }
          if (b.i >= b.pts.length - 1) break;
          u = (now - b.t0) / durOf(b, b.i);
        }
        if (b.i >= b.pts.length - 1) { land(b); continue; }
        const a = toPx(b.pts[b.i]), c = toPx(b.pts[b.i + 1]);
        const v0 = -(b.pts[b.i].bounce || 0) * (c.y - a.y) * 0.9;
        const g = 2 * (c.y - a.y - v0);
        b.x = a.x + (c.x - a.x) * u;
        b.y = a.y + v0 * u + 0.5 * g * u * u;
        if (!fast) { b.trail.push({ x: b.x, y: b.y }); if (b.trail.length > 6) b.trail.shift(); }
      }
      draw();
    }
    if (balls.length || glows.size || ripples.length) raf = requestAnimationFrame(loop);
  }

  /* ---------- Play ---------- */
  /** Drop the selected number of balls (or one, when called by hold-to-spam / Space). */
  async function drop() {
    if (LC.UI.modalOpen()) return;
    const n = prefs().balls || 1, amount = betCtl.get();
    const chk = LC.Economy.canBet(amount);
    if (!chk.ok) { LC.Audio.play("error"); LC.UI.toast(chk.reason, { type: "error", icon: "info" }); return; }
    if (balls.length >= MAX_BALLS) return; // board is full; keep spamming, more go in as balls land
    // Ask about a big bet once, then not again for 30 s at the same bet size
    const now = Date.now();
    if (!(confirmedAmt === amount && now - confirmedAt < 30000)) {
      const total = amount * Math.min(n, Math.floor(S().wallet.balance / amount) || 1);
      if (!(await LC.UI.confirmBigBet(total))) return;
      confirmedAmt = amount; confirmedAt = Date.now();
    }
    for (let k = 0; k < n; k++) {
      if (balls.length >= MAX_BALLS) break;
      const ok = LC.Economy.canBet(amount);
      if (!ok.ok) { if (k > 0) LC.UI.toast("Dropped " + k + " of " + n + ": " + ok.reason, { icon: "info" }); break; }
      if (!dropOne(amount, k * 90)) break;
    }
  }

  function dropOne(amount, delay) {
    if (!LC.Economy.placeBet("plinko", amount)) return false;
    const d = logic.drop(amount, rows, risk);
    const label = rows + " rows · " + risk[0].toUpperCase() + risk.slice(1) + " · " + d.mult + "×";
    const tags = [];
    if (d.k === 0 || d.k === rows) tags.push("plinko-edge");
    if (d.mult >= 10) tags.push("plinko-10x");
    if (rows === 16 && risk === "high" && (d.k === 0 || d.k === 16)) tags.push("jackpot");
    const key = "plinko:" + Date.now().toString(36) + (seq++).toString(36);
    LC.UI.holdBalance();
    LC.Economy.stage(key, amount, d.payout, label, tags);
    const p = prefs();
    p.recent.unshift({ m: d.mult, k: d.k, rows, risk, win: d.payout });
    if (p.recent.length > 10) p.recent.length = 10;
    const ball = { key, d, amount, started: false };
    balls.push(ball);
    if (!spree) { spree = { n: 0, bet: 0, paid: 0 }; bigMult.className = "pk-bigmult"; }
    spree.n++; spree.bet += amount;
    setControls();
    if (balls.length === 1) LC.Audio.play("whoosh");
    if (delay) setTimeout(() => { if (balls.includes(ball)) launch(ball); }, delay); else launch(ball);
    return true;
  }

  function land(ball) {
    const i = balls.indexOf(ball); if (i < 0) return;
    balls.splice(i, 1);
    const d = ball.d;
    const res = LC.Economy.commit(ball.key);
    const slot = slotsEl.children[d.k];
    const win = d.payout > ball.amount;
    if (slot) { slot.classList.remove("hit", "miss"); void slot.offsetWidth; slot.classList.add(win ? "hit" : "miss"); }
    LC.Audio.play("slot", d.mult);
    const last = U.$(".pk-last b", cabinet);
    last.textContent = d.mult + "×";
    last.className = "t" + slotTier(d.mult);
    if (spree) spree.paid += d.payout;
    const solo = spree && spree.n === 1 && !balls.length;
    const tier = res ? LC.Celebrate.tier(res) : "loss";
    if (solo || tier === "big" || tier === "jackpot") {
      // one ball on its own (or a huge hit): the full moment
      bigMult.textContent = d.mult + "×";
      bigMult.className = "pk-bigmult show t" + slotTier(d.mult);
      const sub = d.payout ? "Landed on " + d.mult + "× · " + U.fmt(d.payout) + " back" : "Landed on " + d.mult + "×";
      LC.Celebrate.result(board, res, { label: d.mult + "× slot", sub: res && res.net < 0 ? sub : null, coinsFrom: slot || board });
    } else {
      // many balls: a quick pop over the slot instead of a banner for every ball
      LC.UI.releaseBalance();
      if (slot && d.payout) popOver(slot, "+" + U.fmtShort(d.payout), win);
    }
    if (!balls.length) finishSpree(solo);
    betCtl.refresh();
    paintSide();
    setControls();
    LC.Nav.afterRound();
  }

  function popOver(slot, text, win) {
    const b = board.getBoundingClientRect(), r = slot.getBoundingClientRect();
    const t = U.h("span.pk-pop" + (win ? ".win" : ""), { text });
    t.style.left = r.left - b.left + r.width / 2 + "px";
    t.style.top = r.top - b.top + "px";
    board.append(t);
    setTimeout(() => t.remove(), 900);
  }

  function finishSpree(solo) {
    const sp = spree; spree = null;
    if (!sp || solo || sp.n < 2) return;
    const net = sp.paid - sp.bet;
    bigMult.textContent = (net >= 0 ? "+" : "−") + U.fmtShort(Math.abs(net));
    bigMult.className = "pk-bigmult show " + (net > 0 ? "t2" : "t0");
    LC.UI.toast(sp.n + " balls · bet " + U.fmt(sp.bet) + " · back " + U.fmt(sp.paid) + " · " + (net >= 0 ? "+" : "−") + U.fmt(Math.abs(net)), { title: net > 0 ? "Plinko spree: up!" : "Plinko spree", icon: "plinko", type: net > 0 ? "gold" : "", ms: 3600 });
  }

  /** Rows and risk change the board, so they lock while balls are falling. DROP never locks. */
  function setControls() {
    const off = balls.length > 0;
    U.$$("button", rowsSeg).concat(U.$$("button", riskSeg)).forEach((b) => (b.disabled = off));
    el.classList.toggle("busy", off);
    if (liveEl) { liveEl.hidden = !off; liveEl.innerHTML = off ? "<span>In play</span><b>" + balls.length + "</b>" : ""; }
  }

  /** Leaving the screen mid-drop: every ball in the air lands straight away (no celebration). */
  function onHide() {
    LC.Celebrate.dismiss();
    if (!balls.length) return;
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    let bet = 0, paid = 0;
    balls.splice(0).forEach((b) => { const r = LC.Economy.commit(b.key); if (r) { bet += r.bet; paid += r.payout; } LC.UI.releaseBalance(); });
    spree = null;
    LC.UI.renderBalance();
    setControls();
    if (bet) LC.UI.toast("Your balls landed: " + U.fmt(paid) + " back from " + U.fmt(bet) + " bet.", { title: "Neon Plinko", icon: "info" });
  }

  function help() {
    LC.UI.modal({
      title: "How to play Neon Plinko",
      html: "<ol class='steps'><li>Set your <b>bet</b>, then choose <b>8, 12 or 16 rows</b> and a <b>risk</b> level.</li>" +
        "<li>Press <b>DROP</b> (or Space). The ball falls through the pegs, bouncing left or right at every row.</li>" +
        "<li>It lands in a slot at the bottom. You're paid <b>bet × that slot's multiplier</b>.</li>" +
        "<li>Want more? Pick <b>×5, ×10 or ×25</b> balls per drop, tap DROP as fast as you like, or <b>hold DROP</b> (or Space) to keep dropping. Every ball is a separate bet, and you can never drop more than you can afford.</li></ol>" +
        "<p><b>Rows:</b> more rows means more bounces, a wider spread and bigger edge multipliers.<br><b>Risk:</b> low risk keeps most slots near 1×; high risk makes the middle slots pay very little and the edges pay huge.</p>" +
        "<p class='muted'>Every bounce is a fair 50/50, so the middle slots are hit most often and the edges are rare. Each board returns about 97–98% of bets over the long run. </p>",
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
