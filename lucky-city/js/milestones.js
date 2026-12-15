/* Lucky City · milestones.js
   City Milestones: five chapters of goals that walk a player from their first day in town to
   running an empire. Each goal touches a different part of the game (jobs, casino, vault, stocks,
   holdings, sports, lessons) and pays a reward when claimed; finishing every goal in a chapter pays
   a bigger chapter bonus and opens the next one. Only the current chapter can be claimed, so the
   lobby always shows a short, clear list of what to do next.
   Also: the level-up celebration card. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;

  /* ---------- Reading the save ---------- */
  const nw = () => LC.Economy.netWorth();
  const level = () => LC.Progress.levelInfo(S().xp).level;
  const played = () => Object.values(S().games).filter((g) => g.rounds > 0).length;
  const jobRank = () => Object.values(S().jobs.records).reduce((m, r) => Math.max(m, LC.Progress.rankFor(r.xp).index), 0);
  const hired = () => (S().jobs.current || Object.keys(S().jobs.records).length ? 1 : 0);
  const H = () => S().holdings || { assets: [], stats: { bought: 0, collected: 0 } };
  const lessons = () => (S().learn ? Object.keys(S().learn.done || {}).length : 0);
  const lessonTotal = () => (LC.Learn ? LC.Learn.LESSONS.length : 16);
  const trades = () => (S().lcx && S().lcx.stats ? S().lcx.stats.trades : 0);
  const stocks = () => (LC.Market && LC.Market.holdingsValue ? LC.Market.holdingsValue() : 0);
  const preds = () => (S().sports && S().sports.rec ? S().sports.rec.right + S().sports.rec.wrong : 0);
  const rentals = () => H().assets.filter((a) => a.type === "rental" || a.type === "str" || a.type === "apartment" || a.type === "commercial").length;

  /* g(id, text, icon, route, [current, target] getter, money?) */
  const g = (id, text, icon, go, prog, money) => ({ id, text, icon, go, prog, money: !!money });

  const CHAPTERS = [
    {
      id: "c1", name: "New in Town", blurb: "Find your feet: a paycheck, a little fun and some savings.",
      cash: 100, xp: 50, bonus: { cash: 500, xp: 150 },
      goals: [
        g("c1_daily", "Claim a daily reward", "gift", "rewards", () => [Math.min(1, S().counters.dailyClaims), 1]),
        g("c1_hired", "Get hired at a job", "briefcase", "jobs", () => [hired(), 1]),
        g("c1_shift", "Work your first shift", "briefcase", "jobs", () => [Math.min(1, S().jobs.totalShifts), 1]),
        g("c1_games", "Try 3 different casino games", "casino", "casino", () => [Math.min(3, played()), 3]),
        g("c1_vault", "Put money in the City Vault", "vault", "vault", () => [Math.min(1, S().counters.vaultDeposits), 1]),
      ],
    },
    {
      id: "c2", name: "Finding Your Feet", blurb: "Learn how money grows and start climbing at work.",
      cash: 250, xp: 100, bonus: { cash: 1500, xp: 300 },
      goals: [
        g("c2_level5", "Reach level 5", "star", "casino", () => [Math.min(5, level()), 5]),
        g("c2_promo", "Earn a promotion at work", "briefcase", "jobs", () => [Math.min(1, jobRank()), 1]),
        g("c2_lesson", "Finish a Learn to Trade lesson", "chart", "learn", () => [Math.min(1, lessons()), 1]),
        g("c2_stock", "Buy your first stock on the LCX", "chart", "lcx", () => [Math.min(1, trades()), 1]),
        g("c2_chal", "Complete 3 weekly challenges", "target", "rewards", () => [Math.min(3, S().counters.challengesDone), 3]),
      ],
    },
    {
      id: "c3", name: "Open for Business", blurb: "Put your money to work so it earns while you sleep.",
      cash: 500, xp: 200, bonus: { cash: 4000, xp: 600 },
      goals: [
        g("c3_buy", "Buy your first business", "building", "holdings", () => [Math.min(1, H().stats.bought), 1]),
        g("c3_collect", "Collect $1,000 from your holdings", "coins", "holdings", () => [Math.min(1000, H().stats.collected), 1000], true),
        g("c3_nw25", "Reach a net worth of $25,000", "chart", "wealth", () => [Math.min(25000, Math.max(0, nw())), 25000], true),
        g("c3_sports", "Make 5 sports predictions", "target", "sports", () => [Math.min(5, preds()), 5]),
        g("c3_level10", "Reach level 10", "star", "casino", () => [Math.min(10, level()), 10]),
      ],
    },
    {
      id: "c4", name: "Rising Investor", blurb: "Spread out: property, a real portfolio and a senior job.",
      cash: 1500, xp: 400, bonus: { cash: 12000, xp: 1200 },
      goals: [
        g("c4_three", "Own 3 holdings at once", "building", "holdings", () => [Math.min(3, H().assets.length), 3]),
        g("c4_rental", "Own a property that pays rent", "home", "holdings", () => [Math.min(1, rentals()), 1]),
        g("c4_stocks", "Hold $10,000 in stocks", "chart", "lcx", () => [Math.min(10000, Math.round(stocks())), 10000], true),
        g("c4_rank", "Reach Assistant Manager rank at a job", "briefcase", "jobs", () => [Math.min(3, jobRank()), 3]),
        g("c4_nw100", "Reach a net worth of $100,000", "chart", "wealth", () => [Math.min(100000, Math.max(0, nw())), 100000], true),
      ],
    },
    {
      id: "c5", name: "Lucky City Tycoon", blurb: "Run the town. Every part of your empire pulls its weight.",
      cash: 5000, xp: 1000, bonus: { cash: 50000, xp: 3000 },
      goals: [
        g("c5_level25", "Reach level 25", "star", "casino", () => [Math.min(25, level()), 25]),
        g("c5_six", "Own 6 holdings at once", "building", "holdings", () => [Math.min(6, H().assets.length), 6]),
        g("c5_collect", "Collect $100,000 from your holdings", "coins", "holdings", () => [Math.min(100000, H().stats.collected), 100000], true),
        g("c5_lessons", "Finish every Learn to Trade lesson", "chart", "learn", () => [Math.min(lessonTotal(), lessons()), lessonTotal()]),
        g("c5_million", "Reach a net worth of $1,000,000", "crown", "wealth", () => [Math.min(1000000, Math.max(0, nw())), 1000000], true),
      ],
    },
  ];

  /* ---------- Save section ---------- */
  LC.Storage.addSection({
    key: "milestones",
    def: () => ({ claimed: {}, chapters: {}, seen: {}, own: 0 }),
    validate(raw) {
      const d = { claimed: {}, chapters: {}, seen: {}, own: 0 };
      if (!raw || typeof raw !== "object") return d;
      const ids = new Set(CHAPTERS.flatMap((c) => c.goals.map((x) => x.id)));
      const cids = new Set(CHAPTERS.map((c) => c.id));
      const num = (v) => typeof v === "number" && isFinite(v) && v > 0;
      for (const k of ["claimed", "seen"]) if (raw[k] && typeof raw[k] === "object") for (const id of Object.keys(raw[k])) if (ids.has(id) && num(raw[k][id])) d[k][id] = raw[k][id];
      if (typeof raw.own === "number" && isFinite(raw.own)) d.own = Math.max(0, Math.min(10, Math.round(raw.own)));
      if (raw.chapters && typeof raw.chapters === "object") for (const id of Object.keys(raw.chapters)) if (cids.has(id) && num(raw.chapters[id])) d.chapters[id] = raw.chapters[id];
      return d;
    },
  });
  const M = () => S().milestones;

  /* ---------- Logic ---------- */
  function progress(goal) {
    let p;
    try { p = goal.prog(); } catch (e) { p = [0, 1]; }
    const cur = Math.max(0, Number(p[0]) || 0), tgt = Math.max(1, Number(p[1]) || 1);
    return { cur, tgt, pct: Math.min(1, cur / tgt), done: cur >= tgt };
  }
  /** Index of the first chapter whose bonus hasn't been claimed (CHAPTERS.length when all are done). */
  function chapterIndex() {
    const i = CHAPTERS.findIndex((c) => !M().chapters[c.id]);
    return i < 0 ? CHAPTERS.length : i;
  }
  function current() { return CHAPTERS[chapterIndex()] || null; }
  function goalState(goal) {
    if (M().claimed[goal.id]) return "claimed";
    return progress(goal).done ? "ready" : "open";
  }
  function chapterReady(ch) { return ch && ch.goals.every((x) => M().claimed[x.id]) && !M().chapters[ch.id]; }
  /** Rewards waiting to be claimed right now (for the Rewards badge). */
  function claimable() {
    const ch = current();
    if (!ch) return 0;
    return ch.goals.filter((x) => goalState(x) === "ready").length + (chapterReady(ch) ? 1 : 0);
  }

  function claim(id) {
    const ch = current();
    if (!ch) return null;
    const goal = ch.goals.find((x) => x.id === id);
    if (!goal || goalState(goal) !== "ready") return null;
    M().claimed[id] = Date.now();
    LC.Economy.earn(ch.cash, "reward", "Milestone: " + goal.text);
    LC.Progress.addXP(ch.xp);
    LC.Storage.save();
    LC.bus.emit("milestones");
    return { cash: ch.cash, xp: ch.xp };
  }
  function claimChapter() {
    const ch = current();
    if (!chapterReady(ch)) return null;
    M().chapters[ch.id] = Date.now();
    LC.Economy.earn(ch.bonus.cash, "reward", "Chapter complete: " + ch.name);
    LC.Progress.addXP(ch.bonus.xp);
    LC.Storage.save();
    LC.bus.emit("milestones");
    LC.bus.emit("chapter", ch);
    return ch.bonus;
  }

  /** Tell the player when a goal in the current chapter is newly finished. */
  let quiet = true;
  function scan() {
    const ch = current();
    if (!ch) return;
    let fresh = null, changed = false;
    ch.goals.forEach((x) => {
      if (M().seen[x.id] || !progress(x).done) return;
      M().seen[x.id] = Date.now();
      changed = true;
      if (!quiet && !fresh) fresh = x;
    });
    if (!changed) return;
    LC.Storage.save();
    LC.bus.emit("milestones");
    if (fresh && root.document && LC.UI) {
      LC.Audio.play("good");
      LC.UI.toast(fresh.text + ". Claim " + U.fmt(ch.cash) + " and " + ch.xp + " XP in the lobby.", { title: "Milestone reached", icon: "target", type: "gold", ms: 4200 });
    }
  }
  let scanTimer = 0;
  const scanSoon = () => { if (scanTimer) return; scanTimer = setTimeout(() => { scanTimer = 0; scan(); }, 400); };

  /* ---------- UI ---------- */
  const ic = (n) => LC.UI.icon(n);
  const amt = (goal, n) => (goal.money ? U.fmtShort(n) : U.num(n));
  function goalRow(goal, ch, open) {
    const st = goalState(goal), p = progress(goal);
    const right = st === "claimed" ? '<span class="ms-done">' + ic("check") + "</span>"
      : st === "ready" && open ? '<button type="button" class="btn btn-gold btn-sm" data-ms-claim="' + goal.id + '">Claim</button>'
      : open ? '<a class="btn btn-ghost btn-sm" href="#/' + goal.go + '">Go</a>' : "";
    return '<li class="ms-goal ' + st + '"><span class="ms-ic">' + ic(goal.icon) + '</span><div class="ms-body"><b>' + goal.text + "</b>" +
      (st === "claimed" ? "" : '<div class="ms-prog"><div class="bar"><i style="width:' + Math.round(p.pct * 100) + '%"></i></div><small>' + (p.tgt > 1 ? amt(goal, Math.floor(p.cur)) + " / " + amt(goal, p.tgt) : p.done ? "Done" : "Not yet") + "</small></div>") +
      "</div>" + (open && st !== "claimed" ? '<span class="ms-rw">' + U.fmt(ch.cash) + "<small>" + ch.xp + " XP</small></span>" : "") + right + "</li>";
  }
  /** The lobby/rewards card for the current chapter. */
  function card(opts) {
    opts = opts || {};
    const i = chapterIndex(), ch = CHAPTERS[i];
    if (!ch) {
      return '<section class="panel ms-card done"><div class="ms-head"><span class="ms-badge">' + ic("crown") + '</span><div><span class="eyebrow">City Milestones · all ' + CHAPTERS.length + ' chapters complete</span><h3>You built a Lucky City empire</h3><p class="muted small">Every milestone is done. Keep growing your net worth to climb the leaderboard.</p></div></div></section>';
    }
    const got = ch.goals.filter((x) => M().claimed[x.id]).length, ready = chapterReady(ch);
    return '<section class="panel ms-card' + (ready ? " ready" : "") + '" id="msCard"><div class="ms-head"><span class="ms-badge">' + (i + 1) + '</span><div class="ms-title"><span class="eyebrow">City Milestones · Chapter ' + (i + 1) + " of " + CHAPTERS.length + "</span><h3>" + ch.name + '</h3><p class="muted small">' + ch.blurb + "</p></div>" +
      '<div class="ms-chapter"><div class="ms-pips">' + ch.goals.map((x) => '<i class="' + (M().claimed[x.id] ? "on" : "") + '"></i>').join("") + "</div><small>" + got + " / " + ch.goals.length + " · chapter bonus <b>" + U.fmt(ch.bonus.cash) + "</b> + " + ch.bonus.xp + " XP</small>" +
      (ready ? '<button type="button" class="btn btn-gold" data-ms-chapter>' + ic("gift") + "Claim chapter bonus</button>" : "") + "</div></div>" +
      '<ul class="ms-list">' + ch.goals.map((x) => goalRow(x, ch, true)).join("") + "</ul>" +
      (opts.link ? '<a class="link ms-all" href="#/rewards">All chapters ' + ic("arrow") + "</a>" : "") + "</section>";
  }
  /** Every chapter, for the Rewards screen. */
  function roadmap() {
    const ci = chapterIndex();
    return '<ol class="ms-road">' + CHAPTERS.map((ch, i) => {
      const state = i < ci ? "past" : i === ci ? "now" : "future";
      return '<li class="' + state + '"><span class="ms-node">' + (i < ci ? ic("check") : i + 1) + "</span><div><b>" + ch.name + "</b><small>" +
        (i < ci ? "Complete · " + U.fmt(ch.bonus.cash) + " bonus earned" : i === ci ? "In progress · " + ch.goals.filter((x) => M().claimed[x.id]).length + " of " + ch.goals.length + " goals" : ch.goals.length + " goals · " + U.fmt(ch.cash) + " each · " + U.fmt(ch.bonus.cash) + " bonus") + "</small>" +
        (state === "future" ? '<span class="ms-peek">' + ch.goals.map((x) => x.text).join(" · ") + "</span>" : "") + "</div></li>";
    }).join("") + "</ol>";
  }
  function bind(host, refresh) {
    U.$$("[data-ms-claim]", host).forEach((b) => b.addEventListener("click", () => {
      const r = claim(b.dataset.msClaim);
      if (!r) return;
      LC.Audio.play("cash");
      LC.UI.burst(b, 24);
      LC.UI.floatText(b, "+" + U.fmt(r.cash));
      setTimeout(refresh, 450);
    }));
    const cb = U.$("[data-ms-chapter]", host);
    if (cb) cb.addEventListener("click", () => {
      const ch = current();
      const r = claimChapter();
      if (!r) return;
      showCard({ kind: "chapter", title: "Chapter complete", big: ch.name, cash: r.cash, xp: r.xp, lines: CHAPTERS[chapterIndex()] ? ["Next up: <b>" + CHAPTERS[chapterIndex()].name + "</b>"] : ["Every chapter is done. Lucky City is yours."] });
      setTimeout(refresh, 300);
    });
  }

  /* ---------- Celebration card (level-ups and chapters) ---------- */
  const queue = [];
  let showing = false;
  function showCard(c) { queue.push(c); pump(); }
  function pump() {
    if (showing || !queue.length || !root.document) return;
    // never stack on top of a BIG WIN / JACKPOT overlay: wait for it to close
    if (U.$(".celebrate")) { setTimeout(pump, 600); return; }
    showing = true;
    const c = queue.shift();
    const el = U.h("div.lvlup." + c.kind, { role: "status", "aria-live": "polite", tabindex: "-1" });
    el.innerHTML = '<div class="lu-card"><div class="lu-rays" aria-hidden="true"></div><span class="lu-eyebrow">' + c.title + '</span><div class="lu-big">' + c.big + "</div>" +
      '<div class="lu-rw">' + (c.cash ? "<span>" + ic("coins") + "+" + U.fmt(c.cash) + "</span>" : "") + (c.xp ? "<span>" + ic("star") + "+" + U.num(c.xp) + " XP</span>" : "") + "</div>" +
      (c.lines && c.lines.length ? '<ul class="lu-lines">' + c.lines.map((l) => "<li>" + l + "</li>").join("") + "</ul>" : "") + '<small class="lu-hint">Tap to continue</small></div>';
    document.body.append(el);
    let done = false;
    const close = () => {
      if (done) return;
      done = true;
      el.classList.remove("in");
      setTimeout(() => { el.remove(); showing = false; pump(); }, LC.motion.reduced() ? 0 : 320);
    };
    el.addEventListener("click", close);
    requestAnimationFrame(() => el.classList.add("in"));
    if (LC.Celebrate && LC.Celebrate.rain && !LC.motion.reduced()) LC.Celebrate.rain(c.kind === "chapter" ? 46 : 26, c.kind === "chapter");
    setTimeout(close, c.kind === "chapter" ? 5200 : 4200);
  }

  /** What a level unlocks, and the next thing to look forward to. */
  function levelUnlocks(L) {
    const C = LC.CONFIG, now = [], later = [];
    C.themes.forEach((t) => { if (t.unlock && t.unlock.level) (t.unlock.level === L ? now : t.unlock.level > L ? later : []).push({ lv: t.unlock.level, text: t.name + " casino theme" }); });
    C.jobs.forEach((j) => { if (j.unlock && j.unlock.level) (j.unlock.level === L ? now : j.unlock.level > L ? later : []).push({ lv: j.unlock.level, text: j.title + " job" }); });
    later.sort((a, b) => a.lv - b.lv);
    return { now: now.map((x) => x.text), next: later[0] || null };
  }
  function onLevelUp(d) {
    const u = levelUnlocks(d.level), lines = [];
    if (u.now.length) lines.push(ic("spark") + " Unlocked: <b>" + u.now.join(", ") + "</b>");
    const L = LC.Progress.levelInfo(S().xp);
    lines.push(ic("star") + " Level " + (d.level + 1) + " in " + U.num(L.need - L.into) + " XP");
    if (u.next) lines.push(ic("lock") + " Next unlock at level " + u.next.lv + ": " + u.next.text);
    showCard({ kind: "level", title: "Level up", big: "Level " + d.level, cash: d.gift, lines });
  }

  /** Ownership level (Beginner → Tycoon) went up: say what it unlocked. */
  function checkOwnership(silent) {
    if (!LC.Holdings) return;
    const li = LC.Holdings.levelInfo();
    if (li.index <= M().own) return;
    const prev = M().own;
    M().own = li.index;
    LC.Storage.save();
    if (silent || !root.document || li.index <= prev) return;
    const U2 = LC.CONFIG.holdings.unlock, names = Object.keys(U2).filter((k) => U2[k] === li.level.id && LC.Holdings.TYPES[k]).map((k) => LC.Holdings.TYPES[k].name);
    const lines = [];
    if (names.length) lines.push(ic("spark") + " You can now buy: <b>" + names.join(", ") + "</b>");
    if (li.next) lines.push(ic("lock") + " Next: " + li.next.name + ", " + li.next.desc.charAt(0).toLowerCase() + li.next.desc.slice(1));
    LC.Audio.play("levelup");
    showCard({ kind: "level", title: "Ownership level", big: li.level.name, lines });
  }

  const Milestones = (LC.Milestones = {
    CHAPTERS, progress, chapterIndex, current, goalState, chapterReady, claimable, claim, claimChapter, scan,
    card, roadmap, bind, showCard, levelUnlocks, checkOwnership,
    init() {
      quiet = true;
      scan(); // goals already met in an older save are marked silently; they're claimable right away
      quiet = false;
      checkOwnership(true);
      ["invest", "holdings:changed", "earn"].forEach((e) => LC.bus.on(e, () => setTimeout(() => checkOwnership(false), 0)));
      ["round", "shift", "earn", "invest", "daily", "challenges", "achievement", "levelup", "holdings:day", "job:hired", "balance"].forEach((e) => LC.bus.on(e, scanSoon));
      // a tick later, so a chapter card raised by the same claim is shown first
      LC.bus.on("levelup", (d) => setTimeout(() => onLevelUp(d), 0));
    },
  });
  if (typeof module !== "undefined" && module.exports) module.exports = Milestones;
})(typeof window !== "undefined" ? window : globalThis);
