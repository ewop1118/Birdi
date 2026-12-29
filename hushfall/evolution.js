// Active powers use hunger. Purchases draw only from completed hunts.
const evolution = (() => {
  const paths = [
    ["Body",["Claws",40,"Hold a struggling victim longer."],["Bound",65,"Two more metres of reach."],["Wall climb",90,"Cling to tall masonry in Jaguar."],["Wings",135,"Glide to another roof."]],
    ["Shadow",["Slip",45,"Dash ahead from shadow."],["Bats",80,"Break pursuit as a swarm for four seconds."],["Blackout",110,"Extinguish the nearest lamp for this night."]],
    ["Mind",["Pulse",40,"Trace hearts through walls for twelve seconds."],["Calm",65,"Soothe a frightened person nearby."],["Forget",100,"Erase a nearby witness’s memory."]]
  ];
  const costs = {Wings:9,Slip:6,Bats:14,Blackout:8,Pulse:4,Calm:6,Forget:12};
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
  function screen() {
    const b = bank();
    panel("Home · "+b.blood+" blood", "What will you let the hunger change?", [
      ...paths.map(([name,...list],i)=>[name+" "+level(i)+"/"+list.length,()=>branch(i)]),
      ["Humanity",humanity.ledger],
      ["Back",()=>{}]
    ],true);
  }
  function branch(i) {
    const b = bank(), path = paths[i], n = level(i), ability = path[n+1];
    const buttons = [["Back",screen]];
    let detail = "Path complete.";
    if (ability) {
      const [name,price,description] = ability;
      detail = name+" · "+price+" blood\n"+description;
      if (price<=b.blood) buttons.unshift(["Learn "+name,()=>{
        b.blood -= price;
        b.levels[i]++;
        keepTown();
        branch(i);
      }]);
      else detail += "\nNeed "+(price-b.blood)+" more.";
    }
    panel(path[0]+" · "+b.blood+" blood",path.slice(1).map((a,j)=>(j<n?"✓ ":"")+a[0]).join("  ›  ")+"\n"+detail,buttons,true);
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
    for (const s of [-1,1]) {
      if (level(0)) {
        const hand=joint(rig.arms[s<0?0:1][1],0,-.41,-.032);
        for(let j=-1;j<=1;j++)
          prop(hand,"limb",j*.026,-.05,0,.016,.135,.016,0xd4c2a1).rotation.x=.36;
      }
      if (level(1)) {
        const cheek=joint(rig.head,s*.066,.142,-.127);
        for(let j=0;j<3;j++)
          prop(cheek,"block",j*s*.008,-j*.014,0,.005,.021,.005,0x552443).rotation.z=s*(j%2?-.39:.7);
      }
      if (level(0)>=4) {
        const wing=joint(rig.spine,s*.17,.54,.15);
        wings.push(wing);
        for(let j=0;j<9;j++){
          const h=1.03-j*.086+.13*sin(j*2);
          prop(wing,"block",s*(.11+j*.2),.17+j*.028-h/2,0,.215,h,.045,j%3?0x3b1d35:0x592338);
          prop(wing,"limb",s*(.11+j*.2),.18+j*.028,0,.065,.23,.064,0xb49789).rotation.z=s*1.71;
        }
      }
    }
  }
  function reset() {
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
    dress();
    const flying=predator.flying;
    for(let j=0;j<wings.length;j++) {
      const s=j?1:-1;
      wings[j].rotation.set(0,flying?-.18*s:-1.12*s,s*(flying ? .15*sin(elapsed*6) : -.93));
      wings[j].scale.setScalar(flying?1:.56);
    }
    swarm.visible=elapsed<until;
    p.model.root.visible=!swarm.visible;
    if (!swarm.visible) return;
    for(let i=0;i<bats.length;i++){
      const g=bats[i], f=i*2.4+elapsed*4;
      g.position.set(p.x+.76*sin(f),1.2+.62*cos(i*13+elapsed*3),p.z+.76*cos(f));
      g.rotation.y=f;
      g.children[1].rotation.z=sin(f*6);
      g.children[2].rotation.z=-sin(f*6);
    }
  }
  function blackout() {
    let lamp,d=9;
    for (const l of lamps) {
      const r=hypot(p.x-l.x,p.z-l.y);
      if(r<d){lamp=l;d=r}
    }
    if(!lamp) return false;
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
  function influence(forget) {
    let who, d=8;
    for(const a of people) {
      if(a.dead || a.gone || !clear(p,a,.02,1.4)) continue;
      if(forget ? !(a.memory || a.cried || a.wary || town().spared.includes(a.who?.name)) : !(a.alert>.25 || a.fear>0)) continue;
      const r=dist(p,a);
      if(r<d){who=a;d=r}
    }
    if(!who) return false;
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
    if(hunger+costs[name]>=100) return notify("Too hungry");
    let ok=true;
    switch(name) {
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
        if(!bats.length) for(let i=0;i<14;i++){
          const g=new T.Group();
          swarm.add(g);bats.push(g);
          prop(g,"ball",0,0,0,.095,.13,.17,0x180f23);
          for(const s of [-1,1]) prop(g,"ball",s*.11,0,0,.22,.036,.14,0x431932);
        }
        until=elapsed+4;
        exposure=0;report=null;
        break;
      default:ok=cathedral.active ? cathedral.counter(name) : influence(name==="Forget");
    }
    if(!ok) return notify(name==="Wings"?"Face a clear roof":"No valid target nearby");
    hunger+=costs[name];
    sound.tone(440,66,.44,.14);
    notify(name+" · +"+costs[name]+" hunger");
  }
  function list() {
    if(mode!=="play" || cathedral.cinematic || victim || leap || dragging || predator.moving || elapsed<until) return;
    const opts=[];
    if(cathedral.active && !level(2)) opts.push(["Pulse +4",()=>{mode="play";use("Pulse")}]);
    for(const path of paths){
      for(let j=1;j<=level(paths.indexOf(path));j++){
        const name=path[j][0];
        if(!costs[name] || (predator.high && name!=="Wings" && name!=="Pulse") || (!predator.high && name==="Wings")) continue;
        opts.push([name+" +"+costs[name],()=>{mode="play";use(name)}]);
      }
    }
    if(!opts.length) return notify("Unlock active powers at home");
    mode="powers";
    panel("Powers · hunger "+Math.floor(hunger),"Each use raises hunger.",[...opts,["Back",()=>{mode="play"}]],true);
  }
  document.getElementById("powers").onclick=list;
  document.getElementById("evolve").onclick=screen;
  return {reward,screen,reset,update,list,level,bank,
    get bats(){return mode==="play" && elapsed<until},
    get pulse(){return elapsed<vision}
  };
})();
