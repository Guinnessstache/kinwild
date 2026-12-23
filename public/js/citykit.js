// Reads the city's building kit (made in Blender, see tools/city) and puts pieces in their places.
import * as THREE from 'three';
import { CITY, toWorld } from '/shared/city.js';
const Y = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
export async function readKit(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(url); const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new Uint32Array(b, 0, 1)[0], meta = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), out = {};
  for (const k in meta) { out[k] = meta[k].filter(Boolean).map(m => {
    const at = 4 + n + m.o, i16 = new Int16Array(b, at, m.v * 10), i8 = new Int8Array(b, at, m.v * 20), u8 = new Uint8Array(b, at, m.v * 20), P = new Float32Array(m.v * 3), N = new Int8Array(m.v * 4), T = new Int16Array(m.v * 2), L = new Uint8Array(m.v * 4), C = new Uint8Array(m.v * 4); let R = 0, H = 0;
    for (let i = 0; i < m.v; i++) { const a = i * 10, c = i * 20; for (let j = 0; j < 3; j++) { P[i * 3 + j] = i16[a + j] * m.s; N[i * 4 + j] = i8[c + 8 + j]; C[i * 4 + j] = u8[c + 16 + j]; } L[i * 4] = u8[c + 6]; L[i * 4 + 1] = u8[c + 7]; T[i * 2] = i16[a + 6]; T[i * 2 + 1] = i16[a + 7]; R = Math.max(R, Math.hypot(P[i * 3], P[i * 3 + 2])); H = Math.max(H, P[i * 3 + 1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('cUv', new THREE.BufferAttribute(T, 2)); g.setAttribute('aL', new THREE.BufferAttribute(L, 4)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4)); g.setIndex(new THREE.BufferAttribute(new (m.w === 4 ? Uint32Array : Uint16Array)(b, at + m.v * 20, m.i), 1)); g.computeBoundingSphere(); return { geo: g, R, H };
  }); await new Promise(r => setTimeout(r)); }
  return out;
}
export const place = ([, x, y, z, r, sc]) => { const [wx, wz] = toWorld(x, y); return new THREE.Matrix4().compose(v.set(wx, CITY.y + z, wz), q.setFromAxisAngle(Y, r + CITY.rot), s.setScalar(sc)); };
