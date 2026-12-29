// Each route has a last leg. Leave the walker outside long enough to see
// the key come out, even when they approach a door around a blind corner.
const journeys=(()=>{
  const windows=new Map(), purposes=["Going home","Visiting family","Collecting supper","Finishing work","Meeting a friend","Walking home"];
  let arrivals=[],serial=0;
  function reset(){
    arrivals=[];serial=0;
    for(const light of windows.values())light.visible=false;
    for(const a of people)plan(a);
  }
  function plan(a){
    const id=serial++;
    const doors=exits.filter(o=>eastQuay.accessible(o)&&!blocked(o.x,o.z,.31));
    doors.sort((u,v)=>Math.abs(dist(a,u)-19)-Math.abs(dist(a,v)-19));
    const door=doors[(id+town().night)%Math.min(4,doors.length)];
    a.trip={door,reason:a.who.dog?"Walking the dog":purposes[(id+town().night)%purposes.length],
      leave:elapsed+12+(id*17+town().night*7)%48};
    if(a.mate?.trip)a.trip.reason="Walking a friend home";
  }
  function windowAt(door){
    if(!windows.has(door)){
      const g=new T.Group();
      for(let i of [-1,1])for(let j of [-1,1]){
        const pane=new T.Mesh(new T.BoxGeometry(.04,.53,.42),new T.MeshBasicMaterial({color:0xffc97f}));
        pane.position.set(0,j*.30,i*.24);g.add(pane);
      }
      const sign=blocked(door.x+.66,door.z,.1)?1:-1;
      g.position.set(door.x+sign*.42,3.95,door.z);
      city.add(g);windows.set(door,g);
    }
    windows.get(door).visible=true;
  }
  const needed=()=>Math.ceil(Math.max(0,S.goal-blood)/S.spare);
  const outside=()=>people.filter(o=>!o.dead&&!o.spared&&!o.gone&&o!==victim).length;
  function update(dt){
    arrivals=arrivals.filter(o=>o.until>elapsed);
    for(const a of people.slice()){
      if(a.dead||a.spared||a.gone||a===victim||a===leap?.a)continue;
      if(!a.trip)plan(a);
      const t=a.trip,d=dist(a,t.door);
      if(dist(a,p)<9 && p.crouch && a.alert<.26 && !sense(a).seen && clear(a,p,.08)){
        t.tail=(t.tail||0)+(dt||0);
        if(t.tail>=1.5&&!t.followed){t.followed=true;notify("Following "+firstName(a.who.name)+" · stay close to the door")}
      }else if(a.alert>=.26 || dist(a,p)>14){t.followed=false;t.tail=0}
      if(elapsed<t.leave || a.fear>0 || a.alert>=.26)continue;
      if(!t.last){
        stopLife(a);
        a.mate=null;a.wait=0;a.habit=999;
        a.points=[t.door];a.next=0;t.last=true;
      }
      if(d>7 || !clear(a,t.door,.15))continue;
      if(!t.warning)t.warning=elapsed+6;
      if(d>.64 || elapsed<t.warning || outside()<=needed())continue;
      stopLife(a);
      for(const other of people)if(other.mate===a)other.mate=null;
      if(dogRig?.owner===a)dogRig.on=dogRig.root.visible=false;
      a.gone=true;a.tag.remove();removeActor(a);
      people.splice(people.indexOf(a),1);
      windowAt(t.door);
      arrivals.push({door:t.door,who:a.who,style:a.style,until:elapsed+9,quiet:t.followed});
    }
  }
  function label(a){
    const t=a.trip;
    if(!t)return "";
    if(t.warning)return t.followed?" · Follow inside":" · Going in soon";
    return target?.a===a?" · "+t.reason:"";
  }
  function replenish(dt){
    const count=outside(), min=Math.max(4,needed()+2);
    if(count>=min){arrivalTimer=0;return}
    arrivalTimer+=dt;
    if(count>=needed() && arrivalTimer<3)return;
    const doors=exits.filter(e=>eastQuay.accessible(e)&&dist(e,p)>10&&!blocked(e.x,e.z)&&people.every(a=>dist(a,e)>2));
    const door=doors.sort((a,b)=>(+clear(a,p)- +clear(b,p))||dist(a,p)-dist(b,p))[0];
    if(!door)return;
    arrivalTimer=0;
    const k=strangers++, [,pace,path]=routes[(k*3+1)%routes.length];
    let who=passerby(k+5+town().night);
    if(people.some(a=>a.who.name===who.name)||arrivals.some(a=>a.who.name===who.name)){
      let id=200+town().night*50+k;
      do{who=regulars.get(id++)}while(town().missing.includes(who.name)||arrivals.some(a=>a.who.name===who.name)||people.some(a=>a.who.name===who.name));
    }
    const a=makePerson(coats[k%coats.length],pace,path,200+k,who.look||strangerLook(k+11+killed*5));
    Object.assign(a,door,{who,next:0,safe:1.5});
    people.push(a);plan(a);
    if(windows.has(door))windows.get(door).visible=false;
    if(dist(door,p)<18)notify("A door opens down the street");
  }
  return {reset,update,label,replenish,get arrivals(){return arrivals}};
})();
