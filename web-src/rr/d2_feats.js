
// ================================================================
//  SHARED HIT TARGETS (boss, tick bomb, hanging lasers)
// ================================================================
function buildTargets() {
  const T = G.tgts = [];
  const b = G.boss; if (b && !b.gone) T.push({ tg: 1, o: b, x: b.x, y: b.y, r: b.r, alive: () => b.alive, hit: (d, s) => hurtBoss(d, s) });
  for (const k of G.bombs) if (!k.dead) T.push({ tg: 1, o: k, x: k.x, y: k.y, r: k.r + 6, alive: () => !k.dead, hit: (d, s, vx, vy) => bombHit(k, d, vx || 0, vy || 0) });
  if (G.map) for (const h of G.map.hangers) if (h.alive) T.push({ tg: 1, o: h, x: h.ex, y: h.ey, r: 24, alive: () => h.alive, hit: (d, s, vx, vy) => hangerHit(h, d, vx || 0, vy || 0) });
}

// ================================================================
//  TICK BOMB  (bouncing countdown ball — keep it away from you)
// ================================================================
function spawnBomb(x, y, n = 20) {
  G.bombs.push({ x, y, vx: rand(-220, 220), vy: 0, n, tt: 1, r: 17, dead: false, flash: .4, spin: 0 });
  Snd.tick(); ring(x, y, 70, '#ff5a3a', .45, 6);
  G.bossBanner = { text: 'TICK BOMB INCOMING — KEEP IT AWAY!', t: 0 };
}
function bombHit(k, d, vx, vy) {
  const sp = Math.hypot(vx, vy) || 1, f = clamp(320 + d * 16, 340, 1200);
  k.vx += vx / sp * f; k.vy += vy / sp * f - 140; k.flash = Math.max(k.flash, .12);
  sparks(k.x, k.y, Math.atan2(vy, vx), 1, 6, 150, 500, '#ffd0a0', .25); Snd.clang();
}
function bombSolid(x, y, r) { return solidAt(x - r * .7, y, false) || solidAt(x + r * .7, y, false) || solidAt(x, y - r * .7, false) || solidAt(x, y + r * .7, false); }
function bombBlow(k) {
  k.dead = true;
  explode(k.x, k.y, 330, 230, null, 'Tick Bomb');
  for (let i = 0; i < 4; i++) explodeFx(k.x + rand(-140, 140), k.y + rand(-120, 60), rand(90, 160));
  G.flash = Math.max(G.flash || 0, .55); G.flashCol = '#ffe0b0'; addShake(22); hitStop(.1);
  for (const pl of G.map.plats) if (pl.alive && pl.hp > 0 && Math.hypot(pl.x + pl.w / 2 - k.x, pl.y + pl.h / 2 - k.y) < 300) hitObj(pl, false, 999, 0, 0, 0, 0, null);
}
function updateBombs(dt) {
  const m = G.map;
  for (const k of G.bombs) {
    if (k.dead) continue;
    if (G.state === 'play' || G.state === 'roundEnd') {
      k.tt -= dt;
      if (k.tt <= 0) { k.tt = k.n <= 6 ? .8 : 1; k.n--; k.flash = .35; Snd.tick(); light(k.x, k.y, 160, '#ff3a2a', .2, .8); if (k.n <= 0) { bombBlow(k); continue; } }
    }
    let best = null, bd = 1e9;
    for (const p of G.players) if (p.alive) { const d = Math.hypot(p.x - k.x, p.y - 45 - k.y); if (d < bd) { bd = d; best = p; } }
    if (best && bd > 30 && G.state !== 'countdown') { const a = Math.atan2(best.y - 50 - k.y, best.x - k.x), urg = k.n <= 6 ? 1.7 : 1; k.vx += Math.cos(a) * 430 * urg * dt; k.vy += Math.sin(a) * 260 * urg * dt; }
    k.vy += GRAV * m.grav * .42 * dt;
    const sp = Math.hypot(k.vx, k.vy); if (sp > 980) { k.vx *= 980 / sp; k.vy *= 980 / sp; }
    k.x += k.vx * dt; if (bombSolid(k.x, k.y, k.r)) { k.x -= k.vx * dt; k.vx *= -.82; }
    k.y += k.vy * dt;
    if (bombSolid(k.x, k.y, k.r)) { k.y -= k.vy * dt; if (k.vy > 0 && k.vy < 160) k.vy = -300; else k.vy *= -.82; if (Math.abs(k.vy) > 220) Snd.tick(); }
    k.spin += k.vx * dt * .04;
    for (const p of G.players) {
      if (!p.alive || !(Math.abs(p.x - k.x) < k.r + 14 && k.y > p.y - p.h - k.r && k.y < p.y + k.r)) continue;
      const a = Math.atan2(k.y - (p.y - 45), k.x - p.x); k.vx = Math.cos(a) * 560; k.vy = Math.sin(a) * 560 - 160; p.vx -= Math.cos(a) * 140;
      k.x = p.x + Math.cos(a) * (k.r + 20); k.y = clamp(k.y, p.y - p.h - k.r - 2, p.y + k.r);
    }
    if (k.y > m.killY || k.x < -200 || k.x > m.W + 200) { k.x = m.W / 2; k.y = 120; k.vx = 0; k.vy = 0; ring(k.x, k.y, 60, '#ff5a3a', .4, 5); }
    k.flash -= dt;
  }
  G.bombs = G.bombs.filter(k => !k.dead);
}

// ================================================================
//  HANGING LASER  (pendulum emitter — shoot it to swing the beam)
// ================================================================
function hangerHit(h, d, vx, vy) {
  if (!h.alive) return;
  if (h.attached) { const tx = Math.cos(h.th), ty = -Math.sin(h.th); h.w += clamp((vx * tx + vy * ty) / 900, -1.6, 1.6) + rand(-.05, .05); }
  else { h.vx += vx * .3; h.vy += vy * .3 - 60; h.vr += rand(-2, 2) + vx * .002; }
  h.hp -= d; h.flash = .1; sparks(h.ex, h.ey, Math.atan2(-vy, -vx), 1, 5, 150, 500, '#ffe0c0', .25); Snd.clang();
  if (h.hp <= 0 && h.attached) {
    h.attached = false; const tv = h.w * h.len; h.vx = Math.cos(h.th) * tv; h.vy = -Math.sin(h.th) * tv - 100; h.vr = h.w * 1.5 + rand(-1, 1); h.off = 7;
    debris(h.x, h.y, 10, '#555b66', 6, 300); Snd.crush(); addShake(8); popText(h.ex, h.ey - 40, 'IT\'S LOOSE!', '#ff8a5a', 18);
  }
}
// ---------- wrecking balls ----------
function ballPos(b, t) { const th = b.amp * Math.sin((t / b.period + (b.phase || 0)) * TAU); return { th, x: b.x + Math.sin(th) * b.len, y: b.y + Math.cos(th) * b.len }; }
function updateBalls(dt) {
  const m = G.map; if (!dt) return;
  for (const b of m.balls) {
    const P = ballPos(b, m.t); b.vx = (P.x - b.bx) / dt; b.vy = (P.y - b.by) / dt; b.bx = P.x; b.by = P.y; b.th = P.th; b.rot += b.vx * dt / b.r;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 900 && Math.random() < .15 && SET.fx) part(b.bx + rand(-20, 20), b.by + rand(-20, 20), -b.vx * .1, -b.vy * .1, .3, 2, '#ffc890', 'dot', { add: true });
    for (const p of G.players) {
      if (!p.alive) continue;
      const cx = clamp(b.bx, p.x - p.w / 2, p.x + p.w / 2), cy = clamp(b.by, p.y - p.h, p.y);
      if (Math.hypot(cx - b.bx, cy - b.by) > b.r + 6 || (b.cd.get(p) || 0) > m.t) continue;
      b.cd.set(p, m.t + .7); const dir = sgn(b.vx) || sgn(p.x - b.bx) || 1;
      if (hzSafe(p)) { p.vx = sgn(p.x - b.bx) * 420; p.vy = -300; continue; }
      p.spawnInv = 0;
      p.hurt(sp > 350 ? 65 : 25, dir * Math.max(800, sp * 1.5), -450 - sp * .25, null, 'Wrecking Ball');
      sparks(cx, cy, Math.atan2(-.4, dir), .9, 16, 300, 1100, '#ffffff'); ring(cx, cy, 60, '#ffffff', .25, 6); Snd.crush(); Snd.boom(.4); addShake(12);
    }
    for (const pr of G.props) if (pr.alive && Math.hypot(pr.x - b.bx, pr.y - pr.h / 2 - b.by) < b.r + pr.w / 2) { if (sp > 300) breakProp(pr, null); else { pr.vx += sgn(pr.x - b.bx) * 200; } }
    for (const r of G.rags) for (const q of r.pts) { const dx = q.x - b.bx, dy = q.y - b.by, d = Math.hypot(dx, dy); if (d < b.r + 4 && d > .01) { const k = (b.r + 4 - d) / d; q.x += dx * k; q.y += dy * k; q.px = q.x - b.vx * dt * 1.3; q.py = q.y - b.vy * dt * 1.3 + 1; } }
  }
}
// chain-hung swinging platforms: pendulum pushed by whoever stands / runs on it
function updateSwing(s, dt) {
  const W = s.swing, m = G.map;
  W.w += -GRAV * m.grav / W.len * Math.sin(W.th) * dt * .5;
  for (const p of G.players) if (p.alive && p.ground === s) W.w += (p.vx * .0022 + Math.sin(W.th) * .2) * dt * 4 / W.len * 100;
  W.w *= 1 - .35 * dt; W.th = clamp(W.th + W.w * dt, -1, 1);
  const nx = W.ax + Math.sin(W.th) * W.len - s.w / 2, ny = W.ay + Math.cos(W.th) * W.len;
  s.dx = nx - s.x; s.dy = ny - s.y; s.x = nx; s.y = ny;
}
function updateHangers(dt) {
  const m = G.map, alive = G.players.filter(p => p.alive);
  for (const h of m.hangers) {
    if (!h.alive) continue;
    h.flash = (h.flash || 0) - dt;
    if (h.attached) {
      h.w += -9.8 * 100 / h.len * Math.sin(h.th) * dt * .9; h.w *= 1 - .16 * dt; h.th += h.w * dt;
      h.ex = h.x + Math.sin(h.th) * h.len; h.ey = h.y + Math.cos(h.th) * h.len; h.ang = Math.atan2(h.ey - h.y, h.ex - h.x);
    } else {
      h.vy += GRAV * m.grav * dt; h.ang += h.vr * dt;
      h.ex += h.vx * dt; if (solidAt(h.ex, h.ey, false)) { h.ex -= h.vx * dt; h.vx *= -.5; }
      h.ey += h.vy * dt; if (h.vy < 0 && solidAt(h.ex, h.ey - 16, false)) { h.ey -= h.vy * dt; h.vy = 0; }
      const s = solidAt(h.ex, h.ey + 16, true);
      if (s && h.vy > 0) { h.ey = s.y - 16; if (h.vy > 300) { Snd.crush(); dust(h.ex, s.y, 8); } h.vy *= -.2; h.vx *= .5; h.vr *= .6; }
      h.vr *= 1 - .4 * dt; h.off -= dt; if (h.ey > m.killY) { h.alive = false; continue; }
    }
    h.warm = Math.max(0, h.warm - dt);
    h.on = h.warm <= 0 && (h.attached || h.off > 0) && G.state !== 'countdown';
    const x2 = h.ex + Math.cos(h.ang) * 3400, y2 = h.ey + Math.sin(h.ang) * 3400, wh = rayWalls(h.ex + Math.cos(h.ang) * 20, h.ey + Math.sin(h.ang) * 20, x2, y2, true), t = wh ? wh.t : 1;
    h.bx = h.ex + 20 * Math.cos(h.ang) + (x2 - h.ex) * t; h.by = h.ey + 20 * Math.sin(h.ang) + (y2 - h.ey) * t;
    if (!h.on) continue;
    for (const p of alive) if (segRect(h.ex, h.ey, h.bx, h.by, p.x - p.w / 2, p.y - p.h, p.w, p.h)) { if (hzSafe(p)) continue; p.spawnInv = 0; p.burn = 2; p.hurt(999, Math.cos(h.ang + Math.PI / 2) * 500, -500, null, 'Hanging Laser'); }
    if (wh && wh.prop) breakProp(wh.obj, null);
    for (const r of G.rags) for (const q of r.pts) if (ptSegDist(q.x, q.y, h.ex, h.ey, h.bx, h.by) < 6) { q.py += 1.5; q.px += rand(-2, 2); }
    if (Math.random() < .7) sparks(h.bx, h.by, h.ang + Math.PI, 1.2, 1, 100, 600, '#ff9a5a', .3);
    light(h.bx, h.by, 90, '#ff5a2a', .04, .9);
  }
}

// ================================================================
//  TILTING DECKS & CRUMBLING BLOCKS
// ================================================================
function tiltAng(s) { return s.tilt.th * s.tilt.dir; }
function tiltSurf(s, x) {
  const T = s.tilt, a = tiltAng(s), c = Math.cos(a); if (c < .2) return null;
  const u = (x - T.px) / c, u0 = s.ox - T.px, u1 = s.ox + s.w - T.px;
  if (u < u0 || u > u1) return null;
  return T.py + u * Math.sin(a);
}
function tiltLandAll(a, prevB) {
  if (!G.map.tilting) return;
  for (const s of G.map.plats) {
    if (!s.tilt || !s.alive) continue;
    const y = tiltSurf(s, a.x); if (y === null) continue;
    if (a.vy >= -20 && a.y >= y - 2 && a.y <= y + 30 && prevB <= y + 14 + Math.abs(s.tilt.w) * 6) {
      a.y = y; if (a.vy > 0) a.vy = 0; a.grounded = true; a.ground = s; a.landV = a.landV || 0;
      const ang = tiltAng(s); a.vx += Math.sin(ang) * Math.cos(ang) * GRAV * .95 * G.map.grav * (1 / 120) * (a.isPlayer ? 1 : 1.2);
    }
  }
}
function tiltPt(s, p) {
  const y = tiltSurf(s, p.x); if (y === null) return;
  if (p.y > y && p.y < y + 22) { p.y = y; p.px = lerp(p.px, p.x, .3); }
}
function supportBroken(s) {
  const m = G.map, deck = m.plats.find(p => p.deck === s.sup && p.alive); if (!deck) return;
  const rest = m.plats.filter(p => p.sup === s.sup && p.alive && p !== s);
  if (!rest.length) { deckFall(deck); return; }
  if (deck.tilt) return;
  const r = rest[0], px = clamp(r.x + r.w / 2, deck.x, deck.x + deck.w);
  deck.tilt = { px, py: deck.y, th: 0, w: 0, dir: s.x + s.w / 2 > px ? 1 : -1, hold: 0 };
  m.tilting = true; Snd.crush(); addShake(8); popText(s.x + s.w / 2, deck.y - 30, 'CREAK...', '#ffffff', 16);
}
function deckFall(deck) {
  if (deck.tilt) { deck.rot = tiltAng(deck); const a = deck.rot, T = deck.tilt, mid = (deck.ox - T.px) + deck.w / 2; deck.x = T.px + Math.cos(a) * mid - deck.w / 2; deck.y = T.py + Math.sin(a) * mid; deck.tilt = null; }
  deck.loose = true; deck.falling = true; deck.fvy = 0; deck.vr = (deck.rot ? sgn(deck.rot) : rand(-1, 1)) * rand(.8, 1.6); deck.mat = 'ice';
  Snd.crate(); addShake(6);
}
function updateTilts(dt) {
  const m = G.map; if (!m.tilting) return;
  for (const s of m.plats) {
    if (!s.tilt || !s.alive) continue;
    const T = s.tilt, a = tiltAng(s);
    T.w += 2.9 * Math.cos(a) * dt; T.w *= 1 - .6 * dt; T.th += T.w * dt;
    const lim = s.maxTilt || .62;
    if (T.th > lim) { T.th = lim; if (T.w > .6) { addShake(5); Snd.crush(); dust(T.px + Math.cos(a) * (T.dir > 0 ? s.ox + s.w - T.px : s.ox - T.px), T.py + Math.sin(a) * s.w * .8, 10); } T.w = -T.w * .25; }
    if (T.th > .22) s.mat = 'ice';
    if (T.th > lim - .02) { T.hold += dt; if (T.hold > (s.slipAfter || 4)) deckFall(s); }
    s.dx = 0; s.dy = 0;
  }
}
function checkCrumbs() {
  const P = G.map.plats; let changed = true, guard = 0;
  while (changed && guard++ < 30) {
    changed = false;
    for (const b of P) {
      if (!b.crumb || !b.alive || b.falling) continue;
      const touch = o => o !== b && o.alive && !o.falling && !o.tilt;
      const below = P.some(o => touch(o) && Math.abs(o.y - (b.y + b.h)) < 3 && Math.min(o.x + o.w, b.x + b.w) - Math.max(o.x, b.x) > 4);
      const left = P.some(o => touch(o) && Math.abs(o.x + o.w - b.x) < 3 && Math.min(o.y + o.h, b.y + b.h) - Math.max(o.y, b.y) > 4);
      const right = P.some(o => touch(o) && Math.abs(o.x - (b.x + b.w)) < 3 && Math.min(o.y + o.h, b.y + b.h) - Math.max(o.y, b.y) > 4);
      if (!below && !(left && right)) { b.loose = true; b.falling = true; b.fvy = rand(-40, 0); b.vr = rand(-2.5, 2.5); changed = true; }
    }
  }
}

// ================================================================
//  TITAN — grab the power core, become the boss
// ================================================================
const TITAN_PHASES = [['STARFALL', '#ffd23a'], ['BLADE RING', '#ff8a3a'], ['PRISM LANCE', '#7ae8ff'], ['BLADE STORM', '#ff5ad0']];
function spawnCore() {
  const m = G.map, cands = m.plats.filter(s => s.alive && !s.move && !s.swing && !s.tilt && !s.loose && s.w >= 120 && !(m.lava && s.y > m.lava.base - 300));
  if (!cands.length) return; const s = cands.reduce((a, b) => Math.abs(b.x + b.w / 2 - m.W / 2) < Math.abs(a.x + a.w / 2 - m.W / 2) ? b : a), x = clamp(m.W / 2, s.x + 40, s.x + s.w - 40);
  const top = Math.min(-60, G.cam.y - (VH / G.cam.z) / 2 - 80);
  G.items.push(makeItem('core', x, top, null, 0, { w: 36, h: 36, chute: false }));
  G.bossBanner = { text: 'POWER CORE INBOUND — CLAIM IT!', t: 0 }; ring(x, top + 200, 90, '#ffd23a', .5, 6); Snd.zap();
}
function becomeTitan(p) {
  const others = G.players.filter(q => q.alive && q !== p).length;
  p.titan = { phase: -1, wait: 1.4, pt: 0, cool: 0, ring: 0, ringA: 0, col: '#ffffff', hits: new Map(), lance: null, label: 'AWAKENING', life: 22 };
  p.kb = (p.kb || 0) + 1;
  p.maxhp = p.hp = 160 + 80 * Math.max(1, others); p.w = 34; p.h = 96; p.limp = 0; p.weapon = null; p.vy = -320; p.burn = 0; p.frozen = 0; p.spawnInv = .6;
  G.flash = .6; G.flashCol = '#fff3c0'; Snd.go(); addShake(14); slowmo(.4, .5);
  for (let i = 0; i < 3; i++) ring(p.x, p.y - 50, 40 + i * 50, '#fff3c0', .35 + i * .12, 7 - i);
  G.titanBanner = { text: p.name.toUpperCase() + ' IS THE TITAN', col: p.color, t: 0 };
}
function titanFade(p) {
  p.titan = null; p.w = 24; p.h = 74; p.maxhp = SET.hp; p.hp = Math.min(p.hp, SET.hp); p.kb = (p.kb || 0) + 1; p.vy = -200; p.limp = .4; p.muscle = .15; p.spawnInv = .5;
  G.titanBanner = { text: 'THE TITAN POWER FADES', col: '#ffffff', t: 0 }; ring(p.x, p.y - 50, 120, '#fff3c0', .4, 6); Snd.zap();
}
function titanShot(p, a, spd = 640, dmg = 13) {
  const c = p.chestX + Math.cos(a) * 34, d = p.chestY - 10 + Math.sin(a) * 34;
  const b = spawnProj(p, c, d, a, Object.assign({}, BOSS_ORB, { speed: spd, dmg, name: 'Titan' })); b.col = p.titan.col; return b;
}
function titanBars(p) {
  const T = p.titan, out = []; if (T.wait > 0 || (T.phase !== 1 && T.phase !== 3)) return out;
  const n = T.phase === 3 ? 2 : 1, L = 165 * T.ring, cx = p.chestX, cy = p.chestY - 10;
  for (let i = 0; i < n; i++) { const a = T.ringA + i * Math.PI / 2; out.push([cx - Math.cos(a) * L, cy - Math.sin(a) * L, cx + Math.cos(a) * L, cy + Math.sin(a) * L]); }
  return out;
}
function titanBeam(x, y, a, bounces) {
  const segs = []; let cx = x, cy = y, ca = a;
  for (let i = 0; i <= bounces; i++) {
    const x2 = cx + Math.cos(ca) * 3400, y2 = cy + Math.sin(ca) * 3400, wh = rayWalls(cx, cy, x2, y2, true), t = wh ? wh.t : 1;
    const ex = cx + (x2 - cx) * t, ey = cy + (y2 - cy) * t; segs.push([cx, cy, ex, ey]);
    if (!wh) break; if (wh.prop) breakProp(wh.obj, null);
    let dx = Math.cos(ca), dy = Math.sin(ca); const d = dx * wh.nx + dy * wh.ny; dx -= 2 * d * wh.nx; dy -= 2 * d * wh.ny; ca = Math.atan2(dy, dx); cx = ex + dx * 2; cy = ey + dy * 2;
  }
  return segs;
}
function titanMove(p, dt) {
  const T = p.titan, inp = p.in, m = G.map, ctl = !(p.frozen > 0) && G.state !== 'countdown';
  const dx = ctl ? inp.right - inp.left : 0, dy = ctl ? (inp.down ? 1 : 0) - ((inp.up || inp.jump) ? 1 : 0) : 0;
  p.vx += (dx * 440 - p.vx) * Math.min(1, dt * 4); p.vy += (dy * 400 - p.vy) * Math.min(1, dt * 4) + Math.sin(G.t * 2.4) * 40 * dt;
  p.dropT = 1; moveBody(p, dt, true); p.grounded = false;
  if (p.x < 60) { p.x = 60; p.vx = Math.abs(p.vx); } if (p.x > m.W - 60) { p.x = m.W - 60; p.vx = -Math.abs(p.vx); }
  if (p.y < 170) { p.y = 170; p.vy = Math.abs(p.vy); } if (p.y > m.killY - 240) { p.y = m.killY - 240; p.vy = -Math.abs(p.vy); }
  if (dx) p.face = dx;
  let tg = null, td = 1e9; for (const q of G.players) if (q.alive && q !== p) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < td) { td = d; tg = q; } }
  const want = tg ? Math.atan2(tg.y - 45 - (p.chestY - 10), tg.x - p.chestX) : (p.face > 0 ? .3 : Math.PI - .3);
  p.aim += angDiff(p.aim, want) * Math.min(1, dt * 10); if (tg) p.face = tg.x > p.x ? 1 : -1;
  if (Math.random() < .5) part(p.x + rand(-22, 22), p.y - rand(10, 100), rand(-30, 30), rand(-90, -20), rand(.3, .7), rand(2, 4), pick([T.col, '#fff3c0', p.color]), 'dot', { add: true });
  // the power runs out after a while and the fighter goes back to normal
  if (G.state === 'play') { T.life -= dt; if (T.life <= 0) { titanFade(p); return; } }
  // phases
  if (G.state !== 'countdown') {
    if (T.wait > 0) {
      T.wait -= dt; T.label = 'RECHARGING'; T.ring = approach(T.ring, 0, dt * 2.5);
      if (T.wait <= 0) { T.phase = (T.phase + 1) % 4; T.pt = 7.5; T.col = TITAN_PHASES[T.phase][1]; T.label = TITAN_PHASES[T.phase][0]; T.cool = .5; T.lance = null; T.hits.clear(); G.titanBanner = { text: 'TITAN SHIFTS · ' + T.label, col: T.col, t: 0 }; Snd.go(); ring(p.chestX, p.chestY, 120, T.col, .4, 8); }
    } else {
      T.pt -= dt; if (T.pt <= 0 && !T.lance) { T.wait = 3; T.ring = Math.min(T.ring, 1); }
    }
  }
  T.cool -= dt;
  const firing = ctl && T.wait <= 0 && (inp.attack || p.cpu && p.aiIn && p.aiIn.attack);
  if (T.wait <= 0 && G.state !== 'countdown') {
    if (T.phase === 0 && firing && T.cool <= 0) { T.cool = .45; for (let i = -1; i <= 1; i++) titanShot(p, p.aim + i * .16, 640, 10); Snd.shot(.8); light(p.chestX, p.chestY, 160, T.col, .12, .7); }
    if (T.phase === 1 || T.phase === 3) {
      T.ring = approach(T.ring, 1, dt * 2); T.ringA += dt * (T.phase === 3 ? 3.4 : 2.7);
      if (firing && T.cool <= 0) { T.cool = T.phase === 3 ? .6 : .9; titanShot(p, p.aim, 520, 10); Snd.shot(.6); }
      for (const [x1, y1, x2, y2] of titanBars(p)) {
        for (const q of G.players) {
          if (!q.alive || q === p) continue;
          const d = Math.min(ptSegDist(q.x, q.y - 20, x1, y1, x2, y2), ptSegDist(q.x, q.y - 50, x1, y1, x2, y2), ptSegDist(q.x, q.y - 70, x1, y1, x2, y2));
          if (d < 22 && G.t > (T.hits.get(q) || 0)) { T.hits.set(q, G.t + .5); const a = Math.atan2(q.y - 45 - (p.chestY - 10), q.x - p.chestX); q.hurt(20, Math.cos(a) * 800, Math.sin(a) * 500 - 380, p, 'Blade Ring', { fx: p.x }); sparks(q.x, q.y - 45, a, 1, 14, 200, 700, T.col); Snd.saw(); }
        }
        for (const pr of G.props) if (pr.alive && ptSegDist(pr.x, pr.y - pr.h / 2, x1, y1, x2, y2) < 26) breakProp(pr, p);
      }
    }
    if (T.phase === 2) {
      if (firing && T.cool <= 0 && !T.lance) { T.lance = { warn: .9, life: 1, a: p.aim }; T.cool = 3; Snd.zap(); }
    }
  }
  if (T.lance) {
    const L = T.lance;
    if (L.warn > 0) { L.warn -= dt; L.a += angDiff(L.a, p.aim) * Math.min(1, dt * 3); }
    else { L.life -= dt; if (L.life <= 0) T.lance = null; }
    if (T.lance) {
      const nx = -Math.sin(L.a), ny = Math.cos(L.a), cx = p.chestX, cy = p.chestY - 10; L.segs = [];
      for (const o of [-24, 0, 24]) L.segs.push(...titanBeam(cx + nx * o, cy + ny * o, L.a, 1));
      if (L.warn <= 0) {
        for (const [x1, y1, x2, y2] of L.segs) {
          for (const q of G.players) if (q.alive && q !== p && segRect(x1, y1, x2, y2, q.x - q.w / 2, q.y - q.h, q.w, q.h)) q.hurt(180 * dt / 3, Math.cos(L.a) * 900 * dt, -400 * dt, p, 'Prism Lance', { bullet: true, fx: p.x });
          if (Math.random() < .3) sparks(x2, y2, Math.atan2(y1 - y2, x1 - x2), 1, 1, 100, 500, T.col, .3);
        }
        addShake(1.2);
      }
    }
  }
  p.computePose(dt);
}
function titanAI(p, dt) {
  const T = p.titan, A = p.ai; let tg = null, td = 1e9;
  for (const q of G.players) if (q.alive && q !== p) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < td) { td = d; tg = q; } }
  const s = { left: 0, right: 0, up: 0, jump: 0, down: 0, attack: 0, block: 0, aim: false, ax: 0, ay: 0 };
  if (tg) {
    A.side = A.side || (Math.random() < .5 ? -1 : 1); A.t += dt; if (A.t > 3) { A.t = 0; A.side *= -1; }
    let gx = tg.x + A.side * 240, gy = tg.y - 260;
    if (T.phase === 1 || T.phase === 3) { gx = tg.x + A.side * 60; gy = tg.y - 60; }
    if (T.wait > 0) { gx = tg.x - A.side * 380; gy = tg.y - 340; }
    if (gx < p.x - 30) s.left = 1; else if (gx > p.x + 30) s.right = 1;
    if (gy < p.y - 30) s.up = 1; else if (gy > p.y + 30) s.down = 1;
    s.attack = td < 1100 ? 1 : 0;
  }
  p.aiIn = s;
}

// ================================================================
//  MID-MATCH JOIN (gamepads)
// ================================================================
function checkJoins() {
  if (G.attract || G.mode === 'boss' || !G.players.length) return;
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < 4; i++) {
    const gp = gps && gps[i]; if (!gp) continue; const mode = 'pad' + i;
    if (G.players.some(p => p.mode === mode)) continue;
    if (!(gpBtn(gp, 0) || gpBtn(gp, 9))) continue;
    const si = SET.slots.findIndex(s => s.mode === 'off'); if (si < 0) return;
    const used = G.players.map(p => p.slot.color); let col = SET.slots[si].color; if (used.includes(col)) col = [0, 1, 2, 3, 4, 5, 6, 7].find(c => !used.includes(c)) ?? col;
    const slot = SET.slots[si]; slot.mode = mode; slot.color = col;
    const p = new Player(si, slot); p.alive = false; p.waiting = true; p.deathT = -9; G.players.push(p);
    G.bossBanner = { text: p.name.toUpperCase() + ' JOINED — IN NEXT ROUND', t: 0 }; Snd.ui();
  }
}
const WIN_LINES = ['STILL STANDING', 'NOT EVEN CLOSE', 'CALCULATED', 'TOO CLEAN', 'LAST STICK STANDING', 'UNTOUCHABLE', 'SKILL DIFFERENCE', 'ABSOLUTELY NO NOTES', 'THE FLOOR WAS LAVA', 'HOW?!', 'POETRY IN MOTION', 'BOW DOWN',
  'SIT DOWN', 'TOO EASY', 'THAT WAS RUDE', 'NOBODY TOUCH ME', 'WARMING UP', 'BUILT DIFFERENT', 'TEXTBOOK', 'FLAWLESS-ISH', 'WHO TAUGHT YOU TO FIGHT?', 'UNSTOPPABLE',
  'STICK SUPREMACY', 'BEND THE KNEE', 'PURE INSTINCT', 'DID ANYONE SEE THAT?', 'CLIP IT', 'SEND THE REPLAY', 'MAIN CHARACTER', 'NOT TODAY', 'BACK TO THE LOBBY WITH YOU',
  'THE CROWD GOES WILD', 'SPOTLESS', 'TOO FAST', 'ONE MAN ARMY', 'BULLY ENERGY', 'ALL ACCORDING TO PLAN', 'COLD BLOODED', 'TAKE NOTES', 'SCHOOLED',
  'CERTIFIED MENACE', 'SWEATING? NEVER', 'BIG BRAIN PLAYS', 'HOLD THAT L', 'STAY HUMBLE', 'EASY MONEY', 'LIGHTS OUT', 'GOOD LUCK NEXT TIME', 'RAGDOLLED', 'THE LAST ONE UP'];

// ================================================================
//  TAG MODE — one fighter is IT. Touch or hit someone to pass it on.
//  When the fuse runs out, whoever is IT blows up; everyone else scores.
// ================================================================
const TAG_TIME = 60;
function tagStart() {
  G.tag = { it: pick(G.players), t: TAG_TIME, immune: new Map(), tick: 99 };
  G.tag.it.tagFreeze = 1.2;
  G.banner = { text: G.tag.it.name.toUpperCase() + ' IS IT!', col: G.tag.it.color, size: 56, t: 0, life: 1.6, y: .3, big: true };
}
function tagPass(from, to) {
  const T = G.tag; if (!T || T.it !== from || to === from || !to.alive || G.state !== 'play') return false;
  if ((T.immune.get(to) || 0) > G.t) return false;   // no instant tag-backs
  T.it = to; T.immune.set(from, G.t + 1.6); to.tagFreeze = .7;
  const x = (from.x + to.x) / 2, y = (from.y + to.y) / 2 - 45;
  ring(x, y, 70, '#ffffff', .3, 6); sparks(x, y, -Math.PI / 2, Math.PI, 18, 200, 800, to.color);
  for (let i = 0; i < 6; i++) { const a = rand(0, TAU); part(x, y, Math.cos(a) * 20, Math.sin(a) * 20, .14, rand(20, 36), '#ffffff', 'burst', { add: true, rot: a, w: 4 }); }
  popText(to.x, to.y - 110, 'TAGGED!', to.color, 24); Snd.punch(); Snd.boom(.2); hitStop(.06); addShake(6);
  G.banner = { text: to.name.toUpperCase() + ' IS IT!', col: to.color, size: 48, t: 0, life: 1.1, y: .3, big: true };
  return true;
}
function tagRespawn(p) {
  const it = G.tag && G.tag.it, sp = G.map.def.spawns.slice().sort((a, b) => it ? Math.hypot(b[0] - it.x, b[1] - it.y) - Math.hypot(a[0] - it.x, a[1] - it.y) : 0);
  const s = safeSpawn(sp[0][0], sp[0][1], []) || sp[0]; p.spawn(s[0], s[1]); p.spawnInv = 1.2; ring(p.x, p.y - 40, 60, p.color, .4, 5);
}
function updateTag(dt) {
  const T = G.tag; if (!T || G.mode !== 'tag') return;
  for (const p of G.players) { if (p.tagFreeze > 0) p.tagFreeze -= dt; if (!p.alive && G.state === 'play' && G.t - p.deathT > 1.8) tagRespawn(p); }
  if (G.state !== 'play') return;
  T.t -= dt; const it = T.it;
  const sec = Math.ceil(T.t); if (sec !== T.tick) { T.tick = sec; if (sec <= 10 && sec > 0) Snd.tick(); }
  if (it.alive) {
    if (T.t < 10 && Math.random() < .5) sparks(it.x, it.y - 96, -Math.PI / 2, .8, 1, 100, 300, '#ffb040', .25);
    if (!(it.tagFreeze > 0)) for (const q of G.players) {
      if (q === it || !q.alive) continue;
      if (Math.abs(q.x - it.x) < (q.w + it.w) / 2 + 10 && Math.abs((q.y - q.h / 2) - (it.y - it.h / 2)) < (q.h + it.h) / 2 + 4 && tagPass(it, q)) break;
    }
  }
  if (T.t <= 0) tagBoom();
}
function tagBoom() {
  const T = G.tag, it = T.it; T.t = 0;
  if (it.alive) {
    impactFrame(it.x, it.y - 40, it.color, 'final');
    for (let i = 0; i < 40; i++) { const a = rand(0, TAU), s = rand(200, 1200); part(it.x, it.y - 40, Math.cos(a) * s, Math.sin(a) * s, rand(.4, .9), rand(3, 7), pick(['#ffd23a', '#ff6a2a', '#ffffff', it.color]), 'spark', { g: 600, dr: 2, add: true }); }
    ring(it.x, it.y - 40, 160, '#ffffff', .5, 10); Snd.boom(1); addShake(20);
    it.die(rand(-600, 600), -1100, null, 'Tag Fuse');
  }
  for (const p of G.players) if (p !== it) { p.score++; p.stats.wins++; }
  G.state = 'roundEnd'; G.endT = 3.4;
  const best = G.players.filter(p => p !== it).sort((a, b) => b.score - a.score)[0];
  G.roundWinner = best || null;
  G.winLine = { text: 'KABOOM!', sub: it.name.toUpperCase() + ' WAS IT · EVERYONE ELSE SCORES', col: it.color, t: 0 };
}
// AI goal while playing tag: IT chases the nearest fighter it can tag; everyone else runs far away
function tagAI(p, A, dt) {
  const T = G.tag, it = T.it, m = G.map;
  if (it === p) {
    let best = null, bd = 1e9;
    for (const q of G.players) { if (q === p || !q.alive || (T.immune.get(q) || 0) > G.t) continue; const d = Math.hypot(q.x - p.x, (q.y - p.y) * 1.5); if (d < bd) { bd = d; best = q; } }
    return { tgt: best, goal: best ? { x: best.x, y: best.y } : { x: m.W / 2, y: m.H / 2 }, flee: false };
  }
  A.fleeT = (A.fleeT || 0) - dt;
  if (!A.flee || A.fleeT <= 0 || Math.hypot(A.flee.x - it.x, A.flee.y - it.y) < 450 || Math.abs(A.flee.x - p.x) < 40 && Math.abs(A.flee.y - p.y) < 60) {
    let best = null, bs = -1e9;
    const pts = m.def.spawns.concat(m.plats.filter(s => s.alive && s.w >= 140 && !s.swing).map(s => [s.x + s.w / 2, s.y]));
    for (const [x, y] of pts) { const sc = Math.hypot(x - it.x, (y - it.y) * 1.2) - Math.hypot(x - p.x, y - p.y) * .35 + rand(0, 200); if (sc > bs) { bs = sc; best = { x, y }; } }
    A.flee = best; A.fleeT = rand(1.8, 3);
  }
  const close = it.alive && Math.hypot(it.x - p.x, it.y - p.y) < 85;
  return { tgt: close ? it : null, goal: A.flee, flee: !close };
}
// screen-space HUD for tag: fuse timer, IT marker and arrows to off-screen fighters
function drawTagHUD() {
  const T = G.tag; if (!T) return; const c = G.cam, it = T.it;
  const g = ctx; g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const sec = Math.max(0, T.t), low = sec < 10;
  g.textAlign = 'center'; g.font = '900 34px "Segoe UI",sans-serif';
  const pulse = low ? 1 + Math.max(0, Math.sin(G.t * 12)) * .12 : 1;
  g.save(); g.translate(VW / 2, 104); g.scale(pulse, pulse);
  g.fillStyle = 'rgba(0,0,0,.55)'; roundRect(g, -130, -32, 260, 56, 8); g.fill();
  g.fillStyle = low ? '#ff4a3a' : '#ffffff'; g.fillText(Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0'), 0, 4);
  g.font = '800 12px "Segoe UI",sans-serif'; g.fillStyle = it.color; g.fillText(it.name.toUpperCase() + ' IS IT', 0, 18);
  g.restore();
  for (const p of G.players) {
    if (!p.alive) continue;
    const sx = VW / 2 + (p.x - c.x) * c.z, sy = VH / 2 + (p.y - 45 - c.y) * c.z, on = sx > 20 && sx < VW - 20 && sy > 20 && sy < VH - 20;
    if (p === it && on) {
      const hy = VH / 2 + (p.y - 128 - c.y) * c.z - 16 + Math.sin(G.t * 6) * 4;
      g.fillStyle = '#ff3d3d'; g.beginPath(); g.moveTo(sx, hy + 14); g.lineTo(sx - 9, hy + 3); g.lineTo(sx + 9, hy + 3); g.fill();
      g.font = '900 20px "Segoe UI",sans-serif'; g.lineWidth = 4; g.strokeStyle = '#000'; g.strokeText('IT', sx, hy); g.fillStyle = '#ff3d3d'; g.fillText('IT', sx, hy);
    }
    if (!on) {
      const ex = clamp(sx, 34, VW - 34), ey = clamp(sy, 70, VH - 34), a = Math.atan2(sy - ey || .001, sx - ex || .001);
      g.save(); g.translate(ex, ey); g.rotate(a); g.fillStyle = p.color; g.strokeStyle = p === it ? '#ff3d3d' : '#000'; g.lineWidth = p === it ? 4 : 2;
      g.beginPath(); g.moveTo(22, 0); g.lineTo(-10, -14); g.lineTo(-4, 0); g.lineTo(-10, 14); g.closePath(); g.stroke(); g.fill(); g.restore();
      g.font = '800 11px "Segoe UI",sans-serif'; g.fillStyle = '#fff'; g.fillText((p === it ? 'IT · ' : '') + p.name.toUpperCase(), ex, ey + (ey > VH / 2 ? -22 : 30));
    }
  }
  g.textAlign = 'left';
}
