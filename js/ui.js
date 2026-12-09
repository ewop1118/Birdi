/* Birdi · ui.js
   Screens and interactions: menu, team setup, the game (typing, suggestion chip, hold-to-snap,
   audible, play clock), results, profile and trophy case. Drawing lives in render.js. */
{
  const $ = (s) => document.querySelector(s);
  const S = B.store, esc = B.esc, T = B.time;
  const SPORTS = B.SPORTS, IDS = B.SPORT_IDS;

  const COLORS = ["#d23a2a", "#ec6a12", "#f2c14e", "#2f9e44", "#0f6b4f", "#118a8a", "#2d5bd1", "#1b2a6b", "#6b3fc4", "#9b1d4a", "#f4f4f4", "#23262b"];
  const MASCOTS = { bird: "Bird", bear: "Bear", fox: "Fox", bot: "Robot" };
  const CELEBS = { spike: "Spike", backflip: "Backflip", dance: "Dance", leap: "Stands leap" };
  const DEFAULT_TEAM = { team: "Hawks", city: "Riverside", c1: "#d23a2a", c2: "#f2c14e", mascot: "bird", celeb: "spike", skin: 1 };
  const SQ = { broad: "🟩", medium: "🟨", niche: "🟪", inc: "⬛" };
  const HOLD_MS = 380;

  let TEAM = S.get("team", null);
  let mode = S.get("mode", "daily") === "practice" ? "practice" : "daily";
  let area = S.get("area", "");
  let sport = SPORTS[location.hash.slice(1)] ? location.hash.slice(1) : S.get("sport", "football");
  if (!SPORTS[sport]) sport = "football";
  const opt = { playClock: S.get("playClock", false), reduce: S.get("reduceMotion", false) };

  let G = null, busy = false, chip = null, chipShownFor = "", t0 = null, pcLeft = 20, pcTimer = 0, liveT = 0, current = "";
  const team = () => TEAM || DEFAULT_TEAM;
  const todays = () => S.get("days", {})[T.dateKey()] || {};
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
    const m = B.stage.sprURL("m_" + t.mascot, B.stage.mascotPal(), 4);
    $("#brandMascot").src = m; $("#sbMascot").src = m;
    $("#sbTeam").textContent = t.team.toUpperCase();
    document.body.classList.toggle("rm", B.stage.reduced);
  }

  /* ---------- Screens ---------- */
  function show(id) {
    for (const s of document.querySelectorAll(".screen")) s.hidden = s.id !== id;
    current = id;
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

  /* ---------- Menu ---------- */
  function renderMenu() {
    const t = team(), st = B.badges.streaks(), done = Object.keys(todays()).length;
    $("#greet").textContent = TEAM ? `Welcome back, ${t.city} ${t.team}!` : "Welcome to Birdi!";
    $("#greetSub").textContent = `${done} of 5 dailies done today · streak ${st.streak} day${st.streak === 1 ? "" : "s"} · best ${st.longest}`;
    $("#mDaily").setAttribute("aria-pressed", mode === "daily");
    $("#mPractice").setAttribute("aria-pressed", mode === "practice");
    $("#modeHint").textContent = mode === "daily" ? "Today's prompts are the same for everyone. One game per sport." : "Unlimited games with random prompts. Pick a subject or play them all.";
    const areas = $("#areas");
    areas.hidden = mode !== "practice";
    areas.innerHTML = ["", ...B.data.areas()].map((a) => `<button type="button" class="pill" data-area="${esc(a)}" aria-pressed="${a === area}">${a ? esc(a) : "All subjects"}</button>`).join("");
    const day = todays();
    $("#sportCards").innerHTML = IDS.map((id) => {
      const sp = SPORTS[id], r = day[id], locked = mode === "daily" && r;
      const status = locked
        ? `<span class="st done">${esc(r.score)} ${esc(r.unit)} ${r.win ? "✓" : ""}</span><span class="st cdwrap">Next in <span class="cd">${T.fmtCountdown(T.msToMidnight())}</span></span>`
        : `<span class="st go">${mode === "daily" ? "Play today's" : "Play"}</span>`;
      return `<button type="button" class="scard px${locked ? " locked" : ""}${id === sport ? " last" : ""}" data-sport="${id}"><img src="${iconFor(id)}" alt=""><b>${sp.name}</b>${status}</button>`;
    }).join("");
  }
  function goMenu() {
    stopPlayClock();
    applySkin();
    renderMenu();
    show("scrMenu");
  }

  /* ---------- Team setup ---------- */
  let draft = null;
  function renderSetup(editing) {
    draft = { ...team() };
    $("#setupTitle").textContent = editing ? "Edit your team" : "Build your team";
    $("#setupLead").textContent = editing ? "Changes show up on the field, scoreboard and end zones right away." : "Pick a name, colors, a mascot and a touchdown celebration. You can change these any time.";
    $("#setupCancel").hidden = !editing;
    $("#fTeam").value = TEAM ? draft.team : "";
    $("#fCity").value = TEAM ? draft.city : "";
    const sw = (id, list, key, label) => {
      $(id).innerHTML = list.map((c, i) => `<label class="sw" style="--sw:${c}"><input type="radio" name="${key}" value="${key === "skin" ? i : c}" ${String(draft[key]) === String(key === "skin" ? i : c) ? "checked" : ""}><span></span><b class="sr">${label} ${i + 1}</b></label>`).join("");
    };
    sw("#fC1", COLORS, "c1", "Main color");
    sw("#fC2", COLORS, "c2", "Trim color");
    sw("#fSkin", B.stage.SKINS, "skin", "Skin tone");
    $("#fMascot").innerHTML = Object.entries(MASCOTS).map(([k, n]) => `<label class="ch"><input type="radio" name="mascot" value="${k}" ${draft.mascot === k ? "checked" : ""}><span><img data-m="${k}" alt="" width="48" height="48">${n}</span></label>`).join("");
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
      skin: Number(v("skin") ?? draft.skin), mascot: v("mascot") || draft.mascot, celeb: v("celeb") || draft.celeb,
    };
  }
  function updatePreview() {
    B.stage.setTeam(draft);
    $("#pvZone").style.background = draft.c1;
    $("#pvTeam").style.color = draft.c2;
    $("#pvTeam").textContent = (draft.team || "Hawks").toUpperCase();
    $("#pvPlayer").src = B.stage.sprURL("stand", B.stage.playerPal("me"), 6);
    $("#pvMascot").src = B.stage.sprURL("m_" + draft.mascot, B.stage.mascotPal(), 6);
    for (const img of document.querySelectorAll("#fMascot img")) img.src = B.stage.sprURL("m_" + img.dataset.m, B.stage.mascotPal(), 3);
    $("#pvCap").textContent = `${draft.city || "Riverside"} ${draft.team || "Hawks"} · celebrates with a ${CELEBS[draft.celeb].toLowerCase()}`;
  }

  /* ---------- Game ---------- */
  function startGame(sp, md) {
    sport = sp; mode = md;
    S.set("sport", sp); S.set("mode", md);
    if (location.hash !== "#" + sp) history.replaceState(null, "", "#" + sp);
    if (md === "daily") {
      const r = todays()[sp];
      if (r) {
        if (r.game) return showResults(new B.Game({ sport: sp, mode: "daily", saved: r.game }), [], true);
        return toast(`You've played today's ${SPORTS[sp].name.toLowerCase()} daily. Next one in ${T.fmtCountdown(T.msToMidnight())}.`);
      }
    }
    const live = md === "daily" ? S.get("live2:" + sp, null) : null;
    G = new B.Game({ sport: sp, mode: md, area: md === "practice" ? area : "", saved: live && live.date === T.dateKey() ? live : null });
    G.playClock = opt.playClock;
    t0 = null; busy = false;
    applySkin();
    B.stage.setScene(sp, G.s, team(), B.themes.id());
    $("#board").classList.remove("flash");
    show("scrGame");
    renderBoard(); renderPrompt(); renderLog();
    msg(G.plays.length ? "Game restored. Keep going!" : `${SPORTS[sp].name}: type your answer, then hold Snap.`);
    setInput(true);
    resetPlayClock();
  }
  function renderBoard() {
    $("#cells").innerHTML = G.sp.board(G.s).map(([l, v, w]) => `<div class="cell${w ? " wide" : ""}"><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");
  }
  const ruleHTML = (r) => esc(r).replace(/^Broad/, '<b class="t-broad">Broad</b>').replace("Medium", '<b class="t-medium">Medium</b>').replace("Niche", '<b class="t-niche">Niche</b>');
  function renderPrompt() {
    const p = G.prompt;
    $("#pSubject").textContent = `${p.area} · ${p.subject}`;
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
  function syncClock() { if (G && t0) { G.elapsed = clockNow(); t0 = Date.now(); } }
  setInterval(() => { if (G && current === "scrGame") $("#gameClock").textContent = T.fmtTime(clockNow()); }, 250);

  // Optional 20-second play clock. Running out counts as a miss.
  function resetPlayClock() {
    clearInterval(pcTimer);
    const cell = $("#playClockCell");
    cell.hidden = !opt.playClock;
    cell.classList.remove("low");
    if (!opt.playClock || !G || G.over) return;
    pcLeft = 20;
    $("#playClock").textContent = pcLeft;
    pcTimer = setInterval(() => {
      if (busy || document.hidden || !$("#settings").hidden || !$("#help").hidden || current !== "scrGame") return;
      pcLeft--;
      $("#playClock").textContent = Math.max(0, pcLeft);
      if (pcLeft <= 5 && pcLeft > 0) { B.sfx.play(pcLeft <= 2 ? "tock" : "tick"); cell.classList.add("low"); }
      if (pcLeft <= 0) { clearInterval(pcTimer); B.sfx.play("buzzer"); doPlay(null, $("#ans").value.trim() || "(no answer)", "clock"); }
    }, 1000);
  }
  function stopPlayClock() { clearInterval(pcTimer); }

  // Live "Did you mean…?" chip while typing.
  function liveCheck() {
    if (!G || G.over) return;
    const raw = $("#ans").value.trim();
    if (raw.length < 3) return hideChip();
    const m = B.data.match(G.prompt, raw);
    if (m.kind === "suggest" || m.kind === "auto") {
      showChip(m.a);
      if (chipShownFor !== m.a.name) { wiggle(); chipShownFor = m.a.name; }
    } else hideChip();
  }
  function showChip(a) { chip = a; const c = $("#sugChip"); c.textContent = `Did you mean ${a.name}?`; c.hidden = false; }
  function hideChip() { chip = null; chipShownFor = ""; $("#sugChip").hidden = true; }
  function acceptChip(andPlay) {
    if (!chip) return;
    const a = chip;
    $("#ans").value = a.name;
    hideChip();
    if (andPlay) doPlay(a, a.name, "chip");
    else $("#ans").focus();
  }

  function snap() {
    if (busy || !G || G.over) return;
    const raw = $("#ans").value.trim();
    if (!raw) { wiggle(); msg("Type an answer first.", "warn"); return; }
    B.sfx.unlock();
    const m = B.data.match(G.prompt, raw);
    if (m.kind === "exact") return doPlay(m.a, raw, "typed");
    if (m.kind === "auto") return doPlay(m.a, raw, "auto");
    if (m.kind === "suggest") {
      showChip(m.a); wiggle();
      msg(`Not sure about <b>${esc(raw)}</b>. Did you mean <b>${esc(m.a.name)}</b>? Tap the chip or press Enter.`, "warn");
      return;
    }
    doPlay(null, raw, "typed");
  }

  async function doPlay(a, raw, how) {
    if (busy || !G || G.over) return;
    busy = true;
    stopPlayClock(); setInput(false); hideChip();
    $("#ans").value = "";
    B.sfx.play("snap");
    if (!t0 && !G.elapsed) t0 = Date.now();
    syncClock();
    const prompt = G.prompt;
    const { r, play, prev } = G.submit(a, raw, how);
    if (G.sport === "baseball" && r.banner === "GRAND SLAM") play.slam = true;
    if (G.over) { syncClock(); t0 = null; G.result.time = Math.round(G.elapsed); }
    setTimeout(() => B.sfx.play(a ? a.tier : "miss"), 140);
    const note = how === "auto" ? `Auto-corrected to <b>${esc(a.name)}</b>. ` : "";
    if (a) msg(`${note}<b>${esc(a.name)}</b> · <span class="t-${a.tier}">${B.TIER[a.tier]}</span> · ${esc(r.gain)}. ${esc(r.msg || "")}`, r.bad ? "bad" : "");
    else if (how === "clock") msg(`Delay! The play clock ran out. ${esc(r.msg)}`, "bad");
    else msg(`<b>${esc(raw)}</b> doesn't fit “${esc(prompt.prompt)}” ${esc(r.msg)}`, "bad");
    renderLog();
    await B.stage.play(prev, G.s, a ? a.tier : null, r);
    renderBoard();
    if (G.over) return finishGame();
    if (G.mode === "daily") S.set("live2:" + G.sport, G.snapshot());
    renderPrompt();
    busy = false;
    setInput(true);
    resetPlayClock();
  }

  async function finishGame() {
    const g = G;
    g.result.time = Math.round(g.elapsed);
    if (g.mode === "daily") {
      const days = S.get("days", {}), k = g.date;
      days[k] = { ...(days[k] || {}), [g.sport]: { score: g.result.score, unit: g.result.unit, win: g.result.win, title: g.result.title, time: g.result.time, game: g.snapshot() } };
      S.set("days", days);
      S.del("live2:" + g.sport);
    }
    const fresh = B.badges.record(g);
    if (g.result.win) $("#board").classList.add("flash");
    await wait(B.stage.reduced ? 300 : 1100);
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
    $("#rEyebrow").textContent = `${t.city} ${t.team} · ${sp.name} · ${g.mode === "daily" ? "Daily " + g.date : "Practice"}`;
    $("#rTitle").textContent = r.title;
    $("#rSub").textContent = r.sub;
    $("#rScore").textContent = r.score;
    $("#rUnit").textContent = r.unit;
    $("#rTime").textContent = `${r.plays ?? g.plays.length} plays · time ${T.fmtTime(r.time)}${g.audible ? " · audible used" : ""}`;
    $("#rHead").classList.toggle("win", !!r.win);
    $("#rStats").innerHTML = r.stats.map(([l, v]) => `<div><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("");
    $("#rChart").innerHTML = chartHTML(g);
    const d = g.deepestCut();
    $("#rDeep").innerHTML = d
      ? `<p class="deep"><b class="t-${d.tier}">${esc(d.name)}</b></p><p class="muted">${B.TIER[d.tier]} answer to “${esc(d.prompt)}” (${esc(d.subject)})</p>`
      : '<p class="muted">No valid answers this time. The study list below has some to learn.</p>';
    $("#rBadges").innerHTML = fresh.length
      ? `<h3 class="h3">Trophies unlocked</h3><ul class="newb">${fresh.map((b) => `<li><img src="${trophyURL(b.tier)}" alt="" width="32" height="32"><span><b>${esc(b.name)}</b> ${esc(b.desc)}</span></li>`).join("")}</ul>`
      : "";
    $("#rStudy").innerHTML = g.plays.map((p) => {
      const miss = g.missedNiche(p);
      return `<li><p class="q">${esc(p.prompt)} <span class="chip">${esc(p.subject)}</span></p><p>You played <b class="t-${p.tier}">${esc(p.name || "no answer")}</b> <span class="muted">(${p.tier === "inc" ? "miss" : B.TIER[p.tier].toLowerCase()})</span></p>${miss.length ? `<p class="mn">Niche answers: <b>${miss.map(esc).join(" · ")}</b></p>` : ""}</li>`;
    }).join("");
    $("#shareBtn").dataset.text = `Birdi ${sp.emoji} ${sp.name} · ${g.mode === "daily" ? "Daily " + g.date : "Practice"}\n${r.title} ${r.score} ${r.unit} · ${g.plays.length} plays · ${T.fmtTime(r.time)}\n${g.plays.map((p) => SQ[p.tier]).join("")}`;
    $("#shareBtn").textContent = "Share result";
    const next = IDS.find((id) => !todays()[id]);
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

  /* ---------- Profile and trophies ---------- */
  function renderProfile() {
    const t = team(), s = B.badges.getStats(), st = B.badges.streaks();
    const total = s.ans.broad + s.ans.medium + s.ans.niche + s.ans.inc;
    const got = Object.keys(B.badges.unlocked()).length;
    $("#prMascot").src = B.stage.sprURL("m_" + t.mascot, B.stage.mascotPal(), 6);
    $("#prCity").textContent = t.city;
    $("#prTitle").textContent = t.team;
    $("#prC1").style.background = t.c1; $("#prC2").style.background = t.c2;
    $("#prCeleb").textContent = `${MASCOTS[t.mascot]} mascot · ${CELEBS[t.celeb]} celebration`;
    const rows = [
      ["Games played", s.games], ["Wins", s.wins], ["Touchdowns", s.tds],
      ["Niche-answer rate", total ? `${Math.round((s.ans.niche / total) * 100)}%` : "—"],
      ["Best subject", B.badges.bestSubject(s) || "Play more to find out"],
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
    $("#muteTl").textContent = B.sfx.muted ? "Muted" : "Sound on";
    $("#muteIc").textContent = B.sfx.muted ? "✕" : "♫";
    $("#optSound").checked = !B.sfx.muted;
  }

  /* ---------- Events ---------- */
  $("#homeBtn").addEventListener("click", () => { if (!busy) goMenu(); });
  $("#menuBtn").addEventListener("click", goMenu);
  $("#quitBtn").addEventListener("click", () => {
    if (busy) return;
    if (G && G.mode === "daily" && !G.over) { syncClock(); S.set("live2:" + G.sport, G.snapshot()); toast("Daily saved. Pick it up any time today."); }
    goMenu();
  });
  for (const id of ["#profileBtn", "#profileBtn2"]) $(id).addEventListener("click", () => { if (!busy) renderProfile(); });
  for (const id of ["#trophyBtn", "#trophyBtn2", "#prTrophies"]) $(id).addEventListener("click", () => { if (!busy) renderTrophies(); });
  $("#prBack").addEventListener("click", goMenu);
  $("#trBack").addEventListener("click", goMenu);
  $("#editTeamBtn").addEventListener("click", () => renderSetup(true));
  $("#howBtn").addEventListener("click", openHelp);
  $("#helpClose").addEventListener("click", () => { closeOverlay("#help"); S.set("seenHelp", true); });
  $("#mDaily").addEventListener("click", () => { mode = "daily"; S.set("mode", mode); renderMenu(); });
  $("#mPractice").addEventListener("click", () => { mode = "practice"; S.set("mode", mode); renderMenu(); });
  $("#areas").addEventListener("click", (e) => { const b = e.target.closest("[data-area]"); if (!b) return; area = b.dataset.area; S.set("area", area); renderMenu(); });
  $("#sportCards").addEventListener("click", (e) => { const b = e.target.closest("[data-sport]"); if (!b) return; B.sfx.unlock(); B.sfx.play("click"); startGame(b.dataset.sport, mode); });
  $("#againBtn").addEventListener("click", (e) => { const [m, sp] = (e.currentTarget.dataset.go || "practice:football").split(":"); mode = m; startGame(sp, m); });
  $("#shareBtn").addEventListener("click", async (e) => {
    const b = e.currentTarget;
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
    goMenu();
    if (first) { toast(`Welcome to the league, ${esc(TEAM.city)} ${esc(TEAM.team)}!`, "gold"); if (!S.get("seenHelp", false)) openHelp(); }
  });
  $("#setupCancel").addEventListener("click", goMenu);

  // Typing, chip, snap
  const ans = $("#ans");
  ans.addEventListener("input", () => {
    if (G && !G.over && !t0) t0 = Date.now();
    clearTimeout(liveT);
    liveT = setTimeout(liveCheck, 220);
  });
  ans.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && chip) { e.preventDefault(); acceptChip(false); }
    else if (e.key === "Enter") { e.preventDefault(); if (chip) acceptChip(true); else snap(); }
  });
  $("#playForm").addEventListener("submit", (e) => { e.preventDefault(); snap(); });
  $("#sugChip").addEventListener("click", () => acceptChip(false));
  $("#audibleBtn").addEventListener("click", () => {
    if (busy || !G || !G.useAudible()) return;
    B.sfx.play("whistle");
    B.stage.banner("AUDIBLE!", "#7fe0ff", 1000);
    renderPrompt(); hideChip();
    msg("Audible! New prompt, same down.", "warn");
    resetPlayClock();
    setInput(true);
  });
  // Hold-to-snap
  const snapBtn = $("#snapBtn");
  let holdStart = 0, holdRaf = 0;
  const holdLoop = (t) => {
    const p = Math.min(1, (t - holdStart) / HOLD_MS);
    snapBtn.style.setProperty("--p", p);
    if (p >= 1) return endHold(true);
    holdRaf = requestAnimationFrame(holdLoop);
  };
  function endHold(done) {
    if (!holdStart) return;
    cancelAnimationFrame(holdRaf);
    const held = performance.now() - holdStart;
    holdStart = 0;
    snapBtn.classList.remove("holding");
    snapBtn.style.setProperty("--p", 0);
    if (done) snap();
    else if (held > 60) msg("Keep holding to snap the ball!", "warn");
  }
  snapBtn.addEventListener("pointerdown", (e) => {
    if (busy || snapBtn.disabled) return;
    e.preventDefault(); // keep the keyboard open on phones
    B.sfx.unlock(); B.sfx.play("click");
    holdStart = performance.now();
    snapBtn.classList.add("holding");
    holdRaf = requestAnimationFrame(holdLoop);
  });
  for (const ev of ["pointerup", "pointerleave", "pointercancel"]) snapBtn.addEventListener(ev, () => endHold(false));
  snapBtn.addEventListener("click", (e) => { if (e.detail === 0) snap(); }); // keyboard activation
  snapBtn.addEventListener("contextmenu", (e) => e.preventDefault());

  // Settings
  $("#settingsBtn").addEventListener("click", () => {
    $("#themeSel").value = B.themes.pref;
    $("#optClock").checked = opt.playClock;
    $("#optMotion").checked = opt.reduce;
    soundUI();
    openOverlay("#settings");
  });
  $("#setClose").addEventListener("click", () => closeOverlay("#settings"));
  $("#setEdit").addEventListener("click", () => { closeOverlay("#settings"); if (!busy) renderSetup(true); });
  $("#themeSel").innerHTML = `<option value="auto">Auto (by date)</option>` + Object.entries(B.themes.list).map(([id, t]) => `<option value="${id}">${t.name}</option>`).join("");
  $("#themeSel").addEventListener("change", (e) => {
    B.themes.pref = e.target.value;
    applySkin();
    if (G && current === "scrGame" && !busy) B.stage.setScene(G.sport, G.s, team(), B.themes.id());
  });
  $("#optSound").addEventListener("change", (e) => { B.sfx.muted = !e.target.checked; soundUI(); if (!B.sfx.muted) B.sfx.play("broad"); });
  $("#optClock").addEventListener("change", (e) => {
    opt.playClock = e.target.checked; S.set("playClock", opt.playClock);
    if (G && current === "scrGame" && !busy && !G.over) { G.playClock = G.playClock || opt.playClock; resetPlayClock(); }
  });
  $("#optMotion").addEventListener("change", (e) => { opt.reduce = e.target.checked; S.set("reduceMotion", opt.reduce); B.stage.setReducedMotion(opt.reduce); applySkin(); });
  $("#muteBtn").addEventListener("click", () => { B.sfx.muted = !B.sfx.muted; soundUI(); if (!B.sfx.muted) { B.sfx.unlock(); B.sfx.play("broad"); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") for (const id of ["#settings", "#help"]) if (!$(id).hidden) closeOverlay(id); });
  for (const id of ["#settings", "#help"]) $(id).addEventListener("click", (e) => { if (e.target.id === id.slice(1)) closeOverlay(id); });

  // Countdowns to the next daily
  setInterval(() => {
    const left = T.msToMidnight();
    for (const el of document.querySelectorAll(".cd")) el.textContent = T.fmtCountdown(left);
    if (left < 1000 && current === "scrMenu") setTimeout(renderMenu, 1500);
  }, 1000);

  /* ---------- Boot ---------- */
  B.stage.init($("#field"));
  if (opt.reduce) B.stage.setReducedMotion(true);
  $("#trophyIc").src = trophyURL("gold");
  applySkin(); soundUI();
  B.data.load().then(() => {
    if (!TEAM) renderSetup(false);
    else goMenu();
  }).catch(() => {
    show("scrMenu");
    $("#greet").textContent = "Couldn't load the questions.";
    $("#greetSub").textContent = "Open Birdi from a web server (GitHub Pages, or python3 -m http.server), not by double-clicking index.html.";
  });
}
