/* Lucky City · navigation.js
   Hash router (#/lobby, #/slots, #/work/fastfood ...), sidebar and mobile bottom navigation.
   Screens register here and are rendered lazily the first time they are opened. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;

  const screens = {};
  let current = null, currentParams = [], leaving = false;
  const GAMES = ["plinko", "slots", "blackjack", "roulette", "poker", "dice"];

  const NAV = [
    { id: "lobby", label: "Lobby", icon: "home" },
    { id: "casino", label: "Casino", icon: "casino" },
    { id: "jobs", label: "Jobs", icon: "briefcase" },
    { id: "lcx", label: "Stock Exchange", icon: "trend" },
    { id: "sports", label: "Sports Exchange", icon: "ball" },
    { id: "holdings", label: "Holdings", icon: "building" },
    { id: "empire", label: "My Empire", icon: "map" },
    { id: "corp", label: "Headquarters", icon: "briefcase" },
    { id: "command", label: "Pilot", icon: "jet" },
    { id: "vault", label: "Vault", icon: "vault" },
    { id: "rewards", label: "Rewards", icon: "gift", badge: true },
    { id: "leaderboard", label: "Leaderboard", icon: "crown" },
    { id: "stats", label: "Statistics", icon: "chart" },
    { id: "profile", label: "Profile", icon: "user" },
    { id: "settings", label: "Settings", icon: "gear" },
  ];
  const GAME_NAV = [
    { id: "plinko", label: "Neon Plinko", icon: "plinko" },
    { id: "slots", label: "Golden Reels", icon: "reels" },
    { id: "blackjack", label: "Blackjack", icon: "cards" },
    { id: "roulette", label: "Roulette", icon: "wheel" },
    { id: "poker", label: "Video Poker", icon: "cards" },
    { id: "dice", label: "High Roll Dice", icon: "die" },
  ];
  // Smaller links shown under a section while you're in it
  const SUBS = {
    casino: GAME_NAV,
    lcx: [{ id: "learn", label: "Learn to Trade", icon: "book" }],
    holdings: [{ id: "wealth", label: "Net Worth", icon: "coins" }],
  };
  const BOTTOM = ["lobby", "casino", "jobs", "lcx"];
  const PARENT = { plinko: "casino", slots: "casino", blackjack: "casino", roulette: "casino", poker: "casino", dice: "casino", work: "jobs", broke: "jobs", learn: "lcx", wealth: "holdings" };
  const SHORT = { lcx: "Invest" };

  function rewardBadge() {
    let n = LC.Progress.dailyAvailable() ? 1 : 0;
    n += LC.state.daily.challenges.filter((c) => c.done && !c.claimed).length;
    return n;
  }

  const Nav = (LC.Nav = {
    GAMES,
    register(id, def) { screens[id] = Object.assign({ rendered: false }, def); },
    current: () => current,
    go(path) {
      const target = "#/" + path.replace(/^#?\/?/, "");
      if (location.hash === target) Nav.route(); else location.hash = target;
    },

    async route() {
      if (leaving) return;
      const parts = (location.hash.replace(/^#\/?/, "") || "lobby").split("/");
      let id = parts[0], params = parts.slice(1);
      if (!screens[id]) { id = "lobby"; params = []; }

      // Leaving a screen that's busy (e.g. mid-shift) needs confirmation
      if (current && current !== id && screens[current].canLeave) {
        leaving = true;
        const ok = await screens[current].canLeave();
        leaving = false;
        if (!ok) { history.replaceState(null, "", "#/" + [current].concat(currentParams).join("/")); return; }
      }

      // Games are closed to broke players (unless a round is already in progress)
      if (GAMES.includes(id) && LC.Economy.isBroke() && !(screens[id].hasActiveRound && screens[id].hasActiveRound())) {
        if (LC.state.wallet.vault >= LC.CONFIG.minBet) {
          LC.UI.toast("Your wallet is empty, but you have savings. Withdraw some from the vault to play.", { title: "Low balance", icon: "vault" });
          id = "vault"; params = [];
        } else { id = "broke"; params = []; }
        history.replaceState(null, "", "#/" + id);
      }

      Nav.show(id, params);
    },

    show(id, params) {
      const prev = current;
      if (prev && screens[prev] && screens[prev].onHide) screens[prev].onHide();
      U.$$(".screen").forEach((s) => s.classList.remove("active"));
      const el = U.$("#screen-" + id);
      const scr = screens[id];
      if (!scr.rendered) { scr.render(el, params); scr.rendered = true; }
      el.classList.add("active");
      current = id; currentParams = params;
      if (scr.onShow) scr.onShow(el, params);
      const title = (scr.title && scr.title(params)) || el.dataset.title;
      U.$("#pageTitle").textContent = title;
      document.title = title + " · Lucky City";
      U.$("#backBtn").hidden = !PARENT[id];
      Nav.highlight();
      const main = U.$("#main");
      if (prev !== id) { main.scrollTop = 0; root.scrollTo(0, 0); }
      if (prev && prev !== id) main.focus({ preventScroll: true });
      LC.bus.emit("screen", { id, params });
    },

    /** Re-render a screen's content if it is showing (used after state changes). */
    refresh(id) {
      if (current === id && screens[id] && screens[id].onShow) screens[id].onShow(U.$("#screen-" + id), currentParams);
    },

    highlight() {
      const active = PARENT[current] || current;
      U.$$("[data-nav]").forEach((a) => {
        const on = a.dataset.nav === active || a.dataset.nav === current;
        a.classList.toggle("active", on);
        if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      });
      const more = U.$("#bottomNav [data-more]");
      if (more) more.classList.toggle("active", !BOTTOM.includes(active));
      U.$$("[data-group]").forEach((g) => g.classList.toggle("open", g.dataset.group === active));
    },

    buildNav() {
      const side = U.$("#sideNav");
      const link = (n, sub) => '<a href="#/' + n.id + '" data-nav="' + n.id + '" class="nav-link' + (sub ? " sub" : "") + '">' + LC.UI.icon(n.icon) + "<span>" + n.label + "</span>" + (n.badge ? '<em class="badge" data-badge="' + n.id + '" hidden></em>' : "") + "</a>";
      side.innerHTML = NAV.map((n) => link(n) + (SUBS[n.id] ? '<div class="nav-games" data-group="' + n.id + '">' + SUBS[n.id].map((x) => link(x, true)).join("") + "</div>" : "")).join("");

      const bottom = U.$("#bottomNav");
      bottom.innerHTML = BOTTOM.map((id) => {
        const n = NAV.find((x) => x.id === id);
        return '<a href="#/' + id + '" data-nav="' + id + '" class="bn-link">' + LC.UI.icon(n.icon) + "<span>" + (SHORT[id] || n.label) + "</span>" + (n.badge ? '<em class="badge" data-badge="' + id + '" hidden></em>' : "") + "</a>";
      }).join("") + '<button type="button" class="bn-link" data-more>' + LC.UI.icon("more") + '<span>More</span><em class="badge" data-badge="rewards" hidden></em></button>';
      U.$("[data-more]", bottom).addEventListener("click", Nav.openMore);
      U.$("#backBtn").addEventListener("click", () => Nav.go(PARENT[current] || "lobby"));
      Nav.updateBadges();
    },

    openMore() {
      LC.Audio.play("click");
      const all = NAV.concat(SUBS.lcx, SUBS.holdings);
      const items = ["command", "rewards", "learn", "sports", "empire", "holdings", "wealth", "vault", "leaderboard", "stats", "profile", "settings"].map((id) => all.find((n) => n.id === id));
      const node = U.h("div.more-menu");
      const n = rewardBadge();
      node.innerHTML = items.map((x) => '<a href="#/' + x.id + '" class="more-item">' + LC.UI.icon(x.icon) + "<span>" + x.label + "</span>" + (x.id === "rewards" && n ? '<em class="badge">' + n + "</em>" : "") + "</a>").join("") +
        '<div class="more-games">' + GAME_NAV.map((n) => '<a href="#/' + n.id + '" class="more-item small">' + LC.UI.icon(n.icon) + "<span>" + n.label + "</span></a>").join("") + "</div>";
      LC.UI.modal({ title: "Menu", node, className: "sheet", onOpen: (body, close) => U.$$("a", body).forEach((a) => a.addEventListener("click", () => close())) });
    },

    updateBadges() {
      const n = rewardBadge();
      U.$$('[data-badge="rewards"]').forEach((b) => { b.hidden = !n; b.textContent = n; });
    },

    init() {
      Nav.buildNav();
      root.addEventListener("hashchange", () => Nav.route());
      ["daily", "challenges", "challenge:done", "achievement"].forEach((e) => LC.bus.on(e, Nav.updateBadges));
    },
  });
})(typeof window !== "undefined" ? window : globalThis);
