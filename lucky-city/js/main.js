/* Lucky City · main.js
   Boot: load the save, apply settings and theme, build the shell, start the router. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;

  const App = (LC.App = {
    applyTheme() { document.documentElement.dataset.theme = S().cosmetics.theme; },
    applyMotion() { document.documentElement.classList.toggle("reduce-motion", LC.motion.reduced()); },
    syncMute() {
      const b = U.$("#muteBtn"), on = S().settings.sound;
      b.classList.toggle("muted", !on);
      b.setAttribute("aria-pressed", String(!on));
      b.setAttribute("aria-label", on ? "Mute sound" : "Unmute sound");
    },
    renderChrome() {
      const L = LC.Progress.levelInfo(S().xp);
      U.$("#levelChip").innerHTML = '<span class="lc-ring" style="--p:' + L.pct + '"><b>' + L.level + "</b></span><span class='lc-label'>Level</span>";
      U.$("#levelChip").title = "Level " + L.level + " · " + L.into + " / " + L.need + " XP";
      U.$("#sideProfile").innerHTML = LC.Screens.avatar() + '<div class="sp-text"><b>' + U.esc(S().profile.name || "Guest") + "</b><span>" + LC.Screens.titleName() + "</span></div>" + LC.Screens.vipBadge();
      U.$("#sideProfile").onclick = () => LC.Nav.go("profile");
    },
  });

  function boot() {
    const { state, status } = LC.Storage.load();
    LC.state = state;
    // A player just added from the leaderboard starts with the name they were given
    try {
      const nm = root.sessionStorage && root.sessionStorage.getItem("lc:newPlayerName");
      if (nm) { root.sessionStorage.removeItem("lc:newPlayerName"); if (status === "new" && !state.profile.name) state.profile.name = nm.slice(0, 18); }
    } catch (e) { /* storage blocked */ }
    App.applyTheme();
    App.applyMotion();
    if (root.matchMedia) {
      const mq = root.matchMedia("(prefers-reduced-motion: reduce)");
      if (mq.addEventListener) mq.addEventListener("change", App.applyMotion);
    }

    LC.Nav.init();
    LC.Progress.init();
    LC.UI.wireGlobalSounds();

    // Finish anything left over from a closed tab: animated results are already decided
    const leftovers = LC.Economy.commitAll();

    // The city clock: the stock market and holdings catch up on time missed while away
    let away = 0;
    try { away = LC.Clock.start(); } catch (e) { console.error(e); }
    try { LC.ClockUI.init(); } catch (e) { console.error(e); }

    // Statistics and the leaderboard read the save once the clock has caught up
    LC.Stats.startPlaytime();
    try { LC.Board.init(); } catch (e) { console.error(e); }

    LC.bus.on("balance", () => LC.UI.renderBalance());
    ["xp", "levelup", "profile", "achievement"].forEach((e) => LC.bus.on(e, App.renderChrome));
    LC.bus.on("levelup", () => { const c = U.$("#levelChip"); c.classList.remove("pulse"); void c.offsetWidth; c.classList.add("pulse"); });
    LC.bus.on("bet:rejected", (d) => { LC.Audio.play("error"); LC.UI.toast(d.reason, { type: "error", icon: "info" }); });
    LC.bus.on("storage:error", () => LC.UI.toast("Your browser blocked saving. Progress won't be kept after you close this tab.", { title: "Can't save", type: "error", ms: 6000 }));
    // Screens that show money or progress refresh when it changes
    ["daily", "challenges", "achievement", "levelup", "job:hired"].forEach((e) => LC.bus.on(e, () => {
      const cur = LC.Nav.current();
      if (["lobby", "rewards", "profile", "jobs"].includes(cur)) LC.Nav.refresh(cur);
    }));

    U.$("#muteBtn").addEventListener("click", () => {
      S().settings.sound = !S().settings.sound;
      LC.Storage.save(); App.syncMute();
      if (S().settings.sound) LC.Audio.play("coin");
      if (LC.Nav.current() === "settings") LC.Nav.refresh("settings");
    });
    App.syncMute();
    App.renderChrome();
    LC.UI.renderBalance(true);

    // Save when the tab is hidden or closed
    document.addEventListener("visibilitychange", () => { if (document.hidden) LC.Storage.saveNow(); });
    root.addEventListener("pagehide", () => { LC.Storage.saveNow(); LC.Board.refresh(true); });

    // Keep track of going broke from a previous session
    LC.Progress.checkBroke();

    LC.Nav.route();

    // Splash out
    const splash = U.$("#splash");
    setTimeout(() => {
      splash.classList.add("out");
      setTimeout(() => splash.remove(), 700);
      const tutorial = () => { if (!S().profile.tutorialDone) setTimeout(() => LC.Tutorial.start(false), 250); };
      if (status === "recovered") LC.UI.alert("Save repaired", "<p>Your saved game was damaged and couldn't be read, so a fresh game was started. (The damaged copy was kept in your browser storage.)</p>").then(tutorial);
      else tutorial();
      if (status === "unavailable") LC.UI.toast("This browser won't let the game save. Progress lasts until you close the tab.", { title: "Saving unavailable", type: "error", ms: 6000 });
      if (away > LC.CONFIG.city.stepsPerDay) LC.UI.toast("While you were away " + U.plural(Math.floor(away / LC.CONFIG.city.stepsPerDay), "city day") + " passed. Markets moved" + (LC.Holdings ? " and your holdings kept working" : "") + ".", { title: "Welcome back", icon: "clock", ms: 5000 });
      if (leftovers.length) LC.UI.toast("Your unfinished round was settled: " + leftovers.map((r) => LC.UI.gameName(r.game) + " " + (r.net >= 0 ? "+" : "") + U.fmt(r.net)).join(", "), { title: "Welcome back", icon: "history", ms: 5000 });
    }, LC.motion.reduced() ? 150 : 1100);
  }

  function fatal(e) {
    console.error(e);
    const d = document.createElement("div");
    d.className = "fatal";
    d.innerHTML = "<h2>Something went wrong</h2><p>Lucky City couldn't start. Try reloading the page.</p><button onclick=\"location.reload()\">Reload</button>";
    document.body.append(d);
    const s = document.getElementById("splash"); if (s) s.remove();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { try { boot(); } catch (e) { fatal(e); } });
  else { try { boot(); } catch (e) { fatal(e); } }
})(window);
