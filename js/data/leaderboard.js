/* Birdi · data/leaderboard.js
   Today's leaderboard: one overall table of every team, ranked by total points.

   Only Daily games count: everyone gets the same prompts that day, so scores are comparable.
   Each finished daily is stored as one row (subject + sport), as before. A team's total adds up
   all its rows for the day, across every sport and every subject (General Knowledge and School
   Subjects together). Sports keep score in different units (points, runs, goals, strokes to
   par), so a game is worth the same thing everywhere: its answers by rarity (Common 10, Solid 20,
   Rare 40, Legendary 80, as in career XP) plus 50 for a win. Ties: less total time, then more
   Rare/Legendary answers. It resets at midnight Eastern with the daily.

   Two modes:
   - Local (works with no setup): shows the dailies finished on this device.
   - Online: one shared table on a free Supabase project, so every player sees everyone.
     Fill in SUPABASE_URL and SUPABASE_KEY below. README → "Online leaderboard" has the
     five-minute setup (one SQL snippet). The key is the project's *public* key; it's meant to
     be in web pages, and the table's rules only let it read scores and add today's. */
window.B = window.B || {};
{
  const SUPABASE_URL = "";   // e.g. "https://abcdefgh.supabase.co"
  const SUPABASE_KEY = "";   // Project Settings → API Keys → the publishable (or legacy "anon") key

  const cfg = window.BIRDI_LEADERBOARD || { url: SUPABASE_URL, key: SUPABASE_KEY };   // tests can override
  const online = !!(cfg.url && cfg.key);
  const TABLE = "daily_scores";
  const COLS = "set_id,sport,player,name,rank,score,unit,time,rare,win,points";

  // What one finished daily adds to a team's total (see the top of the file).
  const PER = { broad: 10, medium: 20, niche: 40, legend: 80 }, WIN = 50;
  const pointsOf = (chain, win) => (chain || []).reduce((n, t) => n + (PER[t] || 0), 0) + (win ? WIN : 0);
  // Rows saved online before points existed have none: estimate from what they do carry
  // (Rare+ answers and the win), so older scores still count toward the totals.
  const rowPoints = (r) => (Number.isFinite(Number(r.points)) && r.points !== null && r.points !== "" ? Number(r.points) : (Number(r.rare) || 0) * PER.niche + (r.win ? WIN : 0));

  // Team names are chosen by players, so keep them short, plain and clean. Words in ANYWHERE are
  // blocked inside other words too; WHOLE words only on their own, so "Canal Kings" or "Essex" are fine.
  const ANYWHERE = /fuck|shit|nigg|whore|porn|bitch|slut|hitler|nazi|fagg|rapist/;
  const WHOLE = new Set(["cunt", "cunts", "sex", "anal", "anus", "cum", "dick", "dicks", "cock", "cocks", "puss", "pussy", "rape", "penis", "vagina", "fag", "fags", "ass", "asses", "tits", "boobs", "kkk", "isis"]);
  const unleet = (w) => w.toLowerCase().replace(/0/g, "o").replace(/[1!]/g, "i").replace(/3/g, "e").replace(/4/g, "a").replace(/[5$]/g, "s").replace(/[^a-z]/g, "");
  function cleanName(n) {
    const s = String(n || "").normalize("NFC").replace(/[^\p{L}\p{N} .'&-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16);
    const words = String(n || "").split(/[\s._'&-]+/).map(unleet);
    const bad = ANYWHERE.test(unleet(String(n || ""))) || words.some((w) => WHOLE.has(w));
    return s && !bad ? s : "Mystery Team";
  }
  const rareOf = (chain) => (chain || []).filter((t) => t === "niche" || t === "legend").length;
  const sortTotals = (a, b) => (b.points - a.points) || (a.time - b.time) || (b.rare - a.rare);

  // This device's finished dailies for a date, in leaderboard shape.
  function localRows(date) {
    const t = B.db.team.get();
    if (!t) return [];
    const me = B.db.account.playerId();
    return Object.entries(B.db.daily.on(date)).map(([k, r]) => {
      const [set_id, sport] = k.split(":");
      const res = (r.game && r.game.result) || {};
      return { date, set_id, sport, player: me, name: cleanName(t.team), rank: Number(res.rank) || 0, score: String(r.score), unit: String(r.unit || ""), time: Number(r.time) || 0, rare: rareOf(res.chain), win: !!r.win, points: pointsOf(res.chain, r.win), me: true };
    });
  }

  function headers(extra) {
    const h = { apikey: cfg.key, "Content-Type": "application/json", ...extra };
    if (/^eyJ/.test(cfg.key)) h.Authorization = "Bearer " + cfg.key;   // legacy JWT keys also want this
    return h;
  }
  const base = () => cfg.url.replace(/\/+$/, "") + "/rest/v1/" + TABLE;

  async function post(rows) {
    if (!rows.length) return true;
    const body = rows.map(({ me, ...r }) => r);
    const res = await fetch(base(), { method: "POST", headers: headers({ Prefer: "return=minimal,resolution=ignore-duplicates" }), body: JSON.stringify(body) });
    return res.ok;
  }

  /* Send a finished daily. Quietly does nothing when offline, opted out, or not connected;
     today() retries anything that didn't make it. */
  async function submit(g) {
    if (!online || g.mode !== "daily" || !B.db.settings.get("lbShow")) return false;
    const row = localRows(g.date).find((r) => r.set_id === g.set && r.sport === g.sport);
    try { return row ? await post([row]) : false; } catch { return false; }
  }

  /* Everything for one date: { online, error, rows }. Rows carry me: true for this device. */
  async function today(date = B.time.dateKey()) {
    const mine = localRows(date);
    if (!online) return { online: false, rows: mine };
    try {
      const res = await fetch(`${base()}?select=${COLS}&date=eq.${encodeURIComponent(date)}&order=rank.desc,time.asc&limit=2000`, { headers: headers() });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const me = B.db.account.playerId();
      const rows = (await res.json()).map((r) => ({ ...r, me: r.player === me }));
      // my own results always show; anything that never reached the server is sent again
      const missing = mine.filter((l) => !rows.some((r) => r.me && r.set_id === l.set_id && r.sport === l.sport));
      if (missing.length && B.db.settings.get("lbShow")) post(missing).catch(() => {});
      return { online: true, rows: rows.concat(missing) };
    } catch {
      return { online: true, error: true, rows: mine };
    }
  }

  /* One line per team for the day: every subject and sport added together, best first.
     { player, name, points, games, wins, time, rare, me } */
  function totals(rows) {
    const by = new Map();
    for (const r of rows) {
      const key = r.player || r.name;
      const t = by.get(key) || { player: r.player, name: r.name, points: 0, games: 0, wins: 0, time: 0, rare: 0, me: false };
      t.points += rowPoints(r); t.games += 1; t.wins += r.win ? 1 : 0;
      t.time += Number(r.time) || 0; t.rare += Number(r.rare) || 0;
      t.me = t.me || !!r.me;
      if (r.me || !t.name) t.name = r.name;
      by.set(key, t);
    }
    return [...by.values()].sort(sortTotals);
  }

  B.lb = { online, today, submit, totals, pointsOf, rowPoints, cleanName, sortTotals, localRows };
}
