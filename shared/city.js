// Highspire, the big city: where things stand, what is solid, who lives there and what things cost. Shared by server and browser.
import MAP from './citymap.js';
import { CITY } from './terrain.js';
import { ITEMS, RECIPES, QUAL } from './data.js';
export { CITY, MAP };
export const CITY_NAME = 'Highspire', WALL_R = 92, SAFE_R = 104, NOBUILD_R = 122;
// city coordinates (x right, y away from the main gate) <-> world
const cs = Math.cos(CITY.rot), sn = Math.sin(CITY.rot);
export const toWorld = (x, y) => [CITY.x + x * cs - y * sn, CITY.z - x * sn - y * cs];
export const toCity = (wx, wz) => { const a = wx - CITY.x, b = wz - CITY.z; return [a * cs - b * sn, -a * sn - b * cs]; };
export const inCity = (wx, wz, r = WALL_R) => Math.hypot(wx - CITY.x, wz - CITY.z) < r;

// ---------- floors: raised terrace with four flights of steps, and the auction hall's platform ----------
const TR = 25, TZ = 2.4, C8 = Math.cos(Math.PI / 4);
export function floorAt(wx, wz) {        // height above the city's ground
  const [x, y] = toCity(wx, wz); if (x * x + y * y > 9000) return 0; let h = 0;
  const ax = Math.abs(x), ay = Math.abs(y); if (Math.max(ax, ay, (ax + ay) * C8) < TR) h = TZ; else { const m = Math.max(ax, ay), s = Math.min(ax, ay); if (s < 5.9 && m < TR + 4.4) h = TZ * Math.min(1, (TR + 4.4 - m) / 4.0); }
  const hy = y - 52; if (ax < 19 && Math.abs(hy) < 13) h = 1.2; else if (ax < 10 && hy < -13 && hy > -15.3) h = 1.2 * Math.min(1, (hy + 15.3) / 2.0);
  return h;
}
// ---------- solid things, sorted into 8 m squares ----------
const CELL = 8, grid = new Map();
if (!CITY.none) for (const [k, x, y, a, b, r, top] of MAP.col) { const [wx, wz] = toWorld(x, y), R = k === 'c' ? a : Math.hypot(a, b), ang = r + CITY.rot, o = { c: k === 'c', x: wx, z: wz, a, b, cs: Math.cos(ang), sn: Math.sin(ang), top: CITY.y + top, R };
  for (let i = Math.floor((wx - R - 1) / CELL); i <= Math.floor((wx + R + 1) / CELL); i++) for (let j = Math.floor((wz - R - 1) / CELL); j <= Math.floor((wz + R + 1) / CELL); j++) { const q = i + ',' + j; (grid.get(q) || grid.set(q, []).get(q)).push(o); } }
const around = (x, z) => grid.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || [];
// push a point of radius r out of anything solid; returns the corrected [x, z]
export function pushOut(x, z, y, r = .38) {
  for (let n = 0; n < 3; n++) { let hit = false; for (const o of around(x, z)) { if (y > o.top - .15) continue; const dx = x - o.x, dz = z - o.z;
    if (o.c) { const d = Math.hypot(dx, dz), R = o.a + r; if (d < R) { const k = d > .001 ? R / d : 1; x = o.x + (d > .001 ? dx * k : R); z = o.z + dz * k; hit = true; } }
    else { const u = dx * o.cs - dz * o.sn, v = dx * o.sn + dz * o.cs, A = o.a + r, B = o.b + r; if (Math.abs(u) < A && Math.abs(v) < B) { const pu = A - Math.abs(u), pv = B - Math.abs(v); let nu = u, nv = v; if (pu < pv) nu = Math.sign(u || 1) * A; else nv = Math.sign(v || 1) * B; x = o.x + nu * o.cs + nv * o.sn; z = o.z - nu * o.sn + nv * o.cs; hit = true; } } }
    if (!hit) break; }
  return [x, z];
}
export function solidAt(x, y, z, r = .2) { for (const o of around(x, z)) { if (y > o.top) continue; const dx = x - o.x, dz = z - o.z; if (o.c ? Math.hypot(dx, dz) < o.a + r : Math.abs(dx * o.cs - dz * o.sn) < o.a + r && Math.abs(dx * o.sn + dz * o.cs) < o.b + r) return true; } return false; }

// ---------- who lives here ----------
// [id, name, title, x, y, direction faced (0 = toward the main gate), look, gear [head, chest, legs, off hand], held, shop]
const L = (shirt, hair, skin) => ({ shirt, hair, skin }), H = Math.PI / 2;
export const NPCS = [
  ['smith', 'Bram', 'Blacksmith', -16.9, -44.7, H, L('#7a3b22', '#3a2a1c', '#c98f68'), ['', 'leather_tunic:0:pow', 'leather_pants:0:pow', ''], 'hammer:0:', 'smith'],
  ['arms', 'Sera', 'Armorer', -16.9, -56.0, H, L('#2f4f86', '#7a2f1c', '#e3b48e'), ['', 'iron_armor:0:hp', 'iron_greaves:0:hp', 'iron_shield:0:hp'], 'iron_sword:0:', 'arms'],
  ['alch', 'Wenna', 'Alchemist', 16.8, -49.6, -H, L('#5a3a86', '#cfcfd4', '#eac3a0'), ['cloth_hood:0:mend', 'cloth_robe:0:mend', 'cloth_pants:0:mend', ''], 'wood_staff:0:', 'alch'],
  ['food', 'Marta', 'Baker', 16.8, -61.0, -H, L('#8a6a3a', '#5a3a22', '#d9a57a'), ['', 'cloth_robe:0:mend', 'cloth_pants:0:mend', ''], '', 'food'],
  ['scribe', 'Quill', 'Scribe', 9.4, -69.2, -H, L('#6e5a24', '#2a2320', '#b9855e'), ['cloth_hood:0:mreg', 'cloth_robe:0:mreg', 'cloth_pants:0:mreg', ''], '', 'scribe'],
  ['build', 'Tomas', 'Builder’s Supplies', 10.9, -47.95, 0, L('#4c6a3a', '#8a5a2c', '#d8a47c'), ['', 'leather_tunic:0:pow', 'leather_pants:0:pow', ''], '', 'build', 20],
  ['farm', 'Hazel', 'Seeds and Produce', -10.9, -47.95, 0, L('#3f6b46', '#b3712e', '#efc7a4'), ['', '', 'leather_pants:0:pow', ''], '', 'farm', 160],
  ['auction', 'Lady Aurelia', 'Auctioneer', 0, 44.2, 0, L('#7a1f2e', '#d8b25a', '#f0cba8'), ['', 'silk_robe:0:mend', 'silk_pants:0:mend', ''], '', 'auction'],
];
// guards at the gates and townsfolk: only for show. Walkers stroll back and forth between points.
export const FOLK = [
  ...[[-5.0, -92, 0], [5.0, -92, 0], [-5.0, -79.5, Math.PI], [5.0, -79.5, Math.PI], [92, -5, H], [92, 5, H], [-92, -5, -H], [-92, 5, -H], [-7.2, -30.6, 0], [7.2, -30.6, 0]].map(([x, y, r]) => ({ x, y, r, guard: 1 })),
  { path: [[-4, -76], [-3, -40], [-9, -34]], v: 1.3, look: L('#7d5a3a', '#40301f', '#dcab84') }, { path: [[3, -40], [8, -62], [2, -74]], v: 1.15, look: L('#3d5f7e', '#8a4a2a', '#ecc4a2') }, { path: [[36, -4], [70, -3], [70, 5], [38, 4]], v: 1.4, look: L('#6a3550', '#1f1a18', '#a9764f') },
  { path: [[-34, 3], [-49, 3], [-71, 4], [-49, -4]], v: 1.2, look: L('#5a6b35', '#b98a4a', '#e8bd98') }, { path: [[-8, 35], [-26, 26], [-34, 8]], v: 1.35, look: L('#8a3b2e', '#553a26', '#cf9a72') }, { path: [[24, 30], [10, 35], [-6, 35]], v: 1.1, look: L('#39576b', '#2c211b', '#f0cba8') }, { path: [[67, -20], [66, 14], [58, 32]], v: 1.3, look: L('#756038', '#7a6a5a', '#d7a27b') },
  { x: 3.2, y: -57.6, r: 2.5, look: L('#4f6a8a', '#6a4426', '#e6b993') }, { x: 1.9, y: -58.9, r: -.8, look: L('#95614a', '#302420', '#b9855e') }, { x: -57.6, y: -5.0, r: Math.PI, look: L('#5d4a7e', '#c49a55', '#edc6a4') },
];

// ---------- money ----------
// What each raw thing is worth. Everything made is worth a bit more than what goes into it, so crafting for sale pays.
const RAW = { wood: 2, stick: 1, stone: 2, flint: 2, fiber: 1, clay: 2, coal: 4, iron_ore: 5, flax: 2, hide: 4, bone: 2, feather: 2, fang: 14, spider_silk: 12, thick_hide: 14, berries: 1, mushroom: 2, apple: 2, raw_meat: 3, raw_fish: 5, wheat: 2, carrot: 2, potato: 2, pumpkin: 4, corn: 2 };
const VAL = { ...RAW }; for (const k in ITEMS) if (ITEMS[k].seed) VAL[k] = 1; else if (ITEMS[k].learn) VAL[k] = 45;
for (let n = 0; n < 8; n++) for (const r of RECIPES) if (!(r.out in RAW) && Object.keys(r.in).every(k => k in VAL)) VAL[r.out] = Object.entries(r.in).reduce((s, [k, c]) => s + VAL[k] * c, 0) / (r.n || 1) * 1.2;
export const MARKUP = 3;
export const canSell = it => !!it && it.id in VAL;
export function sellPrice(it) {         // for one: quality raises it, wear lowers it
  const d = ITEMS[it?.id]; if (!d || !(it.id in VAL)) return 0; let v = VAL[it.id] * (1 + .3 * (it.q || 0)); if (d.dur && !d.empty && it.d != null) v *= .25 + .75 * Math.min(1, it.d / d.dur); return Math.max(1, Math.floor(v));
}
export const buyPrice = id => ITEMS[id].learn ? 420 : Math.max(2, Math.ceil(VAL[id] * MARKUP));
export const SHOPS = {
  smith: ['stone_axe', 'stone_pickaxe', 'iron_axe', 'iron_pickaxe', 'hammer', 'hoe', 'fishing_rod', 'iron_ore', 'coal', 'iron_bar', 'nails', 'steel_bar'],
  arms: ['iron_sword', 'iron_spear', 'bow', 'wood_staff', 'arrow', 'wood_shield', 'iron_shield', 'leather_cap', 'leather_tunic', 'leather_pants', 'iron_helm', 'iron_armor', 'iron_greaves', 'cloth_hood', 'cloth_robe', 'cloth_pants', 'satchel'],
  alch: ['mana_potion', 'energy_tonic', 'bandage', 'mushroom', 'berries', 'clay', 'spider_silk'],
  food: ['bread', 'cooked_meat', 'cooked_fish', 'baked_potato', 'mushroom_soup', 'berry_juice', 'stew', 'pumpkin_pie', 'waterskin'],
  scribe: Object.keys(ITEMS).filter(k => ITEMS[k].learn),
  build: ['wood', 'stone', 'plank', 'brick', 'stick', 'rope', 'cloth', 'leather', 'nails', 'torch', 'fiber', 'flint'],
  farm: ['wheat_seeds', 'carrot_seeds', 'potato_seeds', 'pumpkin_seeds', 'corn_seeds', 'flax_seeds', 'carrot', 'potato', 'corn', 'pumpkin', 'wheat', 'apple'],
};
export const START_GOLD = 25, CUT = .05, MAX_LOTS = 12, LOT_HOURS = [12, 24, 48];
export const killGold = (d, L, r = Math.random()) => d.mode === 'flee' ? (r < .35 ? 1 : 0) : Math.round((2 + L * 1.4) * (.6 + .8 * r) * (d.tall ? 1.5 : 1));
export const minBid = l => l.hb ? l.bid + Math.max(1, Math.ceil(l.bid * .05)) : l.bid;
