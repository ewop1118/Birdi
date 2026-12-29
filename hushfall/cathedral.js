// The nave is a separate baked room. Its gallery uses the western fire
// escape's footprint so movement, perch checks and drop physics stay shared.
const cathedral=(()=>{
  let active=false,hall,maker,phase,alarm,stageTime;
  const seal={x:0,z:-20}, loft=huntPerches[6];
  const outcomes=["Ash in the choir","Two names in iron","The unbound"];
  function bake(){
    const from=positions.length;
    box(0,-.12,-18,18,.24,17,0x373344);
    box(0,.018,-18,2.2,.03,16,0x662339);
    for(const s of [-1,1]){
      box(s*7,6,-18,.44,12,17,0x22333d);
      for(let z=-24;z< -10;z+=3){
        box(s*6.78,4,z,.52,8,.54,0x49505b);
        for(let i=0;i<9;i++)box(s*(6.46-i*.73),7+i*.47,z,.81,.63,.44,0x4e5361);
        for(let j=-2;j<=2;j++)box(s*6.71,4,z+1.45+j*.37,.12,5-Math.abs(j)*.61,.3,j%2?0x634871:0x396077);
      }
      for(let j=0;j<19;j++){
        box(s*1.27,.23,-23+j*.59,.065,.46,.065,0xccb084);
        box(s*1.27,.49,-23+j*.59,.046,.11,.046,0xffbf60);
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
    const geo=new T.BufferGeometry();
    for(const [key,src] of [["position",positions],["normal",normals],["color",colors]]){
      geo.setAttribute(key,new T.Float32BufferAttribute(src.slice(from),3));src.length=from;
    }
    hall=new T.Mesh(geo,street);scene.add(hall);
    maker={x:-1,z:-21,dir:PI,speed:0,model:person(0x401831,false,3)};
    prop(maker.model.spine,"hips",0,-.22,.14,.72,1.13,.43,0x371426);
    for(let i=-2;i<=2;i++)prop(maker.model.head,"block",i*.054,.342,0,.032,.16-.02*Math.abs(i),.033,0xe4b06a);
    lampFan(maker);
    extraGroups.push(maker.model.root);
  }
  function clearRoom(){
    if(!active)return;
    hall.visible=maker.model.root.visible=active=false;
    city.visible=posters.visible=true;
  }
  function begin(){
    if(!hall)bake();
    active=hall.visible=maker.model.root.visible=true;
    city.visible=posters.visible=false;
    cityWatch.clearAll();humanity.clear();resetLife();
    if(dogRig)dogRig.root.visible=false;
    for(const a of people) {a.model.root.visible=false;a.tag.hidden=true}
    phase=alarm=stageTime=0;
    suspicion=0;hunger=20;
    Object.assign(p,{x:0,z:-13.8,yaw:0,dir:0});
    maker.fan.visible=maker.beam.visible=true;
    maker.x=-1;maker.z=-21;
    notify("Sabine · You brought me my voice.");
  }
  function offer(){
    if(story.recalled!==3 || story.ending || story.invitation===town().night)return false;
    story.invitation=town().night;
    story.ch=5;story.room="cathedral";story.position=null;persist();
    panel("The bell has no tongue","Sabine is waiting in the cathedral. The stolen iron lets you use Pulse here, even without Mind.",[
      ["Enter the cathedral",()=>{
        story.ch=5;story.room="cathedral";story.position=null;persist();launch(5,true);
      }],["Hunt another night",humanity.finish]
    ]);
    return true;
  }
  function tick(dt){
    stageTime+=dt;
    if(hunger>=100 || elapsed>=S.night) {restart();return}
    player(dt);evolution.update();
    if(!predator.high && !leap){
      p.x=clamp(p.x,-6.18,4.6);p.z=clamp(p.z,-23.5,-13.4);
    }
    maker.dir=PI+sin(stageTime*.83)*1.44;
    pose(maker,dt);
    pointBeam(maker);
    maker.fan.material.color.setHex(0xdc4261);
    const seen=dist(p,maker)<S.beamRange && Math.abs(delta(angle(maker,p),maker.dir))<S.halfAngle &&
      !predator.high && !evolution.bats && !predator.coiled && !leap;
    alarm=clamp(alarm+(seen ? .78 : -.52)*dt);
    suspicion=alarm*100;
    if(alarm===1){
      alarm=0;hunger+=9;
      Object.assign(p,{x:0,z:-13.8,yaw:0});
      sound.scrape();notify("The bell drags you back · +9 hunger");
    }
    if(phase===0 && predator.coiled && dist(p,seal)<1.35){
      phase=1;sound.tone(181,88,.75,.2);
      notify("The seal is open. Find the hidden pulse.");
    }
    if(phase===1 && evolution.pulse && dist(p,seal)<1.6){
      phase=2;
      maker.x=-1.45;maker.z=-18;
      sound.heart(1,0);
      notify("The pulse is in the gallery. Go west.");
    }
    if(phase===3 && !leap) judgment();
  }
  function act(){
    if(phase!==2 || !predator.high || predator.moving || dist(p,loft)>3) {
      p.crouch=!p.crouch;
      return;
    }
    if(!predator.path(maker,dist(p,maker)))return notify("Move along the gallery");
    const f=angle(p,maker);
    p.dir=p.yaw=f;
    leap={a:maker,time:elapsed,x:p.x,z:p.z,tx:maker.x-.64*sin(f),tz:maker.z+.64*cos(f)};
    predator.launch(leap);phase=3;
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
    ][n]+(publicCity?"<p>Reporters crowd the steps. Tomorrow my face will be everywhere.</p>":"<p>Only the night shift sees me leave.</p>"),"Return to the quay");
  }
  function ui(){
    show($("goal"),"text","Cathedral");
    const dest=phase<2?seal:loft;
    show($("hintText"),"text",phase===0?"Snake · coil in the green ring":phase===1?"Powers · Pulse at the seal":predator.high?"Drop onto Sabine":"Jaguar · climb the brass ladder");
    show($("bearing"),"display","block");
    show($("bearing"),"transform","rotate("+delta(angle(p,dest),p.yaw)+"rad)");
    show($("action"),"text",phase===2 && predator.high?"Drop":p.crouch?"Stand":"Crouch");
    hide($("powers"),false);
    hide($("drag"),true);
    for(const a of people)hide(a.tag,true);
  }
  return {begin,clearRoom,offer,tick,act,ui,get active(){return active},get loft(){return loft}};
})();
