
// ================================================================
//  WORLD STATE
// ================================================================
const GRAV = 2400, JUMP = 900, PGRAV = .6, STEP = 1 / 120;   // fighters use floaty low gravity (PGRAV) with a high jump
const G = {
  state: 'menu', t: 0, map: null, players: [], projs: [], parts: [], tracers: [], bolts: [], decals: [], props: [], items: [], rags: [], lights: [], pops: [],
  timeScale: 1, slow: 0, slowAmt: 1, hitstop: 0, trauma: 0, impact: 0, impactX: 0, impactY: 0, impactCol: '#fff', flash: 0, flashCol: '#fff',
  cam: { x: 900, y: 500, z: .6 }, killcam: null, letter: 0, round: 0, banner: null, feed: [], attract: false, roundOver: 0, crateT: 2, cd: 0,
  mapQueue: [], mapIdx: 0, wipe: 0, wipeCol: '#fff', winner: null, paused: false
};
const BONES = [[0, 1], [1, 2], [1, 3], [3, 4], [1, 5], [5, 6], [2, 7], [7, 8], [2, 9], [9, 10]];

// ---------------- FX helpers ----------------
function addP(o) { const cap = SET.fx ? 2400 : 800; if (G.parts.length >= cap) G.parts.splice(0, 60); G.parts.push(o); return o; }
function part(x, y, vx, vy, life, sz, col, k, o) {
  return addP({ x, y, vx, vy, life, t: life, sz, col, k, g: o && o.g || 0, dr: o && o.dr || 0, add: !!(o && o.add), rot: o && o.rot !== undefined ? o.rot : rand(0, TAU), vr: o && o.vr || 0, grow: o && o.grow || 0, w: o && o.w || 0 });
}
function sparks(x, y, ang, spread, n, s0, s1, col, life = .3) { for (let i = 0; i < n; i++) { const a = ang + rand(-spread, spread), s = rand(s0, s1); part(x, y, Math.cos(a) * s, Math.sin(a) * s, life * rand(.6, 1.2), rand(1.5, 3), col, 'spark', { g: 900, dr: 3, add: true }); } }
function smoke(x, y, n, col = '#555', sz = 14, life = 1) { for (let i = 0; i < n; i++) part(x + rand(-8, 8), y + rand(-8, 8), rand(-40, 40), rand(-90, -20), life * rand(.7, 1.3), sz * rand(.6, 1.3), col, 'smoke', { dr: 1.5, grow: sz * 1.4 }); }
function dust(x, y, n, col = '#ddd') { for (let i = 0; i < n; i++) part(x, y - 2, rand(-180, 180), rand(-90, -10), rand(.3, .6), rand(4, 8), col, 'smoke', { dr: 4, grow: 14 }); }
function paint(x, y, dx, dy, col, n) {
  const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  for (let i = 0; i < n; i++) { const s = rand(120, 650); part(x, y, ux * s + rand(-200, 200), uy * s + rand(-260, 120), rand(.5, 1.1), rand(2.5, 6), col, 'paint', { g: 1500, dr: .6 }); }
}
function debris(x, y, n, col, sz = 6, spd = 500) { for (let i = 0; i < n; i++) part(x + rand(-10, 10), y + rand(-10, 10), rand(-spd, spd), rand(-spd * 1.2, spd * .2), rand(.7, 1.4), rand(sz * .5, sz * 1.4), col, 'debris', { g: 1800, vr: rand(-15, 15) }); }
function light(x, y, r, col, life = .12, a = 1) { G.lights.push({ x, y, r, col, life, t: life, a }); }
function ring(x, y, r, col, life = .35, w = 6) { part(x, y, 0, 0, life, r, col, 'ring', { add: true, w }); }
function addShake(px) { G.trauma = Math.min(1, G.trauma + px / 30 * SET.shake); }
// unarmed moves: timings (s), damage, knockback, hitbox reach/radius, limb (h=hand, f=foot)
const MOVES = {
  jab: { dur: .17, a0: .03, a1: .12, dmg: 9, kx: 380, ky: -150, reach: 30, r: 24, limb: 'h', cool: .19, name: 'Fists' },
  cross: { dur: .26, a0: .06, a1: .17, dmg: 15, kx: 780, ky: -260, reach: 36, r: 28, limb: 'h', cool: .34, heavy: true, name: 'Fists' },
  upper: { dur: .26, a0: .04, a1: .16, dmg: 13, kx: 120, ky: -760, reach: 30, r: 30, limb: 'h', cool: .38, name: 'Uppercut' },
  sweep: { dur: .3, a0: .06, a1: .18, dmg: 8, kx: 260, ky: -360, reach: 34, r: 26, limb: 'f', cool: .42, trip: .75, name: 'Sweep Kick' },
  fly: { dur: .4, a0: .02, a1: .34, dmg: 15, kx: 840, ky: -300, reach: 32, r: 28, limb: 'f', cool: .45, name: 'Flying Kick' },
  dive: { dur: .7, a0: .02, a1: .7, dmg: 18, kx: 420, ky: 600, reach: 26, r: 28, limb: 'f', cool: .45, name: 'Dive Kick' },
  wallkick: { dur: .34, a0: .02, a1: .26, dmg: 14, kx: 820, ky: -320, reach: 32, r: 28, limb: 'f', cool: .4, name: 'Wall Kick' },
  kick: { dur: .3, a0: .07, a1: .19, dmg: 12, kx: 300, ky: -200, reach: 38, r: 27, limb: 'f', cool: .4, down: .5, name: 'Kick' },
  hay: { dur: .34, a0: .08, a1: .2, dmg: 18, kx: 1000, ky: -380, reach: 40, r: 32, limb: 'h', cool: .5, heavy: true, name: 'Haymaker' },
};
function hitStop(s) { G.hitstop = Math.max(G.hitstop, s); }
// manga-style impact frames. kind: hit | kill | final | boss
const IMPACT_DUR = { hit: .12, kill: .3, final: .56, boss: .5 };
function impactFrame(x, y, col, kind) {
  if (!SET.impact || G.attract) return;
  const soft = SET.impact === 'soft'; if (soft && kind === 'hit') return;
  const dur = IMPACT_DUR[kind] * (soft ? .5 : 1);
  if (G.impact > 0 && G.impact > dur) return;
  if (kind === 'hit' && G.impactCd > 0) return;
  G.impact = G.impactDur = dur; G.impactKind = soft ? 'soft' : kind; G.impactX = x; G.impactY = y; G.impactCol = col; G.impactSnapped = false; G.impactSeed = (Math.random() * 1e6) | 0;
  G.impactCd = .7; hitStop(dur * .95); Snd.smash(kind === 'hit' ? .5 : kind === 'kill' ? .8 : 1.2);
}
function slowmo(amt, dur) { if (!SET.slowmo) return; if (G.slow <= 0 || amt <= G.slowAmt) { G.slowAmt = amt; G.slow = Math.max(G.slow, dur); G.slowDur = Math.max(G.slow, dur); } }
function addDecal(x, y, r, col, a = .9, ang, st) {
  const m = G.map; if (!m) return;
  for (const s of m.plats) { if (!s.alive) continue; if (x >= s.x - 2 && x <= s.x + s.w + 2 && y >= s.y - 4 && y <= s.y + Math.min(s.h, 900) + 2) {
    G.decals.push({ pl: s, rx: clamp(x, s.x, s.x + s.w) - s.x, ry: clamp(y, s.y, s.y + s.h) - s.y, r, col, a, rot: rand(0, TAU), ang, st: st || 0, born: G.t, sd: (Math.random() * 1e6) | 0 }); if (G.decals.length > 1200) G.decals.shift(); return true; } }
  return false;
}
function popText(x, y, txt, col, size = 20) { G.pops.push({ x, y, txt, col, size, t: 0, life: 1.1 }); }

// ---------------- collision ----------------
function moveBody(a, dt, isPlayer) {
  const m = G.map;
  if (a.ground && a.ground.alive) { a.x += a.ground.dx || 0; a.y += a.ground.dy || 0; if (a.ground.conv && a.ground.alive && (G.state !== 'countdown' || G.attract)) a.x += a.ground.conv * dt; }
  const prevB = a.y, prevX = a.x, hw = a.w / 2;
  a.x += a.vx * dt; a.wall = 0;
  const solids = m.plats;
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i]; if (!s.alive || s.oneway || s.tilt) continue;
    if (a.x + hw > s.x && a.x - hw < s.x + s.w && a.y > s.y + .5 && a.y - a.h < s.y + s.h) {
      if (prevX <= s.x + s.w / 2) { a.x = s.x - hw; a.wall = 1; } else { a.x = s.x + s.w + hw; a.wall = -1; }
      if (a.vx * a.wall > 0) a.vx = isPlayer ? 0 : -a.vx * .25;
    }
  }
  for (const s of G.props) {
    if (s === a || !s.alive) continue; const sx = s.x - s.w / 2;
    if (a.x + hw > sx && a.x - hw < sx + s.w && a.y > s.y - s.h + .5 && a.y - a.h < s.y) {
      const side = prevX <= s.x ? 1 : -1;
      if (isPlayer && a.vx * side > 0) { s.vx = a.vx * .8; s.pushT = .12; }
      a.x = side > 0 ? sx - hw : sx + s.w + hw; a.wall = isPlayer ? 0 : side;
      if (a.vx * side > 0) a.vx = isPlayer ? a.vx * .8 : -a.vx * .2;
    }
  }
  a.y += a.vy * dt; a.grounded = false; a.ground = null;
  for (let i = 0; i < solids.length; i++) {
    const s = solids[i]; if (!s.alive || s.tilt) continue;
    if (!(a.x + hw > s.x && a.x - hw < s.x + s.w)) continue;
    const tol = 6 + Math.abs(s.dy || 0);
    if (s.oneway) { if (a.vy >= 0 && !(a.dropT > 0) && prevB <= s.y + tol && a.y >= s.y) landOn(a, s); continue; }
    if (a.y > s.y && a.y - a.h < s.y + s.h) {
      if (prevB - a.h * .5 < s.y + s.h * .5) landOn(a, s);
      else { a.y = s.y + s.h + a.h; if (a.vy < 0) a.vy = 0; }
    }
  }
  for (const s of G.props) {
    if (s === a || !s.alive) continue; const sx = s.x - s.w / 2, sy = s.y - s.h;
    if (!(a.x + hw > sx && a.x - hw < sx + s.w)) continue;
    if (a.y > sy && a.y - a.h < s.y) {
      if (prevB - a.h * .5 < sy + s.h * .5) landOn(a, s, true);
      else { a.y = s.y + a.h; if (a.vy < 0) a.vy = 0; }
    }
  }
  tiltLandAll(a, prevB);
}
function landOn(a, s, isProp) {
  const top = isProp ? s.y - s.h : s.y;
  a.y = top; a.landV = a.vy;
  if (s.bouncy && a.vy > -50) { a.vy = -1500 * Math.sqrt(G.map.grav * (a.isPlayer ? PGRAV : 1)); s.squish = 1; Snd.bounce(); a.grounded = false; a.ground = null; ring(a.x, top, 30, '#ffffff', .3, 4); if (a.isPlayer) a.bounced = .4; return; }
  if (a.vy > 0) a.vy = 0;
  a.grounded = true; a.ground = isProp ? s : s;
  if (s.crumble && a.isPlayer && !(s.crT > 0)) s.crT = .0001;
}
function solidAt(x, y, oneways) {
  for (const s of G.map.plats) { if (!s.alive || s.tilt || (s.oneway && !oneways)) continue; if (x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return s; }
  return null;
}
function rayWalls(x, y, x2, y2, ignoreOneway = false) {
  let best = null;
  for (const s of G.map.plats) { if (!s.alive || s.tilt || (ignoreOneway && s.oneway)) continue; const r = segRect(x, y, x2, y2, s.x, s.y, s.w, s.oneway ? s.h : Math.min(s.h, 2000)); if (r && (!best || r.t < best.t)) { best = r; best.obj = s; } }
  for (const s of G.props) { if (!s.alive) continue; const r = segRect(x, y, x2, y2, s.x - s.w / 2, s.y - s.h, s.w, s.h); if (r && (!best || r.t < best.t)) { best = r; best.obj = s; best.prop = true; } }
  return best;
}
function hitObj(obj, isProp, dmg, x, y, vx, vy, owner) {
  if (isProp) { obj.hp -= dmg; obj.vx += vx * .04; obj.vy += vy * .02 - 60; obj.vr = (obj.vr || 0) + vx * .0015 + rand(-.5, .5); if (obj.hp <= 0) breakProp(obj, owner); }
  else if (obj.hp > 0 && obj.alive) { obj.hp -= dmg; obj.hitFlash = .1; if (obj.hp <= 0) breakPlat(obj); }
}
function breakPlat(s) {
  if (s.loose) {
    if (s.falling) return; s.falling = true; s.fvy = 0; s.vr = rand(-1.6, 1.6); Snd.crate(); debris(s.x + s.w / 2, s.y + 9, 6, '#a5703d', 6, 220); addShake(3);
    for (const o of G.map.plats) if (o.loose && !o.falling && o !== s && Math.abs(o.y - s.y) < 4 && (Math.abs(o.x - (s.x + s.w)) < 3 || Math.abs(o.x + o.w - s.x) < 3)) o.load = Math.max(o.load || 0, 1.3);
    return;
  }
  s.alive = false; s.broken = true; debris(s.x + s.w / 2, s.y + 8, 26, '#a5703d', 9, 420); for (let i = 0; i < 6; i++) debris(s.x + rand(0, s.w), s.y, 2, '#6b4220', 12, 200);
  Snd.crate(); addShake(6);
  if (s.sup) supportBroken(s);
  checkCrumbs();
}
function breakProp(p, owner) {
  if (!p.alive) return; p.alive = false;
  if (p.kind === 'barrel') { explode(p.x, p.y - p.h / 2, 140, 85, owner || null, 'Barrel'); }
  else { debris(p.x, p.y - p.h / 2, 14, '#a8743e', 8, 360); Snd.crate(); }
}

// ---------------- explosions ----------------
function explode(x, y, R, dmg, owner, wname, noSelf) {
  for (const p of G.players) {
    if (!p.alive || (noSelf && p === owner)) continue; const cx = p.x, cy = p.y - 40, dx = cx - x, dy = cy - y, d = Math.hypot(dx, dy);
    if (d < R * 1.15) { const f = 1 - d / (R * 1.15), ux = d ? dx / d : 0, uy = d ? dy / d : -1; p.hurt(dmg * (.35 + .65 * f), ux * 1500 * f, uy * 1300 * f - 520 * f, owner, wname, { explosion: true, fx: x }); }
  }
  for (const pr of G.props) { if (!pr.alive) continue; const dx = pr.x - x, dy = pr.y - pr.h / 2 - y, d = Math.hypot(dx, dy); if (d < R * 1.3) { const f = 1 - d / (R * 1.3); pr.vx += dx / (d || 1) * 1100 * f; pr.vy -= 600 * f; pr.vr = (pr.vr || 0) + sgn(dx || 1) * rand(4, 12) * f; pr.hp -= 60 * f; if (pr.hp <= 0) { if (pr.kind === 'barrel') pr.fuse = pr.fuse || .12; else breakProp(pr, owner); } } }
  for (const it of G.items) { const dx = it.x - x, dy = it.y - y, d = Math.hypot(dx, dy); if (d < R * 1.4) { const f = 1 - d / (R * 1.4); it.vx += dx / (d || 1) * 1100 * f; it.vy -= 700 * f; it.vr += rand(-20, 20); } }
  for (const r of G.rags) r.impulse(x, y, R * 1.6, 22);
  for (const s of G.map.plats) { if (s.hp > 0 && s.alive) { const cx = clamp(x, s.x, s.x + s.w), cy = clamp(y, s.y, s.y + s.h); if (Math.hypot(cx - x, cy - y) < R) breakPlat(s); } }
  for (const B of G.tgts) if (B.alive() && owner !== B.o) { const d = Math.hypot(B.x - x, B.y - y); if (d < R + B.r) B.hit(dmg * (1 - d / (R + B.r)) * 1.3 + 8, owner, (B.x - x) / (d || 1) * 1100, (B.y - y) / (d || 1) * 1100 - 300); }
  explodeFx(x, y, R);
}
function explodeFx(x, y, R) {
  light(x, y, R * 3.2, '#ffb050', .35, 1); light(x, y, R * 1.4, '#ffffff', .12, 1);
  ring(x, y, R * 1.3, '#ffe3a0', .32, 10); ring(x, y, R * .8, '#ffffff', .18, 4);
  for (let i = 0; i < 26; i++) { const a = rand(0, TAU), s = rand(50, 520); part(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(.3, .7), rand(14, 30), pick(['#ffef9a', '#ffb347', '#ff6a1a', '#ff3d1a']), 'fire', { dr: 4, add: true, grow: -10 }); }
  for (let i = 0; i < 18; i++) { const a = rand(0, TAU), s = rand(30, 260); part(x + Math.cos(a) * 20, y + Math.sin(a) * 20, Math.cos(a) * s, Math.sin(a) * s - 60, rand(1, 2.2), rand(18, 34), pick(['#3a3a3a', '#555', '#2a2525']), 'smoke', { dr: 2.2, grow: 30 }); }
  sparks(x, y, 0, Math.PI, 30, 300, 1300, '#ffd27a', .6);
  debris(x, y, 8, '#2b2b2b', 5, 600);
  const big = R >= 120;
  for (let i = 0; i < (big ? 9 : 4); i++) { const a = rand(0, TAU), d = rand(0, R * .5); part(x + Math.cos(a) * d, y + Math.sin(a) * d, rand(-40, 40), rand(-70, -25), rand(2.4, 3.8), Math.min(46, rand(R * .14, R * .24)), pick(['#1c1717', '#262020', '#2e2626']), 'blob', { dr: .8, grow: Math.min(14, R * .05) }); }
  for (let i = 0; i < (big ? 8 : 3); i++) part(x, y, rand(-650, 650), rand(-900, -250), rand(1.2, 2), rand(6, 11), '#3a2018', 'debris', { g: 1700, vr: rand(-12, 12), burn: true });
  if (big) { part(x, y, 0, -20, .45, R * .9, '#fff3c0', 'fire', { add: true, grow: -R * 1.6 }); }
  addDecal(x, y + 8, R * .5, 'rgba(0,0,0,.55)', 1) || addDecal(x, y + 40, R * .45, 'rgba(0,0,0,.5)', 1);
  explodeGlow(x, y, R);
  Snd.boom(R / 120); addShake(Math.max(8, R / 4.5)); hitStop(.035);
}

// ================================================================
//  PLAYER
// ================================================================
class Player {
  constructor(idx, slot) {
    this.idx = idx; this.slot = slot; this.mode = slot.mode; this.cpu = slot.mode === 'cpu';
    this.color = COLORS[slot.color].c; this.cname = COLORS[slot.color].n; this.score = 0;
    this.name = (slot.name || '').trim() || (slot.mode === 'cpu' ? 'CPU ' + (idx + 1) : 'P' + (idx + 1));
    this.stats = { kills: 0, deaths: 0, dmg: 0, wins: 0, shots: 0 };
    this.cos = slot.cos ? cosOk(slot.cos) : slot.mode === 'cpu' ? cosRandom() : [0, 0, 0];
    this.in = readInput(''); this.prevIn = this.in; this.ai = { t: 0, jumpCd: 0, react: 0, strafe: 0, stuck: 0, lastX: 0 };
    this.isPlayer = true; this.w = 24; this.h = 74;
    this.T = []; this.off = []; this.joints = [];
    for (let i = 0; i < 11; i++) { this.T.push({ x: 0, y: 0 }); this.off.push({ x: 0, y: 0, vx: 0, vy: 0 }); this.joints.push({ x: 0, y: 0 }); }
  }
  spawn(x, y) {
    Object.assign(this, { x, y, vx: 0, vy: 0, alive: true, hp: SET.hp, maxhp: SET.hp, face: x < G.map.W / 2 ? 1 : -1, weapon: null, ammo: 0, cool: 0, grounded: false, ground: null,
      wasGrounded: false, coyote: 0, jumpBuf: 0, atkBuf: 0, dropT: 0, wallT: 0, wallDir: 0, punchT: 0, punchHand: 0, punchHit: false, mv: null, combo: 0, comboT: 0, hold: 0, chg: 0, airMoves: 0, ledge: null, ledgeCd: 0, cling: 0, flipT: 0, flipDir: 1, swingT: 0, swingDur: 1, swingHits: null,
      hitT: 0, blocking: false, blockT: 0, guard: 1, guardBroken: 0, frozen: 0, burn: 0, stun: 0, kick: 0, spin: 0, charge: 0, burstLeft: 0, burstT: 0, beamSegs: null,
      phase: 0, landSquash: 0, spawnInv: 1.0, wepPop: 0, lastHit: null, lastHitT: -9, lastW: '', bounced: 0, throwT: 0, deathT: 0, flameT: 0 });
    this.aim = this.face > 0 ? 0 : Math.PI;
    for (const o of this.off) { o.x = o.y = o.vx = o.vy = 0; }
    this.limp = 0; this.muscle = 1; this.titan = null; this.w = 24; this.h = 74; this.pts = null; this.lastBX = x; this.lastBY = y;
    this.computePose(0); for (let i = 0; i < 11; i++) { this.joints[i].x = this.T[i].x; this.joints[i].y = this.T[i].y; }
    this.prevIn = readInput('');
    this.kb = (this.kb || 0) + 1;
  }
  poll() {
    const s = this.cpu ? this.aiIn || readInput('') : this.mode === 'net' ? netInputFor(this) : readInput(this.mode);
    const p = this.prevIn;
    if (s.jump && !p.jump) this.jumpBuf = .13;
    if (s.attack && !p.attack) this.atkBuf = .14;
    if (s.throw && !p.throw) this.thrBuf = .35;
    if (s.kick && !p.kick) this.kickBuf = .14;
    if (s.upper && !p.upper) this.upBuf = .14;
    this.downPressed = s.down && !p.down;
    this.prevIn = s; this.in = s;
  }
  get chestX() { return this.x; } get chestY() { return this.y - 46; }
  update(dt) {
    if (!this.alive) return;
    if (this.mode === 'net' && NET.role === 'host') netRemoteMove(this);
    const m = G.map, inp = this.in, gS = m.grav;
    this.cool -= dt; this.jumpBuf -= dt; this.atkBuf -= dt; this.thrBuf = (this.thrBuf || 0) - dt; this.coyote -= dt; this.wallT -= dt; this.dropT = Math.max(0, this.dropT - dt);
    this.hitT -= dt; this.kick = Math.max(0, this.kick - dt * 8); if (G.state !== 'countdown' || G.attract) this.spawnInv -= dt; this.wepPop -= dt; this.landSquash = Math.max(0, this.landSquash - dt * 5);
    this.stun -= dt; this.bounced -= dt; this.throwT -= dt; this.ledgeCd -= dt; if (this.grounded) this.airMoves = 0;
    if (this.frozen > 0) { this.frozen -= dt; if (this.frozen <= 0) { Snd.shatter(); debris(this.x, this.y - 40, 14, '#bff4ff', 6, 300); } }
    if (this.burn > 0) {
      this.burn -= dt; this.flameT -= dt;
      if (this.flameT <= 0) { this.flameT = .03; part(this.x + rand(-10, 10), this.y - rand(10, 70), rand(-30, 30), rand(-160, -60), rand(.25, .5), rand(6, 12), pick(['#ffb347', '#ff6a1a', '#ffe27a']), 'fire', { add: true, grow: -14 }); }
      this.hp -= 9 * dt; if (this.lastHit) this.lastHit.stats.dmg += 9 * dt;
      if (this.hp <= 0) { this.die(0, -200, this.lastHit, this.lastW || 'Fire', { burn: true }); return; }
    }
    if (this.limp > 0) { this.limp -= dt; if (this.limp <= 0) { this.muscle = .25; this.vy = Math.min(this.vy, -180); } }
    this.muscle = Math.min(1, this.muscle + dt * 1.05);
    if (this.titan) { titanMove(this, dt); return; }
    const ctl = !(this.frozen > 0) && !(this.stun > 0) && !(this.limp > 0) && !(this.tagFreeze > 0 && G.state === 'play') && !(G.state === 'countdown' && !G.attract);  // nobody moves until GO
    const dir = ctl ? (inp.right - inp.left) : 0;
    // ledge hang: hold on to a platform edge, climb up with jump/up, drop with down/away
    if (this.ledge) {
      const L = this.ledge, s = L.s;
      if (!s.alive || !ctl) this.ledge = null;
      else {
        const cx = L.d > 0 ? s.x : s.x + s.w; L.t += dt;
        this.x = cx - L.d * (this.w / 2 + 1); this.y = s.y + 60; this.vx = 0; this.vy = 0; this.grounded = false; this.ground = null; this.face = L.d;
        if (L.t > .12 && (inp.jump || inp.up) && !solidAt(cx + L.d * 18, s.y - 40, false)) {
          this.ledge = null; this.x = cx + L.d * 18; this.y = s.y - 2; this.vy = -360; this.vx = L.d * 170; this.ledgeCd = .3; Snd.jump(); dust(cx + L.d * 10, s.y, 4);
          for (const i of [7, 8, 9, 10]) this.off[i].vy += 140;
        } else if (L.t > .1 && (inp.down || dir === -L.d)) { this.ledge = null; this.ledgeCd = .4; this.vx = -L.d * 80; }
        if (this.ledge) { this.coyote = 0; this.wasGrounded = false; this.cling = 0; if (this.netLocal) this.localAim(dt); else this.combat(dt, ctl); this.computePose(dt); return; }
      }
    }
    // guard
    const wantBlock = ctl && inp.block && this.guardBroken <= 0 && this.swingT <= 0;
    if (wantBlock && !this.blocking && !this.grounded && !this.pbUsed && this.mv && (this.mv.k === 'jab' || this.mv.k === 'cross' || this.mv.k === 'fly' || this.mv.k === 'upper') && this.mv.t < .22) {
      // punch-block boost: punch then block straight away in the air for a quick lift
      this.pbUsed = true; this.vy = Math.min(this.vy, -640); this.vx += this.face * 170; this.airMoves = Math.max(0, this.airMoves - 1);
      dust(this.x, this.y, 4); ring(this.x, this.y - 30, 34, '#ffffff', .2, 3); Snd.jump();
    }
    if (this.grounded) this.pbUsed = false;
    if (wantBlock) { if (!this.blocking) { this.blockT = 0; } this.blocking = true; this.blockT += dt; this.guard -= dt * .42; if (this.guard <= 0) { this.guard = 0; this.guardBroken = 1.1; this.blocking = false; Snd.shatter(); popText(this.x, this.y - 100, 'GUARD BREAK', '#ff6a6a', 16); } }
    else { this.blocking = false; this.guard = Math.min(1, this.guard + dt * .32); this.guardBroken -= dt; }
    // horizontal
    const ice = this.ground && this.ground.mat === 'ice';
    const heavy = this.weapon && this.weapon.id === 'minigun' && this.spin > .05;
    const maxV = 440 * (G.tag && G.tag.it === this ? 1.18 : 1) * (this.blocking ? .42 : 1) * (heavy ? .55 : 1) * (this.chg > 0 ? .55 : 1);
    if (dir) {
      const acc = this.grounded ? (ice ? 650 : 4000) : 2600, v = this.vx * dir;
      if (v < maxV) this.vx = dir * Math.min(maxV, v + acc * dt);
      else this.vx = dir * approach(v, maxV, (this.grounded ? (ice ? 300 : 1400) : 160) * dt);
      if (!inp.aim) this.face = dir;
    } else {
      const fr = this.grounded ? (ice ? 240 : this.limp > 0 ? 1100 : 2400) : 300; this.vx = approach(this.vx, 0, fr * dt);
    }
    if (m.windF) this.vx += m.windF * dt * (this.grounded ? (ice ? 1 : .55) : 1.1);
    // jump
    if (this.grounded) this.coyote = .1;
    if (ctl && this.jumpBuf > 0) {
      const jm = gS < 1 ? .8 : 1;
      if (this.coyote > 0) {
        this.vy = -JUMP * jm; this.coyote = 0; this.jumpBuf = 0; this.grounded = false; this.ground = null; Snd.jump(); dust(this.x, this.y, 5);
        if (Math.abs(this.vx) > 380 && Math.random() < .3) { this.flipT = .42; this.flipDir = sgn(this.vx); }
        for (const i of [2, 7, 9]) this.off[i].vy += 90; for (const i of [3, 4, 5, 6]) { this.off[i].vy -= rand(120, 260); this.off[i].vx += rand(-120, 120); } this.off[0].vy += 120;
      } else if (this.wallT > 0) {
        if (dir === this.wallDir || !dir) { this.vy = -JUMP * .78 * jm; this.vx = -this.wallDir * 110; }   // climb hop: stay on the wall
        else { this.vy = -JUMP * .92 * jm; this.vx = -this.wallDir * 600; this.face = -this.wallDir; this.flipT = .42; this.flipDir = -this.wallDir; }
        this.jumpBuf = 0; this.wallT = 0; this.cling = 0; Snd.jump();
        dust(this.x + this.wallDir * 12, this.y - 30, 6);
      } else {
        let it = null;
        for (const q of G.items) { if (q.kind !== 'gun' || q.dead || q._jp === this) continue; if (Math.abs(q.x - this.x) < 34 && q.y > this.y - 34 && q.y < this.y + 44) { it = q; break; } }
        if (!it && this.wepJump > 0) it = { fake: true };
        if (it) {
          this.vy = -JUMP * .82 * jm; this.jumpBuf = 0; this.wepJump = 0; Snd.jump(); dust(this.x, this.y + 4, 4);
          if (!it.fake) { it._jp = this; it.vy = Math.max(it.vy || 0, 500); it.vx = (it.vx || 0) - this.vx * .4; sparks(it.x, it.y - 6, Math.PI / 2, 1.2, 5, 120, 300, '#ffe27a'); }
        }
      }
    }
    this.wepJump = (this.wepJump || 0) - dt;
    if (this.vy < 0 && !(ctl && inp.jump) && this.bounced <= 0) this.vy += GRAV * PGRAV * gS * 1.3 * dt;
    this.vy += GRAV * PGRAV * gS * dt;
    if (!this.grounded && this.wallT > 0 && dir === this.wallDir && this.vy > 0) { this.vy = Math.min(this.vy, this.limp > 0 ? 230 : 80); if (Math.random() < .3) part(this.x + this.wallDir * 12, this.y - 20, 0, -20, .3, 3, '#ddd', 'smoke', { grow: 6 }); }
    this.ffall = false;
    if (ctl && inp.down && !this.grounded && !this.ledge && this.vy > -200 && !(this.mv && this.mv.k === 'dive')) { this.vy += GRAV * PGRAV * gS * 2.2 * dt; this.ffall = true; if (this.vy > 600 && Math.random() < .25) part(this.x + rand(-6, 6), this.y - rand(10, 60), 0, -60, .18, 2, '#ffffff', 'dot', { add: true }); }
    this.vy = Math.min(this.vy, this.limp > 0 ? 1700 : 1150);
    if (ctl && this.downPressed && this.grounded && this.ground && this.ground.oneway) { this.dropT = .25; this.grounded = false; this.ground = null; }
    if (this.ffall && this.vy > 450 && G.state === 'play') {   // slam: drop onto someone to knock them off balance (no damage)
      for (const o of G.players) {
        if (o === this || !o.alive || o.titan || (o._slamT || 0) > G.t) continue;
        if (Math.abs(o.x - this.x) < 26 && this.y > o.y - o.h - 6 && this.y < o.y - o.h + 26) {
          o._slamT = G.t + .5; o.stun = Math.max(o.stun || 0, .35); o.muscle = Math.min(o.muscle, .3); o.vy = Math.max(o.vy, 300); o.vx += sgn(o.x - this.x || 1) * 260;
          this.vy = -420; addShake(5); dust(o.x, o.y - o.h, 6); Snd.land(1);
          for (const i of [0, 1, 2]) o.off[i].vy += 260;
        }
      }
    }
    const prevVy = this.vy;
    moveBody(this, dt, true);
    if (this.wall) { this.wallT = .14; this.wallDir = this.wall; }
    this.cling = (!this.grounded && this.wall && dir === this.wall && ctl) ? this.wall : 0;
    if (this.grounded) this.flipT = 0;
    if (!this.grounded && ctl && dir && this.vy > -160 && this.ledgeCd <= 0 && !this.titan && !(this.mv && this.mv.k === 'dive')) {
      for (const s of m.plats) {
        if (!s.alive || s.oneway || s.tilt || s.swing || s.falling || s.h < 26) continue;
        const cx = dir > 0 ? s.x : s.x + s.w, ex = this.x + dir * this.w / 2, top = this.y - this.h;
        if (Math.abs(ex - cx) < 16 && s.y > top - 22 && s.y < top + 30 && !solidAt(cx + dir * 10, s.y - 12, false)) { this.ledge = { s, d: dir, t: 0 }; this.vx = 0; this.vy = 0; this.cling = 0; Snd.land(.4); this.mv = null; break; }
      }
    }
    if (this.grounded && !this.wasGrounded) {
      const lv = Math.max(0, prevVy);
      if (lv > 300) { dust(this.x, this.y, Math.min(10, lv / 120 | 0)); Snd.land(Math.min(1.5, lv / 900)); }
      this.landSquash = Math.min(1, lv / 1400); for (const i of [0, 1, 2]) this.off[i].vy += lv * .16; for (const i of [3, 4, 5, 6]) { this.off[i].vy += lv * .1; this.off[i].vx += rand(-1, 1) * lv * .12; }
      if (lv > 1150 && !this.titan) { this.limp = Math.max(this.limp, .45); this.muscle = .08; }
    }
    this.wasGrounded = this.grounded;
    // out of bounds
    if (this.y > m.killY || this.x < -600 || this.x > m.W + 600 || this.y < -3000) { this.die(0, 0, null, '', { fell: true }); return; }
    if (this.netLocal) this.localAim(dt); else this.combat(dt, ctl);
    this.computePose(dt);
  }
  localAim(dt) {   // the online friend's own copy: aim follows their input right away
    const inp = this.in, f = this.face; let target;
    if (inp.aim) { target = Math.atan2(inp.ay, inp.ax); if (Math.abs(inp.ax) > .15) this.face = inp.ax > 0 ? 1 : -1; }
    else if (inp.up && !inp.down) target = f > 0 ? -Math.PI / 4 : -3 * Math.PI / 4; else if (inp.down && !this.grounded) target = f > 0 ? Math.PI / 4 : 3 * Math.PI / 4; else target = f > 0 ? 0 : Math.PI;
    this.aim += angDiff(this.aim, target) * Math.min(1, dt * 28);
  }
  // ---------- combat ----------
  muzzle() { const w = this.weapon, a = this.aim, g = this.gripPos(); const l = w ? w.len : 0; return { x: g.x + Math.cos(a) * l, y: g.y + Math.sin(a) * l, gx: g.x, gy: g.y }; }
  gripPos() { const sx = this.x + (this.T[1].x - this.x), sy = this.T[1].y + 3, a = this.aim, k = this.kick * 6; return { x: sx + Math.cos(a) * (17 - k), y: sy + Math.sin(a) * (17 - k) + 2 }; }
  combat(dt, ctl) {
    const inp = this.in, w = this.weapon;
    let target;
    if (inp.aim) { target = Math.atan2(inp.ay, inp.ax); if (Math.abs(inp.ax) > .15) this.face = inp.ax > 0 ? 1 : -1; }
    else { const f = this.face; if (inp.up && !inp.down) target = f > 0 ? -Math.PI / 4 : -3 * Math.PI / 4; else if (inp.down && !this.grounded) target = f > 0 ? Math.PI / 4 : 3 * Math.PI / 4; else target = f > 0 ? 0 : Math.PI; }
    this.aim += angDiff(this.aim, target) * Math.min(1, dt * 28);
    // ongoing actions
    this.mvStep(dt);
    if (this.swingT > 0) { this.swingT -= dt; this.swingCheck(); }
    if (this.burstLeft > 0 && w) { this.burstT -= dt; if (this.burstT <= 0 && this.ammo > 0) { this.fire(); this.burstLeft--; this.burstT = w.burstGap; } else if (this.ammo <= 0) this.burstLeft = 0; }
    this.beamSegs = null;
    if (ctl && G.state !== 'countdown' && this.blocking && !w && this.atkBuf > 0 && this.cool <= 0 && !this.mv) { this.atkBuf = 0; this.startMove('jab'); this.cool *= 1.5; }   // punchblock: strike while keeping guard up
    if (!ctl || G.state === 'countdown' || this.blocking) { this.charge = 0; this.chg = 0; this.hold = 0; this.spin = Math.max(0, this.spin - dt * 1.5); return; }
    const pressed = this.atkBuf > 0, held = inp.attack;
    if (this.thrBuf > 0 && w) { this.thrBuf = 0; this.atkBuf = 0; this.throwWeapon(); return; }
    this.kickBuf = (this.kickBuf || 0) - dt; this.upBuf = (this.upBuf || 0) - dt;
    if ((this.kickBuf > 0 || this.upBuf > 0) && this.cool <= 0 && !this.mv && !(this.swingT > 0)) { const k = this.upBuf > 0 ? 'upper' : 'kick'; this.kickBuf = this.upBuf = 0; this.atkBuf = 0; this.startMove(k); return; }
    if (pressed && inp.down && w && this.grounded) { this.atkBuf = 0; this.throwWeapon(); return; }
    if (!w) { this.unarmed(dt, pressed, held); return; }
    this.hold = 0; this.chg = 0;
    if (w.kind === 'melee') { if (pressed && this.cool <= 0) { this.atkBuf = 0; this.swing(); } return; }
    if (this.ammo <= 0) { if (pressed) { this.atkBuf = 0; this.throwWeapon(); } return; }
    if (w.kind === 'beam') { if (held) { this.ammo -= dt; fireBeam(this, dt); } return; }
    if (w.kind === 'flame') { if (held && this.cool <= 0) { this.cool = w.rate; this.ammo -= w.rate; fireFlame(this); } return; }
    if (w.charge) {
      if (this.charge > 0 || (pressed && this.cool <= 0)) { this.atkBuf = 0; this.charge += dt; if (Math.random() < .5) { const mz = this.muzzle(); part(mz.x + rand(-30, 30), mz.y + rand(-30, 30), 0, 0, .2, 3, '#6af0ff', 'dot', { add: true }); G.parts[G.parts.length - 1].home = this; } if (this.charge >= w.charge) { this.charge = 0; this.fire(); } }
      return;
    }
    if (w.spin) {
      if (held) { this.spin = Math.min(w.spin, this.spin + dt); Snd.spin(); if (this.spin >= w.spin && this.cool <= 0) this.fire(); }
      else this.spin = Math.max(0, this.spin - dt * 1.2);
      return;
    }
    if (w.burst) { if (pressed && this.cool <= 0 && this.burstLeft <= 0) { this.atkBuf = 0; this.cool = w.rate; this.burstLeft = w.burst; this.burstT = 0; } return; }
    if ((w.auto ? held || pressed : pressed) && this.cool <= 0) { this.atkBuf = 0; this.fire(); }
  }
  fire() {
    const w = this.weapon; if (!w || this.ammo <= 0) return;
    const a = this.aim, ca = Math.cos(a), sa = Math.sin(a), mz = this.muzzle();
    let mx = mz.x, my = mz.y;
    const wall = rayWalls(mz.gx, mz.gy, mx, my, true); if (wall) { mx = mz.gx + (mx - mz.gx) * wall.t * .9; my = mz.gy + (my - mz.gy) * wall.t * .9; }
    this.stats.shots++;
    if (w.kind === 'tesla') fireTesla(this, mx, my, a);
    else if (w.kind === 'throw') { const p = spawnProj(this, mz.gx, mz.gy - 4, a - this.face * .35 * (Math.abs(sa) < .5 ? 1 : 0), w); p.vx += this.vx * .5; this.throwT = .2; Snd.whoosh(); }
    else if (w.ring) { const a0 = rand(0, TAU); for (let i = 0; i < w.ring; i++) spawnProj(this, this.x, this.y - 50, a0 + i / w.ring * TAU, w); ring(this.x, this.y - 50, 70, '#ffb347', .3, 6); light(this.x, this.y - 50, 220, '#ff8a2a', .2, .9); }
    else for (let i = 0; i < w.pellets; i++) { const ang = a + rand(-w.spread, w.spread); if (w.speed === 0) hitscan(this, mx, my, ang, w, 0); else spawnProj(this, mx, my, ang, w); }
    this.ammo--; if (!w.burst) this.cool = w.rate;
    if (w.kind !== 'throw') {
      const rk = w.recoil * (this.grounded ? .35 : 1); this.vx -= ca * rk; this.vy -= sa * w.recoil * (this.grounded ? (sa > .3 ? 1.1 : .15) : .8);
      if (!this.grounded && sa > .45 && (w.auto || w.recoil >= 200)) this.vy -= sa * w.recoil * (w.auto ? .45 : .25);   // recoil flying: fire heavy guns down to hover or launch
      if (this.vy < -100 && sa > .3) { this.grounded = false; this.ground = null; }
      this.kick = 1;
      if (w.proj === 'bullet' || w.speed === 0) {
        light(mx, my, 90 + w.snd * 40, '#ffcf6a', .07, .9);
        muzzleGlow(mx, my, this.aim, w.tracer && w.tracer[0] === '#' ? w.tracer : '#ffcf6a', 12 + w.snd * 7);
        for (let i = 0; i < 4 + w.snd * 3; i++) part(mx, my, ca * rand(100, 500) + rand(-60, 60), sa * rand(100, 500) + rand(-60, 60), rand(.04, .09), rand(5, 10) * Math.min(1.6, w.snd), pick(['#fff6c0', '#ffd27a', '#ff9a3a']), 'fire', { add: true, grow: -40 });
        part(mx, my, ca * 40, sa * 40 - 30, .5, 6 + w.snd * 3, 'rgba(200,200,200,.5)', 'smoke', { dr: 2, grow: 18 });
        const g = this.gripPos(); part(g.x, g.y - 3, -this.face * rand(60, 160), rand(-320, -200), 1.2, 3, '#e8b84a', 'shell', { g: 1800, vr: rand(-30, 30) });
      } else { light(mx, my, 80, '#ffffff', .08, .6); smoke(mx, my, 3, '#888', 10, .6); }
      for (const i of [0, 1, 5, 6]) { this.off[i].vx -= ca * 60 * Math.min(2, w.snd); this.off[i].vy -= sa * 60; }
      addShake(Math.max(2.4, w.shake || 0) * (this === myPlayer() ? 1.15 : .7));
      Snd.shot(w.snd);
    }
    if (this.ammo <= 0 && w.kind === 'throw') { this.weapon = null; }
  }
  // ---------- unarmed moveset ----------
  unarmed(dt, pressed, held) {
    this.comboT -= dt;
    if (held) this.hold += dt;
    else { if (this.chg > .05 && !this.mv) this.startMove('hay'); this.hold = 0; this.chg = 0; }
    if (this.hold > .32 && !this.mv && this.cool <= 0) {
      this.chg = Math.min(1, (this.hold - .32) / .45);
      if (Math.random() < .5) { const a = rand(0, TAU), d = rand(26, 40); const q = part(this.x + this.face * 14 + Math.cos(a) * d, this.y - 52 + Math.sin(a) * d, -Math.cos(a) * 140, -Math.sin(a) * 140, .2, 2.4, this.chg >= 1 ? '#ffffff' : this.color, 'dot', { add: true }); }
      if (this.chg >= 1 && !this.chgFull) { this.chgFull = true; ring(this.x + this.face * 14, this.y - 52, 30, '#ffffff', .25, 4); Snd.clang(); }
    } else this.chgFull = false;
    if (pressed && this.cool <= 0 && !this.mv && this.hold < .3) {
      this.atkBuf = 0; const inp = this.in, g = this.grounded;
      let k;
      if (this.ledge || this.cling) k = 'wallkick';
      else if (!g && inp.down) k = 'dive';
      else if (g && inp.down) k = 'sweep';
      else if (inp.up) k = 'upper';
      else if (!g && Math.abs(this.vx) > 300 && this.comboT <= 0) k = 'fly';
      else k = this.comboT > 0 && this.combo >= 2 ? 'cross' : 'jab';
      this.startMove(k);
    }
  }
  startMove(k) {
    const d = MOVES[k], f = this.face, mv = { k, d, t: 0, hit: new Set(), dx: f, dy: 0, mult: 1 };
    switch (k) {
      case 'jab': this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = .55; this.punchHand ^= 1;
        if (this.grounded) this.vx += f * 110; else if (this.airMoves < 5) { this.airMoves++; this.vx = f * Math.max(f * this.vx, 0) + f * 190; this.vy = Math.min(this.vy, -90); } break;   // punch-hover: air punches carry you
      case 'cross': this.combo = 0; this.comboT = 0; this.vx += f * 220; mv.dy = -.05; break;
      case 'upper': mv.dx = f * .35; mv.dy = -1; if (this.grounded) { this.vy = -430; this.grounded = false; this.ground = null; } else if (this.airMoves < 3) { this.airMoves++; this.vy = Math.min(this.vy, -330); } break;
      case 'sweep': mv.dy = .45; this.vx *= .3; break;
      case 'kick': { mv.dy = -.22; if (this.grounded) this.vx = this.vx * .3 + f * 90;
        // follow-up: a target I just uppercut is in the air -> leap into a rising kick aimed at them
        const tg = G.players.find(q => q !== this && q.alive && q._hitBy && q._hitBy.by === this && q._hitBy.k === 'upper' && G.t - q._hitBy.t < 1 && !q.grounded && Math.abs(q.x - this.x) < 170 && this.y - q.y < 260);
        if (tg) { const f2 = Math.sign(tg.x - this.x) || f; this.face = f2; const ty = tg.y - tg.h * .5 - (this.y - 22); mv.dx = f2 * Math.max(.4, Math.abs(tg.x - this.x) / 120); mv.dy = clamp(ty / 60, -1.6, -.2); this.vy = Math.min(this.vy, -clamp(Math.sqrt(Math.max(0, -ty) * 2 * 1400), 300, 760)); this.vx = f2 * Math.min(420, Math.abs(tg.x - this.x) * 3); this.grounded = false; this.ground = null; mv.sky = tg; }
        break; }
      case 'fly': mv.dy = .12; this.vx = f * Math.max(Math.abs(this.vx), 660); this.vy = Math.min(this.vy, -170); break;
      case 'dive': mv.dx = f * .55; mv.dy = 1; this.vy = 1000; this.vx = f * 280; break;
      case 'wallkick': { const wd = this.ledge ? this.ledge.d : this.cling; this.ledge = null; this.cling = 0; this.ledgeCd = .3; this.face = -wd; mv.dx = -wd; mv.dy = -.1; this.vx = -wd * 680; this.vy = -430; this.flipT = .42; this.flipDir = -wd; break; }
      case 'hay': mv.mult = 1 + this.chg * .6; this.vx += f * (240 + this.chg * 320); this.chg = 0; this.hold = 0; break;
    }
    const n = Math.hypot(mv.dx, mv.dy); mv.dx /= n; mv.dy /= n;
    this.mv = mv; this.cool = d.cool; this.punchT = d.dur; this.punchHit = false;
    Snd.whoosh();
    // swipe arc (white crescent trail)
    const base = d.limb === 'h' ? this.y - 54 : this.y - 24, a = Math.atan2(mv.dy, mv.dx);
    const q = part(this.x + mv.dx * 8, base + mv.dy * 8, this.vx * .6, this.vy * .3, d.limb === 'h' ? .14 : .2, d.reach + 10, '#ffffff', 'swipe', { add: true, rot: a, w: d.heavy || k === 'hay' ? 9 : 6 });
    q.sp = k === 'upper' ? 1.4 : k === 'sweep' ? 1.1 : .9; q.dir = this.face;
  }
  mvStep(dt) {
    const mv = this.mv; if (!mv) { this.punchT = 0; return; }
    const d = mv.d; mv.t += dt; this.punchT = Math.max(0, d.dur - mv.t);
    if (mv.k === 'dive') {
      if (!this.grounded) this.vy = Math.max(this.vy, 900);
      else if (mv.t > .02) {   // landing shockwave
        dust(this.x, this.y, 12); ring(this.x, this.y - 4, 70, '#ffffff', .25, 5); addShake(6); Snd.land(1.4);
        for (const p of G.players) if (p !== this && p.alive && !mv.hit.has(p) && Math.abs(p.x - this.x) < 80 && Math.abs(p.y - this.y) < 40) { mv.hit.add(p); p.hurt(6, sgn(p.x - this.x) * 380 || 380, -320, this, 'Shockwave', { melee: true, fx: this.x, attacker: this }); }
        this.mv = null; this.cool = .25; return;
      }
    }
    if (mv.k === 'fly' && this.grounded && mv.t > .05) { this.mv = null; return; }
    if (mv.t >= d.a0 && mv.t <= d.a1) this.mvHit();
    if (this.mv && mv.t >= d.dur) this.mv = null;
  }
  mvHit() {
    const mv = this.mv, d = mv.d, base = d.limb === 'h' ? this.y - 54 : this.y - 22;
    const hx = this.x + mv.dx * d.reach, hy = base + mv.dy * d.reach;
    for (const p of G.players) {
      if (p === this || !p.alive || mv.hit.has(p)) continue;
      const cx = clamp(hx, p.x - p.w / 2, p.x + p.w / 2), cy = clamp(hy, p.y - p.h, p.y);
      if (Math.hypot(hx - cx, hy - cy) > d.r) continue;
      mv.hit.add(p); this.landHit(p, hx, hy);
      if (!this.mv) return;
    }
    for (const B of G.tgts) if (B.alive() && B.o !== this && !mv.hit.has(B.o) && Math.hypot(B.x - hx, B.y - hy) < B.r + d.r) { mv.hit.add(B.o); B.hit(d.dmg * mv.mult, this, mv.dx * d.kx * .8, d.ky * .6); sparks(hx, hy, Math.atan2(mv.dy, mv.dx), .8, 6, 200, 500, '#fff'); Snd.punch(); hitStop(.03); }
    for (const pr of G.props) if (pr.alive && !mv.hit.has(pr) && Math.abs(pr.x - hx) < pr.w / 2 + d.r * .6 && Math.abs(pr.y - pr.h / 2 - hy) < pr.h / 2 + d.r * .6) { mv.hit.add(pr); pr.vx += mv.dx * d.kx * .6 * mv.mult; pr.vy += Math.min(-150, d.ky * .4); pr.hp -= d.dmg * .7 * mv.mult; if (pr.hp <= 0) breakProp(pr, this); Snd.punch(); }
  }
  landHit(p, hx, hy) {
    const mv = this.mv, d = mv.d, m = mv.mult, s = mv.k === 'upper' ? this.face : (mv.dx >= 0 ? 1 : -1);
    if ((d.heavy || d.trip || mv.k === 'hay') && p.blocking) { p.blocking = false; p.guard = 0; p.guardBroken = .9; popText(p.x, p.y - 100, 'GUARD BREAK', '#ffffff', 18); Snd.shatter(); }
    const air = !p.grounded;
    let kx = s * d.kx * m, ky = d.ky * m;
    if (mv.k === 'dive') { if (p.grounded) ky = -520; else ky = 760; }
    if (air && ky < 0 && mv.k !== 'upper') ky -= 120;   // juggle: keep airborne targets up
    // combos: kick then uppercut launches a downed fighter; uppercut then kick boots them out of the air
    const prev = p._hitBy && p._hitBy.by === this && G.t - p._hitBy.t < 1 ? p._hitBy.k : null; let dmg = d.dmg * m, combo = null;
    if (mv.k === 'upper' && prev === 'kick') { combo = 'LAUNCHER'; ky *= 1.4; kx *= .6; dmg += 8; }
    else if (mv.k === 'kick' && prev === 'upper' && air) { combo = 'SKY KICK'; kx *= 2; ky = -280; dmg += 10; }
    p._hitBy = { by: this, k: mv.k, t: G.t };
    const hp0 = p.hp;
    p.hurt(dmg, kx, ky, this, combo ? 'Combo ' + d.name : d.name, { melee: true, fx: this.x, attacker: this });
    const landed = p.hp < hp0 || !p.alive;
    if (d.down && landed && p.alive && !p.titan) { p.limp = Math.max(p.limp, d.down); p.muscle = .08; p.blocking = false; dust(p.x, p.y, 6); }   // knocked down for half a second
    if (combo && landed) { popText(p.x, p.y - 110, 'COMBO · ' + combo, '#ffd23a', 24); Snd.boom(.35); addShake(10); hitStop(.1); if (p.alive && !p.titan) { p.limp = Math.max(p.limp, .55); p.muscle = .05; } ring(hx, hy, 50, '#ffd23a', .25, 6); }
    if (d.trip && p.alive && !p.titan) { p.limp = Math.max(p.limp, d.trip); p.muscle = .1; }
    if (mv.k === 'dive') { this.vy = -560; this.mv = null; this.cool = .2; }
    else if (mv.k === 'fly' || mv.k === 'wallkick') { this.vx *= -.25; this.vy = -260; }
    const heavy = d.heavy || mv.k === 'hay' || mv.k === 'upper' || mv.k === 'fly' || mv.k === 'kick';
    sparks(hx, hy, Math.atan2(ky, kx), .7, heavy ? 12 : 6, 200, heavy ? 900 : 550, '#ffffff');
    ring(hx, hy, heavy ? 34 : 20, '#ffffff', .18, heavy ? 5 : 3);
    for (let i = 0; i < (heavy ? 6 : 3); i++) { const a = rand(0, TAU); part(hx, hy, Math.cos(a) * 20, Math.sin(a) * 20, .12, rand(14, 30), '#ffffff', 'burst', { add: true, rot: a, w: heavy ? 4 : 2.5 }); }
    Snd.punch(); if (heavy) Snd.boom(.25);
    hitStop(heavy ? .085 : .045); addShake(heavy ? 8 : 4);
  }
  swing() {
    const w = this.weapon; this.swingT = w.swing; this.swingDur = w.swing; this.swingHits = new Set(); this.cool = w.rate; Snd.slash();
    if (w.thrust) this.vx += this.face * 260; else this.vx += this.face * 120;
  }
  bladeAngle() {
    const w = this.weapon, f = this.face;
    if (this.swingT > 0 && !w.thrust) { const pr = 1 - this.swingT / this.swingDur; return this.aim + f * lerp(-1.95, 1.25, easeOut(pr)); }
    if (w.thrust) return this.aim;
    return this.aim + f * -1.15;
  }
  bladeSeg() {
    const w = this.weapon, a = this.bladeAngle(), s = this.T[1]; let ext = 0;
    if (w.thrust && this.swingT > 0) ext = Math.sin((1 - this.swingT / this.swingDur) * Math.PI) * 38;
    const hx = s.x + Math.cos(a) * (15 + ext), hy = s.y + 3 + Math.sin(a) * (15 + ext);
    return { hx, hy, tx: hx + Math.cos(a) * w.len, ty: hy + Math.sin(a) * w.len, a };
  }
  swingCheck() {
    const w = this.weapon; if (!w) return; const pr = 1 - this.swingT / this.swingDur; if (pr < .12 || pr > .9) return;
    const b = this.bladeSeg();
    for (const p of G.players) {
      if (p === this || !p.alive || this.swingHits.has(p)) continue;
      if (segRect(b.hx, b.hy, b.tx, b.ty, p.x - p.w / 2 - 6, p.y - p.h - 6, p.w + 12, p.h + 6)) {
        this.swingHits.add(p);
        const kx = Math.cos(this.aim) * w.kb, ky = Math.sin(this.aim) * w.kb * .5 - w.kb * .35;
        p.hurt(w.dmg, kx, ky, this, w.name, { melee: true, fx: this.x, attacker: this });
        { const h = p._hit; if (w.glow) sparks((b.hx + b.tx) / 2, (b.hy + b.ty) / 2, this.aim, 1, 10, 200, 700, w.glow); if (!p.titan) slashSpray(h ? h.x : (b.hx + b.tx) / 2, h ? h.y : (b.hy + b.ty) / 2, b.a + this.face * Math.PI / 2, w.dmg); } Snd.punch(); hitStop(.06); addShake(w.shake || 5);
      }
    }
    if (w.deflect) for (const q of G.projs) { if (q.owner === this || q.type === 'hole' && q.active) continue; if (ptSegDist(q.x, q.y, b.hx, b.hy, b.tx, b.ty) < 24) reflectProj(q, this); }
    for (const pr2 of G.props) if (pr2.alive && segRect(b.hx, b.hy, b.tx, b.ty, pr2.x - pr2.w / 2, pr2.y - pr2.h, pr2.w, pr2.h) && !this.swingHits.has(pr2)) { this.swingHits.add(pr2); pr2.vx += this.face * 600; pr2.vy -= 250; pr2.hp -= w.dmg * .6; if (pr2.hp <= 0) breakProp(pr2, this); }
    for (const B of G.tgts) if (B.alive() && B.o !== this && !this.swingHits.has(B.o) && ptSegDist(B.x, B.y, b.hx, b.hy, b.tx, b.ty) < B.r + 6) { this.swingHits.add(B.o); B.hit(w.dmg * 1.2, this, Math.cos(this.aim) * 900, Math.sin(this.aim) * 900 - 200); sparks((b.hx + b.tx) / 2, (b.hy + b.ty) / 2, this.aim, 1, 10, 200, 700, '#fff'); Snd.punch(); hitStop(.05); }
    for (const s of G.map.plats) if (s.hp > 0 && s.alive && !this.swingHits.has(s) && segRect(b.hx, b.hy, b.tx, b.ty, s.x, s.y, s.w, s.h)) { this.swingHits.add(s); hitObj(s, false, w.dmg, 0, 0, 0, 0, this); }
  }
  reflects() { return (this.blocking && this.blockT < .2) || (this.weapon && this.weapon.deflect && this.swingT > 0); }
  throwWeapon() {
    const w = this.weapon; if (!w) return; const g = this.gripPos(), a = this.aim;
    G.items.push(makeItem('gun', g.x, g.y, w, this.ammo, { vx: Math.cos(a) * 1350 + this.vx * .3, vy: Math.sin(a) * 1350 - 220, vr: this.face * 22, thrown: true, owner: this }));
    this.weapon = null; this.ammo = 0; this.cool = .18; this.throwT = .2; this.charge = 0; this.spin = 0; Snd.whoosh(); if (!this.grounded) this.wepJump = .35;
  }
  give(def, ammo) {
    this.weapon = def; this.ammo = ammo !== undefined ? ammo : def.ammo; this.cool = .12; this.charge = 0; this.spin = 0; this.burstLeft = 0; this.wepPop = 1.4;
    Snd.pickup(); ring(this.x, this.y - 40, 40, this.color, .3, 4);
  }
  hurt(dmg, kx, ky, src, wname, o = {}) {
    if (NET.role === 'client') return;
    if (!this.alive || this.spawnInv > 0) return;
    if (G.mode === 'boss' && !G.attract && src && src.isPlayer && src !== this) return;
    if (G.mode === 'tag' && !G.attract) { if (src && src.isPlayer && src !== this) { tagPass(src, this); dmg = 0; } else if (dmg < 300) dmg = 0; }
    if (src && src.cpu && !this.cpu && !G.attract && dmg < 300) dmg *= AI_LV[clamp(SET.cpu | 0, 0, 3)].dmg;
    if (kcWants(this, src, dmg, o)) { startKillCam(this, src, o, () => this.hurt(dmg, kx, ky, src, wname, Object.assign({}, o, { kc: 1 }))); return; }
    if (this.blocking) {
      const fx = o.fx === undefined ? this.x + this.face : o.fx, front = sgn(fx - this.x) === this.face || Math.abs(fx - this.x) < 8;
      if (front) {
        const parry = this.blockT < .2;
        if (o.melee) {
          const at = o.attacker;
          if (parry && at) { at.stun = .8; at.vx = -at.face * 600; at.vy = -250; at.kb = (at.kb || 0) + 1; at.swingT = 0; Snd.parry(); ring(this.x + this.face * 20, this.y - 50, 40, '#ffffff', .25, 5); popText(this.x, this.y - 100, 'PARRY!', '#fff', 22); hitStop(.12); this.guard = Math.min(1, this.guard + .4); }
          else { Snd.clang(); this.guard -= dmg / 110; this.vx += kx * .35; }
          sparks(this.x + this.face * 18, this.y - 50, this.face > 0 ? 0 : Math.PI, 1.2, 12, 200, 600, '#fff');
          return;
        }
        if (o.explosion) { dmg *= .6; kx *= .7; ky *= .7; this.guard -= .25; }
        else { dmg *= .28; kx *= .35; ky *= .35; this.guard -= .07; Snd.clang(); sparks(this.x + this.face * 18, this.y - 48, this.face > 0 ? 0 : Math.PI, 1, 5, 150, 400, '#fff'); }
      }
    }
    if (this.frozen > 0) { dmg *= 1.5; if (dmg >= 18) { this.frozen = 0; Snd.shatter(); debris(this.x, this.y - 40, 18, '#bff4ff', 6, 400); } }
    if (this.titan) { kx *= .35; ky *= .35; dmg *= .85; if (src === this) return; if (!src && dmg >= 500) { dmg = o.burn ? 1.5 : 2.6; this.burn = 0; } }
    this.hp -= dmg; this.vx += kx; this.vy += ky; if (kx || ky) this.kb = (this.kb || 0) + 1; const hit = this.titan ? null : hitLoc(this, o); this._hit = hit; if (!o.burn && !o.noBlood) bloodHit(this, dmg, kx, ky, hit); if (this.dummy && dmg >= 1) popText(this.x + rand(-14, 14), this.y - 110, String(Math.round(dmg)), dmg >= 50 ? '#ff4b4b' : dmg >= 25 ? '#ffd23a' : '#ffffff', 16 + Math.min(14, dmg / 5)); if (!o.noBlood && dmg >= 3 && !this.titan) { const kl = Math.hypot(kx, ky) || 1; addWound(this, woundType(dmg, src, wname, o), dmg, Math.floor(Math.random() * 1e9), hit ? BONE2W[hit.bone] : -1, hit ? hit.t : -1, Math.round(kx / kl * 100) / 100, Math.round(ky / kl * 100) / 100); }
    if (Math.hypot(kx, ky) > 250) { this.ledge = null; this.cling = 0; this.ledgeCd = .5; if (this.mv && this.mv.k !== 'hay') this.mv = null; this.chg = 0; this.hold = 0; }
    const kmag = Math.hypot(kx, ky); this.muscle = Math.min(this.muscle, clamp(1 - kmag / 600, .05, .45));
    if (kmag > 470 && !this.titan && this.hp > 0) { this.limp = Math.max(this.limp, clamp(kmag / 1500, .35, 1.25)); this.blocking = false; }
    if (ky < -150) { this.grounded = false; this.ground = null; }
    this.hitT = .14; this.hitDir = sgn(kx);
    if (src && src !== this) { this.lastHit = src; this.lastHitT = G.t; this.lastW = wname; src.stats.dmg += Math.min(dmg, this.hp + dmg); }
    const im = Math.min(3, (Math.abs(kx) + Math.abs(ky)) / 400);
    for (let i = 0; i < 11; i++) { const o2 = this.off[i], k = i === 0 ? 1.4 : i < 3 ? 1 : .8; o2.vx += kx * .45 * k * rand(.6, 1.2) * Math.min(1, im + .3); o2.vy += ky * .45 * k * rand(.6, 1.2); }
    if (o.burn || o.noBlood || this.titan) paint(this.x, this.y - 46, kx || rand(-1, 1), ky - 100, this.color, Math.round(clamp(dmg / 3, 3, 16) * (SET.fx ? 1 : .5)));
    Snd.hurt(); addShake(Math.min(9, dmg / 9));
    if (this.hp > 0 && src && src !== this && src.isPlayer && (dmg >= 45 || kmag >= 1050)) impactFrame(this.x, this.y - 46, this.color, 'hit');
    if (this.hp <= 0) this.die(kx, ky, src, wname, o);
  }
  die(kx, ky, src, wname, o = {}) {
    if (NET.role === 'client') return;
    if (!this.alive) return;
    this.alive = false; this.hp = 0; this.deathT = G.t; this.blocking = false; this.beamSegs = null;
    let killer = src && src !== this ? src : (this.lastHit && G.t - this.lastHitT < 5 ? this.lastHit : null);
    if (killer === this) killer = null;
    if (killer) killer.stats.kills++; this.stats.deaths++;
    let how = wname || (o.fell ? 'Gravity' : '');
    if (o.fell && killer) how = 'Knocked off';
    G.feed.unshift({ k: killer, v: this, w: how, t: 5, t0: G.t }); if (G.feed.length > 5) G.feed.pop();
    if (this.weapon && (this.ammo > 0 || this.weapon.kind === 'melee')) { const g = this.gripPos(); G.items.push(makeItem('gun', g.x, g.y, this.weapon, this.ammo, { vx: this.vx * .5 + rand(-200, 200), vy: -400, vr: rand(-15, 15) })); }
    this.weapon = null;
    if (this.titan) { this.titan = null; for (let i = 0; i < 3; i++) explodeFx(this.x + rand(-60, 60), this.y - 50 + rand(-60, 40), rand(90, 150)); G.flash = .5; G.flashCol = '#fff3c0'; G.titanBanner = { text: 'THE TITAN HAS FALLEN', col: '#ffffff', t: 0 }; }
    if (!o.fell) {
      if (cineStart(this, killer, o)) { /* the cutscene owns the body now */ } else {
      const rg = new Ragdoll(this, kx, ky, o), partial = (o.bullet || o.melee) && !o.explosion, h = this._hit;
      const cut = partial ? (h ? h.bone : pick([0, 2, 3, 4, 5, 6, 7, 8, 9])) : undefined;
      if (!this.titan && !o.burn) { const R = Math.random; for (let i = 0; i < 4; i++) addWound(this, 'splat', 20, Math.floor(R() * 1e9), h && R() < .6 ? BONE2W[h.bone] : -1, -1, 0, 0); }
      rg.face = this.face; rg.wounds = this.wounds ? this.wounds.slice() : null;
      makeGibs(rg, this, kx || 0, ky || 0, cut); goreKill(this, rg, h, kx || 0, ky || 0, o, wname);
      G.rags.push(rg); if (G.rags.length > 14) G.rags.shift();
      if (partial) cutBurst(h ? h.x : this.x, h ? h.y : this.y - 46, kx, ky); else goreBurst(this.x, this.y - 46, this.color, kx, ky);
      maybeFinisher(this, killer);
      for (let i = 0; i < 3; i++) ring(this.x, this.y - 46, 30 + i * 30, this.color, .3 + i * .1, 6 - i);
      light(this.x, this.y - 46, 260, this.color, .3, .9);
      }
    } else { sparks(this.x, Math.min(this.y, G.map.killY), -Math.PI / 2, .6, 20, 300, 900, this.color, .6); }
    Snd.die(); addShake(12); hitStop(.07);
    const alive = G.players.filter(p => p.alive);
    if (!G.attract && !G.cine) {
      const final = G.mode === 'boss' ? alive.length === 0 : alive.length <= 1;
      if (final) {
        slowmo(.2, 1.05); G.killcam = { x: this.x, y: Math.min(this.y, G.map.killY - 200) - 40, t: 1.05 }; G.letter = 1;
        if (!o.fell) impactFrame(this.x, this.y - 46, this.color, 'final');
      } else {
        slowmo(.45, .38); if (!o.fell) impactFrame(this.x, this.y - 46, this.color, 'kill');
      }
      if (killer && !killer.isBoss && G.state === 'play') G.quip = { text: pick(QUIPS), col: killer.color, t: 0, life: 1, rot: rand(-.08, .08) };
    }
  }
  // ---------- pose ----------
  computePose(dt) {
    const T = this.T, f = this.face, x = this.x, y = this.y, sp = Math.min(1.3, Math.abs(this.vx) / 400), t = G.t, inp = this.in || {};
    const crouch = (inp.down && this.grounded ? 9 : 0) + this.landSquash * 12 + (this.blocking ? 5 : 0);
    let px = x, py = y - 37 + crouch, lean = clamp(this.vx / 400, -1.2, 1.2) * 7;
    if (this.grounded) {
      if (sp > .08) { this.phase += Math.abs(this.vx) * dt * .025; py -= Math.abs(Math.sin(this.phase)) * 4.5 * Math.min(1, sp) - 2.2 * Math.min(1, sp); lean = clamp(this.vx / 400, -1.3, 1.3) * 9; }
      else { py += Math.sin(t * 2.6 + this.idx * 2) * 1.1; lean += Math.sin(t * .9 + this.idx) * 1.2; }
    } else { const u = clamp(this.vy / 900, -1, 1.2); py = y - 39 + (u < 0 ? u * 3 : 0); lean = clamp(this.vx / 400, -1, 1) * 5 + (u > .6 ? Math.sin(t * 9 + this.idx) * 2 : 0); }
    if (this.blocking) lean = f * 3;
    if (this.frozen > 0) lean = 0;
    const cx = px + lean, cy = py - 25;
    T[2].x = px; T[2].y = py; T[1].x = cx; T[1].y = cy;
    T[0].x = cx + lean * .3 + (this.weapon && this.weapon.kind !== 'melee' ? Math.cos(this.aim) * 2 : 0); T[0].y = cy - 13 + (this.weapon && this.weapon.kind !== 'melee' ? Math.sin(this.aim) * 2.5 : 0);
    if (this.kick > 0) { T[0].x -= Math.cos(this.aim) * this.kick * 3; T[0].y -= this.kick * 1.5; }
    const tmp = this._tmp || (this._tmp = {});
    for (let i = 0; i < 2; i++) {
      let fx, fy;
      if (this.grounded) {
        if (sp > .08) { const ph = this.phase + i * Math.PI, dv = sgn(this.vx), k = Math.min(1, sp), c = Math.cos(ph), sn = Math.sin(ph);
          fx = px + sn * (19 + 5 * k) * k * dv; fy = y - Math.max(0, c) * (10 + 8 * k) * k - (c < 0 && sn < -.3 ? (-sn - .3) * 9 * k : 0); }
        else { fx = x + (i ? 10 : -7) * f + (i ? 0 : Math.sin(t * .9 + this.idx) * 1.5); fy = y; }
      } else {
        const tuck = clamp(-this.vy / 900, -.6, 1);
        if (this.vy > 520) { const pd = Math.sin(t * 11 + i * Math.PI) * 6; fx = px + (i ? 9 : -6) * f + this.vx * .01 + pd; fy = y + 2 - (i ? 4 : 0) - Math.abs(pd) * .6; }
        else { fx = px + (i ? 13 : -9) * f + this.vx * .012; fy = y - 3 - tuck * 15 - (i ? 10 : 1); }
      }
      const mvl = this.mv && this.mv.d.limb === 'f' ? this.mv : null;
      if (this.ledge) { fx = px - f * 4 + (i ? 3 : -2); fy = py + 30 - (i ? 6 : 0); }
      else if (this.cling) { fx = px + this.cling * (i ? 14 : 10); fy = py + (i ? 26 : 12); }
      if (mvl && i === 1) {
        const e = Math.sin(Math.min(1, mvl.t / Math.max(.05, mvl.d.a1)) * Math.PI * .5 + .2), R = 34 * e + 6;
        fx = px + mvl.dx * R; fy = py + 2 + mvl.dy * R + (mvl.k === 'sweep' ? 18 : 0);
      } else if (mvl && i === 0) { fx = px - mvl.dx * 10 - f * 2; fy = py + (mvl.k === 'sweep' ? 10 : 24); }
      ik2(px, py, fx, fy, 19, 19, f, tmp);
      const k = 7 + i * 2; T[k].x = tmp.kx; T[k].y = tmp.ky; T[k + 1].x = tmp.fx; T[k + 1].y = tmp.fy;
    }
    // arms
    const sx = cx, sy = cy + 3, w = this.weapon; let bh, fh;
    if (this.frozen > 0) { bh = { x: sx - f * 6, y: sy + 22 }; fh = { x: sx + f * 8, y: sy + 21 }; }
    else if (this.blocking) { bh = { x: sx + f * 13, y: sy + 7 }; fh = { x: sx + f * 17, y: sy - 4 }; }
    else if (w && w.kind === 'melee') {
      const b = this.bladeSeg(); fh = { x: b.hx, y: b.hy };
      bh = (w.id === 'hammer' || w.id === 'spear') ? { x: b.hx + Math.cos(b.a) * 9, y: b.hy + Math.sin(b.a) * 9 } : { x: sx - f * 6 + Math.sin(this.phase) * 8 * sp * f, y: sy + 20 };
    } else if (w && w.kind !== 'throw') {
      const g = this.gripPos(), a = this.aim; fh = g;
      bh = w.len > 30 ? { x: g.x + Math.cos(a) * 12, y: g.y + Math.sin(a) * 12 } : { x: g.x - Math.cos(a) * 1 + Math.sin(a) * 2, y: g.y + 3 };
    } else if (this.ledge) { const L = this.ledge, cx2 = L.d > 0 ? L.s.x : L.s.x + L.s.w; fh = { x: cx2 + L.d * 3, y: L.s.y - 1 }; bh = { x: cx2 + L.d * 1, y: L.s.y + 1 };
    } else if (this.cling && !this.mv) { fh = { x: sx + this.cling * 16, y: sy - 18 }; bh = { x: sx + this.cling * 15, y: sy + 2 };
    } else if (this.mv && this.mv.d.limb === 'h') {
      const mv = this.mv, d = mv.d, e = mv.t < d.a0 ? -.25 * mv.t / Math.max(.01, d.a0) : Math.sin(Math.min(1, (mv.t - d.a0) / Math.max(.03, d.dur - d.a0)) * Math.PI);
      const R = 6 + 30 * e * (mv.k === 'hay' || mv.k === 'cross' ? 1.15 : 1), ph = { x: sx + mv.dx * R, y: sy - 2 + mv.dy * R }, gd = { x: sx + f * 10, y: sy - 6 };
      if (this.punchHand) { fh = ph; bh = gd; } else { bh = ph; fh = gd; }
    } else if (this.chg > 0) { bh = { x: sx - f * 16, y: sy + 4 }; fh = { x: sx + f * 8, y: sy - 8 };
    } else if (this.mv) { bh = { x: sx - f * 15, y: sy - 4 }; fh = { x: sx + f * 12, y: sy - 10 };
    } else if (this.throwT > 0 || (w && w.kind === 'throw')) {
      const a = this.aim; fh = this.throwT > 0 ? { x: sx + Math.cos(a) * 24, y: sy + Math.sin(a) * 24 } : { x: sx - f * 12, y: sy + 8 };
      bh = { x: sx - f * 6, y: sy + 20 };
    } else if (!this.grounded) {
      if (this.vy > 520) { const fl = Math.sin(t * 13 + this.idx); bh = { x: sx - f * 15 + fl * 4, y: sy - 14 + fl * 6 }; fh = { x: sx + f * 15 - fl * 4, y: sy - 16 - fl * 6 }; }
      else { const u = clamp(-this.vy / 900, -1, 1); bh = { x: sx - f * 14, y: sy + 6 - u * 14 }; fh = { x: sx + f * 16, y: sy + 4 - u * 16 }; }
    } else if (sp > .08) {
      const k = Math.min(1, sp), dv = sgn(this.vx), sn = Math.sin(this.phase), s1 = sn * (13 + 5 * k) * k * dv;
      bh = { x: sx + s1, y: sy + 18 - Math.max(0, sn) * 8 * k }; fh = { x: sx - s1, y: sy + 18 - Math.max(0, -sn) * 8 * k };
    } else { const br = Math.sin(t * 2.6 + this.idx * 2) * 1.4; bh = { x: sx - f * 5, y: sy + 22 + br }; fh = { x: sx + f * 7, y: sy + 21 + br }; }
    ik2(sx, sy, bh.x, bh.y, 13, 13, -f, tmp); T[3].x = tmp.kx; T[3].y = tmp.ky; T[4].x = tmp.fx; T[4].y = tmp.fy;
    ik2(sx, sy, fh.x, fh.y, 13, 13, -f, tmp); T[5].x = tmp.kx; T[5].y = tmp.ky; T[6].x = tmp.fx; T[6].y = tmp.fy;
    if (this.flipT > 0 && !this.grounded && this.limp <= 0) {   // acrobatic flip on kick-offs / fast jumps
      this.flipT -= dt; const a = (1 - Math.max(0, this.flipT) / .42) * TAU * this.flipDir, c = Math.cos(a), sn = Math.sin(a), ox = T[2].x, oy = T[2].y - 12;
      for (let i = 0; i < 11; i++) { const dx = T[i].x - ox, dy = T[i].y - oy; T[i].x = ox + dx * c - dy * sn; T[i].y = oy + dx * sn + dy * c; }
    } else if (this.grounded) this.flipT = 0;
    this.bodyStep(dt);
  }
  // ---------- active-ragdoll body ----------
  bodyStep(dt) {
    const T = this.T, J = this.joints;
    if (!this.pts || dt <= 0 || this.preview) {
      if (!this.pts) this.pts = T.map(t => ({ x: t.x, y: t.y, px: t.x, py: t.y }));
      for (let i = 0; i < 11; i++) { const p = this.pts[i]; p.x = p.px = T[i].x; p.y = p.py = T[i].y; J[i].x = T[i].x; J[i].y = T[i].y; }
      this.lastBX = this.x; this.lastBY = this.y; return;
    }
    const P = this.pts, lim = this.limp > 0, m = G.map, n = Math.max(1, Math.round(dt / STEP)), h = dt / n;
    // carry the body with the capsule (keeps it attached while still trailing a little)
    const carry = lim ? .1 : .6, cdx = (this.x - this.lastBX) * carry, cdy = (this.y - this.lastBY) * carry;
    if (Math.abs(cdx) < 300 && Math.abs(cdy) < 300) for (const p of P) { p.x += cdx; p.px += cdx; p.y += cdy; p.py += cdy; }
    else for (let i = 0; i < 11; i++) { P[i].x = P[i].px = T[i].x; P[i].y = P[i].py = T[i].y; }
    this.lastBX = this.x; this.lastBY = this.y;
    // legacy offset impulses -> body impulses
    for (let i = 0; i < 11; i++) { const o = this.off[i]; if (o.vx || o.vy) { P[i].px -= o.vx * STEP * 1.5; P[i].py -= o.vy * STEP * 1.5; o.vx = o.vy = 0; } }
    if (!lim && this.grounded && Math.abs(this.vx) > 60) { const ph = this.phase || 0, k = Math.min(1, Math.abs(this.vx) / 400); P[0].px -= Math.cos(ph * 2) * .55 * k; P[0].py += Math.abs(Math.sin(ph)) * .35 * k; P[4].py += Math.sin(ph) * .3 * k; P[6].py -= Math.sin(ph) * .3 * k; P[1].px -= sgn(this.vx) * .12 * k; }
    const g = GRAV * (m ? m.grav : 1) * h * h, hold = this.weapon && this.weapon.kind !== 'throw', mus = lim ? .035 : this.muscle;
    for (let s = 0; s < n; s++) {
      for (let i = 0; i < 11; i++) {
        const p = P[i], vx = (p.x - p.px) * .988, vy = (p.y - p.py) * .988; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g * (lim ? 1 : .65);
        let k = BODYK[i] * mus;
        if (!lim) { if (hold && (i === 6 || (i === 4 && this.weapon.len > 30))) k = .7; if ((i === 8 || i === 10)) k *= this.grounded ? 1.5 : .7; if (i === 2) k = Math.max(k, .4); }
        p.x += (T[i].x - p.x) * k; p.y += (T[i].y - p.y) * k;
      }
      for (let it = 0; it < 3; it++) for (const [a, b, l, st] of BODYC) {
        const A = P[a], B = P[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || .001, q = (d - l) / d * .5 * st;
        A.x += dx * q; A.y += dy * q; B.x -= dx * q; B.y -= dy * q;
      }
      if (m) { for (const p of P) collidePt(p); if (lim) collideBones(P, BONES, nearPlats(P)); }
    }
    if (lim) { // capsule follows the floppy body so the player really lands where the body lands
      const c = P[2]; this.vx += (c.x - this.x) * 6 * dt;
    }
    for (let i = 0; i < 11; i++) { J[i].x = P[i].x; J[i].y = P[i].y; }
  }
}
const BODYK = [.075, .14, .42, .045, .075, .045, .09, .085, .2, .085, .2];
const BODYC = [[0, 1, 13, 1], [1, 2, 25, 1], [1, 3, 13, 1], [3, 4, 13, 1], [1, 5, 13, 1], [5, 6, 13, 1], [2, 7, 19, 1], [7, 8, 19, 1], [2, 9, 19, 1], [9, 10, 19, 1], [0, 2, 37.5, .12]];
// bone-vs-platform contact: lets a limp body drape over ledges (one leg on top, the other hanging)
function nearPlats(P) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of P) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
  const out = []; for (const s of G.map.plats) if (s.alive && !s.tilt && s.x < x1 + 20 && s.x + s.w > x0 - 20 && s.y < y1 + 20 && s.y + Math.min(s.h, 2000) > y0 - 20) out.push(s);
  for (const s of G.props) if (s.alive) { const L = s.x - s.w / 2, T = s.y - s.h; if (L < x1 + 20 && L + s.w > x0 - 20 && T < y1 + 20 && s.y > y0 - 20) out.push({ x: L, y: T, w: s.w, h: s.h, prop: s, alive: true }); }
  return out;
}
function collideBones(P, bones, near) {
  if (!near.length) return;
  for (const [a, b] of bones) {
    const A = P[a], B = P[b];
    for (const t of [.3, .55, .8]) {
      const sx = A.x + (B.x - A.x) * t, sy = A.y + (B.y - A.y) * t;
      for (const s of near) {
        if (sx <= s.x || sx >= s.x + s.w || sy <= s.y || sy >= s.y + s.h) continue;
        let dx = 0, dy = 0;
        if (s.oneway) { const py = A.py + (B.py - A.py) * t; if (py > s.y + 4) continue; dy = s.y - sy; }
        else { const dl = sx - s.x, dr = s.x + s.w - sx, dt2 = sy - s.y, db = s.y + s.h - sy, mn = Math.min(dl, dr, dt2, db); if (mn === dt2) dy = -dt2; else if (mn === db) dy = db; else if (mn === dl) dx = -dl; else dx = dr; }
        const wa = 1 - t, wb = t, k = 1 / (wa * wa + wb * wb);
        A.x += dx * wa * k; A.y += dy * wa * k; B.x += dx * wb * k; B.y += dy * wb * k;
        const corner = dy < 0 && !s.prop && (sx - s.x < 12 || s.x + s.w - sx < 12);
        if (dy < 0) { const gr = corner ? .85 : .55, slow = Math.abs(A.x - A.px) + Math.abs(B.x - B.px) < 2; if (slow) { A.px = A.x; B.px = B.x; } else { A.px = lerp(A.px, A.x, gr); B.px = lerp(B.px, B.x, gr); } A.py = lerp(A.py, A.y, gr * .6); B.py = lerp(B.py, B.y, gr * .6); } // limbs grip the edge they rest on
        break;
      }
    }
  }
}
function collidePt(p) {
  for (const s of G.map.plats) {
    if (!s.alive || s.tilt) continue;
    if (p.x > s.x && p.x < s.x + s.w && p.y > s.y && p.y < s.y + s.h) {
      if (s.oneway) { if (p.py <= s.y + 3) { p.y = s.y; p.px = lerp(p.px, p.x, .35); } continue; }
      const dl = p.x - s.x, dr = s.x + s.w - p.x, dt2 = p.y - s.y, db = s.y + s.h - p.y, mn = Math.min(dl, dr, dt2, db);
      if (mn === dt2) { const vy = p.y - p.py; p.y = s.y; p.px = Math.abs(p.x - p.px) < 1.3 ? p.x : lerp(p.px, p.x, .5); if (s.bouncy) p.py = p.y + 14; else if (vy > 0) p.py = p.y + vy * .25; }
      else if (mn === db) p.y = s.y + s.h; else if (mn === dl) p.x = s.x; else p.x = s.x + s.w;
      if (s.dx || s.dy) { p.x += s.dx; p.y += s.dy; }
    }
  }
  for (const s of G.map.plats) if (s.tilt && s.alive) tiltPt(s, p);
  for (const s of G.props) { if (!s.alive) continue; const L = s.x - s.w / 2, Tp = s.y - s.h; if (p.x > L && p.x < L + s.w && p.y > Tp && p.y < s.y) { if (p.py <= Tp + 4) { p.y = Tp; p.px = lerp(p.px, p.x, .35); } else p.x = p.x < s.x ? L : L + s.w; } }
}
function ik2(ax, ay, bx, by, l1, l2, bend, out) {
  let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); const mx = l1 + l2 - .3;
  if (d > mx) { bx = ax + dx / d * mx; by = ay + dy / d * mx; dx = bx - ax; dy = by - ay; d = mx; }
  if (d < .01) d = .01;
  const a = Math.atan2(dy, dx), c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), ang = a - bend * Math.acos(c);
  out.kx = ax + Math.cos(ang) * l1; out.ky = ay + Math.sin(ang) * l1; out.fx = bx; out.fy = by;
}

// ================================================================
//  RAGDOLL (verlet)
// ================================================================
class Ragdoll {
  constructor(p, kx, ky, o) {
    this.col = p.color; this.burnt = !!o.burn; this.frozen = p.frozen > 0; this.t = 0;
    const vx = (p.vx + kx * .6) * STEP, vy = (p.vy + ky * .6) * STEP;
    this.name = p.name; this.pl = p;
    this.pts = p.joints.map((j, i) => { const r = rand(.75, 1.3) * (i === 0 ? 1.3 : 1), b = p.pts && p.pts[i]; const bvx = b ? (b.x - b.px) * .5 : 0, bvy = b ? (b.y - b.py) * .5 : 0; return { x: j.x, y: j.y, px: j.x - vx * r - bvx + rand(-.4, .4), py: j.y - vy * r - bvy + rand(-.4, .4) }; });
    this.cons = BONES.map(([a, b]) => [a, b, Math.hypot(this.pts[a].x - this.pts[b].x, this.pts[a].y - this.pts[b].y)]);
    this.cons.push([0, 2, Math.hypot(this.pts[0].x - this.pts[2].x, this.pts[0].y - this.pts[2].y)]);
    this.soft = [[2, 8, 31], [2, 10, 31], [1, 4, 19], [1, 6, 19], [8, 10, 0], [0, 7, 34], [0, 9, 34]].map(([a, b, mn]) => [a, b, mn]);
  }
  impulse(x, y, R, s) { if (Math.hypot(this.pts[2].x - x, this.pts[2].y - y) < R + 60) { this.asleep = false; this.sleepT = 0; } for (const p of this.pts) { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy); if (d < R) { const f = (1 - d / R) * s; p.px -= dx / (d || 1) * f; p.py -= dy / (d || 1) * f + f * .4; } } }
  update(dt) {
    this.t += dt; const g = GRAV * G.map.grav * dt * dt;
    if (this.asleep) { // resting body: stays draped until something disturbs it
      if (this.under && this.under.some(s => !s.alive || s.dx || s.dy || s.falling || s.tilt || s.crT > 0 || (s.hot === 2) || (s.prop && !s.prop.alive))) { this.asleep = false; this.sleepT = 0; } else return;
    }
    for (const p of this.pts) { const vx = (p.x - p.px) * .996, vy = (p.y - p.py) * .996; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g; }
    const near = nearPlats(this.pts);
    for (let it = 0; it < 4; it++) {
      for (const [a, b, l] of this.cons) {
        const A = this.pts[a], B = this.pts[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || .001, k = (d - l) / d * .5;
        A.x += dx * k; A.y += dy * k; B.x -= dx * k; B.y -= dy * k;
      }
      for (const [a, b, mn] of this.soft) { if (!mn) continue; const A = this.pts[a], B = this.pts[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || .001; if (d < mn) { const k = (d - mn) / d * .25; A.x += dx * k; A.y += dy * k; B.x -= dx * k; B.y -= dy * k; } }
      for (const p of this.pts) collidePt(p);
      collideBones(this.pts, this.segs || BONES, near);
    }
    // go to sleep once nearly still and touching something
    let sp = 0; for (const p of this.pts) sp += Math.abs(p.x - p.px) + Math.abs(p.y - p.py);
    const touch = near.filter(s => this.pts.some(p => p.x >= s.x - 2 && p.x <= s.x + s.w + 2 && Math.abs(p.y - s.y) < 2.5));
    if (sp < 1.6 && touch.length && this.t > .6) { this.sleepT = (this.sleepT || 0) + dt; if (this.sleepT > .3) { this.asleep = true; this.under = touch.map(s => s.prop ? s : s); for (const p of this.pts) { p.px = p.x; p.py = p.y; } } } else this.sleepT = 0;
  }
}

// ================================================================
//  PROPS & ITEMS
// ================================================================
function makeProp(kind, x, y) { return { isProp: true, kind, x, y, w: kind === 'barrel' ? 32 : 40, h: kind === 'barrel' ? 44 : 40, vx: 0, vy: 0, hp: kind === 'barrel' ? 30 : 45, alive: true, rot: 0, fuse: 0 }; }
// map-built crates sleep (hold their place) until something hits them or the crates under them go
function propWake(p) { if (!p.sleep) return; p.sleep = false; p.vr = p.vr || rand(-.6, .6); G.propCheck = true; }
function propSupportCheck() {
  G.propCheck = false; let changed = true, guard = 0;
  const S = G.props.filter(p => p.alive && p.sleep);
  while (changed && guard++ < 40) {
    changed = false;
    for (const b of S) {
      if (!b.sleep) continue;
      const L = b.x - b.w / 2, R = b.x + b.w / 2;
      const held = o => o !== b && o.alive && o.sleep;
      const below = G.props.some(o => held(o) && Math.abs((o.y - o.h) - b.y) < 3 && Math.min(o.x + o.w / 2, R) - Math.max(o.x - o.w / 2, L) > 6)
        || G.map.plats.some(s => s.alive && !s.loose && Math.abs(s.y - b.y) < 3 && Math.min(s.x + s.w, R) - Math.max(s.x, L) > 6);
      const side = d => G.props.some(o => held(o) && Math.abs(o.y - b.y) < 3 && Math.abs(o.x - (b.x + d * (b.w + o.w) / 2)) < 3);
      if (!below && !(side(-1) && side(1))) { b.sleep = false; b.vr = rand(-1.2, 1.2); b.vx = rand(-30, 30); changed = true; }
    }
  }
}
function updateProps(dt) {
  const m = G.map;
  if (G.propCheck) propSupportCheck();
  for (const p of G.props) {
    if (!p.alive) { if (p.sleep) { p.sleep = false; G.propCheck = true; } continue; }
    if (p.sleep) { if (p.hp < p.hp0 || Math.abs(p.vx) > 5 || Math.abs(p.vy) > 5) propWake(p); else { p.vx = p.vy = 0; p.grounded = true; continue; } }
    if (p.fuse > 0) { p.fuse -= dt; if (p.fuse <= 0) { breakProp(p, null); continue; } }
    p.vy += GRAV * m.grav * dt; p.vy = Math.min(p.vy, 1600);
    p.pushT = (p.pushT || 0) - dt;
    if (p.grounded && p.pushT <= 0) p.vx = approach(p.vx, 0, 1400 * dt); else if (!p.grounded) p.vx *= (1 - .3 * dt);
    if (m.windF) p.vx += m.windF * .4 * dt;
    moveBody(p, dt, false);
    propPhysics(p, dt);
    if (p.y > m.killY + 200) p.alive = false;
    if (m.lava && p.y > m.lava.y + 10) { if (p.kind === 'barrel') breakProp(p, null); else { p.alive = false; smoke(p.x, p.y - 20, 6, '#444'); } }
  }
}
function makeItem(kind, x, y, def, ammo, o = {}) { return Object.assign({ kind, x, y, w: kind === 'crate' ? 36 : 30, h: kind === 'crate' ? 36 : 18, def, ammo, vx: 0, vy: 0, rot: 0, vr: 0, t: 0, chute: kind === 'crate', thrown: false, owner: null, dead: false, isPlayer: false }, o); }
function spawnCrate() {
  const pool = WEAPONS.filter(weaponOn); if (!pool.length) return;
  const m = G.map, cands = m.plats.filter(s => s.alive && !s.move && !s.swing && s.w >= 100 && !(m.lava && s.y > m.lava.base - 300));
  const list = cands.length ? cands : m.plats.filter(s => s.alive); if (!list.length) return;
  let tot = list.reduce((a, s) => a + s.w, 0), r = Math.random() * tot, s = list[0];
  for (const c of list) { r -= c.w; if (r <= 0) { s = c; break; } }
  const x = rand(s.x + 24, s.x + s.w - 24), def = pick(pool);
  const top = Math.min(-60, G.cam.y - (VH / G.cam.z) / 2 - 80);
  if (Math.random() < .4) G.items.push(makeItem('gun', x, top, def, def.ammo, { vr: rand(-4, 4), t: .4 }));
  else G.items.push(makeItem('crate', x, top, def, def.ammo, { vr: 0 }));
}
function updateItems(dt) {
  const m = G.map;
  for (const it of G.items) {
    if (it.dead) continue; it.t += dt;
    it.vy += GRAV * m.grav * dt * (it.chute ? .25 : 1);
    if (it.chute) { it.vy = Math.min(it.vy, 170); it.rot = Math.sin(it.t * 2.5) * .18; it.vx = (m.windF || 0) * .15 + Math.sin(it.t * 1.3) * 20; }
    else { it.rot += it.vr * dt; if (it.grounded) { it.vr *= .8; it.vx = approach(it.vx, 0, 1200 * dt); if (it.kind === 'crate') it.rot = approach(it.rot, 0, dt * 4); } }
    const prevG = it.grounded;
    moveBody(it, dt, false);
    if (it.grounded && !prevG) { if (it.chute) { it.chute = false; dust(it.x, it.y, 8); Snd.crate(); part(it.x, it.y - 60, rand(-40, 40), -60, 1.4, 30, '#e8e8e8', 'chute', { g: 120, vr: rand(-2, 2) }); } if (Math.abs(it.landV || 0) > 300 && it.kind === 'gun') { it.vy = -(it.landV || 0) * .3; it.grounded = false; it.ground = null; Snd.tick(); } }
    if (it.thrown) for (const B of G.tgts) if (it.thrown && B.alive() && B.o !== it.owner && Math.hypot(B.x - it.x, B.y - it.y) < B.r + 16) { B.hit(30, it.owner, it.vx * .6, it.vy * .6); it.vx *= -.3; it.vy = -200; it.thrown = false; Snd.punch(); sparks(it.x, it.y, 0, Math.PI, 8, 200, 500, '#fff'); }
    if (it.thrown) {
      const sp = Math.hypot(it.vx, it.vy);
      if (sp < 450 || it.grounded) it.thrown = false;
      else for (const p of G.players) {
        if (!p.alive || p === it.owner && it.t < .3) continue;
        if (Math.abs(p.x - it.x) < 22 && it.y > p.y - p.h - 8 && it.y < p.y + 4) {
          p.hurt(24, it.vx * .45, -300, it.owner, 'Thrown ' + it.def.name, { fx: it.x - it.vx * .01 }); it.vx *= -.3; it.vy = -300; it.thrown = false; Snd.punch(); hitStop(.05);
          sparks(it.x, it.y, Math.atan2(-it.vy, -it.vx), 1, 8, 200, 500, '#fff'); break;
        }
      }
    }
    if (it.y > m.killY + 100 || (m.lava && it.y > m.lava.y + 20)) { it.dead = true; continue; }
    if (it.kind === 'gun' && it.ammo <= 0 && it.def.kind !== 'melee' && it.t > .5 && !it.thrown) { it.fade = (it.fade || 0) + dt; if (it.fade > 1.2) { it.dead = true; continue; } }
    if (it.kind === 'core') {
      it.vy = Math.min(it.vy, 130); if (Math.random() < .4) part(it.x + rand(-14, 14), it.y - 18 + rand(-14, 14), rand(-30, 30), rand(-60, 0), .5, rand(2, 4), pick(['#fff3c0', '#ffd23a']), 'dot', { add: true });
      if (G.state === 'play') for (const p of G.players) {
        if (!p.alive || p.titan) continue;
        if (Math.abs(p.x - it.x) < (p.w + it.w) / 2 + 8 && it.y - it.h < p.y && it.y > p.y - p.h - 14) { it.dead = true; becomeTitan(p); break; }
      }
      continue;
    }
    // pickup
    if (it.kind === 'gun' && (it.thrown || it.t < .35 || (it.ammo <= 0 && it.def.kind !== 'melee'))) continue;
    for (const p of G.players) {
      if (!p.alive || p.weapon) continue;
      if (Math.abs(p.x - it.x) < (p.w + it.w) / 2 + 6 && it.y - it.h < p.y && it.y > p.y - p.h - 10) {
        p.give(it.def, it.ammo); it.dead = true;
        if (it.kind === 'crate') { debris(it.x, it.y - 18, 12, '#b98446', 7, 350); sparks(it.x, it.y - 18, -Math.PI / 2, 1.5, 14, 200, 600, '#ffe27a'); light(it.x, it.y - 18, 160, '#ffe27a', .25, .8); }
        break;
      }
    }
  }
  G.items = G.items.filter(i => !i.dead);
}

// ================================================================
//  PROJECTILES
// ================================================================
function spawnProj(owner, x, y, ang, w) {
  const sp = w.speed * (w.pellets > 1 ? rand(.82, 1.12) : 1);
  const p = { x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, w, owner, t: 0, life: w.life * (w.pellets > 1 ? rand(.75, 1.2) : 1), bounces: w.bounce, type: w.proj, dmg: w.dmg, pierce: w.pierce, hit: new Set(), active: false, stuck: false, armed: false, trailT: 0, r: { orb: 9, bullet: 1, grenade: 7, nade: 7, ball: 8, rocket: 6, seeker: 6, hole: 14, ice: 6, mine: 8, flame: 10, fireball: 7, sunball: 16 }[w.proj] || 2, dead: false };
  if (w.kind === 'flame') { p.type = 'flame'; p.r = 10; }
  if (p.type === 'grenade' || p.type === 'nade' || p.type === 'mine') { p.fuse = w.fuse || 99; }
  G.projs.push(p); return p;
}
function fireFlame(o) {
  const mz = o.muzzle(), w = o.weapon;
  for (let i = 0; i < 2; i++) { const a = o.aim + rand(-.13, .13), s = w.speed * rand(.8, 1.15); const p = spawnProj(o, mz.x, mz.y, a, { ...w, proj: 'flame', life: rand(.45, .62), speed: s }); p.vx = Math.cos(a) * s + o.vx * .5; p.vy = Math.sin(a) * s + o.vy * .3; }
  light(mz.x, mz.y, 120, '#ff8a2a', .06, .8); Snd.flame();
}
function reflectProj(q, by) {
  const sp = Math.hypot(q.vx, q.vy) * 1.15, a = by.aim + rand(-.06, .06);
  const own0 = q.owner; q.vx = Math.cos(a) * sp; q.vy = Math.sin(a) * sp; q.owner = by; q.hit.clear(); q.t = Math.min(q.t, .05); q.reflected = true;
  sparks(q.x, q.y, a, .7, 12, 300, 800, '#ffffff'); ring(q.x, q.y, 26, '#ffffff', .2, 3); Snd.parry(); hitStop(.05);
  if (by.blocking) { popText(by.x, by.y - 100, 'PARRY!', '#fff', 22); parryFx(q.x, q.y, by.face); by._parryT = G.t; if (own0 && own0.isPlayer && own0 !== by) own0._parriedT = G.t; }
}
function projEnd(b, x, y) {
  if (b.dead) return; b.dead = true; const w = b.w;
  if (w.explode) explode(x, y, w.explode, w.expDmg, b.owner, w.name, w.noSelf && !b.reflected);
  else if (b.type === 'hole') { explode(x, y, 110, 50, b.owner, w.name); }
}
function updateProjs(dt) {
  const m = G.map;
  for (const b of G.projs) {
    if (b.dead) continue;
    b.t += dt; projTrack(b);
    if (b.t > b.life && !(b.type === 'mine' && b.stuck)) { if (b.type === 'flame') { b.dead = true; continue; } projEnd(b, b.x, b.y); b.dead = true; continue; }
    if (b.fuse !== undefined && b.type !== 'mine') { b.fuse -= dt; if (b.fuse <= 0) { projEnd(b, b.x, b.y); continue; } }
    const gS = m.grav;
    if (b.w.grav && (b.type === 'bullet' || b.type === 'rocket')) b.vy += GRAV * gS * b.w.grav * dt;
    switch (b.type) {
      case 'rocket': { const sp = Math.hypot(b.vx, b.vy), ns = Math.min(b.w.maxSpd, sp + b.w.accel * dt); b.vx *= ns / sp; b.vy *= ns / sp; if ((b.trailT -= dt) <= 0) { b.trailT = .012; part(b.x, b.y, rand(-20, 20), rand(-20, 20), rand(.5, 1), rand(6, 10), '#9a9a9a', 'smoke', { dr: 2, grow: 22 }); part(b.x, b.y, -b.vx * .1, -b.vy * .1, .12, 8, '#ffb347', 'fire', { add: true, grow: -30 }); } break; }
      case 'seeker': {
        let best = null, bd = 1e9; if (b.t > .15) for (const p of G.players) { if (!p.alive || p === b.owner) continue; const d = Math.hypot(p.x - b.x, p.y - 40 - b.y); if (d < bd) { bd = d; best = p; } }
        const sp = Math.min(1100, Math.hypot(b.vx, b.vy) + 400 * dt); let a = Math.atan2(b.vy, b.vx);
        if (best) a += clamp(angDiff(a, Math.atan2(best.y - 40 - b.y, best.x - b.x)), -b.w.homing * dt, b.w.homing * dt);
        b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
        if ((b.trailT -= dt) <= 0) { b.trailT = .015; part(b.x, b.y, 0, 0, .5, 5, '#ff5ad8', 'dot', { add: true, grow: -8 }); }
        break;
      }
      case 'fireball': case 'sunball': fireTrail(b, dt); break;
      case 'grenade': case 'nade': case 'ball': b.vy += GRAV * gS * (b.w.grav || 1) * dt; break;
      case 'mine':
        if (!b.stuck) b.vy += GRAV * gS * dt;
        else { if (b.t - b.stuckT > .8) b.armed = true; if (b.armed) for (const p of G.players) { if (p.alive && Math.hypot(p.x - b.x, p.y - 20 - b.y) < 55) { projEnd(b, b.x, b.y - 6); break; } } if (b.ground && b.ground.dx !== undefined) { b.x += b.ground.dx || 0; b.y += b.ground.dy || 0; if (!b.ground.alive) { b.stuck = false; b.ground = null; } } continue; }
        break;
      case 'flame': b.vx *= Math.pow(.1, dt); b.vy *= Math.pow(.1, dt); b.vy -= 380 * dt; b.r = 10 + b.t * 40; break;
      case 'hole':
        if (!b.active) { b.vx *= Math.pow(.25, dt); b.vy *= Math.pow(.25, dt); if (b.t > .9) activateHole(b); }
        else { holePull(b, dt); if (b.t - b.actT > 3) { projEnd(b, b.x, b.y); } continue; }
        break;
    }
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
    // players
    let hp = null, tp = 2;
    for (const p of G.players) {
      if (!p.alive || b.hit.has(p)) continue;
      if (p === b.owner && !(b.t > .3 && (b.type === 'grenade' || b.type === 'ball' || b.type === 'nade' || b.reflected))) continue;
      const r = segRect(b.x, b.y, nx, ny, p.x - p.w / 2 - b.r * .5 - 3, p.y - p.h - b.r * .5 - 3, p.w + b.r + 6, p.h + b.r * .5 + 3);
      if (r && r.t < tp) { tp = r.t; hp = p; }
    }
    // walls
    let hw = null;
    for (const s of m.plats) {
      if (!s.alive) continue; if (s.oneway && (b.type === 'flame' || b.vy < 0 || b.y > s.y + 2) && b.type !== 'bullet') continue;
      const rr = b.type === 'bullet' ? 0 : b.r * .6;
      const r = segRect(b.x, b.y, nx, ny, s.x - rr, s.y - rr, s.w + rr * 2, Math.min(s.h, 2000) + rr * 2);
      if (r && (!hw || r.t < hw.t)) { hw = r; hw.obj = s; hw.prop = false; }
    }
    for (const s of G.props) { if (!s.alive) continue; const r = segRect(b.x, b.y, nx, ny, s.x - s.w / 2, s.y - s.h, s.w, s.h); if (r && (!hw || r.t < hw.t)) { hw = r; hw.obj = s; hw.prop = true; } }
    let tgHit = null, tgT = 2;
    for (const B of G.tgts) if (B.alive() && b.owner !== B.o) { const tb = segCircle(b.x, b.y, nx, ny, B.x, B.y, B.r + b.r * .5); if (tb !== null && tb < tgT) { tgT = tb; tgHit = B; } }
    if (tgHit && (!hp || tgT < tp) && (!hw || tgT <= hw.t)) { b.x += (nx - b.x) * tgT; b.y += (ny - b.y) * tgT; projHitBoss(b, tgHit); continue; }
    if (hp && (!hw || tp <= hw.t)) {
      const ix = b.x + (nx - b.x) * tp, iy = b.y + (ny - b.y) * tp;
      if (hp.reflects() && b.type !== 'flame' && hp !== b.owner) { b.x = ix; b.y = iy; reflectProj(b, hp); continue; }
      b.x = ix; b.y = iy; projHitPlayer(b, hp);
    } else if (hw) {
      const ix = b.x + (nx - b.x) * hw.t + hw.nx * .5, iy = b.y + (ny - b.y) * hw.t + hw.ny * .5;
      b.x = ix; b.y = iy; projHitWall(b, hw);
    } else { b.x = nx; b.y = ny; }
    if (b.x < -800 || b.x > m.W + 800 || b.y > m.killY + 300 || b.y < -2500) b.dead = true;
  }
  G.projs = G.projs.filter(b => !b.dead);
}
function projHitPlayer(b, p) {
  const w = b.w, sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp;
  switch (b.type) {
    case 'fireball': p.burn = Math.max(p.burn, 2); p.hurt(b.dmg, ux * w.kb, uy * w.kb - 120, b.owner, w.name, { bullet: true, burn: true, fx: b.x - ux * 30, path: projPath(b), tracer: w.tracer }); projEnd(b, b.x, b.y); return;
    case 'sunball': projEnd(b, b.x, b.y); return;
    case 'rocket': case 'seeker': case 'grenade': p.hurt(b.dmg, ux * 200, uy * 200, b.owner, w.name, { bullet: true, fx: b.x - ux * 30, path: projPath(b), tracer: w.tracer }); projEnd(b, b.x, b.y); return;
    case 'nade': b.vx *= -.4; b.vy = -Math.abs(b.vy) * .4; b.hit.add(p); setTimeout(() => b.hit.delete(p), 200); return;
    case 'mine': b.vx *= -.3; b.hit.add(p); return;
    case 'hole': activateHole(b); return;
    case 'flame': b.hit.add(p); if (!(p.blocking && sgn(b.x - p.x) === p.face)) { p.burn = Math.max(p.burn, 2.6); p.lastHit = b.owner; p.lastHitT = G.t; p.lastW = w.name; p.hurt(w.dmg, ux * 60, -20, b.owner, w.name, { bullet: true, fx: b.x - ux * 30, path: projPath(b), tracer: w.tracer }); } return;
    case 'ice': p.hurt(b.dmg, ux * w.kb, uy * w.kb - 80, b.owner, w.name, { bullet: true, fx: b.x - ux * 30, path: projPath(b), tracer: w.tracer }); if (!p.blocking && p.alive) { p.frozen = w.freeze; p.vx *= .3; Snd.freeze(); } debris(b.x, b.y, 10, '#bff4ff', 4, 300); b.dead = true; return;
  }
  // bullets / balls
  p.hurt(b.dmg, ux * w.kb, uy * w.kb * .7 - w.kb * .18, b.owner, w.name, { bullet: true, fx: b.x - ux * 30, path: projPath(b), tracer: w.tracer });
  if (ENERGY.has(w.id)) sparks(b.x, b.y, Math.atan2(uy, ux), .5, 4, 200, 600, '#fff', .2);
  if (b.pierce > 0) { b.pierce--; b.hit.add(p); } else b.dead = true;
}
function projHitWall(b, h) {
  const w = b.w, obj = h.obj;
  if (b.type === 'mine') { if (h.ny < -.5) { b.stuck = true; b.stuckT = b.t; b.vx = b.vy = 0; b.ground = obj; Snd.tick(); } else { b.vx = -b.vx * .3; b.vy *= .3; } return; }
  if (b.type === 'hole') { activateHole(b); return; }
  if (b.type === 'flame') { b.dead = true; if (Math.random() < .3) smoke(b.x, b.y, 1, '#333', 10, .6); return; }
  if (b.type === 'rocket' || b.type === 'seeker' || b.type === 'fireball' || b.type === 'sunball' || (b.type === 'grenade' && b.bounces <= 0)) { projEnd(b, b.x, b.y); return; }
  if (b.type === 'grenade' || b.type === 'nade' || b.type === 'ball') {
    const d = b.vx * h.nx + b.vy * h.ny; b.vx -= 2 * d * h.nx; b.vy -= 2 * d * h.ny;
    const damp = b.type === 'ball' ? .92 : .55; b.vx *= damp; b.vy *= damp; b.bounces--;
    if (b.type === 'ball') { sparks(b.x, b.y, Math.atan2(h.ny, h.nx), 1, 3, 100, 300, '#7dff9a', .2); if (b.bounces < 0) b.dead = true; }
    if (Math.abs(d) > 120) Snd.tick();
    if (h.prop) hitObj(obj, true, b.dmg * .5, b.x, b.y, b.vx, b.vy, b.owner);
    return;
  }
  // bullets & ice
  const a = Math.atan2(h.ny, h.nx);
  if (b.type === 'ice') { debris(b.x, b.y, 8, '#bff4ff', 4, 250); Snd.shatter(); }
  else {
    sparks(b.x, b.y, a, 1.1, 5, 150, 550, '#ffe9a0', .25);
    part(b.x, b.y, h.nx * 40, h.ny * 40, .5, 5, 'rgba(180,180,180,.5)', 'smoke', { grow: 12, dr: 2 });
    light(b.x, b.y, 40, '#ffd27a', .05, .7);
    if (!h.prop) addDecal(b.x - h.nx * 2, b.y - h.ny * 2, 2.2, 'rgba(10,10,10,.75)', 1);
  }
  hitObj(obj, h.prop, b.dmg, b.x, b.y, b.vx, b.vy, b.owner);
  b.dead = true;
}
function activateHole(b) { if (b.active) return; b.active = true; b.actT = b.t; b.vx = b.vy = 0; b.life = b.t + 4; Snd.hole(); ring(b.x, b.y, 120, '#b56bff', .4, 8); }
function holePull(b, dt) {
  const R = 470, k = clamp((b.t - b.actT) / .3, 0, 1);
  for (const p of G.players) {
    if (!p.alive) continue; const dx = b.x - p.x, dy = b.y - (p.y - 40), d = Math.hypot(dx, dy);
    if (d < R) { const f = (1 - d / R) * 3600 * k; p.vx += dx / d * f * dt; p.vy += dy / d * f * dt - GRAV * G.map.grav * dt * .6 * (1 - d / R); p.grounded = false; if (d < 42) { p.hurt(95 * dt, 0, 0, b.owner, b.w.name, { fx: b.x }); p.hp = p.hp; } }
  }
  for (const pr of G.props) { if (!pr.alive) continue; const dx = b.x - pr.x, dy = b.y - (pr.y - 20), d = Math.hypot(dx, dy); if (d < R) { const f = (1 - d / R) * 2600; pr.vx += dx / d * f * dt; pr.vy += dy / d * f * dt - 1500 * dt; if (d < 30) breakProp(pr, b.owner); } }
  for (const it of G.items) { const dx = b.x - it.x, dy = b.y - it.y, d = Math.hypot(dx, dy); if (d < R) { const f = (1 - d / R) * 2600; it.vx += dx / d * f * dt; it.vy += dy / d * f * dt - 1500 * dt; it.chute = false; } }
  for (const r of G.rags) for (const p of r.pts) { const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy); if (d < R && d > 5) { const f = (1 - d / R) * 0.9; p.x += dx / d * f; p.y += dy / d * f - .3; } }
  for (const q of G.parts) { if (q.k === 'ring') continue; const dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy); if (d < R && d > 4) { q.vx += dx / d * 2200 * dt; q.vy += dy / d * 2200 * dt; } }
  if (Math.random() < .9) { const a = rand(0, TAU), d = rand(120, 260); part(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d, -Math.sin(a) * 260, Math.cos(a) * 260, .6, rand(2, 4), pick(['#d9a6ff', '#8a4dff', '#ffffff']), 'dot', { add: true }); }
}

// ---------------- hitscan / beams / tesla ----------------
function hitscan(owner, x, y, ang, w, depth) {
  const R = 3600, x2 = x + Math.cos(ang) * R, y2 = y + Math.sin(ang) * R, kc0 = G.kc;
  let tW = 1, wh = null;
  if (!w.wallPierce) { wh = rayWalls(x, y, x2, y2); if (wh) tW = wh.t; }
  const hits = [];
  for (const p of G.players) { if (!p.alive || p === owner) continue; const r = segRect(x, y, x2, y2, p.x - p.w / 2 - 4, p.y - p.h - 4, p.w + 8, p.h + 4); if (r && r.t < tW) hits.push({ p, t: r.t }); }
  hits.sort((a, b) => a.t - b.t);
  let n = (w.pierce || 0) + 1, endT = tW;
  for (const h of hits) {
    if (n <= 0) break;
    const hx = x + (x2 - x) * h.t, hy = y + (y2 - y) * h.t;
    if (h.p.reflects() && depth < 2) { endT = h.t; sparks(hx, hy, ang + Math.PI, .6, 16, 300, 900, '#fff'); Snd.parry(); popText(h.p.x, h.p.y - 100, 'PARRY!', '#fff', 22); hitscan(h.p, hx - Math.cos(ang) * 10, hy - Math.sin(ang) * 10, h.p.aim, w, depth + 1); n = 0; break; }
    h.p.hurt(w.dmg, Math.cos(ang) * w.kb, Math.sin(ang) * w.kb * .6 - w.kb * .2, owner, w.name, { bullet: true, fx: x, path: [[x, y], [hx, hy]], tracer: w.tracer });
    if (ENERGY.has(w.id)) sparks(hx, hy, ang, .4, 10, 300, 900, '#fff', .25);
    n--; if (n <= 0) endT = h.t;
  }
  for (const B of G.tgts) if (B.alive() && owner !== B.o) { const tb = segCircle(x, y, x2, y2, B.x, B.y, B.r); if (tb !== null && tb <= endT) { B.hit(w.dmg, owner, Math.cos(ang) * (w.kb || 300) * 1.4, Math.sin(ang) * (w.kb || 300) * 1.4); sparks(x + (x2 - x) * tb, y + (y2 - y) * tb, ang + Math.PI, .8, 12, 200, 700, '#fff'); if (!w.pierce) endT = tb; } }
  const ex = x + (x2 - x) * endT, ey = y + (y2 - y) * endT;
  if (!kc0 && G.kc) return;   // the kill cam draws this shot itself
  { const real = !ENERGY.has(w.id), lf = w.id === 'rail' ? .5 : real ? .11 : .28; G.tracers.push({ x1: x, y1: y, x2: ex, y2: ey, life: lf, t: lf, col: w.tracer, w: w.id === 'rail' ? 10 : 5, real }); }
  if (w.id === 'rail') { for (let i = 0; i < 40; i++) { const k = Math.random(); part(lerp(x, ex, k), lerp(y, ey, k), rand(-40, 40), rand(-40, 40), rand(.3, .7), rand(2, 4), '#9ff6ff', 'dot', { add: true }); } light(x, y, 200, '#6af0ff', .2, 1); }
  if (wh && endT === tW && !w.wallPierce) { sparks(ex, ey, Math.atan2(wh.ny, wh.nx), .9, 8, 200, 800, '#ffd890', .22); smoke(ex, ey, 2, '#8a847c', 7, .7); debris(ex, ey, 3, '#5a554e', 2.4, 260); light(ex, ey, 80, '#fff', .08); hitObj(wh.obj, !!wh.prop, w.dmg, ex, ey, Math.cos(ang) * 1200, Math.sin(ang) * 1200, owner); if (!wh.prop) addDecal(ex - wh.nx * 3, ey - wh.ny * 3, 4, 'rgba(0,0,0,.8)', 1); }
}
function fireBeam(o, dt) {
  const w = o.weapon, mz = o.muzzle(); let x = mz.x, y = mz.y, ang = o.aim; const segs = [];
  for (let i = 0; i <= w.reflect; i++) {
    const R = 3000, x2 = x + Math.cos(ang) * R, y2 = y + Math.sin(ang) * R;
    const wh = rayWalls(x, y, x2, y2); let t = wh ? wh.t : 1, hp = null;
    for (const p of G.players) { if (!p.alive || (p === o && i === 0)) continue; const r = segRect(x, y, x2, y2, p.x - p.w / 2 - 3, p.y - p.h - 3, p.w + 6, p.h + 3); if (r && r.t < t) { t = r.t; hp = p; } }
    for (const B of G.tgts) if (B.alive() && B.o !== o) { const tb = segCircle(x, y, x2, y2, B.x, B.y, B.r); if (tb !== null && tb < t) { t = tb; hp = B; } }
    const ex = x + (x2 - x) * t, ey = y + (y2 - y) * t; segs.push([x, y, ex, ey]);
    if (hp && hp.tg) { hp.hit(w.dps * dt, o, Math.cos(ang) * 2000 * dt, Math.sin(ang) * 2000 * dt); if (Math.random() < .5) sparks(ex, ey, ang + Math.PI, .8, 2, 100, 400, '#ff6680'); break; }
    if (hp) { hp.hurt(w.dps * dt, Math.cos(ang) * w.kb * dt * 6, Math.sin(ang) * w.kb * dt * 4 - 400 * dt, o, w.name, { bullet: true, fx: x }); if (Math.random() < .5) sparks(ex, ey, ang + Math.PI, .8, 2, 100, 400, '#ff6680'); break; }
    if (!wh) break;
    if (Math.random() < .4) sparks(ex, ey, Math.atan2(wh.ny, wh.nx), 1, 2, 100, 400, '#ff6680'); light(ex, ey, 60, '#ff3355', .04, .8);
    if (wh.obj && (wh.prop || wh.obj.hp > 0)) hitObj(wh.obj, !!wh.prop, 40 * dt, ex, ey, 0, 0, o);
    if (wh.nx) ang = Math.PI - ang; else ang = -ang;
    x = ex + wh.nx * 1.5; y = ey + wh.ny * 1.5;
  }
  o.beamSegs = segs; light(mz.x, mz.y, 100, '#ff3355', .04, .9); Snd.laser();
}
function jagged(x1, y1, x2, y2, n = 8, amp = 18) {
  const pts = [[x1, y1]], dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  for (let i = 1; i < n; i++) { const k = i / n, o = rand(-amp, amp) * Math.sin(k * Math.PI); pts.push([x1 + dx * k + nx * o, y1 + dy * k + ny * o]); }
  pts.push([x2, y2]); return pts;
}
function fireTesla(o, x, y, aim) {
  const w = o.weapon, hitSet = new Set(); let cx = x, cy = y, dmg = w.dmg, found = false;
  for (const B of G.tgts) if (B.alive() && B.o !== o && Math.hypot(B.x - x, B.y - y) < w.range + B.r && Math.abs(angDiff(aim, Math.atan2(B.y - y, B.x - x))) < .9 && !rayWalls(x, y, B.x, B.y, true)) { found = true; G.bolts.push({ pts: jagged(x, y, B.x, B.y, 10, 16), life: .2, t: .2, col: '#9fe8ff', w: 3 }); B.hit(w.dmg * 1.4, o, Math.cos(aim) * 500, -300); light(B.x, B.y, 160, '#8fe0ff', .15, 1); }
  for (let jump = 0; jump < 4; jump++) {
    let best = null, bd = jump === 0 ? w.range : 300;
    for (const p of G.players) {
      if (!p.alive || p === o || hitSet.has(p)) continue; const tx = p.x, ty = p.y - 42, d = Math.hypot(tx - cx, ty - cy);
      if (d > bd) continue; if (jump === 0 && Math.abs(angDiff(aim, Math.atan2(ty - cy, tx - cx))) > .85) continue;
      if (rayWalls(cx, cy, tx, ty, true)) continue; best = p; bd = d;
    }
    if (!best) break; found = true; hitSet.add(best);
    const tx = best.x, ty = best.y - 42;
    G.bolts.push({ pts: jagged(cx, cy, tx, ty, 10, 16), life: .2, t: .2, col: '#9fe8ff', w: 3 });
    best.hurt(dmg, sgn(tx - cx) * w.kb, -260, o, w.name, { bullet: true, fx: cx }); best.stun = Math.max(best.stun, .25);
    light(tx, ty, 160, '#8fe0ff', .15, 1); sparks(tx, ty, 0, Math.PI, 10, 100, 500, '#bff4ff');
    cx = tx; cy = ty; dmg *= .7;
  }
  if (!found) { const l = rand(200, 320), wh = rayWalls(x, y, x + Math.cos(aim) * l, y + Math.sin(aim) * l); const t = wh ? wh.t : 1; G.bolts.push({ pts: jagged(x, y, x + Math.cos(aim) * l * t, y + Math.sin(aim) * l * t, 8, 22), life: .15, t: .15, col: '#9fe8ff', w: 2.5 }); }
  light(x, y, 140, '#8fe0ff', .1, 1); Snd.zap();
}

// ================================================================
//  STAGE HAZARDS
// ================================================================
function updateMap(dt) {
  const m = G.map; m.t += dt; if (G.state !== 'countdown' || G.attract) m.ht = (m.ht || 0) + dt;
  updateHangers(dt); updateTilts(dt); updateBalls(dt); updateHeat(dt);
  for (const s of m.plats) {
    if (s.swing) updateSwing(s, dt);
    if (s.move) { const k = .5 - .5 * Math.cos((m.t / s.move.period + (s.move.phase || 0)) * TAU), nx = s.ox + s.move.dx * k, ny = s.oy + s.move.dy * k; s.dx = nx - s.x; s.dy = ny - s.y; s.x = nx; s.y = ny; }
    if (s.squish) s.squish = Math.max(0, s.squish - dt * 3);
    if (s.hitFlash) s.hitFlash -= dt;
    if (s.crumble) {
      if (s.alive) { if (s.crT > 0) { s.crT += dt; if (s.crT > .8) { s.alive = false; s.respawn = 5; debris(s.x + s.w / 2, s.y + 8, 18, '#6c7a63', 9, 260); Snd.crate(); } } }
      else { s.respawn -= dt; if (s.respawn <= 0 && !G.players.some(p => p.alive && p.x + p.w / 2 > s.x && p.x - p.w / 2 < s.x + s.w && p.y > s.y && p.y - p.h < s.y + s.h)) { s.alive = true; s.crT = 0; s.fadeIn = 1; } }
    }
    if (s.fadeIn) s.fadeIn = Math.max(0, s.fadeIn - dt * 2);
  }
  const alive = G.players.filter(p => p.alive);
  for (const sw of m.saws) {
    const k = .5 - .5 * Math.cos(m.t / sw.period * TAU); sw.x = lerp(sw.ax, sw.bx, k); sw.y = lerp(sw.ay, sw.by, k); sw.rot += dt * 22;
    for (const p of alive) {
      const d = Math.min(Math.hypot(p.x - sw.x, p.y - 20 - sw.y), Math.hypot(p.x - sw.x, p.y - 50 - sw.y), Math.hypot(p.x - sw.x, p.y - 70 - sw.y));
      if (d < sw.r + 10 && !hzSafe(p)) { const a = Math.atan2(p.y - 40 - sw.y, p.x - sw.x); sparks(p.x, p.y - 40, a, 1, 30, 300, 1000, '#ffe9a0', .4); p.spawnInv = 0; p.hurt(999, Math.cos(a) * 900, Math.sin(a) * 900 - 400, null, 'Saw Blade'); Snd.saw(); }
    }
    for (const pr of G.props) if (pr.alive && Math.hypot(pr.x - sw.x, pr.y - 20 - sw.y) < sw.r + 18) breakProp(pr, null);
    for (const r of G.rags) for (const q of r.pts) { const dx = q.x - sw.x, dy = q.y - sw.y, d = Math.hypot(dx, dy); if (d < sw.r) { q.x = sw.x + dx / d * sw.r; q.y = sw.y + dy / d * sw.r; q.px = q.x - (-dy / d) * 6; q.py = q.y - (dx / d) * 6 + 2; } }
    if (Math.random() < .25) sparks(sw.x + rand(-sw.r, sw.r) * .3, sw.y + sw.r * .9, -Math.PI / 2, .9, 1, 100, 400, '#ffd27a', .3);
  }
  if (m.lava) {
    const L = m.lava, ph = m.t / L.period * TAU - Math.PI / 2; let k = Math.max(0, Math.sin(ph)); k = k * k * (3 - 2 * k);
    L.y = L.base - (L.base - L.peak) * k; L.rising = L.base !== L.peak && Math.cos(ph) > 0 && Math.sin(ph) > -.2; L.k = k;
    for (const p of alive) if (p.y > L.y + 6) { if (hzSafe(p)) continue; p.spawnInv = 0; p.burn = 3; p.hurt(999, 0, -900, null, 'Lava', { burn: true }); fireBurst(p.x, L.y); }
    for (const r of G.rags) for (const q of r.pts) if (q.y > L.y + 4) { q.py = q.y - (q.y - q.py) * .3 + .4; if (Math.random() < .02) part(q.x, L.y, rand(-30, 30), -rand(100, 300), .6, 6, '#ffb347', 'fire', { add: true, grow: -10 }); }
    if (Math.random() < .5) part(rand(0, m.W), L.y + 4, rand(-20, 20), -rand(60, 220), rand(.8, 1.8), rand(1.5, 3), pick(['#ffb347', '#ff6a1a', '#ffe27a']), 'dot', { add: true });
  }
  for (const sp of m.spikes) for (const p of alive) if (p.y > sp.y + 4 && p.x > sp.x && p.x < sp.x + sp.w) { if (hzSafe(p)) continue; p.spawnInv = 0; p.hurt(999, 0, -400, null, 'Spikes'); }
  for (const s of m.plats) {
    if (!s.loose || !s.alive) continue;
    if (s.falling) { s.fvy += GRAV * m.grav * dt; const d = s.fvy * dt; s.y += d; s.dy = d; s.dx = 0; s.rot = (s.rot || 0) + s.vr * dt; if (s.y > m.killY + 300) s.alive = false; continue; }
    let n = 0; for (const p of alive) if (p.grounded && p.ground === s) n++;
    for (const pr of G.props) if (pr.alive && pr.grounded && pr.ground === s) n += .5;
    if (G.state === 'countdown' && !G.attract) n = 0;
    s.load = n ? (s.load || 0) + dt * n : Math.max(0, (s.load || 0) - dt * .25);
    if (s.load > 2.8) breakPlat(s);
  }
  for (const L of m.lasers) {
    const cyc = L.on + L.off, tc = (((m.t / cyc) + L.phase) % 1) * cyc, prev = L.state;
    L.state = tc < L.off - .75 ? 0 : tc < L.off ? 1 : 2;
    if (G.state === 'countdown' && !G.attract) L.state = 0;
    else if ((m.ht || 0) < 2.2) L.state = L.state && m.ht > 1.45 ? 1 : 0; // grace after FIGHT, with a warning flicker
    if (L.state === 2 && prev !== 2) Snd.zap();
    L.ang = lerp(L.a0, L.a1, .5 - .5 * Math.cos(m.t / L.period * TAU)) * Math.PI;
    const x2 = L.x + Math.cos(L.ang) * 3200, y2 = L.y + Math.sin(L.ang) * 3200, wh = rayWalls(L.x, L.y, x2, y2), t = wh ? wh.t : 1;
    L.ex = L.x + (x2 - L.x) * t; L.ey = L.y + (y2 - L.y) * t;
    if (L.state === 2) {
      for (const p of alive) if (segRect(L.x, L.y, L.ex, L.ey, p.x - p.w / 2, p.y - p.h, p.w, p.h)) { if (hzSafe(p)) continue; p.spawnInv = 0; p.burn = 2; p.hurt(999, Math.cos(L.ang + Math.PI / 2) * 400, -400, null, 'Laser'); }
      if (wh && wh.prop) breakProp(wh.obj, null);
      if (Math.random() < .6) sparks(L.ex, L.ey, Math.atan2(-Math.sin(L.ang), -Math.cos(L.ang)), 1.2, 1, 100, 500, '#ff8a5a', .3);
      light(L.ex, L.ey, 70, '#ff5a3a', .04, .9);
    }
  }
  for (const g of m.geysers) {
    const ph = (((m.t / g.period) + g.phase) % 1), prev = g.state, base = m.lava ? m.lava.y : m.killY;
    g.state = ph < .7 ? 0 : ph < .82 ? 1 : 2; g.h = g.state === 2 ? clamp((ph - .82) / .03, 0, 1) * (1 - clamp((ph - .97) / .03, 0, 1)) : 0;
    g.top = base - 720 * g.h;
    if (g.state === 1 && Math.random() < .5) part(g.x + rand(0, g.w), base, rand(-20, 20), -rand(100, 300), .5, rand(4, 8), pick(['#ffb347', '#ff6a1a']), 'fire', { add: true, grow: -8 });
    if (g.state === 2) {
      if (prev !== 2) { Snd.boom(.6); addShake(6); }
      for (const p of alive) if (p.x + p.w / 2 > g.x && p.x - p.w / 2 < g.x + g.w && p.y > g.top) { if (hzSafe(p)) continue; p.spawnInv = 0; p.burn = 3; p.hurt(999, 0, -1100, null, 'Geyser', { burn: true }); fireBurst(p.x, p.y - 40); }
      for (const pr of G.props) if (pr.alive && pr.x > g.x && pr.x < g.x + g.w && pr.y > g.top) breakProp(pr, null);
      if (Math.random() < .8) part(g.x + rand(0, g.w), g.top + rand(0, 40), rand(-80, 80), -rand(100, 400), rand(.4, .8), rand(8, 16), pick(['#ffe27a', '#ffb347', '#ff6a1a']), 'fire', { add: true, g: 900, grow: -10 });
    }
  }
  if (m.def.wind) {
    const W = m.wind; W.t -= dt;
    if (W.state === 0 && W.t <= 0) { W.state = 1; W.t = 1.3; W.dir = Math.random() < .5 ? -1 : 1; }
    else if (W.state === 1 && W.t <= 0) { W.state = 2; W.t = 3.2; }
    else if (W.state === 2 && W.t <= 0) { W.state = 0; W.t = rand(4.5, 7.5); }
    m.windF = W.state === 2 ? W.dir * 1150 : 0;
  }
  if (m.def.lightning) {
    m.boltT -= dt;
    if (m.boltT <= 0 && G.state !== 'roundEnd') {
      m.boltT = rand(2.2, 4.2); const tg = alive.length && Math.random() < .7 ? pick(alive).x + rand(-90, 90) : rand(100, m.W - 100);
      m.strikes.push({ x: clamp(tg, 40, m.W - 40), warn: 1.15 });
    }
    for (const s of m.strikes) {
      s.warn -= dt;
      if (s.warn <= 0 && !s.done) {
        s.done = true; let gy = m.killY; for (const pl of m.plats) if (pl.alive && s.x > pl.x && s.x < pl.x + pl.w && pl.y < gy && !pl.oneway) gy = pl.y;
        G.bolts.push({ pts: jagged(s.x + rand(-60, 60), -400, s.x, gy, 16, 40), life: .35, t: .35, col: '#e8f0ff', w: 7 });
        G.bolts.push({ pts: jagged(s.x, -400, s.x + rand(-120, 120), gy - rand(100, 300), 10, 30), life: .25, t: .25, col: '#bcd4ff', w: 3 });
        for (const p of alive) if (Math.abs(p.x - s.x) < 46 && p.y <= gy + 2) { if (hzSafe(p)) continue; p.spawnInv = 0; p.burn = 2; p.hurt(85, sgn(p.x - s.x) * 700 || 400, -700, null, 'Lightning', { explosion: true, fx: s.x }); }
        for (const pr of G.props) if (pr.alive && Math.abs(pr.x - s.x) < 46) breakProp(pr, null);
        sparks(s.x, gy, -Math.PI / 2, 1.3, 40, 200, 1100, '#dfe8ff', .5); ring(s.x, gy, 90, '#dfe8ff', .3, 8); light(s.x, gy, 500, '#bcd4ff', .3, 1);
        addDecal(s.x, gy + 2, 30, 'rgba(0,0,0,.6)'); G.flash = Math.max(G.flash, .45); G.flashCol = '#dfe8ff'; Snd.thunder(); addShake(10);
      }
      if (s.warn < -.5) s.dead = true;
    }
    m.strikes = m.strikes.filter(s => !s.dead);
  }
  for (const c of m.crushers) {
    const ph = ((m.t / c.period) + c.phase) % 1, top = c.top || 300, bot = c.bot || 880;
    let y, st;
    if (ph < .55) { y = top; st = 0; } else if (ph < .76) { y = top + Math.sin(m.t * 60) * 2 + (ph - .55) * 60; st = 1; }
    else if (ph < .79) { y = lerp(top + 12, bot, (ph - .76) / .03); st = 2; } else if (ph < .88) { y = bot; st = 3; } else { y = lerp(bot, top, (ph - .88) / .12); st = 4; }
    if (st === 3 && c.state !== 3) { Snd.crush(); addShake(9); dust(c.x + c.w / 2, bot, 16); sparks(c.x, bot, Math.PI, .4, 10, 200, 600, '#ffd27a'); sparks(c.x + c.w, bot, 0, .4, 10, 200, 600, '#ffd27a'); }
    c.y = y; c.state = st;
    if (st === 2 || st === 3) {
      for (const p of alive) if (p.x + p.w / 2 > c.x + 4 && p.x - p.w / 2 < c.x + c.w - 4 && p.y - p.h < y) { if (hzSafe(p)) continue; p.spawnInv = 0; p.hurt(999, sgn(p.x - c.x - c.w / 2) * 300, 300, null, 'Crusher'); }
      for (const pr of G.props) if (pr.alive && pr.x > c.x && pr.x < c.x + c.w && pr.y - pr.h < y) breakProp(pr, null);
      for (const it of G.items) if (it.x > c.x && it.x < c.x + c.w && it.y - it.h < y) it.dead = true;
    }
  }
}
function fireBurst(x, y) { for (let i = 0; i < 24; i++) part(x + rand(-20, 20), y, rand(-200, 200), rand(-600, -150), rand(.4, .9), rand(8, 16), pick(['#ffe27a', '#ffb347', '#ff6a1a']), 'fire', { add: true, g: 900, grow: -12 }); smoke(x, y - 20, 8, '#333', 20, 1.5); light(x, y, 260, '#ff7a1a', .3, 1); }

// ================================================================
//  CPU FIGHTERS
// ================================================================
function groundBelow(x, y, maxD) {
  let best = null;
  for (const s of G.map.plats) { if (!s.alive || x < s.x + 2 || x > s.x + s.w - 2) continue; if (s.y >= y - 4 && s.y - y < maxD && (!best || s.y < best.y)) best = s; }
  for (const s of G.props) { if (!s.alive || Math.abs(x - s.x) > s.w / 2) continue; const t = s.y - s.h; if (t >= y - 4 && t - y < maxD && (!best || t < best.y)) best = { y: t, x: s.x - s.w / 2, w: s.w }; }
  return best;
}
function hzSafe(p) { return (G.state === 'countdown' && !G.attract) || p.spawnInv > 0; }
// is a spawn point (feet at x,y) unsafe? checks every hazard's full range of motion, not just its current pose
function spawnBad(x, y) {
  const m = G.map, bx = x - 40, by = y - 84, bw = 80, bh = 84;
  if (!solidAt(x, y + 6, true) || solidAt(x, y - 6, true)) return 'no ground';
  if (solidAt(x, y - 40, false)) return 'in wall';
  if (y > m.killY - 40) return 'kill zone';
  if (m.lava && y > m.lava.base - 80) return 'lava';
  for (const s of m.plats) if (s.alive && s.loose && x > s.x - 20 && x < s.x + s.w + 20 && Math.abs(y - s.y) < 4) return 'breakable floor';
  // time-based hazards: sample everything that could hit a fighter who stands still for ~3.5s after FIGHT
  const T0 = (m.t || 0) + G.cd + .9;
  for (let tt = T0; tt < T0 + 3.5; tt += .05) {
    for (const L of m.lasers) {
      const cyc = L.on + L.off, tc = (((tt / cyc) + L.phase) % 1) * cyc; if (tc < L.off - .1 || tt < T0 + 1.3) continue;
      const a = lerp(L.a0, L.a1, .5 - .5 * Math.cos(tt / L.period * TAU)) * Math.PI, x2 = L.x + Math.cos(a) * 3200, y2 = L.y + Math.sin(a) * 3200, wh = rayWalls(L.x, L.y, x2, y2), t = wh ? wh.t : 1;
      if (segRect(L.x, L.y, L.x + (x2 - L.x) * t, L.y + (y2 - L.y) * t, bx, by, bw, bh)) return 'laser';
    }
    for (const sw of m.saws) { const k = .5 - .5 * Math.cos(tt / sw.period * TAU); if (Math.hypot(x - lerp(sw.ax, sw.bx, k), y - 40 - lerp(sw.ay, sw.by, k)) < sw.r + 70) return 'saw'; }
    for (const b of m.balls) { const P = ballPos(b, tt); if (Math.hypot(x - P.x, y - 40 - P.y) < b.r + 90) return 'wrecking ball'; }
    for (const c of m.crushers) { const ph = ((tt / c.period) + c.phase) % 1; if (ph > .7 && ph < .9 && x + 50 > c.x && x - 50 < c.x + c.w) return 'crusher'; }
    for (const g of m.geysers) { const ph = ((tt / g.period) + g.phase) % 1; if (ph > .78 && x + 50 > g.x && x - 50 < g.x + g.w) return 'geyser'; }
  }
  for (const h of m.hangers) for (let i = 0; i <= 6; i++) {
    const th = lerp(-.3, .3, i / 6), ex = h.x + Math.sin(th) * h.len, ey = h.y + Math.cos(th) * h.len, a = Math.atan2(ey - h.y, ex - h.x);
    const x2 = ex + Math.cos(a) * 3400, y2 = ey + Math.sin(a) * 3400, wh = rayWalls(ex, ey, x2, y2, true), t = wh ? wh.t : 1;
    if (segRect(ex, ey, ex + (x2 - ex) * t, ey + (y2 - ey) * t, bx, by, bw, bh)) return 'hanging laser';
  }
  for (const sp of m.spikes) if (x + 40 > sp.x && x - 40 < sp.x + sp.w && Math.abs(y - sp.y) < 60) return 'spikes';
  return null;
}
// pick a safe spot at/near a listed spawn: slide sideways along the same floor until clear
function safeSpawn(x, y, taken) {
  const far = q => taken.every(t => Math.abs(t[0] - q[0]) > 110 || Math.abs(t[1] - q[1]) > 90);
  for (let d = 0; d <= 600; d += 30) for (const s of d ? [1, -1] : [1]) {
    const nx = x + d * s; if (nx < 40 || nx > G.map.W - 40) continue;
    if (!spawnBad(nx, y) && far([nx, y])) return [nx, y];
  }
  return null;
}
function dangerAt(x, y) {
  const m = G.map; if (m.lava && y > m.lava.y - 30) return true;
  for (const sw of m.saws) if (Math.hypot(x - sw.x, y - 40 - sw.y) < sw.r + 70) return true;
  for (const c of m.crushers) if (x > c.x - 25 && x < c.x + c.w + 25 && c.state >= 1 && c.state <= 3) return true;
  for (const s of m.strikes) if (!s.done && Math.abs(x - s.x) < 70) return true;
  for (const s of m.plats) if ((s.spiky || (s.heat && s.hot >= 1)) && s.alive && x > s.x - 45 && x < s.x + s.w + 45 && y > s.y - 20 && y - 90 < s.y + s.h) return true;
  for (const b of m.balls) for (const dt of [0, .25, .5]) { const P = ballPos(b, m.t + dt); if (Math.hypot(x - P.x, y - 40 - P.y) < b.r + 70) return true; }
  return false;
}
// bot skill levels: aim error (radians, re-picked every ~half second), hand sway, how fast the aim can swing,
// how much they lead a moving target, reaction time, trigger tap interval, blocking and haymaker use
const AI_LV = [
  // dmg: share of normal damage dealt to real players; focus: preference for other bots over real players; rest: pause between bursts
  { name: 'EASY', err: .5, sway: .18, turn: 2.2, lead: 0, react: .9, tap: .7, block: 0, hay: 0, dmg: .45, focus: 1.7, rest: 1.3 },
  { name: 'NORMAL', err: .32, sway: .12, turn: 3.2, lead: .1, react: .6, tap: .5, block: .04, hay: .02, dmg: .6, focus: 1.45, rest: .9 },
  { name: 'HARD', err: .17, sway: .065, turn: 5.5, lead: .35, react: .35, tap: .3, block: .12, hay: .05, dmg: .8, focus: 1.2, rest: .45 },
  { name: 'EXPERT', err: .085, sway: .035, turn: 9, lead: .7, react: .19, tap: .18, block: .3, hay: .08, dmg: 1, focus: 1, rest: 0 },
];
function aiStep(p, A, goal, dt) {
  if (goal.y > p.y - 80) { A.step = null; return null; }
  A.stepT = (A.stepT || 0) - dt;
  const ok = st => st && (st.prop ? st.prop.alive : st.s.alive);
  if (!ok(A.step) || A.stepT <= 0) {
    A.stepT = .5; A.step = null; let bs = 1e9;
    const cands = [];
    for (const q of G.map.plats) if (q.alive && q.w >= 30 && !q.spiky && !(q.heat && q.hot >= 1) && !q.conv) cands.push({ s: q, x0: q.x, x1: q.x + q.w, top: q.y, oneway: !!q.oneway });
    for (const q of G.props) if (q.alive && q.kind === 'box' && Math.abs(q.vy || 0) < 30) cands.push({ s: q, prop: q, x0: q.x - q.w / 2, x1: q.x + q.w / 2, top: q.y - q.h, oneway: false });
    for (const c of cands) {
      const dh = p.y - c.top; if (dh < 35 || dh > 245) continue;
      const nx = clamp(p.x, c.x0 + 14, c.x1 - 14); if (c.x1 - c.x0 < 28) continue;
      if (solidAt(nx, c.top - 30, false)) continue;   // something sits on top there
      const hd = Math.abs(nx - p.x); if (hd > 700) continue;
      const sc = hd * .7 + Math.abs(clamp(goal.x, c.x0, c.x1) - goal.x) * .45 + Math.max(0, c.top - goal.y) * .6 + (dangerAt(nx, c.top) ? 2000 : 0);
      if (sc < bs) { bs = sc; A.step = c; }
    }
  }
  const c = A.step; if (!c) return null;
  const top = c.prop ? c.prop.y - c.prop.h : c.s.y, x0 = c.prop ? c.prop.x - c.prop.w / 2 : c.s.x, x1 = x0 + (c.prop ? c.prop.w : c.s.w);
  if (p.grounded && p.y <= top + 4) { A.step = null; return null; }   // made it
  const under = p.x > x0 - 18 && p.x < x1 + 18;
  if (!p.grounded) { // in the air: once level with the top, steer onto it
    const tx = clamp(p.x, x0 + 22, x1 - 22); return { dir: p.y < top + 30 ? sgn(tx - p.x) : (under && !c.oneway ? (p.x < (x0 + x1) / 2 ? -1 : 1) : sgn(tx - p.x)), jump: false };
  }
  if (under && !c.oneway) { // solid block overhead: step out past the nearer edge, then jump
    const ex = p.x - x0 < x1 - p.x ? x0 - 34 : x1 + 34; return { dir: sgn(ex - p.x), jump: Math.abs(ex - p.x) < 14 };
  }
  const nx = clamp(p.x, x0 + 14, x1 - 14), d = nx - p.x;
  return { dir: Math.abs(d) > 6 ? sgn(d) : 0, jump: Math.abs(d) < 120 + Math.min(120, Math.abs(p.vx) * .25) };
}
function aiThink(p, dt) {
  const s = { left: 0, right: 0, up: 0, jump: 0, down: 0, attack: 0, block: 0, aim: false, ax: 0, ay: 0 }; p.aiIn = s;
  if (!p.alive || G.state === 'countdown' && !G.attract) { if (G.state === 'countdown') { } return; }
  if (p.dummy) return;   // sandbox dummies just stand there
  if (p.titan) { titanAI(p, dt); return; }
  const A = p.ai, lvl = G.attract ? 1 : clamp(SET.cpu | 0, 0, 3), m = G.map, L = AI_LV[lvl];
  A.jumpCd -= dt; A.react -= dt; A.t += dt; A.strafeT = (A.strafeT || 0) - dt;
  const reactTime = L.react, acc = L.err;
  // target
  let tgt = null, td = 1e9; const BB = G.boss; if (G.mode === 'boss' && BB && BB.alive) { tgt = { x: BB.x, y: BB.y + 42, vx: BB.vx, weapon: 1, swingT: 0, punchT: 0 }; td = Math.hypot(BB.x - p.x, BB.y - p.y); }
  else for (const q of G.players) { if (q === p || !q.alive) continue; const d = Math.hypot(q.x - p.x, q.y - p.y) * (q.weapon ? .9 : 1) * (q.cpu ? 1 : L.focus) * (q === A.tgt ? .8 : 1); if (d < td) { td = d; tgt = q; } }
  A.tgt = tgt;
  let goal = tgt ? { x: tgt.x, y: tgt.y } : { x: m.W / 2, y: m.H / 2 }, goingItem = false;
  if (!p.weapon || (p.ammo <= 0 && p.weapon.kind !== 'melee')) {
    let bi = null, bd = tgt && !tgt.weapon ? 500 : 1100;
    for (const it of G.items) { if (it.kind === 'gun' && (it.ammo <= 0 && it.def.kind !== 'melee' || it.thrown)) continue; const d = Math.hypot(it.x - p.x, (it.y - p.y) * 1.6); if (d < bd && it.y < m.killY - 100) { bd = d; bi = it; } }
    if (bi) { goal = { x: bi.x, y: bi.y }; goingItem = true; }
  }
  { const core = G.items.find(i => i.kind === 'core' && i.y > 0); if (core && Math.hypot(core.x - p.x, core.y - p.y) < 1400) { goal = { x: core.x, y: core.y }; goingItem = true; } 
  }
  if (G.mode === 'tag' && G.tag && !G.attract) { const r = tagAI(p, A, dt); tgt = r.tgt; goal = r.goal; goingItem = r.flee; }
  const w = p.weapon;
  let want = 0;
  if (!goingItem && tgt && w && p.ammo > 0 && w.kind !== 'melee') want = w.cat === 'sniper' ? 520 : w.cat === 'shotgun' ? 170 : w.kind === 'flame' ? 160 : w.cat === 'explosive' ? 360 : w.kind === 'beam' ? 400 : 300;
  const dx = goal.x - p.x, adx = Math.abs(dx);
  let dir = 0;
  if (goingItem) dir = adx > 8 ? sgn(dx) : 0;
  else if (tgt) { if (adx > want + 50) dir = sgn(dx); else if (want > 0 && adx < want - 120) dir = -sgn(dx); else if (A.strafeT > 0) dir = A.strafe; if (A.strafeT <= -1.5 && Math.random() < .02) { A.strafeT = rand(.3, .8); A.strafe = Math.random() < .5 ? -1 : 1; } }
  // ledge safety
  if (dir && p.grounded) {
    const ahead = groundBelow(p.x + dir * 46, p.y - 2, 380);
    if (!ahead || dangerAt(p.x + dir * 46, ahead.y)) {
      const far = [120, 200, 300].map(d => groundBelow(p.x + dir * d, p.y - 120, 300)).find(g => g && !dangerAt(p.x + dir * 200, g.y));
      if (far && (goal.y < p.y + 200 || goingItem) && A.jumpCd <= 0) { s.jump = 1; A.jumpCd = .5; }
      else if (!far) dir = 0;
    }
  }
  // climbing: when the goal is above, pick a platform (or crate) one jump up that leads toward it and go up there
  if (!p.ledge && !(p.wallT > 0 && !p.grounded)) { const st = aiStep(p, A, goal, dt); if (st) { dir = st.dir; if (st.jump && p.grounded && A.jumpCd <= 0) { s.jump = 1; A.jumpCd = .4; A.climbHold = .35; } } }
  if (A.climbHold > 0) { A.climbHold -= dt; if (!p.grounded && p.vy < 0) s.jump = 1; }
  // stuck detection / walls
  if (dir && p.grounded && Math.abs(p.vx) < 30 && A.jumpCd <= 0) { s.jump = 1; A.jumpCd = .45; }
  if (p.wallT > 0 && !p.grounded && (goal.y < p.y - 20 || (sgn(goal.x - p.x) === p.wallDir && Math.abs(goal.x - p.x) > 40))) { s.jump = (A.t % .26) < .13 ? 1 : 0; dir = p.wallDir; A.wallClimb = .2; }   // hop up the wall
  if (p.ledge) { if (goal.y < p.y + 40 || Math.random() < .02) { s.up = 1; s.jump = 1; } else s.down = 1; }
  // vertical pursuit
  if (p.grounded && goal.y < p.y - 70 && adx < 300 && A.jumpCd <= 0) { s.jump = 1; A.jumpCd = .55; }
  if (p.grounded && goal.y > p.y + 60 && adx < 120 && p.ground && p.ground.oneway) { s.down = 1; if (!A.dropped) { A.dropped = true; } } else A.dropped = false;
  if (!p.grounded && p.vy < 0 && goal.y < p.y && !(A.wallClimb > 0)) s.jump = 1;
  A.wallClimb = (A.wallClimb || 0) - dt;
  // recovery
  if (!p.grounded && !groundBelow(p.x, p.y, 900)) {
    let best = null, bd = 1e9; for (const pl of m.plats) { if (!pl.alive) continue; const cx = clamp(p.x, pl.x + 20, pl.x + pl.w - 20), d = Math.abs(cx - p.x) + Math.max(0, p.y - pl.y) * .5; if (pl.y > p.y - 300 && d < bd) { bd = d; best = cx; } }
    if (best !== null) dir = sgn(best - p.x) || dir; s.jump = 1;
  }
  // hazard avoidance
  if (dangerAt(p.x, p.y)) { s.jump = 1; if (!dir) dir = p.x < m.W / 2 ? 1 : -1; }
  if (m.lava && m.lava.rising && p.y > m.lava.y - 120 && p.grounded) { s.jump = 1; }
  if (dir > 0) s.right = 1; else if (dir < 0) s.left = 1;
  // combat
  if (tgt) {
    const tx = tgt.x + tgt.vx * .08 * L.lead, ty = tgt.y - 42, mx = p.x, my = p.y - 52;
    let ang = Math.atan2(ty - my, tx - mx);
    if (w && (w.proj === 'grenade' || w.kind === 'throw')) ang -= clamp(adx / 2200, 0, .5) * (Math.cos(ang) > 0 ? 1 : -1);
    // a wrong-ish aim point that changes every so often, plus sway, plus a limited turn speed
    A.errT = (A.errT || 0) - dt; if (A.errT <= 0) { A.errT = rand(.35, .8); A.errTo = (Math.random() + Math.random() - 1) * acc * 1.6; }
    A.aimErr = A.aimErr === undefined ? A.errTo : lerp(A.aimErr, A.errTo, Math.min(1, dt * 6));
    const aimWant = ang + A.aimErr + (Math.sin(A.t * 2.3 + p.idx * 1.7) + Math.sin(A.t * 5.1 + p.idx) * .4) * L.sway;
    A.aimAng = A.aimAng === undefined ? aimWant : A.aimAng + clamp(angDiff(A.aimAng, aimWant), -L.turn * dt, L.turn * dt);
    const fa = A.aimAng;
    const dist = Math.hypot(tx - mx, ty - my), los = !rayWalls(mx, my, tx, ty, true);
    if (!goingItem || adx < 250) { s.aim = true; s.ax = Math.cos(fa); s.ay = Math.sin(fa); }
    if (s.aim && Math.abs(s.ax) > .15 && !dir) { }
    let fire = false;
    if (!w || (w.kind === 'melee')) { const reach = w ? w.reach : 46; if (Math.abs(tgt.x - p.x) < reach && Math.abs(tgt.y - p.y) < 60) fire = true; if (!w) s.aim = false; if (!w || w.kind === 'melee') { s.aim = false; if (dir === 0 && tgt) { if (tgt.x > p.x) s.right = p.face < 0 ? 1 : 0; else s.left = p.face > 0 ? 1 : 0; } } }
    else if (p.ammo <= 0) fire = dist < 600 && los;
    else if (los && dist < (w.kind === 'flame' ? 330 : w.kind === 'tesla' ? w.range : 1500)) fire = true;
    A.burstT = (A.burstT || 0) - dt;
    if (L.rest > 0 && A.burstT <= -L.rest * rand(.7, 1.3)) A.burstT = rand(.7, 1.3);
    if (L.rest > 0 && A.burstT <= 0 && w && w.kind !== 'melee') fire = false;
    if (fire) { if (A.react <= 0) { if (w && (w.auto || w.kind === 'beam' || w.kind === 'flame' || w.spin)) s.attack = 1; else s.attack = (A.t % L.tap) < .06 ? 1 : 0; } }
    else A.react = reactTime * rand(.7, 1.4);
    if (!w) {   // unarmed variety: uppercuts, dive kicks, sweeps, charged haymakers
      const dy = tgt.y - p.y;
      if (A.hay > 0) { A.hay -= dt; s.attack = A.hay > .06 ? 1 : 0; }
      else if (fire && A.react <= 0 && p.cool <= 0 && !p.mv) {
        const r = Math.random();
        if (dy < -45) s.up = 1;
        else if (!p.grounded && dy > 30) s.down = 1;
        else if (p.grounded && r < .16) s.down = 1;
        else if (r > 1 - L.hay) { A.hay = .85; s.attack = 1; }
      }
      if (!fire && !(A.hay > 0) && !p.grounded && Math.abs(tgt.x - p.x) < 260 && Math.abs(dy) < 80 && Math.abs(p.vx) > 320 && sgn(p.vx) === sgn(tgt.x - p.x) && Math.random() < .08) s.attack = 1;   // flying kick
    }
    // blocking
    {
      let threat = false;
      for (const q of G.projs) { if (q.owner === p) continue; const ddx = p.x - q.x, ddy = p.y - 40 - q.y, d = Math.hypot(ddx, ddy); if (d < 220 && (ddx * q.vx + ddy * q.vy) > 0) threat = true; }
      if (tgt.swingT > 0 && Math.abs(tgt.x - p.x) < 110) threat = true;
      if (tgt.punchT > 0 && Math.abs(tgt.x - p.x) < 60) threat = true;
      if (threat && !(A.blockCd > 0) && p.guard > .3 && (A.blockCd = .35, Math.random() < L.block * 2.5)) { s.block = 1; s.attack = 0; if (tgt.x > p.x) { s.right = 1; s.left = 0; } else { s.left = 1; s.right = 0; } A.blockT = .25; }
      A.blockCd = (A.blockCd || 0) - dt;
      if (A.blockT > 0) { A.blockT -= dt; s.block = 1; s.attack = 0; }
    }
  }
  if (s.down && p.grounded && p.weapon) s.attack = 0;
}

// ================================================================
//  BOSS: THE WARDEN (co-op mode)
// ================================================================
const BOSS_PHASES = [['VOLLEY', '#ff3d6a'], ['SWEEP', '#ffb020'], ['BARRAGE', '#3ad0ff'], ['HUNT', '#b56bff']];
function makeBoss(level) {
  const np = G.players.length, hp = (700 + 420 * np) * Math.pow(1.3, level - 1);
  return { isBoss: true, alive: true, x: G.map.W / 2, y: -250, vx: 0, vy: 0, r: 50, hp, maxhp: hp, level, phase: -1, phaseT: 1.2, atkT: 0, name: 'THE WARDEN', color: '#ff3d6a',
    stats: { kills: 0, deaths: 0, dmg: 0, shots: 0, wins: 0 }, hitT: 0, rot: 0, beams: [], dash: null, contact: new Map(), speedMul: 1 + .14 * (level - 1), tgt: null, dying: 0, gone: false, core: '#ff3d6a', idx: 9 };
}
function hurtBoss(dmg, src) {
  const b = G.boss; if (!b || !b.alive || G.state === 'countdown' || !(dmg > 0)) return;
  b.hp -= dmg; b.hitT = .08; if (src && src.stats && src !== b) src.stats.dmg += dmg;
  if (b.hp <= 0) {
    b.hp = 0; b.alive = false; b.dying = 1.5; b.vy = -150; b.beams = []; b.dash = null;
    if (src && src.stats) src.stats.kills++;
    slowmo(.2, 1.3); G.killcam = { x: b.x, y: b.y + 60, t: 1.3 }; G.letter = 1;
    impactFrame(b.x, b.y, b.core, 'boss');
    G.quip = { text: 'WARDEN DOWN!', col: '#ffd23a', t: 0, life: 1.6, rot: -.04 }; Snd.die();
  }
}
function bossShot(x, y, a, spd) { const p = spawnProj(G.boss, x, y, a, Object.assign({}, BOSS_ORB, { speed: spd })); p.col = G.boss.core; return p; }
function projHitBoss(b, B) {
  const w = b.w;
  if (w.explode) { projEnd(b, b.x, b.y); return; }
  if (b.type === 'hole') { activateHole(b); return; }
  if (b.type === 'nade' || b.type === 'mine') { b.vx *= -.4; b.vy = -Math.abs(b.vy) * .4; return; }
  B.hit(b.type === 'ice' ? b.dmg * 2 : b.dmg, b.owner, b.vx * .5, b.vy * .5);
  if (b.type === 'flame') { b.dead = true; return; }
  sparks(b.x, b.y, Math.atan2(b.y - B.y, b.x - B.x), .8, 5, 150, 500, '#ffd0dc', .25);
  if (b.type === 'ball' && b.bounces > 0) { const nx = (b.x - B.x) / B.r, ny = (b.y - B.y) / B.r, d = b.vx * nx + b.vy * ny; b.vx -= 2 * d * nx; b.vy -= 2 * d * ny; b.bounces--; b.x = B.x + nx * (B.r + 10); b.y = B.y + ny * (B.r + 10); return; }
  if (b.pierce > 0) { b.pierce--; b.x += b.vx * .03; b.y += b.vy * .03; return; }
  b.dead = true;
}
function updateBoss(dt) {
  const b = G.boss; if (!b || b.gone) return; const m = G.map;
  b.rot += dt * (b.phase === 1 ? 2.5 : 1); b.hitT -= dt;
  if (!b.alive) {
    b.dying -= dt; b.boomT = (b.boomT || 0) - dt; b.vy += 500 * dt; b.y += b.vy * dt; b.rot += dt * 6;
    if (b.boomT <= 0) { b.boomT = .14; explodeFx(b.x + rand(-60, 60), b.y + rand(-60, 60), rand(60, 110)); }
    if (b.dying <= 0) { explodeFx(b.x, b.y, 240); G.flash = .7; G.flashCol = '#ffffff'; b.gone = true; for (let i = 0; i < 40; i++) debris(b.x, b.y, 1, pick(['#2a2d38', '#4a4f5c', b.core]), 12, 900); }
    return;
  }
  if (G.state === 'countdown') { b.y = lerp(b.y, 260, dt * 2.5); b.x = lerp(b.x, m.W / 2, dt * 2); return; }
  const ps = G.players.filter(p => p.alive); if (!ps.length) { b.beams = []; return; }
  const enr = b.hp / b.maxhp < .5 ? 1.3 : 1, sp = b.speedMul * enr;
  b.phaseT -= dt;
  if (b.phaseT <= 0) {
    b.phase = (b.phase + 1) % 4; b.phaseT = [7, 7.5, 7, 6.5][b.phase]; b.atkT = .9; b.beams = []; b.dash = null; b.core = BOSS_PHASES[b.phase][1];
    G.bossBanner = { text: 'PHASE ' + (b.phase + 1) + ' · ' + BOSS_PHASES[b.phase][0], t: 0 }; Snd.go(); ring(b.x, b.y, 140, b.core, .5, 8);
  }
  if (!b.tgt || !b.tgt.alive) b.tgt = pick(ps);
  const tgt = b.tgt;
  if (!b.dash || b.dash.warn > 0) {
    const tx = b.phase === 1 || b.phase === 2 ? m.W / 2 : tgt.x, ty = 250 + Math.sin(G.t * 1.3) * 50;
    b.vx += ((tx - b.x) * 2.2 - b.vx * 1.9) * dt; b.vy += ((ty - b.y) * 2.2 - b.vy * 1.9) * dt;
  }
  b.x += b.vx * dt; b.y += b.vy * dt;
  b.atkT -= dt * sp;
  if (b.phase === 0 && b.atkT <= 0) {
    b.atkT = .8; b.tgt = pick(ps); const a = Math.atan2(b.tgt.y - 40 - b.y, b.tgt.x - b.x), n = enr > 1 ? 7 : 5;
    for (let i = 0; i < n; i++) { const aa = a + (i - (n - 1) / 2) * .14; bossShot(b.x + Math.cos(aa) * 54, b.y + Math.sin(aa) * 54, aa, 500 * b.speedMul); }
    Snd.shot(.9); light(b.x, b.y, 220, b.core, .15, .8);
  }
  if (b.phase === 1) {
    if (!b.beams.length && b.atkT <= 0) { const n = enr > 1 ? 3 : 2, base = rand(0, TAU), dir = Math.random() < .5 ? -1 : 1; for (let i = 0; i < n; i++) b.beams.push({ a: base + i * TAU / n, warn: 1, life: 2.4, spin: dir * .6 * sp }); }
    let live = false;
    for (const be of b.beams) {
      if (be.warn > 0) { be.warn -= dt; be.a += be.spin * dt * .3; } else { be.life -= dt; be.a += be.spin * dt; }
      if (be.life > 0) live = true;
      const x2 = b.x + Math.cos(be.a) * 3200, y2 = b.y + Math.sin(be.a) * 3200, wh = rayWalls(b.x, b.y, x2, y2, true), t = wh ? wh.t : 1;
      be.ex = b.x + (x2 - b.x) * t; be.ey = b.y + (y2 - b.y) * t;
      if (be.warn <= 0 && be.life > 0) {
        for (const p of ps) if (segRect(b.x, b.y, be.ex, be.ey, p.x - p.w / 2, p.y - p.h, p.w, p.h)) p.hurt(300 * dt, Math.cos(be.a + Math.PI / 2) * 900 * dt, -300 * dt, b, 'Warden Beam', { bullet: true, fx: b.x });
        if (Math.random() < .5) sparks(be.ex, be.ey, be.a + Math.PI, 1, 1, 100, 500, b.core, .3); light(be.ex, be.ey, 90, b.core, .04, .9);
      }
    }
    if (b.beams.length && !live) { b.beams = []; b.atkT = 1.1; }
  }
  if (b.phase === 2 && b.atkT <= 0) {
    b.atkT = 2; const dir = Math.random() < .5 ? 1 : -1, x0 = dir > 0 ? -30 : m.W + 30, gap = rand(470, 860);
    for (let y = 90; y < 960; y += 42) { if (Math.abs(y - gap) < 100) continue; bossShot(x0, y, dir > 0 ? 0 : Math.PI, 360 * b.speedMul); }
    Snd.whoosh(); G.bossBanner = G.bossBanner || null;
  }
  if (b.phase === 3) {
    if (!b.dash && b.atkT <= 0) { b.tgt = pick(ps); b.dash = { warn: .65, tx: b.tgt.x, ty: b.tgt.y - 40, go: 0 }; }
    if (b.dash) {
      if (b.dash.warn > 0) {
        b.dash.warn -= dt; b.dash.tx = lerp(b.dash.tx, b.tgt.x, dt * 4); b.dash.ty = lerp(b.dash.ty, b.tgt.y - 40, dt * 4);
        if (b.dash.warn <= 0) { const a = Math.atan2(b.dash.ty - b.y, b.dash.tx - b.x); b.vx = Math.cos(a) * 1500 * sp; b.vy = Math.sin(a) * 1500 * sp; b.dash.go = .55; Snd.whoosh(); }
      } else {
        b.dash.go -= dt; part(b.x + rand(-20, 20), b.y + rand(-20, 20), 0, 0, .35, rand(14, 24), b.core, 'fire', { add: true, grow: -30 });
        if (b.dash.go <= 0) { b.dash = null; b.atkT = .55; }
      }
    }
  }
  const nx = clamp(b.x, 70, m.W - 70), ny = clamp(b.y, 70, m.H - 300);
  if ((nx !== b.x || ny !== b.y) && b.dash && b.dash.go > 0) { b.dash = null; b.atkT = .6; addShake(10); Snd.crush(); dust(b.x, b.y + 40, 14); sparks(b.x, b.y + b.r, -Math.PI / 2, 1.2, 20, 200, 800, '#ffd27a'); }
  if (nx !== b.x) b.vx *= -.3; if (ny !== b.y) b.vy *= -.3; b.x = nx; b.y = ny;
  for (const p of ps) {
    const d = Math.hypot(p.x - b.x, p.y - 40 - b.y);
    if (d < b.r + 20 && G.t > (b.contact.get(p) || 0)) { b.contact.set(p, G.t + .6); const a = Math.atan2(p.y - 40 - b.y, p.x - b.x); p.hurt(b.dash && b.dash.go > 0 ? 42 : 18, Math.cos(a) * 950, Math.sin(a) * 600 - 450, b, 'Warden', { fx: b.x }); }
  }
}
