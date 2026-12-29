// Decorative masonry stays beyond the playable aisles. The diagonal light
// ends at the edge of the exposed central strip.
const nave=(()=>{
  const air=new T.Group(),motes=new T.BufferGeometry(),dust=[];
  let shafts,opening=0,call=0;
  const glass=[0xffc575,0xcb3b5c,0x6a78ef,0x577de7,0xea6678,0xffd691];
  function shaft(s,z,c){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute([
      s*6.4,9,z-1,s*6.4,9,z+1,-s*1.7,.1,z+2.8,
      s*6.4,9,z-1,-s*1.7,.1,z+2.8,-s*1.7,.1,z-1
    ],3));
    air.add(new T.Mesh(geo,new T.MeshBasicMaterial({color:c,transparent:true,opacity:.077,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})));
  }
  function build(flames){
    scene.add(air);
    const stone=0x38384b, edge=0x655668, brass=0xbd895d, ash=0x858094;
    box(0,17,-2,15,.42,45,0x101422);
    for(const s of [-1,1]){
      box(7*s,12,-2,.52,10,45,0x202130);
      box(1.17*s,.04,-4,.055,.03,39,brass);
      for(let z=-21;z<=11;z+=4){
        const x=5.38*s;
        for(const [y,r,h] of [[.3,.68,.58],[.75,.56,.32],[6,.39,11],[10.9,.51,.27],[11.3,.63,.44]])octagon(x,y,z,r,h,y>10?edge:stone);
        for(let j=0;j<14;j++){
          const f=j/14;
          box(x*(1-f*f),11.6+4.8*f,z,.56+.39*f,.62,.43,edge);
        }
        for(let j=0;j<5;j++){
          const zz=z+1+j*.5;
          for(let k=0;k<10-Math.abs(j-2)*2;k++){
            const c=glass[(j+Math.abs(k-4)+Math.abs(z))%6];
            box(6.53*s,3.55+k*.82,zz,.075,.73,.425,c);
            if(k===3||k===7)box(6.45*s,3.55+k*.82,zz,.1,.15,.16,0xffefa0);
          }
        }
        for(let j=0;j<6;j++){
          box(6.47*s,6.32,z+.75+j*.5,.14,6.5,.068,stone);
          box(6.43*s,9.58+1.3*sin(j*PI/5),z+.75+j*.5,.28,.33,.54,ash);
        }
        if(z%8===3||z%8===-5)shaft(s,z+1.6,s<0?0x698ffc:0xff8462);
        for(let j=0;j<3;j++){
          const y=.32+.19*j;
          box(5.04*s,y/2,z+.6+j*.19,.12,y,.12,0xe3c598);
          prop(flames,"ball",5.04*s,y+.12,z+.6+j*.19,.07,.17,.07,0xffc755);
        }
        // Hooded, folded hands on a stepped plinth.
        if(z===-13||z===3||z===11){
          const u=5.95*s;
          for(let j=0;j<9;j++)octagon(u,1.17+j*.21,z+2,.55-j*.031,.26,ash);
          box(u,.47,z+2,1.15,.94,1.16,edge);
          box(u,3.16,z+2,.6,.78,.62,0x766c81);
          box(u-.29*s,3.1,z+2,.12,.47,.37,0x171525);
          for(const t of [-1,1])box(u-.32*s,2.26,z+2+t*.23,.36,.85,.23,0xa09792);
        }
      }
      for(const z of [-6,-3,2,5,8,12]){
        const x=5.77*s;
        box(x,.55,z,1.58,.16,.68,0x513438);
        box(x,.93,z+.29,1.58,.89,.14,0x35232e);
        for(const u of [-.68,.68])box(x+u,.65,z,.14,1.3,.73,0x5d3a35);
      }
      for(let j=0;j<40;j++)box(s*3.95,.003,j-22,5.27,.016,.027,0x191b24);
    }
    // Rose window, leaded petals and a brass boss above the choir.
    box(0,12,-24.7,14,10,.32,stone);
    for(let j=0;j<48;j++){
      const f=j*PI/24;
      for(let i=0;i<7;i++){
        const r=.5+i*.52+.22*cos(12*f);
        box(r*sin(f),10.26+r*cos(f),-24.41,.15+i*.051,.48,.07,j%4===0?stone:glass[(i+Math.abs(2-j%4))%6]);
      }
    }
    for(let j=0;j<6;j++)box(0,10.26,-24.3,1-j*.14,1-j*.14,.1,glass[j]);
    for(let j=0;j<160;j++)dust.push(9*sin(j*6.71),j*.67%10,19-j*.79%42);
    motes.setAttribute("position",new T.Float32BufferAttribute(dust,3));
    air.add(new T.Points(motes,new T.PointsMaterial({color:0xf5dbbb,size:.027,transparent:true,opacity:.64,depthWrite:false})));
    shafts=air.children.filter(o=>o.isMesh);
  }
  function enter(){
    air.visible=true;opening=5.8;call=0;
    sound.tone(73,34,1.7,.14);sound.scrape();
  }
  function animate(dt,flames,flock,maker,blind,dead){
    const a=motes.attributes.position;
    for(let i=0;i<a.count;i++){
      a.setX(i,dust[i*3]+.2*sin(elapsed+i));a.setY(i,(dust[i*3+1]+elapsed*.09)%10);
    }
    a.needsUpdate=true;
    for(const o of shafts)o.visible=!blind;
    for(const [i,f] of flames.children.entries()){
      f.scale.y=(i<14?.39:.15)*(.85+.22*sin(elapsed*12+i*.7));
      if(!opening)f.scale.x=f.scale.z=i<14?.15:.065;
    }
    if(!opening)return false;
    if(keys.KeyW||keys.KeyS||keys.KeyA||keys.KeyD||hypot(stick.x,stick.z)>.25)opening=0;
    opening=Math.max(0,opening-dt);
    const t=5.8-opening;
    if(!opening){
      maker.model.root.visible=true;flock.visible=false;
      for(const b of flock.children)b.scale.x=.37;
      notify("Sabine Vey · You brought me my voice.");
      return false;
    }
    if(t>1 && !call){call=1;notify(dead?dead+" · “You left me here.”":"“You kept looking back.”");sound.heart(.9,0)}
    if(t>3.2 && call===1){call=2;sound.tone(49,147,1.8,.13);sound.scrape()}
    for(const f of flames.children)f.scale.x=f.scale.z=f.position.z<13-t*9?.11:.001;
    maker.model.root.visible=t>2.95;
    maker.x=0;maker.z=-19;maker.dir=PI;pose(maker,dt);
    maker.model.root.position.y+=Math.max(0,4.1-t)*2.6;
    maker.beam.visible=maker.fan.visible=false;
    flock.visible=true;
    for(const [j,b] of flock.children.entries()){
      const f=j*2.4+t*4,r=Math.max(.05,4.2-t);
      b.position.set(r*sin(f),1+r*(1.4+sin(j)*.8),-19+r*cos(f));
      b.rotation.z=sin(t*25+j);b.scale.x=.32*r;
    }
    if(t>4.1)flock.visible=false;
    return true;
  }
  function view(){
    if(!opening)return;
    const t=5.8-opening,k=clamp(t/3.6),u=clamp((t-4.25)/1.55);
    cam.position.set(1.6*sin(k*PI),12-10.65*k,-3-12*k);
    cam.position.lerp(new T.Vector3(0,2.3,16.95),u*u*(3-2*u));
    cam.lookAt(0,1.17+8*(1-k),-19);
    cam.updateMatrixWorld();
  }
  return {build,enter,animate,view,clear(){air.visible=false;opening=0},get opening(){return opening}};
})();
