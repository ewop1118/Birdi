// Built on demand alongside the existing actors, lamps and authored camera
// paths. Keep the action strip and the roof heights used by the stunts clear.
const periods=(()=>{
  const palettes=[
    [0x323744,0x483a35,0xd38f48,0x89979a,.08,0xd4caba],
    [0x233638,0x38483e,0xffd953,0x7d8c75,.106,0xa1a48e],
    [0x473235,0x553737,0xfda660,0x866165,.063,0xdc9969],
    [0x271e39,0x561d33,0xffb950,0x57335d,.054,0xf3c351],
    [0x263843,0x344e54,0x94c9ce,0x668494,.091,0x9ccddd],
    [0x1c273f,0x273052,0xd3a269,0x424e74,.066,0xadcaff]
  ];
  const sets=[],crowds=[],weather=new T.Group();
  extraGroups.push(weather);weather.visible=false;
  for(let j=0;j<86;j++)prop(weather,"block",0,0,0,.02,.1,.02,0xffffff);
  let active=-1,sky;
  const tone=new T.Color();
  // The carriage night needs a street long enough to drive down.
  const far=i=>i===0?-232:-27;
  // Close each end with a crossroads and the terrace on its far side, with
  // something taller behind it, instead of letting the road run out.
  function closing(end,out,i,brick,trim){
    box(0,-.12,end+out*7,76,.2,17,0x2c3036);
    const z=end+out*15.5, face=z-out*2.55;
    for(let x=-33;x<=33;x+=5.5){
      const h=[9,11,8,10,8,9][i]+1.6*cos(x*1.7);
      box(x,h/2,z,5.5,h,5,brick);
      box(x,h,z,5.5,.31,5.4,0x191d24);
      box(x+1.4,h+.9,z,.7,1.9,.9,brick);
      box(x-1.3,1.12,face,1.2,2.25,.14,0x191a21);
      for(let y=3.3;y<h-.8;y+=2.4)for(const k of [-1,1]){
        box(x+k*1.45,y,face,.9,1.45,.14,sin(y*3+x*k)>.1?trim:0x11202c);
        box(x+k*1.45,y,face-out*.07,.085,1.5,.09,0x1a2027);
        box(x+k*1.45,y-.78,face-out*.1,1.24,.15,.29,0x756453);
      }
    }
    for(let x=-30;x<=30;x+=1.24)box(x,.021,end+out*12.1,1.19,.09,.18,0x615859);
    const back=z+out*7;
    box(0,8,back,9,16,7,brick);
    for(const s of [-1,1]){
      box(s*5.4,10.5,back,3.4,21,3.4,brick);
      for(let j=0;j<7;j++)box(s*5.4,21.6+j*1.25,back,3-j*.42,1.3,3-j*.42,0x252732);
      box(s*5.4,16,back-out*1.75,1.1,3.4,.12,trim);
    }
    for(let j=0;j<16;j++){
      const f=j*PI/8;
      box(1.45*cos(f),18.2+1.45*sin(f),back-out*2,.5,.5,.12,trim);
    }
    box(0,17.8,back,7.4,4.4,3.6,brick);
  }
  function architecture(i,layer){
    const [road,brick,trim]=palettes[i],from=positions.length;
    const north=far(i);
    box(0,-.11,(north+30)/2,24,.2,30-north+13,road);
    closing(north-2,-1,i,brick,trim);
    closing(32,1,i,brick,trim);
    const spacing=[5,6,4,8,7,5][i];
    for(const s of [-1,1]){
      for(let z=north;z<30;z+=spacing){
        const h=i===5?7+2*cos(z):[8,12,7,11,6][i]+cos(z)*1.4;
        box(s*9,h/2,z,5,h,spacing,brick);
        box(s*9,h,z,5.4,.31,spacing,0x191d24);
        box(s*6.43,1.12,z,.15,2.25,1.26,0x191a21);
        for(let y=3.3;y<h;y+=2.4)for(const k of [-1,1]){
          const u=z+k*spacing*.29;
          box(s*6.4,y,u,.14,1.45,.91,sin(y+z*k)>.06?trim:0x11202c);
          box(s*6.28,y,u,.09,1.5,.085,0x1a2027);
          box(s*6.3,y+.18,u,.11,.09,1,0x263343);
          box(s*6.3,y-.78,u,.29,.15,1.24,0x756453);
        }
        if(i===0){
          for(let j=0;j<6;j++)box(s*9,h+.29*j,z,5.2-j*.79,.32,spacing,0x252732);
          box(s*7,h+1,z+1,.55,3,.62,brick);
        }
        if(i===1){
          for(let k=0;k<3;k++)box(s*(7.3+k),h+1.5+k*.6,z,.66,4+k,.72,0x1c2624);
          box(s*6.19,2.35,z,.45,.18,spacing,0x504e32);
          for(let j=0;j<4;j++)box(s*6.21,1,z-1.3-j*.32,.18,2,.09,0x111c1d);
        }
        if(i===2){
          for(let j=0;j<7;j++){
            const color=[0x711937,0xb48959,0x1f513d][j%3];
            box(s*5.97,2.62,z-1.5+j*.5,1.1,.17,.5,color);
            box(s*5.48,2.36,z-1.5+j*.5,.12,.5,.5,color);
          }
          for(let j=0;j<4;j++)box(s*5.97,.52,z+1+j*.2,.51,1+.2*sin(j),.19,[0x57735b,0xa35a4f,0xbd9965,0x6a2647][j]);
        }
        if(i===3){
          box(s*5.86,3.24,z,1.54,.67,6.9,0x6b1a39);
          for(let j=-8;j<=8;j++)box(s*5.06,3.23,z+j*.38,.1,.19,.19,0xffce65);
          for(const k of [-1,1])for(let j=0;j<8;j++){
            box(s*(6.1+.13*cos(j*3)),1.45,z+k*(1+j*.26),.24,2.9,.29,j%2?0x721330:0x4b1020);
            box(s*5.88,.8,z+k*(1+j*.26),.17,.1,.29,trim);
          }
        }
        if(i===4){
          for(let j=-2;j<=2;j++){
            box(s*6.26,1.4,z+j*.84,.08,2.6,.83,j%2?0x849b97:0x647d80);
            box(s*6.14,2.83,z+j*.84,.14,.1,.84,0x191e23);
          }
          box(s*6,2,z,.08,.72,.2,0x952e34);box(s*6,2,z,.08,.2,.72,0x952e34);
          box(s*5.93,.67,z-1.6,.84,.2,2.25,0xc3c7b7);
          for(const t of [-1,1])box(s*5.93,.44,z-1.6+t,.85,.86,.09,0x3c5354);
        }
        if(i===5){
          for(let j=0;j<20;j++){
            const f=j*PI/10;
            box(s*6.22,4.45+1.21*sin(f),z+1.21*cos(f),.16,.32,.32,j%5?0x996d46:0xffc677);
          }
          box(s*6.12,4.87,z,.12,.92,.09,trim);
          box(s*6.12,4.45,z-.36,.12,.1,.78,trim);
          box(s*6.3,1.2,z+1.75,.19,2.4,.14,0x997446);
        }
      }
      for(let z=-20-8*Math.floor((-27-north)/8);z<24;z+=8){
        box(s*5.7,1.55,z,.1,3.1,.1,0x121720);
        box(s*5.7,3.26,z,.32,.44,.32,0xffc175);
        box(s*5.7,3.55,z,.51,.12,.51,0x1f2427);
      }
      for(let j=north+1;j<29;j+=1.24)box(s*4.9,.021,j,.18,.09,1.19,0x615859);
    }
    return layer(from);
  }
  function enter(i,layer){
    active=i;
    sky=scene.background.clone();
    const [,brick,trim,bg,mist,dust]=palettes[i];
    scene.background.setHex(bg);
    street.uniforms.mist.value=clothMaterial.uniforms.mist.value=mist;
    (sets[i]??=architecture(i,layer)).visible=true;
    weather.visible=true;
    for(const o of weather.children){
      o.material.color.setHex(dust);
      o.scale.set(i===1?.14:.021,[.19,.075,.04,.02,.27,.35][i],.024);
    }
    // A procession, mill hands, shoppers, patrons, ward staff and watchmen.
    crowds[i]??=Array.from({length:[3,5,7,9,4,2][i]},(_,j)=>{
      const model=person(0,false,{...defaultLook,skin:(i+j*3)%12,hair:[26,8,12,3,19,7][i],outfit:[0,1,4,3,0,4][i],cloth:[4,5,2,10,6,1][i]});
      const c=i===4?0xd3d9c6:j%3?brick:0x292530;
      prop(model.spine,j%2?"skirt":"hips",0,-.32,.04,.69,.82,.48,c);
      prop(model.head,"limb",0,.33,0,i===3?.62:.43,.09,i===3?.62:.43,c);
      prop(model.head,"limb",0,.44,0,.36,i===3?.33:.17,.36,c);
      prop(model.spine,"block",0,.51,-.16,.32,.065,.11,j%2?trim:0xe4e2d9);
      extraGroups.push(model.root);
      return {model,x:j%2?5.07:-5.07,z:0,dir:j%2?0:PI,speed:.61};
    });
    for(const a of crowds[i])a.model.root.visible=true;
  }
  function update(){
    if(active<0)return;
    const i=active;
    tone.copy(scene.background).convertLinearToSRGB();
    haze.value.set(tone.r,tone.g,tone.b,1);
    for(const [j,a] of crowds[i].entries()){
      // They keep pace with whoever is walking, or driving, down the street.
      const way=j%2?-1:1, at=way*(j*13.1+roomTime*.61)-p.z;
      a.z=p.z+((at+24)%48+48)%48-24;
      a.model.root.visible=Math.abs(a.z-p.z)<24;
      if(a.model.root.visible)pose(a,.02);
    }
    const v=[6,.24,1.2,.68,9,11][i];
    for(const [j,o] of weather.children.entries()){
      o.position.set(p.x+6*sin(j*17)+.7*cos(roomTime+j),6-(j*2.89+roomTime*v)%6,p.z+8*sin(j*6.63));
      o.rotation.z=i===2?roomTime+j:i===5?.42:.16;
    }
  }
  function clear(){
    if(active<0)return;
    for(const a of crowds[active])a.model.root.visible=false;
    sets[active].visible=weather.visible=false;
    scene.background.copy(sky);active=-1;
    haze.value.set(0,0,0,0);
  }
  return {enter,update,clear};
})();
