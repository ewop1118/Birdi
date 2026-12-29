// Memories run on the first street, isolated from the current hunt clock.
const echoes=(()=>{
  const tales=[
    ["1849","Brass fare","Oren Pike","Carry the sealed fare","The fare bears a name I heard at the lair. Sabine Vey. In the cholera winter she bought the night carriages and paid the drivers in years.","Follow Sabine","I see my own bite through her eyes. She was the thing that followed me home."],
    ["1876","Black ribbon","Bea Marlow","Find the bell rope","A ribbon on a bell rope. A man named Silas waits underneath. He was the last one she made.","Cut the rope","I cut too late. The bell speaks his name and he walks into daylight against his will. Sabine keeps the ash in a watch."],
    ["1898","Pocket watch","Ivo Lind","Take the watch","A list inside the case. Night workers, each trusted with a key, a route, a name. Someone has added my shift in fresh ink.","Steal the tongue","Sabine wants an heir with access to every street. I pocket the bell’s iron tongue. Without a voice, it cannot command me."]
  ];
  const locations=[[3,0],[-4,6],[4,-5]];
  const relic=new T.Group();
  relic.visible=false;
  extraGroups.push(relic);
  prop(relic,"block",0,.45,0,.48,.91,.52,0x543829);
  prop(relic,"block",0,.92,0,.64,.08,.6,0x906538);
  const token=prop(relic,"ball",0,1.13,0,.22,.21,.052,0xffcc68);
  const cart=new T.Group(), wheels=[], legs=[];
  cart.visible=false;extraGroups.push(cart);
  let oldStreet, walker, maker, beatAt=0;
  function build(){
    // Bake a separate historical layer with the shared city geometry builder.
    const from=positions.length;
    box(0,-.11,0,24,.2,70,0x363b3e);
    for(const s of [-1,1]){
      for(let z=-27;z<29;z+=5){
        const h=7+2*cos(z);
        box(s*9,h/2,z,5,h,5,0x493b37);
        box(s*9,h,z,5.4,.31,5,0x191d24);
        box(s*6.42,1,z,.15,2,1.26,0x291f21);
        for(let j=0;j<2;j++) for(const k of [-1,1])
          box(s*6.4,3+j*2,z+k*1.3,.14,1.14,.71,sin(j+z*k)>.27?0xffbd67:0x122130);
      }
      for(let z=-20;z<24;z+=8) {
        box(s*5.7,1.55,z,.1,3.1,.1,0x121720);
        box(s*5.7,3.26,z,.32,.44,.32,0xffc175);
        box(s*5.7,3.55,z,.51,.12,.51,0x1f2427);
      }
    }
    const geo=new T.BufferGeometry();
    for(const [name,source] of [["position",positions],["normal",normals],["color",colors]]){
      geo.setAttribute(name,new T.Float32BufferAttribute(source.slice(from),3));
      source.length=from;
    }
    oldStreet=new T.Mesh(geo,street);scene.add(oldStreet);
    prop(cart,"block",0,1.05,0,1.53,1.4,2.27,0x432630);
    prop(cart,"block",0,1.82,0,1.75,.16,2.43,0x16141c);
    prop(cart,"ball",0,1,-2.55,.69,.84,1.66,0x674532);
    prop(cart,"limb",0,1.43,-3.14,.47,.97,.46,0x593623).rotation.x=-.54;
    prop(cart,"ball",0,1.82,-3.55,.44,.46,.84,0x603b28);
    for(const s of [-1,1]){
      prop(cart,"block",s*.78,1.31,0,.05,.56,1.55,0xeeb762);
      prop(cart,"block",s*.34,.76,-1.62,.07,.09,1.62,0x885a37);
      prop(cart,"block",s*.12,2.1,-3.4,.09,.23,.09,0x412617);
      for(const e of [-1,1]){
        const hub=new T.Group();hub.position.set(s*.83,.49,e*.8);
        cart.add(hub);wheels.push(hub);
        for(let j=0;j<6;j++)prop(hub,"block",0,0,0,.09,.95,.08,0x151418).rotation.x=j*PI/6;
        legs.push(prop(cart,"limb",s*.21,.49,-2.52+e*.54,.13,.96,.15,0x493021));
      }
    }
    function figure(color,index){
      const model=person(color,false,index);
      prop(model.head,"limb",0,.32,0,.44,.046,.44,0x16171e);
      prop(model.head,"limb",0,.43,0,.29,.24,.29,0x26222a);
      prop(model.spine,"hips",0,-.14,.07,.55,.65,.42,color);
      prop(model.spine,"block",0,.6,-.136,.16,.18,.06,0xe5cfb0);
      return {model,speed:0,dir:PI};
    }
    walker=figure(0x483c2c,2); maker=figure(0x381c30,3);
  }
  const index=()=>saveData.recalled||0;
  function taste(a){
    if(index()<3 && a.who?.name===tales[index()][2]){
      saveData.echoSource=a.who.name;
      notify("An older memory · return home");
    }
  }
  function offer(){
    if(index()>=3 || story.lastMemory===town().night)return false;
    const name=tales[index()][1];
    if(story.echoSource)enter();
    else panel("Lost property","Something is wedged in the lining of my coat.",[
      ["Examine "+name,enter],["Leave it",()=>{story.lastMemory=town().night;humanity.finish()}]
    ]);
    return true;
  }
  function enter(){
    story.echoStep=0;
    room("echo");
  }
  function start(){
    if(!oldStreet)build();
    humanity.clear();
    city.visible=false;
    street.uniforms.mist.value=clothMaterial.uniforms.mist.value=.086;
    oldStreet.visible=cart.visible=true;
    const [x,z]=locations[index()];
    relic.position.set(x,0,z);
    token.material.color.setHex(index()===1?0x5b1231:0xffdc70);
    token.scale.set(index()===1?.09:.22,index()===1?.42:.21,.052);
    relic.visible=!story.echoStep;
    human.root.visible=false;
    p.model=walker.model;
    walker.model.root.visible=maker.model.root.visible=true;
    Object.assign(p,{x:0,z:15,dir:0,yaw:0});
    Object.assign(maker,{x:-3,z:-16});
    castOverride.push(maker);
    beatAt=0;
    say((story.echoSource||tales[index()][1])+" · Bracken Quay, "+tales[index()][0],5);
  }
  function clearLayer(){
    if(!oldStreet)return;
    relic.visible=false;
    oldStreet.visible=cart.visible=walker.model.root.visible=maker.model.root.visible=false;
    street.uniforms.mist.value=clothMaterial.uniforms.mist.value=S.fog;
    if(p.model===walker.model && human){p.model=human;human.root.visible=true;}
  }
  function advance(){
    const t=tales[index()],last=story.echoStep===1;
    panel("Bracken Quay · "+t[0],t[last?6:4],[[last?"Wake":"Follow the wheels",()=>{
      if(!last){story.echoStep=1;relic.visible=false;savePlace();return}
      story.recalled=index()+1;
      story.lastMemory=town().night;
      story.echoSource=null;
      humanity.finish();
    }]]);
  }
  function goals(){
    const t=tales[index()];
    return story.echoStep?goal(-3,-15,t[5],advance,t[5]):goal(locations[index()][0],locations[index()][1],t[1],advance,t[3]);
  }
  function tick(){
    token.rotation.y=roomTime*2;
    cart.position.set(-1.8,0,24-roomTime*3%49);
    for(const w of wheels)w.rotation.x=-roomTime*6;
    for(let i=0;i<legs.length;i++)legs[i].rotation.x=.47*sin(roomTime*9+i*PI);
    if(roomTime>beatAt){
      beatAt=roomTime+.48;
      sound.tone(127,49,.1,.11);
      sound.tone(164,55,.09,.085,.15);
    }
  }
  function moveOld(f,d){
    p.x=clamp(p.x+sin(f)*d,-5.1,5.1);
    p.z=clamp(p.z-cos(f)*d,-22,21);
  }
  return {offer,taste,start,clearLayer,goals,tick,moveOld};
})();
