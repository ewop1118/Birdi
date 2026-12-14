/* Lucky City · games/slots.js
   "Golden Reels": 5 reels x 3 rows, 10 paylines, wild symbol, autoplay.
   The pure logic (Slots.logic) has no DOM access and is tested in Node. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const CFG = () => LC.CONFIG.games.slots;

  /* ================= Logic ================= */
  const logic = {
    REELS: 5, ROWS: 3,
    symbol(id) { return CFG().symbols.find((s) => s.id === id); },
    /** grid[reel][row] of symbol ids */
    spin(rnd) {
      const syms = CFG().symbols, grid = [];
      for (let r = 0; r < 5; r++) { const col = []; for (let i = 0; i < 3; i++) col.push(U.weighted(syms, rnd).id); grid.push(col); }
      return grid;
    },
    /** Best pay on one line, reading left to right; wild substitutes for any symbol. */
    evalLine(ids) {
      const syms = CFG().symbols;
      const isWild = (id) => syms.find((s) => s.id === id).wild;
      // Run of wilds at the start (pays as wild by itself)
      let wildRun = 0;
      while (wildRun < ids.length && isWild(ids[wildRun])) wildRun++;
      const target = ids.find((id) => !isWild(id));
      let best = null;
      if (wildRun >= 3) { const w = syms.find((s) => s.wild); best = { symbol: w.id, count: wildRun, mult: w.pays[wildRun] }; }
      if (target) {
        let n = 0;
        while (n < ids.length && (ids[n] === target || isWild(ids[n]))) n++;
        const s = logic.symbol(target);
        if (n >= 3 && (!best || s.pays[n] > best.mult)) best = { symbol: target, count: n, mult: s.pays[n] };
      }
      return best;
    },
    evaluate(grid, totalBet) {
      const lines = CFG().paylines, lineBet = totalBet / lines.length;
      const wins = [];
      lines.forEach((line, li) => {
        const ids = line.map((row, reel) => grid[reel][row]);
        const w = logic.evalLine(ids);
        if (w) wins.push({ line: li, symbol: w.symbol, count: w.count, pay: Math.floor(w.mult * lineBet) });
      });
      const total = wins.reduce((a, w) => a + w.pay, 0);
      const tags = [];
      if (wins.some((w) => w.symbol === "seven")) tags.push("seven-line");
      if (wins.some((w) => w.count === 5)) tags.push("five-kind");
      if (wins.some((w) => w.count === 5 && logic.symbol(w.symbol).wild)) tags.push("jackpot");
      return { wins, total, tags };
    },
  };

  /* ================= Symbol art ================= */
  const ART = {
    cherry: '<path d="M50 18c-6 14-14 26-26 36M50 18c4 16 10 26 22 34" stroke="#3c8f3f" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M50 18c10-6 22-6 30 2-10 6-20 6-30-2z" fill="#4fae4a"/><circle cx="28" cy="66" r="18" fill="url(#g-cherry)"/><circle cx="70" cy="64" r="18" fill="url(#g-cherry)"/><circle cx="22" cy="60" r="5" fill="#fff" opacity=".55"/><circle cx="64" cy="58" r="5" fill="#fff" opacity=".55"/>',
    lemon: '<ellipse cx="50" cy="54" rx="34" ry="26" fill="url(#g-lemon)" transform="rotate(-18 50 54)"/><path d="M16 66l-6 4M84 42l6-4" stroke="#d9b21b" stroke-width="6" stroke-linecap="round"/><ellipse cx="40" cy="44" rx="10" ry="5" fill="#fff" opacity=".45" transform="rotate(-18 40 44)"/>',
    grape: '<path d="M52 14c0 8-2 12-2 16" stroke="#5b3a1a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M52 22c10-10 26-8 30 0-10 6-22 6-30 0z" fill="#4fae4a"/>' +
      [[36, 38], [52, 36], [68, 38], [28, 54], [44, 54], [60, 54], [76, 54], [36, 70], [52, 70], [68, 70], [44, 85], [60, 85]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="9.5" fill="url(#g-grape)"/>').join("") + '<circle cx="33" cy="35" r="3" fill="#fff" opacity=".5"/>',
    bell: '<path d="M50 14c-18 0-26 16-26 32 0 14-6 22-12 28h76c-6-6-12-14-12-28 0-16-8-32-26-32z" fill="url(#g-gold)" stroke="#8a6512" stroke-width="2"/><circle cx="50" cy="82" r="8" fill="url(#g-gold)" stroke="#8a6512" stroke-width="2"/><rect x="44" y="8" width="12" height="9" rx="3" fill="#b8892a"/><path d="M34 34c2-8 8-12 14-13" stroke="#fff" stroke-width="4" opacity=".5" fill="none" stroke-linecap="round"/>',
    bar: '<rect x="8" y="30" width="84" height="40" rx="8" fill="#111" stroke="url(#g-gold)" stroke-width="5"/><text x="50" y="60" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="900" font-size="27" fill="url(#g-gold)" letter-spacing="2">BAR</text>',
    seven: '<text x="50" y="82" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="900" font-size="88" fill="url(#g-seven)" stroke="#ffd76a" stroke-width="3" paint-order="stroke">7</text>',
    diamond: '<path d="M50 88L10 38l14-20h52l14 20z" fill="url(#g-diamond)" stroke="#bff6ff" stroke-width="2"/><path d="M10 38h80M24 18l12 20 14-20 14 20 12-20M36 38l14 50 14-50" stroke="#e9fdff" stroke-width="1.6" fill="none" opacity=".8"/>',
    wild: '<circle cx="50" cy="50" r="40" fill="url(#g-wild)" stroke="#ffe7a0" stroke-width="3"/><circle cx="50" cy="50" r="32" fill="none" stroke="#7a1240" stroke-width="2" stroke-dasharray="4 4"/><text x="50" y="59" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-weight="900" font-size="24" fill="#fff6d6" letter-spacing="1">WILD</text>',
  };
  const DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<radialGradient id="g-cherry" cx=".35" cy=".35"><stop offset="0" stop-color="#ff6b7a"/><stop offset=".6" stop-color="#d0102d"/><stop offset="1" stop-color="#7a0015"/></radialGradient>' +
    '<radialGradient id="g-lemon" cx=".4" cy=".35"><stop offset="0" stop-color="#fff59a"/><stop offset=".7" stop-color="#f5d020"/><stop offset="1" stop-color="#c79a0a"/></radialGradient>' +
    '<radialGradient id="g-grape" cx=".35" cy=".35"><stop offset="0" stop-color="#c38bff"/><stop offset=".7" stop-color="#6b2fb8"/><stop offset="1" stop-color="#3a1468"/></radialGradient>' +
    '<linearGradient id="g-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b3"/><stop offset=".45" stop-color="#e6b93c"/><stop offset="1" stop-color="#9a6b12"/></linearGradient>' +
    '<linearGradient id="g-seven" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a7a"/><stop offset=".5" stop-color="#e3112d"/><stop offset="1" stop-color="#8a0018"/></linearGradient>' +
    '<linearGradient id="g-diamond" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e2fbff"/><stop offset=".5" stop-color="#55d6f2"/><stop offset="1" stop-color="#1a7fa8"/></linearGradient>' +
    '<radialGradient id="g-wild" cx=".4" cy=".35"><stop offset="0" stop-color="#ff7ab3"/><stop offset=".7" stop-color="#c2185b"/><stop offset="1" stop-color="#6d0b35"/></radialGradient>' +
    "</defs></svg>";
  const symSvg = (id) => '<svg viewBox="0 0 100 100" aria-hidden="true">' + ART[id] + "</svg>";
  const LINE_COLORS = ["#ffd45e", "#4fe3ff", "#ff5c93", "#8cff7a", "#c48bff", "#ff9a3d", "#5ab0ff", "#ff6b6b", "#3dffc5", "#f4f4f4"];

  /* ================= UI ================= */
  let lineMsg;
  let el, reelsEl, overlay, bet, spinBtn, autoBtn, winVal, histEl, cabinet;
  let spinning = false, autoLeft = 0, grid = null;

  function cell(id) {
    const s = logic.symbol(id);
    return '<div class="sym sym-' + id + '" data-sym="' + id + '" aria-label="' + s.name + '">' + symSvg(id) + "</div>";
  }

  function render(host) {
    el = host;
    grid = (LC.state.lastResults.slotsGrid && LC.state.lastResults.slotsGrid.length === 5) ? LC.state.lastResults.slotsGrid : logic.spin();
    host.innerHTML = DEFS;
    host.append(LC.UI.gameHeader("Golden Reels", "5 reels · 10 paylines · Wilds substitute for everything", help));
    const wrap = U.h("div.game-layout");
    cabinet = U.h("div.slot-cabinet.panel");
    cabinet.innerHTML =
      '<div class="slot-marquee"><span class="bulbs"></span><h3>GOLDEN&nbsp;REELS</h3><span class="bulbs"></span></div>' +
      '<div class="slot-window"><div class="reels" id="slotReels"></div><svg class="payline-overlay" viewBox="0 0 500 300" preserveAspectRatio="none" aria-hidden="true"></svg></div>' +
      '<div class="slot-linemsg" aria-live="polite"></div>' +
      '<div class="slot-deck"></div>';
    reelsEl = U.$(".reels", cabinet);
    lineMsg = U.$(".slot-linemsg", cabinet);
    overlay = U.$(".payline-overlay", cabinet);
    for (let r = 0; r < 5; r++) {
      const reel = U.h("div.reel");
      reel.innerHTML = '<div class="strip">' + grid[r].map(cell).join("") + "</div>";
      reelsEl.append(reel);
    }
    const deck = U.$(".slot-deck", cabinet);
    bet = LC.UI.betControl({ options: CFG().bets, value: LC.state.lastResults.slotsBet || 10, label: "Total bet", onChange: (v) => { LC.state.lastResults.slotsBet = v; updateLineBet(); } });
    const lineInfo = U.h("div.line-bet");
    const winBox = U.h("div.win-box", { html: '<span>Win</span><b id="slotWin">$0</b>' });
    winVal = U.$("b", winBox);
    spinBtn = U.h("button.spin-btn", { type: "button", "aria-label": "Spin (Space)", html: "<span>SPIN</span>" });
    autoBtn = U.h("button.btn.btn-ghost.btn-sm.auto-btn", { type: "button", html: LC.UI.icon("redo") + "<span>Auto ×10</span>" });
    const payBtn = U.h("button.btn.btn-ghost.btn-sm", { type: "button", html: LC.UI.icon("info") + "<span>Paytable</span>" });
    spinBtn.addEventListener("click", () => spin());
    autoBtn.addEventListener("click", toggleAuto);
    payBtn.addEventListener("click", paytable);
    const left = U.h("div.deck-left", null, bet.el, lineInfo);
    const right = U.h("div.deck-right", null, autoBtn, payBtn);
    deck.append(left, winBox, spinBtn, right);
    function updateLineBet() { lineInfo.innerHTML = "<span>Line bet</span><b>" + U.fmt(bet.get() / 10) + "</b> × 10 lines"; }
    updateLineBet();

    const side = U.h("aside.game-side.panel");
    side.innerHTML = '<h3 class="side-title">' + LC.UI.icon("history") + "Recent spins</h3><div class=\"side-hist\"></div>" +
      '<h3 class="side-title">' + LC.UI.icon("star") + "Top pays <small>(× line bet)</small></h3>" +
      '<ul class="mini-pay">' + CFG().symbols.slice().reverse().map((s) => "<li>" + '<span class="mp-sym">' + symSvg(s.id) + "</span><span>" + s.name + "</span><b>" + s.pays[3] + " · " + s.pays[4] + " · " + s.pays[5] + "</b></li>").join("") + "</ul>";
    histEl = U.$(".side-hist", side);
    wrap.append(cabinet, side);
    host.append(wrap);
    renderHistory();

    document.addEventListener("keydown", (e) => {
      if (LC.Nav.current() !== "slots" || LC.UI.modalOpen()) return;
      if (e.code === "Space" && !/input|textarea|select|button/i.test(document.activeElement.tagName)) { e.preventDefault(); spin(); }
    });
  }

  function renderHistory() {
    histEl.innerHTML = LC.UI.historyList(LC.UI.gameHistory("slots", 8), { emptyTitle: "No spins yet", emptyText: "Pick a bet and press Spin." });
  }

  let cycleTimer = null;
  function clearWins() {
    clearTimeout(cycleTimer); cycleTimer = null;
    U.$$(".reel.settle", reelsEl).forEach((r) => r.classList.remove("settle"));
    overlay.innerHTML = "";
    U.$$(".sym.win", reelsEl).forEach((s) => s.classList.remove("win"));
    cabinet.classList.remove("winning");
  }

  function showWins(res) {
    const lines = CFG().paylines;
    let svg = "";
    res.wins.forEach((w) => {
      const pts = lines[w.line].map((row, reel) => (50 + reel * 100) + "," + (50 + row * 100)).join(" ");
      svg += '<polyline points="' + pts + '" stroke="' + LINE_COLORS[w.line] + '" />';
      lines[w.line].slice(0, w.count).forEach((row, reel) => {
        const c = reelsEl.children[reel].querySelector(".strip").children[row];
        if (c) c.classList.add("win");
      });
    });
    overlay.innerHTML = svg;
    if (res.wins.length) cabinet.classList.add("winning");
    // After showing every win together, walk through the lines one at a time
    if (res.wins.length > 1 && !LC.motion.reduced()) {
      let i = 0;
      const step = () => {
        if (!overlay.isConnected || spinning) return;
        const w = res.wins[i % res.wins.length];
        U.$$("polyline", overlay).forEach((pl, k) => pl.classList.toggle("dim", k !== i % res.wins.length));
        U.$$(".sym.win", reelsEl).forEach((sy) => sy.classList.remove("focus"));
        lines[w.line].slice(0, w.count).forEach((row, reel) => { const c = reelsEl.children[reel].querySelector(".strip").children[row]; if (c) c.classList.add("focus"); });
        lineMsg.textContent = "Line " + (w.line + 1) + ": " + w.count + "× " + logic.symbol(w.symbol).name + " pays " + U.fmt(w.pay);
        i++;
        cycleTimer = setTimeout(step, 1100);
      };
      cycleTimer = setTimeout(step, 1600);
    } else if (res.wins.length === 1) {
      const w = res.wins[0];
      lineMsg.textContent = "Line " + (w.line + 1) + ": " + w.count + "× " + logic.symbol(w.symbol).name + " pays " + U.fmt(w.pay);
    }
  }

  function animateReels(newGrid) {
    return new Promise((resolve) => {
      const reduced = LC.motion.reduced();
      const reels = Array.from(reelsEl.children);
      let done = 0;
      reels.forEach((reel, r) => {
        const strip = reel.querySelector(".strip");
        const finish = () => {
          strip.style.transition = "none";
          strip.style.transform = "translateY(0)";
          strip.innerHTML = newGrid[r].map(cell).join("");
          reel.classList.remove("blur");
          reel.classList.remove("land"); void reel.offsetWidth; reel.classList.add("land");
          LC.Audio.play("reel");
          if (++done === reels.length) resolve();
        };
        if (reduced) { setTimeout(finish, r * 40); return; }
        const n = 12 + r * 4;
        const filler = [];
        for (let i = 0; i < n; i++) filler.push(U.weighted(CFG().symbols).id);
        const prev = Array.from(strip.children).map((c) => c.dataset.sym);
        strip.style.transition = "none";
        strip.innerHTML = newGrid[r].concat(filler, prev).map(cell).join("");
        const total = n + 6;
        strip.style.transform = "translateY(-" + ((n + 3) / total) * 100 + "%)";
        void strip.offsetHeight;
        const dur = 900 + r * 260;
        reel.classList.add("blur");
        strip.style.transition = "transform " + dur + "ms cubic-bezier(.15,.7,.25,1.04)";
        strip.style.transform = "translateY(0)";
        setTimeout(() => reel.classList.remove("blur"), dur - 250);
        setTimeout(finish, dur + 20);
      });
    });
  }

  async function spin() {
    if (spinning) return;
    const amount = bet.get();
    const chk = LC.Economy.canBet(amount);
    if (!chk.ok) { LC.Audio.play("error"); LC.UI.toast(chk.reason, { type: "error", icon: "info" }); stopAuto(); return; }
    if (!autoLeft && !(await LC.UI.confirmBigBet(amount))) return;
    if (!LC.Economy.placeBet("slots", amount)) return;
    spinning = true;
    el.classList.add("busy");
    spinBtn.disabled = true; bet.setDisabled(true);
    clearWins();
    lineMsg.textContent = "";
    winVal.textContent = "$0";
    winVal.parentNode.classList.remove("lit");
    LC.Audio.play("spin");

    const newGrid = logic.spin();
    const res = logic.evaluate(newGrid, amount);
    const best = res.wins.slice().sort((a, b) => b.pay - a.pay)[0];
    const detail = best ? best.count + "× " + logic.symbol(best.symbol).name + (res.wins.length > 1 ? " +" + (res.wins.length - 1) + " line" + (res.wins.length > 2 ? "s" : "") : "") : "No win";
    LC.UI.holdBalance();
    LC.Economy.stage("slots", amount, res.total, detail, res.tags);
    grid = newGrid;
    LC.state.lastResults.slotsGrid = newGrid;

    await animateReels(newGrid);
    showWins(res);
    const out = LC.Economy.commit("slots");
    if (res.total > 0) {
      // the win meter counts longer for bigger wins
      const ratio = res.total / amount;
      LC.UI.countTo(winVal, 0, res.total, ratio >= 10 ? 2200 : ratio >= 3 ? 1400 : 800);
      winVal.parentNode.classList.add("lit");
    } else {
      // losing reels slowly settle
      U.$$(".reel", reelsEl).forEach((r, i) => setTimeout(() => r.classList.add("settle"), i * 70));
      lineMsg.textContent = "No line this time. The reels settle…";
    }
    if (out) LC.Celebrate.result(cabinet.querySelector(".slot-window"), out, { label: best ? best.count + "× " + logic.symbol(best.symbol).name : "No win", sub: out.net < 0 && res.total ? "Paid back " + U.fmt(res.total) + " of your " + U.fmt(amount) : null, coinsFrom: winVal.parentNode });
    else LC.UI.releaseBalance();
    renderHistory();
    spinning = false;
    el.classList.remove("busy");
    spinBtn.disabled = false; bet.setDisabled(false);

    if (out && (out.tier === "big" || out.tier === "jackpot")) stopAuto();
    if (LC.Economy.balance() < bet.get()) { bet.refresh(); }
    if (autoLeft > 0) {
      autoLeft--;
      updateAuto();
      if (autoLeft > 0 && LC.Nav.current() === "slots" && LC.Economy.canBet(bet.get()).ok) setTimeout(() => { if (autoLeft > 0 && LC.Nav.current() === "slots") spin(); }, LC.motion.d(res.total ? 1300 : 500));
      else stopAuto();
    }
    LC.Nav.afterRound();
  }

  function toggleAuto() {
    if (autoLeft > 0) { stopAuto(); return; }
    LC.Audio.play("click");
    autoLeft = 10;
    updateAuto();
    spin();
  }
  function stopAuto() { autoLeft = 0; updateAuto(); }
  function updateAuto() {
    autoBtn.classList.toggle("on", autoLeft > 0);
    autoBtn.innerHTML = autoLeft > 0 ? LC.UI.icon("stop") + "<span>Stop (" + autoLeft + ")</span>" : LC.UI.icon("redo") + "<span>Auto ×10</span>";
  }

  function paytable() {
    const lb = bet.get() / 10;
    const rows = CFG().symbols.slice().reverse().map((s) =>
      "<tr><td><span class='pt-sym'>" + symSvg(s.id) + "</span>" + s.name + (s.wild ? " <em class='tag'>Wild</em>" : "") + "</td>" +
      [3, 4, 5].map((n) => "<td>" + s.pays[n] + "×<small>" + U.fmt(Math.floor(s.pays[n] * lb)) + "</small></td>").join("") + "</tr>").join("");
    const lines = CFG().paylines.map((l, i) => '<div class="pl-mini" title="Line ' + (i + 1) + '"><b>' + (i + 1) + "</b>" +
      '<svg viewBox="0 0 50 30"><g fill="rgba(255,255,255,.12)">' + [0, 1, 2, 3, 4].map((x) => [0, 1, 2].map((y) => '<rect x="' + (x * 10 + 1) + '" y="' + (y * 10 + 1) + '" width="8" height="8" rx="1.5"/>').join("")).join("") + "</g>" +
      '<polyline points="' + l.map((row, x) => (x * 10 + 5) + "," + (row * 10 + 5)).join(" ") + '" fill="none" stroke="' + LINE_COLORS[i] + '" stroke-width="2.4" stroke-linejoin="round"/></svg></div>').join("");
    LC.UI.modal({
      title: "Golden Reels paytable", wide: true,
      html: "<p class='muted'>Pays are multiples of your line bet (" + U.fmt(lb) + " at your current bet), counted left to right from the first reel. Only the best win on each line pays; wins on different lines add up.</p>" +
        "<table class='paytable'><thead><tr><th>Symbol</th><th>3 in a row</th><th>4 in a row</th><th>5 in a row</th></tr></thead><tbody>" + rows + "</tbody></table>" +
        "<h4>The 10 paylines</h4><div class='pl-grid'>" + lines + "</div>",
      actions: [{ label: "Close", cls: "btn-gold" }],
    });
  }

  function help() {
    LC.UI.modal({
      title: "How to play Golden Reels",
      html: "<ol class='steps'><li>Set your <b>total bet</b>. It is split evenly across all <b>10 paylines</b>.</li>" +
        "<li>Press <b>Spin</b> (or the Space bar). The reels stop one at a time.</li>" +
        "<li>Three or more matching symbols on a payline, starting from the <b>leftmost reel</b>, win.</li>" +
        "<li>The pink <b>Wild</b> stands in for any symbol, and three or more Wilds pay the top prize.</li>" +
        "<li><b>Auto ×10</b> spins ten times in a row. It stops on a big win, or if you can't cover the bet.</li></ol>" +
        "<p class='muted'>The game returns about 95% of the money bet over the long run. That's the house edge.</p>",
      actions: [{ label: "Paytable", cls: "btn-ghost", onClick: () => { setTimeout(paytable, 250); } }, { label: "Let's spin", cls: "btn-gold" }],
    });
  }

  const Slots = (LC.Slots = { logic });
  if (root.document) {
    LC.Nav && LC.Nav.register("slots", {
      render,
      onShow() { if (bet) bet.refresh(); if (histEl) renderHistory(); },
      onHide() { stopAuto(); },
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = Slots;
})(typeof window !== "undefined" ? window : globalThis);
