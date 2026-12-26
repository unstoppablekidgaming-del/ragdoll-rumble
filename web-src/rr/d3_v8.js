
// ================================================================
//  v8: hot pillars · spike spires · tumbling props · core countdown
//      fireball weapons · off-screen markers
// ================================================================
function deadlyPlat(s) { return s.alive && (s.spiky || (s.heat && s.hot === 2)); }
function updateHeat(dt) {
  const m = G.map, alive = G.players.filter(p => p.alive);
  for (const s of m.plats) {
    if (!s.alive || !(s.heat || s.spiky)) continue;
    if (s.heat) {
      const H = s.heat, ph = (((m.t / H.period) + (H.phase || 0)) % 1), prev = s.hot;
      const live = !(G.state === 'countdown' && !G.attract) && (m.ht || 0) > 2;
      s.hot = !live ? 0 : ph < .55 ? 0 : ph < .72 ? 1 : 2;
      s.heatK = s.hot === 0 ? Math.max(0, (s.heatK || 0) - dt * 1.5) : s.hot === 1 ? (ph - .55) / .17 * .6 : 1;
      if (s.hot === 2 && prev !== 2) { Snd.flame(); light(s.x + s.w / 2, s.y + s.h / 2, Math.max(s.w, s.h) * 1.2, '#ff8a2a', .3, .8); }
      if (s.hot >= 1 && Math.random() < (s.hot === 2 ? .7 : .25)) { const side = Math.random() < .5 ? s.x : s.x + s.w; part(side, rand(s.y, s.y + Math.min(s.h, 700)), rand(-30, 30), -rand(40, 160), rand(.4, .8), rand(2, 4), pick(['#ffe27a', '#ffb347', '#ff6a1a']), 'dot', { add: true }); }
    }
    if (!deadlyPlat(s)) continue;
    for (const p of alive) {
      if (hzSafe(p)) continue;
      const pad = 3;
      if (p.x + p.w / 2 + pad > s.x && p.x - p.w / 2 - pad < s.x + s.w && p.y + pad > s.y && p.y - p.h - pad < s.y + s.h) {
        const dir = sgn(p.x - (s.x + s.w / 2)) || 1; p.spawnInv = 0;
        if (s.spiky) { sparks(p.x, p.y - 40, dir > 0 ? 0 : Math.PI, 1, 20, 200, 700, '#ff4a4a', .35); paint(p.x, p.y - 40, dir, -.3, p.color, 10); p.hurt(999, dir * 900, -500, null, 'Spike Spire'); }
        else { p.burn = 3; p.hurt(999, dir * 800, -700, null, 'Hot Pillar', { burn: true }); fireBurst(p.x, p.y - 30); }
      }
    }
    if (s.heat) for (const pr of G.props) if (pr.alive && pr.kind === 'barrel' && pr.x + pr.w / 2 > s.x - 2 && pr.x - pr.w / 2 < s.x + s.w + 2 && pr.y > s.y - 2 && pr.y - pr.h < s.y + s.h) pr.fuse = pr.fuse || .3;
  }
}
function drawDeadly(g, s) {
  if (!s.alive) return;
  if (s.spiky) {
    // big steel spikes down both sides, red danger bands, a spike under the bottom: never mistaken for a wall
    const n = Math.floor(s.h / 26), sz = 20;
    g.fillStyle = '#b3141f'; for (let y = s.y + 20; y < s.y + s.h - 20; y += 60) g.fillRect(s.x, y - 9, s.w, 18);
    g.strokeStyle = '#1a1c22'; g.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const y = s.y + 13 + i * 26;
      for (const side of [-1, 1]) {
        const bx = side < 0 ? s.x : s.x + s.w;
        g.fillStyle = '#d4d8e0'; g.beginPath(); g.moveTo(bx, y - 11); g.lineTo(bx + side * sz, y); g.lineTo(bx, y + 11); g.closePath(); g.fill(); g.stroke();
        g.fillStyle = '#c41e2a'; g.beginPath(); g.moveTo(bx + side * sz * .62, y - 4); g.lineTo(bx + side * sz, y); g.lineTo(bx + side * sz * .62, y + 4); g.closePath(); g.fill();
      }
    }
    g.fillStyle = '#d4d8e0'; g.beginPath(); g.moveTo(s.x, s.y + s.h); g.lineTo(s.x + s.w / 2, s.y + s.h + 26); g.lineTo(s.x + s.w, s.y + s.h); g.closePath(); g.fill(); g.stroke();
    return;
  }
  const k = s.heatK || 0; if (k <= .01) return;
  const h = Math.min(s.h, 900), fl = s.hot === 1 ? .6 + .4 * Math.sin(G.t * 30) : 1;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.globalAlpha = k * .35 * fl; g.fillStyle = '#ff5a1a'; g.fillRect(s.x, s.y, s.w, h);
  g.globalAlpha = k * fl; g.strokeStyle = s.hot === 2 ? '#ffe680' : '#ffa040'; g.lineWidth = 6; g.strokeRect(s.x + 3, s.y + 3, s.w - 6, h - 6);
  g.globalAlpha = k * .9 * fl; g.lineWidth = 2; g.strokeStyle = '#ffffff'; g.strokeRect(s.x + 1, s.y + 1, s.w - 2, h - 2);
  for (let y = s.y + 40; y < s.y + h; y += 160) glow(g, s.x + s.w / 2, y, s.w * 1.6, '#ff7a1a', k * .5 * fl);
  g.restore();
}

// ---- tumbling props (stacks topple, boxes roll and settle) ----
function propPhysics(p, dt) {
  if (p.vr === undefined) p.vr = 0;
  const Q = Math.PI / 2;
  if (!p.grounded) { p.rot += p.vr * dt; p.vr *= Math.max(0, 1 - .4 * dt); if (Math.abs(p.vx) > 120 && Math.abs(p.vr) < 1) p.vr += p.vx * .01 * dt; return; }
  const g = p.ground; let x0, x1;
  if (g && g.w !== undefined) { if (G.props.includes(g)) { x0 = g.x - g.w / 2; x1 = g.x + g.w / 2; } else { x0 = g.x; x1 = g.x + g.w; } }
  if (x0 !== undefined && (p.x < x0 - 2 || p.x > x1 + 2)) {
    // centre of mass hangs over the edge: tip over it
    const dir = p.x > x1 ? 1 : -1; p.vx = dir * Math.max(Math.abs(p.vx), 140); p.vr = approach(p.vr, dir * 7, 40 * dt); p.rot += p.vr * dt; p.tipping = .25;
    return;
  }
  if (p.tipping > 0) { p.tipping -= dt; p.rot += p.vr * dt; }
  // roll while shoved hard on the ground
  if (Math.abs(p.vx) > 260 && p.pushT <= 0) { p.vr = approach(p.vr, p.vx / (p.w * .5), 30 * dt); p.rot += p.vr * dt; return; }
  const tgt = Math.round(p.rot / Q) * Q; p.rot = approach(p.rot, tgt, 7 * dt); p.vr *= Math.max(0, 1 - 10 * dt);
  if (Math.abs(p.landV || 0) > 500 && !p.thudT) { p.thudT = .2; dust(p.x, p.y, 5, '#cbb89a'); Snd.crate && Snd.crate(); p.vr += rand(-3, 3); }
  p.thudT = Math.max(0, (p.thudT || 0) - dt); p.landV = 0;
}

// ---- special pickup countdown ----
function startCoreCountdown() { G.coreCd = { t: 0, last: 4 }; }
function updateCoreCountdown(dt) {
  const c = G.coreCd; if (!c) return; c.t += dt;
  const n = 3 - Math.floor(c.t); if (n !== c.last && n >= 1) { c.last = n; Snd.tick(); }
  if (c.t >= 3) { G.coreCd = null; if (!G.players.some(p => p.titan)) spawnCore(); }
}
function drawCoreCountdown() {
  const c = G.coreCd; if (!c) return; const n = 3 - Math.floor(c.t), f = c.t % 1;
  ctx.save(); ctx.globalAlpha = .16 * Math.min(1, (1 - f) * 3); ctx.translate(VW / 2, VH * .5); const s = 1 + f * .25; ctx.scale(s, s);
  ctx.font = '900 ' + Math.round(VH * .55) + 'px "Segoe UI",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff'; ctx.fillText(String(n), 0, 0); ctx.restore(); ctx.textBaseline = 'alphabetic';
}

// ---- fireball projectiles ----
function fireTrail(b, dt) {
  if ((b.trailT -= dt) > 0) return; const big = b.type === 'sunball'; b.trailT = big ? .01 : .02;
  part(b.x + rand(-3, 3), b.y + rand(-3, 3), -b.vx * .1 + rand(-30, 30), -b.vy * .1 + rand(-30, 30), rand(.2, .4) * (big ? 1.6 : 1), rand(6, 11) * (big ? 2.2 : 1), pick(['#ffe27a', '#ffb347', '#ff6a1a']), 'fire', { add: true, grow: -20 });
  if (big && Math.random() < .3) part(b.x, b.y, rand(-20, 20), rand(-40, -10), rand(.8, 1.4), rand(10, 18), '#3a2a26', 'smoke', { dr: 1.5, grow: 16 });
}
function drawFireball(g, b) {
  const big = b.type === 'sunball', r = big ? 15 + Math.sin(G.t * 20) * 1.5 : 7;
  g.globalCompositeOperation = 'lighter'; glow(g, b.x, b.y, r * (big ? 5 : 4.5), '#ff8a2a', .9); glow(g, b.x, b.y, r * 2.2, '#ffe27a', 1); g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(b.x, b.y, r, 0, TAU); g.fill();
}

// ---- off-screen / out-of-view markers for every mode ----
function drawEdgeMarkers() {
  if (G.mode === 'tag' || !G.map || G.attract) return; const c = G.cam, g = ctx;
  for (const p of G.players) {
    let wx, wy;
    if (p.alive) { wx = p.x; wy = p.y - 45; }
    else { const rg = G.rags.find(r => r.pl === p); if (!rg || G.t - (p.deathT || 0) > 2.5) continue; const q = rg.pts[0]; wx = q.x; wy = q.y; }
    const sx = VW / 2 + (wx - c.x) * c.z, sy = VH / 2 + (wy - c.y) * c.z;
    if (sx > 10 && sx < VW - 10 && sy > 10 && sy < VH - 10) continue;
    const ex = clamp(sx, 34, VW - 34), ey = clamp(sy, 80, VH - 34), a = Math.atan2(sy - ey || .001, sx - ex || .001);
    g.save(); g.globalAlpha = p.alive ? 1 : .55; g.translate(ex, ey); g.rotate(a); g.fillStyle = p.color; g.strokeStyle = '#000'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(18, 0); g.lineTo(-8, -11); g.lineTo(-3, 0); g.lineTo(-8, 11); g.closePath(); g.stroke(); g.fill(); g.restore();
    g.save(); g.globalAlpha = p.alive ? 1 : .55; txt(p.name.toUpperCase(), ex, ey + (ey > VH / 2 ? -20 : 28), 11, p.color, { w: 800, lw: 3 }); g.restore();
  }
}
