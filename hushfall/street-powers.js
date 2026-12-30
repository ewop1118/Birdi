// Lure holds a fixed spot. Voice follows the caller. Both suspend the same
// journey and leave evidence, witness reactions and street navigation intact.
const streetPowers=(()=>{
  const motes=new T.Group();
  motes.visible=false;
  extraGroups.push(motes);
  let silentUntil=0, nextCall=0, call=null, aim=null;

  function reset(){
    borrowedVoice.reset();
    silentUntil=nextCall=0;
    call=aim=null;
    motes.visible=false;
  }
  function silent(){
    return mode==="play" && elapsed<silentUntil && !refuge.inside &&
      !victim && !leap && !dragging && !predator.high;
  }
  function target(){
    let best=null,score=Infinity;
    const yaw=viewYaw();
    for(const a of people){
      if(!atEase(a) || a.hidden || a.safe>0 || a.trip?.warning || a.trip?.last)continue;
      const d=dist(p,a);
      if(d<3 || d>12)continue;
      const off=Math.abs(delta(angle(p,a),yaw));
      const value=d+off*10;
      if(off>.69 || value>=score || !clear(a,p,.34))continue;
      score=value;best=a;
    }
    return best;
  }
  function remaining(name){
    if(name==="Voice")return borrowedVoice.remaining();
    const t=name==="Hush"?silentUntil:name==="Lure"?nextCall:0;
    return Math.max(0,Math.ceil(t-elapsed));
  }
  function reason(name){
    if(refuge.inside || refuge.lock || cathedral.active)return "Street only";
    if(name==="Hush"){
      if(predator.snake)return "Snake already moves silently";
      return remaining(name)?"Already silent":"";
    }
    if(call?.voice || (name==="Voice" && call))return "Someone is already listening";
    if(name==="Voice")return borrowedVoice.reason();
    if(remaining(name))return "Lure recovering";
    aim=target();
    return aim?"":"Face a calm walker · 3–12 m · clear path";
  }
  function cast(name){
    if(name==="Hush"){
      silentUntil=elapsed+7;
      sound.tone(370,54,.6,.055,0,"triangle");
      return true;
    }
    const response=name==="Voice"?borrowedVoice.cast():null;
    const a=name==="Voice"?response?.a:aim;
    if(!a)return false;
    stopLife(a);
    a.check=a.detour=null;
    a.wait=0;
    a.nextCheck=elapsed+10;
    if(response){
      aim=null;
      call={...response,until:elapsed+12};
      if(borrowedVoice.exposed(call))call=null;
      return true;
    }
    call={a,x:p.x,z:p.z,start:elapsed,until:elapsed+9};
    nextCall=elapsed+16;
    aim=null;
    if(!motes.children.length)for(let i=0;i<12;i++)
      prop(motes,"ball",0,0,0,.055,.08,.055,i%3?0x8be1ce:0xffdc98);
    motes.position.set(p.x,0,p.z);
    for(const delay of [0,.23,.61])sound.tone(655,274,.17,.052,delay,"triangle");
    return true;
  }
  function drawn(a){return !!call && call.a===a}
  function follow(a,dt){
    if(!drawn(a))return false;
    if(a.alert>=.62 || a.fear>0 || a.turn>0 || elapsed>=call.until){
      call=null;return false;
    }
    a.device.visible=false;
    if(call.voice){
      if(borrowedVoice.approach(call,dt))return true;
      call=null;
      return false;
    }
    if(elapsed-call.start<.45){
      a.dir+=clamp(delta(angle(a,call),a.dir),-dt*5,dt*5);
    }else if(dist(a,call)>.64){
      walk(a,call,1.8,dt);
    }else{
      call.until=Math.min(call.until,elapsed+1.65);
      a.look=.66*sin(elapsed*4);
    }
    return true;
  }
  function update(){
    borrowedVoice.update();
    if(victim || leap || dragging || refuge.inside || predator.high || evolution.bats)
      silentUntil=0;
    if(call){
      const a=call.a;
      if(elapsed>=call.until || refuge.inside || a.dead || a.spared || a.gone ||
         a===victim || a===leap?.a)call=null;
      else if(call.voice && (predator.high || evolution.bats ||
          borrowedVoice.exposed(call)))call=null;
      else if(a.fear>0 || a.alert>=.62)call=null;
    }
    motes.visible=!!call && !call.voice;
    if(!motes.visible)return;
    const t=elapsed-call.start;
    for(let i=0;i<motes.children.length;i++){
      const phase=(t*.85+i/12)%1, angle=t*2+i*2.4, r=.48*(1-phase);
      motes.children[i].position.set(r*cos(angle),.1+.83*phase,r*sin(angle));
    }
  }
  return {reset,cast,reason,remaining,silent,follow,drawn,update,
    trusting:a=>drawn(a) && !!call.voice,
    clearAim(){aim=null},
    label:a=>drawn(a)?" · Listening":aim===a?" · Lure":""};
})();
