// A night's ledger contains data only. Only the current address owns a scene.
const refuge=(()=>{
  const front={x:0,z:4.3}, sill={x:1.45,z:-4.3}, lamp={x:-4.3,z:2.6};
  const homes=new Map(), byId=id=>document.getElementById(id);
  let visit=null, lock=null, turning=false;
  function reset(){
    if(visit)leave(true);
    cancel();
    homes.clear();
    const doors=[...exits,...cityDoors.filter(o=>o.kind==="home").map(o=>o.door)];
    const offset=Math.floor(Math.random()*3);
    doors.forEach((door,i)=>{
      if(!eastQuay.accessible(door))return;
      const n=(i+offset)%3;
      homes.set(door,{door,i,n,window:n!==1,roll:Math.random(),difficulty:1+i%3,
        light:true,occupancy:Math.random(),visits:0,noise:0});
    });
  }
  function arrived(guest){
    const h=homes.get(guest.door);
    if(!h)return;
    if(!h.outcome && (!h.guest?.quiet || guest.quiet || h.gone)){
      h.guest=guest;h.gone=false;
    }
  }
  function nearby(){
    if(visit || cathedral.active || mode!=="play" || !predator.free() || predator.snake)return;
    for(const h of homes.values()){
      if(dist(p,h.door)>1.85 || !clear(p,h.door,.06))continue;
      if(!predator.high || (predator.clinging && h.window && Math.abs(p.jump-2.85)<.9 && dist(p,h.door)<1.1))return h;
    }
  }
  function cancel(){
    lock=null;turning=false;byId("tumblers").hidden=true;
    byId("hud").classList.remove("picking");
  }
  function pin(){
    lock.center=.15+.7*Math.random();
    lock.width=.15-.022*lock.h.difficulty;
    lock.progress=0;
    turning=false;
    const zone=byId("sweet");
    zone.style.left=(lock.center-lock.width)*100+"%";
    zone.style.width=lock.width*200+"%";
  }
  function slide(e){
    if(!lock || mode!=="play")return;
    const b=byId("rail").getBoundingClientRect();
    lock.position=clamp((e.clientX-b.left)/b.width);
  }
  const rail=byId("rail"),turn=byId("turn");
  rail.onpointerdown=e=>{rail.setPointerCapture(e.pointerId);slide(e)};
  rail.onpointermove=e=>{if(rail.hasPointerCapture(e.pointerId))slide(e)};
  turn.onpointerdown=e=>{
    if(mode!=="play")return;
    turn.setPointerCapture(e.pointerId);turning=true;
  };
  turn.onpointerup=turn.onpointercancel=turn.onlostpointercapture=()=>turning=false;
  byId("cancelPick").onclick=cancel;
  byId("threshold").onclick=enter;
  function alertStreet(h,reason){
    report={...h.door};
    if(!hunter)deployHunter();
    hunter.goal=report;
    cityWatch.clue(h.door,"discovery");
    notify(reason);
  }
  function picking(dt){
    if(!lock)return;
    const l=lock,h=l.h;
    l.position=clamp(l.position+dt*.65*(Number(!!keys.KeyD)-Number(!!keys.KeyA)));
    const ok=Math.abs(l.position-l.center)<l.width;
    if(turning){
      if(!ok){
        turning=false;l.progress=0;h.noise++;
        sound.tone(580,82,.32,.26);predator.struggle();
        raise(8,"Lock rattled",h.door,{charged:0});
        if(h.noise>=2)alertStreet(h,"Someone heard the lock");
      }else if((l.progress+=dt)>=2.35){
        sound.tone(350,550,.12,.09);
        if(--l.left===0){h.open=true;cancel();load(h,false);return}
        pin();
      }
    }
    show(byId("pickText"),"text",l.left+" pins · "+(ok?"Hold Turn":"Slide into gold")+" · Noise "+h.noise);
    show(byId("pickNeedle"),"left",l.position*100+"%");
    show(byId("pickFill"),"width",100*l.progress/2.35+"%");
  }
  function context(){
    if(!visit || victim || leap || evolution.bats)return "";
    if(dist(p,front)<1.32)return "Leave";
    if(visit.h.window && dist(p,sill)<1.32)return "Exit window";
    if(dist(p,lamp)<1.55)return visit.h.light?"Lamp off":"Lamp on";
    return "";
  }
  function enter(){
    if(mode!=="play" || lock)return false;
    if(visit){
      const action=context();
      if(!action)return false;
      if(action.startsWith("Lamp"))switchLamp();
      else leave(false,action==="Exit window");
      return true;
    }
    const h=nearby();
    if(!h)return false;
    huntStart.checkpoint(true);
    if(predator.clinging){
      if(predator.stamina<.16){notify("Need 16% stamina");return true}
      predator.replenish(-.16);
      load(h,true);
    }else{
      h.open??=h.roll<(h.guest?.quiet ? .87 : .36);
      if(h.open)load(h,false);
      else{
        resetInput();lock={h,left:h.difficulty+1,position:.5};
        pin();byId("hud").classList.add("picking");byId("tumblers").hidden=false;
      }
    }
    return true;
  }

  // A kitchen and sitting room share a passage. Larger flats partition
  // the rear room on opposite sides. All collision uses the hunt's walls.
  function build(v){
    const h=v.h,n=h.n,stage=v.stage,paint=[0x415967,0x684552,0x3f6056][n];
    const wood=h.i%2?0x67483a:0x563b36,gold=0xc79657,ivory=0xc9bb9b;
    const pieces=[];
    function block(x,y,z,w,height,d,color,solid=false){
      pieces.push({x,y,z,w,height,d,color});
      if(solid)wall(x,z,w,d,y+height/2);
    }
    for(let j=0;j<32;j++)block(0,-.05,-4.84+j*.3125,10,.1,.305,j%2?wood:0x503934);
    function partition(x,z,w,d){
      block(x,1.8,z,w,3.6,d,paint,true);
      block(x,.13,z,w+.04,.26,d+.04,wood);
      block(x,2.97,z,w+.04,.08,d+.04,gold);
    }
    for(const s of [-1,1]){partition(s*5,0,.2,10);partition(0,s*5,10,.2)}
    const gap=[0,-1.6,1.6][n];
    partition((gap-6)/2,0,4+gap,.18);
    partition((gap+6)/2,0,4-gap,.18);
    if(n){
      const x=n===1?1:-1;
      partition(x,-4.15,.18,1.7);partition(x,-.8,.18,1.6);
    }
    block(0,1.23,4.87,1.5,2.46,.09,wood);
    block(.52,1.2,4.77,.12,.12,.18,gold);
    for(const s of [-1,1]){
      block(s*.8,1.3,4.8,.09,2.6,.13,ivory);
      if(h.window){
        for(const t of [-1,1])block(sill.x+s*.39,1.7+t*.48,-4.85,.73,.9,.09,0x95afc5);
        block(sill.x+s*.98,1.72,-4.72,.34,2.65,.22,0x662c39);
      }
    }
    // Bed, pillow, wardrobe, stove, copper pans and high-backed settee.
    block(3.88,.29,-3.25,1.65,.58,2.72,wood,true);
    block(3.88,.64,-3.25,1.66,.16,2.7,ivory);
    block(3.88,.76,-2.9,1.69,.11,1.96,paint);
    block(3.88,.81,-4.21,1.26,.19,.5,0xe0d5b6);
    block(-4.35,1.32,-1.35,1,2.64,1.56,wood,true);
    for(const z of [-1.22,-1.48])block(-3.82,1.4,z,.1,.19,.09,gold);
    block(-3.4,.52,-4.35,2.38,1.04,.98,wood,true);
    block(-3.4,1.07,-4.35,2.44,.08,1,ivory);
    for(const s of [-1,1]){
      block(-3.4+s*.49,1.22,-4.25,.5,.24,.44,s>0?gold:0x21232c);
      block(-3.2+s*.49,1.27,-4.1,.58,.06,.09,wood);
    }
    const seat=2.6+n*.38;
    block(seat,.32,2.1,1.85,.64,1,paint,true);
    block(seat,.87,1.67,1.85,1.18,.22,paint);
    for(const s of [-1,1])block(seat+s*.89,.58,2.1,.19,.96,1.1,wood);
    block(lamp.x,.8,lamp.z,.1,1.6,.1,gold,true);
    block(-2.9,.025,2.7,1.85,.05,3.2,n?0x603142:0x2a4244);
    block(0,.025,1.27,4,.05,.27,0x987253);
    for(let j=0;j<3+n;j++)block(-4.83,1.88,.7+.48*j,.1,.64,.39,j%2?gold:ivory);
    const mesh=new T.InstancedMesh(cube,new T.MeshLambertMaterial(),pieces.length);
    pieces.forEach((o,i)=>{
      mesh.setMatrixAt(i,new T.Matrix4().makeScale(o.w,o.height,o.d).setPosition(o.x,o.y,o.z));
      mesh.setColorAt(i,new T.Color(o.color));
    });
    v.shade=new T.Mesh(cube,new T.MeshBasicMaterial());
    v.shade.position.set(lamp.x,1.62,lamp.z);v.shade.scale.set(.64,.45,.64);
    v.glow=new T.PointLight(0xffbd79,20,10);
    v.glow.position.set(lamp.x,1.95,lamp.z);
    stage.add(mesh,v.shade,v.glow,new T.HemisphereLight(0xc5daff,0x927e78,.98));
    updateLamp();
    v.routine=[{x:-3.3,z:-3.25,task:"cook"},{x:seat,z:3.04,task:"sit"},{x:2.54,z:-3.3,task:"sleep"}];
  }
  function updateLamp(){
    visit.glow.visible=visit.h.light;
    visit.shade.material.color.setHex(visit.h.light?0xffce88:0x483839);
  }
  function switchLamp(){
    visit.h.light=!visit.h.light;updateLamp();sound.tone(230,76,.08,.07);
  }
  function load(h,windowEntry){
    resetInput();
    predator.detach();
    visit={h,stage:new T.Scene(),outside:people,street:walls.splice(0),evidence,
      at:{x:p.x,z:p.z,dir:p.dir,yaw:p.yaw,pitch:p.pitch},time:elapsed,
      spots:spotMesh.instanceMatrix.array.slice(),index:nextSpot};
    const v=visit;
    for(const a of people)hide(a.tag,true);
    people=[];evidence=[];
    city.visible=false;byId("hud").classList.add("atHome");
    build(v);
    for(const {cloth,rim} of Object.values(batches))v.stage.add(cloth,rim);
    v.stage.add(dropMesh,spotMesh);
    for(const d of drops)d.on=false;
    dropMesh.instanceMatrix.array.fill(0);dropMesh.instanceMatrix.needsUpdate=true;
    spotMesh.instanceMatrix.array.fill(0);spotMesh.instanceMatrix.needsUpdate=true;
    Object.assign(p,windowEntry?sill:front,{yaw:windowEntry?PI:0,dir:windowEntry?PI:0,
      low:.85,crouch:true,speed:0,cover:null,wet:false,slide:0,pitch:.11});
    if(!windowEntry)sound.step(false,.7,.65);
    if(!h.gone && (h.guest || h.occupancy>.21)){
      const who=h.guest?.who || (h.local??=regulars.get(1200+town().night*64+h.i));
      const a=makePerson(0x62404b,1,routes[0][2],500+h.i,h.guest?.style??who.look??strangerLook(h.i));
      const sleep=!h.guest && h.occupancy<.61 && !h.noise;
      Object.assign(a,sleep?v.routine[2]:v.routine[0],{who,dir:0,step:sleep?2:0,rest:sleep?22:4},h.outcome);
      people.push(a);
      if(!windowEntry && !a.dead && !a.spared && (h.noise || (!sleep && !h.guest)))investigate(a,front);
      pose(a,0);
    }
    if(h.noise>=2 && hunter)v.arrival=elapsed+8;
    h.visits++;
    pose(p,0);resetView();
    target=null;
    notify((windowEntry?"Through the window":"Inside")+" · "+(h.visits>1?"Back again":people.length?"Listen for footsteps":"Empty"));
  }
  function leave(reset=false,windowExit=false){
    if(!visit)return;
    const v=visit,h=v.h,a=people[0];
    if(a){
      if(a.dead || a.spared){
        const {x,z,dir,dead,spared,who,cried,forgot,fallTime,messy}=a;
        h.outcome={x,z,dir,dead,spared,who,cried,forgot,fallTime,messy,dazed:spared?15:0};
        if(dead && !h.discovery)h.discovery=elapsed+18+Math.random()*32;
      }
      a.tag.remove();removeActor(a);
    }
    for(const {cloth,rim} of Object.values(batches))scene.add(cloth,rim);
    scene.add(dropMesh,spotMesh);
    for(const d of drops)d.on=false;
    dropMesh.instanceMatrix.array.fill(0);dropMesh.instanceMatrix.needsUpdate=true;
    spotMesh.instanceMatrix.array.set(v.spots);spotMesh.instanceMatrix.needsUpdate=true;
    nextSpot=v.index;
    for(const e of evidence)if(e.mesh){e.mesh.removeFromParent();e.mesh.dispose()}
    withdraw(v);
    v.stage.traverse(o=>{o.material?.dispose();if(o.isInstancedMesh)o.dispose()});
    v.stage.clear();
    walls.splice(0,walls.length,...v.street);
    people=v.outside;evidence=v.evidence;city.visible=true;byId("hud").classList.remove("atHome");
    Object.assign(p,v.at,{jump:0,cover:null,speed:0});
    target=leap=victim=null;visit=null;
    if(report)report={...h.door};
    if(windowExit && !reset){
      Object.assign(p,h.door);
      predator.windowExit();
    }
    pose(p,0);resetView();resetInput();
    if(!reset)notify(h.alarm?"Watchers alerted":"Back outside");
  }
  // Short visibility paths through the gaps, independent of the street graph.
  function nextStep(a,goal){
    if(clear(a,goal,.31))return goal;
    const points=visit.nodes??=[];
    if(!points.length)for(let x=-4;x<=4;x++)for(let z=-4;z<=4;z++)
      if(!blocked(x,z,.33))points.push({x,z});
    const queue=[goal],seen=new Set(queue);
    for(const node of queue){
      if(clear(a,node,.31))return node;
      for(const pt of points)if(!seen.has(pt) && clear(node,pt,.31)){
        seen.add(pt);queue.push(pt);
      }
    }
    return a;
  }
  function investigate(a,source){
    a.check={x:source.x,z:source.z};a.rest=0;a.task=null;a.sitting=0;a.way=null;
    a.state="Searching";a.until=elapsed+6;
  }
  function caught(a){
    if(a.fear>0 || visit.arrival)return;
    visit.h.alarm=true;
    cry(a,true);raise(25,"Seen inside",a);
    alertStreet(visit.h,"A scream · watcher approaching");
    a.state="Fleeing";a.fear=6;a.alert=1;
    a.rest=0;a.task=a.check=a.way=null;a.sitting=0;
    visit.arrival ||= elapsed+8;
  }
  function resident(a,dt){
    if(a===victim || a===leap?.a){
      if(a===leap?.a && leap.seen)caught(a);
      a.task=null;a.sitting=0;
      if(a===victim)pose(a,dt);
      return;
    }
    if(a.dead || a.spared){pose(a,dt);return}
    a.speed=0;
    const s=sense(a),asleep=a.task==="sleep";
    a.visiblePlayer=!asleep && s.seen;
    if(a.visiblePlayer){
      a.sawUntil=elapsed+3;
      a.alert=clamp(a.alert+dt*(.65+s.strength*1.6));
      if(a.alert>=1)caught(a);
    }else if(!a.fear)a.alert=clamp(a.alert-dt*.24);
    const board=Math.abs(p.z-1.27)<.2 && Math.abs(p.x)<2 && p.speed>.2;
    if(board && !(elapsed<visit.creak)){
      visit.creak=elapsed+1.3;sound.tone(230,480,.26,.13,0,"triangle");notify("Creak");
    }
    if(!a.fear && (board || s.noise>.09) && !a.check)investigate(a,p);
    if(a.check && elapsed>a.until){a.check=a.way=null;a.state="Calm"}
    if(a.fear || (a.rest-=dt)<=0){
      if(a.task){a.step=(a.step+1)%3;a.task=null;a.sitting=0}
      const goal=a.fear?front:a.check||visit.routine[a.step];
      if(dist(a,goal)<(a.check ? .8 : .14)){
        if(a.fear){visit.h.gone=true;people.pop();a.tag.remove();removeActor(a);return}
        if(a.check){a.dir=angle(a,p);a.check=null;a.rest=2}
        else {a.task=goal.task;a.rest=a.task==="sleep"?16:5;a.dir=a.task==="cook"?0:PI}
        a.way=null;
      }else{
        if(!a.way || dist(a,a.way)<.08 || clear(a,goal,.31))a.way=nextStep(a,goal);
        a.dir=angle(a,a.way);a.speed=a.fear?3.6:1.05;
        const step=Math.min(dist(a,a.way),dt*a.speed);
        move(a,sin(a.dir)*step,-cos(a.dir)*step);
      }
    }
    a.sitting=a.task==="sit"?1:0;
    a.gesture=a.task==="cook";
    pose(a,dt);
    if(a.gesture)a.model.arms[1][1].rotation.x+=.35*sin(elapsed*4);
    if(a.task==="sleep"){
      const r=a.model.root;
      r.rotation.set(0,0,0);
      a.model.body.rotation.x=-PI/2;
      r.position.set(3.75,.99,-2.35);
    }
  }
  function withdraw(v){
    if(!v.guard)return;
    scene.add(hunter.model.root);
    pose(hunter,0);
    v.guard=null;
  }
  function tick(dt){
    const v=visit;
    player(dt);if(feedScenes.active)return;evolution.update();
    for(const a of people)resident(a,dt);
    if(!v.arrival)exposure=Math.max(0,exposure-dt);
    if(v.arrival && elapsed>=v.arrival){
      if(!v.guard){
        v.guard={...front,dir:0,speed:0,model:hunter.model,fan:hunter.fan,beam:hunter.beam};
        v.stage.add(hunter.model.root);sound.warn();
      }
      const guard=v.guard;
      guard.dir=guard.tracking?angle(front,p):.42*sin(elapsed*1.6);
      guard.tracking=!evolution.bats && (!p.cover || dist(front,p)<1.45)
        && (dist(front,p)<1.2 || Math.abs(delta(guard.dir,angle(front,p)))<S.halfAngle) && clear(front,p,.03,1.2);
      pose(guard,dt);pointBeam(guard);
      if(guard.tracking)exposure+=dt;
      else exposure=Math.max(0,exposure-dt);
      if(exposure>=S.catchTime)return end("Caught");
      if(elapsed>=v.arrival+9){withdraw(v);v.arrival=0;exposure=0}
    }
    bloodTick(dt);heartbeat(dt);
  }
  function outside(){
    for(const h of homes.values())if(h.discovery && elapsed>=h.discovery){
      h.discovery=0;
      if(h.discovered)continue;
      h.discovered=true;
      borrowedVoice.discovered(h.outcome?.who);
      raise(14,"Body found",h.door,{charged:0});alertStreet(h,"A body was found inside");
    }
  }
  const markerPos=new T.Vector3();
  function markEntry(h,action){
    const el=byId("houseMark");
    let point,caption,y=1.75;
    if(!lock && !victim && !leap && !cathedral.active){
      if(visit){
        point=action.startsWith("Lamp")?lamp:action==="Exit window"?sill:front;
        caption=action || "Exit";
      }else{
        let best=6;
        for(const o of homes.values()){
          const d=dist(p,o.door);
          if(d<best && clear(p,o.door,.06)){best=d;point=o.door;h=o}
        }
        if(point){
          const window=h.window && (predator.clinging || best>1.85);
          caption=window?"◇ Window":h.visits?"↩ Visited":"◇ Door";
          if(window)y=3.95;
        }
      }
    }
    if(!point || !clear(p,point,.01,1.35))return hide(el,true);
    const v=markerPos.set(point.x,y,point.z).project(cam);
    hide(el,v.z<0 || v.z>1 || Math.abs(v.x)>.8 || v.y<-.38 || v.y>.63);
    if(el.hidden)return;
    show(el,"left",Math.round((v.x+1)*innerWidth/2)+"px");
    show(el,"top",Math.round((1-v.y)*innerHeight/2)+"px");
    show(el,"text",caption);
  }
  function ui(){
    const button=byId("threshold"),h=nearby(),action=context();
    markEntry(h,action);
    hide(button,!!lock || (!action && !h));
    if(h || action){
      show(button,"text",action || (predator.clinging?"Window":h.open===false?"Pick lock":"Enter"));
      hide($("drag"),true);
      if(h)show($("hintText"),"text",predator.clinging?"Window · 16% stamina":h.window?"Door · window above":"Door · E");
    }
    if(visit){
      hide($("drag"),true);
      if(!victim && !leap)show($("hintText"),"text",visit.arrival?"Watcher at the door":action || (target?"Pounce · "+target.d.toFixed(1)+" m":"Find the brass door"));
    }
    if(lock){
      for(const id of ["action","drag","predatorControls","stick","hint"])hide($(id),true);
    }else{hide($("stick"),false);hide($("hint"),false)}
  }
  return {reset,arrived,enter,leave,picking,tick,ui,outside,cancel,
    nearWindow(){
      for(const h of homes.values())if(h.window && dist(p,h.door)<1.05)return true;
      return false;
    },
    get homes(){return homes},get lock(){return lock},get inside(){return !!visit},
    get guard(){return visit?.guard},get stage(){return visit?.stage},get address(){return visit?.h.door},
    get results(){return [...homes.values()].filter(h=>h.outcome).map(h=>({...h.outcome,...h.door}))},
    get bright(){return visit?.h.light},
    light:a=>visit.h.light && clear(a,lamp,.01,1.35) ? .13+.87*clamp(1-dist(a,lamp)/7):.09,
    cover:()=>p.low>.76 && ((p.x>2 && p.z<1.36 && p.z>.35) || (p.x<-3 && p.z>3.6) || (p.lit<.16 && Math.abs(p.x)>4))?"Hidden":null,
    switchLamp,
    key(code,down){if(code==="Space")turning=down;if(code==="KeyE" && down)cancel()},
    stop(){turning=false}
  };
})();
