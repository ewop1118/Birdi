// Memories run on the first street, isolated from the current hunt clock.
const echoes=(()=>{
  const tales=[
    ["1849","Brass fare","Oren Pike","Carry the sealed fare","The fare bears a name I heard at the lair. Sabine Vey. In the cholera winter she bought the night carriages and paid the drivers in years.","Follow Sabine","I see my own bite through her eyes. She was the thing that followed me home."],
    ["1876","Black ribbon","Bea Marlow","Find the bell rope","A ribbon on a bell rope. A man named Silas waits underneath. He was the last one she made.","Cut the rope","I cut too late. The bell speaks his name and he walks into daylight against his will. Sabine keeps the ash in a watch."],
    ["1898","Pocket watch","Ivo Lind","Take the watch","A list inside the case. Night workers, each trusted with a key, a route, a name. Someone has added my shift in fresh ink.","Steal the tongue","Sabine wants an heir with access to every street. I pocket the bell’s iron tongue. Without a voice, it cannot command me."]
  ];
  // Each stop records its own approach, discovery and checkpoint.
  const runs=[
    [
      [-2,-42,"Ferry toll","The ferryman refuses the brass. “I took this same coin off a dead driver.”"],
      [2,-86,"Customs","No luggage. The passenger has declared one beating heart. Mine."],
      [-2,32,"Print shop","The printer slides an obituary under the curtain. The passenger corrects the date."],
      [2,89,"North infirmary","A nurse asks me to bring her brother home. He drove this coach last week."],
      [-2,-64,"Old stables","His coat hangs here. The cuffs have worn through. Inside is a list of fares dated thirty years from now."],
      [2,6,"Watch house","The constable holds up his lamp. In the coach mirror there’s only an empty seat."],
      [-2,82,"Widow’s gate","A hand in a black glove passes the nurse a watch. It ticks like a frightened heart."],
      [2,-74,"Ledger office","One signature on every carriage license. I hold the page to the glass."],
      [0,-94,"Open curtain","Sabine lifts her veil. “Now take the long road. I want to know who walks alone.”"]
    ],[
      [-4,18,"Ask the porter","“Silas never misses a shift. Look for his ribbon by the water.”"],
      [4,-65,"Untie ribbon","Three knots. He used to tie them in my laces so I’d have to stop and listen."],
      [-4,57,"Copy the key","The locksmith fills the print with hot lead. “The bell keepers can’t see into the side aisles.”"],
      [4,-90,"Enter tower","His boots are on the bottom stair. Still warm."],
      [-4,-29,"Lift latch","I slide the latch back between two strikes of the pendulum."],
      [4,-87,"Jam gears","The clock stops. The bell keeps counting."],
      [-4,-26,"Unchain Silas","“Don’t tell her your name.” He’s holding the chain shut from the inside."],
      [4,-89,"Cut rope","The rope comes apart in my hands. Above us someone whispers his name."],
      [-4,-24,"Lead him out","For one flight he follows me. Then light spills under the door and he turns away."]
    ],[
      [4,52,"Buy wax","The chandlers sell black wax to the cathedral. It takes a perfect impression."],
      [-4,-78,"Press the lock","One key turns the gate. Another silences the alarm."],
      [4,35,"Trade the mould","The porter wants no money. “Make it so my children can sleep through midnight.”"],
      [-4,-90,"Slip inside","Sabine is home. When the red sweep turns, cross to the other wall."],
      [4,-29,"Take watch","I find the driver’s watch next to a ledger of names."],
      [-4,-86,"Muffle chain","I feed my scarf through each link. The chain rises without a sound."],
      [4,-26,"Release pin","The iron is warm. I hear my own address through the floorboards."],
      [-4,-87,"Steal tongue","I catch it in the scarf. For the first time I hear Sabine running."],
      [4,-24,"Open postern","The key snaps. I leave half in the door to hold her here."],
      [-4,84,"Escape by ferry","I carry the iron down to the water. There’s no reflection beside mine."]
    ]
  ];
  const market=new T.Group(), keep=new T.Group(), crowd=[], guards=[], traffic=[];
  const mark={x:0,z:0,r:Infinity,act:interact}, task=[[mark],""];
  let speed, heading, risk, safeUntil, indoor, carrying, turning, nextBell;
  const stage=()=>runs[index()][story.echoStep];
  const height=()=>indoor ? 4*Math.min(3,story.echoStep-3) : 0;
  const driving=()=>index()===0;
  function streets(figure){
    extraGroups.push(market,keep);
    for(let i=0;i<12;i++){
      const a=figure([0x513b3c,0x43505b,0x81533d,0x33453b][i%4],i%4);
      a.model.root.visible=false;
      crowd.push(a);
    }
    for(let i=0;i<3;i++){
      const a=figure(0x362839,i);
      lampFan(a);a.fan.material.color.setHex(0xf23038);
      a.model.root.visible=false;guards.push(a);
    }
    lampFan(maker);maker.fan.material.color.setHex(0xf23038);
    for(let i=0;i<2;i++){
      const coach=cart.clone();
      extraGroups.push(coach);traffic.push(coach);
    }
    for(let s of [-1,1]){
      for(let z=-80;z<=80;z+=32){
        for(let k=-2;k<=2;k++)
          prop(market,"block",s*5.72,2.24,z+k*.61,1.51,.13,.61,k%2?0x8a4431:0xcba86d);
        for(let k of [-1,1])prop(market,"block",s*5.36,1.12,z+k*1.33,.08,2.24,.08,0x382a21);
        prop(market,"block",s*5.65,.48,z,1.2,.96,2.8,0x593023);
        for(let j=0;j<8;j++)prop(market,"ball",s*5.43,1.07,z-1.08+j*.3,.23,.21,.26,j%2?0xd29937:0x983829);
      }
      for(let z=-94;z<=-22;z+=6){
        prop(keep,"block",s*5.1,3,z,.52,6,.58,0x36323a);
        prop(keep,"block",s*2.65,5.1,z,5.6,.4,.5,0x563c2b).rotation.z=-s*.23;
        prop(keep,"block",s*5.54,2.8,z,1,5.6,5.95,0x29272f);
        prop(keep,"block",s*4.68,2,z,.3,.6,.31,0xffb344);
      }
    }
    prop(keep,"block",0,5.8,-58,1,.45,79,0x281b1b);
    prop(keep,"block",0,6,-58,11,.28,79,0x211b20);
    for(const s of [-1,1]){
      prop(keep,"block",s*4.9,.36,-58,.42,.72,79,0x564033);
      for(let j=0;j<18;j++){
        const z=-92+j*4;
        prop(keep,"block",s*4.92,2.65,z,.21,3.4,1.6,0x562432);
        prop(keep,"block",s*4.79,3.8,z,.1,.18,1.6,0xbb8e51);
        prop(keep,"block",s*4.79,2.8,z,.1,1.9,.13,0xbb8e51);
      }
    }
    prop(keep,"block",0,-.1,-58,11,.2,79,0x423331);
    for(let j=0;j<6;j++)prop(keep,"block",0,4.4-j*.29,-87,1.2+j*.25,.32,1.2+j*.25,0xaa7542);
    for(let i=0;i<12;i++)prop(keep,"block",0,.12+i*.21,-90-i*.4,5,.27,.43,0x6d5444);
  }

  const relic=new T.Group();
  relic.visible=false;
  extraGroups.push(relic);
  prop(relic,"block",0,.45,0,.48,.91,.52,0x543829);
  prop(relic,"block",0,.92,0,.64,.08,.6,0x906538);
  const token=prop(relic,"ball",0,1.13,0,.22,.21,.052,0xffcc68);
  const cart=new T.Group(), wheels=[], legs=[];
  cart.visible=false;extraGroups.push(cart);
  let oldStreet, walker, maker, beatAt=0;
  function build(){
    // Bake a separate historical layer with the shared city geometry builder.
    const from=positions.length;
    box(0,-.11,0,24,.2,212,0x363b3e);
    for(const s of [-1,1]){
      for(let z=-102;z<105;z+=5){
        const h=7+2*cos(z);
        box(s*9,h/2,z,5,h,5,0x493b37);
        box(s*9,h,z,5.4,.31,5,0x191d24);
        box(s*6.42,1,z,.15,2,1.26,0x291f21);
        for(let j=0;j<2;j++) for(const k of [-1,1])
          box(s*6.4,3+j*2,z+k*1.3,.14,1.14,.71,sin(j+z*k)>.27?0xffbd67:0x122130);
      }
      for(let z=-100;z<102;z+=8) {
        box(s*5.7,1.55,z,.1,3.1,.1,0x121720);
        box(s*5.7,3.26,z,.32,.44,.32,0xffc175);
        box(s*5.7,3.55,z,.51,.12,.51,0x1f2427);
      }
    }
    const geo=new T.BufferGeometry();
    for(const [name,source] of [["position",positions],["normal",normals],["color",colors]]){
      geo.setAttribute(name,new T.Float32BufferAttribute(source.slice(from),3));
      source.length=from;
    }
    oldStreet=new T.Mesh(geo,street);scene.add(oldStreet);
    prop(cart,"block",0,1.05,0,1.53,1.4,2.27,0x432630);
    prop(cart,"block",0,1.82,0,1.75,.16,2.43,0x16141c);
    prop(cart,"block",0,1.28,1.146,1.06,.63,.05,0x231922);
    for(let j=-1;j<=1;j++)
      prop(cart,"block",j*.31,1.28,1.18,.27,.46,.04,0xb17241);
    prop(cart,"block",0,.62,1.17,1.49,.07,.11,0xae8250);
    for(const s of [-1,1]){
      prop(cart,"block",s*.71,1.08,1.16,.07,1.28,.1,0x201820);
      prop(cart,"block",s*.76,1.52,1.21,.15,.28,.15,0xffc45b);
      prop(cart,"block",s*.76,1.7,1.21,.19,.08,.19,0x382521);
    }
    prop(cart,"ball",0,1,-2.55,.69,.84,1.66,0x674532);
    prop(cart,"limb",0,1.43,-3.14,.47,.97,.46,0x593623).rotation.x=-.54;
    prop(cart,"ball",0,1.82,-3.55,.44,.46,.84,0x603b28);
    for(const s of [-1,1]){
      prop(cart,"block",s*.78,1.31,0,.05,.56,1.55,0xeeb762);
      prop(cart,"block",s*.34,.76,-1.62,.07,.09,1.62,0x885a37);
      prop(cart,"block",s*.12,2.1,-3.4,.09,.23,.09,0x412617);
      for(const e of [-1,1]){
        const hub=new T.Group();hub.position.set(s*.83,.49,e*.8);
        cart.add(hub);wheels.push(hub);
        for(let j=0;j<6;j++)prop(hub,"block",0,0,0,.09,.95,.08,0x151418).rotation.x=j*PI/6;
        legs.push(prop(cart,"limb",s*.21,.49,-2.52+e*.54,.13,.96,.15,0x493021));
      }
    }
    function figure(color,index){
      const model=person(color,false,index);
      prop(model.head,"limb",0,.32,0,.44,.046,.44,0x16171e);
      prop(model.head,"limb",0,.43,0,.29,.24,.29,0x26222a);
      prop(model.spine,"hips",0,-.14,.07,.55,.65,.42,color);
      prop(model.spine,"block",0,.6,-.136,.16,.18,.06,0xe5cfb0);
      return {model,speed:0,dir:PI};
    }
    walker=figure(0x483c2c,2); maker=figure(0x381c30,3);
    streets(figure);
  }
  const index=()=>saveData.recalled||0;
  function taste(a){
    if(index()<3 && a.who?.name===tales[index()][2]){
      saveData.echoSource=a.who.name;
      notify("An older memory · return home");
    }
  }
  function offer(){
    if(index()>=3 || story.lastMemory===town().night)return false;
    const name=tales[index()][1];
    if(story.echoSource)enter();
    else panel("Lost property","Something is wedged in the lining of my coat.",[
      ["Examine "+name,enter],["Leave it",()=>{story.lastMemory=town().night;humanity.finish()}]
    ]);
    return true;
  }
  function enter(){
    story.echoStep=0;story.echoCheckpoint=null;
    room("echo");
  }
  function start(){
    if(!oldStreet)build();
    humanity.clear();
    city.visible=false;
    street.uniforms.mist.value=clothMaterial.uniforms.mist.value=.086;
    cart.visible=driving();
    story.echoStep ||= 0;
    token.material.color.setHex(index()===1?0x5b1231:0xffdc70);
    token.scale.set(index()===1?.09:.22,index()===1?.42:.21,.052);

    human.root.visible=false;
    p.model=walker.model;
    walker.model.root.visible=!driving();
    Object.assign(p,{x:0,z:92,dir:0,yaw:0});
    Object.assign(maker,{x:-3,z:-16});
    castOverride.push(maker,...crowd,...guards);
    if(story.position)Object.assign(p,story.position);
    beatAt=nextBell=0;
    sync();
    if(driving())drive(0,0,0);
    tick(0);
    say((story.echoSource||tales[index()][1])+" · Bracken Quay, "+tales[index()][0],5);
  }
  function sync(){
    const [x,z,label]=stage();
    Object.assign(mark,{x,z,label});
    indoor=!driving() && story.echoStep>=4 && story.echoStep<=8;
    carrying=index()===1 && story.echoStep>=7;
    oldStreet.visible=market.visible=!indoor;
    keep.visible=indoor;keep.position.y=height();
    relic.position.set(x,height(),z);
    relic.visible=true;
    mark.y=height()+1.35;
    maker.model.root.visible=index()===2 || (driving() && story.echoStep===8);
    maker.fan.visible=maker.beam.visible=index()===2;
    heading=p.z>z?1:-1;
    if(driving()){
      p.yaw=p.dir=heading===1?0:PI;
      Object.assign(maker,{x:2,z:-94,dir:-PI/2});
    }
    risk=speed=turning=0;
    safeUntil=roomTime+3;
  }
  function clearLayer(){
    if(!oldStreet)return;
    relic.visible=market.visible=keep.visible=false;
    for(const a of [...crowd,...guards])a.model.root.visible=false;
    for(const c of traffic)c.visible=false;
    oldStreet.visible=cart.visible=walker.model.root.visible=maker.model.root.visible=false;
    street.uniforms.mist.value=clothMaterial.uniforms.mist.value=S.fog;
    if(p.model===walker.model && human){p.model=human;human.root.visible=true;}
  }
  function closeEnough(){return dist(p,mark)<(driving()?2.75:1.6)}
  function interact(){
    walkTo=null;
    if(!closeEnough()){
      if(driving()) speed=0;
      else p.low=p.low?0:1;
      return;
    }
    if(driving() && Math.abs(speed)>.45){speed=0;return}
    if(!driving() && risk>.35)return say("Lose their gaze in the side aisle.");
    if(indoor && !quiet()){
      risk=Math.min(.95,risk+.23);
      sound.scrape();
      return say("Too loud. Work while the bell rings.");
    }
    const t=tales[index()], last=story.echoStep===runs[index()].length-1;
    const clue=stage()[3]+(last?"\n"+t[6]:story.echoStep===runs[index()].length-2?"\n"+t[4]:"");
    panel(t[0]+" · "+mark.label,clue,[[last?"Wake":indoor?"Take the stairs":"Continue",()=>{
      resetInput();
      if(last){
        story.recalled=index()+1;story.lastMemory=town().night;
        story.echoSource=null;story.echoCheckpoint=null;
        humanity.finish();return;
      }
      story.echoStep++;
      story.echoCheckpoint={x:p.x,z:p.z};
      sync();
      p.yaw=p.dir=angle(p,mark);
      if(driving())p.yaw=p.dir=heading===1?0:PI;
      savePlace();
    }]]);
  }
  function quiet(){return roomTime%5<2.2}
  function goals(){
    const close=closeEnough();
    mark.action=close?(driving() && Math.abs(speed)>.45?"Brake":indoor && !quiet()?"Wait":mark.label):
      driving()?"Brake":p.low?"Stand":"Crouch";
    const status=driving() && (p.z-mark.z)*heading<0?"Reverse to marker":driving()?"Steer · stop by marker":risk>.05?"Seen "+Math.ceil(risk*100)+"% · hide by wall":
      indoor?(quiet()?"Bell ringing · work now":"Wait for bell"):carrying?"Keep Silas close":"Use walls for cover";
    task[1]=tales[index()][0]+" · "+status+" · "+Math.ceil(dist(p,mark))+" m";
    return task;
  }
  function drive(dt,x,y){
    const desired=y>0?y*2.55:y*1.6;
    speed+=clamp(desired-speed,-dt*4,dt*2.4);
    p.x=clamp(p.x+x*dt*3.25*heading,-3.65,3.65);
    p.z=clamp(p.z-heading*speed*dt,-97,97);
    p.yaw=p.dir=heading===1?0:PI;
    p.speed=Math.abs(speed);
    turning+=speed*dt;
    cart.position.set(p.x,0,p.z);cart.rotation.y=-p.dir;
    for(const w of wheels)w.rotation.x=-turning*2;
    for(let i=0;i<legs.length;i++)legs[i].rotation.x=.47*sin(turning*3+i*PI);
    if(p.speed>.3 && roomTime>beatAt){
      beatAt=roomTime+.74/(p.speed+.4);
      sound.tone(127,49,.1,.11);sound.tone(164,55,.09,.085,.12);
    }
  }
  function patrol(a,x,z,f,dt){
    a.x=x;a.z=z;a.dir=f;a.speed=1.2;
    a.model.root.visible=Math.abs(p.z-z)<25;
    if(!a.model.root.visible)return false;
    pointBeam(a);
    return dist(a,p)<9 && Math.abs(delta(angle(a,p),f))<S.halfAngle;
  }
  function tick(dt){
    token.rotation.y=roomTime*2;
    for(let j=0;j<crowd.length;j++){
      const a=crowd[j], side=j%2?1:-1;
      if(j===0 && carrying){
        a.model.root.visible=true;a.x=p.x+.55;a.z=p.z+.76;a.dir=p.dir;a.speed=p.speed;
      }else{
        a.x=side*4.7;a.z=side*(98-(j*16+roomTime*1.1)%196);
        a.dir=side===1?0:PI;a.speed=1.1;
        a.model.root.visible=!indoor && Math.abs(a.z-p.z)<22;
      }
    }
    for(let j=0;j<traffic.length;j++){
      const c=traffic[j];
      c.position.set(driving()?0:j?1.65:-1.65,0,driving()?j?22:-25:(j?1:-1)*(100-roomTime*2.7%200));
      c.rotation.y=driving()?PI/2:j?0:PI;
      c.visible=!indoor && Math.abs(c.position.z-p.z)<30;
      if(driving() && Math.abs(c.position.z-p.z)<2.5 && p.x>-3.25 && p.x<1.95){
        p.z=c.position.z+(p.z<c.position.z?-2.55:2.55);speed=0;
        say("Coach across the road · steer around the back.",1);
      }
    }
    if(driving())return;
    let seen=false;
    for(let i=0;i<guards.length;i++){
      const t=roomTime*.53+i*2;
      seen=patrol(guards[i],2.6*sin(t), (indoor?-36-22*i:55-55*i)+5*cos(t),t*1.6,dt)||seen;
    }
    if(index()===2){
      const t=roomTime*.24;
      seen=patrol(maker,2*sin(t*2),indoor?-57+29*sin(t):65*sin(t),t*3,dt)||seen;
    }
    if(indoor && quiet() && roomTime>=nextBell){
      nextBell=roomTime+4.9;sound.tone(394,295,1.4,.16);
    }
    const covered=Math.abs(p.x)>3.55 && p.low;
    risk=clamp(risk+dt*(seen && !covered && roomTime>safeUntil?(p.low?.38:.92):-1.1));
    if(risk===1){
      Object.assign(p,story.echoCheckpoint || {x:0,z:92});
      risk=0;safeUntil=roomTime+4;
      sound.scrape();say("Spotted · back to the last safe place",3);
    }
  }
  function moveOld(f,d){
    d*=p.low?.61:.84;
    p.x=clamp(p.x+sin(f)*d,-4.6,4.6);
    p.z=clamp(p.z-cos(f)*d,indoor?-89:-97,indoor?-22:97);
  }
  function view(){
    const h=height();
    for(const a of castOverride)a.model.root.position.y+=h;
    if(driving()){
      cam.position.set(p.x,3.85,p.z+heading*6.4);
      cam.lookAt(p.x,.75,p.z-heading*6);
    }else{
      cam.position.set(p.x-3*sin(p.yaw),h+2.2,p.z+3*cos(p.yaw));
      cam.lookAt(p.x+sin(p.yaw),h+1,p.z-cos(p.yaw));
    }
    cam.updateMatrixWorld();
  }
  return {offer,taste,start,clearLayer,goals,tick,moveOld,drive,driving,view};
})();
