// Orc camps: small war camps that appear at random spots in the wilder zones. Beat every orc and the camp is cleared:
// everyone who helped gets bonus XP, the camp burns out, and a new one is set up somewhere else a few minutes later.
import { ANIMALS, ITEMS } from '../shared/data.js';
import { heightAt, zoneAt, ZONES, THEMES, HALF } from '../shared/terrain.js';
import { distSpawn } from './rpg.js';
import { inCity } from '../shared/city.js';

export const CAMP_R = 11;                                  // how much ground a camp takes up
const BANDS = [[1, 2, 5], [3, 5, 5], [6, 9, 4]];           // [lowest zone tier, highest, how many camps]: something for every level
const MOVE_ON = 40 * 60e3, REFILL = 4 * 60e3, RUIN = 90e3; // an ignored camp moves; a half-beaten one is reinforced; how long ruins stay
const rnd = (a, b) => a + Math.random() * (b - a), hyp = Math.hypot;

const methods = {
  cpub(c) { return { id: c.id, x: +c.x.toFixed(2), z: +c.z.toFixed(2), y: +c.y.toFixed(2), r: +c.r.toFixed(2), L: c.L, n: c.ids.size, done: c.done ? 1 : 0 }; },
  campAt(x, z, pad = 0) { for (const c of this.camps.values()) if (hyp(c.x - x, c.z - z) < CAMP_R + pad) return c; return null; },
  campSpot(lo, hi, quiet) {
    const used = new Set([...this.camps.values()].map(c => c.zone)), zs = ZONES.filter(z => z.t >= lo && z.t <= hi).sort((a, b) => used.has(a.id) - used.has(b.id) || Math.random() - .5);
    for (const zone of zs) for (let i = 0; i < 60; i++) {
      const x = zone.x + rnd(-150, 150), z = zone.z + rnd(-150, 150), y = heightAt(x, z);
      if (y < 1.6 || y > THEMES[zone.th].rock || Math.max(Math.abs(x), Math.abs(z)) > HALF - 70 || distSpawn(x, z) < 110 || inCity(x, z, 185) || zoneAt(x, z) !== zone) continue;
      let flat = true; for (let a = 0; a < 6.28 && flat; a += .52) for (const r of [5, CAMP_R]) { const h = heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r); if (h < 1 || Math.abs(h - y) > r * .17) { flat = false; break; } }
      if (!flat) continue;
      if ([...this.camps.values()].some(c => hyp(c.x - x, c.z - z) < 120)) continue;
      let ok = true; for (const s of this.structs.values()) if (hyp(s.x - x, s.z - z) < 50) { ok = false; break; }          // never next to someone's home
      if (ok && !quiet) for (const p of this.players.values()) if (hyp(p.x - x, p.z - z) < 90) ok = false;                    // and never in plain sight
      if (ok) return { x, z, y, zone };
    }
    return null;
  },
  addCamp(band, quiet) {
    const s = this.campSpot(BANDS[band][0], BANDS[band][1], quiet); if (!s) return null;
    const L = s.zone.lo + Math.floor(Math.random() * (s.zone.hi - s.zone.lo + 1));
    const c = { id: this.nextId++, band, zone: s.zone.id, x: s.x, z: s.z, y: s.y, r: Math.random() * 6.283, L, size: 3 + Math.floor(Math.random() * 3), ids: new Set(), born: Date.now(), seen: Date.now(), done: 0, who: new Set() };
    this.camps.set(c.id, c);
    for (const n of this.nodes) if (!this.dead.has(n.id) && hyp(n.x - c.x, n.z - c.z) < CAMP_R) { this.nodeHp.delete(n.id); this.dead.set(n.id, Date.now() + 120000); if (!quiet) this.io.to('game').emit('nd', [n.id, 0]); }      // they cut down what stood here; it grows back after they leave
    this.fillCamp(c, quiet); if (!quiet) this.io.to('game').emit('c+', this.cpub(c));
    return c;
  },
  fillCamp(c, quiet) {
    const have = [...c.ids].map(i => this.animals.get(i)).filter(Boolean), add = (t, k, n) => {
      const d = ANIMALS[t], a0 = c.r + (t === 'orc_chief' ? 1.05 : 0), ang = a0 + k / n * 6.283 + rnd(-.25, .25), r = t === 'orc_chief' ? 3.4 : rnd(5.5, 8.5), x = c.x + Math.sin(ang) * r, z = c.z + Math.cos(ang) * r;
      const L = Math.max(1, c.L + (t === 'orc_chief' ? 1 : Math.random() < .35 ? -1 : 0)), max = Math.round(d.hp * (1 + .6 * (L - 1)));
      const a = { id: this.nextId++, t, x, z, hx: x, hz: z, y: heightAt(x, z), L, hp: max, max, ang: Math.atan2(c.x - x, c.z - z), spd: 0, tw: Math.random() * 5, target: null, until: 0, atk: 0, camp: c.id };
      this.animals.set(a.id, a); c.ids.add(a.id); if (!quiet) this.io.to('game').emit('a+', this.apub(a)); };
    if (!have.some(a => a.t === 'orc_chief')) add('orc_chief', 0, 1);
    for (let k = have.filter(a => a.t === 'orc').length; k < c.size; k++) add('orc', k, c.size);
  },
  endCamp(c) {
    for (const i of c.ids) if (this.animals.delete(i)) this.io.to('game').emit('a-', i);
    this.camps.delete(c.id); this.io.to('game').emit('c-', c.id);
  },
  campHit(a, p) { const c = this.camps.get(a.camp); if (c) { c.who.add(p.id); c.seen = Date.now(); } },
  campKill(a, p) {
    const c = this.camps.get(a.camp); if (!c) return; c.ids.delete(a.id);
    if (a.t === 'orc_chief') {            // the chief always carries a good piece of gear
      const t2 = a.L >= 7 && Math.random() < .6, pool = Object.keys(ITEMS).filter(k => ITEMS[k].gear && (ITEMS[k].tr === 2) === t2 && k !== 'stone_spear'), it = this.roll(pool[Math.floor(Math.random() * pool.length)], .1 + .03 * a.L), j = p.inv.findIndex(x => !x);
      if (j >= 0) { p.inv[j] = it; p._inv = true; p.socket.emit('got', { id: it.id, n: 1, q: it.q }); } else this.toast(p, 'The chief dropped gear, but your bag is full!', 'bad');
    }
    if (c.ids.size) { this.io.to('game').emit('c*', this.cpub(c)); return; }
    c.done = Date.now(); this.io.to('game').emit('c*', this.cpub(c));
    for (const o of this.players.values()) {       // everyone who fought, and party members close by
      if (!this.near(o, c, 70) || !(c.who.has(o.id) || (o.party && [...c.who].some(i => this.players.get(i)?.party === o.party)))) continue;
      const xp = Math.round(120 * (1 + .3 * (c.L - 1)) * (c.L < this.plvl(o) - 3 ? .15 : 1)); this.xp(o, this.dmgOf(o)[1], xp * .5); this.xp(o, 'hunting', xp * .5);
      o.socket.emit('campDone', { L: c.L, xp }); this.flush(o);
    }
  },
  tickCamps(now) {           // once a second
    const ps = [...this.players.values()];
    for (const c of [...this.camps.values()]) {
      if (c.done) { if (now - c.done > RUIN && !ps.some(p => this.near(p, c, 40)) || now - c.done > RUIN * 4) { this.endCamp(c); this.campDue.push([now + rnd(2, 5) * 60e3, c.band]); } continue; }
      if (ps.some(p => this.near(p, c, 80))) c.seen = now;
      else if (now - c.seen > REFILL && c.ids.size < c.size + 1) { this.fillCamp(c); c.who.clear(); this.io.to('game').emit('c*', this.cpub(c)); }
      if (now - c.born > MOVE_ON && now - c.seen > REFILL && !ps.some(p => this.near(p, c, 230))) { this.endCamp(c); this.campDue.push([now + 5000, c.band]); }
    }
    this.campDue = this.campDue.filter(([t, b]) => now < t || !this.addCamp(b));
  },
  initCamps() { this.camps = new Map(); this.campDue = []; BANDS.forEach(([, , n], b) => { for (let i = 0; i < n; i++) if (!this.addCamp(b, true)) this.campDue.push([Date.now() + 60e3, b]); }); },
};
export function installCamps(Game) { Object.assign(Game.prototype, methods); }
