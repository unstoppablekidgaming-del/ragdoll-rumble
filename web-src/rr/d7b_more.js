// ================================================================
//  COSMETICS PACK 2: more hats, outfits, shoes, paints, finishers and trails.
//  cos = [hat, top, shoes, finisher, paint, trail]. Items 1..20 of hats, outfits and shoes stay free.
// ================================================================
for (const k of ['hat', 'shoe', 'trail']) PROF.own[k] = PROF.own[k] || [];
// ---------- hats 21+ ----------
HATS.push(
  { n: 'Crown', p: 800, d: g => { cosPoly(g, [-9, -6, -10, -17, -5, -11, 0, -19, 5, -11, 10, -17, 9, -6], '#ffd23a'); cosCirc(g, 0, -10, 1.8, '#ff3d6a', false); cosCirc(g, -6, -9, 1.3, '#3dd6ff', false); cosCirc(g, 6, -9, 1.3, '#7dff6a', false); } },
  { n: 'Ninja Mask', p: 200, d: g => { g.save(); g.beginPath(); g.arc(0, 0, 10.2, 0, TAU); g.clip(); g.fillStyle = '#1b1b22'; g.fillRect(-12, -12, 24, 9); g.fillRect(-12, 3, 24, 10); g.restore(); cosLine(g, [-9, -4, -16, 0, -18, 6], 2.2, '#1b1b22'); } },
  { n: 'Astronaut', p: 450, d: g => { g.beginPath(); g.arc(0, 0, 13.5, 0, TAU); g.fillStyle = 'rgba(220,235,255,.35)'; g.fill(); g.lineWidth = 2.6; g.strokeStyle = '#eef2f6'; g.stroke(); g.lineWidth = 1.2; g.strokeStyle = COS_OL; g.stroke(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(4, -6, 3, 1.6, -.6, 0, TAU); g.fill(); } },
  { n: 'Antlers', p: 300, d: g => { for (const s of [-1, 1]) { cosLine(g, [s * 5, -8, s * 9, -18, s * 14, -24], 2.4, '#8a5a2e'); cosLine(g, [s * 9, -18, s * 15, -17], 2, '#8a5a2e'); cosLine(g, [s * 11, -21, s * 9, -27], 2, '#8a5a2e'); } } },
  { n: 'Santa Hat', p: 250, d: g => { cosPoly(g, [-10, -6, 10, -6, 4, -20, -10, -14], '#d8182e'); cosRect(g, -11, -8, 22, 4.5, '#f2f2f2', 2); cosCirc(g, -11, -14, 3.2, '#f2f2f2'); } },
  { n: 'Pumpkin', p: 350, d: g => { g.beginPath(); g.ellipse(0, -1, 13, 12, 0, 0, TAU); g.fillStyle = '#ff8a1a'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); g.strokeStyle = 'rgba(0,0,0,.25)'; for (const x of [-5, 5]) { g.beginPath(); g.ellipse(x, -1, 4, 11.5, 0, 0, TAU); g.stroke(); } cosPoly(g, [2, -3, 6, -3, 4, 0], '#2a1a08', false); cosPoly(g, [-2, 4, 9, 4, 7, 7, 0, 7], '#2a1a08', false); cosRect(g, -1.5, -16, 3, 5, '#4a8a2a', 1); } },
  { n: 'Sombrero', p: 300, d: g => { g.beginPath(); g.ellipse(0, -7, 22, 4.4, 0, 0, TAU); g.fillStyle = '#e8c070'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosPoly(g, [-7, -7, -5, -19, 5, -19, 7, -7], '#e8c070'); g.fillStyle = '#d8182e'; g.fillRect(-6.5, -11, 13, 2.4); } },
  { n: 'Grad Cap', p: 250, d: g => { cosRect(g, -7, -9, 14, 5, '#1b1b22', 1); cosPoly(g, [-15, -11, 0, -16, 15, -11, 0, -6], '#1b1b22'); cosLine(g, [0, -11, 11, -9, 12, -2], 1.2, '#ffd23a', false); } },
  { n: 'Headphones', p: 250, d: g => { g.beginPath(); g.arc(0, 0, 12, Math.PI * 1.05, Math.PI * 1.95); g.lineWidth = 2.6; g.strokeStyle = '#1b1b22'; g.stroke(); cosRect(g, -14, -4, 5, 9, '#ff3c8a', 2); cosRect(g, 9, -4, 5, 9, '#ff3c8a', 2); } },
  { n: 'Afro', p: 300, d: g => { for (const [x, y, r] of [[-8, -6, 7], [8, -6, 7], [-4, -12, 8], [4, -12, 8], [0, -6, 8]]) cosCirc(g, x, y, r, '#2a1a12', false); g.beginPath(); g.arc(0, -8, 13, Math.PI * .9, Math.PI * 2.1); g.lineWidth = 1.4; g.strokeStyle = COS_OL; g.stroke(); } },
  { n: 'Samurai', p: 500, d: g => { g.beginPath(); g.arc(0, -2, 11, Math.PI, 0); g.closePath(); g.fillStyle = '#2a2a34'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosPoly(g, [-3, -10, -10, -22, 0, -13, 10, -22, 3, -10], '#ffd23a'); cosPoly(g, [-14, -2, -10, -6, -10, 2], '#2a2a34'); cosPoly(g, [14, -2, 10, -6, 10, 2], '#2a2a34'); } },
  { n: 'Traffic Cone', p: 150, d: g => { cosPoly(g, [-9, -6, 9, -6, 2, -26, -2, -26], '#ff7a1a'); g.fillStyle = '#f2f2f2'; g.fillRect(-5.5, -15, 11, 3); cosRect(g, -12, -8, 24, 3, '#ff7a1a', 1); } },
  { n: 'Flower Crown', p: 250, d: g => { const cs = ['#ff6bd0', '#ffd23a', '#7ad8ff', '#ff4b4b', '#b56bff']; for (let i = 0; i < 5; i++) { const a = Math.PI * (1.1 + i * .2), x = Math.cos(a) * 10, y = Math.sin(a) * 10 - 1; cosCirc(g, x, y, 2.8, cs[i]); cosCirc(g, x, y, 1, '#fff6a0', false); } } },
  { n: 'Bucket', p: 150, d: g => { cosPoly(g, [-10, -4, 10, -4, 8, -18, -8, -18], '#9aa3ad'); g.beginPath(); g.arc(0, -10, 13, Math.PI * .1, Math.PI * .9); g.lineWidth = 1.2; g.strokeStyle = '#5a606b'; g.stroke(); } },
  { n: 'Unicorn Horn', p: 400, d: g => { cosPoly(g, [-3, -8, 3, -8, 0, -28], '#fff2a0'); g.strokeStyle = '#ff9fd8'; g.lineWidth = 1.2; for (let y = -12; y > -26; y -= 4) { g.beginPath(); g.moveTo(-2, y); g.lineTo(2, y - 2); g.stroke(); } } },
  { n: 'Golden Halo', p: 1500, d: g => { glow(g, 0, -19, 18, '#ffd23a', .5); g.beginPath(); g.ellipse(0, -19, 11, 3, 0, 0, TAU); g.lineWidth = 3.6; g.strokeStyle = '#ffd23a'; g.stroke(); g.lineWidth = 1.2; g.strokeStyle = '#fff6a0'; g.stroke(); } },
  { n: 'Flame Head', p: 1200, d: g => { const t = typeof G !== 'undefined' ? G.t : 0; for (let i = 0; i < 5; i++) { const x = -8 + i * 4, h = 10 + Math.sin(t * 12 + i * 2) * 4; glow(g, x, -10 - h / 2, 8, i % 2 ? '#ffd23a' : '#ff6a1a', .7); } cosPoly(g, [-9, -6, -6, -18, -2, -12, 0, -22, 3, -13, 6, -19, 9, -6], '#ff6a1a', false); } },
);
// ---------- outfits 41+ ----------
TOPS.push(
  { n: 'Pajamas', d: (g, L) => { cosTorso(g, L, '#9fb4ff', 14, -2, 2); g.fillStyle = '#f2f2f2'; for (const [x, y] of [[-3, .25], [3, .5], [-2, .75]]) { g.beginPath(); g.arc(x, L * y, 1.5, 0, TAU); g.fill(); } }, sl: [1, '#9fb4ff'], p: 150 },
  { n: 'Tracksuit', d: (g, L) => { cosTorso(g, L, '#1e3a78', 14, -2, 2); g.fillStyle = '#f2f2f2'; g.fillRect(-7, 0, 1.4, L); g.fillRect(5.6, 0, 1.4, L); g.fillRect(-.5, -1, 1, L * .5); }, sl: [1, '#1e3a78'], p: 200 },
  { n: 'Denim Jacket', d: (g, L) => { cosTorso(g, L, '#4a6ea8', 14, -2, 1); cosRect(g, -5.5, L * .2, 4, 3, '#3a5a90', 1); cosRect(g, 1.5, L * .2, 4, 3, '#3a5a90', 1); }, sl: [1, '#4a6ea8'], p: 250 },
  { n: 'Varsity Jacket', d: (g, L) => { cosTorso(g, L, '#c8303a', 14, -2, 2); g.fillStyle = '#f2f2f2'; g.font = 'bold 8px sans-serif'; g.textAlign = 'center'; g.fillText('R', -2.5, L * .45); g.fillRect(-7, L - 1, 14, 2); }, sl: [1, '#f2f2f2'], p: 300 },
  { n: 'Hazmat Suit', d: (g, L) => { cosTorso(g, L, '#ffd23a', 16, -3, 3); cosRect(g, -3, L * .25, 6, 6, '#1b1b22', 1); g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(0, L * .25 + 3, 1.6, 0, TAU); g.fill(); }, sl: [1, '#ffd23a'], p: 350 },
  { n: 'Pirate Coat', back: (g, L) => cosPoly(g, [-6, -2, 6, -2, 10, L + 14, -10, L + 14], '#5a1a1a'), d: (g, L) => { cosTorso(g, L, '#5a1a1a', 14, -2, 2); g.fillStyle = '#ffd23a'; for (const y of [.2, .45, .7]) { g.beginPath(); g.arc(3, L * y, 1.2, 0, TAU); g.fill(); } }, sl: [1, '#5a1a1a'], p: 450 },
  { n: 'Samurai Armour', d: (g, L) => { cosTorso(g, L, '#2a2a34', 16, -3, 3); g.strokeStyle = '#c8303a'; g.lineWidth = 1.6; for (const k of [.3, .5, .7, .9]) { g.beginPath(); g.moveTo(-7, L * k); g.lineTo(7, L * k); g.stroke(); } cosRect(g, -10, -3, 6, 7, '#2a2a34', 1); cosRect(g, 4, -3, 6, 7, '#2a2a34', 1); }, sl: [1, '#2a2a34'], p: 700 },
  { n: 'Lifeguard', d: (g, L) => { cosTorso(g, L, '#d8182e', 13, -2, -3); g.fillStyle = '#f2f2f2'; g.fillRect(-1.5, L * .3, 3, 7); g.fillRect(-3.5, L * .3 + 2, 7, 3); }, p: 200 },
  { n: 'Wizard Cloak', back: (g, L) => cosPoly(g, [-6, -2, 6, -2, 14, L + 22, -14, L + 22], '#2a1a5a'), d: (g, L) => { cosTorso(g, L, '#3a2a7a', 14, -2, 2); g.fillStyle = '#ffd84a'; for (const [x, y] of [[-3, .3], [3, .55], [-1, .8]]) g.fillRect(x, L * y, 1.8, 1.8); }, sl: [1, '#3a2a7a'], p: 550 },
  { n: 'Neon Suit', d: (g, L) => { cosTorso(g, L, '#15121e', 14, -2, 2); const t = typeof G !== 'undefined' ? G.t : 0; const c = hsl2hex(185 + Math.sin(t * 3) * 20, 100, 60); g.strokeStyle = c; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-6, -1); g.lineTo(0, L * .5); g.lineTo(6, -1); g.stroke(); g.fillStyle = c; g.fillRect(-7, L * .85, 14, 1.4); glow(g, 0, L * .4, 16, c, .35); }, sl: [1, '#15121e'], p: 1500 },
);
// ---------- shoes 21+ ----------
SHOES.push(
  { n: 'Clown Shoes', p: 200, d: g => { g.beginPath(); g.ellipse(5, 0, 11, 5, 0, 0, TAU); g.fillStyle = '#ff3c3c'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosCirc(g, 9, -3, 1.6, '#ffd23a', false); } },
  { n: 'Ninja Tabi', p: 150, d: g => { cosRect(g, -3.5, -5, 12, 7, '#1b1b22', 2.5); g.fillStyle = '#3a3a44'; g.fillRect(4, -5, 1, 7); } },
  { n: 'Ice Skates', p: 250, d: g => { cosRect(g, -4, -8, 11, 9, '#f2f2f2', 2); g.fillStyle = '#c3cad3'; g.fillRect(-5, 3, 15, 1.6); g.fillRect(-2, 1, 1.2, 2); g.fillRect(6, 1, 1.2, 2); } },
  { n: 'Hover Boots', p: 1200, d: g => { cosRect(g, -4, -7, 12, 8, '#2a2a34', 2); g.fillStyle = '#2ef4ff'; g.fillRect(-4, -3, 12, 1.4); glow(g, 2, 6, 10, '#2ef4ff', .5 + Math.random() * .3); } },
);
// ---------- paints 15+ ----------
PAINTS.push(
  { n: 'Ruby', c: '#b00f2a', p: 200 }, { n: 'Emerald', c: '#18b05a', p: 200 }, { n: 'Sapphire', c: '#1e4ec8', p: 200 }, { n: 'Amethyst', c: '#8a3ad8', p: 200 },
  { n: 'Peach', c: '#ffb08a', p: 150 }, { n: 'Lavender', c: '#b8a0ff', p: 150 }, { n: 'Teal', c: '#18a8a0', p: 150 }, { n: 'Coral', c: '#ff6a5a', p: 150 },
  { n: 'Bone', c: '#efe6d2', p: 150 }, { n: 'Midnight', c: '#1a1e4a', p: 200 }, { n: 'Bubblegum', c: '#ff8ad8', p: 200 }, { n: 'Ice', c: '#bff4ff', glow: '#9fe8ff', p: 400 },
  { n: 'Void', c: '#0a0a10', glow: '#ff2e9a', p: 600 }, { n: 'Sunset', anim: 'sunset', p: 700 }, { n: 'Aurora', anim: 'aurora', glow: '#5affc8', p: 850 },
  { n: 'Plasma', anim: 'plasma', glow: '#ff2ef4', p: 1400 }, { n: 'Diamond', anim: 'diamond', glow: '#ffffff', p: 1600 },
);
{
  const base = paintCol;
  paintCol = function (id, t, idx) {
    const P = PAINTS[id - 1]; if (!P || P.c || !P.anim) return base(id, t, idx);
    const ph = t + (idx || 0) * .7;
    if (P.anim === 'sunset') return hsl2hex(Math.round(20 + Math.sin(ph * 1.5) * 25), 95, Math.round(56 + Math.sin(ph * 2) * 6));
    if (P.anim === 'aurora') return hsl2hex(Math.round(150 + Math.sin(ph * 1.2) * 60), 85, 55);
    if (P.anim === 'plasma') return hsl2hex(Math.round(300 + Math.sin(ph * 6) * 30), 100, Math.round(55 + Math.sin(ph * 9) * 10));
    if (P.anim === 'diamond') return hsl2hex(Math.round(190 + Math.sin(ph * 5) * 20), 60, Math.round(86 + Math.sin(ph * 7) * 8));
    return base(id, t, idx);
  };
}
// ---------- finishers 13+ ----------
FINISHERS.push(
  { n: 'Blood Geyser', p: 400, d: (x, y, c) => { const col = (typeof G !== 'undefined' && G._finVictim) || c || '#c8102e'; for (let i = 0; i < 12; i++) setTimeout(() => { try { paint(x, y + 20, rand(-.15, .15), -1, col, 14); } catch (e) { } for (let k = 0; k < 10; k++) part(x + rand(-4, 4), y + 20, rand(-90, 90), rand(-1300, -800), rand(.8, 1.4), rand(2.5, 5), col, 'paint', { g: 1500 }); }, i * 60); f3ring(x, y + 20, 30, 40, col, { orbit: 1, life: 1, vy: -40 }); } },
  { n: 'Paint Bomb', p: 300, d: (x, y, c) => { const col = c || '#ff3c8a'; f3sphere(x, y - 30, 120, 700, () => pick([col, mix(col, '#ffffff', .35)]), { k: 'cube', sz: 7, g: 1200, dr: .4, life: 1.6 }); for (let k = 0; k < 40; k++) part(x, y - 30, rand(-900, 900), rand(-900, 100), rand(.6, 1.2), rand(3, 6), col, 'paint', { g: 1400 }); } },
  { n: 'Spotlight', p: 450, d: (x, y) => { light(x, y - 300, 380, '#fff6c0', 2.4, 1); for (let i = 0; i < 40; i++) f3add({ cx: x, cy: y, x: x + rand(-50, 50), y: y - rand(300, 600), z: rand(-60, 60), vx: 0, vy: rand(40, 120), vz: 0, life: rand(1.6, 2.4), sz: rand(2, 4), col: '#fff6c0' }); f3ring(x, y + 30, 40, 70, '#fff6c0', { orbit: 1.4, life: 2.2, sz: 3 }); } },
  { n: 'Disco Fever', p: 550, d: (x, y) => { const cs = ['#ff4b4b', '#4dd0ff', '#ffd23a', '#7dff6a', '#ff6bd0', '#b56bff']; for (let i = 0; i < 12; i++) setTimeout(() => { const a = rand(.3, Math.PI - .3), c = pick(cs); G.bolts.push({ pts: [[x, y - 260], [x + Math.cos(a) * 600, y - 260 + Math.sin(a) * 600]], life: .22, t: .22, col: c, w: 10 }); light(x + Math.cos(a) * 300, y - 260 + Math.sin(a) * 300, 260, c, .6, .3); }, i * 170); f3ring(x, y - 260, 40, 24, '#d8dce6', { orbit: 4, life: 2.4, sz: 4 }); f3sphere(x, y - 260, 50, 300, () => pick(cs), { g: 200 }); } },
  { n: 'Heartbreak', p: 300, d: (x, y) => { f3sphere(x, y - 40, 50, 380, () => pick(['#ff4b8a', '#ff2e6a', '#ffb3d0']), { k: 'shard', sz: 7, g: 300, dr: .5, life: 2 }); light(x, y - 40, 260, '#ff4b8a', 1, .8); } },
  { n: 'Tornado', p: 600, d: (x, y) => { for (let i = 0; i < 160; i++) { const h = i * 3.5; f3add({ cx: x, cy: y - h * .8, x: x + (10 + h * .25), y: y - h * .8, z: 0, vx: 0, vy: -50, vz: 0, life: rand(1.4, 2.2), sz: rand(3, 6), col: pick(['#c8c8c8', '#9a9a9a', '#e8e8e8']), orbit: 7 }); } } },
  { n: 'Rocket Ride', p: 500, d: (x, y) => { for (let i = 0; i < 30; i++) setTimeout(() => { for (let k = 0; k < 3; k++) part(x + rand(-6, 6), y - i * 40, rand(-60, 60), rand(60, 200), rand(.25, .5), rand(6, 12), pick(['#ffb347', '#ff6a1a', '#ffe27a']), 'fire', { add: true }); smoke(x, y - i * 40 + 30, 1, '#888', 14, 1); }, i * 30); setTimeout(() => f3sphere(x, y - 1250, 80, 500, () => pick(['#ffd23a', '#ff4b4b', '#ffffff']), { g: 300 }), 1000); } },
  { n: 'Shockwave', p: 400, d: (x, y) => { for (let i = 0; i < 4; i++) setTimeout(() => { part(x, y, 0, 0, .45, 140 + i * 90, '#ffffff', 'ring', { w: 10 - i * 2 }); f3ring(x, y, 50, 60 + i * 50, '#ffffff', { orbit: .5, life: .6, sz: 3 }); }, i * 100); dust(x, y + 30, 30); } },
  { n: 'Royal Decree', p: 1500, d: (x, y) => { f3sphere(x, y - 400, 80, 260, () => pick(['#ffd23a', '#ffffff', '#c8303a']), { k: 'cube', sz: 7, g: 220, dr: .6, life: 2.8 }); f3ring(x, y - 40, 50, 120, '#ffd23a', { orbit: 2, life: 2, sz: 4 }); light(x, y - 60, 360, '#ffd23a', 2, .8); } },
);
// ---------- trails (cos[5]) ----------
const TRAILS = [
  { n: 'Dust', c: '#d8d0c0', p: 0 }, { n: 'Speed Lines', c: '#ffffff', p: 150 }, { n: 'Sparks', c: '#ffd27a', p: 250 }, { n: 'Bubbles', c: '#9ae0ff', p: 250 },
  { n: 'Hearts', c: '#ff4b8a', p: 300 }, { n: 'Fire', c: '#ff7a1a', p: 400 }, { n: 'Frost', c: '#bff4ff', p: 400 }, { n: 'Notes', c: '#ffd23a', p: 350 },
  { n: 'Leaves', c: '#6ac83a', p: 250 }, { n: 'Pixels', c: 'rainbow', p: 450 }, { n: 'Lightning', c: '#9fe8ff', p: 550 }, { n: 'Paint Drip', c: 'body', p: 300 }, { n: 'Stardust', c: '#fff6a0', p: 1200 },
];
function trailFx(p, col) {
  const T = p.cos && TRAILS[p.cos[5] - 1]; if (!T || !p.alive || p.preview) return;
  if (Math.abs(p.vx) + Math.abs(p.vy) < 160) return; p._trT = (p._trT || 0) - 1; if (p._trT > 0) return; p._trT = 2;
  const x = p.x, y = p.y, c = T.c === 'body' ? col : T.c === 'rainbow' ? hsl2hex(Math.random() * 360, 90, 60) : T.c;
  switch (T.n) {
    case 'Dust': part(x, y - 2, rand(-30, 30), rand(-40, 0), .4, rand(4, 7), c, 'smoke', { dr: 3, grow: 10 }); break;
    case 'Speed Lines': part(x - p.vx * .05, y - 40 + rand(-25, 25), -p.vx * .4, 0, .15, 1.6, c, 'spark', { add: true }); break;
    case 'Sparks': part(x, y - 30, rand(-100, 100), rand(-150, 0), .35, 2, c, 'spark', { g: 900, add: true }); break;
    case 'Bubbles': part(x, y - rand(10, 60), rand(-20, 20), rand(-80, -30), .9, rand(3, 6), c, 'blob'); break;
    case 'Hearts': part(x, y - 50, rand(-30, 30), rand(-90, -40), .8, 6, c, 'debris', { rot: Math.PI / 4 }); break;
    case 'Fire': part(x + rand(-6, 6), y - rand(10, 40), rand(-40, 40), rand(-160, -60), rand(.25, .45), rand(6, 10), pick(['#ffb347', '#ff6a1a', '#ffe27a']), 'fire', { add: true }); break;
    case 'Frost': part(x, y - rand(0, 60), rand(-30, 30), rand(-20, 40), .6, rand(2, 4), c, 'dot', { vr: 10 }); break;
    case 'Notes': if (Math.random() < .3) part(x, y - 70, rand(-20, 20), -60, .8, 5, c, 'dot'); break;
    case 'Leaves': part(x, y - rand(20, 60), rand(-60, 60), rand(-60, 20), 1, 5, c, 'debris', { g: 120, vr: rand(-8, 8) }); break;
    case 'Pixels': part(x, y - rand(0, 60), rand(-30, 30), rand(-30, 30), .5, 4, c, 'dot'); break;
    case 'Lightning': if (Math.random() < .35) G.bolts.push({ pts: jagged(x, y - 70, x + rand(-40, 40), y, 4, 8), life: .08, t: .08, col: c, w: 2 }); break;
    case 'Paint Drip': part(x, y - rand(20, 50), rand(-20, 20), 0, .8, rand(2.5, 4), c, 'paint', { g: 1200 }); break;
    case 'Stardust': part(x + rand(-10, 10), y - rand(0, 70), rand(-20, 20), rand(-40, 0), .9, rand(1.5, 3), c, 'fire', { add: true }); break;
  }
}
// ---------- ownership and safe cosmetic arrays (6 slots now) ----------
owns = function (kind, id) { if (!id) return true; if ((kind === 'hat' || kind === 'shoe' || kind === 'top') && id <= 20) return true; if (kind === 'trail' && id === 1) return true; return (PROF.own[kind] || []).includes(id); };
cosOk = function (a) { if (!Array.isArray(a) || a.length < 3) return [0, 0, 0, 0, 0, 0]; const mx = [HATS.length, TOPS.length, SHOES.length, FINISHERS.length, PAINTS.length, TRAILS.length]; return mx.map((m, i) => clamp(Math.floor(+a[i] || 0), 0, m)); };
cosRandom = function () { const r = n => Math.floor(Math.random() * (n + 1)); return [r(HATS.length), r(TOPS.length), r(SHOES.length), r(FINISHERS.length), Math.random() < .25 ? r(PAINTS.length) : 0, Math.random() < .2 ? r(TRAILS.length) : 0]; };
// ---------- daily login streak ----------
const STREAK = [50, 75, 100, 125, 150, 200, 400];
function streakDay() { return Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5); }
(function streakUpdate() { const d = streakDay(); if (PROF.lastDay === d) return; PROF.streak = PROF.lastDay === d - 1 ? (PROF.streak || 0) + 1 : 1; PROF.lastDay = d; saveProf(); })();
function streakClaim() { const d = streakDay(); if (PROF.claimedDay === d) return false; PROF.claimedDay = d; const amt = STREAK[Math.min(PROF.streak || 1, STREAK.length) - 1]; PROF.coins += amt; saveProf(); coinToast('+' + amt + ' COINS · DAY ' + (PROF.streak || 1) + ' STREAK'); return true; }
