// Realistic graphics: sky, water, mist, light shafts, bloom and colour.
import * as THREE from 'three';
import { V, v3, T, U, Q, sm } from './core.js';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), VS = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
class FS { constructor(fs, u, o = {}) { this.u = u; this.m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o }); const q = new THREE.Mesh(tri, this.m); q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(q); }
  go(r, t) { r.setRenderTarget(t || null); r.render(this.s, oc); } }
const RT = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
const SKYF = `
vec2 d2uv(vec3 d){return vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}
uniform sampler2D tSkyA,tSkyB;uniform float skyMix;
vec3 skyAt(vec3 d,float l){vec2 u=d2uv(d);return mix(textureLod(tSkyA,u,l).rgb,textureLod(tSkyB,u,l).rgb,skyMix);}`;
function noise3(){ // tileable: r = perlin-worley-ish base, g = fine worley fbm
 const N=64,d=new Uint8Array(N*N*N*4);let s=12345;const R=()=>(s=(s*1664525+1013904223)>>>0)/4294967296;
 const wor=c=>{const p=[];for(let i=0;i<c*c*c;i++)p.push([R(),R(),R()]);return(x,y,z)=>{x*=c;y*=c;z*=c;const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);let m=9;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let e=-1;e<2;e++){const q=p[((ix+a+c)%c)*c*c+((iy+b+c)%c)*c+(iz+e+c)%c],dx=ix+a+q[0]-x,dy=iy+b+q[1]-y,dz=iz+e+q[2]-z,k=dx*dx+dy*dy+dz*dz;if(k<m)m=k;}return 1-Math.min(1,Math.sqrt(m));};};
 const val=c=>{const g=Array.from({length:c*c*c},R),f=t=>t*t*(3-2*t);return(x,y,z)=>{x*=c;y*=c;z*=c;const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),u=f(x-i),v=f(y-j),w=f(z-k),G=(a,b,e)=>g[((i+a)%c)*c*c+((j+b)%c)*c+(k+e)%c],L=(a,b,t)=>a+(b-a)*t;return L(L(L(G(0,0,0),G(1,0,0),u),L(G(0,1,0),G(1,1,0),u),v),L(L(G(0,0,1),G(1,0,1),u),L(G(0,1,1),G(1,1,1),u),v),w);};};
 const v1=val(4),v2=val(8),v3=val(16),w1=wor(4),w2=wor(8),w3=wor(14);
 for(let k=0;k<N;k++)for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i/N,y=j/N,z=k/N,o=(k*N*N+j*N+i)*4,p=v1(x,y,z)*.55+v2(x,y,z)*.3+v3(x,y,z)*.15,a=w1(x,y,z),b=w2(x,y,z),c=w3(x,y,z),w=a*.6+b*.28+c*.12;d[o]=255*Math.min(1,Math.max(0,p*.5+w*.6));d[o+1]=255*(b*.6+c*.4);d[o+2]=255*p;d[o+3]=255;}
 const t=new THREE.Data3DTexture(d,N,N,N);t.format=THREE.RGBAFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.needsUpdate=true;return t;}


const SKY = `precision highp sampler3D;varying vec2 vUv;uniform sampler3D n3;uniform vec3 sun,cz,ch,cg,cs,cl,cd,gnd;uniform float cov,sunG,off,cdens;
 float ph(float m,float g){float k=1.+g*g-2.*g*m;return .0796*(1.-g*g)/(k*sqrt(k));}
 float dens(vec3 p){float h=(p.y-1.4)/2.4;if(h<0.||h>1.)return 0.;vec3 q=p*.062+vec3(off,0.,off*.37);
  float b=textureLod(n3,q,0.).r,m=textureLod(n3,q*.27+.31,0.).b;float c=b*.75+m*.55-.32;float prof=smoothstep(0.,.12,h)*smoothstep(1.,.25,h);
  float d=c*prof-(1.-cov);if(d<=0.)return 0.;d-=.16*(textureLod(n3,q*5.3,0.).g*.65+textureLod(n3,q*12.7,0.).g*.35)*(1.-d);return clamp(d*4.2,0.,1.)*cdens;}
 void main(){float a=(vUv.x-.5)*6.2831853,e=(vUv.y-.5)*3.14159265;vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));
  float mu=dot(d,sun),y=max(d.y,0.);
  vec3 c=mix(ch,cz,pow(clamp(y*1.25,0.,1.),.52));
  float near=pow(max(mu,0.),3.);c=mix(c,cg,near*exp(-y*5.)*.85);
  c+=cs*(ph(mu,.76)*.35+ph(mu,.93)*.12)*sunG;
  if(d.y>.012){float t0=1.4/d.y,t1=min(3.8/d.y,t0+38.);t0=min(t0,90.);t1=min(t1,120.);float st=(t1-t0)/30.,T=1.;vec3 L=vec3(0.);
   float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
   for(int i=0;i<30;i++){vec3 p=d*(t0+(float(i)+j)*st);float D=dens(p);if(D>.003){float s=0.;for(int k=1;k<=4;k++)s+=dens(p+sun*(.09*float(k*k)*.55))*.1*float(k);
     float h=clamp((p.y-1.4)/2.4,0.,1.);float be=exp(-s*7.)+.28*exp(-s*1.7);float pw=1.-exp(-D*3.5);
     vec3 li=cl*be*mix(.75,pw*1.5,.45)*(.55+3.6*ph(mu,.62)+.5*ph(mu,-.2))+cd*(.45+.75*h);
     float ab=exp(-D*st*5.5);L+=T*(1.-ab)*li;T*=ab;if(T<.01)break;}}
   float hz=exp(-t0*.028);c=mix(c,c*T+L,smoothstep(.012,.07,d.y)*mix(.25,1.,hz));}
  if(d.y<0.)c=mix(c,gnd,smoothstep(0.,-.12,d.y));
  gl_FragColor=vec4(min(c,vec3(60.)),1.);}`;

// ---------- time of day: colours blended by how high the sun is ----------
//                 zenith            horizon           glow around sun   sun disc/shafts   lit cloud        cloud shade      ground
const TOD = {
  day:   { zen: [.10, .27, .70], hor: [.62, .76, .92], glow: [1.0, .92, .75], sunC: [1.0, .90, .72], cl: [2.5, 2.35, 2.15], cd: [.42, .50, .66], gnd: [.17, .19, .14], sunL: [1, .90, .74], sunI: 6.2, skyC: [.50, .66, 1.0], skyI: .75, env: .55, fog: .0006, vol: .0006, ex: 1.0, amb: [.6, .65, .7], volC: [.10, .13, .17] },
  gold:  { zen: [.08, .24, .66], hor: [.72, .70, .70], glow: [1.6, .88, .38], sunC: [1.0, .66, .36], cl: [2.7, 1.75, 1.05], cd: [.31, .34, .50], gnd: [.16, .17, .13], sunL: [1, .72, .44], sunI: 7.2, skyC: [.46, .60, 1.0], skyI: .75, env: .52, fog: .0008, vol: .0010, ex: 1.08, amb: [.5, .5, .55], volC: [.10, .11, .14] },
  dusk:  { zen: [.045, .085, .26], hor: [.55, .30, .30], glow: [1.5, .52, .20], sunC: [.9, .38, .18], cl: [1.3, .55, .36], cd: [.11, .11, .20], gnd: [.05, .05, .06], sunL: [1, .52, .30], sunI: 2.2, skyC: [.42, .46, .9], skyI: .55, env: .60, fog: .0012, vol: .0013, ex: 1.25, amb: [.2, .18, .24], volC: [.05, .05, .08] },
  night: { zen: [.006, .012, .040], hor: [.026, .042, .088], glow: [.05, .07, .13], sunC: [.11, .15, .27], cl: [.13, .17, .28], cd: [.010, .014, .030], gnd: [.004, .006, .010], sunL: [.42, .58, 1], sunI: .75, skyC: [.25, .38, .9], skyI: .20, env: .62, fog: .0014, vol: .0013, ex: 2.3, amb: [.03, .04, .07], volC: [.003, .005, .010] },
};
export function mood(s) { // s = sine of the sun's height
  const k = s > .42 ? [['day', 1]] : s > .16 ? [['gold', 1 - sm(.16, .42, s)], ['day', sm(.16, .42, s)]] : s > -.02 ? [['dusk', 1 - sm(-.02, .16, s)], ['gold', sm(-.02, .16, s)]] : [['night', 1 - sm(-.2, -.02, s)], ['dusk', sm(-.2, -.02, s)]];
  const o = {}; for (const key in TOD.day) { const a = TOD.day[key]; if (Array.isArray(a)) o[key] = v3(...[0, 1, 2].map(i => k.reduce((t, [n, w]) => t + TOD[n][key][i] * w, 0))); else o[key] = k.reduce((t, [n, w]) => t + TOD[n][key] * w, 0); }
  return o;
}
const RAY = `
uniform mat4 iP,iV;uniform vec3 cp;vec3 wp(vec2 uv,float d){vec4 v=iP*vec4(uv*2.-1.,d*2.-1.,1.);v/=v.w;return(iV*v).xyz;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
const SHF = `
#include <packing>
uniform sampler2D tSh;uniform mat4 shM;uniform float shOn;float sh(vec3 p){if(shOn<.5)return 1.;vec4 s=shM*vec4(p,1.);if(s.x<.002||s.x>.998||s.y<.002||s.y>.998||s.z>1.)return 1.;return step(s.z-.0012,unpackRGBAToDepth(textureLod(tSh,s.xy,0.)));}`;
const PH = 'float ph(float m,float g){float k=1.+g*g-2.*g*m;return .0796*(1.-g*g)/(k*sqrt(k));}';

export class Pipeline {
  constructor(r) {
    this.r = r; const mat = () => V(new THREE.Matrix4());
    const u = this.u = { tC: V(null), tD: V(null), tSkyA: V(null), tSkyB: V(null), skyMix: V(0), tSh: V(null), shOn: V(0), tRef: V(null), refOn: V(0), tVol: V(null), tAO: V(null), tWN: V(T.watern), tN: V(T.noise), iP: mat(), iV: mat(), VP: mat(), shM: mat(), rVP: mat(), cp: V(v3()), sun: V(v3(0, 1, 0)), sunC: V(v3()), volC: V(v3()), amb: V(v3()), moonD: V(v3(0, -1, 0)), res: V(new THREE.Vector2()), fogC: V(v3(1, 1, 1)), fogD: V(.001), vol: V(0), stars: V(0), time: V(0), waterY: V(0), wNight: V(0), fr: V(0) };
    this.skyU = { n3: V(noise3()), sun: V(v3(0, 1, 0)), cz: V(v3()), ch: V(v3()), cg: V(v3()), cs: V(v3()), cl: V(v3()), cd: V(v3()), gnd: V(v3()), cov: V(.58), sunG: V(1.2), off: V(0), cdens: V(1) };
    this.sky = new FS(SKY, this.skyU);
    this.skyRT = [0, 1, 2].map(() => RT(1024, 512, { wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); this.slice = 0; this.skyI = 0; this.first = true; this.pm = new THREE.PMREMGenerator(r); this.env = [null, null]; this.envI = 0;
    // background, drawn inside the main pass so edges against the sky stay smooth
    this.bg = new THREE.Mesh(tri, new THREE.ShaderMaterial({ depthWrite: false, depthFunc: THREE.LessEqualDepth, toneMapped: false, uniforms: u, vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: `varying vec2 vUv;uniform vec3 sun,sunC,moonD;uniform float stars;uniform sampler2D tN;${RAY}${SKYF}
      float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      void main(){vec3 d=normalize(wp(vUv,.9)-cp);vec3 s0=skyAt(d,0.),c=s0;float mu=dot(d,sun);c+=sunC*(1.-stars)*smoothstep(.99985,.99992,mu)*14.;
      if(stars>0.){vec2 u=d2uv(d)*vec2(900.,450.),i=floor(u),f=fract(u)-.5;float dim=1.-smoothstep(.02,.22,dot(s0,vec3(.33)));vec2 o=vec2(h21(i+3.),h21(i+7.))-.5;float s=step(.9,h21(i))*exp(-dot(f-o*.6,f-o*.6)*mix(60.,220.,h21(i+1.)))*pow(h21(i+9.),4.)*3.;c+=s*vec3(.8,.9,1.2)*stars*smoothstep(0.,.25,d.y)*dim;
       float mm=dot(d,moonD);if(mm>.9995){vec3 mx=normalize(cross(moonD,vec3(0.,1.,0.001))),my=cross(mx,moonD);vec2 q=vec2(dot(d,mx),dot(d,my))*42.;float z=sqrt(max(0.,1.-dot(q,q)));c=mix(c,vec3(1.35,1.4,1.5)*(.62+.5*texture2D(tN,q*.16+.3).r)*.62*(.35+.65*z),smoothstep(.99972,.99976,mm)*stars);}
       c+=vec3(.5,.62,.9)*(pow(max(mm,0.),900.)*.35+pow(max(mm,0.),60.)*.03)*stars;}
      gl_FragColor=vec4(min(c,vec3(60.)),1.);}` })); this.bg.frustumCulled = false; this.bg.renderOrder = 999; this.bg.castShadow = false;
    // light shafts and contact shading at half size, then a small smoothing blur
    this.vol = new FS(`varying vec2 vUv;uniform sampler2D tD,tN;uniform vec3 sun,sunC,volC;uniform float vol;${RAY}${SHF}${PH}
      void main(){vec3 X=wp(vUv,texture2D(tD,vUv).x),V=normalize(X-cp);float M=min(length(X-cp),110.),st=M/${Q.vol}.,T=1.,n0=ign(gl_FragCoord.xy);vec3 S=vec3(0.);float g=ph(dot(V,sun),.72)*.8+ph(dot(V,sun),.2)*.2+.012;float gy=max(cp.y-3.,0.);
      for(int i=0;i<${Q.vol};i++){vec3 p=cp+V*(float(i)+n0)*st;float a=exp(-vol*exp(-max(0.,p.y-gy)*.06)*(.45+1.1*textureLod(tN,p.xz*.013+p.y*.02,0.).r)*st);S+=T*(1.-a)*(sunC*g*sh(p)*6.+volC);T*=a;}
      gl_FragColor=vec4(S,T);}`, u);
    this.aop = new FS(`varying vec2 vUv;uniform sampler2D tD;uniform mat4 VP;uniform vec2 res;${RAY}
      void main(){float d=texture2D(tD,vUv).x;vec3 X=wp(vUv,d);float L=length(X-cp);if(d>=.99999||L>90.){gl_FragColor=vec4(1.);return;}vec2 px=1./res;
      vec3 xr=wp(vUv+vec2(px.x,0.),texture2D(tD,vUv+vec2(px.x,0.)).x)-X,xl=X-wp(vUv-vec2(px.x,0.),texture2D(tD,vUv-vec2(px.x,0.)).x),yu=wp(vUv+vec2(0.,px.y),texture2D(tD,vUv+vec2(0.,px.y)).x)-X,yd=X-wp(vUv-vec2(0.,px.y),texture2D(tD,vUv-vec2(0.,px.y)).x);
      vec3 N=normalize(cross(dot(xr,xr)<dot(xl,xl)?xr:xl,dot(yu,yu)<dot(yd,yd)?yu:yd));float o=0.,R=.35+L*.012,n0=ign(gl_FragCoord.xy);vec3 t=normalize(abs(N.y)<.9?cross(N,vec3(0.,1.,0.)):cross(N,vec3(1.,0.,0.))),b=cross(N,t);
      for(int i=0;i<8;i++){float a=6.2831853*(n0+float(i)*.381966),z=(float(i)+.5+n0*.4)/8.;vec3 s=vec3(sqrt(1.-z*z)*cos(a),z,sqrt(1.-z*z)*sin(a)),q=X+(t*s.x+b*s.z+N*s.y)*R*(.25+.75*fract(z*7.3+n0));vec4 u=VP*vec4(q,1.);vec2 uv=u.xy/u.w*.5+.5;float sd=length(wp(uv,textureLod(tD,uv,0.).x)-cp),qd=length(q-cp);o+=step(sd,qd-.03-L*.001)*smoothstep(0.,1.,R*1.6/abs(qd-sd));}
      gl_FragColor=vec4(1.-.62*o/8.);}`, u);
    this.blur = new FS(`varying vec2 vUv;uniform sampler2D t;uniform vec2 p;void main(){vec4 c=vec4(0.);for(int y=0;y<4;y++)for(int x=0;x<4;x++)c+=textureLod(t,vUv+(vec2(x,y)-1.5)*p,0.);gl_FragColor=c/16.;}`, { t: V(null), p: V(new THREE.Vector2()) });
    this.comp = new FS(`
#include <common>
varying vec2 vUv;uniform sampler2D tC,tD,tRef,tWN,tN,tVol,tAO;uniform mat4 VP,rVP;uniform vec3 sun,sunC,amb,fogC;uniform float time,fogD,waterY,refOn,wNight;
${RAY}${SKYF}${SHF}
void main(){
 float d=texture2D(tD,vUv).x;vec3 X=wp(vUv,d),V=normalize(wp(vUv,.9)-cp);float L=length(X-cp);bool isSky=d>=.99999;if(isSky)L=4000.;
 vec3 c=texture2D(tC,vUv).rgb*(isSky?1.:texture2D(tAO,vUv).r);float outD=d;bool under=cp.y<waterY;
 float t=(waterY-cp.y)/V.y;
 if(!under&&V.y<0.&&t<L&&t<2600.){vec3 W=cp+V*t;float vd=max(0.,waterY-X.y);vec2 q=W.xz;
  vec3 n1=texture2D(tWN,q*.045+vec2(time*.011,time*.006)).xyz*2.-1.,n2=texture2D(tWN,q*.13+vec2(-time*.02,time*.024)).xyz*2.-1.,n3=texture2D(tWN,q.yx*.41+vec2(time*.05,-time*.03)).xyz*2.-1.;
  float fd=1./(1.+t*.022);vec2 nn=(n1.xy*.5+n2.xy*.35+n3.xy*.25)*mix(.10,.2,fd)*mix(.45,1.,fd)*smoothstep(0.,.5,vd+.1);vec3 N=normalize(vec3(nn.x,1.,nn.y));
  vec2 ru=vUv+nn*vec2(.09,.05)*min(1.,min(L-t,40.)*.5)/(1.+t*.04);float rd=textureLod(tD,ru,0.).x;vec3 RX=wp(ru,rd);if(RX.y>waterY+.02||rd>=.99999){ru=vUv;RX=X;}
  vec3 rc=textureLod(tC,ru,0.).rgb;float rt=isSky?40.:min(length(RX-W),40.);vec3 ab=exp(-rt*vec3(.5,.15,.12));float sd=sh(W+vec3(0.,.05,0.));
  vec3 body=rc*ab+mix(vec3(.012,.055,.06),vec3(.001,.005,.010),wNight)*(1.-ab)*(.55+.45*sd);
  vec3 Rr=reflect(V,normalize(vec3(nn.x*.5,1.,nn.y*.5)));Rr.y=abs(Rr.y);vec3 refl=skyAt(normalize(Rr+vec3(0.,.02,0.)),1.);
  if(refOn>.5){vec4 pr=rVP*vec4(W.x,waterY,W.z,1.);vec2 pu=pr.xy/pr.w*.5+.5+nn*vec2(.16,.34);vec4 rf=texture2D(tRef,clamp(pu,.002,.998));refl=mix(refl,rf.rgb/max(rf.a,.001),clamp(rf.a,0.,1.));}
  float F=.02+.98*pow(1.-max(0.,dot(-V,N)),5.);vec3 Hh=normalize(sun-V);float sp=pow(max(0.,dot(normalize(vec3(nn.x*1.7,1.,nn.y*1.7)),Hh)),700.)*sd;
  c=mix(body,refl,clamp(F,0.,1.))+sunC*sp*2.2;
  float fn=texture2D(tN,q*.21+n1.xy*.05+time*.004).g*.6+texture2D(tN,q*.9).b*.4,wv=.10+.06*sin(time*.9+q.x*.25+q.y*.2);float fo=smoothstep(.12+wv,.0,vd)*smoothstep(.50,.72,fn+smoothstep(.10,0.,vd)*.16);c=mix(c,amb*1.3+sunC*sd*.18,clamp(fo,0.,.55));
  L=t;isSky=false;vec4 cl=VP*vec4(W,1.);outD=cl.z/cl.w*.5+.5;}
 else if(under){float u=min(L,60.);vec3 ab=exp(-u*vec3(.35,.10,.08));c=c*ab+mix(vec3(.02,.12,.14),vec3(.002,.01,.02),wNight)*(1.-ab);L=0.;}
 if(!isSky&&!under){vec3 hz=skyAt(normalize(vec3(V.x,.045,V.z)),4.)*fogC;float vy=abs(V.y)<1e-3?1e-3:V.y;float hf=exp(-max(0.,cp.y)*.03)*(1.-exp(-L*vy*.03))/(.03*vy);float fa=1.-exp(-(L*L*.0000007+max(0.,hf)*fogD));c=mix(c,hz,clamp(fa,0.,1.));}
 vec4 v=texture2D(tVol,vUv);if(!under)c=c*v.a+v.rgb;
 if(any(isnan(c))||any(isinf(c)))c=vec3(0.);
 gl_FragColor=vec4(min(c,vec3(80.)),1.);gl_FragDepth=outD;}`, u, { depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth });
    this.dn = new FS(`varying vec2 vUv;uniform sampler2D t;uniform vec2 p;uniform float k;void main(){vec3 c=vec3(0.);for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec3 s=texture2D(t,vUv+(vec2(x,y)*2.-1.)*p).rgb;if(k>0.){float l=max(s.r,max(s.g,s.b));s*=max(0.,l-k)/max(l,1e-4);s=min(s,vec3(12.));}c+=s;}gl_FragColor=vec4(c*.25,1.);}`, { t: V(null), p: V(new THREE.Vector2()), k: V(0) });
    this.up = new FS(`varying vec2 vUv;uniform sampler2D t,o;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture2D(t,vUv+vec2(x,y)*p).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(texture2D(o,vUv).rgb+c/16.,1.);}`, { t: V(null), o: V(null), p: V(new THREE.Vector2()) });
    this.fin = new FS(`#include <common>
      #include <tonemapping_pars_fragment>
      varying vec2 vUv;uniform sampler2D t,b;uniform vec2 px;uniform float ex,night;vec3 g(vec2 u){return texture2D(t,u).rgb;}float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec3 c=g(vUv),n=(g(vUv+vec2(px.x,0.))+g(vUv-vec2(px.x,0.))+g(vUv+vec2(0.,px.y))+g(vUv-vec2(0.,px.y)))*.25;c=max(c+clamp((c-n)*.35,-.2*c-.02,.2*c+.02),0.);c=(c+texture2D(b,vUv).rgb*mix(.05,.07,night))*ex;
      vec3 a=pow(max(AgXToneMapping(c/toneMappingExposure),0.),vec3(1./2.2));float l=dot(a,vec3(.2126,.7152,.0722));a=mix(vec3(l),a,1.22);a=(a-.42)*1.16+.42;l=clamp(dot(a,vec3(.33)),0.,1.);a+=vec3(-.004,.004,.018)*(1.-l)*(1.-l);a*=mix(vec3(1.),vec3(1.03,1.,.965),smoothstep(.2,.9,l));
      vec2 q=vUv-.5;a*=1.-.20*smoothstep(.25,.95,dot(q,q)*2.2);a+=(hh(gl_FragCoord.xy)-.5)*.01;gl_FragColor=vec4(clamp(a,0.,1.),1.);}`, { t: V(null), b: V(null), px: V(new THREE.Vector2()), ex: V(1), night: V(0), toneMappingExposure: V(1) });
  }
  size(w, h) { // w,h in real pixels; the page canvas stays at that size, the 3D is drawn at `scale`
    for (const k of ['s0', 'ref', 'cmp', 'hA', 'hB', 'hC', 'hD']) this[k]?.dispose(); this.lv?.forEach(o => o.dispose()); this.lu?.forEach(o => o.dispose()); this.dt?.dispose();
    w = Math.max(320, Math.round(w)); h = Math.max(180, Math.round(h)); this.W = w; this.H = h; const dt = this.dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.s0 = RT(w, h, { depthBuffer: true, depthTexture: dt, samples: Q.msaa }); this.cmp = RT(w, h, { depthBuffer: true }); this.ref = RT(w * Q.refl, h * Q.refl, { depthBuffer: true });
    this.hA = RT(w / 2, h / 2); this.hB = RT(w / 2, h / 2); this.hC = RT(w / 2, h / 2); this.hD = RT(w / 2, h / 2); this.lv = []; this.lu = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.lv.push(RT(a, b)); if (i < 5) this.lu.push(RT(a, b)); }
    const u = this.u; u.tC.value = this.s0.texture; u.tD.value = dt; u.tRef.value = this.ref.texture; u.tVol.value = this.hB.texture; u.tAO.value = this.hD.texture; u.res.value.set(w, h);
  }
  // the sky is repainted a slice at a time, then faded in, so moving clouds cost almost nothing
  paintSky(sunDir, M, dt, time) {
    const r = this.r, S = this.skyU, n = this.first ? 1 : 48, full = this.first, u = this.u;
    if (this.slice === 0) { S.sun.value.copy(sunDir); S.cz.value.copy(M.zen); S.ch.value.copy(M.hor); S.cg.value.copy(M.glow); S.cs.value.copy(M.sunC); S.cl.value.copy(M.cl); S.cd.value.copy(M.cd); S.gnd.value.copy(M.gnd); S.off.value = time * .0035; }
    const back = this.skyRT[(this.skyI + 2) % 3];
    if (this.slice < n) { const h = 512 / n; back.scissorTest = true; back.scissor.set(0, Math.floor(this.slice * h), 1024, Math.ceil(h)); const gm = back.texture.generateMipmaps; back.texture.generateMipmaps = this.slice === n - 1; this.sky.go(r, back); back.texture.generateMipmaps = gm; }
    this.slice++;
    if (this.slice === n) { back.scissorTest = false; }
    if (this.slice === n + 1 || full) { this.skyI = (this.skyI + 1) % 3; const cur = this.skyRT[(this.skyI + 1) % 3]; u.tSkyA.value = full ? cur.texture : u.tSkyB.value; u.tSkyB.value = cur.texture; u.skyMix.value = full ? 1 : 0; cur.texture.mapping = THREE.EquirectangularReflectionMapping; this.envI ^= 1; this.env[this.envI] = this.pm.fromEquirectangular(cur.texture, this.env[this.envI]); this.envTex = this.env[this.envI].texture; r.setRenderTarget(null); this.first = false; }
    if (this.slice > n) { u.skyMix.value = Math.min(1, u.skyMix.value + dt / 1.6); if (u.skyMix.value >= 1 && this.slice > n + 100) this.slice = 0; }
  }
  reflect(scene, cam) {
    const r = this.r, rc = this.rc ||= new THREE.PerspectiveCamera(), wy = this.u.waterY.value; rc.fov = cam.fov; rc.aspect = cam.aspect; rc.near = .1; rc.far = 2600; rc.updateProjectionMatrix(); rc.layers.set(2);
    const p = cam.position, d = v3(0, 0, -1).applyQuaternion(cam.quaternion); rc.position.set(p.x, 2 * wy - p.y, p.z); rc.lookAt(p.x + d.x, 2 * wy - p.y - d.y, p.z + d.z); rc.updateMatrixWorld();
    this.u.rVP.value.multiplyMatrices(rc.projectionMatrix, rc.matrixWorldInverse);
    // clip everything below the water with a slanted near plane
    const pl = new THREE.Plane(v3(0, 1, 0), -(wy - .05)).applyMatrix4(rc.matrixWorldInverse), cp = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = rc.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w;
    r.shadowMap.needsUpdate = false; U.uMid.value = -100;       // the mirror image must not redraw the shadows: it leaves out trees and people
    r.setClearColor(0, 0); r.setRenderTarget(this.ref); r.clear(); r.render(scene, rc); U.uMid.value = Q.mid;
  }
  render(scene, cam, sun, W) {
    const r = this.r, u = this.u; r.autoClear = false; cam.updateMatrixWorld();
    u.iP.value.copy(cam.projectionMatrixInverse); u.iV.value.copy(cam.matrixWorld); u.VP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); u.cp.value.copy(cam.position);
    if (W.reflect) this.reflect(scene, cam); u.refOn.value = W.reflect ? 1 : 0;
    r.shadowMap.needsUpdate = true; cam.layers.set(0); r.setClearColor(0, 1); r.setRenderTarget(this.s0); r.clear(); r.render(scene, cam);
    const sm = sun.shadow.map; u.shOn.value = sm ? 1 : 0; if (sm) { u.tSh.value = sm.texture; u.shM.value.copy(sun.shadow.matrix); }
    this.vol.go(r, this.hA); const bl = (a, b) => { this.blur.u.t.value = a.texture; this.blur.u.p.value.set(1 / a.width, 1 / a.height); this.blur.go(r, b); }; bl(this.hA, this.hB); this.aop.go(r, this.hC); bl(this.hC, this.hD);
    r.setRenderTarget(this.cmp); r.clear(); this.comp.go(r, this.cmp);
    cam.layers.set(1); r.setRenderTarget(this.cmp); r.render(scene, cam); cam.layers.set(0);
    let t = this.cmp.texture, w = this.W, h = this.H; const D = this.dn.u; this.lv.forEach((o, i) => { D.t.value = t; D.p.value.set(.5 / o.width, .5 / o.height); D.k.value = i ? 0 : W.night > .5 ? .5 : .9; this.dn.go(r, o); t = o.texture; });
    let b = this.lv[5]; const P = this.up.u; for (let i = 4; i >= 0; i--) { P.t.value = b.texture; P.o.value = this.lv[i].texture; P.p.value.set(1 / b.width, 1 / b.height); this.up.go(r, this.lu[i]); b = this.lu[i]; }
    const F = this.fin.u; F.t.value = this.cmp.texture; F.b.value = b.texture; F.px.value.set(1 / w, 1 / h); F.ex.value = W.ex; F.night.value = W.night; this.fin.go(r, null);
  }
}
