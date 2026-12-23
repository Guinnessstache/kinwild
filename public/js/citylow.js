// Highspire for the Classic and Fast graphics: the light version of every building in plain colours.
import * as THREE from 'three';
import { MAP, CITY, toWorld } from '/shared/city.js';
import { readKit, place } from './citykit.js';
const COL = ['#c9bda3', '#8f8778', '#4f6fa8', '#e6d9bd', '#6b4a2e', '#8d877c', '#c2b69c', '#efeadf', '#e2b23f', '#8fb4cc', '#ffffff', '#4a4b52'].map(c => new THREE.Color(c));
export async function makeCity(scene) {
  if (CITY.none) return null; const kit = await readKit('/hd/city_lo.bin.gz'), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true, side: THREE.DoubleSide }), by = {}; for (const p of MAP.pl) (by[p[0]] ||= []).push(p);
  const paint = g => { const L = g.attributes.aL, C = g.attributes.aC, c = new Float32Array(L.count * 3); for (let i = 0; i < L.count; i++) { const q = COL[L.getX(i)], a = .55 + .45 * L.getY(i) / 252; c[i * 3] = Math.min(1, q.r * C.getX(i) / 110 * a); c[i * 3 + 1] = Math.min(1, q.g * C.getY(i) / 110 * a); c[i * 3 + 2] = Math.min(1, q.b * C.getZ(i) / 110 * a); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); for (const k of ['aL', 'aC', 'cUv']) g.deleteAttribute(k); return g; };
  for (const k in by) { const im = new THREE.InstancedMesh(paint(kit[k][0].geo), mat, by[k].length); by[k].forEach((p, i) => im.setMatrixAt(i, place(p))); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); scene.add(im); }
  const pave = new THREE.Mesh(new THREE.CircleGeometry(86, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a39a88', roughness: 1 })); pave.position.set(CITY.x, CITY.y + .06, CITY.z); pave.receiveShadow = true; scene.add(pave);
  for (const [x, y, r] of [[0, -52, 17.5], [59, 0, 13], [-59.5, 0, 13.5], [0, 0, 34]]) { const [wx, wz] = toWorld(x, y), q = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c2b69c', roughness: 1 })); q.position.set(wx, CITY.y + .12, wz); q.receiveShadow = true; scene.add(q); }
  const glow = new THREE.MeshBasicMaterial({ color: '#8fd8ff' }), gold = new THREE.MeshStandardMaterial({ color: '#f2c65a', metalness: .3, roughness: .4 }), spin = [];
  for (const [t, geo, m] of [['c', kit.crystal[0].geo, glow], ['r', kit.ring[0].geo, gold]]) for (const f of MAP.fx) if (f[0] === t) { const q = new THREE.Mesh(geo, m), [x, z] = toWorld(f[1], f[2]); q.position.set(x, CITY.y + f[3], z); q.scale.setScalar(f[4]); if (t === 'r') q.rotation.z = f[6]; scene.add(q); if (f[4] > .6) spin.push([q, f[5] || .4]); }
  return { stat: {}, update(cam, t) { for (const [q, v] of spin) q.rotation.y = t * v; } };
}
