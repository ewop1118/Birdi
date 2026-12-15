/* Lucky City · clockui.js
   Everything that shows the city clock: the clock chip in the top bar (visible on every page),
   its details popover with speed controls, the City Clock card on the lobby, the Night Owl
   banner on the casino floor and the time-of-day colours used around the app.
   All of it reads LC.Clock (the one clock) and LC.CityTime (calendar, light, events). */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;
  const CT = () => LC.CityTime;
  const ic = (n) => LC.UI.icon(n);

  /** Real time as "1m 05s" / "45s". */
  function fmtDur(ms) {
    if (!isFinite(ms)) return "paused";
    const s = Math.max(0, Math.round(ms / 1000));
    return s >= 3600 ? Math.floor(s / 3600) + "h " + String(Math.floor((s % 3600) / 60)).padStart(2, "0") + "m" : s >= 60 ? Math.floor(s / 60) + "m " + String(s % 60).padStart(2, "0") + "s" : s + "s";
  }
  /** Real milliseconds until `hours` city hours have passed, at the current speed. */
  const realMs = (hours) => (LC.Clock.paused() ? Infinity : hours * LC.Clock.stepMs());
  const untilMidnight = () => fmtDur(realMs(24 - LC.Clock.hourF()));
  const season = (day) => (LC.Holdings ? LC.Holdings.seasonName(day) : "");

  /** Sun or moon position inside a little sky (0..1 coordinates). */
  function orb(atm) {
    const o = atm.sun || atm.moon;
    if (!o) return { x: 0.5, y: 1.2, moon: !atm.sun };
    return { x: 0.14 + 0.72 * U.clamp(o.t, 0, 1), y: 0.78 - 0.56 * o.alt, moon: !atm.sun };
  }
  /** A CSS gradient of the sky across the whole day (for the day bar). Cached per season. */
  const dayBarCache = {};
  function dayGradient(day) {
    const s = season(day);
    if (dayBarCache[s]) return dayBarCache[s];
    const stops = [];
    for (let h = 0; h <= 24; h += 1) { const a = CT().atmosphere(h % 24 || (h ? 23.99 : 0), s); stops.push(a.sky[1] + " " + ((h / 24) * 100).toFixed(1) + "%"); }
    return (dayBarCache[s] = "linear-gradient(90deg," + stops.join(",") + ")");
  }

  /* ---------- What's going on right now ---------- */
  function placesNow() {
    if (!LC.Holdings) return null;
    const as = S().holdings.assets.filter((a) => LC.Holdings.TYPES[a.type].kind === "business" && !LC.Holdings.building(a));
    if (!as.length) return null;
    let open = 0, busiest = null;
    as.forEach((a) => { const ti = LC.Holdings.timeInfo(a); if (!ti) return; if (ti.open) open++; if (ti.open && (!busiest || ti.busy > busiest.ti.busy)) busiest = { a, ti }; });
    return { n: as.length, open, busiest };
  }
  function eventList(n) {
    const t = LC.Clock.now(), act = CT().activeEvents(t.day, t.h), up = CT().upcoming(t.day, t.h, 8).filter((x) => x.in > 0).slice(0, n || 3);
    return { act, up, t };
  }
  function eventsHtml(n) {
    const { act, up, t } = eventList(n);
    return '<ul class="cc-events">' +
      act.map((e) => '<li class="on"><span class="cc-ev-ic">' + ic(e.icon) + "</span><div><b>" + e.name + '</b><small>' + e.desc + '</small></div><em>Now</em></li>').join("") +
      up.map((x) => '<li><span class="cc-ev-ic">' + ic(x.e.icon) + "</span><div><b>" + x.e.name + "</b><small>" + x.e.desc + "</small></div><em>" + CT().fmt12(t.h + x.in) + (x.in >= 24 - t.h ? " · " + CT().dateShort(t.day + Math.floor((t.h + x.in) / 24)).split(",")[0] : "") + "<small>" + (LC.Clock.paused() ? "clock paused" : "in " + fmtDur(realMs(x.in))) + "</small></em></li>").join("") + "</ul>";
  }
  function speedSeg(cls) {
    const sp = LC.Clock.speed();
    return '<div class="seg cc-speed ' + (cls || "") + '" role="radiogroup" aria-label="City clock speed">' + LC.Clock.SPEEDS.map((s) => '<button type="button" role="radio" data-speed="' + s + '" aria-checked="' + (s === sp) + '" class="' + (s === sp ? "on" : "") + '">' + (s === 0 ? ic("pause") + "Pause" : s + "×") + "</button>").join("") + "</div>";
  }
  function bindSpeed(host) {
    host.addEventListener("click", (e) => {
      const b = e.target.closest("[data-speed]"); if (!b) return;
      const sp = Number(b.dataset.speed);
      if (LC.Clock.setSpeed(sp)) { LC.Audio.play("click"); LC.UI.toast(sp === 0 ? "The city is paused. Markets, businesses and construction wait for you." : "The city clock runs at " + sp + "× speed. A city day now lasts " + fmtDur(24 * LC.CONFIG.city.stepMs / sp) + ".", { title: sp === 0 ? "Time paused" : "Clock speed " + sp + "×", icon: "clock", ms: 3200 }); }
    });
  }

  /* ---------- Top bar chip ---------- */
  let chip = null, pop = null, lastKey = "";
  function paintChip() {
    if (!chip) return;
    const t = LC.Clock.now(), atm = CT().atmosphere(t.h, season(t.day)), o = orb(atm);
    chip.style.setProperty("--sky0", atm.sky[0]); chip.style.setProperty("--sky1", atm.sky[1]);
    chip.style.setProperty("--ox", o.x.toFixed(3)); chip.style.setProperty("--oy", o.y.toFixed(3));
    const key = t.time + t.period + t.speed + t.day;
    if (key === lastKey) return;
    lastKey = key;
    chip.dataset.period = t.period;
    chip.classList.toggle("moon", o.moon);
    chip.classList.toggle("paused", t.paused);
    chip.setAttribute("aria-label", "City time " + t.time + ", " + t.dateLong + ", " + t.periodName + (t.paused ? ", paused" : t.speed > 1 ? ", " + t.speed + "× speed" : "") + ". Open clock details");
    chip.innerHTML = '<span class="cc-sky" aria-hidden="true"><i class="cc-orb"></i><i class="cc-hill"></i></span>' +
      '<span class="cc-text"><b class="cc-time">' + t.time + '</b><small class="cc-date">' + t.date.dayShort + " · " + t.date.monthShort + " " + t.date.dom + "</small></span>" +
      '<span class="cc-period">' + t.periodName + "</span>" +
      (t.paused ? '<span class="cc-flag">' + ic("pause") + "</span>" : t.speed > 1 ? '<span class="cc-flag">' + t.speed + "×</span>" : "");
    // the whole app knows the time of day (used for subtle colour accents)
    const de = document.documentElement;
    if (de.dataset.period !== t.period) de.dataset.period = t.period;
    de.style.setProperty("--tod-sky0", atm.sky[0]); de.style.setProperty("--tod-sky1", atm.sky[1]);
  }
  function popHtml() {
    const t = LC.Clock.now(), P = CT().PERIODS[t.period], pl = placesNow(), daily = LC.Progress.dailyAvailable();
    return '<div class="cc-pop-head"><div><span class="eyebrow">' + t.dateLong + " · " + season(t.day) + '</span><b class="cc-pop-time">' + t.time + '</b><span class="cc-pop-period tod-' + t.period + '">' + P.name + "</span><p>" + P.blurb + "</p></div></div>" +
      '<div class="cc-daybar" style="background:' + dayGradient(t.day) + '"><i style="left:' + ((t.h / 24) * 100).toFixed(2) + '%"></i></div><div class="hours-axis"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span><span>12 AM</span></div>' +
      '<h4 class="cc-h4">Clock speed</h4>' + speedSeg() +
      '<p class="muted small">' + (t.paused ? "Paused: the market, your holdings, construction and events wait until you resume." : "At " + t.speed + "× a city hour lasts " + fmtDur(LC.Clock.stepMs()) + " and a city day " + fmtDur(LC.Clock.stepMs() * 24) + ".") + " Time missed while the game is closed counts at 1×, up to " + LC.CONFIG.city.maxCatchUpDays + " days.</p>" +
      '<h4 class="cc-h4">Happening in the city</h4>' + eventsHtml(3) +
      '<div class="cc-pop-foot">' +
      (pl ? '<a href="#/empire" data-close>' + ic("map") + "<span><b>" + pl.open + " of " + pl.n + " businesses open</b><small>" + (pl.busiest ? "Busiest: " + U.esc(LC.Holdings.title(pl.busiest.a)) + " (" + pl.busiest.ti.busyText.toLowerCase() + ")" : "Everything is closed for the night") + "</small></span></a>" : "") +
      '<a href="#/rewards" data-close>' + ic("gift") + "<span><b>" + (daily ? "Daily reward ready" : "Daily reward claimed") + "</b><small>" + (daily ? "Claim it before the day ends" : LC.Clock.paused() ? "Next one at midnight (clock paused)" : "Next one at midnight, in " + untilMidnight()) + "</small></span></a></div>";
  }
  function openPop() {
    if (pop) return closePop();
    pop = document.createElement("div");
    pop.className = "cc-pop panel"; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "City clock");
    pop.innerHTML = popHtml();
    document.body.append(pop);
    place();
    chip.setAttribute("aria-expanded", "true");
    bindSpeed(pop);
    pop.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closePop(); });
    setTimeout(() => { document.addEventListener("pointerdown", outside, true); document.addEventListener("keydown", esc); }, 0);
    const first = U.$("[data-speed].on", pop); if (first) first.focus({ preventScroll: true });
  }
  function place() {
    if (!pop) return;
    const r = chip.getBoundingClientRect(), w = Math.min(360, root.innerWidth - 16);
    pop.style.width = w + "px";
    pop.style.top = Math.round(r.bottom + 8) + "px";
    pop.style.left = Math.round(U.clamp(r.right - w, 8, root.innerWidth - w - 8)) + "px";
  }
  function outside(e) { if (pop && !pop.contains(e.target) && !chip.contains(e.target)) closePop(); }
  function esc(e) { if (e.key === "Escape") { closePop(); chip.focus(); } }
  function closePop() {
    if (!pop) return;
    pop.remove(); pop = null;
    chip.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", outside, true); document.removeEventListener("keydown", esc);
  }
  function repaintPop() {
    if (!pop) return;
    const keep = document.activeElement && pop.contains(document.activeElement) ? document.activeElement.dataset.speed : null;
    pop.innerHTML = popHtml();
    if (keep != null) { const b = U.$('[data-speed="' + keep + '"]', pop); if (b) b.focus({ preventScroll: true }); }
  }

  /* ---------- Lobby card ---------- */
  function card() {
    return '<section class="city-card panel" data-citycard aria-label="City clock"></section>';
  }
  let cardKey = "";
  function paintCard(force) {
    const host = U.$("[data-citycard]");
    if (!host) return;
    const t = LC.Clock.now(), atm = CT().atmosphere(t.h, season(t.day)), o = orb(atm);
    host.style.setProperty("--sky0", atm.sky[0]); host.style.setProperty("--sky1", atm.sky[1]);
    host.style.setProperty("--ox", o.x.toFixed(3)); host.style.setProperty("--oy", o.y.toFixed(3));
    host.style.setProperty("--dark", atm.dark.toFixed(2)); host.style.setProperty("--glow", "rgba(" + atm.glow.slice(0, 3).map(Math.round).join(",") + "," + atm.glow[3].toFixed(2) + ")");
    host.dataset.period = t.period; host.classList.toggle("moon", o.moon);
    const key = t.time + t.speed + LC.Progress.dailyAvailable();
    if (!force && key === cardKey && host.firstChild) return;
    cardKey = key;
    const pl = placesNow(), P = CT().PERIODS[t.period];
    host.innerHTML = '<div class="cy-sky" aria-hidden="true"><i class="cy-stars"></i><i class="cy-orb"></i><div class="cy-skyline">' + skyline() + "</div></div>" +
      '<div class="cy-main"><span class="eyebrow">' + ic("clock") + "City time · " + season(t.day) + '</span><div class="cy-time">' + t.time + '</div><div class="cy-date">' + t.dateLong + '</div><span class="cc-pop-period tod-' + t.period + '">' + P.name + '</span><p class="muted small">' + P.blurb + "</p>" + speedSeg("cy-speed") + "</div>" +
      '<div class="cy-side"><h4 class="cc-h4">Right now in Lucky City</h4>' + eventsHtml(2) +
      (pl ? '<a class="cy-places" href="#/empire">' + ic("map") + "<span><b>" + pl.open + " of " + pl.n + " of your businesses open</b><small>" + (pl.busiest ? U.esc(LC.Holdings.title(pl.busiest.a)) + " is " + pl.busiest.ti.busyText.toLowerCase() + " right now" : "Doors open again in the morning") + "</small></span>" + ic("arrow") + "</a>" : '<a class="cy-places" href="#/empire">' + ic("map") + "<span><b>Watch the city live</b><small>Day and night play out on the My Empire map</small></span>" + ic("arrow") + "</a>") + "</div>";
    if (!host.dataset.bound) { host.dataset.bound = "1"; bindSpeed(host); }
  }
  // a little skyline with windows that light up at night (pure CSS, see style.css)
  let skyHtml = "";
  function skyline() {
    if (skyHtml) return skyHtml;
    const r = U.seeded(4242); let h = "";
    for (let i = 0; i < 18; i++) { const w = 4 + Math.floor(r() * 4), ht = 22 + Math.floor(r() * 60); h += '<b style="--w:' + w + ";--h:" + ht + ";--d:" + (r() * 3).toFixed(2) + 's"></b>'; }
    return (skyHtml = h);
  }

  /* ---------- Casino floor banner ---------- */
  function casinoBanner() {
    const t = LC.Clock.now(), mult = CT().casinoXp(t.day, t.h), owl = CT().EVENTS.find((e) => e.id === "nightowl");
    const nxt = CT().nextStart(owl, t.day, t.h);
    return '<div class="casino-clock panel tod-' + t.period + (mult > 1 ? " live" : "") + '" data-casinoclock>' + ic("moon") + "<div><b>" + (mult > 1 ? (mult >= 1.5 ? "Weekend Big Night" : "Night Owl Hours") + ": +" + Math.round((mult - 1) * 100) + "% XP on every game" : "Night Owl Hours start at 10 PM") + "</b><span>" + (mult > 1 ? "Until 4 AM city time. It's " + t.time + " on " + t.date.dayName + ". Only XP changes: odds and payouts are the same at every hour." : "It's " + t.time + ". From 10 PM to 4 AM every game earns +25% XP (+50% on Friday and Saturday nights)." + (LC.Clock.paused() ? " The city clock is paused." : " Starts in " + fmtDur(realMs(nxt)) + ".")) + "</span></div></div>";
  }

  /* ---------- Loop ---------- */
  function tick() {
    if (!S() || !S().city) return;
    paintChip();
    if (pop) { if (document.body.contains(pop)) repaintPop(); else pop = null; }
    paintCard();
    const cb = U.$("[data-casinoclock]"); if (cb && LC.Nav.current() === "casino") cb.outerHTML = casinoBanner();
  }

  LC.ClockUI = {
    fmtDur, realMs, untilMidnight, card, paintCard, casinoBanner, speedSeg, bindSpeed, tick, dayGradient,
    init() {
      chip = document.getElementById("cityClock");
      if (chip) { chip.addEventListener("click", openPop); }
      tick();
      setInterval(tick, 1000);
      LC.bus.on("city:speed", () => { lastKey = ""; tick(); paintCard(true); });
      LC.bus.on("daily", () => paintCard(true));
      root.addEventListener("resize", place);
      LC.bus.on("nav", closePop);
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
