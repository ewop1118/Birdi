// OUTDOOR NIGHT — raise darkness a little to darken shadows (try .10–.20).
// A smaller fog distance in metres brings the mist closer.
const NIGHT = {
  darkness: .14,
  fogDistance: 21,
  // Walk graph x, z, facing in degrees clockwise from north, arrival label.
  starts: [
    [0,34,0,"Back lane"], [-4,0,45,"West pavement"],
    [6,-22,247.5,"North gate"], [10,20,270,"Warehouse steps"],
    [26,22,337.5,"South arcade"], [26,-2,225,"Cross passage"],
    [35,2.5,0,"The Shambles"], [44,-16,90,"East crossing"],
    [52,-8,202.5,"East pavement"], [52,24,270,"South corner"],
    [66,10,0,"Harbour"], [80,-10,90,"Net Row"],
    [90,10,270,"Night market"], [100,-10,0,"Canal path"]
  ]
};

// HUNT SETTINGS — metres, seconds and points
const S = {
  spawn: { x: 0.5, z: 35.5 },
  creep: 1.48,
  walk: 2.85,
  run: 5.7,
  drag: 1.5,
  vision: 14,
  fog: 0.042,
  hearing: 10,
  pounce: 3.5,
  runningPounce: 2.5,
  turnTime: 0.27,
  fleeSpeed: 4.25,
  windup: 0.16,
  leap: 0.205,
  landing: 0.23,
  night: 360,
  hunger: 38,
  rise: 0.32,
  goal: 150,
  spareMark: 0.6,
  bonusRate: 10,
  bonusAlarm: 20,
  kill: 42,
  spare: 26,
  drink: 3.6,
  dazed: 15,
  stumble: 1.58,
  incidentCap: 25,
  hideDelay: 3,
  decay: 0.58,
  hunter: 60,
  searchTime: 9,
  beamRange: 11,
  halfAngle: 0.29,
  catchTime: 4,
  distantCatch: 7.5,
  warningLead: 0.38,
  warningRange: 15,
  home: 2.2,
};

// The current walking graph excludes the districts still behind locked gates.
const huntStart = (() => {
  let previous, nextSave = 0;
  try { previous = JSON.parse(localStorage.getItem("hushfall.lastStart")); } catch {}
  function candidates(last) {
    const list = [];
    for (const [x,z,degrees,label] of NIGHT.starts) {
      const o = nodes.find(n => n.x === x && n.z === z), yaw = degrees * PI / 180;
      if (!o?.links.length || blocked(x,z,.55) || roadway(x,z)) continue;
      if (last && dist(last,o) < 7) continue;
      if (cityWatch.exposedStart(o) || people.some(a => dist(a,o) < 8) || lightAt(o) >= .30) continue;
      // Leave five metres to walk and space behind for either camera width.
      if (!clear(o, {x:x+5*sin(yaw), z:z-5*cos(yaw)}, .51)) continue;
      if (![.82,1.5].every(w => viewClear(x,z,yaw-atan2(w,2.65),hypot(2.65,w),o))) continue;
      list.push({x,z,yaw,dir:yaw,label});
    }
    return list;
  }
  // On reload the walkers and patrols restart their routes. If a route begins
  // beside the saved player, move its start to nearby pavement, not the player.
  function awayFromPlayer(o) {
    if (dist(o,p) >= 8) return o;
    let best, distance = Infinity;
    for (const n of nodes) {
      const d = dist(o,n);
      if (d >= distance || !n.links.length || roadway(n.x,n.z) || dist(n,p) < 8) continue;
      if (people.some(a => dist(n,a) < 1) || !clear(o,n,.32)) continue;
      best = n;
      distance = d;
    }
    return best ? {x:best.x, z:best.z} : o;
  }
  function choose(resume = false) {
    const night = town().night, old = saveData.huntStart;
    let start = old?.night === night && old.chapter === saveData.ch ? old : null;
    if (!start) {
      const list = candidates(old || previous);
      if (!list.length) throw Error("No reachable hunt start");
      start = {...list[Math.floor(Math.random()*list.length)], night, chapter:saveData.ch};
      previous = {x:start.x,z:start.z};
      if (!chapterReplay) try { localStorage.setItem("hushfall.lastStart", JSON.stringify(previous)); } catch {}
      saveData.huntStart = start;
    }
    const pos = resume && start.position && predator.restorePosition(start.position) ? start.position : start;
    const {x,z,yaw,dir} = pos;
    Object.assign(p, {x,z,yaw,dir,lit:lightAt(pos)});
    if (pos === start) delete start.position;
    else {
      for (const a of people) Object.assign(a, awayFromPlayer(a));
      if (dogRig?.on) Object.assign(dogRig, {x:dogRig.owner.x+.7, z:dogRig.owner.z});
    }
    nextSave = 2;
    if (saveData.ch === 4) keepTown();
    return pos === start ? start.label : "";
  }
  function checkpoint(force = false) {
    const start = saveData.huntStart;
    if (chapterReplay || saveData.ch !== 4 || cathedral.active || !start ||
        start.night !== town().night || (!force && elapsed < nextSave)) return;
    if (mode !== "play" && !(force && mode === "refuge")) return;
    if (leap || predator.moving || evolution.bats) return;
    nextSave = elapsed + 2;
    const {x,z,yaw,dir} = p;
    start.position = {x,z,yaw,dir,...predator.position()};
    keepTown();
  }
  return {choose,candidates,checkpoint,awayFromPlayer};
})();
