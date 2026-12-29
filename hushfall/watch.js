// What the city knows survives a successful return home. During the hunt
// the detective works with copies of the positions, never a live player GPS.
const cityWatch = (() => {
  const file = () => saveData.watch ??= {heat:0,leads:[],status:"active"};
  const headlines = [
    "Quay Gazette · Night market reopens",
    "Rumours of a midnight stalker",
    "Curfew ordered after dark",
    "Police double foot patrols",
    "Ultraviolet teams arrive with dogs"
  ];
  // Heat decides how hard the city looks for you, but it needs nights to
  // organise. Each response has a first night, whatever the heat: rumours,
  // curfew, police, ultraviolet. Night 1 here is night 11 on screen.
  const firstNight = [1,1,3,5,8];
  // Someone is always on the beat. Another officer joins on each of these
  // nights, and a city at police heat sends one more on top.
  const officerNights = [1,3,6,9,13];
  const tier = (night=town().night) => {
    let n=Math.min(4,Math.floor(file().heat/20));
    while(night<firstNight[n]) n--;
    return n;
  };
  const officers = () => Math.min(officerNights.length,
    officerNights.filter(n=>town().night>=n).length+(tier()>=3?1:0));
  const squad=[], traps=[], stations=[{x:0,z:12},{x:22,z:-19},{x:48,z:11},{x:26,z:20},{x:0,z:-20},{x:52,z:-20}];
  // Rook starts from the third station, so the officers leave that one free.
  const post = i => stations[i<3?i-1:i];
  let leads=[], detective=null, nextLead=0, level=0, patrols=0, caughtUntil=0, active=false, cooldown=0;
  let recognition=0, unseen=0, rookReady=0, rested=false, favor=false, planted=false;
  function cool(points) {
    file().heat=Math.max(0,file().heat-points);
    keepTown();
  }
  function failedNight() {
    if(active && file().heat>0) cool(6);
  }
  function loseRook(dt,a) {
    const visible=!predator.high && !evolution.bats && sense(a).seen;
    if(!visible) {
      unseen+=dt;
      recognition=Math.max(0,recognition-2*dt);
      if(unseen>=1.5) {
        recognition=0;
        if(a.pursuing) {
          a.pursuing=false;
          a.goal=null;
          rookReady=elapsed+8;
          notify("Rook lost your trail");
        }
      }
      return;
    }
    unseen=0;
    if(elapsed<rookReady || !(victim || dragging || soaked>.5)) {
      recognition=0;
      return;
    }
    recognition+=dt;
    if(recognition>=3) {
      raise(6,"Rook identified you",a);
      recognition=0;
      rookReady=elapsed+15;
      a.pursuing=true;
      a.goal={x:p.x,z:p.z};
    }
  }
  function clue(o,kind) {
    if(!active || !o || !Number.isFinite(o.x)) return;
    if(leads.some(l=>l.kind===kind && dist(l,o)<1)) return;
    leads.push({x:o.x,z:o.z,kind});
    if(leads.length>24) { leads.shift(); nextLead=Math.max(0,nextLead-1); }
  }
  function closeCase() {
    const f=file();
    let deaths=0, mess=0, witnesses=0;
    for(const a of people) {
      if(a.dead && !a.hidden) {deaths++;clue(a,"body")}
      if(!a.dead && a.cried && !a.forgot) {witnesses++;clue(a,"statement")}
      if((a.dead || a.spared) && a.messy) mess++;
    }
    const found=leads.filter(l=>!l.old && l.kind==="discovery").length;
    const penalty=(f.rookDeath ? 15 : 0)+deaths*11+mess*4+witnesses*5+found*3;
    f.heat=clamp(Math.round(f.heat+(penalty ? Math.min(39,penalty)+suspicion*.08 : -16)),0,100);
    f.rookDeath=false;
    f.leads=leads.filter(l=>!l.old).slice(-6);
    f.summary=deaths+" bodies · "+witnesses+" witnesses · "+mess+" struggles";
    // The calendar has not moved on yet, and the paper is about tomorrow night.
    return "<p>"+headlines[tier(town().night+1)]+" · "+f.heat+"/100<br>"+f.summary+"</p>";
  }
  function officer(i,start) {
    if (elapsed < .1 && saveData.huntStart?.position) start = huntStart.awayFromPlayer(start);
    let a=squad[i];
    if(!a) {
      const model=person(i===0?0x936749:0x1c3451,false,i===0?3:6);
      a=squad[i]={model};
      extraGroups.push(model.root);
      prop(model.spine,"block",-.13,.51,-.16,.071,.095,.03,0xffcb63);
      if(i) {
        lampFan(a);
        a.fan.material.color.setHex(0x689cff);
      }
    }
    Object.assign(a,start,{speed:0,dir:0,goal:null,path:null,dest:null,wait:0,alarm:0,next:0,tracking:false,pursuing:false});
    a.model.root.visible=true;
    return a;
  }
  function clearAll() {
    active=false;
    for(const a of squad) if(a){
      a.model.root.visible=false;
      if(a.dog) a.dog.root.visible=false;
    }
    for(const t of traps)t.visible=false;
    detective=null;
    $("detective").hidden=true;
  }
  function startNight() {
    clearAll();
    active=true;
    const f=file();
    level=tier();
    patrols=officers();
    leads=f.leads.map(l=>({...l,old:true}));
    nextLead=cooldown=caughtUntil=0;
    recognition=unseen=rookReady=0;
    rested=favor=planted=false;
    suspicion=Math.min(30,f.heat*.4);
    for(let i=1;i<=patrols;i++) {
      const a=officer(i,post(i));
      a.next=i%stations.length;
      if(level===4){
        a.dog??=animal("dog");
        a.dog.root.visible=true;
        a.dog.x=a.x;a.dog.z=a.z;
        a.beam.material.color.setHex(0x9c56ff);
      } else a.beam.material.color.setHex(0x8bbaff);
    }
    if(level===4) for(let i=0;i<hideSpots.sewer.length;i++){
      let t=traps[i];
      if(!t) {
        t=traps[i]=new T.Group();
        extraGroups.push(t);
        const [x,z]=hideSpots.sewer[i];
        t.position.set(x,.09,z);
        for(let j=0;j<8;j++)
          prop(t,"block",.71*sin(j*PI/4),0,.71*cos(j*PI/4),.28,.06,.09,0xca8dff).rotation.y=j*PI/4;
      }
      t.visible=true;
    }
  }
  function patrol(a,dt) {
    const uv=level===4,d=dist(a,p);
    a.model.root.visible=d<32;
    if(walk(a,stations[a.next],uv?2:1.56,dt)) a.next=(a.next+1)%stations.length;
    const lit=!evolution.bats && !predator.high && d<S.beamRange &&
      Math.abs(delta(angle(a,p),a.dir))<S.halfAngle && clear(a,p,.04,1.2);
    if(a.model.root.visible){
      pose(a,dt);pointBeam(a);
      a.fan.material.color.setHex(uv?0xb36cff:0x7ba5eb);
    }
    if(uv) {
      const dog=a.dog;
      const f=angle(dog,a);
      if(dist(dog,a)>.83) move(dog,sin(f)*dt*2.7,-cos(f)*dt*2.7);
      dog.root.visible=d<21;
      dog.root.position.set(dog.x,.06,dog.z);
      dog.root.rotation.y=-f;
      for(let j=0;j<4;j++)dog.legs[j].rotation.x=.41*sin(elapsed*13+j*PI);
      if(lit) hunger+=dt*4;
      if(!evolution.bats && !predator.high && dist(dog,p)<4 && elapsed>a.alarm && clear(dog,p)) {
        a.alarm=elapsed+5;
        sound.tone(320,125,.18,.16,0,"square");
        raise(8,"Hound picked up your scent",dog);
      }
    }
    if(lit && elapsed>a.alarm) {
      a.alarm=elapsed+4;
      raise(uv?13:7,uv?"UV burn":level>=2?"Curfew violation":"Watcher spotted you",a);
    }
  }
  function approach() {
    return detective && dist(detective,p)<2.75 && clear(detective,p,.05) &&
      !predator.high && !predator.moving && !leap && !victim && !dragging && !evolution.bats;
  }
  function resolve(choice) {
    mode="play";
    recognition=0;rookReady=elapsed+12;detective.pursuing=false;
    const f=file(), a=detective;
    if(choice==="avoid"){cooldown=elapsed+12;return}
    if(choice==="lie") {
      a.goal=stations.reduce((v,s)=>dist(s,p)>dist(v,p)?s:v);
      nextLead=leads.length;
      rookReady=elapsed+30;
      if(!planted){planted=true;cool(8);notify("False lead · heat −8")}
      suspicion=Math.max(0,suspicion-9);
      return;
    }
    if(choice==="turn"){
      hunger+=20; f.status="turned";
      f.heat=Math.max(0,f.heat-15);
      humanity.record().relations["Ada Rook"]="ally";
    } else {
      f.status="dead"; f.rookDeath=true;
      humanity.deed("Ada Rook",true);
      town().missing.push("Ada Rook");
      stain(a,true);impactBlood(a,false);
      raise(25,"Detective down",a);
      f.heat=Math.min(100,f.heat+20);
    }
    a.model.root.visible=false;
    detective=null;
    keepTown();
  }
  function meet() {
    if(mode!=="play" || !approach())return;
    const opts=[["Walk away",()=>resolve("avoid")],["Give a false address",()=>resolve("lie")]];
    if(hunger<80)opts.push(["Turn her · +20 hunger",()=>resolve("turn")]);
    opts.push(["Kill her",()=>resolve("kill")]);
    mode="interview";
    panel("Detective Ada Rook","“I have a "+(detective.goal?.kind||"blood")+" lead. You keep turning up on the same streets. Why?”",opts,true);
  }
  function tick(dt) {
    if(!active)return;
    if(!rested && file().heat>0 && concealed>=12 && !recognition) {
      rested=true;
      cool(5);
      notify("Lying low · heat −5");
    }
    if(!favor && file().heat>0 && people.some(a=>a.ally && !a.dead && !a.spared && dist(a,p)<3 && clear(a,p))) {
      favor=true;
      cool(5);
      notify("Ally covered for you · heat −5");
    }
    if(level>=2 && elapsed>cooldown && !evolution.bats && !predator.high &&
        p.lit>.55 && running() && people.some(a=>!a.dead && !a.gone && sense(a).seen)) {
      cooldown=elapsed+12;
      raise(6,"Reported after curfew",{x:p.x,z:p.z});
    }
    if(level>=2 && elapsed>60 && elapsed<62 && !hunter && suspicion>=40){
      report=stations[0];deployHunter();
    }
    for(let i=1;i<=patrols;i++)patrol(squad[i],dt);
    if(level===4 && !predator.high && !evolution.bats && !leap)
      for(const t of traps)if(t.visible && dist(p,t.position)<.83) {
        t.visible=false;
        caughtUntil=elapsed+2.6;
        raise(11,"Silver snare",t.position);
      }
    if(!detective && leads.length && file().status==="active") detective=officer(0,stations[2]);
    if(detective) {
      const a=detective;
      a.speed=0;
      if(!a.goal && nextLead<leads.length) a.goal=leads[nextLead++];
      if(a.goal && (dist(a,a.goal)<1.2 || walk(a,a.goal,1.86,dt))){
        a.wait+=dt;
        if(a.wait>4){a.goal=null;a.wait=0}
      }
      loseRook(dt,a);
      a.model.root.visible=dist(a,p)<30;
      if(a.model.root.visible) pose(a,dt);
    }
    hide($("detective"),!approach());
  }
  document.getElementById("detective").onclick=meet;
  return {exposedStart:o=>stations.slice(0,Math.max(3,officers()+1)).some(a=>dist(a,o)<S.beamRange+1 && clear(a,o,.02,1.2)) || hideSpots.sewer.some(([x,z])=>hypot(x-o.x,z-o.z)<2),failedNight,
    get warning(){return active && recognition>0 ? "Rook watching · hide now · "+Math.ceil(3-recognition)+"s" : ""},
    startNight,clearAll,closeCase,clue,tick,meet,
    get snared(){return active && elapsed<caughtUntil},
    get headline(){return headlines[level]},
    get patrols(){return patrols}
  };
})();
