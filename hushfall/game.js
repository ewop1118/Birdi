const $ = (id) => document.getElementById(id),
  keys = {},
  stick = { x: 0, z: 0 };
let homeWaypoint = home,
  repath = 0;
let mode = "title",
  elapsed = 0,
  muted = false,
  msgUntil = 0,
  controls = false,
  original = $("copy").innerHTML,
  held = {},
  previous = performance.now();
const tutorial =
  "Left stick to walk, push fully to run. Tap Crouch to stay low. Crouch in bushes, doors, dark corners or beside cars. Pounce from cover. In Snake form, keep still in the dark to coil, then tap Lunge when the ring closes. Hold Feed as you land and push the stick or A/D against each lunge. Release by the mark to spare. Set quick powers in Pause or Evolution. Rain cover shortens how far people hear you walk. Running and puddles still carry sound.<p>Climb (F) at a wall. Steer with the stick or WASD. Climb down with F, or keep still on a ledge and Jump down on them. Rest or feed to refill stamina. Enter (E) at a door or marked window. Slide into gold with a finger or A/D, then hold Turn or Space for each pin. Cancel with E. Inside, use E near the lamp, front door or window.</p><p>◇ calm &nbsp; ? uneasy &nbsp; ⌕ searching &nbsp; ! fleeing<br>Freeze to settle nerves. Drag bodies to dumpsters and heave them in, or to car trunks, sewers and cellars. A hunter arrives at 60 suspicion.</p>Choose Hunt stick · Walk to avoid sprinting at full reach. Detail · Light reduces pixels and rain effects. Open the map to choose a walking route.<p>Keyboard · WASD, Shift run, C creep, drag mouse to look, Space action, E drag, Q switch style, F climb or drop, 1–3 quick powers, T detective, M empire, Esc pause. Map · N open, R clue, H home, X clear route. At 150 blood the map guides you home if you have no route.</p>";
let notice = "";
function notify(m) {
  notice = m;
  msgUntil = elapsed + 2;
}
function resetInput() {
  borrowedVoice.cancel();
  for (let el of document.querySelectorAll("#hud *")) el.shown = null;
  for (let k in keys) delete keys[k];
  held = {};
  stick.x = stick.z = 0;
  $("nub").style.transform = "";
  feeding = false;
  if (typeof bench !== "undefined" && bench?.held) benchUp();
}
function menu(title, content, button) {
  resetInput();
  document.body.classList.remove("hunting");
  resize();
  $("menu").hidden = false;
  $("hud").hidden = true;
  $("title").textContent = title;
  original = content;
  $("copy").innerHTML = content;
  controls = false;
  $("help").textContent = "Controls";
  $("play").textContent = button;
  $("loadout").hidden = mode !== "pause";
  $("restart").hidden = mode !== "pause";
  if (chapterReplay) {
    $("begin").hidden = false;
    $("begin").textContent = "Exit replay";
    $("begin").onclick = () => location.reload();
  }
  sound.ctx?.suspend();
}
function pause() {
  // A backgrounded map must checkpoint the street, just like normal play.
  if (atlas.open) atlas.close();
  if (mode === "story") {
    storyPause();
    return;
  }
  if (mode === "play") {
    feedScenes.skip(false);
    refuge.stop();
    huntStart.checkpoint(true);
    mode = "pause";
    menu(
      "Paused",
      "Drink 150 blood and return home before dawn.<p>Spared " +
        spared +
        " &nbsp; · &nbsp; Killed " +
        killed +
        " &nbsp; · &nbsp; Blood " +
        blood +
        "</p>Past the pale mark you get more blood and risk killing them. After 150, another feed alerts the hunter and earns bonus points.",
      "Resume",
    );
  }
}
function end(reason) {
  if (mode !== "play") return;
  feedScenes.reset();
  refuge.cancel();refuge.leave(true);
  if(saveData.huntStart?.position){
    delete saveData.huntStart.position;
    if(reason!=="Home")keepTown();
  }
  mode = "end";
  let left = evidence.filter((e) => !e.hidden).length,
    rank =
      reason !== "Home"
        ? "Lost"
        : suspicion < 25 && !killed
          ? "Ghost"
          : suspicion < 60
            ? "Nightstalker"
            : "Ravager";
  if (reason !== "Home") cityWatch.failedNight();
  const changes = reason==="Home" ? humanity.morningReport()+cityWatch.closeCase() : "";
  const names = morning(reason)+changes;
  $("evolve").hidden = reason !== "Home";
  if (reason === "Home") { empire.payday(); evolution.reward(); }
  menu(
    reason,
    "Hunter rank &nbsp; <strong>" +
      rank +
      "</strong><p>Spared " +
      spared +
      " &nbsp; · &nbsp; Killed " +
      killed +
      " &nbsp; · &nbsp; Evidence left " +
      left +
      "</p>Blood " +
      blood +
      " &nbsp; · &nbsp; Suspicion " +
      Math.ceil(suspicion) +
      " / 100" +
      "<br>Bonus score &nbsp; <strong>" +
      bonus +
      "</strong>" +
      names,
    reason === "Home" ? "Work · Night " + town().night : "Try again",
  );
}
function restart({preparingStory=false, resume=false, quickHunt=false}={}) {
  atlas.reset();
  feedScenes.reset();takedowns.reset();
  refuge.leave(true);refuge.cancel();
  firstUse.reset();
  cathedral.clearRoom();
  evolution.reset();
  predator.reset();
  leaveStory();
  for (let a of [...people, hunter]) removeActor(a);
  if (dogRig) dogRig.root.visible = false;
  lastAlarm = -Infinity;
  concealed = 0;
  resetCarry();
  alarmGroup = null;
  warningGlow = 0;
  bonus = 0;
  $("tags").replaceChildren(door);
  for (let m of stains.children) m.dispose();
  stains.clear();
  blood =
    killed =
    spared =
    elapsed =
    suspicion =
    exposure =
    progress =
    beat =
    msgUntil =
    repath =
      0;
  hunterBack = 0;
  hunter = report = dragging = leap = victim = target = null;
  evidence = [];
  hunger = hasPerk(3) ? S.hunger - 12 : S.hunger;
  Object.assign(p, {
    ...S.spawn,
    dir: 0,
    yaw: 0,
    pitch: 0.12,
    low: 0,
    speed: 0,
    jump: 0,
    impact: -1,
    land: 0,
    air: 0,
    load: 0,
    lit: 0,
    crouch: false,
    wet: false,
    reach: 0,
  });
  resetView();
  eastQuay.sync();
  spawnPeople();
  refuge.reset();
  journeys.reset();
  humanity.shiftEffect();
  if(!saveData.ending && saveData.ch!==5 && !evolution.knows("Pulse")) hunger=Math.max(0,hunger-8);
  clearBlood();
  resetLife();
  const finale = saveData.ch === 5 && !quickHunt;
  if(!preparingStory && !finale && !evolution.bank().basicClimb){evolution.bank().basicClimb=true;keepTown()}
  const startName = preparingStory || finale ? "" : huntStart.choose(resume);
  if(!preparingStory && !finale && saveData.fromWindow && !quickHunt){
    Object.assign(p,{x:-5.1,z:15,yaw:PI/2,dir:PI/2});
    delete saveData.fromWindow;huntStart.checkpoint(true);
  }
  mode = "title";
  start();
  notice =
    town().night > 1
      ? "Night " + (town().night+10) + (town().missing.length ? " · People are missing" : "")
      : jobs[jobIndex()].name + " · " + jobs[jobIndex()].brief;
  if(town().night===1) notice="Night 11 · Approach from behind in shadow. Pounce within 3.5 m.";
  if (saveData.watch?.heat>=20) notice=cityWatch.headline;
  msgUntil = 6;
  if (preparingStory) return;
  if (finale) cathedral.begin();
  else if (startName && town().night > 1 && saveData.watch?.heat < 20) notice += " · " + startName;
}
function start() {
  $("evolve").hidden=true;
  if (mode === "title") {hideFront();cityWatch.startNight();empire.begin();}
  if (mode === "end") {
    restart();
    return;
  }
  document.body.classList.add("hunting");
  resize();
  sound.start();
  mode = "play";
  $("menu").hidden = true;
  $("hud").hidden = false;
  previous = performance.now();
  resetInput();
}
$("play").onclick = () => {
  if (mode === "title") return restart({quickHunt:true, resume:true});
  if (mode === "end" && humanity.due) return humanity.begin();
  start();
};
$("pause").onclick = pause;
$("restart").onclick = restart;
$("help").onclick = () => {
  controls = !controls;
  $("copy").innerHTML = controls ? tutorial : original;
  $("help").textContent = controls ? "Back" : "Controls";
};
$("cinemaSetting").onclick=()=>feedScenes.setting(!feedScenes.enabled);
$("feedSkip").onclick=()=>feedScenes.skip(false);
$("feedCinema").onclick=e=>{if(!feedScenes.active?.choice&&!e.target.closest("button"))feedScenes.skip(false);};
$("feedMercy").onclick=()=>feedScenes.skip(true);
feedScenes.setting(feedScenes.enabled);
function joystick(e) {
  // The stick stays fixed during a drag. Only measure on acquisition or resize.
  const h = held.stick;
  if (!h.rect || h.width !== innerWidth || h.height !== innerHeight) {
    h.rect = $("stick").getBoundingClientRect();
    h.width = innerWidth;
    h.height = innerHeight;
  }
  const r = h.rect;
  if (!r.width || !r.height) return letGo("stick");
  let x = (e.clientX - r.left - r.width / 2) / (r.width * 0.4),
    z = (r.top + r.height / 2 - e.clientY) / (r.width * 0.4),
    f = Math.max(1, hypot(x, z));
  stick.x = x / f;
  stick.z = z / f;
  $("nub").style.transform =
    "translate(" +
    stick.x * r.width * 0.36 +
    "px," +
    -stick.z * r.width * 0.36 +
    "px)";
}
for (let id of ["stick", "look", "action", "drag"]) {
  let el = $(id);
  el.onpointerdown = (e) => {
    if (!["story", "play"].includes(mode) || storyLocked()) return;
    // A new thumb always takes over the stick or camera. If iOS dropped the
    // old finger's lift event, refusing it would leave the stick jammed.
    if (held[id] && id !== "stick" && id !== "look") return;
    e.preventDefault();
    held[id] = {
      id: e.pointerId,
      touch: e.pointerType === "touch",
      x: e.clientX,
      y: e.clientY,
    };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // The finger already lifted. The touch check below clears it.
    }
    if (id === "stick") joystick(e);
    if (id === "action") mode === "story" ? storyAct() : press();
    if (id === "drag") grab();
  };
  el.onpointermove = (e) => {
    let h = held[id];
    if (!h || h.id !== e.pointerId) return;
    if (id === "stick") joystick(e);
    if (id === "look" && (victim || leap || (mode === "story" && indoors()))) {
      h.x = e.clientX;
      h.y = e.clientY;
      return;
    }
    if (id === "look" && !victim && !leap) {
      p.yaw += ((e.clientX - h.x) * 4.1) / innerWidth;
      p.pitch = clamp(
        p.pitch + ((e.clientY - h.y) * 1.5) / innerHeight,
        -0.47,
        0.58,
      );
      h.x = e.clientX;
      h.y = e.clientY;
    }
  };
  el.onpointerup =
    el.onpointercancel =
    el.onlostpointercapture =
      (e) => {
        if (held[id]?.id === e.pointerId) letGo(id);
      };
}
function letGo(id) {
  if (!held[id]) return;
  delete held[id];
  if (id === "stick") {
    stick.x = stick.z = 0;
    $("nub").style.transform = "";
  }
  if (id === "action" && mode === "play") release();
}
// Safety net for missed pointer events. Each touch keeps the element it began
// on, so a control with no remaining touch must be released.
function checkTouches(e) {
  for (let id in held)
    if (held[id].touch && ![...e.touches].some((t) => $(id).contains(t.target)))
      letGo(id);
}
for (let type of ["touchstart", "touchend", "touchcancel"])
  addEventListener(type, checkTouches, { capture: true, passive: true });
// Hands on the work: one finger picks things up and moves them.
{
  const el = $("work");
  el.onpointerdown = (e) => {
    if (mode !== "story" || !bench) return;
    e.preventDefault();
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Already lifted.
    }
    bench.pick?.();
    benchDown(e);
  };
  el.onpointermove = benchMove;
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = benchUp;
}
onkeydown = (e) => {
  if (e.repeat || e.target.tagName === "INPUT") return;
  if(feedScenes.active){
    e.preventDefault?.();
    if(e.code==="Escape"||e.code==="Space"||e.code==="Enter")feedScenes.skip(false);
    else if(e.code==="KeyE"&&feedScenes.active.choice)feedScenes.skip(true);
    return;
  }
  if(mode==="play" && refuge.lock && e.code!=="Escape"){
    e.preventDefault();keys[e.code]=true;refuge.key(e.code,true);return;
  }
  if(e.code==="KeyE" && refuge.enter())return;
  if (mode === "story") {
    if (e.code === "Escape") {
      storyPause();
      return;
    }
    if (storyLocked()) return;
    keys[e.code] = true;
    if (e.code === "Space" || e.code === "KeyE") {
      e.preventDefault();
      storyAct();
    }
    return;
  }
  if (e.code === "Escape") {
    if (mode === "pause" && !$("overlay").hidden) dismiss();
    else if (mode === "pause") start();
    else pause();
    return;
  }
  if (mode !== "play") return;
  keys[e.code] = true;
  if (e.code === "Space") {
    e.preventDefault();
    press();
  }
  if (e.code === "KeyE" && !refuge.inside) grab();
  if (!refuge.inside && e.code === "KeyM") empire.manage();
  if (!refuge.inside && e.code === "KeyT") cityWatch.meet();
  if (/^Digit[123]$/.test(e.code)) evolution.quick(Number(e.code[5])-1);
  if (e.code === "KeyQ") predator.toggle();
  if (e.code === "KeyF") predator.climb();
};
onkeyup = (e) => {
  delete keys[e.code];
  if(refuge.lock)refuge.key(e.code,false);
  if (e.code === "Space") release();
};
oncontextmenu = (e) => e.preventDefault();
addEventListener("pagehide",()=>huntStart.checkpoint(true));
onblur = pause;
document.onvisibilitychange = () => {
  if (document.hidden) pause();
};
function pausePortrait() {
  if (innerWidth < innerHeight) pause();
}
addEventListener("resize",pausePortrait);
const labelPoint = new T.Vector3();
function label(a) {
  const d = dist(p,a);
  if (a.dead || a.spared || a===victim || d >= (hasPerk(2) ? 32 : 20))
    return hide(a.tag,true);
  const v = labelPoint.set(a.x, 2.19 * a.model.body.scale.y, a.z).project(cam),
    visible =
      (1 - v.y) * innerHeight * 0.5 > barBottom + 26 &&
      v.z < 1 &&
      v.z > 0 &&
      Math.abs(v.x) < 1 &&
      (evolution.pulse || clear(p, a, 0.01, 1.55));
  hide(a.tag, !visible);
  if (!visible) return;
  show(a.tag, "left", (v.x + 1) * 50 + "%");
  show(a.tag, "top", (1 - v.y) * 50 + "%");
  show(a.tag, "text", (evolution.pulse ? "♥ " : "") + (isKnown(a) && d < 14 ? firstName(a.who.name) + " " : "") +
    { Calm: "◇", Uneasy: "?", Searching: "⌕", Fleeing: "!" }[a.state] +
    (target?.a === a ? " " + d.toFixed(1) + " m" : "")+streetPowers.label(a)+journeys.label(a));
  show(a.tag, "color", a.fear > 0 ? "#ff544e" : a.alert > 0.26 ? "#ffbe68" : "#f1f2dc");
}
// Write to the page only when a value changes. Phones pay for every write.
function show(el, key, value) {
  const seen = (el.shown ??= {});
  if (seen[key] === value) return;
  seen[key] = value;
  if (key === "text") el.textContent = value;
  else el.style[key] = value;
}
function hide(el, value) {
  if (el.hidden !== value) el.hidden = value;
}
let barBottom = 45,
  barCheck = 0;
function measureBar() {
  if (barCheck-- > 0) return;
  barCheck = 45;
  barBottom = $("strip").getBoundingClientRect().bottom || barBottom;
}
function ui() {
  measureBar();
  target = victim || dragging || leap ? null : choose();
  let ready = target && target.d <= pounceRange(),
    full = blood >= S.goal,
    t = Math.max(0, Math.ceil(S.night - elapsed));
  show($("h"), "text", Math.floor(hunger));
  show($("s"), "text", Math.ceil(suspicion));
  show($("hm"), "width", hunger + "%");
  show($("sm"), "width", suspicion + "%");
  show($("time"), "text", Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"));
  show($("goal"), "text", full
    ? bonus
      ? "Home · +" + bonus + " pts"
      : "Return home"
    : "Blood  " + blood + " / " + S.goal);
  show($("action"), "text", victim
    ? "Feed"
    : ready || leap
      ? leap?.snake ? "Lunge" : leap?.height > 1 ? "Jump" : "Pounce"
      : p.crouch
        ? "Stand"
        : "Crouch");
  hide($("action"), !!dragging);
  const look = victim ? "bite" : ready || leap ? "hot" : predator.waiting ? "wait" : "";
  if ($("action").className !== look) $("action").className = look;
  hide($("drag"), !!(victim || leap || (!dragging && !nearestBody())));
  dragUI();
  hide($("drink"), !victim);
  show($("fill"), "width", clamp(progress) * 100 + "%");
  if (victim) {
    const extra = blood >= S.goal;
    let gain = yieldBlood(progress);
    show($("take"), "text", extra
      ? "+" + gain * S.bonusRate + " pts"
      : "+" + gain + " blood");
    show($("odds"), "text", progress > S.spareMark
        ? Math.min(99, Math.ceil(fatalRisk(progress) * 100)) + "% death risk"
        : "Safe to spare");
    $("odds").classList.toggle("unsafe", progress > S.spareMark);
  }
  show($("alarm"), "opacity", refuge.inside?"0":warningGlow.toFixed(2));
  $("alarm").classList.toggle("lit", !!hunter?.tracking);
  show($("stance"), "text", dragging
    ? "Pulling"
    : victim
      ? ""
      : streetPowers.silent() ? "Hushed"
      : quayWeather.sheltered() ? "Rain cover"
      : p.wet && p.speed
        ? "Splash"
        : p.low > 0.5
          ? "Creeping"
          : p.speed > 4
            ? "Running"
            : p.lit > lightField.exposed
              ? "In light"
              : "Shadow");
  if (!refuge.inside && full && elapsed >= repath) {
    homeWaypoint = route(p, home)[0] || home;
    repath = elapsed + 0.34;
  }
  let dest = full ? homeWaypoint : null, closest = Infinity;
  if (!full) for (const a of people) {
    if (a.dead || a.spared || a.gone || a.hidden || a.safe > 0) continue;
    const d = (p.x-a.x)**2 + (p.z-a.z)**2;
    if (d < closest) { dest = a; closest = d; }
  }
  const showDirection =
    !refuge.inside && !exposure && dest && !victim && !leap && !dragging && (full || (!target && !ready));
  show($("bearing"), "display", showDirection ? "block" : "none");
  if (showDirection)
    show($("bearing"), "transform", "rotate(" + delta(angle(p, dest), p.yaw) + "rad)");
  hide($("catch"), !hunter);
  show($("caught"), "width", clamp(exposure / S.catchTime) * 100 + "%");
  $("message").classList.toggle("warning", exposure > 0);
  let hint = victim
    ? feeding
      ? progress > S.spareMark
        ? "Release now"
        : "Release to spare"
      : full
        ? "Bonus · alerts hunter"
        : "Hold Feed"
    : leap
      ? "Hold Feed as you land"
    : dragging
      ? dragHint()
      : full
        ? "Home  " + Math.ceil(dist(p, home)) + " m"
        : ready
          ? target.clean
            ? "Clean strike"
            : "Risky strike"
          : nearestBody()
            ? "Tap Drag to move the body"
          : target
            ? "Close to " + pounceRange() + " m"
            : dest
              ? "Heartbeat" +
                (hasPerk(2) ? "  " + Math.ceil(dist(p, dest)) + " m" : "")
              : "Wait for a heartbeat";
  if(victim) {
    const cue = fight.side<0 ? "← Lunge · Push RIGHT" : "Lunge → · Push LEFT";
    hint = "Grip "+grip+"  ·  "+(fight.side ? cue : feeding ? fight.feedback || "Brace opposite" : "Hold Feed");
  }
  show($("hintText"), "text", exposure && !victim ? "Get behind cover" : hint);
  show($("hint"), "color", exposure || (ready && !target.clean) ? "#ff6861" : "");
  show($("message"), "text", (!refuge.inside && cityWatch.warning) || (exposure > 0
      ? "Break sight · " +
        Math.ceil((exposure * 100) / S.catchTime) +
        "% caught"
      : (elapsed < msgUntil && notice===evolution.denial ? notice : borrowedVoice.caption() || firstUse.tip()) || (elapsed < msgUntil
        ? notice
        : hunter
          ? hunter.scanning
            ? "Hunter searching"
            : "Hunter approaching"
          : "")));
  evolution.drawQuick();
  people.forEach(label);
  speechUI();
  predator.ui(ready);
  if (!cathedral.active && !victim && !leap) {
    const seen = (refuge.inside ? refuge.guard?.tracking : hunter?.tracking || cityWatch.warning || cityWatch.spotted) || people.some(a=>!a.dead && !a.gone && !a.spared && a.visiblePlayer);
    const wary = people.some(a=>!a.dead && !a.gone && !a.spared && (a.check || a.alert>.26) && dist(a,p)<9);
    if (seen || wary || p.cover)
      show($("stance"),"text",seen?"Seen":wary?"Noticed":"Hidden");
  }
  if(cathedral.active)cathedral.ui();
  if(!refuge.inside)empire.ui();
  refuge.ui();
}
function tick(dt) {
  if(feedScenes.update(dt))return;
  dt = predator.freeze(dt);
  if (!dt) return;
  elapsed += dt;
  hunger += dt * S.rise;
  if (cathedral.active) return cathedral.tick(dt);
  if (elapsed >= S.night) return end("Sunrise");
  if (hunger >= 100) return end("Starved");
  if(refuge.lock)refuge.picking(dt);
  if(refuge.inside)return refuge.tick(dt);
  if(!refuge.lock)player(dt);
  else {p.speed=0;pose(p,dt)}
  if(feedScenes.active)return;
  huntStart.checkpoint();
  evolution.update();
  for (let a of people) {
    if (a !== leap?.a) pedestrian(a, dt);
  }
  makeSpace();
  for(const a of people)if(dist(a,p)<46)pose(a,dt);
  townTick(dt);
  longNight.explore();
  humanity.support();
  cityWatch.tick(dt);
  empire.tick(dt);
  lifeTick(dt);
  bloodTick(dt);
  if (dragging) connectHands();
  for (let e of evidence)
    if (e.mesh && elapsed - e.time < 0.45)
      e.mesh.scale.y =
        1 + (reduced ? 0 : 30) * Math.max(0, 1 - (elapsed - e.time) / 0.45);
  search(dt);
  heartbeat(dt);
  if (!predator.high && blood >= S.goal && !victim && !leap && dist(p, home) < S.home)
    end("Home");
  journeys.update(dt);
  if(blood<S.goal)journeys.replenish(dt);
}
// Project the actual doorway separately from the pathfinding arrow.
const door = document.createElement("span");
door.className = "tag";
door.style.color = "#ffda9b";
door.textContent = "⌂ HOME";
$("tags").append(door);
function homeMarker() {
  let v = new T.Vector3(home.x, 2.25, home.z).project(cam);
  door.hidden =
    blood < S.goal || v.z >= 1 || v.z <= 0 || !clear(p, home, 0.02, 1.3);
  door.style.left = (v.x + 1) * 50 + "%";
  door.style.top = (1 - v.y) * 50 + "%";
}
function frame(now) {
  let dt = Math.min(0.5, (now - previous) / 1000);
  previous = now;
  if (mode === "create") creatorFrame(dt);
  else if (mode === "story") storyFrame(dt);
  else if (mode === "play") {
    while (dt > 0 && mode === "play") {
      let t = Math.min(dt, 1 / 30);
      tick(t);
      dt -= t;
    }
    camera();
    ui();
    veilUI();
    atlas.ui();
    if(refuge.inside)door.hidden=true;
    else {homeMarker();if(!feedScenes.active)afterHours.tick()}
    renderNight();
  }
  sound.update();
  watchSpeed(now);
  requestAnimationFrame(frame);
}
// These options belong to the device. Importing a campaign leaves them alone.
let speedFrames = 0, speedStart = 0, steadySince = 0;
function deviceToggle(id,on,off,apply) {
  const button=$(id), key="hushfall."+id+".1";
  let enabled=false;
  try { enabled=localStorage.getItem(key)==="on"; } catch {}
  function sync() {
    button.textContent=enabled?on:off;
    button.setAttribute("aria-pressed",String(enabled));
    apply(enabled);
  }
  button.onclick=()=>{
    enabled=!enabled;
    try { localStorage.setItem(key,enabled?"on":"off"); } catch {}
    sync();
  };
  sync();
  return () => enabled;
}
deviceToggle("audio","Sound off","Sound on",on=>{
  muted=on;
  if (sound.master) sound.master.gain.value=muted?0:1;
});
deviceToggle("gore","Reduced blood on","Reduced blood off",on=>{
  reduced=on;
  for (const e of evidence) if (e.mesh) e.mesh.scale.setScalar(reduced ? 0.3 : 1);
});
const walkStick = deviceToggle("walkStick","Hunt stick · Walk","Hunt stick · Run",
  on=>$("stick").classList.toggle("walking",on));
const lightMode = deviceToggle("lightMode","Detail · Light","Detail · Auto",on=>{
  speedFrames=steadySince=0;
  detail = on ? .7 : 1;
  resize();
});
// Lower pixel count quickly in a sustained slowdown. Recover one step only
// after several good windows. A tab switch or pause never counts as a sample.
function watchSpeed(now) {
  if (lightMode() || !["story", "play"].includes(mode) || document.hidden) {
    speedFrames=steadySince=0;
    return;
  }
  if (!speedFrames++) speedStart=now;
  if (speedFrames<61) return;
  const each=(now-speedStart)/60;
  speedFrames=0;
  if (each>26 && each<200 && detail>.7) {
    detail=detail===1 ? .85 : .7;
    resize();
  } else if (each<19 && detail<1) {
    if (!steadySince) steadySince=now;
    if (now-steadySince<12000) return;
    detail=detail===.7 ? .85 : 1;
    resize();
  }
  steadySince=0;
}
// iOS can suspend audio after a call, a lock or a tab switch.
function wakeSound() {
  if ((mode === "play" || (mode === "story" && !storyLocked())) && sound.ctx?.state !== "running")
    sound.ctx?.resume();
}
addEventListener("pointerdown", wakeSound, true);
addEventListener("focus", wakeSound);
function intro() {
  afterHours.tick();
  // Frame the title on the street. Gameplay begins deeper in the alley.
  Object.assign(p, { x: 0, z: 14 });
  p.low = 0.58;
  p.speed = 1;
  pose(p, 0.31);
  p.speed = 0;
  for (let a of people) {
    a.speed = 1;
    pose(a, 0.24);
  }
  cam.position.set(-1.46, 1.65, 17.5);
  cam.lookAt(-1.46, 1.02, 10);
  Object.assign(p, S.spawn);
  renderNight();
}
spawnPeople();
intro();
addEventListener("resize", () => {
  if (mode === "title") intro();
  else if (!["story", "create"].includes(mode)) renderNight();
});
requestAnimationFrame(frame);
