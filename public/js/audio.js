// All sound: recorded effects placed in 3D, footsteps by surface, wind / water / birds / crickets / fire around you, and an orchestral
// score that follows day, night and danger. Files are in /audio (where they came from: audio/CREDITS.txt).
const BASE = '/audio/', V = '?v=1', R = Math.random, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const LOOPS = { day: 48, night: 35, wind: 40, lake: 40, fire: 26, combat: 27.826087 }, PAD = .15;       // seconds; each file repeats itself for PAD at both ends, so any window of that length loops without a gap

export function createAudio(g) {        // g: { S, me, cam, cfg, heightAt, surfaceAt, indoors, waterAt }
  const { S, cam, cfg } = g; let me = null, ac, bus, sheet, idx, shift = 0, started = false, playing = false, live = 0; const buf = {}, last = {}, lastT = {}, wait = {};
  const get = (n, type = 'arrayBuffer') => wait[n] ||= fetch(BASE + n + V).then(r => { if (!r.ok) throw new Error(n); return r[type](); });
  const load = async n => buf[n] ||= await ac.decodeAudioData((await get(n + '.mp3')).slice(0));
  get('sfx.json', 'json').catch(() => { }); get('sfx.mp3').catch(() => { });          // fetched early, so the first click already has a sound
  const G = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; };
  const ramp = (p, v, t = .3) => p.setTargetAtTime(v, ac.currentTime, t / 3);

  function levels() {
    if (!bus) return; const on = cfg.mute ? 0 : 1;
    ramp(bus.sfx.gain, on * (cfg.vol / 100) ** 1.3 * 1.35, .1); ramp(bus.amb.gain, on * ((cfg.amb ?? 70) / 100) ** 1.3 * 1.5, .1); ramp(bus.mus.gain, on * (cfg.music / 100) ** 1.4 * 1.5, .1);
  }
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 5; lim.attack.value = .004; lim.release.value = .22; lim.knee.value = 8; lim.connect(G(.8, ac.destination));
    bus = { sfx: G(0, lim), amb: null, mus: G(0, lim) };
    const roof = ac.createBiquadFilter(); roof.type = 'lowpass'; roof.frequency.value = 18000; roof.Q.value = .4; roof.connect(lim); bus.roof = roof; bus.amb = G(0, roof);        // inside a house the outdoors is muffled
    // open-air echo: a short, dark tail with a few reflections off trees
    const n = ac.sampleRate * 1.5 | 0, ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / ac.sampleRate; lp += ((R() * 2 - 1) - lp) * (.12 + .5 * Math.exp(-t * 5)); d[i] = lp * Math.exp(-t * 4.6) * smooth(0, .03, t); } for (let k = 0; k < 9; k++) d[(.018 + R() * .16) * ac.sampleRate | 0] += (.5 - k * .04) * (R() < .5 ? -1 : 1); }
    const cv = ac.createConvolver(); cv.buffer = ir; bus.rev = G(.5, cv); cv.connect(bus.sfx); levels();
    Promise.all([get('sfx.json', 'json'), get('sfx.mp3').then(b => ac.decodeAudioData(b.slice(0)))]).then(([j, b]) => { const d = b.getChannelData(0); let k = 0; for (let i = 0; i < .35 * b.sampleRate; i++) if (Math.abs(d[i]) > Math.abs(d[k])) k = i; shift = k / b.sampleRate - .1; idx = j; sheet = b; }).catch(e => console.warn('sounds', e.message));       // a click at 0.1 s measures the decoder's own delay
  }

  // ---------- effects ----------
  // o: at [x, y, z] in the world (left out = your own, right here), v volume, r pitch, d delay in seconds
  function play(k, o = {}) {
    if (!sheet || !idx[k] || ac.state !== 'running' || live > 36) return; const now = performance.now(); if (now - (lastT[k] || 0) < (o.gap ?? 45)) return;
    let dist = 0; if (o.at) { if (!me) return; dist = Math.hypot(o.at[0] - me.x, o.at[1] - me.y, o.at[2] - me.z); if (dist > (o.far || 55)) return; } lastT[k] = now;
    const list = idx[k]; let i = R() * list.length | 0; if (i === last[k] && list.length > 1) i = (i + 1) % list.length; last[k] = i;        // never the same take twice in a row
    const s = ac.createBufferSource(), v = ac.createGain(); s.buffer = sheet; s.playbackRate.value = (o.r || 1) * (.95 + R() * .1); v.gain.value = (o.v ?? 1) * (.86 + R() * .24); s.connect(v); let out = v;
    if (o.at) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 18000 / (1 + (dist / 16) ** 1.7); v.connect(f); out = place(o.at, o.ref || 5); f.connect(out); }      // far sounds lose their edge
    out.connect(bus.sfx); if (!o.dry) { const w = G(o.at ? .35 + Math.min(.5, dist / 60) : .22, bus.rev); out.connect(w); }
    live++; s.onended = () => { live--; out.disconnect(); v.disconnect(); }; s.start(ac.currentTime + (o.d || 0), Math.max(0, list[i][0] + shift - .004), list[i][1] + .03);
  }
  function place(p, ref) { const n = ac.createPanner(); n.panningModel = 'equalpower'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = 1.25; n.maxDistance = 90; n.positionX.value = p[0]; n.positionY.value = p[1]; n.positionZ.value = p[2]; return n; }
  let stingT = -1e9;
  async function sting(n, v = 1) { if (!ac || cfg.mute) return; try { const b = await load('s_' + n), s = ac.createBufferSource(); s.buffer = b; s.connect(G(v, bus.sfx)); s.start(); stingT = performance.now(); if (cur) { const p = cur.gain.gain, t = ac.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(cur.vol * .3, t, .1); p.setTargetAtTime(cur.vol, t + b.duration * .8, .8); } } catch { } }      // the score steps back for it

  // ---------- music ----------
  let cur = null, nextT = 0, turn = 0, fightT = -1e9, war = null; const FILES = { theme: 1, day1: 1, day2: 1, night: 1 };
  function track(n) {
    const el = new Audio(BASE + n + '.mp3' + V); el.crossOrigin = 'anonymous'; const gain = G(0, bus.mus); ac.createMediaElementSource(el).connect(gain);
    const t = cur = { n, el, gain, vol: FILES[n] }; el.onended = () => { if (cur === t) { cur = null; nextT = performance.now() + 22000 + R() * 38000; } gain.disconnect(); };        // a quiet stretch between pieces, just the world
    el.play().then(() => ramp(gain.gain, t.vol, 1.2)).catch(() => { if (cur === t) { cur = null; nextT = performance.now() + 4000; } });
  }
  function fade(t, s) { if (!t) return; ramp(t.gain.gain, 0, s); setTimeout(() => { t.el.pause(); t.el.removeAttribute('src'); t.gain.disconnect(); }, s * 1000 + 400); if (cur === t) cur = null; }
  const isNight = () => S.time < .21 || S.time > .8;
  async function director(now) {
    const fight = playing && now - fightT < 9000;
    if (fight && !war) { war = { on: true }; try { const b = await load('combat'), s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LOOPS.combat; war.gain = G(0, bus.mus); s.connect(war.gain); s.start(0, PAD); war.src = s; ramp(war.gain.gain, .9, 1.2); if (cur) fade(cur, 1.6); } catch { war = null; } return; }
    if (war?.src && !fight) { const w = war; war = null; ramp(w.gain.gain, 0, 4); setTimeout(() => { w.src.stop(); w.gain.disconnect(); }, 6000); nextT = now + 14000; }
    if (war || cur || now < nextT || cfg.mute || !cfg.music) return;
    if (!playing) { track('theme'); return; }
    track(isNight() ? 'night' : ['day1', 'day2', 'theme'][turn++ % 3]);
  }
  const danger = () => { fightT = performance.now(); };

  // ---------- the world around you ----------
  const bed = {}, fires = []; let slow = 0, birdT = 3, nightT = 5, wat = null;
  async function loopBed(n) { bed[n] = { gain: G(0, bus.amb) }; const p = bed[n].pan = ac.createStereoPanner(); p.connect(bed[n].gain); try { const b = await load('a_' + n), s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LOOPS[n]; s.connect(p); s.start(0, PAD + R() * LOOPS[n]); } catch { } }
  async function fireVoice() { const f = { gain: G(0, bus.amb), pan: null, id: null }; f.pan = place([0, -999, 0], 3); f.pan.rolloffFactor = 1.6; f.pan.connect(f.gain); fires.push(f); try { const b = await load('a_fire'), s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LOOPS.fire; s.playbackRate.value = .94 + R() * .12; s.connect(f.pan); s.start(0, PAD + R() * LOOPS.fire); } catch { } }
  function around() {
    const day = smooth(.2, .28, S.time) * (1 - smooth(.74, .82, S.time)), h = me.y, inn = g.indoors(), high = smooth(9, 26, h), t = performance.now() / 1000, gust = .5 + .28 * Math.sin(t * .23) + .22 * Math.sin(t * .61 + 1.3);
    ramp(bus.roof.frequency, inn ? 1100 : 18000, .6);
    const set = (n, v) => bed[n] && ramp(bed[n].gain.gain, v, 1.6); set('day', day * (1 - high * .7) * .42); set('night', (1 - day) * (1 - high) * .5); set('wind', (.12 + .5 * high) * (.45 + gust));
    // the nearest shore, heard from its own side
    let bd = 60, ba = 0; for (let a = 0; a < 12; a++) for (const d of [0, 4, 9, 15, 23, 33, 45]) { if (d >= bd) break; const an = a * Math.PI / 6; if (g.waterAt(me.x + Math.sin(an) * d, me.z + Math.cos(an) * d)) { bd = d; ba = an; break; } }
    set('lake', bd < 60 ? (1 - bd / 52) ** 1.7 * .6 : 0); if (bed.lake) { const rel = Math.atan2(Math.sin(ba), Math.cos(ba)), right = Math.sin(rel) * Math.cos(cam.yaw) - Math.cos(rel) * Math.sin(cam.yaw); ramp(bed.lake.pan.pan, bd < 5 ? 0 : clamp(right * .75, -.75, .75), .8); }
    // campfires, torches and furnaces: the three nearest crackle
    const near = []; for (const s of S.structs.values()) if (s.t === 'campfire' || s.t === 'torch_post' || s.t === 'furnace') { const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < 32) near.push([d, s]); } near.sort((a, b) => a[0] - b[0]);
    fires.forEach((f, i) => { const s = near[i]?.[1]; ramp(f.gain.gain, s ? (s.t === 'torch_post' ? .3 : .8) : 0, .5); if (s && f.id !== s.id) { f.id = s.id; f.pan.positionX.value = s.x; f.pan.positionY.value = s.y + (s.t === 'torch_post' ? 1.8 : .4); f.pan.positionZ.value = s.z; } if (!s) f.id = null; });
    // single birds by day, crickets and small things by night, each somewhere different
    const spot = (a, b) => { const an = R() * 6.283, d = a + R() * (b - a); return [me.x + Math.sin(an) * d, me.y + 2 + R() * 7, me.z + Math.cos(an) * d]; };
    if ((birdT -= .25) < 0) { birdT = 2.5 + R() * 7; if (day > .4 && high < .6 && !inn) play('bird', { at: spot(9, 32), v: .5, r: .86 + R() * .3, ref: 8 }); }
    if ((nightT -= .25) < 0) { nightT = 3 + R() * 6; if (day < .3 && high < .6 && !inn) play('cricket', { at: spot(6, 20), v: .5, r: .92 + R() * .18, ref: 7 }); }
    // animals: calm ones call now and then, hunters growl as they come
    for (const a of S.animals.values()) {
      const p = a.g.position, d = Math.hypot(p.x - me.x, p.z - me.z); if (d > 30) continue; const T = { wolf: 'wolf_growl', bear: 'bear_growl', spider: 'spider_hiss', boar: 'boar_grunt', fowl: 'hen', deer: 'deer', orc: 'boar_grunt', orc_chief: 'bear_growl' }[a.t], orc = a.t.startsWith('orc'); if (!T) continue;
      const hunter = a.t === 'wolf' || a.t === 'bear' || a.t === 'spider' || orc, closing = hunter && a.spd > 3 && d < 24; a.callT = (a.callT ?? R() * 14) - .25;
      if (closing && d < 13) danger(); if (closing && a.callT > 5) a.callT = R() * 1.5;
      if (a.callT < 0) { a.callT = closing ? 2.5 + R() * 3 : 12 + R() * 22; play(T, { at: [p.x, p.y + .6, p.z], v: closing ? 1.2 : .65, ref: 6, r: orc ? .64 : a.L > 9 ? .86 : 1 }); }
    }
  }

  // ---------- feet ----------
  const STEP = { grass: 'st_grass', wood: 'st_wood', stone: 'st_stone', sand: 'st_sand', snow: 'st_snow', water: 'st_water' }; let air = 0, foot = 0, px = null, pz = 0, wasSwim = false, swimT = 0;
  function feet(dt) {
    if (px == null) { px = me.x; pz = me.z; } let d = Math.hypot(me.x - px, me.z - pz); px = me.x; pz = me.z; if (d > 3) d = 0; const sp = d / Math.max(dt, .001), swim = me.mode === 4;
    if (swim) { if (!wasSwim) play('splash', { v: .9 }); swimT += dt * (sp > 1 ? 1 : .35); if (swimT > 1.05) { swimT = 0; play('swim', { v: .8 }); } wasSwim = true; air = 0; return; } wasSwim = false;
    const srf = g.surfaceAt(me.x, me.y, me.z);
    if (!me.grounded) { if (!air && me.vy > 4) play('jump', { v: .7 }); air += dt; return; }
    if (air > .32) { play(srf === 'water' ? 'splash' : 'land', { v: clamp(air * 1.1, .4, 1) }); play(STEP[srf], { v: .9 }); foot = 0; } air = 0;
    foot += d; const quiet = S.sneak; if (sp > .8 && foot > (quiet ? 1.05 : sp > 7 ? 2.25 : 1.75)) { foot = 0; play(STEP[srf], { v: quiet ? .3 : sp > 7 ? 1.15 : .85 }); }
    // everyone and everything else nearby
    const other = (o, p, len, k, v, r) => { const q = o.ft ||= { x: p.x, z: p.z, n: 0 }; const m = Math.hypot(p.x - q.x, p.z - q.z); q.x = p.x; q.z = p.z; if (m > 3) return; q.n += m; if (q.n > len) { q.n = 0; if (Math.hypot(p.x - me.x, p.z - me.z) < 26) play(k || STEP[g.surfaceAt(p.x, p.y, p.z)], { at: [p.x, p.y, p.z], v, r, ref: 4, far: 26, gap: 20 }); } };
    for (const p of S.players.values()) other(p, p.char.position, 1.8, null, .9);
    for (const a of S.animals.values()) { const p = a.g.position; if (Math.abs(p.x - me.x) > 26 || Math.abs(p.z - me.z) > 26) { a.ft = null; continue; } const m = a.ft ? Math.hypot(p.x - a.ft.x, p.z - a.ft.z) / Math.max(dt, .001) : 0; a.spd = (a.spd || 0) * .9 + Math.min(12, m) * .1; const k = { bear: [1.3, 1.1, .7], deer: [1.5, .6, 1.05], boar: [1, .7, .95], wolf: [1.5, .5, 1.1], orc: [1.4, 1, .8], orc_chief: [1.4, 1.2, .7] }[a.t]; if (k) other(a, p, k[0], 'st_grass', k[1], k[2]); else a.ft = { x: p.x, z: p.z, n: 0 }; }
  }

  function begin() {       // you are in the world
    playing = true; me = g.me; init(); if (!ac || started) return; started = true;
    ['day', 'wind', 'night', 'lake'].forEach(loopBed); for (let i = 0; i < 3; i++) fireVoice(); ['level', 'quest', 'zone', 'down'].forEach(n => load('s_' + n).catch(() => { }));
  }
  function update(dt) {
    if (!ac || ac.state !== 'running') return; const L = ac.listener, fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    if (playing) {
      if (L.positionX) { L.positionX.value = me.x; L.positionY.value = me.y + 1.6; L.positionZ.value = me.z; L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
      else { L.setPosition(me.x, me.y + 1.6, me.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
      feet(dt);
    }
    if ((slow += dt) > .25) { slow = 0; if (playing && started) around(); director(performance.now()); }
  }
  return { play, sting, init, begin, update, levels, danger, get info() { return { state: ac?.state, sheet: !!sheet, shift, live, music: war?.src ? 'combat' : cur?.n || null, loaded: Object.keys(buf), beds: Object.fromEntries(Object.entries(bed).map(([k, b]) => [k, +b.gain.gain.value.toFixed(3)])), fires: fires.map(f => f.id), last: { ...lastT } }; } };
}
