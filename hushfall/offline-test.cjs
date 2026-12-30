// Node-only service-worker lifecycle harness with persistent storage and a severable origin.
// Run with --stamp after editing a release. The game needs no build step.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const read=n=>fs.readFileSync(n,"utf8"),base="https://example.test/Birdi/hushfall/";
const html=read("index.html"),manifest=JSON.parse(read("manifest.webmanifest"));
const names=new Set(["index.html",...Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g),m=>m[1].replace(/^\.\//,"")),...manifest.icons.map(i=>i.src)]);
for(const n of names)if(n.endsWith(".css"))
  for(const [,src] of read(n).matchAll(/url\(["']?([^"')]+)["']?\)/g))names.add(src.replace(/^\.\//,""));
const hashes={};
for(const n of names){
  assert(/^[\w.-]+$/.test(n),n);
  hashes[n]=require("node:crypto").createHash("sha256").update(fs.readFileSync(n)).digest("base64");
}
let code=read("sw.js");
if(process.argv.includes("--stamp")){
  const version=html.match(/Build (\d+)/)[1];
  const id=require("node:crypto").createHash("sha256").update(JSON.stringify(hashes)).digest("hex").slice(0,12);
  code=code.replace(/const release="[^"]+"/,'const release="'+version+'-'+id+'"')
    .replace(/const assets=\{[^;]*\};/,"const assets="+JSON.stringify(hashes,null,2)+";");
  fs.writeFileSync("sw.js",code);
}
assert.deepEqual(JSON.parse(code.match(/const assets=(\{[^;]*\});/)[1]),hashes,"stale or incomplete release");
let online=true,broken="three.min.js",requests=0;
const storage=new Map(),events=[];
const caches={
  async open(n){
    if(!storage.has(n))storage.set(n,new Map());
    const c=storage.get(n);
    return {match:async k=>c.get(k)?.clone(),put:async(k,r)=>c.set(k,r)};
  },
  keys:async()=>[...storage.keys()],delete:async n=>storage.delete(n)
};
function boot(source=code){
  const listeners={},client={url:base,postMessage:m=>events.push(m)};
  const self={registration:{scope:base},clients:{claim(){},matchAll:async()=>[client]},addEventListener:(k,f)=>listeners[k]=f,
    skipWaiting:async()=>{events.push({type:"approved"})}};
  vm.runInNewContext(source,{self,caches,URL,Response,crypto,btoa,fetch:async url=>{
    requests++;
    assert(online,"Unexpected network request");
    const n=url.slice(base.length);
    return new Response(n===broken?Buffer.from("wrong build"):fs.readFileSync(n));
  }});
  return (type,path)=>{
    let job;
    listeners[type]({request:{method:"GET",url:base+path},source:client,data:path,
      respondWith:p=>job=p,waitUntil:p=>job=p});
    assert(job,type+" "+path);return job;
  };
}
// Start isolated game contexts, sharing only device storage. Only the worker supplies HTML and scripts.
const storyStore=new Map();
let transfer;
async function play(reload){
  const worker=boot(),page=await (await worker("fetch",reload?"index.html?launch=2":"")).text();
  const sandbox={console,performance,assert,navigator:{},innerWidth:844,innerHeight:390,addEventListener(){},requestAnimationFrame(){},
    getComputedStyle:()=>({getPropertyValue:()=>"0px"}),localStorage:{
      getItem:k=>storyStore.get(k)??null,setItem:(k,v)=>storyStore.set(k,v),removeItem:k=>storyStore.delete(k)
    }};
  const ctx=vm.createContext(sandbox);
  const harness=read("regression.cjs");
  vm.runInContext(harness.slice(harness.indexOf("function element()"),harness.indexOf("function check("))+
    'const els={};window=globalThis;document={fonts:{load:()=>Promise.resolve([])},body:element(),documentElement:element(),createElement:element,getElementById:id=>els[id]??=element(),querySelectorAll:()=>[]}',ctx);
  for(const [,n] of page.matchAll(/src="([^"]+)"/g)){
    vm.runInContext(await (await worker("fetch",n)).text(),ctx,{filename:n});
    if(n==="three.min.js")sandbox.THREE.WebGLRenderer=class{domElement={};setSize(){}render(){}};
    if(n==="audio.js")vm.runInContext('for(const k in sound)if(typeof sound[k]==="function")sound[k]=()=>{};sound.city={gain:{}}',ctx);
  }
  let reloaded=0;
  Object.assign(sandbox,{Blob,URL:{createObjectURL:blob=>transfer=blob},setTimeout(){},confirm:()=>true,location:{reload:()=>reloaded++}});
  const button=id=>sandbox.document.getElementById(id);
  vm.runInContext("front();frame(0)",ctx);
  if(!reload){
    vm.runInContext("assert(!muted && !reduced && !lightMode() && !walkStick())",ctx);
    for(const id of ["audio","gore","lightMode","walkStick"])button(id).onclick();
  }else{
    vm.runInContext("assert(muted && reduced && lightMode() && walkStick())",ctx);
    assert.equal(button("audio").textContent,"Sound off");
    assert.equal(button("gore").textContent,"Reduced blood on");
  }
  if(reload===2){
    // Continue the old hunt restored by the preceding session. Take a
    // delivery, mark it and transfer the campaign with a new loadout.
    vm.runInContext(`{
      $("begin").onclick();assert.equal(mode,"play");
      assert(!saveData.whistle && !evolution.knows("Hush"));
      evolution.learn("Snake");evolution.learn("Pulse");
      evolution.bank().quick=["Pulse","Hush","Lure"];
      saveData.whistle={step:"done",branch:"press",when:"night0"};
      const parcel=whistle.target();Object.assign(p,{x:parcel.x,z:parcel.z});
      atlas.show(true);
      const card=document.body.children.find(o=>o.id==="atlas").children[3];
      const pick=label=>card.children.find(b=>b.textContent?.endsWith?.(label)).onclick();
      pick("Take delivery");pick("Mark route");pause();
      assert(saveData.whistle.follow && saveData.whistle.step==="deliver");
    }`,ctx);
    transfer=null;button("exportStory").onclick();assert(transfer instanceof Blob);
    storyStore.delete("hushfall.quay.1");
    const f=button("saveFile");f.files=[transfer];await f.onchange();assert.equal(reloaded,1);
    return;
  }
  if(reload===3){
    vm.runInContext(`{
      $("begin").onclick();assert.equal(mode,"play");
      assert.equal(saveData.whistle.branch,"press");
      const destination=whistle.target();
      atlas.show();
      assert(document.body.children.find(o=>o.id==="atlas").children[1].children.some(
        b=>b.textContent?.startsWith?.("Clear route · "+destination.name)));
      atlas.close();
      const cost=hunger;$("quick2").onclick();
      assert(streetPowers.silent() && hunger===cost+4);
      assert.equal(evolution.bank().quick[2],"Lure");
      evolution.learn("Calm");evolution.bank().quick[2]="Voice";
      for(const a of people)a.safe=99;
      const [speaker,listener]=people;
      borrowedVoice.remember(speaker,false);speaker.gone=true;
      Object.assign(p,{x:0,z:9});Object.assign(listener,{x:0,z:-6,safe:0});
      const score=humanity.record().score;
      $("quick3").onclick();ui();assert($("message").textContent.includes("−2 humanity"));
      elapsed+=.5;$("quick3").onclick();
      assert(streetPowers.drawn(listener) && reduced && muted);
      assert.equal(JSON.parse(localStorage.getItem(slot)).conscience.score,score-2);
      tick(.033);ui();renderNight();
    }`,ctx);
    console.log("PASS legacy hunt, transferred parcel route, quick powers and device preferences");
    return;
  }
  vm.runInContext((reload?
    '$("begin").onclick();assert.equal(story.room,"wounded");assert.equal(story.change.step,12);assert.equal(story.ch,3);storyFrame(.033);':
    'launch(3);dismiss();afterBite.begin();markerUI();storyAct();for(let i=0;i<900&&walkTo;i++)storyStep(1/30);assert.equal(story.change.step,12);savePlace();'),ctx);
  if(!reload){
    vm.runInContext("saveLook()",ctx);
    button("exportStory").onclick();
    assert(transfer instanceof Blob);
  }else{
    const f=button("saveFile"),key="hushfall.quay.1",old=JSON.stringify({ch:4,room:"hunt",served:[true,false,true,false]});
    storyStore.set(key,old);
    f.files=[new Blob(["broken"])];await f.onchange();assert.equal(storyStore.get(key),old);
    sandbox.confirm=()=>false;
    f.files=[transfer];await f.onchange();assert.equal(storyStore.get(key),old);
    sandbox.confirm=()=>true;
    await f.onchange();assert.equal(JSON.parse(storyStore.get(key)).change.step,12);assert.equal(reloaded,1);
    button("restoreStory").onclick();assert.equal(storyStore.get(key),old);assert.equal(reloaded,2);
    console.log("PASS export, malformed file, cancel, import and restore");
  }
}
(async()=>{
  let worker=boot();
  await assert.rejects(worker("install"),/mismatch/);
  assert(!events.some(m=>m.type==="ready"));
  broken=null;await worker("install");
  assert.equal(events.at(-1).count,names.size);await worker("activate");
  assert.equal(events.at(-1).type,"ready");
  online=false;const before=requests;
  worker=boot();
  for(const n of names)assert.deepEqual(Buffer.from(await (await worker("fetch",n)).arrayBuffer()),fs.readFileSync(n));
  for(let session=0;session<4;session++)await play(session);
  assert.equal(requests,before);
  console.log("PASS offline restart, play, save and reload from",names.size,"verified files");
  const c=[...storage.values()][0];c.delete(base+"style.css");
  await assert.rejects(worker("message","verify"));assert.equal(events.at(-1).type,"error");
  online=true;await worker("message","verify");assert.equal(events.at(-1).type,"ready");
  const next=boot(code.replace('const release="','const release="next-'));
  await next("install");assert.equal(storage.size,2);assert(!events.some(m=>m.type==="approved"));
  await next("message","activate");assert.equal(events.at(-1).type,"approved");
  await next("activate");assert.equal(storage.size,1);assert(storyStore.has("hushfall.quay.1"));
  console.log("PASS partial installation, eviction, repair, consent and upgrade");
})().catch(e=>{console.error(e);process.exitCode=1});
