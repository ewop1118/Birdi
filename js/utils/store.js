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

  B.store = { get, set, del };
}
