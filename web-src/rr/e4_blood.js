// ================================================================
//  REALISTIC BLOOD: hits are located on the exact body part, blood
//  sprays from that spot, kills only blow apart the part that was hit
//  (the stump keeps pumping), droplets stretch as they fly, splats
//  land as directional spatter that darkens and runs down walls.
//  Bullets are thin hot streaks, blades leave a steel motion smear.
// ================================================================
const BONE2W = [3, 0, 4, 5, 6, 7, 8, 9, 10, 11];          // BONES index -> WSEGS index
const SPURT = { bullet: .45, big: .7, pellet: .3, slash: .65, stab: .55, blunt: .12, blast: .4 };
const BLOOD_SH = ['#9c101c', '#8a0d18', '#760a14', '#620810', '#50060c', '#42050a'];   // fresh -> dried

// ---------- where on the body did it land? ----------
function _nearBone(J, x1, y1, x2, y2) {
  let best = 1e9, bi = 1, bt = .5;
  for (let k = 0; k < BONES.length; k++) {
    const [a, b] = BONES[k];
    if (k === 0) { const d = ptSegDist(J[0].x, J[0].y, x1, y1, x2, y2) - 7; if (d < best) { best = d; bi = 0; bt = .5; } continue; }
    for (let i = 0; i <= 6; i++) { const t = i / 6, x = J[a].x + (J[b].x - J[a].x) * t, y = J[a].y + (J[b].y - J[a].y) * t, d = ptSegDist(x, y, x1, y1, x2, y2); if (d < best) { best = d; bi = k; bt = t; } }
  }
  const [a, b] = BONES[bi], hx = bi === 0 ? J[0].x : J[a].x + (J[b].x - J[a].x) * bt, hy = bi === 0 ? J[0].y : J[a].y + (J[b].y - J[a].y) * bt;
  return { bone: bi, t: bt, x: hx, y: hy };
}
function hitLoc(p, o) {
  const J = p.joints; if (!J || !o) return null;
  if (o.path && o.path.length) {
    const P = o.path, B = P[P.length - 1], A = P.length > 1 ? P[P.length - 2] : [o.fx ?? B[0] - 30, B[1]];
    let dx = B[0] - A[0], dy = B[1] - A[1]; const d = Math.hypot(dx, dy); if (d < 1) return _nearBone(J, B[0] - 60, B[1], B[0] + 60, B[1]);
    dx /= d; dy /= d; return _nearBone(J, B[0] - dx * 40, B[1] - dy * 40, B[0] + dx * 90, B[1] + dy * 90);
  }
  const at = o.attacker;
  if (at && at.joints) {
    if (at.weapon && at.weapon.kind === 'melee' && at.bladeSeg) { const b = at.bladeSeg(); return _nearBone(J, b.hx, b.hy, b.tx, b.ty); }
    const foot = at.mv && at.mv.d && at.mv.d.limb === 'f', A = at.joints[foot ? 9 : 5], B = at.joints[foot ? 10 : 6];
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1; return _nearBone(J, A.x, A.y, B.x + dx / d * 26, B.y + dy / d * 26);
  }
  return null;
}

// ---------- spray at the hit spot ----------
bloodHit = function (p, dmg, kx, ky, hit) {
  if (!p || dmg < 3) return; const fx = SET.fx ? 1 : .5, n = Math.round(clamp(dmg / 1.6, 5, 30) * fx);
  const x = hit ? hit.x : p.x, y = hit ? hit.y : p.y - 48, kl = Math.hypot(kx, ky), ux = kl ? kx / kl : -p.face, uy = kl ? ky / kl : 0;
  paint(x, y, ux, uy - .25, BLOOD, n);                                 // exit spray, carried along with the hit
  paint(x, y, -ux * .6, -uy * .6 - .7, BLOOD, Math.max(1, Math.round(n * .28)));   // back-spatter toward the attacker
  part(x, y, ux * 70, uy * 70 - 15, .5, 4 + Math.min(10, dmg * .12), '#7a0a12', 'mist', { grow: 14 + Math.min(20, dmg * .25), dr: 3.5 });
  if (dmg >= 25) { part(x + ux * 10, y + uy * 10, ux * 140, uy * 140 - 30, .6, 6, '#86101a', 'mist', { grow: 24, dr: 3 }); const gb = groundBelow(x, y, 200); if (gb) addDecal(x + ux * rand(10, 40), gb.y + 1, rand(6, 13), BLOOD, .92, 0, 1.2); }
};
// a blade hit flings a sheet of blood along the swing
function slashSpray(x, y, ang, dmg) {
  const n = Math.round(clamp(dmg / 2, 6, 22) * (SET.fx ? 1 : .5));
  for (let i = 0; i < n; i++) { const a = ang + rand(-.35, .35), s = rand(220, 760); part(x + rand(-4, 4), y + rand(-4, 4), Math.cos(a) * s, Math.sin(a) * s - rand(40, 160), rand(.5, 1), rand(1.6, 4.2), Math.random() < .3 ? '#7a0c16' : BLOOD, 'paint', { g: 1500, dr: .5 }); }
  part(x, y, Math.cos(ang) * 90, Math.sin(ang) * 90, .45, 6, '#7a0a12', 'mist', { grow: 20, dr: 3.5 });
}
// a kill only blows open the part that was hit
function cutBurst(x, y, kx, ky) {
  const fx = SET.fx ? 1 : .5, kl = Math.hypot(kx || 0, ky || 0) || 1, ux = (kx || 0) / kl, uy = (ky || 0) / kl;
  paint(x, y, ux, uy - .35, BLOOD, Math.round(34 * fx)); paint(x, y, -ux * .4, -.9, BLOOD, Math.round(12 * fx));
  for (let i = 0; i < 3; i++) part(x + rand(-6, 6), y + rand(-6, 6), ux * rand(40, 160), uy * rand(40, 160) - 30, rand(.5, .8), rand(6, 10), i ? '#7a0a12' : '#9c101c', 'mist', { grow: rand(22, 34), dr: 3 });
  debris(x, y, Math.round(5 * fx), '#5e0710', 3, 420);
  const gb = groundBelow(x, y, 300); if (gb) { addDecal(x + ux * 20, gb.y + 1, rand(14, 22), BLOOD, .92, 0, 1.4); addDecal(x + ux * rand(40, 90), gb.y + 1, rand(6, 11), '#7a0c16', .9, 0, 1); }
}

// ---------- partial dismemberment ----------
// glue joins the loose pieces back into a body: [pointA, pointB]
const GLUE = [[1, 2], [2, 4], [2, 8], [3, 12], [3, 16], [12, 16], [5, 6], [9, 10], [13, 14], [17, 18]];
const CUTS = [[[1, 2]], [[3, 12], [3, 16]], [[2, 4]], [[5, 6]], [[2, 8]], [[9, 10]], [[3, 12], [12, 16]], [[13, 14]], [[3, 16], [12, 16]], [[17, 18]]];
const BRACE = [[0, 3, 0], [3, 15, 31], [3, 19, 31], [2, 7, 19], [2, 11, 19], [0, 13, 34], [0, 17, 34]];
const _key = (a, b) => a < b ? a * 64 + b : b * 64 + a;
const _makeGibsFull = makeGibs;
makeGibs = function (rag, p, kx, ky, cut) {
  if (cut === undefined) return _makeGibsFull(rag, p, kx, ky);
  const J = rag.pts, P = piecesFromJoints(J), pts = [], cons = [];
  P.forEach(([x1, y1, x2, y2], k) => {
    const [ja, jb, h] = GIB_PIECES[k], A = J[h ? 0 : ja], B = J[h ? 0 : jb];
    pts.push({ x: x1, y: y1, px: x1 - (A.x - A.px), py: y1 - (A.y - A.py) }, { x: x2, y: y2, px: x2 - (B.x - B.px), py: y2 - (B.y - B.py) });
    cons.push([2 * k, 2 * k + 1, Math.max(4, Math.hypot(x2 - x1, y2 - y1))]);
  });
  const gone = new Set(CUTS[cut].map(([a, b]) => _key(a, b))), glue = GLUE.filter(([a, b]) => !gone.has(_key(a, b)));
  // which points still hang together
  const par = pts.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i])), uni = (a, b) => { par[find(a)] = find(b); };
  for (let k = 0; k < P.length; k++) uni(2 * k, 2 * k + 1);
  for (const [a, b] of glue) { uni(a, b); cons.push([a, b, Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y)]); }
  const soft = [];
  for (const [a, b, mn] of BRACE) if (find(a) === find(b)) { const d = Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y); if (mn) soft.push([a, b, mn]); else cons.push([a, b, d]); }
  // the severed part (smaller group) is flung with the hit
  const sizes = {}; for (let i = 0; i < pts.length; i++) { const r = find(i); sizes[r] = (sizes[r] || 0) + 1; }
  const main = Object.keys(sizes).reduce((m, r) => sizes[r] > sizes[m] ? r : m);
  const kick = Math.min(1400, Math.hypot(kx || 0, ky || 0)), kl = Math.hypot(kx || 0, ky || 0) || 1, spin = rand(-1, 1);
  for (let i = 0; i < pts.length; i++) if (String(find(i)) !== main) {
    const q = pts[i], s = (260 + kick * .45) * STEP, vx = ((kx || 0) / kl * s) + rand(-60, 60) * STEP, vy = ((ky || 0) / kl * s) - rand(220, 420) * STEP;
    q.px -= vx + (i % 2 ? spin : -spin) * 1.2; q.py -= vy;
  }
  rag.pts = pts; rag.cons = cons; rag.soft = soft; rag.gib = 1; rag.segs = GIB_SEGS; rag.cut = cut;
};
// every torn point of a ragdoll in pieces: all ends for a body blown apart, only the cut for a part taken off
function tornPts(r) {
  if (r.cut !== undefined && CUTS[r.cut]) { const o = []; for (const [a, b] of CUTS[r.cut]) o.push(a, b); return o; }
  const o = [1]; for (let i = 2; i < 20; i++) o.push(i); return o;
}
function gibGlued(r, a, b) { if (r.cut === undefined || !CUTS[r.cut]) return false; return !CUTS[r.cut].some(([x, y]) => x === a && y === b); }
// joints for the cosmetics, rebuilt from the pieces (a part that came off takes its sleeve away with it)
function gibJoints(r) {
  const P = r.pts, J = r._J || (r._J = Array.from({ length: 11 }, () => ({ x: 0, y: 0 }))), set = (i, q) => { J[i].x = q.x; J[i].y = q.y; };
  set(0, P[0]); set(1, P[2]); set(2, P[3]);
  const back = gibGlued(r, 2, 4), backF = back && gibGlued(r, 5, 6), front = gibGlued(r, 2, 8), frontF = front && gibGlued(r, 9, 10);
  set(3, back ? P[5] : P[2]); set(4, backF ? P[7] : back ? P[5] : P[2]); set(5, front ? P[9] : P[2]); set(6, frontF ? P[11] : front ? P[9] : P[2]);
  set(7, P[14]); set(8, P[15]); set(9, P[18]); set(10, P[19]);
  return J;
}
const WMAP = { '1,2': [2, 3], '0,0': [0, 0], '1,3': [4, 5], '3,4': [6, 7], '1,5': [8, 9], '5,6': [10, 11], '2,7': [12, 13], '7,8': [14, 15], '2,9': [16, 17], '9,10': [18, 19] };
function gibWounds(r) {
  const W = r.wounds || (r.pl && !r.pl.alive ? r.pl.wounds : null); if (!W || !W.length) return null;
  if (r._wSrc === W && r._wN === W.length) return r._wm;
  r._wSrc = W; r._wN = W.length; r._wm = W.map(w => { const m = WMAP[w.a + ',' + w.b] || [2, 3]; return Object.assign({}, w, { a: m[0], b: m[1] }); }); return r._wm;
}
drawGibs = function (g, r) {
  const col = r.burnt ? '#2a2422' : mix(r.col, '#000000', .12), P = r.pts, out = 'rgba(8,8,16,.92)', lw = 7.4, tw = 8.6, hr = 10.6;
  const face = r.face || 1, cos = r.burnt ? null : r.pl && r.pl.cos, J = gibJoints(r), headOn = gibGlued(r, 1, 2);
  const Jh = [P[0], { x: P[0].x + (P[1].x - P[0].x) * 1.6, y: P[0].y + (P[1].y - P[0].y) * 1.6 }];
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (cos) cosDraw(g, J, col, face, cos, 'back');
  const pass = (o) => {
    for (let k = 1; k < GIB_PIECES.length; k++) { const a = P[2 * k], b = P[2 * k + 1]; g.lineWidth = (k === 1 ? tw : lw) + o; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); }
    if (headOn) { g.lineWidth = tw + o; g.beginPath(); g.moveTo(P[2].x, P[2].y); g.lineTo(P[0].x, P[0].y); g.stroke(); }
  };
  const hd = !r.noHead;
  g.strokeStyle = out; pass(2.2); if (hd) { g.fillStyle = out; g.beginPath(); g.arc(P[0].x, P[0].y, hr + 1.1, 0, TAU); g.fill(); }
  g.strokeStyle = col; pass(0);
  if (cos) cosDraw(g, J, col, face, cos, 'body');
  if (hd) { g.fillStyle = col; g.beginPath(); g.arc(P[0].x, P[0].y, hr, 0, TAU); g.fill(); }
  if (cos) { if (hd) cosDraw(g, Jh, col, face, cos, 'head'); cosDraw(g, J, col, face, cos, 'front'); }
  if (r.hole) { const hx = P[2].x + (P[3].x - P[2].x) * .33, hy = P[2].y + (P[3].y - P[2].y) * .33; g.fillStyle = '#5e0710'; g.beginPath(); g.arc(hx, hy, 4.6, 0, TAU); g.fill(); g.fillStyle = '#9c101c'; for (let j = 0; j < 6; j++) { const an = j * 1.05; g.beginPath(); g.arc(hx + Math.cos(an) * 4.2, hy + Math.sin(an) * 4.2, 1.5, 0, TAU); g.fill(); } g.fillStyle = '#1a0204'; g.beginPath(); g.arc(hx, hy, 2.4, 0, TAU); g.fill(); }
  const W = gibWounds(r); if (W) drawWounds(g, { wounds: W }, P);
  // ragged stumps: torn flesh, dark core, a bit of bone
  const big = r.cut !== undefined;
  for (const i of tornPts(r)) {
    if (!hd && i === 1) continue;
    const q = P[i], o = P[i ^ 1], dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, s = big ? 1 : .7;
    const x = i === 1 ? P[0].x + (P[1].x - P[0].x) * 1.25 : q.x, y = i === 1 ? P[0].y + (P[1].y - P[0].y) * 1.25 : q.y;
    g.fillStyle = '#8a0d18'; g.beginPath(); g.arc(x, y, 4.6 * s, 0, TAU); g.fill();
    g.fillStyle = '#b3162a'; for (let j = 0; j < 4; j++) { const an = j * 1.6 + i; g.beginPath(); g.arc(x + Math.cos(an) * 3.6 * s, y + Math.sin(an) * 3.6 * s, 1.7 * s, 0, TAU); g.fill(); }
    g.fillStyle = '#3a0308'; g.beginPath(); g.arc(x, y, 2.4 * s, 0, TAU); g.fill();
    g.fillStyle = '#eadfcf'; g.beginPath(); g.arc(x + ux * 1.6 * s, y + uy * 1.6 * s, 1.5 * s, 0, TAU); g.fill();
  }
  if (r.spine) drawSpine(g, r);
  if (r.guts) drawGuts(g, r);
};

// ---------- pumping stumps and fresh wounds ----------
function bloodTick(dt) {
  if (!G.map || dt <= 0) return; const fx = SET.fx ? 1 : .45;
  for (const r of G.rags) {
    if (r.cut === undefined || !CUTS[r.cut] || r.burnt || !r.pts || r.t > 3.4) continue;
    const fade = 1 - r.t / 3.4, beat = Math.pow(.5 + .5 * Math.sin(r.t * TAU * 1.7), 3);
    for (const [a, b] of CUTS[r.cut]) for (const i of [a, b]) {
      const q = r.pts[i], o = r.pts[i ^ 1]; if (!q || !o) continue;
      const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, main = i === b ? 1 : .55;
      const rate = 120 * beat * fade * main * fx, vx = (q.x - (q.px ?? q.x)) / STEP, vy = (q.y - (q.py ?? q.y)) / STEP;
      let n = rate * dt; while (n > 0) { if (n >= 1 || Math.random() < n) { const s = rand(120, 420) * (.5 + beat * .7); bloodDrop(q.x, q.y, ux * s + rand(-50, 50) + vx * .3, uy * s - rand(20, 120) + vy * .3, rand(1.4, 3.6)); } n -= 1; }
    }
  }
  for (const r of G.rags) if (r.hole && r.pts && r.t < 4) { const P = r.pts, hx = P[2].x + (P[3].x - P[2].x) * .33, hy = P[2].y + (P[3].y - P[2].y) * .33; let n = 30 * fx * (1 - r.t / 4) * dt; while (n > 0) { if (n >= 1 || Math.random() < n) bloodDrop(hx, hy, rand(-40, 40), rand(-60, 10), rand(1.2, 2.6)); n -= 1; } }
  // pieces flying through the air trail blood from their torn ends
  for (const r of G.rags) {
    if (!r.gib || !r.pts || r.burnt || r.t > 9) continue; const full = r.cut === undefined, life = r.t < 4 ? 1 : (9 - r.t) / 5;
    for (const i of tornPts(r)) {
      const q = r.pts[i]; if (!q) continue; const vx = (q.x - (q.px ?? q.x)) / STEP, vy = (q.y - (q.py ?? q.y)) / STEP, v = Math.hypot(vx, vy); if (v < 140) continue;
      let n = (full ? 22 : 55) * fx * life * Math.min(1.3, v / 600) * dt;
      while (n > 0) { if (n >= 1 || Math.random() < n) bloodDrop(q.x, q.y, vx * .3 + rand(-50, 50), vy * .3 + rand(-60, 30), rand(1.2, 2.8)); n -= 1; }
    }
  }
  for (const p of G.players) {
    if (!p.alive || !p.wounds || !p.joints) continue; const J = p.joints;
    for (const w of p.wounds) {
      const age = G.t - w.born; if (!w.spurt || age > w.spurt || age < 0) continue;
      const A = J[w.a], B = J[w.b], x = A.x + (B.x - A.x) * w.t, y = A.y + (B.y - A.y) * w.t, k = 1 - age / w.spurt;
      let ux = w.dx || 0, uy = w.dy || 0; if (!ux && !uy) { ux = -p.face; uy = -.3; }
      const slash = w.type === 'slash'; let n = (slash ? 70 : 55) * k * fx * dt * Math.min(2, w.sz);
      while (n > 0) { if (n >= 1 || Math.random() < n) { const s = rand(90, 360) * (.4 + k), sd = slash && Math.random() < .5 ? -1 : 1; bloodDrop(x, y, ux * s * sd + rand(-60, 60) + p.vx * .5, uy * s - rand(40, 160) + p.vy * .3, rand(1.2, 2.8)); } n -= 1; }
    }
  }
}

// ---------- drawing: droplets and mist ----------
function drawBloodPart(q) {
  const k = q.t / q.life;
  if (q.k === 'mist') {
    const a = Math.min(1, k * 1.6) * .22; if (a < .01) return true;
    ctx.globalAlpha = a; ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.sz, 0, TAU); ctx.fill();
    ctx.globalAlpha = a * .7; ctx.beginPath(); ctx.arc(q.x + q.sz * .35, q.y - q.sz * .2, q.sz * .65, 0, TAU); ctx.fill(); return true;
  }
  // a liquid drop stretches along its path: dark body, lit head
  const v = Math.hypot(q.vx, q.vy), r = q.sz * .42, L = Math.min(q.sz * 6, v * .02);
  ctx.globalAlpha = 1; ctx.lineCap = 'round';
  if (L > r) { const ux = q.vx / v, uy = q.vy / v, nx = -uy * r, ny = ux * r, tx = q.x - ux * L, ty = q.y - uy * L; ctx.fillStyle = q.col; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(q.x - ux * L * .35 + nx * .9, q.y - uy * L * .35 + ny * .9, q.x + nx, q.y + ny); ctx.lineTo(q.x - nx, q.y - ny); ctx.quadraticCurveTo(q.x - ux * L * .35 - nx * .9, q.y - uy * L * .35 - ny * .9, tx, ty); ctx.fill(); }
  ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.fill();
  ctx.globalAlpha = .55; ctx.fillStyle = '#3a0207'; ctx.beginPath(); ctx.arc(q.x + r * .2, q.y + r * .25, r * .6, 0, TAU); ctx.fill();
  if (r > 1.2) { ctx.globalAlpha = .5; ctx.fillStyle = '#ffd0d0'; ctx.beginPath(); ctx.arc(q.x - r * .35, q.y - r * .4, r * .2, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1; return true;
}
// ---------- drawing: splats, pools, bullet holes ----------
function drawDecals(g) {
  const now = G.t;
  for (const d of G.decals) {
    if (!d.pl.alive) continue; const x = d.pl.x + d.rx, y = d.pl.y + d.ry;
    if (typeof d.col === 'string' && d.col.startsWith('rgba(0,0,0')) {   // bullet hole: chipped rim around a dark pit
      g.globalAlpha = .55; g.fillStyle = '#d8d2c4'; g.beginPath(); g.arc(x, y, d.r * .95, 0, TAU); g.fill();
      g.globalAlpha = .95; g.fillStyle = '#141210'; g.beginPath(); g.arc(x, y, d.r * .62, 0, TAU); g.fill(); continue;
    }
    const isBlood = d.col === BLOOD || d.col === '#7a0c16' || d.col === '#a3121e';
    if (!isBlood) { g.globalAlpha = d.a; g.fillStyle = d.col; g.beginPath(); g.ellipse(x, y, d.r, d.r * .8, d.rot, 0, TAU); g.fill(); continue; }
    const age = now - (d.born ?? now), sh = BLOOD_SH[Math.min(5, Math.floor(age / 7) + (d.col === '#7a0c16' ? 1 : 0))];
    g.globalAlpha = d.a; g.fillStyle = sh;
    if (d.pool) {
      g.beginPath(); g.ellipse(x, y + 1.5, d.r, Math.min(4.5, d.r * .22), 0, 0, TAU); g.fill();
      if (d.r > 6 && age < 20) { g.globalAlpha = .22; g.fillStyle = '#ff8a8a'; g.beginPath(); g.ellipse(x - d.r * .3, y + .8, d.r * .35, .9, 0, 0, TAU); g.fill(); }
      continue;
    }
    const top = d.ry < 3, st = d.st || 0, ang = d.ang ?? d.rot, dir = top ? (Math.cos(ang) >= 0 ? 0 : Math.PI) : ang;
    const R = mulberry(d.sd || 1), rx = d.r * (1 + st * .7), ry = top ? Math.min(d.r * .32, 3.4) : d.r * (.8 - st * .15);
    g.beginPath(); g.ellipse(x, y, rx, ry, top ? 0 : dir, 0, TAU); g.fill();
    // satellite spatter thrown ahead of the splat
    if (d.r > 2.2) { const ns = 1 + Math.floor(R() * 3 + st * 2); for (let i = 0; i < ns; i++) { const dd = d.r * (1.4 + R() * 1.6 + st), sr = Math.max(.6, d.r * (.14 + R() * .2)), aa = dir + (R() - .5) * .7, sx = x + Math.cos(aa) * dd, sy = top ? y + (R() - .5) * 1.4 : y + Math.sin(aa) * dd; g.beginPath(); g.ellipse(sx, sy, sr * (1 + st * .5), top ? sr * .45 : sr, top ? 0 : aa, 0, TAU); g.fill(); } }
    // on a wall the blood runs down
    if (!top && d.r > 2.4) { if (d.drip === undefined) d.drip = R() < .6 ? d.r * (2 + R() * 5) : 0; if (d.drip > 0) { const L = Math.min(d.drip, age * 9, d.pl.h - d.ry - 2); if (L > 1) { g.fillRect(x - d.r * .18, y, d.r * .36, L); g.beginPath(); g.arc(x, y + L, d.r * .26, 0, TAU); g.fill(); } } }
    if (age < 10 && d.r > 3) { g.globalAlpha = .18 * (1 - age / 10); g.fillStyle = '#ffb0b0'; g.beginPath(); g.ellipse(x - rx * .25, y - ry * .3, rx * .3, Math.max(.6, ry * .25), top ? 0 : dir, 0, TAU); g.fill(); }
  }
  g.globalAlpha = 1;
}

// ---------- bullets: thin hot streaks, not glowing balls ----------
function drawRealBullet(g, b) {
  const w = b.w, sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, L = Math.min(90, sp * .03 + 10), wd = Math.max(1.2, (w.size || 2) * .7);
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const gr = g.createLinearGradient(b.x - ux * L, b.y - uy * L, b.x, b.y); gr.addColorStop(0, 'rgba(255,170,60,0)'); gr.addColorStop(.7, 'rgba(255,196,110,.5)'); gr.addColorStop(1, 'rgba(255,240,200,.95)');
  g.strokeStyle = gr; g.lineWidth = wd; g.beginPath(); g.moveTo(b.x - ux * L, b.y - uy * L); g.lineTo(b.x, b.y); g.stroke();
  if (SET.fx) glow(g, b.x, b.y, 7 + wd * 2, '#ffb060', .22);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#c8913a'; g.beginPath(); g.ellipse(b.x, b.y, wd * 1.3, wd * .7, Math.atan2(uy, ux), 0, TAU); g.fill();   // the slug itself
  g.restore();
}
function drawRealTracer(g, t) {
  const k = t.life / t.t, a = k * k, dx = t.x2 - t.x1, dy = t.y2 - t.y1, L = Math.hypot(dx, dy) || 1, s = Math.min(1, 220 / L);
  // a short bright streak near the impact, fading along the whole path
  const gr = g.createLinearGradient(t.x1, t.y1, t.x2, t.y2); gr.addColorStop(0, 'rgba(255,190,110,0)'); gr.addColorStop(Math.max(0, 1 - s), 'rgba(255,200,120,' + (.22 * a) + ')'); gr.addColorStop(1, 'rgba(255,244,214,' + (.9 * a) + ')');
  g.lineCap = 'round'; g.globalAlpha = 1; g.strokeStyle = gr; g.lineWidth = 1.6 + t.w * .12; g.beginPath(); g.moveTo(t.x1, t.y1); g.lineTo(t.x2, t.y2); g.stroke();
  if (SET.fx) glow(g, t.x2, t.y2, 9, '#ffc070', .3 * a);
}

// ---------- blades: a steel motion smear instead of a glowing arc ----------
drawSwingArc = function (g, p, b, w) {
  const pr = 1 - p.swingT / p.swingDur, s = p.T[1], f = p.face, cx = s.x, cy = s.y + 3;
  const aNow = b.a, aStart = p.aim + f * -1.95, span = Math.min(Math.abs(angDiff(aStart, aNow)), 1.5); if (span < .05) return;
  const fade = pr < .7 ? 1 : Math.max(0, (1 - pr) / .3), rIn = 15 + w.len * .3, rOut = 15 + w.len + 2;
  const aA = f > 0 ? aNow - span : aNow, aB = f > 0 ? aNow : aNow + span;
  g.save();
  let fill;
  if (g.createConicGradient) {
    fill = g.createConicGradient(aA, cx, cy); const e = span / TAU, steel = w.glow ? mix(w.glow, '#ffffff', .5) : '#dfe6ee';
    const c0 = 'rgba(220,228,236,0)', c1 = hexA(steel, .42 * fade);
    if (f > 0) { fill.addColorStop(0, c0); fill.addColorStop(e, c1); fill.addColorStop(Math.min(1, e + .001), c0); }
    else { fill.addColorStop(0, c1); fill.addColorStop(e, c0); fill.addColorStop(1, c0); }
  } else fill = 'rgba(220,228,236,' + (.25 * fade) + ')';
  g.fillStyle = fill; g.beginPath(); g.arc(cx, cy, rOut, aA, aB); g.arc(cx, cy, rIn, aB, aA, true); g.closePath(); g.fill();
  // crisp glint along the edge near the blade
  const gl0 = f > 0 ? aNow - span * .35 : aNow, gl1 = f > 0 ? aNow : aNow + span * .35;
  g.strokeStyle = 'rgba(255,255,255,' + (.75 * fade) + ')'; g.lineWidth = 1.3; g.beginPath(); g.arc(cx, cy, rOut - 1, gl0, gl1); g.stroke();
  if (p.wBlood > .08) { g.strokeStyle = 'rgba(120,8,18,' + (Math.min(.6, p.wBlood) * fade) + ')'; g.lineWidth = 2.4; g.beginPath(); g.arc(cx, cy, rOut - 4, aA + (f > 0 ? span * .4 : 0), aB - (f > 0 ? 0 : span * .4)); g.stroke(); }
  g.restore();
};
function hexA(c, a) {
  if (c[0] !== '#') return c; const n = c.length === 4 ? c.slice(1).split('').map(h => parseInt(h + h, 16)) : [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  return 'rgba(' + n[0] + ',' + n[1] + ',' + n[2] + ',' + clamp(a, 0, 1).toFixed(3) + ')';
}
