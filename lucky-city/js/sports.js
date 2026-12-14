/* Lucky City · sports.js
   The Lucky City Sports Exchange: four fictional leagues, a match simulator for each sport,
   standings, team pages and predictions. Every team, player and league is invented.
   Predictions use practice credits that can't be bought, sold or moved to any wallet, and the
   casino wallet and stock portfolio can't be used here. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;
  const CF = () => LC.CONFIG.sports;
  const ic = (n) => LC.UI.icon(n);

  /* ---------- Leagues (fictional) ---------- */
  const T = (id, name, c1, c2, off, def) => ({ id, name, c1, c2, off, def });
  const LEAGUES = {
    LPL: { id: "LPL", name: "Lucky Pro League", sport: "football", sportName: "Football", unit: "pts", periods: ["Q1", "Q2", "Q3", "Q4"], otName: "Overtime", draws: false,
      teams: [T("MIA", "Miami Sharks", "#00b3b8", "#ff7a3d", 82, 76), T("CHI", "Chicago Wolves", "#3d4f7a", "#c9d1dc", 78, 83), T("NYE", "New York Empire", "#1f4fd8", "#e6e6e6", 85, 74),
        T("DAL", "Dallas Outlaws", "#b3122e", "#f6dc8a", 76, 79), T("LAS", "Los Angeles Stars", "#7b3fe4", "#ffd23f", 80, 78), T("BOS", "Boston Revolution", "#0e6b3a", "#e8e2d0", 74, 81)] },
    LBA: { id: "LBA", name: "Lucky Basketball Association", sport: "basketball", sportName: "Basketball", unit: "pts", periods: ["Q1", "Q2", "Q3", "Q4"], otName: "Overtime", draws: false,
      teams: [T("MHW", "Miami Heatwave", "#e0445e", "#ffb02e", 84, 78), T("BKN", "Brooklyn Kings", "#1a1a1a", "#d4af37", 80, 82), T("LVJ", "Las Vegas Jackpots", "#d4af37", "#2b2b2b", 86, 72),
        T("CHT", "Chicago Towers", "#c8102e", "#e6e6e6", 77, 80), T("SEA", "Seattle Stormbreakers", "#0f6b5a", "#9fe3e0", 79, 79), T("ATL", "Atlanta Flight", "#e35205", "#14213d", 81, 76)] },
    LBL: { id: "LBL", name: "Lucky Baseball League", sport: "baseball", sportName: "Baseball", unit: "runs", periods: ["1", "2", "3", "4", "5", "6", "7", "8", "9"], otName: "Extra innings", draws: false,
      teams: [T("NYK", "New York Knights", "#0b2a5b", "#c9d1dc", 82, 79), T("MWV", "Miami Waves", "#19c6c6", "#ff6b3d", 78, 77), T("DLH", "Dallas Longhorns", "#bf5700", "#f4efe3", 80, 81),
        T("LAC", "Los Angeles Comets", "#2340a8", "#ffd23f", 84, 75), T("BHR", "Boston Harbor", "#123b2e", "#e0445e", 76, 83), T("PHX", "Phoenix Scorpions", "#7a1f3d", "#ff9f1c", 79, 78)] },
    LSL: { id: "LSL", name: "Lucky Soccer League", sport: "soccer", sportName: "Soccer", unit: "goals", periods: ["1st half", "2nd half"], otName: "Extra time", draws: true,
      teams: [T("LCF", "Lucky City FC", "#d4af37", "#111111", 83, 80), T("HBA", "Harbor Athletic", "#1d5fbf", "#ffffff", 79, 81), T("NSU", "Northside United", "#c8102e", "#ffffff", 81, 77),
        T("RVR", "Riverside Rovers", "#2f9e44", "#f6dc8a", 77, 79), T("GBS", "Golden Bay SC", "#ff9f1c", "#14213d", 80, 76), T("EGW", "Eastgate Wanderers", "#5b2a86", "#9fe3e0", 75, 82)] },
  };
  const LIDS = Object.keys(LEAGUES);
  const POS = { football: ["QB", "RB", "WR"], basketball: ["G", "F", "C"], baseball: ["P", "SS", "CF"], soccer: ["FW", "MF", "GK"] };
  const FIRST = ["Jalen", "Marco", "Theo", "Andre", "Kai", "Luca", "Rafael", "Dante", "Owen", "Mateo", "Isaiah", "Niko", "Elias", "Tobias", "Ravi", "Jonah", "Cyrus", "Felix", "Omar", "Rowan", "Silas", "Malik", "Hugo", "Leon"];
  const LAST = ["Cross", "Vance", "Okafor", "Reyes", "Lindqvist", "Hart", "Moreau", "Kimura", "Bishop", "Navarro", "Sterling", "Achebe", "Quinn", "Delgado", "Holt", "Petrov", "Vega", "Mercer", "Osei", "Calloway", "Brandt", "Ferreira", "Lowe", "Takeda"];

  function roster(lg, team) {
    const rnd = U.seeded(U.hash("roster-" + lg.id + team.id));
    return POS[lg.sport].map((pos) => ({ name: FIRST[Math.floor(rnd() * FIRST.length)] + " " + LAST[Math.floor(rnd() * LAST.length)], pos }));
  }
  const teamDef = (lid, tid) => LEAGUES[lid].teams.find((t) => t.id === tid);

  /* ---------- Season state ---------- */
  function schedule(ids, rnd) {
    // double round robin (circle method), shuffled team order
    const t = U.shuffle(ids.slice(), rnd), n = t.length, rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const games = [];
      for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; games.push(r % 2 ? [a, b] : [b, a]); }
      rounds.push(games);
      t.splice(1, 0, t.pop());
    }
    return rounds.concat(rounds.map((g) => g.map(([h, a]) => [a, h])));
  }
  function newSeason(lid, season, prev) {
    const lg = LEAGUES[lid], rnd = U.seeded(U.hash(lid + "-season-" + season + "-" + (S() ? S().createdAt : 1)));
    const table = {}, ratings = {}, stats = {};
    lg.teams.forEach((t) => {
      table[t.id] = { w: 0, l: 0, t: 0, pf: 0, pa: 0, form: [] };
      const p = prev && prev.ratings && prev.ratings[t.id];
      // teams change a little between seasons
      ratings[t.id] = { off: U.clamp(Math.round((p ? p.off : t.off) + (rnd() - 0.5) * 6), 68, 92), def: U.clamp(Math.round((p ? p.def : t.def) + (rnd() - 0.5) * 6), 68, 92) };
      stats[t.id] = [0, 0, 0];
    });
    return { season, round: 0, sched: schedule(lg.teams.map((t) => t.id), rnd), results: [], table, ratings, stats, playoffs: null, champs: prev ? prev.champs : [] };
  }

  /* ---------- Simulation ---------- */
  function strength(lid, L, h, a) {
    const rh = L.ratings[h], ra = L.ratings[a], sp = LEAGUES[lid].sport;
    // Many scoring chances average out luck, so high-scoring sports need a gentler rating effect
    const home = sp === "basketball" ? 1.008 : 1.04, k = sp === "basketball" ? 260 : sp === "football" ? 55 : 45;
    return { h: Math.exp((rh.off - ra.def) / k) * home, a: Math.exp((ra.off - rh.def) / k) / home };
  }
  function poisson(l, rnd) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rnd(); } while (p > L && k < 30); return k - 1; }

  /** Simulate one game. Returns { hs, as, ot, first, events:[{t,side,pts,text,hs,as}] }. t runs 0..1 (or past 1 in overtime). */
  function simulate(lid, L, h, a, rnd, knockout) {
    const lg = LEAGUES[lid], st = strength(lid, L, h, a), ev = [];
    let hs = 0, as = 0, ot = false;
    const who = (side) => { const team = side === "h" ? h : a, r = roster(lg, teamDef(lid, team)); const w = rnd(); return r[w < 0.55 ? 0 : w < 0.85 ? 1 : 2]; };
    const add = (t, side, pts, text, pl) => { if (side === "h") hs += pts; else as += pts; ev.push({ t, side, pts, text, pl: pl ? pl.name : null, hs, as }); };
    if (lg.sport === "football") {
      const drive = (eff) => { const td = U.clamp(0.17 * eff, 0.05, 0.4), fg = 0.13; const r = rnd(); return r < td ? 7 : r < td + fg ? 3 : 0; };
      const order = rnd() < 0.5 ? ["h", "a"] : ["a", "h"];
      for (let i = 0; i < 11; i++) for (let j = 0; j < 2; j++) {
        const side = order[j], pts = drive(st[side]); if (!pts) continue;
        const p = who(side), t = (i + j * 0.5 + rnd() * 0.4) / 11;
        add(Math.min(0.999, t), side, pts, pts === 7 ? (p.pos === "QB" ? p.name + " throws a touchdown pass" : p.name + " runs it in for a touchdown") : "Field goal is good", pts === 7 ? p : null);
      }
      if (hs === as) { ot = true; let k = 0; while (hs === as && k < 6) { const side = k % 2 ? "a" : "h"; const pts = drive(st[side] * 1.2); if (pts) add(1 + 0.02 * (k + 1), side, pts === 7 ? 6 : 3, pts === 7 ? "Walk-off touchdown in overtime!" : "Overtime field goal!", who(side)); k++; } if (hs === as) add(1.15, st.h >= st.a ? "h" : "a", 3, "Field goal wins it in double overtime", null); }
    } else if (lg.sport === "basketball") {
      const chunk = (side, t, mult) => {
        const pts = poisson(4.35 * st[side] * mult, rnd); if (!pts) return;
        const p = who(side), r = rnd();
        add(t, side, pts, pts >= 6 ? p.name + " goes on a " + pts + "-point run" : pts >= 3 && r < 0.5 ? p.name + " drains a three" : p.name + " scores inside", p);
      };
      for (let i = 0; i < 24; i++) { chunk("h", (i + 0.3 + rnd() * 0.4) / 24, 1); chunk("a", (i + 0.3 + rnd() * 0.4) / 24, 1); }
      let o = 0; while (hs === as && o < 4) { ot = true; for (let i = 0; i < 3; i++) { chunk("h", 1 + o * 0.11 + i * 0.035, 0.85); chunk("a", 1 + o * 0.11 + i * 0.035 + 0.015, 0.85); } o++; }
      if (hs === as) add(1.5, st.h >= st.a ? "h" : "a", 1, "Free throw at the buzzer", null);
    } else if (lg.sport === "baseball") {
      const half = (side, inn) => { const r = poisson(0.5 * st[side], rnd); if (!r) return; const p = who(side); add(inn, side, r, r >= 2 && rnd() < 0.45 ? p.name + " hits a " + (r >= 4 ? "grand slam" : r + "-run homer") : p.name + " drives in " + (r === 1 ? "a run" : r + " runs"), p); };
      for (let i = 0; i < 9; i++) { half("a", (i + 0.25) / 9); if (!(i === 8 && hs > as)) half("h", (i + 0.7) / 9); }
      let x = 0; while (hs === as && x < 6) { ot = true; half("a", 1 + x * 0.06); half("h", 1 + x * 0.06 + 0.03); x++; }
      if (hs === as) add(1.4, st.h >= st.a ? "h" : "a", 1, "Walk-off single in the 16th!", null);
    } else {
      const goals = (side, from, to, mult) => { const n = poisson(1.35 * st[side] * mult, rnd); for (let i = 0; i < n; i++) { const p = who(side); ev.push({ t: from + rnd() * (to - from), side, pts: 1, text: p.name + (rnd() < 0.25 ? " scores a header!" : rnd() < 0.5 ? " curls it into the corner" : " finishes from close range"), pl: p.name }); } };
      goals("h", 0.01, 1, 1); goals("a", 0.01, 1, 1);
      ev.sort((x, y) => x.t - y.t);
      ev.forEach((e) => { if (e.side === "h") hs++; else as++; e.hs = hs; e.as = as; });
      if (knockout && hs === as) {
        ot = true;
        const before = ev.length; goals("h", 1.0, 1.33, 0.33); goals("a", 1.0, 1.33, 0.33);
        const extra = ev.splice(before).sort((x, y) => x.t - y.t); extra.forEach((e) => { if (e.side === "h") hs++; else as++; e.hs = hs; e.as = as; ev.push(e); });
        if (hs === as) { const w = rnd() < st.h / (st.h + st.a) ? "h" : "a"; ev.push({ t: 1.4, side: w, pts: 0, text: "Wins the penalty shootout!", pl: null, hs, as, pens: true }); return { hs, as, ot, first: ev[0] && ev[0].pts ? ev[0].side : null, events: ev, pens: w }; }
      }
    }
    ev.sort((x, y) => x.t - y.t);
    const firstScore = ev.find((e) => e.pts > 0);
    return { hs, as, ot, first: firstScore ? firstScore.side : null, events: ev };
  }
  function winner(r) { return r.pens || (r.hs > r.as ? "h" : r.as > r.hs ? "a" : "d"); }

  /* ---------- Odds (Monte Carlo of the same simulator) ---------- */
  const oddsCache = {};
  function market(lid, h, a, knockout) {
    const L = lg(lid), key = lid + L.season + "-" + L.round + h + a + (knockout ? "k" : "") + (L.playoffs ? L.playoffs.stage : "");
    if (oddsCache[key]) return oddsCache[key];
    const rnd = U.seeded(U.hash(key + S().createdAt)), N = 500;
    const c = { h: 0, a: 0, d: 0, ot: 0, fh: 0, fa: 0, none: 0, scores: {} };
    for (let i = 0; i < N; i++) {
      const r = simulate(lid, L, h, a, rnd, knockout), w = winner(r);
      c[w]++; if (r.ot) c.ot++;
      if (r.first === "h") c.fh++; else if (r.first === "a") c.fa++; else c.none++;
      const k = r.hs + "-" + r.as; c.scores[k] = (c.scores[k] || 0) + 1;
    }
    const m = CF().margin, odd = (p) => Math.max(1.02, Math.round((1 - m) / Math.max(p, 0.004) * 100) / 100);
    const p = (n) => (n + 0.5) / (N + 1);
    const top = Object.entries(c.scores).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([s, n]) => ({ s, p: p(n), odds: Math.min(150, odd(p(n))) }));
    const out = { win: { h: odd(p(c.h)), a: odd(p(c.a)), d: LEAGUES[lid].draws && !knockout ? odd(p(c.d)) : null }, prob: { h: c.h / N, a: c.a / N, d: c.d / N, ot: c.ot / N, fh: c.fh / N, fa: c.fa / N },
      ot: { y: odd(p(c.ot)), n: odd(p(N - c.ot)) }, first: { h: odd(p(c.fh)), a: odd(p(c.fa)) }, scores: top, scoreOdds: (s) => { const n = c.scores[s] || 0; return Math.min(150, odd(p(n))); } };
    oddsCache[key] = out;
    return out;
  }

  /* ---------- Save section ---------- */
  function defState() {
    const leagues = {}; LIDS.forEach((l) => (leagues[l] = null));
    return { leagues, credits: CF().startCredits, preds: [], rec: { right: 0, wrong: 0, staked: 0, won: 0, types: {} }, topUpDay: 0, league: "LPL" };
  }
  LC.Storage.addSection({
    key: "sports",
    def: defState,
    validate(raw) {
      const d = defState();
      if (!raw || typeof raw !== "object") return d;
      const fin = (n) => typeof n === "number" && isFinite(n);
      d.credits = fin(raw.credits) ? Math.max(0, Math.round(raw.credits)) : d.credits;
      d.topUpDay = fin(raw.topUpDay) ? raw.topUpDay : 0;
      d.league = LEAGUES[raw.league] ? raw.league : "LPL";
      if (raw.rec && typeof raw.rec === "object") { ["right", "wrong", "staked", "won"].forEach((k) => (d.rec[k] = fin(raw.rec[k]) ? Math.max(0, Math.round(raw.rec[k])) : 0)); if (raw.rec.types && typeof raw.rec.types === "object") for (const k of ["win", "score", "first", "ot", "champ"]) { const t = raw.rec.types[k]; if (t) d.rec.types[k] = { right: Math.max(0, Math.round(t.right || 0)), wrong: Math.max(0, Math.round(t.wrong || 0)) }; } }
      d.preds = (Array.isArray(raw.preds) ? raw.preds : []).filter((p) => p && LEAGUES[p.lid] && typeof p.type === "string" && fin(p.stake) && p.stake > 0 && fin(p.odds)).slice(0, 120)
        .map((p) => ({ pid: String(p.pid).slice(0, 20), lid: p.lid, key: String(p.key || "").slice(0, 40), type: p.type, pick: String(p.pick).slice(0, 10), stake: Math.round(p.stake), odds: p.odds, status: ["open", "won", "lost", "void"].includes(p.status) ? p.status : "open", payout: fin(p.payout) ? p.payout : 0, label: String(p.label || "").slice(0, 120), season: fin(p.season) ? p.season : 0, t: fin(p.t) ? p.t : 0 }));
      LIDS.forEach((lid) => { const L = raw.leagues && raw.leagues[lid]; d.leagues[lid] = validLeague(lid, L); });
      return d;
    },
  });
  function validLeague(lid, L) {
    try {
      const ids = LEAGUES[lid].teams.map((t) => t.id);
      if (!L || !Array.isArray(L.sched) || L.sched.length !== 10 || !L.table || !L.ratings) return null;
      if (!L.sched.every((r) => Array.isArray(r) && r.length === 3 && r.every((g) => Array.isArray(g) && ids.includes(g[0]) && ids.includes(g[1])))) return null;
      if (!ids.every((id) => L.table[id] && L.ratings[id] && isFinite(L.ratings[id].off) && isFinite(L.ratings[id].def))) return null;
      const out = { season: Math.max(1, Math.round(L.season || 1)), round: U.clamp(Math.round(L.round || 0), 0, 10), sched: L.sched, results: [], table: {}, ratings: {}, stats: {}, playoffs: null, champs: [] };
      ids.forEach((id) => {
        const t = L.table[id];
        out.table[id] = { w: Math.round(t.w || 0), l: Math.round(t.l || 0), t: Math.round(t.t || 0), pf: Math.round(t.pf || 0), pa: Math.round(t.pa || 0), form: (Array.isArray(t.form) ? t.form : []).filter((x) => ["W", "L", "D"].includes(x)).slice(-5) };
        out.ratings[id] = { off: U.clamp(L.ratings[id].off, 60, 95), def: U.clamp(L.ratings[id].def, 60, 95) };
        out.stats[id] = (Array.isArray(L.stats && L.stats[id]) ? L.stats[id] : [0, 0, 0]).slice(0, 3).map((n) => Math.max(0, Math.round(Number(n) || 0)));
      });
      out.results = (Array.isArray(L.results) ? L.results : []).filter((r) => r && ids.includes(r.h) && ids.includes(r.a) && isFinite(r.hs) && isFinite(r.as)).slice(-40)
        .map((r) => ({ round: r.round, stage: r.stage || null, h: r.h, a: r.a, hs: r.hs, as: r.as, ot: !!r.ot, pens: r.pens === "h" || r.pens === "a" ? r.pens : undefined }));
      if (L.playoffs && ["semi", "final", "done"].includes(L.playoffs.stage) && Array.isArray(L.playoffs.games)) out.playoffs = { stage: L.playoffs.stage, games: L.playoffs.games.filter((g) => Array.isArray(g) && ids.includes(g[0]) && ids.includes(g[1])).slice(0, 2), champ: ids.includes(L.playoffs.champ) ? L.playoffs.champ : null };
      out.champs = (Array.isArray(L.champs) ? L.champs : []).filter((c) => c && ids.includes(c.team)).slice(-20).map((c) => ({ season: Math.round(c.season), team: c.team, runner: ids.includes(c.runner) ? c.runner : null, score: String(c.score || "").slice(0, 20) }));
      return out;
    } catch (e) { return null; }
  }

  /* ---------- League flow ---------- */
  const SP = () => S().sports;
  function lg(lid) { if (!SP().leagues[lid]) SP().leagues[lid] = newSeason(lid, 1, null); return SP().leagues[lid]; }
  function standings(lid) {
    const L = lg(lid), lgD = LEAGUES[lid];
    return lgD.teams.map((t) => { const r = L.table[t.id]; return Object.assign({ id: t.id, team: t, pts: lgD.draws ? r.w * 3 + r.t : r.w * 2 + r.t, gp: r.w + r.l + r.t, diff: r.pf - r.pa }, r); })
      .sort((x, y) => y.pts - x.pts || y.diff - x.diff || y.pf - x.pf || x.id.localeCompare(y.id));
  }
  /** The games to be played next: a regular round, a playoff stage, or null when the season is over. */
  function nextGames(lid) {
    const L = lg(lid);
    if (L.round < L.sched.length) return { stage: "round", label: "Matchday " + (L.round + 1) + " of " + L.sched.length, games: L.sched[L.round], knockout: false };
    if (!L.playoffs) { const s = standings(lid); L.playoffs = { stage: "semi", games: [[s[0].id, s[3].id], [s[1].id, s[2].id]], champ: null }; }
    if (L.playoffs.stage === "semi") return { stage: "semi", label: "Semifinals", games: L.playoffs.games, knockout: true };
    if (L.playoffs.stage === "final") return { stage: "final", label: "Championship Final", games: L.playoffs.games, knockout: true };
    return null;
  }
  const gameKey = (lid, stage, h, a) => lid + "|" + lg(lid).season + "|" + (stage === "round" ? "r" + lg(lid).round : stage) + "|" + h + "-" + a;

  /** Play the next set of games. Returns { results: [...], settled: [...] } */
  function playNext(lid) {
    const L = lg(lid), ng = nextGames(lid);
    if (!ng) return null;
    const rnd = U.random, results = [];
    ng.games.forEach(([h, a]) => {
      const r = simulate(lid, L, h, a, rnd, ng.knockout);
      const key = gameKey(lid, ng.stage, h, a);
      results.push(Object.assign({ h, a, key, stage: ng.stage }, r));
      if (ng.stage === "round") {
        const th = L.table[h], ta = L.table[a], w = winner(r);
        th.pf += r.hs; th.pa += r.as; ta.pf += r.as; ta.pa += r.hs;
        if (w === "h") { th.w++; ta.l++; th.form.push("W"); ta.form.push("L"); } else if (w === "a") { ta.w++; th.l++; ta.form.push("W"); th.form.push("L"); } else { th.t++; ta.t++; th.form.push("D"); ta.form.push("D"); }
        th.form = th.form.slice(-5); ta.form = ta.form.slice(-5);
      }
      // player stats: count scoring plays for each roster slot
      r.events.forEach((e) => { if (!e.pl) return; const team = e.side === "h" ? h : a; const ro = roster(LEAGUES[lid], teamDef(lid, team)); const i = ro.findIndex((p) => p.name === e.pl); if (i >= 0) L.stats[team][i] += e.pts || 1; });
      L.results.push({ round: L.round, stage: ng.stage, h, a, hs: r.hs, as: r.as, ot: r.ot, pens: r.pens });
    });
    if (L.results.length > 40) L.results.splice(0, L.results.length - 40);
    let champion = null;
    if (ng.stage === "round") L.round++;
    else if (ng.stage === "semi") { L.playoffs = { stage: "final", games: [[results[0][winner(results[0]) === "a" ? "a" : "h"], results[1][winner(results[1]) === "a" ? "a" : "h"]]], champ: null }; }
    else if (ng.stage === "final") {
      const r = results[0], w = winner(r) === "a" ? r.a : r.h, ru = w === r.h ? r.a : r.h;
      L.playoffs = { stage: "done", games: L.playoffs.games, champ: w };
      L.champs.push({ season: L.season, team: w, runner: ru, score: r.hs + "–" + r.as + (r.pens ? " (pens)" : r.ot ? " (" + LEAGUES[lid].otName.toLowerCase() + ")" : "") });
      champion = w;
    }
    const settled = settle(lid, results, champion);
    LC.Storage.save();
    LC.bus.emit("sports:played", { lid, results, champion });
    LC.bus.emit("invest", { area: "sports" });
    return { results, settled, champion, stage: ng.stage, label: ng.label };
  }
  function startNewSeason(lid) {
    const L = lg(lid);
    if (!L.playoffs || L.playoffs.stage !== "done") return false;
    SP().leagues[lid] = newSeason(lid, L.season + 1, L);
    // any season-long predictions left open are void (stake returned)
    SP().preds.filter((p) => p.status === "open" && p.lid === lid && p.type === "champ").forEach((p) => { p.status = "void"; SP().credits += p.stake; });
    LC.Storage.save();
    return true;
  }

  /* ---------- Predictions ---------- */
  function placePrediction(p) {
    const sp = SP();
    p.stake = Math.round(p.stake);
    if (!(p.stake >= 1)) return { ok: false, reason: "Enter how many credits to stake." };
    if (p.stake > CF().maxStake) return { ok: false, reason: "The most you can stake on one prediction is " + CF().maxStake + " credits." };
    if (p.stake > sp.credits) return { ok: false, reason: "You have " + U.num(sp.credits) + " credits." };
    if (sp.preds.some((x) => x.status === "open" && x.key === p.key && x.type === p.type)) return { ok: false, reason: "You already made this kind of prediction for this game." };
    sp.credits -= p.stake;
    const pred = Object.assign({ pid: Date.now().toString(36) + Math.floor(U.random() * 1e4).toString(36), status: "open", payout: 0, season: lg(p.lid).season, t: Date.now() }, p);
    sp.preds.unshift(pred);
    if (sp.preds.length > 120) { const i = sp.preds.findIndex((x, k) => k >= 100 && x.status !== "open"); if (i >= 0) sp.preds.splice(i); }
    sp.rec.staked += p.stake;
    LC.Storage.save();
    return { ok: true, pred };
  }
  function settle(lid, results, champion) {
    const sp = SP(), out = [];
    sp.preds.filter((p) => p.status === "open" && p.lid === lid).forEach((p) => {
      let right = null;
      if (p.type === "champ") { if (!champion) return; right = p.pick === champion; }
      else {
        const r = results.find((x) => x.key === p.key); if (!r) return;
        const w = winner(r);
        if (p.type === "win") right = p.pick === w;
        else if (p.type === "score") right = p.pick === r.hs + "-" + r.as;
        else if (p.type === "first") right = p.pick === r.first;
        else if (p.type === "ot") right = (p.pick === "y") === !!r.ot;
      }
      const t = sp.rec.types[p.type] || (sp.rec.types[p.type] = { right: 0, wrong: 0 });
      if (right) { p.status = "won"; p.payout = Math.round(p.stake * p.odds); sp.credits += p.payout; sp.rec.right++; sp.rec.won += p.payout; t.right++; }
      else { p.status = "lost"; sp.rec.wrong++; t.wrong++; }
      out.push(p);
    });
    return out;
  }
  function accuracy() { const r = SP().rec, n = r.right + r.wrong; return { n, pct: n ? r.right / n : 0, right: r.right, wrong: r.wrong }; }

  /* ---------- UI ---------- */
  function crest(lid, tid, size) {
    const t = teamDef(lid, tid); size = size || 40;
    const abbr = t.id;
    return '<svg class="crest" width="' + size + '" height="' + size + '" viewBox="0 0 40 44" aria-hidden="true"><path d="M20 1l17 6v13c0 11-8 18-17 23C11 38 3 31 3 20V7z" fill="' + t.c1 + '" stroke="' + t.c2 + '" stroke-width="2.2"/><path d="M20 5l13 4.6V20c0 8.6-6 14.2-13 18.2" fill="#000" opacity=".14"/><text x="20" y="26" text-anchor="middle" font-family="Manrope,Arial,sans-serif" font-weight="900" font-size="11.5" fill="' + t.c2 + '">' + abbr + "</text></svg>";
  }
  function leagueMark(lid, size) {
    const col = { LPL: "#1f4fd8", LBA: "#e35205", LBL: "#0e6b3a", LSL: "#7b3fe4" }[lid];
    return '<span class="lg-mark" style="--lg:' + col + ";width:" + (size || 34) + "px;height:" + (size || 34) + 'px">' + lid + "</span>";
  }
  const pctTxt = (p) => Math.round(p * 100) + "%";

  let el = null, lid = "LPL", live = null;
  function render(host) { el = host; }
  function show(host, p) {
    el = host; p = p || [];
    if (live) { live.stop(); live = null; }
    if (p[0] === "me") return mine();
    if (LEAGUES[p[0]]) { lid = p[0]; SP().league = lid; }
    else lid = SP().league || "LPL";
    if (p[1] === "team" && teamDef(lid, p[2])) return teamPage(lid, p[2]);
    hub();
  }

  function head() {
    const acc = accuracy();
    return '<div class="sx-head"><div class="sx-brand"><span class="sx-live">LIVE</span><div><b>Lucky City Sports Exchange</b><small>Fictional leagues · predictions with practice credits only</small></div></div>' +
      '<div class="sx-meta"><a href="#/sports/me" class="sx-credits" title="Practice credits: free, can\'t be bought, sold or moved to any wallet">' + ic("coins") + "<b>" + U.num(SP().credits) + "</b><span>credits</span></a>" +
      '<a href="#/sports/me" class="sx-acc">' + ic("target") + "<b>" + (acc.n ? pctTxt(acc.pct) : "–") + "</b><span>accuracy</span></a></div></div>" +
      '<nav class="sx-tabs" aria-label="Leagues">' + LIDS.map((l) => '<a href="#/sports/' + l + '" class="' + (l === lid ? "on" : "") + '">' + leagueMark(l, 26) + "<span>" + LEAGUES[l].sportName + "</span></a>").join("") + '<a href="#/sports/me" class="' + (!LEAGUES[lid] ? "on" : "") + '">' + ic("history") + "<span>My predictions</span></a></nav>";
  }

  function hub() {
    const L = lg(lid), D = LEAGUES[lid], ng = nextGames(lid);
    el.innerHTML = '<div class="page sx">' + head() +
      '<div class="panel sx-league"><div class="sx-lhead">' + leagueMark(lid, 48) + '<div><h2>' + D.name + '</h2><span>' + D.sportName + " · Season " + L.season + " · " + (ng ? ng.label : "Season complete") + "</span></div></div>" +
      '<div class="sx-actions" data-actions></div></div>' +
      '<div class="sx-grid"><div class="sx-main"><div data-games></div><div class="panel"><h3 class="section-title">' + ic("history") + 'Recent results</h3><div data-results></div></div></div>' +
      '<aside class="sx-side"><div class="panel"><h3 class="section-title">' + ic("chart") + 'Standings</h3><div data-table></div></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("crown") + 'Championship</h3><div data-champs></div></div>' +
      '<div class="panel sx-explain"><h3 class="section-title">' + ic("info") + 'How odds work</h3><p>Odds of <b>2.50</b> mean a correct 100-credit prediction returns 250 credits. Divide 1 by the odds for the <b>implied probability</b>: 1 ÷ 2.50 = 40%.</p><p>Our odds come from simulating each game 500 times with the teams\' ratings and recent form, then taking off a 6% margin. Upsets happen all the time: a 70% favourite still loses 3 games in 10.</p></div></aside></div></div>';
    paintHub();
  }
  function paintHub() {
    const L = lg(lid), D = LEAGUES[lid], ng = nextGames(lid);
    const acts = U.$("[data-actions]", el);
    if (ng) acts.innerHTML = '<button type="button" class="btn btn-gold btn-lg" data-play>' + ic("play") + "Watch " + (ng.stage === "round" ? "matchday " + (L.round + 1) : ng.label.toLowerCase()) + '</button><button type="button" class="btn btn-ghost" data-quick>Quick result</button>';
    else acts.innerHTML = '<button type="button" class="btn btn-gold btn-lg" data-season>' + ic("redo") + "Start season " + (L.season + 1) + "</button>";
    acts.onclick = (e) => {
      if (e.target.closest("[data-play]")) watch();
      else if (e.target.closest("[data-quick]")) { const out = playNext(lid); afterPlay(out); paintHub(); }
      else if (e.target.closest("[data-season]")) { startNewSeason(lid); hub(); }
    };
    // games
    const g = U.$("[data-games]", el);
    if (ng) {
      g.innerHTML = '<div class="sx-sechead"><h3 class="section-title">' + ic("clock") + "Up next · " + ng.label + "</h3><span class='muted small'>Predict before kick-off</span></div>" + ng.games.map(([h, a]) => gameCard(h, a, ng)).join("");
      g.onclick = (e) => { const b = e.target.closest("[data-predict]"); if (b) predictModal(b.dataset.h, b.dataset.a, ng, b.dataset.type, b.dataset.pick); };
    } else {
      const c = L.playoffs && L.playoffs.champ;
      g.innerHTML = '<div class="panel sx-champbanner">' + (c ? crest(lid, c, 80) + '<div><span class="eyebrow">Season ' + L.season + " champions</span><h2>" + teamDef(lid, c).name + "</h2><p>" + U.esc((L.champs[L.champs.length - 1] || {}).score || "") + " in the final.</p></div>" : "") + "</div>";
    }
    // results
    const res = L.results.slice(-9).reverse();
    U.$("[data-results]", el).innerHTML = res.length ? '<ul class="sx-res">' + res.map((r) => { const w = r.pens || (r.hs > r.as ? "h" : r.as > r.hs ? "a" : "d"); return '<li><span class="sx-rs">' + (r.stage === "round" ? "MD" + (r.round + 1) : r.stage === "semi" ? "SF" : "Final") + '</span><span class="' + (w === "h" ? "w" : "") + '">' + crest(lid, r.h, 22) + r.h + '</span><b>' + r.hs + "–" + r.as + '</b><span class="' + (w === "a" ? "w" : "") + '">' + r.a + crest(lid, r.a, 22) + "</span><em>" + (r.pens ? "pens" : r.ot ? "OT" : "") + "</em></li>"; }).join("") + "</ul>" : '<p class="muted">No games played yet this season.</p>';
    // standings
    const st = standings(lid);
    U.$("[data-table]", el).innerHTML = '<table class="sx-table"><thead><tr><th>#</th><th>Team</th><th>' + (D.draws ? "W-D-L" : "W-L") + "</th><th>" + (D.draws ? "Pts" : "Diff") + '</th><th class="hide-s">Form</th></tr></thead><tbody>' +
      st.map((r, i) => '<tr class="' + (i < 4 ? "sx-po" : "") + '"><td>' + (i + 1) + '</td><td><a href="#/sports/' + lid + "/team/" + r.id + '">' + crest(lid, r.id, 22) + "<span>" + r.team.name + "</span></a></td><td>" + (D.draws ? r.w + "-" + r.t + "-" + r.l : r.w + "-" + r.l) + "</td><td>" + (D.draws ? r.pts : (r.diff > 0 ? "+" : "") + r.diff) + '</td><td class="hide-s"><span class="form">' + r.form.map((f) => '<i class="f' + f + '">' + f + "</i>").join("") + "</span></td></tr>").join("") +
      '</tbody></table><p class="muted small">Top 4 make the playoffs: 1st plays 4th, 2nd plays 3rd, winners meet in the final.</p>';
    // championship
    const ch = U.$("[data-champs]", el);
    const open = SP().preds.find((p) => p.status === "open" && p.lid === lid && p.type === "champ");
    const canPick = L.round < L.sched.length;
    const champOdds = champMarket(lid);
    ch.innerHTML = (canPick && !open ? '<p class="muted small">Pick the season champion before the playoffs start.</p><div class="sx-champodds">' + champOdds.map((c) => '<button type="button" data-champ="' + c.id + '">' + crest(lid, c.id, 22) + "<span>" + c.id + "</span><b>" + c.odds.toFixed(2) + "</b></button>").join("") + "</div>" : open ? '<p>Your pick: <b>' + teamDef(lid, open.pick).name + "</b> · " + open.stake + " credits at " + open.odds.toFixed(2) + "</p>" : '<p class="muted small">Championship predictions close when the playoffs start.</p>') +
      (L.champs.length ? '<ul class="sx-hist">' + L.champs.slice(-5).reverse().map((c) => "<li><span>Season " + c.season + "</span>" + crest(lid, c.team, 20) + "<b>" + teamDef(lid, c.team).name + "</b><em>" + U.esc(c.score) + "</em></li>").join("") + "</ul>" : "");
    ch.onclick = (e) => { const b = e.target.closest("[data-champ]"); if (b) champModal(b.dataset.champ); };
  }
  /** Championship odds from team strength (simple, transparent). */
  function champMarket(l) {
    const L = lg(l), st = standings(l);
    const score = st.map((r) => { const rt = L.ratings[r.id]; return { id: r.id, s: Math.exp(((rt.off + rt.def) - 160) / 8 + (r.pts - st[3].pts) * 0.25) }; });
    const tot = score.reduce((a, x) => a + x.s, 0);
    return score.map((x) => ({ id: x.id, p: x.s / tot, odds: Math.max(1.05, Math.round(((1 - CF().margin) / (x.s / tot)) * 100) / 100) })).sort((a, b) => b.p - a.p);
  }

  function gameCard(h, a, ng) {
    const m = market(lid, h, a, ng.knockout), th = teamDef(lid, h), ta = teamDef(lid, a), key = gameKey(lid, ng.stage, h, a);
    const mine = SP().preds.filter((p) => p.status === "open" && p.key === key);
    const D = LEAGUES[lid], L = lg(lid);
    const rec = (id) => { const t = L.table[id]; return t.w + "-" + t.l + (D.draws ? "-" + t.t : ""); };
    const btn = (type, pick, label, odds) => '<button type="button" class="sx-odd' + (mine.some((p) => p.type === type && p.pick === pick) ? " picked" : "") + '" data-predict data-h="' + h + '" data-a="' + a + '" data-type="' + type + '" data-pick="' + pick + '"><span>' + label + "</span><b>" + odds.toFixed(2) + "</b></button>";
    return '<div class="panel sx-game" style="--ch:' + th.c1 + ";--ca:" + ta.c1 + '"><div class="sg-teams">' +
      '<a class="sg-team" href="#/sports/' + lid + "/team/" + h + '">' + crest(lid, h, 46) + "<b>" + th.name + "</b><small>Home · " + rec(h) + "</small></a>" +
      '<div class="sg-vs"><span>VS</span><small>' + pctTxt(m.prob.h) + " · " + (m.win.d ? pctTxt(m.prob.d) + " · " : "") + pctTxt(m.prob.a) + "</small></div>" +
      '<a class="sg-team" href="#/sports/' + lid + "/team/" + a + '">' + crest(lid, a, 46) + "<b>" + ta.name + "</b><small>Away · " + rec(a) + "</small></a></div>" +
      '<div class="sg-odds">' + btn("win", "h", th.id + " win", m.win.h) + (m.win.d ? btn("win", "d", "Draw", m.win.d) : "") + btn("win", "a", ta.id + " win", m.win.a) + "</div>" +
      '<div class="sg-more">' + btn("first", "h", th.id + " scores first", m.first.h) + btn("first", "a", ta.id + " scores first", m.first.a) +
      (D.draws && !ng.knockout ? "" : btn("ot", "y", D.otName + ": yes", m.ot.y)) +
      '<button type="button" class="sx-odd score" data-predict data-h="' + h + '" data-a="' + a + '" data-type="score" data-pick=""><span>Exact score</span><b>' + ic("target") + "</b></button></div>" +
      (mine.length ? '<div class="sg-mine">' + ic("check") + " Your picks: " + mine.map((p) => U.esc(p.label) + " (" + p.stake + ")").join(", ") + "</div>" : "") + "</div>";
  }

  async function predictModal(h, a, ng, type, pick) {
    const m = market(lid, h, a, ng.knockout), th = teamDef(lid, h), ta = teamDef(lid, a), D = LEAGUES[lid];
    const key = gameKey(lid, ng.stage, h, a);
    if (SP().preds.some((p) => p.status === "open" && p.key === key && p.type === type)) { LC.UI.toast("You already made that kind of prediction for this game.", { icon: "info" }); return; }
    let odds = 0, label = "";
    const node = U.h("div.sx-pred");
    const max = Math.min(CF().maxStake, SP().credits);
    const scoreUi = type === "score";
    if (!scoreUi) {
      odds = type === "win" ? m.win[pick] : type === "first" ? m.first[pick] : m.ot[pick];
      label = type === "win" ? (pick === "d" ? "Draw" : (pick === "h" ? th.name : ta.name) + " to win") : type === "first" ? (pick === "h" ? th.name : ta.name) + " to score first" : D.otName + ": yes";
    }
    node.innerHTML = '<div class="sp-match">' + crest(lid, h, 34) + "<b>" + th.name + "</b><span>vs</span><b>" + ta.name + "</b>" + crest(lid, a, 34) + "</div>" +
      (scoreUi ? '<p class="muted small">Pick the exact final score (' + D.unit + "). Most likely scores:</p><div class=\"sp-top\">" + m.scores.slice(0, 6).map((s) => '<button type="button" data-s="' + s.s + '">' + s.s.replace("-", "–") + "<b>" + s.odds.toFixed(2) + "</b></button>").join("") + '</div><div class="sp-score"><label>' + th.id + ' <input type="number" min="0" max="200" value="' + (m.scores[0] ? m.scores[0].s.split("-")[0] : 0) + '" data-hs></label><span>–</span><label><input type="number" min="0" max="200" value="' + (m.scores[0] ? m.scores[0].s.split("-")[1] : 0) + '" data-as> ' + ta.id + "</label></div>" : '<p class="sp-label">' + U.esc(label) + "</p>") +
      '<div class="sp-odds"><div><span>Odds</span><b data-odds>–</b></div><div><span>Implied chance</span><b data-imp>–</b></div><div><span>Returns</span><b data-ret>–</b></div></div>' +
      '<label class="sp-stake"><span>Stake (credits) · you have ' + U.num(SP().credits) + '</span><input type="number" min="1" max="' + max + '" value="' + Math.min(50, max) + '" data-stake></label>' +
      '<div class="tk-quick">' + [10, 50, 100, 250].filter((v) => v <= max).map((v) => '<button type="button" data-q="' + v + '">' + v + "</button>").join("") + "</div>" +
      '<p class="sp-explain" data-exp></p><p class="tk-err" data-err></p>' +
      '<p class="muted small">Practice credits only: they have no cash value and can\'t be moved to your wallet. Nothing here is real betting.</p>';
    const $ = (s) => U.$(s, node);
    const upd = () => {
      if (scoreUi) {
        const hs = Math.max(0, Math.round(Number($("[data-hs]").value) || 0)), as = Math.max(0, Math.round(Number($("[data-as]").value) || 0));
        pick = hs + "-" + as; odds = m.scoreOdds(pick); label = "Exact score " + th.id + " " + hs + "–" + as + " " + ta.id;
        if (!D.draws && hs === as && !(lid === "LSL")) { odds = 0; }
      }
      const st = Math.round(Number($("[data-stake]").value) || 0);
      $("[data-odds]").textContent = odds ? odds.toFixed(2) : "–";
      $("[data-imp]").textContent = odds ? pctTxt(1 / odds) : "–";
      $("[data-ret]").textContent = odds && st > 0 ? U.num(Math.round(st * odds)) : "–";
      $("[data-exp]").innerHTML = odds ? "If you're right, " + U.num(st) + " credits return <b>" + U.num(Math.round(st * odds)) + "</b> (" + U.num(Math.round(st * odds) - st) + " profit). The odds say this happens about <b>" + pctTxt(1 / odds) + "</b> of the time, but no outcome is certain." : (scoreUi ? D.sportName + " games in this league can't end level." : "");
    };
    node.addEventListener("input", upd);
    node.addEventListener("click", (e) => {
      const q = e.target.closest("[data-q]"); if (q) { $("[data-stake]").value = q.dataset.q; upd(); }
      const s = e.target.closest("[data-s]"); if (s) { const [x, y] = s.dataset.s.split("-"); $("[data-hs]").value = x; $("[data-as]").value = y; upd(); }
    });
    upd();
    if (max < 1) { LC.UI.alert("Out of credits", "<p>You're out of practice credits. Once a city day passes, they're topped up to " + CF().topUpTo + ".</p>"); return; }
    const ok = await LC.UI.modal({ title: scoreUi ? "Predict the exact score" : "Make a prediction", node, actions: [{ label: "Cancel", cls: "btn-ghost", value: false }, { label: "Lock it in", cls: "btn-gold", value: true, onClick: () => { const st = Math.round(Number($("[data-stake]").value) || 0); if (!odds) { $("[data-err]").textContent = "Choose a valid score."; return false; } if (st < 1 || st > max) { $("[data-err]").textContent = "Stake between 1 and " + max + " credits."; return false; } return true; } }] });
    if (!ok) return;
    const st = Math.round(Number($("[data-stake]").value) || 0);
    if (!odds || st < 1) return;
    const r = placePrediction({ lid, key, type, pick, stake: st, odds, label });
    if (!r.ok) { LC.Audio.play("error"); LC.UI.toast(r.reason, { type: "error", icon: "info" }); return; }
    LC.Audio.play("chip");
    LC.UI.toast(label + " · " + st + " credits at " + odds.toFixed(2), { title: "Prediction locked in", icon: "target" });
    paintHub(); updHead();
  }
  async function champModal(tid) {
    const c = champMarket(lid).find((x) => x.id === tid), t = teamDef(lid, tid), max = Math.min(CF().maxStake, SP().credits);
    if (max < 1) return LC.UI.alert("Out of credits", "<p>You're out of practice credits for now.</p>");
    const node = U.h("div.sx-pred");
    node.innerHTML = '<div class="sp-match">' + crest(lid, tid, 44) + "<b>" + t.name + " to win the " + LEAGUES[lid].name + "</b></div>" +
      '<div class="sp-odds"><div><span>Odds</span><b>' + c.odds.toFixed(2) + "</b></div><div><span>Implied chance</span><b>" + pctTxt(1 / c.odds) + '</b></div></div><label class="sp-stake"><span>Stake (credits)</span><input type="number" min="1" max="' + max + '" value="' + Math.min(50, max) + '" data-stake></label><p class="muted small">Settled when the final is played. Practice credits only.</p>';
    const inp = () => U.$("[data-stake]", node);
    const ok = await LC.UI.modal({ title: "Championship prediction", node, actions: [{ label: "Cancel", cls: "btn-ghost", value: false }, { label: "Lock it in", cls: "btn-gold", value: true, onClick: () => { const v = Math.round(Number(inp().value) || 0); return v >= 1 && v <= max; } }] });
    if (!ok) return;
    const st = Math.round(Number(inp().value) || 0);
    const r = placePrediction({ lid, key: lid + "|" + lg(lid).season + "|champ", type: "champ", pick: tid, stake: st, odds: c.odds, label: t.name + " champions" });
    if (!r.ok) { LC.UI.toast(r.reason, { type: "error" }); return; }
    LC.UI.toast(t.name + " to win it all at " + c.odds.toFixed(2), { title: "Prediction locked in", icon: "crown" });
    paintHub(); updHead();
  }
  function updHead() { const h = U.$(".sx-head", el); if (h) { const tmp = U.h("div"); tmp.innerHTML = head(); h.replaceWith(tmp.firstChild); const n = U.$(".sx-tabs", el); if (n && tmp.lastChild) n.replaceWith(tmp.lastChild); } }

  /* ---------- Live broadcast ---------- */
  function watch() {
    const ng = nextGames(lid); if (!ng) return;
    const out = playNext(lid); // results are decided (and saved) first, then shown
    const D = LEAGUES[lid];
    const over = U.h("div.sx-broadcast");
    over.innerHTML = '<div class="sb-top"><span class="sx-live">LIVE</span><b>' + D.name + " · " + out.label + '</b><button type="button" class="btn btn-ghost btn-sm" data-skip>Skip to full time</button></div>' +
      '<div class="sb-boards">' + out.results.map((r, i) => '<div class="sb-board" data-i="' + i + '" style="--ch:' + teamDef(lid, r.h).c1 + ";--ca:" + teamDef(lid, r.a).c1 + '"><div class="sb-row h">' + crest(lid, r.h, 30) + "<span>" + teamDef(lid, r.h).name + '</span><b data-hs>0</b></div><div class="sb-row a">' + crest(lid, r.a, 30) + "<span>" + teamDef(lid, r.a).name + '</span><b data-as>0</b></div><div class="sb-clock" data-clock>' + D.periods[0] + '</div><div class="sb-bar"><i data-prog></i></div></div>').join("") + "</div>" +
      '<div class="sb-feed" aria-live="polite"><ul data-feed></ul></div>';
    U.$("[data-games]", el).replaceWith(over);
    U.$("[data-actions]", el).innerHTML = "";
    let t = 0, stopped = false, raf = null, last = performance.now();
    const dur = LC.motion.reduced() ? 4000 : 16000;
    const maxT = Math.max(1, ...out.results.map((r) => (r.events.length ? r.events[r.events.length - 1].t : 1)));
    const shown = out.results.map(() => 0);
    const feed = U.$("[data-feed]", over);
    function clock(r, tt) {
      if (tt >= 1) return tt >= maxT || tt > (r.events.length ? r.events[r.events.length - 1].t : 1) ? (r.ot ? (r.pens ? "Final · pens" : "Final · " + (D.sport === "baseball" ? "extras" : "OT")) : "Final") : D.otName;
      if (D.sport === "soccer") return Math.floor(tt * 90) + "'";
      if (D.sport === "baseball") return (tt * 9 % 1 < 0.5 ? "Top " : "Bot ") + (Math.floor(tt * 9) + 1);
      const q = Math.floor(tt * 4), left = (1 - (tt * 4 - q)) * (D.sport === "football" ? 15 : 12);
      return D.periods[q] + " " + Math.floor(left) + ":" + String(Math.floor((left % 1) * 60)).padStart(2, "0");
    }
    function frame(now) {
      if (stopped) return;
      t += ((now - last) / dur) * maxT * (t > 1 ? 1.6 : 1); last = now;
      out.results.forEach((r, i) => {
        const b = U.$('[data-i="' + i + '"]', over);
        while (shown[i] < r.events.length && r.events[shown[i]].t <= t) {
          const e = r.events[shown[i]++];
          U.$("[data-hs]", b).textContent = e.hs; U.$("[data-as]", b).textContent = e.as;
          const row = U.$(e.side === "h" ? ".sb-row.h" : ".sb-row.a", b); row.classList.remove("score"); void row.offsetWidth; row.classList.add("score");
          const team = teamDef(lid, e.side === "h" ? r.h : r.a);
          const li = U.h("li"); li.innerHTML = '<span class="fd-t">' + clock(r, e.t) + "</span>" + crest(lid, team.id, 20) + "<b>" + team.id + "</b> " + U.esc(e.text) + (e.pts ? ' <em>' + e.hs + "–" + e.as + "</em>" : "");
          feed.prepend(li); if (feed.children.length > 30) feed.lastChild.remove();
          LC.Audio.play(e.pts >= 3 || D.sport === "soccer" ? "win" : "tick");
        }
        U.$("[data-clock]", b).textContent = clock(r, Math.min(t, maxT));
        U.$("[data-prog]", b).style.transform = "scaleX(" + Math.min(1, t / maxT) + ")";
      });
      if (t >= maxT) return finish();
      raf = requestAnimationFrame(frame);
    }
    function finish() {
      stopped = true; cancelAnimationFrame(raf);
      out.results.forEach((r, i) => { const b = U.$('[data-i="' + i + '"]', over); U.$("[data-hs]", b).textContent = r.hs; U.$("[data-as]", b).textContent = r.as; U.$("[data-clock]", b).textContent = clock(r, maxT + 1); b.classList.add("final"); const w = winner(r); if (w !== "d") U.$(w === "h" ? ".sb-row.h" : ".sb-row.a", b).classList.add("won"); U.$("[data-prog]", b).style.transform = "scaleX(1)"; });
      U.$("[data-skip]", over).textContent = "Back to the league";
      U.$("[data-skip]", over).onclick = () => { live = null; hub(); };
      afterPlay(out);
      updHead();
      live = null;
    }
    U.$("[data-skip]", over).onclick = () => { if (!stopped) { t = maxT; finish(); } };
    raf = requestAnimationFrame((n) => { last = n; frame(n); });
    live = { stop() { if (!stopped) { stopped = true; cancelAnimationFrame(raf); afterPlay(out); } } };
  }
  function afterPlay(out) {
    if (!out || out.shown) return;
    out.shown = true;
    const won = out.settled.filter((p) => p.status === "won"), lost = out.settled.filter((p) => p.status === "lost");
    if (won.length) { LC.Audio.play("cash"); LC.UI.toast(won.map((p) => U.esc(p.label) + " +" + U.num(p.payout)).join(" · "), { title: "Prediction" + (won.length > 1 ? "s" : "") + " correct!", icon: "target", type: "gold", ms: 5000 }); }
    if (lost.length) LC.UI.toast(lost.length + " prediction" + (lost.length > 1 ? "s" : "") + " missed: " + lost.map((p) => U.esc(p.label)).join(", "), { title: "Not this time", icon: "info", ms: 4500 });
    if (out.champion) LC.UI.toast(teamDef(lid, out.champion).name + " win the " + LEAGUES[lid].name + "!", { title: "Champions!", icon: "crown", type: "gold", ms: 6000 });
  }

  /* ---------- Team page ---------- */
  function teamPage(l, tid) {
    const L = lg(l), D = LEAGUES[l], t = teamDef(l, tid), r = L.ratings[tid], row = standings(l).findIndex((x) => x.id === tid), rec = L.table[tid];
    const ro = roster(D, t), stats = L.stats[tid];
    const statName = { football: "TDs", basketball: "Points", baseball: "RBIs", soccer: "Goals" }[D.sport];
    const results = L.results.filter((x) => x.h === tid || x.a === tid).slice(-6).reverse();
    const upcoming = L.sched.slice(L.round).map((g, i) => ({ round: L.round + i, g: g.find((x) => x[0] === tid || x[1] === tid) })).filter((x) => x.g).slice(0, 4);
    const titles = L.champs.filter((c) => c.team === tid);
    el.innerHTML = '<div class="page sx">' + head() +
      '<a class="btn btn-ghost btn-sm lcx-back" href="#/sports/' + l + '">' + ic("undo") + D.name + "</a>" +
      '<div class="panel sx-teamhead" style="--ch:' + t.c1 + ";--c2:" + t.c2 + '">' + crest(l, tid, 96) + '<div><span class="eyebrow">' + D.name + " · " + D.sportName + "</span><h2>" + t.name + "</h2><p>" + (row + 1) + ["st", "nd", "rd"][row] + (row > 2 ? "th" : "") + " · " + rec.w + "-" + rec.l + (D.draws ? "-" + rec.t : "") + " · " + rec.pf + " " + D.unit + " for, " + rec.pa + " against" + (titles.length ? " · " + U.plural(titles.length, "title") : "") + "</p></div></div>" +
      '<div class="sx-grid"><div class="sx-main">' +
      '<div class="panel"><h3 class="section-title">' + ic("chart") + 'Team ratings</h3><div class="sx-ratings"><div><span>Offense</span><div class="bar"><i style="width:' + ((r.off - 60) / 35) * 100 + '%"></i></div><b>' + r.off + "</b></div><div><span>Defense</span><div class=\"bar\"><i style=\"width:" + ((r.def - 60) / 35) * 100 + '%"></i></div><b>' + r.def + '</b></div></div><p class="muted small">Ratings drive the simulation, along with home advantage and plain luck. They shift a little each season.</p></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("user") + 'Key players</h3><table class="sx-table"><thead><tr><th>Player</th><th>Pos</th><th>' + statName + "</th></tr></thead><tbody>" + ro.map((p, i) => "<tr><td>" + p.name + "</td><td>" + p.pos + "</td><td>" + stats[i] + "</td></tr>").join("") + '</tbody></table><p class="muted small">Fictional players. Stats are for this season.</p></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("history") + 'Recent results</h3>' + (results.length ? '<ul class="sx-res">' + results.map((x) => { const home = x.h === tid, us = home ? x.hs : x.as, them = home ? x.as : x.hs, opp = home ? x.a : x.h, w = x.pens ? (x.pens === (home ? "h" : "a")) : us > them; const res = x.pens ? (w ? "W" : "L") : us > them ? "W" : us < them ? "L" : "D"; return '<li><span class="sx-rs f' + res + '">' + res + "</span><span>" + (home ? "vs " : "@ ") + crest(l, opp, 20) + teamDef(l, opp).name + "</span><b>" + us + "–" + them + "</b><em>" + (x.pens ? "pens" : x.ot ? "OT" : "") + "</em></li>"; }).join("") + "</ul>" : '<p class="muted">No games yet this season.</p>') + "</div>" +
      '</div><aside class="sx-side"><div class="panel"><h3 class="section-title">' + ic("clock") + 'Schedule</h3>' + (upcoming.length ? '<ul class="sx-res">' + upcoming.map((u) => { const home = u.g[0] === tid, opp = home ? u.g[1] : u.g[0]; return "<li><span class=\"sx-rs\">MD" + (u.round + 1) + "</span><span>" + (home ? "vs " : "@ ") + crest(l, opp, 20) + teamDef(l, opp).name + "</span></li>"; }).join("") + "</ul>" : '<p class="muted">Regular season finished.</p>') + "</div>" +
      '<div class="panel"><h3 class="section-title">' + ic("crown") + 'Championships</h3>' + (titles.length ? '<ul class="sx-hist">' + titles.map((c) => "<li><span>Season " + c.season + "</span><b>Champions</b><em>" + U.esc(c.score) + "</em></li>").join("") + "</ul>" : '<p class="muted">No titles yet.</p>') + "</div></aside></div></div>";
  }

  /* ---------- My predictions ---------- */
  function mine() {
    lid = "";
    const acc = accuracy(), r = SP().rec, open = SP().preds.filter((p) => p.status === "open"), done = SP().preds.filter((p) => p.status !== "open").slice(0, 40);
    const TYPE = { win: "Winner", score: "Exact score", first: "First to score", ot: "Overtime / extra time", champ: "Champion" };
    const row = (p) => '<li class="pr-' + p.status + '">' + leagueMark(p.lid, 26) + '<span class="pr-what"><b>' + U.esc(p.label) + "</b><small>" + TYPE[p.type] + " · " + p.stake + " credits at " + p.odds.toFixed(2) + " · season " + p.season + '</small></span><span class="pr-res">' + (p.status === "won" ? "+" + U.num(p.payout) : p.status === "lost" ? "−" + p.stake : p.status === "void" ? "Refunded" : "Open") + "</span></li>";
    el.innerHTML = '<div class="page sx">' + head() +
      '<div class="panel"><div class="stat-grid">' + LC.UI.stat("Practice credits", U.num(SP().credits), "gold") + LC.UI.stat("Accuracy", acc.n ? pctTxt(acc.pct) : "–") + LC.UI.stat("Correct", acc.right, "pos") + LC.UI.stat("Incorrect", acc.wrong, "neg") + LC.UI.stat("Credits staked", U.num(r.staked)) + LC.UI.stat("Credits returned", U.num(r.won)) + "</div>" +
      '<div class="pr-types">' + Object.keys(TYPE).map((k) => { const t = r.types[k] || { right: 0, wrong: 0 }, n = t.right + t.wrong; return '<div><span>' + TYPE[k] + "</span><b>" + (n ? pctTxt(t.right / n) : "–") + "</b><small>" + t.right + "/" + n + "</small></div>"; }).join("") + "</div>" +
      '<p class="muted small">Practice credits are free and have no cash value. If you run low, they\'re topped up to ' + CF().topUpTo + " once per city day. They can't be bought, sold or moved to your wallet or portfolio.</p></div>" +
      '<div class="panel"><h3 class="section-title">' + ic("clock") + "Open predictions</h3>" + (open.length ? '<ul class="pr-list">' + open.map(row).join("") + "</ul>" : '<p class="muted">Nothing open. Pick a league and predict the next games.</p>') + "</div>" +
      '<div class="panel"><h3 class="section-title">' + ic("history") + "History</h3>" + (done.length ? '<ul class="pr-list">' + done.map(row).join("") + "</ul>" : '<p class="muted">Settled predictions appear here.</p>') + "</div></div>";
  }

  LC.Sports = { LEAGUES, simulate, winner, market, newSeason, schedule, standings, nextGames, playNext, startNewSeason, placePrediction, accuracy, lg, champMarket, validLeague };
  if (root.document && LC.Nav) {
    LC.Nav.register("sports", {
      render, onShow: show,
      onHide() { if (live) { live.stop(); live = null; } },
      title: (p) => (p && LEAGUES[p[0]] ? LEAGUES[p[0]].name : p && p[0] === "me" ? "My Predictions" : "Sports Exchange"),
    });
  }
  if (LC.Clock) LC.Clock.onDay((day) => {
    const sp = SP();
    if (sp.credits < CF().topUpBelow && sp.topUpDay !== day && !sp.preds.some((p) => p.status === "open")) { sp.credits = CF().topUpTo; sp.topUpDay = day; LC.Storage.save(); }
  });
  if (LC.Progress) LC.Progress.addAchievements([
    { id: "sx_first", name: "Armchair Analyst", desc: "Get a sports prediction right.", icon: "target", cash: 0, xp: 60, check: () => S().sports.rec.right >= 1 },
    { id: "sx_score", name: "Called It", desc: "Predict an exact final score.", icon: "target", cash: 0, xp: 300, check: () => ((S().sports.rec.types.score || {}).right || 0) >= 1 },
    { id: "sx_sharp", name: "Sharp Eye", desc: "Reach 60% accuracy over 20+ predictions.", icon: "star", cash: 0, xp: 300, check: () => { const a = accuracy(); return a.n >= 20 && a.pct >= 0.6; } },
    { id: "sx_champ", name: "Called the Champion", desc: "Correctly predict a league champion.", icon: "crown", cash: 0, xp: 300, check: () => ((S().sports.rec.types.champ || {}).right || 0) >= 1 },
  ]);
  if (typeof module !== "undefined" && module.exports) module.exports = LC.Sports;
})(typeof window !== "undefined" ? window : globalThis);
