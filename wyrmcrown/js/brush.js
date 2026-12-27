/* Wyrmcrown · js/brush.js: the hand that paints everything that is not a dragon, so that a dragon can stand in front of it.
   Mountains, hills, ground and clouds are worked out by the graphics chip, once, and kept as pictures; what was drawn with a pen has its lines taken off and is given grain and light;
   and people are lit from one side, as if there were a sun. If the chip will not do it, the older painters are still there. */
(function (GL, WY) {
  "use strict";
  const P = GL.P, Rig = GL.Rig, R = GL.Relief, { min, max, ceil } = Math, Br = (WY.Brush = { on: 1 }), Na = WY.Nature, Ld = WY.Land;
  const rgb = (q) => { if (q[0] === "#") { const n = parseInt(q.length === 4 ? q[1] + q[1] + q[2] + q[2] + q[3] + q[3] : q.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => v / 255); } return q.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255); };

  /* ---- the chip ---- */
  let gl = null, cv = null, dead = 0; const progs = {};
  const VS = "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0.,1.);}";
  const LIB = `#version 300 es
precision highp float;precision highp int;uniform vec2 uR;uniform vec4 uB;uniform float uSd;out vec4 o;
uint hs(uvec2 q){q=1103515245u*((q>>1u)^(q.yx));return 1103515245u*(q.x^(q.y>>3u));}
float h2(ivec2 p){return float(hs(uvec2(p+ivec2(4000))+uint(uSd)*uvec2(17u,59u)))*(1./4294967295.);}
float vn(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h2(i),h2(i+ivec2(1,0)),f.x),mix(h2(i+ivec2(0,1)),h2(i+ivec2(1,1)),f.x),f.y);}
const mat2 M=mat2(.8,.6,-.6,.8);
float fbm(vec2 p,int n){float a=.5,s=0.,t=0.;for(int i=0;i<n;i++){s+=a*vn(p);t+=a;p=M*p*2.03;a*=.5;}return s/t;}
float rdg(vec2 p,int n){float a=.5,s=0.,w=1.,t=0.;for(int i=0;i<n;i++){float v=1.-abs(vn(p)*2.-1.);v*=v;s+=a*v*w;w=clamp(v*1.6,0.,1.);t+=a;p=M*p*2.07;a*=.5;}return s/t;}
float fba(vec2 p,int n){float a=.5,s=0.,t=0.;for(int i=0;i<n;i++){s+=a*vn(p);t+=a;p=p*2.03+vec2(17.3,9.1);a*=.5;}return s/t;}
vec3 grade(vec3 c){float l=dot(c,vec3(.3,.55,.15));c=mix(vec3(l),c,.84);return c;}
`;
  const SRC = {
    /* a range of mountains, walked through from the front until something is in the way */
    peaks: `uniform vec3 uC;uniform float uA;
float H(vec2 p,int n){float r=rdg(p*vec2(.0052,.0062),n);float big=vn(p*vec2(.0031,.002)+7.)*.75+.42;float e=smoothstep(-10.,150.,p.y);return (mix(r,smoothstep(0.,1.,r)*.62+fbm(p*.0065+3.,4)*.4,.55)*1.25*big-.05)*uA*mix(.25,1.12,e)*mix(1.,.8,smoothstep(200.,420.,p.y));}
void main(){vec2 u=vec2(gl_FragCoord.x,gl_FragCoord.y)/uR;float x=mix(uB.x,uB.z,u.x),h=mix(uB.y,uB.w,u.y);float t=0.,hit=-1.;float pt=0.;for(int i=0;i<130;i++){float d=h+30.-t*.16-H(vec2(x,t),6);if(d<0.){float a=pt,b=t;for(int j=0;j<6;j++){float m=(a+b)*.5;if(h+30.-m*.16-H(vec2(x,m),6)<0.)b=m;else a=m;}hit=b;break;}pt=t;t+=max(1.5,d*.26);if(t>420.)break;}
if(hit<0.){o=vec4(0.);return;}vec2 p=vec2(x,hit);float e=1.4;vec3 n=normalize(vec3(H(p-vec2(e,0),8)-H(p+vec2(e,0),8),2.*e,H(p-vec2(0,e),8)-H(p+vec2(0,e),8)));float y=H(p,7);
vec3 L=normalize(vec3(-.72,.52,-.36));float df=max(dot(n,L),0.);float strata=fbm(vec2(p.x*.02,y*.24)+vn(p*.03)*3.,4);vec3 rock=uC*mix(.42,1.02,strata)*mix(vec3(1.),vec3(1.06,1.,.92),strata);rock=mix(rock,uC*vec3(.62,.72,.5),smoothstep(.62,.85,n.y)*smoothstep(uA*.55,uA*.15,y)*.8);
float sn=smoothstep(.36,.62,n.y+fbm(p*.05,4)*.36-.16)*smoothstep(uA*.42,uA*.74,y+fbm(p*.03+3.,4)*uA*.34-uA*.1)*step(95.,uA);vec3 c=mix(rock,mix(uC,vec3(.8,.84,.9),.72),sn*.86);
c*=.34*vec3(.8,.95,1.2)+1.18*df*vec3(1.12,1.,.82);float far=smoothstep(0.,420.,hit)*.42+smoothstep(uA*.42,-uA*.06,h)*.5;c=mix(c,mix(uC,vec3(.74,.76,.76),.34)*1.02,clamp(far,0.,.9));float al=smoothstep(uB.y,uB.y+26.,h);o=vec4(grade(c)*al,al);}`,
    /* open country: grass that thins with distance, hollows, woods in the folds of it, tracks */
    hills: `uniform vec3 uC;uniform vec4 uH;uniform float uSnow;
float crest(float x){return (fbm(vec2(x*.0034,3.),4)*2.-1.)*uH.x*1.5;}
void main(){vec2 u=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y)/uR;float x=mix(uB.x,uB.z,u.x),y=mix(uB.y,uB.w,u.y);float d=y-uH.y-crest(x);float px=(uB.z-uB.x)/uR.x;float edge=d+(vn(vec2(x*.5,2.))-.5)*min(4.,uH.x*.4);float al=smoothstep(-px*.8,px*.8,edge);if(al<=0.){o=vec4(0.);return;}
d=max(d,0.);float z=pow(d,.72)+1.;vec2 g=vec2((x-uH.w)/(1.+z*.012),0.);g.y=130.*log(1.+d*.05);
float e=2.;float a0=fbm(g*.011,5),nx=fbm((g+vec2(e,0))*.011,5)-a0,ny=fbm((g+vec2(0,e))*.011,5)-a0;float lit=clamp(.55-nx*22.+ny*13.,.12,1.25);
float patchy=fbm(g*.021+9.,5),fine=fba(vec2(x*.32,y*.9),4),bl=fba(vec2(x*.9,y*.22),3);vec3 c=uC*mix(vec3(.72,.8,.7),vec3(1.22,1.12,.82),patchy);c=mix(c,uC*vec3(1.2,.98,.7),smoothstep(.58,.75,fbm(g*.03+40.,4))*.55);c*=mix(1.,.62+.76*fine,.72)*mix(1.,.7+.6*bl,smoothstep(20.,120.,d));
c*=.42*vec3(.86,.97,1.12)+.86*lit*vec3(1.12,1.02,.84);
/* woods */float w=fbm(g*.019+vec2(70.,20.),4);float wd=smoothstep(.57,.63,w+fine*.05)*smoothstep(2.,12.,d)*(1.-smoothstep(uH.z*.55,uH.z*.85,d))*(1.-uSnow*.6);if(wd>0.){float s=mix(.34,.12,smoothstep(0.,140.,d));vec2 q=vec2(x,y*1.5)*s;float cr=fbm(q,4),up=fbm(q+vec2(.25,.5),4);vec3 tr=uC*vec3(.36,.46,.36)*(.55+clamp((up-cr)*5.+.5,0.,1.3));c=mix(c,tr,wd*.9);}
c=mix(c,vec3(.8,.84,.88)*(.62+.42*lit)*(.86+.24*fine),uSnow);float haze=exp(-d*.022)*.42;c=mix(c,mix(uC,vec3(.78,.77,.72),.5),haze);o=vec4(grade(c)*al,al);}`,
    /* the ground you are standing on */
    turf: `uniform vec3 uC,uC1,uC2;uniform vec4 uH;
void main(){vec2 u=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y)/uR;float x=mix(uB.x,uB.z,u.x),y=mix(0.,uH.x,u.y);float t=u.y;float z=mix(3.2,1.,sqrt(t));vec2 g=vec2(x*.62,(y-uH.x*.5)*2.6*z*.5);vec3 c=t<.5?mix(uC,uC1,t*2.):mix(uC1,uC2,t*2.-1.);
float a=fba(g*.012,6),b=fba(g*.05+30.,5),f=fba(vec2(x*.5,y*.8*z*.6),4);float e=1.5,nx=fba((g+vec2(e,0))*.05+30.,5)-b,ny=fba((g+vec2(0,e))*.05+30.,5)-b;float lit=clamp(.66-nx*5.+ny*4.,.3,1.15);
float mud=smoothstep(.5,.62,a+f*.1-uH.y*.1);vec3 soil=mix(vec3(.2,.15,.1),vec3(.33,.26,.18),b)*(.7+.5*dot(c,vec3(.8)));if(uH.z>.5)soil=mix(soil,c*.62,.5);
vec3 q=c*mix(vec3(.62,.7,.6),vec3(1.24,1.16,.9),b);/* blades: thin, upright, longer the nearer */float cw=mix(1.7,3.2,t),bl=0.;for(int k=0;k<3;k++){float fk=float(k);vec2 s=vec2((x+fk*3.7+(vn(vec2(x*.06,y*.09)+fk*9.)-.5)*4.)/cw*1.7,y/(cw*mix(1.5,3.,t))+fk*.37+vn(vec2(x*.4,fk))*3.);bl+=vn(s*vec2(1.,1.))*(.5-.1*fk);}q*=.42+1.12*bl;q=mix(q,q*vec3(1.35,1.12,.7),smoothstep(.55,.8,fba(g*.03+90.,4))*.6);
c=mix(q,soil*(.6+.9*f),mud*(uH.z>.5?.45:.86));c*=.44*vec3(.88,.97,1.1)+.82*lit*vec3(1.12,1.02,.86);float st=smoothstep(.80,.84,vn(g*.16+50.))*mud;c=mix(c,vec3(.36,.35,.32)*(.6+.8*lit),st*.8);c*=mix(1.,.8,t);o=vec4(grade(c),1.);}`,
    /* weather */
    cloud: `uniform vec3 uC;uniform vec4 uH;
float den(vec2 p){vec2 q=p*vec2(.0046,.0092);q+=vec2(fbm(q*1.7+5.,3),fbm(q*1.7+11.,3))*.42;return fbm(q,7);}
void main(){vec2 u=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y)/uR;vec2 p=vec2(mix(uB.x,uB.z,u.x),mix(uB.y,uB.w,u.y));float d=den(p),cov=mix(.56,.36,uH.x);float v=smoothstep(cov,cov+.2,d);v*=smoothstep(1.,.62,u.y)*smoothstep(0.,.2,u.y);float up=den(p+vec2(-9.,-13.));float lit=clamp((d-up)*5.5+.5,0.,1.);vec3 c=mix(uC*vec3(.58,.62,.7),uC*vec3(1.5,1.44,1.34)+.1,lit*(1.-v*.25));float a=v*.9;o=vec4(grade(c)*a,a);}`,
    /* one crown of leaves: a heap of clumps, each lit as a ball and each with a ragged edge */
    crown: `uniform vec3 uC;uniform vec4 uH;
void main(){vec2 u=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y)/uR*2.-1.;float best=-9.,al=0.,li=0.,dp=0.;float n=fbm(u*9.,4)-.5,n2=vn(u*46.)-.5,n3=vn(u*92.+7.)-.5;
for(int i=0;i<26;i++){ivec2 k=ivec2(i,3);float a=h2(k)*6.283,q=sqrt(h2(k+ivec2(0,1)))*.68;vec2 c=vec2(cos(a),sin(a)*.82)*q;float r=mix(.17,.33,h2(k+ivec2(0,2)))*mix(1.1,.8,q);vec2 d=(u-c)/r;float m=dot(d,d)+n*1.1+n2*.75+n3*.5;if(m<1.){float z=sqrt(max(0.,1.-m))*r+(h2(k+ivec2(0,3))-.4)*.4;if(z>best){best=z;al=1.;vec3 nn=normalize(vec3(d+vec2(n2,n3)*1.1,.7));li=max(0.,dot(nn,normalize(vec3(-.55,-.75,.42))));dp=c.y;}}}
if(uH.x>.5&&n2+n3*.8>.12)al=0.;if(al<.5){o=vec4(0.);return;}float d=.2+.95*li*mix(1.,.55,clamp(u.y+.35,0.,1.))*(.75+.6*(n2+.5));d*=mix(1.,.6,smoothstep(.1,.9,u.y));vec3 c=uC*mix(vec3(.62,.8,.72),vec3(1.24,1.12,.66),clamp(d,0.,1.))*d*1.05;o=vec4(grade(c),1.);}`,
    rock: `uniform vec3 uC;uniform vec4 uH;
float hh(vec2 p){float a=fbm(p*1.6+3.,5),r=rdg(p*1.3+8.,5);float side=1.-pow(abs(p.x*(1.02+.25*p.y))+(a-.5)*.42,2.4);float top=(.95-p.y)+(fbm(vec2(p.x*2.2,1.),4)-.5)*.75-abs(p.x)*.32;return min(side,top*1.3)*.62+r*.22+a*.2-.12;}
void main(){vec2 p=vec2(gl_FragCoord.x/uR.x*2.-1.,gl_FragCoord.y/uR.y);float h=hh(p);if(h<.08){o=vec4(0.);return;}float e=.012;vec2 g=vec2(hh(p+vec2(e,0))-hh(p-vec2(e,0)),hh(p+vec2(0,e))-hh(p-vec2(0,e)))/(2.*e);vec3 n=normalize(vec3(-g*.85,1.));float d=max(dot(n,normalize(vec3(-.6,.62,.5))),0.);float t=fbm(p*vec2(9.,14.),5),cr=smoothstep(.12,.0,abs(vn(p*vec2(5.,7.)+vn(p*9.)*1.4)-.5));vec3 c=uC*mix(vec3(.72,.76,.8),vec3(1.14,1.08,.98),t)*(.24*vec3(.85,.95,1.15)+1.05*d*vec3(1.1,1.,.86));c*=1.-cr*.38;c=mix(c,vec3(.2,.24,.12)*(.4+d),smoothstep(.55,.7,fbm(p*4.+20.,4))*smoothstep(.2,.7,n.y+.3)*.55);c*=mix(.5,1.,smoothstep(0.,.22,p.y));float al=smoothstep(.08,.11,h);o=vec4(grade(c)*al,al);}`,
    fir: `uniform vec3 uC;uniform vec4 uH;
void main(){vec2 u=vec2(gl_FragCoord.x/uR.x*2.-1.,gl_FragCoord.y/uR.y);float y=u.y;float n=vn(vec2(u.x*9.,y*26.)),f=vn(vec2(u.x*38.,y*110.));float t=y*uH.x+vn(vec2(u.x*3.4,y*7.))*1.3+abs(u.x)*1.5;float k=fract(t);float w=pow(max(0.,1.-y),.86)*(.34+.66*(1.-k)*(.45+.95*n))*smoothstep(.02,.1,y);float g=vn(vec2(u.x*21.+y*9.*sign(u.x),y*64.));float e=w-abs(u.x)-(f-.5)*.26*(1.-y)-(g-.5)*.34*(1.-y);float tr=step(abs(u.x),.035)*step(y,.14);if(e<=0.&&tr<.5){o=vec4(0.);return;}if(e<=0.){o=vec4(.13,.1,.08,1.);return;}
float li=.3+.5*(1.-k)*(.5+f)+.34*clamp(-u.x/max(w,.05),-1.,1.);li*=mix(.7,1.1,y);vec3 c=uC*mix(vec3(.62,.78,.8),vec3(1.12,1.08,.84),clamp(li,0.,1.))*(.22+1.05*max(li,0.));o=vec4(grade(c),1.);}`,
    /* what was drawn: take the pen lines out of it, find which way its surfaces face, and put a little of the world on them */
    finish: `uniform sampler2D uT,uS;uniform vec4 uH;uniform float uK;
float lm(vec3 c){return dot(c,vec3(.3,.55,.15));}
vec4 at(vec2 p){return texture(uT,p/uR);}
vec4 at2(vec2 p){return texture(uS,p/uR);}
void main(){vec2 f=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y);vec4 s=at(f);if(s.a<.004){o=vec4(0.);return;}vec3 c=s.rgb/s.a;float l=lm(c);float r=uH.x*2.1;
if(uH.y>0.){vec3 best=c;float bl=l;for(int k=0;k<4;k++){float a=float(k)*.7854;vec2 d=vec2(cos(a),sin(a))*r;vec4 p=at(f+d),q=at(f-d);if(p.a>.8&&q.a>.8){float m=min(lm(p.rgb),lm(q.rgb));if(m>bl){bl=m;best=lm(p.rgb)<lm(q.rgb)?p.rgb/p.a:q.rgb/q.a;}}}c=mix(c,best,uH.y*smoothstep(.02,.12,bl-l)*smoothstep(.42,.2,l));l=lm(c);}
vec2 w=f/uH.x;float e=2.2*uH.x;vec4 a=at(f+vec2(e,0)),b=at(f-vec2(e,0)),h=at(f+vec2(0,e)),g=at(f-vec2(0,e));vec2 n=vec2(lm(a.rgb)-lm(b.rgb),lm(h.rgb)-lm(g.rgb));
float sky=1.;if(uK>0.){vec4 k=at2(f);sky=max(smoothstep(.06,.17,length(k.rgb-s.rgb)),smoothstep(.6,.67,f.y/uR.y));}
/* shade that gathers under and beside things */float ao=0.;for(int k=0;k<8;k++){float a=float(k)*.785+.3;vec2 d=vec2(cos(a),sin(a));ao+=lm(at(f+d*uH.x*11.).rgb)+lm(at(f+d*uH.x*24.).rgb);}ao/=16.;c*=1.+clamp((l-ao)*.62,-.17,.2)*sky;
/* the surface has a height of its own, and the light rakes across it */vec2 q0=w*vec2(.17,.2);float h0=fba(q0,5),hx=fba(q0+vec2(.16,.16),5);float bmp=clamp((h0-hx)*2.4,-.22,.22)*mix(.25,1.,smoothstep(.38,.62,fbm(w*.02+31.,3)));float hi=smoothstep(.98,.72,l)*smoothstep(0.,.14,l)*sky;c*=1.+bmp*uH.z*hi+(fbm(w*.012+3.,4)-.5)*.5*uH.z*hi;c*=1.-clamp(dot(n,vec2(-.55,-.8)),-.25,.25)*uH.z*.6;
/* anything green is growing: it gets blades, dry patches and hollows, and stops being the colour of a billiard table */if(uH.w>0.&&sky>.01){float gr=smoothstep(.03,.12,c.g-max(c.r,c.b)*.94)*uH.w*sky;float bl=vn(vec2(w.x*.62+(vn(w*.09)-.5)*9.,w.y*.34))*.6+vn(vec2(w.x*1.3,w.y*.7)+7.)*.4;float pt=fba(w*vec2(.012,.034)+60.,4);vec3 q=vec3(l)*mix(vec3(.88,1.06,.62),vec3(1.22,1.06,.6),smoothstep(.35,.65,pt));q*=(.5+.92*bl)*mix(.72,1.12,fba(w*vec2(.03,.09)+5.,3));c=mix(c,q,gr*.86);
float er=smoothstep(.07,.2,c.r-c.b)*smoothstep(-.02,.05,c.r-c.g)*(1.-gr)*smoothstep(.16,.0,length(n)*2.);c*=1.+((fba(w*vec2(.05,.16),4)-.5)*.9+(vn(w*vec2(.5,.8))-.5)*.34)*er*uH.w*sky;}
l=lm(c);c=mix(vec3(l),c,.8);c=mix(c,c*c*(3.-2.*c),.32);c*=mix(vec3(.9,.96,1.08),vec3(1.05,1.,.92),smoothstep(.1,.62,l));o=vec4(clamp(c,0.,1.)*s.a,s.a);}`,
  };
  const start = () => { if (gl || dead) return !!gl; try { cv = document.createElement("canvas"); gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true }); if (!gl) throw new Error("no WebGL2"); cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gl = null; dead = 1; }); } catch (e) { dead = 1; gl = null; console.warn("brush: " + e.message); } return !!gl; };
  const prog = (k) => { if (progs[k]) return progs[k]; const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, LIB + SRC[k]]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(k + ": " + gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return (progs[k] = { p, u }); };
  /* w and h in dots. In strips, so that a tablet never thinks the page has died */
  const tex = []; const paint = (k, w, h, box, sd, u, src, bare) => {
    if (!Br.on || !start()) return null; try { const q = prog(k); if (cv.width < w || cv.height < h) { cv.width = max(cv.width, w); cv.height = max(cv.height, h); } gl.viewport(0, 0, w, h); gl.useProgram(q.p); gl.disable(gl.BLEND); gl.uniform2f(q.u.uR, w, h); if (q.u.uB) gl.uniform4f(q.u.uB, ...box); if (q.u.uSd) gl.uniform1f(q.u.uSd, sd); for (const n in u) if (q.u[n]) { const v = [].concat(u[n]); gl["uniform" + v.length + "f"](q.u[n], ...v); }
      if (src) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); [src, bare].forEach((im, i) => { if (!im) return; tex[i] = tex[i] || gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); }); gl.uniform1i(q.u.uT, 0); gl.uniform1i(q.u.uS, bare ? 1 : 0); gl.uniform1f(q.u.uK, bare ? 1 : 0); }
      gl.enable(gl.SCISSOR_TEST); for (let x = 0; x < w; x += 512) { gl.scissor(x, 0, min(512, w - x), h); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); } gl.disable(gl.SCISSOR_TEST); return cv; } catch (e) { dead = 1; gl = null; console.warn("brush: " + e.message); return null; }
  };
  /* a region of somebody's canvas, x0 y0 x1 y1 in their own units, at their own fineness. up: the box counts upwards */
  const lay = (c, k, x0, y0, x1, y1, u, box) => { const t = c.getTransform(), s = Math.hypot(t.a, t.b), lim = min(1, 3000 / ((x1 - x0) * s)), w = ceil((x1 - x0) * s * lim), h = ceil((y1 - y0) * s * lim); if (w < 2 || h < 2) return 1; const q = paint(k, w, h, box || [x0, y0, x1, y1], 1 + Math.floor(P.rnd() * 997), u); if (!q) return 0; c.save(); c.imageSmoothingEnabled = true; c.drawImage(q, 0, q.height - h, w, h, x0, y0, x1 - x0, y1 - y0); c.restore(); return 1; };

  /* what a scene looked like when only the chip had touched it: the sky and the far hills are finished already, and are left alone */
  let bare = null, bareOf = null; const keep = (c, w) => { const q = c.canvas; if (w < 700 || q.width < 700 || q.width > 4096 || !Br.scene) return; if (!bare || bare.width !== q.width || bare.height !== q.height) bare = P.canvas(q.width, q.height); const b = bare.getContext("2d"); b.globalCompositeOperation = "copy"; b.drawImage(q, 0, 0); bareOf = q; };
  /* ---- the painters that everybody calls ---- */
  const peaks0 = Ld.peaks, hills0 = P.hills, clouds0 = P.clouds, turf0 = Na.turf;
  Ld.peaks = Na.peaks = (c, y, a, col, w = 1280) => { if (a < 58 && Br.on) { /* small pictures get the same mountains, further off */ const f = 110 / a; c.save(); c.scale(1 / f, 1 / f); Ld.peaks(c, y * f, 110, col, w * f); c.restore(); return; } const top = a * 1.25, low = 90; if (lay(c, "peaks", -20, y - top, w + 40, y + low, { uC: rgb(col), uA: a }, [-20, -low, w + 40, top])) keep(c, w); else peaks0(c, y, a, col, w); };
  P.hills = (c, w, y, amp, col, base, step) => { const q = rgb(col), sat = max(...q) - min(...q), snow = min(...q) > 0.62 && sat < 0.14 ? 1 : 0, top = y - amp * 1.8 - 3; if (!(base > top) || !lay(c, "hills", 0, top, w, base, { uC: q, uH: [amp, y, base - y, w / 2], uSnow: snow })) hills0(c, w, y, amp, col, base, step); else keep(c, w); };
  P.clouds = (c, w, y, h, col, n) => { if (lay(c, "cloud", 0, y - h * 0.5, w, y + h * 1.25, { uC: rgb(col), uH: [min(1, n / 34), 0, 0, 0] })) keep(c, w); else clouds0(c, w, y, h, col, n); };
  Na.turf = (c, y0, hh, cols, n, w, kind) => { const L = cols.map(rgb), y1 = y0 + hh; if (!lay(c, "turf", 0, y0, w || 1280, y1, { uC: L[0], uC1: L[1] || L[0], uC2: L[2] || L[1] || L[0], uH: [y1 - y0, kind === "dead" ? 1 : 0, min(...L[0]) > 0.55 ? 1 : 0, 0] })) turf0(c, y0, hh, cols, n, w, kind); };
  /* trees come out of a box: a few shapes in each colour, kept, turned round and stretched so that nobody notices */
  const kept = new Map(), wood = (k, col, i, w, h, u) => { const q = rgb(col).map((v) => Math.round(v * 15) / 15), id = [k, i, ...q].join(); let e = kept.get(id); if (e) return e; const r = paint(k === "firs" ? "fir" : k, w, h, null, 31 + i * 7, { uC: q, uH: u }); if (!r) return null; e = P.canvas(w, h); e.getContext("2d").drawImage(r, 0, r.height - h, w, h, 0, 0, w, h); if (kept.size > 90) kept.delete(kept.keys().next().value); kept.set(id, e); return e; };
  const leaf = (col) => { const a = rgb(col), b = [0.3, 0.3, 0.2]; return `rgb(${a.map((v, j) => Math.round((v * 0.62 + b[j] * 0.38) * 255)).join()})`; };
  const pic = (c, e, x, y, w, h) => { c.save(); c.translate(x, y); if (P.rnd() < 0.5) c.scale(-1, 1); c.drawImage(e, -w / 2, 0, w, h); c.restore(); }, fir0 = Na.fir, tree0 = Na.tree;
  Na.fir = WY.View.fir = (c, x, y, h, col) => { const i = Math.floor(P.rnd() * 4), z = h > 110 ? 2 : 1, e = wood(z > 1 ? "firs" : "fir", col, i, 128 * z, 256 * z, [[11, 13, 10, 15][i] * (z > 1 ? 1.4 : 1), 0, 0, 0]); if (!e) return fir0(c, x, y, h, col); pic(c, e, x, y - h, h * P.r(0.42, 0.56), h * 1.02); };
  Na.tree = (c, x, y, s, col = "#5f8540", kind) => {
    kind = kind || ["oak", "oak", "elm", "birch"][Math.floor(P.rnd() * 4)]; const i = Math.floor(P.rnd() * 4), bir = kind === "birch", e = wood("crown", leaf(col), i, 384, 384, [bir ? 1 : 0, 0, 0, 0]); if (!e) return tree0(c, x, y, s, col, kind);
    const bk = bir ? "#8f8a7c" : "#3a2e24", tall = kind === "oak" ? 1 : 1.2, wide = kind === "oak" ? 1.2 : kind === "elm" ? 0.92 : 0.74, H = 70 * s * tall, r = P.r; c.save(); Na.cast(c, x - 16 * s, x + 30 * s, y, 150 * s, 0.26, 1);
    const limb = (X, Y, a, l, q, d) => { const m = r(-0.16, 0.16) * l, x2 = X + Math.sin(a) * l, y2 = Y - Math.cos(a) * l, nx = Math.cos(a), ny = Math.sin(a), f = q * 0.64; c.fillStyle = P.lin(c, X - nx * q * 0.5, Y - ny * q * 0.5, X + nx * q * 0.5, Y + ny * q * 0.5, [Rig.sh(bk, 0.2), bk, Rig.sh(bk, -0.55)]); c.beginPath(); c.moveTo(X - nx * q / 2, Y - ny * q / 2); c.quadraticCurveTo((X + x2) / 2 - nx * q / 2 + m, (Y + y2) / 2, x2 - nx * f / 2, y2 - ny * f / 2); c.lineTo(x2 + nx * f / 2, y2 + ny * f / 2); c.quadraticCurveTo((X + x2) / 2 + nx * q / 2 + m, (Y + y2) / 2, X + nx * q / 2, Y + ny * q / 2); c.fill(); if (d > 3) return; for (let j = 0; j < (d < 1 ? 3 : 2); j++) limb(x2, y2, a + (j - (d < 1 ? 1 : 0.5)) * r(0.5, 0.85), l * r(0.6, 0.8), f, d + 1); };
    c.fillStyle = Rig.sh(bk, -0.3); c.beginPath(); c.moveTo(x - 24 * s, y + 3); c.quadraticCurveTo(x - 9 * s, y - 6 * s, x - 8 * s, y - 30 * s); c.lineTo(x + 8 * s, y - 30 * s); c.quadraticCurveTo(x + 9 * s, y - 5 * s, x + 27 * s, y + 3); c.fill(); limb(x, y, r(-0.08, 0.08), H, 18 * s, 0);
    const w = 250 * s * wide, h = 206 * s * tall; pic(c, e, x, y - H * 2.15 - h * 0.5, w, h); c.restore();
  };
  /* a stone somebody could hide behind, standing on x y */
  Br.rock = (c, x, y, w, h, col) => { const e = wood("rock", col, Math.floor(P.rnd() * 4), 224, 192, [0, 0, 0, 0]); if (!e) return 0; pic(c, e, x, y - h, w, h * 1.04); return 1; };
  Br.stone = (col, i) => wood("rock", col, i, 224, 192, [0, 0, 0, 0]);
  const bush0 = Na.bush; Na.bush = (c, x, y, s, col = "#55783a", fl) => { const e = wood("crown", leaf(col), Math.floor(P.rnd() * 4), 384, 384, [0, 0, 0, 0]); if (!e) return bush0(c, x, y, s, col, fl); Na.cast(c, x - 26 * s, x + 26 * s, y, 30 * s, 0.22, 1); c.save(); c.beginPath(); c.rect(x - 90 * s, y - 90 * s, 180 * s, 92 * s); c.clip(); pic(c, e, x, y - 42 * s, 86 * s, 68 * s); c.restore(); };
  WY.Land.oak = Na.oak = (c, x, y, s, col) => Na.tree(c, x, y, s * 0.66, col, "oak");
  /* go over a finished picture. k: how fine it is. lines: how much of the pen to take away. tex: how rough */
  Br.finish = (q, k = 1, lines = 0.85, tx = 1, grow = 0) => { const w = q.width, h = q.height, b = bareOf === q ? bare : null; bareOf = null; if (w > 4096 || h > 4096) { const n = ceil(w / 2048), p = ceil(w / n); for (let i = 0; i < n; i++) { const t = P.canvas(min(p, w - i * p), h); t.getContext("2d").drawImage(q, -i * p, 0); Br.finish(t, k, lines, tx, grow); const c = q.getContext("2d"); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "copy"; c.beginPath(); c.rect(i * p, 0, t.width, h); c.clip(); c.drawImage(t, i * p, 0); c.restore(); } return q; } const r = paint("finish", w, h, null, 5, { uH: [k, lines, tx, grow] }, q, b); if (!r) return q; const c = q.getContext("2d"); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "copy"; c.drawImage(r, 0, r.height - h, w, h, 0, 0, w, h); c.restore(); return q; };

  /* a figure, finished: earth on the legs of it, shade underneath, and a thin cold light down the back from the sky */
  Br.man = (q, K) => { if (!Br.on) return q; const w = q.width, h = q.height, c = q.getContext("2d"), t = P.canvas(w, h), k = t.getContext("2d"); k.drawImage(q, 0, 0); k.globalCompositeOperation = "destination-out"; k.drawImage(q, 1.5 * K, 1.3 * K); k.globalCompositeOperation = "source-in"; k.fillStyle = "#c9d2da"; k.fillRect(0, 0, w, h); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-atop"; c.fillStyle = P.lin(c, 0, h * 0.3, 0, h, ["rgba(34,24,16,0)", "rgba(34,24,16,.12)", "rgba(38,27,18,.5)"]); c.fillRect(0, 0, w, h); c.globalAlpha = 0.34; c.drawImage(t, 0, 0); c.restore(); return q; };
  /* the far edge of the field is not a ruled line */
  Br.fray = (q, K, d = 16) => { if (!Br.on) return; const c = q.getContext("2d"); c.save(); c.setTransform(K, 0, 0, K, 0, 0); c.globalCompositeOperation = "destination-out"; const w = q.width / K; for (let x = -4; x < w; x += 3) { const h = d * (0.35 + 0.45 * Math.sin(x * 0.013) * Math.sin(x * 0.0047 + 1)) + P.r(0, d * 0.5); c.fillStyle = "#000"; c.beginPath(); c.moveTo(x - 3, -1); c.lineTo(x + 6, -1); c.lineTo(x + 1.5, max(1, h)); c.fill(); } c.restore(); };

  /* the weather in this country is not cheerful. In the canvas's own units, and only on what is painted already */
  Br.gloom = (c, w, h, col = "#c4c8cc", a = 0.36) => { if (!Br.on) return; const q = c.canvas, k = P.canvas(q.width, q.height); k.getContext("2d").drawImage(q, 0, 0); c.save(); c.globalCompositeOperation = "saturation"; c.globalAlpha = a; c.fillStyle = "#808080"; c.fillRect(0, 0, w, h); c.globalAlpha = 1; c.globalCompositeOperation = "multiply"; c.fillStyle = col; c.fillRect(0, 0, w, h); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "destination-in"; c.drawImage(k, 0, 0); c.restore(); k.width = 0; };
  /* every painted place goes through the same hands before the lamps are lit in it */
  const grade0 = GL.Air.grade, room = (id) => /hall|throne|keep|kitchen|armoury|dungeon|stables|bell|long|guild|library|inn|lair|pit/.test(id) && !/^v-|w-r-/.test(id);
  GL.Air.grade = (c, id, w, m) => {
    if (!Br.on || !/^[wv]-/.test(id)) return grade0(c, id, w, m); const inn = room(id); Br.finish(c.canvas, c.canvas.width / w, 0.85, inn ? 0.62 : 0.6, inn ? 0 : 1); grade0(c, id, w, m);
Br.gloom(c, w, 720, inn ? (/dungeon/.test(id) ? "#ffffff" : "#f4ece2") : /night|camp|wall|burning|title|ash|siege/.test(id) ? "#dcdce0" : "#ccd0d4", inn ? 0.14 : 0.3);
  };
  const get0 = GL.Scenes.get; GL.Scenes.get = (id) => { Br.scene = 1; try { return get0(id); } finally { Br.scene = 0; bareOf = null; } };
  /* somebody real, standing in a picture. o.stand: only the clothes. o.dark: against the light */
  Br.figure = (c, x, y, s, f, t, i, o = {}) => {
    if (!Br.on || !WY.Livery || !WY.S) return 0; try {
      const A = WY.S.arms, sp = Rig.spec(WY.Livery.man(0, t, i, [A.a, A.b, A.emb], o.kit), 0), q = P.canvas(300 * s * 1.5, 280 * s * 1.5), k = q.getContext("2d"), K = s * 1.5; if (o.stand || o.dark) { sp.weapon = ""; sp.off = ""; }
      const po = Rig.pose({ st: "idle", cls: sp.cls, stance: sp.stance, sty: sp.sty, idle: sp.idle, twin: sp.twin, pole: sp.pole, bow: sp.bow, time: 1, seed: 1, t: 0, ...(o.st === "walk" ? { moving: 1, walk: o.w || 0 } : {}) }); if (o.st !== "walk") { Object.assign(po, { lean: 0.02, hy: -81, ffx: 9, fbx: -8, hsx: 13, hsy: -58, hwx: o.stand ? 11 : 24, hwy: o.stand ? -52 : -66, aw: -1.54, hd: 0 }); } k.scale(K, K); k.translate(140, 240); Rig.draw(k, sp, po, { time: 1 }); Br.man(q, K); if (o.dark) { k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = "source-atop"; k.fillStyle = `rgba(20,8,6,${o.dark})`; k.fillRect(0, 0, q.width, q.height); }
      c.save(); c.translate(x, y); c.fillStyle = "rgba(10,6,4,.4)"; c.beginPath(); c.ellipse(6, 1, 44 * s, 7 * s, 0, 0, 7); c.fill(); c.scale(f, 1); c.drawImage(q, -140 * s, -240 * s, 300 * s, 280 * s); c.restore(); return 1;
    } catch (e) { console.warn("figure: " + e.message); return 0; }
  };

  /* faces in frames */
  const paint0 = GL.Portrait.paint; GL.Portrait.paint = (c, L, S = 200) => { Br.soft = 1; try { paint0(c, L, S); } finally { Br.soft = 0; } const q = c.canvas; if (Br.on && q.width === S && q.height === S) { Br.finish(q, S / 200, 0, 0.04); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "multiply"; c.fillStyle = "#dcd6d0"; c.fillRect(0, 0, S, S); c.restore(); } };

  /* ---- people ---- the light comes in low, there is no ink round them, and their heads are the size of heads */
  Rig.headK = 0.97; Rig.handK = 0.9;
  const make = R.make, edge = R.edge, low = (L = [0.46, -0.62, 0.64]) => { const v = [L[0] * 1.3, L[1] * 1.22, L[2] * 0.62], l = Math.hypot(...v) / 1.0; return v.map((x) => x / l); };
  const N = 64, nz = new Float32Array(N * N); { let s = 91; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = (m) => { const L = Array.from({ length: m * m }, r), f = N / m; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = Math.floor(x / f), Y = Math.floor(y / f), u = (x % f) / f, v = (y % f) / f, q = (a, b) => L[(b % m) * m + (a % m)]; nz[y * N + x] += ((q(X, Y) * (1 - u) + q(X + 1, Y) * u) * (1 - v) + (q(X, Y + 1) * (1 - u) + q(X + 1, Y + 1) * u) * v - 0.5) * (m > 20 ? 0.7 : 1); } }; g(8); g(32); }
  R.make = (bx, Q, f, o = {}) => { const e = make(bx, Q, f, { ...o, light: Br.soft ? o.light : low(o.light), wear: max(o.wear || 0, Br.soft ? 0.1 : 0.34) }); if (!Br.on) return e; const c = e.getContext("2d"), im = c.getImageData(0, 0, e.width, e.height), d = im.data, st = 2.2 / Q; for (let y = 0, j = 0; y < e.height; y++) for (let x = 0; x < e.width; x++, j += 4) { if (!d[j + 3]) continue; const n = nz[((y * st * 4) & 63) * N + ((x * st * 4) & 63)], l = (d[j] * 0.3 + d[j + 1] * 0.55 + d[j + 2] * 0.15), t = l / 255, rosy = d[j] > 105 && d[j] - d[j + 1] > 22 && d[j] - d[j + 1] < 95 && d[j + 1] > d[j + 2] ? 1 : 0, k = (0.6 + 0.5 * t - max(0, t - 0.6) * 0.75) * (1 + n * (Br.soft ? 0.07 : rosy ? 0.2 : 0.34)) * (rosy ? 0.9 : 1), w = rosy ? 0.7 : 0.8; for (let i = 0; i < 3; i++) d[j + i] = (l + (d[j + i] - l) * w) * k * (i === 2 ? 1.06 - t * 0.12 : i ? 1 : 0.97 + t * 0.06); } c.putImageData(im, 0, 0); return e; };
  R.edge = (s, Q, w = 1.15, col) => (Br.on ? edge(s, Q, min(w, 1.15) * 0.42, "rgba(16,10,8,.62)") : edge(s, Q, w, col));
})(globalThis.GL, globalThis.WY);
