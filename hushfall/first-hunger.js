// Keep the legacy Hunt checkpoint at 4.
chapters.splice(3, 0, { n: 3.5, name: "First Hunger", start: "hunger" });
const firstHunger = (() => {
  const prey = [
    ["Rat", 11, 6, 24, "The drain rattles. Something small is breathing."],
    ["Pigeon", 16, 0, 14, "A wing beats twice under the railway."],
    ["Stray", 22, -9, 8, "No collar. I still check twice."],
    ["Deer", 12, -22, 3, "Yew Park. Even my shoes on the wet grass sound loud."],
  ];
  const heads = [], trails = [
    [[11,6],[11,3],[11,8]], [[16,0],[19,1],[14,0]],
    [[22,-9],[22,-4],[21,-13]], [[12,-22],[16,-19],[15,-24],[11,-19],[13,-23]]
  ];
  let waypoint, alert, grace, facing, listening, sheltered;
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
    prop(park,"block",11.5,0,-21,15,.024,9.6,0x203c35);
    for (let j=0;j<10;j++) {
      const x=5+j*1.45, z=-25.6+.35*sin(j), h=2.8+cos(j*4);
      prop(park,"block",x,h/2,z,.28,h,.33,0x342b2a);
      for(let k=0;k<5;k++) {
        const side=k%2?1:-1;
        prop(park,"block",x+side*.38,h-.8+k*.53,z,.13,1.3,.14,0x493932).rotation.z=-side*.78;
        prop(park,"block",x+side*.85,h-.35+k*.53,z+.3*sin(k),2.4-k*.22,.76,1.9,0x173c36+k*0x040600).rotation.y=j+k;
        prop(park,"ball",x+.37*sin(k*7),.28,z+.65+.35*cos(k),.82,.5+.33*sin(k),.88,0x254838);
      }
    }
    prop(park,"ball",7,.014,-23,4,.06,2.6,0x19424a);
    for(let j=0;j<14;j++)
      prop(park,"block",7+1.5*sin(j*4),.052,-23+.75*cos(j),.46,.012,.042,0x508280);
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
      const head=new T.Group();
      heads.push(head);
      g.add(head);
      head.position.set(0,y,-.32);
      if(deer) prop(g,"block",0,y+.18,-.39,.26,.68,.27,c).rotation.x=-.48;
      prop(g,"ball",0,y-.06,.29,.46,.39,.53,c);
      prop(head,"ball",0,.18,-.18,.34,.36,.41,c);
      prop(head,"block",0,.14,-.41,.13,.11,.19,bird?0xf9ad51:0x241e22);
      for (const side of [-1,1]) {
        prop(head,"ball",side*.13,.23,-.29,.054,.06,.06,0xffcd76);
        if (bird) {
          parts.push(prop(g,"ball",side*.31,y+.1,0,.51,.09,.48,0x435568));
          continue;
        }
        prop(head,"ball",side*.13,.36,-.12,.13,.24,.13,c);
        for (const end of [-1,1])
          parts.push(prop(g,"block",side*.14,y/2,end*.3,.078,y,.1,c));
        if (deer) for (let k=0;k<3;k++)
          prop(head,"block",side*(.1+k*.09),.54+k*.1,-.13,.05,.31,.05,0xd9c8a2);
      }
      if (!bird) prop(g,"block",0,y,.64,.06,.07,.58,i?c:0xd5948e).rotation.x = i ? -.56 : .13;
      g.scale.setScalar([.43,.52,.93,1.26][i]);
    }
    prop(park,"block",12.08,.13,6,.05,.27,.36,0x080e11);
  }
  function clearScene() {
    for (const g of rigs) g.visible = false;
    if (witness) {
      originalPlayer.root.visible=true;
      street.uniforms.mist.value=clothMaterial.uniforms.mist.value=S.fog;
      dropMesh.visible=spotMesh.visible=false;
    }
    park.visible = false;
    if (witness) witness.model.root.visible = false;
    if (witness) witness.look = 0;
    witness = null;
  }
  function start() {
    if (!rigs.length) build();
    park.visible = true;
    clearBlood();
    dropMesh.visible=spotMesh.visible=true;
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
    waypoint=1; facing=alert=grace=sheltered=0; listening=false;
    flight = timer = sip = p.low = p.jump = 0;
    walkTo = null;
    const i = story.prey;
    witness.model.root.visible = i >= 2;
    if (i === 4) {
      phase = "choice";
      if (story.escort) {
        Object.assign(witness,story.nell);
        return escort();
      }
      Object.assign(mark,{x:17,z:-10,r:1.7,stop:1,label:"Nell",action:"Speak"});
      return;
    }
    const [name,x,z] = prey[i];
    phase = story.carrying ? "hide" : "seek";
    if (story.carrying) {
      const [sx,sz] = hideSpots.sewer[[7,2,3,1][i]];
      Object.assign(mark,{x:sx,z:sz,r:1.5,stop:.8,label:"Drain",action:"Hide"});
    } else {
      Object.assign(mark,{x,z,r:Infinity,stop:2.9,label:name,action:"Crouch"});
      say(prey[i][4]);
    }
  }
  const doors=[-8,-3,-1.7];
  function escort(){
    phase="escort";
    witness.dest=null;
    Object.assign(mark,{x:story.escort===3?16.6:18.8,z:doors[story.escort-1],r:Infinity,label:"Nell’s street",action:"Stay close"});
  }
  function together(){
    return dist(p,mark)<1.7 && dist(witness,mark)<.65 && clear(p,witness,.01);
  }
  function accompany(){
    if(!together()) return say("Walk beside Nell to the next pool of light.");
    if(story.escort===3) return choose();
    story.escort++;
    story.nell={x:witness.x,z:witness.z};
    story.ache=Math.max(0,story.ache-5);
    sound.heart(.95,0);
    escort();
    savePlace();
    say(story.escort===2 ? "I count the windows instead of the beats. Four. Five. Six." :
      "“You used to call me when you got in. I kept waiting.”",5);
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
    if (phase === "escort") return accompany();
    if (phase === "choice") {
      phase="talk";
      return panel("Nell", "“I’m sorry I laughed when you said somebody followed you. I walked that road tonight. I heard it too.”",[
        ["Walk her home",()=>{
          story.escort=1;
          story.nell={x:witness.x,z:witness.z};
          escort(); savePlace();
          say("She takes my arm. I can feel each beat through her sleeve.",5);
        }]
      ]);
    }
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
    if (dist(p,mark)>3.5 || !clear(p,mark,.32)) return say("Steer closer with the stick or WASD.");
    if (story.prey===3 && downwind()) return say("Wait for the wind to turn.");
    if (listening) return say("Wait for the ears to drop.");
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
      const ready=dist(p,mark)<=3.5 && clear(p,mark,.32);
      mark.action=!p.low?"Crouch":listening || (story.prey===3 && downwind() && ready)?"Freeze":ready?"Pounce":"Stalk";
      result[1]=!p.low?"Crouch before approaching":listening?"Ears up · stop moving":
        story.prey===3 ? (downwind()?"Your scent blows toward it · circle or wait":"Wind safe · stalk") :
        "Steer quietly · pounce within 3½ m";
    } else if(phase==="escort") {
      mark.action=together()?(story.escort===3?"Take keys":"Resist"):"Stay close";
      result[1]=story.escort===3?"Walk Nell to her door":"Walk beside Nell · resist the pulse";
    } else if (phase === "feed") {
      mark.action = "Hold Feed";
      result[1] = "Hold Feed · " + Math.floor(sip*100) + "%";
    } else result[1] = phase === "hide" ? "Carry the remains to the drain · Hide" : "I know that heartbeat.";
    return result;
  }
  function downwind(){
    return cos(angle(p,mark)-roomTime*.72)>.56;
  }
  function tick(dt) {
    bloodTick(dt);
    street.uniforms.mist.value=clothMaterial.uniforms.mist.value=S.fog+.043*clamp((10-hypot(p.x-12,p.z+22))/6);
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
    if (i===4) {
      if(phase==="escort" && (dist(witness,p)<3 || dist(p,mark)<1.7) && dist(witness,mark)>.45)
        walk(witness,mark,1.22,dt);
      else witness.speed=0;
      return;
    }
    const [name,,,yieldAmount] = prey[i], g = rigs[i], {x,z}=mark;
    g.visible = d<30 || phase==="hide";
    g.rotation.set(0,0,0);
    g.position.set(x,.06+.016*sin(roomTime*4),z);
    if (phase==="hide") {
      g.rotation.z = PI/2;
      if(i>=2) {
        g.rotation.set(0,-p.dir,PI/2,"YXZ");
        g.position.set(p.x+.94*cos(p.dir),1.42,p.z+.94*sin(p.dir));
      } else g.position.set(p.x+.27*cos(p.dir),.74,p.z+.27*sin(p.dir));
      return;
    }
    if (phase==="leap") {
      timer += dt;
      const t = clamp(timer/.36), k = t * Math.max(0,1-.48/Math.max(.01,hypot(x-originX,z-originZ)));
      p.x = originX+(x-originX)*k;
      p.z = originZ+(z-originZ)*k;
      p.jump = .48*sin(PI*t);
      if (t===1) {
        spray(x,.34,z,p.dir,24,2.3,1.3);
        phase = "feed";
        resetInput();
        sound.tone(105,33,.24,.4);
      }
      return;
    }
    if (phase==="feed") {
      g.rotation.z = PI/2;
      if (held.action || keys.Space || keys.KeyE) {
        if(sip<.45 && sip+dt/.95>=.45) spray(x,.22,z,p.dir+PI,13,1.4,2);
        sip += dt/.95;
      }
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
    const path=trails[i], cycle=(roomTime+i)%4.6;
    grace=Math.max(0,grace-dt);
    listening=!flight && !grace && cycle>[3.8,3.35,3.1,2.8][i] && d<8;
    const moving=p.speed>.1;
    const heard=moving && (!p.low || listening || (i===3 && downwind()) ||
      (i===1 && d<5 && cos(angle(mark,p)-facing)>.72));
    alert=clamp(alert+dt*(heard && d<[5,6,7,10][i] ? (p.low?1.55:4) : -2));
    if(!flight && !grace && alert>=1) {
      flight=[2.4,2.8,2.5,3.3][i];
      alert=0;
      listening=false;
      if(i===3) waypoint=mark.x<14?1:3;
      if(i===2) waypoint=p.z<mark.z?1:2;
      walkTo=null;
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
    const bolt=flight>0;
    let [tx,tz]=path[waypoint];
    if(i===0 && bolt){tx=12.08;tz=6}
    const gap=hypot(tx-x,tz-z);
    const stride=Math.min(gap,dt*(bolt?[5,5,4,5.3][i]:cycle<1.75?.56:0));
    if(stride>0){
      facing=atan2(tx-x,z-tz);
      mark.x+=sin(facing)*stride;
      mark.z-=cos(facing)*stride;
    }
    if(gap<.12 && !(bolt && i===0)) waypoint=(waypoint+1)%path.length;
    if(bolt){
      flight=Math.max(0,flight-dt);
      if(i===0 && gap<.18) {g.visible=false;sheltered=1}
      if(i===1) g.position.y+=Math.min(1,flight*2,(2.8-flight)*2)*4;
      if(!flight){
        grace=1.6;
        if(sheltered){mark.x=11;mark.z=6;sheltered=0}
      }
    }
    g.rotation.y=-facing;
    g.position.y+=bolt?.13*Math.abs(sin(roomTime*11)):0;
    heads[i].rotation.y=listening?.65*sin(roomTime*5):.12*sin(roomTime*3);
    heads[i].rotation.x=bolt?0:listening?.28:-.62*Math.abs(sin(roomTime*2));
    if(i===3) heads[i].position.y=.93+(listening?.45:bolt?.24:.14*sin(roomTime*2));
    for (let j=0;j<limbs[i].length;j++) {
      const limb = limbs[i][j];
      if (i===1) limb.rotation.z = (j?1:-1)*(flight?sin(roomTime*26):.15);
      else limb.rotation.x = stride ? (bolt?.72:.29)*sin(roomTime*(bolt?18:7)+(j===1||j===2?PI:0)) : 0;
    }
  }
  function feedingPose() {
    if (phase !== "feed" && phase !== "hide") return;
    const rig = p.model;
    if(phase==="hide" && story.prey>=2){
      rig.spine.rotation.z=.14;
      rig.arms[1][0].rotation.x=2.3;
      return;
    }
    if (phase === "feed") {
      rig.spine.rotation.x = -.98 + .08*sin(roomTime*12);
      rig.head.rotation.x = -.36;
      rig.arms[0][0].rotation.x = .9;
    }
    rig.arms[1][0].rotation.x = phase === "feed" ? .96 : .52;
  }
  function portrait(){
    p.model.root.visible=true;
    if(phase!=="talk" && !(phase==="escort" && together())) return;
    const f=angle(witness,p)+.72;
    p.model.root.visible=false;
    cam.position.set(witness.x+1.28*sin(f),1.59,witness.z-1.28*cos(f));
    cam.lookAt(witness.x,1.52,witness.z);
    cam.updateMatrixWorld();
  }
  return {portrait,start, tick, pose:feedingPose, goals, clear:clearScene, busy:()=>phase==="feed" || phase==="leap"};
})();
