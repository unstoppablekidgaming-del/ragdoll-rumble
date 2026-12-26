// ================================================================
//  ASSET-BASED ART: Kenney weapon renders (tinted), explosion frames,
//  muzzle flashes, glow sprites and crate tiles.
// ================================================================
const TINT = {};
function tintArt(key, col) {
  const id = key + col; let c = TINT[id]; if (c) return c; if (!artOk(key)) return null;
  const im = ART[key]; c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d');
  g.drawImage(im, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0); return (TINT[id] = c);
}
// sprite, grip point (fraction of the image), body tint, optional glowing accent colour
const WSKIN = {
  pistol: ['pistol', .2, .35, '#4a505c'], revolver: ['pistol', .2, .35, '#9aa2ae'], burst: ['pistolSilencer', .13, .35, '#24465a', '#4ff0ff'],
  smg: ['uziSilencer', .2, .3, '#3a3f48'], uzis: ['uzi', .35, .35, '#3a3f48'], ak: ['machinegun', .35, .45, '#6a4a30'],
  lmg: ['machinegunLauncher', .35, .45, '#4d5a48'], minigun: ['flamethrower_long', .25, .45, '#454a55'], drum: ['machinegun', .35, .45, '#30343c'],
  shotgun: ['shotgun', .3, .5, '#7a5236'], boom: ['shotgunShort', .3, .5, '#3a3f48'], flak: ['shotgun', .3, .5, '#6a4030'],
  sniper: ['sniper', .25, .45, '#4d5a48'], dmr: ['sniper', .25, .45, '#8a7250'], rail: ['sniper', .25, .45, '#2e4466', '#6af0ff'],
  gl: ['shotgunShort', .3, .5, '#5a6a44'], rocket: ['rocketlauncher', .41, .55, '#5a6a44'], mortar: ['rocketlauncherModern', .5, .55, '#6a7a50'],
  seeker: ['rocketlauncherModern', .5, .55, '#6a3068', '#ff5ad8'], laser: ['uziLongSilencer', .22, .3, '#454a55', '#ff3355'],
  flamer: ['flamethrower_short', .27, .45, '#a8402a', '#ffb020'], pulse: ['machinegunLauncher', .35, .45, '#34405a', '#7df9ff'],
  nailer: ['uziLong', .4, .35, '#d89a2e'], blackhole: ['rocketlauncherModern', .5, .55, '#3a2a50', '#b56bff'],
  cryo: ['flamethrower_long', .25, .45, '#4a7090', '#9ef0ff'], tesla: ['flamethrower_short', .27, .45, '#7a6030', '#ffd23a'],
  nova: ['uziLong', .4, .35, '#6a3418', '#ffb347'], sunburst: ['rocketlauncher', .41, .55, '#7a5420', '#ffd23a'], bouncer: ['uziSilencer', .2, .3, '#2e6a34', '#7dff9a'],
};
const _drawWeaponOld = drawWeapon;
drawWeapon = function (g, def, x, y, ang, o = {}) {
  const sk = WSKIN[def.id], key = sk && 'w_' + sk[0];
  if (def.id === 'grenade' && artOk('w_grenade')) {
    const c = tintArt('w_grenade', '#5a6a3a'); g.save(); g.translate(x, y); g.rotate(ang); const sc = (o.scale || 1) * 20 / c.height; if (o.alpha !== undefined) g.globalAlpha = o.alpha;
    g.drawImage(c, -c.width * sc / 2, -c.height * sc / 2, c.width * sc, c.height * sc); g.restore(); return;
  }
  if (!sk || !artOk(key)) return _drawWeaponOld(g, def, x, y, ang, o);
  const c = tintArt(key, sk[3]), ol = tintArt(key, '#000000');
  g.save(); g.translate(x, y); g.rotate(ang); if (Math.cos(ang) < 0) g.scale(1, -1);
  const sc0 = o.scale || 1; if (sc0 !== 1) g.scale(sc0, sc0); if (o.alpha !== undefined) g.globalAlpha = o.alpha;
  const cy3 = o.yaw ? Math.cos(o.yaw) : 1; if (o.yaw) g.scale(1, Math.abs(cy3) < .12 ? .12 * Math.sign(cy3 || 1) : cy3);
  const wd = (def.len + 4) / (1 - sk[1]), ht = wd * c.height / c.width, ox = -sk[1] * wd, oy = -sk[2] * ht;
  // dark outline so the gun reads on any background
  g.globalAlpha *= .9; for (const [dx, dy] of [[-1.2, 0], [1.2, 0], [0, -1.2], [0, 1.2]]) g.drawImage(ol, ox + dx, oy + dy, wd, ht); g.globalAlpha = o.alpha !== undefined ? o.alpha : 1;
  g.drawImage(c, ox, oy, wd, ht);
  if (o.yaw) { const sh = Math.sin(o.yaw), a0 = g.globalAlpha; g.globalAlpha = a0 * Math.abs(sh) * (sh > 0 ? .5 : .3); g.drawImage(sh > 0 ? ol : ART[key], ox, oy, wd, ht); g.globalAlpha = a0; }
  if (sk[4]) { g.globalCompositeOperation = 'lighter'; const pul = .65 + .35 * Math.sin((G.t || 0) * 6); glow(g, def.len * .45, oy + ht * .2, 14 + def.len * .25, sk[4], .5 * pul);
    g.strokeStyle = sk[4]; g.lineCap = 'round'; g.lineWidth = 2; g.globalAlpha = .9; g.beginPath(); g.moveTo(ox + wd * (sk[1] + .08), oy + ht * .22); g.lineTo(def.len * .8, oy + ht * .22); g.stroke(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  if (o.charge) { g.globalCompositeOperation = 'lighter'; glow(g, def.len, 0, 20 + o.charge * 40, sk[4] || '#6af0ff', .5 + o.charge * .5); g.globalCompositeOperation = 'source-over'; }
  if (o.spin) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(def.len * .4, oy + ((o.t || 0) * 900 % ht), def.len * .55, 2); }
  g.restore();
};
// ---- sprite particles: 'kexp' = Kenney explosion animation, 'kspr' = additive tinted sprite (flash / glow / star)
function drawKPart(q) {
  const k = q.t / q.life;
  if (q.k === 'kexp') {
    const f = Math.min(8, Math.floor((1 - k) * 9)), im = ART['x_' + f]; if (!artOk('x_' + f)) return true;
    const s = q.sz * 2 / 192; ctx.globalAlpha = Math.min(1, k * 3); ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.drawImage(im, -im.naturalWidth * s / 2, -im.naturalHeight * s / 2, im.naturalWidth * s, im.naturalHeight * s); ctx.restore(); return true;
  }
  if (q.k === 'kspr') {
    const c = tintArt(q.spr, q.col); if (!c) return true; const s = q.sz * (q.gs ? 1 + (1 - k) * q.gs : 1);
    ctx.globalAlpha = Math.min(1, k * (q.fade || 1.5)); ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.drawImage(c, -s, -s * (q.ar || 1), s * 2, s * 2 * (q.ar || 1)); ctx.restore(); return true;
  }
  return false;
}
function kspr(x, y, spr, col, sz, life, o = {}) { const q = part(x, y, o.vx || 0, o.vy || 0, life, sz, col, 'kspr', { add: o.add !== false, rot: o.rot !== undefined ? o.rot : rand(0, TAU), vr: o.vr || 0 }); if (q) { q.spr = spr; q.gs = o.grow || 0; q.ar = o.ar || 1; q.fade = o.fade || 1.5; } return q; }
// big glowing explosion on top of the existing particle burst
function explodeGlow(x, y, R) {
  part(x, y, 0, 0, .6, R * 1.15, '#fff', 'kexp', { rot: rand(-.4, .4) });
  kspr(x, y, 'p_light_01', '#ffb050', R * 2.4, .7, { grow: .3, fade: 1.2 });
  kspr(x, y, 'p_flare_01', '#fff3c0', R * 1.1, .35, { grow: .6 });
  kspr(x, y, 'p_star_06', '#ffd27a', R * .9, .3, { grow: .8 });
  for (let i = 0; i < 5; i++) { const a = rand(0, TAU), d = rand(R * .2, R * .6); kspr(x + Math.cos(a) * d, y + Math.sin(a) * d, 'p_smoke_01', '#3a3030', R * rand(.4, .6), rand(1.2, 1.9), { add: false, vx: Math.cos(a) * 40, vy: -50, grow: .8, fade: .9 }); }
  light(x, y, R * 5, '#ff8a30', .55, .9);
}
function muzzleGlow(x, y, a, col, sz) {
  kspr(x + Math.cos(a) * sz * .5, y + Math.sin(a) * sz * .5, Math.random() < .5 ? 'p_muzzle_01' : 'p_muzzle_02', col, sz, .07, { rot: a + Math.PI / 2, fade: 3 });
  kspr(x, y, 'p_light_01', col, sz * 2.2, .1, { fade: 2 });
}
