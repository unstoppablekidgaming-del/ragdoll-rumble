// ================================================================
//  WOUNDS: every hit leaves a mark that matches the weapon, and dents the body.
//  The host decides the wound; addWound is replayed on every client.
// ================================================================
const WSEGS = [[1, 2, 6], [1, 2, 6], [1, 2, 6], [0, 0, 3], [1, 3, 2], [3, 4, 1], [1, 5, 2], [5, 6, 1], [2, 7, 2], [7, 8, 1], [2, 9, 2], [9, 10, 1]];
const ENERGY = new Set(['pulse', 'rail', 'laser', 'burst', 'tesla', 'nova', 'sunburst', 'blackhole', 'bouncer', 'blade', 'orb']);
function woundType(dmg, src, wname, o) {
  if (o.explosion) return 'blast'; if (o.burn) return 'burn';
  let w = wname ? WEAPONS.find(x => x.name === wname) : null; if (!w && src && src.weapon && !/fist|punch|kick|slam|hay/i.test(wname || '')) w = src.weapon;
  if (!w) return 'blunt';
  if (w.id === 'cryo') return 'frost'; if (w.id === 'flamer' || w.kind === 'flame') return 'burn';
  if (ENERGY.has(w.id) || w.kind === 'beam') return 'energy';
  if (w.kind === 'melee') return (w.id === 'bat' || w.id === 'hammer') ? 'blunt' : w.id === 'spear' ? 'stab' : 'slash';
  if (w.cat === 'shotgun' || w.id === 'flak') return 'pellet';
  if (w.cat === 'sniper' || w.id === 'revolver' || w.id === 'dmr') return 'big';
  if (w.cat === 'explosive') return 'blast';
  return 'bullet';
}
function addWound(p, type, dmg, seed, seg = -1, tt = -1, dx = 0, dy = 0) {
  if (!p || !p.joints) return; const R = mulberry(seed | 0);
  if (!p.wounds) p.wounds = []; if (!p.dent) p.dent = new Array(22).fill(0);
  const n = type === 'pellet' ? 2 + Math.floor(R() * 2) : 1;
  for (let k = 0; k < n; k++) {
    let tot = 0; for (const s of WSEGS) tot += s[2]; let r = R() * tot, si = 0; for (; si < WSEGS.length; si++) { r -= WSEGS[si][2]; if (r <= 0) break; }
    if (seg >= 0 && k === 0) si = seg;
    const [a, b] = WSEGS[Math.min(si, WSEGS.length - 1)], t0 = .15 + R() * .7;
    const w = { a, b, t: seg >= 0 && k === 0 && tt >= 0 ? clamp(tt, .08, .95) : t0, dx, dy, spurt: SPURT[type] || 0, side: (R() - .5) * 1.4, type, sz: clamp(dmg / 14, .7, 2.4) * (type === 'big' ? 1.5 : type === 'blast' ? 1.8 : 1), ang: (R() - .5) * 1.2, born: G.t, drip: R() * 4 + 3, sd: (seed * 13 + k * 7) | 0 };
    p.wounds.push(w); if (p.wounds.length > 26) p.wounds.shift();
    // misshape: push the joints of the hit bone (and the bone's far joint harder)
    const mag = clamp(dmg / 7, 1, 7) * (type === 'blunt' ? 1.5 : type === 'blast' ? 1.7 : type === 'big' ? 1.3 : 1);
    for (const [j, f] of [[b, 1], [a, .45]]) { if (j === 2) continue; const an = R() * TAU; p.dent[j * 2] = clamp(p.dent[j * 2] + Math.cos(an) * mag * f, -11, 11); p.dent[j * 2 + 1] = clamp(p.dent[j * 2 + 1] + Math.sin(an) * mag * f, -11, 11); }
  }
}
// the drawn body: joints plus the accumulated dents (in the fighter's facing frame)
const _DJ = Array.from({ length: 11 }, () => ({ x: 0, y: 0 }));
function dentedJoints(p) {
  const J = p.joints, D = p.dent; if (!D) return J; const f = p.face || 1;
  for (let i = 0; i < 11; i++) { _DJ[i].x = J[i].x + D[i * 2] * f; _DJ[i].y = J[i].y + D[i * 2 + 1]; } return _DJ;
}
function drawWounds(g, p, J) {
  if (!p.wounds || !p.wounds.length) return;
  g.save(); g.lineCap = 'round';
  for (const w of p.wounds) {
    const A = J[w.a], B = J[w.b], x = A.x + (B.x - A.x) * w.t, y = A.y + (B.y - A.y) * w.t, ba = w.a === w.b ? 0 : Math.atan2(B.y - A.y, B.x - A.x);
    const px = w.a === w.b ? w.side * 5 : -Math.sin(ba) * w.side * 2.2, py = w.a === w.b ? -2 + Math.abs(w.side) * 3 : Math.cos(ba) * w.side * 2.2, s = w.sz, age = G.t - w.born;
    g.save(); g.translate(x + px, y + py);
    const drip = (len, wdt) => { const L = Math.min(w.drip, age * 6) * len; if (L > .5) { g.strokeStyle = '#8a0e18'; g.lineWidth = wdt; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, L); g.stroke(); g.fillStyle = '#8a0e18'; g.beginPath(); g.arc(0, L, wdt * .7, 0, TAU); g.fill(); } };
    switch (w.type) {
      case 'bullet': case 'big': { drip(1, 1.3 * s); g.fillStyle = '#b0101e'; g.beginPath(); g.arc(0, 0, 2.6 * s, 0, TAU); g.fill(); g.fillStyle = '#2a0006'; g.beginPath(); g.arc(0, 0, 1.4 * s, 0, TAU); g.fill(); break; }
      case 'pellet': { const R = mulberry(w.sd); for (let i = 0; i < 4; i++) { const ox = (R() - .5) * 7, oy = (R() - .5) * 7; g.fillStyle = '#a3121e'; g.beginPath(); g.arc(ox, oy, 1.6, 0, TAU); g.fill(); g.fillStyle = '#2a0006'; g.beginPath(); g.arc(ox, oy, .8, 0, TAU); g.fill(); } drip(.8, 1.2); break; }
      case 'slash': case 'stab': { g.rotate(ba + Math.PI / 2 + w.ang); const l = (w.type === 'stab' ? 3.5 : 7) * Math.min(1.6, s); drip(1.2, 1.4); g.strokeStyle = '#6a0010'; g.lineWidth = 3; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.strokeStyle = '#d81a2a'; g.lineWidth = 1.3; g.stroke(); break; }
      case 'blunt': { g.fillStyle = 'rgba(70,20,70,.55)'; g.beginPath(); g.ellipse(0, 0, 4 * s, 3 * s, w.ang, 0, TAU); g.fill(); g.fillStyle = 'rgba(160,20,30,.75)'; g.beginPath(); g.arc(.5, -.5, 1.5 * s, 0, TAU); g.fill(); if (s > 1.2) drip(.6, 1); break; }
      case 'blast': { g.fillStyle = 'rgba(20,12,10,.85)'; g.beginPath(); g.ellipse(0, 0, 5 * s * .7, 3.6 * s * .7, w.ang, 0, TAU); g.fill(); g.fillStyle = '#a3121e'; g.beginPath(); g.arc(1, 0, 1.8 * s * .7, 0, TAU); g.fill(); drip(1.1, 1.5); break; }
      case 'burn': { g.fillStyle = 'rgba(25,15,10,.8)'; g.beginPath(); g.ellipse(0, 0, 4 * s, 3 * s, w.ang, 0, TAU); g.fill(); if (age < 2) { g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 8 * s, '#ff7a1a', (2 - age) * .35); g.globalCompositeOperation = 'source-over'; } break; }
      case 'energy': { g.fillStyle = '#1a0a08'; g.beginPath(); g.arc(0, 0, 2.4 * s, 0, TAU); g.fill(); g.strokeStyle = age < 1.5 ? '#ffb347' : '#7a2a10'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 2.6 * s, 0, TAU); g.stroke(); if (age < 1.5) { g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 9 * s, '#ff8a30', (1.5 - age) * .5); g.globalCompositeOperation = 'source-over'; } drip(.4, 1); break; }
      case 'splat': { g.rotate(ba + w.ang * .4); const l = 3 + s * 2.6; g.globalAlpha = .9; g.fillStyle = '#7a0a12'; g.beginPath(); g.ellipse(0, 0, l, 2.6, 0, 0, TAU); g.fill(); g.fillStyle = '#9c101c'; g.beginPath(); g.ellipse(l * .3, -.4, l * .45, 1.5, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.rotate(-(ba + w.ang * .4)); drip(1.4, 1.3); break; }
      case 'frost': { g.fillStyle = 'rgba(200,240,255,.85)'; for (let i = 0; i < 5; i++) { const an = i * 1.256 + w.ang; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(an) * 4 * s, Math.sin(an) * 4 * s); g.lineTo(Math.cos(an + .4) * 1.6 * s, Math.sin(an + .4) * 1.6 * s); g.fill(); } break; }
    }
    g.restore();
    if (w.type !== 'burn' && w.type !== 'frost' && w.type !== 'energy' && A !== B) { const R = mulberry(w.sd + 3), n = 2 + Math.floor(R() * 3); g.fillStyle = '#8a0d18';
      for (let i = 0; i < n; i++) { const tt = clamp(w.t + (R() - .5) * .45, 0, 1), o = (R() - .5) * 5, fx = A.x + (B.x - A.x) * tt - Math.sin(ba) * o, fy = A.y + (B.y - A.y) * tt + Math.cos(ba) * o, r = .6 + R() * 1.3; g.beginPath(); g.arc(fx, fy, r, 0, TAU); g.fill(); } }
  }
  g.restore();
}
function woundTick() {
  for (const p of G.players) {
    if ((p.alive && p._wDead) || (p.alive && p.hp > (p._wHp ?? p.hp) + 25)) { p.wounds = null; p.dent = null; }   // fresh fighter (respawn or new round); the dead keep theirs
    p._wDead = !p.alive; p._wHp = p.alive ? p.hp : undefined;
    if (p.dent) for (let i = 0; i < 22; i++) p.dent[i] *= .9995;   // dents slowly settle a little but never fully
  }
}
