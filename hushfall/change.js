// Chapter III stays human. Only the last choice at the mirror opens First Hunger.
const afterBite=(()=>{
 const state=()=>story?.ch===3&&story.change;
 let beat=0,drop=0;
 function begin(){
   story.petLost=true;
   story.change={step:tracks.length-2,stage:0};
   room("wounded");
 }
 function street(){
   Object.assign(p,tracks.at(-1),{yaw:0,dir:0});
   clearBlood();spotMesh.visible=true;
   beat=drop=0;
   const a=storyActors[2];
   Object.assign(a,tracks[11],{dir:PI,speed:0});
   castOverride.push(a);
   say("Get home. One street at a time.",5);
 }
 function tick(){
   const i=state().step,a=storyActors[2],late=i<=5;
   a.model.root.visible=i>=10&&i<=12;
   a.dir=angle(a,p);
   // The watcher retreats at the next turning. A second glimpse copies your limp.
   const reflection=i===9&&dist(p,tracks[9])<5&&sin(roomTime*6)>-.36;
   const shadow=i<=3&&i>0;
   const target=reflection?{x:p.x,z:13.15}:shadow?plus(p,p.dir+PI,3.1):tracks[5];
   Object.assign(shadeActor,target,{dir:reflection?PI-p.dir:shadow?p.dir:angle(target,p),speed:reflection||shadow?p.speed:0});
   shadeActor.model.root.visible=reflection||shadow||(i===6&&dist(target,p)>8);
   p.lit=lightAt(p);
   if(roomTime>drop&&p.speed>.2){
     drop=roomTime+(reduced?4:1.25);
     splat(p.x,.027,p.z,reduced?.035:.1,.012,reduced?.035:.085);
   }
   if(roomTime>beat){
     beat=roomTime+(late?.58:i<11?.72:1.02);
     sound.tone(85,35,.16,i<11?.26:.11);
     sound.tone(64,32,.12,.11,.16);
     if(late&&i===2)sound.tone(101,45,.11,.13,.33,"sine",.8);
     if(i===8)sound.puff(900,.54,.065);
   }
   const veil=$("dread").style;
   veil.boxShadow="inset 0 0 "+(42+28*sin(roomTime*4))+"px #35092199";
   veil.background=i<11?"rgba(255,212,165,"+clamp(p.lit*.19,0,.19)+")":"";
   veil.backdropFilter=i<11&&p.lit>.52?"blur(.7px)":"";
 }
 function poseWeak(){
   const s=state();if(!s)return;
   const t=roomTime,shaking=s.step===0&&dist(p,tracks[0])<2;
   const limp=sin(5*t)*Math.min(1,p.speed);
   const m=p.model;
   m.spine.rotation.x-=.22+.12*limp;
   m.spine.rotation.z+=.1*limp+(s.step<5?.13*sin(2*t):0);
   m.arms[0][0].rotation.x=1.12;
   m.arms[0][0].rotation.z=-.42;
   m.arms[0][1].rotation.x=1.91;
   if(shaking)m.arms[1][0].rotation.x=1.37+.09*sin(t*29);
 }
 function arrive(i){
   const s=state();
   if(i!==s.step)return;
   const next=()=>{s.step--;savePlace()};
   if(i===11)return panel("A familiar face","“Is that your blood? Are you all right?”",[
     ["Ask for help",()=>{s.answer="help";next();say("“A woman bit you? Come on. You’ve had a fall. Sleep it off.”",7)}],
     ["Keep walking",()=>{s.answer="quiet";next();say("“You always say you’re fine.”",5)}]]);
   if(i===9)say("For half a second my reflection stays behind.",5);
   if(i===8)say("A voice in the drain. “I can still see you.”",5);
   if(i===7){sound.nightSound(1);say("A dog hits the other side of a gate.",4)}
   if(i===6)say("Grey coat. Across the junction.",4);
   if(i===4)say("I ask the night porter to call for help. He taps his temple and shuts the hatch.",6);
   if(i===2)say("Two hearts through the brick. One fast, one slow.",5);
   if(!i)return panel("Friday Street","The key chatters against the plate. I have to steady my wrist with my other hand.",[["Turn the key",()=>{
     sound.tone(760,135,.1,.13);sound.tone(285,53,.19,.18,.31);
     s.stage=1;room("flat");say("Bolt across. Chain on. Still breathing.",5);
   }]]);
   next();
 }
 function goals(){
   const i=state().step,o=tracks[i];
   return goal(o.x,o.z,i?"Home":"Unlock",()=>arrive(i),"Get home");
 }
 return {begin,street,tick,poseWeak,goals,state};
})();
