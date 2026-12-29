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
  const present = a => !a.dead && !a.gone && !a.spared && !a.hidden;
  // Balance departures across doors instead of sending several walkers
  // down the same narrow passage at the same time.
  function plan(a){
    const id=serial++;
    const doors=exits.filter(o=>eastQuay.accessible(o)&&!blocked(o.x,o.z,.31));
    const load = door => people.filter(b => b!==a && present(b) && b.trip?.door===door).length;
    const score = door => 24*load(door) + Math.abs(dist(a,door)-19) +
      (dist(a,door)<8 ? 30 : 0);
    const door=doors.reduce((best,d)=>score(d)<score(best)?d:best);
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
  // Check once a second. Let people cross paths, but if two unrelated
  // walkers stay together, send one down a clear stretch of quiet street.
  function disperse(a,t) {
    if (elapsed < (t.check || 0)) return;
    t.check=elapsed+1;
    if (!atEase(a) || a.meet || a.chatting || a.sit>0 || a.mate ||
        people.some(b=>b.mate===a && present(b)) || t.warning || t.followed ||
        t.tail>0 || elapsed<t.cooldown) {
      t.near=null;
      return;
    }
    const other=people.find(b=>b!==a && present(b) && dist(a,b)<5.5 && clear(a,b,.05,1.3));
    if (!other || other.i!==t.near) {
      t.near=other?.i;
      t.since=elapsed;
      return;
    }
    if (elapsed-t.since<2) return;
    let best=null, score=dist(a,other)+2;
    for (const n of nodes) {
      const d=dist(a,n);
      if (d<5 || d>13 || dist(other,n)<7 || !clear(a,n,.34)) continue;
      let gap=15;
      for (const b of people) if (b!==a && present(b))
        gap=Math.min(gap,dist(n,b),b.detour?dist(n,b.detour):Infinity);
      const value=gap-(roadway(n.x,n.z)?3:0)-.12*dist(n,t.last?t.door:a.points[a.next]);
      if (value>score) {score=value;best=n}
    }
    if (best) {
      a.detour=best;
      a.wait=0;
      t.cooldown=elapsed+16;
      t.near=null;
      if(other.trip)other.trip.check=elapsed+3;
    }
  }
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
      if (!atEase(a) || a.meet || t.warning || t.followed || elapsed>=t.cooldown) a.detour=null;
      disperse(a,t);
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
    const space = d => {
      let gap=24;
      for(const b of people) if(present(b)) gap=Math.min(gap,dist(d,b));
      return gap-(clear(d,p)?3:0)-.05*dist(d,p);
    };
    const door=doors.sort((a,b)=>space(b)-space(a))[0];
    if(!door)return;
    arrivalTimer=0;
    const k=strangers++, [,pace,path]=routes[(k*3+1)%routes.length];
    let who=passerby(k+5+town().night);
    if(people.some(a=>a.who.name===who.name)||arrivals.some(a=>a.who.name===who.name)){
      let id=200+town().night*50+k;
      do{who=regulars.get(id++)}while(town().missing.includes(who.name)||arrivals.some(a=>a.who.name===who.name)||people.some(a=>a.who.name===who.name));
    }
    const a=makePerson(coats[k%coats.length],pace,path,200+k,who.look||strangerLook(k+11+killed*5));
    // Join the local leg rather than crossing town to waypoint zero.
    const next=a.points.reduce((i,n,j)=>dist(n,door)<dist(a.points[i],door)?j:i,0);
    Object.assign(a,door,{who,next,safe:1.5});
    people.push(a);plan(a);
    if(windows.has(door))windows.get(door).visible=false;
    if(dist(door,p)<18)notify("A door opens down the street");
  }
  return {reset,update,label,replenish,get arrivals(){return arrivals}};
})();
