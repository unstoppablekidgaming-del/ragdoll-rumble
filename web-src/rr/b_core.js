'use strict';
/* ================================================================
   RAGDOLL RUMBLE  -  single-file local brawler
   ================================================================ */
// ---------------- utils ----------------
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const sgn = v => v < 0 ? -1 : v > 0 ? 1 : 0;
const approach = (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d);
const easeOut = t => 1 - Math.pow(1 - t, 3);
function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
function hexRgb(h) { if (h[0] === 'r') { const m = h.match(/[\d.]+/g); return [+m[0], +m[1], +m[2]]; } h = h.replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
const _mixCache = new Map();
function mix(h, t, amt) {
  const k = h + t + amt.toFixed(2); let r = _mixCache.get(k); if (r) return r;
  const a = hexRgb(h), b = hexRgb(t);
  r = 'rgb(' + Math.round(lerp(a[0], b[0], amt)) + ',' + Math.round(lerp(a[1], b[1], amt)) + ',' + Math.round(lerp(a[2], b[2], amt)) + ')';
  _mixCache.set(k, r); return r;
}
const shade = (h, amt) => amt > 0 ? mix(h, '#ffffff', amt) : mix(h, '#000000', -amt);
function rgba(h, a) { const c = hexRgb(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
function segRect(x1, y1, x2, y2, rx, ry, rw, rh) {
  const dx = x2 - x1, dy = y2 - y1; let tmin = 0, tmax = 1, nx = 0, ny = 0;
  if (Math.abs(dx) < 1e-9) { if (x1 < rx || x1 > rx + rw) return null; }
  else { let t1 = (rx - x1) / dx, t2 = (rx + rw - x1) / dx, n = -1; if (t1 > t2) { const q = t1; t1 = t2; t2 = q; n = 1; } if (t1 > tmin) { tmin = t1; nx = n; ny = 0; } if (t2 < tmax) tmax = t2; if (tmin > tmax) return null; }
  if (Math.abs(dy) < 1e-9) { if (y1 < ry || y1 > ry + rh) return null; }
  else { let t1 = (ry - y1) / dy, t2 = (ry + rh - y1) / dy, n = -1; if (t1 > t2) { const q = t1; t1 = t2; t2 = q; n = 1; } if (t1 > tmin) { tmin = t1; nx = 0; ny = n; } if (t2 < tmax) tmax = t2; if (tmin > tmax) return null; }
  if (nx === 0 && ny === 0) { const l = Math.hypot(dx, dy) || 1; nx = -dx / l; ny = -dy / l; }
  return { t: tmin, nx, ny };
}
function segCircle(x1, y1, x2, y2, cx, cy, r) {
  const dx = x2 - x1, dy = y2 - y1, fx = x1 - cx, fy = y1 - cy;
  const a = dx * dx + dy * dy, b = 2 * (fx * dx + fy * dy), c = fx * fx + fy * fy - r * r;
  if (c < 0) return 0; if (a < 1e-9) return null;
  const disc = b * b - 4 * a * c; if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a); return t >= 0 && t <= 1 ? t : null;
}
function ptSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy; let t = l ? ((px - x1) * dx + (py - y1) * dy) / l : 0; t = clamp(t, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

// ---------------- settings ----------------
const COLORS = [
  { n: 'YELLOW', c: '#ffc81e' }, { n: 'BLUE', c: '#3d8cff' }, { n: 'RED', c: '#ff3c3c' }, { n: 'GREEN', c: '#4ccf3a' },
  { n: 'PURPLE', c: '#b56bff' }, { n: 'ORANGE', c: '#ff9a2e' }, { n: 'PINK', c: '#ff6bd0' }, { n: 'WHITE', c: '#eef2f6' }
];
const DEFAULT_SET = {
  mode: 'versus', gore: 'extreme', chunks: true, look: 'minimal', titan: true, bomb: true, winScore: 5, crate: 1, hp: 100, cpu: 0, slowmo: true, killcam: 'final', impact: true, shake: 1, volume: 0.6, fx: 1, order: 'cycle', hud: true,
  slots: [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ mode: i === 0 ? 'k1' : i === 1 ? 'k2' : 'off', color: i })),
  wOff: {}, mOff: {}
};
let SET;
try { SET = Object.assign(JSON.parse(JSON.stringify(DEFAULT_SET)), JSON.parse(localStorage.getItem('rr_settings') || '{}')); } catch (e) { SET = JSON.parse(JSON.stringify(DEFAULT_SET)); }
// 8 fighters: older saved settings had 4 slots
while (SET.slots.length < 8) { const used = SET.slots.map(s => s.color); SET.slots.push({ mode: 'off', color: Math.max(0, COLORS.findIndex((c, i) => !used.includes(i))) }); }
SET.slots.length = 8;
function saveSet() { try { localStorage.setItem('rr_settings', JSON.stringify(SET)); } catch (e) { } }

// ---------------- input ----------------
const keys = new Set();
const SCHEMES = {
  k1: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], jump: ['KeyW', 'Space', 'KeyQ'], down: ['KeyS'], attack: ['KeyF', 'KeyC', 'Mouse0'], block: ['KeyG', 'KeyV', 'ShiftLeft', 'Mouse2'], throw: ['KeyB', 'KeyT'], kick: ['KeyX', 'Mouse1'], upper: ['KeyE'] },
  k2: { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], jump: ['ArrowUp'], down: ['ArrowDown'], attack: ['KeyK', 'Period', 'Numpad1', 'Numpad0'], block: ['KeyL', 'Slash', 'Numpad2', 'NumpadDecimal'], kick: ['KeyJ', 'Numpad3'], upper: ['KeyI', 'Numpad5'] }
};
const BLOCK_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'Period', 'Quote']);
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'text') { if (e.code === 'Enter' || e.code === 'Escape') e.target.blur(); return; }
  if (BLOCK_KEYS.has(e.code) && e.target === document.body) e.preventDefault();
  keys.add(e.code); Snd.unlock(); onGlobalKey(e);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
addEventListener('pointerdown', () => Snd.unlock());
// mouse: left click attacks, right click blocks, the pointer aims weapons
const MOUSE = { x: 0, y: 0, on: false };
addEventListener('mousemove', e => { MOUSE.x = e.clientX; MOUSE.y = e.clientY; if (e.target && e.target.id === 'c') MOUSE.on = true; });
addEventListener('mousedown', e => { if (!e.target || e.target.id !== 'c') return; MOUSE.on = true; MOUSE.x = e.clientX; MOUSE.y = e.clientY; if (e.button === 0) keys.add('Mouse0'); else if (e.button === 2) keys.add('Mouse2'); else if (e.button === 1) keys.add('Mouse1'); e.preventDefault(); });
addEventListener('mouseup', e => { if (e.button === 0) keys.delete('Mouse0'); else if (e.button === 2) keys.delete('Mouse2'); else if (e.button === 1) keys.delete('Mouse1'); });
addEventListener('contextmenu', e => { if (e.target && e.target.id === 'c') e.preventDefault(); });
function myPlayer() {
  if (typeof G === 'undefined' || !G.players) return null;
  if (typeof NET !== 'undefined' && NET.role === 'client') return G.players.find(p => p.idx === NET.mySlot) || null;
  return G.players.find(p => p.mode === 'kb') || null;
}
function mouseAim(s) {
  if (!MOUSE.on || !G.cam) return;
  const p = myPlayer(); if (!p || !p.alive || !p.weapon || p.weapon.kind === 'melee') return; // fists and melee hit the way you walk
  const z = G.cam.z || 1, wx = (MOUSE.x - VW / 2) / z + G.cam.x, wy = (MOUSE.y - VH / 2) / z + G.cam.y;
  const dx = wx - p.x, dy = wy - (p.y - 50), d = Math.hypot(dx, dy); if (d < 4) return;
  s.aim = true; s.ax = dx / d; s.ay = dy / d;
}
const gpBtn = (gp, i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.4));
function readInput(mode) {
  const s = { left: 0, right: 0, up: 0, jump: 0, down: 0, attack: 0, block: 0, throw: 0, kick: 0, upper: 0, aim: false, ax: 0, ay: 0 };
  if (mode === 'kb') { // one player: WASD or arrows, plus any gamepad
    for (const sc of ['k1', 'k2']) { const m = SCHEMES[sc]; for (const k in m) if (m[k].some(c => keys.has(c))) s[k] = 1; }
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < 4; i++) if (gps && gps[i]) { const g = readInput('pad' + i); for (const k of ['left', 'right', 'up', 'jump', 'down', 'attack', 'block', 'throw', 'kick', 'upper']) if (g[k]) s[k] = 1; if (g.aim) { s.aim = true; s.ax = g.ax; s.ay = g.ay; } }
    if (!s.aim) mouseAim(s);
  } else if (mode === 'k1' || mode === 'k2') {
    const m = SCHEMES[mode]; for (const k in m) s[k] = m[k].some(c => keys.has(c)) ? 1 : 0;
  } else if (mode && mode.startsWith('pad')) {
    const gps = navigator.getGamepads ? navigator.getGamepads() : []; const gp = gps && gps[+mode[3]];
    if (gp) {
      const lx = gp.axes[0] || 0, ly = gp.axes[1] || 0;
      s.left = (lx < -0.35 || gpBtn(gp, 14)) ? 1 : 0; s.right = (lx > 0.35 || gpBtn(gp, 15)) ? 1 : 0;
      s.jump = gpBtn(gp, 0) ? 1 : 0; s.up = (ly < -0.55 || gpBtn(gp, 12)) ? 1 : 0; s.down = (ly > 0.55 || gpBtn(gp, 13)) ? 1 : 0;
      s.attack = (gpBtn(gp, 2) || gpBtn(gp, 7)) ? 1 : 0; s.block = (gpBtn(gp, 1) || gpBtn(gp, 6)) ? 1 : 0; s.kick = (gpBtn(gp, 5) || gpBtn(gp, 11)) ? 1 : 0; s.upper = (gpBtn(gp, 4) || gpBtn(gp, 10)) ? 1 : 0;
      const rx = gp.axes[2] || 0, ry = gp.axes[3] || 0;
      if (Math.hypot(rx, ry) > 0.45) { s.aim = true; s.ax = rx; s.ay = ry; }
      s.throw = gpBtn(gp, 3) ? 1 : 0; s.start = gpBtn(gp, 9);
    }
  }
  return s;
}

// ---------------- audio (synthesised) ----------------
const Snd = (() => {
  let ac = null, master = null, nb = null, muted = false;
  function unlock() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain(); master.gain.value = SET.volume;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
      master.connect(comp); comp.connect(ac.destination);
      nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
  }
  const ok = () => ac && !muted && ac.state === 'running';
  function tone(f, dur, type = 'square', vol = .2, f2 = null, delay = 0) {
    if (!ok()) return; const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .03);
  }
  function noise(dur, vol = .3, freq = 2000, type = 'lowpass', f2 = null, delay = 0, q = 1) {
    if (!ok()) return; const t = ac.currentTime + delay;
    const s = ac.createBufferSource(); s.buffer = nb;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(freq, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(master); s.start(t, Math.random() * 1.5); s.stop(t + dur + .03);
  }
  const last = {};
  function rl(n, ms) { const t = performance.now(); if (last[n] && t - last[n] < ms) return false; last[n] = t; return true; }
  const v = () => rand(.92, 1.08);
  return {
    unlock, tone, noise,
    setVol(x) { if (master) master.gain.value = x; },
    toggle() { muted = !muted; return muted; },
    shot(p = 1) { if (!rl('shot', 28)) return; noise(.08 + .09 * p, .32 * Math.min(1.6, p), 2600 + 1800 * p, 'lowpass', 260); tone(140 * v() + 40 / p, .07 + .05 * p, 'square', .09 * p, 38); if (p > 1.4) noise(.35, .2, 600, 'lowpass', 80, .02); },
    laser() { if (!rl('laser', 70)) return; tone(880 * v(), .09, 'sawtooth', .05, 620); },
    zap() { noise(.18, .25, 5000, 'highpass', 1500); tone(1400 * v(), .15, 'sawtooth', .07, 300); },
    flame() { if (!rl('flame', 70)) return; noise(.14, .12, 900, 'bandpass', 400, 0, .7); },
    boom(s = 1) { noise(.7 * s, .7, 1600, 'lowpass', 50); tone(90 * v(), .6 * s, 'sine', .55, 28); noise(.2, .4, 5000, 'highpass', 900); },
    smash(s = 1) { noise(.05, .9, 9000, 'highpass', 2000); noise(.5 * s, .8, 900, 'lowpass', 40); tone(70, .45 * s, 'sine', .7, 24); tone(48, .3 * s, 'square', .12, 30); },
    punch() { if (!rl('punch', 30)) return; noise(.07, .4, 1400 * v(), 'lowpass', 200); tone(110 * v(), .08, 'sine', .3, 50); },
    whoosh() { if (!rl('whoosh', 60)) return; noise(.16, .14, 600 * v(), 'bandpass', 2400, 0, 1.2); },
    clang() { tone(1800 * v(), .25, 'triangle', .12, 1500); tone(2700 * v(), .2, 'square', .04, 2500); noise(.08, .2, 6000, 'highpass'); },
    slash() { noise(.18, .28, 3000 * v(), 'bandpass', 900, 0, 2); },
    jump() { if (!rl('jump', 50)) return; tone(260 * v(), .1, 'triangle', .07, 520); },
    land(h = 1) { if (!rl('land', 60)) return; noise(.07, .16 * h, 700, 'lowpass', 120); },
    pickup() { tone(520, .07, 'square', .08); tone(780, .1, 'square', .08, null, .06); tone(1040, .12, 'triangle', .08, null, .12); },
    crate() { noise(.25, .3, 1400, 'lowpass', 300); tone(200 * v(), .1, 'square', .08, 90); },
    hurt() { if (!rl('hurt', 40)) return; noise(.09, .3, 2200 * v(), 'bandpass', 600, 0, 1.4); },
    die() { tone(330, .5, 'sawtooth', .12, 60); noise(.4, .3, 900, 'lowpass', 80); },
    parry() { tone(1600, .3, 'triangle', .16, 2400); tone(2400, .25, 'sine', .1, 3200, .03); },
    bounce() { if (!rl('bounce', 80)) return; tone(180, .25, 'sine', .25, 620); },
    tick() { tone(900, .05, 'square', .06); },
    go() { tone(440, .12, 'square', .1); tone(660, .12, 'square', .1, null, .1); tone(880, .3, 'square', .12, null, .2); },
    ui() { tone(700 * v(), .05, 'triangle', .07); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, .35, 'square', .09, null, i * .12)); },
    thunder() { noise(1.8, .7, 900, 'lowpass', 40); noise(.15, .5, 6000, 'highpass', 2000); },
    crush() { noise(.4, .6, 600, 'lowpass', 40); tone(60, .4, 'square', .3, 25); },
    freeze() { noise(.3, .25, 7000, 'highpass', 3000); tone(1900, .3, 'sine', .08, 900); },
    shatter() { noise(.3, .3, 5000, 'highpass', 1200); },
    spin() { if (!rl('spin', 90)) return; tone(220, .1, 'sawtooth', .03, 330); },
    hole() { tone(80, 1.2, 'sawtooth', .12, 30); noise(1.2, .2, 300, 'lowpass', 60); },
    saw() { if (!rl('saw', 140)) return; noise(.14, .18, 3500, 'bandpass', 3000, 0, 3); },
  };
})();

// ---------------- weapons ----------------
const CATS = [['pistol', 'PISTOLS'], ['rifle', 'RIFLES'], ['shotgun', 'SHOTGUNS'], ['sniper', 'SNIPERS'], ['explosive', 'EXPLOSIVES'], ['melee', 'MELEE'], ['special', 'SPECIAL']];
const Wd = (id, o) => Object.assign({ id, kind: 'gun', ammo: 10, rate: .3, auto: false, dmg: 20, kb: 300, spread: .02, pellets: 1, speed: 2600, grav: 0, bounce: 0, pierce: 0, explode: 0, expDmg: 0, life: 1.2, recoil: 80, shake: 2, len: 26, tracer: '#ffd96a', snd: 1, size: 3, proj: 'bullet' }, o);
const WEAPONS = [
  Wd('pistol', { name: 'Pistol', cat: 'pistol', ammo: 12, rate: .19, dmg: 24, kb: 340, len: 20 }),
  Wd('revolver', { name: 'Hand Cannon', cat: 'pistol', ammo: 6, rate: .42, dmg: 50, kb: 760, recoil: 280, shake: 6, len: 26, snd: 1.6, size: 4.5 }),
  Wd('burst', { name: 'Burst Pistol', cat: 'pistol', ammo: 21, rate: .36, burst: 3, burstGap: .055, dmg: 16, kb: 210, len: 22, tracer: '#9effff' }),
  Wd('smg', { name: 'SMG', cat: 'rifle', ammo: 42, rate: .065, auto: true, dmg: 9, kb: 140, spread: .09, len: 28, recoil: 28, snd: .7 }),
  Wd('ak', { name: 'Assault Rifle', cat: 'rifle', ammo: 30, rate: .105, auto: true, dmg: 15, kb: 230, spread: .045, len: 40, recoil: 50, snd: 1.1 }),
  Wd('minigun', { name: 'Minigun', cat: 'rifle', ammo: 170, rate: .036, auto: true, spin: .45, dmg: 8, kb: 150, spread: .13, len: 46, recoil: 58, snd: .8, shake: 3 }),
  Wd('shotgun', { name: 'Shotgun', cat: 'shotgun', ammo: 6, rate: .62, pellets: 8, dmg: 11, kb: 190, spread: .2, speed: 2300, life: .27, len: 38, recoil: 400, shake: 7, snd: 1.6 }),
  Wd('boom', { name: 'Boomstick', cat: 'shotgun', ammo: 2, rate: .38, pellets: 14, dmg: 10, kb: 230, spread: .34, speed: 2100, life: .22, len: 32, recoil: 900, shake: 11, snd: 2 }),
  Wd('sniper', { name: 'Sniper', cat: 'sniper', ammo: 4, rate: 1.0, dmg: 110, kb: 1150, speed: 0, pierce: 3, len: 58, recoil: 420, shake: 12, snd: 2.2, tracer: '#ffffff', impact: true }),
  Wd('rail', { name: 'Railgun', cat: 'sniper', ammo: 3, rate: 1.1, charge: .55, dmg: 130, kb: 1400, speed: 0, pierce: 99, wallPierce: true, len: 52, recoil: 650, shake: 15, tracer: '#6af0ff', impact: true, snd: 2 }),
  Wd('gl', { name: 'Grenade Launcher', cat: 'explosive', ammo: 5, rate: .6, dmg: 10, speed: 1150, grav: 1, bounce: 3, fuse: 1.1, explode: 120, expDmg: 70, len: 36, recoil: 220, proj: 'grenade', life: 3 }),
  Wd('rocket', { name: 'Rocket Launcher', cat: 'explosive', ammo: 3, rate: .9, dmg: 20, speed: 650, accel: 2000, maxSpd: 2000, explode: 140, expDmg: 90, len: 46, recoil: 320, proj: 'rocket', shake: 5, life: 3 }),
  Wd('seeker', { name: 'Seeker', cat: 'explosive', ammo: 4, rate: .7, dmg: 10, speed: 620, homing: 4.5, explode: 95, expDmg: 55, len: 36, recoil: 150, proj: 'seeker', life: 4 }),
  Wd('grenade', { name: 'Grenades', cat: 'explosive', kind: 'throw', ammo: 3, rate: .5, dmg: 5, speed: 980, grav: 1, bounce: 6, fuse: 1.7, explode: 135, expDmg: 80, proj: 'nade', len: 0, life: 4 }),
  Wd('mine', { name: 'Mines', cat: 'explosive', kind: 'throw', ammo: 3, rate: .5, dmg: 0, speed: 520, grav: 1, mine: true, explode: 120, expDmg: 85, proj: 'mine', len: 0, life: 60 }),
  Wd('sword', { name: 'Sword', cat: 'melee', kind: 'melee', dmg: 42, kb: 650, swing: .26, rate: .4, reach: 74, len: 60, deflect: true, color: '#dfe8f0' }),
  Wd('hammer', { name: 'War Hammer', cat: 'melee', kind: 'melee', dmg: 65, kb: 1250, swing: .42, rate: .68, reach: 80, len: 64, shake: 10 }),
  Wd('spear', { name: 'Spear', cat: 'melee', kind: 'melee', thrust: true, dmg: 36, kb: 720, swing: .22, rate: .42, reach: 108, len: 92 }),
  Wd('blade', { name: 'Plasma Blade', cat: 'melee', kind: 'melee', dmg: 52, kb: 820, swing: .2, rate: .3, reach: 78, len: 62, deflect: true, glow: '#ff3df0' }),
  Wd('laser', { name: 'Laser Rifle', cat: 'special', kind: 'beam', ammo: 2.6, dps: 150, kb: 1000, len: 42, reflect: 2, tracer: '#ff3355' }),
  Wd('flamer', { name: 'Flamethrower', cat: 'special', kind: 'flame', ammo: 3.2, rate: .022, dmg: 3, speed: 640, len: 40 }),
  Wd('blackhole', { name: 'Singularity', cat: 'special', ammo: 2, rate: 1.2, speed: 420, proj: 'hole', len: 38, recoil: 140, dmg: 0, life: 6 }),
  Wd('cryo', { name: 'Cryo Ray', cat: 'special', ammo: 6, rate: .45, speed: 1500, dmg: 12, kb: 160, freeze: 1.7, proj: 'ice', len: 36, tracer: '#9ef0ff' }),
  Wd('tesla', { name: 'Tesla Coil', cat: 'special', kind: 'tesla', ammo: 8, rate: .42, dmg: 30, kb: 520, range: 500, len: 34 }),
  Wd('nova', { name: 'Nova Ring', cat: 'special', ammo: 4, rate: .75, ring: 12, speed: 720, dmg: 20, kb: 420, proj: 'fireball', explode: 46, expDmg: 16, life: 1.3, noSelf: true, len: 30, recoil: 0, tracer: '#ffb347', snd: 1.2 }),
  Wd('sunburst', { name: 'Sunburst Cannon', cat: 'explosive', ammo: 2, rate: 1.1, speed: 430, dmg: 30, proj: 'sunball', explode: 240, expDmg: 120, life: 3.2, len: 48, recoil: 380, shake: 8, snd: 2 }),
  Wd('uzis', { name: 'Twin Uzis', cat: 'pistol', ammo: 50, rate: .07, auto: true, pellets: 2, dmg: 8, kb: 120, spread: .14, len: 22, recoil: 30, snd: .7 }),
  Wd('lmg', { name: 'Heavy MG', cat: 'rifle', ammo: 80, rate: .085, auto: true, dmg: 13, kb: 260, spread: .07, len: 50, recoil: 70, shake: 3, snd: 1.2 }),
  Wd('pulse', { name: 'Pulse Rifle', cat: 'rifle', ammo: 32, rate: .34, burst: 4, burstGap: .045, dmg: 14, kb: 220, len: 40, tracer: '#7df9ff', recoil: 40 }),
  Wd('nailer', { name: 'Nail Gun', cat: 'rifle', ammo: 36, rate: .1, auto: true, speed: 1700, grav: .35, pierce: 1, dmg: 13, kb: 200, spread: .05, len: 32, life: 1.5, tracer: '#c8d0dc' }),
  Wd('drum', { name: 'Drum Shotgun', cat: 'shotgun', ammo: 12, rate: .22, auto: true, pellets: 6, dmg: 9, kb: 170, spread: .22, speed: 2200, life: .25, len: 36, recoil: 260, shake: 5, snd: 1.4 }),
  Wd('flak', { name: 'Flak Cannon', cat: 'shotgun', ammo: 4, rate: .7, pellets: 7, speed: 1500, grav: .45, bounce: 2, dmg: 13, kb: 260, spread: .26, proj: 'ball', life: .9, len: 40, recoil: 420, shake: 7, snd: 1.7 }),
  Wd('dmr', { name: 'Marksman Rifle', cat: 'sniper', ammo: 8, rate: .45, dmg: 58, kb: 700, speed: 0, pierce: 1, len: 50, recoil: 260, shake: 7, snd: 1.8, tracer: '#fff4c0' }),
  Wd('mortar', { name: 'Mortar Tube', cat: 'explosive', ammo: 2, rate: 1.0, speed: 1050, accel: 0, maxSpd: 1050, grav: 1.1, dmg: 20, explode: 175, expDmg: 100, proj: 'rocket', life: 4, len: 40, recoil: 300, shake: 6, snd: 1.8 }),
  Wd('axe', { name: 'Battle Axe', cat: 'melee', kind: 'melee', dmg: 56, kb: 1050, swing: .34, rate: .55, reach: 74, len: 58, shake: 8 }),
  Wd('katana', { name: 'Katana', cat: 'melee', kind: 'melee', dmg: 36, kb: 560, swing: .16, rate: .26, reach: 82, len: 68, deflect: true }),
  Wd('bat', { name: 'Spiked Bat', cat: 'melee', kind: 'melee', dmg: 32, kb: 1450, swing: .3, rate: .5, reach: 66, len: 56, shake: 7 }),
  Wd('scythe', { name: 'Scythe', cat: 'melee', kind: 'melee', dmg: 48, kb: 820, swing: .38, rate: .62, reach: 96, len: 86 }),
  Wd('bouncer', { name: 'Bouncer', cat: 'special', ammo: 24, rate: .12, auto: true, speed: 1300, grav: .5, bounce: 6, dmg: 15, kb: 300, proj: 'ball', life: 3, len: 30, recoil: 30 }),
];
const WBYID = {}; WEAPONS.forEach(w => WBYID[w.id] = w);
const weaponOn = w => !SET.wOff[w.id] && (G.mode !== 'cage' || G.attract || w.cat === 'melee');   // cage fight: fists and melee only
const BOSS_ORB = Wd('orb', { name: 'Warden', cat: 'boss', dmg: 16, kb: 320, proj: 'orb', speed: 520, life: 7, size: 5 });
const QUIPS = ['BONK!', 'CLEAN!', 'YEET!', 'SPLAT!', 'OOF!', 'LIGHTS OUT', 'TOO EASY', 'SEE YA!', 'DEMOLISHED', 'POW!', 'FLATTENED', 'GOODNIGHT', 'WRECKED', 'BYE BYE'];
