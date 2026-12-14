/* Lucky City · jobs.js
   The Employment Office: applications, ranks and promotions, timed work shifts with five
   different interactive activities, and paychecks. Pay depends on performance and rank. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const C = () => LC.CONFIG;
  const S = () => LC.state;

  const jobDef = (id) => C().jobs.find((j) => j.id === id);
  const record = (id) => S().jobs.records[id] || { shifts: 0, good: 0, best: 0, earned: 0, hiredAt: 0 };
  const isOpen = (job) => LC.Progress.level() >= (job.unlock.level || 1);

  /** Pay for one shift. perf is 0..1. */
  function payFor(job, perf, rankMult) {
    if (perf < 0.15) return { base: Math.round(job.minPay * 0.4 * rankMult), bonus: 0, total: Math.round(job.minPay * 0.4 * rankMult), early: true };
    const base = Math.round(job.minPay * rankMult);
    const bonus = Math.round((job.maxPay - job.minPay) * perf * rankMult);
    return { base, bonus, total: base + bonus, early: false };
  }

  /* =====================================================================
     Small SVG art for the activities
     ===================================================================== */
  const FOOD = {
    burger: { name: "Burger", svg: '<path d="M8 30c0-12 10-18 24-18s24 6 24 18z" fill="#e0a043"/><rect x="7" y="31" width="50" height="6" rx="3" fill="#5a3416"/><rect x="9" y="37" width="46" height="4" rx="2" fill="#5bb04a"/><path d="M9 42h46v4a6 6 0 0 1-6 6H15a6 6 0 0 1-6-6z" fill="#d6913a"/><circle cx="24" cy="20" r="1.4" fill="#fff6d6"/><circle cx="34" cy="17" r="1.4" fill="#fff6d6"/><circle cx="42" cy="22" r="1.4" fill="#fff6d6"/>' },
    cheese: { name: "Cheeseburger", svg: '<path d="M8 28c0-12 10-18 24-18s24 6 24 18z" fill="#e0a043"/><path d="M6 30h52l-8 8-6-4-6 5-6-5-6 5-6-5-6 4z" fill="#ffc928"/><rect x="7" y="35" width="50" height="6" rx="3" fill="#5a3416"/><path d="M9 42h46v4a6 6 0 0 1-6 6H15a6 6 0 0 1-6-6z" fill="#d6913a"/>' },
    fries: { name: "Fries", svg: '<g fill="#ffd34d">' + [16, 22, 28, 34, 40, 46].map((x, i) => '<rect x="' + x + '" y="' + (8 + (i % 3) * 3) + '" width="4.5" height="26" rx="1.5" transform="rotate(' + (i - 2.5) * 3 + " " + x + ' 30)"/>').join("") + '</g><path d="M12 26h40l-5 30H17z" fill="#d92b3a"/><path d="M25 38a7 6 0 0 0 14 0" stroke="#ffd34d" stroke-width="3" fill="none"/>' },
    soda: { name: "Soda", svg: '<rect x="38" y="4" width="4" height="18" rx="2" fill="#fff" transform="rotate(15 40 12)"/><path d="M16 18h32l-4 38H20z" fill="#2b7de0"/><rect x="14" y="14" width="36" height="6" rx="3" fill="#e6eef7"/><path d="M22 30h20l-1 10H23z" fill="#fff" opacity=".85"/>' },
    shake: { name: "Milkshake", svg: '<path d="M18 22h28l-4 34H22z" fill="#ff9ec4"/><path d="M14 22c0-8 8-12 18-12s18 4 18 12z" fill="#fff4f8"/><circle cx="32" cy="8" r="4" fill="#e0233d"/><rect x="38" y="2" width="3.5" height="20" rx="1.7" fill="#7dd3fc" transform="rotate(18 40 12)"/>' },
    nuggets: { name: "Nuggets", svg: '<path d="M8 34h48l-4 20H12z" fill="#2fa36b"/>' + [[18, 28], [30, 25], [42, 29], [24, 34], [37, 34]].map(([x, y]) => '<ellipse cx="' + x + '" cy="' + y + '" rx="8" ry="6" fill="#e3a14a" stroke="#b5762a" stroke-width="1.4"/>').join("") },
    salad: { name: "Salad", svg: '<path d="M6 32h52a26 22 0 0 1-52 0z" fill="#f1f1f1"/>' + [[18, 28, "#5bbf4a"], [30, 24, "#3f9e35"], [42, 28, "#5bbf4a"], [25, 30, "#e0443d"], [38, 30, "#ffb02e"]].map(([x, y, c]) => '<circle cx="' + x + '" cy="' + y + '" r="7" fill="' + c + '"/>').join("") },
    hotdog: { name: "Hot Dog", svg: '<rect x="6" y="26" width="52" height="14" rx="7" fill="#b8442a"/><path d="M8 32c6-4 10 4 16 0s10 4 16 0 10 4 16 0" stroke="#ffd34d" stroke-width="2.6" fill="none"/><path d="M4 34h56a8 8 0 0 1-8 10H12a8 8 0 0 1-8-10z" fill="#e0a043"/>' },
  };
  const foodSvg = (id) => '<svg viewBox="0 0 64 60" aria-hidden="true">' + FOOD[id].svg + "</svg>";

  const AISLES = [
    { id: "produce", name: "Produce", color: "#4caf50" },
    { id: "dairy", name: "Dairy", color: "#64b5f6" },
    { id: "bakery", name: "Bakery", color: "#d9a35b" },
    { id: "frozen", name: "Frozen", color: "#80deea" },
    { id: "household", name: "Household", color: "#ba68c8" },
  ];
  const PRODUCTS = [
    ["Bananas", "produce"], ["Red Apples", "produce"], ["Baby Spinach", "produce"], ["Avocados", "produce"], ["Carrots", "produce"], ["Strawberries", "produce"], ["Broccoli", "produce"],
    ["Whole Milk", "dairy"], ["Cheddar Cheese", "dairy"], ["Greek Yogurt", "dairy"], ["Butter", "dairy"], ["Eggs (Dozen)", "dairy"], ["Cream Cheese", "dairy"],
    ["Sourdough Loaf", "bakery"], ["Bagels", "bakery"], ["Croissants", "bakery"], ["Blueberry Muffins", "bakery"], ["Dinner Rolls", "bakery"], ["Cinnamon Buns", "bakery"],
    ["Frozen Peas", "frozen"], ["Ice Cream", "frozen"], ["Frozen Pizza", "frozen"], ["Fish Sticks", "frozen"], ["Ice Pops", "frozen"], ["Frozen Waffles", "frozen"],
    ["Paper Towels", "household"], ["Dish Soap", "household"], ["Laundry Pods", "household"], ["Trash Bags", "household"], ["Light Bulbs", "household"], ["Sponges", "household"],
  ];
  const FIRST = ["Ava", "Liam", "Maya", "Noah", "Zoe", "Eli", "Iris", "Owen", "Ruby", "Leo", "Nora", "Max", "Ella", "Sam", "Jade", "Theo", "Lila", "Finn", "Rosa", "Kai"];
  const LAST = ["Bennett", "Chen", "Delgado", "Ellis", "Fischer", "Garcia", "Hayes", "Ito", "Jensen", "Khan", "Lopez", "Moreau", "Novak", "Okafor", "Patel", "Quinn", "Rossi", "Silva", "Tanaka", "Walsh"];
  const ROOM_TYPES = ["King", "Double Queen", "Suite"];

  /* =====================================================================
     Activities. Each: create(host, api) -> { stop(), result() -> { perf, lines } }
     api: good(label), bad(label), hud(text)
     ===================================================================== */
  const ACTIVITIES = {};

  /* ---------- Fast food: order matching ---------- */
  ACTIVITIES.orders = (host, api) => {
    const TARGET = 8;
    let orders = 0, mistakes = 0, order = null, n = 100 + U.randInt(0, 50);
    host.innerHTML = '<div class="act act-orders"><div class="ticket" aria-live="polite"></div><div class="menu-grid"></div></div>';
    const ticket = U.$(".ticket", host), grid = U.$(".menu-grid", host);
    Object.keys(FOOD).forEach((id, i) => {
      const b = U.h("button.menu-item", { type: "button", dataset: { id }, html: foodSvg(id) + "<span>" + FOOD[id].name + "</span><kbd>" + (i + 1) + "</kbd>" });
      grid.append(b);
    });
    function newOrder() {
      n++;
      const count = U.randInt(2, Math.min(4, 2 + Math.floor(orders / 2)));
      const need = {};
      for (let i = 0; i < count; i++) { const id = U.pick(Object.keys(FOOD)); need[id] = (need[id] || 0) + 1; }
      order = { need, got: {} };
      paintTicket(true);
    }
    function paintTicket(fresh) {
      ticket.innerHTML = '<div class="ticket-head"><b>ORDER #' + n + '</b><span>' + (["Dine in", "To go", "Drive-thru"][n % 3]) + "</span></div><ul>" +
        Object.keys(order.need).map((id) => {
          const got = order.got[id] || 0, need = order.need[id];
          return '<li class="' + (got >= need ? "done" : "") + '">' + foodSvg(id) + "<span>" + FOOD[id].name + "</span><b>" + got + "/" + need + "</b></li>";
        }).join("") + "</ul>";
      if (fresh) { ticket.classList.remove("new"); void ticket.offsetWidth; ticket.classList.add("new"); }
    }
    function tap(id) {
      const need = order.need[id] || 0, got = order.got[id] || 0;
      const btn = U.$('[data-id="' + id + '"]', grid);
      if (got < need) {
        order.got[id] = got + 1;
        LC.Audio.play("chip");
        btn.classList.remove("ok"); void btn.offsetWidth; btn.classList.add("ok");
        const complete = Object.keys(order.need).every((k) => (order.got[k] || 0) >= order.need[k]);
        if (complete) { orders++; api.good("Order up!"); paintTicket(); setTimeout(newOrder, LC.motion.d(260)); }
        else paintTicket();
      } else {
        mistakes++; api.bad(need ? "Already have enough " + FOOD[id].name : "Not on this order");
        btn.classList.remove("no"); void btn.offsetWidth; btn.classList.add("no");
      }
      api.hud(orders + " orders · " + mistakes + " mistakes");
    }
    grid.addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) tap(b.dataset.id); });
    const onKey = (e) => { const i = Number(e.key) - 1; const ids = Object.keys(FOOD); if (i >= 0 && i < ids.length) { e.preventDefault(); tap(ids[i]); } };
    document.addEventListener("keydown", onKey);
    newOrder(); api.hud("0 orders · 0 mistakes");
    return {
      stop() { document.removeEventListener("keydown", onKey); },
      result() {
        const perf = U.clamp((orders - mistakes * 0.25) / TARGET, 0, 1);
        return { perf, lines: [["Orders served", orders], ["Wrong items", mistakes], ["Shift goal", TARGET + " orders"]] };
      },
    };
  };

  /* ---------- Grocery: product sorting ---------- */
  ACTIVITIES.sort = (host, api) => {
    const TARGET = 18;
    let correct = 0, wrong = 0, combo = 0, item = null, last = null;
    host.innerHTML = '<div class="act act-sort"><div class="belt"><div class="belt-track"></div><div class="product" aria-live="polite"></div></div><div class="combo"></div><div class="aisles"></div></div>';
    const prod = U.$(".product", host), aislesEl = U.$(".aisles", host), comboEl = U.$(".combo", host);
    AISLES.forEach((a, i) => aislesEl.append(U.h("button.aisle", { type: "button", dataset: { id: a.id }, style: "--ac:" + a.color, html: "<kbd>" + (i + 1) + "</kbd><b>" + a.name + "</b><span>Aisle " + (i + 1) + "</span>" })));
    function next() {
      do { item = U.pick(PRODUCTS); } while (item === last);
      last = item;
      const a = AISLES.find((x) => x.id === item[1]);
      prod.innerHTML = '<div class="box" style="--ac:' + a.color + '"><span class="box-ic"></span><b>' + item[0] + "</b><small>SKU " + U.randInt(10000, 99999) + "</small></div>";
      prod.classList.remove("in"); void prod.offsetWidth; prod.classList.add("in");
    }
    function choose(id) {
      const btn = U.$('[data-id="' + id + '"]', aislesEl);
      if (id === item[1]) {
        correct++; combo++; api.good(combo >= 5 ? "Combo ×" + combo : "Shelved");
        btn.classList.remove("ok"); void btn.offsetWidth; btn.classList.add("ok");
      } else {
        wrong++; combo = 0; api.bad(item[0] + " goes in " + AISLES.find((x) => x.id === item[1]).name);
        btn.classList.remove("no"); void btn.offsetWidth; btn.classList.add("no");
      }
      comboEl.textContent = combo >= 3 ? "Combo ×" + combo : "";
      api.hud(correct + " shelved · " + wrong + " misplaced");
      next();
    }
    aislesEl.addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) choose(b.dataset.id); });
    const onKey = (e) => { const i = Number(e.key) - 1; if (i >= 0 && i < AISLES.length) { e.preventDefault(); choose(AISLES[i].id); } };
    document.addEventListener("keydown", onKey);
    next(); api.hud("0 shelved · 0 misplaced");
    return {
      stop() { document.removeEventListener("keydown", onKey); },
      result() {
        const perf = U.clamp((correct - wrong * 0.5) / TARGET, 0, 1);
        return { perf, lines: [["Items shelved", correct], ["Misplaced", wrong], ["Shift goal", TARGET + " items"]] };
      },
    };
  };

  /* ---------- Hotel: guest check-in ---------- */
  ACTIVITIES.checkin = (host, api) => {
    const TARGET = 6;
    let guests = 0, mistakes = 0, guest = null, stepNo = 1;
    host.innerHTML = '<div class="act act-checkin"><div class="guest-card" aria-live="polite"></div><div class="desk"><div class="desk-step"></div><div class="desk-body"></div></div></div>';
    const gCard = U.$(".guest-card", host), stepEl = U.$(".desk-step", host), body = U.$(".desk-body", host);
    const name = () => U.pick(FIRST) + " " + U.pick(LAST);
    function newGuest() {
      const g = { name: name(), type: U.pick(ROOM_TYPES), nights: U.randInt(1, 5), booked: U.random() > 0.18 };
      const [first, last] = g.name.split(" ");
      // Reservations: the real one (if booked) plus look-alikes
      const res = [];
      if (g.booked) res.push({ name: g.name, type: g.type, nights: g.nights, ok: true });
      const fakes = [
        { name: U.pick(FIRST.filter((f) => f !== first)) + " " + last, type: g.type, nights: g.nights },
        { name: first + " " + U.pick(LAST.filter((l) => l !== last)), type: U.pick(ROOM_TYPES), nights: U.randInt(1, 5) },
        { name: name(), type: g.type, nights: U.randInt(1, 5) },
        { name: name(), type: U.pick(ROOM_TYPES), nights: g.nights },
      ].filter((f) => f.name !== g.name);
      while (res.length < 4 && fakes.length) res.push(fakes.shift());
      g.res = U.shuffle(res);
      // Rooms: at least one clean and vacant room of the booked type
      const rooms = [];
      const used = new Set();
      for (let i = 0; i < 8; i++) {
        let num; do { num = U.randInt(2, 9) * 100 + U.randInt(1, 30); } while (used.has(num)); used.add(num);
        const st = U.random();
        rooms.push({ num, type: U.pick(ROOM_TYPES), status: st < 0.45 ? "Clean" : st < 0.75 ? "Needs cleaning" : "Occupied" });
      }
      const k = U.randInt(0, 7);
      rooms[k].type = g.type; rooms[k].status = "Clean";
      g.rooms = rooms;
      guest = g; stepNo = 1;
      gCard.innerHTML = '<div class="gc-avatar">' + g.name.split(" ").map((s) => s[0]).join("") + '</div><div class="gc-info"><small>Guest at the desk</small><b>' + g.name + "</b><span>Wants: <em>" + g.type + "</em> · " + U.plural(g.nights, "night") + "</span></div>";
      gCard.classList.remove("in"); void gCard.offsetWidth; gCard.classList.add("in");
      paint();
    }
    function paint() {
      if (stepNo === 1) {
        stepEl.innerHTML = "<b>Step 1</b> Find their reservation";
        body.innerHTML = '<div class="res-list">' + guest.res.map((r, i) => '<button type="button" class="res-row" data-i="' + i + '"><b>' + r.name + "</b><span>" + r.type + "</span><span>" + U.plural(r.nights, "night") + "</span></button>").join("") +
          '</div><button type="button" class="btn btn-ghost btn-sm no-booking">No booking found</button>';
      } else {
        stepEl.innerHTML = "<b>Step 2</b> Hand over a key: <em>" + guest.type + "</em>, clean and vacant";
        body.innerHTML = '<div class="room-grid">' + guest.rooms.map((r, i) => '<button type="button" class="room ' + r.status.split(" ")[0].toLowerCase() + '" data-r="' + i + '"><b>' + r.num + "</b><span>" + r.type + "</span><small>" + r.status + "</small></button>").join("") + "</div>";
      }
    }
    body.addEventListener("click", (e) => {
      if (stepNo === 1) {
        const row = e.target.closest("[data-i]"), nb = e.target.closest(".no-booking");
        if (nb) {
          if (!guest.booked) { guests++; api.good("Sent to walk-in desk"); setTimeout(newGuest, LC.motion.d(250)); }
          else { mistakes++; api.bad("Their booking is on the list"); }
        } else if (row) {
          const r = guest.res[Number(row.dataset.i)];
          if (r.ok) { LC.Audio.play("good"); stepNo = 2; paint(); }
          else { mistakes++; api.bad(r.name === guest.name ? "Wrong room type" : "That's " + r.name); row.classList.add("no"); }
        }
      } else {
        const b = e.target.closest("[data-r]");
        if (!b) return;
        const r = guest.rooms[Number(b.dataset.r)];
        if (r.type === guest.type && r.status === "Clean") { guests++; api.good("Welcome to the Gilded Palms!"); setTimeout(newGuest, LC.motion.d(250)); }
        else { mistakes++; api.bad(r.type !== guest.type ? "They booked a " + guest.type : "Room " + r.num + " is " + r.status.toLowerCase()); b.classList.add("no"); }
      }
      api.hud(guests + " checked in · " + mistakes + " mistakes");
    });
    newGuest(); api.hud("0 checked in · 0 mistakes");
    return {
      stop() {},
      result() {
        const perf = U.clamp((guests - mistakes * 0.3) / TARGET, 0, 1);
        return { perf, lines: [["Guests checked in", guests], ["Mistakes", mistakes], ["Shift goal", TARGET + " guests"]] };
      },
    };
  };

  /* ---------- Delivery: route selection ---------- */
  ACTIVITIES.route = (host, api) => {
    const TARGET = 6, COLS = 6, ROWS = 4, ROUTE_COLORS = ["#4fe3ff", "#ffb84d", "#ff6ba6"];
    let done = 0, wrong = 0, cur = null, locked = false;
    host.innerHTML = '<div class="act act-route"><div class="map-wrap"><svg class="city-map" viewBox="0 0 640 420" aria-label="City map"></svg></div><div class="route-legend">Each block = 1 min · each <i class="jam-dot"></i> jam = +3 min</div><div class="route-picks"></div></div>';
    const svg = U.$("svg", host), picks = U.$(".route-picks", host);
    const X = (c) => 60 + c * 104, Y = (r) => 60 + r * 100;
    const edgeKey = (a, b) => (a[0] < b[0] || (a[0] === b[0] && a[1] < b[1])) ? a + "|" + b : b + "|" + a;

    function makePath(rs, rd) {
      const pts = [[0, rs]];
      let row = rs;
      for (let c = 0; c < COLS; c++) {
        const goal = c === COLS - 1 ? rd : U.randInt(0, ROWS - 1);
        while (row !== goal) { row += goal > row ? 1 : -1; pts.push([c, row]); }
        if (c < COLS - 1) pts.push([c + 1, row]);
      }
      return pts;
    }
    function edges(path) { const e = []; for (let i = 1; i < path.length; i++) e.push(edgeKey(path[i - 1], path[i])); return e; }
    function newJob() {
      for (let attempt = 0; attempt < 40; attempt++) {
        const rs = U.randInt(0, ROWS - 1), rd = U.randInt(0, ROWS - 1);
        const routes = [];
        const sig = new Set();
        let guard = 0;
        while (routes.length < 3 && guard++ < 50) {
          const p = makePath(rs, rd), k = p.join(";");
          if (!sig.has(k)) { sig.add(k); routes.push(p); }
        }
        if (routes.length < 3) continue;
        const all = [...new Set(routes.flatMap(edges))];
        const jams = new Set(U.shuffle(all.slice()).slice(0, U.randInt(2, 4)));
        const info = routes.map((p) => { const e = edges(p); const j = e.filter((k) => jams.has(k)).length; return { path: p, blocks: e.length, jams: j, time: e.length + 3 * j }; });
        const best = Math.min(...info.map((r) => r.time));
        if (info.filter((r) => r.time === best).length !== 1) continue; // one clear answer
        cur = { routes: info, jams, best, rs, rd };
        break;
      }
      locked = false;
      draw();
    }
    function draw(chosen) {
      let s = '<rect x="0" y="0" width="640" height="420" rx="16" fill="#0d1117"/>';
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
        if (c < COLS - 1) s += '<line x1="' + X(c) + '" y1="' + Y(r) + '" x2="' + X(c + 1) + '" y2="' + Y(r) + '" class="street"/>';
        if (r < ROWS - 1) s += '<line x1="' + X(c) + '" y1="' + Y(r) + '" x2="' + X(c) + '" y2="' + Y(r + 1) + '" class="street"/>';
      }
      for (let c = 0; c < COLS - 1; c++) for (let r = 0; r < ROWS - 1; r++) s += '<rect x="' + (X(c) + 12) + '" y="' + (Y(r) + 12) + '" width="80" height="76" rx="8" class="block"/>';
      cur.routes.forEach((rt, i) => {
        const off = (i - 1) * 6;
        const pts = rt.path.map(([c, r]) => (X(c) + off) + "," + (Y(r) + off)).join(" ");
        const cls = chosen == null ? "" : chosen === i ? " chosen" : rt.time === cur.best ? " best" : " faded";
        s += '<polyline points="' + pts + '" class="route' + cls + '" stroke="' + ROUTE_COLORS[i] + '"/>';
      });
      cur.jams.forEach((k) => {
        const [a, b] = k.split("|").map((p) => p.split(",").map(Number));
        const mx = (X(a[0]) + X(b[0])) / 2, my = (Y(a[1]) + Y(b[1])) / 2;
        s += '<g class="jam"><circle cx="' + mx + '" cy="' + my + '" r="11"/><text x="' + mx + '" y="' + (my + 4.5) + '" text-anchor="middle">!</text></g>';
      });
      s += '<g class="pin start"><circle cx="' + X(0) + '" cy="' + Y(cur.rs) + '" r="16"/><text x="' + X(0) + '" y="' + (Y(cur.rs) + 5) + '" text-anchor="middle">HQ</text></g>';
      s += '<g class="pin dest"><circle cx="' + X(COLS - 1) + '" cy="' + Y(cur.rd) + '" r="16"/><text x="' + X(COLS - 1) + '" y="' + (Y(cur.rd) + 5) + '" text-anchor="middle">' + (done + 1) + "</text></g>";
      svg.innerHTML = s;
      picks.innerHTML = cur.routes.map((rt, i) => '<button type="button" class="route-pick" data-i="' + i + '" style="--rc:' + ROUTE_COLORS[i] + '"><kbd>' + "ABC"[i] + "</kbd><b>Route " + "ABC"[i] + "</b><span>" + rt.blocks + " blocks" + (chosen != null ? " · " + rt.jams + " jam" + (rt.jams === 1 ? "" : "s") + " · <em>" + rt.time + " min</em>" : "") + "</span></button>").join("");
    }
    function choose(i) {
      if (locked) return;
      locked = true;
      const rt = cur.routes[i];
      if (rt.time === cur.best) { done++; api.good("Delivered in " + rt.time + " min"); }
      else { wrong++; api.bad("Route " + "ABC"[cur.routes.findIndex((r) => r.time === cur.best)] + " was " + (rt.time - cur.best) + " min faster"); }
      draw(i);
      api.hud(done + " on time · " + wrong + " late");
      setTimeout(newJob, LC.motion.d(1100));
    }
    picks.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) choose(Number(b.dataset.i)); });
    const onKey = (e) => { const i = "abc".indexOf(e.key.toLowerCase()); if (i >= 0) { e.preventDefault(); choose(i); } };
    document.addEventListener("keydown", onKey);
    newJob(); api.hud("0 on time · 0 late");
    return {
      stop() { document.removeEventListener("keydown", onKey); },
      result() {
        const perf = U.clamp((done - wrong * 0.5) / TARGET, 0, 1);
        return { perf, lines: [["On-time deliveries", done], ["Late deliveries", wrong], ["Shift goal", TARGET + " deliveries"]] };
      },
    };
  };

  /* ---------- Security: camera observation ---------- */
  ACTIVITIES.watch = (host, api) => {
    const CAMS = ["Lobby", "Cage", "Slots Floor", "Parking", "Hallway B", "Vault Door"];
    let caught = 0, falseAlarms = 0, missed = 0, spawnedBad = 0, timer = null, stopped = false;
    const feeds = CAMS.map(() => ({ who: null, until: 0, t: null }));
    host.innerHTML = '<div class="act act-watch"><div class="cam-grid"></div><div class="watch-legend"><span><i class="lg staff"></i>Staff: uniform + gold badge</span><span><i class="lg guest"></i>Guests: colorful clothes</span><span><i class="lg bad"></i>Flag: hood up, no badge</span></div></div>';
    const grid = U.$(".cam-grid", host);
    CAMS.forEach((name, i) => grid.append(U.h("button.cam", { type: "button", dataset: { i }, "aria-label": "Camera " + (i + 1) + " " + name, html: '<span class="cam-label">CAM 0' + (i + 1) + " · " + name + '</span><span class="rec">REC</span><div class="scene"></div><span class="cam-flash"></span>' })));
    const person = (kind) => {
      const colors = ["#e35d6a", "#4fa3ff", "#ffc04d", "#62d39a", "#c084fc", "#ff8a3d"];
      const body = kind === "staff" ? "#1c1f2a" : kind === "bad" ? "#2a2f37" : U.pick(colors);
      const skin = U.pick(["#f1c8a5", "#d9a07b", "#a86f4c", "#7a4b2f", "#ffdfc4"]);
      let s = '<svg viewBox="0 0 60 90" class="person ' + kind + '"><ellipse cx="30" cy="86" rx="18" ry="4" fill="rgba(0,0,0,.35)"/>';
      s += '<path d="M12 86V56a18 18 0 0 1 36 0v30z" fill="' + body + '"/>';
      if (kind === "bad") s += '<path d="M14 34a16 18 0 0 1 32 0v8H14z" fill="#2a2f37"/><circle cx="30" cy="30" r="10" fill="' + skin + '"/><path d="M14 30a16 18 0 0 1 32 0c-4-8-8-11-16-11s-12 3-16 11z" fill="#3a404a"/><rect x="22" y="27" width="16" height="5" rx="2" fill="#0b0b0b"/>';
      else s += '<circle cx="30" cy="30" r="11" fill="' + skin + '"/><path d="M19 27a11 11 0 0 1 22 0c-3-5-7-6-11-6s-8 1-11 6z" fill="' + U.pick(["#2b1a0e", "#6b4226", "#111", "#c9a36b", "#8a8a8a"]) + '"/>';
      if (kind === "staff") s += '<path d="M24 52l6 6 6-6" stroke="#d4af37" stroke-width="2" fill="none"/><rect x="34" y="60" width="8" height="10" rx="1.5" fill="#d4af37"/>';
      return s + "</svg>";
    };
    function spawn() {
      if (stopped) return;
      const free = feeds.map((f, i) => (f.who ? -1 : i)).filter((i) => i >= 0);
      if (free.length) {
        const i = U.pick(free), r = U.random();
        const kind = r < 0.42 ? "bad" : r < 0.72 ? "guest" : "staff";
        if (kind === "bad") spawnedBad++;
        const life = U.randInt(1500, 2300);
        const f = feeds[i];
        f.who = kind;
        const cam = grid.children[i];
        const scene = U.$(".scene", cam);
        scene.innerHTML = person(kind);
        scene.style.setProperty("--x", U.randInt(10, 70) + "%");
        cam.classList.add("occupied");
        f.t = setTimeout(() => {
          if (f.who === "bad") { missed++; api.bad("Suspect got away on CAM 0" + (i + 1)); hud(); }
          clear(i);
        }, life);
      }
      timer = setTimeout(spawn, U.randInt(650, 1150));
    }
    function clear(i) {
      const f = feeds[i]; clearTimeout(f.t); f.who = null;
      const cam = grid.children[i];
      cam.classList.remove("occupied");
      U.$(".scene", cam).innerHTML = "";
    }
    function hud() { api.hud(caught + " caught · " + falseAlarms + " false alarms · " + missed + " missed"); }
    function flag(i) {
      const f = feeds[i], cam = grid.children[i];
      cam.classList.remove("hit", "miss"); void cam.offsetWidth;
      if (f.who === "bad") { caught++; api.good("Suspect flagged"); cam.classList.add("hit"); clear(i); }
      else if (f.who) { falseAlarms++; api.bad(f.who === "staff" ? "That's a staff member" : "Just a guest"); cam.classList.add("miss"); }
      else { LC.Audio.play("click"); }
      clearTimeout(cam._fx); cam._fx = setTimeout(() => cam.classList.remove("hit", "miss"), 600);
      hud();
    }
    grid.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) flag(Number(b.dataset.i)); });
    const onKey = (e) => { const i = Number(e.key) - 1; if (i >= 0 && i < 6) { e.preventDefault(); flag(i); } };
    document.addEventListener("keydown", onKey);
    hud();
    timer = setTimeout(spawn, 400);
    return {
      stop() { stopped = true; clearTimeout(timer); feeds.forEach((f, i) => clear(i)); document.removeEventListener("keydown", onKey); },
      result() {
        const perf = U.clamp((caught - falseAlarms * 0.5) / Math.max(5, spawnedBad), 0, 1);
        return { perf, lines: [["Suspects caught", caught + " of " + spawnedBad], ["False alarms", falseAlarms], ["Missed", missed]] };
      },
    };
  };

  /* =====================================================================
     Employment office screen (#/jobs)
     ===================================================================== */
  function renderOffice(el) {
    const cur = S().jobs.current ? jobDef(S().jobs.current) : null;
    const broke = LC.Economy.isBroke();
    let h = '<div class="office-hero panel">' +
      '<div class="oh-text"><span class="eyebrow">Lucky City Employment Office</span><h2>' + (cur ? "Ready for your next shift?" : "Find honest work") + "</h2>" +
      "<p>" + (broke ? "You're out of chips. Work a few shifts to earn your way back to the casino floor." : "Steady paychecks, promotions, and no house edge. Every shift pays more the better you work.") + "</p></div>" +
      '<div class="oh-stats">' + LC.UI.stat("Shifts worked", U.num(S().jobs.totalShifts)) + LC.UI.stat("Wages earned", U.fmt(S().wallet.wagesEarned)) + "</div></div>";

    if (cur) {
      const rec = record(cur.id), rk = LC.Progress.rankFor(rec.good);
      const lo = Math.round(cur.minPay * rk.rank.mult), hi = Math.round(cur.maxPay * rk.rank.mult);
      const prog = rk.next ? (rec.good - rk.rank.good) / (rk.next.good - rk.rank.good) : 1;
      h += '<div class="current-job panel">' +
        '<div class="cj-icon">' + jobIcon(cur.id) + "</div>" +
        '<div class="cj-main"><span class="eyebrow">Current job</span><h3>' + cur.title + "</h3><p>" + cur.employer + " · <b>" + rk.rank.name + "</b></p>" +
        '<div class="cj-meta"><span>' + LC.UI.icon("clock") + cur.seconds + "s shift</span><span>" + LC.UI.icon("star") + U.fmt(lo) + "–" + U.fmt(hi) + " per shift</span><span>" + LC.UI.icon("briefcase") + U.plural(rec.shifts, "shift") + " worked</span></div>" +
        '<div class="promo"><div class="promo-top"><span>' + (rk.next ? "Next promotion: <b>" + rk.next.name + "</b> (+" + Math.round((rk.next.mult / rk.rank.mult - 1) * 100) + "% pay)" : "Top rank reached") + "</span><span>" + (rk.next ? rec.good + "/" + rk.next.good + " good shifts" : "") + '</span></div><div class="bar"><i style="width:' + Math.round(prog * 100) + '%"></i></div></div>' +
        '</div><a class="btn btn-gold btn-lg" href="#/work/' + cur.id + '">Start shift</a></div>';
    }

    h += '<h3 class="section-title">Job board</h3><div class="job-grid">';
    C().jobs.forEach((j) => {
      const open = isOpen(j), rec = record(j.id), rk = LC.Progress.rankFor(rec.good), mine = cur && cur.id === j.id;
      h += '<div class="job-card panel' + (open ? "" : " locked") + (mine ? " mine" : "") + '">' +
        '<div class="jc-top"><div class="jc-icon">' + jobIcon(j.id) + '</div><div><h4>' + j.title + "</h4><small>" + j.employer + "</small></div></div>" +
        "<p>" + j.blurb + "</p>" +
        '<div class="jc-meta"><span><b>' + U.fmt(j.minPay) + "–" + U.fmt(j.maxPay) + "</b> per shift</span><span>" + U.fmtCents(j.minPay / C().shiftHours) + "/hr + bonus</span></div>" +
        (rec.shifts ? '<div class="jc-rec">' + rk.rank.name + " · " + U.plural(rec.shifts, "shift") + " · best " + U.pct(rec.best) + "</div>" : "") +
        (mine ? '<a class="btn btn-gold btn-sm" href="#/work/' + j.id + '">Work a shift</a>'
          : open ? '<button type="button" class="btn btn-ghost btn-sm" data-apply="' + j.id + '">' + (rec.shifts ? "Switch to this job" : "Apply") + "</button>"
            : '<div class="jc-lock">' + LC.UI.icon("lock") + "Requires level " + j.unlock.level + "</div>") +
        "</div>";
    });
    h += "</div>";
    el.innerHTML = '<div class="page">' + h + "</div>";
    U.$$("[data-apply]", el).forEach((b) => b.addEventListener("click", () => apply(b.dataset.apply)));
  }

  function jobIcon(id) {
    const map = {
      fastfood: '<svg viewBox="0 0 64 60">' + FOOD.burger.svg + "</svg>",
      grocery: '<svg viewBox="0 0 24 24" class="ic"><path d="M3 4h2l2.5 11h11L21 7H6.2"/><circle cx="9" cy="19" r="1.6"/><circle cx="17" cy="19" r="1.6"/></svg>',
      hotel: '<svg viewBox="0 0 24 24" class="ic"><path d="M4 18h16M6 18v-4a6 6 0 0 1 12 0v4M12 8V6M10 6h4"/></svg>',
      delivery: '<svg viewBox="0 0 24 24" class="ic"><path d="M2 7h11v9H2zM13 10h4l3 3v3h-7"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
      security: '<svg viewBox="0 0 24 24" class="ic"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    };
    return map[id] || "";
  }

  async function apply(id) {
    const j = jobDef(id);
    if (!isOpen(j)) return;
    const cur = S().jobs.current;
    const form = U.h("form.app-form");
    form.innerHTML =
      '<div class="app-head"><div class="jc-icon">' + jobIcon(id) + "</div><div><b>" + j.title + "</b><small>" + j.employer + "</small></div></div>" +
      '<label>Full name<input name="name" maxlength="18" required value="' + U.esc(S().profile.name || "") + '" autocomplete="off"></label>' +
      '<label>Preferred shift<select name="shift"><option>Morning</option><option>Afternoon</option><option>Night</option></select></label>' +
      '<label>Why do you want this job?<select name="why"><option>I need the money</option><option>I love the work</option><option>The casino took everything</option><option>Career growth</option></select></label>' +
      '<label class="check"><input type="checkbox" name="agree" required> I promise to show up on time and work hard.</label>' +
      (cur && cur !== id ? '<p class="muted small">You\'ll leave your job as ' + jobDef(cur).title + ". Your rank there is kept if you come back.</p>" : "") +
      '<p class="app-err" hidden></p>';
    const ok = await LC.UI.modal({
      title: "Job application", node: form,
      actions: [
        { label: "Cancel", cls: "btn-ghost", value: false },
        {
          label: "Submit application", cls: "btn-gold", value: true,
          onClick: () => {
            const err = U.$(".app-err", form);
            if (!form.name.value.trim()) { err.hidden = false; err.textContent = "Please enter your name."; form.name.focus(); return false; }
            if (!form.agree.checked) { err.hidden = false; err.textContent = "Please tick the box to agree."; return false; }
            if (!S().profile.name) S().profile.name = form.name.value.trim().replace(/[<>]/g, "").slice(0, 18);
            return true;
          },
        },
      ],
    });
    if (!ok) return;
    // A short "reviewing" moment, then hired
    let closeReview = null;
    const review = LC.UI.modal({ title: "Reviewing your application", html: '<div class="reviewing"><div class="spinner"></div><p>' + j.employer + " is looking over your application…</p></div>", dismissable: false, onOpen: (b, close) => (closeReview = close) });
    await U.wait(1100);
    if (closeReview) closeReview();
    await review;
    S().jobs.current = id;
    if (!S().jobs.records[id]) S().jobs.records[id] = { shifts: 0, good: 0, best: 0, earned: 0, hiredAt: Date.now() };
    LC.Storage.save();
    LC.Audio.play("achieve");
    const go = await LC.UI.modal({
      title: "You're hired!",
      html: '<div class="hired"><div class="hired-ic">' + jobIcon(id) + "</div><p>Welcome to <b>" + j.employer + "</b>. You start as a <b>Trainee</b> " + j.title.toLowerCase() + ".</p><p class='muted'>Pay: " + U.fmt(j.minPay) + "–" + U.fmt(j.maxPay) + " per " + j.seconds + "-second shift, based on how well you work. Good shifts lead to promotions and higher pay.</p></div>",
      actions: [{ label: "Later", cls: "btn-ghost", value: false }, { label: "Start first shift", cls: "btn-gold", value: true }],
    });
    LC.bus.emit("job:hired", { id });
    if (go) LC.Nav.go("work/" + id); else LC.Nav.refresh("jobs");
  }

  /* =====================================================================
     Work screen (#/work/<id>)
     ===================================================================== */
  let shift = null; // { job, act, timer, ends, ... }

  function renderWork(el, params) {
    const id = params[0];
    const j = jobDef(id);
    if (!j || S().jobs.current !== id) { setTimeout(() => LC.Nav.go("jobs"), 0); return; }
    stopShift();
    const rec = record(id), rk = LC.Progress.rankFor(rec.good);
    const lo = Math.round(j.minPay * rk.rank.mult), hi = Math.round(j.maxPay * rk.rank.mult);
    el.innerHTML = '<div class="page work-page">' +
      '<div class="work-brief panel">' +
      '<div class="wb-head"><div class="jc-icon big">' + jobIcon(id) + '</div><div><span class="eyebrow">' + j.employer + "</span><h2>" + j.title + "</h2><p>" + rk.rank.name + " · Shift " + (rec.shifts + 1) + "</p></div></div>" +
      '<div class="wb-grid">' + LC.UI.stat("Shift length", j.seconds + " sec") + LC.UI.stat("Hourly wage", U.fmtCents(lo / C().shiftHours) + "/hr") + LC.UI.stat("Pay range", U.fmt(lo) + "–" + U.fmt(hi)) + LC.UI.stat("Your best", rec.shifts ? U.pct(rec.best) : "–") + "</div>" +
      '<div class="wb-how"><h4>' + LC.UI.icon("info") + "Your task</h4><p>" + j.how + "</p></div>" +
      '<div class="wb-actions"><a href="#/jobs" class="btn btn-ghost">Back to office</a><button type="button" class="btn btn-gold btn-lg" data-clockin>Clock in</button></div>' +
      "</div></div>";
    U.$("[data-clockin]", el).addEventListener("click", () => startShift(el, j));
  }

  async function startShift(el, j) {
    LC.Audio.play("click");
    const page = U.$(".work-page", el);
    page.innerHTML = '<div class="shift panel"><div class="shift-hud"><div class="sh-job">' + jobIcon(j.id) + "<b>" + j.title + '</b></div><div class="sh-status" aria-live="polite"></div><div class="sh-time"><b>' + j.seconds + '</b><span>sec</span></div></div><div class="sh-bar"><i></i></div><div class="sh-feedback" aria-live="assertive"></div><div class="sh-area"></div><div class="countdown"></div></div>';
    const area = U.$(".sh-area", page), cd = U.$(".countdown", page), fb = U.$(".sh-feedback", page);
    shift = { job: j, running: false, act: null };
    const my = shift;
    // 3-2-1
    for (const n of ["3", "2", "1", "GO"]) {
      if (shift !== my) return;
      cd.textContent = n; cd.classList.remove("pop"); void cd.offsetWidth; cd.classList.add("pop");
      LC.Audio.play(n === "GO" ? "good" : "tick");
      await U.waitRaw(LC.motion.reduced() ? 350 : 650);
    }
    if (shift !== my) return;
    cd.remove();
    let fbTimer = null;
    const flash = (text, cls) => {
      fb.textContent = text; fb.className = "sh-feedback show " + cls;
      clearTimeout(fbTimer); fbTimer = setTimeout(() => (fb.className = "sh-feedback"), 900);
    };
    const api = {
      good: (t) => { LC.Audio.play("good"); flash(t || "Nice!", "good"); },
      bad: (t) => { LC.Audio.play("bad"); flash(t || "Oops", "bad"); },
      hud: (t) => { const s = U.$(".sh-status", page); if (s) s.textContent = t; },
    };
    shift.act = ACTIVITIES[j.activity](area, api);
    shift.running = true;
    const total = j.seconds * 1000, start = performance.now();
    const timeEl = U.$(".sh-time b", page), bar = U.$(".sh-bar i", page);
    const tick = () => {
      if (shift !== my || !my.running) return;
      const left = Math.max(0, total - (performance.now() - start));
      timeEl.textContent = Math.ceil(left / 1000);
      bar.style.transform = "scaleX(" + left / total + ")";
      page.querySelector(".shift").classList.toggle("hurry", left < 10000);
      if (left <= 0) return endShift(el, my);
      my.raf = requestAnimationFrame(tick);
    };
    my.raf = requestAnimationFrame(tick);
  }

  function stopShift() {
    if (!shift) return;
    shift.running = false;
    cancelAnimationFrame(shift.raf);
    if (shift.act) shift.act.stop();
    shift = null;
  }

  function endShift(el, my) {
    const j = my.job;
    my.running = false;
    const r = my.act.result();
    my.act.stop();
    shift = null;
    LC.Audio.play("whoosh");

    const rec = S().jobs.records[j.id] || (S().jobs.records[j.id] = { shifts: 0, good: 0, best: 0, earned: 0, hiredAt: Date.now() });
    const before = LC.Progress.rankFor(rec.good);
    const pay = payFor(j, r.perf, before.rank.mult);
    rec.shifts++; rec.earned += pay.total; rec.best = Math.max(rec.best, r.perf);
    if (r.perf >= C().goodShiftPerf) rec.good++;
    S().jobs.totalShifts++;
    const after = LC.Progress.rankFor(rec.good);
    const promoted = after.index > before.index;
    const xp = Math.round(C().xp.shiftBase + C().xp.shiftPerf * r.perf);
    LC.Economy.earn(pay.total, "wage", j.title + " paycheck");
    LC.Progress.addXP(xp);
    LC.bus.emit("shift", { job: j.id, perf: r.perf, pay: pay.total });

    const grade = r.perf >= 0.95 ? "Outstanding" : r.perf >= 0.75 ? "Great work" : r.perf >= 0.5 ? "Solid shift" : r.perf >= 0.15 ? "Rough shift" : "Sent home early";
    const hourly = (j.minPay * before.rank.mult) / C().shiftHours;
    const page = U.$(".work-page", el);
    page.innerHTML = '<div class="paycheck panel">' +
      '<div class="pc-head"><div><span class="eyebrow">' + j.employer + '</span><h2>Paycheck</h2></div><div class="pc-stamp">' + grade + "</div></div>" +
      '<div class="pc-perf"><div class="ring" style="--p:' + r.perf + '"><b>' + Math.round(r.perf * 100) + '%</b><small>performance</small></div><ul>' + r.lines.map((l) => "<li><span>" + l[0] + "</span><b>" + l[1] + "</b></li>").join("") + "</ul></div>" +
      '<table class="pc-table"><tbody>' +
      "<tr><td>Hours (" + before.rank.name + ")</td><td>" + C().shiftHours + " hr × " + U.fmtCents(hourly) + "</td><td>" + U.fmt(pay.base) + "</td></tr>" +
      "<tr><td>Performance bonus</td><td>" + Math.round(r.perf * 100) + "%</td><td>" + (pay.early ? "–" : U.fmt(pay.bonus)) + "</td></tr>" +
      (pay.early ? '<tr><td colspan="3" class="muted small">Low performance: you were sent home early and paid for part of the shift.</td></tr>' : "") +
      '<tr class="pc-total"><td>Total paid</td><td></td><td>' + U.fmt(pay.total) + "</td></tr>" +
      "</tbody></table>" +
      '<div class="pc-xp">+' + xp + " XP" + (r.perf >= C().goodShiftPerf ? " · counts toward promotion" : " · shifts need 50%+ to count toward promotion") + "</div>" +
      (promoted ? '<div class="pc-promo">' + LC.UI.icon("crown") + "<div><b>Promoted to " + after.rank.name + "!</b><span>Your pay is now " + after.rank.mult + "× the trainee rate.</span></div></div>" : "") +
      '<div class="pc-actions"><button type="button" class="btn btn-gold" data-again>Work another shift</button><a href="#/vault" class="btn btn-ghost">Save in vault</a><a href="#/casino" class="btn btn-ghost">Casino floor</a></div>' +
      "</div>";
    U.$("[data-again]", page).addEventListener("click", () => renderWork(el, [j.id]));
    LC.UI.burst(U.$(".pc-total", page) || page, pay.total >= j.maxPay * 0.8 ? 40 : 16);
    LC.Audio.play("cash");
    if (promoted) { LC.Audio.play("levelup"); LC.UI.toast("You're now a " + after.rank.name + " at " + j.employer + ".", { title: "Promotion!", icon: "crown", type: "gold" }); }
  }

  /* =====================================================================
     "You're broke" screen (#/broke)
     ===================================================================== */
  function renderBroke(el) {
    const cur = S().jobs.current ? jobDef(S().jobs.current) : null;
    const w = S().wallet;
    const daily = LC.Progress.dailyAvailable();
    if (!LC.Economy.isBroke()) {
      el.innerHTML = '<div class="page"><div class="broke-ok panel"><h2>You\'re back in business</h2><p>You have ' + U.fmt(w.balance) + " to play with.</p><a class='btn btn-gold' href='#/casino'>Back to the casino</a></div></div>";
      return;
    }
    el.innerHTML = '<div class="broke-screen">' +
      '<div class="broke-sign" aria-label="You\'re broke"><span>YOU\'RE</span><b>BROKE.</b></div>' +
      '<p class="broke-sub">Welcome to the Lucky City Employment Office.</p>' +
      '<p class="broke-text">The casino doesn\'t hand out free chips. Your wallet holds <b>' + U.fmt(w.balance) + "</b>" + (w.vault ? " and your vault <b>" + U.fmt(w.vault) + "</b>" : "") + ". To get back on the floor you need at least <b>" + U.fmt(C().minBet) + "</b>. Time to earn it.</p>" +
      '<div class="broke-actions">' +
      (cur ? '<a class="btn btn-gold btn-lg" href="#/work/' + cur.id + '">Work a shift: ' + cur.title + "</a>" : '<a class="btn btn-gold btn-lg" href="#/jobs">Find a job</a>') +
      (cur ? '<a class="btn btn-ghost" href="#/jobs">Job board</a>' : "") +
      (daily ? '<a class="btn btn-ghost" href="#/rewards">Claim daily reward</a>' : "") +
      "</div>" +
      '<div class="broke-stats">' + LC.UI.stat("Lifetime losses", U.fmt(w.gamblingLost)) + LC.UI.stat("Biggest loss", U.fmt(w.biggestLoss)) + LC.UI.stat("Times broke", S().counters.timesBroke) + "</div>" +
      "</div>";
  }

  /* ---------- Register screens ---------- */
  LC.Jobs = { ACTIVITIES, payFor, jobDef, record, isOpen, jobIcon };
  LC.Nav.register("jobs", { render: () => {}, onShow: (el) => renderOffice(el) });
  LC.Nav.register("work", {
    render: () => {},
    onShow: (el, params) => { if (!shift) renderWork(el, params); },
    onHide: stopShift,
    title: () => "On Shift",
    canLeave: async () => {
      if (!shift || !shift.running) return true;
      const ok = await LC.UI.confirm("Leave mid-shift?", "<p>If you clock out now you won't be paid for this shift.</p>", "Leave without pay", true);
      if (ok) stopShift();
      return ok;
    },
  });
  LC.Nav.register("broke", { render: () => {}, onShow: (el) => renderBroke(el) });
})(typeof window !== "undefined" ? window : globalThis);
