/* Birdi · data/leaderboard.js
   Today's daily leaderboard: who did best in each subject and sport.

   Only Daily games count: everyone gets the same prompts that day, so scores are comparable.
   One list for everyone: ranked by total points (every answer is worth 0–100), then the faster
   time, then more Rare/Legendary answers. It resets at midnight Eastern with the daily.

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
  const COLS = "set_id,sport,player,name,rank,points,score,unit,time,rare,win";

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
  const sortRows = (a, b) => ((b.points || 0) - (a.points || 0)) || (a.time - b.time) || (b.rare - a.rare);
  const pointsOf = (plays) => (plays || []).reduce((n, p) => n + (Number(p.pts) || 0), 0);

  // This device's finished dailies for a date, in leaderboard shape.
  function localRows(date) {
    const t = B.db.team.get();
    if (!t) return [];
    const me = B.db.account.playerId();
    return Object.entries(B.db.daily.on(date)).map(([k, r]) => {
      const [set_id, sport] = k.split(":");
      const res = (r.game && r.game.result) || {};
      return { date, set_id, sport, player: me, name: cleanName(t.team), rank: Number(res.rank) || 0, points: pointsOf(r.game && r.game.plays), score: String(r.score), unit: String(r.unit || ""), time: Number(r.time) || 0, rare: rareOf(res.chain), win: !!r.win, me: true };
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
      const res = await fetch(`${base()}?select=${COLS}&date=eq.${encodeURIComponent(date)}&order=points.desc,time.asc&limit=2000`, { headers: headers() });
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

  /* Player stats (owner only). Every finished game, daily or practice, adds one anonymous row to the
     "games" table: date, random device id, subject, sport, mode, points. No names. Players can only
     add rows; reading them goes through the games_since() database function, which checks the owner code. */
  const GAMES = "games";
  async function logGame(e) {
    if (!online) return false;
    try {
      const res = await fetch(cfg.url.replace(/\/+$/, "") + "/rest/v1/" + GAMES, { method: "POST", headers: headers({ Prefer: "return=minimal" }), body: JSON.stringify([{ date: e.d, player: B.db.account.playerId(), set_id: e.set, sport: e.sport, mode: e.mode, points: e.pts || 0 }]) });
      return res.ok;
    } catch { return false; }
  }
  // Rows since a date: { online, error, rows: [{ date, player, set_id, sport, mode, points }] }. Local = this device.
  async function activity(since, code = "") {
    const me = B.db.account.playerId();
    const local = B.db.games.log().filter((e) => e.d >= since).map((e) => ({ date: e.d, player: me, set_id: e.set, sport: e.sport, mode: e.mode, points: e.pts || 0 }));
    if (!online) return { online: false, rows: local };
    try {
      const res = await fetch(`${cfg.url.replace(/\/+$/, "")}/rest/v1/rpc/games_since`, { method: "POST", headers: headers(), body: JSON.stringify({ since, pass: code }) });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return { online: true, rows: await res.json() };
    } catch {
      return { online: true, error: true, rows: local };
    }
  }

  const ranked = (rows) => [...rows].sort(sortRows);
  const standings = (rows, set, sport) => rows.filter((r) => r.set_id === set && r.sport === sport).sort(sortRows);
  // best row per subject and sport: { set: { sport: row } }
  function champions(rows) {
    const out = {};
    for (const r of [...rows].sort(sortRows)) {
      out[r.set_id] = out[r.set_id] || {};
      if (!out[r.set_id][r.sport]) out[r.set_id][r.sport] = r;
    }
    return out;
  }

  B.lb = { online, today, submit, logGame, activity, ranked, standings, champions, cleanName, sortRows, localRows };
}
