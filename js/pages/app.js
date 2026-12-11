/* birdi · pages/app.js
   Screens and interactions: the hash router and top nav, team setup, subject picker, home, the
   game (typing, suggestion list, one-press submit, audible, play clock), results, profile, stats,
   trophies, settings, how to play, the tutorial and the 404 page.

   Routes (location.hash):
     #/              home                 #/profile   team + stats summary
     #/daily[/sport] today's daily        #/stats     full stats
     #/practice[/sport] practice game     #/trophies  trophy case
     #/subjects      pick a playbook      #/settings  settings
     #/team          edit your team       #/how       how to play
     #/results       last results         #/admin     answer log
     anything else → the 404 screen
   Drawing lives in components/stage.js. */
{
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const db = B.db, cfg = B.db.settings, esc = B.esc, T = B.time;
  const SPORTS = B.SPORTS, IDS = B.SPORT_IDS;
  const NWORD = (n) => ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"][n] || String(n);

  const COLORS = ["#d23a2a", "#ec6a12", "#f2c14e", "#2f9e44", "#0f6b4f", "#118a8a", "#2d5bd1", "#1b2a6b", "#6b3fc4", "#9b1d4a", "#f4f4f4", "#23262b"];
  const CELEBS = { spike: "Spike", backflip: "Backflip", dance: "Dance", leap: "Stands leap", spin: "Spin", slide: "Knee slide", fireworks: "Fireworks" };
  // Celebrations earned with career levels (the first four are always open).
  const CELEB_LV = { spin: 3, slide: 6, fireworks: 10 };
  const careerLv = () => B.career.level(B.career.total()).lv;
  const DEFAULT_TEAM = { team: "Hawks", city: "Riverside", c1: "#d23a2a", c2: "#f2c14e", celeb: "spike", skin: "#E0A579" };
  // Landing-page sport cards: each sport's colour, one-line scoring summary, ball sprite and card animation.
  const LOOK = {
    football: { col: "#ff5b3a", tag: "Rarer answers gain more yards", ball: "football" },
    basketball: { col: "#ff9f1c", tag: "Drive in · Rare from deep", ball: "basketball" },
    baseball: { col: "#3fa7ff", tag: "Common single · Rare home run", ball: "baseball" },
    soccer: { col: "#3ddc84", tag: "Pass up the field · then shoot", ball: "soccer" },
    lacrosse: { col: "#2fd3c4", tag: "Feed the crease · then shoot", ball: "lacrosse" },
    golf: { col: "#c07bff", tag: "Rarer answers hit farther", ball: "golfball" },
  };
  const ballURL = (id) => B.stage.sprURL(LOOK[id].ball, {}, id === "baseball" || id === "lacrosse" ? 5 : 4);
  const SQ = { broad: "🟩", medium: "🟨", niche: "🟪", legend: "🌟", inc: "⬛" };

  let TEAM = db.team.get();
  let mode = cfg.get("mode") === "practice" ? "practice" : "daily";
  let set = cfg.get("set");   // question set: "general" or a class id
  let sport = cfg.get("sport");
  if (!SPORTS[sport]) sport = "football";
  const PC_SECS = 25;
  const opt = { playClock: cfg.get("playClock"), reduce: cfg.get("reduceMotion"), suggest: cfg.get("suggest"), crt: cfg.get("crt") };
  let challenge = null;   // a friend's daily score from a #/vs/… link: { set, sport, date, rank, score, team }
  let pending = null;   // what a first-time player tapped (e.g. Play today's daily) before making a team / picking a subject

  let navId = 0;   // bumps when the player leaves a game, so a play that is still animating stops there
  let G = null, busy = false, t0 = null, pcLeft = PC_SECS, pcTimer = 0, sugT = 0, current = "";
  let sug = [], sugActive = -1;
  const team = () => TEAM || DEFAULT_TEAM;
  // Today's finished dailies for one set, keyed by sport. Stored as days[date]["<set>:<sport>"].
  const todays = (st = set) => {
    const d = db.daily.on(T.dateKey()), out = {};
    for (const [k, v] of Object.entries(d)) if (k.startsWith(st + ":")) out[k.slice(st.length + 1)] = v;
    return out;
  };
  const setName = (id = set) => (B.data.info(id) || {}).name || "General Knowledge";
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // "2026-12-10" → "Thu" (the key is already an Eastern date; noon UTC keeps the weekday right)
  // This week's "season" record from finished dailies (Monday to today, Eastern): { w, l }
  const seasonRecord = () => {
    let k = T.dateKey(), w = 0, l = 0;
    const back = (new Date(k + "T12:00:00Z").getUTCDay() + 6) % 7;   // days since Monday
    for (let i = 0; i <= back; i++, k = T.addDays(k, -1)) for (const r of Object.values(db.daily.on(k))) { if (r.win) w++; else l++; }
    return { w, l };
  };
  const weekday = (k) => new Date(k + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  // "v1.2.0 · build 20261213": the release number plus the asset stamp actually loaded (handy for "is the new version live?")
  const appVersion = () => {
    const src = (document.querySelector('script[src*="pages/app.js"]') || {}).src || "";
    const build = (src.match(/[?&]v=([\w-]+)/) || [])[1];
    return `v${B.CONFIG.version}${build ? ` · build ${build}` : ""}`;
  };
  // Link in the share text: the page without any #/route, e.g. https://ewop1118.github.io/Birdi/
  const shareURL = () => location.origin + location.pathname.replace(/index\.html$/, "");
  // Friend challenges: a daily result packed into the link (base64url JSON). Only real scores, from real games.
  const vsCode = (g, t) => {
    const j = JSON.stringify({ s: g.set, p: g.sport, d: g.date, r: g.result.rank, sc: `${g.result.score} ${g.result.unit}`, t: `${t.city} ${t.team}`.slice(0, 40) });
    return btoa(String.fromCharCode(...new TextEncoder().encode(j))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  };
  const vsParse = (code) => {
    try {
      const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
      const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
      if (!SPORTS[o.p] || !B.data.info(o.s) || !/^\d{4}-\d{2}-\d{2}$/.test(o.d) || typeof o.r !== "number" || !isFinite(o.r)) return null;
      return { set: o.s, sport: o.p, date: o.d, rank: o.r, score: String(o.sc).slice(0, 24), team: String(o.t || "A friend").slice(0, 40) };
    } catch (e) { return null; }
  };

  /* ---------- Look: theme + team colours ---------- */
  function applySkin() {
    document.body.dataset.skin = B.themes.id();
    const t = team();
    B.stage.setTeam(t);
    const st = document.body.style;
    st.setProperty("--c1", t.c1);
    st.setProperty("--c2", t.c2);
    st.setProperty("--c1ink", B.stage.lum(t.c1) > 0.6 ? "#14101c" : "#ffffff");
    st.setProperty("--c2ink", B.stage.lum(t.c2) > 0.6 ? "#14101c" : "#ffffff");
    $("#sbTeam").textContent = t.team.toUpperCase();
    document.body.classList.toggle("rm", B.stage.reduced);
    document.body.classList.toggle("crt", opt.crt);
    document.body.dataset.ts = cfg.get("textSize");
  }

  /* ---------- Screens ---------- */
  const TITLES = { scrSetup: "Your team", scrSubject: "Subjects", scrGame: "Game", scrResults: "Results", scrProfile: "Profile", scrStats: "Stats", scrTrophies: "Trophy case", scrSettings: "Settings", scrHelp: "How to play", scrAdmin: "Answer log", scrNotFound: "Page not found", scrBoard: "Leaderboard", scrPlayers: "Player stats", scrFeedback: "Feedback" };
  const NAV_OF = { scrHome: "home", scrSubject: "subjects", scrSetup: "profile", scrProfile: "profile", scrStats: "profile", scrTrophies: "profile", scrSettings: "settings", scrAdmin: "settings", scrHelp: "how", scrFeedback: "settings", scrPlayers: "settings", scrBoard: "leaderboard" };
  function show(id) {
    const from = current;
    for (const s of document.querySelectorAll(".screen")) s.hidden = s.id !== id;
    current = id;
    if (id !== "scrHome") B.hero.stop();
    closeNav();
    // page title and the highlighted menu item
    const label = TITLES[id] === "Game" && G ? `${SPORTS[G.sport].name} · ${G.mode === "daily" ? "Daily" : "Practice"}` : TITLES[id];
    document.title = label ? `${label} · birdi` : "birdi · Study like it's game day";
    if (id === "scrGame") $("#gameH1").textContent = label;
    $("#foot").hidden = id === "scrGame" || id === "scrLoad";
    $("#tabbar").hidden = id === "scrGame" || id === "scrLoad";
    document.body.classList.toggle("ingame", id === "scrGame");
    const navKey = id === "scrGame" || id === "scrResults" ? (G && G.mode === "practice" ? "practice" : "daily") : NAV_OF[id];
    for (const a of document.querySelectorAll("#topnav a, #tabbar a")) {
      if (a.dataset.nav === navKey) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    }
    window.scrollTo(0, 0);
    // move keyboard / screen-reader focus to the new page's heading (the game focuses the answer box itself)
    if (from && from !== id && id !== "scrGame") {
      const h = document.querySelector(`#${id} h1`);
      if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    }
  }
  // At most 3 toasts on screen; the rest wait their turn, so a big finish never buries the results.
  const toastQ = [];
  function toast(html, cls = "") {
    if ($("#toasts").children.length >= 3) { toastQ.push([html, cls]); return; }
    const d = document.createElement("div");
    d.className = "toast px " + cls;
    d.innerHTML = html;
    $("#toasts").appendChild(d);
    setTimeout(() => d.classList.add("out"), 3600);
    setTimeout(() => { d.remove(); if (toastQ.length) toast(...toastQ.shift()); }, 4000);
  }
  const iconFor = (sp) => B.stage.sprURL(sp === "golf" ? "flag" : SPORTS[sp].icon, {}, sp === "golf" ? 3 : 5);
  const trophyURL = (tier, locked) => B.stage.sprURL("trophy", { y: locked ? "#5b5f6e" : { gold: "#ffd84a", silver: "#d9dde6", bronze: "#d08a4a" }[tier], w: locked ? "#7a7f90" : "#ffffff" }, 4);

  /* ---------- Landing page / home ---------- */
  // Best result per sport, compared by each sport's rank (higher is better, golf included).
  const bests = () => db.stats.bests();
  function saveBest(g) {
    const all = bests(), r = g.result, cur = all[g.sport];
    if (!cur || r.rank > cur.rank) { all[g.sport] = { score: r.score, unit: r.unit, rank: r.rank }; db.stats.saveBests(all); }
    // only an improvement over an earlier best counts as "new" (the very first game just sets it)
    return cur && r.rank > cur.rank ? cur : null;
  }
  // Answer streak: valid answers in a row at the end of the play list, and the longest run in the game.
  // Daily bonus play: the 3rd prompt of every daily earns double career XP (the score is unchanged)
  const BONUS_PLAY = 2;
  const isBonusPlay = () => !!G && G.mode === "daily" && G.plays.length === BONUS_PLAY;
  const runOf = (plays) => { let n = 0; for (let i = plays.length - 1; i >= 0 && plays[i].tier !== "inc"; i--) n++; return n; };
  const bestRun = (plays) => { let n = 0, m = 0; for (const p of plays) { n = p.tier === "inc" ? 0 : n + 1; m = Math.max(m, n); } return m; };
  function renderHome() {
    const t = team(), st = B.badges.streaks(), stats = B.badges.getStats();
    const ready = !!TEAM && B.data.loaded(set);
    const day = ready ? todays() : {}, done = Object.keys(day).length;
    const info = B.data.info(set);
    $("#greet").textContent = TEAM ? `Welcome back, ${t.city} ${t.team}!` : "The study sports arcade";
    $("#greetSub").textContent = !TEAM
      ? `${NWORD(IDS.length)} sports. Daily challenges. The rarer your answer, the bigger the play.`
      : ready ? `${done} of ${IDS.length} ${setName()} dailies done today` : "Pick a subject to get started.";
    // The streak still counts yesterday until today's first daily (any subject) is done: nudge before it lapses.
    const atRisk = !!TEAM && st.streak > 0 && !Object.keys(db.daily.on(T.dateKey())).length;
    $("#greetSub").classList.toggle("risk", atRisk);
    if (atRisk) $("#greetSub").textContent = `🔥 Play a daily today to keep your ${st.streak}-day streak!`;
    const next = IDS.find((id) => !day[id]);
    $("#playDailyTxt").textContent = ready && !next ? "Dailies done · Practice" : "Play today's daily";
    vsCard();
    // Career level bar
    const L = B.career.level(B.career.total());
    $("#homeCareer").hidden = !TEAM;
    if (TEAM) {
      const nt = B.career.nextTitle(L.lv);
      $("#homeCareer").innerHTML = `<b>${esc(careerLine(L))}</b><span class="xpbar"><i style="width:${L.pct}%"></i></span><small>${L.into}/${L.need} XP${nt ? ` · ${esc(nt.title)} at LV ${nt.lv}` : ""}</small>`;
    }
    missionsPanel();
    // veterans (5+ games) know the rules: drop the 3-step explainer, keep the Full rules button
    $("#howHead").hidden = $("#how3").hidden = stats.games >= 5;
    // Stats board for returning players
    const bs = bests(), played = stats.games > 0;
    $("#homeStats").hidden = !played;
    if (played) {
      const best = IDS.filter((id) => bs[id]).map((id) => `${SPORTS[id].name.slice(0, 4)} ${bs[id].score}`)[0];
      const sr = seasonRecord();
      const cells = [["Streak", `${st.streak}`], ["Best streak", `${st.longest}`], ["Week W-L", `${sr.w}-${sr.l}`], ["Games", `${stats.games}`], ["Wins", `${stats.wins}`], ["Today", `${done}/${IDS.length}`]];
      if (best) cells.push(["Best", best]);
      $("#homeStats").innerHTML = cells.map(([l, v]) => `<div class="lb"><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");
    }
    $("#subjCat").textContent = !info ? "Subject" : info.id === "general" ? "Subject · Trivia" : `Subject · ${info.category}`;
    $("#subjName").textContent = ready || info ? setName() : "Not picked yet";
    $("#changeSubj").textContent = info ? "Change" : "Pick";
    $("#modeLever").setAttribute("aria-checked", String(mode === "practice"));
    $("#lvDaily").classList.toggle("on", mode === "daily");
    $("#lvPractice").classList.toggle("on", mode === "practice");
    if (B.data.loaded(set)) {
      const n = B.data.count(set), seen = B.data.seenCount(set);
      $("#modeHint").textContent = mode === "daily"
        ? `Daily: today's ${info.name} prompts are the same for everyone. One game per sport, new ones at midnight Eastern.`
        : `Practice: unlimited games. No repeats until you've seen all ${n} ${info.name} prompts (${seen} seen).`;
    } else $("#modeHint").textContent = mode === "daily" ? "Daily: the same prompts for everyone, new ones every midnight Eastern." : "Practice: unlimited games, no repeats.";
    const msWin = TEAM ? (B.missions.list().find((m) => m.id.startsWith("win_") && !m.done) || {}).id : null;
    $("#sportCards").innerHTML = IDS.map((id) => {
      const sp = SPORTS[id], L = LOOK[id], r = day[id], locked = mode === "daily" && r, b = bs[id];
      const status = locked
        ? `<span class="st done">${esc(r.score)} ${esc(r.unit)}${r.win ? " ✓" : ""}</span><span class="st cdwrap">Next <span class="cd">${T.fmtCountdown(T.msToMidnight())}</span></span>`
        : `<span class="st go">${mode === "daily" ? "Play today's" : "Play"}</span>`;
      const prop = id === "golf" ? `<img class="prop" src="${iconFor("golf")}" alt="">` : id === "basketball" ? '<i class="prop hoop"></i>' : id === "lacrosse" ? '<i class="prop laxgoal"></i>' : "";
      return `<button type="button" class="scard px${locked ? " locked" : ""}${id === sport ? " last" : ""}" data-sport="${id}" style="--sc:${L.col}">
        <span class="sc-art a-${id}" aria-hidden="true"><img class="ball" src="${ballURL(id)}" alt="">${prop}</span>
        ${msWin === `win_${id}` ? '<span class="sc-ms" title="Today\'s mission: win a game in this sport">🎯 MISSION</span>' : ""}<b>${sp.name}</b><span class="sc-tag">${esc(L.tag)}</span>
        <span class="sc-sub">${ready || info ? `Questions: ${esc(setName())}` : "Any subject"}${b ? ` · Best ${esc(b.score)} ${esc(b.unit)}` : ""}</span>
        ${status}</button>`;
    }).join("");
    // Theme decorations on the title
    const th = B.themes.current();
    $("#heroTitle").dataset.deco = th.title || "";
    const [dl, dr] = th.decor || [];
    $("#decorL").hidden = !dl; $("#decorR").hidden = !dr;
    if (dl) $("#decorL").src = B.stage.sprURL(dl, {}, 4);
    if (dr) $("#decorR").src = B.stage.sprURL(dr, {}, 4);
  }
  function goMenu() {
    stopPlayClock();
    if (!B.data.config) return;
    applySkin();
    renderHome();
    show("scrHome");
    B.hero.start(team(), B.themes.id());
  }
  // Play buttons go through here, so a first-time player is walked through team → playbook first.
  function play(md, sp) {
    B.sfx.unlock(); B.sfx.play("click");
    if (!TEAM) { pending = { md, sp }; return renderSetup(false); }
    if (!B.data.loaded(set)) { pending = { md, sp }; return pickSubject(false); }
    if (md === "daily" && !sp) {
      sp = IDS.find((id) => !todays()[id]);
      if (!sp) { md = "practice"; sp = sport; toast(`All ${NWORD(IDS.length).toLowerCase()} dailies done today. Here's a practice game!`); }
    }
    sp = sp || sport;
    mode = md; cfg.set("mode", md);
    const path = `#/${md}/${sp}`;
    if (location.hash !== path) history.replaceState(null, "", path);
    // coming back to a game you left (menu, settings…) picks it up where you were
    if (G && !G.over && G.sport === sp && G.mode === md && G.set === set && G.date === T.dateKey()) return resumeGame();
    startGame(sp, md);
  }
  function setMode(md) {
    if (md === mode) return;
    mode = md; cfg.set("mode", md);
    B.sfx.play("clank");
    renderHome();
  }

  /* ---------- Subject picker: General Knowledge, or School → category → class ---------- */
  let subCat = null;
  // Trading-card colours for categories and classes, and a 2–3 letter "jersey number" per class.
  const CARD_COLS = ["#ff5b3a", "#ff9f1c", "#ffd23a", "#3ddc84", "#2fd0c0", "#3fa7ff", "#6b7bff", "#c07bff", "#ff6bc4", "#ff7a5c", "#8fe36a", "#5ad1ff"];
  // Spread colours in list order so neighbours never match: categories step by 2, classes by 5.
  const cardCol = (key) => {
    const cats = B.data.categories(), ci = cats.findIndex((c) => c.id === key);
    if (ci >= 0) return CARD_COLS[(ci * 2) % CARD_COLS.length];
    const all = cats.flatMap((c) => c.classes.map((k) => k.id)), i = all.indexOf(key);
    return CARD_COLS[((i < 0 ? 0 : i) * 5) % CARD_COLS.length];
  };
  const abbr = (name) => {
    const w = name.replace(/[.&:,]/g, " ").split(/\s+/).filter((x) => x && !/^(and|of|the)$/i.test(x));
    return (w.length === 1 ? w[0].slice(0, 3) : w.map((x) => x[0]).join("").slice(0, 3)).toUpperCase();
  };
  const dailyTag = (id) => {
    const n = Object.keys(todays(id)).length;
    return n ? `${n}/${IDS.length} today` : "";
  };
  function pickSubject(canCancel) {
    stopPlayClock();
    $("#subCancel").hidden = false;
    $("#subCancel").textContent = "Back to home";
    $("#subMsg").textContent = "";
    if (set && !B.data.loaded(set)) { $("#subMsg").className = "msg bad"; $("#subMsg").textContent = `Couldn't load ${setName()} questions. Check your connection and pick it again.`; } else $("#subMsg").className = "msg";
    const cfg = B.data.config;
    $("#gkBlurb").textContent = cfg.general.blurb || "Everyday trivia.";
    $("#gkStatus").textContent = dailyTag(cfg.general.id) + (set === cfg.general.id ? " · current" : "");
    const tags = (list) => list.map((t) => `<i>${esc(t)}</i>`).join("");
    $("#gkTags").innerHTML = tags(cfg.general.tags || ["Food", "Movies", "Music", "Sports", "Animals", "Places"]);
    const nClasses = cfg.categories.reduce((n, c) => n + c.classes.length, 0);
    $("#schoolTags").innerHTML = tags(cfg.categories.map((c) => c.name)) + `<i class="n">${nClasses} classes</i>`;
    $("#catGrid").innerHTML = cfg.categories.map((c) => `<button type="button" class="catbtn px${B.data.info(set) && B.data.info(set).catId === c.id ? " cur" : ""}" data-cat="${esc(c.id)}" style="--cc:${cardCol(c.id)}"><span class="pk-ic" aria-hidden="true">${esc(c.icon || "★")}</span><b>${esc(c.name)}</b><span class="pk-sub">${c.classes.length} class${c.classes.length === 1 ? "" : "es"}</span><span class="pk-list">${c.classes.map((k) => esc(k.name)).join(" · ")}</span></button>`).join("");
    const cur = B.data.info(set);
    subStep(cur && cur.catId !== cfg.general.id && canCancel ? 3 : 1, cur && cur.catId);
    show("scrSubject");
  }
  function subStep(n, catId) {
    $("#subStep1").hidden = n !== 1;
    $("#subStep2").hidden = n !== 2;
    $("#subStep3").hidden = n !== 3;
    $("#subHow").hidden = n !== 1;
    if (n === 3) {
      subCat = B.data.categories().find((c) => c.id === catId) || B.data.categories()[0];
      $("#catName").textContent = subCat.name;
      $("#classGrid").innerHTML = subCat.classes.map((k) => {
        const tag = dailyTag(k.id);
        return `<button type="button" class="classbtn tcard${k.id === set ? " cur" : ""}" data-set="${esc(k.id)}" style="--cc:${cardCol(k.id)}">
          <span class="tc-top"><span class="tc-ic" aria-hidden="true">${esc(subCat.icon || "★")}</span><span class="tc-cat">${esc(subCat.name)}</span></span>
          <span class="jersey" aria-hidden="true"><span>${esc(abbr(k.name))}</span></span>
          <b>${esc(k.name)}</b>${tag || k.id === set ? `<span class="pk-st">${[tag, k.id === set ? "current" : ""].filter(Boolean).join(" · ")}</span>` : ""}</button>`;
      }).join("");
    }
    const first = $(`#subStep${n} button:not(.link)`);
    if (first && window.matchMedia("(pointer: fine)").matches) first.focus({ preventScroll: true });
  }
  async function chooseSet(id) {
    $("#subMsg").className = "msg";
    $("#subMsg").textContent = `Loading ${setName(id)}…`;
    try {
      await B.data.loadSet(id);
    } catch (e) {
      $("#subMsg").className = "msg bad";
      $("#subMsg").textContent = `Couldn't load ${setName(id)}. Check your connection and try again.`;
      toast(`Couldn't load <b>${esc(setName(id))}</b>. Check your connection and try again.`);
      return;
    }
    set = id; cfg.set("set", id);
    B.sfx.unlock(); B.sfx.play("whistle");
    toast(`Subject: <b>${esc(setName(id))}</b>`);
    const p = pending; pending = null;
    if (p) play(p.md, p.sp); else nav("/");
  }
  $("#scrSubject").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.pick === "general") chooseSet(B.data.config.general.id);
    else if (b.dataset.pick === "school") subStep(2);
    else if (b.dataset.cat) subStep(3, b.dataset.cat);
    else if (b.dataset.set) chooseSet(b.dataset.set);
    else if (b.dataset.back) subStep(Number(b.dataset.back));
    else if (b.id === "subCancel") nav("/");
  });

  /* ---------- Team setup ---------- */
  let draft = null;
  function renderSetup(editing) {
    draft = { ...team() };
    $("#setupTitle").textContent = editing ? "Edit your team" : "Build your team";
    $("#setupLead").textContent = editing ? "Changes show up on the field, scoreboard and end zones right away." : "Pick a name, colors and a touchdown celebration. You can change these any time.";
    $("#setupCancel").hidden = !editing;
    $("#quickStartRow").hidden = !!TEAM;
    $("#fTeam").value = TEAM ? draft.team : "";
    $("#fCity").value = TEAM ? draft.city : "";
    const sw = (id, list, key, label) => {
      $(id).innerHTML = list.map((c, i) => `<label class="sw" style="--sw:${c}"><input type="radio" name="${key}" value="${key === "skin" ? i : c}" ${String(draft[key]) === String(key === "skin" ? i : c) ? "checked" : ""}><span></span><b class="sr">${label} ${i + 1}</b></label>`).join("");
    };
    sw("#fC1", COLORS, "c1", "Main color");
    sw("#fC2", COLORS, "c2", "Trim color");
    // birdi Plus (premium gate #2): any jersey color with a color picker. Free players see a locked chip.
    for (const [id, key, label] of [["#fC1", "c1", "main"], ["#fC2", "c2", "trim"]]) {
      $(id).insertAdjacentHTML("beforeend", db.premium.has("customColors")
        ? `<label class="cpk"><input type="color" data-ckey="${key}" value="${esc(draft[key])}" aria-label="Pick any ${label} color"><span>Any color</span></label>`
        : `<button type="button" class="cpk locked" data-plus="customColors" aria-label="Any ${label} color (birdi Plus)"><span aria-hidden="true">+</span> Any color <i class="tag">Plus</i></button>`);
    }
    const cur = B.skinHex(draft.skin).toLowerCase();
    $("#fSkin").innerHTML = B.SKIN_TONES.map((k) => `<label class="sk ${k.kind}" style="--sk:${k.hex}"><input type="radio" name="skin" value="${k.hex}" aria-label="${esc(k.name)}" ${k.hex.toLowerCase() === cur ? "checked" : ""}><span></span></label>`).join("");
    const lvNow = careerLv();
    $("#fCeleb").innerHTML = Object.entries(CELEBS).map(([k, n]) => {
      const lock = (CELEB_LV[k] || 0) > lvNow;
      return `<label class="ch${lock ? " locked" : ""}"${lock ? ` title="Reach career LV ${CELEB_LV[k]} to unlock"` : ""}><input type="radio" name="celeb" value="${k}" ${draft.celeb === k ? "checked" : ""}${lock ? " disabled" : ""}><span>${n}${lock ? ` · LV ${CELEB_LV[k]}` : ""}</span></label>`;
    }).join("");
    updatePreview();
    show("scrSetup");
  }
  function readDraft() {
    const f = $("#setupForm");
    const v = (n) => (f.querySelector(`input[name="${n}"]:checked`) || {}).value;
    draft = {
      team: $("#fTeam").value.trim() || "Hawks",
      city: $("#fCity").value.trim() || "Riverside",
      c1: v("c1") || draft.c1, c2: v("c2") || draft.c2,
      skin: v("skin") || B.skinHex(draft.skin), celeb: v("celeb") || draft.celeb,
    };
  }
  function updatePreview() {
    B.stage.setTeam(draft);
    $("#pvZone").style.background = draft.c1;
    $("#pvTeam").style.color = draft.c2;
    $("#pvTeam").textContent = (draft.team || "Hawks").toUpperCase();
    $("#pvPlayer").src = B.stage.sprURL("stand", B.stage.playerPal("me"), 6);
    $("#pvCap").textContent = `${draft.city || "Riverside"} ${draft.team || "Hawks"} · celebrates with a ${CELEBS[draft.celeb].toLowerCase()}`;
    $("#skName").textContent = `· ${B.skinName(draft.skin)}`;
  }

  /* ---------- Game ---------- */
    function startGame(sp, md) {
    if (!B.data.loaded(set)) return pickSubject(false);
    sport = sp; mode = md;
    cfg.set("sport", sp); cfg.set("mode", md);
    if (md === "daily") {
      const r = todays()[sp];
      if (r) {
        if (r.game) return showResults(new B.Game({ sport: sp, mode: "daily", set, saved: r.game }), [], true);
        return toast(`You've played today's ${setName()} ${SPORTS[sp].name.toLowerCase()} daily. Next one in ${T.fmtCountdown(T.msToMidnight())}.`);
      }
    }
    const live = md === "daily" ? db.daily.live(set, sp) : null;
    G = new B.Game({ sport: sp, mode: md, set, saved: live && live.date === T.dateKey() ? live : null });
    G.playClock = opt.playClock;
    t0 = null; busy = false; lockedPid = null;
    applySkin();
    B.stage.setScene(sp, G.s, team(), B.themes.id());
    $("#board").classList.remove("flash");
    show("scrGame");
    renderBoard(); renderPrompt(); renderLog();
    msg(G.plays.length ? "Game restored. Keep going!" : `${SPORTS[sp].name}: type your answer and press Enter or Submit.`);
    setInput(true);
    resetPlayClock();
    // Players who already closed the old How to Play pop-up (seenHelp) know the game; skip the tutorial for them.
    if (!cfg.get("seenTutorial") && !cfg.get("seenHelp")) openTutorial();
  }
  function resumeGame() {
    applySkin();
    B.stage.setScene(G.sport, G.s, team(), B.themes.id());
    show("scrGame");
    renderBoard(); renderPrompt(); renderLog();
    msg("Welcome back. Keep going!");
    busy = false; lockedPid = null;
    setInput(true);
    resetPlayClock();
  }
  // Leaving the game screen for another page: pause it (an unfinished daily is saved).
  function leaveGame() {
    if (current !== "scrGame" || !G) return;
    if (G.mode === "daily" && !G.over) { syncClock(); db.daily.saveLive(G.set, G.sport, G.snapshot()); }
    t0 = null;
    navId++; busy = false; stopPlayClock(); closeSug();
  }
  function renderBoard() {
    $("#cells").innerHTML = G.sp.board(G.s).map(([l, v, w]) => `<div class="cell${w ? " wide" : ""}"><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");
  }
  const ruleHTML = (r) => esc(r).replace("Common", '<b class="t-broad">Common</b>').replace("Solid", '<b class="t-medium">Solid</b>').replace("Rare", '<b class="t-niche">Rare</b>').replace("Legendary", '<b class="t-legend">Legendary</b>');
  function renderPrompt() {
    const p = G.prompt;
    $("#pSubject").textContent = p.set === "general" ? `Trivia · ${p.subject}` : `${p.subject}${p.topic ? " · " + p.topic : ""}`;
    $("#pNum").textContent = `Play ${G.plays.length + 1}`;
    const run = runOf(G.plays);
    const sk = $("#pStreak");
    sk.hidden = run < 2;
    sk.textContent = `${run} in a row`;
    sk.classList.toggle("hot", run >= 4);
    B.stage.fire(run >= 3);
    $("#pBonus").hidden = !isBonusPlay();
    $("#pText").textContent = p.prompt;
    $("#pRule").innerHTML = ruleHTML(G.sp.rule);
    const ab = $("#audibleBtn");
    ab.disabled = G.audible;
    ab.textContent = G.audible ? "Audible used" : "Audible (1)";
    const card = $("#promptCard");
    card.classList.toggle("compact", G.plays.length > 0);   // phones: the rules line only on the first play
    card.classList.remove("deal"); void card.offsetWidth; card.classList.add("deal");
  }
  function renderLog() {
    $("#log").innerHTML = G.plays.length
      ? G.plays.map((p, i) => `<li><span class="n">${i + 1}</span><span class="a ${p.tier === "inc" ? "t-inc" : ""}">${esc(p.name || "—")}</span><span class="g t-${p.tier}">${esc(p.gain)}</span><span class="q">${esc(p.subject)}</span></li>`).reverse().join("")
      : '<li class="empty">No plays yet. First prompt is up!</li>';
  }
  function msg(html, cls = "") { const m = $("#msg"); m.className = "msg " + cls; m.innerHTML = html; }
  function setInput(on) {
    $("#ans").disabled = !on;
    if (on) $("#ans").placeholder = "Type your answer";
    if (!on) closeSug();
    $("#snapBtn").disabled = !on;
    $("#audibleBtn").disabled = !on || (G && G.audible);
    if (on && window.matchMedia("(pointer: fine)").matches) $("#ans").focus({ preventScroll: true });
  }
  function wiggle() {
    if (B.stage.reduced) return;
    const el = $("#ans");
    el.classList.remove("wiggle"); void el.offsetWidth; el.classList.add("wiggle");
  }

  // Game clock: starts on the first keystroke of the game.
  const clockNow = () => (G ? G.elapsed + (t0 ? (Date.now() - t0) / 1000 : 0) : 0);
  // at: when the answer was locked in, so time spent animating afterwards isn't counted
  function syncClock(at = Date.now()) { if (G && t0) { G.elapsed += Math.max(0, at - t0) / 1000; t0 = at; } }
  setInterval(() => {
    if (!G || current !== "scrGame") return;
    const t = T.fmtTime(clockNow());
    $("#gameClock").textContent = t;
    if (!opt.playClock) $("#playClock").textContent = t;
  }, 250);

  // Big play clock under the scoreboard: a 25-second countdown with a draining bar that goes
  // green → yellow → red, pulsing in the last 10 seconds and ticking in the last 5. Running out counts as a miss.
  // With the play clock turned off, the same spot shows the game time instead.
  function paintClock() {
    const el = $("#pTimer"), fill = $("#ptFill");
    const level = pcLeft <= 10 ? "low" : pcLeft <= 14 ? "mid" : "ok";
    el.dataset.level = level;
    $("#playClock").textContent = Math.max(0, pcLeft);
    el.setAttribute("aria-label", `Play clock: ${Math.max(0, pcLeft)} seconds left`);
    fill.style.transform = `scaleX(${Math.max(0, pcLeft) / PC_SECS})`;
  }
  function resetPlayClock() {
    stopPlayClock();
    const el = $("#pTimer"), fill = $("#ptFill");
    el.classList.toggle("off", !opt.playClock);
    $("#ptLbl").textContent = opt.playClock ? "Play clock" : "Game time";
    if (!opt.playClock) { el.dataset.level = "ok"; $("#playClock").textContent = T.fmtTime(clockNow()); return; }
    if (!G || G.over) return;
    pcLeft = PC_SECS;
    fill.style.transition = "none";
    paintClock();
    void fill.offsetWidth;
    fill.style.transition = "";
    pcTimer = setInterval(() => {
      if (busy || document.hidden || !$("#tutorial").hidden || current !== "scrGame") return;
      pcLeft--;
      paintClock();
      if (pcLeft <= 5 && pcLeft > 0) B.sfx.play(pcLeft <= 2 ? "tock" : "tick");
      if (pcLeft <= 0) {
        // Time's up, but a press in the next CONFIG.graceMs still counts.
        clearInterval(pcTimer);
        expired = performance.now();
        const pid = G.pid;
        graceT = setTimeout(() => {
          if (!G || G.pid !== pid || lockedPid === pid || busy || current !== "scrGame") return;
          lockedPid = pid;
          B.sfx.play("buzzer");
          doPlay(null, $("#ans").value.trim() || "(no answer)", "clock");
        }, B.CONFIG.graceMs);
      }
    }, 1000);
  }
  function stopPlayClock() { clearInterval(pcTimer); clearTimeout(graceT); expired = 0; }

  // Suggestion list while typing (3+ letters, at most 3 items). B.data.suggest mixes this prompt's answers
  // with related terms from the same subject, so it never gives away what counts or how rare it is.
  function updateSug() {
    if (!opt.suggest || !G || G.over || busy) return closeSug();
    const raw = $("#ans").value;
    sug = B.data.suggest(G.prompt, raw, 3);
    sugActive = -1;
    if (!sug.length) return closeSug();
    const q = raw.trim().toLowerCase();
    const mark = (name) => {
      const i = name.toLowerCase().indexOf(q);
      if (!q || i < 0 || (i > 0 && /\w/.test(name[i - 1]))) return esc(name);
      return `${esc(name.slice(0, i))}<b>${esc(name.slice(i, i + q.length))}</b>${esc(name.slice(i + q.length))}`;
    };
    $("#sugList").innerHTML = sug.map((n, i) => `<li role="option" id="sug${i}" data-i="${i}" aria-selected="false">${mark(n)}</li>`).join("");
    const l = $("#sugList");
    l.classList.remove("up");
    l.hidden = false;
    // Open upward when there isn't room below (input near the bottom, or the phone keyboard is up).
    const vv = window.visualViewport, r = $("#ans").getBoundingClientRect();
    const viewBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    const viewTop = Math.max(vv ? vv.offsetTop : 0, $(".board").getBoundingClientRect().bottom);
    const below = viewBottom - r.bottom, above = r.top - viewTop;
    if (below < l.offsetHeight + 8 && above > below) l.classList.add("up");
    $("#ans").setAttribute("aria-expanded", "true");
    $("#ans").removeAttribute("aria-activedescendant");
  }
  function closeSug() {
    clearTimeout(sugT);
    sug = []; sugActive = -1;
    const l = $("#sugList");
    if (!l.hidden) { l.hidden = true; l.innerHTML = ""; }
    $("#ans").setAttribute("aria-expanded", "false");
    $("#ans").removeAttribute("aria-activedescendant");
  }
  function moveSug(d) {
    if (!sug.length) return;
    // cycles through -1 (back in the text box), 0 … n-1
    const n = sug.length + 1;
    sugActive = ((sugActive + 1 + d + n) % n) - 1;
    for (const li of $("#sugList").children) li.setAttribute("aria-selected", String(Number(li.dataset.i) === sugActive));
    if (sugActive >= 0) { $("#ans").setAttribute("aria-activedescendant", "sug" + sugActive); $("#sug" + sugActive).scrollIntoView({ block: "nearest" }); }
    else $("#ans").removeAttribute("aria-activedescendant");
  }
  function pickSug(i) {
    const name = sug[i];
    if (name == null) return;
    $("#ans").value = name;
    closeSug();
    B.sfx.play("click");
    $("#ans").focus({ preventScroll: true });
  }

  /* ---------- Submitting ----------
     One Enter press, or one tap on Submit, locks in the answer: the text and the time are taken
     at the press and scored as they were. Enter on a highlighted suggestion picks it AND submits.
     Each prompt takes one submit (no doubles). When the play clock hits 0 the box stays live for
     CONFIG.graceMs, so a press right at the buzzer still counts. */
  let lockedPid = null, expired = 0, graceT = 0;
  const GOD_CODE = "ewopewopewop6767";
  function submit(text) {
    const at = Date.now();
    if (busy || !G || G.over || lockedPid === G.pid) return;
    if (expired && performance.now() - expired > B.CONFIG.graceMs) return;
    const raw = String(text != null ? text : $("#ans").value).trim();
    if (!raw) { wiggle(); msg("Type an answer first.", "warn"); return; }
    lockedPid = G.pid;
    B.sfx.unlock();
    lockedIn();
    if (B.data.norm(raw) === B.data.norm(GOD_CODE)) {   // secret code: the rarest answer on the board
      const sc = (x) => B.data.scoreAnswer(G.prompt, x);
      const best = G.prompt.answers.reduce((x, y) => (sc(y).p < sc(x).p ? y : x));
      doPlay(best, best.name, "exact", at);
      return;
    }
    const m = B.data.match(G.prompt, raw);
    const a = m.kind === "exact" || m.kind === "plural" || m.kind === "typo" ? m.a : null;
    doPlay(a, raw, a ? m.kind : "miss", at);
  }
  // Instant feedback on the press
  function lockedIn() {
    const b = $("#snapBtn");
    b.classList.remove("locked"); void b.offsetWidth; b.classList.add("locked");
    b.querySelector(".lbl").textContent = "Locked in!";
    $("#ans").placeholder = "LOCKED IN!";
    setTimeout(() => { b.classList.remove("locked"); b.querySelector(".lbl").textContent = "Submit"; }, 700);
  }

  // Answers given on this device: counts per prompt (exportable, for data/answer-stats.json),
  // and a log of every wrong answer so answers the checker should have taken can be found.
  function logAnswer(p, raw, a, how) {
    db.answers.count(p.id, a ? a.name : null);
    if (a || raw === "(no answer)") return;
    db.answers.logMiss({ id: p.id, prompt: p.prompt, set: p.set, typed: raw, date: new Date().toISOString(), clock: how === "clock" || undefined }, B.CONFIG.missLogMax);
  }

  async function doPlay(a, raw, how, at = Date.now()) {
    if (busy || !G || G.over) return;
    busy = true;
    stopPlayClock(); setInput(false);
    $("#ans").value = "";
    B.sfx.play("snap");
    if (!t0 && !G.elapsed) t0 = at;
    syncClock(at);
    const prompt = G.prompt;
    const nav = navId;
    const bonus = isBonusPlay();
    const { r, play, prev } = G.submit(a, raw, how);
    if (bonus) play.bonus = true;
    B.stage.fire(runOf(G.plays) >= 3);   // the flame trail starts on the 3rd right answer in a row
    logAnswer(prompt, raw, a, how);
    if (G.sport === "baseball" && r.banner === "GRAND SLAM") play.slam = true;
    if (G.over) { syncClock(); t0 = null; G.result.time = Math.round(G.elapsed); }
    setTimeout(() => B.sfx.play(a ? play.tier : "miss"), 140);
    const note = a && B.data.norm(raw) !== B.data.norm(a.name) ? ` <span class="muted">(you typed ${esc(raw)})</span>` : "";
    if (a) msg(`<b>${esc(a.name)}</b>${note} · <span class="t-${play.tier}">${B.TIER[play.tier]}</span> · ${play.pts} pts · ${esc(r.gain)}. ${esc(r.msg || "")}`, r.bad ? "bad" : "");
    else if (how === "clock") msg(`Delay! The play clock ran out. ${esc(r.msg)}${couldHave(prompt)}`, "bad");
    else msg(`<b>${esc(raw)}</b> doesn't fit “${esc(prompt.prompt)}” ${esc(r.msg)}${couldHave(prompt)}`, "bad");
    if (a) { const run = runOf(G.plays); if (run >= 3 && !G.over) streakFx(run); }
    renderLog();
    if (a) fx(play.tier, play.pts);
    await B.stage.play(prev, G.s, a ? play.tier : null, r);
    if (nav !== navId) { if (G.over) finishGame(nav); return; }
    renderBoard();
    if (G.over) return finishGame(nav);
    if (G.mode === "daily") db.daily.saveLive(G.set, G.sport, G.snapshot());
    renderPrompt();
    busy = false; lockedPid = null;
    setInput(true);
    resetPlayClock();
  }

  // Practice only: after a miss, one Solid and one Rare answer to learn from.
  function couldHave(p) {
    if (!G || G.mode === "daily") return "";
    const pick = (tier) => p.answers.filter((a) => B.data.scoreAnswer(p, a).tier === tier);
    const out = [];
    for (const tier of ["medium", "niche"]) {
      const list = pick(tier);
      if (list.length) out.push(`<b class="t-${tier}">${esc(list[Math.floor(Math.random() * list.length)].name)}</b>`);
    }
    return out.length ? ` <span class="could">Could have played: ${out.join(" or ")}</span>` : "";
  }
  // A small "3 IN A ROW!" pop under the tier pop when valid answers stack up (no score change).
  function streakFx(run) {
    const el = document.createElement("div");
    el.className = "fxb streak";
    el.textContent = run >= 5 ? `ON FIRE! ${run} IN A ROW` : `${run} IN A ROW!`;
    $("#fx").appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }

  // Page-level reaction over the field: LEGENDARY SHOT! with pixel confetti and a shake only for
  // Legendary answers, a bigger RARE! pop for Rare, and a simple pop for Solid and Common.
  function fx(tier, pts) {
    const box = $("#fx"), stage = $("#stageBox");
    const big = tier === "legend";
    const el = document.createElement("div");
    el.className = `fxb ${tier}`;
    el.textContent = big ? "LEGENDARY SHOT!" : tier === "niche" ? `RARE! +${pts}` : tier === "medium" ? `SOLID +${pts}` : `+${pts}`;
    box.appendChild(el);
    setTimeout(() => el.remove(), big ? 1900 : tier === "niche" ? 1300 : 1000);
    if (!big || B.stage.reduced) return;
    stage.classList.remove("shake"); void stage.offsetWidth; stage.classList.add("shake");
    const cols = ["#ffe14d", "#ff7ad9", "#3fa7ff", "#3ddc84", "#ff9f1c", "#ffffff"];
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 26; i++) {
      const c = document.createElement("i");
      c.className = "cf";
      const ang = (i / 26) * Math.PI * 2, d = 60 + (i % 5) * 22;
      c.style.cssText = `--dx:${Math.round(Math.cos(ang) * d * 1.6)}px;--dy:${Math.round(Math.sin(ang) * d - 30)}px;background:${cols[i % cols.length]};animation-delay:${(i % 4) * 40}ms`;
      frag.appendChild(c);
    }
    box.appendChild(frag);
    setTimeout(() => box.querySelectorAll(".cf").forEach((c) => c.remove()), 1500);
  }

  async function finishGame(nav = navId) {
    const g = G;
    g.result.time = Math.round(g.elapsed);
    if (g.mode === "daily") {
      db.daily.save(g.date, g.set, g.sport, { score: g.result.score, unit: g.result.unit, win: g.result.win, title: g.result.title, time: g.result.time, game: g.snapshot() });
      db.daily.clearLive(g.set, g.sport);
      g.lbSent = B.lb.submit(g);   // a promise; the results screen shows today's rank when it lands
    }
    const entry = { d: g.date || T.dateKey(), set: g.set, sport: g.sport, mode: g.mode, pts: g.plays.reduce((n, p) => n + (p.pts || 0), 0) };
    db.games.add(entry);
    B.lb.logGame(entry);   // anonymous count for Settings → Player stats (only when the online database is connected)
    const fresh = B.badges.record(g);
    g.prevBest = saveBest(g);
    g.missions = B.missions.check(g, { dailies: Object.keys(db.daily.on(T.dateKey())).length });
    g.records = updateRecords(g);
    g.xp = B.career.award(g, { best: !!g.prevBest, missions: g.missions });
    const c = challenge;
    g.vsWon = !!c && g.mode === "daily" && c.set === g.set && c.sport === g.sport && c.date === g.date && g.result.rank > c.rank;
    fresh.push(...B.badges.check(g));   // trophies that depend on the level, missions or a rival win
    if (g.result.win) $("#board").classList.add("flash");
    if (nav !== navId) { busy = false; return; }
    await wait(B.stage.reduced ? 300 : 1100);
    if (nav !== navId) { busy = false; return; }
    busy = false;
    showResults(g, fresh);
  }

  /* ---------- Friend challenge ---------- */
  function vsCard() {
    const box = $("#homeVs"), c = challenge;
    const live = !!c && c.date === T.dateKey();
    box.hidden = !live;
    if (!live) return;
    const sp = SPORTS[c.sport], mine = db.daily.on(c.date)[`${c.set}:${c.sport}`];
    let res = "";
    if (mine) {
      const myRank = mine.game && mine.game.result ? mine.game.result.rank : null;
      res = `<p class="muted">You already played it: <b>${esc(mine.score)} ${esc(mine.unit)}</b>${myRank === null ? "" : myRank > c.rank ? " · you win!" : myRank < c.rank ? " · they win this one" : " · a tie"}</p>`;
    }
    box.innerHTML = `<p class="vs-h">⚔️ Challenge</p><p><b>${esc(c.team)}</b> scored <b>${esc(c.score)}</b> in today's ${sp.emoji} ${esc(sp.name)} daily (${esc(setName(c.set))}).</p>${res}
      <div class="row">${mine ? "" : '<button type="button" class="btn go" id="vsGo">Beat it</button>'}<button type="button" class="btn" id="vsNo">Dismiss</button></div>`;
    const go = $("#vsGo");
    if (go) go.addEventListener("click", acceptVs);
    $("#vsNo").addEventListener("click", () => { challenge = null; box.hidden = true; });
  }
  async function acceptVs() {
    const c = challenge;
    if (!c) return;
    if (set !== c.set || !B.data.loaded(c.set)) {
      try { await B.data.loadSet(c.set); } catch (e) { toast(`Couldn't load <b>${esc(setName(c.set))}</b>. Check your connection and try again.`); return; }
      set = c.set; cfg.set("set", c.set);
    }
    play("daily", c.sport);
  }

  /* ---------- Daily missions ---------- */
  function missionsPanel() {
    const box = $("#homeMissions");
    box.hidden = !TEAM;
    if (!TEAM) return;
    const ms = B.missions.list(), n = ms.filter((m) => m.done).length;
    box.innerHTML = `<p class="ms-h">Today's missions <span>${n}/${ms.length}</span></p><ul>${ms.map((m) => `<li class="${m.done ? "done" : ""}"><i aria-hidden="true">${m.done ? "✔" : "◇"}</i><span>${esc(m.text)}</span><b>+${m.xp} XP</b></li>`).join("")}</ul><p class="muted ms-f">New missions at midnight Eastern.</p>`;
  }

  /* ---------- Personal records ---------- */
  const RECORDS = { run: "Longest answer run", pts: "Biggest single play", rare: "Most Rare+ in a game" };
  function updateRecords(g) {
    const old = db.stats.records(), now = {
      run: bestRun(g.plays),
      pts: Math.max(0, ...g.plays.map((p) => p.pts || 0)),
      rare: g.plays.filter((p) => p.tier === "niche" || p.tier === "legend").length,
    };
    const broken = Object.keys(RECORDS).filter((k) => now[k] > (old[k] || 0));
    if (broken.length) db.stats.saveRecords({ ...old, ...Object.fromEntries(broken.map((k) => [k, now[k]])) });
    // a first game sets records quietly; only beating a real previous mark gets a callout
    return broken.filter((k) => old[k]).map((k) => ({ k, label: RECORDS[k], val: now[k], was: old[k] }));
  }

  /* ---------- Career XP ---------- */
  const careerLine = (L) => `LV ${L.lv} · ${L.title}`;
  // Results: XP gained, with the bar filling from where you were. A level up fills it, then flips to the new level.
  function xpCard(g, revisit) {
    const box = $("#rXp"), x = g.xp;
    box.hidden = !x;
    if (!x) return;
    const fill = $("#rXpFill"), show = (L) => { $("#rXpLv").textContent = `LV ${L.lv}`; $("#rXpTitle").textContent = L.title; };
    $("#rXpGain").textContent = `+${x.sum} XP`;
    $("#rXpLines").textContent = x.lines.filter((l) => l[1]).map(([l, v]) => `${l} +${v}`).join(" · ");
    box.classList.remove("up");
    if (revisit || B.stage.reduced) { show(x.to); fill.style.transition = "none"; fill.style.width = `${x.to.pct}%`; if (x.up && !revisit) box.classList.add("up"); return; }
    show(x.from); fill.style.transition = "none"; fill.style.width = `${x.from.pct}%`;
    void fill.offsetWidth; fill.style.transition = "";
    setTimeout(() => { fill.style.width = x.up ? "100%" : `${x.to.pct}%`; }, 500);
    if (!x.up) return;
    setTimeout(() => {
      box.classList.add("up"); show(x.to);
      fill.style.transition = "none"; fill.style.width = "0%"; void fill.offsetWidth; fill.style.transition = ""; fill.style.width = `${x.to.pct}%`;
      $("#rXpGain").textContent = "LEVEL UP!";
      B.sfx.play("win");
      if (x.newTitle) toast(`<span><b>New title</b> ${esc(x.newTitle)}</span>`, "gold");
      const unlocked = Object.entries(CELEB_LV).filter(([, lv]) => lv > x.from.lv && lv <= x.to.lv).map(([k]) => CELEBS[k]);
      if (unlocked.length) setTimeout(() => toast(`<span><b>Unlocked</b> ${unlocked.map(esc).join(", ")} celebration · pick it in Team</span>`, "gold"), 700);
    }, 1500);
  }

  /* ---------- Results ---------- */
  function chartHTML(g) {
    if (!g.plays.length) return '<p class="muted">No plays.</p>';
    if (g.sp.chart === "field") {
      return `<div class="drive"><div class="dtrack head"><span>Own goal</span><span>50</span><span>End zone</span></div>${g.plays.map((p, i) => {
        const from = p.from ?? 0, to = p.to ?? from;
        const bar = p.tier === "inc"
          ? `<i class="mk inc" style="left:${from}%"></i>`
          : `<i class="dbar t-bg-${p.tier}" style="left:${from}%;width:${Math.max(1.5, to - from)}%"></i>`;
        return `<div class="drow"><span class="dl">${i + 1}. ${esc(p.name || "—")}</span><span class="dtrack">${bar}</span><span class="dg t-${p.tier}">${esc(p.gain)}</span></div>`;
      }).join("")}</div>`;
    }
    const max = Math.max(1, ...g.plays.map((p) => p.val));
    return `<div class="drive">${g.plays.map((p, i) => `<div class="drow"><span class="dl">${i + 1}. ${esc(p.name || "—")}</span><span class="dtrack">${p.tier === "inc" ? '<i class="mk inc" style="left:0"></i>' : `<i class="dbar t-bg-${p.tier}" style="left:0;width:${Math.max(3, (p.val / max) * 100)}%"></i>`}</span><span class="dg t-${p.tier}">${esc(p.gain)}</span></div>`).join("")}</div>`;
  }
  function showResults(g, fresh, revisit = false) {
    const r = g.result, sp = g.sp, t = team();
    $("#rEyebrow").textContent = `${t.city} ${t.team} · ${setName(g.set)} · ${sp.name} · ${g.mode === "daily" ? "Daily " + g.date : "Practice"}`;
    $("#rTitle").textContent = r.title;
    $("#rSub").textContent = r.sub;
    countUp($("#rScore"), r.score);
    $("#rUnit").textContent = r.unit;
    const run = bestRun(g.plays);
    $("#rTime").textContent = `${r.plays ?? g.plays.length} plays · time ${T.fmtTime(r.time)}${run >= 2 ? ` · best run ${run} in a row` : ""}${g.audible ? " · audible used" : ""}`;
    const pb = $("#rBest");
    pb.hidden = !g.prevBest;
    if (g.prevBest) pb.innerHTML = `New personal best! <small>Old ${esc(sp.name)} best: ${esc(g.prevBest.score)} ${esc(g.prevBest.unit)}</small>`;
    if (g.prevBest && !revisit) setTimeout(() => B.sfx.play("badge"), 900);
    xpCard(g, revisit);
    if (!revisit && g.records && g.records.length) setTimeout(() => toast(`<span><b>New record!</b> ${g.records.map((x) => `${esc(x.label)}: ${x.val} (was ${x.was})`).join(" · ")}</span>`, "gold"), 1800);
    if (!revisit) (g.missions || []).forEach((m, i) => setTimeout(() => toast(`<span><b>Mission complete</b> ${esc(m.text)} · +${m.xp} XP</span>`, "gold"), 2400 + i * 600));
    const c = challenge, vs = $("#rVs");
    const isVs = !!c && g.mode === "daily" && c.set === g.set && c.sport === g.sport && c.date === g.date;
    vs.hidden = !isVs;
    if (isVs) {
      const d = g.result.rank - c.rank, mine = `${g.result.score} ${g.result.unit}`;
      vs.className = `vsline ${d > 0 ? "won" : d < 0 ? "lost" : "tie"}`;
      vs.innerHTML = d > 0 ? `⚔️ You beat <b>${esc(c.team)}</b>! ${esc(mine)} vs ${esc(c.score)}`
        : d < 0 ? `⚔️ <b>${esc(c.team)}</b> wins this one: ${esc(c.score)} vs your ${esc(mine)}. Practice and get them tomorrow.`
        : `⚔️ Dead heat with <b>${esc(c.team)}</b>: ${esc(mine)} each.`;
      if (d > 0 && !revisit) setTimeout(() => B.sfx.play("win"), 1200);
    }
    // Day recap once every sport's daily in this subject is done
    const day = g.mode === "daily" && g.date === T.dateKey() ? todays(g.set) : {};
    const allDone = IDS.every((id) => day[id]);
    $("#rDay").hidden = !allDone;
    if (allDone) {
      const wins = IDS.filter((id) => day[id].win).length;
      $("#rDay").innerHTML = `<h2 class="h2">🏆 All ${NWORD(IDS.length).toLowerCase()} dailies done</h2><p class="muted">${esc(setName(g.set))} · ${wins} of ${IDS.length} won today</p>
        <ul class="dayrows">${IDS.map((id) => `<li class="${day[id].win ? "w" : ""}"><span>${SPORTS[id].emoji} ${esc(SPORTS[id].name)}</span><b>${esc(day[id].score)} ${esc(day[id].unit)}</b><small>${esc(day[id].title || "")}</small></li>`).join("")}</ul>`;
    }
    $("#rHead").classList.toggle("win", !!r.win);
    $("#rStats").innerHTML = r.stats.map(([l, v]) => `<div><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");
    $("#rChart").innerHTML = chartHTML(g);
    $("#rChartTitle").textContent = sp.chart === "field" ? "Drive chart" : "Play log";
    const fc = B.field.compare(g, t);
    $("#fCard").hidden = !fc;
    if (fc) {
      $("#fCard").style.setProperty("--rk", fc.rank.col);
      $("#fcRank").textContent = fc.rank.name;
      const pctEl = $("#fcPct");
      if (B.stage.reduced) pctEl.textContent = `${fc.pct}%`;
      else {
        const t0c = performance.now(), dur = 900;
        const step = (now) => { const k = Math.min(1, (now - t0c) / dur); pctEl.textContent = `${Math.round(fc.pct * (1 - Math.pow(1 - k, 3)))}%`; if (k < 1) requestAnimationFrame(step); };
        pctEl.textContent = "0%"; requestAnimationFrame(step);
      }
      $("#fcChart").innerHTML = fc.html;
      $("#fcSub").textContent = `You: ${fc.you} · Most common: ${fc.common}`;
      $("#fcNote").textContent = fc.note;
    }
    const d = g.deepestCut();
    $("#rDeep").innerHTML = d
      ? `<p class="deep"><b class="t-${d.tier}">${esc(d.name)}</b></p><p class="muted">${B.TIER[d.tier]}${d.pts ? ` · ${d.pts} pts` : ""} · answer to “${esc(d.prompt)}” (${esc(d.subject)})</p>`
      : '<p class="muted">No valid answers this time. The study list below has some to learn.</p>';
    $("#rBadges").innerHTML = fresh.length
      ? `<h3 class="h3">Trophies unlocked</h3><ul class="newb">${fresh.map((b) => `<li><img src="${trophyURL(b.tier)}" alt="" width="32" height="32"><span><b>${esc(b.name)}</b> ${esc(b.desc)}</span></li>`).join("")}</ul>`
      : "";
    $("#rStudy").innerHTML = g.plays.map((p) => {
      const miss = g.missedNiche(p);
      return `<li><p class="q">${esc(p.prompt)} <span class="chip">${esc(p.subject)}</span></p><p>You played <b class="t-${p.tier}">${esc(p.name || "no answer")}</b> <span class="muted">(${p.tier === "inc" ? "miss" : `${B.TIER[p.tier].toLowerCase()}, ${p.pts || 0} pts`})</span></p>${miss.length ? `<p class="mn">Rare answers: <b>${miss.map(esc).join(" · ")}</b></p>` : ""}</li>`;
    }).join("");
    $("#shareBtn").dataset.text = `birdi ${sp.emoji} ${setName(g.set)} ${sp.name} · ${g.mode === "daily" ? "Daily " + g.date : "Practice"}\n${r.title} ${r.score} ${r.unit} · ${g.plays.length} plays · ${T.fmtTime(r.time)}\n${g.plays.map((p) => SQ[p.tier]).join("")}${g.mode === "daily" && B.badges.streaks().streak >= 2 ? ` 🔥${B.badges.streaks().streak}` : ""}${fc ? `\nBeat ${fc.pct}% of simulated games` : ""}\n${g.mode === "daily" ? `Can you beat it? ${shareURL()}#/vs/${vsCode(g, t)}` : shareURL()}`;
    $("#shareBtn").textContent = navigator.share ? "Share result" : "Copy result";
    $("#shareText").textContent = $("#shareBtn").dataset.text;
    const next = IDS.find((id) => !todays(g.set)[id]);
    const again = $("#againBtn");
    if (g.mode === "daily") { again.textContent = next ? `Next: ${SPORTS[next].name}` : "Practice mode"; again.dataset.go = next ? `daily:${next}` : `practice:${g.sport}`; }
    else { again.textContent = "Play again"; again.dataset.go = `practice:${g.sport}`; }
    $("#rCountdown").hidden = g.mode !== "daily";
    $("#rCountdown").innerHTML = `Next daily in <span class="cd">${T.fmtCountdown(T.msToMidnight())}</span>`;
    boardLine(g);
    stopPlayClock();
    lastResult = g;
    history.replaceState(null, "", "#/results");
    show("scrResults");
    if (r.win && !revisit) B.stage.cheer(800);
    // At most 2 trophy toasts: a big unlock day folds the rest into one, so phones keep the results visible.
    const shown = fresh.length > 2 ? fresh.slice(0, 1) : fresh;
    shown.forEach((b, i) => setTimeout(() => { toast(`<img src="${trophyURL(b.tier)}" alt="" width="28" height="28"><span><b>Trophy unlocked</b> ${esc(b.name)}</span>`, "gold"); B.sfx.play("badge"); }, 400 + i * 700));
    if (fresh.length > 2) {
      const rest = fresh.slice(1);
      setTimeout(() => toast(`<img src="${trophyURL(rest[0].tier)}" alt="" width="28" height="28"><span><b>+${rest.length} more trophies</b> ${rest.map((b) => esc(b.name)).join(", ")}</span>`, "gold"), 1100);
    }
  }

  // Scoreboard-style count-up for numeric scores ("+2" or "E" in golf just appear).
  function countUp(el, val) {
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0 || B.stage.reduced) { el.textContent = val; return; }
    const t0c = performance.now(), dur = Math.min(1400, 300 + n * 60);
    el.textContent = "0";
    const step = (now) => {
      const k = Math.min(1, (now - t0c) / dur), v = Math.round(n * (1 - Math.pow(1 - k, 3)));
      if (el.textContent !== String(v)) { el.textContent = v; if (v) B.sfx.play("tick"); }
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Profile and trophies ---------- */
  function renderProfile() {
    const t = team(), s = B.badges.getStats(), st = B.badges.streaks();
    const rare = s.ans.niche + (s.ans.legend || 0), total = s.ans.broad + s.ans.medium + rare + s.ans.inc;
    const got = Object.keys(B.badges.unlocked()).length;
    B.stage.setTeam(t);
    $("#prPlayer").src = B.stage.sprURL("stand", B.stage.playerPal("me"), 6);
    $("#prCity").textContent = t.city;
    $("#prTitle").textContent = t.team;
    $("#prC1").style.background = t.c1; $("#prC2").style.background = t.c2;
    $("#prCeleb").textContent = `${CELEBS[t.celeb] || "Spike"} celebration · ${B.skinName(t.skin)} skin`;
    const CL = B.career.level(B.career.total()), rec = db.stats.records();
    const rows = [
      ["Career", `${careerLine(CL)} (${B.career.total().toLocaleString()} XP)`],
      ["Games played", s.games], ["Wins", s.wins], ["Touchdowns", s.tds],
      ["Longest answer run", rec.run || "—"], ["Biggest single play", rec.pts ? `${rec.pts} pts` : "—"],
      ["Rare-answer rate", total ? `${Math.round((rare / total) * 100)}%` : "—"],
      ["Best subject", B.badges.bestSubject(s) || "Play more to find out"],
      ["Current subject", setName()],
      ["Current streak", `${st.streak} day${st.streak === 1 ? "" : "s"}`], ["Longest streak", `${st.longest} day${st.longest === 1 ? "" : "s"}`],
      ["Trophies", `${got} of ${B.badges.list.length}`],
    ];
    // Empty state: before the first game only the subject and trophies rows mean anything.
    $("#prEmpty").hidden = s.games > 0;
    const shown = s.games > 0 ? rows : rows.filter(([k]) => k === "Current subject" || k === "Trophies");
    $("#prStats").innerHTML = shown.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
    show("scrProfile");
  }
  // Feedback: sent straight to the owner's inbox by FormSubmit.co (free, no account, no key).
  // The first message ever triggers a one-time "activate this form" email to that inbox. "Copy" is the fallback.
  const FEEDBACK_TO = "porkweewopwop@gmail.com";
  const FEEDBACK_URL = `https://formsubmit.co/ajax/${FEEDBACK_TO}`;
  let fbBusy = false;
  function feedbackBody() {
    const text = $("#fbText").value.trim();
    return { text, kind: $("#fbKind").value, info: `birdi v${B.CONFIG.version} · class: ${set || "general"} · ${T.dateKey()}` };
  }
  function renderFeedback() {
    const m = $("#fbMsg"); m.textContent = ""; m.className = "msg";
    const say = (cls, t) => { m.className = "msg " + cls; m.textContent = t; };
    $("#fbSend").onclick = async () => {
      if (fbBusy) return;
      const { text, kind, info } = feedbackBody();
      if (!text) return say("warn", "Type your feedback first.");
      if (!navigator.onLine) return say("warn", "You're offline. Try again when you're connected, or press Copy.");
      fbBusy = true; $("#fbSend").disabled = true; say("", "Sending…");
      try {
        const res = await fetch(FEEDBACK_URL, {
          method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ _subject: `birdi feedback: ${kind}`, _template: "table", _captcha: "false", kind, message: text, info }),
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || String(out.success) !== "true") throw new Error(out.message || "HTTP " + res.status);
        $("#fbText").value = "";
        say("ok", "Sent! Thanks for helping make birdi better.");
      } catch {
        say("warn", "Couldn't send right now. Press Copy and send it another way, or try again later.");
      } finally { fbBusy = false; $("#fbSend").disabled = false; }
    };
    $("#fbCopy").onclick = async () => {
      const { text, kind, info } = feedbackBody();
      if (!text) return say("warn", "Type your feedback first.");
      try { await navigator.clipboard.writeText(`[${kind}] ${text}\n\n${info}`); say("ok", "Copied!"); }
      catch { say("warn", "Couldn't copy. Select the text and copy it yourself."); }
    };
    show("scrFeedback");
  }

  function renderTrophies() {
    const got = B.badges.unlocked();
    $("#trSub").textContent = `${Object.keys(got).length} of ${B.badges.list.length} unlocked.`;
    $("#trGrid").innerHTML = B.badges.list.map((b) => {
      const on = !!got[b.id];
      return `<div class="trophy px ${on ? "on " + b.tier : "off"}"><img src="${trophyURL(b.tier, !on)}" alt="" width="48" height="48"><b>${esc(b.name)}</b><span>${esc(b.desc)}</span><small>${on ? "Unlocked " + esc(got[b.id]) : "Locked"}</small></div>`;
    }).join("");
    show("scrTrophies");
  }

  /* ---------- Stats ---------- */
  function renderStats() {
    const s = B.badges.getStats(), st = B.badges.streaks(), bs = bests();
    const rare = s.ans.niche + (s.ans.legend || 0), valid = s.ans.broad + s.ans.medium + rare, total = valid + s.ans.inc;
    const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : "—");
    if (!s.games) {
      $("#stBody").innerHTML = `<div class="px card empty"><p class="lead">No games yet. Your streaks, best scores and a subject-by-subject breakdown will show up here.</p><div class="row center"><a class="btn big go" href="#/daily">Play today's daily</a><a class="btn big" href="#/practice">Practice</a></div></div>`;
      return show("scrStats");
    }
    const CL = B.career.level(B.career.total());
    const tiles = [["Career", careerLine(CL)], ["Career XP", B.career.total().toLocaleString()], ["This week (dailies)", (() => { const sr = seasonRecord(); return `${sr.w}-${sr.l}`; })()], ["Current streak", `${st.streak} day${st.streak === 1 ? "" : "s"}`], ["Longest streak", `${st.longest} day${st.longest === 1 ? "" : "s"}`], ["Games", s.games], ["Wins", `${s.wins} (${pct(s.wins, s.games)})`], ["Answers", total], ["Valid", pct(valid, total)], ["Rare or better", pct(rare, total)], ["Legendary", s.ans.legend || 0]];
    const sportRows = IDS.map((id) => `<tr><th scope="row">${SPORTS[id].emoji} ${esc(SPORTS[id].name)}</th><td>${s.sports[id] || 0}</td><td>${bs[id] ? `${esc(bs[id].score)} ${esc(bs[id].unit)}` : "—"}</td></tr>`).join("");
    const subj = Object.entries(s.subj).sort((x, y) => y[1].n - x[1].n);
    const subjRows = subj.map(([name, b]) => `<tr><th scope="row">${esc(name)}</th><td>${b.n}</td><td>${pct(b.valid, b.n)}</td><td>${b.niche}</td><td><span class="meter" aria-hidden="true"><i style="width:${b.n ? Math.round((b.valid / b.n) * 100) : 0}%"></i></span></td></tr>`).join("");
    const tierBar = [["broad", s.ans.broad], ["medium", s.ans.medium], ["niche", s.ans.niche], ["legend", s.ans.legend || 0], ["inc", s.ans.inc]]
      .map(([t, n]) => (n ? `<i class="t-bg-${t === "inc" ? "inc" : t}" style="flex:${n}" title="${esc(t === "inc" ? "Misses" : B.TIER[t])}: ${n}"></i>` : "")).join("");
    const recent = [];
    for (let i = 0, k = T.dateKey(); i < 7; i++, k = T.addDays(k, -1)) recent.push([k, Object.keys(db.daily.on(k)).length]);
    $("#stBody").innerHTML = `
      <div class="ledboard sttiles">${tiles.map(([l, v]) => `<div class="lb"><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("")}</div>
      ${(() => { const rec = db.stats.records(); return Object.keys(RECORDS).some((k) => rec[k]) ? `<div class="px card"><h2 class="h3">Personal records</h2><div class="ledboard sttiles">${Object.entries(RECORDS).map(([k, l]) => `<div class="lb"><span>${esc(l)}</span><b>${rec[k] ? esc(k === "pts" ? `${rec[k]} pts` : rec[k]) : "—"}</b></div>`).join("")}</div></div>` : ""; })()}
      <div class="px card"><h2 class="h3">Your answers</h2><div class="tierbar">${tierBar}</div>
        <p class="legend"><span class="t-broad"><i class="lsw t-bg-broad" aria-hidden="true"></i>Common ${s.ans.broad}</span> <span class="t-medium"><i class="lsw t-bg-medium" aria-hidden="true"></i>Solid ${s.ans.medium}</span> <span class="t-niche"><i class="lsw t-bg-niche" aria-hidden="true"></i>Rare ${s.ans.niche}</span> <span class="t-legend"><i class="lsw t-bg-legend" aria-hidden="true"></i>Legendary ${s.ans.legend || 0}</span> <span class="t-inc"><i class="lsw t-bg-inc" aria-hidden="true"></i>Misses ${s.ans.inc}</span></p></div>
      <div class="px card"><h2 class="h3">Last 7 days of dailies</h2><ol class="week">${recent.reverse().map(([k, n]) => `<li class="${n ? "on" : ""}" title="${esc(k)}"><b>${n || "·"}</b><span>${weekday(k)}</span><span class="wd">${Number(k.slice(8))}</span></li>`).join("")}</ol><p class="muted">Dailies finished per day (any subject). New dailies at midnight Eastern.</p></div>
      <div class="px card"><h2 class="h3">By sport</h2><div class="tscroll"><table class="stable"><thead><tr><th scope="col">Sport</th><th scope="col">Games</th><th scope="col">Best</th></tr></thead><tbody>${sportRows}</tbody></table></div></div>
      <div class="px card"><h2 class="h3">By subject</h2>${subj.length ? `<div class="tscroll"><table class="stable"><thead><tr><th scope="col">Subject</th><th scope="col">Answers</th><th scope="col">Valid</th><th scope="col">Rare+</th><th scope="col"><span class="sr">Valid rate</span></th></tr></thead><tbody>${subjRows}</tbody></table></div>` : '<p class="muted">No answers yet.</p>'}</div>
      <div class="row center"><a class="btn" href="#/trophies">Trophy case</a><a class="btn" href="#/profile">Team profile</a></div>`;
    show("scrStats");
  }

  /* ---------- Settings ---------- */
  const themeLabel = (id, t) => `${t.name}${t.plus && !db.premium.has("themes") ? " (Plus)" : ""}`;
  function renderSettings() {
    $("#setPlayers").hidden = !isOwner();   // owner only
    $("#themeSel").innerHTML = `<option value="auto">Auto (seasonal)</option>` + Object.entries(B.themes.list).map(([id, t]) => `<option value="${id}">${esc(themeLabel(id, t))}</option>`).join("");
    $("#themeSel").value = B.themes.pref;
    themeHint();
    $("#optClock").checked = opt.playClock;
    $("#optMotion").checked = opt.reduce;
    $("#optSuggest").checked = opt.suggest;
    $("#optBoard").checked = cfg.get("lbShow");
    $("#boardHint").textContent = B.lb.online
      ? "Only your team name, scores and times are shown, never your city or answers. Turning this off stops new scores from being added; scores you already posted stay on today's board until midnight Eastern."
      : "The online leaderboard isn't connected yet, so the leaderboard only shows dailies from this device.";
    $("#setVer").textContent = `birdi ${appVersion()}`;
    $("#optCrt").checked = opt.crt;
    $("#optPlus").checked = db.premium.isPremium();
    $("#plusCard").hidden = db.premium.FREE;   // everything is free for now: no Plus card
    for (const r of document.querySelectorAll('input[name="ts"]')) r.checked = r.value === cfg.get("textSize");
    $("#plusList").innerHTML = Object.values(db.premium.FEATURES).map((f) => `<li>${esc(f)}${db.premium.isPremium() ? ' <span class="tag on">on</span>' : ""}</li>`).join("");
    soundUI();
    show("scrSettings");
  }
  function themeHint() {
    const t = B.themes.current();
    $("#themeHint").textContent = B.themes.pref === "auto" ? `Auto picks a theme by the date: Fright Night (Halloween) from October 15 to 31, Snow Bowl in December, Retro the rest of the year. Right now: ${t.name}.` : "";
  }

  /* ---------- Today's leaderboard ----------
     Data comes from B.lb (js/data/leaderboard.js): online when a Supabase project is connected,
     otherwise this device's own dailies. */
  let lbData = null;
  const lbTeam = (r) => `${esc(r.name)}${r.me ? ' <i class="you">You</i>' : ""}`;
  async function renderLeaderboard() {
    const date = T.dateKey();
    $("#lbDate").textContent = `Daily · ${new Date(date + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })}`;
    $("#lbSub").textContent = `Whoever scores the most points in a daily game today is on top. Resets at midnight Eastern (in ${T.fmtCountdown(T.msToMidnight())}).`;
    $("#lbBody").innerHTML = '<p class="muted lbload">Loading today\'s scores…</p>';
    show("scrBoard");
    const data = await B.lb.today(date);
    if (current !== "scrBoard") return;
    lbData = data;
    drawLeaderboard();
  }
  function drawLeaderboard() {
    const { rows, online, error } = lbData;
    const status = !online ? "Showing dailies finished on this device. The online leaderboard isn't connected yet."
      : error ? "Couldn't reach the online leaderboard. Showing dailies finished on this device."
      : `Live: ${rows.length} daily game${rows.length === 1 ? "" : "s"} finished by birdi players today.`;
    if (!rows.length) {
      $("#lbBody").innerHTML = `<p class="lbstatus">${esc(status)}</p><div class="px card center lbempty"><p><b>No dailies finished yet today.</b> Play one and grab the top spot!</p><p class="row center"><a class="btn big go" href="#/daily">Play today's daily</a></p></div>`;
      return;
    }
    const list = B.lb.ranked(rows).filter((r) => B.data.info(r.set_id) && SPORTS[r.sport]);
    const top = list.slice(0, 50), mine = list.findIndex((r) => r.me);
    const medal = ["🥇", "🥈", "🥉"];
    const row = (r, i) => `<tr class="${r.me ? "me" : ""}"><td class="rk">${medal[i] || i + 1}</td><td>${lbTeam(r)}</td><td class="pts"><b>${(r.points || 0).toLocaleString()}</b></td><td><span title="${esc(SPORTS[r.sport].name)}" aria-label="${esc(SPORTS[r.sport].name)}">${SPORTS[r.sport].emoji}</span> ${esc(setName(r.set_id))}</td><td class="lbtime">${T.fmtTime(r.time)}</td></tr>`;
    $("#lbBody").innerHTML = `<p class="lbstatus">${esc(status)}</p>
      <div class="px card lbstand"><h2 class="h2">Top points today</h2>
        <div class="tscroll"><table class="stable lbt"><caption class="sr">Today's daily leaderboard by points</caption>
        <thead><tr><th>#</th><th>Team</th><th>Points</th><th>Game</th><th class="lbtime">Time</th></tr></thead>
        <tbody>${top.map(row).join("")}${mine >= 50 ? `<tr class="gap"><td colspan="5">…</td></tr>${row(list[mine], mine)}` : ""}</tbody></table></div>
        <p class="muted">${list.length} game${list.length === 1 ? "" : "s"} · ranked by total points (each answer is worth 0–100), then faster time.</p>
      </div>`;
  }
  // Results screen: "3rd of 41 today in General Knowledge · Football"
  function boardLine(g) {
    const el = $("#rBoard");
    el.hidden = g.mode !== "daily";
    if (g.mode !== "daily") return;
    const link = `<a href="#/leaderboard/${encodeURIComponent(g.set)}">See today's leaderboard</a>`;
    el.innerHTML = link;
    Promise.resolve(g.lbSent).then(() => B.lb.today(g.date)).then((d) => {
      if (lastResult !== g || !d.online || d.error) return;
      const list = B.lb.ranked(d.rows), i = list.findIndex((r) => r.me && r.set_id === g.set && r.sport === g.sport);
      if (i >= 0) el.innerHTML = `<b>${ordinal(i + 1)} of ${list.length}</b> on today's points leaderboard. ${link}`;
    }).catch(() => {});
  }
  const ordinal = (n) => { const sfx = ["th", "st", "nd", "rd"], v = n % 100; return n + (sfx[(v - 20) % 10] || sfx[v] || sfx[0]); };

  /* ---------- How to play ---------- */
  function renderHelp() {
    $("#helpSports").innerHTML = IDS.map((id) => `<div class="px card srule" style="--sc:${LOOK[id].col}"><h3 class="h3"><img src="${ballURL(id)}" alt="" width="20" height="20"> ${esc(SPORTS[id].name)}</h3><ul class="rules">${SPORTS[id].rules.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div>`).join("");
    show("scrHelp");
  }

  /* ---------- First-time tutorial (3 short cards, skippable) ---------- */
  const TUT = [
    { t: "Type an answer", x: "Every play is a new prompt. Type anything that fits and press Enter, or tap Submit. Small typos and plurals are fine.", img: "kbd" },
    { t: "Rarer = bigger play", x: "The fewer players who'd say it, the more points: a longer drive in golf, more yards in football, a home run in baseball.", img: "target" },
    { t: "Beat the clock", x: "You get 25 seconds per answer. A miss costs you a down, an out or a stroke. Spelling help appears after 3 letters.", img: "star" },
  ];
  let tutI = 0, tutFocus = null;
  function paintTut() {
    const c = TUT[tutI];
    $("#tutStep").textContent = `${tutI + 1} of ${TUT.length}`;
    $("#tutTitle").textContent = c.t;
    $("#tutText").textContent = c.x;
    $("#tutImg").src = B.stage.sprURL(c.img, {}, 4);
    $("#tutNext").textContent = tutI === TUT.length - 1 ? "Let's play!" : "Next";
  }
  function openTutorial() {
    tutI = 0; paintTut();
    tutFocus = document.activeElement;
    $("#tutorial").hidden = false;
    $("#tutNext").focus();
  }
  function closeTutorial() {
    $("#tutorial").hidden = true;
    cfg.set("seenTutorial", true);
    if (current === "scrGame") setInput(!busy && G && !G.over);
    else if (tutFocus && tutFocus.focus) tutFocus.focus({ preventScroll: true });
  }
  $("#tutNext").addEventListener("click", () => { if (tutI < TUT.length - 1) { tutI++; paintTut(); } else closeTutorial(); });
  $("#tutSkip").addEventListener("click", closeTutorial);

  function renderNotFound() { show("scrNotFound"); }

  function soundUI() {
    $("#muteTl").textContent = B.sfx.muted ? "Sound off" : "Sound on";
    // a struck-through note when muted (a bare ✕ next to Menu read like a close button on phones)
    $("#muteIc").textContent = "♫";
    $("#muteIc").classList.toggle("off", B.sfx.muted);
    $("#optSound").checked = !B.sfx.muted;
  }

  /* ---------- Router ---------- */
  let booted = false, lastResult = null;
  // Go to a route ("/settings"). Pushes a history entry, so the browser Back button works.
  function nav(path, replace = false) {
    const h = "#" + path;
    if (location.hash === h || (path === "/" && (location.hash === "" || location.hash === "#"))) return route();
    if (replace) { history.replaceState(null, "", h); route(); }
    else location.hash = path;
  }
  // In-app Back: the previous page if there is one inside birdi, otherwise home.
  let depth = 0;
  function back() { if (depth > 0) history.back(); else nav("/", true); }
  function route() {
    if (!booted) return;
    const [a = "", b = ""] = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/");
    if (current === "scrGame" && !(a === (G && G.mode) && b === (G && G.sport))) leaveGame();
    switch (a) {
      case "": case "home": return goMenu();
      case "daily": case "practice":
        if (b && !SPORTS[b]) return renderNotFound();
        return play(a, b || (a === "practice" ? sport : ""));
      case "subjects": return pickSubject(true);
      case "team": return renderSetup(!!TEAM);
      case "profile": return TEAM ? renderProfile() : renderSetup(false);
      case "stats": return renderStats();
      case "trophies": return renderTrophies();
      case "settings": return renderSettings();
      case "how": case "help": return renderHelp();
      case "feedback": return renderFeedback();
      case "players": return renderPlayers();
      case "admin": return renderAdmin();
      case "leaderboard": case "board": return renderLeaderboard();
      case "vs": {
        const c = vsParse(b);
        if (!c) { toast("That challenge link didn't work. Ask for a fresh one!"); return nav("/", true); }
        if (c.date !== T.dateKey()) { toast(`That challenge was for the ${esc(c.date)} daily. Today's dailies are new: play one and send your own!`); return nav("/", true); }
        challenge = c;
        return nav("/", true);
      }
      case "results": return lastResult ? showResults(lastResult, [], true) : nav("/", true);
      default:
        // old links like birdi/#golf: pick that sport and go home
        if (SPORTS[a]) { sport = a; cfg.set("sport", a); return nav("/", true); }
        return renderNotFound();
    }
  }
  window.addEventListener("hashchange", () => { depth++; route(); });
  // Links to "#/…" always route, even when the address is already that page (e.g. Play Daily twice).
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#/"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    nav(a.getAttribute("href").slice(1));
  });

  /* ---------- Top menu (a drop-down on phones) ---------- */
  function closeNav() { $("#topnav").classList.remove("open"); $("#navToggle").setAttribute("aria-expanded", "false"); }
  $("#navToggle").addEventListener("click", () => {
    const open = !$("#topnav").classList.contains("open");
    $("#topnav").classList.toggle("open", open);
    $("#navToggle").setAttribute("aria-expanded", String(open));
    if (open) { const first = $("#topnav a"); if (first) first.focus(); }
  });
  document.addEventListener("click", (e) => { if (!e.target.closest("#topnav, #navToggle")) closeNav(); });

  // Back buttons on every page except home and the game (the game has Quit).
  for (const sec of document.querySelectorAll(".screen")) {
    if (["scrHome", "scrGame", "scrLoad"].includes(sec.id)) continue;
    const bar = document.createElement("div");
    bar.className = "backbar";
    bar.innerHTML = '<button type="button" class="link backlink">&larr; Back</button>';
    sec.prepend(bar);
  }
  document.addEventListener("click", (e) => { if (e.target.closest(".backlink")) back(); });

  /* ---------- Events ---------- */
  // The BIRDI logo always goes home, even in the middle of a play. An unfinished daily is saved.
  function goHome() {
    if (!B.data.config) return location.reload();
    nav("/");
  }
  $("#resHome").addEventListener("click", goHome);
  $("#quitBtn").addEventListener("click", () => {
    if (G && G.mode === "daily" && !G.over) toast("Daily saved. Pick it up any time today.");
    goHome();
  });

  /* ---------- Player stats (Settings → Player stats): how many people played, with charts ---------- */
  const dayKey = (d) => d.toISOString().slice(0, 10);
  function lastDays(n) {
    const end = new Date(T.dateKey() + "T12:00:00Z"), out = [];
    for (let i = n - 1; i >= 0; i--) out.push(dayKey(new Date(end.getTime() - i * 864e5)));
    return out;
  }
  const shortDay = (k) => new Date(k + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  // vertical bars, one per day; the value sits on hover/focus (tooltip) and on the latest and tallest bars
  function colChart(days, vals, unit) {
    const max = Math.max(1, ...vals), top = vals.indexOf(Math.max(...vals)), last = vals.length - 1;
    return `<div class="vbars" role="img" aria-label="${esc(unit)} per day, last ${days.length} days">${days.map((d, i) => {
      const tip = `${shortDay(d)}: ${vals[i]} ${unit}`;
      const lab = vals[i] && (i === top || i === last) ? `<em>${vals[i]}</em>` : "";
      return `<div class="vb" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}"><span class="vbf" style="height:${(vals[i] / max) * 100}%">${lab}</span><i>${i % 2 === last % 2 ? esc(shortDay(d).replace(/^\w+ /, "")) : ""}</i></div>`;
    }).join("")}</div>`;
  }
  // horizontal bars with the name and value written beside each bar
  function rowChart(pairs, unit) {
    if (!pairs.length) return '<p class="muted">No games yet.</p>';
    const max = Math.max(1, ...pairs.map((p) => p[1]));
    return `<ul class="hbars">${pairs.map(([name, v]) => `<li data-tip="${esc(`${name}: ${v} ${unit}`)}"><span class="hn">${name}</span><span class="ht"><span class="hf" style="width:${(v / max) * 100}%"></span></span><b>${v}</b></li>`).join("")}</ul>`;
  }
  // Owner only. The code is never stored in the site: only its SHA-256. Once entered it is saved on this
  // device (settings ownerKey) and sent to the database, which checks it again before returning any rows.
  const OWNER_HASH = "6a5dc69bd1cbbb290a2a8c907eedf37658fa5d38074dadeb2111eef4763225a7";
  async function sha256(t) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  const isOwner = () => !!cfg.get("ownerKey");
  function ownerGate() {
    $("#plBody").innerHTML = `<form class="px card setcard plgate" id="plGate" autocomplete="off">
        <p>This page is only for the owner of this birdi site.</p>
        <label for="plCode">Owner code</label>
        <input type="password" id="plCode" autocomplete="off">
        <p class="row"><button class="btn go" type="submit">Unlock</button></p>
        <p class="msg" id="plMsg" role="status" aria-live="polite"></p>
      </form>`;
    $("#plGate").onsubmit = async (e) => {
      e.preventDefault();
      const code = $("#plCode").value.trim();
      if (code && window.crypto && crypto.subtle && (await sha256(code)) === OWNER_HASH) { cfg.set("ownerKey", code); renderPlayers(); }
      else { $("#plMsg").className = "msg bad"; $("#plMsg").textContent = "That code isn't right."; }
    };
  }
  async function renderPlayers() {
    const days = lastDays(14), today = days[days.length - 1];
    show("scrPlayers");
    if (!isOwner()) return ownerGate();
    $("#plBody").innerHTML = '<p class="muted">Loading…</p>';
    const { online, error, rows } = await B.lb.activity(days[0], cfg.get("ownerKey"));
    if (current !== "scrPlayers") return;
    const players = (list) => new Set(list.map((r) => r.player)).size;
    const todayRows = rows.filter((r) => r.date === today);
    const perDay = days.map((d) => rows.filter((r) => r.date === d));
    const count = (key, nameOf) => {
      const m = {};
      for (const r of rows) m[r[key]] = (m[r[key]] || 0) + 1;
      return Object.entries(m).filter(([k]) => nameOf(k)).map(([k, v]) => [nameOf(k), v]).sort((a, b) => b[1] - a[1]);
    };
    const status = !online ? "Showing games played on this device only. To count every player, connect the free online database (README → \"Online leaderboard\")."
      : error ? "Couldn't reach the online database. Showing games played on this device."
      : "Live: every birdi player, counted by an anonymous device id (no names).";
    const tile = (v, l) => `<div class="lb"><span>${l}</span><b>${v.toLocaleString()}</b></div>`;
    $("#plBody").innerHTML = `<p class="lbstatus">${esc(status)}</p>
      <div class="ledboard sttiles">${tile(players(todayRows), "Players today")}${tile(todayRows.length, "Games today")}${tile(players(rows), "Players · 14 days")}${tile(rows.length, "Games · 14 days")}</div>
      <div class="px card plcard"><h2 class="h3">Players per day</h2>${colChart(days, perDay.map(players), "players")}</div>
      <div class="px card plcard"><h2 class="h3">Games per day</h2>${colChart(days, perDay.map((l) => l.length), "games")}</div>
      <div class="px card plcard"><h2 class="h3">Games by sport · 14 days</h2>${rowChart(count("sport", (k) => SPORTS[k] && `${SPORTS[k].emoji} ${esc(SPORTS[k].name)}`), "games")}</div>
      <div class="px card plcard"><h2 class="h3">Top subjects · 14 days</h2>${rowChart(count("set_id", (k) => B.data.info(k) && esc(setName(k))).slice(0, 8), "games")}</div>
      <div class="px card plcard"><h2 class="h3">Daily vs practice · 14 days</h2>${rowChart(count("mode", (k) => ({ daily: "Daily", practice: "Practice" })[k]), "games")}</div>
      <p class="row"><button class="btn" type="button" id="plLock">Lock this page on this device</button></p>
      <details class="pltable"><summary>Show as a table</summary><div class="tscroll"><table class="stable"><thead><tr><th>Day</th><th>Players</th><th>Games</th></tr></thead><tbody>${days.slice().reverse().map((d) => { const l = rows.filter((r) => r.date === d); return `<tr><td>${esc(shortDay(d))}</td><td>${players(l)}</td><td>${l.length}</td></tr>`; }).join("")}</tbody></table></div></details>`;
  }
  $("#plBody").addEventListener("click", (e) => { if (e.target.id === "plLock") { cfg.set("ownerKey", ""); toast("Player stats locked on this device."); renderPlayers(); } });
  // one shared tooltip for every chart on the page
  {
    const tip = document.createElement("div");
    tip.className = "ctip"; tip.hidden = true; document.body.appendChild(tip);
    const showTip = (el, x, y) => { tip.textContent = el.dataset.tip; tip.hidden = false; const w = tip.offsetWidth; tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, x - w / 2)) + "px"; tip.style.top = (y - tip.offsetHeight - 12) + "px"; };
    const body = $("#plBody");
    body.addEventListener("pointermove", (e) => { const el = e.target.closest("[data-tip]"); if (el) showTip(el, e.clientX, e.clientY); else tip.hidden = true; });
    body.addEventListener("pointerleave", () => { tip.hidden = true; });
    body.addEventListener("focusin", (e) => { const el = e.target.closest("[data-tip]"); if (el) { const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); } });
    body.addEventListener("focusout", () => { tip.hidden = true; });
  }

  /* ---------- Answer log (Settings → Answer log, or open the site with #admin) ----------
     Wrong answers from this device, a CSV download, and an export of answer counts in the
     data/answer-stats.json format (merge several with tools/merge-stats.js). */
  function renderAdmin() {
    const log = db.answers.misses().slice().reverse();
    const counts = db.answers.counts();
    const plays = Object.values(counts).reduce((n, q) => n + q.plays, 0);
    $("#admSum").textContent = `${log.length} wrong answer${log.length === 1 ? "" : "s"} logged · ${plays} answer${plays === 1 ? "" : "s"} counted on ${Object.keys(counts).length} prompts.`;
    $("#admRows").innerHTML = log.length
      ? log.map((m) => `<tr><td>${esc(m.date.slice(0, 10))}</td><td>${esc(m.typed)}${m.clock ? " ⏱" : ""}</td><td>${esc(m.prompt)}</td><td>${esc(m.id)}</td></tr>`).join("")
      : '<tr><td colspan="4">No wrong answers logged yet.</td></tr>';
    show("scrAdmin");
  }
  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const csvCell = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  $("#admCsv").addEventListener("click", () => {
    const rows = [["date", "question_id", "set", "prompt", "typed", "clock"], ...db.answers.misses().map((m) => [m.date, m.id, m.set, m.prompt, m.typed, m.clock ? "yes" : ""])];
    download(`birdi-wrong-answers-${T.dateKey()}.csv`, rows.map((r) => r.map(csvCell).join(",")).join("\n"), "text/csv");
  });
  $("#admCounts").addEventListener("click", () => {
    download(`birdi-answer-counts-${T.dateKey()}.json`, JSON.stringify({ questions: db.answers.counts() }, null, 1), "application/json");
  });
  $("#admClear").addEventListener("click", () => {
    if (!confirm("Clear the wrong-answer log on this device? Answer counts are kept.")) return;
    db.answers.clearMisses(); renderAdmin();
  });
  $("#editTeamBtn").addEventListener("click", () => nav("/team"));
  $("#helpTut").addEventListener("click", openTutorial);
  $("#modeLever").addEventListener("click", () => setMode(mode === "daily" ? "practice" : "daily"));
  $("#lvDaily").addEventListener("click", () => setMode("daily"));
  $("#lvPractice").addEventListener("click", () => setMode("practice"));
  $("#playDaily").addEventListener("click", () => nav("/daily"));
  $("#playPractice").addEventListener("click", () => nav(`/practice/${sport}`));
  $("#newSubjBtn").addEventListener("click", () => nav("/subjects"));
  $("#changeSubj").addEventListener("click", () => nav("/subjects"));
  $("#sportCards").addEventListener("click", (e) => { const b = e.target.closest("[data-sport]"); if (b) nav(`/${mode}/${b.dataset.sport}`); });
  // Hovering or focusing a sport card shows that sport's stadium in the hero
  for (const ev of ["pointerover", "focusin"]) $("#sportCards").addEventListener(ev, (e) => { const b = e.target.closest("[data-sport]"); if (b) B.hero.show(b.dataset.sport); });
  $("#againBtn").addEventListener("click", (e) => { const [m, sp] = (e.currentTarget.dataset.go || "practice:football").split(":"); nav(`/${m}/${sp}`); });
  $("#shareBtn").addEventListener("click", async (e) => {
    const b = e.currentTarget;
    if (navigator.share) { try { await navigator.share({ text: b.dataset.text }); return; } catch (err) { if (err && err.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(b.dataset.text); b.textContent = "Copied!"; } catch (err) { b.textContent = "Copy blocked"; }
  });

  // Setup form
  $("#setupForm").addEventListener("input", (e) => {
    const k = e.target.dataset.ckey;
    if (k) { $$(`#setupForm input[name="${k}"]`).forEach((r) => { r.checked = false; }); draft[k] = e.target.value; }
    readDraft(); updatePreview();
  });
  $("#setupForm").addEventListener("click", (e) => {
    if (!e.target.closest("[data-plus]")) return;
    toast(`Any jersey color is a <b>birdi Plus</b> extra. Turn on the Plus preview in Settings to try it.`);
  });
  $("#setupForm").addEventListener("submit", (e) => {
    e.preventDefault();
    readDraft();
    const first = !TEAM;
    TEAM = draft;
    db.team.save(TEAM);
    applySkin();
    B.sfx.unlock(); B.sfx.play("badge");
    if (first) toast(`Welcome to the league, ${esc(TEAM.city)} ${esc(TEAM.team)}!`, "gold");
    if (!B.data.loaded(set)) pickSubject(false);
    else if (pending) { const p = pending; pending = null; play(p.md, p.sp); }
    else nav("/");
  });
  $("#setupCancel").addEventListener("click", back);
  // First visit: skip the form and the playbook picker, straight into a game with the default team.
  $("#quickStart").addEventListener("click", () => {
    readDraft();
    TEAM = draft;
    db.team.save(TEAM);
    applySkin();
    B.sfx.unlock(); B.sfx.play("badge");
    toast(`Welcome to the league, ${esc(TEAM.city)} ${esc(TEAM.team)}!`, "gold");
    if (!pending) pending = { md: "daily", sp: "" };
    if (!B.data.loaded(set)) chooseSet(B.data.info(set) ? set : "general");
    else { const p = pending; pending = null; play(p.md, p.sp); }
  });

  // Typing and submitting
  const ans = $("#ans");
  ans.addEventListener("input", () => {
    if (G && !G.over && !t0) t0 = Date.now();
    clearTimeout(sugT);
    sugT = setTimeout(updateSug, 60);
  });
  ans.addEventListener("keydown", (e) => {
    const open = !$("#sugList").hidden;
    if (open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); moveSug(e.key === "ArrowDown" ? 1 : -1); }
    else if (open && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeSug(); }
    else if (e.key === "Enter") {
      // one press submits; holding Enter down doesn't repeat it
      e.preventDefault();
      if (e.repeat || e.isComposing) return;
      const pick = open && sugActive >= 0 ? sug[sugActive] : null;
      if (pick != null) ans.value = pick;
      closeSug();
      submit(pick);
    }
  });
  ans.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== ans) closeSug(); }, 120));
  ans.addEventListener("focus", () => { if (ans.value.trim().length >= 3) updateSug(); });
  // pointerdown + preventDefault keeps the input focused, so the phone keyboard stays open.
  $("#sugList").addEventListener("pointerdown", (e) => { const li = e.target.closest("li[data-i]"); if (!li) return; e.preventDefault(); pickSug(Number(li.dataset.i)); });
  $("#sugList").addEventListener("click", (e) => { const li = e.target.closest("li[data-i]"); if (li && e.detail === 0) pickSug(Number(li.dataset.i)); });
  $("#playForm").addEventListener("submit", (e) => { e.preventDefault(); closeSug(); submit(); });
  $("#audibleBtn").addEventListener("click", () => {
    if (busy || !G || !G.useAudible()) return;
    B.sfx.play("whistle");
    B.stage.banner("AUDIBLE!", "#7fe0ff", 1000);
    renderPrompt(); closeSug();
    msg("Audible! New prompt, same down.", "warn");
    resetPlayClock();
    setInput(true);
  });
  // Submit button: one tap, instant (on pointerdown, so the phone keyboard stays open)
  const snapBtn = $("#snapBtn");
  snapBtn.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || snapBtn.disabled) return;
    e.preventDefault();
    closeSug();
    submit();
  });
  snapBtn.addEventListener("click", (e) => { if (e.detail === 0) { closeSug(); submit(); } }); // keyboard activation

  // Settings
  $("#setEdit").addEventListener("click", () => nav("/team"));
  $("#setTut").addEventListener("click", openTutorial);
  $("#setReset").addEventListener("click", () => {
    if (!confirm("Reset birdi on this device? Your team, streaks, stats, trophies and settings will be deleted.")) return;
    db.account.resetAll();
    location.replace(location.pathname);
  });
  $("#themeSel").addEventListener("change", (e) => {
    const id = e.target.value, th = B.themes.list[id];
    if (th && th.plus && !db.premium.has("themes")) {
      toast(`<b>${esc(th.name)}</b> is a birdi Plus theme. Turn on the Plus preview below to try it.`);
      e.target.value = B.themes.pref;
      return;
    }
    B.themes.pref = id;
    applySkin(); themeHint();
  });
  $("#tsSeg").addEventListener("change", (e) => { if (e.target.name === "ts") { cfg.set("textSize", e.target.value); applySkin(); } });
  $("#optPlus").addEventListener("change", (e) => {
    db.premium.setPreview(e.target.checked);
    if (!e.target.checked && B.themes.current().plus) B.themes.pref = "retro";
    applySkin(); renderSettings();
  });
  $("#optSound").addEventListener("change", (e) => { B.sfx.muted = !e.target.checked; soundUI(); if (!B.sfx.muted) B.sfx.play("broad"); });
  $("#optClock").addEventListener("change", (e) => {
    opt.playClock = e.target.checked; cfg.set("playClock", opt.playClock);
    if (G && !G.over) G.playClock = G.playClock || opt.playClock;
  });
  $("#optBoard").addEventListener("change", (e) => cfg.set("lbShow", e.target.checked));
  $("#optSuggest").addEventListener("change", (e) => { opt.suggest = e.target.checked; cfg.set("suggest", opt.suggest); if (!opt.suggest) closeSug(); });
  $("#optCrt").addEventListener("change", (e) => { opt.crt = e.target.checked; cfg.set("crt", opt.crt); applySkin(); });
  $("#optMotion").addEventListener("change", (e) => { opt.reduce = e.target.checked; cfg.set("reduceMotion", opt.reduce); B.stage.setReducedMotion(opt.reduce); applySkin(); });
  $("#muteBtn").addEventListener("click", () => { B.sfx.muted = !B.sfx.muted; soundUI(); if (!B.sfx.muted) { B.sfx.unlock(); B.sfx.play("broad"); } });
  // Esc closes whatever is open: the tutorial, the menu (the suggestion list handles its own Esc)
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("#tutorial").hidden) closeTutorial();
    else if ($("#topnav").classList.contains("open")) { closeNav(); $("#navToggle").focus(); }
  });

  // Countdowns to the next daily
  setInterval(() => {
    const left = T.msToMidnight();
    for (const el of document.querySelectorAll(".cd")) el.textContent = T.fmtCountdown(left);
    if (left < 1000 && current === "scrHome") setTimeout(renderHome, 1500);
  }, 1000);

  /* ---------- Boot ---------- */
  B.stage.init($("#field"));
  if (opt.reduce) B.stage.setReducedMotion(true);
  B.hero.init($("#heroBg"), (id) => { $("#nowShow").textContent = `Now showing: ${SPORTS[id].name}`; for (const c of document.querySelectorAll(".scard")) c.classList.toggle("lit", c.dataset.sport === id); });
  const BALL_H = { football: 18, basketball: 24, baseball: 18, soccer: 22, lacrosse: 16, golf: 10 };
  $("#heroBalls").innerHTML = IDS.map((id, i) => `<img src="${ballURL(id)}" alt="" style="--i:${i};--h:${BALL_H[id]}px">`).join("");
  $("#howI1").src = B.stage.sprURL("kbd", {}, 4);
  $("#howI2").src = B.stage.sprURL("target", {}, 4);
  $("#howI3").src = B.stage.sprURL("star", {}, 4);
  applySkin(); soundUI();
  $("#verTxt").textContent = `v${B.CONFIG.version}`;
  $("#verTxt").title = appVersion();
  Promise.all([B.data.loadConfig(), B.data.loadStats()]).then(async () => {
    if (!B.data.info(set)) set = "";
    if (set) {
      try { await B.data.loadSet(set); }
      catch (e) { setTimeout(() => toast(`Couldn't load <b>${esc(setName())}</b> questions. Check your connection, then pick it again.`), 600); }
    }
    booted = true;
    route();
  }).catch(() => {
    show("scrHome");
    $("#greet").textContent = "Couldn't load the questions.";
    $("#greetSub").textContent = "Open birdi from a web server (GitHub Pages, or python3 -m http.server), not by double-clicking index.html.";
  });
}
