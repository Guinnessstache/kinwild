// Realistic graphics: loading, shared uniforms and the material patches everything uses.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { heightAt, moistAt, zones2, THEMES, N, SIZE, HALF, STEP, CITY } from '/shared/terrain.js';

export const Q = (localStorage.kwGfx === 'ultra')
  ? { name: 'ultra', scale: 1, shadow: 4096, shR: 70, near: 48, mid: 130, grass: 1, vol: 14, msaa: 4, refl: .5, lights: 4 }
  : { name: 'hd', scale: 1, shadow: 2048, shR: 48, near: 30, mid: 95, grass: .55, vol: 8, msaa: 4, refl: .35, lights: 3 };
export const V = v => ({ value: v });
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = c => new THREE.Color(c);
export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- loading ----------
const BASE = '/hd/', TL = new THREE.TextureLoader(), GL = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); let total = 0, got = 0; const jobs = [];
const bar = () => { const e = document.getElementById('loading'); if (e) e.firstElementChild.style.width = Math.round(100 * got / Math.max(1, total)) + '%'; };
const job = p => { total++; jobs.push(p); p.then(() => { got++; bar(); }); return p; };
export const T = {}, A = {};
function tex(k, srgb, rep = true) { job(new Promise((ok, no) => { T[k] = TL.load(BASE + k + (k === 'noise' ? '.png' : '.webp'), ok, undefined, no); })); const t = T[k]; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
async function gz(u) { const r = await fetch(BASE + u); if (!r.ok) throw new Error(u); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))); }
for (const k of ['grass', 'dirt', 'rockc', 'gravel', 'leaf_oak', 'leaf_ash', 'leaf_aspen', 'leaf_pine', 'bark_oak', 'bark_aspen', 'bark_pine', 'rock1_c', 'wood', 'straw', 'stone']) tex(k, true);
for (const k of ['noise', 'rockn', 'graveln', 'watern', 'bark_oak_n', 'bark_aspen_n', 'bark_pine_n', 'rock1_n', 'wood_n', 'straw_n', 'stone_n', 'cloth_n']) tex(k, false);
tex('trees_atlas', true, false);
tex('orc', true, false); tex('orc_n', false, false); tex('orc_m', false, false); for (const k of ['orc', 'orc_n', 'orc_m']) T[k].flipY = false;
tex('shield', true, false); tex('shield_n', false, false); tex('shield_m', false, false); job(gz('shield.bin.gz').then(r => r.arrayBuffer()).then(b => A.shieldBin = b));       // modelled and baked in Blender
tex('hero', true, false); tex('hero_n', false, false); tex('hero_m', false, false); job(gz('hero.bin.gz').then(r => r.arrayBuffer()).then(b => A.heroBin = b));
for (const k of ['hero', 'hero_n', 'hero_m']) T[k].flipY = true;
const image = k => job(new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = BASE + k + '.webp'; }));
job(gz('trees.bin.gz').then(r => r.arrayBuffer()).then(b => A.treeBin = b)); job(fetch(BASE + 'trees.json').then(r => r.json()).then(j => A.trees = j));
job(gz('props.json.gz').then(r => r.json()).then(j => A.props = j)); job(gz('beasts.json.gz').then(r => r.json()).then(j => A.beasts = j));
A.clips = {}; A.glb = {};
for (const k of ['human', 'fox', 'horse', 'orc']) job(GL.loadAsync(BASE + 'anim/' + k + '.glb').then(g => { g.scene.traverse(o => { if (o.isMesh) for (const n of ['position', 'normal', 'uv']) { const a = o.geometry.attributes[n]; if (!a) continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); o.geometry.setAttribute(n, new THREE.BufferAttribute(f, a.itemSize)); } }); A.glb[k] = g; }));
for (const k of ['h_idle', 'h_walk', 'h_run', 'h_sneak', 'h_swim', 'h_chop', 'h_mine', 'h_sword', 'h_spear', 'h_bow', 'h_cast', 'h_hammer', 'h_pick', 'h_punch', 'f_idle', 'f_walk', 'f_run', 'd_idle', 'd_walk', 'd_run']) job(GL.loadAsync(BASE + 'anim/' + k + '.glb').then(g => { const c = g.animations[0]; c.name = k; A.clips[k] = c; }));
// wood, stone, straw and cloth share one texture array, so a whole building piece is a single draw
const ARR = ['wood', 'stone', 'straw', 'cloth'], S = 512;
const px = i => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0, S, S); return x.getImageData(0, 0, S, S).data; };
job(Promise.all([...ARR.map(k => k === 'cloth' ? null : image(k)), ...ARR.map(k => image(k + '_n'))]).then(im => {
  for (const [key, off, srgb] of [['arrC', 0, true], ['arrN', 4, false]]) {
    const d = new Uint8Array(S * S * 4 * 4); for (let i = 0; i < 4; i++) { if (im[off + i]) d.set(px(im[off + i]), i * S * S * 4); else d.fill(255, i * S * S * 4, (i + 1) * S * S * 4); }
    const t = new THREE.DataArrayTexture(d, S, S, 4); t.format = THREE.RGBAFormat; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; T[key] = t;
  }
}));
bar(); await Promise.all(jobs);

// ---------- maps of the land, read by the shaders ----------
const hd = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hd[j * N + i] = heightAt(-HALF + i * STEP, -HALF + j * STEP);
export const hTex = new THREE.DataTexture(hd, N, N, THREE.RedFormat, THREE.FloatType); hTex.needsUpdate = true;
const NAT = { meadow: '#7f9440', forest: '#5d7634', marsh: '#6f8344', autumn: '#a88a43', highland: '#8a9256', frost: '#8f9a86', dark: '#4b5638' }, NC = {}; for (const k in NAT) NC[k] = C(NAT[k]);
export const tint = new Float32Array(N * N * 3), frost = new Float32Array(N * N), forest = new Float32Array(N * N), slope = new Float32Array(N * N);
{ const t = C('#000'), md = new Uint8Array(N * N * 4), me = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = -HALF + i * STEP, z = -HALF + j * STEP, h = hd[k];
    if (h > -1) { const [a, b, g] = zones2(x, z), w = .5 - .5 * Math.min(1, g / 40); t.copy(NC[a.th]).lerp(NC[b.th], w); frost[k] = (a.th === 'frost' ? 1 - w : 0) + (b.th === 'frost' ? w : 0); forest[k] = sm(-.04, .12, moistAt(x, z) - THEMES[a.th].moist); }
    tint.set([t.r, t.g, t.b], k * 3); const l = i ? k - 1 : k, r = i < N - 1 ? k + 1 : k, u = j ? k - N : k, d = j < N - 1 ? k + N : k; slope[k] = Math.hypot(hd[r] - hd[l], hd[d] - hd[u]) / (2 * STEP);
    md.set([Math.sqrt(t.r) * 255, Math.sqrt(t.g) * 255, Math.sqrt(t.b) * 255, frost[k] * 255], k * 4); me.set([forest[k] * 255, Math.min(1, slope[k]) * 255, 0, 255], k * 4); }
  const mk = d => { const x = new THREE.DataTexture(d, N, N); x.minFilter = x.magFilter = THREE.LinearFilter; x.needsUpdate = true; return x; }; T.mapA = mk(md); T.mapB = mk(me); }
// r = tree cover, g = cleared ground (floors, farms, camp fires). Redrawn when trees fall or things get built.
export const OCC = 2048, occC = document.createElement('canvas'); occC.width = occC.height = OCC; export const occX = occC.getContext('2d'); export const occTex = new THREE.CanvasTexture(occC); occTex.flipY = false; occTex.colorSpace = THREE.NoColorSpace; occTex.generateMipmaps = false; occTex.minFilter = THREE.LinearFilter;

export const U = { tNoise: V(T.noise), tH: V(hTex), tMapA: V(T.mapA), tMapB: V(T.mapB), tOcc: V(occTex), uCam: V(v3()), uFwd: V(v3(0, 0, 1)), uPl: V(v3()), uSun: V(v3(0, 1, 0)), uT: V(0), uShF: V(Q.shR), uAmbOcc: V(1), uNight: V(0), uCity: V(v3(CITY.x, CITY.z, CITY.none ? -1 : 85.2)), uMid: V(Q.mid), uWind: V(1), tArrC: V(T.arrC), tArrN: V(T.arrN) };

export const GLSL_V = `
varying vec3 vWp;uniform vec3 uCam,uFwd,uPl;uniform float uT,uWind;uniform sampler2D tNoise;
float kwLift(float h,float d){return smoothstep(12.,24.,h)*(h-11.)*1.25*smoothstep(110.,340.,d);}`;
export const GLSL_F = `
varying vec3 vWp;uniform vec3 uCam,uPl,uSun;uniform float uT,uShF,uNight,uWind;uniform sampler2D tNoise,tOcc,tH;
vec2 kwOcc(vec2 p){return texture2D(tOcc,p/${SIZE}.+.5).rg;}
float kwSun(){ // cloud shadows everywhere, soft tree shadows beyond the reach of the real shadow map
 float cl=smoothstep(.30,.62,texture2D(tNoise,(vWp.xz+uSun.xz*(120.-vWp.y))*.0017+vec2(uT*.0011,0.)).r);
 float d=distance(vWp,uCam),far=smoothstep(uShF*.72,uShF*.98,d);vec2 o=uSun.xz/max(uSun.y,.18)*3.;
 float t=1.-.72*smoothstep(.25,.9,kwOcc(vWp.xz+o).r);return mix(.42,1.,cl)*mix(1.,t,far*step(vWp.y,30.));}
float kwAmb(){float c=kwOcc(vWp.xz).r;return mix(1.,.40+.60*smoothstep(0.,14.,vWp.y-texture2D(tH,vWp.xz/${SIZE}.+.5).r*1.),c);}`;
const LB = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=kwSun();');
const LM = THREE.ShaderChunk.lights_fragment_maps + '\n{float ka=kwAmb();irradiance*=ka;\n#if defined(USE_ENVMAP)\n iblIrradiance*=ka;radiance*=ka;\n#endif\n}';
const FOL = `#include <lights_physical_pars_fragment>
 uniform vec3 trC;uniform float trA;
 void RE_Direct_F(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial mt,inout ReflectedLight rl){
  RE_Direct_Physical(dl,gp,gn,gv,gc,mt,rl);float b=saturate(-dot(gn,dl.direction)*.6+.4),f=pow(saturate(dot(-dl.direction,gv)),3.);rl.directDiffuse+=dl.color*mt.diffuseColor*trC*trA*(b*.32+f*.62);}
 #undef RE_Direct
 #define RE_Direct RE_Direct_F`;
let _id = 0;
// o: vh/vb = extra vertex code (after world position known: ob = object space position), fh/fc = fragment, lift, tr/trC = light through leaves, rough, norm
export function patch(m, o = {}) {
  const id = 'kw' + (o.key || ++_id); m.customProgramCacheKey = () => id;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.u || {}); if (o.tr) Object.assign(s.uniforms, { trA: V(o.tr), trC: V(C(o.trC || '#fff')) });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_V + (o.vh || ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (o.vn || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vb || ''))
      .replace('#include <project_vertex>', `
        vec4 wq=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        wq=instanceMatrix*wq;
        #endif
        wq=modelMatrix*wq;${o.lift ? `{vec3 bo=(modelMatrix*${o.lift === 'inst' ? 'instanceMatrix*' : ''}vec4(0.,0.,0.,1.)).xyz;wq.y+=kwLift(bo.y,distance(bo.xz,uCam.xz));}` : ''}${o.vw || ''}
        vWp=wq.xyz;vec4 mvPosition=viewMatrix*wq;gl_Position=projectionMatrix*mvPosition;`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition=wq;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL_F + (o.fh || ''))
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + (o.f0 || '')).replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.fc || ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (o.rough || '')).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (o.metal || ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.norm || '')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (o.emi || ''))
      .replace('#include <lights_fragment_begin>', LB).replace('#include <lights_fragment_maps>', LM);
    if (o.tr) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', FOL);
  };
  return m;
}
// the same vertex movement for the shadow pass
export function depthOf(m, o) { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: m.alphaTest, side: m.side }); d.customProgramCacheKey = () => 'kwd' + (o.key || ''); d.onBeforeCompile = s => { Object.assign(s.uniforms, U, o.u || {}); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL_V + (o.vh || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vb || '')); }; return d; }
export const FADE = ` // leaves between you and the camera melt away
 {vec3 a=uPl-uCam;float L=length(a);vec3 d=a/max(L,.01);float t=clamp(dot(vWp-uCam,d),0.,max(0.,L-.6));float q=distance(vWp,uCam+d*t);float k=min(smoothstep(.5,1.7,q),smoothstep(.6,2.2,distance(vWp,uCam)));if(k<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;}`;
