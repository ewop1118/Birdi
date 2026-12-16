/* Lucky City · storage.js
   Save system. One JSON document in localStorage. Every load is validated and merged onto
   a fresh default save, so missing, wrong-typed or corrupted fields can never crash the game. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const C = () => LC.CONFIG;

  const GAMES = ["slots", "blackjack", "roulette", "poker", "dice", "plinko"];

  /* Feature modules (stock exchange, sports, holdings...) keep their own section of the save.
     Each registers { key, def(), validate(raw) } so it is defaulted and checked like everything else. */
  const sections = [];
  function addSection(sec) { if (!sections.some((x) => x.key === sec.key)) sections.push(sec); }

  /** A random id for this save, so the leaderboard can tell one player's save from another's. */
  function newPid() { return "p" + Date.now().toString(36) + Math.floor(Math.random() * 1e8).toString(36); }

  function defaultState() {
    const games = {};
    GAMES.forEach((g) => (games[g] = { rounds: 0, wins: 0, losses: 0, pushes: 0, wagered: 0, net: 0, biggestWin: 0 }));
    const now = Date.now();
    const st = {
      v: 1,
      createdAt: now,
      lastSeen: now,
      profile: { name: "", pid: newPid(), color: C().avatarColors[0], title: "newcomer", tutorialDone: false },
      wallet: {
        balance: C().startingBalance,
        vault: 0,
        gamblingWon: 0,      // sum of net profit from winning rounds
        gamblingLost: 0,     // sum of net loss from losing rounds
        wagesEarned: 0,
        rewardsEarned: 0,
        totalWagered: 0,
        totalBets: 0,
        biggestWin: 0,
        biggestLoss: 0,
        peakBalance: C().startingBalance,
        peakNetWorth: C().startingBalance,
        staked: 0,           // bets on the table in rounds that haven't settled yet
      },
      // Every wallet movement by category (see economy.js). opening = cash at the start of tracking.
      ledger: { opening: C().startingBalance, since: now, migrated: false, n: 0, last: 0, in: {}, out: {} },
      // Time spent with the game open and visible, in seconds, and how many times it was opened
      play: { secs: 0, sessions: 0, last: 0 },
      xp: 0,
      games,
      counters: {
        blackjacks: 0, doubles: 0, splitWins: 0, royalFlushes: 0, straightHits: 0, exactHits: 0,
        sevens: 0, fiveKinds: 0, timesBroke: 0, brokeRecovered: 0, levelUps: 0,
        dailyClaims: 0, challengesDone: 0, maxWinStreak: 0, winStreak: 0, vaultDeposits: 0,
      },
      history: [],
      jobs: { current: null, totalShifts: 0, records: {}, shiftType: "regular" }, // records[id] = { shifts, good, best, bestScore, earned, xp, goals, hiredAt }
      majorWins: [],  // hall of fame: big wins and jackpots
      achievements: {},                                      // id -> timestamp
      // daily reward and challenges run on the city calendar: cday = city day of the last claim,
      // live = city hours played today, broke = a whole day was played without claiming (streak resets)
      daily: { lastClaim: "", streak: 0, challengeDay: "", challenges: [], cday: 0, live: 0, broke: false },
      broke: { active: false, since: 0 },
      cosmetics: { theme: "classic" },
      settings: { sound: true, volume: 0.7, motion: "auto", confirmBigBets: true, autoTips: true },
      active: {},     // in-progress multi-step rounds (blackjack, poker) so a reload never loses a bet
      lastResults: {},// small per-game memory (e.g. roulette numbers, last bet)
    };
    sections.forEach((sec) => (st[sec.key] = sec.def()));
    return st;
  }

  /* ---------- Validation ---------- */
  function num(v, def, min, max) {
    if (typeof v !== "number" || !isFinite(v)) return def;
    if (min != null && v < min) return min;
    if (max != null && v > max) return max;
    return v;
  }
  /** Copy fields from src onto a default template, keeping the template's types. */
  function mergeTyped(tpl, src) {
    if (!src || typeof src !== "object" || Array.isArray(src)) return tpl;
    for (const k in tpl) {
      const d = tpl[k], s = src[k];
      if (s === undefined) continue;
      if (typeof d === "number") tpl[k] = num(s, d);
      else if (typeof d === "boolean") tpl[k] = typeof s === "boolean" ? s : d;
      else if (typeof d === "string") tpl[k] = typeof s === "string" ? s.slice(0, 200) : d;
      else if (d === null) tpl[k] = s;
      else if (Array.isArray(d)) tpl[k] = Array.isArray(s) ? s : d;
      else if (typeof d === "object") {
        // Empty templates are free-form maps (job records, achievements...): keep them, validated below
        if (!Object.keys(d).length) tpl[k] = s && typeof s === "object" && !Array.isArray(s) ? s : d;
        else tpl[k] = mergeTyped(d, s);
      }
    }
    return tpl;
  }

  function validate(raw) {
    const s = mergeTyped(defaultState(), raw);
    // Wallet: never negative, always whole dollars
    const w = s.wallet;
    for (const k in w) w[k] = Math.max(0, Math.round(num(w[k], 0)));
    s.xp = Math.max(0, Math.round(num(s.xp, 0)));
    // Extra game keys from old saves are dropped; missing ones were defaulted
    GAMES.forEach((g) => { for (const k in s.games[g]) s.games[g][k] = num(s.games[g][k], 0); });
    for (const k in s.counters) s.counters[k] = Math.max(0, Math.round(num(s.counters[k], 0)));
    // History: keep only well-formed entries
    s.history = (Array.isArray(s.history) ? s.history : [])
      .filter((h) => h && typeof h === "object" && typeof h.game === "string" && isFinite(h.bet) && isFinite(h.payout))
      .slice(0, C().historyLimit)
      .map((h) => ({ t: num(h.t, Date.now()), game: h.game.slice(0, 20), bet: Math.round(h.bet), payout: Math.round(h.payout), net: Math.round(h.payout - h.bet), detail: String(h.detail || "").slice(0, 120) }));
    // Jobs
    const jobIds = C().jobs.map((j) => j.id);
    if (s.jobs.current !== null && !jobIds.includes(s.jobs.current)) s.jobs.current = null;
    const recs = {};
    if (s.jobs.records && typeof s.jobs.records === "object") {
      jobIds.forEach((id) => {
        const r = s.jobs.records[id];
        if (r && typeof r === "object") {
          const good = Math.round(num(r.good, 0, 0));
          const goals = {};
          if (r.goals && typeof r.goals === "object" && !Array.isArray(r.goals)) for (const g in r.goals) if (/^[a-z0-9_]{1,24}$/.test(g) && r.goals[g]) goals[g] = 1;
          recs[id] = {
            shifts: Math.round(num(r.shifts, 0, 0)), good, best: num(r.best, 0, 0, 1), bestScore: Math.round(num(r.bestScore, 0, 0)),
            earned: Math.round(num(r.earned, 0, 0)),
            // Saves from before careers had job XP: 100 XP per good shift keeps the same rank
            xp: Math.round(num(r.xp, good * 100, 0)),
            goals, hiredAt: num(r.hiredAt, 0, 0),
          };
        }
      });
    }
    s.jobs.records = recs;
    s.jobs.totalShifts = Math.max(0, Math.round(num(s.jobs.totalShifts, 0)));
    if (!C().shiftTypes.some((t) => t.id === s.jobs.shiftType)) s.jobs.shiftType = "regular";
    // Hall of fame
    s.majorWins = (Array.isArray(s.majorWins) ? s.majorWins : [])
      .filter((m) => m && typeof m === "object" && typeof m.game === "string" && isFinite(m.bet) && isFinite(m.payout) && m.bet > 0)
      .slice(0, C().celebrate.keep)
      .map((m) => ({ t: num(m.t, Date.now()), game: m.game.slice(0, 20), bet: Math.round(m.bet), payout: Math.round(m.payout), tier: m.tier === "jackpot" ? "jackpot" : "big", detail: String(m.detail || "").slice(0, 120) }));
    // Achievements: id -> timestamp
    const ach = {};
    if (s.achievements && typeof s.achievements === "object") for (const k in s.achievements) if (typeof k === "string" && isFinite(s.achievements[k])) ach[k] = s.achievements[k];
    s.achievements = ach;
    // Daily challenges
    s.daily.cday = Math.max(0, Math.round(num(s.daily.cday, 0)));
    s.daily.live = Math.max(0, Math.min(24, Math.round(num(s.daily.live, 0))));
    s.daily.streak = Math.max(0, Math.round(num(s.daily.streak, 0)));
    s.daily.challenges = (Array.isArray(s.daily.challenges) ? s.daily.challenges : [])
      .filter((c) => c && typeof c.id === "string")
      .map((c) => ({ id: c.id, progress: num(c.progress, 0, 0), done: !!c.done, claimed: !!c.claimed }))
      .slice(0, 5);
    // Settings
    s.settings.volume = num(s.settings.volume, 0.7, 0, 1);
    if (!["auto", "reduced", "full"].includes(s.settings.motion)) s.settings.motion = "auto";
    if (!C().themes.some((t) => t.id === s.cosmetics.theme)) s.cosmetics.theme = "classic";
    if (!C().titles.some((t) => t.id === s.profile.title)) s.profile.title = "newcomer";
    if (!/^#[0-9a-f]{6}$/i.test(s.profile.color)) s.profile.color = C().avatarColors[0];
    s.profile.name = s.profile.name.replace(/[<>]/g, "").slice(0, 18);
    if (!s.active || typeof s.active !== "object" || Array.isArray(s.active)) s.active = {};
    if (!s.lastResults || typeof s.lastResults !== "object" || Array.isArray(s.lastResults)) s.lastResults = {};
    if (!/^p[a-z0-9]{4,24}$/.test(s.profile.pid)) s.profile.pid = newPid();
    sanitizeRounds(s);
    // Money on the table is whatever the saved rounds in progress hold, never a stored guess
    const a = s.active;
    s.wallet.staked = (a.blackjack ? a.blackjack.totalBet : 0) + (a.poker ? a.poker.bet : 0) +
      (a.pending ? Object.keys(a.pending).reduce((t, k) => t + a.pending[k].bet, 0) : 0);
    s.play.secs = Math.max(0, Math.round(num(s.play.secs, 0))); s.play.sessions = Math.max(0, Math.round(num(s.play.sessions, 0)));
    sections.forEach((sec) => {
      try { s[sec.key] = raw && raw[sec.key] !== undefined ? sec.validate(raw[sec.key], s) : sec.def(); }
      catch (e) { s[sec.key] = sec.def(); }
    });
    validLedger(s, raw);
    return s;
  }


  /** The ledger: whole, non-negative dollars in known categories only. A save from before the ledger
      starts one from its lifetime counters, and its opening balance covers whatever came before. */
  function validLedger(s, raw) {
    const E = LC.Economy, L = s.ledger;
    const clean = (book, list) => { const o = {}; list.forEach((k) => { const v = Math.round(num(book && book[k], 0)); if (v > 0) o[k] = v; }); return o; };
    const IN = E ? E.LEDGER_IN : [], OUT = E ? E.LEDGER_OUT : [];
    if (!raw || !raw.ledger || typeof raw.ledger !== "object") {
      const w = s.wallet;
      L.in = clean({ wages: w.wagesEarned, rewards: w.rewardsEarned, casino: w.gamblingWon,
        income: s.holdings && s.holdings.stats ? s.holdings.stats.collected : 0, dividends: s.lcx && s.lcx.real ? s.lcx.real.divs : 0 }, IN);
      L.out = clean({ casino: w.gamblingLost }, OUT);
      const sum = (b) => Object.keys(b).reduce((t, k) => t + b[k], 0);
      L.opening = w.balance + w.vault + w.staked - sum(L.in) + sum(L.out);
      L.migrated = !!raw; L.since = raw ? Date.now() : s.createdAt; L.n = 0;
    } else {
      L.in = clean(L.in, IN); L.out = clean(L.out, OUT);
      L.opening = Math.round(num(L.opening, C().startingBalance));
      L.n = Math.max(0, Math.round(num(L.n, 0)));
    }
  }

  /** In-progress rounds and per-game memory: drop anything malformed rather than crash a game screen. */
  const CARD = /^(10|[2-9JQKA])[shdc]$/;
  const isCards = (a, min) => Array.isArray(a) && a.length >= (min || 0) && a.every((c) => typeof c === "string" && CARD.test(c));
  const posInt = (n) => typeof n === "number" && isFinite(n) && n >= 0 && Math.round(n) === n;
  function sanitizeRounds(s) {
    const a = s.active, r = s.lastResults;
    const bj = a.blackjack;
    if (bj !== undefined && !(bj && isCards(bj.dealer, 2) && Array.isArray(bj.hands) && bj.hands.length >= 1 && bj.hands.length <= 2 &&
      bj.hands.every((h) => h && isCards(h.cards, 1) && posInt(h.bet) && h.bet > 0) && posInt(bj.totalBet) && posInt(bj.idx) && bj.idx < bj.hands.length &&
      ["player", "dealer"].includes(bj.phase))) delete a.blackjack;
    const pk = a.poker;
    if (pk !== undefined && !(pk && isCards(pk.hand, 5) && pk.hand.length === 5 && isCards(pk.deck, 5) && posInt(pk.bet) && pk.bet > 0 &&
      Array.isArray(pk.held) && pk.held.length === 5 && pk.phase === "draw")) delete a.poker;
    if (a.pending !== undefined) {
      const ok = {};
      if (a.pending && typeof a.pending === "object") for (const g of Object.keys(a.pending).slice(0, 60)) {
        if (!GAMES.includes(g.split(":")[0]) || !/^[a-z]+(:[a-z0-9]{1,24})?$/.test(g)) continue;
        const p = a.pending[g];
        if (p && posInt(p.bet) && posInt(p.payout)) ok[g] = { bet: p.bet, payout: p.payout, detail: String(p.detail || "").slice(0, 120), tags: Array.isArray(p.tags) ? p.tags.filter((t) => typeof t === "string") : [] };
      }
      if (Object.keys(ok).length) a.pending = ok; else delete a.pending;
    }
    for (const k in a) if (!["blackjack", "poker", "pending"].includes(k)) delete a[k];
    const symIds = C().games.slots.symbols.map((x) => x.id);
    if (r.slotsGrid !== undefined && !(Array.isArray(r.slotsGrid) && r.slotsGrid.length === 5 && r.slotsGrid.every((c) => Array.isArray(c) && c.length === 3 && c.every((id) => symIds.includes(id))))) delete r.slotsGrid;
    if (r.rouletteNums !== undefined) r.rouletteNums = Array.isArray(r.rouletteNums) ? r.rouletteNums.filter((n) => posInt(n) && n <= 36).slice(0, 20) : [];
    if (r.rouletteBets !== undefined) {
      const ok = {};
      if (r.rouletteBets && typeof r.rouletteBets === "object") for (const k in r.rouletteBets) {
        if (/^(n([0-9]|[12][0-9]|3[0-6])|red|black|odd|even|low|high|d[123]|c[123])$/.test(k) && posInt(r.rouletteBets[k]) && r.rouletteBets[k] > 0) ok[k] = r.rouletteBets[k];
      }
      r.rouletteBets = ok;
    }
    if (r.dice !== undefined && (!r.dice || typeof r.dice !== "object")) delete r.dice;
    else if (r.dice && r.dice.last && !(Array.isArray(r.dice.last) && r.dice.last.length === 2 && r.dice.last.every((d) => posInt(d) && d >= 1 && d <= 6))) delete r.dice.last;
    if (r.plinko !== undefined) {
      const p = r.plinko && typeof r.plinko === "object" ? r.plinko : {};
      const rowsOk = C().games.plinko.rows.includes(p.rows);
      const riskOk = ["low", "medium", "high"].includes(p.risk);
      r.plinko = {
        rows: rowsOk ? p.rows : 12, risk: riskOk ? p.risk : "medium", balls: [1, 5, 10, 25].includes(p.balls) ? p.balls : 1,
        recent: (Array.isArray(p.recent) ? p.recent : []).filter((x) => x && isFinite(x.m) && x.m >= 0 && x.m <= 10000 && posInt(x.k) && C().games.plinko.rows.includes(x.rows)).slice(0, 10)
          .map((x) => ({ m: x.m, k: x.k, rows: x.rows, risk: ["low", "medium", "high"].includes(x.risk) ? x.risk : "medium", win: posInt(x.win) ? x.win : 0 })),
      };
    }
    ["slotsBet", "bjBet", "pokerBet", "diceBet", "plinkoBet"].forEach((k) => { if (r[k] !== undefined && !(posInt(r[k]) && r[k] > 0)) delete r[k]; });
  }

  /* ---------- Persistence ---------- */
  let available = true, saveTimer = null;
  function storage() {
    try { return root.localStorage; } catch (e) { return null; }
  }

  /* ---------- Players on this device ----------
     Several people can share one browser (a family Chromebook, a classroom). Each player has their
     own save slot. The first slot keeps the original save key, so existing saves carry on unchanged. */
  const PLAYERS_KEY = "luckycity:v1:players";
  function readPlayers() {
    const ls = storage();
    let p = null;
    try { p = ls ? JSON.parse(ls.getItem(PLAYERS_KEY) || "null") : null; } catch (e) { p = null; }
    const list = (p && Array.isArray(p.list) ? p.list : []).filter((x) => x && /^(main|s[a-z0-9]{3,16})$/.test(x.id))
      .map((x) => ({ id: x.id, name: String(x.name || "").replace(/[<>]/g, "").slice(0, 18), created: num(x.created, 0, 0) }));
    if (!list.some((x) => x.id === "main")) list.unshift({ id: "main", name: "", created: 0 });
    const seen = new Set(), uniq = list.filter((x) => !seen.has(x.id) && seen.add(x.id)).slice(0, 8);
    const active = p && uniq.some((x) => x.id === p.active) ? p.active : "main";
    return { active, list: uniq };
  }
  function writePlayers(p) { const ls = storage(); try { if (ls) ls.setItem(PLAYERS_KEY, JSON.stringify(p)); return true; } catch (e) { return false; } }
  const slotKey = (id) => (id === "main" ? C().saveKey : C().saveKey + ":" + id);
  // The slot is fixed when the page loads. After a switch the page reloads, and nothing more is
  // saved from the old page, so one player's game can never be written into another's slot.
  let pinnedSlot = null, switching = false;

  const Storage = (LC.Storage = {
    defaultState,
    validate,
    addSection,
    available: () => available,

    /** Returns { state, status } where status is "new" | "loaded" | "recovered" | "unavailable" */
    load() {
      const ls = storage();
      if (!ls) { available = false; return { state: defaultState(), status: "unavailable" }; }
      let raw;
      try { raw = ls.getItem(Storage.key()); } catch (e) { available = false; return { state: defaultState(), status: "unavailable" }; }
      if (!raw) return { state: defaultState(), status: "new" };
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") throw new Error("not an object");
        return { state: validate(parsed), status: "loaded" };
      } catch (e) {
        // Keep the broken save for inspection, then start fresh instead of crashing.
        try { ls.setItem(Storage.key() + ":corrupt", raw); } catch (_) { /* full */ }
        return { state: defaultState(), status: "recovered" };
      }
    },

    saveNow() {
      clearTimeout(saveTimer); saveTimer = null;
      if (!LC.state || switching) return false;
      const ls = storage();
      if (!ls) { available = false; return false; }
      try {
        LC.state.lastSeen = Date.now();
        ls.setItem(Storage.key(), JSON.stringify(LC.state));
        available = true;
        LC.bus.emit("saved");
        return true;
      } catch (e) {
        if (available) LC.bus.emit("storage:error", e);
        available = false;
        return false;
      }
    },

    /** Batched save: many changes in one tick become one write. */
    save() {
      if (saveTimer) return;
      saveTimer = setTimeout(() => Storage.saveNow(), 120);
    },

    reset() {
      const ls = storage();
      try { if (ls) ls.removeItem(Storage.key()); } catch (e) { /* ignore */ }
      LC.bus.emit("reset", { slot: Storage.slot() });
      LC.state = defaultState();
      Storage.saveNow();
    },

    /** The save key of the player who is playing now. */
    key: () => slotKey(Storage.slot()),
    slot: () => (pinnedSlot || (pinnedSlot = readPlayers().active)),
    players: () => readPlayers(),
    /** Make a new player on this device. Their game starts fresh; the page reloads into it. */
    addPlayer(name) {
      const p = readPlayers();
      if (p.list.length >= 8) return { ok: false, reason: "This device already has 8 players." };
      const id = "s" + Date.now().toString(36).slice(-6) + Math.floor(Math.random() * 1296).toString(36);
      p.list.push({ id, name: String(name || "").replace(/[<>]/g, "").trim().slice(0, 18), created: Date.now() });
      Storage.saveNow();
      p.active = id;
      if (!writePlayers(p)) return { ok: false, reason: "This browser won't let the game save." };
      switching = true;
      return { ok: true, id };
    },
    switchPlayer(id) {
      const p = readPlayers();
      if (!p.list.some((x) => x.id === id)) return false;
      Storage.saveNow();
      p.active = id;
      if (!writePlayers(p)) return false;
      switching = true;
      return true;
    },
    switching: () => switching,
    /** Remove another player's save from this device (never the one playing now). */
    removePlayer(id) {
      const p = readPlayers();
      if (id === Storage.slot() || id === "main" || !p.list.some((x) => x.id === id)) return false;
      const ls = storage();
      try { if (ls) ls.removeItem(slotKey(id)); } catch (e) { /* ignore */ }
      p.list = p.list.filter((x) => x.id !== id);
      writePlayers(p);
      LC.bus.emit("player:removed", { slot: id });
      return true;
    },
    /** Keep the name shown in the player switcher in step with the profile. */
    syncPlayerName(name) {
      const p = readPlayers(), me = p.list.find((x) => x.id === Storage.slot());
      if (me && me.name !== name) { me.name = name; writePlayers(p); }
    },
    readRaw(key) { const ls = storage(); try { return ls ? ls.getItem(key) : null; } catch (e) { return null; } },
    writeRaw(key, val) { const ls = storage(); try { if (ls) { ls.setItem(key, val); return true; } } catch (e) { /* full */ } return false; },

    exportString() {
      return btoa(unescape(encodeURIComponent(JSON.stringify(LC.state))));
    },
    importString(str) {
      const json = decodeURIComponent(escape(atob(String(str).trim())));
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== "object" || !parsed.wallet) throw new Error("That doesn't look like a Lucky City save.");
      LC.state = validate(parsed);
      Storage.saveNow();
      return LC.state;
    },
  });

  if (typeof module !== "undefined" && module.exports) module.exports = Storage;
})(typeof window !== "undefined" ? window : globalThis);
