/* Lucky City · games/video-poker.js
   Jacks or Better five-card draw. Deal five, hold any, draw once, get paid by the paytable. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const CFG = () => LC.CONFIG.games.poker;
  const Cards = LC.Cards;

  /* ================= Logic ================= */
  const logic = {
    /** Returns { id, name, pays, idx: [winning card indexes] } or null for no win. */
    evaluate(cards) {
      const vals = cards.map(Cards.rankValue), suits = cards.map(Cards.suit);
      const counts = {};
      vals.forEach((v) => (counts[v] = (counts[v] || 0) + 1));
      const groups = Object.entries(counts).map(([v, c]) => ({ v: Number(v), c })).sort((a, b) => b.c - a.c || b.v - a.v);
      const flush = suits.every((s) => s === suits[0]);
      const uniq = Object.keys(counts).map(Number).sort((a, b) => a - b);
      let straight = false;
      if (uniq.length === 5) {
        if (uniq[4] - uniq[0] === 4) straight = true;
        if (uniq.join(",") === "2,3,4,5,14") straight = true; // A-2-3-4-5
      }
      const all = [0, 1, 2, 3, 4];
      const idxOf = (...vs) => all.filter((i) => vs.includes(vals[i]));
      const pt = (id) => { const p = CFG().paytable.find((x) => x.id === id); return { id, name: p.name, pays: p.pays }; };

      if (straight && flush && uniq[0] === 10) return Object.assign(pt("royal"), { idx: all });
      if (straight && flush) return Object.assign(pt("sflush"), { idx: all });
      if (groups[0].c === 4) return Object.assign(pt("quads"), { idx: idxOf(groups[0].v) });
      if (groups[0].c === 3 && groups[1].c === 2) return Object.assign(pt("full"), { idx: all });
      if (flush) return Object.assign(pt("flush"), { idx: all });
      if (straight) return Object.assign(pt("straight"), { idx: all });
      if (groups[0].c === 3) return Object.assign(pt("trips"), { idx: idxOf(groups[0].v) });
      if (groups[0].c === 2 && groups[1].c === 2) return Object.assign(pt("twopair"), { idx: idxOf(groups[0].v, groups[1].v) });
      if (groups[0].c === 2 && groups[0].v >= 11) return Object.assign(pt("jacks"), { idx: idxOf(groups[0].v) });
      return null;
    },
    deal(rnd) { const deck = Cards.deck(1, rnd); return { hand: deck.splice(0, 5), deck }; },
    draw(hand, held, deck) { return hand.map((c, i) => (held[i] ? c : deck.pop())); },
  };

  /* ================= UI ================= */
  let payEl, cardsEl, betCtl, dealBtn, msgEl, histEl, machine;
  let round = null, busy = false;
  const S = () => LC.state;
  const save = () => { S().active.poker = round ? JSON.parse(JSON.stringify(round)) : undefined; if (!round) delete S().active.poker; LC.Storage.save(); };

  function render(host) {
    host.append(LC.UI.gameHeader("Video Poker", "Jacks or Better · Hold your best cards and draw once", help));
    const wrap = U.h("div.game-layout");
    machine = U.h("div.poker-machine.panel");
    machine.innerHTML = '<table class="vp-paytable" aria-label="Paytable"></table><div class="vp-screen"><div class="vp-cards"></div><div class="vp-msg" role="status"></div></div><div class="vp-controls"></div>';
    payEl = U.$(".vp-paytable", machine);
    cardsEl = U.$(".vp-cards", machine);
    msgEl = U.$(".vp-msg", machine);
    for (let i = 0; i < 5; i++) {
      const slot = U.h("button.vp-slot", { type: "button", "aria-pressed": "false", "aria-label": "Card " + (i + 1), dataset: { i } });
      slot.innerHTML = '<span class="held-tag">HELD</span><div class="card-holder"></div><span class="vp-key">' + (i + 1) + "</span>";
      slot.addEventListener("click", () => toggleHold(i));
      cardsEl.append(slot);
    }
    betCtl = LC.UI.betControl({ options: CFG().bets, value: S().lastResults.pokerBet || 25, onChange: (v) => { S().lastResults.pokerBet = v; paintPaytable(); } });
    dealBtn = U.h("button.btn.btn-gold.btn-lg", { type: "button", text: "Deal" });
    dealBtn.addEventListener("click", dealOrDraw);
    U.$(".vp-controls", machine).append(betCtl.el, dealBtn);

    const side = U.h("aside.game-side.panel");
    side.innerHTML = '<h3 class="side-title">' + LC.UI.icon("history") + 'Recent hands</h3><div class="side-hist"></div>' +
      '<h3 class="side-title">' + LC.UI.icon("info") + "Quick tips</h3><ul class='rules'><li>Always keep a paying hand</li><li>Hold a pair of Jacks or better</li><li>Hold any low pair over four cards to a straight</li><li>Four cards to a royal flush beat a single pair</li><li>With nothing, keep high cards (J, Q, K, A)</li></ul>";
    histEl = U.$(".side-hist", side);
    wrap.append(machine, side);
    host.append(wrap);

    document.addEventListener("keydown", (e) => {
      if (LC.Nav.current() !== "poker" || LC.UI.modalOpen() || /input|textarea|select/i.test(document.activeElement.tagName)) return;
      if (/^[1-5]$/.test(e.key)) { e.preventDefault(); toggleHold(Number(e.key) - 1); }
      if (e.key === "Enter" || e.key === " ") { if (document.activeElement && document.activeElement.classList.contains("vp-slot")) return; e.preventDefault(); dealOrDraw(); }
    });

    const saved = S().active.poker;
    if (saved && Array.isArray(saved.hand) && saved.hand.length === 5 && Array.isArray(saved.deck)) {
      round = saved;
      showCards(round.hand, false);
      paintHolds();
      const ev = logic.evaluate(round.hand);
      setMsg(ev ? "You have " + ev.name + ". Hold and draw." : "Pick the cards to hold, then Draw.");
    } else {
      round = null;
      showBacks();
      setMsg("Choose a bet and press Deal.");
    }
    paintPaytable(); updateButtons(); renderHistory();
  }

  function renderHistory() { histEl.innerHTML = LC.UI.historyList(LC.UI.gameHistory("poker", 8), { emptyTitle: "No hands yet", emptyText: "Deal a hand to get started." }); }
  function setMsg(t, cls) { msgEl.textContent = t; msgEl.className = "vp-msg" + (cls ? " " + cls : ""); }

  function paintPaytable(hitId) {
    const b = round ? round.bet : betCtl.get();
    payEl.innerHTML = "<tbody>" + CFG().paytable.map((p) => '<tr class="' + (p.id === hitId ? "hit" : "") + '"><th>' + p.name + "</th><td>" + p.pays + "×</td><td>" + U.fmt(p.pays * b) + "</td></tr>").join("") + "</tbody>";
  }
  function showBacks() {
    U.$$(".vp-slot", cardsEl).forEach((s) => { const h = U.$(".card-holder", s); h.innerHTML = ""; h.append(Cards.el(null, false)); s.classList.remove("held", "win"); });
  }
  function showCards(hand, animate, only) {
    U.$$(".vp-slot", cardsEl).forEach((s, i) => {
      if (only && !only[i]) return;
      const h = U.$(".card-holder", s);
      h.innerHTML = "";
      const c = Cards.el(hand[i], !animate, animate && !LC.motion.reduced() ? "deal" : "");
      if (animate) c.style.animationDelay = i * 90 + "ms";
      h.append(c);
      s.classList.remove("dim", "discard");
      if (animate) setTimeout(() => { Cards.flipUp(c); LC.Audio.play("flip"); }, LC.motion.d(90 + i * 110));
    });
  }
  function paintHolds() {
    U.$$(".vp-slot", cardsEl).forEach((s, i) => {
      const on = !!(round && round.phase === "draw" && round.held[i]);
      s.classList.toggle("held", on);
      s.setAttribute("aria-pressed", String(on));
    });
  }
  function updateButtons() {
    const drawing = round && round.phase === "draw";
    dealBtn.textContent = drawing ? "Draw" : "Deal";
    dealBtn.disabled = busy;
    betCtl.setDisabled(busy || drawing);
    cardsEl.classList.toggle("can-hold", !!drawing && !busy);
  }

  function toggleHold(i) {
    if (!round || round.phase !== "draw" || busy) return;
    round.held[i] = !round.held[i];
    LC.Audio.play("click");
    paintHolds(); save();
  }

  async function dealOrDraw() {
    if (busy) return;
    if (round && round.phase === "draw") return drawCards();
    const amount = betCtl.get();
    const chk = LC.Economy.canBet(amount);
    if (!chk.ok) { LC.Audio.play("error"); return LC.UI.toast(chk.reason, { type: "error" }); }
    if (!(await LC.UI.confirmBigBet(amount))) return;
    if (!LC.Economy.placeBet("poker", amount)) return;
    LC.Audio.play("chip");
    const d = logic.deal();
    round = { bet: amount, hand: d.hand, deck: d.deck, held: [false, false, false, false, false], phase: "draw" };
    save();
    busy = true; updateButtons();
    U.$$(".vp-slot", cardsEl).forEach((s) => s.classList.remove("win", "dim", "discard"));
    paintPaytable();
    showCards(round.hand, true);
    LC.Audio.play("card");
    await U.wait(700);
    busy = false;
    const ev = logic.evaluate(round.hand);
    setMsg(ev ? "You have " + ev.name + ". Hold and draw." : "Tap the cards to hold, then Draw.", ev ? "good" : "");
    paintHolds(); updateButtons();
  }

  async function drawCards() {
    busy = true; updateButtons();
    const replace = round.held.map((h) => !h);
    const final = logic.draw(round.hand, round.held, round.deck.slice());
    const ev = logic.evaluate(final);
    const payout = ev ? round.bet * ev.pays : 0;
    const bet = round.bet;
    const detail = ev ? ev.name : "No win · " + logic.handLabel(final);
    // Stage the result (saved) before the reveal, so a reload can't lose or change it.
    delete S().active.poker;
    LC.UI.holdBalance();
    LC.Economy.stage("poker", bet, payout, detail, ev && ev.id === "royal" ? ["royal", "jackpot"] : []);
    round.hand = final; round.phase = "done";
    // Discard the cards you didn't hold, then deal their replacements one at a time
    const slots = U.$$(".vp-slot", cardsEl);
    if (replace.some(Boolean)) {
      for (let i = 0; i < 5; i++) if (replace[i]) { slots[i].classList.add("discard"); LC.Audio.play("flip"); await U.wait(70); }
      await U.wait(220);
      for (let i = 0; i < 5; i++) {
        if (!replace[i]) continue;
        const h = U.$(".card-holder", slots[i]);
        slots[i].classList.remove("discard");
        h.innerHTML = "";
        const c = Cards.el(final[i], false, LC.motion.reduced() ? "" : "deal");
        h.append(c);
        LC.Audio.play("card");
        await U.wait(140);
        Cards.flipUp(c);
        await U.wait(110);
      }
      await U.wait(260);
    } else await U.wait(150);
    const res = LC.Economy.commit("poker");
    if (ev && ev.id === "royal") S().counters.royalFlushes += 1;
    const screen = U.$(".vp-screen", machine);
    if (ev) {
      for (const i of ev.idx) { cardsEl.children[i].classList.add("win"); LC.Audio.play("count"); await U.wait(90); }
      const name = U.h("div.vp-handname", { text: ev.name.toUpperCase() });
      screen.append(name);
      setTimeout(() => name.remove(), LC.motion.d(2600) || 900);
    } else slots.forEach((sl) => sl.classList.add("dim"));
    paintPaytable(ev && ev.id);
    setMsg(ev ? ev.name + "! Pays " + U.fmt(payout) : "No win this time: " + logic.handLabel(final) + ".", ev ? "good" : "bad");
    LC.Celebrate.result(screen, res, { label: ev ? ev.name : "No win", sub: ev ? null : "Best you made: " + logic.handLabel(final) + ". Jacks or better pays.", coinsFrom: cardsEl });
    busy = false;
    paintHolds(); updateButtons(); renderHistory(); betCtl.refresh();
    LC.Nav.afterRound();
  }
  logic.handLabel = (cards) => {
    const hi = cards.slice().sort((a, b) => Cards.rankValue(b) - Cards.rankValue(a))[0];
    return Cards.rank(hi) + " high";
  };

  function help() {
    LC.UI.modal({
      title: "How to play Video Poker",
      html: "<ol class='steps'><li>Choose your bet and press <b>Deal</b> for five cards.</li>" +
        "<li>Tap the cards you want to keep (or press keys <b>1–5</b>). Held cards are marked.</li>" +
        "<li>Press <b>Draw</b>. Every card you didn't hold is replaced, once.</li>" +
        "<li>Your final hand is paid from the table. The lowest paying hand is a pair of <b>Jacks or better</b>, which returns your bet.</li></ol>" +
        "<table class='paytable small'><tbody>" + CFG().paytable.map((p) => "<tr><th>" + p.name + "</th><td>" + p.pays + "× bet</td></tr>").join("") + "</tbody></table>",
      actions: [{ label: "Deal", cls: "btn-gold" }],
    });
  }

  const Poker = (LC.Poker = { logic });
  if (root.document && LC.Nav) {
    LC.Nav.register("poker", {
      render,
      onShow() { if (betCtl) { betCtl.refresh(); renderHistory(); paintPaytable(); } },
      hasActiveRound: () => !!S().active.poker,
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = Poker;
})(typeof window !== "undefined" ? window : globalThis);
