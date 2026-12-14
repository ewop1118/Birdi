/* Lucky City · games/blackjack.js
   Six-deck blackjack. Blackjack pays 3:2, dealer stands on all 17s, dealer peeks for blackjack,
   double on any first two cards, one split (split aces get one card each).
   An unfinished hand is saved, so closing the page never loses or duplicates a bet. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const CFG = () => LC.CONFIG.games.blackjack;
  const Cards = LC.Cards;

  /* ================= Logic ================= */
  const logic = {
    cardValue(c) {
      const r = c.slice(0, -1);
      if (r === "A") return 11;
      if (r === "K" || r === "Q" || r === "J") return 10;
      return Number(r);
    },
    /** { total, soft } where soft means an ace is still counted as 11 */
    value(cards) {
      let total = 0, aces = 0;
      for (const c of cards) { const v = logic.cardValue(c); total += v; if (v === 11) aces++; }
      while (total > 21 && aces) { total -= 10; aces--; }
      return { total, soft: aces > 0 };
    },
    isBlackjack(cards, fromSplit) { return !fromSplit && cards.length === 2 && logic.value(cards).total === 21; },
    dealerShouldHit(cards, hitSoft17) {
      const v = logic.value(cards);
      return v.total < 17 || (hitSoft17 && v.total === 17 && v.soft);
    },
    canSplit(hand, handsCount) {
      return handsCount === 1 && hand.cards.length === 2 && logic.cardValue(hand.cards[0]) === logic.cardValue(hand.cards[1]);
    },
    /** Result of one finished player hand against the dealer's final cards. */
    outcome(hand, dealer) {
      const p = logic.value(hand.cards).total, d = logic.value(dealer).total;
      const pbj = logic.isBlackjack(hand.cards, hand.fromSplit), dbj = logic.isBlackjack(dealer);
      if (p > 21) return "bust";
      if (pbj && dbj) return "push";
      if (pbj) return "blackjack";
      if (dbj) return "lose";
      if (d > 21) return "win";
      if (p > d) return "win";
      if (p < d) return "lose";
      return "push";
    },
    payoutFor(result, bet) {
      if (result === "blackjack") return Math.floor(bet * (1 + CFG().blackjackPays));
      if (result === "win") return bet * 2;
      if (result === "push") return bet;
      return 0;
    },
    newShoe() { return Cards.deck(CFG().decks); },
  };

  /* ================= UI ================= */
  let table, dealerEl, handsEl, controls, betCtl, msgEl, histEl;
  let shoe = [], round = null, busy = false;

  const S = () => LC.state;
  function save() { S().active.blackjack = JSON.parse(JSON.stringify(round)); LC.Storage.save(); }
  function draw() {
    if (shoe.length < CFG().decks * 52 * CFG().reshuffleAt) {
      shoe = logic.newShoe();
      LC.UI.toast("Fresh shoe: the dealer shuffles six new decks.", { icon: "cards", ms: 2200 });
    }
    return shoe.pop();
  }

  function render(host) {
    host.append(LC.UI.gameHeader("Blackjack", "Blackjack pays 3:2 · Dealer stands on all 17s", help));
    const wrap = U.h("div.game-layout");
    table = U.h("div.felt.bj-table");
    table.innerHTML =
      '<div class="felt-arc">BLACKJACK PAYS 3 TO 2</div><div class="felt-sub">Dealer must draw to 16 and stand on all 17s</div>' +
      '<div class="bj-shoe" aria-hidden="true"><span></span></div>' +
      '<div class="bj-zone dealer"><div class="zone-label">Dealer <b class="score" id="bjDealerScore"></b></div><div class="hand-cards" id="bjDealer"></div></div>' +
      '<div class="bj-msg" id="bjMsg" role="status"></div>' +
      '<div class="bj-zone player"><div class="bj-hands" id="bjHands"></div></div>';
    dealerEl = U.$("#bjDealer", table);
    handsEl = U.$("#bjHands", table);
    msgEl = U.$("#bjMsg", table);

    controls = U.h("div.table-controls");
    betCtl = LC.UI.betControl({ options: CFG().bets, value: S().lastResults.bjBet || 25, onChange: (v) => (S().lastResults.bjBet = v) });
    const dealBtn = U.h("button.btn.btn-gold.btn-lg", { type: "button", "data-act": "deal", html: "Deal" });
    const acts = U.h("div.bj-actions");
    [["hit", "Hit", "H"], ["stand", "Stand", "S"], ["double", "Double", "D"], ["split", "Split", "P"]].forEach(([id, label, key]) => {
      acts.append(U.h("button.btn.btn-act", { type: "button", "data-act": id, html: label + "<kbd>" + key + "</kbd>" }));
    });
    controls.append(U.h("div.betting", null, betCtl.el, dealBtn), acts);
    controls.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b || b.disabled) return;
      act(b.dataset.act);
    });

    const main = U.h("div.game-main", null, table, controls);
    const side = U.h("aside.game-side.panel");
    side.innerHTML = '<h3 class="side-title">' + LC.UI.icon("history") + 'Recent hands</h3><div class="side-hist"></div>' +
      '<h3 class="side-title">' + LC.UI.icon("info") + "Table rules</h3><ul class='rules'><li>6 decks, reshuffled at 75%</li><li>Blackjack pays 3:2</li><li>Dealer stands on soft 17</li><li>Double on any two cards</li><li>Split once; split aces get one card</li></ul>";
    histEl = U.$(".side-hist", side);
    wrap.append(main, side);
    host.append(wrap);

    document.addEventListener("keydown", (e) => {
      if (LC.Nav.current() !== "blackjack" || LC.UI.modalOpen() || /input|textarea|select/i.test(document.activeElement.tagName)) return;
      const map = { h: "hit", s: "stand", d: "double", p: "split", Enter: "deal", " ": "deal" };
      const a = map[e.key] || map[e.key.toLowerCase && e.key.toLowerCase()];
      if (!a) return;
      const b = U.$('[data-act="' + a + '"]', controls);
      if (b && !b.disabled && b.offsetParent) { e.preventDefault(); act(a); }
    });

    shoe = logic.newShoe();
    // Resume an unfinished hand from the save
    const saved = S().active.blackjack;
    if (saved && saved.hands && saved.dealer) {
      round = saved;
      paint(false);
      const naturals = round.hands.length === 1 && round.hands[0].cards.length === 2 && (logic.isBlackjack(round.dealer) || logic.isBlackjack(round.hands[0].cards));
      if (round.phase === "player" && naturals) { round.phase = "dealer"; round.revealed = true; paint(false); setTimeout(finish, 300); }
      else if (round.phase === "dealer") dealerPlay();
      else setMsg("Your hand is waiting. Your move.");
    } else {
      round = null;
      paint(false);
      setMsg("Place your bet and press Deal.");
    }
    renderHistory();
    updateControls();
  }

  function renderHistory() { histEl.innerHTML = LC.UI.historyList(LC.UI.gameHistory("blackjack", 8), { emptyTitle: "No hands yet", emptyText: "Your results will show up here." }); }
  function setMsg(t, cls) { msgEl.textContent = t || ""; msgEl.className = "bj-msg" + (cls ? " " + cls : ""); }

  function scoreText(cards) {
    const v = logic.value(cards);
    if (logic.isBlackjack(cards)) return "BJ";
    return v.soft && v.total < 21 ? (v.total - 10) + "/" + v.total : String(v.total);
  }

  /** Draw the table from the round state. New cards slide in when animate is true. */
  function paint(animate) {
    const dealer = round ? round.dealer : [];
    syncCards(dealerEl, dealer, animate, (i) => !(i === 1 && round && !round.revealed));
    const ds = U.$("#bjDealerScore", table);
    if (!round || !dealer.length) ds.textContent = "";
    else ds.textContent = round.revealed ? scoreText(dealer) : scoreText([dealer[0]]);

    const hands = round ? round.hands : [];
    if (handsEl.children.length !== Math.max(1, hands.length)) {
      handsEl.innerHTML = "";
      (hands.length ? hands : [null]).forEach(() => handsEl.append(U.h("div.bj-hand", { html: '<div class="hand-cards"></div><div class="hand-meta"><b class="score"></b><span class="hand-bet"></span><span class="hand-result"></span></div>' })));
    }
    hands.forEach((h, i) => {
      const box = handsEl.children[i];
      box.classList.toggle("active", round.phase === "player" && i === round.idx && hands.length > 1);
      syncCards(U.$(".hand-cards", box), h.cards, animate, () => true);
      U.$(".score", box).textContent = h.cards.length ? scoreText(h.cards) : "";
      U.$(".score", box).classList.toggle("bust", logic.value(h.cards).total > 21);
      U.$(".hand-bet", box).textContent = U.fmt(h.bet) + (h.doubled ? " · doubled" : "");
      const r = U.$(".hand-result", box);
      r.textContent = h.result ? ({ blackjack: "Blackjack!", win: "Win", lose: "Lose", bust: "Bust", push: "Push" })[h.result] : "";
      r.className = "hand-result " + (h.result || "");
      box.classList.toggle("won", h.result === "win" || h.result === "blackjack");
      box.classList.toggle("lost", h.result === "lose" || h.result === "bust");
      box.classList.toggle("pushed", h.result === "push");
    });
    const dz = U.$(".bj-zone.dealer", table);
    dz.classList.toggle("busted", !!round && round.revealed && logic.value(dealer).total > 21);
    dz.classList.toggle("dealer-bj", !!round && round.revealed && dealer.length === 2 && logic.isBlackjack(dealer));
    if (!hands.length) { const box = handsEl.children[0]; box.classList.remove("won", "lost", "pushed"); U.$(".hand-cards", box).innerHTML = '<div class="card-slot"></div><div class="card-slot"></div>'; U.$(".score", box).textContent = ""; U.$(".hand-bet", box).textContent = ""; U.$(".hand-result", box).textContent = ""; }
  }

  function syncCards(container, cards, animate, faceUpFn) {
    const existing = U.$$(".card", container);
    if (existing.length > cards.length || U.$(".card-slot", container)) { container.innerHTML = ""; }
    const now = U.$$(".card", container);
    cards.forEach((c, i) => {
      let node = now[i];
      if (!node) {
        node = Cards.el(c, faceUpFn(i), animate && !LC.motion.reduced() ? "deal" : "");
        container.append(node);
      } else if (faceUpFn(i) && !node.classList.contains("up")) {
        Cards.flipUp(node);
        LC.Audio.play("flip");
      }
    });
  }

  function updateControls() {
    const inRound = !!round && round.phase !== "done";
    U.$(".betting", controls).hidden = inRound;
    U.$(".bj-actions", controls).hidden = !inRound;
    betCtl.setDisabled(busy);
    U.$('[data-act="deal"]', controls).disabled = busy;
    if (!inRound) return;
    const h = round.hands[round.idx];
    const can = round.phase === "player" && !busy && h;
    U.$('[data-act="hit"]', controls).disabled = !can;
    U.$('[data-act="stand"]', controls).disabled = !can;
    U.$('[data-act="double"]', controls).disabled = !(can && CFG().allowDouble && h.cards.length === 2 && S().wallet.balance >= h.bet);
    U.$('[data-act="split"]', controls).disabled = !(can && CFG().allowSplit && logic.canSplit(h, round.hands.length) && S().wallet.balance >= h.bet);
  }

  async function act(a) {
    if (busy) return;
    if (a === "deal") return deal();
    if (!round || round.phase !== "player") return;
    const h = round.hands[round.idx];
    if (a === "hit") {
      busy = true; updateControls();
      h.cards.push(draw()); LC.Audio.play("card"); save(); paint(true);
      await U.wait(320);
      busy = false;
      const v = logic.value(h.cards).total;
      if (v > 21) { setMsg("Bust!", "bad"); LC.Audio.play("bad"); await U.wait(400); return nextHand(); }
      if (v === 21) return nextHand();
      updateControls();
    } else if (a === "stand") {
      LC.Audio.play("click");
      nextHand();
    } else if (a === "double") {
      if (!LC.Economy.placeBet("blackjack", h.bet, { extra: true })) return LC.UI.toast("Not enough money to double.", { type: "error" });
      round.totalBet += h.bet; h.bet *= 2; h.doubled = true;
      S().counters.doubles += 1;
      busy = true; updateControls();
      h.cards.push(draw()); LC.Audio.play("chip"); LC.Audio.play("card"); save(); paint(true);
      await U.wait(450);
      busy = false;
      if (logic.value(h.cards).total > 21) { setMsg("Bust!", "bad"); LC.Audio.play("bad"); await U.wait(350); }
      nextHand();
    } else if (a === "split") {
      if (!logic.canSplit(h, round.hands.length)) return;
      if (!LC.Economy.placeBet("blackjack", h.bet, { extra: true })) return LC.UI.toast("Not enough money to split.", { type: "error" });
      round.totalBet += h.bet;
      const second = { cards: [h.cards.pop()], bet: h.bet, fromSplit: true, doubled: false, result: null };
      h.fromSplit = true;
      round.hands.push(second);
      LC.Audio.play("chip");
      busy = true; updateControls(); save(); paint(false);
      await U.wait(250);
      h.cards.push(draw()); LC.Audio.play("card"); paint(true); await U.wait(300);
      second.cards.push(draw()); LC.Audio.play("card"); save(); paint(true); await U.wait(300);
      busy = false;
      const splitAces = Cards.rank(h.cards[0]) === "A";
      if (splitAces) { setMsg("Split aces get one card each."); round.idx = round.hands.length - 1; return nextHand(); }
      setMsg("Playing hand 1 of 2");
      if (logic.value(h.cards).total === 21) return nextHand();
      updateControls(); paint(false);
    }
  }

  async function deal() {
    const amount = betCtl.get();
    const chk = LC.Economy.canBet(amount);
    if (!chk.ok) { LC.Audio.play("error"); return LC.UI.toast(chk.reason, { type: "error", icon: "info" }); }
    if (!(await LC.UI.confirmBigBet(amount))) return;
    if (!LC.Economy.placeBet("blackjack", amount)) return;
    LC.Audio.play("chip");
    // Deal player, dealer, player, dealer (hole card face down). The full deal is saved before
    // the animation, so a reload mid-deal resumes the same hand.
    const pc = [draw()], dc = [draw()];
    pc.push(draw()); dc.push(draw());
    round = { phase: "player", revealed: false, totalBet: amount, idx: 0, dealer: dc.slice(), hands: [{ cards: pc.slice(), bet: amount, fromSplit: false, doubled: false, result: null }] };
    save();
    busy = true;
    const h = round.hands[0];
    round.dealer = []; h.cards = [];
    paint(false); updateControls(); setMsg("");
    const seq = [() => h.cards.push(pc[0]), () => round.dealer.push(dc[0]), () => h.cards.push(pc[1]), () => round.dealer.push(dc[1])];
    for (const f of seq) { f(); LC.Audio.play("card"); paint(true); await U.wait(280); }
    busy = false;

    const up = logic.cardValue(round.dealer[0]);
    const dealerBJ = logic.isBlackjack(round.dealer), playerBJ = logic.isBlackjack(h.cards);
    if (up >= 10 && !LC.motion.reduced()) { setMsg("Dealer checks for blackjack…"); await U.wait(600); }
    if (dealerBJ || playerBJ) {
      round.phase = "dealer"; round.revealed = true; save(); paint(true);
      await U.wait(500);
      return finish();
    }
    setMsg("Hit or stand?");
    updateControls();
  }

  async function nextHand() {
    if (round.idx < round.hands.length - 1) {
      round.idx++;
      const h = round.hands[round.idx];
      busy = true; updateControls();
      if (h.cards.length < 2) { h.cards.push(draw()); LC.Audio.play("card"); paint(true); await U.wait(300); }
      busy = false; save();
      setMsg("Playing hand " + (round.idx + 1) + " of " + round.hands.length);
      if (Cards.rank(h.cards[0]) === "A" && h.fromSplit) return nextHand();
      if (logic.value(h.cards).total === 21) return nextHand();
      updateControls(); paint(false);
      return;
    }
    round.phase = "dealer"; save();
    dealerPlay();
  }

  async function dealerPlay() {
    busy = true; updateControls();
    round.revealed = true; paint(true); save();
    await U.wait(500);
    const anyAlive = round.hands.some((h) => logic.value(h.cards).total <= 21);
    if (anyAlive) {
      while (logic.dealerShouldHit(round.dealer, CFG().dealerHitsSoft17)) {
        setMsg("Dealer draws…");
        round.dealer.push(draw()); LC.Audio.play("card"); save(); paint(true);
        await U.wait(600);
      }
    }
    busy = false;
    finish();
  }

  function finish() {
    let payout = 0;
    const tags = [];
    round.hands.forEach((h) => {
      h.result = logic.outcome(h, round.dealer);
      payout += logic.payoutFor(h.result, h.bet);
      if (h.result === "blackjack") { tags.push("blackjack"); S().counters.blackjacks += 1; }
      if (h.doubled && h.result === "win") tags.push("double-win");
      if (h.fromSplit && h.result === "win") S().counters.splitWins += 1;
    });
    round.phase = "done";
    delete S().active.blackjack;
    const dv = logic.value(round.dealer).total;
    const names = { blackjack: "Blackjack", win: "Win", lose: "Lose", bust: "Bust", push: "Push" };
    const detail = round.hands.length > 1
      ? "Split: " + round.hands.map((h) => names[h.result]).join(" / ") + " · dealer " + (dv > 21 ? "bust" : dv)
      : (round.hands[0].result === "blackjack" ? "Blackjack!" : logic.value(round.hands[0].cards).total + " vs " + (dv > 21 ? "dealer bust" : dv) + " · " + names[round.hands[0].result]) + (round.hands[0].doubled ? " (doubled)" : "");
    LC.UI.holdBalance();
    const res = LC.Economy.settle("blackjack", round.totalBet, payout, detail, tags);
    paint(false);
    const main = round.hands.length === 1 ? round.hands[0].result : (res.net > 0 ? "win" : res.net < 0 ? "lose" : "push");
    const label = { blackjack: "Blackjack!", win: dv > 21 ? "Dealer busts" : "You win", lose: "Dealer wins", bust: "Bust", push: "Push" }[main];
    setMsg(label + (res.net ? " · " + U.fmtSigned(res.net) : ""), res.net > 0 ? "good" : res.net < 0 ? "bad" : "");
    // Explain the outcome in plain words
    const explain = (h) => {
      const pv = logic.value(h.cards).total, dealerBJ = round.dealer.length === 2 && logic.isBlackjack(round.dealer);
      switch (h.result) {
        case "blackjack": return "A natural 21 pays 3 to 2";
        case "bust": return "You went over 21 with " + pv;
        case "lose": return dealerBJ ? "The dealer had blackjack" : "Dealer's " + dv + " beats your " + pv;
        case "push": return dealerBJ ? "Both have blackjack: bet returned" : "You both have " + pv + ": bet returned";
        default: return dv > 21 ? "Dealer busted with " + dv : "Your " + pv + " beats the dealer's " + dv;
      }
    };
    const sub = round.hands.length > 1 ? round.hands.map((h, i) => "Hand " + (i + 1) + ": " + explain(h)).join(" · ") : explain(round.hands[0]);
    if (tags.includes("blackjack")) {
      const box = handsEl.children[round.hands.findIndex((h) => h.result === "blackjack")];
      if (box) {
        const rib = U.h("div.bj-ribbon", { html: "<span>BLACKJACK</span>" });
        box.append(rib);
        setTimeout(() => rib.remove(), LC.motion.d(2600) || 1200);
        LC.UI.burst(box, 46);
      }
      LC.Audio.play("achieve");
    }
    LC.Celebrate.result(table, res, { label, sub, coinsFrom: handsEl });
    renderHistory();
    updateControls();
    betCtl.refresh();
    LC.Nav.afterRound();
  }

  function help() {
    LC.UI.modal({
      title: "How to play Blackjack",
      html: "<p>Get closer to <b>21</b> than the dealer without going over.</p>" +
        "<ul class='steps'><li>Number cards count their number, face cards count 10, aces count 1 or 11.</li>" +
        "<li><b>Hit</b> takes another card. <b>Stand</b> keeps your total.</li>" +
        "<li><b>Double</b>: double your bet on your first two cards and take exactly one more card.</li>" +
        "<li><b>Split</b>: two cards of the same value become two hands, each with its own bet.</li>" +
        "<li>The dealer draws to 16 and stands on every 17.</li>" +
        "<li>An ace plus a ten-value card on the deal is <b>Blackjack</b> and pays <b>3 to 2</b>. A regular win pays 1 to 1. Ties push (you get your bet back).</li></ul>" +
        "<p class='muted'>Keys: H hit · S stand · D double · P split · Enter deal</p>",
      actions: [{ label: "Deal me in", cls: "btn-gold" }],
    });
  }

  const Blackjack = (LC.Blackjack = { logic });
  if (root.document && LC.Nav) {
    LC.Nav.register("blackjack", {
      render,
      onShow() { if (betCtl) betCtl.refresh(); if (histEl) renderHistory(); },
      hasActiveRound: () => !!S().active.blackjack,
    });
  }
  if (typeof module !== "undefined" && module.exports) module.exports = Blackjack;
})(typeof window !== "undefined" ? window : globalThis);
