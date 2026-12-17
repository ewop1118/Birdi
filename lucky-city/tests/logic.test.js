#!/usr/bin/env node
/* Lucky City · tests/logic.test.js
   Checks the pure game logic and the economy in Node, no browser needed.
   Run: node lucky-city/tests/logic.test.js */
"use strict";
const path = require("path");
const assert = require("assert");
const js = (f) => path.join(__dirname, "..", "js", f);

// The browser files attach to globalThis.LC when there is no window
require(js("core.js"));
require(js("config.js"));
require(js("storage.js"));
require(js("economy.js"));
require(js("cards.js"));
const LC = globalThis.LC;
LC.bus.on("noop", () => {});
const Slots = require(js("games/slots.js"));
const BJ = require(js("games/blackjack.js"));
const Roulette = require(js("games/roulette.js"));
const Poker = require(js("games/video-poker.js"));
const Dice = require(js("games/dice.js"));
const Plinko = require(js("games/plinko.js"));

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("  ok  " + name); }
  catch (e) { failed++; console.log("  FAIL " + name + "\n       " + e.message); }
}

console.log("Blackjack");
test("hand values and soft totals", () => {
  assert.deepStrictEqual(BJ.logic.value(["As", "6h"]), { total: 17, soft: true });
  assert.deepStrictEqual(BJ.logic.value(["As", "6h", "10d"]), { total: 17, soft: false });
  assert.deepStrictEqual(BJ.logic.value(["As", "Ad", "9c"]), { total: 21, soft: true });
  assert.strictEqual(BJ.logic.value(["Ks", "Qh", "2d"]).total, 22);
});
test("blackjack only on two cards, not after a split", () => {
  assert.ok(BJ.logic.isBlackjack(["As", "Kd"]));
  assert.ok(!BJ.logic.isBlackjack(["As", "Kd"], true));
  assert.ok(!BJ.logic.isBlackjack(["7s", "7d", "7c"]));
});
test("dealer stands on soft 17, hits 16", () => {
  assert.ok(!BJ.logic.dealerShouldHit(["As", "6d"], false));
  assert.ok(BJ.logic.dealerShouldHit(["As", "6d"], true));
  assert.ok(BJ.logic.dealerShouldHit(["10s", "6d"], false));
});
test("outcomes and payouts", () => {
  const h = (cards, fromSplit) => ({ cards, fromSplit });
  assert.strictEqual(BJ.logic.outcome(h(["As", "Kd"]), ["10s", "9d"]), "blackjack");
  assert.strictEqual(BJ.logic.outcome(h(["As", "Kd"]), ["Ac", "Qd"]), "push");
  assert.strictEqual(BJ.logic.outcome(h(["10s", "9d"]), ["Ac", "Qd"]), "lose");
  assert.strictEqual(BJ.logic.outcome(h(["10s", "9d", "5c"]), ["10c", "6d", "9s"]), "bust");
  assert.strictEqual(BJ.logic.outcome(h(["10s", "8d"]), ["10c", "6d", "9s"]), "win");
  assert.strictEqual(BJ.logic.outcome(h(["10s", "8d"]), ["10c", "8h"]), "push");
  assert.strictEqual(BJ.logic.payoutFor("blackjack", 100), 250);
  assert.strictEqual(BJ.logic.payoutFor("win", 100), 200);
  assert.strictEqual(BJ.logic.payoutFor("push", 100), 100);
  assert.strictEqual(BJ.logic.payoutFor("lose", 100), 0);
});
test("split rules", () => {
  assert.ok(BJ.logic.canSplit({ cards: ["8s", "8d"] }, 1));
  assert.ok(BJ.logic.canSplit({ cards: ["Ks", "10d"] }, 1));
  assert.ok(!BJ.logic.canSplit({ cards: ["8s", "8d"] }, 2));
  assert.ok(!BJ.logic.canSplit({ cards: ["8s", "9d"] }, 1));
});

console.log("Video poker");
test("hand ranks", () => {
  const ev = (h) => { const r = Poker.logic.evaluate(h); return r ? r.id : null; };
  assert.strictEqual(ev(["10s", "Js", "Qs", "Ks", "As"]), "royal");
  assert.strictEqual(ev(["9h", "10h", "Jh", "Qh", "Kh"]), "sflush");
  assert.strictEqual(ev(["Ah", "2h", "3h", "4h", "5h"]), "sflush");
  assert.strictEqual(ev(["9h", "9d", "9s", "9c", "2h"]), "quads");
  assert.strictEqual(ev(["9h", "9d", "9s", "2c", "2h"]), "full");
  assert.strictEqual(ev(["2h", "7h", "9h", "Jh", "Kh"]), "flush");
  assert.strictEqual(ev(["As", "2d", "3h", "4c", "5s"]), "straight");
  assert.strictEqual(ev(["10s", "Jd", "Qh", "Kc", "As"]), "straight");
  assert.strictEqual(ev(["Qs", "Kd", "Ah", "2c", "3s"]), null); // no wrap-around
  assert.strictEqual(ev(["7s", "7d", "7h", "Kc", "2s"]), "trips");
  assert.strictEqual(ev(["7s", "7d", "Kh", "Kc", "2s"]), "twopair");
  assert.strictEqual(ev(["Js", "Jd", "3h", "8c", "2s"]), "jacks");
  assert.strictEqual(ev(["10s", "10d", "3h", "8c", "2s"]), null);
});
test("winning cards are marked", () => {
  assert.deepStrictEqual(Poker.logic.evaluate(["2s", "Kd", "3h", "Kc", "9s"]).idx, [1, 3]);
});
test("draw keeps held cards", () => {
  const out = Poker.logic.draw(["As", "Kd", "3h", "4c", "9s"], [true, false, true, false, false], ["2c", "2d", "2h"]);
  assert.deepStrictEqual(out, ["As", "2h", "3h", "2d", "2c"]);
});

console.log("Roulette");
test("wheel has every number once", () => {
  assert.strictEqual(new Set(Roulette.logic.WHEEL).size, 37);
  assert.strictEqual(Roulette.logic.REDS.size, 18);
});
test("payouts", () => {
  const pay = Roulette.logic.payout;
  assert.strictEqual(pay({ n17: 10 }, 17), 360);
  assert.strictEqual(pay({ red: 10 }, 1), 20);
  assert.strictEqual(pay({ red: 10, black: 10 }, 0), 0);
  assert.strictEqual(pay({ d2: 10 }, 13), 30);
  assert.strictEqual(pay({ c3: 10 }, 36), 30);
  assert.strictEqual(pay({ odd: 10, low: 10, n0: 10 }, 0), 360);
  assert.strictEqual(pay({ even: 10, high: 10 }, 18), 20);
});
test("house edge is 1/37 on every bet type", () => {
  for (const key of ["n7", "red", "black", "odd", "even", "low", "high", "d1", "d3", "c1", "c2"]) {
    let ret = 0;
    for (let n = 0; n <= 36; n++) ret += Roulette.logic.payout({ [key]: 37 }, n);
    assert.strictEqual(ret / 37, 36, key);
  }
});

console.log("Dice");
test("ways add up to 36", () => {
  assert.strictEqual(Dice.logic.WAYS.reduce((a, b) => a + b, 0), 36);
});
test("multipliers keep the configured edge", () => {
  assert.strictEqual(Dice.logic.multiplier("exact", 7), 5.76);
  assert.strictEqual(Dice.logic.multiplier("exact", 12), 34.56);
  for (const m of ["exact", "over", "under"]) for (let t = 2; t <= 12; t++) {
    if (!Dice.logic.available(m, t)) continue;
    const rtp = Dice.logic.chance(m, t) * Dice.logic.multiplier(m, t);
    assert.ok(rtp <= 0.96 + 1e-9 && rtp > 0.9, m + t + " rtp " + rtp);
  }
  assert.ok(!Dice.logic.available("over", 12));
  assert.ok(!Dice.logic.available("under", 2));
});
test("payouts", () => {
  assert.strictEqual(Dice.logic.payout(100, "exact", 7, 7), 576);
  assert.strictEqual(Dice.logic.payout(100, "over", 6, 6), 0);
  assert.strictEqual(Dice.logic.payout(100, "under", 6, 5), Math.floor(100 * Dice.logic.multiplier("under", 6)));
});

console.log("Slots");
test("line evaluation with wilds", () => {
  const e = Slots.logic.evalLine;
  assert.deepStrictEqual(e(["seven", "seven", "seven", "bar", "bell"]), { symbol: "seven", count: 3, mult: 60 });
  assert.deepStrictEqual(e(["wild", "seven", "seven", "seven", "bell"]), { symbol: "seven", count: 4, mult: 250 });
  assert.deepStrictEqual(e(["wild", "wild", "wild", "wild", "wild"]), { symbol: "wild", count: 5, mult: 5000 });
  assert.deepStrictEqual(e(["wild", "wild", "wild", "cherry", "lemon"]), { symbol: "wild", count: 3, mult: 150 });
  assert.strictEqual(e(["cherry", "lemon", "cherry", "cherry", "cherry"]), null);
});
test("return to player is about 95%", () => {
  const rnd = LC.util.seeded(12345);
  let ret = 0; const N = 200000;
  for (let i = 0; i < N; i++) ret += Slots.logic.evaluate(Slots.logic.spin(rnd), 100).total;
  const rtp = ret / (N * 100);
  assert.ok(rtp > 0.92 && rtp < 0.98, "rtp " + rtp.toFixed(4));
  console.log("       (simulated RTP " + (rtp * 100).toFixed(2) + "%)");
});

console.log("Save & economy");
test("corrupted saves are repaired", () => {
  const s = LC.Storage.validate({ wallet: { balance: -50, vault: "lots", totalBets: NaN }, xp: "x", history: [null, { game: "dice", bet: 10, payout: 0 }, { foo: 1 }], jobs: { current: "astronaut", records: { fastfood: { shifts: 3 } } }, settings: { motion: "weird", volume: 9 }, achievements: { first_win: "yes", regular: 5 } });
  assert.strictEqual(s.wallet.balance, 0);
  assert.strictEqual(s.wallet.vault, 0);
  assert.strictEqual(s.xp, 0);
  assert.strictEqual(s.history.length, 1);
  assert.strictEqual(s.history[0].net, -10);
  assert.strictEqual(s.jobs.current, null);
  assert.strictEqual(s.jobs.records.fastfood.shifts, 3);
  assert.strictEqual(s.settings.motion, "auto");
  assert.strictEqual(s.settings.volume, 1);
  assert.deepStrictEqual(Object.keys(s.achievements), ["regular"]);
});
test("broken in-progress rounds are dropped, good ones kept", () => {
  const good = { phase: "player", revealed: false, totalBet: 25, idx: 0, dealer: ["As", "7d"], hands: [{ cards: ["10s", "6h"], bet: 25 }] };
  const s = LC.Storage.validate({ active: { blackjack: good, poker: { hand: ["x"] }, pending: { dice: { bet: 10, payout: 0 }, slots: { bet: "a" } }, junk: 1 }, lastResults: { slotsGrid: [["cherry"]], rouletteNums: [3, 99, "x", 0], rouletteBets: { red: 10, n40: 5 }, slotsBet: -4 } });
  assert.ok(s.active.blackjack);
  assert.strictEqual(s.active.poker, undefined);
  assert.deepStrictEqual(Object.keys(s.active.pending), ["dice"]);
  assert.strictEqual(s.active.junk, undefined);
  assert.strictEqual(s.lastResults.slotsGrid, undefined);
  assert.deepStrictEqual(s.lastResults.rouletteNums, [3, 0]);
  assert.deepStrictEqual(s.lastResults.rouletteBets, { red: 10 });
  assert.strictEqual(s.lastResults.slotsBet, undefined);
});
test("a new game starts with the configured balance", () => {
  assert.strictEqual(LC.Storage.defaultState().wallet.balance, LC.CONFIG.startingBalance);
});
test("bets are checked against balance, minimum and table limit", () => {
  LC.state = LC.Storage.defaultState();
  LC.Storage.save = () => {}; LC.Storage.saveNow = () => {};
  const E = LC.Economy;
  assert.ok(!E.canBet(5).ok);
  assert.ok(!E.canBet(1001).ok);
  assert.ok(!E.canBet(600).ok); // over the Bronze table limit
  assert.ok(E.canBet(500).ok);
  assert.ok(!E.placeBet("slots", 2000));
  assert.strictEqual(E.balance(), 1000);
  assert.ok(E.placeBet("slots", 100));
  assert.strictEqual(E.balance(), 900);
  const r = E.settle("slots", 100, 350, "test");
  assert.strictEqual(r.net, 250);
  assert.strictEqual(E.balance(), 1250);
  assert.strictEqual(LC.state.wallet.biggestWin, 250);
  assert.ok(E.placeBet("slots", 200));
  E.settle("slots", 200, 0, "test");
  assert.strictEqual(LC.state.wallet.gamblingLost, 200);
  assert.strictEqual(LC.state.wallet.totalBets, 2);
  assert.strictEqual(LC.state.history.length, 2);
});
test("staged results survive until committed", () => {
  LC.state = LC.Storage.defaultState();
  const E = LC.Economy;
  E.placeBet("dice", 100);
  E.stage("dice", 100, 576, "Rolled 7");
  assert.strictEqual(E.balance(), 900);
  assert.ok(!E.isBroke());
  const out = E.commitAll();
  assert.strictEqual(out.length, 1);
  assert.strictEqual(E.balance(), 1476);
  assert.strictEqual(LC.state.active.pending, undefined);
});
test("vault and broke detection", () => {
  LC.state = LC.Storage.defaultState();
  const E = LC.Economy;
  assert.ok(E.deposit(995));
  assert.ok(!E.deposit(10));
  assert.ok(E.isBroke() && !E.isTrulyBroke());
  assert.ok(E.withdraw(995));
  LC.state.wallet.balance = 0;
  assert.ok(E.isTrulyBroke());
});

console.log("Plinko");
test("every table is symmetric and returns 96–99%", () => {
  for (const rows of LC.CONFIG.games.plinko.rows) for (const risk of Plinko.logic.RISKS) {
    const t = Plinko.logic.table(rows, risk);
    assert.strictEqual(t.length, rows + 1);
    assert.deepStrictEqual(t, t.slice().reverse());
    const r = Plinko.logic.rtp(rows, risk);
    assert.ok(r > 0.96 && r < 0.99, rows + "/" + risk + " rtp " + r);
  }
});
test("slot probabilities add up to 1", () => {
  for (const rows of [8, 12, 16]) {
    let s = 0; for (let k = 0; k <= rows; k++) s += Plinko.logic.prob(rows, k);
    assert.ok(Math.abs(s - 1) < 1e-9);
  }
});
test("a seeded drop is deterministic and pays the slot it lands in", () => {
  const a = Plinko.logic.drop(100, 16, "high", LC.util.seeded(42));
  const b = Plinko.logic.drop(100, 16, "high", LC.util.seeded(42));
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.path.length, 16);
  assert.strictEqual(a.k, a.path.reduce((x, y) => x + y, 0));
  assert.strictEqual(a.mult, Plinko.logic.table(16, "high")[a.k]);
  assert.strictEqual(a.payout, Math.floor(100 * a.mult + 1e-9));
  assert.strictEqual(Plinko.logic.payout(10, 0.2), 2);
  assert.strictEqual(Plinko.logic.payout(10, 1.1), 11);
});
test("simulated drops match the expected return", () => {
  const rnd = LC.util.seeded(7); let bet = 0, won = 0;
  for (let i = 0; i < 200000; i++) { const d = Plinko.logic.drop(100, 12, "medium", rnd); bet += 100; won += d.payout; }
  const r = won / bet;
  console.log("       (simulated 12-row medium " + (r * 100).toFixed(2) + "%)");
  assert.ok(Math.abs(r - Plinko.logic.rtp(12, "medium")) < 0.02);
});

console.log("Celebrations & careers");
test("win tiers", () => {
  const T = LC.Economy.winTier;
  assert.strictEqual(T(100, 0), "loss");
  assert.strictEqual(T(100, 100), "push");
  assert.strictEqual(T(100, 150), "small");
  assert.strictEqual(T(100, 400), "medium");
  assert.strictEqual(T(100, 1200), "big");
  assert.strictEqual(T(10, 120), "medium"); // 12x but too little money for a full-screen moment
  assert.strictEqual(T(100, 6000), "jackpot");
  assert.strictEqual(T(100, 150, ["jackpot"]), "jackpot");
});
test("big wins go to the hall of fame", () => {
  LC.state = LC.Storage.defaultState();
  const E = LC.Economy;
  E.placeBet("plinko", 100);
  const r = E.settle("plinko", 100, 1300, "16 rows");
  assert.strictEqual(r.tier, "big");
  assert.strictEqual(LC.state.majorWins.length, 1);
  E.placeBet("plinko", 100); E.settle("plinko", 100, 120, "small");
  assert.strictEqual(LC.state.majorWins.length, 1);
  const v = LC.Storage.validate(JSON.parse(JSON.stringify(LC.state)));
  assert.strictEqual(v.majorWins[0].tier, "big");
});
test("old job records keep their rank and bad fields are dropped", () => {
  const s = LC.Storage.validate({ jobs: { current: "fastfood", shiftType: "zzz", records: { fastfood: { shifts: 20, good: 9, best: 0.9, goals: { ff_8: 1, "BAD KEY": 1 } } } }, lastResults: { plinko: { rows: 12, risk: "high", recent: [{ m: 2, k: 3, rows: 12, risk: "high", win: 200 }, { m: "x" }] } } });
  const rec = s.jobs.records.fastfood;
  assert.strictEqual(rec.xp, 900);
  assert.deepStrictEqual(rec.goals, { ff_8: 1 });
  assert.strictEqual(s.jobs.shiftType, "regular");
  assert.strictEqual(s.lastResults.plinko.recent.length, 1);
  const ranks = LC.CONFIG.careerRanks;
  let idx = 0; ranks.forEach((r, i) => { if (rec.xp >= r.xp) idx = i; });
  assert.strictEqual(idx, 2);
});

/* ---------- Phase 3: stock exchange, sports, holdings ---------- */
require(js("progression.js"));
require(js("citytime.js"));
require(js("clock.js"));
const Market = require(js("market.js"));
require(js("learn.js"));
const Sports = require(js("sports.js"));
const Hold = require(js("holdings.js"));
const EM = require(js("empire-map.js"));
const fresh = (bal) => { LC.state = LC.Storage.defaultState(); if (bal != null) { LC.state.wallet.balance = bal; LC.state.ledger.opening = bal; } return LC.state; };
// rentals unlock at Entrepreneur level (one holding and $5,000 net worth), so start with a vending machine
const starter = (bal) => { fresh(bal + 500); assert.ok(Hold.buy("vending", "mall").ok); return LC.state; };

console.log("Stock exchange");
test("new save gets the new sections with safe defaults", () => {
  const s = fresh();
  ["city", "lcx", "learn", "sports", "holdings"].forEach((k) => assert.ok(s[k], k));
  assert.strictEqual(s.sports.credits, LC.CONFIG.sports.startCredits);
  assert.strictEqual(s.lcx.practice.cash, LC.CONFIG.lcx.practiceCash);
});
test("market is created with a year of history and moving prices", () => {
  fresh();
  const q = Market.quotes();
  assert.strictEqual(q.length, 10);
  q.forEach((x) => { assert.ok(x.p > 0 && isFinite(x.p)); assert.ok(Market.series(x.id, "1Y").length > 100); });
});
test("can't buy more than the wallet holds, can't oversell", () => {
  fresh(1000);
  assert.strictEqual(Market.buy("real", "VTLC", "dollars", 5000).ok, false);
  assert.strictEqual(LC.state.wallet.balance, 1000);
  const r = Market.buy("real", "VTLC", "dollars", 600);
  assert.ok(r.ok);
  assert.strictEqual(LC.state.wallet.balance, 400);
  assert.ok(Market.sell("real", "VTLC", r.sh + 1).ok === false);
  const s = Market.sell("real", "VTLC", r.sh);
  assert.ok(s.ok);
  assert.strictEqual(LC.state.wallet.balance, 400 + s.proceeds);
});
test("net worth counts shares once, not as cash too", () => {
  fresh(10000);
  Market.buy("real", "APLC", "dollars", 4000);
  const nw = LC.Economy.netWorthParts();
  const stocks = nw.parts.find((p) => p.id === "stocks").value;
  assert.ok(Math.abs(nw.total - (6000 + stocks)) < 1);
  assert.ok(stocks > 3900 && stocks < 4100);
});
test("practice account never touches the wallet", () => {
  fresh(500);
  assert.ok(Market.buy("practice", "MBLC", "dollars", 2000).ok);
  assert.strictEqual(LC.state.wallet.balance, 500);
  assert.strictEqual(LC.state.lcx.practice.cash, LC.CONFIG.lcx.practiceCash - 2000);
});
test("limit buy reserves cash so it can't be spent twice", () => {
  fresh(1000);
  const px = Market.quote("CNLC").p;
  const r = Market.placeLimit("real", "CNLC", "buy", 10, px * 0.5);
  assert.ok(r.ok, r.reason);
  assert.ok(LC.state.wallet.balance < 1000);
  const left = LC.state.wallet.balance;
  assert.strictEqual(Market.buy("real", "CNLC", "dollars", left + 1).ok, false);
});

console.log("Sports exchange");
test("every league plays a full season, playoffs and a champion", () => {
  fresh();
  Object.keys(Sports.LEAGUES).forEach((lid) => {
    let n = 0; while (Sports.nextGames(lid) && n < 20) { Sports.playNext(lid); n++; }
    assert.strictEqual(n, 12, lid);
    const L = Sports.lg(lid);
    assert.ok(L.playoffs.champ);
    assert.strictEqual(L.champs.length, 1);
    assert.ok(Sports.startNewSeason(lid));
    assert.strictEqual(Sports.lg(lid).season, 2);
  });
});
test("odds are fair-ish and include the margin", () => {
  fresh();
  const [h, a] = Sports.nextGames("LPL").games[0];
  const m = Sports.market("LPL", h, a, false);
  const book = 1 / m.win.h + 1 / m.win.a;
  assert.ok(book > 1 && book < 1.2, String(book));
});
test("predictions use credits only and respect the balance and limit", () => {
  fresh(777);
  assert.strictEqual(Sports.placePrediction({ lid: "LBA", key: "k", type: "win", pick: "h", stake: 2000, odds: 2 }).ok, false);
  LC.state.sports.credits = 100;
  assert.strictEqual(Sports.placePrediction({ lid: "LBA", key: "k", type: "win", pick: "h", stake: 150, odds: 2 }).ok, false);
  assert.ok(Sports.placePrediction({ lid: "LBA", key: "k", type: "win", pick: "h", stake: 100, odds: 2 }).ok);
  assert.strictEqual(LC.state.sports.credits, 0);
  assert.strictEqual(LC.state.wallet.balance, 777);
});
test("a prediction is settled against the real result", () => {
  fresh();
  const ng = Sports.nextGames("LSL"), [h, a] = ng.games[0];
  const key = "LSL|1|r0|" + h + "-" + a;
  Sports.placePrediction({ lid: "LSL", key, type: "win", pick: "h", stake: 100, odds: 2.5 });
  const out = Sports.playNext("LSL");
  const r = out.results.find((x) => x.key === key), p = LC.state.sports.preds[0];
  assert.strictEqual(p.status, Sports.winner(r) === "h" ? "won" : "lost");
  assert.strictEqual(LC.state.sports.credits, 900 + (p.status === "won" ? 250 : 0));
});
test("broken sports saves fall back safely", () => {
  const s = LC.Storage.validate({ sports: { credits: "x", preds: [{ lid: "NOPE" }], leagues: { LPL: { sched: "bad" } } } });
  assert.strictEqual(s.sports.credits, LC.CONFIG.sports.startCredits);
  assert.strictEqual(s.sports.preds.length, 0);
  assert.strictEqual(s.sports.leagues.LPL, null);
});

console.log("Holdings");
test("can't buy beyond your cash; property needs the minimum down payment", () => {
  fresh(400);
  assert.strictEqual(Hold.buy("vending", "mall").ok, false);
  starter(30000);
  const price = Hold.listPrice("rental", "suburbs");
  assert.strictEqual(Hold.buy("rental", "suburbs", price * 0.1).ok, false);
  const r = Hold.buy("rental", "suburbs", price * 0.2);
  assert.ok(r.ok, r.reason);
  assert.strictEqual(LC.state.wallet.balance, 30000 - r.paid);
  fresh(1e6);
  assert.strictEqual(Hold.buy("rental", "suburbs").ok, false, "locked until you own something");
  assert.strictEqual(Math.round(r.loan + r.paid), price);
});
test("net worth = cash + equity: loans are subtracted once", () => {
  starter(30000);
  const r = Hold.buy("rental", "suburbs", Hold.listPrice("rental", "suburbs") * 0.2);
  const nw = LC.Economy.netWorthParts(), vend = Hold.value(LC.state.holdings.assets[0]);
  assert.ok(Math.abs(nw.total - (LC.state.wallet.balance + r.paid + vend)) < 1, nw.total + " vs " + (LC.state.wallet.balance + r.paid + vend));
  assert.ok(Math.abs(nw.debt - r.loan) < 1);
});
test("a vending machine earns money over a month and can be collected", () => {
  fresh(1000);
  const a = Hold.buy("vending", "station").asset;
  for (let d = 2; d < 32; d++) Hold.runDay(d, true);
  assert.ok(a.till > 600, String(a.till));
  const before = LC.state.wallet.balance, got = Hold.collect(a.uid);
  assert.strictEqual(LC.state.wallet.balance, before + got);
  assert.strictEqual(a.till, 0);
});
test("rentals earn rent only while a tenant lives there", () => {
  starter(200000);
  const a = Hold.buy("rental", "uni", Hold.listPrice("rental", "uni")).asset;
  a.tenant = false; a.vacant = 0; a.rentLvl = 1.4;
  const save = LC.util.random; LC.util.random = () => 0.999; // no tenant found
  Hold.runDay(2, true);
  LC.util.random = save;
  const last = a.log[a.log.length - 1];
  assert.strictEqual(last.r, 0);
  assert.ok(last.e > 0);
});
test("selling pays off the loan and charges the fee", () => {
  starter(40000);
  const a = Hold.buy("rental", "suburbs", Hold.listPrice("rental", "suburbs") * 0.25).asset;
  const pv = Hold.sellPreview(a), before = LC.state.wallet.balance;
  assert.ok(Hold.sell(a.uid).ok);
  assert.strictEqual(LC.state.wallet.balance, before + pv.net);
  assert.strictEqual(LC.state.holdings.assets.length, 1);
});
test("locked holdings can't be bought early", () => {
  fresh(10000000);
  assert.strictEqual(Hold.buy("commercial", "downtown").ok, false);
});
test("broken holdings saves are cleaned up", () => {
  const s = LC.Storage.validate({ holdings: { assets: [{ uid: "x1", type: "vending", place: "mall", till: 50 }, { uid: "x2", type: "castle", place: "moon" }, { uid: "x1", type: "vending", place: "mall" }], tx: "nope" } });
  assert.strictEqual(s.holdings.assets.length, 1);
  assert.strictEqual(s.holdings.assets[0].till, 50);
  assert.deepStrictEqual(s.holdings.tx, []);
});

console.log("My Empire map");
const rich = (bal) => { fresh(bal); LC.state.holdings.assets = []; LC.state.wallet.balance = bal; return LC.state; };
const tycoon = () => { rich(5e7); for (let i = 0; i < 8; i++) assert.ok(Hold.buy("vending", "mall").ok); return LC.state; };
const passHours = (h) => { const per = LC.CONFIG.city.stepsPerDay; for (let i = 0; i < h; i++) { const c = LC.state.city; c.step++; if (c.step >= per) { c.step = 0; c.day++; Hold.runDay(c.day, true); } } };
test("the map has lots for every type in every area it can go", () => {
  Hold.ORDER.forEach((k) => { const t = Hold.TYPES[k]; if (!t.lot) return; t.places.forEach((p) => assert.ok(EM.freeLot(k, p, []), k + " in " + p)); });
  const ids = new Set(EM.LOTS.map((l) => l.id));
  assert.strictEqual(ids.size, EM.LOTS.length, "lot ids are unique");
  EM.LOTS.forEach((l) => { assert.ok(l.x >= 1 && l.y >= 1 && l.x + l.s <= EM.N - 1 && l.y + l.s <= EM.N - 1, l.id); });
  Object.keys(Hold.SPOTS).forEach((s) => assert.ok(EM.SPOT_LOT[s], "landmark for spot " + s));
  assert.ok(EM.LOTS.filter((l) => l.kind === "p").length >= 60);
});
test("lots never overlap and stay off the roads", () => {
  const seen = {};
  EM.LOTS.forEach((l) => { for (let x = l.x; x < l.x + l.s; x++) for (let y = l.y; y < l.y + l.s; y++) { const k = x + "," + y; assert.ok(!seen[k], "overlap at " + k); assert.ok(!EM.ROADS.includes(x) && !EM.ROADS.includes(y), "road at " + k); seen[k] = 1; } });
});
test("buying puts the building on a free lot; a taken lot can't be bought again", () => {
  starter(300000);
  const r = Hold.buy("rental", "suburbs", Hold.listPrice("rental", "suburbs"));
  assert.ok(r.ok, r.reason);
  assert.ok(r.asset.lot && EM.LOT[r.asset.lot].area === "suburbs");
  const again = Hold.buy("rental", "suburbs", Hold.listPrice("rental", "suburbs"), { lot: r.asset.lot });
  assert.strictEqual(again.ok, false);
  const wrong = Hold.buy("rental", "suburbs", Hold.listPrice("rental", "suburbs"), { lot: EM.freeLot("rental", "uni", LC.state.holdings.assets) });
  assert.strictEqual(wrong.ok, false, "a lot in another area is refused");
  assert.strictEqual(LC.state.holdings.assets.length, 2, "nothing extra was bought");
});
test("construction: cheaper, earns nothing until it opens, then runs on the same simulation", () => {
  tycoon();
  const lot = EM.freeLot("laundromat", "uni", LC.state.holdings.assets), before = LC.state.wallet.balance;
  const r = Hold.buy("laundromat", "uni", null, { lot, build: true });
  assert.ok(r.ok, r.reason);
  assert.strictEqual(r.paid, Hold.buildPrice("laundromat", "uni"));
  assert.ok(r.paid < Hold.listPrice("laundromat", "uni"));
  assert.strictEqual(LC.state.wallet.balance, before - r.paid);
  assert.ok(Hold.building(r.asset));
  assert.strictEqual(Hold.estimate(r.asset).net, 0);
  assert.strictEqual(Hold.simDay(r.asset, 99, Math.random), 0);
  assert.strictEqual(r.asset.log.length, 0);
  assert.ok(Hold.buildProgress(r.asset).left === Hold.TYPES.laundromat.build);
  passHours(Hold.TYPES.laundromat.build);
  assert.ok(!Hold.building(r.asset));
  passHours(LC.CONFIG.city.stepsPerDay * 3);
  assert.ok(r.asset.log.length >= 2 && r.asset.till > 0, "earning once open");
});
test("bigger buildings take longer to build", () => {
  const T = Hold.TYPES;
  assert.ok(T.laundromat.build < T.carwash.build && T.carwash.build < T.apartment.build && T.apartment.build < T.hotel.build && T.hotel.build < T.mall.build);
});
test("selling frees the lot and removes the building from the map", () => {
  tycoon();
  const r = Hold.buy("restaurant", "harbor");
  assert.ok(r.ok, r.reason);
  assert.ok(EM.occupant(r.asset.lot, LC.state.holdings.assets));
  assert.ok(Hold.sell(r.asset.uid).ok);
  assert.strictEqual(EM.occupant(r.asset.lot, LC.state.holdings.assets), null);
  assert.ok(Hold.buy("restaurant", "harbor", null, { lot: r.asset.lot }).ok, "the lot can be bought again");
});
test("saves: lots survive a reload; doubled-up and unknown lots are fixed", () => {
  tycoon();
  const a = Hold.buy("hotel", "harbor").asset, b = Hold.buy("apartment", "uni", Hold.listPrice("apartment", "uni")).asset;
  const raw = JSON.parse(JSON.stringify(LC.state));
  const s = LC.Storage.validate(raw);
  assert.strictEqual(s.holdings.assets.find((x) => x.uid === a.uid).lot, a.lot);
  raw.holdings.assets.find((x) => x.uid === b.uid).lot = a.lot; // two buildings claim one lot
  raw.holdings.assets.push({ uid: "old1", type: "rental", place: "oldtown", lot: "nowhere" }, { uid: "old2", type: "rental", place: "oldtown" });
  const s2 = LC.Storage.validate(raw), lots = s2.holdings.assets.filter((x) => Hold.TYPES[x.type].lot).map((x) => x.lot);
  assert.ok(lots.every(Boolean), "every building has a lot");
  assert.strictEqual(new Set(lots).size, lots.length, "no two share a lot");
  assert.strictEqual(s2.holdings.assets.find((x) => x.uid === a.uid).lot, a.lot, "the first owner keeps it");
  assert.ok(s2.holdings.assets.filter((x) => x.type === "vending").every((x) => x.lot === ""));
});
test("multi-unit buildings fill unit by unit and earn from leased units only", () => {
  tycoon();
  const a = Hold.buy("apartment", "uni", Hold.listPrice("apartment", "uni")).asset;
  assert.strictEqual(a.occ, 0);
  assert.strictEqual(Hold.estimate(a).rev, 0);
  for (let d = 2; d < 60; d++) Hold.simDay(a, d, LC.util.random);
  assert.ok(a.occ > 8, "filled up: " + a.occ);
  assert.ok(Math.abs(Hold.estimate(a).rev - Hold.rent(a) * a.occ / 16 / 30) <= 1);
  assert.ok(isFinite(a.till) && a.log.every((d) => isFinite(d.r) && isFinite(d.e)));
});
test("new business types simulate a year without breaking", () => {
  tycoon();
  ["restaurant", "hotel"].forEach((k) => {
    const p = Hold.TYPES[k].places[0], a = Hold.buy(k, p).asset;
    for (let d = 2; d < 362; d++) { Hold.simDay(a, d, LC.util.random); if (a.broken) Hold.repair(a.uid); if (a.stock < 30) a.stock = 100; }
    assert.ok(isFinite(a.till) && a.till > 0, k + " made money: " + a.till);
    assert.ok(Hold.value(a) > 0);
  });
});
test("upgrades are saved on the same asset the map draws", () => {
  tycoon();
  const a = Hold.buy("carwash", "shopping").asset;
  assert.ok(Hold.upgrade(a.uid, "wax").ok);
  const s = LC.Storage.validate(JSON.parse(JSON.stringify(LC.state)));
  assert.deepStrictEqual(s.holdings.assets.find((x) => x.uid === a.uid).ups, ["wax"]);
});
test("empire totals equal the holdings' own estimates, each asset counted once", () => {
  tycoon();
  Hold.buy("restaurant", "shopping"); Hold.buy("rental", "lakeside", Hold.listPrice("rental", "lakeside") * 0.5);
  const as = LC.state.holdings.assets, sm = EM.summary(as);
  assert.strictEqual(sm.n, as.length);
  assert.strictEqual(sm.net, as.reduce((s, a) => s + Hold.estimate(a).net, 0));
  assert.strictEqual(sm.value, as.reduce((s, a) => s + Hold.value(a), 0));
  assert.strictEqual(Object.values(sm.districts).reduce((s, d) => s + d.n, 0), as.length);
  assert.strictEqual(sm.districtCount, 2, "vending at the mall and the restaurant are both in the Shopping District");
  assert.strictEqual(sm.monthly, sm.net * 30);
});
test("the city develops as the empire grows", () => {
  assert.ok(EM.development("downtown", 0, 0) < EM.development("downtown", 2, 0));
  assert.ok(EM.development("downtown", 2, 0) < EM.development("downtown", 2, 3));
  assert.strictEqual(EM.development("downtown", 4, 10), 1);
});

console.log("Plinko multi-ball");
test("many balls can be staged at once and each settles as a Plinko round", () => {
  fresh(1000);
  for (let i = 0; i < 5; i++) { assert.ok(LC.Economy.placeBet("plinko", 20)); LC.Economy.stage("plinko:b" + i, 20, i === 0 ? 200 : 10, "x", []); }
  assert.strictEqual(LC.state.wallet.balance, 900);
  const saved = LC.Storage.validate(JSON.parse(JSON.stringify(LC.state)));
  assert.strictEqual(Object.keys(saved.active.pending).length, 5);
  const out = LC.Economy.commitAll();
  assert.strictEqual(out.length, 5);
  assert.strictEqual(LC.state.wallet.balance, 900 + 200 + 40);
  assert.ok(LC.state.history.slice(0, 5).every((h) => h.game === "plinko"));
});
test("bad pending keys are dropped from a save", () => {
  const s = LC.Storage.validate({ active: { pending: { "plinko:ok1": { bet: 5, payout: 0 }, "hack:x": { bet: 5, payout: 9e9 }, "plinko:BAD KEY": { bet: 5, payout: 5 } } } });
  assert.deepStrictEqual(Object.keys(s.active.pending), ["plinko:ok1"]);
});

/* ---------- City clock and the time of day ---------- */
console.log("City clock & time of day");
const CT = LC.CityTime, Clock = LC.Clock;
LC.Audio = LC.Audio || { play() {} };
const addAsset = (o) => { const a = Hold.validAsset(Object.assign({ uid: "t" + Math.random().toString(36).slice(2, 8), no: 1, cond: 100 }, o)); LC.state.holdings.assets.push(a); return a; };
const withNow = (t, fn) => { const real = Date.now; Date.now = () => t; try { return fn(); } finally { Date.now = real; } };

test("the calendar starts on Monday, January 1 of Year 1", () => {
  assert.strictEqual(CT.dateLong(1), "Monday, January 1, Year 1");
  assert.strictEqual(CT.dateShort(8), "Mon, Jan 8");
  assert.strictEqual(CT.date(31).monthName, "February");
  assert.strictEqual(CT.date(31).dom, 1);
  assert.strictEqual(CT.date(361).year, 2);
  assert.strictEqual(CT.weekday(6), 5); assert.ok(CT.isWeekend(6) && CT.isWeekend(7) && !CT.isWeekend(8));
  // months line up with the holdings seasons
  assert.strictEqual(Hold.seasonName(1), "Winter"); assert.strictEqual(Hold.seasonName(CT.MONTH * 6 + 1), "Summer");
});
test("12-hour clock text and the four parts of the day", () => {
  assert.strictEqual(CT.fmt12(0), "12:00 AM"); assert.strictEqual(CT.fmt12(12.5), "12:30 PM");
  assert.strictEqual(CT.fmt12(23.999), "11:59 PM"); assert.strictEqual(CT.fmt12(7, true), "7 AM");
  assert.strictEqual(CT.fmtHours([7, 22]), "7 AM–10 PM"); assert.strictEqual(CT.fmtHours([7, 24]), "7 AM–Midnight"); assert.strictEqual(CT.fmtHours([0, 24]), "Open 24 hours");
  assert.deepStrictEqual([4.99, 5, 11.99, 12, 16.99, 17, 20.99, 21].map(CT.period), ["night", "morning", "morning", "afternoon", "afternoon", "evening", "evening", "night"]);
});
test("light changes smoothly through the whole day in every season", () => {
  ["Winter", "Spring", "Summer", "Autumn"].forEach((s) => {
    let prev = CT.atmosphere(0, s);
    for (let h = 0.01; h < 24; h += 0.01) {
      const a = CT.atmosphere(h, s);
      for (let i = 0; i < 3; i++) assert.ok(Math.abs(a.mul[i] - prev.mul[i]) < 0.02, s + " jump at " + h.toFixed(2));
      assert.ok(Math.abs(a.dark - prev.dark) < 0.02);
      prev = a;
    }
    assert.strictEqual(CT.atmosphere(2, s).dark, 1); assert.strictEqual(CT.atmosphere(13, s).dark, 0);
  });
  assert.ok(CT.atmosphere(18.6).glow[3] > 0.2 && CT.atmosphere(13).glow[3] < 0.02, "sunset glows, noon doesn't");
  assert.ok(CT.atmosphere(12).sun && !CT.atmosphere(12).moon && CT.atmosphere(1).moon && !CT.atmosphere(1).sun);
  // summer days are longer than winter days
  assert.ok(CT.atmosphere(19.3, "Summer").dark < CT.atmosphere(19.3, "Winter").dark);
});
test("weekly demand averages out, so weekly earnings are unchanged", () => {
  Object.keys(CT.WEEK).forEach((k) => assert.ok(Math.abs(CT.WEEK[k].reduce((s, v) => s + v, 0) / 7 - 1) < 0.02, k));
  Object.keys(CT.CURVES).forEach((k) => assert.strictEqual(CT.CURVES[k].length, 24, k));
  assert.ok(CT.weekFactor("carwash", "suburbs", 6) > CT.weekFactor("carwash", "suburbs", 1), "Saturday car washes are busier");
  assert.ok(CT.weekFactor("vending", "school", 6) < 0.2, "school is shut at the weekend");
});
test("opening hours: open, closed and overnight", () => {
  const lw = { type: "laundromat", place: "suburbs", sched: "std" };
  assert.deepStrictEqual(CT.hoursOf(lw), [7, 22]);
  assert.ok(!CT.isOpenAt([7, 22], 6.99) && CT.isOpenAt([7, 22], 7) && CT.isOpenAt([7, 22], 21.99) && !CT.isOpenAt([7, 22], 22));
  assert.ok(CT.isOpenAt([0, 24], 3.3));
  assert.ok(!CT.isOpenAt(CT.hoursOf({ type: "vending", place: "school" }), 20), "school vending closes with the school");
  assert.strictEqual(CT.hoursOf({ type: "rental", place: "suburbs" }), null);
  assert.strictEqual(CT.footfall("dining", 3, [11, 22]), 0);
  assert.ok(CT.footfall("dining", 12.5, [11, 22]) > CT.footfall("dining", 15, [11, 22]), "lunch rush");
  assert.match(CT.openStatus([7, 22], 23).text, /Closed · opens 7 AM/);
  assert.match(CT.openStatus([7, 22], 9).text, /closes 10 PM/);
  const pk = CT.peak("dining", [11, 22]); assert.ok(pk[0] >= 17 && pk[0] <= 19, "dinner is the restaurant's peak");
});
test("longer hours win customers but cost wages, and pay best near the casino", () => {
  assert.deepStrictEqual(CT.scheduleEffect("laundromat", "std", 1), { sales: 1, cost: 0, extra: 0 });
  const late = CT.scheduleEffect("laundromat", "late", 1);
  assert.ok(late.sales > 1 && late.sales < 1.15 && late.cost === 3 * CT.HOURS.laundromat.hourCost);
  const sub = CT.scheduleEffect("restaurant", "allday", Hold.AREAS.suburbs.night), bw = CT.scheduleEffect("restaurant", "allday", Hold.AREAS.harbor.night);
  assert.ok(bw.sales > sub.sales, "night life by the casino brings late customers");
  assert.deepStrictEqual(CT.schedulesFor("carwash"), ["std", "late"]);
  assert.deepStrictEqual(CT.schedulesFor("hotel"), ["std"]);
});
test("holdings: opening hours are saved, validated and change sales and wages", () => {
  fresh(200000);
  LC.state.holdings.assets = []; LC.state.city.day = 1;
  const a = addAsset({ type: "laundromat", place: "downtown", stock: 100 });
  assert.strictEqual(a.sched, "std");
  const e0 = Hold.estimate(a);
  assert.ok(Hold.setSched(a.uid, "allday").ok);
  const e1 = Hold.estimate(a);
  assert.ok(e1.rev > e0.rev && e1.exp > e0.exp, "24 hours: more sales, more wages");
  assert.ok(!Hold.setSched(a.uid, "nonsense").ok);
  const v = LC.Storage.validate(JSON.parse(JSON.stringify(LC.state)));
  assert.strictEqual(v.holdings.assets[0].sched, "allday");
  const bad = JSON.parse(JSON.stringify(LC.state)); bad.holdings.assets[0].sched = "<script>";
  assert.strictEqual(LC.Storage.validate(bad).holdings.assets[0].sched, "std");
  // old saves without opening hours run on standard hours
  delete bad.holdings.assets[0].sched;
  assert.strictEqual(LC.Storage.validate(bad).holdings.assets[0].sched, "std");
  const ti = Hold.timeInfo(a); assert.ok(ti && ti.hoursText === "Open 24 hours" && ti.open);
});
test("hotels and short-term rentals follow the week", () => {
  fresh(3000000); LC.state.holdings.assets = [];
  const s = addAsset({ type: "str", place: "harbor", value: 400000, nightly: 220 });
  s.nightly = Math.round(Hold.strMarketNightly(s) * 1.3);
  assert.ok(Hold.strBookChance(s, 5) > Hold.strBookChance(s, 2), "Friday nights book better than Tuesdays");
});
test("clock: pause, 1× and 2× keep the exact time and save it", () => {
  fresh(1000);
  const c = LC.state.city; c.day = 3; c.step = 10; c.speed = 1;
  const t0 = 1e12;
  withNow(t0, () => { c.last = t0 - 5000; });
  const h1 = withNow(t0, () => Clock.hourF());
  assert.ok(Math.abs(h1 - 10.5) < 1e-9, "halfway through 10 AM: " + h1);
  withNow(t0, () => Clock.setSpeed(0));
  assert.ok(Clock.paused());
  // an hour of real time later: nothing moved
  assert.strictEqual(withNow(t0 + 3600e3, () => Clock.catchUp()), 0);
  assert.ok(Math.abs(withNow(t0 + 3600e3, () => Clock.hourF()) - 10.5) < 1e-9);
  assert.strictEqual(c.step, 10);
  // the paused moment survives a save and load
  const v = LC.Storage.validate(JSON.parse(JSON.stringify(LC.state)));
  assert.strictEqual(v.city.speed, 0); assert.ok(Math.abs(v.city.frac - 0.5) < 1e-9);
  // resume at 2×: the remaining half hour takes 2.5 s
  withNow(t0 + 3600e3, () => Clock.setSpeed(2));
  assert.ok(Math.abs(withNow(t0 + 3600e3, () => Clock.hourF()) - 10.5) < 1e-9, "no jump when the speed changes");
  assert.strictEqual(withNow(t0 + 3600e3 + 2400, () => Clock.catchUp()), 0);
  assert.strictEqual(withNow(t0 + 3600e3 + 2600, () => Clock.catchUp()), 1);
  assert.strictEqual(c.step, 11);
  assert.strictEqual(Clock.stepMs(), LC.CONFIG.city.stepMs / 2);
  // bad saved values fall back to 1×
  assert.strictEqual(LC.Storage.validate({ city: { speed: 7, frac: 3 } }).city.speed, 1);
  assert.strictEqual(LC.Storage.validate({ city: { speed: 7, frac: 3 } }).city.frac, 0);
  // an old save (no speed) runs at 1×
  assert.strictEqual(LC.Storage.validate({ city: { day: 9, step: 3, last: 5 } }).city.speed, 1);
});
test("clock: time away counts at 1× even when playing at 2×", () => {
  fresh(1000);
  const c = LC.state.city; c.day = 1; c.step = 0; c.speed = 2; const t0 = 2e12; c.last = t0;
  const n = withNow(t0 + LC.CONFIG.city.stepMs * 6 + 10, () => Clock.catchUp(true));
  assert.strictEqual(n, 6, "6 real city hours away at 1× = 6 hours, not 12");
  assert.strictEqual(c.step, 6);
  assert.match(Clock.label(), /^Mon, Jan 1 · 6:00 AM$/);
});
test("daily reward: once per city day, streaks over days, missed days played through reset it", () => {
  fresh(1000);
  const d = LC.state.daily, c = LC.state.city; c.day = 4;
  assert.ok(LC.Progress.dailyAvailable());
  const a1 = LC.Progress.claimDaily(); assert.strictEqual(a1, LC.CONFIG.daily.base);
  assert.ok(!LC.Progress.dailyAvailable());
  assert.strictEqual(LC.Progress.claimDaily(), 0, "no second claim on the same city day");
  // next city day: streak 2
  c.day = 5; // (the clock's day hooks are tested below)
  assert.ok(LC.Progress.dailyAvailable());
  assert.strictEqual(LC.Progress.dailyPreview().streak, 2);
  LC.Progress.claimDaily(); assert.strictEqual(d.streak, 2);
  // away for a few days: the streak survives
  c.day = 9; assert.strictEqual(LC.Progress.dailyPreview().streak, 3);
  // but a day played through without claiming breaks it
  d.broke = true; assert.strictEqual(LC.Progress.dailyPreview().streak, 1);
});
test("daily reward: the clock's day hook marks a missed day only if you were playing", () => {
  fresh(1000);
  LC.Progress.init();
  const d = LC.state.daily, c = LC.state.city; c.day = 2; c.step = 23; d.cday = 1; d.streak = 3; d.live = 20;
  Clock.advance(true); // day 3 starts; day 2 was played (20 live hours) but not claimed
  assert.strictEqual(c.day, 3); assert.ok(d.broke); assert.strictEqual(d.live, 0);
  d.broke = false; d.cday = 3; c.step = 23; d.live = 2;
  Clock.advance(true); // day 4: day 3 was claimed
  assert.ok(!d.broke);
  d.cday = 3; c.step = 23; d.live = 3;
  Clock.advance(true); // day 5: day 4 unclaimed but barely played (away) -> keeps the streak
  assert.ok(!d.broke);
});
test("challenges last a city week and old real-date challenges carry over", () => {
  fresh(1000);
  const c = LC.state.city, d = LC.state.daily;
  c.day = 1; const w1 = LC.Progress.ensureChallenges().map((x) => x.id).join();
  c.day = 7; assert.strictEqual(LC.Progress.ensureChallenges().map((x) => x.id).join(), w1, "same week, same challenges");
  c.day = 8; LC.Progress.ensureChallenges(); assert.strictEqual(d.challengeDay, "w2");
  // a save from before the city calendar keeps today's challenges and their progress
  d.challengeDay = LC.util.dayKey(); d.challenges = [{ id: "spins20", progress: 7, done: false, claimed: false }];
  const kept = LC.Progress.ensureChallenges();
  assert.strictEqual(kept[0].progress, 7); assert.strictEqual(d.challengeDay, "w2");
});
test("casino XP: Night Owl hours only change XP, never payouts", () => {
  const xpAt = (day, step) => { fresh(5000); LC.state.city.day = day; LC.state.city.step = step; LC.state.city.last = 0; const r = LC.Economy.settle("dice", 100, 0, ""); return r; };
  const noon = xpAt(1, 12), late = xpAt(1, 23), fri = xpAt(5, 23);
  assert.strictEqual(noon.xpMult, 1); assert.strictEqual(late.xpMult, 1.25); assert.strictEqual(fri.xpMult, 1.5);
  assert.ok(late.xp > noon.xp && fri.xp > late.xp);
  assert.strictEqual(late.payout, noon.payout);
  // Saturday 1 AM still counts as Friday night
  assert.strictEqual(CT.casinoXp(6, 1), 1.5); assert.strictEqual(CT.casinoXp(7, 1), 1.5); assert.strictEqual(CT.casinoXp(1, 1), 1.25);
});
test("jobs: rush-hour and night shifts pay extra at the right time", () => {
  assert.strictEqual(CT.shiftBonus("rush", 1, 8), 0.2); assert.strictEqual(CT.shiftBonus("rush", 1, 15), 0);
  assert.strictEqual(CT.shiftBonus("night", 1, 23), 0.25); assert.strictEqual(CT.shiftBonus("night", 1, 12), 0);
  assert.strictEqual(CT.shiftBonus("regular", 1, 8), 0);
  const ev = CT.upcoming(1, 10, 3); assert.ok(ev.length === 3 && ev.every((x, i) => i === 0 || x.in >= ev[i - 1].in));
});

/* ---------- Statistics, ledger and the local leaderboard ---------- */
const Stats = require(js("stats.js"));
const Board = require(js("board.js"));
console.log("Statistics and leaderboard");
const ledgerOk = () => { const m = Stats.money(); assert.ok(m.balanced, "ledger drift " + m.drift); return m; };
test("ledger: every wallet movement is recorded once and the books balance", () => {
  fresh(1000);
  ledgerOk();
  LC.Economy.placeBet("dice", 100); ledgerOk(); LC.Economy.settle("dice", 100, 250, ""); ledgerOk();
  LC.Economy.placeBet("dice", 50); LC.Economy.settle("dice", 50, 0, "");
  LC.Economy.earn(300, "wage", "Shift"); LC.Economy.earn(40, "reward", "Daily");
  LC.Economy.deposit(200); LC.Economy.withdraw(50);
  const m = ledgerOk();
  assert.strictEqual(m.casinoNet, 100); assert.strictEqual(m.wages, 300);
  assert.strictEqual(m.rewards, 40 + LC.state.wallet.rewardsEarned - 40, "level-up gifts are rewards too");
  assert.strictEqual(m.earned, m.wages + m.rewards, "casino winnings aren't counted as earned income");
});
test("ledger: stocks, limit orders, cancels and sales are investments, not spending", () => {
  fresh(5000);
  assert.ok(Market.buy("real", "VTLC", "dollars", 1000).ok); ledgerOk();
  const px = Market.quote("VTLC").p;
  assert.ok(Market.placeLimit("real", "APLC", "buy", 1, Math.max(1, Math.floor(Market.quote("APLC").p * 0.5))).ok); ledgerOk();
  Market.cancelOrder("real", LC.state.lcx.real.orders[0].oid); ledgerOk();
  assert.ok(Market.sell("real", "VTLC", LC.state.lcx.real.pos.VTLC.sh).ok);
  const m = ledgerOk();
  assert.strictEqual(m.spent, 0); assert.strictEqual(m.stocksIn, 1000);
  assert.ok(m.returned > 0 && px > 0);
  // net worth never counts the cash and the shares twice
  fresh(5000); Market.buy("real", "VTLC", "dollars", 1000);
  const nw = LC.Economy.netWorth(), s = Market.summary("real");
  assert.ok(Math.abs(nw - (LC.state.wallet.balance + s.value + s.reserved)) < 1);
});
test("ledger: buying, collecting from and selling a business balance too", () => {
  fresh(3000);
  assert.ok(Hold.buy("vending", "mall").ok); ledgerOk();
  const a = LC.state.holdings.assets[0];
  a.till = 120; // profit waiting in the machine is part of its value, then moves to the wallet once
  const before = LC.Economy.netWorth();
  Hold.collect(a.uid); ledgerOk();
  assert.ok(Math.abs(LC.Economy.netWorth() - before) < 1, "collecting moves money, it doesn't create it");
  assert.strictEqual(Stats.money().income, 120);
  assert.ok(Hold.sell(a.uid).ok); ledgerOk();
  assert.strictEqual(Stats.ownership().businesses, 0);
});
test("ledger: an old save without one starts balanced from its lifetime counters", () => {
  const raw = JSON.parse(JSON.stringify(fresh(2500)));
  delete raw.ledger; raw.wallet.wagesEarned = 900; raw.wallet.gamblingWon = 400; raw.wallet.gamblingLost = 300;
  LC.state = LC.Storage.validate(raw);
  const m = ledgerOk();
  assert.strictEqual(m.wages, 900); assert.ok(m.migrated);
  // and bad ledger numbers are cleaned up
  raw.ledger = { opening: 1000, in: { wages: -50, bogus: 9, casino: "x" }, out: { stocks: 1e3 } };
  LC.state = LC.Storage.validate(raw);
  assert.deepStrictEqual(LC.state.ledger.in, {}); assert.strictEqual(LC.state.ledger.out.stocks, 1000);
});
test("money on the table is rebuilt from the rounds in progress, never trusted from the save", () => {
  const raw = JSON.parse(JSON.stringify(fresh(1000)));
  raw.wallet.staked = 99999;
  raw.active = { pending: { dice: { bet: 40, payout: 0, detail: "" } } };
  assert.strictEqual(LC.Storage.validate(raw).wallet.staked, 40);
});
test("snapshot reads the real save: level, achievements, ownership, careers", () => {
  fresh(5000);
  LC.state.xp = 5000; LC.state.achievements = { first_win: 1, not_a_real_achievement: 2 };
  Hold.buy("vending", "mall");
  const sn = Stats.snapshot();
  assert.strictEqual(sn.lvl, LC.Progress.level());
  const real = Object.keys(LC.state.achievements).filter((id) => LC.Progress.achievements().some((a) => a.id === id)).length;
  assert.ok(LC.state.achievements.not_a_real_achievement);
  assert.strictEqual(sn.ach, real, "unknown achievement ids don't count");
  assert.strictEqual(sn.biz, 1); assert.strictEqual(sn.nw, Math.round(LC.Economy.netWorth()));
  Object.keys(sn).forEach((k) => { if (typeof sn[k] === "number") assert.ok(isFinite(sn[k]), k); });
});
const snapOf = (o) => Object.assign({ nw: 1000, xp: 0, lvl: 1, biz: 0, prop: 0, inc: 0, ach: 0, stk: 0, job: 0, play: 0, stkPct: 0, jobTitle: "" }, o);
const T = (d, h) => new Date(2026, 11, d, h || 12).getTime(); // December 2026; the 14th is a Monday
test("board: repeated refreshes overwrite one entry and never stack up", () => {
  const b = { v: 1, recs: {} };
  for (let i = 0; i < 20; i++) Board.update(b, "main", snapOf({ nw: 5000 }), { pid: "pa1", name: "Ana" }, T(16, 10));
  assert.strictEqual(Object.keys(b.recs).length, 1);
  assert.strictEqual(b.recs.main.days.length, 1);
  assert.strictEqual(Board.rank(b, "networth", "all", "main", T(16, 11)).rows[0].value, 5000);
});
test("board: weekly, monthly and all-time views use real gains with a timestamp", () => {
  const b = { v: 1, recs: {} };
  Board.update(b, "main", snapOf({ nw: 1000 }), { pid: "pa1", name: "Ana" }, T(1));
  Board.update(b, "main", snapOf({ nw: 40000 }), { pid: "pa1", name: "Ana" }, T(12)); // end of last week
  Board.update(b, "main", snapOf({ nw: 46000 }), { pid: "pa1", name: "Ana" }, T(16));
  Board.update(b, "s2abc", snapOf({ nw: 1000 }), { pid: "pb2", name: "Ben" }, T(15, 9));
  Board.update(b, "s2abc", snapOf({ nw: 9000 }), { pid: "pb2", name: "Ben" }, T(16));
  const all = Board.rank(b, "networth", "all", "main", T(16));
  assert.deepStrictEqual(all.rows.map((r) => r.name), ["Ana", "Ben"]);
  const wk = Board.rank(b, "networth", "week", "main", T(16));
  assert.deepStrictEqual(wk.rows.map((r) => [r.name, r.value]), [["Ben", 8000], ["Ana", 6000]]);
  const mo = Board.rank(b, "networth", "month", "main", T(16));
  assert.strictEqual(mo.rows.find((r) => r.name === "Ana").value, 45000);
  assert.ok(b.recs.main.updatedAt === T(16));
  assert.strictEqual(Board.weekStart("2026-12-16"), "2026-12-14");
});
test("board: movement since yesterday and new entries", () => {
  const b = { v: 1, recs: {} };
  Board.update(b, "main", snapOf({ nw: 5000 }), { pid: "pa1", name: "Ana" }, T(15));
  Board.update(b, "s2abc", snapOf({ nw: 3000 }), { pid: "pb2", name: "Ben" }, T(15));
  Board.update(b, "s2abc", snapOf({ nw: 8000 }), { pid: "pb2", name: "Ben" }, T(16));
  Board.update(b, "s3xyz", snapOf({ nw: 100 }), { pid: "pc3", name: "Cy" }, T(16));
  const v = Board.rank(b, "networth", "all", "main", T(16));
  const by = (n) => v.rows.find((r) => r.name === n);
  assert.strictEqual(by("Ben").move, 1); assert.strictEqual(by("Ana").move, -1); assert.strictEqual(by("Cy").move, "new");
});
test("board: a reset or restored save starts its history again", () => {
  const b = { v: 1, recs: {} };
  Board.update(b, "main", snapOf({ nw: 1000 }), { pid: "pa1", name: "Ana" }, T(14));
  Board.update(b, "main", snapOf({ nw: 900000 }), { pid: "pz9", name: "Ana" }, T(16));
  assert.strictEqual(Board.rank(b, "networth", "week", "main", T(16)).rows[0].value, 0, "imported wealth isn't this week's gain");
});
test("board: hand-edited or impossible entries are left out", () => {
  const b = { v: 1, recs: {} };
  Board.update(b, "main", snapOf({ nw: 1000 }), { pid: "pa1", name: "Ana" }, T(16));
  Board.update(b, "s2abc", snapOf({ nw: 2000 }), { pid: "pb2", name: "Ben" }, T(16));
  const raw = JSON.parse(JSON.stringify(b));
  raw.recs.s2abc.cur.nw = 99999999; // edited without a matching signature
  const parsed = Board.parse(JSON.stringify(raw));
  const v = Board.rank(parsed, "networth", "all", "main", T(16));
  assert.deepStrictEqual(v.rows.map((r) => r.name), ["Ana"]); assert.strictEqual(v.unverified.length, 1);
  assert.strictEqual(Board.parse("{broken").recs && Object.keys(Board.parse("{broken").recs).length, 0);
});
test("board: every category ranks from the snapshot", () => {
  const b = { v: 1, recs: {} };
  Board.update(b, "main", snapOf({ xp: 900, lvl: 4, biz: 3, inc: 250, ach: 5, stk: -40, job: 800 }), { pid: "pa1", name: "Ana" }, T(16));
  Board.update(b, "s2abc", snapOf({ xp: 1200, lvl: 5, biz: 1, inc: 600, ach: 2, stk: 300, job: 100 }), { pid: "pb2", name: "Ben" }, T(16));
  const lead = (c) => Board.rank(b, c, "all", "main", T(16)).rows[0].name;
  assert.deepStrictEqual(Board.CATEGORIES.map((c) => lead(c.id)), ["Ben", "Ben", "Ana", "Ben", "Ana", "Ben", "Ana"]);
});

console.log("\nPilot");
const AGC = require(js("agc/data.js"));
require(js("agc/world.js"));
const Sim = require(js("agc/sim.js"));
const agcFresh = () => { fresh(1000); return AGC.state(); };
const smallWorld = (id) => AGC.World.generate(AGC.mapDef(id), 256);
test("agc: save section starts clean and repairs bad data", () => {
  const a = agcFresh();
  assert.strictEqual(a.xp, 0); assert.strictEqual(a.merit, 0);
  assert.ok(a.owned.kestrel && a.units.armor && a.paints.field);
  const raw = LC.Storage.defaultState();
  raw.agc = { xp: -50, merit: "lots", owned: { kestrel: 1, ghost: 1 }, selected: "ghost", stats: { kills: -3 } };
  const v = LC.Storage.validate(raw).agc;
  assert.strictEqual(v.xp, 0); assert.strictEqual(v.merit, 0);
  assert.ok(!v.owned.ghost); assert.strictEqual(v.selected, "kestrel"); assert.strictEqual(v.stats.kills, 0);
});
test("agc: Merit unlocks respect rank and cost and never touch the Lucky City wallet", () => {
  const a = agcFresh();
  const bal = LC.state.wallet.balance;
  assert.ok(!AGC.unlock("aircraft", "swiftlet").ok); // rank too low
  a.xp = 1200; a.merit = 500;
  const r = AGC.unlock("aircraft", "swiftlet");
  assert.ok(!r.ok && /900 Merit/.test(r.reason));
  a.merit = 1000;
  assert.ok(AGC.unlock("aircraft", "swiftlet").ok);
  assert.strictEqual(a.merit, 100); assert.ok(a.owned.swiftlet);
  assert.ok(!AGC.unlock("aircraft", "swiftlet").ok); // already owned
  assert.strictEqual(LC.state.wallet.balance, bal);
});
test("agc: battle rewards are paid once, only for the active battle", () => {
  const a = agcFresh();
  const id = AGC.startBattle("saltmere");
  const r = { id, map: "saltmere", ac: "kestrel", win: true, secs: 600, score: 800, kills: 3, groundKills: 2, deaths: 1, captures: 4, objectives: 2, objTotal: 4, recon: 0, deployed: 3, flightSecs: 400 };
  const pay = AGC.finishBattle(r);
  assert.ok(pay.ok); assert.ok(pay.rewards.xp > 0 && pay.rewards.merit > 0);
  const xp = a.xp, merit = a.merit;
  assert.ok(!AGC.finishBattle(r).ok, "a second finish pays nothing");
  assert.strictEqual(a.xp, xp); assert.strictEqual(a.merit, merit);
  assert.strictEqual(a.stats.matches, 1); assert.strictEqual(a.stats.kills, 3); assert.strictEqual(a.history.length, 1);
  // an abandoned battle pays nothing either
  const id2 = AGC.startBattle("saltmere");
  assert.ok(AGC.abandonStale());
  assert.ok(!AGC.finishBattle(Object.assign({}, r, { id: id2 })).ok);
  assert.strictEqual(a.stats.matches, 1);
});
test("agc: rewards are capped, and a loss still pays participation", () => {
  const big = AGC.rewardsFor({ score: 1e9, secs: 1e9, win: true });
  assert.ok(big.xp <= 1400 && big.merit <= 1000);
  const loss = AGC.rewardsFor({ score: 0, secs: 300, win: false });
  assert.ok(loss.xp > 0 && loss.merit > 0);
  assert.deepStrictEqual(AGC.rewardsFor({ score: -50, secs: -10, win: false }), AGC.rewardsFor({ score: 0, secs: 0, win: false }));
});
test("agc: daily challenges progress from battles and claim once", () => {
  const a = agcFresh();
  const list = AGC.ensureDaily();
  assert.strictEqual(list.length, 3);
  list[0].done = true; list[0].prog = AGC.challengeDef(list[0].id).target;
  const xp = a.xp;
  assert.ok(AGC.claimChallenge(list[0].id));
  assert.ok(a.xp > xp);
  assert.strictEqual(AGC.claimChallenge(list[0].id), null);
});
test("agc: terrain, points and roads are generated and connected", () => {
  AGC.MAPS.forEach((m) => {
    const w = smallWorld(m.id);
    assert.strictEqual(w.points.length, m.points.length); assert.ok(w.points.length >= 5); assert.strictEqual(w.supply.length, 3);
    Object.values(w.fields).forEach((f) => assert.ok(!w.isWater(f.x, f.y) && (f.team === "blue" || f.team === "red"), m.id + " airfield " + f.key + " on land"));
    assert.ok(!w.isWater(w.bases.blue.x, w.bases.blue.y) && !w.isWater(w.bases.red.x, w.bases.red.y), m.id + " bases on land");
    const path = w.path(w.bases.blue.x, w.bases.blue.y, w.bases.red.x, w.bases.red.y);
    assert.ok(path.length >= 1, m.id + " road from base to base");
    for (let i = 0; i < 200; i++) assert.ok(isFinite(w.heightAt(Math.random() * w.N, Math.random() * w.N)));
  });
});
test("agc: a full battle runs to a result without errors", () => {
  agcFresh();
  const def = AGC.mapDef("saltmere"), w = smallWorld("saltmere");
  const M = Sim.create({ world: w, map: def, aircraft: AGC.aircraft("kestrel"), seed: 5, rank: 0, units: { recon: 1, armor: 1, transport: 1 }, id: 9, timeLimit: 240 });
  M.view = "map";
  let steps = 0;
  while (!M.over && steps < 30 * 300) { Sim.step(M, 1 / 30); steps++; }
  assert.ok(M.over && M.result, "battle ends");
  assert.strictEqual(M.result.id, 9);
  M.aircraft.forEach((a) => assert.ok(isFinite(a.x + a.y + a.z)));
  ["score", "kills", "deaths", "captures", "secs"].forEach((k) => assert.ok(M.result[k] >= 0 && isFinite(M.result[k]), k));
  assert.ok(M.strength.blue >= 0 && M.strength.red >= 0);
});
test("agc: unit commands and reinforcements", () => {
  agcFresh();
  const def = AGC.mapDef("saltmere"), w = smallWorld("saltmere");
  const M = Sim.create({ world: w, map: def, aircraft: AGC.aircraft("kestrel"), seed: 3, units: { recon: 1, armor: 1, transport: 1 }, autoDeploy: false });
  const ids = M.units.filter((u) => u.team === "blue").map((u) => u.id);
  assert.ok(!Sim.command(M, [], "hold").ok);
  assert.ok(!Sim.command(M, ids, "capture").ok, "capture needs a point");
  assert.ok(Sim.command(M, ids, "capture", { point: "B" }).ok);
  M.units.filter((u) => u.team === "blue").forEach((u) => assert.strictEqual(u.order.point, "B"));
  ["advance", "hold", "retreat", "regroup"].forEach((c) => assert.ok(Sim.command(M, ids, c).ok, c));
  assert.ok(Sim.command(M, ids.slice(1), "support", { unit: ids[0] }).ok);
  assert.ok(Sim.command(M, ids, "defend", { point: "A" }).ok);
  // deploying costs command points and checks unlocks
  M.cp.blue = 10;
  assert.ok(!Sim.deploy(M, "armor", "blue").ok);
  M.cp.blue = 200;
  const n = M.units.length;
  assert.ok(Sim.deploy(M, "armor", "blue").ok);
  assert.strictEqual(M.units.length, n + 1); assert.strictEqual(M.cp.blue, 120);
  assert.ok(!Sim.deploy(M, "defense", "blue").ok, "locked unit class");
});
test("agc: the aircraft model flies, stalls and keeps its values finite", () => {
  agcFresh();
  const def = AGC.mapDef("granite"), w = smallWorld("granite");
  const M = Sim.create({ world: w, map: def, aircraft: AGC.aircraft("swiftlet"), seed: 2, units: { recon: 1, armor: 1, transport: 1 } });
  const p = M.player, x0 = p.x, y0 = p.y;
  p.ctrl.throttle = 1;
  for (let i = 0; i < 60; i++) Sim.step(M, 1 / 30);
  assert.ok(Math.hypot(p.x - x0, p.y - y0) > 5, "it moves forward");
  p.ctrl.throttle = 0; p.ctrl.pitch = 1;
  for (let i = 0; i < 300 && !p.stall; i++) Sim.step(M, 1 / 30);
  assert.ok(p.stall || p.downT || p.speed < p.def.cruise, "pulling up at idle bleeds speed");
  assert.ok(isFinite(p.x + p.y + p.z + p.speed));
});

test("agc: upgrades spend Merit, change stats on a copy and survive validation", () => {
  const a = agcFresh();
  const base = AGC.aircraft("kestrel"), before = JSON.stringify(base);
  assert.ok(!AGC.buyUpgrade("swiftlet", "engine").ok, "not owned");
  assert.ok(!AGC.buyUpgrade("kestrel", "warp").ok, "unknown upgrade");
  a.merit = 100;
  assert.ok(!AGC.buyUpgrade("kestrel", "engine").ok, "too poor");
  a.merit = 5000;
  const bal = LC.state.wallet.balance;
  assert.deepStrictEqual(AGC.buyUpgrade("kestrel", "engine"), { ok: true, level: 1 });
  assert.strictEqual(a.merit, 5000 - AGC.UPGRADES.find((g) => g.id === "engine").costs[0]);
  AGC.buyUpgrade("kestrel", "engine"); AGC.buyUpgrade("kestrel", "engine");
  assert.strictEqual(AGC.upgLevel("kestrel", "engine"), 3);
  assert.ok(!AGC.buyUpgrade("kestrel", "engine").ok, "capped at 3");
  AGC.buyUpgrade("kestrel", "airframe");
  const u = AGC.upgraded(base);
  assert.ok(u.max > base.max && u.accel > base.accel && u.hp > base.hp);
  assert.strictEqual(u.gun.dmg, base.gun.dmg);
  assert.strictEqual(JSON.stringify(AGC.aircraft("kestrel")), before, "the catalogue is never changed");
  assert.strictEqual(LC.state.wallet.balance, bal, "upgrades never touch the casino wallet");
  const raw = JSON.parse(JSON.stringify(LC.state));
  raw.agc.upg = { kestrel: { engine: 9, guns: -2, warp: 2 }, ghost: { engine: 1 }, swiftlet: { engine: 1 } };
  const v = LC.Storage.validate(raw).agc.upg;
  assert.deepStrictEqual(v.kestrel, { engine: 3 });
  assert.ok(!v.ghost && !v.swiftlet, "only owned, known aircraft keep upgrades");
});
test("agc: AI pilots get callsigns and deaths are counted", () => {
  agcFresh();
  const def = AGC.mapDef("saltmere"), w = smallWorld("saltmere");
  const M = Sim.create({ world: w, map: def, aircraft: AGC.aircraft("kestrel"), seed: 3, units: {} });
  const names = M.aircraft.filter((x) => !x.isPlayer).map((x) => x.name);
  assert.ok(names.length >= 2);
  names.forEach((n) => assert.ok(/^(Falcon|Raven|Anvil|Hammer) \d+$/.test(n), "callsign " + n));
  assert.strictEqual(new Set(names).size, names.length, "callsigns are unique");
  for (let i = 0; i < 30 * 200 && !M.over; i++) Sim.step(M, 1 / 30);
  M.aircraft.forEach((x) => assert.ok((x.deaths || 0) >= 0 && Number.isInteger(x.deaths || 0)));
  const kills = M.aircraft.reduce((t, x) => t + x.kills, 0), deaths = M.aircraft.reduce((t, x) => t + (x.deaths || 0), 0);
  assert.ok(deaths >= kills, "every kill is someone's death");
});
test("agc: world exports colours, materials and town buildings for the 3D view", () => {
  const w = smallWorld("saltmere"), N = w.N;
  assert.strictEqual(w.alb.length, N * N); // packed RGBA assert.strictEqual(w.mat.length, N * N);
  for (let i = 0; i < N * N; i += 97) assert.ok(w.mat[i] >= 0 && w.mat[i] <= 8);
  assert.ok(w.towns.length > 0);
  w.towns.forEach((t) => assert.ok(isFinite(t.x + t.y + t.z + t.w + t.l + t.hgt + t.ang) && t.w > 0 && t.hgt > 0));
});
test("agc: 3D models are finite, distinct and stand on their gear", () => {
  require(js("agc/models3d.js"));
  const Mo = AGC.Models;
  const fin = (d) => { for (let i = 0; i < d.length; i++) if (!isFinite(d[i])) return false; return true; };
  const sizes = new Set();
  AGC.AIRCRAFT.forEach((ac) => {
    const m = Mo.aircraft(ac.shape);
    assert.ok(m.count > 1000 && m.count % 3 === 0, ac.id + " has a real mesh");
    assert.ok(fin(m.data), ac.id + " data is finite");
    assert.ok(m.opaqueCount + m.glassCount + m.discCount <= m.count);
    assert.ok(m.span > 5 && m.length > 5 && m.guns.length > 0 && m.lights.length >= 3);
    assert.ok(Math.abs(m.stance.pitch) < 0.35 && m.stance.ground > 0, ac.id + " gear stance");
    sizes.add(m.count);
  });
  assert.ok(sizes.size >= 4, "aircraft are visibly different models");
  ["armor", "transport", "support", "recon", "defense"].forEach((k) => { const u = Mo.unit(k); assert.ok(u.count > 50 && fin(u.data), k); });
  const w = smallWorld("granite");
  const t = Mo.buildTowns(w.towns), f = Mo.buildAirfields(w.fields);
  assert.ok(t.count > 0 && fin(t.data) && f.count > 0 && fin(f.data));
});
test("agc: 3D renderer loads in Node, reports no WebGL and builds sane environments", () => {
  require(js("agc/render3d.js")); const R3 = AGC.Render3D;
  assert.strictEqual(typeof R3.create, "function");
  Object.keys(R3.TIMES).forEach((t) => Object.keys(R3.WEATHER).forEach((wid) => {
    const E = R3.environment(t, wid);
    assert.ok(E.sunDir[2] > 0 && E.fogDen > 0 && E.sunCol.every(isFinite), t + "/" + wid);
  }));
  ["low", "medium", "high"].forEach((q, i, arr) => { if (i) assert.ok(R3.QUALITY[q].far >= R3.QUALITY[arr[i - 1]].far); });
});

/* ---------- Corporate Empire ---------- */
console.log("Corporate Empire");
const Corp = require(js("corp.js"));
if (!LC.UI) LC.UI = { toast() {} }; // corp achievements and events toast; Node has no screen
const seeded = (seed) => Corp.rng(seed);
// a business owner ready to found a company: a restaurant and a carwash, plenty of cash
const company = (bal) => {
  rich(bal || 5e6);
  for (let i = 0; i < 8; i++) Hold.buy("vending", "mall"); // reach the level where restaurants unlock
  assert.ok(Hold.buy("restaurant", Hold.TYPES.restaurant.places[0]).ok);
  assert.ok(Hold.buy("carwash", Hold.TYPES.carwash.places[0]).ok);
  LC.state.holdings.assets = LC.state.holdings.assets.filter((a) => a.type !== "vending");
  LC.state.holdings.assets.forEach((a) => { a.ready = 0; });
  return LC.state;
};
const simBoth = (seed, withCorp) => {
  // run the same seeded day for every asset and return the results
  const out = [];
  LC.state.holdings.assets.forEach((a) => { const r = seeded(seed); out.push(Hold.simDay(JSON.parse(JSON.stringify(a)), 40, r)); });
  return out;
};
test("corp: a new save has an empty, valid corporate section", () => {
  const s = fresh();
  assert.ok(s.corp && s.corp.founded === 0 && Array.isArray(s.corp.execs));
  assert.strictEqual(Corp.effects({ type: "restaurant", uid: "z" }), null, "no company: holdings run exactly as before");
});
test("corp: founding needs holdings and net worth, costs the fee once", () => {
  fresh(1e6); assert.ok(!Corp.canFound().ok);
  company(1e6);
  const before = LC.state.wallet.balance;
  const r = Corp.found("Testco"); assert.ok(r.ok, r.reason);
  assert.strictEqual(LC.state.wallet.balance, before - Corp.FOUND_FEE);
  assert.ok(!Corp.found("Again").ok);
  assert.strictEqual(LC.state.corp.pool.length, 24, "three candidates per role");
  assert.ok(Object.keys(LC.state.corp.staff).length === 2, "staff for both businesses");
});
test("corp: a company with default staff and no executives earns exactly what it did before", () => {
  company();
  const plain = simBoth(77);
  const est0 = LC.state.holdings.assets.map((a) => Hold.estimate(a));
  assert.ok(Corp.found("Same").ok);
  assert.deepStrictEqual(simBoth(77), plain);
  assert.deepStrictEqual(LC.state.holdings.assets.map((a) => Hold.estimate(a)), est0);
  // properties too
  rich(5e6); for (let i = 0; i < 8; i++) Hold.buy("vending", "mall");
  const pl = Hold.buy("rental", "suburbs", Hold.listPrice("rental", "suburbs")); assert.ok(pl.ok, pl.reason); LC.state.holdings.assets.forEach((a) => { a.ready = 0; });
  const p0 = simBoth(5);
  assert.ok(Corp.found("Same2").ok);
  assert.deepStrictEqual(simBoth(5), p0);
});
test("corp: candidates are complete, varied and priced by ability", () => {
  company(); Corp.found("Pool");
  const pool = LC.state.corp.pool;
  Corp.ROLE_ORDER.forEach((role) => assert.strictEqual(pool.filter((p) => p.role === role).length, 3, role));
  pool.forEach((p) => {
    assert.ok(p.first && p.last && p.age >= 22 && p.bg && p.traits.length >= 1 && p.salary > 0 && p.sign > 0, "fields " + p.id);
    const sw = Corp.strengths(p); assert.ok(sw.good.length && sw.bad.length);
    assert.ok(Corp.stars(p) >= 1 && Corp.stars(p) <= 5);
  });
  const sorted = pool.filter((p) => p.role === "cfo").sort((a, b) => Corp.score(a) - Corp.score(b));
  assert.ok(Corp.marketPay(sorted[2]) >= Corp.marketPay(sorted[0]), "better people cost more");
  // the same seed gives the same people
  const ids = pool.map((p) => p.first + p.last + p.salary).join();
  LC.state.corp.seq = 1; Corp.refreshPool(LC.state.corp.poolSeed);
  assert.strictEqual(LC.state.corp.pool.map((p) => p.first + p.last + p.salary).join(), ids);
});
test("corp: hiring takes a seat and the signing bonus; seats are limited by the office", () => {
  company(); Corp.found("Seats");
  const pool = LC.state.corp.pool, cmo = pool.find((p) => p.role === "cmo"), cfo = pool.find((p) => p.role === "cfo");
  const bal = LC.state.wallet.balance;
  assert.ok(Corp.hire(cmo.id).ok);
  assert.strictEqual(LC.state.wallet.balance, bal - cmo.sign);
  assert.ok(!Corp.hire(cfo.id).ok, "the home office has one seat");
  assert.ok(Corp.upgradeOffice().ok);
  assert.ok(Corp.hire(cfo.id).ok);
  assert.ok(!Corp.hire(pool.find((p) => p.role === "cmo").id).ok, "one per role");
});
test("corp: executives really change the numbers, in the direction of their role", () => {
  company(); Corp.found("Effects"); Corp.upgradeOffice(); Corp.upgradeOffice();
  const a = LC.state.holdings.assets.find((x) => x.type === "restaurant");
  const e0 = Hold.estimate(a);
  const best = (role) => LC.state.corp.pool.filter((p) => p.role === role).sort((x, y) => Corp.score(y) - Corp.score(x))[0];
  const cmo = best("cmo"); Corp.hire(cmo.id);
  const e1 = Hold.estimate(a);
  assert.ok(e1.rev > e0.rev, "CMO raises sales");
  const cfo = best("cfo"); Corp.hire(cfo.id);
  const e2 = Hold.estimate(a);
  assert.ok(e2.exp < e1.exp + (e2.rev - e1.rev), "CFO cuts costs");
  const fx = Corp.effects(a); assert.ok(fx.rev > 1 && fx.cost < 0);
  const imp = Corp.impactOf(Corp.findExec(cmo.id)); assert.ok(imp.gain > 0 && typeof imp.net === "number");
});
test("corp: executives are not free: a small company loses money on a big salary", () => {
  company(); Corp.found("Small");
  const ceo = LC.state.corp.pool.filter((p) => p.role === "ceo").sort((x, y) => Corp.score(y) - Corp.score(x))[0];
  const imp = Corp.impactOf(ceo);
  assert.ok(imp.net < 0, "a CEO for two small businesses costs more than they add (" + imp.gain + " vs " + ceo.salary + ")");
});
test("corp: salaries are paid every city day, from the corporate account first", () => {
  company(); Corp.found("Payroll");
  const p = LC.state.corp.pool.find((x) => x.role === "hr"); Corp.hire(p.id);
  const e = Corp.findExec(p.id), bal = LC.state.wallet.balance;
  LC.state.corp.till = 100;
  Corp.runDay(41, true, seeded(1));
  assert.strictEqual(LC.state.wallet.balance, bal - (e.salary - 100));
  assert.strictEqual(LC.state.corp.till, 0);
  Corp.runDay(42, true, seeded(2));
  assert.strictEqual(LC.state.wallet.balance, bal - (e.salary - 100) - e.salary);
  // broke: the shortfall becomes unpaid payroll (a debt) and morale falls
  LC.state.wallet.balance = 0; const m = e.mor;
  Corp.runDay(43, true, seeded(3));
  assert.strictEqual(LC.state.corp.owed, e.salary);
  assert.ok(LC.Economy.netWorthParts().parts.find((x) => x.id === "corp").debt === e.salary);
  Corp.runDay(44, true, seeded(4)); assert.ok(e.mor < m || !Corp.findExec(p.id), "unpaid executives get unhappy");
  LC.state.wallet.balance = 1e6; Corp.runDay(45, true, seeded(5)); assert.strictEqual(LC.state.corp.owed, 0, "back pay is paid first");
});
test("corp: staffing: under-staffing loses sales, over-staffing only adds cost", () => {
  company(); Corp.found("Staff");
  const a = LC.state.holdings.assets.find((x) => x.type === "restaurant"), st = Corp.staffOf(a);
  const base = Hold.estimate(a);
  Corp.setStaff(a.uid, "cook", 1); Corp.setStaff(a.uid, "srv", 2);
  const low = Hold.estimate(a);
  assert.ok(low.rev < base.rev * 0.8, "short-staffed sales fall");
  assert.ok(low.exp < base.exp, "fewer wages");
  Corp.setStaff(a.uid, "cook", 6); Corp.setStaff(a.uid, "srv", 8);
  const hi = Hold.estimate(a);
  assert.ok(hi.exp - base.exp > 400, "double staff costs a lot more");
  assert.ok(hi.rev < base.rev * 1.05, "but barely sells more");
  assert.ok(hi.net < base.net, "over-staffing loses money");
  assert.strictEqual(st.r.cook, 6);
});
test("corp: low wages make staff unhappy and they quit; good wages bring them back", () => {
  company(); Corp.found("Wages");
  const a = LC.state.holdings.assets.find((x) => x.type === "restaurant"), st = Corp.staffOf(a);
  Corp.setWage(a.uid, 0.8);
  const n0 = Corp.headcount(st);
  for (let d = 50; d < 90; d++) Corp.runDay(d, true, seeded(d));
  assert.ok(st.sat < 55, "satisfaction fell to " + st.sat);
  assert.ok(Corp.headcount(st) < n0, "some staff quit");
  Corp.setWage(a.uid, 1.15);
  for (let d = 90; d < 140; d++) Corp.runDay(d, true, seeded(d));
  assert.ok(st.sat > 70 && Corp.coverage(a.type, st) >= 0.95, "better pay fills the team again");
});
test("corp: books read the holdings logs without double counting, and the ledger still balances", () => {
  company(); Corp.found("Books");
  const p = LC.state.corp.pool.find((x) => x.role === "coo"); Corp.hire(p.id);
  const L = LC.state.ledger;
  for (let d = 60; d < 75; d++) { LC.state.city.day = d; Hold.runDay(d, true); Corp.runDay(d, true, seeded(d)); }
  const h = LC.state.corp.hist[LC.state.corp.hist.length - 1];
  const sumR = LC.state.holdings.assets.reduce((s, a) => s + a.log[a.log.length - 1].r, 0);
  const sumE = LC.state.holdings.assets.reduce((s, a) => s + a.log[a.log.length - 1].e, 0);
  assert.strictEqual(h.rev, sumR, "revenue = the holdings' own revenue");
  assert.ok(Math.abs(h.opex + h.sp - sumE) <= 2, "operating costs + staff wages = the holdings' own costs");
  assert.strictEqual(h.noi, h.rev - h.opex - h.sp - h.ep);
  Hold.collectAll(); Corp.collect();
  const sum = (b) => Object.values(b).reduce((s, v) => s + v, 0);
  const w = LC.state.wallet;
  assert.strictEqual(w.balance + w.vault, L.opening + sum(L.in) - sum(L.out), "ledger identity");
  assert.ok(L.out.payroll > 0, "payroll is its own ledger line");
});
test("corp: acquisitions are real assets with their own income, counted once in net worth", () => {
  company(5e7); Corp.found("Deals");
  for (let i = 0; i < 4; i++) Corp.upgradeOffice();
  const def = Corp.COMPANIES[0];
  const nw0 = LC.Economy.netWorth();
  const r = Corp.acquire(def.id); assert.ok(r.ok, r.reason);
  const nw1 = LC.Economy.netWorth();
  assert.ok(nw0 - nw1 < def.price * 0.3, "buying a company converts cash into a company, not into nothing");
  assert.ok(!Corp.acquire(def.id).ok, "only once");
  for (let d = 100; d < 110; d++) Corp.runDay(d, true, seeded(d));
  const co = LC.state.corp.cos[0];
  assert.strictEqual(co.log.length, 10);
  assert.ok(LC.state.corp.till > -1e9);
  const corpPart = LC.Economy.netWorthParts().parts.find((x) => x.id === "corp").value;
  assert.strictEqual(corpPart, Corp.officeValue() + Corp.coValue(co) + LC.state.corp.till);
  const locked = Corp.COMPANIES.find((x) => x.region); assert.ok(!Corp.canAcquire(locked).ok, "some deals need a regional office");
  assert.ok(Corp.openRegion(locked.region).ok); assert.ok(Corp.canAcquire(locked).ok || LC.state.corp.brand < locked.brand);
});
test("corp: events offer choices with real consequences", () => {
  company(); Corp.found("Events"); Corp.upgradeOffice();
  const p = LC.state.corp.pool.find((x) => x.role === "cmo"); Corp.hire(p.id);
  const e = Corp.findExec(p.id); e.mor = 50;
  const ev = { id: "t1", kind: "raise", d: 1, exp: 99, data: { exec: e.id, pct: 10 } };
  LC.state.corp.events.push(ev);
  const view = Corp.events()[0]; assert.ok(view.title && view.choices.length === 3);
  const sal = e.salary; const r = Corp.decide("t1", "yes"); assert.ok(r.ok);
  assert.strictEqual(e.salary, Math.round(sal * 1.1 / 10) * 10);
  const a = LC.state.holdings.assets[0];
  LC.state.corp.events.push({ id: "t2", kind: "surge", d: 1, exp: 99, data: { uid: a.uid, cost: 500 } });
  const before = Hold.estimate(a).rev;
  Corp.decide("t2", "temp"); assert.ok(Hold.estimate(a).rev > before, "temps lift sales");
  // many random days never throw and never leave more than three open decisions
  for (let d = 200; d < 320; d++) { LC.state.city.day = d; Corp.runDay(d, false, seeded(d)); }
  assert.ok(LC.state.corp.events.length <= 3);
  assert.ok(LC.state.corp.reports.length >= 3, "monthly reports");
});
test("corp: save round trip keeps everything and cleans bad data", () => {
  company(); Corp.found("Saved"); Corp.upgradeOffice();
  Corp.hire(LC.state.corp.pool.find((x) => x.role === "hr").id);
  const raw = JSON.parse(JSON.stringify(LC.state));
  const s = LC.Storage.validate(raw);
  assert.deepStrictEqual(s.corp.execs, LC.state.corp.execs);
  assert.strictEqual(s.corp.name, "Saved");
  const bad = LC.Storage.validate({ corp: { founded: "x", execs: [{ id: "a", role: "king" }, null], staff: { u1: { r: { cook: -5 }, w: 9 } }, cos: [{ id: "nope" }], tier: 99, brand: 500 } });
  assert.strictEqual(bad.corp.execs.length, 0); assert.strictEqual(bad.corp.tier, Corp.OFFICES.length - 1); assert.strictEqual(bad.corp.brand, 100);
  assert.strictEqual(bad.corp.staff.u1.r.cook, 0); assert.strictEqual(bad.corp.staff.u1.w, 1.5); assert.strictEqual(bad.corp.cos.length, 0);
});

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
