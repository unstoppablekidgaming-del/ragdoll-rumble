// ================================================================
//  CINEMATIC FINISHERS: the last kill of a round can turn into a
//  close-up cutscene. The host owns G.cine (synced like any other
//  game state); every screen animates it from the same clock and
//  makes its own blood. When the gore is done the victim becomes a
//  normal ragdoll in pieces, or stays as remains until the round ends.
// ================================================================
const ez = t => t * t * (3 - 2 * t), sg = (t, a, b) => clamp((t - a) / (b - a), 0, 1), lrp = (a, b, t) => a + (b - a) * t;
function snd(n, ...a) { if (typeof Snd[n] === 'function') Snd[n](...a); }
const _ik = {};
// a posed stick figure: hip over x, feet on the ground y, f = the way it faces; hands and feet are absolute targets
function pz(o) {
  const f = o.f, y = o.y, hx = o.x, hy = y - 37 + (o.crouch || 0), nx = hx + (o.lean || 0) * f, ny = hy - 25;
  const J = Array.from({ length: 11 }, () => ({ x: 0, y: 0 }));
  J[2].x = hx; J[2].y = hy; J[1].x = nx; J[1].y = ny;
  const hd = o.head || [0, -13]; J[0].x = nx + hd[0] * f; J[0].y = ny + hd[1];
  const hB = o.hB || [nx - 3 * f, ny + 25], hF = o.hF || [nx + 4 * f, ny + 25];
  ik2(nx, ny + 3, hB[0], hB[1], 13, 13, -f, _ik); J[3].x = _ik.kx; J[3].y = _ik.ky; J[4].x = _ik.fx; J[4].y = _ik.fy;
  ik2(nx, ny + 3, hF[0], hF[1], 13, 13, -f, _ik); J[5].x = _ik.kx; J[5].y = _ik.ky; J[6].x = _ik.fx; J[6].y = _ik.fy;
  const fB = o.fB || [hx - 7 * f, y], fF = o.fF || [hx + 9 * f, y];
  ik2(hx, hy, fB[0], fB[1], 19, 19, f, _ik); J[7].x = _ik.kx; J[7].y = _ik.ky; J[8].x = _ik.fx; J[8].y = _ik.fy;
  ik2(hx, hy, fF[0], fF[1], 19, 19, f, _ik); J[9].x = _ik.kx; J[9].y = _ik.ky; J[10].x = _ik.fx; J[10].y = _ik.fy;
  return J;
}
function rotJ(J, px, py, a, dx = 0, dy = 0) { const c = Math.cos(a), s = Math.sin(a); return J.map(q => ({ x: px + (q.x - px) * c - (q.y - py) * s + dx, y: py + (q.x - px) * s + (q.y - py) * c + dy })); }
function rotP(x, y, px, py, a, dx = 0, dy = 0) { const c = Math.cos(a), s = Math.sin(a); return { x: px + (x - px) * c - (y - py) * s + dx, y: py + (x - px) * s + (y - py) * c + dy }; }
function lerpJ(A, B, t) { return A.map((q, i) => ({ x: lrp(q.x, B[i].x, t), y: lrp(q.y, B[i].y, t) })); }
const aW = (f, a) => f > 0 ? a : Math.PI - a;   // an angle in the facing frame (0 = forward, -PI/2 = up) to world
function wdefBy(id) { return WEAPONS.find(w => w.id === id); }

// ---------- local chains: spines and guts swing on every screen ----------
const CHAINS = new Map();
function chainGet(key, n, len, ax, ay, dx, dy) {
  let c = CHAINS.get(key); if (c && c.n === n) return c;
  const l = Math.hypot(dx, dy) || 1; c = { n, len, p: [] };
  for (let i = 0; i < n; i++) { const x = ax + dx / l * len * i, y = ay + dy / l * len * i; c.p.push({ x, y, px: x, py: y }); }
  CHAINS.set(key, c); if (CHAINS.size > 40) CHAINS.delete(CHAINS.keys().next().value); return c;
}
function chainStep(c, ax, ay, dt) {
  const P = c.p, g = 900 * dt * dt; P[0].x = ax; P[0].y = ay; P[0].px = ax; P[0].py = ay;
  for (let i = 1; i < P.length; i++) { const q = P[i], vx = (q.x - q.px) * .985, vy = (q.y - q.py) * .985; q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + g; }
  for (let it = 0; it < 6; it++) {
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .001, k = (d - c.len) / d; if (i === 1) { b.x -= dx * k; b.y -= dy * k; } else { a.x += dx * k * .5; a.y += dy * k * .5; b.x -= dx * k * .5; b.y -= dy * k * .5; } }
    if (G.map) for (let i = 1; i < P.length; i++) { const s = solidAt(P[i].x, P[i].y, true); if (s) { P[i].y = s.y - .5; P[i].px += (P[i].x - P[i].px) * .4; } }
  }
}
// a real spine: skull base flesh, vertebrae growing toward the lower back, processes, discs, blood
function drawSpineChain(g, P) {
  const n = P.length; g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  // meat and blood clinging to the upper part
  g.strokeStyle = '#5e0710'; g.lineWidth = 7; g.globalAlpha = .9; g.beginPath(); g.moveTo(P[0].x, P[0].y); for (let i = 1; i < Math.min(n, 6); i++) g.lineTo(P[i].x, P[i].y); g.stroke();
  g.strokeStyle = '#8a0d18'; g.lineWidth = 4; g.beginPath(); g.moveTo(P[0].x, P[0].y); for (let i = 1; i < Math.min(n, 9); i++) g.lineTo(P[i].x, P[i].y); g.stroke();
  g.globalAlpha = 1;
  for (let i = 0; i < n - 1; i++) {
    const a = P[i], b = P[i + 1], k = i / (n - 1), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, an = Math.atan2(b.y - a.y, b.x - a.x), w = lrp(2.4, 4.6, Math.min(1, k * 1.3)) * (i > n - 4 ? .75 : 1), L = Math.hypot(b.x - a.x, b.y - a.y);
    g.save(); g.translate(mx, my); g.rotate(an);
    // disc
    g.fillStyle = '#d99aa0'; g.beginPath(); g.ellipse(-L / 2, 0, 1, w * .9, 0, 0, TAU); g.fill();
    // processes: transverse to both sides, the spinous one angled back
    g.strokeStyle = '#d9ccb6'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -w); g.lineTo(-L * .25, -w - 2.4 - k * 1.6); g.moveTo(0, w); g.lineTo(-L * .25, w + 2.4 + k * 1.6); g.stroke();
    g.lineWidth = 1.8; g.beginPath(); g.moveTo(L * .1, w * .6); g.lineTo(-L * .5, w + 4 + k * 2); g.stroke();
    // body
    const gr = g.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, '#f6eee0'); gr.addColorStop(.6, '#ddd0b8'); gr.addColorStop(1, '#b6a488');
    g.fillStyle = gr; g.strokeStyle = '#4a3a2c'; g.lineWidth = .8; roundRect(g, -L * .4, -w, L * .8, w * 2, Math.min(w, 1.8)); g.fill(); g.stroke();
    // blood coating, heavier near the skull
    g.globalAlpha = clamp(.65 - k * .7, .12, .65); g.fillStyle = '#8a0d18'; roundRect(g, -L * .4, -w, L * .8, w * 2, 1.5); g.fill(); g.globalAlpha = 1;
    if (i % 3 === 1) { g.fillStyle = '#7a0a12'; g.beginPath(); g.arc(L * .2, w + 1, .9, 0, TAU); g.fill(); }
    g.restore();
  }
  // torn flesh at the skull base
  g.fillStyle = '#9c101c'; for (let j = 0; j < 5; j++) { const an = j * 1.3; g.beginPath(); g.arc(P[0].x + Math.cos(an) * 3.5, P[0].y + Math.sin(an) * 2.5, 2.2, 0, TAU); g.fill(); }
  g.restore();
}
function drawGutsChain(g, P, off) {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const path = () => { g.beginPath(); g.moveTo(P[0].x, P[0].y); for (let i = 1; i < P.length - 1; i++) { const m = { x: (P[i].x + P[i + 1].x) / 2, y: (P[i].y + P[i + 1].y) / 2 }; g.quadraticCurveTo(P[i].x + Math.sin(i * 1.7 + off) * 2, P[i].y, m.x, m.y); } g.stroke(); };
  g.strokeStyle = '#4a0e14'; g.lineWidth = 6.4; path();
  g.strokeStyle = '#b4545e'; g.lineWidth = 4.6; path();
  g.strokeStyle = 'rgba(240,170,176,.75)'; g.lineWidth = 1.3; g.save(); g.translate(-.8, -1); path(); g.restore();
  g.fillStyle = '#6a1018'; for (let i = 2; i < P.length; i += 2) { g.beginPath(); g.arc(P[i].x, P[i].y, 1.1, 0, TAU); g.fill(); }
  g.restore();
}
function drawSpine(g, r) {
  const P = r.pts, key = 'sp' + G.players.indexOf(r.pl), dx = P[1].x - P[0].x, dy = P[1].y - P[0].y, d = Math.hypot(dx, dy) || 1;
  const ax = P[0].x + dx / d * 10, ay = P[0].y + dy / d * 10, c = chainGet(key, 15, 3.6, ax, ay, dx, dy); chainStep(c, ax, ay, 1 / 60); drawSpineChain(g, c.p);
}
function drawGuts(g, r) {
  const P = r.pts, key = 'gu' + G.players.indexOf(r.pl);
  for (let k = 0; k < 2; k++) { const c = chainGet(key + k, 11 - k * 3, 4, P[3].x, P[3].y, 0, 1); chainStep(c, P[3].x + k * 2, P[3].y, 1 / 60); drawGutsChain(g, c.p, k * 2); }
}

// ---------- heads, jaws, hearts ----------
function headFrame(hx, hy, nx, ny) { return Math.atan2(ny - hy, nx - hx) - Math.PI / 2; }   // rotation so local +y points to the neck
function drawCHead(g, hx, hy, ang, col, cos, face, mode, t) {
  const hr = 10.6; g.save(); g.translate(hx, hy); g.rotate(ang);
  if (mode === 'squash') { g.fillStyle = 'rgba(8,8,16,.92)'; g.beginPath(); g.ellipse(0, 2, 16, 4.6, 0, 0, TAU); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(0, 2, 14.6, 3.4, 0, 0, TAU); g.fill(); g.fillStyle = '#8a0d18'; g.beginPath(); g.ellipse(2, 1, 9, 2.4, 0, 0, TAU); g.fill(); g.restore(); return; }
  if (mode === 'top') {   // only a ragged ring of the upper jaw is left
    g.beginPath(); g.rect(-hr - 2, 0, hr * 2 + 4, 4); g.clip();
    g.fillStyle = 'rgba(8,8,16,.92)'; g.beginPath(); g.arc(0, 0, hr + 1.1, 0, TAU); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(0, 0, hr, 0, TAU); g.fill();
    g.fillStyle = '#7a0a12'; g.fillRect(-hr, 0, hr * 2, 2.2); g.fillStyle = '#f2ece0'; for (let x = -6; x <= 6; x += 2.2) g.fillRect(x * face, 2, 1.4, 1.8);
    g.restore(); return;
  }
  if (mode === 'nojaw') { g.save(); g.beginPath(); g.rect(-hr - 2, -hr - 30, hr * 2 + 4, hr + 32); g.clip(); }
  g.fillStyle = 'rgba(8,8,16,.92)'; g.beginPath(); g.arc(0, 0, hr + 1.1, 0, TAU); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(0, 0, hr, 0, TAU); g.fill();
  if (mode === 'nojaw') {
    g.restore();
    g.fillStyle = '#4a0408'; g.beginPath(); g.ellipse(0, 2, hr * .8, 3.6, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#9c101c'; g.fillRect(-hr, 1, hr * 2, 1.6);
    g.fillStyle = '#f2ece0'; for (let x = -1; x <= 7; x += 2.1) g.fillRect(x * face - .7, 2.2, 1.4, 2);
    g.strokeStyle = '#d06a78'; g.lineWidth = 2.6; g.lineCap = 'round'; const sw = Math.sin((t || 0) * 7) * 2.5; g.beginPath(); g.moveTo(2 * face, 3); g.quadraticCurveTo(3 * face + sw, 8, 2 * face + sw * 1.5, 12); g.stroke();
  }
  g.restore();
  if (cos && mode !== 'top') { const c = Math.cos(ang), s = Math.sin(ang); cosDraw(g, [{ x: hx, y: hy }, { x: hx - s * 13, y: hy + c * 13 }], col, face, cos, 'head'); }
}
function drawJaw(g, x, y, ang, col, face, whole) {
  const hr = 10.6; g.save(); g.translate(x, y); g.rotate(ang);
  g.save(); g.beginPath(); g.rect(-hr - 2, 1, hr * 2 + 4, hr + 3); g.clip();
  g.fillStyle = 'rgba(8,8,16,.92)'; g.beginPath(); g.arc(0, -1, hr + 1.1, 0, TAU); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(0, -1, hr, 0, TAU); g.fill(); g.restore();
  if (whole) { g.restore(); return; }
  g.fillStyle = '#8a0d18'; g.fillRect(-hr + 1, .6, hr * 2 - 2, 2.4); g.fillStyle = '#f2ece0'; for (let x2 = -1; x2 <= 7; x2 += 2.1) g.fillRect(x2 * face - .7, -.8, 1.4, 1.8);
  g.fillStyle = '#9c101c'; for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(-hr + 2 + j * 1.5, 2, 1.6, 0, TAU); g.fill(); }
  g.restore();
}
function drawHeart(g, x, y, sc, sx, sy) {
  g.save(); g.translate(x, y); g.scale(sc * (sx || 1), sc * (sy || 1));
  g.fillStyle = '#d8a0a0'; g.strokeStyle = '#5a1a20'; g.lineWidth = .7; for (const [ox, w] of [[-2, 2.2], [1.5, 2.6], [4, 1.8]]) { roundRect(g, ox - w / 2, -9, w, 5, .8); g.fill(); g.stroke(); }
  const gr = g.createRadialGradient(-2, -2, 1, 0, 0, 9); gr.addColorStop(0, '#d8404c'); gr.addColorStop(.6, '#9a1622'); gr.addColorStop(1, '#5e0a12');
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, 8); g.bezierCurveTo(-9, 2, -8, -6, -3, -5.5); g.bezierCurveTo(-1, -5.3, 0, -4, 0.5, -3); g.bezierCurveTo(1.5, -5, 4, -6, 6, -4.5); g.bezierCurveTo(9, -2, 6, 4, 0, 8); g.fill();
  g.strokeStyle = '#4a0610'; g.lineWidth = .8; g.stroke();
  g.strokeStyle = 'rgba(60,10,40,.7)'; g.lineWidth = .7; g.beginPath(); g.moveTo(.5, -3); g.quadraticCurveTo(-1, 1, 1, 6); g.moveTo(-3, -3); g.quadraticCurveTo(-5, 0, -3, 4); g.stroke();
  g.fillStyle = 'rgba(255,200,200,.35)'; g.beginPath(); g.ellipse(-3, -2.5, 1.8, 1, -.5, 0, TAU); g.fill();
  g.restore();
}

// ---------- blood helpers (local: every screen makes its own) ----------
function gush(x, y, ang, spread, n, s0, s1, sz) { for (let i = 0; i < n; i++) { const a = ang + rand(-spread, spread), s = rand(s0, s1); bloodDrop(x, y, Math.cos(a) * s, Math.sin(a) * s, sz ? rand(sz * .6, sz * 1.3) : rand(1.4, 3.6)); } }
function stream(x, y, ang, spread, rate, s0, s1, dt) { let n = rate * dt * (SET.fx ? 1 : .5); while (n > 0) { if (n >= 1 || Math.random() < n) gush(x, y, ang, spread, 1, s0, s1); n -= 1; } }
function mistAt(x, y, n, sz) { for (let i = 0; i < n; i++) partRaw(x + rand(-6, 6), y + rand(-6, 6), rand(-60, 60), rand(-80, 20), rand(.5, .9), sz || 7, i % 2 ? '#7a0a12' : '#9c101c', 'mist', { grow: rand(18, 30), dr: 3 }); }
function chunks(x, y, n, ang, spread, cols) { for (let i = 0; i < n; i++) { const a = ang + rand(-spread, spread), s = rand(250, 650); partRaw(x, y, Math.cos(a) * s, Math.sin(a) * s, rand(1.2, 2), rand(2.2, 4.4), pick(cols), 'debris', { g: 1700, vr: rand(-14, 14) }); } }
const BRAIN = ['#e8a4ac', '#d88a94', '#f0b8be', '#eadfcf', '#9c101c'];

// ---------- the moves ----------
// shared victim poses (vf = the way the victim faces = toward the killer)
function vDazed(c, t) { const vf = -c.f, sw = Math.sin(t * 3.1) * 1.6; return { x: c.x, y: c.y, f: vf, lean: -2 + sw, head: [1 + sw * .3, -12.6] }; }
function vKneel(c, t, s) { const o = vDazed(c, t), vf = -c.f, hx = c.x; o.crouch = 19 * s; o.fB = [hx - vf * 17 * s - vf * 7 * (1 - s), c.y]; o.fF = [hx - vf * 12 * s + vf * 9 * (1 - s), c.y]; return o; }
function kPos(c, t) { const s = ez(sg(t, 0, .45)), dx = c.kx - c.kx0, dy = c.y - c.ky0; return { x: c.kx0 + dx * s, y: c.ky0 + dy * s - Math.sin(Math.PI * s) * Math.min(90, Math.abs(dx) * .25 + Math.max(0, -dy) * .3), s }; }
function kBase(c, t, o = {}) {
  const k = kPos(c, t), f = c.f, b = Object.assign({ x: k.x, y: k.y, f }, o);
  if (k.s < 1) { const ph = t * 16; b.fB = [k.x - 7 * f + Math.sin(ph) * 10 * f, k.y - Math.max(0, Math.cos(ph)) * 8]; b.fF = [k.x + 9 * f - Math.sin(ph) * 10 * f, k.y - Math.max(0, -Math.cos(ph)) * 8]; }
  return b;
}
const neckOf = o => ({ x: o.x + (o.lean || 0) * o.f, y: o.y - 37 + (o.crouch || 0) - 25 });
function drawFig(g, J, col, face, cos, p, noHead) { drawStick(g, J, col, { face, cos, noHead }); if (p) drawWounds(g, p, J); }
function drawBlade(g, c, x, y, a) { const w = wdefBy(c.blade) || wdefBy('katana'); drawWeapon(g, w, x, y, a); }
function drawGun(g, c, x, y, a) { const w = wdefBy(c.gun) || wdefBy('pistol'); drawWeapon(g, w, x, y, a); }

const CMOVES = {};
// 1. SPINE RIP ----------------------------------------------------
CMOVES.spine = {
  off: 30, dur: 4.3, conv: 3.55,
  vPose(c, t) {   // victim joints and the head position
    const s1 = ez(sg(t, .4, .85)), s2 = ez(sg(t, 1.1, 2.0)), o = vKneel(c, t, s1), vf = -c.f;
    const jit = t > 1.1 && t < 2 ? Math.sin(t * 61) * 1.3 * s2 : 0;
    o.lean = (o.lean || 0) - 3 * s2; o.head = [jit, -13 - 9 * s2];
    if (s2 > 0) { const n = neckOf(o); o.hB = [n.x - vf * 2 + jit, n.y + 2 - 6 * s2]; o.hF = [n.x + vf * 3, n.y + 3 - 8 * s2]; }
    let J = pz(o);
    if (t >= 2) { const a = -c.f * 1.45 * ez(sg(t, 2.15, 2.95)); J = rotJ(J, J[9].x, c.y - 1, a); }
    return J;
  },
  kPose(c, t, V) {
    const f = c.f, s2 = ez(sg(t, 1.1, 2.0)), o = kBase(c, t, { lean: -4 * s2 }); o.x -= f * 16 * ez(sg(t, 2.0, 2.4));
    const n = neckOf(o), rest = [n.x + 4 * f, n.y + 25];
    let hand;
    const grip = V ? { x: V[0].x, y: V[0].y - 6 } : null;
    if (t < .7) hand = rest;
    else if (t < 2.0) { const r = ez(sg(t, .7, 1.1)); hand = [lrp(rest[0], grip.x, r), lrp(rest[1], grip.y, r)]; }
    else {
      const up = [n.x + 20 * f, n.y - 24], lift = ez(sg(t, 2.0, 2.45)), V0 = this.vPose(c, 1.999), g0 = { x: V0[0].x, y: V0[0].y - 6 };
      hand = [lrp(g0.x, up[0], lift), lrp(g0.y, up[1], lift)];
      if (t > 2.45) { hand[0] += Math.sin(t * 9) * 1.2; hand[1] += Math.sin(t * 13) * 1.2; }
      const wind = ez(sg(t, 3.3, 3.5)), thr = ez(sg(t, 3.5, 3.7)); if (wind > 0) { hand[0] = lrp(hand[0], n.x - 12 * f, wind); hand[1] = lrp(hand[1], n.y - 26, wind); }
      if (thr > 0) { hand[0] = lrp(n.x - 12 * f, n.x + 22 * f, thr); hand[1] = lrp(n.y - 26, n.y + 4, thr); }
    }
    o.hF = hand; o.hB = t > 1.1 && t < 2 ? [n.x + 14 * f, n.y + 14] : [n.x - 2 * f, n.y + 22];
    return pz(o);
  },
  draw(g, c, t) {
    const V = this.vPose(c, t);
    const K = this.kPose(c, t, V), v = G.players[c.v], k = G.players[c.k], vf = -c.f;
    if (t < this.conv) {
      drawFig(g, V, v.color, vf, v.cos, v, true);
      if (t < 2.0) {
        // the neck stretching: red striations show through
        const s2 = ez(sg(t, 1.5, 2.0)); g.strokeStyle = 'rgba(8,8,16,.92)'; g.lineCap = 'round'; g.lineWidth = 10.8; g.beginPath(); g.moveTo(V[1].x, V[1].y); g.lineTo(V[0].x, V[0].y); g.stroke();
        g.strokeStyle = v.color; g.lineWidth = 8.6 - s2 * 3; g.stroke();
        if (s2 > 0) { g.strokeStyle = 'rgba(140,10,20,' + s2 + ')'; g.lineWidth = 1.2; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(V[1].x + i * 2, V[1].y); g.lineTo(V[0].x + i * 1.5, V[0].y + 8); g.stroke(); } }
        drawCHead(g, V[0].x, V[0].y, headFrame(V[0].x, V[0].y, V[1].x, V[1].y), v.color, v.cos, vf, 'full');
      }
    }
    drawFig(g, K, k.color, c.f, k.cos, null);
    if (t >= 2.0 && t < this.conv) {
      const hx = K[6].x, hy = K[6].y + 8, ch = chainGet('sp' + c.v, 15, 3.6, hx, hy + 9, V[2].x - V[1].x, V[2].y - V[1].y);
      chainStep(ch, hx, hy + 9, 1 / 60); drawSpineChain(g, ch.p); drawCHead(g, hx, hy, 0, v.color, v.cos, vf, 'full');
      // fingers over the scalp
      g.fillStyle = k.color; g.beginPath(); g.arc(K[6].x, K[6].y, 3.4, 0, TAU); g.fill();
    }
  },
  fx(c, t, dt) {
    const V = this.vPose(c, t);
    if (t > 1.5 && t < 2) stream(V[0].x, V[0].y + 9, Math.PI / 2, .5, 30, 20, 80, dt);
    if (t >= 2 && t < this.conv) {
      const nx = V[1].x, ny = V[1].y, a = Math.atan2(V[1].y - V[2].y, V[1].x - V[2].x), pulse = Math.pow(.5 + .5 * Math.sin(t * 11), 2);
      stream(nx, ny, a, .35, 120 * pulse * (1 - sg(t, 2, 3.5)) + 10, 150, 520, dt);
      const K = this.kPose(c, t, V), ch = CHAINS.get('sp' + c.v); if (ch && Math.random() < dt * 40) { const q = pick(ch.p); bloodDrop(q.x, q.y, rand(-20, 20), rand(0, 40), rand(1.2, 2.4)); }
      stream(K[6].x, K[6].y + 17, Math.PI / 2, .4, 20, 10, 60, dt);
    }
  },
  ev: [
    [1.1, (c, H) => { if (H) snd('punch'); }],
    [2.0, (c, H) => { const V = CMOVES.spine.vPose(c, 2); gush(V[1].x, V[1].y - 4, -Math.PI / 2, 1.2, 46, 200, 700); mistAt(V[1].x, V[1].y - 6, 3, 9); if (H) { snd('smash'); snd('die'); addShake(26); G.flash = .45; G.flashCol = '#a0101c'; G.finBanner = { text: 'SPINE RIP', col: '#ff3b3b', t: 0 }; addDecal(c.x, c.y + 1, 18, BLOOD, .92, 0, 1.4); } }],
    [3.55, (c, H) => { if (!H) return; const M = CMOVES.spine, V = M.vPose(c, 3.55), K = M.kPose(c, 3.55, V); const hx = K[6].x, hy = K[6].y + 8; cineRag(c, V, 0, r => { const P = r.pts; P[0].x = hx; P[0].y = hy; P[1].x = hx; P[1].y = hy + 8; for (const i of [0, 1]) { P[i].px = P[i].x - c.f * 380 * STEP; P[i].py = P[i].y + 420 * STEP; } r.spine = 1; }); }],
  ],
};
// 2. HALVED -------------------------------------------------------
CMOVES.halve = {
  off: 46, dur: 3.9, conv: 2.7,
  base(c) { return pz(Object.assign(vDazed(c, 1.0), { lean: 0 })); },
  xf(c, t) {   // upper half and legs transforms
    const V = this.base(c), yC = V[2].y - 4, s = sg(t, 1.35, 2.3), drop = c.y - 7 - yC;
    const up = { px: c.x, py: yC, a: c.f * ez(s) * 1.5, dx: c.f * ez(s) * 24, dy: s * s * drop };
    const lg = { px: c.x, py: c.y, a: -c.f * ez(sg(t, 1.9, 2.5)) * 1.45 };
    return { V, yC, up, lg };
  },
  kPose(c, t) {
    const f = c.f, o = kBase(c, t), n = neckOf(o); let hand, a;
    const wind = ez(sg(t, .45, .9)), sl = ez(sg(t, .9, 1.0)), rec = ez(sg(t, 1.35, 2.2)), flick = sg(t, 2.9, 3.3);
    hand = [lrp(n.x + 4 * f, n.x - 16 * f, wind), lrp(n.y + 22, n.y - 6, wind)]; a = lrp(.9, -2.5, wind);
    if (sl > 0) { hand = [lrp(n.x - 16 * f, n.x + 24 * f, sl), lrp(n.y - 6, n.y + 9, sl)]; a = lrp(-2.5, .35, sl); o.crouch = 5 * sl; }
    if (rec > 0) { hand = [lrp(n.x + 24 * f, n.x + 8 * f, rec), lrp(n.y + 9, n.y + 18, rec)]; a = lrp(.35, 1.0, rec); o.crouch = 5 * (1 - rec); }
    if (flick > 0) { const k = Math.sin(flick * Math.PI); a += k * .9; hand[0] += k * 6 * f; }
    o.hF = hand; o.hB = [n.x - 4 * f, n.y + 22]; return { J: pz(o), a: aW(f, a) };
  },
  drawHalves(g, c, t, v, vf) {
    const { V, yC, up, lg } = this.xf(c, t), cut = (y0) => { g.beginPath(); g.rect(c.x - 400, y0 ? yC : yC - 400, 800, 400); g.clip(); };
    // legs
    g.save(); g.translate(lg.px, lg.py); g.rotate(lg.a); g.translate(-lg.px, -lg.py); cut(1); drawFig(g, V, v.color, vf, v.cos, v); g.restore();
    if (t > 1.0) { const p = rotP(V[2].x, yC + 1, lg.px, lg.py, lg.a); g.fillStyle = '#8a0d18'; g.beginPath(); g.arc(p.x, p.y, 5, 0, TAU); g.fill(); g.fillStyle = '#3a0308'; g.beginPath(); g.arc(p.x, p.y, 2.4, 0, TAU); g.fill(); g.fillStyle = '#eadfcf'; g.beginPath(); g.arc(p.x, p.y, 1.4, 0, TAU); g.fill(); }
    // upper body
    g.save(); g.translate(up.px + up.dx, up.py + up.dy); g.rotate(up.a); g.translate(-up.px, -up.py); cut(0); drawFig(g, V, v.color, vf, v.cos, v); g.restore();
    if (t > 1.0) { const tx = V[1].x + (V[2].x - V[1].x) * .84, p = rotP(tx, yC - 1, up.px, up.py, up.a, up.dx, up.dy); g.fillStyle = '#8a0d18'; g.beginPath(); g.arc(p.x, p.y, 5, 0, TAU); g.fill(); g.fillStyle = '#3a0308'; g.beginPath(); g.arc(p.x, p.y, 2.4, 0, TAU); g.fill(); g.fillStyle = '#eadfcf'; g.beginPath(); g.arc(p.x, p.y, 1.4, 0, TAU); g.fill();
      if (t > 1.4) for (let k = 0; k < 2; k++) { const ch = chainGet('gu' + c.v + k, 11 - k * 3, 4, p.x, p.y, 0, 1); chainStep(ch, p.x + k * 2, p.y, 1 / 60); drawGutsChain(g, ch.p, k * 2); } }
    if (t > .97 && t < 1.35) { g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,60,60,' + (1 - sg(t, 1.2, 1.35)) + ')'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(c.x - 14, yC); g.lineTo(c.x + 14, yC); g.stroke(); g.restore(); }
  },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k], vf = -c.f;
    if (t < this.conv) { if (t < 1.0) { const J = pz(vDazed(c, t)); drawFig(g, J, v.color, vf, v.cos, v); } else this.drawHalves(g, c, t, v, vf); }
    const K = this.kPose(c, t); drawFig(g, K.J, k.color, c.f, k.cos, null); drawBlade(g, c, K.J[6].x, K.J[6].y, K.a);
    if (t > .9 && t < 1.06) { const n = { x: K.J[1].x, y: K.J[1].y + 3 }, a0 = aW(c.f, -2.5), a1 = K.a; g.save(); g.strokeStyle = 'rgba(230,236,244,.5)'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.arc(n.x, n.y, 60, Math.min(a0, a1), Math.max(a0, a1)); g.stroke(); g.restore(); }
  },
  fx(c, t, dt) {
    if (t > 1.35 && t < this.conv) {
      const { V, yC, up, lg } = this.xf(c, t), k = 1 - sg(t, 1.35, 2.6);
      const pu = rotP(V[1].x + (V[2].x - V[1].x) * .84, yC, up.px, up.py, up.a, up.dx, up.dy), pl = rotP(V[2].x, yC, lg.px, lg.py, lg.a);
      stream(pu.x, pu.y, up.a + Math.PI / 2, .5, 130 * k + 8, 120, 480, dt); stream(pl.x, pl.y, lg.a - Math.PI / 2, .45, 150 * k + 8, 200, 600, dt);
    }
    if (t > 2.9 && t < 3.3) { const K = this.kPose(c, t); stream(K.J[6].x + Math.cos(K.a) * 40, K.J[6].y + Math.sin(K.a) * 40, K.a, .3, 40, 200, 500, dt); }
  },
  ev: [
    [.95, (c, H) => { const V = CMOVES.halve.base(c); gush(c.x, V[2].y - 4, c.f > 0 ? 0 : Math.PI, .25, 18, 300, 800, 2.2); if (H) { snd('slash'); addShake(14); G.flash = .22; G.flashCol = '#ffffff'; } }],
    [1.35, (c, H) => { const V = CMOVES.halve.base(c); gush(c.x, V[2].y - 4, -Math.PI / 2, 1.4, 40, 150, 650); mistAt(c.x, V[2].y - 4, 3, 8); if (H) { snd('smash'); snd('die'); addShake(20); G.finBanner = { text: 'HALVED', col: '#ff3b3b', t: 0 }; addDecal(c.x, c.y + 1, 20, BLOOD, .92, 0, 1.5); addDecal(c.x + c.f * 30, c.y + 1, 12, '#7a0c16', .9, 0, 1); } }],
    [2.7, (c, H) => { if (!H) return; const M = CMOVES.halve, { V, up, lg } = M.xf(c, 2.7); cineRag(c, V, 1, r => { const P = r.pts; for (let i = 0; i < 20; i++) { const q = i < 12 ? rotP(P[i].x, P[i].y, up.px, up.py, up.a, up.dx, up.dy) : rotP(P[i].x, P[i].y, lg.px, lg.py, lg.a); P[i].x = P[i].px = q.x; P[i].y = P[i].py = q.y; } r.guts = 1; }); }],
  ],
};
// 3. JAW BREAKER --------------------------------------------------
CMOVES.jaw = {
  off: 28, dur: 4.6, conv: 3.45, remains: 1,
  vPose(c, t) {
    const s1 = ez(sg(t, .4, .85)), s2 = ez(sg(t, 1.15, 1.7)), o = vKneel(c, t, s1);
    o.head = [0, -13 + 2 * s2]; o.lean = (o.lean || 0) - 2 * s2;
    let J = pz(o);
    if (t >= 2.6) J = rotJ(J, J[9].x, c.y - 1, -c.f * 1.4 * ez(sg(t, 2.65, 3.3)));
    return J;
  },
  jaw(c, t, V, K) {   // where the jaw is: on the face, in the killer's hand, or flying
    const vf = -c.f, hx = V[0].x, hy = V[0].y, pull = ez(sg(t, 1.15, 1.7));
    if (t < 1.7) return { x: hx, y: hy + 1 + pull * 5 + (t > 1.15 ? Math.sin(t * 57) * pull : 0), a: 0 };
    if (t < 1.85) return { x: K[4].x, y: K[4].y + 4, a: -c.f * .6 };
    const T = t - 1.85, K0 = this.kPose(c, 1.85, this.vPose(c, 1.85)).J, j0 = { x: K0[4].x, y: K0[4].y + 4 }, gy = c.y - 4;
    let x = j0.x - c.f * 230 * T, y = j0.y - 360 * T + 900 * T * T, a = -c.f * (0.6 + T * 14);
    const tl = (360 + Math.sqrt(360 * 360 + 4 * 900 * Math.max(0, gy - j0.y))) / 1800;
    if (T > tl) { x = j0.x - c.f * 230 * tl; y = gy; a = -c.f * (0.6 + tl * 14); }
    return { x, y, a };
  },
  kPose(c, t, V) {
    const f = c.f, o = kBase(c, t), n = neckOf(o), jawP = { x: V[0].x - f * 4, y: V[0].y + 8 };
    let hb = [n.x - 3 * f, n.y + 22];
    const r1 = ez(sg(t, .75, 1.15)), pull = ez(sg(t, 1.15, 1.7)), fl = ez(sg(t, 1.7, 1.95));
    if (t < 1.7) hb = [lrp(hb[0], jawP.x, r1), lrp(hb[1], jawP.y + pull * 6, r1)];
    else hb = [lrp(jawP.x, n.x - 14 * f, fl), lrp(jawP.y + 6, n.y - 10, fl)];
    if (t > 1.95) { const back = ez(sg(t, 1.95, 2.4)); hb = [lrp(n.x - 14 * f, n.x - 3 * f, back), lrp(n.y - 10, n.y + 22, back)]; }
    o.lean = -2 * pull;
    let hf = [n.x + 6 * f, n.y + 20], ga = aW(f, .5);
    const jam = ez(sg(t, 2.0, 2.45)), under = { x: V[0].x - f * 1, y: V[0].y + 15 };
    if (jam > 0) { hf = [lrp(hf[0], under.x - f * 6, jam), lrp(hf[1], under.y + 6, jam)]; ga = lrp(aW(f, .5), aW(f, -1.35), jam); }
    if (t > 2.55) { const kick = Math.max(0, 1 - (t - 2.55) * 5); ga = aW(f, -1.35 - kick * .5); hf = [under.x - f * 6 - f * kick * 4, under.y + 6 + kick * 3]; const away = ez(sg(t, 2.9, 3.4)); hf = [lrp(hf[0], n.x + 8 * f, away), lrp(hf[1], n.y + 16, away)]; ga = lrp(ga, aW(f, .4), away); }
    o.hB = hb; o.hF = hf; return { J: pz(o), ga };
  },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k], vf = -c.f, V = this.vPose(c, t), K = this.kPose(c, t, V);
    const jw = this.jaw(c, t, V, K.J);
    if (t < this.conv) {
      drawFig(g, V, v.color, vf, v.cos, v, true);
      const ang = headFrame(V[0].x, V[0].y, V[1].x, V[1].y), mode = t < 1.7 ? 'nojaw' : t < 2.55 ? 'nojaw' : 'top';
      drawCHead(g, V[0].x, V[0].y, ang, v.color, mode === 'top' ? null : v.cos, vf, mode, t);
    }
    drawJaw(g, jw.x, jw.y, jw.a, v.color, vf, t < 1.15);
    drawFig(g, K.J, k.color, c.f, k.cos, null); drawGun(g, c, K.J[6].x, K.J[6].y, K.ga);
    if (t > 2.55 && t < 2.68) { const V0 = this.vPose(c, 2.55); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, V0[0].x, V0[0].y + 10, 40, '#ffd080', 1 - (t - 2.55) * 7); g.strokeStyle = 'rgba(255,230,180,' + (1 - (t - 2.55) * 7) + ')'; g.lineWidth = 2; g.beginPath(); g.moveTo(V0[0].x, V0[0].y + 8); g.lineTo(V0[0].x + c.f * 30, V0[0].y - 420); g.stroke(); g.restore(); }
  },
  remains(g, c) { const v = G.players[c.v], jw = this.jaw(c, 9, this.vPose(c, 9), this.kPose(c, 9, this.vPose(c, 9)).J); drawJaw(g, jw.x, jw.y, jw.a, v.color, -c.f); },
  fx(c, t, dt) {
    const V = this.vPose(c, t);
    if (t > 1.4 && t < 1.7) stream(V[0].x, V[0].y + 9, Math.PI / 2, .4, 25, 20, 80, dt);
    if (t > 1.7 && t < 2.55) { stream(V[0].x - c.f * 3, V[0].y + 4, Math.PI / 2 - c.f * .4, .5, 55, 60, 260, dt); }
    if (t > 2.6 && t < this.conv) { const a = Math.atan2(V[0].y - V[1].y, V[0].x - V[1].x); stream(V[0].x, V[0].y, a, .4, 80 * (1 - sg(t, 2.6, 3.4)) + 10, 120, 420, dt); }
    if (t > 1.85 && t < 2.6) { const K = this.kPose(c, t, V), jw = this.jaw(c, t, V, K.J); if (Math.random() < dt * 30) bloodDrop(jw.x, jw.y, rand(-30, 30), rand(-20, 30), rand(1.2, 2.4)); }
  },
  ev: [
    [1.15, (c, H) => { if (H) snd('punch'); }],
    [1.7, (c, H) => { const V = CMOVES.jaw.vPose(c, 1.7); gush(V[0].x, V[0].y + 6, Math.PI / 2 - c.f * .6, .7, 34, 120, 500); mistAt(V[0].x, V[0].y + 6, 2, 7); if (H) { snd('smash'); addShake(18); } }],
    [2.55, (c, H) => { const V = CMOVES.jaw.vPose(c, 2.55); gush(V[0].x, V[0].y - 6, -Math.PI / 2 + c.f * .1, .55, 60, 300, 900); chunks(V[0].x, V[0].y - 6, 18, -Math.PI / 2, .6, BRAIN); mistAt(V[0].x, V[0].y - 8, 4, 9); if (H) { snd('shot', 1.4); snd('boom', .5); addShake(28); G.flash = .5; G.flashCol = '#ffe0b0'; G.finBanner = { text: 'JAW BREAKER', col: '#ff3b3b', t: 0 }; addDecal(c.x, c.y + 1, 16, BLOOD, .92, 0, 1.3); } }],
    [3.45, (c, H) => { if (!H) return; const V = CMOVES.jaw.vPose(c, 3.45); cineRag(c, V, 0, r => { r.noHead = 1; }); }],
  ],
};
// 4. CLEAVED -----------------------------------------------------
CMOVES.cleave = {
  off: 40, dur: 4.1, conv: 99, remains: 1,
  base(c) { return pz(Object.assign(vDazed(c, 1.1), { lean: 0, head: [0, -13] })); },
  halfX(c, t, side) { const s = sg(t, 1.4, 2.4), px = c.x + side * 9; return { px, py: c.y, a: side * ez(s) * 1.5, dx: side * s * 5 }; },
  kPose(c, t) {
    const f = c.f, o = kBase(c, t), n = neckOf(o); let hand = [n.x + 4 * f, n.y + 22], a = .9;
    const up = ez(sg(t, .45, 1.0)), chop = ez(sg(t, 1.0, 1.1)), rec = ez(sg(t, 1.6, 2.4));
    if (up > 0) { hand = [lrp(hand[0], n.x + 2 * f, up), lrp(hand[1], n.y - 26, up)]; a = lrp(.9, -1.95, up); }
    if (chop > 0) { hand = [lrp(n.x + 2 * f, n.x + 20 * f, chop), lrp(n.y - 26, n.y + 14, chop)]; a = lrp(-1.95, .75, chop); o.crouch = 8 * chop; }
    if (rec > 0) { hand = [lrp(n.x + 20 * f, n.x + 6 * f, rec), lrp(n.y + 14, n.y + 20, rec)]; a = lrp(.75, 1.1, rec); o.crouch = 8 * (1 - rec); }
    o.hF = hand; o.hB = chop > 0 ? [n.x + 12 * f, n.y + 10] : [n.x - 4 * f, n.y + 22]; return { J: pz(o), a: aW(f, a) };
  },
  drawHalf(g, c, t, side, v) {
    const V = this.base(c), X = this.halfX(c, t, side), vf = -c.f;
    g.save(); g.translate(X.px + X.dx, X.py); g.rotate(X.a); g.translate(-X.px, -X.py);
    g.beginPath(); g.rect(side < 0 ? c.x - 400 : c.x, c.y - 400, 400, 420); g.clip();
    drawFig(g, V, v.color, vf, v.cos, v, true); drawCHead(g, V[0].x, V[0].y, 0, v.color, v.cos, vf, 'full');
    if (t > 1.1) {   // the cut face: blood, brain in the skull, vertebrae down the middle
      g.fillStyle = '#8a0d18'; g.fillRect(c.x - 1.6, V[0].y - 11, 3.2, V[2].y - V[0].y + 13);
      g.fillStyle = '#e3a0a8'; g.beginPath(); g.ellipse(c.x, V[0].y - 1, 2.6, 7.5, 0, 0, TAU); g.fill(); g.strokeStyle = '#b86a76'; g.lineWidth = .6; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(c.x - 1.8, V[0].y - 1 + i * 3.5); g.quadraticCurveTo(c.x, V[0].y + i * 3.5, c.x + 1.8, V[0].y - 1 + i * 3.5); g.stroke(); }
      g.fillStyle = '#eadfcf'; for (let y = V[1].y; y < V[2].y; y += 3.6) g.fillRect(c.x - 1.1, y, 2.2, 2.4);
      g.fillStyle = '#5e0710'; g.fillRect(c.x - .6, V[2].y, 1.2, 6);
    }
    g.restore();
  },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k], vf = -c.f;
    if (t < 1.1) { const J = pz(vDazed(c, t)); drawFig(g, J, v.color, vf, v.cos, v); }
    else { this.drawHalf(g, c, t, -1, v); this.drawHalf(g, c, t, 1, v); if (t < 1.4) { const V = this.base(c); g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,60,60,' + (1 - sg(t, 1.25, 1.4)) + ')'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(c.x, V[0].y - 14); g.lineTo(c.x, V[2].y + 4); g.stroke(); g.restore(); } }
    if (!c.done) { const K = this.kPose(c, t); drawFig(g, K.J, k.color, c.f, k.cos, null); drawBlade(g, c, K.J[6].x, K.J[6].y, K.a); }
  },
  remains(g, c) { const v = G.players[c.v]; this.drawHalf(g, c, 9, -1, v); this.drawHalf(g, c, 9, 1, v); },
  fx(c, t, dt) {
    if (t > 1.4 && t < 3.2) { const V = this.base(c), k = 1 - sg(t, 1.4, 3.2);
      for (const side of [-1, 1]) { const X = this.halfX(c, t, side), p = rotP(c.x, (V[1].y + V[2].y) / 2, X.px, X.py, X.a, X.dx); stream(p.x, p.y, -Math.PI / 2 - side * .5 + X.a * .3, .5, 70 * k + 6, 100, 420, dt); const ph = rotP(c.x, V[0].y, X.px, X.py, X.a, X.dx); stream(ph.x, ph.y, -Math.PI / 2 - side * .6, .4, 30 * k, 80, 300, dt); } }
  },
  ev: [
    [1.05, (c, H) => { const V = CMOVES.cleave.base(c); gush(c.x, V[0].y, -Math.PI / 2, 1.2, 30, 200, 700); if (H) { snd('slash'); snd('smash'); addShake(20); G.flash = .3; G.flashCol = '#ffffff'; } }],
    [1.4, (c, H) => { const V = CMOVES.cleave.base(c); gush(c.x, (V[1].y + V[2].y) / 2, -Math.PI / 2, 1.5, 50, 150, 600); mistAt(c.x, V[1].y, 4, 9); chunks(c.x, V[0].y, 6, -Math.PI / 2, 1, BRAIN); if (H) { snd('die'); addShake(16); G.finBanner = { text: 'CLEAVED', col: '#ff3b3b', t: 0 }; addDecal(c.x, c.y + 1, 22, BLOOD, .92, 0, 1.6); addDecal(c.x - 40, c.y + 1, 12, '#7a0c16', .9, 0, 1); addDecal(c.x + 40, c.y + 1, 12, '#7a0c16', .9, 0, 1); } }],
  ],
};
// 5. HEART RIPPER ------------------------------------------------
CMOVES.heart = {
  off: 30, dur: 4.1, conv: 2.85,
  vPose(c, t) {
    const o = vDazed(c, t), vf = -c.f, hit = sg(t, .9, 1.0) * (1 - sg(t, 1.0, 1.5)), conv = t > .95 && t < 1.5 ? Math.sin(t * 47) * 1.5 : 0;
    o.lean = (o.lean || 0) - 5 * hit + conv; o.head = [-3 * hit + conv, -12.4];
    let J = pz(o);
    if (t > 2.2) J = rotJ(J, c.x, c.y, c.f * 1.5 * ez(sg(t, 2.2, 2.85)));
    return J;
  },
  chest(V) { return { x: V[1].x + (V[2].x - V[1].x) * .33, y: V[1].y + (V[2].y - V[1].y) * .33 }; },
  kPose(c, t, V) {
    const f = c.f, o = kBase(c, t), n = neckOf(o), ch = this.chest(V); let hand = [n.x + 4 * f, n.y + 22];
    const back = ez(sg(t, .55, .85)), pun = ez(sg(t, .85, .95)), out = ez(sg(t, 1.5, 1.9)), crush = sg(t, 2.95, 3.15), drop = ez(sg(t, 3.4, 3.9));
    if (back > 0) hand = [lrp(hand[0], n.x - 10 * f, back), lrp(hand[1], n.y + 10, back)];
    if (pun > 0) { hand = [lrp(n.x - 10 * f, ch.x + 3 * f, pun), lrp(n.y + 10, ch.y, pun)]; o.lean = 4 * pun; }
    if (t > .95 && t < 1.5) hand = [ch.x + 3 * f + Math.sin(t * 40), ch.y];
    if (out > 0) { const c0 = this.chest(this.vPose(c, 1.5)); hand = [lrp(c0.x, n.x + 18 * f, out), lrp(c0.y, n.y - 18, out)]; o.lean = 4 - 6 * out; }
    if (t > 1.9) { hand = [n.x + 18 * f + Math.sin(t * 6) * .8, n.y - 18]; o.lean = -2; if (crush > 0) hand[1] += Math.sin(crush * Math.PI) * 3; }
    if (drop > 0) { hand = [lrp(hand[0], n.x + 4 * f, drop), lrp(hand[1], n.y + 22, drop)]; o.lean = -2 * (1 - drop); }
    o.hF = hand; o.hB = [n.x - 4 * f, n.y + 22]; return pz(o);
  },
  beat(t) { return 1 + .2 * Math.pow(Math.max(0, Math.sin(t * 8.5)), 6); },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k], vf = -c.f, V = this.vPose(c, t);
    if (t < this.conv) {
      drawFig(g, V, v.color, vf, v.cos, v);
      if (t > .92) { const h = this.chest(V); g.fillStyle = '#5e0710'; g.beginPath(); g.arc(h.x, h.y, 4.6, 0, TAU); g.fill(); g.fillStyle = '#9c101c'; for (let j = 0; j < 6; j++) { const an = j * 1.05; g.beginPath(); g.arc(h.x + Math.cos(an) * 4.2, h.y + Math.sin(an) * 4.2, 1.5, 0, TAU); g.fill(); } g.fillStyle = '#1a0204'; g.beginPath(); g.arc(h.x, h.y, 2.4, 0, TAU); g.fill(); }
    }
    const K = this.kPose(c, t, V); drawFig(g, K, k.color, c.f, k.cos, null);
    if (t > 1.5 && t < 3.15) {
      const H = { x: K[6].x + c.f * 2, y: K[6].y - 3 }, cr = sg(t, 2.95, 3.15);
      if (t < 1.88 && t < this.conv) { const h = this.chest(V), s = 1 - sg(t, 1.5, 1.88); g.strokeStyle = 'rgba(140,10,20,' + s + ')'; g.lineWidth = 1.6 * s + .4; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(h.x, h.y + i * 2); g.quadraticCurveTo((h.x + H.x) / 2, (h.y + H.y) / 2 + 8 * s, H.x, H.y + i); g.stroke(); } }
      drawHeart(g, H.x, H.y, .95 * this.beat(t), 1 + cr * .7, 1 - cr * .75);
      g.fillStyle = k.color; g.beginPath(); g.arc(K[6].x, K[6].y + 2, 3.2, 0, TAU); g.fill();
    }
  },
  fx(c, t, dt) {
    const V = this.vPose(c, t), h = this.chest(V);
    if (t > .95 && t < 1.5) stream(h.x, h.y, Math.PI / 2, .5, 35, 30, 120, dt);
    if (t > 1.5 && t < this.conv) stream(h.x, h.y, Math.PI / 2 - c.f * .3, .5, 70 * (1 - sg(t, 1.5, 2.85)) + 8, 60, 260, dt);
    if (t > 1.9 && t < 2.95) { const K = this.kPose(c, t, V), b = Math.sin(t * 8.5); if (b > .97) gush(K[6].x + c.f * 3, K[6].y - 11, -Math.PI / 2, .5, 3, 120, 300, 2); if (Math.random() < dt * 20) bloodDrop(K[6].x, K[6].y + 4, rand(-15, 15), 0, rand(1.2, 2.2)); }
    if (t > 3.15 && t < 3.9) { const K = this.kPose(c, t, V); stream(K[6].x, K[6].y + 3, Math.PI / 2, .3, 30, 10, 60, dt); }
  },
  ev: [
    [.9, (c, H) => { const V = CMOVES.heart.vPose(c, .9), h = CMOVES.heart.chest(V); gush(h.x, h.y, c.f > 0 ? 0 : Math.PI, .45, 44, 250, 700); mistAt(h.x + c.f * 8, h.y, 3, 8); if (H) { snd('punch'); snd('boom', .3); addShake(16); G.flash = .25; G.flashCol = '#a0101c'; } }],
    [1.5, (c, H) => { const V = CMOVES.heart.vPose(c, 1.5), h = CMOVES.heart.chest(V); gush(h.x, h.y, c.f > 0 ? Math.PI : 0, .6, 30, 150, 450); if (H) { snd('die'); addShake(10); } }],
    [1.9, (c, H) => { if (H) G.finBanner = { text: 'HEART RIPPER', col: '#ff3b3b', t: 0 }; }],
    [2.85, (c, H) => { if (!H) return; const V = CMOVES.heart.vPose(c, 2.85); cineRag(c, V, 10, r => { r.hole = 1; }); }],
    [3.05, (c, H) => { const M = CMOVES.heart, K = M.kPose(c, 3.05, M.vPose(c, 3.05)); gush(K[6].x, K[6].y - 3, -Math.PI / 2, 1.6, 50, 150, 600); mistAt(K[6].x, K[6].y - 3, 3, 7); chunks(K[6].x, K[6].y - 3, 6, -Math.PI / 2, 1.2, ['#8a0d18', '#5e0a12', '#c8323e']); if (H) { snd('smash'); addShake(22); addDecal(K[6].x, c.y + 1, 12, BLOOD, .92, 0, 1.2); } }],
  ],
};
// 6. CURB STOMP --------------------------------------------------
CMOVES.stomp = {
  off: 50, dur: 3.9, conv: 2.75,
  lying(c) {   // on the back, head toward the killer
    const f = c.f, x = c.x, y = c.y, P = (dx, dy) => ({ x: x + dx * f, y: y + dy });
    return [P(-38, -10), P(-25, -6), P(0, -5), P(-21, -15), P(-12, -21), P(-18, 4), P(-6, 2), P(18, -9), P(36, -3), P(19, -3), P(37, -2)];
  },
  vPose(c, t) {
    const down = ez(sg(t, .45, .85)), S = pz(vDazed(c, t)); if (down <= 0) return S;
    const L = this.lying(c); return lerpJ(S, L, down);
  },
  head(c) { return this.lying(c)[0]; },
  kPose(c, t) {
    const f = c.f, o = kBase(c, t), H = this.head(c);
    const kick = Math.sin(Math.PI * sg(t, .45, .62)), lift = ez(sg(t, .9, 1.4)), st = ez(sg(t, 1.4, 1.47)), lift2 = Math.sin(Math.PI * sg(t, 1.95, 2.25)), back = ez(sg(t, 2.5, 3.1));
    let foot = [o.x + 9 * f, o.y];
    if (kick > 0) foot = [o.x + (9 + 22 * kick) * f, o.y - 14 * kick];
    if (lift > 0) { foot = [lrp(o.x + 9 * f, H.x, lift), lrp(o.y, o.y - 44, lift)]; o.lean = -4 * lift; o.crouch = -2 * lift; }
    if (st > 0) { foot = [H.x, lrp(o.y - 44, H.y + 4, st)]; o.lean = lrp(-4, 3, st); o.crouch = lrp(-2, 6, st); }
    if (t > 1.47) { foot = [H.x + Math.sin(t * 30) * 2.5 * (t < 1.95 ? 1 : 0), c.y - 3 - lift2 * 30]; o.lean = 3 - lift2 * 6; o.crouch = 6 - lift2 * 7; }
    if (back > 0) { foot = [lrp(H.x, o.x + 9 * f, back), c.y - Math.sin(back * Math.PI) * 10]; o.lean = 3 * (1 - back); o.crouch = 6 * (1 - back); }
    o.fF = foot; const n = neckOf(o); o.hB = [n.x - 12 * f, n.y + 14]; o.hF = [n.x + 10 * f, n.y + 16];
    return pz(o);
  },
  draw(g, c, t) {
    const v = G.players[c.v], k = G.players[c.k], vf = -c.f, V = this.vPose(c, t);
    if (t < this.conv) {
      drawFig(g, V, v.color, vf, v.cos, v, true);
      if (t < 1.47) drawCHead(g, V[0].x, V[0].y, headFrame(V[0].x, V[0].y, V[1].x, V[1].y), v.color, v.cos, vf, 'full');
      else if (t < 1.62) drawCHead(g, V[0].x, c.y - 4, 0, v.color, null, vf, 'squash');
    }
    drawFig(g, this.kPose(c, t), k.color, c.f, k.cos, null);
  },
  fx(c, t, dt) {
    const H = this.head(c);
    if (t > 1.5 && t < this.conv) { const L = this.lying(c); stream(L[1].x - c.f * 4, L[1].y, Math.PI / 2 + c.f * .2, .6, 45 * (1 - sg(t, 1.5, 2.75)) + 6, 40, 200, dt); }
    if (t > 1.47 && t < 1.95 && Math.random() < dt * 30) bloodDrop(H.x + rand(-10, 10), c.y - 4, rand(-180, 180), rand(-120, -40), rand(1.4, 2.6));
  },
  ev: [
    [.55, (c, H) => { if (H) { snd('punch'); addShake(8); } }],
    [.85, (c, H) => { if (H) { snd('hurt'); addShake(6); } }],
    [1.47, (c, H) => { const h = CMOVES.stomp.head(c); for (const s of [-1, 1]) gush(h.x, c.y - 5, s > 0 ? -.25 : Math.PI + .25, .35, 32, 250, 800); gush(h.x, c.y - 5, -Math.PI / 2, .8, 20, 150, 500); chunks(h.x, c.y - 6, 18, -Math.PI / 2, 1.4, BRAIN); mistAt(h.x, c.y - 6, 4, 8); if (H) { snd('smash'); snd('boom', .6); addShake(30); G.flash = .45; G.flashCol = '#a0101c'; G.finBanner = { text: 'CURB STOMP', col: '#ff3b3b', t: 0 }; addDecal(h.x, c.y + 1, 24, BLOOD, .94, 0, 1.6); addDecal(h.x - 36, c.y + 1, 13, '#7a0c16', .9, Math.PI, 1.2); addDecal(h.x + 36, c.y + 1, 13, '#7a0c16', .9, 0, 1.2); } }],
    [2.25, (c, H) => { const h = CMOVES.stomp.head(c); gush(h.x, c.y - 4, -Math.PI / 2, 1.3, 26, 150, 500); chunks(h.x, c.y - 5, 6, -Math.PI / 2, 1.3, BRAIN); if (H) { snd('smash'); addShake(18); } }],
    [2.75, (c, H) => { if (!H) return; cineRag(c, CMOVES.stomp.lying(c), 0, r => { r.noHead = 1; }); }],
  ],
};
const MOVE_IDS = ['spine', 'halve', 'jaw', 'cleave', 'heart', 'stomp'];
CUTS[10] = [];   // a body in one piece (heart ripped out)

// the finishers you can buy: the old effects now play after a cutscene too
FINISHERS.push(
  { n: 'Spine Rip', p: 0, cine: 'spine', d: (x, y) => f3sphere(x, y, 40, 300, '#9c101c', { g: 900 }) },
  { n: 'Halved', p: 400, cine: 'halve', d: (x, y) => f3sphere(x, y, 40, 300, '#9c101c', { g: 900 }) },
  { n: 'Jaw Breaker', p: 600, cine: 'jaw', d: (x, y) => f3sphere(x, y, 40, 300, '#9c101c', { g: 900 }) },
  { n: 'Cleaved', p: 500, cine: 'cleave', d: (x, y) => f3sphere(x, y, 40, 300, '#9c101c', { g: 900 }) },
  { n: 'Heart Ripper', p: 550, cine: 'heart', d: (x, y) => f3sphere(x, y, 40, 300, '#9c101c', { g: 900 }) },
  { n: 'Curb Stomp', p: 350, cine: 'stomp', d: (x, y) => f3sphere(x, y, 40, 300, '#9c101c', { g: 900 }) },
);
const _ownsOld = owns; owns = function (kind, id) { if (kind === 'fin' && FINISHERS[id - 1] && FINISHERS[id - 1].p === 0) return true; return _ownsOld(kind, id); };
// everyone gets the free one equipped once
if (!PROF.cineGift) { PROF.cineGift = 1; try { for (const s of SET.slots) if (s.mode !== 'cpu' && s.cos && !(s.cos[3] > 0)) s.cos[3] = 13; saveSet(); } catch (e) { } saveProf(); }

// ---------- starting, running and ending a cutscene ----------
function cineMoveFor(id) { const F = FINISHERS[id - 1]; if (!F) return null; return F.cine || MOVE_IDS[(id - 1) % MOVE_IDS.length]; }
function cineStart(v, killer, o) {
  if (!killer || !killer.cos || !(killer.cos[3] > 0) || G.attract || G.mode === 'boss' || G.mode === 'tag' || G.cine && !G.cine.done) return false;
  if (!killer.alive || killer.titan || v.titan || o.fell || G.players.some(q => q.alive && q !== killer)) return false;
  const mv = cineMoveFor(killer.cos[3]), M = CMOVES[mv]; if (!M) return false;
  const gb = groundBelow(v.x, v.y - 4, 500); if (!gb) return false; const y = gb.y;
  const okAt = (x) => { const s = groundBelow(x, y - 4, 14); return s && Math.abs(s.y - y) < 6; };
  let f = sgn(v.x - killer.x) || killer.face || 1;
  const fits = f => okAt(v.x - f * M.off) && (mv !== 'stomp' || okAt(v.x + f * 36)) && okAt(v.x);
  if (!fits(f)) { f = -f; if (!fits(f)) return false; }
  const wid = killer.weapon ? killer.weapon.id : null, isBlade = w => ['sword', 'blade', 'axe', 'katana', 'scythe'].includes(w), gunOk = killer.weapon && killer.weapon.kind !== 'melee' && killer.weapon.kind !== 'throw';
  G.cine = { id: (Math.random() * 1e9) | 0, mv, fin: killer.cos[3], k: G.players.indexOf(killer), v: G.players.indexOf(v), t: 0, x: v.x, y, f, kx: v.x - f * M.off, kx0: killer.x, ky0: killer.grounded ? killer.y : Math.min(killer.y, y), blade: isBlade(wid) ? wid : 'katana', gun: wid === 'revolver' ? 'revolver' : 'pistol', done: 0 };
  G.slow = 0; G.killcam = null; v.x = G.cine.x; v.vx = v.vy = 0;
  killer.spawnInv = Math.max(killer.spawnInv || 0, 1);
  if (typeof snd === 'function') snd('slash');
  return true;
}
let CINE_L = { id: -1, t: 0, ev: 0 };
function cineTick(rdt) {
  const c = G.cine; if (!c || !G.map) return;
  const M = CMOVES[c.mv], H = !(NET.role === 'client' && NET.started); if (!M) { if (H) G.cine = null; return; }
  if (CINE_L.id !== c.id) CINE_L = { id: c.id, t: c.t, ev: 0, done: 0 };
  if (c.done) return;
  const t0 = CINE_L.t; CINE_L.t += rdt; if (!H && Math.abs(CINE_L.t - c.t) > .25) CINE_L.t = c.t; const t = CINE_L.t;
  if (H) c.t = t;
  // events cross once per screen; the host side also plays the sound, shake and banner for everyone
  while (CINE_L.ev < M.ev.length && M.ev[CINE_L.ev][0] <= t) { const e = M.ev[CINE_L.ev]; CINE_L.ev++; if (e[0] >= t0 - .3) e[1](c, H); }
  if (M.fx) M.fx(c, t, rdt);
  if (H) {
    const k = G.players[c.k];
    if (!k || !k.alive) { G.cine = null; return; }
    const kp = kPos(c, Math.min(t, M.dur)); k.x = kp.x; k.y = kp.y; k.vx = 0; k.vy = 0; k.grounded = true; k.face = c.f; k.cool = Math.max(k.cool || 0, .3); k.spawnInv = Math.max(k.spawnInv || 0, .3); k.weapon && (k.charge = 0);
    if (t >= M.dur) {
      if (c.fin <= FINISHERS.length) finisherFx(c.x, c.y - 46, c.fin, k.color);
      if (M.remains) c.done = 1; else G.cine = null;
    }
  }
}
function cineVictimRagAt(c) { return G.rags.find(r => r.pl === G.players[c.v] && r.cine === c.id); }
// turn the posed victim into a ragdoll in pieces (host)
function cineRag(c, J, cut, tweak) {
  const p = G.players[c.v]; if (!p) return;
  const rg = new Ragdoll(p, 0, 0, {}); rg.pts = J.map(q => ({ x: q.x, y: q.y, px: q.x, py: q.y }));
  rg.face = -c.f; rg.wounds = p.wounds ? p.wounds.slice() : null; rg.cine = c.id;
  makeGibs(rg, p, 0, 0, cut); for (const q of rg.pts) { q.px = q.x; q.py = q.y; }
  if (tweak) tweak(rg);
  G.rags.push(rg); if (G.rags.length > 14) G.rags.shift();
}
function drawCine(g) {
  const c = G.cine; if (!c) return; const M = CMOVES[c.mv]; if (!M) return;
  if (CINE_L.id !== c.id) CINE_L = { id: c.id, t: c.t, ev: 0 };
  const t = c.done ? 99 : CINE_L.t;
  g.save();
  if (c.done) { if (M.remains) M.remains(g, c); }
  else {
    // the killer dashing in leaves after-images
    const k = kPos(c, t); if (k.s > 0 && k.s < 1 && Math.abs(c.kx - c.kx0) > 120) { const kp = G.players[c.k]; for (let i = 1; i <= 2; i++) { g.globalAlpha = .18 / i; drawStick(g, pz(kBase(c, t - i * .05)), kp.color, { face: c.f }); } g.globalAlpha = 1; }
    M.draw(g, c, t);
  }
  g.restore();
}
function cineHidesPlayer(p) { const c = G.cine; return !!(c && !c.done && G.players[c.k] === p); }
// a tight close-up with letterbox bars
const _updCam = updateCamera;
updateCamera = function (rdt) {
  const c = G.cine; if (!c || c.done || !G.map) return _updCam(rdt);
  const t = CINE_L.id === c.id ? CINE_L.t : c.t, M = CMOVES[c.mv], k = kPos(c, Math.min(t, M.dur)), out = sg(t, M.dur - .5, M.dur);
  const tx = (k.x + c.x) / 2, ty = c.y - (c.mv === 'stomp' ? 30 : 52), tz = clamp(VH / 160, 2, 5) * (1 - out * .35) * (1 + sg(t, 1.0, M.dur - .6) * .12);
  const a = 1 - Math.exp(-rdt * (t < .3 ? 7 : 4.5)); G.cam.x += (tx - G.cam.x) * a; G.cam.y += (ty - G.cam.y) * a; G.cam.z += (tz - G.cam.z) * a;
};
function drawCineHUD(g) {
  const c = G.cine; if (!c || c.done) return; const t = CINE_L.id === c.id ? CINE_L.t : c.t, M = CMOVES[c.mv];
  const a = Math.min(1, t * 4, (M.dur - t) * 2.5); if (a <= 0) return; const h = VH * .1 * a;
  g.fillStyle = '#000'; g.fillRect(0, 0, VW, h); g.fillRect(0, VH - h, VW, h);
  const gr = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .3, VW / 2, VH / 2, Math.max(VW, VH) * .7); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(40,0,4,' + (.5 * a) + ')'); g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
}
