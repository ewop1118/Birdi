// Only the price and the story people tell survive a hunt. Never save an
// actor, a route, or permission to spend humanity on the next button press.
const borrowedVoice=(()=>{
  const friendRange=24, concernRange=10, recognitionRange=8;
  let source, preview, speech, lip, next=0;
  function cancel(){preview=null}
  function quiet(){
    if(lip)lip.position.y=lip.restY;
    lip=speech=null;
  }
  function reset(){
    cancel();quiet();
    source=null;
    next=0;
  }
  function remember(a,dead){
    cancel();quiet();
    if(!a.who || !evolution.knows("Voice")){source=null;return}
    // A room's actors are disposed on exit. Keep the doorway, not the rig.
    source={who:a.who,dead,actor:refuge.inside?null:a,door:refuge.inside?refuge.address:null};
  }
  function discovered(who){
    if(source?.dead && source.who.name===who?.name)source.found=true;
  }
  function familiar(a){
    const s=source.actor;
    return townsfolk[source.who.friend]?.name===a.who.name ||
      townsfolk[a.who.friend]?.name===source.who.name ||
      !!s && (s.mate===a || a.mate===s || s.last===a || a.last===s);
  }
  function eligible(a){
    return a.who && a.who.name!==source.who.name && atEase(a) && !a.hidden &&
      !(a.safe>0 || a.trip?.warning || a.trip?.last || a.unmasked);
  }
  function listener(){
    // Only search on input. One normal street route, never a ray through a wall.
    let best=null,rank=Infinity;
    for(const a of people){
      if(!eligible(a))continue;
      const d=dist(a,p), friend=familiar(a);
      if(d>(friend?friendRange:concernRange))continue;
      const score=d+(friend?0:friendRange+1);
      if(score<rank){best=a;rank=score}
    }
    return best;
  }
  function price(){return source?humanity.voicePrice(source.dead):0}
  function remaining(){return Math.max(0,Math.ceil(next-elapsed))}
  function reason(){
    if(!source)return "Feed on someone first";
    if(remaining())return "Voice recovering";
    if(humanity.record().score<price())return "Need "+price()+" humanity";
    if(cityWatch.warning || exposure>0)return "Break sight first";
    return "";
  }
  function exposed(call){
    const s=call.voice, real=s.actor || s.door;
    const nearby=!s.dead && real && !real.gone && !real.hidden &&
      (dist(real,p)<=recognitionRange || dist(real,call.a)<=recognitionRange);
    if(!s.found && !nearby)return false;
    const a=call.a, name=firstName(s.who.name);
    if(speech)speech.line+=" · "+firstName(a.who.name)+" fled";
    a.unmasked=a.memory=a.wary=true;
    a.ally=false;
    panic(a,14,"False voice");
    speakUp(a,s.dead?"They found "+name+"’s body!":name+" is right there!");
    humanity.heardVoice(s.who.name,a.who.name,s.dead);
    return true;
  }
  function cast(){
    const a=listener();
    if(!a){cancel();notify("Nobody in earshot");return}
    if(!preview || elapsed>=preview.until || preview.a!==a){
      const line=firstName(source.who.name)+" → "+firstName(a.who.name)+" · −"+price()+" humanity · Press again";
      preview={a,line,until:elapsed+4};
      return;
    }
    // A duplicate release in the same frame cannot accept an unseen price.
    if(preview.shownAt==null || elapsed-preview.shownAt<.3)return;
    cancel();
    const goal={x:p.x,z:p.z}, path=route(a,goal);
    if(!path.length){notify("No path to you");return}
    if(!humanity.borrow(source.who.name,source.dead))return;
    next=elapsed+20;
    const line=cathedral.imitate(source.who);
    speech={line,at:elapsed};
    lip=p.model.head.lowerLip;
    a.dest=goal;a.path=path;
    return {a,voice:source,goal,repath:elapsed+.75,friend:familiar(a)};
  }
  function update(){
    if(preview && (elapsed>=preview.until || !predator.free() || predator.high ||
        refuge.inside || refuge.lock || reason()))cancel();
    if(!speech)return;
    const t=elapsed-speech.at;
    if(t>=2.6 || victim || leap || refuge.inside)return quiet();
    if(lip)lip.position.y=lip.restY-(t<.96 ? .018*Math.abs(sin(t*13))*sin(t*PI/.96) : 0);
  }
  function approach(c,dt){
    const a=c.a;
    if(!c.answered && dist(a,p)<13){
      c.answered=true;
      speakUp(a,c.friend?firstName(c.voice.who.name)+"? I’m coming!":"Hold on! Where are you?");
    }
    if(dist(a,p)<=1.35 && clear(a,p,.32)){
      c.until=Math.min(c.until,elapsed+1.8);
      a.dir=angle(a,p);
      a.look=.4*sin(elapsed*4);
      return true;
    }
    // Retarget only after meaningful movement. Reaching a stale destination
    // just before the next search should not end the pursuit.
    if(dist(c.goal,p)>.9 && elapsed>=c.repath){
      c.repath=elapsed+.75;
      c.goal={x:p.x,z:p.z};
    }
    if(dist(a,c.goal)<.15 && elapsed<c.repath)return true;
    if(!walk(a,c.goal,c.friend?3.9:2.9,dt))return true;
    return dist(a,c.goal)<.15;
  }
  return {reset,cancel,remember,discovered,price,remaining,reason,cast,exposed,update,approach,
    caption(){
      if(preview)preview.shownAt??=elapsed;
      return preview?.line || speech?.line || "";
    },
    get confirming(){return !!preview}};
})();
