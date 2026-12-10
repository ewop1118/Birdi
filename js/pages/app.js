/* Birdi · pages/app.js
   Screens and interactions: team setup, subject picker, menu, the game (typing, suggestion list,
   one-press submit, audible, play clock), results, profile and trophy case.
   Drawing lives in components/stage.js. */
{
  const $ = (s) => document.querySelector(s);
  const S = B.store, esc = B.esc, T = B.time;
  const SPORTS = B.SPORTS, IDS = B.SPORT_IDS;

  const COLORS = ["#d23a2a", "#ec6a12", "#f2c14e", "#2f9e44", "#0f6b4f", "#118a8a", "#2d5bd1", "#1b2a6b", "#6b3fc4", "#9b1d4a", "#f4f4f4", "#23262b"];
  const CELEBS = { spike: "Spike", backflip: "Backflip", dance: "Dance", leap: "Stands leap" };
  const DEFAULT_TEAM = { team: "Hawks", city: "Riverside", c1: "#d23a2a", c2: "#f2c14e", celeb: "spike", skin: "#E0A579" };
  // Landing-page sport cards: each sport's colour, one-line scoring summary, ball sprite and card animation.
  const LOOK = {
    football: { col: "#ff5b3a", tag: "Rarer answers gain more yards", ball: "football" },
    basketball: { col: "#ff9f1c", tag: "Common 1 pt · Rare from downtown", ball: "basketball" },
    baseball: { col: "#3fa7ff", tag: "Common single · Rare home run", ball: "baseball" },
    soccer: { col: "#3ddc84", tag: "Common pass · Rare screamer", ball: "soccer" },
    golf: { col: "#c07bff", tag: "Rarer answers hit farther", ball: "golfball" },
  };
  const ballURL = (id) => B.stage.sprURL(LOOK[id].ball, {}, id === "golf" ? 4 : id === "baseball" ? 5 : 4);
  const SQ = { broad: "🟩", medium: "🟨", niche: "🟪", legend: "🌟", inc: "⬛" };

  let TEAM = S.get("team", null);
  let mode = S.get("mode", "daily") === "practice" ? "practice" : "daily";
  let set = S.get("set", "");   // question set: "general" or a class id
  let sport = SPORTS[location.hash.slice(1)] ? location.hash.slice(1) : S.get("sport", "football");
  if (!SPORTS[sport]) sport = "football";
  const PC_SECS = 20;
  const sysReduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const opt = { playClock: S.get("playClock", true), reduce: S.get("reduceMotion", false), suggest: S.get("suggest", true), crt: S.get("crt", !sysReduce) };
  let pending = null;   // what a first-time player tapped (e.g. Play today's daily) before making a team / picking a subject

  let navId = 0;   // bumps when the player leaves a game, so a play that is still animating stops there
  let G = null, busy = false, t0 = null, pcLeft = PC_SECS, pcTimer = 0, sugT = 0, current = "";
  let sug = [], sugActive = -1;
  const team = () => TEAM || DEFAULT_TEAM;
  // Today's finished dailies for one set, keyed by sport. Stored as days[date]["<set>:<sport>"].
  const todays = (st = set) => {
    const d = S.get("days", {})[T.dateKey()] || {}, out = {};
    for (const [k, v] of Object.entries(d)) if (k.startsWith(st + ":")) out[k.slice(st.length + 1)] = v;
    return out;
  };
  const setName = (id = set) => (B.data.info(id) || {}).name || "General Knowledge";
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
  }

  /* ---------- Screens ---------- */
  function show(id) {
    for (const s of document.querySelectorAll(".screen")) s.hidden = s.id !== id;
    current = id;
    if (id !== "scrHome") B.hero.stop();
    window.scrollTo(0, 0);
  }
  function toast(html, cls = "") {
    const d = document.createElement("div");
    d.className = "toast px " + cls;
    d.innerHTML = html;
    $("#toasts").appendChild(d);
    setTimeout(() => d.classList.add("out"), 3600);
    setTimeout(() => d.remove(), 4000);
  }
  const iconFor = (sp) => B.stage.sprURL(sp === "golf" ? "flag" : SPORTS[sp].icon, {}, sp === "golf" ? 3 : 5);
  const trophyURL = (tier, locked) => B.stage.sprURL("trophy", { y: locked ? "#5b5f6e" : { gold: "#ffd84a", silver: "#d9dde6", bronze: "#d08a4a" }[tier], w: locked ? "#7a7f90" : "#ffffff" }, 4);

  /* ---------- Landing page / home ---------- */
  // Best result per sport, compared by each sport's rank (higher is better, golf included).
  const bests = () => S.get("bests", {});
  function saveBest(g) {
    const all = bests(), r = g.result, cur = all[g.sport];
    if (!cur || r.rank > cur.rank) { all[g.sport] = { score: r.score, unit: r.unit, rank: r.rank }; S.set("bests", all); }
  }
  function renderHome() {
    const t = team(), st = B.badges.streaks(), stats = B.badges.getStats();
    const ready = !!TEAM && B.data.loaded(set);
    const day = ready ? todays() : {}, done = Object.keys(day).length;
    const info = B.data.info(set);
    $("#greet").textContent = TEAM ? `Welcome back, ${t.city} ${t.team}!` : "The study sports arcade";
    $("#greetSub").textContent = !TEAM
      ? "Five sports. Daily challenges. The rarer your answer, the bigger the play."
      : ready ? `${done} of 5 ${setName()} dailies done today` : "Pick a playbook to get started.";
    const next = IDS.find((id) => !day[id]);
    $("#playDailyTxt").textContent = ready && !next ? "Dailies done · Practice" : "Play today's daily";
    // Stats board for returning players
    const bs = bests(), played = stats.games > 0;
    $("#homeStats").hidden = !played;
    if (played) {
      const best = IDS.filter((id) => bs[id]).map((id) => `${SPORTS[id].name.slice(0, 4)} ${bs[id].score}`)[0];
      const cells = [["Streak", `${st.streak}`], ["Best streak", `${st.longest}`], ["Games", `${stats.games}`], ["Wins", `${stats.wins}`], ["Today", `${done}/5`]];
      if (best) cells.push(["Best", best]);
      $("#homeStats").innerHTML = cells.map(([l, v]) => `<div class="lb"><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");
    }
    $("#subjCat").textContent = !info ? "Playbook" : info.id === "general" ? "Playbook · Trivia" : `Playbook · ${info.category}`;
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
    $("#sportCards").innerHTML = IDS.map((id) => {
      const sp = SPORTS[id], L = LOOK[id], r = day[id], locked = mode === "daily" && r, b = bs[id];
      const status = locked
        ? `<span class="st done">${esc(r.score)} ${esc(r.unit)}${r.win ? " ✓" : ""}</span><span class="st cdwrap">Next <span class="cd">${T.fmtCountdown(T.msToMidnight())}</span></span>`
        : `<span class="st go">${mode === "daily" ? "Play today's" : "Play"}</span>`;
      const prop = id === "golf" ? `<img class="prop" src="${iconFor("golf")}" alt="">` : id === "basketball" ? '<i class="prop hoop"></i>' : "";
      return `<button type="button" class="scard px${locked ? " locked" : ""}${id === sport ? " last" : ""}" data-sport="${id}" style="--sc:${L.col}">
        <span class="sc-art a-${id}" aria-hidden="true"><img class="ball" src="${ballURL(id)}" alt="">${prop}</span>
        <b>${sp.name}</b><span class="sc-tag">${esc(L.tag)}</span>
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
      if (!sp) { md = "practice"; sp = sport; toast("All five dailies done today. Here's a practice game!"); }
    }
    mode = md; S.set("mode", md);
    startGame(sp || sport, md);
  }
  function setMode(md) {
    if (md === mode) return;
    mode = md; S.set("mode", md);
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
    return n ? `${n}/5 today` : "";
  };
  function pickSubject(canCancel) {
    stopPlayClock();
    $("#subCancel").hidden = false;
    $("#subCancel").textContent = "Back to home";
    $("#subMsg").textContent = "";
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
      return;
    }
    set = id; S.set("set", id);
    B.sfx.unlock(); B.sfx.play("whistle");
    toast(`Playbook: <b>${esc(setName(id))}</b>`);
    const p = pending; pending = null;
    if (p) play(p.md, p.sp); else goMenu();
    if (!S.get("seenHelp", false)) openHelp();
  }
  $("#scrSubject").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.pick === "general") chooseSet(B.data.config.general.id);
    else if (b.dataset.pick === "school") subStep(2);
    else if (b.dataset.cat) subStep(3, b.dataset.cat);
    else if (b.dataset.set) chooseSet(b.dataset.set);
    else if (b.dataset.back) subStep(Number(b.dataset.back));
    else if (b.id === "subCancel") goMenu();
  });

  /* ---------- Team setup ---------- */
  let draft = null;
  function renderSetup(editing) {
    draft = { ...team() };
    $("#setupTitle").textContent = editing ? "Edit your team" : "Build your team";
    $("#setupLead").textContent = editing ? "Changes show up on the field, scoreboard and end zones right away." : "Pick a name, colors and a touchdown celebration. You can change these any time.";
    $("#setupCancel").hidden = !editing;
    $("#fTeam").value = TEAM ? draft.team : "";
    $("#fCity").value = TEAM ? draft.city : "";
    const sw = (id, list, key, label) => {
      $(id).innerHTML = list.map((c, i) => `<label class="sw" style="--sw:${c}"><input type="radio" name="${key}" value="${key === "skin" ? i : c}" ${String(draft[key]) === String(key === "skin" ? i : c) ? "checked" : ""}><span></span><b class="sr">${label} ${i + 1}</b></label>`).join("");
    };
    sw("#fC1", COLORS, "c1", "Main color");
    sw("#fC2", COLORS, "c2", "Trim color");
    const cur = B.skinHex(draft.skin).toLowerCase();
    $("#fSkin").innerHTML = B.SKIN_TONES.map((k) => `<label class="sk ${k.kind}" style="--sk:${k.hex}"><input type="radio" name="skin" value="${k.hex}" aria-label="${esc(k.name)}" ${k.hex.toLowerCase() === cur ? "checked" : ""}><span></span></label>`).join("");
    $("#fCeleb").innerHTML = Object.entries(CELEBS).map(([k, n]) => `<label class="ch"><input type="radio" name="celeb" value="${k}" ${draft.celeb === k ? "checked" : ""}><span>${n}</span></label>`).join("");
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
  const liveKey = (sp, st = set) => `live3:${st}:${sp}`;
  function startGame(sp, md) {
    if (!B.data.loaded(set)) return pickSubject(false);
    sport = sp; mode = md;
    S.set("sport", sp); S.set("mode", md);
    if (location.hash !== "#" + sp) history.replaceState(null, "", "#" + sp);
    if (md === "daily") {
      const r = todays()[sp];
      if (r) {
        if (r.game) return showResults(new B.Game({ sport: sp, mode: "daily", set, saved: r.game }), [], true);
        return toast(`You've played today's ${setName()} ${SPORTS[sp].name.toLowerCase()} daily. Next one in ${T.fmtCountdown(T.msToMidnight())}.`);
      }
    }
    const live = md === "daily" ? S.get(liveKey(sp), null) : null;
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
  }
  function renderBoard() {
    $("#cells").innerHTML = G.sp.board(G.s).map(([l, v, w]) => `<div class="cell${w ? " wide" : ""}"><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");
  }
  const ruleHTML = (r) => esc(r).replace("Common", '<b class="t-broad">Common</b>').replace("Solid", '<b class="t-medium">Solid</b>').replace("Rare", '<b class="t-niche">Rare</b>').replace("Legendary", '<b class="t-legend">Legendary</b>');
  function renderPrompt() {
    const p = G.prompt;
    $("#pSubject").textContent = p.set === "general" ? `Trivia · ${p.subject}` : `${p.subject}${p.topic ? " · " + p.topic : ""}`;
    $("#pNum").textContent = `Play ${G.plays.length + 1}`;
    $("#pText").textContent = p.prompt;
    $("#pRule").innerHTML = ruleHTML(G.sp.rule);
    const ab = $("#audibleBtn");
    ab.disabled = G.audible;
    ab.textContent = G.audible ? "Audible used" : "Audible (1)";
    const card = $("#promptCard");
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

  // Big play clock under the scoreboard: a 20-second countdown with a draining bar that goes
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
      if (busy || document.hidden || !$("#settings").hidden || !$("#help").hidden || current !== "scrGame") return;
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
  function submit(text) {
    const at = Date.now();
    if (busy || !G || G.over || lockedPid === G.pid) return;
    if (expired && performance.now() - expired > B.CONFIG.graceMs) return;
    const raw = String(text != null ? text : $("#ans").value).trim();
    if (!raw) { wiggle(); msg("Type an answer first.", "warn"); return; }
    lockedPid = G.pid;
    B.sfx.unlock();
    lockedIn();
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
    const c = S.get("counts", {});
    const q = c[p.id] || (c[p.id] = { plays: 0, given: {} });
    q.plays++;
    if (a) q.given[a.name] = (q.given[a.name] || 0) + 1;
    S.set("counts", c);
    if (a || raw === "(no answer)") return;
    const log = S.get("misses", []);
    log.push({ id: p.id, prompt: p.prompt, set: p.set, typed: raw, date: new Date().toISOString(), clock: how === "clock" || undefined });
    S.set("misses", log.slice(-B.CONFIG.missLogMax));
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
    const { r, play, prev } = G.submit(a, raw, how);
    logAnswer(prompt, raw, a, how);
    if (G.sport === "baseball" && r.banner === "GRAND SLAM") play.slam = true;
    if (G.over) { syncClock(); t0 = null; G.result.time = Math.round(G.elapsed); }
    setTimeout(() => B.sfx.play(a ? play.tier : "miss"), 140);
    const note = a && B.data.norm(raw) !== B.data.norm(a.name) ? ` <span class="muted">(you typed ${esc(raw)})</span>` : "";
    if (a) msg(`<b>${esc(a.name)}</b>${note} · <span class="t-${play.tier}">${B.TIER[play.tier]}</span> · ${play.pts} pts · ${esc(r.gain)}. ${esc(r.msg || "")}`, r.bad ? "bad" : "");
    else if (how === "clock") msg(`Delay! The play clock ran out. ${esc(r.msg)}`, "bad");
    else msg(`<b>${esc(raw)}</b> doesn't fit “${esc(prompt.prompt)}” ${esc(r.msg)}`, "bad");
    renderLog();
    if (a) fx(play.tier, play.pts);
    await B.stage.play(prev, G.s, a ? play.tier : null, r);
    if (nav !== navId) { if (G.over) finishGame(nav); return; }
    renderBoard();
    if (G.over) return finishGame(nav);
    if (G.mode === "daily") S.set(liveKey(G.sport, G.set), G.snapshot());
    renderPrompt();
    busy = false; lockedPid = null;
    setInput(true);
    resetPlayClock();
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
      const days = S.get("days", {}), k = g.date;
      days[k] = { ...(days[k] || {}), [`${g.set}:${g.sport}`]: { score: g.result.score, unit: g.result.unit, win: g.result.win, title: g.result.title, time: g.result.time, game: g.snapshot() } };
      S.set("days", days);
      S.del(liveKey(g.sport, g.set));
    }
    const fresh = B.badges.record(g);
    saveBest(g);
    if (g.result.win) $("#board").classList.add("flash");
    if (nav !== navId) { busy = false; return; }
    await wait(B.stage.reduced ? 300 : 1100);
    if (nav !== navId) { busy = false; return; }
    busy = false;
    showResults(g, fresh);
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
    $("#rTime").textContent = `${r.plays ?? g.plays.length} plays · time ${T.fmtTime(r.time)}${g.audible ? " · audible used" : ""}`;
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
    $("#shareBtn").dataset.text = `Birdi ${sp.emoji} ${setName(g.set)} ${sp.name} · ${g.mode === "daily" ? "Daily " + g.date : "Practice"}\n${r.title} ${r.score} ${r.unit} · ${g.plays.length} plays · ${T.fmtTime(r.time)}\n${g.plays.map((p) => SQ[p.tier]).join("")}${fc ? `\nBetter than ${fc.pct}% of players` : ""}`;
    $("#shareBtn").textContent = navigator.share ? "Share result" : "Copy result";
    $("#shareText").textContent = $("#shareBtn").dataset.text;
    const next = IDS.find((id) => !todays(g.set)[id]);
    const again = $("#againBtn");
    if (g.mode === "daily") { again.textContent = next ? `Next: ${SPORTS[next].name}` : "Practice mode"; again.dataset.go = next ? `daily:${next}` : `practice:${g.sport}`; }
    else { again.textContent = "Play again"; again.dataset.go = `practice:${g.sport}`; }
    $("#rCountdown").hidden = g.mode !== "daily";
    $("#rCountdown").innerHTML = `Next daily in <span class="cd">${T.fmtCountdown(T.msToMidnight())}</span>`;
    stopPlayClock();
    show("scrResults");
    if (r.win && !revisit) B.stage.cheer(800);
    fresh.forEach((b, i) => setTimeout(() => { toast(`<img src="${trophyURL(b.tier)}" alt="" width="28" height="28"><span><b>Trophy unlocked</b> ${esc(b.name)}</span>`, "gold"); B.sfx.play("badge"); }, 400 + i * 700));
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
    const rows = [
      ["Games played", s.games], ["Wins", s.wins], ["Touchdowns", s.tds],
      ["Rare-answer rate", total ? `${Math.round((rare / total) * 100)}%` : "—"],
      ["Best subject", B.badges.bestSubject(s) || "Play more to find out"],
      ["Current subject", setName()],
      ["Current streak", `${st.streak} day${st.streak === 1 ? "" : "s"}`], ["Longest streak", `${st.longest} day${st.longest === 1 ? "" : "s"}`],
      ["Trophies", `${got} of ${B.badges.list.length}`],
    ];
    $("#prStats").innerHTML = rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("");
    show("scrProfile");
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

  /* ---------- Overlays ---------- */
  let lastFocus = null;
  function openOverlay(id) { lastFocus = document.activeElement; $(id).hidden = false; const b = $(id).querySelector("select, .btn"); if (b) b.focus(); }
  function closeOverlay(id) { $(id).hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }
  function openHelp() {
    const sp = SPORTS[sport];
    $("#helpSport").textContent = `${sp.name} rules`;
    $("#helpRules").innerHTML = sp.rules.map((r) => `<li>${esc(r)}</li>`).join("");
    openOverlay("#help");
  }
  function soundUI() {
    $("#muteBtn").setAttribute("aria-pressed", String(B.sfx.muted));
    $("#muteTl").textContent = B.sfx.muted ? "Sound off" : "Sound on";
    $("#muteIc").textContent = B.sfx.muted ? "✕" : "♫";
    $("#optSound").checked = !B.sfx.muted;
  }

  /* ---------- Events ---------- */
  // The BIRDI logo always goes home, even in the middle of a play. An unfinished daily is saved.
  function goHome() {
    if (current === "scrGame" && G && G.mode === "daily" && !G.over) { syncClock(); S.set(liveKey(G.sport, G.set), G.snapshot()); }
    navId++; busy = false; stopPlayClock();
    for (const id of ["#settings", "#help"]) if (!$(id).hidden) closeOverlay(id);
    if (B.data.config) goMenu();
    else location.reload();
  }
  $("#homeBtn").addEventListener("click", goHome);
  $("#menuBtn").addEventListener("click", goMenu);
  $("#quitBtn").addEventListener("click", () => {
    if (G && G.mode === "daily" && !G.over) toast("Daily saved. Pick it up any time today.");
    goHome();
  });
  for (const id of ["#profileBtn", "#profileBtn2"]) $(id).addEventListener("click", () => { if (!busy) renderProfile(); });
  for (const id of ["#trophyBtn", "#trophyBtn2", "#prTrophies"]) $(id).addEventListener("click", () => { if (!busy) renderTrophies(); });
  $("#prBack").addEventListener("click", goMenu);
  $("#trBack").addEventListener("click", goMenu);

  /* ---------- Answer log (Settings → Answer log, or open the site with #admin) ----------
     Wrong answers from this device, a CSV download, and an export of answer counts in the
     data/answer-stats.json format (merge several with tools/merge-stats.js). */
  function renderAdmin() {
    const log = S.get("misses", []).slice().reverse();
    const counts = S.get("counts", {});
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
    const rows = [["date", "question_id", "set", "prompt", "typed", "clock"], ...S.get("misses", []).map((m) => [m.date, m.id, m.set, m.prompt, m.typed, m.clock ? "yes" : ""])];
    download(`birdi-wrong-answers-${T.dateKey()}.csv`, rows.map((r) => r.map(csvCell).join(",")).join("\n"), "text/csv");
  });
  $("#admCounts").addEventListener("click", () => {
    download(`birdi-answer-counts-${T.dateKey()}.json`, JSON.stringify({ questions: S.get("counts", {}) }, null, 1), "application/json");
  });
  $("#admClear").addEventListener("click", () => {
    if (!confirm("Clear the wrong-answer log on this device? Answer counts are kept.")) return;
    S.set("misses", []); renderAdmin();
  });
  $("#admBack").addEventListener("click", () => { if (location.hash === "#admin") history.replaceState(null, "", location.pathname); goMenu(); });
  $("#setLog").addEventListener("click", () => { closeOverlay("#settings"); if (!busy) renderAdmin(); });
  $("#editTeamBtn").addEventListener("click", () => renderSetup(true));
  $("#howBtn").addEventListener("click", openHelp);
  $("#helpClose").addEventListener("click", () => { closeOverlay("#help"); S.set("seenHelp", true); });
  $("#modeLever").addEventListener("click", () => setMode(mode === "daily" ? "practice" : "daily"));
  $("#lvDaily").addEventListener("click", () => setMode("daily"));
  $("#lvPractice").addEventListener("click", () => setMode("practice"));
  $("#playDaily").addEventListener("click", () => play("daily"));
  $("#playPractice").addEventListener("click", () => play("practice", sport));
  $("#newSubjBtn").addEventListener("click", () => pickSubject(true));
  $("#changeSubj").addEventListener("click", () => pickSubject(true));
  $("#sportCards").addEventListener("click", (e) => { const b = e.target.closest("[data-sport]"); if (b) play(mode, b.dataset.sport); });
  // Hovering or focusing a sport card shows that sport's stadium in the hero
  for (const ev of ["pointerover", "focusin"]) $("#sportCards").addEventListener(ev, (e) => { const b = e.target.closest("[data-sport]"); if (b) B.hero.show(b.dataset.sport); });
  $("#againBtn").addEventListener("click", (e) => { const [m, sp] = (e.currentTarget.dataset.go || "practice:football").split(":"); mode = m; startGame(sp, m); });
  $("#shareBtn").addEventListener("click", async (e) => {
    const b = e.currentTarget;
    if (navigator.share) { try { await navigator.share({ text: b.dataset.text }); return; } catch (err) { if (err && err.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(b.dataset.text); b.textContent = "Copied!"; } catch (err) { b.textContent = "Copy blocked"; }
  });

  // Setup form
  $("#setupForm").addEventListener("input", () => { readDraft(); updatePreview(); });
  $("#setupForm").addEventListener("submit", (e) => {
    e.preventDefault();
    readDraft();
    const first = !TEAM;
    TEAM = draft;
    S.set("team", TEAM);
    applySkin();
    B.sfx.unlock(); B.sfx.play("badge");
    if (first) toast(`Welcome to the league, ${esc(TEAM.city)} ${esc(TEAM.team)}!`, "gold");
    if (!B.data.loaded(set)) pickSubject(false);
    else if (pending) { const p = pending; pending = null; play(p.md, p.sp); }
    else goMenu();
  });
  $("#setupCancel").addEventListener("click", goMenu);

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
  $("#settingsBtn").addEventListener("click", () => {
    $("#themeSel").value = B.themes.pref;
    $("#optClock").checked = opt.playClock;
    $("#optMotion").checked = opt.reduce;
    $("#optSuggest").checked = opt.suggest;
    $("#optCrt").checked = opt.crt;
    soundUI();
    openOverlay("#settings");
  });
  $("#setClose").addEventListener("click", () => closeOverlay("#settings"));
  $("#setEdit").addEventListener("click", () => { closeOverlay("#settings"); if (!busy) renderSetup(true); });
  $("#themeSel").innerHTML = Object.entries(B.themes.list).map(([id, t]) => `<option value="${id}">${t.name}</option>`).join("");
  $("#themeSel").addEventListener("change", (e) => {
    B.themes.pref = e.target.value;
    applySkin();
    if (G && current === "scrGame" && !busy) B.stage.setScene(G.sport, G.s, team(), B.themes.id());
    if (current === "scrHome") goMenu();
  });
  $("#optSound").addEventListener("change", (e) => { B.sfx.muted = !e.target.checked; soundUI(); if (!B.sfx.muted) B.sfx.play("broad"); });
  $("#optClock").addEventListener("change", (e) => {
    opt.playClock = e.target.checked; S.set("playClock", opt.playClock);
    if (G && current === "scrGame" && !busy && !G.over) { G.playClock = G.playClock || opt.playClock; resetPlayClock(); }
    else if (!opt.playClock) resetPlayClock();
  });
  $("#optSuggest").addEventListener("change", (e) => { opt.suggest = e.target.checked; S.set("suggest", opt.suggest); if (!opt.suggest) closeSug(); });
  $("#optCrt").addEventListener("change", (e) => { opt.crt = e.target.checked; S.set("crt", opt.crt); applySkin(); });
  $("#optMotion").addEventListener("change", (e) => { opt.reduce = e.target.checked; S.set("reduceMotion", opt.reduce); B.stage.setReducedMotion(opt.reduce); applySkin(); if (current === "scrHome") goMenu(); });
  $("#muteBtn").addEventListener("click", () => { B.sfx.muted = !B.sfx.muted; soundUI(); if (!B.sfx.muted) { B.sfx.unlock(); B.sfx.play("broad"); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") for (const id of ["#settings", "#help"]) if (!$(id).hidden) closeOverlay(id); });
  for (const id of ["#settings", "#help"]) $(id).addEventListener("click", (e) => { if (e.target.id === id.slice(1)) closeOverlay(id); });

  // Countdowns to the next daily
  setInterval(() => {
    const left = T.msToMidnight();
    for (const el of document.querySelectorAll(".cd")) el.textContent = T.fmtCountdown(left);
    if (left < 1000 && current === "scrHome") setTimeout(renderHome, 1500);
  }, 1000);

  /* ---------- Boot ---------- */
  B.stage.init($("#field"));
  if (opt.reduce) B.stage.setReducedMotion(true);
  $("#trophyIc").src = trophyURL("gold");
  B.hero.init($("#heroBg"), (id) => { $("#nowShow").textContent = `Now showing: ${SPORTS[id].name}`; for (const c of document.querySelectorAll(".scard")) c.classList.toggle("lit", c.dataset.sport === id); });
  const BALL_H = { football: 18, basketball: 24, baseball: 18, soccer: 22, golf: 10 };
  $("#heroBalls").innerHTML = IDS.map((id, i) => `<img src="${ballURL(id)}" alt="" style="--i:${i};--h:${BALL_H[id]}px">`).join("");
  $("#howI1").src = B.stage.sprURL("kbd", {}, 4);
  $("#howI2").src = B.stage.sprURL("target", {}, 4);
  $("#howI3").src = B.stage.sprURL("star", {}, 4);
  applySkin(); soundUI();
  Promise.all([B.data.loadConfig(), B.data.loadStats()]).then(async () => {
    if (!B.data.info(set)) set = "";
    if (set) { try { await B.data.loadSet(set); } catch (e) { /* the home screen offers Pick */ } }
    if (location.hash === "#admin") renderAdmin(); else goMenu();
  }).catch(() => {
    show("scrHome");
    $("#greet").textContent = "Couldn't load the questions.";
    $("#greetSub").textContent = "Open Birdi from a web server (GitHub Pages, or python3 -m http.server), not by double-clicking index.html.";
  });
}
