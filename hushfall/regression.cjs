// Optional Node game-logic suite. No game assets or browser APIs are fetched.
// These checks do not cover DOM layout, physical touch, WebGL or audio.
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const assert = require("node:assert/strict");
const read = name => fs.readFileSync(path.join(__dirname,name),"utf8");
const scripts = Array.from(read("index.html").matchAll(/src="([^"]+)"/g),
  ([,name]) => [name,new vm.Script(read(name),{filename:name})]);

function element() {
  const empty = () => {};
  return new Proxy({
    value:"", style:{setProperty:empty}, dataset:{},
    classList:{add:empty,remove:empty,toggle:empty,contains:()=>false},
    hidden:true, children:[],
    append(...items){this.children.push(...items)},
    replaceChildren(...items){this.children=items},
    getBoundingClientRect(){return {bottom:50}},
    getContext(){return this},
    createRadialGradient(){return this},
    measureText(){return {width:22}},
  },{get:(o,k)=>k in o ? o[k] : empty});
}

function check(label,scenario) {
  // One process per scenario keeps the shared global script names isolated.
  if (!process.argv[2]) {
    const result=require("node:child_process").spawnSync(process.execPath,[__filename,label],{stdio:"inherit"});
    if (result.status!==0) process.exit(1);
    return;
  }
  if (process.argv[2]!==label) return;
  const els = {}, data = new Map([["hushfall.feedScenes.1","off"]]);
  const ctx = Object.assign(global,{
    console, performance, assert, innerWidth:844, innerHeight:390,
    touchListeners:{},
    addEventListener(type,fn){
      if(type==="keydown")ctx.keyListeners.push(fn);
      if(type.startsWith("touch"))(ctx.touchListeners[type]??=[]).push(fn);
    },
    keyListeners:[], requestAnimationFrame(){},
    getComputedStyle:()=>({getPropertyValue:()=>"0px"}),
    document:{
      fonts:{load:()=>Promise.resolve([])}, body:element(), documentElement:element(), createElement:element,
      getElementById:id=>els[id]??=element(), querySelectorAll:()=>[],
    },
    localStorage:{
      getItem:k=>data.get(k)??null,
      setItem:(k,v)=>data.set(k,String(v))
    }
  });
  ctx.window=ctx;
  for(const [name,script] of scripts){
    script.runInThisContext();
    if(name==="three.min.js")ctx.THREE.WebGLRenderer=class {
      domElement={width:740,height:360}; setSize(){} render(){} getPixelRatio(){return 1} setViewport(){}
    };
    if(name==="audio.js") vm.runInThisContext(`
      const liveAudio = {...sound};
      for(const k in sound) if(typeof sound[k]==="function") sound[k]=()=>{};
      sound.city={gain:{}};
    `);
  }
  vm.runInThisContext(dismissAll.toString()+";"+shiftHands.toString()+";"+obey.toString()+";front();frame(0);("+scenario.toString()+")()",{filename:label});
  console.log("PASS",label);
}

check("Saved looks and evolved avatar",function(){
  for(const hair of [32,33,40,41,42,43])for(const outfit of [8,9]){
    look=cleanLook({...defaultLook,hair,outfit});
    saveLook();
    assert.equal(JSON.parse(localStorage.getItem(lookSlot)).hair,hair);
    applyLook();restart();tick(.033);renderNight();
    assert.equal(look.outfit,outfit);
  }
});
// Scenarios

// Do exactly what the instruction says, through the real hit test, and no more.
function obey(width=844,height=390,limit=4000){
  renderer.domElement.getBoundingClientRect=()=>({left:0,top:0,width,height});
  cam.aspect=width/height;
  const b=bench;let frames=0,down=false,at=null;
  const event=(x,y,z)=>{
    const v=benchGroup.localToWorld(new T.Vector3(x,y,bench.z+(z||0))).project(cam);
    assert(Math.abs(v.x)<1&&Math.abs(v.y)<1,"on screen: "+b.guide().say);
    return {pointerId:1,clientX:(v.x+1)*width/2,clientY:(1-v.y)*height/2};
  };
  const step=(n=1)=>{while(n-->0&&bench===b&&b.over===undefined){benchStep(1/30);coach.draw(1/30);frames++;if(!b.chore)roomTime+=1/30}};
  const live=()=>bench===b&&b.over===undefined;
  const said=[];
  while(live()&&frames<limit){
    benchCamera();
    const g=b.guide(),{from,to}=g,key=g.key||g.do;
    assert(g.say&&g.say.length<72,"one short instruction: "+g.say);
    assert(!g.total||g.done>=0&&g.done<=g.total,"progress "+g.say);
    if(said.at(-1)!==g.say)said.push(g.say);
    if(!from||g.do==="release"||!g.do){if(down){benchUp();down=false}step(3);continue}
    b.pick?.();
    benchDown(event(from.x,from.y+(from.mid||0)));down=true;
    if(g.do==="tap"){assert(!b.held,"a tap, not a drag: "+g.say);down=false;step(2);continue}
    const it=b.held?.it;
    assert(it&&(it===from||!from.g||from.spawn),"grabs the thing named: "+g.say);
    const mid=it.mid||0,go=(x,y,n=1)=>{if(live()&&b.held){benchMove(event(x,y));step(n)}};
    const same=()=>{const n=live()&&b.guide();return n&&(g.do==="hold"||(n.key||n.do)===key)&&n.do===g.do&&b.held};
    const X=to?to.x:from.x,Y=to?to.y:from.y+mid;
    if(g.do==="chop"){go(X,Y+.3,14);for(let k=0;k<12;k++)go(X,Y+.3-k*.04)}
    else{
      const x0=from.x,y0=from.y+mid;
      if(to)for(let k=1;k<=12&&b.held;k++)go(x0+(X-x0)*k/12,y0+(Y-y0)*k/12);
      if(g.do==="drag")go(X,Y,9);
      else for(let k=0;k<400&&same();k++){
        if(g.do==="hold")go(X,Y);
        else if(g.do==="circle")go(X+.27*Math.cos(k*.3),Y+.27*sin(k*.3));
        else if(g.do==="sweep"){if(b.guide().from&&b.guide().to.x!==X)break;go(X,Y)}
        else{const s=.19*sin(k*.5);go(X+(g.axis==="y"?0:s),Y+(g.axis==="y"?s:0))}
        const n=live()&&b.guide();
        if(n&&n.to&&to&&g.do!=="sweep"&&Math.hypot(n.to.x-X,n.to.y-Y)>.05)break;
      }
    }
    if(live()&&b.held)benchUp();
    down=false;step(5);
  }
  assert(!live(),"stuck after "+said.slice(-3).join(" / "));
  return {seconds:frames/30,said};
}

function dismissAll(){
  for(let i=0;i<9&&storyLocked();i++){const c=$("choices").children[0];c?.onclick?c.onclick():dismiss()}
}
function shiftHands(){
  const pick=(i=0)=>$("choices").children[i].onclick();
  function step(n){for(let j=0;j<n&&!storyLocked();j++)storyStep(.033)}
  function hold(it,x,y,n=15){bench.held={it,x,y};step(n)}
  function drop(it,x,y){hold(it,x,y);benchUp();step(12)}
  function itemAt(name,j=0){return bench.items.filter(q=>q.name===name)[j]}
  function task(k,i){
   if(k===0){
   const r=orderOf(i),glass=itemAt("spare",r.mug?1:0).spawn();
   drop(glass,0,1.17);
   for(let j=0;j<r.ice;j++)drop(itemAt("bucket").spawn(),0,1.6);
   if(r.fruit)drop(itemAt("fruit",r.fruit==="lime"?0:1).spawn(),0,1.6);
   hold(bench.items.find(q=>q.name==="bottle"&&q.k===r.drink),.31,1.8,84);benchUp();drop(glass,0,1.72);
   }else if(k===2)drop(bench.items.find(q=>q.k===i),0,1.22);
   else if(k===4){
   for(let j=0;j<2;j++)drop(itemAt("handle"),.32,.8);
   let key=itemAt("key",i%3);drop(key,.43,.95);drop(key,.43,.74);
   }else if(k===3){
   for(let j=0;j<cutOf(i).n;j++){
   const b=itemAt("blade"),x=bench.debug.next,y=bench.debug.Y;
   hold(b,x,y+.42);hold(b,x,y);benchUp();
   drop(bench.items.find(q=>q.name==="piece"&&!q.packed),.94,1.3)
   }
   itemAt("fold").tap();itemAt("fold").tap();step(40);drop(itemAt("parcel"),.92,1.8);
   }
   step(120);if(bench)throw Error("bench "+k+" "+i+" "+bench.hint())
  }
  return {pick,step,task};
}
check("jobs",function(){
  const {pick,step,task}=shiftHands();
  function shift(k){
   if(streetJob())room("shift");
   for(let i=0;i<4;i++){
   if(k===1){
   for(let j=0;j<2;j++){
   let dest=cabTarget();let path=roadTo(dest);if(!path.length)throw Error("route");
   Object.assign(cab,dest,{v:0});step(18)
   }
   }else {
   if(streetJob())shiftGoals()[0][0].act();else workWith(i);
   task(k,i)
   }
   pick();pick();
   assert.equal(storyLocked(),false);
   }
   if(!shiftDone())throw Error("work");
   if(k===1){Object.assign(cab,cabTarget());step(19)}
   if(story.room==="shift")room("bar");
  }
  for(let k of [0,2,3,4,1]){
   nextJob=k; launch(1);
   assert.equal(story.day,1);assert.equal(story.room,"town");
   const days=new Set(), purseWas=wallet.cash;
   for(let j=0;j<420&&story.ch<3.5;j++){
   if(storyLocked()){pick();continue}
   if(story.room==="town"&&!days.has(story.day)){
   days.add(story.day);
   daily.townGoals()[0].find(o=>o.action==="Start shift").act();
   const before=wallet.cash;shift(k);
   step(130);afterShift();
   for(let q=0;q<9&&storyLocked();q++)pick();
   assert(wallet.cash>before+50,"paid for the day");
   assert.equal(story.room,"walk");
   continue;
   }
   markerUI(); if(current)storyAct();
   for(let h=0;h<2400&&!storyLocked()&&walkTo;h++)storyStep(.033);
   if(biting())step(110);
   }
   assert.equal(days.size,6,"six shifts before the bite: "+[...days]+" "+[story.room,story.day,story.phase,$("task").textContent,$("line").textContent,current?.label,p.x,p.z]);
   assert(wallet.cash>purseWas+200);
   if(story.ch!==3.5)throw Error("chapter")
  }
});

check("taxi",function(){
  nextJob=1;launch(1);room("shift");
  function steerTo(x,z,stop=false){
   const dest={x,z};
   let best=Infinity, stuck=0;
   for(let j=0;j<1800&&cab&&!storyLocked();j++){
   const d=dist(cab,dest);
   if(!stop&&d<2.1)return;
   const f=delta(angle(cab,dest),cab.dir);
   stick.x=clamp(f*1.5,-1,1);
   stick.z=clamp(d*.18,.18,.62);
   if(Math.abs(f)>1)stick.z=.24;
   if(stop&&d<1.7){stick.x=0;stick.z=cab.v>1.1?-.7:0}
   if(d<best-.05){best=d;stuck=0}else stuck++;
   if(stuck>240)throw Error("stuck "+[cab.x,cab.z,cab.dir,x,z]);
   const riding=cab.riding;
   drive(.033);
   if(!cab||riding!==cab.riding)return;
   }
  }
  for(let i=0;i<9;i++){
   let t=cabTarget();
   const path=roadTo(t);
   for(const v of path.slice(1,-1))if(dist(v,t)>3.2&&dist(v,cab)>2.1)steerTo(v.x,v.z)
   steerTo(t.x,t.z,true)
   while(storyLocked())$("choices").children[0].onclick()
  }
  assert.equal(story.room,"bar");assert.ok(shiftDone());
});

check("transition",function(){
  launch(3);
  story.checked=true;room("trail");story.track=tracks.length-1;Object.assign(p,tracks.at(-1));storyFrame(0);storyAct();
  for(let j=0;j<9;j++)storyFrame(.5);
  $("choices").children[0].onclick();
  saveData={ch:4,room:"hunt",job:2};launch(4,true);
  assert.equal(mode,"play");assert.equal(jobIndex(),2);assert.equal(hunger,S.hunger-8);
});

check("first hunger",function(){
  const press=(j=0)=>$("choices").children[j].onclick();
  const clearPanels=()=>{for(let k=0;k<9&&storyLocked();k++)press()};
  // Walk to a goal the way a player would, then use it.
  function use(label,j=0){
    markerUI();const o=objectives()[0].find(o=>o.label===label);
    assert.ok(o,label+" is offered on night "+story.hungerNight+": "+objectives()[0].map(o=>o.label)+" / "+$("task").textContent);
    current=o;storyAct();
    for(let k=0;k<4200&&!storyLocked()&&walkTo;k++)storyStep(1/30);
    if(storyLocked())press(j);
    clearPanels();
  }
  function hunt(scare){
    const i=story.hungerNight-1;
    if(scare){
      Object.assign(p,{x:firstHunger.beast.x+.6,z:firstHunger.beast.z+.6,low:0});
      storyStep(1/30);assert.equal(firstHunger.beast.scares,1);
      const was={x:firstHunger.beast.x,z:firstHunger.beast.z};
      for(let t=0;t<90;t++)storyStep(1/30);
      assert.ok(i===0||dist(was,firstHunger.beast)>4,"it runs");
    }
    let listened=0;
    for(let k=0;k<16000&&firstHunger.state==="seek";k++){
      markerUI();keys.KeyW=false;const b=firstHunger.beast,a=current?.action;
      if(a==="Pounce"||a==="Crouch"||(a==="Listen"&&!listened++))storyAct();
      else if(b&&!b.flight&&a!=="Freeze"){
        // Come at it out of the wind.
        const w=common.wind(),at=i===2&&dist(p,b)>5?{x:b.x+3*sin(w),z:b.z-3*cos(w)}:b;
        const v=(route(p,at).find(v=>dist(v,p)>.2))||b;
        p.yaw=angle(p,v);keys.KeyW=b.mind!=="look"||dist(p,b)>9;
      }
      storyStep(1/30);
    }
    keys.KeyW=false;
    for(let k=0;k<30&&firstHunger.state==="leap";k++)storyStep(1/30);
    assert.equal(firstHunger.state,"feed","night "+story.hungerNight+" "+$("task").textContent);
    const ache=story.ache;keys.Space=true;
    for(let k=0;k<400&&!storyLocked();k++)storyStep(1/30);
    delete keys.Space;assert.ok(story.ache<ache-25,"relief");clearPanels();
  }
  // Saves from before the nights existed.
  for(const [prey,night] of [[0,1],[1,2],[2,3],[3,3],[4,4]]){
    launch(3.5);dismiss();
    const old={...story,prey,ate:true,ache:60,room:"hunger",carrying:prey===1};
    delete old.hungerNight;delete old.done;saveData=old;launch(3.5,true);
    assert.equal(story.hungerNight,night);dismiss();storyFrame(.05);assert.ok(objectives()[0].length,"old save goal");
  }
  for(let choice=0;choice<3;choice++){
  launch(3.5);
  const cityWalls=walls.length, cityNodes=nodes.length;
  clearPanels();use("Home");assert.ok(story.done.ate);
  hunt(choice===2);use("Drain");use("Home");
  assert.equal(story.room,"flat");use("Curtains");use(story.name);use("Bed");
  assert.equal(story.hungerNight,2);use("Reflection");use("Phone");use("Street");
  storyFrame(.1);assert.ok(strollers.filter(a=>a.on).length>4,"people about");
  use(["Nell","Chemist","Oren"][choice]);assert.ok(story.done.asked);
  // A reload in the middle of the hunt.
  if(choice===1){saveData=JSON.parse(JSON.stringify(story));launch(3.5,true);assert.ok(firstHunger.beast)}
  hunt(choice===2);use("Drain");use("Home");use("Window",choice%2);use(story.name);use("Bed");
  assert.equal(story.hungerNight,3);use("Curtains");use("Phone");use("Street");use("Bea");use("Yew Park");
  assert.equal(story.room,"wood");assert.ok(common.on);assert.ok(walls.length!==cityWalls);
  use("Prints");use("Bark");
  if(choice===1){saveData=JSON.parse(JSON.stringify(story));launch(3.5,true);assert.equal(story.room,"wood");assert.ok(firstHunger.beast)}
  hunt(choice===2);use("Deer");use("Prints");use("Gate");
  assert.equal(walls.length,cityWalls);assert.equal(nodes.length,cityNodes);
  use("Home");use(story.name);use("Bed");
  assert.equal(story.hungerNight,4);use("Paper");use("Phone");use("Street");
  markerUI();use(objectives()[0].find(o=>/Nell|heartbeat/.test(o.label)).label);
  assert.equal(story.escort,1);
  for(let k=0;k<2400&&!storyLocked();k++){
    markerUI();keys.KeyW=false;
    const g=objectives()[0].find(o=>o.label==="Nell’s street");
    const v=route(p,g).find(v=>dist(v,p)>.15)||g;
    p.yaw=angle(p,v);keys.KeyW=dist(p,g)>.6;
    if(!keys.KeyW){current=g;g.act()}
    storyStep(1/30);
  }
  keys.KeyW=false;assert.equal(story.escort,3);assert.ok(storyLocked());
  press(choice);press();assert.equal(saveData.firstHuman,["resisted","spared","killed"][choice]);assert.equal(mode,"play");}
});

check("predator",function(){
  function assert(ok,label){if(!ok)throw Error(label)}
  function advance(n){for(let i=0;i<n;i++){elapsed+=1/30;player(1/30);camera()}}
  evolution.learn("Snake");evolution.learn("Jaguar");restart();
  let count=0;
  for(const r of huntPerches){
   let found=false;
   for(let i=0;i<16;i++){
    const x=r.x+1.75*sin(i*PI/8),z=r.z+1.75*cos(i*PI/8);
    if(blocked(x,z))continue;
    Object.assign(p,{x,z});
    predator.climb();advance(40);
    if(!predator.high)continue;
    const hit=dist(p,r)<1.02;
    predator.climb();advance(20);
    assert(dist(p,{x,z})<.05&&!predator.high,"descend");
    if(hit){found=true;count++;break}
   }
   assert(found,"unreachable "+r.x+" "+r.z)
  }
  for(const style of ["roof","crate","snake","ground"]){
   restart();
   let a=people[0];
   const r=style==="crate"?huntPerches.find(o=>o.x===-5&&o.z===-11):huntPerches[6];
   Object.assign(p,{x:r.x+1.7,z:r.z,dir:PI/2,yaw:PI/2});
   if(style==="roof"||style==="crate"){predator.climb();advance(40)}
   if(style==="snake"){Object.assign(p,S.spawn,{x:-.6});predator.toggle();advance(30);assert(predator.coiled,"coil")}
   if(style==="ground")p.z=-16; Object.assign(a,{x:p.x+2,z:p.z,safe:-3,dir:PI/2});
   p.yaw=PI/2;
   ui();press();assert(leap,style+" leap");
   advance(style==="roof"?30:22);
   assert(victim===a&&!blocked(p.x,p.z),style+" hit");
   assert(predator.freeze(.03)===0,"pause");
   press();advance(10);release();assert(a.spared,"spare");
  }
  restart();for(let i=0;i<180;i++)tick(1/30);ui();renderNight()
});

check("hide",function(){
  restart();
  const a=people[0];
  let count=0;
  for(const c of hides){
   let ok=false;
   for(let i=0;i<32;i++){
   resetCarry();dragging=null;
   const f=i*PI/16;
   const v=plus(c,f,1.85),w=plus(c,f,3.1);
   if(blocked(v.x,v.z)||blocked(w.x,w.z)||!clear(w,v,.33))continue;
   Object.assign(a,w,{dir:f+PI,dead:true,hidden:false,fallTime:-2,messy:false});
   a.model.root.visible=true;Object.assign(p,v,{yaw:f+PI});
   grab();
   for(let j=0;j<70;j++){elapsed+=.033;player(.033)}
   if(!dragging || carry.stage!=="pull")continue;
   keys.KeyW=true;
   for(let j=0;j<10;j++){elapsed+=.033;player(.033);pose(a,.033);connectHands()}
   delete keys.KeyW;
   if(atCrate()!==c)continue;
   grab();for(let j=0;j<(c.kind==="dumpster"?150:78);j++){elapsed+=.033;player(.033);pose(a,.033);swingLids()}
   if(c.held===1&&a.hidden&&!dragging){ok=true;count++;break}
   }
   if(!ok)throw Error("unreachable "+c.kind+" "+c.x+" "+c.z);
  }
  assert.equal(count,54);assert.equal(count,hides.length);
});

check("win",function(){
  for(let job=0;job<5;job++)for(const heat of [0,100])for(const kills of [0,2,4]){
   saveData={job,watch:{heat,leads:[],status:"active"}}; restart();reduced=!kills;
   const count=6-kills/2;
   for(let i=0;i<count;i++){
   const a=people[i],kill=i<kills;
   Object.assign(p,{x:0,z:32,yaw:0,dir:0,low:1});
   Object.assign(a,{x:0,z:30,dir:0,look:0,safe:-1,alert:0,fear:0});
   press(); if(!leap)throw Error("strike");
   for(let t=0;t<14;t++){elapsed+=1/30;player(1/30);bloodTick(1/30)}
   if(!victim)throw Error("grab");
   press();
   for(let j=0;j<150&&victim&&(kill||progress<.59);j++){stick.x=-fight.side;elapsed+=.033;player(.033);bloodTick(.033);stick.x=0}
   release();
   }
   Object.assign(p,home);for(let i=0;i<6&&mode==="play";i++)tick(.033);
   if(mode!=="end"||$("title").textContent!=="Home"||blood<150||killed!==kills)throw Error("win "+blood+" "+killed);
  }
});

check("powers",function(){
  function test(v,name){if(!v)throw Error(name)}
  function pick(s){
   let b=$("choices").children.find(x=>x.textContent.startsWith(s));
   if(!b)throw Error("No option "+s+" in "+$("choices").children.map(x=>x.textContent))
   b.onclick()
  }
  function power(n){let h=hunger;evolution.configure();pick("1 ·");pick(n);pick("Back");ui();$("quick1").onclick();test(mode==="play"&&hunger>h,n);console.log(n,hunger-h)}
  function runTicks(n){for(let k=0;k<n;k++) tick(1/30);ui();camera();renderNight()}
  restart();blood=150;end("Home");test(evolution.bank().blood===150,"bank");evolution.bank().blood+=1000;
  // No amount of blood teaches anything, and nothing works before it's seen.
  evolution.screen();
  for(const path of ["Movement","Body","Shadow","Mind"]){
   pick(path);test($("choices").children.length===1,"nothing to buy in "+path);pick("Back");
  }
  pick("Back");
  restart();predator.toggle();test(!predator.snake,"no snake yet");
  ui();test($("form").hidden&&$("powers").hidden,"no buttons yet");
  {const r=huntPerches.find(r=>!blocked(r.x+r.side*1.3,r.z));Object.assign(p,{x:r.x+r.side*1.3,z:r.z});predator.climb();runTicks(40);test(!predator.high || predator.clinging,"no Jaguar vault yet");}
  for(const n of ["Forget","Wings","Blackout"])evolution.learn(n);
  const saved=evolution.bank().blood;
  evolution.screen();pick("Mind");pick("Practise Pulse");test(evolution.practised("Pulse")&&evolution.bank().blood===saved-40,"practice");pick("Back");pick("Back");
  restart();runTicks(2);test(p.model.growth.length===6,"growth");
  power("Pulse");test(evolution.pulse,"pulse");
  power("Slip");power("Bats");runTicks(10);test(!p.model.root.visible,"bats");
  runTicks(120);test(p.model.root.visible,"return");
  Object.assign(p,{x:3,z:8});power("Blackout");test(lamps.some(o=>o.x===9000),"lamp");
  let a=people[0];Object.assign(a,{x:2,z:7,fear:3,memory:true});power("Calm");power("Forget");
  test(!a.fear&&!a.memory,"memory");
  restart();test(lamps.every(o=>o.x!==9000),"reset");
  evolution.learn("Jaguar");
  Object.assign(p,{x:-6.4,z:12});predator.climb();keys.KeyW=true;runTicks(40);delete keys.KeyW;test(p.jump>3,"scale");predator.climb();runTicks(20);
  let glides=0;
  for(let i=0;i<7;i++){
   for(let j=0;j<7;j++){
   if(i===j)continue;
   restart();const r=huntPerches[i]; Object.assign(p,{x:r.x+r.side*1.3,z:r.z});
   if(blocked(p.x,p.z))continue;
   predator.climb();runTicks(40);p.yaw=angle(p,huntPerches[j]);
   if(!predator.high || !predator.glide())continue;
   glides++;runTicks(120);
   test(!predator.moving && p.jump===4.14,"land");
   predator.climb();runTicks(20);test(!blocked(p.x,p.z)&&!predator.high,"down");
   }
  }
  test(glides>0,"flight")
});

check("shift",function(){
  function test(ok,s){if(!ok)throw Error(s)}
  function pick(i=0){$("choices").children[i].onclick()}
  for(let job=0;job<5;job++){
   saveData={ch:4,job};restart();
   people[0].dead=true; people[2].spared=true; blood=150;
   end("Home");$("play").onclick();
   test(story.ch===4.5 && story.served[0] && !storyActors[0].model.root.visible,"absent");
   test(humanity.record().history.length===2,"record");
   firstTalk(1,()=>story.served[1]=true);pick();pick();
   test(humanity.record().relations["Oren Pike"]==="ally","ally");
   if(streetJob()){room("shift");storyFrame(.04);test(cab?cab.i===2:objectives()[0].length===2,"street");}
   story.served.fill(true);room("bar");afterShift();pick();
   test(story.room==="vigil","funeral");
   storyAct();
   for(let j=0;j<300 && !storyLocked();j++)storyStep(.033);
   test(storyLocked(),"approach");pick();
   if(storyLocked())pick(1);test(mode==="play" && !people.some(a=>a.who.name==="Nell Ashby"),"hunt");
  }
});

check("watch",function(){
  for(let i=0;i<4;i++){
   saveData={watch:{status:"active",leads:[],heat:85},memories:4,town:{night:8,missing:[],spared:[],known:[]}}; restart();
   for(let j=0;j<60;j++)tick(1/30);
   Object.assign(p,{x:0,z:-8.2});tick(.02);if(!cityWatch.snared)throw Error("trap");
   Object.assign(p,{x:48,z:11});cityWatch.clue(p,"blood"); tick(.02);camera();ui();renderNight();
   cityWatch.meet();if(mode!=="interview")throw Error("detective");
   $("choices").children[i].onclick();
   for(let j=0;j<60;j++)tick(1/30);
   end("Home");assert.equal(saveData.watch.status,["active","active","turned","dead"][i]);
  }
});

check("echo",function(){
  const pick=(i=0)=>$("choices").children[i].onclick();
  for(const look of [false,true]){
  saveData={};restart();
    echoes.taste(people[0]);assert(!story);
    echoes.taste(people[1]);
    end("Home");$("play").onclick();story.served.fill(true);afterShift();pick();
    assert(storyLocked());pick();pick();
    end("Home");$("play").onclick();story.served.fill(true);afterShift();pick();
    assert(storyLocked());pick();assert.equal(story.room,"echo");
    let rode=0,loaded=false;
    for(let j=0;j<9000&&story?.room==="echo";j++){
     if(story.echoStep===2&&!loaded){loaded=true;while(storyLocked())pick();saveData=JSON.parse(JSON.stringify(story));launch(4.5,true);assert.equal(story.room,"echo");continue}
     if(storyLocked()){pick();continue}
     storyFrame(1/30);
     if(story.room==="echo"&&current&&!storyLocked()){
      if(current.quiet){rode++;if(look&&rode>90)current.act()}
      else if(!walkTo)storyAct();
     }
    }
    assert.ok(rode>(look?80:300),"the ride "+rode);
    const cash=story.cash;
    while(storyLocked())pick();
    assert.equal(saveData.cash,cash,"paid once");
    assert.equal(mode,"play");assert.equal(saveData.memories,1);assert(city.visible);
    assert(!evolution.knows("Snake")&&!evolution.level(2),"the first teaches nothing");
  }
});
check("Learning by watching",function(){
  // Play whatever memory is on screen until it lets go.
  function relive(o={}){
    const pick=(i=0)=>$("choices").children[Math.min(i,$("choices").children.length-1)].onclick();
    let last=-1,reloaded=-1,quiet=0;
    for(let j=0;j<30000&&story?.room==="echo";j++){
      if(o.reload&&story.echoStep!==reloaded&&!storyLocked()){
        reloaded=story.echoStep;
        saveData=JSON.parse(JSON.stringify(story));launch(4.5,true);
        assert.equal(story.room,"echo");assert.equal(story.echoStep,reloaded);
        continue;
      }
      if(storyLocked()){storyFrame(1/30);pick(o.pick);continue}
      storyFrame(1/30);
      for(const v of [p.x,p.z,p.jump,p.dir,cam.position.x])assert(Number.isFinite(v),"lost at step "+story.echoStep);
      if(story.room==="echo"&&current&&!storyLocked()){
        if(current.quiet){quiet++;if(quiet>(o.wait||20)){quiet=0;current.act()}}
        else if(!walkTo)storyAct();
      }
    }
    assert.notEqual(story?.room,"echo","stuck in "+echoes.count+" at "+story?.echoStep);
  }
  const pick=(i=0)=>$("choices").children[i].onclick();
  const lessons=[["Pulse","Snake"],["Jaguar","Claws"],["Slip","Bound","Bats"],["Calm","Forget"],["Blackout","Wall climb","Wings"]];
  saveData={memories:1,lastMemory:3,town:{night:3,missing:townsfolk.map(a=>a.name),spared:[],known:[]}};restart();
  const mine=p.model, powers=lessons.flat();
  const schedule=[17,19,23,25,30,32,34,37,39,43,45,47];
  for(let night=14;night<=50;night++){
    end("Home");$("play").onclick();story.served.fill(true);afterShift();pick();
    if(night===50)break;
    for(let j=0;story && storyLocked() && j<8 && story.room!=="echo";j++)pick();
    if(story?.room==="echo")relive({reload:night%2===1,pick:night%2});
    while(story && storyLocked()&&story.ch===4.5)pick();
    for(let i=0;i<powers.length;i++)assert.equal(evolution.knows(powers[i]),night>=schedule[i],powers[i]+" on night "+night);
    assert.equal(mode,"play");assert(p.model===mine&&mine.root.visible&&city.visible,"myself again");
    assert(!nearLamps.some(l=>l.x===9000),"lamps back");
  }
  assert.equal(saveData.memories,6);
  assert(storyLocked()&&/tongue/.test($("speaker").textContent),"the invitation");
  // A save from before keeps its powers and sees the new memories.
  saveData={ch:4,recalled:2,lastMemory:1,town:{night:5,missing:[],spared:[],known:[]},evolution:{blood:9,levels:[2,1,0]}};
  assert.equal(echoes.count,1);assert(evolution.knows("Bound")&&!evolution.knows("Snake"));
});

check("Watchers by memory",function(){
  const at=(memories,heat,night=30)=>{saveData={ch:4,memories,watch:{heat,leads:[],status:"active"},town:{night,missing:[],spared:[],known:[]}};restart();return cityWatch.patrols};
  assert.deepEqual([0,1,2,3,4,5,6].map(n=>at(n,0)),[1,1,2,3,4,5,5]);
  assert.equal(at(1,100),1);assert.equal(at(3,100),4);assert.equal(at(6,100),5);
  at(1,100);assert(/Rumours/.test(cityWatch.headline));
  at(3,100);assert(!/Ultraviolet/.test(cityWatch.headline));
  at(4,100);assert(/Ultraviolet/.test(cityWatch.headline));
  // The hunter arrives from out of sight, and rests before coming back.
  for(let i=0;i<20;i++){
    at(1,0);report={x:p.x,z:p.z};deployHunter();
    assert(dist(hunter,p)>13);
    assert(dist(hunter,p)>22 && !clear(hunter,p,.04,1.2),"out of sight");
  }
});
check("Memory streets",function(){
  const pick=(i=0)=>$("choices").children[i].onclick();
  const enter=(memories,echoStep,extra={})=>{
    saveData={ch:4.5,memories,echoStep,room:"echo",met:[],served:[true,true,true,true],trust:[2,2,2,2,2,2],notes:{},town:{night:12,missing:[],spared:[],known:[]},longNight:{scene:20,flags:{},used:{}},...extra};
    launch(4.5,true);
  };
  assert.equal(haze.value.w,0);
  // Tonight's walls don't push the camera about in an old street.
  enter(3,0);for(let i=0;i<20;i++)storyFrame(1/30);
  assert(cam.position.distanceTo(new T.Vector3(p.x,1.5,p.z))>2);
  enter(0,4);storyFrame(1/30);
  // Steering moves the carriage, traffic never stops it, and every door is called at.
  enter(0,4);
  storyFrame(1/30);
  const x=p.x;keys.KeyD=true;for(let i=0;i<20;i++)storyFrame(1/30);keys.KeyD=false;
  assert(p.x>x+.3,"steers");assert.equal(haze.value.w,1);
  let calls=0;
  for(let i=0;i<6000&&story.echoStep<8;i++){
    keys.KeyD=i%200<100;keys.KeyA=!keys.KeyD;
    if(storyLocked()){calls++;pick(calls%2)}else storyFrame(1/30);
    assert(Math.abs(p.x)<=3.51);
  }
  keys.KeyD=keys.KeyA=false;
  assert.equal(story.echoStep,8);assert(calls>=8);
  enter(0,6);storyFrame(1/30);assert(p.z<-90,"picks the drive up where it was");
  // Standing in the lantern light sends me back. Standing behind a crate doesn't.
  for(const [memory,step,stops] of [[2,5,3],[5,1,3]]){
    enter(memory,step);
    const s=witness.step.sneak, home_={x:p.x,z:p.z}, g=s.guards[0].who;
    assert.equal(s.stops.length,stops);
    let sent=0;
    for(let i=0;i<900;i++){
      Object.assign(p,{x:g.x+3*sin(g.dir),z:g.z-3*cos(g.dir)});
      storyStep(1/30);
      if(dist(p,home_)<.01){sent++;break}
    }
    assert(sent,"caught in the open");
    const [cx,cz]=s.covers[0];
    for(let i=0;i<900;i++){Object.assign(p,{x:cx,z:cz+.75,speed:0});storyStep(1/30);assert(dist(p,home_)>.01,"hidden")}
    assert(p.low>s.duck-.05);
    // Progress between stops survives a reload.
    enter(memory,step,{echoPart:{memory,step,stop:1}});
    assert(hypot(p.x-s.stops[0].go[0],p.z-s.stops[0].go[1])<.01);
  }
  enter(1,0);leaveStory();echoes.clearLayer();restart();
  assert.equal(haze.value.w,0);assert.equal(cam.far,110);
});

check("cathedral",function(){
  function step(n){for(let i=0;i<n;i++)tick(.033);camera();ui();renderNight()}
  function pick(s){const b=$("choices").children.find(x=>x.textContent.startsWith(s));if(!b)throw Error("No "+s);b.onclick()}
  const originalWalls=walls.slice();
  for(let endChoice of ["Join","Kill","Break","Escape"]){
   saveData={ch:5,watch:{heat:0,leads:[],status:"active"}};humanity.record().relations.Bea=endChoice==="Escape"?"enemy":"ally";launch(5,true);
   function go(x,z){
     const target={x,z};
     keys.KeyW=true;
     for(let j=0;j<1200 && dist(p,target)>.32;j++){
       p.yaw=angle(p,target);tick(.033);
     }
     delete keys.KeyW;
     assert.ok(dist(p,target)<.4,JSON.stringify([cathedral.phase,p.x,p.z,x,z,suspicion]));
   }
   predator.toggle();
   go(-3,10);step(85);assert.equal(cathedral.phase,1);
   go(3,0);step(85);assert.equal(cathedral.phase,2);
   predator.toggle();
   go(0,17);evolution.quick(0);step(55);assert.equal(cathedral.phase,3);
   predator.toggle();go(-3,11);go(-3,-18);go(0,-20);predator.toggle();evolution.quick(0);step(55);assert.equal(cathedral.phase,4);
   go(3.3,-8.6);predator.climb();step(92);assert.equal(cathedral.phase,5);
   if(endChoice==="Break"){
     evolution.bank().levels=[4,3,3];
     p.yaw=angle(p,cathedral.loft);evolution.quick(0);step(80);
     assert.ok(predator.high && dist(p,cathedral.loft)<.1);
   }else{
     predator.climb();step(22);
     go(-4,-17.4);predator.climb();step(42);
   }
   press();step(32);pick(endChoice);
   if(endChoice!=="Escape")step(185);
   assert.equal(!!saveData.ending,endChoice!=="Escape");
  }
});

check("empire",function(){
  function pick(s){const b=$("choices").children.find(x=>x.textContent.startsWith(s));if(!b)throw Error(s+" / "+$("choices").children.map(x=>x.textContent));b.onclick()}
  saveData={ch:4,ending:"The unbound"};restart();
  const spots=[[-5.6,4],[17.4,4],[27.6,15],[53.6,-18]];
  for(let [x,z] of spots)for(let offset of [-.9,0,.9])assert.ok(!blocked(x,z+offset));
  saveData.empire.cash=200;hunger=5;
  for(let i=0;i<4;i++){
   let a=people[i];p.x=a.x;p.z=a.z;
   empire.manage();pick("Turn");pick(i?"Broker":"Guard");
   const [x,z]=spots[i];Object.assign(p,{x,z});
   empire.manage();pick("Take over");empire.manage();pick("Collect");
  }
  elapsed=59;empire.tick(.02);elapsed=105;empire.tick(.02);
  restart();ui();renderNight();
  assert.equal(saveData.empire.crew.length,4);assert.ok(saveData.empire.owned.every(Boolean));
});

check("Replay isolation and New game",function(){
  saveData={ch:4,job:1,evolution:{blood:220,levels:[1,2,1]},conscience:{score:65},watch:{heat:92},empire:{cash:55}};
  keepTown();saveLook();
  const before=localStorage.getItem(slot),appearance=localStorage.getItem(lookSlot);
  front();assert.equal($("newGame").hidden,false);
  $("newGame").onclick();$("choices").children[0].onclick();
  assert.equal(localStorage.getItem(slot),before);
  let setup=false;
  openCreator=next=>{setup=next===chooseJob};
  $("newGame").onclick();$("choices").children[1].onclick();assert.ok(setup);
  for(let i of [1,2,3,4]){
    chapterSelect();$("choices").children[i].onclick();
    persist();keepTown();look.hair=20;saveLook();
    assert.equal(localStorage.getItem(slot),before);
    assert.equal(localStorage.getItem(lookSlot),appearance);
  }
});

check("Noise and heat recovery",function(){
  saveData={ch:4,watch:{heat:100,leads:[],status:"active"}};
  restart();assert.equal(suspicion,30);
  Object.assign(p,{x:0,z:32,speed:S.walk,low:0,wet:false});
  const observer={x:0,z:30,dir:PI};
  const expected=1-2/(S.hearing*(S.walk/S.run)**.82);
  assert.ok(Math.abs(sense(observer).noise-expected)<1e-8);
  evolution.learn("Snake");predator.toggle();assert.equal(sense(observer).noise,0);
  predator.toggle();predator.impact({snake:false});
  assert.ok(sense(observer).noise>expected);
  elapsed+=.12;assert.ok(Math.abs(sense(observer).noise-expected)<1e-8);
  end("Caught");assert.equal(saveData.watch.heat,94);
  restart();concealed=12;cityWatch.tick(.03);assert.equal(saveData.watch.heat,89);
  Object.assign(people[0],{ally:true,x:p.x,z:p.z});cityWatch.tick(.03);
  assert.equal(saveData.watch.heat,84);
  Object.assign(p,{x:48,z:11});cityWatch.clue(p,"blood");cityWatch.tick(.02);
  cityWatch.meet();$("choices").children[1].onclick();assert.equal(saveData.watch.heat,76);
});

check("Rook warning and concealment",function(){
  restart();Object.assign(p,{x:48,z:9,lit:1});soaked=.8;
  cityWatch.clue({x:48,z:11},"blood");
  function advance(n){for(let j=0;j<n;j++){elapsed+=.025;cityWatch.tick(.025)}}
  advance(80);assert.ok(cityWatch.warning);assert.equal(suspicion,0);
  p.z=16;advance(65);assert.equal(cityWatch.warning,"");
  p.z=9;advance(90);assert.equal(suspicion,0);
  advance(34);assert.equal(suspicion,6);
  p.z=16;advance(64);assert.equal(cityWatch.warning,"");
});

check("Shadow and lamplight",function(){
  launch(4);
  const at=(x,z,low=0)=>lightAt({x,z,low});
  // Under a lamp, halfway between two, and behind the parked car at (-2.7, 5).
  assert(at(4,11)>.8);assert(at(0,1)<lightField.exposed);
  const lamp=lamps.findIndex(l=>l.x<0&&l.y===-5);
  assert(at(-3,-5)>.8);
  // A crate shades a crouched body but not a standing one.
  assert(at(3.4,3.0,1)<at(3.4,3.0,0)+.01);
  const a=people[0];
  function range(lit){
   Object.assign(p,{lit,low:0,speed:0,wet:false});
   for(let d=1;d<20;d+=.1){Object.assign(a,{x:0,z:0,dir:PI,look:0,phone:false});Object.assign(p,{x:0,z:d});if(!sense(a).seen)return d}
  }
  assert(range(1)>range(0)*2,"light must matter");
  const x=lamps[lamp].x;lamps[lamp].set(9000,9000);
  assert(at(-3,-5)<.5);lamps[lamp].set(x,-5);assert(at(-3,-5)>.8);
});

check("Purse, shops and wardrobe",function(){
  nextJob=0;launch(1);
  assert.equal(wallet.cash,40);
  for(const kind in shops)for(const [,items] of shops[kind].sections)for(const o of items){
   assert(o.price>0);
   if(o.key){assert(o.i<lookSizes[o.key],o.key+o.i);assert(!wallet.has(o.key,o.i));assert(itemName(o.key,o.i))}
   else assert(goods[o.id]);
  }
  // Everything that used to be free still is.
  for(const [k,n] of Object.entries({hair:34,hairColor:12,wear:6,extra:9,outfit:10,cloth:10,coat:6}))
   for(let i=0;i<n;i++)assert(wallet.has(k,i));
  story.pet="cat";story.name="Pip";room("walk");
  Object.assign(p,{x:15,z:1});enterShop("thrift");storyFrame(.03);
  assert.equal(story.room,"shop");
  const boots=shops.thrift.sections[1][1][0],coat=shops.thrift.sections[0][1][1];
  openStock("thrift",shops.thrift.sections[1]);
  trying.pick=coat;buy(coat);assert.equal(wallet.cash,40,"too dear");
  look.shoes=boots.i;trying.pick=boots;buy(boots);
  assert.equal(wallet.cash,40-boots.price);
  // Leaving in something unpaid for puts it back.
  look.outfit=coat.i;closeCreator();
  assert.equal(look.shoes,boots.i);assert(look.outfit<10);
  openStock("thrift",shops.thrift.sections[1]);
  buy(boots);assert.equal(look.shoes,0);buy(boots);assert.equal(wallet.cash,40-boots.price,"never pay twice");closeCreator();
  leaveShop();assert.equal(story.room,"walk");
  assert(dist(p,storefronts.thrift.door)<.1);
  for(const s of Object.values(storefronts))assert(!blocked(s.door.x,s.door.z),s.name);
  const saved=JSON.parse(localStorage.getItem(slot));
  assert.equal(saved.cash,40-boots.price);assert.deepEqual(saved.owned.shoes,[boots.i]);
  // Still owned, still worn, after the bite.
  launch(4);assert(wallet.has("shoes",boots.i));assert.equal(look.shoes,boots.i);renderNight();
  // A new game starts with nothing but what is free.
  launch(1);assert(!wallet.has("shoes",boots.i));assert.equal(look.shoes,0);
});

check("Lost leads",function(){
  saveData={ch:4};restart();
  const pick=i=>$("choices").children[i].onclick();
  const shift=()=>{end("Home");$("play").onclick();story.served.fill(true);afterShift();pick(0)};
  shift();pick(1);
  assert.equal(saveData.longNight.scene,13);
  end("Sunrise");restart();assert.equal(saveData.longNight.scene,13);
  shift();pick(1);shift();
  assert.match($("choices").children[0].textContent,/ledger/);
  pick(0);pick(0);pick(1);
  assert.equal(saveData.memories,0);
  assert.equal(saveData.longNight.scene,13);
});

check("Replacement regulars",function(){
 for(let job=0;job<5;job++){
  saveData={ch:4,job};restart();
  for(let n=0;n<5;n++){
   for(const a of people)if(a.who)a.dead=true;
   end("Home");$("play").onclick();
   const seats=humanity.record().seats;
   assert(seats.some(k=>k>=10));
   assert.equal(new Set(seats.filter(k=>k!==null)).size,seats.filter(k=>k!==null).length);
   const i=seats.findIndex(k=>k>=10), k=who(i);
   assert(!town().missing.includes(locals[k].name));
   assert(orderOf(i)&&cutOf(i)&&rideTalk(i));
   serveTalk(i,()=>story.served[i]=true);
   $("choices").children[0].onclick();$("choices").children[0].onclick();
   assert(humanity.record().guests[k].trust>0);
   story.ch=4;story.room="hunt";persist();launch(4,true);
   assert(people.some(a=>a.who.name===locals[k].name));
   assert(!people.some(a=>town().missing.includes(a.who.name)));
  }
 }
});

check("Shift conversations",function(){
 saveData={ch:4};restart();end("Home");$("play").onclick();
 for(const k of [0,1,2,3,10,11,12,13,14,15,16,17,18,19,20,21]){
  let last="";
  for(let j=0;j<12;j++){
   const c=humanity.record(), i=k<4?k:0;
   c.seats[i]=k;
   c.rain=j%2===1;
   story.job=j%5;
   humanity.talk(i,()=>{});
   const line=$("line").textContent;
   assert(line&&line!==last);last=line;
   $("choices").children[0].onclick();$("choices").children[0].onclick();
   town().night++;
  }
  assert.equal(humanity.record().guests[k].visits,12);
 }
});

check("Safe starts",function(){
 saveData={ch:4,watch:{heat:90,leads:[],status:"active"}};
 restart();
 let last=null;
 const seen=new Set();
 for(let i=0;i<36;i++){
   town().night++;
   restart();
   assert.equal(p.dir,p.yaw);
   assert(clear(p,{x:p.x+5*sin(p.dir),z:p.z-5*cos(p.dir)},.51));
   assert(!blocked(p.x,p.z,.55)&&!cityWatch.exposedStart(p));
   assert(people.every(a=>dist(a,p)>=8&&!sense(a).seen));
   if(last)assert(dist(last,p)>=7);
   seen.add(p.x+","+p.z);
   last={x:p.x,z:p.z};
 }
 assert(seen.size>=2);
 p.z+=-cos(p.dir);p.x+=sin(p.dir);
 const moved={x:p.x,z:p.z};
 huntStart.checkpoint(true);
 saveData=JSON.parse(localStorage.getItem(slot));
 launch(4,true);
 assert(dist(moved,p)<.001);
 // A retry begins somewhere else, clear of the last few.
 saveData={ch:4,memories:6};
 const recent=[];
 for(let i=0;i<20;i++){
   restart();
   assert(recent.slice(-3).every(o=>dist(o,p)>=14),"a new spot each try");
   assert(route(p,home).length);
   assert(!roadway(p.x,p.z) && !cityWatch.exposedStart(p));
   recent.push({x:p.x,z:p.z});
 }
});

check("Hunt checkpoint",function(){
 saveData={ch:4,watch:{heat:90,leads:[],status:"active"}};
 $("play").onclick();
 assert(nodes.some(n=>n.x===p.x && n.z===p.z));
 function reload(){
   const {x,z,yaw,dir,jump}=p;
   pause();
   saveData=JSON.parse(localStorage.getItem(slot));
   launch(4,true);
   assert.deepEqual([p.x,p.z,p.yaw,p.dir,p.jump],[x,z,yaw,dir,jump]);
 }
 // Walkers restart their routes, even if I stopped where one starts.
 Object.assign(p,{x:people[0].x,z:people[0].z,yaw:1.09});
 reload();
 assert(people.every(a=>dist(a,p)>=8));
 evolution.learn("Jaguar");
 const r=huntPerches.find(o=>o.side && !blocked(o.x+o.side*1.3,o.z));
 const foot={x:r.x+r.side*1.3,z:r.z};
 Object.assign(p,foot);predator.climb();
 for(let i=0;i<40;i++)predator.traverse(1/30);
 assert(predator.high);
 reload();
 assert(predator.high);
 predator.climb();
 for(let i=0;i<20;i++)predator.traverse(1/30);
 assert(!predator.high && dist(p,foot)<.001);
 end("Sunrise");
 assert(!JSON.parse(localStorage.getItem(slot)).huntStart.position);
});

check("Night lighting",function(){
 const lamp=lamps.find(l=>l.x<0 && l.y===19), under={x:4,z:-16};
 const full=lightField.at(under);
 launch(4);renderNight();
 assert.equal(moonlight.value.x,NIGHT.darkness);
 assert(Math.abs(S.fog+moonlight.value.y-1/NIGHT.fogDistance)<1e-6);
 assert(lightField.at(under)<full);
 let last=lamp.glow.material.opacity,low=last;
 for(let t=.25;t<20;t+=.25){
   lightField.night(true,t);
   const level=lamp.glow.material.opacity;
   assert(level>=.5 && Math.abs(last-level)<.1);
   low=Math.min(low,level);last=level;
 }
 assert(low<.6);
 lightField.dim(lamp,0);lightField.night(true,21);
 assert.equal(lamp.glow.material.opacity,0);
 lightField.dim(lamp,1);
 nextJob=0;launch(1);room("town");renderNight();
 assert.equal(moonlight.value.length(),0);
 assert.equal(lamp.glow.material.opacity,1);
 assert(Math.abs(lightField.at(under)-full)<.00001);
 assert(!saveData.huntStart);
});

check("East quay",function(){
 for(const [stage,count] of [[12,0],[16,1],[22,2],[29,3],[36,4]]){
  saveData={ch:4,longNight:{scene:stage,flags:{},used:{}}};restart();
  assert.equal(eastQuay.open,count);
  for(let i=0;i<4;i++){
    const to={x:65+i*12,z:10};
    assert.equal(route(home,to).length>0,i<count,"route "+stage+" "+i);
    if(i<count)assert.equal(blocked(to.x,to.z),false);
  }
 }
 assert(lightAt({x:98.8,z:4})>.36);
 for(let j=0;j<450;j++){
  tick(1/30);
  for(let i=0;i<people.length;i++)for(let k=0;k<i;k++)
   assert(dist(people[i],people[k])>.62,"walkers "+i+","+k);
 }
 camera();ui();renderNight();
});

check("Doorways",function(){
 saveData={ch:4,memories:6};restart();
 assert(people.every(a=>a.trip.reason && a.trip.door));
 const a=people[0],t=a.trip;
 Object.assign(a,t.door);t.leave=0;journeys.update();
 assert(people.includes(a)&&journeys.label(a).includes("soon"));
 elapsed+=7;journeys.update();assert(!people.includes(a));
 assert.equal(journeys.arrivals[0].who.name,a.who.name);
 for(let i=0;i<12;i++){
  let outside=people.filter(o=>!o.dead);
  if(outside.length>6)outside[0].dead=true;
  journeys.replenish(4);
  assert(people.filter(o=>!o.dead).length>=6);
 }
});

check("Follow home",function(){
 saveData={ch:4};restart();
 const a=people[0];a.trip={door:exits[1],leave:0};
 Object.assign(a,exits[1],{dir:-PI/2,alert:0,fear:0});
 Object.assign(p,{x:a.x+1.6,z:a.z,crouch:false});
 const h=refuge.homes.get(exits[1]);h.roll=.68;
 journeys.update(2);elapsed+=7;journeys.update(.1);elapsed+=18;
 assert(refuge.enter() && refuge.inside);
 assert.equal(people[0].who.name,a.who.name);
 assert(h.open);refuge.leave();
 assert.equal(mode,"play");
});

check("Houses",function(){
 saveData={ch:4};restart();
 const count=walls.length,cast=people;
 const list=[...refuge.homes.values()];
 assert(!list.some(h=>!eastQuay.accessible(h.door)));
 for(const h of list){
   Object.assign(p,h.door);h.roll=.01;h.occupancy=0;
   assert(refuge.enter() && refuge.inside,"door "+h.i);
   assert.equal(people.length,0);
   const t=elapsed;for(let i=0;i<700;i++)tick(.033);
   assert(elapsed>t+21 && refuge.inside);
   ui();camera();renderNight();
   Object.assign(p,{x:-3.5,z:2.6});assert(refuge.enter()&&!h.light);
   Object.assign(p,{x:0,z:4.3});assert(refuge.enter());
   assert(!refuge.inside && walls.length===count && people===cast && city.visible);
 }
 for(const o of cityDoors.filter(o=>o.kind==="shop")){
   Object.assign(p,o.door);assert(!refuge.enter());
 }
 restart();
 const h=[...refuge.homes.values()].find(o=>o.window);
 Object.assign(p,h.door);h.roll=.99;h.occupancy=.48;
 predator.climb();assert(predator.clinging);
 keys.KeyW=true;for(let i=0;i<33;i++)player(.033);delete keys.KeyW;
 const energy=predator.stamina;
 assert(refuge.enter() && refuge.inside && predator.stamina<energy);
 assert.equal(people[0].task,"sleep");
 tick(.033);camera();ui();renderNight();
 assert(refuge.enter() && !refuge.inside && predator.clinging);
 predator.climb();for(let i=0;i<22;i++)player(.033);
 assert(!predator.high);
 assert(refuge.enter() && refuge.lock);refuge.cancel();
 assert(refuge.enter() && refuge.lock);
 const l=refuge.lock;
 for(let j=0;j<2;j++){
   l.position=0;refuge.key("Space",true);tick(.03);
 }
 assert(h.noise===2 && suspicion>0 && hunter);
 while(refuge.lock){
   l.position=l.center;refuge.key("Space",true);
   for(let i=0;i<72 && refuge.lock;i++)tick(1/30);
 }
 assert(refuge.inside && h.open && people[0].check);
 refuge.leave();
 assert(refuge.enter() && refuge.inside);
});

check("Wall stamina",function(){
 saveData={ch:4,evolution:{levels:[0,0,0],blood:140}};launch(4,true);
 assert(evolution.bank().basicClimb && !evolution.knows("Bound") && !evolution.knows("Claws"));
 Object.assign(p,{x:-6.4,z:12});const old=hunger;
 predator.climb();assert(predator.clinging);
 keys.KeyW=true;for(let i=0;i<26;i++)player(.033);delete keys.KeyW;
 assert(p.jump>2 && hunger===old);
 const z=p.z,energy=predator.stamina;
 keys.KeyD=true;for(let i=0;i<10;i++)player(.033);delete keys.KeyD;
 assert(p.z<z && predator.stamina<energy);
 const cost=energy-predator.stamina;
 for(let i=0;i<10;i++)player(.033);
 assert(energy-predator.stamina<cost*1.5);
 predator.replenish(.6);assert.equal(predator.stamina,1);
 predator.replenish(-.83);player(.03);assert(notice.includes("fading"));
 for(let i=0;i<270 && predator.high;i++){elapsed+=.033;player(.033)}
 assert(!predator.high && !blocked(p.x,p.z) && suspicion>0);
 player(.033);assert(predator.stamina>0);
 saveData={ch:4,evolution:{levels:[3,0,0],blood:12}};launch(4,true);
 assert(evolution.knows("Wall climb") && evolution.bank().basicClimb);
});

check("Indoor pursuit",function(){
 saveData={ch:4};restart();
 const h=refuge.homes.get(exits[1]);h.roll=.12;h.occupancy=.9;
 Object.assign(p,h.door);refuge.enter();
 const a=people[0];Object.assign(a,{x:0,z:2,dir:PI,rest:30,check:null});
 p.low=0;p.crouch=false;
 for(let i=0;i<90;i++)tick(.033);
 assert(h.alarm && hunter && suspicion>=25 && a.cried);
 Object.assign(p,{x:0,z:3.35});
 for(let i=0;i<480 && mode==="play";i++)tick(.033);
 assert.equal(mode,"end");assert(!refuge.inside);
});

check("Grey arrival",function(){
 saveData={ch:5,memories:6};launch(5,true);
 for(let i=0;i<185;i++){tick(1/30);if(i%15===0){camera();renderNight();assert(Number.isFinite(cam.position.y))}}
 assert(!nave.opening && cathedral.phase===0);
 cathedral.clearRoom();assert(city.visible);
});

check("First use effects",function(){
 saveData={ch:4,memories:6};restart();
 for(const name of ["Snake","Jaguar","Claws","Bound","Wall climb","Wings","Pulse","Slip","Bats","Calm","Forget","Blackout"]){
  firstUse.start(name);
  assert(firstUse.tip().startsWith(name));
  elapsed+=.45;camera();renderNight();
  elapsed+=4;firstUse.start(name);
  assert(!firstUse.tip(),"only once in a hunt save");
  assert(saveData.evolution.firstUse[name]);
 }
});

check("Hunt starts across work",function(){
 saveData={ch:4};restart();
 for(let n=0;n<6;n++){
  const before={x:p.x,z:p.z};
  end("Home");$("play").onclick();
  story.leftAt=town().night;humanity.finish();
  assert(dist(before,p)>=7);
 }
});

check("Street discovery",function(){
 saveData={ch:4,memories:2,longNight:{scene:22,flags:{},used:{}}};
 restart();Object.assign(p,storefronts.tailor.door,{crouch:true});longNight.explore();
 assert(saveData.longNight.discovery.includes("Marlow"));
 end("Home");$("play").onclick();story.served.fill(true);afterShift();
 const pick=()=>$("choices").children[0].onclick();
 pick();pick();pick();
 assert.equal(story.room,"echo");assert.equal(echoes.count,2);
});

check("Grip, contact and escape",function(){
  saveData={ch:4};restart();
  function begin(a,clean){
    Object.assign(p,{x:0,z:32,dir:0,yaw:0});
    Object.assign(a,{x:0,z:31.47,dir:0,alert:0,fear:0,safe:-1});
    strike({a,clean,seen:false});
    press();
  }
  function step(){
    elapsed+=1/60;
    player(1/60);
    if(victim){
      pose(victim,1/60);
      const mouth=p.model.head.localToWorld(new T.Vector3(0,.056,-.138));
      assert(mouth.distanceTo(bitePoint)<.0001);
    }
  }
  begin(people[0],true);
  assert(grip===3 && [1,2].includes(fight.remaining));
  for(let j=0;j<40 && !fight.side;j++)step();
  assert(fight.side && fight.lead>=.49);
  const key=fight.side>0?"KeyA":"KeyD";
  keys[key]=true;
  for(let j=0;j<50 && fight.side;j++)step();
  delete keys[key];
  assert(fight.boost>0 && grip===3);
  release();assert(people[0].spared && blood>0);
  const prey=people[1],before=blood;
  begin(prey,false);
  for(let i=0;i<90 && grip===2;i++){stick.x=fight.side;step()}
  assert(grip===1 && predator.loud);
  stick.x=0;
  for(let i=0;i<160 && victim;i++)step();
  assert(!victim && !prey.cried && prey.fear>0 && !prey.spared && blood===before);
  begin(people[3],false);
  fight.seen=true;
  for(let i=0;i<180 && victim;i++)step();
  assert(people[3].cried && people[3].fear>0);
  evolution.learn("Claws");begin(people[2],false);
  assert.equal(grip,3);
  for(let i=0;i<280 && victim;i++){stick.x=-fight.side;step()}
  assert(people[2].dead && blood===before+42);
});

check("Quick slots and old hunt saves",function(){
  saveData={ch:4,job:1,evolution:{blood:31,levels:[0,1,1]}};
  launch(4,true);ui();
  assert.equal(evolution.bank().blood,31);
  assert.deepEqual(evolution.bank().quick,["Slip","Pulse"]);
  evolution.learn("Bats");ui();
  assert.equal(evolution.bank().quick[2],"Bats");
  const h=hunger;
  onkeydown({target:{},code:"Digit2"});
  assert(evolution.pulse && mode==="play" && hunger===h+3);
  hunger=99;$("quick3").onclick();assert.equal(hunger,99);assert.equal(notice,"Too hungry");
  pause();$("loadout").onclick();
  $("choices").children[0].onclick();
  $("choices").children.find(b=>b.textContent.startsWith("Pulse")).onclick();
  saveData=JSON.parse(localStorage.getItem(slot));
  assert.deepEqual(saveData.evolution.quick,["Pulse","Slip","Bats"]);
});

check("Ambush cover",function(){
  saveData={ch:4};restart();
  Object.assign(p,hedges[0],{low:1,speed:0,crouch:true,lit:1});
  p.cover=findCover();assert.equal(p.cover,"Bush");
  const a=people[0];
  for(const other of people.slice(1))other.safe=5;
  Object.assign(a,{x:p.x,z:p.z+2,dir:0,look:0,phone:false,alert:0,fear:0,safe:-1});
  p.yaw=PI;
  assert(!sense(a).seen);
  assert(choose()?.clean);
  a.sawUntil=elapsed+2;assert(sense(a).seen);
  a.sawUntil=0;a.z=p.z+1;assert(sense(a).seen);
  const car=cars[0];
  Object.assign(p,{x:car.x+1.32,z:car.z-1.6});
  assert.equal(findCover(),car);
});

check("Hunt interruptions",function(){
 for(const house of [false,true])for(const reason of ["Sunrise","Starved"]){
   saveData={ch:4};restart();
   if(house){
     const h=refuge.homes.get(exits[0]);h.open=true;
     Object.assign(p,h.door);refuge.enter();
   }else{
     Object.assign(p,{x:-6.4,z:12});predator.climb();player(.033);
   }
   const t=elapsed,height=p.jump;
   pause();assert.equal(mode,"pause");frame(100);assert.equal(elapsed,t);
   start();innerWidth=390;innerHeight=844;pausePortrait();assert.equal(mode,"pause");
   innerWidth=844;innerHeight=390;start();assert.equal(p.jump,height);
   assert(house?refuge.inside:predator.clinging);
   if(reason==="Sunrise")elapsed=S.night-.01;else hunger=100;
   tick(.033);assert.equal(mode,"end");assert.equal($("title").textContent,reason);
   assert(!refuge.inside && city.visible);
 }
});

check("Wall strike and indoor fight",function(){
 saveData={ch:4};restart();
 Object.assign(p,{x:-6.4,z:12});predator.climb();
 keys.KeyW=true;for(let j=0;j<35;j++){elapsed+=.033;player(.033)}delete keys.KeyW;
 elapsed+=1;
 for(const a of people)a.safe=10;
 const a=people[0];
 Object.assign(a,{x:-4.4,z:12,dir:PI/2,safe:-1,alert:0,fear:0});
 press();assert(leap && leap.height>2 && leap.clean);
 for(let i=0;i<30 && !victim;i++){elapsed+=.033;player(.033)}
 assert(victim===a && !predator.high && !p.jump);
 press();progress=.55;const s=predator.stamina;release();
 assert(predator.stamina>s && a.spared);
 for(const kill of [true,false]){
   restart();const h=refuge.homes.get(exits[0]);h.open=true;h.occupancy=.9;
   Object.assign(p,h.door);refuge.enter();
   const resident=people[0];Object.assign(resident,{x:0,z:2.3,dir:0,rest:30});
   press();assert(leap);
   for(let i=0;i<30 && !victim;i++)tick(.033);
   assert(victim===resident);press();
   for(let i=0;i<160 && victim && (kill || progress<.54);i++){
     stick.x=-fight.side;tick(.033);camera();ui();renderNight();
   }
   release();assert(kill?resident.dead:resident.spared);
   refuge.leave();assert(refuge.results.length===1);
   if(kill){elapsed+=60;refuge.outside();assert(h.discovered && hunter)}
   assert(refuge.enter());assert(kill?people[0].dead:people[0].spared);
   refuge.leave();
 }
});

check("Open districts and lock grades",function(){
 saveData={ch:4,memories:6};restart();
 const doors=[...refuge.homes.values()];
 assert.equal(doors.length,exits.length+1);
 for(const h of doors){
   assert(!blocked(h.door.x,h.door.z),"blocked door "+h.i);
   Object.assign(p,h.door);h.roll=.99;
   assert(refuge.enter() && refuge.lock);
   refuge.cancel();h.window=true;
   predator.climb();assert(predator.clinging,"wall "+h.i);
   predator.detach();
 }
 for(const h of doors.slice(0,3)){
   Object.assign(p,h.door);
   assert(refuge.enter() && refuge.lock);
   assert.equal(refuge.lock.left,1+h.difficulty);
   const t=elapsed;
   for(let j=0;j<300 && refuge.lock;j++){
     refuge.lock.position=refuge.lock.center;
     refuge.key("Space",true);
     tick(1/30);
   }
   assert(refuge.inside && elapsed-t>=4.6 && elapsed-t<10);
   refuge.leave();
 }
});

check("Climbing upgrades and roof",function(){
 saveData={ch:4,evolution:{levels:[0,0,0],blood:120}};restart();
 const pick=name=>$("choices").children.find(x=>x.textContent===name).onclick();
 evolution.screen();pick("Climbing");pick("Endurance");pick("Quiet hands");pick("Back");pick("Back");
 assert.equal(evolution.bank().blood,0);
 assert(evolution.practised("Endurance") && evolution.practised("Quiet hands"));
 const h=refuge.homes.get(exits[1]);Object.assign(p,h.door);
 predator.climb();keys.KeyW=true;
 for(let i=0;i<460 && predator.clinging;i++){
   elapsed+=1/30;player(1/30);assert(!predator.loud);
 }
 delete keys.KeyW;
 for(let i=0;i<20;i++)player(1/30);
 assert(predator.high && !predator.clinging && !predator.moving);
 predator.climb();
 for(let i=0;i<110;i++)player(1/30);
 assert(!predator.high && !blocked(p.x,p.z));
});

check("rotas",function(){
  const {pick,step,task}=shiftHands();
  for(let k=0;k<5;k++){
    nextJob=k;launch(1);
    let previous="";
    for(let day=1;day<=4;day++){
      if(day<=2){
        story.day=day;story.served=[];room("bar");
        if(day===1){
          saveData=JSON.parse(JSON.stringify(story));
          delete saveData.rota;delete saveData.choreBook;
          saveData.served=[true,true,false,false];
          launch(1,true);
          assert.deepEqual(story.served,[true,true,false,false]);
        }
      }else{
        town().night=day-2;
        humanity.begin();
      }
      const stops=story.rota.stops, signature=stops.map(o=>o.id).sort().join("/");
      assert(stops.length===1||stops.length===2);
      assert.notEqual(previous,signature);previous=signature;
      const before=wallet.cash;
      let paid=false;
      for(let j=0;j<20&&!paid;j++){
        const goal=objectives()[0][0];
        if(story.room==="bar"&&goal.action==="Start"){
          goal.act();assert(!storyLocked()&&bench.chore&&bench.first);
          const cash=story.chorePay||0;
          step(1500);assert(bench,"no clock on a first try");
          coach.parts.skip.onclick();assert(bench.over===undefined,"asks before skipping");
          coach.parts.skip.onclick();assert.equal(story.chorePay||0,cash);
          step(60);assert(!bench);
        }else if(story.room==="bar"&&goal.label==="Home"){
          assert(shiftDone()&&stops.every(s=>s.done));
          assert.equal(story.chorePay,0);
          const wage=wages[k]+(story.tips||0);
          goal.act();assert.equal(wallet.cash,before+wage);
          paid=true;pick();
        }else if(story.room==="bar"&&streetJob())goal.act();
        else if(shiftDone()){
          if(cab){Object.assign(cab,cabTarget());step(19)}
          else goal.act();
        }else{
          const i=[0,1,2,3].find(i=>!story.served[i]);
          if(cab){
            for(let r=0;r<2;r++){Object.assign(cab,cabTarget(),{v:0});step(18)}
          }else{
            goal.act();if(bench)task(k,i);
          }
          for(let t=0;t<6&&storyLocked();t++)pick();
          assert(story.served[i],"customer "+i+" job "+k);
        }
      }
      assert(paid,"job "+k+" day "+day);
      if(mode==="story")dismiss();
    }
  }
});

check("hands-on chores",function(){
  const jobOf={glasses:0,barrel:0,tables:0,seat:1,fuel:1,tyre:1,letters:2,stamp:2,dog:2,camera:4,fuse:4,noise:4};
  const times=[];
  for(const id of "mop stock edge crates ice glasses barrel tables seat fuel tyre letters stamp dog camera fuse noise".split(" ")){
    nextJob=jobOf[id]??3;launch(1);room("bar");dismissAll();
    // Every arrangement, on a phone and a tablet, by following the words alone.
    [[844,390],[1024,768],[667,375]].forEach(([w,h],n)=>{
      const stop={id,at:0,seed:42307+n*977};
      story.rota.stops=[stop];story.chorePay=0;
      if(!n)delete story.choreBook.learned[id];
      const [goals]=objectives();assert.equal(goals[0].action,"Start");
      goals[0].act();assert(bench&&!storyLocked(),"straight to work");
      assert.equal(bench.first,!n);assert.equal(bench.clock,0);
      const b=bench,{seconds}=obey(w,h);
      assert(stop.done&&story.choreBook.learned[id],id);
      assert.equal(story.chorePay,3,id+" clean run pays in full");
      assert(n?b.clock<75:b.clock===0,id+" clock "+b.clock);
      times.push([id,seconds]);
      assert(b.over>0,"shows Done!");
      for(let i=0;i<70;i++)storyStep(1/30);
      assert(!bench,"back on shift");
      if(id==="edge")assert.equal(story.rota.sharp,2);
    });
  }
  for(const [id,s] of times)assert(s<45,id+" takes "+s.toFixed(0)+" s");
  if(process.env.TIMES)console.log(times.map(([a,b])=>a+" "+b.toFixed(0)).join(", "));
});

check("Orders by instruction",function(){
  // The four hands-on orders, for all four regulars, step by step.
  for(const [job,key,work] of [[0,"bar",workBar],[3,"butcher",workButcher],[2,"mail",workMail],[4,"lock",workLock]]){
    nextJob=job;launch(1);room("bar");dismissAll();
    if(streetJob()){room("shift");dismissAll()}
    for(let i=0;i<4;i++){
      let served=0;
      work(i,()=>served++);
      assert(bench.steps().length>1&&bench.steps().every(r=>r.text),"steps listed");
      assert.equal(bench.steps().filter(r=>r.done).length,0);
      const slips=story.slips||0,{seconds}=obey(i%2?1024:844,i%2?768:390);
      assert.equal(served,1,key+" "+i);assert.equal(story.slips||0,slips,"no slips by following the words");
      assert(seconds<45,key+" "+seconds);
      assert(story.choreBook.learned[key]);
    }
  }
});

check("Chore clock, skip and slips",function(){
  nextJob=3;launch(1);room("bar");dismissAll();
  const {step}=shiftHands();
  const start=(id,known,seed=878)=>{
    story.choreBook.learned=known?{[id]:true}:{};story.chorePay=0;
    story.rota.stops=[{id,at:0,seed}];objectives()[0][0].act();return bench;
  };
  // The clock waits for the first right move, then allows 75 seconds.
  let b=start("crates",true);
  step(1200);assert.equal(b.clock,0);assert.equal(bench,b);
  storyFrame(.01);assert.equal($("time").textContent,"75s");
  b.guide().from.tap();step(30);assert(b.clock>.9&&b.clock<1.2);
  storyFrame(.01);assert.equal($("time").textContent,"74s");
  step(75*30+90);assert(!bench);assert.equal(story.chorePay,-1);
  // Skipping costs the same pound, once, and nothing on a first try.
  for(const [known,cost] of [[true,-1],[false,0]]){
    b=start("mop",known);step(5);
    coach.parts.skip.onclick();assert.equal(b.over,undefined);
    step(4);coach.parts.skip.onclick();coach.parts.skip.onclick();
    assert.equal(story.chorePay,cost);assert(story.rota.stops[0].done);
    assert(!story.choreBook.learned.mop===!known);
    step(60);assert(!bench);assert.equal(story.chorePay,cost);
  }
  // A mistake says what is wrong at once, then the instruction returns.
  b=start("crates",false);step(3);storyFrame(.03);
  const said=()=>coach.parts.words.textContent, right=b.guide().from;
  assert.equal(said(),b.guide().say);
  b.items.find(o=>o.tap&&o!==right).tap();storyFrame(.03);
  assert(/^(Look again|Count again|Look closer)/.test(said()),said());
  for(let i=0;i<90;i++)storyFrame(1/30);
  assert.equal(said(),b.guide().say);
  // The hand shows at first, stops once it is understood, and comes back when stuck.
  assert(coach.teaching,"hand on a first try");
  while(bench&&b.over===undefined&&b.guide().done<4){b.guide().from.tap();storyFrame(1/30)}
  for(let i=0;i<20;i++)storyFrame(1/30);
  const seen=coach.teaching;
  for(let i=0;i<150;i++)storyFrame(1/30);
  assert(coach.teaching,"hand returns after a pause");
  closeBench();
  b=start("crates",true);for(let i=0;i<60;i++)storyFrame(1/30);
  assert(!coach.teaching,"no hand for a chore you know");
  assert(!/Tap/.test(said()),"you judge for yourself: "+said());
  coach.parts.ask.onclick();for(let i=0;i<12;i++)storyFrame(1/30);
  assert(coach.teaching&&/Tap/.test(said()),"the question mark shows the answer");
  // Pausing stops everything.
  b.guide().from.tap();storyFrame(1/30);const t=b.clock;
  pause();for(let i=0;i<60;i++)storyFrame(1/30);assert.equal(b.clock,t);
});

check("Shift list",function(){
  for(let job=0;job<5;job++){
    nextJob=job;launch(1);room("bar");dismissAll();
    const {pick,step,task}=shiftHands();
    story.rota.stops=[{id:["glasses","seat","letters","mop","camera"][job],at:0,seed:5}];
    let last=-1,guard=0;
    const read=()=>{
      storyFrame(.25);const l=coach.list;assert(l,"list for job "+job);
      const n=l.rows.filter(r=>r.done).length,next=l.rows.findIndex(r=>!r.done);
      assert(n>=last,"ticks never vanish");last=n;
      assert.equal(n,next,"done first, in order: "+l.rows.map(r=>(r.done?"x":"-")+r.text));
      return l.rows[next].text;
    };
    assert.equal(coach.list.rows.length,6+(streetJob()?2:0));
    assert(!/Clock out/.test(read()));
    objectives()[0][0].act();step(3);coach.parts.skip.onclick();coach.parts.skip.onclick();step(60);
    const second=read();
    assert(streetJob()?/^Get/.test(second):/^(Serve|Cut)/.test(second),second);
    while(coach.list&&read()!=="Clock out"&&guard++<16){
      if(story.room==="bar"){objectives()[0][0].act();if(bench)task(job,[0,1,2,3].find(i=>!story.served[i]))}
      else if(shiftDone()){if(cab){Object.assign(cab,cabTarget());step(19)}else objectives()[0][0].act()}
      else{
        const i=[0,1,2,3].find(i=>!story.served[i]);
        if(cab)for(let r=0;r<2;r++){Object.assign(cab,cabTarget(),{v:0});step(18)}
        else{objectives()[0][0].act();if(bench)task(job,i)}
      }
      for(let t=0;t<6&&storyLocked();t++)pick();
    }
    assert.equal(read(),"Clock out");
  }
});

check("Chore markers and touch",function(){
  nextJob=3;launch(1);room("bar");
  const {step}=shiftHands();
  story.rota.stops=[{id:"stock",at:0,seed:878}];
  const station=objectives()[0][0];
  p.x=-4;p.z=3;
  current=station;storyAct();step(230);
  assert(bench&&dist(p,station)<station.r);
  for(const [width,height] of [[667,375],[844,390],[1024,768]]){
    renderer.domElement.getBoundingClientRect=()=>({left:0,top:0,width,height});
    closeBench();cam.aspect=width/height;story.rota.stops[0].done=false;station.act();
    benchCamera();benchStep(.033);
    const event=(x,y,z)=>{
      const v=benchGroup.localToWorld(new T.Vector3(x,y,z)).project(cam);
      assert(Math.abs(v.x)<1&&Math.abs(v.y)<1);
      return {pointerId:1,clientX:(v.x+1)*width/2,clientY:(1-v.y)*height/2};
    };
    for(const it of bench.items){
      const a=event(it.x-it.r,it.y,it.lift),b=event(it.x+it.r,it.y,it.lift);
      assert(b.clientX-a.clientX>=44,"a thumb fits");
      benchDown(event(it.x,it.y,it.lift));
      assert.equal(bench.held?.it===it,true,"touch selects the right parcel");
      bench.held=null;
    }
    const c=bench.items.find(it=>it.age>1),count=bench.items.length;
    benchDown(event(c.x,c.y,c.lift));
    benchMove(event((c.bin-1)*.91,.14,0));step(10);benchUp();
    assert.equal(bench.items.length,count-1);
  }
  closeBench();story.chorePay=0;
  story.rota.stops=[{id:"crates",at:0,seed:48}];
  objectives()[0][0].act();obey();
  assert.equal(story.chorePay,3);
  // Pay is saved before the card has gone, so leaving then costs nothing.
  saveData=JSON.parse(JSON.stringify(story));launch(1,true);
  assert.equal(chores.goal(),undefined);
  assert.equal(story.chorePay,3);
  assert(story.choreBook.learned.crates);
});

check("Pet shop and suppers",function(){
  for(const [pet,right,wrong] of [["cat","catfood","dogfood"],["dog","dogfood","catfood"]]){
    launch(1);dismissAll();
    Object.assign(story,{pet,name:"Biscuit",goods:{},fed:false});
    const press=text=>{
      const find=el=>el.children?.flatMap?.(c=>[c,...find(c)])||[];
      const b=find($("lookList")).find(b=>"onclick" in b&&(String(b.textContent).startsWith(text)||b.children?.some(c=>c.textContent===text)));
      assert(b,"button "+text);b.onclick();
    };
    // Nothing in the cupboard: the shop is offered from the far end of town.
    room("town");Object.assign(p,{x:50,z:-10});
    assert(daily.townGoals()[0].some(o=>o.label==="Pet shop"),"pointed to the shop");
    assert(atlas.marks().some(m=>m.name==="Pet shop"&&m.kind==="paw"),"on the map from the start");
    const o=storefronts.pets;
    assert(!blocked(o.door.x,o.door.z,.33),"door is clear");
    assert(route({x:0,z:0},o.door).length,"door can be walked to");
    Object.assign(p,o.door);markerUI();assert.equal(current.label,"Pet shop");assert.equal(current.action,"Enter");
    current=daily.townGoals()[0].find(g=>g.label==="Pet shop");Object.assign(p,o.door);current.act();
    assert.equal(story.room,"shop");assert.equal(story.shop,"pets");
    storyFrame(.05);
    const [goals]=shopGoals();
    assert(goals.some(g=>g.label==="Hettie")&&goals.some(g=>g.action==="Leave"));
    goals[0].act();
    assert.deepEqual(trying.section[1].map(x=>goods[x.id].name),["Cat food","Dog food"]);
    const cash=wallet.cash;
    press(goods[wrong].name);press("Buy");
    assert.equal(wallet.cash,cash,"warned before paying");assert(!wallet.count(wrong));
    press("Put it back");assert.equal(trying.pick,null);
    press(goods[wrong].name);press("Buy");press("Buy it anyway");
    assert.equal(wallet.cash,cash-5);assert.equal(wallet.petFood(),null,"wrong food feeds nobody");
    press(goods[right].name);press("Buy");
    assert.equal(wallet.cash,cash-10);assert.equal(wallet.petFood(),right);
    closeCreator();shopGoals()[0].at(-1).act();
    assert.equal(story.room,"town");assert(dist(p,o.door)<.1);
    // Home, and into the bowl.
    room("flat");
    const bowl=()=>daily.flatGoals()[0].find(g=>g.label==="Bowl");
    bowl().act();
    assert(story.fed);assert(!wallet.count(right));assert.equal(wallet.count(wrong),1);
    for(let i=0;i<120;i++)storyFrame(1/30);
    story.fed=false;
    assert.equal(bowl().action,"Wrong food");bowl().act();assert(!story.fed);
    // An old save with a tin of pilchards in it.
    story.goods={kibble:1};saveData=JSON.parse(JSON.stringify(story));launch(1,true);
    bowl().act();assert(story.fed&&!wallet.count("kibble"));
    saveData=JSON.parse(JSON.stringify({...story,room:"shop",shop:"pets",position:null}));
    launch(1,true);assert.equal(story.room,"shop");storyFrame(.05);
  }
  // The first hunger feeds from the same bag.
  launch(3.5);dismissAll();
  Object.assign(story,{pet:"dog",name:"Pip",room:"flat",phase:"wake",fed:false,goods:{dogfood:1}});
  firstHunger.adopt();setupRoom();
  objectives()[0].find(o=>o.label==="Bowl").act();
  assert(story.fed&&!wallet.count("dogfood"),"fed on a hungry night");
  function dismissAll(){for(let k=0;k<9&&storyLocked();k++)$("choices").children[0].onclick()}
});

check("Coil, perch and dumpster",function(){
 const go=n=>{for(let i=0;i<n;i++){elapsed+=1/30;player(1/30);camera()}ui()};
 evolution.learn("Snake");evolution.learn("Jaguar");
 // A coil takes about a second of stillness, outlives a look round, and goes when you walk.
 let a;const fresh=()=>{restart();a=people[0];for(const b of people)if(b!==a)b.x=300};
 fresh();
 Object.assign(p,S.spawn,{x:-.6});predator.toggle();
 Object.assign(p,{x:-.6,z:33,yaw:0,dir:0});Object.assign(a,{x:.3,z:29.6,dir:0,look:0,safe:-3,alert:0,fear:0});
 go(6);assert.equal(pounceRange(),1.65);assert(!predator.coiled);
 press();assert(!leap,"out of reach until coiled");
 go(30);assert(predator.coiled);assert.equal(pounceRange(),4);
 p.yaw+=.7;go(10);p.yaw-=.7;go(10);assert(predator.coiled,"looking round keeps the coil");
 go(90);assert(!leap&&!victim,"never strikes by itself");
 assert.equal($("action").textContent,"Lunge");assert(target.a===a);
 keys.KeyS=true;go(3);delete keys.KeyS;assert(!predator.coiled&&!leap);
 go(40);press();assert(leap&&leap.coiled);
 let x=p.x,z=p.z,most=0;
 for(let i=0;i<14;i++){go(1);most=Math.max(most,hypot(p.x-x,p.z-z));x=p.x;z=p.z}
 assert(victim===a);assert(most<1.1,"lunges, doesn't jump there "+most);
 // Up high: wait, look, and choose between jumping and climbing down.
 fresh();
 const c=huntPerches.find(o=>o.x===-5&&o.z===-11);
 Object.assign(p,{x:c.x+1.6,z:c.z,yaw:PI/2,dir:PI/2});
 Object.assign(a,{x:-1.6,z:-11.5,dir:PI/2,look:0,safe:-3,alert:0,fear:0,dead:false,spared:false});
 predator.climb();go(28);assert(predator.high);
 go(40);assert.equal(predator.tension,1);assert.equal(pounceRange(),6);
 assert.equal($("action").textContent,"Jump down on them");assert.equal($("climb").textContent,"Climb down");
 const to={...predator.land(a)};assert(!blocked(to.x,to.z,.3));
 go(60);assert(predator.high&&!leap,"waits for you");
 predator.climb();go(20);assert(!predator.high&&!leap&&!victim&&!blocked(p.x,p.z));
 predator.climb();go(70);press();assert(leap);
 for(let i=0,h=p.jump;i<30&&!victim;i++){go(1);assert(!blocked(p.x,p.z,.05,p.jump+.05),"clear of the crate");assert(Math.abs(p.jump-h)<.6);h=p.jump}
 assert(victim===a&&dist(p,to)<.4&&!blocked(p.x,p.z));
 // Somebody behind a parked car can't be reached, so nothing is offered.
 fresh();
 const r=huntPerches[0];
 Object.assign(p,{x:r.x+1.7,z:r.z});predator.climb();go(70);
 Object.assign(a,{x:-2.7,z:5,safe:-3,dead:false,spared:false});p.yaw=PI/2;go(1);
 assert(!target);press();assert(!leap&&!p.crouch);
 // The dumpster: about five seconds, nothing jumps, and the body ends up inside.
 for(const c of hides.filter(o=>o.kind==="dumpster")){
  let done=false;
  for(let i=0;i<16&&!done;i++){
   fresh();resetCarry();dragging=null;
   const f=i*PI/8,v=plus(c,f,1.85),w=plus(c,f,3.1);
   if(blocked(v.x,v.z)||blocked(w.x,w.z)||!clear(w,v,.33))continue;
   Object.assign(a,w,{dir:f+PI,dead:true,spared:false,hidden:false,fallTime:-2,messy:false});
   Object.assign(p,v,{yaw:f+PI});grab();go(70);
   if(carry?.stage!=="pull"||atCrate()!==c)continue;
   grab();let n=0,lid=0,last=null,step=0,up=0;
   while(dragging&&n++<200){
    go(1);pose(a,1/30);connectHands();swingLids();lid=Math.max(lid,c.open);
    if(a.hidden)continue;
    const h=a.model.root.position.y+a.model.body.position.y+.85*a.model.body.scale.y;up=Math.max(up,h);
    if(last)step=Math.max(step,hypot(a.x-last.x,a.z-last.z,h-last.h));
    last={x:a.x,z:a.z,h};
   }
   assert(n>125&&n<160,"length "+n);assert(lid>.99&&c.open===0);assert(step<.3,"body jumps "+step);
   assert(up>1.35);assert(a.hidden&&c.held===1);assert(!blocked(p.x,p.z,.25));done=true;
  }
  assert(done,"dumpster "+c.x);
 }
});

check("Six takedowns and responsive releases",function(){
  saveData={ch:4,conscience:{score:90,relations:{},history:[],services:[],strain:0}};restart();
  const configs=[
    ["rear",{clean:true}, {x:0,z:32},{x:0,z:31.38}],
    ["snake",{clean:true,snake:true}, {x:0,z:32},{x:0,z:31.38}],
    ["roof",{clean:true,height:4}, {x:0,z:32},{x:0,z:31.38}],
    ["front",{clean:false}, {x:0,z:32},{x:0,z:31.38}],
    ["cover",{clean:true,cover:"Bush",x:0,z:33}, {x:0,z:32},{x:0,z:31.38}],
  ];
  // Find a real reachable brick face from the existing street collision grid.
  let wallCase;
  for(const b of walls){
    if(b.h<2)continue;
    const a={x:b.x+b.w+.45,z:b.z},h={x:a.x+.62,z:a.z};
    if(!blocked(a.x,a.z)&&!blocked(h.x,h.z)&&clear(h,a,.31)){
      Object.assign(p,h,{dir:-PI/2});
      if(takedowns.plan({a,clean:false}).kind==="wall"){wallCase=["wall",{clean:false},h,a];break;}
    }
  }
  assert(wallCase);configs.push(wallCase);
  for(const [kind,meta,h,q] of configs){
    restart();reduced=true;
    const a=people[configs.findIndex(c=>c[0]===kind)%people.length];Object.assign(p,h,{dir:angle(h,q),yaw:angle(h,q)});
    Object.assign(a,q,{dir:p.dir,safe:-1,fear:0,alert:0});
    strike({a,seen:false,...meta});
    assert.equal(fight.takedown.kind,kind);
    assert(stains.children.at(-1).scale.x<=.31,"reduced blood");
    press();
    for(let i=0;i<18;i++){
      elapsed+=1/30;stick.x=-fight.side;player(1/30);pose(a,1/30);
      assert(!blocked(p.x,p.z,.30)&&!blocked(a.x,a.z,.30),kind+" capsules");
      assert(p.model.head.localToWorld(new T.Vector3(0,.056,-.138)).distanceTo(bitePoint)<.0001,kind+" bite");
    }
    assert(p.model.head.position.distanceTo(new T.Vector3(0,.725,0))<.37,kind+" neck reach");
    assert(progress>0,"no choreography wait");
    assert.equal(!!victim,true);
    if(kind==="roof")assert(a.model.spine.rotation.x>1.2&&p.model.body.position.y<-.35);
    if(kind==="wall")assert(grip>=3-.5&&Math.abs(delta(a.dir,p.dir))>2.9);
    if(kind==="cover")assert(p.cover==="Bush");
    for(const [width,height] of [[844,390],[1180,820]]){
      cam.aspect=width/height;
      for(let j=0;j<35;j++){elapsed+=1/30;camera()}
      renderNight();
      for(const rig of [p.model,a.model]){
        const position=rig.spine.getWorldPosition(new T.Vector3()).project(cam);
        assert(Number.isFinite(position.x)&&Number.isFinite(position.y),kind+" finite camera");
        assert(Math.abs(position.x)<1.1&&Math.abs(position.y)<1.1,kind+" framed at "+width+" × "+height);
      }
    }
    progress=.5;release();assert(a.spared&&!victim);
    elapsed+=1;pose(a,0);
    assert(a.model.body.position.y<-.4,"seated spare");
    assert(!blocked(a.x,a.z,.3));
    const before={x:p.x,z:p.z};keys.KeyW=true;player(.15);delete keys.KeyW;
    assert(!victim&&dist(before,p)>0,"immediate release");
  }
  restart();
  // Exercise the actual launch path from a real hedge, not just a supplied flag.
  const hedge=hedges[0],sneak=people[0];
  Object.assign(p,hedge,{low:1,speed:0,crouch:true,lit:1,yaw:PI});
  p.cover=findCover();assert.equal(p.cover,"Bush");
  for(const other of people.slice(1))other.safe=5;
  Object.assign(sneak,{x:p.x,z:p.z+2,dir:0,look:0,phone:false,alert:0,fear:0,safe:-1});
  press();assert(leap&&leap.cover==="Bush");
  for(let j=0;j<30;j++){elapsed+=1/30;player(1/30);if(victim)pose(victim,0);}
  assert(victim===sneak&&fight.takedown.kind==="cover"&&p.cover==="Bush");
  restart();const a=people[0];Object.assign(p,{x:0,z:32,dir:0,yaw:0});Object.assign(a,{x:0,z:31.38});
  strike({a,clean:false});breakGrip();assert(a.fear>0&&a.takedownExit.kind==="escape");
  const b=people[1];Object.assign(b,{x:0,z:31.38});
  strike({a:b,clean:true});finishFeed(true);assert(b.dead&&b.takedownExit.kind==="dead");
  elapsed+=1;pose(b,0);grab();assert(dragging===b,"body stays draggable");
});

check("Rare feeding scenes, mercy and old saves",function(){
  saveData={ch:4,job:1,position:null,served:[true,false,false,false]};
  restart();feedScenes.setting(true);
  const begin=(a,clean=true)=>{
    Object.assign(p,{x:0,z:32,dir:0,yaw:0});Object.assign(a,{x:0,z:31.38,dir:0,alert:0,fear:0,safe:-1});
    strike({a,clean,seen:false});
  };
  report={x:p.x,z:p.z};deployHunter();
  begin(people[0]);assert(feedScenes.active);
  const time=elapsed, h=hunger, heat=suspicion, guard={x:hunter.x,z:hunter.z}, walker={x:people[3].x,z:people[3].z};
  for(let i=0;i<50;i++)tick(.033);
  assert.equal(elapsed,time);assert.equal(hunger,h);assert.equal(suspicion,heat);
  assert.equal(dist(guard,hunter),0);assert.equal(dist(walker,people[3]),0);
  assert(!$("feedCinema").hidden);
  $("feedSkip").onclick();assert(!feedScenes.active&&victim);
  press();progress=.55;release();assert(feedScenes.active&&saveData.feedScenes.firstSpare);
  feedScenes.skip();assert(!feedScenes.active);
  begin(people[1]);assert(!feedScenes.active,"same attack only once");
  town().known.push(people[1].who.name);
  press();progress=.25;drink(.01);assert(feedScenes.active?.choice);
  $("feedMercy").onclick();assert(people[1].spared&&!feedScenes.active);
  begin(people[2],false);assert(feedScenes.active);feedScenes.skip();
  blood=149;finishFeed(true);assert(saveData.feedScenes.goal&&saveData.feedScenes.firstKill);
  feedScenes.skip();assert.equal(blood,191);
  assert(JSON.parse(localStorage.getItem(slot)).feedScenes.goal);
  feedScenes.setting(false);restart();
  begin(people[0]);assert(!feedScenes.active);assert.equal(localStorage.getItem("hushfall.feedScenes.1"),"off");
  assert.deepEqual(saveData.served,[true,false,false,false],"shift fields untouched");
});

check("Nightly locks and remembered calls",function(){
 launch(1);dismissAll();Object.assign(story,{day:4,ch:2,pet:"cat",name:"Pip",phase:"late",petted:true,fed:true,done:{}});room("flat");
 const goalNow=()=>daily.flatGoals()[0].find(o=>!o.extra);
 assert.equal(goalNow().id,"bolt");goalNow().act();
 saveData=JSON.parse(localStorage.getItem(slot));launch(2,true);
 assert.equal(goalNow().id,"broadcast");goalNow().act();dismissAll();
 goalNow().act();$("choices").children[2].onclick();dismissAll();
 assert.equal(story.casebook[0].who,"Bea");assert.equal(goalNow().id,"bed");
});

check("Flat purchases and empty bed",function(){
 launch(1);dismissAll();Object.assign(story,{pet:"cat",name:"Pip",cash:40});room("flat");dismissAll();
 const choose=s=>$("choices").children.find(b=>b.textContent.startsWith(s)).onclick();
 flatLife.menu();choose("Upgrades");choose("Quilt");assert.equal(wallet.cash,16);
 dismissAll();saveData=JSON.parse(localStorage.getItem(slot));launch(1,true);assert(story.flatKit.bed);
 Object.assign(story,{ch:3.5,hungerNight:2,phase:"late",petLost:true,done:{watcher:1},petted:false});room("flat");
 const first=()=>objectives()[0].find(o=>!o.extra);
 assert.equal(first().label,"Collar");first().act();assert.equal(first().label,"Bed");
 story.ch=4.5;story.served=[true,true,true,true];paySlip(humanity.finish);const paid=wallet.cash;
 choose("Visit flat");assert.equal(story.room,"flat");assert.equal(wallet.cash,paid);
 flatLife.menu();choose("Fridge");assert.equal(wallet.cash,paid);
});

check("Wounded route",function(){
 restart();assert(spotMesh.visible,"ordinary hunts still render blood marks");
 launch(3);dismissAll();afterBite.begin();let seconds=0;
 for(let i=13;i>=0;i--){
   assert.equal(story.change.step,i);assert.equal(story.ch,3);markerUI();storyAct();
   for(let n=0;n<1500&&walkTo;n++){storyStep(1/30);seconds+=1/30}
   dismissAll();
   if(i===8){saveData=JSON.parse(localStorage.getItem(slot));launch(3,true);assert.equal(story.change.answer,"help")}
 }
 assert.equal(story.room,"flat");assert.equal(story.change.stage,1);assert(seconds>120&&seconds<240,String(seconds));
});

check("Change checkpoints",function(){
 for(const resist of [0,1]){
   launch(3);dismissAll();afterBite.begin();story.change.stage=1;room("flat");
   for(let i=1;i<=13;i++){
     saveData=JSON.parse(localStorage.getItem(slot));launch(3,true);
     assert.equal(story.ch,3);assert.equal(story.change.stage,i);assert(!story.hungerNight);
     const o=objectives()[0][0];Object.assign(p,{x:o.x,z:o.z});storyFrame(.03);o.act();
     $("choices").children[i===13?resist:0].onclick();
   }
   assert.equal(story.ch,3.5);assert(firstHunger.beast);assert.equal(story.firstInstinct,resist?"resist":"follow");
   saveData=JSON.parse(localStorage.getItem(slot));launch(3.5,true);assert(firstHunger.beast);
 }
});

check("South works",function(){
  for (const memories of [0,6]) {
    saveData={ch:4,memories};restart();
    const yard=nodes.filter(n=>n.z>25 && n.x>14 && n.x<50);
    const linked=new Set([nodes.find(n=>n.x===22 && n.z===22)]);
    for (const n of linked) for(const v of n.links) linked.add(v);
    assert(yard.length>60 && yard.every(n=>linked.has(n)),"isolated south path");
    for(const x of [16,27,42]) assert(clear({x,z:24},{x,z:28},.38),"entry "+x);
    for(const x of [22,48]) assert(blocked(x,29),"traffic tunnel");
    for(let x=14;x<=50;x+=.25)assert(blocked(x,39.1),"south edge");
    for(let z=25;z<39;z+=.25)for(const x of [14.4,49.6])assert(blocked(x,z),"side edge");
    assert(!clear({x:38,z:32},{x:42,z:32},.01,1.7),"kiln cover");
    const doors=exits.filter(o=>o.z>25);
    assert.equal(doors.length,2);
    for(const target of [...doors,{x:17,z:37},{x:32,z:36},{x:42,z:36}]){
      assert(!blocked(target.x,target.z));
      for(const path of [route(home,target),pavement(home,target)]){
        assert(path.length && path.at(-1)===target);
        let prev=home;
        for(const step of path){assert(clear(prev,step,.32));prev=step}
      }
    }
    const walker={x:16,z:24};
    for(const dest of [{x:18,z:37},{x:42,z:37},{x:42,z:24}]){
      for(let i=0;i<800&&!walk(walker,dest,2,1/30,true);i++);
      assert(dist(walker,dest)<.05,"walking through south works");
    }
    Object.assign(p,{x:38,z:36});camera();ui();renderNight();
    pause(); saveData=JSON.parse(localStorage.getItem(slot)); launch(4,true);
    assert.deepEqual([p.x,p.z],[38,36],"reload in Kiln Yard");
  }
  typefaces.ready.then(()=>{
    const panel=document.body.children.find(o=>o.id==="atlas");
    for(const [x,z,name] of [[18,37,"Ropewalk"],[38,36,"Kiln Yard"],[0,32,"Cathedral lane"]]){
      Object.assign(p,{x,z}); atlas.show();
      assert(atlas.open && panel.children[1].children[1].textContent.includes(name),name);
      atlas.close();assert.equal(mode,"play");
    }
  });
});

check("Third whistle",function(){
  typefaces.ready.then(()=>{
    const map=document.body.children.find(el=>el.id==="atlas"),card=map.children[3];
    const key=code=>keyListeners.forEach(fn=>fn({code,preventDefault(){},stopImmediatePropagation(){}}));
    const click=label=>{
      const b=card.children.find(el=>el.textContent?.endsWith?.(" · "+label));
      assert(b,"missing "+label+" in "+card.children.map(el=>el.textContent).join("|"));
      b.onclick();
    };
    function inspect(){
      const o=whistle.target();
      assert(o && !blocked(o.x,o.z,.32) && route(p,o).length,o?.name);
      assert(atlas.marks().some(m=>m.kind==="case" && m.name===o.name));
      Object.assign(p,{x:o.x,z:o.z});
      atlas.show();map.children[1].children[2].onclick();
      assert(atlas.open && !card.hidden);
    }
    function unlock(){
      click("High");assert(card.children[1].textContent.includes("slipped"));
      click("Hear call");
      for(const key of ["Low","Middle","High","Low"])click(key);
      assert.equal(saveData.whistle.step,"decide");
    }
    nextJob=0;launch(1);dismiss();room("town");dismiss();
    const initial=wallet.cash;
    Object.assign(p,{x:17,z:22});
    atlas.show(true);click("Walk there");
    function arrive(){
      for(let i=0;i<2200 && walkTo;i++)storyStep(1/30);
      assert(atlas.open && !card.hidden && !walkTo,"automatic arrival");
    }
    arrive();click("Take the key");click("Walk there");arrive();
    unlock();atlas.close();assert.equal(mode,"story");
    saveData=JSON.parse(localStorage.getItem(slot));launch(1,true);dismiss();
    inspect();click("Take his page");click("Walk there");arrive();
    click("Burn the page");atlas.close();
    assert.equal(wallet.cash,initial);assert(!whistle.target());
    daily.nextDay();dismiss();room("town");dismiss();
    inspect();click("Accept £12");atlas.close();
    assert.equal(wallet.cash,initial+12);assert(!whistle.target());
    assert.equal(JSON.parse(localStorage.getItem(slot)).whistle.step,"done");
    daily.nextDay();dismiss();room("town");dismiss();
    inspect();click("Take delivery");atlas.close();
    inspect();click("Knock twice");atlas.close();
    assert.equal(wallet.cash,initial+20);assert(!whistle.target());
    saveData={ch:4,cash:7,memories:1};restart();
    const start=whistle.target();
    Object.assign(p,{x:start.x,z:start.z});
    key("KeyN");key("KeyJ");assert(!card.hidden && mode==="map");
    key("Digit1");key("Escape");assert.equal(mode,"play");
    assert.equal(saveData.whistle.step,"signal");
    inspect();unlock();click("Take the book");atlas.close();
    inspect();click("Reconsider");atlas.close();
    assert.equal(wallet.cash,7);
    inspect();click("Take the book");atlas.close();
    inspect();click("Sell for £24");atlas.close();assert.equal(wallet.cash,31);
    saveData=JSON.parse(localStorage.getItem(slot));launch(4,true);
    assert(!whistle.target());town().night++;inspect();click("Keep the clipping");atlas.close();
    assert.equal(wallet.cash,31);assert.equal(saveData.whistle.step,"done");
    assert(!atlas.marks().some(m=>m.kind==="case"));
    for(let n=0;n<5;n++){
      town().night++;inspect();click("Take delivery");atlas.close();
      assert.equal(saveData.whistle.stop,n);
      if(n===0){saveData=JSON.parse(localStorage.getItem(slot));launch(4,true)}
      inspect();click("Knock twice");atlas.close();
      assert.equal(wallet.cash,31+8*(n+1));assert(!whistle.target());
    }
    assert.equal(mode,"play");
  });
});

check("Hush and Lure",function(){
  saveData={ch:4,evolution:{levels:[0,0,0],blood:120}};
  restart();
  const pick=prefix=>{
    const b=$("choices").children.find(o=>o.textContent.startsWith(prefix));
    assert(b,prefix);b.onclick();
  };
  const cast=i=>onkeydown({code:"Digit"+i,target:{}});
  assert(!evolution.knows("Hush") && !evolution.knows("Lure"));
  evolution.learn("Snake");
  assert(evolution.knows("Hush") && !evolution.knows("Lure"));
  evolution.learn("Pulse");assert(evolution.knows("Lure"));
  pause();$("loadout").onclick();
  pick("2 ·");pick("Hush");pick("3 ·");pick("Lure");pick("Back");
  assert.deepEqual(JSON.parse(localStorage.getItem(slot)).evolution.quick,["Pulse","Hush","Lure"]);
  start();
  const [a,b]=people;
  for(const o of people)Object.assign(o,{safe:99,alert:0,fear:0,turn:0,check:null});
  Object.assign(p,{x:0,z:9,dir:0,yaw:0,lit:1,speed:S.run,wet:true});
  Object.assign(a,{x:0,z:6,dir:PI,look:0,safe:-1});
  assert(sense(a).seen && sense(a).noise>.4);
  const initial=hunger;
  $("quick2").onclick();ui();renderNight();
  assert.equal(hunger,initial+4);
  assert.equal(sense(a).noise,0);assert(sense(a).seen,"still visible");
  assert($("quick2").textContent.includes("7s"));
  cast(2);assert.equal(hunger,initial+4);
  elapsed+=7.1;assert(sense(a).noise>.4);
  Object.assign(p,{speed:0,lit:0,wet:false});
  Object.assign(a,{z:1,dir:0,wait:2});
  Object.assign(b,{x:1.4,z:1,safe:-1,dir:0,mate:a});
  ui();assert(streetPowers.label(a).includes("Lure"));
  cast(3);assert.equal(hunger,initial+9);
  assert(streetPowers.drawn(a) && !streetPowers.drawn(b));
  assert(evolution.bank().firstUse.Lure && evolution.bank().firstUse.Hush);
  $("quick3").onclick();assert.equal(hunger,initial+9);
  const trip=a.trip;
  Object.assign(p,{x:-5,z:14,low:1});
  for(let i=0;i<161;i++){
    elapsed+=1/30;evolution.update();pedestrian(a,1/30);
    if(i===10)renderNight();
  }
  assert(dist(a,{x:0,z:9})<.75,"investigates cast point, not player");
  assert(streetPowers.drawn(a) && a.trip===trip);
  elapsed+=5;evolution.update();assert(!streetPowers.drawn(a));
  elapsed+=7;
  a.spared=true;b.fear=4;cast(3);assert.equal(hunger,initial+9);
  restart();assert.equal(streetPowers.remaining("Lure"),0);assert(!streetPowers.silent());
  evolution.screen();pick("Movement");pick("Practise Hush");pick("Practise Lure");
  assert.equal(evolution.bank().blood,15);pick("Back");pick("Back");
  const h=hunger;cast(2);assert.equal(hunger,h+3);
  hunger=99;cast(3);assert.equal(notice,"Too hungry");
  hunger=30;cast(1);ui();
  assert($("quick1").textContent.includes("12s"));
  cast(1);assert.equal(hunger,33,"cannot pay twice for an active Pulse");
  restart();
  Object.assign(p,{x:0,z:8,dir:0,yaw:0});
  for(const o of people)o.safe=99;
  const listener=people[0];
  Object.assign(listener,{x:0,z:1,safe:0,dir:0,wait:0});
  const before=hunger;
  cast(3);assert.equal(hunger,before+4);
  tick(1/30);assert(streetPowers.drawn(listener));
  listener.fear=4;tick(1/30);
  assert(!streetPowers.drawn(listener) && listener.fear>0,"panic interrupts the call");
  restart();
  Object.assign(p,{x:38,z:32,dir:PI/2,yaw:PI/2});
  for(const o of people)o.safe=99;
  Object.assign(people[0],{x:42,z:32,safe:0});
  const blockedCost=hunger;
  cast(3);
  assert.equal(hunger,blockedCost,"solid kiln blocks the call");
  assert(!streetPowers.drawn(people[0]));
});

check("Shoe contact across body types and speeds",function(){
  restart();
  const v=new T.Vector3();
  function soleHeight(ankle){
    let y=Infinity;
    ankle.updateWorldMatrix(true,true);
    ankle.traverse(m=>{
      if(!m.isMesh || m.material===outline)return;
      const pos=m.geometry.attributes.position;
      for(let i=0;i<pos.count;i++)
        y=Math.min(y,v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).y);
    });
    return y;
  }
  function exercise(a,speed,low){
    const rig=a.model;
    Object.assign(a,{x:0,z:0,dir:.65,low,speed,sitting:0});
    for(let i=0;i<2;i++){
      rig.phase=(1-i)*PI;
      pose(a,0);
      const [,knee,ankle]=rig.legs[i];
      const start=ankle.getWorldPosition(new T.Vector3());
      assert(Math.abs(soleHeight(ankle)-.055)<.004,"shoe meets street at contact");
      assert(knee.rotation.x<0,"knee flexes");
      // Advance through the planted portion at three different frame rates.
      const dt=1/[30,60,120][i+(speed>3?1:0)];
      let lift=0;
      for(let frame=0;frame<300;frame++){
        a.x+=sin(a.dir)*speed*dt;a.z-=cos(a.dir)*speed*dt;
        pose(a,dt);
        const t=rig.phase/PI-(1-i);
        ankle.getWorldPosition(v);
        assert(Number.isFinite(v.length()));
        if(t<.44)assert(v.distanceTo(start)<.001,"planted ankle slides "+[speed,t,v.distanceTo(start),i,low,a.load,a.land,a.air,a.state,start.toArray(),v.toArray()]);
        lift=Math.max(lift,v.y-start.y);
        if(t>=2)break;
      }
      assert(lift>.045,"foot clears pavement in swing");
    }
  }
  for(let shoes=0;shoes<shoeTypes.length;shoes++){
    look=cleanLook({...defaultLook,shoes,body:shoes%bodyTypes.length});
    applyLook();
    exercise(p,.32,1);exercise(p,S.walk,.36);exercise(p,S.run,.36);
  }
  for(const a of people.slice(0,3)){
    exercise(a,1.3,0);exercise(a,3.1,0);exercise(a,5,0);
  }
  const coat={model:person(0x123456,false,2),x:0,z:0,dir:0,speed:4};
  const hem=coat.model.hem;
  pose(coat,.1);
  assert(hem.rotation.x>0 && hem.scale.z>hem.userData.rest.depth,"hem follows the knee");
  coat.sitting=1;pose(coat,0);
  assert.equal(hem.rotation.x,0);assert.equal(hem.scale.z,hem.userData.rest.depth);
  removeActor(coat);
  renderNight();
  assert(batches.palm.cloth.count>=2,"hands drawn in shared batch");
});

check("Wardrobe movement preview",function(){
  nextJob=0;launch(1);
  const original=JSON.stringify(look), location=[p.x,p.z], phase=p.model.phase;
  creator.tab=3;openCreator();
  const b=$("tryMotion");
  assert(!b.hidden);
  for(const speed of [1.45,S.run,S.creep*.82,0]){
    b.onclick();
    const f=creator.figure, before=f.model.phase;
    for(let j=0;j<5;j++)creatorFrame(1/30);
    assert.equal(f.speed,speed);
    assert.equal(f.model.phase>before,speed>0);
    if(speed===S.run){
      $("bitten").onclick();creatorFrame(.03);
      assert.equal(creator.figure.model.tails.length,2);
      assert(creator.figure.model.tails[0].rotation.x<-.3);
    }
    if(speed===S.creep*.82)assert(f.model.body.position.y<-.3);
  }
  b.onclick();$("lookTabs").children[0].onclick();creatorFrame(.03);
  assert(b.hidden && !creator.figure.speed);
  assert.deepEqual([p.x,p.z],location);assert.equal(p.model.phase,phase);
  closeCreator();assert.equal(JSON.stringify(look),original);
});

check("Hunt footsteps follow the stride and respect Hush",function(){
  saveData={ch:4};restart();start();
  Object.assign(p,{x:0,z:9,dir:0,yaw:0,low:.36});
  keys.KeyW=true;keys.ShiftLeft=true;
  let sounds=0;
  sound.step=()=>sounds++;
  function walk(){
    const start=Math.floor(p.model.phase/PI);
    for(let j=0;j<20;j++){elapsed+=1/30;player(1/30)}
    return Math.floor(p.model.phase/PI)-start;
  }
  const steps=walk();
  assert(steps>1);assert.equal(sounds,steps);
  streetPowers.cast("Hush");assert(streetPowers.silent());
  assert(walk()>1);assert.equal(sounds,steps);
  elapsed+=7;assert(!streetPowers.silent());
  const after=walk();assert(after>1);assert.equal(sounds,steps+after);
});

check("Landscape motion framing",function(){
  nextJob=0;launch(1);
  look=cleanLook({...defaultLook,body:5,hair:2});
  creator.tab=3;openCreator();
  const point=new T.Vector3();
  for(const [w,h,left] of [[667,375,0],[844,390,47],[1024,768,0],[1194,834,0]]){
    cam.aspect=w/h;
    for(const bitten of [false,true]){
      creator.bitten=bitten;dressFigure();
      for(let index=1;index<4;index++){
        previewMotion(index);
        for(let j=0;j<16;j++){
          creator.turn=j*PI/8;creatorFrame(1/25);
          const model=creator.figure.model;
          model.root.updateMatrixWorld(true);
          model.body.traverse(m=>{
            if(!m.isMesh || !m.userData.part || m.material===outline)return;
            const pos=m.geometry.attributes.position;
            for(let i=0;i<pos.count;i++){
              point.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).project(cam);
              const x=(point.x+1)*w*.5,y=(1-point.y)*h*.5;
              if(x<left || x>.44*w || y<0 || y>h || (y<54 && x<Math.max(22,left)+72))
                assert.fail([w,h,index,m.userData.part,x,y].join(" "));
            }
          });
        }
      }
    }
  }
});

check("Rain cover and street effects",function(){
  saveData={ch:4};restart();
  const observer={x:0,z:28,dir:PI};
  Object.assign(p,{x:0,z:32,speed:S.walk,low:0,wet:false,lit:1,cover:null});
  const dry=sense(observer);
  assert(dry.seen && dry.noise>.2);
  elapsed=15;
  assert(quayWeather.sheltered());
  const rain=sense(observer);
  assert(rain.seen && rain.strength===dry.strength,"rain does not hide the player");
  assert.equal(rain.noise,0,"can walk behind a pedestrian 4m away");
  const listener={...observer,dir:0,device:{visible:true}};
  assert(!sense(listener).seen);
  assert(!inspectStreet(listener,4,sense(listener).noise,1/30));
  elapsed=35;
  assert(inspectStreet(listener,4,sense(listener).noise,1/30));
  assert.equal(listener.check.kind,"noise");
  elapsed=15;
  ui();assert.equal($("stance").textContent,"Rain cover");
  p.wet=true;assert(sense(observer).noise>dry.noise,"splash still carries");
  p.wet=false;p.speed=S.run;
  const sprint=sense(observer).noise;
  elapsed=35;assert.equal(sense(observer).noise,sprint);
  elapsed=15;p.speed=S.walk;
  predator.struggle();assert(sense(observer).noise>dry.noise);
  elapsed+=1;streetPowers.cast("Hush");
  assert(!quayWeather.sheltered());p.wet=true;assert.equal(sense(observer).noise,0);
  ui();assert.equal($("stance").textContent,"Hushed");
  restart();elapsed=15;
  const drops=scene.getObjectByName("Quay rain and sparks");
  const rings=scene.getObjectByName("Quay ripples");
  Object.assign(p,{x:1.97,z:8,dir:0,yaw:0,wet:true});
  renderNight();
  const full=drops.count;
  assert(full>90 && rings.count>0);
  detail=.7;renderNight();assert(drops.count<full && drops.count>25);
  const m=new T.Matrix4();
  for(const batch of [drops,rings]) {
    assert(batch.count<=batch.instanceMatrix.count);
    for(let i=0;i<batch.count;i++){
      batch.getMatrixAt(i,m);
      assert(m.elements.every(Number.isFinite));
      assert(m.determinant()>0);
    }
  }
  elapsed=36;renderNight();assert(!rings.visible);
  p.model.phase=PI-.01;keys.KeyW=true;player(1/30);renderNight();
  assert(rings.visible && rings.count===1,"step ripples between showers");
  elapsed+=.8;renderNight();assert(!rings.visible);
  streetPowers.cast("Hush");
  p.model.phase=PI-.01;player(1/30);renderNight();assert(!rings.visible);
  Object.assign(p,{x:40,z:29.3});renderNight();assert(drops.visible,"kiln coals");
  elapsed=16;mode="story";quayWeather.draw();
  assert(!drops.visible && !rings.visible && !quayWeather.sheltered());
  mode="play";city.visible=false;quayWeather.draw();assert(!drops.visible);
  city.visible=true;restart();assert(!rings.visible && !drops.visible);
});

check("Last Ferry audio routing",function(){
  saveData={ch:4};restart();
  // Exercise the game's Web Audio graph, recording pitches and gain changes.
  const notes=[],hits=[];
  function param(){
    const set=function(n,t){assert(Number.isFinite(n+t));this.value=n};
    return {value:0,setValueAtTime:set,linearRampToValueAtTime:set,
      exponentialRampToValueAtTime:set,setTargetAtTime:set};
  }
  function node(){
    return {frequency:param(),gain:param(),threshold:param(),ratio:param(),
      Q:param(),playbackRate:param(),pan:param(),
      connect(dest){this.to=dest;return dest},start(){},stop(){}};
  }
  const ctx={currentTime:0,sampleRate:8000,destination:node(),state:"running",
    createOscillator:node,createGain:node,createDynamicsCompressor:node,
    createBiquadFilter:node,createBufferSource:node,createStereoPanner:node,
    createBuffer:()=>({getChannelData:()=>new Float32Array(32000)}),resume(){}};
  window.AudioContext=function(){return ctx};
  const audio={...liveAudio,
    key(...args){notes.push(args[0]);assert.equal(args[4],this.yard);liveAudio.key.apply(this,args)},
    puff(...args){hits.push(args[0]);liveAudio.puff.apply(this,args)}};
  audio.start();
  assert(audio.shower.to===audio.master && audio.yard.to===audio.master);
  Object.assign(p,{x:40,z:29.3});
  const play=n=>{ctx.currentTime=elapsed=n*.36+.01;audio.update()};
  play(24);
  assert(audio.shower.gain.value>0 && audio.yard.gain.value>0);
  assert(hits.includes(445) && hits.includes(3400));
  const pending=notes.slice();play(24);assert.deepEqual(notes,pending,"one event per beat");
  const reply=branch=>{
    saveData.whistle={step:"wait",branch};
    play(23);notes.length=0;play(24);return notes.slice();
  };
  const fire=reply("fire"),press=reply("press");
  assert.notDeepEqual(fire,press);assert.notDeepEqual(press,pending);
  muted=true;notes.length=hits.length=0;play(25);play(30);
  assert.equal(audio.master.gain.value,0);
  assert(!notes.length && !hits.length && !audio.yard.gain.value && !audio.shower.gain.value);
  muted=false;play(36);assert(notes.length && audio.master.gain.value===1);
  mode="map";play(37);assert(!audio.shower.gain.value && !audio.yard.gain.value);
  mode="play";Object.assign(p,{x:0,z:0});play(38);
  assert(audio.shower.gain.value && !audio.yard.gain.value);
});

check("Map routes and live clue changes",function(){
  typefaces.ready.then(()=>{
    saveData={ch:4};restart();
    Object.assign(p,{x:0,z:0});
    const map=document.body.children.find(o=>o.id==="atlas"),side=map.children[1];
    const hot=code=>keyListeners.forEach(fn=>fn({code,stopImmediatePropagation(){},preventDefault(){}}));
    const status=()=>side.children.find(b=>String(b.textContent).startsWith("Clear route"))?.textContent;
    const chooseRoute=name=>{
      const button=side.children.find(o=>o.className==="mapRoute" && o.children.includes("↗ "+name));
      assert(button,name);button.onclick();
      assert(!atlas.open && mode==="play");
    };
    const start=elapsed;
    atlas.show();
    assert(!status());
    chooseRoute("Kiln Yard");
    atlas.ui();atlas.show();
    assert.match(status(),/Kiln Yard · [0-9]+ m/);
    hot("KeyX");assert(!atlas.open);
    atlas.show();assert(!status());
    hot("KeyR");atlas.ui();atlas.show();
    assert.match(status(),/Blue cord/);
    atlas.close();
    const o=whistle.target();
    Object.assign(p,{x:o.x,z:o.z});
    atlas.show();assert.match(status(),/Inspect/);hot("KeyJ");
    const take=map.children[3].children.find(el=>el.textContent?.endsWith?.("Take the key"));
    assert(take);take.onclick();
    const mark=map.children[3].children.find(el=>el.textContent?.endsWith?.("Mark route"));
    assert(mark);mark.onclick();atlas.ui();atlas.show();
    assert.match(status(),/Signal box/);
    atlas.close();
    saveData.whistle={step:"fire",branch:"fire"};atlas.show();
    assert.match(status(),/Furnace/);
    hot("KeyH");atlas.show();assert.match(status(),/Home/);
    assert.equal(elapsed,start);
    atlas.close();restart();atlas.show();assert(!status(),"fresh hunt");
    atlas.close();
  });
});

check("Routes respect gates and clearances",function(){
  saveData={ch:4};restart();
  for(const memories of [0,6,0]){
    saveData.memories=memories;eastQuay.sync();
    const places=[home,storefronts.pets.door,{x:54.4,z:-21},{x:23,z:36.8},{x:41,z:36.8},
      {x:12.2,z:-21.2},{x:.5,z:33},whistle.target()];
    for(const [x,z] of NIGHT.starts){
      if(x>=59 && !memories)continue;
      for(const goal of places)for(const fn of [route,pavement]){
        let from={x,z};
        const path=fn(from,goal);
        assert(path.length,fn.name+" from "+x+","+z+" to "+goal.x+","+goal.z);
        for(const n of path){
          assert(clear(from,n,.32),"blocked segment");
          if(!memories)assert(n.x<59);
          from=n;
        }
        assert.equal(from,goal);
      }
    }
    assert.equal(!!route(home,{x:100,z:-10}).length,!!memories);
  }
});

check("Walk stick, camera and adaptive detail",function(){
  saveData={ch:4};restart();
  Object.assign(p,{x:0,z:10,dir:0,yaw:0});
  const pad=$("stick"),camPad=$("look");
  let reads=0;
  pad.getBoundingClientRect=()=>{reads++;return {left:30,top:200,width:100,height:100}};
  const ptr=(id,x,y)=>({pointerType:"touch",pointerId:id,clientX:x,clientY:y,preventDefault(){}});
  pad.onpointerdown(ptr(2,80,208));
  for(let j=0;j<30;j++)pad.onpointermove(ptr(2,80,202));
  assert.equal(reads,1);
  player(1/30);assert(running());
  camPad.onpointerdown(ptr(3,480,205));camPad.onpointermove(ptr(3,520,200));
  assert(p.yaw>.1 && stick.z===1);
  camPad.onpointercancel(ptr(3));assert(!held.look && stick.z===1);
  pad.onlostpointercapture(ptr(2));assert(!held.stick && !stick.z);
  pause();$("walkStick").onclick();start();
  assert.equal(localStorage.getItem("hushfall.walkStick.1"),"on");
  pad.onpointerdown(ptr(4,80,204));
  player(1/30);assert(Math.abs(p.speed-S.walk)<.01);
  pad.onpointermove(ptr(4,80,239));player(1/30);assert(p.speed>0 && p.speed<S.walk);
  innerWidth=667;pad.onpointermove(ptr(4,80,204));assert.equal(reads,3);
  pad.onpointerup(ptr(4));keys.KeyW=keys.ShiftLeft=true;
  player(1/30);assert(running(),"keyboard sprint remains available");
  resetInput();
  let now=1000;
  const frames=(n,ms)=>{for(let j=0;j<n;j++)watchSpeed(now+=ms)};
  frames(122,33);assert.equal(detail,.7);
  frames(300,16);assert.equal(detail,.7);
  frames(570,16);assert.equal(detail,.85);
  frames(900,16);assert.equal(detail,1);
  $("lightMode").onclick();frames(1000,16);assert.equal(detail,.7);
  $("lightMode").onclick();assert.equal(detail,1);
});

check("Combined Safari touch release",function(){
  let count=0;
  const button={onclick(){},click(){count++},isConnected:true,closest:s=>s.startsWith("button")?button:null,
    getClientRects:()=>[{}],matches:()=>false};
  const pad={closest:selector=>selector.includes("#stick")?pad:null};
  const finger=(identifier,target,x=100)=>({identifier,target,clientX:x,clientY:40});
  const tap=finger(2,button),stickTouch=finger(1,pad);
  function send(type,changedTouches,touches=[]){
    let prevented=false;
    const e={type,touches,changedTouches,cancelable:true,target:button,preventDefault(){prevented=true}};
    for(const fn of touchListeners[type])fn(e);
    return prevented;
  }
  for(let i=0;i<12;i++){
    send("touchstart",[stickTouch,tap],[stickTouch,tap]);
    send("touchmove",[stickTouch],[stickTouch,tap]);
    assert(send("touchend",i%2?[tap,stickTouch]:[stickTouch,tap]));
  }
  assert.equal(count,12);
  send("touchstart",[tap]);send("touchmove",[finger(2,button,135)]);send("touchend",[tap]);
  send("touchstart",[tap]);send("touchcancel",[tap]);send("touchend",[tap]);
  const both=[tap,finger(3,button)];send("touchstart",both,both);send("touchend",both);
  assert.equal(count,12,"scroll, cancellation and conflicting taps ignored");
});

// Follow the actual minimap line with pointer input. This exercises the
// renderer coordinates, camera-relative controls and collision independently
// of the route planner. Keep encounters out of this navigation test.
check("Walk the minimap with the touch stick",function(){
  typefaces.ready.then(()=>{
    saveData={ch:4,memories:6};restart();
    const pad=$("stick"), mini=$("hud").children.find(e=>e.id==="minimap").children[0];
    const ptr=(x,z)=>({pointerId:10,pointerType:"touch",clientX:80+40*x,clientY:220-40*z,preventDefault(){}});
    pad.getBoundingClientRect=()=>({left:30,top:170,width:100,height:100});
    let time=performance.now(),points=[],drawing=false;
    Object.defineProperty(performance,"now",{value:()=>time,configurable:true});
    mini.moveTo=(x,z)=>{drawing=x===92 && z===92};
    mini.lineTo=(x,z)=>{if(drawing)points.push({x:p.x+(x-92)/5.4,z:p.z+(z-92)/5.4})};
    mini.stroke=()=>{drawing=false};
    for(const a of people)Object.assign(a,{x:0,z:-21,safe:99,dead:true});
    Object.assign(p,{x:0,z:9,dir:0,yaw:0});
    $("walkStick").onclick();
    for(const place of [{x:23,z:36.55},{x:32,z:32.2},{x:40,z:29.3},{x:28.1,z:-17.6},
        storefronts.pets.door,{x:100,z:-10},home]){
      atlas.track(place);
      pad.onpointerdown(ptr(0,0));
      for(let j=0;j<2000 && dist(p,place)>1.25;j++){
        if(j%3===0){
          time+=100;points=[];atlas.ui();
          assert(points.length,"missing minimap line");
          const next=points.find(q=>dist(p,q)>.12)||place;
          const dir=angle(p,next)-viewYaw();
          pad.onpointermove(ptr(sin(dir),cos(dir)));
        }
        elapsed+=1/30;player(1/30);
      }
      pad.onpointerup(ptr(0,0));
      assert(dist(p,place)<=1.25,"could not walk to "+place.x+","+place.z);
    }
  });
});

check("Return trail and saved delivery across hunts",function(){
  typefaces.ready.then(()=>{
    const map=document.body.children.find(o=>o.id==="atlas");
    function status(){
      atlas.show();assert(atlas.open);
      const row=map.children[1].children.find(b=>String(b.textContent).startsWith("Clear route"));
      atlas.close();return row?.textContent || "";
    }
    const readSave=()=>JSON.parse(localStorage.getItem(slot));
    saveData={ch:4,cash:3};restart();
    Object.assign(p,{x:23,z:36.55});
    blood=S.goal-1;assert.equal(status(),"");
    blood++;assert.match(status(),/Home · [0-9]+ m/);
    atlas.track(null);assert.equal(status(),"");
    restart();
    atlas.track(whistle.target());
    assert(readSave().whistle.follow);
    blood=S.goal;assert.match(status(),/Blue cord/);
    saveData=readSave();launch(4,true);
    assert.match(status(),/Blue cord/);
    atlas.track(null);assert(!readSave().whistle.follow);
    saveData=readSave();launch(4,true);assert.equal(status(),"");
    saveData.whistle={step:"done",when:"night0",branch:"fire"};
    const visit=()=>{
      const o=whistle.target();Object.assign(p,{x:o.x,z:o.z});atlas.show(true);
      map.children[3].children[2].onclick();atlas.close();
    };
    atlas.track(whistle.target());
    visit();assert.equal(readSave().whistle.step,"deliver");
    const address=whistle.target().name;
    saveData=readSave();launch(4,true);
    assert(status().includes(address));visit();
    assert.equal(readSave().cash,11);assert(!readSave().whistle.follow);
    assert.equal(status(),"");
    town().night++;assert.equal(status(),"");
    const main=localStorage.getItem(slot);
    chapterReplay=true;atlas.track(whistle.target());
    assert.equal(localStorage.getItem(slot),main);
  });
});

check("Map interruptions and held inputs",function(){
  typefaces.ready.then(()=>{
    saveData={ch:4};restart();
    const action=$("action"),event={pointerType:"touch",pointerId:2,preventDefault(){}};
    const a=people[0];
    Object.assign(p,{x:0,z:32,dir:0,yaw:0});Object.assign(a,{x:0,z:31.38,dir:0,alert:0,fear:0,safe:-1});
    strike({a,clean:true,seen:false});
    action.onpointerdown(event);progress=.55;
    assert(feeding);atlas.show();assert(!atlas.open && feeding);
    action.onpointerup(event);assert(!victim && a.spared);
    restart();
    const h=refuge.homes.get(exits[1]);h.open=false;
    Object.assign(p,h.door);assert(refuge.enter() && refuge.lock);
    refuge.lock.position=refuge.lock.center;refuge.key("Space",true);
    atlas.show();assert(!atlas.open && refuge.lock);tick(.03);assert(refuge.lock.progress>0);
    refuge.cancel();
    Object.assign(p,{x:23,z:36.55});
    atlas.show(true);assert(atlas.open);onblur();
    assert(!atlas.open && mode==="pause");
    const saved=JSON.parse(localStorage.getItem(slot));
    assert.equal(saved.huntStart.position.z,36.55);
    start();assert(mode==="play" && !held.action && !feeding);
    nextJob=0;launch(1);dismiss();room("town");dismiss();
    atlas.show();assert(atlas.open);document.hidden=true;document.onvisibilitychange();
    assert(!atlas.open && storyLocked() && $("speaker").textContent==="Paused");
    document.hidden=false;$("choices").children[0].onclick();
    assert(!storyLocked());atlas.show();assert(atlas.open);
  });
});

check("Device audio and blood options without storage",function(){
  restart();
  const e={mesh:new T.Group()};evidence.push(e);
  sound.master={gain:{value:1}};
  const before=localStorage.getItem(slot);
  localStorage.setItem=()=>{throw Error("Storage denied")};
  for(const on of [true,false]){
    $("audio").onclick();$("gore").onclick();
    assert.equal(muted,on);assert.equal(reduced,on);
    assert.equal(sound.master.gain.value,on?0:1);
    assert.equal(e.mesh.scale.x,on?.3:1);
    assert.equal(localStorage.getItem(slot),before);
  }
});

check("Voice controls, price and pursuit",function(){
  saveData={ch:4,evolution:{levels:[0,0,1],blood:20,seen:{Snake:1}}};
  restart();assert(!evolution.knows("Voice"));
  evolution.learn("Calm");assert(evolution.knows("Voice"));
  assert.deepEqual(evolution.bank().quick,["Pulse","Calm"]);
  pause();$("loadout").onclick();
  for(const label of ["3 ·","Borrow a voice","Back"])
    $("choices").children.find(b=>b.textContent.startsWith(label)).onclick();
  start();
  const key=()=>onkeydown({code:"Digit3",target:{}});
  key();assert.equal(notice,"Feed on someone first");
  const [nell,oren,,ivo]=people;
  for(const a of people)a.safe=99;
  Object.assign(p,{x:0,z:20,lit:1,speed:0});
  Object.assign(nell,{x:0,z:19});
  $("gore").onclick();
  strike({a:nell,clean:true});progress=.22;finishFeed(false);
  assert(reduced && evidence[0].mesh.scale.x===.3);
  nell.gone=true;p.z=8;
  Object.assign(oren,{x:0,z:-10,dir:PI,safe:0});
  Object.assign(ivo,{x:1,z:6,safe:0});
  const c=humanity.record(),initial=c.score,h=hunger,trip=oren.trip;
  const tones=[];sound.tone=(...args)=>tones.push(args);
  const button=$("quick3");
  Object.assign(button,{disabled:false,closest:s=>s.startsWith("button")?button:null,isConnected:true,
    click:()=>button.onclick(),getClientRects:()=>[{}],matches:()=>false});
  const tap=()=>{
    const finger={identifier:9,target:button,clientX:40,clientY:90};
    for(const type of ["touchstart","touchend"])for(const fn of touchListeners[type])
      fn({changedTouches:[finger],target:button,cancelable:true,preventDefault(){}});
  };
  tap();ui();assert.match($("message").textContent,/Nell → Oren · −2 humanity/);
  tap();assert.equal(c.score,initial);
  elapsed+=.5;tap();ui();
  assert.equal(c.score,initial-2);assert.equal(hunger,h);
  assert(streetPowers.trusting(oren) && !streetPowers.drawn(ivo));
  assert.match($("message").textContent,/Nell .*forgot my keys/);
  assert.equal(tones.length,3);assert(tones.every(t=>t[5]==="triangle"));
  assert.equal(JSON.parse(localStorage.getItem(slot)).conscience.score,c.score);
  const lip=p.model.head.lowerLip;
  elapsed+=.12;evolution.update();assert(lip.position.y<lip.restY);
  key();assert.equal(c.score,initial-2);
  Object.assign(p,{x:2,z:10});
  for(let i=0;i<165;i++){
    elapsed+=1/30;evolution.update();pedestrian(oren,1/30);
    if(i===20)assert(oren.speed>3);
  }
  assert(dist(p,oren)<1.5 && oren.alert<.26 && oren.trip===trip);
  assert.equal(lip.position.y,lip.restY);
  elapsed+=3;evolution.update();assert(!streetPowers.drawn(oren));
  key();assert.equal(notice,"Voice recovering");
  restart();key();assert.equal(notice,"Feed on someone first");
  assert.equal(streetPowers.remaining("Voice"),0);
});

check("Voice impostor, street witness and next shift",function(){
  saveData={ch:4,evolution:{levels:[0,0,2],seen:{Snake:1},quick:["Voice","Lure"]}};
  restart();
  const [nell,oren,bea,ivo]=people;
  for(const a of people)a.safe=99;
  Object.assign(p,{x:0,z:9});Object.assign(nell,{x:0,z:8});
  strike({a:nell,clean:true});progress=.24;finishFeed(false);
  const cast=()=>{evolution.quick(0);ui();elapsed+=.6;evolution.quick(0)};
  Object.assign(oren,{x:0,z:1,safe:0});
  cast();
  assert(oren.fear>0 && oren.memory && suspicion===14 && !streetPowers.drawn(oren));
  assert.match(speech.find(s=>s.a===oren).el.textContent,/Nell is right there/);
  const c=humanity.record();assert.equal(c.score,73);
  assert.equal(c.voiceRumour.listener,"Oren Pike");
  Object.assign(bea,{x:0,z:-2,chatting:true});
  Object.assign(ivo,{x:1,z:-2,chatting:true});
  chat={a:bea,b:ivo,t:3.45,step:1,lines:topics[0],heard:0};
  townTick(.03);assert.match(chat.lines[0],/Both sounded like Nell/);
  assert.notEqual(chat.lines,topics[0]);endChat();
  end("Home");$("play").onclick();humanity.talk(1,()=>{});
  assert.match($("line").textContent,/heard Nell call/);
  $("choices").children[0].onclick();assert(!humanity.record().voiceRumour);
});

check("Voice replacement, payment guards and found body",function(){
  saveData={ch:4,evolution:{levels:[0,0,2],seen:{Snake:1},quick:["Voice"]}};
  restart();
  for(const a of people)a.safe=99;
  const [nell,oren,bea,ivo,medic]=people;
  Object.assign(p,{x:0,z:10});Object.assign(nell,{x:0,z:9});
  strike({a:nell,clean:true});progress=.2;finishFeed(false);
  strike({a:medic,clean:true});finishFeed(false);
  assert.equal(borrowedVoice.price(),2);
  Object.assign(oren,{x:0,z:8});
  strike({a:oren,clean:true});finishFeed(true);
  assert.equal(borrowedVoice.price(),5);
  const key=()=>onkeydown({code:"Digit1",target:{}});
  const c=humanity.record();
  key();assert.equal(notice,"Nobody in earshot");
  Object.assign(ivo,{x:0,z:-6,safe:0});
  c.score=4;key();assert.equal(notice,"Need 5 humanity");assert.equal(c.score,4);
  c.score=5;key();ui();assert.match($("message").textContent,/Oren → Ivo · −5 humanity/);
  elapsed+=5;key();assert.equal(c.score,5);
  ui();pause();start();elapsed+=1;key();assert.equal(c.score,5);
  ui();elapsed+=1;key();assert.equal(c.score,0);assert(streetPowers.trusting(ivo));
  assert(!c.voiceRumour,"death alone does not expose a call");
  evidence=[oren];Object.assign(bea,{x:0,z:6,dir:PI});
  pedestrian(bea,.03);assert(bea.found.has(oren));
  evolution.update();assert(ivo.fear>0 && !streetPowers.drawn(ivo));
  assert(c.voiceRumour.dead && /body/.test(humanity.rumour(ivo.who)));
});

check("Voice short range, invalid targets and replay isolation",function(){
  saveData={ch:4,town:{night:3,missing:["Oren Pike"],known:[],spared:[]},
    evolution:{levels:[0,0,2],seen:{Snake:1},quick:["Voice"]}};
  restart();const old=localStorage.getItem(slot);chapterReplay=true;
  const [nell,replacement,bea,ivo,other]=people;
  Object.assign(p,{x:0,z:10});
  for(const a of people)a.safe=99;
  nell.gone=true;borrowedVoice.remember(nell,false);
  Object.assign(replacement,{x:0,z:-4,safe:0});
  const key=()=>{evolution.quick(0);ui()};
  key();assert.equal(notice,"Nobody in earshot","a route is not an identity");
  Object.assign(bea,{x:0,z:-4,safe:0});key();
  assert.match($("message").textContent,/Nell → Bea/,"reverse friendship");
  bea.fear=2;
  const guest=regulars.get(11);
  borrowedVoice.remember({who:guest,gone:true},false);
  Object.assign(ivo,{x:0,z:5,safe:0});Object.assign(other,{x:0,z:3,safe:0});
  elapsed+=1;key();assert.match($("message").textContent,/Etta → Ivo/);
  ivo.trip.warning=2;elapsed+=1;key();
  assert.match($("message").textContent,/Etta → Tamsin/);
  assert.equal(humanity.record().score,75,"new listener requires a fresh quote");
  elapsed+=1;key();assert(streetPowers.drawn(other));
  assert.equal(humanity.record().score,73);assert.equal(localStorage.getItem(slot),old);
  other.fear=3;evolution.update();assert(!streetPowers.drawn(other));
});

check("Voice indoor discovery and cathedral restrictions",function(){
  saveData={ch:4,evolution:{levels:[0,0,2],seen:{Snake:1},quick:["Pulse","Voice"]}};
  restart();
  const h=[...refuge.homes.values()][0];
  Object.assign(p,h.door);Object.assign(h,{roll:0,occupancy:.95});
  assert(refuge.enter() && refuge.inside);
  strike({a:people[0],clean:true});finishFeed(true);
  evolution.quick(1);assert.equal(notice,"Street only");refuge.leave();
  elapsed=h.discovery+.1;refuge.outside();assert(h.discovered);
  for(const a of people)a.safe=99;
  Object.assign(p,{x:0,z:7});Object.assign(people[0],{x:0,z:1,safe:0,alert:0,fear:0});
  evolution.quick(1);ui();elapsed+=.5;evolution.quick(1);
  assert(people[0].fear>0 && humanity.record().voiceRumour.dead);
  saveData.ch=5;restart();assert(cathedral.active);
  evolution.quick(1);assert.equal(notice,"Street only");
  assert.equal(evolution.bank().quick[0],"Pulse");
});

check("Voice audio, evidence and input safety",function(){
  saveData={ch:4,evolution:{levels:[0,0,2],seen:{Snake:1},quick:["Voice","Lure"]}};
  restart();
  const [nell,oren]=people;
  for(const a of people)a.safe=99;
  Object.assign(p,{x:0,z:10,yaw:0,dir:0,speed:0});
  Object.assign(oren,{x:0,z:3,safe:0,dir:PI});
  nell.gone=true;borrowedVoice.remember(nell,false);
  const c=humanity.record();
  evolution.quick(0);elapsed+=1;evolution.quick(0);
  assert.equal(c.score,75,"cannot spend before a visible quote");
  ui();elapsed+=.5;evolution.quick(1);
  assert(streetPowers.drawn(oren) && !borrowedVoice.confirming);
  evolution.quick(0);assert.equal(c.score,75,"never replace an active Lure");
  elapsed+=10;evolution.update();
  const hit=[];
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){}};
  const node=()=>({frequency:param,gain:param,connect(out){this.to=out;return out},
    start(t){hit.push(this)},stop(t){this.end=t}});
  Object.assign(sound,{ctx:{currentTime:0,createOscillator:node,createGain:node},
    tone:liveAudio.tone,out:liveAudio.out,master:{}});
  cathedral.imitate(nell.who);
  assert.equal(hit.length,3);assert(hit.every(n=>n.to.to===sound.master && n.end<=1));
  muted=true;evolution.quick(0);ui();elapsed+=.5;evolution.quick(0);ui();
  assert.equal(hit.length,3);assert.match($("message").textContent,/forgot my keys/);
  assert(streetPowers.trusting(oren));
  evidence.push({x:0,z:5,incident:{charged:0}});
  pedestrian(oren,.03);evolution.update();
  assert(oren.fear>0 && !streetPowers.drawn(oren) && !c.voiceRumour);
});

check("Shelter portraits and saved markings",function(){
  launch(1);
  for(const kind of ["cat","dog"]){
    namePet(kind);
    const [,input,coat,pattern,collar]=$("extra").children[0].children;
    input.value="Pepper";
    for(let i=0;i<5;i++)coat.onclick();
    for(let i=0;i<3;i++)pattern.onclick();
    collar.onclick();
    $("choices").children[0].onclick();
    const saved=JSON.parse(localStorage.getItem(slot));
    assert.deepEqual(saved.petLook,{coat:5,pattern:3,collar:1});
    assert.equal(saved.pet,kind);
    assert.equal(saved.name,"Pepper");
    showPet();
    assert.equal(pet.body.children[2].material.color.getHex(),0x704431);
    delete story.petLook;
    showPet();
    assert.equal(pet.body.children[2].material.color.getHex(),kind==="cat"?0xc26c34:0xab6a43);
  }
});

check("Wounded shortcut and stranded save",function(){
  for(const reload of [false,true]){
    launch(3);dismissAll();afterBite.begin();
    assert.equal(objectives()[0][0].label,"Home");
    Object.assign(p,{x:home.x+1.6,z:home.z});
    if(reload){
      story.change.step=4;
      story.change.answer="quiet";
      savePlace();
      saveData=JSON.parse(localStorage.getItem(slot));
      launch(3,true);
    }
    markerUI();
    assert.equal(current.action,"Unlock");
    storyAct();
    assert.equal($("choices").children[0].textContent,"Turn the key");
    $("choices").children[0].onclick();
    saveData=JSON.parse(localStorage.getItem(slot));
    launch(3,true);
    assert.equal(story.room,"flat");
    assert.equal(story.change.stage,1);
    assert.equal(objectives()[0][0].label,"Mirror");
    if(reload)assert.equal(story.change.answer,"quiet");
  }
});
