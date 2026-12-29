// Teaching the work. Every bench describes its current step with guide():
//   say    one plain instruction           from  the thing to touch
//   to     where it goes                   do    tap, drag, hold, rub, circle, chop, sweep or release
//   rule   the same step without the answer, for work that asks you to judge
//   key    which skill this is, so the hand stops once you have it
//   done, total   how far along you are
// This file turns that into words, a pointing hand, two frames and a list.
const coach = (() => {
  const layer = document.createElement("div");
  layer.id = "coach";
  layer.hidden = true;
  const el = (tag, id, parent = layer) => {
    const e = document.createElement(tag);
    e.id = id;
    parent.append(e);
    return e;
  };
  const brief = el("div", "brief"), title = el("small", "briefName", brief), words = el("b", "say", brief), more = el("p", "more", brief);
  const tally = el("div", "tally", brief), count = el("span", "tallyText", tally), track = el("i", "tallyTrack", tally), fill = el("u", "tallyFill", track);
  brief.setAttribute("aria-live", "polite");
  const ask = el("button", "askStep"), skip = el("button", "skipChore");
  ask.textContent = "?";
  ask.setAttribute("aria-label", "Show me this step again");
  const hand = el("div", "hand"), press = el("s", "press", hand);
  hand.hidden = true;
  // A blocky pointing hand, cut from the same cloth as the compass arrow.
  const art = ["....##........", "...#oo#.......", "...#oo#.......", "...#oo#.......", "...#oo###.....", "...#oo#oo##...", "...#oo#oo#o#..", ".###oo#oo#o##.", "#oo#oooooo#o#.", "#ooooooooooo#.", ".#oooooooooo#.", "..#ooooooooo#.", "...#oooooooo#.", "....#oooooo#..", "....#oooooo#..", "....########.."];
  const run = (c) => art.map((r, y) => [...r].map((q, x) => (q === c ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("");
  const glove = document.createElement("span");
  glove.innerHTML = `<svg viewBox="0 0 14 16" width="52" height="60" shape-rendering="crispEdges" aria-hidden="true"><path fill="#141c26" d="${run("#")}"/><path fill="#fbeed2" d="${run("o")}"/></svg>`;
  hand.append(glove);
  const card = el("div", "doneCard"), cardTitle = el("b", "doneTitle", card), cardLine = el("span", "doneLine", card);
  card.hidden = true;
  const list = document.createElement("div");
  list.id = "shiftList";
  list.hidden = true;
  const listTitle = document.createElement("small"), listRows = document.createElement("ol");
  list.append(listTitle, listRows);
  const veil = document.createElement("div");
  veil.id = "workVeil";
  document.getElementById("storyLayer").append(list, layer, veil);

  const REST = 4;
  let on = null, now = null, known = new Set(), idle = 0, shown = 0, asked = 0, slipText = "", slipEnd = 0, clock = 0, look = 0, sure = 0, frames = null, toned = "";
  const v = new T.Vector3(), a = new T.Vector2(), b = new T.Vector2(), at = new T.Vector2();

  // o: name, how, first, timed, skip(). Nothing else needs to know the chore.
  function begin(o) {
    on = { ...o, bench };
    now = null;
    known = new Set();
    idle = shown = asked = slipEnd = clock = look = sure = 0;
    toned = "";
    frames = [0xf6c877, 0x86e5ae].map((c) => {
      const g = new T.Group();
      for (const x of [-1, 1]) for (const y of [-1, 1]) {
        prop(g, "block", x * 0.86, y, 0, 0.36, 0.09, 0.05, c);
        prop(g, "block", x, y * 0.86, 0, 0.09, 0.36, 0.05, c);
      }
      g.scale.setScalar(1e-4);
      benchGroup.add(g);
      return g;
    });
    layer.hidden = false;
    card.hidden = true;
    brief.hidden = false;
    show(title, "text", o.name);
    title.hidden = false;
    layer.classList.toggle("order", !o.skip);
    ask.hidden = false;
    skip.hidden = !o.skip;
    show(skip, "text", o.first ? "Skip" : "Skip · −£1");
    veil.className = "";
    veil.style.transition = "none";
    veil.style.opacity = 1;
    void veil.offsetWidth;
    veil.style.transition = "";
    veil.style.opacity = 0;
    read();
  }
  // An order for a customer: the same teaching, without a clock or a skip.
  function order(key, name) {
    const learned = (story.choreBook ??= { learned: {}, last: {}, bags: {} }).learned;
    bench.order = name;
    bench.hint = () => bench.guide().say;
    begin({ name, first: !learned[key] });
    title.hidden = true;
    return () => (learned[key] = true);
  }
  function end() {
    if (!on) return;
    on = now = frames = null;
    layer.hidden = hand.hidden = true;
    veil.style.opacity = 0;
  }
  // Ask the bench what comes next, ten times a second at most.
  function read() {
    const g = on.bench.guide?.();
    if (!g) return;
    if (now && ((g.key || g.do) !== (now.key || now.do) || (g.done || 0) > (now.done || 0) || g.say !== now.say)) {
      // Moving on means they had it.
      if ((g.done || 0) > (now.done || 0) || (g.key || g.do) !== (now.key || now.do)) known.add(now.key || now.do);
      shown = 0;
      idle = 0;
      asked = 0;
    }
    now = g;
  }
  const answering = () => !now?.rule || (on.first && !known.has(now.key || now.do)) || idle > REST || asked > 0 || clock < slipEnd;
  function slip(text) {
    slipText = text;
    slipEnd = clock + 2.4;
    brief.classList.remove("slip");
    void brief.offsetWidth;
  }
  const touched = () => { idle = asked = 0; };
  function done(head, line, good) {
    hand.hidden = true;
    brief.hidden = true;
    ask.hidden = skip.hidden = true;
    show(cardTitle, "text", head);
    show(cardLine, "text", line);
    card.className = good ? "good" : "";
    card.hidden = false;
    for (const g of frames) g.scale.setScalar(1e-4);
    tone(null);
  }
  const leaving = () => { veil.style.opacity = 1; };

  // ------------------------------------------------------------ Highlights
  function tone(keep) {
    const key = keep ? keep.map((it) => on.bench.items.indexOf(it)).join() + "/" + on.bench.items.length : "";
    if (key === toned) return;
    toned = key;
    for (const it of on.bench.items) {
      const k = !keep || keep.includes(it) ? 1 : 0.5;
      it.g.traverse((m) => {
        if (!m.isMesh) return;
        if (m.userData.part) m.userData.tone = k;
        else {
          m.userData.plain ??= m.material.color.clone();
          m.material.color.copy(m.userData.plain).multiplyScalar(k);
        }
      });
    }
  }
  const place = (o, out) => out.set(o.x, o.y + (o.mid || 0));
  function frame(g, o, r, beat) {
    if (!o) return g.scale.setScalar(1e-4);
    const s = 1.06 + 0.06 * beat;
    g.position.set(o.x, o.y + (o.mid || 0), on.bench.z + (o.lift || 0) + (on.bench.chore ? 0.12 : on.bench.z < 0 ? 0.13 : 0.03));
    g.scale.set((o.w || r) * s, (o.h || r) * s, 1);
  }

  // ------------------------------------------------------------- The hand
  function screen(x, y, out) {
    v.set(x, y, on.bench.z + (on.bench.chore ? 0.15 : 0.05));
    benchGroup.localToWorld(v).project(cam);
    return out.set((v.x + 1) * 0.5 * innerWidth, (1 - v.y) * 0.5 * innerHeight);
  }
  const mix = (k) => at.copy(a).lerp(b, smooth(k));
  function mime(dt) {
    const g = now, key = g.key || g.do;
    const wanted = g.do && g.do !== "release" && g.from && answering() && !on.bench.held && clock >= slipEnd - 1.4 &&
      (asked > 0 || idle > REST || (on.first && !known.has(key) && idle > 0.5));
    if (!wanted) {
      shown = 0;
      if (!hand.hidden) hand.hidden = true;
      return;
    }
    const long = { tap: 1.7, drag: 2.5, hold: 3, rub: 3.4, circle: 3.4, chop: 2.8, sweep: 3.2 }[g.do] || 2.5;
    shown += dt / long;
    if (shown >= 1) {
      shown -= 1;
      if (asked > 0) asked--;
    }
    const t = shown;
    place(g.from, at);
    screen(at.x, at.y, a);
    if (g.to) {
      place(g.to, at);
      screen(at.x, at.y, b);
    } else b.copy(a);
    let down = t > 0.16 && t < 0.86;
    const wide = 0.2 * innerHeight * 0.36;
    if (g.do === "tap") {
      down = (t > 0.3 && t < 0.42) || (t > 0.58 && t < 0.7);
      at.copy(a);
    } else if (g.do === "drag") {
      mix((t - 0.22) / 0.5);
      down = t > 0.16 && t < 0.76;
    } else if (g.do === "hold") mix((t - 0.2) / 0.25);
    else if (g.do === "chop") {
      // Over the mark first, then straight down through it.
      const high = innerHeight * 0.17;
      if (t < 0.55) {
        b.y -= high;
        mix((t - 0.2) / 0.3);
      } else at.set(b.x, b.y - high * (1 - smooth((t - 0.6) / 0.14)));
    } else if (g.do === "sweep") {
      const k = 0.5 - 0.5 * cos(clamp((t - 0.18) / 0.66) * PI * 3);
      at.copy(a).lerp(b, k);
    } else {
      mix((t - 0.18) / 0.2);
      const k = clamp((t - 0.38) / 0.46);
      if (k > 0 && g.do === "rub") at[g.axis === "y" ? "y" : "x"] += wide * sin(k * PI * 6);
      if (k > 0 && g.do === "circle") {
        at.x += wide * sin(k * PI * 4) * 1.15;
        at.y -= wide * (cos(k * PI * 4) - (1 - smooth(k * 8)));
      }
    }
    hand.hidden = false;
    hand.style.opacity = Math.min(1, t * 9, (1 - t) * 9).toFixed(2);
    hand.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px)`;
    glove.style.transform = down ? "translate(0,0)" : "translate(5px,9px)";
    press.style.opacity = down ? 1 : 0;
  }

  function draw(dt) {
    ledger(dt);
    if (!on) return;
    if (on.bench !== bench) return end();
    if (bench.over !== undefined) return;
    clock += dt;
    if (!bench.held) idle += dt;
    if (sure && clock > sure) {
      sure = 0;
      show(skip, "text", on.first ? "Skip" : "Skip · −£1");
    }
    if ((look -= dt) <= 0) {
      look = 0.1;
      read();
    }
    if (!now) return;
    const slipping = clock < slipEnd, tell = answering(), beat = 0.5 + 0.5 * sin(clock * 5);
    show(words, "text", slipping ? slipText : tell ? now.say : now.rule);
    brief.classList.toggle("slip", slipping);
    show(more, "text", asked > 0 && !slipping ? now.more || on.how || "" : "");
    hide(more, !(asked > 0 && !slipping && (now.more || on.how)));
    hide(tally, !now.total);
    if (now.total) {
      show(count, "text", (now.done || 0) + " of " + now.total + " done");
      show(fill, "width", Math.round((100 * (now.done || 0)) / now.total) + "%");
    }
    const held = bench.held?.it, item_ = now.from?.g ? now.from : null;
    const spare = held && item_ && (held === item_ || held.name === item_.name || item_.spawn);
    frame(frames[0], tell && now.from && !spare ? now.from : null, (now.from?.r || 0.2) * 1.02, beat);
    frame(frames[1], tell && now.to ? now.to : null, now.to?.r || 0.24, 1 - beat);
    tone(tell && item_ ? [item_, held, now.to?.g ? now.to : null, ...(now.also || [])] : null);
    mime(dt);
  }
  ask.onclick = () => {
    if (!on) return;
    asked = 2;
    shown = 0;
    slipEnd = 0;
    sound.tone(420, 520, 0.08, 0.05);
  };
  skip.onclick = () => {
    if (!on?.skip || bench?.over !== undefined) return;
    if (!sure) {
      sure = clock + 3;
      show(skip, "text", on.first ? "Skip it? Tap again" : "Lose £1? Tap again");
      return;
    }
    on.skip();
  };

  // --------------------------------------------- The shift, and each order
  // The same card lists tonight's jobs, or the steps of the order in hand.
  let wait = 0, drawn = "", arrow = null, corner = null;
  function rows() {
    if (bench) return bench.chore || !bench.steps ? null : { head: bench.order, rows: bench.steps() };
    if (!story || !["bar", "shift"].includes(story.room) || biting()) return null;
    const duties = chores.list(), served = story.served, n = served.filter(Boolean).length, j = jobIndex(), out = [];
    const name = (i) => locals[who(i)].name, street = streetJob(), away = story.room === "shift";
    const person = (i) => j === 0 ? "Serve " + name(i) : j === 3 ? "Cut for " + name(i) : j === 1 ? "Drive " + name(i) : (j === 2 ? "Letter for no. " : "Lock check, no. ") + doorsteps[i].no;
    const order = [0, 1, 2, 3].sort((x, y) => !!served[y] - !!served[x]);
    for (let k = 0; k <= 4; k++) {
      for (const d of duties) if (Math.min(4, d.at) === k) out.push({ text: d.label, done: d.done });
      if (street && k === 0) out.push({ text: ["", "Get the cab keys", "Get the mail bag", "", "Get torch and keys"][j], done: away || n > 0 || shiftDone() });
      if (k < 4) out.push({ text: person(order[k]), done: !!served[order[k]], label: away && j !== 1 ? doorsteps[order[k]].no + " " + doorsteps[order[k]].street : name(order[k]) });
      if (street && k === 3) out.push({ text: ["", "Return the cab", "Return the bag", "", "Sign off at the desk"][j], done: !away && n === 4 });
    }
    out.push({ text: "Clock out", done: false });
    return { head: jobs[j].name + "\n" + out.filter((r) => r.done).length + " of " + out.length + " done", rows: out, walk: true };
  }
  function ledger(dt) {
    if ((wait -= dt) > 0) return point();
    wait = 0.2;
    const o = rows();
    hide(list, !o);
    if (!o || bench) corner = null;
    if (!o) return;
    // Inside, the left is free. Outside, that is where the map goes.
    list.classList.toggle("left", !bench && story.room === "bar");
    // Customers can be seen in any order, so follow whoever is closest.
    const close = o.walk && current ? o.rows.findIndex((r) => !r.done && r.label === current.label) : -1;
    const next = close < 0 ? o.rows.findIndex((r) => !r.done) : close, sign_ = next + o.head + "|" + o.rows.map((r) => (r.done ? "x" : "") + r.text).join("|");
    if (sign_ !== drawn) {
      drawn = sign_;
      listTitle.textContent = o.head;
      arrow = null;
      listRows.replaceChildren(...o.rows.map((r, i) => {
        const li = document.createElement("li"), mark = document.createElement("i"), text = document.createElement("span");
        li.className = r.done ? "done" : i === next ? "next" : "";
        mark.textContent = r.done ? "✓" : i === next ? "›" : "";
        text.textContent = r.text;
        li.append(mark, text);
        if (i === next && o.walk) {
          arrow = document.createElement("em");
          arrow.way = document.createElement("s");
          arrow.far = document.createElement("span");
          arrow.way.textContent = "➤";
          arrow.append(arrow.way, arrow.far);
          li.append(arrow);
        }
        return li;
      }));
    }
    if (!bench) corner = list.getBoundingClientRect();
    point();
  }
  // Which way to walk, and how far.
  function point() {
    if (!arrow || list.hidden || bench) return;
    const goal_ = cab ? cabTarget() : current;
    hide(arrow, !goal_);
    if (!goal_) return;
    const me = cab || p, d = dist(me, goal_);
    show(arrow.way, "transform", "rotate(" + Math.round((delta(angle(me, goal_), cab ? cab.dir : p.yaw) * 180) / PI / 6) * 6 + "deg)");
    show(arrow.far, "text", !cab && d <= (goal_.r || 1) ? "Here" : Math.ceil(d) + " m");
  }
  return { get corner() { return mode === "story" && !list.hidden ? corner : null; }, begin, order, end, draw, slip, touched, done, leaving,
    get guide() { return now; }, get teaching() { return !hand.hidden; }, parts: { words, ask, skip }, get answering() { return !!on && answering(); }, get list() { return rows(); } };
})();
