/* Lucky City · jobs.js
   Careers: the Employment Office dashboard, applications, five-rank career ladders with job XP,
   shift types, career goals, timed shifts (the mini-games live in job-games.js) and paychecks. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const C = () => LC.CONFIG;
  const S = () => LC.state;

  const jobDef = (id) => C().jobs.find((j) => j.id === id);
  const blank = () => ({ shifts: 0, good: 0, best: 0, bestScore: 0, earned: 0, xp: 0, goals: {}, hiredAt: 0 });
  const record = (id) => S().jobs.records[id] || blank();
  const isOpen = (job) => LC.Progress.level() >= (job.unlock.level || 1);
  const shiftDef = (id) => C().shiftTypes.find((t) => t.id === id) || C().shiftTypes[0];
  /** Time-of-day pay bonus for a shift type on the city clock right now (rush hours, graveyard shift). */
  const timeBonus = (typeId) => (LC.CityTime && LC.Clock && S().city ? LC.CityTime.shiftBonus(typeId, LC.Clock.day(), LC.Clock.hourF()) : 0);
  /** One line about how the city clock affects shift pay right now. */
  function clockNote() {
    if (!LC.CityTime || !LC.Clock) return "";
    const n = LC.Clock.now(), CT = LC.CityTime, rush = CT.EVENTS.find((e) => e.id === "rush"), grave = CT.EVENTS.find((e) => e.id === "graveyard");
    const on = rush.on(n.day, n.h) ? "Rush hour is on: rush-hour shifts pay +20%." : grave.on(n.day, n.h) ? "It's the graveyard shift: night shifts pay +25%." : "";
    const nr = CT.nextStart(rush, n.day, n.h), ng = CT.nextStart(grave, n.day, n.h);
    const next = !on ? "Next bonus: " + (nr <= ng ? "rush hour at " + CT.fmt12(n.h + nr) : "graveyard shift at " + CT.fmt12(n.h + ng)) + "." : "";
    return '<p class="job-clock"><span class="tod tod-' + n.period + '"></span><b>' + n.time + "</b> · " + n.dateShort + ". " + on + " " + next + "</p>";
  }

  /** Career rank for a job: index 0..4, its title, pay multiplier and progress to the next one. */
  function rankInfo(id, xp) {
    const j = jobDef(id), rec = record(id);
    const x = xp == null ? rec.xp : xp;
    const r = LC.Progress.rankFor(x);
    const ladder = C().careerRanks;
    return {
      index: r.index, name: j.ranks[r.index], mult: r.rank.mult, xp: x,
      next: r.next ? { name: j.ranks[r.index + 1], xp: r.next.xp, mult: r.next.mult } : null,
      pct: r.next ? (x - ladder[r.index].xp) / (r.next.xp - ladder[r.index].xp) : 1,
      level: r.index + 1, levels: ladder.length,
    };
  }

  /** Pay for one shift. perf is 0..1, mult = rank multiplier × shift-type multiplier. */
  function payFor(job, perf, mult) {
    if (perf < 0.15) { const p = Math.round(job.minPay * 0.4 * mult); return { base: p, bonus: 0, total: p, early: true }; }
    const base = Math.round(job.minPay * mult);
    const bonus = Math.round((job.maxPay - job.minPay) * perf * mult);
    return { base, bonus, total: base + bonus, early: false };
  }
  const jobXpFor = (perf, shift) => Math.round((20 + 100 * perf) * shift.xp);
  const grade = (p) => (p >= 0.95 ? "S" : p >= 0.8 ? "A" : p >= 0.6 ? "B" : p >= 0.4 ? "C" : p >= 0.15 ? "D" : "F");
  const gradeText = { S: "Outstanding", A: "Great work", B: "Solid shift", C: "Getting there", D: "Rough shift", F: "Sent home early" };

  /* ---------- Career goals: unlockable challenges per job ---------- */
  const GOALS = {
    fastfood: [
      { id: "ff_8", rank: 0, text: "Serve 8 orders in one shift", cash: 120, xp: 60, test: (s) => s.served >= 8 },
      { id: "ff_combo5", rank: 1, text: "Build a ×5 combo of flawless orders", cash: 200, xp: 90, test: (s) => s.maxCombo >= 5 },
      { id: "ff_nowalk", rank: 2, text: "Serve 8+ orders with nobody walking out", cash: 320, xp: 130, test: (s) => s.served >= 8 && s.walkouts === 0 },
      { id: "ff_score", rank: 3, text: "Score 3,000 points in one shift", cash: 480, xp: 180, test: (s) => s.score >= 3000 },
    ],
    grocery: [
      { id: "gr_25", rank: 0, text: "Sort 25 items in one shift", cash: 120, xp: 60, test: (s) => s.sorted >= 25 },
      { id: "gr_combo10", rank: 1, text: "Reach a ×10 sorting combo", cash: 200, xp: 90, test: (s) => s.maxCombo >= 10 },
      { id: "gr_clean", rank: 2, text: "Sort 25+ items with nothing falling off", cash: 320, xp: 130, test: (s) => s.sorted >= 25 && s.missed === 0 },
      { id: "gr_score", rank: 3, text: "Score 3,000 points in one shift", cash: 480, xp: 180, test: (s) => s.score >= 3000 },
    ],
    hotel: [
      { id: "ht_6", rank: 0, text: "Check in 6 guests in one shift", cash: 140, xp: 60, test: (s) => s.checkedIn >= 6 },
      { id: "ht_streak", rank: 1, text: "4 flawless check-ins in a row", cash: 220, xp: 90, test: (s) => s.maxStreak >= 4 },
      { id: "ht_id", rank: 2, text: "Catch a guest with a fake ID", cash: 340, xp: 130, test: (s) => s.idCatches >= 1 },
      { id: "ht_perfect", rank: 3, text: "7+ check-ins with zero mistakes", cash: 500, xp: 180, test: (s) => s.checkedIn >= 7 && s.mistakes === 0 },
    ],
    delivery: [
      { id: "dv_5", rank: 0, text: "Make 5 on-time deliveries in one shift", cash: 150, xp: 60, test: (s) => s.onTime >= 5 },
      { id: "dv_streak", rank: 1, text: "Deliver 6 in a row on time", cash: 240, xp: 90, test: (s) => s.bestStreak >= 6 },
      { id: "dv_eff", rank: 2, text: "Average 90% route efficiency over 3+ routes", cash: 360, xp: 130, test: (s) => s.routes >= 3 && s.eff >= 0.9 },
      { id: "dv_10", rank: 3, text: "Make 10 on-time deliveries in one shift", cash: 520, xp: 180, test: (s) => s.onTime >= 10 },
    ],
    security: [
      { id: "sc_5", rank: 0, text: "File 5 correct reports in one shift", cash: 160, xp: 60, test: (s) => s.correct >= 5 },
      { id: "sc_quiz", rank: 1, text: "Ace both observation checks", cash: 250, xp: 90, test: (s) => s.quizAsked >= 2 && s.quizRight >= 2 },
      { id: "sc_clean", rank: 2, text: "6+ correct reports with no false alarms", cash: 380, xp: 130, test: (s) => s.correct >= 6 && s.falseAlarms === 0 },
      { id: "sc_10", rank: 3, text: "File 10 correct reports in one shift", cash: 560, xp: 180, test: (s) => s.correct >= 10 },
    ],
  };

  /* ---------- Icons ---------- */
  function jobIcon(id) {
    const map = {
      fastfood: '<svg viewBox="0 0 64 44" aria-hidden="true"><g transform="translate(0 0)">' + '<path d="M3 21c0-12 13-19 29-19s29 7 29 19z" fill="#e0a043"/><rect x="3" y="23" width="58" height="7" rx="3.5" fill="#5a3416"/><rect x="5" y="30" width="54" height="4" rx="2" fill="#5bb04a"/><path d="M4 34h56v3a7 7 0 0 1-7 7H11a7 7 0 0 1-7-7z" fill="#d6913a"/></g></svg>',
      grocery: '<svg viewBox="0 0 24 24" class="ic"><path d="M3 4h2l2.5 11h11L21 7H6.2"/><circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/></svg>',
      hotel: '<svg viewBox="0 0 24 24" class="ic"><path d="M4 18h16M6 18v-4a6 6 0 0 1 12 0v4M12 8V6M10 6h4"/></svg>',
      delivery: '<svg viewBox="0 0 24 24" class="ic"><path d="M2 7h11v9H2zM13 10h4l3 3v3h-7"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
      security: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    };
    return map[id] || "";
  }

  /* =====================================================================
     Employment office (#/jobs): dashboard + job board
     ===================================================================== */
  function shiftCards(j, ri) {
    return C().shiftTypes.map((t) => {
      const open = ri.index >= t.rank;
      const tb = timeBonus(t.id), lo = Math.round(j.minPay * ri.mult * t.pay * (1 + tb)), hi = Math.round(j.maxPay * ri.mult * t.pay * (1 + tb));
      return '<div class="shift-card' + (open ? "" : " locked") + '" data-type="' + t.id + '">' +
        '<div class="sc-top"><b>' + t.name + "</b>" + (tb ? '<span class="sc-bonus">+' + Math.round(tb * 100) + "% now</span>" : "") + (t.difficulty ? '<span class="sc-diff">' + "●".repeat(t.difficulty + 1) + "</span>" : '<span class="sc-diff">●</span>') + "</div>" +
        "<p>" + t.desc + "</p>" +
        '<div class="sc-pay">' + U.fmt(lo) + "–" + U.fmt(hi) + "<small> · " + j.seconds + "s · ×" + t.xp + " job XP</small></div>" +
        (open ? '<a class="btn btn-gold btn-sm" href="#/work/' + j.id + "/" + t.id + '">Start ' + t.name.toLowerCase() + "</a>" : '<div class="jc-lock">' + LC.UI.icon("lock") + "Unlocks at " + j.ranks[t.rank] + "</div>") +
        "</div>";
    }).join("");
  }
  function goalList(j, rec, ri) {
    return '<ul class="goal-list">' + GOALS[j.id].map((g) => {
      const done = !!rec.goals[g.id], open = ri.index >= g.rank;
      return '<li class="' + (done ? "done" : open ? "open" : "locked") + '"><span class="gl-ic">' + LC.UI.icon(done ? "check" : open ? "target" : "lock") + "</span>" +
        '<span class="gl-text"><b>' + g.text + "</b><small>" + (done ? "Completed" : open ? "Reward: " + U.fmt(g.cash) + " + " + g.xp + " job XP" : "Unlocks at " + j.ranks[g.rank]) + "</small></span></li>";
    }).join("") + "</ul>";
  }

  function renderOffice(el) {
    const cur = S().jobs.current ? jobDef(S().jobs.current) : null;
    const broke = LC.Economy.isBroke();
    let h = '<div class="office-hero panel">' +
      '<div class="oh-text"><span class="eyebrow">Lucky City Employment Office</span><h2>' + (cur ? "Your career dashboard" : "Find honest work") + "</h2>" +
      "<p>" + (broke ? "You're out of chips. Work a few shifts to earn your way back to the casino floor." : "Steady paychecks, promotions and career goals. No house edge: the better you work, the more you earn.") + "</p></div>" +
      '<div class="oh-stats">' + LC.UI.stat("Shifts worked", U.num(S().jobs.totalShifts)) + LC.UI.stat("Total wages", U.fmt(S().wallet.wagesEarned)) + "</div></div>";

    if (cur) {
      const rec = record(cur.id), ri = rankInfo(cur.id);
      const hourly = (cur.minPay * ri.mult) / C().shiftHours;
      const goalsDone = Object.keys(rec.goals).length;
      h += '<section class="career panel">' +
        '<div class="cr-head"><div class="cj-icon">' + jobIcon(cur.id) + '</div><div class="cr-title"><span class="eyebrow">' + cur.employer + "</span><h3>" + ri.name + "</h3><p>" + cur.title + " · Level " + ri.level + " of " + ri.levels + "</p></div>" +
        '<div class="cr-ladder" aria-label="Career ladder">' + cur.ranks.map((n, i) => '<span class="' + (i < ri.index ? "past" : i === ri.index ? "now" : "") + '" title="' + n + '">' + (i + 1) + "</span>").join("") + "</div></div>" +
        '<div class="promo"><div class="promo-top"><span>' + (ri.next ? "Next promotion: <b>" + ri.next.name + "</b> (+" + Math.round((ri.next.mult / ri.mult - 1) * 100) + "% pay)" : "Top of the ladder. You run the place.") + "</span><span>" + (ri.next ? U.num(ri.xp) + " / " + U.num(ri.next.xp) + " job XP" : U.num(ri.xp) + " job XP") + '</span></div><div class="bar"><i style="width:' + Math.round(ri.pct * 100) + '%"></i></div></div>' +
        '<div class="cr-stats">' + LC.UI.stat("Hourly wage", U.fmtCents(hourly) + "/hr") + LC.UI.stat("Wages at this job", U.fmt(rec.earned)) + LC.UI.stat("Best shift score", rec.bestScore ? U.num(rec.bestScore) : "–") +
        LC.UI.stat("Best rating", rec.shifts ? grade(rec.best) + " · " + U.pct(rec.best) : "–") + LC.UI.stat("Shifts worked", rec.shifts) + LC.UI.stat("Career goals", goalsDone + " / " + GOALS[cur.id].length) + "</div>" +
        '<h4 class="cr-sub">' + LC.UI.icon("clock") + 'Available shifts</h4>' + clockNote() + '<div class="shift-cards">' + shiftCards(cur, ri) + "</div>" +
        '<h4 class="cr-sub">' + LC.UI.icon("target") + "Career goals</h4>" + goalList(cur, rec, ri) +
        "</section>";
    }

    h += '<h3 class="section-title">Job board</h3><div class="job-grid">';
    C().jobs.forEach((j) => {
      const open = isOpen(j), rec = record(j.id), ri = rankInfo(j.id), mine = cur && cur.id === j.id;
      h += '<div class="job-card panel' + (open ? "" : " locked") + (mine ? " mine" : "") + '">' +
        '<div class="jc-top"><div class="jc-icon">' + jobIcon(j.id) + '</div><div><h4>' + j.title + "</h4><small>" + j.employer + "</small></div></div>" +
        "<p>" + j.blurb + "</p>" +
        '<div class="jc-meta"><span><b>' + U.fmt(j.minPay) + "–" + U.fmt(j.maxPay) + "</b> per shift</span><span>" + U.fmtCents(j.minPay / C().shiftHours) + "/hr + bonus</span></div>" +
        '<div class="jc-ladder">' + j.ranks.map((n, i) => '<span class="' + (rec.shifts && i <= ri.index ? "on" : "") + '">' + n + "</span>").join('<i aria-hidden="true">›</i>') + "</div>" +
        (rec.shifts ? '<div class="jc-rec">' + ri.name + " · " + U.plural(rec.shifts, "shift") + " · best " + grade(rec.best) + "</div>" : "") +
        (mine ? '<a class="btn btn-gold btn-sm" href="#/work/' + j.id + '">Work a shift</a>'
          : open ? '<button type="button" class="btn btn-ghost btn-sm" data-apply="' + j.id + '">' + (rec.shifts ? "Switch to this job" : "Apply") + "</button>"
            : '<div class="jc-lock">' + LC.UI.icon("lock") + "Requires level " + j.unlock.level + "</div>") +
        "</div>";
    });
    h += "</div>";
    el.innerHTML = '<div class="page">' + h + "</div>";
    U.$$("[data-apply]", el).forEach((b) => b.addEventListener("click", () => apply(b.dataset.apply)));
  }

  async function apply(id) {
    const j = jobDef(id);
    if (!isOpen(j)) return;
    const cur = S().jobs.current;
    const known = S().jobs.records[id];
    const form = U.h("form.app-form");
    form.innerHTML =
      '<div class="app-head"><div class="jc-icon">' + jobIcon(id) + "</div><div><b>" + j.title + "</b><small>" + j.employer + "</small></div></div>" +
      '<label>Full name<input name="name" maxlength="18" required value="' + U.esc(S().profile.name || "") + '" autocomplete="off"></label>' +
      '<label>Preferred shift<select name="shift"><option>Morning</option><option>Afternoon</option><option>Night</option></select></label>' +
      '<label>Why do you want this job?<select name="why"><option>I need the money</option><option>I love the work</option><option>The casino took everything</option><option>Career growth</option></select></label>' +
      '<label class="check"><input type="checkbox" name="agree" required> I promise to show up on time and work hard.</label>' +
      (cur && cur !== id ? '<p class="muted small">You\'ll leave your job as ' + jobDef(cur).title + ". Your rank there is kept if you come back.</p>" : "") +
      '<p class="app-err" hidden></p>';
    const ok = await LC.UI.modal({
      title: "Job application", node: form,
      actions: [
        { label: "Cancel", cls: "btn-ghost", value: false },
        {
          label: "Submit application", cls: "btn-gold", value: true,
          onClick: () => {
            const err = U.$(".app-err", form);
            if (!form.name.value.trim()) { err.hidden = false; err.textContent = "Please enter your name."; form.name.focus(); return false; }
            if (!form.agree.checked) { err.hidden = false; err.textContent = "Please tick the box to agree."; return false; }
            if (!S().profile.name) S().profile.name = form.name.value.trim().replace(/[<>]/g, "").slice(0, 18);
            return true;
          },
        },
      ],
    });
    if (!ok) return;
    let closeReview = null;
    const review = LC.UI.modal({ title: "Reviewing your application", html: '<div class="reviewing"><div class="spinner"></div><p>' + j.employer + " is looking over your application…</p></div>", dismissable: false, onOpen: (b, close) => (closeReview = close) });
    await U.wait(1100);
    if (closeReview) closeReview();
    await review;
    S().jobs.current = id;
    if (!S().jobs.records[id]) S().jobs.records[id] = Object.assign(blank(), { hiredAt: Date.now() });
    LC.Storage.save();
    LC.Audio.play("achieve");
    const ri = rankInfo(id);
    const go = await LC.UI.modal({
      title: known ? "Welcome back!" : "You're hired!",
      html: '<div class="hired"><div class="hired-ic">' + jobIcon(id) + "</div><p>Welcome to <b>" + j.employer + "</b>. You start as <b>" + ri.name + "</b>.</p>" +
        "<p class='muted'>Pay: " + U.fmt(Math.round(j.minPay * ri.mult)) + "–" + U.fmt(Math.round(j.maxPay * ri.mult)) + " per " + j.seconds + "-second shift, based on how well you work. Every shift earns job XP toward promotions, harder shifts and career goals.</p>" +
        '<ol class="career-preview">' + j.ranks.map((n, i) => "<li" + (i === ri.index ? ' class="now"' : "") + ">" + n + "</li>").join("") + "</ol></div>",
      actions: [{ label: "Later", cls: "btn-ghost", value: false }, { label: "Start first shift", cls: "btn-gold", value: true }],
    });
    LC.bus.emit("job:hired", { id });
    if (go) LC.Nav.go("work/" + id); else LC.Nav.refresh("jobs");
  }

  /* =====================================================================
     Work screen (#/work/<id>[/<shiftType>])
     ===================================================================== */
  let shift = null;

  function renderWork(el, params) {
    const id = params[0];
    const j = jobDef(id);
    if (!j || S().jobs.current !== id) { setTimeout(() => LC.Nav.go("jobs"), 0); return; }
    stopShift();
    const rec = record(id), ri = rankInfo(id);
    let type = shiftDef(params[1] || S().jobs.shiftType);
    if (ri.index < type.rank) type = C().shiftTypes[0];
    const paint = () => {
      const tb = timeBonus(type.id), mult = ri.mult * type.pay * (1 + tb);
      const lo = Math.round(j.minPay * mult), hi = Math.round(j.maxPay * mult);
      el.innerHTML = '<div class="page work-page">' +
        '<div class="work-brief panel">' +
        '<div class="wb-head"><div class="jc-icon big">' + jobIcon(id) + '</div><div><span class="eyebrow">' + j.employer + "</span><h2>" + j.title + "</h2><p>" + ri.name + " · Shift " + (rec.shifts + 1) + "</p></div></div>" +
        '<div class="wb-types seg" role="radiogroup" aria-label="Shift type">' + C().shiftTypes.map((t) => '<button type="button" role="radio" data-t="' + t.id + '" class="' + (t.id === type.id ? "on" : "") + '" aria-checked="' + (t.id === type.id) + '"' + (ri.index < t.rank ? " disabled title=\"Unlocks at " + j.ranks[t.rank] + '"' : "") + ">" + (ri.index < t.rank ? LC.UI.icon("lock") : "") + t.name + "</button>").join("") + "</div>" +
        '<div class="wb-grid">' + LC.UI.stat("Shift length", j.seconds + " sec") + LC.UI.stat("Hourly wage", U.fmtCents(lo / C().shiftHours) + "/hr") + LC.UI.stat("Pay range", U.fmt(lo) + "–" + U.fmt(hi)) + LC.UI.stat("Your best", rec.shifts ? grade(rec.best) + " · " + U.num(rec.bestScore) + " pts" : "–") + "</div>" +
        clockNote() +
        '<div class="wb-how"><h4>' + LC.UI.icon("info") + "How to work this shift</h4><p>" + j.how + "</p>" + (type.difficulty ? '<p class="muted small">' + type.name + ": " + type.desc + " Expect a faster pace and trickier requests.</p>" : "") + "</div>" +
        '<div class="wb-actions"><a href="#/jobs" class="btn btn-ghost">Back to office</a><button type="button" class="btn btn-gold btn-lg" data-clockin>Clock in</button></div>' +
        "</div></div>";
      U.$("[data-clockin]", el).addEventListener("click", () => startShift(el, j, type));
      U.$$("[data-t]", el).forEach((b) => b.addEventListener("click", () => {
        if (b.disabled) return;
        type = shiftDef(b.dataset.t); S().jobs.shiftType = type.id; LC.Storage.save(); LC.Audio.play("click"); paint();
      }));
    };
    paint();
  }

  async function startShift(el, j, type) {
    LC.Audio.play("click");
    S().jobs.shiftType = type.id;
    const ri = rankInfo(j.id);
    const page = U.$(".work-page", el);
    page.innerHTML = '<div class="shift panel"><div class="shift-hud"><div class="sh-job">' + jobIcon(j.id) + "<b>" + j.title + "</b><small>" + type.name + '</small></div><div class="sh-status" aria-live="polite"></div><div class="sh-score"><span>Score</span><b>0</b></div><div class="sh-time"><b>' + j.seconds + '</b><span>sec</span></div></div><div class="sh-bar"><i></i></div><div class="sh-feedback" aria-live="assertive"></div><div class="sh-area"></div><div class="countdown"></div></div>';
    const area = U.$(".sh-area", page), cd = U.$(".countdown", page), fb = U.$(".sh-feedback", page), scoreEl = U.$(".sh-score b", page);
    // the time bonus is fixed when you clock in
    shift = { job: j, type, running: false, act: null, bonus: timeBonus(type.id) };
    const my = shift;
    for (const n of ["3", "2", "1", "GO"]) {
      if (shift !== my) return;
      cd.textContent = n; cd.classList.remove("pop"); void cd.offsetWidth; cd.classList.add("pop");
      LC.Audio.play(n === "GO" ? "good" : "tick");
      await U.waitRaw(LC.motion.reduced() ? 350 : 650);
    }
    if (shift !== my) return;
    cd.remove();
    let fbTimer = null, shownScore = 0;
    const flash = (text, cls) => {
      fb.textContent = text; fb.className = "sh-feedback show " + cls;
      clearTimeout(fbTimer); fbTimer = setTimeout(() => (fb.className = "sh-feedback"), 1100);
    };
    const api = {
      good: (t) => { LC.Audio.play("good"); flash(t || "Nice!", "good"); },
      bad: (t) => { LC.Audio.play("bad"); flash(t || "Oops", "bad"); },
      hud: (t) => { const s = U.$(".sh-status", page); if (s) s.textContent = t; },
      points: (n, near) => {
        if (near) LC.UI.floatText(near, (n >= 0 ? "+" : "") + n, n >= 0 ? "pts" : "neg");
        shownScore += n;
        scoreEl.textContent = U.num(Math.max(0, shownScore));
        replay(scoreEl.parentNode, "bump");
      },
    };
    const difficulty = Math.min(6, ri.index + type.difficulty);
    shift.act = LC.JobGames[j.activity](area, api, { difficulty, seconds: j.seconds, rank: ri.index });
    shift.running = true;
    const total = j.seconds * 1000, start = performance.now();
    const timeEl = U.$(".sh-time b", page), bar = U.$(".sh-bar i", page), shEl = U.$(".shift", page);
    const tick = () => {
      if (shift !== my || !my.running) return;
      const left = Math.max(0, total - (performance.now() - start));
      timeEl.textContent = Math.ceil(left / 1000);
      bar.style.transform = "scaleX(" + left / total + ")";
      shEl.classList.toggle("hurry", left < 10000);
      if (left <= 0) return endShift(el, my);
      my.raf = requestAnimationFrame(tick);
    };
    my.raf = requestAnimationFrame(tick);
  }
  function replay(node, cls) { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); }

  function stopShift() {
    if (!shift) return;
    shift.running = false;
    cancelAnimationFrame(shift.raf);
    if (shift.act) shift.act.stop();
    shift = null;
  }

  function endShift(el, my) {
    const j = my.job, type = my.type;
    my.running = false;
    const r = my.act.result();
    my.act.stop();
    shift = null;
    LC.Audio.play("whoosh");

    const rec = S().jobs.records[j.id] || (S().jobs.records[j.id] = Object.assign(blank(), { hiredAt: Date.now() }));
    const before = rankInfo(j.id);
    const pay = payFor(j, r.perf, before.mult * type.pay * (1 + (my.bonus || 0)));
    const g = grade(r.perf);
    const newBest = r.score > rec.bestScore;
    rec.shifts++; rec.earned += pay.total; rec.best = Math.max(rec.best, r.perf); rec.bestScore = Math.max(rec.bestScore, r.score);
    if (r.perf >= C().goodShiftPerf) rec.good++;
    S().jobs.totalShifts++;
    // Career goals completed this shift (only those unlocked at the rank you worked at)
    const goals = GOALS[j.id].filter((gl) => !rec.goals[gl.id] && before.index >= gl.rank && gl.test(r.stats || {}));
    goals.forEach((gl) => (rec.goals[gl.id] = 1));
    const goalCash = goals.reduce((a, gl) => a + gl.cash, 0), goalXp = goals.reduce((a, gl) => a + gl.xp, 0);
    const jx = jobXpFor(r.perf, type) + goalXp;
    rec.xp += jx;
    const after = rankInfo(j.id);
    const promoted = after.index > before.index;
    const xp = Math.round(C().xp.shiftBase + C().xp.shiftPerf * r.perf);
    LC.Economy.earn(pay.total, "wage", j.title + " paycheck");
    if (goalCash) LC.Economy.earn(goalCash, "wage", j.title + " career bonus");
    LC.Progress.addXP(xp);
    LC.bus.emit("shift", { job: j.id, perf: r.perf, pay: pay.total + goalCash, score: r.score, grade: g, promoted, goals: goals.length });

    const hourly = (j.minPay * before.mult * type.pay * (1 + (my.bonus || 0))) / C().shiftHours;
    const page = U.$(".work-page", el);
    const unlockedTypes = promoted ? C().shiftTypes.filter((t) => t.rank > before.index && t.rank <= after.index) : [];
    page.innerHTML = '<div class="paycheck panel grade-' + g + '">' +
      '<div class="pc-head"><div><span class="eyebrow">' + j.employer + " · " + type.name + '</span><h2>Paycheck</h2></div><div class="pc-grade"><b>' + g + "</b><span>" + gradeText[g] + "</span></div></div>" +
      '<div class="pc-perf"><div class="ring" style="--p:' + r.perf + '"><b>' + Math.round(r.perf * 100) + '%</b><small>performance</small></div><ul>' +
      '<li class="pc-score"><span>Shift score</span><b>' + U.num(r.score) + (newBest && rec.shifts > 1 ? ' <em class="tag">New best</em>' : "") + "</b></li>" +
      r.lines.map((l) => "<li><span>" + l[0] + "</span><b>" + l[1] + "</b></li>").join("") + "</ul></div>" +
      '<table class="pc-table"><tbody>' +
      "<tr><td>Hours (" + before.name + ")</td><td>" + C().shiftHours + " hr × " + U.fmtCents(hourly) + "</td><td>" + U.fmt(pay.base) + "</td></tr>" +
      "<tr><td>Performance bonus</td><td>" + Math.round(r.perf * 100) + "%</td><td>" + (pay.early ? "–" : U.fmt(pay.bonus)) + "</td></tr>" +
      (my.bonus ? '<tr class="pc-goal"><td>Time bonus</td><td>' + (type.id === "rush" ? "Worked during rush hour" : "Worked through the night") + "</td><td>+" + Math.round(my.bonus * 100) + "% included</td></tr>" : "") +
      goals.map((gl) => '<tr class="pc-goal"><td>Career goal</td><td>' + gl.text + "</td><td>" + U.fmt(gl.cash) + "</td></tr>").join("") +
      (pay.early ? '<tr><td colspan="3" class="muted small">Very low performance: you were sent home early and paid for part of the shift.</td></tr>' : "") +
      '<tr class="pc-total"><td>Total paid</td><td></td><td>' + U.fmt(pay.total + goalCash) + "</td></tr>" +
      "</tbody></table>" +
      '<div class="pc-career"><div class="promo-top"><span>' + (after.next ? "Job XP · next: <b>" + after.next.name + "</b>" : "Job XP · top rank") + '</span><span>+' + jx + " job XP · +" + xp + ' XP</span></div><div class="bar"><i style="width:' + Math.round((promoted ? 0 : before.pct) * 100) + '%"></i></div></div>' +
      (promoted ? '<div class="pc-promo">' + LC.UI.icon("crown") + "<div><b>Promoted to " + after.name + "!</b><span>Your pay is now " + after.mult + "× the starting rate." + (unlockedTypes.length ? " New shift unlocked: " + unlockedTypes.map((t) => t.name).join(", ") + "." : "") + "</span></div></div>" : "") +
      '<div class="pc-actions"><button type="button" class="btn btn-gold" data-again>Work another shift</button><a href="#/jobs" class="btn btn-ghost">Career dashboard</a><a href="#/casino" class="btn btn-ghost">Casino floor</a></div>' +
      "</div>";
    U.$("[data-again]", page).addEventListener("click", () => renderWork(el, [j.id, type.id]));
    const barEl = U.$(".pc-career .bar i", page);
    setTimeout(() => { barEl.style.width = Math.round(after.pct * 100) + "%"; }, LC.motion.d(250));
    const total = U.$(".pc-total td:last-child", page);
    LC.UI.countTo(total, 0, pay.total + goalCash, 900);
    LC.Celebrate.coinsToBalance(total, Math.min(14, 4 + Math.round(r.perf * 10)));
    LC.UI.burst(total, r.perf >= 0.8 ? 40 : 14);
    LC.Audio.play("cash");
    if (goals.length) LC.UI.toast(goals.map((gl) => gl.text).join(" · "), { title: "Career goal complete! +" + U.fmt(goalCash), icon: "target", type: "gold", ms: 4200 });
    if (promoted) {
      LC.Audio.play("levelup");
      LC.UI.burst(U.$(".pc-promo", page), 50);
      LC.UI.toast("You're now " + after.name + " at " + j.employer + ".", { title: "Promotion!", icon: "crown", type: "gold" });
    }
  }

  /* =====================================================================
     "You're broke" screen (#/broke)
     ===================================================================== */
  function renderBroke(el) {
    const cur = S().jobs.current ? jobDef(S().jobs.current) : null;
    const w = S().wallet;
    const daily = LC.Progress.dailyAvailable();
    if (!LC.Economy.isBroke()) {
      el.innerHTML = '<div class="page"><div class="broke-ok panel"><h2>You\'re back in business</h2><p>You have ' + U.fmt(w.balance) + " to play with.</p><a class='btn btn-gold' href='#/casino'>Back to the casino</a></div></div>";
      return;
    }
    el.innerHTML = '<div class="broke-screen">' +
      '<div class="broke-sign" aria-label="You\'re broke"><span>YOU\'RE</span><b>BROKE.</b></div>' +
      '<p class="broke-sub">Welcome to the Lucky City Employment Office.</p>' +
      '<p class="broke-text">The casino doesn\'t hand out free chips. Your wallet holds <b>' + U.fmt(w.balance) + "</b>" + (w.vault ? " and your vault <b>" + U.fmt(w.vault) + "</b>" : "") + ". To get back on the floor you need at least <b>" + U.fmt(C().minBet) + "</b>. Time to earn it.</p>" +
      '<div class="broke-actions">' +
      (cur ? '<a class="btn btn-gold btn-lg" href="#/work/' + cur.id + '">Work a shift: ' + cur.title + "</a>" : '<a class="btn btn-gold btn-lg" href="#/jobs">Find a job</a>') +
      (cur ? '<a class="btn btn-ghost" href="#/jobs">Career dashboard</a>' : "") +
      (daily ? '<a class="btn btn-ghost" href="#/rewards">Claim daily reward</a>' : "") +
      "</div>" +
      '<div class="broke-stats">' + LC.UI.stat("Lifetime losses", U.fmt(w.gamblingLost)) + LC.UI.stat("Biggest loss", U.fmt(w.biggestLoss)) + LC.UI.stat("Times broke", S().counters.timesBroke) + "</div>" +
      "</div>";
  }

  /* ---------- Register screens ---------- */
  LC.Jobs = { payFor, jobDef, record, isOpen, jobIcon, rankInfo, grade, GOALS, jobXpFor };
  LC.Nav.register("jobs", { render: () => {}, onShow: (el) => renderOffice(el) });
  // shift bonuses follow the city clock: keep the cards and the note current without redrawing the page
  LC.bus.on("city:tick", () => {
    const cur = LC.Nav.current(), id = S().jobs.current;
    if ((cur !== "jobs" && cur !== "work") || !id || shift) return;
    const el = document.getElementById("screen-" + cur); if (!el) return;
    const note = U.$(".job-clock", el); if (note) note.outerHTML = clockNote();
    const cards = U.$(".shift-cards", el); if (cards) cards.innerHTML = shiftCards(jobDef(id), rankInfo(id));
  });
  LC.Nav.register("work", {
    render: () => {},
    onShow: (el, params) => { if (!shift) renderWork(el, params); },
    onHide: stopShift,
    title: () => "On Shift",
    canLeave: async () => {
      if (!shift || !shift.running) return true;
      const ok = await LC.UI.confirm("Leave mid-shift?", "<p>If you clock out now you won't be paid for this shift.</p>", "Leave without pay", true);
      if (ok) stopShift();
      return ok;
    },
  });
  LC.Nav.register("broke", { render: () => {}, onShow: (el) => renderBroke(el) });
})(typeof window !== "undefined" ? window : globalThis);
