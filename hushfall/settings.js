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

// Pick from the live walking graph after the cast and the patrols are known.
const huntStart=(()=>{
  const places=[[65,10,"Harbour"],[77,-10,"Net Row"],[89,10,"Night market"],[100,-10,"Canal path"],[0,34,"Back lane"],[10,20,"Warehouse steps"],[10,0,"Cross passage"],[4,-22,"North gate"],[24,22,"South arcade"],[35,-16,"Park edge"],[35,5,"Service alley"],[48,-20,"East crossing"]];
  let previous;
  try{previous=JSON.parse(localStorage.getItem("hushfall.lastStart"))}catch{}
  function safe(o){
    if(!o.links?.length || blocked(o.x,o.z,.55) || cityWatch.exposedStart(o))return false;
    if(previous && dist(previous,o)<7)return false;
    if(people.some(a=>dist(a,o)<8))return false;
    // In shadow a stationary, upright player is visible for less than 8 m.
    return lightAt(o)<.30;
  }
  function choose(){
    const candidates=[];
    for(const [x,z,label] of places){
      const o=nodes.find(n=>hypot(n.x-x,n.z-z)<1.1&&safe(n));
      if(o)candidates.push({o,label});
    }
    const pick=candidates[Math.floor(Math.random()*candidates.length)] || {o:nodes.find(safe),label:"Back street"};
    const o=pick.o;
    if(!o)throw Error("No reachable hunt start");
    const ahead=o.links.reduce((best,n)=>dist(n,o)>dist(best,o)?n:best);
    const yaw=angle(o,ahead);
    Object.assign(p,{x:o.x,z:o.z,lit:lightAt(o),yaw,dir:yaw});
    previous={x:p.x,z:p.z};
    if(!chapterReplay)try{localStorage.setItem("hushfall.lastStart",JSON.stringify(previous))}catch{}
    return pick.label;
  }
  return {choose};
})();
