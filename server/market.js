// Merchants and the auction house. Coins and items only ever move here, on the server. An auction's item leaves the seller's bag when it is
// listed and a bidder's coins leave the purse when the bid is made; both wait in the auction itself, so nothing exists twice.
// Everything won, sold, refunded or expired goes to that player's mail at the auction house, whether they are online or not.
import { ITEMS } from '../shared/data.js';
import { NPCS, SHOPS, toWorld, sellPrice, buyPrice, canSell, killGold, START_GOLD, CUT, MAX_LOTS, LOT_HOURS, minBid } from '../shared/city.js';
import { stk } from './rpg.js';
const int = (v, lo, hi) => Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.floor(+v))) : lo, MAXG = 9999999;
const WHERE = new Map(NPCS.map(n => { const [x, z] = toWorld(n[3], n[4]); return [n[0], { x, z, shop: n[9] }]; }));
const methods = {
  async initMarket() { const m = await this.db.load('market') || {}; this.lots = new Map((m.lots || []).map(l => [l.id, l])); this.mail = m.mail || {}; this.lotId = m.next || 1; this.mq = Promise.resolve(); },
  // the auctions and the players involved are written together in one step, so a crash cannot leave an item in two places or none
  saveMarket(...ps) { const rows = [['market', { lots: [...this.lots.values()], mail: this.mail, next: this.lotId }], ...ps.filter(Boolean).map(p => ['player:' + p.id, this.playerDoc(p)])].map(([k, v]) => [k, JSON.stringify(v)]); return this.mq = this.mq.then(() => this.db.saveMany(rows)).catch(e => { console.error('market save failed', e.message); this.marketDirty = true; }); },
  gold(p, n) { p.gold = Math.max(0, Math.min(MAXG, Math.round((p.gold || 0) + n))); p._gold = true; },
  atNpc(p, id, r = 7) { const w = WHERE.get(id); return w && Math.hypot(p.x - w.x, p.z - w.z) < r ? w : null; },
  roomFor(p, it) { if (p.inv.some(x => !x)) return true; if (!stk(it)) return false; let left = it.n; for (const x of p.inv) if (x && x.id === it.id && stk(x)) left -= 99 - x.n; return left <= 0; },
  addItem(p, it) { p._inv = true; if (stk(it)) return this.put(p.inv, { ...it }) <= 0; const i = p.inv.findIndex(x => !x); if (i < 0) return false; p.inv[i] = it; return true; },
  onShop(p, d) {
    const w = this.atNpc(p, d.npc); if (!w || !SHOPS[w.shop]) return { err: 'Walk up to the merchant first' }; p.back ||= [];
    if (d.op === 'buy') {
      if (!SHOPS[w.shop].includes(d.id)) return; const def = ITEMS[d.id], one = !!(def.dur || def.slot || def.gear), n = one ? 1 : int(d.n, 1, 99), cost = buyPrice(d.id) * n; if ((p.gold || 0) < cost) return { err: `You need ${cost - (p.gold || 0)} more coins` };
      if (!this.roomFor(p, one ? { id: d.id, n: 1, d: 1 } : { id: d.id, n })) return { err: 'Your bag is full' };
      this.gold(p, -cost); if (def.gear) { let it; do it = this.roll(d.id, 0); while ((it.q || 0) > 1); this.addItem(p, it); p.socket.emit('got', { id: d.id, n: 1, q: it.q }); } else this.give(p, d.id, n); return { ok: 1 };
    }
    if (d.op === 'sell') {
      const s = d.slot | 0, it = p.inv[s]; if (!canSell(it)) return { err: 'Nobody here buys that' }; const n = int(d.n || 1, 1, it.n), g = sellPrice(it) * n;
      const sold = { ...it, n }; if (n >= it.n) p.inv[s] = null; else it.n -= n; p._inv = true; this.gold(p, g); p.back.unshift({ it: sold, g }); p.back.length = Math.min(p.back.length, 8); return { ok: 1, g, back: p.back };
    }
    if (d.op === 'back') { const b = p.back[d.i | 0]; if (!b) return; if ((p.gold || 0) < b.g) return { err: 'Not enough coins' }; if (!this.roomFor(p, b.it)) return { err: 'Your bag is full' }; p.back.splice(d.i | 0, 1); this.gold(p, -b.g); this.addItem(p, b.it); return { ok: 1, back: p.back }; }
    return { ok: 1, back: p.back };
  },
  // ---------- auction house ----------
  post(pid, m) { (this.mail[pid] ||= []).push(m); const p = this.players.get(pid); if (p) { this.toast(p, `${m.why}. Collect it at the auction house in Highspire`, 'good'); p.socket.emit('mail', this.mail[pid].length); } },
  lotView(l, p) { return { id: l.id, it: l.it, bid: l.bid, buy: l.buy, sn: l.sn, end: l.end, mine: l.s === p.id, top: l.hb === p.id, bids: l.nb || 0, min: minBid(l) }; },
  auctionView(p) { return { ok: 1, lots: [...this.lots.values()].map(l => this.lotView(l, p)), mail: this.mail[p.id] || [], now: Date.now() }; },
  closeLot(l, why) {           // hand everything over; why = sold | over
    this.lots.delete(l.id); const n = ITEMS[l.it.id].n;
    if (l.hb) { const cut = Math.floor(l.bid * CUT); this.post(l.hb, { it: l.it, why: `You won ${n}` }); this.post(l.s, { g: l.bid - cut, why: `${n} sold for ${l.bid}` }); } else this.post(l.s, { it: l.it, why: `${n} did not sell` });
  },
  onAuction(p, d) {
    if (!this.atNpc(p, 'auction', 9)) return { err: 'Go to the auctioneer in Highspire' }; const l = this.lots.get(d.id | 0), now = Date.now();
    switch (d.op) {
      case 'view': return this.auctionView(p);
      case 'list': {
        const s = d.slot | 0, it = p.inv[s]; if (!it) return { err: 'Pick an item first' }; if (ITEMS[it.id].bag && s < 0) return; const n = int(d.n || it.n, 1, it.n), start = int(d.start, 1, MAXG), buy = d.buy ? int(d.buy, 1, MAXG) : 0, h = LOT_HOURS.includes(+d.h) ? +d.h : 24;
        if (buy && buy < start) return { err: 'The buy-now price must be at least the starting bid' }; if ([...this.lots.values()].filter(x => x.s === p.id).length >= MAX_LOTS) return { err: `You can have ${MAX_LOTS} auctions at a time` };
        const lot = { id: this.lotId++, s: p.id, sn: p.name, it: { ...it, n }, bid: start, buy, end: now + h * 3600e3, hb: null, nb: 0 }; if (n >= it.n) p.inv[s] = null; else it.n -= n; p._inv = true; this.lots.set(lot.id, lot); this.saveMarket(p); return this.auctionView(p);
      }
      case 'bid': case 'buy': {
        if (!l || l.end <= now) return { ...this.auctionView(p), err: 'That auction is over' }; if (l.s === p.id) return { err: 'That is your own auction' };
        const old = l.hb, oldG = l.bid, full = d.op === 'buy'; if (full && !l.buy) return; const amt = full ? l.buy : int(d.amt, 1, MAXG); if (!full && old === p.id) return { err: 'You already have the highest bid' }; if (!full && amt < minBid(l)) return { err: `Bid at least ${minBid(l)}` };
        const mineIn = old === p.id ? oldG : 0; if ((p.gold || 0) < amt - mineIn) return { err: 'Not enough coins' };         // buying out over your own bid only costs the difference
        this.gold(p, mineIn - amt); if (old && old !== p.id) this.post(old, { g: oldG, why: `You were outbid on ${ITEMS[l.it.id].n}` });
        l.hb = p.id; l.bid = amt; l.nb = (l.nb || 0) + 1; if (full || (l.buy && amt >= l.buy)) this.closeLot(l, 'sold'); else if (l.end - now < 120e3) l.end = now + 120e3;       // a late bid leaves two more minutes for an answer
        this.saveMarket(p); return this.auctionView(p);
      }
      case 'cancel': if (!l || l.s !== p.id) return; if (l.hb) return { err: 'Someone has already bid on it' }; this.lots.delete(l.id); this.post(p.id, { it: l.it, why: `${ITEMS[l.it.id].n} taken back` }); this.saveMarket(p); return this.auctionView(p);
      case 'collect': { const left = []; let full = false; for (const m of this.mail[p.id] || []) { if (m.g) this.gold(p, m.g); else if (this.roomFor(p, m.it) && this.addItem(p, m.it)) p.socket.emit('got', { id: m.it.id, n: m.it.n, q: m.it.q }); else { left.push(m); full = true; } } if (left.length) this.mail[p.id] = left; else delete this.mail[p.id]; p.socket.emit('mail', left.length); this.saveMarket(p); return { ...this.auctionView(p), ...(full ? { err: 'Your bag is full. The rest is waiting here' } : {}) }; }
    }
  },
  tickMarket(now) { let any = false; for (const l of [...this.lots.values()]) if (l.end <= now) { this.closeLot(l, 'over'); any = true; } if (any || this.marketDirty) { this.marketDirty = false; this.saveMarket(); } },
  coinDrop(a, d, p) { const n = killGold(d, a.L); if (n > 0) { this.gold(p, n); p.socket.emit('coins', n); } },
};
export function installMarket(Game) { Object.assign(Game.prototype, methods); }
export { START_GOLD };
