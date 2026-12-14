/* Lucky City · clock.js
   The city clock that the stock exchange and the holdings run on. Time only moves in the
   simulation: one city day is a few real minutes (CONFIG.city). The market moves every
   "step" (one city hour); businesses and properties earn once per city day.
   When you come back after a break, the missed time is caught up, but only up to
   CONFIG.city.maxCatchUpDays so nothing runs away while the tab is closed. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const C = () => LC.CONFIG.city;
  const S = () => LC.state;

  const stepFns = [], dayFns = [];
  let timer = null;

  LC.Storage.addSection({
    key: "city",
    def: () => ({ day: 1, step: 8, last: 0 }),
    validate(raw) {
      const ok = (n, lo, hi) => typeof n === "number" && isFinite(n) && n >= lo && n <= hi;
      return {
        day: ok(raw && raw.day, 1, 1e7) ? Math.floor(raw.day) : 1,
        step: ok(raw && raw.step, 0, C().stepsPerDay - 1) ? Math.floor(raw.step) : 8,
        last: ok(raw && raw.last, 0, 1e14) ? raw.last : 0,
      };
    },
  });

  const Clock = (LC.Clock = {
    /** fn(day, step, catchingUp) after every city hour. */
    onStep(fn) { stepFns.push(fn); },
    /** fn(day, catchingUp) when a new city day starts (after its first step handlers). */
    onDay(fn) { dayFns.push(fn); },
    day: () => S().city.day,
    step: () => S().city.step,
    /** "Day 12 · 14:00" */
    label(day, step) {
      const c = S().city;
      day = day == null ? c.day : day; step = step == null ? c.step : step;
      const h = Math.round((step * 24) / C().stepsPerDay);
      return "Day " + day + " · " + String(h).padStart(2, "0") + ":00";
    },
    /** Real milliseconds until the next city hour. */
    msToNext() { return Math.max(0, S().city.last + C().stepMs - Date.now()); },

    /** Advance one city hour. */
    advance(catchingUp) {
      const c = S().city;
      c.step += 1;
      let newDay = false;
      if (c.step >= C().stepsPerDay) { c.step = 0; c.day += 1; newDay = true; }
      stepFns.forEach((fn) => { try { fn(c.day, c.step, catchingUp); } catch (e) { console.error(e); } });
      if (newDay) dayFns.forEach((fn) => { try { fn(c.day, catchingUp); } catch (e) { console.error(e); } });
    },

    /** Run every step that should have happened since we last looked. Returns the number of steps. */
    catchUp() {
      const c = S().city, now = Date.now();
      if (!c.last) { c.last = now; return 0; }
      let due = Math.floor((now - c.last) / C().stepMs);
      if (due <= 0) return 0;
      const cap = C().maxCatchUpDays * C().stepsPerDay;
      if (due > cap) due = cap;
      const many = due > 1;
      for (let i = 0; i < due; i++) Clock.advance(many);
      c.last = due === cap ? now : c.last + due * C().stepMs;
      LC.Storage.save();
      if (many) LC.bus.emit("city:caughtup", { steps: due });
      return due;
    },

    start() {
      const missed = Clock.catchUp();
      clearInterval(timer);
      timer = setInterval(() => { if (Clock.catchUp()) LC.bus.emit("city:tick", { day: Clock.day(), step: Clock.step() }); }, 1000);
      return missed;
    },
    stop() { clearInterval(timer); timer = null; },
  });

  if (typeof module !== "undefined" && module.exports) module.exports = Clock;
})(typeof window !== "undefined" ? window : globalThis);
