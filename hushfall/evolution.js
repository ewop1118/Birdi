// Nobody is born knowing how. A power is learned by watching somebody older use
// it, in a memory (witness.js). Blood from completed hunts pays for practice.
const evolution = (() => {
  const paths = [
    ["Body",["Claws",40,"Start with one extra grip."],["Bound",65,"Two more metres of reach."],["Wall climb",90,"Mastery increases climbing speed and endurance."],["Wings",135,"Glide to another roof."]],
    ["Shadow",["Slip",45,"Dash ahead from shadow."],["Bats",80,"Break pursuit as a swarm for four seconds."],["Blackout",110,"Extinguish the nearest lamp for this night."]],
    ["Mind",["Pulse",40,"Trace hearts through walls for twelve seconds."],["Calm",65,"Soothe a frightened person nearby."],["Forget",100,"Erase a nearby witness’s memory."]]
  ];
  const costs = {Wings:6,Slip:4,Bats:10,Blackout:5,Pulse:3,Calm:4,Forget:8,Hush:4,Lure:5,Voice:0};
  const bank = () => saveData.evolution ??= {blood:0,levels:[0,0,0]};
  const level = i => saveData.evolution?.levels[i] || 0;
  let until = 0, vision = 0, rig, signature, wings = [], out = [];
  const swarm = new T.Group(), bats = [];
  swarm.visible = false;
  extraGroups.push(swarm);
  function reward() {
    bank().blood += blood;
    saveData.ch = 4;
    saveData.room = "hunt";
    keepTown();
  }
  // The two ways of moving, and then the three paths in the order they're seen.
  const practice = {
    Hush:[45], Lure:[60], Snake:[50,"Coils in half the time."], Jaguar:[50,"Lands without a sound."],
    Claws:[40,"Start with another half grip."], Bound:[65,"Costs 2 hunger instead of 4."],
    "Wall climb":[90,"Move quietly on walls."], Endurance:[55,"60% longer climbs."], "Quiet hands":[65,"Silence climbing steps."], Wings:[135], Slip:[45], Bats:[80], Blackout:[110], Pulse:[40], Calm:[65], Forget:[100]
  };
  const place = name => {
    for (let i=0;i<paths.length;i++) for (let j=1;j<paths[i].length;j++) if (paths[i][j][0]===name) return [i,j];
    return null;
  };
  function knows(name) {
    if(name==="Voice")return knows("Lure") && knows("Calm");
    if(name==="Hush")return knows("Snake");
    if(name==="Lure")return knows("Snake") && knows("Pulse");
    const at = place(name);
    if (at) return level(at[0])>=at[1];
    return cathedral.active || !!saveData.ending || !!saveData.evolution?.seen?.[name];
  }
  function learn(name) {
    const at = place(name), b = bank(), q=slots(), first=!knows(name);
    if (at) b.levels[at[0]] = Math.max(b.levels[at[0]],at[1]);
    else (b.seen ??= {})[name] = 1;
    if(first && costs[name]){
      const i=[0,1,2].find(j=>!q[j]);
      if(i!==undefined)q[i]=name;
    }
    keepTown();
  }
  const practised = name => (name==="Quiet hands" && !!saveData.evolution?.practice?.["Wall climb"]) || !!saveData.evolution?.practice?.[name];
  const cost = name => practised(name) ? Math.ceil(costs[name]*.65) : costs[name];
  function screen() {
    const b = bank(), n = echoes.count, all = echoes.total;
    panel("Home · "+b.blood+" blood", !knows("Pulse") && !b.levels.some(Boolean)
      ? "My fingers hold on to brick. The rest I’ll have to learn.\nMemories "+n+" / "+all
      : "What I’ve watched them do, I can do. Doing it well takes blood.\nMemories "+n+" / "+all, [
      ...(b.basicClimb?[["Climbing",climbing]]:[]),
      ["Quick powers",()=>configure()],
      ["Movement",()=>branch(-1)],
      ...paths.map(([name],i)=>[name,()=>branch(i)]),
      ["Humanity",humanity.ledger],
      ["Back",()=>{}]
    ],true);
  }
  function climbing(){
    const b=bank(),opts=[],lines=[];
    for(const n of ["Endurance","Quiet hands"]){
      const [price,description]=practice[n];
      lines.push(n+" · "+description+(practised(n)?" ✓":" · "+price+" blood"));
      if(!practised(n) && b.blood>=price)opts.push([n,()=>{
        b.blood-=price;(b.practice??={})[n]=1;keepTown();climbing();
      }]);
    }
    panel("Climbing · "+b.blood+" blood",lines.join("\n"),[...opts,["Back",screen]],true);
  }
  function branch(i) {
    const b = bank(), names = i<0 ? ["Snake","Jaguar","Hush","Lure"] : paths[i].slice(1).map(a=>a[0]);
    const words = {Hush:"Silent footsteps for 7 seconds. You can still be seen.",Lure:"Draw one walker to your casting spot, then move away.",Snake:"Silent along walls. Coils in shadow.",Jaguar:"Up crates and brass ladders. Drops on people."};
    const buttons = [], lines = names.map(name=>{
      if (!knows(name)) return "Unseen · nobody’s shown me this yet";
      const [price,gain] = practice[name], did = practised(name);
      if (name!=="Wall climb" && !did && price<=b.blood) buttons.push(["Practise "+name+" · "+price,()=>{
        b.blood -= price;
        (b.practice ??= {})[name] = 1;
        keepTown();
        branch(i);
      }]);
      return (did?"✓ ":"")+name+" · "+(i<0?words[name]:paths[i][names.indexOf(name)+1][2])
        +(did || name==="Wall climb"?"":" Practise for "+price+": "+(gain||"costs "+Math.ceil(costs[name]*.65)+" hunger instead of "+costs[name]+".").toLowerCase());
    });
    panel((i<0?"Movement":paths[i][0])+" · "+b.blood+" blood",lines.join("\n"),[...buttons,["Back",screen]],true);
  }
  // The changes themselves, for anyone who has them.
  function grow(on,what) {
    const made = [];
    const joint = (parent,x,y,z) => {
      const g = new T.Group();
      parent.add(g);
      g.position.set(x,y,z);
      on.growth?.push(g);
      made.push(g);
      return g;
    };
    for (const s of [-1,1]) {
      if (what==="claws") {
        const hand=joint(on.arms[s<0?0:1][1],0,-.41,-.032);
        for(let j=-1;j<=1;j++)
          prop(hand,"limb",j*.026,-.05,0,.016,.135,.016,0xd4c2a1).rotation.x=.36;
      } else {
        const wing=joint(on.spine,s*.17,.54,.15);
        for(let j=0;j<9;j++){
          const h=1.03-j*.086+.13*sin(j*2);
          prop(wing,"block",s*(.11+j*.2),.17+j*.028-h/2,0,.215,h,.045,j%3?0x3b1d35:0x592338);
          prop(wing,"limb",s*(.11+j*.2),.18+j*.028,0,.065,.23,.064,0xb49789).rotation.z=s*1.71;
        }
      }
    }
    return made;
  }
  function spread(pair,open,flap) {
    for(let j=0;j<pair.length;j++) {
      const s=j?1:-1;
      pair[j].rotation.set(0,open?-.18*s:-1.12*s,s*(open ? .15*sin(flap) : -.93));
      pair[j].scale.setScalar(open?1:.56);
    }
  }
  function dress() {
    const key = level(0)*100+level(1)*10+level(2);
    if (rig===p.model && key===signature) return;
    if (rig) for (const g of rig.growth || []) {
      g.removeFromParent();
      g.traverse(m=>m.material?.dispose());
    }
    rig=p.model;
    signature=key;
    wings=[];
    rig.growth=[];
    const count=level(0)+level(1)+level(2);
    function joint(parent,x,y,z) {
      const g=new T.Group();
      parent.add(g);
      g.position.set(x,y,z);
      rig.growth.push(g);
      return g;
    }
    for (const m of rig.head.children) {
      if (m.position.z===-.138 && m.position.y===.056) m.scale.y=.018+count*.003;
      if (m.position.z===-.1305) m.material.color.setHex(level(2)?0xffd45e:0xff2a22);
    }
    if (level(0)) grow(rig,"claws");
    if (level(0)>=4) wings=grow(rig,"wings");
    for (const s of [-1,1]) {
      if (level(1)) {
        const cheek=joint(rig.head,s*.066,.142,-.127);
        for(let j=0;j<3;j++)
          prop(cheek,"block",j*s*.008,-j*.014,0,.005,.021,.005,0x552443).rotation.z=s*(j%2?-.39:.7);
      }
    }
  }
  function reset() {
    streetPowers.reset();
    until=vision=0;
    swarm.visible=false;
    for (const o of out) {
      o.lamp.set(o.x,o.z);
      if (o.glow) o.glow.visible=true;
      o.cap.visible=false;
    }
    out=[];
    if (rig === p.model) rig.root.visible=true;
    signature=-1;
  }
  function update() {
    streetPowers.update();
    dress();
    spread(wings,predator.flying,elapsed*6);
    swarm.visible=elapsed<until;
    p.model.root.visible=!swarm.visible;
    if (!swarm.visible) return;
    fly(p.x,1.2,p.z,elapsed,.76);
  }
  function fly(x,y,z,t,wide) {
    if(!bats.length) for(let i=0;i<14;i++){
      const g=new T.Group();
      swarm.add(g);bats.push(g);
      prop(g,"ball",0,0,0,.095,.13,.17,0x180f23);
      for(const s of [-1,1]) prop(g,"ball",s*.11,0,0,.22,.036,.14,0x431932);
    }
    swarm.visible=wide>0;
    for(let i=0;i<bats.length;i++){
      const g=bats[i], f=i*2.4+t*4;
      g.position.set(x+wide*sin(f),y+.82*wide*cos(i*13+t*3),z+wide*cos(f));
      g.rotation.y=f;
      g.children[1].rotation.z=sin(f*6);
      g.children[2].rotation.z=-sin(f*6);
    }
  }
  function blackout(probe=false) {
    if(refuge.inside){
      if(!refuge.bright)return false;
      if(!probe)refuge.switchLamp();
      return true;
    }
    let lamp,d=9;
    for (const l of lamps) {
      const r=hypot(p.x-l.x,p.z-l.y);
      if(r<d){lamp=l;d=r}
    }
    if(!lamp) return false;
    if(probe)return true;
    const x=lamp.x,z=lamp.y,y=lamps.indexOf(lamp)<3?3.3:4.6;
    const glow=city.children.find(o=>o.isSprite && o.position.x===x && o.position.z===z);
    if(glow) glow.visible=false;
    const cap=lamp.cap ??= new T.Group();
    if(!cap.children.length) {
      extraGroups.push(cap);
      const size=y===3.3 ? .27 : .54;
      prop(cap,"block",x,y,z,size,size*1.5,size,0x131b22);
    }
    cap.visible=true;
    out.push({lamp,x,z,glow,cap});
    lamp.set(9000,9000);
    return true;
  }
  function influence(forget,probe=false) {
    let who, d=8;
    for(const a of people) {
      if(a.dead || a.gone || dist(p,a)>=d || !clear(p,a,.02,1.4)) continue;
      if(forget ? !(a.memory || a.cried || a.wary || town().spared.includes(a.who?.name)) : !(a.alert>.25 || a.fear>0)) continue;
      const r=dist(p,a);
      if(r<d){who=a;d=r}
    }
    if(!who) return false;
    if(probe)return true;
    who.check=null;
    who.alert=who.fear=who.turn=0;
    who.escape=null;
    if(!who.spared) who.state="Calm";
    if(forget) {
      who.cried=who.memory=who.wary=false;
      who.forgot=true;
      town().spared=town().spared.filter(n=>n!==who.who?.name);
      keepTown();
    }
    return true;
  }
  function use(name) {
    if(name==="Voice"){
      if(streetPowers.cast(name))longNight.used(name);
      else if(!borrowedVoice.confirming)denial=notice;
      return;
    }
    if(hunger+cost(name)>=100) return notify("Too hungry");
    let ok=true;
    switch(name) {
      case "Hush":case "Lure": ok=streetPowers.cast(name);break;
      case "Wings": ok=predator.glide();break;
      case "Pulse": vision=elapsed+12;break;
      case "Blackout": ok=cathedral.active ? cathedral.counter(name) : blackout();break;
      case "Slip": {
        if(cathedral.active ? !cathedral.shadow() : p.lit>=lightField.exposed) return notify("Find shadow first");
        const x=p.x,z=p.z;
        for(let i=0;i<36;i++){
          const dx=sin(p.yaw)*.18,dz=-cos(p.yaw)*.18;
          if(blocked(p.x+dx,p.z+dz))break;
          p.x+=dx;p.z+=dz;
        }
        ok=p.x!==x||p.z!==z;
        break;
      }
      case "Bats":
        until=elapsed+4;
        exposure=0;report=null;
        break;
      default:ok=cathedral.active ? cathedral.counter(name) : influence(name==="Forget");
    }
    if(!ok) return notify(name==="Wings"?"Face a clear roof":"No valid target nearby");
    longNight.used(name);
    hunger+=cost(name);
    sound.tone(440,66,.44,.14);
    notify(name+" · +"+cost(name)+" hunger");
  }
  const names = Object.keys(costs);
  const buttons = [1,2,3].map(i=>document.getElementById("quick"+i));
  function slots() {
    const b=bank();
    // Derived powers must never displace the original slots on older saves.
    if(!b.quick) b.quick=names.filter(n=>n!=="Hush" && n!=="Lure" && n!=="Voice" && knows(n)).slice(0,3);
    return b.quick;
  }
  function equipped() {
    const q=slots();
    if(!cathedral.active)return q;
    // The tomb must work even in a chapter replay without memories.
    const required=predator.high && knows("Wings")?"Wings":"Pulse";
    return q.includes(required)?q:[required,...q.slice(0,2)];
  }
  function configure(back=screen) {
    const q=slots();
    function chooseSlot(i) {
      panel("Button "+(i+1),"Choose a power. Choosing one already equipped swaps buttons.",[
        ...names.filter(knows).map(n=>[n==="Voice"?"Borrow a voice · humanity":n+" +"+cost(n),()=>{
          const old=q.indexOf(n);
          if(old>=0)q[old]=q[i];
          q[i]=n;
          keepTown();
          configure(back);
        }]),
        ["Empty",()=>{q[i]=null;keepTown();configure(back)}],
        ["Back",()=>configure(back)]
      ],true);
    }
    const help=knows("Hush")?"Hush silences steps for 7s. ":"Choose a button. ";
    const lure=knows("Lure")?"Lure calls one walker to this spot. Move away. ":"";
    const voice=knows("Voice")
      ? "Voice copies your last feed. Press once to see the humanity price, again to call. A nearby double or a found body gives you away."
      : "Each use raises hunger.";
    panel("Quick powers",help+lure+voice,[
      ...buttons.map((_,i)=>[(i+1)+" · "+(q[i]||"Empty"),()=>chooseSlot(i)]),
      ["Back",back]
    ],true);
  }
  function reason(n) {
    if(!predator.free())return "Busy";
    if(n!=="Voice" && hunger+cost(n)>=100)return "Too hungry";
    if(n==="Wings")return predator.glide(true)?"":"Face another roof from above";
    if(n==="Pulse")return elapsed<vision?"Pulse already active":"";
    if(predator.high)return "Descend first";
    if(n==="Hush" || n==="Lure" || n==="Voice")return streetPowers.reason(n);
    if(n==="Slip"){
      if(cathedral.active?!cathedral.shadow():p.lit>=lightField.exposed)return "Find shadow first";
      if(blocked(p.x+sin(p.yaw)*.18,p.z-cos(p.yaw)*.18))return "Path blocked";
    }
    if(!cathedral.active){
      if(n==="Blackout" && !blackout(true))return "No lamp nearby";
      if((n==="Calm" || n==="Forget") && !influence(n==="Forget",true))
        return n==="Calm"?"Nobody frightened nearby":"No witness nearby";
    }
    return "";
  }
  let denial;
  function quick(i) {
    if(mode!=="play")return;
    const n=equipped()[i];
    if(!n || !(knows(n) || (cathedral.active && n==="Pulse")))return;
    const why=reason(n);
    if(n!=="Voice" || why)borrowedVoice.cancel();
    denial=why;
    if(why)return notify(why);
    use(n);
  }
  function drawQuick() {
    streetPowers.clearAim();
    const q=equipped();
    hide($("powers"),!q.some(Boolean));
    buttons.forEach((el,i)=>{
      const n=q[i];
      hide(el,!n);
      if(!n)return;
      const seconds=n==="Pulse"?Math.max(0,Math.ceil(vision-elapsed)):
        n==="Bats"?Math.max(0,Math.ceil(until-elapsed)):streetPowers.remaining(n);
      const voice=n==="Voice";
      const fee=voice && borrowedVoice.price();
      const price=voice?(fee?"−"+fee+" H":"Feed"):"+"+cost(n);
      show(el,"text",(voice && borrowedVoice.confirming?"Call?":n)+"\n"+(seconds?seconds+"s":price));
      el.classList.toggle("inUse",!voice && n!=="Lure" && !!seconds);
      el.classList.toggle("unavailable",!!reason(n));
    });
  }
  buttons.forEach((el,i)=>el.onclick=()=>quick(i));
  document.getElementById("loadout").onclick=()=>configure(()=>{});
  document.getElementById("evolve").onclick=screen;
  return {isSwarm:g=>g===swarm,reward,screen,reset,update,quick,drawQuick,configure,level,bank,knows,learn,practised,grow,spread,fly,
    get denial(){return denial},
    get bats(){return mode==="play" && elapsed<until},
    get pulse(){return elapsed<vision}
  };
})();
