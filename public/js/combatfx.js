// Everything you see when weapons and abilities are used: the trail of a swing, arrows, magic bolts, impacts, heals, taunts, blocks.
// All small particles live in one buffer that the graphics card moves by itself, so a big fight still costs one draw call for them.
import * as THREE from 'three';
const T = { value: 0 }, GAIN = { value: 1 }, H = { value: 720 }, v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a = 1, b) => b == null ? Math.random() * a : a + Math.random() * (b - a);
let LAYER = 0;
// element of an enchant -> [bright, main, deep]; '' is plain steel
const EL = { pow: ['#ffdf8a', '#ff7a1c', '#c02005'], mreg: ['#d8f4ff', '#4fb4ff', '#1a58c8'], ereg: ['#e2d2ff', '#8f62ff', '#4a22d8'], mend: ['#d6ff96', '#5ccc2c', '#176a1a'], hp: ['#ffb0a0', '#e81d22', '#6a0308'], arm: ['#ffeeb8', '#ffb83c', '#b06a10'], '': ['#ffffff', '#dfe8f2', '#8b98a8'] }, KEYS = Object.keys(EL);
const lin = c => { const q = new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace); return [q.r, q.g, q.b]; };
const NOISE = `float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.1+7.3)*.28+vn(p*4.3+1.7)*.17;}`;
const MIX = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
// ---------- particles ----------
export const GLOW = 0, STREAK = 1, SMOKE = 2, CHIP = 3, LEAF = 4, FLAKE = 5, DROP = 6, STAR = 7;
const MAX = 1600; let P = null, head = 0, dirty = false, hidT = 0;
function makeParticles() {
  const g = new THREE.BufferGeometry(), a = (n, k) => { const q = new THREE.BufferAttribute(new Float32Array(MAX * k), k); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); return q; };
  P = { p: a('position', 3), v: a('vel', 3), c: a('col', 3), t: a('tm', 4), k: a('kd', 4) }; P.t.array.fill(-99);
  const m = new THREE.ShaderMaterial({ ...MIX, uniforms: { uT: T, gain: GAIN, H }, vertexShader: `attribute vec3 vel,col;attribute vec4 tm,kd;uniform float uT,H;varying vec3 vC;varying float a,K,rot,sd,W;
   void main(){float t=uT-tm.x;a=t/tm.y;if(t<0.||a>=1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
    float dr=tm.w,e=dr>.01?(1.-exp(-dr*t))/dr:t;vec3 p=position+vel*e;p.y-=.5*tm.z*t*t;vec3 w=vel*(dr>.01?exp(-dr*t):1.);w.y-=tm.z*t;K=kd.x;sd=kd.z;W=kd.w;
    if(K>4.5&&K<5.5||K>3.5&&K<4.5){p.x+=sin(t*3.+sd*40.)*.06;p.z+=cos(t*2.6+sd*31.)*.06;}
    vec4 mv=viewMatrix*vec4(p,1.),q=projectionMatrix*mv,q2=projectionMatrix*viewMatrix*vec4(p+w*.02,1.);vec2 d=(q2.xy/q2.w-q.xy/q.w);d.x*=projectionMatrix[1][1]/projectionMatrix[0][0];rot=(K<1.5&&K>.5||K>5.5&&K<6.5)?atan(d.x,d.y):sd*6.28+t*(sd-.5)*9.;
    float s=kd.y*(K>1.5&&K<2.5?.5+1.3*sqrt(a):K>.5&&K<1.5?1.-.5*a:1.);vC=col;gl_Position=q;gl_PointSize=clamp(s*projectionMatrix[1][1]*H*.5/q.w,1.,220.);}`,
    fragmentShader: `uniform float gain;varying vec3 vC;varying float a,K,rot,sd,W;${NOISE}
   void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;float c0=cos(rot),s0=sin(rot);vec2 q=mat2(c0,s0,-s0,c0)*p;float d=length(p),f=1.-a,v=0.,A=0.;vec3 c=vC;
    if(K<.5){v=exp(-d*d*6.)*smoothstep(1.,.7,d);v+=exp(-d*d*40.)*1.4;v*=f*smoothstep(0.,.08,a);A=.15;}
    else if(K<1.5){float w=.13*(1.-abs(q.y));v=smoothstep(w,w*.15,abs(q.x))*smoothstep(1.,.2,abs(q.y));v*=f*(1.+1.5*smoothstep(.3,.0,a));c=mix(c,vec3(1.),smoothstep(.04,.0,abs(q.x))*.3*f*f);A=.35;}
    else if(K<2.5){float n=fb(q*1.6+sd*30.);v=smoothstep(1.,.25,d+(1.-n)*.55)*f*smoothstep(0.,.12,a)*W;c*=.55+.7*n;c+=.12*q.y;A=1.;}
    else if(K<3.5){vec2 r=abs(q*vec2(1.5,1.)+vec2(.18*sd,0.));float b=max(r.x*1.1+r.y*.55,r.y);v=step(b,.52)*smoothstep(1.,.75,a);c*=q.x+q.y*.4>0.?1.15:.55;A=1.;}
    else if(K<4.5){float w=.42*(1.-q.y*q.y)*(1.-.35*q.y);v=smoothstep(0.,.07,w-abs(q.x))*(q.x>0.?1.:.7)*(.45+.55*smoothstep(.02,.08,abs(q.x)))*smoothstep(1.,.7,a);A=1.;}
    else if(K<5.5){float an=atan(q.y,q.x),k=abs(mod(an+.5236,1.0472)-.5236)*d;v=(smoothstep(.10,.02,k)*smoothstep(1.,.7,d)+exp(-d*d*9.)*.4)*f;A=.3;}
    else if(K<6.5){vec2 l=q*vec2(1.7,1.);l.x/=mix(.2,1.,smoothstep(-.9,.4,q.y));v=smoothstep(.7,.5,length(l))*smoothstep(1.,.8,a);c+=vec3(.22,.12,.12)*exp(-dot(q-vec2(-.1,.2),q-vec2(-.1,.2))*50.);A=1.;}
    else {v=exp(-abs(q.x)*abs(q.y)*70.)*smoothstep(1.,0.,d)+exp(-d*d*24.);v*=f*(.6+.4*sin(a*30.+sd*9.));A=.15;}
    float lit=K>1.5&&K<4.5||K>5.5&&K<6.5?1.:gain;c*=v*lit;float al=A*min(1.,v);if(al<.004&&max(c.r,max(c.g,c.b))<.006)discard;gl_FragColor=vec4(c,al);}` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.layers.set(LAYER); pts.renderOrder = 6; pts.onBeforeRender = r => { const t = r.getRenderTarget(); H.value = t ? t.height : r.domElement.height; }; return pts;
}
function emit(k, x, y, z, vx, vy, vz, col, size, life, grav = 0, drag = 0, w = 1, delay = 0) {
  const i = head; head = (head + 1) % MAX; P.p.setXYZ(i, x, y, z); P.v.setXYZ(i, vx, vy, vz); P.c.setXYZ(i, col[0], col[1], col[2]); P.t.setXYZW(i, T.value + delay, life, grav, drag); P.k.setXYZW(i, k, size, Math.random(), w); dirty = true;
}
const dir3 = up => { const a = rnd(6.283), y = up ? rnd(.1, 1) : rnd(-1, 1), r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
// ---------- single shapes: rings on the ground, impact flashes, lances, domes ----------
const SHAPES = { ring: 0, flash: 1, lance: 2, dome: 3, pillar: 4, ward: 5 }, mats = {}, plane = new THREE.PlaneGeometry(2, 2), flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ball = new THREE.SphereGeometry(1, 32, 20), tube = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, .5, 0), live = [];
function shapeMat(kind) {
  const n = SHAPES[kind]; return new THREE.ShaderMaterial({ ...MIX, side: THREE.DoubleSide, defines: { S: n }, uniforms: { uT: T, gain: GAIN, a: { value: 0 }, c0: { value: v3() }, c1: { value: v3() }, sd: { value: 0 }, z: { value: 1 } },
    vertexShader: `uniform float z;varying vec2 u;varying vec3 n,v,o;void main(){u=uv*2.-1.;o=position;
     #if S==1
      vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*z;m.z+=.25;
     #else
      vec4 m=modelViewMatrix*vec4(position,1.);
     #endif
     n=normalize(normalMatrix*normal);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `uniform float uT,gain,a,sd;uniform vec3 c0,c1;varying vec2 u;varying vec3 n,v,o;${NOISE}
     void main(){vec3 c=vec3(0.);float d=length(u),an=atan(u.y,u.x),A=0.;
     #if S==0
      float r=.12+.84*(1.-pow(1.-a,3.)),w=mix(.16,.05,a),q=abs(d-r),n0=fb(vec2(an*5.+sd,d*6.-a*3.));float e=smoothstep(w,0.,q)*(.55+.9*n0);float tail=smoothstep(r-.5,r,d)*step(d,r)*.35*n0;c=(mix(c1,c0,smoothstep(w*.5,0.,q))*e+c1*tail)*pow(1.-a,1.3)*.62;A=.35;
     #elif S==1
      float k=h1(sd),sp=0.;for(int i=0;i<4;i++){float fi=float(i),t=k*6.28+fi*.785+h1(sd+fi)*.35;vec2 q=mat2(cos(t),sin(t),-sin(t),cos(t))*u;float L=.55+.45*h1(sd*3.+fi);sp+=exp(-abs(q.x)*(18.+30.*abs(q.y))/ (1.-a*.5))*smoothstep(L,0.,abs(q.y));}
      float g=exp(-d*d*9.);c=(mix(c1,c0,smoothstep(.45,1.,sp))*sp*1.15+c0*exp(-d*d*60.)*1.6+c1*g*.75)*pow(1.-a,1.6);A=.45;
     #elif S==2
      float y=u.y*.5+.5,w=.42*sin(3.14*min(1.,y*.9+.08));float s=vn(vec2(u.x*7.+sd,y*3.-uT*14.));c=(c0*smoothstep(w*.22,0.,abs(u.x))*1.1+c1*smoothstep(w,0.,abs(u.x))*(.45+1.1*s))*pow(1.-a,1.5)*smoothstep(0.,.1,y);A=.4;
     #elif S==3||S==5
      float f=pow(1.-abs(dot(n,v)),2.4);vec2 q=vec2(atan(o.z,o.x)*4.5,o.y*5.);q.x+=mod(floor(q.y),2.)*.5;vec2 fr=fract(q)-.5;float hx=smoothstep(.40,.50,max(abs(fr.x),abs(fr.y)));float sw=exp(-abs(fract(uT*.45)*2.6-1.3-o.y)*5.);float fade=smoothstep(0.,.04,a)*smoothstep(1.,.88,a);
      c=(c1*(f*.8+hx*(.03+.3*f+.35*sw)*.8)+c0*sw*f*.6)*fade;A=.1;
     #if S==3
      c*=.16+.84*smoothstep(.12,.0,a);
     #endif
     #if S==5
      c*=1.5*pow(1.-a,1.6)*smoothstep(.25,.95,o.z);        // only the side facing the blow
     #endif
     #else
      float y=o.y,n1=fb(vec2(atan(o.z,o.x)*3.+uT*.8,y*3.-uT*1.6));c=mix(c1,c0,n1*n1)*pow(1.-y,1.4)*n1*1.5*sin(3.14*min(1.,a*1.0));c*=pow(abs(dot(n,v)),1.4);A=.1;
     #endif
     c*=gain;if(max(c.r,max(c.g,c.b))<.005)discard;gl_FragColor=vec4(c,A*min(1.,max(c.r,max(c.g,c.b))));}` });
}
// a wide ring that lies on the ground, hills included
let ground = null; const waves = [];
function wave(at, size, life, el, o = {}) {
  let g = waves.pop(); if (!g) { g = new THREE.PlaneGeometry(2, 2, 36, 36).rotateX(-Math.PI / 2); g.attributes.position.setUsage(THREE.DynamicDrawUsage); } const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, (Math.max(0, ground(at.x + p.getX(i) * size, at.z + p.getZ(i) * size)) + .14 - at.y) / size); p.needsUpdate = true;
  const m = shape('ring', at, size, life, el, o); live[live.length - 1].old = m.geometry; m.geometry = g;
}
function shape(kind, at, size, life, el, o = {}) {
  const base = mats[kind] ||= shapeMat(kind), pool = base.pool ||= [], m = pool.pop() || new THREE.Mesh({ ring: flat, flash: plane, lance: plane, dome: ball, ward: ball, pillar: tube }[kind], base.clone());
  m.material.uniforms.uT = T; m.material.uniforms.gain = GAIN; const U = m.material.uniforms, e = EL[el] || EL['']; U.c0.value.set(...lin(e[0])); U.c1.value.set(...lin(e[1])); U.sd.value = rnd(50); U.a.value = 0; U.z.value = size; m.frustumCulled = false; m.layers.set(LAYER); m.renderOrder = 5;
  m.position.copy(at); m.quaternion.identity(); m.scale.setScalar(kind === 'flash' ? 1 : size); if (kind === 'pillar') m.scale.set(size, o.h || 2.4, size); m.visible = !o.delay; (o.parent || SC).add(m); live.push({ m, t: -(o.delay || 0), life, base, follow: o.follow, grow: o.grow, size }); return m;
}
let SC = null;
// ---------- ribbons: the trail of a blade, an arrow or a bolt ----------
const SEG = 48;
class Ribbon {
  constructor(el, o = {}) {
    this.pts = []; this.life = o.life || .2; this.w = o.w || 0; this.el = el; const g = this.g = new THREE.BufferGeometry(), p = new THREE.BufferAttribute(new Float32Array(SEG * 2 * 3), 3), u = new THREE.BufferAttribute(new Float32Array(SEG * 2 * 3), 3); p.setUsage(THREE.DynamicDrawUsage); u.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', p); g.setAttribute('d', u);
    const ix = []; for (let i = 0; i < SEG - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix); const e = EL[el] || EL[''];
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...MIX, side: THREE.DoubleSide, defines: { K: KEYS.indexOf(el in EL ? el : ''), LINE: o.w ? 1 : 0 }, uniforms: { uT: T, gain: GAIN, c0: { value: v3(...lin(e[0])) }, c1: { value: v3(...lin(e[1])) }, c2: { value: v3(...lin(e[2])) }, I: { value: o.I || 1 } },
      vertexShader: 'attribute vec3 d;varying vec3 u;void main(){u=d;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float uT,gain,I;uniform vec3 c0,c1,c2;varying vec3 u;${NOISE}
      void main(){float a=u.x,y=u.y,s=u.z,f=1.-a;vec3 c;float A=.25;   // a = age 0..1, y = 0 hilt .. 1 tip, s = length along the path
      #if LINE==1
       float x=abs(y*2.-1.);c=(c0*smoothstep(.35,0.,x)*1.3+c1*smoothstep(1.,0.,x)*.8)*f*f;
      #else
       float tip=smoothstep(.0,.75,y)*smoothstep(1.,.965,y),edge=exp(-abs(y-.955)*34.);float st=fb(vec2(y*22.,s*1.6));
       #if K==0
        float n=fb(vec2(y*5.-uT*.6,s*5.-uT*3.4)),k=smoothstep(a*1.05,a*1.05+.42,n+.30*f);c=mix(c2,c1,k)*k*tip*1.25+c0*pow(k,4.)*(edge*1.2+.25*tip);A=.7;
       #elif K==1
        float n=vn(vec2(y*16.,s*13.));c=mix(c2,c1,st)*tip*(.25+.55*st)*f+c0*(pow(n,6.)*1.3*tip+edge*.8)*f;A=.6;
       #elif K==2
        float z=0.;for(int i=0;i<3;i++){float fi=float(i);float o=.35+.28*fi+(vn(vec2(s*8.+fi*9.,floor(uT*22.)+fi))-.5)*.34;z+=smoothstep(.05,.0,abs(y-o))+.018/(abs(y-o)+.03);}c=(c1*.22*tip+c1*z*.55+c0*z*.4+c0*edge)*f*f;A=.12;
       #elif K==3
        c=c2*tip*st*f+c1*(edge*.9+smoothstep(.09,.0,abs(y-.62-.16*sin(s*9.)))*.9+smoothstep(.07,.0,abs(y-.62+.16*sin(s*9.)))*.6)*f+c0*edge*f*.5;A=.4;
       #elif K==4
        float n=fb(vec2(y*7.,s*4.));c=c1*tip*smoothstep(a,a+.4,n+.25)*1.1+c0*edge*f*.55;A=.75;
       #elif K==5
        c=c1*tip*(.35+.75*pow(st,2.))*f+c0*edge*f*1.5+c0*pow(vn(vec2(y*30.,s*6.)),5.)*tip*f;A=.2;
       #else
        c=c1*tip*(.16+.80*pow(st,2.))*f*f+c0*edge*f*f*1.0;A=.4;
       #endif
      #endif
       c*=I*gain;if(max(c.r,max(c.g,c.b))<.005)discard;gl_FragColor=vec4(c,A*min(1.,max(c.r,max(c.g,c.b))));}` }));
    this.m.frustumCulled = false; this.m.layers.set(LAYER); this.m.renderOrder = 5; SC.add(this.m); this.s = 0;
  }
  add(a, b) { const l = this.pts[0]; if (l) this.s += l.b.distanceTo(b); this.pts.unshift({ a: a.clone(), b: b.clone(), t: T.value, s: this.s }); if (this.pts.length > 40) this.pts.pop(); }
  step(cam) {
    while (this.pts.length && T.value - this.pts[this.pts.length - 1].t > this.life) this.pts.pop(); const n = this.pts.length, p = this.g.attributes.position, d = this.g.attributes.d; this.m.visible = n > 1; if (n < 2) return n; const k = [], ta = v3(), tb = v3();
    const cr = (a, b, c, e, t, o) => { const t2 = t * t, t3 = t2 * t; for (const q of 'xyz') o[q] = .5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t3); return o; };
    for (let i = 0; i < SEG; i++) {           // smooth curve through the recorded positions
      const f = i / (SEG - 1) * (n - 1), j = Math.min(n - 2, Math.floor(f)), t = f - j, q = x => this.pts[Math.max(0, Math.min(n - 1, x))], A = q(j - 1), B = q(j), C = q(j + 1), D = q(j + 2); cr(A.a, B.a, C.a, D.a, t, ta); cr(A.b, B.b, C.b, D.b, t, tb);
      if (this.w) { const al = v3().subVectors(C.b, B.b), side = v3().crossVectors(al, v3().subVectors(cam.position, tb)).normalize().multiplyScalar(this.w); ta.copy(tb).add(side); tb.sub(side); }
      const age = Math.min(1, (T.value - (B.t + (C.t - B.t) * t)) / this.life), s = B.s + (C.s - B.s) * t; p.setXYZ(i * 2, ta.x, ta.y, ta.z); p.setXYZ(i * 2 + 1, tb.x, tb.y, tb.z); d.setXYZ(i * 2, age, 0, s); d.setXYZ(i * 2 + 1, age, 1, s);
    }
    p.needsUpdate = d.needsUpdate = true; return n;
  }
  free() { SC.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}
// ---------- arrows ----------
let arrowParts = null;
function arrowMesh() {
  arrowParts ||= [[new THREE.CylinderGeometry(.011, .011, .78, 6), '#b08a5a', 0, 0], [new THREE.ConeGeometry(.026, .11, 4), '#c9d0d8', .44, .85], ...[0, 1, 2].map(i => [new THREE.PlaneGeometry(.075, .19).translate(.045, 0, 0).rotateY(i * 2.094), i ? '#e9e4d8' : '#b3352a', -.30, 0])].map(([g, c, y, m]) => [g.translate(0, y, 0), new THREE.MeshStandardMaterial({ color: c, roughness: m ? .35 : .8, metalness: m, side: THREE.DoubleSide })]);
  const g = new THREE.Group(); for (const [a, m] of arrowParts) { const q = new THREE.Mesh(a, m); q.castShadow = true; g.add(q); } return g;
}
const TIP = { hd: { sword: [.16, .98], spear: [.95, 1.62], axe: [.38, .70], pickaxe: [.45, .72], hammer: [.35, .58], hoe: [.6, .85], staff: [.9, 1.5] }, low: { sword: [.16, 1.0], spear: [1.05, 1.68], axe: [.4, .72], pickaxe: [.45, .72], hammer: [.35, .6], hoe: [.6, .85], staff: [.9, 1.5] } };
const COL = { blood: [.26, .006, .008], wood: [.42, .25, .12], wood2: [.62, .42, .23], stone: [.42, .42, .43], dust: [.52, .48, .42], leaf: [.24, .46, .10], leaf2: [.42, .55, .14], white: [1, 1, 1], steam: [.82, .82, .84] };

export function createFx(scene, camera, hd, heightAt) {
  ground = heightAt; SC = scene; LAYER = hd ? 1 : 0; GAIN.value = hd ? 1.65 : 1; scene.add(makeParticles()); const arrows = [], bolts = [], swings = new Map(), later = []; const tips = TIP[hd ? 'hd' : 'low'], A = v3(), B = v3();
  const at = f => v3(f.x, f.y, f.z), wait = (t, fn) => t > .01 ? later.push({ t: T.value + t, fn }) : fn();
  // bits that belong to an element, thrown out of a point
  function burst(p, el, n, pow = 1) {
    const e = EL[el]; if (!e || !el) return; const c = e.map(lin);
    for (let i = 0; i < n; i++) { const d = dir3(el !== 'hp'), s = rnd(1, 3.4) * pow, V = [d[0] * s, d[1] * s, d[2] * s], c1 = c[i % 2];
      if (el === 'pow') { emit(STREAK, p.x, p.y, p.z, V[0], V[1] + 1, V[2], c1, rnd(.10, .2), rnd(.35, .8), -.6, 2.2); if (i % 3 === 0) emit(SMOKE, p.x, p.y, p.z, V[0] * .25, .9, V[2] * .25, [.10, .085, .08], rnd(.25, .5) * pow, rnd(.6, 1), 0, 1.5, .55); }
      else if (el === 'mreg') { emit(i % 2 ? FLAKE : CHIP, p.x, p.y, p.z, V[0], V[1], V[2], i % 2 ? c[1] : [.55, .8, 1], i % 2 ? rnd(.06, .13) : rnd(.04, .09), rnd(.5, 1.1), i % 2 ? 1 : 7, 2); if (i % 4 === 0) emit(SMOKE, p.x, p.y, p.z, V[0] * .3, .1, V[2] * .3, [.62, .78, .92], rnd(.3, .6) * pow, .8, 0, 2, .4); }
      else if (el === 'ereg') emit(STREAK, p.x, p.y, p.z, V[0] * 2.2, V[1] * 2.2, V[2] * 2.2, c1, rnd(.12, .3), rnd(.12, .32), 0, 5);
      else if (el === 'mend') emit(i % 3 ? LEAF : GLOW, p.x, p.y, p.z, V[0] * .8, V[1] * .8 + .6, V[2] * .8, i % 3 ? [.22 + rnd(.3), .62, .12] : c[1], i % 3 ? rnd(.07, .13) : .09, rnd(.7, 1.3), 1.2, 2);
      else if (el === 'hp') emit(DROP, p.x, p.y, p.z, V[0], V[1] + .8, V[2], [.55, .015, .02], rnd(.05, .1), rnd(.4, .8), 8, .6);
      else emit(i % 2 ? STAR : STREAK, p.x, p.y, p.z, V[0], V[1], V[2], c1, rnd(.10, .2), rnd(.35, .8), 0, 3); }
  }
  const FX = {
    // f.m: flesh | wood | stone | leaf | blunt ; f.e element ; f.big for abilities
    hit(f) {
      const p = at(f), away = v3(p.x - camera.position.x, 0, p.z - camera.position.z).normalize(), big = f.big ? 1.7 : 1; p.addScaledVector(away, f.m === 'flesh' ? -.28 : -.35);
      if (f.m === 'flesh') { shape('flash', p, .42 * big, .16 * big, f.e || ''); for (let i = 0; i < 9 * big; i++) { const d = dir3(true), s = rnd(1.2, 3.6) * big; emit(DROP, p.x, p.y, p.z, d[0] * s, d[1] * s * .9, d[2] * s, COL.blood, rnd(.03, .07), rnd(.35, .7), 9, .8); } emit(SMOKE, p.x, p.y, p.z, 0, .2, 0, COL.blood, .45 * big, .32, 0, 1, .5); burst(p, f.e, Math.round(9 * big), big); }
      else if (f.m === 'wood') { for (let i = 0; i < 11; i++) { const d = dir3(true), s = rnd(1, 3.2); emit(CHIP, p.x, p.y, p.z, d[0] * s - away.x, d[1] * s, d[2] * s - away.z, i % 2 ? COL.wood : COL.wood2, rnd(.05, .13), rnd(.5, .9), 9, .5); } emit(SMOKE, p.x, p.y, p.z, 0, .3, 0, COL.dust, .55, .6, 0, 1, .38); if (Math.random() < .6) for (let i = 0; i < 4; i++) emit(LEAF, p.x + rnd(-1, 1), p.y + 1.6 + rnd(1), p.z + rnd(-1, 1), rnd(-.3, .3), -.3, rnd(-.3, .3), COL.leaf, .1, 1.6, .5, .5); }
      else if (f.m === 'stone') { shape('flash', p, .26, .1, 'arm'); for (let i = 0; i < 10; i++) { const d = dir3(true), s = rnd(2, 6); emit(STREAK, p.x, p.y, p.z, d[0] * s - away.x, d[1] * s, d[2] * s - away.z, lin(i % 2 ? '#ffd890' : '#ff9a3c'), rnd(.09, .2), rnd(.18, .45), 8, 1.5); } for (let i = 0; i < 7; i++) { const d = dir3(true), s = rnd(1, 2.6); emit(CHIP, p.x, p.y, p.z, d[0] * s, d[1] * s, d[2] * s, COL.stone, rnd(.04, .1), rnd(.5, .8), 9, .4); } emit(SMOKE, p.x, p.y, p.z, 0, .3, 0, [.5, .5, .5], .6, .6, 0, 1, .4); }
      else if (f.m === 'leaf') for (let i = 0; i < 9; i++) { const d = dir3(true), s = rnd(.6, 1.8); emit(LEAF, p.x, p.y, p.z, d[0] * s, d[1] * s + .5, d[2] * s, i % 2 ? COL.leaf : COL.leaf2, rnd(.07, .12), rnd(.7, 1.2), 2.5, 1.2); }
      else for (let i = 0; i < 4; i++) emit(SMOKE, p.x, p.y, p.z, rnd(-.6, .6), rnd(.5), rnd(-.6, .6), COL.dust, .4, .5, 0, 1.5, .4);
    },
    poof(x, y, z) { for (let i = 0; i < 12; i++) { const d = dir3(true); emit(SMOKE, x + d[0] * .25, y + d[1] * .2, z + d[2] * .25, d[0] * .9, d[1] * .8, d[2] * .9, COL.steam, rnd(.6, 1.1), rnd(.6, 1.1), -.3, 1.6, .5); } for (let i = 0; i < 8; i++) emit(GLOW, x + rnd(-.3, .3), y + rnd(.4), z + rnd(-.3, .3), 0, rnd(.7, 1.5), 0, lin('#ffe9b0'), .07, rnd(.8, 1.4), -.3, .5); },
    dust(x, y, z) { for (let i = 0; i < 7; i++) emit(SMOKE, x, y, z, rnd(-1.4, 1.4), rnd(.6), rnd(-1.4, 1.4), COL.dust, rnd(.4, .8), rnd(.5, .9), 0, 2.4, .4); },
    heal(f, follow) {
      const c = EL.mend.map(lin), y = f.y - 1; shape('ring', v3(f.x, y + .08, f.z), 1.35, .9, 'mend', { follow }); shape('pillar', v3(f.x, y, f.z), .62, 1.1, 'mend', { h: 2.5, follow });
      for (let i = 0; i < 22; i++) { const a = i * .9, r = rnd(.35, .7); emit(i % 3 === 0 ? LEAF : i % 3 === 1 ? STAR : GLOW, f.x + Math.cos(a) * r, y + rnd(.1, .7), f.z + Math.sin(a) * r, -Math.sin(a) * .8, rnd(1, 2), Math.cos(a) * .8, i % 3 === 0 ? [.25, .62, .12] : c[i % 2], rnd(.07, .15), rnd(.7, 1.3), -.2, .9, 1, i * .018); }
    },
    gheal(f) { const p = v3(f.x, f.y - .9, f.z); wave(p, 12, 1.15, 'mend'); wave(p, 8, 1.1, 'arm', { delay: .16 }); for (let i = 0; i < 70; i++) { const a = rnd(6.283), r = rnd(1, 10); emit(i % 3 ? GLOW : LEAF, f.x + Math.cos(a) * r, f.y - .8 + rnd(.3), f.z + Math.sin(a) * r, 0, rnd(.6, 1.5), 0, i % 3 ? lin(EL.mend[i % 2]) : [.25, .6, .12], rnd(.08, .15), rnd(.9, 1.6), -.1, .5, 1, r * .055); } },
    taunt(f, follow) {
      const p = v3(f.x, f.y - .9, f.z); wave(p, 11, .8, 'arm'); wave(p, 11, .85, 'pow', { delay: .11 }); shape('flash', v3(f.x, f.y + .5, f.z), 1.3, .26, 'arm'); shape('dome', v3(f.x, f.y + .02, f.z), 1.12, 6, 'arm', { follow, dy: .05 });
      for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, s = rnd(7, 11); emit(i % 2 ? SMOKE : STREAK, f.x + Math.cos(a) * .6, f.y - .75, f.z + Math.sin(a) * .6, Math.cos(a) * s, rnd(.4, 1.4), Math.sin(a) * s, i % 2 ? COL.dust : lin(EL.arm[1]), i % 2 ? rnd(.5, .9) : rnd(.16, .3), rnd(.4, .8), 0, 3, .4); }
    },
    power(f) {          // spear: a lance of light from you through the target
      const p = at(f), q = v3(f.x - f.fx, 0, f.z - f.fz).normalize(), len = Math.hypot(f.x - f.fx, f.z - f.fz) + 1.6, m = shape('lance', v3().lerpVectors(v3(f.fx, f.y + .1, f.fz), p, .5).addScaledVector(q, .8), 1, .34, f.e || 'arm'); m.up.set(0, 1, 0);
      const side = v3().crossVectors(q, v3().subVectors(camera.position, m.position).normalize()).normalize(), nn = v3().crossVectors(side, q); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, q, nn)); m.scale.set(.55, len / 2, 1);
      const r = shape('ring', p, 1.7, .42, f.e || 'arm'); r.quaternion.setFromUnitVectors(v3(0, 1, 0), q); shape('flash', p, 1.35, .24, f.e || 'arm');
      for (let i = 0; i < 26; i++) { const d = dir3(false), s = rnd(1, 3); emit(STREAK, p.x, p.y, p.z, d[0] * s + q.x * rnd(3, 9), d[1] * s + 1, d[2] * s + q.z * rnd(3, 9), lin(EL[f.e || 'arm'][i % 2]), rnd(.14, .34), rnd(.2, .5), 2, 3); }
    },
    block(f, follow) { const p = at(f); shape('flash', p, .8, .2, 'arm'); shape('ward', v3(f.x - (f.dx || 0) * .5, f.y - .05, f.z - (f.dz || 0) * .5), .8, .4, f.e || 'arm').rotation.y = Math.atan2(f.dx || 0, f.dz || 1); for (let i = 0; i < 16; i++) { const d = dir3(true), s = rnd(2, 5.5); emit(STREAK, p.x, p.y, p.z, d[0] * s + (f.dx || 0) * 2, d[1] * s, d[2] * s + (f.dz || 0) * 2, lin(i % 2 ? '#fff0c0' : '#ffb050'), rnd(.09, .2), rnd(.2, .45), 7, 1.6); } },
    arrow(a) {
      const m = arrowMesh(), d = v3(...a.d), o = v3(...a.o); m.quaternion.setFromUnitVectors(v3(0, 1, 0), d); m.position.copy(o); scene.add(m); const el = a.e || ''; arrows.push({ m, o, d, t: 0, len: a.len, el, ab: a.ab, hit: a.h, r: new Ribbon(a.ab && !el ? 'arm' : el, { w: a.ab ? .085 : .032, life: a.ab ? .3 : .16, I: a.ab ? 1.3 : el ? 1 : .55 }) });
      if (a.ab) { const s = o.clone().addScaledVector(d, .7), r = shape('ring', s, .8, .35, el || 'arm'); r.quaternion.setFromUnitVectors(v3(0, 1, 0), d); shape('flash', s, .7, .16, el || 'arm'); }
    },
    bolt(b) { const o = v3(...b.o), t = v3(...b.t), el = b.e || 'mend'; shape('flash', o, .5, .18, el); bolts.push({ o, t, k: 0, T: Math.max(.12, o.distanceTo(t) / 34), el, r: new Ribbon(el, { w: .13, life: .24, I: 1.3 }) }); },
    // call once per frame for each character that may be swinging
    swing(char, tool, el) {
      const u = char.userData, tp = tips[tool]; let s = swings.get(char); if (!tp || !(u.swing > .12 && u.swing < .97) || !u.hand || !char.visible) return;
      if (!s || s.tool !== tool || s.el !== el) { s?.r.free(); s = { r: new Ribbon(el, { life: tool === 'sword' ? .2 : .16, I: WEAK[tool] || 1 }), tool, el }; swings.set(char, s); } if (u.swing > (s.last ?? 0) + .02) { s.r.pts.length = 0; } s.last = u.swing;
      u.hand.updateWorldMatrix(true, false); A.set(0, tp[0], 0).applyMatrix4(u.hand.matrixWorld); B.set(0, tp[1], 0).applyMatrix4(u.hand.matrixWorld); s.r.add(A, B); s.t = T.value;
      if (el && Math.random() < .5) burst(B, el, 1, .35);
    },
    wait,
    update(dt, t, focus) {
      T.value += dt; for (let i = later.length - 1; i >= 0; i--) if (T.value >= later[i].t) later.splice(i, 1)[0].fn();
      for (let i = live.length - 1; i >= 0; i--) { const l = live[i]; l.t += dt; l.m.visible = l.t >= 0; l.m.material.uniforms.a.value = Math.min(1, Math.max(0, l.t / l.life)); if (l.follow) { const q = l.follow.position; l.m.position.x = q.x; l.m.position.z = q.z; if (l.oy == null) l.oy = l.m.position.y - q.y; l.m.position.y = q.y + l.oy; } if (l.t >= l.life) { l.m.removeFromParent(); if (l.old) { waves.push(l.m.geometry); l.m.geometry = l.old; } if (l.base.pool.length < 12) l.base.pool.push(l.m); else l.m.material.dispose(); live.splice(i, 1); } }
      for (const [c, s] of swings) { s.r.step(camera); if (T.value - s.t > 2.5) { s.r.free(); swings.delete(c); } }
      for (let i = arrows.length - 1; i >= 0; i--) { const a = arrows[i], was = a.t; a.t += dt * 70; const k = Math.min(a.t, a.len); a.m.position.copy(a.o).addScaledVector(a.d, k); a.m.position.y -= .0015 * k * k; if (was < a.len) { a.r.add(a.m.position, a.m.position); const v = a.d.clone(); v.y -= .003 * k; a.m.quaternion.setFromUnitVectors(A.set(0, 1, 0), v.normalize()); a.m.rotateY(k * .5); if (a.el) burst(a.m.position, a.el, 2, .25); else if (a.ab) burst(a.m.position, 'arm', 1, .2); } a.r.step(camera);
        if (a.t >= a.len && was < a.len && a.len < 59) { if (a.hit) { a.m.visible = false; } else { FX.dust(a.m.position.x, a.m.position.y, a.m.position.z); if (a.el || a.ab) burst(a.m.position, a.el || 'arm', 12); } if (a.ab) shape('flash', a.m.position, 1.1, .2, a.el || 'arm'); }
        if (a.t > a.len + (a.hit || a.len > 59 ? 25 : 210)) { a.r.free(); scene.remove(a.m); arrows.splice(i, 1); } }
      for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.k += dt / b.T; if (b.k < 1) { A.lerpVectors(b.o, b.t, b.k); A.y += Math.sin(b.k * 3.14) * .25; b.r.add(A, A); const c = lin(EL[b.el][0]); emit(GLOW, A.x, A.y, A.z, 0, 0, 0, c, .42, .1); burst(A, b.el, 2, .35); } else if (!b.done) { b.done = 1; shape('flash', b.t, .85, .22, b.el); shape('ring', b.t, .9, .35, b.el); burst(b.t, b.el, 16, 1); } b.r.step(camera); if (b.k > 1.6 && b.r.pts.length < 2) { b.r.free(); bolts.splice(i, 1); } }
      if (dirty) { for (const k in P) P[k].needsUpdate = true; dirty = false; }
    },
    dbg: () => ({ live: live.length, arrows: arrows.length, swings: swings.size }),
  };
  return FX;
}
const WEAK = { axe: .55, pickaxe: .5, hammer: .45, hoe: .4, staff: .7, spear: .9 };
