// OUTDOOR NIGHT — raise darkness a little to darken shadows (try .10–.20).
// A smaller fog distance in metres brings the mist closer.
const NIGHT = {
  darkness: .14,
  fogDistance: 21,
  // Places with a name. A hunt that starts near one shows its label.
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
  hunterRest: 30, // seconds before another one can come after giving up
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
  let recent = [], nextSave = 0;
  try { recent = [].concat(JSON.parse(localStorage.getItem("hushfall.lastStart")) || []); } catch {}
  const mix = list => {
    for (let i=list.length-1; i>0; i--) {
      const j = Math.floor(Math.random()*(i+1));
      [list[i],list[j]] = [list[j],list[i]];
    }
    return list;
  };
  // Any quiet, dark piece of pavement will do, facing whichever way is open.
  function pick(avoid, gap) {
    // Nobody may already be looking this way when the night begins.
    const watched = o => people.some(a => dist(a,o) < S.vision &&
      cos(a.dir-(a.look||0)-angle(a,o)) > .37 && clear(a,o,.02,1.3));
    for (const o of mix(pavements())) {
      const {x,z} = o;
      if (o.links.length < 3 || blocked(x,z,.55) || avoid.some(v => dist(v,o) < 14)) continue;
      if (people.some(a => dist(a,o) < gap) || (gap > 6 && watched(o)) || lightAt(o) >= .30 || cityWatch.exposedStart(o)) continue;
      for (const turn of mix([0,1,2,3,4,5,6,7])) {
        const yaw = turn*PI/4;
        // Leave five metres to walk and space behind for either camera width.
        if (!clear(o, {x:x+5*sin(yaw), z:z-5*cos(yaw)}, .51)) continue;
        if (![.82,1.5].every(w => viewClear(x,z,yaw-atan2(w,2.65),hypot(2.65,w),o))) continue;
        const near = NIGHT.starts.map(([x,z,,label]) => ({x,z,label})).sort((a,b) => dist(a,o)-dist(b,o))[0];
        return {x,z,yaw,dir:yaw,label:dist(near,o) < 9 ? near.label : ""};
      }
    }
  }
  // Stay clear of the last few starts, and only forget them if nowhere is left.
  function fresh() {
    for (const gap of [12,8,6]) for (let k=0; k<=recent.length; k++) {
      const o = pick(recent.slice(k), gap);
      if (o) return o;
    }
    throw Error("No reachable hunt start");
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
    // Only an unfinished hunt goes back to where it was. A retry starts elsewhere.
    let start = resume && old?.position && old.night === night && old.chapter === saveData.ch ? old : null;
    if (!start) {
      start = {...fresh(), night, chapter:saveData.ch};
      recent = [...recent, {x:start.x,z:start.z}].slice(-5);
      if (!chapterReplay) try { localStorage.setItem("hushfall.lastStart", JSON.stringify(recent)); } catch {}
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
    if (mode !== "play" || refuge.inside) return;
    if (leap || predator.moving || evolution.bats) return;
    nextSave = elapsed + 2;
    const {x,z,yaw,dir} = p;
    start.position = {x,z,yaw,dir,...predator.position()};
    keepTown();
  }
  return {choose,checkpoint,awayFromPlayer};
})();
