// Everyone else who lives here. Each person has a quarter they belong to and
// somewhere to be: a shop, a bus, a bench, a front door. They keep to the
// pavement, walk in company or alone, go inside, and come out again.
const strollers = [];
const quarters = [
  // Friday Street, where people live. The market street. Third street, where people go out.
  { x: 0, near: (o) => o.x < 9 },
  { x: 22, near: (o) => o.x > 12 && o.x < 33 },
  { x: 48, near: (o) => o.x > 37 },
];
const facing = (s) => (s > 0 ? -PI / 2 : PI / 2);
const places = [
  ...Object.entries(storefronts).map(([k, o]) => ({ do: "inside", ...o.door, dir: facing(o.s), stay: [22, 26], pull: 1.3, late: k === "late" || k === "hair" ? 1 : 0.4 })),
  ...cityDoors.map((o) => ({ do: "inside", ...o.door, dir: facing(o.s), stay: [20, 30], pull: { eat: 1.3, fun: 1, shop: 0.8, home: 1.1, work: 0.6 }[o.kind], late: { home: 2, eat: 0.7, fun: 0.7 }[o.kind] ?? 0.2 })),
  ...exits.filter((e) => e.x<56 && !(e.x > 50 && e.z < -19)).map((e) => ({ do: "inside", x: e.x, z: e.z, dir: facing(e.x < 9 ? 1 : -1), stay: [30, 40], pull: 0.9, late: 2.2 })),
  ...Object.values(storefronts).map((o) => ({ do: "browse", x: o.x + o.s * 1.25, z: o.z - o.s * 0.6, dir: facing(o.s), stay: [5, 7], pull: 0.9, late: 0.3 })),
  ...benches.map((b) => ({ do: "sit", ...b, stay: [20, 22], pull: 0.8, late: 0.4 })),
  { do: "wait", x: 52.75, z: 1.7, dir: -PI / 2, stay: [14, 22], pull: 0.9, late: 1 },
  { do: "wait", x: 52.7, z: 2.9, dir: -PI / 2, stay: [12, 20], pull: 0.7, late: 0.8 },
  { do: "listen", x: -5.1, z: 11.7, dir: -PI / 2 - 0.4, stay: [9, 12], pull: 0.8, late: 0.5 },
  { do: "eat", x: 53.45, z: 11.4, dir: PI / 2, stay: [9, 12], pull: 0.9, late: 0.7 },
  { do: "read", x: 4.2, z: -5.6, dir: PI / 2, stay: [7, 9], pull: 0.6, late: 0.2 },
  { do: "phone", x: 27.6, z: -6.0, dir: -PI / 2, stay: [8, 14], pull: 0.4, late: 0.6 },
  { do: "phone", x: -5.4, z: 21, dir: PI / 2, stay: [8, 14], pull: 0.3, late: 0.5 },
  { do: "smoke", x: 42.2, z: -6.4, dir: PI / 2, stay: [9, 12], pull: 0.5, late: 0.8 },
  { do: "smoke", x: 17.1, z: 9.2, dir: PI / 2, stay: [9, 12], pull: 0.4, late: 0.7 },
  { do: "look", x: 4.3, z: 21.5, dir: PI, stay: [6, 9], pull: 0.4, late: 0.3 },
].filter((o) => !blocked(o.x, o.z, 0.3));
places.forEach((o) => (o.q = quarters.findIndex((q) => q.near(o))));

// How the evening empties out: how many people, and where they mostly are.
const hours = [
  { n: 17, share: [0.28, 0.4, 0.32], late: 0 },
  { n: 12, share: [0.24, 0.28, 0.48], late: 0.5 },
  { n: 7, share: [0.42, 0.14, 0.44], late: 1 },
];
function cityHour() {
  if (mode !== "story" || indoors()) return null;
  const quiet = typeof daily === "undefined" ? 0 : daily.quiet();
  if (story.room === "town") return { ...hours[0], n: hours[0].n - quiet * 1.6 };
  if (story.room === "shift") return { ...hours[1], n: hours[1].n - quiet };
  if (story.room === "vigil") return { ...hours[2], n: 5 };
  if (story.room === "hunger") return { ...hours[2], n: firstHunger.crowd() };
  if (story.room !== "walk") return { ...hours[2], n: 0 };
  return { ...hours[2], n: Math.max(0, hours[2].n - quiet * 1.2) };
}
const pickFrom = (list, weight) => {
  let sum = 0;
  const w_ = list.map((o) => (sum += Math.max(0, weight(o))));
  const t = Math.random() * sum;
  return list[w_.findIndex((v) => v > t)] || list[0];
};
// Named neighbours keep their own evenings.
const evenings = {
  0: ["read", "sit", "listen"], 1: ["smoke", "inside", "wait"], 2: ["browse", "sit", "inside"], 3: ["listen", "browse", "sit"],
  4: ["eat", "phone", "wait"], 5: ["look", "smoke", "sit"], 6: ["inside", "eat"], 7: ["wait", "eat", "smoke"],
};
function makeCitizen(i) {
  const named = i < 8,
    look = named ? (i < 5 ? i : { ...defaultLook, ...townsfolk[i].look }) : strangerLook(i * 3 + 31);
  return {
    i: 60 + i, named, who: named ? townsfolk[i] : passerby(i * 3 + 1),
    x: 0, z: -99, dir: 0, speed: 0, pace: named ? routes[i][1] : 0.98 + ((i * 7) % 5) * 0.09, q: named ? [0, 2, 1, 0, 2, 0, 1, 2][i] : 0,
    model: person(0, false, look),
  };
}
function inCompany(a) {
  return a.lead || strollers.some((o) => o.on && o.lead === a);
}
function chooseHour(a, hour, first) {
  // Mostly their own street. Now and then across town.
  const taken = (o) => (typeof daily !== "undefined" && daily.still() && o.do === "inside" && o.pull < 1) || strollers.some((b) => b !== a && b.on && b.place === o && b.lead !== a),
    here = a.place,
    q = Math.random() < 0.74 ? a.q : Math.floor(Math.random() * 3),
    free = places.filter((o) => o !== here && !taken(o) && (!hour.late || o.late > 0.25) && (!inCompany(a) || o.do !== "phone"));
  return pickFrom(free, (o) => (o.q === q ? 1 : 0.05) * (o.pull * (1 - hour.late) + o.late * hour.late) * (a.named && evenings[a.i - 60].includes(o.do) ? 3.5 : 1) * (first ? 1 : clamp(dist(o, a) / 12, 0.3, 1.2)));
}
// Put the street together before anyone sees it, already in the middle of things.
function callCrowd() {
  const hour = cityHour(),
    n = Math.round(hour?.n || 0);
  if (strollers.called === n && strollers.room === story.room) return;
  strollers.called = n;
  strollers.room = story.room;
  while (strollers.length < n) strollers.push(makeCitizen(strollers.length));
  // Whoever is behind the counter or in the story tonight is not out here too.
  const away = (a) => a.named && ((story.room === "shift" && a.i < 64) || (typeof daily !== "undefined" && daily.busy(a.i - 60)));
  let left = n;
  const share = hour?.share || [1, 0, 0], quota = share.map((v) => Math.round(v * n));
  const order = strollers.slice().sort((a, b) => ((a.i * 7 + (story.day || 0) * 5) % 19) - ((b.i * 7 + (story.day || 0) * 5) % 19));
  for (const a of strollers) Object.assign(a, { on: false, lead: null, place: null, pinned: false, follow: false, state: "", path: [], dest: null, sitting: 0, phone: false, smoke: false, gesture: false });
  let last = null;
  for (let i = 0; i < 4; i++) {
    const spot = typeof daily !== "undefined" && (daily.pin(i) || firstHunger.pin(i));
    if (!spot) continue;
    while (strollers.length <= i) strollers.push(makeCitizen(strollers.length));
    const a = strollers[i];
    Object.assign(a, { on: true, pinned: true, place: spot, x: spot.x, z: spot.z, follow: false });
    arrive(Object.assign(a, { place: { ...spot, stay: [1e9, 0] } }));
    left--;
  }
  for (const a of order) {
    if (a.pinned) continue;
    if (left <= 0 || away(a)) continue;
    left--;
    a.on = true;
    if (!a.named) a.q = quota.findIndex((v) => v > 0);
    if (a.q < 0) a.q = 2;
    quota[a.q]--;
    // About a third of them are out with somebody.
    if (last && !last.pinned && !a.named && !last.named && last.q === a.q && !last.lead && a.i % 3 !== 0 && !strollers.some((o) => o.lead === last)) {
      a.lead = last;
      a.pair = a.i % 2 ? "couple" : "friends";
      a.wide = a.i % 4 === 0 ? -0.62 : 0.62;
    }
    last = a;
  }
  for (const a of strollers.filter((o) => o.on && !o.lead && !o.pinned)) {
    // Half are somewhere already, half are on the way, nobody within arm's reach.
    for (let k = 0; k < 14; k++) {
      a.place = chooseHour(a, hour, true);
      const there = Math.random() < 0.45 && a.place.do !== "inside",
        spots = nodes.filter((o) => quarters[a.q].near(o) && !roadway(o.x, o.z) && o.z < 24);
      const at = there ? a.place : spots[Math.floor(Math.random() * spots.length)];
      if (strollers.some((b) => b !== a && b.on && b.lead !== a && dist(b, at) < (k < 9 ? 5 : 2)) || dist(at, p) < 9) continue;
      Object.assign(a, { x: at.x, z: at.z, dir: Math.random() * 6 });
      if (there) arrive(a);
      else a.state = "go";
      break;
    }
    a.state ||= "go";
    if (a.z < -90) Object.assign(a, { x: a.place.x, z: a.place.z });
  }
  for (const a of strollers) if (a.on && a.lead) Object.assign(a, { ...beside(a), dir: a.lead.dir, state: "with" });
  strollers.talk = 5;
}
function clearCrowd() {
  strollers.called = -1;
  for (const a of strollers) {
    a.on = false;
    a.model.root.visible = false;
  }
}
function beside(a) {
  const l = a.lead, f = l.dir + PI / 2;
  const q = { x: l.x + sin(f) * a.wide, z: l.z - cos(f) * a.wide };
  // Narrow stretch: fall in behind.
  return blocked(q.x, q.z, 0.3) ? { x: l.x - sin(l.dir) * 0.75, z: l.z + cos(l.dir) * 0.75 } : q;
}
function arrive(a) {
  const o = a.place;
  a.state = o.do;
  a.left = o.stay[0] + Math.random() * o.stay[1];
  a.dir = o.dir;
  a.bench = o;
  if (o.do === "inside" && near(a) < 12 && sound.ctx) sound.tone(1480, 1240, 0.12, 0.018 * (1 - near(a) / 12));
}
// Leave room for each other, and for the person playing.
function giveWay(a, dt) {
  for (const o of [...strollers, p]) {
    if (o === a || (o !== p && (!o.on || o.state === "inside")) || o.lead === a || a.lead === o) continue;
    const d = dist(a, o), wide = o === p ? 0.95 : 0.85;
    if (d >= wide || d < 0.001) continue;
    // Pass on the right rather than bouncing off.
    const away = angle(o, a), f = a.speed ? away + 0.7 : away, step = dt * 2.4 * (1 - d / wide) + dt * 0.3;
    move(a, sin(f) * step, -cos(f) * step);
  }
}
function crowdStep(dt) {
  callCrowd();
  for (const a of strollers) {
    if (!a.on) continue;
    a.speed = 0;
    a.phone = a.smoke = a.gesture = false;
    a.look = 0;
    a.sitting = a.state === "sit" ? Math.min(1, (a.sitting || 0) + dt * 2.4) : 0;
    const out = a.state !== "inside" && !(a.lead && a.lead.state === "inside");
    // A cab in a hurry is the one thing everybody makes way for.
    if (cab && out && dist(a, cab) < 2.5) {
      const f = angle(cab, a);
      move(a, sin(f) * dt * 3.4, -cos(f) * dt * 3.4);
      a.speed = 3;
      continue;
    }
    if (a.follow) {
      const d = dist(a, p);
      if (!a.heel || dist(a.heel, p) > 0.8) a.heel = { x: p.x, z: p.z };
      if (d > 1.35) walk(a, a.heel, clamp(d * 1.25, 1.2, 4.4), dt);
      else a.dir += clamp(delta(p.speed > 0.2 ? p.dir : angle(a, p), a.dir), -dt * 5, dt * 5);
    } else if (a.lead) keepUp(a, dt);
    else if (a.state === "go") {
      const stuck = !cab && (lifeTime < (a.pause || 0) || (dist(a, p) < 0.95 && lifeTime >= (a.greeted || 0)));
      if (!stuck && walk(a, a.place, a.pace, dt, true)) arrive(a);
      if (stuck) a.dir += clamp(delta(angle(a, p), a.dir), -dt * 4, dt * 4);
    } else {
      a.dir += clamp(delta(a.place.dir, a.dir), -dt * 5, dt * 5);
      a.phone = a.state === "phone" || (a.state === "wait" && a.i % 2 === 0);
      a.smoke = a.state === "smoke";
      a.gesture = a.state === "eat" && sin(lifeTime * 2.2 + a.i) > 0.3;
      a.look = a.phone ? 0 : 0.4 * sin(lifeTime * 0.8 + a.i);
      if ((a.left -= dt) <= 0) {
        a.place = chooseHour(a, cityHour());
        a.state = "go";
      }
    }
    if (out && a.state !== "sit") giveWay(a, dt);
    // Neighbours look up when you come close.
    if (out && a.state !== "sit" && dist(a, p) < 3.4 && !a.lead && a.state !== "phone") a.look = clamp(-delta(angle(a, p), a.dir), -1.1, 1.1);
    const seen = out && dist(a, p) < 34;
    a.model.root.visible = seen;
    const k = castOverride.indexOf(a);
    if (seen && k < 0) castOverride.push(a);
    else if (!seen && k >= 0) castOverride.splice(k, 1);
  }
  streetTalk(dt);
}
function keepUp(a, dt) {
  const l = a.lead, q = beside(a), d = dist(a, q);
  if (l.state === "inside") {
    Object.assign(a, { x: l.x, z: l.z, path: [] });
    return;
  }
  if (l.state !== "go") {
    // Stand and face each other while one of them browses or sits.
    if (d > 0.25) walk(a, a.spot && dist(a.spot, q) < 0.3 ? a.spot : (a.spot = q), a.pace, dt);
    else a.dir += clamp(delta(angle(a, l), a.dir), -dt * 5, dt * 5);
    return;
  }
  if (d > 4) return void walk(a, a.spot && dist(a.spot, q) < 1.5 ? a.spot : (a.spot = q), a.pace * 1.7, dt);
  const f = angle(a, q), step = Math.min(d, dt * (l.speed || 1) * (d > 0.5 ? 1.5 : 1));
  move(a, sin(f) * step, -cos(f) * step);
  a.speed = step / dt > 0.2 ? l.speed || 1 : 0;
  a.dir += clamp(delta(d > 0.6 ? f : l.dir, a.dir), -dt * 8, dt * 8);
}

// ---------------------------------------------------------- What you overhear
const overheard = [
  ["Did you ever hear back about that apartment?", "No, they raised the rent again. I’m probably going to move."],
  ["Are you working tomorrow too?", "Doubles until Sunday. Pray for my feet."],
  ["I swear I spend half my paycheck on this street.", "Only half? What’s your secret?"],
  ["Did you hear those sirens last night?", "Slept through it. I sleep through everything now."],
  ["It’s supposed to rain all weekend.", "It’s been the weekend since March, then."],
  ["Your mum still doing the choir?", "She IS the choir. The rest of them are scared of her."],
  ["He said he’d call.", "He says a lot of things. He’s basically a radio."],
  ["Is that new?", "This? No. Yes. Don’t tell my sister what it cost."],
  ["We should get a dog.", "We should get a sofa first."],
  ["Did you lock the back door?", "I locked it. I checked it. I took a photo of it."],
  ["I got the second interview.", "I knew it! Was it the shoes? It was the shoes."],
  ["Have you eaten?", "I had a biscuit at four. So, no."],
  ["They’re closing the Tuesday bus.", "They’ll be closing Tuesday next."],
  ["How’s the baby sleeping?", "Like a baby. Up every two hours, furious."],
  ["You walk too fast.", "You walk like you’re being paid by the hour."],
];
const overheardLate = [
  ["I haven’t seen my neighbor in a few days.", "Probably visiting family."],
  ["Was that streetlight always broken?", "The whole row was fine on Sunday."],
  ["Let’s not cut through the alley.", "It’s two minutes quicker." ],
  ["There’s another poster up.", "Don’t read it out. Please."],
  ["Did you hear that?", "It’s a fox. It’s always a fox."],
];
function streetTalk(dt) {
  if ((strollers.talk -= dt) > 0 || storyLocked()) return;
  strollers.talk = 6 + Math.random() * 5;
  const pairs = strollers.filter((a) => a.on && a.lead && a.lead.state !== "inside" && dist(a, p) < 11 && clear(a, p, 0.01, 1.7));
  if (!pairs.length) return;
  const a = pairs[Math.floor(Math.random() * pairs.length)],
    late = (story.day || 1) > 2 && Math.random() < 0.3 + 0.08 * (story.day || 1),
    pool = late ? overheardLate : overheard,
    k = (story.said = ((story.said ?? Math.floor(Math.random() * 40)) + 1) % 210),
    [one, two] = pool[k % pool.length];
  speakUp(a, one, 3.4);
  strollers.reply = { a: a.lead, text: two, at: lifeTime + 2.6 };
}
function crowdReplies() {
  const r = strollers.reply;
  if (!r || lifeTime < r.at) return;
  strollers.reply = null;
  if (r.a.on && r.a.state !== "inside") speakUp(r.a, r.text, 3.4);
}

// ------------------------------------------------------------ Saying hello
// Anyone you meet in passing has a temper and a day of their own.
const tempers = [
  { hello: ["Evening! Mind the kerb, it’s slick.", "Lovely night. Well. It’s a night."], bye: "You take care now." },
  { hello: ["Sorry, can’t stop, the bus—", "Is that clock right? Tell me it isn’t."], bye: "Got to run!" },
  { hello: ["Oh! You made me jump.", "Do I know you? Sorry. I’m a bit on edge."], bye: "Right. Okay. Goodnight." },
  { hello: ["What?", "If you’re selling, I’m not buying."], bye: "Hm." },
  { hello: ["If you find a left glove, it’s mine. If you find a right one, I’m interested.", "I’ve walked past my own door twice. That’s a kind of exercise."], bye: "Tell your friends about me." },
  { hello: ["Mm? Sorry. Long shift.", "Is it Thursday? It feels like a Thursday."], bye: "Bed. Definitely bed." },
];
function crowdGoals() {
  if (story.room !== "town" && !(story.room === "walk" && story.ch < 3)) return [];
  let best = null, top = 2.3;
  for (const a of strollers) {
    // One greeting each. Then they have somewhere to be.
    if (!a.on || a.state === "inside" || !a.model.root.visible || lifeTime < (a.greeted || 0)) continue;
    const d = dist(a, p);
    if (d < top) {
      top = d;
      best = a;
    }
  }
  if (!best) return [];
  const a = best;
  return [{ label: isMet(a) ? firstName(a.who.name) : a.named ? "Neighbor" : "Passer-by", action: "Say hi", x: a.x, z: a.z, y: 2.2, r: 2.3, extra: true, act: () => hello(a) }];
}
const isMet = (a) => (a.i < 64 ? !!story.met?.[a.i - 60] : town().known.includes(a.who.name));
function hello(a) {
  a.dir = angle(a, p);
  p.dir = angle(p, a);
  a.greeted = lifeTime + 25;
  a.pause = lifeTime + 3.5;
  const note = typeof daily === "undefined" ? null : daily.neighbor(a.i - 60);
  if (note) return note(a);
  const t = tempers[(a.i * 5 + 1) % tempers.length], n = (a.said = (a.said || 0) + 1);
  if (n > 2) return speakUp(a, t.bye, 2.6);
  if (n === 2 && !isMet(a)) {
    town().known.push(a.who.name);
    persist();
    speakUp(a, "I’m " + firstName(a.who.name) + ", by the way. " + a.who.job[0].toUpperCase() + a.who.job.slice(1) + ".", 3.6);
    return;
  }
  speakUp(a, isMet(a) && n === 1 ? "You again. Good. I like a familiar face." : t.hello[(a.i + (story.day || 1)) % 2], 3.4);
}
