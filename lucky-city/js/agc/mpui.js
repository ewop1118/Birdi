/* Lucky City · Air & Ground Command · mpui.js
   The multiplayer screens: finding the server, choosing a call sign, hosting or joining a room with a code,
   and the room itself (teams, pilot cards, aircraft, airfield, ready-up, host settings, countdown). The battle
   is the normal cockpit (ui.js) fed by mpclient.js. Pilots are known only by a display name: no accounts,
   no email, nothing personal. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const AGC = LC.AGC, U = LC.util, Net = AGC.Net, NET = Net.NET, MP = AGC.MP;
  const esc = U.esc;
  const NAME_KEY = "lc-mp-name";
  const ui = () => AGC.UI._mp;
  const snd = (n) => ui().snd(n);
  const toast = (msg, o) => { try { LC.UI.toast(msg, o || {}); } catch (e) { /* no toasts */ } };
  const savedName = () => { try { return root.localStorage.getItem(NAME_KEY) || ""; } catch (e) { return ""; } };
  const saveName = (n) => { try { root.localStorage.setItem(NAME_KEY, n); } catch (e) { /* storage blocked */ } };

  const S = {
    conn: null, server: null, status: "idle", body: null, active: false, room: null, list: [], net: null,
    createMap: "frontier", createPub: false, code: "", err: "", listT: 0, cdT: 0, cdEnd: 0, wanted: false, building: false, joinedAs: null,
  };

  /* ================= Connection ================= */
  function ensureConn() {
    if (S.conn && !S.conn.closed) return;
    S.status = "finding"; draw();
    MP.findServer().then((sv) => {
      S.server = sv;
      if (!sv.url) { S.status = "noserver"; draw(); return; }
      connect(sv.url);
    });
  }
  function connect(url) {
    if (S.conn) S.conn.close();
    const c = (S.conn = new MP.Conn());
    c.on("state", (st) => {
      S.status = st === "open" ? "online" : st;
      if (st === "closed" && !S.room) S.status = "offline";
      paintStatus();
      if (st === "open") { c.send({ t: "list" }); }
      if (!S.room || st === "open") draw();
    });
    c.on("welcome", (m) => {
      // a different pilot id means the server forgot us (it restarted): any room we were in is gone
      if (S.lastPid && m.pid !== S.lastPid && S.room) {
        S.room = null; stopCountdown();
        if (ui().battleNet()) { S.net = null; ui().exitBattle(); }
        toast("The game server restarted, so the room closed.", { type: "error" });
      }
      S.lastPid = m.pid;
      if (!S.room) draw(); else paintStatus();
    });
    c.on("rooms", (m) => { S.list = Array.isArray(m.list) ? m.list : []; if (!S.room) paintList(); });
    c.on("room", onRoom);
    c.on("start", onStart);
    c.on("s", (m) => { if (S.net) S.net.snapshot(m); });
    c.on("fix", (m) => { if (S.net) S.net.fix(m); });
    c.on("end", (m) => { if (S.net && m.mid === S.net.mid) S.net.end(m); });
    c.on("left", (m) => {
      const was = S.room; S.room = null; S.joinedAs = null; stopCountdown();
      if (m.why === "kicked") toast("The host removed you from room " + (was ? was.code : "") + ".", { type: "error" });
      else if (m.why === "closed") toast("The room was closed.", {});
      else if (m.why === "timeout") toast("You were away too long and left the room.", {});
      if (ui().battleNet() && ui().battleNet() === S.net && !S.net.M.over) { S.net = null; ui().exitBattle(); }
      draw();
    });
    c.on("err", (m) => {
      if (m.code === "notready" && S.room && S.room.host === myPid()) {
        LC.UI.confirm("Start anyway?", "<p>" + esc(m.msg) + " Pilots who aren't ready still join the battle.</p>", "Start the battle").then((ok) => { if (ok) c.send({ t: "start", force: true }); });
        return;
      }
      if (m.code === "nocode" || m.code === "locked" || m.code === "full" || m.code === "rate") { S.err = m.msg; paintErr(); }
      else toast(m.msg, { type: "error" });
      snd("error");
    });
    c.connect(url, () => ({ name: savedName() || undefined, lvl: AGC.rankInfo().index }));
  }
  const myPid = () => (S.conn && S.conn.me ? S.conn.me.pid : null);
  const me = () => (S.room ? S.room.players.find((p) => p.pid === myPid()) : null);

  /* ================= Room events ================= */
  function onRoom(m) {
    const first = !S.room || S.room.code !== m.code;
    S.room = m; S.err = "";
    if (first) {
      // bring this pilot's hangar choice into the room
      const a = AGC.state(), ac = a.owned[a.selected] ? a.selected : "kestrel";
      S.conn.send({ t: "me", ac, look: AGC.look(ac) });
      snd("good");
      prebuild(m.map);
    } else if (S.prevMap !== m.map) prebuild(m.map);
    S.prevMap = m.map;
    if (m.state === "countdown") startCountdown(m.cd); else stopCountdown();
    if (!ui().inBattle()) draw();
  }
  /** Build the battlefield while everyone gets ready, so the battle opens straight away. */
  function prebuild(mapId) {
    const def = AGC.mapDef(mapId); if (!def) return;
    clearTimeout(prebuild.t);
    prebuild.t = setTimeout(() => {
      const go = () => { try { AGC.World.get(def); } catch (e) { /* built again at the start */ } };
      if (root.requestIdleCallback) root.requestIdleCallback(go, { timeout: 3000 }); else go();
    }, 1200);
  }
  function onStart(m) {
    const cur = ui().battleNet();
    if (cur && S.net && cur === S.net && S.net.mid === m.mid) { S.net.begin(m); return; } // back after a reconnect
    const def = AGC.mapDef(m.map);
    S.building = true; stopCountdown(); draw();
    setTimeout(() => {
      S.building = false;
      if (!S.room) return;
      const world = AGC.World.get(def);
      S.net = new MP.NetMatch(S.conn, m, world);
      ui().startNetBattle(S.net, MP.weatherFor(m.seed));
    }, 40);
  }
  function startCountdown(cd) {
    S.cdEnd = performance.now() + cd * 1000;
    if (S.cdT) return;
    let lastN = -1;
    S.cdT = setInterval(() => {
      const el = S.body && U.$("[data-cd]", S.body); if (!el) return;
      const n = Math.max(0, Math.ceil((S.cdEnd - performance.now()) / 1000));
      if (n !== lastN) { lastN = n; el.textContent = n || "GO"; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); snd(n ? "tick" : "whoosh"); }
    }, 80);
  }
  function stopCountdown() { clearInterval(S.cdT); S.cdT = 0; }

  /* ================= Drawing ================= */
  function statusText() {
    const c = S.conn;
    switch (S.status) {
      case "finding": return ["wait", "Looking for the game server…"];
      case "connecting": return ["wait", "Connecting…"];
      case "reconnecting": return ["wait", "Reconnecting…"];
      case "online": return ["ok", "Online" + (S.server && S.server.addr ? " · " + S.server.addr : "") + (c && c.rtt ? " · " + Math.round(c.rtt) + " ms" : "")];
      case "noserver": return ["off", "No game server found"];
      default: return ["off", "Offline"];
    }
  }
  function paintStatus() { const el = S.body && U.$("[data-mpstatus]", S.body); if (el) { const [k, t] = statusText(); el.className = "mp-status " + k; el.innerHTML = "<i></i>" + esc(t); } }
  function paintErr() { const el = S.body && U.$("[data-err]", S.body); if (el) { el.textContent = S.err || ""; el.hidden = !S.err; } }
  const statusPill = () => { const [k, t] = statusText(); return '<span class="mp-status ' + k + '" data-mpstatus><i></i>' + esc(t) + "</span>"; };

  function draw() {
    if (!S.active || !S.body || !S.body.isConnected || ui().inBattle()) return;
    clearInterval(S.listT); S.listT = 0;
    if (S.building) { S.body.innerHTML = '<div class="mp-building"><div class="agc-load-ring"></div><b>Building the battlefield…</b><span>Room ' + esc(S.room ? S.room.code : "") + "</span></div>"; return; }
    if (S.status === "noserver" || (!S.room && S.status !== "online" && !(S.conn && S.conn.me))) return drawConnect();
    if (S.room) return drawLobby();
    drawHome();
  }

  /* ---------- no server / connecting ---------- */
  function serverHelp() {
    return '<details class="mp-server"' + (S.status === "noserver" ? " open" : "") + "><summary>Game server" + (S.server && S.server.addr ? ": " + esc(S.server.addr) : "") + "</summary>" +
      "<p>Multiplayer needs a game server: one small program that runs the battles for the whole class. A teacher (or anyone) starts it on one computer with " +
      "<kbd>node lucky-city/server/server.js</kbd> and everyone opens the address it prints. If your class uses a hosted server, type its address here.</p>" +
      '<div class="mp-row"><input type="text" data-addr placeholder="e.g. 192.168.1.20:8787 or wss://game.example.org" value="' + esc(MP.savedServer()) + '" maxlength="200" spellcheck="false" autocomplete="off"><button type="button" class="agc-btn sm" data-addrgo>Connect</button>' +
      (MP.savedServer() ? '<button type="button" class="agc-btn sm ghost" data-addrclear>Forget</button>' : "") + "</div></details>";
  }
  function bindServer() {
    const go = U.$("[data-addrgo]", S.body), inp = U.$("[data-addr]", S.body);
    if (go) go.addEventListener("click", () => { const v = inp.value.trim(); if (!MP.wsUrl(v)) { toast("That isn't a server address.", { type: "error" }); return; } MP.saveServer(v); if (S.conn) S.conn.close(); S.conn = null; ensureConn(); });
    if (inp) inp.addEventListener("keydown", (e) => { if (e.key === "Enter") go.click(); });
    const clr = U.$("[data-addrclear]", S.body); if (clr) clr.addEventListener("click", () => { MP.saveServer(""); if (S.conn) S.conn.close(); S.conn = null; ensureConn(); });
  }
  function drawConnect() {
    S.body.innerHTML = '<div class="mp-wrap"><div class="mp-hero"><div><span class="agc-eyebrow">Multiplayer</span><h2>Classroom battles</h2><p>Blue against Red, up to ' + NET.MAX_PLAYERS + " pilots in one room. Join with a five-letter room code.</p></div>" + statusPill() + "</div>" +
      (S.status === "noserver" ? '<section class="agc-panel mp-noserver"><h3>No game server here yet</h3><p>This copy of the game is a plain web page, which can\'t connect pilots to each other by itself. Start the game server (it\'s included) or enter your class server\'s address below.</p></section>'
        : '<section class="agc-panel mp-wait"><div class="agc-load-ring"></div><b>' + esc(statusText()[1]) + "</b></section>") + serverHelp() + "</div>";
    bindServer();
  }

  /* ---------- home: call sign, join, host, open rooms ---------- */
  function mapOptions(sel) { return AGC.MAPS.map((m) => '<option value="' + m.id + '"' + (m.id === sel ? " selected" : "") + ">" + esc(m.name) + "</option>").join(""); }
  function drawHome() {
    const name = S.conn && S.conn.me ? S.conn.me.name : "";
    S.body.innerHTML = '<div class="mp-wrap"><div class="mp-hero"><div><span class="agc-eyebrow">Multiplayer</span><h2>Classroom battles</h2><p>Two teams of real pilots fight for the same points while AI ground armies push the front line. Up to ' + NET.MAX_PLAYERS + " pilots in a room.</p></div>" + statusPill() + "</div>" +
      '<div class="mp-home">' +
      '<section class="agc-panel mp-id"><span class="agc-eyebrow">Your call sign</span><div class="mp-row"><input type="text" data-name maxlength="16" value="' + esc(name) + '" spellcheck="false" autocomplete="off" aria-label="Call sign"><button type="button" class="agc-btn sm ghost" data-dice title="A random call sign">🎲</button><button type="button" class="agc-btn sm" data-setname>Save</button></div>' +
      '<small class="mp-fine">Other pilots see only this name. Use a nickname, not your full name. Letters, numbers, spaces, - and _ (2–16).</small></section>' +
      '<section class="agc-panel mp-join"><span class="agc-eyebrow">Join a room</span><input class="mp-codein" type="text" data-code maxlength="5" value="' + esc(S.code) + '" placeholder="CODE" spellcheck="false" autocomplete="off" autocapitalize="characters" aria-label="Room code"><button type="button" class="agc-btn gold" data-join>Join</button><small class="mp-err" data-err' + (S.err ? "" : " hidden") + ">" + esc(S.err) + "</small></section>" +
      '<section class="agc-panel mp-host"><span class="agc-eyebrow">Host a room</span><label class="mp-lbl">Map <select data-cmap>' + mapOptions(S.createMap) + "</select></label>" +
      '<div class="mp-seg" role="radiogroup"><button type="button" data-cpub="0" class="' + (S.createPub ? "" : "on") + '"><b>Private</b><small>Only people with the code</small></button><button type="button" data-cpub="1" class="' + (S.createPub ? "on" : "") + '"><b>Public</b><small>Listed on this server</small></button></div>' +
      '<button type="button" class="agc-btn battle sm" data-create><span>CREATE ROOM</span></button></section>' +
      "</div>" +
      '<section class="agc-panel mp-public"><div class="mp-phead"><span class="agc-eyebrow">Open rooms on this server</span><button type="button" class="agc-btn sm ghost" data-refresh>Refresh</button></div><div data-list></div></section>' +
      serverHelp() + "</div>";
    paintList();
    const $ = (s) => U.$(s, S.body);
    const nameIn = $("[data-name]");
    const setName = () => {
      const n = Net.cleanName(nameIn.value);
      if (!n) { toast("That call sign can't be used. Use 2–16 letters or numbers, and keep it friendly.", { type: "error" }); snd("error"); return; }
      saveName(n); S.conn.send({ t: "name", name: n }); snd("good"); toast("Call sign saved: " + n);
    };
    $("[data-setname]").addEventListener("click", setName);
    nameIn.addEventListener("keydown", (e) => { if (e.key === "Enter") setName(); });
    $("[data-dice]").addEventListener("click", () => { nameIn.value = Net.genName(); snd("click"); });
    const codeIn = $("[data-code]");
    codeIn.addEventListener("input", () => { const p = codeIn.selectionStart; codeIn.value = Net.normCode(codeIn.value); S.code = codeIn.value; try { codeIn.setSelectionRange(p, p); } catch (e) { /* fine */ } if (S.err) { S.err = ""; paintErr(); } });
    const join = () => { const c = Net.normCode(codeIn.value); if (!Net.validCode(c)) { S.err = "Room codes are 5 letters and numbers."; paintErr(); snd("error"); return; } S.conn.send({ t: "join", code: c }); };
    $("[data-join]").addEventListener("click", join);
    codeIn.addEventListener("keydown", (e) => { if (e.key === "Enter") join(); });
    $("[data-cmap]").addEventListener("change", (e) => { S.createMap = e.target.value; });
    U.$$("[data-cpub]", S.body).forEach((b) => b.addEventListener("click", () => { S.createPub = b.dataset.cpub === "1"; U.$$("[data-cpub]", S.body).forEach((x) => x.classList.toggle("on", x === b)); snd("click"); }));
    $("[data-create]").addEventListener("click", () => { snd("whoosh"); S.conn.send({ t: "create", map: S.createMap, pub: S.createPub, len: 600, bots: 2 }); });
    $("[data-refresh]").addEventListener("click", () => { S.conn.send({ t: "list" }); snd("click"); });
    S.body.addEventListener("click", onListClick);
    bindServer();
    S.listT = setInterval(() => { if (S.active && !S.room && S.conn && S.conn.online) S.conn.send({ t: "list" }); }, 5000);
  }
  function onListClick(e) { const b = e.target.closest && e.target.closest("[data-joincode]"); if (b && S.conn) S.conn.send({ t: "join", code: b.dataset.joincode }); }
  function paintList() {
    const el = S.body && U.$("[data-list]", S.body); if (!el) return;
    const STATE = { lobby: "In the room", countdown: "Starting", playing: "Battle on", ended: "Between battles" };
    el.innerHTML = S.list.length ? '<ul class="mp-rooms">' + S.list.map((r) => '<li><b class="mp-rcode">' + esc(r.code) + "</b><span>" + esc(r.name) + "<small>" + esc((AGC.mapDef(r.map) || {}).name || "") + " · " + esc(STATE[r.state] || "") + '</small></span><em>' + r.n + " / " + r.max + '</em><button type="button" class="agc-btn sm" data-joincode="' + esc(r.code) + '">Join</button></li>').join("") + "</ul>"
      : '<p class="agc-muted">No public rooms right now. Host one, or join a private room with its code.</p>';
  }

  /* ---------- the room ---------- */
  function fieldsFor(def, team) {
    return [{ key: team, name: "Main airfield", at: def[team].field }].concat((def.extraFields || []).filter((f) => f.team === team).map((f) => ({ key: f.key, name: f.name, at: f.at })));
  }
  function paintOf(look) { const p = (AGC.PAINTS || []).find((x) => x.id === (look && look.paint)) || AGC.PAINTS[0]; return p.c; }
  function card(p, room, mine, host) {
    const ac = AGC.aircraft(p.ac) || AGC.AIRCRAFT[0], c = paintOf(p.look), rk = AGC.RANKS[Math.min(p.lvl || 0, AGC.RANKS.length - 1)];
    const em = ui().ICON[(p.look && p.look.emblem) || "star"] || ui().ICON.star;
    const isHost = p.pid === room.host, you = p.pid === mine;
    return '<li class="mp-card' + (you ? " me" : "") + (p.ready ? " ready" : "") + (p.conn ? "" : " off") + '" style="--p1:' + c[0] + ";--p2:" + c[1] + ";--p3:" + c[2] + '">' +
      '<div class="mp-av">' + em + "</div>" +
      '<div class="mp-who"><b>' + esc(p.name) + (isHost ? ' <span class="mp-host" title="Host">' + ui().ICON.crown + "</span>" : "") + (you ? ' <em class="you">YOU</em>' : "") + "</b>" +
      "<small>" + ui().rankBadge(p.lvl || 0) + esc(rk.name) + " · " + esc(ac.name) + "</small></div>" +
      '<div class="mp-state"><span class="mp-ready">' + (isHost ? "HOST" : p.ready ? "READY" : "NOT READY") + '</span><small><i class="mp-dot ' + (p.conn ? (p.ping > 250 ? "slow" : "ok") : "off") + '"></i>' + (p.conn ? (p.ping ? p.ping + " ms" : "online") : "reconnecting") + "</small></div>" +
      (host && !you && room.state !== "playing" && room.state !== "countdown" ? '<div class="mp-hc"><button type="button" data-move="' + esc(p.pid) + '" data-to="' + (p.team === "blue" ? "red" : "blue") + '" title="Move to the other team">⇄</button><button type="button" data-kick="' + esc(p.pid) + '" title="Remove from the room">✕</button></div>' : "") +
      "</li>";
  }
  function drawLobby() {
    const room = S.room, mine = myPid(), m = me(), host = room.host === mine, def = AGC.mapDef(room.map) || AGC.MAPS[0];
    const team = (t) => room.players.filter((p) => p.team === t);
    const playing = room.state === "playing", locked = playing || room.state === "countdown";
    const a = AGC.state(), owned = AGC.AIRCRAFT.filter((x) => a.owned[x.id]);
    const fields = m ? fieldsFor(def, m.team) : [];
    const waiting = room.players.filter((p) => p.pid !== room.host && p.conn && !p.ready).length;
    const sel = (k, opts, cur) => '<select data-host="' + k + '"' + (host && !locked ? "" : " disabled") + ">" + opts.map(([v, n]) => '<option value="' + v + '"' + (String(v) === String(cur) ? " selected" : "") + ">" + esc(n) + "</option>").join("") + "</select>";
    const teamCol = (t, name) => {
      const list = team(t), mineHere = m && m.team === t;
      return '<section class="mp-team ' + t + (mineHere ? " mine" : "") + '"><header><b>' + name + "</b><span>" + list.length + " pilot" + (list.length === 1 ? "" : "s") + "</span>" +
        (m && !mineHere && !locked ? '<button type="button" class="agc-btn sm" data-team="' + t + '">Join ' + (t === "blue" ? "Blue" : "Red") + "</button>" : "") + "</header>" +
        '<ul class="mp-cards">' + list.map((p) => card(p, room, mine, host)).join("") + (list.length ? "" : '<li class="mp-empty">No pilots yet</li>') + "</ul>" +
        (room.bots ? '<p class="mp-bots">+ ' + (room.bots / 2) + " AI pilot" + (room.bots > 2 ? "s" : "") + " (BOT)</p>" : "") + "</section>";
    };
    S.body.innerHTML = '<div class="mp-wrap mp-lobby state-' + room.state + '">' +
      '<header class="mp-lhead"><div class="mp-code"><span class="agc-eyebrow">Room code</span><div class="mp-tiles" data-copy title="Copy the code">' + [...room.code].map((ch) => "<b>" + esc(ch) + "</b>").join("") + '</div><button type="button" class="agc-btn sm ghost" data-copy>Copy</button></div>' +
      '<div class="mp-lmeta"><b>' + esc(room.name) + "</b><small>" + (room.pub ? "Public · listed on this server" : "Private · join with the code") + (room.locked ? " · Locked" : "") + " · " + room.players.length + " / " + room.max + " pilots</small>" + statusPill() + "</div>" +
      '<button type="button" class="agc-btn sm ghost" data-leave>Leave room</button></header>' +
      (room.state === "ended" ? '<div class="mp-banner">Battle over. ' + (host ? "Change the settings or start a rematch when everyone is ready." : "Get ready for the rematch.") + "</div>" : "") +
      (playing ? '<div class="mp-banner live">A battle is on in this room. You join it in a moment…</div>' : "") +
      '<div class="mp-lgrid">' + teamCol("blue", "Blue squadron") +
      '<section class="mp-mid">' +
      '<div class="agc-panel mp-mapcard"><canvas width="300" height="300" data-lmap></canvas><div><span class="agc-eyebrow">Battlefield</span><b>' + esc(def.name) + "</b><small>" + esc(def.desc) + "</small></div></div>" +
      '<div class="agc-panel mp-settings"><span class="agc-eyebrow">Match settings' + (host ? "" : " · set by the host") + "</span><div class=\"mp-sgrid\">" +
      "<label>Map " + sel("map", AGC.MAPS.map((x) => [x.id, x.name]), room.map) + "</label>" +
      "<label>Length " + sel("len", NET.LENGTHS.map((x) => [x, x / 60 + " minutes"]), room.len) + "</label>" +
      "<label>AI pilots " + sel("bots", NET.BOTS.map((x) => [x, x ? x / 2 + " per team" : "None"]), room.bots) + "</label>" +
      "<label>Room size " + sel("max", [4, 8, 12, 16, 20, 24, 32].map((x) => [x, x + " pilots"]), room.max) + "</label>" +
      '<label class="mp-tog"><input type="checkbox" data-hostb="pub"' + (room.pub ? " checked" : "") + (host && !locked ? "" : " disabled") + "> Public</label>" +
      '<label class="mp-tog"><input type="checkbox" data-hostb="locked"' + (room.locked ? " checked" : "") + (host && !locked ? "" : " disabled") + "> Lock (no one new joins)</label></div>" +
      '<small class="mp-fine">Win by breaking the other team\'s strength (1,000) or having more when time runs out. Held points drain it; so do shoot-downs and map events.</small></div>' +
      (m ? '<div class="agc-panel mp-loadout"><span class="agc-eyebrow">Your aircraft</span><div class="mp-acs">' + owned.map((x) => '<button type="button" data-ac="' + x.id + '" class="' + (m.ac === x.id ? "on" : "") + '"' + (locked ? " disabled" : "") + "><b>" + esc(x.name) + "</b><small>" + esc(x.role) + "</small></button>").join("") + "</div>" +
        '<span class="agc-eyebrow">Take off from</span><div class="mp-fields">' + fields.map((f) => '<button type="button" data-field="' + f.key + '" class="' + (m.field === f.key ? "on" : "") + '">' + esc(f.name) + "</button>").join("") + "</div>" +
        '<small class="mp-fine">Upgrades are switched off in multiplayer so every aircraft flies the same for everyone.</small></div>' : "") +
      '<div class="mp-go">' + (host
        ? (room.state === "countdown" ? '<button type="button" class="agc-btn ghost" data-cancel>Cancel countdown</button>' : '<button type="button" class="agc-btn battle" data-start' + (playing ? " disabled" : "") + "><span>START BATTLE</span><small>" + (waiting ? waiting + " pilot" + (waiting > 1 ? "s" : "") + " not ready yet" : "Everyone is ready") + "</small></button>")
        : '<button type="button" class="agc-btn battle' + (m && m.ready ? " readied" : "") + '" data-ready' + (locked ? " disabled" : "") + "><span>" + (m && m.ready ? "READY ✓" : "READY UP") + "</span><small>" + (m && m.ready ? "Waiting for the host to start" : "Tell the host you're set") + "</small></button>") + "</div>" +
      "</section>" + teamCol("red", "Red squadron") + "</div>" +
      (room.state === "countdown" ? '<div class="mp-count"><span class="agc-eyebrow">Battle starting</span><b data-cd>' + Math.ceil(room.cd) + "</b><small>" + esc(def.name) + "</small></div>" : "") +
      "</div>";
    const $$ = (s) => U.$$(s, S.body), send = (o) => S.conn && S.conn.send(o);
    $$("[data-copy]").forEach((b) => b.addEventListener("click", () => { try { navigator.clipboard.writeText(room.code); toast("Room code " + room.code + " copied."); } catch (e) { /* no clipboard */ } snd("click"); }));
    $$("[data-leave]").forEach((b) => b.addEventListener("click", () => { leaveRoom(); snd("click"); }));
    $$("[data-team]").forEach((b) => b.addEventListener("click", () => { send({ t: "me", team: b.dataset.team }); snd("click"); }));
    $$("[data-ac]").forEach((b) => b.addEventListener("click", () => { const id = b.dataset.ac; send({ t: "me", ac: id, look: AGC.look(id) }); snd("click"); }));
    $$("[data-field]").forEach((b) => b.addEventListener("click", () => { send({ t: "me", field: b.dataset.field }); snd("click"); }));
    $$("[data-host]").forEach((s) => s.addEventListener("change", () => { const o = { t: "host" }; o[s.dataset.host] = s.dataset.host === "map" ? s.value : Number(s.value); send(o); snd("click"); }));
    $$("[data-hostb]").forEach((s) => s.addEventListener("change", () => { const o = { t: "host" }; o[s.dataset.hostb] = s.checked; send(o); snd("click"); }));
    $$("[data-move]").forEach((b) => b.addEventListener("click", () => { send({ t: "move", pid: b.dataset.move, team: b.dataset.to }); snd("click"); }));
    $$("[data-kick]").forEach((b) => b.addEventListener("click", () => {
      const p = room.players.find((x) => x.pid === b.dataset.kick); if (!p) return;
      LC.UI.confirm("Remove " + esc(p.name) + "?", "<p>They leave the room. They can rejoin with the code unless you lock the room.</p>", "Remove", true).then((ok) => { if (ok) send({ t: "kick", pid: p.pid }); });
    }));
    const st = U.$("[data-start]", S.body); if (st) st.addEventListener("click", () => { send({ t: "start" }); snd("whoosh"); });
    const cn = U.$("[data-cancel]", S.body); if (cn) cn.addEventListener("click", () => { send({ t: "cancel" }); snd("click"); });
    const rd = U.$("[data-ready]", S.body); if (rd) rd.addEventListener("click", () => { send({ t: "me", ready: !(m && m.ready) }); snd(m && m.ready ? "click" : "good"); });
    drawLobbyMap(U.$("[data-lmap]", S.body), def, m);
  }
  /** The lobby map: terrain, points and every airfield, with the one you take off from marked. */
  function drawLobbyMap(cv, def, m) {
    if (!cv) return;
    const draw = () => {
      if (!cv.isConnected) return;
      const w = AGC.World.get(def, 256);
      AGC.Render.mapPreview(cv, w, 0);
      const ctx = cv.getContext("2d"), s = cv.width;
      ["blue", "red"].forEach((t) => fieldsFor(def, t).forEach((f) => {
        const x = f.at[0] * s, y = f.at[1] * s, on = m && m.field === f.key;
        ctx.fillStyle = t === "blue" ? "#5fb4ff" : "#ff6b5f"; ctx.strokeStyle = on ? "#ffc94a" : "rgba(0,0,0,.6)"; ctx.lineWidth = on ? 3 : 1.5;
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x + 7, y + 6); ctx.lineTo(x - 7, y + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        if (on) { ctx.font = "700 11px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "#ffc94a"; ctx.fillText("YOU", x, y - 12); }
      }));
    };
    if (root.requestIdleCallback) root.requestIdleCallback(draw, { timeout: 300 }); else setTimeout(draw, 20);
  }

  /* ================= Public ================= */
  function render(body) {
    S.body = body; S.active = true;
    ensureConn();
    draw();
  }
  function away() { S.active = false; clearInterval(S.listT); S.listT = 0; }
  function leaveRoom() { if (S.conn) S.conn.send({ t: "leave" }); S.room = null; S.net = null; stopCountdown(); draw(); }
  /** Leaving Air & Ground Command: leave the room and hang up. */
  function shutdown() {
    away();
    if (S.conn) { if (S.room) S.conn.send({ t: "leave" }); S.conn.close(); }
    S.conn = null; S.room = null; S.net = null; S.status = "idle"; stopCountdown();
  }
  AGC.MPUI = { render, away, shutdown, leaveRoom, room: () => S.room, _S: S };
})(typeof window !== "undefined" ? window : globalThis);
