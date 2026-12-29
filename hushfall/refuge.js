// A short, real-time intrusion. The hunt clock keeps running while the street
// is off camera. The resident can only be followed through their own door.
const refuge=(()=>{
  const stage=new T.Scene(),eye=new T.PerspectiveCamera(44,1,.05,30);
  stage.background=new T.Color(0x0c1019);
  const light=new T.PointLight(0xffbc76,2.4,10);
  light.position.set(-2.1,2.4,-1);
  stage.add(new T.HemisphereLight(0x939dcc,0x3b2b39,.85),light);
  const bar=document.createElement("div"),status=document.createElement("div");
  bar.id="refuge";bar.hidden=true;bar.append(status);document.body.append(bar);
  const controls=[];
  function button(text,act){
    const b=document.createElement("button");b.textContent=text;b.onclick=act;
    controls.push(b);bar.append(b);
  }
  let visit,rooms=[],resident,avatar;
  const names=["The reading room","A musician’s bedsit","The kitchen garden"];
  function build(n){
    const room=new T.Group();stage.add(room);
    const glow=new T.PointLight(0xff9e53,2.2,4);
    glow.position.set(-2.68,1.99,-1.7);room.add(glow);
    const wood=0x643f34,gold=0xb48246,ink=0x191a26,cream=0xe8cf9c;
    function block(x,y,z,w,h,d,c,glow=false){
      const b=new T.Mesh(cube,glow?new T.MeshBasicMaterial({color:c}):new T.MeshLambertMaterial({color:c}));
      b.position.set(x,y,z);b.scale.set(w,h,d);room.add(b);return b;
    }
    for(let i=0;i<24;i++)block(0,-.04,-2.95+i*.26,8,.08,.25,i%2?wood:0x53332b);
    const paint=[0x42505b,0x69404f,0x38615c][n];
    block(0,1.9,-3,8,3.8,.13,paint);
    for(const s of [-1,1]){
      block(s*4,1.9,0,.13,3.8,6,paint);
      block(s*4,.25,0,.19,.5,6,wood);
      for(let j=0;j<3;j++)block(s*(.85+j*.07),2.2,-2.75,.15,2.6,.26,0x651e37+j*0x080303);
    }
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)block((j-1)*.47,1.6+i*.54,-2.91,.43,.49,.08,0x526681,true);
    block(0,.02,.4,4.3,.03,3.5,0xa07653);
    block(0,.05,.4,4,.03,3.2,[0x712c39,0x283956,0x466040][n]);
    for(let i=-4;i<=4;i++)block(i*.4,.07,1.8,.16,.02,.16,gold).rotation.y=.77;
    function table(x,z,w,h,d){
      block(x,h,z,w,.12,d,wood);
      for(const s of [-1,1])for(const t of [-1,1])block(x+s*w*.42,h/2,z+t*d*.42,.1,h,.1,wood);
    }
    table(-2.65,-1.9,1.65,.86,1.1);
    block(-2.75,1.23,-1.85,.09,.72,.09,gold);
    block(-2.75,1.62,-1.85,.55,.43,.55,0xffc67b,true);
    block(-2.25,1,-1.7,.21,.18,.21,cream);
    for(let i=0;i<3;i++){
      block(-2.55+i*.65,2.45+(i%2)*.28,-2.87,.58,.72,.12,gold);
      block(-2.55+i*.65,2.45+(i%2)*.28,-2.79,.48,.62,.03,[ink,0x685444,0x68434b][i]);
    }
    if(n===0){
      for(let j=0;j<5;j++){
        block(2.65,.24+j*.58,-2.49,2.38,.1,.6,wood);
        for(let i=0;i<12;i++){
          const h=.28+.05*((i+j)%5);
          block(1.63+i*.18,.29+j*.58+h/2,-2.46,.16,h,.4,[0x892b2f,0x365a65,0xc59864,0x293245][(i+3*j)%4]);
        }
      }
      for(let i=0;i<6;i++)block(2.6,.1+i*.13,.3,.66,.12,.5,i%2?gold:ink).rotation.y=i*.16;
    }else if(n===1){
      block(2.6,.87,-2.3,2.45,1.74,.85,ink);
      for(let i=0;i<22;i++){
        block(1.55+i*.1,1,-1.69,.09,.08,.46,cream);
        if(i%7!==2&&i%7!==6)block(1.6+i*.1,1.07,-1.78,.06,.09,.25,ink);
      }
      table(2.5,-.9,1.2,.52,.6);
      for(let i=0;i<3;i++)block(2.2+i*.33,1.42,-1.82,.31,.54,.04,cream);
      block(-3,.24,.2,1.05,.45,.72,ink);block(-3,.53,.2,.9,.08,.6,gold);
    }else{
      block(2.64,.53,-2.3,2.5,1.06,1.1,0x8a6950);
      block(2.64,1.1,-2.3,2.6,.12,1.2,cream);
      for(let j=0;j<4;j++){
        const x=1.78+j*.55;
        block(x,1.34,-2.27,.41,.36,.41,0xa85535);
        for(let i=0;i<5;i++)block(x+.07*(i-2),1.72,-2.3,.1,.46+j*.06,.14,i%2?0x375b33:0x739348).rotation.z=(2-i)*.34;
      }
      table(2.55,.6,1.7,.8,1.45);block(2.55,.9,.6,1.55,.04,1.3,cream);
    }
    // Deep chair between the door and the room.
    block(-2.4,.42,1.25,1.75,.8,1,paint);
    block(-2.4,.89,1.75,1.75,1.75,.28,paint);
    for(const s of [-1,1])block(-2.4+s*.83,.68,1.25,.22,.86,1,wood);
    return room;
  }
  function figure(root){
    const clone=root.clone();
    clone.traverse(o=>{if(o.userData.part)o.visible=o.material!==outline});
    clone.visible=true;stage.add(clone);return clone;
  }
  function door(){
    if(mode!=="play"||cathedral.active||predator.high||victim||dragging||leap||predator.moving||evolution.bats)return;
    return journeys.arrivals.find(o=>o.quiet && !o.used && elapsed<o.until && dist(p,o.door)<2.35 && clear(p,o.door,.08));
  }
  function enter(){
    const guest=door();
    if(!guest)return false;
    guest.used=true;
    const a=guest.who, id=townsfolk.indexOf(a);
    const n=/library|printer|teacher|student/.test(a.job)?0:/piano|music|projection/.test(a.job)?1:/baker|fish|florist/.test(a.job)?2:a.name.length%3;
    rooms[n]??=build(n);rooms[n].visible=true;
    const personHere=person(0x643449,false,id>=0&&id<5?id:{...defaultLook,...(a.look||guest.style||strangerLook(a.name.length))});
    resident=figure(personHere.root);removeActor({model:personHere});
    avatar=figure(p.model.root);
    avatar.position.set(-.7,0,1.36);avatar.rotation.y=.4;
    visit={guest,n,left:21,hidden:false,company:Math.random()<.36,noise:p.crouch?.1:.5};
    resetInput();mode="refuge";$("hud").hidden=true;bar.hidden=false;
    sound.tone(170,72,.42,.09);draw(0);return true;
  }
  function leave(caught=false){
    if(!visit)return;
    const v=visit;visit=null;bar.hidden=true;rooms[v.n].visible=false;
    stage.remove(avatar,resident);avatar=resident=null;
    mode="play";$("hud").hidden=false;resetInput();resetView();
    if(caught){
      raise(25,"Seen inside",p,{charged:0,last:elapsed});
      cityWatch.clue(p,"discovery");
    }else notify("Back outside");
  }
  function hideHere(){
    if(!visit)return;
    visit.hidden=!visit.hidden;
    visit.noise+=.09;
    avatar.position.set(visit.hidden?-2.4:-.7,0,visit.hidden?.42:1.36);
    sound.tone(110,80,.18,.04);
  }
  function feed(){
    if(!visit)return;
    const {guest}=visit;
    const a=makePerson(0,1,routes[0][2],400+people.length,guest.who.look||strangerLook(77));
    Object.assign(a,guest.door,{who:guest.who,cried:true});
    people.push(a);victim=a;progress=S.spareMark;cleanHit=false;
    finishFeed(false);a.gone=true;a.model.root.visible=false;
    leave(true);notify("Fed inside · +26 blood · +25 suspicion");
  }
  function draw(dt){
    if(!visit)return;
    if(document.hidden || innerHeight>innerWidth)dt=0;
    const v=visit;
    elapsed+=dt;hunger+=S.rise*dt;v.left-=dt;
    if(elapsed>=S.night||hunger>=100){leave();end(elapsed>=S.night?"Sunrise":"Starved");return}
    const footsteps=v.company&&v.left<15;
    if(footsteps && (!v.step || elapsed>=v.step)){
      sound.step(false,true);
      v.step=elapsed+.63;
    }
    if(v.hidden){
      v.noise=Math.max(0,v.noise-dt*.08);
      suspicion=Math.max(0,suspicion-dt*.85);
      exposure=Math.max(0,exposure-dt);
    }else v.noise+=dt*(footsteps?.25:.105);
    if(v.noise>=1 || v.left<=0)return leave(true);
    resident.position.set(.55,.014*sin(v.left*2),-1.2);
    resident.rotation.y=v.hidden?-.6:sin(v.left*.45);
    eye.aspect=cam.aspect;eye.position.set(.4,3.1,Math.max(6,8/eye.aspect));eye.lookAt(0,1.3,0);eye.updateProjectionMatrix();
    renderer.render(stage,eye);
    status.textContent=v.guest.who.name+" · "+names[v.n]+" · "+Math.ceil(v.left)+"s · "+(footsteps?"Footsteps! ":"")+(v.hidden?"Hidden":"Noise "+Math.round(v.noise*100)+"%")+" · Suspicion "+Math.ceil(suspicion);
    controls[0].textContent=(v.hidden?"Step out":"Hide")+" [H]";
  }
  button("Hide [H]",hideHere);button("Feed [F] +25 suspicion",feed);button("Leave [E]",()=>leave());
  function key(code){
    if(code==="KeyH")hideHere();
    if(code==="KeyF")feed();
    if(code==="KeyE"||code==="Escape")leave();
  }
  return {door,enter,draw,key,leave};
})();
