// Highspire in realistic graphics. The buildings come from Blender (tools/city); each kind is drawn once per level of detail, however
// many of them stand in the city. Twelve building materials share one texture array, so walls, roofs and gold need no extra draws.
import * as THREE from 'three';
import { MAP, CITY, NPCS, toWorld } from '/shared/city.js';
import { Q, V, v3, C, T, U, patch } from './core.js';
import { lights } from './things.js';
import { readKit, place } from '../citykit.js';
const LANT = NPCS.map(n => { const o = n[9] === 'auction' ? [0, 40.5, 4.2] : [n[3] * (Math.abs(n[3]) < 12 ? 1 : .95), n[4] - (Math.abs(n[3]) < 12 ? .6 : 0), 2.4], [x, z] = toWorld(o[0], o[1]); return v3(x, CITY.y + o[2], z); });        // a lantern over every counter
const M4 = new THREE.Matrix4(), S = 1024, LAY = 12, tick = () => new Promise(r => setTimeout(r));
async function textures() {
  const blob = async u => createImageBitmap(await (await fetch('/hd/' + u + '.webp')).blob()), [a, b] = await Promise.all([blob('city'), blob('city_n')]);
  const col = new Uint8Array(S * S * 4 * LAY), nor = new Uint8Array(S * S * 2 * LAY), c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i < LAY; i++) { x.drawImage(a, 0, i * S, S, S, 0, 0, S, S); const p = x.getImageData(0, 0, S, S).data; x.drawImage(b, 0, i * S, S, S, 0, 0, S, S); const q = x.getImageData(0, 0, S, S).data;
    for (let j = 0; j < S; j++) for (let k = 0; k < S; k++) { const s = ((S - 1 - j) * S + k) * 4, d = (i * S * S + j * S + k); col[d * 4] = p[s]; col[d * 4 + 1] = p[s + 1]; col[d * 4 + 2] = p[s + 2]; col[d * 4 + 3] = q[s + 2]; nor[d * 2] = q[s]; nor[d * 2 + 1] = q[s + 1]; } await tick(); }      // a slice at a time, so the game never freezes
  a.close(); b.close(); const mk = (d, f, srgb) => { const t = new THREE.DataArrayTexture(d, S, S, LAY); t.format = f; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return [mk(col, THREE.RGBAFormat, true), mk(nor, THREE.RGFormat, false)];
}
const FH = `varying vec2 vQ;varying vec3 vCt;varying vec2 vAo;flat varying float vL;precision highp sampler2DArray;uniform sampler2DArray tCC,tCN;uniform float uCy;uniform vec3 uLan[8];float cR,cM;vec3 warm(vec3 b){float s=0.;for(int i=0;i<8;i++){vec3 d=vWp-uLan[i];s+=exp(-dot(d,d)*.085);}return b*vec3(1.,.52,.20)*min(s,1.2)*1.9*uNight;}vec2 cN;vec3 cE;
 float ch(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}`;
const SURF = `vec4 k=texture(tCC,vec3(q,float(L)));cN=texture(tCN,vec3(q,float(L))).rg*2.-1.;vec3 b=k.rgb;if(L==7||L==11||L==8){b=mix(b,textureLod(tCC,vec3(q,float(L)),9.).rgb,L==11?.7:L==7?.55:.4);cN*=L==11?.4:.8;}cR=k.a;cM=(L==8||L==11)?1.:0.;cE=vec3(0.);
 vec3 z1=texture2D(tNoise,vWp.xz*.013+vWp.y*.019).rgb,z2=texture2D(tNoise,vWp.xz*.11+vec2(vWp.y*.13,vWp.y*.05)).rgb;`;
const NORM = `{vec3 p0=dFdx(-vViewPosition),p1=dFdy(-vViewPosition);vec2 s0=dFdx(cQ),s1=dFdy(cQ);vec3 n0=normal,a=cross(p1,n0),c=cross(n0,p0);vec3 tt=a*s0.x+c*s1.x,bb=a*s0.y+c*s1.y;float dt=max(dot(tt,tt),dot(bb,bb)),sc=dt==0.?0.:inversesqrt(dt);float fd=1./(1.+length(vViewPosition)*.006);vec2 m=cN*1.15*fd;normal=normalize(tt*sc*m.x+bb*sc*m.y+n0*sqrt(max(.05,1.-dot(m,m))));}`;
function material(tc, tn) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); m.defaultAttributeValues = {};
  return patch(m, { key: 'city', lift: 'inst', u: { tCC: V(tc), tCN: V(tn), uCy: V(CITY.y), uLan: V(LANT) }, vh: 'attribute vec2 cUv;attribute vec4 aL,aC,iT;varying vec2 vQ;varying vec3 vCt;varying vec2 vAo;flat varying float vL;',
    vb: 'vQ=cUv*.001;vL=floor(aL.x+.5);vAo=vec2(aL.y/252.,iT.w);vCt=aC.rgb/110.;if(vL==2.||vL==3.)vCt*=iT.rgb;', fh: FH + 'vec2 cQ;',
    fc: `{int L=int(vL+.5);vec2 q=vQ;cQ=q;${SURF}
     b*=vCt*(.76+.46*z1.r);float hg=vWp.y-uCy,ao=mix(.30,1.,pow(clamp(vAo.x,0.,1.),.62));
     if(L<=1||L==3||L==7)b=mix(b,b*vec3(.50,.45,.36),smoothstep(1.5,-.2,hg+z2.r*1.4)*.75);
     if(L<=1){float ms=smoothstep(.56,.74,z1.g*.5+z2.g*.6)*smoothstep(9.,0.,hg);b=mix(b,vec3(.085,.11,.03)*(.6+z2.b),ms*.5);}
     if(L==2){float ms=smoothstep(.60,.80,z1.b*.55+z2.g*.55);b=mix(b,vec3(.10,.12,.05)*(.6+z2.r),ms*.55);}
     if(L==9){float mx=max(vCt.r,max(vCt.g,vCt.b));b=k.rgb*.30;if(mx>1.15){cE=k.rgb*(vCt/mx)*(vCt/mx)*(vCt.r>vCt.b?mix(1.4,7.,uNight):mix(1.1,4.5,uNight));if(vCt.b>=vCt.r)cE*=vec3(.45,.95,1.6);}
      else{float h=ch(floor(vWp*.42+.5)+vAo.y);cE=k.rgb*vec3(1.,.50,.17)*3.4*uNight*step(.42,h)*(.55+.6*fract(h*7.3))*step(.1,mx);}}
     if(L==8)b*=1.05;b*=ao;if(L!=9)cE+=warm(b);diffuseColor.rgb=b;}`,
    rough: 'roughnessFactor=clamp(cR,.05,1.);', metal: 'metalnessFactor=cM;', norm: NORM, emi: 'totalEmissiveRadiance+=cE;' });
}
// ---------- streets and squares: which stones lie where is decided per pixel, in city coordinates ----------
function paving(tc, tn) {
  const g = new THREE.CircleGeometry(85.6, 72); g.rotateX(-Math.PI / 2); const strip = new THREE.PlaneGeometry(1, 1, 1, 24).rotateX(-Math.PI / 2), m = new THREE.MeshStandardMaterial({ roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  patch(m, { key: 'pave', u: { tCC: V(tc), tCN: V(tn), uCy: V(CITY.y), uLan: V(LANT), cO: V(new THREE.Vector4(CITY.x, CITY.z, Math.cos(CITY.rot), Math.sin(CITY.rot))) }, fh: FH.replace('varying vec2 vQ;varying vec3 vCt;varying vec2 vAo;flat varying float vL;', '') + 'uniform vec4 cO;vec2 cQ;',
    fc: `{vec2 a=vWp.xz-cO.xy,p=vec2(a.x*cO.z-a.y*cO.w,-a.x*cO.w-a.y*cO.z);float r=length(p);vec3 e3=texture2D(tNoise,vWp.xz*.23).rgb;
     float s1=length(p-vec2(0.,-52.))-17.5,s2=length(p-vec2(59.,0.))-13.,s3=length(p-vec2(-59.5,0.))-13.5,s4=max(abs(p.x)-21.,abs(p.y-34.4)-2.8),s5=r-34.,s=min(min(min(s1,s2),min(s3,s4)),s5);
     float av=min(max(abs(p.x)-4.6,p.y+28.),max(abs(p.y)-4.6,-abs(p.x)+28.));float sq=min(s,av);int L=sq<0.?6:5;vec2 q=L==6?p/3.8:p/2.6;
     if(L==5){float an=atan(p.y,p.x);}float bd=abs(sq);bool rim=bd<.28;if(rim){L=0;q=p/2.2;}cQ=q;${SURF}
     if(r>86.){float ed=max(0.,r-98.)*.075+max(0.,min(abs(p.x),abs(p.y))-4.4)*.6;vec2 cell=floor(p*vec2(1.6,2.1));float jj=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);if(ed+(jj-.5)*.55+(e3.r-.5)*.3>.42)discard;}
     b*=(.74+.5*z1.r)*(rim?1.05:1.);b=mix(b,b*vec3(.62,.55,.45),smoothstep(.45,.75,z2.g*.6+z1.b*.45)*.55);float wet=smoothstep(.62,.72,z1.g*.7+z2.b*.3)*.0;
     float wear=smoothstep(3.4,.4,min(abs(p.x),abs(p.y)));b*=1.+.10*wear;cR=clamp(cR-.10*wear,.2,1.);diffuseColor.rgb=b*(1.-.35*kwOcc(vWp.xz).r);cE=warm(b);}`,
    rough: 'roughnessFactor=cR;', norm: NORM, emi: 'totalEmissiveRadiance+=cE;' });
  const a = new THREE.Mesh(g, m); a.position.set(CITY.x, CITY.y + .035, CITY.z); a.receiveShadow = true; const out = [a];
  for (const [x, y, r, w] of [[0, -97, 0, 15], [97, 0, Math.PI / 2, 15], [-97, 0, Math.PI / 2, 15]]) { const q = new THREE.Mesh(strip, m), [wx, wz] = toWorld(x, y); q.scale.set(w, 1, 25); q.position.set(wx, CITY.y + .035, wz); q.rotation.y = CITY.rot + r; q.receiveShadow = true; out.push(q); }
  for (const q of out) q.layers.enable(2); return out;
}
// ---------- magic ----------
const GLOWN = 'float gh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}';
function magic(scene, kit) {
  const fx = MAP.fx, set = (kind, geo, mat) => { const l = fx.filter(f => f[0] === kind), im = new THREE.InstancedMesh(geo, mat, l.length), a = new Float32Array(l.length * 4); l.forEach((f, i) => { const [x, z] = toWorld(f[1], f[2]); M4.makeScale(f[4], f[4], f[4]).setPosition(x, CITY.y + f[3], z); im.setMatrixAt(i, M4); a.set([f[5], f[6], i, f[4]], i * 4); }); geo.setAttribute('iF', new THREE.InstancedBufferAttribute(a, 4)); im.frustumCulled = false; im.layers.enable(2); scene.add(im); return im; };
  const cm = new THREE.MeshStandardMaterial({ roughness: .08, metalness: 0, color: '#6fc4ff', flatShading: true }); cm.userData.solid = true;
  patch(cm, { key: 'crystal', vh: 'attribute vec4 iF;varying vec3 vO;varying float vS;', vn: 'float sA=uT*iF.x+iF.z*1.7,sC=cos(sA),sS=sin(sA);mat3 sM=mat3(sC,0.,-sS,0.,1.,0.,sS,0.,sC);objectNormal=sM*objectNormal;', vb: 'vO=position;vS=iF.w;transformed=sM*transformed;transformed.y+=sin(uT*.8+iF.z*2.1)*.045;',
    fh: 'varying vec3 vO;varying float vS;', fc: 'diffuseColor.rgb=mix(vec3(.10,.38,.80),vec3(.45,.30,.95),smoothstep(.2,.9,vO.y));', emi: `{vec3 vv=normalize(vViewPosition);float fr=pow(1.-abs(dot(normal,vv)),2.);float n=texture2D(tNoise,vO.xy*.7+vec2(vO.z,uT*.05)).r;vec3 c=mix(vec3(.10,.55,1.35),vec3(.62,.38,1.6),smoothstep(.1,.95,vO.y));totalEmissiveRadiance+=c*(.35+1.5*n*n+1.3*fr)*mix(.9,2.4,uNight)*(.86+.14*sin(uT*1.6+vS*3.));}` });
  set('c', kit.crystal[0].geo, cm);
  const rm = new THREE.MeshStandardMaterial({ roughness: .3, metalness: 1, color: '#e8bd62' }); rm.userData.solid = true;
  patch(rm, { key: 'ring', vh: 'attribute vec4 iF;varying vec3 vO;', vn: 'float sA=uT*iF.x,sC=cos(sA),sS=sin(sA),tC=cos(iF.y),tS=sin(iF.y);mat3 sM=mat3(tC,tS,0.,-tS,tC,0.,0.,0.,1.)*mat3(sC,0.,-sS,0.,1.,0.,sS,0.,sC);objectNormal=sM*objectNormal;', vb: 'vO=position;transformed=sM*transformed;transformed.y+=sin(uT*.5+iF.z)*.03;',
    fh: 'varying vec3 vO;' + GLOWN, emi: `{float a=atan(vO.z,vO.x)*15.2789,r=length(vO.xz);vec2 c=vec2(floor(a*2.),floor(vO.y*90.));float ru=step(.42,gh(c))*step(abs(vO.y),.026)*step(.14,fract(a*2.))*step(.25,gh(vec2(floor(a),3.)));totalEmissiveRadiance+=vec3(.20,.75,1.7)*ru*(1.2+.9*sin(uT*2.+a*.4))*mix(1.4,3.2,uNight);}` });
  set('r', kit.ring[0].geo, rm);
  // soft halos round every crystal, pools of light under the lamps, and a beam into the night sky: all additive
  const hal = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(2, 2); hal.index = pl.index; for (const k in pl.attributes) hal.setAttribute(k, pl.attributes[k]); const H = []; for (const f of fx) if (f[0] === 'c') { const [x, z] = toWorld(f[1], f[2]); if (f[6]) continue; H.push(x, CITY.y + f[3] + f[4] * .5, z, f[4] > 1.3 ? f[4] * 1.9 : f[4] * 2.6); if (f[4] < .6) H.push(x, CITY.y + f[3] - 3.54, z, -4.6); }
  hal.setAttribute('h', new THREE.InstancedBufferAttribute(new Float32Array(H), 4)); hal.instanceCount = H.length / 4;
  const hm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { n: U.uNight, t: U.uT }, vertexShader: 'attribute vec4 h;varying vec2 u;varying float k,d;void main(){u=uv*2.-1.;k=h.w;vec4 p=viewMatrix*vec4(h.xyz,1.);d=-p.z;if(h.w>0.){p.xy+=position.xy*h.w*(1.+d*.0016);p.z+=h.w*.35;}else p=viewMatrix*vec4(h.xyz+vec3(position.x,.09,position.y)*-h.w,1.);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform float n,t;varying vec2 u;varying float k,d;void main(){float r=length(u);if(r>1.)discard;float g=k>0.?(exp(-r*r*5.)*.5+exp(-r*r*40.)*.35)*mix(.22,.75,n):pow(1.-r,2.2)*.40*n*smoothstep(170.,90.,d);gl_FragColor=vec4((k>0.?vec3(.28,.62,1.25):vec3(.42,.66,1.))*g*smoothstep(1.,.6,r),1.);}' });
  const hq = new THREE.Mesh(hal, hm); hq.frustumCulled = false; scene.add(hq);
  const [bx, bz] = toWorld(0, 0), beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, .5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { n: U.uNight, t: U.uT, tN: U.tNoise }, vertexShader: 'varying vec3 o,nn,v;void main(){o=position;nn=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float n,t;uniform sampler2D tN;varying vec3 o,nn,v;void main(){float f=pow(abs(dot(nn,v)),3.2),s=texture2D(tN,vec2(atan(o.z,o.x)*.35+t*.02,o.y*1.5-t*.06)).r;gl_FragColor=vec4(mix(vec3(.25,.62,1.3),vec3(.6,.4,1.4),o.y)*f*pow(1.-o.y,1.8)*(.35+s)*mix(.03,.34,n),1.);}' })); beam.scale.set(2.6, 240, 2.6); beam.position.set(bx, CITY.y + 86, bz); beam.frustumCulled = false; scene.add(beam);
  // fountains: water in the bowls and a fall of drops
  const wm = new THREE.MeshStandardMaterial({ color: '#16414a', roughness: .06 }); wm.userData.solid = true; patch(wm, { key: 'pool', norm: '{vec2 p=vWp.xz;vec3 a=texture2D(tNoise,p*.5+vec2(uT*.05,uT*.03)).rgb,b=texture2D(tNoise,p*1.7-vec2(uT*.09,uT*.05)).rgb;normal=normalize((viewMatrix*vec4(normalize(vec3((a.r-.5)*.35+(b.g-.5)*.22,1.,(a.g-.5)*.35+(b.r-.5)*.22)),0.)).xyz);}' });
  const dn = 260, dg = new THREE.BufferGeometry(), da = new Float32Array(dn * 3).map(() => Math.random()); dg.setAttribute('position', new THREE.BufferAttribute(da, 3)); const dm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: U.uT, n: U.uNight }, vertexShader: 'uniform float t;varying float k;void main(){vec3 r=position;float a=floor(r.x*16.)/16.*6.2832+(fract(r.x*37.)-.5)*.10,f=fract(t*.75+r.y),hi=step(.5,r.z);float R0=mix(1.18,2.2,1.-hi),y0=mix(2.62,3.88,hi),dr=mix(1.6,1.25,hi);float y=y0-f*f*dr;vec3 p=vec3(cos(a)*(R0+f*.42),y,sin(a)*(R0+f*.42));k=(1.-f*.5)*smoothstep(0.,.08,f);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(38./-m.z,1.,7.);if(-m.z>75.)gl_Position=vec4(2.);}', fragmentShader: 'uniform float n;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.55,.75,.95)*smoothstep(1.,.2,d)*k*mix(.40,.16,n),1.);}' });
  for (const p of MAP.pl) if (p[0] === 'fountain') { const [x, z] = toWorld(p[1], p[2]); for (const [r, y] of [[3.78, .98], [1.98, 2.57], [.98, 3.84]]) { const w = new THREE.Mesh(new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), wm); w.position.set(x, CITY.y + y, z); w.receiveShadow = true; scene.add(w); } const d = new THREE.Points(dg, dm); d.position.set(x, CITY.y, z); d.frustumCulled = false; scene.add(d); }
}
export async function makeCity(scene) {
  if (CITY.none) return null; const [kit, [tc, tn]] = await Promise.all([readKit('/hd/city.bin.gz'), textures()]); await tick();
  const mat = material(tc, tn), groups = [], TINTS = [[1, 1, 1], [1.04, .97, .88], [.93, .98, 1.05], [1.02, 1, .9], [.92, .95, 1.0]];
  const by = {}; for (const p of MAP.pl) (by[p[0]] ||= []).push(p);
  for (const k in by) { const L = by[k].map((p, i) => ({ m: place(p), tint: [...TINTS[p[6] || 0], (p[1] * 7.13 + p[2] * 3.7) % 50], ...(() => { const [x, z] = toWorld(p[1], p[2]); return { x, z }; })() })), R = kit[k][0].R, small = R < 5, meshes = kit[k].map((g, d) => { const im = new THREE.InstancedMesh(g.geo, mat, L.length); im.it = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 4), 4); g.geo.setAttribute('iT', im.it); im.count = 0; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.layers.enable(2); scene.add(im); return im; });
    groups.push({ L, R, H: kit[k][0].H, small, near: small ? (Q.name === 'ultra' ? 48 : 34) : (Q.name === 'ultra' ? 100 : 68) + R * .5, far: small ? 150 : 1e9, meshes }); }
  for (const m of paving(tc, tn)) scene.add(m); magic(scene, kit);
  for (const f of MAP.fx) if (f[0] === 'c' && f[4] < .6) { const [x, z] = toWorld(f[1], f[2]), e = lights.mk('#9fccff', 20, 0, { night: 1 }); e.position.set(x, CITY.y + f[3] + .25, z); scene.add(e); }
  for (const p of LANT) { const e = lights.mk('#ffb566', 13, 0, { night: 1, first: 1 }); e.position.copy(p); scene.add(e); }
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere(), stat = {};
  return { stat, groups,
    update(cam) {      // choose the detailed or the light version of everything, and skip what is out of view
      cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const p = cam.position; let tri = 0;
      for (const g of groups) { const n = [0, 0]; for (const o of g.L) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d > g.far) continue; if (d > Q.shR + 14 + g.R + g.H * .6) { sp.center.set(o.x, CITY.y + g.H / 2, o.z); sp.radius = Math.hypot(g.R, g.H / 2) + 1; if (!fr.intersectsSphere(sp)) continue; } const l = d - g.R * .5 < g.near ? 0 : 1, im = g.meshes[l]; im.setMatrixAt(n[l], o.m); im.it.setXYZW(n[l], ...o.tint); n[l]++; }
        g.meshes.forEach((im, l) => { im.visible = n[l] > 0; im.count = n[l]; if (n[l]) { im.instanceMatrix.needsUpdate = true; im.it.needsUpdate = true; tri += n[l] * im.geometry.index.count / 3; } }); }
      stat.tri = tri;
    } };
}
