// ================================================================
//  SHOP, COINS, CHALLENGES, FINISHERS, PAINTS
//  Profile lives in localStorage 'rr_profile'. cos = [hat, outfit, shoes, finisher, paint].
// ================================================================
const PROF = (() => { let p = null; try { p = JSON.parse(localStorage.getItem('rr_profile')); } catch (e) { } p = p || {}; p.coins = p.coins ?? 200; p.own = p.own || {}; for (const k of ['top', 'fin', 'paint']) p.own[k] = p.own[k] || []; p.ch = p.ch || {}; return p; })();
function saveProf() { try { localStorage.setItem('rr_profile', JSON.stringify(PROF)); } catch (e) { } coinUI(); }
function coinUI() { for (const id of ['coinMain', 'coinShop', 'coinChal']) { const e = document.getElementById(id); if (e) e.textContent = PROF.coins; } }
function addCoins(n, why) { if (!n || G.attract || G.mode === 'sandbox') return; PROF.coins += n; saveProf(); if (why) coinToast('+' + n + ' COINS · ' + why); }
function coinToast(t) { const e = document.getElementById('coinToast'); if (!e) return; e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }

// ---------- paints (body colours) ----------
const PAINTS = [
  { n: 'Crimson', c: '#d8182e', p: 120 }, { n: 'Mint', c: '#5af0b4', p: 120 }, { n: 'Sky', c: '#7ac8ff', p: 120 }, { n: 'Hot Pink', c: '#ff2e9a', p: 150 },
  { n: 'Lime', c: '#a8ff2e', p: 150 }, { n: 'Charcoal', c: '#3a3d46', p: 150 }, { n: 'Gold', c: '#ffcc33', glow: '#ffd23a', p: 450 }, { n: 'Neon Cyan', c: '#2ef4ff', glow: '#2ef4ff', p: 400 },
  { n: 'Toxic', c: '#7dff2e', glow: '#7dff2e', p: 400 }, { n: 'Shadow', c: '#15121e', glow: '#8a4dff', p: 550 }, { n: 'Chrome', anim: 'chrome', p: 600 }, { n: 'Lava', anim: 'lava', glow: '#ff5a1a', p: 700 },
  { n: 'Rainbow', anim: 'rainbow', p: 800 }, { n: 'Galaxy', anim: 'galaxy', glow: '#b56bff', p: 900 },
];
function hsl2hex(h, s, l) { h = ((h % 360) + 360) % 360; s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }
function paintCol(id, t, idx) {
  const P = PAINTS[id - 1]; if (!P) return null; if (P.c) return P.c;
  const ph = t + (idx || 0) * .7;
  if (P.anim === 'rainbow') return hsl2hex(Math.floor(ph * 40) * 3, 95, 58);
  if (P.anim === 'chrome') return hsl2hex(215, 12, Math.round(62 + Math.sin(ph * 4) * 18));
  if (P.anim === 'lava') return hsl2hex(Math.round(14 + Math.sin(ph * 3) * 12), 100, Math.round(48 + Math.sin(ph * 5) * 8));
  if (P.anim === 'galaxy') return hsl2hex(Math.round(265 + Math.sin(ph * 2) * 35), 80, Math.round(40 + Math.sin(ph * 3) * 12));
  return null;
}
// ---------- 3D finisher engine: particles in x/y/z with perspective, drawn onto the 2D canvas ----------
const F3 = [];   // {x,y,z,vx,vy,vz,life,t,sz,col,k,cx,cy,spin}
function f3add(o) { if (F3.length > 1500) F3.splice(0, 100); o.t = o.life; F3.push(o); return o; }
function f3Tick(dt) {
  for (let i = F3.length - 1; i >= 0; i--) { const q = F3[i]; q.t -= dt; if (q.t <= 0) { F3.splice(i, 1); continue; }
    if (q.orbit) { const a = q.orbit * dt, c = Math.cos(a), s = Math.sin(a), rx = q.x - q.cx, rz = q.z; q.x = q.cx + rx * c - rz * s; q.z = rx * s + rz * c; if (q.pull) { q.x = q.cx + (q.x - q.cx) * (1 - q.pull * dt); q.z *= 1 - q.pull * dt; q.y = q.cy + (q.y - q.cy) * (1 - q.pull * dt); } }
    q.vy += (q.g || 0) * dt; const d = Math.pow(q.dr || 1, dt); q.vx *= d; q.vy *= d; q.vz *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; }
}
function f3Draw(g) {
  if (!F3.length) return; const FOC = 700;
  F3.sort((a, b) => b.z - a.z);
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const q of F3) {
    const s = FOC / (FOC + q.z); if (s <= 0) continue; const k = q.t / q.life, X = q.cx + (q.x - q.cx) * s, Y = q.cy + (q.y - q.cy) * s, r = q.sz * s;
    const a = Math.min(1, k * 2) * clamp(.35 + s * .65, 0, 1);
    if (q.k === 'shard') { g.globalAlpha = a; g.fillStyle = q.col; g.save(); g.translate(X, Y); g.rotate(q.spin * (q.life - q.t)); g.scale(1, Math.cos((q.life - q.t) * 9 + q.sz)); g.beginPath(); g.moveTo(0, -r * 1.6); g.lineTo(r * .7, 0); g.lineTo(0, r * 1.6); g.lineTo(-r * .7, 0); g.fill(); g.restore(); }
    else if (q.k === 'coin') { g.globalAlpha = a; g.fillStyle = '#ffd23a'; g.beginPath(); g.ellipse(X, Y, r * Math.abs(Math.cos((q.life - q.t) * 8 + q.sz)), r, 0, 0, TAU); g.fill(); glow(g, X, Y, r * 3, '#ffd23a', a * .4); }
    else if (q.k === 'cube') { g.globalAlpha = a; g.fillStyle = q.col; const sp = (q.life - q.t) * q.spin; g.save(); g.translate(X, Y); g.rotate(sp); g.fillRect(-r / 2, -r / 2 * Math.abs(Math.cos(sp * 1.3)), r, r * Math.abs(Math.cos(sp * 1.3))); g.restore(); }
    else { glow(g, X, Y, r * 3, q.col, a * .8); g.globalAlpha = a; g.fillStyle = '#fff'; g.beginPath(); g.arc(X, Y, Math.max(.6, r * .35), 0, TAU); g.fill(); }
  }
  g.restore(); g.globalAlpha = 1;
}
function f3ring(cx, cy, n, R, col, o = {}) { for (let i = 0; i < n; i++) { const a = i / n * TAU; f3add(Object.assign({ cx, cy, x: cx + Math.cos(a) * R, y: cy + (o.dy || 0), z: Math.sin(a) * R, vx: 0, vy: o.vy || 0, vz: 0, life: o.life || 1.6, sz: o.sz || 4, col, k: o.k || 'dot', orbit: o.orbit || 3, spin: 6 }, o.extra || {})); } }
function f3sphere(cx, cy, n, sp, col, o = {}) { for (let i = 0; i < n; i++) { const u = Math.random() * 2 - 1, th = Math.random() * TAU, r = Math.sqrt(1 - u * u), v = sp * rand(.85, 1.1); f3add({ cx, cy, x: cx, y: cy, z: 0, vx: r * Math.cos(th) * v, vy: u * v, vz: r * Math.sin(th) * v, life: o.life || rand(1.2, 1.8), sz: o.sz || 4, col: typeof col === 'function' ? col() : col, k: o.k || 'dot', g: o.g ?? 260, dr: o.dr || .35, spin: rand(-8, 8) }); } }
const FINISHERS = [
  { n: 'Thunderclap', p: 300, d: (x, y, c) => { for (let i = 0; i < 4; i++) { const bx = x + rand(-60, 60); G.bolts.push({ pts: jagged(bx, y - 900, x + rand(-10, 10), y, 18, 40), life: .5 + i * .1, t: .5 + i * .1, col: '#9fe8ff', w: 5 }); } f3ring(x, y + 40, 40, 90, '#9fe8ff', { orbit: 4, life: 1.2, vy: -30 }); G.flash = .35; G.flashCol = '#dff6ff'; } },
  { n: 'Firework Show', p: 350, d: (x, y) => { const cs = ['#ff4b4b', '#4dd0ff', '#ffd23a', '#7dff6a', '#ff6bd0']; for (let i = 0; i < 5; i++) setTimeout(() => { const bx = x + rand(-260, 260), by = y - rand(220, 420), c = pick(cs); f3sphere(bx, by, 70, 420, c, { g: 160 }); light(bx, by, 300, c, .4, .9); Snd.boom && Snd.boom(.4); }, i * 260); } },
  { n: 'Black Hole', p: 600, d: (x, y) => { for (let r = 0; r < 4; r++) f3ring(x, y, 36, 220 - r * 40, pick(['#b56bff', '#ff5ad8', '#6a4dff']), { orbit: 5 + r, life: 1.8, extra: { pull: 1.6 } }); light(x, y, 400, '#8a4dff', 1.6, .8); } },
  { n: 'Confetti Storm', p: 250, d: (x, y) => { f3sphere(x, y - 40, 160, 520, () => pick(['#ff4b4b', '#4dd0ff', '#ffd23a', '#7dff6a', '#fff']), { k: 'cube', sz: 9, g: 420, dr: .5, life: 2.4 }); } },
  { n: 'Spirit Rise', p: 400, d: (x, y) => { for (let i = 0; i < 70; i++) f3add({ cx: x, cy: y, x: x + rand(-30, 30), y: y + rand(-60, 20), z: rand(-60, 60), vx: 0, vy: rand(-260, -120), vz: 0, life: rand(1.4, 2.4), sz: rand(4, 8), col: '#e8f4ff', orbit: 2.5, dr: .9 }); light(x, y - 80, 260, '#e8f4ff', 1.5, .7); } },
  { n: 'Ice Shatter', p: 450, d: (x, y) => { f3sphere(x, y - 40, 90, 560, () => pick(['#bff4ff', '#7ad8ff', '#ffffff']), { k: 'shard', sz: 7, g: 900, dr: .6, life: 1.8 }); light(x, y, 300, '#9ef0ff', .6, 1); } },
  { n: 'Inferno Pillar', p: 500, d: (x, y) => { for (let i = 0; i < 160; i++) f3add({ cx: x, cy: y, x: x + Math.cos(i) * 30, y: y + 20, z: Math.sin(i) * 30, vx: 0, vy: rand(-700, -300), vz: 0, life: rand(.8, 1.6), sz: rand(6, 12), col: pick(['#ffef9a', '#ffb347', '#ff6a1a', '#ff3d1a']), orbit: 6, dr: .5 }); light(x, y - 200, 500, '#ff7a1a', 1.2, 1); } },
  { n: 'Gold Rush', p: 700, d: (x, y) => { f3sphere(x, y - 50, 90, 600, '#ffd23a', { k: 'coin', sz: 7, g: 1200, dr: .7, life: 2.2 }); } },
  { n: 'Orbital Strike', p: 800, d: (x, y) => { f3ring(x, y, 50, 160, '#ff3355', { orbit: 2, life: .8, sz: 3 }); setTimeout(() => { G.bolts.push({ pts: [[x, y - 1400], [x, y]], life: .6, t: .6, col: '#ff3355', w: 26 }); explodeFx(x, y, 200); f3sphere(x, y, 120, 700, '#ff7a5a', { g: 300 }); }, 700); } },
  { n: 'Pixel Delete', p: 350, d: (x, y, c) => { for (let i = 0; i < 140; i++) f3add({ cx: x, cy: y - 45, x: x + rand(-20, 20), y: y - 45 + rand(-50, 50), z: rand(-20, 20), vx: rand(-80, 80), vy: rand(-200, -40), vz: rand(-200, 200), life: rand(1, 2), sz: 7, col: c || '#4dd0ff', k: 'cube', spin: rand(-3, 3), dr: .5 }); } },
  { n: 'Galaxy Swirl', p: 900, d: (x, y) => { for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 50; i++) { const a = arm * TAU / 3 + i * .12, R = 20 + i * 5; f3add({ cx: x, cy: y - 50, x: x + Math.cos(a) * R, y: y - 50 + rand(-6, 6), z: Math.sin(a) * R, vx: 0, vy: 0, vz: 0, life: 2.2, sz: rand(3, 6), col: pick(['#b56bff', '#ffffff', '#6af0ff', '#ff6bd0']), orbit: 3.2 }); } light(x, y - 50, 420, '#b56bff', 2, .7); } },
  { n: 'Meteor', p: 650, d: (x, y) => { const sx = x - 500, sy = y - 900; for (let i = 0; i < 20; i++) setTimeout(() => f3add({ cx: x, cy: y, x: sx + (x - sx) * i / 20, y: sy + (y - sy) * i / 20, z: 0, vx: 0, vy: 0, vz: 0, life: .6, sz: 22 - i * .5, col: '#ffb347' }), i * 25); setTimeout(() => { explodeFx(x, y, 220); f3sphere(x, y, 100, 650, () => pick(['#ffb347', '#ff6a1a', '#5a4a40']), { k: 'cube', sz: 8, g: 1300, life: 2 }); }, 520); } },
];
function finisherFx(x, y, id, col) { const F = FINISHERS[id - 1]; if (!F) return; F.d(x, y, col); Snd.die && 0; addShake(18); if (typeof slowmo === 'function') slowmo(.35, 1.1); G.finBanner = { text: F.n.toUpperCase(), col: col || '#fff', t: 0 }; }
// play the finisher only for the very last kill of a round (the play session never ends, so every round's final kill gets one)
function maybeFinisher(victim, killer) {
  if (!killer || !killer.cos || !(killer.cos[3] > 0) || G.attract || G.mode === 'boss' || G.mode === 'tag') return;
  if (!killer.alive) return; const left = G.players.filter(q => q.alive && q !== killer).length; if (left > 0) return;
  finisherFx(victim.x, victim.y - 46, killer.cos[3], killer.color);
}
// ---------- more outfits (21..40): sold in the shop ----------
TOPS.push(
  { n: 'Camo', d: (g, L) => { cosTorso(g, L, '#5a6a3a', 14, -2, 1); g.fillStyle = '#3a4426'; g.fillRect(-5, L * .2, 5, 4); g.fillRect(1, L * .55, 5, 5); g.fillStyle = '#8a8a5a'; g.fillRect(-3, L * .7, 4, 3); }, sl: [.5, '#5a6a3a'], p: 150 },
  { n: 'Hawaiian', d: (g, L) => { cosTorso(g, L, '#ff7a3a', 14, -2, 0); g.fillStyle = '#ffe14a'; for (const [x, y] of [[-3, .2], [3, .45], [-2, .7], [4, .85]]) { g.beginPath(); g.arc(x, L * y, 2, 0, TAU); g.fill(); } }, sl: [.4, '#ff7a3a'], p: 150 },
  { n: 'Ninja', d: (g, L) => { cosTorso(g, L, '#1b1b22', 14, -3, 2); g.fillStyle = '#c8303a'; g.fillRect(-7, L * .6, 14, 3); }, sl: [1, '#1b1b22'], p: 250 },
  { n: 'Space Suit', d: (g, L) => { cosTorso(g, L, '#eef2f6', 16, -3, 3); cosRect(g, -4, L * .2, 8, 7, '#3d8cff', 1.5); g.fillStyle = '#ff3c3c'; g.fillRect(-3, L * .25, 2, 2); }, sl: [1, '#eef2f6'], p: 350 },
  { n: 'Police', d: (g, L) => { cosTorso(g, L, '#1e3a78', 14, -2, 1); cosPoly(g, [2, L * .2, 5, L * .2, 5, L * .35, 3.5, L * .4, 2, L * .35], '#ffd23a', false); }, sl: [.5, '#1e3a78'], p: 200 },
  { n: 'Firefighter', d: (g, L) => { cosTorso(g, L, '#c8b020', 15, -2, 2); g.fillStyle = '#e0e0e0'; g.fillRect(-7.5, L * .35, 15, 2.4); g.fillRect(-7.5, L * .7, 15, 2.4); }, sl: [1, '#c8b020'], p: 250 },
  { n: 'Scrubs', d: (g, L) => { cosTorso(g, L, '#3ac8b0', 14, -2, 0); cosPoly(g, [-3, -1, 3, -1, 0, L * .3], '#2a9a88', false); }, sl: [.4, '#3ac8b0'], p: 150 },
  { n: 'Biker Vest', d: (g, L) => { cosTorso(g, L, '#2a2224', 14, -1, 1); g.fillStyle = '#c0c4cc'; for (let y = .2; y < 1; y += .2) g.fillRect(-6, L * y, 1.4, 1.4); }, p: 200 },
  { n: 'Royal Robe', back: (g, L) => cosPoly(g, [-6, -2, 6, -2, 14, L + 20, -14, L + 20], '#8a1a3a'), d: (g, L) => { cosTorso(g, L, '#8a1a3a', 14, -2, 2); g.fillStyle = '#f2f2f2'; g.fillRect(-7, -2, 14, 3); g.fillStyle = '#1b1b22'; for (const x of [-5, 0, 5]) g.fillRect(x, -1.5, 1, 1); }, sl: [1, '#8a1a3a'], p: 500 },
  { n: 'Knight Tabard', d: (g, L) => { cosTorso(g, L, '#a8b0ba', 15, -2, 2); cosRect(g, -5, 0, 10, L + 4, '#3a64b8', 1); g.fillStyle = '#ffd23a'; g.fillRect(-1, L * .2, 2, L * .5); g.fillRect(-3.5, L * .32, 7, 2); }, sl: [1, '#a8b0ba'], p: 450 },
  { n: 'Sailor', d: (g, L) => { cosTorso(g, L, '#f2f2f2', 14, -2, 0); cosPoly(g, [-7, -2, 7, -2, 0, L * .35], '#1e3a78', false); cosPoly(g, [-1.5, L * .3, 1.5, L * .3, 0, L * .45], '#ff3c3c', false); }, sl: [.45, '#f2f2f2'], p: 200 },
  { n: 'Referee', d: (g, L) => { cosTorso(g, L, '#f2f2f2', 14, -2, 0); g.save(); g.beginPath(); g.rect(-7, -2, 14, L + 2); g.clip(); g.fillStyle = '#1b1b22'; for (let x = -7; x < 8; x += 4) g.fillRect(x, -2, 2, L + 4); g.restore(); }, sl: [.45, '#f2f2f2'], p: 200 },
  { n: 'Raincoat', d: (g, L) => { cosPoly(g, [-7.5, -2, 7.5, -2, 10, L + 10, -10, L + 10], '#ffd23a'); g.fillStyle = '#d8a000'; g.fillRect(-.6, 0, 1.2, L + 10); }, sl: [1, '#ffd23a'], p: 250 },
  { n: 'Puffer Jacket', d: (g, L) => { cosTorso(g, L, '#ff5a3c', 17, -3, 2); g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 1; for (let y = .25; y < 1; y += .25) { g.beginPath(); g.moveTo(-8, L * y); g.lineTo(8, L * y); g.stroke(); } }, sl: [1, '#ff5a3c'], p: 300 },
  { n: 'Gold Chain', d: (g, L) => { g.beginPath(); g.arc(0, 0, 6, .3, Math.PI - .3); g.lineWidth = 2.4; g.strokeStyle = '#ffd23a'; g.stroke(); cosCirc(g, 0, 6.5, 2.4, '#ffd23a'); }, p: 400 },
  { n: 'Tie-Dye', d: (g, L) => { cosTorso(g, L, '#ff6bd0', 14, -2, -2); g.fillStyle = '#4dd0ff'; g.beginPath(); g.arc(0, L * .4, 5, 0, TAU); g.fill(); g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(0, L * .4, 2.6, 0, TAU); g.fill(); }, sl: [.4, '#ff6bd0'], p: 200 },
  { n: 'Skeleton', d: (g, L) => { cosTorso(g, L, '#15151c', 14, -2, 0); g.fillStyle = '#f2f2f2'; g.fillRect(-.8, 0, 1.6, L); for (let y = .18; y < .7; y += .14) g.fillRect(-5, L * y, 10, 1.4); }, sl: [1, '#15151c'], p: 350 },
  { n: 'Superhero', back: (g, L) => cosPoly(g, [-4, -1, 4, -1, 6, L + 24, -12, L + 26], '#ff3c3c'), d: (g, L) => { cosTorso(g, L, '#3d8cff', 14, -2, 0); cosPoly(g, [-4, L * .2, 4, L * .2, 0, L * .5], '#ffd23a'); }, sl: [1, '#3d8cff'], p: 600 },
  { n: 'Prisoner', d: (g, L) => { cosTorso(g, L, '#ff8a2e', 14, -2, 0); g.fillStyle = '#1b1b22'; g.font = 'bold 5px sans-serif'; g.textAlign = 'center'; g.fillText('0451', 0, L * .45); }, sl: [.45, '#ff8a2e'], p: 200 },
  { n: 'Mech Armour', d: (g, L) => { cosTorso(g, L, '#5a606b', 17, -3, 3); cosCirc(g, 0, L * .35, 3.4, '#2ef4ff'); cosCirc(g, -8, -1, 4.6, '#7a808b'); }, sl: [1, '#5a606b'], p: 750 },
);
const LISTS = { hat: HATS, top: TOPS, shoe: SHOES };
function owns(kind, id) { if (!id) return true; if (kind === 'hat' || kind === 'shoe') return true; if (kind === 'top' && id <= 20) return true; return PROF.own[kind].includes(id); }
// ---------- challenges ----------
const CH_DAY = [['kills', 'Get 10 kills', 10, 60], ['rounds', 'Win 4 rounds', 4, 60], ['melee', 'Get 4 melee or fist kills', 4, 70], ['gun', 'Get 8 kills with guns', 8, 60], ['boom', 'Get 3 explosive kills', 3, 80], ['knock', 'Knock 3 fighters off the stage', 3, 70], ['played', 'Play 15 rounds', 15, 50], ['streak', 'Win 3 rounds in a row', 1, 90], ['online', 'Play 10 rounds online', 10, 80]];
const CH_WEEK = [['kills', 'Get 80 kills', 80, 400], ['rounds', 'Win 35 rounds', 35, 400], ['streak', 'Win 3 rounds in a row 5 times', 5, 600], ['played', 'Play 150 rounds', 150, 400], ['melee', 'Get 30 melee or fist kills', 30, 450], ['boom', 'Get 20 explosive kills', 20, 450], ['knock', 'Knock 20 fighters off the stage', 20, 450], ['online', 'Play 60 rounds online', 60, 500]];
function chPick(pool, seed) { const R = mulberry(seed), a = pool.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, 3).map(([s, t, n, c]) => ({ s, t, n, c, p: 0, claimed: false })); }
function chEnsure() {
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), week = Math.floor((day + 3) / 7);
  if (!PROF.ch.d || PROF.ch.d.day !== day) PROF.ch.d = { day, list: chPick(CH_DAY, day * 7 + 1) };
  if (!PROF.ch.w || PROF.ch.w.week !== week) PROF.ch.w = { week, list: chPick(CH_WEEK, week * 13 + 5) };
}
function chBump(stat, n = 1) { chEnsure(); let done = false; for (const b of [PROF.ch.d, PROF.ch.w]) for (const c of b.list) if (c.s === stat && c.p < c.n) { c.p = Math.min(c.n, c.p + n); if (c.p >= c.n) done = c.t; } saveProf(); if (done) coinToast('CHALLENGE DONE · ' + done.toUpperCase() + ' · CLAIM IT'); }
// ---------- progress tracking (works solo, as host and as an online client) ----------
const TRK = { seen: new Set(), score: 0, round: -1, ended: false };
function trackReset() { TRK.seen.clear(); TRK.score = 0; TRK.ended = false; TRK.round = -1; TRK.streak = 0; }
function trackTick() {
  if (G.attract || G.mode === 'sandbox' || !G.players || !G.players.length) return; const me = myPlayer(); if (!me) return;
  if (G.state === 'play' || G.state === 'roundEnd' || G.state === 'matchEnd') for (const e of G.feed || []) {
    if (!e || !e.k || !e.v || e.k !== me || e.v === me) continue; const key = G.round + '|' + e.v.idx + '|' + e.w + '|' + Math.round(e.t0 || 0); if (TRK.seen.has(key)) continue; TRK.seen.add(key);
    const w = WEAPONS.find(x => x.name === e.w), nm = e.w || '';
    chBump('kills'); addCoins(2);
    if (/knock|gravity/i.test(nm)) chBump('knock'); else if (!w || w.kind === 'melee') chBump('melee'); else if (w.cat === 'explosive' || w.explode) chBump('boom'); else chBump('gun');
  }
  if ((me.score || 0) > TRK.score) { const dd = me.score - TRK.score; TRK.score = me.score; TRK.streak = (TRK.streak || 0) + dd; chBump('rounds', dd); addCoins(5 * dd, 'ROUND WON'); if (TRK.streak >= 3) { TRK.streak = 0; chBump('streak'); addCoins(15, '3 IN A ROW'); } } else if ((me.score || 0) < TRK.score) TRK.score = me.score || 0;
  // a round ended: count it (any state change away from play after we were playing)
  if (G.round !== TRK.round) { if (TRK.round >= 0 && TRK.round < G.round) { chBump('played'); if (NET.role) chBump('online'); addCoins(1); if (!(TRK.lastScore < me.score)) TRK.streak = 0; } TRK.round = G.round; TRK.lastScore = me.score; }
}
// ---------- dialogue: on liminal rounds, call out everyone's wins and kills ----------
function sayStats() {
  if (G.attract) return; const ps = G.players.filter(p => !p.isBoss), L = [];
  L.push({ text: 'YOU FIND YOURSELVES SOMEWHERE STRANGE...', col: '#ffffff' });
  for (const p of [...ps].sort((a, b) => (b.score - a.score) || (b.stats.kills - a.stats.kills))) if (p.score > 0 || p.stats.kills > 0) L.push({ text: p.name.toUpperCase() + ' HAS ' + p.score + (p.score === 1 ? ' WIN' : ' WINS') + ' AND ' + p.stats.kills + (p.stats.kills === 1 ? ' KILL' : ' KILLS'), col: p.color });
  const top = Math.max(...ps.map(p => p.score)), lead = ps.filter(p => p.score === top && top > 0);
  if (lead.length === 1) L.push({ text: lead[0].name.toUpperCase() + ' IS WINNING WITH ' + top + ' WINS', col: lead[0].color });
  else if (lead.length > 1) L.push({ text: lead.map(p => p.name.toUpperCase()).join(' AND ') + ' ARE TIED AT ' + top + ' WINS', col: '#ffd23a' });
  const tk = Math.max(...ps.map(p => p.stats.kills)), killers = ps.filter(p => p.stats.kills === tk && tk > 0);
  if (killers.length === 1) L.push({ text: killers[0].name.toUpperCase() + ' HAS THE MOST KILLS: ' + tk, col: killers[0].color });
  else if (killers.length > 1) L.push({ text: killers.map(p => p.name.toUpperCase()).join(' AND ') + ' SHARE THE MOST KILLS: ' + tk, col: '#ff6a6a' });
  G.say = { lines: L, t: 0 };
}
const SAY_EACH = 2.6;
function drawSay(rdt) {
  const S = G.say; if (!S || !S.lines || !S.lines.length) return; S.t += rdt; const i = Math.floor(S.t / SAY_EACH);
  if (i >= S.lines.length) { if (NET.role !== 'client') G.say = null; return; }
  const ln = S.lines[i], k = (S.t % SAY_EACH) / SAY_EACH, a = Math.min(1, k * 8, (1 - k) * 6), y = VH * .3 + (1 - Math.min(1, k * 8)) * -14;
  ctx.save(); ctx.globalAlpha = a; ctx.font = '900 22px "Segoe UI",sans-serif'; const w = ctx.measureText(ln.text).width + 44;
  ctx.fillStyle = 'rgba(8,8,16,.78)'; roundRect(ctx, VW / 2 - w / 2, y - 22, w, 44, 10); ctx.fill(); ctx.strokeStyle = ln.col; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(VW / 2 - 10, y + 22); ctx.lineTo(VW / 2, y + 32); ctx.lineTo(VW / 2 + 10, y + 22); ctx.fillStyle = 'rgba(8,8,16,.78)'; ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ln.col; ctx.fillText(ln.text, VW / 2, y + 1); ctx.restore();
}
function drawFinBanner(rdt) {
  const B = G.finBanner; if (!B) return; B.t += rdt; if (B.t > 2.6) { if (NET.role !== 'client') G.finBanner = null; return; }
  const a = Math.min(1, B.t * 4, (2.6 - B.t) * 3), s = 1 + Math.max(0, .25 - B.t) * 2;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(VW / 2, VH * .78); ctx.scale(s, s); ctx.font = 'italic 900 34px "Segoe UI",sans-serif'; ctx.textAlign = 'center';
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText('FINISHER · ' + B.text, 0, 0); ctx.fillStyle = B.col; ctx.fillText('FINISHER · ' + B.text, 0, 0); ctx.restore();
}
