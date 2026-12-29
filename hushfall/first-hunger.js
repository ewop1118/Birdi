// Keep the legacy Hunt checkpoint at 4.
chapters.splice(3, 0, { n: 3.5, name: "First Hunger", start: "hunger" });
const firstHunger = (() => {
  const prey = [
    ["Rat", 11, 6, 24, "The drain rattles. Something small is breathing."],
    ["Pigeon", 16, 0, 14, "A wing beats twice under the railway."],
    ["Stray", 22, -9, 8, "No collar. I still check twice."],
    ["Deer", 12, -22, 3, "Yew Park. Even my shoes on the wet grass sound loud."],
  ];
  const park = new T.Group(), rigs = [], limbs = [];
  let phase, flight, timer, sip, originX, originZ, pulseAt, painAt, witness;
  const mark = { x: 0, z: 0, y: 1.2, r: 3.5, stop: 2.9, act };
  const result = [[mark], ""], waiting = [[], ""];
  function group() {
    const g = new T.Group();
    extraGroups.push(g);
    g.visible = false;
    return g;
  }
  function build() {
    // Trees grow out of the boundary masonry. The grass has no collision.
    extraGroups.push(park);
    prop(park,"block",11.5,0,-21,11,.024,7.7,0x203c35);
    for (let j = 0; j < 6; j++) {
      const x = 6.5 + j * 2, h = 3 + cos(j * 4);
      prop(park,"block",x,h/2,-25.1,.36,h,.4,0x342b2a);
      for (let k=0;k<3;k++)
        prop(park,"ball",x,h+k,-24.5,3.8-k,2.4,3.8-k,0x173c36+k*0x050700);
    }
    for (let j=0;j<64;j++)
      prop(park,"block",11.5+5*sin(j*19),.054,-21+3.6*cos(j*7),.06,.12,.06,0x446552);
    for (let i=0;i<4;i++) {
      const g = group(), bird = i===1, deer = i===3;
      rigs.push(g);
      const c = [0x907973,0x8496a8,0xad7952,0x996346][i];
      const y = deer ? .93 : i===2 ? .46 : .16;
      const parts = [];
      limbs.push(parts);
      prop(g,"ball",0,y,0,.43,.46,1,c);
      prop(g,"ball",0,y+.18,-.5,.34,.36,.41,c);
      prop(g,"block",0,y+.14,-.73,.13,.11,.19,bird?0xf9ad51:0x241e22);
      for (const side of [-1,1]) {
        prop(g,"ball",side*.13,y+.23,-.61,.054,.06,.06,0xffcd76);
        if (bird) {
          parts.push(prop(g,"ball",side*.31,y+.1,0,.51,.09,.48,0x435568));
          continue;
        }
        prop(g,"ball",side*.13,y+.36,-.44,.13,.24,.13,c);
        for (const end of [-1,1])
          parts.push(prop(g,"block",side*.14,y/2,end*.3,.078,y,.1,c));
        if (deer) for (let k=0;k<3;k++)
          prop(g,"block",side*(.1+k*.09),y+.54+k*.1,-.45,.05,.31,.05,0xd9c8a2);
      }
      if (!bird) prop(g,"block",0,y,.64,.06,.07,.58,i?c:0xd5948e).rotation.x = i ? -.56 : .13;
      g.scale.setScalar([.43,.52,.93,1.26][i]);
    }
    prop(park,"block",12.08,.13,6,.05,.27,.36,0x080e11);
  }
  function clearScene() {
    for (const g of rigs) g.visible = false;
    park.visible = false;
    if (witness) witness.model.root.visible = false;
    if (witness) witness.look = 0;
    witness = null;
  }
  function start() {
    if (!rigs.length) build();
    park.visible = true;
    human.root.visible = false;
    p.model = originalPlayer;
    p.model.root.visible = true;
    Object.assign(p,S.spawn);
    story.prey ??= 0;
    story.ache ??= 92;
    pulseAt = painAt = 0;
    witness = storyActors[0];
    Object.assign(witness,{x:17,z:-10,dir:PI,speed:0});
    castOverride.push(witness);
    next();
    if (!story.ate) panel("First Hunger", "The cheese sandwich in my pocket is still warm. My hands are cold.", [
      ["Take a bite", () => {
        story.ate = true;
        persist();
        sound.scrape();
        panel("Behind the bricks", "I retch until I taste pennies. A woman upstairs turns over in bed. I can hear the blood move in her neck. No. No people.", [
          ["Find something smaller", () => say("Stay out of lamplight. It burns.",4)]
        ]);
      }]
    ]);
  }
  function next() {
    flight = timer = sip = p.low = p.jump = 0;
    walkTo = null;
    const i = story.prey;
    witness.model.root.visible = i >= 2;
    if (i === 4) {
      phase = "choice";
      Object.assign(mark,{x:17,z:-10,r:1.7,stop:1,label:"Nell",action:"Speak"});
      return;
    }
    const [name,x,z] = prey[i];
    phase = story.carrying ? "hide" : "seek";
    if (story.carrying) {
      const [sx,sz] = hideSpots.sewer[[7,2,3,1][i]];
      Object.assign(mark,{x:sx,z:sz,r:1.5,stop:.8,label:"Drain",action:"Hide"});
    } else {
      Object.assign(mark,{x,z,r:3.5,stop:2.9,label:name,action:"Crouch"});
      say(prey[i][4]);
    }
  }
  function choose() {
    panel("Nell Ashby", (story.warned ? "“I heard the dog. Are you hurt?” " : "") + "“You left your keys. I’ve been looking all night.” She puts them in my palm. Her wrist is right there. I can’t make my fingers open.", [
      ["Let go · stay hungry", () => finish("resisted",18)],
      ["Drink a little · she remembers", () => finish("spared",0)],
      ["Drain her · she dies", () => finish("killed",-18)]
    ]);
  }
  function finish(choice, cost) {
    story.firstHuman = choice;
    story.firstCost = cost + Math.round((story.ache - 43) / 4);
    if (choice !== "resisted") {
      humanity.deed(townsfolk[0].name,choice==="killed");
      const t = town(), list = choice === "spared" ? t.spared : t.missing;
      if (!list.includes(townsfolk[0].name)) list.push(townsfolk[0].name);
    }
    story.ch = 4;
    story.room = "hunt";
    persist();
    launch(4, true);
  }
  function act() {
    walkTo = null;
    if ((phase === "choice" || phase === "hide") && !clear(p,mark,.01)) {
      walkTo = mark;
      return;
    }
    if (phase === "choice") return choose();
    if (phase === "hide") {
      rigs[story.prey].visible = false;
      story.prey++;
      story.carrying = false;
      sound.tone(170,42,.42,.18);
      next();
      savePlace();
      return;
    }
    if (phase !== "seek" || flight > 0) return;
    if (!p.low) {
      p.low = 1;
      say("Stay low. Close to 3½ metres.");
      return;
    }
    if (!clear(p,mark,.32)) { walkTo = mark; mark.stop = .45; return; }
    originX = p.x;
    originZ = p.z;
    p.dir = angle(p,mark);
    phase = "leap";
    timer = 0;
    p.speed = 0;
    sound.tone(190,65,.26,.13);
  }
  function goals() {
    if (phase === "leap" || flight > 0) {
      waiting[1] = flight ? "Stay still · let it settle" : "Pounce";
      return waiting;
    }
    if (phase === "seek") {
      mark.r = p.low ? 3.5 : Infinity;
      mark.action = p.low ? "Pounce" : "Crouch";
      result[1] = p.low ? "Approach quietly · pounce in reach" : "Crouch before approaching";
    } else if (phase === "feed") {
      mark.action = "Hold Feed";
      result[1] = "Hold Feed · " + Math.floor(sip*100) + "%";
    } else result[1] = phase === "hide" ? "Carry the remains to the drain · Hide" : "I know that heartbeat.";
    return result;
  }
  function tick(dt) {
    const i = story.prey, d = dist(p,mark);
    if (roomTime >= pulseAt) {
      sound.heart(.27+.55*clamp(1-dist(p,witness)/24),sin(angle(p,witness)-p.yaw));
      pulseAt = roomTime + .98-story.ache*.004;
    }
    witness.dir = angle(witness,p);
    witness.look = flight && i===2 ? .4*sin(roomTime*6) : 0;
    const burn = Math.max(0,lightAt(p)-.48);
    $("dread").style.boxShadow = "inset 0 0 72px rgba(255,141,65,"+burn*1.8+")";
    story.ache = Math.min(100,story.ache+burn*dt*6);
    if (burn>.14 && roomTime>painAt) {
      painAt = roomTime+4;
      sound.tone(1320,450,.28,.06);
      say("The light burns. Hunger rising.",1.8);
    }
    if (i===4) return;
    const [name,x,z,yieldAmount] = prey[i], g = rigs[i];
    g.visible = d<30 || phase==="hide";
    g.rotation.set(0,0,0);
    g.position.set(x,.06+.016*sin(roomTime*4),z);
    if (phase==="hide") {
      g.rotation.z = PI/2;
      g.position.set(p.x+.27*cos(p.dir),.74,p.z+.27*sin(p.dir));
      return;
    }
    if (phase==="leap") {
      timer += dt;
      const t = clamp(timer/.36), k = t * Math.max(0,1-.48/Math.max(.01,hypot(x-originX,z-originZ)));
      p.x = originX+(x-originX)*k;
      p.z = originZ+(z-originZ)*k;
      p.jump = .48*sin(PI*t);
      if (t===1) {
        phase = "feed";
        resetInput();
        sound.tone(105,33,.24,.4);
      }
      return;
    }
    if (phase==="feed") {
      g.rotation.z = PI/2;
      if (held.action || keys.Space || keys.KeyE) sip += dt/.95;
      if (sip>=1) {
        story.ache = Math.max(0,story.ache-yieldAmount);
        story.carrying = true;
        sound.heart(.96,0);
        next();
        say(name+" · hunger −"+yieldAmount+". It lasts less each time.");
        savePlace();
      }
      return;
    }
    if (!flight && !p.low && p.speed>.1 && d<[5,6,7,11][i]) {
      flight = 2.4;
      walkTo = null;
      if (i===2) {
        witness.dir = angle(witness,p);
        story.warned = true;
        sound.tone(110,52,.75,.19,0,"sawtooth");
        say("A growl. Nell calls out, “Who’s there?”");
      } else {
        sound.tone(i===0?1550:480,170,.28,.13);
        say(["It slips into a hole.","A rush of wings.","","It heard one footfall."][i]);
      }
    }
    flight = Math.max(0,flight-dt);
    const t = Math.min(1,flight*2,(2.4-flight)*2);
    if (i===0) {
      g.position.x += 1.08*t;
      if (t===1) g.visible=false;
    } else if (i===1) g.position.y += t*4;
    else if (i===3) g.position.x += t*3;
    else g.rotation.y = -angle(mark,p);
    for (let j=0;j<limbs[i].length;j++) {
      const limb = limbs[i][j];
      if (i===1) limb.rotation.z = (j?1:-1)*(flight?sin(roomTime*26):.15);
      else limb.rotation.x = flight ? .55*sin(roomTime*18+j*PI) : 0;
    }
  }
  function feedingPose() {
    if (phase !== "feed" && phase !== "hide") return;
    const rig = p.model;
    if (phase === "feed") {
      rig.spine.rotation.x = -.98 + .08*sin(roomTime*12);
      rig.head.rotation.x = -.36;
      rig.arms[0][0].rotation.x = .9;
    }
    rig.arms[1][0].rotation.x = phase === "feed" ? .96 : .52;
  }
  return {start, tick, pose:feedingPose, goals, clear:clearScene, busy:()=>phase==="feed" || phase==="leap"};
})();
