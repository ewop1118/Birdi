/* Lucky City · games/roulette.js
   European single-zero roulette: straight-up numbers, red/black, odd/even, low/high, dozens and columns. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const CFG = () => LC.CONFIG.games.roulette;

  /* ================= Logic ================= */
  const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
  const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const LABELS = { red: "Red", black: "Black", odd: "Odd", even: "Even", low: "1 to 18", high: "19 to 36", d1: "1st 12", d2: "2nd 12", d3: "3rd 12", c1: "Column 1", c2: "Column 2", c3: "Column 3" };

  const logic = {
    WHEEL, REDS,
    color: (n) => (n === 0 ? "green" : REDS.has(n) ? "red" : "black"),
    spin: (rnd) => Math.floor((rnd || U.random)() * 37),
    label: (key) => (key[0] === "n" ? "Number " + key.slice(1) : LABELS[key] || key),
    kind(key) {
      if (key[0] === "n") return "straight";
      if (key[0] === "d") return "dozen";
      if (key[0] === "c") return "column";
      return "even";
    },
    wins(key, n) {
      if (key[0] === "n") return Number(key.slice(1)) === n;
      if (n === 0) return false;
      switch (key) {
        case "red": return REDS.has(n);
        case "black": return !REDS.has(n);
        case "odd": return n % 2 === 1;
        case "even": return n % 2 === 0;
        case "low": return n <= 18;
        case "high": return n >= 19;
        case "d1": return n <= 12;
        case "d2": return n >= 13 && n <= 24;
        case "d3": return n >= 25;
        case "c1": return n % 3 === 1;
        case "c2": return n % 3 === 2;
        case "c3": return n % 3 === 0;
      }
      return false;
    },
    /** Total returned (stake + winnings) for a set of bets { key: amount } on result n. */
    payout(bets, n) {
      let total = 0;
      for (const k in bets) if (logic.wins(k, n)) total += bets[k] * (CFG().pays[logic.kind(k)] + 1);
      return total;
    },
    total: (bets) => Object.values(bets).reduce((a, b) => a + b, 0),
  };

  /* ================= UI ================= */
  let el, wheelRot, ballRot, ballEl, tableEl, chipBar, totalEl, recentEl, histEl, resultEl, spinBtn, stage;
  let bets = {}, undo = [], chip = 10, spinning = false, wheelAngle = 0, ballAngle = 0;
  const S = () => LC.state;

  function wheelSvg() {
    const seg = 360 / 37, R = 150, r1 = 108;
    let s = '<svg viewBox="-160 -160 320 320" class="wheel-svg" aria-hidden="true"><circle r="158" fill="url(#rw-rim)"/><circle r="151" fill="#1a1208"/>';
    WHEEL.forEach((n, i) => {
      const a0 = (i * seg - 90) * Math.PI / 180, a1 = ((i + 1) * seg - 90) * Math.PI / 180;
      const p = (rad, a) => (rad * Math.cos(a)).toFixed(2) + "," + (rad * Math.sin(a)).toFixed(2);
      const fill = n === 0 ? "#0c8a4f" : REDS.has(n) ? "#b3122e" : "#141414";
      s += '<path d="M' + p(r1, a0) + " L" + p(R, a0) + " A" + R + "," + R + " 0 0 1 " + p(R, a1) + " L" + p(r1, a1) + " A" + r1 + "," + r1 + ' 0 0 0 ' + p(r1, a0) + 'Z" fill="' + fill + '" stroke="#c9a54a" stroke-width=".8"/>';
      const mid = (i + 0.5) * seg;
      s += '<text transform="rotate(' + mid.toFixed(2) + ') translate(0,-134)" text-anchor="middle" dominant-baseline="middle" font-size="11" font-weight="700" fill="#fff" font-family="Manrope, Arial, sans-serif">' + n + "</text>";
    });
    s += '<circle r="108" fill="url(#rw-bowl)" stroke="#c9a54a" stroke-width="1.5"/><circle r="70" fill="url(#rw-cone)" stroke="#8a6a1e" stroke-width="2"/>';
    for (let i = 0; i < 8; i++) s += '<rect x="-3" y="-68" width="6" height="44" rx="3" fill="url(#rw-gold)" transform="rotate(' + i * 45 + ')"/>';
    s += '<circle r="16" fill="url(#rw-gold)" stroke="#6d5214"/><circle r="6" fill="#fff6d6"/>';
    s += '<defs><radialGradient id="rw-rim"><stop offset=".85" stop-color="#3a2810"/><stop offset="1" stop-color="#d4af37"/></radialGradient>' +
      '<radialGradient id="rw-bowl"><stop offset="0" stop-color="#3b2a12"/><stop offset="1" stop-color="#1a1208"/></radialGradient>' +
      '<radialGradient id="rw-cone" cx=".4" cy=".35"><stop offset="0" stop-color="#7a5a22"/><stop offset="1" stop-color="#2a1d0a"/></radialGradient>' +
      '<linearGradient id="rw-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b3"/><stop offset=".5" stop-color="#d4af37"/><stop offset="1" stop-color="#7a5a12"/></linearGradient></defs></svg>';
    return s;
  }

  function cellsHtml() {
    let h = '<button type="button" class="rt-cell zero green" data-bet="n0" style="--r:1/4;--c:1;--vr:1;--vc:3/6">0</button>';
    for (let n = 1; n <= 36; n++) {
      const r = 3 - ((n - 1) % 3), c = 2 + Math.floor((n - 1) / 3);
      const vr = 2 + Math.floor((n - 1) / 3), vc = 3 + ((n - 1) % 3);
      h += '<button type="button" class="rt-cell num ' + logic.color(n) + '" data-bet="n' + n + '" style="--r:' + r + ";--c:" + c + ";--vr:" + vr + ";--vc:" + vc + '"><span>' + n + "</span></button>";
    }
    [["c3", 1, 5], ["c2", 2, 4], ["c1", 3, 3]].forEach(([k, r, vc]) => (h += '<button type="button" class="rt-cell out col" data-bet="' + k + '" style="--r:' + r + ";--c:14;--vr:14;--vc:" + vc + '">2:1</button>'));
    [["d1", "2/6", "2/6"], ["d2", "6/10", "6/10"], ["d3", "10/14", "10/14"]].forEach(([k, c, vr]) => (h += '<button type="button" class="rt-cell out dozen" data-bet="' + k + '" style="--r:4;--c:' + c + ";--vr:" + vr + ';--vc:2"><span>' + LABELS[k] + "</span></button>"));
    [["low", "2/4", "2/4"], ["even", "4/6", "4/6"], ["red", "6/8", "6/8"], ["black", "8/10", "8/10"], ["odd", "10/12", "10/12"], ["high", "12/14", "12/14"]].forEach(([k, c, vr]) => {
      const inner = k === "red" || k === "black" ? '<i class="diamond-mark ' + k + '"></i>' : "<span>" + LABELS[k] + "</span>";
      h += '<button type="button" class="rt-cell out even-bet ' + k + '" data-bet="' + k + '" aria-label="' + LABELS[k] + '" style="--r:5;--c:' + c + ";--vr:" + vr + ';--vc:1">' + inner + "</button>";
    });
    return h;
  }

  function render(host) {
    el = host;
    host.append(LC.UI.gameHeader("Roulette", "European single-zero wheel · Straight up pays 35 to 1", help));
    const wrap = U.h("div.game-layout");
    const main = U.h("div.game-main");
    stage = U.h("div.felt.roulette-stage");
    stage.innerHTML =
      '<div class="wheel-wrap"><div class="wheel-pointer"></div><div class="wheel-rot">' + wheelSvg() + '</div><div class="ball-rot"><i class="ball"></i></div>' +
      '<div class="wheel-result" aria-live="polite"></div></div>' +
      '<div class="roulette-info"><div class="recent-label">Last numbers</div><div class="recent-nums"></div><div class="rt-total"><span>Total bet</span><b>$0</b></div></div>';
    wheelRot = U.$(".wheel-rot", stage);
    ballRot = U.$(".ball-rot", stage);
    ballEl = U.$(".ball", stage);
    resultEl = U.$(".wheel-result", stage);
    recentEl = U.$(".recent-nums", stage);
    totalEl = U.$(".rt-total b", stage);

    tableEl = U.h("div.rt-table", { role: "group", "aria-label": "Betting table" });
    tableEl.innerHTML = cellsHtml();
    tableEl.addEventListener("click", (e) => { const c = e.target.closest("[data-bet]"); if (c) place(c.dataset.bet); });
    tableEl.addEventListener("contextmenu", (e) => { const c = e.target.closest("[data-bet]"); if (c) { e.preventDefault(); removeBet(c.dataset.bet); } });

    chipBar = U.h("div.chip-bar");
    const tools = U.h("div.rt-tools");
    tools.innerHTML =
      '<button type="button" class="btn btn-ghost btn-sm" data-tool="undo">' + LC.UI.icon("undo") + "<span>Undo</span></button>" +
      '<button type="button" class="btn btn-ghost btn-sm" data-tool="clear">' + LC.UI.icon("trash") + "<span>Clear</span></button>" +
      '<button type="button" class="btn btn-ghost btn-sm" data-tool="rebet">' + LC.UI.icon("redo") + "<span>Rebet</span></button>" +
      '<button type="button" class="btn btn-ghost btn-sm" data-tool="double"><b>2×</b><span>Double</span></button>';
    tools.addEventListener("click", (e) => { const b = e.target.closest("[data-tool]"); if (b && !spinning) tool(b.dataset.tool); });
    spinBtn = U.h("button.btn.btn-gold.btn-lg.rt-spin", { type: "button", text: "Spin" });
    spinBtn.addEventListener("click", spin);

    const ctl = U.h("div.table-controls.roulette-controls", null, chipBar, tools, spinBtn);
    main.append(stage, U.h("div.rt-scroll", null, tableEl), ctl);

    const side = U.h("aside.game-side.panel");
    side.innerHTML = '<h3 class="side-title">' + LC.UI.icon("history") + 'Recent spins</h3><div class="side-hist"></div>' +
      '<h3 class="side-title">' + LC.UI.icon("info") + "Payouts</h3><ul class='rules'><li>Single number <b>35:1</b></li><li>Dozen or column <b>2:1</b></li><li>Red/Black, Odd/Even, 1–18/19–36 <b>1:1</b></li><li>Zero loses every outside bet</li></ul>";
    histEl = U.$(".side-hist", side);
    wrap.append(main, side);
    host.append(wrap);
    renderChips(); renderRecent(); renderHistory(); paintBets();
  }

  function renderChips() {
    const max = LC.Economy.maxBet();
    const list = CFG().chips.filter((c) => c <= max);
    if (!list.includes(chip)) chip = list[0];
    chipBar.innerHTML = '<span class="chip-bar-label">Chip</span>' + list.map((c) => '<button type="button" class="casino-chip v' + c + (c === chip ? " sel" : "") + '" data-chip="' + c + '" aria-pressed="' + (c === chip) + '" aria-label="Chip ' + U.fmt(c) + '"><span>' + U.fmtShort(c).replace("$", "") + "</span></button>").join("");
    U.$$("[data-chip]", chipBar).forEach((b) => b.addEventListener("click", () => { chip = Number(b.dataset.chip); LC.Audio.play("chip"); renderChips(); }));
  }
  function renderRecent() {
    const nums = (S().lastResults.rouletteNums || []).slice(0, 12);
    recentEl.innerHTML = nums.length ? nums.map((n, i) => '<span class="rn ' + logic.color(n) + (i === 0 ? " latest" : "") + '">' + n + "</span>").join("") : '<span class="muted small">No spins yet</span>';
  }
  function renderHistory() { histEl.innerHTML = LC.UI.historyList(LC.UI.gameHistory("roulette", 8), { emptyTitle: "No spins yet", emptyText: "Tap the table to place chips." }); }

  let lastDecorated = 0;
  function paintBets() {
    U.$$(".payout-tag", tableEl).forEach((t) => t.remove());
    U.$$(".stack.won, .stack.swept", tableEl).forEach((st) => st.remove());
    U.$$(".rt-cell", tableEl).forEach((c) => {
      const k = c.dataset.bet, amt = bets[k];
      let stack = U.$(".stack", c);
      if (amt) {
        if (!stack) { stack = U.h("span.stack"); c.append(stack); }
        stack.textContent = U.fmtShort(amt).replace("$", "");
        stack.className = "stack v" + chipFor(amt);
      } else if (stack) stack.remove();
    });
    const t = logic.total(bets);
    totalEl.textContent = U.fmt(t);
    spinBtn.disabled = spinning || t === 0;
  }
  function chipFor(a) { let v = CFG().chips[0]; CFG().chips.forEach((c) => { if (a >= c) v = c; }); return v; }

  function place(key) {
    if (spinning) return;
    U.$$(".rt-cell.hit", tableEl).forEach((c) => c.classList.remove("hit"));
    const t = logic.total(bets) + chip;
    if (t > S().wallet.balance) { LC.Audio.play("error"); return LC.UI.toast("Not enough money for another " + U.fmt(chip) + " chip. You have " + U.fmt(S().wallet.balance) + ".", { type: "error" }); }
    if (t > LC.Economy.maxBet()) { LC.Audio.play("error"); return LC.UI.toast("Table limit is " + U.fmt(LC.Economy.maxBet()) + " per spin (" + LC.Economy.vipTier().name + " VIP).", { type: "error" }); }
    bets[key] = (bets[key] || 0) + chip;
    undo.push({ key, amt: chip });
    LC.Audio.play("chip");
    paintBets();
  }
  function removeBet(key) {
    if (spinning || !bets[key]) return;
    delete bets[key];
    undo = undo.filter((u) => u.key !== key);
    LC.Audio.play("chip"); paintBets();
  }
  function tool(t) {
    if (t === "undo") { const u = undo.pop(); if (u) { bets[u.key] -= u.amt; if (bets[u.key] <= 0) delete bets[u.key]; LC.Audio.play("chip"); } }
    if (t === "clear") { bets = {}; undo = []; LC.Audio.play("chip"); }
    if (t === "rebet" || t === "double") {
      const src = t === "rebet" ? S().lastResults.rouletteBets : bets;
      if (!src || !Object.keys(src).length) return LC.UI.toast(t === "rebet" ? "No previous bet to repeat." : "Place some chips first.", { icon: "info" });
      const next = {};
      for (const k in src) next[k] = src[k] * (t === "double" ? 2 : 1);
      const total = logic.total(next);
      if (total > S().wallet.balance) { LC.Audio.play("error"); return LC.UI.toast("That needs " + U.fmt(total) + ". You have " + U.fmt(S().wallet.balance) + ".", { type: "error" }); }
      if (total > LC.Economy.maxBet()) { LC.Audio.play("error"); return LC.UI.toast("That's over your table limit of " + U.fmt(LC.Economy.maxBet()) + ".", { type: "error" }); }
      bets = next; undo = Object.keys(next).map((k) => ({ key: k, amt: next[k] }));
      LC.Audio.play("chip");
    }
    paintBets();
  }

  async function spin() {
    if (spinning) return;
    const total = logic.total(bets);
    if (!total) return LC.UI.toast("Place a chip on the table first.", { icon: "info" });
    const chk = LC.Economy.canBet(total);
    if (!chk.ok) { LC.Audio.play("error"); return LC.UI.toast(chk.reason, { type: "error" }); }
    if (!(await LC.UI.confirmBigBet(total))) return;
    if (!LC.Economy.placeBet("roulette", total)) return;
    spinning = true; el.classList.add("busy"); paintBets();
    U.$$(".rt-cell.hit", tableEl).forEach((c) => c.classList.remove("hit"));
    resultEl.classList.remove("show");

    const n = logic.spin();
    const payout = logic.payout(bets, n);
    const winners = Object.keys(bets).filter((k) => logic.wins(k, n));
    const tags = winners.some((k) => k[0] === "n") ? ["straight"] : [];
    const placed = Object.keys(bets).map((k) => logic.label(k)).slice(0, 3).join(", ") + (Object.keys(bets).length > 3 ? "…" : "");
    const detail = n + " " + logic.color(n) + " · " + placed;
    LC.UI.holdBalance();
    LC.Economy.stage("roulette", total, payout, detail, tags);
    S().lastResults.rouletteBets = Object.assign({}, bets);

    // Wheel turns clockwise and lands the winning pocket under the pointer; the ball runs the other way.
    const seg = 360 / 37, idx = WHEEL.indexOf(n);
    const base = -(idx * seg + seg / 2);
    let wt = wheelAngle + 360 * 3;
    wt += (((base - wt) % 360) + 360) % 360;
    let bt = ballAngle - 360 * 5;
    bt -= ((bt % 360) + 360) % 360;
    const dur = LC.motion.d(4200);
    LC.Audio.play("whoosh");
    wheelRot.style.transition = "transform " + dur + "ms cubic-bezier(.12,.6,.18,1)";
    ballRot.style.transition = "transform " + dur + "ms cubic-bezier(.2,.55,.25,1)";
    ballEl.classList.remove("settled"); void ballEl.offsetWidth; ballEl.classList.add("rolling");
    wheelRot.style.transform = "rotate(" + wt + "deg)";
    ballRot.style.transform = "rotate(" + bt + "deg)";
    wheelAngle = wt; ballAngle = bt;
    if (dur > 500) {
      const ticks = setInterval(() => LC.Audio.play("tick"), 140);
      setTimeout(() => clearInterval(ticks), dur - 900);
      setTimeout(() => LC.Audio.play("ball"), dur - 700);
    }
    await U.waitRaw(dur + 80);
    ballEl.classList.remove("rolling"); ballEl.classList.add("settled");

    // Dramatic reveal of the winning pocket
    LC.Audio.play("thud");
    resultEl.innerHTML = '<span class="wr-ring ' + logic.color(n) + '"></span><span class="wr-num ' + logic.color(n) + '">' + n + "</span><small>" + logic.color(n).toUpperCase() + (n ? " · " + (n % 2 ? "ODD" : "EVEN") + " · " + (n <= 18 ? "1–18" : "19–36") : "") + "</small>";
    resultEl.classList.remove("reveal"); void resultEl.offsetWidth;
    resultEl.classList.add("show", "reveal");
    stage.classList.remove("flash-red", "flash-black", "flash-green"); void stage.offsetWidth;
    stage.classList.add("flash-" + logic.color(n));
    const nums = S().lastResults.rouletteNums || [];
    nums.unshift(n); S().lastResults.rouletteNums = nums.slice(0, 20);
    renderRecent();
    U.$$(".rt-cell", tableEl).forEach((c) => { if (c.dataset.bet === "n" + n || winners.includes(c.dataset.bet)) c.classList.add("hit"); });
    // Your chips: winners glow and show what they paid, losers are swept off the table
    let firstWin = null;
    U.$$(".rt-cell", tableEl).forEach((c) => {
      const k = c.dataset.bet, stack = U.$(".stack", c);
      if (!stack || !bets[k]) return;
      if (winners.includes(k)) {
        const paid = logic.payout({ [k]: bets[k] }, n);
        stack.classList.add("won");
        c.append(U.h("span.payout-tag", { text: "+" + U.fmtShort(paid) }));
        if (!firstWin) firstWin = c;
      } else stack.classList.add("swept");
    });
    if (!winners.length && Object.keys(bets).length) setTimeout(() => LC.Audio.play("sweep"), 300);

    const res = LC.Economy.commit("roulette");
    const placedCount = Object.keys(bets).length;
    if (res) {
      const sub = res.net < 0 ? (winners.length ? "Winning chips paid " + U.fmt(payout) + ", the rest were swept" : placedCount === 1 ? "Your " + logic.label(Object.keys(bets)[0]) + " bet missed" : "None of your " + placedCount + " bets covered " + n) : null;
      LC.Celebrate.result(U.$(".roulette-info", stage), res, { label: res.net > 0 ? n + " " + logic.color(n) + " wins" : n + " " + logic.color(n), sub, coinsFrom: firstWin || resultEl });
    } else LC.UI.releaseBalance();
    bets = {}; undo = [];
    spinning = false; el.classList.remove("busy");
    totalEl.textContent = U.fmt(0); spinBtn.disabled = true;
    // Leave the decorated chips on the table for a moment, unless the player starts betting again
    const decorated = Date.now();
    lastDecorated = decorated;
    setTimeout(() => { if (lastDecorated === decorated && !spinning && !logic.total(bets)) { U.$$(".payout-tag", tableEl).forEach((t) => t.remove()); paintBets(); } }, LC.motion.d(2600) || 600);
    renderHistory(); renderChips();
    LC.Nav.afterRound();
  }

  function help() {
    LC.UI.modal({
      title: "How to play Roulette",
      html: "<ol class='steps'><li>Pick a chip value, then tap the table to place chips. Tap again to add more. Right-click (or use Undo) to take chips back.</li>" +
        "<li>Bet on a <b>single number</b> (pays 35:1), a <b>dozen</b> or <b>column</b> (2:1), or <b>red/black</b>, <b>odd/even</b>, <b>1–18/19–36</b> (1:1).</li>" +
        "<li>Press <b>Spin</b>. The ball lands on one of 37 pockets, 0 to 36.</li>" +
        "<li>Zero is green: every outside bet loses on 0, only a bet on 0 itself wins.</li>" +
        "<li><b>Rebet</b> repeats your last spin's chips; <b>Double</b> doubles what's on the table.</li></ol>" +
        "<p class='muted'>The single zero gives the house a 2.7% edge on every bet.</p>",
      actions: [{ label: "Place my chips", cls: "btn-gold" }],
    });
  }

  const Roulette = (LC.Roulette = { logic });
  if (root.document && LC.Nav) {
    LC.Nav.register("roulette", {
      render,
      onShow() { if (chipBar) { renderChips(); renderHistory(); paintBets(); } },
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = Roulette;
})(typeof window !== "undefined" ? window : globalThis);
