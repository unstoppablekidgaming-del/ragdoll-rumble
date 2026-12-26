
// ================================================================
//  v15 realism: real light falloff on top of the flat cartoon stages.
//  A quarter-resolution light map (ambient darkness + every muzzle flash,
//  explosion, fire, bullet, lamp, lava and glowing weapon) is multiplied
//  over the world, so fighters walk in and out of light. Plus contact
//  shadows under bodies, props and weapons, depth of field on the far
//  background, drifting dust in the light, film grain and the bloom pass.
//  Lighting: REALISTIC / FLAT in Settings. Performance mode turns it all off.
// ================================================================
if (SET.real === undefined) SET.real = !SET.perf;
const REAL = { lm: document.createElement('canvas'), ok: true, slowT: 0, grain: null, motes: [] };
const realOn = () => SET.real && !SET.perf && REAL.ok && !!G.map;
// how dark each stage is away from lights (1 = no darkening) and the tint of its shadows
const REAL_AMB = { city: .58, foundry: .66, ice: .86, sky: .94, saw: .76, moon: .5, temple: .66, storm: .6, factory: .66, toy: .9, lab: .6, desert: .92, eclipse: .52, dawn: .84, swamp: .62, yard: .8 };
function realAmbient(m) {
  const th = m.theme, a = REAL_AMB[m.def.theme] ?? .78;
  const tint = mixHex('#ffffff', th.fog || '#8899aa', .35), base = hexRgb(tint);
  return { a, col: 'rgb(' + base.map(v => Math.round(v * a)).join(',') + ')' };
}
// every light that is on screen this frame: [x, y, radius, colour, strength]
function realLights(m) {
  const L = [];
  for (const l of G.lights) L.push([l.x, l.y, l.r * 2.4, l.col, Math.min(1, l.a * (l.life / l.t) * 1.4)]);
  let n = 0; for (const q of G.parts) if (q.k === 'fire' && (n++ % 3 === 0)) L.push([q.x, q.y, q.sz * 9, q.col, Math.min(.7, q.t / q.life)]);
  for (const b of G.projs) L.push([b.x, b.y, 60, b.w && b.w.glow || '#ffc070', .5]);
  for (const t of G.tracers) { const k = t.life / t.t; L.push([t.x2 ?? t.x1, t.y2 ?? t.y1, 70, t.col || '#ffd080', .5 * k]); }
  for (const p of G.players) {
    if (!p.alive) continue;
    // a soft key light that follows each fighter so nobody disappears into the dark
    L.push([p.x, p.y - 50, 170, '#ffffff', .32]);
    if (p.weapon && p.weapon.glow) L.push([p.joints[6].x, p.joints[6].y, 150, p.weapon.glow, .7]);
    const P = p.cos && PAINTS[p.cos[4] - 1]; if (P && P.glow) L.push([p.x, p.y - 40, 130, P.glow, .55]);
    if (p.titan) L.push([p.x, p.y - 50, 260, p.titan.col, .8]);
    if (p.beamSegs) for (const s of p.beamSegs) L.push([s[2] ?? s[0], s[3] ?? s[1], 140, '#ff3355', .8]);
  }
  for (const h of m.hangers) if (h.alive) L.push([h.ex ?? h.x, (h.ey ?? h.y) + 10, 240, m.theme.light, .75]);
  for (const b of G.bombs) L.push([b.x, b.y, 90, '#ff4040', .35 + .35 * Math.sin(G.t * 12)]);
  if (m.lava) for (let x = -200; x < m.W + 200; x += 220) L.push([x, m.lava.y, 300, '#ff6a1a', .8]);
  for (const q of m.propLights || []) L.push([q.x + (G.cam.x - m.W / 2) * (1 - q.p), q.y + (G.cam.y - m.H / 2) * (1 - q.p) * .55, 120, q.col, .6]);
  if (G.boss && !G.boss.gone) L.push([G.boss.x, G.boss.y, 340, G.boss.core || '#ff3355', .8]);
  return L;
}
function drawLightMap() {
  const m = G.map, t0 = performance.now(), M = ctx.getTransform();
  const s = .25, w = Math.max(2, Math.round(VW * s)), h = Math.max(2, Math.round(VH * s)), C = REAL.lm;
  if (C.width !== w || C.height !== h) { C.width = w; C.height = h; }
  const g = C.getContext('2d'), amb = realAmbient(m);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = amb.col; g.fillRect(0, 0, w, h);
  // the sky end of the screen keeps a little more light
  const sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, 'rgba(255,255,255,' + ((1 - amb.a) * .35) + ')'); sk.addColorStop(.6, 'rgba(255,255,255,0)');
  g.globalCompositeOperation = 'lighter'; g.fillStyle = sk; g.fillRect(0, 0, w, h);
  const k = s / DPR; g.setTransform(M.a * k, M.b * k, M.c * k, M.d * k, M.e * k, M.f * k);
  for (const [x, y, r, col, a] of realLights(m)) { if (a <= .01) continue; g.globalAlpha = Math.min(1, a); g.drawImage(glowSprite(col), x - r, y - r, r * 2, r * 2); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(C, 0, 0, VW, VH); ctx.restore();
  // a slow machine drops it by itself rather than dropping frames
  const ms = performance.now() - t0; REAL.slowT = ms > 5 ? REAL.slowT + 1 / 60 : Math.max(0, REAL.slowT - 1 / 60);
  if (REAL.slowT > 3) { REAL.ok = false; try { coinToast('Realistic lighting turned off to keep the game smooth (Settings)'); } catch (e) { } }
}
// soft contact shadows: darker and tighter the closer a thing is to the floor
function realShadow(g, x, y, w, maxD = 260) {
  const gb = groundBelow(x, y - 4, maxD); if (!gb) return;
  const d = Math.max(0, gb.y - y), a = .34 * (1 - d / maxD); if (a <= .02) return;
  const ww = w * (1 + d / 300), gr = g.createRadialGradient(x, gb.y, 0, x, gb.y, ww);
  gr.addColorStop(0, 'rgba(0,0,0,' + a + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.translate(x, gb.y); g.scale(1, .2); g.translate(-x, -gb.y); g.fillStyle = gr; g.beginPath(); g.arc(x, gb.y, ww, 0, TAU); g.fill(); g.restore();
}
function drawRealShadows(g) {
  for (const r of G.rags) { if (!r.pts || !r.pts.length) continue; let x = 0, y = -1e9; for (const q of r.pts) { x += q.x; y = Math.max(y, q.y); } realShadow(g, x / r.pts.length, y, r.gib ? 14 : 30); }
  for (const p of G.props) if (p.alive) realShadow(g, p.x, p.y, (p.w || 30) * .7, 200);
  for (const it of G.items) realShadow(g, it.x, it.y + 6, 16, 200);
}
// depth of field: the far background layers are softened once per stage
function realDof(m) {
  if (!m.layers || m._dof === !!realOn() || !IFILTER) return;
  for (const L of m.layers) {
    if (!L.sharp) L.sharp = L.img;
    if (realOn() && L.p < .6) {
      if (!L.soft) { const c = document.createElement('canvas'); c.width = L.img.width; c.height = L.img.height; const g = c.getContext('2d'); g.filter = 'blur(' + (L.p < .3 ? 3 : 1.6) + 'px)'; g.drawImage(L.sharp, 0, 0); L.soft = c; }
      L.img = L.soft;
    } else L.img = L.sharp;
  }
  m._dof = !!realOn();
}
function realGrain() {
  if (!REAL.grain) { const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'), id = g.createImageData(160, 160), r = mulberry(21);
    for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (r() - .5) * 90; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    g.putImageData(id, 0, 0); REAL.grain = ctx.createPattern(c, 'repeat'); }
  ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .07;
  ctx.translate(-((Math.random() * 160) | 0), -((Math.random() * 160) | 0)); ctx.fillStyle = REAL.grain; ctx.fillRect(0, 0, VW + 160, VH + 160); ctx.restore();
}
// dust drifting through the air, catching the light
function realMotes(rdt) {
  const M = REAL.motes; if (!M.length) for (let i = 0; i < 46; i++) M.push({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .9, ph: Math.random() * TAU });
  const m = G.map, col = m.theme.light; ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalCompositeOperation = 'lighter';
  for (const q of M) {
    q.ph += rdt * .7; q.x += (Math.sin(q.ph) * .004 + .002) * rdt * q.z; q.y += (Math.cos(q.ph * .8) * .003 - .001) * rdt * q.z;
    const x = (((q.x - G.cam.x * .0004 * q.z) % 1) + 1) % 1 * VW, y = (((q.y - G.cam.y * .0004 * q.z) % 1) + 1) % 1 * VH;
    ctx.globalAlpha = (.12 + .14 * Math.sin(q.ph * 2.3)) * q.z; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, .7 + q.z * 1.1, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// hooks into the frame: the light map goes over the world, before the glow/additive pass
const _drawKillCamR = drawKillCam;
drawKillCam = function (g) { _drawKillCamR(g); if (realOn()) drawLightMap(); };
const _drawDecalsR = drawDecals;
drawDecals = function (g) { _drawDecalsR(g); if (realOn()) drawRealShadows(g); };
const _drawWeatherR = drawWeather;
let _realT = performance.now();
drawWeather = function (g) {
  _drawWeatherR(g);
  if (!realOn()) return;
  const now = performance.now(), rdt = Math.min(.05, (now - _realT) / 1000); _realT = now;
  realMotes(rdt); realGrain();
};
const _renderR = render;
render = function (rdt) { if (G.map) realDof(G.map); return _renderR(rdt); };
// the bloom pass belonged to the flat look's "off" list; with realistic lighting it comes back
const _drawBloomR = drawBloom;
drawBloom = function (rdt) {
  if (!realOn() || !IFILTER || !BLOOM.ok) return _drawBloomR(rdt);
  const t0 = performance.now(), w = Math.max(2, (cv.width / 4) | 0), h = Math.max(2, (cv.height / 4) | 0), A = BLOOM.a, B = BLOOM.b;
  if (A.width !== w || A.height !== h) { A.width = B.width = w; A.height = B.height = h; }
  const ga = A.getContext('2d'), gb = B.getContext('2d');
  ga.setTransform(1, 0, 0, 1, 0, 0); ga.filter = 'brightness(.7) contrast(3.4) saturate(1.3)'; ga.drawImage(cv, 0, 0, w, h); ga.filter = 'none';
  gb.setTransform(1, 0, 0, 1, 0, 0); gb.clearRect(0, 0, w, h); gb.filter = 'blur(' + Math.max(2, (w / 140) | 0) + 'px)'; gb.drawImage(A, 0, 0); gb.filter = 'none';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .3; ctx.drawImage(B, 0, 0, cv.width, cv.height); ctx.restore();
  const ms = performance.now() - t0; BLOOM.slowT = ms > 6 ? BLOOM.slowT + rdt : Math.max(0, BLOOM.slowT - rdt); if (BLOOM.slowT > 3) BLOOM.ok = false;
};
