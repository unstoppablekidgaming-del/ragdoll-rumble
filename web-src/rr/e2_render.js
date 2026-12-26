
// ================================================================
//  RENDER — new features
// ================================================================
function drawCore(g, it) {
  const x = it.x, y = it.y - 18, t = G.t, pulse = .75 + .25 * Math.sin(t * 7);
  g.save(); g.globalCompositeOperation = 'lighter';
  glow(g, x, y, 120 * pulse, '#ffd23a', .55); glow(g, x, y, 50, '#ffffff', .8);
  g.strokeStyle = '#fff3c0'; g.lineWidth = 2.5; g.globalAlpha = .8;
  for (let i = 0; i < 3; i++) { const a = t * (2 + i) + i * 2; g.beginPath(); g.ellipse(x, y, 30, 11, a, 0, TAU); g.stroke(); }
  g.globalAlpha = 1; g.restore();
  g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(x, y, 12 + 2 * pulse, 0, TAU); g.fill();
}
function drawBomb(g, k) {
  const hot = k.n <= 6, fl = k.flash > 0, x = k.x, y = k.y, r = k.r;
  g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, fl ? 110 : 70, hot ? '#ff3a2a' : '#ffffff', fl ? .8 : .35); g.restore();
  g.fillStyle = '#16181d'; g.beginPath(); g.arc(x, y, r + 3, 0, TAU); g.fill();
  g.fillStyle = fl ? (hot ? '#ff4a3a' : '#ffffff') : hot ? '#ff7a5a' : '#f4f4f4'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r - 5, k.spin, k.spin + 4.2); g.stroke();
  g.font = '900 17px "Segoe UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fl && !hot ? '#16181d' : hot ? '#ffffff' : '#16181d';
  g.fillText(String(k.n), x, y + 1); g.textBaseline = 'alphabetic';
}
function drawChain(g, x0, y0, x1, y1, w = 5) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.floor(d / 14)), ux = (x1 - x0) / d, uy = (y1 - y0) / d;
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = i / n * d, b = (i + 1) / n * d, mx = x0 + ux * (a + b) / 2, my = y0 + uy * (a + b) / 2;
    g.save(); g.translate(mx, my); g.rotate(Math.atan2(uy, ux));
    g.strokeStyle = '#1a1c20'; g.lineWidth = w; g.beginPath(); if (i % 2) { g.moveTo(-8, 0); g.lineTo(8, 0); } else g.ellipse(0, 0, 9, 4, 0, 0, TAU); g.stroke();
    g.strokeStyle = '#6d7480'; g.lineWidth = w * .35; g.stroke(); g.restore();
  }
}
function drawSwingChains(g, s) {
  const W = s.swing, o = s.w / 2 - 14;
  for (const k of [-1, 1]) drawChain(g, W.ax + k * o, W.ay, s.x + s.w / 2 + k * o, s.y + 2, 4);
  for (const k of [-1, 1]) { g.fillStyle = '#22262d'; g.fillRect(W.ax + k * o - 12, W.ay - 12, 24, 14); g.fillStyle = '#ffb020'; g.fillRect(W.ax + k * o - 12, W.ay - 2, 24, 3); }
}
function drawBall(g, b) {
  g.fillStyle = '#1d2026'; roundRect(g, b.x - 44, b.y - 26, 88, 30, 6); g.fill(); g.fillStyle = '#ffb020'; for (let i = -40; i < 40; i += 16) g.fillRect(i + b.x, b.y - 2, 8, 6);
  drawChain(g, b.x, b.y, b.bx, b.by, 6);
  g.save(); g.translate(b.bx, b.by); g.rotate(b.rot);
  g.fillStyle = '#16181c';
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.beginPath(); g.moveTo(Math.cos(a - .16) * b.r * .9, Math.sin(a - .16) * b.r * .9); g.lineTo(Math.cos(a) * (b.r + 18), Math.sin(a) * (b.r + 18)); g.lineTo(Math.cos(a + .16) * b.r * .9, Math.sin(a + .16) * b.r * .9); g.fill(); }
  const gr = g.createRadialGradient(-b.r * .35, -b.r * .4, 4, 0, 0, b.r); gr.addColorStop(0, '#6a7280'); gr.addColorStop(.5, '#2c3038'); gr.addColorStop(1, '#0c0d10');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, b.r, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,170,90,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, b.r - 2, -2.4, -1.2); g.stroke();
  g.fillStyle = '#ffb020'; g.fillRect(-b.r * .7, -4, b.r * 1.4, 8); g.fillStyle = '#16181c'; for (let i = -b.r * .7; i < b.r * .7; i += 12) g.fillRect(i, -4, 6, 8);
  g.restore();
  const sp = Math.hypot(b.vx, b.vy); if (sp > 500 && SET.fx) { g.globalAlpha = Math.min(.35, (sp - 500) / 1600); g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(b.x, b.y, b.len + b.r * .7, Math.atan2(b.by - b.y, b.bx - b.x) - sgn(b.vx) * .25, Math.atan2(b.by - b.y, b.bx - b.x), b.vx < 0); g.stroke(); g.globalAlpha = 1; }
}
function drawHanger(g, h) {
  if (!h.alive) return;
  if (h.attached) {
    g.strokeStyle = '#2a2f38'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(h.x, h.y); g.lineTo(h.ex, h.ey); g.stroke();
    g.strokeStyle = '#59606d'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#1d2128'; g.fillRect(h.x - 26, h.y - 10, 52, 16); g.fillStyle = '#ffc21a'; g.fillRect(h.x - 26, h.y + 2, 52, 4);
  }
  g.save(); g.translate(h.ex, h.ey); g.rotate(h.ang - Math.PI / 2);
  g.fillStyle = h.flash > 0 ? '#ffffff' : '#2b3039'; roundRect(g, -24, -20, 48, 34, 6); g.fill();
  g.fillStyle = '#454c58'; g.fillRect(-24, -20, 48, 6); g.fillStyle = '#ffc21a'; for (let i = -20; i < 20; i += 10) g.fillRect(i, 8, 5, 6);
  g.fillStyle = h.on ? '#ff6a3a' : h.warm > 0 ? (Math.sin(G.t * 30) > 0 ? '#ff6a3a' : '#552018') : '#552018'; g.fillRect(-10, 14, 20, 6);
  const hp = clamp(h.hp / 260, 0, 1); if (hp < 1 && h.attached) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(-22, -30, 44, 5); g.fillStyle = hp > .4 ? '#ffd23a' : '#ff4a3a'; g.fillRect(-22, -30, 44 * hp, 5); }
  g.restore();
}
function drawHangerBeam(g, h) {
  if (!h.alive) return;
  if (h.warm > 0 && G.state !== 'countdown' || G.state === 'countdown') { g.strokeStyle = 'rgba(255,90,58,' + (.25 + .2 * Math.sin(G.t * 20)) + ')'; g.lineWidth = 2; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(h.ex, h.ey); g.lineTo(h.bx, h.by); g.stroke(); g.setLineDash([]); return; }
  if (!h.on) return;
  const f = 1 + Math.sin(G.t * 50) * .15; g.lineCap = 'round';
  g.strokeStyle = '#ff5a2a'; g.globalAlpha = .45; g.lineWidth = 26 * f; g.beginPath(); g.moveTo(h.ex, h.ey); g.lineTo(h.bx, h.by); g.stroke();
  g.strokeStyle = '#ffb070'; g.globalAlpha = .9; g.lineWidth = 9 * f; g.stroke();
  g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1;
  glow(g, h.bx, h.by, 70, '#ff6a3a', .7);
}
function drawTitanFx(g, p) {
  const T = p.titan; if (!T) return;
  glow(g, p.chestX, p.chestY - 10, 190, T.col, .35 + .1 * Math.sin(G.t * 5)); glow(g, p.chestX, p.chestY - 10, 70, '#ffffff', .4);
  g.lineCap = 'round';
  for (const [x1, y1, x2, y2] of titanBars(p)) {
    g.strokeStyle = T.col; g.globalAlpha = .5; g.lineWidth = 22; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = '#fff6d8'; g.globalAlpha = 1; g.lineWidth = 8; g.stroke();
    const n = 9, a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a); g.fillStyle = '#ffffff';
    for (let i = 0; i <= n; i++) { const u = i / n, x = lerp(x1, x2, u), y = lerp(y1, y2, u); g.beginPath(); g.moveTo(x + nx * 15, y + ny * 15); g.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); g.lineTo(x - nx * 15, y - ny * 15); g.lineTo(x - Math.cos(a) * 6, y - Math.sin(a) * 6); g.fill(); }
  }
  const L = T.lance;
  if (L && L.segs) {
    if (L.warn > 0) { g.strokeStyle = T.col; g.globalAlpha = .35 + .3 * Math.sin(G.t * 30); g.lineWidth = 2; g.setLineDash([12, 10]); for (const s of L.segs) { g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke(); } g.setLineDash([]); }
    else { const f = 1 + Math.sin(G.t * 60) * .2; for (const s of L.segs) { g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.strokeStyle = T.col; g.globalAlpha = .45; g.lineWidth = 20 * f; g.stroke(); g.strokeStyle = '#ffffff'; g.globalAlpha = .95; g.lineWidth = 5; g.stroke(); } }
    g.globalAlpha = 1;
  }
}
function drawDeadTags(g) {
  if (!SET.hud || G.attract || (G.cine && !G.cine.done)) return;
  g.font = '900 11px "Segoe UI",sans-serif'; g.textAlign = 'center';
  for (const r of G.rags) { if (!r.pl || r.pl.alive || G.players.indexOf(r.pl) < 0) continue; const P = r.pts[0]; g.globalAlpha = .75; g.fillStyle = '#ff5a5a'; g.fillText(r.name, P.x, P.y - 20); }
  g.globalAlpha = 1;
}
function drawTitanHUD(rdt) {
  const p = G.players.find(q => q.titan && q.alive); if (!p || G.winLine) return;
  const T = p.titan, w = Math.min(560, VW * .5), x = VW / 2 - w / 2, y = 76, k = clamp(p.hp / p.maxhp, 0, 1);
  T.shown = T.shown === undefined ? k : lerp(T.shown, k, Math.min(1, rdt * 3));
  ctx.fillStyle = 'rgba(0,0,0,.55)'; roundRect(ctx, x - 6, y - 6, w + 12, 22, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x, y, w * T.shown, 10);
  const gr = ctx.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, p.color); gr.addColorStop(1, T.col); ctx.fillStyle = gr; ctx.fillRect(x, y, w * k, 10);
  const lab = (T.wait > 0 ? (T.phase < 0 ? 'AWAKENING' : 'RECHARGING…  ' + Math.ceil(T.wait)) : 'FORM ' + (T.phase + 1) + ' · ' + T.label) + (T.life !== undefined ? '   ·   POWER ' + Math.max(0, Math.ceil(T.life)) + 's' : '');
  txt('TITAN · ' + p.name.toUpperCase(), VW / 2, y - 12, 14, p.color, { lw: 4 });
  txt(lab, VW / 2, y + 28, 13, T.wait > 0 ? '#ffffff' : T.col, { w: 800, lw: 3 });
}
function drawAnnouncements(rdt) {
  if (G.bossBanner) { const bb = G.bossBanner; bb.t += rdt; if (bb.t > 2.2) G.bossBanner = null; else { const a = Math.min(1, bb.t * 5, (2.2 - bb.t) * 2); ctx.save(); ctx.globalAlpha = a; ctx.translate(VW / 2, VH * .3); ctx.transform(1, 0, -.12, 1, 0, 0); txt(bb.text, 0, 0, Math.min(40, VW / 26), G.boss ? G.boss.core : '#ffd23a', { lw: 8 }); ctx.restore(); } }
  if (G.titanBanner) {
    const b = G.titanBanner; b.t += rdt; if (b.t > 2) G.titanBanner = null; else {
      const sc = b.t < .15 ? lerp(1.8, 1, b.t / .15) : 1, a = Math.min(1, (2 - b.t) * 2.5); ctx.save(); ctx.globalAlpha = a; ctx.translate(VW / 2, VH * .36); ctx.scale(sc, sc); ctx.transform(1, 0, -.12, 1, 0, 0);
      txt(b.text, 0, 0, Math.min(58, VW / 18), b.col, { lw: 10 }); ctx.restore();
    }
  }
  if (G.winLine) {
    const b = G.winLine; b.t += rdt; const a = Math.min(1, b.t * 6), sc = b.t < .16 ? lerp(2, 1, b.t / .16) : 1 + Math.sin(b.t * 3) * .02;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(VW / 2, VH * .2); ctx.scale(sc, sc); ctx.transform(1, 0, -.12, 1, 0, 0);
    txt(b.text, 0, 0, Math.min(84, VW / 12), b.col, { lw: 14 }); txt(b.sub, 0, 44, 18, '#ffffff', { w: 800, lw: 4 }); ctx.restore();
  }
  if (G.slide) {
    const s = G.slide; s.t += rdt; const k = easeInOut(clamp(s.t / .75, 0, 1));
    if (k >= 1) G.slide = null; else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(s.img, -k * cv.width, 0); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(cv.width * (1 - k) - 14, 0, 14, cv.height); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
  }  drawReform(rdt);
  drawKillCamOverlay(rdt);
  if (NET.role === 'client' && NET.started && NET.ping) { // connection quality for online friends
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); const q = NET.ping < 90 ? '#4ccf3a' : NET.ping < 180 ? '#ffc81e' : '#ff3c3c';
    ctx.font = '800 12px "Segoe UI",sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(VW - 108, VH - 26, 100, 20);
    ctx.fillStyle = q; ctx.beginPath(); ctx.arc(VW - 98, VH - 16, 4, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText('PING ' + NET.ping + ' ms', VW - 14, VH - 9);
  }

}
function easeInOut(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
