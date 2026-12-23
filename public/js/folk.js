// The people of Highspire: merchants you can talk to, guards at the gates, and townsfolk strolling about. They are only drawn close by.
import { NPCS, FOLK, CITY, toWorld, floorAt } from '/shared/city.js';
import { gearKey } from '/shared/data.js';
const GUARD = ['steel_helm:0:hp', 'steel_armor:0:hp', 'steel_greaves:0:hp', 'steel_shield:0:hp'], GL = { shirt: '#24458f', hair: '#3a2a1c', skin: '#d9a57a' };
export function createFolk(scene, G, S) {
  const all = []; if (CITY.none) return { all, update() { }, near: () => null };
  for (const [id, name, title, x, y, r, look, eq, held, shop, turn] of NPCS) { const [wx, wz] = toWorld(x, y); all.push({ id, name, title, shop, x: wx, z: wz, y: CITY.y + floorAt(wx, wz), r: CITY.rot + (turn != null ? turn * Math.PI / 180 : r), look, eq, held }); }
  for (const f of FOLK) { const o = { ...f, eq: f.guard ? GUARD : ['', 'cloth_robe:0:mend', 'cloth_pants:0:mend', ''], held: f.guard ? 'steel_spear:0:' : '', look: f.look || GL };
    if (f.path) { o.pts = f.path.map(([x, y]) => toWorld(x, y)); o.len = [0]; for (let i = 1; i < o.pts.length; i++) o.len.push(o.len[i - 1] + Math.hypot(o.pts[i][0] - o.pts[i - 1][0], o.pts[i][1] - o.pts[i - 1][1])); [o.x, o.z] = o.pts[0]; } else { [o.x, o.z] = toWorld(f.x, f.y); } o.r = CITY.rot + (f.r || 0); o.y = CITY.y + floorAt(o.x, o.z); all.push(o); }
  const clock = () => (Date.now() + S.off) / 1000;       // the same for everyone, so all players see a stroller in the same place
  function update(dt, me) {
    if (Math.hypot(me.x - CITY.x, me.z - CITY.z) > 190) { for (const o of all) if (o.ch?.visible) o.ch.visible = false; return; }
    let made = 0; for (const o of all) {
      let spd = 0; if (o.pts) { const T = o.len[o.len.length - 1], per = T * 2 + 10 * o.v, q = (clock() * o.v + T * .37) % per; let d = q < T ? q : q < T + 5 * o.v ? T : q < T * 2 + 5 * o.v ? T * 2 + 5 * o.v - q : 0; const back = q > T + 5 * o.v; spd = (q < T || (q > T + 5 * o.v && q < T * 2 + 5 * o.v)) ? o.v : 0; let i = 1; while (i < o.len.length - 1 && o.len[i] < d) i++; const a = o.pts[i - 1], b = o.pts[i], k = (d - o.len[i - 1]) / (o.len[i] - o.len[i - 1]); o.x = a[0] + (b[0] - a[0]) * k; o.z = a[1] + (b[1] - a[1]) * k; o.y = CITY.y + floorAt(o.x, o.z); if (spd) o.r = Math.atan2(b[0] - a[0], b[1] - a[1]) + (back ? Math.PI : 0); }
      const d = Math.hypot(o.x - me.x, o.z - me.z), show = d < 75; if (!show) { if (o.ch) o.ch.visible = false; continue; }
      if (!o.ch) { if (made++) continue; o.ch = G.makeCharacter(o.look, 'plate', o.eq); if (o.held) G.setHeld(o.ch, o.held); if (o.name) o.ch.add(G.makeLabel(o.name, '#fff3d6', o.title, '#e6b566')); o.ch.rotation.y = o.r; scene.add(o.ch); }
      o.ch.visible = true; o.ch.position.set(o.x, o.y, o.z); let want = o.r; if (!o.pts && d < 6) want = Math.atan2(me.x - o.x, me.z - o.z); const df = Math.atan2(Math.sin(want - o.ch.rotation.y), Math.cos(want - o.ch.rotation.y)); o.ch.rotation.y += df * Math.min(1, dt * 5); G.animateCharacter(o.ch, dt, spd, spd ? 1 : 0);
    }
  }
  return { all, update };
}
