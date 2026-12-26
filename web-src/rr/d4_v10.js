
// ================================================================
//  v10: bodies burst apart on death, and every fighter is carried
//  over to the next stage: the old stage slides away and each
//  body's pieces float from where they were into the new spawn.
// ================================================================
const GIB_PIECES = [[0, 1, 1], [1, 2], [1, 3], [3, 4], [1, 5], [5, 6], [2, 7], [7, 8], [2, 9], [9, 10]];
const GIB_SEGS = GIB_PIECES.map((_, k) => [2 * k, 2 * k + 1]);
const BLOOD = '#a3121e';
// pieces as [x1,y1,x2,y2]; the head is its centre plus a point 8px toward the neck
function piecesFromJoints(J) {
  return GIB_PIECES.map(([a, b, h]) => {
    if (h) { const dx = J[1].x - J[0].x, dy = J[1].y - J[0].y, d = Math.hypot(dx, dy) || 1; return [J[0].x, J[0].y, J[0].x + dx / d * 8, J[0].y + dy / d * 8]; }
    return [J[a].x, J[a].y, J[b].x, J[b].y];
  });
}
function gibPieces(r) { return GIB_PIECES.map((_, k) => [r.pts[2 * k].x, r.pts[2 * k].y, r.pts[2 * k + 1].x, r.pts[2 * k + 1].y]); }
function bodyPieces(p) {
  if (p.alive) return piecesFromJoints(p.joints);
  const r = G.rags.find(r => r.pl === p); if (!r) return null;
  return r.gib ? gibPieces(r) : piecesFromJoints(r.pts);
}
// turn a fresh ragdoll into loose flying pieces
function makeGibs(rag, p, kx, ky) {
  const P = piecesFromJoints(rag.pts), cx = rag.pts[1].x, cy = rag.pts[1].y + 8, pts = [], cons = [];
  const kick = Math.min(1600, Math.hypot(kx || 0, ky || 0));
  P.forEach(([x1, y1, x2, y2], k) => {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy) || 1;
    const s = rand(320, 700) + kick * .3;
    const vx = (dx / d * s + (kx || 0) * .5 + p.vx * .35 + rand(-160, 160)) * STEP, vy = (dy / d * s - rand(260, 560) + (ky || 0) * .35 + p.vy * .25) * STEP;
    const sp = rand(-.9, .9);  // spin: the two ends get opposite sideways nudges
    const nx = -(y2 - y1) * .08 * sp, ny = (x2 - x1) * .08 * sp;
    pts.push({ x: x1, y: y1, px: x1 - vx + nx, py: y1 - vy + ny }, { x: x2, y: y2, px: x2 - vx - nx, py: y2 - vy - ny });
    cons.push([2 * k, 2 * k + 1, Math.max(4, Math.hypot(x2 - x1, y2 - y1))]);
  });
  rag.pts = pts; rag.cons = cons; rag.soft = []; rag.gib = 1; rag.segs = GIB_SEGS;
}
function goreBurst(x, y, col, kx, ky) {
  const n = SET.fx ? 1 : .5;
  paint(x, y, kx || rand(-1, 1), (ky || 0) - 400, BLOOD, Math.round(70 * n));
  paint(x, y, -(kx || rand(-1, 1)), -500, BLOOD, Math.round(34 * n));
  paint(x, y, rand(-1, 1), 300, BLOOD, Math.round(20 * n));
  paint(x, y, kx || rand(-1, 1), (ky || 0) - 300, col, Math.round(16 * n));
  for (let i = 0; i < 14 * n; i++) { const a = rand(0, TAU), s = rand(200, 900); part(x, y, Math.cos(a) * s, Math.sin(a) * s - 200, rand(.4, .9), rand(3, 6), BLOOD, 'paint', { g: 1500, dr: .6 }); }
  part(x, y, 0, 0, .35, 46, BLOOD, 'blob', { grow: 40 });
  addDecal(x, y + 30, 26, BLOOD, .9); addDecal(x + rand(-50, 50), y + 34, 18, '#7a0c16', .85); addDecal(x + rand(-90, 90), y + 34, 12, BLOOD, .8);
}
function drawGibs(g, r) {
  const col = r.burnt ? '#2a2422' : mix(r.col, '#000000', .1), P = r.pts;
  g.lineCap = 'round';
  for (let k = 0; k < GIB_PIECES.length; k++) {
    const a = P[2 * k], b = P[2 * k + 1];
    if (GIB_PIECES[k][2]) {
      g.fillStyle = 'rgba(8,8,16,.6)'; g.beginPath(); g.arc(a.x, a.y, 11, 0, TAU); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(a.x, a.y, 9.6, 0, TAU); g.fill();
      g.fillStyle = BLOOD; g.beginPath(); g.arc(b.x, b.y, 3, 0, TAU); g.fill();
      continue;
    }
    const w = k === 1 ? 6.6 : 5.2;
    g.strokeStyle = 'rgba(8,8,16,.6)'; g.lineWidth = w + 2.5; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    g.strokeStyle = col; g.lineWidth = w; g.stroke();
    g.fillStyle = BLOOD; g.beginPath(); g.arc(a.x, a.y, 2.6, 0, TAU); g.arc(b.x, b.y, 2.6, 0, TAU); g.fill();
  }
}

// ---------- carry-over between stages ----------
function screenOf(x, y) { const c = G.cam; return [(x - c.x) * c.z + VW / 2, (y - c.y) * c.z + VH / 2]; }
function captureCarry() {
  const bodies = [], z = G.cam.z;
  for (const p of G.players) {
    const P = bodyPieces(p); let pieces;
    if (P) pieces = P.map(([a, b, c, d]) => [...screenOf(a, b), ...screenOf(c, d)]);
    else { // fell off the stage: the pieces rise back up from below where it fell
      const sx = clamp(screenOf(p.x, p.y)[0], 40, VW - 40);
      pieces = GIB_PIECES.map(gp => { const x = sx + rand(-70, 70), y = VH + rand(30, 120), a = rand(0, TAU), L = (gp[2] ? 8 : 19) * z; return [x, y, x + Math.cos(a) * L, y + Math.sin(a) * L]; });
    }
    bodies.push({ idx: p.idx, pieces, z });
  }
  // a copy of the old stage without anyone on it: the fighters travel separately
  const imp = G.impact; G.impact = 0; G.noFig = true;
  try { render(0); } finally { G.noFig = false; G.impact = imp; }
  const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0);
  return { img: c, bodies };
}
function beginReform(cap) {
  if (!cap) return;
  G.slide = { img: cap.img, t: 0 };
  const B = [];
  for (const b of cap.bodies) {
    const p = G.players.find(q => q.idx === b.idx); if (!p) continue;
    p.reform = 1;
    B.push({ p, from: b.pieces, z0: b.z, delay: GIB_PIECES.map(() => rand(.12, .55)), spin: GIB_PIECES.map(() => rand(-4, 4)), done: false });
  }
  G.reform = { t: 0, travel: .95, bodies: B };
}
const lerpAng = (a, b, t) => a + angDiff(a, b) * t;
function drawReform(rdt) {
  const R = G.reform; if (!R) return; R.t += rdt;
  const z1 = G.cam.z; let left = 0;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.lineCap = 'round';
  for (const b of R.bodies) {
    const p = b.p; if (b.done) continue;
    if (!p.alive || G.players.indexOf(p) < 0) { b.done = true; p.reform = 0; continue; }
    const to = piecesFromJoints(p.joints).map(([a, c, d, e]) => [...screenOf(a, c), ...screenOf(d, e)]);
    let all = true;
    const col = p.color;
    for (let k = 0; k < GIB_PIECES.length; k++) {
      const u = clamp((R.t - b.delay[k]) / R.travel, 0, 1), e = easeInOut(u); if (u < 1) all = false;
      const f = b.from[k], t = to[k];
      const fmx = (f[0] + f[2]) / 2, fmy = (f[1] + f[3]) / 2, tmx = (t[0] + t[2]) / 2, tmy = (t[1] + t[3]) / 2;
      const fa = Math.atan2(f[3] - f[1], f[2] - f[0]), ta = Math.atan2(t[3] - t[1], t[2] - t[0]);
      const fl = Math.hypot(f[2] - f[0], f[3] - f[1]), tl = Math.hypot(t[2] - t[0], t[3] - t[1]);
      const mx = lerp(fmx, tmx, e), my = lerp(fmy, tmy, e) - Math.sin(e * Math.PI) * Math.min(140, 40 + Math.hypot(tmx - fmx, tmy - fmy) * .25);
      const an = lerpAng(fa, ta, e) + b.spin[k] * (1 - e) * e, L = lerp(fl, tl, e) / 2, z = lerp(b.z0, z1, e);
      const x1 = mx - Math.cos(an) * L, y1 = my - Math.sin(an) * L, x2 = mx + Math.cos(an) * L, y2 = my + Math.sin(an) * L;
      if (u > 0 && u < 1) { ctx.globalCompositeOperation = 'lighter'; glow(ctx, mx, my, 26 * z, col, .35); ctx.globalCompositeOperation = 'source-over'; }
      if (GIB_PIECES[k][2]) {
        ctx.fillStyle = 'rgba(8,8,16,.6)'; ctx.beginPath(); ctx.arc(x1, y1, 11 * z, 0, TAU); ctx.fill();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x1, y1, 9.6 * z, 0, TAU); ctx.fill();
      } else {
        const w = (k === 1 ? 6.6 : 5.2) * z;
        ctx.strokeStyle = 'rgba(8,8,16,.6)'; ctx.lineWidth = w + 2.5 * z; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
      }
    }
    if (all) { b.done = true; p.reform = 0; if (!NET.role || NET.role === 'host') { ring(p.x, p.y - 46, 34, p.color, .3, 5); sparks(p.x, p.y - 46, -Math.PI / 2, Math.PI, 10, 150, 450, p.color); } Snd.ui && Snd.ui(); }
    else left++;
  }
  if (!left) G.reform = null;
}

// ---------- Stick Fight-style palette and a plainer, flatter look ----------
const PLAIN = true;
function mixHex(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return '#' + [0, 1, 2].map(i => Math.round(lerp(A[i], B[i], t)).toString(16).padStart(2, '0')).join(''); }
(function plainThemes() {
  const mix = mixHex, tone = ['#4a5260', '#7d8898', '#b9c2ce'];
  for (const k in THEMES) {
    const t = THEMES[k];
    t.sky = t.sky.map((c, i) => mix(c, tone[i] || tone[2], .5));
    t.fog = mix(t.fog, '#aab4c2', .45); t.light = mix(t.light, '#ffffff', .35);
    if (t.sun) { t.sun = Object.assign({}, t.sun, { glow: mix(t.sun.glow, '#ffffff', .4) }); }
  }
})();

// ---------- extra gore ----------
// local-only blood drops (not sent over the network: every screen makes its own)
const partRaw = part;
function bloodDrop(x, y, vx, vy, sz) { partRaw(x, y, vx, vy, rand(.5, 1.1), sz || rand(2, 4.5), Math.random() < .25 ? '#7a0c16' : BLOOD, 'paint', { g: 1500, dr: .5 }); }
// a hit sprays blood away from the attacker, more for harder hits
function bloodHit(p, dmg, kx, ky) {
  if (!p || dmg < 3) return; const n = Math.round(clamp(dmg / 2.5, 2, 26) * (SET.fx ? 1 : .5));
  paint(p.x, p.y - 48, kx || p.face * -1, (ky || 0) - 200, BLOOD, n);
  if (dmg >= 25) { paint(p.x, p.y - 48, -(kx || 0) * .3, -500, BLOOD, Math.round(n * .4)); addDecal(p.x + rand(-20, 20), p.y + 2, rand(10, 22), BLOOD, .9); }
}
function goreTick(rdt) {
  if (!G.map || G.attract && !SET.fx) return;
  // flying pieces bleed for a few seconds and leave trails
  for (const r of G.rags) {
    if (!r.gib || !r.pts || r.cut !== undefined) continue; r.bleedT = (r.bleedT === undefined ? 3 : r.bleedT) - rdt; if (r.bleedT <= 0) continue;
    const rate = 16 * Math.min(1, r.bleedT / 1.5);
    for (let k = 0; k + 1 < r.pts.length; k += 2) if (Math.random() < rate * rdt) {
      const a = r.pts[k], b = r.pts[k + 1], t = Math.random(), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
      bloodDrop(x, y, ((a.x - (a.px ?? a.x)) / STEP) * .3 + rand(-40, 40), ((a.y - (a.py ?? a.y)) / STEP) * .3 + rand(-60, 20));
    }
  }
  // badly hurt fighters drip
  for (const p of G.players) if (p.alive && !p.titan && p.hp > 0 && p.hp < (p.maxhp || 100) * .35 && Math.random() < rdt * 7) bloodDrop(p.x + rand(-8, 8), p.y - rand(30, 60), p.vx * .2 + rand(-30, 30), rand(-40, 40), rand(1.8, 3.2));
}
// ---------- gore pass 3: pooling blood, bloody blades, hit splatter on screen ----------
function addPool(x, y) { if (!addDecal(x, y, 3, BLOOD, .9)) return null; const d = G.decals[G.decals.length - 1]; d.pool = rand(14, 26); d.col = Math.random() < .4 ? '#7a0c16' : BLOOD; return d; }
function goreTick2(rdt) {
  if (!G.map) return;
  for (const r of G.rags) {
    if (!r.gib || !r.pts || r.burnt) continue; if (!r.pools) r.pools = []; r.age = (r.age || 0) + rdt;
    for (let k = 0; k + 1 < r.pts.length; k += 2) {
      const a = r.pts[k], b = r.pts[k + 1], v = Math.hypot(a.x - (a.px ?? a.x), a.y - (a.py ?? a.y)) / STEP;
      let d = r.pools[k];
      if (d === undefined && r.age > .4 && r.age < 8 && v < 25 && (k === 0 || k === 2 || Math.random() < .5)) { const gb = groundBelow((a.x + b.x) / 2, Math.max(a.y, b.y) - 2, 26); r.pools[k] = gb ? addPool((a.x + b.x) / 2, gb.y + 1) : null; d = r.pools[k]; }
      if (d && d.r < d.pool) d.r = Math.min(d.pool, d.r + rdt * 5.5);
    }
  }
  for (const p of G.players) {
    if (p.wBlood > 0) { p.wBlood = Math.max(0, p.wBlood - rdt * .05); if (p.weapon && p.weapon.kind === 'melee' && Math.random() < rdt * p.wBlood * 6) { const b = p.bladeSeg ? p.bladeSeg() : null; if (b) { const l = p.weapon.len * rand(.5, 1); bloodDrop(b.hx + Math.cos(b.a) * l, b.hy + Math.sin(b.a) * l, rand(-20, 20), 0, rand(1.5, 2.6)); } } }
    const L = p._ghp; p._ghp = p.alive ? p.hp : undefined;
    if (L !== undefined && p.alive && L - p.hp >= 14 && p === myPlayer()) G.scrBlood = Math.min(1, (G.scrBlood || 0) + (L - p.hp) / 55);
    // melee owners get their blade bloodied when someone near the tip takes damage
    if (L !== undefined && L - p.hp >= 6) for (const q of G.players) if (q !== p && q.alive && q.weapon && q.weapon.kind === 'melee' && q.swingT > 0 && Math.hypot(q.x - p.x, q.y - p.y) < 160) q.wBlood = Math.min(1, (q.wBlood || 0) + (L - p.hp) / 45);
  }
  if (G.scrBlood > 0) G.scrBlood = Math.max(0, G.scrBlood - rdt * .45);
}
const SCRB = []; { const r = mulberry(77); for (let i = 0; i < 18; i++) { const e = Math.floor(r() * 4), u = r(); SCRB.push({ x: e === 0 ? r() * .12 : e === 1 ? 1 - r() * .12 : u, y: e === 2 ? r() * .12 : e === 3 ? 1 - r() * .12 : (e < 2 ? u : r()), s: r() * .06 + .025, k: r() }); } }
function drawScreenBlood(g) {
  const a = G.scrBlood || 0; if (a <= .01 || !SET.fx) return;
  const gr = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .35, VW / 2, VH / 2, Math.max(VW, VH) * .72);
  gr.addColorStop(0, 'rgba(120,0,10,0)'); gr.addColorStop(1, 'rgba(120,0,10,' + (.55 * a) + ')'); g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
  const m = Math.min(VW, VH);
  for (const s of SCRB) { if (s.k > a * 1.2) continue; g.globalAlpha = Math.min(1, a * 1.4) * .75; g.fillStyle = s.k < .5 ? '#7a0c16' : '#a3121e'; const x = s.x * VW, y = s.y * VH, r = s.s * m;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); for (let j = 0; j < 5; j++) { const an = j * 1.3 + s.k * 6; g.beginPath(); g.arc(x + Math.cos(an) * r * 1.3, y + Math.sin(an) * r * 1.3, r * .28, 0, TAU); g.fill(); }
    g.fillRect(x - r * .12, y, r * .24, r * (1 + s.k * 2) * (1.2 - a * .2)); }
  g.globalAlpha = 1;
}
function drawBladeBlood(g, p, b) {
  if (!(p.wBlood > .03) || !p.weapon) return; const w = p.weapon, l = w.len, c = Math.cos(b.a), s = Math.sin(b.a);
  g.save(); g.lineCap = 'round'; g.globalAlpha = Math.min(1, p.wBlood * 1.4) * .85; g.strokeStyle = '#8a0e18'; g.lineWidth = 2.6;
  g.beginPath(); g.moveTo(b.hx + c * l * .45, b.hy + s * l * .45); g.lineTo(b.hx + c * l * .97, b.hy + s * l * .97); g.stroke();
  g.fillStyle = '#a3121e'; for (const t of [.55, .72, .88]) { g.beginPath(); g.arc(b.hx + c * l * t, b.hy + s * l * t + 2, 1.6, 0, TAU); g.fill(); }
  g.restore();
}
