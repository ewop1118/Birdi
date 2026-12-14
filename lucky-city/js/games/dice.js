/* Lucky City · games/dice.js
   "High Roll Dice": pick a target from 2 to 12 and a mode (exactly / over / under), roll two dice.
   Multipliers come straight from the odds: 36 / ways to win, minus a small house edge. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const CFG = () => LC.CONFIG.games.dice;

  /* ================= Logic ================= */
  const WAYS = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]; // ways to roll each sum with two dice
  const logic = {
    WAYS,
    winningSums(mode, target) {
      const out = [];
      for (let s = 2; s <= 12; s++) if ((mode === "exact" && s === target) || (mode === "over" && s > target) || (mode === "under" && s < target)) out.push(s);
      return out;
    },
    ways(mode, target) { return logic.winningSums(mode, target).reduce((a, s) => a + WAYS[s], 0); },
    chance(mode, target) { return logic.ways(mode, target) / 36; },
    multiplier(mode, target) {
      const w = logic.ways(mode, target);
      if (!w) return 0;
      return Math.floor((36 / w) * (1 - CFG().houseEdge) * 100) / 100;
    },
    available(mode, target) { return logic.multiplier(mode, target) >= CFG().minMultiplier; },
    roll(rnd) { const r = rnd || U.random; return [1 + Math.floor(r() * 6), 1 + Math.floor(r() * 6)]; },
    isWin(mode, target, sum) { return logic.winningSums(mode, target).includes(sum); },
    payout(bet, mode, target, sum) { return logic.isWin(mode, target, sum) ? Math.floor(bet * logic.multiplier(mode, target)) : 0; },
  };

  /* ================= UI ================= */
  let el, betCtl, rollBtn, targetsEl, modeEl, infoEl, diceEls, sumEl, histEl, stage;
  let mode = "exact", target = 7, rolling = false, rolls = 0;
  const S = () => LC.state;

  const FACE_ROT = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 5: [-90, 0], 2: [90, 0] };
  const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
  function dieHtml() {
    const faces = [["front", 1], ["back", 6], ["right", 3], ["left", 4], ["top", 5], ["bottom", 2]];
    return '<div class="die3d"><div class="cube">' + faces.map(([pos, v]) =>
      '<div class="face ' + pos + '">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map((p) => "<i" + (PIPS[v].includes(p) ? ' class="pip"' : "") + "></i>").join("") + "</div>").join("") + "</div></div>";
  }

  function render(host) {
    el = host;
    const saved = S().lastResults.dice || {};
    if (["exact", "over", "under"].includes(saved.mode)) mode = saved.mode;
    if (saved.target >= 2 && saved.target <= 12) target = saved.target;
    if (!logic.available(mode, target)) { mode = "exact"; target = 7; }

    host.append(LC.UI.gameHeader("High Roll Dice", "Call the total of two dice. The longer the odds, the bigger the multiplier.", help));
    const wrap = U.h("div.game-layout");
    const main = U.h("div.game-main");
    stage = U.h("div.felt.dice-stage");
    stage.innerHTML = '<div class="dice-tray">' + dieHtml() + dieHtml() + '</div><div class="dice-sum" aria-live="polite"><span>Total</span><b>–</b></div>';
    diceEls = U.$$(".cube", stage);
    sumEl = U.$(".dice-sum b", stage);
    const last = saved.last || [3, 4];
    diceEls.forEach((c, i) => setDie(c, last[i], true));

    const picker = U.h("div.panel.dice-picker");
    picker.innerHTML =
      '<div class="seg" role="radiogroup" aria-label="Bet type">' +
      [["under", "Under"], ["exact", "Exactly"], ["over", "Over"]].map(([m, l]) => '<button type="button" role="radio" data-mode="' + m + '">' + l + "</button>").join("") + "</div>" +
      '<div class="dice-targets" role="radiogroup" aria-label="Target number"></div>' +
      '<div class="dice-info"></div>';
    modeEl = U.$(".seg", picker);
    targetsEl = U.$(".dice-targets", picker);
    infoEl = U.$(".dice-info", picker);
    for (let s = 2; s <= 12; s++) {
      const b = U.h("button.dt", { type: "button", role: "radio", dataset: { t: s } });
      b.innerHTML = '<span class="dt-bar" style="--h:' + (WAYS[s] / 6) + '"></span><b>' + s + "</b>";
      targetsEl.append(b);
    }
    modeEl.addEventListener("click", (e) => { const b = e.target.closest("[data-mode]"); if (b && !rolling) { mode = b.dataset.mode; fixTarget(); LC.Audio.play("click"); paint(); } });
    targetsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-t]"); if (b && !rolling && !b.disabled) { target = Number(b.dataset.t); LC.Audio.play("click"); paint(); } });

    betCtl = LC.UI.betControl({ options: CFG().bets, value: S().lastResults.diceBet || 25, onChange: (v) => { S().lastResults.diceBet = v; paint(); } });
    rollBtn = U.h("button.btn.btn-gold.btn-lg", { type: "button", text: "Roll dice" });
    rollBtn.addEventListener("click", roll);
    const ctl = U.h("div.table-controls", null, betCtl.el, rollBtn);
    main.append(stage, picker, ctl);

    const side = U.h("aside.game-side.panel");
    side.innerHTML = '<h3 class="side-title">' + LC.UI.icon("history") + 'Recent rolls</h3><div class="side-hist"></div>' +
      '<h3 class="side-title">' + LC.UI.icon("info") + "Odds for each total</h3><ul class='odds'>" +
      WAYS.slice(2).map((w, i) => "<li><b>" + (i + 2) + "</b><span class='ob' style='--w:" + (w / 6) + "'></span><small>" + w + "/36</small></li>").join("") + "</ul>";
    histEl = U.$(".side-hist", side);
    wrap.append(main, side);
    host.append(wrap);

    document.addEventListener("keydown", (e) => {
      if (LC.Nav.current() !== "dice" || LC.UI.modalOpen() || /input|textarea|select|button/i.test(document.activeElement.tagName)) return;
      if (e.key === "Enter" || e.code === "Space") { e.preventDefault(); roll(); }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); step(e.key === "ArrowLeft" ? -1 : 1); }
    });
    paint(); renderHistory();
  }

  function step(dir) {
    let t = target;
    for (let i = 0; i < 11; i++) { t += dir; if (t < 2 || t > 12) return; if (logic.available(mode, t)) { target = t; paint(); return; } }
  }
  function fixTarget() {
    if (logic.available(mode, target)) return;
    // move to the nearest target that makes sense for this mode
    for (let d = 1; d <= 10; d++) for (const t of [target - d, target + d]) if (t >= 2 && t <= 12 && logic.available(mode, t)) { target = t; return; }
  }

  function paint() {
    U.$$("[data-mode]", modeEl).forEach((b) => { const on = b.dataset.mode === mode; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); });
    const wins = logic.winningSums(mode, target);
    U.$$("[data-t]", targetsEl).forEach((b) => {
      const t = Number(b.dataset.t), on = t === target;
      b.classList.toggle("on", on);
      b.classList.toggle("covered", wins.includes(t));
      b.setAttribute("aria-checked", String(on));
      b.disabled = !logic.available(mode, t);
    });
    const m = logic.multiplier(mode, target), ch = logic.chance(mode, target);
    const desc = mode === "exact" ? "Total is exactly " + target : mode === "over" ? "Total is over " + target + " (" + (target + 1) + "–12)" : "Total is under " + target + " (2–" + (target - 1) + ")";
    infoEl.innerHTML = '<div><span>You win if</span><b>' + desc + "</b></div>" +
      "<div><span>Win chance</span><b>" + U.pct(ch, 1) + "</b></div>" +
      "<div><span>Multiplier</span><b class='gold'>" + m.toFixed(2) + "×</b></div>" +
      "<div><span>Pays</span><b>" + U.fmt(Math.floor(betCtl.get() * m)) + "</b></div>";
    S().lastResults.dice = Object.assign({}, S().lastResults.dice, { mode, target });
  }

  function setDie(cube, v, instant, ms) {
    const [x, y] = FACE_ROT[v];
    const base = rolls * 720;
    cube.style.transition = instant || LC.motion.reduced() ? "none" : "transform " + (ms || 1100) + "ms cubic-bezier(.2,.8,.25,1)";
    cube.style.transform = "rotateX(" + (base + x + (instant ? -18 : 0)) + "deg) rotateY(" + (base + y + (instant ? 24 : 0)) + "deg)";
  }

  async function roll() {
    if (rolling) return;
    const amount = betCtl.get();
    const chk = LC.Economy.canBet(amount);
    if (!chk.ok) { LC.Audio.play("error"); return LC.UI.toast(chk.reason, { type: "error" }); }
    if (!logic.available(mode, target)) return;
    if (!(await LC.UI.confirmBigBet(amount))) return;
    if (!LC.Economy.placeBet("dice", amount)) return;
    rolling = true; el.classList.add("busy"); rollBtn.disabled = true; betCtl.setDisabled(true);
    sumEl.textContent = "…"; sumEl.className = "";
    const d = logic.roll(), sum = d[0] + d[1];
    const payout = logic.payout(amount, mode, target, sum);
    const label = mode === "exact" ? "Exactly " + target : (mode === "over" ? "Over " : "Under ") + target;
    const tags = [];
    if (payout && mode === "exact" && (target === 2 || target === 12)) tags.push("dice-extreme");
    if (payout && mode === "exact") S().counters.exactHits += 1;
    LC.UI.holdBalance();
    LC.Economy.stage("dice", amount, payout, "Rolled " + sum + " (" + d[0] + "+" + d[1] + ") · " + label, tags);
    S().lastResults.dice = Object.assign({}, S().lastResults.dice, { last: d });

    rolls++;
    LC.Audio.play("dice");
    U.$$(".dice-targets .dt", el).forEach((b) => b.classList.remove("rolled", "rolled-win"));
    // The dice are thrown across the felt: each one tumbles, bounces and lands on its own
    const reduced = LC.motion.reduced();
    const lands = reduced ? [0, 0] : [950, 1300];
    const wraps = U.$$(".die3d", stage);
    wraps.forEach((w, i) => {
      w.classList.remove("thrown", "landed");
      if (!reduced) { void w.offsetWidth; w.style.animationDuration = lands[i] + "ms"; w.classList.add("thrown"); }
      setDie(diceEls[i], d[i], reduced, lands[i] + 150);
    });
    sumEl.textContent = "…"; sumEl.className = "";
    for (let i = 0; i < 2; i++) {
      await U.waitRaw(i === 0 ? lands[0] : lands[1] - lands[0]);
      wraps[i].classList.add("landed");
      LC.Audio.play("thud");
      sumEl.textContent = i === 0 ? d[0] + " + …" : d[0] + " + " + d[1];
    }
    if (!reduced) { stage.classList.remove("shake"); void stage.offsetWidth; stage.classList.add("shake"); }
    await U.wait(380);
    sumEl.textContent = sum;
    sumEl.className = payout ? "win" : "lose";
    const tb = U.$('.dice-targets [data-t="' + sum + '"]', el);
    if (tb) tb.classList.add(payout ? "rolled-win" : "rolled");
    const res = LC.Economy.commit("dice");
    const need = mode === "exact" ? "exactly " + target : mode === "over" ? "over " + target : "under " + target;
    if (res) LC.Celebrate.result(stage, res, { label: payout ? "Rolled " + sum + "!" : "Rolled " + sum, sub: payout ? null : "You needed " + need + ". " + sum + " has " + WAYS[sum] + " of 36 ways to roll.", coinsFrom: U.$(".dice-sum", stage) });
    else LC.UI.releaseBalance();
    rolling = false; el.classList.remove("busy"); rollBtn.disabled = false; betCtl.setDisabled(false);
    betCtl.refresh(); paint(); renderHistory();
    LC.Nav.afterRound();
  }

  function renderHistory() { histEl.innerHTML = LC.UI.historyList(LC.UI.gameHistory("dice", 8), { emptyTitle: "No rolls yet", emptyText: "Pick a target and roll." }); }

  function help() {
    LC.UI.modal({
      title: "How to play High Roll Dice",
      html: "<ol class='steps'><li>Pick a bet type: <b>Under</b>, <b>Exactly</b> or <b>Over</b>.</li>" +
        "<li>Pick a <b>target</b> from 2 to 12. The bars show how likely each total is: 7 is the most common, 2 and 12 the rarest.</li>" +
        "<li>Set your bet and <b>Roll</b>. If the total of the two dice matches your call, you're paid bet × multiplier.</li></ol>" +
        "<p>Multipliers come from the odds: <b>36 ÷ ways to win</b>, less a " + Math.round(CFG().houseEdge * 100) + "% house edge. Exactly 7 pays " + logic.multiplier("exact", 7).toFixed(2) + "×; exactly 12 pays " + logic.multiplier("exact", 12).toFixed(2) + "×.</p>" +
        "<p class='muted'>Keys: ← → change target · Enter rolls</p>",
      actions: [{ label: "Roll 'em", cls: "btn-gold" }],
    });
  }

  const Dice = (LC.Dice = { logic });
  if (root.document && LC.Nav) LC.Nav.register("dice", { render, onShow() { if (betCtl) { betCtl.refresh(); paint(); renderHistory(); } } });
  if (typeof module !== "undefined" && module.exports) module.exports = Dice;
})(typeof window !== "undefined" ? window : globalThis);
