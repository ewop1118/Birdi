/* Lucky City · holdings.js
   Lucky City Holdings: buy and run small businesses (vending machines, laundromats, car washes)
   and property (long-term rentals, short-term rentals, commercial units). Everything runs on the
   city clock: each city day every asset makes sales or rent, pays its costs and loan, wears out
   and changes value. Money is fictional and only ever moves through the wallet. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;
  const HC = () => LC.CONFIG.holdings;
  const ic = (n) => LC.UI.icon(n);
  const YEAR = 360; // city days in a city year (12 months of 30 days)

  /* ---------- Locations ---------- */
  // traffic: how many customers; price: property price multiplier; rent: rent multiplier; app: extra yearly appreciation;
  // tourist: visitor demand; night: how lively late nights are (9 PM–5 AM), highest by the casino on the Boardwalk
  const SPOTS = {
    school: { name: "Lucky City High", traffic: 0.95, note: "Busy on weekdays, quiet in summer", summer: 0.6 },
    mall: { name: "Golden Mile Mall", traffic: 1.15, note: "Steady crowds, best at holidays" },
    hotel: { name: "Grand Meridian Hotel", traffic: 1.0, note: "Guests pay more for convenience", premium: 0.12 },
    gym: { name: "IronWorks Gym", traffic: 0.9, note: "Drinks sell fast after workouts" },
    office: { name: "Crown Plaza Offices", traffic: 1.05, note: "Weekday lunch rush" },
    station: { name: "Central Station", traffic: 1.25, note: "Huge foot traffic, more wear and tear", wear: 1.4 },
  };
  const AREAS = {
    downtown: { name: "Downtown", traffic: 1.15, price: 1.35, rent: 1.3, app: 0.01, tourist: 1.25, night: 1.5 },
    oldtown: { name: "Old Town", traffic: 1.0, price: 1.1, rent: 1.08, app: 0.008, tourist: 1.35, night: 1.2 },
    lakeside: { name: "Lakeside", traffic: 0.95, price: 1.25, rent: 1.15, app: 0.012, tourist: 1.3, night: 1.0 },
    suburbs: { name: "Maple Suburbs", traffic: 0.9, price: 0.85, rent: 0.88, app: 0.0, tourist: 0.7, night: 0.8 },
    uni: { name: "University District", traffic: 1.1, price: 0.9, rent: 1.0, app: 0.004, tourist: 0.85, night: 1.3 },
    harbor: { name: "Harbor Boardwalk", traffic: 1.05, price: 1.15, rent: 1.12, app: 0.006, tourist: 1.4, night: 1.9 },
    highway: { name: "Route 7 Industrial Park", traffic: 1.2, price: 0.8, rent: 0.8, app: -0.004, tourist: 0.6, night: 0.9 },
    shopping: { name: "Golden Mile Shopping District", traffic: 1.2, price: 1.12, rent: 1.15, app: 0.006, tourist: 1.05, night: 1.1 },
  };

  /* ---------- What you can own ---------- */
  const TYPES = {
    vending: {
      kind: "business", name: "Vending Machine", short: "Vending", icon: "coins", price: 500, places: Object.keys(SPOTS), placeSet: SPOTS, build: 0,
      rev: [50, 90], fixed: 8, supplyPerSale: 0.12, supplyCostPct: 1.0, wear: 1.6, repair: 60, capacityBase: 100,
      blurb: "A $500 snack and drink machine. About $50–90 of sales a day, around $20 a day in stock and fees. Up to 12 machines.", max: 12,
      upgrades: [
        { id: "card", name: "Card reader", cost: 180, desc: "Customers can tap to pay: +15% sales.", rev: 0.15 },
        { id: "cool", name: "Energy-saving cooler", cost: 150, desc: "Cuts daily fees by $4.", fixed: -4 },
        { id: "big", name: "Double capacity", cost: 250, desc: "Holds twice the stock, so it runs out half as often.", cap: 2 },
        { id: "screen", name: "Digital display", cost: 220, desc: "Brighter, eye-catching: +10% sales.", rev: 0.1 },
      ],
    },
    laundromat: {
      kind: "business", name: "Laundromat", short: "Laundromat", icon: "building", price: 18000, places: ["uni", "suburbs", "downtown", "harbor"], placeSet: AREAS, lot: "s", build: 8,
      rev: [700, 1000], fixed: 260, supplyPerSale: 0.06, supplyCostPct: 4, wear: 0.9, repair: 900, capacityBase: 100,
      blurb: "Twelve washers and dryers. Steady income, bills for rent, water and power.",
      upgrades: [
        { id: "app", name: "Pay-by-app machines", cost: 3500, desc: "+12% sales.", rev: 0.12 },
        { id: "wifi", name: "Free Wi-Fi and lounge", cost: 2200, desc: "People wait inside: +8% sales.", rev: 0.08 },
        { id: "eff", name: "High-efficiency machines", cost: 6000, desc: "Cuts daily bills by $35 and slows wear.", fixed: -35, wear: 0.7 },
        { id: "fold", name: "Wash-and-fold service", cost: 4500, desc: "New service: +20% sales, +$25 a day in staff.", rev: 0.2, fixed: 25 },
      ],
    },
    carwash: {
      kind: "business", name: "Car Wash", short: "Car Wash", icon: "building", price: 45000, places: ["highway", "suburbs", "downtown", "lakeside", "shopping"], placeSet: AREAS, lot: "s", build: 12,
      rev: [1500, 2300], fixed: 560, supplyPerSale: 0.08, supplyCostPct: 6, wear: 1.1, repair: 2200, capacityBase: 100, weather: true,
      blurb: "An automatic tunnel wash with vacuums. Busy on sunny days, slow in the rain.",
      upgrades: [
        { id: "members", name: "Monthly memberships", cost: 7000, desc: "Regulars keep coming in bad weather: +15% sales.", rev: 0.15 },
        { id: "wax", name: "Ceramic wax option", cost: 5000, desc: "Premium add-on: +10% sales.", rev: 0.1 },
        { id: "reclaim", name: "Water reclaim system", cost: 9000, desc: "Cuts daily bills by $60.", fixed: -60 },
        { id: "vac", name: "Free vacuums", cost: 3000, desc: "+6% sales.", rev: 0.06 },
      ],
    },
    restaurant: {
      kind: "business", name: "Restaurant", short: "Restaurant", icon: "building", price: 75000, places: ["harbor", "shopping", "uni", "downtown", "oldtown"], placeSet: AREAS, lot: "s", build: 14,
      rev: [2500, 3500], fixed: 1050, supplyPerSale: 0.1, supplyCostPct: 8, wear: 1.0, repair: 3500, capacityBase: 100, tourism: 0.5,
      blurb: "A 60-seat diner with a busy kitchen. Big sales, big bills for staff and ingredients. Boardwalk spots follow the tourist seasons.",
      upgrades: [
        { id: "patio", name: "Outdoor patio", cost: 6000, desc: "More tables in good weather: +10% sales.", rev: 0.1 },
        { id: "delivery", name: "Delivery app", cost: 8000, desc: "Orders from home: +12% sales.", rev: 0.12 },
        { id: "line", name: "New kitchen line", cost: 12000, desc: "Cuts daily bills by $80 and slows wear.", fixed: -80, wear: 0.7 },
        { id: "chef", name: "Head chef menu", cost: 15000, desc: "A signature menu: +18% sales, +$60 a day in wages.", rev: 0.18, fixed: 60 },
      ],
    },
    hotel: {
      kind: "business", name: "Hotel", short: "Hotel", icon: "building", price: 900000, places: ["harbor", "downtown", "lakeside"], placeSet: AREAS, lot: "l", build: 72,
      rev: [26000, 36000], fixed: 14000, supplyPerSale: 0.12, supplyCostPct: 45, wear: 0.6, repair: 40000, capacityBase: 100, tourism: 1,
      blurb: "A 120-room hotel. Huge revenue that rises and falls with the tourist seasons, and a big staff to pay every day.",
      upgrades: [
        { id: "pool", name: "Rooftop pool", cost: 60000, desc: "+8% bookings.", rev: 0.08 },
        { id: "spa", name: "Day spa", cost: 90000, desc: "+10% revenue.", rev: 0.1 },
        { id: "conf", name: "Conference center", cost: 120000, desc: "Business travellers all year: +12% revenue.", rev: 0.12 },
        { id: "smart", name: "Smart climate control", cost: 80000, desc: "Cuts daily bills by $1,200 and slows wear.", fixed: -1200, wear: 0.7 },
      ],
    },
    rental: {
      kind: "property", name: "Rental House", short: "Rental", icon: "home", price: 120000, places: ["suburbs", "uni", "oldtown", "lakeside", "downtown"], placeSet: AREAS, lot: "s", build: 18,
      rentPct: 0.025, costPct: 0.004, app: 0.04, wear: 0.25,
      blurb: "A three-bedroom house you rent out by the month. Earns only while a tenant lives there.",
      renos: [
        { id: "kitchen", name: "New kitchen", costPct: 0.08, desc: "+6% value, +5% rent.", val: 0.06, rent: 0.05 },
        { id: "bath", name: "Bathroom remodel", costPct: 0.05, desc: "+4% value, +3% rent.", val: 0.04, rent: 0.03 },
        { id: "solar", name: "Solar panels", costPct: 0.06, desc: "+3% value, lower costs.", val: 0.03, upkeep: -0.15 },
        { id: "garden", name: "Landscaping", costPct: 0.02, desc: "+2% value, tenants stay longer.", val: 0.02, stay: 0.25 },
      ],
    },
    str: {
      kind: "property", name: "Short-Term Rental", short: "Short-term", icon: "home", price: 150000, places: ["downtown", "harbor", "oldtown", "lakeside"], placeSet: AREAS, lot: "s", build: 20,
      nightly: 300, costPct: 0.0045, clean: 45, app: 0.045, wear: 0.45,
      blurb: "A condo you rent to visitors by the night. Set the price, furnish it well, keep the reviews up.",
      interiors: [
        { id: "basic", name: "Basic", cost: 0, mult: 1, rating: 3.6 },
        { id: "cozy", name: "Cozy", cost: 9000, mult: 1.25, rating: 4.3 },
        { id: "luxury", name: "Luxury", cost: 26000, mult: 1.6, rating: 4.8 },
      ],
    },
    commercial: {
      kind: "property", name: "Commercial Unit", short: "Commercial", icon: "building", price: 600000, places: ["downtown", "harbor", "uni", "highway", "shopping"], placeSet: AREAS, lot: "s", build: 30,
      rentPct: 0.022, costPct: 0.0035, app: 0.03, wear: 0.2, lease: 180, findRate: 0.05, stayBase: 0.55,
      blurb: "Shop and office space leased to businesses for six months at a time. Big rents, long empty spells.",
      renos: [
        { id: "facade", name: "New storefront", costPct: 0.04, desc: "+4% value, +4% rent.", val: 0.04, rent: 0.04 },
        { id: "hvac", name: "Modern HVAC", costPct: 0.03, desc: "+2% value, lower costs.", val: 0.02, upkeep: -0.2 },
        { id: "fitout", name: "Tenant fit-out", costPct: 0.05, desc: "+3% value, empty units lease faster.", val: 0.03, find: 0.5 },
      ],
    },
    apartment: {
      kind: "property", name: "Apartment Building", short: "Apartments", icon: "building", price: 850000, places: ["uni", "suburbs", "downtown", "lakeside"], placeSet: AREAS, lot: "l", build: 48,
      units: 16, unitWord: "apartment", fill: 0.09, leave: 0.006, rentPct: 0.022, costPct: 0.0045, app: 0.035, wear: 0.3,
      blurb: "Sixteen apartments under one roof. Each unit fills and empties on its own, so income is steadier than a single house.",
      renos: [
        { id: "lobby", name: "Lobby refresh", costPct: 0.03, desc: "+4% value, +4% rent.", val: 0.04, rent: 0.04 },
        { id: "deck", name: "Gym and roof deck", costPct: 0.04, desc: "+3% value, empty units fill faster.", val: 0.03, find: 0.4 },
        { id: "solar", name: "Solar panels", costPct: 0.04, desc: "+2% value, lower costs.", val: 0.02, upkeep: -0.15 },
        { id: "units", name: "Unit upgrades", costPct: 0.07, desc: "+6% value, +6% rent.", val: 0.06, rent: 0.06 },
      ],
    },
    warehouse: {
      kind: "property", name: "Warehouse", short: "Warehouse", icon: "building", price: 400000, places: ["highway", "harbor"], placeSet: AREAS, lot: "l", build: 36,
      rentPct: 0.02, costPct: 0.003, app: 0.025, wear: 0.15, lease: 240, findRate: 0.06, stayBase: 0.62,
      blurb: "A distribution warehouse leased to one company for eight months at a time. Steady rent, slow to fill when empty.",
      renos: [
        { id: "docks", name: "Extra loading docks", costPct: 0.04, desc: "+3% value, finds tenants faster.", val: 0.03, find: 0.5 },
        { id: "solar", name: "Solar roof", costPct: 0.05, desc: "+3% value, lower costs.", val: 0.03, upkeep: -0.25 },
        { id: "cold", name: "Cold storage", costPct: 0.07, desc: "+5% value, +8% rent.", val: 0.05, rent: 0.08 },
      ],
    },
    office: {
      kind: "property", name: "Office Tower", short: "Office", icon: "building", price: 2400000, places: ["downtown", "oldtown"], placeSet: AREAS, lot: "l", build: 84,
      units: 12, unitWord: "floor", fill: 0.05, leave: 0.004, rentPct: 0.02, costPct: 0.004, app: 0.03, wear: 0.2,
      blurb: "Twelve floors of offices leased floor by floor. The biggest rents in the city, if you can keep the floors full.",
      renos: [
        { id: "glass", name: "Glass facade", costPct: 0.03, desc: "+4% value, +4% rent.", val: 0.04, rent: 0.04 },
        { id: "lobby", name: "Grand lobby", costPct: 0.03, desc: "+3% value, floors lease faster.", val: 0.03, find: 0.4 },
        { id: "smart", name: "Smart building", costPct: 0.04, desc: "+2% value, lower costs.", val: 0.02, upkeep: -0.2 },
        { id: "sky", name: "Sky lounge", costPct: 0.05, desc: "+5% value, +5% rent, tenants stay longer.", val: 0.05, rent: 0.05, stay: 0.3 },
      ],
    },
    mall: {
      kind: "property", name: "Shopping Center", short: "Mall", icon: "building", price: 3600000, places: ["shopping", "highway"], placeSet: AREAS, lot: "l", build: 96,
      units: 14, unitWord: "store", fill: 0.06, leave: 0.005, rentPct: 0.021, costPct: 0.0045, app: 0.025, wear: 0.25,
      blurb: "Fourteen stores around a glass atrium with its own parking. Leased store by store to retailers.",
      renos: [
        { id: "food", name: "Food court", costPct: 0.03, desc: "+3% value, stores lease faster.", val: 0.03, find: 0.4 },
        { id: "cinema", name: "Cinema", costPct: 0.05, desc: "+5% value, +5% rent.", val: 0.05, rent: 0.05 },
        { id: "parking", name: "Parking garage", costPct: 0.04, desc: "+3% value, +3% rent.", val: 0.03, rent: 0.03 },
        { id: "solar", name: "Solar canopy", costPct: 0.03, desc: "+2% value, lower costs.", val: 0.02, upkeep: -0.2 },
      ],
    },
  };
  const ORDER = ["vending", "laundromat", "carwash", "restaurant", "rental", "str", "apartment", "warehouse", "commercial", "hotel", "office", "mall"];
  const PRICE_TIERS = {
    low: { name: "Low prices", rev: 0.85, demand: 1.18 },
    normal: { name: "Normal prices", rev: 1, demand: 1 },
    premium: { name: "Premium prices", rev: 1.22, demand: 0.78 },
  };

  /* ---------- Seasons, the week and opening hours ---------- */
  const CT = () => LC.CityTime;
  /** Effect of a business's opening hours on its sales and wages, relative to standard hours. */
  function schedEffect(a) { return CT() && a.sched && a.sched !== "std" ? CT().scheduleEffect(a.type, a.sched, (AREAS[a.place] || {}).night || 1) : { sales: 1, cost: 0, extra: 0 }; }
  const hoursOf = (a) => (CT() ? CT().hoursOf(a) : null);
  const month = (day) => Math.floor(((day - 1) % YEAR) / 30);
  const seasonName = (day) => ["Winter", "Winter", "Spring", "Spring", "Spring", "Summer", "Summer", "Summer", "Autumn", "Autumn", "Autumn", "Winter"][month(day)];
  /** Visitor demand for short-term rentals: peaks in summer and at the December holidays. */
  function tourism(day) { const m = month(day); return [0.75, 0.7, 0.85, 0.95, 1.05, 1.25, 1.35, 1.3, 1.0, 0.9, 0.8, 1.1][m]; }
  function busyness(day, a) {
    const m = month(day), t = TYPES[a.type], spot = t.placeSet[a.place] || {};
    let f = 1;
    if (a.type === "vending" && a.place === "school" && (m === 6 || m === 7)) f *= spot.summer || 0.6;
    if (a.type === "vending" && a.place === "mall" && m === 11) f *= 1.25;
    if (a.type === "carwash") f *= [0.8, 0.8, 1.0, 1.05, 1.15, 1.2, 1.2, 1.15, 1.05, 0.95, 0.85, 0.8][m];
    // hotels and restaurants follow the visitors: more so where tourists go
    if (t.tourism) f *= 1 + (tourism(day) - 1) * t.tourism * ((AREAS[a.place] || {}).tourist || 1) / 1.25;
    // the city calendar: weekends, weekday offices and school days (averages out over a week)
    if (CT() && t.kind === "business") {
      f *= CT().weekFactor(a.type, a.place, day);
      // longer opening hours catch more customers (more of them late at night near the casino)
      f *= schedEffect(a).sales;
    }
    return f;
  }

  /* ---------- Save section ---------- */
  function defState() { return { assets: [], tx: [], seq: {}, hist: [], stats: { bought: 0, sold: 0, collected: 0, bestDay: 0, built: 0 } }; }
  const fin = (n) => typeof n === "number" && isFinite(n);
  function validAsset(a) {
    if (!a || !TYPES[a.type] || typeof a.uid !== "string") return null;
    const t = TYPES[a.type];
    if (!t.places.includes(a.place)) return null;
    const o = {
      uid: a.uid.slice(0, 24), type: a.type, place: a.place, no: Math.max(1, Math.round(a.no || 1)), name: String(a.name || "").slice(0, 40),
      bought: fin(a.bought) ? a.bought : 1, cost: fin(a.cost) ? Math.max(0, Math.round(a.cost)) : t.price, spent: fin(a.spent) ? Math.max(0, Math.round(a.spent)) : 0,
      till: fin(a.till) ? Math.round(a.till) : 0, earned: fin(a.earned) ? Math.round(a.earned) : 0,
      cond: fin(a.cond) ? U.clamp(a.cond, 0, 100) : 100, broken: !!a.broken, ups: Array.isArray(a.ups) ? a.ups.filter((u) => typeof u === "string").slice(0, 8) : [],
      log: (Array.isArray(a.log) ? a.log : []).filter((d) => d && fin(d.d) && fin(d.r) && fin(d.e)).slice(-30).map((d) => ({ d: d.d, r: Math.round(d.r), e: Math.round(d.e), n: String(d.n || "").slice(0, 60) })),
      // where it stands on the My Empire map (vending machines stand at their spot instead), and the
      // city hour construction finishes (0 = already standing)
      lot: typeof a.lot === "string" && /^[A-Za-z0-9-]{1,12}$/.test(a.lot) && t.lot ? a.lot : "",
      ready: fin(a.ready) && a.ready > 0 ? Math.round(a.ready) : 0,
      bstart: fin(a.bstart) && a.bstart > 0 ? Math.round(a.bstart) : 0,
    };
    if (t.kind === "business") {
      o.stock = fin(a.stock) ? U.clamp(a.stock, 0, 100) : 100;
      o.tier = PRICE_TIERS[a.tier] ? a.tier : "normal";
      // opening hours: standard unless the owner chose longer ones
      o.sched = CT() && CT().schedulesFor(a.type).includes(a.sched) ? a.sched : "std";
    } else {
      o.value = fin(a.value) && a.value > 0 ? a.value : o.cost;
      o.loan = fin(a.loan) ? Math.max(0, a.loan) : 0;
      o.pay = fin(a.pay) ? Math.max(0, a.pay) : 0;
      o.rentLvl = fin(a.rentLvl) ? U.clamp(a.rentLvl, 0.7, 1.4) : 1;
      o.tenant = !!a.tenant; o.lease = fin(a.lease) ? Math.max(0, Math.round(a.lease)) : 0; o.vacant = fin(a.vacant) ? Math.max(0, Math.round(a.vacant)) : 0;
      if (t.units) o.occ = fin(a.occ) ? U.clamp(Math.round(a.occ), 0, t.units) : 0;
      if (a.type === "str") {
        o.nightly = fin(a.nightly) ? U.clamp(Math.round(a.nightly), 40, 900) : t.nightly;
        o.interior = t.interiors.some((x) => x.id === a.interior) ? a.interior : "basic";
        o.reviews = fin(a.reviews) ? Math.max(0, Math.round(a.reviews)) : 0; o.rating = fin(a.rating) ? U.clamp(a.rating, 1, 5) : 0; o.nights = fin(a.nights) ? Math.max(0, Math.round(a.nights)) : 0;
      }
    }
    return o;
  }
  LC.Storage.addSection({
    key: "holdings",
    def: defState,
    validate(raw) {
      const d = defState();
      if (!raw || typeof raw !== "object") return d;
      const seen = new Set();
      d.assets = (Array.isArray(raw.assets) ? raw.assets : []).map(validAsset).filter((a) => a && !seen.has(a.uid) && seen.add(a.uid)).slice(0, 40);
      // every building gets exactly one lot on the map (fixes missing, unknown and doubled-up lots)
      if (LC.EmpireMap) LC.EmpireMap.assignLots(d.assets);
      d.tx = (Array.isArray(raw.tx) ? raw.tx : []).filter((x) => x && fin(x.amount) && typeof x.label === "string").slice(0, 150).map((x) => ({ t: fin(x.t) ? x.t : 0, day: fin(x.day) ? x.day : 0, kind: String(x.kind || "other").slice(0, 12), label: x.label.slice(0, 90), amount: Math.round(x.amount) }));
      if (raw.seq && typeof raw.seq === "object") ORDER.forEach((k) => { if (fin(raw.seq[k])) d.seq[k] = Math.max(0, Math.round(raw.seq[k])); });
      d.hist = (Array.isArray(raw.hist) ? raw.hist : []).filter((h) => h && fin(h.d) && fin(h.v)).slice(-120).map((h) => { const o = { d: h.d, v: Math.round(h.v) }; if (fin(h.e)) o.e = Math.round(h.e); if (fin(h.n)) o.n = Math.round(h.n); return o; });
      if (raw.stats && typeof raw.stats === "object") Object.keys(d.stats).forEach((k) => { if (fin(raw.stats[k])) d.stats[k] = Math.round(raw.stats[k]); });
      return d;
    },
  });
  const H = () => S().holdings;
  const day = () => (LC.Clock ? LC.Clock.day() : 1);
  /** Absolute city hour: construction is timed in these. */
  function nowHour() { const c = S().city, per = LC.CONFIG.city.stepsPerDay; return c ? (c.day - 1) * per + c.step : 0; }
  /** City hours since day 1, smooth between whole hours (for progress bars). */
  const nowHourF = () => (LC.Clock && LC.Clock.absHour && S().city ? LC.Clock.absHour() : nowHour());
  const building = (a) => a.ready > nowHour();
  /** Construction progress 0..1 and city hours left. */
  function buildProgress(a) {
    if (!building(a)) return { p: 1, left: 0 };
    const total = Math.max(1, a.ready - (a.bstart || a.ready - TYPES[a.type].build));
    return { p: U.clamp(1 - (a.ready - nowHourF()) / total, 0, 1), left: Math.max(0, a.ready - nowHourF()) };
  }

  /* ---------- Numbers for one asset ---------- */
  function upg(a, key) { const t = TYPES[a.type]; return (t.upgrades || t.renos || []).filter((u) => a.ups.includes(u.id)).reduce((s, u) => s + (u[key] || 0), 0); }
  function placeName(a) { const p = TYPES[a.type].placeSet[a.place]; return p ? p.name : a.place; }
  function title(a) { return a.name || TYPES[a.type].name.toUpperCase() + " #" + String(a.no).padStart(3, "0"); }
  function capacity(a) { return TYPES[a.type].capacityBase * (a.ups.includes("big") ? 2 : 1); }
  /** Market value of a property today (before any loan). */
  function propValue(a) { return a.value; }
  /** What a business would sell for: purchase price and upgrades, worn down by condition and backed by its recent profit. */
  function bizValue(a) {
    const t = TYPES[a.type];
    const paid = a.cost || t.price; // a business you built yourself cost less than buying a running one
    const base = paid * (0.55 + 0.45 * (a.cond / 100)) + a.spent * 0.5;
    const recent = a.log.slice(-14), avgNet = recent.length ? recent.reduce((s, d) => s + d.r - d.e, 0) / recent.length : 0;
    return Math.max(paid * 0.3, Math.round(base * 0.7 + Math.max(0, avgNet) * 60 * 0.3 + (recent.length ? 0 : base * 0.3)));
  }
  function value(a) { return TYPES[a.type].kind === "property" ? Math.round(propValue(a)) : bizValue(a); }
  function equity(a) { return value(a) - (a.loan || 0); }
  /** Market monthly rent for a property (tenant would pay at rent level 1). */
  function marketRent(a) {
    const t = TYPES[a.type], ar = AREAS[a.place];
    const rentUp = 1 + upg(a, "rent");
    return Math.round(t.price * ar.price * t.rentPct * (ar.rent / ar.price) * rentUp * (a.value / (t.price * ar.price)) ** 0.6);
  }
  function rent(a) { return Math.round(marketRent(a) * a.rentLvl); }
  /** Rent actually coming in per month: multi-unit buildings only collect from the units that are leased. */
  function rentIn(a) { const t = TYPES[a.type]; return t.units ? rent(a) * (a.occ || 0) / t.units : a.tenant ? rent(a) : 0; }
  function costsPerDay(a) {
    const t = TYPES[a.type];
    if (t.kind === "business") return Math.max(0, t.fixed + upg(a, "fixed")) + schedEffect(a).cost;
    return Math.round((a.value * t.costPct * (1 + upg(a, "upkeep"))) / 30);
  }
  function interestPerDay(a) { return (a.loan || 0) * HC().loanRatePerDay; }
  function strRating(a) { const t = TYPES.str, int = t.interiors.find((x) => x.id === a.interior); return Math.min(5, int.rating * (0.85 + 0.15 * (a.cond / 100))); }
  function strMarketNightly(a) { const ar = AREAS[a.place], int = TYPES.str.interiors.find((x) => x.id === a.interior); return Math.round(TYPES.str.nightly * ar.tourist * int.mult * (a.value / (TYPES.str.price * ar.price)) ** 0.5); }
  function strBookChance(a, d) {
    const ar = AREAS[a.place], ratio = a.nightly / strMarketNightly(a);
    const rev = a.reviews >= 3 ? (a.rating - 3.5) * 0.18 : 0;
    // guests book weekends (Friday and Saturday nights) more than weekdays
    const wk = CT() ? CT().WEEK.hotel[CT().weekday(d)] : 1;
    return U.clamp(0.62 * tourism(d) * wk * (ar.tourist / 1.25) * Math.pow(ratio, -1.6) * (1 + rev) * (0.7 + 0.3 * (a.cond / 100)), 0.03, 0.97);
  }
  /** Rough daily figures for planning (labelled as estimates in the UI). */
  function estimate(a) {
    const t = TYPES[a.type], d = day();
    if (a.ready && building(a)) return { rev: 0, exp: 0, net: 0, interest: 0, building: true };
    const fx = LC.Corp ? LC.Corp.effects(a) : null; // the company's executives and staff (null without a company)
    if (t.kind === "business") {
      const spot = t.placeSet[a.place], tier = PRICE_TIERS[a.tier], on = a.broken ? 0 : 1;
      const demand = spot.traffic * busyness(d, a) * tier.demand;
      const sales = ((t.rev[0] + t.rev[1]) / 2) * demand * tier.rev * (1 + (spot.premium || 0)) * (1 + upg(a, "rev")) * (0.75 + 0.25 * (a.cond / 100)) * on * (fx ? fx.rev : 1);
      const exp = costsPerDay(a) + (fx ? fx.cost : 0) + demand * t.supplyPerSale * 100 * restockPerPct(a) * on;
      return { rev: Math.round(sales), exp: Math.round(exp), net: Math.round(sales - exp) };
    }
    const book = a.type === "str" ? Math.min(0.97, strBookChance(a, d) * (fx ? fx.book : 1)) : 0;
    const rev = a.type === "str" ? a.nightly * book : rentIn(a) / 30 * (fx ? fx.rent : 1);
    const exp = costsPerDay(a) * (fx ? fx.cost : 1) + book * TYPES.str.clean + (a.loan > 0 ? a.pay : 0);
    return { rev: Math.round(rev), exp: Math.round(exp), net: Math.round(rev - exp), interest: Math.round(interestPerDay(a)) };
  }
  function restockPerPct(a) { return TYPES[a.type].supplyCostPct; }
  function restockCost(a) { return Math.ceil((100 - a.stock) * restockPerPct(a) * (capacity(a) / 100)); }
  function repairCost(a) { const t = TYPES[a.type]; if (t.kind === "business") return Math.ceil(t.repair * (a.broken ? 1 : (100 - a.cond) / 100)); return Math.ceil(a.value * 0.0006 * (100 - a.cond)); }

  /* ---------- Levels and unlocks ---------- */
  function levelInfo() {
    const nw = LC.Economy.netWorth(), n = H().assets.length, L = HC().levels;
    let i = 0;
    L.forEach((l, k) => { if (nw >= l.netWorth && n >= l.assets) i = k; });
    return { level: L[i], index: i, next: L[i + 1] || null, nw, n };
  }
  function unlocked(type) {
    const need = HC().unlock[type], L = HC().levels, li = levelInfo().index;
    const idx = L.findIndex((l) => l.id === need);
    if (li < idx) return { ok: false, reason: "Reach " + L[idx].name + " level" };
    const minNW = type === "commercial" ? HC().commercialNetWorth : (HC().minNetWorth || {})[type];
    if (minNW && LC.Economy.netWorth() < minNW) return { ok: false, reason: "Needs a net worth of " + U.fmt(minNW) };
    return { ok: true };
  }
  function listPrice(type, place) {
    const t = TYPES[type];
    if (t.kind === "business") return t.price;
    return Math.round((t.price * AREAS[place].price) / 500) * 500;
  }
  /** Building it yourself on an empty lot costs less than buying one already running, but takes time. */
  function buildPrice(type, place) {
    const p = listPrice(type, place);
    return TYPES[type].build ? Math.round((p * (HC().buildDiscount || 1)) / 100) * 100 : p;
  }

  /* ---------- Transactions ---------- */
  function log(kind, label, amount) {
    H().tx.unshift({ t: Date.now(), day: day(), kind, label, amount: Math.round(amount) });
    if (H().tx.length > 150) H().tx.length = 150;
  }
  const findAsset = (uid) => H().assets.find((a) => a.uid === uid);

  /** Buy an asset. down = cash paid now for a property (at least minDown of the price).
      opts.lot = the map lot to put it on (otherwise the first free lot in that area);
      opts.build = construct it new on that lot: cheaper, but it earns nothing until it's finished. */
  function buy(type, place, down, opts) {
    opts = opts || {};
    const t = TYPES[type];
    if (!t || !t.places.includes(place)) return { ok: false, reason: "Choose a location." };
    const u = unlocked(type); if (!u.ok) return { ok: false, reason: u.reason + " to unlock this." };
    if (H().assets.length >= 40) return { ok: false, reason: "You can own up to 40 holdings." };
    if (t.max && H().assets.filter((x) => x.type === type).length >= t.max) return { ok: false, reason: "You can own up to " + t.max + " of these." };
    let lot = "";
    if (t.lot && LC.EmpireMap) {
      if (opts.lot) {
        const why = LC.EmpireMap.lotProblem(opts.lot, type, place, H().assets);
        if (why) return { ok: false, reason: why };
        lot = opts.lot;
      } else {
        lot = LC.EmpireMap.freeLot(type, place, H().assets);
        if (!lot) return { ok: false, reason: "Every lot in " + AREAS[place].name + " that fits a " + t.name.toLowerCase() + " is taken. Try another area." };
      }
    }
    const build = !!(opts.build && t.build);
    const price = build ? buildPrice(type, place) : listPrice(type, place);
    let pay = price, loan = 0;
    if (t.kind === "property") {
      down = Math.round(down == null ? price : down);
      if (down < Math.ceil(price * HC().minDown)) return { ok: false, reason: "The down payment must be at least " + U.fmt(Math.ceil(price * HC().minDown)) + "." };
      pay = Math.min(price, down); loan = price - pay;
    }
    if (pay > S().wallet.balance) return { ok: false, reason: "You need " + U.fmt(pay) + " in your wallet. You have " + U.fmt(S().wallet.balance) + "." };
    if (!LC.Economy.spend(pay, "Bought " + t.name, t.kind === "property" ? "property" : "businesses")) return { ok: false, reason: "Payment failed." };
    const seq = (H().seq[type] = (H().seq[type] || 0) + 1);
    const a = validAsset({ uid: type.slice(0, 3) + Date.now().toString(36) + Math.floor(U.random() * 1e4).toString(36), type, place, no: seq, bought: day(), cost: price, lot });
    if (build) { a.bstart = nowHour(); a.ready = a.bstart + t.build; H().stats.built = (H().stats.built || 0) + 1; }
    if (t.kind === "property") {
      a.value = price; a.loan = loan;
      // fixed daily payment that clears the loan in about five city years
      a.pay = loan ? Math.round(loan * (HC().loanRatePerDay + 1 / 1800) * 100) / 100 : 0;
      if (type === "str") { a.nightly = strMarketNightly(a); }
      else { a.tenant = false; a.vacant = 0; if (t.units) a.occ = 0; }
    }
    H().assets.push(a);
    H().stats.bought++;
    log("buy", (build ? "Started building " : "Bought ") + title(a) + " · " + placeName(a) + (loan ? " (loan " + U.fmt(loan) + ")" : ""), -pay);
    LC.Storage.save();
    LC.bus.emit("invest", { area: "holdings" });
    LC.bus.emit("holdings:changed", { kind: "buy", uid: a.uid });
    return { ok: true, asset: a, paid: pay, loan, build };
  }
  function sell(uid) {
    const a = findAsset(uid); if (!a) return { ok: false, reason: "Not found." };
    const t = TYPES[a.type], v = value(a), fee = Math.round(v * HC().sellFee[t.kind]);
    const net = v - fee - Math.ceil(a.loan || 0) + a.till;
    if (net < 0 && -net > S().wallet.balance) return { ok: false, reason: "Selling would leave " + U.fmt(-net) + " owed on the loan, and your wallet can't cover it." };
    if (net > 0) LC.Economy.credit(net, "Sold " + t.name, "sales"); else if (net < 0) LC.Economy.spend(-net, "Sold " + t.name, "loans");
    H().assets = H().assets.filter((x) => x !== a);
    H().stats.sold++;
    log("sell", "Sold " + title(a) + " for " + U.fmt(v) + " (fee " + U.fmt(fee) + (a.loan ? ", loan repaid " + U.fmt(Math.ceil(a.loan)) : "") + ")", net);
    LC.Storage.save();
    LC.bus.emit("invest", { area: "holdings" });
    LC.bus.emit("holdings:changed", { kind: "sell", uid: a.uid, lot: a.lot });
    return { ok: true, net, value: v, fee };
  }
  function sellPreview(a) { const t = TYPES[a.type], v = value(a), fee = Math.round(v * HC().sellFee[t.kind]); return { value: v, fee, loan: Math.ceil(a.loan || 0), till: a.till, net: v - fee - Math.ceil(a.loan || 0) + a.till }; }

  /** Move an asset's earnings to the wallet, or pay its unpaid bills from the wallet. */
  function collect(uid) {
    const a = findAsset(uid); if (!a) return 0;
    if (a.till > 0) { const n = a.till; a.till = 0; LC.Economy.credit(n, "Collected from " + TYPES[a.type].short, "income"); H().stats.collected += n; a.earned += n; log("collect", "Collected from " + title(a), n); LC.Storage.save(); return n; }
    if (a.till < 0) { const n = Math.min(-a.till, S().wallet.balance); if (n > 0 && LC.Economy.spend(n, "Paid bills", "upkeep")) { a.till += n; log("bills", "Paid bills for " + title(a), -n); LC.Storage.save(); return -n; } }
    return 0;
  }
  function collectAll() { let got = 0; H().assets.forEach((a) => { if (a.till > 0) got += collect(a.uid); }); return got; }
  /** Pay for something for an asset from the wallet. */
  function pay(a, amount, label) {
    amount = Math.ceil(amount);
    if (amount <= 0) return { ok: true };
    if (amount > S().wallet.balance) return { ok: false, reason: "That costs " + U.fmt(amount) + ". You have " + U.fmt(S().wallet.balance) + "." };
    LC.Economy.spend(amount, label, "upkeep");
    log("spend", label + " · " + title(a), -amount);
    return { ok: true };
  }
  function restock(uid) { const a = findAsset(uid); const c = restockCost(a); if (!c) return { ok: false, reason: "Already full." }; const r = pay(a, c, "Restocked"); if (!r.ok) return r; a.stock = 100; LC.Storage.save(); return { ok: true, cost: c }; }
  function repair(uid) { const a = findAsset(uid); const c = repairCost(a); if (!c) return { ok: false, reason: "Nothing to fix." }; const r = pay(a, c, a.broken ? "Repaired" : "Maintenance"); if (!r.ok) return r; a.cond = 100; a.broken = false; LC.Storage.save(); return { ok: true, cost: c }; }
  function upgrade(uid, id) {
    const a = findAsset(uid), t = TYPES[a.type], list = t.upgrades || t.renos, u = list && list.find((x) => x.id === id);
    if (!u || a.ups.includes(id)) return { ok: false, reason: "Already done." };
    const cost = u.cost || Math.round(a.value * u.costPct);
    const r = pay(a, cost, (t.renos ? "Renovation: " : "Upgrade: ") + u.name); if (!r.ok) return r;
    a.ups.push(id); a.spent += cost;
    if (u.val) a.value *= 1 + u.val;
    if (t.kind === "property") a.cond = Math.min(100, a.cond + 10);
    LC.Storage.save(); LC.bus.emit("invest", { area: "holdings" });
    LC.bus.emit("holdings:changed", { kind: "upgrade", uid: a.uid });
    return { ok: true, cost };
  }
  function setInterior(uid, id) {
    const a = findAsset(uid), list = TYPES.str.interiors, cur = list.findIndex((x) => x.id === a.interior), nx = list.findIndex((x) => x.id === id);
    if (nx <= cur) return { ok: false, reason: "Choose a better interior than the current one." };
    const cost = list[nx].cost - list[cur].cost;
    const r = pay(a, cost, "Interior: " + list[nx].name); if (!r.ok) return r;
    a.interior = id; a.spent += cost; a.value *= 1 + 0.25 * (cost / a.value); a.nightly = Math.round(a.nightly * list[nx].mult / list[cur].mult);
    LC.Storage.save(); LC.bus.emit("holdings:changed", { kind: "upgrade", uid: a.uid }); return { ok: true, cost };
  }
  /** Choose opening hours for a business ("std", "late" or "allday" where offered). */
  function setSched(uid, sched) {
    const a = findAsset(uid);
    if (!a || !CT() || !CT().schedulesFor(a.type).includes(sched)) return { ok: false, reason: "Those hours aren't available here." };
    a.sched = sched; LC.Storage.save(); LC.bus.emit("holdings:changed", { uid }); return { ok: true };
  }
  function setTier(uid, tier) { const a = findAsset(uid); if (!PRICE_TIERS[tier]) return; a.tier = tier; LC.Storage.save(); }
  function setRent(uid, lvl) { const a = findAsset(uid); a.rentLvl = U.clamp(Math.round(lvl * 100) / 100, 0.7, 1.4); LC.Storage.save(); }
  function setNightly(uid, n) { const a = findAsset(uid); a.nightly = U.clamp(Math.round(n), 40, 900); LC.Storage.save(); }
  function payLoan(uid, amount) {
    const a = findAsset(uid); amount = Math.min(Math.round(amount), Math.ceil(a.loan));
    if (!(amount > 0)) return { ok: false, reason: "Enter an amount." };
    if (amount > S().wallet.balance) return { ok: false, reason: "You have " + U.fmt(S().wallet.balance) + "." };
    LC.Economy.spend(amount, "Loan payment", "loans");
    a.loan = Math.max(0, a.loan - amount); if (a.loan < 1) { a.loan = 0; a.pay = 0; } else a.pay = Math.min(a.pay, Math.round(a.loan * (HC().loanRatePerDay + 1 / 1800) * 100) / 100 + 0.01) || a.pay;
    log("loan", "Extra loan payment · " + title(a), -amount);
    LC.Storage.save();
    return { ok: true, amount };
  }

  /* ---------- One city day ---------- */
  function simDay(a, d, rnd) {
    const t = TYPES[a.type];
    // still a building site: no sales, no rent, no bills and no wear until it opens
    if (a.ready && building(a)) return 0;
    let r = 0, e = 0; const notes = [];
    // the company (executives, staff, research) changes sales and costs; null and no change without one
    const fx = LC.Corp ? LC.Corp.effects(a) : null;
    if (t.kind === "business") {
      const spot = t.placeSet[a.place], tier = PRICE_TIERS[a.tier];
      e += costsPerDay(a) + (fx ? fx.cost : 0);
      if (a.broken) notes.push("Out of order: no sales");
      else {
        let weather = 1;
        if (t.weather) { const w = rnd(); weather = w < 0.18 ? 0.45 : w < 0.3 ? 0.8 : w > 0.85 ? 1.2 : 1; if (weather < 0.5) notes.push("Rainy day"); else if (weather > 1.1) notes.push("Sunny rush"); }
        const demand = spot.traffic * busyness(d, a) * tier.demand * weather * (0.85 + rnd() * 0.3);
        // sales limited by stock on hand
        const want = demand / spot.traffic; // relative to a typical day at this spot
        const stockNeed = want * spot.traffic * t.supplyPerSale * 100 / (capacity(a) / 100);
        const sold = Math.min(1, a.stock / Math.max(1, stockNeed));
        if (sold < 1) notes.push("Ran out of stock");
        const base = t.rev[0] + rnd() * (t.rev[1] - t.rev[0]);
        r = base * demand * tier.rev * (1 + (spot.premium || 0)) * (1 + upg(a, "rev")) * sold * (0.75 + 0.25 * (a.cond / 100)) * (fx ? fx.rev : 1);
        a.stock = Math.max(0, a.stock - stockNeed * sold);
        // condition wear and the chance of breaking down
        a.cond = Math.max(0, a.cond - t.wear * (spot.wear || 1) * (1 + (t.upgrades.some((u) => u.wear && a.ups.includes(u.id)) ? -0.3 : 0)) * (0.6 + rnd() * 0.8) * (fx ? fx.wear : 1));
        if (a.cond < 45 && rnd() < ((45 - a.cond) / 160) * (fx ? fx.bkd : 1)) { a.broken = true; notes.push("Broke down!"); }
      }
      // automatic restock from the till keeps a business running when the owner is away
      if (a.stock < 15 && a.till > 0) { const c = Math.min(a.till, restockCost(a)); const pct = c / (restockPerPct(a) * (capacity(a) / 100)); a.stock = Math.min(100, a.stock + pct); e += c; notes.push("Auto-restocked"); }
    } else {
      const ar = AREAS[a.place];
      // appreciation with a little noise
      a.value *= 1 + (t.app + ar.app + (fx ? fx.app : 0)) / YEAR + (rnd() - 0.5) * 0.004;
      a.cond = Math.max(20, a.cond - t.wear * (0.5 + rnd()));
      e += fx ? Math.round(costsPerDay(a) * fx.cost) : costsPerDay(a);
      if (a.type === "str") {
        const p = fx ? Math.min(0.97, strBookChance(a, d) * fx.book) : strBookChance(a, d);
        if (rnd() < p) {
          r = a.nightly; e += TYPES.str.clean; a.nights++;
          a.cond = Math.max(20, a.cond - 0.3);
          if (rnd() < 0.45) { const stars = U.clamp(Math.round(strRating(a) + (rnd() - 0.5) * 1.6), 1, 5); a.rating = a.reviews ? (a.rating * a.reviews + stars) / (a.reviews + 1) : stars; a.reviews++; notes.push(stars + "★ review"); }
        } else notes.push("No booking");
      } else if (t.units) {
        // a building of many units: each one is leased or empty on its own
        r = rentIn(a) / 30 * (fx ? fx.rent : 1);
        const leaveP = t.leave * (1 + Math.max(0, a.rentLvl - 1) * 5) * (1 - upg(a, "stay")) * (a.cond < 60 ? 1.5 : 1) * (fx ? Math.max(0.3, 1 - fx.stay * 2) : 1);
        const fillP = t.fill * Math.pow(a.rentLvl, -3) * (0.6 + 0.4 * (a.cond / 100)) * (1 + upg(a, "find")) * ar.traffic * (fx ? fx.find : 1);
        let gone = 0, came = 0;
        for (let i = 0; i < a.occ; i++) if (rnd() < leaveP) gone++;
        for (let i = 0; i < t.units - a.occ; i++) if (rnd() < fillP) came++;
        a.occ = U.clamp(a.occ - gone + came, 0, t.units);
        a.tenant = a.occ > 0; a.vacant = a.occ ? 0 : a.vacant + 1;
        if (came) notes.push(U.plural(came, t.unitWord) + " leased");
        if (gone) notes.push(U.plural(gone, t.unitWord) + " moved out");
        if (!came && !gone) notes.push(a.occ + "/" + t.units + " " + t.unitWord + "s leased");
      } else {
        if (a.tenant) {
          r = rent(a) / 30 * (fx ? fx.rent : 1); a.lease--;
          if (a.lease <= 0) {
            const stay = (t.stayBase || 0.6) + upg(a, "stay") + (fx ? fx.stay : 0) - (a.rentLvl - 1) * 1.2 + (a.cond - 70) / 300;
            if (rnd() < U.clamp(stay, 0.1, 0.92)) { a.lease = t.lease || 90; notes.push("Tenant renewed the lease"); }
            else { a.tenant = false; a.vacant = 0; notes.push("Tenant moved out"); }
          }
        } else {
          a.vacant++;
          const find = (t.findRate || 0.22) * Math.pow(a.rentLvl, -3) * (0.6 + 0.4 * (a.cond / 100)) * (1 + upg(a, "find")) * ar.traffic * (fx ? fx.find : 1);
          if (rnd() < find) { a.tenant = true; a.lease = t.lease || 90 + Math.floor(rnd() * 90); notes.push("New tenant moved in"); }
          else notes.push("Vacant");
        }
      }
      if (a.loan > 0) {
        const int = interestPerDay(a), payNow = Math.min(a.pay, a.loan + int);
        a.loan = Math.max(0, a.loan + int - payNow); e += payNow;
        if (a.loan < 1) { a.loan = 0; a.pay = 0; notes.push("Loan paid off!"); }
      }
    }
    r = Math.round(r); e = Math.round(e);
    a.till += r - e;
    a.log.push({ d, r, e, n: notes.slice(0, 2).join(" · ") });
    if (a.log.length > 30) a.log.shift();
    return r - e;
  }
  function runDay(d, quiet) {
    const h = H(); if (!h.assets.length) return 0;
    const rnd = U.random;
    let net = 0;
    h.assets.forEach((a) => { net += simDay(a, d, rnd); });
    h.stats.bestDay = Math.max(h.stats.bestDay, net);
    // net worth, plus the empire's own value (equity in holdings) and that day's result, for the growth charts
    h.hist.push({ d, v: Math.round(LC.Economy.netWorth()), e: Math.round(h.assets.reduce((s, a) => s + equity(a), 0)), n: Math.round(net) });
    if (h.hist.length > 120) h.hist.shift();
    if (!quiet) {
      const broke = h.assets.filter((a) => a.broken && a.log[a.log.length - 1].n.includes("Broke"));
      if (broke.length) LC.UI.toast(broke.map(title).join(", ") + " broke down. Repair it to start earning again.", { title: "Holdings", icon: "building", type: "error", ms: 5000 });
      else LC.UI.toast("Your holdings made " + U.fmtSigned(net) + " today. Collect it in Holdings.", { title: "City day " + d, icon: "building", ms: 3200 });
    }
    LC.Storage.save();
    LC.bus.emit("holdings:day", { d, net });
    LC.bus.emit("holdings:changed", { kind: "day" });
    return net;
  }

  /* ---------- Pictures (drawn in code) ---------- */
  function picture(a, w) {
    const type = a.type || a, c = { vending: ["#2b1f4a", "#ff4f9a"], laundromat: ["#123047", "#38e1ff"], carwash: ["#12324a", "#4fb3ff"], rental: ["#2a3b2a", "#d4af37"], str: ["#3a2433", "#ff9f6b"], commercial: ["#1f2633", "#9fb0cc"],
      restaurant: ["#3a1f1a", "#ff6b3d"], hotel: ["#1d2240", "#d4af37"], apartment: ["#2b2630", "#c9744f"], warehouse: ["#252a2e", "#f2b134"], office: ["#14243a", "#7fc4ff"], mall: ["#2a1b38", "#ff7ad9"] }[type];
    const sky = '<defs><linearGradient id="sk' + type + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="#0b0d12"/></linearGradient></defs><rect width="320" height="180" fill="url(#sk' + type + ')"/><rect y="150" width="320" height="30" fill="#15181f"/>';
    const art = {
      vending: '<rect x="118" y="30" width="84" height="122" rx="6" fill="#20242e" stroke="' + c[1] + '" stroke-width="3"/><rect x="128" y="42" width="48" height="84" rx="3" fill="#0d1a24"/>' + [0, 1, 2, 3].map((r) => [0, 1, 2].map((k) => '<rect x="' + (132 + k * 15) + '" y="' + (48 + r * 20) + '" width="11" height="14" rx="2" fill="' + ["#ff6b3d", "#3fd98d", "#4f8cff", "#ffd23f"][(r + k) % 4] + '"/>').join("")).join("") + '<rect x="182" y="50" width="12" height="20" rx="2" fill="#38e1ff"/><rect x="182" y="78" width="12" height="6" rx="2" fill="#444"/><rect x="130" y="132" width="44" height="12" rx="2" fill="#0b0d12"/>',
      laundromat: '<rect x="40" y="50" width="240" height="100" fill="#1c2836"/><rect x="40" y="40" width="240" height="18" fill="' + c[1] + '"/><text x="160" y="53" text-anchor="middle" font-family="Manrope,Arial" font-weight="900" font-size="12" fill="#0b0d12">LAUNDROMAT</text>' + [0, 1, 2, 3, 4].map((k) => '<rect x="' + (54 + k * 44) + '" y="72" width="36" height="58" rx="4" fill="#e8edf2"/><circle cx="' + (72 + k * 44) + '" cy="106" r="12" fill="#0d2a3a" stroke="#9fb0cc" stroke-width="3"/>').join(""),
      carwash: '<path d="M30 150V70h260v80" fill="#1c2a3a"/><rect x="30" y="60" width="260" height="16" fill="' + c[1] + '"/><text x="160" y="72" text-anchor="middle" font-family="Manrope,Arial" font-weight="900" font-size="11" fill="#0b0d12">CAR WASH</text><rect x="90" y="84" width="140" height="66" fill="#0b1520"/>' + [0, 1, 2, 3, 4, 5].map((k) => '<rect x="' + (98 + k * 22) + '" y="84" width="6" height="40" fill="#4f8cff" opacity=".7"/>').join("") + '<path d="M118 140l10-14h56l12 14z" fill="#e0445e"/><circle cx="132" cy="142" r="6" fill="#111"/><circle cx="184" cy="142" r="6" fill="#111"/>' + [0, 1, 2].map((k) => '<circle cx="' + (60 + k * 8) + '" cy="' + (100 - k * 10) + '" r="' + (4 + k) + '" fill="#bfe6ff" opacity=".6"/>').join(""),
      rental: '<path d="M90 92l70-50 70 50v58H90z" fill="#e8dcc2"/><path d="M80 96l80-58 80 58" fill="none" stroke="#7a3b2a" stroke-width="10" stroke-linejoin="round"/><rect x="146" y="112" width="28" height="38" fill="#5a3a22"/><rect x="104" y="104" width="28" height="22" fill="#2b4a6b" stroke="#fff" stroke-width="2"/><rect x="188" y="104" width="28" height="22" fill="#2b4a6b" stroke="#fff" stroke-width="2"/><rect x="40" y="128" width="40" height="22" rx="11" fill="#2f6b3a"/><rect x="242" y="124" width="46" height="26" rx="13" fill="#2f6b3a"/>',
      str: '<rect x="100" y="30" width="120" height="120" fill="#2a2f3d"/>' + [0, 1, 2, 3].map((r) => [0, 1, 2].map((k) => '<rect x="' + (110 + k * 36) + '" y="' + (40 + r * 26) + '" width="28" height="18" fill="' + ((r + k) % 3 ? "#ffd27a" : "#3a4258") + '"/>').join("")).join("") + '<rect x="146" y="128" width="28" height="22" fill="#111"/><rect x="128" y="20" width="64" height="12" rx="3" fill="' + c[1] + '"/>',
      restaurant: '<rect x="60" y="70" width="200" height="80" fill="#3b2a24"/><path d="M52 70h216l-10 22H62z" fill="' + c[1] + '"/>' + [0, 1, 2, 3, 4, 5, 6, 7].map((k) => '<path d="M' + (62 + k * 26) + ' 70h13l-2 22h-12z" fill="#fff3e0" opacity=".85"/>').join("") + '<rect x="80" y="100" width="60" height="34" fill="#ffd27a" opacity=".85"/><rect x="180" y="100" width="60" height="34" fill="#ffd27a" opacity=".85"/><rect x="148" y="104" width="24" height="46" fill="#24140f"/><text x="160" y="62" text-anchor="middle" font-family="Manrope,Arial" font-weight="900" font-size="13" fill="' + c[1] + '">DINER</text>',
      hotel: '<rect x="110" y="14" width="100" height="136" fill="#28304a"/>' + [0, 1, 2, 3, 4, 5, 6].map((r) => [0, 1, 2, 3].map((k) => '<rect x="' + (118 + k * 23) + '" y="' + (34 + r * 15) + '" width="16" height="9" fill="' + ((r + k) % 3 ? "#ffd27a" : "#3a4258") + '"/>').join("")).join("") + '<rect x="122" y="18" width="76" height="12" rx="3" fill="' + c[1] + '"/><text x="160" y="28" text-anchor="middle" font-family="Manrope,Arial" font-weight="900" font-size="9" fill="#0b0d12">HOTEL</text><path d="M140 150v-12h40v12" fill="' + c[1] + '"/><rect x="40" y="128" width="60" height="22" rx="4" fill="#2bb7e0" opacity=".8"/>',
      apartment: '<rect x="80" y="30" width="160" height="120" fill="#8a4a32"/>' + [0, 1, 2, 3, 4].map((r) => [0, 1, 2, 3, 4].map((k) => '<rect x="' + (92 + k * 30) + '" y="' + (40 + r * 21) + '" width="18" height="13" fill="' + ((r * 5 + k) % 4 ? "#ffd27a" : "#2b3a4f") + '"/>').join("")).join("") + '<rect x="80" y="26" width="160" height="6" fill="#5a2f20"/><rect x="146" y="128" width="28" height="22" fill="#2a1a12"/>',
      warehouse: '<path d="M30 150V78l130-24 130 24v72z" fill="#4a535c"/>' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((k) => '<path d="M' + (40 + k * 20) + ' 150V' + (80 - Math.abs(k - 5.5) * 1.5) + '" stroke="#3a4249" stroke-width="2"/>').join("") + [0, 1, 2].map((k) => '<rect x="' + (60 + k * 76) + '" y="108" width="50" height="42" fill="' + c[1] + '" opacity=".9"/>').join("") + '<rect x="230" y="128" width="50" height="22" fill="#e8edf2"/>',
      office: '<rect x="120" y="6" width="80" height="144" fill="#1e3550"/>' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((r) => '<rect x="124" y="' + (12 + r * 12.5) + '" width="72" height="7" fill="' + (r % 3 ? "#7fc4ff" : "#ffd27a") + '" opacity=".75"/>').join("") + '<rect x="60" y="76" width="56" height="74" fill="#22344a"/><rect x="204" y="60" width="60" height="90" fill="#1a2c42"/><path d="M160 6V-4" stroke="#ff4f4f" stroke-width="2"/>',
      mall: '<rect x="20" y="76" width="280" height="74" fill="#3a2a4a"/><path d="M110 76l50-40 50 40z" fill="#9fd8ff" opacity=".8"/>' + [0, 1, 2, 3, 4, 5].map((k) => '<rect x="' + (32 + k * 46) + '" y="96" width="34" height="40" fill="' + ["#ff7ad9", "#ffd27a", "#7fc4ff", "#3fd98d", "#ff9f6b", "#c3a6ff"][k] + '" opacity=".85"/>').join("") + '<rect x="20" y="76" width="280" height="10" fill="' + c[1] + '"/><text x="160" y="84" text-anchor="middle" font-family="Manrope,Arial" font-weight="900" font-size="8" fill="#0b0d12">SHOPPING CENTER</text>',
      commercial: '<rect x="70" y="20" width="90" height="130" fill="#2a3242"/><rect x="170" y="52" width="80" height="98" fill="#323b4d"/>' + [0, 1, 2, 3, 4, 5].map((r) => [0, 1, 2].map((k) => '<rect x="' + (80 + k * 26) + '" y="' + (30 + r * 18) + '" width="18" height="10" fill="' + ((r * 3 + k) % 4 ? "#8fb8ff" : "#3a4258") + '"/>').join("")).join("") + [0, 1, 2, 3].map((r) => [0, 1].map((k) => '<rect x="' + (182 + k * 32) + '" y="' + (62 + r * 18) + '" width="24" height="10" fill="#ffd27a" opacity=".8"/>').join("")).join("") + '<rect x="70" y="132" width="180" height="18" fill="#9fb0cc"/>',
    }[type];
    return '<svg class="hd-pic" viewBox="0 0 320 180" ' + (w ? 'width="' + w + '"' : "") + ' role="img" aria-label="' + TYPES[type].name + ' illustration">' + sky + art + "</svg>";
  }

  /* ---------- UI ---------- */
  let el = null, chart = null;
  function render(host) { el = host; }
  function show(host, p) {
    el = host; p = p || [];
    if (p[0] === "a" && findAsset(p[1])) return manage(findAsset(p[1]));
    if (p[0] === "buy" && TYPES[p[1]]) return shop(p[1]);
    dash();
  }
  const money = (n) => U.fmt(Math.round(n));
  const busyWord = (v) => (v <= 0 ? "Closed" : v < 0.2 ? "Quiet" : v < 0.5 ? "Steady" : v < 0.85 ? "Busy" : "Rush");
  /** What the city clock means for one place right now: hours, open or closed, how busy, tonight's guests. */
  function timeInfo(a) {
    const ct = CT(); if (!ct || !LC.Clock) return null;
    const t = TYPES[a.type], h = LC.Clock.hourF(), d = day(), hr = hoursOf(a), curve = ct.curveFor(a.type, a.place);
    const wk = t.kind === "business" ? ct.weekFactor(a.type, a.place, d) : a.type === "str" ? ct.WEEK.hotel[ct.weekday(d)] : 1;
    const st = ct.openStatus(hr, h), pk = ct.peak(curve, hr);
    const o = { hours: hr, hoursText: hr ? ct.fmtHours(hr) : "", open: st.open && !(a.ready && building(a)), status: st.text, curve, week: wk, weekday: ct.date(d).dayName,
      peakText: ct.fmt12(pk[0], true) + "–" + ct.fmt12(pk[1] % 24, true) };
    o.busy = o.open ? ct.footfall(curve, h, hr) * (t.kind === "business" ? wk : 1) : 0;
    o.busyText = t.kind === "business" ? (a.broken && o.open ? "Out of order" : busyWord(o.busy)) : "";
    if (a.type === "hotel") {
      const tier = PRICE_TIERS[a.tier] || PRICE_TIERS.normal;
      o.rooms = Math.round(120 * U.clamp(0.62 * busyness(d, a) * tier.demand, 0.12, 0.98));
      o.guestText = o.rooms + " of 120 rooms booked tonight · check-in from 3 PM, check-out by 11 AM";
    } else if (a.type === "str") {
      o.guestText = "Booking chance tonight " + Math.round(strBookChance(a, d) * 100) + "% · guests arrive 3 PM, leave by 11 AM";
    } else if (t.kind === "property") {
      const n = t.units ? a.occ || 0 : a.tenant ? 1 : 0, home = ct.footfall("home", h);
      o.home = n * home;
      o.guestText = t.units ? (n ? Math.round(n * home) + " of " + n + " leased " + t.unitWord + "s busy right now" : "No tenants yet") : n ? (home > 0.7 ? "Tenants are home" : "Tenants are out for the day") : "Vacant: lights off";
      if (a.type === "office" || a.type === "commercial" || a.type === "mall" || a.type === "warehouse") o.guestText = (n ? (o.open ? "Open for business: " : "Closed for the night: ") + (t.units ? n + " " + t.unitWord + "s leased" : "tenant in place") : "No tenants yet") + (hr ? " · " + o.hoursText : "");
    }
    return o;
  }
  /** A 24-bar strip of customers by hour, with opening hours and the current hour marked. */
  function hourStrip(a) {
    const ct = CT(); if (!ct) return "";
    const hr = hoursOf(a), c = ct.CURVES[ct.curveFor(a.type, a.place)], now = Math.floor(LC.Clock.hourF()), night = (AREAS[a.place] || {}).night || 1;
    let mx = 0; const v = c.map((x, i) => { const y = x * (i >= 21 || i < 5 ? night : 1); mx = Math.max(mx, y); return y; });
    return '<div class="hours-strip" role="img" aria-label="Customers by hour of the day">' + v.map((y, i) => '<i class="' + (ct.isOpenAt(hr, i + 0.5) ? "open" : "") + (i === now ? " now" : "") + '" style="--v:' + (mx ? Math.max(0.04, y / mx) : 0).toFixed(2) + '" title="' + ct.fmt12(i, true) + '"></i>').join("") + '</div><div class="hours-axis"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span></div>';
  }
  function statusOf(a) {
    const t = TYPES[a.type];
    if (a.ready && building(a)) { const bp = buildProgress(a); return ["warn", "Under construction · " + Math.round(bp.p * 100) + "% · " + U.plural(bp.left, "city hour") + " left"]; }
    if (a.broken) return ["bad", "Out of order"];
    if (t.kind === "business") {
      if (a.stock < 20) return ["warn", "Low stock"];
      if (a.cond < 50) return ["warn", "Needs maintenance"];
      // the city clock: closed outside opening hours
      const hr = hoursOf(a);
      if (hr && LC.Clock && S().city && !CT().isOpenAt(hr, LC.Clock.hourF())) return ["ok", "Closed · opens " + CT().fmt12(hr[0], true)];
      return ["ok", "Open"];
    }
    if (a.type === "str") return a.cond < 50 ? ["warn", "Needs a refresh"] : ["ok", a.reviews ? a.rating.toFixed(1) + "★ · " + U.plural(a.reviews, "review") : "Listed"];
    if (t.units) return a.occ ? [a.occ >= t.units * 0.75 ? "ok" : "warn", a.occ + "/" + t.units + " " + t.unitWord + "s leased"] : ["warn", "Empty · " + a.vacant + "d"];
    return a.tenant ? ["ok", "Occupied · " + a.lease + "d lease left"] : ["warn", "Vacant " + a.vacant + "d"];
  }
  function totals() {
    const as = H().assets;
    const biz = as.filter((a) => TYPES[a.type].kind === "business"), prop = as.filter((a) => TYPES[a.type].kind === "property");
    const est = as.reduce((s, a) => s + estimate(a).net, 0);
    return { n: as.length, bizValue: biz.reduce((s, a) => s + value(a), 0), propValue: prop.reduce((s, a) => s + value(a), 0), debt: prop.reduce((s, a) => s + a.loan, 0), till: as.reduce((s, a) => s + a.till, 0), est, earned: as.reduce((s, a) => s + a.earned, 0) };
  }

  function dash() {
    const li = levelInfo(), tt = totals(), L = HC().levels;
    const next = li.next;
    const prog = next ? Math.min(1, Math.min(li.nw / next.netWorth, next.assets ? li.n / next.assets : 1)) : 1;
    el.innerHTML = '<div class="page hd">' +
      '<div class="panel hd-hero"><div><span class="eyebrow">Lucky City Holdings · ' + LC.Clock.label() + " · " + seasonName(day()) + '</span><h2>Your empire <a class="btn btn-gold btn-sm hd-mapbtn" href="#/empire">' + ic("target") + "See it on the map</a></h2>" +
      '<div class="hd-level">' + L.map((l, i) => '<span class="' + (i < li.index ? "past" : i === li.index ? "now" : "") + '">' + l.name + "</span>").join("") + "</div>" +
      (next ? '<p class="muted small">Next: <b>' + next.name + "</b>, " + next.desc.toLowerCase() + ' <span class="hd-need">(' + U.fmt(li.nw) + " / " + U.fmt(next.netWorth) + " net worth · " + li.n + " / " + next.assets + " holdings)</span></p><div class=\"bar\"><i style=\"width:" + prog * 100 + '%"></i></div>' : '<p class="muted small">Top level reached. You\'re a Tycoon.</p>') + "</div>" +
      '<div class="hd-collect"><span>Ready to collect</span><b class="' + (tt.till < 0 ? "down" : "") + '">' + money(tt.till) + '</b><button type="button" class="btn btn-gold" data-collectall' + (tt.till > 0 ? "" : " disabled") + ">" + ic("coins") + "Collect all</button></div></div>" +
      '<div class="panel"><div class="stat-grid">' + LC.UI.stat("Business value", money(tt.bizValue)) + LC.UI.stat("Property value", money(tt.propValue)) + LC.UI.stat("Loans", money(tt.debt), tt.debt ? "neg" : "") + LC.UI.stat("Equity", money(tt.bizValue + tt.propValue - tt.debt), "gold") +
      LC.UI.stat("Est. per city day", '<span class="' + (tt.est >= 0 ? "up" : "down") + '">' + U.fmtSigned(tt.est) + "</span>") + LC.UI.stat("Collected so far", money(tt.earned)) + '</div><p class="muted small">Estimates use today\'s prices, occupancy and season. Real days vary: sales, weather, bookings and breakdowns all move the numbers. One city day lasts 4 real minutes.</p></div>' +
      '<h3 class="section-title">' + ic("building") + "Your holdings</h3>" +
      (H().assets.length ? '<div class="hd-grid">' + H().assets.map(card).join("") + "</div>" : '<div class="panel hd-empty">' + picture("vending", 220) + '<div><h3>Start small</h3><p>A vending machine costs $500 and earns about $30–70 a day after costs. Collect the profits and reinvest them into bigger businesses and property.</p><a class="btn btn-gold" href="#/holdings/buy/vending">Buy your first vending machine</a></div></div>') +
      '<h3 class="section-title">' + ic("plus") + "Buy something new</h3>" +
      '<div class="hd-shop">' + ORDER.map((type) => { const t = TYPES[type], u = unlocked(type), from = t.kind === "business" ? t.price : Math.min(...t.places.map((p) => listPrice(type, p))); return '<a class="hd-item' + (u.ok ? "" : " locked") + '" href="#/holdings/buy/' + type + '">' + picture(type) + '<div><b>' + t.name + "</b><span>" + (t.kind === "property" ? "from " + U.fmt(from) + " · " + Math.round(HC().minDown * 100) + "% down" : U.fmt(from)) + "</span><small>" + (u.ok ? t.blurb : ic("lock") + " " + u.reason) + "</small></div></a>"; }).join("") + "</div>" +
      '<div class="panel"><h3 class="section-title">' + ic("history") + "Holdings transactions</h3>" + txList(H().tx.slice(0, 25)) + '<a class="btn btn-ghost btn-sm" href="#/wealth">Net worth and all transactions ' + ic("arrow") + "</a></div></div>";
    U.$("[data-collectall]", el).onclick = () => { const n = collectAll(); if (n) { LC.Audio.play("cash"); LC.UI.toast("Moved " + U.fmt(n) + " to your wallet.", { title: "Collected", icon: "coins", type: "gold" }); } dash(); };
  }
  function card(a) {
    const t = TYPES[a.type], st = statusOf(a), es = estimate(a);
    const spark = a.log.length > 1 ? LC.Chart.sparkline(a.log.map((d) => d.r - d.e), 90, 26) : "";
    return '<a class="hd-card" href="#/holdings/a/' + a.uid + '">' + picture(a) + '<div class="hc-body"><div class="hc-top"><b>' + U.esc(title(a)) + '</b><span class="hd-st ' + st[0] + '">' + st[1] + "</span></div><small>" + t.name + " · " + U.esc(placeName(a)) + "</small>" +
      '<div class="hc-nums"><span>Value <b>' + money(value(a)) + "</b></span>" + (a.loan ? "<span>Loan <b>" + money(a.loan) + "</b></span>" : "") + '<span>Est./day <b class="' + (es.net >= 0 ? "up" : "down") + '">' + U.fmtSigned(es.net) + "</b></span><span>To collect <b class=\"" + (a.till < 0 ? "down" : "") + '">' + money(a.till) + "</b></span></div>" + (spark ? '<div class="hc-spark">' + spark + "</div>" : "") + "</div></a>";
  }
  function txList(list) {
    if (!list.length) return '<p class="muted">Nothing yet.</p>';
    return '<ul class="hd-tx">' + list.map((x) => '<li><span class="tx-k ' + x.kind + '">' + x.kind + "</span><span>" + U.esc(x.label) + '<small>Day ' + x.day + '</small></span><b class="' + (x.amount >= 0 ? "up" : "down") + '">' + U.fmtSigned(x.amount) + "</b></li>").join("") + "</ul>";
  }

  /* Buy page */
  function shop(type) {
    const t = TYPES[type], u = unlocked(type);
    let place = t.places[0], downPct = 1;
    el.innerHTML = '<div class="page hd narrow">' +
      '<a class="btn btn-ghost btn-sm lcx-back" href="#/holdings">' + ic("undo") + "Holdings</a>" +
      '<div class="panel hd-buy">' + picture(type) + '<div><span class="eyebrow">' + (t.kind === "property" ? "Property" : "Business") + "</span><h2>" + t.name + "</h2><p>" + t.blurb + "</p>" + (u.ok ? "" : '<p class="hd-lock">' + ic("lock") + " " + u.reason + " to unlock this.</p>") + "</div></div>" +
      '<div class="panel"><h3 class="section-title">' + ic("target") + 'Choose a location</h3><div class="hd-places" data-places></div></div>' +
      '<div class="panel" data-deal></div></div>';
    const paintPlaces = () => {
      U.$("[data-places]", el).innerHTML = t.places.map((p) => {
        const s = t.placeSet[p];
        const sub = t.kind === "business" ? (s.note || "Traffic " + Math.round(s.traffic * 100) + "%" + (t.tourism ? " · visitors " + Math.round(s.tourist * 100) + "%" : "")) : U.fmt(listPrice(type, p)) + " · rents " + Math.round(s.rent * 100) + "% · " + (type === "str" ? "visitors " + Math.round(s.tourist * 100) + "%" : "growth " + ((t.app + s.app) * 100).toFixed(1) + "%/yr");
        let dist = LC.EmpireMap ? LC.EmpireMap.districtName(type, p) : "";
        if (dist && s.name.indexOf(dist) === 0) dist = "";
        const full = LC.EmpireMap && t.lot && !LC.EmpireMap.freeLot(type, p, H().assets);
        return '<button type="button" data-p="' + p + '" class="' + (p === place ? "on" : "") + '"><b>' + s.name + "</b><small>" + (dist ? dist + " · " : "") + sub + (full ? " · no free lot" : "") + "</small></button>";
      }).join("");
    };
    const paintDeal = () => {
      const price = listPrice(type, place), box = U.$("[data-deal]", el);
      const tmp = { type, place, ups: [], cond: 100, stock: 100, tier: "normal", broken: false, value: price, loan: 0, pay: 0, rentLvl: 1, tenant: true, occ: t.units || 0, interior: "basic", reviews: 0, rating: 0, till: 0, log: [] };
      if (type === "str") tmp.nightly = strMarketNightly(tmp);
      const down = t.kind === "property" ? Math.round(price * downPct) : price, loan = price - down;
      tmp.loan = loan; tmp.pay = loan ? Math.round(loan * (HC().loanRatePerDay + 1 / 1800) * 100) / 100 : 0;
      const es = estimate(tmp);
      let rows = '<div class="tk-break"><div><span>Price</span><b>' + U.fmt(price) + "</b></div>";
      if (t.kind === "property") rows += "<div><span>Down payment</span><b>" + U.fmt(down) + "</b></div><div><span>Loan</span><b>" + U.fmt(loan) + "</b></div>" + (loan ? "<div><span>Loan payment</span><b>" + U.fmtCents(tmp.pay) + " / day</b></div><div><span>Interest</span><b>" + (HC().loanRatePerDay * 100 * YEAR).toFixed(1) + "% a city year</b></div>" : "");
      if (t.kind === "property" && type !== "str") rows += "<div><span>Market rent" + (t.units ? " (all " + t.units + " " + t.unitWord + "s)" : "") + "</span><b>" + U.fmt(marketRent(tmp)) + " / month</b></div>";
      if (type === "str") rows += "<div><span>Suggested nightly price</span><b>" + U.fmt(tmp.nightly) + "</b></div><div><span>Booking chance now</span><b>" + Math.round(strBookChance(tmp, day()) * 100) + "%</b></div>";
      rows += '<div><span>Estimated daily result</span><b class="' + (es.net >= 0 ? "up" : "down") + '">' + U.fmtSigned(es.net) + "</b></div><div><span>Wallet after</span><b>" + U.fmt(S().wallet.balance - down) + "</b></div></div>";
      box.innerHTML = '<h3 class="section-title">' + ic("coins") + "The deal</h3>" +
        (t.kind === "property" ? '<label class="lw-slider"><span>Down payment <b>' + Math.round(downPct * 100) + '%</b></span><input type="range" min="' + HC().minDown * 100 + '" max="100" step="5" value="' + Math.round(downPct * 100) + '" data-down></label>' : "") + rows +
        '<p class="muted small">' + (t.kind === "property" ? (type === "str" ? "Short-term rentals earn only on booked nights. " : "Rent comes in only while a tenant lives there; a new property starts empty. ") + "The loan is paid automatically from the property's income each day. Estimates, not promises." : "Estimate for a typical day after stock and fees. Real days vary.") + "</p>" +
        (t.lot ? '<p class="muted small">' + ic("building") + ' Buying gets you one that is already open. To build a new one for less, pick an empty lot on the <a href="#/empire">My Empire</a> map.</p>' : "") +
        '<p class="tk-err" data-err></p><button type="button" class="btn btn-gold btn-lg btn-block" data-buy' + (u.ok && down <= S().wallet.balance ? "" : " disabled") + ">" + (u.ok ? (down > S().wallet.balance ? "Not enough cash (" + U.fmt(down) + " needed)" : "Buy for " + U.fmt(down)) : "Locked") + "</button>";
      const r = U.$("[data-down]", box); if (r) r.oninput = () => { downPct = Number(r.value) / 100; paintDeal(); };
      U.$("[data-buy]", box).onclick = async () => {
        const ok = await LC.UI.confirm("Buy " + t.name + "?", "<p>" + t.name + " at <b>" + U.esc(t.placeSet[place].name) + "</b> for <b>" + U.fmt(price) + "</b>.</p><p>Paid from your wallet now: <b>" + U.fmt(down) + "</b>" + (loan ? ", plus a loan of <b>" + U.fmt(loan) + "</b>." : ".") + "</p>", "Buy it");
        if (!ok) return;
        const res = buy(type, place, down);
        if (!res.ok) { U.$("[data-err]", box).textContent = res.reason; LC.Audio.play("error"); return; }
        LC.Audio.play("cash");
        LC.UI.toast(title(res.asset) + " is yours.", { title: "Purchased", icon: "building", type: "gold" });
        LC.Nav.go("holdings/a/" + res.asset.uid);
      };
    };
    U.$("[data-places]", el).onclick = (e) => { const b = e.target.closest("[data-p]"); if (b) { place = b.dataset.p; paintPlaces(); paintDeal(); } };
    paintPlaces(); paintDeal();
  }

  /* Management page */
  function manage(a) {
    const t = TYPES[a.type];
    el.innerHTML = '<div class="page hd">' +
      '<a class="btn btn-ghost btn-sm lcx-back" href="#/holdings">' + ic("undo") + "Holdings</a>" +
      '<div class="panel hd-mhead">' + picture(a) + '<div><span class="eyebrow">' + t.name + " · " + U.esc(placeName(a)) + " · owned since day " + a.bought + '</span><h2>' + U.esc(title(a)) + '</h2><div data-status></div><a class="btn btn-ghost btn-sm hd-mapbtn" href="#/empire/a/' + a.uid + '">' + ic("target") + "Show on the map</a></div>" + '<div class="hd-collect"><span>Ready to collect</span><b data-till></b><button type="button" class="btn btn-gold" data-collect></button></div></div>' +
      '<div class="panel" data-stats></div>' +
      '<div class="hd-mgrid"><div class="hd-col"><div class="panel"><h3 class="section-title">' + ic("chart") + 'Last 30 city days</h3><div data-chart></div><ul class="hd-log" data-log></ul></div></div>' +
      '<div class="hd-col"><div class="panel" data-manage></div><div class="panel" data-upgrades></div><div class="panel" data-sell></div></div></div></div>';
    paintManage(a);
  }
  function paintManage(a) {
    if (!el || !U.$("[data-manage]", el)) return;
    const t = TYPES[a.type], es = estimate(a), st = statusOf(a);
    U.$("[data-status]", el).innerHTML = '<span class="hd-st ' + st[0] + '">' + st[1] + "</span>";
    U.$("[data-till]", el).textContent = money(a.till); U.$("[data-till]", el).className = a.till < 0 ? "down" : "";
    const cb = U.$("[data-collect]", el);
    cb.innerHTML = a.till < 0 ? "Pay bills" : ic("coins") + "Collect"; cb.disabled = a.till === 0;
    cb.onclick = () => { const n = collect(a.uid); if (n > 0) { LC.Audio.play("cash"); LC.UI.toast("Moved " + U.fmt(n) + " to your wallet.", { title: "Collected", icon: "coins", type: "gold" }); } else if (n < 0) LC.UI.toast("Paid " + U.fmt(-n) + " of bills.", { icon: "check" }); else if (a.till < 0) LC.UI.toast("Not enough in your wallet to pay the bills.", { type: "error" }); paintManage(a); };
    let stats = LC.UI.stat("Value", money(value(a))) + (a.loan ? LC.UI.stat("Loan left", money(a.loan), "neg") + LC.UI.stat("Equity", money(equity(a)), "gold") : LC.UI.stat("Paid", money(a.cost + a.spent))) +
      LC.UI.stat("Est. sales/rent per day", money(es.rev)) + LC.UI.stat("Est. costs per day", money(es.exp)) + LC.UI.stat("Est. result per day", '<span class="' + (es.net >= 0 ? "up" : "down") + '">' + U.fmtSigned(es.net) + "</span>") + LC.UI.stat("Condition", Math.round(a.cond) + "%", a.cond < 50 ? "neg" : "");
    if (t.kind === "business") stats += LC.UI.stat("Stock", Math.round(a.stock) + "%", a.stock < 20 ? "neg" : "");
    U.$("[data-stats]", el).innerHTML = '<div class="stat-grid">' + stats + '</div><p class="muted small">Estimates for today' + (a.loan ? ", including the " + U.fmtCents(a.pay) + " daily loan payment (" + U.fmtCents(interestPerDay(a)) + " of it is interest)" : "") + ". Collected so far: " + money(a.earned) + ".</p>";
    // chart and log
    const data = a.log.map((d) => ({ x: "Day " + d.d, v: d.r - d.e }));
    if (chart && chart.host === U.$("[data-chart]", el)) chart.c.update(data); else chart = { host: U.$("[data-chart]", el), c: LC.Chart.bars(U.$("[data-chart]", el), data, { height: 150, ariaLabel: "Daily result after costs" }) };
    U.$("[data-log]", el).innerHTML = a.log.slice(-8).reverse().map((d) => "<li><span>Day " + d.d + "</span><span>" + (U.esc(d.n) || "") + '</span><b class="' + (d.r - d.e >= 0 ? "up" : "down") + '">' + U.fmtSigned(d.r - d.e) + "</b><small>" + U.fmt(d.r) + " in · " + U.fmt(d.e) + " out</small></li>").join("") || '<li class="muted">The first city day hasn\'t finished yet. Check back in a few minutes.</li>';
    // manage panel
    const m = U.$("[data-manage]", el);
    let h = '<h3 class="section-title">' + ic("gear") + "Manage</h3>";
    if (t.kind === "business" && LC.Corp && LC.Corp.founded() && (LC.Corp.STAFF[a.type] || []).length) {
      const st = LC.Corp.staffOf(a), fx = st && LC.Corp.staffFx(a.type, st, LC.Corp.bonus());
      if (fx) h += '<div class="hd-row"><div><b>Staff</b><small>' + LC.Corp.headcount(st) + " employees · " + Math.round(st.sat) + "% satisfied · productivity " + Math.round(fx.rev * 100) + '%</small></div><a class="btn btn-ghost btn-sm" href="#/corp/staff/' + a.uid + '">' + ic("users") + "Manage staff</a></div>";
    }
    if (t.kind === "business") {
      h += '<div class="hd-row"><div><b>Restock</b><small>Stock ' + Math.round(a.stock) + "% · it refills itself from earnings when very low</small></div><button type=\"button\" class=\"btn btn-ghost btn-sm\" data-act=\"restock\"" + (a.stock >= 99.5 ? " disabled" : "") + ">Restock " + U.fmt(restockCost(a)) + "</button></div>";
      h += '<div class="hd-row"><div><b>' + (a.broken ? "Repair" : "Maintenance") + "</b><small>" + (a.broken ? "Out of order: no sales until it's fixed" : "Condition " + Math.round(a.cond) + "%. Below 45% it can break down") + "</small></div><button type=\"button\" class=\"btn " + (a.broken ? "btn-gold" : "btn-ghost") + ' btn-sm" data-act="repair"' + (repairCost(a) ? "" : " disabled") + ">" + (a.broken ? "Repair " : "Service ") + U.fmt(repairCost(a)) + "</button></div>";
      const ti = timeInfo(a), opts = CT() ? CT().schedulesFor(a.type) : [];
      if (ti) {
        h += '<div class="hd-row col"><div><b>Opening hours · ' + ti.hoursText + '</b><small><span class="open-dot ' + (ti.open ? "on" : "") + '"></span>' + ti.status + (ti.busyText && ti.open ? " · " + ti.busyText + " right now" : "") + ". Busiest " + ti.peakText + "." + (ti.week > 1.04 ? " " + ti.weekday + "s are busier than usual (+" + Math.round((ti.week - 1) * 100) + "%)." : ti.week < 0.96 ? " " + ti.weekday + "s are quieter (" + Math.round((ti.week - 1) * 100) + "%)." : "") + (ti.guestText ? " " + ti.guestText + "." : "") + "</small></div>" + hourStrip(a) +
          (opts.length > 1 ? '<div class="seg" data-sched>' + opts.map((k) => { const H = CT().HOURS[a.type][k], fx = CT().scheduleEffect(a.type, k, AREAS[a.place].night); return '<button type="button" data-v="' + k + '" class="' + ((a.sched || "std") === k ? "on" : "") + '" title="' + CT().fmtHours(H) + (k === "std" ? "" : ": about " + U.fmtSigned(Math.round((fx.sales - 1) * 100)).replace("$", "") + "% customers, +" + U.fmt(fx.cost) + " a day in wages") + '">' + CT().SCHEDULES[k].name.replace(" hours", "") + "<small>" + CT().fmtHours(H) + "</small></button>"; }).join("") + "</div>" + '<small class="muted">Longer hours catch late customers but every extra hour costs staff wages. Late nights pay best near the casino.</small>' : "") + "</div>";
      }
      h += '<div class="hd-row col"><div><b>Pricing</b><small>Higher prices earn more per sale but fewer people buy</small></div><div class="seg" data-tier>' + Object.keys(PRICE_TIERS).map((k) => '<button type="button" data-v="' + k + '" class="' + (a.tier === k ? "on" : "") + '">' + PRICE_TIERS[k].name.replace(" prices", "") + "</button>").join("") + "</div></div>";
    } else if (a.type === "str") {
      const mk = strMarketNightly(a);
      h += '<div class="hd-row col"><div><b>Nightly price</b><small>Similar places nearby: about ' + U.fmt(mk) + ". " + seasonName(day()) + " demand " + Math.round(tourism(day()) * 100) + "%. Booking chance tonight: <b data-bk>" + Math.round(strBookChance(a, day()) * 100) + '%</b></small></div><label class="lw-slider"><span>Price <b data-nv>' + U.fmt(a.nightly) + '</b></span><input type="range" min="' + Math.round(mk * 0.5) + '" max="' + Math.round(mk * 1.8) + '" step="5" value="' + a.nightly + '" data-nightly></label></div>';
      const ti = timeInfo(a); if (ti) h += '<div class="hd-row"><div><b>Tonight</b><small>' + ti.guestText + "</small></div></div>";
      h += '<div class="hd-row"><div><b>Guest rating</b><small>' + (a.reviews ? a.rating.toFixed(2) + "★ from " + U.plural(a.reviews, "review") + " · " + U.plural(a.nights, "night") + " booked" : "No reviews yet") + ". Cleaning costs " + U.fmt(TYPES.str.clean) + " per booking.</small></div></div>";
      h += '<div class="hd-row"><div><b>Upkeep</b><small>Condition ' + Math.round(a.cond) + "%. Worn places get worse reviews</small></div><button type=\"button\" class=\"btn btn-ghost btn-sm\" data-act=\"repair\"" + (repairCost(a) ? "" : " disabled") + ">Refresh " + U.fmt(repairCost(a)) + "</button></div>";
    } else {
      h += '<div class="hd-row col"><div><b>Monthly rent' + (t.units ? " (whole building)" : "") + '</b><small>Market rent ' + U.fmt(marketRent(a)) + ". Higher rent: more income, longer to find tenants and less chance they renew</small></div><label class=\"lw-slider\"><span>Rent <b data-rv>" + U.fmt(rent(a)) + " (" + Math.round(a.rentLvl * 100) + '% of market)</b></span><input type="range" min="70" max="140" step="5" value="' + Math.round(a.rentLvl * 100) + '" data-rent></label></div>';
      const ti = timeInfo(a); if (ti && ti.guestText) h += '<div class="hd-row"><div><b>Right now</b><small>' + ti.guestText + "</small></div></div>";
      if (t.units) h += '<div class="hd-row"><div><b>' + U.esc(t.unitWord.charAt(0).toUpperCase() + t.unitWord.slice(1)) + 's leased</b><small>' + a.occ + " of " + t.units + " leased. Each one pays " + U.fmt(rent(a) / t.units) + " a month; empty ones pay nothing</small></div></div>";
      else h += '<div class="hd-row"><div><b>Tenant</b><small>' + (a.tenant ? "Occupied · lease ends in " + U.plural(a.lease, "day") : "Vacant for " + U.plural(a.vacant, "day") + ". No rent until someone moves in") + "</small></div></div>";
      h += '<div class="hd-row"><div><b>Maintenance</b><small>Condition ' + Math.round(a.cond) + "%. Better kept places rent faster</small></div><button type=\"button\" class=\"btn btn-ghost btn-sm\" data-act=\"repair\"" + (repairCost(a) ? "" : " disabled") + ">Fix up " + U.fmt(repairCost(a)) + "</button></div>";
    }
    if (a.loan > 0) h += '<div class="hd-row col"><div><b>Loan</b><small>' + U.fmt(a.loan) + " left · " + U.fmtCents(a.pay) + ' a day is paid automatically. Paying extra saves interest.</small></div><div class="hd-loan"><input type="number" min="1" max="' + Math.ceil(a.loan) + '" value="' + Math.min(Math.ceil(a.loan), 1000) + '" data-loanamt><button type="button" class="btn btn-ghost btn-sm" data-act="loan">Pay extra</button></div></div>';
    h += '<p class="tk-err" data-err></p>';
    m.innerHTML = h;
    const err = (r) => { if (!r.ok) { U.$("[data-err]", m).textContent = r.reason; LC.Audio.play("error"); } else { LC.Audio.play("chip"); paintManage(a); } };
    m.onclick = (e) => {
      const b = e.target.closest("[data-act]"); if (b) {
        if (b.dataset.act === "restock") err(restock(a.uid));
        else if (b.dataset.act === "repair") err(repair(a.uid));
        else if (b.dataset.act === "loan") err(payLoan(a.uid, Number(U.$("[data-loanamt]", m).value) || 0));
      }
      const tb = e.target.closest("[data-tier] [data-v]"); if (tb) { setTier(a.uid, tb.dataset.v); paintManage(a); }
      const sc = e.target.closest("[data-sched] [data-v]"); if (sc) { err(setSched(a.uid, sc.dataset.v)); }
    };
    const ni = U.$("[data-nightly]", m); if (ni) { ni.oninput = () => { setNightly(a.uid, Number(ni.value)); U.$("[data-nv]", m).textContent = U.fmt(a.nightly); U.$("[data-bk]", m).textContent = Math.round(strBookChance(a, day()) * 100) + "%"; }; ni.onchange = () => paintManage(a); }
    const ri = U.$("[data-rent]", m); if (ri) { ri.oninput = () => { setRent(a.uid, Number(ri.value) / 100); U.$("[data-rv]", m).textContent = U.fmt(rent(a)) + " (" + Math.round(a.rentLvl * 100) + "% of market)"; }; ri.onchange = () => paintManage(a); }
    // upgrades
    const up = U.$("[data-upgrades]", el);
    const list = t.upgrades || t.renos;
    let uh = '<h3 class="section-title">' + ic("star") + (t.renos ? "Renovations" : a.type === "str" ? "Interior" : "Upgrades") + "</h3>";
    if (a.type === "str") uh += TYPES.str.interiors.map((x, i) => { const cur = TYPES.str.interiors.findIndex((y) => y.id === a.interior); const cost = x.cost - TYPES.str.interiors[cur].cost; return '<div class="hd-row"><div><b>' + x.name + "</b><small>Guests expect about " + x.rating + "★ · nightly prices ×" + x.mult + "</small></div>" + (i <= cur ? '<span class="hd-st ok">' + (i === cur ? "Current" : "Included") + "</span>" : '<button type="button" class="btn btn-ghost btn-sm" data-int="' + x.id + '">' + U.fmt(cost) + "</button>") + "</div>"; }).join("");
    else uh += list.map((u) => { const cost = u.cost || Math.round(a.value * u.costPct); return '<div class="hd-row"><div><b>' + u.name + "</b><small>" + u.desc + "</small></div>" + (a.ups.includes(u.id) ? '<span class="hd-st ok">Done</span>' : '<button type="button" class="btn btn-ghost btn-sm" data-up="' + u.id + '">' + U.fmt(cost) + "</button>") + "</div>"; }).join("");
    up.innerHTML = uh + '<p class="tk-err" data-err></p>';
    up.onclick = async (e) => {
      const b = e.target.closest("[data-up],[data-int]"); if (!b) return;
      const ok = await LC.UI.confirm("Confirm", "<p>Pay for this from your wallet?</p>", "Pay");
      if (!ok) return;
      const r = b.dataset.up ? upgrade(a.uid, b.dataset.up) : setInterior(a.uid, b.dataset.int);
      if (!r.ok) { U.$("[data-err]", up).textContent = r.reason; LC.Audio.play("error"); } else { LC.Audio.play("cash"); LC.UI.toast("Paid " + U.fmt(r.cost) + ".", { title: "Upgrade done", icon: "star" }); paintManage(a); }
    };
    // sell
    const sp = sellPreview(a), sb = U.$("[data-sell]", el);
    sb.innerHTML = '<h3 class="section-title">' + ic("coins") + 'Sell</h3><div class="tk-break"><div><span>Estimated sale price</span><b>' + U.fmt(sp.value) + "</b></div><div><span>Selling fee (" + Math.round(HC().sellFee[t.kind] * 100) + "%)</span><b>−" + U.fmt(sp.fee) + "</b></div>" + (sp.loan ? "<div><span>Loan repaid</span><b>−" + U.fmt(sp.loan) + "</b></div>" : "") + (sp.till ? "<div><span>Uncollected</span><b>" + U.fmtSigned(sp.till) + "</b></div>" : "") + '<div><span>You receive</span><b class="' + (sp.net >= 0 ? "up" : "down") + '">' + U.fmtSigned(sp.net) + '</b></div></div><button type="button" class="btn btn-ghost btn-block" data-sellbtn>Sell ' + U.esc(title(a)) + '</button><p class="tk-err" data-err></p>';
    U.$("[data-sellbtn]", sb).onclick = async () => {
      const ok = await LC.UI.confirm("Sell " + U.esc(title(a)) + "?", "<p>You'll receive <b>" + U.fmtSigned(sp.net) + "</b> after the fee" + (sp.loan ? " and paying off the loan" : "") + ". This can't be undone.</p>", "Sell", true);
      if (!ok) return;
      const r = sell(a.uid);
      if (!r.ok) { U.$("[data-err]", sb).textContent = r.reason; return; }
      LC.Audio.play("cash"); LC.UI.toast("Sold for " + U.fmt(r.value) + ".", { title: "Sold", icon: "coins" });
      LC.Nav.go("holdings");
    };
  }

  /* ---------- Net worth screen ---------- */
  let wEl = null, wTab = "all";
  function wealth(host) {
    wEl = host || wEl;
    const nw = LC.Economy.netWorthParts();
    const parts = nw.parts.filter((p) => p.value > 0);
    const COLORS = { cash: "#d4af37", vault: "#b98c2a", stocks: "#4f8cff", business: "#3fd98d", property: "#e8a33c" };
    const gross = Math.max(1, nw.gross);
    const hist = H().hist.slice(-60);
    const sp = S().sports;
    wEl.innerHTML = '<div class="page hd">' +
      '<div class="panel wl-hero"><div><span class="eyebrow">Net worth · ' + LC.Clock.label() + '</span><h2 class="wl-big">' + U.fmt(nw.total) + '</h2><p class="muted">Everything you own minus what you owe. Each dollar is counted once: money in stocks or property isn\'t also counted as cash.</p></div>' +
      '<div class="wl-level"><span>Ownership level</span><b>' + levelInfo().level.name + '</b><a href="#/holdings" class="btn btn-ghost btn-sm">Holdings ' + ic("arrow") + "</a></div></div>" +
      '<div class="panel"><h3 class="section-title">' + ic("coins") + 'Breakdown</h3><div class="alloc-bar wl-bar">' + parts.map((p) => '<i style="width:' + (p.value / gross) * 100 + "%;background:" + (COLORS[p.id] || "#9aa3b2") + '" title="' + U.esc(p.label) + '"></i>').join("") + "</div>" +
      '<table class="wl-table"><tbody>' + nw.parts.map((p) => '<tr><td><i class="dot" style="background:' + (COLORS[p.id] || "#9aa3b2") + '"></i>' + U.esc(p.label) + "</td><td>" + U.fmt(p.value) + "</td><td>" + (p.value > 0 ? Math.round((p.value / gross) * 100) + "%" : "–") + "</td></tr>").join("") +
      (nw.debt ? '<tr class="neg"><td><i class="dot" style="background:#ff6b7d"></i>Loans</td><td>−' + U.fmt(nw.debt) + "</td><td></td></tr>" : "") + '<tr class="tot"><td>Net worth</td><td>' + U.fmt(nw.total) + '</td><td></td></tr></tbody></table><p class="muted small">Not counted: sports practice credits (' + U.num(sp.credits) + ") and the Learn to Trade practice account. They're for practice and have no cash value.</p></div>" +
      '<div class="panel"><h3 class="section-title">' + ic("trend") + 'Net worth by city day</h3><div data-wchart></div></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("history") + 'Transactions</h3><div class="seg wl-tabs" data-wtab>' + [["all", "All"], ["casino", "Casino"], ["stocks", "Stocks"], ["holdings", "Holdings"], ["sports", "Sports (credits)"]].map(([k, l]) => '<button type="button" data-v="' + k + '" class="' + (wTab === k ? "on" : "") + '">' + l + "</button>").join("") + '</div><div data-wtx></div></div></div>';
    const pts = hist.length > 1 ? hist.map((h) => ({ x: "Day " + h.d, v: h.v })) : [];
    if (pts.length) LC.Chart.line(U.$("[data-wchart]", wEl), pts, { height: 200, ariaLabel: "Net worth by city day", fmt: (v) => U.fmt(Math.round(v)) });
    else U.$("[data-wchart]", wEl).innerHTML = '<p class="muted">Recorded once a city day (every 4 real minutes). Check back soon.</p>';
    paintTx();
    U.$("[data-wtab]", wEl).onclick = (e) => { const b = e.target.closest("[data-v]"); if (!b) return; wTab = b.dataset.v; U.$$("[data-wtab] button", wEl).forEach((x) => x.classList.toggle("on", x === b)); paintTx(); };
  }
  function paintTx() {
    const rows = [];
    if (wTab === "all" || wTab === "casino") S().history.slice(0, 60).forEach((h) => rows.push({ t: h.t, area: "Casino", label: (LC.CONFIG.games && LC.CONFIG.games[h.game] ? LC.CONFIG.games[h.game].name : h.game) + (h.detail ? " · " + h.detail : "") + " · bet " + U.fmt(h.bet), amount: h.net }));
    if ((wTab === "all" || wTab === "stocks") && S().lcx) S().lcx.real.tx.slice(0, 60).forEach((x) => rows.push({ t: x.t, area: "Stocks", label: (x.kind || x.type || "") + " " + (x.id || "") + (x.sh ? " · " + Number(x.sh).toFixed(4).replace(/\.?0+$/, "") + " sh" : ""), amount: x.amount != null ? x.amount : (x.cash || 0) }));
    if (wTab === "all" || wTab === "holdings") H().tx.slice(0, 60).forEach((x) => rows.push({ t: x.t, area: "Holdings", label: x.label, amount: x.amount }));
    if (wTab === "sports") S().sports.preds.slice(0, 60).forEach((p) => rows.push({ t: p.t, area: "Sports", label: p.label + " · " + p.status, amount: p.status === "won" ? p.payout - p.stake : p.status === "lost" ? -p.stake : 0, credits: true }));
    rows.sort((a, b) => b.t - a.t);
    U.$("[data-wtx]", wEl).innerHTML = rows.length ? '<ul class="hd-tx">' + rows.slice(0, 80).map((r) => '<li><span class="tx-k">' + r.area + "</span><span>" + U.esc(r.label) + "<small>" + new Date(r.t).toLocaleString() + '</small></span><b class="' + (r.amount > 0 ? "up" : r.amount < 0 ? "down" : "") + '">' + (r.credits ? (r.amount ? (r.amount > 0 ? "+" : "−") + U.num(Math.abs(r.amount)) + " cr" : "–") : U.fmtSigned(r.amount)) + "</b></li>").join("") + "</ul>" : '<p class="muted">Nothing here yet.</p>';
  }

  /* ---------- Wiring ---------- */
  const Holdings = { TYPES, AREAS, SPOTS, PRICE_TIERS, ORDER, buy, sell, sellPreview, collect, collectAll, restock, repair, upgrade, setInterior, setTier, setSched, timeInfo, hourStrip, setRent, setNightly, payLoan, simDay, runDay, value, equity, estimate, levelInfo, unlocked, listPrice, buildPrice, marketRent, rent, rentIn, strBookChance, strMarketNightly, title, placeName, statusOf, picture, validAsset, tourism, seasonName, nowHour, building, buildProgress, find: findAsset };
  LC.Holdings = Holdings;
  LC.Economy.registerAsset({ id: "business", label: "Businesses", value: () => H().assets.filter((a) => TYPES[a.type].kind === "business").reduce((s, a) => s + value(a) + a.till, 0) });
  LC.Economy.registerAsset({ id: "property", label: "Property", value: () => H().assets.filter((a) => TYPES[a.type].kind === "property").reduce((s, a) => s + value(a) + a.till, 0), debt: () => H().assets.reduce((s, a) => s + (a.loan || 0), 0) });
  if (LC.Clock) LC.Clock.onDay((d, catching) => runDay(d, catching));
  if (root.document && LC.Nav) {
    LC.Nav.register("holdings", {
      render, onShow: show,
      title: (p) => (p && p[0] === "a" && findAsset(p[1]) ? title(findAsset(p[1])) : p && p[0] === "buy" && TYPES[p[1]] ? "Buy " + (/^[AEIOU]/.test(TYPES[p[1]].name) ? "an " : "a ") + TYPES[p[1]].name : "Holdings"),
    });
    LC.Nav.register("wealth", { render: (h) => { wEl = h; }, onShow: (h) => wealth(h), title: () => "Net Worth" });
    // live refresh of whichever holdings page is open when a city day ends
    LC.bus.on("holdings:day", () => {
      const cur = location.hash;
      if (!el || !el.isConnected || !el.offsetParent) { if (wEl && wEl.offsetParent && cur.indexOf("#/wealth") === 0) wealth(); return; }
      const m = cur.match(/#\/holdings\/a\/([^/]+)/);
      if (m && findAsset(m[1])) paintManage(findAsset(m[1]));
      else if (cur === "#/holdings" || cur === "#/holdings/") dash();
    });
  }
  if (LC.Progress) LC.Progress.addAchievements([
    { id: "hd_first", name: "Open for Business", desc: "Buy your first business or property.", icon: "building", cash: 0, xp: 80, check: () => S().holdings.stats.bought >= 1 },
    { id: "hd_landlord", name: "Landlord", desc: "Own a rental property.", icon: "home", cash: 0, xp: 200, check: () => S().holdings.assets.some((a) => a.type === "rental" || a.type === "str" || a.type === "commercial") },
    { id: "hd_collect", name: "Passive Income", desc: "Collect $10,000 from your holdings.", icon: "coins", cash: 0, xp: 300, check: () => S().holdings.stats.collected >= 10000 },
    { id: "hd_tycoon", name: "Tycoon", desc: "Reach the Tycoon ownership level.", icon: "crown", cash: 0, xp: 1000, check: () => levelInfo().level.id === "tycoon" },
  ]);
  if (typeof module !== "undefined" && module.exports) module.exports = Holdings;
})(typeof window !== "undefined" ? window : globalThis);
