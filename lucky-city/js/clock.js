/* Lucky City · clock.js
   The one city clock everything runs on: the stock exchange, holdings, the empire map, jobs,
   casino events and daily rewards. Time only moves in the simulation: one city hour lasts
   CONFIG.city.stepMs real milliseconds at 1× speed (a city day is 4 real minutes).
   - The market moves every "step" (one city hour); businesses and properties earn once per city day.
   - Between steps the clock runs smoothly (hourF), so the time shown never jumps when you switch pages.
   - Speed can be paused, 1× or 2×. The speed, and the exact moment when paused, are saved.
   - When you come back after a break, the missed time is caught up at normal (1×) speed, but only up to
     CONFIG.city.maxCatchUpDays so nothing runs away while the tab is closed. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const C = () => LC.CONFIG.city;
  const S = () => LC.state;
  const SPEEDS = [0, 1, 2];

  const stepFns = [], dayFns = [];
  let timer = null;

  LC.Storage.addSection({
    key: "city",
    def: () => ({ day: 1, step: 8, last: 0, speed: 1, frac: 0 }),
    validate(raw) {
      const ok = (n, lo, hi) => typeof n === "number" && isFinite(n) && n >= lo && n <= hi;
      return {
        day: ok(raw && raw.day, 1, 1e7) ? Math.floor(raw.day) : 1,
        step: ok(raw && raw.step, 0, C().stepsPerDay - 1) ? Math.floor(raw.step) : 8,
        last: ok(raw && raw.last, 0, 1e14) ? raw.last : 0,
        speed: raw && SPEEDS.includes(raw.speed) ? raw.speed : 1,
        frac: ok(raw && raw.frac, 0, 0.9999) ? raw.frac : 0,
      };
    },
  });

  const CT = () => LC.CityTime;
  const stepDur = (sp) => C().stepMs / (sp || 1);
  const hoursPerStep = () => 24 / C().stepsPerDay;

  const Clock = (LC.Clock = {
    SPEEDS,
    /** fn(day, step, catchingUp) after every city hour. */
    onStep(fn) { stepFns.push(fn); },
    /** fn(day, catchingUp) when a new city day starts (after its first step handlers). */
    onDay(fn) { dayFns.push(fn); },
    day: () => S().city.day,
    step: () => S().city.step,
    speed: () => S().city.speed,
    paused: () => S().city.speed === 0,

    /** How far we are into the current city hour, 0..1. */
    frac() {
      const c = S().city;
      if (!c.speed) return c.frac || 0;
      if (!c.last) return 0;
      return Math.max(0, Math.min(1, (Date.now() - c.last) / stepDur(c.speed)));
    },
    /** The time of day as a fractional hour, 0 ≤ h < 24 (e.g. 14.5 = 2:30 PM). Smooth and never runs backwards within a day. */
    hourF() { return Math.min(23.9999, (S().city.step + Clock.frac()) * hoursPerStep()); },
    /** Absolute city hours since day 1 began (for construction timers and the like). */
    absHour() { return (S().city.day - 1) * 24 + Clock.hourF(); },
    /** Everything a clock face needs right now. */
    now() {
      const day = Clock.day(), h = Clock.hourF(), t = CT(), p = t.period(h);
      return { day, h, time: t.fmt12(h), period: p, periodName: t.PERIODS[p].name, date: t.date(day), dateShort: t.dateShort(day), dateLong: t.dateLong(day), speed: Clock.speed(), paused: Clock.paused() };
    },
    /** "Mon, Jan 12 · 2:00 PM" (whole city hours) */
    label(day, step) {
      const c = S().city;
      day = day == null ? c.day : day; step = step == null ? c.step : step;
      return CT().dateShort(day) + " · " + CT().fmt12(step * hoursPerStep());
    },
    /** Real milliseconds until the next city hour at the current speed (Infinity while paused). */
    msToNext() {
      const c = S().city;
      if (!c.speed) return Infinity;
      return Math.max(0, c.last + stepDur(c.speed) - Date.now());
    },
    /** Real milliseconds for one city hour at the current speed. */
    stepMs() { return stepDur(S().city.speed || 1); },

    /** Pause (0), normal (1) or double speed (2). Keeps the exact time of day, so nothing jumps. */
    setSpeed(sp) {
      if (!SPEEDS.includes(sp)) return false;
      const c = S().city;
      if (sp === c.speed) return true;
      Clock.catchUp();
      const f = Clock.frac();
      c.speed = sp;
      if (sp === 0) c.frac = Math.min(0.9999, f);
      else { c.last = Date.now() - f * stepDur(sp); c.frac = 0; }
      LC.Storage.save();
      LC.bus.emit("city:speed", { speed: sp });
      return true;
    },

    /** Advance one city hour. */
    advance(catchingUp) {
      const c = S().city;
      c.step += 1;
      let newDay = false;
      if (c.step >= C().stepsPerDay) { c.step = 0; c.day += 1; newDay = true; }
      stepFns.forEach((fn) => { try { fn(c.day, c.step, catchingUp); } catch (e) { console.error(e); } });
      if (newDay) dayFns.forEach((fn) => { try { fn(c.day, catchingUp); } catch (e) { console.error(e); } });
    },

    /**
     * Run every step that should have happened since we last looked. Returns the number of steps.
     * offline: time passed while the game was closed, which always counts at 1× speed.
     */
    catchUp(offline) {
      const c = S().city, now = Date.now();
      if (!c.speed) { c.last = now; return 0; }
      if (!c.last) { c.last = now; return 0; }
      const dur = offline ? C().stepMs : stepDur(c.speed);
      let due = Math.floor((now - c.last) / dur);
      if (due <= 0) return 0;
      const cap = C().maxCatchUpDays * C().stepsPerDay;
      if (due > cap) due = cap;
      const many = due > 1;
      for (let i = 0; i < due; i++) Clock.advance(many);
      if (due === cap) c.last = now;
      else {
        c.last += due * dur;
        // carry the part-hour left over into the current speed
        if (offline && dur !== stepDur(c.speed)) c.last = now - ((now - c.last) / dur) * stepDur(c.speed);
      }
      LC.Storage.save();
      if (many) LC.bus.emit("city:caughtup", { steps: due });
      return due;
    },

    start() {
      const c = S().city;
      // while paused there is nothing to catch up: the clock waits where it stopped
      const missed = c.speed ? Clock.catchUp(true) : 0;
      if (!c.speed) c.last = Date.now();
      clearInterval(timer);
      // checked four times a second so an hour turns over when the smooth clock says it does
      timer = setInterval(() => { if (Clock.catchUp()) LC.bus.emit("city:tick", { day: Clock.day(), step: Clock.step() }); }, 250);
      return missed;
    },
    stop() { clearInterval(timer); timer = null; },
  });

  if (typeof module !== "undefined" && module.exports) module.exports = Clock;
})(typeof window !== "undefined" ? window : globalThis);
