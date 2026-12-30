// Two small interiors. Bake the timber, tile and glass into one mesh per room.
const rooms = {};
function makeRoom(isBar, job = 0) {
  let group = new T.Group(),
    first = positions.length;
  cameraGrid=group.userData.cameraGrid=new Map();
  const wood = 0x633a29,
    trim = 0x301e22,
    brass = 0xc4864a,
    teal = 0x285051,
    cream = 0xe0b574,
    wine = 0x763432,
    b = box;
  let bulbs = [];
  function lamp(x, y, z) {
    bulbs.push(new T.Vector3(x, y, z));
    b(x, (y + 5) / 2, z, 0.04, 5 - y, 0.04, trim);
    b(x, y + 0.23, z, 0.44, 0.09, 0.44, brass);
    b(x, y + 0.11, z, 0.62, 0.18, 0.62, teal);
    b(x, y - 0.04, z, 0.44, 0.2, 0.44, 0xffe391);
    let l = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: 0xffac55,
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
      }),
    );
    l.position.set(x, y - 0.17, z);
    l.scale.setScalar(3.1);
    group.add(l);
  }
  function windowPane(x, w) {
    b(x, 2, -3.58, w + 0.2, 2.68, 0.24, trim);
    b(x, 2, -3.43, w, 2.42, 0.06, 0x43627a);
    for (let i = 0; i < 9; i++) {
      let h = 0.8 + 0.58 * sin(i * 7.3);
      b(
        x - w * 0.46 + (w * i) / 9,
        0.82 + h * 0.5,
        -3.37,
        w / 9,
        h,
        0.05,
        0x243749,
      );
      if (i % 2)
        b(x - w * 0.46 + (w * i) / 9, 1.16, -3.32, 0.07, 0.14, 0.04, 0xffce71);
    }
    for (let i of [-1, 0, 1])
      b(x + w * i * 0.47, 2, -3.3, 0.09, 2.5, 0.1, trim);
    b(x, 2.22, -3.28, w, 0.077, 0.11, trim);
    b(x, 0.79, -3.25, w + 0.28, 0.12, 0.36, wood);
  }
  function pot(x, z) {
    b(x, 0.29, z, 0.48, 0.55, 0.5, wine);
    for (let j = 0; j < 7; j++)
      b(
        x + 0.27 * sin(j),
        0.72 + 0.18 * cos(j * 3),
        z + 0.23 * cos(j),
        0.18,
        0.42 + 0.28 * sin(j),
        0.16,
        0x426541,
        j,
      );
  }
  for (let j = 0; j < 28; j++)
    b(
      0,
      -0.061,
      -3.65 + j * 0.335,
      12,
      0.12,
      0.33,
      [0x935d3b, 0x805034, 0x855638, 0x895334][j % 4],
    );
  b(0, 2.5, -3.87, 12, 5, 0.3, isBar ? [0x335552, 0x3b4c66, 0x54604f, 0x7c7468, 0x343c49][job] : 0x995444);
  for (let s of [-1, 1]) {
    b(s * 5.97, 2.5, 0, 0.23, 5, 8, 0x604034);
    for (let i = 0; i < 10; i++)
      b(s * 5.81, 1.1, -3.65 + i * 0.85, 0.22, 2.2, 0.08, trim);
  }
  for (let x = -5.7; x < 6; x += 0.47)
    b(x, 0.62, -3.67, 0.44, 1.25, 0.12, wood);
  for (let y of [0.1, 1.24, 3.6, 3.77]) b(0, y, -3.64, 12, 0.09, 0.16, trim);
  if (isBar) {
    windowPane(-4.51, 1.93);
    windowPane(4.62, 1.86);
    b(0, 1.94, -3.57, 6.58, 2.85, 0.19, trim);
    if (job) workWall(job, b, { wood, trim, brass, teal, cream, wine });
    else {
    for (let j = 0; j < 3; j++) {
      let y = 0.92 + 0.76 * j;
      b(0, y, -3.28, 6.58, 0.082, 0.59, wood);
      b(0, y - 0.05, -3.0, 6.6, 0.048, 0.04, brass);
      for (let i = -11; i <= 11; i++) {
        let x = i * 0.27,
          h = 0.27 + Math.abs(sin(i * 77 + j)) * 0.173,
          c = [0x98612b, 0x397566, 0xa74031, 0x648482, 0x754527][
            (i + 11 + j) % 5
          ];
        b(x, y + h * 0.5 + 0.04, -3.24, 0.154, h, 0.16, c);
        b(x, y + h + 0.12, -3.24, 0.067, 0.17, 0.072, c);
        b(
          x,
          y + h * 0.55,
          -3.147,
          0.117,
          0.117,
          0.017,
          i % 3 ? 0xe2bc79 : 0x362422,
        );
        b(x, y + h + 0.204, -3.24, 0.08, 0.04, 0.08, brass);
      }
    }
    for (let i of [-3.35, -1.61, 0, 1.61, 3.35])
      b(i, 2.04, -3.29, 0.095, 2.65, 0.54, wood);
    }
    b(0, 0.5, -1.08, 8.45, 1, 1, wood);
    for (let i = -4; i <= 4; i++) b(i, 0.54, -0.56, 0.83, 0.67, 0.09, trim);
    b(0, 1.07, -1.08, 8.76, 0.16, 1.26, 0x9d6237);
    b(0, 0.96, -0.47, 8.7, 0.052, 0.1, brass);
    if (!job)
    for (let x of [-3, -1, 1, 3]) {
      b(x, 1.163, -1.04, 0.45, 0.018, 0.42, teal);
      b(x + 0.46, 1.31, -1, 0.105, 0.32, 0.09, 0xffd788);
      b(x + 0.46, 1.175, -1, 0.16, 0.05, 0.15, brass);
    }
    for (let x of [-3, 0, 3]) lamp(x, 2.93, -1.14);
    for (let x of [-5, 5]) pot(x, -2.74);
    b(4.95, 0.016, 1.53, 1.4, 0.023, 1.63, wine);
    b(5.73, 1.35, 1.53, 0.14, 2.7, 1.66, trim);
    b(5.62, 1.89, 1.53, 0.09, 0.86, 1.3, 0xffc077);
    for (let i = 0; i < 3; i++)
      b(5.54, 1.88, 1.06 + i * 0.47, 0.08, 0.9, 0.09, trim);
  } else {
    windowPane(0.35, 3.6);
    for (let x of [-1.82, 2.52])
      for (let j = 0; j < 4; j++)
        b(
          x + 0.12 * j,
          1.82,
          -3.2,
          0.128,
          3.38,
          0.28,
          j % 2 ? 0x813839 : 0x622535,
        );
    b(0, 0.01, 0.26, 5, 0.026, 3.25, wine);
    for (let s of [-1, 1]) {
      for (let a of [0, 0.13]) {
        b(0, 0.031, 0.25 + s * (1.5 - a), 4.81, 0.01, 0.045, cream);
        b(s * (2.38 - a), 0.031, 0.25, 0.04, 0.01, 3, cream);
      }
      for (let i = -6; i <= 6; i++)
        b(i * 0.316, 0.04, 0.26 + s * 1.1, 0.126, 0.01, 0.126, brass, 0.785);
    }
    b(-3.85, 0.35, -2.44, 2.28, 0.6, 2.31, wood);
    b(-3.85, 0.68, -2.44, 2.32, 0.27, 2.41, cream);
    b(-3.85, 0.87, -2, 2.37, 0.2, 1.67, teal);
    for (let i of [-1, 1])
      b(-3.86 + 0.55 * i, 0.89, -3.06, 0.91, 0.22, 0.54, 0xefd4ab);
    b(4.13, 0.61, -2.9, 2.68, 1.22, 1.21, wood);
    b(4.13, 1.23, -2.9, 2.79, 0.09, 1.29, cream);
    b(3.5, 1.44, -2.8, 0.3, 0.32, 0.26, teal);
    pot(2.21, -2.48);
    pot(-4.93, 1.33);
    b(-2.17, 0.5, -2.68, 0.68, 1, 0.69, wood);
    b(-2.17, 1.22, -2.68, 0.071, 0.46, 0.08, brass);
    b(-2.17, 1.63, -2.68, 0.68, 0.52, 0.68, 0xffcf70);
    lamp(3.72, 2.84, -2.56);
    lamp(-0.21, 3.45, 0.93);
    lamp(-4.46, 3.21, 1.3);
    b(2.63, 0.089, -0.56, 0.58, 0.15, 0.5, 0x5e797b);
    b(2.63, 0.17, -0.56, 0.45, 0.027, 0.37, 0x30232a);
    for (let i = 0; i < 5; i++)
      b(
        4.1 + i * 0.24,
        1.56,
        -3,
        0.2,
        0.62,
        0.38,
        [teal, wine, cream, trim, brass][i],
      );
  }
  cameraGrid=null;
  return bakeRoom(group, bulbs, first);
}
// Everything box() drew since "first" becomes one lit room.
function bakeRoom(group, bulbs, first) {
  let g = new T.BufferGeometry();
  for (let [k, v] of Object.entries({
    position: positions,
    normal: normals,
    color: colors,
  })) {
    g.setAttribute(k, new T.Float32BufferAttribute(v.slice(first), 3));
    v.length = first;
  }
  const material = new T.ShaderMaterial({
    uniforms: { bulbs: { value: bulbs }, cold:{value:0}, inFlat:{value:0} },
    vertexShader: street.vertexShader,
    fragmentShader: `
 varying vec3 C,P,N; uniform vec3 bulbs[3]; uniform float cold,inFlat;
 void main(){
 float grain=fract(sin(dot(floor((P.xz+vec2(P.y*.14,P.y))*34.),vec2(31.43,54.31)))*8356.3);
 vec3 c=C*vec3(.56,.47,.5)*(.88+.12*N.y+.12*N.z);
 for(int i=0;i<3;i++){
 vec3 l=bulbs[i]-P;
 float f=(.51+.53*max(0.,dot(N,normalize(l))))*exp(-dot(l,l)*.115);
 c+=vec3(1.,.62,.31)*f*(C+.137);}
 if(C.r>.98)c=C;
 if(C.b>C.r*1.26)c+=.26*C;
 c+=.029*grain;
 if(inFlat>.5){
 c=mix(c,c*vec3(.54,.91,1.22),cold);
 vec3 tv=P-vec3(1.45,1.2,-2.5);
 c+=vec3(.03,.12,.19)*exp(-dot(tv,tv)*.68);
 float shaft=exp(-.45*pow(abs(P.x-.35),2.))*(.35+.65*step(.42,fract((P.y+P.z*.34)*5.)));
 c+=vec3(.05,.14,.21)*shaft*(1.-cold*.6);
 }
 vec2 q=mod(gl_FragCoord.xy-.5,2.);
 gl_FragColor=vec4(floor(c*26.+mod(q.x+q.y,2.)*.5+q.y*.25)/26.,1.);
 }`,
  });
  group.add(new T.Mesh(g, material));
  group.visible = false;
  scene.add(group);
  return group;
}
const petCoats = [
  ["Original"], ["Midnight", 0x393947, 0xfff2de, 0x1e202b],
  ["Silver", 0x919daa, 0xf7f2e4, 0x474554],
  ["Honey", 0xe6ac59, 0xffedcb, 0x975327],
  ["Snow", 0xfff6e8, 0xe2d6c5, 0x715345],
  ["Cocoa", 0x704431, 0xe7b47b, 0x392527],
];
const petCollars = [["Teal",0x408890], ["Berry",0xc84458], ["Gold",0xefad37], ["Lilac",0xaf92ec]];
function animal(kind, look = {}) {
  const cat = kind === "cat",
    root = new T.Group(),
    body = new T.Group(),
    head = new T.Group(),
    tail = new T.Group();
  const [,fur = cat ? 0xc26c34 : 0xab6a43,
    pale = 0xffdfad, accent = 0x572f24] = petCoats[look?.coat] || petCoats[0];
  const black = 0x271f29;
  const collar = petCollars[look?.collar]?.[1] ?? 0x408890;
  function part(parent, x, y, z, w, h, d, c) {
    let m = new T.Mesh(cube, new T.MeshBasicMaterial({ color: c }));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  root.add(body);
  body.add(head, tail);
  scene.add(root);
  part(body, 0, 0.38, 0, 0.35, 0.32, 0.68, fur);
  part(body, 0, 0.34, -0.28, 0.31, 0.31, 0.18, pale);
  head.position.set(0, 0.61, -0.33);
  part(head, 0, 0, 0, 0.415, 0.34, 0.34, fur);
  part(head, 0, -0.064, -0.19, 0.265, 0.137, cat ? 0.09 : 0.22, pale);
  part(head, 0, -0.025, cat ? -0.245 : -0.302, 0.095, 0.064, 0.051, black);
  let legs = [];
  for (let s of [-1, 1]) {
    part(
      head,
      0.173 * s,
      cat ? 0.17 : 0,
      0,
      0.105,
      cat ? 0.19 : 0.33,
      0.195,
      cat ? fur : accent,
    ).rotation.z = -0.26 * s;
    part(head, 0.11 * s, 0.043, -0.178, 0.054, 0.073, 0.028, black);
    for (let j of [-1, 1]) {
      let leg = part(body, 0.115 * s, 0.15, 0.229 * j, 0.094, 0.3, 0.108, fur);
      legs.push(leg);
      part(leg, 0, -0.38, 0, 1.02, 0.33, 1.1, pale);
    }
  }
  part(body, 0, 0.5, -0.297, 0.403, 0.072, 0.17, collar);
  if (look?.pattern === 1) {
    part(head, 0, .058, -.172, .065, .216, .012, pale);
    part(body, 0, .48, .09, .362, .13, .32, accent);
  } else if (look?.pattern === 2) {
    for (const x of [-1,0,1]) {
      part(head, x*.063, .133, -.172, .034, x ? .076 : .106, .012, accent);
      part(body, 0, .46, .06+x*.173, .36, .17, .06, accent);
    }
  } else if (look?.pattern === 3) {
    part(head, -.12, .065, -.172, .163, .175, .012, accent);
    part(head, .157, .117, -.172, .094, .098, .012, pale);
    part(body, -.111, .448, .12, .14, .2, .21, pale);
    part(body, .09, .453, -.07, .184, .19, .23, accent);
  }
  // Keep the eyes legible on dark patches.
  if (look?.coat === 1 || look?.pattern === 3)
    for (const side of [-1,1]) part(head, side*.11, .055, -.194, .024, .026, .008, 0xffde89);
  tail.position.set(0, 0.44, 0.298);
  part(tail, 0, 0.193, 0.12, 0.079, 0.461, 0.095, fur).rotation.x = 0.56;
  part(tail, 0, 0.392, 0.254, 0.082, 0.109, 0.096, pale);
  root.scale.setScalar(cat ? 0.82 : 1.04);
  return { root, head, body, tail, legs };
}

// What hangs behind the counter tells you which job this is.
function workWall(job, b, c) {
  if (job === 1) {
    // Cab office: a street map, a key board and the radio.
    b(-0.9, 2, -3.42, 4.5, 2.5, 0.08, 0x1d3a36);
    for (let i = -5; i <= 5; i++) b(-0.9 + i * 0.4, 2, -3.36, 0.035, 2.3, 0.03, 0x6d8f7c);
    for (let i = -3; i <= 3; i++) b(-0.9, 2 + i * 0.33, -3.35, 4.3, 0.035, 0.03, 0x6d8f7c);
    b(-0.9, 1.72, -3.34, 4.3, 0.09, 0.03, 0xd9a852);
    b(-1.72, 2, -3.34, 0.09, 2.3, 0.03, 0xd9a852);
    for (let i = 0; i < 9; i++) b(-2.8 + ((i * 1.7) % 3.9), 1.1 + ((i * 0.83) % 1.9), -3.3, 0.1, 0.1, 0.06, i % 3 ? 0xd65342 : 0xffdf8c);
    b(2.45, 2.1, -3.42, 1.7, 2.1, 0.08, c.wood);
    for (let i = 0; i < 12; i++) {
      const x = 1.85 + (i % 4) * 0.4, y = 2.85 - Math.floor(i / 4) * 0.62;
      b(x, y, -3.35, 0.06, 0.06, 0.07, c.brass);
      if (i !== 6) b(x, y - 0.17, -3.33, 0.075, 0.26, 0.04, i % 2 ? 0xd8c79a : 0xa9b2b4);
    }
    b(1.9, 1.32, -1.1, 0.85, 0.36, 0.5, 0x2b3138);
    b(1.72, 1.34, -0.83, 0.34, 0.2, 0.05, 0xffb45c);
    b(2.18, 1.34, -0.83, 0.14, 0.14, 0.06, c.brass);
    for (const x of [-2.6, -0.6]) b(x, 1.17, -0.95, 0.6, 0.03, 0.42, 0xe6dcc4);
  } else if (job === 2) {
    // Sorting office: pigeonholes, parcels and a scale.
    for (let r = 0; r < 5; r++)
      for (let k = 0; k < 10; k++) {
        const x = -2.93 + k * 0.65, y = 0.95 + r * 0.55;
        b(x, y, -3.4, 0.56, 0.46, 0.1, 0x241c1d);
        for (let n = 0; n < (k * 7 + r * 5) % 4; n++) b(x - 0.15 + n * 0.12, y - 0.05, -3.26, 0.05, 0.3, 0.22, [0xe9dfc6, 0xcfd8da, 0xe3b98a][(n + k) % 3]);
      }
    for (let k = 0; k <= 10; k++) b(-3.26 + k * 0.65, 2.05, -3.24, 0.06, 2.85, 0.36, c.wood);
    for (let r = 0; r <= 5; r++) b(0, 0.67 + r * 0.55, -3.24, 6.56, 0.06, 0.36, c.wood);
    for (const [x, w, h] of [[-2.7, 0.8, 0.44], [-1.9, 0.5, 0.3], [2.75, 0.6, 0.5]]) {
      b(x, 1.15 + h / 2, -1.1, w, h, 0.56, 0xa87a4c);
      b(x, 1.152 + h / 2, -1.1, 0.07, h + 0.02, 0.58, 0xe6d7b4);
    }
    b(0.9, 1.3, -1.1, 0.5, 0.3, 0.44, 0x43636a);
    b(0.9, 1.47, -1.1, 0.66, 0.05, 0.55, 0xb9bdb8);
  } else if (job === 3) {
    // Butcher: white tile, a rail of hooks, and trays on the counter.
    b(0, 1.94, -3.44, 6.5, 2.8, 0.08, 0xb9b3a6);
    for (let k = 0; k <= 13; k++) b(-3.25 + k * 0.5, 1.94, -3.39, 0.022, 2.8, 0.02, 0x8b877f);
    for (let r = 0; r <= 6; r++) b(0, 0.6 + r * 0.46, -3.39, 6.5, 0.022, 0.02, 0x8b877f);
    b(0, 3.02, -3.05, 6.3, 0.07, 0.07, 0x9da3a6);
    for (let k = 0; k < 8; k++) {
      const x = -2.8 + k * 0.8, long = k % 3 === 1;
      b(x, 2.88, -3.05, 0.03, 0.24, 0.03, 0xc9cdcf);
      if (long) for (let n = 0; n < 5; n++) b(x + 0.05 * (n % 2), 2.68 - n * 0.23, -3.05, 0.15, 0.21, 0.15, 0x9c4a3d);
      else {
        b(x, 2.45, -3.05, 0.4, 0.66, 0.3, 0x8d3436);
        b(x, 2.45, -2.89, 0.12, 0.56, 0.03, 0xe0c6b0);
        b(x, 2.02, -3.05, 0.12, 0.3, 0.12, 0xe6dccb);
      }
    }
    for (const x of [-2.9, -0.95, 1, 2.9]) {
      b(x, 1.18, -1.1, 1.2, 0.05, 0.66, 0xaeb4b4);
      for (let n = 0; n < 4; n++) b(x - 0.4 + n * 0.27, 1.25, -1.1, 0.21, 0.1, 0.44, n % 2 ? 0xa4413f : 0x7e2f31);
    }
  } else {
    // Security desk: a wall of cameras and a ring of keys.
    b(0, 2.05, -3.45, 6.4, 2.6, 0.08, 0x1b2129);
    for (let r = 0; r < 2; r++)
      for (let k = 0; k < 4; k++) {
        const x = -2.3 + k * 1.5, y = 1.5 + r * 1.12;
        b(x, y, -3.32, 1.34, 0.98, 0.24, 0x0f141a);
        b(x, y, -3.18, 1.18, 0.82, 0.03, 0x4c7282);
        b(x, y - 0.27, -3.16, 1.18, 0.26, 0.02, 0x2f4b58);
        b(x - 0.3 + (k % 3) * 0.25, y + 0.02, -3.15, 0.12, 0.5, 0.02, 0x1f333d);
        if (k + r !== 3) b(x + 0.36, y + 0.22, -3.15, 0.08, 0.08, 0.02, 0xffe9b0);
      }
    b(-2.2, 1.27, -1.1, 0.7, 0.24, 0.5, 0x2b3138);
    b(-2.2, 1.4, -1.06, 0.5, 0.03, 0.3, 0x59656c);
    b(2.3, 1.22, -1, 0.5, 0.12, 0.36, 0xe6dcc4);
    for (let n = 0; n < 5; n++) b(0.5 + n * 0.12, 1.2, -1, 0.05, 0.05, 0.26, c.brass);
  }
}
// The counter room depends on the job. The flat is always the same.
function roomMesh(name) {
  if (name === "shop") return shopRoom(story.shop);
  const job = name === "bar" ? jobIndex() : 0;
  return (rooms[name + (job || "")] ??= makeRoom(name === "bar", job));
}
