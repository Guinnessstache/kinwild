// HUD and panels (bag, crafting, building, clan, map, help). Pure DOM, driven by the shared state S.
import { ENCH, enchOf, blockOf, ITEMS, RECIPES, STRUCTS, SKILLS, QUESTS, STATION_NAMES, QUAL, STAT_N, CLASSES, ABIL_CD, SET_BONUS, UPGRADE, xpNeed, MAX_LVL, calcStats, combatLevel, gearSt, } from '/shared/data.js';
import { SIZE } from '/shared/terrain.js';
import { li, pic, plain } from './icons.js';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function createUI(S, act) {
  let tipEl = null, tab = null, pick = null, clanMsg = '', whoSig = '';
  const TABS = [['bag', 'backpack', 'Bag'], ['craft', 'hammer', 'Craft'], ['build', 'house', 'Build'], ['who', 'users', 'Players'], ['clan', 'flag', 'Clan'], ['map', 'map', 'Map'], ['help', 'circle-help', 'Help'], ['menu', 'settings', 'Settings']];
  $('pclose').innerHTML = li('x');
  for (const [c, k] of [['hp', 'heart'], ['mana', 'sparkles'], ['energy', 'zap'], ['food', 'drumstick'], ['water', 'droplet']]) document.querySelector(`.bar.${c} span`).innerHTML = li(k);
  // slots are addressed as (c, s): c 0 = your bag, 1 = open chest or station, 2 = worn gear (s is the slot name), 3 = your trade offer, 4 = their offer
  const ref = el => ({ c: +el.dataset.c, s: el.dataset.c === '2' ? el.dataset.s : +el.dataset.s });
  const getIt = (c, s2) => c === 2 ? S.me.equip[s2] : c === 1 ? S.chest?.inv[s2] : c === 3 ? S.trade?.mine[s2] : c === 4 ? S.trade?.theirs[s2] : S.me.inv[s2];
  const stk = it => it.d == null && !it.st && !ITEMS[it.id].slot;
  function move(f, t) { act.sound(t.c === 2 || f.c === 2 ? 'equip' : 'ui_move');
    if (f.c === t.c && f.s === t.s) return;
    if (f.c === 2 && t.c === 0) act.emit('invMove', { f: [2, f.s], t: [0, t.s] });        // take off
    else if (t.c === 2 && f.c === 0) act.emit('useItem', { slot: f.s });                    // put on
    else if (f.c <= 1 && t.c <= 1) act.emit('invMove', { f: [f.c, f.s], t: [t.c, t.s] });
  }
  const count = id => S.me.inv.reduce((a, it) => a + (it && it.id === id ? it.n : 0), 0);
  const EMPTY = { head: 'crown', chest: 'shirt', legs: 'footprints', offhand: 'shield', bag: 'backpack' };
  const slot = (it, c, s, cls = '', label = '') => {
    const d = it && ITEMS[it.id], q = d && (it.q || d.gear) ? QUAL[it.q || 0][1] : '', wear = it?.d != null ? Math.min(100, Math.round(100 * it.d / d.dur)) : null;
    return `<div class="slot ${cls} ${d ? 'has' : ''} ${it?.q ? 'q' : ''} ${pick && pick.c === c && pick.s === s ? 'pick' : ''}" ${d ? 'draggable="true"' : ''} data-c="${c}" data-s="${s}" ${q ? `style="--q:${q}"` : ''} ${d ? `data-tip="${esc(tipOf(it))}"` : c === 2 ? `data-tip="${EMPTY_N[s]}"` : ''}>${label ? `<em>${label}</em>` : ''}${d ? `<span class="ic">${d.i}</span>${it.n > 1 ? `<b>${it.n}</b>` : ''}${wear != null ? `<i class="${wear < 25 ? 'lo' : ''}" style="--d:${wear}%"></i>` : ''}${d.tr === 2 ? '<u>II</u>' : ''}${enchOf(it) ? `<span class="en" style="color:${ENCH[enchOf(it)][1]}">${li(ENCH[enchOf(it)][2])}</span>` : ''}` : c === 2 ? li(EMPTY[s]) : ''}</div>`;
  };
  const EMPTY_N = { head: 'Nothing on your head', chest: 'No chest armor', legs: 'No leg armor', offhand: 'Off hand: a shield or a torch fits here', bag: 'No bag. Wear one for more slots' };
  const enchLine = it => { const e = ENCH[enchOf(it)]; return e ? `<span class="enl" style="color:${e[1]}">${li(e[2])}${e[0]} enchant</span>` : ''; };
  const nameOf = it => (it.q ? QUAL[it.q][0] + ' ' : '') + ITEMS[it.id].n;
  const tipOf = it => { const d = ITEMS[it.id]; return `<b ${it.q ? `style="color:${QUAL[it.q][1]}"` : ''}>${esc(nameOf(it))}</b>${enchLine(it)}${describe(d, it)}${it.d != null && d.dur ? `<small>${d.tool === 'water' ? `${it.d} of ${d.dur} drinks left` : `Durability ${it.d} of ${d.dur}`}</small>` : ''}`; };
  const statLine = it => Object.entries(gearSt(it)).map(([k, v]) => `${STAT_N[k]} ${k === 'dmg' || k === 'hp' ? v : (k === 'arm' ? v + '%' : '+' + v + '%')}`).join(', ');
  const buffLine = b => Object.entries(b.st).map(([k, v]) => `+${v}${k === 'hp' ? '' : '%'} ${STAT_N[k]}`).join(', ') + ` for ${Math.round(b.t / 60)} min`;
  const describe = (d, it) => d.pot ? `Potion: refills ${d.pot.mp ? `${d.pot.mp} mana` : `${d.pot.en} energy`} straight away (one potion every 8 s). Right-click or use it from the action bar` : d.food ? `Restores ${[`${d.food.h} food`, d.food.t && `${d.food.t} water`, d.food.hp && `${d.food.hp} health`].filter(Boolean).join(', ')}${d.buff ? `. Then ${buffLine(d.buff)}` : ''}` : d.heal ? `Heals ${d.heal} health` : d.learn ? 'Use it to learn this recipe for good. Scrolls can be traded' : d.bag ? `Wear it for ${d.bag} more bag slots` :
    d.gear ? `${QUAL[it?.q || 0][0]} ${d.block ? 'shield (off hand)' : d.slot ? d.mat + ' armor (' + d.slot + ')' : CLASSES[d.tool][0] + ' weapon'}. ${statLine(it)}${d.block ? `. Blocks ${blockOf(it || {}) || d.block}% of monster hits completely. A bow puts it on your back` : ''}${d.tool === 'staff' ? '. Left click heals the most hurt player nearby' : ''}` : d.seed ? 'Plant in a farm plot' :
    d.tool === 'axe' ? 'Chops trees' : d.tool === 'pickaxe' ? 'Mines rock and ore' : d.tool === 'hammer' ? 'Needed to build. Hold it and click to start building, right-click to take things apart' : d.tool === 'hoe' ? 'Lets you place farm plots' : d.tool === 'bow' ? 'Shoots arrows (left click)' : d.tool === 'rod' ? 'Left click facing water to fish' : d.tool === 'water' ? 'Fill at water or a well. Drink it or water crops' : d.tool === 'torch' ? 'Lights the night and keeps hunting wolves away. Right-click (or use it from the action bar) to hold it in your off hand, so your weapon stays out' : d.dmg ? `Weapon, damage ${d.dmg}` : 'Crafting material';

  // ---------- HUD ----------
  function hotbar() {
    $('hotbar').innerHTML = S.me.inv.slice(0, 8).map((it, i) => slot(it, 0, i, i === S.sel ? 'sel' : '', i + 1)).join('');
    const it = S.me.inv[S.sel]; $('heldName').textContent = it ? ITEMS[it.id].n : '';
  }
  const low = (el, v) => el.closest('.bar').classList.toggle('low', v < 22);
  function vitals() {
    const m = S.me, max = m.max || 100, hp = Math.max(0, Math.round(m.hp)), set = (b, t, v) => { $(b).style.width = Math.min(100, v) + '%'; $(t).textContent = Math.round(v); low($(b), b === 'bMana' || b === 'bEn' ? 100 : v); };
    $('bHp').style.width = Math.min(100, 100 * m.hp / max) + '%'; $('hpTxt').innerHTML = `${hp}<small> / ${max}</small>`; low($('bHp'), 100 * m.hp / max);
    set('bFood', 'foodTxt', m.hunger); set('bWater', 'waterTxt', m.thirst); set('bMana', 'mpTxt', m.mp ?? 100); set('bEn', 'enTxt', m.en ?? 100); stam();
  }
  function stam() { $('bStam').style.width = S.stam + '%'; $('bStam').closest('.bar').classList.toggle('full', S.stam > 99); }
  function quest() {
    const q = QUESTS[S.me.quest];
    $('quest').innerHTML = q ? `<b>Next step <em style="font-style:normal">${S.me.quest + 1} / ${QUESTS.length}</em></b>${esc(q.t)}${q.have ? ` <span>${Math.min(count(q.have[0]), q.have[1])}/${q.have[1]}</span>` : ''}<hr style="--q:${100 * S.me.quest / QUESTS.length}%">` : '';          // tutorial finished: the box goes away
  }
  function toast(m, k = '', icon) { if (k === 'bad') act.sound('ui_bad', { gap: 400 });
    const d = document.createElement('div'); d.className = 'toast ' + k; d.innerHTML = li(icon || { good: 'check', bad: 'triangle-alert', big: 'star' }[k] || 'info') + '<span></span>'; d.lastChild.textContent = plain(m); $('toasts').appendChild(d);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
    setTimeout(() => d.remove(), k === 'big' ? 4500 : 3200);
  }
  function feed(html) { const d = document.createElement('div'); d.innerHTML = html; $('feed').appendChild(d); while ($('feed').children.length > 6) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 2600); }
  function chat(c) {
    const d = document.createElement('div'); d.className = c.ch;
    d.textContent = c.ch === 'sys' ? plain(c.m) : `${c.ch === 'clan' ? '[Clan] ' : c.ch === 'party' ? '[Party] ' : c.tag ? `[${c.tag}] ` : ''}${c.n}: ${c.m}`;
    $('chatlog').appendChild(d); while ($('chatlog').children.length > 9) $('chatlog').firstChild.remove();
  }
  $('chatin').addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { sendChat(); e.target.blur(); }
    if (e.key === 'Escape') e.target.blur();
  });
  $('chatin').addEventListener('keyup', e => e.stopPropagation());
  function sendChat() { const el = $('chatin'); let m = el.value.trim(), ch = 'all'; if (m.startsWith('/c ')) { ch = 'clan'; m = m.slice(3); } else if (m.startsWith('/p ')) { ch = 'party'; m = m.slice(3); } if (m) act.emit('chat', { ch, m }); el.value = ''; }
  $('hotbar').addEventListener('click', e => {
    const s = e.target.closest('.slot'); if (!s) return;
    act.select(+s.dataset.s);
  });
  // drag any item onto any slot: bag, chest, or the action bar at the bottom of the screen
  let drag = null;
  document.addEventListener('dragstart', e => { const s = e.target.closest?.('.slot'); if (!s) return; drag = ref(s); pick = null; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'item'); });
  document.addEventListener('dragover', e => { if (drag && e.target.closest?.('.slot')) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } });
  document.addEventListener('drop', e => { const s = e.target.closest?.('.slot'); if (!drag || !s) return; e.preventDefault(); move(drag, ref(s)); });
  document.addEventListener('dragend', () => { drag = null; hotbar(); render(); });
  // point at (or pick) an item in the bag and press 1-8 to drop it on that action-bar slot
  let hover = null;
  $('pbody').addEventListener('mouseover', e => { const s = e.target.closest('.slot'); hover = s ? ref(s) : null; });
  function numKey(i) { if (tab !== 'bag') return; const from = hover && getIt(hover.c, hover.s) ? hover : pick; if (!from || !getIt(from.c, from.s)) return; move(from, { c: 0, s: i }); pick = null; render(); }
  const quickSlot = (list, it, from, to) => { let j = -1; for (let i = from; i < to && j < 0; i++) if (list[i] && list[i].id === it.id && stk(it) && stk(list[i]) && list[i].n < 99) j = i; for (let i = from; i < to && j < 0; i++) if (!list[i]) j = i; return j; };

  // ---------- panels ----------
  function statBox() {
    const st = calcStats(S.me.equip, S.me.skills, S.me.buff, S.me.inv[S.sel]), tool = ITEMS[S.me.inv[S.sel]?.id]?.tool, cl = CLASSES[tool], b = S.me.buff && S.me.buff.until > Date.now() ? S.me.buff : null;
    const left = Math.max(0, (S.me.recallAt || 0) - Date.now()), row = (i, n, v) => `<span>${li(i)}${n}<b>${v}</b></span>`;
    return `<div class="statbox"><div class="cls">${cl ? cl[2] : li('compass')}<div><b>${cl ? cl[0] : 'Adventurer'}, level ${combatLevel(S.me.skills)}</b><small>${cl ? `${cl[1]}. ${cl[3]} (<kbd>${act.padUI() ? 'B' : 'Q'}</kbd>) every ${ABIL_CD[tool]} s` : 'Hold a sword, spear, bow or staff to pick a class'}</small></div></div>
      <div class="st">${row('heart', 'Health', st.hp)}${row('shield', 'Armor', st.arm + '%')}${st.block ? row('shield', 'Block', st.block + '%') : ''}${row('swords', 'Power', '+' + st.pow + '%')}${row('heart-pulse', 'Healing', '+' + st.mend + '%')}${row('sparkles', 'Mana regen', '+' + st.mreg + '%')}${row('zap', 'Energy regen', '+' + st.ereg + '%')}</div>
      ${st.set ? `<p class="gain">${SET_BONUS[st.set][2]}</p>` : ''}${b ? `<p class="gain">${ITEMS[b.id].i} ${ITEMS[b.id].n}: ${Math.ceil((b.until - Date.now()) / 60000)} min left</p>` : ''}
      <button class="small" data-act="recall" ${left ? 'disabled' : ''}>${li('house')}Return home${left ? ` in ${Math.ceil(left / 60000)} min` : ''}</button></div>`;
  }
  const upCost = up => Object.entries(up).map(([k, n]) => `${ITEMS[k].i}${n}`).join(' ');
  const stackBtn = t => `<button class="small" data-act="stackNear">${li('arrow-down-to-line')}${t}</button>`;
  const tidyBtn = () => `<button class="small" data-act="tidy" data-tip="<b>Tidy the whole house (Z)</b>Materials from your bag, chests and stations go to the station that uses them. The rest is sorted over your chests by type. Gear, tools, meals and potions stay in your bag">${li('boxes')}Tidy the house</button>`;
  function boxHead() {       // header for the open chest or station storage
    const c = S.chest, d = STRUCTS[c.t], up = d.store && UPGRADE[(c.tier || 1) + 1];
    return `<h3>${d.i}${c.t === 'chest' ? 'Chest' : `${d.n} storage, tier ${c.tier || 1}`} <small>${c.t === 'chest' ? 'Right-click moves an item across' : 'Things kept here are used when you craft nearby'}</small></h3>
      <div class="row">${stackBtn('Stack matching items')}<button class="small" data-act="sort" data-c="1">${li('arrow-down-wide-narrow')}Sort</button>${tidyBtn()}${up ? `<button class="small" data-act="upgrade" data-tip="Adds 5 storage slots and unlocks tier ${(c.tier || 1) + 1} recipes">${li('arrow-up')}Upgrade to tier ${(c.tier || 1) + 1}: ${upCost(up)}</button>` : ''}</div>
      <div class="grid eight">${c.inv.map((it, i) => slot(it, 1, i)).join('')}</div>`;
  }
  function bag() {
    const sel = pick ? getIt(pick.c, pick.s) : null, d = sel && ITEMS[sel.id];
    const usable = d && pick.c === 0 && (d.food || d.heal || d.slot || d.learn || d.tool === 'water');
    return `<div class="cols"><div>
      ${S.chest ? boxHead() : ''}
      <h3>Bag <small>${S.me.inv.length - 8} slots${S.me.equip.bag ? '' : '. Craft a satchel for more'}</small></h3>
      <div class="row"><button class="small" data-act="sort" data-c="0">${li('arrow-down-wide-narrow')}Sort</button>${S.chest ? '' : stackBtn('Stack into nearby chests')}${tidyBtn()}</div>
      <div class="grid eight">${S.me.inv.slice(8).map((it, i) => slot(it, 0, i + 8)).join('')}</div>
      <h3>Action bar <small>Drag items here, or point at one and press 1 to 8</small></h3>
      <div class="grid eight">${S.me.inv.slice(0, 8).map((it, i) => slot(it, 0, i, 'hb', i + 1)).join('')}</div>
      <div class="info">${d ? `${d.i}<div class="grow"><b ${sel.q ? `style="color:${QUAL[sel.q][1]}"` : ''}>${esc(nameOf(sel))}${sel.n > 1 ? ` ×${sel.n}` : ''}</b>${enchLine(sel)}<small>${describe(d, sel)}</small></div>${usable ? `<button class="pri" data-act="use">${d.slot ? 'Wear' : d.learn ? 'Learn' : d.food ? 'Eat' : 'Use'}</button>` : ''}${pick.c === 2 ? '<button data-act="unequip">Take off</button>' : ''}${pick.c === 0 ? `<button class="danger" data-act="trash">${li('trash-2')}Throw away</button>` : ''}` : '<div class="grow"><small>Click an item to see what it is and use it. Drag to move it. Shift-click jumps it between bag and action bar. Right-click eats food or wears gear.</small></div>'}</div>
    </div><div><h3>Wearing</h3><div class="eq">${[['head', 'Head'], ['chest', 'Chest'], ['legs', 'Legs'], ['offhand', 'Off hand'], ['bag', 'Bag']].map(([k, n]) => `<div>${slot(S.me.equip[k], 2, k)}<small>${n}</small></div>`).join('')}</div>${statBox()}
    <h3>Skills <small>Level up by doing</small></h3>${Object.entries(SKILLS).map(([k, v]) => { const s = S.me.skills[k], x = s.l >= MAX_LVL ? 100 : 100 * s.x / xpNeed(s.l); return `<div class="skill" data-tip="<b>${v.n}, level ${s.l}</b>${esc(v.d)}<small>${s.l >= MAX_LVL ? 'Highest level' : `${Math.floor(s.x)} of ${xpNeed(s.l)} XP to level ${s.l + 1}`}</small>">${v.i}<span>${v.n}</span><div class="meter"><i style="width:${x}%"></i></div><b>${s.l}</b></div>`; }).join('')}</div></div>`;
  }
  const have = k => count(k) + (S.stock[k] || 0);        // crafting also uses what is in nearby chests and stations
  const ings = (o, f) => `<div class="ings">${Object.entries(o).map(([k, n]) => `<span class="ing ${f(k) >= n ? 'ok' : 'no'}">${ITEMS[k].i}${ITEMS[k].n} <em>${f(k)}/${n}</em></span>`).join('')}</div>`;
  function craft() {
    const near = act.stations(), box = S.chest && S.chest.t !== 'chest' ? S.chest : null, bd = box && STRUCTS[box.t], up = box && UPGRADE[(box.tier || 1) + 1];
    let h = box ? `<h3>${bd.i}${bd.n} storage, tier ${box.tier || 1} <small>Right-click takes an item out</small></h3>
      <div class="row"><button class="small" data-act="tab" data-t="bag">${li('backpack')}Open with my bag</button>${stackBtn('Stack matching items')}${tidyBtn()}${up ? `<button class="small" data-act="upgrade">${li('arrow-up')}Upgrade to tier ${(box.tier || 1) + 1}: ${upCost(up)}</button>` : ''}</div>
      <div class="grid">${box.inv.map((it, i) => slot(it, 1, i)).join('')}</div>` : '';
    // At a station you see that station's recipes; anywhere else only the hand-made basics plus any station you are standing at.
    const at = box ? STRUCTS[box.t].station : null, all = Object.keys(STATION_NAMES);
    const show = at ? [at, null] : [null], away = at ? [] : all;       // station recipes only appear when you use that station
    for (const st of show) {
      const tier = st ? near[st] || 0 : 9;
      h += `<h3>${st ? `${STRUCTS[st].i}${STATION_NAMES[st]}` : 'Made by hand'} <small>${st ? `Tier ${tier}` : 'Uses your bag first, then chests and stations close by'}</small></h3><div class="recs">`;
      for (const r of RECIPES.filter(r => r.station === st)) {
        const d = ITEMS[r.out], lv = S.me.skills[r.sk].l >= r.lvl, known = !r.learn || S.me.known?.[r.id], tok = tier >= (r.tier || 1), has = Object.entries(r.in).every(([k, n]) => have(k) >= n), ok = tier && tok && lv && has && known;
        const lock = !known ? 'Needs its recipe scroll, dropped by monsters' : !lv ? `Needs ${SKILLS[r.sk].n} level ${r.lvl}` : tier && !tok ? `Needs a tier ${r.tier} ${STATION_NAMES[st]}` : '';
        h += `<div class="rec ${ok ? '' : 'off'}"><span class="ic" data-tip="<b>${esc(d.n)}</b>${esc(d.gear ? (d.block ? `Shield (off hand), blocks ${d.block}% of hits` : d.slot ? `${d.mat} armor (${d.slot})` : `${CLASSES[d.tool][0]} weapon`) : describe(d))}">${d.i}</span><div><b class="nm">${esc(d.n)}${r.n > 1 ? ` ×${r.n}` : ''}</b>${lock ? `<br><small class="lockd">${li('lock')} ${lock}</small>` : d.gear ? `<br><small>${Object.entries(d.base).map(([k, v]) => `${STAT_N[k]} ${k === 'dmg' ? (v * .78).toFixed(1) + '–' + (v * 1.28 * 1.5).toFixed(1) : Math.max(1, Math.round(v * .78)) + '–' + Math.round(v * 1.28 * 1.5) + (k === 'hp' ? '' : '%')}`).join(', ')}, plus random bonus stats</small>` : d.buff ? `<br><small>${buffLine(d.buff)}</small>` : ''}${ings(r.in, have)}</div><div class="btns"><button ${ok ? 'class="pri"' : ''} data-act="craft" data-id="${r.id}" data-n="1" ${ok ? '' : 'disabled'}>Make</button><button class="small" data-act="craft" data-id="${r.id}" data-n="5" ${ok ? '' : 'disabled'}>Make 5</button></div></div>`;
      }
      h += '</div>';
    }
    if (away.length) h += `<h3>Crafting stations</h3><p class="note" style="margin:0">Walk up to one and press <kbd>${act.padUI() ? 'X' : 'E'}</kbd> to make what it can build. You place them from the Build menu.</p><div class="stns">${away.map(st => `<div class="${near[st] ? 'near' : ''}">${STRUCTS[st].i}<b>${STATION_NAMES[st]}</b><small>${near[st] ? 'Close by, ' : ''}${RECIPES.filter(r => r.station === st).length} recipes</small></div>`).join('')}</div>`;
    return h;
  }
  function who() {
    const pt = S.party, me = pt?.m.find(m => m.id === S.id), lead = pt?.leader === S.id;
    let h = clanMsg ? `<p class="msg">${esc(clanMsg)}</p>` : '';
    if (S.pinv) h += `<div class="row"><b>${esc(S.pinv.name)} invited you to a party</b><button data-act="pt" class="pri" data-op="accept">Join</button><button class="small danger" data-act="pt" data-op="decline">No thanks</button></div>`;
    if (S.tradeAsk) h += `<div class="row"><b>${esc(S.tradeAsk.name)} wants to trade</b><button data-act="tr" class="pri" data-op="accept">Trade</button><button class="small danger" data-act="tr" data-op="decline">No thanks</button></div>`;
    h += `<h3>Voice chat <small>You hear players within about 40 steps. Closer is louder</small></h3><div class="row sect"><button data-act="voice">${li(act.voiceOn() ? 'volume-2' : 'volume-x')}${act.voiceOn() ? 'Turn voice off' : 'Turn voice on'}</button><small style="color:var(--dim)">Your browser will ask to use the microphone.</small></div>`;
    h += `<h3>Party <small>Up to 5 players, shared kill XP, chat with /p</small></h3>`;
    h += pt ? pt.m.map(m => `<div class="who"><span><b>${esc(m.name)}</b> <small>Level ${m.lv}${m.id === pt.leader ? ', leader' : ''}, ${m.hp}/${m.max} health</small></span><span>${lead && m.id !== S.id ? `<button class="small danger" data-act="pt" data-op="kick" data-pid="${m.id}">Remove</button>` : ''}</span></div>`).join('') + '<div class="row"><button class="small danger" data-act="pt" data-op="leave">Leave party</button></div>' : '<p class="note sect">You are not in a party. Invite someone from the list below.</p>';
    h += `<h3>Online now <small>${S.who.length} player${S.who.length === 1 ? '' : 's'}</small></h3>`;
    for (const o of S.who) {
      const cl = CLASSES[o.w], self = o.id === S.id;
      h += `<div class="who"><span><b>${esc(o.name)}</b>${o.tag ? ` [${esc(o.tag)}]` : ''}${self ? ' (you)' : ''} <small>Level ${o.lv} ${cl ? cl[0] : 'Adventurer'}, ${esc(o.zn)}${o.party === 2 ? ', in your party' : o.party ? ', in a party' : ''}${o.voice ? ' ' + li('mic') : ''}</small></span>
        <span>${self ? '' : `${!o.party && (!pt || lead) ? `<button class="small" data-act="pt" data-op="invite" data-pid="${o.id}">Invite to party</button> ` : ''}<button class="small" data-act="tr" data-op="ask" data-pid="${o.id}" ${o.near ? '' : 'disabled data-tip="Stand next to them to trade"'}>Trade</button>`}</span></div>`;
    }
    return h;
  }
  function trade() {
    const t = S.trade; if (!t) return '<p>No trade in progress.</p>';
    const col = (list, c) => `<div class="grid">${Array.from({ length: 8 }, (_, i) => slot(list[i], c, i)).join('')}</div>`;
    return `<h3>Trading with ${esc(t.name)}</h3><div class="tradecols"><div><b>You give</b> ${t.okMe ? '<span class="okd">Accepted</span>' : ''}${col(t.mine, 3)}<small style="color:var(--dim)">Click an item here to take it back</small></div>
      <div><b>${esc(t.name)} gives</b> ${t.okThem ? '<span class="okd">Accepted</span>' : ''}${col(t.theirs, 4)}<small style="color:var(--dim)">Point at an item to see its stats</small></div></div>
      <div class="row"><button data-act="tr" class="pri" data-op="ok" ${t.okMe ? 'disabled' : ''}>Accept trade</button><button class="danger" data-act="tr" data-op="cancel">Cancel</button><small style="color:var(--dim)">Both players must accept. Changing an offer clears both accepts.</small></div>
      <h3>Your bag <small>Click an item to offer it</small></h3><div class="grid">${S.me.inv.map((it, i) => slot(t.slots.includes(i) ? null : it, 0, i)).join('')}</div>`;
  }
  // what a building piece costs, with what you have, and where to get the first thing you are short of
  const costHtml = cost => ings(cost, count);
  function costHint(d) {
    const tool = d.needs || (d.free ? null : 'hammer');
    if (tool && !count(tool)) return `You need a ${ITEMS[tool].n} in your bag. Craft one (C)`;
    const k = Object.keys(d.cost).find(k => count(k) < d.cost[k]); if (!k) return '';
    const r = RECIPES.find(r => r.out === k);
    return r ? `Make ${ITEMS[k].n} ${r.station ? `at a ${STATION_NAMES[r.station]}` : 'by hand'} (C) from ${Object.keys(r.in).map(i => ITEMS[i].n).join(' + ')}` : `Still short of ${ITEMS[k].n}`;
  }
  function build() {
    const lv = S.me.skills.building.l; let h = `<p class="note">Pick a piece, aim, and click to place it. You need a Building Hammer in your bag. Faster: press <kbd>B</kbd> while playing and choose from the bar at the bottom.</p>`;
    for (const cat of ['Camp', 'Farm', 'Building', 'Clan']) {
      h += `<h3>${{ Camp: 'Camp and crafting', Farm: 'Farm', Building: 'House pieces', Clan: 'Clan' }[cat]}</h3><div class="cards">`;
      for (const [id, d] of Object.entries(STRUCTS)) if (d.cat === cat) {
        const ok = lv >= d.lvl && Object.entries(d.cost).every(([k, n]) => count(k) >= n);
        const hint = lv >= d.lvl ? costHint(d) : '';
        h += `<div class="card ${lv >= d.lvl ? '' : 'off'} ${ok ? 'can' : ''}" data-act="build" data-id="${id}"><span class="ic">${d.i}</span><b>${esc(d.n)}</b>${lv >= d.lvl ? costHtml(d.cost) : `<small class="hint">${li('lock')} Building level ${d.lvl}</small>`}${hint ? `<small class="hint">${esc(hint)}</small>` : ''}</div>`;
      }
      h += '</div>';
    }
    return h;
  }
  function clan() {
    const c = S.clan, inv = S.invites || [];
    let h = clanMsg ? `<p class="msg">${esc(clanMsg)}</p>` : '';
    if (!c) {
      h += inv.length ? `<h3>Invitations</h3>${inv.map(i => `<div class="row"><b>${esc(i.name)} [${esc(i.tag)}]</b><button data-act="cl" data-op="accept" data-id="${i.id}">Join</button><button class="small danger" data-act="cl" data-op="decline" data-id="${i.id}">No thanks</button></div>`).join('')}` : '';
      h += `<h3>Start a clan</h3><p class="note">Clan members share chests, doors, farms and buildings, see each other on the map, get their own chat (<b>/c hello</b>) and level the clan up together.</p>
        <div class="row"><input id="clName" placeholder="Clan name" maxlength="20"><input id="clTag" placeholder="TAG" maxlength="4" style="width:80px;text-transform:uppercase"><input id="clColor" type="color" value="#2fa866" style="width:54px;height:39px;padding:3px"><button class="pri" data-act="clCreate">Create clan</button></div>`;
      return h;
    }
    const me = c.members.find(m => m.id === S.id), boss = me.role !== 'member', lead = me.role === 'leader', lvl = 1 + Math.floor(Math.sqrt(c.xp / 150));
    h += `<h3><span class="tag" style="background:${c.color}"></span> ${esc(c.name)} [${esc(c.tag)}] <small>Clan level ${lvl}, ${c.xp} clan XP, you are ${me.role}</small></h3>
      <div class="meter" style="margin-bottom:16px"><i style="width:${100 * (c.xp - 150 * (lvl - 1) ** 2) / (150 * (lvl ** 2 - (lvl - 1) ** 2))}%"></i></div>
      <div class="row"><b>Notice:</b> <span>${esc(c.motd || 'none yet')}</span>${boss ? `<input id="clMotd" placeholder="Write a clan notice" maxlength="120" style="flex:1"><button class="small" data-act="clMotd">Post</button>` : ''}</div>
      <h3>Members</h3>${c.members.map(m => `<div class="member"><span class="dot ${m.on ? 'on' : ''}"></span><span><b>${esc(m.name)}</b> <small style="color:var(--dim)">${m.role}</small></span>
        <span>${lead && m.id !== S.id ? `<button class="small" data-act="cl" data-op="role" data-pid="${m.id}" data-role="${m.role === 'officer' ? 'member' : 'officer'}">${m.role === 'officer' ? 'Make member' : 'Make officer'}</button> <button class="small" data-act="cl" data-op="role" data-pid="${m.id}" data-role="leader">Make leader</button>` : ''}</span>
        <span>${boss && m.id !== S.id && m.role !== 'leader' ? `<button class="small danger" data-act="cl" data-op="kick" data-pid="${m.id}">Remove</button>` : ''}</span></div>`).join('')}
      ${boss ? `<h3 style="margin-top:12px">Invite a player</h3><div class="row"><input id="clInv" placeholder="Their player name" maxlength="14"><button data-act="clInvite">Invite</button></div>${c.invited.length ? `<div class="row"><small style="color:var(--dim)">Waiting on:</small>${c.invited.map(i => `<span>${esc(i)} <button class="small" data-act="cl" data-op="uninvite" data-pid="${i}">${li('x')}</button></span>`).join('')}</div>` : ''}` : ''}
      <div class="row" style="margin-top:14px"><button class="danger" data-act="cl" data-op="leave">Leave clan</button></div>`;
    return h;
  }
  const K = t => t.split(' ').map(k => k === '–' ? 'to ' : `<kbd>${k.replace(/_/g, ' ')}</kbd>`).join('');
  const keys = (t, l) => `<div><h3>${t}</h3><dl>${l.map(([k, d]) => `<dt>${K(k)}</dt><dd>${d}</dd>`).join('')}</dl></div>`;
  const para = (t, ...p) => `<div><h3>${t}</h3>${p.map(x => `<p>${x}</p>`).join('')}</div>`;
  const help = () => `<div class="help">
    ${keys('Moving', [['W A S D', 'Move'], ['Shift', 'Run'], ['Space', 'Jump'], ['X', 'Sneak, animals notice you less'], ['Mouse', 'Look around. Click the game first'], ['V', 'First or third person'], ['F', 'Return home, every 30 minutes']])}
    ${keys('Doing things', [['Left_click', 'Use what you hold: swing, chop, mine, shoot, fish, eat, plant'], ['E', 'Pick up, open, drink, harvest, use stations'], ['1 – 8', 'Pick an action bar item, or use the wheel'], ['Tab', 'Target the nearest monster, again for the next'], ['Q', 'Class ability']])}
    ${keys('Menus', [['I', 'Bag and skills'], ['C', 'Craft'], ['B', 'Build'], ['G', 'Clan'], ['P', 'Players, party, trade, voice'], ['M', 'Map'], ['Enter', 'Chat'], ['Esc', 'Settings'], ['Z', 'Tidy all chests and stations in your house']])}
    ${keys('Building', [['B', 'Start or stop building'], ['1 – 6', 'Pick a type'], ['Wheel', 'Pick a piece, or Q and E'], ['Click', 'Place it where the dot points'], ['Right_click', 'Remove the piece outlined in red, half the materials back'], ['R', 'Turn'], ['F', 'Fly the camera around your house']])}
    ${para('Building tips', 'With the hammer in hand, clicking starts building and right-click takes apart the piece outlined in red.', 'Aim at the edge of a foundation, floor or roof piece to add the next one beside it. Aim at a wall to stack one on top. Roof ends close themselves.')}
    ${para('Getting started', 'Punch trees for sticks, grab loose stones and tall grass, then craft a Stone Axe. The Next step box walks you through everything.', 'Skills grow by doing the thing. Higher levels give bonus loot and unlock recipes and building pieces.')}
    ${para('Classes', 'Your class follows the weapon in your hand. <b>Sword</b>: Guardian, a tank whose Taunt pulls monsters. <b>Spear</b>: Striker, melee damage. <b>Bow</b>: Ranger, ranged damage. <b>Staff</b>: Mender, left click heals the most hurt player nearby.', 'Plate suits tanks, leather suits damage, cloth suits healers. Three pieces of one kind give a set bonus.')}
    ${para('Fighting', 'Bows and staffs use mana, swords and spears use energy. Both refill on their own, or straight away with a Mana Potion or Energy Tonic from the campfire.', 'With a monster targeted, arrows fly straight to it while it is in range and not behind a hill.', 'Name colors show how tough a monster is: grey far weaker, green 2 levels below, blue 1 below, white your level, yellow 1 above, red dangerous. They get tougher, and drop better loot, farther from the starting meadow.', 'Red tents on the map are <b>orc camps</b>. They pop up in random places. Fight the orcs one or two at a time from the edge, beat the chief for a sure piece of gear, and clear the whole camp for bonus XP for everyone who helped.')}
    ${para('Food, farming and night', 'Cook meat on a campfire, drink at lakes with <kbd>E</kbd>, and build a well near home.', 'Craft a hoe, place a farm plot, then hold seeds and click the plot. A full waterskin makes it grow faster.', 'Wolves roam the deep woods after dark but never come near a campfire or torch post. A bed sets where you wake up, and you keep all your things if you get knocked out.')}
    ${keys('Controller', [['Left_stick', 'Move'], ['Right_stick', 'Look'], ['A', 'Jump'], ['X', 'Pick up or use'], ['RT', 'Use held item, hold to keep going'], ['LB RB', 'Action bar'], ['LT', 'Target a monster, hold to sneak'], ['L3 R3', 'Run, first person'], ['Y', 'Bag'], ['D-pad', 'Up craft, right build, left clan, down map'], ['Start', 'Settings']])}
    ${keys('Controller in menus', [['D-pad', 'Move the highlight'], ['A', 'Choose. On an item, then on another slot, moves it'], ['X', 'Eat, wear or quick-move'], ['LB RB', 'Switch page'], ['B', 'Close'], ['RT X Y B', 'While building: place, turn, remove, done'], ['View', 'Chat']])}
    </div><div class="row" style="margin-top:24px"><button data-act="tab" data-t="menu">${li('settings')}Settings and log out</button></div>`;

  function menu() {
    const c = act.cfg, row = (label, body, note = '') => `<div class="mrow"><b>${label}</b><span>${body}${note ? `<small>${note}</small>` : ''}</span></div>`;
    const step = (k, val, lvl) => `<button class="step" data-act="cfg" data-k="${k}" data-d="-1" aria-label="Less">${li('minus')}</button><div class="lvl"><i style="width:${lvl}%"></i></div><button class="step" data-act="cfg" data-k="${k}" data-d="1" aria-label="More">${li('plus')}</button><span class="val">${val}</span>`;
    const seg = (a, list, cur, k = '') => `<div class="seg">${list.map(([v, n]) => `<button data-act="${a}" data-k="${k}" data-v="${v}" class="${String(v) === String(cur) ? 'on' : ''}">${n}</button>`).join('')}</div>`, onoff = [['true', 'On'], ['false', 'Off']];
    return `<div class="menu"><div class="row" style="margin-bottom:22px"><button data-act="resume" class="pri">${li('play')}Back to game</button><button data-act="tab" data-t="help">${li('circle-help')}Controls and help</button><button class="danger" style="margin-left:auto" data-act="logout">${li('log-out')}Log out</button></div>
      <h3>Picture</h3>
      ${row('Graphics', seg('gfx', Object.entries(act.gfxNames), act.gfxMode()), 'Realistic needs a good graphics card')}
      ${row('Show my own name', seg('opt', onoff, c.myName !== false, 'myName'))}
      ${row('Show frame rate', seg('opt', onoff, !!c.fps, 'fps'))}
      <h3 style="margin-top:26px">Sound</h3>
      ${row('Mute everything', seg('opt', onoff, !!c.mute, 'mute'))}
      ${row('Music', step('music', c.music ? c.music + '%' : 'Off', c.music))}
      ${row('Nature sounds', step('amb', (c.amb ?? 70) ? (c.amb ?? 70) + '%' : 'Off', c.amb ?? 70), 'Wind, water, birds, fire')}
      ${row('Sound effects', step('vol', c.vol ? c.vol + '%' : 'Off', c.vol))}
      ${row('Voice chat', `<button class="small" data-act="voice">${li(act.voiceOn() ? 'volume-2' : 'volume-x')}${act.voiceOn() ? 'Turn off' : 'Turn on'}</button>`, 'Talk to players near you')}
      ${row('Microphone', `<button class="small" data-act="mic">${li('mic')}${esc(act.micName())}</button>`, 'Click for the next one')}
      <h3 style="margin-top:26px">Controls</h3>
      ${row('Mouse look speed', step('sens', c.sens + '%', c.sens / 3))}
      ${row('Controller look speed', step('padSens', c.padSens + '%', c.padSens / 3))}
      ${row('Look up and down', seg('opt', [['false', 'Normal'], ['true', 'Inverted']], !!c.invY, 'invY'))}
      ${row('Button hints', seg('opt', [['auto', 'Automatic'], ['kb', 'Keyboard'], ['pad', 'Controller']], c.hints, 'hints'))}
      <h3 style="margin-top:26px">Sharing</h3>
      ${row('Who can use what I built', seg('perm', [['me', 'Only me'], ['clan', 'My clan'], ['party', 'Clan and party'], ['all', 'Everyone']], S.me.perm || 'clan'))}
      <p class="note" style="margin-top:20px">Playing as <b>${esc(S.me.name)}</b>. Your character and the world save automatically. Logging out returns to the name screen so someone else can play on this computer.</p></div>`;
  }

  function render() {
    if (!tab) return; if (tipEl && $('pbody').contains(tipEl)) hideTip();
    $('tabs').innerHTML = (S.trade ? [['trade', 'handshake', 'Trade'], ...TABS] : TABS).map(([k, i, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${li(i)}${n}</button>`).join('');
    const top = $('pbody').scrollTop;
    $('pbody').innerHTML = tab === 'bag' ? bag() : tab === 'craft' ? craft() : tab === 'build' ? build() : tab === 'clan' ? clan() : tab === 'map' ? `<canvas id="bigmap" width="1200" height="1200"></canvas><p class="legend"><span><i style="background:#5fd4ff"></i>${act.pingAt() ? 'Your marker. Click it to remove it' : 'Click the map to place a marker'}</span><span><i style="background:#fff"></i>You</span><span><i style="background:#8fe08a"></i>Your party</span><span><i style="background:#d5dad4"></i>Other players, clan-mates in clan color</span><span><i style="background:#e6b566"></i>Your bed and campfires</span><span><i style="background:#c4301f"></i>Orc camps</span></p>` : tab === 'menu' ? menu() : tab === 'who' ? who() : tab === 'trade' ? trade() : help();
    $('pbody').scrollTop = top;
    if (tab === 'map') { const c = $('bigmap'); act.drawMap(c); c.onclick = e => { const b = c.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width - .5) * SIZE, z = ((e.clientY - b.top) / b.height - .5) * SIZE, o = act.pingAt(), near = SIZE / b.width * 16; act.ping(o && Math.abs(o.x - x) < near && z - o.z < near * .6 && o.z - z < near * 1.7 ? null : { x: Math.round(x), z: Math.round(z) }); render(); }; }
  }
  function enter(t) {       // things each tab needs fresh from the server
    if (t === 'craft') act.emit('stock', {}, r => { S.stock = r?.stock || {}; if (tab === 'craft') render(); });
    if (t === 'menu') act.refreshMics().then(() => { if (tab === 'menu') render(); });
    if (t === 'who') act.emit('who', {}, r => { const sig = JSON.stringify(r?.list); if (sig === whoSig) return; whoSig = sig; S.who = r?.list || []; if (tab === 'who') render(); });
  }
  setInterval(() => { if (tab === 'who' && document.activeElement?.tagName !== 'INPUT') enter('who'); }, 3000);
  function open(t) { if (tab === t) return close(); tab = t; pick = null; clanMsg = ''; $('panel').hidden = false; act.sound(t === 'map' ? 'ui_map' : 'ui_open'); document.exitPointerLock?.(); enter(t); render(); $('pbody').scrollTop = 0; }
  function close() { if (!tab) return; act.sound('ui_close'); hideTip(); if (tab === 'trade' && S.trade) act.emit('trade', { op: 'cancel' }); tab = null; pick = null; $('panel').hidden = true; if (S.chest) { S.chest = null; act.emit('closeChest'); } act.lock(); }
  $('pclose').onclick = close;
  $('tabs').addEventListener('click', e => { const t = e.target.closest('[data-tab]')?.dataset.tab; if (t && t !== tab) { act.sound(t === 'map' ? 'ui_map' : 'ui_tick'); tab = t; pick = null; enter(t); render(); $('pbody').scrollTop = 0; } });
  $('pbody').addEventListener('contextmenu', e => {
    e.preventDefault(); const s = e.target.closest('.slot'); if (!s) return; const { c, s: i } = ref(s), it = getIt(c, i); if (!it || c > 2 || tab === 'trade') return;
    if (c === 2) { const j = S.me.inv.findIndex(x => !x); if (j < 0) toast('Your bag is full', 'bad'); else move({ c, s: i }, { c: 0, s: j }); }
    else if (S.chest) { const dest = c ? S.me.inv : S.chest.inv; let j = dest.findIndex(x => x && x.id === it.id && stk(x) && stk(it) && x.n < 99); if (j < 0) j = dest.findIndex(x => !x); if (j >= 0) act.emit('invMove', { f: [c, i], t: [c ? 0 : 1, j] }); }
    else act.emit('useItem', { slot: i }, r => { if (r?.ok) act.sound(act.useSound(ITEMS[it.id])); });
    pick = null;
  });
  $('pbody').addEventListener('click', e => {
    const s = e.target.closest('.slot');
    if (s) { const { c, s: i } = ref(s), it = getIt(c, i);
      if (tab === 'trade') { if (c === 0 && it) act.emit('trade', { op: 'add', slot: i }); else if (c === 3 && it) act.emit('trade', { op: 'remove', i }); return; }
      if (e.shiftKey && it && c === 0 && !S.chest) { const j = i < 8 ? quickSlot(S.me.inv, it, 8, S.me.inv.length) : quickSlot(S.me.inv, it, 0, 8); if (j >= 0) act.emit('invMove', { f: [0, i], t: [0, j] }); else toast(i < 8 ? 'Your bag is full' : 'Your action bar is full', 'bad'); pick = null; return render(); }
      // a click only shows what the item is; dragging moves it. With a controller (no dragging) a second press moves the picked item
      if (pick && !e.isTrusted && !(pick.c === c && pick.s === i)) { move(pick, { c, s: i }); pick = null; } else pick = it && !(pick && pick.c === c && pick.s === i) ? { c, s: i } : null;
      return render(); }
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; if (!['craft', 'use', 'unequip'].includes(b.dataset.act)) act.sound('ui_tick'); const d = b.dataset, cb = r => { clanMsg = r?.err || r?.msg || ''; render(); };
    switch (d.act) {
      case 'gfx': if (d.v !== act.gfxMode()) act.setGfx(d.v); render(); break;
      case 'opt': act.setOpt(d.k, d.v === 'true' ? true : d.v === 'false' ? false : d.v); render(); break;
      case 'resume': close(); break;
      case 'cfg': act.setCfg(d.k, +d.d || 0); render(); break;
      case 'tab': tab = d.t; render(); $('pbody').scrollTop = 0; break;
      case 'logout': act.logout(); break;
      case 'use': { const di = ITEMS[S.me.inv[pick.s]?.id]; act.emit('useItem', { slot: pick.s }, r => { if (r?.ok) act.sound(act.useSound(di)); }); } pick = null; break;
      case 'trash': act.emit('trash', { slot: pick.s }); pick = null; break;
      case 'unequip': { const j = S.me.inv.findIndex(x => !x); if (j < 0) toast('Your bag is full', 'bad'); else move(pick, { c: 0, s: j }); pick = null; break; }
      case 'craft': act.emit('craft', { id: d.id, n: +d.n }, r => { if (r?.ok) { const st = RECIPES.find(q => q.id === d.id)?.station; act.sound({ anvil: 'anvil', campfire: 'potion', furnace: 'ignite', loom: 'bandage' }[st] || 'craft'); if (r.stock) S.stock = r.stock; render(); } }); break;
      case 'sort': act.emit('sort', { c: +d.c }); pick = null; break;
      case 'tidy': act.emit('tidy', {}, r => { if (r?.ok) act.sound('chest'); enter('craft'); }); pick = null; break;
      case 'stackNear': act.emit('stackNear', {}, () => enter('craft')); break;
      case 'upgrade': act.emit('upgrade', {}, r => { if (r?.err) toast(r.err, 'bad'); enter('craft'); }); break;
      case 'recall': close(); act.recall(); break;
      case 'perm': act.emit('perm', { v: d.v }); break;
      case 'voice': act.voiceToggle().then(render); break;
      case 'mic': act.nextMic().then(render); break;
      case 'pt': act.emit('party', { op: d.op, pid: d.pid }, cb); break;
      case 'tr': act.emit('trade', { op: d.op, pid: d.pid }, r => { if (d.op !== 'ok') cb(r); }); break;
      case 'build': if (!b.classList.contains('off')) { close(); act.startBuild(d.id); } break;
      case 'clCreate': act.emit('clan', { op: 'create', name: $('clName').value, tag: $('clTag').value, color: $('clColor').value }, cb); break;
      case 'clInvite': act.emit('clan', { op: 'invite', name: $('clInv').value }, cb); break;
      case 'clMotd': act.emit('clan', { op: 'motd', text: $('clMotd').value }, cb); break;
      case 'cl': if (d.op !== 'leave' || confirm('Leave your clan?')) act.emit('clan', { op: d.op, id: d.id, pid: d.pid, role: d.role }, cb); break;
    }
  });
  // one tooltip for everything that has a data-tip
  const tip = $('tip');
  function hideTip() { tipEl = null; tip.hidden = true; }
  document.addEventListener('mousemove', e => {
    const el = drag || document.pointerLockElement ? null : e.target.closest?.('[data-tip]'); if (!el) { if (tipEl) hideTip(); return; }
    if (el !== tipEl) { tipEl = el; tip.innerHTML = el.dataset.tip; tip.hidden = false; }
    const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.min(innerWidth - w - 8, e.clientX + 16) + 'px'; tip.style.top = (e.clientY + 20 + h > innerHeight - 6 ? Math.max(6, e.clientY - h - 12) : e.clientY + 20) + 'px';
  });
  document.addEventListener('mousedown', hideTip); document.addEventListener('dragstart', hideTip);
  // typing inside panel inputs must not trigger game hotkeys
  $('panel').addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') e.stopPropagation(); });

  return {
    open, close, render, toast, stam, feed, chat, hotbar, vitals, quest, numKey, costHtml, costHint, sendChat, count,
    get tab() { return tab; },
    refresh() { if (drag) return; hotbar(); quest(); const a = document.activeElement; if (tab && tab !== 'map' && !(a && a.tagName === 'INPUT' && $('panel').contains(a))) render(); },
  };
}
