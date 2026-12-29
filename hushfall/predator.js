// Height belongs to the hunt. Ground collision and the shared pedestrian
// graph stay unchanged, including while carrying someone.
const predator = (() => {
  for (const c of hides) if (c.kind === "crate")
    huntPerches.push({x:c.x,z:c.z,w:.56,d:.56,h:c.h,side:0});
  let snake, coil, roof, motion, stop, noiseUntil;
  const foot = {x:0,z:0}, landing = {x:0,z:0};
  function reset() {
    for (const m of drizzle) m.position.y = -12;
    energy=1;warned=false;noiseStep=phase=0;wallHold.face=null;
    p.cover=null; p.slide=0;
    snake = false;
    coil = stop = 0;
    noiseUntil = -1;
    motion = roof = null;
    p.jump = 0;
  }

  function free() {
    return mode === "play" && !cathedral.cinematic && !evolution.bats && !motion && !victim && !leap && !dragging;
  }
  function toggle() {
    if (refuge.inside || !free() || !evolution.knows("Snake")) return;
    if (roof) return notify("Descend first");
    if (blocked(p.x,p.z)) return notify("Slide clear of the gap first");
    snake = !snake;
    if(snake)longNight.used("Snake");
    coil = 0;
    sound.tone(snake?620:123,snake?220:46,.28,.12,0,"triangle");
    notify(snake ? "Snake · wait in shadow to coil" : evolution.knows("Jaguar") ? "Jaguar · climb crates and brass ladders" : "On my feet");
  }
  let energy=1, phase=0, warned=false, noiseStep=0;
  const clinging=()=>roof===wallHold && !!wallHold.face && !motion;
  function closest(){
    if(refuge.inside || refuge.lock)return null;
    if(cathedral.active)return cathedral.nearRoof();
    let best=null,near=2.65;
    if(evolution.knows("Jaguar"))for(const r of huntPerches){
      const d=dist(r,p);
      if(d<near && clear(p,r,.14,r.h+.01)){best=r;near=d}
    }
    if(!saveData.evolution?.basicClimb || (best && !refuge.nearWindow()))return best;
    near=1.18;
    for(const b of walls){
      if(b.h<6 || Math.min(b.w,b.d)<.4)continue;
      const dx=p.x-clamp(p.x,b.x-b.w,b.x+b.w);
      const dz=p.z-clamp(p.z,b.z-b.d,b.z+b.d);
      const d=hypot(dx,dz);
      if(d<.31 || d>near || (dx && dz))continue;
      const nx=dx/d,nz=dz/d,x=p.x+nx*(.39-d),z=p.z+nz*(.39-d);
      if(!clear(p,{x,z},.32))continue;
      Object.assign(wallHold,{face:b,nx,nz,x,z,h:.42});
      best=wallHold;near=d;
    }
    return best;
  }
  function replenish(n){
    energy=clamp(energy+n);
    if(energy>.3)warned=false;
  }
  function detach(){
    roof=motion=null;
    wallHold.face=null;
    p.jump=0;
    p.low=.36;
  }
  function scaleWall(dt){
    const {face:b,nx,nz}=wallHold;
    const x=clamp(stick.x+Number(!!keys.KeyD)-Number(!!keys.KeyA),-1,1);
    const y=clamp(stick.z+Number(!!keys.KeyW)-Number(!!keys.KeyS),-1,1);
    const speed=clamp(hypot(x,y)), strong=evolution.level(0)>=3;
    const rate=strong?3.2:2.25;
    replenish(-dt*(.024+.085*speed)/(strong?1.45:1)/(evolution.practised("Endurance")?1.6:1));
    if(energy<.2 && !warned){warned=true;notify("Grip fading · descend");sound.warn()}
    if(!energy){
      noiseUntil=elapsed+1.6;
      raise(12,"Slipped",p,{charged:0});
      notify("Slipping · loud landing");
      climb();
      return true;
    }
    const tx=clamp(p.x+nz*x*rate*dt,b.x-b.w,b.x+b.w);
    const tz=clamp(p.z-nx*x*rate*dt,b.z-b.d,b.z+b.d);
    const to={x:nx?p.x:tx,z:nz?p.z:tz};
    // Every possible release point has clear pavement below it.
    if(clear(p,to,.32))Object.assign(p,to);
    Object.assign(foot,{x:p.x,z:p.z});
    p.jump=clamp(p.jump+y*rate*dt,0,b.h+.2);
    if(p.jump<=0){detach();return false}
    Object.assign(wallHold,foot,{h:p.jump});
    if(y>0){
      const ledge=huntPerches.find(r=>r.side && Math.abs(p.jump-r.h)<.12 &&
        Math.abs(r.x-p.x)<=r.w+.35 && Math.abs(r.z-p.z)<=r.d);
      if(ledge || (b.rooftop && p.jump>=b.h+.18)){
        roof=ledge || {x:p.x-nx*.98,z:p.z-nz*.98,w:.42,d:.42,h:b.h+.2,side:0,top:true};
        motion={x:p.x,z:p.z,t:0,from:p.jump,to:roof};
        return true;
      }
    }
    phase+=dt*speed*5;
    if(speed>.1 && elapsed>noiseStep){
      noiseStep=elapsed+.55;
      if(!evolution.practised("Quiet hands")){
        noiseUntil=elapsed+.16;
        sound.step(false,1,.55);
      }
    }
    p.dir=atan2(-nx,nz);
    p.lit=lightAt(p);
    p.low=0;p.cover=null;p.slide=0;
    pose(p,dt);
    const rig=p.model;
    rig.spine.rotation.x=-.09;
    rig.head.rotation.x=.38;
    for(let i=0;i<2;i++){
      const s=i?1:-1,q=s*sin(phase);
      const [arm,elbow]=rig.arms[i], [leg,knee,boot]=rig.legs[i];
      // Solve both chains against the same vertical plane.
      const reach=(forward,rise,len)=>{
        const bend=Math.acos(clamp(hypot(forward,rise)/(2*len)));
        return [atan2(forward,-rise),bend];
      };
      const [a,c]=reach(.33,.28+.24*q,.35);
      arm.rotation.set(a-c,0,s*.12);elbow.rotation.set(2*c,0,0);
      const [l,k]=reach(.29,-.45+.21*q,.42);
      leg.rotation.set(l+k,0,s*.18);knee.rotation.x=-2*k;boot.rotation.x=k-l;
    }
    return true;
  }
  const wallHold={h:4,w:0,d:0,side:0};
  function glide(probe=false) {
    if (!roof || motion || roof===wallHold) return false;
    let next=null, score=26;
    for (const r of cathedral.active ? cathedral.roofs : huntPerches) {
      if (r===roof || !r.side) continue;
      const d=dist(p,r), turn=Math.abs(delta(angle(p,r),p.yaw));
      if (turn>.96 || d+turn*4>=score || !clear(p,r,.25,4.15)) continue;
      next=r;
      score=d+turn*4;
    }
    if (!next) return false;
    for (let i=0;i<12;i++) {
      const x=next.x+next.side*1.52,z=next.z+sin(i*2.4)*2;
      if (blocked(x,z)) continue;
      if(probe)return true;
      foot.x=x; foot.z=z;
      motion={fly:true,t:0,x:p.x,z:p.z,h:p.jump,to:next,duration:dist(p,next)/8+.42};
      p.dir=p.yaw=angle(p,next);
      roof=next;
      return true;
    }
    return false;
  }
  function climb() {
    if (!free() || snake || refuge.lock) return;
    const down = !!roof, r = roof || closest();
    if (!r) return;
    if (!down && r===wallHold) {
      if(energy<.25)return notify("Rest on the ground");
      Object.assign(p,{x:r.x,z:r.z,jump:r.h,yaw:atan2(-r.nx,r.nz),wet:false,cover:null});
      roof=r;
      Object.assign(foot,{x:p.x,z:p.z});
      longNight.used("Wall climb");
      return;
    }
    if (!down) {
      longNight.used("Jaguar");
      foot.x = p.x;
      foot.z = p.z;
      roof = r;
    }
    motion = {down,x:p.x,z:p.z,to:down?foot:r,t:0};
    p.dir = angle(p,motion.to);
    p.wet = false;
    sound.tone(237,87,.32,.1);
    if (r.side) sound.tone(740,718,.49,.06,.2,"triangle");
  }
  function traverse(dt) {
    if(clinging())return scaleWall(dt);
    if(!roof && !leap && !motion)replenish(dt*.16);
    const a = motion;
    if (!a) return false;
    p.cover=null; p.slide=0;
    if (a.fly) {
      a.t=clamp(a.t+dt/a.duration);
      p.x=a.x+(a.to.x-a.x)*a.t;
      p.z=a.z+(a.to.z-a.z)*a.t;
      p.jump=a.h+(a.to.h-a.h)*a.t+1.35*sin(PI*a.t);
      p.air=sin(PI*a.t);
      pose(p,dt);
      if (a.t===1) motion=null;
      return true;
    }
    a.t = clamp(a.t + dt / (a.down ? Math.max(.48,roof.h*.085) : a.from ? .38 : roof.h*.19+.22));
    const u = a.t, t = u*u*(3-2*u);
    // Pull vertically first. Reverse the arc to clear the rim on descent.
    const k = a.down ? 1-(1-t)**3 : t**3;
    p.x = a.x + (a.to.x-a.x)*k;
    p.z = a.z + (a.to.z-a.z)*k;
    p.jump = a.from ? a.from+(roof.h-a.from)*t+.22*sin(PI*t) : roof.h*(a.down ? 1-t*t : 1-(1-t)**2);
    p.low = .7;
    pose(p,dt);
    p.model.arms[0][0].rotation.x = 2.4+.44*sin(u*18);
    p.model.arms[1][0].rotation.x = 2.4-.44*sin(u*18);
    if (u===1) {
      if (a.down) {detach();if(!energy)noiseUntil=elapsed+1;}
      else if (roof.side) p.yaw = roof.side * PI/2;
      motion = null;
      if (a.down && !evolution.practised("Jaguar")) noiseUntil = elapsed+.08;
      sound.tone(133,49,.2,.22);
    }
    return true;
  }
  function travel(dx,dz) {
    if (roof) {
      p.x = clamp(p.x+dx,roof.x-roof.w,roof.x+roof.w);
      p.z = clamp(p.z+dz,roof.z-roof.d,roof.z+roof.d);
    } else if (snake) {
      // Slide on the free axis even if the other shoulder touches masonry.
      if (!blocked(p.x+dx,p.z,.13)) p.x += dx;
      if (!blocked(p.x,p.z+dz,.13)) p.z += dz;
    } else move(p,dx,dz);
  }
  function animate(dt) {
    if (victim || leap || dragging) return;
    const rig = p.model;
    if (p.slide>0) {
      const t=p.slide;
      rig.root.position.x += (p.sill-p.x)*t*t;
      rig.root.scale.y = 1-.56*t;
      rig.root.rotation.y += delta(0,rig.root.rotation.y)*t;
      rig.body.rotation.x = -PI*.5*t;
      rig.body.position.z += .86*t;
      rig.body.position.y += (.13-rig.body.position.y)*t;
      rig.spine.rotation.x *= 1-t;
      rig.head.rotation.x *= 1-t;
      for(const [leg,knee] of rig.legs) {
        leg.rotation.x*=1-t;
        knee.rotation.x*=1-t;
      }
      for(const [arm,elbow] of rig.arms) {
        arm.rotation.x*=1-t;
        elbow.rotation.x*=1-t;
      }
      return;
    }
    if (snake) {
      const old = coil;
      coil = p.speed<.06 && (cathedral.active ? cathedral.shadow() : p.lit<lightField.exposed) ? clamp(coil+dt*(evolution.practised("Snake")?2.5:1.25)) : 0;
      if (old<1 && coil===1) sound.tone(480,310,.18,.045);
      rig.spine.rotation.z = .14*sin(elapsed*5)+coil*.32;
      rig.spine.rotation.y += .55*coil + (blocked(p.x,p.z,.57) ? .65 : 0);
      rig.arms[0][0].rotation.x = .68+coil;
      rig.arms[1][0].rotation.x = -.62;
    } else if (evolution.knows("Jaguar")) {
      rig.spine.rotation.x -= .21;
      for (const arm of rig.arms) arm[0].rotation.x += .32;
    }
  }
  function path(a,d) {
    if (!roof && !snake) return clear(p,a,.32);
    // A strike must end on open pavement. Never land in a crate or car.
    const k = Math.max(0,1-.62/Math.max(.001,d));
    landing.x = p.x+(a.x-p.x)*k;
    landing.z = p.z+(a.z-p.z)*k;
    return clear(landing,a,.32) && (snake ? clear(p,landing,.13) : clear(p,landing,.32,roof.h+.01));
  }
  function launch(l) {
    l.height = roof?.h || 0;
    l.snake = snake;
    l.coiled = coil===1;
    l.duration = snake ? .12 : S.leap+l.height*.046;
    l.wind = snake ? .055 : S.windup;
    coil = 0;
    roof = null;
    sound.tone(snake?730:165,snake?92:28,snake ? .13 : .29,snake ? .1 : .32);
  }
  function impact(l) {
    stop = l.snake ? .054 : .088;
    if (!l.snake) {
      if (!evolution.practised("Jaguar")) noiseUntil = elapsed+.08;
      sound.tone(72,26,.34,.28);
      if (l.height) spray(l.a.x,1.2,l.a.z,p.dir,28,5,3.2);
    }
  }
  function freeze(dt) {
    const used = Math.min(dt,stop);
    stop -= used;
    return dt-used;
  }
  // Pool a small passing shower in the existing street batch.
  const drizzle = Array.from({length:72}, (_,i) => {
    const m = prop(flecks,"block",0,-12,0,.014,.19,.014,0x9ebac3);
    m.rotation.z = .21;
    return m;
  });
  function rain() {
    const wet = sin(elapsed*.098) > .35;
    for (let i=0; i<drizzle.length; i++) {
      const m = drizzle[i], y = (i*3.37+10-elapsed*8%10)%10;
      m.position.set(p.x+7*sin(i*16)-.2*y,wet ? y : -12,p.z+7*cos(i*7));
    }
  }
  function ui(ready) {
    rain();
    hide($("stamina"),!clinging() && energy>=1);
    show($("reserve"),"width",Math.round(energy*100)+"%");
    show($("reserve"),"background",energy<.2?"#ff785b":"#9de3cb");
    const form = $("form"), up = $("climb");
    hide($("predatorControls"),!free());
    hide(form,refuge.inside || !evolution.knows("Snake"));
    show(form,"text",snake ? "Snake" : evolution.knows("Jaguar") ? "Jaguar" : "Upright");
    form.classList.toggle("silent",snake);
    hide(up,snake || (!roof && !closest()));
    show(up,"text",clinging() ? "Drop" : roof ? "Down" : "Climb");
    if (free() && (snake || roof))
      show($("stance"),"text",clinging()?"Clinging":roof?"Perched":coil===1?"Coiled":(cathedral.active ? !cathedral.shadow() : p.lit>=lightField.exposed)?"Exposed":"Silent");
    if (ready && (roof || snake)) show($("action"),"text",roof?"Drop strike":"Strike");
  }
  reset();
  document.getElementById("form").onclick = toggle;
  document.getElementById("climb").onclick = climb;
  // Resume the perch with its original descent point, or a snake in a narrow gap.
  function position(){
    if(roof===wallHold || roof?.top)return {...foot,snake:false,perch:-1};
    return {snake,perch:huntPerches.indexOf(roof),foot:roof && {...foot}};
  }
  function restorePosition(o){
    if(![o.x,o.z,o.dir,o.yaw].every(Number.isFinite) || !eastQuay.accessible(o))return false;
    const r=o.perch==="wall"?wallHold:huntPerches[o.perch];
    if(r){
      if(!o.foot || ![o.foot.x,o.foot.z].every(Number.isFinite) || blocked(o.foot.x,o.foot.z))return false;
      if(r===wallHold)Object.assign(r,{x:o.x,z:o.z,h:4});
      if(Math.abs(o.x-r.x)>r.w+.001 || Math.abs(o.z-r.z)>r.d+.001)return false;
      roof=r;
      Object.assign(foot,o.foot);
      p.jump=r.h;
    }else if(blocked(o.x,o.z,o.snake ? .13 : .32))return false;
    snake=!!o.snake;
    return true;
  }
  return {free,detach,windowExit(){
      const r=closest();
      if(r!==wallHold || energy<.05)return;
      roof=r;Object.assign(p,{x:r.x,z:r.z,yaw:atan2(-r.nx,r.nz)});Object.assign(foot,{x:p.x,z:p.z});
      p.jump=r.h=2.85;
    },replenish,get stamina(){return energy},get clinging(){return clinging()},
    looksUp(a){return !roof || !!(clinging() && (a.tracking || a.sawUntil>elapsed || elapsed<noiseUntil || p.lit>.55))},
    struggle(){noiseUntil=elapsed+.45},position,restorePosition,glide,get flying(){return !!motion?.fly},reset,toggle,climb,traverse,travel,animate,path,launch,impact,freeze,ui,
    get snake(){return snake}, get high(){return !!roof}, get moving(){return !!motion},
    get height(){return roof ? p.jump : leap?.height ? p.jump : 0},
    get coiled(){return coil===1}, get loud(){return elapsed<noiseUntil},
    get canGrab(){return !evolution.bats && !roof && !motion && !blocked(p.x,p.z)}
  };
})();
