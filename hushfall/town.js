// The people out tonight: who they are, what they do, who they know, and what
// the town remembers from one night to the next.
const townsfolk = [
  { name: "Nell Ashby", age: 24, job: "library assistant", worry: "A candle for her dad, every night. She hasn’t missed one yet.", acts: ["phone", "look"], friend: 1 },
  { name: "Oren Pike", age: 31, job: "printer", worry: "Payday is Friday. He only had to make it to Friday.", acts: ["smoke", "look"], friend: 3 },
  { name: "Bea Marlow", age: 68, job: "retired seamstress", worry: "There’s a letter in her bag. Next door, no stamp.", acts: ["look", "rest"], friend: 0 },
  { name: "Ivo Lind", age: 57, job: "piano tuner", worry: "The florist’s radio is still playing. It was their song.", acts: ["rest", "smoke"], friend: 2 },
  { name: "Tamsin Okoye", age: 29, job: "paramedic", worry: "Two more night shifts, then the sea.", acts: ["phone", "stretch"], friend: 5 },
  { name: "Des Vale", age: 46, job: "night watchman", worry: "Biscuit won’t know the way home alone.", acts: ["smoke", "look"], friend: 4, dog: true,
    look: { body: 5, skin: 2, hair: 20, hairColor: 1, brow: 5, eye: 5, nose: 1, mouth: 0, beard: 5, wear: 4, outfit: 6, cloth: 2, eyeColor: 0 } },
  { name: "Priya Raman", age: 33, job: "baker", worry: "The ovens go on at four. Someone will wonder why they’re cold.", acts: ["stretch", "phone"], friend: 7,
    look: { body: 3, skin: 9, hair: 28, hairColor: 1, brow: 3, eye: 9, nose: 4, mouth: 0, outfit: 5, cloth: 9, eyeColor: 1 } },
  { name: "Cal Reyes", age: 38, job: "bus driver", worry: "His daughter’s violin is on layaway. One payment left.", acts: ["smoke", "phone"], friend: 6,
    look: { body: 2, skin: 10, hair: 26, hairColor: 2, brow: 1, eye: 4, nose: 7, mouth: 1, beard: 1, outfit: 4, cloth: 3, eyeColor: 0 } },
];
const passersby = [
  ["Robin Hale", "florist", "The radio’s been left on for someone."],
  ["Jules Okafor", "music teacher", "Thirty recital forms, half marked."],
  ["Kit Dunmore", "street sweeper", "Always finds the lost gloves. Always leaves them on the railings."],
  ["Noor Haddad", "pharmacist", "A spare key under a neighbor’s mat, just in case."],
  ["Remy Laurent", "line cook", "Burned a hand tonight. Laughed it off."],
  ["Quinn Abara", "student", "A bus ticket home, for the weekend."],
  ["Casey Boone", "roofer", "Owes a sister an apology. Was working up to it."],
  ["Ari Levin", "locksmith", "Checks every door on the street on the way home."],
  ["Frankie Stone", "nurse", "A voicemail saved for three years."],
  ["Sam Petrov", "tailor", "A wedding suit due on Saturday."],
];
const topics = [
  ["Cold one tonight.", "You say that every night."],
  ["Did you lock up?", "Twice. I went back and checked."],
  ["They changed the bus again.", "They hate us. I’ve always said it."],
  ["You still owe me a drink.", "I owe you two. I’m hoping you forget."],
  ["How’s your knee?", "Louder than me."],
  ["You see that cat by the bins?", "That cat owns the bins."],
  ["Walk with me to the corner?", "Go on, then."],
  ["Heard you got a raise.", "I got a lamp. They called it a raise."],
];
const rumors = [
  ["You hear about {gone}?", "Don’t. I’ve been sick about it."],
  ["{gone} never turned up for work.", "That’s not like {gone}."],
  ["They found blood by the cathedral.", "I walk past there. I walked past there."],
  ["The one from the counter said it was a vampire.", "I laughed. I keep thinking about how I laughed."],
];
function town() {
  return (saveData.town ??= { night: 1, missing: [], spared: [], known: [] });
}
function keepTown() {
  if (chapterReplay) return;
  try {
    localStorage.setItem(slot, JSON.stringify(saveData));
  } catch (e) {
    // The town forgets when the page closes.
  }
}
const firstName = (n) => n.split(" ")[0];
function isKnown(a) {
  return !!a.who && (saveData.met?.[a.i] || town().known.includes(a.who.name));
}
function learnName(a) {
  if (!a.who || isKnown(a)) return;
  town().known.push(a.who.name);
  keepTown();
  notify(a.who.name + " · " + a.who.job);
}
// Some routes pause at a bench.
const benches = [
  { x: 5.4, z: 9.5, dir: -PI / 2 },
  { x: 16.6, z: -9, dir: PI / 2 },
  { x: 28.4, z: 14.5, dir: -PI / 2 },
  { x: 54.4, z: -11, dir: -PI / 2 },
];
let chat = null,
  chatPause = 6,
  dogRig = null,
  speech = [],
  callAt = 12;
const posters = new T.Group();
scene.add(posters);
function makeDog() {
  dogRig = animal("dog");
  dogRig.x = dogRig.z = 0;
}
function posterTexture(name) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 168;
  const g = c.getContext("2d");
  g.fillStyle = "#d9cfb4";
  g.fillRect(0, 0, 128, 168);
  g.fillStyle = "#7d1f22";
  const texture = new T.CanvasTexture(c);
  typefaces.ready.then(() => {
    g.font = "25px " + typefaces.story;
    g.textAlign = "center";
    g.fillText("MISSING", 64, 29, 120);
    g.fillStyle = "#59544a";
    g.fillRect(29, 40, 70, 78);
    g.fillStyle = "#1f1d1b";
    g.beginPath();
    g.ellipse(64, 74, 16, 20, 0, 0, 7);
    g.fill();
    g.fillRect(38, 97, 52, 21);
    g.fillStyle = "#28231f";
    g.font = "19px " + typefaces.story;
    g.fillText(firstName(name), 64, 142, 120);
    g.font = "600 14px " + typefaces.ui;
    g.fillText("Please call", 64, 159);
    texture.needsUpdate = true;
  });
  return texture;
}
function hangPosters() {
  for (const m of posters.children) {
    m.material.map.dispose();
    m.material.dispose();
    m.geometry.dispose();
  }
  posters.clear();
  const names = town().missing.slice(-4),
    places = [
      [5.6, 12.4, -1], [16.4, -7.4, 1], [28.56, -8.6, -1], [41.4, 1.4, 1], [5.6, -7.4, -1], [54.56, 7.5, -1],
    ];
  if (!names.length) return;
  places.forEach(([x, z, side], i) => {
    const m = new T.Mesh(
      new T.PlaneGeometry(0.86, 1.13),
      new T.MeshBasicMaterial({ map: posterTexture(names[i % names.length]), color: 0xd6cab2 }),
    );
    m.position.set(x, 1.72, z);
    m.rotation.y = (side * PI) / 2;
    m.rotation.z = ((i * 7) % 5) * 0.02 - 0.04;
    posters.add(m);
  });
}
// Give tonight's walkers their names, and leave out the ones who are gone.
function settleTown() {
  const t = town();
  chat = null;
  chatPause = 10;
  callAt = 9;
  for (const s of speech) s.el.remove();
  speech = [];
  hangPosters();
  people.forEach((a, i) => {
    a.who = townsfolk[i];
    a.points = a.points.slice();
    if (t.spared.includes(a.who.name)) {
      a.memory = true;
      a.wary = true;
    }
  });
  const waiting=regulars.walkers(), reserved=new Set(townsfolk.map(o=>o.name));
  function visitor(seed){
    let who=waiting.shift()||passerby(seed);
    let next=4000+seed;
    while(reserved.has(who.name)||t.missing.includes(who.name))who=regulars.get(next++);
    reserved.add(who.name);
    return who;
  }
  // Someone new has taken over the route of anyone missing.
  people.forEach((a, i) => {
    if (!t.missing.includes(a.who.name) && !empire.turned(a.who.name)) return;
    removeActor(a);
    a.tag.remove();
    const [, pace, path] = routes[i],
      guest=visitor(i+t.night), n = makePerson(0, pace, path, 100 + i, guest?.look || strangerLook(i + t.night * 9));
    n.who = guest;
    n.memory=n.wary=t.spared.includes(n.who.name);
    people[i] = n;
  });
  // Friends of the missing go looking.
  for (const name of t.missing) {
    const gone = townsfolk.findIndex((w) => w.name === name),
      friend = people.find((a) => a.i === townsfolk[gone]?.friend);
    if (friend && !friend.seeking) friend.seeking = firstName(name);
  }
  // Not everybody is alone. Two friends walk home together, and see for each
  // other, and somebody is always waiting for the last bus.
  const night = t.night || 1,
    walk_ = [[52.8, 11], [52.8, -3], [43.6, -3], [43.6, 19]];
  if (night % 3 === 2) walk_.push(...walk_.splice(0, 2));
  const add = (k, pace, path) => {
    const guest=visitor(k*3+night+2), a = makePerson(0, pace, path, 90 + k, guest?.look || strangerLook(k * 7 + night * 5 + 3));
    a.who = guest;
    a.memory=a.wary=t.spared.includes(a.who.name);
    people.push(a);
    return a;
  };
  const one = add(0, 1.04, walk_), two = add(1, 1.04, walk_);
  two.mate = one;
  Object.assign(two, { x: one.x, z: one.z + 0.7 });
  const late = add(2, 1.1, [[52.7, 2.9], [52.8, -14], [52.8, 9]]);
  late.points[0].sit = 0;
  Object.assign(late, { next: 0, wait: 20, act: "phone" });
  const owner = people[5];
  if (owner?.who.dog) {
    if (!dogRig) makeDog();
    Object.assign(dogRig, { x: owner.x + 0.7, z: owner.z, owner, bark: 0, on: true });
    dogRig.root.visible = true;
  } else if (dogRig) {
    dogRig.on = false;
    dogRig.root.visible = false;
  }
  // Benches are part of the evening for a few of them.
  for (const [i, b, at] of [[3, 1, 2], [2, 2, 0], [0, 0, 1], [5, 3, 3]]) {
    const a = people[i];
    if (!a || a.i !== i) continue;
    a.points.splice(at, 0, { ...benches[b], sit: 11 + i * 2 });
  }
}
function passerby(n) {
  const t = town(),
    pool = passersby.filter(([name]) => !t.missing.includes(name)),
    chosen=pool[n % pool.length];
  if(!chosen){
    let id=10000+n;
    while(t.missing.includes(regulars.get(id).name))id++;
    return regulars.get(id);
  }
  const [name,job,worry]=chosen;
  return { name, job, worry, age: 20 + ((n * 13) % 45), acts: ["phone", "look", "smoke"] };
}
const atEase = (a) =>
  !a.dead && !a.spared && !a.gone && a !== victim && a.fear <= 0 && a.alert < 0.26 && !(a.turn > 0);
function speakUp(a, text, time = 3.2) {
  if (dist(a, p) > 15) return;
  speech = speech.filter((s) => s.a !== a || (s.el.remove(), false));
  const el = document.createElement("span");
  el.className = "tag speech";
  el.textContent = text;
  $("tags").append(el);
  speech.push({ a, el, until: elapsed + time });
}
function endChat() {
  if (!chat) return;
  for (const a of [chat.a, chat.b]) {
    a.meet = null;
    a.chatting = false;
    a.look = 0;
  }
  chat = null;
  chatPause = 13 + Math.random() * 12;
}
// What a calm person is busy with. Returns true if it replaces walking.
function lifeStep(a, dt) {
  if (a.chatting) {
    const o = chat.a === a ? chat.b : chat.a;
    a.dir += clamp(delta(angle(a, o), a.dir), -dt * 5, dt * 5);
    a.gesture = sin(elapsed * 3.1 + a.i) > 0.2;
    return true;
  }
  if (a.meet) {
    if (dist(a, a.meet) > 0.75) walk(a, a.meet, a.pace * 1.15, dt);
    return true;
  }
  if (a.sit > 0) {
    a.sit -= dt;
    a.dir = a.bench.dir;
    a.sitting = Math.min(1, (a.sitting || 0) + dt * 2.6);
    a.look = 0.35 * sin(elapsed * 0.7 + a.i);
    if (a.sit <= 0) a.sitting = 0;
    return true;
  }
  return false;
}
function stopLife(a) {
  if (a.chatting || a.meet) endChat();
  a.sit = a.sitting = 0;
  a.gesture = a.smoke = a.stretch = false;
}
function reachPoint(a, v) {
  if (v.sit) {
    a.sit = v.sit;
    a.bench = v;
  }
}
function pickAct(a) {
  const acts = a.who?.acts || ["look"];
  a.act = acts[(a.turnOf = (a.turnOf || 0) + 1) % acts.length];
}
function townTick(dt) {
  speech = speech.filter((s) => {
    if (elapsed < s.until && !s.a.dead && s.a !== victim) return true;
    s.el.remove();
    return false;
  });
  // Two people out on the same night will find a reason to stop.
  if (!chat && (chatPause -= dt) <= 0) {
    chatPause = 3;
    let best = 15;
    const calm = people.filter((a) => atEase(a) && !streetPowers.drawn(a) && !a.trip?.last && !(a.sit > 0) && dist(a, p) > 7);
    let pair = null;
    for (const a of calm)
      for (const b of calm) {
        const d = dist(a, b);
        if (a.i >= b.i || d > best || dist({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, p) < 11 || (a.last === b && elapsed - a.lastTime < 60)) continue;
        best = d;
        pair = [a, b];
      }
    if (pair) {
      const [a, b] = pair,
        mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 },
        spot = nodes.reduce((v, n) => (dist(n, mid) < dist(v, mid) ? n : v));
      const gone = town().missing.at(-1),
        lines = gone && Math.random() < 0.65
          ? rumors[Math.floor(Math.random() * rumors.length)].map((l) => l.replaceAll("{gone}", firstName(gone)))
          : topics[Math.floor(Math.random() * topics.length)];
      chat = { a, b, lines, t: 0, step: 0, wait: 0, heard: 0 };
      a.meet = { x: spot.x - 0.42, z: spot.z };
      b.meet = { x: spot.x + 0.42, z: spot.z };
      if (blocked(a.meet.x, a.meet.z, 0.33) || blocked(b.meet.x, b.meet.z, 0.33)) {
        a.meet = { x: spot.x, z: spot.z - 0.42 };
        b.meet = { x: spot.x, z: spot.z + 0.42 };
      }
    }
  }
  if (chat) {
    const { a, b } = chat;
    if (!atEase(a) || !atEase(b)) endChat();
    else if (!a.chatting) {
      chat.wait += dt;
      if (dist(a, b) < 2.4 && dist(a, a.meet) < 1 && dist(b, b.meet) < 1) {
        a.chatting = b.chatting = true;
        a.last = b;
        b.last = a;
        a.lastTime = b.lastTime = elapsed;
      } else if (chat.wait > 16) endChat();
    } else {
      chat.t += dt;
      const say = [
        [0.5, a, "Evening, " + firstName(b.who.name) + "."],
        [3.4, b, chat.lines[0]],
        [7, a, chat.lines[1]],
      ][chat.step];
      if (say && chat.t > say[0]) {
        const rumour=saveData.conscience?.voiceRumour;
        if(chat.step===1 && rumour && !rumour.told && dist(b,p)<=15 &&
           a.who.name!==rumour.name && (b.who.name===rumour.listener ||
           townsfolk[b.who.friend]?.name===rumour.name || townsfolk[a.who.friend]?.name===rumour.name)){
          const line=humanity.rumour(b.who);
          if(line){
            chat.lines=[line,"Next time, don’t answer."];
            say[2]=line;
            rumour.told=true;
          }
        }
        speakUp(say[1], say[2]);
        chat.step++;
      }
      // Listening from the dark is how you learn who they are.
      if (Math.min(dist(a, p), dist(b, p)) < 9 && clear(p, a, 0.01, 1.5)) {
        chat.heard += dt;
        if (chat.heard > 2.4 && !chat.told) {
          chat.told = true;
          learnName(b);
        } else if (chat.heard > 6 && chat.told === true) {
          chat.told = 2;
          learnName(a);
        }
      }
      if (chat.t > 11) endChat();
    }
  }
  if (elapsed > callAt) {
    callAt = elapsed + 11 + Math.random() * 8;
    const seeker = people.find((a) => a.seeking && atEase(a) && !a.chatting);
    if (seeker) speakUp(seeker, [seeker.seeking + "?", seeker.seeking + "! It’s me!", "Has anyone seen " + seeker.seeking + "?"][Math.floor(Math.random() * 3)], 2.8);
  }
  for (const a of people)
    if (a.wary && !a.saidIt && !a.dead && !a.spared && sense(a).seen && dist(a, p) < 9) {
      a.saidIt = true;
      speakUp(a, "It’s you. From before.", 3);
    }
  dogTick(dt);
}
// Biscuit goes where Des goes, and notices you first.
function dogTick(dt) {
  if (!dogRig?.on) return;
  const o = dogRig.owner,
    d = dogRig,
    mourning = o.dead,
    want = mourning ? 0.85 : 0.75;
  if (o.hidden || o.gone) {
    d.on = false;
    d.root.visible = false;
    return;
  }
  const f = o.dir + (mourning ? PI / 2 : 0.9),
    goal = { x: o.x + sin(f) * want, z: o.z - cos(f) * want },
    gap = dist(d, goal),
    step = o === victim ? 0 : Math.min(gap, dt * (o.fear > 0 ? 4.6 : 2.4));
  let moving = false;
  if (gap > 0.12 && step) {
    const g = angle(d, goal);
    move(d, sin(g) * step, -cos(g) * step);
    d.face = g;
    moving = true;
  }
  const near = dist(d, p),
    upset = near < 3.8 && (p.low < 0.6 || near < 2.2) && clear(d, p, 0.01, 0.6);
  if (upset || o === victim) d.face = angle(d, p);
  d.bark -= dt;
  if ((upset || o === victim) && d.bark <= 0) {
    d.bark = 1.1 + Math.random() * 0.7;
    const pan = 0.7 * sin(angle(p, d) - p.yaw);
    sound.tone(330, 170, 0.12, 0.17, 0, "square", pan);
    sound.puff(640, 0.1, 0.24, undefined, 1.2, pan);
    speakUp(d, "Woof!", 0.8);
    if (atEase(o) || o.alert < 0.62) o.alert = Math.min(0.5, o.alert + 0.14);
  } else if (mourning && d.bark <= 0 && near < 13) {
    d.bark = 6 + Math.random() * 4;
    sound.tone(560, 380, 0.7, 0.05, 0, "sine");
  }
  d.root.visible = near < 26;
  d.root.position.set(d.x, 0.06, d.z);
  d.root.rotation.y = -(d.face || 0);
  d.legs.forEach((m, i) => (m.rotation.x = moving ? sin(elapsed * 13 + (i % 3 ? PI : 0)) * 0.5 : 0));
  d.tail.rotation.z = upset || mourning ? 0 : sin(elapsed * 9) * 0.6;
  d.head.rotation.x = mourning ? 0.55 : 0.1;
}
function speechUI() {
  for (const s of speech) {
    const v = new T.Vector3(s.a.x, s.a.model ? 2.78 * s.a.model.body.scale.y : 1.35, s.a.z).project(cam),
      on = !refuge.inside && v.z < 1 && v.z > 0 && Math.abs(v.x) < 0.96 && clear(p, s.a, 0.01, 1.7);
    hide(s.el, !on);
    if (!on) continue;
    show(s.el, "left", clamp((v.x + 1) * 50, 13, 87).toFixed(1) + "%");
    show(s.el, "top", clamp((1 - v.y) * 50, (100 * (barBottom + 58)) / innerHeight, 80).toFixed(1) + "%");
  }
}
// While you drink, you learn what you're ending.
function lastThought(a) {
  if (!a.who || a.thought) return;
  a.thought = true;
  notify(isKnown(a) ? a.who.worry : a.who.name + ". " + a.who.worry);
  msgUntil = elapsed + 4.5;
}
// The morning after. Only a night you walk away from counts.
function morning(reason) {
  const t = town(),
    dead = people.concat(refuge.results).filter((a) => a.dead && a.who).map((a) => a.who.name),
    let_ = people.concat(refuge.results).filter((a) => a.spared && a.who).map((a) => a.who.name);
  if (reason === "Home") {
    for (const n of dead) if (!t.missing.includes(n)) t.missing.push(n);
    for (const n of let_) if (!people.some(a => a.forgot && a.who?.name === n) && !t.spared.includes(n)) t.spared.push(n);
    t.night++;
    keepTown();
  }
  const list = (names) => names.map(firstName).join(", ");
  return (
    (dead.length ? "<p>Gone &nbsp; " + list(dead) + "</p>" : "") +
    (let_.length ? "<p>Spared &nbsp; " + list(let_) + "</p>" : "")
  );
}
