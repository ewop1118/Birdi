// The ledger remembers deeds separately from what a witness still recalls.
const humanity = (() => {
  const absent = i => saveData.conscience?.seats ? saveData.conscience.seats[i]===null : town().missing.includes(townsfolk[i].name);
  const lines = [
    "The candle went out when you leaned in. I never felt you breathe.",
    "Your photograph came off the press all wrong. Your eyes caught the flash like a cat’s.",
    "You snagged my sleeve. Let me see those nails, dear.",
    "I used to hear your pulse when you leaned on the piano. Tonight I hear the pipes."
  ];
  const favors = [
    "I’ll leave the side gate open. Come before the bells.",
    "I can lose one photograph before the morning edition.",
    "Give me that coat. We’ll turn the cuffs inside out.",
    "I’ll play loud enough to cover your footsteps."
  ];
  function record() {
    return saveData.conscience ??= {score:75,relations:{},history:[],services:[],strain:0};
  }
  function deed(name,death) {
    const c=record();
    c.history.push({night:town().night,name,fate:death?"killed":"spared"});
    c.score=clamp(c.score+(death?-12:2),0,100);
    if (death) {
      c.services.push(name);
      c.relations[name]="lost";
    } else c.relations[name]="victim";
  }
  function morningReport() {
    const c=record();
    for (const a of people) if (a.who && (a.dead || a.spared)) deed(a.who.name,!!a.dead);
    c.due=true;
    c.strain=0;
    return "<p>Humanity "+c.score+" / 100 · Next shift at "+jobs[jobIndex()].name+"</p>";
  }
  function begin(retry=false) {
    const c=record();
    regulars.assign();
    c.due=false;
    if (retry) c.strain=0;
    Object.assign(saveData,{
      ch:4.5,room:"bar",position:null,night:town().night,
      served:locals.slice(0,4).map((_,i)=>absent(i)),torchScare:true,
      met:saveData.met || [true,true,true,true],
      trust:saveData.trust || [2,2,2,2],event:99
    });
    launch(4.5,true);
    const missing=locals.slice(0,4).filter((_,i)=>absent(i)).map(o=>o.name);
    say(missing.length?"No orders tonight from "+missing.join(", ")+". Their doors are locked.":"The door goes again. Keep my hands steady.",5);
  }
  function talk(i,done) {
    if(regulars.seat(i)>=10)return regulars.guest(i,done);
    const c=record(), name=townsfolk[i].name, old=c.relations[name];
    const difficulty=Math.min(8,town().night+evolution.level(0)+evolution.level(1)+evolution.level(2));
    const bond=(story.trust[i]||0)+(story.close?.[i]||0);
    const wary=old==="victim" && town().spared.includes(name);
    function answer(relation,reply,cost) {
      c.strain+=cost;
      c.relations[name]=relation;
      panel(locals[i].name,reply,[["Finish the order",done]]);
    }
    panel(locals[i].name,wary?"I remember your mouth on my neck. Give me a reason to stay.":lines[i],[
      ["Tell the truth",()=>{
        const friend=old==="ally" || (!wary && bond+c.score/25>=difficulty*.55 && old!=="enemy");
        answer(friend?"ally":"enemy",friend?favors[i]:"I’m writing this down. Someone has to believe me.",friend?0:4);
      }],
      ["Hide the change · +"+difficulty+" hunger",()=>{
        story.trust[i]=Math.min(6,(story.trust[i]||0)+1);
        answer(old==="enemy"?"enemy":"guarded","All right. I’ll wait until you’re ready.",difficulty);
      }],
      ["Threaten them",()=>{
        c.score=Math.max(0,c.score-4);
        answer("enemy","If I don’t get home, someone knows where to look.",0);
      }]
    ]);
  }
  const vigil=new T.Group(), flames=[];
  extraGroups.push(vigil);
  vigil.visible=false;
  function service() {
    if (!flames.length) {
      prop(vigil,"block",0,.53,0,.94,.61,2.05,0x472e28);
      prop(vigil,"block",0,.86,0,1,.1,2.12,0x6d4430);
      for(const s of [-1,1]) for(let i=-2;i<=2;i++){
        prop(vigil,"block",s*.7,.22,i*.53,.1,.42,.1,0xe8ca91);
        flames.push(prop(vigil,"ball",s*.7,.5,i*.53,.076,.15,.076,0xffb341));
        prop(vigil,"ball",s*.26,.96,i*.18,.2,.09,.2,i%2?0xc1ae89:0x833a4e);
      }
    }
    vigil.visible=true;
    vigil.position.set(13,0,-22);
    Object.assign(p,{x:10.9,z:-18.5,yaw:.45,dir:.45});
    let j=0;
    storyActors.forEach((a,i)=>{
      if(absent(i)) return;
      Object.assign(a,{x:14.5,z:-23+j++*.7,dir:-PI/2,speed:0,gesture:false});
      a.model.root.visible=true;
      castOverride.push(a);
    });
    sound.tone(196,193,2,.18);
    sound.tone(294,290,2,.095,.3);
  }
  function payRespects() {
    const c=record();
    panel("Yew Park · "+c.services[0],"Someone has put a spare chair beside the flowers. Nobody sits there.",[
      ["Stay for the names",()=>{
        c.score=Math.min(100,c.score+1);
        c.strain+=3;
        sound.tone(147,145,2,.19);
        leaveService();
      }],
      ["Leave before they see me",leaveService]
    ]);
  }
  function leaveService() {
    const c=record();
    c.services.shift();
    c.vigilAt=town().night;
    story.leftAt=town().night;
    finish();
  }
  function finish() {
    const c=record();
    if (story.leftAt!==town().night && story.lastMemory!==town().night) {
      if(c.services.length && (c.vigilAt===undefined || town().night-c.vigilAt>=4)) return room("vigil");
      if (longNight.offer() || cathedral.offer()) return;
    }
    story.ch=4;
    story.room="hunt";
    story.position=null;
    persist();
    launch(4,true);
  }
  const doors=doorsteps.slice(0,4).map(d=>{
    const g=new T.Group();
    extraGroups.push(g);
    g.visible=false;
    g.position.set(d.x,0,d.z);
    prop(g,"block",0,1,0,.12,2,1.14,0x302a26);
    for (let j=0;j<3;j++)
      prop(g,"block",d.nx*.1,.7+j*.32,0,.12,.19,1.36,0x82523c).rotation.x=(j-1)*.23;
    prop(g,"block",d.nx*.19,1,0,.093,.25,.18,0xcaa15c);
    return g;
  });
  function locks() {
    doors.forEach((g,i)=>g.visible=town().missing.includes(townsfolk[i].name) && !(story?.ch===4.5 && story.room==="shift" && !absent(i)));
  }
  function support() {
    for(const a of people) {
      if (!a.ally || a.dead || a.spared || a===victim || dist(p,a)>8 || suspicion<12) continue;
      a.ally=false;
      suspicion=Math.max(0,suspicion-8);
      speakUp(a,"Wrong street, officer. Try the quay.");
      if(hunter) report={x:22,z:-20};
    }
  }
  function ledger() {
    const c=record();
    const list=c.history.slice(-6).map(o=>"Night "+o.night+" · "+o.name+" · "+o.fate);
    panel("Humanity "+c.score+" / 100",list.join("\n")||"No human blood yet.",[["Back",evolution.screen]],true);
  }
  function shiftEffect() {
    locks();
    const c=saveData.conscience;
    if(!c) return;
    hunger=clamp(hunger+c.strain,0,94);
    for(const a of people) {
      const role=c.relations[a.who?.name];
      if(role==="ally") {a.ally=true; a.memory=false;}
      if(role==="enemy") {a.memory=a.wary=true;a.alert=.4;}
    }
  }
  function goals() {
    return goal(12,-21,"Vigil",payRespects,"Funeral · "+record().services[0],1.45);
  }
  function vigilTick(){
    for (let j=0;j<flames.length;j++) flames[j].scale.y=.14+.038*sin(roomTime*14+j*3);
  }
  return {locks,support,ledger,record,absent,deed,begin,talk,service,goals,vigilTick,finish,morningReport,shiftEffect,
    clear(){vigil.visible=false;for(const g of doors)g.visible=false},
    get due(){return !!saveData.conscience?.due}
  };
})();
