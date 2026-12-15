/* Lucky City · citytime.js
   The city calendar and the rhythm of a city day, in one pure module (no DOM, testable in Node):
   - the calendar: day 1 is Monday, January 1 of Year 1; months have 30 days, a year has 360
   - the four parts of the day (morning, afternoon, evening, night) and 12-hour clock text
   - the light and sky colours for any moment, blended smoothly between key times
   - opening hours and hourly customer curves for every kind of place
   - city events that follow the clock: casino night owl hours, rush hours, weekends
   The live clock itself (what time it is now, speed and pause) is in clock.js. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});

  const MONTH = 30, YEAR = 360;
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const wrap = (h) => ((h % 24) + 24) % 24;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- Calendar ---------- */
  function weekday(day) { return (((day - 1) % 7) + 7) % 7; } // 0 = Monday
  const isWeekend = (day) => weekday(day) >= 5;
  function date(day) {
    const d = Math.max(1, Math.floor(day)), y = Math.floor((d - 1) / YEAR), inY = (d - 1) % YEAR;
    const m = Math.floor(inY / MONTH), wd = weekday(d);
    return { day: d, weekday: wd, dayName: DAYS[wd], dayShort: DAYS[wd].slice(0, 3), month: m, monthName: MONTHS[m], monthShort: MONTHS[m].slice(0, 3), dom: (inY % MONTH) + 1, year: y + 1, week: Math.floor((d - 1) / 7) + 1 };
  }
  /** "Mon, Jan 4" */
  function dateShort(day) { const t = date(day); return t.dayShort + ", " + t.monthShort + " " + t.dom; }
  /** "Monday, January 4, Year 1" */
  function dateLong(day) { const t = date(day); return t.dayName + ", " + t.monthName + " " + t.dom + ", Year " + t.year; }
  /** The city week a day belongs to (weeks start on Monday). */
  const weekOf = (day) => Math.floor((Math.max(1, day) - 1) / 7) + 1;

  /* ---------- Time of day ---------- */
  /** "2:05 PM". h is a fractional hour 0..24. */
  function fmt12(h, noMinutes) {
    h = wrap(h);
    let hh = Math.floor(h), mm = Math.floor((h - hh) * 60 + 1e-6);
    if (mm >= 60) { mm = 0; hh = (hh + 1) % 24; }
    const ap = hh < 12 ? "AM" : "PM", h12 = hh % 12 === 0 ? 12 : hh % 12;
    return noMinutes && !mm ? h12 + " " + ap : h12 + ":" + String(mm).padStart(2, "0") + " " + ap;
  }
  /** "7 AM–10 PM", or "Open 24 hours" */
  function fmtHours(hr) {
    if (!hr || hr[1] - hr[0] >= 24) return "Open 24 hours";
    return fmt12(hr[0], true) + "–" + (hr[1] % 24 === 0 ? "Midnight" : fmt12(hr[1], true));
  }
  const PERIODS = {
    morning: { id: "morning", name: "Morning", from: 5, to: 12, icon: "sunrise", blurb: "Shops open and the city wakes up." },
    afternoon: { id: "afternoon", name: "Afternoon", from: 12, to: 17, icon: "sun", blurb: "Bright sun, busy streets, lunch crowds." },
    evening: { id: "evening", name: "Evening", from: 17, to: 21, icon: "sunset", blurb: "Sunset. Streetlights flicker on and diners fill up." },
    night: { id: "night", name: "Night", from: 21, to: 5, icon: "moon", blurb: "Neon, headlights and the casino at full tilt." },
  };
  function period(h) {
    h = wrap(h);
    return h >= 5 && h < 12 ? "morning" : h >= 12 && h < 17 ? "afternoon" : h >= 17 && h < 21 ? "evening" : "night";
  }

  /* ---------- Light and sky ----------
     Key moments of the day; everything in between is blended, so nothing jumps.
     mul/add colour-grade the city (c' = c × mul + add), dark drives windows, lamps and neon,
     sky is the backdrop gradient (top, bottom), glow is a soft horizon light. */
  const KEYS = [
    { h: 0, mul: [0.26, 0.3, 0.46], add: [6, 10, 26], dark: 1, sky: ["#060a1c", "#141c3c"], glow: [60, 70, 140, 0.0] },
    { h: 4.6, mul: [0.26, 0.3, 0.46], add: [6, 10, 26], dark: 1, sky: ["#070b1e", "#18204a"], glow: [60, 70, 140, 0.0] },
    { h: 5.6, mul: [0.42, 0.4, 0.58], add: [18, 12, 34], dark: 0.86, sky: ["#1b1f4e", "#6a4a78"], glow: [255, 140, 120, 0.12] },
    { h: 6.5, mul: [0.85, 0.66, 0.66], add: [34, 14, 14], dark: 0.42, sky: ["#4a5d9a", "#f2a07a"], glow: [255, 150, 110, 0.3] },
    { h: 7.6, mul: [0.98, 0.88, 0.8], add: [14, 8, 2], dark: 0.06, sky: ["#6fa3d6", "#f6d0a2"], glow: [255, 200, 150, 0.16] },
    { h: 9.5, mul: [1, 0.99, 0.96], add: [2, 2, 0], dark: 0, sky: ["#5d9fdc", "#bfe0f6"], glow: [255, 240, 210, 0.04] },
    { h: 13, mul: [1.03, 1.03, 1.02], add: [0, 0, 0], dark: 0, sky: ["#4f97de", "#b8def8"], glow: [255, 255, 240, 0.0] },
    { h: 16.2, mul: [1.02, 0.97, 0.88], add: [6, 3, 0], dark: 0, sky: ["#5b98d2", "#d9dcc8"], glow: [255, 220, 160, 0.06] },
    { h: 18, mul: [1.02, 0.78, 0.6], add: [22, 6, 0], dark: 0.18, sky: ["#6a7fb8", "#f4a25e"], glow: [255, 150, 70, 0.3] },
    { h: 19.2, mul: [0.78, 0.5, 0.58], add: [26, 6, 22], dark: 0.55, sky: ["#4a3f80", "#e8708a"], glow: [255, 100, 120, 0.28] },
    { h: 20.4, mul: [0.42, 0.38, 0.56], add: [14, 8, 30], dark: 0.86, sky: ["#1e2152", "#5a3a72"], glow: [160, 90, 170, 0.12] },
    { h: 21.6, mul: [0.26, 0.3, 0.46], add: [6, 10, 26], dark: 1, sky: ["#080c22", "#18204a"], glow: [60, 70, 140, 0.0] },
    { h: 24, mul: [0.26, 0.3, 0.46], add: [6, 10, 26], dark: 1, sky: ["#060a1c", "#141c3c"], glow: [60, 70, 140, 0.0] },
  ];
  const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgbHex = (c) => "#" + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
  const lerp = (a, b, f) => a + (b - a) * f;
  const lerpA = (a, b, f) => a.map((v, i) => lerp(v, b[i], f));
  // ease so the blend between two keys is gentle at both ends
  const ease = (f) => f * f * (3 - 2 * f);
  /** Light at fractional hour h. Season nudges sunrise and sunset by up to ±40 minutes. */
  function atmosphere(h, season) {
    h = wrap(h);
    const shift = season === "Summer" ? 0.6 : season === "Winter" ? -0.6 : 0;
    // stretch the day in summer, squeeze it in winter, around noon
    let q = h;
    if (shift) { const d = h - 12.5; q = clamp(12.5 + d * (1 - shift * 0.09), 0, 23.999); }
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= q) i++;
    const a = KEYS[i], b = KEYS[i + 1], f = ease(clamp((q - a.h) / (b.h - a.h), 0, 1));
    const sky0 = lerpA(hexRGB(a.sky[0]), hexRGB(b.sky[0]), f), sky1 = lerpA(hexRGB(a.sky[1]), hexRGB(b.sky[1]), f);
    // the sun crosses the sky from 6 to 19 (adjusted by season); the moon from 19 to 6
    const rise = 6.1 - shift * 0.6, set = 19.1 + shift * 0.6;
    const sunT = (h - rise) / (set - rise), moonT = wrap(h - set) / (24 - (set - rise));
    return {
      h, mul: lerpA(a.mul, b.mul, f), add: lerpA(a.add, b.add, f), dark: lerp(a.dark, b.dark, f),
      sky: [rgbHex(sky0), rgbHex(sky1)], glow: lerpA(a.glow, b.glow, f),
      sun: sunT > -0.04 && sunT < 1.04 ? { t: sunT, alt: Math.sin(clamp(sunT, 0, 1) * Math.PI) } : null,
      moon: moonT > -0.04 && moonT < 1.04 && (sunT < 0 || sunT > 1) ? { t: moonT, alt: Math.sin(clamp(moonT, 0, 1) * Math.PI) } : null,
      stars: clamp((lerp(a.dark, b.dark, f) - 0.55) / 0.45, 0, 1),
    };
  }
  /** Grade one colour [r,g,b] by an atmosphere. */
  const grade = (c, atm) => [0, 1, 2].map((i) => clamp(c[i] * atm.mul[i] + atm.add[i], 0, 255));

  /* ---------- Customers by hour ----------
     Relative footfall for each hour of the day (0..1), and by day of the week (averages 1 over a week,
     so weekly earnings stay the same as before the clock existed; only the rhythm changes). */
  const CURVES = {
    dining:    [0.15, 0.1, 0.05, 0.03, 0.03, 0.05, 0.2, 0.45, 0.55, 0.4, 0.45, 0.9, 1, 0.85, 0.45, 0.35, 0.5, 0.85, 1, 0.95, 0.7, 0.5, 0.35, 0.25],
    laundry:   [0.05, 0.03, 0.02, 0.02, 0.03, 0.08, 0.3, 0.6, 0.85, 0.9, 0.8, 0.7, 0.65, 0.6, 0.6, 0.65, 0.75, 0.9, 1, 0.95, 0.75, 0.5, 0.25, 0.1],
    carwash:   [0, 0, 0, 0, 0, 0, 0.05, 0.25, 0.5, 0.75, 0.9, 1, 1, 0.95, 0.9, 0.85, 0.75, 0.6, 0.4, 0.2, 0.08, 0.03, 0, 0],
    retail:    [0, 0, 0, 0, 0, 0, 0, 0.05, 0.15, 0.35, 0.6, 0.8, 0.95, 0.9, 0.85, 0.85, 0.9, 1, 0.95, 0.8, 0.55, 0.25, 0.05, 0],
    office:    [0, 0, 0, 0, 0, 0, 0.05, 0.4, 0.9, 1, 1, 0.95, 0.9, 1, 1, 0.95, 0.85, 0.5, 0.15, 0.05, 0.02, 0, 0, 0],
    school:    [0, 0, 0, 0, 0, 0, 0, 0.5, 0.9, 0.6, 0.7, 0.9, 1, 0.6, 0.7, 0.9, 0.4, 0.15, 0.05, 0, 0, 0, 0, 0],
    commute:   [0.1, 0.05, 0.03, 0.03, 0.08, 0.3, 0.7, 1, 0.9, 0.5, 0.4, 0.45, 0.55, 0.45, 0.4, 0.55, 0.85, 1, 0.8, 0.55, 0.4, 0.3, 0.2, 0.15],
    gym:       [0.02, 0, 0, 0, 0.1, 0.5, 0.9, 0.8, 0.5, 0.35, 0.3, 0.4, 0.55, 0.4, 0.3, 0.4, 0.6, 0.95, 1, 0.85, 0.55, 0.25, 0.08, 0.03],
    hotel:     [0.35, 0.25, 0.15, 0.1, 0.1, 0.15, 0.35, 0.6, 0.85, 0.75, 0.6, 0.55, 0.5, 0.55, 0.7, 0.9, 1, 0.95, 0.9, 0.85, 0.8, 0.7, 0.6, 0.45],
    nightlife: [0.95, 0.85, 0.65, 0.4, 0.2, 0.1, 0.05, 0.05, 0.08, 0.1, 0.15, 0.2, 0.25, 0.25, 0.3, 0.35, 0.45, 0.55, 0.7, 0.85, 0.95, 1, 1, 1],
    warehouse: [0.1, 0.1, 0.1, 0.1, 0.2, 0.5, 0.9, 1, 1, 1, 0.95, 0.9, 0.85, 0.9, 0.95, 0.9, 0.8, 0.6, 0.4, 0.3, 0.2, 0.15, 0.1, 0.1],
    home:      [0.9, 0.9, 0.9, 0.9, 0.9, 0.85, 0.8, 0.6, 0.35, 0.3, 0.3, 0.3, 0.35, 0.3, 0.3, 0.35, 0.5, 0.7, 0.85, 0.95, 1, 1, 0.95, 0.92],
  };
  const WEEK = {
    dining:    [0.85, 0.85, 0.9, 0.95, 1.15, 1.2, 1.1],
    laundry:   [0.92, 0.92, 0.92, 0.95, 1, 1.15, 1.14],
    carwash:   [0.85, 0.85, 0.85, 0.9, 1, 1.3, 1.25],
    retail:    [0.85, 0.85, 0.85, 0.9, 1.05, 1.3, 1.2],
    office:    [1.3, 1.3, 1.3, 1.3, 1.25, 0.3, 0.25],
    school:    [1.36, 1.36, 1.36, 1.36, 1.36, 0.1, 0.1],
    commute:   [1.12, 1.12, 1.12, 1.12, 1.12, 0.7, 0.7],
    gym:       [1.05, 1, 1, 1, 0.95, 1, 1],
    hotel:     [0.9, 0.88, 0.9, 0.95, 1.12, 1.2, 1.05],
    nightlife: [0.8, 0.8, 0.85, 0.95, 1.2, 1.3, 1.1],
    warehouse: [1.12, 1.12, 1.12, 1.12, 1.12, 0.7, 0.7],
    home:      [1, 1, 1, 1, 1, 1, 1],
  };
  /** Which curve a type (and, for vending, its spot) follows. */
  const TYPE_CURVE = { laundromat: "laundry", carwash: "carwash", restaurant: "dining", hotel: "hotel", rental: "home", str: "home", apartment: "home", commercial: "retail", warehouse: "warehouse", office: "office", mall: "retail" };
  const SPOT_CURVE = { school: "school", mall: "retail", hotel: "hotel", gym: "gym", office: "office", station: "commute" };
  function curveFor(type, place) { return type === "vending" ? SPOT_CURVE[place] || "retail" : TYPE_CURVE[type] || "retail"; }

  /* ---------- Opening hours ----------
     [open, close] in hours (close may be 24). Businesses can choose a schedule: longer hours
     catch more customers but every extra hour costs staff wages (hourCost per extra hour). */
  const SCHEDULES = {
    std: { id: "std", name: "Standard hours" },
    late: { id: "late", name: "Extended hours" },
    allday: { id: "allday", name: "Open 24 hours" },
  };
  const HOURS = {
    laundromat: { std: [7, 22], late: [6, 24], allday: [0, 24], hourCost: 14 },
    carwash: { std: [8, 19], late: [7, 21], hourCost: 26 },
    restaurant: { std: [11, 22], late: [7, 24], allday: [0, 24], hourCost: 70 },
    hotel: { std: [0, 24] },
    vending: { std: [0, 24] },
    commercial: { std: [9, 21] }, mall: { std: [10, 21] }, office: { std: [7, 19] }, warehouse: { std: [6, 22] },
  };
  // a vending machine sells while the building around it is open
  const SPOT_HOURS = { school: [7, 18], mall: [9, 22], office: [7, 20], gym: [5, 23], hotel: [0, 24], station: [0, 24] };
  /** Opening hours of an asset-like {type, place, sched}. null = no opening hours (homes). */
  function hoursOf(a) {
    if (a.type === "vending") return SPOT_HOURS[a.place] || [0, 24];
    const H = HOURS[a.type];
    if (!H) return null;
    return H[a.sched] || H.std;
  }
  function schedulesFor(type) { const H = HOURS[type]; return H ? Object.keys(SCHEDULES).filter((k) => H[k]) : []; }
  function isOpenAt(hr, h) {
    if (!hr) return true;
    if (hr[1] - hr[0] >= 24) return true;
    h = wrap(h);
    return hr[1] > 24 ? h >= hr[0] || h < hr[1] - 24 : h >= hr[0] && h < hr[1];
  }
  const openHours = (hr) => (hr ? Math.min(24, hr[1] - hr[0]) : 24);
  /** Weight of late-night hours (9 PM to 5 AM) where night life is strong, e.g. near the casino. */
  const lateHour = (h) => h >= 21 || h < 5;
  /** Customers captured over a day with these hours, relative to the curve. night = area nightlife factor. */
  function capture(curve, hr, night) {
    const c = CURVES[curve]; let s = 0;
    for (let h = 0; h < 24; h++) if (isOpenAt(hr, h + 0.5)) s += c[h] * (lateHour(h) ? night || 1 : 1);
    return s;
  }
  /**
   * How a schedule changes a day's sales, relative to standard hours (1 = standard),
   * and the extra wages it costs per day.
   */
  function scheduleEffect(type, sched, night) {
    const H = HOURS[type];
    if (!H || !H[sched] || sched === "std") return { sales: 1, cost: 0, extra: 0 };
    const cv = curveFor(type), extra = openHours(H[sched]) - openHours(H.std);
    return { sales: capture(cv, H[sched], night) / capture(cv, H.std, night), cost: Math.max(0, extra) * (H.hourCost || 0), extra };
  }
  /** Day-of-week demand factor for a type and place (averages 1 across a week). */
  function weekFactor(type, place, day) { return WEEK[curveFor(type, place)][weekday(day)]; }
  /** Footfall right now for a curve, 0..1, with closed hours at 0. Smooth between hours. */
  function footfall(curve, h, hr) {
    if (hr && !isOpenAt(hr, h)) return 0;
    const c = CURVES[curve], i = Math.floor(wrap(h)), f = wrap(h) - i;
    return c[i] * (1 - f) + c[(i + 1) % 24] * f;
  }
  /** The busiest stretch of a curve within opening hours, e.g. [17, 20]. */
  function peak(curve, hr) {
    const c = CURVES[curve]; let best = -1, at = 12;
    for (let h = 0; h < 24; h++) if (isOpenAt(hr, h + 0.5)) { const v = c[h] + c[(h + 1) % 24] * 0.8 + c[(h + 23) % 24] * 0.8; if (v > best) { best = v; at = h; } }
    let a = at, b = at + 1;
    while (c[(a + 23) % 24] >= c[at] * 0.85 && isOpenAt(hr, a - 0.5) && at - a < 4) a--;
    while (c[b % 24] >= c[at] * 0.85 && isOpenAt(hr, b + 0.5) && b - at < 4) b++;
    return [wrap(a), b];
  }
  /** "Open now · closes 10 PM" / "Closed · opens 7 AM". */
  function openStatus(hr, h) {
    if (!hr) return { open: true, text: "" };
    if (hr[1] - hr[0] >= 24) return { open: true, text: "Open 24 hours" };
    const open = isOpenAt(hr, h);
    return open ? { open, text: "Open now · closes " + (hr[1] % 24 === 0 ? "at midnight" : fmt12(hr[1] % 24, true)) } : { open, text: "Closed · opens " + fmt12(hr[0], true) };
  }

  /* ---------- City events on the clock ---------- */
  const EVENTS = [
    { id: "nightowl", name: "Night Owl Hours", icon: "moon", where: "casino", desc: "Casino games earn +25% XP from 10 PM to 4 AM.", xp: 0.25,
      on: (day, h) => wrap(h) >= 22 || wrap(h) < 4, from: 22, to: 4 },
    { id: "weekendlights", name: "Weekend Big Night", icon: "star", where: "casino", desc: "Friday and Saturday nights: casino XP bonus rises to +50%.", xp: 0.5,
      on: (day, h) => { h = wrap(h); const wd = weekday(h < 4 ? day - 1 : day); return (wd === 4 || wd === 5) && (h >= 22 || h < 4); }, from: 22, to: 4, days: [4, 5] },
    { id: "rush", name: "Rush Hour", icon: "briefcase", where: "jobs", desc: "Rush-hour shifts pay +20% extra in the morning, lunch and evening rush.",
      on: (day, h) => { h = wrap(h); return (h >= 7 && h < 9.5) || (h >= 12 && h < 14) || (h >= 17 && h < 19.5); }, ranges: [[7, 9.5], [12, 14], [17, 19.5]] },
    { id: "graveyard", name: "Graveyard Shift", icon: "moon", where: "jobs", desc: "Night shifts worked between 10 PM and 6 AM pay +25% extra.",
      on: (day, h) => wrap(h) >= 22 || wrap(h) < 6, from: 22, to: 6 },
    { id: "weekend", name: "Weekend Crowds", icon: "users", where: "city", desc: "Saturday and Sunday: shops, car washes and the Boardwalk are busiest.",
      on: (day) => isWeekend(day) },
    { id: "brunch", name: "Weekend Brunch", icon: "sun", where: "city", desc: "Weekend mornings: restaurants that open early fill up.",
      on: (day, h) => isWeekend(day) && wrap(h) >= 8 && wrap(h) < 12, from: 8, to: 12, days: [5, 6] },
  ];
  function activeEvents(day, h) { return EVENTS.filter((e) => e.on(day, h)); }
  /** XP multiplier for casino rounds right now (1 = none). Only XP changes, never odds or payouts. */
  function casinoXp(day, h) {
    let b = 0; EVENTS.forEach((e) => { if (e.where === "casino" && e.xp && e.on(day, h)) b = Math.max(b, e.xp); });
    return 1 + b;
  }
  /** Pay bonus for a shift type at this time (0 = none). */
  function shiftBonus(shiftId, day, h) {
    if (shiftId === "rush" && EVENTS[2].on(day, h)) return 0.2;
    if (shiftId === "night" && EVENTS[3].on(day, h)) return 0.25;
    return 0;
  }
  /** Hours until an event next starts (scans ahead in quarter hours, up to 8 days). */
  function nextStart(ev, day, h) {
    if (ev.on(day, h)) return 0;
    for (let k = 0.25; k <= 24 * 8; k += 0.25) { const t = h + k, d = day + Math.floor(t / 24); if (ev.on(d, wrap(t))) return k; }
    return null;
  }
  function upcoming(day, h, n) {
    return EVENTS.map((e) => ({ e, in: nextStart(e, day, h) })).filter((x) => x.in != null).sort((a, b) => a.in - b.in).slice(0, n || 4);
  }

  const CityTime = (LC.CityTime = {
    MONTH, YEAR, DAYS, MONTHS, PERIODS, KEYS, CURVES, WEEK, HOURS, SPOT_HOURS, SCHEDULES, EVENTS,
    weekday, isWeekend, date, dateShort, dateLong, weekOf, fmt12, fmtHours, period, atmosphere, grade, hexRGB, rgbHex,
    curveFor, hoursOf, schedulesFor, isOpenAt, openHours, capture, scheduleEffect, weekFactor, footfall, peak, openStatus,
    activeEvents, casinoXp, shiftBonus, nextStart, upcoming, wrap,
  });
  if (typeof module !== "undefined" && module.exports) module.exports = CityTime;
})(typeof window !== "undefined" ? window : globalThis);
