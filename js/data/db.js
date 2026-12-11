/* Birdi · data/db.js
   THE data layer. Every piece of saved player data goes through this one module: profile (team),
   settings, daily progress, practice history, stats, trophies, the answer log, and the premium flag.

   Today it is backed by localStorage (via utils/store.js), so it works offline with no account.
   To add accounts and a database later, keep this interface and change the inside:
     - reads come from an in-memory copy (fast, synchronous, works offline),
     - writes update that copy and call persist(key, value),
     - a backend would load the copy after sign-in (pull) and send writes to the server (push).
   Nothing outside this file knows about localStorage keys.

   Saved keys (prefix "birdi:v1:"): team, theme, muted, playClock, reduceMotion, suggest, crt,
   textSize, seenHelp, seenTutorial, mode, set, sport, days, live3:<set>:<sport>, seen:<set>,
   stats, badges, best, bests, counts, misses, plus, lbShow, pid, gamelog, ownerKey. */
window.B = window.B || {};
{
  const S = B.store;
  const persist = (k, v) => S.set(k, v);   // the one place a backend would hook in

  /* ---------- Profile ---------- */
  const team = {
    get: () => S.get("team", null),
    save: (t) => persist("team", t),
  };

  /* ---------- Settings ----------
     One small key per setting, so older saves keep working. */
  const DEFAULTS = {
    theme: "retro", muted: true, playClock: true, reduceMotion: false, suggest: true,
    crt: !(typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches),   // scanlines off for reduced-motion users
    textSize: "m", seenHelp: false, seenTutorial: false, mode: "daily", set: "", sport: "football",
    lbShow: true,          // put my team name on the online daily leaderboard
    ownerKey: "",          // the owner code, saved only on the owner's own device (unlocks Settings → Player stats)
  };
  const settings = {
    get: (k) => S.get(k, DEFAULTS[k]),
    set: (k, v) => persist(k, v),
    defaults: DEFAULTS,
  };

  /* ---------- Daily progress ----------
     days[date]["<set>:<sport>"] = { score, unit, win, title, time, game } */
  const daily = {
    all: () => S.get("days", {}),
    // finished dailies for one date (Eastern), keyed by "<set>:<sport>"
    on: (date) => S.get("days", {})[date] || {},
    save(date, set, sport, result) {
      const days = S.get("days", {});
      days[date] = { ...(days[date] || {}), [`${set}:${sport}`]: result };
      persist("days", days);
    },
    // an unfinished daily, so leaving and coming back resumes it
    live: (set, sport) => S.get(`live3:${set}:${sport}`, null),
    saveLive: (set, sport, snap) => persist(`live3:${set}:${sport}`, snap),
    clearLive: (set, sport) => S.del(`live3:${set}:${sport}`),
  };

  /* ---------- Daily missions: { date, done: [mission ids] } ---------- */
  const missions = {
    get: () => S.get("missions", null),
    save: (m) => persist("missions", m),
  };

  /* ---------- Practice: prompts seen per set (no repeats until all are seen) ---------- */
  const practice = {
    seen: (set) => S.get("seen:" + set, []),
    saveSeen: (set, ids) => persist("seen:" + set, ids),
  };

  /* ---------- Games finished on this device: [{ d: "YYYY-MM-DD", set, sport, mode, pts }], newest last ---------- */
  const games = {
    log: () => S.get("gamelog", []),
    add: (e, max = 1000) => persist("gamelog", games.log().concat([e]).slice(-max)),
  };

  /* ---------- Stats, trophies, bests ---------- */
  const stats = {
    get: () => S.get("stats", {}),
    save: (s) => persist("stats", s),
    badges: () => S.get("badges", {}),
    saveBadges: (b) => persist("badges", b),
    bestStreak: () => S.get("best", 0),
    saveBestStreak: (n) => persist("best", n),
    // best result per sport: { score, unit, rank }
    bests: () => S.get("bests", {}),
    saveBests: (b) => persist("bests", b),
    // personal records: { run, pts, rare } (longest answer run, biggest single play, most Rare+ in a game)
    records: () => S.get("records", {}),
    saveRecords: (r) => persist("records", r),
    // career XP total (a number); null until the first award, so older saves can be backfilled
    xp: () => S.get("xp", null),
    saveXp: (n) => persist("xp", n),
  };

  /* ---------- Answer log: counts per prompt and wrong answers (Settings → Answer log) ---------- */
  const answers = {
    counts: () => S.get("counts", {}),
    count(pid, name) {
      const c = S.get("counts", {});
      const q = c[pid] || (c[pid] = { plays: 0, given: {} });
      q.plays++;
      if (name) q.given[name] = (q.given[name] || 0) + 1;
      persist("counts", c);
    },
    misses: () => S.get("misses", []),
    logMiss(entry, max = 500) {
      const log = S.get("misses", []);
      log.push(entry);
      persist("misses", log.slice(-max));
    },
    clearMisses: () => persist("misses", []),
  };

  /* ---------- Premium ("Birdi Plus") ----------
     No payments exist. The flag is the hook: a real store would set it after checkout, or a backend
     would return it with the account. Core play (every sport, subject, Daily and Practice) is never
     gated; only extras check isPremium(). Until there's a store, Settings has a "Preview Plus" switch.
     FREE_FOR_ALL: while growing the player base, every extra is unlocked for everyone and Settings hides
     the Plus card. Set it to false to bring the Plus gate (and the preview switch) back. */
  const FREE_FOR_ALL = true;
  const premium = {
    FREE: FREE_FOR_ALL,
    isPremium: () => !!S.get("plus", false),
    setPreview: (on) => persist("plus", !!on),
    // the extras Plus unlocks, listed in one place so the UI can show them
    FEATURES: {
      themes: "Bonus themes (Neon Night)",
      customColors: "Any jersey color with a color picker",
    },
    has: (feature) => (FREE_FOR_ALL || !!S.get("plus", false)) && !!premium.FEATURES[feature],
  };

  /* ---------- Account stub ---------- */
  const account = {
    user: null,                    // { id, name } once accounts exist
    signedIn: () => false,
    // A random id for this device, so the leaderboard can tell "you" apart from other teams with the same name
    playerId() {
      let id = S.get("pid", "");
      if (!id) {
        id = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        persist("pid", id);
      }
      return id;
    },
    // Everything saved, as one object (a future "sync" or "move to a new device")
    exportAll() {
      const out = {};
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith("birdi:v1:")) out[k.slice(9)] = JSON.parse(localStorage.getItem(k));
        }
      } catch { /* storage blocked */ }
      return out;
    },
    resetAll() {
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
        for (const k of keys) if (k && k.startsWith("birdi:")) localStorage.removeItem(k);
      } catch { /* storage blocked */ }
    },
  };

  B.db = { team, settings, daily, practice, missions, games, stats, answers, premium, account };
}
