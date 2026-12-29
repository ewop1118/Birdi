// A rota belongs to a working day, including trips out to the rank or depot.
// Store the deal and completed stops, never a live Three object or pointer.
const chores=(()=>{
  const jobsById=[
    ["glasses","barrel","tables"],["seat","fuel","tyre"],
    ["letters","stamp","dog"],["mop","stock","edge","crates","ice"],
    ["camera","fuse","noise"]
  ];
  const tasks={
    mop:["Mop the tiles","Scrub the red and blue spills with the mop head. Dip it in the bucket when the strands turn brown.",-3.9,2.35],
    stock:["Fill the cabinet","Drag the oldest cut of each kind to the front shelf first. Newer cuts go behind it.",2.6,.32],
    edge:["Sharpen knives","Slide the blade along the sloping stone at an even pace. A green edge means the angle and speed are right.",-.55,.3],
    crates:["Check the delivery","Compare the manifest with each crate. Report short counts or spoiled meat. Reject spoilage even if the count is right.",4.25,2.4],
    ice:["Defrost the freezer","Scrape each patch of frost, then drag the cuts back to the hooks before the temperature rises.",-4.55,.32],
    glasses:["Wash glasses","Lower a glass into suds, move it up and down until clear, then rinse and place it on the rack.",-3.6,.35],
    barrel:["Change the keg","Close the valve. Disconnect the hose, roll in a full keg and reconnect. Open the valve and bleed off foam.",3.9,1.95],
    tables:["Clear the tables","Collect used coasters, then use the cloth in circles around the wet rings.",-.6,2.85],
    seat:["Clean the back seat","Pull rubbish into the sack. Hand in valuables at lost property. Check beneath the cushions too.",-3.8,2.35],
    fuel:["Fuel the cab","Fit the nozzle to the tank. Hold the trigger and release in the gold band. Top up in short bursts, then return the nozzle.",.2,.35],
    tyre:["Change a flat","Loosen the nuts, pull the flat onto the mat, fit the spare, then tighten opposite nuts in the lit order.",3.9,2.05],
    letters:["Sort the post","Read the address on the top letter. Slide it into the pigeonhole for that street.",-3.4,.35],
    stamp:["Stamp parcels","Ink the stamp, then press it onto the marked corners. Re-ink between impressions.",2.7,.35],
    dog:["Dog at the gate","Hold the gate latch and ease it across while the dog rests. Let go when it perks up. Secure the bolt at the end.",4.25,2.65],
    camera:["Check the cameras","Watch the four feeds. Tap the screen where a silhouette moves, then confirm the recorded time.",-2.8,.35],
    fuse:["Reset the fuse","Switch off the main supply. Pull the blown fuse down, fit a fresh one, then bring the circuits up in the order shown.",3.4,.35],
    noise:["Trace the noise","Move the torch through the dark. Follow the rising sound meter and hold the light on each hidden source.",4.1,2.8]
  };
  // Seconds for a chore you know, from the first thing you do right.
  const LIMIT=75;
  function shuffled(a,r=Math.random){
    const b=a.slice();
    for(let i=b.length-1;i>0;i--){
      const j=Math.floor(r()*(i+1));[b[i],b[j]]=[b[j],b[i]];
    }
    return b;
  }
  function plan(){
    const j=jobIndex(), post=story.ch===4.5;
    if(post && (story.paidAt===town().night || story.lastMemory===town().night))return;
    const key=j+"/"+(post?"night"+town().night:"day"+story.day);
    if(story.rota?.key===key)return;
    const history=story.choreBook??={learned:{},last:{},bags:{}};
    const pool=jobsById[j], size=Math.random()<.48?2:1;
    let bag=history.bags[j]||[], ids=[];
    while(ids.length<size){
      if(!bag.length)bag=shuffled(pool);
      const id=bag.shift();
      if(!ids.includes(id))ids.push(id);
    }
    const signature=()=>ids.slice().sort().join("/");
    if(signature()===history.last[j]){
      const other=pool.find(id=>!ids.includes(id));
      bag.push(ids.pop());ids.push(other);
    }
    history.last[j]=signature();history.bags[j]=bag;
    const count=story.served.filter(Boolean).length;
    const slots=streetJob()?[0,4]:[0,1,2,3,4];
    const times=shuffled(slots).slice(0,size).map(t=>Math.max(count,t)).sort((a,b)=>a-b);
    if(ids.includes("edge")){
      ids.splice(ids.indexOf("edge"),1);ids.unshift("edge");times[0]=Math.max(count,Math.min(times[0],1));
    }
    const remaining=[0,1,2,3].filter(i=>!story.served[i]);
    const ready=j===3?shuffled(remaining).slice(0,Math.min(size,Math.max(0,remaining.length-2))):[];
    story.rota={key,ready,sharp:0,stops:ids.map((id,i)=>({id,at:times[i],seed:Math.floor(Math.random()*4294967296)}))};
  }
  function goal(){
    if(story.ch===4.5 && (story.paidAt===town().night || story.lastMemory===town().night))return;
    const stop=story.rota?.stops.find(o=>!o.done && o.at<=story.served.filter(Boolean).length);
    if(!stop)return;
    const [label,,x,z]=tasks[stop.id];
    return [[{label,duty:true,x,z,y:1.65,r:1.08,action:"Start",act:()=>begin(stop)}],"On shift · "+label];
  }
  // Straight to work. The bench teaches each step as you reach it.
  const begin=stop=>{if(!stop.done && !bench)play(stop)};
  const list=()=>(story.rota?.stops||[]).map(o=>({label:tasks[o.id][0],at:o.at,done:!!o.done}));
  const brass=0xd8a85e,steel=0x96a7af,ink=0x17212b,red=0xb43536,green=0x6ece9b,
    pale=0xefdec4,blue=0x5798bd,wood=0x80523b;
  function play(stop){
    hush();
    const wide=cam.aspect>1.6, rise=wide?.2:.08;
    const b=openBench({at:[0,0],cam:[0,rise,wide?2.45:2.9],look:[0,rise,0],z:0,floor:-.72,chore:stop.id});
    // Keep the working plane clear of the room, counters and customers.
    benchGroup.position.y=32;
    const name=tasks[stop.id][0], first=!story.choreBook.learned[stop.id];
    let seed=stop.seed,errors=0,progress=0,lastError=-1;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const roll=n=>Math.floor(rand()*n), mix=a=>shuffled(a,rand);
    const box=(g,x,y,w,h,c,z=0,d=.035)=>prop(g,"block",x,y,z,w,h,d,c);
    const oval=(g,x,y,w,h,c,z=.04)=>prop(g,"ball",x,y,z,w,h,.045,c);
    const tag=(g,text,x,y,w=.63,h=.24,bg="#ead9b8",fg="#19252b")=>{
      const m=sign(g,[text],x,y,.06,w,h,bg,fg,Math.round(145*h/w));
      m.name=text;
      return m;
    };
    const near=(o,x,y,r=.32)=>hypot(o.x-x,o.y-y)<r;
    const held=it=>b.held?.it===it;
    const tool=(id,x,y,build,r=.27)=>item(id,x,y,r,(g,it)=>{it.back=true;it.lift=.2;build(g,it)});
    const tap=(id,x,y,label,act,color=wood,w=.66)=>{
      const it=item(id,x,y,.27,g=>{
        box(g,0,0,w,.38,color);tag(g,label,0,0,w-.035,.3);
      });
      it.tap=act;it.w=w/2+.03;it.h=.23;return it;
    };
    const field=new T.Group();
    benchGroup.add(field);
    box(benchGroup,0,0,6,3,0x101921,-.36);
    box(benchGroup,0,0,3.12,1.56,0x344648,-.26);
    for(const s of [-1,1])box(benchGroup,0,s*.78,3.12,.025,brass,-.22);
    const meter=box(benchGroup,-1.5,-.73,.001,.045,green,-.1);
    const gauge=()=>{
      const k=clamp(progress);
      meter.scale.set(Math.max(.001,3*k),k>.01?.045:.0001,.035);
      meter.position.x=-1.5+1.5*k;
    };
    function clear(){
      for(const it of b.items.slice())removeItem(it);
      emptyGroup(field);b.drop=null;b.update=null;
    }
    // The clock waits for the first thing done right, and a first try has none.
    b.clock=0;b.first=first;
    const work=()=>{b.begun=true};
    const good=()=>{work();nice()};
    function miss(text){
      if(b.t-lastError<.55)return;
      lastError=b.t;errors++;coach.slip(text);
      sound.tone(183,82,.16,.08);
    }
    function finish(assist=false){
      if(bench!==b || stop.done)return;
      stop.done=true;
      const tip=Math.max(first?0:-1,assist?-1:3-errors);
      story.chorePay=(story.chorePay||0)+tip;
      if(!assist){
        story.choreBook.learned[stop.id]=true;
        if(stop.id==="edge")story.rota.sharp=2;
      }
      // Everything is settled and saved before the card comes up.
      b.held=null;b.over=assist?1.5:1.7;
      progress=assist?progress:1;
      const pay=tip<0?"−£1":tip?"+£"+tip:"No charge";
      coach.done(assist?"Left for the next shift":"Done!",assist?pay:name+" · "+(tip?pay:"£0"),!assist);
      if(assist)sound.tone(240,150,.3,.09,0,"triangle");
      else for(const [hz,d] of [[523,0],[659,.1],[784,.2]])sound.tone(hz,hz,.3,.075,d,"triangle");
      persist();
    }
    function advance(n,total){
      progress=n/total;good();
      if(n>=total)finish();
    }
    // What to do now. done and total travel with every step.
    const cue=(say,from,to,how,o)=>({say,from,to,do:how,...o});
    b.hint=()=>b.guide?.().say||name;
    b.step=dt=>{
      if(b.over!==undefined){
        b.over-=dt;
        if(b.over<.24)coach.leaving();
        if(b.over<=0){closeBench();current=null;walkTo=null}
        else gauge();
        return;
      }
      b.update?.(dt);
      if(bench!==b || b.over!==undefined)return;
      gauge();
      if(b.begun && !first && (b.clock+=dt)>=LIMIT)finish(true);
    };
    function cut(g,x,y,type){
      oval(g,x,y,.48,.27,pale);
      oval(g,x,y,.42,.23,[red,0xc37370,0x9c3831][type],.068);
      if(type===0)oval(g,x+.12,y,.1,.09,pale,.093);
      if(type===2)for(let i=-1;i<=1;i++)box(g,x+i*.13,y,.018,.19,brass,.1);
    }
    const dist2=(a,b)=>hypot(a.x-b.x,a.y-b.y);
    function mop(){
      const spots=[],count=5;
      for(let i=0;i<10;i++)box(field,(i%5-2)*.59,i<5?-.31:.31,.57,.59,0x887e71,-.18);
      for(const i of mix([0,1,2,3,4,5,6,7]).slice(0,count)){
        const x=-1.18+(i%4)*.56+rand()*.12,y=(i<4 ? .34 : -.32)+rand()*.09;
        const puddle=new T.Group();field.add(puddle);puddle.position.set(x,y,0);
        const c=i%2?blue:reduced?0x884b40:0xbe1824;
        for(let j=0;j<6;j++)oval(puddle,rand()*.23-.12,rand()*.12-.06,.2+rand()*.19,.13+rand()*.13,c,.025+j*.005);
        spots.push({x,y,puddle,left:1,r:.3});
      }
      const bucket={x:1.16,y:-.32,r:.32};
      oval(field,1.16,-.32,.58,.5,steel);oval(field,1.16,-.32,.5,.41,blue,.07);
      tag(field,"Rinse",1.16,-.33,.48,.22).position.z=.12;
      let dirt=0,old=null,done=0,dirtyAt=0;
      const mop=tool("mop",1.12,.36,g=>{
        box(g,.11,.24,.06,.6,wood).rotation.z=-.44;
        for(let i=-3;i<=3;i++)box(g,i*.053,-.06,.05,.2,pale,.04);
        box(g,0,.045,.43,.08,steel,.06);
      },.3);mop.w=.3;mop.h=.24;
      b.guide=()=>{
        if(dirt>=2.8)return cue("The mop’s dirty. Dip it in the blue bucket",mop,bucket,"drag",{key:"rinse",done,total:count});
        const s=spots.filter(o=>o.left>0).sort((p,q)=>q.left<1&&p.left===1?1:p.left<1&&q.left===1?-1:dist2(mop,p)-dist2(mop,q))[0];
        return cue("Drag the mop onto a spill and scrub side to side",mop,s,"rub",{done,total:count});
      };
      b.update=dt=>{
        if(!held(mop)){old=null;return}
        const ds=old?Math.min(dist2(old,mop),dt*1.6):0;
        old={x:mop.x,y:mop.y};
        if(near(mop,1.16,-.32,.31)&&dirt){if(dirt>=2.8)good();dirt=0;sound.puff(600,.2,.1)}
        if(dirt>=2.8 && b.t>dirtyAt+1.4 && ds && spots.some(s=>s.left && near(mop,s.x,s.y,.32))){
          if(dirt<3)miss("That only spreads it. Rinse the mop in the bucket first");
          dirt=3;
        }
        if(dirt<2.8)for(const s of spots){
          if(s.left<=0 || !near(mop,s.x,s.y,.34))continue;
          const change=Math.min(s.left,ds*.72);
          if(change)work();
          if(dirt<2.8 && dirt+change>=2.8)dirtyAt=b.t;
          dirt+=change;s.left-=change;s.puddle.scale.setScalar(Math.max(.001,Math.sqrt(s.left)));
          if(s.left<.02){s.left=0;s.puddle.scale.setScalar(.001);done++;good()}
        }
        for(const strand of mop.g.children.slice(1,-1))strand.material.color.setHex(dirt>=2.8?wood:pale);
        progress=1-spots.reduce((sum,s)=>sum+s.left,0)/count;
        if(done===count)finish();
      };
    }
    function stock(){
      const names=["Chops","Ham","Links"],bins=mix([0,1,2]),ages=[0,1,2].map(()=>2+roll(3)),filled=[0,0,0];
      const side=["left","middle","right"];
      let done=0;
      for(let i=0;i<3;i++){
        const x=(i-1)*.91;
        box(field,x,.34,.85,.6,ink,-.14);
        tag(field,names[bins[i]],x,.6,.66,.2);
        box(field,x,.29,.82,.025,brass,-.08);
      }
      tag(field,"Back",-1.45,.41,.22,.14);tag(field,"Front",-1.45,.16,.22,.14);
      mix([0,1,2,3,4,5]).forEach((k,i)=>{
        const bin=k%3,age=k<3 ? ages[bin] : 1;
        const it=tool("cut",(i-2.5)*.47,-.36,g=>{
          cut(g,0,.06,bins[bin]);
          tag(g,age===1?"New":age+" days",0,-.13,.44,.2,age===1?"#cfe0d2":"#ead9b8");
        },.25);
        Object.assign(it,{bin,age,w:.25,h:.27});
      });
      b.guide=()=>{
        const it=b.items.filter(o=>o.age>1)[0]||b.items[0];
        if(!it)return cue("",null,null,"");
        const n=names[bins[it.bin]],old=it.age>1;
        return cue(old?"Drag the old "+n.toLowerCase()+" ("+it.age+" days) to the front of the "+side[it.bin]+" shelf"
          :"Now drag the new "+n.toLowerCase()+" to the back of the "+side[it.bin]+" shelf",
          it,{x:(it.bin-1)*.91,y:old?.16:.42,r:.24},"drag",
          {key:old?"old":"new",rule:b.items.some(o=>o.age>1)?"Old cuts go in front, on the shelf with their name":"New cuts go at the back, behind the old ones",done,total:6});
      };
      b.drop=it=>{
        const i=it.bin,x=(i-1)*.91,n=names[bins[i]];
        if(it.y<-.12)return;
        if(Math.abs(it.x-x)>.46)return miss(n+" go on the "+side[i]+" shelf");
        if(!filled[i] && it.age===1)return miss("Put the older "+n.toLowerCase()+" in first");
        cut(field,x,filled[i]++ ? .42 : .16,bins[i]);removeItem(it);
        advance(++done,6);
      };
    }
    function edge(){
      const slope=.12+.09*rand(),tilt=Math.atan(slope),passes=4;
      box(field,0,-.09,2.7,.42,steel).rotation.z=tilt;
      box(field,0,-.09,2.68,.04,brass,.04).rotation.z=tilt;
      let metal,handle,prev,travel=0,way=1,knives=1;
      const on=x=>slope*x-.02;
      const knife=tool("knife",-1,on(-1),g=>{
        handle=box(g,-.27,0,.3,.15,wood);metal=box(g,.1,0,.48,.19,pale);
        box(g,.1,-.095,.48,.025,steel,.04);
      },.36);knife.w=.46;knife.h=.18;
      knife.tilt=tilt;
      b.guide=()=>cue(knives===1?"Slide the knife along the stone, end to end, slowly":"Now the second knife. Same again, nice and even",
        knife,{x:way,y:on(way),r:.2},"sweep",{done:Math.min(passes,Math.floor(travel/2)),total:passes});
      b.update=dt=>{
        if(!held(knife) || !dt){prev=null;metal.material.color.setHex(pale);return}
        // The stone guides the blade, as long as you stay near it.
        const off=Math.abs(knife.y-on(knife.x));
        if(off<.3)knife.y=on(knife.x);
        const dx=prev!==null&&prev!==undefined?knife.x-prev:0;
        prev=knife.x;
        const speed=Math.abs(dx)/dt,ok=off<.3&&speed>.3&&speed<3.4&&Math.abs(knife.x)<1.32;
        metal.material.color.setHex(ok?green:steel);
        if(ok){
          work();
          const was=travel;travel+=Math.abs(dx);
          if(Math.floor(travel/.5)!==Math.floor(was/.5))sound.puff(2800+way*300,.12,.07);
          if(Math.floor(travel/2)!==Math.floor(was/2)){
            nice();
            if(knives===1&&travel>=passes){knives=2;handle.material.color.setHex(0x8e3b35)}
          }
        }else if(off>=.42&&speed>.6)miss("Keep the blade flat on the stone");
        else if(speed>5)miss("Too fast. Slow, even strokes");
        if(knife.x>.8)way=-1;else if(knife.x<-.8)way=1;
        progress=travel/(passes*2);
        if(progress>=1)finish();
      };
    }
    function crates(){
      let n=0;const total=5,kinds=["chops","hams","links"],issues=mix([0,1,2,roll(3),roll(3)]);
      function deal(){
        clear();
        const kind=roll(3),need=3+roll(4),issue=issues[n],there=need-(issue===1?1:0);
        box(field,0,.13,2.78,.82,wood,-.12);
        tag(field,"List: "+need+" "+kinds[kind],0,.65,1.2,.24);
        const bad=roll(there);
        for(let i=0;i<there;i++){
          const x=(i%3-1)*.75,y=i<3?.32:-.04;
          cut(field,x,y,kind);
          if(issue===2 && i===bad)for(let k=-1;k<=1;k++)oval(field,x+k*.1,y+.045*sin(k),.13,.12,0x5f7a2c,.105);
        }
        const buttons=["All good","Missing","Spoiled"].map((label,i)=>tap(["Accept","Missing","Spoiled"][i],(i-1)*.95,-.52,label,()=>{
          if(i!==issue)return miss([
            "Look again. All "+need+" are there, and they’re fresh",
            "Count again. The list says "+need+", but there are "+there,
            "Look closer. One has green spots, so it’s spoiled"][issue]);
          advance(++n,total);if(b.over===undefined)deal();
        },[0x3d6b52,0x80523b,0x7a3333][i],.88));
        b.guide=()=>cue([
          "All "+need+" are here and fresh. Tap All good",
          "The list says "+need+", but only "+there+" came. Tap Missing",
          "One has green spots. Tap Spoiled"][issue],buttons[issue],null,"tap",
          {key:"crate"+issue,rule:"Should be "+need+" "+kinds[kind]+". Count them, and look for green spots",done:n,total,also:buttons});
      }
      deal();
    }
    function ice(){
      let hung=0;
      const total=3,frost=[];
      for(let i=0;i<total;i++){
        const x=(i-1)*.8+.2;
        box(field,x,.46,.055,.42,steel);box(field,x+.06,.26,.16,.06,steel);
        const m=box(field,x,.34,.62,.6,0xbfe3f1,.08);
        for(let k=0;k<4;k++)box(field,x+(k%2?.14:-.12),.2+k*.09,.1,.04,0xe6f6fb,.12);
        const joint=box(field,x,-.42,.42,.28,red,-.05);
        frost.push({x,y:.34,r:.33,m,joint,left:1,bits:field.children.slice(-5,-1)});
      }
      const scraper=tool("scraper",-1.22,0,g=>{
        box(g,0,-.14,.12,.3,wood);box(g,0,.05,.42,.18,steel);
      },.3);scraper.w=.27;scraper.h=.32;
      let prev=0;
      const loose=()=>b.items.find(o=>o.slot&&o.grab);
      b.guide=()=>{
        const it=loose();
        if(it)return cue("Drag the meat up onto its hook",it,{x:it.slot.x,y:.26,r:.27},"drag",{key:"hang",done:hung*2+1,total:total*2});
        const s=frost.filter(o=>o.left).sort((p,q)=>p.left-q.left)[0];
        return cue("Rub the scraper up and down on the ice",scraper,s,"rub",{axis:"y",done:hung*2,total:total*2});
      };
      b.update=dt=>{
        const dy=held(scraper)?Math.min(dt*1.5,Math.abs(scraper.y-prev)):0;prev=scraper.y;
        if(dy&&!loose())for(const s of frost)if(s.left && near(scraper,s.x,.34,.36)){
          work();
          s.left=Math.max(0,s.left-dy*.72);s.m.scale.x=Math.max(.001,s.left*.62);
          s.bits.forEach((o,i)=>o.scale.setScalar(s.left>i*.22?1:.001));
          s.bits.forEach((o,i)=>{if(s.left>i*.22)o.scale.set(.1,.04,.035)});
          if(Math.random()<dt*9)sound.puff(3300,.07,.1);
          if(!s.left){
            s.joint.scale.setScalar(.001);
            const it=tool("joint",s.x,-.42,g=>cut(g,0,0,0));
            it.slot=s;good();
          }
          break;
        }
        progress=(hung+frost.reduce((n,s)=>n+1-s.left,0))/(2*total);
      };
      b.drop=it=>{
        if(it===scraper)return;
        if(it.y<-.1)return;
        if(!near(it,it.slot.x,.26,.36))return miss("Hang it on the hook straight above");
        it.grab=false;it.home=[it.slot.x,.22];good();
        if(++hung===total)finish();
      };
    }
    function glasses(){
      const total=3,suds={x:-1.05,y:.04,r:.42},rinse={x:-.05,y:.04,r:.42},rack={x:1.09,y:.04,r:.38};
      let done=0;
      for(let i=0;i<2;i++){
        box(field,i-1.05,.04,.86,.98,i?blue:steel,-.1);
        tag(field,i?"2 Rinse":"1 Suds",i-1.05,-.58,.7,.22);
      }
      for(let i=0;i<14;i++)oval(field,-1.36+rand()*.62,.25+rand()*.18,.15,.15,pale);
      box(field,1.09,.03,.72,.96,wood);tag(field,"3 Rack",1.09,-.58,.7,.22);
      function dirty(){
        let last=null,scrub=0,rinsed=false,stain;
        const glass=tool("glass",.51,.04,g=>{
          box(g,0,0,.34,.52,0xbfd8dc);
          stain=box(g,0,0,.28,.4,brass,.05);
        },.32);glass.w=.24;glass.h=.33;
        b.guide=()=>{
          const n={done:done*3+(rinsed?2:scrub===1?1:0),total:total*3};
          if(scrub<1)return cue("Drag the glass into the suds and scrub up and down",glass,suds,"rub",{axis:"y",key:"scrub",...n});
          if(!rinsed)return cue("It’s clean. Dip it in the blue rinse water",glass,rinse,"drag",{key:"rinse",...n});
          return cue("Put the glass on the rack",glass,rack,"drag",{key:"rack",...n});
        };
        b.update=dt=>{
          if(!held(glass)){last=null;return}
          if(scrub<1&&near(glass,-1.05,0,.5) && last!==null){
            const d=Math.min(Math.abs(glass.y-last),dt*2.2);
            if(d)work();
            scrub=Math.min(1,scrub+d/1.7);
            stain.scale.y=Math.max(.001,.4*(1-scrub));
            if(scrub===1)good();
          }
          last=glass.y;
          if(scrub===1&&!rinsed&&near(glass,-.05,0,.42)){rinsed=true;good();sound.puff(900,.2,.12)}
          progress=(done+scrub*.6+(rinsed?.2:0))/total;
        };
        b.drop=()=>{
          if(!near(glass,1.09,0,.46))return;
          if(scrub<1)return miss("Still dirty. Scrub it in the suds first");
          if(!rinsed)return miss("Still soapy. Rinse it in the blue water first");
          removeItem(glass);box(field,.85+.24*(done%3),.08,.19,.36,0xbfd8dc,.09);
          advance(++done,total);if(b.over===undefined)dirty();
        };
      }
      dirty();
    }
    function barrel(){
      const keg=(g,x,y,c)=>{
        box(g,x,y,.72,.78,c,-.06);
        for(const s of [-1,1])box(g,x,y+s*.28,.76,.07,steel);
      };
      keg(field,0,-.24,ink);tag(field,"Empty",0,-.24,.5,.2);
      const full=tool("keg",-1.05,-.24,g=>{keg(g,0,0,wood);tag(g,"Full",0,0,.5,.2)},.4);
      const hose=tool("coupler",0,.33,g=>{
        box(g,0,.22,.1,.48,ink);oval(g,0,0,.36,.36,brass);
      },.27);hose.w=.25;hose.h=.25;
      const rest={x:-1.05,y:.46,r:.24},top={x:0,y:.33,r:.24};
      oval(field,rest.x,rest.y,.36,.36,ink);
      let state=0,foam=1;
      const next=()=>{state++;good();progress=state/6;if(state===6)finish()};
      const valve=tap("valve",1.05,.42,"Valve",()=>{
        if(state===0||state===4)next();else miss(state<4?"The valve stays shut until the new keg is on":"The valve’s open. Bleed the foam");
      },0x7a3333,.76);
      const level=box(field,1.05,.02,.72,.2,pale);
      const bleed=tool("bleed",1.05,-.42,g=>{box(g,0,0,.76,.4,ink);tag(g,"Bleed",0,0,.7,.3)},.32);
      b.guide=()=>{
        const n={done:state,total:6};
        return [
          ()=>cue("Tap the valve to shut off the beer",valve,null,"tap",n),
          ()=>cue("Drag the brass hose off the empty keg, onto the dark hook",hose,rest,"drag",{key:"hose",...n}),
          ()=>cue("Roll the full keg into the middle",full,{x:0,y:-.24,r:.4},"drag",{key:"keg",...n}),
          ()=>cue("Drag the hose back onto the new keg",hose,top,"drag",{key:"back",...n}),
          ()=>cue("Tap the valve to open it",valve,null,"tap",{key:"open",...n}),
          ()=>cue("Hold Bleed until the foam is gone",bleed,null,"hold",n)
        ][Math.min(5,state)]();
      };
      b.drop=it=>{
        if(it===bleed)return;
        if(state===1&&it===hose&&near(it,rest.x,rest.y,.38))hose.home=[rest.x,rest.y];
        else if(state===2&&it===full&&near(it,0,-.24,.46)){full.home=[0,-.24];full.grab=false}
        else if(state===3&&it===hose&&near(it,0,.33,.38))hose.home=[0,.33];
        else if(Math.hypot(it.x-it.home[0],it.y-it.home[1])<.3)return;
        else return miss(["Shut the valve first, or it’ll spray","The hose goes on the dark hook, top left","The full keg goes in the middle","The hose goes on top of the new keg","Open the valve first"][state]||"Hold Bleed");
        next();
      };
      b.update=dt=>{
        if(held(bleed)&&state===5){
          foam-=dt/2.4;level.scale.x=.72*Math.max(.001,foam);
          progress=(5+1-foam)/6;
          if(Math.random()<dt*10)sound.puff(2400,.1,.08);
          if(foam<=0)next();
        }
      };
    }
    function tables(){
      let table=0,cleared=0;
      const total=2;
      function wipe(){
        clear();
        box(field,0,0,2.9,1.28,wood,-.14);
        const rings=[-1,0,1].map(x=>{
          const y=rand()*.3-.02;
          const wet=oval(field,x,y,.66,.66,brass),dry=oval(field,x,y,.5,.5,wood,.065);
          const pad=item("coaster",x,y,.32,g=>{oval(g,0,0,.52,.52,pale,.12);oval(g,0,0,.36,.36,red,.13)});
          pad.tap=()=>{removeItem(pad);cleared++;good();sound.puff(1300,.06,.12)};
          return {x,y,last:null,arc:0,wet,dry,r:.36};
        });
        const cloth=tool("cloth",0,-.5,g=>{box(g,0,0,.5,.26,pale);box(g,-.14,0,.03,.27,blue,.04);box(g,.14,0,.03,.27,blue,.04)},.3);cloth.w=.32;cloth.h=.2;
        const pads=()=>b.items.filter(o=>o.tap);
        const dryRings=()=>rings.filter(o=>o.arc>=8).length;
        b.guide=()=>{
          const n={done:table*6+3-pads().length+dryRings(),total:total*6};
          if(pads().length)return cue("Tap each used coaster to pick it up",pads()[0],null,"tap",{...n,also:pads()});
          const s=rings.filter(o=>o.arc<8).sort((p,q)=>q.arc-p.arc)[0];
          return cue("Rub the cloth round and round on the wet ring",cloth,s,"circle",n);
        };
        b.update=dt=>{
          if(pads().length){
            if(held(cloth)&&rings.some(o=>near(cloth,o.x,o.y,.3)))miss("Pick the coasters up first");
            return;
          }
          let sum=0;
          for(const ring of rings){
            const d=dist2(cloth,ring);
            if(held(cloth)&&d>.05&&d<.55&&ring.arc<8){
              const a=Math.atan2(cloth.y-ring.y,cloth.x-ring.x);
              if(ring.last!==null){
                const turn=Math.min(dt*9,Math.abs(Math.atan2(sin(a-ring.last),Math.cos(a-ring.last))));
                if(turn>.01)work();
                ring.arc+=turn;
                if(ring.arc>=8)good();
              }
              ring.last=a;
            }else ring.last=null;
            const f=Math.min(1,ring.arc/8);
            ring.wet.scale.x=ring.wet.scale.y=f===1 ? .001 : .66-f*.1;
            if(f===1)ring.dry.scale.x=ring.dry.scale.y=.001;
            sum+=f;
          }
          progress=(table+sum/3)/total;
          if(sum===3){advance(++table,total);if(b.over===undefined)wipe()}
        };
      }
      wipe();
    }
    function seat(){
      const sack={x:-1,y:-.52,r:.3},lost={x:1,y:-.52,r:.3},bits=["paper","can","keys","wallet"];
      box(field,-1,-.52,.95,.42,0x2c3a30,-.1);box(field,1,-.52,.95,.42,0x4a3a28,-.1);
      tag(field,"Rubbish",-1,-.62,.72,.2);tag(field,"Lost property",1,-.62,.88,.2);
      let done=0;
      const kinds=mix([0,1,2,3,roll(4),roll(4)]);
      function litter(x,y){
        const k=kinds.pop();
        const it=tool("find",x,y,g=>{
          box(g,0,0,.56,.36,[pale,steel,brass,wood][k]);
          tag(g,["Paper","Can","Keys","Wallet"][k],0,0,.53,.25);
        },.3);
        it.keep=k>=2;it.kind=bits[k];it.w=.33;it.h=.24;
      }
      for(const x of [-.94,0,.94]){
        box(field,x,.24,.9,.98,ink,-.12);
        const cushion=tap("seat",x,-.04,"Lift",()=>{
          removeItem(cushion);litter(x,-.04);good();sound.puff(500,.12,.16);
        },0x6c3d33,.8);
        litter(x,.5);
      }
      b.guide=()=>{
        const n={done,total:6},it=b.items.find(o=>o.name==="find");
        if(!it){
          const c=b.items.find(o=>o.tap);
          return cue("Tap a cushion to look underneath",c,null,"tap",{...n,also:b.items});
        }
        return cue(it.keep?"Someone will want the "+it.kind+". Drag "+(it.kind==="keys"?"them":"it")+" to Lost property"
          :"Drag the "+it.kind+" into Rubbish",it,it.keep?lost:sack,"drag",
          {key:it.keep?"keep":"bin",rule:"Keys and wallets go to Lost property. The rest is rubbish",...n});
      };
      b.drop=it=>{
        const right=near(it,it.keep?1:-1,-.52,.55),wrong=near(it,it.keep?-1:1,-.52,.55);
        if(!right)return wrong?miss(it.keep?"Not the "+it.kind+"! Those go to Lost property":"That’s only rubbish. Drag it to the left"):undefined;
        removeItem(it);advance(++done,6);
      };
    }
    function fuel(){
      let n=0;
      const cars=2,tank={x:.68,y:-.26,r:.24},hook={x:-1.05,y:-.2,r:.27};
      function fill(){
        clear();
        const goal=.6+rand()*.2;
        box(field,-1.05,0,.68,1.24,red);
        box(field,.93,-.26,1.12,.56,ink);box(field,.93,.13,.73,.26,steel);
        oval(field,tank.x,tank.y,.4,.4,steel);
        tag(field,"Pump",-1.05,.44,.56);
        box(field,.4,.56,1.9,.2,ink);box(field,-.5+goal*1.8,.56,.25,.19,brass,.04);
        const amount=box(field,-.5,.56,.01,.1,green,.08);
        const nozzle=tool("nozzle",hook.x,hook.y,g=>{
          box(g,0,0,.21,.4,wood);box(g,.1,.17,.38,.1,steel);
        },.3);nozzle.w=.3;nozzle.h=.28;
        const trigger=tool("trigger",-.12,-.26,g=>{box(g,0,0,.66,.4,0x3d6b52);tag(g,"Fill",0,0,.6,.3)},.32);
        let fitted=false,litres=0,ready=false;
        const gold=()=>litres>=goal-.067;
        b.guide=()=>{
          const c={done:n*3+(ready?2:fitted?1:0),total:cars*3};
          if(!fitted)return cue("Drag the nozzle from the pump into the cab’s tank",nozzle,tank,"drag",{key:"fit",...c});
          if(ready)return cue("Hang the nozzle back on the red pump",nozzle,hook,"drag",{key:"hang",...c});
          if(held(trigger)&&gold())return cue("Let go now!",trigger,null,"release",c);
          return cue(litres?"A little more. Hold Fill, let go in the gold":"Hold Fill. Let go when the green reaches gold",trigger,null,"hold",c);
        };
        b.update=dt=>{
          if(fitted&&!ready&&held(trigger)){
            work();
            litres+=dt*.16;
            if(Math.random()<dt*12)sound.puff(420,.12,.07);
            if(litres>goal+.075){miss("Too much! Some spilled. Fill it a little again");litres=goal-.2;b.held=null}
            amount.scale.x=litres*1.8;amount.position.x=-.5+litres*.9;
            progress=(n+litres/goal*.9)/cars;
          }
        };
        b.drop=it=>{
          if(it===trigger){
            if(!fitted)return miss("Put the nozzle in the tank first");
            if(gold()){ready=true;good()}
          }else if(!fitted&&near(it,tank.x,tank.y,.4)){
            fitted=true;it.home=[tank.x,tank.y];good();
          }else if(ready&&near(it,hook.x,hook.y,.45)){
            advance(++n,cars);if(b.over===undefined)fill();
          }else if(fitted&&!ready&&!near(it,tank.x,tank.y,.4))miss("It isn’t full yet. Hold Fill");
        };
      }
      fill();
    }
    function tyre(){
      const wheel=g=>{oval(g,0,0,.92,.92,ink);oval(g,0,0,.6,.6,steel,.08)};
      const mat={x:-1.05,y:.09,r:.44},axle={x:0,y:.09,r:.44};
      tag(field,"Mat",-1.05,-.56);tag(field,"Spare",1.05,-.56);
      box(field,mat.x,mat.y,1,1,wood,-.12);
      const flat=tool("flat",0,.09,wheel,.44),spare=tool("spare",1.05,.09,wheel,.44);
      flat.g.scale.y=.78;flat.grab=spare.grab=false;
      const raised=(...o)=>Object.assign(item(...o),{lift:.3});
      let phase=0,done=0,gold=null;
      function nuts(){
        const start=roll(4);
        let n=0;
        const bolts=Array.from({length:4},(_,i)=>{
          const a=i*PI/2+PI/4;
          return raised("nut",.5*Math.cos(a),.09+.5*sin(a),.27,g=>{
            oval(g,0,0,.4,.4,steel,.06);oval(g,0,0,.16,.16,ink,.09);
          });
        });
        const order=[0,2,1,3].map(i=>bolts[(i+start)%4]);
        function light(){
          const it=gold=order[n];
          it.tap=null;it.back=true;it.g.children[0].material.color.setHex(brass);
          let turns=0,click=0;
          b.update=dt=>{
            if(!held(it))return;
            work();
            it.x=it.home[0];it.y=it.home[1];
            turns+=dt;it.tilt=(phase?-1:1)*turns*7;it.g.children[0].scale.x=.3+.1*Math.cos(turns*17);
            if((click-=dt)<0){click=.16;sound.tone(900,700,.03,.05,0,"square")}
            if(turns<.85)return;
            removeItem(it);if(phase)oval(field,it.home[0],it.home[1],.3,.3,brass,.4);
            good();n++;done++;progress=done/10;
            if(n<4)return light();
            gold=null;
            if(phase)return finish();
            b.update=null;flat.grab=true;
          };
        }
        for(const it of bolts)it.tap=()=>miss("Do the gold nut first, then the one across from it");
        light();
      }
      nuts();
      b.guide=()=>{
        const n={done,total:10};
        if(gold)return cue(phase?"Hold the gold nut to tighten it":"Hold your finger on the gold nut to loosen it",gold,null,"hold",{key:"nut",...n});
        return flat.grab?cue("Drag the flat tyre off, onto the mat",flat,mat,"drag",{key:"flat",...n})
          :cue("Drag the spare onto the wheel",spare,axle,"drag",{key:"spare",...n});
      };
      b.drop=it=>{
        if(it===flat){
          if(!near(it,mat.x,mat.y,.5))return;
          flat.home=[mat.x,mat.y];flat.grab=false;spare.grab=true;done++;good();
        }else if(it===spare){
          if(!near(it,0,.09,.5))return;
          spare.home=[0,.09];spare.grab=false;phase=1;done++;good();nuts();
        }
        progress=done/10;
      };
    }
    function letters(){
      let sorted=0;
      const total=8, streets=mix(["Mill","Oak","Park","King"]);
      streets.forEach((s,i)=>{
        const x=(i-1.5)*.75;
        box(field,x,.36,.71,.62,ink);box(field,x,.24,.6,.1,0x05080c,.02);tag(field,s,x,.53,.64,.25);
      });
      function letter(){
        const k=roll(4),s=streets[k];
        const it=tool("letter",0,-.33,g=>{
          box(g,0,0,1.15,.54,pale);
          tag(g,(1+roll(90))+" "+s+" St",-.04,-.03,1.0,.34);
          box(g,.47,.19,.14,.1,red,.14);
        },.36);
        it.slot=(k-1.5)*.75;it.w=.62;it.h=.32;
        b.guide=()=>cue("This one’s for "+s+" Street. Drag it to "+s,it,{x:it.slot,y:.36,w:.36,h:.32,r:.3},"drag",
          {key:"sort",rule:"Read the street, then drag the letter to that slot",done:sorted,total});
        b.drop=()=>{
          if(it.y<.02)return;
          if(Math.abs(it.x-it.slot)>.38)return miss("That letter says "+s+" Street");
          removeItem(it);sound.puff(1900,.1,.14);
          advance(++sorted,total);if(b.over===undefined)letter();
        };
      }
      letter();
    }
    function stamp(){
      const total=4,ink_={x:-1.1,y:.34,r:.32};
      let n=0,inked=false,press=0;
      function parcel(){
        clear();
        const x=.1+rand()*.45,y=rand()*.36-.2;
        box(field,x,y,1.6,.9,wood);
        box(field,x,y,.1,.9,brass,.04);box(field,x,y,1.6,.08,brass,.04);
        const tx=x+(roll(2)?.5:-.5),ty=y+(roll(2)?.22:-.22),label={x:tx,y:ty,r:.25};
        box(field,tx,ty,.42,.38,pale,.07);
        box(field,ink_.x,ink_.y,.7,.54,ink);box(field,ink_.x,ink_.y,.6,.44,red,.03);tag(field,"Ink",ink_.x,ink_.y,.42,.2);
        let pad;
        const seal=tool("seal",-1.1,-.36,g=>{
          box(g,0,.13,.19,.28,wood);pad=box(g,0,-.02,.42,.16,ink,.05);
        },.3);seal.w=.26;seal.h=.27;
        b.guide=()=>inked
          ?cue("Hold the stamp on the white label",seal,label,"hold",{done:n*2+1,total:total*2})
          :cue("Drag the stamp onto the red ink pad",seal,ink_,"drag",{done:n*2,total:total*2});
        b.update=dt=>{
          if(!inked&&held(seal)&&near(seal,ink_.x,ink_.y,.36)){
            inked=true;pad.material.color.setHex(red);good();sound.puff(500,.1,.16);
          }
          if(inked&&held(seal)&&near(seal,tx,ty,.25)){
            press+=dt;pad.scale.y=.16-press*.08;progress=(n+press/.7)/total;
            if(press>=.7){
              inked=false;press=0;sound.tone(120,60,.1,.22);
              advance(++n,total);if(b.over===undefined)parcel();
            }
          }else press=0;
        };
        b.drop=()=>{
          if(seal.x<-.6)return;
          miss(inked?"Press it on the white label":"No ink yet. Touch the red pad first");
        };
      }
      parcel();
    }
    function dog(){
      for(let i=-4;i<=4;i++)box(field,i*.34,0,.31,1.34,wood,-.14);
      const head=new T.Group();field.add(head);
      oval(head,0,0,.62,.55,brass);
      const eyes=[];
      for(const s of [-1,1]){
        oval(head,s*.25,.19,.2,.33,ink,.007);
        eyes.push(oval(head,s*.11,.055,.07,.07,ink,.085));
      }
      oval(head,0,-.12,.16,.1,ink,.08);
      box(field,0,-.44,2.7,.14,ink);
      const END=1.12,START=-1.12;
      const latch=tool("latch",START,-.44,g=>{box(g,0,0,.46,.38,steel);for(const x of [-.1,0,.1])box(g,x,0,.03,.24,ink,.04)},.32);latch.w=.28;latch.h=.24;
      let time=0,rest=2.4+rand(),x=START,bolt=null;
      b.guide=()=>{
        const n={done:bolt?4:Math.min(4,Math.floor(4*(x-START)/(END-START))),total:5};
        if(bolt)return cue("Tap the bolt to lock the gate",bolt,null,"tap",n);
        if(time>=rest)return cue("It’s awake! Let go and wait",latch,null,"release",n);
        if(time>rest-.7&&held(latch))return cue("Its ears are up. Let go!",latch,null,"release",n);
        return cue("While the dog sleeps, slide the latch to the right",latch,{x:END,y:-.44,r:.22},"hold",n);
      };
      b.update=dt=>{
        time+=dt;
        if(time>rest+1.3){time=0;rest=2.3+rand()}
        const awake=time>=rest,stir=time>rest-.7;
        head.position.set(.62,awake?.38:stir?.2:.1,0);
        head.rotation.z=awake?0:stir?-.28:-.52;
        for(const e of eyes)e.scale.y=awake?.09:stir?.045:.014;
        latch.awake=awake;
        if(held(latch)){
          // It takes a moment to notice you.
          if(time>=rest+.3){
            miss("Woof! Let go as soon as its ears go up");x=Math.max(START,x-.12);b.held=null;
          }else if(!awake){
            const d=clamp(latch.x-x,0,dt*.27);if(d)work();x+=d;
          }
        }
        latch.home=[x,-.44];latch.x=x;latch.y=-.44;progress=.95*(x-START)/(END-START);
        if(x>=END-.005){
          removeItem(latch);b.update=null;good();
          bolt=tap("bolt",1.0,-.44,"Bolt",()=>finish(),0x8a6a36,.7);
        }
      };
    }
    function camera(){
      const total=4;
      let n=0;
      function scan(){
        clear();
        const k=roll(4),times=mix(["01:16","01:42","02:05","02:38","03:17","03:46"]).slice(0,4);
        let figure,seen=false;
        const screens=[0,1,2,3].map(i=>{
          const x=i%2?.76:-.76,y=i<2?.36:-.34;
          const screen=item("feed",x,y,.62,g=>{
            box(g,0,0,1.44,.65,0x70897e);
            for(let j=-2;j<=2;j++)box(g,j*.22,0,.04,.64,0x52655d,.035);
            tag(g,times[i],-.38,.18,.6,.22);
            if(i===k){
              figure=new T.Group();g.add(figure);
              oval(figure,0,.06,.18,.18,ink,.08);
              box(figure,0,-.14,.2,.3,ink,.078);
            }
          });
          screen.w=.76;screen.h=.36;
          screen.tap=()=>{
            if(!seen)return miss("Nobody there yet. Watch for someone walking");
            if(i!==k)return miss("That street’s empty. Look for the dark figure");
            clear();good();
            const buttons=mix(times).map((t,j)=>tap(t,j%2?.7:-.7,j<2?.3:-.3,t,()=>{
              if(t!==times[k])return miss("Not that one. That screen said "+times[k]);
              advance(++n,total);if(b.over===undefined)scan();
            },wood,1));
            b.guide=()=>cue("That screen said "+times[k]+". Tap "+times[k],buttons.find(o=>o.name===times[k]),null,"tap",
              {key:"time",rule:"What time was on that screen? Tap it",done:n*2+1,total:total*2});
          };
          return screen;
        });
        const start=b.t+1+rand()*.8;
        figure.position.y=2;figure.scale.setScalar(.001);
        b.guide=()=>seen
          ?cue("There! Tap the screen with the figure",screens[k],null,"tap",{key:"spot",rule:"Tap the screen where someone is walking",done:n*2,total:total*2,also:screens})
          :cue("Watch the four screens for someone walking",null,null,"",{key:"spot",done:n*2,total:total*2});
        b.update=()=>{
          seen=b.t>=start;figure.scale.setScalar(seen?1:.001);
          figure.position.set(.44*sin((b.t-start)*2),seen?0:2,0);
        };
      }
      scan();
    }
    function fuse(){
      let circuit=0;
      const total=2;
      function reset(){
        clear();
        const broken=roll(4),order=mix([1,2,3,4]);
        let state=0;
        const x=(broken-1.5)*.62,slot={x,y:.42,r:.26},out={x,y:-.16,r:.22};
        const switches=[];
        for(let i=0;i<4;i++){
          const sx=(i-1.5)*.62;
          box(field,sx,.42,.45,.54,ink);
          if(i!==broken)box(field,sx,.42,.18,.4,steel,.05);
          const sw=tap("switch",sx,-.08,String(i+1),()=>{
            if(state<3)return miss(state?"Change the red fuse first":"Turn the main off first");
            if(order[state-3]!==i+1)return miss("Next is number "+order[state-3]);
            sw.grab=false;sw.g.children[0].material.color.setHex(green);
            next();
          },ink,.54);
          switches.push(sw);
        }
        const burnt=tool("blown",x,.42,g=>{box(g,0,0,.2,.42,red);box(g,0,0,.1,.2,ink,.04)},.27);burnt.w=.17;burnt.h=.27;
        const fresh=tool("fresh",1.1,-.56,g=>box(g,0,0,.2,.42,green),.27);fresh.w=.17;fresh.h=.27;
        burnt.grab=fresh.grab=false;
        const main=tap("main",-1.05,-.56,"Main",()=>{
          main.grab=false;main.g.children[0].material.color.setHex(ink);burnt.grab=true;
          for(const s of switches)s.lift=-.02;
          next();
        },0x7a3333,.74);
        tag(field,order.join(" → "),0,-.58,1.1,.26);
        function next(){
          state++;good();progress=(circuit+state/7)/total;
          if(state===7){advance(++circuit,total);if(b.over===undefined)reset()}
        }
        b.guide=()=>{
          const c={done:circuit*7+state,total:total*7};
          if(!state)return cue("Tap Main to turn the power off",main,null,"tap",{key:"main",...c});
          if(state===1)return cue("Pull the burnt red fuse down and out",burnt,out,"drag",{key:"pull",...c});
          if(state===2)return cue("Push the green fuse into the empty slot",fresh,slot,"drag",{key:"fit",...c});
          return cue("Tap the switches in this order: "+order.join(", ")+". Next is "+order[state-3],switches[order[state-3]-1],null,"tap",{key:"switch",...c});
        };
        b.drop=it=>{
          if(it===burnt){
            if(it.y>.1)return;
            removeItem(it);fresh.grab=true;next();
          }else if(it===fresh){
            if(near(it,x,.42,.36)){fresh.home=[x,.42];fresh.grab=false;next()}
            else if(it.y>0)miss("It goes in the empty slot");
          }
        };
      }
      reset();
    }
    function noise(){
      const total=4;
      let n=0;
      function search(){
        clear();
        box(field,0,0,2.94,1.36,ink);
        for(let i=0;i<8;i++)box(field,(i%4-1.5)*.72,i<4?.33:-.33,.68,.6,0x26333c,.04);
        let x,y;
        do{x=(roll(4)-1.5)*.72;y=roll(2)?.33:-.33}while(Math.abs(x)<.4&&n%2);
        const spot={x,y,r:.32};
        const torch=tool("torch",0,0,g=>{
          oval(g,0,0,.62,.62,pale);box(g,.1,-.24,.14,.32,steel,.08).rotation.z=.4;
        },.34);
        
        const rat=new T.Group();field.add(rat);rat.position.set(x,y,.32);
        oval(rat,0,0,.32,.17,wood);oval(rat,.11,.09,.1,.1,wood);box(rat,-.2,-.02,.16,.025,wood);
        rat.scale.setScalar(.001);
        let hold=0,last=0,moved=0,old={x:0,y:0};
        b.guide=()=>{
          const c={done:n,total};
          if(hold>0)return cue("Found it! Keep the light there",torch,spot,"hold",{key:"keep",...c});
          return cue("Drag the torch to the noise and hold it there",torch,spot,"hold",{key:"seek",rule:"Drag the torch about. Faster beeps mean you’re closer",...c});
        };
        b.update=dt=>{
          const distance=hypot(torch.x-x,torch.y-y),found=distance<.3;
          if(held(torch)){torch.home=[torch.x,torch.y];moved+=dist2(torch,old);if(moved>.25)work()}
          old={x:torch.x,y:torch.y};
          rat.scale.setScalar(found?1:.001);
          rat.rotation.z=found?.12*sin(b.t*22):0;
          if(b.t-last>.12+.5*distance){sound.puff(960+500*Math.max(0,1-distance),.07,.1);last=b.t}
          hold=found&&held(torch)?hold+dt:0;
          progress=(n+hold/1.3)/total;
          if(hold>=1.3){advance(++n,total);if(b.over===undefined)search()}
        };
      }
      search();
    }
    ({mop,stock,edge,crates,ice,glasses,barrel,tables,seat,fuel,tyre,letters,stamp,dog,camera,fuse,noise})[stop.id]();
    coach.begin({name,how:tasks[stop.id][1],first,skip:()=>finish(true)});
  }
  return {plan,goal,list,LIMIT};
})();
