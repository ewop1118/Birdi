/* Birdi · utils/store.js
   Every localStorage read and write goes through here, wrapped in try/catch,
   so the game still runs when storage is blocked (private windows, school policies). */
window.B = window.B || {};
{
  const KEY = "birdi:v1:";
  const mem = {}; // fallback when localStorage is unavailable

  const get = (k, d) => {
    try {
      const v = localStorage.getItem(KEY + k);
      return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v);
    } catch (e) {
      return k in mem ? mem[k] : d;
    }
  };
  const set = (k, v) => {
    mem[k] = v;
    try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) { /* storage off: keep in memory */ }
  };
  const del = (k) => {
    delete mem[k];
    try { localStorage.removeItem(KEY + k); } catch (e) { /* ignore */ }
  };

  // Bring over streaks and settings from the very first single-sport version.
  try {
    if (localStorage.getItem(KEY + "days") == null) {
      const old = JSON.parse(localStorage.getItem("fourthsmart:v1:days") || "null");
      if (old) {
        const n = {};
        for (const [k, v] of Object.entries(old)) n[k] = v && v.id ? { football: v } : v;
        set("days", n);
      }
      for (const k of ["muted", "best"]) {
        const v = localStorage.getItem("fourthsmart:v1:" + k);
        if (v != null) localStorage.setItem(KEY + k, v);
      }
    }
  } catch (e) { /* ignore */ }

  // Dates in the player's own time zone.
  const pad = (n) => String(n).padStart(2, "0");
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const msToMidnight = () => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n;
  };
  const fmtCountdown = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  };
  const fmtTime = (sec) => {
    sec = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(sec / 60)}:${pad(sec % 60)}`;
  };

  B.store = { get, set, del };
  B.time = { dateKey, msToMidnight, fmtCountdown, fmtTime };
  B.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
