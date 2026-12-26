// ================================================================
//  DETAILED GORE: baked blood textures (splats, pools, drips), detailed wounds that trickle and drip,
//  eyeballs on optic nerves, brain / skull / bone / teeth / flesh chunks. Runs on every screen.
// ================================================================
const GR = mulberry(90210);
const gr = (a, b) => a + GR() * (b - a);
function bake(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; }
// run effect calls on this screen only (the host doesn't send them; every screen simulates the chunks itself)
function localOnly(fn) { NET.depth++; try { fn(); } finally { NET.depth--; } }

// ---------- baked blood splat textures ----------
const BT_PAL = { fresh: ['#b3172a', '#931020', '#6e0a16', '#3a0409'], dry: ['#5e0d12', '#4a080d', '#33050a', '#1c0205'] };
function blobPath(g, cx, cy, R, R2, ph, sx) {
  g.beginPath();
  for (let i = 0; i <= 72; i++) {
    const a = i / 72 * TAU, r = R * (.8 + .1 * Math.sin(3 * a + ph[0]) + .07 * Math.sin(5 * a + ph[1]) + .05 * Math.sin(9 * a + ph[2]) + .03 * Math.sin(17 * a + ph[3])) * (R2 ? 1 + R2 * Math.max(0, Math.cos(a)) : 1);
    const x = cx + Math.cos(a) * r * sx, y = cy + Math.sin(a) * r; i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.closePath();
}
function splatTex(seed, stretch, pal, pool) {
  const R0 = mulberry(seed), S = 192, cx = S / 2 - stretch * 18, cy = S / 2, R = pool ? 52 : 34;
  return bake(S, S, g => {
    const P = BT_PAL[pal], ph = [R0() * 6, R0() * 6, R0() * 6, R0() * 6];
    const fillG = (x, y, r) => { const q = g.createRadialGradient(x - r * .2, y - r * .25, r * .05, x, y, r); q.addColorStop(0, P[0]); q.addColorStop(.55, P[1]); q.addColorStop(.9, P[2]); q.addColorStop(1, P[3]); return q; };
    // tendrils and thrown satellite drops (more of them, longer, when the splat is directional)
    if (!pool) {
      const nt = 5 + Math.floor(R0() * 5 + stretch * 4);
      for (let i = 0; i < nt; i++) {
        const a = (stretch ? (R0() - .5) * 1.4 : R0() * TAU), L = R * (1.15 + R0() * (.8 + stretch)), w0 = 2 + R0() * 4;
        g.fillStyle = P[1]; g.beginPath(); g.moveTo(cx + Math.cos(a + .25) * R * .6, cy + Math.sin(a + .25) * R * .6);
        g.quadraticCurveTo(cx + Math.cos(a) * L * .7, cy + Math.sin(a) * L * .7 + w0 * .3, cx + Math.cos(a) * L, cy + Math.sin(a) * L);
        g.quadraticCurveTo(cx + Math.cos(a) * L * .7, cy + Math.sin(a) * L * .7 - w0 * .3, cx + Math.cos(a - .25) * R * .6, cy + Math.sin(a - .25) * R * .6); g.fill();
        const dr = w0 * (.5 + R0() * .5); g.fillStyle = fillG(cx + Math.cos(a) * L, cy + Math.sin(a) * L, dr * 1.4); g.beginPath(); g.arc(cx + Math.cos(a) * L, cy + Math.sin(a) * L, dr, 0, TAU); g.fill();
      }
      const ns = 18 + Math.floor(R0() * 20 + stretch * 16);
      for (let i = 0; i < ns; i++) {
        const a = stretch ? (R0() - .5) * (1.2 + R0()) : R0() * TAU, d = R * (1.05 + Math.pow(R0(), 1.6) * (1.6 + stretch * 1.2)), r = Math.max(.7, (1 - d / (R * 3.2)) * (1 + R0() * 4.2));
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * (stretch ? .8 : 1); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = fillG(0, 0, r * 1.3);
        g.beginPath(); g.ellipse(0, 0, r * (1 + stretch * .8 * R0()), r, 0, 0, TAU); g.fill(); g.restore();
      }
    }
    // the main body of the splat
    blobPath(g, cx, cy, R, stretch * .35, ph, 1 + stretch * .25); g.fillStyle = fillG(cx, cy, R * 1.15); g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(30,0,4,' + (.08 + R0() * .12) + ')'; g.beginPath(); g.arc(cx + (R0() - .5) * R * 1.2, cy + (R0() - .5) * R * 1.2, R * (.15 + R0() * .3), 0, TAU); g.fill(); }
    g.restore();
    blobPath(g, cx, cy, R, stretch * .35, ph, 1 + stretch * .25); g.strokeStyle = 'rgba(25,0,4,.55)'; g.lineWidth = 2.4; g.stroke();
    blobPath(g, cx, cy, R * .93, stretch * .35, ph, 1 + stretch * .25); g.strokeStyle = pal === 'fresh' ? 'rgba(255,90,100,.18)' : 'rgba(120,30,30,.12)'; g.lineWidth = 1.2; g.stroke();
    // wet glints
    if (pal === 'fresh') { g.fillStyle = 'rgba(255,225,225,.45)'; g.beginPath(); g.ellipse(cx - R * .32, cy - R * .38, R * .22, R * .07, -.5, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,240,240,.65)'; g.beginPath(); g.arc(cx - R * .44, cy - R * .42, R * .045, 0, TAU); g.fill(); if (pool) { g.fillStyle = 'rgba(255,220,220,.22)'; g.beginPath(); g.ellipse(cx + R * .2, cy + R * .1, R * .45, R * .06, 0, 0, TAU); g.fill(); } }
  });
}
const BTEX = { fresh: [], dry: [], dirF: [], dirD: [], poolF: [], poolD: [] };
for (let i = 0; i < 6; i++) { BTEX.fresh.push(splatTex(101 + i, 0, 'fresh')); BTEX.dry.push(splatTex(101 + i, 0, 'dry')); BTEX.dirF.push(splatTex(301 + i, 1, 'fresh')); BTEX.dirD.push(splatTex(301 + i, 1, 'dry')); }
for (let i = 0; i < 3; i++) { BTEX.poolF.push(splatTex(501 + i, 0, 'fresh', true)); BTEX.poolD.push(splatTex(501 + i, 0, 'dry', true)); }

// ---------- baked gore chunk sprites ----------
const CHTEX = (() => {
  const out = { brain: [], bone: [], tooth: [], flesh: [], skull: [] };
  for (let v = 0; v < 4; v++) {
    const R = mulberry(700 + v);
    out.brain.push(bake(48, 40, g => {   // a lump of brain: pink-grey with gyri folds and blood
      const q = g.createRadialGradient(20, 15, 2, 24, 20, 20); q.addColorStop(0, '#f6c9cc'); q.addColorStop(.6, '#dc98a0'); q.addColorStop(1, '#a8606a');
      g.fillStyle = q; blobPath(g, 24, 20, 16, 0, [R() * 6, R() * 6, R() * 6, R() * 6], 1.2); g.fill(); g.save(); g.clip();
      g.strokeStyle = 'rgba(140,60,72,.85)'; g.lineWidth = 1.3; g.lineCap = 'round';
      for (let i = 0; i < 14; i++) { const x = 6 + R() * 36, y = 6 + R() * 28; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + R() * 8 - 4, y + R() * 8 - 4, x + R() * 10 - 5, y + R() * 10 - 5, x + R() * 12 - 6, y + R() * 8 - 4); g.stroke(); }
      g.strokeStyle = 'rgba(255,230,232,.45)'; g.lineWidth = .7; for (let i = 0; i < 8; i++) { const x = 8 + R() * 32, y = 6 + R() * 26; g.beginPath(); g.arc(x, y, 2 + R() * 3, R() * 6, R() * 6 + 2); g.stroke(); }
      g.fillStyle = 'rgba(150,10,24,.55)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(R() * 48, R() * 40, 3 + R() * 6, 0, TAU); g.fill(); }
      g.restore(); g.strokeStyle = 'rgba(90,20,30,.7)'; g.lineWidth = 1; blobPath(g, 24, 20, 16, 0, [0, 1, 2, 3], 1.2); g.stroke();
    }));
    out.bone.push(bake(44, 16, g => {   // a bone shard with a red, spongy broken end
      const q = g.createLinearGradient(0, 2, 0, 14); q.addColorStop(0, '#fffaf0'); q.addColorStop(.5, '#e8dfca'); q.addColorStop(1, '#b8ad94');
      g.fillStyle = q; g.beginPath(); g.moveTo(3, 6); g.lineTo(10, 4 + R() * 2); g.lineTo(32, 5); g.lineTo(36 + R() * 4, 2); g.lineTo(42, 6 + R() * 2); g.lineTo(38, 9); g.lineTo(41, 13); g.lineTo(30, 11); g.lineTo(9, 12); g.lineTo(2, 11); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(60,40,30,.65)'; g.lineWidth = 1; g.stroke();
      g.fillStyle = '#9c1424'; g.beginPath(); g.ellipse(39, 8, 3.5, 4.5, 0, 0, TAU); g.fill(); g.fillStyle = '#c84050'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(37 + R() * 5, 5 + R() * 6, .7, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(160,10,24,.6)'; g.beginPath(); g.ellipse(6 + R() * 20, 9, 4, 1.6, 0, 0, TAU); g.fill();
    }));
    out.tooth.push(bake(14, 18, g => {
      const q = g.createLinearGradient(2, 0, 12, 0); q.addColorStop(0, '#fffef6'); q.addColorStop(1, '#ddd3b8');
      g.fillStyle = q; g.beginPath(); g.moveTo(2, 2); g.quadraticCurveTo(7, -1, 12, 2); g.lineTo(11, 9); g.lineTo(9, 16); g.lineTo(7.5, 10); g.lineTo(6, 16); g.lineTo(3, 9); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(70,50,40,.7)'; g.lineWidth = .8; g.stroke(); g.fillStyle = 'rgba(170,20,30,.8)'; g.beginPath(); g.arc(7.5, 13, 2.2, 0, TAU); g.fill();
    }));
    out.flesh.push(bake(36, 30, g => {   // raw meat with fat and a glossy wet surface
      const q = g.createRadialGradient(15, 12, 1, 18, 15, 16); q.addColorStop(0, '#c0303e'); q.addColorStop(.7, '#8c1220'); q.addColorStop(1, '#4e0610');
      g.fillStyle = q; blobPath(g, 18, 15, 12, 0, [R() * 6, R() * 6, R() * 6, R() * 6], 1.15); g.fill(); g.save(); g.clip();
      g.strokeStyle = 'rgba(255,215,170,.75)'; g.lineWidth = 2; g.beginPath(); g.moveTo(4, 8 + R() * 10); g.bezierCurveTo(12, 4 + R() * 10, 22, 14 + R() * 8, 34, 10 + R() * 10); g.stroke();
      g.strokeStyle = 'rgba(70,0,10,.5)'; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(R() * 36, R() * 30); g.lineTo(R() * 36, R() * 30); g.stroke(); }
      g.fillStyle = 'rgba(255,220,220,.45)'; g.beginPath(); g.ellipse(13, 9, 5, 1.6, -.4, 0, TAU); g.fill(); g.restore();
    }));
    out.skull.push(bake(40, 26, g => {   // a curved piece of skull: bone outside, raw inside
      g.fillStyle = '#7a0c18'; g.beginPath(); g.ellipse(20, 18, 17, 9, 0, Math.PI, TAU); g.fill();
      const q = g.createLinearGradient(0, 4, 0, 18); q.addColorStop(0, '#fffaf0'); q.addColorStop(1, '#cfc4aa');
      g.strokeStyle = q; g.lineWidth = 5; g.beginPath(); g.ellipse(20, 19, 16, 11, 0, Math.PI + .15, TAU - .15); g.stroke();
      g.strokeStyle = 'rgba(60,40,30,.6)'; g.lineWidth = 1; g.beginPath(); g.ellipse(20, 19, 18.5, 13.5, 0, Math.PI + .15, TAU - .15); g.stroke();
      g.fillStyle = '#e8a4ac'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(10 + R() * 20, 14 + R() * 4, 2 + R() * 2, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(180,10,26,.8)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(6 + R() * 28, 15 + R() * 6, 1 + R() * 1.6, 0, TAU); g.fill(); }
    }));
  }
  return out;
})();
const CH_SZ = { brain: 7.5, bone: 9, tooth: 3, flesh: 6.5, skull: 8 };

// ---------- blood decals: textured splats, spreading pools, drips running down walls ----------
const _drawDecalsOld = drawDecals;
drawDecals = function (g) {
  if (SET.gore === 'classic') return _drawDecalsOld(g);
  const now = G.t, rest = [], low = SET.gore === 'low';
  for (const d of G.decals) {
    if (!d.pl.alive) continue;
    const isBlood = d.col === BLOOD || d.col === '#7a0c16' || d.col === '#a3121e';
    if (!isBlood) { rest.push(d); continue; }
    if (low) continue;
    const x = d.pl.x + d.rx, y = d.pl.y + d.ry, age = now - (d.born ?? now), dry = clamp((age - 6) / 30, 0, .85), R = mulberry(d.sd || 7), vi = Math.floor(R() * 6);
    const a = d.a === undefined ? 1 : Math.min(1, d.a * 1.15);
    if (d.pool) {   // pools spread out for a few seconds, then stay
      const grow = Math.min(1.9, 1 + age * .25), rr = d.r * grow, T = BTEX.poolF[vi % 3], D = BTEX.poolD[vi % 3];
      g.save(); g.translate(x, y + 1.2); g.scale(rr / 52 * .95, Math.min(5.5, rr * .24) / 52); g.globalAlpha = a * (1 - dry); g.drawImage(T, -96, -96); g.globalAlpha = a * dry; g.drawImage(D, -96, -96); g.restore();
      continue;
    }
    const top = d.ry < 3, st = d.st || 0, ang = d.ang ?? d.rot, dir = top ? (Math.cos(ang) >= 0 ? 0 : Math.PI) : ang, dirn = st > .35;
    const T = (dirn ? BTEX.dirF : BTEX.fresh)[vi], D = (dirn ? BTEX.dirD : BTEX.dry)[vi], sc = d.r / 34 * (1 + st * .25);
    g.save(); g.translate(x, y); g.rotate(top ? 0 : dir); if (top && Math.cos(ang) < 0 && dirn) g.scale(-1, 1);
    g.scale(sc, top ? sc * .26 : sc * (R() < .5 ? 1 : -1));
    g.globalAlpha = a * (1 - dry); g.drawImage(T, -96, -96); if (dry > .01) { g.globalAlpha = a * dry; g.drawImage(D, -96, -96); }
    g.restore();
    // on a wall the blood runs down in thin rivulets that end in a bead
    if (!top && d.r > 2.2) {
      if (d.drips === undefined) { d.drips = []; const n = R() < .75 ? 1 + Math.floor(R() * 3) : 0; for (let i = 0; i < n; i++) d.drips.push({ o: (R() - .5) * d.r * 1.2, L: d.r * (2 + R() * 7), w: .5 + R() * .7, sp: 4 + R() * 9 }); }
      for (const q of d.drips) {
        const L = Math.min(q.L, age * q.sp, d.pl.h - d.ry - 2); if (L < 1) continue; const w = d.r * .22 * q.w, x0 = x + q.o;
        const gg = g.createLinearGradient(0, y, 0, y + L); gg.addColorStop(0, dry > .5 ? '#3a060a' : '#8e0e1a'); gg.addColorStop(1, dry > .5 ? '#2a0407' : '#6a0a14');
        g.globalAlpha = a; g.fillStyle = gg; g.beginPath(); g.moveTo(x0 - w, y); g.quadraticCurveTo(x0 - w * .5, y + L * .5, x0 - w * .4, y + L); g.lineTo(x0 + w * .4, y + L); g.quadraticCurveTo(x0 + w * .5, y + L * .5, x0 + w, y); g.fill();
        g.beginPath(); g.arc(x0, y + L, w * 1.05, 0, TAU); g.fill();
        if (dry < .4) { g.fillStyle = 'rgba(255,200,200,.35)'; g.beginPath(); g.arc(x0 - w * .35, y + L - w * .3, w * .35, 0, TAU); g.fill(); g.fillRect(x0 - w * .45, y + 1, Math.max(.4, w * .25), L * .8); }
      }
    }
  }
  g.globalAlpha = 1;
  if (rest.length) { const keep = G.decals; G.decals = rest; try { _drawDecalsOld(g); } finally { G.decals = keep; } }
};

// ---------- detailed wounds on bodies ----------
const _drawWoundsOld = drawWounds;
const WOUND_NEW = new Set(['bullet', 'big', 'pellet', 'slash', 'stab', 'blunt', 'blast', 'splat']);
function trickle(g, w, len, wdt, wx, wy, age, ox) {   // a rivulet running down from the wound, with a bead that swells and drops
  if (w._dmax === undefined) { const R = mulberry(w.sd + 11); w._dmax = (4 + R() * 9) * len; w._dsw = R() * 6; w._dpr = .4 + R() * .6; }
  const L = Math.min(w._dmax, age * 7), x0 = ox || 0; if (L < .8) return;
  const wob = t => Math.sin(t * .35 + w._dsw) * Math.min(2, L * .12);
  g.strokeStyle = age > 25 ? '#3e070b' : '#7e0c18'; g.lineCap = 'round'; g.lineWidth = wdt;
  g.beginPath(); g.moveTo(x0, 0); for (let t = 2; t <= L; t += 2) g.lineTo(x0 + wob(t), t); g.stroke();
  if (age < 25) { g.strokeStyle = 'rgba(255,160,160,.35)'; g.lineWidth = Math.max(.3, wdt * .3); g.beginPath(); g.moveTo(x0 - wdt * .25, 1); for (let t = 2; t <= L * .8; t += 2) g.lineTo(x0 + wob(t) - wdt * .25, t); g.stroke(); }
  // the hanging bead swells, then falls off as a real drop
  if (age < 45) {
    const ph = (age * w._dpr + w._dsw) % 1, br = wdt * (.65 + ph * .9), bx = x0 + wob(L), by = L + ph * 1.5;
    g.fillStyle = '#8e0e1a'; g.beginPath(); g.ellipse(bx, by, br * .85, br, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,210,210,.5)'; g.beginPath(); g.arc(bx - br * .3, by - br * .35, br * .3, 0, TAU); g.fill();
    if (w._ph !== undefined && ph < w._ph && L >= w._dmax * .9 && SET.fx !== false) bloodDrop(wx + bx, wy + by + br, rand(-10, 10), rand(20, 60), rand(1.2, 2.2));
    w._ph = ph;
  }
}
function mixA(a, b, k, al) { const A = hexRgb(a), B = hexRgb(b); return 'rgba(' + Math.round(lerp(A[0], B[0], k)) + ',' + Math.round(lerp(A[1], B[1], k)) + ',' + Math.round(lerp(A[2], B[2], k)) + ',' + al + ')'; }
function jag(g, r, R, n, amt) { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = r * (1 + (R() - .5) * amt); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); }
drawWounds = function (g, p, J) {
  if (!p.wounds || !p.wounds.length) return;
  if (SET.gore === 'classic') return _drawWoundsOld(g, p, J);
  if (SET.gore === 'low') { const o = p.wounds.filter(w => !WOUND_NEW.has(w.type)); if (o.length) _drawWoundsOld(g, { wounds: o }, J); return; }
  const old = p.wounds.filter(w => !WOUND_NEW.has(w.type)); if (old.length) _drawWoundsOld(g, { wounds: old }, J);
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const w of p.wounds) {
    if (!WOUND_NEW.has(w.type)) continue;
    const A = J[w.a], B = J[w.b]; if (!A || !B) continue;
    const x = A.x + (B.x - A.x) * w.t, y = A.y + (B.y - A.y) * w.t, ba = w.a === w.b ? 0 : Math.atan2(B.y - A.y, B.x - A.x);
    const px = w.a === w.b ? w.side * 5 : -Math.sin(ba) * w.side * 2.2, py = w.a === w.b ? -2 + Math.abs(w.side) * 3 : Math.cos(ba) * w.side * 2.2, s = w.sz, age = G.t - w.born, R = mulberry(w.sd), old2 = clamp(age / 30, 0, 1);
    const wx = x + px, wy = y + py; g.save(); g.translate(wx, wy);
    const bruise = (r, col) => { const q = g.createRadialGradient(0, 0, r * .2, 0, 0, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(60,0,30,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
    const hole = (r) => {   // torn rim, raw flesh ring, dark deep centre, wet glint
      g.fillStyle = mix('#c42a3c', '#5a0a12', old2); jag(g, r * 1.35, R, 11, .5); g.fill();
      g.strokeStyle = 'rgba(40,0,6,.7)'; g.lineWidth = .5; g.stroke();
      const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, '#0e0002'); q.addColorStop(.6, '#3a0208'); q.addColorStop(1, '#7a0812'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      if (old2 < .8) { g.fillStyle = 'rgba(255,220,220,.55)'; g.beginPath(); g.arc(-r * .45, -r * .55, Math.max(.35, r * .22), 0, TAU); g.fill(); }
    };
    switch (w.type) {
      case 'bullet': { bruise(5.5 * s, 'rgba(90,10,40,.42)'); trickle(g, w, 1, 1.25 * s, wx, wy, age); hole(1.5 * s); break; }
      case 'big': {   // an exit-sized wound: ragged star with flaps and a fleck of bone
        bruise(8 * s, 'rgba(80,6,30,.5)'); trickle(g, w, 1.3, 1.6 * s, wx, wy, age); trickle(g, { sd: w.sd + 5, born: w.born, _ph: w._ph2 }, 1, 1, wx, wy, age, 2 * s);
        g.fillStyle = mix('#b8243a', '#5a0a12', old2); g.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, rr = (i % 2 ? 1.6 : 3.4) * s * (.8 + R() * .5); i ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill();
        hole(1.7 * s); g.fillStyle = '#f2ead6'; g.beginPath(); g.ellipse(s * .9, -s * .4, s * .7, s * .35, R() * 3, 0, TAU); g.fill(); break;
      }
      case 'pellet': { for (let i = 0; i < 5; i++) { const ox = (R() - .5) * 8, oy = (R() - .5) * 8; g.save(); g.translate(ox, oy); bruise(2.6, 'rgba(90,10,40,.35)'); hole(.75); g.restore(); } trickle(g, w, .8, 1.1, wx, wy, age); break; }
      case 'slash': case 'stab': {   // an open cut: dark gap between red lips, a line of exposed tissue
        const st = w.type === 'stab', l = (st ? 3.2 : 7.5) * Math.min(1.7, s), open = Math.min(1, age * 5) * (st ? 1.6 : 2.2) * Math.min(1.4, s);
        trickle(g, w, 1.2, 1.4, wx, wy, age); if (!st) { trickle(g, { sd: w.sd + 3, born: w.born + .3 }, .9, 1.1, wx, wy, age, -l * .5 * Math.cos(ba + Math.PI / 2 + w.ang)); }
        g.rotate(ba + Math.PI / 2 + w.ang);
        g.fillStyle = mix('#d0304a', '#5e0a14', old2); g.beginPath(); g.moveTo(-l - 1, 0); g.quadraticCurveTo(0, -open - 1.3, l + 1, 0); g.quadraticCurveTo(0, open + 1.3, -l - 1, 0); g.fill();
        g.fillStyle = '#16000a'; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -open, l, 0); g.quadraticCurveTo(0, open, -l, 0); g.fill();
        g.strokeStyle = 'rgba(255,170,180,.55)'; g.lineWidth = .45; g.beginPath(); g.moveTo(-l * .7, -open * .35); g.quadraticCurveTo(0, -open * .9, l * .7, -open * .35); g.stroke();
        g.strokeStyle = 'rgba(255,215,160,.5)'; g.beginPath(); g.moveTo(-l * .5, open * .3); g.quadraticCurveTo(0, open * .7, l * .5, open * .3); g.stroke();
        break;
      }
      case 'blunt': {   // a bruise that changes colour as it ages, with split skin
        const k = clamp(age / 20, 0, 1), r = 5 * s;
        const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, mixA('#5a1450', '#3c285a', k, .72)); q.addColorStop(.6, mixA('#781e3c', '#465a3c', k, .42)); q.addColorStop(1, 'rgba(120,110,40,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(0, 0, r, r * .8, w.ang, 0, TAU); g.fill();
        if (s > 1) { g.rotate(w.ang); g.strokeStyle = '#7a0a14'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-s * 2, 0); g.lineTo(-s * .5, -.6); g.lineTo(s, .4); g.lineTo(s * 2.2, -.3); g.stroke(); g.rotate(-w.ang); trickle(g, w, .7, 1, wx, wy, age); }
        break;
      }
      case 'blast': {   // charred skin, raw centre, embedded shrapnel
        bruise(7 * s * .8, 'rgba(20,10,8,.75)'); g.fillStyle = mix('#a81e2e', '#4a0a10', old2); jag(g, 2.2 * s * .8, R, 9, .7); g.fill();
        g.fillStyle = '#2a2622'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((R() - .5) * 8 * s * .7, (R() - .5) * 7 * s * .7, .5 + R() * .6, 0, TAU); g.fill(); }
        trickle(g, w, 1.1, 1.5, wx, wy, age); break;
      }
      case 'splat': {   // blood thrown onto the body: a little textured splat with a trickle
        g.rotate(ba + w.ang * .4); const sc = (2.6 + s * 2) / 34; g.globalAlpha = .95; g.save(); g.scale(sc, sc * .6); g.drawImage(age > 20 ? BTEX.dry[((w.sd % 6) + 6) % 6] : BTEX.fresh[((w.sd % 6) + 6) % 6], -96, -96); g.restore(); g.globalAlpha = 1; g.rotate(-(ba + w.ang * .4));
        trickle(g, w, 1.4, 1.2, wx, wy, age); break;
      }
    }
    g.restore();
  }
  g.restore();
};

// ---------- eyeballs on optic nerves, and gore chunks ----------
const EYES = [], GCH = [];
const IRIS = ['#5a3a1e', '#3a6a9a', '#4a7a3a', '#6a4a2a', '#2a2a2a', '#7a8a9a'];
function eyesRaw(x, y, kx, ky, n, o = {}) {
  if (SET.gore !== 'extreme') return;
  const k = Math.hypot(kx, ky) || 1, sp = clamp(k * .5, 140, 520);
  for (let i = 0; i < n; i++) {
    if (EYES.length > 24) EYES.shift();
    const side = n > 1 ? (i ? 1 : -1) : (Math.random() < .5 ? -1 : 1), ex = x + side * 4, ey = y - 1;
    const e = { x: ex, y: ey, vx: (o.vx ?? kx / k * sp) + side * rand(40, 140) + rand(-60, 60), vy: (o.vy ?? ky / k * sp) - rand(160, 360), rot: rand(0, TAU), vr: rand(-14, 14), r: o.r || 3.7, iris: pick(IRIS), t: 0, life: 18,
      anchor: o.anchor || null, afn: o.afn || null, find: o.find !== false && !o.anchor && !o.afn, len: o.len || rand(14, 26), seed: Math.floor(Math.random() * 1e6), gnd: false };
    const ax = o.anchor ? o.anchor.x : x, ay = o.anchor ? o.anchor.y : y; e.nerve = Array.from({ length: 6 }, (_, j) => ({ x: lerp(ax, ex, j / 5), y: lerp(ay, ey, j / 5), px: lerp(ax, ex, j / 5), py: lerp(ay, ey, j / 5) }));
    EYES.push(e);
  }
}
function goreRaw(x, y, kx, ky, kind, n, spd = 1) {
  if (SET.gore !== 'extreme') return;
  const k = Math.hypot(kx, ky) || 1;
  for (let i = 0; i < n; i++) {
    if (GCH.length > 160) GCH.shift();
    const a = Math.atan2(ky / k - .6, kx / k) + rand(-1.1, 1.1), s = rand(180, 560) * spd;
    GCH.push({ x: x + rand(-4, 4), y: y + rand(-4, 4), vx: Math.cos(a) * s + kx * .15, vy: Math.sin(a) * s - rand(60, 200), rot: rand(0, TAU), vr: rand(-16, 16), kind, v: Math.floor(Math.random() * 4), sz: CH_SZ[kind] * rand(.7, 1.15), t: 0, life: 22, gnd: false, splat: false, flip: Math.random() < .5 ? -1 : 1 });
  }
}
function popEyes(x, y, kx, ky, n) { eyesRaw(x, y, kx, ky, n); }
function popGore(x, y, kx, ky, kind, n) { goreRaw(x, y, kx, ky, kind, n); }
function goreLand(q, s) { q.y = s.y - 1; if (!q.splat && Math.abs(q.vy) > 200) { q.splat = true; localOnly(() => addDecal(q.x, s.y, rand(2.5, 5), BLOOD, .9, 0, .4)); } q.vy *= -.25; q.vx *= .55; q.vr *= .5; if (Math.abs(q.vy) < 50) { q.vy = 0; q.gnd = true; } }
function chunkTick(dt) {
  if (dt <= 0 || !G.map) return; const gr2 = 1500 * (G.map.grav || 1);
  for (let i = EYES.length - 1; i >= 0; i--) {
    const e = EYES[i]; e.t += dt; if (e.t > e.life) { EYES.splice(i, 1); continue; }
    if (e.find && !e.anchor && e.t < .4) { let best = null, bd = 60; for (const r of G.rags) { if (!r.pts || r.noHead) continue; const q = r.pts[0], d = Math.hypot(q.x - e.x, q.y - e.y); if (d < bd) { bd = d; best = r; } } if (best) { const q = best.pts[0]; e.anchor = q; e.rag = best; e.find = false; e.vx = (q.x - (q.px ?? q.x)) / STEP + rand(-90, 90); e.vy = (q.y - (q.py ?? q.y)) / STEP + rand(-60, 60); } }
    if (e.rag && !G.rags.includes(e.rag)) { e.anchor = null; e.rag = null; }
    let A = e.anchor; if (e.afn) { const r = e.afn(); if (r) A = r; else e.afn = null; }
    e.vy += gr2 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.rot += e.vr * dt;
    const s = solidAt(e.x, e.y + e.r, true); if (s && e.vy >= 0) { goreLand(e, { y: s.y - e.r + 1 }); if (e.gnd) { e.vx *= Math.max(0, 1 - 5 * dt); e.vr = e.vx / e.r; } }
    if (A) {   // the nerve holds the eye: it swings and dangles, and tears if yanked too hard
      const dx = e.x - A.x, dy = e.y - A.y, d = Math.hypot(dx, dy) || 1;
      if (d > e.len * 3.4) { e.anchor = null; e.afn = null; e.rag = null; for (let j = 0; j < 6; j++) bloodDrop(e.x, e.y, rand(-80, 80), rand(-120, 20), rand(1.2, 2.4)); }
      else if (d > e.len) { const ux = dx / d, uy = dy / d, ex = d - e.len; e.x -= ux * ex; e.y -= uy * ex; const vn = e.vx * ux + e.vy * uy; if (vn > 0) { e.vx -= ux * vn * 1.1; e.vy -= uy * vn * 1.1; } e.vx *= .995; }
    }
    // nerve: a short verlet chain from the socket to the back of the eye (or trailing loose)
    const N = e.nerve, seg = (A ? e.len : 10) / 5;
    for (let j = A ? 1 : 0; j < 5; j++) { const q = N[j], vx = (q.x - q.px) * .96, vy = (q.y - q.py) * .96; q.px = q.x; q.py = q.y; q.x += vx; q.y += vy + 600 * dt * dt; }
    const back = { x: e.x - Math.cos(e.rot) * e.r * .9, y: e.y - Math.sin(e.rot) * e.r * .9 };
    N[5].x = back.x; N[5].y = back.y; if (A) { N[0].x = A.x; N[0].y = A.y; }
    for (let it = 0; it < 4; it++) for (let j = 0; j < 5; j++) { const a = N[j], b = N[j + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, k = (d - seg) / d * .5; const fa = (j === 0 && A) ? 0 : 1, fb = j + 1 === 5 ? 0 : 1, tot = fa + fb || 1; a.x += dx * k * 2 * fa / tot; a.y += dy * k * 2 * fa / tot; b.x -= dx * k * 2 * fb / tot; b.y -= dy * k * 2 * fb / tot; }
    for (let j = A ? 1 : 0; j < 5; j++) { const s2 = solidAt(N[j].x, N[j].y, true); if (s2) N[j].y = Math.min(N[j].y, s2.y - .5); }
    if (e.t < 5 && Math.random() < dt * 6) bloodDrop(N[2].x, N[2].y, rand(-20, 20), rand(0, 40), rand(1, 1.8));
  }
  for (let i = GCH.length - 1; i >= 0; i--) {
    const q = GCH[i]; q.t += dt; if (q.t > q.life) { GCH.splice(i, 1); continue; }
    if (!q.gnd) { q.vy += gr2 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; if (q.t < 3 && (q.kind === 'brain' || q.kind === 'flesh') && Math.random() < dt * 14) bloodDrop(q.x, q.y, q.vx * .2, q.vy * .2, rand(1, 2)); }
    const s = solidAt(q.x, q.y + 2, true); if (s && q.vy >= 0 && !q.gnd) goreLand(q, s);
    if (q.y > G.map.killY + 200) GCH.splice(i, 1);
  }
}
function drawEye(g, e) {
  const N = e.nerve, fade = Math.min(1, (e.life - e.t) / 2); g.globalAlpha = fade;
  // optic nerve: dark outline, pink-red body, wet highlight
  const path = () => { g.beginPath(); g.moveTo(N[0].x, N[0].y); for (let j = 1; j < 5; j++) { const mx = (N[j].x + N[j + 1].x) / 2, my = (N[j].y + N[j + 1].y) / 2; g.quadraticCurveTo(N[j].x, N[j].y, mx, my); } g.lineTo(N[5].x, N[5].y); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  path(); g.strokeStyle = '#2e0408'; g.lineWidth = 2.6; g.stroke(); path(); g.strokeStyle = '#b4404e'; g.lineWidth = 1.6; g.stroke(); path(); g.strokeStyle = 'rgba(255,190,190,.45)'; g.lineWidth = .5; g.stroke();
  g.fillStyle = '#7a0a14'; g.beginPath(); g.arc(N[0].x, N[0].y, 1.6, 0, TAU); g.fill();
  const x = e.x, y = e.y, r = e.r, R = mulberry(e.seed);
  // the eyeball
  const q = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); q.addColorStop(0, '#ffffff'); q.addColorStop(.55, '#f3e9e2'); q.addColorStop(1, '#c49c94');
  g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  // blood where the nerve tore away
  const bx = x - Math.cos(e.rot) * r * .7, by = y - Math.sin(e.rot) * r * .7; g.fillStyle = 'rgba(150,10,24,.75)'; g.beginPath(); g.arc(bx, by, r * .55, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
  g.strokeStyle = 'rgba(190,20,30,.75)'; g.lineWidth = .3; for (let i = 0; i < 6; i++) { const a = R() * TAU; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.quadraticCurveTo(x + Math.cos(a + .3) * r * .7, y + Math.sin(a + .3) * r * .7, x + Math.cos(a - .1) * r * .45, y + Math.sin(a - .1) * r * .45); g.stroke(); }
  // iris and pupil, foreshortened as the eye rolls
  const lx = Math.cos(e.rot), ly = Math.sin(e.rot), ix = x + lx * r * .42, iy = y + ly * r * .42, ir = r * .5, sq = .7;
  g.translate(ix, iy); g.rotate(e.rot); const iq = g.createRadialGradient(0, 0, ir * .2, 0, 0, ir); iq.addColorStop(0, mix(e.iris, '#ffffff', .25)); iq.addColorStop(.7, e.iris); iq.addColorStop(1, mix(e.iris, '#000000', .6));
  g.fillStyle = iq; g.beginPath(); g.ellipse(0, 0, ir * sq, ir, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = .35; g.stroke();
  g.fillStyle = '#050505'; g.beginPath(); g.ellipse(0, 0, ir * .45 * sq, ir * .45, 0, 0, TAU); g.fill();
  g.restore();
  g.strokeStyle = 'rgba(50,0,8,.65)'; g.lineWidth = .5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(x - r * .38, y - r * .42, r * .16, 0, TAU); g.fill();
  g.globalAlpha = 1;
}
function drawGore(g) {
  if (SET.gore !== 'extreme') return;
  for (const q of GCH) {
    const T = CHTEX[q.kind][q.v], sc = q.sz / Math.max(T.width, T.height) * 2, fade = Math.min(1, (q.life - q.t) / 2);
    g.save(); g.globalAlpha = fade; g.translate(q.x, q.y - q.sz * .3); g.rotate(q.gnd ? Math.round(q.rot / Math.PI) * Math.PI + (q.kind === 'skull' ? 0 : q.rot * .05) : q.rot); g.scale(sc * q.flip, sc);
    g.drawImage(T, -T.width / 2, -T.height / 2); g.restore();
  }
  g.globalAlpha = 1;
}
function drawEyes(g) { if (SET.gore !== 'extreme') return; for (const e of EYES) drawEye(g, e); g.globalAlpha = 1; }

// ---------- when to spray gore: kills (host decides, everyone simulates) ----------
function goreKill(p, rg, h, kx, ky, o, wname) {
  if (!p || p.titan || o.burn || NET.role === 'client') return;
  const J = p.joints, hx = J ? J[0].x : p.x, hy = J ? J[0].y : p.y - 66, cx = p.x, cy = p.y - 46, big = Math.hypot(kx, ky);
  const head = h && h.bone === 0, heavy = /hammer|bat|axe|scythe|sniper|rail|revolver|shotgun|boom|drum|flak|dmr|minigun/i.test(wname || '');
  if (o.explosion) {
    popEyes(cx, hy, kx, ky - 200, 2); popGore(cx, cy, kx, ky, 'flesh', 7); popGore(cx, cy, kx, ky, 'bone', 5); popGore(hx, hy, kx, ky, 'brain', 3); popGore(hx, hy, kx, ky, 'tooth', 3); popGore(hx, hy, kx, ky, 'skull', 2);
  } else if (head) {
    const n = heavy || big > 700 ? 2 : (Math.random() < .55 ? 1 : 2);
    popEyes(hx, hy, kx, ky, n); popGore(hx, hy, kx, ky, 'brain', heavy ? 6 : 3); popGore(hx, hy, kx, ky, 'skull', heavy ? 3 : 1); popGore(hx, hy, kx, ky, 'tooth', 2 + (heavy ? 2 : 0));
  } else if (h) {
    popGore(h.x, h.y, kx, ky, 'flesh', heavy ? 4 : 2); popGore(h.x, h.y, kx, ky, 'bone', heavy ? 2 : 1);
  }
}

// ---------- finishers: eyes, teeth, brain and bone in every cutscene (events run on every screen) ----------
function cineAdd(id, t, fn) { const M = CMOVES[id]; if (!M) return; M.ev.push([t, fn]); M.ev.sort((a, b) => a[0] - b[0]); }
const lgore = (...a) => localOnly(() => goreRaw(...a)), leyes = (...a) => localOnly(() => eyesRaw(...a));
cineAdd('spine', 2.0, c => {   // the head comes away: both eyes bulge out and dangle from the held head
  const M = CMOVES.spine, V = M.vPose(c, 2); const held = () => { const C = G.cine; if (!C || C.mv !== 'spine') return null; const t = cineW(C.mv, CINE_L.t), K = M.kPose(C, t, M.vPose(C, t)); return { x: K[6].x, y: K[6].y + 8 }; };
  leyes(V[0].x, V[0].y, c.f * -100, -100, 2, { afn: held, len: 12, vx: 0, vy: 80 }); lgore(V[1].x, V[1].y, 0, -400, 'flesh', 5); lgore(V[1].x, V[1].y, 0, -400, 'bone', 2);
});
cineAdd('jaw', 1.7, c => { const V = CMOVES.jaw.vPose(c, 1.7); lgore(V[0].x, V[0].y + 6, -c.f * 200, 100, 'tooth', 7); lgore(V[0].x, V[0].y + 6, -c.f * 200, 100, 'flesh', 3); });
cineAdd('jaw', 2.55, c => { const V = CMOVES.jaw.vPose(c, 2.55); leyes(V[0].x, V[0].y - 2, 0, -700, 2, { find: false, vx: 0, vy: -420 }); lgore(V[0].x, V[0].y - 6, 0, -900, 'brain', 8); lgore(V[0].x, V[0].y - 6, 0, -900, 'skull', 4); });
cineAdd('cleave', 1.05, c => { const V = CMOVES.cleave.base(c); for (const s of [-1, 1]) leyes(c.x + s * 4, V[0].y, s * 300, -200, 1, { find: false, vx: s * 220, vy: -260 }); lgore(c.x, V[0].y, 0, -500, 'brain', 5); lgore(c.x, V[0].y, 0, -500, 'skull', 3); });
cineAdd('halve', 1.35, c => { const V = CMOVES.halve.base(c); lgore(c.x, V[2].y - 4, 0, -500, 'flesh', 7); lgore(c.x, V[2].y - 4, 0, -500, 'bone', 3); });
cineAdd('heart', .9, c => { const V = CMOVES.heart.vPose(c, .9), h = CMOVES.heart.chest(V); lgore(h.x, h.y, c.f * 300, -100, 'bone', 3); lgore(h.x, h.y, c.f * 300, -100, 'flesh', 4); });
cineAdd('stomp', 1.47, c => { const h = CMOVES.stomp.head(c), pt = { x: h.x, y: c.y - 6 }; for (const s of [-1, 1]) leyes(h.x + s * 3, c.y - 7, s * 300, -150, 1, { anchor: pt, len: 18, vx: s * 260, vy: -220 }); lgore(h.x, c.y - 5, 0, -400, 'tooth', 6); });
cineAdd('stomp', 2.25, c => { const h = CMOVES.stomp.head(c); lgore(h.x, c.y - 5, 0, -600, 'brain', 7); lgore(h.x, c.y - 5, 0, -600, 'skull', 4); });

// LOW gore: no blood drops, mist or splats at all
const _bloodDropG = bloodDrop;
bloodDrop = function (...a) { if (SET.gore === 'low') return; return _bloodDropG(...a); };
const _drawBloodPartG = drawBloodPart;
drawBloodPart = function (q) { if (SET.gore === 'low' && (q.k === 'mist' || q.col === BLOOD || q.col === '#7a0c16' || q.col === '#9c101c' || q.col === '#7a0a12')) return true; return _drawBloodPartG(q); };
