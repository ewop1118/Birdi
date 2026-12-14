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

console.log("\n" + passed + " passed, " + failed + " failed");
process.exit(failed ? 1 : 0);
