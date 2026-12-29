// A cart, a busker and a couple who still have the kitchen light on.
// None of them changes the walking graph or the road clearance.
const afterHours=(()=>{
  const cart=new T.Group(), windowPair=new T.Group();
  extraGroups.push(cart,windowPair);
  cart.position.set(54.54,0,10.95);
  windowPair.position.set(-6.73,5.7,12);
  for(let i=0;i<7;i++){
    prop(cart,"block",0,1.97,(i-3)*.25,1.06,.12,.25,i%2?0x823334:0xeac27d);
    prop(cart,"ball",0,1.08,(i-3)*.16,.14,.09,.11,0xd29050);
  }
  prop(cart,"block",0,.63,0,.79,.74,1.63,0x22524e);
  for(const s of [-1,1]){
    prop(cart,"block",0,1.43,s*.72,.054,1.11,.055,0xb3915b);
    prop(cart,"ball",-.34,.31,s*.6,.13,.58,.58,0x141720);
    prop(cart,"block",-.38,.64,s*.48,.06,.23,.22,0xffbb5b);
  }
  prop(windowPair,"block",0,.5,0,.06,1.22,2.6,0xffb965);
  const arms=[];
  for(const s of [-1,1]){
    prop(windowPair,"ball",.08,.71,s*.52,.15,.39,.33,0x30212c);
    prop(windowPair,"block",.08,.16,s*.54,.16,.75,.48,0x251e29);
    arms.push(prop(windowPair,"limb",.13,.48,s*.29,.11,.63,.11,0x231b22));
  }
  const musician={x:-6.47,z:10.95,speed:0,dir:PI/2,model:person(0,false,{...defaultLook,hair:32,skin:3,cloth:6,outfit:8})};
  const rig=musician.model;
  extraGroups.push(rig.root);
  prop(rig.spine,"ball",-.09,.28,-.24,.31,.36,.14,0xab623b);
  prop(rig.spine,"ball",.07,.35,-.24,.25,.285,.14,0x975133);
  prop(rig.spine,"ball",-.04,.32,-.313,.115,.115,.02,0x251b1c);
  prop(rig.spine,"block",.29,.44,-.24,.51,.069,.065,0x613528).rotation.z=.37;
  const tune=[146.83,220,261.63,246.94,0,164.81,196,293.66,0,261.63,220,0,130.81,196,164.81,0];
  let last=-1;
  function tick(){
    const on=city.visible && (mode==="play" || mode==="story") && story?.ch!==3;
    cart.visible=on && dist(p,cart.position)<26;
    windowPair.visible=on && dist(p,windowPair.position)<25;
    const d=dist(p,musician);
    rig.root.visible=on && d<22;
    if(windowPair.visible){
      arms[0].rotation.x=-.9-.68*cos(elapsed*4);
      arms[1].rotation.x=.57+.88*sin(elapsed*2.3);
    }
    if(!rig.root.visible)return;
    pose(musician,0);
    rig.arms[0][0].rotation.x=1.24+.14*sin(elapsed*15);
    rig.arms[1][0].rotation.x=1.52;
    const n=Math.floor(elapsed/.37);
    if(n!==last && d<13 && sound.ctx && !muted && !storyLocked()){
      const hz=tune[n%tune.length];
      if(hz)sound.key(hz,sound.ctx.currentTime,.076*(1-d/13),.72,sound.master);
    }
    last=n;
  }
  return {tick};
})();
