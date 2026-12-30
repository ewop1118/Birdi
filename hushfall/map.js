// A small map in the corner and the whole quay behind it. Both are drawn from
// the same walls people bump into, so what they show is what is there.
const atlas = (() => {
  const X0 = -8.5, Z0 = -26, W = 116, H = 67, K = 9;
  const streets = [["Harbour",65,1,1],["Net Row",77,1,1],["Night Market",89,1,1],["Canal",100,1,1],["Friday Street", 0, 8.2, 1], ["Market Street", 22, -9, 1], ["Third Street", 48, -3, 1], ["Quay Road", 11.2, 0, 0]];
  const spots = [["Ropewalk", 23, 36.8], ["Kiln Yard", 41, 36.8], ["Yew Park", 12.2, -21.2], ["Cathedral lane", 0.5, 33]];
  // The traffic arches face north. From that approach, east is on the left.
  for (const [text, x, ink] of [["ROPEWALK", 22, "#96e4c5"], ["KILN YARD  →", 47, "#ffc48a"]]) {
    const board = sign(city, [text], x, 5.6, 24.8, 4.6, .86, "#14232b", ink, 28);
    board.rotation.y = PI;
  }
  let mapped=-1, sheet = null, last = 0, open = false, was = "";
  const small = document.createElement("canvas"), box_ = document.createElement("button"), big = document.createElement("div");
  box_.id = "minimap";
  box_.hidden = true;
  box_.setAttribute("aria-label", "Open the map");
  small.width = small.height = 184;
  box_.append(small);
  document.getElementById("hud").append(box_);
  big.id = "atlas";
  big.hidden = true;
  const page = document.createElement("canvas"), side = document.createElement("div"), shut_ = document.createElement("button");
  shut_.textContent = "Close";
  side.className = "legend";
  const caseCard=document.createElement("section");
  caseCard.id="whistleCard";
  caseCard.hidden=true;
  let caseInput=null;
  function investigate(){
    if(!open || !whistle.available() || caseInput)return;
    page.hidden=side.hidden=true;
    caseCard.hidden=false;
    caseInput=whistle.openCase(caseCard,close);
  }
  big.append(page, side, shut_, caseCard);
  document.body.append(big);

  // Ground, roads, kerbs, buildings and what stands on the pavement.
  function draw() {
    mapped=eastQuay.open;
    sheet = document.createElement("canvas");
    sheet.width = W * K;
    sheet.height = H * K;
    const g = sheet.getContext("2d"), r = (x, z, w, d, c) => {
      g.fillStyle = c;
      g.fillRect((x - w / 2 - X0) * K, (z - d / 2 - Z0) * K, w * K, d * K);
    };
    g.fillStyle = "#0a1119";
    g.fillRect(0, 0, sheet.width, sheet.height);
    r(80,0,51,50,"#3b4650");r(77,0,5,50,"#252e37");r(104,0,3,50,"#15384c");r(65,-20,7,10,"#15384c");
    r(24, 0, 63, 50, "#3b4650");
    r(23.25, 32, 17.5, 14, "#424742");
    r(40.75, 32, 17.5, 14, "#50413c");
    r(0.5, 32, 5, 17, "#333d46");
    for (const [x, w] of [[0, 6.6], [22, 6.6], [48, 6.6]]) r(x, 0, w, 50, "#222c36");
    r(11, 0, 22, 4.8, "#222c36");
    r(13, -21, 14, 6, "#2f4139");
    // Kerb lines and crossings.
    for (const x of [-3.4, 3.4, 18.6, 25.4, 44.6, 51.4]) r(x, 0, 0.14, 50, "#5a656b");
    for (const [x, z] of [[0, 3.7], [22, 3.7], [22, -3.7], [48, 11.4]]) for (let i = -3; i <= 3; i++) r(x + i * 0.94, z, 0.5, 1.7, "#6c7474");
    // Lamplight, where there is any.
    for (const l of lamps) {
      const x = (l.x - X0) * K, z = (l.y - Z0) * K, glow = g.createRadialGradient(x, z, 0, x, z, 5.2 * K);
      glow.addColorStop?.(0, "#ffb86838");
      glow.addColorStop?.(1, "#ffb86800");
      g.fillStyle = glow;
      g.fillRect(x - 6 * K, z - 6 * K, 12 * K, 12 * K);
    }
    for (const w of walls) if (w.h > 4.99 && w.w > 0.4) {
      r(w.x, w.z, w.w * 2, w.d * 2, "#0f1820");
      r(w.x, w.z, w.w * 2 - 0.36, w.d * 2 - 0.36, "#1a2530");
    }
    for (const w of walls) if (w.h <= 4 && w.w * w.d > 0.05) r(w.x, w.z, Math.max(0.5, w.w * 1.8), Math.max(0.5, w.d * 1.8), "#59626a");
    for (const o of cityDoors) r(o.x + o.s * 0.1, o.z, 0.5, 1.4, "#8a7450");
    g.font = "600 16px " + typefaces.ui;
    g.textAlign = "center";
    g.fillStyle = "#a9b3b1";
    for (const [name, x, z, up] of streets) {
      g.save();
      g.translate((x - X0) * K, (z - Z0) * K);
      if (up) g.rotate(-PI / 2);
      g.fillText(name, 0, 5);
      g.restore();
    }
    for (const [name, x, z] of spots) {
      g.save();
      g.translate((x - X0) * K, (z - Z0) * K);
      if (x < 2) g.rotate(-PI / 2);
      g.fillText(name, 0, 5);
      g.restore();
    }
    if(mapped>=0 && mapped<4){
      g.fillStyle="#091220b5";
      g.fillRect((59+12*mapped-X0)*K,0,W*K,H*K);
    }
  }
  const book = () => story || saveData;
  const outside = () => city.visible && !cathedral.active && (mode === "play" || (mode === "story" && !indoors() && !bench && !["echo", "vigil", "wood"].includes(story.room)));
  const tone = { late: "#ffc65c", thrift: "#ff9cc0", hair: "#ffdf8c", pawn: "#c9d06a", tailor: "#d8b6ff", pets: "#8fe0a8" };
  // The one everybody can find: it has a paw over the door.
  const known = (k) => k === "pets" || book().found?.[k];
  // What the person holding the map would know. Nothing it shows is a guess.
  function marks_() {
    const list = [{ x: home.x, z: home.z, kind: "home", name: "Home", c: "#ffdca6" }];
    if (mode === "story" ? story.ch < 3 || story.ch === 4.5 : true) list.push({ x: 54.4, z: -21, kind: "work", name: jobIndex() ? jobs[jobIndex()].clock : "The bar · work", c: "#f0a860" });
    for (const [k, o] of Object.entries(storefronts)) if (known(k)) list.push({ x: o.door.x, z: o.door.z, kind: k === "pets" ? "paw" : "shop", name: o.name, c: tone[k], letter: o.name.replace("The ", "")[0] });
    const lead=whistle.target();
    if(lead)list.push(lead);
    const seen = (a) => dist(a, p) < 15 && clear(p, a, 0.01, 1.7);
    if (mode === "story") {
      for (const a of strollers) if (a.on && a.model.root.visible && a.state !== "inside" && isMet(a) && seen(a)) list.push({ x: a.x, z: a.z, kind: "friend", name: firstName(a.who.name), c: "#8fd2c4" });
      for (const o of current_()) if ((!o.extra || o.big) && !o.quiet) list.push({ x: o.x, z: o.z, kind: "goal", name: o.label, c: "#ffd68a" });
    } else {
      // On a hunt it marks only who you can see. Not who is alone, and not who is worth it.
      for (const a of people) if (!a.dead && !a.gone && !a.hidden && a.model.root.visible && seen(a)) list.push({ x: a.x, z: a.z, kind: "someone", c: "#aeb9bd" });
      if (hunter && seen(hunter)) list.push({ x: hunter.x, z: hunter.z, kind: "patrol", name: "Hunter", c: "#ff6d5c" });
      if (blood >= S.goal) list.push({ x: home.x, z: home.z, kind: "goal", name: "Home before dawn", c: "#ffd68a" });
    }
    return list;
  }
  function current_() {
    try {
      return cab ? cabGoals()[0] : objectives()[0];
    } catch (e) {
      return [];
    }
  }
  // Only route to public, fixed places. Never track a moving person through
  // a wall. The case follows the current clue, including a paid delivery.
  let pin = null, course = [], origin = null, network = null, metres = 0;
  let homeOffered = false;
  function reset() {
    homeOffered = false;
    setPin(null);
    close();
  }
  function track(place) {
    setPin(place);
    close();
    whistle.follow(place?.kind === "case");
  }
  function setPin(place) {
    pin = place;
    course = [];
    origin = null;
    metres = 0;
    last = -Infinity;
  }
  function updateCourse() {
    if (cab) { if (pin) setPin(null); return; }
    if (!pin && book().whistle?.follow) {
      const next = whistle.target();
      if (next) setPin(next);
    }
    // Offer the way out once. Never replace a chosen destination or put
    // the line back after a player deliberately clears it.
    if (!story && blood >= S.goal && !homeOffered) {
      homeOffered = true;
      if (!pin) setPin({...home,name:"Home",kind:"home"});
    }
    if (!pin) return;
    if (pin.kind === "case") {
      const next = whistle.target();
      if (!next) { setPin(null); return; }
      if (next.x !== pin.x || next.z !== pin.z) origin = null;
      pin = next;
    }
    // Use the actual foot graph. Reuse a route while the next turn is clear.
    if (network === nodes && origin && !course.length && dist(p,origin)<.3) return;
    if (!course.length || network !== nodes || !origin || dist(p,origin)>4 ||
        (course.length && !clear(p,course[0],.32))) {
      course = route(p,pin);
      origin = {x:p.x,z:p.z};
      network = nodes;
    }
    while (course.length > 1 && clear(p,course[1],.32)) course.shift();
    let from = p;
    metres = 0;
    for (const turn of course) {
      metres += dist(from,turn);
      from = turn;
    }
  }
  function trail(g,x,z,k,width) {
    if (!course.length) return;
    g.save();
    g.lineJoin = g.lineCap = "round";
    g.beginPath();
    g.moveTo(x,z);
    for (const v of course) g.lineTo(x+(v.x-p.x)*k,z+(v.z-p.z)*k);
    g.strokeStyle = "#06151d";
    g.lineWidth = width*1.9;
    g.stroke();
    g.strokeStyle = "#78f4dd";
    g.lineWidth = width;
    g.stroke();
    const dx=x+(pin.x-p.x)*k, dy=z+(pin.z-p.z)*k;
    g.beginPath();
    g.arc(dx,dy,width*3.3,0,2*PI);
    g.stroke();
    g.restore();
  }
  const distanceText = () => !course.length ? "No route" : metres<1.6 ?
    (pin.kind==="case" ? "Inspect" : "Here") : Math.ceil(metres)+" m";
  function routeButton(place,icon) {
    const button = document.createElement("button");
    button.className = "mapRoute";
    if (icon) button.append(icon);
    button.append("↗ " + place.name);
    button.setAttribute("aria-label","Route to "+place.name);
    button.onclick = () => track(place);
    side.append(button);
  }
  // The same symbols at either size.
  function symbol(g, m, x, y, s) {
    g.save();
    g.translate(x, y);
    if (m.kind === "paw") {
      g.fillStyle = "#0a1119";
      g.beginPath();
      g.arc(0, 0, s * 1.3, 0, 7);
      g.fill();
      g.fillStyle = m.c;
      paw(g, 0, 0, s);
      g.restore();
      return;
    }
    g.fillStyle = m.c;
    g.strokeStyle = "#0a1119";
    g.lineWidth = s * 0.22;
    g.beginPath();
    if (m.kind === "case") {
      g.rect(-s,-s*.7,2*s,1.4*s);
      g.moveTo(-s,-s*.7);
      g.lineTo(0,s*.1);
      g.lineTo(s,-s*.7);
    } else if (m.kind === "home") {
      g.moveTo(0, -s);
      g.lineTo(s, -s * 0.05);
      g.lineTo(s * 0.68, -s * 0.05);
      g.lineTo(s * 0.68, s * 0.85);
      g.lineTo(-s * 0.68, s * 0.85);
      g.lineTo(-s * 0.68, -s * 0.05);
      g.lineTo(-s, -s * 0.05);
    } else if (m.kind === "work") g.rect(-s * 0.8, -s * 0.55, s * 1.6, s * 1.25);
    else if (m.kind === "goal") {
      g.moveTo(0, -s * 1.1);
      g.lineTo(s * 0.8, 0);
      g.lineTo(0, s * 1.1);
      g.lineTo(-s * 0.8, 0);
    } else if (m.kind === "patrol") {
      g.moveTo(0, s);
      g.lineTo(-s, -s * 0.8);
      g.lineTo(s, -s * 0.8);
    } else if (m.kind === "shop") g.rect(-s * 0.78, -s * 0.78, s * 1.56, s * 1.56);
    else g.arc(0, 0, s * 0.55, 0, 7);
    g.closePath();
    g.stroke();
    g.fill();
    if (m.kind === "work") {
      g.fillRect(-s * 0.35, -s * 0.9, s * 0.7, s * 0.4);
    }
    if (m.letter && s > 6) {
      g.fillStyle = "#0a1119";
      g.font = "600 " + Math.round(s * 1.25) + "px " + typefaces.ui;
      g.textAlign = "center";
      g.fillText(m.letter, 0, s * 0.44);
    }
    g.restore();
  }
  // The name itself, on a dark strip, kept inside the edge of the map.
  function tag(g, m, x, y, px, wide = Infinity) {
    g.font = "600 " + px + "px " + typefaces.ui;
    g.textAlign = "center";
    const half = g.measureText(m.name).width / 2 + 4;
    x = clamp(x, half + 2, wide - half - 2);
    g.fillStyle = "#0a1119dd";
    g.fillRect(x - half, y - px * 0.72, half * 2, px * 1.08);
    g.fillStyle = m.c;
    g.fillText(m.name, x, y + px * 0.18);
  }
  function you(g, x, y, s) {
    g.save();
    g.translate(x, y);
    g.rotate(cab ? cab.dir : p.dir);
    g.fillStyle = "#fff6e0";
    g.strokeStyle = "#0a1119";
    g.lineWidth = s * 0.3;
    g.beginPath();
    g.moveTo(0, -s * 1.2);
    g.lineTo(s * 0.82, s);
    g.lineTo(0, s * 0.5);
    g.lineTo(-s * 0.82, s);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
  }
  function ui() {
    // Shops go on the map once you have walked past the window.
    if (outside() && mode === "story") for (const [k, o] of Object.entries(storefronts)) if (!story.found?.[k] && dist(o.door, p) < 8 && clear(p, o.door, 0.01, 1.6)) (story.found ??= {})[k] = true;
    const on = outside() && !open;
    hide(box_, !on);
    document.body.classList.toggle("mapped", on);
    if (!on || !typefaces.loaded) return;
    const now = performance.now();
    if (now - last < 90) return;
    last = now;
    if (!sheet || mapped!==eastQuay.open) draw();
    const g = small.getContext("2d"), size = 184, z = 5.4, cx = p.x, cz = p.z;
    g.fillStyle = "#0a1119";
    g.fillRect(0, 0, size, size);
    const half = size / 2 / z;
    g.drawImage(sheet, (cx - half - X0) * K, (cz - half - Z0) * K, half * 2 * K, half * 2 * K, 0, 0, size, size);
    updateCourse();
    trail(g,size/2,size/2,z,4);
    for (const m of marks_()) {
      let x = size / 2 + (m.x - cx) * z, y = size / 2 + (m.z - cz) * z;
      const off = x < 12 || y < 12 || x > size - 12 || y > size - 12;
      if (off && !["goal", "home", "work"].includes(m.kind) && (!pin || m.name !== pin.name)) continue;
      if (off) {
        const k = Math.min(...[[x, size], [y, size]].map(([v, s]) => (s / 2 - 13) / Math.max(1, Math.abs(v - s / 2))));
        x = size / 2 + (x - size / 2) * k;
        y = size / 2 + (y - size / 2) * k;
      }
      symbol(g, m, x, y, off ? 7 : m.kind === "friend" || m.kind === "someone" ? 8 : 9);
      if (m.kind === "case" && mode==="play" && whistle.near(m))
        tag(g,{...m,name:"Open map"},x,y-23,18,size);
      if (m.kind === "paw") tag(g, m, x, y + 24, 17, size);
    }
    you(g, size / 2, size / 2, 9);
    if (pin) tag(g,{name:distanceText(),c:"#9dffee"},size/2,size-13,20,size);
  }
  function show_(inspect=false) {
    if (!typefaces.loaded) return typefaces.ready.then(()=>show_(inspect));
    if (open || !outside() || feedScenes.active || (mode === "story" && storyLocked())) return;
    // Opening the sheet clears held controls. Never steal a Feed release,
    // a lock turn or a climb in progress from either keyboard or touch.
    if (mode === "play" && (victim || leap || refuge.lock || predator.moving || predator.clinging)) return;
    open = true;
    was = mode;
    resetInput();
    if (mode === "play") mode = "map";
    if (!sheet || mapped!==eastQuay.open) draw();
    big.hidden = false;
    const list = was === "play" ? withMode("play", marks_) : marks_();
    // Fit the page to the screen without squashing the town.
    const room_ = { w: innerWidth * 0.62, h: innerHeight - 24 }, k = Math.min(room_.w / W, room_.h / H), dpr = Math.min(2, window.devicePixelRatio || 1);
    page.width = W * k * dpr;
    page.height = H * k * dpr;
    page.style.width = W * k + "px";
    page.style.height = H * k + "px";
    const g = page.getContext("2d"), s = k * dpr;
    g.drawImage(sheet, 0, 0, page.width, page.height);
    updateCourse();
    trail(g,(p.x-X0)*s,(p.z-Z0)*s,s,2.2*dpr);
    for (const m of list) {
      symbol(g, m, (m.x - X0) * s, (m.z - Z0) * s, (m.kind === "friend" || m.kind === "someone" ? 6 : 7.5) * dpr);
      if (m.kind === "paw") tag(g, m, (m.x - X0) * s, (m.z - Z0) * s - 14 * dpr, 12 * dpr, page.width);
    }
    you(g, (p.x - X0) * s, (p.z - Z0) * s, 7 * dpr);
    side.replaceChildren();
    const title = document.createElement("b"), under = document.createElement("i");
    title.textContent = "Bracken Quay";
    const at = quarters.find((q) => q.near(p)), names = ["Friday Street", "Market Street", "Third Street"];
    under.textContent = "I’m " + (p.x>=59 ? "near "+streets[Math.min(3,Math.floor((p.x-59)/12))][0] : p.z > 25 ? (p.x < 14 ? "in Cathedral lane" : p.x < 32 ? "on the Ropewalk" : "in Kiln Yard") : at ? "near " + names[quarters.indexOf(at)] : "between streets");
    side.append(title, under);
    side.scrollTop=0;
    if(whistle.available()){
      const btn=document.createElement("button"), lead=whistle.target();
      btn.textContent=(lead && whistle.near(lead) ? "Inspect" : "Third whistle")+" · J";
      btn.onclick=investigate;
      side.append(btn);
    }
    if (pin) {
      const stop = document.createElement("button");
      stop.textContent = "Clear route · "+pin.name+" · "+distanceText();
      stop.onclick = () => track(null);
      side.append(stop);
    }
    if (!cab) {
      const caption = document.createElement("i");
      caption.textContent = "Choose a walking route";
      side.append(caption);
    }
    const shown = new Set();
    const lines = [...list.filter(m=>m.kind==="case"),
      ...list.filter(m=>m.name && m.kind!=="case"), {kind:"you",name:"Me"}];
    for (const m of lines) {
      if (shown.has(m.name) || (m.kind === "goal" && list.some((o) => o !== m && o.kind !== "goal" && dist(o, m) < 1.5))) continue;
      shown.add(m.name);
      const row = document.createElement("span"), key = document.createElement("canvas");
      key.width = key.height = 40;
      const q = key.getContext("2d");
      if (m.kind === "you") {
        q.save();
        q.translate(20, 22);
        q.fillStyle = "#fff6e0";
        q.beginPath();
        q.moveTo(0, -14);
        q.lineTo(9, 11);
        q.lineTo(0, 6);
        q.lineTo(-9, 11);
        q.fill();
        q.restore();
      } else symbol(q, m, 20, 20, 12);
      if (!cab && ["case","home","work","paw","shop"].includes(m.kind)) routeButton(m,key);
      else {
        row.append(key, m.name);
        side.append(row);
      }
    }
    if (!cab) for (const [name,x,z] of spots) routeButton({name,x,z,kind:"district"});
    const missing = Object.keys(storefronts).filter((x) => !known(x)).length;
    if (missing && was === "story") {
      const hint = document.createElement("i");
      hint.textContent = missing === Object.keys(storefronts).length - 1 ? "I don’t know the shops yet." : "There are streets I haven’t looked down.";
      side.append(hint);
    }
    if(inspect===true)investigate();
  }
  function withMode(m, f) {
    const old = mode;
    mode = m;
    const v = f();
    mode = old;
    return v;
  }
  function close() {
    if (!open) return;
    open = false;
    big.hidden = true;
    caseInput=null;
    caseCard.hidden=true;
    caseCard.replaceChildren();
    page.hidden=side.hidden=false;
    if (mode === "map") mode = was;
    resetInput();
  }
  box_.onclick = show_;
  shut_.onclick = close;
  page.onclick = close;
  addEventListener("keydown", (e) => {
    if (e.repeat || e.target?.tagName === "INPUT") return;
    if (open && !caseInput && !cab && ["KeyR","KeyH","KeyX"].includes(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code==="KeyX") track(null);
      else if (e.code==="KeyH") track({...home,name:"Home",kind:"home"});
      else { const lead=whistle.target(); if (lead) track(lead); }
      return;
    }
    if(open && (e.code==="KeyJ" || (caseInput && /^Digit[1-4]$/.test(e.code)))){
      e.preventDefault();
      e.stopImmediatePropagation();
      if(e.code==="KeyJ")investigate();
      else caseInput(Number(e.code.slice(-1))-1);
      return;
    }
    if (e.code === "KeyN") {
      if (open || outside()) {
        e.stopImmediatePropagation?.();
        open ? close() : show_();
      }
    }
    else if (open && e.code === "Escape") {
      e.stopImmediatePropagation?.();
      close();
    } else if (e.code === "KeyB" && mode === "story" && !purse.hidden && !storyLocked()) openBag();
  }, true);
  return { ui, show: show_, close, track, reset, marks: marks_, get open() { return open; } };
})();
