// Four north–south streets beyond Third, joined through two sets of arches.
const eastQuay=(()=>{
  const roads=[65,77,89,101], gates=[], days=[15,21,28,35];
  let open=-1, graph;
  function build(){
    for(const z of [-25.5,25.5]){
      wall(81,z,52,1,12);
      box(81,5,z,52,10,1,0x182633);
    }
    wall(106,0,1,51,20);
    box(106,4,0,1,8,51,0x202c35);
    for(const [i,x] of roads.entries()){
      const edge=x-6;
      box(x,-.08,0,12,.16,50,[0x364953,0x534a49,0x46383e,0x263941][i]);
      for(const z of [-10,10]){
        if(!i)for(const side of [-1,1]){
          wall(edge,z+4*side,6,2);
          box(edge,5,z+4*side,6,10,2,0x232d35);
        }
        const mesh=new T.Mesh(new T.BoxGeometry(.2,4,6),new T.MeshBasicMaterial({color:0x283640}));
        mesh.visible=true;mesh.position.set(edge,2,z);scene.add(mesh);
        gates.push({mesh,i,wall:{x:edge,z,w:.1,d:3,h:8}});
        box(edge,4.4,z,5,.7,6.2,0x242831);
        for(const side of [-1,1])box(edge,2,z+side*2.95,5,4,.24,0x2b323b);
      }
      if(i)for(const [z,d] of [[-19,12],[0,14],[19,12]]){
        const h=8+(i*7+z+20)%6;
        wall(edge,z,5,d,h);
        walls.at(-1).rooftop=true;
        box(edge,h/2,z,5,h,d,[0,0x433239,0x41383c,0x29343b][i]);
        box(edge,h,z,5.4,.4,d+.4,0x151e2a);
        for(const side of [-1,1]){
          const face=edge+side*2.53;
          for(let u=-4;u<=4;u+=2){
            for(let y=2;y<h-.8;y+=2.8){
              const lit=(u+y*5+z+side*3)%3===0;
              pane(face,y,z+u,1,1.5,[side,0],lit?0xffc580:0x101b27);
              box(face,y-.8,z+u,.26,.12,1.32,0x756459);
              box(face,y,z+u,.09,1.5,.07,0x1a2226);
            }
          }
          // Keep the landing clear of the mooring, market stalls and lamp poles.
          const doorZ=i===1 && side<0 && z<0?-14 : z===19?18.65 :
            i===3 && side<0 && z===0?-.65:z+1;
          box(face,1.3,doorZ,.18,2.6,1.55,0x162029);
          box(face+side*.14,2.8,doorZ,.55,.17,1.9,0xc08c56);
          shopLights.push({x:face+side*.24,z:doorZ,normal:[side,0],half:.7,power:.43,color:0xffca87});
          exits.push({x:face+side*.62,z:doorZ});
        }
      }
      for(const z of [-16,4,20]){
        const u=x+(z===4?-2.7:2.7);
        lamps.push(new T.Vector2(u,z));wall(u,z,.2,.2,5);
        box(u,2.3,z,.14,4.6,.14,0x121e2a);
        box(u,4.6,z,.48,.72,.48,0xffdf85);
        box(u,5,z,.72,.14,.72,0x242432);
      }
      for(const z of [-4,16])escapeRoof(x-(i?3.5:2),z,1);
    }
    // Quayside: bollards, mooring chains, boat cabins and spars.
    box(65,.02,-20,6.8,.06,10,0x153849);
    wall(65,-20,7,10,1);
    for(const x of [63,65,67]){
      octagon(x,.32,-14.9,.17,.62,0x162534);
      box(x,.23,-20,1.65,.4,5,0x64302b);
      box(x,.52,-20,1.45,.2,4.7,0xb59972);
      box(x,1,-21,1.36,.9,1.35,0x465761);
      box(x,1.2,-20.3,1,.36,.06,0xffc378);
      box(x,3,-19,.085,5.5,.085,0x806b56);
      for(let j=0;j<8;j++)box(x+j*.03,5-j*.28,-19,.12+j*.13,.27,.06,0x9f9b89);
    }
    for(let z=-13;z<25;z+=1.1)box(65,.018,z,6.8,.03,1.04,0x544745);
    // Terrace: warm windows and rows of washing above the van lane.
    for(const z of [-13,1,15]){
      box(77,5.6,z,7,.04,.05,0x14151b);
      for(let j=0;j<5;j++)box(74.7+j,5.05,z,.8,1.1,.06,[0x917c75,0x28354b,0x75604b][j%3]);
    }
    // Striped canvas and produce boxes.
    for(const z of [-20,-15,-4,2,15,21]){
      const x=89+(z%2?-2.2:2.2);
      wall(x,z,1.55,3,1.15);
      box(x,.54,z,1.5,1,3,0x5e4034);
      for(const s of [-1,1])box(x,1.6,z+s*1.4,.1,3.2,.1,0x22171b);
      for(let j=0;j<9;j++){
        box(x,3.1,z-1.6+j*.4,2.6,.18,.4,j%2?0xa48b6b:z%2?0x852d40:0x215859);
        box(x+.23*sin(j),1.16,z-1.2+j*.3,.36,.25,.27,j%2?0xb85a32:0x566839);
      }
    }
    for(const z of [-18,-5,3,16]){
      for(let j=0;j<7;j++){
        const x=86+j,y=4.3+.07*(j-3)**2;
        box(x,y,z,1,.04,.06,0x251424);
        box(x,y-.18,z,.25,.34,.25,[0xff9755,0xeb4a40,0xffdb71][j%3]);
      }
      shopLights.push({x:89,z,y:4,reach:4,power:.24,color:0xe96e42});
    }
    // Lock water sits behind a rail, with a walkable towpath on the west.
    box(103.8,.02,0,3.4,.07,50,0x102f42);
    wall(103.8,0,3.5,50,1.15);
    for(let z=-24;z<25;z+=2){
      box(102,.54,z,.12,1.14,.12,0x141b22);
      box(102,1.08,z,.13,.12,2.1,0x4d5255);
      box(103.7,.07,z,1.1,.03,.08,0x516675);
    }
    for(const z of [-12,11]){
      box(103.8,.45,z,3.6,.84,.4,0x564738);
      box(103.8,1.1,z,3.6,.17,.45,0x1c1c25);
    }
  }
  function sync(){
    const stage=saveData.ending || saveData.recalled===3 || saveData.memories>=6 ? 51 : (saveData.longNight?.scene||11);
    const next=days.filter(n=>stage>n).length;
    if(next===open)return;
    graph??=nodes.map(n=>[n,n.links]);
    open=next;
    const limit=59+open*12;
    nodes=[];
    for(const [n,links] of graph)if(n.x<limit){
      n.links=links.filter(v=>v.x<limit);nodes.push(n);
    }
    for(const g of gates){
      g.mesh.visible=g.i>=open;
      const at=walls.indexOf(g.wall);
      if(g.mesh.visible && at<0)walls.push(g.wall);
      if(!g.mesh.visible && at>=0)walls.splice(at,1);
    }
  }
  function spread(){
    for(let i=0;i<open;i++){
      const a=people[[10,4,6,7][i]],x=roads[i];
      if(!a)continue;
      Object.assign(a,{x:x-1.1,z:18,wait:0,next:1,points:[{x:x-1.1,z:18},{x:x-1.1,z:-11},{x:52,z:-10},{x:52,z:10},{x,z:10}]});
    }
  }
  return {build,sync,spread,get open(){return open},accessible:o=>o.x<59+12*open};
})();
