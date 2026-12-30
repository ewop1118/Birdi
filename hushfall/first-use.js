// First-use silhouettes in world space. One buffer, shared across all
// abilities. A memory uses a close camera. A hunt always keeps its controls.
const firstUse=(()=>{
  const cues={
    Hush:[0x8ee5ea,510,81,"Seven seconds of silent steps. Stay out of sight."],
    Voice:[0x8ee5ea,null,null,"A familiar voice travels further. Watch who answers."],
    Lure:[0xffcd85,270,610,"Move away. One walker will check this spot."],
    Pulse:[0xff4666,96,41,"Hearts show through walls for 12 seconds."],
    Snake:[0x98ffa3,620,140,"Hold still in shade to coil."],
    Jaguar:[0xffc45b,119,38,"Face the street and drop from above."],
    Claws:[0xff5939,1350,98,"You start with stronger grip."],
    Slip:[0xada0ff,266,1050,"Dash from shadow in the direction you face."],
    Bound:[0xe98839,80,411,"A long pounce reaches two metres farther."],
    Bats:[0xb787fe,1080,172,"Four seconds beyond sight and hearing."],
    Calm:[0x74eac8,350,170,"The nearest frightened witness settles."],
    Forget:[0xeabcef,640,32,"A witness loses the memory of tonight."],
    Blackout:[0x94aaff,1210,43,"The nearest lamp stays dark until morning."],
    "Wall climb":[0xe6bb78,82,298,"Use Climb against tall masonry."],
    Wings:[0xffce9a,126,690,"Face another roof to glide across."],
  };
  const geo=new T.BufferGeometry(),line=new T.BufferAttribute(new Float32Array(144*6),3);
  geo.setAttribute("position",line);
  const light=new T.LineSegments(geo,new T.LineBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  light.visible=false;light.frustumCulled=false;scene.add(light);
  let effect=null;
  function start(name,memory=false){
    if(!memory){
      if(mode!=="play"||cathedral.active)return;
      const seen=evolution.bank().firstUse??={};
      if(seen[name])return;
      seen[name]=true;keepTown();
    }
    const [c,a,b,words]=cues[name];
    effect={name,memory,x:p.x,z:p.z,at:memory?roomTime:elapsed,dir:p.yaw||0};
    light.material.color.setHex(c);
    if(a!=null){
      sound.tone(a,b,.61,.1,0,"triangle");
      sound.tone(a*.5,b*.6,.84,.08,.14);
    }
    if(name==="Pulse"||name==="Calm")sound.heart(.9,.2);
    if(["Claws","Wall climb","Blackout"].includes(name))sound.scrape();
    if(memory)say(name+" · "+words,2);
  }
  function tip(){
    return effect&&!effect.memory&&elapsed-effect.at<3.6?effect.name+" · "+cues[effect.name][3]:"";
  }
  function reset(){light.visible=false;effect=null}
  function draw(){
    if(!effect)return;
    const {name,memory,at,dir}=effect;
    const t=((memory?roomTime:elapsed)-at)/1.6;
    if(t<0||t>=1||memory!==!!(story?.room==="echo")){light.visible=false;return}
    light.visible=true;
    const origin=name==="Lure"?effect:p;
    light.position.set(origin.x,origin.jump||0,origin.z);light.rotation.y=-dir;
    light.material.opacity=Math.min(1,(1-t)*2.1);
    const turn=t*PI*2;
    for(let j=0;j<144;j++){
      const side=j%2?1:-1,f=j/144,q=f*PI*2,r=.27+t*2.1;
      let x,y,z,u,v,w;
      switch(name){
        case "Hush":{
          const a=q*3+turn,b=(1-t)*(.35+.17*Math.floor(f*3));
          x=b*cos(a);z=b*sin(a);y=.09+.5*(1-t)*f;
          u=x-.052*sin(a);v=y;w=z+.052*cos(a);break;
        }
        case "Voice":case "Lure":{
          const a=q*3,b=.25+t*(.4+.32*Math.floor(f*3));
          x=b*cos(a);z=b*sin(a);y=.1+.17*Math.floor(f*3);
          u=x-.09*sin(a);v=y;w=z+.09*cos(a);break;
        }
        case "Pulse":{
          const a=f*6.283*3,b=r*(1+Math.floor(3*f)*.45);
          x=b*cos(a);y=.16+.38*Math.floor(f*3);z=b*sin(a);u=x-.12*sin(a);v=y;w=z+.12*cos(a);break;
        }
        case "Snake":{
          const a=q*3-turn*2,b=.78-.46*f;
          x=b*sin(a);y=.04+f*1.4;z=b*cos(a);u=x+.086*cos(a);v=y+.01;w=z-.086*sin(a);break;
        }
        case "Jaguar":
          x=side*(.25+.45*f);y=.08+2.2*((f+t)%1);z=.52*cos(7*q);u=x;v=y+.12;w=z-.12;break;
        case "Claws":
          x=side*(.16+.105*(j%3)+f*.55);y=1.9-f*1.23-t*.38;z=-.48-.45*sin(f*PI);u=x+.05*side;v=y-.1;w=z;break;
        case "Slip":
          x=.44*cos(q*7);y=.94+.84*sin(q*7);z=f*4;u=x;v=y;w=z+.7*(1-t);break;
        case "Bound":
          x=side*(.21+.31*sin(q*3));y=.05+sin(PI*f)*1.55;z=-4*f;u=x;v=y+.08*cos(PI*f);w=z-.2;break;
        case "Bats":
          x=r*cos(turn+q*4);y=.4+2*f;z=r*sin(turn+q*4);u=x+side*.19;v=y+.15*sin(q*8+turn*5);w=z+.08;break;
        case "Calm":
          x=r*cos(q);z=r*sin(q);y=1.5*(1-t)+.14*sin(q*5);u=x-.11*sin(q);v=y+.025*cos(q*5);w=z+.11*cos(q);break;
        case "Forget":
          x=sin(q*13)*(.27+t);y=.49+1.28*f+t;z=cos(q*17)*(.38+t);u=x+.1*cos(q);v=y+.07*sin(q*7);w=z;break;
        case "Blackout":
          x=cos(q)*(2.4-2*t);z=sin(q)*(2.4-2*t);y=3.8*(1-t)+.4*sin(q*6);u=x*.9;v=y-.3;w=z*.9;break;
        case "Wall climb":
          x=side*(.26+.12*sin(q*6));y=f*3;z=-.38;u=x+side*.09;v=y+.14;w=z-.09;break;
        case "Wings":
          x=side*(.16+2*f);y=1.27+1.15*sin(f*2)+.45*sin(turn)*f;z=.24+f;
          u=x+side*.22;v=y-.79*f;w=z+.32;break;
      }
      line.setXYZ(2*j,x,y,z);line.setXYZ(2*j+1,u,v,w);
    }
    line.needsUpdate=true;
  }
  function closeup(t){
    const k=clamp(t/1.6),a=p.dir+1.1+.91*k;
    const y=(p.jump||0)+1;
    cam.position.set(p.x+3.15*sin(a),y+.52+.27*sin(k*PI),p.z-3.15*cos(a));
    cam.lookAt(p.x,y,p.z);cam.updateMatrixWorld();
    p.model.root.visible=true;
    p.model.arms[0][0].rotation.x=-1.18*sin(k*PI);
  }
  return {start,reset,draw,tip,closeup};
})();
