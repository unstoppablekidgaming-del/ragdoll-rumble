
// ================================================================
//  TEARING FINISHERS: the pulling part of each finisher plays in slow motion,
//  the skin stretches thin and splits, then muscle and tendon strands snap one
//  by one, leaving ragged flaps and dangling strands. Heads stretch and the
//  face splits under the strain. Everything is drawn from the cutscene time,
//  so every screen online sees the same thing.
// ================================================================
// ---------- the tear itself ----------
function tearFibers(seed, w) {
  const R = mulberry(seed | 0), F = [];
  for (let i = 0; i < 11; i++) {
    const kind = i < 3 ? 'tendon' : i < 5 ? 'vein' : 'muscle';
    F.push({ o: (R() - .5) * .8 * w, o2: (R() - .5) * .7 * w, th: .38 + R() * .58, kind, wd: kind === 'muscle' ? 1.2 + R() * 1.3 : kind === 'vein' ? .9 : .7, sw: R() * 6, ln: .6 + R() * .5 });
  }
  return F;
}
const TEARF = new Map();
function tearF(seed, w) { const k = seed + ':' + w; let f = TEARF.get(k); if (!f) { f = tearFibers(seed, w); TEARF.set(k, f); if (TEARF.size > 60) TEARF.delete(TEARF.keys().next().value); } return f; }
const FCOL = { muscle: ['#a3141f', '#6e0a12'], tendon: ['#eadbd0', '#c9a9a0'], vein: ['#4a0a2a', '#2a0418'] };
function drawTear(g, ax, ay, bx, by, k, seed, col, w, t) {
  const L = Math.hypot(bx - ax, by - ay); if (L < .5 && k < .3) return;
  const a = Math.atan2(by - ay, bx - ax), R = mulberry(seed | 0), F = tearF(seed, w);
  g.save(); g.translate(ax, ay); g.rotate(a); g.lineCap = 'round'; g.lineJoin = 'round';
  const gy = (x, y) => { const c = Math.cos(-a), s = Math.sin(-a); return [x * c - y * s, x * s + y * c]; };   // a world-down vector in tube space
  const down = gy(0, 1);
  if (k < .3) {   // skin still whole: the tube necks in and goes red under the strain
    const s = k / .3, neck = .5 * s, N = 10, top = [], bot = [];
    for (let i = 0; i <= N; i++) { const x = L * i / N, b = Math.sin(Math.PI * i / N), hw = w / 2 * (1 - neck * b); top.push([x, -hw]); bot.push([x, hw]); }
    const poly = (pad) => { g.beginPath(); top.forEach((p, i) => i ? g.lineTo(p[0], p[1] - pad) : g.moveTo(p[0], p[1] - pad)); for (let i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1] + pad); g.closePath(); };
    g.fillStyle = 'rgba(8,8,16,.92)'; poly(1.1); g.fill(); g.fillStyle = col; poly(0); g.fill();
    g.fillStyle = 'rgba(130,0,18,' + (s * .45) + ')'; poly(0); g.fill();
    g.strokeStyle = 'rgba(150,10,25,' + (s * .9) + ')'; g.lineWidth = .6;
    for (let i = 0; i < 7; i++) { const x = L * (.15 + .7 * i / 6), hw = w / 2 * (1 - neck * Math.sin(Math.PI * x / Math.max(L, 1))); g.beginPath(); g.moveTo(x - 1, -hw * .7); g.lineTo(x + 1, hw * .7); g.stroke(); }
    if (s > .6) { g.strokeStyle = 'rgba(200,30,50,' + ((s - .6) * 2) + ')'; g.lineWidth = .9; g.beginPath(); g.moveTo(L * .4, -w * .18); g.lineTo(L * .5, w * .05); g.lineTo(L * .62, -w * .1); g.stroke(); }
    g.restore(); return;
  }
  const r2 = (k - .3) / .7;
  // the wet sheath of tissue still spanning the gap
  g.fillStyle = 'rgba(70,0,10,' + (.6 * (1 - r2)) + ')'; g.beginPath(); g.moveTo(0, -w * .4); g.quadraticCurveTo(L / 2, -w * .15 * (1 - r2), L, -w * .3); g.lineTo(L, w * .3); g.quadraticCurveTo(L / 2, w * .15 * (1 - r2) + 2, 0, w * .4); g.closePath(); g.fill();
  // strands: taut ones thin out as they stretch, snapped ones recoil and hang
  for (const f of F) {
    const [c1, c2] = FCOL[f.kind], y0 = f.o, y1 = f.o2 * .7;
    if (k < f.th) {
      const st = k / f.th, sag = 3.5 * (1 - st) + .5, mx = L / 2 + Math.sin(t * 7 + f.sw) * .4, my = (y0 + y1) / 2;
      g.strokeStyle = c2; g.lineWidth = f.wd * (1 - st * st * .55) + .5; g.beginPath(); g.moveTo(0, y0); g.quadraticCurveTo(mx + down[0] * sag, my + down[1] * sag, L, y1); g.stroke();
      g.strokeStyle = c1; g.lineWidth = f.wd * (1 - st * st * .55); g.stroke();
      if (f.kind === 'muscle' && st > .5) { g.strokeStyle = 'rgba(255,190,190,.35)'; g.lineWidth = .35; g.stroke(); }
    } else {
      const r = Math.min(1, (k - f.th) / .22), hang = Math.min(L * .45, 11) * f.ln + 3;
      for (const [ex, ey, dir] of [[0, y0, 1], [L, y1, -1]]) {
        const sway = Math.sin(t * 4.5 + f.sw + dir) * 1.6 * r;
        const tx = ex + dir * Math.min(hang * .45, L * .5) * (1 - r) + down[0] * hang * .8 * r + sway, ty = ey + down[1] * hang * .8 * r + (1 - r) * (R() - .5) * 2;
        const cx = ex + dir * hang * .35, cy = ey + down[1] * hang * .2;
        g.strokeStyle = c2; g.lineWidth = f.wd + .5; g.beginPath(); g.moveTo(ex, ey); g.quadraticCurveTo(cx, cy, tx, ty); g.stroke();
        g.strokeStyle = c1; g.lineWidth = f.wd; g.stroke();
        g.fillStyle = f.kind === 'tendon' ? '#d9c4b8' : '#7e0c18'; g.beginPath(); g.arc(tx, ty, f.wd * .7 + .3, 0, TAU); g.fill();
      }
    }
  }
  // ragged skin cuffs pulling back toward each end
  const cl = Math.min(L * .3, 2.5 + w * .5) * (1 - r2 * .35);
  for (const [x0, dir] of [[0, 1], [L, -1]]) {
    g.beginPath(); g.moveTo(x0, -w / 2 - .5);
    const n = 6; for (let i = 0; i <= n; i++) { const y = -w / 2 + w * i / n, reach = cl * (.45 + .55 * Math.abs(Math.sin(i * 2.3 + seed + dir))); g.lineTo(x0 + dir * reach, y); }
    g.lineTo(x0, w / 2 + .5); g.closePath();
    g.fillStyle = 'rgba(8,8,16,.9)'; g.fill(); g.save(); g.translate(dir * -.6, 0); g.scale(1, .86); g.fillStyle = col; g.fill(); g.restore();
    g.strokeStyle = '#b0102a'; g.lineWidth = 1.1; g.beginPath();
    for (let i = 0; i <= n; i++) { const y = -w / 2 + w * i / n, reach = cl * (.45 + .55 * Math.abs(Math.sin(i * 2.3 + seed + dir))); i ? g.lineTo(x0 + dir * reach, y * .86) : g.moveTo(x0 + dir * reach, y * .86); }
    g.stroke();
  }
  // a raw cross-section at each end once the gap is wide
  if (r2 > .5) for (const x0 of [0, L]) { g.fillStyle = '#7a0812'; g.beginPath(); g.ellipse(x0, 0, 1.6, w * .42, 0, 0, TAU); g.fill(); g.fillStyle = '#efe3d0'; g.beginPath(); g.arc(x0, 0, Math.min(1.6, w * .14), 0, TAU); g.fill(); }
  g.restore();
}
// what's left after a tear: a ragged skin flap and strands dangling under gravity
function drawFringe(g, x, y, dx, dy, w, seed, col, t, len) {
  const a = Math.atan2(dy, dx), F = tearF(seed + 77, w), L = len || 9;
  g.save(); g.translate(x, y); g.lineCap = 'round';
  for (const f of F) {
    if (f.kind === 'vein' && f.sw > 3) continue;
    const c = Math.cos(a + Math.PI / 2), s = Math.sin(a + Math.PI / 2), ox = c * f.o * .8, oy = s * f.o * .8, hang = L * f.ln, sway = Math.sin(t * 3.5 + f.sw) * 2;
    const tx = ox + Math.cos(a) * hang * .35 + sway, ty = oy + Math.sin(a) * hang * .35 + hang * .75;
    const [c1, c2] = FCOL[f.kind];
    g.strokeStyle = c2; g.lineWidth = f.wd + .5; g.beginPath(); g.moveTo(ox, oy); g.quadraticCurveTo(ox + Math.cos(a) * hang * .4, oy + Math.sin(a) * hang * .4, tx, ty); g.stroke();
    g.strokeStyle = c1; g.lineWidth = f.wd; g.stroke();
    // a bead of blood creeping down and dropping off
    const ph = (t * (.6 + f.ln * .4) + f.sw) % 1; g.fillStyle = '#8e0e1a'; g.beginPath(); g.arc(tx, ty + ph * 1.5, f.wd * (.5 + ph * .5), 0, TAU); g.fill();
  }
  g.rotate(a);
  g.beginPath(); g.moveTo(0, -w / 2); const n = 6; for (let i = 0; i <= n; i++) { const yy = -w / 2 + w * i / n; g.lineTo(2 + 3 * Math.abs(Math.sin(i * 2.1 + seed)), yy); } g.lineTo(0, w / 2); g.closePath();
  g.fillStyle = 'rgba(8,8,16,.9)'; g.fill(); g.save(); g.scale(.85, .85); g.fillStyle = col; g.fill(); g.restore();
  g.fillStyle = '#7a0812'; g.beginPath(); g.ellipse(0, 0, 1.6, w * .4, 0, 0, TAU); g.fill();
  g.restore();
}

// ---------- heads that stretch and split ----------
let HSTR = null;   // { s: stretch 0..1, k: face split 0..1, dir: 1 pulls up (toward the top of the head), -1 pulls the jaw down }
const _drawCHeadT = drawCHead;
drawCHead = function (g, hx, hy, ang, col, cos, face, mode, t) {
  const H = HSTR; if (!H || mode === 'squash' || mode === 'top') return _drawCHeadT(g, hx, hy, ang, col, cos, face, mode, t);
  const s = H.s, hr = 10.6;
  g.save(); g.translate(hx, hy); g.rotate(ang);
  const sy = 1 + .34 * s, sx = 1 - .15 * s, oy = H.dir > 0 ? hr * .9 : -hr * .5;   // stretch away from where it's anchored
  g.translate(0, oy); g.scale(sx, sy); g.translate(0, -oy);
  _drawCHeadT(g, 0, 0, 0, col, cos, face, mode, t);
  if (s > .1) {   // stretch marks across the cheeks and jaw
    g.strokeStyle = 'rgba(150,10,25,' + Math.min(.9, s) + ')'; g.lineWidth = .45;
    for (let i = 0; i < 5; i++) { const yy = 2 + i * 1.6; g.beginPath(); g.moveTo(-hr * .6, yy); g.quadraticCurveTo(0, yy + .8, hr * .6, yy); g.stroke(); }
  }
  // the eyes bulge under the pressure
  if (s > .25) { const e = (s - .25) / .75, ex = face * 4.2, ey = -2.4; g.fillStyle = '#f4efe8'; g.beginPath(); g.ellipse(ex, ey, 2 + e * 1.4, 1.6 + e * 1.6, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(190,20,30,.8)'; g.lineWidth = .3; for (let i = 0; i < 4; i++) { const an = i * 1.6 + .3; g.beginPath(); g.moveTo(ex + Math.cos(an) * (2 + e), ey + Math.sin(an) * (1.6 + e)); g.lineTo(ex + Math.cos(an) * .8, ey + Math.sin(an) * .7); g.stroke(); } g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(ex + face * .5, ey, .75 + e * .2, 0, TAU); g.fill(); }
  // the face splits open from the jaw corner up the cheek
  if (H.k > 0) {
    const k = H.k, x0 = face * hr * .55, y0 = hr * .55, R = mulberry(H.seed || 5);
    const pts = [[x0, y0]]; for (let i = 1; i <= 5; i++) pts.push([x0 + face * (R() - .3) * 2.2 * i * k * .6, y0 - i * 2.3 * k]);
    g.strokeStyle = '#2a0006'; g.lineWidth = 1.6 + k * 1.6; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
    g.strokeStyle = '#c42a3c'; g.lineWidth = .7 + k; g.stroke();
    g.strokeStyle = '#eadbd0'; g.lineWidth = .35; g.stroke();
    // a second split across the mouth line
    g.strokeStyle = '#2a0006'; g.lineWidth = 1.2 + k; g.beginPath(); g.moveTo(-face * hr * .2, hr * .6); g.lineTo(face * hr * (.2 + .5 * k), hr * (.6 - .1 * k)); g.stroke(); g.strokeStyle = '#b0182a'; g.lineWidth = .6; g.stroke();
    // blood running down from the splits
    g.strokeStyle = '#7e0c18'; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const p = pts[1 + i], L = Math.min(9, k * 12 * (1 - i * .2)); g.lineWidth = 1 - i * .2; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + Math.sin(i * 3) * .6, p[1] + L); g.stroke(); }
  }
  g.restore();
};

// ---------- slow motion through the tearing parts ----------
const WARP = { spine: [[1.1, 2.0, 2.5]], jaw: [[1.15, 1.7, 2.8], [1.7, 1.95, 1.6]], heart: [[1.5, 1.9, 2.6]], halve: [[1.35, 2.0, 1.9]], cleave: [[1.3, 2.0, 1.9]], stomp: [[.9, 1.47, 1.4]] };
function cineW(mv, tw) {   // screen time -> the move's own time
  const S = WARP[mv]; if (!S) return tw; let t = tw, off = 0;
  for (const [a, b, f] of S) { const A = a + off, B = A + (b - a) * f; if (t <= A) return t - off; if (t < B) return a + (t - A) / f; off += (b - a) * (f - 1); }
  return t - off;
}
function cineWinv(mv, t) {   // the move's own time -> screen time
  const S = WARP[mv]; if (!S) return t; let off = 0;
  for (const [a, b, f] of S) { if (t <= a) return t + off; if (t < b) return a + off + (t - a) * f; off += (b - a) * (f - 1); }
  return t + off;
}
for (const mv in WARP) {
  const M = CMOVES[mv]; if (!M) continue;
  const d0 = M.draw, f0 = M.fx;
  M.draw = function (g, c, t) { tearDraw(mv, M, g, c, cineW(mv, t), d0); };
  if (f0) M.fx = function (c, t, dt) { const T = cineW(mv, t); f0.call(M, c, T, dt); tearFx(mv, M, c, T, dt); };
  for (const e of M.ev) e[0] = cineWinv(mv, e[0]);
  M.dur = cineWinv(mv, M.dur);
}

// ---------- where each finisher tears (all from the move's own time) ----------
function tearsOf(mv, M, c, t) {
  const out = [], v = G.players[c.v], col = v ? v.color : '#888';
  if (mv === 'spine' && t > 1.1 && t < 2.0) {
    const V = M.vPose(c, t), dx = V[1].x - V[0].x, dy = V[1].y - V[0].y, d = Math.hypot(dx, dy) || 1, hb = { x: V[0].x + dx / d * 9, y: V[0].y + dy / d * 9 };
    out.push({ ax: V[1].x, ay: V[1].y, bx: hb.x, by: hb.y, k: sg(t, 1.25, 2.0), w: 8, seed: 11 + c.id % 97, col });
  }
  if (mv === 'jaw' && t > 1.15 && t < 1.7) {
    const V = M.vPose(c, t), K = M.kPose(c, t, V).J, jw = M.jaw(c, t, V, K);
    out.push({ ax: V[0].x, ay: V[0].y + 1, bx: jw.x, by: jw.y + 1, k: sg(t, 1.2, 1.7), w: 16, seed: 23 + c.id % 89, col });
  }
  if (mv === 'heart' && t > 1.5 && t < 1.9) {
    const V = M.vPose(c, t), K = M.kPose(c, t, V), h = M.chest(V);
    out.push({ ax: h.x, ay: h.y, bx: K[6].x + c.f * 2, by: K[6].y - 1, k: sg(t, 1.5, 1.88), w: 7, seed: 31 + c.id % 83, col: '#8a0d18' });
  }
  if (mv === 'halve' && t > 1.35 && t < 2.0) {
    const { V, yC, up, lg } = M.xf(c, t), pu = rotP(V[1].x + (V[2].x - V[1].x) * .84, yC, up.px, up.py, up.a, up.dx, up.dy), pl = rotP(V[2].x, yC, lg.px, lg.py, lg.a);
    out.push({ ax: pl.x, ay: pl.y, bx: pu.x, by: pu.y, k: sg(t, 1.38, 1.95), w: 10, seed: 41 + c.id % 79, col });
  }
  if (mv === 'cleave' && t > 1.4 && t < 2.0) {
    const V = M.base(c), XL = M.halfX(c, t, -1), XR = M.halfX(c, t, 1);
    [V[0].y, V[1].y + 6, (V[1].y + V[2].y) / 2 + 4].forEach((y, i) => { const a = rotP(c.x, y, XL.px, XL.py, XL.a, XL.dx), b = rotP(c.x, y, XR.px, XR.py, XR.a, XR.dx); const dd = Math.hypot(b.x - a.x, b.y - a.y); if (dd > 40) return; out.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, k: Math.max(sg(t, 1.4 + i * .08, 1.98), clamp((dd - 2) / 16, 0, 1)), w: i ? 6 : 8, seed: 51 + i * 7 + c.id % 71, col: i ? col : '#e3a0a8' }); });
  }
  return out;
}
function tearDraw(mv, M, g, c, t, d0) {
  const v = G.players[c.v], col = v ? v.color : '#888';
  // head strain during the pull
  HSTR = null;
  if (mv === 'spine' && t > 1.1 && t < 2.0) HSTR = { s: ez(sg(t, 1.1, 1.95)), k: sg(t, 1.45, 2.0), dir: -1, seed: c.id };
  if (mv === 'jaw' && t > 1.15 && t < 1.7) HSTR = { s: ez(sg(t, 1.15, 1.65)) * .7, k: sg(t, 1.3, 1.7), dir: 1, seed: c.id };
  if (mv === 'stomp' && t > .9 && t < 1.47) HSTR = { s: ez(sg(t, 1.2, 1.47)) * .25, k: 0, dir: 1, seed: c.id };
  try { d0.call(M, g, c, t); } finally { HSTR = null; }
  if (SET.gore === 'low') return;
  for (const T of tearsOf(mv, M, c, t)) drawTear(g, T.ax, T.ay, T.bx, T.by, T.k, T.seed, T.col, T.w, t);
  // what's left once it's torn through
  if (mv === 'spine' && t >= 2.0 && t < M.conv) {
    const V = M.vPose(c, t), K = M.kPose(c, t, V);
    drawFringe(g, K[6].x, K[6].y + 17, 0, 1, 8, 11 + c.id % 97, col, t, 10);
    drawFringe(g, V[1].x, V[1].y, V[1].x - V[2].x, V[1].y - V[2].y, 8, 13 + c.id % 97, col, t, 6);
  }
  if (mv === 'jaw' && t >= 1.7 && t < M.conv) {
    const V = M.vPose(c, t), K = M.kPose(c, t, V).J, jw = M.jaw(c, t, V, K);
    drawFringe(g, V[0].x, V[0].y + 2, V[0].x - V[1].x, V[0].y - V[1].y, 14, 23 + c.id % 89, col, t, 7);
    if (t < 2.6) drawFringe(g, jw.x, jw.y, 0, -1, 12, 29 + c.id % 89, col, t, 6);
  }
  if (mv === 'heart' && t >= 1.88 && t < 3.15) { const V = M.vPose(c, t), K = M.kPose(c, t, V); drawFringe(g, K[6].x + c.f * 2, K[6].y - 1, 0, 1, 6, 31 + c.id % 83, '#8a0d18', t, 8); }
  if (mv === 'halve' && t >= 1.95 && t < M.conv) {
    const { V, yC, up, lg } = M.xf(c, t), pu = rotP(V[1].x + (V[2].x - V[1].x) * .84, yC, up.px, up.py, up.a, up.dx, up.dy), pl = rotP(V[2].x, yC, lg.px, lg.py, lg.a);
    drawFringe(g, pu.x, pu.y, Math.cos(up.a + Math.PI / 2), Math.sin(up.a + Math.PI / 2), 10, 43 + c.id % 79, col, t, 9);
    drawFringe(g, pl.x, pl.y, Math.cos(lg.a - Math.PI / 2), Math.sin(lg.a - Math.PI / 2), 10, 47 + c.id % 79, col, t, 5);
  }
}
// blood pours from the tear, and each strand that snaps flicks a spurt
const TEARK = new Map();
function tearFx(mv, M, c, t, dt) {
  if (SET.gore === 'low') return; const fx = SET.fx ? 1 : .5;
  tearsOf(mv, M, c, t).forEach((T, i) => {
    const key = c.id + ':' + mv + ':' + i, k0 = TEARK.get(key) ?? T.k; TEARK.set(key, T.k); if (TEARK.size > 40) TEARK.delete(TEARK.keys().next().value);
    if (T.k > .15) { let n = (10 + 50 * T.k) * dt * fx; while (n > 0) { if (n >= 1 || Math.random() < n) { const u = Math.random(); bloodDrop(lerp(T.ax, T.bx, u) + rand(-T.w / 3, T.w / 3), lerp(T.ay, T.by, u), rand(-25, 25), rand(-10, 40), rand(1.2, 2.4)); } n -= 1; } }
    for (const f of tearF(T.seed, T.w)) if (k0 < f.th && T.k >= f.th) { const u = Math.random(), x = lerp(T.ax, T.bx, u), y = lerp(T.ay, T.by, u); gush(x, y, -Math.PI / 2 + rand(-1, 1), .6, f.kind === 'muscle' ? 8 : 4, 80, 300, 1.8); }
    if (k0 < .3 && T.k >= .3) { gush((T.ax + T.bx) / 2, (T.ay + T.by) / 2, -Math.PI / 2, 1.3, 22, 120, 420, 2); mistAt((T.ax + T.bx) / 2, (T.ay + T.by) / 2, 2, 7); }
  });
}
// the jaw visibly pulls away from the face before it gives
{ const j0 = CMOVES.jaw.jaw; CMOVES.jaw.jaw = function (c, t, V, K) { const r = j0.call(this, c, t, V, K); if (t > 1.15 && t < 1.7) { const pull = ez(sg(t, 1.15, 1.7)); r.y += pull * 9; r.a = -c.f * pull * .22; } return r; }; }
// the head is hauled well clear of the shoulders so the neck visibly stretches before it tears
{ const v0 = CMOVES.spine.vPose; CMOVES.spine.vPose = function (c, t) { const J = v0.call(this, c, t); if (t > 1.1 && t < 2.0) { const s = ez(sg(t, 1.1, 2.0)); J[0] = { x: J[0].x - c.f * 2 * s, y: J[0].y - 13 * s }; } return J; }; }
