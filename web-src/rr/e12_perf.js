
// ================================================================
//  1) No hit-freeze: hits no longer pause the game for a few frames.
//  2) Dead bodies can still be shot and cut: bullet holes, cuts, blood, and the body jolts.
//  3) Low performance mode for weak devices: lower render resolution, fewer particles,
//     simpler blood drawing, no weather / lights / flash frames, and an optional FPS counter.
// ================================================================
hitStop = function () { };   // the micro-freeze on hits read as lag

// ---------- shooting corpses ----------
function ragHitAt(x1, y1, x2, y2, skip, pad) {   // first ragdoll bone the segment touches: { r, bone, t, at }
  let best = null;
  for (const r of G.rags) {
    if (!r.pts || r.burnt || (skip && skip.has(r))) continue;
    const J = r.gib ? gibJoints(r) : r.pts; if (!J || J.length < 11) continue;
    for (let k = 0; k < BONES.length; k++) {
      const [a, b] = BONES[k], A = J[a], B = J[b]; if (!A || !B) continue;
      if (k === 0 && r.noHead) continue;
      const rad = k === 0 ? 10 : 4.5 + (pad || 0);
      for (let i = 0; i <= 4; i++) {
        const tt = i / 4, px = k === 0 ? A.x : A.x + (B.x - A.x) * tt, py = k === 0 ? A.y : A.y + (B.y - A.y) * tt;
        const s = segCircle(x1, y1, x2, y2, px, py, rad);
        if (s !== null && (!best || s < best.at)) best = { r, bone: k, t: k === 0 ? .5 : tt, at: s, x: px, y: py };
        if (k === 0) break;
      }
    }
  }
  return best;
}
function corpseHit(h, type, dmg, ux, uy) {
  const r = h.r;
  if (!r.wounds) r.wounds = (r.pl && r.pl.wounds) ? r.pl.wounds.slice() : [];
  const R = mulberry((Math.random() * 1e9) | 0), seg = BONE2W[h.bone];
  const [a, b] = WSEGS[seg];
  r.wounds.push({ a, b, t: clamp(h.t, .08, .95), dx: ux, dy: uy, spurt: 0, side: (R() - .5) * 1.4, type, sz: clamp(dmg / 14, .7, 2.2) * (type === 'big' ? 1.4 : 1), ang: (R() - .5) * 1.2, born: G.t, sd: (R() * 1e9) | 0, drip: .6 + R() * .6 });
  if (r.wounds.length > 40) r.wounds.shift();
  // the body jolts with the hit
  r.asleep = false; r.sleepT = 0;
  const push = clamp(dmg * 9, 60, 420) * STEP;
  for (const q of r.pts) { const d = Math.hypot(q.x - h.x, q.y - h.y); if (d < 26) { const f = 1 - d / 26; q.px -= ux * push * f; q.py -= uy * push * f + push * .25 * f; } }
  // blood out of the hole: a spray carried with the shot and a little back-spatter
  const sp = SET.fx ? 1 : .5;
  paint(h.x, h.y, ux, uy - .2, BLOOD, Math.round(clamp(dmg / 2, 4, 16) * sp));
  paint(h.x, h.y, -ux * .5, -uy * .5 - .5, BLOOD, Math.round(3 * sp));
  part(h.x, h.y, ux * 60, uy * 60 - 10, .45, 5, '#7a0a12', 'mist', { grow: 14, dr: 3.5 });
  if (h.bone === 0 && dmg >= 20 && SET.chunks !== false && SET.gore === 'extreme' && Math.random() < .35) popGore(h.x, h.y, ux * 300, uy * 300 - 150, 'brain', 2);
}
// projectiles: bullets pass through bodies, leaving a hole in each one they cross
const _updateProjsC = updateProjs;
updateProjs = function (dt) {
  for (const b of G.projs) {
    if (b.dead || b.type !== 'bullet' && b.type !== 'ice' && b.type !== 'pellet') continue;
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
    if (!b.ragHit) b.ragHit = new Set();
    const h = ragHitAt(b.x, b.y, nx, ny, b.ragHit); if (!h) continue;
    b.ragHit.add(h.r);
    const w = b.w || {}, sp = Math.hypot(b.vx, b.vy) || 1;
    corpseHit(h, w.cat === 'shotgun' ? 'pellet' : (w.cat === 'sniper' || w.id === 'revolver' || w.id === 'dmr') ? 'big' : 'bullet', b.dmg || w.dmg || 12, b.vx / sp, b.vy / sp);
  }
  return _updateProjsC(dt);
};
// hitscan guns
const _hitscanC = hitscan;
hitscan = function (owner, x, y, ang, w, depth) {
  const r = _hitscanC(owner, x, y, ang, w, depth);
  if (depth) return r;
  const R = 3600, x2 = x + Math.cos(ang) * R, y2 = y + Math.sin(ang) * R;
  let tEnd = 1; if (!w.wallPierce) { const wh = rayWalls(x, y, x2, y2); if (wh) tEnd = wh.t; }
  if (!w.pierce) for (const p of G.players) { if (!p.alive || p === owner) continue; const s = segRect(x, y, x2, y2, p.x - p.w / 2 - 4, p.y - p.h - 4, p.w + 8, p.h + 4); if (s && s.t < tEnd) tEnd = s.t; }
  const ex = x + (x2 - x) * tEnd, ey = y + (y2 - y) * tEnd, seen = new Set(); let n = 0;
  while (n++ < 4) { const h = ragHitAt(x, y, ex, ey, seen); if (!h) break; seen.add(h.r); corpseHit(h, ENERGY.has(w.id) ? 'energy' : (w.cat === 'sniper' || w.id === 'revolver' || w.id === 'dmr') ? 'big' : 'bullet', w.dmg || 12, Math.cos(ang), Math.sin(ang)); }
  return r;
};
// melee blades and fists on bodies lying around
const _swingCheckC = Player.prototype.swingCheck;
Player.prototype.swingCheck = function () {
  _swingCheckC.call(this);
  const w = this.weapon; if (!w || !this.swingHits) return; const pr = 1 - this.swingT / this.swingDur; if (pr < .12 || pr > .9) return;
  const b = this.bladeSeg(), h = ragHitAt(b.hx, b.hy, b.tx, b.ty, this.swingHits, 2); if (!h) return;
  this.swingHits.add(h.r);
  const t = (w.id === 'bat' || w.id === 'hammer') ? 'blunt' : w.id === 'spear' ? 'stab' : 'slash';
  corpseHit(h, t, w.dmg, Math.cos(this.aim), Math.sin(this.aim) * .5);
  if (t === 'slash') slashSpray(h.x, h.y, b.a + this.face * Math.PI / 2, w.dmg * .7);
  Snd.punch();
};

// ---------- low performance mode ----------
if (SET.perf === undefined) SET.perf = (typeof TOUCH !== 'undefined' && TOUCH.on && ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4));
if (SET.fps === undefined) SET.fps = false;
const PERF = { applied: null, fps: 60, acc: 0, n: 0, scale: .7, low: 0, high: 0, last: 0 };
const _resizeP = resize;
resize = function () {
  _resizeP();
  if (SET.perf) { DPR = Math.min(1, devicePixelRatio || 1) * PERF.scale; cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR); }
};
removeEventListener('resize', _resizeP); addEventListener('resize', () => resize());
function perfApply() {
  if (PERF.applied === !!SET.perf) return; PERF.applied = !!SET.perf;
  if (SET.perf) { if (SET._fxKeep === undefined) SET._fxKeep = SET.fx; SET.fx = 0; }
  else if (SET._fxKeep !== undefined) { SET.fx = SET._fxKeep; delete SET._fxKeep; }
  cv.style.imageRendering = SET.perf ? 'auto' : '';
  resize();
}
setInterval(perfApply, 250); perfApply();
// watches the real frame rate while a match is running: a slow device switches itself into low performance mode,
// and in that mode the resolution steps down (or back up) to hold a smooth frame rate
function perfAdapt() {
  const live = G.map && !G.paused && !G.attract && !document.hidden && !G.cine;
  if (!live) { PERF.low = PERF.high = 0; return; }
  const f = PERF.fps;
  if (!SET.perf) {
    PERF.low = f < 40 ? PERF.low + 1 : Math.max(0, PERF.low - 1);
    if (PERF.low >= 6 && SET.autoPerf !== false) { SET.perf = true; SET.autoPerf = false; saveSet(); perfApply(); PERF.low = 0; try { coinToast('Low performance mode turned on for smoother play (Settings)'); } catch (e) { } }
    return;
  }
  PERF.low = f < 40 ? PERF.low + 1 : 0; PERF.high = f >= 57 ? PERF.high + 1 : 0;
  if (PERF.low >= 4 && PERF.scale > .46) { PERF.scale = Math.max(.45, PERF.scale - .08); PERF.low = 0; resize(); }
  else if (PERF.high >= 10 && PERF.scale < .7) { PERF.scale = Math.min(.7, PERF.scale + .08); PERF.high = 0; resize(); }
}
// fewer, cheaper effects
const _updateWeatherP = updateWeather; updateWeather = function (rdt, m) { if (SET.perf) return; return _updateWeatherP(rdt, m); };
const _drawWeatherP = drawWeather; drawWeather = function (g) { if (SET.perf) return; return _drawWeatherP(g); };
const _glowP = glow; glow = function (g, x, y, r, col, a) { if (SET.perf && r > 60) return; return _glowP(g, x, y, r, col, a); };
const asClassic = fn => function () { if (!SET.perf || SET.gore !== 'extreme') return fn.apply(this, arguments); SET.gore = 'classic'; try { return fn.apply(this, arguments); } finally { SET.gore = 'extreme'; } };
drawDecals = asClassic(drawDecals); drawWounds = asClassic(drawWounds);
function perfTrim() {
  if (!SET.perf || !G.map) return;
  if (G.parts.length > 160) G.parts.splice(0, G.parts.length - 160);
  if (G.decals.length > 260) G.decals.splice(0, G.decals.length - 260);
  if (G.lights.length > 6) G.lights.splice(0, G.lights.length - 6);
  if (G.rags.length > 8) G.rags.splice(0, G.rags.length - 8);
  if (typeof JETS !== 'undefined' && JETS.length > 4) JETS.splice(0, JETS.length - 4);
}
// FPS readout (top-left), measured over half a second
const _renderP = render;
render = function (rdt) {
  perfTrim(); _renderP(rdt);
  const nw = performance.now(), fd = PERF.last ? Math.min(1, (nw - PERF.last) / 1000) : 0; PERF.last = nw;
  PERF.acc += fd; PERF.n++; if (PERF.acc >= .5) { PERF.fps = Math.round(PERF.n / PERF.acc); PERF.acc = 0; PERF.n = 0; perfAdapt(); }
  if (SET.fps) { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.font = '800 13px system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(6, VH - 26, 74, 20); ctx.fillStyle = PERF.fps >= 55 ? '#6dff7a' : PERF.fps >= 35 ? '#ffd23a' : '#ff5a5a'; ctx.fillText(PERF.fps + ' FPS' + (SET.perf ? ' ⚡' : ''), 12, VH - 11); }
};

// cheap impact frames for low performance mode: the frozen scene is inked once at a third of the
// resolution when the frame starts, then every flash/smear just stretches that small picture
const IMPC = { c: document.createElement('canvas'), ci: document.createElement('canvas') };
const _snapImpactP = snapImpact;
snapImpact = function () {
  if (!SET.perf) return _snapImpactP();
  const w = Math.max(64, Math.round(VW / 3)), h = Math.max(36, Math.round(VH / 3));
  for (const k of ['c', 'ci']) { const c = IMPC[k]; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  const g = IMPC.c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.filter = 'none';
  g.drawImage(cv, 0, 0, w, h);
  if (IFILTER) { const t = IMPC.ci.getContext('2d'); t.filter = 'none'; t.globalCompositeOperation = 'source-over'; t.drawImage(IMPC.c, 0, 0); g.filter = 'grayscale(1) brightness(1.7) contrast(30)'; g.drawImage(IMPC.ci, 0, 0); g.filter = 'none'; }
  else {   // no canvas filters (older Safari): threshold the small picture by hand
    const d = g.getImageData(0, 0, w, h), a = d.data; let L = 0; for (let i = 0; i < a.length; i += 4) L += a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11; const th = L / (a.length / 4);
    for (let i = 0; i < a.length; i += 4) { const v = (a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) > th ? 255 : 0; a[i] = a[i + 1] = a[i + 2] = v; a[i + 3] = 255; } g.putImageData(d, 0, 0);
  }
  const gi = IMPC.ci.getContext('2d'); gi.setTransform(1, 0, 0, 1, 0, 0); gi.filter = 'none'; gi.globalCompositeOperation = 'source-over'; gi.drawImage(IMPC.c, 0, 0);
  gi.globalCompositeOperation = 'difference'; gi.fillStyle = '#fff'; gi.fillRect(0, 0, w, h); gi.globalCompositeOperation = 'source-over';
  G.impactSnapped = true;
};
const _inkSceneP = inkScene;
inkScene = function (sx, sy, zoom, invert) {
  if (!SET.perf) return _inkSceneP(sx, sy, zoom, invert);
  ctx.save(); impXf(zoom); ctx.imageSmoothingEnabled = false; ctx.drawImage(invert ? IMPC.ci : IMPC.c, 0, 0, VW, VH); ctx.restore();
};
const _smearSceneP = smearScene;
smearScene = function (sx, sy, z) {
  if (!SET.perf) return _smearSceneP(sx, sy, z);
  inkScene(sx, sy, z, false); for (let i = 1; i <= 2; i++) { ctx.globalAlpha = .3; inkScene(sx, sy, z * (1 + i * .12), false); } ctx.globalAlpha = 1;
};

// ---- low performance mode: the whole backdrop (sky, distant layers, fog) is drawn into one small buffer,
// redrawn only when the camera moves, then stretched over the screen in a single copy
const PBG = { c: null, g: null, key: '', grad: null, gk: '' };
function perfBG(m) {
  const sc = Math.max(.25, DPR * .5), bw = Math.max(64, Math.round(VW * sc)), bh = Math.max(48, Math.round(VH * sc));
  if (!PBG.c) { PBG.c = document.createElement('canvas'); PBG.g = PBG.c.getContext('2d', { alpha: false }); }
  const B = PBG.c, g = PBG.g;
  if (B.width !== bw || B.height !== bh) { B.width = bw; B.height = bh; PBG.key = ''; }
  const c = G.cam, key = m.def.id + '|' + Math.round(c.x / 3) + '|' + Math.round(c.y / 3) + '|' + Math.round(c.z * 120) + '|' + bw + 'x' + bh;
  if (key !== PBG.key) {
    PBG.key = key; const th = m.theme;
    g.setTransform(sc, 0, 0, sc, 0, 0);
    const gk = m.def.id + '|' + VH;
    if (PBG.gk !== gk) { PBG.gk = gk; const gr = g.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, th.sky[0]); gr.addColorStop(.62, th.sky[1]); gr.addColorStop(1, th.sky[2]); PBG.grad = gr;
      const fg = g.createLinearGradient(0, VH * .35, 0, VH); fg.addColorStop(0, rgba(th.fog, 0)); fg.addColorStop(1, rgba(th.fog, .16)); PBG.fog = fg; }
    g.fillStyle = PBG.grad; g.fillRect(0, 0, VW, VH);
    if (th.sun) { const s = th.sun, r = s.r * Math.min(1.4, VH / 800); g.fillStyle = s.c; g.beginPath(); g.arc(VW * s.x, VH * s.y, r, 0, TAU); g.fill(); }
    g.setTransform(sc * c.z, 0, 0, sc * c.z, sc * (VW / 2 - c.x * c.z), sc * (VH / 2 - c.y * c.z));
    for (const L of m.layers) { const sx = (c.x - m.W / 2) * (1 - L.p), sy = (c.y - m.H / 2) * (1 - L.p) * .55;
      if (L._loSrc !== L.img) { const lw = Math.max(1, Math.round(Math.min(L.img.width, L.w * .45))), lh = Math.max(1, Math.round(L.img.height * lw / L.img.width)), lc = document.createElement('canvas'); lc.width = lw; lc.height = lh; lc.getContext('2d').drawImage(L.img, 0, 0, lw, lh); L._lo = lc; L._loSrc = L.img; }
      g.drawImage(L._lo, L.x + sx, L.y + sy, L.w, L.h); }
    g.setTransform(sc, 0, 0, sc, 0, 0); g.fillStyle = PBG.fog; g.fillRect(0, 0, VW, VH);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(B, 0, 0, cv.width, cv.height);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  return true;
}
// low performance mode: platforms use a small copy of their pre-drawn picture (the full one is 1.5x size and gets shrunk every frame)
const _drawPlatformP = drawPlatform;
drawPlatform = function (g, s, m) {
  if (!SET.perf || !s.img) return _drawPlatformP(g, s, m);
  if (s._loSrc !== s.img) {
    const k = Math.min(1, .55 / (s.RS || 1)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(s.img.width * k)); c.height = Math.max(1, Math.round(s.img.height * k));
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(s.img, 0, 0, c.width, c.height);
    s._loSrc = s.img; s._lo = c; s._loRS = (s.RS || 1) * k;
  }
  const im = s.img, rs = s.RS; s.img = s._lo; s.RS = s._loRS;
  try { return _drawPlatformP(g, s, m); } finally { s.img = im; s.RS = rs; }
};
