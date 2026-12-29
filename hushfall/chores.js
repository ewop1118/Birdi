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
  function begin(stop){
    if(stop.done || bench)return;
    const [name,how]=tasks[stop.id];
    if(story.choreBook.learned[stop.id])return play(stop);
    panel(name,how,[["Start",()=>play(stop)]],true);
  }
  const brass=0xd8a85e,steel=0x96a7af,ink=0x17212b,red=0xb43536,green=0x6ece9b,
    pale=0xefdec4,blue=0x5798bd,wood=0x80523b;
  function play(stop){
    hush();
    const b=openBench({at:[0,0],cam:[0,0,2.88],look:[0,0,0],z:0,floor:-.72,chore:stop.id});
    // Keep the working plane clear of the room, counters and customers.
    benchGroup.position.y=32;
    const name=tasks[stop.id][0];
    let seed=stop.seed,errors=0,feedback="",until=0,progress=0,stage="",lastError=-1;
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const roll=n=>Math.floor(rand()*n), mix=a=>shuffled(a,rand);
    const box=(g,x,y,w,h,c,z=0,d=.035)=>prop(g,"block",x,y,z,w,h,d,c);
    const oval=(g,x,y,w,h,c,z=.04)=>prop(g,"ball",x,y,z,w,h,.045,c);
    const tag=(g,text,x,y,w=.63,h=.24,bg="#ead9b8",fg="#19252b")=>{
      const m=sign(g,[text],x,y,.11,w,h,bg,fg,Math.round(145*h/w));
      m.name=text;
      return m;
    };
    const near=(o,x,y,r=.32)=>hypot(o.x-x,o.y-y)<r;
    const held=it=>b.held?.it===it;
    const tool=(id,x,y,build,r=.23)=>item(id,x,y,r,(g,it)=>{it.back=true;it.lift=.2;build(g,it)});
    const tap=(id,x,y,label,act,color=wood,w=.66)=>{
      const it=item(id,x,y,.23,g=>{
        box(g,0,0,w,.35,color);tag(g,label,0,0,w-.035,.27);
      });
      it.tap=act;return it;
    };
    const field=new T.Group();
    benchGroup.add(field);
    box(benchGroup,0,0,6,3,0x101921,-.36);
    box(benchGroup,0,0,3.12,1.56,0x344648,-.26);
    for(const s of [-1,1])box(benchGroup,0,s*.78,3.12,.025,brass,-.22);
    const meter=box(benchGroup,-1.5,-.73,.001,.045,green,-.1);
    function clear(){
      for(const it of b.items.slice())removeItem(it);
      emptyGroup(field);b.drop=null;b.update=null;
    }
    function miss(text){
      if(b.t-lastError<.55)return;
      lastError=b.t;errors++;feedback=text;until=b.t+1.05;
      sound.tone(183,82,.16,.08);
    }
    function finish(assist=false){
      if(bench!==b || stop.done)return;
      stop.done=true;
      const tip=assist?-1:Math.max(-1,3-errors);
      story.chorePay=(story.chorePay||0)+tip;
      if(!assist){
        story.choreBook.learned[stop.id]=true;
        if(stop.id==="edge")story.rota.sharp=2;
      }
      closeBench();current=null;walkTo=null;
      say((assist?"Covered by the next shift":name)+(tip<0?" · −£1":" · +£"+tip),2.6);
      persist();
    }
    function advance(n,total,text){
      progress=n/total;stage=text;nice();
      if(n>=total)finish();
    }
    b.hint=()=>name+" · "+(until>b.t?feedback:stage);
    b.step=dt=>{
      b.update?.(dt);
      if(bench!==b)return;
      meter.scale.x=Math.max(.001,3*clamp(progress));
      meter.position.x=-1.5+meter.scale.x/2;
      if(b.t>=40)finish(true);
    };
    function cut(g,x,y,type){
      oval(g,x,y,.48,.27,pale);
      oval(g,x,y,.42,.23,[red,0xc37370,0x9c3831][type],.068);
      if(type===0)oval(g,x+.12,y,.1,.09,pale,.093);
      if(type===2)for(let i=-1;i<=1;i++)box(g,x+i*.13,y,.018,.19,brass,.1);
    }
    function rag(g){
      box(g,0,0,.42,.21,pale);box(g,-.12,0,.025,.22,blue,.04);
    }
    function mop(){
      const spots=[],count=7+roll(3);
      for(let i=0;i<10;i++)box(field,(i%5-2)*.59,i<5?-.31:.31,.57,.59,0x887e71,-.18);
      for(const i of mix([0,1,2,3,4,5,6,7,8]).slice(0,count)){
        const x=-1.18+(i%5)*.58+rand()*.12,y=(i<5 ? .34 : -.32)+rand()*.09;
        const puddle=new T.Group();field.add(puddle);puddle.position.set(x,y,0);
        const c=i%2?blue:reduced?0x884b40:0xbe1824;
        for(let j=0;j<6;j++)oval(puddle,rand()*.23-.12,rand()*.12-.06,.2+rand()*.19,.13+rand()*.13,c,.025+j*.005);
        spots.push({x,y,puddle,left:1});
      }
      oval(field,1.16,-.32,.53,.44,steel);oval(field,1.16,-.32,.46,.36,blue,.07);
      tag(field,"Rinse",1.16,-.33,.46,.21);
      let dirt=0,old=null,done=0,dirtyAt=0;
      const mop=tool("mop",0,0,g=>{
        box(g,.11,.22,.055,.55,wood).rotation.z=-.44;
        for(let i=-3;i<=3;i++)box(g,i*.047,-.055,.044,.18,pale,.04);
        box(g,0,.04,.38,.075,steel,.06);
      });
      stage="Clean head";
      b.update=dt=>{
        if(!held(mop)){old=null;return}
        const ds=old?Math.min(dist2(old,mop),dt*1.3):0;
        old={x:mop.x,y:mop.y};
        if(near(mop,1.16,-.32,.29))dirt=0;
        if(dirt>=2.8 && b.t>dirtyAt+.95 && ds && spots.some(s=>s.left && near(mop,s.x,s.y,.32))){
          if(dirt<3)miss("Dirty mop · Rinse");
          dirt=3;
        }
        if(dirt<2.8)for(const s of spots){
          if(s.left<=0 || !near(mop,s.x,s.y,.32))continue;
          const change=Math.min(s.left,ds*.61);
          if(dirt<2.8 && dirt+change>=2.8)dirtyAt=b.t;
          dirt+=change;s.left-=change;s.puddle.scale.setScalar(Math.sqrt(s.left));
          if(!s.left){done++;nice()}
        }
        for(const strand of mop.g.children.slice(1,-1))strand.material.color.setHex(dirt>=2.8?wood:pale);
        progress=1-spots.reduce((sum,s)=>sum+s.left,0)/count;
        stage=dirt>=2.8?"Dirty · Rinse":done+" / "+count+" · "+Math.round(dirt/2.8*100)+"% dirty";
        if(done===count)finish();
      };
    }
    function dist2(a,b){return hypot(a.x-b.x,a.y-b.y)}
    function stock(){
      const names=["Chop","Ham","Links"],rows=3;
      let done=0;
      function batch(){
        clear();
        const bins=mix([0,1,2]),ages=[0,1,2].map(()=>2+roll(3)),filled=[0,0,0];
        for(let i=0;i<3;i++){
          const x=(i-1)*.91;
          box(field,x,.34,.83,.57,ink,-.14);
          tag(field,names[bins[i]],x,.57,.64,.19);
          box(field,x,.29,.8,.025,brass,-.08);
        }
        tag(field,"Back",-1.44,.41,.22,.14);tag(field,"Front",-1.44,.16,.22,.14);
        mix([0,1,2,3,4,5]).forEach((k,i)=>{
          const bin=k%3,age=k<3 ? ages[bin] : 1;
          const it=tool("cut",(i-2.5)*.49,-.34,g=>{
            cut(g,0,.045,bins[bin]);tag(g,names[bins[bin]]+" "+age+"d",0,-.13,.47,.21);
          },.22);
          Object.assign(it,{bin,age});
        });
        b.drop=it=>{
          const i=it.bin,x=(i-1)*.91;
          if(Math.abs(it.x-x)>.44 || it.y<.01)return miss("Wrong shelf");
          if(!filled[i] && it.age===1)return miss("Older cut first");
          if(filled[i] && it.y<.22)return miss("New stock at back");
          if(!filled[i] && it.y>.37)return miss("Old stock at front");
          cut(field,x,filled[i]++ ? .4 : .16,bins[i]);removeItem(it);
          advance(++done,rows*6,"Shelf "+Math.ceil((done+1)/6)+" / "+rows);
          if(bench===b && done%6===0)batch();
        };
      }
      stage="Shelf 1 / "+rows;batch();
    }
    function edge(){
      const blades=2+roll(2),slope=.14+.09*rand();
      box(field,0,0,2.52,.34,steel).rotation.z=Math.atan(slope);
      box(field,0,0,2.5,.035,brass,.04).rotation.z=Math.atan(slope);
      let metal,prev,travel=0;
      const knife=tool("knife",-1,-slope,g=>{
        box(g,-.23,0,.26,.12,wood);metal=box(g,.09,0,.42,.16,pale);
        box(g,.09,-.08,.42,.02,steel,.04);
      });
      knife.tilt=Math.atan(slope);stage="Blade 1 / "+blades;
      b.update=dt=>{
        if(!held(knife) || !dt){prev=null;return}
        const dx=prev?knife.x-prev.x:0,dy=prev?knife.y-prev.y:0;
        prev={x:knife.x,y:knife.y};
        const speed=Math.abs(dx)/dt,angle=Math.atan(dy/(dx||.001));
        knife.tilt=clamp(angle,-.6,.6);
        const error=Math.abs(knife.y-slope*knife.x)>.19 || Math.abs(angle-Math.atan(slope))>.32;
        const ok=!error && speed>.4 && speed<2.6 && Math.abs(knife.x)<1.26;
        metal.material.color.setHex(ok?green:steel);
        if(ok)travel+=Math.abs(dx);
        else if(speed>.6 && (error || speed>4))miss(error?"Angle off":"Too fast");
        progress=travel/(blades*10);
        stage="Blade "+(1+Math.floor(travel/10))+" / "+blades+" · "+(ok?"Steady":speed<.4?"Slow":error?"Angle":"Fast");
        if(progress>=1)finish();
      };
    }
    function crates(){
      let n=0;const total=13+roll(3);
      function deal(){
        clear();
        const kind=roll(3),need=3+roll(4),issue=roll(3),count=need-(issue===1?1:0);
        box(field,0,.25,2.78,.74,wood,-.12);
        const bad=roll(count);
        for(let i=0;i<count;i++){
          const x=(i%3-1)*.75,y=i<3?.42:.09;
          cut(field,x,y,kind);
          if(issue===2 && i===bad)for(let k=-1;k<=1;k++)oval(field,x+k*.09,y+.045*sin(k),.12,.1,0x687338,.105);
        }
        stage="List · "+need+" "+["chops","ham","links"][kind]+" · "+(n+1)+"/"+total;
        ["Accept","Missing","Spoiled"].forEach((label,i)=>tap(label,(i-1)*.92,-.4,label,()=>{
          if(i!==issue)miss(["Complete","Short count","Green spots"][issue]);
          advance(++n,total,"");if(bench===b)deal();
        }));
      }
      deal();
    }
    function ice(){
      let hung=0;
      const total=4+roll(2),frost=[];
      for(let i=0;i<total;i++){
        const x=(i-(total-1)/2)*.58;
        box(field,x,.4,.055,.42,steel);box(field,x+.06,.2,.16,.06,steel);
        const m=box(field,x,.34,.49,.52,0xbfe3f1,.08);
        const joint=box(field,x,-.33,.39,.25,red,-.05);
        frost.push({x,m,joint,left:1});
      }
      const scraper=tool("scraper",-1.18,-.04,g=>{
        box(g,0,-.12,.1,.26,wood);box(g,0,.04,.36,.16,steel);
      });
      let prev=0,warm=false;
      b.update=dt=>{
        const dy=held(scraper)?Math.min(dt*1.15,Math.abs(scraper.y-prev)):0;prev=scraper.y;
        for(const s of frost)if(s.left && near(scraper,s.x,.34,.32)){
          s.left=Math.max(0,s.left-dy*.78);s.m.scale.x=s.left*.49;
          if(!s.left){
            s.joint.scale.setScalar(0);
            const it=tool("joint",s.x,-.33,g=>cut(g,0,0,0));
            it.slot=s;nice();
          }
        }
        if(!warm && b.t>31){warm=true;miss("Meat warming")}
        stage=hung+"/"+total+" hung · "+Math.floor(-18+b.t*.6)+" °C";
        progress=(hung+frost.reduce((n,s)=>n+1-s.left,0))/(2*total);
      };
      b.drop=it=>{
        if(it===scraper)return;
        if(!near(it,it.slot.x,.26))return miss("Missed hook");
        it.grab=false;it.home=[it.slot.x,.25];nice();
        if(++hung===total)finish();
      };
    }
    function glasses(){
      const total=5+roll(2);
      let done=0;
      for(let i=0;i<2;i++){
        box(field,i-1.05,.04,.83,.93,i?blue:steel,-.1);
        tag(field,i?"Rinse":"Suds",i-1.05,-.54);
      }
      for(let i=0;i<14;i++)oval(field,-1.36+rand()*.62,.25+rand()*.18,.14,.14,pale);
      box(field,1.09,.03,.68,.91,wood);tag(field,"Rack",1.09,-.54);
      function dirty(){
        let last=null,scrub=0,rinsed=false,stain;
        const glass=tool("glass",.48,.04,g=>{
          box(g,0,0,.32,.48,0xbfd8dc);
          stain=box(g,0,0,.26,.38,brass,.05);
        });
        stage="Wash "+(done+1)+"/"+total;
        b.update=dt=>{
          if(!held(glass)){last=null;return}
          if(near(glass,-1.05,0,.48) && last!==null){
            scrub=Math.min(1,scrub+Math.min(Math.abs(glass.y-last),dt*1.9)/2.6);
            stain.scale.y=.38*(1-scrub);
          }
          last=glass.y;
          if(scrub===1){
            if(near(glass,-.05,0,.4))rinsed=true;
            stage=rinsed?"Rack":"Rinse";
          }
          progress=(done+scrub*.8)/total;
        };
        b.drop=()=>{
          if(!near(glass,1.09,0,.45))return;
          if(!rinsed)return miss("Still dirty");
          removeItem(glass);box(field,.91+.18*(done%3),.22-.37*Math.floor(done/3),.14,.29,steel,.09);
          advance(++done,total,"");if(bench===b)dirty();
        };
      }
      dirty();
    }
    function barrel(){
      const lines=2+roll(2);
      let line=0;
      function change(){
        clear();
        const keg=(g,x,y,c)=>{
          box(g,x,y,.67,.72,c,-.06);
          for(const s of [-1,1])box(g,x,y+s*.26,.7,.06,steel);
        };
        keg(field,0,-.21,ink);
        const full=tool("keg",-1,-.21,g=>keg(g,0,0,wood));
        const hose=tool("coupler",0,.27,g=>{
          box(g,0,.22,.09,.51,ink);oval(g,0,0,.3,.3,brass);
        });
        oval(field,-1,.4,.25,.25,ink);
        let state=0,foam=1;
        const next=()=>{state++;nice();progress=(line+state/6)/lines};
        tap("valve",1,.39,"Valve",()=>{
          if(state===0||state===4)next();else miss("Check hose");
        });
        const bleed=tool("bleed",1,-.42,g=>tag(g,"Bleed",0,0));
        const level=box(field,1,-.03,.66,.18,pale);
        b.drop=it=>{
          if(it===bleed)return;
          if(state===1&&it===hose&&near(it,-1,.4))hose.home=[-1,.4];
          else if(state===2&&it===full&&near(it,0,-.21,.43)){full.home=[0,-.21];full.grab=false}
          else if(state===3&&it===hose&&near(it,0,.27))hose.home=[0,.27];
          else return miss("Check connection");
          next();
        };
        b.update=dt=>{
          stage="Line "+(line+1)+" · "+["Shut valve","Hose to left socket","Roll keg to centre","Attach hose","Open valve","Hold bleed"][state];
          if(held(bleed)&&state===5){
            foam-=dt/3.5;level.scale.x=.66*Math.max(0,foam);
            if(foam<=0){advance(++line,lines,"");if(bench===b)change()}
          }
        };
      }
      change();
    }
    function tables(){
      let table=0;
      const total=3+roll(2);
      function wipe(){
        clear();
        box(field,0,0,2.9,1.28,wood,-.14);
        const rings=[-1,0,1].map(x=>{
          const y=rand()*.4-.2;
          const wet=oval(field,x,y,.62,.62,brass);oval(field,x,y,.53,.53,wood,.065);
          const pad=item("coaster",x,y,.25,g=>oval(g,0,0,.42,.42,pale,.12));
          pad.tap=()=>{removeItem(pad);nice()};
          return {x,y,last:null,arc:0,wet};
        });
        const cloth=tool("cloth",0,-.55,rag);
        b.update=dt=>{
          if(b.items.length>1){stage="Coasters · "+(b.items.length-1);return}
          stage="Table "+(table+1)+" · Wipe rings";
          let sum=0;
          for(const ring of rings){
            const d=dist2(cloth,ring);
            if(held(cloth)&&d>.09&&d<.5){
              const a=Math.atan2(cloth.y-ring.y,cloth.x-ring.x);
              if(ring.last!==null)ring.arc+=Math.min(dt*8,Math.abs(Math.atan2(sin(a-ring.last),Math.cos(a-ring.last))));
              ring.last=a;
            }else ring.last=null;
            const f=Math.min(1,ring.arc/12);
            ring.wet.scale.x=ring.wet.scale.y=f===1 ? .001 : .62-f*.08;sum+=f;
          }
          progress=(table+sum/3)/total;
          if(sum===3){advance(++table,total,"");if(bench===b)wipe()}
        };
      }
      wipe();
    }
    function seat(){
      let n=0;
      const rows=3+roll(2);
      function sweep(){
        clear();
        tag(field,"Sack",-1,-.49);tag(field,"Lost property",1,-.49,.93);
        let lifted=0;
        function litter(x,y){
          const k=roll(4);
          const it=tool("find",x,y,g=>{
            box(g,0,0,.48,.3,[pale,steel,brass,wood][k]);
            tag(g,["Paper","Can","Keys","Wallet"][k],0,0,.46,.21);
          });
          it.keep=k>=2;
        }
        for(const x of [-.94,0,.94]){
          box(field,x,.18,.9,.94,ink,-.12);
          const cushion=tap("seat",x,-.1,"Lift",()=>{
            removeItem(cushion);lifted++;litter(x,-.1);
          });
          litter(x,.4);
        }
        stage="Cab "+(n+1)+" / "+rows;
        b.drop=it=>{
          if(!near(it,it.keep?1:-1,-.49,.46))return miss("Check the bin");
          removeItem(it);nice();
          progress=(n+(6-b.items.length)/6)/rows;
          if(lifted===3&&!b.items.length){advance(++n,rows,"");if(bench===b)sweep()}
        };
      }
      sweep();
    }
    function fuel(){
      let n=0;
      const cars=2+roll(2);
      function fill(){
        clear();
        const goal=.62+rand()*.23;
        box(field,-1,0,.63,1.16,red);
        box(field,.89,-.22,1.12,.53,ink);box(field,.89,.15,.73,.24,steel);
        oval(field,.64,-.22,.34,.34,steel);
        tag(field,"Pump",-1,.4);
        box(field,.4,.49,1.82,.17,ink);box(field,-.5+goal*1.8,.49,.24,.16,brass,.04);
        const amount=box(field,-.5,.49,.01,.07,green,.08);
        const nozzle=tool("nozzle",-1,-.21,g=>{
          box(g,0,0,.18,.35,wood);box(g,.09,.15,.34,.08,steel);
        });
        const trigger=tool("trigger",-.12,-.23,g=>tag(g,"Fill",0,0,.53));
        let fitted=false,litres=0,ready=false;
        stage="Cab "+(n+1)+" · Fit nozzle";
        b.update=dt=>{
          if(fitted&&!ready&&held(trigger)){
            litres+=dt*.127;
            if(litres>goal+.067){miss("Overflow");litres=goal-.2}
            amount.scale.x=litres*1.8;amount.position.x=-.5+litres*.9;
            progress=(n+litres/goal*.9)/cars;
          }
        };
        b.drop=it=>{
          if(it===trigger){
            if(fitted&&litres>=goal-.067){ready=true;stage="Return nozzle";nice()}
          }else if(!fitted&&near(it,.64,-.22)){
            fitted=true;it.home=[.64,-.22];stage="Fill to gold";
          }else if(ready&&near(it,-1,-.21)){
            advance(++n,cars,"");if(bench===b)fill();
          }else miss("Check nozzle");
        };
      }
      fill();
    }
    function tyre(){
      const wheel=g=>{oval(g,0,0,.84,.84,ink);oval(g,0,0,.54,.54,steel,.08)};
      tag(field,"Mat",-1,-.54);tag(field,"Spare",1,-.54);
      box(field,-1,.07,.94,.94,wood,-.12);
      const flat=tool("flat",0,.06,wheel,.4),spare=tool("spare",1,.06,wheel,.4);
      flat.g.scale.y=.78;flat.grab=spare.grab=false;
      let phase=0;
      function nuts(){
        const start=roll(6);
        let n=0;
        const bolts=Array.from({length:6},(_,i)=>{
          const a=i*PI/3;
          const it=item("nut",.55*Math.cos(a),.06+.55*sin(a),.21,g=>{
            oval(g,0,0,.31,.31,steel,.36);
          });
          return it;
        });
        const order=[0,3,1,4,2,5].map(i=>bolts[(i+start)%6]);
        function light(){
          const it=order[n];
          it.tap=null;it.back=true;it.g.children[0].material.color.setHex(brass);
          let turns=0;
          stage=(phase?"Tighten":"Loosen")+" · Hold gold nut";
          b.update=dt=>{
            if(!held(it))return;
            it.x=it.home[0];it.y=it.home[1];
            turns+=dt;it.g.children[0].scale.x=.21+.1*Math.cos(turns*17);
            if(turns<1.38)return;
            removeItem(it);nice();n++;progress=(phase+n)/14;
            if(n<6)return light();
            if(phase)return finish();
            b.update=null;flat.grab=true;stage="Flat to mat";
          };
        }
        for(const it of bolts)it.tap=()=>miss("Gold nut first");
        light();
      }
      nuts();
      b.drop=it=>{
        if(it===flat&&near(it,-1,.07,.44)){
          flat.home=[-1,.07];flat.grab=false;spare.grab=true;stage="Fit spare";
        }else if(it===spare&&near(it,0,.06,.42)){
          spare.home=[0,.06];spare.grab=false;phase=8;nuts();
        }
      };
    }
    function letters(){
      let sorted=0;
      const total=21+roll(4), streets=mix(["Mill","Oak","Park","King"]);
      streets.forEach((s,i)=>{
        const x=(i-1.5)*.72;
        box(field,x,.37,.68,.51,ink);tag(field,s,x,.49,.61,.23);
      });
      function letter(){
        const k=roll(4);
        const it=tool("letter",0,-.35,g=>{
          box(g,0,0,1,.45,pale);
          tag(g,(1+roll(90))+" "+streets[k]+" St",0,0,.94,.29);
          box(g,.4,.16,.13,.09,red,.14);
        },.31);
        it.slot=(k-1.5)*.72;
        stage=(sorted+1)+" / "+total;
        b.drop=()=>{
          if(!near(it,it.slot,.32,.36))return miss("Wrong street");
          removeItem(it);advance(++sorted,total,"");if(bench===b)letter();
        };
      }
      letter();
    }
    function stamp(){
      const total=10+roll(2);
      let n=0,inked=false,press=0;
      function parcel(){
        clear();
        const x=.06+rand()*.55,y=rand()*.46-.23;
        box(field,x,y,1.56,.83,wood);
        box(field,x,y,.1,.83,brass,.04);box(field,x,y,1.56,.08,brass,.04);
        const tx=x+(roll(2)?.52:-.52),ty=y+(roll(2)?.21:-.21);
        box(field,tx,ty,.35,.32,pale,.07);
        box(field,-1.12,.32,.61,.46,red);tag(field,"Ink",-1.12,.32,.49);
        let pad;
        const seal=tool("seal",-1.12,-.36,g=>{
          box(g,0,.1,.16,.24,wood);pad=box(g,0,0,.37,.13,ink,.05);
        });
        seal.target=[tx,ty];
        stage="Ink · "+(n+1)+"/"+total;
        b.update=dt=>{
          if(held(seal)&&near(seal,-1.12,.32)){
            inked=true;pad.material.color.setHex(red);stage="Press on label";
          }
          if(inked&&held(seal)&&near(seal,tx,ty,.21)){
            press+=dt;pad.scale.y=.13+press*.12;progress=(n+press)/total;
            if(press>=1){inked=false;press=0;advance(++n,total,"");if(bench===b)parcel()}
          }else press=0;
        };
        b.drop=()=>{if(inked&&!near(seal,tx,ty,.21)&&seal.x>-.65)miss("Off the label")};
      }
      parcel();
    }
    function dog(){
      for(let i=-4;i<=4;i++)box(field,i*.34,0,.31,1.34,wood,-.14);
      const head=new T.Group();field.add(head);
      oval(head,0,0,.56,.49,brass);
      for(const s of [-1,1]){
        oval(head,s*.23,.17,.18,.3,ink,.007);
        oval(head,s*.1,.05,.064,.064,ink,.085);
      }
      oval(head,0,-.11,.14,.09,ink,.08);
      box(field,0,-.4,2.6,.12,ink);
      const latch=tool("latch",-1.18,-.4,g=>box(g,0,0,.39,.32,steel));
      let time=0,rest=2+rand(),x=-1.18;
      b.update=dt=>{
        time+=dt;
        if(time>rest+1.55){time=0;rest=1.85+rand()}
        const awake=time>=rest;
        head.position.set(.62,awake?.34:.07,0);
        head.rotation.z=awake?0:-.52;
        stage=awake?"Alert · Release":time>rest-.55?"Ears up soon":"Resting · Slide right";
        latch.awake=awake;
        if(held(latch)){
          if(awake){
            miss("Bark!");x=Math.max(-1.18,x-.12);b.held=null;
          }else x+=clamp(latch.x-x,0,dt*.19);
        }
        latch.home=[x,-.4];latch.x=x;latch.y=-.4;progress=(x+1.18)/2.36;
        if(x>=1.18){
          removeItem(latch);b.update=null;stage="Lock the gate";
          tap("bolt",1.1,-.4,"Bolt",()=>finish());
        }
      };
    }
    function camera(){
      const total=6+roll(2);
      let n=0;
      function scan(){
        clear();
        const k=roll(4),times=mix(["01:16","01:42","02:05","02:38","03:17","03:46"]).slice(0,4);
        let figure;
        for(let i=0;i<4;i++){
          const x=i%2?.73:-.73,y=i<2?.33:-.33;
          const screen=item("feed",x,y,.6,g=>{
            box(g,0,0,1.38,.6,0x70897e);
            for(let j=-2;j<=2;j++)box(g,j*.22,0,.04,.59,0x52655d,.035);
            tag(g,times[i],-.35,.16,.6,.21);
            if(i===k){
              figure=new T.Group();g.add(figure);
              oval(figure,0,.05,.14,.14,ink,.08);
              box(figure,0,-.13,.15,.25,ink,.078);
            }
          });
          screen.tap=()=>{
            if(i!==k||figure.position.y>1)return miss("No movement");
            clear();stage="Log the time";
            mix(times).forEach((t,j)=>tap(t,j%2?.64:-.64,j<2?.31:-.31,t,()=>{
              if(t!==times[k])miss("Wrong time");
              advance(++n,total,"");if(bench===b)scan();
            }));
          };
        }
        const start=b.t+1.5+rand();
        figure.position.y=2;
        stage="Movement · "+(n+1)+"/"+total;
        b.update=()=>figure.position.set(.49*sin((b.t-start)*2),b.t<start?2:0,0);
      }
      scan();
    }
    function fuse(){
      let circuit=0;
      const total=3+roll(2);
      function reset(){
        clear();
        const broken=roll(4),order=mix([1,2,3,4]);
        let state=0;
        const x=(broken-1.5)*.58;
        for(let i=0;i<4;i++){
          const sx=(i-1.5)*.58;
          box(field,sx,.4,.39,.47,ink);
          if(i!==broken)box(field,sx,.4,.15,.35,steel,.05);
          const sw=tap("switch",sx,-.12,String(i+1),()=>{
            if(state<3||order[state-3]!==i+1)return miss("Check sequence");
            sw.grab=false;sw.g.children[0].material.color.setHex(green);
            next();
          },ink,.49);
        }
        const burnt=tool("blown",x,.4,g=>box(g,0,0,.16,.35,red));
        const fresh=tool("fresh",1.07,-.55,g=>box(g,0,0,.16,.35,green));
        burnt.grab=fresh.grab=false;
        const main=tap("main",-1,-.55,"Main",()=>{
          main.grab=false;burnt.grab=true;next();
        });
        function next(){
          state++;nice();progress=(circuit+state/7)/total;
          stage=state===1?"Pull red down":state===2?"Fit green":order.slice(state-3).join(" → ");
          if(state===7){advance(++circuit,total,"");if(bench===b)reset()}
        }
        stage="Main off · "+(circuit+1)+"/"+total;
        b.drop=it=>{
          if(it===burnt&&it.y<.02){
            removeItem(it);fresh.grab=true;next();
          }else if(it===fresh&&near(it,x,.4,.28)){
            fresh.home=[x,.4];fresh.grab=false;next();
          }else miss("Check socket");
        };
      }
      reset();
    }
    function noise(){
      const total=6+roll(2);
      let n=0;
      function search(){
        clear();
        box(field,0,0,2.94,1.32,ink);
        for(let i=0;i<8;i++)box(field,(i%4-1.5)*.72,i<4?.31:-.31,.68,.57,0x26333c,.04);
        const x=(roll(4)-1.5)*.72,y=roll(2)?.31:-.31;
        const torch=tool("torch",0,0,g=>{
          oval(g,0,0,.54,.54,pale);box(g,.08,-.2,.12,.28,steel,.08).rotation.z=.4;
        });
        const rat=new T.Group();field.add(rat);rat.position.set(x,y,.32);
        oval(rat,0,0,.28,.14,wood);oval(rat,.09,.08,.09,.09,wood);
        rat.scale.setScalar(.001);
        let hold=0,last=0;
        b.update=dt=>{
          const distance=hypot(torch.x-x,torch.y-y),found=distance<.27;
          rat.scale.setScalar(found?1:.001);
          if(b.t-last>.15+.45*distance){sound.puff(960,.07,.08);last=b.t}
          hold=found&&held(torch)?hold+dt:0;
          stage=found?"Hold light · "+Math.round(hold*50)+"%":"Sound "+Math.round(100/(1+distance*2))+"%";
          progress=(n+hold/2)/total;
          if(hold>=2){advance(++n,total,"");if(bench===b)search()}
        };
      }
      search();
    }
    ({mop,stock,edge,crates,ice,glasses,barrel,tables,seat,fuel,tyre,letters,stamp,dog,camera,fuse,noise})[stop.id]();
  }
  return {plan,goal};
})();
