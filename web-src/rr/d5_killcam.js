
// ================================================================
//  v11: cinematic kill cam. When a hit would make the deciding kill,
//  the hit is held back: time nearly stops and the camera rides the
//  bullet (or fist / blade) along its path into the victim, then the
//  hit lands with the full impact frame.
// ================================================================
const PHIST = new WeakMap();   // projectile -> recent positions (kept out of the network snapshot)
function projTrack(b) {
  let h = PHIST.get(b); if (!h) { h = { pts: [[b.x, b.y]], t: 0 }; PHIST.set(b, h); }
  if (b.t - h.t >= .016) { h.t = b.t; h.pts.push([b.x, b.y]); if (h.pts.length > 90) h.pts.shift(); }
}
function projPath(b) { const h = PHIST.get(b), pts = h ? h.pts.slice() : []; pts.push([b.x, b.y]); return pts; }
function kcWants(v, src, dmg, o) {
  if (!SET.killcam || G.kc || G.attract || o.kc || o.explosion || (o.burn && !o.path)) return false;
  if (!src || !src.isPlayer || src === v || !src.alive || v.titan || v.blocking) return false;
  if (!(o.path || o.melee)) return false;
  if ((G.mode !== 'versus' && G.mode !== 'cage') || G.state !== 'play') return false;
  const d = dmg * (v.frozen > 0 ? 1.5 : 1); if (v.hp - d > 0) return false;
  if (SET.killcam === 'every') return true;
  return G.players.filter(p => p.alive).length === 2;   // the round-deciding kill
}
function thinPath(pts, max) {
  if (pts.length <= max) return pts; const out = [];
  for (let i = 0; i < max; i++) out.push(pts[Math.round(i * (pts.length - 1) / (max - 1))]);
  return out;
}
function startKillCam(v, src, o, apply) {
  let path;
  if (o.melee) { // from behind the attacker's shoulder, through the strike, into the victim
    const sh = src.joints[1], f = src.face || 1, vx = v.x, vy = v.y - 50;
    path = [[sh.x - f * 70, sh.y - 30], [sh.x, sh.y], [lerp(sh.x, vx, .6), lerp(sh.y, vy, .6) - 10], [vx, vy]];
  } else path = thinPath(o.path, 40);
  // drop points that sit on top of each other, keep at least a short run-up
  const P = [path[0]]; for (const q of path) { const l = P[P.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 2) P.push(q); }
  if (P.length < 2) { const e = P[0], a = Math.atan2(v.y - 50 - e[1], v.x - e[0]); P.unshift([e[0] - Math.cos(a) * 120, e[1] - Math.sin(a) * 120]); }
  const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const total = cum[cum.length - 1] || 1;
  G.kc = { path: P, cum, total, t: 0, dur: o.melee ? .85 : clamp(.55 + total / 1400, .75, 1.6), apply, col: o.melee ? '#ffffff' : (o.tracer || '#ffe9a0'), melee: !!o.melee, victim: v };
  Snd.whoosh();
  kcSync();
}
function kcPos(k) {
  const u = clamp(k.t / k.dur, 0, 1), s = (k.melee ? u * u * (3 - 2 * u) : 1 - Math.pow(1 - u, 1.6)) * k.total;
  let i = 1; while (i < k.cum.length - 1 && k.cum[i] < s) i++;
  const a = k.path[i - 1], b = k.path[i], seg = (k.cum[i] - k.cum[i - 1]) || 1, f = clamp((s - k.cum[i - 1]) / seg, 0, 1);
  return { x: lerp(a[0], b[0], f), y: lerp(a[1], b[1], f), ang: Math.atan2(b[1] - a[1], b[0] - a[0]), i, s };
}
// host: advance in real time; returns true while the world should crawl
function kcUpdate(rdt) {
  const k = G.kc; if (!k) return false;
  k.t += rdt;
  if (k.t >= k.dur || !k.victim.alive) { G.kc = null; G.kcView = null; if (k.victim.alive) k.apply(); return false; }
  kcSync(); return true;
}
function kcSync() {
  const k = G.kc; if (!k) { G.kcView = null; return; }
  const p = kcPos(k);
  G.kcView = { x: Math.round(p.x), y: Math.round(p.y), ang: +p.ang.toFixed(2), col: k.col, melee: k.melee, u: +(k.t / k.dur).toFixed(3), path: k.path.slice(0, p.i).map(q => [Math.round(q[0]), Math.round(q[1])]).concat([[Math.round(p.x), Math.round(p.y)]]) };
}
// drawn in world space
function drawKillCam(g) {
  const v = G.kcView; if (!v) return;
  const P = v.path; if (!P || P.length < 2) return;
  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
  // the trail it leaves behind
  for (const [w, a] of [[16, .12], [7, .3], [2.5, .9]]) {
    g.strokeStyle = a > .5 ? '#ffffff' : v.col; g.globalAlpha = a; g.lineWidth = w;
    g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); g.stroke();
  }
  // air rings along the bullet's path
  if (!v.melee) { g.globalAlpha = .35; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; let acc = 0; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), a = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]); acc += d; if (acc > 70 && i < P.length - 1) { acc = 0; g.save(); g.translate(P[i][0], P[i][1]); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 4, 13, 0, 0, TAU); g.stroke(); g.restore(); } } }
  g.globalAlpha = 1;
  glow(g, v.x, v.y, v.melee ? 70 : 46, v.col, .8);
  g.globalCompositeOperation = 'source-over';
  g.translate(v.x, v.y); g.rotate(v.ang);
  if (v.melee) { // a white strike streak
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(14, 0); g.lineTo(-30, -6); g.lineTo(-44, 0); g.lineTo(-30, 6); g.closePath(); g.fill();
  } else { // a stretched bullet with a hot core
    g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(0, 0, 12, 4.5, 0, 0, TAU); g.fill();
    g.fillStyle = v.col; g.beginPath(); g.ellipse(-2, 0, 11, 3.5, 0, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(3, 0, 5, 2, 0, 0, TAU); g.fill();
  }
  g.restore();
}
// drawn in screen space: letterbox, darkened edges, speed lines and a label
let kcA = 0;
function drawKillCamOverlay(rdt) {
  kcA = G.kcView ? Math.min(1, kcA + rdt * 6) : Math.max(0, kcA - rdt * 4);
  if (kcA <= 0) return;
  const v = G.kcView, h = VH * .11 * kcA;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const gr = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .25, VW / 2, VH / 2, Math.max(VW, VH) * .7);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,' + (.55 * kcA) + ')'); ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
  if (v) { // speed lines streaming past the camera
    ctx.save(); ctx.translate(VW / 2, VH / 2); ctx.globalAlpha = .22 * kcA; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5;
    const r = mulberry((Math.floor((performance.now() / 1000) * 30) | 0) + 7);
    for (let i = 0; i < 22; i++) { const a = v.ang + Math.PI + (r() - .5) * 1.4, d0 = Math.min(VW, VH) * (.32 + r() * .2), d1 = d0 + 90 + r() * 200; ctx.beginPath(); ctx.moveTo(Math.cos(a) * d0, Math.sin(a) * d0); ctx.lineTo(Math.cos(a) * d1, Math.sin(a) * d1); ctx.stroke(); }
    ctx.restore();
  }
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, h); ctx.fillRect(0, VH - h, VW, h);
  if (v) {
    ctx.globalAlpha = kcA; ctx.font = '900 16px "Segoe UI",sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    if (Math.floor((performance.now() / 1000) * 3) % 2 === 0) { ctx.fillStyle = '#ff3c3c'; ctx.beginPath(); ctx.arc(28, h / 2, 6, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#ffffff'; ctx.fillText('KILL CAM', 42, h / 2);
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(VW - 220, h / 2 - 2, 180, 4); ctx.fillStyle = '#ffffff'; ctx.fillRect(VW - 220, h / 2 - 2, 180 * v.u, 4);
    ctx.globalAlpha = 1;
  }
}
