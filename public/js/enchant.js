// Weapon and armour enchants, drawn on the graphics card. Each stat has its own element (see ENCH in shared/data.js):
// pow = flame, mreg = frost, ereg = storm, mend = nature, hp = blood, arm = light. Every one is made of three layers:
// a skin on the blade itself, an aura that hugs it, and particles that fly in world space (sparks rise, snow falls, blood drips).
import * as THREE from 'three';
import { ENCH } from '/shared/data.js';
const KIND = { pow: 0, mreg: 1, ereg: 2, mend: 3, hp: 4, arm: 5 }, T = { value: 0 }, GAIN = { value: 1 }, LAYER = { n: 0 };
export function enchantSetup(hd) { GAIN.value = hd ? 1.7 : .95; LAYER.n = hd ? 1 : 0; }
export function enchantTime(t) { T.value = t % 1000; }
// where the live part of each weapon is, along its own length. bend = follows the curve of a bow
const SPOT = { hd: { sword: [.15, .97, .17], spear: [1.24, 1.58, .16], bow: [-.62, .62, .13, 1], staff: [1.22, 1.54, .24], shield: [-.42, .36, .3] }, low: { sword: [.16, .98, .19], spear: [1.3, 1.68, .18], bow: [-.36, .66, .14], staff: [1.2, 1.56, .26], shield: [-.42, .36, .3] } };

// each element also hides a little of what is behind it (COVER), so colours stay rich against a bright sky
const MIX = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }, COVER = [.55, .4, .12, .85, .95, .12].map(v => v.toFixed(2));

const NOISE = `
float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.1+7.3)*.28+vn(p*4.3+1.7)*.17;}`;
const PATH = 'uniform float bend;vec3 path(float y){float t=min(1.,abs(y)/.64);return vec3(0.,y,bend*(2.*(1.-t)*t*.1-t*t*.13));}';

// ---------- aura: a strip along the weapon that always faces you ----------
const strip = (() => { const g = new THREE.PlaneGeometry(2, 1, 2, 24); g.translate(0, .5, 0); return g; })();
const auraMat = (k, q, s) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...MIX, uniforms: { uT: T, gain: GAIN, y0: { value: s[0] }, y1: { value: s[1] }, w: { value: s[2] * [0, .62, .9, 1.2][q] }, bend: { value: s[3] || 0 }, I: { value: [0, .5, .8, 1.15][q] }, sd: { value: Math.random() * 40 } }, defines: { K: k, COV: COVER[k] },
  vertexShader: `uniform float y0,y1,w;varying vec2 u;varying float up,al,L;${PATH}
  void main(){float t=mix(-.14,1.2,uv.y);float y=mix(y0,y1,t);vec3 a=(modelMatrix*vec4(path(clamp(y,y0,y1)),1.)).xyz,o=(modelMatrix*vec4(path(clamp(y,y0,y1))+vec3(0.,.02,0.),1.)).xyz;vec3 ax=normalize((modelMatrix*vec4(0.,1.,0.,0.)).xyz);
   a+=ax*(y-clamp(y,y0,y1));vec3 vd=normalize(cameraPosition-a),s=normalize(cross(ax,vd)+1e-5);L=y1-y0;u=vec2(position.x,t);al=y;up=dot(s,vec3(0.,1.,0.));gl_Position=projectionMatrix*viewMatrix*vec4(a+s*position.x*w,1.);}`,
  fragmentShader: `uniform float uT,gain,I,sd,w;varying vec2 u;varying float up,al,L;${NOISE}
  void main(){float x=u.x,d=abs(x),e=smoothstep(-.13,.05,u.y)*smoothstep(1.19,.96,u.y)*smoothstep(1.,.62,d),t=uT+sd;vec3 c=vec3(0.);
  #if K==0
   float len=mix(.34,1.,smoothstep(-.7,.9,x*up*1.3));float n=fb(vec2(al*11.-t*.6,d*2.3-t*2.9)),m=fb(vec2(al*23.+3.,d*4.6-t*4.6));float f=1.-d/len-(1.-n)*.85+(m-.5)*.5;f*=e;
   float a=smoothstep(.0,.42,f);c=mix(vec3(1.1,.10,.01),vec3(1.7,.55,.06),smoothstep(.1,.5,f));c=mix(c,vec3(2.,1.35,.5),smoothstep(.5,.95,f))*a;
  #elif K==1
   float mist=fb(vec2(al*6.+t*.15,x*1.6+up*t*.55+3.))*exp(-d*2.6)*e;c=vec3(.16,.42,.75)*mist*1.1;
   for(int i=0;i<3;i++){float fi=float(i),sg=sign(x),k=(al-d*w*(.55+.25*fi))*(i==0?13.:i==1?21.:37.)+fi*3.7+sg*1.3,id=floor(k),h=h1(id*1.7+sd+fi*17.+sg*5.),fr=fract(k)-.5+(h-.5)*.35,ht=(i==0?.22+.62*h*h:i==1?.16+.34*h:.10+.14*h);
     float wd=(1.-d/ht)*(i==0?.24:.34),q=abs(fr),in_=smoothstep(wd,wd-.07,q)*step(d,ht)*step(.25,h);float facet=fr>0.?1.:.45;c+=(mix(vec3(.10,.36,.78),vec3(.50,.92,1.15),facet)*(.45+.55*d/ht)+vec3(.9,1.1,1.2)*smoothstep(.05,.0,abs(q-wd+.03))*.7)*in_*e*(i==2?.6:.85);}
   vec2 tp=vec2(al*34.,x*5.),ti=floor(tp);float tw=step(.9,h2(ti+3.))*pow(max(0.,sin(t*3.+h2(ti)*40.)),8.)*smoothstep(.22,.0,length(fract(tp)-.5));c+=vec3(1.2,1.5,1.7)*tw*exp(-d*2.)*e;
  #elif K==2
   for(int i=0;i<3;i++){float fi=float(i),st=floor(t*(13.+fi*4.)),on=step(.35,h1(st+fi*31.));float o=(vn(vec2(al*(9.+fi*5.),st*1.7+fi*9.))-.5)*1.25+(vn(vec2(al*47.,st*2.3+fi*5.))-.5)*.35;float q=abs(x-o*smoothstep(-.1,.2,u.y));c+=(vec3(.55,.40,1.25)*.035/(q+.03)+vec3(1.3,1.25,1.7)*smoothstep(.045,.0,q))*on*(i==0?1.:.65);}
   c*=e*smoothstep(1.,.55,d);c+=vec3(.20,.12,.55)*exp(-d*3.2)*e*(.6+.4*h1(floor(t*18.)));
  #elif K==3
   c=vec3(.03,.26,.04)*exp(-d*2.8)*(.6+.5*fb(vec2(al*7.,t*.5)))*e;
   for(int i=0;i<2;i++){float s=i==0?1.:-1.,ph=al*17.*s+t*1.5*s+float(i)*1.6,o=sin(ph)*.46,fz=.55+.45*cos(ph);float q=abs(x-o);c+=vec3(.12,.62,.10)*smoothstep(.075,.0,q)*fz*e;
    float k=al*13.+float(i)*.5,id=floor(k),fr=fract(k)-.5,sd2=sign(h1(id+float(i)*9.)-.5);vec2 lp=vec2((x-o)*sd2-.16,fr*.55+(x-o)*.35*sd2);float lf=smoothstep(.17,.13,length(lp*vec2(1.,2.6)));c+=vec3(.22,.85,.10)*lf*fz*e*(.8+.2*sin(t*2.+id));}
  #elif K==4
   float beat=pow(.5+.5*sin(t*4.4),6.)+.6*pow(.5+.5*sin(t*4.4-1.),10.);float n=fb(vec2(al*8.-t*.3,d*1.8-t*.9+x*up));float f=(1.-d*1.15-(1.-n)*.75)*e;c=vec3(.75,.012,.02)*smoothstep(0.,.6,f)*(.42+.38*beat);
   float v=abs(vn(vec2(al*15.,x*3.+sd))-.5);c+=vec3(1.3,.05,.05)*smoothstep(.05,.0,v)*exp(-d*3.4)*e*(.3+.7*beat);
  #else
   float g=exp(-d*4.6);c=vec3(1.,.72,.30)*g*(.75+.15*sin(t*2.));float r=pow(vn(vec2(al*26.+sd,t*.8)),3.)*exp(-d*1.7)*1.7;c+=vec3(1.1,.85,.45)*r;float gl=exp(-abs(fract(t*.33)*1.7-.25-u.y)*17.);c+=vec3(1.5,1.35,1.)*gl*exp(-d*7.)*1.4;c*=e;
  #endif
   c*=I*gain;if(max(c.r,max(c.g,c.b))<.004)discard;gl_FragColor=vec4(c,COV*min(1.,max(c.r,max(c.g,c.b))));
  }` });

// ---------- skin: the blade itself glows, ices over, sprouts or bleeds ----------
const skinMat = (k, q, s) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...MIX, uniforms: { uT: T, gain: GAIN, y0: { value: s[0] }, y1: { value: s[1] }, I: { value: [0, .38, .7, 1.05][q] } }, defines: { K: k, COV: COVER[k] },
  vertexShader: 'varying vec3 p,n,v;void main(){p=position;n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position+normal*.004,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
  fragmentShader: `uniform float uT,gain,I,y0,y1;varying vec3 p,n,v;${NOISE}
  void main(){float m=smoothstep(y0-.03,y0+.04,p.y)*(1.-smoothstep(y1+.1,y1+.16,p.y)),rim=pow(1.-abs(dot(n,v)),1.6),t=uT,g=clamp((p.y-y0)/(y1-y0),0.,1.);vec2 q=vec2((p.x+p.z)*13.,p.y*13.);vec3 c;
  #if K==0
   float r=1.-abs(fb(q*1.3+vec2(0.,-t*.9))*2.-1.);c=mix(vec3(.9,.10,.01),vec3(1.9,.8,.15),pow(r,5.))*(.28+pow(r,5.)*1.5)*(1.15-.5*g);
  #elif K==1
   float i=vn(q*2.6),cr=smoothstep(.42,.5,fb(q*1.7))*.5;c=vec3(.30,.62,.95)*(.30+cr)+vec3(.8,1.,1.1)*pow(i,7.)*1.3+vec3(.4,.8,1.1)*rim*.7;
  #elif K==2
   float s=1.-abs(vn(vec2(q.x*2.,p.y*24.-floor(t*15.)*3.1))*2.-1.);c=vec3(.35,.25,.95)*.35+vec3(1.3,1.2,1.8)*pow(s,14.)*1.6;
  #elif K==3
   float w=1.-abs(sin(p.y*30.+(p.x+p.z)*40.));c=vec3(.05,.40,.05)*.45+vec3(.25,.95,.15)*pow(max(0.,w),6.)*.8+vec3(.2,.7,.2)*rim*.5;
  #elif K==4
   float r=1.-abs(fb(q*1.1+vec2(0.,t*.35))*2.-1.);c=vec3(.6,.01,.02)*(.40+rim*.4)+vec3(1.6,.10,.08)*pow(r,8.)*(.6+.6*pow(.5+.5*sin(t*4.4),6.));
  #else
   c=vec3(1.,.74,.32)*(.35+.6*rim)+vec3(1.6,1.4,1.)*exp(-abs(fract(t*.33)*1.7-.25-g)*15.);
  #endif
   c*=m*I*gain;gl_FragColor=vec4(c,COV*min(1.,max(c.r,max(c.g,c.b))));
  }` });

// ---------- particles ----------
function motes(k, q, n, s, r, size, I) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('s', new THREE.BufferAttribute(a, 4));
  const H = { value: 720 }, m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...MIX, uniforms: { uT: T, gain: GAIN, H, y0: { value: s[0] }, y1: { value: s[1] }, bend: { value: s[3] || 0 }, r: { value: r }, z: { value: size }, I: { value: I } }, defines: { K: k, COV: COVER[k] },
    vertexShader: `attribute vec4 s;uniform float uT,H,y0,y1,r,z;varying float a,rot,h;${PATH}
    void main(){h=s.w;float sp=K==0?1.15:K==1?.42:K==2?3.2:K==3?.45:K==4?.75:.4;a=fract(uT*sp*(.7+.6*s.z)+s.x);float an=s.w*6.283+floor(uT*sp*(.7+.6*s.z)+s.x)*2.4;rot=an+uT*(s.z-.5)*3.;vec3 l=path(mix(y0,y1,fract(s.y+floor(uT*sp*(.7+.6*s.z)+s.x)*.37)))+vec3(cos(an),0.,sin(an))*r*(.35+.65*s.z);
     vec3 p=(modelMatrix*vec4(l,1.)).xyz,o=vec3(cos(an),0.,sin(an));
     #if K==0
      p+=vec3(sin(uT*5.+s.w*30.)*.05*a,.10+a*(.30+.35*s.z),cos(uT*4.+s.w*20.)*.05*a)+o*.05*a;
     #elif K==1
      p+=vec3(sin(uT*1.6+s.w*20.)*.09*a,-a*(.25+.30*s.z),cos(uT*1.3+s.w*17.)*.09*a)+o*.12*a;
     #elif K==2
      p+=o*(.05+.20*a)+vec3(0.,(s.z-.5)*.3*a,0.);
     #elif K==3
      p+=vec3(cos(an+a*7.),0.,sin(an+a*7.))*(.06+.12*a)+vec3(0.,-.04+a*.34,0.);
     #elif K==4
      p.y-=a*a*(.45+.3*s.z);
     #else
      p+=o*.10*a+vec3(sin(uT+s.w*9.)*.03,a*.30,0.);
     #endif
     vec4 mv=viewMatrix*vec4(p,1.);float k=K==0?1.-a*.7:K==4?.8:.6+.6*s.z;gl_Position=projectionMatrix*mv;gl_PointSize=clamp(z*k*projectionMatrix[1][1]*H*.5/gl_Position.w,1.,90.);}`,
    fragmentShader: `uniform float gain,I,uT;varying float a,rot,h;
    #define uT2 uT${NOISE}
    void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;float c0=cos(rot),s0=sin(rot);vec2 q=mat2(c0,-s0,s0,c0)*p;float d=length(p),f=smoothstep(0.,.12,a)*smoothstep(1.,.55,a),v=0.;vec3 c;
     #if K==0
      vec2 l=p*vec2(1.+.9*h,1.);l.x+=sin(p.y*4.+h*20.)*.22;v=smoothstep(.55,.10,length(l)+(vn(p*3.+h*50.+uT2*3.)-.5)*.5)*(.6+.4*sin(uT2*20.+h*60.));c=mix(vec3(2.,.95,.2),vec3(1.3,.16,.02),smoothstep(.1,.8,a));
     #elif K==1
      float an=atan(q.y,q.x),k=abs(mod(an+.5236,1.0472)-.5236)*d;v=(smoothstep(.085,.02,k)*smoothstep(1.,.75,d)+smoothstep(.07,.02,abs(k-(.62-d)*.55))*step(.3,d)*step(d,.72))*.9+exp(-d*d*9.)*.25;c=vec3(.75,1.05,1.3);
     #elif K==2
      float b=abs(q.x-(abs(fract(q.y*1.4)-.5)-.25)*.7);v=smoothstep(.16,.02,b)*smoothstep(1.,.4,abs(q.y));c=vec3(1.1,1.,1.7);f=step(.2,h2(vec2(floor(a*9.),h)));
     #elif K==3
      float w=.42*(1.-q.y*q.y)*(1.-.35*q.y);v=smoothstep(.0,.07,w-abs(q.x))*(.45+.55*smoothstep(.02,.08,abs(q.x)))*(q.x>0.?1.:.72);c=mix(vec3(.10,.62,.08),vec3(.52,.80,.08),h);
     #elif K==4
      vec2 l=p*vec2(1.6,1.);l.x/=mix(.18,1.,smoothstep(.95,-.35,p.y));v=smoothstep(.62,.40,length(l+vec2(0.,.25)));c=vec3(.62,.01,.015)+vec3(.8,.4,.4)*exp(-dot(p-vec2(-.12,-.2),p-vec2(-.12,-.2))*60.);
     #else
      v=exp(-abs(q.x)*abs(q.y)*60.)*smoothstep(1.,.0,d)*.9+exp(-d*d*22.);c=vec3(1.4,1.1,.6);f*=.55+.45*sin(a*30.+h*9.);
     #endif
     c*=v*f*I*gain;if(max(c.r,max(c.g,c.b))<.01)discard;gl_FragColor=vec4(c,COV*min(1.,max(c.r,max(c.g,c.b))));
    }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.layers.set(LAYER.n); pts.onBeforeRender = rn => { const t = rn.getRenderTarget(); H.value = t ? t.height : rn.domElement.height; }; return pts;
}
const SIZE = [.034, .075, .13, .075, .05, .085];
// everything for a weapon in someone's hand; blade = its geometry
export function weaponEnchant(tool, type, q, blade) {
  const k = KIND[type], s = SPOT[LAYER.n ? 'hd' : 'low'][tool]; if (k == null || !s || q < 1) return null; const g = new THREE.Group();
  const skin = new THREE.Mesh(blade, skinMat(k, q, s)), aura = new THREE.Mesh(strip, auraMat(k, q, s)); if (tool === 'shield') skin.material.uniforms.I.value *= .3;      // a big surface: keep the paint visible
  for (const m of tool === 'shield' ? [skin] : [skin, aura]) { m.frustumCulled = false; m.castShadow = false; m.layers.set(LAYER.n); m.renderOrder = 3; g.add(m); }
  g.add(motes(k, q, [0, 4, 12, 26][q], s, tool === 'staff' ? .13 : tool === 'shield' ? .27 : .03, SIZE[k] * (q > 2 ? 1.15 : 1), [0, .7, .9, 1.1][q])); g.userData.enchant = type; return g;
}
// the lighter version around armour: particles only, spread over that part of the body
export const armorEnchant = (type, q, o = {}) => { const k = KIND[type]; if (k == null) return null; const h = o.h ?? 1, c = o.cy ?? 0; return motes(k, q, Math.max(3, Math.round((q >= 3 ? 16 : 8) * (o.mul || 1))), [c - h * .5, c + h * .5, .1], (o.r ?? .45) * .85, SIZE[k] * 1.1, .75); };
export const enchantColor = type => ENCH[type]?.[1] || '#fff';
