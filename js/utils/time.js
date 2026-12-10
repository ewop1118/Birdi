/* Birdi · utils/time.js
   Dates for the daily puzzle. Every player's "today" is the date in US Eastern time, so the daily
   is the same for everyone and resets at midnight Eastern (EST/EDT, daylight saving handled by Intl).
   Pure functions, also loaded by the Node tests. */
(function (root) {
  const ZONE = "America/New_York";
  const pad = (n) => String(n).padStart(2, "0");
  let fmt = null;
  function parts(d) {
    fmt = fmt || new Intl.DateTimeFormat("en-US", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
    const o = {};
    for (const p of fmt.formatToParts(d)) o[p.type] = p.value;
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second };
  }
  // "YYYY-MM-DD" in Eastern time
  function dateKey(d = new Date()) { const p = parts(d); return `${p.y}-${pad(p.m)}-${pad(p.d)}`; }
  // Shift a "YYYY-MM-DD" key by whole days (calendar arithmetic, no time zones involved)
  function addDays(key, n) {
    const [y, m, d] = key.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d + n));
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  }
  // Milliseconds until the next midnight Eastern (23- and 25-hour days included)
  function msToMidnight(now = new Date()) {
    const t = now.getTime(), p = parts(now), today = dateKey(now);
    const guess = 86400000 - ((p.h * 3600 + p.mi * 60 + p.s) * 1000 + (t % 1000));
    for (const adj of [0, -3600000, 3600000]) {
      const c = guess + adj;
      if (dateKey(new Date(t + c)) !== today && dateKey(new Date(t + c - 1000)) === today) return c;
    }
    return guess;
  }
  const fmtCountdown = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  };
  const fmtTime = (sec) => {
    sec = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(sec / 60)}:${pad(sec % 60)}`;
  };
  const api = { ZONE, dateKey, addDays, msToMidnight, fmtCountdown, fmtTime };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else { root.B = root.B || {}; root.B.time = api; }
})(typeof window !== "undefined" ? window : globalThis);
