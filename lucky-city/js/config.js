/* Lucky City · config.js
   The whole game economy in one place. Change numbers here to rebalance the game:
   starting money, bet limits, payouts, wages, XP, rewards, VIP tiers and unlocks.
   All money is fictional virtual currency. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});

  LC.CONFIG = {
    version: "1.2.0",
    saveKey: "luckycity:v1:save",

    /* ---------- Wallet ---------- */
    startingBalance: 1000,
    minBet: 10,               // below this balance (and an empty vault) the player is broke
    historyLimit: 120,        // rounds kept in the game history
    highBetConfirmRatio: 0.5, // ask before a single bet of 50%+ of the balance (if the setting is on)

    /* ---------- Daily login reward ---------- */
    // the daily reward can be claimed once per city day (4 real minutes at normal speed)
    daily: { base: 100, perStreakDay: 25, maxStreak: 7 },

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
      plinko: {
        bets: [10, 20, 50, 100, 200, 500, 1000, 2500, 5000, 10000, 25000, 50000],
        rows: [8, 12, 16],
        // Multipliers for the bottom slots, from the edge to the center (the board is symmetric).
        // The ball goes left or right at every peg with equal chance, so slot k is hit with
        // probability C(rows, k) / 2^rows. Every table returns about 97–98% (see tests/logic.test.js).
        tables: {
          8:  { low: [6, 2, 1.1, 1, 0.45],                     medium: [13, 3, 1.3, 0.7, 0.35],                    high: [29, 4, 1.4, 0.3, 0.2] },
          12: { low: [10, 3, 1.6, 1.4, 1.1, 1, 0.45],          medium: [33, 11, 4, 2, 1.1, 0.6, 0.25],             high: [170, 24, 8, 2, 0.7, 0.2, 0.15] },
          16: { low: [16, 9, 2, 1.4, 1.3, 1.2, 1.1, 1, 0.45],  medium: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.25],     high: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.15] },
        },
      },
    },

    /* ---------- Win celebrations (by payout ÷ bet) ---------- */
    celebrate: {
      medium: 3,    // 3× or more: bigger counter, confetti
      big: 10,      // 10× or more: full-screen BIG WIN
      jackpot: 50,  // 50× or more (or a royal flush / five wilds): JACKPOT
      minBigNet: 200, // a full-screen celebration also needs at least this much profit
      keep: 30,     // major wins kept in the hall of fame
    },

    /* ---------- Jobs ---------- */
    shiftHours: 8,
    // Each job is a career with five ranks. Ranks are earned with job XP (good shifts earn more).
    // `ranks` are the titles for that job; pay multipliers and XP thresholds are shared (careerRanks).
    jobs: [
      {
        id: "fastfood", title: "Fast Food Worker", employer: "Lucky Bites Burger Co.",
        activity: "kitchen", seconds: 45, minPay: 150, maxPay: 250, unlock: { level: 1 },
        ranks: ["Trainee", "Cashier", "Shift Leader", "Assistant Manager", "Restaurant Manager"],
        blurb: "Customers line up, tickets fly in. Build every burger in the right order before patience runs out.",
        how: "Tap a customer's ticket to work on it, then tap ingredients in the order shown, bottom bun first. Completed orders are served automatically. Wrong ingredients and customers who walk out lower your rating; fast, clean orders build a combo.",
      },
      {
        id: "grocery", title: "Grocery Store Clerk", employer: "FreshWay Market",
        activity: "conveyor", seconds: 45, minPay: 160, maxPay: 270, unlock: { level: 1 },
        ranks: ["Bagger", "Stock Clerk", "Department Lead", "Assistant Store Manager", "Store Manager"],
        blurb: "Products ride the belt faster and faster. Get each one to the right section before it falls off.",
        how: "The glowing item is next. Tap its section (or press its number key), or drag the item onto a bin. Any item on the belt can be picked first by tapping it. Items that reach the end are lost, and the belt speeds up as the shift goes on.",
      },
      {
        id: "hotel", title: "Hotel Receptionist", employer: "The Gilded Palms Resort",
        activity: "frontdesk", seconds: 60, minPay: 200, maxPay: 340, unlock: { level: 3 },
        ranks: ["Front Desk Trainee", "Receptionist", "Senior Receptionist", "Front Office Supervisor", "Front Office Manager"],
        blurb: "Guests arrive with bookings, requests and IDs. Match the reservation, pick the right room, hand over the key.",
        how: "Find the guest's booking (name AND nights must match) or mark them as a walk-in. Then pick a clean, vacant room of the right type that meets any special request, and issue the key. Later ranks add ID checks: decline a guest whose ID doesn't match the booking.",
      },
      {
        id: "delivery", title: "Delivery Driver", employer: "Neon Express Couriers",
        activity: "drive", seconds: 60, minPay: 240, maxPay: 400, unlock: { level: 5 },
        ranks: ["Bike Courier", "Driver", "Senior Driver", "Route Lead", "Dispatch Manager"],
        blurb: "Drive the van block by block across a city full of road works and traffic. Beat every deadline.",
        how: "Tap a glowing street corner next to the van (or use the arrow keys / WASD) to drive one block. Each block takes 1 minute, traffic jams take 3, and road works can't be crossed. Drop every package before its deadline; plan short routes for efficiency bonuses and keep your on-time streak going.",
      },
      {
        id: "security", title: "Security Guard", employer: "Lucky City Casino Security",
        activity: "patrol", seconds: 60, minPay: 280, maxPay: 460, unlock: { level: 8 },
        ranks: ["Trainee Guard", "Security Officer", "Senior Officer", "Shift Supervisor", "Head of Security"],
        blurb: "Watch the casino floor and spot anything out of place: spills, lost items, open doors, guests where they shouldn't be.",
        how: "Tap anything unusual on the floor, then file the right report. Unusual: an unattended bag, a spill, a dropped wallet, the fire door left open, or a guest without a gold staff badge inside the STAFF ONLY area. Staff with badges belong there. Answer the quick observation checks when they pop up.",
      },
    ],
    // Shared career ladder: job XP needed for each rank, and the pay multiplier at that rank.
    // A shift earns 20 + up to 100 job XP depending on performance (x the shift type's XP bonus).
    careerRanks: [
      { xp: 0, mult: 1 },
      { xp: 300, mult: 1.2 },
      { xp: 800, mult: 1.45 },
      { xp: 1500, mult: 1.75 },
      { xp: 2500, mult: 2.1 },
    ],
    // Shift types unlock with rank: harder shifts pay and teach more.
    shiftTypes: [
      { id: "regular", name: "Regular shift", rank: 0, pay: 1,    xp: 1,    difficulty: 0, desc: "Standard pace." },
      { id: "rush",    name: "Rush hour",     rank: 1, pay: 1.3,  xp: 1.25, difficulty: 1, desc: "Busier and faster. +30% pay." },
      { id: "night",   name: "Night shift",   rank: 3, pay: 1.6,  xp: 1.5,  difficulty: 2, desc: "The hardest shift in town. +60% pay." },
    ],
    goodShiftPerf: 0.5,   // shifts at or above this count as "good"

    /* ---------- City clock (stock exchange and holdings run on it) ---------- */
    // One city hour = stepMs real milliseconds, so one city day = 24 × 10 s = 4 real minutes.
    city: { stepMs: 10000, stepsPerDay: 24, maxCatchUpDays: 5 },

    /* ---------- LCX · Lucky City Stock Exchange (all companies are fictional) ---------- */
    // vol = typical daily move (0.016 = 1.6%). growth = long-run yearly drift of the business.
    // beta = how strongly it follows the whole market. yield = yearly dividend (paid with each report).
    lcx: {
      historyDays: 365,     // pre-built price history on a new save
      keepDays: 730,        // daily closes kept in the save
      reportEvery: 30,      // city days between earnings reports for each company
      newsPerDay: 0.6,      // average company/sector news items per city day
      practiceCash: 10000,  // Learn to Trade practice account (cannot leave the classroom)
      maxOrders: 10,
      companies: [
        { id: "NKLC", name: "NIKO Athletics", industry: "Athletic apparel", sector: "consumer", price: 92,  shares: 1500, eps: 3.4,  growth: 0.08, vol: 0.016, beta: 1.0, health: "A", yield: 0.012, color: "#ff6b3d",
          desc: "Running shoes, team kits and gym wear sold in every mall in Lucky City. Strong brand, steady growth, sensitive to how much people spend." },
        { id: "APLC", name: "APPLIQ", industry: "Consumer tech", sector: "tech", price: 184, shares: 3000, eps: 6.9,  growth: 0.12, vol: 0.017, beta: 1.15, health: "A", yield: 0.005, color: "#9aa7ff",
          desc: "Phones, tablets and the AppliQ Store. Huge cash pile and loyal customers; new product launches move the stock." },
        { id: "AZLC", name: "AMZONIC", industry: "E-commerce & cloud", sector: "tech", price: 141, shares: 2600, eps: 3.1,  growth: 0.14, vol: 0.02, beta: 1.25, health: "B", yield: 0,
          color: "#ffb02e", desc: "Online shopping, next-day delivery vans and a fast-growing cloud business. Grows quickly, spends heavily." },
        { id: "VTLC", name: "VOLTARA", industry: "Electric vehicles", sector: "energy", price: 63,  shares: 900,  eps: 0.7,  growth: 0.2,  vol: 0.036, beta: 1.6, health: "C", yield: 0,
          color: "#38e1ff", desc: "Electric cars and home batteries. Big promises, thin profits and the wildest swings on the exchange." },
        { id: "MBLC", name: "McBITE", industry: "Restaurants", sector: "consumer", price: 118, shares: 750,  eps: 5.6,  growth: 0.05, vol: 0.011, beta: 0.7, health: "A", yield: 0.024, color: "#ffd23f",
          desc: "Burgers, fries and drive-thrus on every corner. Slow, steady and pays a dividend." },
        { id: "CNLC", name: "COCA NOVA", industry: "Beverages", sector: "staples", price: 58,  shares: 2100, eps: 2.5,  growth: 0.04, vol: 0.009, beta: 0.55, health: "A", yield: 0.031, color: "#ff3d6e",
          desc: "Sodas, sparkling water and energy drinks. One of the calmest stocks in the city, with a generous dividend." },
        { id: "STLC", name: "STREAMLY", industry: "Streaming media", sector: "media", price: 76,  shares: 1100, eps: 1.9,  growth: 0.1,  vol: 0.024, beta: 1.2, health: "B", yield: 0,
          color: "#a970ff", desc: "Films, series and live shows on demand. Subscriber numbers in each report can send it flying or falling." },
        { id: "GCLC", name: "GAMECORE", industry: "Video games", sector: "media", price: 47,  shares: 800,  eps: 1.6,  growth: 0.11, vol: 0.028, beta: 1.3, health: "B", yield: 0,
          color: "#3fd98d", desc: "Consoles and hit game franchises. Big releases mean big quarters; delays hurt." },
        { id: "SKLC", name: "SKYNETIC", industry: "Satellites & aerospace", sector: "industrial", price: 112, shares: 600, eps: 2.2, growth: 0.15, vol: 0.03, beta: 1.4, health: "C", yield: 0,
          color: "#5ab0ff", desc: "Satellite internet and rocket launches. Contracts and launch results drive the price." },
        { id: "GVLC", name: "GREENVALE", industry: "Farming & food", sector: "staples", price: 39,  shares: 1300, eps: 2.0,  growth: 0.045, vol: 0.012, beta: 0.6, health: "B", yield: 0.028, color: "#8bd46a",
          desc: "Farms, orchards and grocery brands. Weather and harvests matter more than the stock market." },
      ],
    },

    /* ---------- Sports Exchange (predictions use practice credits only) ---------- */
    sports: {
      startCredits: 1000,   // practice credits: can't be bought, sold or moved to any wallet
      topUpBelow: 50,       // once per city day, if credits fall below this...
      topUpTo: 300,         // ...they are topped back up to this
      margin: 0.06,         // the odds include a 6% margin, like a real bookmaker
      maxStake: 500,
    },

    /* ---------- Lucky City Holdings (businesses and property) ---------- */
    holdings: {
      loanRatePerDay: 0.00025,   // mortgage interest per city day (about 9% a city year)
      minDown: 0.2,              // smallest down payment on a property
      sellFee: { business: 0.08, property: 0.06 },
      levels: [
        { id: "beginner",     name: "Beginner",       netWorth: 0,       assets: 0, desc: "Everyone starts somewhere." },
        { id: "entrepreneur", name: "Entrepreneur",   netWorth: 5000,    assets: 1, desc: "Own your first business or property." },
        { id: "investor",     name: "Investor",       netWorth: 25000,   assets: 2, desc: "A net worth of $25,000 and two holdings." },
        { id: "owner",        name: "Business Owner", netWorth: 100000,  assets: 3, desc: "A net worth of $100,000 and three holdings." },
        { id: "tycoon",       name: "Tycoon",         netWorth: 1000000, assets: 8, desc: "A net worth of $1,000,000 and eight holdings." },
      ],
      unlock: { vending: "beginner", laundromat: "entrepreneur", rental: "entrepreneur", carwash: "investor", str: "investor", restaurant: "investor", apartment: "investor", warehouse: "investor",
        commercial: "owner", hotel: "owner", office: "tycoon", mall: "tycoon" },
      commercialNetWorth: 250000,
      minNetWorth: { hotel: 500000 },   // extra net worth needed on top of the level
      buildDiscount: 0.9,               // building on an empty lot (My Empire map) costs 90% of buying one already open, but takes city hours
    },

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
