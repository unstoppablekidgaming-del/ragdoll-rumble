// ================================================================
//  COSMETICS: 20 hats, 20 outfits, 20 pairs of shoes. Mix freely.
//  p.cos = [hat, top, shoes]; 0 means none, 1..20 picks an item.
// ================================================================
const COS_OL = 'rgba(8,8,16,.92)';
function cosPoly(g, pts, fill, ol = true) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fillStyle = fill; g.fill(); if (ol) { g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); } }
function cosRect(g, x, y, w, h, fill, r = 2) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fillStyle = fill; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); }
function cosCirc(g, x, y, r, fill, ol = true) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); if (ol) { g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); } }
function cosLine(g, pts, w, c, ol = true) { const p = () => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); }; g.lineCap = 'round'; g.lineJoin = 'round'; if (ol) { g.lineWidth = w + 3; g.strokeStyle = COS_OL; p(); } g.lineWidth = w; g.strokeStyle = c; p(); }
// ---- hats: drawn around the head centre, local -y points away from the neck, +x is the way the fighter faces (head radius 9.6)
const HATS = [
  { n: 'Cap', d: (g, c) => { g.beginPath(); g.arc(0, -2, 10.4, Math.PI, 0); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosRect(g, 4, -4, 12, 3.2, c, 1.5); } },
  { n: 'Beanie', d: (g, c) => { g.beginPath(); g.arc(0, -1, 10.6, Math.PI, 0); g.closePath(); g.fillStyle = '#d8423a'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosRect(g, -11, -3.5, 22, 4.5, '#f2f2f2', 2); cosCirc(g, 0, -12, 3.2, '#f2f2f2'); } },
  { n: 'Top Hat', d: g => { cosRect(g, -12, -8, 24, 3.2, '#1b1b22', 1.5); cosRect(g, -7.5, -24, 15, 17, '#1b1b22', 1.5); g.fillStyle = '#c8303a'; g.fillRect(-7.5, -11.5, 15, 3); } },
  { n: 'Cowboy', d: g => { g.beginPath(); g.ellipse(0, -7, 17, 3.6, 0, 0, TAU); g.fillStyle = '#8a5a2e'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosPoly(g, [-8, -7, -7, -17, -2, -15, 0, -18, 2, -15, 7, -17, 8, -7], '#8a5a2e'); g.fillStyle = '#3a2412'; g.fillRect(-8, -10, 16, 2.4); } },
  { n: 'Party Hat', d: g => { cosPoly(g, [-7, -7, 7, -7, 0, -27], '#3d8cff'); g.fillStyle = '#ffc81e'; g.fillRect(-4.5, -14, 9, 2.4); g.fillStyle = '#ff3c3c'; g.fillRect(-2.6, -20, 5.2, 2); cosCirc(g, 0, -28, 2.6, '#ffc81e'); } },
  { n: 'Tiara', d: g => { cosPoly(g, [-9, -7, -10, -15, -5, -11, 0, -18, 5, -11, 10, -15, 9, -7], '#ffc81e'); cosCirc(g, 0, -11, 1.8, '#3dd6ff', false); } },
  { n: 'Viking', d: g => { g.beginPath(); g.arc(0, -2, 10.8, Math.PI, 0); g.closePath(); g.fillStyle = '#9aa3ad'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosPoly(g, [-9, -6, -17, -12, -16, -22, -13, -12], '#f1e6c8'); cosPoly(g, [9, -6, 17, -12, 16, -22, 13, -12], '#f1e6c8'); g.fillStyle = '#6b737c'; g.fillRect(-10.5, -4, 21, 2.5); } },
  { n: 'Chef', d: g => { cosRect(g, -8, -10, 16, 6, '#ffffff', 1); cosCirc(g, -5, -15, 6, '#ffffff'); cosCirc(g, 5, -15, 6, '#ffffff'); cosCirc(g, 0, -19, 6.5, '#ffffff'); g.fillStyle = '#ffffff'; g.fillRect(-7, -14, 14, 6); } },
  { n: 'Wizard', d: g => { g.beginPath(); g.ellipse(0, -7, 15, 3.4, 0, 0, TAU); g.fillStyle = '#4b2a8c'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosPoly(g, [-8, -7, 8, -7, -4, -30], '#4b2a8c'); g.fillStyle = '#ffd84a'; g.fillRect(-1, -17, 2.4, 2.4); g.fillRect(-4, -11, 2, 2); } },
  { n: 'Headband', d: (g, c) => { g.save(); g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.clip(); g.fillStyle = '#ff3c3c'; g.fillRect(-12, -6, 24, 4); g.restore(); cosLine(g, [-9, -4, -16, -1, -19, 4], 2.4, '#ff3c3c'); cosLine(g, [-9, -4, -15, -6, -20, -3], 2.4, '#ff3c3c'); } },
  { n: 'Bunny Ears', d: g => { for (const s of [-1, 1]) { g.save(); g.translate(s * 4, -8); g.rotate(s * .18); g.beginPath(); g.ellipse(0, -9, 3.6, 10, 0, 0, TAU); g.fillStyle = '#f4f4f4'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); g.beginPath(); g.ellipse(0, -9, 1.6, 7, 0, 0, TAU); g.fillStyle = '#ff9fc2'; g.fill(); g.restore(); } } },
  { n: 'Cat Ears', d: (g, c) => { cosPoly(g, [-9, -5, -9, -16, -2, -9], c); cosPoly(g, [9, -5, 9, -16, 2, -9], c); cosPoly(g, [-7.5, -8, -7.5, -13, -4, -9.5], '#ff9fc2', false); cosPoly(g, [7.5, -8, 7.5, -13, 4, -9.5], '#ff9fc2', false); } },
  { n: 'Propeller', d: g => { g.beginPath(); g.arc(0, -2, 10.4, Math.PI, 0); g.closePath(); g.fillStyle = '#3d8cff'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); g.fillStyle = '#ffc81e'; g.beginPath(); g.moveTo(0, -2); g.arc(0, -2, 10.4, Math.PI, Math.PI * 1.5); g.closePath(); g.fill(); cosLine(g, [0, -12, 0, -16], 1.6, '#333'); const a = Math.sin((typeof G !== 'undefined' ? G.t : 0) * 30) * 11; cosLine(g, [-a, -16.5, a, -16.5], 2.6, '#ff3c3c'); } },
  { n: 'Halo', d: g => { g.beginPath(); g.ellipse(0, -18, 10, 3, 0, 0, TAU); g.lineWidth = 3.4; g.strokeStyle = '#fff2a0'; g.stroke(); g.lineWidth = 1.4; g.strokeStyle = '#ffc81e'; g.stroke(); } },
  { n: 'Horns', d: g => { cosPoly(g, [-7, -6, -13, -14, -12, -20, -9, -13, -3, -8], '#d8d0c0'); cosPoly(g, [7, -6, 13, -14, 12, -20, 9, -13, 3, -8], '#d8d0c0'); } },
  { n: 'Pirate', d: g => { cosPoly(g, [-15, -5, -10, -15, 0, -18, 10, -15, 15, -5, 0, -8], '#1b1b22'); g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc(0, -11.5, 2.4, 0, TAU); g.fill(); g.strokeStyle = '#1b1b22'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-9, -3); g.lineTo(9, 3); g.stroke(); g.fillStyle = '#1b1b22'; g.beginPath(); g.arc(5, 1.5, 2.8, 0, TAU); g.fill(); } },
  { n: 'Hard Hat', d: g => { g.beginPath(); g.arc(0, -3, 10.6, Math.PI, 0); g.closePath(); g.fillStyle = '#ffc81e'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosRect(g, -13, -5, 26, 3, '#ffc81e', 1.5); g.fillStyle = '#e0a400'; g.fillRect(-1.5, -13.5, 3, 9); } },
  { n: 'Beret', d: g => { g.beginPath(); g.ellipse(-2, -8, 12, 5, -.12, 0, TAU); g.fillStyle = '#c8303a'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosLine(g, [-2, -13, -1, -16], 1.6, '#c8303a', false); } },
  { n: 'Mohawk', d: g => { cosPoly(g, [-7, -6, -9, -16, -4, -11, -3, -20, 1, -12, 3, -21, 5, -11, 9, -15, 7, -6], '#4ccf3a'); } },
  { n: 'Fez', d: g => { cosPoly(g, [-6.5, -7, 6.5, -7, 5, -19, -5, -19], '#b8262f'); cosLine(g, [0, -19, 4, -16, 5, -10], 1.4, '#1b1b22', false); cosCirc(g, 5, -9, 1.6, '#ffc81e', false); } },
];
// ---- outfits: drawn in a torso frame: origin at the neck, +y down the spine to the hip (length L), +x the way the fighter faces
function cosTorso(g, L, fill, w = 13, top = -2, bot = 2) { cosRect(g, -w / 2, top, w, L - top + bot, fill, 4); }
const TOPS = [
  { n: 'T-Shirt', d: (g, L, c) => cosTorso(g, L, '#f2f2f2', 13, -2, -4), sl: [.45, '#f2f2f2'] },
  { n: 'Hoodie', d: (g, L, c) => { cosTorso(g, L, '#5a6170', 14, -3, 2); g.beginPath(); g.arc(-3, -3, 7, Math.PI * .55, Math.PI * 1.45); g.lineWidth = 4; g.strokeStyle = '#5a6170'; g.stroke(); g.fillStyle = '#474d59'; g.fillRect(-5, L * .55, 10, L * .3); }, sl: [1, '#5a6170'] },
  { n: 'Tank Top', d: (g, L, c) => { cosTorso(g, L, '#ffffff', 10, 1, -4); g.fillStyle = '#3d8cff'; g.fillRect(-5, L * .45, 10, 3); } },
  { n: 'Suit', d: (g, L, c) => { cosTorso(g, L, '#2b2f3a', 14, -2, 3); cosPoly(g, [-3, -1, 3, -1, 0, L * .5], '#ffffff', false); cosPoly(g, [-1.2, 0, 1.2, 0, 1.6, L * .42, 0, L * .5, -1.6, L * .42], '#c8303a', false); }, sl: [1, '#2b2f3a'] },
  { n: 'Tuxedo', d: (g, L, c) => { cosTorso(g, L, '#15151c', 14, -2, 3); cosPoly(g, [-3.5, -1, 3.5, -1, 0, L * .7], '#ffffff', false); cosPoly(g, [-4, 0, 0, 2, 4, 0, 4, 4, 0, 2, -4, 4], '#15151c', false); }, sl: [1, '#15151c'] },
  { n: 'Cape', back: (g, L, c) => { cosPoly(g, [-4, -1, 4, -1, 2, L + 22, -9 - Math.sin((typeof G !== 'undefined' ? G.t : 0) * 6) * 2, L + 26, -14, L + 18], '#c8303a'); }, d: (g, L) => { g.fillStyle = '#ffc81e'; g.beginPath(); g.arc(0, 1, 2.4, 0, TAU); g.fill(); } },
  { n: 'Scarf', d: (g, L, c) => { cosRect(g, -6.5, -3, 13, 5, '#ff3c3c', 2.5); cosLine(g, [-3, 1, -8, 8, -9, 15], 3.6, '#ff3c3c'); g.fillStyle = '#ffffff'; g.fillRect(-6, -1.5, 12, 1.4); } },
  { n: 'Vest', d: (g, L, c) => { cosTorso(g, L, '#8a5a2e', 14, -1, 1); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-.8, 0, 1.6, L); cosCirc(g, 2.4, L * .3, 1, '#ffc81e', false); cosCirc(g, 2.4, L * .6, 1, '#ffc81e', false); } },
  { n: 'Armour', d: (g, L, c) => { cosTorso(g, L, '#a8b0ba', 15, -2, 2); g.strokeStyle = '#6b737c'; g.lineWidth = 1.4; for (const k of [.35, .6, .85]) { g.beginPath(); g.moveTo(-6.5, L * k); g.lineTo(6.5, L * k); g.stroke(); } cosCirc(g, -6, 0, 4, '#c3cad3'); cosCirc(g, 6, 0, 4, '#c3cad3'); } },
  { n: 'Jersey', d: (g, L, c) => { cosTorso(g, L, c, 14, -2, -2); g.fillStyle = '#ffffff'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('7', 0, L * .45); }, sl: [.4, null] },
  { n: 'Stripes', d: (g, L, c) => { cosTorso(g, L, '#f2f2f2', 13, -2, -2); g.save(); g.beginPath(); g.rect(-6.5, -2, 13, L); g.clip(); g.fillStyle = '#1b1b22'; for (let y = 1; y < L; y += 5) g.fillRect(-7, y, 14, 2.2); g.restore(); }, sl: [.45, '#f2f2f2'] },
  { n: 'Overalls', d: (g, L, c) => { cosTorso(g, L, '#f2f2f2', 13, -2, -3); cosRect(g, -6, L * .38, 12, L * .62 + 6, '#3a64b8', 2); cosLine(g, [-4.5, L * .4, -4, -1], 2, '#3a64b8', false); cosLine(g, [4.5, L * .4, 4, -1], 2, '#3a64b8', false); }, sl: [.4, '#f2f2f2'] },
  { n: 'Robe', d: (g, L, c) => { cosPoly(g, [-7, -2, 7, -2, 11, L + 16, -11, L + 16], '#6b3fa8'); cosLine(g, [-6, L * .55, 6, L * .55], 2.2, '#ffc81e', false); }, sl: [1, '#6b3fa8'] },
  { n: 'Lab Coat', d: (g, L, c) => { cosPoly(g, [-7.5, -2, 7.5, -2, 9, L + 12, -9, L + 12], '#f4f6f8'); g.strokeStyle = '#c3cad3'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L + 12); g.stroke(); g.fillStyle = '#3d8cff'; g.fillRect(2.5, L * .3, 3, 1.6); }, sl: [1, '#f4f6f8'] },
  { n: 'Poncho', d: (g, L, c) => { cosPoly(g, [-3, -2, 3, -2, 13, L * .65, -13, L * .65], '#d8743a'); g.fillStyle = '#ffc81e'; g.fillRect(-11, L * .5, 22, 2); g.fillStyle = '#4ccf3a'; g.fillRect(-9, L * .4, 18, 1.6); } },
  { n: 'Bandolier', d: (g, L, c) => { cosLine(g, [-6, 0, 6, L], 3.6, '#5a3a1e'); g.fillStyle = '#ffc81e'; for (let k = .15; k < 1; k += .17) g.fillRect(-6 + 12 * k - 1, L * k - 1.8, 2, 3.6); } },
  { n: 'Leather Jacket', d: (g, L, c) => { cosTorso(g, L, '#1e1e24', 14, -2, 1); cosPoly(g, [-2, -1, 3, -1, 0, L * .4], '#f2f2f2', false); g.fillStyle = '#9aa3ad'; g.fillRect(-.5, L * .4, 1, L * .55); }, sl: [1, '#1e1e24'] },
  { n: 'Life Vest', d: (g, L, c) => { cosTorso(g, L, '#ff7a1a', 15, -1, -3); g.fillStyle = '#e0e0e0'; g.fillRect(-7.5, L * .3, 15, 2.2); g.fillRect(-7.5, L * .62, 15, 2.2); } },
  { n: 'Bow Tie', d: (g, L, c) => { cosPoly(g, [0, 1, -6, -2.5, -6, 4.5], '#ff3c3c'); cosPoly(g, [0, 1, 6, -2.5, 6, 4.5], '#ff3c3c'); cosCirc(g, 0, 1, 1.8, '#c8303a', false); } },
  { n: 'Karate Gi', d: (g, L, c) => { cosTorso(g, L, '#f8f8f8', 14, -2, 3); cosLine(g, [-4, -1, 2, L * .55], 1.4, '#c3cad3', false); g.fillStyle = '#1b1b22'; g.fillRect(-7, L * .78, 14, 3.4); cosLine(g, [3, L * .8, 6, L + 7], 2.2, '#1b1b22', false); }, sl: [.6, '#f8f8f8'] },
];
// ---- shoes: drawn at each foot, +x the way the fighter faces, y = 0 at the sole's top, the sole sits ~3px below the foot
const SHOES = [
  { n: 'Sneakers', d: g => { cosRect(g, -4, -3, 13, 5.5, '#f2f2f2', 2.5); g.fillStyle = '#ff3c3c'; g.fillRect(-1, -1.6, 6, 1.6); g.fillStyle = '#c3cad3'; g.fillRect(-4, 1.4, 13, 1.2); } },
  { n: 'Boots', d: g => { cosRect(g, -4, -9, 8, 10, '#5a3a1e', 2); cosRect(g, -4, -2, 13, 5, '#5a3a1e', 2.5); } },
  { n: 'High-Tops', d: g => { cosRect(g, -4, -8, 8, 9, '#c8303a', 2); cosRect(g, -4, -2, 13, 5, '#c8303a', 2.5); g.fillStyle = '#f2f2f2'; g.fillRect(-4, 1.6, 13, 1.4); cosCirc(g, -1, -5, 2, '#f2f2f2', false); } },
  { n: 'Flippers', d: g => { cosPoly(g, [-4, -3, 4, -3, 19, -1, 20, 3, -4, 3], '#3dd6ff'); } },
  { n: 'Roller Skates', d: g => { cosRect(g, -4, -7, 12, 8, '#ff7cc8', 3); cosCirc(g, -1.5, 4.5, 2.6, '#ffc81e'); cosCirc(g, 6, 4.5, 2.6, '#ffc81e'); } },
  { n: 'Slippers', d: g => { g.beginPath(); g.ellipse(2.5, 0, 7.5, 4, 0, 0, TAU); g.fillStyle = '#9fb4ff'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); } },
  { n: 'Cowboy Boots', d: g => { cosPoly(g, [-4, -11, 4, -11, 4, -2, 11, 0, 11, 3, -5, 3, -4, -2], '#8a5a2e'); g.fillStyle = '#3a2412'; g.fillRect(-5, 3, 4, 2); } },
  { n: 'Clogs', d: g => { cosRect(g, -4, -2.5, 13, 6, '#ffc81e', 4); g.fillStyle = '#d8a000'; g.fillRect(-4, 2.4, 13, 1.4); } },
  { n: 'Rocket Boots', d: g => { cosRect(g, -4, -8, 11, 10, '#9aa3ad', 2); const f = 4 + Math.random() * 6; cosPoly(g, [-3, 3, 3, 3, 0, 3 + f], '#ffb020', false); cosPoly(g, [-1.5, 3, 1.5, 3, 0, 2 + f * .6], '#fff2a0', false); } },
  { n: 'Skis', d: g => { cosRect(g, -4, -2.5, 10, 4, '#3d8cff', 2); cosPoly(g, [-12, 1.6, 18, 1.6, 22, -1, 18, 3.6, -12, 3.6], '#ff3c3c'); } },
  { n: 'Sandals', d: g => { cosRect(g, -4, 1, 13, 2.4, '#8a5a2e', 1); cosLine(g, [-2, 1, 4, -2.5, 7, 1], 1.6, '#5a3a1e', false); } },
  { n: 'Socks', d: g => { cosRect(g, -3.5, -8, 7, 9, '#f2f2f2', 2); g.fillStyle = '#ff3c3c'; g.fillRect(-3.5, -7, 7, 1.6); g.fillStyle = '#3d8cff'; g.fillRect(-3.5, -4.5, 7, 1.6); cosRect(g, -3.5, -1.5, 11, 4, '#f2f2f2', 2); } },
  { n: 'Bunny Slippers', d: g => { g.beginPath(); g.ellipse(2.5, 0, 7.5, 4, 0, 0, TAU); g.fillStyle = '#f4f4f4'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = COS_OL; g.stroke(); cosPoly(g, [5, -3, 4, -10, 7, -3], '#f4f4f4'); cosCirc(g, 8, -.5, .9, '#1b1b22', false); } },
  { n: 'Steel Toes', d: g => { cosRect(g, -4, -5, 13, 8, '#3a2412', 2.5); cosRect(g, 4, -3, 5.5, 6, '#a8b0ba', 2.5); } },
  { n: 'Moon Boots', d: g => { cosRect(g, -5, -10, 12, 14, '#eef2f6', 5); g.fillStyle = '#c3cad3'; g.fillRect(-5, -4, 12, 2); g.fillRect(-5, 0, 12, 2); } },
  { n: 'Platforms', d: g => { cosRect(g, -4, -4, 12, 4, '#ff3c8a', 2); cosRect(g, -4, 0, 12, 6, '#1b1b22', 1); } },
  { n: 'Wooden Sandals', d: g => { cosRect(g, -4, 0, 13, 2.4, '#b88a4a', 1); cosRect(g, -2, 2.4, 2.2, 3, '#b88a4a', .5); cosRect(g, 5, 2.4, 2.2, 3, '#b88a4a', .5); cosLine(g, [1, 0, 4, -3, 7, 0], 1.4, '#c8303a', false); } },
  { n: 'Cleats', d: g => { cosRect(g, -4, -3, 13, 5.5, '#1b1b22', 2.5); g.fillStyle = '#4ccf3a'; g.fillRect(-1, -1.6, 7, 1.4); g.fillStyle = '#f2f2f2'; for (const x of [-2, 2, 6]) g.fillRect(x, 2.5, 1.6, 2.4); } },
  { n: 'Snowshoes', d: g => { cosRect(g, -3.5, -2.5, 10, 4, '#5a3a1e', 2); g.beginPath(); g.ellipse(2, 2.6, 11, 2.6, 0, 0, TAU); g.lineWidth = 2.2; g.strokeStyle = '#8a5a2e'; g.stroke(); } },
  { n: 'Gold Kicks', d: g => { cosRect(g, -4, -3, 13, 5.5, '#ffc81e', 2.5); g.fillStyle = '#fff2a0'; g.fillRect(-1, -2, 4, 1.2); g.fillStyle = '#d8a000'; g.fillRect(-4, 1.4, 13, 1.2); } },
];
const COS_N = 20;
function cosRandom() { const r = n => Math.floor(Math.random() * (n + 1)); return [r(HATS.length), r(TOPS.length), r(SHOES.length), r(FINISHERS.length), Math.random() < .2 ? r(PAINTS.length) : 0]; }
function cosOk(a) { if (!Array.isArray(a) || a.length < 3) return [0, 0, 0, 0, 0]; const mx = [HATS.length, TOPS.length, SHOES.length, typeof FINISHERS !== 'undefined' ? FINISHERS.length : 0, typeof PAINTS !== 'undefined' ? PAINTS.length : 0]; return mx.map((m, i) => clamp(Math.floor(+a[i] || 0), 0, m)); }
function cosFrame(g, a, b, face) { g.translate(a.x, a.y); g.rotate(Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2); g.scale(face, 1); return Math.hypot(b.x - a.x, b.y - a.y); }
// layer: 'back' (behind the body), 'body' (after the legs and torso), 'head' (after the head), 'front' (after the front arm)
function cosDraw(g, J, col, face, cos, layer) {
  if (!cos) return; const h = HATS[cos[0] - 1], t = TOPS[cos[1] - 1], s = SHOES[cos[2] - 1];
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  if (layer === 'back' && t && t.back) { g.save(); const L = cosFrame(g, J[1], J[2], face); t.back(g, L, col); g.restore(); }
  if (layer === 'body') {
    if (s) for (const [k, f] of [[7, 8], [9, 10]]) { g.save(); g.translate(J[f].x, J[f].y + 1); g.scale(face, 1); s.d(g, col); g.restore(); }
    if (t && t.sl) { const [len, c] = t.sl; cosLine(g, [J[1].x, J[1].y, J[1].x + (J[3].x - J[1].x) * Math.min(1, len * 2), J[1].y + (J[3].y - J[1].y) * Math.min(1, len * 2)], 7.2, c || col); if (len >= 1) cosLine(g, [J[3].x, J[3].y, J[3].x + (J[4].x - J[3].x) * .6, J[3].y + (J[4].y - J[3].y) * .6], 6.8, c || col, false); }
    if (t && t.d) { g.save(); const L = cosFrame(g, J[1], J[2], face); t.d(g, L, col); g.restore(); }
  }
  if (layer === 'head' && h) { g.save(); g.translate(J[0].x, J[0].y); g.rotate(Math.atan2(J[0].y - J[1].y, J[0].x - J[1].x) + Math.PI / 2); g.scale(face, 1); h.d(g, col); g.restore(); }
  if (layer === 'front' && t && t.sl) { const [len, c] = t.sl; cosLine(g, [J[1].x, J[1].y, J[1].x + (J[5].x - J[1].x) * Math.min(1, len * 2), J[1].y + (J[5].y - J[1].y) * Math.min(1, len * 2)], 7.2, c || col); if (len >= 1) cosLine(g, [J[5].x, J[5].y, J[5].x + (J[6].x - J[5].x) * .6, J[5].y + (J[6].y - J[5].y) * .6], 6.8, c || col, false); }
  g.restore();
}
