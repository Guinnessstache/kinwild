// Where a roof piece goes. Every square that can really carry one is a candidate (on top of a wall, beside or above another roof piece,
// or in the middle of a walled house) and the free one nearest to where you aim wins. It can never end up on the floor or beside the house.
import { STRUCTS } from '/shared/data.js';
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]], key = (x, z) => Math.round(x / 4) + ',' + Math.round(z / 4);
// structs: iterable; o, dir: view ray; hit: {p, t, s} or null; want: way you look (0-3); turned: rotation picked with R, or null
export function roofSpot(kind, structs, o, dir, hit, want, turned, me, range = 18) {
  const found = new Map(), roofs = new Map(), walls = [], up = new Set(); const near = s => Math.abs(s.x - me.x) < range + 12 && Math.abs(s.z - me.z) < range + 12;
  for (const s of structs) { if (!near(s)) continue; const d = STRUCTS[s.t];
    if (d.kind === 'foundation') { const k = key(s.x, s.z); if (!found.has(k) || found.get(k) < s.y) found.set(k, s.y); }
    else if (d.kind === 'slope' || d.kind === 'roof') { const k = key(s.x, s.z); (roofs.get(k) || roofs.set(k, []).get(k)).push(s); }
    else if (d.kind === 'wall' && !d.gable && d.h !== 2 && s.t !== 'fence') { walls.push(s); up.add(`${s.x},${s.z},${Math.round(s.y * 2)}`); } }
  const list = [], add = (x, z, y, r, cost, free) => {
    if (turned != null) { const t = kind === 'roof' ? turned % 2 : turned; if (free) r = t; else if ((kind === 'roof' ? r % 2 : r) !== t) return; }
    if (Math.hypot(x - me.x, z - me.z) > range) return; for (const s of roofs.get(key(x, z)) || []) if (Math.abs(s.y - y) < 4.2) return;        // one roof per square and storey
    const own = found.has(key(x, z)); if (!own && !DIRS.some(([i, j]) => found.has(key(x + i * 4, z + j * 4)))) return;        // eaves reach one square past the house at most
    list.push({ x, y, z, r: kind === 'roof' ? r % 2 : r, c: cost + (own ? 0 : 6) });
  };
  // on top of the walls of a square: a slope starts low at the wall and rises into the house
  const edge = new Map(), tops = new Map();
  for (const w of walls) { const top = Math.round((w.y + 3) * 100) / 100; if (up.has(`${w.x},${w.z},${Math.round(top * 2)}`)) continue;
    for (const q of [1, -1]) { const side = w.r % 2, x = side ? w.x + 2 * q : w.x, z = side ? w.z : w.z + 2 * q, k = key(x, z), rise = side ? (q > 0 ? 1 : 3) : (q > 0 ? 0 : 2);
      const e = edge.get(k + ',' + top) || edge.set(k + ',' + top, { x: Math.round(x / 4) * 4, z: Math.round(z / 4) * 4, y: top, rise: new Set() }).get(k + ',' + top); e.rise.add(rise); if (found.has(k)) tops.set(k, Math.max(tops.get(k) ?? -1e9, top)); } }
  for (const e of edge.values()) {
    if (kind === 'roof') { add(e.x, e.z, e.y, want % 2, .9, true); continue; }
    // walls on facing sides leave the choice to the way you look; a neighbour's direction is preferred on corners
    const rs = [...e.rise], open = rs.filter(r => !e.rise.has((r + 2) % 4)), pick = open.length ? open : rs;
    const beside = r => [1, -1].some(q => (roofs.get(key(e.x + q * 4 * DIRS[r][1], e.z - q * 4 * DIRS[r][0])) || []).some(s => s.r === r && Math.abs(s.y - e.y) < .6));
    const across = r => (roofs.get(key(e.x + 4 * DIRS[r][0], e.z + 4 * DIRS[r][1])) || []).some(s => STRUCTS[s.t].kind === 'slope' && s.r === (r + 2) % 4);
    const best = pick.find(beside) ?? pick.find(across) ?? (pick.includes(want) ? want : pick[0]); add(e.x, e.z, e.y, best, 0, true);
  }
  // beside and above the roof pieces that are there
  for (const l of roofs.values()) for (const s of l) { const sl = STRUCTS[s.t].kind === 'slope', dv = DIRS[s.r], sv = [dv[1], -dv[0]], same = sl === (kind === 'slope');
    if (same) for (const q of [1, -1]) add(s.x + q * 4 * sv[0], s.z + q * 4 * sv[1], s.y, s.r, 0);                      // carries on the row
    if (sl) add(s.x + 4 * dv[0], s.z + 4 * dv[1], s.y + 2, s.r, kind === 'roof' ? 0 : .5);                              // on its high edge
  }
  // squares in the middle of a house that touch no wall take the height of the walls around it
  const seen = new Set(); for (const k0 of found.keys()) { if (seen.has(k0)) continue; const part = [], todo = [k0]; let top = -1e9; while (todo.length) { const k = todo.pop(); if (seen.has(k) || !found.has(k)) continue; seen.add(k); part.push(k); top = Math.max(top, tops.get(k) ?? -1e9); const [i, j] = k.split(',').map(Number); todo.push((i + 1) + ',' + j, (i - 1) + ',' + j, i + ',' + (j + 1), i + ',' + (j - 1)); }
    if (top > -1e8) for (const k of part) if (!tops.has(k)) { const [i, j] = k.split(',').map(Number); add(i * 4, j * 4, top, want, 1.6, true); } }
  let best = null; for (const c of list) {
    const t = Math.abs(dir.y) > .02 ? (c.y + .8 - o.y) / dir.y : -1; let p = hit?.p; if (t > .3 && t < 30 && (!hit || t < hit.t)) p = { x: o.x + dir.x * t, z: o.z + dir.z * t }; p ||= { x: o.x + dir.x * 8, z: o.z + dir.z * 8 };
    const dx = p.x - c.x, dz = p.z - c.z, out = Math.hypot(Math.max(0, Math.abs(dx) - 2), Math.max(0, Math.abs(dz) - 2)); c.s = out + .12 * Math.hypot(dx, dz) + c.c + .04 * Math.hypot(c.x - me.x, c.z - me.z) + .05 * Math.abs(c.y - o.y);
    if (!best || c.s < best.s) best = c; }
  return best && { x: best.x, y: Math.round(best.y * 100) / 100, z: best.z, r: best.r };
}
