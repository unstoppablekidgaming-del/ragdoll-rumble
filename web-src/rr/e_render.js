
// ================================================================
//  RENDERING
// ================================================================
const cv = document.getElementById('c'), ctx = cv.getContext('2d', { alpha: false });
let VW = innerWidth, VH = innerHeight, DPR = 1, vignette = null;
function resize() {
  DPR = Math.min(2, devicePixelRatio || 1); VW = innerWidth; VH = innerHeight;
  cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
  vignette = document.createElement('canvas'); vignette.width = 256; vignette.height = 256;
  const g = vignette.getContext('2d'), gr = g.createRadialGradient(128, 128, 60, 128, 128, 182);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
}
addEventListener('resize', resize); resize();
const glowCache = {};
function glowSprite(col) {
  let c = glowCache[col]; if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(.22, rgba(col, .45)); gr.addColorStop(.55, rgba(col, .12)); gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); glowCache[col] = c; return c;
}
function glow(g, x, y, r, col, a = 1) { g.globalAlpha = a; g.drawImage(glowSprite(col), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
const STARS = []; { const r = mulberry(42); for (let i = 0; i < 260; i++) STARS.push({ x: r(), y: r(), s: r() * 1.6 + .3, tw: r() * TAU, sp: r() * 3 + 1 }); }

// ---------------- map loading ----------------
const mapCache = {};
function loadMap(def) {
  const theme = THEMES[def.theme];
  const m = { def, theme, W: def.W, H: def.H, grav: def.grav || 1, killY: def.H + 260, t: 0,
    plats: def.plats.map(p => Object.assign({}, p, { swing: p.swing ? Object.assign({ w: 0 }, p.swing) : null, ox: p.x, oy: p.y, alive: true, dx: 0, dy: 0, hp: p.hp || 0, maxhp: p.hp || 0, crT: 0, load: 0, falling: false, rot: 0, tilt: null })),
    saws: (def.saws || []).map(s => Object.assign({}, s, { x: s.ax, y: s.ay, rot: 0 })), spikes: def.spikes || [],
    lava: def.lava ? Object.assign({}, def.lava, { y: def.lava.base, k: 0 }) : null,
    crushers: (def.crushers || []).map(c => Object.assign({}, c, { y: 300, state: 0 })), lasers: (def.lasers || []).map(l => Object.assign({}, l, { state: 0, ang: l.a0 * Math.PI, ex: l.x, ey: l.y })), geysers: (def.geysers || []).map(g => Object.assign({}, g, { state: 0, h: 0, top: 2000 })), strikes: [], balls: (def.balls || []).map(b => Object.assign({}, b, { bx: b.x, by: b.y + b.len, vx: 0, vy: 0, th: 0, rot: 0, cd: new Map() })), hangers: (def.hangers || []).map(h => Object.assign({}, h, { th: 0, w: 0, hp: 260, alive: true, attached: true, ex: h.x, ey: h.y + h.len, ang: Math.PI / 2, warm: 1.2, on: false, bx: h.x, by: h.y + 2000, off: 0, vx: 0, vy: 0, vr: 0 })), tilting: false, boltT: 3, wind: { state: 0, t: rand(3, 5), dir: 1 }, windF: 0 };
  const ck = def.id + '|' + (SET.look || 'minimal');
  let cache = mapCache[ck];
  if (!cache) { cache = mapCache[ck] = { plats: [], layers: null }; }
  m.plats.forEach((p, i) => {
    p.style = p.style || (p.mat === 'ice' ? 'ice' : p.hp > 0 ? 'wood' : theme.plat);
    if (!p.conv && !p.bouncy) { if (!cache.plats[i]) cache.plats[i] = renderPlatform(p, m); p.img = cache.plats[i].img; p.RS = cache.plats[i].RS; p.shadow = cache.plats[i].shadow; }
  });
  if (!cache.layers) cache.layers = buildLayers(m);
  m.layers = cache.layers;
  return m;
}

// ---------------- weapon art ----------------
const WART = {
  uzis: [['#2a2d33', -2, -13, 20, 6], ['#2a2d33', -4, -5, 22, 8], ['#1d1f25', 0, 2, 5, 10], ['#1d1f25', 8, 2, 4, 12], ['#4a515c', -4, -5, 22, 2]],
  lmg: [['#3d4a3a', -16, -5, 16, 9], ['#2a2d33', 0, -6, 36, 10], ['#1d1f25', 36, -3, 16, 4], ['#c8a030', 6, 4, 12, 8], ['#1d1f25', 2, 4, 5, 10], ['#5a606b', 0, -6, 36, 2], ['#1d1f25', 30, 2, 3, 8]],
  pulse: [['#2b3442', -14, -4, 14, 8], ['#3a4656', 0, -6, 34, 11], ['#7df9ff', 4, -2, 22, 2], ['#1d1f25', 34, -3, 10, 5], ['#1d1f25', 4, 5, 5, 9]],
  nailer: [['#d89a1e', -8, -6, 24, 12], ['#2a2d33', 16, -3, 16, 6], ['#1d1f25', -4, 6, 6, 10], ['#c8d0dc', 30, -1, 4, 2], ['#b07a10', -8, -6, 24, 2]],
  drum: [['#2a2d33', -14, -4, 14, 8], ['#2a2d33', 0, -5, 34, 7], ['#1d1f25', 30, -4, 10, 5], ['#4a3020', 6, 2, 16, 14], ['#3a2418', 8, 4, 12, 10], ['#1d1f25', 0, 2, 4, 9]],
  flak: [['#5a3a2a', -12, -6, 16, 12], ['#3a3e47', 2, -8, 34, 16], ['#ffb347', 6, -2, 24, 3], ['#1d1f25', 36, -6, 8, 12], ['#1d1f25', 4, 8, 6, 8]],
  dmr: [['#4a3a2a', -18, -3, 18, 8], ['#2a2d33', 0, -4, 40, 6], ['#1d1f25', 40, -2, 14, 3], ['#111111', 8, -11, 14, 5], ['#c8a030', 18, -10, 2, 3], ['#1d1f25', 6, 2, 5, 10]],
  mortar: [['#4a5a3a', -10, -8, 52, 16], ['#2f3a25', 38, -10, 8, 20], ['#1d1f25', 0, 8, 6, 8], ['#c8a030', -10, -8, 4, 16], ['#6a7a50', -6, -8, 40, 3]],
  axe: [['#6b4a2e', -6, -2, 60, 4], ['#3a3e47', 40, -16, 16, 14], ['#9aa4b2', 42, -16, 14, 3], ['#3a3e47', 40, 2, 16, 12], ['#c8a030', 38, -3, 4, 6]],
  katana: [['#1a1a22', -8, -2, 16, 4], ['#c8a030', 8, -5, 3, 10], ['#dfe8f0', 11, -2, 56, 3], ['#ffffff', 11, -2, 56, 1]],
  bat: [['#8a5a2e', -6, -2, 24, 4], ['#a06a36', 18, -4, 38, 8], ['#c8d0dc', 24, -7, 2, 3], ['#c8d0dc', 34, -8, 2, 3], ['#c8d0dc', 44, -8, 2, 3], ['#c8d0dc', 30, 4, 2, 3], ['#c8d0dc', 40, 4, 2, 3], ['#c8d0dc', 50, 4, 2, 3]],
  scythe: [['#5a3a22', -10, -2, 86, 4], ['#c9d4de', 70, -26, 6, 26], ['#c9d4de', 52, -30, 24, 5], ['#7c8a99', 48, -28, 8, 3]],
  pistol: [['#2d3038', -2, -4, 20, 6], ['#1d1f25', -2, -1, 6, 10], ['#5a606b', 0, -4, 18, 2]],
  revolver: [['#6b4a2e', -3, -1, 7, 11], ['#3a3e47', -2, -6, 12, 9], ['#2a2d33', 8, -5, 22, 5], ['#8c95a4', 8, -5, 22, 2]],
  burst: [['#1f3a4a', -2, -4, 22, 7], ['#14262f', -2, 0, 6, 10], ['#4ff0ff', 4, -3, 12, 2]],
  smg: [['#2a2d33', -6, -5, 32, 8], ['#1d1f25', 0, 2, 5, 10], ['#1d1f25', 11, 2, 4, 13], ['#4a515c', -6, -5, 32, 2]],
  ak: [['#7a4a22', -16, -4, 13, 8], ['#2a2d33', -3, -5, 30, 8], ['#7a4a22', 18, -3, 14, 5], ['#1d1f25', 30, -3, 12, 3], ['#1d1f25', 8, 2, 6, 13], ['#1d1f25', 0, 2, 4, 9]],
  minigun: [['#3a3e47', -12, -9, 32, 18], ['#1d1f25', 20, -7, 28, 3], ['#1d1f25', 20, -2, 28, 3], ['#1d1f25', 20, 3, 28, 3], ['#2a2d33', -6, 9, 9, 8], ['#c8a030', -10, -9, 4, 18], ['#5a606b', 42, -8, 4, 15]],
  shotgun: [['#7a4a22', -15, -3, 15, 9], ['#2a2d33', 0, -4, 26, 6], ['#9a6a36', 10, 1, 14, 4], ['#1d1f25', 24, -4, 14, 4]],
  boom: [['#7a4a22', -15, -3, 15, 9], ['#2a2d33', 0, -5, 32, 4], ['#3a3e47', 0, -1, 32, 4], ['#9a6a36', 4, 3, 12, 4]],
  sniper: [['#3d4a3a', -18, -3, 20, 8], ['#2a2d33', 0, -4, 36, 6], ['#1d1f25', 34, -3, 24, 3], ['#111', 6, -12, 18, 6], ['#6af', 22, -11, 2, 4], ['#1d1f25', 4, 2, 5, 10]],
  rail: [['#2a2d33', -12, -6, 32, 12], ['#6af0ff', -8, -2, 26, 4], ['#3a3e47', 20, -6, 32, 4], ['#3a3e47', 20, 2, 32, 4], ['#1d1f25', 2, 6, 5, 9]],
  gl: [['#3c4a2e', -8, -7, 28, 14], ['#2a2d33', 18, -6, 18, 12], ['#1d1f25', 0, 7, 5, 8], ['#5a6a40', -4, -3, 18, 6]],
  rocket: [['#3c4a2e', -22, -6, 68, 12], ['#2a2d33', 40, -8, 8, 16], ['#1d1f25', -2, 6, 6, 9], ['#c03030', -22, -6, 6, 12], ['#5a6a40', -10, -6, 30, 3]],
  seeker: [['#5a2a5a', -14, -6, 50, 12], ['#ff5ad8', -10, -1, 30, 2], ['#2a2d33', 30, -7, 8, 14], ['#1d1f25', 0, 6, 5, 9]],
  laser: [['#3a3e47', -10, -5, 40, 10], ['#ff3355', -4, -1, 30, 2], ['#1d1f25', 30, -3, 12, 6], ['#1d1f25', 2, 5, 5, 9]],
  flamer: [['#a8301a', -10, -9, 14, 18], ['#3a3e47', 4, -4, 28, 8], ['#1d1f25', 30, -5, 10, 10], ['#ffb020', 36, -2, 6, 4], ['#1d1f25', 6, 4, 5, 9]],
  blackhole: [['#2a1a3a', -8, -7, 30, 14], ['#b56bff', -4, -2, 22, 4], ['#1d1f25', 22, -9, 16, 18], ['#1d1f25', 2, 7, 5, 8]],
  cryo: [['#2a3a4a', -8, -5, 30, 10], ['#9ef0ff', -4, -1, 26, 2], ['#bff4ff', 22, -7, 14, 14], ['#1d1f25', 2, 5, 5, 9]],
  tesla: [['#3a3020', -6, -5, 22, 10], ['#c08a30', 16, -8, 4, 16], ['#c08a30', 22, -6, 4, 12], ['#c08a30', 28, -4, 4, 8], ['#1d1f25', 0, 5, 5, 9]],
  nova: [['#5a2a10', -6, -7, 26, 14], ['#ffb347', -2, -3, 18, 6], ['#ff6a1a', 20, -9, 8, 18], ['#1d1f25', 2, 6, 5, 8]],
  sunburst: [['#4a2a1a', -18, -8, 60, 16], ['#ffd23a', -14, -3, 40, 6], ['#2a2d33', 40, -10, 10, 20], ['#ff6a1a', 44, -6, 4, 12], ['#1d1f25', -2, 8, 6, 9]],
  bouncer: [['#2a5a2a', -6, -6, 26, 12], ['#7dff9a', 4, -2, 10, 4], ['#1d1f25', 20, -5, 10, 10], ['#1d1f25', 0, 6, 5, 8]],
};

// ---- realistic weapon textures: every WART weapon is pre-rendered once at 4x with material shading ----
const WSPR = {};
function wMat(c) {
  const [r, gg, b] = hexRgb(c), mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx ? (mx - mn) / mx : 0, l = (mx + mn) / 510;
  if (sat > .55 && l > .45) return 'glow';
  if (r > gg && gg >= b && r - b > 40 && sat > .3 && l < .5 && !(r > 180 && gg > 130)) return 'wood';
  if (r > 170 && gg > 120 && b < 90) return 'brass';
  if (sat < .28) return 'metal';
  return 'paint';
}
function weaponSprite(id, art) {
  let S = WSPR[id]; if (S) return S;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of art) { x0 = Math.min(x0, r[1]); y0 = Math.min(y0, r[2]); x1 = Math.max(x1, r[1] + r[3]); y1 = Math.max(y1, r[2] + r[4]); }
  x0 -= 3; y0 -= 3; x1 += 3; y1 += 3; const K = 4, c = document.createElement('canvas'); c.width = Math.ceil((x1 - x0) * K); c.height = Math.ceil((y1 - y0) * K);
  const g = c.getContext('2d'), R = mulberry(id.length * 977 + id.charCodeAt(0) * 31); g.scale(K, K); g.translate(-x0, -y0);
  // silhouette outline
  g.fillStyle = 'rgba(6,6,10,.85)'; for (const r of art) { g.beginPath(); roundRect(g, r[1] - 1.3, r[2] - 1.3, r[3] + 2.6, r[4] + 2.6, 1.6); g.fill(); }
  for (const r of art) {
    const [col, X, Y, W, H] = r, m = wMat(col), rr = Math.min(1.4, W / 3, H / 3);
    g.save(); g.beginPath(); roundRect(g, X, Y, W, H, rr); g.clip();
    const gr = g.createLinearGradient(0, Y, 0, Y + H);
    if (m === 'metal' || m === 'brass') {
      gr.addColorStop(0, mix(col, '#ffffff', .38)); gr.addColorStop(.22, mix(col, '#ffffff', .12)); gr.addColorStop(.55, col); gr.addColorStop(1, mix(col, '#000000', .45));
      g.fillStyle = gr; g.fillRect(X, Y, W, H);
      for (let i = 0; i < H * 3; i++) { g.fillStyle = R() < .5 ? 'rgba(255,255,255,' + (R() * .07) + ')' : 'rgba(0,0,0,' + (R() * .09) + ')'; g.fillRect(X, Y + R() * H, W, .25); }   // brushed steel
      g.fillStyle = 'rgba(255,255,255,' + (m === 'brass' ? .5 : .32) + ')'; g.fillRect(X, Y + Math.max(.6, H * .18), W, .5);   // specular streak
      if (W > 12 && H > 7) { g.fillStyle = 'rgba(0,0,0,.45)'; for (const sx of [X + 2.5, X + W - 2.5]) { g.beginPath(); g.arc(sx, Y + H / 2, .8, 0, TAU); g.fill(); } g.fillStyle = 'rgba(255,255,255,.35)'; for (const sx of [X + 2.3, X + W - 2.7]) g.fillRect(sx, Y + H / 2 - .7, .5, .4); }   // screws
      if (W > 18 && H <= 6 && H >= 2.5) { g.fillStyle = 'rgba(0,0,0,.25)'; for (let q = X + 4; q < X + W - 3; q += 3) g.fillRect(q, Y + .4, .5, H - .8); }   // vents / grip lines
    } else if (m === 'wood') {
      gr.addColorStop(0, mix(col, '#ffd9a0', .25)); gr.addColorStop(.5, col); gr.addColorStop(1, mix(col, '#000000', .35)); g.fillStyle = gr; g.fillRect(X, Y, W, H);
      g.lineWidth = .35; for (let i = 0; i < H * 1.6 + 2; i++) {   // grain
        const yy = Y + R() * H, a = R() * .25 + .1, ph = R() * 6; g.strokeStyle = R() < .7 ? 'rgba(40,18,4,' + a + ')' : 'rgba(255,220,160,' + a * .6 + ')';
        g.beginPath(); for (let q = 0; q <= W; q += 2) g.lineTo(X + q, yy + Math.sin(q * .25 + ph) * .5); g.stroke();
      }
      if (W > 10 && R() < .8) { const kx = X + W * (.25 + R() * .5), ky = Y + H * (.3 + R() * .4); g.strokeStyle = 'rgba(40,16,2,.45)'; g.lineWidth = .4; g.beginPath(); g.ellipse(kx, ky, 1.8, .9, 0, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(kx, ky, .8, .4, 0, 0, TAU); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(X, Y, W, .5);
    } else if (m === 'glow') {
      gr.addColorStop(0, mix(col, '#ffffff', .7)); gr.addColorStop(.5, col); gr.addColorStop(1, mix(col, '#000000', .25)); g.fillStyle = gr; g.fillRect(X, Y, W, H);
      g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(X + .5, Y + H * .35, W - 1, Math.max(.4, H * .2));
    } else {   // painted / polymer: matte with wear and chipped edges
      gr.addColorStop(0, mix(col, '#ffffff', .22)); gr.addColorStop(.6, col); gr.addColorStop(1, mix(col, '#000000', .4)); g.fillStyle = gr; g.fillRect(X, Y, W, H);
      for (let i = 0; i < W * H * .25; i++) { g.fillStyle = R() < .5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.07)'; g.fillRect(X + R() * W, Y + R() * H, .5, .5); }
      g.fillStyle = 'rgba(200,205,210,.35)'; for (let i = 0; i < W / 6; i++) g.fillRect(X + R() * W, Y + (R() < .5 ? 0 : H - .6), R() * 2 + .5, .6);
    }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .5; g.strokeRect(X + .25, Y + .25, W - .5, H - .5);   // panel seam
    g.restore();
  }
  // dark bore at the muzzle end
  let mz = null; for (const r of art) if (!mz || r[1] + r[3] > mz[1] + mz[3]) mz = r;
  if (mz && wMat(mz[0]) !== 'glow' && mz[4] <= 12) { g.fillStyle = '#050506'; g.fillRect(mz[1] + mz[3] - 1, mz[2] + mz[4] * .3, 1, Math.max(.8, mz[4] * .4)); }
  return (WSPR[id] = { c, x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
}
function drawWeapon(g, def, x, y, ang, o = {}) {
  g.save(); g.translate(x, y); g.rotate(ang); if (Math.cos(ang) < 0 && def.kind !== 'melee') g.scale(1, -1);
  const sc = o.scale || 1; if (sc !== 1) g.scale(sc, sc);
  if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  const art = WART[def.id];
  if (art) {
    const sp = weaponSprite(def.id, art); g.drawImage(sp.c, sp.x, sp.y, sp.w, sp.h);
    if (o.charge) { glow(g, def.len, 0, 20 + o.charge * 40, '#6af0ff', .5 + o.charge * .5); }
    if (o.spin) { g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(20, -8 + (o.t * 900 % 15), 28, 2); }
  } else if (def.id === 'sword') {
    g.fillStyle = '#2a1a10'; g.fillRect(-6, -2.5, 14, 5); g.fillStyle = '#c8a030'; g.fillRect(7, -8, 4, 16);
    g.beginPath(); g.moveTo(11, -3.5); g.lineTo(def.len - 8, -3); g.lineTo(def.len, 0); g.lineTo(def.len - 8, 3); g.lineTo(11, 3.5); g.closePath();
    g.fillStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke();
    const gr = g.createLinearGradient(0, -4, 0, 4); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.5, '#c9d4de'); gr.addColorStop(1, '#7c8a99'); g.fillStyle = gr; g.fill();
  } else if (def.id === 'hammer') {
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(-4, -3.5, def.len - 8, 7); g.fillStyle = '#7a4a22'; g.fillRect(-3, -2.5, def.len - 10, 5);
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(def.len - 20, -15, 26, 30);
    const gr = g.createLinearGradient(0, -14, 0, 14); gr.addColorStop(0, '#9aa4b2'); gr.addColorStop(1, '#3a4049'); g.fillStyle = gr; g.fillRect(def.len - 18, -13, 22, 26);
    g.fillStyle = '#c8a030'; g.fillRect(def.len - 20, -4, 26, 3);
  } else if (def.id === 'spear') {
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(-14, -3, def.len - 4, 6); g.fillStyle = '#8a5a2e'; g.fillRect(-13, -2, def.len - 6, 4);
    g.beginPath(); g.moveTo(def.len - 20, -7); g.lineTo(def.len + 6, 0); g.lineTo(def.len - 20, 7); g.closePath(); g.fillStyle = '#d8e0ea'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#c03030'; g.fillRect(def.len - 24, -4, 4, 8);
  } else if (def.id === 'blade') {
    g.fillStyle = '#222'; g.fillRect(-6, -3, 16, 6); g.fillStyle = '#888'; g.fillRect(8, -5, 3, 10);
    g.globalCompositeOperation = 'lighter'; glow(g, def.len * .55, 0, def.len * .7, '#ff3df0', .5);
    g.strokeStyle = '#ff3df0'; g.lineCap = 'round'; g.lineWidth = 9; g.globalAlpha = .6; g.beginPath(); g.moveTo(12, 0); g.lineTo(def.len, 0); g.stroke();
    g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(12, 0); g.lineTo(def.len, 0); g.stroke(); g.globalCompositeOperation = 'source-over';
  } else if (def.id === 'grenade') {
    g.fillStyle = '#111'; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill(); g.fillStyle = '#4a5a2e'; g.beginPath(); g.arc(0, 0, 6.5, 0, TAU); g.fill(); g.fillStyle = '#999'; g.fillRect(-2, -10, 5, 4);
  } else if (def.id === 'mine') {
    g.fillStyle = '#111'; g.fillRect(-10, -4, 20, 8); g.fillStyle = '#4a4f57'; g.fillRect(-9, -3, 18, 6); g.fillStyle = '#ff3030'; g.fillRect(-2, -5, 4, 2);
  }
  g.restore();
}

// ---------------- stick figure ----------------
function limb(g, a, b, c) { g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(2 * b.x - (a.x + c.x) / 2, 2 * b.y - (a.y + c.y) / 2, c.x, c.y); g.stroke(); }
function drawStick(g, J, col, o = {}) {
  const outline = o.outline || 'rgba(8,8,16,.92)', back = o.flat ? col : mix(col, '#000000', .2), face = o.face || 1, lw = 7.4, tw = 8.6, hr = 10.6;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const rimC = null;
  const seg = (fn, w, c) => { if (!o.flat) { g.lineWidth = w + 2.2; g.strokeStyle = outline; fn(); } g.lineWidth = w; g.strokeStyle = c; fn(); if (rimC && SET.fx) { g.save(); g.translate(-.9, -1.3); g.globalAlpha = .55; g.lineWidth = w * .32; g.strokeStyle = rimC; fn(); g.restore(); } };
  if (o.cos) cosDraw(g, J, col, face, o.cos, 'back');
  seg(() => limb(g, J[1], J[3], J[4]), lw, back);
  seg(() => limb(g, J[2], J[7], J[8]), lw, back);
  seg(() => { g.beginPath(); g.moveTo(J[2].x, J[2].y); g.quadraticCurveTo((J[1].x + J[2].x) / 2 - face * 2.5, (J[1].y + J[2].y) / 2, J[1].x, J[1].y); if (!o.noHead) g.lineTo(J[0].x, J[0].y); g.stroke(); }, tw, col);
  seg(() => limb(g, J[2], J[9], J[10]), lw, col);
  if (o.cos) cosDraw(g, J, col, face, o.cos, 'body');
  // head
  if (!o.noHead) {
  if (!o.flat) { g.fillStyle = outline; g.beginPath(); g.arc(J[0].x, J[0].y, hr + 1.1, 0, TAU); g.fill(); }
  if (true) g.fillStyle = col; else { const gr = g.createRadialGradient(J[0].x - 4 * face, J[0].y - 4, 1, J[0].x, J[0].y, hr); gr.addColorStop(0, mix(col, '#ffffff', .45)); gr.addColorStop(.6, col); gr.addColorStop(1, mix(col, '#000000', .2)); g.fillStyle = gr; }
  g.beginPath(); g.arc(J[0].x, J[0].y, hr, 0, TAU); g.fill();
  if (o.cos) cosDraw(g, J, col, face, o.cos, 'head');
  }
  if (o.weapon) o.weapon();
  seg(() => limb(g, J[1], J[5], J[6]), lw, col);
  if (o.cos) cosDraw(g, J, col, face, o.cos, 'front');
}
function drawCrown(g, x, y) {
  g.save(); g.translate(x, y); g.fillStyle = '#ffd23a'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(-10, 0); g.lineTo(-11, -12); g.lineTo(-5, -6); g.lineTo(0, -14); g.lineTo(5, -6); g.lineTo(11, -12); g.lineTo(10, 0); g.closePath(); g.stroke(); g.fill();
  g.fillStyle = '#ff3d6a'; g.beginPath(); g.arc(0, -4, 2, 0, TAU); g.fill(); g.restore();
}
function leader() { let best = null, bs = 0, tie = false; for (const p of G.players) { if (p.score > bs) { bs = p.score; best = p; tie = false; } else if (p.score === bs && bs > 0) tie = true; } return tie ? null : best; }
function drawPlayer(g, p) {
  if (cineHidesPlayer(p)) return;
  const J = p.titan ? p.joints : dentedJoints(p), pc = p.cos && p.cos[4] ? paintCol(p.cos[4], G.t, p.idx) : null, base = pc || p.color, col = p.hitT > 0 ? mix(base, '#ffffff', .65) : base;
  { const P = p.cos && PAINTS[p.cos[4] - 1]; if (P && P.glow && p.alive) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, J[1].x, J[1].y + 6, 70, P.glow, .35 + .1 * Math.sin(G.t * 4)); g.restore(); } }
  // shadow
  const gb = groundBelow(p.x, p.y - 4, 600);
  if (gb) { const d = gb.y - p.y, a = clamp(1 - d / 400, 0, 1) * .38; g.fillStyle = 'rgba(0,0,0,' + a + ')'; g.beginPath(); g.ellipse(p.x, gb.y, 20 * (1 - d / 800), 4.5, 0, 0, TAU); g.fill(); }
  if (p.spawnInv > 0 && Math.floor(p.spawnInv * 12) % 2 === 0) g.globalAlpha = .55;
  const w = p.weapon;
  if (p.titan) { g.save(); g.translate(p.x, p.y); g.scale(1.3, 1.3); g.translate(-p.x, -p.y); g.globalCompositeOperation = 'lighter'; glow(g, J[1].x, J[1].y, 70, p.titan.col, .5); g.globalCompositeOperation = 'source-over'; drawStick(g, J, mix(col, '#ffffff', .35), { face: p.face, cos: p.cos }); g.restore(); g.globalAlpha = 1; return; }
  drawStick(g, J, col, { face: p.face, cos: p.cos, weapon: () => {
    if (!w) return;
    if (w.kind === 'melee') { const b = p.bladeSeg(); if (p.swingT > 0 && !w.thrust) drawSwingArc(g, p, b, w); drawWeapon(g, w, J[6].x, J[6].y, b.a); drawBladeBlood(g, p, b); }
    else if (w.kind === 'throw') { if (p.throwT <= 0) drawWeapon(g, w, J[6].x, J[6].y, 0, { scale: .9 }); }
    else drawWeapon(g, w, J[6].x, J[6].y, p.aim - p.face * p.kick * .28, { charge: p.charge / (w.charge || 1), spin: p.spin > 0, t: G.t });
  } });
  drawWounds(g, p, J);
  g.globalAlpha = 1;
  const L = leader(); if (L === p && !G.attract) drawCrown(g, J[0].x, J[0].y - 10);
  if (p.blocking) {
    const a0 = p.face > 0 ? 0 : Math.PI, gcol = p.blockT < .2 ? '#ffffff' : p.color;
    g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = gcol; g.lineCap = 'round';
    g.globalAlpha = .35 + .4 * p.guard; g.lineWidth = 4 + 4 * p.guard; g.beginPath(); g.arc(p.x, p.y - 44, 36, a0 - 1.1, a0 + 1.1); g.stroke();
    g.globalAlpha = .2; g.lineWidth = 16; g.stroke(); g.restore();
  }
  if (p.frozen > 0) {
    g.save(); const gr = g.createLinearGradient(p.x - 22, p.y - 92, p.x + 22, p.y); gr.addColorStop(0, 'rgba(230,250,255,.65)'); gr.addColorStop(1, 'rgba(110,190,240,.5)');
    g.fillStyle = gr; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; roundRect(g, p.x - 22, p.y - 92, 44, 92, 5); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.moveTo(p.x - 14, p.y - 80); g.lineTo(p.x - 4, p.y - 60); g.stroke(); g.restore();
  }
  if (p.stun > 0) { for (let i = 0; i < 3; i++) { const a = G.t * 6 + i * TAU / 3; g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(J[0].x + Math.cos(a) * 14, J[0].y - 16 + Math.sin(a) * 4, 2.5, 0, TAU); g.fill(); } }
}
function drawBoss(g, b) {
  if (!b || b.gone) return;
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (const be of b.beams) {
    if (be.warn > 0) { g.strokeStyle = b.core; g.globalAlpha = .25 + .35 * (Math.floor(G.t * 18) % 2); g.lineWidth = 2; g.setLineDash([14, 10]); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(be.ex, be.ey); g.stroke(); g.setLineDash([]); }
    else if (be.life > 0) { const f = 1 + Math.sin(G.t * 50) * .15; g.strokeStyle = b.core; g.globalAlpha = .35; g.lineWidth = 30 * f; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(be.ex, be.ey); g.stroke(); g.globalAlpha = 1; g.lineWidth = 10 * f; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 3.5; g.stroke(); }
  }
  g.globalAlpha = 1;
  if (b.dash && b.dash.warn > 0) { g.strokeStyle = b.core; g.globalAlpha = .6; g.lineWidth = 3; g.setLineDash([16, 10]); g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.dash.tx, b.dash.ty); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; glow(g, b.dash.tx, b.dash.ty, 40, b.core, .7); }
  glow(g, b.x, b.y, b.r * 4, b.core, .4 + .1 * Math.sin(G.t * 6));
  g.globalCompositeOperation = 'source-over';
  g.save(); g.translate(b.x, b.y);
  for (let i = 0; i < 8; i++) {
    const a = b.rot + i * TAU / 8, r1 = b.r - 4, r2 = b.r + 14 + (b.dash && b.dash.warn > 0 ? 6 : 0);
    g.beginPath(); g.arc(0, 0, r2, a - .26, a + .26); g.arc(0, 0, r1, a + .3, a - .3, true); g.closePath();
    g.fillStyle = '#2a2d38'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = b.core; g.fillRect(Math.cos(a) * (r2 - 5) - 2, Math.sin(a) * (r2 - 5) - 2, 4, 4);
  }
  const gr = g.createRadialGradient(-b.r * .3, -b.r * .3, 4, 0, 0, b.r); gr.addColorStop(0, '#5a6070'); gr.addColorStop(1, '#14161c');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, b.r - 2, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, b.r * .72, 0, TAU); g.stroke();
  const tg = b.tgt || { x: b.x, y: b.y + 100 }, la = Math.atan2(tg.y - 40 - b.y, tg.x - b.x), cr = b.r * .42;
  g.globalCompositeOperation = 'lighter'; glow(g, Math.cos(la) * 8, Math.sin(la) * 8, cr * 3, b.core, 1); g.globalCompositeOperation = 'source-over';
  g.fillStyle = b.core; g.beginPath(); g.arc(Math.cos(la) * 8, Math.sin(la) * 8, cr, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(Math.cos(la) * 14, Math.sin(la) * 14, cr * .38, 0, TAU); g.fill();
  if (b.hitT > 0) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(0, 0, b.r + 6, 0, TAU); g.fill(); }
  g.restore();
}
function drawSwingArc(g, p, b, w) {
  const pr = 1 - p.swingT / p.swingDur, s = p.T[1], f = p.face, r = 15 + w.len;
  const a1 = p.aim + f * -1.95, a2 = b.a;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .45 * (1 - pr);
  g.strokeStyle = w.glow || '#ffffff'; g.lineWidth = 16; g.lineCap = 'round';
  g.beginPath(); g.arc(s.x, s.y + 3, r - 8, Math.min(a1, a2), Math.max(a1, a2)); g.stroke();
  g.globalAlpha = .8 * (1 - pr); g.lineWidth = 3; g.beginPath(); g.arc(s.x, s.y + 3, r, Math.min(a1, a2), Math.max(a1, a2)); g.stroke(); g.restore();
}
function drawTag(g, p) {
  if (G.cine && !G.cine.done) return;
  const x = p.x, y = p.y - (p.titan ? 134 : 104) + (p.frozen > 0 ? -8 : 0), w = 46;
  g.fillStyle = 'rgba(0,0,0,.55)'; roundRect(g, x - w / 2 - 2, y - 2, w + 4, 8, 3); g.fill();
  const hp = clamp(p.hp / p.maxhp, 0, 1);
  g.fillStyle = hp > .5 ? p.color : hp > .25 ? '#ffb020' : '#ff3d3d'; g.fillRect(x - w / 2, y, w * hp, 4);
  if (p.weapon && p.weapon.kind !== 'melee') { const a = clamp(p.ammo / p.weapon.ammo, 0, 1); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x - w / 2, y + 5, w * a, 1.5); }
  if (p.guard < 1) { g.fillStyle = p.guardBroken > 0 ? '#ff4040' : 'rgba(150,220,255,.8)'; g.fillRect(x - w / 2, y - 4, w * p.guard, 1.5); }
  g.fillStyle = p.color; g.beginPath(); g.moveTo(x - 5, y - 10); g.lineTo(x + 5, y - 10); g.lineTo(x, y - 4); g.fill();
  g.font = '900 11px "Segoe UI",sans-serif'; g.textAlign = 'center'; g.fillStyle = p.color; g.fillText(p.name, x, y - 13);
  if (p.wepPop > 0 && p.weapon) { const a = Math.min(1, p.wepPop * 2); g.globalAlpha = a; g.font = '900 15px "Segoe UI",sans-serif'; g.fillStyle = '#fff'; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = 4; const yy = y - 28 - (1.4 - p.wepPop) * 14; g.strokeText(p.weapon.name.toUpperCase(), x, yy); g.fillText(p.weapon.name.toUpperCase(), x, yy); g.globalAlpha = 1; }
}
function drawProp(g, p) {
  g.save(); g.translate(p.x, p.y - p.h / 2); if (p.rot) g.rotate(p.rot);
  if (p.kind === 'barrel') {
    g.fillStyle = 'rgba(0,0,0,.6)'; roundRect(g, -p.w / 2 - 2, -p.h / 2 - 2, p.w + 4, p.h + 4, 6); g.fill();
    const gr = g.createLinearGradient(-p.w / 2, 0, p.w / 2, 0); gr.addColorStop(0, '#7a1010'); gr.addColorStop(.35, '#e43a2a'); gr.addColorStop(1, '#5a0a0a');
    g.fillStyle = gr; roundRect(g, -p.w / 2, -p.h / 2, p.w, p.h, 5); g.fill();
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-p.w / 2, -p.h / 2 + 8, p.w, 3); g.fillRect(-p.w / 2, p.h / 2 - 11, p.w, 3);
    g.fillStyle = '#ffd23a'; g.beginPath(); g.moveTo(0, -9); g.lineTo(9, 7); g.lineTo(-9, 7); g.closePath(); g.fill(); g.fillStyle = '#111'; g.fillRect(-1.2, -3, 2.4, 6); g.fillRect(-1.2, 4, 2.4, 2);
  } else if (artOk('c_boxCrate_double')) {
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(-p.w / 2 - 1.5, -p.h / 2 - 1.5, p.w + 3, p.h + 3);
    g.drawImage(ART['c_boxCrate_double'], -p.w / 2, -p.h / 2, p.w, p.h);
    if (p.hp0 && p.hp < p.hp0) { g.strokeStyle = 'rgba(40,20,5,.8)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-p.w * .3, -p.h * .4); g.lineTo(-p.w * .05, -p.h * .05); g.lineTo(-p.w * .2, p.h * .3); if (p.hp < p.hp0 * .5) { g.moveTo(p.w * .35, -p.h * .2); g.lineTo(p.w * .1, p.h * .1); } g.stroke(); }
  } else {
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(-p.w / 2 - 2, -p.h / 2 - 2, p.w + 4, p.h + 4);
    g.fillStyle = '#9a6a36'; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.fillStyle = '#7a4e24'; g.fillRect(-p.w / 2 + 4, -p.h / 2 + 4, p.w - 8, p.h - 8);
    g.strokeStyle = '#b8844a'; g.lineWidth = 5; g.beginPath(); g.moveTo(-p.w / 2 + 4, -p.h / 2 + 4); g.lineTo(p.w / 2 - 4, p.h / 2 - 4); g.moveTo(p.w / 2 - 4, -p.h / 2 + 4); g.lineTo(-p.w / 2 + 4, p.h / 2 - 4); g.stroke();
    g.strokeStyle = '#c8945a'; g.lineWidth = 3; g.strokeRect(-p.w / 2 + 1.5, -p.h / 2 + 1.5, p.w - 3, p.h - 3);
  }
  g.restore();
}
function drawItem(g, it) {
  if (it.kind === 'core') { drawCore(g, it); return; }
  if (it.kind === 'crate') {
    g.save(); g.translate(it.x, it.y - it.h / 2); g.rotate(it.rot);
    if (it.chute) {
      g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-16, -16); g.lineTo(-34, -64); g.moveTo(16, -16); g.lineTo(34, -64); g.moveTo(0, -18); g.lineTo(0, -72); g.stroke();
      g.beginPath(); g.moveTo(-44, -60); g.quadraticCurveTo(0, -112, 44, -60); g.quadraticCurveTo(22, -70, 0, -62); g.quadraticCurveTo(-22, -70, -44, -60);
      const gr = g.createLinearGradient(-44, 0, 44, 0); gr.addColorStop(0, '#ff5a3c'); gr.addColorStop(.5, '#fff0e0'); gr.addColorStop(1, '#ff5a3c'); g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(0,0,0,.5)'; g.stroke();
    }
    const s = it.w; g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(-s / 2 - 2, -s / 2 - 2, s + 4, s + 4);
    const gr = g.createLinearGradient(0, -s / 2, 0, s / 2); gr.addColorStop(0, '#d8a25a'); gr.addColorStop(1, '#8a5a26'); g.fillStyle = gr; g.fillRect(-s / 2, -s / 2, s, s);
    g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(-s / 2, -s / 2 + 11, s, 2); g.fillRect(-s / 2, s / 2 - 13, s, 2);
    g.strokeStyle = '#f0c27a'; g.lineWidth = 3; g.strokeRect(-s / 2 + 1.5, -s / 2 + 1.5, s - 3, s - 3);
    const pulse = .6 + .4 * Math.sin(G.t * 6); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 34, '#ffd23a', .35 * pulse); g.globalCompositeOperation = 'source-over';
    g.font = '900 20px "Segoe UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2a1600'; g.fillText('?', 1, 2); g.fillStyle = '#fff3c0'; g.fillText('?', 0, 0); g.textBaseline = 'alphabetic';
    g.restore();
  } else {
    const a = it.fade ? 1 - it.fade / 1.2 : 1, ok = !it.thrown && it.t > .35 && (it.ammo > 0 || it.def.kind === 'melee');
    if (ok) { g.globalCompositeOperation = 'lighter'; glow(g, it.x, it.y - 9, 30, '#ffffff', .18 + .1 * Math.sin(G.t * 6)); g.globalCompositeOperation = 'source-over'; }
    // 3D tumble: the gun spins around its own barrel while it flies, then settles flat
    const dtv = Math.min(.05, Math.max(0, G.t - (it._lt ?? G.t))); it._lt = G.t;
    if (Math.abs(it.vy) > 25 || Math.abs(it.vx) > 60) { it.yaw = (it.yaw || 0) + dtv * (7 + Math.min(10, Math.hypot(it.vx, it.vy) / 120)); }
    else if (it.yaw) { const tgt = Math.round(it.yaw / Math.PI) * Math.PI; it.yaw += (tgt - it.yaw) * Math.min(1, dtv * 10); if (Math.abs(tgt - it.yaw) < .01) it.yaw = tgt; }
    drawWeapon(g, it.def, it.x - Math.cos(it.rot) * (it.def.len || 20) * .4, it.y - 9 - Math.sin(it.rot) * (it.def.len || 20) * .4, it.rot, { alpha: a, yaw: it.yaw || 0 });
  }
}
function drawProj(g, b) {
  const w = b.w;
  switch (b.type) {
    case 'bullet': if (!ENERGY.has(w.id)) { drawRealBullet(g, b); break; } { const l = Math.min(60, Math.hypot(b.vx, b.vy) * .022), sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp;
      g.globalCompositeOperation = 'lighter'; glow(g, b.x, b.y, 10 + w.size * 4, w.tracer, .55); g.strokeStyle = w.tracer; g.lineCap = 'round'; g.lineWidth = w.size * 1.6; g.globalAlpha = .5; g.beginPath(); g.moveTo(b.x - ux * l, b.y - uy * l); g.lineTo(b.x, b.y); g.stroke();
      g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = w.size * .6; g.beginPath(); g.moveTo(b.x - ux * l * .5, b.y - uy * l * .5); g.lineTo(b.x, b.y); g.stroke(); g.globalCompositeOperation = 'source-over'; break; }
    case 'grenade': case 'nade': { g.fillStyle = '#111'; g.beginPath(); g.arc(b.x, b.y, 7.5, 0, TAU); g.fill(); g.fillStyle = '#4a5a2e'; g.beginPath(); g.arc(b.x, b.y, 6, 0, TAU); g.fill(); const bl = (b.fuse < .6 ? 18 : 6); if (Math.floor(b.t * bl) % 2) { g.globalCompositeOperation = 'lighter'; glow(g, b.x, b.y - 3, 14, '#ff3030', 1); g.globalCompositeOperation = 'source-over'; } break; }
    case 'orb': { const c = b.col || '#ff3d6a'; g.globalCompositeOperation = 'lighter'; glow(g, b.x, b.y, 30, b.reflected ? '#ffffff' : c, .9); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y, 5.5, 0, TAU); g.fill(); break; }
    case 'ball': g.globalCompositeOperation = 'lighter'; glow(g, b.x, b.y, 24, '#7dff9a', .7); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#d8ffe0'; g.beginPath(); g.arc(b.x, b.y, 6, 0, TAU); g.fill(); break;
    case 'rocket': case 'seeker': { const a = Math.atan2(b.vy, b.vx); g.save(); g.translate(b.x, b.y); g.rotate(a); g.globalCompositeOperation = 'lighter'; glow(g, -14, 0, 26, b.type === 'rocket' ? '#ffb347' : '#ff5ad8', .9); g.globalCompositeOperation = 'source-over';
      g.fillStyle = b.type === 'rocket' ? '#4a5a2e' : '#5a2a5a'; g.fillRect(-12, -4, 20, 8); g.fillStyle = '#c03030'; g.beginPath(); g.moveTo(8, -4); g.lineTo(15, 0); g.lineTo(8, 4); g.fill(); g.fillStyle = '#222'; g.fillRect(-13, -7, 5, 14); g.restore(); break; }
    case 'hole': { const r = b.active ? 26 + Math.sin(G.t * 20) * 2 : 12; g.globalCompositeOperation = 'lighter'; glow(g, b.x, b.y, r * 5, '#8a4dff', .6); g.globalCompositeOperation = 'source-over';
      g.strokeStyle = 'rgba(220,180,255,.8)'; g.lineWidth = 3; g.beginPath(); g.ellipse(b.x, b.y, r * 1.8, r * .55, G.t * 2, 0, TAU); g.stroke();
      g.fillStyle = '#000'; g.beginPath(); g.arc(b.x, b.y, r, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(b.x, b.y, r + 1.5, 0, TAU); g.stroke(); break; }
    case 'ice': { const a = Math.atan2(b.vy, b.vx); g.save(); g.translate(b.x, b.y); g.rotate(a); g.globalCompositeOperation = 'lighter'; glow(g, 0, 0, 22, '#9ef0ff', .8); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#e8fbff'; g.beginPath(); g.moveTo(10, 0); g.lineTo(0, -5); g.lineTo(-12, 0); g.lineTo(0, 5); g.closePath(); g.fill(); g.restore(); break; }
    case 'mine': { g.fillStyle = '#111'; g.fillRect(b.x - 10, b.y - 6, 20, 7); g.fillStyle = '#4a4f57'; g.fillRect(b.x - 9, b.y - 5, 18, 5); if (b.armed && Math.floor(G.t * 4) % 2) { g.globalCompositeOperation = 'lighter'; glow(g, b.x, b.y - 7, 16, '#ff3030', 1); g.globalCompositeOperation = 'source-over'; } g.fillStyle = b.armed ? '#ff3030' : '#555'; g.fillRect(b.x - 2, b.y - 8, 4, 2); break; }
    case 'fireball': case 'sunball': drawFireball(g, b); break;
    case 'flame': { const k = b.t / b.life, col = k < .2 ? '#fff6c0' : k < .45 ? '#ffd23a' : k < .7 ? '#ff7a1a' : '#a8301a'; g.globalCompositeOperation = 'lighter'; glow(g, b.x, b.y, b.r * 2.4, col, (1 - k) * .9); g.globalCompositeOperation = 'source-over'; break; }
  }
}
function drawSaw(g, s) {
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 8; g.beginPath(); g.moveTo(s.ax, s.ay); g.lineTo(s.bx, s.by); g.stroke();
  g.save(); g.translate(s.x, s.y);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = .25; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, s.r + 3, 0, TAU); g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  g.rotate(s.rot); const n = 18; g.beginPath();
  for (let i = 0; i < n; i++) { const a = i / n * TAU; g.lineTo(Math.cos(a) * (s.r - 6), Math.sin(a) * (s.r - 6)); g.lineTo(Math.cos(a + .12) * s.r, Math.sin(a + .12) * s.r); g.lineTo(Math.cos(a + TAU / n * .8) * (s.r - 6), Math.sin(a + TAU / n * .8) * (s.r - 6)); }
  g.closePath(); const gr = g.createRadialGradient(0, 0, 4, 0, 0, s.r); gr.addColorStop(0, '#f0f4f8'); gr.addColorStop(.7, '#9aa4b0'); gr.addColorStop(1, '#5a636e');
  g.fillStyle = gr; g.fill(); g.strokeStyle = '#2a2d33'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(0, 0, s.r * .55, i * TAU / 4, i * TAU / 4 + .9); g.stroke(); }
  g.fillStyle = '#2a2d33'; g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.fill(); g.fillStyle = '#c8a030'; g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.fill();
  g.restore();
}
function drawPlatform(g, s, m) {
  if (!s.alive) return;
  let ox = 0, oy = 0; if (s.crT > 0) { const k = s.crT / .8; ox = rand(-2.5, 2.5) * k; oy = k * k * 6; }
  if (s.fadeIn) g.globalAlpha = 1 - s.fadeIn;
  if (s.loose && s.load > 1 && !s.falling) { ox += rand(-1, 1) * (s.load - 1) * 1.5; oy += (s.load - 1) * 1.5; }
  const tl = s.tilt; if (tl) { g.save(); g.translate(tl.px, tl.py); g.rotate(tiltAng(s)); g.translate(-tl.px, -tl.py); }
  else if (s.rot) { g.save(); g.translate(s.x + s.w / 2, s.y + s.h / 2); g.rotate(s.rot); g.translate(-(s.x + s.w / 2), -(s.y + s.h / 2)); }
  if (s.img) g.drawImage(s.img, s.x - PAD.x + ox, s.y - PAD.t + oy, s.img.width / s.RS, s.img.height / s.RS);
  if (tl || s.rot) g.restore();
  else if (s.conv) {
    const h = Math.min(s.h, 70); g.fillStyle = '#1b1f25'; roundRect(g, s.x, s.y, s.w, h, 10); g.fill();
    g.fillStyle = '#2c323b'; roundRect(g, s.x + 3, s.y + 3, s.w - 6, h - 6, 8); g.fill();
    g.fillStyle = '#4a515c'; for (let x = s.x + 14; x < s.x + s.w - 6; x += 26) { g.beginPath(); g.arc(x, s.y + h / 2, Math.min(9, h / 2 - 4), 0, TAU); g.fill(); }
    g.save(); g.beginPath(); g.rect(s.x, s.y, s.w, 9); g.clip(); g.fillStyle = '#15181d'; g.fillRect(s.x, s.y, s.w, 9);
    const off = ((m.t * s.conv) % 30 + 30) % 30, d = sgn(s.conv); g.fillStyle = '#ffc21a';
    for (let x = s.x - 30 + off; x < s.x + s.w + 30; x += 30) { g.beginPath(); g.moveTo(x, s.y + 1); g.lineTo(x + 8 * d, s.y + 4.5); g.lineTo(x, s.y + 8); g.lineTo(x + 4 * d, s.y + 4.5); g.fill(); }
    g.restore(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(s.x + 6, s.y, s.w - 12, 1.5);
  } else if (s.bouncy) {
    const sq = s.squish || 0, k = Math.sin(sq * 12) * sq * 8;
    g.fillStyle = 'rgba(0,0,0,.5)'; roundRect(g, s.x - 2, s.y - 2 + k, s.w + 4, s.h + 4 - k, 12); g.fill();
    const gr = g.createLinearGradient(0, s.y, 0, s.y + s.h); gr.addColorStop(0, '#ffb0e0'); gr.addColorStop(.4, '#ff4fb0'); gr.addColorStop(1, '#a0186a');
    g.fillStyle = gr; roundRect(g, s.x, s.y + k, s.w, s.h - k, 10); g.fill();
    g.fillStyle = 'rgba(255,255,255,.65)'; roundRect(g, s.x + 8, s.y + 4 + k, s.w - 16, 5, 3); g.fill();
    g.fillStyle = '#fff'; g.font = '900 14px "Segoe UI"'; g.textAlign = 'center'; g.fillText('▲▲▲', s.x + s.w / 2, s.y + s.h - 6 + k * .5);
  }
  if (s.maxhp > 0 && s.hp < s.maxhp) {
    const k = 1 - s.hp / s.maxhp, r = mulberry(s.ox | 0); g.strokeStyle = 'rgba(20,8,0,' + (.4 + k * .5) + ')'; g.lineWidth = 1.6;
    for (let i = 0; i < 2 + k * 8; i++) { let x = s.x + r() * s.w, y = s.y; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (r() - .5) * 20; y += r() * 7; g.lineTo(x, y); } g.stroke(); }
  }
  if (s.hitFlash > 0) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(s.x, s.y, s.w, s.h); }
  if (s.crT > 0) { g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 2; const r = mulberry(s.ox | 0); for (let i = 0; i < s.crT * 12; i++) { const x = s.x + r() * s.w; g.beginPath(); g.moveTo(x + ox, s.y + oy); g.lineTo(x + ox + (r() - .5) * 14, s.y + s.h + oy); g.stroke(); } }
  g.globalAlpha = 1;
}
function drawHazardsBack(g, m) {
  for (const c of m.crushers) {
    const bot = 880; if (c.state === 1) { const a = .18 + .14 * Math.sin(G.t * 30); g.fillStyle = 'rgba(255,40,40,' + a + ')'; g.fillRect(c.x, c.y, c.w, bot - c.y); }
    g.fillStyle = '#20252c'; g.fillRect(c.x + c.w / 2 - 12, -900, 24, c.y - 100 + 900); g.fillStyle = '#3a414b'; g.fillRect(c.x + c.w / 2 - 6, -900, 6, c.y - 100 + 900);
    g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(c.x - 3, c.y - 113, c.w + 6, 116);
    const gr = g.createLinearGradient(c.x, 0, c.x + c.w, 0); gr.addColorStop(0, '#3a414b'); gr.addColorStop(.5, '#7a838f'); gr.addColorStop(1, '#2a2f36'); g.fillStyle = gr; g.fillRect(c.x, c.y - 110, c.w, 110);
    g.save(); g.beginPath(); g.rect(c.x, c.y - 18, c.w, 18); g.clip(); g.fillStyle = '#ffc21a'; g.fillRect(c.x, c.y - 18, c.w, 18); g.fillStyle = '#111'; for (let x = c.x - 20; x < c.x + c.w + 20; x += 24) { g.beginPath(); g.moveTo(x, c.y); g.lineTo(x + 12, c.y - 18); g.lineTo(x + 24, c.y - 18); g.lineTo(x + 12, c.y); g.fill(); } g.restore();
    const lit = c.state === 1 && Math.floor(G.t * 10) % 2 === 0; g.fillStyle = lit ? '#ff3030' : '#5a1010'; g.beginPath(); g.arc(c.x + c.w / 2, c.y - 70, 8, 0, TAU); g.fill();
    if (lit) { g.globalCompositeOperation = 'lighter'; glow(g, c.x + c.w / 2, c.y - 70, 60, '#ff3030', .8); g.globalCompositeOperation = 'source-over'; }
  }
  for (const s of m.strikes) if (s.warn > 0) {
    const a = .12 + .12 * Math.sin(G.t * 40) * (1 - s.warn); g.fillStyle = 'rgba(200,220,255,' + a + ')'; g.fillRect(s.x - 46, -800, 92, 2400);
    g.strokeStyle = 'rgba(255,255,255,' + (.3 + (1 - s.warn) * .5) + ')'; g.lineWidth = 2; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(s.x - 46, -800); g.lineTo(s.x - 46, 1600); g.moveTo(s.x + 46, -800); g.lineTo(s.x + 46, 1600); g.stroke(); g.setLineDash([]);
  }
}
function drawHazardsFront(g, m) {
  for (const L of m.lasers) {
    if (L.state === 1 && Math.floor(G.t * 16) % 2) { g.strokeStyle = 'rgba(255,90,58,.55)'; g.lineWidth = 1.5; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(L.x, L.y); g.lineTo(L.ex, L.ey); g.stroke(); g.setLineDash([]); }
    if (L.state === 2) { const f = 1 + Math.sin(G.t * 50) * .15; g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.strokeStyle = '#ff5a3a'; g.globalAlpha = .35; g.lineWidth = 22 * f; g.beginPath(); g.moveTo(L.x, L.y); g.lineTo(L.ex, L.ey); g.stroke(); g.globalAlpha = 1; g.lineWidth = 7 * f; g.stroke(); g.strokeStyle = '#fff3e0'; g.lineWidth = 2.5; g.stroke(); glow(g, L.ex, L.ey, 50, '#ff5a3a', .8); g.globalCompositeOperation = 'source-over'; }
    g.save(); g.translate(L.x, L.y); g.rotate(L.ang); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(-22, -15, 34, 30); g.fillStyle = '#3a414b'; g.fillRect(-20, -13, 30, 26); g.fillStyle = '#20252c'; g.fillRect(8, -8, 10, 16); g.restore();
    g.fillStyle = L.state === 2 ? '#fff' : L.state === 1 ? '#ff8a5a' : '#5a1a10'; g.beginPath(); g.arc(L.x, L.y, 6, 0, TAU); g.fill();
    if (L.state) { g.globalCompositeOperation = 'lighter'; glow(g, L.x, L.y, 40, '#ff5a3a', L.state === 2 ? 1 : .5); g.globalCompositeOperation = 'source-over'; }
  }
  for (const gy of m.geysers) {
    const base = m.lava ? m.lava.y : m.killY;
    if (gy.state === 1) { g.fillStyle = 'rgba(255,200,80,' + (.25 + .2 * Math.sin(G.t * 30)) + ')'; g.fillRect(gy.x, base - 14, gy.w, 14); }
    if (gy.h > 0) {
      g.globalCompositeOperation = 'lighter'; for (let y = gy.top; y < base; y += 90) glow(g, gy.x + gy.w / 2, y, gy.w * 1.6, '#ff6a1a', .45); g.globalCompositeOperation = 'source-over';
      g.beginPath(); g.moveTo(gy.x, base); for (let y = base; y > gy.top; y -= 20) g.lineTo(gy.x + Math.sin(y * .05 + G.t * 20) * 6, y); g.quadraticCurveTo(gy.x + gy.w / 2, gy.top - 40, gy.x + gy.w, gy.top);
      for (let y = gy.top; y < base; y += 20) g.lineTo(gy.x + gy.w + Math.sin(y * .05 - G.t * 20) * 6, y); g.closePath();
      const gr = g.createLinearGradient(gy.x, 0, gy.x + gy.w, 0); gr.addColorStop(0, '#ff4a10'); gr.addColorStop(.5, '#ffe27a'); gr.addColorStop(1, '#ff4a10'); g.fillStyle = gr; g.fill();
    }
  }
  for (const sp of m.spikes) {
    g.fillStyle = '#070a08'; g.fillRect(sp.x, sp.y + 10, sp.w, 600);
    for (let x = sp.x; x < sp.x + sp.w; x += 26) { g.beginPath(); g.moveTo(x, sp.y + 34); g.lineTo(x + 13, sp.y - 16 + (x * 7 % 13)); g.lineTo(x + 26, sp.y + 34); g.closePath(); const gr = g.createLinearGradient(x, 0, x + 26, 0); gr.addColorStop(0, '#5a636e'); gr.addColorStop(.5, '#d8e0ea'); gr.addColorStop(1, '#3a414b'); g.fillStyle = gr; g.fill(); }
    g.fillStyle = 'rgba(120,0,0,.5)'; for (let x = sp.x + 13; x < sp.x + sp.w; x += 78) g.fillRect(x - 1, sp.y - 8 + (x * 7 % 13), 2, 10);
  }
  if (m.lava) {
    const L = m.lava, x0 = -1200, x1 = m.W + 1200;
    g.globalCompositeOperation = 'lighter'; const gl = g.createLinearGradient(0, L.y - 220, 0, L.y); gl.addColorStop(0, 'rgba(255,90,20,0)'); gl.addColorStop(1, 'rgba(255,120,30,.45)'); g.fillStyle = gl; g.fillRect(x0, L.y - 220, x1 - x0, 220); g.globalCompositeOperation = 'source-over';
    g.beginPath(); g.moveTo(x0, L.y + 2000);
    for (let x = x0; x <= x1; x += 24) g.lineTo(x, L.y + Math.sin(x * .018 + m.t * 2.2) * 5 + Math.sin(x * .041 - m.t * 3.1) * 3);
    g.lineTo(x1, L.y + 2000); g.closePath();
    const gr = g.createLinearGradient(0, L.y - 8, 0, L.y + 260); gr.addColorStop(0, '#fff2a0'); gr.addColorStop(.06, '#ffb02a'); gr.addColorStop(.3, '#ff4a10'); gr.addColorStop(1, '#5a0600');
    g.fillStyle = gr; g.fill();
    g.fillStyle = 'rgba(255,240,180,.5)'; for (let i = 0; i < 18; i++) { const x = ((i * 397 + m.t * 40 * (i % 3 + 1)) % (m.W + 400)) - 200, r = 4 + (i % 4) * 3; g.beginPath(); g.ellipse(x, L.y + 18 + (i % 5) * 16, r * 2, r * .7, 0, 0, TAU); g.fill(); }
  }
}

// ---------------- weather ----------------
const WX = { list: [], type: '', cx: 0, cy: 0 };
function updateWeather(rdt, m) {
  const type = m.theme.weather, cnt = SET.fx ? { rain: 240, heavyrain: 420, snow: 170, embers: 110, dust: 70, leaves: 45, confetti: 90, sparks: 40, birds: 0, none: 0 }[type] || 0 : 40;
  if (WX.type !== type) { WX.type = type; WX.list = []; }
  const dcx = (G.cam.x - WX.cx) * G.cam.z * .35, dcy = (G.cam.y - WX.cy) * G.cam.z * .35; WX.cx = G.cam.x; WX.cy = G.cam.y;
  while (WX.list.length < cnt) WX.list.push(newWx(type, true));
  const wind = (m.windF || 0) * .5;
  for (const q of WX.list) {
    q.x += (q.vx + wind) * rdt - dcx * q.d; q.y += q.vy * rdt - dcy * q.d; q.ph += rdt * q.sp;
    if (type === 'snow' || type === 'dust' || type === 'leaves' || type === 'confetti') q.x += Math.sin(q.ph) * 30 * rdt;
    if (q.y > VH + 30 || q.y < -60 || q.x < -60 || q.x > VW + 60) Object.assign(q, newWx(type, false));
  }
}
function newWx(type, init) {
  const q = { x: rand(-50, VW + 50), y: init ? rand(-50, VH) : -30, d: rand(.4, 1.2), ph: rand(0, TAU), sp: rand(1, 3), vx: 0, vy: 0, s: rand(1, 3) };
  if (type === 'rain' || type === 'heavyrain') { q.vy = rand(1100, 1600); q.vx = type === 'heavyrain' ? -260 : -120; }
  else if (type === 'snow') { q.vy = rand(40, 120); q.vx = rand(-20, 20); q.s = rand(1, 3.5); }
  else if (type === 'embers' || type === 'sparks') { q.vy = -rand(40, 140); q.vx = rand(-30, 30); if (!init) q.y = VH + 20; q.s = rand(1, 2.5); }
  else if (type === 'dust') { q.vy = rand(-10, 20); q.vx = rand(-15, 15); q.s = rand(1, 2.2); if (!init) { q.y = rand(0, VH); q.x = rand(0, VW); } }
  else if (type === 'leaves' || type === 'confetti') { q.vy = rand(60, 140); q.vx = rand(-40, 60); q.s = rand(3, 6); q.col = type === 'leaves' ? pick(['#c8602a', '#e8a040', '#8a3a1a']) : pick(['#ff4b4b', '#4dd0ff', '#ffd23a', '#7dff6a', '#b56bff', '#fff']); }
  return q;
}
function drawWeather(g) {
  const type = WX.type;
  if (type === 'rain' || type === 'heavyrain') { g.strokeStyle = type === 'rain' ? 'rgba(190,200,255,.33)' : 'rgba(190,210,240,.38)'; g.lineWidth = 1.2; g.beginPath(); for (const q of WX.list) { g.moveTo(q.x, q.y); g.lineTo(q.x - (q.vx) * .022 * q.d, q.y - q.vy * .022 * q.d); } g.stroke(); }
  else if (type === 'snow') { g.fillStyle = 'rgba(255,255,255,.85)'; for (const q of WX.list) { g.beginPath(); g.arc(q.x, q.y, q.s * q.d, 0, TAU); g.fill(); } }
  else if (type === 'embers' || type === 'sparks') { g.globalCompositeOperation = 'lighter'; for (const q of WX.list) { g.fillStyle = type === 'embers' ? (q.s > 1.8 ? '#ffb347' : '#ff6a1a') : '#ffd27a'; g.globalAlpha = .5 + .5 * Math.sin(q.ph * 3); g.fillRect(q.x, q.y, q.s, q.s); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  else if (type === 'dust') { g.fillStyle = 'rgba(255,240,200,.35)'; for (const q of WX.list) { g.globalAlpha = .4 + .4 * Math.sin(q.ph); g.fillRect(q.x, q.y, q.s, q.s); } g.globalAlpha = 1; }
  else if (type === 'leaves' || type === 'confetti') { for (const q of WX.list) { g.save(); g.translate(q.x, q.y); g.rotate(q.ph); g.scale(1, Math.sin(q.ph * 1.7)); g.fillStyle = q.col; g.fillRect(-q.s / 2, -q.s / 3, q.s, q.s * .66); g.restore(); } }
}

// ---------------- sky ----------------
function drawGrade(m) {
  if (PLAIN) return;
  const th = m.theme, sun = th.sun;
  // god rays from the sun (or from the top of the screen)
  const sx = sun ? VW * sun.x - (G.cam.x - m.W / 2) * .04 : VW * .5, sy = sun ? VH * sun.y : -VH * .2, col = sun ? sun.glow : th.light;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + (i - 2.5) * .22 + Math.sin(G.t * .15 + i * 1.7) * .05, len = VH * 1.6, wid = .05 + .03 * Math.sin(i * 3.1);
    const gr = ctx.createLinearGradient(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len); gr.addColorStop(0, rgba(col, sun ? .085 : .05)); gr.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a - wid) * len, sy + Math.sin(a - wid) * len); ctx.lineTo(sx + Math.cos(a + wid) * len, sy + Math.sin(a + wid) * len); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // gentle colour grade toward the theme's light, deeper shadows at the edges
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = .22; ctx.fillStyle = th.light; ctx.fillRect(0, 0, VW, VH);
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .16; const vg = ctx.createLinearGradient(0, 0, 0, VH); vg.addColorStop(0, th.sky[0]); vg.addColorStop(.5, '#ffffff'); vg.addColorStop(1, th.sky[0]); ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  ctx.restore();
}
function drawSky(m) {
  const th = m.theme, t = G.t;
  const gr = ctx.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, th.sky[0]); gr.addColorStop(.62, th.sky[1]); gr.addColorStop(1, th.sky[2]);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, VW, VH);
  const id = m.def.theme, px = (G.cam.x - m.W / 2) * .02, py = (G.cam.y - m.H / 2) * .02;
  if (id === 'city' || id === 'moon' || id === 'ice' || id === 'storm' || id === 'temple' || id === 'eclipse' || id === 'lab') {
    const n = id === 'moon' ? 260 : id === 'city' ? 150 : id === 'ice' ? 90 : 60;
    for (let i = 0; i < n; i++) { const s = STARS[i], tw = .5 + .5 * Math.sin(t * s.sp + s.tw); ctx.globalAlpha = (id === 'storm' ? .25 : .8) * tw * (id === 'ice' ? .6 : 1); ctx.fillStyle = '#fff'; ctx.fillRect(((s.x * VW - px * s.s * 10) % VW + VW) % VW, (s.y * VH * .7 - py * s.s * 10), s.s, s.s); }
    ctx.globalAlpha = 1;
  }
  if (id === 'ice') { // aurora
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) { ctx.beginPath(); const yb = VH * (.18 + k * .07); for (let x = 0; x <= VW; x += 20) { const y = yb + Math.sin(x * .004 + t * .5 + k) * 40 + Math.sin(x * .011 - t * .3) * 18; x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } for (let x = VW; x >= 0; x -= 20) { const y = yb + 90 + Math.sin(x * .004 + t * .5 + k) * 40; ctx.lineTo(x, y); } ctx.closePath(); const ag = ctx.createLinearGradient(0, yb - 40, 0, yb + 130); ag.addColorStop(0, 'rgba(80,255,180,0)'); ag.addColorStop(.4, k === 1 ? 'rgba(160,90,255,.16)' : 'rgba(80,255,180,.16)'); ag.addColorStop(1, 'rgba(80,255,180,0)'); ctx.fillStyle = ag; ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }
  if (th.sun) { const s = th.sun, x = VW * s.x - px * 4, y = VH * s.y - py * 4, r = s.r * Math.min(1.4, VH / 800);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 6, s.glow, .55); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    if (id === 'city') { ctx.fillStyle = 'rgba(150,40,110,.35)'; for (let i = 0; i < 5; i++) ctx.fillRect(x - r, y + r * (.1 + i * .18), r * 2, r * .07 + i * .8); }
  }
  if (id === 'moon') { const x = VW * .76 - px * 4, y = VH * .24 - py * 4, r = 70 * Math.min(1.4, VH / 800);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 3, '#4a8aff', .5); ctx.globalCompositeOperation = 'source-over';
    const eg = ctx.createRadialGradient(x - r * .3, y - r * .3, 4, x, y, r); eg.addColorStop(0, '#9ad8ff'); eg.addColorStop(.6, '#2a6ad8'); eg.addColorStop(1, '#0a2050'); ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(80,190,90,.75)'; ctx.beginPath(); ctx.ellipse(x - r * .2, y - r * .1, r * .35, r * .5, .5, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.ellipse(x + r * .4, y + r * .3, r * .25, r * .3, -.3, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.ellipse(x, y - r * .5, r * .7, r * .12, .2, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(x + r * .5, y + r * .3, r * 1.05, 0, TAU); ctx.fill(); ctx.restore(); }
  if (id === 'eclipse') { const x = VW * .5 - px * 4, y = VH * .2 - py * 4, r = 90 * Math.min(1.4, VH / 800);
    ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, r * 5, '#ff3d6a', .55); glow(ctx, x, y, r * 2, '#ffb0c8', .6); ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#040108'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,220,230,.8)'; ctx.lineWidth = 2; ctx.stroke(); }
  if (id === 'temple') { ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const x = VW * (.15 + i * .18) + Math.sin(t * .3 + i) * 30 - px * 3; ctx.beginPath(); ctx.moveTo(x - 30, -10); ctx.lineTo(x + 30, -10); ctx.lineTo(x + 200, VH); ctx.lineTo(x + 40, VH); ctx.closePath(); ctx.fillStyle = 'rgba(255,240,180,' + (.05 + .03 * Math.sin(t + i)) + ')'; ctx.fill(); } ctx.globalCompositeOperation = 'source-over'; }
  if (id === 'storm') { for (let i = 0; i < 7; i++) { const x = ((i * 300 + t * 20) % (VW + 600)) - 300 - px * 6, y = VH * .08 + (i % 3) * 30; ctx.fillStyle = 'rgba(8,10,16,.6)'; ctx.beginPath(); ctx.ellipse(x, y, 260, 70, 0, 0, TAU); ctx.fill(); } }
  if (id === 'foundry') { ctx.globalCompositeOperation = 'lighter'; const lg = ctx.createLinearGradient(0, VH * .4, 0, VH); lg.addColorStop(0, 'rgba(255,80,20,0)'); lg.addColorStop(1, 'rgba(255,80,20,.25)'); ctx.fillStyle = lg; ctx.fillRect(0, 0, VW, VH); ctx.globalCompositeOperation = 'source-over'; }
}

// ---------------- camera ----------------
function updateCamera(rdt) {
  const m = G.map; if (!m) return;
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, n = 0;
  let focus = G.players;
  if (G.mode === 'tag' && !G.attract) {
    // online, each screen follows its own fighter (the tag map is too big to fit everyone)
    const me = NET.role ? myPlayer() : null, live = p => p && (p.alive || G.t - p.deathT < .5);
    const h = NET.role ? (live(me) ? [me] : []) : G.players.filter(p => !p.cpu && live(p));
    focus = h.length ? h : G.tag && G.tag.it ? [G.tag.it] : G.players;
  }
  for (const p of focus) { if (!p.alive && G.t - p.deathT > .5) continue; const y = Math.min(p.y, m.killY - 100); minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, y - 80); maxy = Math.max(maxy, y); n++; }
  const Bo = G.boss; if (Bo && !Bo.gone && n) { minx = Math.min(minx, Bo.x - Bo.r); maxx = Math.max(maxx, Bo.x + Bo.r); miny = Math.min(miny, Bo.y - Bo.r - 40); maxy = Math.max(maxy, Bo.y + Bo.r); }
  if (!n || G.state === 'menu' && !G.attract) { minx = 0; maxx = m.W; miny = 0; maxy = m.H; }
  const padX = 360, padY = 270, bw = Math.max(maxx - minx + padX * 2, 1100), bh = Math.max(maxy - miny + padY * 2, 680);
  let fit = Math.min(VW / (m.W + 240), VH / (m.H + 200)); if (G.mode === 'tag' && !G.attract) fit = Math.max(fit, Math.min(VW / 1900, VH / 1100));
  const maxZ = G.mode === 'tag' && !G.attract ? Math.min(VW / 1250, VH / 720) : Math.min(VW / 1300, VH / 800);
  let z = clamp(Math.min(VW / bw, VH / bh), fit, Math.max(fit, maxZ));
  let cx = (minx + maxx) / 2, cy = (miny + maxy) / 2 - 30;
  if (G.killcam && G.killcam.t > 0) { G.killcam.t -= rdt; const k = clamp(G.killcam.t / .4, 0, 1); cx = lerp(cx, G.killcam.x, .75 * k); cy = lerp(cy, G.killcam.y, .75 * k); z = lerp(z, Math.min(z * 1.8, maxZ * 1.4), k); }
  const hw = VW / z / 2, hh = VH / z / 2;
  cx = (m.W + 240) > hw * 2 ? clamp(cx, -120 + hw, m.W + 120 - hw) : m.W / 2;
  cy = (m.H + 200) > hh * 2 ? clamp(cy, -150 + hh, m.H + 50 - hh) : m.H / 2 - 25;
  const kv = G.kcView;
  if (kv && !G.snapCam) { const kz = Math.max(fit, Math.min(VW / 640, VH / 390)), k = 1 - Math.exp(-9 * rdt); G.cam.z = lerp(G.cam.z, kz, k); G.cam.x = lerp(G.cam.x, kv.x, k); G.cam.y = lerp(G.cam.y, kv.y, k); return; }
  if (G.mode === 'tag' && NET.role && Math.hypot(cx - G.cam.x, cy - G.cam.y) > 1800) G.snapCam = true;   // respawned across the map: cut straight there
  if (G.snapCam) { G.cam.x = cx; G.cam.y = cy; G.cam.z = z; G.snapCam = false; return; }
  const kz = 1 - Math.exp(-3.2 * rdt), kp = 1 - Math.exp(-5 * rdt);
  G.cam.z = lerp(G.cam.z, z, kz); G.cam.x = lerp(G.cam.x, cx, kp); G.cam.y = lerp(G.cam.y, cy, kp);
}

// ---------------- main render ----------------
function worldTransform(extra) {
  const c = G.cam, sh = G.trauma * G.trauma * 26, sx = rand(-sh, sh), sy = rand(-sh, sh);
  ctx.setTransform(DPR * c.z, 0, 0, DPR * c.z, DPR * (VW / 2 - c.x * c.z + sx), DPR * (VH / 2 - c.y * c.z + sy));
  if (G.kcView) { ctx.translate(c.x, c.y); ctx.rotate(-.035); ctx.translate(-c.x, -c.y); }
  if (G.trauma > .3) { ctx.translate(c.x, c.y); ctx.rotate(rand(-1, 1) * G.trauma * G.trauma * .025); ctx.translate(-c.x, -c.y); }
}
function render(rdt) {
  const m = G.map; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (!m) { ctx.fillStyle = '#07070c'; ctx.fillRect(0, 0, VW, VH); return; }
  if (G.impact > 0 && G.impactSnapped) { renderImpact(); return; }
  if (!(SET.perf && perfBG(m))) {
  drawSky(m);
  worldTransform();
  for (const L of m.layers) { const sx = (G.cam.x - m.W / 2) * (1 - L.p), sy = (G.cam.y - m.H / 2) * (1 - L.p) * .55; ctx.drawImage(L.img, L.x + sx, L.y + sy, L.w, L.h); }
  // depth fog
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const fg = ctx.createLinearGradient(0, VH * .35, 0, VH); fg.addColorStop(0, rgba(m.theme.fog, 0)); fg.addColorStop(1, rgba(m.theme.fog, .16)); ctx.fillStyle = fg; ctx.fillRect(0, 0, VW, VH);
  }
  worldTransform();
  drawHazardsBack(ctx, m);
  for (const s of m.plats) if (s.swing && s.alive) drawSwingChains(ctx, s);
  if (SET.fx) { ctx.globalAlpha = .38; for (const s of m.plats) if (s.alive && s.shadow && !s.tilt && !s.rot) ctx.drawImage(s.shadow, s.x - PAD.x - s.shadow.pad + 9, s.y - PAD.t - s.shadow.pad + 16, s.shadow.width * 2, s.shadow.height * 2); ctx.globalAlpha = 1; }
  if (m.def.cage) drawCageFence(ctx, m);
  for (const s of m.plats) drawPlatform(ctx, s, m);
  for (const s of m.plats) if (s.spiky || s.heat) drawDeadly(ctx, s);
  for (const h of m.hangers) drawHanger(ctx, h);
  for (const b of m.balls) drawBall(ctx, b);
  drawDecals(ctx);
  ctx.globalAlpha = 1;
  for (const s of m.saws) drawSaw(ctx, s);
  for (const p of G.props) if (p.alive) drawProp(ctx, p);
  for (const it of G.items) drawItem(ctx, it);
  for (const k of G.bombs) drawBomb(ctx, k);
  if (!G.noFig) for (const r of G.rags) { if (r.gib) drawGibs(ctx, r); else drawStick(ctx, r.pts, r.burnt ? '#2a2422' : mix(r.col, '#000000', .12), { face: r.face || 1, cos: r.burnt ? null : r.pl && r.pl.cos }); }
  // normal particles
  for (const q of G.parts) { if (q.add) continue; drawPart(q); }
  if (!G.noFig) for (const p of G.players) if (p.alive && !p.reform) drawPlayer(ctx, p);
  drawGore(ctx); drawPunchFx(ctx);
  if (!G.noFig && G.cine) drawCine(ctx);
  drawEyes(ctx);
  drawBoss(ctx, G.boss);
  for (const b of G.projs) drawProj(ctx, b);
  f3Draw(ctx);
  drawKillCam(ctx);
  // additive pass
  ctx.globalCompositeOperation = 'lighter';
  for (const t of G.tracers) { if (t.real) { drawRealTracer(ctx, t); continue; } const k = t.life / t.t; ctx.lineCap = 'round'; ctx.strokeStyle = t.col; ctx.globalAlpha = k * .55; ctx.lineWidth = t.w * k * 1.8; ctx.beginPath(); ctx.moveTo(t.x1, t.y1); ctx.lineTo(t.x2, t.y2); ctx.stroke(); ctx.globalAlpha = k; ctx.strokeStyle = '#fff'; ctx.lineWidth = t.w * k * .5; ctx.stroke(); if (SET.fx) glow(ctx, t.x2, t.y2, 10 + t.w * 5, t.col, k * .7); }
  for (const b of G.bolts) { const k = b.life / b.t; ctx.strokeStyle = b.col; ctx.lineJoin = 'round'; ctx.globalAlpha = k * .5; ctx.lineWidth = b.w * 3.5; ctx.beginPath(); b.pts.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])); ctx.stroke(); ctx.globalAlpha = k; ctx.strokeStyle = '#fff'; ctx.lineWidth = b.w; ctx.stroke(); }
  for (const p of G.players) if (p.beamSegs) for (const s of p.beamSegs) { const f = 1 + Math.sin(G.t * 60) * .2; ctx.lineCap = 'round'; ctx.strokeStyle = '#ff3355'; ctx.globalAlpha = .45; ctx.lineWidth = 16 * f; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[2], s[3]); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 6 * f; ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
  ctx.globalAlpha = 1;
  for (const q of G.parts) { if (!q.add) continue; drawPart(q); }
  for (const h of m.hangers) drawHangerBeam(ctx, h);
  for (const p of G.players) if (p.alive && p.titan) drawTitanFx(ctx, p);
  for (const l of G.lights) glow(ctx, l.x, l.y, l.r, l.col, l.a * (l.life / l.t));
  for (const p of G.players) if (p.alive && p.weapon && p.weapon.glow) { const J = p.joints[6]; glow(ctx, J.x, J.y, 90, p.weapon.glow, .35); }
  if (m.lava) for (let x = -200; x < m.W + 200; x += 260) glow(ctx, x, m.lava.y, 260, '#ff5a1a', .25);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  drawHazardsFront(ctx, m);
  if (SET.hud && !G.attract && !G.noFig) for (const p of G.players) if (p.alive && !p.reform) drawTag(ctx, p);
  if (!G.noFig) drawDeadTags(ctx);
  for (const pp of G.pops) { const k = pp.t / pp.life; ctx.globalAlpha = 1 - k * k; ctx.font = '900 ' + pp.size + 'px "Segoe UI",sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.7)'; const y = pp.y - easeOut(Math.min(1, k * 2)) * 30; ctx.strokeText(pp.txt, pp.x, y); ctx.fillStyle = pp.col; ctx.fillText(pp.txt, pp.x, y); }
  ctx.globalAlpha = 1;
  // screen space
  if (SET.fx && !SET.perf) drawBloom(rdt);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (SET.fx) drawGrade(m);
  drawWeather(ctx);
  if (G.flash > 0) { ctx.globalAlpha = Math.min(1, G.flash); ctx.fillStyle = G.flashCol; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
  if (!SET.perf) ctx.drawImage(vignette, 0, 0, VW, VH);
  drawScreenBlood(ctx);
  drawCineHUD(ctx);
  if (G.slow > 0 && SET.slowmo) { ctx.fillStyle = 'rgba(255,255,255,' + (.05 * Math.min(1, G.slow)) + ')'; ctx.fillRect(0, 0, VW, VH); }
  if (G.letter > .01) { const h = VH * .085 * G.letter; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, h); ctx.fillRect(0, VH - h, VW, h); }
  if (G.impact > 0 && !G.impactSnapped) { snapImpact(); renderImpact(); return; }
  drawHUD(rdt); drawSay(rdt); drawFinBanner(rdt);
}
function drawPart(q) {
  if ((q.k === 'kexp' || q.k === 'kspr') && drawKPart(q)) return;
  if ((q.k === 'paint' || q.k === 'mist') && drawBloodPart(q)) return;
  const k = q.t / q.life;
  switch (q.k) {
    case 'spark': { const l = Math.min(.04, .02 + Math.hypot(q.vx, q.vy) * .00002); ctx.strokeStyle = q.col; ctx.globalAlpha = Math.min(1, k * 1.5); ctx.lineWidth = q.sz; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * l, q.y - q.vy * l); ctx.stroke(); break; }
    case 'fire': glow(ctx, q.x, q.y, q.sz * 1.8, q.col, Math.min(1, k * 1.4)); break;
    case 'dot': ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = q.col; ctx.fillRect(q.x - q.sz / 2, q.y - q.sz / 2, q.sz, q.sz); break;
    case 'blob': ctx.globalAlpha = Math.min(.72, k * 1.4); ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.sz, 0, TAU); ctx.fill(); break;
    case 'smoke': ctx.globalAlpha = k * .5; ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.sz, 0, TAU); ctx.fill(); break;
    case 'paint': ctx.globalAlpha = 1; ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.sz, 0, TAU); ctx.fill(); break;
    case 'shell': ctx.globalAlpha = Math.min(1, k * 3); ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.fillStyle = q.col; ctx.fillRect(-3, -1.5, 6, 3); ctx.restore(); break;
    case 'debris': ctx.globalAlpha = Math.min(1, k * 3); ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.fillStyle = q.col; ctx.fillRect(-q.sz / 2, -q.sz / 3, q.sz, q.sz * .66); ctx.restore(); break;
    case 'ring': { const r = q.sz * easeOut(1 - k); ctx.globalAlpha = k; ctx.strokeStyle = q.col; ctx.lineWidth = q.w * k + 1; ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, TAU); ctx.stroke(); break; }
    case 'swipe': { // white crescent swipe arc
      const e = 1 - k, r = q.sz, sw = q.sp || 1, d = q.dir || 1, a0 = q.rot - sw * d, a1 = q.rot - sw * d + sw * 2 * d * Math.min(1, e * 1.8);
      ctx.globalAlpha = Math.min(1, k * 1.6); ctx.fillStyle = q.col; ctx.beginPath();
      ctx.arc(q.x, q.y, r, a0, a1, d < 0); ctx.arc(q.x + Math.cos(q.rot) * q.w, q.y + Math.sin(q.rot) * q.w, r - q.w, a1, a0, d > 0); ctx.closePath(); ctx.fill(); break; }
    case 'burst': { // impact star line
      const e = easeOut(1 - k), r0 = q.sz * .3 * e, r1 = q.sz * (.4 + e);
      ctx.globalAlpha = Math.min(1, k * 1.8); ctx.strokeStyle = q.col; ctx.lineWidth = q.w * k + .5; ctx.lineCap = 'round'; ctx.beginPath();
      ctx.moveTo(q.x + Math.cos(q.rot) * r0, q.y + Math.sin(q.rot) * r0); ctx.lineTo(q.x + Math.cos(q.rot) * r1, q.y + Math.sin(q.rot) * r1); ctx.stroke(); break; }
    case 'chute': ctx.globalAlpha = Math.min(1, k * 2); ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.fillStyle = '#e8d8c8'; ctx.beginPath(); ctx.moveTo(-40, 0); ctx.quadraticCurveTo(0, -46, 40, 0); ctx.closePath(); ctx.fill(); ctx.restore(); break;
    case 'confetti': ctx.globalAlpha = Math.min(1, k * 2); ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.scale(1, Math.sin(q.rot * 2)); ctx.fillStyle = q.col; ctx.fillRect(-4, -2.5, 8, 5); ctx.restore(); break;
  }
  ctx.globalAlpha = 1;
}
// ================================================================
//  IMPACT FRAMES — hard black/white ink frames built from a freeze-frame of the real scene
// ================================================================
const ISNAP = document.createElement('canvas'), ISNAP_G = ISNAP.getContext('2d');
const IFILTER = (() => { try { const t = document.createElement('canvas').getContext('2d'); t.filter = 'grayscale(1)'; return t.filter === 'grayscale(1)'; } catch (e) { return false; } })();
const IGRAIN = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = mulberry(9);
  for (let i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,' + (r() * .35) + ')' : 'rgba(255,255,255,' + (r() * .3) + ')'; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(0,0,0,' + (.08 + r() * .15) + ')'; g.lineWidth = r() * 1.4 + .3; g.beginPath(); const x = r() * 256, y = r() * 256, a = r() * TAU, l = 20 + r() * 90; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  return c;
})();
let IGRAIN_PAT = null, IBRIGHT = 1;
function snapImpact() {
  if (ISNAP.width !== cv.width || ISNAP.height !== cv.height) { ISNAP.width = cv.width; ISNAP.height = cv.height; }
  ISNAP_G.setTransform(1, 0, 0, 1, 0, 0); ISNAP_G.drawImage(cv, 0, 0); G.impactSnapped = true;
  // auto-exposure: push the average luminance toward the middle so the threshold always splits into real black AND white
  try {
    const t = document.createElement('canvas'); t.width = t.height = 8; const g = t.getContext('2d'); g.drawImage(cv, 0, 0, 8, 8);
    const d = g.getImageData(0, 0, 8, 8).data; let L = 0; for (let i = 0; i < d.length; i += 4) L += (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255;
    IBRIGHT = clamp(.5 / Math.max(.04, L / 64), .9, 5);
  } catch (e) { IBRIGHT = 1.6; }
}
// the frozen scene pushed to pure ink. zoom = punch-in scale around the impact point
const IMP = { sx: 0, sy: 0, cx: 0, cy: 0 };
function impXf(zoom) { ctx.translate(IMP.cx, IMP.cy); ctx.scale(zoom, zoom); ctx.translate(-IMP.sx, -IMP.sy); }
function inkScene(sx, sy, zoom, invert) {
  const W = VW, H = VH;
  ctx.save(); impXf(zoom);
  if (IFILTER) { ctx.filter = 'grayscale(1) brightness(' + IBRIGHT.toFixed(2) + ') contrast(30)' + (invert ? ' invert(1)' : ''); ctx.drawImage(ISNAP, 0, 0, W, H); ctx.filter = 'none'; }
  else {
    ctx.drawImage(ISNAP, 0, 0, W, H);
    ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'hard-light'; ctx.drawImage(ISNAP, 0, 0, W, H); ctx.drawImage(ISNAP, 0, 0, W, H);
    ctx.globalCompositeOperation = 'saturation'; ctx.fillRect(0, 0, W, H);
    if (invert) { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
}
// motion-blur smear: the scene stretched toward the viewer from the impact point
function smearScene(sx, sy, z) {
  inkScene(sx, sy, z, false);
  for (let i = 1; i <= 7; i++) { ctx.globalAlpha = .24; inkScene(sx, sy, z * (1 + i * .06), false); }
  ctx.globalAlpha = 1;
}
function speedLines(r, sx, sy, col, n, r0, wMax) {
  ctx.fillStyle = col; const R = Math.hypot(VW, VH) * 1.3;
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, w = .0015 + r() * r() * wMax, d0 = r0 * (.55 + r() * 1.3), d1 = R;
    ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * d0, sy + Math.sin(a) * d0);
    ctx.lineTo(sx + Math.cos(a - w) * d1, sy + Math.sin(a - w) * d1); ctx.lineTo(sx + Math.cos(a + w) * d1, sy + Math.sin(a + w) * d1); ctx.fill();
  }
}
// dry-brush streaks: bundles of thin broken lines like a stiff brush dragged outward
function brushStreaks(r, sx, sy, col, n, r0) {
  ctx.strokeStyle = col; ctx.lineCap = 'butt';
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d0 = r0 * (.8 + r() * 1.6), len = 120 + r() * 700, hairs = 3 + (r() * 7 | 0), spread = .004 + r() * .02;
    for (let k = 0; k < hairs; k++) {
      const aa = a + (k / hairs - .5) * spread, s0 = d0 + r() * 40, s1 = s0 + len * (.5 + r() * .5);
      ctx.lineWidth = .8 + r() * 3.2; ctx.beginPath();
      let d = s0; ctx.moveTo(sx + Math.cos(aa) * d, sy + Math.sin(aa) * d);
      while (d < s1) { const seg = 20 + r() * 90; d = Math.min(s1, d + seg); if (r() < .22) ctx.moveTo(sx + Math.cos(aa) * d, sy + Math.sin(aa) * d); else ctx.lineTo(sx + Math.cos(aa) * d, sy + Math.sin(aa) * d); }
      ctx.stroke();
    }
  }
}
// jagged ink explosion behind the victim + flung droplets
function inkBurst(r, sx, sy, col, size) {
  ctx.fillStyle = col; ctx.beginPath(); const n = 30 + (r() * 12 | 0);
  for (let i = 0; i <= n * 2; i++) {
    const a = i / (n * 2) * TAU + r() * .05, out = i % 2 === 0, rad = out ? size * (.55 + r() * r() * 1.4) : size * (.18 + r() * .2);
    const x = sx + Math.cos(a) * rad, y = sy + Math.sin(a) * rad * .86; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath(); ctx.fill();
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU, d = size * (.5 + r() * 1.5), s = 2 + r() * r() * 16;
    ctx.save(); ctx.translate(sx + Math.cos(a) * d, sy + Math.sin(a) * d * .86); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, 0, s * (1.5 + r() * 3), s * .6, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
}
function glowCore(sx, sy, rad, a = 1) {
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
  g.addColorStop(0, 'rgba(255,255,255,' + a + ')'); g.addColorStop(.35, 'rgba(255,255,255,' + a * .85 + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
}
function godRays(r, sx, sy) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (r() - .5) * 1.6, w = .02 + r() * .06, L = 1600;
    const g = ctx.createLinearGradient(sx, sy, sx + Math.cos(a) * L, sy + Math.sin(a) * L); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a - w) * L, sy + Math.sin(a - w) * L); ctx.lineTo(sx + Math.cos(a + w) * L, sy + Math.sin(a + w) * L); ctx.fill();
  }
  ctx.restore();
}
// the fighters re-inked on top: white bodies, heavy black outline (so they read on any frame)
function inkFigures(zoom, sx, sy, light) {
  const c = G.cam;
  ctx.save(); impXf(zoom);
  ctx.translate(VW / 2 - c.x * c.z, VH / 2 - c.y * c.z); ctx.scale(c.z, c.z);
  const body = light ? '#ffffff' : '#050505', line = light ? '#050505' : '#ffffff';
  const fig = J => { ctx.save(); drawStick(ctx, J, line, { flat: true }); ctx.restore(); ctx.save(); ctx.lineWidth = 1; drawStick(ctx, J, body, { outline: line }); ctx.restore(); };
  const thick = J => { ctx.save(); ctx.translate(0, 0); for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) { ctx.save(); ctx.translate(dx, dy); drawStick(ctx, J, line, { flat: true }); ctx.restore(); } ctx.restore(); fig(J); };
  for (const rg of G.rags) if (rg.t < .5 && !rg.gib) thick(rg.pts);
  for (const p of G.players) if (p.alive) thick(p.joints);
  if (G.boss && !G.boss.gone) { ctx.fillStyle = line; ctx.beginPath(); ctx.arc(G.boss.x, G.boss.y, G.boss.r + 16, 0, TAU); ctx.fill(); ctx.fillStyle = body; ctx.beginPath(); ctx.arc(G.boss.x, G.boss.y, G.boss.r + 8, 0, TAU); ctx.fill(); }
  ctx.restore();
}
const IMPACT_SEQ = {
  hit: ['ink', 'inv'],
  kill: ['smear', 'inv', 'ink', 'inv', 'ink'],
  final: ['smear', 'ink', 'inv', 'ink', 'inv', 'ink', 'inv', 'burn', 'burn'],
  boss: ['smear', 'inv', 'ink', 'inv', 'ink', 'inv', 'burn', 'burn'],
  soft: ['ink', 'ink', 'ink'],
};
function renderImpact() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const seq = IMPACT_SEQ[G.impactKind] || IMPACT_SEQ.kill, e = G.impactDur - G.impact;
  const f = Math.min(seq.length - 1, Math.floor(e / G.impactDur * seq.length)), st = seq[f];
  const r = mulberry(G.impactSeed + f * 131);
  const c = G.cam, sx0 = VW / 2 + (G.impactX - c.x) * c.z, sy0 = VH / 2 + (G.impactY - c.y) * c.z;
  const jit = st === 'burn' ? 0 : 14;
  IMP.sx = sx0; IMP.sy = sy0; IMP.cx = lerp(sx0, VW / 2, .55) + (r() - .5) * jit; IMP.cy = lerp(sy0, VH * .52, .55) + (r() - .5) * jit;
  const sx = IMP.cx, sy = IMP.cy, Z = G.impactKind === 'hit' ? 1.35 : 1.65;
  const zoom = st === 'smear' ? Z * .8 : st === 'burn' ? Z * (.92 + e * .08) : Z * (1 + (f % 2) * .07), sc = Math.max(.7, c.z) * zoom;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate((r() - .5) * (st === 'burn' ? 0 : .06)); ctx.translate(-sx, -sy);
  const inv = st === 'inv', ink = inv ? '#f2f2f2' : '#050505';
  // 1) scene layer, pushed to pure ink
  if (st === 'smear') smearScene(sx, sy, zoom);
  else if (st === 'burn') { inkScene(sx, sy, zoom, false); ctx.fillStyle = 'rgba(242,242,242,.3)'; ctx.fillRect(0, 0, VW, VH); }
  else { inkScene(sx, sy, zoom, inv); ctx.fillStyle = inv ? 'rgba(5,5,5,.2)' : 'rgba(242,242,242,.2)'; ctx.fillRect(-50, -50, VW + 100, VH + 100); }
  // 2) light first (so the ink burst cuts through it), then speed lines, brush streaks, ink burst
  const r0 = 110 * sc;
  if (inv) godRays(r, sx, sy);
  glowCore(sx, sy, (inv ? 170 : st === 'smear' ? 210 : 130) * sc, 1);
  if (st !== 'burn') {
    speedLines(r, sx, sy, ink, st === 'smear' ? 260 : 190, r0 * 1.3, st === 'smear' ? .008 : .024);
    brushStreaks(r, sx, sy, ink, st === 'smear' ? 70 : 46, r0);
    if (st !== 'smear') inkBurst(r, sx, sy, inv ? '#050505' : '#050505', 135 * sc * (1 + (f % 3) * .14));
  } else { brushStreaks(r, sx, sy, '#050505', 34, r0 * 1.6); inkBurst(mulberry(G.impactSeed + 7), sx, sy, G.impactCol, 200 * sc); inkBurst(r, sx, sy, '#050505', 115 * sc); }
  // 3) fighters re-inked on top
  inkFigures(zoom, sx, sy, true);
  ctx.restore();
  // 5) paper grain, scratches, hard vignette
  if (!IGRAIN_PAT) IGRAIN_PAT = ctx.createPattern(IGRAIN, 'repeat');
  ctx.save(); ctx.translate((r() * 256) | 0, (r() * 256) | 0); ctx.fillStyle = IGRAIN_PAT; ctx.fillRect(-256, -256, VW + 512, VH + 512); ctx.restore();
  ctx.fillStyle = inv ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.45)';
  for (let i = 0; i < 5; i++) ctx.fillRect(r() * VW, 0, r() * 1.6 + .4, VH);
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .35, VW / 2, VH / 2, Math.hypot(VW, VH) * .62);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, inv ? 'rgba(0,0,0,.85)' : 'rgba(0,0,0,.5)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
}

// ---------------- HUD ----------------
function txt(s, x, y, size, col, o = {}) {
  ctx.font = (o.w || 900) + ' ' + size + 'px "Segoe UI",system-ui,sans-serif'; ctx.textAlign = o.align || 'center';
  if (o.stroke !== false) { ctx.lineWidth = o.lw || Math.max(3, size / 7); ctx.strokeStyle = o.sc || 'rgba(0,0,0,.75)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function drawHUD(rdt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.attract || !G.map) return;
  const ps = G.players, n = ps.length, bw = Math.min(190, (VW - 40) / n), x0 = VW / 2 - bw * n / 2, ws = SET.winScore;
  drawCoreCountdown(); if (!G.noFig) drawEdgeMarkers();
  drawTitanHUD(rdt);
  if (G.mode === 'tag') drawTagHUD();
  if (G.mode === 'boss') drawBossHUD(rdt);
  else for (let i = 0; i < n; i++) {
    const p = ps[i], x = x0 + i * bw + bw / 2, y = 30;
    ctx.fillStyle = 'rgba(0,0,0,.45)'; roundRect(ctx, x - bw / 2 + 6, 8, bw - 12, 46, 8); ctx.fill();
    ctx.globalAlpha = p.alive ? 1 : .4;
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x - bw / 2 + 28, y + 1, 11, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 2; ctx.stroke();
    if (leader() === p) drawCrown(ctx, x - bw / 2 + 28, y - 9);
    txt(p.name.length > 10 ? p.name.slice(0, 9) + '…' : p.name, x - bw / 2 + 46, y - 3, 13, p.color, { align: 'left', lw: 3 });
    txt('WINS ' + (p.score || 0), x - bw / 2 + 46, y + 15, 12, '#ffffff', { align: 'left', lw: 3 });
    ctx.globalAlpha = 1;
  }
  // feed
  let fy = 76; ctx.textAlign = 'right';
  for (const f of G.feed) {
    const a = Math.min(1, f.t); ctx.globalAlpha = a; ctx.font = '800 14px "Segoe UI",sans-serif';
    const vn = f.v.name, kn = f.k ? f.k.name : '', mid = '  ' + (f.w || '✖').toUpperCase() + '  ';
    const wv = ctx.measureText(vn).width, wm = ctx.measureText(mid).width, wk = ctx.measureText(kn).width, tot = wv + wm + wk + 20;
    ctx.fillStyle = 'rgba(0,0,0,.5)'; roundRect(ctx, VW - 16 - tot, fy - 16, tot, 23, 5); ctx.fill();
    let x = VW - 26; ctx.fillStyle = f.v.color; ctx.fillText(vn, x, fy); x -= wv; ctx.fillStyle = '#ddd'; ctx.fillText(mid, x, fy); x -= wm; if (kn) { ctx.fillStyle = f.k.color; ctx.fillText(kn, x, fy); }
    fy += 28; f.t -= rdt;
  }
  ctx.globalAlpha = 1; G.feed = G.feed.filter(f => f.t > 0);
  // hazard warnings
  const m = G.map;
  if (m.lava && m.lava.rising && m.lava.k > .02 && G.state === 'play') { const a = .6 + .4 * Math.sin(G.t * 10); ctx.globalAlpha = a; txt('⚠ LAVA RISING ⚠', VW / 2, VH - 40, 24, '#ffb347'); ctx.globalAlpha = 1; }
  if (m.def.wind && m.wind.state > 0) { const d = m.wind.dir, s = m.wind.state === 1 ? '⚠ GUST INCOMING' : 'WIND'; const ar = d > 0 ? '▶▶▶' : '◀◀◀'; ctx.globalAlpha = m.wind.state === 1 ? .5 + .5 * Math.sin(G.t * 14) : 1; txt(d > 0 ? s + '  ' + ar : ar + '  ' + s, VW / 2, VH - 40, 24, '#dff4ff'); ctx.globalAlpha = 1; }
  // countdown / banners
  if (G.state === 'countdown') {
    const c = Math.ceil(G.cd - .4); if (c >= 1 && c <= 3) { const f = (G.cd - .4) % 1, s = 1 + f * .6; ctx.save(); ctx.translate(VW / 2, VH * .44); ctx.scale(s, s); ctx.globalAlpha = Math.min(1, f * 3); txt(String(c), 0, 0, 110, '#fff', { lw: 12 }); ctx.restore(); }
  }
  if (G.card) {
    const c = G.card; c.t += rdt; const a = Math.min(1, c.t * 4, (c.life - c.t) * 2);
    if (c.t > c.life) G.card = null; else {
      const sl = (1 - easeOut(Math.min(1, c.t * 3))) * -60; ctx.save(); ctx.globalAlpha = a; ctx.translate(24 + sl, G.mode === 'boss' ? 110 : 96); ctx.transform(1, 0, -.12, 1, 0, 0);
      txt(c.name.toUpperCase(), 0, 0, 34, '#ffffff', { align: 'left', lw: 6 }); txt(c.sub.toUpperCase(), 2, 22, 13, c.col, { align: 'left', w: 800, lw: 3 });
      ctx.restore();
    }
  }
  if (G.quip) {
    const q = G.quip; q.t += rdt; if (q.t > q.life) G.quip = null; else {
      const k = q.t / q.life, sc = q.t < .12 ? lerp(2.2, 1, q.t / .12) : 1 + k * .08; ctx.save(); ctx.globalAlpha = k > .7 ? (1 - k) / .3 : 1; ctx.translate(VW / 2, VH * .22); ctx.rotate(q.rot); ctx.scale(sc, sc); ctx.transform(1, 0, -.12, 1, 0, 0);
      txt(q.text, 0, 0, 72, q.col, { lw: 12 }); ctx.restore();
    }
  }
  if (G.banner) {
    const b = G.banner; b.t += rdt; const k = b.t / b.life; if (k >= 1) G.banner = null; else {
      const ain = Math.min(1, b.t * 5), aout = k > .8 ? (1 - k) / .2 : 1, a = Math.min(ain, aout), sc = b.big ? lerp(1.6, 1, easeOut(Math.min(1, b.t * 4))) : 1;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(VW / 2, VH * (b.y || .3)); ctx.scale(sc, sc); ctx.transform(1, 0, -.12, 1, 0, 0);
      if (b.bar) { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(-VW, -b.size * .95, VW * 2, b.size * (b.sub ? 1.75 : 1.25)); ctx.fillStyle = b.col; ctx.fillRect(-VW, -b.size * .95, VW * 2, 4); ctx.fillRect(-VW, b.size * (b.sub ? .8 : .3) - 4, VW * 2, 4); }
      txt(b.text, 0, 0, b.size, b.col, { lw: b.size / 6 });
      if (b.sub) txt(b.sub, 0, b.size * .55, Math.max(14, b.size * .24), '#fff', { w: 800, lw: 4 });
      ctx.restore();
    }
  }
  drawAnnouncements(rdt);
  if (G.helpT > 0) {
    G.helpT -= rdt; ctx.globalAlpha = Math.min(1, G.helpT); const lines = [];
    for (const p of G.players) { if (p.mode === 'k1') lines.push(['P' + (p.idx + 1), 'A/D move · W jump · S drop · F attack · G block', p.color]); if (p.mode === 'k2') lines.push(['P' + (p.idx + 1), '←/→ move · ↑ jump · ↓ drop · K attack · L block', p.color]); if (p.mode.startsWith('pad')) lines.push(['P' + (p.idx + 1), 'Stick move · A jump · X/RT attack · B/LT block', p.color]); }
    lines.forEach((l, i) => { const y = VH - 24 - (lines.length - 1 - i) * 22; txt(l[0], VW / 2 - 200, y, 14, l[2], { align: 'right' }); txt(l[1], VW / 2 - 190, y, 14, '#fff', { align: 'left', w: 700 }); });
    ctx.globalAlpha = 1;
  }
  if (G.trans) {
    const t = G.trans, k = t.phase === 'in' ? easeOut(Math.min(1, t.t / .4)) : 1 - easeOut(Math.min(1, t.t / .45));
    const cols = [t.col, '#111', mix(t.col, '#000000', .4)];
    for (let i = 0; i < 3; i++) { const kk = clamp(k * 1.3 - i * .15, 0, 1); ctx.fillStyle = cols[i]; ctx.beginPath(); const e = -VH * .5 + (VW + VH) * kk; ctx.moveTo(-VW, 0); ctx.lineTo(e, 0); ctx.lineTo(e + VH * .32, VH / 2); ctx.lineTo(e, VH); ctx.lineTo(-VW, VH); ctx.fill(); }
  }
}

function drawBossHUD(rdt) {
  const b = G.boss; if (!b) return;
  const w = Math.min(640, VW * .6), x = VW / 2 - w / 2, y = 34, k = clamp(b.hp / b.maxhp, 0, 1);
  b.shown = b.shown === undefined ? k : lerp(b.shown, k, Math.min(1, rdt * 3));
  ctx.fillStyle = 'rgba(0,0,0,.55)'; roundRect(ctx, x - 6, y - 6, w + 12, 24, 6); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, y, w * b.shown, 12);
  const gr = ctx.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, b.core); gr.addColorStop(1, '#ffffff'); ctx.fillStyle = gr; ctx.fillRect(x, y, w * k, 12);
  for (let i = 1; i < 4; i++) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x + w * i / 4 - 1, y, 2, 12); }
  txt(b.name + '  ·  LEVEL ' + b.level, VW / 2, y - 12, 15, '#ffffff', { lw: 4 });
  if (b.alive && b.phase >= 0) txt('PHASE ' + (b.phase + 1) + ' · ' + BOSS_PHASES[b.phase][0], VW / 2, y + 32, 13, b.core, { w: 800, lw: 3 });
  G.players.forEach((p, i) => { const px = 24 + i * 120, py = VH - 30; ctx.globalAlpha = p.alive ? 1 : .35; ctx.fillStyle = 'rgba(0,0,0,.45)'; roundRect(ctx, px - 8, py - 18, 112, 28, 6); ctx.fill(); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(px + 6, py - 4, 7, 0, TAU); ctx.fill(); txt(p.name.slice(0, 9), px + 18, py, 13, p.color, { align: 'left', lw: 3 }); ctx.globalAlpha = 1; });
}

// chain-link fence behind the cage-fight arenas
function drawCageFence(g, m) {
  const ws = m.def.plats.filter(p => p.h > 600), roof = m.def.plats.find(p => p.w > 1200 && p.h < 80 && p.y < 300); if (ws.length < 2 || !roof) return;
  const x0 = Math.min(...ws.map(p => p.x + p.w)), x1 = Math.max(...ws.map(p => p.x)), y0 = roof.y + roof.h, y1 = Math.max(...m.def.plats.map(p => p.y)) ;
  g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0 + 20); g.clip();
  g.strokeStyle = 'rgba(190,200,215,.16)'; g.lineWidth = 1.6; g.beginPath();
  for (let x = x0 - (y1 - y0); x < x1 + (y1 - y0); x += 26) { g.moveTo(x, y0); g.lineTo(x + (y1 - y0), y1); g.moveTo(x, y1); g.lineTo(x + (y1 - y0), y0); }
  g.stroke(); g.strokeStyle = 'rgba(190,200,215,.28)'; g.lineWidth = 5; for (let x = x0 + 220; x < x1 - 100; x += 300) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
  g.restore();
}
