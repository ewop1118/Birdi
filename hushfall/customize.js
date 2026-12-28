// Customization uses the existing Hushfall rig and instanced cloth shader.
const HFStyles = ["Short afro","Medium afro","Large afro","Afro puffs","High top fade","Low fade","Taper fade","360 waves","Twist out","Two-strand twists","Short locs","Long locs","Loc bun","Box braids","Knotless braids","Straight cornrows","Patterned cornrows","Bantu knots","Braided ponytail","Curly mohawk","Silk press","Bald"];
const HFTones = [0x38201b,0x48271e,0x553025,0x654033,0x754536,0x87513a,0x985e46,0xa96d50,0x70483e,0x543b38,0x392a2b];
let hfLook={hair:1,skin:4,color:0x20171a};
try { const saved=JSON.parse(localStorage.getItem("hushfall:appearance")); if(saved && HFStyles[saved.hair] && HFTones[saved.skin]) hfLook={...hfLook,...saved}; } catch {}
function hfApply(rig, look=hfLook) {
  if (!rig.hfBase) return;
  for(const m of rig.hfBase.skin) m.material.color.setHex(new T.Color(HFTones[look.skin]).multiplyScalar(m.userData.hfShade).getHex());
  for(const m of rig.hfBase.hair) m.userData.part=undefined;
  if(rig.hfHair){rig.hfHair.traverse(m=>{if(m.isMesh)m.material.dispose()});rig.head.remove(rig.hfHair);}
  const group=new T.Group();rig.head.add(group);rig.hfHair=group;rig.hfSwing=[];
  const material=new T.MeshBasicMaterial({color:look.color});
  function piece(kind,x,y,z,w,h,d,parent=group){const m=new T.Mesh(shapes[kind],material);m.userData.part=kind;m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;}
  const coil=(x,y,z,w=.075,h=w,d=w)=>piece("ball",x,y,z,w,h,d);
  function strand(x,z,length,braid=false,tilt=0){const g=new T.Group();g.position.set(x,.27,z);g.rotation.z=tilt;group.add(g);rig.hfSwing.push(g);const n=braid?5:3;for(let i=0;i<n;i++)piece(braid?"ball":"limb",braid?Math.sin(i*2)*.009:0,-length*(i+.5)/n,0,braid?.035:.037,length/n*1.2,.037,g);}
  const id=look.hair;if(id===21)return;
  if(id<=2||id===8){const r=[.12,.15,.19][id]||.15;for(let i=0;i<20;i++){const a=i*2.399,b=Math.acos(1-i/20);coil(Math.sin(b)*Math.cos(a)*r,.23+Math.cos(b)*r*.8,Math.sin(b)*Math.sin(a)*r,.085,id===8?.11:.085,.085);}}
  else if(id===3){for(const side of [-1,1])for(let i=0;i<7;i++)coil(side*.13+Math.cos(i)*.045,.31+Math.sin(i)*.045,.02,.10);}
  else if(id===4){piece("block",0,.32,.01,.23,.15,.23);for(let i=0;i<5;i++)coil((i-2)*.045,.39,.01,.07);}
  else if(id>=5&&id<=7){coil(0,.27,.01,.25,id===5?.10:.065,.26);if(id===7)for(let i=0;i<12;i++)coil(Math.cos(i)*.09,.31,Math.sin(i)*.09,.038,.018,.038);}
  else if(id===15||id===16){for(let k=-2;k<=2;k++)for(let j=0;j<5;j++){let a=j*Math.PI/5;coil(k*.043+(id===16?Math.sin(a*3)*.014:0),.19+Math.sin(a)*.14,Math.cos(a)*.12,.036,.035,.063);}}
  else if(id===17){for(let i=0;i<7;i++)coil(Math.cos(i)*.085,.33,Math.sin(i)*.085,.075,.10,.075);}
  else if(id===19){for(let i=-3;i<=3;i++)coil(0,.34,i*.04,.11,.17,.085);}
  else if(id===20){coil(0,.26,.025,.26,.13,.27);for(let i=-3;i<=3;i++)piece("block",i*.034,.13,.11,.036,.29,.05);}
  else {coil(0,.26,.02,.24,.11,.25);for(let i=0;i<10;i++){let a=i*Math.PI/5;strand(Math.cos(a)*.115,Math.sin(a)*.115,id===9||id===10?.12:id===12?.09:id===14?.28:.34,[9,13,14,18].includes(id));}if(id===12)coil(0,.34,.13,.14);if(id===18)strand(0,.15,.43,true);}
}
function hfAnimate(rig,speed,air){for(const [i,g] of (rig.hfSwing||[]).entries())g.rotation.x=Math.sin(rig.phase+i*.4)*Math.min(.24,speed*.035)+air*.25;}
function hfCreator(){const box=document.createElement("div");box.style.cssText="display:grid;gap:8px;max-height:40vh;overflow:auto;touch-action:pan-y";function field(label,options,value,change){let l=document.createElement("label"),s=document.createElement("select");l.textContent=label+" ";s.style.cssText="font:inherit;background:#202d38;color:white;padding:8px;max-width:100%";options.forEach(([name,v])=>s.add(new Option(name,v)));s.value=value;s.onchange=()=>{change(Number(s.value));try{localStorage.setItem("hushfall:appearance",JSON.stringify(hfLook))}catch{}hfApply(p.model);};l.append(s);box.append(l);}field("Hair",HFStyles.map((n,i)=>[n,i]),hfLook.hair,v=>hfLook.hair=v);field("Skin",HFTones.map((n,i)=>["Tone "+(i+1),i]),hfLook.skin,v=>hfLook.skin=v);field("Hair color",[["Black",0x20171a],["Brown",0x573728],["Copper",0xa45d39],["Silver",0xbab4b0],["Violet",0x73568c]],hfLook.color,v=>hfLook.color=v);panel("Character creator","Choose your appearance. It is saved on this device.",[["Done",()=>{}]],true);$("extra").append(box);}
