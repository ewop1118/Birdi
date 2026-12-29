// The flat shares the original room's open floor and the city's prop batches.
const flatLife=(()=>{
 const group=new T.Group(),rain=[], fittings={},paper=0xd4be90,oak=0x563631,ink=0x172532;
 extraGroups.push(group);group.visible=false;
 let next=0,noise=0,screen,chair,photo;
 const bought=()=>story.flatKit??={};
 const night=()=>story.ch===4.5||story.ch===3.5;
 const stage=()=>night()?3:story.change?2:story.day>=4||story.ch===3?1:0;
 const line=(title,words)=>panel(title,words,[["Back",menu]]);
 const items=[["bed","Quilt",24],["chair","Armchair",32],["paint","Blue walls",28],["poster","Harbour print",15],["blind","Blackout curtains",36],["lock","Deadbolts",19],["cold","Blood fridge",55],["hide","Hidden study",95]];
 function build(){
   const b=(...v)=>prop(group,"block",...v);
   const kit=(key,...v)=>{const m=b(...v);(fittings[key]??=[]).push(m);return m};
   // The wash alcove is open toward the camera. Frosted tiles, basin, taps, shower riser.
   for(let j=0;j<7;j++)for(let k=0;k<5;k++)b(-5.78,.24+.46*j,-.44+.46*k,.05,.44,.44,(j+k)%2?0x588287:0x52747c);
   b(-5.31,.48,.03,.83,.94,.85,oak);b(-5.25,.99,.03,1,.12,.92,paper);
   b(-5.25,1.06,.03,.68,.04,.57,0x426476);b(-5.56,1.18,.03,.08,.35,.08,0xc0b395);
   b(-5.42,1.32,.03,.35,.07,.08,0xc0b395);
   b(-5.63,2,.02,.14,1.17,.94,0x93c1c9);b(-5.59,1.54,1.72,.06,2.6,.06,paper);
   b(-5.27,2.82,1.72,.7,.06,.07,paper);b(-4.96,2.7,1.72,.26,.15,.28,ink);
   for(let i=0;i<6;i++)kit("broken",-5.53,1.76+i*.08,.17*sin(i),.03,.13,.036,ink).rotation.x=.75*cos(i);
   // Rumpled folds, work clothes, charger and a stack of overdue bills.
   for(let i=0;i<8;i++)b(-4.79+.27*i,1+.035*sin(i*2),-1.86,.32,.1,1.16+.25*sin(i),0x386160).rotation.y=.13*cos(i);
   for(let i=0;i<4;i++)b(-3.3+i*.19,.045+.012*i,.18+.09*sin(i),.49,.045,.32,i%2?ink:0x825956).rotation.y=i;
   b(-1.1,.48,-2.94,1.26,.94,.62,oak);
   for(let j=0;j<5;j++)b(-.92,1+.012*j,-2.89,.31,.012,.28,paper).rotation.y=j*.16;
   b(-1.42,1,-2.9,.21,.035,.34,ink);b(-1.42,1.024,-2.9,.16,.01,.29,0x80c8ce);
   for(let j=0;j<10;j++)b(-1.43+.018*sin(j),.98-.07*j,-2.59,.022,.084,.025,paper);
   // CRT in a walnut case, aerial and tuning dials.
   b(1.53,.39,-2.92,1.26,.75,.69,oak);b(1.53,1.19,-2.91,1.22,.86,.62,ink);
   screen=b(1.42,1.18,-2.58,.88,.64,.04,0x75a6ba);
   for(let i of [-1,1]){b(2,1.19+.15*i,-2.56,.11,.1,.06,paper);b(1.5+.14*i,1.82,-2.95,.03,.54,.03,ink).rotation.z=-i*.55}
   for(let i=0;i<5;i++)b(3.05,1.33+.046*i,-2.7,.53,.036,.5,paper);
   b(5,1.31,-2.55,1.21,2.62,1.28,0x668683);b(4.59,1.47,-1.88,.065,.62,.07,paper);
   b(5,1.93,-1.89,1.2,.035,.035,ink);
   b(5.74,1.36,1.37,.12,2.72,1.49,oak);b(5.62,1.1,.92,.18,.12,.1,0xe8a657);
   b(5.61,1.65,-.87,.15,1.8,1.13,ink);b(5.44,1.55,-.87,.1,1.09,.61,0x917457);
   for(const i of [-1,1])b(5.45,1.85,-.87+.39*i,.14,.52,.22,0x917457).rotation.x=i*.24;
   b(2.98,.12,-1.21,1.22,.19,.8,0x75434a);b(2.98,.2,-1.21,.94,.12,.58,0xb18166);
   photo=b(-3.85,2.31,-3.51,1.18,.89,.09,oak);
   for(let i=0;i<3;i++){b(-4.21+i*.36,2.31,-3.44,.31,.56,.03,paper);b(-4.21+i*.36,2.4,-3.41,.18,.2,.03,0x563d38)}
   chair=b(-.51,.29,-2.1,.6,.54,.56,oak);
   for(let i=0;i<10;i++)b(.35,.98+i*.22,-3.1,3.14,.045,.13,0x688594);
   for(let i=0;i<24;i++)rain.push(b(-1.12+i*.129,1,-3.16,.014,.08+.1*(i%3),.012,0x9dbbd2));
   for(let i=0;i<6;i++){
     kit("notes",-.95+.35*i,1.01+.19*(i%2),-3.07,.23,.27,.02,paper).rotation.z=.26*sin(i);
     kit("notes",-.8+.35*i,1.1,-3.04,.39,.018,.02,0xb0353d).rotation.z=.45*(i%2?1:-1);
   }
   kit("bed",-3.86,1.09,-1.6,2.4,.15,.62,0xb28450);
   kit("chair",3.33,.48,-1.58,.94,.88,.65,0x824c39);
   kit("paint",-3.87,2.2,-3.62,3.73,4.38,.05,0x385775);
   kit("poster",3.48,2.65,-3.45,1.17,1.34,.1,0xadc6c1);
   for(let i=0;i<7;i++)kit("poster",3+i*.16,2.27,-3.38,.15,.34+.26*sin(i),.03,0x2a4763);
   for(let i=0;i<12;i++)kit("blind",-1.12+.27*i,1.99,-3,.3,2.61,.13,i%2?ink:0x293341);
   for(let i=0;i<3;i++)kit("lock",5.51,1.39+i*.21,1.89,.095,.1,.54,0xd6a154);
   kit("cold",4.92,.55,-1.7,.76,1,.43,ink);kit("cold",4.9,.65,-1.47,.49,.38,.04,0xb62b36);
   kit("hide",-5.7,1.31,2.99,.19,2.6,1.27,ink);
   for(const [x,y,z] of [[-3.68,1.18,-1.67],[-5.21,1.1,.08]])kit("stain",x,y,z,.32,.022,.22,0xec1427);
   kit("collar",3,.3,-1.16,.42,.04,.13,0xce9f55);
 }
 function enter(){
   if(!screen)build();
   group.visible=true;next=.5;noise=0;
   const s=stage(),k=bought();
   for(const [key,parts] of Object.entries(fittings))for(const m of parts)
     m.userData.flatOn=!!(k[key]||({notes:s>=1,broken:s>=2,stain:!reduced&&s>=2&&!story.washed,collar:story.petLost,lock:s===1,blind:s===3})[key]);
   for(const parts of Object.values(fittings))for(const m of parts){
     if(m.userData.flatOn&&!m.parent)group.add(m);
     if(!m.userData.flatOn&&m.parent)group.remove(m);
   }
   chair.position.x=story.day>=4?.35:-.51;chair.rotation.z=s>=2?1.45:0;
   photo.rotation.z=story.day>=5?.33:0;
   roomMesh("flat").children.at(-1).material.uniforms.inFlat.value=1;
   roomMesh("flat").children.at(-1).material.uniforms.cold.value=[0,.18,.52,.84][s];
 }
 function draw(){
   if(!group.visible)return;
   rain.forEach((m,i)=>m.position.y=.91+(i*1.782+2.18-roomTime*(.55+.08*(i%4))%2.18)%2.18);
   screen.material.color.setHex(sin(roomTime*3)>.65?0x91bfcd:0x587b93);
   if(roomTime>noise){noise=roomTime+1.8;sound.puff(1440,2.3,.038);sound.tone(84,83,2,.024)}
   if(roomTime>next){
     next=roomTime+6+Math.random()*8;
     const i=Math.floor(roomTime)%3;
     if(i===0)for(let j=0;j<4;j++)sound.tone(94,44,.21,.09,j*.56);
     if(i===1){sound.tone(310,134,.8,.023);sound.puff(510,.75,.045)}
     if(i===2)for(let j=0;j<6;j++)sound.tone(153+32*sin(j),125,.19,.027,j*.23,"triangle",-.7);
   }
 }
 function shop(){
   const opts=items.filter(([id])=>!bought()[id]).map(([id,title,n])=>[title+" £"+n,()=>{
     if(!wallet.pay(n))return line("Home","I need another £"+(n-wallet.cash)+".");
     bought()[id]=true;persist();enter();shop();
   }]);
   panel("Outfit the flat · £"+wallet.cash,opts.length?"Delivery included.":"Everything’s in place.",[["Back",menu],...opts],true);
 }
 function cold(){
   if(!night()){story.supper=story.day;persist();return line("Kitchen","Toast, tea and the last of the butter.")}
   const b=evolution.bank(),n=story.reserve||0,max=bought().cold?80:20;
   const transfer=q=>{story.reserve=n+q;b.blood-=q;persist();cold()};
   const opts=[["Back",menu]];
   if(b.blood&&n<max)opts.push(["Store",()=>transfer(Math.min(10,b.blood,max-n))]);
   if(n)opts.push(["Take out",()=>transfer(-Math.min(n,10))]);
   panel("Cold store",n+" / "+max+" stored · "+b.blood+" in Evolution",opts);
 }
 function journal(){
   const a=story.casebook||[],i=clamp(story.page??a.length-1,0,Math.max(0,a.length-1)),o=a[i];
   const opts=[["Back",menu]];
   for(const j of [i-1,i+1])if(a[j])opts.push([dayNames[a[j].day],()=>{story.page=j;journal()}]);
   panel("Desk · "+(o?dayNames[o.day]:"Friday Street"),o?o.news+" "+o.trace+(o.who?" I told "+o.who+".":""):"A pin at home. Another at work. A length of red thread.",opts);
 }
 function menu(){
   const opts=[["Close",()=>{}],["Mirror",()=>openCreator()],["Closet",wardrobe().act],["Wash",()=>{
     soaked=0;paintPlayer();story.washed=true;persist();enter();sound.puff(1200,.8,.14);say("The water runs clear.");
   }],["Fridge",cold],["TV",()=>line("Late news",town().missing.length?"Search continues for "+town().missing.join(", "):story.casebook?.at(-1)?.news||"Rain again tonight on the quay.")],
   ["Phone",()=>line("Messages",jobs[jobIndex()].name+" · Shift confirmed. "+(story.casebook?.at(-1)?.who||"Bea")+" · Let me know you got in.")],
   ["Window",()=>line("Across the roofs",stage()===1?"A grey sleeve slips out of sight.":"Rain on the tram wires. A light goes out on Third Street.")],
   ["Desk",journal],["Upgrades",shop]];
   if(bought().hide)opts.push(["Hidden study",()=>panel("Behind the bookcase","The city goes quiet. Only my notes and the ticking of the pipes.",[["Read notes",journal],["Return",menu]])]);
   if(story.ch===4.5)opts.push(["Sneak out",()=>{story.fromWindow=true;persist();humanity.finish()}]);
   panel("My flat · £"+wallet.cash,"Friday Street, third floor",opts,true);
 }
 function goal(){return {label:"My flat",action:"Use",x:-1.18,z:-1.45,y:1.12,r:1.32,manual:true,extra:true,act:menu}}
 return {goal,menu,enter,draw,leave(){group.visible=false}};
})();
