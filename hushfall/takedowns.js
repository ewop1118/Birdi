// Paired choreography. The movement capsules never follow cosmetic offsets.
// Every attack retains the same feed meter and counter input.
const takedowns = (() => {
  const names={rear:"Silent hold",snake:"Coiled embrace",roof:"Rooftop pin",wall:"Bricked in",cover:"Taken into shadow",front:"Desperate struggle"};
  let heroExit=null;
  const care=()=>clamp((saveData.conscience?.score ?? 75)/100);
  const at=(o,f,d)=>({x:o.x+sin(f)*d,z:o.z-cos(f)*d});
  const safe=(a,b,r=.31)=>!blocked(b.x,b.z,r)&&clear(a,b,r);
  // Locate an actual masonry face, not a car, crate or a shadow.
  function wallSide(a,range=.9){
    let best=null;
    for(const b of walls){
      if(b.h<2)continue;
      for(const [x,z,f] of [
        [b.x-b.w-.39,clamp(a.z,b.z-b.d+.24,b.z+b.d-.24),PI/2],
        [b.x+b.w+.39,clamp(a.z,b.z-b.d+.24,b.z+b.d-.24),-PI/2],
        [clamp(a.x,b.x-b.w+.24,b.x+b.w-.24),b.z-b.d-.39,PI],
        [clamp(a.x,b.x-b.w+.24,b.x+b.w-.24),b.z+b.d+.39,0]
      ]){
        const q={x,z,f},d=dist(a,q);
        if(d<range && (!best||d<best.d) && safe(a,q) && blocked(at(q,f,.45).x,at(q,f,.45).z,.02,1.5))
          best={...q,d};
      }
    }
    return best;
  }
  function plan(l){
    const a=l.a;
    if(l.height>1){
      // Put the crouched attacker beside the shoulder rather than on top of
      // the head. Choose both the lie of the body and the approach in free space.
      for(const offset of [0,PI/4,-PI/4,PI/2,-PI/2,PI]){
        const axis=p.dir+offset;
        if(!fits(a,axis))continue;
        const neck=at(a,axis,-.65);
        for(const side of [PI/2,-PI/2,PI,PI*.72,-PI*.72]){
          const h=at(neck,axis+side,.64);
          if(dist(a,h)<.5||dist(p,h)>1.3||!safe(p,h))continue;
          return {kind:"roof",dir:angle(h,neck),preyDir:axis,hero:h,prey:{x:a.x,z:a.z}};
        }
      }
      return {kind:"roof",dir:p.dir,preyDir:p.dir,tight:true};
    }
    if(l.snake)return {kind:"snake",dir:p.dir};
    if(l.cover && l.clean && l.cover.kind!=="trunk"){
      const origin={x:l.x,z:l.z}, f=angle(origin,a);
      const back=at(origin,f,-.25), prey=at(origin,f,.38);
      if(safe(p,back)&&safe(a,prey)&&safe(back,prey))return {kind:"cover",dir:f,hero:back,prey};
    }
    // Do not displace a clean rear ambush into the light just to pin someone.
    if(!l.clean){
      const w=wallSide(a);
      if(w){
        const h=at(w,w.f,-.64);
        if(safe(p,h)&&safe(h,w))return {kind:"wall",dir:w.f,hero:h,prey:w};
      }
    }
    return {kind:l.clean?"rear":"front",dir:p.dir};
  }
  function start(l){
    const s=plan(l),a=l.a;
    heroExit=null;delete a.takedownExit;
    fight.takedown=Object.assign(s,{time:elapsed,fromHero:{x:p.x,z:p.z},fromPrey:{x:a.x,z:a.z},fromDir:p.dir,care:care()});
    if(s.kind==="wall"){
      grip+=.5;fight.max=grip;raise(5,"Against the bricks",a);
      sound.puff(230,.18,.18);
    }else if(s.kind==="cover") {
      // Remain a hidden pair at the original hiding place, only when reached.
      fight.takedown.hiddenAt=l.cover;
    }
    return s;
  }
  function step(dt){
    const s=fight?.takedown,a=victim;
    if(!a||!s)return;
    const k=smooth((elapsed-s.time)/(s.kind==="cover"?.36+.14*s.care:.23+.12*s.care));
    if(s.hero&&s.prey){
      for(const [o,from,to] of [[p,s.fromHero,s.hero],[a,s.fromPrey,s.prey]]){
        const q={x:from.x+(to.x-from.x)*k,z:from.z+(to.z-from.z)*k};
        if(safe(o,q))Object.assign(o,q);
      }
    }
    p.dir=s.fromDir+delta(s.dir,s.fromDir)*k;
    p.yaw=p.dir;
    a.dir=s.preyDir===undefined?p.dir+((s.kind==="front"||s.kind==="wall")?PI:0)*k:s.fromDir+delta(s.preyDir,s.fromDir)*k;
    if(k===1&&!s.framed){prepareGrip(a);s.framed=true;}
    if(s.kind==="cover"&&k===1&&dist(p,s.hero)<.3&&dist(a,s.prey)<.3)p.cover=s.hiddenAt;
  }
  function crouchRig(rig,depth,pitch){
    rig.body.position.y=-depth*rig.body.scale.y;
    rig.spine.rotation.x=pitch;
    for(const [leg,knee,foot] of rig.legs){
      leg.rotation.x=1.18+depth*.4;knee.rotation.x=-2.1-depth*.4;foot.rotation.x=.95;
    }
  }
  function pairedPose(a,rig){
    const s=fight?.takedown;
    if(!s||!victim)return;
    const hero=a===p, k=smooth((elapsed-s.time)/(s.kind==="snake"?.32+.22*s.care:.20+.12*s.care));
    const struggle=(1-clamp(progress))*fight.lean, shiver=sin(elapsed*14)*(1-progress);
    const rough=1-s.care;
    if(s.kind==="rear"){
      if(!hero){rig.head.rotation.set(.12,-.42,-.62);rig.spine.rotation.y=.10*struggle;}
      else {rig.spine.rotation.z=.09*struggle;rig.head.rotation.set(.36,-.38,-.32);}
    }else if(s.kind==="snake"){
      if(hero){
        rig.body.position.y-=.26*k;rig.body.rotation.z=-.12*k;
        rig.spine.rotation.set(-.35,-.48*k,.14*k+.1*struggle);
        rig.head.rotation.set(.35,.52*k,-.45);
      }else{
        rig.body.position.y-=.29*k;rig.body.rotation.z=-.13*k;
        rig.spine.rotation.set(.19*k,.53*k,-.16*k);rig.head.rotation.set(.24,-.25,-.48);
      }
      for(const [leg,knee,foot] of rig.legs){leg.rotation.x+=.43*k;knee.rotation.x-=.74*k;foot.rotation.x+=.31*k;}
    }else if(s.kind==="roof"){
      if(hero){
        crouchRig(rig,.60*k,-1.37*k);
        rig.body.position.z=-.05*k;rig.head.rotation.set(.72*k,0,-.22);
        rig.legs[0][0].rotation.z=-.42*k;rig.legs[1][0].rotation.z=.42*k;
      }else{
        rig.body.position.set(0,-.64*rig.body.scale.y*k,0);
        rig.spine.rotation.set((s.tight?1.05:1.48)*k,0,.12*struggle);rig.head.rotation.set(-.25*k,0,-.42);
        for(const [leg,knee,foot] of rig.legs){
          leg.rotation.set((s.tight?1.6:1.32)*k,0,.14*k);knee.rotation.x=-(s.tight?1.48:.32)*k;foot.rotation.x=.3*k;
        }
        rig.arms.forEach(([arm,fore],i)=>{arm.rotation.set(.6*k,0,(i?1:-1)*(.58+.2*shiver)*k);fore.rotation.x=.85*k;});
      }
    }else if(s.kind==="wall"){
      if(hero){rig.spine.rotation.set(-.24,0,.14*struggle);rig.head.rotation.set(.38,.35,-.32);}
      else{
        rig.body.position.y-=.18*k;rig.body.position.z=-.10*k;
        rig.spine.rotation.set(.13*k,0,.08*struggle);rig.head.rotation.set(.23,.48,.42);
        for(const [arm,fore] of rig.arms){arm.rotation.x=1.4;fore.rotation.x=.8;}
      }
    }else if(s.kind==="cover"){
      if(hero){crouchRig(rig,.25*k,-.43*k);rig.body.rotation.z=.12*struggle;}
      else {rig.body.position.y-=.22*k;rig.spine.rotation.set(-.20*k,.12*shiver,0);rig.head.rotation.set(.37,0,-.42);}
    }else{
      // Both face into the struggle; knees give and shoulders seesaw.
      rig.body.position.x+=(hero?-1:1)*struggle*.11;
      rig.body.position.y-=k*(.12+.045*shiver);
      rig.body.rotation.z=(hero?1:-1)*(.08+.16*rough)*struggle;
      rig.spine.rotation.set(hero?-.31:.18,(hero?-1:1)*(.22*struggle+.09*shiver),.18*struggle);
      rig.head.rotation.set(hero?.42:.18,hero?.36:-.58,hero?-.35:.42);
    }
  }
  function biteGoal(prey){
    const kind=fight?.takedown?.kind;
    return prey.spine.localToWorld(new T.Vector3(-.055,.69,kind==="front"||kind==="wall"?-.085:.045));
  }
  function wristGoals(prey,i){
    const kind=fight?.takedown?.kind;
    if(kind==="rear")return i?prey.head.localToWorld(new T.Vector3(0,.095,-.17)):prey.spine.localToWorld(new T.Vector3(.1,.49,-.19));
    if(kind==="snake")return prey.spine.localToWorld(new T.Vector3(i?.19:-.19,i?.29:.50,-.12));
    if(kind==="roof")return prey.spine.localToWorld(new T.Vector3(i?.24:-.22,i?.48:.26,.02));
    if(kind==="wall")return prey.spine.localToWorld(new T.Vector3(i?.23:-.23,.53,-.09));
    if(kind==="cover")return prey.spine.localToWorld(new T.Vector3(i?.26:-.26,.52,-.06));
    if(kind==="front")return prey.spine.localToWorld(new T.Vector3(i?.19:-.19,.48,-.13));
    return null;
  }
  function exit(a,kind){
    const softness=care();
    const w=kind==="spared"?wallSide(a,1.25):null;
    const parts=[a.model.body,a.model.spine,a.model.head,...a.model.legs.flat(),...a.model.arms.flat()];
    a.takedownExit={kind,time:elapsed,from:{x:a.x,z:a.z},dir:a.dir,softness,wall:w,
      pose:parts.map(o=>({o,p:o.position.clone(),q:o.quaternion.clone()}))};
    heroExit={time:elapsed,softness,kind};
    if(kind==="spared"){
      // Seat them on the walkable side. An open street uses a seated slump.
      a.takedownExit.to=w || {x:a.x,z:a.z,f:a.dir+PI};
      a.dir=w?w.f+PI:a.dir;
    }else if(kind==="escape"){
      // A shove is cosmetic; the existing flee AI is free immediately.
      sound.puff(430,.13,.12);
    }
  }
  function exitPose(a,rig){
    if(a===p&&heroExit&&!victim&&!leap&&!dragging){
      const age=elapsed-heroExit.time, k=clamp(1-age/.36)*(1-clamp((a.speed||0)/2));
      if(k<=0)heroExit=null;
      else{
        rig.spine.rotation.x+=(heroExit.kind==="escape"?.3:-.35)*k;
        for(const [arm,fore] of rig.arms){arm.rotation.x+=.65*k;fore.rotation.x+=.5*k;}
      }
      return;
    }
    const s=a.takedownExit;
    if(!s||a===dragging)return;
    const age=elapsed-s.time;
    if(s.kind==="spared"){
      if(!a.dazed&&a.state==="Leaving"){
        if(elapsed-a.risingAt>.88){delete a.takedownExit;return;}
      }
      const k=smooth(age/(.42+.38*s.softness))*(a.state==="Leaving"?clamp(1-(elapsed-a.risingAt)/.88):1);
      if(age<.88&&s.to){
        const q={x:s.from.x+(s.to.x-s.from.x)*k,z:s.from.z+(s.to.z-s.from.z)*k};
        if(safe(a,q)){a.x=q.x;a.z=q.z;rig.root.position.set(q.x,.055,q.z);}
      }
      rig.body.position.set(0,-.65*rig.body.scale.y*k,0);
      rig.body.rotation.set(0,0,0);
      rig.spine.rotation.set(-.13*k,0,.15*k);rig.head.rotation.set(-.12,.1,.27*k);
      rig.legs.forEach(([leg,knee,foot],i)=>{leg.rotation.set(1.27*k,0,(i?1:-1)*.16*k);knee.rotation.x=-.45*k;foot.rotation.x=-.55*k;});
      rig.arms.forEach(([arm,fore],i)=>{arm.rotation.set(.44*k,0,(i?1:-1)*.19);fore.rotation.x=.69*k;});
    }else if(s.kind==="escape"&&age<.35){
      const k=1-age/.35;
      rig.spine.rotation.x-=.21*k;
      for(const [arm,fore] of rig.arms){arm.rotation.x=1.54*k+.4;fore.rotation.x=.22;}
    }else if(s.kind==="dead"){
      const k=smooth(age/.46);
      rig.body.position.set(0,-.64*rig.body.scale.y*k,0);
      rig.body.rotation.set(0,0,0);
      rig.spine.rotation.set(-PI/2*k,0,.05*k);rig.head.rotation.set(.18*k,0,.2*k);
      rig.legs.forEach(([leg,knee,foot],i)=>{leg.rotation.set(-1.43*k,0,(i?1:-1)*.09);knee.rotation.x=-.14*k;foot.rotation.x=.82*k;});
      for(const [arm,fore] of rig.arms){arm.rotation.x=.12*k;fore.rotation.x=-.18*k;}
    }
    if(s.kind!=="escape"&&age<.46&&s.pose){
      const blend=1-smooth(age/.46);
      for(const v of s.pose){
        v.o.position.lerp(v.p,blend);
        v.o.quaternion.slerp(v.q,blend);
      }
      rig.root.rotation.y=-s.dir+delta(-a.dir,-s.dir)*(1-blend);
    }else if(age>=.46){s.pose=null;if(s.kind==="escape")delete a.takedownExit;}
  }
  return {names,start,step,pairedPose,wristGoals,biteGoal,exit,exitPose,finishScene(dt){if(heroExit)heroExit.time-=dt},reset(){heroExit=null},plan};
})();

// Rare story beats use a separate, real-time clock. World time, witnesses,
// hunters, hunger and blood do not advance while the shot is on screen.
const feedScenes = (() => {
  const key="hushfall.feedScenes.1";
  let enabled=true, active=null;
  try{enabled=localStorage.getItem(key)!=="off"}catch(e){}
  const seen=()=>saveData.feedScenes ??= {};
  function setting(on){
    enabled=on;
    $("cinemaSetting").textContent="Feed scenes "+(enabled?"on":"off");
    try{localStorage.setItem(key,on?"on":"off")}catch(e){}
  }
  function start(keys,actor,line,choice=false){
    if(!enabled||mode!=="play"||cathedral.active||active||!keys.some(k=>!seen()[k]))return false;
    keys.forEach(k=>seen()[k]=true);
    keepTown();
    active={actor,line,choice,time:0,duration:choice?5.5:3.3,beat:0};
    $("feedCaption").textContent=line;
    $("feedMercy").hidden=!choice;
    $("feedSkip").textContent=choice?"Keep feeding":"Skip";
    $("feedCinema").hidden=false;
    document.body.classList.add("feed-cinema");
    return true;
  }
  function skip(mercy=false){
    const old=active;
    if(!old)return;
    active=null;
    // The shot animated the bodies in real time, but did not advance the night.
    // Keep that completed pose when returning to the simulation clock.
    if(victim&&fight?.takedown)fight.takedown.time-=old.time;
    if(old.actor.takedownExit){old.actor.takedownExit.time-=old.time;old.actor.fallTime-=old.time;takedowns.finishScene(old.time);}
    $("feedCinema").hidden=true;document.body.classList.remove("feed-cinema");
    if(old.choice&&victim){
      // A still-held feed resumes; a lifted thumb must hold Feed again.
      if(mercy)finishFeed(false);
      else {feeding=!!held.action||!!keys.Space;fight.idle=Math.max(fight.idle,3);}
    }
    rigView.time=-1;
  }
  function update(dt){
    if(!active)return false;
    const s=active;
    s.time+=dt;
    if(s.time>=s.beat){s.beat=s.time+.75;sound.heart(.75,0);}
    const clock=elapsed;
    try {
      elapsed+=s.time;
      // Only the actors in the shot are animated, never their AI.
      if(victim){takedowns.step(0);pose(p,0);pose(victim,0);}
      else {pose(p,0);pose(s.actor,0);}
    }finally{elapsed=clock}
    if(s.time>=s.duration)skip(false);
    return true;
  }
  function cameraShot(dt){
    if(!active)return;
    const s=active,a=s.actor;
    const m={x:(a.x+p.x)/2,z:(a.z+p.z)/2};
    const f=p.dir-rigView.side*PI/2;
    const slow=smooth(s.time/.45);
    const r=2.72-.19*smooth(s.time/s.duration);
    const low=fight?.takedown?.kind==="roof"||a.dead||a.dazed>0;
    const q=new T.Vector3(m.x-sin(f)*r,low?1.63:1.57,m.z+cos(f)*r);
    cam.position.lerp(q,slow);
    cam.lookAt(m.x,low?.70:1.23,m.z);
  }
  function attack(a,s){
    return start(["attack:"+s.kind],a,takedowns.names[s.kind]);
  }
  function familiar(a){
    if(isKnown(a))return start(["familiar"],a,firstName(a.who.name)+": Wait. I know you.",true);
  }
  function ending(a,dead,before){
    const keys=[dead?"firstKill":"firstSpare"];
    if(before<S.goal&&blood>=S.goal)keys.push("goal");
    const line=keys.includes("goal")?"Enough. Go home.":dead?"The street is silent.":"Leave them their life.";
    start(keys,a,line);
  }
  function reset(){active=null;$("feedCinema").hidden=true;document.body.classList.remove("feed-cinema");}
  return {setting,start,attack,familiar,ending,skip,update,cameraShot,reset,get active(){return active},get enabled(){return enabled}};
})();
