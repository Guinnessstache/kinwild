// Realistic graphics: the land and everything growing on it. Heights are exactly the game's, so nothing floats or sinks.
import * as THREE from 'three';
import { MAP, toWorld } from '/shared/city.js';
import { CITY, ROAD, heightAt, genNodes, zones2, THEMES, zoneAt, N, SIZE, HALF, STEP, rnd } from '/shared/terrain.js';
import { STRUCTS } from '/shared/data.js';
import { Q, V, v3, C, sm, T, A, U, patch, depthOf, FADE, tint, frost, forest, slope, OCC, occX, occTex } from './core.js';
import { Pipeline, mood } from './pipeline.js';
import { nodeParts, lights } from './things.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = v3(), _s = v3(), _c = new THREE.Color();
let sd = 7; const seed = s => { sd = s; }, R = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const B = (g, k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(a, n));
const frostAt = (x, z) => frost[Math.round((z + HALF) / STEP) * N + Math.round((x + HALF) / STEP)] || 0;

// ---------- ground ----------
function ground(scene) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  patch(mat, { key: 'ground', u: { tG: V(T.grass), tD: V(T.dirt), tRk: V(T.rockc), tRkN: V(T.rockn), tGr: V(T.gravel), tGrN: V(T.graveln) },
    vh: 'attribute vec4 spl;varying vec4 vS;varying vec3 vN0;', vb: 'vS=spl;vN0=normal;',
    vw: `{float d=distance(wq.xz,uCam.xz),m=smoothstep(12.,24.,position.y)*smoothstep(110.,340.,d);vec2 q=position.xz;float a=1.-abs(textureLod(tNoise,q*.0045,0.).r*2.-1.),b=1.-abs(textureLod(tNoise,q*.016+.3,0.).g*2.-1.);wq.y+=kwLift(position.y,d)+m*((a-.5)*26.+(b-.5)*13.);}`,
    fh: `uniform vec3 uCity;varying vec4 vS;varying vec3 vN0;uniform sampler2D tG,tD,tRk,tRkN,tGr,tGrN;float gR;vec3 gN,nW;
    vec3 T3(sampler2D t,vec3 p,vec3 w){return texture2D(t,p.zy).rgb*w.x+texture2D(t,p.xz).rgb*w.y+texture2D(t,p.xy).rgb*w.z;}
    vec3 N3(sampler2D t,vec3 p,vec3 w){vec3 a=texture2D(t,p.zy).xyz*2.-1.,b=texture2D(t,p.xz).xyz*2.-1.,c=texture2D(t,p.xy).xyz*2.-1.;return vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z;}`,
    fc: `
    if(distance(vWp.xz,uCity.xy)<uCity.z)discard;      // the city lays its own streets
    float D=distance(vWp,uCam);vec3 gn0=normalize(cross(dFdx(vWp),dFdy(vWp)));if(gn0.y<0.)gn0=-gn0;nW=normalize(mix(normalize(vN0),gn0,smoothstep(120.,260.,D)*step(12.,vWp.y)*.8));vec3 tw=pow(abs(nW),vec3(4.));tw/=tw.x+tw.y+tw.z;vec2 p=vWp.xz;
    vec3 mac=texture2D(tNoise,p*.011).rgb,mid=texture2D(tNoise,p*.057+.4).rgb,fin=texture2D(tNoise,p*.31).rgb;vec2 oc=kwOcc(p);
    vec3 ga=texture2D(tG,p*.23).rgb*.6+texture2D(tG,p*.071+.3).rgb*.4;float gl=dot(ga,vec3(.333))/.105;
    vec3 grass=vColor.rgb*mix(gl,1.,clamp(D/160.,.25,.8))*mix(vec3(.72,.80,.7),vec3(1.22,1.12,.92),mac.r*.65+mid.g*.35)*.62;
    vec3 dirt=texture2D(tD,p*.33).rgb*vec3(.62,.52,.44)*(.55+.7*mid.r),leaf=mix(vec3(.09,.052,.022),vec3(.25,.14,.05),smoothstep(.35,.75,fin.b*.6+fin.g*.4))*(.5+mid.g);
    float dA=max(vS.x*smoothstep(.42,.62,mid.b*.5+mac.g*.5)*.9,max(smoothstep(.62,.72,mac.b*.35+mid.r*.65)*.8,oc.g));dirt=mix(dirt,leaf,.6*vS.x);
    vec3 gv=texture2D(tGr,p*.4).rgb,sand=mix(gv*vec3(.92,.80,.60),vec3(.46,.37,.25)*(.8+.4*fin.b),.45+.3*mid.r);
    vec3 rk=T3(tRk,vWp*.05,tw),rg=T3(tGr,vWp*.16,tw);float strat=texture2D(tNoise,vec2(vWp.y*.045+mac.r*.25,vWp.x*.004+vWp.z*.004)).r;
    vec3 rock=mix(vec3(.13,.125,.12),vec3(.40,.375,.34),clamp(rk.r*.72+strat*.6+mid.g*.35-.22,0.,1.))*(.6+rg.r*.75);vec3 nr=N3(tRkN,vWp*.11,tw)*.75+N3(tRkN,vWp*.031,tw)*.9;
    float sl=1.-nW.y,rkW=smoothstep(.215,.265,sl+(mid.r-.5)*.12+(fin.g-.5)*.10+vS.w*.12);rkW=max(rkW,vS.w*smoothstep(.02,.14,sl+(mid.g-.5)*.2+vS.w*.06));
    float dW=smoothstep(.35,.62,dA+(fin.g-.5)*.35),sW=smoothstep(.3,.65,vS.y+(fin.g-.5)*.25);
    vec3 col=mix(grass,dirt,dW);col=mix(col,sand,sW);rock=mix(rock,vec3(.10,.125,.04)*(.7+.6*fin.g),smoothstep(.72,.95,nW.y+(mid.r-.5)*.4)*(1.-vS.z)*.45);col=mix(col,rock,rkW);
    vec3 dn=texture2D(tGrN,p*.4).xyz*2.-1.;gN=vec3(dn.x,0.,dn.y)*.55*max(dW*.6,sW)*(1.-rkW)+nr*rkW;
    float damp=sW*smoothstep(.55,.02,vWp.y);col*=1.-.55*damp;float und=smoothstep(.1,-1.5,vWp.y);col=mix(col,vec3(.10,.10,.06)*(.6+mid.g),und*.7);
    gR=mix(mix(.95,.82,rkW),.32,damp);float sn=smoothstep(.22,.5,vS.z*1.35-.28+(mid.r-.5)*.5+(fin.g-.5)*.12)*smoothstep(.27,.52,nW.y+nr.y*.12+(mid.g-.5)*.1)*(1.-oc.g*.8);
    vec3 drift=texture2D(tNoise,p*vec2(.05,.16)).rgb;col=mix(col,vec3(.80,.85,.92)*(.90+.14*drift.g),sn);gR=mix(gR,.62,sn);gN=mix(gN,vec3(fin.r-.5,0.,fin.g-.5)*.22+vec3(drift.r-.5,0.,drift.g-.5)*.7,sn);
    diffuseColor.rgb=col*(1.-.30*oc.r);`, rough: 'roughnessFactor=gR;', norm: 'normal=normalize((viewMatrix*vec4(normalize(nW+gN*.8),0.)).xyz);' });
  const H = (i, j) => heightAt(-HALF + i * STEP, -HALF + j * STEP), CN = 40;
  for (let cj = 0; cj < N - 1; cj += CN) for (let ci = 0; ci < N - 1; ci += CN) {
    const n = CN + 1, P = new Float32Array(n * n * 3), Nn = new Float32Array(n * n * 3), Co = new Float32Array(n * n * 3), Sp = new Float32Array(n * n * 4), I = new Uint16Array(CN * CN * 6); let hi = -99, o = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = ci + i, b = cj + j, k = b * N + a, q = j * n + i, x = -HALF + a * STEP, z = -HALF + b * STEP, h = H(a, b); hi = Math.max(hi, h); P.set([x, h, z], q * 3); _v.set(H(a - 1, b) - H(a + 1, b), 2 * STEP, H(a, b - 1) - H(a, b + 1)).normalize(); Nn.set([_v.x, _v.y, _v.z], q * 3); Co.set([tint[k * 3], tint[k * 3 + 1], tint[k * 3 + 2]], q * 3); Sp.set([forest[k], 1 - sm(.7, 1.9, h), Math.max(frost[k], sm(22, 30, h)), sm(12, 20, h)], q * 4); }
    if (hi < -8.5) continue;
    for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) { const a = j * n + i; I.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], o); o += 6; }
    const g = new THREE.BufferGeometry(); B(g, 'position', P, 3); B(g, 'normal', Nn, 3); B(g, 'color', Co, 3); B(g, 'spl', Sp, 4); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.boundingSphere.radius += hi > 12 ? 50 : 1;
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; m.layers.enable(2); m.matrixAutoUpdate = false; scene.add(m);
  }
}

// ---------- grass, flowers and ferns: a fixed patch that wraps around the camera, placed entirely by the graphics card ----------
const WRAP = `attribute vec4 g4;uniform sampler2D tH,tMapA,tMapB,tOcc;uniform float gL,gR0;varying vec3 vTint;varying float vK;varying vec2 vG;
float kwH(vec2 p){vec2 g=clamp((p+${HALF}.)/${STEP}.,vec2(0.),vec2(${N}.-1.001));ivec2 i=ivec2(floor(g));vec2 f=g-vec2(i);return mix(mix(texelFetch(tH,i,0).r,texelFetch(tH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(tH,i+ivec2(0,1),0).r,texelFetch(tH,i+ivec2(1,1),0).r,f.x),f.y);}
vec2 gW;float gK;float gA;vec4 gM,gB;vec2 gO;
void kwPlace(){gW=(floor((uCam.xz-g4.xy*gL)/gL+.5)+g4.xy)*gL;float d=distance(gW,uCam.xz);gA=g4.z*6.2831853;gK=(1.-smoothstep(gL*.40,gL*.5,d))*smoothstep(gR0*.85,gR0*1.1+.01,d);
 vec2 to=gW-uCam.xz;if(dot(to,uFwd.xz)<-3.5)gK=0.;}`;
const PLACE = (cond) => `kwPlace();float gy=0.;if(gK>0.){vec2 mu=(gW+${HALF}.)/${STEP}./${N}.+.5/${N}.;gM=texture2D(tMapA,mu);gB=texture2D(tMapB,mu);gO=texture2D(tOcc,gW/${SIZE}.+.5).rg;gy=kwH(gW);vec3 n1=textureLod(tNoise,gW*.011,0.).rgb,n2=textureLod(tNoise,gW*.057+.4,0.).rgb,n4=textureLod(tNoise,gW*.0231,0.).rgb;${cond}gK*=smoothstep(.7,2.6,distance(uCam,vec3(gW.x,gy+.2,gW.y)));}
 vTint=gM.rgb*gM.rgb;vK=gK;float ca=cos(gA),sa=sin(gA);mat2 ro=mat2(ca,sa,-sa,ca);`;
const GCOND = `float dirt=max(gB.r*smoothstep(.42,.62,n2.b*.5+n1.g*.5)*.9,smoothstep(.62,.72,n1.b*.35+n2.r*.65)*.8);float den=smoothstep(1.0,2.1,gy)*(1.-smoothstep(11.,15.,gy))*(1.-smoothstep(.62,.95,gB.g))*(1.-smoothstep(.3,.6,dirt))*(1.-gM.a*.93)*(1.-gO.g)*mix(1.,.62,gB.r);
 if(den<g4.w)gK=0.;gK*=(.55+n4.g*1.05)*(.75+.5*g4.w)*mix(1.,.7,gB.r);`;
const SWAY = `{vec2 gu=textureLod(tNoise,(gW+vec2(uT*5.,uT*2.2))*.012,0.).rg;float s=sin(uT*2.1+gW.x*.7+gW.y*.5+g4.z*6.)*.5+.5;transformed.xz+=vec2(.8,.38)*(gu.r*1.25-.2+s*.10)*uWind*uv.y*uv.y*.5*max(position.y,0.)*2.;vec2 pp=gW-uPl.xz;float pd=length(pp);transformed.xz+=pp/max(pd,.05)*(1.-smoothstep(.15,.95,pd))*uv.y*.5;transformed.y*=1.-.55*(1.-smoothstep(.1,.8,pd))*uv.y;}`;
const wrapV = (cond, sway = '') => ({ vh: WRAP, vn: `${PLACE(cond)}objectNormal.xz=ro*objectNormal.xz;`, vb: `vG=uv;transformed.xz=ro*transformed.xz;transformed*=gK;${sway}`, vw: 'if(gK<=0.01)wq=vec4(uCam.x,-900.,uCam.z,1.);else wq.xyz+=vec3(gW.x,gy-.02,gW.y);' });
function wrapGeo(geo, n, s) { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); seed(s); const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = R(); g.setAttribute('g4', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; }
function blades(n, h, wd, sp, seg) { const P = [], Nn = [], Uv = [], I = []; for (let b = 0; b < n; b++) { const a = R() * 6.283, r = Math.sqrt(R()) * sp, x = Math.cos(a) * r, z = Math.sin(a) * r, f = R() * 6.283, H = h * (.55 + R() * .6), be = H * (.15 + R() * .6), fx = Math.cos(f), fz = Math.sin(f), W = wd * (.7 + R() * .6), b0 = P.length / 3; for (let s = 0; s <= seg; s++) { const t = s / seg, k = W * (1 - t * t * .95) * .5, y = H * (t - .18 * t * t), o = be * t * t; for (const q of s === seg ? [0] : [-1, 1]) { P.push(x + fx * o - fz * k * q, y, z + fz * o + fx * k * q); _v.set(-fx * .5 - fz * q * .5, 1.15, -fz * .5 + fx * q * .5).normalize(); Nn.push(_v.x, _v.y, _v.z); Uv.push(b / n, t); } if (s < seg - 1) { const q = b0 + s * 2; I.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } else if (s === seg - 1) { const q = b0 + s * 2; I.push(q, q + 1, q + 2); } } }
  const g = new THREE.BufferGeometry(); B(g, 'position', new Float32Array(P), 3); B(g, 'normal', new Float32Array(Nn), 3); B(g, 'uv', new Float32Array(Uv), 2); g.setIndex(I); return g; }
function meadow(scene) {
  const add = (geo, n, L, r0, s, m, o) => { patch(m, { ...o, key: o.key, u: { ...(o.u || {}), gL: V(L), gR0: V(r0) } }); const q = new THREE.Mesh(wrapGeo(geo, Math.round(n), s), m); q.frustumCulled = false; q.receiveShadow = true; scene.add(q); };
  const gfc = `vec3 mm=texture2D(tNoise,vWp.xz*.011).rgb,mi=texture2D(tNoise,vWp.xz*.057+.4).rgb;diffuseColor.rgb=vTint*.92*mix(vec3(.72,.80,.7),vec3(1.22,1.12,.92),mm.r*.65+mi.g*.35);float dry=smoothstep(.72,.95,fract(vG.x*7.31+vK*9.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.34,.14),dry*.55*vG.y);diffuseColor.rgb*=mix(.20,1.18,pow(clamp(vG.y,0.,1.),.75));diffuseColor.rgb+=vec3(.07,.06,.01)*smoothstep(.6,1.,vG.y);`;
  const fh = 'varying vec3 vTint;varying float vK;varying vec2 vG;', gm = () => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .62 }), go = { key: 'grass', ...wrapV(GCOND, SWAY), fh, fc: gfc, tr: .85, trC: '#c6d25a' };
  seed(3); const K = Q.grass;
  add(blades(7, .31, .015, .19, 4), 26000 * K, 27, 0, 11, gm(), go);
  add(blades(7, .34, .027, .32, 3), 40000 * K, 74, 11.5, 12, gm(), go);
  add(blades(5, .40, .072, .60, 2), 42000 * K, 210, 32, 13, gm(), go);
  // flowers, in drifts
  const FC = { map0: '#1e7432', map1: '#e9d105', map2: '#a97f12', map3: '#5e901c' };
  for (const [f, s, n, sc, col] of [['flower_white', 21, 560, .11, '#ffffff'], ['flower_yellow', 22, 420, .085, '#ffe060'], ['flower_blue', 23, 420, .085, '#9a8cff']]) {
    const P = [], Nn = [], Co = [], I = [], Uv = []; A.props[f].forEach((part, k) => { const b = P.length / 3, c = C(part.map ? FC['map' + k] : '#' + part.c); for (let i = 0; i < part.p.length / 3; i++) { P.push(part.p[i * 3] * sc, part.p[i * 3 + 1] * sc, part.p[i * 3 + 2] * sc); Nn.push(part.n[i * 3], part.n[i * 3 + 1], part.n[i * 3 + 2]); Co.push(c.r, c.g, c.b); Uv.push(0, 0); } for (const i of part.i || Array.from({ length: part.p.length / 3 }, (_, i) => i)) I.push(b + i); });
    const g = new THREE.BufferGeometry(); B(g, 'position', new Float32Array(P), 3); B(g, 'normal', new Float32Array(Nn), 3); B(g, 'color', new Float32Array(Co), 3); B(g, 'uv', new Float32Array(Uv), 2); g.setIndex(I);
    const cond = GCOND + `if(textureLod(tNoise,gW*.03+${(s * .137).toFixed(3)},0.).g<.48)gK=0.;gK=min(gK,1.15);`;
    add(g, n * (Q.name === 'ultra' ? 1 : .6), 52, 0, s, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7, vertexColors: true }), { key: f, ...wrapV(cond, `transformed.xz+=vec2(.8,.4)*sin(uT*1.7+gW.x)*.03*max(position.y,0.)*uWind;`), fh, tr: .6, trC: col });
  }
  // ferns under the trees
  const P = [], Nn = [], Uv = [], I = []; seed(77); for (let f = 0; f < 10; f++) { const a = f / 10 * 6.283 + R() * .4, L = .55 + R() * .25, cx = Math.cos(a), cz = Math.sin(a), li = .5 + R() * .35; for (let i = 1; i < 14; i++) { const t = i / 14, x = L * t, y = li * Math.sin(t * 2.35) * .75, w = .17 * Math.sin(Math.pow(t, .6) * 3.14) + .012; for (const s of [-1, 1]) { const b = P.length / 3, px = [x, x + w * .35, x + .032], pz = [0, s * w, s * .004], py = [y, y - .04 - w * .25, y + .003]; for (let k = 0; k < 3; k++) { P.push(px[k] * cx - pz[k] * cz, py[k], px[k] * cz + pz[k] * cx); Nn.push(-cx * .3, 1, -cz * .3); Uv.push(0, .3 + .7 * t); } I.push(b, b + 1, b + 2); } } }
  const fg = new THREE.BufferGeometry(); B(fg, 'position', new Float32Array(P), 3); B(fg, 'normal', new Float32Array(Nn), 3); B(fg, 'uv', new Float32Array(Uv), 2); fg.setIndex(I);
  add(fg, 1500 * (Q.name === 'ultra' ? 1 : .6), 78, 0, 31, gm(), { key: 'fern', ...wrapV(`float den=gB.r*smoothstep(1.4,2.4,gy)*(1.-smoothstep(12.,16.,gy))*(1.-gM.a)*(1.-gO.g)*smoothstep(.44,.56,n4.b);if(den<g4.w*.8+.1)gK=0.;gK*=.7+.8*g4.w;`, `transformed.xz+=vec2(.8,.4)*sin(uT*1.3+gW.x+uv.y*2.)*.03*uv.y*uWind;`), fh, fc: 'diffuseColor.rgb=vec3(.10,.18,.036)*(.7+.6*fract(vK*13.7))*mix(.45,1.,vG.y);', tr: .5, trC: '#b8e060' });
}

// ---------- trees ----------
const TREE = { oak: [0, 1, 2], birch: [3, 4], pine: [5, 6, 7] }, COL = { oak: ['#8fa655', '#9fc040', 1.0], birch: ['#a9b04e', '#c8c048', .8], pine: ['#7f9a6a', '#7fa04a', .55] };
const treeH = n => ({ oak: 11.5, birch: 11.5, pine: 16 })[n.t] * (n.s / 1.05);
function trees(scene, nodes, dead) {
  const bin = A.treeBin, meta = A.trees, list = nodes.filter(n => TREE[n.t]), byId = new Map();
  for (const n of list) { const vs = TREE[n.t]; byId.set(n.id, { n, v: vs[Math.floor(rnd(n.id, 3, 9) * vs.length)], h: treeH(n), f: frostAt(n.x, n.z), alive: true }); }
  const all = [...byId.values()];
  const geo = m => { const g = new THREE.BufferGeometry(); const p = new Int16Array(bin, m.p, m.v * 4), n = new Int8Array(bin, m.n, m.v * 4), sh = new Uint8Array(m.v * 4).fill(255); for (let i = 0; i < m.v; i++) sh.fill(Math.max(0, n[i * 4 + 3]) * 2, i * 4, i * 4 + 3);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.length / 4 * 3).map((_, i) => p[Math.floor(i / 3) * 4 + i % 3] / 20000), 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(sh, 4, true)); B(g, 'uv', new Float32Array(bin, m.u, m.v * 2), 2); g.setIndex(new THREE.BufferAttribute(m.w === 4 ? new Uint32Array(bin, m.x, m.i) : new Uint16Array(bin, m.x, m.i), 1)); return g; };
  const wind = `{float ph=dot(instanceMatrix[3].xz,vec2(.13,.17));float a=position.y*position.y;transformed.xz+=vec2(sin(uT*.9+ph),cos(uT*.7+ph*1.3))*.012*a*uWind;transformed.y+=sin(uT*2.3+ph+position.x*30.+position.z*21.)*.0022*uWind*LEAF;}`;
  const SNOW = 'attribute vec2 iv;varying vec2 vIv;varying vec3 vNw;', sv = 'vIv=iv;vNw=normalize(mat3(instanceMatrix)*normal);';
  const sf = 'varying vec2 vIv;varying vec3 vNw;', snowf = `if(vIv.x>0.02){float q=smoothstep(.15,.75,vNw.y*(gl_FrontFacing?1.:.25)+(vIv.y-.5)*.2)*vIv.x*.8;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.85,.92),q);}`;
  const lod = [[], []], shadow = [], MAXN = [Math.ceil(Q.near * Q.near * .06) + 24, Math.ceil(Q.mid * Q.mid * .05) + 60];
  meta.v.forEach((m, vi) => {
    const kind = m.kind, leafT = { oak: T.leaf_oak, ash: T.leaf_ash, aspen: T.leaf_aspen, pine: T.leaf_pine }[m.lt], bk = { oak: 'bark_oak', ash: 'bark_oak', aspen: 'bark_aspen', pine: 'bark_pine' }[m.bt], [cl, tc, ta] = COL[kind];
    for (const l of [0, 1]) {
      const lm = new THREE.MeshStandardMaterial({ map: leafT, alphaTest: l ? .35 : .5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .72, vertexColors: true, color: C(cl).multiplyScalar(1.55) });
      const lo = { key: 'leaf' + l, vh: SNOW, vb: wind.replace('LEAF', '1.') + sv, lift: 'inst', fh: sf, fc: 'diffuseColor.rgb*=mix(vec3(.78,.82,.72),vec3(1.2,1.12,.95),vIv.y);' + snowf + FADE, tr: ta, trC: tc }; patch(lm, lo);
      const bm = new THREE.MeshStandardMaterial({ map: T[bk], normalMap: T[bk + '_n'], roughness: .95, color: kind === 'birch' ? '#fff' : '#c8b8a4' }); patch(bm, { key: 'bark', vb: wind.replace('LEAF', '0.'), lift: 'inst', fc: FADE });
      const set = []; for (const [g, mm, leaf] of [[geo(m.leaf[l]), lm, 1], [geo(m.bark[l]), bm, 0]]) { const im = new THREE.InstancedMesh(g, mm, MAXN[l]); im.frustumCulled = false; im.count = 0; im.receiveShadow = true; im.castShadow = false; if (leaf) { im.iv = new THREE.InstancedBufferAttribute(new Float32Array(MAXN[l] * 2), 2); g.setAttribute('iv', im.iv); } scene.add(im); set.push(im);
        if (l === 1) { const so = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, map: mm.map, alphaTest: mm.alphaTest || 0, side: THREE.DoubleSide }), s = new THREE.InstancedMesh(g, so, MAXN[1]); s.customDepthMaterial = depthOf(so, { key: 'tree' + leaf, vb: wind.replace('LEAF', leaf + '.') }); s.frustumCulled = false; s.castShadow = true; s.count = 0; scene.add(s); (shadow[vi] ||= []).push(s); } }
      lod[l][vi] = set;
    }
  });
  // far away, each tree is a single picture
  const n = all.length, pg = new THREE.PlaneGeometry(1, 1); pg.translate(0, .5, 0); const ig = new THREE.InstancedBufferGeometry(); ig.index = pg.index; for (const k in pg.attributes) ig.setAttribute(k, pg.attributes[k]);
  const a1 = new Float32Array(n * 4), a2 = new Float32Array(n * 4); all.forEach((t, i) => { t.i = i; a1.set([t.n.x, t.n.y - .1, t.n.z, t.h], i * 4); a2.set([t.v, t.f, rnd(t.n.id, 5, 5), meta.v[t.v].w * 1.02], i * 4); });
  const ia = new THREE.InstancedBufferAttribute(a1, 4); ig.setAttribute('ia', ia); ig.setAttribute('ib', new THREE.InstancedBufferAttribute(a2, 4)); ig.instanceCount = n;
  const im = new THREE.MeshStandardMaterial({ map: T.trees_atlas, alphaTest: .4, alphaToCoverage: true, roughness: .8, side: THREE.DoubleSide });
  patch(im, { key: 'far', vh: 'attribute vec4 ia,ib;varying vec4 vIb;varying vec2 vQ;varying vec3 vRt;uniform float uMid;', vn: 'vec3 fd=vec3(uCam.x-ia.x,0.,uCam.z-ia.z);float fl=length(fd);fd/=max(fl,.01);vec3 rt=vec3(fd.z,0.,-fd.x);objectNormal=normalize(rt*(uv.x-.5)*1.5+fd*.7+vec3(0.,.45,0.));vRt=rt;',
    vb: `vIb=ib;vQ=uv;float fli=ib.z>.5?1.-uv.x:uv.x;vMapUv=vec2((mod(ib.x,${meta.cells[0]}.)+mix(.01,.99,fli))/${meta.cells[0]}.,1.-(floor(ib.x/${meta.cells[0]}.)+1.-uv.y*.995)/${meta.cells[1]}.);transformed=rt*position.x*2.*ib.w*ia.w+vec3(0.,position.y*ia.w,0.);`,
    vw: 'if(fl<uMid-14.||ia.w<=0.)wq=vec4(uCam.x,-900.,uCam.z,1.);else{wq.xyz+=ia.xyz;wq.y+=kwLift(ia.y,fl);}', fh: 'varying vec4 vIb;varying vec2 vQ;varying vec3 vRt;uniform float uMid;',
    fc: `{vec3 k=vIb.x<2.5?vec3(.42,.55,.14):vIb.x<4.5?vec3(.80,.78,.30):vec3(.33,.50,.22);diffuseColor.rgb*=mix(vec3(.78,.82,.72),vec3(1.2,1.12,.95),vIb.z)*k*1.55;if(vIb.y>.02){float s=smoothstep(.30,.75,texture2D(tNoise,vQ*vec2(1.3,2.6)+vIb.z).g+vQ.y*.18)*vIb.y*.75*step(.12,vQ.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.85,.92),s);}
     float d=distance(vWp.xz,uCam.xz),h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(smoothstep(uMid-12.,uMid-1.,d)<h)discard;}`, tr: .6, trC: '#9fb050' });
  const far = new THREE.Mesh(ig, im); far.frustumCulled = false; far.layers.enable(2); scene.add(far);
  let lx = 1e9, lz = 1e9, dirty = true; const near2 = (Q.near + 4) ** 2, mid2 = (Q.mid + 2) ** 2, sh2 = (Q.shR + 12) ** 2;
  function update(cam) {
    if (!dirty && Math.hypot(cam.x - lx, cam.z - lz) < 3) return; lx = cam.x; lz = cam.z; dirty = false;
    const c = [0, 1].map(() => meta.v.map(() => 0)), cs = meta.v.map(() => 0);
    for (const t of all) { if (!t.alive) continue; const dx = t.n.x - lx, dz = t.n.z - lz, d = dx * dx + dz * dz; if (d > mid2) continue; const l = d < near2 ? 0 : 1, k = c[l][t.v]; _m.compose(_v.set(t.n.x, t.n.y - .1, t.n.z), _q.setFromEuler(_e.set(0, t.n.ry, 0)), _s.setScalar(t.h));
      if (k < MAXN[l]) { const [L, Bk] = lod[l][t.v]; L.setMatrixAt(k, _m); Bk.setMatrixAt(k, _m); L.iv.setXY(k, t.f, rnd(t.n.id, 5, 5)); c[l][t.v]++; } if (d < sh2 && cs[t.v] < MAXN[1]) { for (const s of shadow[t.v]) s.setMatrixAt(cs[t.v], _m); cs[t.v]++; } }
    for (const l of [0, 1]) lod[l].forEach((set, v) => { for (const i of set) { i.count = c[l][v]; i.visible = i.count > 0; i.instanceMatrix.needsUpdate = true; if (i.iv) i.iv.needsUpdate = true; } }); shadow.forEach((set, v) => { for (const s of set) { s.count = cs[v]; s.visible = s.count > 0; s.instanceMatrix.needsUpdate = true; } });
  }
  const set = (id, alive) => { const t = byId.get(id); if (!t) return false; t.alive = alive; a1[t.i * 4 + 3] = alive ? t.h : 0; ia.needsUpdate = true; dirty = true; return true; };
  return { update, set, all };
}

// ---------- everything else you can gather ----------
function smallNodes(scene, nodes) {
  const CH = 100, chunks = new Map(), where = [], big = new Set(['rock', 'iron', 'coal', 'bush']);
  for (const n of nodes) { if (TREE[n.t]) continue; const vr = big.has(n.t) && n.t !== 'bush' ? n.id % 3 : 0, k = Math.floor(n.x / CH) + ',' + Math.floor(n.z / CH); let c = chunks.get(k); if (!c) chunks.set(k, c = { x: (Math.floor(n.x / CH) + .5) * CH, z: (Math.floor(n.z / CH) + .5) * CH, by: {}, near: new THREE.Group(), far: new THREE.Group() }); (c.by[n.t + '|' + vr] ||= []).push(n); }
  const mt = (n, a) => _m.compose(_v.set(n.x, n.y - (big.has(n.t) ? .12 : .02), n.z), _q.setFromEuler(_e.set(0, n.ry, 0)), a ? _s.setScalar(n.s) : _s.setScalar(0));
  for (const c of chunks.values()) { for (const k in c.by) { const [t, vr] = k.split('|'), L = c.by[k]; for (const [g, m, sh] of nodeParts(t, +vr)) { const im = new THREE.InstancedMesh(g, m, L.length); im.receiveShadow = true; im.castShadow = sh !== false; L.forEach((n, i) => { im.setMatrixAt(i, mt(n, true)); (where[n.id] ||= []).push([im, i, n]); if (g.attributes.iv) 0; }); im.computeBoundingSphere(); if (big.has(t) && L.some(n => n.y > 11.5)) im.boundingSphere.radius += 30; (big.has(t) ? c.far : c.near).add(im); if (big.has(t)) im.layers.enable(2); } } c.far.visible = c.near.visible = false; scene.add(c.near, c.far); }
  return { update(p) { for (const c of chunks.values()) { const d = Math.hypot(c.x - p.x, c.z - p.z); c.near.visible = d < 135; c.far.visible = d < 300; } }, set(id, a) { for (const [im, i, n] of where[id] || []) { im.setMatrixAt(i, mt(n, a)); im.instanceMatrix.needsUpdate = true; } } };
}

// ---------- the world object the game talks to ----------
export function createWorld(scene, renderer, camera) {
  renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const nodes = genNodes().filter(n => !n.off), pipe = new Pipeline(renderer), dead = new Set();
  renderer.debug.onShaderError = (gl, prog, vs, fs) => { console.error('Kinwild shader problem:', (gl.getProgramInfoLog(prog) || '').slice(0, 600), (gl.getShaderInfoLog(vs) || '').slice(0, 600), (gl.getShaderInfoLog(fs) || '').slice(0, 600)); api.failed = true; };
  // things without lighting (labels, markers, sparks) are drawn after the water and mist, on their own layer
  const add0 = scene.add.bind(scene), classify = o => { const m = o.material; if (m && !Array.isArray(m) && (o.isSprite || o.isPoints || o.isLine || (m.transparent && !m.userData.solid) || (m.isMeshBasicMaterial && !m.userData.solid && m.colorWrite))) o.layers.set(1); };
  scene.add = (...o) => { for (const q of o) q.traverse(classify); return add0(...o); };
  const sun = new THREE.DirectionalLight('#fff', 5); sun.castShadow = true; sun.shadow.mapSize.set(Q.shadow, Q.shadow); Object.assign(sun.shadow.camera, { left: -Q.shR, right: Q.shR, top: Q.shR, bottom: -Q.shR, near: 5, far: 420 }); sun.shadow.bias = -.0003; sun.shadow.normalBias = .06; sun.shadow.radius = 1.7; sun.layers.enable(2);
  const hemi = new THREE.HemisphereLight('#fff', '#554', .6); hemi.layers.enable(2); add0(sun, sun.target, hemi, pipe.bg); lights.init(add0);
  ground(scene); const TR = trees(scene, CITY.none ? nodes : [...nodes, ...MAP.trees.map(([x, y, s, z = 0], i) => { const [wx, wz] = toWorld(x, y); return { id: -1 - i, t: i % 3 ? 'birch' : 'oak', x: wx, z: wz, y: CITY.y + z + .72, s, ry: i * 1.9 }; })], dead), SN = smallNodes(scene, nodes); meadow(scene);
  // ---- cover map ----
  let structs = null, camps = null, occT = 0, occDirty = true; const px = OCC / SIZE, mp = x => (x + HALF) * px, blob = (x, z, r, a) => { const g = occX.createRadialGradient(mp(x), mp(z), 0, mp(x), mp(z), r * px); g.addColorStop(0, `rgba(255,0,0,${a})`); g.addColorStop(.55, `rgba(255,0,0,${a * .75})`); g.addColorStop(1, 'rgba(255,0,0,0)'); occX.fillStyle = g; occX.fillRect(mp(x) - r * px, mp(z) - r * px, r * px * 2, r * px * 2); };
  const base = document.createElement('canvas'); base.width = base.height = OCC; let baseDirty = true;
  function drawOcc() {
    if (baseDirty) { baseDirty = false; occX.globalCompositeOperation = 'source-over'; occX.fillStyle = '#000'; occX.fillRect(0, 0, OCC, OCC); for (const t of TR.all) if (t.alive) blob(t.n.x, t.n.z, t.h * (t.n.t === 'pine' ? .30 : .40), .62); base.getContext('2d').drawImage(occX.canvas, 0, 0); } else { occX.globalCompositeOperation = 'source-over'; occX.drawImage(base, 0, 0); }
    if (!CITY.none) { occX.globalCompositeOperation = 'lighter'; occX.fillStyle = '#0f0'; occX.beginPath(); occX.arc(mp(CITY.x), mp(CITY.z), 91 * px, 0, 7); occX.fill(); occX.strokeStyle = '#0a0'; occX.lineCap = 'round'; for (let i = 1; i < ROAD.length; i++) { const e = Math.min(1, (ROAD.length - i) / 14); occX.lineWidth = (4.6 - 1.2 * (1 - e)) * px; occX.strokeStyle = `rgb(0,${Math.round(230 * e)},0)`; occX.beginPath(); occX.moveTo(mp(ROAD[i - 1][0]), mp(ROAD[i - 1][1])); occX.lineTo(mp(ROAD[i][0]), mp(ROAD[i][1])); occX.stroke(); } }
    if (structs) { occX.globalCompositeOperation = 'lighter'; occX.fillStyle = '#0f0'; for (const c of camps?.values() || []) { const q = occX.createRadialGradient(mp(c.x), mp(c.z), 0, mp(c.x), mp(c.z), 10.5 * px); q.addColorStop(0, '#0f0'); q.addColorStop(.7, '#0f0'); q.addColorStop(1, '#000'); occX.fillStyle = q; occX.fillRect(mp(c.x) - 11 * px, mp(c.z) - 11 * px, 22 * px, 22 * px); } occX.fillStyle = '#0f0'; for (const s of structs.values()) { const d = STRUCTS[s.t]; if (d.kind === 'foundation') occX.fillRect(mp(s.x - 2.3), mp(s.z - 2.3), 4.6 * px, 4.6 * px); else if (s.t === 'farm_plot') occX.fillRect(mp(s.x - 1.5), mp(s.z - 1.5), 3 * px, 3 * px); else if (d.kind === 'place') { occX.beginPath(); occX.arc(mp(s.x), mp(s.z), ((d.r || .4) + .75) * px, 0, 7); occX.fill(); } } }
    occTex.needsUpdate = true;
  }
  // ---- drifting specks: pollen by day, fireflies at night, snow in the frost lands ----
  const MN = 420, mg = new THREE.BufferGeometry(); seed(4); B(mg, 'position', new Float32Array(MN * 3).map(() => R()), 3); const mu = { uT: U.uT, uCam: U.uCam, kind: V(v3(1, 0, 0)), px: V(600) };
  const motes = new THREE.Points(mg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false, uniforms: mu, vertexShader: `uniform float uT,px;uniform vec3 uCam,kind;varying vec4 vC;void main(){vec3 r=position;float s=fract(r.x*57.3+r.y*91.7);vec3 L=vec3(26.,9.,26.);vec3 v=mix(vec3(sin(uT*.3+s*20.)*.4+uT*.25,sin(uT*.5+s*9.)*.3,cos(uT*.27+s*30.)*.4),vec3(uT*.9+sin(uT+s*9.)*.4,-uT*1.3*(.7+s*.6),uT*.3),kind.z);vec3 p=(fract((r*L+v-uCam)/L)-.5)*L;vec3 w=uCam+p;float fl=pow(.5+.5*sin(uT*2.2+s*60.),6.);vC=kind.x*vec4(1.3,1.0,.55,0.)*.5*step(s,.45)+kind.y*vec4(1.5,2.5,.45,0.)*fl*step(s,.16)*step(abs(p.y+1.),2.4)+kind.z*vec4(.75,.8,.9,.8);vec4 m=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(px*mix(mix(.016,.05,kind.y),.04,kind.z)/-m.z,1.,14.);if(-m.z<.8)vC=vec4(0.);}`, fragmentShader: 'varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.2,d);gl_FragColor=vC*a;}' })); motes.frustumCulled = false; motes.layers.set(1); add0(motes);
  // ---- resolution follows the frame rate ----
  let scale = Q.scale, W = 0, H = 0, tAcc = 0, nAcc = 0, bad = 0, good = 0, frameN = 0; const st = { night: 0, ex: 1, reflect: false }, fg = { fog: 1, c: v3(1, 1, 1) }, sunDir = v3(), look = v3();
  const api = {
    nodes, hd: true, stats: { fps: 0, scale: 1 },
    setNode(id, alive) { if (alive) dead.delete(id); else dead.add(id); if (TR.set(id, alive)) { baseDirty = occDirty = true; } else SN.set(id, alive); },
    structs(m, cs) { structs = m; camps = cs || camps; occDirty = true; },
    resize(w, h) { W = w; H = h; pipe.size(w * scale, h * scale); },
    perf(dt) { // called once a frame: lowers the drawing resolution when the game runs slowly, raises it again when there is room
      tAcc += dt; nAcc++; if (tAcc < 1) return; const fps = nAcc / tAcc; api.stats.fps = Math.round(fps); tAcc = nAcc = 0; if (navigator.webdriver || document.hidden) return;
      if (fps < 48) { good = 0; if (++bad >= 2 && scale > .55) { bad = 0; scale = Math.max(.55, scale - (fps < 32 ? .15 : .08)); api.resize(W, H); } } else { bad = 0; if (fps > 57 && ++good >= 12 && scale < 1 && !api.capped) { good = 0; scale = Math.min(1, scale + .08); api.lastUp = performance.now(); api.resize(W, H); } }
      if (bad && api.lastUp && performance.now() - api.lastUp < 4000) api.capped = true; api.stats.scale = scale; api.slow = scale <= .55 && fps < 24 ? (api.slow || 0) + 1 : 0;
    },
    update(t, time, focus, cam) {
      const ang = (t - .25) * Math.PI * 2, s = Math.sin(ang), c = Math.cos(ang), M = mood(s), night = 1 - sm(-.16, .06, s), P = pipe.u; api.t = t;
      sunDir.set(c, s, .35).normalize(); const moon = s < -.04; const ld = look.copy(sunDir); if (moon) ld.negate(); if (ld.y < .10) { ld.y = .10; ld.normalize(); }
      const fade = Math.min(1, Math.abs(s + .04) / .05); sun.color.setRGB(M.sunL.x, M.sunL.y, M.sunL.z); sun.intensity = M.sunI * fade; if (moon && night > .3) sun.intensity = .75 * fade;
      const zn = zones2(focus.x, focus.z), th = zn[0].th, k = 1 - Math.exp(-.016 * .6), fgoal = { marsh: 2.6, dark: 2.4, forest: 1.8, frost: 1.3 }[th] || 1; fg.fog += (fgoal - fg.fog) * k; const fcg = { dark: [.60, .68, .66], forest: [.66, .76, .60], marsh: [.78, .88, .82] }[th] || [1, 1, 1]; fg.c.x += (fcg[0] - fg.c.x) * k; fg.c.y += (fcg[1] - fg.c.y) * k; fg.c.z += (fcg[2] - fg.c.z) * k;
      U.uT.value = time; U.uCam.value.copy(cam.position); cam.getWorldDirection(U.uFwd.value); U.uFwd.value.y = 0; U.uFwd.value.normalize(); U.uPl.value.copy(focus); U.uPl.value.y += 1.2; U.uSun.value.copy(ld); U.uNight.value = night;
      P.sun.value.copy(ld); P.sunC.value.copy(M.sunC).multiplyScalar(fade); P.amb.value.copy(M.amb); P.volC.value.copy(M.volC); P.moonD.value.copy(sunDir).negate(); P.stars.value = night; P.time.value = time; P.fogD.value = M.fog * fg.fog; P.fogC.value.copy(fg.c); P.vol.value = M.vol * (.7 + fg.fog * 1.1); P.waterY.value = Math.sin(time * .8) * .03; P.wNight.value = night;
      st.night = night; st.ex = M.ex; hemi.color.setRGB(M.skyC.x, M.skyC.y, M.skyC.z); hemi.groundColor.setRGB(M.gnd.x * 2, M.gnd.y * 2, M.gnd.z * 2); hemi.intensity = M.skyI;
      pipe.paintSky(ld, M, .016, time); scene.environment = pipe.envTex; scene.environmentIntensity = M.env;
      // the shadow box moves in whole texels so shadow edges do not crawl
      const f = _v.copy(focus).addScaledVector(U.uFwd.value, Q.shR * .55), tx = Q.shR * 2 / Q.shadow, L = sun.shadow.camera; sun.position.copy(f).addScaledVector(ld, 200); sun.target.position.copy(f); sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); L.position.copy(sun.position); L.lookAt(f); L.updateMatrixWorld(); const q = _s.copy(f).applyMatrix4(_m.copy(L.matrixWorld).invert()); const ox = q.x - Math.round(q.x / tx) * tx; const wl = f.clone().applyMatrix4(_m); const o0 = v3(0, 0, 0).applyMatrix4(_m), sx = o0.x - Math.round(o0.x / tx) * tx, sy = o0.y - Math.round(o0.y / tx) * tx; const mv = v3(sx, sy, 0).transformDirection(L.matrixWorld).multiplyScalar(Math.hypot(sx, sy)); sun.position.add(mv); sun.target.position.add(mv);
      TR.update(cam.position); if (frameN % 20 === 0) { SN.update(cam.position); if (structs) for (const q of structs.values()) if (q.g) q.g.visible = Math.hypot(q.x - cam.position.x, q.z - cam.position.z) < 240; } if (occDirty && time - occT > .4) { occT = time; occDirty = false; drawOcc(); }
      const mk = mu.kind.value, fr = frostAt(focus.x, focus.z); mk.x += ((1 - night) * (1 - fr) * .8 - mk.x) * .02; mk.y += (night * (1 - fr) - mk.y) * .02; mk.z += (fr - mk.z) * .02; mu.px.value = pipe.H / (2 * Math.tan(cam.fov * Math.PI / 360));
      lights.update(cam.position, time); frameN++; return 1 - night;
    },
    render(cam) { // is there water in view close enough to bother mirroring the land in it?
      if (frameN % 15 === 1) { st.reflect = false; const p = cam.position, y = Math.atan2(U.uFwd.value.x, U.uFwd.value.z); for (let a = -1; a <= 1 && !st.reflect; a += .33) for (const d of [4, 12, 25, 45, 70, 110, 160]) if (heightAt(p.x + Math.sin(y + a * .9) * d, p.z + Math.cos(y + a * .9) * d) < 0) { st.reflect = true; break; } }
      pipe.render(scene, cam, sun, st);
    },
    pipe, sun, TR,
  };
  return api;
}
