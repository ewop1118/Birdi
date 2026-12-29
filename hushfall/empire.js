// Fronts are won in person. Crew, turf and the treasury persist between shifts.
const empire=(()=>{
  const sites=[
    {name:"Bar",x:-5.6,z:4,side:1,benefit:"Cut suspicion by 10"},
    {name:"Butcher",x:17.4,z:4,side:1,benefit:"Relieve 18 hunger"},
    {name:"Taxi office",x:27.6,z:15,side:-1,benefit:"Lose a pursuing hunter"},
    {name:"Hotel",x:53.6,z:-18,side:-1,benefit:"Bank 25 evolution blood"}
  ];
  const roles=["Guard","Broker","Lookout"], family=["Vesper House","The Salt Court"];
  let active=false, chosen=-1, nextRaid=0, raid=-1, deadline=0, rival;
  const crew=[], signs=[], used=new Set();
  const state=()=>saveData.empire ??= {cash:80,crew:[],owned:[false,false,false,false],raids:0};
  const turned=name=>saveData.empire?.crew.some(o=>o.name===name);
  function clearAll(){
    active=false;
    $("crew").hidden=true;
    for(const o of crew)o.model.root.visible=false;
    for(const pair of signs)for(const m of pair)m.visible=false;
    if(rival)rival.model.root.visible=false;
  }
  function place(i){
    const o=state().crew[i], s=sites[o.site];
    let a=crew[i];
    if(!a || a.name!==o.name){
      if(a) {
        extraGroups.splice(extraGroups.indexOf(a.model.root),1);
        removeActor(a);
      }
      const style=o.index<5?o.index:{...defaultLook,...townsfolk[o.index].look};
      a=crew[i]={name:o.name,model:person(routes[o.index][0],false,style),speed:0};
      extraGroups.push(a.model.root);
      for(const side of [-1,1])prop(a.model.head,"block",side*.05,.176,-.146,.019,.015,.01,0xff312e);
    }
    Object.assign(a,{x:s.x,z:s.z+.9,dir:s.side*PI/2});
    a.model.root.visible=true;
  }
  function begin(){
    clearAll();
    if(!saveData.ending || saveData.ch===5)return;
    active=true;
    const e=state();
    used.clear();chosen=raid=-1;nextRaid=55;
    if(!signs.length){
      for(let i=0;i<4;i++){
        const s=sites[i];
        signs.push([false,true].map(ours=>{
          const m=sign(scene,[s.name.toUpperCase(),ours?"◆ QUAY ◆":family[i%2]],s.x-s.side*1.05,2.8,s.z,2.45,.94,ours?"#79ffdb":"#a83351",ours?"#0d3438":"#ffe3bf",34);
          m.rotation.y=s.side*PI/2;
          m.visible=false;
          return m;
        }));
      }
      rival={model:person(0x681b4b,false,4),speed:0};
      extraGroups.push(rival.model.root);
      rival.model.root.visible=false;
    }
    e.crew.forEach((_,i)=>place(i));
    $("crew").hidden=false;
    e.crew.forEach(o=>{if(o.role==="Lookout")suspicion=Math.max(0,suspicion-6)});
  }
  function resume(){
    mode="play";keepTown();
  }
  function assign(o){
    panel(o.name+" · "+sites[o.site].name,"Guard stops raids here. Broker earns £15 per night. Lookout lowers starting suspicion by six.",
      roles.map(role=>[role,()=>{o.role=role;resume()}]),true);
  }
  function recruit(a,i){
    const e=state(),index=townsfolk.indexOf(a.who);
    const o={name:a.who.name,index,site:i,role:"Guard"};
    e.crew.push(o);
    hunger+=12;
    stopLife(a);
    if(dogRig?.owner===a)dogRig.on=dogRig.root.visible=false;
    const n=people.indexOf(a);
    const [,pace,path]=routes[index];
    const replacement=makePerson(0,pace,path,100+index,strangerLook(index+42));
    replacement.who=passerby(index+town().night);
    replacement.safe=5;
    a.tag.remove();removeActor(a);people[n]=replacement;
    place(e.crew.length-1);
    humanity.record().relations[o.name]="turned";
    keepTown();
    assign(o);
  }
  function collect(i){
    const e=state();
    if(i===0)suspicion=Math.max(0,suspicion-10);
    if(i===1)hunger=Math.max(0,hunger-18);
    if(i===2){
      exposure=0;
      if(hunter){hunter.tracking=false;report=dist(p,home)>20?home:sites[3]}
    }
    if(i===3)evolution.bank().blood+=25;
    used.add(i);e.cash+=10;
    sound.tone(530,670,.18,.12);
    resume();notify(sites[i].benefit+" · £10");
  }
  function manage(){
    if(!active || mode!=="play" || leap || victim || dragging || predator.moving || predator.high || evolution.bats)return;
    mode="business";
    const e=state(), buttons=[];
    let text="Turn a regular within 3 m. Walk to a sign to claim that front.";
    const a=people.filter(a=>!a.dead&&!a.spared&&townsfolk.includes(a.who)&&dist(p,a)<3&&clear(p,a,.04)).sort((a,b)=>dist(a,p)-dist(b,p))[0];
    const spot=sites.findIndex((_,i)=>!e.crew.some(o=>o.site===i));
    if(a && spot>=0 && hunger<88)buttons.push(["Turn "+a.who.name+" · +12 hunger",()=>recruit(a,spot)]);
    const here=sites.findIndex(s=>dist(s,p)<3.2&&clear(p,s,.04));
    if(here>=0){
      const site=sites[here], o=e.crew.find(o=>o.site===here);
      text=site.name+" · "+site.benefit;
      if(raid===here)buttons.push(["Drive off "+family[e.raids%2],()=>repel()]);
      if(o)buttons.push([o.name+" · "+o.role,()=>assign(o)]);
      if(!e.owned[here] && e.cash>=30)buttons.push(["Take over · £30",()=>{
        e.cash-=30;e.owned[here]=true;chosen=-1;
        resume();notify("The "+site.name+" is yours");
      }]);
      if(e.owned[here] && !used.has(here))buttons.push(["Collect",()=>collect(here)]);
    }
    buttons.push(["Streets",map],["Back",resume]);
    panel("Empire · £"+e.cash+" · "+e.owned.filter(Boolean).length+"/4",text,buttons,true);
  }
  function map(){
    const e=state();
    panel("Bracken Quay","Pick a street to track its sign.",sites.map((s,i)=>[
      s.name+" · "+(e.owned[i]?"Ours":family[i%2])+" · "+Math.ceil(dist(p,s))+" m",
      ()=>{chosen=i;resume()}
    ]).concat([["Clear",()=>{chosen=-1;resume()}]]),true);
  }
  function repel(){
    rival.model.root.visible=false;
    state().cash+=15;raid=chosen=-1;nextRaid=elapsed+68;
    resume();notify("Raid broken · £15");
  }
  function tick(dt){
    if(!active)return;
    const e=state();
    for(let i=0;i<4;i++){
      const near=dist(p,sites[i])<34;
      signs[i][0].visible=near&&!e.owned[i];signs[i][1].visible=near&&e.owned[i];
    }
    for(let i=0;i<e.crew.length;i++){
      const a=crew[i];
      a.model.root.visible=dist(p,a)<26;
      if(a.model.root.visible){a.look=.46*sin(elapsed+i);pose(a,dt)}
    }
    if(raid<0 && elapsed>=nextRaid){
      nextRaid=elapsed+15;
      for(let j=0;j<4;j++){
        const i=(e.raids+j)%4;
        if(!e.owned[i])continue;
        raid=chosen=i;e.raids++;deadline=elapsed+42;
        const s=sites[i];
        Object.assign(rival,{x:s.x,z:s.z-.9,dir:PI});
        notify(family[e.raids%2]+" at the "+s.name);
        break;
      }
    }
    if(raid>=0){
      rival.model.root.visible=dist(p,rival)<30;
      if(rival.model.root.visible){rival.gesture=true;pose(rival,dt)}
      if(elapsed>deadline){
        const guard=e.crew.some(o=>o.site===raid && o.role==="Guard");
        if(!guard)e.owned[raid]=false;
        notify(guard?"Your guard held the corner":"The rival family took the "+sites[raid].name);
        rival.model.root.visible=false;
        raid=chosen=-1;nextRaid=elapsed+68;keepTown();
      }
    }
  }
  function ui(){
    if(!active || chosen<0 || victim || dragging || leap || exposure)return;
    const site=sites[chosen];
    show($("bearing"),"display","block");
    show($("bearing"),"transform","rotate("+delta(angle(p,site),p.yaw)+"rad)");
    show($("hintText"),"text",site.name+" · "+Math.ceil(dist(p,site))+" m"+(raid>=0?" · Raid "+Math.ceil(deadline-elapsed)+"s":""));
  }
  function payday(){
    if(!active)return;
    const e=state();
    e.cash+=25+e.crew.filter(o=>o.role==="Broker").length*15;
  }
  document.getElementById("crew").onclick=manage;
  return {clearAll,begin,tick,ui,payday,manage,turned};
})();
