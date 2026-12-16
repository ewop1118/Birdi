/* Lucky City · leaderboard-ui.js
   The Leaderboard screen: category filters, weekly / monthly / all-time views, a top-three podium,
   rankings with movement since yesterday, player search, your own standings, and the players who
   share this device. Everything shown comes from LC.Board, which reads real saves only. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const S = () => LC.state;
  const ic = (n, c) => LC.UI.icon(n, c);

  let cat = "networth", period = "all", query = "";

  const initials = (name) => (name || "?").split(/\s+/).map((s) => s[0]).join("").slice(0, 2).toUpperCase();
  const av = (rec, size) => '<span class="avatar ' + (size || "") + '" style="--av:' + rec.color + '">' + U.esc(initials(rec.name)) + "</span>";
  const lvlOf = (rec) => rec.cur.lvl;

  /** The main figure for a row, plus a smaller line under it. */
  function fmtValue(c, p, v, rec) {
    const signed = p !== "all";
    switch (c.id) {
      case "networth": return { main: signed ? U.fmtSigned(v) : U.fmt(v), sub: signed ? "now " + U.fmtShort(rec.cur.nw) : "" };
      case "level": return signed ? { main: "+" + U.num(v) + " XP", sub: "Level " + rec.cur.lvl } : { main: "Level " + rec.cur.lvl, sub: U.num(v) + " XP" };
      case "business": return { main: signed ? (v > 0 ? "+" : "") + v : U.plural(v, "business", "businesses"), sub: U.plural(rec.cur.prop, "property", "properties") };
      case "passive": return { main: (signed ? U.fmtSigned(v) : U.fmt(v)) + "<small>/day</small>", sub: signed ? "now " + U.fmt(rec.cur.inc) + "/day" : "estimated, per city day" };
      case "achievements": return { main: signed ? "+" + v : String(v), sub: signed ? rec.cur.ach + " in total" : "unlocked" };
      case "stocks": return { main: U.fmtSigned(v), sub: p === "all" ? (rec.cur.stkPct ? (rec.cur.stkPct > 0 ? "+" : "") + U.pct(rec.cur.stkPct, 1) + " return" : "no trades yet") : "gain this " + p };
      case "jobs": return { main: (signed ? "+" : "") + U.num(v) + " XP", sub: rec.cur.jobTitle || "No job yet" };
    }
    return { main: String(v), sub: "" };
  }
  function moveBadge(row) {
    if (row.move === "new") return '<span class="lbx-move new" title="New today">NEW</span>';
    if (row.move > 0) return '<span class="lbx-move up" title="Up ' + row.move + " since yesterday\">▲" + row.move + "</span>";
    if (row.move < 0) return '<span class="lbx-move down" title="Down ' + -row.move + " since yesterday\">▼" + -row.move + "</span>";
    return '<span class="lbx-move same" title="Same as yesterday">–</span>';
  }

  function podium(view) {
    const top = view.rows.slice(0, 3);
    const spot = (row, place) => {
      if (!row) return '<div class="pod pod-' + place + ' empty"><div class="pod-av"><span class="avatar lg">?</span></div><b>Open spot</b><small>Add a player on this device</small><div class="pod-step"><em>' + place + "</em></div></div>";
      const f = fmtValue(view.cat, view.period, row.value, row.rec);
      return '<div class="pod pod-' + place + (row.me ? " me" : "") + '">' + (place === 1 ? '<span class="pod-crown">' + ic("crown") + "</span>" : "") +
        '<div class="pod-av">' + av(row.rec, "lg") + "</div><b>" + U.esc(row.name) + (row.me ? " <i>(you)</i>" : "") + "</b><small>Level " + lvlOf(row.rec) + (row.rec.title ? " · " + U.esc(row.rec.title) : "") + "</small>" +
        '<span class="pod-val">' + f.main + '</span><div class="pod-step"><em>' + place + "</em></div></div>";
    };
    return '<div class="podium">' + spot(top[1], 2) + spot(top[0], 1) + spot(top[2], 3) + "</div>";
  }

  function table(view) {
    const q = query.trim().toLowerCase();
    const rows = view.rows.filter((r) => !q || r.name.toLowerCase().includes(q));
    if (!rows.length) return '<div class="panel"><div class="empty"><div class="empty-ic">' + ic("users") + "</div><b>No players match “" + U.esc(query) + "”</b><span>Search looks through the players on this device.</span></div></div>";
    return '<ol class="lbx panel">' + rows.map((r) => {
      const f = fmtValue(view.cat, view.period, r.value, r.rec);
      return '<li class="' + (r.me ? "me " : "") + (r.rank <= 3 ? "top" + r.rank : "") + '"><em class="lbx-rank">' + r.rank + "</em>" + moveBadge(r) + av(r.rec) +
        '<span class="lbx-name"><b>' + U.esc(r.name) + (r.me ? " (you)" : "") + "</b><small>Level " + lvlOf(r.rec) + (r.rec.title ? " · " + U.esc(r.rec.title) : "") + " · updated " + U.timeAgo(r.rec.updatedAt) + "</small></span>" +
        '<span class="lbx-val"><b>' + f.main + "</b>" + (f.sub ? "<small>" + f.sub + "</small>" : "") + "</span></li>";
    }).join("") + "</ol>";
  }

  /** Your rank in every category for the chosen period. */
  function standings() {
    return '<div class="lbx-stand">' + LC.Board.CATEGORIES.map((c) => {
      const v = LC.Board.view(c.id, period), me = v.rows.find((r) => r.me);
      if (!me) return "";
      const f = fmtValue(c, period, me.value, me.rec);
      return '<button type="button" class="lbx-st' + (c.id === cat ? " on" : "") + '" data-cat="' + c.id + '">' + ic(c.icon) + "<span>" + c.short + "</span><b>" + f.main + "</b><small>#" + me.rank + " of " + v.rows.length + "</small></button>";
    }).join("") + "</div>";
  }

  function playersPanel() {
    const P = LC.Storage.players(), board = LC.Board.board();
    return '<section class="panel lbx-players"><div class="section-head"><h3 class="section-title">' + ic("users") + "Players on this device</h3>" +
      (P.list.length < 8 ? '<button type="button" class="btn btn-ghost btn-sm" data-add-player>' + ic("plus") + "Add player</button>" : "") + "</div>" +
      '<p class="muted small">Each player has their own save in this browser, and the board ranks them against each other. Switching saves your game first.</p>' +
      '<ul class="lbx-plist">' + P.list.map((p) => {
        const rec = board.recs[p.id], active = p.id === LC.Storage.slot();
        const name = (active ? S().profile.name : rec && rec.name) || p.name || "New player";
        return '<li class="' + (active ? "on" : "") + '">' + (rec ? av(rec) : '<span class="avatar">' + U.esc(initials(name)) + "</span>") +
          '<span class="lbx-name"><b>' + U.esc(name) + (active ? " (playing now)" : "") + "</b><small>" + (rec ? "Level " + rec.cur.lvl + " · " + U.fmtShort(rec.cur.nw) + " · last played " + U.timeAgo(rec.updatedAt) : "Hasn't played yet") + "</small></span>" +
          (active ? "" : '<span class="lbx-pact"><button type="button" class="btn btn-gold btn-sm" data-switch="' + p.id + '">Play as</button>' + (p.id !== "main" ? '<button type="button" class="icon-btn" data-remove="' + p.id + '" aria-label="Remove ' + U.esc(name) + '">' + ic("trash") + "</button>" : "") + "</span>") + "</li>";
      }).join("") + "</ul></section>";
  }

  function render(el) {
    const view = LC.Board.view(cat, period);
    const me = view.rows.find((r) => r.me);
    const n = view.rows.length;
    const ahead = me && me.rank > 1 ? view.rows[me.rank - 2] : null;
    const f = me ? fmtValue(view.cat, period, me.value, me.rec) : null;
    let msg;
    if (n === 1) msg = "You're the only player on this device so far. Add a player for someone else who uses this browser, and the board will rank you against each other.";
    else if (me && me.rank === 1) msg = "Nobody on this device beats you in " + view.cat.label.toLowerCase() + (period === "all" ? "." : " " + (period === "week" ? "this week." : "this month."));
    else if (ahead) msg = "Next up: <b>" + U.esc(ahead.name) + "</b>, " + fmtValue(view.cat, period, ahead.value, ahead.rec).main + ".";

    el.innerHTML = '<div class="page lbx-page">' +
      '<section class="lbx-hero panel"><div><span class="eyebrow">Lucky City rankings · this device</span><h2>' + (me ? "You're #" + me.rank + " in " + view.cat.label.toLowerCase() : "Rankings") + "</h2><p class='muted'>" + (msg || "") + "</p>" +
      '<p class="lbx-upd">' + ic("clock") + "Your entry updated " + (me ? new Date(me.rec.updatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "–") + " · " + view.cat.help + "</p></div>" +
      (me ? '<div class="lbx-me"><b>#' + me.rank + "</b><span>of " + n + "</span>" + moveBadge(me) + "<i>" + f.main + "</i></div>" : "") + "</section>" +
      '<div class="lbx-cats" role="tablist" aria-label="Category">' + LC.Board.CATEGORIES.map((c) => '<button type="button" role="tab" aria-selected="' + (c.id === cat) + '" data-cat="' + c.id + '" class="' + (c.id === cat ? "on" : "") + '">' + ic(c.icon) + "<span>" + c.short + "</span></button>").join("") + "</div>" +
      '<div class="lbx-bar"><div class="seg" role="tablist" aria-label="Period">' + LC.Board.PERIODS.map((p) => '<button type="button" role="tab" data-period="' + p.id + '" class="' + (p.id === period ? "on" : "") + '">' + p.label + "</button>").join("") + "</div>" +
      '<label class="lbx-search">' + ic("users") + '<input type="search" placeholder="Search players" value="' + U.esc(query) + '" aria-label="Search players" data-search></label></div>' +
      podium(view) +
      '<div data-table>' + table(view) + "</div>" +
      (view.unverified.length ? '<p class="muted small center">' + U.plural(view.unverified.length, "entry", "entries") + " left out because the saved data didn't check out (it may have been edited by hand). It's rebuilt from that player's save the next time they play.</p>" : "") +
      '<h3 class="section-title">' + ic("star") + "Your standings <small>" + LC.Board.PERIODS.find((p) => p.id === period).label.toLowerCase() + "</small></h3>" + standings() +
      playersPanel() +
      '<p class="muted small center lbx-note">Lucky City has no online server: your game is saved in this browser only, so this board ranks the players who play here. No players are invented. ' +
      "Weeks start on Monday; weekly and monthly views rank what each player gained in that period, and arrows show the change since the end of yesterday.</p></div>";

    U.$$("[data-cat]", el).forEach((b) => b.addEventListener("click", () => { cat = b.dataset.cat; LC.Audio.play("click"); render(el); }));
    U.$$("[data-period]", el).forEach((b) => b.addEventListener("click", () => { period = b.dataset.period; LC.Audio.play("click"); render(el); }));
    const si = U.$("[data-search]", el);
    si.addEventListener("input", () => { query = si.value; U.$("[data-table]", el).innerHTML = table(view); });
    const add = U.$("[data-add-player]", el);
    if (add) add.addEventListener("click", addPlayer);
    U.$$("[data-switch]", el).forEach((b) => b.addEventListener("click", () => switchTo(b.dataset.switch)));
    U.$$("[data-remove]", el).forEach((b) => b.addEventListener("click", () => removePlayer(b.dataset.remove, el)));
  }

  async function addPlayer() {
    let picked = null;
    await LC.UI.modal({
      title: "Add a player",
      html: '<p class="muted small">A new player starts their own game with ' + U.fmt(LC.CONFIG.startingBalance) + '. Your progress is saved and stays on this device; switch back any time from the leaderboard or Settings.</p><label class="confirm-type">Their name<input maxlength="18" autocomplete="off" autofocus data-pn></label><p class="vf-err" role="alert"></p>',
      actions: [{ label: "Cancel", cls: "btn-ghost", value: null }, {
        label: "Create and play", cls: "btn-gold", value: "ok",
        onClick: (b) => { const v = U.$("[data-pn]", b).value.replace(/[<>]/g, "").trim(); if (!v) { U.$(".vf-err", b).textContent = "Enter a name."; return false; } picked = v; return true; },
      }],
      onOpen: (b, close) => { U.$("[data-pn]", b).addEventListener("keydown", (e) => { if (e.key === "Enter") U.$(".modal-actions .btn-gold", b.parentNode).click(); }); },
    });
    const name = picked;
    if (!name) return;
    const r = LC.Storage.addPlayer(name);
    if (!r.ok) { LC.UI.toast(r.reason, { type: "error" }); return; }
    root.sessionStorage && root.sessionStorage.setItem("lc:newPlayerName", name);
    location.hash = "#/lobby"; location.reload();
  }
  async function switchTo(id) {
    const P = LC.Storage.players(), rec = LC.Board.board().recs[id], p = P.list.find((x) => x.id === id);
    const ok = await LC.UI.confirm("Switch player?", "<p>Your game is saved first. Lucky City then reloads as <b>" + U.esc((rec && rec.name) || (p && p.name) || "that player") + "</b>.</p>", "Switch");
    if (!ok) return;
    LC.Board.refresh(true);
    if (LC.Storage.switchPlayer(id)) { location.hash = "#/lobby"; location.reload(); }
  }
  async function removePlayer(id, el) {
    const rec = LC.Board.board().recs[id], p = LC.Storage.players().list.find((x) => x.id === id);
    const name = (rec && rec.name) || (p && p.name) || "this player";
    const ok = await LC.UI.confirm("Remove " + U.esc(name) + "?", "<p>This deletes their saved game from this browser and takes them off the board. It can't be undone.</p>", "Remove player", true);
    if (!ok) return;
    LC.Storage.removePlayer(id);
    render(el);
  }

  /** Compact board for the lobby. */
  function mini() {
    const v = LC.Board.view("networth", "all");
    const me = v.rows.find((r) => r.me);
    return '<ol class="lb-mini">' + v.rows.slice(0, 3).map((r) => '<li class="' + (r.me ? "me" : "") + '"><em>' + r.rank + "</em><span>" + U.esc(r.name) + (r.me ? " (you)" : "") + "</span><b>" + U.fmtShort(r.value) + "</b></li>").join("") +
      (me && me.rank > 3 ? '<li class="me sep"><em>' + me.rank + "</em><span>You</span><b>" + U.fmtShort(me.value) + "</b></li>" : "") + "</ol>" +
      (v.rows.length < 2 ? '<p class="muted small">Only you play on this device so far. <a href="#/leaderboard" class="link">Add a player</a></p>' : "");
  }

  LC.LeaderboardUI = { render, mini, switchTo, addPlayer };
  if (LC.Nav) LC.Nav.register("leaderboard", { render() {}, onShow: render });
})(typeof window !== "undefined" ? window : globalThis);
