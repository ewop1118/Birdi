/* Lucky City · market.js
   LCX, the Lucky City Stock Exchange: a living market simulation and the trading books.
   Every company, ticker, logo, price and headline here is fictional. Nothing is real market data.

   How prices move (each city hour):
     · every company has a "fair value" that grows with its business (CONFIG growth) and jumps on
       news and earnings reports;
     · the price wanders around fair value: a whole-market move (bull, bear or steady regime, scaled
       by the company's beta), a sector move, the company's own noise (its volatility), and a pull
       back toward fair value;
     · news gaps the price straight away; the rest of the move plays out over the next days.
   Trading never lets you spend more than you have or sell shares you don't own. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const C = () => LC.CONFIG.lcx;
  const S = () => LC.state;
  const SPD = () => LC.CONFIG.city.stepsPerDay;

  const REGIMES = {
    bull: { name: "Bull market", mu: 0.0009, vol: 0.009, desc: "Prices are trending up across the exchange." },
    steady: { name: "Steady market", mu: 0.0003, vol: 0.006, desc: "Calm trading with small daily moves." },
    bear: { name: "Bear market", mu: -0.0011, vol: 0.014, desc: "Prices are falling and swings are bigger." },
  };
  const SECTORS = { consumer: "Consumer", tech: "Technology", energy: "Energy & EVs", staples: "Food & drink", media: "Media & games", industrial: "Aerospace" };

  /* ---------- Helpers ---------- */
  function gauss(rnd) { let u = 0, v = 0; while (u === 0) u = rnd(); while (v === 0) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  const r2 = (n) => Math.round(n * 100) / 100;
  const floor4 = (n) => Math.floor(n * 10000 + 1e-7) / 10000;
  const cdef = (id) => C().companies.find((c) => c.id === id);
  const volRating = (v) => (v < 0.013 ? "Low" : v < 0.022 ? "Medium" : v < 0.032 ? "High" : "Very high");
  const HEALTH = { A: "Strong", B: "Good", C: "Fair", D: "Weak" };

  /* ---------- News templates (all fictional) ---------- */
  const GOOD = [
    ["{n} signs a major deal", "{n} agreed a multi-year contract with a large Lucky City partner. Analysts expect higher sales."],
    ["{n} launches a hit product", "Early reviews of {n}'s newest release are glowing and stores report long lines."],
    ["Analysts upgrade {n}", "Several fictional brokerages raised their outlook on {n}, citing strong demand."],
    ["{n} cuts costs", "{n} announced a plan to run more efficiently, which should lift profits."],
    ["{n} expands into new markets", "{n} is opening in three more cities, widening its customer base."],
  ];
  const BAD = [
    ["{n} recalls a product", "{n} is recalling one of its products after customer complaints. Costs could rise."],
    ["Analysts downgrade {n}", "Fictional brokerages lowered their outlook on {n}, worried about slowing sales."],
    ["{n} faces a supply problem", "A parts shortage is slowing {n}'s production for the next few weeks."],
    ["{n} loses a big customer", "A major partner chose a rival over {n}. Revenue will take a hit."],
    ["{n} executive departs", "A senior leader left {n} unexpectedly, adding uncertainty."],
  ];
  const SECTOR_NEWS = {
    consumer: [["Shoppers spend more", "Mall traffic is up across Lucky City."], ["Shoppers tighten belts", "Retail sales dipped as families spend less."]],
    tech: [["Tech demand surges", "Businesses are upgrading devices and cloud services."], ["Chip shortage hits tech", "A shortage of parts is slowing tech companies."]],
    energy: [["Battery breakthrough", "New battery research could cut EV costs."], ["EV tax credit ends", "A city incentive for electric cars is ending."]],
    staples: [["Great harvest season", "Good weather means cheaper ingredients for food makers."], ["Drought worries farms", "Dry weather could push up costs for food and drink makers."]],
    media: [["Record screen time", "People are streaming and gaming more than ever."], ["Subscription fatigue", "Viewers are cancelling services to save money."]],
    industrial: [["New launch contracts", "The city awarded new satellite contracts."], ["Launch failure shakes sector", "A rocket failure has investors nervous about space stocks."]],
  };

  /* ---------- Engine ---------- */
  function newCompanyState(d) {
    return { p: d.price, prev: d.price, open: d.price, fair: d.price, sent: 0, eps: d.eps, hist: [], intra: [], nextReport: 0, last: null };
  }

  /** A brand-new market with a year of history, built from a seed (deterministic). */
  function create(seed, day) {
    const rnd = U.seeded(seed >>> 0);
    const m = { seed: seed >>> 0, mkt: { regime: "steady", left: 25, rate: 4.25 }, sec: {}, co: {}, news: [], reports: [] };
    Object.keys(SECTORS).forEach((k) => (m.sec[k] = 0));
    C().companies.forEach((d, i) => { m.co[d.id] = newCompanyState(d); m.co[d.id].nextReport = (day || 1) + 3 + i * 3; });
    const days = C().historyDays;
    // Simulate the past year, then rescale so today's price is the configured one.
    for (let dd = 0; dd < days; dd++) {
      for (let s = 0; s < SPD(); s++) stepMarket(m, rnd, true);
      closeDay(m, rnd, null, true);
    }
    C().companies.forEach((d) => {
      const c = m.co[d.id], k = d.price / c.p;
      c.hist = c.hist.map((v) => r2(v * k));
      c.intra = c.intra.map((v) => r2(v * k));
      c.p = d.price; c.fair *= k; c.prev = c.hist[c.hist.length - 2] || d.price; c.open = c.prev;
      c.hist[c.hist.length - 1] = d.price;
    });
    // today has already started: a few hours of trading so the day's change isn't flat
    const startStep = (LC.state && LC.state.city ? LC.state.city.step : 8);
    for (let s = 0; s < startStep; s++) stepMarket(m, rnd, true);
    m.news = [];
    m.reports = [];
    return m;
  }

  /** One city hour. */
  function stepMarket(m, rnd, quiet) {
    const R = REGIMES[m.mkt.regime] || REGIMES.steady, per = SPD(), sq = Math.sqrt(per);
    const mz = (R.mu / per) + (R.vol / sq) * gauss(rnd);
    const secMove = {};
    Object.keys(SECTORS).forEach((k) => (secMove[k] = m.sec[k] / per + (0.004 / sq) * gauss(rnd)));
    C().companies.forEach((d) => {
      const c = m.co[d.id];
      const idio = 0.85 * Math.sqrt(Math.max(d.vol * d.vol - Math.pow(d.beta * R.vol, 2), Math.pow(d.vol * 0.5, 2)));
      const pull = (0.06 / per) * Math.log(c.fair / c.p);
      const r = d.beta * mz + secMove[d.sector] + pull + (c.sent * 0.004) / per + (idio / sq) * gauss(rnd);
      c.p = Math.max(0.5, c.p * Math.exp(U.clamp(r, -0.2, 0.2)));
      c.intra.push(r2(c.p));
      if (c.intra.length > 7 * per) c.intra.splice(0, c.intra.length - 7 * per);
    });
    if (!quiet) m.lastStep = Date.now();
  }

  /** End of a city day: closes, fair-value growth, regime changes, news and earnings. Returns events. */
  function closeDay(m, rnd, day, quiet) {
    const events = [];
    const R = REGIMES[m.mkt.regime];
    C().companies.forEach((d) => {
      const c = m.co[d.id];
      c.hist.push(r2(c.p));
      if (c.hist.length > C().keepDays) c.hist.splice(0, c.hist.length - C().keepDays);
      c.prev = c.p; c.open = c.p;
      // the business grows; the market's mood moves fair value too (scaled by beta)
      const rateDrag = (m.mkt.rate - 4) * 0.00004 * (d.growth > 0.1 ? 1.5 : 0.5);
      c.fair *= Math.exp(d.growth / 365 + 0.15 * d.beta * R.mu - rateDrag + 0.003 * gauss(rnd));
      c.sent *= 0.85;
    });
    Object.keys(m.sec).forEach((k) => (m.sec[k] = U.clamp(m.sec[k] * 0.9 + 0.0015 * gauss(rnd), -0.01, 0.01)));
    // regime
    m.mkt.left -= 1;
    if (m.mkt.left <= 0) {
      const r = rnd(), next = r < 0.48 ? "bull" : r < 0.8 ? "steady" : "bear";
      const changed = next !== m.mkt.regime;
      m.mkt.regime = next; m.mkt.left = 18 + Math.floor(rnd() * 40);
      if (changed && day) events.push(addNews(m, day, { title: "Market mood shifts: " + REGIMES[next].name, body: REGIMES[next].desc, tone: next === "bull" ? 1 : next === "bear" ? -1 : 0, macro: true }));
    }
    if (day == null) { // history building: occasional random shocks keep the past interesting
      if (rnd() < 0.05) { const d = C().companies[Math.floor(rnd() * C().companies.length)], c = m.co[d.id]; const imp = (rnd() < 0.55 ? 1 : -1) * (0.03 + rnd() * 0.08); c.fair *= Math.exp(imp); c.p *= Math.exp(imp * 0.5); }
      return events;
    }
    // news
    let n = 0; const want = C().newsPerDay;
    while (rnd() < want / (n + 1) && n < 3) { n++; events.push(makeNews(m, day, rnd)); }
    // earnings
    C().companies.forEach((d) => { const c = m.co[d.id]; if (day >= c.nextReport) events.push(report(m, d, day, rnd)); });
    return events.filter(Boolean);
  }

  function addNews(m, day, item) {
    const n = Object.assign({ day, id: null, sector: null, tone: 0 }, item);
    m.news.unshift(n);
    if (m.news.length > 60) m.news.length = 60;
    return { kind: "news", news: n };
  }

  function makeNews(m, day, rnd) {
    const roll = rnd();
    if (roll < 0.68) { // company
      const d = C().companies[Math.floor(rnd() * C().companies.length)], c = m.co[d.id];
      const badBias = { A: 0.5, B: 0.51, C: 0.54, D: 0.57 }[d.health] || 0.5;
      const good = rnd() > badBias;
      const t = (good ? GOOD : BAD)[Math.floor(rnd() * 5)];
      const size = 0.02 + rnd() * 0.07 * (0.6 + d.vol * 20);
      const imp = (good ? 1 : -1) * size;
      c.fair *= Math.exp(imp); c.p *= Math.exp(imp * 0.45); c.sent = U.clamp(c.sent + imp * 6, -1, 1);
      return addNews(m, day, { id: d.id, title: t[0].replace(/\{n\}/g, d.name), body: t[1].replace(/\{n\}/g, d.name), tone: good ? 1 : -1, impact: imp });
    }
    if (roll < 0.9) { // sector
      const keys = Object.keys(SECTORS), k = keys[Math.floor(rnd() * keys.length)], good = rnd() < 0.5;
      const t = SECTOR_NEWS[k][good ? 0 : 1], imp = (good ? 1 : -1) * (0.01 + rnd() * 0.03);
      C().companies.filter((d) => d.sector === k).forEach((d) => { const c = m.co[d.id]; c.fair *= Math.exp(imp); c.p *= Math.exp(imp * 0.4); });
      m.sec[k] = U.clamp(m.sec[k] + imp * 0.1, -0.01, 0.01);
      return addNews(m, day, { sector: k, title: t[0], body: t[1] + " Affects " + SECTORS[k] + " stocks.", tone: good ? 1 : -1, impact: imp });
    }
    // macro: interest rates
    const up = rnd() < 0.5, prev = m.mkt.rate;
    m.mkt.rate = U.clamp(Math.round((prev + (up ? 0.25 : -0.25)) * 100) / 100, 1, 9);
    const imp = (up ? -1 : 1) * (0.008 + rnd() * 0.015);
    C().companies.forEach((d) => { const c = m.co[d.id]; c.fair *= Math.exp(imp * d.beta); c.p *= Math.exp(imp * d.beta * 0.5); });
    return addNews(m, day, { macro: true, title: "City Reserve " + (up ? "raises" : "cuts") + " rates to " + m.mkt.rate.toFixed(2) + "%", body: up ? "Borrowing gets more expensive. Fast-growing companies usually feel it most." : "Cheaper borrowing tends to help stocks, especially growth companies.", tone: up ? -1 : 1, impact: imp });
  }

  /** Earnings report: actual vs expected earnings per share, plus the dividend. */
  function report(m, d, day, rnd) {
    const c = m.co[d.id];
    const est = r2(c.eps * (1 + d.growth / 12) * (1 + 0.02 * gauss(rnd)));
    const bias = { A: 0.002, B: 0, C: -0.004, D: -0.008 }[d.health] || 0;
    const surprise = U.clamp(bias + (0.04 + d.vol * 1.5) * gauss(rnd), -0.35, 0.35);
    const actual = r2(Math.max(0.01, est * (1 + surprise)));
    const imp = U.clamp(surprise * 0.9, -0.14, 0.14);
    c.fair *= Math.exp(imp); c.p *= Math.exp(imp * 0.6); c.sent = U.clamp(c.sent + imp * 5, -1, 1);
    c.eps = actual;
    c.nextReport = day + C().reportEvery;
    const revenue = Math.round(actual * d.shares * (6 + d.growth * 20)); // fictional, in $ millions
    const div = d.yield ? r2((c.p * d.yield) / 12) : 0;
    const rep = { day, id: d.id, est, eps: actual, surprise: Math.round(surprise * 1000) / 1000, revenue, div };
    c.last = rep;
    m.reports.unshift(rep);
    if (m.reports.length > 40) m.reports.length = 40;
    const beat = surprise >= 0;
    addNews(m, day, { id: d.id, title: d.name + (beat ? " beats" : " misses") + " earnings estimates", body: "Earnings per share came in at " + U.fmtCents(actual) + " vs " + U.fmtCents(est) + " expected (" + (surprise >= 0 ? "+" : "") + (surprise * 100).toFixed(1) + "%)." + (div ? " Dividend: " + U.fmtCents(div) + " per share." : ""), tone: beat ? 1 : -1, impact: imp, report: true });
    return { kind: "report", report: rep };
  }

  /* ---------- Quotes ---------- */
  function quote(m, id) {
    const d = cdef(id), c = m.co[id];
    const prevClose = c.hist[c.hist.length - 1] || c.p;
    const chg = c.p - prevClose;
    const year = c.hist.slice(-365);
    return {
      id, d, p: c.p, prevClose, chg, pct: prevClose ? chg / prevClose : 0,
      cap: c.p * d.shares * 1e6, pe: c.eps > 0 ? c.p / (c.eps * 4) : null,
      hi52: Math.max(c.p, ...year), lo52: Math.min(c.p, ...year),
      vol: volRating(d.vol), health: d.health, healthName: HEALTH[d.health], yield: d.yield, sector: SECTORS[d.sector],
    };
  }
  /** Points for a chart range: 1D 1W 1M 3M 1Y ALL. */
  function series(m, id, range, day) {
    const c = m.co[id], spd = SPD(), today = day || 1;
    const hourLabel = (i, n) => { const back = n - 1 - i; const dd = today - Math.floor(back / spd); const h = ((LC.state && LC.state.city ? LC.state.city.step : 0) - (back % spd) + spd) % spd; return "Day " + dd + " " + String(h).padStart(2, "0") + ":00"; };
    if (range === "1D" || range === "1W") {
      const n = range === "1D" ? spd : spd * 7;
      const arr = c.intra.slice(-n);
      return arr.map((v, i) => ({ x: hourLabel(i, arr.length), v }));
    }
    const days = { "1M": 30, "3M": 90, "1Y": 365 }[range] || c.hist.length;
    const arr = c.hist.slice(-days).concat([c.p]);
    // keep charts light: at most ~260 points
    const stepN = Math.max(1, Math.ceil(arr.length / 260));
    const out = [];
    arr.forEach((v, i) => { if (i % stepN === 0 || i === arr.length - 1) out.push({ x: i === arr.length - 1 ? "Now" : "Day " + (today - (arr.length - 1 - i)), v }); });
    return out;
  }
  /** LCX 10: a market-cap weighted index of all ten companies, 1,000 at the start of the record. */
  function indexSeries(m, range, day) {
    const ids = C().companies.map((d) => d.id);
    const len = Math.min(...ids.map((id) => m.co[id].hist.length));
    const capAt = (i) => ids.reduce((a, id) => a + m.co[id].hist[m.co[id].hist.length - len + i] * cdef(id).shares, 0);
    const base = capAt(0);
    const now = ids.reduce((a, id) => a + m.co[id].p * cdef(id).shares, 0);
    const days = { "1M": 30, "3M": 90, "1Y": 365 }[range] || len;
    const out = [];
    for (let i = Math.max(0, len - days); i < len; i++) out.push({ x: "Day " + ((day || 1) - (len - i)), v: (capAt(i) / base) * 1000 });
    out.push({ x: "Now", v: (now / base) * 1000 });
    return out;
  }

  /* ---------- Accounts & trading ---------- */
  // An account is { kind:"real"|"practice", pos:{id:{sh,cost}}, realized, divs, tx:[], orders:[], cash? }
  function newAccount(kind) { return { kind, pos: {}, realized: 0, divs: 0, tx: [], orders: [], cash: kind === "practice" ? C().practiceCash : 0 }; }
  const cashOf = (a) => (a.kind === "real" ? S().wallet.balance : a.cash);
  function pay(a, amt, label) { if (a.kind === "real") return LC.Economy.spend(amt, label, "stocks"); if (amt > a.cash) return false; a.cash -= amt; return true; }
  function receive(a, amt, label, cat) { if (a.kind === "real") LC.Economy.credit(amt, label, cat || "refund"); else a.cash += amt; }
  function logTx(a, t) { a.tx.unshift(Object.assign({ t: Date.now(), day: S().city ? S().city.day : 0 }, t)); if (a.tx.length > 150) a.tx.length = 150; }
  const reservedShares = (a, id) => a.orders.filter((o) => o.id === id && o.side === "sell").reduce((x, o) => x + o.sh, 0);
  const owned = (a, id) => (a.pos[id] ? a.pos[id].sh : 0);
  const available = (a, id) => floor4(owned(a, id) - reservedShares(a, id));

  /** What a buy would cost: by dollars (fractional shares) or by share count. */
  function previewBuy(price, mode, amount) {
    if (!(amount > 0) || !(price > 0)) return null;
    if (mode === "dollars") { const cost = Math.floor(amount); const sh = floor4(cost / price); return sh > 0 ? { sh, cost } : null; }
    const sh = floor4(amount); if (!(sh > 0)) return null;
    return { sh, cost: Math.max(1, Math.ceil(sh * price - 1e-9)) };
  }
  function previewSell(price, sh) { sh = floor4(sh); if (!(sh > 0)) return null; return { sh, proceeds: Math.round(sh * price) }; }

  function buy(m, a, id, mode, amount) {
    const q = m.co[id]; if (!q) return { ok: false, reason: "Unknown company." };
    const pv = previewBuy(q.p, mode, amount);
    if (!pv) return { ok: false, reason: "Enter an amount to buy." };
    if (pv.cost > cashOf(a)) return { ok: false, reason: "Not enough cash. You have " + U.fmt(cashOf(a)) + "." };
    if (!pay(a, pv.cost, "Bought " + id)) return { ok: false, reason: "Not enough cash." };
    const pos = a.pos[id] || (a.pos[id] = { sh: 0, cost: 0 });
    pos.sh = floor4(pos.sh + pv.sh); pos.cost += pv.cost;
    logTx(a, { id, side: "buy", sh: pv.sh, px: r2(q.p), amt: pv.cost });
    return { ok: true, sh: pv.sh, cost: pv.cost, px: q.p };
  }
  function sell(m, a, id, sh) {
    const q = m.co[id]; if (!q) return { ok: false, reason: "Unknown company." };
    const avail = available(a, id);
    sh = floor4(sh);
    if (!(sh > 0)) return { ok: false, reason: "Enter how many shares to sell." };
    if (sh > avail + 1e-9) return { ok: false, reason: avail > 0 ? "You can sell at most " + avail + " shares." : "You don't own any shares of " + id + " to sell." };
    return fillSell(a, id, sh, q.p);
  }
  function fillSell(a, id, sh, px) {
    const pos = a.pos[id];
    const proceeds = Math.round(sh * px);
    const basis = pos.sh > 0 ? (pos.cost * sh) / pos.sh : 0;
    const pl = Math.round(proceeds - basis);
    pos.sh = floor4(pos.sh - sh); pos.cost = Math.max(0, pos.cost - basis);
    if (pos.sh < 0.0001) delete a.pos[id];
    a.realized += pl;
    receive(a, proceeds, "Sold " + id, "stockSales");
    logTx(a, { id, side: "sell", sh, px: r2(px), amt: proceeds, pl });
    return { ok: true, sh, proceeds, pl, px };
  }

  /** Limit orders: buy when the price falls to your limit, sell when it rises to it.
      A buy reserves the cash up front, a sell reserves the shares, so nothing can be spent twice. */
  function placeLimit(m, a, id, side, sh, limit) {
    sh = floor4(sh); limit = r2(limit);
    if (!m.co[id]) return { ok: false, reason: "Unknown company." };
    if (!(sh > 0) || !(limit > 0)) return { ok: false, reason: "Enter shares and a limit price." };
    if (a.orders.length >= C().maxOrders) return { ok: false, reason: "You can have " + C().maxOrders + " open orders at most." };
    const o = { oid: Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36), id, side, sh, limit, day: S().city ? S().city.day : 0, reserved: 0 };
    if (side === "buy") {
      const res = Math.ceil(sh * limit - 1e-9);
      if (res > cashOf(a)) return { ok: false, reason: "Not enough cash to reserve " + U.fmt(res) + "." };
      if (!pay(a, res, "Limit order " + id)) return { ok: false, reason: "Not enough cash." };
      o.reserved = res;
    } else if (sh > available(a, id) + 1e-9) return { ok: false, reason: "You only have " + available(a, id) + " shares free to sell." };
    a.orders.push(o);
    logTx(a, { id, side: "order", sh, px: limit, amt: o.reserved, note: (side === "buy" ? "Buy" : "Sell") + " limit placed" });
    return { ok: true, order: o };
  }
  function cancelOrder(a, oid) {
    const i = a.orders.findIndex((o) => o.oid === oid);
    if (i < 0) return false;
    const o = a.orders[i];
    a.orders.splice(i, 1);
    if (o.side === "buy" && o.reserved) receive(a, o.reserved, "Order cancelled");
    logTx(a, { id: o.id, side: "cancel", sh: o.sh, px: o.limit, amt: o.reserved, note: "Order cancelled" });
    return true;
  }
  /** Check open orders against current prices. Returns fills. */
  function matchOrders(m, a) {
    const fills = [];
    a.orders.slice().forEach((o) => {
      const c = m.co[o.id]; if (!c) return;
      if (o.side === "buy" && c.p <= o.limit) {
        const cost = Math.min(o.reserved, Math.max(1, Math.ceil(o.sh * c.p - 1e-9)));
        a.orders.splice(a.orders.indexOf(o), 1);
        const pos = a.pos[o.id] || (a.pos[o.id] = { sh: 0, cost: 0 });
        pos.sh = floor4(pos.sh + o.sh); pos.cost += cost;
        if (o.reserved > cost) receive(a, o.reserved - cost, "Order change");
        logTx(a, { id: o.id, side: "buy", sh: o.sh, px: r2(c.p), amt: cost, note: "Limit filled" });
        fills.push({ o, px: c.p, amt: cost });
      } else if (o.side === "sell" && c.p >= o.limit && owned(a, o.id) >= o.sh - 1e-9) {
        a.orders.splice(a.orders.indexOf(o), 1);
        const r = fillSell(a, o.id, o.sh, c.p);
        a.tx[0].note = "Limit filled";
        fills.push({ o, px: c.p, amt: r.proceeds, pl: r.pl });
      }
    });
    return fills;
  }

  /** Account totals at current prices. */
  function summary(m, a) {
    let value = 0, cost = 0, dayChg = 0;
    const rows = Object.keys(a.pos).map((id) => {
      const p = a.pos[id], c = m.co[id], v = p.sh * c.p, prev = c.hist[c.hist.length - 1] || c.p;
      value += v; cost += p.cost; dayChg += p.sh * (c.p - prev);
      return { id, sh: p.sh, cost: p.cost, avg: p.sh ? p.cost / p.sh : 0, value: v, pl: v - p.cost, plPct: p.cost ? (v - p.cost) / p.cost : 0 };
    }).sort((x, y) => y.value - x.value);
    const reserved = a.orders.reduce((x, o) => x + (o.reserved || 0), 0);
    return { rows, value, cost, unrealized: value - cost, realized: a.realized, divs: a.divs, dayChg, reserved, cash: cashOf(a) };
  }

  function payDividends(m, a, rep) {
    const p = a.pos[rep.id];
    if (!p || !rep.div) return 0;
    const amt = Math.round(p.sh * rep.div);
    if (amt <= 0) return 0;
    a.divs += amt;
    receive(a, amt, "Dividend " + rep.id, "dividends");
    logTx(a, { id: rep.id, side: "div", sh: p.sh, px: rep.div, amt, note: "Dividend" });
    return amt;
  }

  /* ---------- Save section ---------- */
  function validAccount(raw, kind) {
    const a = newAccount(kind);
    if (!raw || typeof raw !== "object") return a;
    const ids = C().companies.map((d) => d.id);
    const fin = (n) => typeof n === "number" && isFinite(n);
    if (raw.pos && typeof raw.pos === "object") for (const id of ids) { const p = raw.pos[id]; if (p && fin(p.sh) && p.sh > 0 && fin(p.cost) && p.cost >= 0) a.pos[id] = { sh: floor4(p.sh), cost: p.cost }; }
    a.realized = fin(raw.realized) ? Math.round(raw.realized) : 0;
    a.divs = fin(raw.divs) ? Math.max(0, Math.round(raw.divs)) : 0;
    if (kind === "practice") a.cash = fin(raw.cash) && raw.cash >= 0 ? Math.round(raw.cash) : C().practiceCash;
    a.tx = (Array.isArray(raw.tx) ? raw.tx : []).filter((t) => t && ids.includes(t.id) && typeof t.side === "string" && fin(t.amt)).slice(0, 150)
      .map((t) => ({ t: fin(t.t) ? t.t : 0, day: fin(t.day) ? t.day : 0, id: t.id, side: t.side.slice(0, 8), sh: fin(t.sh) ? t.sh : 0, px: fin(t.px) ? t.px : 0, amt: t.amt, pl: fin(t.pl) ? t.pl : undefined, note: typeof t.note === "string" ? t.note.slice(0, 40) : undefined }));
    a.orders = (Array.isArray(raw.orders) ? raw.orders : []).filter((o) => o && ids.includes(o.id) && (o.side === "buy" || o.side === "sell") && fin(o.sh) && o.sh > 0 && fin(o.limit) && o.limit > 0 && fin(o.reserved) && o.reserved >= 0)
      .slice(0, C().maxOrders).map((o) => ({ oid: String(o.oid || Math.random()).slice(0, 20), id: o.id, side: o.side, sh: floor4(o.sh), limit: o.limit, day: fin(o.day) ? o.day : 0, reserved: o.side === "buy" ? Math.round(o.reserved) : 0 }));
    return a;
  }
  function validMarket(raw) {
    const ids = C().companies.map((d) => d.id);
    const fin = (n) => typeof n === "number" && isFinite(n) && n > 0;
    if (!raw || typeof raw !== "object" || !raw.co || !ids.every((id) => raw.co[id] && fin(raw.co[id].p) && Array.isArray(raw.co[id].hist) && raw.co[id].hist.length > 5)) return null;
    const m = { seed: raw.seed >>> 0, mkt: { regime: REGIMES[raw.mkt && raw.mkt.regime] ? raw.mkt.regime : "steady", left: Math.max(1, Math.round((raw.mkt && raw.mkt.left) || 20)), rate: U.clamp(Number(raw.mkt && raw.mkt.rate) || 4.25, 1, 9) }, sec: {}, co: {}, news: [], reports: [] };
    Object.keys(SECTORS).forEach((k) => (m.sec[k] = U.clamp(Number(raw.sec && raw.sec[k]) || 0, -0.01, 0.01)));
    for (const id of ids) {
      const c = raw.co[id], d = cdef(id);
      const hist = c.hist.filter(fin).slice(-C().keepDays), intra = (Array.isArray(c.intra) ? c.intra : []).filter(fin).slice(-7 * SPD());
      m.co[id] = { p: c.p, prev: fin(c.prev) ? c.prev : c.p, open: fin(c.open) ? c.open : c.p, fair: fin(c.fair) ? c.fair : c.p, sent: U.clamp(Number(c.sent) || 0, -1, 1), eps: fin(c.eps) ? c.eps : d.eps, hist, intra, nextReport: Number(c.nextReport) || 1, last: c.last && typeof c.last === "object" ? c.last : null };
    }
    const okItem = (n) => n && typeof n === "object" && typeof n.title === "string";
    m.news = (Array.isArray(raw.news) ? raw.news : []).filter(okItem).slice(0, 60).map((n) => ({ day: Number(n.day) || 0, id: ids.includes(n.id) ? n.id : null, sector: SECTORS[n.sector] ? n.sector : null, title: n.title.slice(0, 120), body: String(n.body || "").slice(0, 300), tone: n.tone > 0 ? 1 : n.tone < 0 ? -1 : 0, macro: !!n.macro, report: !!n.report }));
    m.reports = (Array.isArray(raw.reports) ? raw.reports : []).filter((r) => r && ids.includes(r.id) && fin(r.eps)).slice(0, 40);
    return m;
  }
  LC.Storage.addSection({
    key: "lcx",
    def: () => ({ m: null, real: newAccount("real"), practice: newAccount("practice"), watch: ["APLC", "VTLC", "CNLC"], stats: { trades: 0, bestTrade: 0 } }),
    validate(raw) {
      const ids = C().companies.map((d) => d.id);
      return {
        m: validMarket(raw && raw.m),
        real: validAccount(raw && raw.real, "real"),
        practice: validAccount(raw && raw.practice, "practice"),
        watch: (Array.isArray(raw && raw.watch) ? raw.watch : []).filter((id) => ids.includes(id)).slice(0, 10),
        stats: { trades: Math.max(0, Math.round(Number(raw && raw.stats && raw.stats.trades) || 0)), bestTrade: Math.round(Number(raw && raw.stats && raw.stats.bestTrade) || 0) },
      };
    },
  });

  /* ---------- Live wiring (browser) ---------- */
  const X = () => S().lcx;
  function ensureMarket() {
    if (!X().m) X().m = create((S().createdAt ^ 0x5bd1e995) >>> 0, S().city ? S().city.day : 1);
    return X().m;
  }

  const Market = (LC.Market = {
    REGIMES, SECTORS, HEALTH, volRating,
    engine: { create, stepMarket, closeDay, quote, series, indexSeries, newAccount, previewBuy, previewSell, buy, sell, placeLimit, cancelOrder, matchOrders, summary, payDividends, available, floor4, validMarket, validAccount },
    def: cdef,
    m: ensureMarket,
    quote: (id) => quote(ensureMarket(), id),
    quotes: () => C().companies.map((d) => quote(ensureMarket(), d.id)),
    series: (id, range) => series(ensureMarket(), id, range, LC.Clock.day()),
    indexSeries: (range) => indexSeries(ensureMarket(), range, LC.Clock.day()),
    index() { const s = indexSeries(ensureMarket(), "1M"); const now = s[s.length - 1].v, prev = s[s.length - 2].v; return { v: now, chg: now - prev, pct: (now - prev) / prev }; },
    regime: () => REGIMES[ensureMarket().mkt.regime],
    account: (kind) => (kind === "practice" ? X().practice : X().real),
    summary: (kind) => summary(ensureMarket(), Market.account(kind)),
    available: (kind, id) => available(Market.account(kind), id),
    news: (id) => ensureMarket().news.filter((n) => !id || n.id === id || (n.sector && n.sector === cdef(id).sector) || n.macro),
    reports: (id) => ensureMarket().reports.filter((r) => !id || r.id === id),

    buy(kind, id, mode, amount) {
      const r = buy(ensureMarket(), Market.account(kind), id, mode, amount);
      if (r.ok) after(kind, "buy", r);
      return r;
    },
    sell(kind, id, sh) {
      const r = sell(ensureMarket(), Market.account(kind), id, sh);
      if (r.ok) { if (kind === "real" && r.pl > X().stats.bestTrade) X().stats.bestTrade = r.pl; after(kind, "sell", r); }
      return r;
    },
    placeLimit(kind, id, side, sh, limit) { const r = placeLimit(ensureMarket(), Market.account(kind), id, side, sh, limit); if (r.ok) after(kind, "order", r); return r; },
    cancelOrder(kind, oid) { const ok = cancelOrder(Market.account(kind), oid); if (ok) after(kind, "cancel", {}); return ok; },
    toggleWatch(id) { const w = X().watch, i = w.indexOf(id); if (i >= 0) w.splice(i, 1); else w.push(id); LC.Storage.save(); return i < 0; },
    watching: (id) => X().watch.includes(id),
    /** Value of real-money stock holdings (plus cash parked in open buy orders). */
    holdingsValue() { const s = summary(ensureMarket(), X().real); return s.value + s.reserved; },
  });

  function after(kind, what, r) {
    if (kind === "real") { X().stats.trades += what === "buy" || what === "sell" ? 1 : 0; LC.Economy.touchPeaks(); }
    LC.Storage.save();
    LC.bus.emit("lcx:trade", { kind, what, r });
    LC.bus.emit("invest", { area: "stocks", kind, what });
  }

  if (root.document && LC.Clock) {
    LC.Clock.onStep((day, step, catching) => {
      const m = ensureMarket();
      stepMarket(m, U.random, catching);
      ["real", "practice"].forEach((k) => {
        const fills = matchOrders(m, Market.account(k));
        if (fills.length && !catching && LC.UI) fills.forEach((f) => LC.UI.toast((f.o.side === "buy" ? "Bought " : "Sold ") + f.o.sh + " " + f.o.id + " at " + U.fmtCents(f.px) + (k === "practice" ? " (practice)" : ""), { title: "Limit order filled", icon: "check" }));
      });
    });
    LC.Clock.onDay((day, catching) => {
      const m = ensureMarket();
      const events = closeDay(m, U.random, day, catching);
      let divs = 0;
      events.forEach((e) => { if (e.kind === "report") { divs += payDividends(m, X().real, e.report); payDividends(m, X().practice, e.report); } });
      if (divs && !catching && LC.UI) LC.UI.toast("Dividends paid into your wallet: " + U.fmt(divs), { title: "LCX dividends", icon: "chart" });
      LC.Economy.touchPeaks();
      LC.bus.emit("lcx:day", { day, events, catching });
    });
  }
  LC.Economy.registerAsset({ id: "stocks", label: "Stocks (LCX)", value: () => Market.holdingsValue() });
  if (LC.Progress) LC.Progress.addAchievements([
    { id: "lcx_first", name: "Opening Bell", desc: "Buy your first share on the LCX.", icon: "chart", cash: 100, xp: 50, check: () => S().lcx.stats.trades > 0 },
    { id: "lcx_diverse", name: "Don't Put All Your Eggs…", desc: "Own stocks in 4 different industries at once.", icon: "chart", cash: 300, xp: 150, check: () => new Set(Object.keys(S().lcx.real.pos).map((id) => cdef(id).sector)).size >= 4 },
    { id: "lcx_profit", name: "In the Green", desc: "Make $1,000 profit on a single sale.", icon: "chart", cash: 300, xp: 150, check: () => S().lcx.stats.bestTrade >= 1000 },
    { id: "lcx_div", name: "Paid to Wait", desc: "Collect a dividend from a stock you own.", icon: "chart", cash: 100, xp: 60, check: () => S().lcx.real.divs > 0 },
    { id: "lcx_50k", name: "Portfolio Builder", desc: "Hold $50,000 of stocks at once.", icon: "crown", cash: 1000, xp: 400, check: () => S().lcx.m && Market.holdingsValue() >= 50000 },
  ]);

  if (typeof module !== "undefined" && module.exports) module.exports = Market;
})(typeof window !== "undefined" ? window : globalThis);
