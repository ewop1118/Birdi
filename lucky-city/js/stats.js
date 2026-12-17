/* Lucky City · stats.js
   One place that reads the saved game and turns it into player statistics: net worth, money
   earned and spent (from the ledger), ownership, passive income, stock performance, careers,
   casino results and playtime. Every figure is computed from the save itself, so the Statistics
   screen and the leaderboard always agree. No DOM at load time. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const S = () => LC.state;

  const fin = (n) => (typeof n === "number" && isFinite(n) ? n : 0);
  const whole = (n) => Math.max(0, Math.round(fin(n)));
  const sum = (book) => Object.keys(book || {}).reduce((t, k) => t + fin(book[k]), 0);

  /** Money in and out of the wallet, grouped the way a player thinks about it. */
  function money() {
    const L = S().ledger, i = L.in, o = L.out;
    const earned = fin(i.wages) + fin(i.rewards) + fin(i.income) + fin(i.dividends);
    const spent = fin(o.upkeep) + fin(o.loans) + fin(o.payroll);
    const invested = Math.max(0, fin(o.stocks) - fin(i.refund)) + fin(o.businesses) + fin(o.property);
    const returned = fin(i.sales) + fin(i.stockSales);
    const casinoNet = fin(i.casino) - fin(o.casino);
    const w = S().wallet;
    const cash = w.balance + w.vault + w.staked;
    // the ledger identity: cash = opening + everything in - everything out
    const expected = L.opening + sum(i) - sum(o);
    return {
      earned, spent, invested, returned, casinoNet,
      wages: fin(i.wages), rewards: fin(i.rewards), income: fin(i.income), dividends: fin(i.dividends),
      upkeep: fin(o.upkeep), loans: fin(o.loans), payroll: fin(o.payroll),
      stocksIn: Math.max(0, fin(o.stocks) - fin(i.refund)), businessesIn: fin(o.businesses), propertyIn: fin(o.property),
      opening: L.opening, migrated: L.migrated, since: L.since, transactions: L.n, lastAt: L.last,
      cash, balanced: Math.abs(cash - expected) < 1, drift: cash - expected,
    };
  }

  /** Stock portfolio: market value, cost basis, total gain (unrealized + realized + dividends), return. */
  function stocks() {
    if (!LC.Market || !S().lcx) return { value: 0, cost: 0, gain: 0, pct: 0, invested: 0, positions: 0, reserved: 0 };
    const s = LC.Market.summary("real");
    const invested = Math.max(0, fin(S().ledger.out.stocks) - fin(S().ledger.in.refund));
    const gain = fin(s.unrealized) + fin(s.realized) + fin(s.divs);
    return { value: fin(s.value), reserved: fin(s.reserved), cost: fin(s.cost), gain: Math.round(gain), pct: invested > 0 ? gain / invested : 0, invested, positions: s.rows.length, realized: fin(s.realized), divs: fin(s.divs) };
  }

  /** Businesses and property, counted once each, with the estimated profit per city day. */
  function ownership() {
    const H = LC.Holdings, st = S().holdings;
    if (!H || !st) return { businesses: 0, properties: 0, building: 0, passive: 0, value: 0 };
    let businesses = 0, properties = 0, building = 0, passive = 0, value = 0;
    st.assets.forEach((a) => {
      const t = H.TYPES[a.type]; if (!t) return;
      if (t.kind === "business") businesses++; else properties++;
      if (a.ready && H.building(a)) building++;
      try { passive += fin(H.estimate(a).net); value += fin(H.value(a)); } catch (e) { /* skip a broken asset */ }
    });
    return { businesses, properties, building, passive: Math.round(passive), value: Math.round(value) };
  }

  /** Careers: total job XP across every job, the best rank reached, and shifts worked. */
  function careers() {
    const J = LC.Jobs, recs = S().jobs.records;
    let xp = 0, shifts = 0, best = null;
    Object.keys(recs).forEach((id) => {
      const r = recs[id]; xp += whole(r.xp); shifts += whole(r.shifts);
      if (J && r.shifts) {
        const ri = J.rankInfo(id);
        if (!best || ri.index > best.index || (ri.index === best.index && r.xp > best.xp)) best = { index: ri.index, name: ri.name, job: J.jobDef(id).title, xp: r.xp };
      }
    });
    return { xp, shifts, best, title: best ? best.name + " (" + best.job + ")" : "No job yet" };
  }

  function casino() {
    const g = S().games, w = S().wallet;
    let rounds = 0, wins = 0;
    Object.keys(g).forEach((k) => { rounds += whole(g[k].rounds); wins += whole(g[k].wins); });
    return { rounds, wins, wagered: whole(w.totalWagered), won: whole(w.gamblingWon), lost: whole(w.gamblingLost), net: whole(w.gamblingWon) - whole(w.gamblingLost), biggestWin: whole(w.biggestWin) };
  }

  /** Achievements that exist in the game and are unlocked in this save (unknown ids don't count). */
  function achievements() {
    const list = LC.Progress ? LC.Progress.achievements() : [];
    const got = S().achievements;
    return { got: list.filter((a) => got[a.id]).length, total: list.length };
  }

  /** Everything the leaderboard ranks, from the live save. Values are finite and never impossible. */
  function snapshot() {
    const st = S();
    const nw = LC.Economy.netWorth();
    const lvl = LC.Progress ? LC.Progress.level() : 1;
    const own = ownership(), stk = stocks(), job = careers(), ach = achievements();
    return {
      nw: Math.round(fin(nw)),
      xp: whole(st.xp), lvl: Math.max(1, whole(lvl)),
      biz: own.businesses, prop: own.properties,
      inc: own.passive,
      ach: Math.min(ach.got, ach.total),
      stk: stk.gain, stkPct: Math.round(stk.pct * 10000) / 10000,
      job: job.xp, jobTitle: job.title,
      play: whole(st.play.secs),
    };
  }

  /* ---------- Playtime: counted only while the game is open and visible ---------- */
  let ticking = false;
  function startPlaytime() {
    if (ticking || !root.document) return;
    ticking = true;
    S().play.sessions += 1; S().play.last = Date.now();
    let lastTick = Date.now();
    setInterval(() => {
      const now = Date.now(), dt = Math.round((now - lastTick) / 1000);
      lastTick = now;
      // a sleeping laptop or a hidden tab doesn't count (gaps over a minute are ignored)
      if (root.document.hidden || dt <= 0 || dt > 60) return;
      S().play.secs += dt; S().play.last = now;
    }, 15000);
  }
  function fmtPlay(secs) {
    const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60);
    return h ? h + "h " + String(m).padStart(2, "0") + "m" : m + "m";
  }

  LC.Stats = { money, stocks, ownership, careers, casino, achievements, snapshot, startPlaytime, fmtPlay };
  if (typeof module !== "undefined" && module.exports) module.exports = LC.Stats;
})(typeof window !== "undefined" ? window : globalThis);
