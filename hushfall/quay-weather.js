// Bracken Quay showers follow the same clock as the next shift's conversation.
// All gameplay uses the simulation time, independent of render rate and mute.
const quayWeather = (() => {
  const outside = () => mode === "play" && !refuge.inside && !cathedral.active &&
    !feedScenes.active && nightStreet();
  const strength = () => outside() ? clamp((sin(elapsed * .098) - .35) * 2) : 0;
  const sheltered = () => strength() >= .55 && !p.wet && !running() && !victim &&
    !dragging && !leap && !predator.high && !predator.loud && !predator.snake &&
    !streetPowers.silent() && !evolution.bats;
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const matrix = new T.Matrix4(), tint = new T.Color();
  function pool(geometry, capacity, opacity) {
    const mesh = new T.InstancedMesh(geometry, new T.MeshBasicMaterial({
      transparent:true, opacity, depthWrite:false
    }), capacity);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,tint);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = mesh.visible = false;
    scene.add(mesh);
    return mesh;
  }
  const flakes = pool(cube, 168, .65);
  const circles = pool(new T.RingGeometry(.85,1,12).rotateX(-PI/2), 32, .7);
  flakes.name = "Quay rain and sparks";
  circles.name = "Quay ripples";
  const wake = Array.from({length:6}, () => ({time:-10}));
  let cursor = 0;
  function reset() {
    for (const w of wake) w.time = -10;
    flakes.visible = circles.visible = false;
    cursor = 0;
  }
  function splash() {
    if (!outside() || !p.wet || predator.high) return;
    const foot = Math.floor(p.model.phase / PI) % 2 ? -.1 : .1;
    const w = wake[cursor++ % wake.length];
    w.x = p.x + foot*cos(p.dir) + .14*sin(p.dir);
    w.z = p.z + foot*sin(p.dir) - .14*cos(p.dir);
    w.time = elapsed;
    w.radius = running() ? .72 : p.low > .6 ? .28 : .46;
  }
  function place(mesh,x,y,z,w,h,d,color,brightness,lean=0) {
    if (mesh.count >= mesh.instanceMatrix.count || brightness < .025) return;
    matrix.makeScale(w,h,d);
    matrix.elements[4] = lean * h;
    matrix.setPosition(x,y,z);
    mesh.setMatrixAt(mesh.count,matrix);
    mesh.setColorAt(mesh.count++,tint.setHex(color).multiplyScalar(brightness));
  }
  function upload(mesh) {
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    for (const attr of [mesh.instanceMatrix,mesh.instanceColor]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0,mesh.count * attr.itemSize);
      attr.needsUpdate = true;
    }
  }
  // The shower wraps in world space. Turning the camera or taking one step
  // doesn't move every drop with the player. Depth testing hides distant rain.
  const wrap = n => n - 16 * Math.floor((n+8)/16);
  const drops = Array.from({length:104}, (_,i) => ({
    x:8*sin(78.33*i), z:8*cos(137.51*i), start:(i*.61803)%1,
    fall:.84 + .13*(i%4), length:.09 + .028*(i%4)
  }));
  function draw() {
    flakes.count = circles.count = 0;
    if (!outside()) return reset();
    const rain = strength(), t = elapsed, light = detail < .9 || reducedMotion;
    const wind = .13 + .06*sin(t*.61);
    const count = Math.round(rain * (reducedMotion ? 18 : light ? 48 : drops.length));
    for (let i=0;i<count;i++) {
      const a=drops[i], y=8*((a.start+t*a.fall)%1);
      const dx=wrap(a.x-p.x+wind*y), dz=wrap(a.z-p.z);
      const x=p.x+dx, z=p.z+dz;
      if (Math.abs(cam.position.x-x)<.9 && Math.abs(cam.position.z-z)<.9) continue;
      place(flakes,x,.12+8-y,z,.022,a.length,.022,0xaccddd,
        .83*clamp((8-Math.max(Math.abs(dx),Math.abs(dz)))*.65),-wind);
    }
    // Broken streaks of reflected light make the noisy paving recognisable
    // between showers too. Keep the ripples just above the road surface.
    for (let i=0;i<puddles.length;i++) {
      const q=puddles[i], fade=clamp((14-dist(q,p))*.22);
      if (!fade) continue;
      for (let j=0;j<(light?3:6);j++) {
        const pulse = reducedMotion ? .5 : .5+.5*sin(t*2+j*4+i);
        place(flakes,q.x+.15+.14*sin(i+j),.074,q.z+.26*j-.6,
          .18+.38*pulse,.006,.05,j%3 ? 0x98c9d5 : 0xf0bd81,fade*(.4+.4*pulse));
      }
      if (rain && !reducedMotion) for (let j=0;j<(light?1:3);j++) {
        const k=t*1.6+i*.83+j*.37, u=k%1, radius=.04+.24*u;
        place(circles,q.x+.55*sin(23*Math.floor(k)+j),.081,q.z+.9*cos(47*Math.floor(k)+j),
          radius,1,radius,0xafd8e4,fade*rain*(1-u*u));
      }
    }
    for (const w of wake) {
      const u=(t-w.time)/.71;
      if (u<0 || u>=1) continue;
      const radius=.056+w.radius*(1-(1-u)**2);
      place(circles,w.x,.09,w.z,radius,1,radius,0xe1f7fa,1-u*u);
    }
    // A handful of coals lift from between the grate bars, then cool to red.
    if (hypot(p.x-40,p.z-30)<17) for (let j=0;j<(light?5:13);j++) {
      const u=(t*(.45+.072*(j%5))+j*.77)%1;
      place(flakes,40+.44*sin(31*j)+.18*u*sin(7*u+j),.48+1.96*u,
        30.17-.42*u,.036,.052,.036,u<.35?0xffd37c:0xff6826,1.6*(1-u*u));
    }
    upload(flakes);
    upload(circles);
  }
  return {reset,draw,splash,strength,sheltered,outside};
})();
