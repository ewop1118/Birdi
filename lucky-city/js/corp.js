/* Lucky City · corp.js
   CORPORATE EMPIRE: the company that owns your holdings. Logic only: no DOM, so it runs in Node tests.
   - Found a company, buy offices up to a headquarters tower. The office sets how many executive seats you have.
   - Hire fictional executives (CEO, CFO, COO, CMO, CTO, HR, CRO, Property). Their skills, morale and traits change
     the real holdings numbers through effects(a), which Holdings.simDay() and Holdings.estimate() call.
   - Every business has a staff (roles, headcount, wage level, training, satisfaction). The standard staff is part
     of the business's existing daily costs, so a company with default staff and no executives earns exactly what it
     did before. Under-staffing loses sales, over-staffing only adds cost.
   - Acquired companies, regional offices and R&D projects add their own income and bonuses.
   Money rules (no double counting):
   - Business and property income stays in the holdings tills; the finance views only read the holdings logs.
   - Acquired companies pay into the corporate account (corp.till); payroll and office costs come out of it first,
     then out of the wallet. Moving the account to the wallet is recorded once in the ledger as income.
   - Net worth counts the office (at resale value), the companies, the corporate account, minus unpaid payroll. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;
  const fin = (n) => typeof n === "number" && isFinite(n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const H = () => LC.Holdings;
  const day = () => (LC.Clock ? LC.Clock.day() : 1);

  /* ---------- Static data ---------- */
  const OFFICES = [
    { id: "home", name: "Home Office", place: "Your kitchen table", price: 0, daily: 0, seats: 1, brand: 0, regions: 0, desc: "Room for one executive. Everyone starts somewhere." },
    { id: "suite", name: "Executive Suite", place: "Old Town", price: 40000, daily: 150, seats: 3, brand: 2, regions: 0, desc: "A serviced suite with a boardroom. Three executive seats." },
    { id: "floor", name: "Office Floor", place: "Downtown", price: 220000, daily: 450, seats: 5, brand: 5, regions: 1, desc: "A whole floor downtown. Five executive seats and your first regional office." },
    { id: "hq", name: "Corporate Headquarters", place: "Harbor", price: 900000, daily: 1100, seats: 8, brand: 10, regions: 3, desc: "Your own building on the harbor. A seat for every executive role and three regional offices." },
    { id: "tower", name: "Headquarters Tower", place: "Downtown skyline", price: 3200000, daily: 2600, seats: 8, brand: 18, regions: 8, desc: "A landmark tower with your name on it. Every market open, the best candidates want to work here." },
  ];
  const ROLES = {
    ceo: { id: "ceo", name: "Chief Executive Officer", short: "CEO", key: "lead", sec: "sales", base: 820, does: "Leads the team: makes every other executive more effective, adds a little revenue and grows the brand." },
    cfo: { id: "cfo", name: "Chief Financial Officer", short: "CFO", key: "fin", sec: "lead", base: 560, does: "Cuts operating costs at every business (not wages) and keeps payroll disciplined." },
    coo: { id: "coo", name: "Chief Operating Officer", short: "COO", key: "ops", sec: "ppl", base: 560, does: "Runs operations: slower wear, fewer breakdowns, and more output from each employee." },
    cmo: { id: "cmo", name: "Chief Marketing Officer", short: "CMO", key: "mkt", sec: "sales", base: 520, does: "Raises customer demand at every business, books more short-term stays and builds the brand." },
    cto: { id: "cto", name: "Chief Technology Officer", short: "CTO", key: "tech", sec: "ops", base: 540, does: "Automation: fewer paid staff hours, a small revenue lift and much faster R&D." },
    hr: { id: "hr", name: "HR Director", short: "HR", key: "ppl", sec: "lead", base: 360, does: "Happier staff: higher satisfaction, lower turnover and better training." },
    cro: { id: "cro", name: "Chief Revenue Officer", short: "CRO", key: "sales", sec: "mkt", base: 520, does: "Pricing and sales: more revenue per customer and slightly higher rents." },
    prop: { id: "prop", name: "Property Director", short: "Property", key: "prop", sec: "fin", base: 460, does: "Property: lower building costs, faster leasing, longer tenancies and better appreciation." },
  };
  const ROLE_ORDER = ["ceo", "cfo", "coo", "cmo", "cto", "hr", "cro", "prop"];
  const SKILLS = { lead: "Leadership", fin: "Finance", ops: "Operations", mkt: "Marketing", tech: "Technology", ppl: "People", sales: "Sales", prop: "Real estate" };
  const TRAITS = {
    visionary: { name: "Visionary", pow: 0.1, pay: 0.15, good: "Sees the big picture: +10% effect", bad: "Expensive: asks 15% more" },
    frugal: { name: "Low-key", pow: 0, pay: -0.12, good: "Modest pay expectations (−12%)" },
    ambitious: { name: "Ambitious", grow: 1.8, poach: 2, good: "Learns fast", bad: "Wants promotions and is often headhunted" },
    loyal: { name: "Loyal", quit: 0.3, poach: 0.3, good: "Rarely leaves, even in hard times" },
    volatile: { name: "Volatile", noise: 0.5, pow: 0.04, good: "Brilliant on good days", bad: "Performance swings a lot" },
    mentor: { name: "Mentor", team: 1.5, good: "The whole executive team learns faster" },
    workaholic: { name: "Workaholic", pow: 0.12, burn: 0.12, good: "+12% effect", bad: "Burns out: morale slowly drains" },
    charismatic: { name: "Charismatic", brand: 0.04, good: "Builds the company's reputation every day" },
    analytical: { name: "Analytical", pow: 0.06, good: "+6% effect from careful decisions" },
    negotiator: { name: "Negotiator", sign: -0.4, deal: 0.05, good: "Smaller signing bonus; cuts acquisition prices by 5%" },
    steady: { name: "Steady", noise: -0.5, pow: -0.04, good: "Very consistent", bad: "Rarely exceptional (−4% effect)" },
    innovator: { name: "Innovator", rd: 0.3, good: "R&D projects finish 30% faster" },
    peoplefirst: { name: "People-first", sat: 4, good: "Staff everywhere are a little happier" },
    abrasive: { name: "Abrasive", pow: 0.08, sat: -4, good: "+8% effect", bad: "Staff satisfaction suffers" },
  };
  const TITLES = ["", "Senior ", "Executive "];
  const FIRST = ["Avery", "Jordan", "Morgan", "Priya", "Mateo", "Hana", "Elena", "Marcus", "Noor", "Daniel", "Sofia", "Kwame", "Lena", "Rafael", "Mei", "Omar", "Grace", "Tobias", "Imani", "Felix", "Yara", "Victor", "Chloe", "Arjun", "Nadia", "Theo", "Zara", "Hugo", "Ines", "Kenji", "Amara", "Lucas", "Freya", "Samir", "Rosa", "Diego", "Ada", "Malik", "Sienna", "Oren"];
  const LAST = ["Ashford", "Bellamy", "Calloway", "Delacroix", "Ellison", "Fairbanks", "Garrow", "Hollis", "Ivers", "Jansen", "Kestrel", "Lindqvist", "Marlowe", "Nakamura", "Okafor", "Pembrooke", "Quill", "Reyes", "Sorensen", "Thorne", "Underwood", "Valdez", "Whitlock", "Xu", "Yardley", "Zeller", "Adeyemi", "Brannigan", "Castellano", "Duvall", "Esposito", "Farrow", "Gallagher", "Haddad", "Iwata", "Kaur", "Larkspur", "Moreau", "Navarro", "Osei"];
  // fictional employers for backgrounds
  const FIRMS = ["Harborline Shipping", "Copperleaf Foods", "Northgate Retail", "Bluepeak Hotels", "Ironbridge Capital", "Silverpine Logistics", "Maple & Main Bank", "Sunvale Resorts", "Quartzline Tech", "Lakeshore Realty", "Redwood Diners", "Brightwater Motors", "Stonegate Properties", "Pinecrest Media", "Amberfield Grocers", "Cobalt Systems"];
  const BG = {
    ceo: ["Turned around {f} as chief executive", "Founded and sold a chain of cafés, then ran {f}", "Spent a decade as president of {f}", "Was the youngest division head at {f}"],
    cfo: ["Finance chief at {f}", "Audit partner who later ran treasury at {f}", "Cut costs by a fifth as controller of {f}", "Investment analyst turned CFO at {f}"],
    coo: ["Ran forty locations for {f}", "Operations lead who rebuilt the supply chain at {f}", "Former plant manager, then COO of {f}", "Logistics director at {f}"],
    cmo: ["Built the loyalty program at {f}", "Brand director at {f}", "Ran award-winning campaigns for {f}", "Digital marketing lead at {f}"],
    cto: ["Automated the warehouses of {f}", "Engineering director at {f}", "Built the booking platform at {f}", "Data science lead at {f}"],
    hr: ["Head of people at {f}", "Halved staff turnover at {f}", "Ran training and recruiting for {f}", "Union negotiator, then HR lead at {f}"],
    cro: ["Grew sales threefold at {f}", "Pricing strategist at {f}", "Sales director for {f}", "Ran key accounts for {f}"],
    prop: ["Managed a 2,000-unit portfolio for {f}", "Developer and leasing director at {f}", "Commercial broker, then asset manager at {f}", "Ran facilities for {f}"],
  };

  /* Staff by business type. n = standard headcount, wage = daily wage per head, imp = how much the role matters. */
  const STAFF = {
    vending: [],
    laundromat: [{ id: "att", name: "Attendants", n: 2, wage: 55, imp: 1 }, { id: "mgr", name: "Shift manager", n: 1, wage: 80, imp: 0.6 }],
    carwash: [{ id: "att", name: "Wash attendants", n: 4, wage: 65, imp: 1 }, { id: "sup", name: "Supervisor", n: 1, wage: 120, imp: 0.6 }],
    restaurant: [{ id: "cook", name: "Cooks", n: 3, wage: 95, imp: 1 }, { id: "srv", name: "Servers", n: 4, wage: 70, imp: 0.9 }, { id: "mgr", name: "Manager", n: 1, wage: 150, imp: 0.6 }],
    hotel: [{ id: "rec", name: "Receptionists", n: 6, wage: 120, imp: 0.8 }, { id: "hk", name: "Housekeeping", n: 30, wage: 90, imp: 1 }, { id: "mgr", name: "Managers", n: 3, wage: 300, imp: 0.6 }],
    retail: [{ id: "sales", name: "Sales associates", n: 10, wage: 70, imp: 1 }, { id: "mgr", name: "Store managers", n: 2, wage: 160, imp: 0.6 }],
    logistics: [{ id: "drv", name: "Drivers", n: 12, wage: 95, imp: 1 }, { id: "disp", name: "Dispatchers", n: 2, wage: 130, imp: 0.6 }],
    food: [{ id: "bake", name: "Bakers", n: 8, wage: 85, imp: 1 }, { id: "srv", name: "Counter staff", n: 8, wage: 65, imp: 0.8 }, { id: "mgr", name: "Managers", n: 2, wage: 170, imp: 0.6 }],
    media: [{ id: "crt", name: "Creatives", n: 6, wage: 160, imp: 1 }, { id: "acc", name: "Account managers", n: 2, wage: 190, imp: 0.7 }],
    tech: [{ id: "eng", name: "Engineers", n: 6, wage: 230, imp: 1 }, { id: "pm", name: "Product managers", n: 1, wage: 260, imp: 0.6 }],
    propmgmt: [{ id: "agt", name: "Leasing agents", n: 6, wage: 110, imp: 1 }, { id: "mnt", name: "Maintenance crew", n: 6, wage: 95, imp: 0.8 }],
    autocare: [{ id: "att", name: "Attendants", n: 14, wage: 65, imp: 1 }, { id: "sup", name: "Site supervisors", n: 3, wage: 125, imp: 0.6 }],
    hotels: [{ id: "rec", name: "Receptionists", n: 14, wage: 120, imp: 0.8 }, { id: "hk", name: "Housekeeping", n: 60, wage: 90, imp: 1 }, { id: "mgr", name: "Managers", n: 6, wage: 300, imp: 0.6 }],
  };
  const DIVISIONS = {
    retail: { name: "Retail", icon: "coins" },
    hospitality: { name: "Hospitality", icon: "star" },
    transport: { name: "Transportation", icon: "jet" },
    property: { name: "Property", icon: "building" },
    media: { name: "Media", icon: "spark" },
    tech: { name: "Technology", icon: "gear" },
  };
  const TYPE_DIV = { vending: "retail", laundromat: "retail", carwash: "transport", restaurant: "hospitality", hotel: "hospitality", str: "hospitality", rental: "property", commercial: "property", apartment: "property", warehouse: "property", office: "property", mall: "property" };
  /* Companies you can acquire (all fictional). rev/other = typical daily revenue and non-wage costs. */
  const COMPANIES = [
    { id: "cornermart", name: "Corner Mart Express", kind: "retail", div: "retail", price: 160000, rev: 2300, other: 640, tier: 1, brand: 0, blurb: "Six convenience stores across the suburbs.", syn: { k: "dem", div: "retail", v: 0.03, txt: "+3% demand at your retail businesses" } },
    { id: "swift", name: "Swift Courier Co.", kind: "logistics", div: "transport", price: 260000, rev: 3300, other: 840, tier: 1, brand: 0, blurb: "Same-day delivery vans for half the city.", syn: { k: "opex", div: "all", v: -0.02, txt: "−2% operating costs everywhere (cheaper deliveries)" } },
    { id: "linen", name: "Bayside Linen Services", kind: "logistics", div: "hospitality", price: 320000, rev: 3300, other: 980, tier: 2, brand: 10, blurb: "Laundry and linen for hotels and restaurants.", syn: { k: "opex", div: "hospitality", v: -0.06, txt: "−6% operating costs at hotels and restaurants" } },
    { id: "sunrise", name: "Sunrise Bakery Group", kind: "food", div: "hospitality", price: 420000, rev: 4600, other: 1350, tier: 2, brand: 10, blurb: "A beloved bakery chain with twelve counters.", syn: { k: "dem", div: "hospitality", v: 0.03, txt: "+3% demand at your restaurants and hotels" } },
    { id: "metroshine", name: "Metro Shine Auto Spa", kind: "autocare", div: "transport", price: 520000, rev: 4700, other: 1300, tier: 2, brand: 15, blurb: "Three busy car wash sites on the highway.", syn: { k: "dem", div: "transport", v: 0.05, txt: "+5% demand at your car washes" } },
    { id: "greenleaf", name: "Greenleaf Property Management", kind: "propmgmt", div: "property", price: 640000, rev: 4600, other: 1450, tier: 2, brand: 20, blurb: "Manages and leases buildings for other owners.", syn: { k: "pcost", div: "property", v: -0.06, txt: "−6% building costs and faster leasing on your property" } },
    { id: "harborlight", name: "Harborlight Media", kind: "media", div: "media", price: 780000, rev: 4400, other: 1500, tier: 3, brand: 25, region: "harbor", blurb: "A radio station, two magazines and an ad agency.", syn: { k: "brand", v: 0.06, txt: "Your brand grows every day; +2% demand everywhere", dem: 0.02 } },
    { id: "pixelpine", name: "Pixel Pine Studios", kind: "tech", div: "tech", price: 950000, rev: 4800, other: 1250, tier: 3, brand: 25, region: "uni", blurb: "Software for bookings, payments and scheduling.", syn: { k: "rd", v: 0.35, txt: "R&D 35% faster and −3% wage hours everywhere", auto: -0.03 } },
    { id: "northgate", name: "Northgate Outlet Stores", kind: "retail", div: "retail", price: 1400000, rev: 11000, other: 4200, tier: 3, brand: 35, region: "shopping", blurb: "Twenty outlet stores in the shopping district.", syn: { k: "rev", div: "retail", v: 0.04, txt: "+4% revenue at your retail businesses" } },
    { id: "bluepeak", name: "Bluepeak Boutique Hotels", kind: "hotels", div: "hospitality", price: 2600000, rev: 28000, other: 13600, tier: 4, brand: 45, region: "lakeside", blurb: "Five boutique hotels on the lake: a landmark deal.", syn: { k: "dem", div: "hospitality", v: 0.04, txt: "+4% demand in hospitality and more tourist bookings", book: 0.05 } },
  ];
  const RD = [
    { id: "sched", name: "Smart scheduling", cost: 60000, days: 18, tier: 2, txt: "−5% paid staff hours at every business", fx: { auto: -0.05 } },
    { id: "predict", name: "Predictive maintenance", cost: 75000, days: 20, tier: 2, txt: "−15% wear and −30% breakdowns", fx: { wear: -0.15, bkd: -0.3 } },
    { id: "academy", name: "Lucky City Academy", cost: 80000, days: 22, tier: 2, txt: "Training never fades; +5 staff satisfaction", fx: { sat: 5, keepTrain: 1 } },
    { id: "loyal", name: "Loyalty app", cost: 90000, days: 24, tier: 3, txt: "+3% demand at every business", fx: { dem: 0.03 } },
    { id: "green", name: "Green buildings program", cost: 120000, days: 28, tier: 3, txt: "−8% property running costs", fx: { pcost: -0.08 } },
    { id: "price", name: "Dynamic pricing engine", cost: 150000, days: 30, tier: 3, txt: "+3% revenue and +2% rents", fx: { rev: 0.03, rent: 0.02 } },
    { id: "brandlab", name: "Brand lab", cost: 110000, days: 25, tier: 4, txt: "+10 reputation now and the brand grows faster", fx: { brandNow: 10, brand: 0.03 } },
  ];
  const REGION_PRICE = 60000, REGION_DAILY = 90;
  const FOUND_FEE = 1000, FOUND_NW = 5000, FOUND_ASSETS = 1;

  /* ---------- Seeded random ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];

  /* ---------- Save section ---------- */
  function defState() {
    return {
      founded: 0, name: "", tier: 0, till: 0, owed: 0, brand: 30, seq: 1,
      execs: [], pool: [], poolDay: 0, poolSeed: 0, staff: {}, cos: [], regions: [], rd: { done: [], cur: null, left: 0 },
      events: [], mods: [], hist: [], reports: [], news: [], former: [],
      stats: { hired: 0, fired: 0, quit: 0, acquired: 0, sold: 0, events: 0, paid: 0, revenue: 0 },
    };
  }
  const num = (v, d, lo, hi) => (fin(v) ? clamp(v, lo == null ? -1e12 : lo, hi == null ? 1e12 : hi) : d);
  const str = (v, d, max) => (typeof v === "string" ? v.slice(0, max || 60) : d);
  function validPerson(p) {
    if (!p || typeof p !== "object" || !ROLES[p.role] || typeof p.id !== "string") return null;
    const sk = {};
    Object.keys(SKILLS).forEach((k) => { sk[k] = num(p.sk && p.sk[k], 40, 1, 100); });
    const av = p.av && typeof p.av === "object" ? p.av : {};
    return {
      id: p.id.slice(0, 24), role: p.role, first: str(p.first, "Alex", 20), last: str(p.last, "Doe", 24), age: Math.round(num(p.age, 40, 22, 75)),
      av: { skin: Math.round(num(av.skin, 0, 0, 9)), hair: Math.round(num(av.hair, 0, 0, 9)), style: Math.round(num(av.style, 0, 0, 9)), suit: Math.round(num(av.suit, 0, 0, 9)), glasses: !!av.glasses, bg: Math.round(num(av.bg, 0, 0, 9)) },
      bg: str(p.bg, "", 120), exp: Math.round(num(p.exp, 5, 0, 50)), sk, pot: num(p.pot, 80, 1, 100),
      traits: Array.isArray(p.traits) ? p.traits.filter((t) => TRAITS[t]).slice(0, 3) : [],
      salary: Math.round(num(p.salary, 300, 10, 1e6)), sign: Math.round(num(p.sign, 0, 0, 1e8)),
      hired: Math.round(num(p.hired, 0, 0, 1e7)), mor: num(p.mor, 70, 0, 100), title: Math.round(num(p.title, 0, 0, 2)),
      perf: Array.isArray(p.perf) ? p.perf.filter(fin).slice(-30) : [], rev: Math.round(num(p.rev, 0, 0, 1e7)), stars: Math.round(num(p.stars, 0, 0, 5)),
      trained: Math.round(num(p.trained, -99, -99, 1e7)), raised: Math.round(num(p.raised, 0, 0, 1e7)), paid: Math.round(num(p.paid, 0, 0, 1e12)), boost: num(p.boost, 0, -50, 50), boostUntil: Math.round(num(p.boostUntil, 0, 0, 1e7)),
    };
  }
  function validStaff(s) {
    if (!s || typeof s !== "object") return null;
    const r = {};
    if (s.r && typeof s.r === "object") Object.keys(s.r).slice(0, 8).forEach((k) => { if (/^[a-z]{1,8}$/.test(k)) r[k] = Math.round(num(s.r[k], 0, 0, 500)); });
    return { r, w: num(s.w, 1, 0.7, 1.5), tr: num(s.tr, 0, 0, 100), sat: num(s.sat, 70, 0, 100), hire: num(s.hire, 0, 0, 1e8) };
  }
  function validState(raw) {
    const d = defState();
    if (!raw || typeof raw !== "object") return d;
    d.founded = Math.round(num(raw.founded, 0, 0, 1e7)); d.name = str(raw.name, "", 40); d.tier = Math.round(num(raw.tier, 0, 0, OFFICES.length - 1));
    d.till = Math.round(num(raw.till, 0)); d.owed = Math.round(num(raw.owed, 0, 0)); d.brand = num(raw.brand, 30, 0, 100); d.seq = Math.round(num(raw.seq, 1, 1, 1e9));
    d.execs = Array.isArray(raw.execs) ? raw.execs.map(validPerson).filter(Boolean).filter((e, i, a) => a.findIndex((x) => x.role === e.role) === i).slice(0, 8) : [];
    d.pool = Array.isArray(raw.pool) ? raw.pool.map(validPerson).filter(Boolean).slice(0, 40) : [];
    d.poolDay = Math.round(num(raw.poolDay, 0, 0, 1e7)); d.poolSeed = Math.round(num(raw.poolSeed, 0, 0, 4294967295));
    if (raw.staff && typeof raw.staff === "object") Object.keys(raw.staff).slice(0, 200).forEach((k) => { const v = validStaff(raw.staff[k]); if (v && k.length < 40) d.staff[k] = v; });
    d.cos = Array.isArray(raw.cos) ? raw.cos.filter((c) => c && COMPANIES.some((x) => x.id === c.id)).filter((c, i, a) => a.findIndex((x) => x.id === c.id) === i).map((c) => ({
      id: c.id, bought: Math.round(num(c.bought, 0, 0, 1e7)), cost: Math.round(num(c.cost, 0, 0, 1e10)), staff: validStaff(c.staff) || null,
      log: Array.isArray(c.log) ? c.log.filter((x) => x && fin(x.d) && fin(x.r) && fin(x.e)).slice(-30).map((x) => ({ d: x.d, r: Math.round(x.r), e: Math.round(x.e) })) : [],
    })) : [];
    d.regions = Array.isArray(raw.regions) ? raw.regions.filter((x, i, a) => typeof x === "string" && x.length < 20 && a.indexOf(x) === i).slice(0, 8) : [];
    const rd = raw.rd || {};
    d.rd = { done: Array.isArray(rd.done) ? rd.done.filter((x) => RD.some((p) => p.id === x)) : [], cur: RD.some((p) => p.id === rd.cur) ? rd.cur : null, left: num(rd.left, 0, 0, 1000) };
    d.events = Array.isArray(raw.events) ? raw.events.filter((e) => e && typeof e.kind === "string" && typeof e.id === "string").slice(0, 4).map((e) => ({ id: e.id.slice(0, 20), kind: e.kind.slice(0, 16), d: Math.round(num(e.d, 0)), exp: Math.round(num(e.exp, 0)), data: e.data && typeof e.data === "object" ? JSON.parse(JSON.stringify(e.data)) : {} })) : [];
    d.mods = Array.isArray(raw.mods) ? raw.mods.filter((m) => m && typeof m.k === "string" && fin(m.v) && fin(m.until)).slice(0, 30).map((m) => ({ k: m.k.slice(0, 10), v: clamp(m.v, -1, 1), until: m.until, scope: typeof m.scope === "string" ? m.scope.slice(0, 40) : "all", why: str(m.why, "", 60) })) : [];
    d.hist = Array.isArray(raw.hist) ? raw.hist.filter((x) => x && fin(x.d)).slice(-90).map((x) => { const o = { d: x.d }; ["rev", "opex", "sp", "ep", "noi", "val", "co"].forEach((k) => { o[k] = Math.round(num(x[k], 0)); }); o.div = x.div && typeof x.div === "object" ? x.div : {}; return o; }) : [];
    d.reports = Array.isArray(raw.reports) ? raw.reports.filter((x) => x && fin(x.m)).slice(-12) : [];
    d.news = Array.isArray(raw.news) ? raw.news.filter((x) => x && typeof x.t === "string").slice(-40).map((x) => ({ d: Math.round(num(x.d, 0)), t: x.t.slice(0, 160), k: str(x.k, "", 12) })) : [];
    d.former = Array.isArray(raw.former) ? raw.former.filter((x) => x && typeof x.name === "string").slice(-12).map((x) => ({ name: x.name.slice(0, 40), role: ROLES[x.role] ? x.role : "ceo", d: Math.round(num(x.d, 0)), why: str(x.why, "", 40) })) : [];
    const st = raw.stats || {};
    Object.keys(d.stats).forEach((k) => { d.stats[k] = Math.round(num(st[k], 0, 0)); });
    return d;
  }
  LC.Storage.addSection({ key: "corp", def: defState, validate: validState });

  const C = () => S().corp;
  const founded = () => !!(S().corp && C().founded);
  const office = () => OFFICES[C().tier];
  const seats = () => office().seats;
  const execOf = (role) => C().execs.find((e) => e.role === role) || null;
  const findExec = (id) => C().execs.find((e) => e.id === id) || null;
  const comp = (id) => COMPANIES.find((c) => c.id === id);
  function news(t, k) { const c = C(); c.news.push({ d: day(), t, k: k || "" }); if (c.news.length > 40) c.news.shift(); }

  /* ---------- People ---------- */
  function fullName(p) { return p.first + " " + p.last; }
  function roleTitle(p) { return TITLES[p.title || 0] + ROLES[p.role].short; }
  /** The role-weighted ability, 0..100. */
  function score(p) {
    const R = ROLES[p.role], s = p.sk;
    let v = p.role === "ceo" ? 0.6 * s.lead + 0.4 * ((s.fin + s.ops + s.mkt + s.sales) / 4) : 0.62 * s[R.key] + 0.22 * s[R.sec] + 0.16 * s.lead;
    v += Math.min(10, (p.exp || 0) * 0.25) + (p.title || 0) * 3;
    return clamp(v, 0, 100);
  }
  const trait = (p, key) => p.traits.reduce((s, t) => s + (TRAITS[t][key] || 0), 0);
  const traitMul = (p, key) => p.traits.reduce((s, t) => s * (TRAITS[t][key] || 1), 1);
  /** Bigger companies pay their executives more: 1.0 for a few small businesses, about 1.4 at $30k revenue a day. */
  let sizeKey = "", sizeVal = 1;
  function sizeFactor() {
    const hs = S().holdings ? S().holdings.assets : [], c = C(), key = day() + "|" + hs.length + "|" + (c ? c.cos.length : 0);
    if (key === sizeKey) return sizeVal;
    let rev = 0;
    hs.forEach((a) => { const t = H().TYPES[a.type]; if (t.kind === "business") rev += ((t.rev[0] + t.rev[1]) / 2) * ((t.placeSet[a.place] || {}).traffic || 1); else rev += H().rentIn(a) / 30 + (a.type === "str" ? (a.nightly || 0) * 0.5 : 0); });
    if (c) c.cos.forEach((co) => { rev += comp(co.id).rev; });
    sizeKey = key; sizeVal = clamp(0.8 + Math.sqrt(rev / 10000) * 0.35, 1, 2.6);
    return sizeVal;
  }
  /** What this person would ask for on the open market, per city day. */
  function marketPay(p) {
    const R = ROLES[p.role], sc = score(p);
    return Math.round((R.base * (0.4 + Math.pow(sc / 100, 1.6) * 1.15) * (1 + trait(p, "pay")) * sizeFactor()) / 10) * 10;
  }
  /** How strongly this executive acts today: 0 (useless) to about 1.2 (exceptional). */
  function power(p, opts) {
    const mor = opts && opts.mor != null ? opts.mor : p.mor;
    let k = clamp((score(p) - 25) / 70, 0, 1.15) * (0.55 + 0.45 * mor / 100) * (1 + trait(p, "pow"));
    if (p.boostUntil && p.boostUntil >= day()) k *= 1 + (p.boost || 0) / 100;
    return Math.max(0, k);
  }
  function stars(p) {
    const avg = p.perf && p.perf.length ? p.perf.reduce((s, v) => s + v, 0) / p.perf.length : power(p) * 100;
    return avg >= 78 ? 5 : avg >= 62 ? 4 : avg >= 46 ? 3 : avg >= 30 ? 2 : 1;
  }
  function strengths(p) {
    const ks = Object.keys(SKILLS).sort((a, b) => p.sk[b] - p.sk[a]);
    const good = ks.slice(0, 2).map((k) => SKILLS[k] + " " + Math.round(p.sk[k])).concat(p.traits.map((t) => TRAITS[t].good).filter(Boolean));
    const bad = [SKILLS[ks[ks.length - 1]] + " " + Math.round(p.sk[ks[ks.length - 1]])].concat(p.traits.map((t) => TRAITS[t].bad).filter(Boolean));
    if (p.age >= 60) bad.push("Close to retirement: learns slowly");
    if (p.exp < 6) bad.push("Little experience");
    return { good, bad };
  }

  function genPerson(role, r, quality) {
    const R = ROLES[role], c = C();
    const age = 27 + Math.floor(r() * 36);
    const exp = clamp(Math.round((age - 24) * (0.5 + r() * 0.5)), 1, 40);
    const sk = {};
    Object.keys(SKILLS).forEach((k) => { sk[k] = Math.round(22 + r() * 52); });
    const top = clamp(Math.round(36 + r() * 46 + exp * 0.35 + quality), 30, 97);
    sk[R.key] = top;
    sk[R.sec] = clamp(Math.round(sk[R.sec] * 0.6 + top * 0.35 + r() * 12), 20, 95);
    if (role !== "ceo") sk.lead = clamp(Math.round(sk.lead * 0.7 + r() * 25 + quality * 0.5), 15, 92);
    else { sk.lead = top; ["fin", "ops", "mkt", "sales"].forEach((k) => { sk[k] = clamp(Math.round(sk[k] + 8 + quality * 0.5), 20, 92); }); }
    const keys = Object.keys(TRAITS), traits = [];
    const nt = r() < 0.35 ? 1 : 2;
    while (traits.length < nt) { const t = pick(r, keys); if (!traits.includes(t) && !(traits.includes("volatile") && t === "steady") && !(traits.includes("steady") && t === "volatile") && !(traits.includes("visionary") && t === "frugal") && !(traits.includes("frugal") && t === "visionary")) traits.push(t); }
    const p = {
      id: "x" + (c.seq++).toString(36), role, first: pick(r, FIRST), last: pick(r, LAST), age, exp, sk,
      pot: clamp(top + (age < 35 ? 8 + r() * 12 : age < 50 ? 3 + r() * 8 : r() * 4), top, 99),
      av: { skin: Math.floor(r() * 6), hair: Math.floor(r() * 7), style: Math.floor(r() * 6), suit: Math.floor(r() * 7), glasses: r() < 0.3, bg: Math.floor(r() * 6) },
      bg: pick(r, BG[role]).replace("{f}", pick(r, FIRMS)) + ". " + exp + " years of experience.",
      traits, salary: 0, sign: 0, hired: 0, mor: 70, title: 0, perf: [], stars: 0, trained: -99, raised: 0, paid: 0, rev: 0, boost: 0, boostUntil: 0,
    };
    p.salary = Math.round(marketPay(p) * (0.95 + r() * 0.15) / 10) * 10;
    p.sign = Math.round((p.salary * (10 + r() * 20) * (1 + trait(p, "sign"))) / 50) * 50;
    return validPerson(p);
  }
  /** Three candidates per role. The pool refreshes every 15 city days (or sooner through a headhunter). */
  function refreshPool(seed) {
    const c = C();
    c.poolSeed = seed >>> 0; c.poolDay = day();
    const r = rng(c.poolSeed), quality = c.tier * 3 + (c.brand - 30) / 6;
    c.pool = [];
    ROLE_ORDER.forEach((role) => { for (let i = 0; i < 3; i++) c.pool.push(genPerson(role, r, quality)); });
  }
  function ensurePool() { const c = C(); if (!c.pool.length || day() - c.poolDay >= 15) refreshPool((day() * 2654435761 + c.seq * 97) >>> 0); }
  const headhunterFee = () => 2000 + C().tier * 1500;
  function headhunt() {
    if (!founded()) return { ok: false, reason: "Found your company first." };
    const fee = headhunterFee();
    if (!LC.Economy.spend(fee, "Headhunter fee", "payroll")) return { ok: false, reason: "You need " + U.fmt(fee) + " in your wallet." };
    refreshPool((Date.now() ^ (C().seq * 7919)) >>> 0); LC.Storage.save();
    return { ok: true, cost: fee };
  }

  /* ---------- Founding, offices, regions ---------- */
  function canFound() {
    const nw = LC.Economy.netWorth(), n = S().holdings ? S().holdings.assets.length : 0;
    if (founded()) return { ok: false, reason: "Already founded." };
    if (n < FOUND_ASSETS) return { ok: false, reason: "Own at least " + FOUND_ASSETS + (FOUND_ASSETS === 1 ? " business or property" : " businesses or properties") + " (" + n + " now).", nw, n };
    if (nw < FOUND_NW) return { ok: false, reason: "Reach " + U.fmt(FOUND_NW) + " net worth (" + U.fmt(Math.round(nw)) + " now).", nw, n };
    if (LC.state.wallet.balance < FOUND_FEE) return { ok: false, reason: "The founding fee is " + U.fmt(FOUND_FEE) + ".", nw, n };
    return { ok: true, nw, n };
  }
  function found(name) {
    const can = canFound(); if (!can.ok) return can;
    name = String(name || "").replace(/[<>]/g, "").trim().slice(0, 32) || "Lucky City Holdings Co.";
    if (!LC.Economy.spend(FOUND_FEE, "Founded " + name, "upkeep")) return { ok: false, reason: "Not enough cash." };
    const c = C(); c.founded = day(); c.name = name; c.tier = 0; c.brand = 30;
    syncStaff(); refreshPool((day() * 2654435761 + 12345) >>> 0);
    news(name + " is incorporated. Welcome to the boardroom.", "milestone");
    LC.Storage.save(); LC.bus.emit("corp:changed", { kind: "found" });
    return { ok: true };
  }
  function upgradeCost(tier) { return OFFICES[tier].price - OFFICES[C().tier].price; }
  function upgradeOffice() {
    const c = C(), nx = c.tier + 1;
    if (!founded() || nx >= OFFICES.length) return { ok: false, reason: "Nothing to upgrade." };
    const cost = upgradeCost(nx);
    if (!LC.Economy.spend(cost, "Moved into " + OFFICES[nx].name, "businesses")) return { ok: false, reason: "You need " + U.fmt(cost) + " in your wallet." };
    c.tier = nx; c.brand = clamp(c.brand + OFFICES[nx].brand - OFFICES[nx - 1].brand, 0, 100);
    news("Moved into the " + OFFICES[nx].name + " (" + OFFICES[nx].place + ").", "milestone");
    LC.Storage.save(); LC.bus.emit("corp:changed", { kind: "office" });
    return { ok: true, cost };
  }
  const officeValue = () => Math.round(OFFICES[C().tier].price * 0.8);
  function openRegion(area) {
    const c = C(), A = H().AREAS;
    if (!founded() || !A[area]) return { ok: false, reason: "Unknown market." };
    if (c.regions.includes(area)) return { ok: false, reason: "Already open." };
    if (c.regions.length >= office().regions) return { ok: false, reason: office().regions ? "Your office supports " + office().regions + " regional office" + (office().regions > 1 ? "s" : "") + ". Upgrade for more." : "Move to an Office Floor or bigger to open regional offices." };
    if (!LC.Economy.spend(REGION_PRICE, "Regional office: " + A[area].name, "businesses")) return { ok: false, reason: "You need " + U.fmt(REGION_PRICE) + "." };
    c.regions.push(area); news("Opened a regional office in " + A[area].name + ".", "growth");
    LC.Storage.save(); LC.bus.emit("corp:changed", { kind: "region" });
    return { ok: true };
  }

  /* ---------- Hiring and managing executives ---------- */
  function hire(id) {
    const c = C(), p = c.pool.find((x) => x.id === id);
    if (!founded()) return { ok: false, reason: "Found your company first." };
    if (!p) return { ok: false, reason: "That candidate is no longer available." };
    if (execOf(p.role)) return { ok: false, reason: "You already have a " + ROLES[p.role].short + ". Replace them first." };
    if (c.execs.length >= seats()) return { ok: false, reason: "No free seats in the " + office().name + ". Upgrade your office for more." };
    if (p.sign && !LC.Economy.spend(p.sign, "Signing bonus: " + fullName(p), "payroll")) return { ok: false, reason: "The signing bonus is " + U.fmt(p.sign) + "." };
    c.pool = c.pool.filter((x) => x !== p);
    p.hired = day(); p.mor = 74; p.raised = day(); p.paid = p.sign;
    c.execs.push(p); c.stats.hired++; c.stats.paid += p.sign;
    news("Hired " + fullName(p) + " as " + ROLES[p.role].name + ".", "people");
    LC.Storage.save(); LC.bus.emit("corp:changed", { kind: "hire" });
    return { ok: true, exec: p };
  }
  const severance = (p) => p.salary * 14;
  function leave(p, why) {
    const c = C();
    c.execs = c.execs.filter((x) => x !== p);
    c.former.push({ name: fullName(p), role: p.role, d: day(), why }); if (c.former.length > 12) c.former.shift();
    c.events = c.events.filter((e) => !(e.data && e.data.exec === p.id));
  }
  function fire(id) {
    const c = C(), p = findExec(id);
    if (!p) return { ok: false, reason: "Not on the team." };
    const sev = severance(p);
    if (!LC.Economy.spend(sev, "Severance: " + fullName(p), "payroll")) c.owed += sev;
    c.stats.paid += sev; c.stats.fired++;
    leave(p, "Let go");
    c.execs.forEach((e) => { e.mor = clamp(e.mor - 4, 0, 100); });
    c.brand = clamp(c.brand - 1, 0, 100);
    news("Let " + fullName(p) + " go (" + U.fmt(sev) + " severance).", "people");
    LC.Storage.save(); LC.bus.emit("corp:changed", { kind: "fire" });
    return { ok: true, cost: sev };
  }
  function giveRaise(id, pct) {
    const p = findExec(id); if (!p) return { ok: false };
    pct = clamp(pct, 0.02, 0.3);
    p.salary = Math.round(p.salary * (1 + pct) / 10) * 10; p.mor = clamp(p.mor + pct * 110, 0, 100); p.raised = day();
    news(fullName(p) + " got a " + Math.round(pct * 100) + "% raise.", "people");
    LC.Storage.save(); return { ok: true };
  }
  function giveBonus(id, days) {
    const p = findExec(id); if (!p) return { ok: false };
    const amt = p.salary * days;
    if (!LC.Economy.spend(amt, "Bonus: " + fullName(p), "payroll")) return { ok: false, reason: "You need " + U.fmt(amt) + "." };
    p.mor = clamp(p.mor + days * 0.6, 0, 100); p.paid += amt; C().stats.paid += amt;
    LC.Storage.save(); return { ok: true, cost: amt };
  }
  const trainCost = (p) => p.salary * 12;
  function train(id) {
    const p = findExec(id); if (!p) return { ok: false };
    if (day() - p.trained < 20) return { ok: false, reason: "Back from training on day " + (p.trained + 20) + "." };
    const cost = trainCost(p);
    if (!LC.Economy.spend(cost, "Executive training: " + fullName(p), "payroll")) return { ok: false, reason: "You need " + U.fmt(cost) + "." };
    const k = ROLES[p.role].key;
    p.sk[k] = Math.min(Math.max(p.pot, p.sk[k]) + 2, p.sk[k] + 3); p.sk.lead = Math.min(99, p.sk.lead + 1);
    p.mor = clamp(p.mor + 6, 0, 100); p.trained = day(); p.paid += cost; C().stats.paid += cost;
    LC.Storage.save(); return { ok: true, cost };
  }
  /** A performance review every 30 city days: stars come from the recent daily performance. */
  function canReview(p) { return day() - Math.max(p.hired, p.rev || 0) >= 30; }
  function review(id, action) {
    const p = findExec(id); if (!p) return { ok: false };
    if (!canReview(p)) return { ok: false, reason: "The next review is on day " + (Math.max(p.hired, p.rev) + 30) + "." };
    const st = stars(p); p.stars = st; p.rev = day();
    if (action === "promote") {
      if (st < 4 || p.title >= 2) return { ok: false, reason: st < 4 ? "Promotions need a 4★ review." : "Already at the top title." };
      p.title++; p.salary = Math.round(p.salary * 1.12 / 10) * 10; p.mor = clamp(p.mor + 15, 0, 100);
      news(fullName(p) + " was promoted to " + roleTitle(p) + ".", "people");
    } else if (action === "warn") { p.mor = clamp(p.mor - 8, 0, 100); p.boost = 6; p.boostUntil = day() + 10; }
    else p.mor = clamp(p.mor + (st >= 4 ? 4 : 0), 0, 100);
    LC.Storage.save(); return { ok: true, stars: st };
  }

  /* ---------- Staff ---------- */
  function defStaff(kind) { const r = {}; (STAFF[kind] || []).forEach((x) => { r[x.id] = x.n; }); return { r, w: 1, tr: 0, sat: 70, hire: 0 }; }
  function syncStaff() {
    const c = C(), live = {};
    (S().holdings ? S().holdings.assets : []).forEach((a) => { if (STAFF[a.type] && STAFF[a.type].length) { live[a.uid] = 1; if (!c.staff[a.uid]) c.staff[a.uid] = defStaff(a.type); } });
    Object.keys(c.staff).forEach((k) => { if (!live[k]) delete c.staff[k]; });
    c.cos.forEach((co) => { if (!co.staff) co.staff = defStaff(comp(co.id).kind); });
  }
  const baseWages = (kind) => (STAFF[kind] || []).reduce((s, x) => s + x.n * x.wage, 0);
  function headcount(st) { return Object.keys(st.r).reduce((s, k) => s + st.r[k], 0); }
  /** Staffing ratio 0..~1.3 weighted by how much each role matters. */
  function coverage(kind, st) {
    const roles = STAFF[kind] || []; if (!roles.length) return 1;
    let w = 0, s = 0;
    roles.forEach((x) => { const v = (st.r[x.id] || 0) / x.n; s += Math.min(v, 1.3) * x.imp; w += x.imp; });
    return s / w;
  }
  /** What a staff plan does to sales and costs. Defaults give exactly { rev: 1, wages: base }. */
  function staffFx(kind, st, B) {
    const roles = STAFF[kind] || []; if (!roles.length) return { rev: 1, wages: 0, base: 0, cov: 1, q: 1 };
    const cov = coverage(kind, st);
    // short-staffed: sales fall faster than headcount; a little extra help adds at most 3%
    const covF = cov < 1 ? Math.pow(cov, 1.25) : 1 + Math.min(0.03, (cov - 1) * 0.12);
    const q = 1 + 0.08 * st.tr / 100 + 0.1 * (st.sat - 70) / 100 + (B ? B.prod : 0);
    let wages = 0; roles.forEach((x) => { wages += (st.r[x.id] || 0) * x.wage; });
    wages *= st.w * (1 + (B ? B.auto : 0));
    return { rev: covF * q, wages, base: baseWages(kind), cov, q };
  }
  function staffOf(a) { const c = C(); return c && c.staff[a.uid] ? c.staff[a.uid] : null; }
  function setStaff(uid, role, n) {
    const c = C(), st = c.staff[uid] || (c.cos.find((x) => x.id === uid) || {}).staff; if (!st) return { ok: false };
    const kind = H().find(uid) ? H().find(uid).type : comp(uid).kind;
    const R = (STAFF[kind] || []).find((x) => x.id === role); if (!R) return { ok: false };
    n = clamp(Math.round(n), 0, R.n * 3);
    const add = n - (st.r[role] || 0);
    if (add > 0) {
      // hiring costs one day's wage per new hire (recruiting and onboarding)
      const fee = Math.round(add * R.wage * st.w);
      if (!LC.Economy.spend(fee, "Hiring " + add + " " + R.name.toLowerCase(), "payroll")) return { ok: false, reason: "Hiring costs " + U.fmt(fee) + "." };
      st.tr = Math.max(0, st.tr - add * 100 / Math.max(1, headcount(st) + add) * 0.5); // new hires dilute training
    } else if (add < 0) st.sat = clamp(st.sat + add * 2, 0, 100); // layoffs worry the rest
    st.r[role] = n; LC.Storage.save(); LC.bus.emit("corp:changed", { kind: "staff", uid });
    return { ok: true };
  }
  function setWage(uid, w) {
    const c = C(), st = c.staff[uid] || (c.cos.find((x) => x.id === uid) || {}).staff; if (!st) return { ok: false };
    const old = st.w; st.w = clamp(Math.round(w * 100) / 100, 0.8, 1.4);
    if (st.w < old) st.sat = clamp(st.sat - (old - st.w) * 60, 0, 100);
    LC.Storage.save(); return { ok: true };
  }
  const trainStaffCost = (kind, st) => Math.round(baseWages(kind) * 2.5 * (1 - (B0().trainEff || 0) * 0.3));
  function trainStaff(uid) {
    const c = C(), co = c.cos.find((x) => x.id === uid), st = c.staff[uid] || (co || {}).staff; if (!st) return { ok: false };
    const kind = co ? comp(uid).kind : H().find(uid).type;
    if (st.tr >= 95) return { ok: false, reason: "Already fully trained." };
    const cost = trainStaffCost(kind, st);
    if (!LC.Economy.spend(cost, "Staff training", "payroll")) return { ok: false, reason: "Training costs " + U.fmt(cost) + "." };
    st.tr = clamp(st.tr + 35 * (1 + (B0().trainEff || 0)), 0, 100); st.sat = clamp(st.sat + 4, 0, 100);
    LC.Storage.save(); return { ok: true, cost };
  }
  /** Promote a top performer into a lead role: a small raise and happier staff. */
  function promoteStaff(uid) {
    const c = C(), co = c.cos.find((x) => x.id === uid), st = c.staff[uid] || (co || {}).staff; if (!st) return { ok: false };
    const kind = co ? comp(uid).kind : H().find(uid).type, roles = STAFF[kind];
    const low = roles[0], top = roles[roles.length - 1];
    if ((st.r[low.id] || 0) < 1) return { ok: false, reason: "No " + low.name.toLowerCase() + " to promote." };
    const cost = top.wage * 5;
    if (!LC.Economy.spend(cost, "Staff promotion", "payroll")) return { ok: false, reason: "A promotion costs " + U.fmt(cost) + "." };
    st.r[low.id]--; st.r[top.id] = (st.r[top.id] || 0) + 1; st.sat = clamp(st.sat + 6, 0, 100); st.tr = clamp(st.tr + 3, 0, 100);
    LC.Storage.save(); return { ok: true, cost };
  }

  /* ---------- Bonuses: everything that changes the numbers, gathered once per call ---------- */
  let cacheB = null, cacheKey = "", override = null;
  function B0() { return override || bonus(); }
  function bonus(execs) {
    const c = C();
    const list = execs || (c ? c.execs : []);
    const key = execs ? null : day() + "|" + c.tier + "|" + c.brand.toFixed(1) + "|" + list.map((e) => e.id + e.mor.toFixed(1) + score(e).toFixed(1) + e.title + (e.boostUntil >= day() ? e.boost : 0)).join(",") + "|" + c.cos.map((x) => x.id).join() + "|" + c.regions.join() + "|" + c.rd.done.join() + "|" + c.mods.length;
    if (key && key === cacheKey && cacheB) return cacheB;
    const B = { rev: 0, dem: 0, opex: 0, wear: 0, bkd: 0, prod: 0, auto: 0, sat: 0, turn: 1, trainEff: 0, rd: 0, rent: 0, pcost: 0, find: 0, stay: 0, app: 0, book: 0, brand: 0, deal: 0, team: 1, div: {}, regions: c ? c.regions.slice() : [], keepTrain: 0, ceo: 1 };
    if (!c || !c.founded) return B;
    const by = {}; list.forEach((e) => { by[e.role] = e; });
    const ceoK = by.ceo ? power(by.ceo) : 0, M = 1 + 0.3 * ceoK;
    B.ceo = M;
    const k = (r) => (by[r] ? power(by[r]) * (r === "ceo" ? 1 : M) : 0);
    B.rev += 0.025 * k("ceo") + 0.045 * k("cro") + 0.015 * k("cto");
    B.dem += 0.055 * k("cmo");
    B.opex -= 0.1 * k("cfo");
    B.wear -= 0.3 * k("coo"); B.bkd -= 0.3 * k("coo"); B.prod += 0.04 * k("coo");
    B.auto -= 0.1 * k("cto"); B.rd += 0.6 * k("cto");
    B.sat += 15 * k("hr"); B.turn *= 1 - 0.55 * k("hr"); B.trainEff += 0.5 * k("hr");
    B.rent += 0.02 * k("cro") + 0.025 * k("prop");
    B.pcost -= 0.2 * k("prop"); B.find += 0.5 * k("prop"); B.stay += 0.1 * k("prop"); B.app += 0.015 * k("prop"); B.book += 0.04 * k("prop") + 0.05 * k("cmo");
    B.brand += 0.03 * k("cmo") + 0.02 * k("ceo");
    list.forEach((e) => { B.brand += trait(e, "brand"); B.sat += trait(e, "sat"); B.rd += trait(e, "rd"); B.deal += trait(e, "deal"); B.team = Math.max(B.team, traitMul(e, "team")); });
    // the brand: 30 is neutral, 100 adds 5% demand
    B.dem += clamp((c.brand - 30) / 70 * 0.05, -0.03, 0.05);
    // acquired companies
    c.cos.forEach((co) => { const s = comp(co.id).syn; if (!s) return; addDiv(B, s.k, s.div || "all", s.v); if (s.dem) addDiv(B, "dem", "all", s.dem); if (s.auto) B.auto += s.auto; if (s.book) B.book += s.book; });
    // research
    c.rd.done.forEach((id) => { const p = RD.find((x) => x.id === id); Object.keys(p.fx).forEach((f) => { if (f === "brandNow") return; if (f === "keepTrain") B.keepTrain = 1; else B[f] += p.fx[f]; }); });
    // temporary event effects
    c.mods.forEach((m) => { if (m.until >= day()) addDiv(B, m.k, m.scope || "all", m.v); });
    B.auto = Math.max(-0.3, B.auto); B.opex = Math.max(-0.3, B.opex); B.pcost = Math.max(-0.35, B.pcost); B.wear = Math.max(-0.6, B.wear); B.bkd = Math.max(-0.7, B.bkd);
    if (key) { cacheB = B; cacheKey = key; }
    return B;
  }
  function addDiv(B, k, scope, v) {
    if (k === "brand") { B.brand += v; return; }
    if (k === "rd") { B.rd += v; return; }
    if (scope === "all" || !scope) { if (B[k] != null) B[k] += v; return; }
    B.div[scope] = B.div[scope] || {}; B.div[scope][k] = (B.div[scope][k] || 0) + v;
  }
  const dv = (B, scope, k) => (B.div[scope] && B.div[scope][k]) || 0;

  /** The hook for Holdings: how the company changes one asset today. Null when there is no company. */
  function effects(a) {
    if (!founded()) return null;
    const B = B0(), t = H().TYPES[a.type], div = TYPE_DIV[a.type], reg = B.regions.includes(a.place);
    if (t.kind === "business") {
      const st = staffOf(a), sf = st ? staffFx(a.type, st, B) : { rev: 1, wages: 0, base: 0 };
      const rev = (1 + B.rev + dv(B, div, "rev") + dv(B, a.uid, "rev") + (reg ? 0.03 : 0)) * (1 + B.dem + dv(B, div, "dem") + dv(B, a.uid, "dem")) * sf.rev;
      const nonWage = Math.max(0, t.fixed + upgSum(a, "fixed") - sf.base);
      const sched = schedCost(a);
      const opexK = B.opex + dv(B, div, "opex");
      const cost = (sf.wages - sf.base) + nonWage * opexK + sched * ((st ? st.w : 1) * (1 + B.auto) - 1);
      return { rev, cost, wear: 1 + B.wear, bkd: 1 + B.bkd, wages: sf.wages + sched * (st ? st.w : 1) * (1 + B.auto) };
    }
    return {
      rent: 1 + B.rent + dv(B, div, "rent"), cost: 1 + B.pcost + dv(B, div, "pcost") + B.opex * 0.3,
      find: 1 + B.find + (reg ? 0.15 : 0) + Math.max(0, -dv(B, div, "pcost")), stay: B.stay, app: B.app,
      book: 1 + B.book + B.dem * 0.5 + dv(B, "hospitality", "dem") * 0.5,
    };
  }
  function upgSum(a, key) { const t = H().TYPES[a.type]; return (t.upgrades || t.renos || []).filter((u) => a.ups.includes(u.id)).reduce((s, u) => s + (u[key] || 0), 0); }
  function schedCost(a) { const CT = LC.CityTime; return CT && a.sched && a.sched !== "std" ? CT.scheduleEffect(a.type, a.sched, (H().AREAS[a.place] || {}).night || 1).cost : 0; }

  /** Estimated change in the company's daily result if this executive (or candidate) were on the team. */
  function impactOf(p) {
    if (!founded() || !S().holdings) return { gain: 0, net: 0 };
    const c = C(), others = c.execs.filter((e) => e.role !== p.role && e !== p);
    const withP = others.concat([Object.assign({}, p, { mor: p.hired ? p.mor : 74 })]);
    const base = companyEstimate(others), w = companyEstimate(withP);
    const gain = Math.round(w - base);
    return { gain, net: gain - p.salary };
  }
  /** The company's estimated daily result with a given team, once staff morale has settled. Appreciation counts too. */
  function companyEstimate(execs) {
    const B = (override = bonus(execs)), c = C(), saved = [];
    let t = 0;
    try {
      staffSets().forEach((x) => { if (x.kind && x.st) { saved.push([x.st, x.st.sat]); x.st.sat = satTarget(x.kind, x.st, B); } });
      S().holdings.assets.forEach((a) => {
        if (H().building(a)) return;
        t += H().estimate(a).net;
        if (H().TYPES[a.type].kind === "property") t += a.value * B.app / 360;
      });
      c.cos.forEach((co) => { t += coEstimate(co).net; });
    } finally { override = null; saved.forEach(([st, v]) => { st.sat = v; }); }
    return t;
  }
  function staffSets() {
    const c = C();
    return Object.keys(c.staff).map((u) => ({ kind: H().find(u) && H().find(u).type, st: c.staff[u], uid: u })).concat(c.cos.map((co) => ({ kind: comp(co.id).kind, st: co.staff, uid: co.id })));
  }
  /** Where staff satisfaction settles: pay, executives, training and workload. */
  function satTarget(kind, st, B) {
    const cov = coverage(kind, st);
    return clamp(70 + (st.w - 1) * 120 + B.sat + st.tr * 0.06 - Math.max(0, 1 - cov) * 60 + (cov > 1.1 ? 3 : 0), 5, 100);
  }

  /* ---------- Acquired companies ---------- */
  function coPrice(def) { return Math.round(def.price * (1 - Math.min(0.1, B0().deal)) / 1000) * 1000; }
  function canAcquire(def) {
    const c = C();
    if (!founded()) return { ok: false, reason: "Found your company first." };
    if (c.cos.some((x) => x.id === def.id)) return { ok: false, reason: "Already yours." };
    if (c.tier < def.tier) return { ok: false, reason: "Needs a " + OFFICES[def.tier].name + "." };
    if (c.brand < def.brand) return { ok: false, reason: "Needs " + def.brand + " reputation (" + Math.round(c.brand) + " now)." };
    if (def.region && !c.regions.includes(def.region)) return { ok: false, reason: "Needs a regional office in " + H().AREAS[def.region].name + "." };
    return { ok: true };
  }
  function acquire(id) {
    const c = C(), def = comp(id); if (!def) return { ok: false };
    const can = canAcquire(def); if (!can.ok) return can;
    const price = coPrice(def);
    if (!LC.Economy.spend(price, "Acquired " + def.name, "businesses")) return { ok: false, reason: "You need " + U.fmt(price) + " in your wallet." };
    c.cos.push({ id, bought: day(), cost: price, staff: defStaff(def.kind), log: [] });
    c.stats.acquired++; c.brand = clamp(c.brand + 3, 0, 100);
    news("Acquired " + def.name + " for " + U.fmt(price) + ". Welcome to the " + DIVISIONS[def.div].name + " division.", "milestone");
    LC.Storage.save(); LC.bus.emit("corp:changed", { kind: "acquire", id });
    LC.bus.emit("corp:milestone", { kind: "acquire", name: def.name, price });
    return { ok: true, cost: price };
  }
  function coValue(co) {
    const recent = co.log.slice(-14), avg = recent.length ? recent.reduce((s, x) => s + x.r - x.e, 0) / recent.length : 0;
    return Math.round(Math.max(co.cost * 0.5, co.cost * 0.75 + Math.max(0, avg) * 60 * 0.35 + (recent.length ? 0 : co.cost * 0.1)));
  }
  function sellCompany(id, premium) {
    const c = C(), co = c.cos.find((x) => x.id === id); if (!co) return { ok: false };
    const v = Math.round(coValue(co) * (premium || 0.95));
    c.cos = c.cos.filter((x) => x !== co); c.stats.sold++;
    LC.Economy.credit(v, "Sold " + comp(id).name, "sales");
    news("Sold " + comp(id).name + " for " + U.fmt(v) + ".", "growth");
    LC.Storage.save(); LC.bus.emit("corp:changed", { kind: "sellco" });
    return { ok: true, value: v };
  }
  function coEstimate(co, rnd) {
    const def = comp(co.id), B = B0(), st = co.staff || defStaff(def.kind), sf = staffFx(def.kind, st, B);
    const noise = rnd ? 0.88 + rnd() * 0.24 : 1;
    const r = def.rev * noise * (1 + B.rev + dv(B, def.div, "rev")) * (1 + B.dem + dv(B, def.div, "dem")) * sf.rev;
    const e = def.other * (1 + B.opex + dv(B, def.div, "opex")) + sf.wages;
    return { rev: Math.round(r), exp: Math.round(e), net: Math.round(r - e), wages: Math.round(sf.wages) };
  }

  /* ---------- Research ---------- */
  function startRD(id) {
    const c = C(), p = RD.find((x) => x.id === id);
    if (!founded() || !p) return { ok: false };
    if (c.rd.cur) return { ok: false, reason: "Finish the current project first." };
    if (c.rd.done.includes(id)) return { ok: false, reason: "Already done." };
    if (c.tier < p.tier) return { ok: false, reason: "Needs a " + OFFICES[p.tier].name + "." };
    if (!LC.Economy.spend(p.cost, "R&D: " + p.name, "upkeep")) return { ok: false, reason: "You need " + U.fmt(p.cost) + "." };
    c.rd.cur = id; c.rd.left = p.days; news("Started R&D: " + p.name + ".", "growth");
    LC.Storage.save(); return { ok: true };
  }

  /* ---------- Corporate account ---------- */
  function collect() {
    const c = C(); if (!(c.till > 0)) return 0;
    const n = c.till; c.till = 0; LC.Economy.credit(n, "Corporate account", "income");
    LC.Storage.save(); LC.bus.emit("corp:changed", { kind: "collect" });
    return n;
  }
  /** Pay from the corporate account first, then the wallet; anything left becomes unpaid payroll. */
  function payOut(amount, label) {
    const c = C(); let left = Math.round(amount);
    if (left <= 0) return 0;
    if (c.till > 0) { const x = Math.min(c.till, left); c.till -= x; left -= x; }
    if (left > 0 && LC.Economy.spend(left, label, "payroll")) left = 0;
    else if (left > 0 && S().wallet.balance > 0) { const x = S().wallet.balance; LC.Economy.spend(x, label, "payroll"); left -= x; }
    return left;
  }
  const execPayroll = () => C().execs.reduce((s, e) => s + e.salary, 0);
  const overhead = () => office().daily + C().regions.length * REGION_DAILY;

  /* ---------- Events: choices with real consequences ---------- */
  const EV = {
    raise: {
      make(c, r) { const e = c.execs.filter((x) => x.mor < 72 || x.salary < marketPay(x) * 0.96).sort((a, b) => a.mor - b.mor)[0]; if (!e) return null; return { exec: e.id, pct: Math.round(6 + r() * 9) }; },
      title: (ev, e) => fullName(e) + " asks for a raise",
      text: (ev, e) => "Your " + ROLES[e.role].short + " has been comparing offers. They ask for " + ev.data.pct + "% more: " + U.fmt(Math.round(e.salary * ev.data.pct / 100)) + " a day. Market rate for them is " + U.fmt(marketPay(e)) + ".",
      choices: (ev, e) => [{ id: "yes", label: "Give " + ev.data.pct + "%", tone: "gold" }, { id: "half", label: "Offer " + Math.round(ev.data.pct / 2) + "%" }, { id: "no", label: "Say no" }],
      apply(ev, ch, e, r) {
        if (ch === "yes") { giveRaise(e.id, ev.data.pct / 100); e.mor = clamp(e.mor + 6, 0, 100); return "Accepted. Morale is up."; }
        if (ch === "half") { if (r() < 0.6) { giveRaise(e.id, ev.data.pct / 200); return fullName(e) + " accepted the compromise."; } e.mor = clamp(e.mor - 10, 0, 100); return fullName(e) + " was disappointed. Morale fell."; }
        e.mor = clamp(e.mor - 16 * (e.traits.includes("ambitious") ? 1.5 : 1), 0, 100); return "Refused. Morale took a hit.";
      },
    },
    offer: {
      make(c) { const e = c.execs.filter((x) => score(x) > 55 && day() - x.hired > 12).sort((a, b) => traitMul(b, "poach") - traitMul(a, "poach"))[0]; if (!e) return null; return { exec: e.id, firm: FIRMS[(e.id.charCodeAt(1) + day()) % FIRMS.length] }; },
      title: (ev, e) => "A rival is courting " + fullName(e),
      text: (ev, e) => ev.data.firm + " offered your " + ROLES[e.role].short + " a 25% bigger salary. If you do nothing they will probably leave.",
      choices: (ev, e) => [{ id: "match", label: "Match it (+25%)", tone: "gold" }, { id: "bonus", label: "Retention bonus " + U.fmt(e.salary * 20) }, { id: "go", label: "Let them go" }],
      apply(ev, ch, e, r) {
        if (ch === "match") { giveRaise(e.id, 0.25); e.mor = clamp(e.mor + 6, 0, 100); return fullName(e) + " is staying."; }
        if (ch === "bonus") { const g = giveBonus(e.id, 20); if (g.ok && r() < 0.75 * (e.traits.includes("loyal") ? 1.3 : 1)) return "The bonus worked. " + fullName(e) + " is staying."; if (!g.ok) { leave(e, "Joined " + ev.data.firm); C().stats.quit++; return "You couldn't pay the bonus. " + fullName(e) + " left."; } leave(e, "Joined " + ev.data.firm); C().stats.quit++; return "They took the bonus into account but left anyway."; }
        leave(e, "Joined " + ev.data.firm); C().stats.quit++; return fullName(e) + " joined " + ev.data.firm + ".";
      },
    },
    promo: {
      make(c) { const e = c.execs.find((x) => x.title < 2 && day() - x.hired > 35 && stars(x) >= 3 && (x.traits.includes("ambitious") || stars(x) >= 4)); if (!e) return null; return { exec: e.id }; },
      title: (ev, e) => fullName(e) + " wants a promotion",
      text: (ev, e) => "They want the title " + TITLES[e.title + 1] + ROLES[e.role].short + " (+12% salary). Promoted executives perform about 3 points better and stay happier.",
      choices: () => [{ id: "yes", label: "Promote", tone: "gold" }, { id: "no", label: "Not yet" }],
      apply(ev, ch, e) {
        if (ch === "yes") { e.title++; e.salary = Math.round(e.salary * 1.12 / 10) * 10; e.mor = clamp(e.mor + 15, 0, 100); return fullName(e) + " is now " + roleTitle(e) + "."; }
        e.mor = clamp(e.mor - 10, 0, 100); return "Morale fell.";
      },
    },
    surge: {
      make(c, r) { const list = S().holdings.assets.filter((a) => STAFF[a.type] && STAFF[a.type].length && !H().building(a) && !a.broken); if (!list.length) return null; const a = pick(r, list); return { uid: a.uid, cost: Math.round(baseWages(a.type) * 0.3 * 5) }; },
      title: (ev) => "Rush of customers at " + H().title(H().find(ev.data.uid)),
      text: (ev) => "A festival nearby is bringing crowds for the next five days. Temporary staff would let you serve them all (+20% sales).",
      choices: (ev) => [{ id: "temp", label: "Hire temps " + U.fmt(ev.data.cost), tone: "gold" }, { id: "push", label: "Ask staff to cover" }, { id: "skip", label: "Do nothing" }],
      apply(ev, ch) {
        const c = C(), st = c.staff[ev.data.uid];
        if (ch === "temp") { if (!LC.Economy.spend(ev.data.cost, "Temporary staff", "payroll")) return "You couldn't afford the temps."; c.mods.push({ k: "rev", scope: ev.data.uid, v: 0.2, until: day() + 5, why: "Temporary staff for a rush" }); return "Temps hired: +20% sales for 5 days."; }
        if (ch === "push") { c.mods.push({ k: "rev", scope: ev.data.uid, v: 0.1, until: day() + 5, why: "Staff covering a rush" }); if (st) st.sat = clamp(st.sat - 12, 0, 100); return "+10% sales for 5 days, but the staff are tired."; }
        return "The crowds went elsewhere.";
      },
    },
    missed: {
      make(c) { const h = c.hist; if (h.length < 14) return null; const a = h.slice(-7).reduce((s, x) => s + x.noi, 0), b = h.slice(-14, -7).reduce((s, x) => s + x.noi, 0); if (!(b > 0 && a < b * 0.8)) return null; return { drop: Math.round((1 - a / b) * 100) }; },
      title: () => "The company missed its targets",
      text: (ev) => "Operating income fell " + ev.data.drop + "% compared with the week before. The board wants a response.",
      choices: () => [{ id: "restructure", label: "Restructure (" + U.fmt(restructureCost()) + ")", tone: "gold" }, { id: "pressure", label: "Pressure the executives" }, { id: "wait", label: "Ride it out" }],
      apply(ev, ch) {
        const c = C();
        if (ch === "restructure") { if (!LC.Economy.spend(restructureCost(), "Restructuring", "upkeep")) return "You couldn't fund the restructuring."; c.mods.push({ k: "opex", scope: "all", v: -0.04, until: day() + 30, why: "Restructuring" }); return "−4% operating costs for 30 days."; }
        if (ch === "pressure") { c.execs.forEach((e) => { e.mor = clamp(e.mor - 7, 0, 100); e.boost = 8; e.boostUntil = day() + 10; }); return "Executives work harder for 10 days (+8%), but morale fell."; }
        c.brand = clamp(c.brand - 1, 0, 100); return "Nothing changed. Reputation dipped slightly.";
      },
    },
    buyout: {
      make(c, r) { if (!c.cos.length) return null; const co = pick(r, c.cos); if (day() - co.bought < 20) return null; return { co: co.id, prem: Math.round(118 + r() * 27) }; },
      title: (ev) => "Offer to buy " + comp(ev.data.co).name,
      text: (ev) => { const co = C().cos.find((x) => x.id === ev.data.co); return "An investor offers " + U.fmt(Math.round(coValue(co) * ev.data.prem / 100)) + " (" + ev.data.prem + "% of its value). It earns about " + U.fmt(coEstimate(co).net) + " a day for you now."; },
      choices: () => [{ id: "sell", label: "Sell", tone: "gold" }, { id: "keep", label: "Keep it" }],
      apply(ev, ch) { if (ch === "sell") { const r = sellCompany(ev.data.co, ev.data.prem / 100); return r.ok ? "Sold for " + U.fmt(r.value) + "." : "The deal fell through."; } return "You kept it."; },
    },
    short: {
      make(c, r) { const ids = Object.keys(c.staff).filter((u) => H().find(u) && coverage(H().find(u).type, c.staff[u]) < 0.95); if (!ids.length) return null; const u = pick(r, ids); return { uid: u }; },
      title: (ev) => H().title(H().find(ev.data.uid)) + " is short-staffed",
      text: (ev) => { const a = H().find(ev.data.uid), st = C().staff[ev.data.uid]; return "Only " + Math.round(coverage(a.type, st) * 100) + "% of the usual team is on shift, so customers are waiting and sales are slipping. An agency can fill every gap today."; },
      choices: (ev) => [{ id: "agency", label: "Agency " + U.fmt(agencyCost(ev.data.uid)), tone: "gold" }, { id: "wage", label: "Raise wages 5%" }, { id: "wait", label: "Wait" }],
      apply(ev, ch) {
        const a = H().find(ev.data.uid), st = C().staff[ev.data.uid]; if (!a || !st) return "That business is gone.";
        if (ch === "agency") { const cost = agencyCost(ev.data.uid); if (!LC.Economy.spend(cost, "Staffing agency", "payroll")) return "You couldn't afford the agency."; STAFF[a.type].forEach((x) => { st.r[x.id] = Math.max(st.r[x.id] || 0, x.n); }); return "Fully staffed again."; }
        if (ch === "wage") { st.w = clamp(st.w + 0.05, 0.8, 1.4); st.hire += 1; return "Higher wages: satisfaction will rise and new staff will apply."; }
        return "The gaps remain.";
      },
    },
    wages: {
      make(c, r) { const ids = Object.keys(c.staff).filter((u) => H().find(u) && c.staff[u].sat < 62); if (!ids.length) return null; return { uid: pick(r, ids) }; },
      title: (ev) => "Staff at " + H().title(H().find(ev.data.uid)) + " want better pay",
      text: (ev) => "The team asks for 8% higher wages. Unhappy staff serve customers worse and quit more often.",
      choices: () => [{ id: "yes", label: "Agree (+8%)", tone: "gold" }, { id: "half", label: "Offer +4%" }, { id: "no", label: "Refuse" }],
      apply(ev, ch) {
        const st = C().staff[ev.data.uid]; if (!st) return "That business is gone.";
        if (ch === "yes") { st.w = clamp(st.w + 0.08, 0.8, 1.4); st.sat = clamp(st.sat + 14, 0, 100); return "Staff are happier."; }
        if (ch === "half") { st.w = clamp(st.w + 0.04, 0.8, 1.4); st.sat = clamp(st.sat + 5, 0, 100); return "A partial deal. Satisfaction rose a little."; }
        st.sat = clamp(st.sat - 12, 0, 100); return "Refused. Satisfaction fell.";
      },
    },
    pr: {
      make(c) { return { cost: Math.round(4000 + c.brand * 150 + c.tier * 3000) }; },
      title: () => "Sponsor the Lucky City Lantern Festival?",
      text: (ev) => "Your name on every banner for " + U.fmt(ev.data.cost) + ". Reputation raises demand everywhere and attracts better candidates.",
      choices: (ev) => [{ id: "yes", label: "Sponsor " + U.fmt(ev.data.cost), tone: "gold" }, { id: "no", label: "Pass" }],
      apply(ev, ch) { if (ch === "yes") { if (!LC.Economy.spend(ev.data.cost, "Festival sponsorship", "upkeep")) return "You couldn't afford it."; C().brand = clamp(C().brand + 5, 0, 100); return "Reputation +5."; } return "Maybe next year."; },
    },
    merger: {
      make(c) { if (c.tier < 3) return null; const def = COMPANIES.find((x) => !c.cos.some((y) => y.id === x.id) && x.tier <= c.tier && x.price >= 500000); if (!def) return null; return { co: def.id, price: Math.round(def.price * 0.85 / 1000) * 1000 }; },
      title: (ev) => comp(ev.data.co).name + " proposes a merger",
      text: (ev) => "Their owners want to join your company for " + U.fmt(ev.data.price) + " (15% below list). Their staff and customers come with them, and your reputation grows.",
      choices: (ev) => [{ id: "yes", label: "Merge " + U.fmt(ev.data.price), tone: "gold" }, { id: "no", label: "Decline" }],
      apply(ev, ch) {
        if (ch !== "yes") return "Declined.";
        const c = C(), def = comp(ev.data.co); if (c.cos.some((x) => x.id === def.id)) return "Already yours.";
        if (!LC.Economy.spend(ev.data.price, "Merger with " + def.name, "businesses")) return "You couldn't fund the merger.";
        c.cos.push({ id: def.id, bought: day(), cost: ev.data.price, staff: defStaff(def.kind), log: [] }); c.stats.acquired++; c.brand = clamp(c.brand + 6, 0, 100);
        news("Merged with " + def.name + ".", "milestone"); LC.bus.emit("corp:milestone", { kind: "merge", name: def.name, price: ev.data.price });
        return "Merger complete. Reputation +6.";
      },
    },
  };
  const restructureCost = () => Math.round(8000 + execPayroll() * 6);
  function agencyCost(uid) { const a = H().find(uid), st = C().staff[uid]; if (!a || !st) return 0; return Math.round(STAFF[a.type].reduce((s, x) => s + Math.max(0, x.n - (st.r[x.id] || 0)) * x.wage * 3, 0)); }
  function eventView(ev) {
    const K = EV[ev.kind]; if (!K) return null;
    const e = ev.data.exec ? findExec(ev.data.exec) : null;
    if (ev.data.exec && !e) return null;
    try { return { id: ev.id, kind: ev.kind, title: K.title(ev, e), text: K.text(ev, e), choices: K.choices(ev, e), exp: ev.exp, d: ev.d }; } catch (err) { return null; }
  }
  function decide(evId, choice, r) {
    const c = C(), ev = c.events.find((x) => x.id === evId); if (!ev) return { ok: false, reason: "That decision has passed." };
    const K = EV[ev.kind], e = ev.data.exec ? findExec(ev.data.exec) : null;
    c.events = c.events.filter((x) => x !== ev);
    if (!K || (ev.data.exec && !e)) { LC.Storage.save(); return { ok: false, reason: "That decision has passed." }; }
    const msg = K.apply(ev, choice, e, r || U.random);
    c.stats.events++; news(K.title(ev, e) + ": " + msg, "event");
    LC.Storage.save(); LC.bus.emit("corp:changed", { kind: "event" });
    return { ok: true, msg };
  }
  function makeEvent(r) {
    const c = C(), kinds = Object.keys(EV).filter((k) => !c.events.some((e) => e.kind === k));
    const weights = { raise: 3, offer: 1.5, promo: 1.5, surge: 2, missed: 2, buyout: 1, short: 2.5, wages: 2, pr: 1, merger: 0.6 };
    for (let tries = 0; tries < 4; tries++) {
      let tot = kinds.reduce((s, k) => s + weights[k], 0), x = r() * tot, k = kinds[0];
      for (const kk of kinds) { x -= weights[kk]; if (x <= 0) { k = kk; break; } }
      const data = EV[k].make(c, r);
      if (data) { const ev = { id: "e" + (c.seq++).toString(36), kind: k, d: day(), exp: day() + 5, data }; if (eventView(ev)) return ev; }
    }
    return null;
  }

  /* ---------- The city day ---------- */
  function dayRecord(d) {
    // read what the holdings did today (their own logs), never re-simulating them
    const out = { rev: 0, opex: 0, sp: 0, div: {} };
    (S().holdings ? S().holdings.assets : []).forEach((a) => {
      const L = a.log[a.log.length - 1]; if (!L || L.d !== d) return;
      const div = TYPE_DIV[a.type] || "retail";
      const t = H().TYPES[a.type];
      let w = 0;
      if (t.kind === "business" && !(a.ready && H().building(a))) { const fx = effects(a); w = fx ? fx.wages : 0; }
      out.rev += L.r; out.sp += w; out.opex += L.e - w;
      const D = out.div[div] = out.div[div] || { r: 0, e: 0 }; D.r += L.r; D.e += L.e;
    });
    return out;
  }
  function runDay(d, quiet, rnd) {
    if (!founded()) return;
    const c = C(), r = rnd || U.random;
    syncStaff();
    const B = bonus();
    const rec = dayRecord(d);
    // acquired companies trade into the corporate account
    let coNet = 0;
    c.cos.forEach((co) => {
      const def = comp(co.id), x = coEstimate(co, r);
      co.log.push({ d, r: x.rev, e: x.exp }); if (co.log.length > 30) co.log.shift();
      c.till += x.rev - x.exp; coNet += x.rev - x.exp;
      rec.rev += x.rev; rec.sp += x.wages; rec.opex += x.exp - x.wages;
      const D = rec.div[def.div] = rec.div[def.div] || { r: 0, e: 0 }; D.r += x.rev; D.e += x.exp;
    });
    // staff: satisfaction drifts toward what the job is worth to them; unhappy staff quit
    let quits = 0;
    staffSets().forEach(({ kind, st }) => {
      if (!kind || !st || !STAFF[kind]) return;
      const target = satTarget(kind, st, B);
      st.sat = clamp(st.sat + (target - st.sat) * 0.12, 0, 100);
      if (!B.keepTrain) st.tr = Math.max(0, st.tr - 0.15);
      if (st.sat < 60) {
        STAFF[kind].forEach((x) => { const n = st.r[x.id] || 0; for (let i = 0; i < n; i++) if (r() < (60 - st.sat) / 60 * 0.03 * B.turn) { st.r[x.id]--; quits++; } });
      }
      // better pay draws applicants back to the standard team size
      if (st.hire > 0 || st.w > 1.04) STAFF[kind].forEach((x) => { if ((st.r[x.id] || 0) < x.n && r() < 0.25 + (st.w - 1)) st.r[x.id]++; });
      st.hire = Math.max(0, st.hire - 0.2);
    });
    // payroll and office costs
    const ep = execPayroll(), oh = overhead();
    let due = ep + oh + c.owed; c.owed = 0;
    const left = payOut(due, "Executive payroll and offices");
    c.owed = left;
    c.execs.forEach((e) => { e.paid += e.salary; }); c.stats.paid += ep;
    // executives: morale, learning, performance, burnout and quitting
    const team = B.team;
    c.execs.slice().forEach((e) => {
      const ratio = e.salary / Math.max(1, marketPay(e));
      let target = 62 + (ratio - 1) * 110 + e.title * 4 + c.tier * 2 + (c.brand - 30) / 10 - (left > 0 ? 35 : 0) - traitMul(e, "grow") * (e.title < 2 && day() - e.raised > 60 ? 4 : 0);
      target = clamp(target, 0, 100);
      e.mor = clamp(e.mor + (target - e.mor) * 0.06 - trait(e, "burn"), 0, 100);
      const key = ROLES[e.role].key, ageK = e.age < 35 ? 1.3 : e.age > 58 ? 0.5 : 1;
      if (e.sk[key] < e.pot) e.sk[key] = Math.min(e.pot, e.sk[key] + 0.06 * traitMul(e, "grow") * ageK * team * (0.5 + e.mor / 100));
      if (e.sk.lead < 95) e.sk.lead += 0.01 * team;
      const noise = 0.18 * (1 + trait(e, "noise"));
      e.perf.push(Math.round(clamp(power(e) * 100 * (1 + (r() - 0.5) * 2 * noise), 0, 130))); if (e.perf.length > 30) e.perf.shift();
      if ((d - e.hired) % 360 === 0 && d > e.hired) e.age++;
      const quitP = e.mor < 30 ? (30 - e.mor) / 30 * 0.06 * traitMul(e, "quit") : 0;
      if (r() < quitP) { leave(e, "Resigned"); c.stats.quit++; news(fullName(e) + " resigned (morale " + Math.round(e.mor) + "%).", "people"); if (!quiet && LC.UI) LC.UI.toast(fullName(e) + " resigned. Morale was too low.", { title: c.name, icon: "briefcase", type: "error", ms: 5000 }); }
    });
    // reputation
    c.brand = clamp(c.brand + B.brand + (office().brand - c.brand) * 0.004 - (left > 0 ? 0.6 : 0), 0, 100);
    // research
    if (c.rd.cur) {
      c.rd.left -= 1 + B.rd;
      if (c.rd.left <= 0) { const p = RD.find((x) => x.id === c.rd.cur); c.rd.done.push(p.id); if (p.fx.brandNow) c.brand = clamp(c.brand + p.fx.brandNow, 0, 100); news("R&D complete: " + p.name + ". " + p.txt + ".", "milestone"); c.rd.cur = null; c.rd.left = 0; if (!quiet && LC.UI) LC.UI.toast(p.name + " is complete: " + p.txt + ".", { title: "R&D", icon: "spark", type: "gold", ms: 5000 }); }
    }
    c.mods = c.mods.filter((m) => m.until >= d);
    // events: old ones resolve with their last (do-nothing) choice; sometimes a new one arrives
    c.events.slice().forEach((ev) => { if (ev.exp < d) { const v = eventView(ev); decide(ev.id, v ? v.choices[v.choices.length - 1].id : "", r); } });
    if (!quiet && c.events.length < 3 && r() < 0.28) { const ev = makeEvent(r); if (ev) { c.events.push(ev); if (LC.UI) LC.UI.toast(eventView(ev).title, { title: c.name + " · decision needed", icon: "briefcase", ms: 5000 }); } }
    // books
    const noi = rec.rev - rec.opex - rec.sp - ep - oh;
    c.hist.push({ d, rev: Math.round(rec.rev), opex: Math.round(rec.opex), sp: Math.round(rec.sp), ep: Math.round(ep + oh), noi: Math.round(noi), val: Math.round(valuation()), co: Math.round(coNet), div: roundDiv(rec.div) });
    if (c.hist.length > 90) c.hist.shift();
    c.stats.revenue += Math.round(rec.rev);
    if (d % 30 === 0) monthlyReport(d);
    if (quits && !quiet && LC.UI) LC.UI.toast(U.plural(quits, "employee") + " quit today. Check staff satisfaction in Headquarters.", { title: c.name, icon: "users", ms: 4000 });
    if (left > 0 && !quiet && LC.UI) LC.UI.toast("Payroll is " + U.fmt(left) + " short. Executives are unhappy.", { title: c.name, icon: "briefcase", type: "error", ms: 5000 });
    LC.Storage.save();
    LC.bus.emit("corp:day", { d });
  }
  function roundDiv(div) { const o = {}; Object.keys(div).forEach((k) => { o[k] = { r: Math.round(div[k].r), e: Math.round(div[k].e) }; }); return o; }
  function monthlyReport(d) {
    const c = C(), h = c.hist.filter((x) => x.d > d - 30 && x.d <= d);
    if (!h.length) return;
    const sum = (k) => h.reduce((s, x) => s + x[k], 0);
    const rep = { m: Math.floor((d - 1) / 30), d, rev: sum("rev"), opex: sum("opex"), sp: sum("sp"), ep: sum("ep"), noi: sum("noi"), val: h[h.length - 1].val, execs: c.execs.length, brand: Math.round(c.brand) };
    c.reports.push(rep); if (c.reports.length > 12) c.reports.shift();
    news("Monthly report: revenue " + U.fmt(rep.rev) + ", operating income " + U.fmtSigned(rep.noi) + ".", "report");
  }

  /* ---------- Views over the books (never stored twice) ---------- */
  function finance(days) {
    const c = C(), h = c.hist.slice(-(days || 30));
    const sum = (k) => h.reduce((s, x) => s + x[k], 0);
    const rev = sum("rev"), opex = sum("opex"), sp = sum("sp"), ep = sum("ep"), noi = sum("noi");
    const prev = c.hist.slice(-(days || 30) * 2, -(days || 30));
    const prevRev = prev.reduce((s, x) => s + x.rev, 0);
    const divs = {};
    h.forEach((x) => Object.keys(x.div || {}).forEach((k) => { const D = divs[k] = divs[k] || { r: 0, e: 0 }; D.r += x.div[k].r; D.e += x.div[k].e; }));
    return { days: h.length, rev, opex, sp, ep, noi, margin: rev ? noi / rev : 0, growth: prev.length && prevRev ? rev / prevRev - 1 : null, divs, cash: cashReserves() };
  }
  function cashReserves() { const w = S().wallet, tills = S().holdings ? S().holdings.assets.reduce((s, a) => s + a.till, 0) : 0; return w.balance + w.vault + tills + C().till; }
  /** Book value plus goodwill: what a buyer might pay for the whole company. Display only: net worth never adds goodwill. */
  function valuation() {
    const c = C(), hs = S().holdings ? S().holdings.assets : [];
    const book = hs.reduce((s, a) => s + H().equity(a) + a.till, 0) + c.cos.reduce((s, co) => s + coValue(co), 0) + officeValue() + c.till - c.owed;
    const h = c.hist.slice(-30), noi = h.length ? h.reduce((s, x) => s + x.noi, 0) / h.length : 0;
    return Math.max(0, book + Math.max(0, noi) * 360 * (1.2 + c.brand / 60));
  }
  function divisionList() {
    const c = C(), hs = S().holdings ? S().holdings.assets : [], out = {};
    Object.keys(DIVISIONS).forEach((k) => { out[k] = { id: k, name: DIVISIONS[k].name, icon: DIVISIONS[k].icon, assets: [], cos: [] }; });
    hs.forEach((a) => { const k = TYPE_DIV[a.type]; if (out[k]) out[k].assets.push(a); });
    c.cos.forEach((co) => { out[comp(co.id).div].cos.push(co); });
    return Object.values(out).filter((x) => x.assets.length || x.cos.length);
  }
  function summary() {
    const c = C();
    return { founded: founded(), name: c.name, tier: c.tier, office: office(), seats: seats(), execs: c.execs.length, payroll: execPayroll(), overhead: overhead(), brand: c.brand, till: c.till, owed: c.owed, valuation: valuation(), cos: c.cos.length };
  }

  /* ---------- Net worth: the office, companies and the corporate account, counted once ---------- */
  LC.Economy.registerAsset({ id: "corp", label: "Corporation", value: () => (founded() ? officeValue() + C().cos.reduce((s, co) => s + coValue(co), 0) + C().till : 0), debt: () => (founded() ? C().owed : 0) });
  if (LC.Clock) LC.Clock.onDay((d, catching) => runDay(d, catching));

  if (LC.Progress) LC.Progress.addAchievements([
    { id: "corp_found", name: "Incorporated", desc: "Found your own company.", icon: "briefcase", cash: 0, xp: 300, check: () => founded() },
    { id: "corp_exec", name: "The C-Suite", desc: "Hire your first executive.", icon: "users", cash: 0, xp: 300, check: () => S().corp.stats.hired >= 1 },
    { id: "corp_full", name: "Full Boardroom", desc: "Fill all eight executive roles at once.", icon: "crown", cash: 0, xp: 1500, check: () => S().corp.execs.length >= 8 },
    { id: "corp_acq", name: "Dealmaker", desc: "Acquire a company.", icon: "coins", cash: 0, xp: 800, check: () => S().corp.stats.acquired >= 1 },
    { id: "corp_tower", name: "Skyline", desc: "Move into the Headquarters Tower.", icon: "building", cash: 0, xp: 2500, check: () => S().corp.tier >= 4 },
  ]);

  const Corp = (LC.Corp = {
    OFFICES, ROLES, ROLE_ORDER, SKILLS, TRAITS, TITLES, STAFF, DIVISIONS, TYPE_DIV, COMPANIES, RD, REGION_PRICE, REGION_DAILY, FOUND_FEE, FOUND_NW, FOUND_ASSETS,
    founded, canFound, found, office, seats, upgradeOffice, upgradeCost, officeValue, openRegion,
    sizeFactor, satTarget, ensurePool, refreshPool, headhunt, headhunterFee, hire, fire, severance, giveRaise, giveBonus, train, trainCost, review, canReview,
    execOf, findExec, fullName, roleTitle, score, power, stars, marketPay, strengths, impactOf, companyEstimate,
    staffOf, defStaff, staffFx, coverage, baseWages, headcount, setStaff, setWage, trainStaff, trainStaffCost, promoteStaff, syncStaff,
    effects, bonus: () => B0(), canAcquire, acquire, coPrice, coValue, coEstimate, sellCompany, comp, startRD,
    collect, execPayroll, overhead, eventView, decide, makeEvent, runDay, finance, valuation, cashReserves, divisionList, summary, dayRecord, rng,
    events: () => C().events.map(eventView).filter(Boolean),
    state: C,
  });
  if (typeof module !== "undefined" && module.exports) module.exports = Corp;
})(typeof window !== "undefined" ? window : globalThis);
