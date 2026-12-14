/* Lucky City · config.js
   The whole game economy in one place. Change numbers here to rebalance the game:
   starting money, bet limits, payouts, wages, XP, rewards, VIP tiers and unlocks.
   All money is fictional virtual currency. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});

  LC.CONFIG = {
    version: "1.0.0",
    saveKey: "luckycity:v1:save",

    /* ---------- Wallet ---------- */
    startingBalance: 1000,
    minBet: 10,               // below this balance (and an empty vault) the player is broke
    historyLimit: 120,        // rounds kept in the game history
    highBetConfirmRatio: 0.5, // ask before a single bet of 50%+ of the balance (if the setting is on)

    /* ---------- Daily login reward ---------- */
    daily: { base: 200, perStreakDay: 50, maxStreak: 7 },

    /* ---------- VIP tiers (by lifetime amount wagered) ---------- */
    vip: [
      { id: "bronze",   name: "Bronze",   wagered: 0,        maxBet: 500,   dailyMult: 1,    color: "#c98a5a" },
      { id: "silver",   name: "Silver",   wagered: 25000,    maxBet: 1000,  dailyMult: 1.25, color: "#c9d1dc" },
      { id: "gold",     name: "Gold",     wagered: 100000,   maxBet: 2500,  dailyMult: 1.5,  color: "#e3c36a" },
      { id: "platinum", name: "Platinum", wagered: 500000,   maxBet: 10000, dailyMult: 2,    color: "#9fe3e0" },
      { id: "diamond",  name: "Diamond",  wagered: 2500000,  maxBet: 50000, dailyMult: 3,    color: "#b9a8ff" },
    ],

    /* ---------- XP & levels ---------- */
    xp: {
      perDollarWagered: 0.08, // 100 XP per $1,250 wagered
      maxPerRound: 120,
      minPerRound: 2,
      winBonus: 4,
      shiftBase: 40,          // + up to shiftPerf more for a perfect shift
      shiftPerf: 60,
      levelBase: 120,         // XP to go from level n to n+1 = levelBase * n^levelExp
      levelExp: 1.35,
      levelUpCash: 100,       // cash gift per level reached (x level / 2, rounded)
    },

    /* ---------- Games ---------- */
    games: {
      slots: {
        bets: [10, 20, 50, 100, 200, 500, 1000, 2500, 5000, 10000, 25000, 50000],
        // 5 reels x 3 rows, 10 paylines. Pays are multiples of the LINE bet (total bet / 10).
        // weight = how often a symbol shows up on a reel. Tuned to ~95% return (see tests/logic.test.js).
        symbols: [
          { id: "cherry",  name: "Cherry",  weight: 30, pays: { 3: 7, 4: 18, 5: 50 } },
          { id: "lemon",   name: "Lemon",   weight: 27, pays: { 3: 9, 4: 24, 5: 70 } },
          { id: "grape",   name: "Grapes",  weight: 23, pays: { 3: 13, 4: 35, 5: 100 } },
          { id: "bell",    name: "Bell",    weight: 16, pays: { 3: 20, 4: 60, 5: 200 } },
          { id: "bar",     name: "Bar",     weight: 11, pays: { 3: 35, 4: 120, 5: 400 } },
          { id: "seven",   name: "Seven",   weight: 7,  pays: { 3: 60, 4: 250, 5: 1000 } },
          { id: "diamond", name: "Diamond", weight: 4,  pays: { 3: 100, 4: 500, 5: 2500 } },
          { id: "wild",    name: "Wild",    weight: 3,  pays: { 3: 150, 4: 750, 5: 5000 }, wild: true },
        ],
        // Row index (0 top, 1 middle, 2 bottom) for each reel
        paylines: [
          [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
          [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0],
        ],
      },
      blackjack: {
        bets: [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000],
        decks: 6,
        reshuffleAt: 0.25,     // reshuffle when less than 25% of the shoe is left
        blackjackPays: 1.5,    // 3:2
        dealerHitsSoft17: false,
        allowDouble: true,
        allowSplit: true,
      },
      roulette: {
        chips: [10, 25, 100, 500, 1000, 5000, 25000],
        // Profit multiple on a winning bet (European single-zero wheel)
        pays: { straight: 35, dozen: 2, column: 2, even: 1 },
      },
      poker: {
        bets: [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000],
        // Jacks or Better 9/6. Values are total return per $1 bet (1 = bet back).
        paytable: [
          { id: "royal",    name: "Royal Flush",     pays: 800 },
          { id: "sflush",   name: "Straight Flush",  pays: 50 },
          { id: "quads",    name: "Four of a Kind",  pays: 25 },
          { id: "full",     name: "Full House",      pays: 9 },
          { id: "flush",    name: "Flush",           pays: 6 },
          { id: "straight", name: "Straight",        pays: 4 },
          { id: "trips",    name: "Three of a Kind", pays: 3 },
          { id: "twopair",  name: "Two Pair",        pays: 2 },
          { id: "jacks",    name: "Jacks or Better", pays: 1 },
        ],
      },
      dice: {
        bets: [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000],
        houseEdge: 0.04,      // multiplier = (36 / ways) * (1 - edge)
        minMultiplier: 1.04,  // hide bets that would pay less than this
      },
    },

    /* ---------- Jobs ---------- */
    shiftHours: 8,
    jobs: [
      {
        id: "fastfood", title: "Fast Food Worker", employer: "Lucky Bites Burger Co.",
        activity: "orders", seconds: 45, minPay: 150, maxPay: 250, unlock: { level: 1 },
        blurb: "Build orders off the ticket before the lunch rush buries you.",
        how: "Read the order ticket and tap each item on the menu. Finished orders are served automatically. Wrong items cost you.",
      },
      {
        id: "grocery", title: "Grocery Store Clerk", employer: "FreshWay Market",
        activity: "sort", seconds: 45, minPay: 160, maxPay: 270, unlock: { level: 1 },
        blurb: "Products roll down the belt. Get each one to the right aisle.",
        how: "Send each product to its aisle with the buttons (or keys 1 to 5). Speed and accuracy both count.",
      },
      {
        id: "hotel", title: "Hotel Receptionist", employer: "The Gilded Palms Resort",
        activity: "checkin", seconds: 50, minPay: 200, maxPay: 340, unlock: { level: 3 },
        blurb: "Check guests in: find the booking, then hand over the right key.",
        how: "Find the guest's reservation (or press No booking), then pick a clean, vacant room of the type they booked.",
      },
      {
        id: "delivery", title: "Delivery Driver", employer: "Neon Express Couriers",
        activity: "route", seconds: 50, minPay: 240, maxPay: 400, unlock: { level: 5 },
        blurb: "Pick the fastest route across town. Traffic jams cost time.",
        how: "Each block takes 1 minute and each red jam adds 3 minutes. Pick the route with the lowest total time.",
      },
      {
        id: "security", title: "Security Guard", employer: "Lucky City Casino Security",
        activity: "watch", seconds: 45, minPay: 280, maxPay: 460, unlock: { level: 8 },
        blurb: "Watch the camera wall and flag anyone who doesn't belong.",
        how: "Flag people in hoods without a staff badge before they leave the frame. Staff in uniform with a gold badge are fine: flagging them is a false alarm.",
      },
    ],
    // Promotions within a job. "good" = shifts with at least goodShiftPerf performance.
    goodShiftPerf: 0.5,
    ranks: [
      { name: "Trainee",    good: 0,  mult: 1 },
      { name: "Associate",  good: 3,  mult: 1.2 },
      { name: "Senior",     good: 8,  mult: 1.45 },
      { name: "Supervisor", good: 15, mult: 1.75 },
      { name: "Manager",    good: 25, mult: 2.1 },
    ],

    /* ---------- Cosmetics ---------- */
    themes: [
      { id: "classic",  name: "Classic Gold",   desc: "Black lacquer and champagne gold.", unlock: { level: 1 } },
      { id: "emerald",  name: "Emerald Lounge", desc: "Deep green velvet and brass.",      unlock: { level: 3 } },
      { id: "neon",     name: "Neon Strip",     desc: "Hot pink and electric cyan.",       unlock: { level: 6 } },
      { id: "sapphire", name: "Royal Sapphire", desc: "Midnight blue and silver.",          unlock: { level: 10 } },
      { id: "rose",     name: "Rose Noir",      desc: "Rose gold for Gold VIPs.",           unlock: { vip: "gold" } },
      { id: "diamond",  name: "Diamond Club",   desc: "Ice white for millionaires.",        unlock: { achievement: "millionaire" } },
    ],
    titles: [
      { id: "newcomer",   name: "Newcomer",       unlock: { level: 1 } },
      { id: "regular",    name: "Regular",        unlock: { achievement: "regular" } },
      { id: "workhorse",  name: "Workhorse",      unlock: { achievement: "hard_worker" } },
      { id: "cardshark",  name: "Card Shark",     unlock: { achievement: "first_blackjack" } },
      { id: "spinner",    name: "Reel Spinner",   unlock: { achievement: "lucky_seven" } },
      { id: "comeback",   name: "Comeback Kid",   unlock: { achievement: "comeback" } },
      { id: "highroller", name: "High Roller",    unlock: { achievement: "high_roller" } },
      { id: "tycoon",     name: "Tycoon",         unlock: { achievement: "ten_k" } },
      { id: "vip",        name: "VIP",            unlock: { vip: "silver" } },
      { id: "legend",     name: "City Legend",    unlock: { achievement: "millionaire" } },
    ],
    avatarColors: ["#d4af37", "#2fbf71", "#e0446a", "#3aa0ff", "#a970ff", "#ff8a3d", "#e6e6e6", "#19c6c6"],
  };

  if (typeof module !== "undefined" && module.exports) module.exports = LC.CONFIG;
})(typeof window !== "undefined" ? window : globalThis);
