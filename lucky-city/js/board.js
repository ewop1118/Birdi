/* Lucky City · board.js
   The leaderboard. Lucky City is a static site that saves in this browser's localStorage, and there
   is no server, so there is no global online board. This is an honest local board: it ranks the
   players who play Lucky City on this device (each has their own save slot), using numbers read
   from their real saves. Nobody is made up.

   Each player's entry is rewritten from their live save while they play (at most every few
   seconds and whenever the tab is hidden), with a timestamp. A small daily history of start-of-day
   and end-of-day values gives weekly and monthly gains and the rank movement since yesterday.
   No DOM at load time, and the ranking functions are pure so they can be tested in Node. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;

  const BOARD_KEY = "luckycity:v1:board";
  const KEEP_DAYS = 70;
  const SALT = "lucky-city-board-v1";

  const CATEGORIES = [
    { id: "networth", key: "nw", label: "Net worth", short: "Net worth", icon: "coins", money: true, help: "Cash, vault, stocks, businesses and property, minus loans. Each counted once." },
    { id: "level", key: "xp", label: "Player level", short: "Level", icon: "star", help: "Ranked by total XP. Weekly and monthly views rank XP earned in that period." },
    { id: "business", key: "biz", label: "Businesses owned", short: "Businesses", icon: "building", help: "Businesses you own right now, including ones under construction. Property is shown alongside." },
    { id: "passive", key: "inc", label: "Passive income", short: "Passive income", icon: "chart", money: true, help: "Estimated profit per city day from all your businesses and property, after costs and loan payments." },
    { id: "achievements", key: "ach", label: "Achievements unlocked", short: "Achievements", icon: "trophy", help: "Achievements unlocked in this save." },
    { id: "stocks", key: "stk", label: "Stock portfolio performance", short: "Stocks", icon: "trend", money: true, help: "Total LCX gain: unrealized plus realized profit plus dividends. Cash isn't counted." },
    { id: "jobs", key: "job", label: "Job progression", short: "Careers", icon: "briefcase", help: "Total career XP earned across every job." },
  ];
  const PERIODS = [{ id: "week", label: "This week" }, { id: "month", label: "This month" }, { id: "all", label: "All time" }];
  const KEYS = ["nw", "xp", "lvl", "biz", "prop", "inc", "ach", "stk", "job", "play"];
  // limits nothing in a real save can reach; an entry beyond them is treated as tampered
  const LIMITS = { nw: [-1e9, 1e13], xp: [0, 1e10], lvl: [1, 5000], biz: [0, 100], prop: [0, 100], inc: [-1e8, 1e10], ach: [0, 500], stk: [-1e12, 1e12], job: [0, 1e9], play: [0, 1e9] };

  /* ---------- Dates (local calendar, weeks start on Monday) ---------- */
  function parseKey(k) { const p = k.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function weekStart(k) { const d = parseKey(k); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return U.dayKey(d); }
  function monthStart(k) { return k.slice(0, 8) + "01"; }
  function periodStart(period, today) { return period === "week" ? weekStart(today) : period === "month" ? monthStart(today) : null; }

  /* ---------- Entries ---------- */
  function cleanSnap(x) {
    const o = {};
    KEYS.forEach((k) => { const v = x && typeof x[k] === "number" && isFinite(x[k]) ? x[k] : 0; o[k] = Math.round(v); });
    o.stkPct = x && isFinite(x.stkPct) ? Math.round(x.stkPct * 10000) / 10000 : 0;
    o.jobTitle = x && typeof x.jobTitle === "string" ? x.jobTitle.replace(/[<>]/g, "").slice(0, 60) : "";
    return o;
  }
  function plausible(x) { return KEYS.every((k) => x[k] >= LIMITS[k][0] && x[k] <= LIMITS[k][1]); }
  function signature(rec) {
    const core = [rec.slot, rec.pid, rec.name, rec.updatedAt, KEYS.map((k) => rec.cur[k]).join(","), rec.days.map((d) => d.d + ":" + KEYS.map((k) => d.s[k] + "/" + d.e[k]).join(",")).join(";")].join("|");
    return U.hash(SALT + core).toString(36);
  }

  /** Read the board, dropping anything malformed. */
  function parse(raw) {
    let b = null;
    try { b = JSON.parse(raw || "null"); } catch (e) { b = null; }
    const out = { v: 1, recs: {} };
    if (!b || typeof b !== "object" || !b.recs || typeof b.recs !== "object") return out;
    Object.keys(b.recs).slice(0, 16).forEach((slot) => {
      const r = b.recs[slot];
      if (!r || typeof r !== "object" || !/^(main|s[a-z0-9]{3,16})$/.test(slot) || typeof r.pid !== "string") return;
      const rec = {
        slot, pid: r.pid.slice(0, 30), name: String(r.name || "").replace(/[<>]/g, "").slice(0, 18), color: /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : "#d4af37",
        title: String(r.title || "").replace(/[<>]/g, "").slice(0, 30), created: isFinite(r.created) ? r.created : 0, updatedAt: isFinite(r.updatedAt) ? r.updatedAt : 0,
        cur: cleanSnap(r.cur),
        days: (Array.isArray(r.days) ? r.days : []).filter((d) => d && /^\d{4}-\d\d-\d\d$/.test(d.d)).slice(-KEEP_DAYS).map((d) => ({ d: d.d, s: cleanSnap(d.s), e: cleanSnap(d.e) })),
        sig: String(r.sig || ""),
      };
      rec.verified = rec.sig === signature(rec) && plausible(rec.cur) && rec.days.every((d) => plausible(d.s) && plausible(d.e)) && rec.updatedAt <= Date.now() + 60000;
      out.recs[slot] = rec;
    });
    return out;
  }

  /** Write one player's live numbers into the board. A changed save id (a reset or a restored backup)
      starts their history again, so wealth brought in from elsewhere never counts as this week's gain. */
  function update(board, slot, snap, meta, now) {
    now = now || Date.now();
    const today = U.dayKey(new Date(now));
    snap = cleanSnap(snap);
    let rec = board.recs[slot];
    if (!rec || rec.pid !== meta.pid || !rec.verified) {
      rec = board.recs[slot] = { slot, pid: meta.pid, created: meta.created || now, days: [] };
    }
    rec.name = String(meta.name || "").replace(/[<>]/g, "").slice(0, 18);
    rec.color = meta.color; rec.title = meta.title; rec.updatedAt = now; rec.cur = snap;
    const last = rec.days[rec.days.length - 1];
    if (last && last.d === today) last.e = snap;
    else if (!last || last.d < today) rec.days.push({ d: today, s: snap, e: snap });
    if (rec.days.length > KEEP_DAYS) rec.days.splice(0, rec.days.length - KEEP_DAYS);
    rec.sig = signature(rec); rec.verified = true;
    return rec;
  }

  /** The value an entry had at the start of a period: the end of the last day before it, or, for a
      player who joined during the period, their first value in it. */
  function baseline(rec, key, start) {
    let before = null, first = null;
    for (const d of rec.days) {
      if (d.d < start) before = d;
      else if (!first) first = d;
    }
    if (before) return before.e[key];
    if (first) return first.s[key];
    return rec.cur[key];
  }
  /** What a player scores in a category and period, either now or as of the end of yesterday. */
  function score(rec, cat, period, today, asOfYesterday) {
    const key = cat.key;
    let cur = rec.cur[key];
    if (asOfYesterday) {
      const prev = rec.days.filter((d) => d.d < today).pop();
      if (!prev) return null; // wasn't playing before today: a new entry
      cur = prev.e[key];
      today = prev.d;
    }
    if (period === "all") return cur;
    return cur - baseline(rec, key, periodStart(period, today));
  }
  function order(list) {
    return list.sort((a, b) => b.value - a.value || b.tieBreak - a.tieBreak || a.name.localeCompare(b.name));
  }

  /** Ranked rows for a category and period, with movement since yesterday. Unverified entries are left out. */
  function rank(board, catId, period, mySlot, now) {
    const cat = CATEGORIES.find((c) => c.id === catId) || CATEGORIES[0];
    const today = U.dayKey(new Date(now || Date.now()));
    const recs = Object.values(board.recs).filter((r) => r.verified);
    const rows = order(recs.map((r) => ({ rec: r, slot: r.slot, name: r.name || "Unnamed player", value: score(r, cat, period, today, false), tieBreak: r.cur.xp, me: r.slot === mySlot })));
    const prevRows = order(recs.map((r) => ({ slot: r.slot, name: r.name || "", value: score(r, cat, period, today, true), tieBreak: r.cur.xp })).filter((x) => x.value !== null));
    rows.forEach((row, i) => {
      row.rank = i + 1;
      const p = prevRows.findIndex((x) => x.slot === row.slot);
      row.prevRank = p < 0 ? null : p + 1;
      row.move = p < 0 ? "new" : p + 1 - row.rank; // positive = moved up
    });
    return { cat, period, rows, unverified: Object.values(board.recs).filter((r) => !r.verified).map((r) => ({ slot: r.slot, name: r.name })) };
  }

  /* ---------- Live wiring ---------- */
  let cache = null, lastWrite = 0;
  function load() { cache = parse(LC.Storage.readRaw(BOARD_KEY)); return cache; }
  function persist() {
    const out = { v: 1, recs: {} };
    Object.values(cache.recs).forEach((r) => { out.recs[r.slot] = { slot: r.slot, pid: r.pid, name: r.name, color: r.color, title: r.title, created: r.created, updatedAt: r.updatedAt, cur: r.cur, days: r.days, sig: r.sig }; });
    return LC.Storage.writeRaw(BOARD_KEY, JSON.stringify(out));
  }
  function meta() {
    const p = S().profile;
    const t = LC.CONFIG.titles.find((x) => x.id === p.title);
    return { pid: p.pid, name: p.name || "Player", color: p.color, title: t ? t.name : "", created: S().createdAt };
  }
  /** Refresh my entry from the live save. Calling this again and again only overwrites the same entry. */
  function refresh(force) {
    if (!LC.state || !LC.Stats || LC.Storage.switching()) return null;
    const now = Date.now();
    if (!force && now - lastWrite < 5000) return cache && cache.recs[LC.Storage.slot()];
    lastWrite = now;
    load();
    const rec = update(cache, LC.Storage.slot(), LC.Stats.snapshot(), meta(), now);
    persist();
    return rec;
  }
  function remove(slot) { load(); delete cache.recs[slot]; persist(); }

  function init() {
    load();
    // A save copied into a second slot (a restored backup) gets its own id, so one save is never two players
    const slot = LC.Storage.slot();
    const clash = Object.values(cache.recs).some((r) => r.slot !== slot && r.pid === S().profile.pid);
    if (clash) { S().profile.pid = "p" + Date.now().toString(36) + Math.floor(Math.random() * 1e8).toString(36); LC.Storage.save(); }
    LC.bus.on("saved", () => refresh(false));
    LC.bus.on("reset", (d) => remove(d.slot));
    LC.bus.on("player:removed", (d) => remove(d.slot));
    LC.bus.on("profile", () => { if (S().profile.name) LC.Storage.syncPlayerName(S().profile.name); refresh(true); });
    if (S().profile.name) LC.Storage.syncPlayerName(S().profile.name);
    refresh(true);
  }

  LC.Board = {
    CATEGORIES, PERIODS, KEYS,
    parse, update, rank, score, baseline, signature, weekStart, monthStart,
    init, refresh, remove,
    board: () => cache || load(),
    view(catId, period) { refresh(true); return rank(cache, catId, period, LC.Storage.slot(), Date.now()); },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = LC.Board;
})(typeof window !== "undefined" ? window : globalThis);
