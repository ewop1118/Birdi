/* Sovereign · ui/hud.js
   The in-game interface on the world map: top bar (realm, goods, date, speed), sidebar of panels,
   map modes, labels, selection and orders, toasts, events and battle prompts. */
import { G, K, ST, CH, AR, FL, PK, PC, ctrl, hostile, isPlayer, dateStr, season, kname, cname, atWar, rankStyle, ageOf, seasonIdx } from "../sim/state.js";
import { RES, RES_INFO, UNITS } from "../data/defs.js";
import { sfx } from "../core/audio.js";
import { realmStock, balance } from "../sim/economy.js";
import { armySize, orderMove, avgMorale, estimate, UNIT_ICON, nearName } from "../sim/military.js";
import { fleetSize, orderSail, landError, embarkError, capacity, loaded } from "../sim/naval.js";
import { eventDef, resolveEvent, eventOptions, styleOf, tierOf } from "../sim/events.js";
import { sceneSVG, SCENE_LABEL } from "./eventscene.js";
import { resolvePendingBattle } from "../sim/sim.js";
import { battleOdds, APPROACHES, parley, parleyChance, bribeCost } from "../sim/warcommand.js";
import { siegeOf, FATES, decideFate } from "../sim/siege.js";
import { W, idx, inb } from "../world/worldgen.js";
import { h, btn, clear, num, signed, toast, modal, showTip } from "./dom.js";
import { armsURL } from "./heraldry.js";
import { portraitSVG } from "./portrait.js";
import { setSpeed, togglePause, quickSave } from "../main.js";
import { save, setPref } from "../sim/save.js";
import { openPanel, closePanel, currentPanel, refreshPanel } from "./panels.js";
import { inspect, refreshInspector, closeInspector } from "./inspector.js";
import { help } from "./title.js";
import { graphicsBlock } from "./graphics.js";
import { soundBlock } from "./sound.js";
import { Tracker, GuideCard, openSearch, offerQuestFrom, huntDialog, fishDialog, travelTo, caravanTitle } from "./adventure.js";
import { POI_TYPES, poi, bandOf } from "../sim/poi.js";
import { CV } from "../sim/caravans.js";
import { activeQuests, questTarget } from "../sim/quests.js";
import { knownSettlement, isExplored } from "../sim/explore.js";
import { rulerPos } from "../sim/adventure.js";

const SIDE = [
  ["realm", "👑", "Realm"], ["court", "⚜", "Court"], ["economy", "⚖", "Economy"], ["military", "⚔", "Army"],
  ["navy", "⛵", "Navy"], ["diplomacy", "🕊", "Diplomacy"], ["war", "🗺", "War"], ["journal", "📖", "Journal"], ["chronicle", "📜", "Chronicle"],
];
const WEATHER = { clear: ["☀", "Clear"], rain: ["🌧", "Rain"], fog: ["🌫", "Fog"], storm: ["⛈", "Storm"], snow: ["❄", "Snow"] };
const CV_ICON = { caravan: "🐂", peddler: "🎒", procession: "🎺", envoy: "🕊" };

export class Hud {
  constructor(app) {
    this.app = app;
    this.w3 = app.world3d;
    this.root = clear(document.getElementById("ui"));
    this.modalOpen = false;
    this.seenToast = G.s.toastSeq || 0;
    this._build();
    this.w3.handlers.click = (hit) => this.onClick(hit);
    this.w3.handlers.order = (hit) => this.onOrder(hit);
    this.w3.handlers.hover = (hit, e) => this.onHover(hit, e);
    this.w3.handlers.labels = () => this.labels();
    this.w3.handlers.labelClick = (obj) => this.select(obj);
    this._key = (e) => this.onKey(e);
    window.addEventListener("keydown", this._key);
    app.openJournal = (tab) => openPanel("journal", { journal: tab || "quests" });
  }
  destroy() { window.removeEventListener("keydown", this._key); clear(this.root); }

  _build() {
    const k = PK();
    this.badge = h("div.realm-badge", { onclick: () => openPanel("realm"), tip: "Your realm" });
    this.resStrip = h("div.res-strip");
    this.dateEl = h("div.date");
    this.speedEl = h("div.speed");
    const sp = [["⏸", 0, "Pause (Space)"], ["▶", 1, "Normal (1)"], ["▶▶", 2, "Fast (2)"], ["▶▶▶", 3, "Faster (3)"], ["⏩", 4, "Fastest (4)"]];
    this.speedBtns = sp.map(([l, v, t]) => h("button", { onclick: () => setSpeed(v), tip: t, type: "button" }, l));
    this.speedEl.append(...this.speedBtns);
    this.top = h("div.topbar", {}, this.badge, this.resStrip, h("div.clock", {}, this.dateEl, this.speedEl),
      h("button.menu-btn", { onclick: () => openSearch(), tip: "Find a town, realm, person or place (/ or Ctrl+F)" }, "🔍"),
      h("button.menu-btn", { onclick: () => this.menu(), tip: "Menu (Esc)" }, "☰"));
    this.side = h("div.sidebar", {}, SIDE.map(([id, ic, label]) => h("button.sbtn", { "data-p": id, onclick: () => (currentPanel() === id ? closePanel() : openPanel(id)), tip: label, type: "button" }, ic, h("span", {}, label))));
    this.modes = h("div.mapmodes", {}, [["terrain", "Terrain"], ["political", "Realms"], ["realm", "My Realm"], ["prosperity", "Prosperity"], ["unrest", "Unrest"]].map(([m, l]) =>
      h("button" + (this.w3.mapMode === m ? ".on" : ""), { onclick: (e) => { this.w3.setMapMode(m); for (const b of this.modes.children) b.classList.toggle("on", b === e.target); }, type: "button" }, l)));
    this.weatherEl = h("div.weather-chip");
    this.whereBtn = h("button.where-btn", { onclick: () => this.findRuler(), tip: "Where is my ruler? (F)" }, "👑 ", h("span", {}, "Find me"));
    this.legend = h("div.map-legend", {}, h("span.lg.unk", {}, "Unexplored"), h("span.lg.exp", {}, "Explored"), h("span.lg.road", {}, "Road"), h("span.lg.brd", {}, "Border"));
    this.root.append(this.top, this.side, this.modes, this.weatherEl, this.whereBtn, this.legend);
    this.tracker = new Tracker(this.root);
    this.guide = new GuideCard(this.root);
    this.refresh();
  }

  refresh() {
    const k = PK(), c = PC();
    clear(this.badge).append(h("img", { src: armsURL(k.arms, 44, 52) }), h("div", {}, h("div.rn", {}, k.name), h("div.rr", {}, `${c.name} ${c.byname || c.dynasty || ""} · ${titleOf(k, c)}`)));
    this.updateRes();
    this.updateClock();
  }
  updateRes() {
    const k = PK();
    const bal = balance(k);
    const items = [h("div.res.gold", { tip: `<b>Treasury</b><br>Average monthly balance: ${signed(bal)}<br>Open the Economy panel for the ledger.`, onclick: () => openPanel("economy") }, h("span.ri", {}, "🪙"), h("span.rv", {}, num(k.gold)), h("span.rd" + (bal >= 0 ? ".good" : ".bad"), {}, signed(bal) + "/mo"))];
    for (const r of ["food", "wood", "stone", "iron", "steel", "tools", "weapons", "armor", "horses", "livestock", "luxury", "naval"]) {
      const v = realmStock(k.id, r);
      items.push(h("div.res", { tip: `<b>${RES_INFO[r].name}</b><br>${RES_INFO[r].desc}<br>In your towns: ${num(v)}` }, h("span.ri", {}, RES_INFO[r].icon), h("span.rv", {}, num(v))));
    }
    let mp = 0; for (const st of G.s.settlements) if (st.owner === k.id) mp += st.manpower || 0;
    items.push(h("div.res", { tip: "<b>Manpower</b><br>Men of fighting age ready to be recruited." }, h("span.ri", {}, "🧍"), h("span.rv", {}, num(mp))));
    clear(this.resStrip).append(...items);
  }
  updateClock() {
    const s = G.s;
    clear(this.dateEl).append(dateStr(s.day), h("small", {}, season(s.day) + (this.app.speed ? "" : " · paused")));
    this.speedBtns.forEach((b, i) => b.classList.toggle("on", i === this.app.speed));
    const [ic, nm] = WEATHER[s.weather.type] || WEATHER.clear;
    this.weatherEl.textContent = `${ic} ${nm}`;
    this.weatherEl.dataset.tip = `<b>${nm}</b><br>${{
      storm: "Fleets sail at half speed and may be damaged; galleys fight badly. Armies march 15% slower, archers lose 40% of their bite, fishing boats stay in harbour.",
      rain: "Roads turn to mud: armies march 15% slower. Wet bowstrings: archers lose 40% of their bite in battle.",
      snow: "Armies march 30% slower in the snow.",
      fog: "Fleets feel their way at 80% speed.",
    }[s.weather.type] || "Good weather for marching and sailing."}${seasonIdx(s.day) === 3 ? "<br>Winter: every march is a quarter slower, foraging finds little, and armies in mountains, pine forests and tundra lose men to the cold." : ""}<br>Wind: ${Math.round(s.weather.wind * 100)}%`;
  }

  /* called every animation frame */
  frame() {
    const s = G.s;
    if (s.day !== this._day) { this._day = s.day; this.updateClock(); if (s.day % 3 === 0) this.updateRes(); if (s.day % 5 === 0) { refreshPanel(); refreshInspector(); } this.tracker.update(); if (s.day % 2 === 0) this.guide.update(); }
    // toasts from the simulation
    if ((s.toastSeq || 0) > this.seenToast) {
      for (const t of s.toasts) if (t.id > this.seenToast) toast(t.text, t.kind, t.focus ? () => this.focus(t.focus) : null);
      this.seenToast = s.toastSeq;
    }
    if (!this.modalOpen) {
      if (s.pendingBattle) this.battlePrompt();
      else if (s.pendingFate) this.fatePrompt();
      else if (s.events.pending.length && !this.eventPeek) this.showEvent();
      else if (s.gameOver && !this._goShown) this.gameOver();
    }
    // the selection may have died
    const sel = this.w3.selection;
    if (sel && ((sel.type === "army" && !AR(sel.id)) || (sel.type === "fleet" && !FL(sel.id)))) this.select(null);
  }
  onSim(what, data) {
    if (what === "realm" || what === "borders" || what === "rank") { this.refresh(); refreshPanel(); }
    if (what === "navalReport" && G.s.lastNaval) { const n = G.s.lastNaval; toast(`Sea battle: ${n.winnerName} defeats ${n.loserName}. Ships lost ${n.lostA}/${n.lostB}${n.prizes ? `, ${n.prizes} taken as prizes` : ""}.`, n.playerWon ? "good" : "bad"); }
    if (what === "battle") this._battleFx = true;
    if (what === "built") sfx("built");
    // a decree is cried: trumpets for a jubilee, the war drum for the ban, the bell for the rest
    if (what === "decree" && data) sfx(data.id === "jubilee" ? "fanfare" : data.id === "ban" ? "drum" : "bell");
    if (what === "quest") { this.tracker.update(true); this.guide.update(); }
    if (what === "activity" && G.s) { this.select(null); if (G.s.pendingBattle) return; if (window.__sov) { const d = data; if (d && d.act === "hunt") huntDialog({ poi: d.poi }); else if (d && d.act === "fish") fishDialog(null); } }
    if (what === "questOffer") { const d = data; const p = d && poi(d.poi); if (p) offerQuestFrom(p); }
  }
  findRuler() {
    const p = rulerPos();
    if (!p) { toast("Your ruler has no home and no army.", "bad"); return; }
    if (p.army) this.focus(p.army.fleet != null ? { fleet: p.army.fleet } : { army: p.army.id });
    else this.focus({ sid: p.sid });
  }

  /* ---------- selection & orders ---------- */
  select(obj) {
    this.w3.selection = obj;
    if (obj && obj.type === "settlement" && G.s.guide) G.s.guide.select = true;
    if (obj) inspect(obj, this); else closeInspector();
    this.guide.update();
  }
  focus(f) {
    if (f.sid != null) { const st = ST(f.sid); this.w3.lookAt(st.x + 0.5, st.y + 0.5, 22); this.select({ type: "settlement", id: st.id }); }
    else if (f.army != null) { const a = AR(f.army); if (a) { this.w3.lookAt(a.x, a.y, 20); this.select({ type: "army", id: a.id }); } }
    else if (f.fleet != null) { const fl = FL(f.fleet); if (fl) { this.w3.lookAt(fl.x, fl.y, 22); this.select({ type: "fleet", id: fl.id }); } }
    else if (f.poi != null) { const p = poi(f.poi); if (p) { this.w3.lookAt(p.x, p.y, 20); this.select({ type: "poi", id: p.id }); } }
    else if (f.caravan != null) { const c = CV(f.caravan); if (c) { this.w3.lookAt(c.x, c.y, 18); this.select({ type: "caravan", id: c.id }); } }
    else if (f.x != null) this.w3.lookAt(f.x, f.y, 22);
  }
  onClick(hit) {
    if (this.pendingOrder) { const p = this.pendingOrder; this.pendingOrder = null; this.hint(null); if (hit) p(hit); return; }
    if (!hit) return;
    this.select(hit.obj || null);
  }
  hint(text) {
    if (this._hint) this._hint.remove();
    this._hint = text ? h("div.order-hint", {}, text) : null;
    if (this._hint) this.root.appendChild(this._hint);
  }
  /* Ask the player to click a target on the map. */
  pickTarget(text, cb) { this.pendingOrder = cb; this.hint(text + " (click the map · Esc to cancel)"); }

  onOrder(hit) {
    const sel = this.w3.selection;
    if (!sel || !hit) return;
    if (sel.type === "army") {
      const a = AR(sel.id);
      if (!a || !isPlayer(a.kingdom)) return;
      const msg = armyOrder(a, hit);
      if (msg) toast(msg, "bad");
      else this.pingOrder(a.task, a.dest ? { x: a.dest.x + 0.5, z: a.dest.y + 0.5 } : hit);
      refreshInspector();
    } else if (sel.type === "fleet") {
      const f = FL(sel.id);
      if (!f || !isPlayer(f.kingdom)) return;
      const msg = fleetOrder(f, hit);
      if (msg) toast(msg, "bad");
      else this.pingOrder(f.task, hit);
      refreshInspector();
    }
  }
  pingOrder(task, hit) {
    const hostileTask = task && ["siege", "intercept", "attack", "blockade", "raid"].includes(task.type);
    if (hit && hit.x != null && hit.z != null) this.w3.orderPing(hit.x, hit.z, hostileTask);
    sfx(hostileTask ? "drum" : "order");
  }
  onHover(hit, e) {
    if (!hit || !hit.obj || this.modalOpen) { showTip(null); return; }
    const o = hit.obj;
    let html = "";
    if (o.type === "settlement") { const st = ST(o.id); const pk = G.s.player.kid, c = ctrl(st); const rel = c === pk ? "your realm" : hostile(pk, c) ? "⚔ at war with you" : K(pk).allies.includes(c) ? "allied" : "neutral"; html = `<b>${st.name}</b> · ${st.type}${K(c).capital === st.id ? " · capital" : ""}<br>${kname(c)} (${rel})${st.occ != null ? ` · occupied, owner ${kname(st.owner)}` : ""}<br>Population ${num(st.pop)}<br><i>Click for details and things to do</i>`; }
    else if (o.type === "army") { const a = AR(o.id); if (a) { const est = estimate(armySize(a), isPlayer(a.kingdom) || a.seen); html = `<b>${a.name}</b><br>${kname(a.kingdom)} · ${est.text} men`; } }
    else if (o.type === "fleet") { const f = FL(o.id); if (f) html = `<b>${f.name}</b><br>${kname(f.kingdom)} · ${fleetSize(f)} ships`; }
    else if (o.type === "poi") { const p = poi(o.id); if (p) { const T = POI_TYPES[p.type]; html = `<b>${T.icon} ${p.name}</b><br>${T.name}${p.type === "bandits" ? (bandOf(p) ? " · dangerous" : " · cleared") : ""}<br><i>Click to see what you can do here</i>`; } }
    else if (o.type === "caravan") { const c = CV(o.id); if (c) html = `<b>${CV_ICON[c.kind] || "🐂"} ${caravanTitle(c)}</b><br>${kname(c.kid)} · to ${ST(c.to)?.name || "?"}<br><i>${c.kind === "procession" || c.kind === "envoy" ? "Click for details" : "Click to trade"}</i>`; }
    const sel = this.w3.selection;
    if (sel && (sel.type === "army" || sel.type === "fleet")) html += `<br><i>Right-click to order</i>`;
    showTip(html, e.clientX, e.clientY);
  }

  /* ---------- map labels ---------- */
  labels() {
    const s = G.s, out = [], pk = s.player.kid, d = this.w3.cam.dist;
    for (const st of s.settlements) {
      if (!knownSettlement(st)) continue;
      const spot = this.w3.townSpots[st.id];
      const k = K(ctrl(st));
      const cap = k.capital === st.id;
      const sg = siegeOf(st.id);
      out.push({
        key: "t" + st.id, x: spot.x, y: spot.h + (st.type === "city" ? 1.0 : 0.7), z: spot.y,
        maxDist: st.type === "city" || cap ? 160 : st.type === "castle" ? 90 : 60,
        cls: "town" + (cap ? " capital" : ""), obj: { type: "settlement", id: st.id },
        html: `<div class="tl" style="--kc:${k.color}"><img src="${armsURL(k.arms, 16, 19)}">${cap ? "♛ " : ""}${st.name}${sg ? ' <span class="sg">⚔</span>' : ""}</div>` + (d < 45 ? `<div class="tp">${num(st.pop)}${st.occ != null ? " · occupied" : ""}</div>` : ""),
      });
    }
    for (const a of s.armies) {
      if (a.fleet != null || !(a.seen || a.kingdom === pk)) continue;
      const k = K(a.kingdom), mine = a.kingdom === pk, foe = hostile(pk, a.kingdom);
      const est = estimate(armySize(a), mine || a.seen);
      out.push({
        key: "a" + a.id, x: a.x, y: this.w3.groundAt(a.x, a.y) + 0.75, z: a.y, maxDist: 70, obj: { type: "army", id: a.id },
        cls: "army" + (mine ? " mine" : foe ? " foe" : ""),
        html: `<span class="unitchip${a.path && a.pathI < a.path.length - 1 ? " moving" : ""}" style="--kc:${k.color}">${a.siegeId != null ? "⛺" : "⚔"} ${est.text}</span>`,
      });
    }
    // sites, caravans, quest targets and the ruler's own position
    const qpois = new Set(activeQuests().map((q) => q.poi).filter((x) => x != null));
    for (const p of s.pois || []) {
      if (!p.found || p.hidden) continue;
      const T = POI_TYPES[p.type];
      const cleared = (p.type === "bandits" && !bandOf(p)) || (p.type === "den" && p.cleared);
      out.push({ key: "p" + p.id, x: p.x, y: this.w3.groundAt(p.x, p.y) + 0.65, z: p.y, maxDist: qpois.has(p.id) ? 200 : 75, obj: { type: "poi", id: p.id },
        cls: "poi" + (p.type === "bandits" && !cleared ? " danger" : "") + (cleared ? " cleared" : "") + (qpois.has(p.id) ? " quest" : ""),
        html: `<span class="pchip">${qpois.has(p.id) ? '<i class="qm">!</i>' : ""}${T.icon}${d < 70 ? " " + p.name : ""}${cleared ? " ✔" : ""}</span>` });
    }
    for (const c of s.caravans || []) {
      if (!c.seen) continue;
      out.push({ key: "c" + c.id, x: c.x, y: this.w3.groundAt(c.x, c.y) + 0.5, z: c.y, maxDist: c.escort != null ? 120 : 45, obj: { type: "caravan", id: c.id },
        cls: "caravan" + (c.state === "attacked" ? " danger" : "") + (c.escort != null ? " quest" : ""), html: `<span class="pchip">${c.state === "attacked" ? "🔥" : CV_ICON[c.kind] || "🐂"}${d < 40 ? " " + c.master : ""}</span>` });
    }
    for (const q of activeQuests()) {
      if (q.poi != null) continue;
      const t = questTarget(q);
      if (!t || (q.type === "escort")) continue;
      out.push({ key: "q" + q.id, x: t.x, y: this.w3.groundAt(t.x, t.y) + 1.5, z: t.y, maxDist: 400, obj: t.sid != null ? { type: "settlement", id: t.sid } : null, cls: "qmark", html: `<span class="qpin" title="${q.title}">!</span>` });
    }
    const rp = rulerPos();
    if (rp) out.push({ key: "me", x: rp.x, y: this.w3.groundAt(rp.x, rp.y) + (rp.army ? 1.15 : 1.9), z: rp.y, maxDist: 1000, obj: rp.army ? { type: "army", id: rp.army.id } : { type: "settlement", id: rp.sid }, cls: "me", html: `<span class="mepin" style="--kc:${K(pk).color}">👑<b>${PC().name}</b></span>` });
    for (const f of s.fleets) {
      if (!(f.seen || f.kingdom === pk)) continue;
      const k = K(f.kingdom), mine = f.kingdom === pk, foe = hostile(pk, f.kingdom);
      const troops = f.cargo.reduce((n, id) => n + (AR(id) ? armySize(AR(id)) : 0), 0);
      out.push({
        key: "f" + f.id, x: f.x, y: 0.9, z: f.y, maxDist: 80, obj: { type: "fleet", id: f.id },
        cls: "fleet" + (mine ? " mine" : foe ? " foe" : ""),
        html: `<span class="unitchip" style="--kc:${k.color}">⛵ ${fleetSize(f)}${troops ? ` · ⚔ ${num(troops)}` : ""}</span>`,
      });
    }
    return out;
  }

  /* ---------- keyboard ---------- */
  onKey(e) {
    if (e.target.closest && e.target.closest("input,textarea,select")) return;
    if (this.app.mode !== "map") return;
    if (e.key === " ") { e.preventDefault(); togglePause(); }
    else if (/^[0-4]$/.test(e.key)) setSpeed(+e.key);
    else if (e.key === "Escape") { if (this.pendingOrder) { this.pendingOrder = null; this.hint(null); } else if (currentPanel()) closePanel(); else if (this.w3.selection) this.select(null); else this.menu(); }
    else if (e.key === "F5" || (e.key === "s" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); quickSave(); }
    else if (e.key === "Tab") { e.preventDefault(); this.cycleArmies(); }
    else if (e.key === "h" || e.key === "H") { const k = PK(); if (k.capital != null) this.focus({ sid: k.capital }); }
    else if (e.key === "l" || e.key === "L") { this.w3.labelsOn = !this.w3.labelsOn; }
    else if (e.key === "/" || (e.key === "f" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); openSearch(); }
    else if (e.key === "j" || e.key === "J") { currentPanel() === "journal" ? closePanel() : openPanel("journal"); }
    else if (e.key === "f" || e.key === "F") this.findRuler();
  }
  cycleArmies() {
    const mine = G.s.armies.filter((a) => isPlayer(a.kingdom));
    if (!mine.length) return;
    const cur = this.w3.selection && this.w3.selection.type === "army" ? mine.findIndex((a) => a.id === this.w3.selection.id) : -1;
    const a = mine[(cur + 1) % mine.length];
    this.focus(a.fleet != null ? { fleet: a.fleet } : { army: a.id });
  }

  /* ---------- modals ---------- */
  /* a town has fallen to us: what becomes of it */
  fatePrompt() {
    const f = G.s.pendingFate, st = ST(f.sid);
    if (!st || ctrl(st) !== f.kid) { G.s.pendingFate = null; return; }
    this.modalOpen = true;
    const pick = (k) => { const out = decideFate(f.sid, k); m.close(); this.modalOpen = false; if (out) toast(out, k === "sack" ? "warn" : "good"); this.refresh(); };
    const m = modal(h("div", {},
      h("div.event-art", { style: { textAlign: "center" } }, "🏰"),
      h("p.event-text", {}, `${st.name} is ours${f.how === "storm" ? ", taken by storm" : f.how === "terms" ? ", its gates opened on terms" : ", its starving garrison surrendered"}. ${f.loot} gold has already been gathered. The captains wait on your word: what becomes of the town?`),
      h("div.col", {}, Object.entries(FATES).map(([k, d]) => h("div.row", { style: { alignItems: "center", gap: "10px", margin: "4px 0" } }, btn(d.name, () => pick(k), { cls: k === "sack" ? "red" : k === "mercy" ? "gold" : "" }), h("div.small", {}, d.desc + (k === "mercy" ? ` (−${Math.round(f.loot * 0.5)} gold)` : ""))))),
      h("p.small.muted", { style: { marginTop: "8px" } }, st.occ === f.kid ? `Afterwards, from ${st.name}'s panel you can appoint a military governor, repair the walls, levy war taxes, press local men into the garrison, and annex the town with war score (or demand it in the peace) to make it fully part of your realm.` : `${st.name} is now part of your realm: build, recruit and grant it to a noble from its panel.`),
    ), { title: "The Fate of " + st.name, close: false });
  }
  showEvent() {
    const p = G.s.events.pending[0];
    const e = eventDef(p.id);
    if (!e) { G.s.events.pending.shift(); return; }
    this.modalOpen = true;
    let text;
    try { text = e.text(p.ctx); } catch (err) { console.error(err); G.s.events.pending.shift(); this.modalOpen = false; return; }
    const style = styleOf(e), tier = tierOf(e), k = PK();
    const title = typeof e.title === "function" ? e.title(p.ctx) : e.title;
    const safe = (f) => { try { return f ? f(p.ctx) : null; } catch { return null; } };
    const facts = safe(e.info), looks = safe(e.inspect) || [];
    // look before deciding: the pop-up steps aside (time stays stopped) and a banner brings it back
    const look = (l) => {
      this.eventPeek = true; m.close();
      const back = h("button.event-return", { type: "button", onclick: () => { back.remove(); this.eventPeek = false; if (this.app.cityView) this.app.cityView.exit(); } }, `↩ Return to the decision: ${title}`);
      document.body.appendChild(back);
      if (l.city != null) this.app.enterCity(l.city); else this.focus(l);
    };
    const m = modal(h("div.event-body", {},
      h("div.event-scene", { html: sceneSVG(style, p.id + ":" + p.day, k.color, k.color2) },
        h("div.event-ribbon.t-" + tier, {}, tier === "major" ? "✦ A Great Matter ✦" : SCENE_LABEL[style]),
        h("div.event-head", {}, h("div.event-art", {}, (typeof e.icon === "function" ? e.icon(p.ctx) : e.icon) || "📜"), whoPortrait(e, p.ctx))),
      h("div.event-cat", {}, e.cat + (p.chain ? " · a consequence of an earlier decision" : "")),
      h("div.event-text", {}, text),
      facts && facts.length ? h("div.event-facts", {}, facts.map(([l, v]) => h("div", {}, h("span", {}, l), h("b", {}, String(v))))) : null,
      looks.length ? h("div.event-look", {}, looks.map((l) => btn("🔍 " + l.t, () => look(l), { cls: "small", tip: "Look first: the decision waits, and time stays stopped" }))) : null,
      h("div.event-opts", {}, eventOptions(e, p.ctx).map((o, i) => {
        const allowed = !o.ok || o.ok(p.ctx);
        return h("button.opt", { type: "button", disabled: !allowed, style: { animationDelay: 0.08 + i * 0.05 + "s" }, onclick: () => {
          const out = resolveEvent(i);
          G.lastPopupReal = performance.now();
          m.close();
          if (out) toast(out, "info");
          this.refresh();
        } }, o.t, o.tip ? h("small", {}, o.tip) : null);
      }))), { title, close: false, cls: `event-modal ev-${style} tier-${tier}`, onclose: () => { this.modalOpen = false; } });
  }
  battlePrompt() {
    const s = G.s, p = s.pendingBattle;
    const att = p.attackers.map(AR).filter(Boolean), def = p.defenders.map(AR).filter(Boolean);
    if (!att.length || !def.length) { s.pendingBattle = null; return; }
    this.modalOpen = true;
    const { me, foe, mineAtt, share } = battleOdds(p);
    const size = (l) => l.reduce((n, a) => n + armySize(a), 0);
    const side = (l) => h("div.side", {}, h("img", { src: armsURL(K(l[0].kingdom).arms, 56, 66) }), h("h4", {}, kname(l[0].kingdom)), h("div", {}, l.map((a) => a.name).join(", ")), h("b", {}, num(size(l)) + " men"),
      h("div.small", {}, compText(l)), h("div.small", {}, "Commander: " + (l[0].commander != null ? cname(l[0].commander) : "none")));
    // the approach: chosen before the armies close, it shifts the fight one way or another
    const cav = me.reduce((n, a) => n + Object.entries(a.units).reduce((m, [u, x]) => m + (UNITS[u].cls === "cav" ? x.n : 0), 0), 0), rng = me.reduce((n, a) => n + Object.entries(a.units).reduce((m, [u, x]) => m + (UNITS[u].cls === "rng" ? x.n : 0), 0), 0), tot = Math.max(1, size(me));
    let app = mineAtt ? (cav / tot > 0.2 ? "flank" : rng / tot > 0.3 ? "skirmish" : "frontal") : "hold";
    const appRow = h("div.approach");
    const drawApp = () => { clear(appRow); for (const [id, d] of Object.entries(APPROACHES)) appRow.appendChild(btn(`${d.icon} ${d.name}`, () => { app = id; drawApp(); }, { cls: "small" + (app === id ? " on" : ""), tip: d.desc + (id === "flank" ? ` (you have ${num(cav)} riders)` : id === "skirmish" ? ` (you have ${num(rng)} bowmen)` : "") })); };
    drawApp();
    const fight = (choice) => { m.close(); const r = resolvePendingBattle("auto", null, choice); this.battleReport(r, mineAtt); };
    const treat = (kind) => {
      const r = parley(kind);
      if (r.ok) { m.close(); this.modalOpen = false; toast(r.text, "good"); this.refresh(); return; }
      toast(r.text, "warn"); parleyRow.querySelectorAll("button").forEach((b) => { if (G.s.pendingBattle && G.s.pendingBattle.parleyed) b.disabled = true; });
    };
    const cost = bribeCost(p);
    const parleyRow = h("div.row", { style: { justifyContent: "center", gap: "6px" } },
      btn(`🏳 Demand their surrender (${Math.round(parleyChance(p, "surrender") * 100)}%)`, () => treat("surrender"), { cls: "small", tip: "If they are badly outmatched they may lay down their arms: their army is gone and you take ransoms. One herald only.", disabled: parleyChance(p, "surrender") <= 0 ? "They are not outmatched enough to yield: only a host facing far greater strength will lay down its arms" : false }),
      btn(`🪙 Pay them to withdraw · ${num(cost)} (${Math.round(parleyChance(p, "bribe") * 100)}%)`, () => treat("bribe"), { cls: "small", tip: "Buy your way out of a battle you would rather not fight. One herald only.", disabled: PK().gold < cost ? `You need ${num(cost)} gold` : false }));
    const m = modal(h("div.battle-prompt", {},
      h("p", { style: { textAlign: "center" } }, `${mineAtt ? "Your forces have caught the enemy" : "The enemy is upon you"} near ${typeof p.where === "string" ? p.where : p.where ? nearName(p.where) : "the field"}.`),
      h("div.vs", {}, side(me), h("div.big", {}, "VS"), side(foe)),
      h("div.odds", { tip: "Estimated strength from numbers, quality, experience and morale" }, h("i", { style: { width: share * 100 + "%", background: K(me[0].kingdom).color } }), h("i", { style: { flex: 1, background: K(foe[0].kingdom).color } })),
      h("p.small", { style: { textAlign: "center" } }, `Odds: ${share > 0.65 ? "strongly in your favour" : share > 0.53 ? "in your favour" : share > 0.47 ? "even" : share > 0.35 ? "against you" : "grim"}.`),
      h("div.small", { style: { textAlign: "center", marginTop: "6px" } }, h("b", {}, "Battle plan")), appRow,
      h("div.row", { style: { justifyContent: "center" } },
        btn("⚔ Command the battle", () => { m.close(); this.app.startBattle(); }, { cls: "gold", tip: "Fight it yourself on the 3D battlefield: formations, cavalry, archers and your commander" }),
        btn("⚔ Attack", () => fight(app === "hold" ? "frontal" : app), { cls: "red", tip: "Let the general fight it out with the plan chosen above" }),
        btn("🛡 Defend", () => fight("hold"), { tip: "Stand on the best ground and let them come: archers shoot longer and their attack is blunted" }),
        btn("Retreat", () => { m.close(); resolvePendingBattle("retreat"); toast("Your army falls back, losing stragglers.", "warn"); }, { tip: "Lose about a tenth of the army and some morale, but escape" })),
      h("div.small", { style: { textAlign: "center", marginTop: "8px" } }, h("b", {}, "Send a herald")), parleyRow),
      { title: "Battle!", close: false, onclose: () => { this.modalOpen = false; } });
  }
  battleReport(r, mineAtt) {
    if (!r || !r.winner) return;
    const sum = (o) => Object.values(o || {}).reduce((x, y) => x + y, 0);
    const won = (r.winner === "a") === mineAtt;
    const ours = sum(mineAtt ? r.aLoss : r.bLoss), theirs = sum(mineAtt ? r.bLoss : r.aLoss);
    const b = (G.s.battles || []).at(-1), name = b && b.day === G.s.day ? b.name : null;
    modal(h("div", { style: { textAlign: "center" } }, h("div.event-art", {}, won ? "🏆" : "🏳"), h("p.event-text", {}, battleStory(r, mineAtt, won, ours, theirs)),
      h("p", {}, `Our losses: ${num(ours)} · Enemy losses: ${num(theirs)}`),
      name ? h("p.small.muted", {}, `The chroniclers will call it the ${name}.`) : null), { title: won ? (name ? `Victory: the ${name}` : "Victory") : (name ? `Defeat: the ${name}` : "Defeat") });
  }
  gameOver() {
    this._goShown = true;
    this.modalOpen = true;
    const s = G.s, go = s.gameOver;
    const k = K(s.player.kid), last = k && CH(k.ruler);
    const line = ((k && k.line) || []).slice();
    if (last && last.alive) line.push({ name: last.name, byname: last.byname, from: last.reignFrom, to: s.day, how: "" });
    const yrs = (a, b) => { const n = Math.round((b - a) / 360); return n < 1 ? "under a year" : n === 1 ? "1 year" : `${n} years`; };
    const years = Math.floor(s.day / 360);
    modal(h("div.gameover", {}, h("p", {}, typeof go === "string" ? go : go.text || "Your house has fallen."),
      line.length ? h("div.line", { style: { margin: "10px 0 12px", textAlign: "left" } }, line.map((r) => h("div.line-r", {}, h("span.line-n", {}, `${r.name}${r.byname ? " " + r.byname : ""}`), h("span.small.muted", {}, [r.from != null ? `reigned ${yrs(r.from, r.to)}` : null, r.how ? `died ${r.how}` : null].filter(Boolean).join(", "))))) : null,
      h("p.small", {}, `${years ? `${years} year${years > 1 ? "s" : ""}` : "Less than a year"} of history. Battles won ${s.stats.battlesWon}, lost ${s.stats.battlesLost}. Towns taken ${s.stats.sieges}.`),
      h("div.row", { style: { justifyContent: "center" } }, btn("Return to title", () => location.reload(), { cls: "gold" }))), { title: "The End of a Reign", close: false });
  }
  menu() {
    const app = this.app;
    setSpeed(0);
    const m = modal(h("div.col", {},
      btn("Resume", () => m.close(), { cls: "gold" }),
      btn("Save", () => { m.close(); saveMenu(); }),
      btn("Settings", () => { m.close(); settings(app); }),
      btn("How to play", () => { m.close(); help(); }),
      btn("Quit to title", () => location.reload(), { cls: "red" })), { title: "Sovereign" });
  }
}

/* ---------- order logic shared with the inspector ---------- */
export function armyOrder(a, hit) {
  const s = G.s, o = hit.obj;
  if (a.fleet != null) { const f = FL(a.fleet); return f ? fleetOrder(f, hit) : "The army is at sea"; }
  if (o && o.type === "settlement") {
    const st = ST(o.id);
    if (hostile(a.kingdom, ctrl(st))) return orderMove(a, st.x, st.y, { type: "siege", sid: st.id }) || void toast(`${a.name} marches to besiege ${st.name}.`, "war");
    if (!atWar(a.kingdom, ctrl(st)) && ctrl(st) !== a.kingdom && !K(a.kingdom).allies.includes(ctrl(st))) return `You are not at war with ${kname(ctrl(st))}. Declare war first (Diplomacy).`;
    return orderMove(a, st.x, st.y, { type: "station", sid: st.id }) || void toast(`${a.name} marches to ${st.name}.`);
  }
  if (o && o.type === "army") {
    const t = AR(o.id);
    if (t && hostile(a.kingdom, t.kingdom)) return orderMove(a, t.x, t.y, { type: "intercept", target: t.id }) || void toast(`${a.name} moves to attack ${t.name}.`, "war");
    if (t && t.kingdom === a.kingdom) return orderMove(a, t.x, t.y, { type: "move" });
  }
  if (o && o.type === "fleet") {
    const f = FL(o.id);
    if (f && f.kingdom === a.kingdom) {
      const land = nearestLand(f.x, f.y);
      if (!land) return "That fleet is too far from any shore";
      return orderMove(a, land.x, land.y, { type: "embark", fleet: f.id }) || void toast(`${a.name} marches to board ${f.name}.`);
    }
  }
  if (o && o.type === "poi") { const p = poi(o.id); if (p) return orderMove(a, p.x, p.y, { type: "visit", label: p.name, poi: p.id }) || void toast(`${a.name} sets out for ${p.name}.`); }
  if (o && o.type === "caravan") { const c = CV(o.id); if (c) return orderMove(a, c.x, c.y, { type: "move" }) || void toast(`${a.name} rides to meet the caravan.`); }
  if (hit.water) return "Armies can't walk on water: embark them on a fleet (right-click one of your fleets).";
  return orderMove(a, hit.x, hit.z, { type: "move" });
}
export function fleetOrder(f, hit) {
  const o = hit.obj;
  if (o && o.type === "settlement") {
    const st = ST(o.id);
    if (!st.coastal || !st.dock) return `${st.name} has no harbour`;
    if (hostile(f.kingdom, ctrl(st))) return orderSail(f, st.dock.x, st.dock.y, { type: "blockade", sid: st.id }) || void toast(`${f.name} sails to blockade ${st.name}.`, "war");
    return orderSail(f, st.dock.x, st.dock.y, { type: "dock", sid: st.id }) || void toast(`${f.name} sails for ${st.name}.`);
  }
  if (o && o.type === "fleet") {
    const t = FL(o.id);
    if (t && hostile(f.kingdom, t.kingdom)) return orderSail(f, t.x, t.y, { type: "intercept", target: t.id }) || void toast(`${f.name} gives chase to ${t.name}.`, "war");
  }
  if (!hit.water) {
    if (f.cargo.length) return orderSail(f, hit.x, hit.z, { type: "land", x: Math.floor(hit.x), y: Math.floor(hit.z) }) || void toast(`${f.name} sails to put the army ashore.`, "war");
    return orderSail(f, hit.x, hit.z, { type: "move" });
  }
  return orderSail(f, hit.x, hit.z, { type: "move" });
}
function nearestLand(x, y) {
  const w = G.world;
  let best = null, bd = 9;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const nx = Math.floor(x) + dx, ny = Math.floor(y) + dy;
    if (!inb(nx, ny) || w.h[idx(nx, ny)] <= 0) continue;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = { x: nx, y: ny }; }
  }
  return best;
}
export function compText(list) {
  const c = { inf: 0, rng: 0, cav: 0, sup: 0 };
  for (const a of list) for (const u in a.units) c[UNITS[u].cls] += a.units[u].n;
  return Object.entries(c).filter(([, n]) => n > 0).map(([k, n]) => `${UNIT_ICON[k]} ${num(n)}`).join("  ");
}
/* The face of the person an event is about, when it names one. */
function whoPortrait(e, ctx) {
  let c;
  try { c = e.who ? CH(e.who(ctx)) : null; } catch { c = null; }
  if (!c) return null;
  const k = c.kingdom != null ? K(c.kingdom) : null;
  const rank = k && k.ruler === c.id ? (k.rank === "king" && /^Republic of/.test(k.name) ? "doge" : k.rank) : null;
  return h("div.event-who", { tip: cname(c.id) }, h("div.portrait-box", { style: { width: "64px", height: "75px" }, html: portraitSVG(c, { age: ageOf(c), color: k ? k.color : "#555", color2: k ? k.color2 : "#ccc", rank }) }), h("div.small", {}, c.name));
}
export function titleOf(k, c) {
  const f = c.female;
  const t = rankStyle(k)[f ? 1 : 0];
  return k.landless ? (f ? "Pretender Queen" : "Pretender King") : t;
}
function saveMenu() {
  const m = modal(h("div.col", {},
    h("p.small", {}, "Choose a slot to save into."),
    ["quick", "slot1", "slot2", "slot3"].map((slot) => btn("Save to " + slot, () => { const r = save(slot); toast(r || "Saved to " + slot + ".", r ? "bad" : "good"); m.close(); }))), { title: "Save Game" });
}
function settings(app) {
  {
    const m = modal(h("div.col", {},
      graphicsBlock(app, () => { m.close(); settings(app); }),
      soundBlock(() => { m.close(); settings(app); }),
      h("label", {}, "Length of a day and night on the map"),
      h("div.row", {}, [[120, "2 min"], [360, "6 min"], [900, "15 min"], [1e9, "Always day"]].map(([v, l]) => btn(l, () => { setPref("dayLength", v); app.prefs.dayLength = v; app.world3d.dayLength = v; if (v > 1e8) app.world3d.tod = 0.42; m.close(); }, { cls: app.prefs.dayLength === v ? "gold" : "" }))),
      h("label", {}, "Autosave every three months"),
      h("div.row", {}, btn(app.prefs.autosave ? "On" : "Off", () => { app.prefs.autosave = app.prefs.autosave ? 0 : 1; setPref("autosave", app.prefs.autosave); m.close(); })),
      h("label", {}, "Map labels (L)"),
      h("div.row", {}, btn(app.world3d.labelsOn ? "Shown" : "Hidden", () => { app.world3d.labelsOn = !app.world3d.labelsOn; setPref("labels", app.world3d.labelsOn); m.close(); }))), { title: "Settings", cls: "wide" });
  }
}
export { portraitSVG, landError, embarkError, capacity, loaded };

/* a few lines on how the day went, from what really happened in it */
function battleStory(r, mineAtt, won, ours, theirs) {
  const me = mineAtt ? r.aStart : r.bStart, foe = mineAtt ? r.bStart : r.aStart, wt = G.s.weather?.type;
  const pick = (a) => a[(G.s.day + (me | 0)) % a.length];
  const lines = [];
  if (r.terrain === "hills") lines.push(pick(["The armies met on broken, rising ground.", "It was fought up and down a long hillside."]));
  else if (r.terrain === "forest") lines.push(pick(["It was fought among the trees, where no line could stay straight for long.", "The woods broke both armies into knots of struggling men."]));
  else if (r.river) lines.push(pick(["The fighting swayed back and forth across the ford.", "Men drowned in the river as well as fell on its banks."]));
  if (won) {
    if (foe > me * 1.25) lines.push("Outnumbered, your men held their ground, and it was the enemy line that broke first.");
    else if (r.rounds <= 3) lines.push(pick(["The first charge was enough: the enemy broke and fled before the sun was high.", "It was over almost before it began. The enemy ran."]));
    else if (r.rounds >= 7) lines.push("It was a long, grinding day; only towards dusk did the enemy give way.");
    else lines.push(pick(["The enemy line wavered, bent and broke.", "Step by step the enemy were pushed back, until they turned and ran."]));
    if (theirs > ours * 3) lines.push("The pursuit cut down many more as they fled.");
  } else {
    if (me > foe * 1.25) lines.push("For all their numbers, your men could not break the enemy line.");
    if (ours < theirs) lines.push("Your army sold itself dearly before it gave ground, and left the field in order.");
    else lines.push(pick(["The line broke, and the retreat became a rout.", "Our lines buckled and the army was driven from the field."]));
  }
  if (wt === "rain" || wt === "storm") lines.push("The rain turned the field to mud.");
  else if (wt === "snow") lines.push("Snow fell on the dead.");
  else if (wt === "fog") lines.push("In the fog, half the men never saw the enemy until it was upon them.");
  return lines.join(" ");
}
