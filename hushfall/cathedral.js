// The nave is a separate baked room. Its gallery uses the western fire
// escape's footprint so movement, perch checks and drop physics stay shared.
const cathedral=(()=>{
  let streetWalls, crowd;
  let active=false,hall,maker,phase,alarm,stageTime;
  const loft=huntPerches[6];
  const roofs=[huntPerches[1],loft], flames=new T.Group(), flock=new T.Group();
  const routeMarks=[
    {x:-3,z:10,hint:"West chapel · coil in shadow"},
    {x:3,z:0,hint:"East chapel · coil in shadow"},
    {x:0,z:17,hint:"Crypt · Pulse at the tomb"},
    {x:0,z:-20,hint:"Choir · follow the heartbeat with Pulse"},
    roofs[0],loft
  ];
  const voices=["Nell · “I forgot my keys. Come back.”","Oren · “I saw who did it. Over here.”","Bea · “Don’t leave me in the dark.”","Ivo · “Can you hear that note?”"];
  function voiceSound(i){
    sound.tone(235+i*37,112,.48,.13,0,"triangle");
    sound.tone(154+i*25,76,.62,.1,.33,"triangle");
  }
  function imitate(who){
    const index=townsfolk.findIndex(o=>o.name===who.name);
    const i=index>=0?index%4:who.name.charCodeAt(0)%4;
    voiceSound(i);
    // A second throat enters a fraction late and falls just out of tune.
    sound.tone(241+i*37,108,.56,.045,.067,"triangle");
    if(index>=0 && index<4)return voices[index];
    const words=["I can’t feel my hands.","Help me find Biscuit!","Mind the steps. Give me a hand.","Wait! I missed the last bus."];
    return firstName(who.name)+" · “"+(words[index-4] || "Please. I can’t get up.")+"”";
  }
  let ally,ghost,friendName,deadName,blind,calm,nextCall,swarmTime,hold,ending,sceneTime;
  function nearRoof(){
    for(const r of roofs) if(dist(p,r)<(evolution.level(0)>=3?4:2.65)) return r;
    return null;
  }
  function shadow(){return elapsed<blind || Math.abs(p.x)>1.85 || p.z>14}
  function counter(name){
    if(name==="Blackout") blind=elapsed+12;
    else if(name==="Calm"){calm=elapsed+9;swarmTime=0}
    else {alarm=0;maker.z=-19;maker.x=0;nextCall=elapsed+13}
    return true;
  }
  const outcomes=["Ash in the choir","Two names in iron","The unbound"];
  function bake(){
    cameraGrid=hallGrid;
    const from=positions.length;
    extraGroups.push(flames,flock);
    box(0,-.12,5.25,16,.24,29.5,0x353442);
    box(0,.018,1,2.2,.03,22,0x662339);
    for(const side of [-1,1]){
      box(side*7,5,5,.4,10,30,0x253339);
      for(let z=-9;z<19;z+=4){
        box(side*5.35,4,z,.65,8,.65,0x515164);

        for(let j=0;j<3;j++)box(side*6.68,4,z+1+j*.6,.16,4+j%2,.52,j%2?0xc96154:0x50558b);
        box(side*4.8,1.65,z,.24,.3,.3,0xbe8158);
        prop(flames,"ball",side*4.8,1.95,z,.19,.45,.19,0xffb34a);
      }
      for(let j=0;j<5;j++){
        box(side*4,1.4,14+j*1.25,1.2,2.8,1.1,0x373743);
        for(let k=0;k<3;k++)box(side*3.36,.55+k*.85,14+j*1.25,.2,.52,.76,0x181724);
      }
    }
    box(0,3.3,17,11,.35,6,0x24252e);
    box(0,2,20,14,4,.4,0x302835);
    box(0,.42,18.65,2.5,.84,.9,0x7c7171);
    for(const r of routeMarks.slice(0,3)){
      for(let j=0;j<16;j++)box(r.x+sin(j*PI/8),.055,r.z+cos(j*PI/8),.22,.05,.22,0x87edcb);
    }
    const tower=roofs[0];
    box(tower.x,4.01,tower.z,2.86,.26,5.6,0x735646);
    for(let j=0;j<10;j++)box(tower.x-1.44,.38+j*.39,tower.z,.11,.09,.88,0xc49658);
    for(const s of [-1,1])for(const t of [-1,1])
      box(tower.x+s*1.35,7,tower.z+t*2.6,.22,6,.22,0x7b6151);
    for(let j=0;j<6;j++)box(tower.x,8-j*.26,tower.z,.8+j*.18,.28,.8+j*.18,0xba8251);
    for(let j=0;j<24;j++)prop(flock,"block",0,0,0,.37,.06,.15,j%2?0x351827:0x100e18);
    box(0,-.12,-18,18,.24,17,0x373344);
    box(0,.018,-18,2.2,.03,16,0x662339);
    for(const s of [-1,1]){
      box(s*7,6,-18,.44,12,17,0x22333d);
      for(let z=-24;z< -10;z+=3){
        box(s*6.78,4,z,.52,8,.54,0x49505b);

        for(let j=-2;j<=2;j++)box(s*6.71,4,z+1.45+j*.37,.12,5-Math.abs(j)*.61,.3,j%2?0x634871:0x396077);
      }
      for(let j=0;j<19;j++){
        box(s*1.27,.23,-23+j*.59,.065,.46,.065,0xccb084);
        prop(flames,"block",s*1.27,.49,-23+j*.59,.046,.11,.046,0xffbf60);
      }
    }
    box(0,5,-24.7,14,10,.3,0x252732);
    for(let i=0;i<24;i++){
      const f=i*PI/12;
      box(2*sin(f),5.6+2*cos(f),-24.5,.42,.46,.13,i%2?0xbc5764:0xffc471);
    }
    box(loft.x,4.01,loft.z,2.86,.26,5.6,0x735646);
    for(let j=0;j<10;j++)box(-4.11,.38+j*.39,loft.z,.11,.09,.88,0xc49658);
    for(let j=0;j<6;j++)box(0,6-j*.26,-21,1.02+j*.19,.28,1.02+j*.19,0x99734e);
    for(let j=0;j<12;j++)box(sin(j*PI/6),.06,-20+cos(j*PI/6),.22,.04,.22,0x87edcb);
    nave.build(flames);
    cameraGrid=null;
    const geo=new T.BufferGeometry();
    for(const [key,src] of [["position",positions],["normal",normals],["color",colors]]){
      geo.setAttribute(key,new T.Float32BufferAttribute(src.slice(from),3));src.length=from;
    }
    hall=new T.Mesh(geo,street);scene.add(hall);
    maker={x:-1,z:-21,dir:PI,speed:0,model:person(0x401831,false,{...defaultLook,...guestLooks[GREY]})};
    prop(maker.model.spine,"hips",0,-.22,.14,.72,1.13,.43,0x371426);
    for(let i=-2;i<=2;i++)prop(maker.model.head,"block",i*.054,.342,0,.032,.16-.02*Math.abs(i),.033,0xe4b06a);
    lampFan(maker);
    // Keep the gaze cone, remove the patrol lamp from her chest.
    for(const child of maker.model.root.children)if(child.isSprite)child.visible=false;
    ally={x:2,z:7,dir:0,speed:0,model:person(0xd38e56,false,1)};
    ghost={x:-2,z:16,dir:0,speed:0,model:person(0x709998,false,2)};
    extraGroups.push(ally.model.root,ghost.model.root);
    extraGroups.push(maker.model.root);
  }
  function clearRoom(){
    if(!active)return;
    nave.clear();
    walls.splice(0,walls.length,...streetWalls);
    for(const [a,hidden] of crowd)a.hidden=hidden;
    ally.model.root.visible=ghost.model.root.visible=flames.visible=flock.visible=false;
    hall.visible=maker.model.root.visible=active=false;
    city.visible=posters.visible=true;
  }
  function begin(){
    if(!hall)bake();
    streetWalls=walls.splice(0);
    crowd=[...people,...strollers].map(a=>[a,a.hidden]);
    for(const [a] of crowd)a.hidden=true;
    active=hall.visible=maker.model.root.visible=true;
    city.visible=posters.visible=false;
    cityWatch.clearAll();humanity.clear();resetLife();
    if(dogRig)dogRig.root.visible=false;
    for(const a of people) {a.model.root.visible=false;a.tag.hidden=true}
    phase=alarm=stageTime=blind=calm=swarmTime=hold=0;
    nextCall=6;ending=-1;
    const c=humanity.record();
    friendName=Object.keys(c.relations).find(n=>c.relations[n]==="ally");
    deadName=c.history.find(e=>e.fate==="killed")?.name;
    ally.model.root.visible=!!friendName;ghost.model.root.visible=!!deadName;
    ally.x=2;ally.speed=0;
    flames.visible=true;flock.visible=false;
    maker.model.root.scale.setScalar(1);maker.speed=0;
    suspicion=0;hunger=20;
    Object.assign(p,{x:0,z:13,yaw:0,dir:0});
    maker.fan.visible=maker.beam.visible=true;
    maker.x=-1;maker.z=-21;
    nave.enter();nextCall=13;notify("The doors close behind me.");
  }
  function offer(){
    if((echoes.count<echoes.total && story.recalled!==3) || story.ending || story.invitation===town().night || story.lastMemory===town().night)return false;
    story.invitation=town().night;
    story.ch=5;story.room="cathedral";story.position=null;persist();
    panel("The bell has no tongue","Sabine is waiting in the cathedral. The iron tongue hasn’t stopped humming since I woke with it in my hand.",[
      ["Enter the cathedral",()=>{
        story.ch=5;story.room="cathedral";story.position=null;persist();launch(5,true);
      }],["Hunt another night",humanity.finish]
    ]);
    return true;
  }
  function tick(dt){
    if(ending>=0) return curtain(dt);
    if(nave.animate(dt,flames,flock,maker,elapsed<blind,deadName))return;
    stageTime+=dt;
    if(hunger>=100 || elapsed>=S.night) {restart();return}
    player(dt);evolution.update();
    if(phase===6){if(!leap) judgment();return}
    if(!predator.high && !leap){
      p.x=clamp(p.x,p.z>14?-2.8:p.z>-10?-3.65:-5.6,p.z>14?2.8:4.6);
      p.z=clamp(p.z,-23.5,18);
    }
    if(elapsed>=nextCall){
      const voice=Math.floor(elapsed/14)%4;
      voiceSound(voice);
      nextCall=elapsed+14;
      blind=Math.max(blind,elapsed+5);
      swarmTime=elapsed+4;
      sound.scrape();
      notify("Sabine in "+(deadName && phase>=2?deadName+"’s voice · “You left me here.”":voices[voice]));
    }
    flames.visible=elapsed>=blind;
    flock.visible=elapsed<swarmTime && elapsed>=calm;
    if(flock.visible)for(let j=0;j<flock.children.length;j++){
      const m=flock.children[j], f=elapsed*4+j*2.4;
      m.scale.x=.37;
      m.position.set(p.x+1.4*sin(f),1+.68*sin(j+elapsed*5),p.z+1.4*cos(f));
      m.rotation.set(0,f,.75*sin(f*5));
    }

    if(friendName){
      ally.z=phase<2?7:phase<4?14:-10;
      ally.dir=angle(ally,maker);pose(ally,dt);
    }
    const help=friendName && dist(ally,p)<4;
    if(deadName){
      ghost.z=phase<2?3:phase<4?16:-15;
      ghost.dir=angle(ghost,p);pose(ghost,dt);
      ghost.model.root.position.y+=.17*sin(elapsed*3);
    }
    // Her pulse sweep exposes moving silhouettes during each blackout.
    const sweep=flock.visible && p.speed>1.7 && !shadow();
    const safe=(shadow() && predator.snake) || predator.high || evolution.bats || predator.coiled || elapsed<calm || help;
    const hunting=!safe && (alarm>.12 || (p.speed>2 && !predator.snake) || flock.visible);
    maker.speed=0;
    if(phase<5){
      const target=hunting?p:routeMarks[phase];
      const d=dist(maker,target);
      maker.dir=angle(maker,target)+(hunting?0:1.24*sin(stageTime*.86));
      if(d>(hunting?1.2:3.5)){
        maker.speed=hunting?(sweep?5.6:3.6):1.65;
        const step=dt*maker.speed/d;
        maker.x+=(target.x-maker.x)*step;maker.z+=(target.z-maker.z)*step;
      }
    }else{
      maker.x=-1.45;maker.z=-18+1.3*sin(stageTime);
      maker.dir=PI+sin(stageTime)*1.52;
    }
    pose(maker,dt);pointBeam(maker);
    maker.fan.material.color.setHex(0xdc4261);
    maker.beam.visible=maker.fan.visible=elapsed>=calm;
    const seen=!safe && dist(p,maker)<(shadow()?2.4:S.beamRange) &&
      Math.abs(delta(angle(maker,p),maker.dir))<S.halfAngle;
    const haunted=deadName && dist(ghost,p)<1.6 && !evolution.pulse;
    alarm=clamp(alarm+dt*(safe?-.8:seen?.49:haunted?.4:flock.visible?.22:-.48));
    suspicion=alarm*100;
    if(alarm===1){
      alarm=hold=0;hunger+=9;
      Object.assign(p,{x:0,z:phase<2?13:phase<4?10:-11,yaw:0});
      calm=elapsed+3;
      sound.scrape();notify("The bell drags you back · +9 hunger");
      return;
    }
    const near=dist(p,routeMarks[phase])<1.55;
    const ready=phase<2?predator.coiled:phase<4?evolution.pulse:phase===4 && predator.high && !predator.moving;
    hold=near && ready ? hold+dt : 0;
    if(hold>=(phase===4 && evolution.level(0)? .5:1.7)){
      phase++;hold=alarm=0;
      sound.tone(181,88,.75,.2);
      notify(["","The first wick dies. Find the east chapel.","Under the nave, a dead heart beats.",
        "Silas · Carry the sound back to the choir.","Climb the east tower. Cut the rope.",
        "The bell falls silent. Reach the west roof."][phase]);
    }
  }
  function act(){
    if(ending>=0)return;
    if(phase!==5 || !predator.high || predator.moving || dist(p,loft)>3) {
      p.crouch=!p.crouch;
      return;
    }
    if(dist(p,maker)>(evolution.level(0)>=2?7:5))return notify("Edge closer to her");
    if(!predator.path(maker,dist(p,maker)))return notify("Move along the gallery");
    const f=angle(p,maker);
    p.dir=p.yaw=f;
    leap={a:maker,time:elapsed,x:p.x,z:p.z,tx:maker.x-.64*sin(f),tz:maker.z+.64*cos(f)};
    predator.launch(leap);phase=6;
  }
  function judgment(){
    mode="judgment";
    maker.fan.visible=maker.beam.visible=false;
    const c=humanity.record(), allies=Object.values(c.relations).filter(v=>v==="ally").length;
    const heat=saveData.watch?.heat || 0;
    const free=c.score>=50 && allies>=1 && heat<75;
    const options=[["Kill Sabine",()=>finish(0)],["Join her",()=>finish(1)]];
    if(free)options.push(["Break the bond",()=>finish(2)]);
    else options.push(["Escape and rebuild trust",()=>{saveData.ch=4;saveData.room="hunt";keepTown();restart()}]);
    panel("Sabine Vey","“Say your name and I’ll give you the city.”\nHumanity "+c.score+" · Allies "+allies+" · Heat "+heat+
      (free?"\nOutside, your friends start singing over the bell.":"\nFreedom needs 50 humanity, one ally and heat below 75."),options,true);
  }
  function finish(n){
    ending=n;sceneTime=0;mode="play";resetInput();
    flock.visible=ghost.model.root.visible=false;
    Object.assign(p,{x:0,z:-16,yaw:0,dir:0});
    Object.assign(maker,{x:0,z:-18,dir:PI,speed:0});
    sound.tone([160,290,530][n],n===2?950:49,2,.18);
    notify(outcomes[n]);
  }
  function curtain(dt){
    sceneTime+=dt;
    const t=clamp(sceneTime/6);
    p.yaw=0;p.dir=0;p.speed=0;
    if(ending===0){
      p.z=-16-clamp(t*4)*1.32;
      maker.model.root.scale.setScalar(1-clamp((t-.28)*1.5));
      flames.visible=t<.3;
    }else if(ending===1){
      maker.x=1;maker.dir=0;maker.speed=p.speed=1;
      maker.z=p.z=-16-t*5;
      flames.visible=t<.85;
    }else{
      p.dir=PI;p.yaw=PI;p.speed=2;p.z=-16+t*10;
      ally.x=1.3;ally.z=p.z;ally.dir=PI;ally.speed=2;pose(ally,dt);
      flames.visible=true;
    }
    pose(p,dt);pose(maker,dt);
    if(ending===0)p.model.arms[0][0].rotation.x=2.6-1.4*clamp(t*4);
    if(ending===0 && t>.28){
      flock.visible=true;
      for(let i=0;i<flock.children.length;i++){
        const m=flock.children[i],r=(t-.28)*3;
        m.position.set(r*sin(i*7),1+r*(1+i%4),-18+r*cos(i*7));
        m.rotation.set(r*4,i,r*6);
      }
    }
    if(t===1) conclude(ending);
  }
  function conclude(n){
    const c=humanity.record(), publicCity=saveData.watch?.heat>=60;
    const ending=outcomes[n];
    saveData.ending=ending;
    saveData.ch=4;saveData.room="hunt";
    if(n===0)c.score=Math.max(0,c.score-10);
    keepTown();
    clearRoom();
    mode="end";
    menu(ending,[
      "I drive the iron through her heart. The bell cracks. Every key in her pocket fits a door in my city.",
      "I say my name. She says hers. We divide the streets before the last candle dies.",
      "My friends drown out the command. I strike the bell once, in my own name, and walk out free."
    ][n]+(publicCity?"<p>Reporters crowd the steps. Tomorrow my face will be everywhere.</p>":"<p>Only the night shift sees me leave.</p>"),"Enter the Empire");
  }
  function ui(){

    const dest=routeMarks[Math.min(phase,5)];
    const hint=phase<4?dest.hint:phase===4?"Jaguar · climb east tower, cut rope":
      dist(p,loft)>3?"Cross to west roof · Wings or descend":predator.high?"Drop onto Sabine":"Jaguar · climb west roof";
    show($("hintText"),"text",ending>=0?outcomes[ending]:hold>0?"Hold still · "+Math.ceil(hold*10)/10+" s":hint);
    if(friendName && dist(p,ally)<4) show($("goal"),"text",friendName+" draws her eye");
    else show($("goal"),"text",phase<2?"I · Chapels":phase<4?"II · Crypt":"III · Bell tower");
    show($("bearing"),"display","block");
    show($("bearing"),"transform","rotate("+delta(angle(p,dest),p.yaw)+"rad)");
    show($("action"),"text",phase===5 && predator.high && dist(p,loft)<3?"Drop":p.crouch?"Stand":"Crouch");
    hide($("powers"),ending>=0);
    if(nave.opening){
      show($("hintText"),"text","Move to skip");
      show($("bearing"),"display","none");
    }
    hide($("drag"),true);
    for(const a of people)hide(a.tag,true);
  }
  return {imitate,nearRoof,roofs,shadow,counter,get cinematic(){return active && ending>=0},get phase(){return phase},begin,clearRoom,offer,tick,act,ui,get active(){return active},get loft(){return loft}};
})();
