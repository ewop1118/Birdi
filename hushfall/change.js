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
   if(s.stage>0){
     if(s.stage>=9)p.model.spine.rotation.x-=.46;
     return;
   }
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
   if(state().stage){
     const [x,z,label,task]=events[state().stage];
     return goal(x,z,label,interact,task);
   }
   // Manual shortcuts and older saves can reach Friday Street out of order.
   // Keep the guided route intact until the player actually reaches the flat.
   const s=state(),o=tracks[s.step];
   if(s.step===0 || dist(p,home)<4){
     const door=goal(home.x,home.z,"Unlock",()=>{
       if(state()!==s || s.stage || dist(p,home)>2)return;
       s.step=0;
       arrive(0);
     },"Unlock the front door");
     door[0][0].r=2;
     door[0][0].stop=1.3;
     return door;
   }
   const i=s.step;
   return goal(o.x,o.z,"Home",()=>arrive(i),"Get home");
 }
 const events=[null,
   [-4.35,.08,"Mirror","Check the bite"],[-4.35,.08,"Wash","Clean the wound"],
   [4,-1,"Fridge","Try to eat"],[-1.3,-1.6,"Call Bea","Tell someone"],
   [-3.53,-.48,"Bed","Get some sleep"],[.35,-2.38,"Curtains","Find out what time it is"],
   [4,-1,"Breakfast","Try to keep something down"],[-2.9,.33,"Clock in","Get through the shift"],
   [-4.35,.08,"Mirror","Get to the mirror"],[-4.35,.08,"Look closer","Follow the veins"],
   [-4.35,.08,"Open mouth","Check my teeth"],[-4.35,.08,"Listen","Find the last heartbeat"],
   [4.7,1.2,"Leave","Decide what to do"]];
 const lines=["","Two little wells. One fills again as I watch. Behind me in the glass the door is still bolted.",
   "Water hits the porcelain like stones. The holes have closed. The towel comes away pink.",
   "One mouthful. My stomach folds and I’m on the floor with my cheek against the cool enamel.",
   "“The woman again? You need sleep. You were talking about footsteps for a week before this.”",
   "I dream I’m scratching at my own window. Someone inside is wearing my face.",
   "Half past three. A stripe of sun across my hand burns like a stove. Upstairs, somebody turns a page. I hear every fibre tear.",
   "The milk tastes of pennies. I hear the clock at work from here.",
   "“Christ, you’re grey. Sit down.” I watch the pulse in her throat instead. My hand closes on the edge of the counter.",
   "The pipes fall quiet. My breath clouds the glass. Black threads branch beneath my eyes.",
   "A red ring closes round each pupil. The grout in the darkest corner comes into focus.",
   "My tongue catches on one sharp point. Then another. The face in the glass is going away.",
   "No fridge. No pipes. No pulse in my wrist. A single heart under the window.",
   "I could follow that sound. Or turn away from it and find something smaller."];
 function advance(n){
   const s=state();s.stage=n;beat=0;
   if(n===3)story.washed=true;
   if(n===6||n===9)return room("flat");
   if(n===8)return room("bar");

   savePlace();
 }
 function hunt(resist){
   story.firstInstinct=resist?"resist":"follow";
   delete story.change;
   Object.assign(story,{ch:3.5,hungerNight:1,phase:"out",ache:92,done:{woke:1,door:1,ate:1},from:"home",carrying:false,fed:false,petted:false});
   story.notes??={};story.close??=[2,2,2,2];
   room("hunger");
   say(resist?"I hold the rail until the footsteps pass. Something stirs by the drain.":"I follow the sound. It’s coming from the drain.",6);
 }
 function interact(){
   const n=state().stage;
   let buttons=[["Continue",()=>advance(n+1)]];
   if(n===7)buttons=[["Try work",()=>advance(8)],["Call in sick",()=>{story.sickShift="away";advance(9)}]];
   if(n===8)buttons=[["Step away",()=>{story.sickShift="back";advance(9)}],["Admit the hunger",()=>{story.sickShift="told";advance(9)}]];
   if(n===13)buttons=[["Give in",()=>hunt(false)],["Resist",()=>hunt(true)]];
   panel(n===8?"Dolores":n<6?"Before dawn":n<9?"Monday afternoon":"Monday night",lines[n],buttons);
 }
 // The player's own head, including the custom hairstyle, seen from the glass.
 let rig,marks=[],flesh=[];
 function restore(){
   for(const [part,c] of flesh)part.material.color.setHex(c);
   for(const m of marks)m.removeFromParent();
   for(const m of marks)m.material.dispose();
   rig=null;flesh=[];marks=[];
 }
 function view(){
   const s=state();
   if(!s){if(rig)restore();return}
   const n=s.stage;
   if(rig!==p.model){
     restore();rig=p.model;
     rig.body.traverse(o=>{if(o.material?.color.getHex()===skinTones[look.skin])flesh.push([o,skinTones[look.skin]])});
     for(const side of [-1,1]){
       const mark=(at,x,y,w,h,c,tilt=0)=>{
         const m=prop(rig.head,"block",x*side,y,-.144,w,h,.012,c);
         m.rotation.z=tilt*side;m.userData.at=at;marks.push(m);
       };
       mark(9,.088,.139,.006,.045,0x332439,.52);
       mark(9,.089,.104,.005,.04,0x493452,-.55);
       mark(10,.052,.176,.021,.021,0xee3121);
       mark(11,.031,.05,.015,.037,0xfff4cf);
     }
   }
   for(const [part,c] of flesh)part.material.color.setHex(mixColor(c,0xb6c7d1,.035*n));
   for(const m of marks)m.scale.z=n>=m.userData.at?.012:0;
   for(const m of marks)if(m.userData.at===11)m.scale.y=n>=12?.054:.029;
   for(const m of marks){if(n<m.userData.at)m.removeFromParent();else if(!m.parent)rig.head.add(m)}
   show($("storyLabel"),"text",n<6?"Before dawn":n<9?"Monday · Late afternoon":"Monday · After dark");
   if(!n)return;
   show($("time"),"text","Hunger "+"▰".repeat(n)+"▱".repeat(13-n));
   if(n>=6&&n<=7)$("dread").style.background="rgba(255,207,130,.16)";
   if(n>=9&&n<=11)$("dread").style.background="rgba(67,114,171,"+(.12+.07*sin(roomTime*3))+")";
   if(n>=12)$("dread").style.background="";
   if(roomTime>=beat&&!storyLocked()){
     beat=roomTime+(n===12?1.5:2-n*.1);
     sound.tone(81,39,.22,.14,0,"sine",n===12?.7:0);
     if(n<12)sound.tone(146-n*5,110-n*3,1.25,.029,0,"triangle");
   }
   if(n>=9&&n<=12&&dist(p,{x:-4.35,z:.08})<1.34){
     rig.root.rotation.y=PI;
     rig.root.updateMatrixWorld(true);
     const v=rig.head.getWorldPosition(new T.Vector3());v.y+=.12;
     cam.position.copy(v);cam.position.z+=.78;cam.lookAt(v);
     if(n===12)$("dread").style.background="rgba(13,32,42,.78)";
   }
 }
 return {begin,street,tick,poseWeak,goals,state,view,restore};
})();
