// Sparse visibility graph shared by all walkers and the hunter
let nodes = [];
function addNode(x, z) {
  if (!blocked(x, z, 0.42)) nodes.push({ x, z });
}
for (let x = -6; x <= 104; x += 2)
  for (let z = -24; z <= 40; z += 2)
    if (z <= 24 || x === 0 || x === 2 || (x >= 16 && x <= 48 && z <= 38)) addNode(x, z);
// The alleys are narrower than the grid, so give them their own centre lines.
for (let z = -23; z <= 23; z += 1.5) {
  addNode(35, z);
  if (Math.abs(z) < 18) addNode(11, z);
}
for (const z of [-16, -3, 10]) for (let x = 28.4; x < 35; x += 1.6) addNode(x, z);
for (const z of [-9, 5, 17]) for (let x = 35.8; x < 42; x += 1.6) addNode(x, z);
for (let n of nodes)
  n.links = nodes.filter(
    (o) => n !== o && Math.abs(n.x - o.x) < 5 && Math.abs(n.z-o.z)<5 && dist(n, o) < 5 && clear(n, o, 0.36),
  );
// Shared A* frontier. Both the quay and the common build links with .36
// clearance. Only the first and final hops leave that prechecked graph.
// Reuse queue entries without writing transient state into saved NPC paths.
const streetSearch = (() => {
  const entries = new WeakMap(), heap = [];
  let serial = 0, order = 0;
  function earlier(a,b) {
    return a.rank < b.rank || (a.rank === b.rank && a.order < b.order);
  }
  function put(i,item) {
    heap[i] = item;
    item.index = i;
  }
  function offer(point,cost,via,goal) {
    let item = entries.get(point);
    if (!item) {
      item = {point};
      entries.set(point,item);
    }
    if (item.serial !== serial) {
      item.serial = serial;
      item.index = heap.length;
      item.order = order++;
      item.remaining = dist(point,goal);
    } else if (item.index < 0 || cost >= item.cost) return;
    item.cost = cost;
    item.rank = cost + item.remaining;
    item.via = via;
    let i = item.index;
    while (i) {
      const parent = (i-1)>>1;
      if (!earlier(item,heap[parent])) break;
      put(i,heap[parent]);
      i = parent;
    }
    put(i,item);
  }
  function take() {
    const first = heap[0], tail = heap.pop();
    first.index = -1;
    if (heap.length) {
      let i = 0;
      while (i*2+1 < heap.length) {
        let child = i*2+1;
        if (child+1 < heap.length && earlier(heap[child+1],heap[child])) child++;
        if (!earlier(heap[child],tail)) break;
        put(i,heap[child]);
        i = child;
      }
      put(i,tail);
    }
    return first;
  }
  return function find(a,b,paved) {
    if ((!paved || dist(a,b)<5) && clear(a,b,.32)) return [b];
    heap.length = order = 0;
    serial++;
    const range = paved ? 5 : 6;
    for (const n of nodes) {
      if (Math.abs(a.x-n.x)>=range || Math.abs(a.z-n.z)>=range) continue;
      const d = dist(a,n);
      if (d>=range || !clear(a,n,.32)) continue;
      const price = paved ? walkingCost(a,n,d) * (clear(a,n,.36) ? 1 : 50) : d;
      offer(n,price,null,b);
    }
    while (heap.length) {
      const best = take(), v = best.point;
      if ((!paved || best.remaining < 5) && clear(v,b,.32)) {
        const path = [b];
        for (let step = best; step; step = step.via) path.push(step.point);
        path.reverse();
        return path;
      }
      for (const n of v.links) {
        const d = dist(v,n);
        offer(n,best.cost + (paved ? walkingCost(v,n,d) : d),best,b);
      }
    }
    return [];
  };
})();
function route(a,b) {
  return streetSearch(a,b,false);
}
// People with somewhere to be keep to the pavement and cross when they must.
const roadway = (x, z) => z < 25 && (Math.abs(x-77)<2 || Math.abs(x) < 3.5 || Math.abs(x - 22) < 3.4 || Math.abs(x - 48) < 3.4 || (Math.abs(z) < 2.6 && x > -4 && x < 25));
function walkingCost(a,b,d) {
  return roadway((a.x+b.x)/2,(a.z+b.z)/2) ? d*2.6 : d;
}
function pavement(a,b) {
  const path = streetSearch(a,b,true);
  if (!path.length) return route(a,b);
  // Drop corners only if the short cut stays off the road.
  for (let i = 0; i < path.length - 2; ) {
    const a = path[i], b = path[i+2];
    if (dist(a,b)<14 && clear(a,b,.42) &&
        [.25,.5,.75].every(t=>roadway(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t)===roadway(path[i+1].x,path[i+1].z)))
      path.splice(i+1,1);
    else i++;
  }
  return path;
}
function walk(a, b, s, dt, paved = false) {
  if (a.dest !== b || !a.path?.length) {
    a.dest = b;
    a.path = paved ? pavement(a, b) : route(a, b);
  }
  let v = a.path[0];
  if (!v) return true;
  let d = dist(a, v),
    step = Math.min(d, s * dt);
  a.dir = angle(a, v);
  a.speed = s;
  move(a, sin(a.dir) * step, -cos(a.dir) * step);
  if (d <= step + 0.001) a.path.shift();
  return !a.path.length;
}
let people = [];
// Everyone starts in a different part of town and has somewhere to be. Between
// them they cover all three streets, the crossings, the park and the lanes.
const routes = [
  [0x613f49, 1.02, [[-4.8, 11], [-4.8, -6], [4.6, -6], [4.6, 19], [-4.6, 19]]],
  [0x355467, 1.38, [[17.6, -8], [17.6, 3.6], [4.6, 3.6], [-4.8, 0], [-4.8, 21], [17.4, 19], [17.6, 6]]],
  [0x806342, 0.94, [[26.6, 12], [26.6, -16.5], [17.4, -16.5], [17.4, 9], [26.6, 20]]],
  [0x39544f, 1.24, [[-5, -16], [4.4, -22], [17.4, -21], [17.4, 1], [4.8, 1]]],
  [0x514768, 1.14, [[43.6, 15], [43.6, -8], [35, -9], [28.4, -3], [26.6, 6], [35, 10]]],
  [0x4a5a3c, 1.12, [[43.6, 21], [43.6, -20], [52.8, -20], [52.8, 14]]],
  [0x6b3a35, 0.9, [[35, -9], [35, 10], [28.4, 10], [28.4, -3], [35, -3]]],
  [0x3c4668, 1.2, [[-4.8, 20], [4.8, 13], [4.8, -14], [-4.8, -19], [-4.8, 4]]],
];
// Anyone who is not a regular gets a face, hair and clothes of their own.
function strangerLook(n) {
  const roll = (k) => Math.floor(((sin(n * 91.7 + k * 37.3) + 1) * 4999) % 1000);
  const out = {};
  Object.keys(lookSizes).forEach((k, i) => (out[k] = roll(i) % lookSizes[k]));
  if (roll(20) % 3) out.wear = 0;
  if (roll(21) % 2) out.beard = 0;
  if (roll(22) % 2) out.extra = 0;
  return out;
}
function spawnPeople() {
  arrivalTimer = strangers = 0;
  people = routes.map(([color, pace, path], i) =>
    makePerson(
      color,
      pace,
      path,
      i,
      i < 5 ? i : { ...defaultLook, ...townsfolk[i].look },
    ),
  );
  settleTown();
  eastQuay.spread();
  spreadOut();
}
// The part of the street graph you can walk to, away from the traffic.
function pavements() {
  const seen = new Set([nodes.reduce((v, n) => (dist(n, S.spawn) < dist(v, S.spawn) ? n : v))]);
  for (const n of seen) for (const o of n.links) seen.add(o);
  return [...seen].filter((n) => n.links.length > 1 && !roadway(n.x, n.z));
}
// A short beat around one spot, so walkers keep to their own part of town.
function strollFrom(o, ground = pavements()) {
  const points = [{ x: o.x, z: o.z }],
    near = ground.filter((n) => dist(n, o) > 4 && dist(n, o) < 12);
  while (points.length < 4 && near.length) {
    const n = near.splice(Math.floor(Math.random() * near.length), 1)[0];
    if (points.every((v) => dist(v, n) > 4)) points.push({ x: n.x, z: n.z });
  }
  return points;
}
// Each hunt deals everyone a different spot, as far from the others as it can.
function spreadOut() {
  const ground = pavements(), taken = [];
  for (const a of people) {
    if (a.mate || a.act) continue;
    let spot, best = -1;
    for (let k = 0; k < 60; k++) {
      const n = ground[Math.floor(Math.random() * ground.length)];
      const gap = Math.min(40, ...taken.map((v) => dist(v, n)));
      if (gap > best) {
        best = gap;
        spot = n;
      }
    }
    taken.push(spot);
    // A bench is still worth a stop when there is one nearby.
    const seats = a.points.filter((v) => v.sit && dist(v, spot) < 16);
    const points = [...strollFrom(spot, ground), ...seats];
    Object.assign(a, { x: spot.x, z: spot.z, points, next: points.length > 1 ? 1 : 0, wait: 0 });
    a.dir = angle(a, points[a.next]);
  }
  for (const a of people) if (a.mate) {
    const { x, z, points, next, dir } = a.mate;
    const side = nodes.filter((n) => dist(n, a.mate) > 0.1 && clear(n, a.mate, 0.32))
      .reduce((v, n) => (!v || dist(n, a.mate) < dist(v, a.mate) ? n : v), null);
    const f = side ? 0.7 / dist(side, a.mate) : 0;
    Object.assign(a, { x: x + (side ? (side.x - x) * f : 0), z: z + (side ? (side.z - z) * f : 0),
      points: points.map((v) => ({ ...v })), next, dir });
  }
  if (dogRig?.on) Object.assign(dogRig, { x: dogRig.owner.x + 0.7, z: dogRig.owner.z });
}
// Late walkers keep the block alive, so sparing everyone can still be a win.
let arrivalTimer = 0,
  strangers = 0;
const coats = [0x4a5a3c, 0x6b3a35, 0x3c4668, 0x70573a, 0x545059];
function makePerson(color, pace, path, i, style) {
    let points = path.map(([x, z]) => {
        // Street furniture moves. Stand beside it, not in it.
        const o = { x, z };
        return blocked(x, z, 0.34) ? nodes.reduce((v, n) => (dist(n, o) < dist(v, o) ? n : v)) : o;
      }).map(({ x, z }) => ({ x, z })),
      a = {
        ...points[0],
        dir: angle(points[0], points[1]),
        i,
        points,
        next: 1,
        pace,
        style, model: person(color, false, style),
        alert: 0,
        fear: 0,
        safe: 0,
        state: "Calm",
        habit: i ? 3 + i : 1,
        wait: 0,
        memory: false,
        found: new Set(),
      };
    a.tag = document.createElement("span");
    a.tag.className = "tag";
    $("tags").append(a.tag);
    let phone = new T.Mesh(cube, new T.MeshBasicMaterial({ color: 0x9bd2ef }));
    phone.scale.set(0.105, 0.17, 0.04);
    phone.position.set(0, -0.42, 0);
    a.model.arms[1][1].add(phone);
    a.device = phone;
    phone.visible = false;
    return a;
}
// A pedestrian can cry out only on a sighting, once in the entire night.
function cry(a, visible) {
  if (!visible || a.cried) return false;
  a.cried = true;
  sound.scream();
  return true;
}
function leaveBlock(a, dt) {
  a.speed = 0;
  if (a.gone) return;
  if (a.dazed > 0) {
    a.dazed = Math.max(0, a.dazed - dt);
    if (a.dazed > 0) return;
    a.risingAt = elapsed;
    a.state = "Leaving";
    // Choose once. Prefer a first step away from the player, then the shortest exit.
    let best = Infinity;
    for (let exit of exits.filter(eastQuay.accessible).sort((u,v)=>dist(a,u)-dist(a,v)).slice(0,6)) {
      let path = route(a, exit);
      if (!path.length) continue;
      let first = path.find((n) => dist(a, n) > 0.4) || exit;
      let towards = cos(angle(a, p) - angle(a, first));
      let length = path.reduce(
        (l, n, i) => l + dist(i ? path[i - 1] : a, n),
        0,
      );
      let score = length + 48 * towards - 0.34 * dist(exit, p);
      if (score < best) {
        best = score;
        a.exit = exit;
      }
    }
  }
  if (!a.exit) return;
  if (cry(a, sense(a).seen)) {
    a.memory = true;
    raise(8, "Recognized", a, a.incident);
  }
  let pace = S.stumble * (0.86 + 0.14 * sin(elapsed * 5 + a.i));
  if (walk(a, a.exit, pace, dt) && dist(a, a.exit) < 0.3) {
    a.gone = true;
    a.model.root.visible = false;
    a.tag.hidden = true;
  }
}
function panic(a, points, msg, incident = incidentFor(a), canCry = true) {
  if (a.fear <= 0) {
    raise(points, msg, a, incident);
    if (canCry) cry(a, sense(a).seen);
  }
  a.check = null;
  a.fear = 6;
  a.alert = 1;
  a.state = "Fleeing";
  a.escape = null;
  a.wait = 0;
}
function pedestrian(a, dt) {
  if (a.dead || a === victim) return;
  if (a.spared) return leaveBlock(a, dt);
  a.safe -= dt;
  a.fear -= dt;
  a.speed = 0;
  let { d, seen, noise, strength } = sense(a);
  if (seen) a.sawUntil = elapsed+3;
  a.visiblePlayer = seen;
  if (a.fear <= 0) {
    let source = victim || dragging || leap?.a;
    if (seen && source) panic(a, 13, "Witness", incidentFor(source));
    else if (a.chatting || a.meet || a.sit > 0) {
      if (a.alert >= 0.26) stopLife(a);
    }
    for (let e of evidence)
      if (
        !e.hidden &&
        !a.found.has(e) &&
        dist(a, e) < (e.dead ? 8 : 5) &&
        cos(a.dir - angle(a, e)) > 0 &&
        clear(a, e)
      ) {
        a.found.add(e);
        if(e.dead)borrowedVoice.discovered(e.who);
        panic(
          a,
          hasPerk(3) ? 9 : 14,
          e.dead ? "Body discovered" : "Blood discovered",
          e.incident,
        );
        break;
      }
  }
  // Loud steps turn the head first, then the feet. Give a runner away before contact.
  if (
    a.fear <= 0 &&
    (a.turn > 0 || (running() && noise > 0.15 && clear(a, p, 0.02, 1.3)))
  ) {
    if (!a.turn) a.turn = S.turnTime;
    a.alert = 0.82;
    a.wait = 0;
    a.phone = false;
    a.device.visible = false;
    a.state = "Searching";
    a.dir += clamp(delta(angle(a, p), a.dir), -dt * 13, dt * 13);
    a.look = 0;
    a.turn -= dt;
    if (a.turn > 0) return;
    a.turn = 0;
    panic(a, 14, "Startled", nearbyIncident(a));
  }
  a.phone = a.smoke = a.stretch = a.gesture = false;
  if (!(a.sit > 0)) a.sitting = 0;
  a.look = 0;
  if (a.fear > 0) {
    stopLife(a);
    if (!a.escape || dist(a, a.escape) < 0.3) {
      let choices = nodes.filter(
        (n) => dist(n, a) > 8 && dist(n, a) < 16 && dist(n, p) > d + 3,
      );
      a.escape =
        choices[Math.floor(Math.random() * choices.length)] ||
        nodes.reduce((v, n) => (dist(n, p) > dist(v, p) ? n : v));
    }
    walk(a, a.escape, S.fleeSpeed, dt);
    if (a.fear <= dt) a.alert = 0.35;
  } else {
    let gain =
      (seen
        ? (0.29 + strength * 0.89) * (a.memory ? 1.8 : 1) * bloodLook()
        : 0) +
      noise * 1.08;
    // An answering walker trusts the voice. Running, evidence and visible
    // violence still trigger their usual reactions above.
    if(streetPowers.trusting(a))gain*=.12;
    // Familiar faces take longer to worry about.
    if (hasPerk(0) && a.i < 4) gain *= 0.62;
    // Company, a phone or a comfortable bench is a distraction.
    if (a.chatting || a.sit > 0 || a.phone) gain *= 0.6;
    if (d < 0.82) gain += 1.8;
    // A quiet passer-by in shadow should not cause repeated alarms.
    if (
      !p.speed &&
      !victim &&
      !dragging &&
      p.low > 0.7 &&
      d > 1.45 &&
      a.alert < 0.62
    )
      gain = 0;
    if (!p.speed && d > 2.2 && a.alert < 0.62 && !a.memory) gain *= 0.09;
    a.alert = clamp(
      a.alert + (gain - (gain < 0.15 ? (p.speed ? 0.12 : 0.29) : 0)) * dt,
    );
    if (a.alert >= 1)
      panic(a, 16, seen ? "Scream" : "Alarm", nearbyIncident(a));
    else if (a.alert >= 0.62) {
      a.state = "Searching";
      a.dir += clamp(delta(angle(a, p), a.dir), -dt * 3, dt * 3);
      a.look = sin(elapsed * 4) * 0.24;
    } else {
      a.state = a.alert > 0.26 ? "Uneasy" : "Calm";
      if (streetPowers.follow(a,dt) || inspectStreet(a,d,noise,dt)) return;
      const busy = a.alert < 0.26 && lifeStep(a, dt);
      if (!busy) a.habit -= dt;
      if (a.habit < 0) {
        pickAct(a);
        a.wait = [3, 1.5, 2.4, 2, 1.8][a.i % 5];
        a.habit = 8 + 3 * (a.i % 5);
      }
      if (busy) a.device.visible = false;
      else if (a.detour && a.alert < .26) {
        if (walk(a,a.detour,a.pace,dt)) a.detour=null;
      } else if (a.wait > 0 && a.alert < 0.26) {
        a.wait -= a.act === "smoke" || a.act === "rest" ? dt * 0.5 : dt;
        a.phone = a.act === "phone";
        a.smoke = a.act === "smoke";
        a.stretch = a.act === "stretch";
        a.look = a.phone ? 0 : sin(a.wait * 1.7) * (a.smoke ? 0.5 : 1.7);
      } else if (a.mate && !streetPowers.drawn(a.mate) && !a.mate.dead && !a.mate.spared && a.mate.fear <= 0 && a.mate !== victim) {
        // Out with somebody: keep to their side, and stop when they stop.
        const o = a.mate, q = { x: o.x + cos(o.dir) * 0.66, z: o.z + sin(o.dir) * 0.66 }, gap = dist(a, q);
        if (gap > 2.5) walk(a, o, a.pace * 1.6, dt, true);
        else if (gap > 0.12) {
          const f = angle(a, q), s = Math.min(gap, dt * (o.speed || 0.7) * (gap > 0.5 ? 1.5 : 1.05));
          move(a, sin(f) * s, -cos(f) * s);
          a.speed = o.speed;
          a.dir += clamp(delta(o.speed ? o.dir : angle(a, o), a.dir), -dt * 6, dt * 6);
        } else a.dir += clamp(delta(angle(a, o), a.dir), -dt * 4, dt * 4);
      } else if (
        walk(a, a.points[a.next], a.pace * (a.alert > 0.26 ? 0.56 : 1), dt, true)
      ) {
        reachPoint(a, a.points[a.next]);
        a.next = (a.next + 1) % a.points.length;
      }
      if (a.alert > 0.26)
        a.look = clamp(-delta(angle(a, p), a.dir), -1.22, 1.22);
    }
  }
  a.device.visible = a.phone || a.smoke;
  if (a.device.visible) {
    a.device.material.color.setHex(a.smoke ? 0xff8a3c : 0x9bd2ef);
    a.device.scale.set(...(a.smoke ? [0.035, 0.05, 0.035] : [0.105, 0.17, 0.04]));
  }
}

// Resolve pairs after everyone moves, before posing. If a wall takes up one
// walker's share, the other yields the full distance.
function makeSpace(){
  for(let pass=0;pass<4;pass++){
    let changed=false;
    for(let i=0;i<people.length;i++){
      const a=people[i];
      if(a.dead||a.gone||a.hidden||a.spared)continue;
      for(let j=0;j<i;j++){
        const b=people[j];
        if(b.dead||b.gone||b.hidden||b.spared||Math.abs(b.x-a.x)>1||Math.abs(b.z-a.z)>1)continue;
        const d=dist(a,b), gap=(a.mate===b||b.mate===a) ? .73 : .87;
        if(d>=gap-.001)continue;
        const x=d?(a.x-b.x)/d:1,z=d?(a.z-b.z)/d:0;
        const free=o=>o!==victim&&o!==leap?.a&&!o.sitting;
        if(free(a))move(a,x*(gap-d)*.5,z*(gap-d)*.5);
        if(free(b)){const r=Math.max(0,gap-dist(a,b));move(b,-x*r,-z*r)}
        if(free(a)){const r=Math.max(0,gap-dist(a,b));move(a,x*r,z*r)}
        changed=true;
      }
    }
    if(!changed)break;
  }
}

// Investigate the last sound, never the player's live position.
function inspectStreet(a,d,noise,dt) {
  if (a.meet || a.sit>0 || a.chatting || victim || leap || a.mate) return false;
  if (!a.check && !streetPowers.silent() && d<7 && p.speed>.1 && !(elapsed<a.nextCheck) &&
      (noise>.04 || (p.low>.7 && !p.cover && Math.random()<dt*.16)) && clear(a,p,.32)) {
    a.check={time:elapsed, x:p.x,z:p.z, kind:noise>.04?"noise":Math.random()<.6?"look":"hurry"};
    a.nextCheck=elapsed+8+Math.random()*8;
    notify("Uneasy · freeze");
  }
  const q=a.check;
  if(!q)return false;
  const t=elapsed-q.time;
  if(t>2.35){a.check=null;return false}
  a.device.visible=false;
  if(t<.72){a.look=.42*sin(t*4);return true}
  if(q.kind==="noise" && dist(a,q)>1.3) walk(a,q,1.45,dt);
  else if(q.kind==="hurry") walk(a,a.points[a.next],a.pace*1.55,dt,true);
  else {
    a.dir+=clamp(delta(angle(a,q),a.dir),-dt*3,dt*3);
    a.look=clamp(-delta(angle(a,q),a.dir),-1,1);
  }
  return true;
}
