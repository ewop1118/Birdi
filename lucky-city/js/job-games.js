/* Lucky City · job-games.js
   The five work mini-games. Each one is a small real-time game, not a button to press:
     kitchen   – Fast Food: a customer queue with patience, burgers built layer by layer, combos
     conveyor  – Grocery: a speeding conveyor belt, tap or drag products into the right section
     frontdesk – Hotel: bookings, look-alike names, special requests, ID checks, a live room board
     drive     – Delivery: drive a van block by block around road works and traffic, beat deadlines
     patrol    – Security: watch a live casino floor, report unusual (safe, non-violent) situations

   Interface: LC.JobGames[name](host, api, ctx) -> { stop(), result() }
     ctx:  { difficulty 0..6, seconds, rank }
     api:  good(text), bad(text), hud(text), points(n, nearEl)
     result() -> { perf 0..1, score, lines: [[label, value]], stats: {...} }  (stats feed career goals) */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const G = (LC.JobGames = {});

  const FIRST = ["Ava", "Liam", "Maya", "Noah", "Zoe", "Eli", "Iris", "Owen", "Ruby", "Leo", "Nora", "Max", "Ella", "Sam", "Jade", "Theo", "Lila", "Finn", "Rosa", "Kai", "Mila", "Omar", "June", "Ravi"];
  const LAST = ["Bennett", "Chen", "Delgado", "Ellis", "Fischer", "Garcia", "Hayes", "Ito", "Jensen", "Khan", "Lopez", "Moreau", "Novak", "Okafor", "Patel", "Quinn", "Rossi", "Silva", "Tanaka", "Walsh"];
  const AV_COLORS = ["#e35d6a", "#4fa3ff", "#ffc04d", "#62d39a", "#c084fc", "#ff8a3d", "#19c6c6", "#f472b6"];
  const fullName = () => U.pick(FIRST) + " " + U.pick(LAST);
  const initials = (n) => n.split(" ").map((s) => s[0]).join("");

  /* ---------- Shared plumbing ---------- */
  function timers() {
    const ids = new Set();
    return {
      after(fn, ms) { const id = setTimeout(() => { ids.delete(id); fn(); }, ms); ids.add(id); return id; },
      clear() { ids.forEach(clearTimeout); ids.clear(); },
    };
  }
  /** requestAnimationFrame loop with a capped delta (seconds). */
  function loop(fn) {
    let on = true, last = performance.now(), raf = 0;
    const tick = (now) => {
      if (!on) return;
      const dt = Math.min(0.06, (now - last) / 1000);
      last = now;
      fn(dt, now);
      if (on) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return { stop() { on = false; cancelAnimationFrame(raf); } };
  }
  function onKeys(handler) {
    const h = (e) => {
      if (LC.UI.modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/input|textarea|select/i.test(document.activeElement.tagName)) return;
      handler(e);
    };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }
  const replay = (node, cls) => { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  const svg = (vb, inner, cls) => '<svg viewBox="' + vb + '"' + (cls ? ' class="' + cls + '"' : "") + ' aria-hidden="true">' + inner + "</svg>";

  /* =====================================================================
     FAST FOOD · kitchen
     ===================================================================== */
  const ING = {
    bun_b: { name: "Bottom bun", key: "1", h: 16, art: '<path d="M4 3h56v5a8 8 0 0 1-8 8H12a8 8 0 0 1-8-8z" fill="#d6913a"/><rect x="4" y="1" width="56" height="4" rx="2" fill="#f0b765"/>' },
    patty: { name: "Patty", key: "2", h: 14, art: '<rect x="3" y="1" width="58" height="12" rx="6" fill="#5a3416"/><path d="M9 6h46" stroke="#7d4a22" stroke-width="2" stroke-dasharray="4 5"/>' },
    cheese: { name: "Cheese", key: "3", h: 10, art: '<path d="M2 1h60l-5 7-6-3-6 5-6-4-6 5-6-4-6 5-6-4-6 4-5-3z" fill="#ffc928"/>' },
    lettuce: { name: "Lettuce", key: "4", h: 10, art: '<path d="M2 6c4-5 7 2 11-2s7 3 11-1 7 3 11-1 7 3 11-1 6 2 10 1l-2 6H4z" fill="#5bb04a"/>' },
    tomato: { name: "Tomato", key: "5", h: 9, art: '<rect x="6" y="1" width="24" height="7" rx="3.5" fill="#e0443d"/><rect x="34" y="1" width="24" height="7" rx="3.5" fill="#e0443d"/><circle cx="18" cy="4.5" r="1.6" fill="#ffb0a8"/><circle cx="46" cy="4.5" r="1.6" fill="#ffb0a8"/>' },
    onion: { name: "Onion", key: "6", h: 9, art: '<ellipse cx="20" cy="4.5" rx="12" ry="3.2" fill="none" stroke="#efe6ff" stroke-width="2.6"/><ellipse cx="44" cy="4.5" rx="12" ry="3.2" fill="none" stroke="#efe6ff" stroke-width="2.6"/>' },
    bacon: { name: "Bacon", key: "7", h: 10, minD: 2, art: '<path d="M3 5c6-4 10 4 15 0s10 4 15 0 10 4 15 0 8 3 13 1v4c-5 2-8-1-13-1-5 4-10-4-15 0s-10-4-15 0-10-4-15 0z" fill="#b8442a"/><path d="M5 6c6-3 9 3 14 0" stroke="#f2a07b" stroke-width="1.2" fill="none"/>' },
    bun_t: { name: "Top bun", key: "8", h: 22, art: '<path d="M3 21c0-12 13-19 29-19s29 7 29 19z" fill="#e0a043"/><path d="M8 16c4-7 12-10 20-11" stroke="#f6c879" stroke-width="2.4" fill="none" stroke-linecap="round"/>' + [[20, 10], [30, 7], [40, 9], [26, 14], [44, 14], [34, 13]].map(([x, y]) => '<ellipse cx="' + x + '" cy="' + y + '" rx="1.8" ry="1.1" fill="#fff6d6"/>').join("") },
    fries: { name: "Fries", key: "9", side: true, h: 40, art: '<g fill="#ffd34d">' + [14, 20, 26, 32, 38, 44].map((x, i) => '<rect x="' + x + '" y="' + (4 + (i % 3) * 3) + '" width="4.5" height="22" rx="1.5"/>').join("") + '</g><path d="M10 20h44l-5 20H15z" fill="#d92b3a"/>' },
    soda: { name: "Soda", key: "0", side: true, h: 40, art: '<rect x="36" y="0" width="3.5" height="14" rx="1.7" fill="#fff" transform="rotate(15 38 7)"/><path d="M16 10h32l-4 30H20z" fill="#2b7de0"/><rect x="14" y="7" width="36" height="5" rx="2.5" fill="#e6eef7"/><path d="M22 20h20l-1 8H23z" fill="#fff" opacity=".85"/>' },
    shake: { name: "Shake", key: "-", side: true, minD: 1, h: 40, art: '<path d="M18 14h28l-4 26H22z" fill="#ff9ec4"/><path d="M15 15c0-7 8-10 17-10s17 3 17 10z" fill="#fff4f8"/><circle cx="32" cy="4" r="3.5" fill="#e0233d"/>' },
  };
  const ingSvg = (id) => svg("0 0 64 " + ING[id].h, ING[id].art);

  G.kitchen = (host, api, ctx) => {
    const d = ctx.difficulty, T = timers();
    const available = Object.keys(ING).filter((id) => !ING[id].minD || d >= ING[id].minD);
    const maxQueue = d >= 3 ? 4 : 3;
    const interval = Math.max(3.4, 7 - d * 0.7);
    const target = Math.max(4, Math.round((1 + (ctx.seconds - 2) / interval) * 0.85));
    let served = 0, walkouts = 0, mistakes = 0, combo = 0, maxCombo = 0, score = 0, nextArrival = 0.3, uid = 0, selId = null, over = false;
    const queue = [];

    host.innerHTML = '<div class="act kitchen">' +
      '<div class="k-queue" aria-label="Customers"></div>' +
      '<div class="k-main"><div class="k-ticket" aria-live="polite"></div><div class="k-tray"><div class="k-plate"><div class="k-stack"></div></div><div class="k-sides"></div><button type="button" class="btn btn-ghost btn-sm k-trash" title="Start this order over">Start over</button></div></div>' +
      '<div class="k-bins"></div></div>';
    const qEl = U.$(".k-queue", host), ticketEl = U.$(".k-ticket", host), stackEl = U.$(".k-stack", host), sidesEl = U.$(".k-sides", host), binsEl = U.$(".k-bins", host), trayEl = U.$(".k-tray", host);
    available.forEach((id) => binsEl.append(U.h("button.k-bin" + (ING[id].side ? ".side" : ""), { type: "button", dataset: { id }, "aria-label": ING[id].name + " (key " + ING[id].key + ")", html: ingSvg(id) + "<span>" + ING[id].name + "</span><kbd>" + ING[id].key + "</kbd>" })));

    function makeOrder() {
      const layers = ["bun_b", "patty"];
      if (d >= 2 && U.random() < 0.35) layers.push("patty");
      const tops = U.shuffle(["cheese", "lettuce", "tomato", "onion"].concat(d >= 2 ? ["bacon"] : []));
      const nTop = U.randInt(1, Math.min(tops.length, 2 + Math.floor(d / 1.5)));
      layers.push(...tops.slice(0, nTop), "bun_t");
      const sideIds = available.filter((id) => ING[id].side);
      const sides = U.random() < (d >= 1 ? 0.8 : 0.55) ? U.shuffle(sideIds.slice()).slice(0, U.randInt(1, d >= 1 ? 2 : 1)) : [];
      return { layers, sides, built: [], sidesDone: [] };
    }
    function spawn() {
      const order = makeOrder();
      const items = order.layers.length + order.sides.length;
      const max = Math.max(14, 24 - d * 2 + items * 1.4);
      const name = fullName();
      queue.push({ id: ++uid, name, color: U.pick(AV_COLORS), order, patience: max, max, mistakes: 0 });
      if (selId == null) selId = uid;
      LC.Audio.play("tick");
      paintQueue(uid);
      paintOrder();
    }
    const selected = () => queue.find((c) => c.id === selId) || null;
    function paintQueue(newId) {
      qEl.innerHTML = queue.length ? "" : '<div class="k-empty">Waiting for customers…</div>';
      queue.forEach((c, i) => {
        const o = c.order;
        const b = U.h("button.k-cust" + (c.id === selId ? ".sel" : "") + (c.id === newId ? ".arrive" : ""), { type: "button", dataset: { cid: c.id }, "aria-label": "Customer " + c.name });
        b.innerHTML = '<span class="k-av" style="--av:' + c.color + '">' + initials(c.name) + "</span>" +
          '<span class="k-cinfo"><b>' + c.name.split(" ")[0] + "</b><small>#" + (100 + c.id) + " · " + (o.layers.length + o.sides.length) + ' items</small></span>' +
          '<span class="k-mini">' + o.layers.slice(1, -1).map((id) => '<i class="dot-' + id + '"></i>').join("") + o.sides.map((id) => '<i class="dot-side"></i>').join("") + "</span>" +
          '<span class="k-pat"><i></i></span>' + (i === 0 ? '<span class="k-first">Next</span>' : "");
        qEl.append(b);
        c.el = b;
      });
      paintPatience();
    }
    function paintPatience() {
      queue.forEach((c) => {
        if (!c.el) return;
        const p = c.patience / c.max;
        const bar = c.el.querySelector(".k-pat i");
        bar.style.transform = "scaleX(" + p + ")";
        c.el.classList.toggle("angry", p < 0.3);
      });
    }
    function paintOrder() {
      const c = selected();
      if (!c) { ticketEl.innerHTML = '<div class="k-tk-empty">Tap a customer to take their order</div>'; stackEl.innerHTML = ""; sidesEl.innerHTML = ""; return; }
      const o = c.order, next = o.layers[o.built.length];
      ticketEl.innerHTML = '<div class="k-tk-head"><b>' + c.name + "</b><span>Build bottom → top</span></div>" +
        '<ol class="k-steps">' + o.layers.map((id, i) => '<li class="' + (i < o.built.length ? "done" : id === next && i === o.built.length ? "next" : "") + '">' + ingSvg(id) + "<span>" + ING[id].name + "</span></li>").join("") + "</ol>" +
        (o.sides.length ? '<div class="k-tk-sides">' + o.sides.map((id) => '<span class="' + (o.sidesDone.includes(id) ? "done" : "") + '">' + ingSvg(id) + ING[id].name + "</span>").join("") + "</div>" : "");
      stackEl.innerHTML = o.built.map((id) => '<div class="k-layer">' + ingSvg(id) + "</div>").join("");
      sidesEl.innerHTML = o.sidesDone.map((id) => '<div class="k-side-item">' + ingSvg(id) + "</div>").join("");
    }
    function mistake(msg) {
      mistakes++; combo = 0;
      const c = selected();
      if (c) { c.mistakes++; c.patience = Math.max(0.5, c.patience - 1.5); }
      api.bad(msg);
      replay(trayEl, "shake");
      hud();
    }
    function tap(id) {
      if (over) return;
      const c = selected();
      const bin = U.$('[data-id="' + id + '"]', binsEl);
      if (!c) { api.bad("Pick a customer first"); return; }
      const o = c.order, ing = ING[id];
      if (ing.side) {
        if (!o.sides.includes(id)) return mistake(ing.name + " isn't on this order");
        if (o.sidesDone.includes(id)) return mistake("Already added " + ing.name);
        o.sidesDone.push(id);
      } else {
        const next = o.layers[o.built.length];
        if (!next) return mistake("Burger's done. Add the sides!");
        if (id !== next) return mistake("Needs " + ING[next].name + " next");
        o.built.push(id);
      }
      LC.Audio.play("chip");
      replay(bin, "ok");
      paintOrder();
      const last = stackEl.lastElementChild;
      if (!ing.side && last) last.classList.add("drop");
      if (o.built.length === o.layers.length && o.sidesDone.length === o.sides.length) serve(c);
    }
    function serve(c) {
      served++;
      const clean = c.mistakes === 0;
      combo = clean ? combo + 1 : 0;
      maxCombo = Math.max(maxCombo, combo);
      const items = c.order.layers.length + c.order.sides.length;
      const pts = Math.round((100 + items * 15 + 60 * (c.patience / c.max)) * (1 + 0.1 * Math.min(combo, 10)));
      score += pts;
      LC.Audio.play("serve");
      api.good(clean && combo >= 2 ? "Combo ×" + combo + "!" : clean ? "Order up!" : "Served");
      api.points(pts, trayEl);
      if (c.el) c.el.classList.add("happy");
      const i = queue.indexOf(c);
      queue.splice(i, 1);
      selId = queue.length ? queue[0].id : null;
      T.after(() => { paintQueue(); paintOrder(); }, LC.motion.d(260));
      replay(trayEl, "served");
      hud();
    }
    function hud() { api.hud(served + " served · " + walkouts + " walked out" + (combo >= 2 ? " · combo ×" + combo : "")); }

    qEl.addEventListener("click", (e) => { const b = e.target.closest("[data-cid]"); if (!b) return; selId = Number(b.dataset.cid); LC.Audio.play("click"); paintQueue(); paintOrder(); });
    binsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) tap(b.dataset.id); });
    U.$(".k-trash", host).addEventListener("click", () => {
      const c = selected();
      if (!c || (!c.order.built.length && !c.order.sidesDone.length)) return;
      c.order.built = []; c.order.sidesDone = []; c.mistakes++; combo = 0;
      LC.Audio.play("whoosh"); paintOrder(); hud();
    });
    const offKeys = onKeys((e) => {
      const id = available.find((k) => ING[k].key === e.key);
      if (id) { e.preventDefault(); tap(id); return; }
      if (e.key === "Tab" || e.key === "ArrowRight" || e.key === "ArrowLeft") {
        if (!queue.length) return;
        e.preventDefault();
        const i = Math.max(0, queue.findIndex((c) => c.id === selId));
        selId = queue[(i + (e.key === "ArrowLeft" ? queue.length - 1 : 1)) % queue.length].id;
        paintQueue(); paintOrder();
      }
    });
    const lp = loop((dt) => {
      nextArrival -= dt;
      if ((nextArrival <= 0 && queue.length < maxQueue) || (!queue.length && nextArrival < interval - 0.8)) { spawn(); nextArrival = interval * (0.8 + U.random() * 0.4); }
      for (const c of queue.slice()) {
        c.patience -= dt;
        if (c.patience <= 0) {
          walkouts++; combo = 0;
          api.bad(c.name.split(" ")[0] + " walked out!");
          queue.splice(queue.indexOf(c), 1);
          if (selId === c.id) selId = queue.length ? queue[0].id : null;
          paintQueue(); paintOrder(); hud();
        }
      }
      paintPatience();
    });
    paintOrder(); hud();
    return {
      stop() { over = true; lp.stop(); T.clear(); offKeys(); },
      result() {
        const perf = U.clamp((served - walkouts * 0.5 - mistakes * 0.1) / target, 0, 1);
        return {
          perf, score,
          lines: [["Orders served", served + " / " + target + " goal"], ["Walked out", walkouts], ["Wrong ingredients", mistakes], ["Best combo", "×" + maxCombo]],
          stats: { served, walkouts, mistakes, maxCombo, score },
        };
      },
    };
  };

  /* =====================================================================
     GROCERY · conveyor
     ===================================================================== */
  const SECTIONS = [
    { id: "produce", name: "Produce", color: "#4caf50" },
    { id: "dairy", name: "Dairy", color: "#64b5f6" },
    { id: "bakery", name: "Bakery", color: "#d9a35b" },
    { id: "frozen", name: "Frozen", color: "#80deea" },
    { id: "household", name: "Household", color: "#ba68c8" },
    { id: "pantry", name: "Pantry", color: "#ef8a3c", minD: 2 },
    { id: "pet", name: "Pet", color: "#d4b13a", minD: 3 },
  ];
  const GLYPH = {
    fruit: '<circle cx="12" cy="17" r="7"/><circle cx="20" cy="15" r="6"/><path d="M15 9c1-3 3-4 5-4" fill="none"/>',
    leaf: '<path d="M6 26C6 12 16 6 26 6c0 12-8 20-20 20z"/><path d="M8 24L22 10" fill="none"/>',
    carton: '<path d="M9 12l4-6h6l4 6v16H9z"/><path d="M9 12h14" fill="none"/>',
    bottle: '<path d="M13 4h6v5l3 4v15H10V13l3-4z"/><path d="M10 17h12" fill="none"/>',
    loaf: '<path d="M5 16c0-6 5-9 11-9s11 3 11 9v10H5z"/><path d="M11 12v3M16 11v3M21 12v3" fill="none"/>',
    bag: '<path d="M8 10h16l2 18H6z"/><path d="M12 10a4 4 0 0 1 8 0" fill="none"/>',
    box: '<rect x="6" y="8" width="20" height="20" rx="1.5"/><path d="M6 13h20" fill="none"/>',
    tub: '<path d="M6 11h20l-2 16H8z"/><rect x="5" y="7" width="22" height="4" rx="1.5"/>',
    can: '<rect x="9" y="6" width="14" height="22" rx="3"/><path d="M9 12h14M9 22h14" fill="none"/>',
    roll: '<rect x="7" y="7" width="18" height="21" rx="4"/><ellipse cx="16" cy="7" rx="9" ry="3"/>',
    egg: '<rect x="4" y="13" width="24" height="11" rx="2"/><path d="M8 13a3 3 0 0 1 6 0M14 13a3 3 0 0 1 6 0M20 13a3 3 0 0 1 6 0" fill="none"/>',
    bone: '<path d="M8 12a3 3 0 1 1 3-4l10 10a3 3 0 1 1 4 3 3 3 0 1 1-4 3L11 14a3 3 0 1 1-3-2z"/>',
  };
  const GROCERIES = [
    ["Bananas", "produce", "fruit"], ["Red Apples", "produce", "fruit"], ["Baby Spinach", "produce", "leaf"], ["Avocados", "produce", "fruit"], ["Romaine Lettuce", "produce", "leaf"], ["Strawberries", "produce", "tub"], ["Fresh Basil", "produce", "leaf"], ["Lemons", "produce", "fruit"],
    ["Whole Milk", "dairy", "carton"], ["Cheddar Cheese", "dairy", "box"], ["Greek Yogurt", "dairy", "tub"], ["Butter", "dairy", "box"], ["Eggs (Dozen)", "dairy", "egg"], ["Cream Cheese", "dairy", "tub"], ["Oat Milk", "dairy", "carton"],
    ["Sourdough Loaf", "bakery", "loaf"], ["Bagels", "bakery", "bag"], ["Croissants", "bakery", "bag"], ["Blueberry Muffins", "bakery", "box"], ["Dinner Rolls", "bakery", "bag"], ["Baguette", "bakery", "loaf"],
    ["Frozen Peas", "frozen", "bag"], ["Ice Cream", "frozen", "tub"], ["Frozen Pizza", "frozen", "box"], ["Fish Sticks", "frozen", "box"], ["Ice Pops", "frozen", "box"], ["Frozen Waffles", "frozen", "box"],
    ["Paper Towels", "household", "roll"], ["Dish Soap", "household", "bottle"], ["Laundry Pods", "household", "tub"], ["Trash Bags", "household", "box"], ["Light Bulbs", "household", "box"], ["Toilet Paper", "household", "roll"],
    ["Spaghetti", "pantry", "box"], ["Tomato Soup", "pantry", "can"], ["Brown Rice", "pantry", "bag"], ["Peanut Butter", "pantry", "tub"], ["Olive Oil", "pantry", "bottle"], ["Cereal", "pantry", "box"],
    ["Dog Food", "pet", "bag"], ["Cat Litter", "pet", "bag"], ["Chew Bones", "pet", "bone"], ["Cat Treats", "pet", "can"], ["Bird Seed", "pet", "bag"],
  ];

  G.conveyor = (host, api, ctx) => {
    const d = ctx.difficulty, T = timers();
    const secs = SECTIONS.filter((s) => !s.minD || d >= s.minD);
    const pool = GROCERIES.filter((g) => secs.some((s) => s.id === g[1]));
    let items = [], uid = 0, t = 0, spawnIn = 0.2, correct = 0, wrong = 0, missed = 0, spawned = 0, combo = 0, maxCombo = 0, score = 0, selId = null, drag = null, over = false;
    host.innerHTML = '<div class="act conveyor"><div class="cv-belt"><div class="cv-rollers"></div><div class="cv-items"></div><div class="cv-end">END</div></div><div class="cv-info"><span class="cv-speed"></span><span class="cv-combo"></span></div><div class="cv-bins"></div></div>';
    const beltEl = U.$(".cv-belt", host), itemsEl = U.$(".cv-items", host), binsEl = U.$(".cv-bins", host), speedEl = U.$(".cv-speed", host), comboEl = U.$(".cv-combo", host), rollers = U.$(".cv-rollers", host);
    secs.forEach((s, i) => binsEl.append(U.h("button.cv-bin", { type: "button", dataset: { sec: s.id }, style: "--ac:" + s.color, html: "<kbd>" + (i + 1) + "</kbd><b>" + s.name + "</b>" })));

    const travel = () => Math.max(2.6, 7.6 - (t / ctx.seconds) * 3.6 - d * 0.45); // seconds to cross the belt
    const gap = () => Math.max(0.62, 1.75 - (t / ctx.seconds) * 0.85 - d * 0.1);
    function itemW() { return itemsEl.firstElementChild ? itemsEl.firstElementChild.offsetWidth : 100; }
    function spawn() {
      const W = beltEl.clientWidth;
      const last = items[items.length - 1];
      if (last && last.x < itemW() + 10) { spawnIn = 0.12; return; } // keep spacing
      let g; do { g = U.pick(pool); } while (last && g[0] === last.name && pool.length > 1);
      const it = { id: ++uid, name: g[0], sec: g[1], glyph: g[2], x: -0.02 * W };
      it.el = U.h("div.cv-item", { dataset: { iid: it.id }, html: svg("0 0 32 32", GLYPH[it.glyph], "cv-glyph") + "<b>" + it.name + "</b>" });
      itemsEl.append(it.el);
      items.push(it);
      spawned++;
      spawnIn = gap() * (0.85 + U.random() * 0.3);
    }
    const front = () => items.filter((i) => !i.held).reduce((a, b) => (!a || b.x > a.x ? b : a), null);
    const active = () => items.find((i) => i.id === selId) || front();
    function paintActive() {
      const a = active();
      items.forEach((i) => i.el.classList.toggle("active", i === a));
    }
    function remove(it, cls) {
      items = items.filter((i) => i !== it);
      if (selId === it.id) selId = null;
      it.el.classList.add(cls);
      T.after(() => it.el.remove(), 420);
    }
    function sort(secId, it) {
      it = it || active();
      if (!it || over) return;
      const bin = U.$('[data-sec="' + secId + '"]', binsEl);
      if (secId === it.sec) {
        correct++; combo++; maxCombo = Math.max(maxCombo, combo);
        const pts = 50 + 10 * Math.min(combo, 10);
        score += pts;
        LC.Audio.play(combo % 5 === 0 ? "good" : "chip");
        if (combo % 5 === 0) api.good("Combo ×" + combo);
        api.points(pts, bin);
        replay(bin, "ok");
        remove(it, "sorted");
      } else {
        wrong++; combo = 0;
        api.bad(it.name + " → " + secs.find((s) => s.id === it.sec).name);
        replay(bin, "no");
        remove(it, "wrongbin");
      }
      paintActive(); hud();
    }
    function hud() {
      api.hud(correct + " sorted · " + wrong + " wrong · " + missed + " dropped");
      comboEl.textContent = combo >= 3 ? "Combo ×" + combo : "";
    }
    // Tap / drag
    itemsEl.addEventListener("pointerdown", (e) => {
      const node = e.target.closest("[data-iid]");
      if (!node || over) return;
      const it = items.find((i) => i.id === Number(node.dataset.iid));
      if (!it) return;
      e.preventDefault();
      drag = { it, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, pid: e.pointerId };
      try { itemsEl.setPointerCapture(e.pointerId); } catch (_) { /* old browsers */ }
    });
    itemsEl.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.pid) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.moved && Math.hypot(dx, dy) > 8) {
        drag.moved = true; drag.it.held = true;
        const r = drag.it.el.getBoundingClientRect();
        drag.ghost = drag.it.el.cloneNode(true);
        drag.ghost.className = "cv-item cv-ghost";
        drag.ghost.style.width = r.width + "px";
        drag.ox = e.clientX - r.left; drag.oy = e.clientY - r.top;
        document.body.append(drag.ghost);
        drag.it.el.classList.add("held");
      }
      if (drag.moved) {
        drag.ghost.style.transform = "translate(" + (e.clientX - drag.ox) + "px," + (e.clientY - drag.oy) + "px) rotate(-4deg)";
        const over = document.elementFromPoint(e.clientX, e.clientY);
        U.$$(".cv-bin", binsEl).forEach((b) => b.classList.toggle("hover", !!over && b.contains(over)));
      }
    });
    const endDrag = (e) => {
      if (!drag || (e && e.pointerId !== drag.pid)) return;
      const dd = drag; drag = null;
      U.$$(".cv-bin.hover", binsEl).forEach((b) => b.classList.remove("hover"));
      if (!dd.moved) { selId = dd.it.id; LC.Audio.play("click"); paintActive(); return; }
      dd.ghost.remove();
      dd.it.held = false;
      dd.it.el.classList.remove("held");
      const under = e && document.elementFromPoint(e.clientX, e.clientY);
      const bin = under && under.closest && under.closest("[data-sec]");
      if (bin && items.includes(dd.it)) sort(bin.dataset.sec, dd.it);
    };
    itemsEl.addEventListener("pointerup", endDrag);
    itemsEl.addEventListener("pointercancel", () => { if (drag) { if (drag.ghost) drag.ghost.remove(); drag.it.held = false; drag.it.el.classList.remove("held"); drag = null; } });
    binsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-sec]"); if (b) sort(b.dataset.sec); });
    const offKeys = onKeys((e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= secs.length) { e.preventDefault(); sort(secs[n - 1].id); }
    });

    let rollerX = 0;
    const lp = loop((dt) => {
      t += dt;
      const W = beltEl.clientWidth, v = W / travel();
      spawnIn -= dt;
      if (spawnIn <= 0) spawn();
      const iw = itemW();
      for (const it of items.slice()) {
        if (it.held) continue;
        it.x += v * dt;
        it.el.style.transform = "translateX(" + it.x + "px)";
        if (it.x > W - iw * 0.35) {
          missed++; combo = 0;
          api.bad(it.name + " fell off the belt");
          remove(it, "fell");
          hud();
        }
      }
      rollerX = (rollerX + v * dt) % 40;
      rollers.style.backgroundPositionX = rollerX + "px";
      speedEl.textContent = "Belt speed " + Math.round((7.6 / travel()) * 100) + "%";
      paintActive();
    });
    hud();
    return {
      stop() { over = true; lp.stop(); T.clear(); offKeys(); if (drag && drag.ghost) drag.ghost.remove(); drag = null; },
      result() {
        const handled = Math.max(10, (spawned - items.length) * 0.85);
        const perf = U.clamp((correct - wrong * 0.5 - missed * 0.25) / handled, 0, 1);
        return {
          perf, score,
          lines: [["Items sorted", correct], ["Wrong section", wrong], ["Fell off the belt", missed], ["Best combo", "×" + maxCombo]],
          stats: { sorted: correct, wrong, missed, maxCombo, score },
        };
      },
    };
  };

  /* =====================================================================
     HOTEL · frontdesk
     ===================================================================== */
  const ROOM_TYPES = ["King", "Double Queen", "Suite"];
  const TYPE_ABBR = { King: "K", "Double Queen": "DQ", Suite: "STE" };
  const REQUESTS = [
    { id: "high", text: "a high floor (4th or above)", test: (r) => r.floor >= 4, minD: 1 },
    { id: "access", text: "an accessible room", test: (r) => r.access, minD: 1 },
    { id: "ocean", text: "an ocean view", test: (r) => r.view === "Ocean", minD: 1 },
    { id: "quiet", text: "a quiet room away from the elevator", test: (r) => r.pos >= 3, minD: 2 },
  ];
  G.frontdesk = (host, api, ctx) => {
    const d = ctx.difficulty, T = timers();
    const target = Math.max(4, Math.round(ctx.seconds / (9.5 + d * 0.6)));
    let checkedIn = 0, declines = 0, mistakes = 0, walkouts = 0, streak = 0, maxStreak = 0, idCatches = 0, score = 0, guest = null, step = 1, picked = null, over = false, hkTimer = 0;
    // The hotel: floors 2-6, rooms 1-4 per floor. Room 1 is next to the elevator.
    const rooms = [];
    for (let f = 2; f <= 6; f++) for (let p = 1; p <= 4; p++) {
      const st = U.random();
      rooms.push({ num: f * 100 + p, floor: f, pos: p, type: U.pick(ROOM_TYPES), access: p === 1 && U.random() < 0.6, view: p % 2 === 0 ? "Ocean" : "City", status: st < 0.5 ? "Clean" : st < 0.75 ? "Dirty" : "Occupied" });
    }
    host.innerHTML = '<div class="act frontdesk">' +
      '<div class="fd-lobby"><div class="fd-guest" aria-live="polite"></div><div class="fd-queue"></div></div>' +
      '<div class="fd-desk"><div class="fd-steps"><span data-s="1">1 · Booking</span><span data-s="2">2 · Room</span><span data-s="3">3 · Key</span></div><div class="fd-body"></div></div></div>';
    const gEl = U.$(".fd-guest", host), body = U.$(".fd-body", host), stepsEl = U.$(".fd-steps", host), qEl = U.$(".fd-queue", host);

    const lookAlike = (name) => {
      const [f, l] = name.split(" ");
      const ff = FIRST.filter((x) => x !== f && x[0] === f[0]);
      return (ff.length ? U.pick(ff) : U.pick(FIRST.filter((x) => x !== f))) + " " + l;
    };
    function newGuest() {
      // pick a type that has a clean vacant room; if none, housekeeping rushes one
      let type = U.pick(ROOM_TYPES);
      let free = rooms.filter((r) => r.type === type && r.status === "Clean");
      if (!free.length) {
        const dirty = rooms.filter((r) => r.type === type && r.status === "Dirty");
        const fix = dirty.length ? U.pick(dirty) : rooms.find((r) => r.status === "Clean") || rooms.find((r) => r.status !== "Occupied") || rooms[0];
        fix.status = "Clean"; type = fix.type;
        free = rooms.filter((r) => r.type === type && r.status === "Clean");
      }
      // requests the free rooms can satisfy
      const reqs = [];
      if (d >= 1 && U.random() < 0.65) {
        const opts = U.shuffle(REQUESTS.filter((q) => d >= q.minD && free.some(q.test)));
        const n = d >= 3 && U.random() < 0.5 ? 2 : 1;
        for (const q of opts) { if (reqs.length >= n) break; const both = reqs.concat(q); if (free.some((r) => both.every((x) => x.test(r)))) reqs.push(q); }
      }
      const name = fullName();
      const nights = U.randInt(1, 6);
      const booked = U.random() > 0.15;
      const fakeId = d >= 2 && U.random() < 0.18;
      const bookings = [];
      if (booked) bookings.push({ name, type, nights, ok: true });
      const fakes = U.shuffle([
        { name: lookAlike(name), type, nights },
        { name: name.split(" ")[0] + " " + U.pick(LAST.filter((l) => l !== name.split(" ")[1])), type: U.pick(ROOM_TYPES), nights },
        { name: fullName(), type, nights: U.randInt(1, 6) },
        { name: fullName(), type: U.pick(ROOM_TYPES), nights: U.randInt(1, 6) },
        { name: fullName(), type: U.pick(ROOM_TYPES), nights: U.randInt(1, 6) },
      ]);
      if (d >= 1) fakes.unshift({ name, type: U.pick(ROOM_TYPES.filter((x) => x !== type)), nights: nights === 1 ? 2 : nights - 1 }); // same name, other stay
      const size = 4 + Math.min(d, 3);
      for (const f of fakes) { if (bookings.length >= size) break; if (!(f.name === name && f.nights === nights && f.type === type)) bookings.push(f); }
      const max = Math.max(16, 30 - d * 2.5 + reqs.length * 3 + (fakeId ? 0 : 0));
      guest = { name, type, nights, booked, reqs, fakeId, idName: fakeId ? lookAlike(name) : name, bookings: U.shuffle(bookings), color: U.pick(AV_COLORS), patience: max, max, mistakes: 0, walkIn: false };
      step = 1; picked = null;
      paintGuest(true);
      paint();
    }
    function paintGuest(fresh) {
      const g = guest;
      const say = "Hi, I'm <b>" + g.name + "</b>. I have a reservation: <b>" + g.type + "</b>, <b>" + U.plural(g.nights, "night") + "</b>." + (g.reqs.length ? " Could I get " + g.reqs.map((q) => "<b>" + q.text + "</b>").join(" and ") + "?" : "");
      gEl.innerHTML = '<div class="fd-person"><span class="fd-av" style="--av:' + g.color + '">' + initials(g.name) + '</span><span class="fd-pat"><i></i></span></div>' +
        '<div class="fd-say">' + say + "</div>" +
        (d >= 2 ? '<div class="fd-id"><span class="fd-id-photo" style="--av:' + g.color + '">' + initials(g.name) + '</span><div><small>DRIVER LICENSE · LUCKY STATE</small><b>' + g.idName.toUpperCase() + "</b><span>DOB 0" + U.randInt(1, 9) + "/1" + U.randInt(0, 9) + "/19" + U.randInt(60, 99) + "</span></div></div>" : "");
      if (fresh) { gEl.classList.remove("leave", "angry"); replay(gEl, "arrive"); }
      qEl.textContent = U.plural(1 + Math.floor(U.random() * 2 + d / 2), "guest") + " waiting in line";
    }
    function paint() {
      U.$$("[data-s]", stepsEl).forEach((s) => { const n = Number(s.dataset.s); s.className = n < step ? "done" : n === step ? "on" : ""; });
      const g = guest;
      if (!g) return;
      if (step === 1) {
        body.innerHTML = '<p class="fd-hint">Find <b>' + g.name + "</b>'s booking: the name and nights must both match.</p>" +
          '<div class="fd-book">' + g.bookings.map((b, i) => '<button type="button" class="fd-res" data-i="' + i + '"><b>' + b.name + "</b><span>" + b.type + "</span><span>" + U.plural(b.nights, "night") + "</span></button>").join("") + "</div>" +
          '<div class="fd-actions"><button type="button" class="btn btn-ghost btn-sm" data-walkin>No booking: check in as walk-in</button>' +
          (d >= 2 ? '<button type="button" class="btn btn-danger btn-sm" data-decline>Decline: ID doesn\'t match</button>' : "") + "</div>";
      } else if (step === 2) {
        const reqText = g.reqs.length ? " · " + g.reqs.map((q) => q.text).join(" + ") : "";
        body.innerHTML = '<p class="fd-hint">Pick a <b>clean, vacant ' + g.type + "</b>" + reqText + ".</p>" +
          '<div class="fd-legend"><span class="lg clean">Clean</span><span class="lg dirty">Dirty</span><span class="lg occupied">Occupied</span><span>♿ accessible</span><span>≈ ocean view</span><span>Elevator is next to room x01</span></div>' +
          '<div class="fd-rooms">' + [6, 5, 4, 3, 2].map((f) => '<div class="fd-floor"><span class="fd-fl">' + f + "F</span>" + rooms.filter((r) => r.floor === f).map((r) =>
            '<button type="button" class="fd-room ' + r.status.toLowerCase() + '" data-num="' + r.num + '" aria-label="Room ' + r.num + ", " + r.type + ", " + r.status + (r.access ? ", accessible" : "") + ", " + r.view + ' view"><b>' + r.num + "</b><span>" + TYPE_ABBR[r.type] + "</span><i>" + (r.access ? "♿" : "") + (r.view === "Ocean" ? "≈" : "") + "</i></button>").join("") + "</div>").join("") + "</div>";
      } else {
        body.innerHTML = '<div class="fd-key"><div class="fd-card"><span>THE GILDED PALMS</span><b>' + picked.num + "</b><small>" + g.name + " · " + U.plural(g.nights, "night") + "</small></div>" +
          '<button type="button" class="btn btn-gold" data-key>Encode key &amp; hand it over</button></div>';
      }
    }
    function err(msg) { mistakes++; guest.mistakes++; streak = 0; guest.patience = Math.max(1, guest.patience - 2); api.bad(msg); replay(body, "shake"); hud(); }
    function done(kind) {
      const g = guest;
      if (!g || over) return;
      if (kind === "checkin") {
        checkedIn++;
        if (!g.mistakes) { streak++; maxStreak = Math.max(maxStreak, streak); }
        const pts = Math.round(150 + 80 * (g.patience / g.max) + g.reqs.length * 40);
        score += pts; api.points(pts, gEl);
        api.good(g.mistakes ? "Checked in" : "Welcome to the Gilded Palms!");
        LC.Audio.play("serve");
      } else if (kind === "decline") {
        declines++; idCatches++;
        const pts = 160; score += pts; api.points(pts, gEl);
        api.good("Good catch: the ID didn't match");
      }
      gEl.classList.add("leave");
      guest = null;
      body.innerHTML = '<p class="fd-hint">Next guest…</p>';
      T.after(() => { if (!over) newGuest(); }, LC.motion.d(550));
      hud();
    }
    body.addEventListener("click", (e) => {
      if (!guest || over) return;
      const g = guest;
      if (step === 1) {
        if (e.target.closest("[data-decline]")) {
          if (g.fakeId) return done("decline");
          return err("Their ID matches. Don't turn away a real guest!");
        }
        if (g.fakeId && (e.target.closest("[data-i]") || e.target.closest("[data-walkin]"))) return err("Check the ID: it says " + g.idName);
        if (e.target.closest("[data-walkin]")) {
          if (!g.booked) { g.walkIn = true; step = 2; LC.Audio.play("good"); return paint(); }
          return err("Their booking is in the list");
        }
        const row = e.target.closest("[data-i]");
        if (row) {
          const b = g.bookings[Number(row.dataset.i)];
          if (b.ok) { step = 2; LC.Audio.play("good"); return paint(); }
          row.classList.add("no");
          return err(b.name !== g.name ? "That's " + b.name + ", not " + g.name : "Same name, wrong stay: they booked " + U.plural(g.nights, "night"));
        }
      } else if (step === 2) {
        const b = e.target.closest("[data-num]");
        if (!b) return;
        const r = rooms.find((x) => x.num === Number(b.dataset.num));
        if (r.status === "Occupied") return err("Room " + r.num + " is occupied");
        if (r.status === "Dirty") return err("Room " + r.num + " hasn't been cleaned");
        if (r.type !== g.type) return err("They booked a " + g.type + ", room " + r.num + " is a " + r.type);
        const miss = g.reqs.find((q) => !q.test(r));
        if (miss) return err("They asked for " + miss.text);
        picked = r; step = 3; LC.Audio.play("good"); paint();
      } else if (step === 3 && e.target.closest("[data-key]")) {
        picked.status = "Occupied";
        LC.Audio.play("chip");
        U.$(".fd-card", body).classList.add("encode");
        step = 4;
        T.after(() => done("checkin"), LC.motion.d(450));
      }
    });
    function hud() { api.hud(checkedIn + " checked in · " + U.plural(mistakes, "mistake") + (walkouts ? " · " + walkouts + " left" : "")); }
    const lp = loop((dt) => {
      hkTimer += dt;
      if (hkTimer > 6) { // housekeeping cleans a room
        hkTimer = 0;
        const dirty = rooms.filter((r) => r.status === "Dirty");
        if (dirty.length) { U.pick(dirty).status = "Clean"; if (step === 2) paint(); }
        // and someone checks out now and then
        if (U.random() < 0.5) { const occ = rooms.filter((r) => r.status === "Occupied" && r !== picked); if (occ.length > 6) { U.pick(occ).status = "Dirty"; if (step === 2) paint(); } }
      }
      if (!guest || step === 4) return;
      guest.patience -= dt;
      const bar = U.$(".fd-pat i", gEl);
      if (bar) { bar.style.transform = "scaleX(" + Math.max(0, guest.patience / guest.max) + ")"; gEl.classList.toggle("angry", guest.patience / guest.max < 0.3); }
      if (guest.patience <= 0) {
        walkouts++; streak = 0;
        api.bad(guest.name.split(" ")[0] + " got tired of waiting");
        gEl.classList.add("leave");
        guest = null;
        body.innerHTML = '<p class="fd-hint">Next guest…</p>';
        T.after(() => { if (!over) newGuest(); }, LC.motion.d(550));
        hud();
      }
    });
    newGuest(); hud();
    return {
      stop() { over = true; lp.stop(); T.clear(); },
      result() {
        const perf = U.clamp((checkedIn + declines - mistakes * 0.3 - walkouts * 0.5) / target, 0, 1);
        return {
          perf, score,
          lines: [["Guests checked in", checkedIn + " / " + target + " goal"], ["Fake IDs caught", declines], ["Mistakes", mistakes], ["Guests who left", walkouts]],
          stats: { checkedIn, declines, idCatches, mistakes, walkouts, maxStreak, score },
        };
      },
    };
  };

  /* =====================================================================
     DELIVERY · drive
     ===================================================================== */
  G.drive = (host, api, ctx) => {
    const d = ctx.difficulty, T = timers();
    const COLS = 7, ROWS = 5;
    const X = (c) => 50 + c * 100, Y = (r) => 45 + r * 92;
    const key = (a, b) => { const p = a.c * 10 + a.r, q = b.c * 10 + b.r; return p < q ? p + "-" + q : q + "-" + p; };
    const node = (c, r) => ({ c, r });
    const same = (a, b) => a.c === b.c && a.r === b.r;
    const edges = {}; // key -> "jam" | "block"
    let van = node(0, 2), clock = 0, batch = null, delivered = 0, onTime = 0, late = 0, streak = 0, bestStreak = 0, score = 0, moving = false, effs = [], over = false, dirAngle = 0;

    host.innerHTML = '<div class="act drive"><div class="dv-top"><div class="dv-clock"><span>Time</span><b>9:00</b></div><div class="dv-pkgs"></div><div class="dv-streak"></div></div>' +
      '<div class="dv-map-wrap"><svg class="dv-map" viewBox="0 0 700 460" role="img" aria-label="City map"></svg></div>' +
      '<div class="dv-legend"><span><i class="lg-road"></i>1 min / block</span><span><i class="lg-jam"></i>Traffic: 3 min</span><span><i class="lg-block"></i>Road works</span><span class="dv-keys">Tap a glowing corner · arrows / WASD</span></div></div>';
    const map = U.$(".dv-map", host), clockEl = U.$(".dv-clock b", host), pkgEl = U.$(".dv-pkgs", host), streakEl = U.$(".dv-streak", host);
    const timeStr = (m) => { const t = 9 * 60 + m; return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };

    function neighbors(a) {
      const out = [];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dc, dr]) => {
        const b = node(a.c + dc, a.r + dr);
        if (b.c < 0 || b.c >= COLS || b.r < 0 || b.r >= ROWS) return;
        const st = edges[key(a, b)];
        if (st === "block") return;
        out.push({ n: b, cost: st === "jam" ? 3 : 1 });
      });
      return out;
    }
    function dijkstra(src) {
      const dist = {}, k = (n) => n.c + "," + n.r;
      const q = [{ n: src, d: 0 }];
      dist[k(src)] = 0;
      while (q.length) {
        q.sort((a, b) => a.d - b.d);
        const { n, d: dd } = q.shift();
        if (dd > dist[k(n)]) continue;
        for (const nb of neighbors(n)) {
          const nd = dd + nb.cost;
          if (dist[k(nb.n)] == null || nd < dist[k(nb.n)]) { dist[k(nb.n)] = nd; q.push({ n: nb.n, d: nd }); }
        }
      }
      return (n) => dist[k(n)];
    }
    function connected() {
      const seen = new Set(["0,2"]), q = [node(0, 2)];
      while (q.length) { const a = q.shift(); for (const nb of neighbors(a)) { const k = nb.n.c + "," + nb.n.r; if (!seen.has(k)) { seen.add(k); q.push(nb.n); } } }
      return seen.size === COLS * ROWS;
    }
    function allEdges() {
      const out = [];
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
        if (c < COLS - 1) out.push([node(c, r), node(c + 1, r)]);
        if (r < ROWS - 1) out.push([node(c, r), node(c, r + 1)]);
      }
      return out;
    }
    // Road works stay all shift; traffic changes with every batch
    (function buildRoadWorks() {
      for (let tries = 0; tries < 60; tries++) {
        Object.keys(edges).forEach((k) => delete edges[k]);
        U.shuffle(allEdges()).slice(0, Math.min(7, 3 + d)).forEach(([a, b]) => (edges[key(a, b)] = "block"));
        if (connected()) return;
      }
      Object.keys(edges).forEach((k) => delete edges[k]);
    })();
    function rollTraffic() {
      Object.keys(edges).forEach((k) => { if (edges[k] === "jam") delete edges[k]; });
      U.shuffle(allEdges().filter(([a, b]) => !edges[key(a, b)])).slice(0, 4 + d).forEach(([a, b]) => (edges[key(a, b)] = "jam"));
    }
    function perms(a) { if (a.length <= 1) return [a]; return a.flatMap((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [x].concat(p))); }
    function newBatch() {
      rollTraffic();
      const n = d >= 2 ? 3 : 2;
      const distFromVan = dijkstra(van);
      const cands = [];
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { const p = node(c, r); if (distFromVan(p) >= 2) cands.push(p); }
      const drops = U.shuffle(cands).slice(0, n);
      // best order and arrival times (for deadlines and the efficiency score)
      let best = null;
      for (const order of perms(drops)) {
        let t = 0, at = van; const arr = [];
        for (const p of order) { t += dijkstra(at)(p); arr.push(t); at = p; }
        if (!best || t < best.t) best = { t, order, arr };
      }
      const slack = Math.max(1, 4 - d * 0.5);
      batch = {
        start: clock, best: best.t,
        pkgs: best.order.map((p, i) => ({ p, id: i + 1, due: clock + best.arr[i] + Math.round(slack + i * 1.5), done: false })),
      };
      batch.pkgs = U.shuffle(batch.pkgs).map((x, i) => Object.assign(x, { id: i + 1 }));
      draw(); paintPkgs();
      LC.Audio.play("radio");
    }
    function draw() {
      if (!map.querySelector(".dv-world")) {
        map.innerHTML = '<g class="dv-world"></g><g class="dv-dyn"></g><g class="dv-van"><rect x="-15" y="-9" width="30" height="18" rx="4" class="body"/><rect x="6" y="-7" width="7" height="14" rx="2" class="glass"/><rect x="-12" y="-6" width="14" height="12" rx="1.5" class="box"/></g>';
        placeVan(true);
      }
      let s = '<defs><pattern id="dvHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="8" fill="#ffb02e"/><rect x="4" width="4" height="8" fill="#222"/></pattern></defs>';
      s += '<rect width="700" height="460" rx="18" class="dv-bg"/>';
      for (let c = 0; c < COLS - 1; c++) for (let r = 0; r < ROWS - 1; r++) {
        const hue = (c * 37 + r * 71) % 4;
        s += '<rect x="' + (X(c) + 14) + '" y="' + (Y(r) + 14) + '" width="72" height="64" rx="8" class="dv-block b' + hue + '"/>';
        s += '<rect x="' + (X(c) + 24) + '" y="' + (Y(r) + 24) + '" width="22" height="18" rx="3" class="dv-roof"/><rect x="' + (X(c) + 52) + '" y="' + (Y(r) + 44) + '" width="24" height="22" rx="3" class="dv-roof"/>';
      }
      allEdges().forEach(([a, b]) => {
        const st = edges[key(a, b)];
        s += '<line x1="' + X(a.c) + '" y1="' + Y(a.r) + '" x2="' + X(b.c) + '" y2="' + Y(b.r) + '" class="dv-road' + (st ? " " + st : "") + '"/>';
        if (st === "block") {
          const mx = (X(a.c) + X(b.c)) / 2, my = (Y(a.r) + Y(b.r)) / 2;
          s += '<g class="dv-works" transform="translate(' + mx + " " + my + ')"><rect x="-13" y="-6" width="26" height="12" rx="2" fill="url(#dvHatch)"/><path d="M-18 8l4-14h3l4 14zM11 8l4-14h3l4 14z" fill="#ff7a1a"/></g>';
        } else if (st === "jam") {
          const mx = (X(a.c) + X(b.c)) / 2, my = (Y(a.r) + Y(b.r)) / 2, horiz = a.r === b.r;
          s += '<g class="dv-jam" transform="translate(' + mx + " " + my + ")" + (horiz ? "" : " rotate(90)") + '"><rect x="-22" y="-5" width="12" height="9" rx="2.5" fill="#e0443d"/><rect x="-6" y="-5" width="12" height="9" rx="2.5" fill="#ffb02e"/><rect x="10" y="-5" width="12" height="9" rx="2.5" fill="#e0443d"/></g>';
        }
      });
      U.$(".dv-world", map).innerHTML = s;
      drawDyn();
    }
    function drawDyn() {
      let s = "";
      s += '<g class="dv-hq"><rect x="' + (X(0) - 22) + '" y="' + (Y(2) - 30) + '" width="44" height="18" rx="5"/><text x="' + X(0) + '" y="' + (Y(2) - 17) + '" text-anchor="middle">HQ</text></g>';
      if (batch) batch.pkgs.forEach((k) => {
        if (k.done) return;
        s += '<g class="dv-drop' + (clock > k.due ? " late" : "") + '" transform="translate(' + X(k.p.c) + " " + Y(k.p.r) + ')"><circle r="17" class="ring"/><path d="M0 -26c-8 0-13 6-13 12 0 9 13 20 13 20s13-11 13-20c0-6-5-12-13-12z" class="pin"/><text y="-9" text-anchor="middle">' + k.id + "</text></g>";
      });
      // clickable corners
      const nbs = moving ? [] : neighbors(van).map((x) => x.n);
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
        const isNb = nbs.some((n) => n.c === c && n.r === r);
        s += '<circle cx="' + X(c) + '" cy="' + Y(r) + '" r="' + (isNb ? 15 : 5) + '" class="dv-node' + (isNb ? " nb" : "") + '" data-c="' + c + '" data-r="' + r + '"/>';
      }
      U.$(".dv-dyn", map).innerHTML = s;
    }
    function placeVan(instant, ms) {
      const v = U.$(".dv-van", map);
      if (!v) return;
      v.style.transitionDuration = instant ? "0ms" : ms + "ms";
      v.style.transform = "translate(" + X(van.c) + "px," + Y(van.r) + "px) rotate(" + dirAngle + "deg)";
    }
    function paintPkgs() {
      clockEl.textContent = timeStr(clock);
      pkgEl.innerHTML = batch.pkgs.map((k) => {
        const left = k.due - clock;
        return '<span class="dv-pkg' + (k.done ? " done" : left < 0 ? " late" : left <= 2 ? " soon" : "") + '"><b>#' + k.id + "</b>" + (k.done ? "Delivered" : "Due " + timeStr(k.due)) + "</span>";
      }).join("");
      streakEl.innerHTML = streak >= 2 ? "On-time streak <b>×" + streak + "</b>" : "";
    }
    function move(to) {
      if (moving || over || !batch) return;
      const nb = neighbors(van).find((x) => same(x.n, to));
      if (!nb) {
        const st = edges[key(van, to)];
        if (Math.abs(to.c - van.c) + Math.abs(to.r - van.r) === 1 && st === "block") { api.bad("Road works! Find another way"); LC.Audio.play("error"); }
        return;
      }
      moving = true;
      const dc = to.c - van.c, dr = to.r - van.r;
      dirAngle = dc === 1 ? 0 : dc === -1 ? 180 : dr === 1 ? 90 : -90;
      van = to;
      clock += nb.cost;
      LC.Audio.play(nb.cost > 1 ? "honk" : "tick");
      drawDyn();
      placeVan(false, LC.motion.d(nb.cost > 1 ? 420 : 170));
      paintPkgs();
      T.after(() => { moving = false; arrive(); drawDyn(); }, LC.motion.d(nb.cost > 1 ? 430 : 180));
    }
    function arrive() {
      const k = batch.pkgs.find((x) => !x.done && same(x.p, van));
      if (!k) return;
      k.done = true;
      delivered++;
      if (clock <= k.due) {
        onTime++; streak++; bestStreak = Math.max(bestStreak, streak);
        const pts = 100 + 12 * (k.due - clock) + 10 * Math.min(streak, 5);
        score += pts; api.points(pts, map);
        api.good(streak >= 3 ? "On time! Streak ×" + streak : "Delivered on time");
        LC.Audio.play("serve");
      } else {
        late++; streak = 0;
        score += 25; api.points(25, map);
        api.bad("Package #" + k.id + " was " + (clock - k.due) + " min late");
      }
      if (batch.pkgs.every((x) => x.done)) {
        const eff = U.clamp(batch.best / Math.max(1, clock - batch.start), 0, 1);
        effs.push(eff);
        const bonus = Math.round(120 * eff * eff);
        score += bonus;
        T.after(() => api.good("Route efficiency " + Math.round(eff * 100) + "% · +" + bonus), 500);
        batch = null;
        T.after(() => { if (!over) newBatch(); }, LC.motion.d(800));
      }
      paintPkgs(); hud();
    }
    function hud() { api.hud(onTime + " on time · " + late + " late" + (effs.length ? " · efficiency " + Math.round((effs.reduce((a, b) => a + b, 0) / effs.length) * 100) + "%" : "")); }
    map.addEventListener("click", (e) => {
      const n = e.target.closest("[data-c]");
      if (n) return move(node(Number(n.dataset.c), Number(n.dataset.r)));
      // tap near a corner works too (big fingers)
      const pt = map.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const ctm = map.getScreenCTM(); if (!ctm) return;
      const p = pt.matrixTransform(ctm.inverse());
      let bestN = null, bd = 40;
      neighbors(van).forEach(({ n: m }) => { const dd = Math.hypot(X(m.c) - p.x, Y(m.r) - p.y); if (dd < bd) { bd = dd; bestN = m; } });
      if (bestN) move(bestN);
    });
    const offKeys = onKeys((e) => {
      const k = e.key.toLowerCase();
      const dir = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[k];
      if (dir) { e.preventDefault(); move(node(van.c + dir[0], van.r + dir[1])); }
    });
    newBatch(); hud();
    const target = Math.round((ctx.seconds / 60) * (1400 + 220 * d));
    return {
      stop() { over = true; T.clear(); offKeys(); },
      result() {
        const eff = effs.length ? effs.reduce((a, b) => a + b, 0) / effs.length : 0;
        const perf = U.clamp(score / target, 0, 1);
        return {
          perf, score,
          lines: [["On-time deliveries", onTime], ["Late deliveries", late], ["Route efficiency", effs.length ? Math.round(eff * 100) + "%" : "–"], ["Best streak", bestStreak]],
          stats: { delivered, onTime, late, bestStreak, eff, routes: effs.length, score },
        };
      },
    };
  };

  /* =====================================================================
     SECURITY · patrol
     ===================================================================== */
  const INCIDENTS = {
    bag: { name: "Unattended bag" },
    spill: { name: "Spill on the floor" },
    wallet: { name: "Lost item" },
    door: { name: "Fire door left open" },
    intruder: { name: "Guest in staff area" },
  };
  const SHIRTS = [["red", "#e0443d"], ["blue", "#3b82f6"], ["green", "#22c55e"], ["yellow", "#facc15"], ["purple", "#a855f7"], ["white", "#f1f5f9"]];
  G.patrol = (host, api, ctx) => {
    const d = ctx.difficulty, T = timers();
    const ZONE = { x: 600, y: 14, w: 186, h: 150 };
    const inZone = (x, y) => x > ZONE.x && x < ZONE.x + ZONE.w && y > ZONE.y && y < ZONE.y + ZONE.h;
    const FLOOR = { x: 40, y: 100, w: 720, h: 290 };
    let people = [], incidents = [], uid = 0, t = 0, spawnIn = 2.2, paused = false, menu = null, over = false;
    let correct = 0, partial = 0, falseAlarms = 0, missed = 0, spawned = 0, quizAsked = 0, quizRight = 0, score = 0;
    const quizAt = [ctx.seconds * 0.33, ctx.seconds * 0.7];
    host.innerHTML = '<div class="act patrol"><div class="pt-scene"><svg class="pt-svg" viewBox="0 0 800 460" role="img" aria-label="Casino floor camera"></svg><div class="pt-cam"><span class="rec">REC</span> CAM 01 · MAIN FLOOR</div><div class="pt-menu" hidden></div><div class="pt-quiz" hidden></div></div>' +
      '<div class="pt-legend"><span>Report: unattended bags · spills · lost items · open fire door · guests without a badge in STAFF ONLY</span></div></div>';
    const sc = U.$(".pt-svg", host), scene = U.$(".pt-scene", host), menuEl = U.$(".pt-menu", host), quizEl = U.$(".pt-quiz", host);

    // Static floor
    let base = '<defs><pattern id="ptCarpet" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#2a1022"/><circle cx="20" cy="20" r="6" fill="none" stroke="#4a1a3a" stroke-width="2"/><circle cx="0" cy="0" r="4" fill="#3a1530"/><circle cx="40" cy="40" r="4" fill="#3a1530"/></pattern>' +
      '<pattern id="ptHatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#161a24"/><rect width="3" height="10" fill="#d4af37" opacity=".35"/></pattern></defs>' +
      '<rect width="800" height="460" fill="url(#ptCarpet)"/>' +
      '<rect x="' + ZONE.x + '" y="' + ZONE.y + '" width="' + ZONE.w + '" height="' + ZONE.h + '" fill="url(#ptHatch)" stroke="#d4af37" stroke-width="3" stroke-dasharray="10 6"/><text x="' + (ZONE.x + ZONE.w / 2) + '" y="' + (ZONE.y + 26) + '" class="pt-label" text-anchor="middle">STAFF ONLY</text>' +
      '<rect x="40" y="16" width="220" height="56" rx="10" class="pt-bar"/><text x="150" y="50" class="pt-label dim" text-anchor="middle">BAR</text>' +
      '<rect x="300" y="16" width="250" height="40" rx="6" class="pt-cage"/><text x="425" y="42" class="pt-label dim" text-anchor="middle">CASHIER</text>' +
      [[200, 250], [400, 280], [600, 250]].map(([x, y]) => '<path d="M' + (x - 60) + " " + y + "a60 46 0 0 0 120 0z" + '" class="pt-table"/><rect x="' + (x - 62) + '" y="' + (y - 6) + '" width="124" height="8" rx="3" class="pt-rail"/>').join("") +
      Array.from({ length: 9 }, (_, i) => '<rect x="' + (110 + i * 64) + '" y="412" width="40" height="38" rx="6" class="pt-slot"/><rect x="' + (116 + i * 64) + '" y="418" width="28" height="12" rx="2" class="pt-slot-screen"/>').join("") +
      '<rect x="0" y="200" width="12" height="70" class="pt-wall"/><text x="20" y="194" class="pt-exit">EXIT</text>';
    sc.innerHTML = base + '<g class="pt-door"></g><g class="pt-inc"></g><g class="pt-people"></g>';
    const doorG = U.$(".pt-door", sc), incG = U.$(".pt-inc", sc), peopleG = U.$(".pt-people", sc);
    let doorOpen = false;
    function paintDoor() {
      doorG.innerHTML = doorOpen ? '<rect x="0" y="200" width="12" height="70" fill="#0b0f16"/><path d="M12 200l44 16v54l-44 0z" class="pt-door-open"/>' : '<rect x="0" y="200" width="14" height="70" class="pt-door-shut"/>';
    }
    paintDoor();

    function randFloor(avoidZone) {
      for (let i = 0; i < 40; i++) {
        const x = FLOOR.x + U.random() * FLOOR.w, y = FLOOR.y + U.random() * FLOOR.h;
        if (avoidZone && inZone(x, y)) continue;
        return { x, y };
      }
      return { x: 300, y: 300 };
    }
    function randZone() { return { x: ZONE.x + 30 + U.random() * (ZONE.w - 60), y: ZONE.y + 50 + U.random() * (ZONE.h - 70) }; }
    function addPerson(kind, shirt) {
      const p = { id: ++uid, kind, shirt: shirt || (kind === "staff" ? ["staff", "#1c1f2a"] : U.pick(SHIRTS)), bag: kind === "guest" && U.random() < 0.25, speed: 34 + U.random() * 30, wait: U.random() * 2 };
      const s = kind === "staff" && U.random() < 0.4 ? randZone() : randFloor(true);
      p.x = s.x; p.y = s.y;
      const tgt = randFloor(true); p.tx = tgt.x; p.ty = tgt.y;
      const skin = U.pick(["#f1c8a5", "#d9a07b", "#a86f4c", "#7a4b2f", "#ffdfc4"]);
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "pt-p " + kind);
      g.innerHTML = '<ellipse cy="13" rx="11" ry="4" fill="rgba(0,0,0,.35)"/>' + (p.bag ? '<rect x="8" y="0" width="9" height="10" rx="2" fill="#7a5230"/>' : "") +
        '<path d="M-10 12v-8a10 10 0 0 1 20 0v8z" fill="' + p.shirt[1] + '"/>' +
        (kind === "staff" ? '<rect x="2" y="1" width="5" height="6" rx="1" fill="#d4af37"/>' : "") +
        '<circle cy="-10" r="7" fill="' + skin + '"/><path d="M-7 -12a7 7 0 0 1 14 0c-2-3-4-4-7-4s-5 1-7 4z" fill="' + U.pick(["#2b1a0e", "#6b4226", "#111", "#c9a36b", "#8a8a8a"]) + '"/>';
      peopleG.append(g);
      p.el = g;
      people.push(p);
      return p;
    }
    const nPeople = Math.min(13, 8 + d);
    for (let i = 0; i < nPeople; i++) addPerson(i < 2 + (d >= 3 ? 1 : 0) ? "staff" : "guest", i === 3 || i === 6 ? SHIRTS[0] : null);

    function spawnIncident() {
      const live = incidents.length;
      if (live >= 2 + Math.floor(d / 2)) return;
      const types = ["bag", "spill", "wallet", "bag", "spill"];
      if (!doorOpen) types.push("door");
      if (!incidents.some((i) => i.type === "intruder")) types.push("intruder", "intruder");
      const type = U.pick(types);
      const ttl = Math.max(6, 10.5 - d * 0.6);
      const inc = { id: ++uid, type, ttl, age: 0 };
      if (type === "door") { doorOpen = true; paintDoor(); inc.x = 30; inc.y = 235; }
      else if (type === "intruder") {
        const guests = people.filter((p) => p.kind === "guest" && !p.intruder);
        if (!guests.length) return;
        const p = U.pick(guests);
        p.intruder = inc; const z = randZone(); p.tx = z.x; p.ty = z.y; p.wait = 0; p.speed = 55;
        inc.person = p; inc.ttl += 3;
      } else {
        const pos = randFloor(true);
        inc.x = pos.x; inc.y = pos.y;
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("transform", "translate(" + pos.x + " " + pos.y + ")");
        g.setAttribute("class", "pt-obj " + type);
        g.innerHTML = type === "bag" ? '<rect x="-10" y="-8" width="20" height="16" rx="3" fill="#6b4a2a"/><path d="M-5 -8a5 5 0 0 1 10 0" stroke="#3b2a1a" stroke-width="2.5" fill="none"/><rect x="-10" y="-1" width="20" height="2" fill="#4a3220"/>'
          : type === "spill" ? '<path d="M-22 2c0-8 10-12 18-10 6-6 18-2 20 4 6 2 6 10-2 12-6 6-20 6-26 2-8 0-10-4-10-8z" fill="#6fc3ff" opacity=".55"/><ellipse cx="-4" cy="-2" rx="6" ry="2.4" fill="#fff" opacity=".5"/>'
            : '<rect x="-7" y="-5" width="14" height="10" rx="2" fill="#2c2c34"/><rect x="1" y="-2" width="6" height="4" rx="1" fill="#d4af37"/>';
        incG.append(g);
        inc.el = g;
      }
      incidents.push(inc);
      spawned++;
    }
    function clearIncident(inc) {
      incidents = incidents.filter((i) => i !== inc);
      if (inc.el) inc.el.remove();
      if (inc.type === "door") { doorOpen = false; paintDoor(); }
      if (inc.type === "intruder" && inc.person) { const p = inc.person; p.intruder = null; const s = randFloor(true); p.tx = s.x; p.ty = s.y; p.speed = 40; p.wait = 0.3; }
      if (menu && menu.inc === inc) closeMenu();
    }
    function incPos(inc) { return inc.person ? { x: inc.person.x, y: inc.person.y } : { x: inc.x, y: inc.y }; }
    const activeInc = (inc) => inc.type !== "intruder" || inZone(inc.person.x, inc.person.y);

    function svgPoint(e) {
      const pt = sc.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      const ctm = sc.getScreenCTM();
      return ctm ? pt.matrixTransform(ctm.inverse()) : { x: 0, y: 0 };
    }
    function closeMenu() { menu = null; menuEl.hidden = true; menuEl.innerHTML = ""; }
    function openMenu(inc, p) {
      const opts = U.shuffle(Object.keys(INCIDENTS).filter((k) => k !== inc.type)).slice(0, 2).concat(inc.type);
      menu = { inc };
      menuEl.innerHTML = "<b>File a report</b>" + U.shuffle(opts).map((k) => '<button type="button" data-rep="' + k + '">' + INCIDENTS[k].name + "</button>").join("") + '<button type="button" class="pt-cancel" data-rep="">Cancel</button>';
      menuEl.style.left = U.clamp((p.x / 800) * 100, 18, 82) + "%";
      menuEl.style.top = U.clamp((p.y / 460) * 100, 20, 70) + "%";
      menuEl.hidden = false;
      LC.Audio.play("radio");
    }
    sc.addEventListener("click", (e) => {
      if (paused || over) return;
      const p = svgPoint(e);
      // nearest live incident
      let best = null, bd = 34;
      incidents.forEach((inc) => {
        if (!activeInc(inc)) return;
        const q = incPos(inc);
        const dd = inc.type === "door" ? (p.x < 70 && p.y > 180 && p.y < 290 ? 0 : 99) : Math.hypot(q.x - p.x, q.y - p.y);
        if (dd < bd) { bd = dd; best = inc; }
      });
      if (best) { openMenu(best, p); return; }
      const person = people.find((q) => Math.hypot(q.x - p.x, q.y + 4 - p.y) < 20);
      if (person) {
        falseAlarms++; score -= 40;
        api.bad(person.kind === "staff" ? (inZone(person.x, person.y) ? "Staff with a badge belong there" : "That's a staff member") : person.bag ? "They're carrying their own bag" : "Nothing unusual about this guest");
        ring(p, "bad");
        hud();
      } else { LC.Audio.play("click"); ring(p, "none"); }
    });
    function ring(p, cls) {
      const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      c.setAttribute("cx", p.x); c.setAttribute("cy", p.y); c.setAttribute("r", 16);
      c.setAttribute("class", "pt-ring " + cls);
      sc.append(c);
      T.after(() => c.remove(), 600);
    }
    menuEl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-rep]");
      if (!b || !menu) return;
      const inc = menu.inc, rep = b.dataset.rep;
      closeMenu();
      if (!rep) return;
      if (!incidents.includes(inc)) { api.bad("Too late: it's already been dealt with"); return; }
      const pos = incPos(inc);
      if (rep === inc.type) { correct++; score += 100; api.good("Report filed: " + INCIDENTS[rep].name); api.points(100, scene); ring(pos, "good"); }
      else { partial++; score += 40; api.bad("Close: that was a " + INCIDENTS[inc.type].name.toLowerCase()); api.points(40, scene); ring(pos, "meh"); }
      clearIncident(inc);
      hud();
    });

    function askQuiz() {
      paused = true; closeMenu();
      quizAsked++;
      const qs = [
        { q: "How many guests are wearing <b>red</b>?", a: people.filter((p) => p.kind === "guest" && p.shirt[0] === "red").length },
        { q: "How many <b>staff members</b> (gold badge) can you see?", a: people.filter((p) => p.kind === "staff").length },
        { q: "How many people are inside the <b>STAFF ONLY</b> area?", a: people.filter((p) => inZone(p.x, p.y)).length },
        { q: "How many guests are <b>carrying a bag</b>?", a: people.filter((p) => p.bag).length },
      ];
      const pick = U.pick(qs.filter((x) => x.a > 0)) || qs[1];
      const opts = new Set([pick.a]);
      [pick.a - 1, pick.a + 1, pick.a + 2, pick.a - 2, pick.a + 3].forEach((n) => { if (opts.size < 4 && n >= 0) opts.add(n); });
      const list = Array.from(opts).sort((a, b) => a - b);
      quizEl.innerHTML = '<div class="pt-q-head">' + LC.UI.icon("target") + "Observation check</div><p>" + pick.q + "</p><div class='pt-q-opts'>" + list.map((n) => '<button type="button" data-a="' + n + '">' + n + "</button>").join("") + '</div><div class="pt-q-time"><i></i></div>';
      quizEl.hidden = false;
      LC.Audio.play("radio");
      const bar = U.$(".pt-q-time i", quizEl);
      requestAnimationFrame(() => { bar.style.transitionDuration = "8s"; bar.style.transform = "scaleX(0)"; });
      let answered = false;
      const finish = (n) => {
        if (answered) return; answered = true;
        if (n === pick.a) { quizRight++; score += 150; api.good("Sharp eyes! It was " + pick.a); api.points(150, quizEl); }
        else api.bad(n == null ? "Time's up: it was " + pick.a : "Not quite: it was " + pick.a);
        quizEl.hidden = true; paused = false; hud();
      };
      quizEl.onclick = (e) => { const b = e.target.closest("[data-a]"); if (b) finish(Number(b.dataset.a)); };
      T.after(() => finish(null), 8000);
    }
    function hud() { api.hud(correct + " reports · " + falseAlarms + " false alarms · " + missed + " missed"); }

    const lp = loop((dt) => {
      if (paused) return;
      t += dt;
      if (quizAt.length && t >= quizAt[0]) { quizAt.shift(); askQuiz(); return; }
      spawnIn -= dt;
      if (spawnIn <= 0) { spawnIncident(); spawnIn = Math.max(2.2, 4.6 - d * 0.35) * (0.8 + U.random() * 0.4); }
      for (const p of people) {
        if (p.wait > 0) { p.wait -= dt; }
        else {
          const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy);
          if (dist < 2) {
            p.wait = p.intruder ? 99 : 0.4 + U.random() * 1.8;
            const n = p.kind === "staff" && U.random() < 0.4 ? randZone() : randFloor(true);
            if (!p.intruder) { p.tx = n.x; p.ty = n.y; }
          } else { p.x += (dx / dist) * p.speed * dt; p.y += (dy / dist) * p.speed * dt; }
        }
        p.el.setAttribute("transform", "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")");
      }
      for (const inc of incidents.slice()) {
        if (!activeInc(inc)) continue;
        inc.age += dt;
        if (inc.el) inc.el.classList.toggle("old", inc.age > inc.ttl * 0.7);
        if (inc.age >= inc.ttl) {
          missed++; score -= 20;
          api.bad("Missed: " + INCIDENTS[inc.type].name.toLowerCase());
          clearIncident(inc);
          hud();
        }
      }
    });
    hud();
    return {
      stop() { over = true; lp.stop(); T.clear(); closeMenu(); },
      result() {
        const max = Math.max(300, (spawned * 100 + quizAsked * 150) * 0.75);
        const perf = U.clamp(score / max, 0, 1);
        return {
          perf, score: Math.max(0, score),
          lines: [["Correct reports", correct + (partial ? " (+" + partial + " partly right)" : "")], ["Observation checks", quizRight + " / " + quizAsked], ["False alarms", falseAlarms], ["Missed incidents", missed]],
          stats: { correct, partial, falseAlarms, missed, quizRight, quizAsked, score: Math.max(0, score) },
        };
      },
    };
  };

  G.ingSvg = ingSvg;
})(typeof window !== "undefined" ? window : globalThis);
