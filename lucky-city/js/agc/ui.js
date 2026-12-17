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
    dropViewer();
    if (battle) endBattleLoop();
    battle = null;
    if (AGC.MPUI) AGC.MPUI.shutdown();
  }
  function canLeave() {
    if (battle && battle.net && !battle.M.over) {
      return LC.UI.confirm("Leave the battle?", "<p>You'll leave the room. Your team carries on without you, and there are <b>no rewards</b> for this battle.</p>", "Leave battle", true).then((ok) => {
        if (ok) { AGC.abandonStale(); endBattleLoop(); battle = null; AGC.MPUI.leaveRoom(); }
        return ok;
      });
    }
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
  const TABS = [["hangar", "Hangar"], ["mp", "Multiplayer"], ["forces", "Ground forces"], ["maps", "Maps"], ["career", "Career"], ["settings", "Settings"]];
  function renderHangar() {
    stopPreview();
    rootEl.className = "agc agc-hangar";
    rootEl.innerHTML = topbar() + '<nav class="agc-tabs">' + TABS.map(([id, n]) => '<button type="button" data-tab="' + id + '" class="' + (tab === id ? "on" : "") + (id === "mp" ? " mp" : "") + '">' + n + "</button>").join("") + "</nav>" + '<div class="agc-body" data-body></div>';
    U.$$("[data-tab]", rootEl).forEach((b) => b.addEventListener("click", () => { tab = b.dataset.tab; snd("click"); renderHangar(); }));
    const body = U.$("[data-body]", rootEl);
    if (tab !== "mp" && AGC.MPUI) AGC.MPUI.away();
    ({ hangar: tabHangar, mp: (b) => AGC.MPUI.render(b), forces: tabForces, maps: tabMaps, career: tabCareer, settings: tabSettings })[tab](body);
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
      '<section class="agc-showcase"><div class="agc-pad"><canvas class="agc-preview" width="520" height="300" data-preview></canvas><div class="agc-pad-grid"></div><span class="agc-pad-hint">Drag to rotate · scroll or pinch to zoom</span></div>' +
      '<div class="agc-acinfo"><div class="agc-acname"><span class="agc-eyebrow">' + esc(ac.role) + "</span><h2>" + esc(ac.name) + "</h2><p>" + esc(ac.desc) + "</p></div>" +
      '<div class="agc-spec">' + statBars(ac.stats) +
      (() => { const u = owned ? AGC.upgraded(ac) : ac; return '<dl class="agc-dl"><dt>Speed</dt><dd>' + Math.round(u.stall * 36) + "–" + Math.round(u.max * 36) + " km/h</dd><dt>Guns</dt><dd>" + (Math.round(u.gun.rate * 10) / 10) + " rounds/s</dd><dt>Ordnance</dt><dd>" + (u.ord.count ? u.ord.count + " " + u.ord.kind : "None") + "</dd><dt>Airframe</dt><dd>" + u.hp + " HP</dd></dl></div>"; })() +
      (owned ? '<div class="agc-upg"><span class="agc-eyebrow">Upgrades</span>' + AGC.UPGRADES.map((g) => {
        const n = AGC.upgLevel(ac.id, g.id), cost = g.costs[n];
        return '<div class="agc-upg-row"><div><b>' + esc(g.name) + "</b><small>" + esc(g.desc) + '</small></div><i class="agc-pips">' + [1, 2, 3].map((x) => '<b class="' + (x <= n ? "on" : "") + '"></b>').join("") + "</i>" +
          (n >= 3 ? '<span class="agc-chip ok">MAX</span>' : '<button type="button" class="agc-btn sm' + (st().merit >= cost ? " gold" : "") + '" data-upg="' + g.id + '">' + merit(cost) + "</button>") + "</div>";
      }).join("") + "</div>" : "") +
      '<div class="agc-look"><div><span class="agc-eyebrow">Paint scheme</span><div class="agc-swatches">' + AGC.PAINTS.map((p) => {
        const has = !!a.paints[p.id], lock = rk < p.rank;
        return '<button type="button" class="agc-sw' + (lk.paint === p.id ? " on" : "") + (has ? "" : " locked") + '" data-paint="' + p.id + '" title="' + esc(p.name) + (has ? "" : lock ? " · " + AGC.RANKS[p.rank].name : " · " + p.cost + " Merit") + '" style="--a:' + p.c[0] + ";--b:" + p.c[1] + ";--c:" + p.c[2] + '"' + (owned ? "" : " disabled") + "></button>";
      }).join("") + "</div></div>" +
      '<div><span class="agc-eyebrow">Tail emblem</span><div class="agc-emblems">' + AGC.EMBLEMS.map((e) => '<button type="button" class="agc-em' + (lk.emblem === e.id ? " on" : "") + (rk < e.rank ? " locked" : "") + '" data-emblem="' + e.id + '" title="' + esc(e.name) + (rk < e.rank ? " · " + AGC.RANKS[e.rank].name : "") + '"' + (owned && rk >= e.rank ? "" : " disabled") + ">" + ICON[e.id] + "</button>").join("") + "</div></div></div>" +
      '<div class="agc-acts">' + (owned ? (a.selected === ac.id ? '<span class="agc-chip ok">Selected for battle</span>' : '<button type="button" class="agc-btn" data-select>Fly this aircraft</button>') :
        '<button type="button" class="agc-btn gold" data-buy' + (chk.ok ? "" : " disabled") + ">Unlock for " + U.num(ac.cost) + " Merit</button>" + (chk.ok ? "" : '<small class="agc-why">' + esc(chk.reason) + "</small>")) + "</div></div></section>" +
      '<aside class="agc-deploy"><div class="agc-mapcard" data-gomaps><canvas width="220" height="220" data-mapmini></canvas><div><span class="agc-eyebrow">Next battle</span><b>' + esc(map.name) + "</b><small>" + esc(map.desc) + "</small></div></div>" +
      '<button type="button" class="agc-btn battle" data-battle><span>TO BATTLE</span><small>' + esc(AGC.aircraft(a.selected).name) + " · " + esc(map.name) + "</small></button>" +
      '<button type="button" class="agc-btn mpgo" data-gomp><span>MULTIPLAYER</span><small>Team battles with your class · join with a room code</small></button>' +
      '<p class="agc-note">Solo battles are against computer-controlled pilots and run on this device. Nothing here uses real money.</p>' +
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
    U.$$("[data-upg]", body).forEach((b) => b.addEventListener("click", () => {
      const g = AGC.UPGRADES.find((x) => x.id === b.dataset.upg), n = AGC.upgLevel(ac.id, g.id);
      LC.UI.confirm(esc(g.name) + " level " + (n + 1) + "?", "<p>Spend " + U.num(g.costs[n]) + " Merit on the " + esc(ac.name) + ". " + esc(g.desc) + "</p>", "Upgrade").then((ok) => {
        if (!ok) return;
        const r = AGC.buyUpgrade(ac.id, g.id);
        if (!r.ok) { snd("error"); LC.UI.toast(r.reason, { type: "error" }); return; }
        snd("levelup"); LC.UI.toast(g.name + " is now level " + r.level + ".", { title: ac.name, icon: "jet", type: "gold" }); renderHangar();
      });
    }));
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
    U.$("[data-gomp]", body).addEventListener("click", () => { tab = "mp"; snd("click"); renderHangar(); });
    // previews
    const pc = U.$("[data-preview]", body);
    startPreview(pc, ac);
    mapThumb(U.$("[data-mapmini]", body), map);
  }
  /* The hangar's 3D viewer keeps one WebGL canvas across hangar re-renders (a paint click doesn't
     rebuild the GPU state), and frees it when the hangar is left. */
  let viewer = null, viewerCanvas = null;
  function bindViewer(cv) {
    const pts = new Map();
    let pinch = 0;
    cv.addEventListener("pointerdown", (e) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } });
    cv.addEventListener("pointermove", (e) => {
      const p = pts.get(e.pointerId); if (!p || !viewer) return;
      if (pts.size === 2) {
        const [a, b2] = Array.from(pts.values()), d = Math.hypot(a.x - b2.x, a.y - b2.y);
        p.x = e.clientX; p.y = e.clientY;
        const [c, d2] = Array.from(pts.values()), nd = Math.hypot(c.x - d2.x, c.y - d2.y);
        if (pinch && d > 0) viewer.zoom(d / nd);
        pinch = nd; return;
      }
      viewer.drag(e.clientX - p.x, e.clientY - p.y); p.x = e.clientX; p.y = e.clientY;
    });
    const up = (e) => { pts.delete(e.pointerId); pinch = 0; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", (e) => { if (!viewer) return; e.preventDefault(); viewer.zoom(e.deltaY > 0 ? 1.08 : 0.93); }, { passive: false });
  }
  function dropViewer() { stopPreview(); if (viewer) viewer.destroy(); viewer = null; viewerCanvas = null; }
  function startPreview(canvas, ac) {
    stopPreview();
    if (AGC.Render3D && AGC.Render3D.supported() && st().settings.gfx !== "low") {
      if (viewer && viewerCanvas) { canvas.replaceWith(viewerCanvas); canvas = viewerCanvas; }
      else { viewer = AGC.Render3D.viewer(canvas); if (viewer) { viewerCanvas = canvas; bindViewer(canvas); } }
    }
    if (viewer) {
      const lk = AGC.look(ac.id), paint = AGC.PAINTS.find((p) => p.id === lk.paint) || AGC.PAINTS[0];
      viewer.set(ac, paint, lk.emblem, "blue");
      const pad = canvas.closest(".agc-pad"); if (pad) pad.classList.add("gl");
      const loop3 = (now) => { viewer.frame(now); previewRaf = requestAnimationFrame(loop3); };
      previewRaf = requestAnimationFrame(loop3);
      return;
    }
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
    dropViewer();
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

  /** Weather for a battle: mostly fair, sometimes clear, hazy, overcast or rainy (the starter map stays bright). */
  function pickWeather(map, seed) {
    const r = ((seed * 2654435761) >>> 0) / 4294967296;
    if (map.id === "saltmere" && st().stats.matches < 3) return r < 0.5 ? "fair" : "clear";
    return r < 0.28 ? "clear" : r < 0.62 ? "fair" : r < 0.77 ? "hazy" : r < 0.9 ? "overcast" : "rain";
  }
  const TIME_NAMES = { day: "Midday", dusk: "Dusk", morning: "Morning" };
  function briefing(map, ac, world) {
    const seed = (Date.now() ^ (st().seq * 2654435761)) >>> 0;
    const weather = pickWeather(map, seed), W = AGC.Render3D ? AGC.Render3D.WEATHER[weather] : null;
    const a = st();
    const preM = Sim.create({ world, map, aircraft: ac, seed, rank: AGC.rankInfo().index, units: a.units, id: 0 });
    rootEl.className = "agc agc-brief";
    rootEl.innerHTML = '<div class="agc-brief-grid"><div class="agc-brief-map"><canvas width="560" height="560" data-bmap></canvas></div>' +
      '<div class="agc-brief-text"><span class="agc-eyebrow">Operation briefing</span><h2>' + esc(map.name) + "</h2><p>" + esc(map.desc) + "</p>" +
      '<ul class="agc-brief-list"><li><b>Enemy commander</b><span>Intelligence expects an <em>' + preM.personality + "</em> commander.</span></li>" +
      "<li><b>First objective</b><span>" + esc(Sim.OP_NAMES.capture) + ": take and hold the two central points. Three more objectives follow, chosen as the battle unfolds.</span></li>" +
      "<li><b>Victory</b><span>Break the enemy's strength (1,000) or have more left after " + Math.round(Sim.MATCH_SECS / 60) + " minutes. Held points, objectives and losses all move it.</span></li>" +
      (W ? "<li><b>Conditions</b><span>" + esc(TIME_NAMES[map.time] || "Day") + " · " + esc(W.name) + "</span></li>" : "") +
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
    U.$("[data-launch]", rootEl).addEventListener("click", () => { cancelAnimationFrame(raf); snd("whoosh"); startBattle(map, ac, world, seed, weather); });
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
  /** A multiplayer battle: the same cockpit, HUD and renderers, fed by the server (net: an AGC.MP.NetMatch). */
  function startNetBattle(net, weather) {
    dropViewer();
    if (battle) { endBattleLoop(); battle = null; }
    const M = net.M;
    startBattle(M.map, M.player.def, M.world, M.seed, weather, net);
  }
  function startBattle(map, ac, world, seed, weather, net) {
    const a = st();
    const id = AGC.startBattle(map.id);
    const M = net ? net.M : Sim.create({ world, map, aircraft: AGC.upgraded ? AGC.upgraded(ac) : ac, seed, rank: AGC.rankInfo().index, units: a.units, id, playerName: LC.state.profile.name || "You" });
    rootEl.className = "agc agc-battle";
    rootEl.innerHTML =
      '<canvas class="agc-canvas" data-cv></canvas>' +
      '<div class="agc-hud" data-hud>' +
      '<div class="agc-h-top' + (net ? " mp me-" + M.player.team : "") + '"><div class="agc-str blue">' + (net ? "<em>BLUE</em>" : "") + '<b data-sb>1000</b><i><s data-sbb></s></i></div><div class="agc-clock" data-clock>12:00</div><div class="agc-str red"><i><s data-srb></s></i><b data-sr>1000</b>' + (net ? "<em>RED</em>" : "") + "</div></div>" +
      (net ? '<div class="agc-h-net" data-net></div><div class="agc-h-recon" data-recon hidden><b>Connection lost</b><span>Reconnecting… your aircraft circles your airfield on autopilot until you are back.</span></div>' : "") +
      '<div class="agc-h-obj" data-obj></div>' +
      '<ul class="agc-h-feed" data-feed></ul>' +
      '<div class="agc-h-note" data-note></div>' +
      '<div class="agc-h-status" data-status><canvas width="100" height="92" data-dmg></canvas><dl><dt>SPD</dt><dd data-spd>0</dd><dt>ALT</dt><dd data-alt>0</dd><dt>THR</dt><dd><span class="agc-thr"><i data-thr></i></span></dd><dt>GUN</dt><dd><span class="agc-heat"><i data-heat></i></span></dd><dt data-ordl>ORD</dt><dd data-ord>–</dd></dl><div class="agc-hp"><i data-hp></i></div></div>' +
      '<canvas class="agc-h-radar" width="190" height="190" data-radar></canvas>' +
      '<div class="agc-h-warn" data-warn></div>' +
      '<div class="agc-h-dead" data-dead hidden></div>' +
      '<div class="agc-h-btns"><button type="button" class="agc-hb" data-sbtn title="Scoreboard (hold Tab)">≡</button><button type="button" class="agc-hb" data-view>MAP <kbd>M</kbd></button><button type="button" class="agc-hb" data-pause>❚❚</button></div>' +
      '<div class="agc-h-hint" data-hint hidden></div>' +
      '<div class="agc-h-pops" data-pops></div><div class="agc-h-banner" data-banner></div>' +
      "</div>" +
      '<div class="agc-score" data-score hidden></div>' +
      '<div class="agc-cine" data-cine><i></i><i></i><div class="agc-cine-title" data-ctitle></div></div>' +
      '<aside class="agc-tac" data-tac hidden><div class="agc-tac-head"><b>Tactical command</b><span data-cp>CP 0</span></div>' +
      '<div class="agc-tac-sel" data-sel>No units selected. Click a unit or drag a box around several.</div>' +
      '<div class="agc-tac-quick"><button type="button" data-selall>Select all</button><button type="button" data-selnone>Clear</button></div>' +
      '<div class="agc-tac-cmds">' + COMMANDS.map((c) => '<button type="button" data-cmd="' + c.id + '" title="' + esc(c.help) + '"><kbd>' + c.key + "</kbd>" + c.label + "</button>").join("") + "</div>" +
      '<div class="agc-tac-pending" data-pending hidden></div>' +
      '<div class="agc-tac-head sub"><b>Reinforcements</b><label class="agc-auto"><input type="checkbox" data-auto checked> Auto</label></div>' +
      '<div class="agc-tac-deploy">' + AGC.UNITS.map((u) => '<button type="button" data-deploy="' + u.id + '"' + (a.units[u.id] ? "" : " disabled") + '><span>' + UNIT_GLYPH[u.id] + "</span>" + esc(u.short) + "<small>" + (a.units[u.id] ? u.deploy + " CP" : "Locked") + "</small></button>").join("") + "</div>" +
      '<button type="button" class="agc-btn sm" data-back-air>Back to the cockpit <kbd>M</kbd></button></aside>' +
      '<div class="agc-touch" data-touch hidden><div class="agc-stick" data-stick><i data-knob></i></div><div class="agc-thrslider" data-thrs><i data-thrk></i><span>THR</span></div><button type="button" class="agc-tb fire" data-tfire>FIRE</button><button type="button" class="agc-tb ord" data-tord>ORD</button></div>' +
      '<div class="agc-pause" data-pausemenu hidden><div class="agc-panel"><h2>' + (net ? "Menu" : "Paused") + "</h2>" + (net ? '<p class="agc-muted">The battle carries on while this menu is open.</p>' : "") + '<button type="button" class="agc-btn" data-resume>Resume</button><label class="agc-inline">Graphics <select data-pgfx>' + ["low", "medium", "high"].map((g) => "<option>" + g + "</option>").join("") + '</select></label><button type="button" class="agc-btn ghost" data-quit>' + (net ? "Leave the battle" : "Abandon battle (no rewards)") + "</button></div></div>";

    const canvas = U.$("[data-cv]", rootEl);
    const q = pickQuality();
    let R = null;
    if (AGC.Render3D && AGC.Render3D.supported()) {
      try { R = AGC.Render3D.create(canvas, world, { quality: q, weather: weather || "fair", auto: a.settings.gfx === "auto" }); }
      catch (e) { R = null; if (window.console) console.warn("3D renderer failed, using 2D:", e); U.$$(".agc-gl", rootEl).forEach((n) => n.remove()); }
    }
    if (!R) R = Render.create(canvas, world, { quality: q });
    rootEl.classList.toggle("gl", !!R.gl);
    battle = {
      intro: R.gl ? 3.8 : 0, introLen: 3.8, outro: 0, fov: 1.12, shake: 0, g: 1, gv: null, prev: Object.assign({}, M.stats), score: false,
      M, R, canvas, raf: 0, last: performance.now(), acc: 0, paused: false, keys: new Set(), sel: new Set(), pending: null,
      stick: { pitch: 0, roll: 0, yaw: 0 }, throttle: 0.7, touch: { active: false, x: 0, y: 0 }, mouse: { x: 0, y: 0, in: false, fire: false, ord: false },
      cam: { x: M.player.x, y: M.player.y, z: M.player.z, yaw: M.player.yaw, pitch: 0, roll: 0 }, camFar: false,
      frameMs: 16, slowT: 0, hudT: 0, lastNote: null, lastFeed: 0, shotsHeard: 0, hints: !st().tutorial && !net, hintI: 0, hintT: 0,
      net: net || null, rewardId: id, bigMap: false, deadHtml: "",
    };
    U.$("[data-pgfx]", rootEl).value = R.q;
    if (!net) M.autoDeploy = true;
    bindBattle();
    if (battle.intro > 0) {
      rootEl.classList.add("cine");
      const wi = R.weatherInfo ? R.weatherInfo() : null;
      U.$("[data-ctitle]", rootEl).innerHTML = '<span class="agc-eyebrow">' + esc(TIME_NAMES[map.time] || "Day") + (wi ? " · " + esc(wi.name) : "") + "</span><h2>" + esc(map.name) + "</h2><small>" + esc(ac.name) + " · " + (net ? (M.player.team === "blue" ? "Blue" : "Red") + " team · " + M.aircraft.filter((x) => x.human).length + " pilots" : esc(Sim.OP_NAMES.capture)) + "</small><em>Press any key to skip</em>";
    }
    battle.raf = requestAnimationFrame(loop);
  }
  function endBattleLoop() {
    if (!battle) return;
    cancelAnimationFrame(battle.raf);
    if (battle.R && battle.R.destroy) battle.R.destroy();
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
      if (b.intro > 0.6) b.intro = 0.6;
      if (k === "tab") { showScore(true); return; }
      if (k === "escape" || k === "p") { if (!b.M.over) togglePause(); return; }
      if (b.net && b.M.player && !b.M.player.alive && /^[1-4]$/.test(k)) { const f = myFields()[Number(k) - 1]; if (f) chooseField(f.key); return; }
      if (k === "m") { toggleView(); return; }
      if (k === "v") { b.camFar = !b.camFar; return; }
      if (M.view === "map" && /^[1-7]$/.test(k)) { issue(COMMANDS[Number(k) - 1].id); return; }
      b.keys.add(k);
    });
    on(root, "keyup", (e) => { const k = e.key.toLowerCase(); b.keys.delete(k); if (k === "tab") showScore(false); });
    on(cv, "pointerdown", () => { if (b.intro > 0.6) b.intro = 0.6; });
    on(U.$("[data-sbtn]", rootEl), "click", () => showScore(!b.score));
    on(root, "blur", () => { b.keys.clear(); showScore(false); });
    on(root, "resize", () => b.R.resize());
    on(document, "visibilitychange", () => { if (document.hidden && !b.M.over && !b.net) { b.paused = true; showPause(true); } });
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
      if (b.net) { canLeave().then((ok) => { if (ok) { tab = "mp"; renderHangar(); } }); return; }
      LC.UI.confirm("Abandon the battle?", "<p>You'll return to the hangar with <b>no rewards</b> for this battle.</p>", "Abandon", true).then((ok) => { if (!ok) return; AGC.abandonStale(); endBattleLoop(); battle = null; renderHangar(); });
    });
    on(U.$("[data-selall]", rootEl), "click", () => { M.units.forEach((u) => { if (u.alive && u.team === "blue") b.sel.add(u.id); }); snd("click"); });
    on(U.$("[data-selnone]", rootEl), "click", () => { b.sel.clear(); b.pending = null; });
    U.$$("[data-cmd]", rootEl).forEach((x) => on(x, "click", () => issue(x.dataset.cmd)));
    const dead = U.$("[data-dead]", rootEl);
    on(dead, "click", (e) => { const f = e.target.closest("[data-field]"); if (f) chooseField(f.dataset.field); });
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
    if (b.net) { b.bigMap = !b.bigMap; snd("radio"); return; }
    const M = b.M;
    M.view = M.view === "air" ? "map" : "air";
    M.player.apx = null; M.player.apy = null;
    U.$("[data-tac]", rootEl).hidden = M.view !== "map";
    rootEl.classList.toggle("tac", M.view === "map");
    b.pending = null; updatePending();
    snd("radio");
  }
  /** Multiplayer: the airfields your team can take off from, and picking the one for your next aircraft. */
  function myFields() { const b = battle; if (!b || !b.net) return []; const t = b.M.player.team; return b.net.fields.filter((f) => f.team === t); }
  function chooseField(key) { const b = battle; if (!b || !b.net) return; b.net.conn.send({ t: "field", key }); b.M.player.spawnField = key; b.deadHtml = ""; snd("click"); }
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
    if (b.net) {
      if (!M.over) readControls(dtReal);
      const shotsBefore = M.shots.length;
      b.net.update(dtReal);
      if (M.player.ctrl.fire && M.player.predict && M.shots.length > shotsBefore && (b.shotsHeard++ % 3 === 0)) snd("tick");
    } else if (!b.paused && !M.over) {
      readControls(dtReal);
      b.acc += dtReal;
      let n = 0;
      const shotsBefore = M.shots.length;
      while (b.acc >= 1 / 30 && n < 4) { Sim.step(M, 1 / 30); b.acc -= 1 / 30; n++; }
      if (n === 4) b.acc = 0;
      if (M.player.ctrl.fire && M.player.alive && !M.player.downT && M.shots.length > shotsBefore && (b.shotsHeard++ % 3 === 0)) snd("tick");
    }
    if (M.over && !b.ending) {
      b.ending = true; b.outroYaw = Math.atan2(b.cam.y - M.player.y, b.cam.x - M.player.x);
      const word = b.net ? (M.result.winner === "draw" ? "DRAW" : M.result.winner === M.player.team ? "VICTORY" : "DEFEAT") : M.result && M.result.win ? "VICTORY" : "DEFEAT";
      if (b.R.gl) { rootEl.classList.add("cine", "outro"); U.$("[data-ctitle]", rootEl).innerHTML = '<span class="agc-eyebrow">' + esc(M.result ? M.result.reason : "") + "</span><h2>" + word + "</h2>"; showScore(false); }
      setTimeout(() => (b.net ? resultsMP() : results()), b.R.gl ? 3400 : 1400);
    }
    if (!M.over) popups();
    camera(dtReal);
    const p = M.player, cam = b.cam;
    const t0 = performance.now();
    if (M.view === "air") {
      b.R.frame(M, cam);
      if (b.intro <= 0 && !M.over) {
        Render.hud(b.R, M);
        instruments(b.R, M, b);
        const ctx = b.R.ctx, cw = b.canvas.width, ch = b.canvas.height, sc = cw < 900 ? 0.75 : 1;
        Render.radar(ctx, M, cw - 105 * sc, ch - 105 * sc, 88 * sc, M.t);
        if (b.bigMap) {
          const s = Math.min(cw, ch) * 0.82, x = (cw - s) / 2, y = (ch - s) / 2;
          ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "rgba(6,12,18,.78)"; ctx.fillRect(x - 8, y - 8, s + 16, s + 16);
          Render.tactical(ctx, M, { x, y, s }, new Set(), M.t);
        }
      }
      void p;
    } else {
      const ctx = b.R.ctx, cw = b.canvas.width, ch = b.canvas.height;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#0a121b"; ctx.fillRect(0, 0, cw, ch);
      Render.tactical(ctx, M, mapBox(), b.sel, M.t, b.hover && { point: b.hover.id });
      if (drag && drag.b && !b.pending) { ctx.strokeStyle = "rgba(255,210,74,.9)"; ctx.setLineDash([4, 3]); ctx.strokeRect(drag.a.px, drag.a.py, drag.b.px - drag.a.px, drag.b.py - drag.a.py); ctx.setLineDash([]); }
    }
    // auto graphics: the WebGL renderer scales its own resolution first; if frames stay slow, step down
    const ft = b.R.gl ? dtReal * 1000 : performance.now() - t0 + 4;
    b.frameMs = b.frameMs * 0.95 + ft * 0.05;
    if (st().settings.gfx === "auto" && M.view === "air" && b.intro <= 0) {
      b.slowT = b.frameMs > (b.R.gl ? 42 : 30) ? b.slowT + dtReal : 0;
      if (b.slowT > (b.R.gl ? 5 : 3) && b.R.q !== "low") { b.R.setQuality(b.R.q === "high" ? "medium" : "low"); b.slowT = 0; b.frameMs = 16; flash("Graphics lowered to keep the game smooth."); const sel = U.$("[data-pgfx]", rootEl); if (sel) sel.value = b.R.q; }
    }
    b.hudT -= dtReal;
    if (b.hudT <= 0) { b.hudT = 0.1; updateHud(); if (b.score) renderScore(); }
  }

  /* ---------- Camera: chase with smooth banking, a cinematic intro, and an orbit at the end ---------- */
  function lookAt(cam, x, y, z) { cam.yaw = Math.atan2(y - cam.y, x - cam.x); cam.pitch = Math.atan2(z - cam.z, Math.hypot(x - cam.x, y - cam.y)); }
  function camera(dt) {
    const b = battle, M = b.M, p = M.player, cam = b.cam, gl = !!b.R.gl;
    const sp = U.clamp(p.speed / p.def.max, 0, 1.3);
    const lag = Math.min(1, dt * 4.5);
    // chase pose
    b.cy = b.cy == null ? p.yaw : b.cy + Sim.wrap(p.yaw - b.cy) * lag;
    b.cp = b.cp == null ? p.pitch : b.cp + (p.pitch * 0.78 - b.cp) * lag;
    b.cr = b.cr == null ? 0 : b.cr + (U.clamp(p.roll * (gl ? 0.5 : 0.3), gl ? -0.62 : -0.3, gl ? 0.62 : 0.3) - b.cr) * Math.min(1, dt * 3.5);
    const back = (b.camFar ? 20 : 11.5) + (gl ? sp * 1.8 : 0), up = b.camFar ? 3.6 : 2.4;
    const chase = { x: p.x - Math.cos(b.cy) * Math.cos(b.cp) * back, y: p.y - Math.sin(b.cy) * Math.cos(b.cp) * back, z: p.z - Math.sin(b.cp) * back + up, yaw: b.cy, pitch: b.cp, roll: b.cr };
    let pose = chase;
    if (b.intro > 0) {
      b.intro -= dt;
      const k = U.clamp(1 - b.intro / b.introLen, 0, 1), e = k * k * (3 - 2 * k);
      const th = p.yaw + 0.5 + (Math.PI - 0.5) * e, d = 7.5 + 4 * e;
      const o = { x: p.x + Math.cos(th) * d, y: p.y + Math.sin(th) * d, z: p.z - 0.4 + 2.6 * e, roll: 0 };
      lookAt(o, p.x + Math.cos(p.yaw) * 3, p.y + Math.sin(p.yaw) * 3, p.z);
      const w = U.clamp((k - 0.72) / 0.28, 0, 1), ww = w * w * (3 - 2 * w);
      pose = { x: o.x + (chase.x - o.x) * ww, y: o.y + (chase.y - o.y) * ww, z: o.z + (chase.z - o.z) * ww, yaw: o.yaw + Sim.wrap(chase.yaw - o.yaw) * ww, pitch: o.pitch + (chase.pitch - o.pitch) * ww, roll: chase.roll * ww };
      if (b.intro <= 0) rootEl.classList.remove("cine");
    } else if (M.over && gl) {
      b.outro += dt;
      const a = b.outroYaw + b.outro * 0.32, d = 13 + b.outro * 2.2;
      const o = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, z: p.z + 2.5 + b.outro * 1.1, roll: 0 };
      lookAt(o, p.x, p.y, p.z);
      pose = o;
    }
    // shake: a jolt when hit, a buzz while the guns fire
    b.shake = Math.max(b.shake * Math.exp(-dt * 7), M.t - p.hitT < 0.06 ? 0.4 : 0, p.ctrl.fire && p.alive && !p.downT ? 0.05 : 0);
    const j = () => (Math.random() - 0.5) * b.shake;
    cam.x = pose.x + j(); cam.y = pose.y + j(); cam.z = pose.z + j() * 0.6; cam.yaw = pose.yaw; cam.pitch = pose.pitch + j() * 0.012; cam.roll = pose.roll;
    const g = M.world.heightAt(cam.x, cam.y) + 2;
    if (cam.z < g) cam.z = g;
    // a wider view at speed
    b.fov += ((1.06 + Math.min(1, sp) * 0.2) - b.fov) * Math.min(1, dt * 2);
    const portrait = b.canvas.clientHeight > b.canvas.clientWidth * 1.1;
    cam.fov = gl ? b.fov * (portrait ? 0.72 : 1) : null;
  }

  /* ---------- Flight instruments: flight-path marker, pitch ladder, heading, speed and altitude tapes ---------- */
  function instruments(R, M, b) {
    const ctx = R.ctx, cw = R.canvas.width, ch = R.canvas.height, p = M.player, cam = R.cam;
    if (!p.alive || p.downT || !cam) return;
    const s = U.clamp(ch / 820, 0.7, 1.3), big = cw > 720 && ch > 460, col = "rgba(170,255,200,.88)", dim = "rgba(170,255,200,.45)";
    const P = (x, y, z) => { const q = R.project(x, y, z); return q ? R.toScreen(q) : null; };
    ctx.save(); ctx.lineWidth = Math.max(1, 1.4 * s); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.font = Math.round(11 * s) + "px ui-monospace, SFMono-Regular, Menlo, monospace"; ctx.textBaseline = "middle";
    // flight-path marker: where the aircraft is really going
    const v = Math.hypot(p.vx, p.vy, p.vz) || 1, fp = P(cam.x + (p.vx / v) * 400, cam.y + (p.vy / v) * 400, cam.z + (p.vz / v) * 400);
    if (fp) { const r = 6 * s; ctx.beginPath(); ctx.arc(fp.x, fp.y, r, 0, 7); ctx.moveTo(fp.x - r * 2.6, fp.y); ctx.lineTo(fp.x - r, fp.y); ctx.moveTo(fp.x + r, fp.y); ctx.lineTo(fp.x + r * 2.6, fp.y); ctx.moveTo(fp.x, fp.y - r); ctx.lineTo(fp.x, fp.y - r * 2); ctx.stroke(); }
    if (big) {
      // pitch ladder around the current pitch, on the aircraft's heading
      for (let e = -40; e <= 40; e += 10) {
        const er = (e * Math.PI) / 180; if (Math.abs(er - p.pitch) > 0.42) continue;
        const pt = (dy) => { const yw = p.yaw + dy; return P(cam.x + Math.cos(yw) * Math.cos(er) * 400, cam.y + Math.sin(yw) * Math.cos(er) * 400, cam.z + Math.sin(er) * 400); };
        const a = pt(-0.11), c = pt(0.11), ia = pt(-0.04), ic = pt(0.04);
        if (!a || !c || !ia || !ic) continue;
        ctx.strokeStyle = e === 0 ? col : dim; ctx.setLineDash(e < 0 ? [5 * s, 4 * s] : []);
        ctx.beginPath();
        if (e === 0) { const L = pt(-0.3), Rr = pt(0.3); if (L && Rr) { ctx.moveTo(L.x, L.y); ctx.lineTo(ia.x, ia.y); ctx.moveTo(ic.x, ic.y); ctx.lineTo(Rr.x, Rr.y); } }
        else { ctx.moveTo(a.x, a.y); ctx.lineTo(ia.x, ia.y); ctx.moveTo(ic.x, ic.y); ctx.lineTo(c.x, c.y); }
        ctx.stroke(); ctx.setLineDash([]);
        if (e) { ctx.fillStyle = dim; ctx.textAlign = "right"; ctx.fillText(String(Math.abs(e)), a.x - 4 * s, a.y); ctx.textAlign = "left"; ctx.fillText(String(Math.abs(e)), c.x + 4 * s, c.y); ctx.fillStyle = col; }
      }
      // heading tape
      const hdg = ((Math.atan2(Math.cos(p.yaw), -Math.sin(p.yaw)) * 180) / Math.PI + 360) % 360;
      const ty = 76 * s, tw = 240 * s, px = tw / 60;
      ctx.save(); ctx.beginPath(); ctx.rect(cw / 2 - tw / 2, ty - 16 * s, tw, 34 * s); ctx.clip();
      ctx.strokeStyle = dim; ctx.textAlign = "center"; ctx.beginPath();
      for (let d = Math.floor((hdg - 32) / 5) * 5; d <= hdg + 32; d += 5) {
        const x = cw / 2 + (d - hdg) * px, major = d % 30 === 0;
        ctx.moveTo(x, ty); ctx.lineTo(x, ty + (major ? 8 : 4) * s);
        if (major) { const dd = ((d % 360) + 360) % 360, lab = { 0: "N", 90: "E", 180: "S", 270: "W" }[dd] || String(dd / 10).padStart(2, "0"); ctx.fillStyle = dd % 90 === 0 ? col : dim; ctx.fillText(lab, x, ty - 7 * s); }
      }
      ctx.stroke(); ctx.restore();
      ctx.beginPath(); ctx.moveTo(cw / 2, ty + 10 * s); ctx.lineTo(cw / 2 - 5 * s, ty + 17 * s); ctx.lineTo(cw / 2 + 5 * s, ty + 17 * s); ctx.closePath(); ctx.fill();
      // speed (km/h) and altitude (m) tapes
      const tape = (x, value, step, label, unit, side) => {
        const h = 190 * s, cy = ch * 0.5, k = h / (step * 8);
        ctx.save(); ctx.beginPath(); ctx.rect(x - 30 * s, cy - h / 2, 60 * s, h); ctx.clip();
        ctx.strokeStyle = dim; ctx.fillStyle = dim; ctx.textAlign = side < 0 ? "right" : "left"; ctx.beginPath();
        for (let v2 = Math.floor((value - step * 5) / step) * step; v2 <= value + step * 5; v2 += step) {
          const y = cy - (v2 - value) * k; if (v2 < 0) continue;
          ctx.moveTo(x, y); ctx.lineTo(x + side * (v2 % (step * 2) === 0 ? 9 : 5) * s, y);
          if (v2 % (step * 2) === 0) ctx.fillText(String(v2), x + side * 13 * s, y);
        }
        ctx.stroke(); ctx.restore();
        ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(x, cy - h / 2); ctx.lineTo(x, cy + h / 2); ctx.stroke();
        const bw = 58 * s, bx = side < 0 ? x - bw - 4 * s : x + 4 * s;
        ctx.fillStyle = "rgba(6,14,10,.72)"; ctx.fillRect(bx, cy - 11 * s, bw, 22 * s); ctx.strokeRect(bx, cy - 11 * s, bw, 22 * s);
        ctx.fillStyle = col; ctx.textAlign = "center"; ctx.font = "600 " + Math.round(13 * s) + "px ui-monospace, SFMono-Regular, Menlo, monospace"; ctx.fillText(String(Math.round(value)), bx + bw / 2, cy);
        ctx.font = Math.round(10 * s) + "px ui-monospace, SFMono-Regular, Menlo, monospace"; ctx.fillStyle = dim; ctx.fillText(label + " " + unit, bx + bw / 2, cy - h / 2 - 9 * s);
      };
      tape(cw / 2 - 250 * s, p.speed * 36, 25, "SPD", "km/h", -1);
      tape(cw / 2 + 250 * s, Math.max(0, p.z * 10), 50, "ALT", "m", 1);
      // g load and radar altitude
      if (b.gv) { const dt = 0.1, ax = (p.vx - b.gv[0]) / dt, ay = (p.vy - b.gv[1]) / dt, az = (p.vz - b.gv[2]) / dt + 0.98; b.g += (Math.hypot(ax, ay, az) / 0.98 - b.g) * 0.12; }
      if (!b.gvT || M.t - b.gvT >= 0.1) { b.gv = [p.vx, p.vy, p.vz]; b.gvT = M.t; }
      ctx.font = Math.round(11 * s) + "px ui-monospace, SFMono-Regular, Menlo, monospace"; ctx.textAlign = "right"; ctx.fillStyle = b.g > 6 ? "rgba(255,200,120,.95)" : col;
      ctx.fillText("G " + U.clamp(b.g, 0, 12).toFixed(1), cw / 2 - 254 * s, ch * 0.5 + 112 * s);
      ctx.textAlign = "left"; ctx.fillStyle = (p.agl || 0) < 30 ? "rgba(255,160,120,.95)" : col;
      ctx.fillText("R " + Math.round(Math.max(0, p.agl || 0) * 10) + " m", cw / 2 + 254 * s, ch * 0.5 + 112 * s);
    }
    ctx.restore();
  }

  /* ---------- Score popups, objective banners, scoreboard ---------- */
  function popups() {
    const b = battle, M = b.M, s2 = M.stats, pv = b.prev, host = U.$("[data-pops]", rootEl); if (!host) return;
    const add = (title, sub, pts, cls) => {
      const el = U.h("div", { class: "agc-pop " + cls, html: "<b>" + esc(title) + "</b>" + (pts ? "<span>+" + pts + "</span>" : "") + (sub ? "<small>" + esc(sub) + "</small>" : "") });
      host.append(el); setTimeout(() => el.remove(), 2600);
      while (host.children.length > 3) host.firstChild.remove();
    };
    const gained = Math.round(s2.score - (pv.score || 0));
    if (s2.kills > pv.kills) { const f = M.feed[M.feed.length - 1]; add("ENEMY SHOT DOWN", f ? f.text : "", gained, "kill"); snd("good"); }
    else if (s2.groundKills > pv.groundKills) { add("GROUND TARGET DESTROYED", "", gained, "ground"); snd("good"); }
    else if (s2.captures > pv.captures) { add("POINT CAPTURED", "", gained > 0 ? gained : 0, "cap"); }
    if (s2.objectives > pv.objectives) {
      const bn = U.$("[data-banner]", rootEl);
      if (bn) { bn.innerHTML = '<span class="agc-eyebrow">Objective complete</span><b>' + esc((M.op && M.op.name) || "Objective") + "</b>"; bn.className = "agc-h-banner show"; clearTimeout(popups.t); popups.t = setTimeout(() => (bn.className = "agc-h-banner"), 3200); }
      snd("achieve");
    }
    b.prev = Object.assign({}, s2);
  }
  function showScore(on) {
    const b = battle; if (!b) return;
    b.score = !!on;
    const el = U.$("[data-score]", rootEl); if (!el) return;
    el.hidden = !on;
    if (on) renderScore();
  }
  function renderScore() {
    const b = battle, M = b.M, el = U.$("[data-score]", rootEl); if (!el) return;
    if (b.net) { el.innerHTML = scoreMP(); return; }
    const team = (t) => M.aircraft.filter((a) => a.team === t).sort((x, y) => (y.kills - x.kills) || ((x.deaths || 0) - (y.deaths || 0)));
    const held = (t) => M.points.filter((p) => p.kind === "point" && p.owner === t).length;
    const army = (t) => M.units.filter((u) => u.alive && u.team === t).length;
    const rows = (t) => team(t).map((a) => '<tr class="' + (a.isPlayer ? "me" : "") + '"><td>' + esc(a.name) + (a.isPlayer ? "" : ' <em class="bot">BOT</em>') + "</td><td>" + esc(a.def.name) + "</td><td>" + a.kills + "</td><td>" + (a.deaths || 0) + "</td><td>" + (a.alive && !a.downT ? "Flying" : a.respawn ? "Respawning" : "Down") + "</td></tr>").join("");
    const side = (t, name) => '<section class="' + t + '"><header><b>' + name + "</b><span>Strength " + Math.round(M.strength[t]) + " · " + held(t) + " points · " + army(t) + " ground units</span></header><table><thead><tr><th>Pilot</th><th>Aircraft</th><th>K</th><th>D</th><th></th></tr></thead><tbody>" + rows(t) + "</tbody></table></section>";
    el.innerHTML = '<div class="agc-score-in"><h3>Battle · ' + esc(M.map.name) + " · " + fmtTime(M.timeLimit - M.t) + " left</h3>" + side("blue", "Command (you)") + side("red", "Enemy") + '<p class="agc-muted">Every other pilot is computer-controlled (BOT). Your score: ' + U.num(Math.round(M.stats.score)) + "</p></div>";
  }

  /** The multiplayer scoreboard: real pilots (and any AI pilots, marked BOT) with the server's numbers. */
  function scoreMP() {
    const b = battle, M = b.M, me = M.player, room = AGC.MPUI.room() || { players: [] };
    const ping = (pid) => { const p = room.players.find((x) => x.pid === pid); return p ? (p.conn ? (p.ping ? p.ping + " ms" : "") : "offline") : "left"; };
    const held = (t) => M.points.filter((p) => p.kind === "point" && p.owner === t).length;
    const rows = (t) => M.aircraft.filter((a) => a.team === t).sort((x, y) => (y.human - x.human) || ((y.score || 0) - (x.score || 0)) || (y.kills - x.kills)).map((a) => {
      const you = a === me;
      return '<tr class="' + (you ? "me" : "") + '"><td>' + esc(a.name) + (a.human ? "" : ' <em class="bot">BOT</em>') + (you ? ' <em class="you">YOU</em>' : "") + "</td><td>" + esc(a.def.name) + "</td><td>" + (you ? M.stats.kills : a.kills || 0) + "</td><td>" + (you ? M.stats.deaths : a.deaths || 0) + "</td><td>" + (a.human ? U.num(Math.round(you ? M.stats.score : a.score || 0)) : "–") + "</td><td>" + (a.alive && !a.downT ? (a.lost ? "Autopilot" : "Flying") : "Down") + "</td><td>" + (a.human ? ping(a.pid) : "") + "</td></tr>";
    }).join("");
    const side = (t, name) => '<section class="' + t + (me.team === t ? " mine" : "") + '"><header><b>' + name + (me.team === t ? " · your team" : "") + "</b><span>Strength " + Math.round(M.strength[t]) + " · " + held(t) + " points held</span></header><table><thead><tr><th>Pilot</th><th>Aircraft</th><th>K</th><th>D</th><th>Score</th><th></th><th></th></tr></thead><tbody>" + rows(t) + "</tbody></table></section>";
    return '<div class="agc-score-in"><h3>Room ' + esc(room.code || "") + " · " + esc(M.map.name) + " · " + fmtTime(M.timeLimit - M.t) + " left</h3>" + side("blue", "Blue") + side("red", "Red") +
      '<p class="agc-muted">Your score ' + U.num(Math.round(M.stats.score)) + " · " + M.stats.kills + " shot down · " + M.stats.groundKills + " ground · " + M.stats.captures + " captures. The scoreboard updates every two seconds.</p></div>";
  }
  function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  function updateHud() {
    const b = battle, M = b.M, p = M.player, $ = (s) => U.$(s, rootEl);
    $("[data-sb]").textContent = Math.round(M.strength.blue); $("[data-sr]").textContent = Math.round(M.strength.red);
    $("[data-sbb]").style.width = M.strength.blue / 10 + "%"; $("[data-srb]").style.width = M.strength.red / 10 + "%";
    $("[data-clock]").textContent = fmtTime(M.timeLimit - M.t);
    // objective card (in multiplayer: the map event, then the points)
    const op = M.op;
    let oh;
    if (b.net) {
      const ev = M.event;
      if (ev && ev.state === "active") {
        const left = ev.dur - (M.t - ev.t0);
        oh = '<span class="agc-eyebrow">Map event · ' + fmtTime(left) + "</span><b>" + esc(ev.name) + "</b><small>" + esc(ev.text) + "</small>" +
          (ev.type === "skies" && ev.count ? '<small><em class="blue">Blue ' + ev.count.blue + '</em> <em class="red">Red ' + ev.count.red + "</em></small>" : "") +
          '<div class="agc-bar"><i style="width:' + Math.round(Math.min(1, (M.t - ev.t0) / ev.dur) * 100) + '%"></i></div>';
      } else oh = '<span class="agc-eyebrow">' + (M.player.team === "blue" ? "Blue" : "Red") + " team</span><b>Hold the points</b><small>Fly low over a point to capture it. Held points drain the other side's strength.</small>";
    } else if (op && op.state === "active") {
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
    if (b.net) {
      if (!alive && !M.over) {
        const fs = myFields(), html = "<b>Aircraft lost</b><span>" + (p.respawn ? "Your new aircraft is ready in " + Math.max(0, Math.ceil(p.respawn - M.t)) + "s." : "Preparing a new aircraft…") + "</span>" +
          (fs.length > 1 ? '<div class="agc-fields"><small>Take off from</small>' + fs.map((f, i) => '<button type="button" data-field="' + esc(f.key) + '" class="' + (p.spawnField === f.key ? "on" : "") + '"><kbd>' + (i + 1) + "</kbd>" + esc(f.name) + "</button>").join("") + "</div>" : "");
        if (html !== b.deadHtml) { dead.innerHTML = html; b.deadHtml = html; }
      }
      const cs = b.net.conn.state, rc = $("[data-recon]");
      if (rc) rc.hidden = cs === "open";
      const nt = $("[data-net]");
      if (nt) nt.textContent = (cs === "open" ? Math.round(b.net.conn.rtt) + " ms" : "offline") + " · " + M.aircraft.filter((a) => a.human).length + " pilots";
    } else if (!alive && !M.over) dead.innerHTML = "<b>Aircraft lost</b><span>You bailed out safely. " + (p.respawn ? "A new aircraft is ready in " + Math.max(0, Math.ceil(p.respawn - M.t)) + "s." : "Preparing a new aircraft…") + "</span><small>Your army keeps fighting. Press M to command it.</small>";
    // tactical panel
    if (M.view === "map" && !b.net) {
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

  /** The end of a multiplayer battle: the server's result for both teams and every pilot, and this pilot's
      rewards (paid once, here, from the server's numbers). */
  function resultsMP() {
    const b = battle; if (!b) return;
    endBattleLoop();
    battle = null;
    const M = b.M, r = M.result, me = M.player;
    const mine = r.players.find((x) => x.pid === me.pid) || { kills: 0, deaths: 0, groundKills: 0, captures: 0, score: 0, hits: 0 };
    const win = r.winner === me.team, draw = r.winner === "draw";
    const pay = AGC.finishBattle({ id: b.rewardId, map: r.map, ac: me.def.id, win, secs: r.secs, score: mine.score, kills: mine.kills, groundKills: mine.groundKills, captures: mine.captures, deaths: mine.deaths, objectives: 0, recon: 0, deployed: 0, flightSecs: Math.round(M.stats.flightSecs) });
    st().tutorial = true; LC.Storage.save();
    const rw = pay.ok ? pay.rewards : null;
    const players = r.players.slice().sort((x, y) => y.score - x.score);
    const mvp = players[0] && players[0].score > 0 ? players[0].pid : null;
    const T = (t) => r.teams[t];
    const teamCol = (t, name) => '<div class="mpr-team ' + t + (r.winner === t ? " won" : "") + '"><span class="agc-eyebrow">' + name + (r.winner === t ? " · winners" : "") + "</span><b>" + T(t).strength + '</b><small>strength left</small><ul><li><b>' + T(t).points + "</b> points held</li><li><b>" + T(t).airKills + "</b> aircraft shot down</li><li><b>" + T(t).captures + "</b> captures</li><li><b>" + U.num(T(t).score) + "</b> team score</li></ul></div>";
    rootEl.className = "agc agc-results mp " + (draw ? "draw" : win ? "win" : "loss");
    rootEl.innerHTML = '<div class="agc-res"><div class="agc-res-banner"><span class="agc-eyebrow">' + esc(AGC.mapDef(r.map).name) + " · " + esc(r.reason) + " · " + fmtTime(r.secs) + "</span><h1>" + (draw ? "DRAW" : win ? "VICTORY" : "DEFEAT") + "</h1></div>" +
      '<div class="mpr-teams">' + teamCol("blue", "Blue") + '<div class="mpr-vs">VS</div>' + teamCol("red", "Red") + "</div>" +
      '<section class="agc-panel"><span class="agc-eyebrow">Every pilot</span><table class="agc-table mpr-table"><thead><tr><th>#</th><th>Pilot</th><th>Aircraft</th><th>Score</th><th>Shot down</th><th>Ground</th><th>Captures</th><th>Lost</th><th>Hits</th></tr></thead><tbody>' +
      players.map((x, i) => '<tr class="' + x.team + (x.pid === me.pid ? " me" : "") + '"><td>' + (i + 1) + "</td><td><i class=\"mpr-dot " + x.team + '"></i>' + esc(x.name) + (x.pid === mvp ? ' <em class="mvp">MVP</em>' : "") + (x.pid === me.pid ? ' <em class="you">YOU</em>' : "") + "</td><td>" + esc((AGC.aircraft(x.ac) || {}).name || "") + "</td><td><b>" + U.num(x.score) + "</b></td><td>" + x.kills + "</td><td>" + x.groundKills + "</td><td>" + x.captures + "</td><td>" + x.deaths + "</td><td>" + x.hits + "</td></tr>").join("") + "</tbody></table>" +
      '<p class="agc-muted">Scores are worked out by the game server: 100 for an aircraft shot down, 40 for a ground unit, 50 for a capture, 75 to each pilot on the side that wins a map event, and 200 for winning. AI pilots don\'t score.</p></section>' +
      '<section class="agc-panel agc-rew"><span class="agc-eyebrow">Your rewards</span>' + (rw ? '<div class="agc-rew-big"><div><b data-count="' + rw.xp + '">0</b><span>XP</span></div><div><b data-count="' + rw.merit + '">0</b><span>Merit</span></div></div>' +
        '<div class="agc-rankprog">' + rankBadge(pay.after.index) + "<div><b>" + esc(pay.after.name) + (pay.rankUp ? ' <em class="agc-up">RANK UP</em>' : "") + '</b><div class="agc-bar"><i style="width:' + Math.round(pay.before.index === pay.after.index ? pay.before.pct * 100 : 0) + '%" data-to="' + Math.round(pay.after.pct * 100) + '"></i></div><small>' + U.num(pay.after.xp) + (pay.after.next ? " / " + U.num(pay.after.next.xp) + " XP" : " XP") + "</small></div></div>" +
        (pay.unlocks.length ? '<div class="agc-unlocks"><span class="agc-eyebrow">Now available</span><ul>' + pay.unlocks.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul></div>" : "")
        : '<p class="agc-muted">' + esc(pay.reason) + "</p>") + "</section>" +
      '<div class="agc-res-acts"><button type="button" class="agc-btn ghost" data-leave>Leave the room</button><button type="button" class="agc-btn battle sm" data-room><span>BACK TO THE ROOM</span></button></div></div>';
    snd(win ? "levelup" : draw ? "radio" : "lose");
    U.$$("[data-count]", rootEl).forEach((el) => { const to = Number(el.dataset.count), t0 = performance.now(); const tick = (now) => { const k = Math.min(1, (now - t0) / 1200); el.textContent = U.num(Math.round(to * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    setTimeout(() => U.$$("[data-to]", rootEl).forEach((i) => (i.style.width = i.dataset.to + "%")), 300);
    U.$("[data-room]", rootEl).addEventListener("click", () => { tab = "mp"; renderHangar(); });
    U.$("[data-leave]", rootEl).addEventListener("click", () => { AGC.MPUI.leaveRoom(); tab = "mp"; renderHangar(); });
  }

  AGC.UI = {
    show, hide, canLeave, _battle: () => battle, _mapBox: () => mapBox(),
    // for the multiplayer screens (mpui.js)
    _mp: { startNetBattle, inBattle: () => !!battle, exitBattle: () => { if (battle) { AGC.abandonStale(); endBattleLoop(); battle = null; } tab = "mp"; renderHangar(); }, battleNet: () => battle && battle.net, renderHangar: () => renderHangar(), goTab: (t) => { tab = t; renderHangar(); }, rankBadge, ICON, snd, root: () => rootEl, fmtTime },
  };
})(typeof window !== "undefined" ? window : globalThis);
