// Loaded after the game. Transfer only Hushfall data, never other Pages apps.
(()=>{
  const el=id=>document.getElementById(id), dialog=el("offlinePanel");
  const notice=text=>el("saveNotice").textContent=text;
  const backup="hushfall.previous.1", keys=[lookSlot,"hushfall.feedScenes.1","hushfall.lastStart",slot];
  function snapshot(){
    return JSON.stringify({format:"Hushfall",version:1,values:keys.map(k=>localStorage.getItem(k))});
  }
  function unpack(raw){
    const {format,version,values}=JSON.parse(raw,(key,value)=>{
      if(["__proto__","constructor","prototype"].includes(key))throw Error();
      return value;
    });
    if(format!=="Hushfall"||version!==1||!Array.isArray(values)||values.length!==keys.length||
       values.some(v=>v!==null&&typeof v!=="string"))throw Error();
    const [appearance,scenes,recent,data]=values;
    if(appearance&&!Number.isInteger(JSON.parse(appearance)?.skin))throw Error();
    if(scenes!==null&&!["on","off"].includes(scenes))throw Error();
    if(recent&&!Array.isArray(JSON.parse(recent)))throw Error();
    const s=JSON.parse(data,(k,v)=>{
      if(["__proto__","constructor","prototype"].includes(k))throw Error();
      return v;
    });
    if(![1,2,3,3.5,4,4.5,5].includes(s?.ch)||
      (s.ch<4&&typeof s.room!=="string")||
      (s.served&&!Array.isArray(s.served))||
      (s.change&&(!Number.isInteger(s.change.stage)||s.change.stage<0||s.change.stage>13)))throw Error();
    return {values,ch:s.ch};
  }
  function apply(values){
    keys.forEach((k,i)=>values[i]===null?localStorage.removeItem(k):localStorage.setItem(k,values[i]));
  }
  function load(raw){
    let incoming;
    try{incoming=unpack(raw)}catch{return notice("This isn’t a valid Hushfall save. Nothing changed.")}
    if(!confirm("Load chapter "+incoming.ch+" and reopen Hushfall? Your current save will be backed up on this device."))return;
    try{
      const old=snapshot();
      if(localStorage.getItem(slot))localStorage.setItem(backup,old);
      try{apply(incoming.values)}catch(e){apply(JSON.parse(old).values);throw e}
      // Prevent pagehide from writing the outgoing hunt over the imported one.
      chapterReplay=true;
      location.reload();
    }catch{notice("Import failed. Check available storage and try again.")}
  }
  el("manageOffline").onclick=()=>{
    notice("");
    try{el("restoreStory").hidden=!localStorage.getItem(backup)}catch{notice("Device storage is blocked.")}
    dialog.showModal();
  };
  dialog.addEventListener?.("keydown",e=>e.stopPropagation());
  el("closeOffline").onclick=()=>dialog.close();
  el("exportStory").onclick=()=>{
    try{
      const raw=snapshot();unpack(raw);
      const a=document.createElement("a");
      a.href=URL.createObjectURL(new Blob([raw],{type:"application/json"}));
      a.download="Hushfall-"+new Date().toISOString().slice(0,10)+".json";
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      notice("Keep the JSON file in Files. If a preview opens, tap Share → Save to Files.");
    }catch{notice("No readable campaign found. Start or continue a story first.")}
  };
  el("restoreStory").onclick=()=>load(localStorage.getItem(backup));
  const file=el("saveFile");
  el("importStory").onclick=()=>{file.value="";file.click()};
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    if(f.size>10*1024*1024)return notice("That file is too large.");
    try{load(await f.text())}catch{notice("Couldn’t read that file.")}
  };

  // File URLs and restricted web views may not expose the worker API.
  const sw=navigator.serviceWorker, progress=el("downloadProgress"), update=el("applyRelease");
  const status=text=>el("downloadState").textContent=text;
  const fail=()=>{progress.hidden=true;status("Offline files incomplete · Check connection and storage, then retry")};
  let registration,approved=false;
  function verify(){
    if(!registration)return;
    if(registration.waiting&&sw.controller){
      progress.hidden=true;update.hidden=false;status("Update ready · Reopen when you’re ready");return;
    }
    if(!registration.installing&&sw.controller&&registration.active===sw.controller)sw.controller.postMessage("verify");
  }
  async function start(){
    if(!sw||!window.isSecureContext)return status("Offline installation needs HTTPS and service workers");
    try{
      registration=await sw.register("./sw.js",{scope:"./",updateViaCache:"none"});
      registration.onupdatefound=()=>{
        const worker=registration.installing;
        if(!worker)return;
        worker.onstatechange=()=>{
          if(worker.state==="redundant")fail();
          if(worker.state==="installed"||worker.state==="activated")setTimeout(verify,0);
        };
      };
      registration.onupdatefound();verify();
      sw.ready.then(verify);
    }catch{fail()}
  }
  if(sw){
    sw.addEventListener("message",e=>{
      const m=e.data;if(m?.app!=="hushfall")return;
      if(m.type==="progress"){
        progress.hidden=false;progress.max=m.total;progress.value=m.count;
        status("Saving offline · "+m.count+" / "+m.total);
      }else if(m.type==="error")fail();
      else if(m.type==="ready"&&e.source===sw.controller&&!registration?.waiting&&!registration?.installing){
        progress.hidden=true;status("Ready to play offline");
      }
    });
    sw.addEventListener("controllerchange",()=>{if(approved)location.reload();else verify()});
    update.onclick=()=>{
      if(!registration?.waiting)return verify();
      approved=true;
      registration.waiting.postMessage("activate");
    };
    const check=()=>registration?registration.update().then(verify,verify):start();
    addEventListener("online",check);
    document.addEventListener("visibilitychange",()=>{if(!document.hidden&&navigator.onLine)check()});
    setInterval(()=>{if(navigator.onLine&&!document.hidden)check()},3600000);
  }
  el("retryOffline").onclick=()=>{dialog.close();status("Checking offline files…");start()};
  start();
})();
