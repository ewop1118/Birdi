// IDs 0–9 belong to the prologue. Later arrivals have stable identities even
// when they change seats, meet the player outside or return after a reload.
const regulars=(()=>{
  const lives=[
    ["Marlow","Finch","fishmonger","My girl’s moving inland. Doesn’t even like fish.","She left her good boots. That means she’s coming back, right?","Got a postcard. She’s bought a pond."],
    ["Etta","Brooks","projectionist","Found a home movie in a biscuit tin. No names.","That’s our old pier in the film. I recognise the wonky rail.","Ran it for the old boys. One of them saw his mother."],
    ["Sol","Mercer","ferry mechanic","Someone’s sleeping in my engine room.","Found a toy boat under the bench. Made of cork.","Got the lad an apprenticeship. He’s after my job."],
    ["Imani","Price","florist","Somebody ordered roses for an empty house.","There was a fresh vase when I got there.","It’s a memorial. I leave a stem of my own now."],
    ["Vic","Lau","night porter","A guest checked out and left a violin.","I put an advert up. Six people claim they own it.","Only one could tell me what was carved inside."],
    ["Asha","Bell","baker","Trying my gran’s bread. You could break a window with it.","Turns out she warmed the bowl over the kettle.","Sold out by six. I saved the heel for myself."],
    ["Leon","Baptiste","lifeboat volunteer","I freeze when the radio goes off. Don’t tell the crew.","Skipper says he used to be sick every call.","First rescue. Only a terrier, but it counts."],
    ["Mae","Keane","sign painter","Council wants the old names painted over.","I’m putting them under the new ones in gold.","Rain’s taken the top coat off. Terrible shame, that."],
    ["Rafi","Shah","courier","Every Friday I deliver a letter to myself.","I write down one good thing. Some weeks it’s the weather.","I’ve a whole drawer of good things now."],
    ["June","Mills","lock keeper","There’s a seal in my lock. Holds up the barges.","We tried herrings. Now there’s two seals.","They’ve gone out to sea. I still bring the fish."],
    ["Kitty","Ward","costumier","I’m making a coat for a man I’ve never met.","His measurements match the old dummy exactly.","He wanted it for the dummy. It was his dad’s."],
    ["Ellis","Fox","gravedigger","Found a wedding ring in the grass.","Every finger in town wants to try it.","The owner brought a photograph. Both of them so young."]
  ];
  const profiles=new Map();
  function get(k){
    if(k<4)return townsfolk[k];
    if(profiles.has(k))return profiles.get(k);
    const id=k-10, n=id%lives.length, cycle=Math.floor(id/lives.length);
    const [first,,job,...arc]=lives[n], last=lives[(n+cycle)%lives.length][1];
    const name=first+" "+last+(cycle>=lives.length?" "+(1+Math.floor(cycle/lives.length)):"");
    const look=strangerLook(211+id);
    if(!id)Object.assign(look,{cloth:5,outfit:4,beard:2});
    const person={name,job,look,arc,age:22+(id*13+20)%48,acts:["look","phone"],worry:arc[0]};
    profiles.set(k,person);
    const usual=(id*3+3)%4;
    locals[k]={name,order:locals[usual].order};
    guestLooks[k]=look;
    recipes[k]={...recipes[usual]};
    cutsOf[k]={...cutsOf[usual]};
    rideLines[k]=[arc[0],"Here’s fine. I know the way from here."];
    byes[k]=["Look after yourself.","See you when I’m off."];
    return person;
  }
  const gone=k=>town().missing.includes(get(k).name)||empire.turned(get(k).name);
  function assign(){
    const c=humanity.record(), night=town().night;
    if(c.rota===night)return;
    c.pool??=[];
    c.serial??=10;
    c.pool=c.pool.filter(k=>!gone(k));
    while(c.pool.length<6){
      const k=c.serial++;
      if(!gone(k))c.pool.push(k);
    }
    const last=c.seats||[0,1,2,3];
    const fresh=k=>c.history.some(o=>o.name===get(k).name&&o.fate==="killed"&&o.night===night-1);
    const cover=c.pool.slice();
    cover.push(...cover.splice(0,night%cover.length));
    c.seats=last.map((k,i)=>{
      if(k!=null && gone(k) && fresh(k))return null;
      if(!gone(i) && (night<=2 || i!==(night+1)%4))return i;
      const j=cover.findIndex(id=>id!==k);
      return cover.splice(Math.max(0,j),1)[0];
    });
    // A walk-in keeps the doors open after a whole table disappears.
    if(c.seats.every(k=>k===null))c.seats[3]=cover[0];
    c.rota=night;
  }
  function seat(i){
    const k=saveData.conscience?.seats?.[i]??i;
    get(k);
    return k;
  }
  function guest(i,done){
    const k=seat(i), a=get(k), c=humanity.record();
    const bond=(c.guests??={})[k]??={visits:0,trust:0};
    const missing=c.history.slice().reverse().find(o=>o.fate==="killed"&&o.night>=town().night-2);
    const line=(missing&&!bond.visits?"Did "+missing.name+" come in yesterday? ":"")+a.arc[bond.visits%3];
    function reply(delta){
      bond.visits++;bond.trust+=delta;
      if(!town().known.includes(a.name))town().known.push(a.name);
      c.relations[a.name]=bond.trust>=2?"ally":bond.trust<0?"enemy":"guarded";
      panel(a.name,delta>0?(bond.visits>1?"You remembered. That means a lot.":"I’ll let you know how it goes."):"Fine. Just the order, then.",[["Finish the order",done]]);
    }
    panel(a.name+" · "+a.job,line,[["Tell me more",()=>reply(1)],["I’m busy",()=>reply(-1)]]);
  }
  function walkers(){
    const c=saveData.conscience;
    return [...new Set([...(c?.seats||[]),...(c?.pool||[])])].filter(k=>k>=10&&!gone(k)).map(get);
  }
  return {get,assign,seat,guest,walkers};
})();
