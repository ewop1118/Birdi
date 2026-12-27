/* Wyrmcrown · js/wyrmgl.js: the dragons, lit. One small WebGL canvas that nobody sees paints each dragon in turn, scales, veins, shadows and all,
   and the painted world copies it in. If a machine cannot do this, the older cut-out dragon steps in, and the story goes on. */
(function (GL, WY) {
  "use strict";
  const F = WY.Form, Po = WY.Pose, Dr = WY.Dragon, { B } = F, { clamp, lerp } = GL.U, S = Math.sin, C = Math.cos, max = Math.max, min = Math.min, Gx = (WY.Gl = { on: 1 }), W = F.WIDE;
  let gl = null, cv = null, dead = 0, P = null, tex = null, shT = null, gT = null, dynB = null, dynV = null, dynI = 0, buf = null, lost = 0, maxPx = 1400; const NB = (B.n + 1) * 3, SHM = 1024, kept = new Map();
  const rgb = (h) => { const n = parseInt(h.slice(1), 16), q = (v) => ((v / 255) ** 2.2); return [q((n >> 16) & 255), q((n >> 8) & 255), q(n & 255)]; };

  const VS = `#version 300 es
precision highp float;layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aA;layout(location=3) in vec4 aK;layout(location=4) in vec4 aJ;layout(location=5) in vec4 aW;
uniform vec4 uM[${NB}];uniform vec4 uView;uniform vec4 uCam;uniform vec4 uBox;uniform mat4 uSh;uniform float uOut;uniform vec3 uFall;
out vec3 vR,vRN,vP,vN,vX,vY,vZ;out vec4 vA,vK,vS;flat out float vD;
void main(){vec4 p=vec4(aP,1.);vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.);for(int i=0;i<4;i++){int j=int(aJ[i]+.5)*3;float w=aW[i];a+=uM[j]*w;b+=uM[j+1]*w;c+=uM[j+2]*w;}
vec3 q=vec3(dot(a,p),dot(b,p),dot(c,p));mat3 m=mat3(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z);vec3 n=normalize(m*aN);
mat3 Y=mat3(uView.x,0.,uView.y,0.,1.,0.,-uView.y,0.,uView.x);q=Y*q;n=Y*n;vR=aP;vRN=aN;vX=Y*m[0];vY=Y*m[1];vZ=Y*m[2];vA=aA;vK=aK;vD=aK.x;
if(uOut>0.)q+=n*uOut*(aK.x>1.5&&aK.x!=5.?0.:1.);if(uFall.z>.5&&uFall.z<2.5){q.x-=uFall.x*q.y;q.z-=uFall.y*q.y;q.y=0.;}
vP=q;vN=n;vS=uSh*vec4(q+n*3.,1.);
if(uFall.z>1.5){gl_Position=uSh*vec4(q,1.);return;}
float y=q.y-uCam.z,yy=y*uCam.x-q.z*uCam.y,zz=y*uCam.y+q.z*uCam.x,k=uCam.w/(uCam.w-zz);vec2 s=vec2(q.x,yy)*k+vec2(0.,uCam.z);
gl_Position=vec4((s-uBox.xy)*uBox.zw*2.-1.,-zz/3000.,1.);}`;
  const FS = `#version 300 es
precision highp float;precision highp sampler2DShadow;in vec3 vR,vRN,vP,vN,vX,vY,vZ;in vec4 vA,vK,vS;flat in float vD;out vec4 o;
uniform sampler2D uT,uNo;uniform sampler2DShadow uD;uniform vec3 uHide,uBelly,uMem,uHorn,uEye,uMark,uF0,uF1,uF2,uL,uSun,uSky,uGnd,uHaze,uV;uniform vec4 uFire,uMode,uAge,uGl,uPat,uEx;uniform vec4 uScar[4];uniform float uTime;
/* uMode: outline, pattern, holes, haze. uAge: scale size, softness, age 0-4, gaunt. uGl: glow, from, to, hurt. uPat: spare. uEx: gaze x y, wet, lid */
vec4 no(vec2 p){return texture(uNo,p);}
void sc(vec2 uv,float z,out vec4 t){t=texture(uT,uv/z);t.xy=t.xy*2.-1.;}
float sh(){vec3 q=vS.xyz/vS.w*.5+.5;if(q.x<.0||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;float s=0.,e=1./${SHM}.;for(int i=0;i<8;i++){float a=float(i)*2.4+vP.x*.7;s+=texture(uD,vec3(q.xy+vec2(cos(a),sin(a))*e*(.8+float(i)*.36),q.z-.0024));}return s/8.;}
void main(){float kind=floor(vD+.5);vec3 n=normalize(vN),V=uV,rn=normalize(vRN);bool back=dot(n,V)<0.;
if(uMode.x>.5){if(kind>1.5)discard;o=vec4(.012,.005,.003,1.);return;}
float ao=vA.x,big=vA.y,belly=vA.z,limb=vK.y,rough=.9,spec=.15,thru=0.;vec3 col=uHide,em=vec3(0.);vec2 q=vR.xy;vec4 N1=no(vec2(vR.x+vR.z*.6,vR.y-vR.z*.35)/420.),N2=no(vec2(vR.x-vR.z*.8,vR.y+vR.z*.5)/96.);
if(kind<.5){
 /* scales: two sizes of them, laid the way the wind goes, never quite the same twice */
 float zb=180.*uAge.x,zs=84.*uAge.x;vec3 w=pow(abs(rn),vec3(4.));w/=w.x+w.y+w.z;vec4 a,b,t;vec3 d=vec3(0.);float cav=0.,id=0.,B1=smoothstep(.34,.62,big+N2.x*.24-.12);
 vec2 wr=(N1.xy-.5)*16.;vec2 uz=vec2(-vR.x,vR.y)+wr,ul=vec2(-vR.y,vR.x)+wr;
 float L=smoothstep(.35,.65,limb);
 sc(uz,zb,a);sc(uz,zs,b);t=mix(b,a,B1);vec3 dz=vec3(-t.x,t.y,0.);float cz=t.z,iz=t.w;if(L>.01){vec4 l;sc(ul,zs*1.25,l);dz=mix(dz,vec3(l.y,-l.x,0.),L);cz=mix(cz,l.z,L);iz=mix(iz,l.w,L);}
 sc(vec2(-vR.x,vR.z)+wr,zb,a);sc(vec2(-vR.x,vR.z)+wr,zs,b);t=mix(b,a,B1);vec3 dy=vec3(-t.x,0.,t.y);float cy=t.z,iy=t.w;
 sc(vec2(-vR.y,vR.z)+wr,zs,t);vec3 dx=vec3(0.,-t.x,t.y);d=dz*w.z+dy*w.y+dx*w.x;cav=cz*w.z+cy*w.y+t.z*w.x;id=iz*w.z+iy*w.y+t.w*w.x;
 sc(uz*1.0+ul*.3,zs*.31,a);d+=vec3(-a.x,a.y,0.)*w.z*.3;float soft=uAge.y,sk=mix(1.,.45,soft);
 /* the plates of the belly go right across */
 float pc=vA.w/(15.*mix(uAge.x,1.,.4)),fr=fract(pc),gr=smoothstep(.0,.12,fr)*smoothstep(1.,.86,fr);float bm=smoothstep(.25,.6,belly);d=mix(d,vec3((fr-.5)*-.9,0.,0.)+d*.12,bm);cav=mix(cav,.35+gr*.6,bm);id=mix(id,fract(floor(pc)*.37),bm);
 float far=clamp(length(fwidth(vR))*.34-.2,0.,.75);d*=(1.-far);
 vec3 hide=uHide*(.8+N1.x*.45)*(.86+id*.3);hide=mix(hide,hide*vec3(1.18,1.02,.82),N1.y*.5);hide=mix(hide,uMem*.6+uHide*.35,smoothstep(.55,.85,N1.z)*.16);hide=mix(hide,uBelly,.2*clamp(-rn.y,0.,1.)*(1.-limb));
 float up=clamp(rn.y*.7+.5,0.,1.),pt=0.;float m=uMode.y;
 if(m>.5&&m<1.5){float s=sin(vR.x*.062+(N1.y-.5)*7.+vR.y*.012*sign(limb-.5));pt=smoothstep(.2,.55,s)*smoothstep(.12,.5,up+N2.y*.3-.1);}
 else if(m<2.5&&m>1.5){pt=smoothstep(.58,.64,N2.x*.6+N2.z*.5+up*.1-.02);}
 else if(m<3.5&&m>2.5){pt=smoothstep(.5,.86,up+N1.x*.36-.14);}
 else if(m<4.5&&m>3.5){pt=smoothstep(.44,.66,N1.w*.7+N2.y*.34);}
 else if(m>4.5){pt=0.;hide=mix(hide,vec3(.6,.7,.8),smoothstep(.6,1.05,up+N2.x*.5-.25)*.7);spec+=.12;}
 hide=mix(hide,uMark*(.8+id*.3),pt*.82);
 vec3 bl=uBelly*(.78+id*.28)*(.85+N2.x*.3);col=mix(hide,bl,smoothstep(.12,.55,belly));
 col=mix(col,col*mix(.3,.8,soft),(1.-smoothstep(.1,.75,cav))*sk);col=mix(col,col*1.2+vec3(.008,.007,.006),smoothstep(.72,.95,cav)*sk);
 /* dust in the joints, old age round the edges */
 col=mix(col,vec3(.2,.14,.09),limb*smoothstep(60.,0.,vR.y)*.45);col=mix(col,mix(col,vec3(dot(col,vec3(.33)))*1.35,.5),smoothstep(3.3,4.,uAge.z)*smoothstep(.45,.8,N1.w)*.6);
 for(int i=0;i<4;i++){vec4 s=uScar[i];if(s.w<.5||limb>.9)continue;vec2 v=vR.xy-s.xy;float an=s.z;v=vec2(v.x*cos(an)+v.y*sin(an),-v.x*sin(an)+v.y*cos(an));v.y+=sin(v.x*.09+s.x)*3.;float l=1.-smoothstep(s.w*.6,s.w,abs(v.x)),e=(1.-smoothstep(1.4,3.4+N2.x*2.,abs(v.y)))*l;col=mix(col,vec3(.42,.2,.16)*.8+uBelly*.25,e*.85);d+=vec3(0.,sign(v.y)*e*.8*step(1.2,abs(v.y)),0.);cav=mix(cav,.8,e);spec=mix(spec,.6,e);}
 if(uGl.w>.01){float g=smoothstep(1.-uGl.w*.5,1.-uGl.w*.5+.1,N2.z*.7+N1.x*.36);col=mix(col,vec3(.16,.004,.004),g*.9);rough=mix(rough,.2,g);spec=mix(spec,1.1,g);float dr=smoothstep(.62,.7,no(vec2(vR.x/46.,vR.y/600.)).x)*uGl.w*.8;col=mix(col,vec3(.12,.003,.003),dr);}
 n=normalize(n+(vX*d.x+vY*d.y+vZ*d.z)*(1.25*sk));rough=mix(rough,.92,N2.y)-.2*smoothstep(.6,.95,cav)*(1.-soft);spec*=mix(.55,1.25,cav)*(1.-bm*.4);
 /* fire on its way up shows between the scales */
 if(uGl.x>.01){float g=smoothstep(uGl.y,uGl.y+60.,vA.w)*(1.-smoothstep(uGl.z-40.,uGl.z+50.,vA.w));em+=(uF1*1.6+uF2*.5)*g*uGl.x*(pow(1.-cav,2.)*2.6+smoothstep(.0,.7,belly)*.9)*(1.-limb)*(.82+.18*sin(uTime*23.+vA.w*.1));}
}else if(kind<1.5){float u=vK.z,r=.5+.5*sin(u*70.+N2.x*5.);col=mix(uHorn*.42+uHide*.12,uHorn,smoothstep(.02,.55,u))*(.74+N2.x*.42);col*=mix(.8,1.,r);col=mix(col,uHorn*.28,smoothstep(.74,1.,u)*.7);if(vK.w>.7)col=mix(vec3(.035,.026,.02),uHorn*.5,.32+.3*N2.y)*(.7+u*.5);if(vK.w>.3&&vK.w<.7)col=mix(uHide*.8,uHorn*.62,.3+.5*smoothstep(.3,.9,u))*(.7+.5*N2.x);n=normalize(n+vX*(r-.5)*.24+(N2.xyz-.5)*.22);rough=.46;spec=.5;}
else if(kind<2.5){col=mix(vec3(.42,.27,.12),vec3(.84,.77,.6),smoothstep(0.,.5,vK.z));rough=.22;spec=.8;em+=uF1*uGl.x*step(uGl.y,900.)*.12;}
else if(kind<3.5){/* an eye: a wet ball with a burning ring in it, and something behind that */vec2 e=vec2(vK.z,vK.w)-uEx.xy*.42;float r=length(e),y=uAge.z,ir=mix(.8,.62,clamp(y/3.,0.,1.)),sl=mix(.42,.1,clamp(y/2.4,0.,1.)),fi=no(vec2(atan(e.y,e.x)*.7,r*.12)).x;vec3 I=uEye*mix(.5,1.5,smoothstep(ir,.12,r))*(.62+fi*.8);I=mix(I,uEye*vec3(1.1,.62,.25),smoothstep(.3,.1,r)*.6);float pu=length(vec2(e.x/sl,e.y/(ir*.94)));col=mix(vec3(.004),I,smoothstep(.9,1.12,pu));col=mix(col,vec3(.05,.02,.012),smoothstep(ir-.08,ir+.03,r));if(uEx.z>.5){col=mix(vec3(.62,.7,.74),vec3(.3,.38,.42),smoothstep(.2,.7,r));}em+=col*mix(.1,.62,clamp((y-1.)/3.,0.,1.));rough=.05;spec=1.6;ao=mix(ao,1.,.5)*smoothstep(1.15,.2,vK.w);}
else if(kind<4.5){col=mix(vec3(.3,.05,.05),vec3(.46,.13,.11),N2.x)*.9;float g=uGl.x;em+=mix(uF1,uF2,.4)*g*g*1.7*(.6+.4*N2.y);rough=.18;spec=.9;ao*=.62;}
else{/* wing skin. Thin at the edge, thick by the bone, and the light comes through it */float u=vK.z,v=vK.w,id=vA.w;vec4 h1=no(vec2(u*.42+id*.23,v*.5+id*.11)),h2=no(vec2(u*1.7+id*.31,v*1.1));float ve=min(abs(h1.x-.5),abs(h2.y-.5)*1.4+.015);ve=1.-smoothstep(.008,.034,ve);float fin=id>8.?.5:id<3.5?min(u,1.-u):min(1.-u,.5);
if(uMode.z>.5&&id<4.5){float rg=no(vec2(u*.8+id*.37,v*.6+.3)).z*.8+h2.z*.3;if(v>.38&&fin>.09&&rg*(.4+v*.72)>mix(.66,.55,uMode.z-1.))discard;if(v>.9-h2.x*.3&&fin>.05&&h2.y>.55)discard;}
col=uMem*(.4+h1.y*.5);col=mix(col,uHide*.7,(1.-smoothstep(0.,.2,fin))*.45+(id>3.5&&id<4.5?(1.-smoothstep(0.,.4,min(u,v)))*.55:0.));col=mix(col,uMem*.32+vec3(.02,.002,0.),ve*.62);col*=mix(1.,.72,smoothstep(.72,1.,v)*(id<4.5?1.:0.));col=mix(col,col*.72,smoothstep(.46,.6,h2.z)*.5);if(uMode.y>.5&&uMode.y<1.5)col=mix(col,uMark,smoothstep(.55,.7,.5+.5*sin(v*17.+h1.x*4.))*.3);
n=normalize(n+(vec3(h1.z,h1.y,h1.w)-.5)*.4+(ve*.3)*vec3(h1.x-.5,h1.y-.5,0.));thru=mix(.95,.34,ve)*mix(.55,1.,smoothstep(0.,.25,fin));rough=.6;spec=.16;}
if(dot(n,V)<-.02&&kind>4.5)n=-n;
/* light */
float s=sh(),nl=dot(n,uL),w=kind>4.5?.1:.16,df=clamp((nl+w)/(1.+w),0.,1.);df*=df*.35+.65;vec3 H=normalize(uL+V);float nh=max(dot(n,H),0.),nv=max(dot(n,V),.0),pw=exp2(mix(10.,3.2,rough)),sp=pow(nh,pw)*(pw+8.)/42.*spec*step(0.,nl),fz=pow(1.-nv,4.);
vec3 am=mix(uGnd,uSky,n.y*.5+.5)*ao,lit=am+uSun*df*s*mix(.6,1.,ao);vec3 c=col*lit+uSun*sp*s*mix(ao,1.,.3)*mix(vec3(1.),col*2.,.25)+uSky*(fz*.26+(rough<.3?.25*fz+.06:0.))*ao*(kind>2.5&&kind<3.5?.7:1.);
if(thru>0.){float bk=max(-dot(n,uL),0.);c+=col*vec3(1.5,.92,.66)*uSun*(bk*.95+.1)*thru*mix(.35,1.,s);}
if(kind>2.5&&kind<3.5){float g=pow(max(dot(n,normalize(uL+V+vec3(.12,.2,0.))),0.),240.)*3.;c+=vec3(g)+vec3(.35)*pow(max(dot(n,normalize(V+vec3(-.35,-.25,0.))),0.),60.)*.25;}
if(uFire.w>.01){vec3 f=uFire.xyz-vP;float d2=dot(f,f),fl=max(dot(n,f)/sqrt(d2+1.),0.)*.86+.14;c+=(col*1.4+.03)*mix(uF1,uF2,.25)*fl*uFire.w*52000./(d2+26000.)*mix(.5,1.,ao);if(thru>0.)c+=col*uF1*uFire.w*thru*20000./(d2+26000.);}
c+=em;c=mix(c,uHaze,uMode.w);c=c*(1.+c*.06)/(1.+c*.42);o=vec4(pow(max(c,0.),vec3(.4545)),1.);}`;
  const VG = `#version 300 es
precision highp float;layout(location=0) in vec2 aP;uniform vec4 uCam,uBox,uR;out vec2 v;void main(){v=aP;vec3 q=vec3(mix(uR.x,uR.z,aP.x),0.,mix(uR.y,uR.w,aP.y));float y=-uCam.z,yy=y*uCam.x-q.z*uCam.y,zz=y*uCam.y+q.z*uCam.x,k=uCam.w/(uCam.w-zz);vec2 s=vec2(q.x,yy)*k+vec2(0.,uCam.z);gl_Position=vec4((s-uBox.xy)*uBox.zw*2.-1.,.9,1.);}`;
  const FG = `#version 300 es
precision highp float;in vec2 v;uniform sampler2D uG;uniform vec2 uB;out vec4 o;void main(){float a=0.,w=0.;for(int i=0;i<16;i++){float t=float(i)*2.4,r=sqrt((float(i)+.5)/16.);vec2 d=vec2(cos(t),sin(t))*r;a+=texture(uG,v+d*uB.x*vec2(1.,2.)).r;w+=1.;}a=a/w*uB.y;o=vec4(vec3(.03,.012,.008)*a,a);}`;
  const FD = `#version 300 es
precision mediump float;out vec4 o;void main(){o=vec4(1.);}`;

  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
  /* ---- the hide, as numbers: overlapping scales with a ridge down each, every one a little different, and it repeats without a seam ---- */
  Gx.scales = (N = 256) => { const h = new Float32Array(N * N), id = new Float32Array(N * N), cvv = new Float32Array(N * N), CO = 8, RO = 10, rnd = (a, b) => { const s = S((((a % RO) + RO) % RO) * 127.1 + (((b % CO) + CO) % CO) * 311.7) * 43758.5; return s - Math.floor(s); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * RO, v = (y / N) * CO; let best = 1e9; for (let r = Math.floor(u) - 2; r <= Math.floor(u) + 1; r++) for (let k = Math.floor(v) - 1; k <= Math.floor(v) + 1; k++) { const e = rnd(r, k), e2 = rnd(r + 3, k + 5), cu = r + 0.5 + (e - 0.5) * 0.24, w = 0.56 + e2 * 0.1, cw = k + 0.5 + (((r % 2) + 2) % 2) * 0.5 + (e2 - 0.5) * 0.14, a = (u - cu) / 0.94, b = (v - cw) / w; if (Math.abs(b) > 1 || a < -1 || a > 1) continue; const t = max(0, a), edge = 1 - t ** 2.1 - b * b * lerp(0.86, 1.12, t); if (edge < 0 || cu > best) continue; best = cu; const i = y * N + x, keel = Math.exp(-b * b * 34) * 0.12 * clamp(1.2 - t, 0, 1), rim = clamp(edge * 4.6, 0, 1); h[i] = 0.3 + (a + 1) * 0.21 + Math.sqrt(max(0, 1 - b * b)) * 0.2 + keel - (1 - rim) * 0.2; cvv[i] = clamp(0.12 + rim * 0.62 + (a + 1) * 0.13 + keel, 0, 1); id[i] = e; } }
    const o = new Uint8Array(N * N * 4), g = (x, y) => h[((y + N) % N) * N + ((x + N) % N)]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, k = 5.4, dx = (g(x - 1, y) - g(x + 1, y)) * k, dy = (g(x, y - 1) - g(x, y + 1)) * k, l = 1 / Math.hypot(dx, dy, 1); o[i * 4] = (dx * l * 0.5 + 0.5) * 255; o[i * 4 + 1] = (dy * l * 0.5 + 0.5) * 255; o[i * 4 + 2] = cvv[i] * 255; o[i * 4 + 3] = id[i] * 255; } return o; };
  Gx.noise = (N = 128) => { const o = new Uint8Array(N * N * 4); for (let c = 0; c < 4; c++) { const f = new Float32Array(N * N); let lo = 9, hi = -9; for (const [n, a] of [[4, 1], [8, 0.55], [16, 0.32], [32, 0.2]]) { const g = new Float32Array(n * n); let q = 17 + c * 97 + n; for (let i = 0; i < n * n; i++) { q = (q * 16807) % 2147483647; g[i] = q / 2147483647; } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * n, v = (y / N) * n, i = u | 0, j = v | 0, s = (t) => t * t * (3 - 2 * t), a0 = s(u - i), b0 = s(v - j), G = (p, r) => g[(r % n) * n + (p % n)]; f[y * N + x] += a * lerp(lerp(G(i, j), G(i + 1, j), a0), lerp(G(i, j + 1), G(i + 1, j + 1), a0), b0); } } for (const v of f) { lo = min(lo, v); hi = max(hi, v); } for (let i = 0; i < N * N; i++) o[i * 4 + c] = ((f[i] - lo) / (hi - lo)) * 255; } return o; };

  const attr = () => { [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 4, 10], [4, 4, 14], [5, 4, 18]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, W * 4, o * 4); }); };
  const mesh = (G) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, G.D, gl.STATIC_DRAW); attr(); const i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, G.T, gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, b, i, n: G.T.length, t: G.T.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT }; };
  const picture = (N, d, o = {}) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const x = gl.getExtension("EXT_texture_filter_anisotropic"); if (x && o.an) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
  const start = () => {
    if (gl || dead) return !dead; try {
      cv = document.createElement("canvas"); cv.width = cv.height = 64; gl = cv.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" }); if (!gl || gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) < NB + 24) { dead = 1; gl = null; return false; }
      cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = 1; }); cv.addEventListener("webglcontextrestored", () => { lost = 0; P = null; kept.clear(); boot(); }); boot(); return true; } catch (e) { dead = 1; gl = null; if (GL.debug || !Gx.quiet) console.warn("dragons are flat on this machine: " + e.message); return false; }
  };
  const boot = () => {
    P = { main: prog(VS, FS), dep: prog(VS, FD), gr: prog(VG, FG) }; tex = { s: picture(256, Gx.scales(), { an: 1 }), n: picture(128, Gx.noise()) };
    const d = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, d); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHM, SHM); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); shT = { d, f };
    const g = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, g); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 256, 128); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f2 = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f2); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const q = gl.createVertexArray(); gl.bindVertexArray(q); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gT = { g, f: f2, q };
    buf = new Float32Array(Po.WV * W); dynV = gl.createVertexArray(); gl.bindVertexArray(dynV); dynB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, dynB); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW); attr(); const ix = Po.wingIndex(), i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); dynI = ix.length; gl.bindVertexArray(null);
  };
  Gx.ready = () => Gx.on && !lost && start() && !!P;

  /* a dragon, ready to be drawn. The oldest one in the drawer is thrown away */
  const key = (L) => [L.id || L.kind, L.age, L.hide, L.wing, L.head, L.scars].join(), get = (L) => { const k = key(L); let e = kept.get(k); if (!e) { const G = F.make(L, 1), g2 = F.make(L, 2); G.A2 = F.AGE[L.age] || F.AGE.adult; e = { G, m: mesh(G), l: mesh(g2), c: { hide: rgb(L.hide), belly: rgb(L.belly), mem: rgb(L.mem), horn: rgb(L.horn), eye: rgb(L.eye), mark: rgb(L.mark || L.hide).map((v) => v * (L.mark ? 1 : 0.4)), f: L.fire.map(rgb) }, sc: scars(L, G) }; if (kept.size >= 9) { const [o, v] = kept.entries().next().value; for (const m of [v.m, v.l]) { gl.deleteVertexArray(m.v); gl.deleteBuffer(m.b); gl.deleteBuffer(m.i); } kept.delete(o); } } else kept.delete(k); kept.set(k, e); return e; };
  const scars = (L, G) => { const o = new Float32Array(16); if (!L.scars && G.A.n < 4) return o; const s = (L.id || "x").length * 3.7 + (L.id || "x").charCodeAt(0), r = (i) => { const v = S(s + i * 12.9) * 4371.5; return v - Math.floor(v); }; for (let i = 0; i < 4; i++) { o[i * 4] = i === 3 ? G.head[0] + 22 : lerp(-90, 130, r(i)) * G.A.len; o[i * 4 + 1] = i === 3 ? G.head[1] + 10 : G.H + lerp(-26, 46, r(i + 4)); o[i * 4 + 2] = i === 3 ? 1.1 : lerp(-1.1, 1.3, r(i + 8)); o[i * 4 + 3] = i === 3 ? 22 : 30 + r(i + 9) * 34; } return o; };
  Gx.has = (L) => kept.has(key(L)); Gx.warm = (L) => { if (Gx.ready() && !Gx.has(L)) get(L); }; Gx.count = () => kept.size;
  const PAT = { stripes: 1, spots: 2, saddle: 3, mottle: 4, frost: 5 };
  /* the light of the place. day, dusk, night, hall, cave, fire */
  const LIGHT = (Gx.LIGHT = { day: { d: [-0.42, 0.8, 0.55], sun: [2.2, 1.98, 1.64], sky: [0.42, 0.5, 0.62], gnd: [0.26, 0.21, 0.13] }, dusk: { d: [-0.68, 0.42, 0.52], sun: [2.9, 1.7, 0.95], sky: [0.42, 0.36, 0.5], gnd: [0.3, 0.17, 0.1] }, night: { d: [-0.35, 0.8, 0.5], sun: [0.75, 0.98, 1.4], sky: [0.2, 0.25, 0.42], gnd: [0.09, 0.08, 0.09] }, hall: { d: [-0.4, 0.75, 0.6], sun: [2.3, 1.68, 1.05], sky: [0.4, 0.32, 0.28], gnd: [0.26, 0.15, 0.08] }, storm: { d: [-0.3, 0.85, 0.5], sun: [1.5, 1.62, 1.8], sky: [0.5, 0.56, 0.66], gnd: [0.2, 0.18, 0.15] }, snow: { d: [-0.42, 0.7, 0.6], sun: [2.3, 2.4, 2.6], sky: [0.66, 0.74, 0.9], gnd: [0.5, 0.52, 0.58] } }); Gx.light = "day";

  /* draw one, standing at 0,0 in the caller's space, and say where its mouth is. p is what wyrmpose.js reads, and also:
     yaw: how far it is turned towards you. haze 0..1 and hazeCol. shade: how dark its shadow is. alt: how high above the ground it is. fireAt, fireLit: light from somewhere else */
  const M4 = new Float32Array(16), wound = new Float32Array(16);
  Gx.draw = (ctx, L, p = {}) => {
    const e = get(L), { G, c } = e, A = G.A, T = p.t || 0, tr = ctx.getTransform(), kx = Math.hypot(tr.a, tr.b) * L.size, flip = tr.a * tr.d - tr.b * tr.c < 0 ? -1 : 1, yaw = p.yaw ?? 0.42, cy = C(yaw), sy = S(yaw), pit = p.tip ?? 0.11, cx = C(pit), sx = S(pit), po = Po.make(G, p); Po.wingSkin(G, po, buf, { t: T });
    const midY = lerp(G.H * 0.6, po.CUR[B.mid][10], p.fly ? 1 : 0), cam = 2600, view = (q) => { const x = q[0] * cy - q[2] * sy, z = q[0] * sy + q[2] * cy, y = q[1] - midY, yy = y * cx - z * sx, zz = y * sx + z * cx, k = cam / (cam - zz); return [x * k, yy * k + midY, x, q[1], z]; };
    /* just enough canvas to hold it */
    const Lt = p.light || LIGHT[Gx.light] || LIGHT.day, ld = F.v.norm([Lt.d[0] * flip, Lt.d[1], Lt.d[2]]), gnd = !p.noshade && !(p.fly > 0.5); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, wx0 = 1e9, wx1 = -1e9, wy0 = 1e9, wy1 = -1e9, wz0 = 1e9, wz1 = -1e9; const see = (q, m) => { const v = view(q); x0 = min(x0, v[0] - m); x1 = max(x1, v[0] + m); y0 = min(y0, v[1] - m); y1 = max(y1, v[1] + m); wx0 = min(wx0, v[2] - m); wx1 = max(wx1, v[2] + m); wy0 = min(wy0, v[3] - m); wy1 = max(wy1, v[3] + m); wz0 = min(wz0, v[4] - m); wz1 = max(wz1, v[4] + m); };
    for (let i = 0; i < B.n; i++) { const o = po.CUR[i]; see([o[9], o[10], o[11]], i < F.NT ? 34 * A.tt + (i ? 0 : 100) : i <= B.withers ? 100 * max(A.deep, A.wide) : i === B.head ? 150 * A.head * max(1, A.horn) : i >= B.fore ? 40 * A.thick + 24 : 44 * A.nt); } for (const w of po.wings) for (const f of w.fin) { see(f[3], 20); see(f[6], 16); }
    if (gnd) { const u = view([0, 0, 0]); void u; const X = wx0 - ld[0] / ld[1] * wy1, X2 = wx1 - ld[0] / ld[1] * wy1; x0 = min(x0, min(wx0, X) - 30); x1 = max(x1, max(wx1, X2) + 30); y0 = min(y0, -70); }
    const lim = min(maxPx, p.max || 4000), k = min(kx * 1.04, lim / max(x1 - x0, y1 - y0), 3.2), pw = Math.ceil((x1 - x0) * k), ph = Math.ceil((y1 - y0) * k); if (pw < 2 || ph < 2 || !(pw * ph > 0)) return pts(L, po, view, G); if (cv.width < pw || cv.height < ph) { const r = (v) => Math.ceil(v / 128) * 128; cv.width = max(cv.width, r(pw)); cv.height = max(cv.height, r(ph)); }
    x1 = x0 + pw / k; y1 = y0 + ph / k;
    gl.bindBuffer(gl.ARRAY_BUFFER, dynB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.colorMask(true, true, true, true); const small = k * L.size < 0.2 || max(pw, ph) < 230, body = small ? e.l : e.m, parts = (b, w = 1) => { gl.bindVertexArray(b.v); gl.drawElements(gl.TRIANGLES, b.n, b.t, 0); if (w) { gl.bindVertexArray(dynV); gl.drawElements(gl.TRIANGLES, dynI, gl.UNSIGNED_SHORT, 0); } };
    /* what the sun sees: for the shadow of a wing on a flank */
    const cxw = (wx0 + wx1) / 2, cyw = (wy0 + wy1) / 2, czw = (wz0 + wz1) / 2, R = Math.hypot(wx1 - wx0, wy1 - wy0, wz1 - wz0) / 2, lx = F.v.norm(F.v.cross([0, 1, 0], ld)), ly = F.v.cross(ld, lx), row = (v, i, s, o0) => { M4[i] = v[0] * s; M4[4 + i] = v[1] * s; M4[8 + i] = v[2] * s; M4[12 + i] = -(v[0] * cxw + v[1] * cyw + v[2] * czw) * s + o0; }; row(lx, 0, 1 / R, 0); row(ly, 1, 1 / R, 0); row(ld, 2, -1 / R, 0); M4[3] = M4[7] = M4[11] = 0; M4[15] = 1;
    const D = P.dep; gl.useProgram(D.p); gl.uniform4fv(D.u.uM, po.M); gl.uniform4f(D.u.uView, cy, sy, 0, 0); gl.uniform1f(D.u.uOut, 0); if (!small) { gl.bindFramebuffer(gl.FRAMEBUFFER, shT.f); gl.viewport(0, 0, SHM, SHM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(D.u.uSh, false, M4); shadowPass(D, po, cy, sy, parts, e.l); }
    let gr = null; if (gnd) { /* and what falls on the grass */ const fx = ld[0] / ld[1], fz = ld[2] / ld[1] * 0.55, a = [min(wx0, wx0 - fx * wy1) - 40, min(wz0, wz0 - fz * wy1) - 40, max(wx1, wx1 - fx * wy1) + 40, max(wz1, wz1 - fz * wy1) + 40]; gr = a; gl.bindFramebuffer(gl.FRAMEBUFFER, gT.f); gl.viewport(0, 0, 256, 128); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); G4(a, wy1, fx, fz); gl.uniformMatrix4fv(D.u.uSh, false, G4.m); gl.uniform3f(D.u.uFall, fx, fz, 2); parts(e.l); gl.enable(gl.DEPTH_TEST); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, pw, ph); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, pw + 2, ph + 2); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); const box = [x0, y0, 1 / (x1 - x0), 1 / (y1 - y0)];
    if (gr) { const Q = P.gr; gl.useProgram(Q.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gT.g); gl.uniform1i(Q.u.uG, 0); gl.uniform4f(Q.u.uCam, cx, sx, midY, cam); gl.uniform4f(Q.u.uBox, ...box); gl.uniform4f(Q.u.uR, ...gr); gl.uniform2f(Q.u.uB, 0.016, p.shade ?? 0.5); gl.depthMask(false); gl.bindVertexArray(gT.q); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); }
    const Q = P.main, u = Q.u, f3 = (n, v) => gl.uniform3f(u[n], v[0], v[1], v[2]); gl.useProgram(Q.p); [[tex.s, "uT"], [tex.n, "uNo"], [shT.d, "uD"]].forEach(([t, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); }); gl.uniform4fv(u.uM, po.M); gl.uniform4f(u.uView, cy, sy, 0, 0); gl.uniform4f(u.uCam, cx, sx, midY, cam); gl.uniform4f(u.uBox, ...box); gl.uniformMatrix4fv(u.uSh, false, M4); gl.uniform3f(u.uFall, 0, 0, 0);
    f3("uHide", c.hide); f3("uBelly", c.belly); f3("uMem", c.mem); f3("uHorn", c.horn); f3("uEye", c.eye); f3("uMark", c.mark); f3("uF0", c.f[0]); f3("uF1", c.f[1]); f3("uF2", c.f[2]); f3("uL", ld); f3("uSun", Lt.sun); f3("uSky", Lt.sky); f3("uGnd", Lt.gnd); gl.uniform3f(u.uV, 0, sx, cx); f3("uHaze", p.hazeCol ? rgb(p.hazeCol) : [0.55, 0.64, 0.68]);
    const gw = p.glow || 0; gl.uniform4f(u.uAge, A.scale, A.soft, A.n, A.gaunt || 0); const s0 = G.neckS, g1 = s0[0] + (s0[1] - s0[0]) * clamp(gw * 1.9, 0, 1.2); gl.uniform4f(u.uGl, min(1.4, gw), s0[0] + (s0[1] - s0[0]) * clamp(gw * 1.5 - 0.9, -0.2, 0.7), g1, p.hurt || 0); gl.uniform4f(u.uEx, p.gx || 0, p.gy || 0, L.eye === "#ffffff" ? 1 : 0, 0); wound.set(e.sc); gl.uniform4fv(u.uScar, wound); gl.uniform1f(u.uTime, T);
    let fire = [0, 0, 0, 0]; if (p.fireAt) { const q = p.fireAt; fire = [q[0], q[1], q[2] || 60, p.fireLit ?? 1]; } else if (gw > 0.25 && (p.jaw || 0) > 0.3) { const q = view(F.v.add(po.mouth, po.dir, 60 * A.head)); fire = [q[2], q[3] - 10, q[4] + 26, clamp(gw - 0.2, 0, 1.2) * 1.25]; } gl.uniform4f(u.uFire, ...fire); gl.uniform4f(u.uMode, 0, PAT[L.pat] || 0, L.holes ? 2 : L.rag ? 1.4 : 0, p.haze || 0);
    gl.uniform1f(u.uOut, 0); gl.disable(gl.CULL_FACE); parts(body);
    if (p.line !== 0) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.uniform1f(u.uOut, clamp(1.25 / k, 0.9, 5)); gl.uniform4f(u.uMode, 1, 0, 0, 0); parts(body, 0); gl.disable(gl.CULL_FACE); } gl.bindVertexArray(null); gl.disable(gl.SCISSOR_TEST);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(cv, 0, cv.height - ph, pw, ph, x0 * L.size, -y1 * L.size, (x1 - x0) * L.size, (y1 - y0) * L.size); ctx.restore(); return pts(L, po, view, G);
  };
  const shadowPass = (D, po, cy, sy, parts, low) => { gl.uniform3f(D.u.uFall, 0, 0, 3); parts(low); };
  /* the ground, seen from straight above */
  const G4 = (a, h) => { const m = (G4.m = G4.m || new Float32Array(16)); m.fill(0); m[0] = 2 / (a[2] - a[0]); m[12] = -(a[2] + a[0]) / (a[2] - a[0]); m[9] = 2 / (a[3] - a[1]); m[13] = -(a[3] + a[1]) / (a[3] - a[1]); m[15] = 1; void h; };
  const pts = (L, po, view, G) => { const z = L.size, q = (v) => { const o = view(v); return [o[0] * z, -o[1] * z]; }, m = q(po.mouth), d = q(F.v.add(po.mouth, po.dir, 60)), tp = q(po.tip); return { mouth: [m[0], m[1], Math.atan2(d[1] - m[1], d[0] - m[0])], neck: q(po.neck), back: q(po.back), chest: q(po.chest), head: q(po.head), belly: q(po.belly), tail: tp, feet: po.feet.map((f) => { const o = q([f.x, 0, f.z]); return { x: o[0], y: o[1], up: f.up * z, bk: f.bk, near: f.near }; }), wrist: po.wings.map((w) => q(w.w)), tips: po.wings.map((w) => q(w.fin[0][6])), stride: Po.stride(G) * z }; };

  /* ---- and from now on, this is what "draw a dragon" means ---- */
  const flat = (Dr.flat = Dr.draw), fw = Dr.warm; Dr.draw = (ctx, L, p) => { if (Gx.ready()) try { return Gx.draw(ctx, L, p || {}); } catch (e) { if (!lost) { dead = 1; Gx.on = 0; console.warn("dragons are flat from here: " + e.message); } } return flat(ctx, L, p); };
  Dr.warm = (L) => { if (Gx.ready()) Gx.warm(L); else fw(L); }; Dr.solid = () => Gx.ready(); Gx.size = (n) => { maxPx = n; };
  /* how far it goes in one turn of the clock, in the caller's units */
  Dr.cycle = (L, run = 1) => (150 * (F.dims(L).leg) * run * L.size) / 0.62;
})(globalThis.GL, globalThis.WY);
