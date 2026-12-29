// Memories run on the first street, isolated from the current hunt clock.
const echoes=(()=>{
  // Year, what brings it back, whose blood wakes it, where, and what it teaches.
  // The first teaches nothing. It only shows me that the fare still works.
  const tales=[
    ["1849","Brass fare","Oren Pike","Bracken Quay, the cholera winter"],
    ["1861","Lamp hook","Nell Ashby","Bracken Quay, lighting-up time"],
    ["1876","Black ribbon","Bea Marlow","Bracken Quay, under the bells"],
    ["1888","Playbill","Cal Reyes","Bracken Quay, outside the Alhambra"],
    ["1893","Ward book","Tamsin Okoye","Bracken Quay, the smallpox beds"],
    ["1898","Pocket watch","Ivo Lind","Bracken Quay, a clockmaker’s"]
  ];

  const cart=new T.Group(), wheels=[], legs=[];
  cart.visible=false;extraGroups.push(cart);
  let winter, walker, maker, beatAt=0, cartZ=-2, bellAt=0, ride=-1, spoke=0;
  // The drive: steps 4 to 7 are the way to each door, 8 is the last stretch.
  let cartX=-1.8, pace=0, steer=0, urge=0, shied=0, wasLit=null;
  const road=new T.Group(), others=[], waiting=[], hazards=[];
  road.visible=false;extraGroups.push(road);
  const posts=[];
  for(let z=20;z>=-228;z-=8)for(const s of [-1,1])posts.push(new T.Vector2(s*5.3,z));
  const LAST=8, driving=()=>story.echoStep>3 && story.echoStep<LAST;
  const doors=[
    {z:-48,side:1,name:"Ferry toll",hint:"The ferry toll, by the water",who:"The ferryman",
      words:"He holds the brass up to his lantern and hands it straight back. “I had this same one off the last driver,” he says. “It was warm then, too.”",
      picks:[["“Where’s he now?”","“He got to the other side.” He lifts the bar. He doesn’t say which side he means."],["Drive on","He lifts the bar without being asked. He looks at the horse, and not at the carriage."]]},
    {z:-94,side:-1,name:"Infirmary",hint:"The infirmary. There’s a lamp at the gate",who:"The nurse at the gate",
      words:"“My brother drove this last week,” she says. “If you see him, would you send him home?” There’s a coat on the hook by Josiah’s knee. He’d thought that it was the company’s.",
      picks:[["“I’ll tell him.”","She thanks him. She’s the first person who’s thanked him since the straw went down."],["Give her the coat","The cuffs have worn through. She folds it over her arm as if there were somebody in it."]]},
    {z:-138,side:1,name:"Watch house",hint:"The watch house. He’ll want to see in",who:"The constable",
      words:"He puts his lamp to the window and wishes the lady a good evening. There’s a mirror on the doorpost behind him. It’s got the constable in it, and the carriage door, and an empty seat.",
      picks:[["Look at the road","“All in order,” says the constable. He wipes his hand down his coat, and he doesn’t know why."],["Look in the mirror","Something looks up, out of nothing, to see who’s looking. Josiah finds that he’d rather watch the road."]]},
    {z:-184,side:-1,name:"Hotel",hint:"The hotel. Somebody’s been sent for",who:"The hotel door",
      words:"A lad of about twenty comes down the steps with a tray-cloth over his arm. “A lady’s asked for me,” he says. He’s combed his hair for it. The carriage door opens before he gets there.",
      picks:[["Say nothing","He says good evening to Josiah. Nobody ever does. Then the springs dip."],["“Go back in, son.”","“It’s all right,” says the lad. “She said you’d say that.” Then the springs dip."]]}
  ];
  const soot=new T.Group();
  soot.visible=false;extraGroups.push(soot);
  function layer(from){
    const geo=new T.BufferGeometry();
    for(const [name,source] of [["position",positions],["normal",normals],["color",colors]]){
      geo.setAttribute(name,new T.Float32BufferAttribute(source.slice(from),3));
      source.length=from;
    }
    const m=new T.Mesh(geo,street);
    scene.add(m);
    return m;
  }
  function build(){
    // Bake a separate historical layer with the shared city geometry builder.
    const from=positions.length;
    // The cholera winter: straw laid to quieten the wheels, a cart nobody looks
    // at, and a chalk cross on every door that has it inside.
    for(let i=0;i<46;i++) box(2.6*sin(i*7.1),.012,-24+i*1.05,.5+.4*sin(i),.012,.16,i%2?0x7d6c45:0x655739,i*1.3);
    for(const [s,z] of [[-1,13],[1,8],[-1,3],[1,-2],[1,-12],[-1,-17],[-1,-7]])
      for(const e of [-1,1]) for(let k=-3;k<4;k++) box(s*6.32,1.42+k*.07*1.2,z+e*k*.065,.03,.085,.075,0xd8d6c8);
    box(4.9,.72,-4.6,1.1,.09,2.3,0x3d2c21);
    for(const e of [-1,1]) box(4.9+e*.52,.42,-4.3,.08,.84,.84,0x2a1f1a);
    for(let i=0;i<3;i++) box(4.72+i*.18,.9+i*.06,-4.6+.2*sin(i*3),.42,.27,1.72,[0x8d8a7c,0x7c7a70,0x99958a][i]);
    for(let i=0;i<9;i++) box(-5.6,.22,-19+i*4.4,.5,.44,.42,0x3f3026,i);
    winter=layer(from);
    prop(cart,"block",0,1.05,0,1.53,1.4,2.27,0x432630);
    prop(cart,"block",0,1.82,0,1.75,.16,2.43,0x16141c);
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
        for(let j=0;j<20;j++){
          const f=j*PI/10;
          prop(hub,"block",0,.448*cos(f),.448*sin(f),.145,.1,.155,0x17151a).rotation.x=f;
          prop(hub,"block",s*.075,.425*cos(f),.425*sin(f),.026,.048,.14,0x986f4b).rotation.x=f;
        }
        for(let j=0;j<5;j++)prop(hub,"block",0,0,0,.062,.85,.044,0x724c32).rotation.x=j*PI/5;
        prop(hub,"limb",0,0,0,.2,.26,.2,0xbc8b55).rotation.z=PI/2;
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
    // The same face, the same hat. The coat is only longer.
    walker=figure(0x483c2c,2);
    prop(walker.model.head,"ball",0,.1,.05,.36,.36,.36,0x3a2c22);
    prop(walker.model.spine,"block",0,.52,.0,.44,.12,.4,0x6b3b33);
    maker={model:person(0,false,{...defaultLook,...guestLooks[GREY]}),speed:0,dir:PI};
    prop(maker.model.spine,"skirt",0,-.5,.02,.74,.98,.7,0x4a464f);
    prop(cart,"block",0,2.32,-1.02,1.3,.07,.55,0x2b1a14);
    prop(cart,"block",0,1.92,-1.32,1.2,.5,.06,0x2b1a14);
    for(const s of [-1,1]){
      prop(cart,"block",s*.86,1.82,-1.18,.12,.3,.14,0x181310);
      prop(cart,"block",s*.88,1.82,-1.18,.13,.19,.09,0xffd27a);
      // Whoever is inside doesn't move with the road.
      prop(cart,"ball",s*.815,1.42,.3,.03,.24,.2,0x2a1a18);
      prop(cart,"block",s*.815,1.18,.3,.03,.3,.42,0x2a1a18);
      prop(cart,"block",s*.79,.86,0,.02,.13,1.3,0xb8935a);
    }
    // What's on the road tonight, and who's waiting at the doors.
    [-20,-32,-62,-78,-108,-122,-154,-168].forEach((z,i)=>{
      const x=[1.5,-2.1,-1.2,2.2,.4,-2.3,2,-.6][i], g=new T.Group();
      g.position.set(x,0,z);road.add(g);hazards.push({x,z,w:.75});
      if(i%2){
        prop(g,"block",0,.72,0,1.15,.12,1.9,0x5a4028);
        for(const s of [-1,1]){prop(g,"limb",s*.6,.42,.2,.84,.1,.84,0x2d2119).rotation.z=PI/2;prop(g,"block",s*.42,.72,1.4,.08,.08,1.2,0x5a4028);}
        for(let j=0;j<5;j++)prop(g,"ball",.3*sin(j*5),.94+.05*(j%2),-.6+j*.3,.5,.36,.46,[0x8d8a7c,0x6f6a58][j%2]);
      }else for(const [bx,bz] of [[0,0],[.62,.35],[-.4,.62]]){
        prop(g,"limb",bx,.46,bz,.6,.92,.6,0x5b3f28);
        for(const y of [.2,.72])prop(g,"limb",bx,y,bz,.64,.07,.64,0x2a2522);
      }
      prop(g,"block",.1,1.12,0,.16,.22,.16,0xffc566);
    });
    for(const d of doors){
      const g=new T.Group();g.position.set(d.side*5.9,0,d.z-1);road.add(g);
      prop(g,"block",0,3.02,0,.9,.5,1.9,0x20242b);
      prop(g,"block",-d.side*.5,3.02,0,.06,.34,1.6,0xffd27a);
      for(const e of [-1,1])prop(g,"block",-d.side*.1,1.4,e*.86,.16,2.8,.16,0x3f3026);
    }
    for(let i=0;i<2;i++){
      const coach=cart.clone();coach.rotation.y=PI;coach.visible=false;
      extraGroups.push(coach);others.push({coach,x:1.9,z:0});
    }
    const callers=[
      {hair:24,hairColor:9,skin:5,outfit:6,cloth:3,wear:0,beard:5,body:5},
      {hair:16,hairColor:2,skin:8,outfit:0,cloth:5,wear:0,body:3},
      {hair:26,hairColor:1,skin:2,outfit:6,cloth:1,wear:0,beard:3,body:2},
      {hair:30,hairColor:4,skin:3,outfit:9,cloth:1,wear:0,beard:0,body:1}
    ];
    callers.forEach((o,i)=>{
      const a={model:person(0,false,{...defaultLook,extra:0,...o}),speed:0,dir:PI}, {head,spine}=a.model;
      if(i===1){
        prop(spine,"skirt",0,-.5,.02,.74,.98,.7,0x3c4a5c);
        prop(spine,"block",0,.2,-.2,.3,.6,.05,0xe9e6da);
        prop(head,"ball",0,.3,.03,.38,.2,.38,0xe9e6da);
      }else if(i<3){
        prop(head,"limb",0,.32,0,.44,.046,.44,0x16171e);
        prop(head,"limb",0,.43,0,.29,.24,.29,0x26222a);
      }
      if(i===3)prop(a.model.arms[0][1],"block",0,-.2,-.06,.2,.34,.24,0xe9e6da);
      a.model.root.visible=false;waiting.push(a);
    });
    for(let i=0;i<34;i++) prop(soot,"block",0,0,0,.035,.035,.035,i%4?0xd9dad6:0x4a4a4c).userData.at=[9*sin(i*9.1),(i*.37)%5,9*cos(i*5.3)];
  }
  // Saves from when there were three memories keep the first, and see the rest.
  const index=()=>saveData.memories ??= saveData.recalled ? 1 : 0;
  const due=()=>index()<tales.length;
  function taste(a){
    if(due() && !saveData.longNight?.step && a.who?.name===tales[index()][2]){
      saveData.echoSource=a.who.name;
      notify("An older memory · return home");
    }
  }
  const found=[null,
    ["A lamp hook","The fare’s warm again. There’s something else in the lining with it that wasn’t there this morning: a brass hook, thumb-long, off the end of a lamplighter’s pole. It smells of gas."],
    ["A black ribbon","There’s a ribbon wound round the fare. Black velvet, frayed at one end, where it’s been pulled out of somebody’s hands or off something heavy."],
    ["A playbill","The fare’s wrapped in paper tonight. TONIGHT ONLY, it says. THE VANISHING GENTLEMAN. Somebody’s torn the date off."],
    ["A ward book","A nurse’s notebook, in my coat, in a pocket I’ve emptied twice. Ruled in red. Half the names in it have a gap where the ink goes round something."],
    ["A pocket watch","It’s ticking. I haven’t wound it. When I hold it up to the fare the two of them get warm together, and then they get hot."]
  ];
  function offer(){
    if(!due() || story.leftAt===town().night)return false;
    if(index()===0) fareOffer();
    else panel(found[index()][0],found[index()][1]+(story.echoSource?" It started after "+firstName(story.echoSource)+".":""),[
      ["Close my hand on it",()=>{sound.heart(.9,0);sound.tone(98,96,2.4,.16);enter()}],
      ["Leave it in the coat",leave]
    ]);
    return true;
  }
  const leave=()=>{story.leftAt=town().night;humanity.finish()};
  // The fare she left on the bar. It is the only thing in the coat that isn't mine.
  function fareOffer(){
    const fed=story.echoSource?" It’s been warm since last night. Since Oren.":" Tonight it’s warm.";
    panel("The brass fare",(noted("fare")
      ?"It’s been in my coat since Friday. The woman in grey left it on the bar where a tip would go, and I never spent it, because where would you?"
      :"There’s a brass token in the lining of my coat. I don’t know how long it’s been there. An old carriage fare, worn as smooth as a sweet.")
      +fed+" There’s writing round the rim that I’d swear is new. GOOD FOR ONE NIGHT.",[
      ["Close my hand on it",()=>{
        sound.heart(.9,0);
        sound.tone(98,96,2.4,.16);
        enter();
      }],
      ["Leave it in the coat",leave]
    ]);
  }
  function enter(step=0){
    story.echoStep=step;
    room("echo");
    showDay(tales[index()][0],tales[index()][3]);
  }
  function start(){
    if(!winter){build();walker.model.root.visible=maker.model.root.visible=false}
    // The carriage night runs a long way. Everything else keeps the usual reach.
    cam.far=index()?110:330;cam.updateProjectionMatrix();
    humanity.clear();
    city.visible=false;
    street.uniforms.mist.value=clothMaterial.uniforms.mist.value=.086;
    duskLight(0);
    periods.enter(index(),layer);winter.visible=index()===0;
    human.root.visible=false;
    document.body.classList.add("memory");
    ride=-1;spoke=0;bellAt=3;
    if(index()>0) return witness.begin(index());
    p.model=walker.model;
    walker.model.root.visible=maker.model.root.visible=true;
    Object.assign(p,{x:0,z:15,dir:0,yaw:0});
    Object.assign(maker,{x:-3,z:-16});
    castOverride.push(maker);
    beatAt=0;cart.visible=true;
    {
      const step=story.echoStep;
      soot.visible=road.visible=true;
      wasLit??=nearLamps.slice();
      pace=steer=urge=shied=0;cartX=-1.8;
      cartZ=step===0?60:step===1?24:step>4?doors[step-5].z:-2;
      waiting.forEach((a,i)=>{
        const d=doors[i];
        Object.assign(a,{x:d.side*4.7,z:d.z-1,dir:-d.side*PI/2,speed:0});
        a.model.root.visible=true;
      });
      castOverride.push(...waiting);
      if(step>=LAST)ride=0;
      Object.assign(p,{x:-1.2,z:19,yaw:0,dir:0});
      Object.assign(maker,{x:-3.35,z:-1.2,dir:.4,speed:0});
      maker.model.root.visible=step===2;
      if(!step) say("These aren’t my hands. They’re cracked, and there’s rein-leather in the cracks.",8);
    }
  }
  function clearLayer(){
    document.body.classList.remove("memory");
    p.sitting=0;
    if(!winter)return;
    witness.clear();
    cam.far=110;cam.updateProjectionMatrix();
    soot.visible=road.visible=false;ride=-1;p.jump=0;
    for(const o of others)o.coach.visible=false;
    for(const a of waiting)a.model.root.visible=false;
    if(wasLit)for(let i=0;i<10;i++)nearLamps[i]=wasLit[i];
    wasLit=null;
    periods.clear();
    firstUse.reset();
    winter.visible=cart.visible=walker.model.root.visible=maker.model.root.visible=false;
    street.uniforms.mist.value=clothMaterial.uniforms.mist.value=S.fog;
    if(human && p.model!==human && !human.root.visible){p.model=human;human.root.visible=true;}
  }
  // Back to the side door, with the thing still in my hand.
  function wakeUp(name,lines){
    longNight.complete(index());
    story.memories=index()+1;
    story.lastMemory=town().night;
    story.echoSource=null;
    story.echoStep=0;
    delete story.echoPart;
    sound.tone(98,196,.5,.1);
    room("bar");
    showDay(name,"The side door, after work");
    const next=()=>{
      const line=lines.shift();
      if(line) panel(line[0],line[1],[[line[2],next]]);
      else humanity.finish();
    };
    next();
  }

  // ------------------------------------------------------------ 1849
  // Josiah Pike drives nights. His girl is ill. Somebody offers him a job.
  function driver(){
    const step=story.echoStep, on=(n)=>()=>{story.echoStep=n;savePlace()};
    if(step===0) return goal(-5,13,"His door",()=>{
      sound.tone(190,120,.07,.2);sound.tone(190,120,.07,.2,.32);
      panel("His door","There’s a chalk cross on it. He knocks twice, so that they’ll know it’s only him, and he doesn’t go in. “She’s kept some water down,” says his wife, through the wood. “Go to work, Josiah.”\nSeven crosses on this street. I count them because he’s counting them.",[["Go to work",()=>{
        cartZ=24;on(1)();
        say("Wheels, behind me. No bell. There’s always a bell.",6);
      }]]);
    },"He wants to go home first");
    if(step===1){
      if(cartZ>-1.9) return [[],"Something’s coming up the street"];
      return goal(-.35,-1.4,"Carriage",()=>{
        panel("The carriage door","S. VEY · NIGHT CARRIAGES. The gold’s still wet. It’s snowing soot, and everything alive on this street is smoking at the mouth. The horse isn’t.",[["Look up",()=>{
          maker.model.root.visible=true;
          on(2)();
          p.dir=p.yaw=angle(p,maker);
          sound.scrape();
          say("Grey coat. I know that hat.",5);
        }]]);
      },"Whose carriage is it?");
    }
    if(step===2) return goal(maker.x,maker.z,"The woman in grey",()=>{
      maker.dir=angle(maker,p);p.dir=angle(p,maker);
      panel("The woman in grey","“You work nights, Mr. Pike. I like people who work nights. Nobody asks them where they’ve been.” She has my customer’s voice. She’s got my customer’s gloves on. “How old is she, the one who’s ill?”",[
        ["“Six.”",()=>offerJob("“Six,” she says, as if it were a price. “I can’t make her well. I can give her forty more years to be ill in, if that’s any use to you.”")],
        ["“How do you know that?”",()=>offerJob("“There’s a cross on your door, and you knocked instead of going in.” She isn’t unkind about it. “I can’t make her well. I can give her years. I’ve got such a lot of them.”")]
      ]);
    },"She’s been waiting for him");
    if(step===3) return goal(-.6,-3.4,"Box seat",()=>{
      resetInput();
      sound.tone(210,140,.12,.16);
      on(4)();
      say("Four doors to call at. Steer left and right. Push on to go faster, pull back to slow her.",6);
    },"Take the reins");
    if(driving()) return [[],doors[step-4].hint+" · "+Math.max(0,Math.ceil(cartZ-doors[step-4].z))+" m"];
    return [[{x:p.x,z:p.z,y:2,r:Infinity,quiet:true,label:"Behind",action:"Look back",act:()=>arrive_(true)}],"“You don’t turn round, Mr. Pike.”"];
  }
  // The horse stops at the door by herself. She's done this before.
  function callAt(i){
    const d=doors[i];
    pace=0;resetInput();
    sound.tone(230,150,.14,.14);
    waiting[i].dir=angle(waiting[i],p);
    panel(d.who,d.words,d.picks.map(([label,reply])=>[label,()=>panel(d.who,reply,[["Drive on",()=>{
      story.echoStep++;
      if(story.echoStep===LAST){ride=0;spoke=0;waiting[i].model.root.visible=false}
      savePlace();
    }]])]));
  }
  function driveOn(dt){
    const i=story.echoStep-4, d=doors[i], left=cartZ-d.z;
    const want=Math.min(clamp(3.7+urge*2.1,1.6,5.8),.5+left*.9);
    pace+=clamp(want-pace,-dt*7,dt*2.2);
    if(roomTime<shied)pace=Math.min(pace,.9);
    cartX=clamp(cartX+steer*Math.min(1,pace/2.4),-3.5,3.5);
    steer=urge=0;
    // She draws in to the right kerb for the last few yards, past any traffic.
    if(left<10)cartX+=(d.side*1.7-cartX)*Math.min(1,dt*.9);
    // Swerve or be swerved. Nothing here can stop her for good.
    for(const o of [...hazards,...others]){
      if(o.coach && (!o.coach.visible || left<12))continue;
      const dx=cartX-o.x, near=o.z-cartZ;
      if(Math.abs(dx)<(o.w||.85)+.85 && near>-(o.coach?6.4:4.6) && near<1.6){
        cartX=clamp(cartX+(dx<0?-1:1)*dt*2.6,-3.5,3.5);
        if(roomTime>shied+1.2){
          sound.scrape();sound.tone(520,260,.35,.09);
          say("She shies. “Easy,” says Josiah. “Easy, girl.”",2.2);
        }
        shied=roomTime+.45;
      }
    }
    // Two other carriages out late, going the other way.
    others.forEach((o,k)=>{
      if(o.z>cartZ+16 || !o.set){o.z=cartZ-(k?74:40);o.x=k?-1.7:1.9;o.set=true}
      o.z+=dt*2.1;
      o.coach.visible=o.z<cartZ+14 && o.z>cartZ-34 && Math.abs(o.z-d.z)>13;
      o.coach.position.set(o.x,0,o.z);
    });
    cartZ-=pace*dt;
    Object.assign(p,{x:cartX,z:cartZ-1.02,dir:0,yaw:0,speed:0,sitting:1,jump:1.42});
    if(cartZ<=d.z+.12){cartZ=d.z;callAt(i)}
    return pace>.15;
  }
  function offerJob(words){
    panel("The woman in grey",words+" She holds out something small. A brass fare. “You carry my guests, and you don’t turn round. When you’ve had enough, you give this to somebody who needs it more than you.”",[
      ["Take it",took],
      ["“What does it cost?”",()=>panel("The woman in grey","“Nights,” says Sabine Vey. “You weren’t using them.”",[["Take it",took]])]
    ]);
  }
  function took(){
    sound.tone(2100,1500,.09,.07);
    maker.model.root.visible=false;
    story.echoStep=3;savePlace();
    say("It’s warm. It’s exactly as warm as it is in my pocket.",6);
  }
  function arrive_(looked){
    if(looked) story.notes&&(story.notes.lookedback=1);
    sound.heart(1,0);
    const back=[
      ["The side door","My hand’s shut so hard that the fare’s left its edge in my palm. I’m at the side door with my coat half on. Rain on the window. Somebody’s glass, still wet. It’s the same brass. On the back there’s a row of little scratches, one for everybody who’s carried it. The last one’s bright.","Whose is that?"],
      ["The side door",(town().missing.includes("Oren Pike")
        ?"Pike. There was an Oren Pike at my bar every night, until there wasn’t."
        :"Pike. There’s an Oren Pike at my bar most nights, who drives a cab, and can’t say why he only ever wants the late ones.")
        +"\nShe didn’t leave me a tip on Friday. She offered me a job. I picked it up.","Go out"]
    ];
    panel(looked?"He turns round":"He doesn’t turn round",looked
      ?"She’s got somebody’s wrist in both hands, the way you’d hold a cup to warm your fingers. He’s about twenty. There’s a tray-cloth still over his arm. He isn’t frightened. He looks at me, right through Josiah, at me, and I know that look. I’ve seen it from the other side."
      :"He looks at the road. He hears it, and he looks at the road. His girl lived to be forty-six. He never once turned round, and he knew exactly what he’d have seen, and he took the wages home every morning and washed his hands before he knocked.",
      [["Open my hand",()=>wakeUp("Now",back)]]);
  }
  function goals(){
    return index() ? witness.goals() : driver();
  }
  function tick(){
    const dt=roomTime-(tick.at>roomTime?roomTime:tick.at??roomTime);
    if(index()){tick.at=roomTime;return witness.tick(clamp(dt,0,.1))}
    const going=night1849(dt);
    tick.at=roomTime;
    if(going) for(const w of wheels)w.rotation.x=cartZ/.49;
    const near=posts.slice().sort((a,b)=>Math.abs(a.y-p.z+4)-Math.abs(b.y-p.z+4));
    for(let i=0;i<10;i++)nearLamps[i]=near[i];
    for(let i=0;i<legs.length;i++)legs[i].rotation.x=going?.47*sin(roomTime*9+i*PI):0;
    if(going && roomTime>beatAt){
      beatAt=roomTime+.48;
      sound.tone(127,49,.1,.11);
      sound.tone(164,55,.09,.085,.15);
    }
  }
  function night1849(dt){
    dt=clamp(dt,0,.1);
    for(const m of soot.children){
      const o=m.userData.at;
      o[1]-=dt*.45;if(o[1]<0)o[1]+=5;
      m.position.set(p.x+o[0]+.3*sin(roomTime+o[2]),o[1],p.z+o[2]);
    }
    if(roomTime>bellAt){
      // A long way off, for somebody.
      bellAt=roomTime+9;
      sound.tone(196,194,2.6,.05);sound.tone(294,291,2.2,.028,.02);
    }
    let going=false;
    if(story.echoStep===1 && cartZ>-1.95){
      const v=Math.min(4.6,Math.max(.7,(cartZ+2)*1.1));
      cartZ=Math.max(-2,cartZ-v*dt);going=true;
    }
    if(ride>=0){
      ride+=dt;going=true;
      cartZ=doors.at(-1).z-Math.max(0,ride-.8)*1.45;
      cartX+=(-1.8-cartX)*Math.min(1,dt*.8);
      for(const o of others)o.coach.visible=false;
      Object.assign(p,{x:cartX,z:cartZ-1.02,dir:0,speed:0,sitting:1,jump:1.42});
      const lines=[[1,"The reins know the way. He keeps his eyes between the horse’s ears."],[5.2,"Behind him, the springs dip. Somebody says please, quite quietly."],[9.4,"Then a sound like someone drinking who’s been told not to rush."]];
      if(lines[spoke] && ride>lines[spoke][0]) say(lines[spoke++][1],3.9);
      if(ride>14.5){ride=14.5;arrive_(false)}
    }
    if(driving() && !storyLocked())going=driveOn(dt);
    cart.visible=story.echoStep>0;
    cart.position.set(cartX,0,cartZ);
    for(const [i,a] of waiting.entries())a.model.root.visible=Math.abs(a.z-p.z)<34 && !(i===3 && story.echoStep>=LAST);
    if(maker.model.root.visible) maker.dir+=clamp(delta(angle(maker,p),maker.dir),-dt*2,dt*2);
    return going;
  }
  // Faces are seen in close-up, and the ride from in front, where he can't look.
  function view(){
    periods.update();
    if(index()) return witness.view();
    p.model.root.visible=true;
    if(ride>=0){
      const t=clamp(ride/13);
      cam.position.set(cartX+3.1-2.1*t,2.15+.35*t,cartZ-5.9+1.5*t);
      cam.lookAt(cartX,1.95,cartZ-.6);
      cam.updateMatrixWorld();
    } else if(driving()){
      const d=doors[story.echoStep-4], a=waiting[story.echoStep-4];
      if(storyLocked() && cartZ<d.z+.5){
        cam.position.set(a.x-d.side*.45,1.7,a.z-2.5);
        cam.lookAt(a.x,1.4,a.z);
      }else{
        cam.position.set(cartX*.86,4.3,cartZ+5.2);
        cam.lookAt(cartX*.94,1.1,cartZ-8.5);
      }
      cam.updateMatrixWorld();
    } else if(story.echoStep===2 && storyLocked()){
      const f=angle(maker,p)+.5;
      p.model.root.visible=false;
      cam.position.set(maker.x+1.4*sin(f),1.62,maker.z-1.4*cos(f));
      cam.lookAt(maker.x,1.42,maker.z);
      cam.updateMatrixWorld();
    }
  }
  function moveOld(f,d){
    if(!index() && driving()){steer=sin(f)*d*1.35;urge=clamp(cos(f)*d/.06,-1,1);return}
    if(ride>=0 || (index() && witness.busy))return;
    p.x=clamp(p.x+sin(f)*d,-5.1,5.1);
    p.z=clamp(p.z-cos(f)*d,-22,21);
  }
  return {offer,resume:enter,get source(){return tales[index()]?.[2]},taste,start,clearLayer,goals,tick,moveOld,view,wakeUp,
    get count(){return index()}, total:tales.length, soot};
})();
