/* Lucky City · Air & Ground Command · ui.js
   The mode's own interface: hangar (aircraft, ground forces, maps, career, settings), matchmaking,
   briefing, the battle (flight view with HUD and radar, tactical map with unit commands, touch
   controls, pause menu) and the results screen. Keyboard, mouse and touch all work. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const AGC = LC.AGC, U = LC.util;
  const Sim = AGC.Sim, Render = AGC.Render;
  const st = () => AGC.state();
  const esc = U.esc;
  const snd = (n) => { try { LC.Audio.play(n); } catch (e) { /* sound is optional */ } };

  let host = null, rootEl = null, tab = "hangar", previewAc = null, previewRaf = 0;
  let battle = null; // { M, R, canvas, raf, ... }

  /* ---------- Icons (original line art) ---------- */
  const ICON = {
    logo: '<svg viewBox="0 0 64 64" class="agc-logo-svg"><circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M32 10l4 14 18 8-18 4-4 18-4-18-18-4 18-8z" fill="currentColor"/><circle cx="32" cy="32" r="4" fill="#0b1118"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.8-6.2 3.8 1.6-7L2 9.2l7.1-.6z" fill="currentColor"/></svg>',
    wing: '<svg viewBox="0 0 24 24"><path d="M2 12c4-1 7-4 10-8 3 4 6 7 10 8-4 1-7 2-10 6-3-4-6-5-10-6z" fill="currentColor"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="currentColor"/></svg>',
    hawk: '<svg viewBox="0 0 24 24"><path d="M12 4c3 0 6 2 7 5l3 1-3 2c0 4-3 8-7 8s-7-4-7-8L2 10l3-1c1-3 4-5 7-5zm-3 7a1.5 1.5 0 100 3 1.5 1.5 0 000-3zm6 0a1.5 1.5 0 100 3 1.5 1.5 0 000-3z" fill="currentColor"/></svg>',
    crown: '<svg viewBox="0 0 24 24"><path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" fill="currentColor"/></svg>',
    comet: '<svg viewBox="0 0 24 24"><circle cx="16" cy="8" r="4" fill="currentColor"/><path d="M13 11L3 21M11 9L4 14M15 13l-5 7" stroke="currentColor" stroke-width="2" fill="none"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 11V8a4 4 0 018 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    merit: '<svg viewBox="0 0 24 24" class="agc-merit-ic"><path d="M12 2l3 6 6 1-4.5 4.4 1 6.6L12 17l-5.5 3 1-6.6L3 9l6-1z" fill="currentColor"/></svg>',
  };
  const merit = (n) => '<span class="agc-merit">' + ICON.merit + U.num(n) + "</span>";
  const UNIT_GLYPH = { recon: "◆", armor: "▬", transport: "▭", support: "✚", defense: "▲", airwing: "✈" };
  const rankBadge = (i) => '<span class="agc-rank-badge r' + Math.min(i, 9) + '"><b>' + (i + 1) + "</b></span>";

  /* ================= Mounting ================= */
  function show(el) {
    host = el;
    if (!rootEl || !host.contains(rootEl)) {
      host.innerHTML = "";
      rootEl = U.h("div.agc");
      host.append(rootEl);
    }
    if (AGC.abandonStale()) LC.UI.toast("Your last battle wasn't finished, so it ended without rewards.", { title: "Air & Ground Command", icon: "info" });
    AGC.ensureDaily();
    if (battle) return; // coming back to a running battle (shouldn't happen: leaving asks first)
    renderHangar();
  }
  function hide() {
    stopPreview();
    if (battle) endBattleLoop();
  }
  function canLeave() {
    if (!battle || battle.M.over) return Promise.resolve(true);
    battle.paused = true;
    return LC.UI.confirm("Leave the battle?", "<p>The battle ends now and pays <b>no rewards</b>. Your army will be recalled.</p>", "Leave battle", true).then((ok) => {
      if (ok) { AGC.abandonStale(); endBattleLoop(); battle = null; }
      else if (battle) battle.paused = false;
      return ok;
    });
  }

  /* ================= Hangar ================= */
  function topbar() {
    const r = AGC.rankInfo();
    return '<header class="agc-top"><div class="agc-brand">' + ICON.logo + '<div><b>AIR &amp; GROUND</b><span>COMMAND</span></div></div>' +
      '<div class="agc-rank">' + rankBadge(r.index) + '<div><b>' + esc(r.name) + "</b><span>" + U.num(r.xp) + (r.next ? " / " + U.num(r.next.xp) + " XP" : " XP · top rank") + '</span><div class="agc-bar"><i style="width:' + Math.round(r.pct * 100) + '%"></i></div></div></div>' +
      '<div class="agc-wallet" title="Merit is earned in battle only. It can\'t be bought and isn\'t Lucky City money.">' + merit(st().merit) + "<small>Merit</small></div>" +
      '<a class="agc-exit" href="#/lobby">Exit to Lucky City</a></header>';
  }
  const TABS = [["hangar", "Hangar"], ["forces", "Ground forces"], ["maps", "Maps"], ["career", "Career"], ["settings", "Settings"]];
  function renderHangar() {
    stopPreview();
    rootEl.className = "agc agc-hangar";
    rootEl.innerHTML = topbar() + '<nav class="agc-tabs">' + TABS.map(([id, n]) => '<button type="button" data-tab="' + id + '" class="' + (tab === id ? "on" : "") + '">' + n + "</button>").join("") + "</nav>" + '<div class="agc-body" data-body></div>';
    U.$$("[data-tab]", rootEl).forEach((b) => b.addEventListener("click", () => { tab = b.dataset.tab; snd("click"); renderHangar(); }));
    const body = U.$("[data-body]", rootEl);
    ({ hangar: tabHangar, forces: tabForces, maps: tabMaps, career: tabCareer, settings: tabSettings })[tab](body);
  }

  function statBars(s) {
    return '<ul class="agc-stats">' + [["speed", "Top speed"], ["agility", "Agility"], ["climb", "Climb"], ["armor", "Durability"], ["fire", "Firepower"]].map(([k, n]) =>
      "<li><span>" + n + '</span><i class="agc-pips">' + [1, 2, 3, 4, 5].map((x) => '<b class="' + (x <= s[k] ? "on" : "") + '"></b>').join("") + "</i></li>").join("") + "</ul>";
  }
  function tabHangar(body) {
    const a = st();
    previewAc = previewAc && AGC.AIRCRAFT.some((x) => x.id === previewAc) ? previewAc : a.selected;
    const ac = AGC.aircraft(previewAc), owned = !!a.owned[ac.id], lk = AGC.look(ac.id), rk = AGC.rankInfo().index;
    const chk = AGC.canUnlock(ac, owned);
    const map = AGC.mapDef(a.map);
    const daily = AGC.ensureDaily();
    body.innerHTML =
      '<div class="agc-hangar-grid">' +
      '<aside class="agc-aclist">' + AGC.AIRCRAFT.map((x) => {
        const own = !!a.owned[x.id], lock = rk < x.rank;
        return '<button type="button" class="agc-accard' + (x.id === previewAc ? " on" : "") + (own ? " owned" : "") + (lock ? " locked" : "") + '" data-ac="' + x.id + '"><b>' + esc(x.name) + "</b><span>" + esc(x.role) + "</span>" +
          "<em>" + (own ? (a.selected === x.id ? "IN USE" : "OWNED") : lock ? ICON.lock + " " + esc(AGC.RANKS[x.rank].name) : merit(x.cost)) + "</em></button>";
      }).join("") + "</aside>" +
      '<section class="agc-showcase"><div class="agc-pad"><canvas class="agc-preview" width="520" height="300" data-preview></canvas><div class="agc-pad-grid"></div></div>' +
      '<div class="agc-acinfo"><div class="agc-acname"><span class="agc-eyebrow">' + esc(ac.role) + "</span><h2>" + esc(ac.name) + "</h2><p>" + esc(ac.desc) + "</p></div>" +
      '<div class="agc-spec">' + statBars(ac.stats) +
      '<dl class="agc-dl"><dt>Speed</dt><dd>' + Math.round(ac.stall * 36) + "–" + Math.round(ac.max * 36) + " km/h</dd><dt>Guns</dt><dd>" + ac.gun.rate + " rounds/s</dd><dt>Ordnance</dt><dd>" + (ac.ord.count ? ac.ord.count + " " + ac.ord.kind : "None") + "</dd><dt>Airframe</dt><dd>" + ac.hp + " HP</dd></dl></div>" +
      '<div class="agc-look"><div><span class="agc-eyebrow">Paint scheme</span><div class="agc-swatches">' + AGC.PAINTS.map((p) => {
        const has = !!a.paints[p.id], lock = rk < p.rank;
        return '<button type="button" class="agc-sw' + (lk.paint === p.id ? " on" : "") + (has ? "" : " locked") + '" data-paint="' + p.id + '" title="' + esc(p.name) + (has ? "" : lock ? " · " + AGC.RANKS[p.rank].name : " · " + p.cost + " Merit") + '" style="--a:' + p.c[0] + ";--b:" + p.c[1] + ";--c:" + p.c[2] + '"' + (owned ? "" : " disabled") + "></button>";
      }).join("") + "</div></div>" +
      '<div><span class="agc-eyebrow">Tail emblem</span><div class="agc-emblems">' + AGC.EMBLEMS.map((e) => '<button type="button" class="agc-em' + (lk.emblem === e.id ? " on" : "") + (rk < e.rank ? " locked" : "") + '" data-emblem="' + e.id + '" title="' + esc(e.name) + (rk < e.rank ? " · " + AGC.RANKS[e.rank].name : "") + '"' + (owned && rk >= e.rank ? "" : " disabled") + ">" + ICON[e.id] + "</button>").join("") + "</div></div></div>" +
      '<div class="agc-acts">' + (owned ? (a.selected === ac.id ? '<span class="agc-chip ok">Selected for battle</span>' : '<button type="button" class="agc-btn" data-select>Fly this aircraft</button>') :
        '<button type="button" class="agc-btn gold" data-buy' + (chk.ok ? "" : " disabled") + ">Unlock for " + U.num(ac.cost) + " Merit</button>" + (chk.ok ? "" : '<small class="agc-why">' + esc(chk.reason) + "</small>")) + "</div></div></section>" +
      '<aside class="agc-deploy"><div class="agc-mapcard" data-gomaps><canvas width="220" height="220" data-mapmini></canvas><div><span class="agc-eyebrow">Next battle</span><b>' + esc(map.name) + "</b><small>" + esc(map.desc) + "</small></div></div>" +
      '<button type="button" class="agc-btn battle" data-battle><span>TO BATTLE</span><small>' + esc(AGC.aircraft(a.selected).name) + " · " + esc(map.name) + "</small></button>" +
      '<p class="agc-note">Opponents are computer-controlled. Everything runs on this device; nothing here uses real money.</p>' +
      '<div class="agc-daily"><span class="agc-eyebrow">Daily challenges · reset at midnight</span>' + daily.map((c) => {
        const d = AGC.challengeDef(c.id);
        return '<div class="agc-ch' + (c.claimed ? " claimed" : c.done ? " done" : "") + '"><div><b>' + esc(d.text) + '</b><div class="agc-bar"><i style="width:' + Math.round(c.prog / d.target * 100) + '%"></i></div><small>' + (d.stat === "flightSecs" ? Math.floor(c.prog / 60) + " / " + d.target / 60 + " min" : c.prog + " / " + d.target) + " · " + d.xp + " XP · " + d.merit + " Merit</small></div>" +
          (c.claimed ? "<em>✓</em>" : c.done ? '<button type="button" class="agc-btn sm gold" data-claim="' + c.id + '">Claim</button>' : "") + "</div>";
      }).join("") + "</div></aside></div>";

    U.$$("[data-ac]", body).forEach((b) => b.addEventListener("click", () => { previewAc = b.dataset.ac; snd("click"); renderHangar(); }));
    U.$$("[data-paint]", body).forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.paint;
      if (!a.paints[id]) {
        const p = AGC.PAINTS.find((x) => x.id === id), c = AGC.canUnlock(p, false);
        if (!c.ok) { snd("error"); LC.UI.toast(c.reason, { type: "error" }); return; }
        LC.UI.confirm("Unlock " + esc(p.name) + "?", "<p>Spend " + U.num(p.cost) + " Merit on this paint scheme. It works on every aircraft.</p>", "Unlock").then((ok) => { if (ok && AGC.unlock("paint", id).ok) { AGC.setLook(previewAc, id); snd("coin"); renderHangar(); } });
        return;
      }
      AGC.setLook(previewAc, id); snd("click"); renderHangar();
    }));
    U.$$("[data-emblem]", body).forEach((b) => b.addEventListener("click", () => { AGC.setLook(previewAc, null, b.dataset.emblem); snd("click"); renderHangar(); }));
    const sel = U.$("[data-select]", body); if (sel) sel.addEventListener("click", () => { a.selected = ac.id; LC.Storage.save(); snd("good"); renderHangar(); });
    const buy = U.$("[data-buy]", body); if (buy) buy.addEventListener("click", () => {
      LC.UI.confirm("Unlock the " + esc(ac.name) + "?", "<p>Spend " + U.num(ac.cost) + " Merit. Merit is earned in battle and can't be bought.</p>", "Unlock").then((ok) => {
        if (!ok) return;
        const r = AGC.unlock("aircraft", ac.id);
        if (!r.ok) { LC.UI.toast(r.reason, { type: "error" }); return; }
        a.selected = ac.id; LC.Storage.save(); snd("levelup");
        LC.UI.toast(ac.name + " joins your hangar.", { title: "Aircraft unlocked", icon: "jet", type: "gold" });
        renderHangar();
      });
    });
    U.$$("[data-claim]", body).forEach((b) => b.addEventListener("click", () => { const d = AGC.claimChallenge(b.dataset.claim); if (d) { snd("cash"); LC.UI.toast("+" + d.xp + " XP, +" + d.merit + " Merit", { title: "Challenge reward", icon: "target", type: "gold" }); renderHangar(); } }));
    U.$("[data-battle]", body).addEventListener("click", () => { snd("whoosh"); matchmaking(); });
    U.$("[data-gomaps]", body).addEventListener("click", () => { tab = "maps"; renderHangar(); });
    // previews
    const pc = U.$("[data-preview]", body);
    startPreview(pc, ac);
    mapThumb(U.$("[data-mapmini]", body), map);
  }
  function startPreview(canvas, ac) {
    stopPreview();
    let ang = 0.6, last = performance.now();
    const loop = (now) => {
      ang += Math.min(0.05, (now - last) / 1000) * 0.45; last = now;
      Render.preview(canvas, ac, AGC.paintColors(ac.id), ang);
      previewRaf = requestAnimationFrame(loop);
    };
    previewRaf = requestAnimationFrame(loop);
  }
  function stopPreview() { if (previewRaf) cancelAnimationFrame(previewRaf); previewRaf = 0; }
  /** Map thumbnails are drawn from a small, quick version of the terrain. */
  function mapThumb(canvas, def) {
    if (!canvas) return;
    const draw = () => Render.mapPreview(canvas, AGC.World.get(def, 256), 0);
    if (root.requestIdleCallback) root.requestIdleCallback(draw, { timeout: 400 }); else setTimeout(draw, 30);
  }

  function tabForces(body) {
    const a = st(), rk = AGC.rankInfo().index;
    body.innerHTML = '<div class="agc-pagehead"><h2>Ground forces</h2><p>Your army fights on the tactical map. Deploy reinforcements in battle with command points (CP), earned over time and faster for every point and supply cache you hold.</p></div>' +
      '<div class="agc-unitgrid">' + AGC.UNITS.map((u) => {
        const own = !!a.units[u.id], lock = rk < u.rank, c = AGC.canUnlock(u, own);
        return '<article class="agc-unit' + (own ? " owned" : "") + (lock ? " locked" : "") + '"><div class="agc-unit-ic">' + UNIT_GLYPH[u.id] + "</div><h3>" + esc(u.name) + "</h3><p>" + esc(u.desc) + "</p>" +
          (u.air ? '<dl class="agc-dl"><dt>Deploy</dt><dd>' + u.deploy + " CP</dd><dt>Brings</dt><dd>1 friendly fighter</dd></dl>" :
            '<dl class="agc-dl"><dt>Deploy</dt><dd>' + u.deploy + " CP</dd><dt>Strength</dt><dd>" + u.hp + "</dd><dt>Speed</dt><dd>" + u.speed + "</dd><dt>Firepower</dt><dd>" + (u.atk || "–") + "</dd><dt>Sight</dt><dd>" + u.sight + "</dd></dl>") +
          (own ? '<span class="agc-chip ok">In your army</span>' : '<button type="button" class="agc-btn sm gold" data-unit="' + u.id + '"' + (c.ok ? "" : " disabled") + ">Unlock · " + U.num(u.cost) + " Merit</button>" + (c.ok ? "" : '<small class="agc-why">' + esc(c.reason) + "</small>")) + "</article>";
      }).join("") + "</div>";
    U.$$("[data-unit]", body).forEach((b) => b.addEventListener("click", () => {
      const r = AGC.unlock("unit", b.dataset.unit);
      if (!r.ok) { LC.UI.toast(r.reason, { type: "error" }); return; }
      snd("levelup"); LC.UI.toast(r.item.name + " can now be deployed.", { title: "Unit unlocked", type: "gold", icon: "jet" }); renderHangar();
    }));
  }
  function tabMaps(body) {
    const a = st();
    body.innerHTML = '<div class="agc-pagehead"><h2>Theatres</h2><p>Every battle opens with a push for the line, then three objectives drawn at random, against an enemy commander whose style changes from battle to battle.</p></div>' +
      '<div class="agc-mapgrid">' + AGC.MAPS.map((m) => {
        const open = AGC.mapOpen(m);
        return '<button type="button" class="agc-map' + (a.map === m.id ? " on" : "") + (open ? "" : " locked") + '" data-map="' + m.id + '"' + (open ? "" : " disabled") + '><canvas width="300" height="300" data-thumb="' + m.id + '"></canvas><div><b>' + esc(m.name) + "</b><small>" + esc(m.desc) + "</small><em>" + (open ? (a.map === m.id ? "SELECTED" : "Fought here " + (a.stats.maps[m.id] || 0) + "×") : ICON.lock + " Reach " + esc(AGC.RANKS[m.rank].name)) + "</em></div></button>";
      }).join("") + "</div>";
    U.$$("[data-thumb]", body).forEach((c) => mapThumb(c, AGC.mapDef(c.dataset.thumb)));
    U.$$("[data-map]", body).forEach((b) => b.addEventListener("click", () => { a.map = b.dataset.map; LC.Storage.save(); snd("click"); renderHangar(); }));
  }
  function tabCareer(body) {
    const a = st(), t = a.stats, r = AGC.rankInfo();
    body.innerHTML = '<div class="agc-career">' +
      '<section class="agc-panel"><span class="agc-eyebrow">Rank</span><div class="agc-ranks">' + AGC.RANKS.map((x, i) => '<div class="' + (i <= r.index ? "got" : "") + (i === r.index ? " cur" : "") + '">' + rankBadge(i) + "<b>" + esc(x.name) + "</b><small>" + U.num(x.xp) + " XP</small></div>").join("") + "</div></section>" +
      '<section class="agc-panel"><span class="agc-eyebrow">Service record</span><div class="agc-statgrid">' +
      [["Battles", t.matches], ["Victories", t.wins], ["Win rate", t.matches ? Math.round(t.wins / t.matches * 100) + "%" : "–"], ["Aircraft shot down", t.kills], ["Ground units hit from the air", t.groundKills], ["Aircraft lost", t.deaths], ["Points captured", t.captures], ["Objectives completed", t.objectives], ["Recon sweeps", t.recon], ["Reinforcements deployed", t.deployed], ["Flight time", Math.floor(t.flightSecs / 60) + " min"], ["Best score", U.num(t.bestScore)]]
        .map(([k, v]) => "<div><b>" + v + "</b><span>" + k + "</span></div>").join("") + "</div></section>" +
      '<section class="agc-panel"><span class="agc-eyebrow">Achievements · ' + Object.keys(a.ach).length + " of " + AGC.ACH.length + '</span><div class="agc-achgrid">' + AGC.ACH.map((x) => '<div class="' + (a.ach[x.id] ? "got" : "") + '">' + (a.ach[x.id] ? ICON.star : ICON.lock) + "<b>" + esc(x.name) + "</b><small>" + esc(x.desc) + "</small><em>" + (x.xp ? x.xp + " XP" : "") + (x.merit ? " · " + x.merit + " Merit" : "") + "</em></div>").join("") + "</div></section>" +
      '<section class="agc-panel"><span class="agc-eyebrow">Recent battles</span>' + (a.history.length ? '<table class="agc-table"><thead><tr><th>Result</th><th>Map</th><th>Aircraft</th><th>Score</th><th>Kills</th><th>Ground</th><th>Caps</th><th>Obj.</th><th>Rewards</th></tr></thead><tbody>' +
        a.history.map((h) => '<tr><td class="' + (h.win ? "win" : "loss") + '">' + (h.win ? "Victory" : "Defeat") + "</td><td>" + esc(AGC.mapDef(h.map).name) + "</td><td>" + esc(AGC.aircraft(h.ac).name) + "</td><td>" + U.num(h.score) + "</td><td>" + h.kills + "</td><td>" + h.groundKills + "</td><td>" + h.captures + "</td><td>" + h.objectives + "</td><td>+" + h.xp + " XP · +" + h.merit + " M</td></tr>").join("") + "</tbody></table>" : '<p class="agc-muted">No battles yet. Your first sortie is waiting.</p>') + "</section></div>";
  }
  function tabSettings(body) {
    const s = st().settings;
    body.innerHTML = '<div class="agc-settings agc-panel">' +
      '<label><span><b>Graphics</b><small>Low is fastest on older Chromebooks. Auto starts at medium and lowers the detail if the game slows down.</small></span><select data-s="gfx">' + ["auto", "low", "medium", "high"].map((g) => '<option value="' + g + '"' + (s.gfx === g ? " selected" : "") + ">" + g[0].toUpperCase() + g.slice(1) + "</option>").join("") + "</select></label>" +
      '<label><span><b>Invert pitch</b><small>Off: Up / W climbs. On: Up / W dives, like a flight stick.</small></span><input type="checkbox" data-s="invert"' + (s.invert ? " checked" : "") + "></label>" +
      '<label><span><b>Mouse steering</b><small>Fly by moving the mouse away from the centre. Left click fires, right click releases ordnance.</small></span><input type="checkbox" data-s="mouse"' + (s.mouse ? " checked" : "") + "></label>" +
      '<label><span><b>Control sensitivity</b></span><input type="range" min="0.5" max="2" step="0.1" value="' + s.sens + '" data-s="sens"></label></div>' +
      '<div class="agc-panel agc-keys"><span class="agc-eyebrow">Controls</span><ul>' +
      [["W / S or ↑ / ↓", "Climb / dive"], ["A / D or ← / →", "Bank left / right (turn)"], ["Q / E", "Rudder"], ["Shift / Ctrl (or R / F)", "Throttle up / down"], ["Space or left click", "Guns"], ["B or right click", "Rockets / bombs"], ["M or Tab", "Tactical map"], ["V", "Camera distance"], ["Esc or P", "Pause"],
        ["Tactical map", "Click units (drag a box for many), then a command. 1–7 are command shortcuts."], ["Touch", "Left stick flies, right slider is the throttle, buttons fire."]]
        .map(([k, v]) => "<li><kbd>" + k + "</kbd><span>" + v + "</span></li>").join("") + "</ul></div>";
    U.$$("[data-s]", body).forEach((inp) => inp.addEventListener("change", () => {
      const k = inp.dataset.s;
      s[k] = inp.type === "checkbox" ? inp.checked : inp.type === "range" ? Number(inp.value) : inp.value;
      LC.Storage.save(); snd("click");
    }));
  }

  /* ================= Matchmaking and briefing ================= */
  function matchmaking() {
    stopPreview();
    const a = st(), map = AGC.mapDef(a.map), ac = AGC.aircraft(a.selected);
    rootEl.className = "agc agc-mm";
    rootEl.innerHTML = '<div class="agc-mm-wrap"><canvas class="agc-mm-radar" width="320" height="320" data-radar></canvas><div class="agc-mm-text"><span class="agc-eyebrow">Matchmaking</span><h2>Preparing your sortie</h2><ul class="agc-mm-log" data-log></ul>' +
      '<button type="button" class="agc-btn ghost sm" data-cancel>Cancel</button></div></div>';
    let cancelled = false;
    U.$("[data-cancel]", rootEl).addEventListener("click", () => { cancelled = true; renderHangar(); });
    const rc = U.$("[data-radar]", rootEl), rctx = rc.getContext("2d");
    const blips = Array.from({ length: 9 }, (_, i) => ({ a: i * 0.7 + Math.random(), r: 40 + Math.random() * 100, t: 0 }));
    let t0 = performance.now(), raf = 0;
    const draw = (now) => {
      const t = (now - t0) / 1000, cx = 160, cy = 160;
      rctx.clearRect(0, 0, 320, 320);
      rctx.strokeStyle = "rgba(120,255,170,.35)"; rctx.lineWidth = 1;
      [40, 80, 120, 150].forEach((r) => { rctx.beginPath(); rctx.arc(cx, cy, r, 0, 7); rctx.stroke(); });
      rctx.beginPath(); rctx.moveTo(10, cy); rctx.lineTo(310, cy); rctx.moveTo(cx, 10); rctx.lineTo(cx, 310); rctx.stroke();
      const sw = (t * 2) % (Math.PI * 2);
      if (rctx.createConicGradient) { const g = rctx.createConicGradient(sw - 1.2, cx, cy); g.addColorStop(0, "rgba(120,255,170,0)"); g.addColorStop(0.19, "rgba(120,255,170,.35)"); g.addColorStop(0.191, "rgba(120,255,170,0)"); rctx.fillStyle = g; rctx.beginPath(); rctx.arc(cx, cy, 150, 0, 7); rctx.fill(); }
      blips.forEach((b, i) => { if (t < i * 0.35) return; const da = ((sw - b.a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); const al = Math.max(0, 1 - da / 3); rctx.fillStyle = (i % 3 ? "rgba(255,110,110," : "rgba(120,200,255,") + (0.25 + al * 0.75) + ")"; rctx.beginPath(); rctx.arc(cx + Math.cos(b.a) * b.r, cy + Math.sin(b.a) * b.r, 4, 0, 7); rctx.fill(); });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const log = U.$("[data-log]", rootEl);
    const line = (txt, ok) => { const li = U.h("li", { html: (ok ? "<b>✓</b> " : "<i></i> ") + esc(txt) }); log.append(li); snd("radio"); return li; };
    const steps = [
      ["Contacting Command", 500], ["Assigning you to " + map.name, 600],
      ["Assembling AI squadrons (offline, computer-controlled)", 700], ["Building the terrain", 0], ["Issuing first orders", 500],
    ];
    let world = null;
    (async () => {
      for (const [txt, ms] of steps) {
        if (cancelled) return;
        const li = line(txt);
        if (txt === "Building the terrain") {
          await U.waitRaw(40);
          world = AGC.World.get(map);
        } else await U.waitRaw(ms);
        li.innerHTML = "<b>✓</b> " + esc(txt);
      }
      cancelAnimationFrame(raf);
      if (!cancelled) briefing(map, ac, world);
    })();
  }

  function briefing(map, ac, world) {
    const seed = (Date.now() ^ (st().seq * 2654435761)) >>> 0;
    const a = st();
    const preM = Sim.create({ world, map, aircraft: ac, seed, rank: AGC.rankInfo().index, units: a.units, id: 0 });
    rootEl.className = "agc agc-brief";
    rootEl.innerHTML = '<div class="agc-brief-grid"><div class="agc-brief-map"><canvas width="560" height="560" data-bmap></canvas></div>' +
      '<div class="agc-brief-text"><span class="agc-eyebrow">Operation briefing</span><h2>' + esc(map.name) + "</h2><p>" + esc(map.desc) + "</p>" +
      '<ul class="agc-brief-list"><li><b>Enemy commander</b><span>Intelligence expects an <em>' + preM.personality + "</em> commander.</span></li>" +
      "<li><b>First objective</b><span>" + esc(Sim.OP_NAMES.capture) + ": take and hold the two central points. Three more objectives follow, chosen as the battle unfolds.</span></li>" +
      "<li><b>Victory</b><span>Break the enemy's strength (1,000) or have more left after " + Math.round(Sim.MATCH_SECS / 60) + " minutes. Held points, objectives and losses all move it.</span></li>" +
      "<li><b>Your aircraft</b><span>" + esc(ac.name) + " · " + esc(ac.role) + (ac.ord.count ? " · " + ac.ord.count + " " + ac.ord.kind : "") + "</span></li>" +
      "<li><b>Your army</b><span>" + AGC.UNITS.filter((u) => a.units[u.id]).map((u) => esc(u.short)).join(", ") + ". Press <kbd>M</kbd> for the tactical map.</span></li></ul>" +
      '<div class="agc-brief-acts"><button type="button" class="agc-btn ghost" data-back>Back to hangar</button><button type="button" class="agc-btn battle sm" data-launch><span>LAUNCH</span></button></div></div></div>';
    const c = U.$("[data-bmap]", rootEl);
    let raf = 0; const t0 = performance.now();
    const draw = (now) => {
      const t = (now - t0) / 1000;
      Render.tactical(c.getContext("2d"), preM, { x: 0, y: 0, s: 560 }, new Set(), t);
      const ctx = c.getContext("2d"), k = 560 / world.N;
      // pulse the first objective
      preM.points.filter((p) => p.kind === "point").slice().sort((p, q) => Math.hypot(p.x - world.N / 2, p.y - world.N / 2) - Math.hypot(q.x - world.N / 2, q.y - world.N / 2)).slice(0, 2).forEach((p) => {
        const r = 14 + ((t * 18) % 26);
        ctx.strokeStyle = "rgba(255,210,74," + (1 - ((t * 18) % 26) / 26) + ")"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x * k, p.y * k, r, 0, 7); ctx.stroke();
      });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    U.$("[data-back]", rootEl).addEventListener("click", () => { cancelAnimationFrame(raf); renderHangar(); });
    U.$("[data-launch]", rootEl).addEventListener("click", () => { cancelAnimationFrame(raf); snd("whoosh"); startBattle(map, ac, world, seed); });
  }

  /* ================= Battle ================= */
  const COMMANDS = [
    { id: "advance", key: "1", label: "Advance", help: "Push to the nearest point we don't hold" },
    { id: "hold", key: "2", label: "Hold", help: "Stop and dig in where they are" },
    { id: "defend", key: "3", label: "Defend", help: "Guard a point (choose it on the map)", needs: "point" },
    { id: "capture", key: "4", label: "Capture", help: "Take a point or supply cache (choose it)", needs: "point" },
    { id: "retreat", key: "5", label: "Retreat", help: "Fall back to HQ and repair" },
    { id: "regroup", key: "6", label: "Regroup", help: "Gather together where they are" },
    { id: "support", key: "7", label: "Support", help: "Follow and back up a friendly unit (choose it)", needs: "unit" },
  ];
  function pickQuality() {
    const s = st().settings.gfx;
    if (s !== "auto") return s;
    const cores = (root.navigator && navigator.hardwareConcurrency) || 4;
    return cores <= 2 ? "low" : "medium";
  }
  function startBattle(map, ac, world, seed) {
    const a = st();
    const id = AGC.startBattle(map.id);
    const M = Sim.create({ world, map, aircraft: ac, seed, rank: AGC.rankInfo().index, units: a.units, id, playerName: LC.state.profile.name || "You" });
    rootEl.className = "agc agc-battle";
    rootEl.innerHTML =
      '<canvas class="agc-canvas" data-cv></canvas>' +
      '<div class="agc-hud" data-hud>' +
      '<div class="agc-h-top"><div class="agc-str blue"><b data-sb>1000</b><i><s data-sbb></s></i></div><div class="agc-clock" data-clock>12:00</div><div class="agc-str red"><i><s data-srb></s></i><b data-sr>1000</b></div></div>' +
      '<div class="agc-h-obj" data-obj></div>' +
      '<ul class="agc-h-feed" data-feed></ul>' +
      '<div class="agc-h-note" data-note></div>' +
      '<div class="agc-h-status" data-status><canvas width="100" height="92" data-dmg></canvas><dl><dt>SPD</dt><dd data-spd>0</dd><dt>ALT</dt><dd data-alt>0</dd><dt>THR</dt><dd><span class="agc-thr"><i data-thr></i></span></dd><dt>GUN</dt><dd><span class="agc-heat"><i data-heat></i></span></dd><dt data-ordl>ORD</dt><dd data-ord>–</dd></dl><div class="agc-hp"><i data-hp></i></div></div>' +
      '<canvas class="agc-h-radar" width="190" height="190" data-radar></canvas>' +
      '<div class="agc-h-warn" data-warn></div>' +
      '<div class="agc-h-dead" data-dead hidden></div>' +
      '<div class="agc-h-btns"><button type="button" class="agc-hb" data-view>MAP <kbd>M</kbd></button><button type="button" class="agc-hb" data-pause>❚❚</button></div>' +
      '<div class="agc-h-hint" data-hint hidden></div>' +
      "</div>" +
      '<aside class="agc-tac" data-tac hidden><div class="agc-tac-head"><b>Tactical command</b><span data-cp>CP 0</span></div>' +
      '<div class="agc-tac-sel" data-sel>No units selected. Click a unit or drag a box around several.</div>' +
      '<div class="agc-tac-quick"><button type="button" data-selall>Select all</button><button type="button" data-selnone>Clear</button></div>' +
      '<div class="agc-tac-cmds">' + COMMANDS.map((c) => '<button type="button" data-cmd="' + c.id + '" title="' + esc(c.help) + '"><kbd>' + c.key + "</kbd>" + c.label + "</button>").join("") + "</div>" +
      '<div class="agc-tac-pending" data-pending hidden></div>' +
      '<div class="agc-tac-head sub"><b>Reinforcements</b><label class="agc-auto"><input type="checkbox" data-auto checked> Auto</label></div>' +
      '<div class="agc-tac-deploy">' + AGC.UNITS.map((u) => '<button type="button" data-deploy="' + u.id + '"' + (a.units[u.id] ? "" : " disabled") + '><span>' + UNIT_GLYPH[u.id] + "</span>" + esc(u.short) + "<small>" + (a.units[u.id] ? u.deploy + " CP" : "Locked") + "</small></button>").join("") + "</div>" +
      '<button type="button" class="agc-btn sm" data-back-air>Back to the cockpit <kbd>M</kbd></button></aside>' +
      '<div class="agc-touch" data-touch hidden><div class="agc-stick" data-stick><i data-knob></i></div><div class="agc-thrslider" data-thrs><i data-thrk></i><span>THR</span></div><button type="button" class="agc-tb fire" data-tfire>FIRE</button><button type="button" class="agc-tb ord" data-tord>ORD</button></div>' +
      '<div class="agc-pause" data-pausemenu hidden><div class="agc-panel"><h2>Paused</h2><button type="button" class="agc-btn" data-resume>Resume</button><label class="agc-inline">Graphics <select data-pgfx>' + ["low", "medium", "high"].map((g) => "<option>" + g + "</option>").join("") + '</select></label><button type="button" class="agc-btn ghost" data-quit>Abandon battle (no rewards)</button></div></div>';

    const canvas = U.$("[data-cv]", rootEl);
    const R = Render.create(canvas, world, { quality: pickQuality() });
    battle = {
      M, R, canvas, raf: 0, last: performance.now(), acc: 0, paused: false, keys: new Set(), sel: new Set(), pending: null,
      stick: { pitch: 0, roll: 0, yaw: 0 }, throttle: 0.7, touch: { active: false, x: 0, y: 0 }, mouse: { x: 0, y: 0, in: false, fire: false, ord: false },
      cam: { x: M.player.x, y: M.player.y, z: M.player.z, yaw: M.player.yaw, pitch: 0, roll: 0 }, camFar: false,
      frameMs: 16, slowT: 0, hudT: 0, lastNote: null, lastFeed: 0, shotsHeard: 0, hints: !st().tutorial, hintI: 0, hintT: 0,
    };
    U.$("[data-pgfx]", rootEl).value = R.q;
    M.autoDeploy = true;
    bindBattle();
    battle.raf = requestAnimationFrame(loop);
  }
  function endBattleLoop() {
    if (!battle) return;
    cancelAnimationFrame(battle.raf);
    (battle.unbind || []).forEach((f) => f());
    battle.unbind = [];
  }

  const HINTS = [
    "Bank with A / D (or ← →) to turn. Pull up with W or ↑ while banked to turn tighter.",
    "Space fires the guns. Aim the green reticle at the red lead marker ahead of an enemy.",
    "B drops rockets or bombs on enemy ground units. They reload after a while.",
    "Shift and Ctrl set the throttle. Climbing costs speed; diving builds it.",
    "Press M for the tactical map: select your units and order them to capture points.",
  ];

  function bindBattle() {
    const b = battle, M = b.M, cv = b.canvas, unbind = [];
    const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); unbind.push(() => t.removeEventListener(ev, fn, o)); };
    const typing = (e) => e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName);
    on(root, "keydown", (e) => {
      if (typing(e) || LC.UI.modalOpen()) return;
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(k)) e.preventDefault();
      if (k === "escape" || k === "p") { if (!b.M.over) togglePause(); return; }
      if (k === "m" || k === "tab") { toggleView(); return; }
      if (k === "v") { b.camFar = !b.camFar; return; }
      if (M.view === "map" && /^[1-7]$/.test(k)) { issue(COMMANDS[Number(k) - 1].id); return; }
      b.keys.add(k);
    });
    on(root, "keyup", (e) => b.keys.delete(e.key.toLowerCase()));
    on(root, "blur", () => b.keys.clear());
    on(root, "resize", () => b.R.resize());
    on(document, "visibilitychange", () => { if (document.hidden && !b.M.over) { b.paused = true; showPause(true); } });
    // mouse: flying (optional steering), clicking on the tactical map
    on(cv, "contextmenu", (e) => e.preventDefault());
    on(cv, "pointerdown", (e) => {
      if (M.view === "map") return mapDown(e);
      if (e.pointerType === "mouse") { if (e.button === 0) b.mouse.fire = true; if (e.button === 2) b.mouse.ord = true; }
    });
    on(root, "pointerup", (e) => { if (e.pointerType === "mouse") { b.mouse.fire = false; b.mouse.ord = false; } if (M.view === "map") mapUp(e); });
    on(cv, "pointermove", (e) => { const r = cv.getBoundingClientRect(); b.mouse.x = (e.clientX - r.left) / r.width; b.mouse.y = (e.clientY - r.top) / r.height; b.mouse.in = true; if (M.view === "map") mapMove(e); });
    on(cv, "pointerleave", () => { b.mouse.in = false; });
    // HUD buttons
    on(U.$("[data-view]", rootEl), "click", toggleView);
    on(U.$("[data-back-air]", rootEl), "click", toggleView);
    on(U.$("[data-pause]", rootEl), "click", togglePause);
    on(U.$("[data-resume]", rootEl), "click", togglePause);
    on(U.$("[data-pgfx]", rootEl), "change", (e) => { b.R.setQuality(e.target.value); st().settings.gfx = e.target.value; LC.Storage.save(); });
    on(U.$("[data-quit]", rootEl), "click", () => {
      LC.UI.confirm("Abandon the battle?", "<p>You'll return to the hangar with <b>no rewards</b> for this battle.</p>", "Abandon", true).then((ok) => { if (!ok) return; AGC.abandonStale(); endBattleLoop(); battle = null; renderHangar(); });
    });
    on(U.$("[data-selall]", rootEl), "click", () => { M.units.forEach((u) => { if (u.alive && u.team === "blue") b.sel.add(u.id); }); snd("click"); });
    on(U.$("[data-selnone]", rootEl), "click", () => { b.sel.clear(); b.pending = null; });
    U.$$("[data-cmd]", rootEl).forEach((x) => on(x, "click", () => issue(x.dataset.cmd)));
    U.$$("[data-deploy]", rootEl).forEach((x) => on(x, "click", () => {
      const r = Sim.deploy(M, x.dataset.deploy);
      if (!r.ok) { snd("error"); flash(r.reason); } else snd("good");
    }));
    on(U.$("[data-auto]", rootEl), "change", (e) => { M.autoDeploy = e.target.checked; });
    // touch controls
    const touchUI = U.$("[data-touch]", rootEl);
    const isTouch = root.matchMedia && root.matchMedia("(pointer: coarse)").matches;
    touchUI.hidden = !isTouch;
    if (isTouch) {
      const stick = U.$("[data-stick]", rootEl), knob = U.$("[data-knob]", rootEl);
      let sid = null, cx = 0, cy = 0;
      on(stick, "pointerdown", (e) => { sid = e.pointerId; const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; stick.setPointerCapture(sid); move(e); });
      const move = (e) => { if (e.pointerId !== sid) return; const r = stick.getBoundingClientRect().width / 2; const dx = U.clamp((e.clientX - cx) / r, -1, 1), dy = U.clamp((e.clientY - cy) / r, -1, 1); b.touch = { active: true, x: dx, y: dy }; knob.style.transform = "translate(" + dx * r * 0.6 + "px," + dy * r * 0.6 + "px)"; };
      on(stick, "pointermove", move);
      const end = (e) => { if (e.pointerId !== sid) return; sid = null; b.touch = { active: false, x: 0, y: 0 }; knob.style.transform = ""; };
      on(stick, "pointerup", end); on(stick, "pointercancel", end);
      const ts = U.$("[data-thrs]", rootEl), tk = U.$("[data-thrk]", rootEl);
      const setThr = (e) => { const r = ts.getBoundingClientRect(); b.throttle = U.clamp(1 - (e.clientY - r.top) / r.height, 0, 1); tk.style.bottom = b.throttle * 100 + "%"; };
      on(ts, "pointerdown", (e) => { ts.setPointerCapture(e.pointerId); setThr(e); });
      on(ts, "pointermove", (e) => { if (e.buttons || e.pressure) setThr(e); });
      const hold = (el, key) => { on(el, "pointerdown", (e) => { e.preventDefault(); b.keys.add(key); }); on(el, "pointerup", () => b.keys.delete(key)); on(el, "pointercancel", () => b.keys.delete(key)); on(el, "pointerleave", () => b.keys.delete(key)); };
      hold(U.$("[data-tfire]", rootEl), " "); hold(U.$("[data-tord]", rootEl), "b");
      U.$("[data-thrk]", rootEl).style.bottom = b.throttle * 100 + "%";
    }
    b.unbind = unbind;
  }

  function togglePause() {
    const b = battle; if (!b || b.M.over) return;
    b.paused = !b.paused; showPause(b.paused); snd("click");
  }
  function showPause(on) { const p = U.$("[data-pausemenu]", rootEl); if (p) p.hidden = !on; }
  function toggleView() {
    const b = battle; if (!b || b.M.over) return;
    const M = b.M;
    M.view = M.view === "air" ? "map" : "air";
    M.player.apx = null; M.player.apy = null;
    U.$("[data-tac]", rootEl).hidden = M.view !== "map";
    rootEl.classList.toggle("tac", M.view === "map");
    b.pending = null; updatePending();
    snd("radio");
  }
  function flash(text) { const n = U.$("[data-note]", rootEl); if (!n) return; n.textContent = text; n.className = "agc-h-note show bad"; clearTimeout(flash.t); flash.t = setTimeout(() => (n.className = "agc-h-note"), 2600); }

  /* ---------- Tactical map interaction ---------- */
  function mapBox() {
    const cv = battle.canvas, w = cv.width, h = cv.height, k = cv.width / (cv.clientWidth || cv.width);
    const wide = cv.clientWidth > 760, panel = wide ? Math.min(340, cv.clientWidth * 0.36) * k : 0;
    const avail = w - panel, hAvail = wide ? h : h * 0.58;
    const top = 52 * k; // room for the strength bars
    const s = Math.max(60, Math.min(avail - 24 * k, hAvail - top - 12 * k));
    return { x: Math.max(12 * k, (avail - s) / 2), y: top, s };
  }
  function toWorld(e) {
    const cv = battle.canvas, r = cv.getBoundingClientRect(), k = cv.width / r.width;
    const px = (e.clientX - r.left) * k, py = (e.clientY - r.top) * k, box = mapBox(), N = battle.M.N;
    return { px, py, x: (px - box.x) / box.s * N, y: (py - box.y) / box.s * N, k: box.s / N };
  }
  function pickAt(w) {
    const M = battle.M; let best = null, bd = 14 / w.k;
    M.units.forEach((u) => { if (!u.alive || u.team !== "blue") return; const d = Math.hypot(u.x - w.x, u.y - w.y); if (d < bd) { bd = d; best = u; } });
    return best;
  }
  function pointAt(w) {
    const M = battle.M; let best = null, bd = Infinity;
    M.points.forEach((p) => { const d = Math.hypot(p.x - w.x, p.y - w.y); if (d < Math.max(p.r, 16 / w.k) && d < bd) { bd = d; best = p; } });
    return best;
  }
  let drag = null;
  function mapDown(e) { drag = { a: toWorld(e), b: null, shift: e.shiftKey }; }
  function mapMove(e) { if (drag) drag.b = toWorld(e); battle.hover = battle.pending && battle.pending.needs === "point" ? pointAt(toWorld(e)) : null; }
  function mapUp(e) {
    if (!drag || !battle) return;
    const b = battle, M = b.M, w = toWorld(e);
    const d = drag; drag = null;
    if (b.pending) {
      let r;
      if (b.pending.needs === "point") { const p = pointAt(w); r = p ? Sim.command(M, Array.from(b.sel), b.pending.id, { point: p.id }) : { ok: false, reason: "Click a point or supply cache." }; }
      else { const u = pickAt(w); r = u ? Sim.command(M, Array.from(b.sel), "support", { unit: u.id }) : { ok: false, reason: "Click one of your units to support." }; }
      if (r.ok) { snd("radio"); flash(""); b.pending = null; updatePending(); } else { snd("error"); flash(r.reason); }
      return;
    }
    const big = d.b && Math.hypot(d.b.px - d.a.px, d.b.py - d.a.py) > 8;
    if (!d.shift) b.sel.clear();
    if (big) {
      const x0 = Math.min(d.a.x, w.x), x1 = Math.max(d.a.x, w.x), y0 = Math.min(d.a.y, w.y), y1 = Math.max(d.a.y, w.y);
      M.units.forEach((u) => { if (u.alive && u.team === "blue" && u.x >= x0 && u.x <= x1 && u.y >= y0 && u.y <= y1) b.sel.add(u.id); });
    } else { const u = pickAt(w); if (u) { if (d.shift && b.sel.has(u.id)) b.sel.delete(u.id); else b.sel.add(u.id); } }
    snd("click");
  }
  function issue(id) {
    const b = battle, M = b.M, c = COMMANDS.find((x) => x.id === id);
    if (!b.sel.size) { snd("error"); flash("Select some of your units first."); return; }
    if (c.needs) { b.pending = c; updatePending(); return; }
    const r = Sim.command(M, Array.from(b.sel), id);
    if (r.ok) { snd("radio"); } else { snd("error"); flash(r.reason); }
  }
  function updatePending() {
    const el = U.$("[data-pending]", rootEl); if (!el) return;
    const p = battle && battle.pending;
    el.hidden = !p;
    if (p) el.innerHTML = "<b>" + p.label + ":</b> " + (p.needs === "point" ? "click a point or supply cache on the map." : "click the friendly unit to support.") + ' <button type="button" data-pcancel>Cancel</button>';
    const cb = U.$("[data-pcancel]", el); if (cb) cb.onclick = () => { battle.pending = null; updatePending(); };
  }

  /* ---------- The loop ---------- */
  function readControls(dt) {
    const b = battle, M = b.M, p = M.player, k = b.keys, s = st().settings;
    const inv = s.invert ? -1 : 1, sens = s.sens;
    let tp = 0, tr = 0, ty = 0;
    if (k.has("w") || k.has("arrowup")) tp += 1;
    if (k.has("s") || k.has("arrowdown")) tp -= 1;
    if (k.has("a") || k.has("arrowleft")) tr -= 1;
    if (k.has("d") || k.has("arrowright")) tr += 1;
    if (k.has("q")) ty -= 1;
    if (k.has("e")) ty += 1;
    tp *= inv;
    if (b.touch.active) { tr = b.touch.x; tp = -b.touch.y * inv; }
    if (s.mouse && b.mouse.in && M.view === "air") {
      const dx = (b.mouse.x - 0.5) * 2, dy = (b.mouse.y - 0.5) * 2;
      const dz = (v) => (Math.abs(v) < 0.06 ? 0 : (v - Math.sign(v) * 0.06) / 0.94);
      if (!tr) tr = U.clamp(dz(dx) * 1.6, -1, 1);
      if (!tp) tp = U.clamp(-dz(dy) * 1.6, -1, 1) * inv;
    }
    const ease = Math.min(1, dt * 7);
    b.stick.pitch += (tp * sens - b.stick.pitch) * ease;
    b.stick.roll += (tr * sens - b.stick.roll) * ease;
    b.stick.yaw += (ty - b.stick.yaw) * ease;
    if (k.has("shift") || k.has("r")) b.throttle = Math.min(1, b.throttle + dt * 0.6);
    if (k.has("control") || k.has("f")) b.throttle = Math.max(0, b.throttle - dt * 0.6);
    const c = p.ctrl;
    c.pitch = U.clamp(b.stick.pitch, -1, 1); c.roll = U.clamp(b.stick.roll, -1, 1); c.yaw = b.stick.yaw; c.throttle = b.throttle;
    c.fire = M.view === "air" && (k.has(" ") || b.mouse.fire);
    c.drop = M.view === "air" && (k.has("b") || k.has("x") || b.mouse.ord);
  }
  function loop(now) {
    const b = battle; if (!b) return;
    b.raf = requestAnimationFrame(loop);
    const dtReal = Math.min(0.1, (now - b.last) / 1000); b.last = now;
    const M = b.M;
    if (!b.paused && !M.over) {
      readControls(dtReal);
      b.acc += dtReal;
      let n = 0;
      const shotsBefore = M.shots.length;
      while (b.acc >= 1 / 30 && n < 4) { Sim.step(M, 1 / 30); b.acc -= 1 / 30; n++; }
      if (n === 4) b.acc = 0;
      if (M.player.ctrl.fire && M.player.alive && !M.player.downT && M.shots.length > shotsBefore && (b.shotsHeard++ % 3 === 0)) snd("tick");
    }
    if (M.over && !b.ending) { b.ending = true; setTimeout(() => results(), 1400); }
    // camera follows the aircraft
    const p = M.player, cam = b.cam;
    const lag = Math.min(1, dtReal * 4.5);
    cam.yaw += Sim.wrap(p.yaw - cam.yaw) * lag;
    cam.pitch += (p.pitch * 0.75 - cam.pitch) * lag;
    cam.roll += (U.clamp(p.roll * 0.3, -0.3, 0.3) - cam.roll) * lag;
    const back = b.camFar ? 19 : 11, up = b.camFar ? 3.5 : 2.3;
    cam.x = p.x - Math.cos(cam.yaw) * Math.cos(cam.pitch) * back;
    cam.y = p.y - Math.sin(cam.yaw) * Math.cos(cam.pitch) * back;
    cam.z = p.z - Math.sin(cam.pitch) * back + up;
    const g = M.world.heightAt(cam.x, cam.y) + 2;
    if (cam.z < g) cam.z = g;
    const t0 = performance.now();
    if (M.view === "air") {
      b.R.frame(M, cam);
      Render.hud(b.R, M);
      const ctx = b.R.ctx, cw = b.canvas.width, ch = b.canvas.height, sc = cw < 900 ? 0.75 : 1;
      Render.radar(ctx, M, cw - 105 * sc, ch - 105 * sc, 88 * sc, M.t);
    } else {
      const ctx = b.R.ctx, cw = b.canvas.width, ch = b.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#0a121b"; ctx.fillRect(0, 0, cw, ch);
      Render.tactical(ctx, M, mapBox(), b.sel, M.t, b.hover && { point: b.hover.id });
      if (drag && drag.b && !b.pending) { ctx.strokeStyle = "rgba(255,210,74,.9)"; ctx.setLineDash([4, 3]); ctx.strokeRect(drag.a.px, drag.a.py, drag.b.px - drag.a.px, drag.b.py - drag.a.py); ctx.setLineDash([]); }
    }
    // auto graphics: step down if frames are slow for a few seconds
    const ft = performance.now() - t0 + 4;
    b.frameMs = b.frameMs * 0.95 + ft * 0.05;
    if (st().settings.gfx === "auto" && M.view === "air") {
      b.slowT = b.frameMs > 30 ? b.slowT + dtReal : 0;
      if (b.slowT > 3 && b.R.q !== "low") { b.R.setQuality(b.R.q === "high" ? "medium" : "low"); b.slowT = 0; b.frameMs = 16; flash("Graphics lowered to keep the game smooth."); const sel = U.$("[data-pgfx]", rootEl); if (sel) sel.value = b.R.q; }
    }
    b.hudT -= dtReal;
    if (b.hudT <= 0) { b.hudT = 0.1; updateHud(); }
  }

  function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  function updateHud() {
    const b = battle, M = b.M, p = M.player, $ = (s) => U.$(s, rootEl);
    $("[data-sb]").textContent = Math.round(M.strength.blue); $("[data-sr]").textContent = Math.round(M.strength.red);
    $("[data-sbb]").style.width = M.strength.blue / 10 + "%"; $("[data-srb]").style.width = M.strength.red / 10 + "%";
    $("[data-clock]").textContent = fmtTime(M.timeLimit - M.t);
    // objective card
    const op = M.op;
    let oh;
    if (op && op.state === "active") {
      const left = op.dur - (M.t - op.t0);
      const prog = op.type === "airfield" || op.type === "protect" ? Math.min(1, (M.t - op.t0) / op.dur) : op.need ? op.count / op.need : 0;
      oh = '<span class="agc-eyebrow">Objective ' + (M.opIndex + 1) + " of " + M.opPlan.length + " · " + fmtTime(left) + "</span><b>" + esc(op.name) + "</b><small>" + esc(op.text) + '</small><div class="agc-bar"><i style="width:' + Math.round(prog * 100) + '%"></i></div>' +
        (op.type === "capture" ? "<small>" + op.targets.map((id) => { const pt = M.points.find((x) => x.id === id); return '<em class="' + (pt.owner || "none") + '">' + id + "</em>"; }).join(" ") + "</small>" : "");
    } else if (M.opIndex < M.opPlan.length - 1) oh = '<span class="agc-eyebrow">Next objective in ' + Math.max(0, Math.ceil(M.opGap)) + "s</span><b>Hold the line</b>";
    else oh = '<span class="agc-eyebrow">All objectives issued</span><b>Break their strength</b><small>Hold more points than the enemy to drain it.</small>';
    oh += '<div class="agc-ptrow">' + M.points.filter((x) => x.kind === "point").map((x) => '<em class="' + (x.owner || "none") + (x.contested ? " contest" : "") + '">' + x.id + "</em>").join("") + "</div>";
    $("[data-obj]").innerHTML = oh;
    // feed
    $("[data-feed]").innerHTML = M.feed.filter((f) => M.t - f.t < 12).slice(-5).map((f) => '<li class="' + f.team + '">' + esc(f.text) + "</li>").join("");
    // notices
    const last = M.notes[M.notes.length - 1];
    if (last && last !== b.lastNote) {
      b.lastNote = last;
      const n = $("[data-note]"); n.textContent = last.text; n.className = "agc-h-note show " + last.kind;
      clearTimeout(flash.t); flash.t = setTimeout(() => (n.className = "agc-h-note"), last.kind === "objective" ? 6500 : 4000);
      snd(last.kind === "good" ? "good" : last.kind === "bad" ? "bad" : "radio");
    }
    // status
    const alive = p.alive && !p.downT;
    $("[data-spd]").textContent = Math.round(p.speed * 36) + " km/h";
    $("[data-alt]").textContent = Math.round(Math.max(0, p.agl || 0) * 10) + " m";
    $("[data-thr]").style.width = Math.round(p.throttle * 100) + "%";
    $("[data-heat]").style.width = Math.round(p.heat * 100) + "%"; $("[data-heat]").classList.toggle("over", p.over);
    $("[data-hp]").style.width = Math.max(0, p.hp / p.def.hp * 100) + "%";
    $("[data-ordl]").textContent = p.def.ord.kind === "bombs" ? "BMB" : p.def.ord.kind === "rockets" ? "RKT" : "ORD";
    $("[data-ord]").textContent = p.def.ord.count ? (p.ord ? p.ord + " / " + p.def.ord.count : "reload " + Math.ceil(p.def.ord.reload - p.ordT) + "s") : "none";
    const dc = $("[data-dmg]"); const dctx = dc.getContext("2d"); dctx.clearRect(0, 0, 100, 92); Render.damageCard(dctx, M, 0, 2, 100);
    // warnings
    let warn = "";
    if (alive) {
      if (p.stall) warn = "STALL · lower the nose";
      else if (p.agl < 30 && p.vz < -2) warn = "PULL UP";
      else if (p.outT > 0) warn = "LEAVING THE BATTLE AREA · turn back";
      else if (p.over) warn = "GUNS OVERHEATED";
    }
    $("[data-warn]").textContent = warn; $("[data-warn]").classList.toggle("show", !!warn);
    const dead = $("[data-dead]");
    dead.hidden = alive || M.over;
    if (!alive && !M.over) dead.innerHTML = "<b>Aircraft lost</b><span>You bailed out safely. " + (p.respawn ? "A new aircraft is ready in " + Math.max(0, Math.ceil(p.respawn - M.t)) + "s." : "Preparing a new aircraft…") + "</span><small>Your army keeps fighting. Press M to command it.</small>";
    // tactical panel
    if (M.view === "map") {
      $("[data-cp]").textContent = "CP " + Math.floor(M.cp.blue);
      const list = M.units.filter((u) => u.alive && b.sel.has(u.id));
      b.sel.forEach((id) => { if (!M.units.some((u) => u.id === id && u.alive)) b.sel.delete(id); });
      $("[data-sel]").innerHTML = list.length ? '<ul class="agc-sellist">' + list.slice(0, 8).map((u) => '<li><span class="g">' + UNIT_GLYPH[u.cls] + "</span>" + esc(u.def.short) + '<i class="hp"><s style="width:' + Math.round(u.hp / u.maxHp * 100) + '%"></s></i><small>' + esc(u.order.type) + (u.order.point ? " " + u.order.point : "") + "</small></li>").join("") + (list.length > 8 ? "<li>+" + (list.length - 8) + " more</li>" : "") + "</ul>" : "No units selected. Click a unit or drag a box around several.";
      U.$$("[data-deploy]", rootEl).forEach((x) => { const d = AGC.unitDef(x.dataset.deploy); if (st().units[d.id]) x.classList.toggle("cant", M.cp.blue < d.deploy); });
    }
    // first-battle hints
    if (b.hints && M.view === "air" && b.hintI < HINTS.length) {
      const h = $("[data-hint]");
      if (M.t > 2 + b.hintI * 9) { h.hidden = false; h.textContent = HINTS[b.hintI]; if (M.t > 2 + (b.hintI + 1) * 9) b.hintI++; }
    } else $("[data-hint]").hidden = true;
  }

  /* ================= Results ================= */
  function results() {
    const b = battle; if (!b) return;
    endBattleLoop();
    const M = b.M, r = M.result;
    const pay = AGC.finishBattle(r);
    st().tutorial = true; LC.Storage.save();
    battle = null;
    rootEl.className = "agc agc-results " + (r.win ? "win" : "loss");
    const rows = [["Score", U.num(r.score)], ["Aircraft shot down", r.kills], ["Ground units hit from the air", r.groundKills], ["Points captured", r.captures], ["Objectives", r.objectives + " / " + r.objTotal], ["Recon areas", r.recon], ["Reinforcements", r.deployed], ["Aircraft lost", r.deaths], ["Flight time", Math.floor(r.flightSecs / 60) + "m " + (r.flightSecs % 60) + "s"], ["Battle length", fmtTime(r.secs)]];
    const rw = pay.ok ? pay.rewards : null;
    rootEl.innerHTML = '<div class="agc-res"><div class="agc-res-banner"><span class="agc-eyebrow">' + esc(AGC.mapDef(r.map).name) + " · " + esc(r.reason) + "</span><h1>" + (r.win ? "VICTORY" : "DEFEAT") + "</h1></div>" +
      '<div class="agc-res-grid"><section class="agc-panel"><span class="agc-eyebrow">Your battle</span><div class="agc-statgrid">' + rows.map(([k, v]) => "<div><b>" + v + "</b><span>" + k + "</span></div>").join("") + "</div></section>" +
      '<section class="agc-panel agc-rew"><span class="agc-eyebrow">Rewards</span>' + (rw ? '<div class="agc-rew-big"><div><b data-count="' + rw.xp + '">0</b><span>XP</span></div><div><b data-count="' + rw.merit + '">0</b><span>Merit</span></div></div>' +
        '<p class="agc-muted">Includes ' + (r.win ? "the victory bonus" : "a participation reward") + " and " + rw.participation + " XP for time in battle.</p>" +
        '<div class="agc-rankprog">' + rankBadge(pay.after.index) + '<div><b>' + esc(pay.after.name) + (pay.rankUp ? ' <em class="agc-up">RANK UP</em>' : "") + '</b><div class="agc-bar"><i style="width:' + Math.round(pay.before.index === pay.after.index ? pay.before.pct * 100 : 0) + '%" data-to="' + Math.round(pay.after.pct * 100) + '"></i></div><small>' + U.num(pay.after.xp) + (pay.after.next ? " / " + U.num(pay.after.next.xp) + " XP" : " XP") + "</small></div></div>" +
        (pay.unlocks.length ? '<div class="agc-unlocks"><span class="agc-eyebrow">Now available</span><ul>' + pay.unlocks.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul></div>" : "") +
        (pay.challenges.length ? '<div class="agc-unlocks"><span class="agc-eyebrow">Daily challenge complete</span><ul>' + pay.challenges.map((c) => "<li>" + esc(c.text) + " · claim it in the hangar</li>").join("") + "</ul></div>" : "") +
        (pay.achievements.length ? '<div class="agc-unlocks"><span class="agc-eyebrow">Achievements</span><ul>' + pay.achievements.map((a) => "<li>" + ICON.star + " " + esc(a.name) + "</li>").join("") + "</ul></div>" : "")
        : '<p class="agc-muted">' + esc(pay.reason) + "</p>") + "</section></div>" +
      '<div class="agc-res-acts"><button type="button" class="agc-btn ghost" data-hangar>Back to the hangar</button><button type="button" class="agc-btn battle sm" data-again><span>FIGHT AGAIN</span></button></div></div>';
    snd(r.win ? "levelup" : "lose");
    if (pay.ok && pay.rankUp) setTimeout(() => snd("achieve"), 900);
    // count-up and bar fill
    U.$$("[data-count]", rootEl).forEach((el) => { const to = Number(el.dataset.count), t0 = performance.now(); const tick = (now) => { const k = Math.min(1, (now - t0) / 1200); el.textContent = U.num(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    setTimeout(() => U.$$("[data-to]", rootEl).forEach((i) => (i.style.width = i.dataset.to + "%")), 300);
    U.$("[data-hangar]", rootEl).addEventListener("click", () => { tab = "hangar"; renderHangar(); });
    U.$("[data-again]", rootEl).addEventListener("click", () => matchmaking());
  }

  AGC.UI = { show, hide, canLeave, _battle: () => battle, _mapBox: () => mapBox() };
})(typeof window !== "undefined" ? window : globalThis);
