// The Common: the wood behind Yew Park. It has its own trees to walk around,
// its own moonlight, and nothing of the town but a glow over the wall.
const common = (() => {
  const OZ = -400;
  // Where the moon gets in: x, z, radius. The shader and the deer use the same list.
  const glades = [[-6.5, 7, 4.2], [10, -9, 6], [-12, -19, 6.4], [15, -27, 5.4]];
  const path = [[0, 30], [1.4, 22], [-1, 15], [-6, 8], [-5, 1], [1, -4], [9, -8], [4, -15], [-6, -18], [-13, -20], [-3, -26], [9, -28], [16, -27]];
  const streamZ = (x) => 3 + 2.4 * sin(x * 0.17) + 0.9 * sin(x * 0.43);
  const group = new T.Group(), trunks = [], ferns = [], paths = [];
  let mesh = null, material = null, cityWalls = null, cityNodes = null, leaves = null, on = false;
  let seed = 90417;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const off = (x, z) => {
    let best = 99;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [bx, bz] = path[i], dx = bx - ax, dz = bz - az,
        t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
      best = Math.min(best, hypot(x - ax - dx * t, z - az - dz * t));
    }
    return best;
  };
  const P = [], C = [], N = [], foliage=[];
  function tri(a, b, c, col, n) {
    for (const v of [a, b, c]) {
      P.push(v[0], v[1], v[2] + OZ);
      N.push(...n);
      foliage.push(0);
      C.push(((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255);
    }
  }
  const tint = (c, k) => [16, 8, 0].reduce((s, b) => s | (clamp(((c >> b) & 255) * k, 0, 250) << b), 0);
  // A tapered beam between two points, for trunks, boughs, roots and rails.
  function beam(a, b, w, v, col, sides = 5) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hypot(...d) || 1, u = d.map((o) => o / l);
    let s = Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [u[2], 0, -u[0]];
    const sl = hypot(...s);
    s = s.map((o) => o / sl);
    const t = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]];
    const ring = (o, r, k) => {
      const f = (k / sides) * PI * 2, x = cos(f), y = sin(f);
      return [0, 1, 2].map((i) => o[i] + (s[i] * x + t[i] * y) * r);
    };
    for (let k = 0; k < sides; k++) {
      const f = ((k + 0.5) / sides) * PI * 2, n = [0, 1, 2].map((i) => s[i] * cos(f) + t[i] * sin(f)), c = tint(col, 0.88 + 0.24 * rnd());
      const q = [ring(a, w, k), ring(a, w, k + 1), ring(b, v, k + 1), ring(b, v, k)];
      tri(q[0], q[1], q[2], c, n);
      tri(q[0], q[2], q[3], c, n);
    }
  }
  // A ragged clump of leaves: a squashed ball with its corners pulled about.
  function clump(x, y, z, r, h, col) {
    const top = [x, y + h, z], low = [x, y - h * 0.6, z], K = 6, a = [];
    for (let k = 0; k < K; k++) {
      const f = (k / K) * PI * 2 + rnd(), q = r * (0.75 + 0.5 * rnd());
      a.push([x + q * cos(f), y + h * (rnd() - 0.45) * 0.8, z + q * sin(f)]);
    }
    a.forEach((o, k) => {
      const e = a[(k + 1) % K], f = atan2(o[2] + e[2] - 2 * z, o[0] + e[0] - 2 * x), n = [cos(f) * 0.6, 0.7, sin(f) * 0.6];
      tri(top, o, e, tint(col, 0.85 + 0.35 * rnd()), n);
      tri(low, e, o, tint(col, 0.55 + 0.2 * rnd()), [cos(f) * 0.6, -0.7, sin(f) * 0.6]);
    });
  }
  function blade(x, z, f, l, h, w, col, y = 0) {
    const s = [cos(f) * w, 0, sin(f) * w], m = [x + sin(f) * l * 0.55, y + h, z - cos(f) * l * 0.55], e = [x + sin(f) * l, y + h * 0.62, z - cos(f) * l], n = [sin(f) * 0.3, 0.9, -cos(f) * 0.3];
    tri([x - s[0] * 0.4, y, z - s[2] * 0.4], [m[0] + s[0], m[1], m[2] + s[2]], [m[0] - s[0], m[1], m[2] - s[2]], col, n);
    tri([m[0] - s[0], m[1], m[2] - s[2]], [m[0] + s[0], m[1], m[2] + s[2]], e, tint(col, 1.16), n);
    foliage.fill(1,foliage.length-6);
  }
  function fern(x, z, k) {
    const c = [0x35503a, 0x41583a, 0x5c5a34, 0x2f4a40][Math.floor(rnd() * 4)];
    for (let i = 0; i < 8; i++) blade(x, z, i * 0.79 + rnd() * 0.4, k * (0.7 + 0.5 * rnd()), k * (0.45 + 0.3 * rnd()), 0.1 * k, tint(c, 0.8 + 0.4 * rnd()));
  }
  function tree(x, z, kind) {
    const lean = [(rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9], h = 9 + rnd() * 5, r = kind === 1 ? 0.13 + rnd() * 0.06 : 0.22 + rnd() * 0.2;
    const bark = kind === 1 ? 0xb9b8a8 : [0x4a3b34, 0x54463a, 0x3d3634, 0x4b4436][Math.floor(rnd() * 4)];
    const at = (t) => [x + lean[0] * t * t, h * t, z + lean[1] * t * t];
    beam([x, -0.05, z], at(0.12), r * 1.5, r * 1.05, bark, 6);
    beam(at(0.12), at(0.5), r * 1.05, r * 0.78, bark, 6);
    beam(at(0.5), at(1), r * 0.78, r * 0.2, bark, 5);
    if (kind === 1) for (let i = 0; i < 7; i++) {
      const y = 0.5 + i * 0.75 + rnd() * 0.3, f = rnd() * 6.3;
      beam([x + sin(f) * r * 0.8, y, z - cos(f) * r * 0.8], [x + sin(f + 0.9) * r * 1.02, y + 0.03, z - cos(f + 0.9) * r * 1.02], 0.035, 0.02, 0x2b2927, 3);
    }
    for (let i = 0; i < 4; i++) {
      const f = i * 1.57 + rnd();
      beam([x + sin(f) * r, 0.22, z - cos(f) * r], [x + sin(f) * (r + 0.5 + rnd() * 0.4), -0.02, z - cos(f) * (r + 0.5 + rnd() * 0.4)], r * 0.42, 0.04, bark, 4);
    }
    if (kind === 2) {
      for (let i = 0; i < 6; i++) clump(...at(0.28 + i * 0.13).map((v, j) => (j === 1 ? v : v + (rnd() - 0.5) * 0.2)), 2.3 - i * 0.33, 0.7, [0x1c3431, 0x223c35, 0x1a2f33][i % 3]);
      return;
    }
    const leaf = kind === 1 ? [0x6d6a34, 0x7d6b33, 0x59603a] : [0x24403a, 0x2d4a38, 0x4e4a30, 0x5f4a2c];
    for (let i = 0; i < 7; i++) {
      const t = 0.3 + i * 0.1, o = at(t), f = i * 2.4 + rnd(), l = (1.1 - t) * (2.6 + rnd() * 1.4), e = [o[0] + sin(f) * l, o[1] + l * (0.35 + rnd() * 0.5), o[2] - cos(f) * l];
      beam(o, e, r * 0.36, 0.03, bark, 4);
      if (i > 0 || rnd() < 0.4) clump(...e, 0.9 + rnd() * 0.9, 0.5 + rnd() * 0.4, leaf[Math.floor(rnd() * leaf.length)]);
      if (rnd() < 0.5) beam([(o[0] + e[0]) / 2, (o[1] + e[1]) / 2, (o[2] + e[2]) / 2], [e[0] + rnd() - 0.5, e[1] - 0.5, e[2] + rnd() - 0.5], 0.035, 0.012, bark, 3);
    }
  }
  function build() {
    // Ground: leaf mould, a trodden path, grass where light gets in, and water.
    for (let x = -34; x < 34; x += 1) for (let z = -38; z < 34; z += 1) {
      const o = off(x + 0.5, z + 0.5), s = Math.abs(z + 0.5 - streamZ(x + 0.5)), light = glades.some((g) => hypot(x - g[0], z - g[1]) < g[2] + 0.5);
      const c = s < 0.9 ? 0x2d4c5c : s < 1.7 ? 0x37352f : o < 0.75 ? 0x5d5245 : o < 1.3 ? 0x4b4539 : light ? 0x49523f : [0x3b3a2f, 0x423b2f, 0x343a30][Math.floor(rnd() * 3)];
      const y = s < 0.9 ? -0.05 : 0.0, k = 0.9 + 0.2 * rnd();
      tri([x, y, z], [x, y, z + 1], [x + 1, y, z + 1], tint(c, k), [0, 1, 0]);
      tri([x, y, z], [x + 1, y, z + 1], [x + 1, y, z], tint(c, k * (0.94 + 0.12 * rnd())), [0, 1, 0]);
      for (let i = 0; i < (s < 1.2 || o < 0.8 ? 0 : light ? 5 : 2); i++) {
        const f = rnd() * 6.3;
        if (light) blade(x + rnd(), z + rnd(), f, 0.16, 0.18 + rnd() * 0.16, 0.022, tint(0x66704e, 0.7 + rnd() * 0.5));
        else {
          const px = x + rnd(), pz = z + rnd(), r = 0.09;
          tri([px, 0.012, pz], [px + r * sin(f), 0.02, pz - r * cos(f)], [px + r * cos(f), 0.012, pz + r * sin(f)], [0x7a5a34, 0x8a4f2c, 0x5c5130, 0x6b4630][i % 4], [0, 1, 0]);
        }
      }
      // Moon on moving water.
      if (s < 0.7 && rnd() < 0.6) tri([x + rnd() * 0.4, -0.03, z + 0.4], [x + 0.9, -0.03, z + 0.46], [x + 0.5, -0.03, z + 0.5], 0x7ea2b0, [0, 1, 0]);
      if (s > 0.8 && s < 1.3 && rnd() < 0.4) clump(x + rnd(), 0.04, z + rnd(), 0.2 + rnd() * 0.2, 0.13, 0x5a5f61);
    }
    // Stepping stones where the path meets the stream.
    for (let i = 0; i < 4; i++) clump(-5.2 + 0.24 * sin(i * 3), 0, streamZ(-5) - 1.1 + i * 0.7, 0.42, 0.09, 0x7d8482);
    const solid = (x, z, r, h = 9) => trunks.push({ x, z: z + OZ, w: r, d: r, h });
    const spots = [], free = (x, z, gap) => spots.every((o) => hypot(o[0] - x, o[1] - z) > gap);
    for (let i = 0; i < 1500 && spots.length < 175; i++) {
      const x = -32 + rnd() * 64, z = -36 + rnd() * 65, edge = Math.abs(x) > 24 || z < -33;
      if (off(x, z) < 1.7 || Math.abs(z - streamZ(x)) < 1.7 || glades.some((g) => hypot(x - g[0], z - g[1]) < g[2] - 0.3) || !free(x, z, edge ? 1.9 : 2.7)) continue;
      spots.push([x, z]);
      const kind = rnd() < 0.2 ? 1 : edge && rnd() < 0.6 ? 2 : rnd() < 0.14 ? 2 : 0;
      tree(x, z, kind);
      solid(x, z, kind === 1 ? 0.16 : 0.27);
    }
    // Ferns crowd the edges of the light, where someone would want to hide.
    for (const [gx, gz, r] of glades) for (let i = 0; i < 17; i++) {
      const f = (i / 17) * 6.3 + rnd() * 0.3, x = gx + sin(f) * (r + 0.5 + rnd() * 1.1), z = gz - cos(f) * (r + 0.5 + rnd() * 1.1);
      if (off(x, z) < 1 || Math.abs(z - streamZ(x)) < 1.2) continue;
      fern(x, z, 0.8 + rnd() * 0.5);
      ferns.push({ x, z: z + OZ });
    }
    for (let i = 0; i < 170; i++) {
      const x = -30 + rnd() * 60, z = -35 + rnd() * 62;
      if (off(x, z) > 1.2 && Math.abs(z - streamZ(x)) > 1.3) fern(x, z, 0.35 + rnd() * 0.5);
    }
    // A tree that came down years ago.
    beam([7.5, 0.34, -1.5], [13.4, 0.42, -2.6], 0.4, 0.27, 0x4a4136, 7);
    for (let i = 0; i < 9; i++) clump(7.8 + i * 0.6, 0.66, -1.6 - i * 0.11, 0.24, 0.07, 0x55704a);
    for (let i = 0; i < 6; i++) beam([7.4, 0.35, -1.5], [6.7 - rnd() * 0.4, 0.1 + i * 0.22, -1.9 + i * 0.2], 0.09, 0.02, 0x4a4136, 3);
    for (let i = 0; i < 6; i++) trunks.push({ x: 8 + i, z: -1.6 - i * 0.18 + OZ, w: 0.5, d: 0.42, h: 0.75 });
    // The park wall and its gate, with the town's light behind them.
    for (let x = -34; x < 34; x += 0.9) for (let y = 0; y < 5; y++) {
      if (Math.abs(x + 0.45) < 1.5) continue;
      const w = 0.42, c = tint([0x4c4f50, 0x575653, 0x434a4d][Math.floor(rnd() * 3)], 0.85 + rnd() * 0.3), X = x + (y % 2) * 0.4, a = y * 0.46, z = 31;
      const q = [[X, a, z], [X + 0.86, a, z], [X + 0.86, a + 0.43, z], [X, a + 0.43, z]];
      tri(q[0], q[1], q[2], c, [0, 0, -1]);
      tri(q[0], q[2], q[3], c, [0, 0, -1]);
      if (y === 4) {
        tri([X, 2.3, z], [X + 0.86, 2.3, z], [X + 0.86, 2.3, z + w], tint(c, 1.2), [0, 1, 0]);
        tri([X, 2.3, z], [X + 0.86, 2.3, z + w], [X, 2.3, z + w], tint(c, 1.2), [0, 1, 0]);
      }
    }
    for (const s of [-1, 1]) {
      beam([s * 1.6, 0, 31], [s * 1.6, 3, 31], 0.32, 0.3, 0x5b5d5a, 4);
      clump(s * 1.6, 3.2, 31, 0.34, 0.3, 0x5b5d5a);
    }
    for (let i = 0; i < 11; i++) {
      const x = -1.25 + i * 0.25;
      beam([x, 0.1, 31], [x, 2.35 + 0.25 * cos(x * 1.2), 31], 0.022, 0.022, 0x14191c, 4);
      clump(x, 2.4 + 0.25 * cos(x * 1.2), 31, 0.05, 0.09, 0x14191c);
    }
    for (const y of [0.35, 1.9]) beam([-1.3, y, 31], [1.3, y, 31], 0.03, 0.03, 0x14191c, 4);
    trunks.push({ x: 0, z: 31.2 + OZ, w: 36, d: 0.5, h: 9 }, { x: 0, z: -37 + OZ, w: 36, d: 0.6, h: 9 }, { x: -32, z: OZ, w: 0.6, d: 40, h: 9 }, { x: 32, z: OZ, w: 0.6, d: 40, h: 9 });
    // The moon, low through the far trees.
    for (let k = 0; k < 14; k++) {
      const f = (i) => [-9 + 3.1 * cos((i / 14) * PI * 2), 25 + 3.1 * sin((i / 14) * PI * 2), -88];
      tri([-9, 25, -88], f(k), f(k + 1), 0xfcf6e2, [0, 0, 1]);
    }
    const geo = new T.BufferGeometry();
    for (const [name, v] of [["position", P], ["normal", N], ["color", C]]) geo.setAttribute(name, new T.Float32BufferAttribute(v, 3));
    geo.setAttribute("leaf",new T.Uint8BufferAttribute(foliage,1));
    foliage.length=0;
    P.length = N.length = C.length = 0;
    material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { glades: { value: glades.map(([x, z, r]) => new T.Vector3(x, z + OZ, r)) }, tick: { value: 0 }, focus: street.uniforms.focus },
      vertexShader: `
attribute float leaf;varying float smallLeaf;attribute vec3 color;varying vec3 C,P,N;uniform float tick;
void main(){smallLeaf=leaf;C=color;P=position;N=normal;
vec3 q=position;
// Everything above head height moves a little, and never together.
float up=smoothstep(2.6,9.,q.y)*step(q.y,20.);
q.x+=up*.13*sin(tick*.9+q.z*.4+q.y*.3);q.z+=up*.09*cos(tick*.7+q.x*.5);
gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
      fragmentShader: `
varying float smallLeaf;varying vec3 C,P,N;uniform vec3 glades[4];uniform float tick;uniform vec4 focus;
float hash(vec2 q){return fract(sin(dot(q,vec2(31.43,54.31)))*8356.3);}
void main(){
float grain=hash(floor((P.xz+vec2(P.y*.14,P.y))*26.));
if(C.r>.95){gl_FragColor=vec4(C*(.86+.14*hash(floor(P.xy*1.6))),1.);return;}
vec3 v=cameraPosition-P;float d=length(v);
// Only individual blades between the lens and the player may thin out.
if(smallLeaf>.5 && focus.w>0. && focus.z>.01){
 vec2 axis=(cameraPosition.xz-focus.xy)/focus.z;
 float along=dot(v.xz,axis);
 if(along>0. && along<focus.z && abs(dot(v.xz,vec2(-axis.y,axis.x)))<.45
    && mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<.5)discard;
}
float moon=0.;
for(int i=0;i<4;i++)moon=max(moon,1.-smoothstep(glades[i].z*.62,glades[i].z*1.04,distance(P.xz,glades[i].xy)));
// Between the glades it comes down in coins.
vec2 q=P.xz*1.15+vec2(P.y*.4,P.y*.2);
float coin=smoothstep(.72,.98,sin(q.x*1.7+sin(q.y*1.3))*sin(q.y*1.9+cos(q.x*.8))+.12*sin(tick*.6+q.x));
moon=max(moon,coin*.42)*(.86+.22*grain);
float face=.45+.55*max(0.,dot(N,normalize(vec3(-.25,.8,-.5))));
vec3 c=C*vec3(.42,.52,.62)*(.72+.28*N.y)*(.86+.28*grain);
c+=C*vec3(.98,1.08,1.3)*moon*face+vec3(.02,.034,.05)*moon;
// The town, over the wall behind.
c+=C*vec3(.5,.26,.1)*smoothstep(16.,32.,P.z+400.)*(.4+.6*max(0.,N.z));
float f=1.-exp(-pow(d*.036,1.8));
c=mix(c,mix(vec3(.115,.17,.2),vec3(.2,.27,.31),smoothstep(2.,22.,P.y)),f);
vec2 g=mod(gl_FragCoord.xy-.5,2.);
gl_FragColor=vec4(floor(c*27.+mod(g.x+g.y,2.)*.5+g.y*.25)/27.,1.);}`,
    });
    mesh = new T.Mesh(geo, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    // Leaves on the wind. They show which way your scent is going.
    leaves = new T.Group();
    extraGroups.push(leaves);
    for (let i = 0; i < 26; i++) prop(leaves, "block", 0, 0, 0, 0.09, 0.02, 0.07, [0xa77a3c, 0x8f5a30, 0x77733c][i % 3]).userData.at = [rnd() * 14 - 7, rnd() * 2.6 + 0.15, rnd() * 14 - 7];
    for (let x = -30; x <= 30; x += 2) for (let z = -35; z <= 29; z += 2) paths.push({ x, z: z + OZ });
  }
  function enter() {
    if (on) return;
    if (!mesh) build();
    on = true;
    cityWalls = walls.splice(0, walls.length, ...trunks);
    cityNodes = nodes;
    if (!paths.ready) {
      const free = paths.filter((o) => !blocked(o.x, o.z, 0.42));
      for (const n of free) n.links = free.filter((o) => o !== n && Math.abs(o.x - n.x) < 4.1 && dist(n, o) < 4.1 && clear(n, o, 0.36));
      paths.splice(0, paths.length, ...free.filter((n) => n.links.length));
      paths.ready = true;
    }
    nodes = paths;
    mesh.visible = leaves.visible = true;
    city.visible = false;
    posters.visible = false;
    clothMaterial.uniforms.wood.value = 1;
    clothMaterial.uniforms.glades.value = material.uniforms.glades.value;
    clothMaterial.uniforms.mist.value = 0.02;
    scene.background.set(0x1d2b33);
  }
  function leave() {
    if (!on) return;
    on = false;
    walls.splice(0, walls.length, ...cityWalls);
    nodes = cityNodes;
    mesh.visible = leaves.visible = false;
    clothMaterial.uniforms.wood.value = 0;
    clothMaterial.uniforms.mist.value = S.fog;
    scene.background.copy(nightSky);
  }
  // Which way the air is moving. It shifts, but slowly enough to plan around.
  const wind = () => 2.3 + 1.5 * sin(roomTime * 0.055);
  function tick(dt) {
    material.uniforms.tick.value = roomTime;
    const w = wind();
    for (const m of leaves.children) {
      const o = m.userData.at;
      o[0] += sin(w) * dt * 1.5;
      o[2] -= cos(w) * dt * 1.5;
      for (const k of [0, 2]) if (Math.abs(o[k]) > 7) o[k] -= 14 * Math.sign(o[k]);
      m.position.set(p.x + o[0], o[1] + 0.3 * sin(roomTime * 1.7 + o[0]), p.z + o[2]);
      m.rotation.set(roomTime * 2 + o[0], o[2], roomTime * 1.4);
    }
  }
  // How plainly the moon shows somebody. The same circles the ground is lit with.
  function moonAt(a) {
    let m = 0.07;
    for (const [x, z, r] of glades) {
      const t = clamp((dist(a, { x, z: z + OZ }) - r * 0.62) / (r * 0.42));
      m = Math.max(m, 1 - t * t * (3 - 2 * t));
    }
    if (a.low > 0.5 && ferns.some((f) => dist(f, a) < 1)) m *= 0.35;
    return m;
  }
  return {
    enter, leave, tick, wind, moonAt, OZ,
    wet: (a) => Math.abs(a.z - OZ - streamZ(a.x)) < 0.85 && Math.abs(a.x + 5.1) > 0.7,
    glades: glades.map(([x, z, r]) => ({ x, z: z + OZ, r })),
    at: (x, z) => ({ x, z: z + OZ }),
    get on() { return on; },
  };
})();
