// Map definitions. Every map is generated from a fixed seed so all peers build identical worlds.
import * as THREE from 'three';

function RNG(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- generic helpers ----------
// wall from (ax,az) to (bx,bz) with rectangular holes [{u0,u1,y0,y1}] measured along the wall
function wall(W, ax, az, bx, bz, h, t, mat, holes = [], base = 0, o = {}) {
  const L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
  const cuts = new Set([0, L]); for (const hl of holes) { cuts.add(Math.max(0, Math.min(L, hl.u0))); cuts.add(Math.max(0, Math.min(L, hl.u1))); }
  const us = [...cuts].sort((a, b) => a - b);
  for (let i = 0; i < us.length - 1; i++) {
    const u0 = us[i], u1 = us[i + 1]; if (u1 - u0 < .01) continue;
    let iv = [[base, base + h]];
    for (const hl of holes) if (hl.u0 < u1 - .001 && hl.u1 > u0 + .001) {
      const n = []; for (const [a, b] of iv) { if (hl.y1 <= a || hl.y0 >= b) n.push([a, b]); else { if (hl.y0 > a) n.push([a, hl.y0]); if (hl.y1 < b) n.push([hl.y1, b]); } } iv = n;
    }
    const um = (u0 + u1) / 2;
    for (const [a, b] of iv) if (b - a > .02) W.box(ax + dx * um, (a + b) / 2, az + dz * um, t, b - a, u1 - u0, mat, { ...o, ry });
  }
}
function windowHoles(L, floors, fh, ww, gap, sill, wh, extra = []) {
  const holes = [...extra], n = Math.floor((L - gap) / (ww + gap)), off = (L - (n * ww + (n - 1) * gap)) / 2;
  for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const u0 = off + i * (ww + gap); const y0 = f * fh + sill; holes.push({ u0, u1: u0 + ww, y0, y1: y0 + wh }); }
  return holes;
}
// rectangular building shell with window holes, doors, optional floors and roof with missing panels
function shell(W, R, cx, cz, w, d, h, o = {}) {
  const t = o.t || .4, mat = o.mat || 'brick', fh = o.fh || 4.5, floors = o.floors || Math.max(1, Math.floor(h / fh));
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  const win = (L, side) => windowHoles(L, floors, fh, o.ww || 2.4, o.wg || 2, o.sill || 1.2, o.wh || 2.1, (o.doors || []).filter(dd => dd.side === side));
  wall(W, x0, z0, x1, z0, h, t, mat, win(w, 0)); wall(W, x1, z1, x0, z1, h, t, mat, win(w, 1));
  wall(W, x0, z1, x0, z0, h, t, mat, win(d, 2)); wall(W, x1, z0, x1, z1, h, t, mat, win(d, 3));
  // interior floors with stair holes
  for (let f = 1; f < (o.solidFloors ?? floors); f++) slab(W, R, cx, f * fh, cz, w - t, d - t, .3, o.floorMat || 'concrete', o.floorHoles ?? .08, 6);
  if (o.roof !== false) slab(W, R, cx, h, cz, w, d, .35, o.roofMat || 'concrete', o.roofHoles ?? .1, 6);
}
// slab built from panels so holes can be knocked out
function slab(W, R, cx, y, cz, w, d, th, mat, holeP = 0, ps = 6) {
  const nx = Math.max(1, Math.round(w / ps)), nz = Math.max(1, Math.round(d / ps)), px = w / nx, pz = d / nz;
  for (let i = 0; i < nx; i++) {
    let run = 0; // merge consecutive solid panels in a column into one box
    for (let j = 0; j <= nz; j++) {
      const solid = j < nz && R() >= holeP;
      if (solid) run++;
      if (!solid && run) { const j0 = j - run; W.box(cx - w / 2 + (i + .5) * px, y, cz - d / 2 + (j0 + run / 2) * pz, px, th, run * pz, mat); run = 0; }
    }
  }
}
function crate(W, x, y, z, s, ry = 0) { W.box(x, y + s / 2, z, s, s, s, 'wood', { ry }); }
function barrel(W, x, y, z, col) { W.cyl(x, y + .45, z, .3, .9, 'paint', { col, seg: 12 }); }
function pallet(W, x, y, z, ry = 0, load = 0) { W.box(x, y + .07, z, 1.2, .14, 1, 'wood', { ry }); if (load) W.box(x, y + .14 + load / 2, z, 1.1, load, .95, 'paint', { ry, col: 0xd9d2c0 }); }
function container(W, x, y, z, ry, col, len = 12.2) { W.box(x, y + 1.3, z, 2.44, 2.6, len, 'container', { ry, col }); }
const CCOL = [0xb33a2a, 0x2a6cb3, 0x2f8a46, 0xd08a22, 0x7a7a7a, 0x8a2a6a, 0x1f8a8a, 0xc9c33a, 0xeaeaea, 0x5a3a2a];
function tree(W, R, x, z, s = 1) {
  const h = (6 + R() * 6) * s; W.cyl(x, h * .25, z, .22 * s, h * .5, 'wood', { col: 0x8a7060, seg: 8 });
  for (let k = 0; k < 3; k++) { const r = (2.6 - k * .7) * s * (.8 + R() * .4); W.cyl(x, h * (.38 + k * .2), z, .2, h * .42, 'grass', { r2: .15, seg: 9, col: 0x8aa070, collide: k === 0 }); W.cyl(x, h * (.35 + k * .2), z, r, h * .3, 'grass', { r2: r * .25, seg: 10, col: [0x9ab878, 0x8aac6a, 0x7a9a5e][k], collide: k < 2 }); }
}
function car(W, R, x, y, z, ry) {
  const col = [0xaa2222, 0x2255aa, 0xdddddd, 0x222222, 0x888888, 0x226633, 0xc8a040][Math.floor(R() * 7)];
  W.box(x, y + .55, z, 1.8, .7, 4.4, 'paint', { ry, col });
  const s = Math.sin(ry), c = Math.cos(ry);
  W.box(x + s * .2, y + 1.15, z + c * .2, 1.6, .55, 2.3, 'glass', { ry, collide: false });
  W.box(x + s * .2, y + 1.43, z + c * .2, 1.62, .06, 2.1, 'paint', { ry, col, collide: false });
  for (const [a, b] of [[-.85, 1.4], [.85, 1.4], [-.85, -1.4], [.85, -1.4]]) W.cyl(x + c * a + s * b, y + .33, z - s * a + c * b, .33, .25, 'paint', { rz: Math.PI / 2, ry, col: 0x151515, collide: false, seg: 10 });
}
function fence(W, x0, z0, x1, z1, h = 2.2) { // chain link: posts + top rail (mesh face is see-through so skip panels)
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 3));
  for (let i = 0; i <= n; i++) { const k = i / n; W.cyl(x0 + (x1 - x0) * k, h / 2, z0 + (z1 - z0) * k, .04, h, 'paint', { col: 0x888888, seg: 6 }); }
  W.beam(V(x0, h, z0), V(x1, h, z1), .05, 'paint', { col: 0x888888 });
  W.beam(V(x0, h * .5, z0), V(x1, h * .5, z1), .03, 'paint', { col: 0x777777, collide: false });
}
function lattice(W, base, h, w, mat = 'paint', col = 0xc9a22a, step = 3) { // square lattice mast
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [base.x + a * w / 2, base.z + b * w / 2]);
  for (const [x, z] of c) W.box(x, base.y + h / 2, z, .18, h, .18, mat, { col });
  for (let y = 0; y < h - .1; y += step) for (let i = 0; i < 4; i++) {
    const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4];
    W.beam(V(ax, base.y + y, az), V(bx, base.y + y + step, bz), .08, mat, { col, collide: false });
    W.beam(V(ax, base.y + y + step, az), V(bx, base.y + y + step, bz), .1, mat, { col });
  }
}
function truss(W, a, b, depth, mat, col, step = 2.5) { // horizontal lattice truss from a to b
  const d = new THREE.Vector3().subVectors(b, a), L = d.length(), n = Math.max(1, Math.round(L / step)); const dn = d.clone().normalize();
  const up = V(0, depth, 0);
  W.beam(a, b, .14, mat, { col }); W.beam(a.clone().add(up), b.clone().add(up), .12, mat, { col });
  for (let i = 0; i < n; i++) {
    const p = a.clone().addScaledVector(dn, L * i / n), q = a.clone().addScaledVector(dn, L * (i + 1) / n);
    W.beam(p, p.clone().add(up), .07, mat, { col, collide: false }); W.beam(p, q.clone().add(up), .06, mat, { col, collide: false });
  }
}
function rubble(W, R, x, z, r, n = 14, mat = 'concrete') {
  for (let i = 0; i < n; i++) { const a = R() * 6.28, d = R() * r, s = .3 + R() * 1.4; W.box(x + Math.cos(a) * d, s * .3, z + Math.sin(a) * d, s, s * .6, s * (.6 + R()), mat, { ry: R() * 3, rx: (R() - .5) * .6, rz: (R() - .5) * .6, col: 0xbbbbbb }); }
}
function pipeRun(W, a, b, r, col = 0x9a8a70) { const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const m = a.clone().add(b).multiplyScalar(.5); W.cyl(m.x, m.y, m.z, r, L, 'rust', { col, rx: Math.PI / 2 - Math.atan2(d.y, Math.hypot(d.x, d.z)) * 0 , ry: Math.atan2(d.x, d.z), seg: 14, ...(Math.abs(d.y) > .5 * L ? { rx: 0 } : {}) }); }
function hpipe(W, x, y, z, L, r, ry, col = 0x9a8a70) { W.cyl(x, y, z, r, L, 'rust', { col, rx: Math.PI / 2, ry, seg: 14 }); }
function gate(W, x, y, z, ry, w = 2.2, h = 1.8, col = 0xff5a1f, base = 0) { // padded race gate; y = bottom of opening; posts stand on `base`
  const s = Math.sin(ry), c = Math.cos(ry), t = .22, ph = y + h + t - base;
  for (const k of [-1, 1]) W.box(x + c * k * (w / 2 + t / 2), base + ph / 2, z - s * k * (w / 2 + t / 2), t, ph, t, 'plastic', { ry, col });
  W.box(x, y + h + t / 2, z, w + 2 * t, t, t, 'plastic', { ry, col });
  if (y - base > .3) W.box(x, y - t / 2, z, w + 2 * t, t, t, 'plastic', { ry, col });
  return { x, y, z, ry, w, h };
}
function lightPole(W, x, z, h = 10) { W.cyl(x, h / 2, z, .12, h, 'paint', { col: 0x6a6a6a, seg: 8 }); W.box(x, h, z, .5, .2, 1.2, 'paint', { col: 0x444444 }); W.box(x, h - .12, z, .4, .05, 1, 'light', { collide: false }); }
function ground(W, cx, cz, w, d, mat, y = 0, th = .1) { W.box(cx, y - th / 2 + .01, cz, w, th, d, mat, { collide: false }); }

// ---------- maps ----------
export const MAPS = [
  {
    id: 'factory', name: 'ABANDONED FACTORY', desc: 'Huge rotting steel works: broken roofs, gantries, a chimney to dive, pipe racks and a flooded yard.',
    sky: { top: 0x6f7f8f, hor: 0xb8b2a6, sun: [.35, .55, -.75], sunCol: 0xffe2b8, sunI: 2.2, fog: 0xa8a59c, fogD: 650, hemi: .9, exposure: 1.0 },
    groundMat: 'dirt', outerMat: 'grass', bounds: 520,
    build(W) {
      const R = RNG(101);
      ground(W, 0, 0, 420, 360, 'asphalt'); ground(W, -40, 140, 140, 60, 'concrete', .02);
      // MAIN HALL 140 x 64 x 18
      const hx = 0, hz = 0, hw = 140, hd = 64, hh = 18;
      shell(W, R, hx, hz, hw, hd, hh, {
        mat: 'brick', floors: 2, fh: 8, ww: 3.2, wg: 2.6, sill: 3, wh: 4.2, solidFloors: 1, roof: false,
        doors: [{ side: 0, u0: 20, u1: 28, y0: 0, y1: 7 }, { side: 0, u0: 66, u1: 74, y0: 0, y1: 7 }, { side: 1, u0: 40, u1: 48, y0: 0, y1: 7 }, { side: 2, u0: 26, u1: 38, y0: 0, y1: 9 }, { side: 3, u0: 28, u1: 36, y0: 0, y1: 8 }],
      });
      // steel columns + crane rails + roof trusses
      for (let x = -60; x <= 60; x += 12) for (const z of [-20, 20]) W.box(x, 8, z, .5, 16, .5, 'rust');
      for (const z of [-20, 20]) W.box(0, 12.2, z, 132, .6, .5, 'rust');
      W.box(14, 12.9, 0, 3, 1.2, 40, 'paint', { col: 0xd6a21e }); W.box(14, 12.9, 0, 4, .4, 4, 'paint', { col: 0x333333 }); // gantry crane
      W.box(14, 10, 0, .06, 4.6, .06, 'paint', { col: 0x222222, collide: false }); W.box(14, 7.5, 0, .8, .6, .6, 'rust');
      for (let x = -66; x <= 66; x += 12) truss(W, V(x, 16.5, -32), V(x, 16.5, 32), 2, 'rust', 0x9a7060);
      // roof panels with gaping holes (fly in from above)
      for (let x = -66; x < 66; x += 12) for (let z = -32; z < 32; z += 8) if (R() > .3) W.box(x + 6, 18.7, z + 4, 12, .2, 8, 'corrugated', { col: 0xc8c0b0, rz: (R() - .5) * .05 });
      // catwalk with railings along north wall
      W.box(0, 7, 27, 120, .15, 2, 'rust', { col: 0x8a7a6a }); for (let x = -60; x <= 60; x += 3) W.box(x, 7.55, 26.1, .05, 1.1, .05, 'paint', { col: 0xb0a040, collide: false }); W.box(0, 8.1, 26.1, 120, .06, .06, 'paint', { col: 0xb0a040 });
      // machines, presses, pallets
      for (let i = 0; i < 9; i++) { const x = -54 + i * 13, z = (R() - .5) * 20; W.block(x, 0, z, 4 + R() * 3, 2 + R() * 3, 3 + R() * 4, 'paint', { col: [0x4a6a5a, 0x6a5a3a, 0x3a4a6a][i % 3], ry: R() * .2 }); }
      for (let i = 0; i < 40; i++) pallet(W, -60 + R() * 120, 0, -28 + R() * 10, R() * 3, R() > .5 ? .8 : 0);
      for (let i = 0; i < 30; i++) barrel(W, -60 + R() * 120, 0, 10 + R() * 14, R() > .5 ? 0x2a4ab0 : 0x9a2a1a);
      // conveyor running through the hall and out the east door
      for (let x = -40; x < 110; x += 6) { W.box(x, 2, 6, 6, .3, 1.4, 'rust', { col: 0x777777 }); W.box(x, 1, 6, .2, 2, 1.2, 'rust', { collide: false }); }
      // ANNEX OFFICE BLOCK 4 storeys, flyable floors
      shell(W, R, -110, 0, 30, 40, 18, { mat: 'brick', floors: 4, fh: 4.5, floorHoles: .12, roofHoles: .2, doors: [{ side: 3, u0: 16, u1: 22, y0: 0, y1: 4 }] });
      // CHIMNEY 50m, hollow so you can dive it
      const chx = 40, chz = 70, cr = 3.2;
      for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; W.box(chx + Math.cos(a) * cr, 25, chz + Math.sin(a) * cr, .6, 50, 1.5, 'brick', { ry: -a, ts: 3 }); }
      W.block(chx, 0, chz + 6, 3, 3, 4, 'brick'); // flue opening box
      for (let y = 10; y < 50; y += 10) W.cyl(chx, y, chz, cr + .5, .4, 'rust', { open: true, collide: false, seg: 20 });
      // pipe racks + tanks
      for (let x = 75; x <= 165; x += 9) { W.box(x, 4, -48, .4, 8, .4, 'rust'); W.box(x, 4, -42, .4, 8, .4, 'rust'); W.box(x, 8, -45, .4, .4, 6.6, 'rust'); W.box(x, 5, -45, .3, .3, 6.6, 'rust'); }
      hpipe(W, 120, 8.7, -46.5, 92, .55, Math.PI / 2, 0xb09a70); hpipe(W, 120, 8.6, -44, 92, .4, Math.PI / 2, 0x9a6a50); hpipe(W, 120, 5.5, -45, 92, .35, Math.PI / 2, 0x707a80);
      for (let i = 0; i < 4; i++) { const x = 95 + i * 18; W.cyl(x, 9, -70, 7, 18, 'rust', { col: 0xc0b8a8, seg: 28 }); W.cyl(x, 18.4, -70, 7.1, .8, 'rust', { r2: 2, seg: 28 }); }
      // water tower
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) W.box(-60 + a * 3, 11, 90 + b * 3, .4, 22, .4, 'rust');
      W.cyl(-60, 25, 90, 5, 6, 'rust', { col: 0xaaa090 }); W.cyl(-60, 29, 90, 5.2, 2, 'rust', { r2: .5 });
      // yard: containers, cars, rubble, fences, flooded pit
      for (let i = 0; i < 26; i++) { const x = 70 + (i % 6) * 14, z = 40 + Math.floor(i / 6) * 9; container(W, x, 0, z, Math.PI / 2 + (R() - .5) * .15, CCOL[i % CCOL.length]); if (R() > .55) container(W, x, 2.6, z, Math.PI / 2 + (R() - .5) * .2, CCOL[(i + 3) % CCOL.length]); }
      for (let i = 0; i < 14; i++) car(W, R, -150 + R() * 100, 0, 70 + R() * 60, R() * 6.28);
      for (let i = 0; i < 10; i++) rubble(W, R, -170 + R() * 340, -150 + R() * 300, 5);
      fence(W, -200, -170, 200, -170); fence(W, -200, 170, 200, 170); fence(W, -200, -170, -200, 170); fence(W, 200, -170, 200, 170);
      // second warehouse: corrugated with sawtooth-ish roof
      shell(W, R, -20, -110, 90, 40, 12, { mat: 'corrugated', floors: 1, fh: 12, ww: 3, wg: 6, sill: 7, wh: 2, roofHoles: .25, doors: [{ side: 1, u0: 10, u1: 20, y0: 0, y1: 8 }, { side: 1, u0: 60, u1: 70, y0: 0, y1: 8 }, { side: 3, u0: 15, u1: 25, y0: 0, y1: 8 }] });
      for (let x = -60; x <= 20; x += 10) W.box(x, 6, -110, .4, 12, .4, 'rust');
      // power pylons marching off into the distance
      for (let k = 0; k < 6; k++) { lattice(W, V(-250 + k * 110, 0, 230), 34, 4, 'rust', 0x7a7a7a, 4); W.box(-250 + k * 110, 34, 230, 16, .4, .4, 'rust', { col: 0x7a7a7a }); }
      return {
        spawn: { pos: V(0, .2, -40), yaw: Math.PI }, pilot: V(-6, 1.7, -46),
        gates: [gate(W, 0, 0, -50, 0), gate(W, 24, 0, -32, Math.PI / 2 + 0), gate(W, 0, 2, 0, Math.PI / 2), gate(W, -50, 7.8, 27, Math.PI / 2, 2.4, 2), gate(W, -96, 4.6, 0, Math.PI / 2), gate(W, -60, 18, 90, 0, 3, 3), gate(W, 40, 52, 70, 0, 4.5, 3, 0x22ddff), gate(W, 110, 0, 40, Math.PI / 2), gate(W, 120, 2, -45, Math.PI / 2, 2.4, 2.6)],
      };
    },
  },
  {
    id: 'construction', name: 'CONSTRUCTION SITE', desc: 'A 14-storey concrete skeleton, a 70m tower crane, scaffolding, dirt mountains and heavy machinery.',
    sky: { top: 0x3f7fd0, hor: 0xc6dcef, sun: [-.4, .8, -.45], sunCol: 0xfff4e0, sunI: 3.0, fog: 0xbcd0e2, fogD: 900, hemi: 1.0, exposure: 1.05 },
    groundMat: 'dirt', outerMat: 'grass', bounds: 520,
    build(W) {
      const R = RNG(202);
      ground(W, 0, 0, 380, 380, 'dirt', .0); ground(W, 0, -150, 380, 14, 'gravel', .02); ground(W, -120, 0, 14, 300, 'gravel', .02);
      // TOWER skeleton 42 x 30, 14 floors of 3.6m
      const bx = 0, bz = 0, nx = 8, nz = 6, sp = 6, fh = 3.6, F = 14;
      for (let f = 0; f < F; f++) {
        const y = f * fh, top = f >= 10;
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (!(top && R() < .35)) W.box(bx - (nx - 1) * sp / 2 + i * sp, y + fh / 2, bz - (nz - 1) * sp / 2 + j * sp, .5, fh, .5, 'concrete');
        if (f > 0 && f < 12) slab(W, R, bx, y, bz, (nx - 1) * sp + 2, (nz - 1) * sp + 2, .3, 'concrete', f > 8 ? .35 : .1, 6);
        if (f >= 11) for (let i = 0; i < nx; i++) W.box(bx - (nx - 1) * sp / 2 + i * sp, y + fh - .3, bz, .4, .5, (nz - 1) * sp, 'concrete');
      }
      // core (elevator/stairs) with door holes
      wall(W, -3, -3, 3, -3, F * fh, .3, 'concreteDark', windowHoles(6, F, fh, 1.4, 4, 0, 2.3));
      wall(W, 3, 3, -3, 3, F * fh, .3, 'concreteDark'); wall(W, -3, 3, -3, -3, F * fh, .3, 'concreteDark'); wall(W, 3, -3, 3, 3, F * fh, .3, 'concreteDark');
      // rebar sticking up from top
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) W.box(bx - (nx - 1) * sp / 2 + i * sp, F * fh + .6, bz - (nz - 1) * sp / 2 + j * sp, .05, 1.2, .05, 'rust', { collide: false });
      // scaffolding on south face
      for (let x = -22; x <= 22; x += 2.5) W.box(x, 15, -19.5, .06, 30, .06, 'paint', { col: 0xaaaaaa });
      for (let y = 2; y <= 30; y += 2) { W.box(0, y, -19.5, 45, .06, .06, 'paint', { col: 0xaaaaaa, collide: false }); W.box(0, y, -18.8, 45, .05, 1.2, 'wood', { collide: y % 4 === 0 }); }
      // second building: finished low-rise with facade
      shell(W, R, 85, 60, 40, 30, 16, { mat: 'facade', floors: 4, fh: 4, ww: 3, wg: 1.5, sill: 1, wh: 2.4, floorHoles: .05, doors: [{ side: 0, u0: 17, u1: 23, y0: 0, y1: 3.5 }] });
      // TOWER CRANE: 72m mast, 55m jib
      const cx = -40, cz = 30, mh = 72;
      lattice(W, V(cx, 0, cz), mh, 2, 'paint', 0xe0b020, 3);
      W.block(cx, 0, cz, 6, 1.2, 6, 'concrete');
      W.box(cx, mh + 1.5, cz, 3, 3, 3, 'paint', { col: 0xe0b020 }); W.box(cx + 1.8, mh + 1.5, cz - .5, 1.6, 2.2, 2, 'glass');
      truss(W, V(cx, mh + 3, cz), V(cx + 55, mh + 3, cz), 2, 'paint', 0xe0b020, 3); truss(W, V(cx, mh + 3, cz), V(cx - 20, mh + 3, cz), 1.5, 'paint', 0xe0b020, 3);
      W.box(cx - 17, mh + 2, cz, 4, 3, 2.4, 'concrete'); W.box(cx, mh + 9, cz, .5, 10, .5, 'paint', { col: 0xe0b020 });
      W.beam(V(cx, mh + 14, cz), V(cx + 40, mh + 5, cz), .05, 'paint', { col: 0x333333, collide: false }); W.beam(V(cx, mh + 14, cz), V(cx - 18, mh + 4.5, cz), .05, 'paint', { col: 0x333333, collide: false });
      W.box(cx + 32, mh + 2.5, cz, 1.2, .8, 2, 'paint', { col: 0x555555 }); W.box(cx + 32, mh - 13, cz, .03, 30, .03, 'paint', { col: 0x222222, collide: false });
      W.box(cx + 32, mh - 28.5, cz, 1, .6, 1, 'paint', { col: 0xe0b020 }); for (let k = 0; k < 5; k++) W.box(cx + 32, mh - 30 - k * .32, cz, 6, .3, .3, 'rust'); // load of steel beams
      // dirt mountains
      for (let i = 0; i < 9; i++) { const x = 60 + R() * 120, z = -110 + R() * 80, r = 8 + R() * 10; W.cyl(x, r * .35, z, r, r * .7, 'dirt', { r2: r * .15, seg: 16 }); }
      // excavator + dump trucks
      const ex = (x, z, ry) => { W.block(x, 0, z, 3, 1, 4.6, 'paint', { col: 0x222222, ry }); W.block(x, 1, z, 3, 1.6, 3, 'paint', { col: 0xe0a010, ry }); W.block(x, 2.6, z, 1.2, 1.4, 1.4, 'glass', { ry }); W.beam(V(x, 2.5, z), V(x + 4 * Math.sin(ry), 5.5, z + 4 * Math.cos(ry)), .5, 'paint', { col: 0xe0a010 }); W.beam(V(x + 4 * Math.sin(ry), 5.5, z + 4 * Math.cos(ry)), V(x + 6.5 * Math.sin(ry), 1.2, z + 6.5 * Math.cos(ry)), .4, 'paint', { col: 0xe0a010 }); };
      ex(70, -40, .8); ex(120, -70, 2.4);
      const truck = (x, z, ry) => { W.block(x, .5, z, 2.5, 2.4, 6, 'paint', { col: 0xd09020, ry }); W.block(x + Math.sin(ry) * 3.8, .5, z + Math.cos(ry) * 3.8, 2.5, 2.8, 2, 'paint', { col: 0xcc3322, ry }); };
      truck(30, -60, 1.6); truck(-80, -140, 0); truck(150, 20, 3);
      // site cabins stacked
      for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) W.block(-100 + i * 6.5, k * 2.7, -100, 6, 2.6, 2.6, 'container', { col: 0x2a5aa0 - k * 0x101000 });
      // pipe stacks, rebar bundles, pallets of blocks
      for (let i = 0; i < 4; i++) for (let k = 0; k < 4 - i; k++) hpipe(W, 40 + k * 1.6 + i * .8, .8 + i * 1.4, 80, 8, .75, 0, 0x8a8a8a);
      for (let i = 0; i < 30; i++) pallet(W, -80 + R() * 70, 0, 50 + R() * 50, R() * 3, .7);
      for (let i = 0; i < 6; i++) W.block(-60 + i * 4, 0, 120, 1.2, 2.3, 1.2, 'plastic', { col: 0x2a7ad0 }); // portable toilets
      // fencing perimeter with banners
      fence(W, -180, -180, 180, -180); fence(W, -180, 180, 180, 180); fence(W, -180, -180, -180, 180); fence(W, 180, -180, 180, 180);
      // concrete pipes big enough to fly through
      for (let i = 0; i < 3; i++) { const x = -40 + i * 9, z = -60; for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; W.box(x + Math.cos(a) * 1.25, 1.4 + Math.sin(a) * 1.25, z, .8, .22, 3, 'concrete', { rz: a + Math.PI / 2 }); } }
      for (let k = 0; k < 8; k++) lightPole(W, -150 + k * 40, -160, 12);
      return {
        spawn: { pos: V(-100, .2, -150), yaw: -Math.PI / 2 }, pilot: V(-106, 1.7, -156),
        gates: [gate(W, -60, 0, -150, Math.PI / 2), gate(W, -31, 0, -60, Math.PI / 2, 2, 2.2, 0x22ddff), gate(W, 0, 5.3, -18.8, 0, 2.2, 1.8), gate(W, 0, 21.9, 0, Math.PI / 2, 2.4, 1.8), gate(W, -8, 50.6, 0, Math.PI / 2, 3, 2.4), gate(W, -8, 70, 30, Math.PI / 2, 4, 3), gate(W, 85, 4.6, 60, Math.PI / 2, 2.4, 2), gate(W, 120, 0, -40, 0, 3, 2.6), gate(W, 60, 0, -120, Math.PI / 2)],
      };
    },
  },
  {
    id: 'garage', name: 'PARKING GARAGE', desc: 'Six-level concrete car park with spiral ramps, a rooftop deck and a whole city block of towers around it.',
    sky: { top: 0x2a3a6a, hor: 0xf0a070, sun: [.85, .18, .2], sunCol: 0xffb070, sunI: 2.4, fog: 0xc8988a, fogD: 700, hemi: .65, exposure: 1.1 },
    groundMat: 'asphalt', outerMat: 'asphalt', bounds: 520,
    build(W) {
      const R = RNG(303);
      ground(W, 0, 0, 600, 600, 'asphalt');
      // GARAGE 96 x 48, 6 levels of 3.2m
      const gw = 96, gd = 48, lh = 3.2, L = 6;
      for (let l = 0; l <= L; l++) {
        const y = l * lh;
        if (l > 0) { // slab with ramp opening at east end
          W.box(-8, y, 0, gw - 16, .3, gd, 'lines'); W.box(gw / 2 - 8, y, l % 2 ? -12 : 12, 16, .3, gd / 2, 'lines');
          // perimeter parapets (open sides between)
          for (const z of [-gd / 2, gd / 2]) W.box(0, y + .55, z, gw, 1.1, .25, 'concrete');
          for (const x of [-gw / 2, gw / 2]) W.box(x, y + .55, 0, .25, 1.1, gd, 'concrete');
        }
        if (l < L) {
          for (let x = -gw / 2; x <= gw / 2; x += 8) for (let z = -gd / 2; z <= gd / 2; z += 12) W.box(x, y + lh / 2, z, .6, lh, .6, 'concrete');
          // ramp between this level and the next
          const z = l % 2 ? 12 : -12; W.box(gw / 2 - 8, y + lh / 2, z, 16, .3, gd / 2 - 2, 'concrete', { rx: 0, rz: (l % 2 ? 1 : -1) * Math.atan2(lh, 16) });
          for (let i = 0; i < 14; i++) if (R() > .35) car(W, R, -gw / 2 + 6 + i * 6, y + (l ? .15 : 0), (R() > .5 ? 1 : -1) * (gd / 2 - 4), 0);
          for (let i = 0; i < 6; i++) if (R() > .5) car(W, R, -30 + i * 8, y + (l ? .15 : 0), (R() > .5 ? 1 : -1) * 3.5, 0);
          for (let x = -40; x <= 30; x += 12) W.box(x, y + lh - .25, 0, 1.2, .06, .2, 'light', { collide: false });
        }
      }
      for (let k = 0; k < 4; k++) lightPole(W, -40 + k * 26, gd / 2 - 1, L * lh + 6);
      // stair towers
      for (const x of [-gw / 2 - 3, gw / 2 + 3]) W.block(x, 0, -gd / 2 + 4, 5, L * lh + 3, 6, 'brick');
      // city blocks around: grid of streets 20m wide, blocks of towers
      const blocks = [];
      for (let bx = -3; bx <= 3; bx++) for (let bz = -3; bz <= 3; bz++) { if (Math.abs(bx) <= 1 && Math.abs(bz) <= 1) continue; blocks.push([bx * 80, bz * 80]); }
      for (const [x, z] of blocks) {
        const n = 1 + Math.floor(R() * 3);
        for (let k = 0; k < n; k++) {
          const w = 18 + R() * 22, d = 18 + R() * 22, h = 15 + R() ** 2 * 110, ox = (R() - .5) * (56 - w), oz = (R() - .5) * (56 - d);
          W.block(x + ox, 0, z + oz, w, h, d, R() > .3 ? 'facade' : 'brick', { col: [0xffffff, 0xd8d0c8, 0xc0c8d0, 0xe8dcc8][k % 4] });
          W.block(x + ox, h, z + oz, w * .3, 2.5, d * .3, 'concrete');
        }
        W.box(x, .1, z, 60, .2, 60, 'concrete', { collide: false });
        for (let i = 0; i < 4; i++) tree(W, R, x - 28 + i * 18, z + 31, .7);
      }
      // street lamps + parked cars along streets
      for (let k = -6; k <= 6; k++) { lightPole(W, k * 40, 38, 8); lightPole(W, k * 40, -38, 8); lightPole(W, 62, k * 40, 8); }
      for (let i = 0; i < 40; i++) car(W, R, -240 + R() * 480, 0, (R() > .5 ? 1 : -1) * (40 + R() * 2), Math.PI / 2);
      // billboard + water tank on a rooftop
      W.box(0, L * lh + 9, gd / 2 - 2, 20, 7, .4, 'paint', { col: 0x2244aa }); W.box(-8, L * lh + 3, gd / 2 - 2, .4, 6, .4, 'rust'); W.box(8, L * lh + 3, gd / 2 - 2, .4, 6, .4, 'rust');
      return {
        spawn: { pos: V(-40, L * lh + .5, 0), yaw: -Math.PI / 2 }, pilot: V(-44, L * lh + 1.9, 4),
        gates: [gate(W, -20, L * lh + .2, 0, Math.PI / 2), gate(W, 40, L * lh + .2, 12, 0), gate(W, 0, 3 * lh + .2, 0, Math.PI / 2, 2.2, 1.6), gate(W, -30, lh + .2, 0, Math.PI / 2, 2.2, 1.6), gate(W, -60, 2, 0, Math.PI / 2, 3, 3), gate(W, 0, 30, 60, 0, 4, 3, 0x22ddff), gate(W, 60, 0, 60, Math.PI / 2, 3, 2.6)],
      };
    },
  },
  {
    id: 'port', name: 'SHIPPING PORT', desc: 'Endless container canyons, ship-to-shore cranes, a cargo ship at berth and a lighthouse out on the breakwater.',
    sky: { top: 0x7a9ac0, hor: 0xd8dde0, sun: [.5, .42, .7], sunCol: 0xfff0d8, sunI: 2.4, fog: 0xc8d2d8, fogD: 800, hemi: .95, exposure: 1.0 },
    groundMat: 'concrete', outerMat: 'water', bounds: 560, groundY: -9, water: -1.6,
    build(W) {
      const R = RNG(404);
      W.groundY = -9;
      // quay slab (land) from z=-260..60; water beyond z>60
      W.block(0, -9, -110, 560, 9, 340, 'concrete', { col: 0xb0aca4 });
      ground(W, 0, -110, 560, 340, 'asphalt', .02);
      // CONTAINER YARD: blocks of stacks with alleys
      for (let bx = 0; bx < 6; bx++) for (let bz = 0; bz < 4; bz++) {
        const ox = -220 + bx * 75, oz = -220 + bz * 55;
        for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
          const h = Math.floor(R() * 5.5), x = ox + r * 2.6, z = oz + c * 13;
          for (let k = 0; k < h; k++) container(W, x, k * 2.6, z, 0, CCOL[Math.floor(R() * CCOL.length)]);
        }
        for (let r = 0; r < 5; r++) { const h = 1 + Math.floor(R() * 4), x = ox + 20 + r * 2.6; for (let k = 0; k < h; k++) container(W, x, k * 2.6, oz + 13, 0, CCOL[Math.floor(R() * CCOL.length)]); }
        // straddle carrier
        if (R() > .5) { const x = ox + 32, z = oz + 6; for (const [a, b] of [[-2, -4], [2, -4], [-2, 4], [2, 4]]) W.block(x + a, 0, z + b, .5, 14, .5, 'paint', { col: 0xd8c030 }); W.block(x, 14, z, 4.5, 1, 9, 'paint', { col: 0xd8c030 }); }
      }
      // SHIP-TO-SHORE CRANES along the quay edge z=60
      for (let k = 0; k < 4; k++) {
        const x = -150 + k * 70, col = 0x2a6ab0;
        for (const [a, b] of [[-8, 40], [8, 40], [-8, 60], [8, 60]]) W.block(x + a, 0, b, 1.2, 40, 1.2, 'paint', { col });
        for (const b of [40, 60]) W.box(x, 40, b, 17, 1.4, 1.4, 'paint', { col });
        truss(W, V(x - 8, 41, 20), V(x - 8, 41, 120), 2.5, 'paint', col, 4); truss(W, V(x + 8, 41, 20), V(x + 8, 41, 120), 2.5, 'paint', col, 4);
        W.box(x, 46, 36, 14, 5, 8, 'paint', { col: 0xeeeeee }); W.box(x, 52, 50, 1, 12, 1, 'paint', { col }); W.box(x, 38, 80, 3, 2, 3, 'paint', { col: 0x444444 });
        W.box(x, 30, 80, .05, 16, .05, 'paint', { col: 0x222222, collide: false }); container(W, x, 19.5, 80, Math.PI / 2, CCOL[k]);
      }
      // CARGO SHIP at berth: hull 220m
      const sz = 90, sx = -40;
      W.block(sx, -9, sz, 220, 16, 32, 'paint', { col: 0x1c2a3a, ry: Math.PI / 2 * 0 + 0, ts: 6 });
      W.box(sx + 116, -1, sz, 18, 16, 22, 'paint', { col: 0x1c2a3a, ry: Math.PI / 4 });
      W.box(sx, -6.5, sz, 221, 2, 32.2, 'paint', { col: 0x8a2a1a, collide: false });
      for (let i = 0; i < 16; i++) for (let r = 0; r < 4; r++) { const h = 1 + Math.floor(R() * 4); for (let k = 0; k < h; k++) container(W, sx - 90 + i * 12.6, 7 + k * 2.6, sz - 11 + r * 7.4, Math.PI / 2, CCOL[Math.floor(R() * CCOL.length)]); }
      W.block(sx - 100, 7, sz, 12, 22, 28, 'paint', { col: 0xf0f0f0 }); W.block(sx - 100, 29, sz, 8, 4, 34, 'glass'); W.block(sx - 106, 29, sz, 4, 12, 4, 'paint', { col: 0xc03020 });
      // WAREHOUSES
      for (let k = 0; k < 3; k++) shell(W, R, -200 + k * 120, -120 + 0, 90, 35, 14, { mat: 'corrugated', floors: 1, fh: 14, ww: 4, wg: 8, sill: 10, wh: 2, roofHoles: .06, doors: [{ side: 0, u0: 12, u1: 22, y0: 0, y1: 9 }, { side: 0, u0: 60, u1: 70, y0: 0, y1: 9 }, { side: 1, u0: 40, u1: 50, y0: 0, y1: 9 }] });
      // breakwater + lighthouse
      for (let i = 0; i < 30; i++) W.box(180 + i * 6 * .3, -4, 80 + i * 6, 10, 9, 7, 'concrete', { ry: .3, col: 0x9a9690 });
      W.cyl(234, 8, 260, 3, 22, 'paint', { col: 0xf0f0f0, r2: 2.4 }); W.cyl(234, 20, 260, 2.5, 3, 'glass', { collide: false }); W.cyl(234, 22.2, 260, 2.8, 1.4, 'paint', { col: 0xc02020, r2: .3 });
      for (let k = 0; k < 6; k++) W.cyl(234, 2 + k * 4, 260, 3.1 - k * .1, .9, 'paint', { col: 0xc02020, collide: false });
      // floodlight towers
      for (let k = 0; k < 8; k++) lightPole(W, -240 + k * 65, -10, 30);
      for (let x = -260; x <= 260; x += 20) W.cyl(x, .4, 59, .4, .8, 'paint', { col: 0x222222, seg: 8 }); // bollards
      return {
        spawn: { pos: V(-200, .2, 20), yaw: -Math.PI / 2 }, pilot: V(-206, 1.7, 26), water: -1.6,
        gates: [gate(W, -160, 0, 20, Math.PI / 2), gate(W, -150, 30, 60, Math.PI / 2, 4, 4, 0x22ddff), gate(W, -60, 8, 90, Math.PI / 2, 3, 2.5), gate(W, 60, 0, 40, 0, 3, 3), gate(W, 47.5, 4, -120, 0, 3, 3), gate(W, -140, 4, -170, 0, 2.6, 2.4), gate(W, -200, 0, -40, Math.PI / 2)],
      };
    },
  },
  {
    id: 'race', name: 'RACE PARK', desc: 'Open grass field with a full gate course, dive tower, hurdles, trees and an old shed to slalom through.',
    sky: { top: 0x3a7ae0, hor: 0xcfe6f7, sun: [.3, .85, .4], sunCol: 0xffffff, sunI: 3.1, fog: 0xc8dcea, fogD: 1000, hemi: 1.05, exposure: 1.0 },
    groundMat: 'grass', outerMat: 'grass', bounds: 520,
    build(W) {
      const R = RNG(505);
      ground(W, 0, 0, 30, 30, 'gravel', .02);
      for (let i = 0; i < 160; i++) { const a = R() * 6.28, d = 90 + R() * 300; tree(W, R, Math.cos(a) * d, Math.sin(a) * d, .8 + R() * .6); }
      // dive tower: scaffold 20m with gate on top
      for (const [a, b] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) W.box(40 + a, 10, 60 + b, .1, 20, .1, 'paint', { col: 0xaaaaaa });
      for (let y = 4; y <= 20; y += 4) W.box(40, y, 60, 4.2, .1, 4.2, 'wood');
      // old shed (bando) with open doors
      shell(W, R, -70, 40, 18, 10, 5, { mat: 'wood', floors: 1, fh: 5, ww: 1.6, wg: 3, sill: 1.4, wh: 1.4, roofHoles: .15, doors: [{ side: 2, u0: 3, u1: 7, y0: 0, y1: 3.5 }, { side: 3, u0: 3, u1: 7, y0: 0, y1: 3.5 }] });
      // spectator tents + flags
      for (let i = 0; i < 6; i++) { const x = -40 + i * 8; for (const [a, b] of [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]) W.box(x + a, 1.2, -30 + b, .06, 2.4, .06, 'paint', { col: 0xcccccc, collide: false }); W.box(x, 2.5, -30, 3, .2, 3, 'plastic', { col: [0xd02a2a, 0x2a6ad0, 0xf0c020][i % 3] }); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28, x = Math.cos(a) * 70, z = Math.sin(a) * 50 + 30; W.box(x, 1.6, z, .04, 3.2, .04, 'paint', { col: 0x888888, collide: false }); W.box(x + .3, 2.8, z, .6, .9, .02, 'plastic', { col: [0xff3355, 0x22ddff, 0xffcc00][i % 3], collide: false }); }
      // hay bales
      for (let i = 0; i < 20; i++) W.cyl(-20 + R() * 120, .6, 80 + R() * 40, .6, 1.2, 'dirt', { col: 0xd8c070, rz: Math.PI / 2, ry: R() * 3 });
      // hurdles / pylons
      for (let i = 0; i < 6; i++) W.box(-40 + i * 10, .9, 110, 2.2, .12, .12, 'plastic', { col: 0xff6a00 });
      // big inflatable arch
      for (let k = 0; k < 13; k++) { const a = k / 12 * Math.PI; W.box(Math.cos(a) * 8, Math.sin(a) * 8, 140, 1.6, 1.6, 1.6, 'plastic', { col: k % 2 ? 0xffffff : 0xff3355, rz: a }); }
      // a crashed old car + tyre wall
      car(W, R, 20, 0, 10, .4); for (let i = 0; i < 10; i++) for (let k = 0; k < 3; k++) W.cyl(-30 + i * 1.2, .2 + k * .4, 160, .5, .38, 'paint', { col: 0x161616, seg: 12 });
      return {
        spawn: { pos: V(0, .2, 0), yaw: Math.PI }, pilot: V(-4, 1.7, -6),
        gates: [gate(W, 0, 0, 20, 0), gate(W, 20, 0, 50, 0, 2.2, 1.8, 0x22ddff), gate(W, 40, 20.1, 60, 0, 2.6, 2), gate(W, 55, 0, 100, Math.PI / 2), gate(W, 0, 0, 140, Math.PI / 2, 10, 6, 0xffffff), gate(W, -35, .9, 110, Math.PI / 2, 2.2, 1.4), gate(W, -70, 0, 40, Math.PI / 2, 2.2, 1.6, 0x22ddff), gate(W, -40, 3, 10, 0, 2.2, 1.8), gate(W, -20, 0, -10, Math.PI / 2)],
      };
    },
  },
  {
    id: 'quarry', name: 'QUARRY MINE', desc: 'A deep open-pit quarry with terraced walls, rusting conveyors, a rock crusher and huge haul trucks.',
    sky: { top: 0x5a8ac8, hor: 0xe8d8c0, sun: [-.6, .5, .5], sunCol: 0xffe6c0, sunI: 2.8, fog: 0xd8ccb8, fogD: 900, hemi: .95, exposure: 1.0 },
    groundMat: 'gravel', outerMat: 'dirt', bounds: 520,
    build(W) {
      const R = RNG(606);
      // terraced pit: rings of benches (boxes around) stepping up outward; pit floor at y=0
      for (let t = 0; t < 6; t++) {
        const r0 = 60 + t * 22, h = (t + 1) * 9, n = 28 + t * 6;
        for (let i = 0; i < n; i++) { const a = i / n * 6.283; const r = r0 + 11; W.box(Math.cos(a) * r, h / 2, Math.sin(a) * r * .8, 22, h, (2 * Math.PI * r / n) * 1.15, 'rock', { ry: -a, col: t % 2 ? 0xe8d8c8 : 0xffffff }); }
      }
      ground(W, 0, 0, 160, 130, 'gravel', .02);
      // haul road ramp
      for (let i = 0; i < 20; i++) { const a = -1.2 + i * .12, r = 70 + i * 6; W.box(Math.cos(a) * r, i * 2.7 + 1, Math.sin(a) * r * .8, 14, 2, 14, 'gravel', { ry: -a, col: 0xa89888 }); }
      // crusher plant + conveyors climbing out of the pit
      W.block(-30, 0, -20, 14, 16, 12, 'rust', { col: 0x9a8a6a }); W.block(-30, 16, -20, 8, 6, 8, 'corrugated');
      for (const [a, b, c] of [[V(-23, 14, -20), V(60, 40, -50), 1], [V(-37, 10, -20), V(-120, 52, 10), 1], [V(0, 6, 20), V(-28, 14, -14), 1]]) {
        W.beam(a, b, 1.2, 'rust', { col: 0x7a6a5a });
        const d = new THREE.Vector3().subVectors(b, a); for (let k = 1; k < 8; k++) { const p = a.clone().addScaledVector(d, k / 8); W.box(p.x, p.y / 2, p.z, .4, p.y, .4, 'rust'); }
      }
      // haul trucks (huge) + loader
      const haul = (x, z, ry) => { W.block(x, 1.5, z, 7, 4, 10, 'paint', { col: 0xe0b020, ry }); W.block(x + Math.sin(ry) * 6, 1.5, z + Math.cos(ry) * 6, 7, 5, 3, 'paint', { col: 0xe0b020, ry }); for (const [a, b] of [[-3.2, -3], [3.2, -3], [-3.2, 4], [3.2, 4]]) W.cyl(x + Math.cos(ry) * a + Math.sin(ry) * b, 1.8, z - Math.sin(ry) * a + Math.cos(ry) * b, 1.8, 1.4, 'paint', { col: 0x151515, rz: Math.PI / 2, ry, collide: false }); };
      haul(30, 20, 1); haul(-20, 40, 2.2); haul(150, 70, 0);
      // rock piles + blast debris
      for (let i = 0; i < 14; i++) { const x = (R() - .5) * 140, z = (R() - .5) * 110, r = 4 + R() * 8; W.cyl(x, r * .35, z, r, r * .7, 'gravel', { r2: r * .2, seg: 12, col: 0xbfb2a0 }); }
      for (let i = 0; i < 8; i++) rubble(W, R, (R() - .5) * 140, (R() - .5) * 110, 6, 10, 'gravel');
      // old drill rig tower
      lattice(W, V(50, 0, -30), 26, 2.5, 'rust', 0xa05030, 3);
      // site office up top
      W.block(0, 54, -200, 30, 6, 12, 'container', { col: 0xf0f0f0 }); W.block(0, 0, -200, 40, 54, 20, 'gravel', { col: 0xc0b4a0 });
      return {
        spawn: { pos: V(10, .2, 0), yaw: Math.PI }, pilot: V(6, 1.7, -6),
        gates: [gate(W, 10, 0, 20, 0), gate(W, -30, 22.2, -20, Math.PI / 2, 3, 2.4, 0x22ddff), gate(W, 20, 26, -36, Math.PI / 2, 3, 3), gate(W, 50, 26.1, -30, 0, 2.2, 1.8), gate(W, -60, 0, 10, Math.PI / 2, 3, 3), gate(W, 30, 6, 20, Math.PI / 2, 3, 3)],
      };
    },
  },

  {
    id: 'hospital', name: 'ABANDONED HOSPITAL', desc: 'Six storeys of gutted wards and corridors to thread through, a rooftop helipad, collapsed floors and an overgrown car park.',
    sky: { top: 0x6a7480, hor: 0xb4b0a8, sun: [-.3, .45, .8], sunCol: 0xffe8cc, sunI: 1.9, fog: 0xa8a8a2, fogD: 600, hemi: .95, exposure: 1.05 },
    groundMat: 'grass', outerMat: 'grass', bounds: 520,
    build(W) {
      const R = RNG(707);
      ground(W, 0, -10, 260, 200, 'asphalt');
      const fh = 3.6, F = 6, L = 96, D = 26, x0 = -L / 2, z0 = -D / 2;
      // outer shell: plaster walls with window grid and a big entrance
      shell(W, R, 0, 0, L, D, F * fh, { mat: 'plaster', floors: F, fh, ww: 2.2, wg: 1.8, sill: 1, wh: 1.9, solidFloors: 0, roof: false, doors: [{ side: 0, u0: 44, u1: 52, y0: 0, y1: 3.2 }, { side: 2, u0: 11, u1: 15, y0: 0, y1: 3 }, { side: 3, u0: 11, u1: 15, y0: 0, y1: 3 }] });
      for (let f = 0; f < F; f++) {
        const y = f * fh;
        if (f > 0) slab(W, R, 0, y, 0, L, D, .3, 'concrete', f === 3 ? .22 : .07, 6);
        // corridor walls (z = -2.2 and +2.2) with a door into every room, partitions between rooms
        const doors = []; for (let u = 3; u < L - 3; u += 8) doors.push({ u0: u, u1: u + 1.6, y0: y, y1: y + 2.4 });
        doors.push({ u0: 0, u1: 2.4, y0: y, y1: y + 2.6 }, { u0: L - 2.4, u1: L, y0: y, y1: y + 2.6 });
        wall(W, x0, -2.2, x0 + L, -2.2, fh - .3, .2, 'plaster', doors, y);
        wall(W, x0, 2.2, x0 + L, 2.2, fh - .3, .2, 'plaster', doors.map(d => ({ ...d, u0: d.u0 + 2, u1: d.u1 + 2 })), y);
        for (let x = x0 + 8; x < x0 + L - 1; x += 8) { W.box(x, y + fh / 2 - .15, z0 + 5.4, .2, fh - .3, 10.8, 'plaster'); W.box(x, y + fh / 2 - .15, -z0 - 5.4, .2, fh - .3, 10.8, 'plaster'); }
        for (let i = 0; i < 10; i++) { const x = x0 + 4 + R() * (L - 8), z = (R() > .5 ? 1 : -1) * (5 + R() * 6); if (R() > .4) W.block(x, y + .15, z, .9, .6, 2, 'paint', { col: 0xd8d8d0, ry: R() * .5 }); else rubble(W, R, x, z, 1.5, 4); }
        for (let x = x0 + 6; x < x0 + L; x += 12) W.box(x, y + fh - .45, 0, .3, .05, 1.2, 'light', { collide: false });
      }
      // roof: helipad, plant rooms, broken skylights
      slab(W, R, 0, F * fh, 0, L, D, .35, 'concrete', .12, 6);
      W.cyl(30, F * fh + .3, 0, 9, .3, 'concrete', { col: 0x8a8a8a }); W.box(27, F * fh + .5, 0, .8, .1, 6, 'paint', { col: 0xffffff, collide: false }); W.box(33, F * fh + .5, 0, .8, .1, 6, 'paint', { col: 0xffffff, collide: false }); W.box(30, F * fh + .5, 0, 6, .1, .8, 'paint', { col: 0xffffff, collide: false });
      W.block(-30, F * fh, 4, 10, 3.5, 8, 'corrugated'); W.block(-12, F * fh, -6, 4, 6, 4, 'rust');
      // east wing (4 floors, open ends)
      shell(W, R, 66, -32, 24, 60, 4 * fh, { mat: 'plaster', floors: 4, fh, ww: 2.2, wg: 1.8, sill: 1, wh: 1.9, floorHoles: .1, roofHoles: .15, doors: [{ side: 0, u0: 8, u1: 16, y0: 0, y1: 3.2 }, { side: 1, u0: 8, u1: 16, y0: 0, y1: 3.2 }, { side: 2, u0: 22, u1: 30, y0: 0, y1: 3 }] });
      // boiler house + chimney, ambulances, overgrowth
      W.block(-70, 0, 40, 16, 7, 12, 'brick'); W.cyl(-76, 15, 40, 1.4, 30, 'brick', { col: 0xcc9a88 });
      for (let i = 0; i < 4; i++) { W.block(-20 + i * 6, 0, -40, 2.2, 2.6, 5.6, 'paint', { col: 0xf0f0ea }); W.box(-20 + i * 6, 1.6, -42.6, 2.1, .3, .05, 'paint', { col: 0xd02020, collide: false }); }
      for (let i = 0; i < 18; i++) car(W, R, -100 + (i % 9) * 6, 0, -60 - Math.floor(i / 9) * 10, 0);
      for (let i = 0; i < 60; i++) { const a = R() * 6.28, d = 110 + R() * 140; tree(W, R, Math.cos(a) * d, Math.sin(a) * d, .8 + R() * .5); }
      fence(W, -130, -110, 130, -110); fence(W, -130, 90, 130, 90);
      return {
        spawn: { pos: V(0, .2, -40), yaw: 0 + Math.PI }, pilot: V(-5, 1.7, -46),
        gates: [gate(W, 0, 0, -20, 0, 3, 2.4), gate(W, -30, .2, 0, Math.PI / 2, 1.8, 2.1), gate(W, 20, 3.8, 0, Math.PI / 2, 1.8, 2.1, 0x22ddff), gate(W, -20, 11, 0, Math.PI / 2, 1.8, 2.1), gate(W, 30, 21.9, 0, Math.PI / 2, 4, 3), gate(W, 66, 7.4, -32, 0, 2.4, 2), gate(W, -76, 31, 40, 0, 3, 3, 0x22ddff)],
      };
    },
  },
  {
    id: 'stadium', name: 'OLD STADIUM', desc: 'A 30,000-seat bowl with a cantilever steel roof, 50m floodlight masts, players tunnels and a car park.',
    sky: { top: 0x24345e, hor: 0xd88a60, sun: [-.8, .16, -.3], sunCol: 0xffa060, sunI: 2.1, fog: 0xb0887a, fogD: 800, hemi: .7, exposure: 1.15 },
    groundMat: 'asphalt', outerMat: 'grass', bounds: 520,
    build(W) {
      const R = RNG(808);
      ground(W, 0, 0, 340, 300, 'asphalt'); ground(W, 0, 0, 120, 80, 'grass', .03);
      // pitch markings + goals
      const ln = (x, z, w, d) => W.box(x, .06, z, w, .02, d, 'paint', { col: 0xffffff, collide: false });
      ln(0, -34, 105, .15); ln(0, 34, 105, .15); ln(-52.5, 0, .15, 68); ln(52.5, 0, .15, 68); ln(0, 0, .15, 68);
      for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; W.box(Math.cos(a) * 9.15, .06, Math.sin(a) * 9.15, .15, .02, 2.5, 'paint', { col: 0xffffff, collide: false, ry: -a }); }
      for (const s of [-1, 1]) { W.box(s * 52.5, 1.22, -3.66, .12, 2.44, .12, 'paint', { col: 0xffffff }); W.box(s * 52.5, 1.22, 3.66, .12, 2.44, .12, 'paint', { col: 0xffffff }); W.box(s * 52.5, 2.44, 0, .12, .12, 7.44, 'paint', { col: 0xffffff }); }
      // stands: 22 tiers on each side
      const tiers = 22, td = .85, th = .5;
      for (let t = 0; t < tiers; t++) {
        const y = 1 + t * th, o = 4 + t * td;
        W.block(0, 0, -(34 + o), 120 + o * 2, y, td, 'concrete', { col: 0xb0aea8 }); W.block(0, 0, 34 + o, 120 + o * 2, y, td, 'concrete', { col: 0xb0aea8 });
        W.block(-(52.5 + 7 + o), 0, 0, td, y, 70 + o * 2, 'concrete', { col: 0xb0aea8 }); W.block(52.5 + 7 + o, 0, 0, td, y, 70 + o * 2, 'concrete', { col: 0xb0aea8 });
        if (t % 2 === 0) { const sc = [0xc02828, 0x2850c0][t / 2 % 2]; W.box(0, y + .2, -(34 + o) + .1, 120 + o * 2, .4, .35, 'paint', { col: sc, collide: false }); W.box(0, y + .2, 34 + o - .1, 120 + o * 2, .4, .35, 'paint', { col: sc, collide: false }); }
      }
      // back walls + players tunnel gap
      const top = 1 + tiers * th, back = 4 + tiers * td;
      for (const s of [-1, 1]) { wall(W, -80, s * (34 + back), 80, s * (34 + back), top + 4, .5, 'concrete', [{ u0: 74, u1: 86, y0: 0, y1: 4 }]); wall(W, s * (59.5 + back), -55, s * (59.5 + back), 55, top + 4, .5, 'concrete', [{ u0: 50, u1: 60, y0: 0, y1: 4 }]); }
      // cantilever roofs over the long stands
      for (const s of [-1, 1]) {
        for (let x = -72; x <= 72; x += 12) { W.box(x, (top + 14) / 2, s * (34 + back + .5), .6, top + 14, .6, 'paint', { col: 0xd8d8d8 }); truss(W, V(x, top + 12, s * (34 + back)), V(x, top + 12, s * 36), 2, 'paint', 0xd8d8d8, 2.5); }
        for (let x = -72; x < 72; x += 12) if (R() > .15) W.box(x + 6, top + 14.2, s * (34 + back / 2 + 1), 12, .15, back - 2, 'corrugated', { col: 0xe8e8e8 });
      }
      // floodlight masts at the corners
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = a * 82, z = b * 68; lattice(W, V(x, 0, z), 48, 2.4, 'paint', 0x9a9a9a, 4); W.box(x - a * 1.5, 50, z - b * 1.5, 7, 4, .6, 'paint', { col: 0x333333, ry: Math.atan2(a, b) }); W.box(x - a * 1.9, 50, z - b * 1.9, 6.4, 3.4, .1, 'light', { collide: false, ry: Math.atan2(a, b) }); }
      // scoreboard + car park
      W.box(-95 - 2, 14, 0, 1, 8, 16, 'paint', { col: 0x151515 }); W.box(-95 - 1.4, 14, 0, .1, 7, 15, 'light', { collide: false });
      for (let i = 0; i < 50; i++) car(W, R, -150 + (i % 25) * 12, 0, (i < 25 ? -1 : 1) * 125, 0);
      for (let k = 0; k < 10; k++) lightPole(W, -140 + k * 31, -138, 10);
      return {
        spawn: { pos: V(0, .2, 0), yaw: Math.PI / 2 }, pilot: V(0, 1.7, -30),
        gates: [gate(W, -30, 0, 0, Math.PI / 2, 3, 2.6), gate(W, -52.5, .1, 0, Math.PI / 2, 7.2, 2.3, 0xffffff), gate(W, -40, 6, -50, 0, 3, 3, 0x22ddff), gate(W, 30, 13, -60, 0, 3, 3), gate(W, 82, 30, 68, Math.PI / 4, 3, 3), gate(W, 52.5, .1, 0, Math.PI / 2, 7.2, 2.3, 0xffffff), gate(W, 30, 0, 20, Math.PI / 2, 3, 2.6)],
      };
    },
  },
  {
    id: 'bridge', name: 'RIVER BRIDGE', desc: 'A 440m suspension bridge with 90m towers over a wide river, plus an old steel rail bridge to thread under.',
    sky: { top: 0x5f8fcf, hor: 0xdfe6ea, sun: [.6, .35, -.6], sunCol: 0xfff0dc, sunI: 2.6, fog: 0xc8d4dc, fogD: 1000, hemi: 1.0, exposure: 1.0 },
    groundMat: 'grass', outerMat: 'water', bounds: 600, groundY: -14, water: -2,
    build(W) {
      const R = RNG(909);
      W.groundY = -14;
      // two river banks (land along x, river runs along x between z=-150 and z=150)
      for (const s of [-1, 1]) { W.block(0, -14, s * 450, 1400, 14, 600, 'grass', { col: 0xffffff }); W.box(0, -1, s * 152, 1400, 3, 6, 'concrete', { ry: 0, col: 0xa8a49c }); }
      ground(W, 0, -400, 1400, 20, 'asphalt', .02); ground(W, 0, 400, 1400, 20, 'asphalt', .02);
      // suspension bridge along z at x=0, deck y=24
      const dy = 24, hw = 11;
      W.box(0, dy, 0, hw * 2, 1, 480, 'asphalt'); W.box(-hw, dy + .8, 0, .4, 1, 480, 'concrete'); W.box(hw, dy + .8, 0, .4, 1, 480, 'concrete');
      for (let z = -236; z <= 236; z += 8) { W.box(0, dy - 1.4, z, hw * 2, .5, .5, 'paint', { col: 0x8a3a2a }); }
      W.box(-hw + .5, dy - 1.4, 0, .6, 1.8, 480, 'paint', { col: 0x8a3a2a }); W.box(hw - .5, dy - 1.4, 0, .6, 1.8, 480, 'paint', { col: 0x8a3a2a });
      // approach ramps down to the banks
      for (const s of [-1, 1]) W.box(0, dy / 2, s * 300, hw * 2, 1, 130, 'asphalt', { rx: s * Math.atan2(dy, 130) });
      // towers at z = +-110: two legs + 3 crossbeams (fly through the portals)
      const TH = 95;
      for (const s of [-1, 1]) {
        const z = s * 110; W.block(0, -14, z, 30, 14 + 2, 12, 'concrete');
        for (const k of [-1, 1]) W.box(k * (hw + 2), TH / 2, z, 3.5, TH + 2, 5, 'paint', { col: 0xb8472e });
        for (const y of [dy - 6, 55, TH - 4]) W.box(0, y, z, (hw + 2) * 2, 3, 4, 'paint', { col: 0xb8472e });
      }
      // main cables (catenary) + hangers
      for (const k of [-1, 1]) {
        const pts = []; for (let i = 0; i <= 40; i++) { const z = -240 + i * 12; let y; if (Math.abs(z) <= 110) y = dy + 3 + (TH - dy - 3) * (z / 110) ** 2; else y = TH - (TH - dy - 2) * ((Math.abs(z) - 110) / 130); pts.push(V(k * (hw + 2), y, z)); }
        for (let i = 0; i < pts.length - 1; i++) W.beam(pts[i], pts[i + 1], .7, 'paint', { col: 0xb8472e });
        for (let i = 1; i < pts.length - 1; i++) if (Math.abs(pts[i].z) < 230) W.box(pts[i].x, (pts[i].y + dy) / 2, pts[i].z, .08, pts[i].y - dy, .08, 'paint', { col: 0xb8472e, collide: false });
      }
      for (let i = 0; i < 26; i++) car(W, R, (R() > .5 ? 1 : -1) * (3 + R() * 5), dy + .5, -220 + R() * 440, R() > .5 ? 0 : Math.PI);
      // old rail truss bridge at x = 260 (low deck on piers)
      const rx = 260, ry2 = 10;
      for (let z = -150; z <= 150; z += 50) W.block(rx, -14, z, 6, 14 + ry2 - 1, 8, 'concrete', { col: 0x9a9690 });
      W.box(rx, ry2, 0, 8, .6, 320, 'rust');
      for (const k of [-1, 1]) truss(W, V(rx + k * 4, ry2 + .3, -160), V(rx + k * 4, ry2 + .3, 160), 7, 'rust', 0x6a5a4a, 5);
      for (let z = -160; z <= 160; z += 10) W.box(rx, ry2 + 7.3, z, 8, .3, .3, 'rust', { col: 0x6a5a4a });
      // boats, river-bank warehouses, trees
      for (let i = 0; i < 6; i++) { const x = -300 + R() * 500, z = -100 + R() * 200; W.box(x, -1.4, z, 4, 2, 12, 'paint', { col: [0xeeeeee, 0x2a4a8a, 0xb02020][i % 3], ry: R() * 3 }); W.box(x, .2, z, 3, 1.6, 4, 'paint', { col: 0xf0f0f0, ry: 0 }); }
      for (let i = 0; i < 5; i++) shell(W, R, -300 + i * 60, -190, 40, 22, 10, { mat: 'brick', floors: 2, fh: 5, roofHoles: .1, doors: [{ side: 1, u0: 14, u1: 24, y0: 0, y1: 5 }] });
      for (let i = 0; i < 120; i++) { const x = -500 + R() * 1000, s = R() > .5 ? 1 : -1, z = s * (175 + R() * 200); if (Math.abs(x) < 20 || Math.abs(x - rx) < 12) continue; tree(W, R, x, z, .8 + R() * .6); }
      return {
        spawn: { pos: V(30, .2, -170), yaw: 0 + Math.PI }, pilot: V(26, 1.7, -175), water: -2,
        gates: [gate(W, 0, dy + 6.5, -110, 0, 2 * hw, 25, 0x22ddff), gate(W, 0, 0, -60, 0, 10, 8), gate(W, rx, 0, 25, Math.PI / 2, 12, 8), gate(W, 0, dy + 2, 110, 0, 2 * hw, 10, 0x22ddff), gate(W, 0, 57, 110, 0, 2 * hw, TH - 61 - 2), gate(W, -100, 3, 0, Math.PI / 2, 4, 4)],
      };
    },
  },
  {
    id: 'forest', name: 'PINE FOREST', desc: 'Dense pine woods at golden hour: rocky cliffs, a fire lookout tower, a log cabin and tight gaps between trunks.',
    sky: { top: 0x5a7fb0, hor: 0xf0c890, sun: [.75, .22, .35], sunCol: 0xffc888, sunI: 2.4, fog: 0xc8b898, fogD: 520, hemi: .85, exposure: 1.1 },
    groundMat: 'grass', outerMat: 'grass', bounds: 520,
    build(W) {
      const R = RNG(1010);
      // paths
      for (let i = 0; i < 14; i++) { const a = i * .45, r = 20 + i * 12; W.box(Math.cos(a) * r, .02, Math.sin(a) * r, 4, .04, 18, 'dirt', { ry: -a, collide: false }); }
      // cliffs + boulders
      for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = 60 + R() * 220, s = 4 + R() * 14; W.box(Math.cos(a) * d, s * .4, Math.sin(a) * d, s * 1.6, s, s * 1.2, 'rock', { ry: R() * 3, rx: (R() - .5) * .3, rz: (R() - .5) * .3 }); }
      for (let i = 0; i < 6; i++) { const a = -1 + i * .25, x = Math.cos(a) * 160, z = Math.sin(a) * 160; W.box(x, 14, z, 30, 28 + i * 3, 14, 'rock', { ry: -a + Math.PI / 2, rz: .08 }); }
      // dense forest with a clearing
      for (let i = 0; i < 520; i++) { const x = (R() - .5) * 560, z = (R() - .5) * 560; if (Math.hypot(x, z) < 28) continue; if (Math.hypot(x - 40, z + 60) < 16) continue; tree(W, R, x, z, .9 + R() * .8); }
      // fallen logs
      for (let i = 0; i < 25; i++) { const x = (R() - .5) * 300, z = (R() - .5) * 300; W.cyl(x, .35, z, .35, 7 + R() * 6, 'wood', { rz: Math.PI / 2, ry: R() * 3, col: 0x9a8270 }); }
      // fire lookout tower
      lattice(W, V(40, 0, -60), 28, 4, 'wood', 0xb09070, 3.5); W.block(40, 28, -60, 6, 3, 6, 'wood'); W.box(40, 31.5, -60, 7, .3, 7, 'corrugated', { col: 0x8a3a2a });
      // log cabin with open door and window
      shell(W, R, -14, 18, 10, 7, 3.4, { mat: 'wood', t: .35, floors: 1, fh: 3.4, ww: 1.3, wg: 3, sill: 1, wh: 1, roofHoles: 0, doors: [{ side: 0, u0: 4, u1: 5.6, y0: 0, y1: 2.2 }] });
      W.box(-14, 4.2, 18, 11, .2, 5, 'wood', { rx: .5, col: 0x7a5a40 }); W.box(-14, 4.2, 16, 11, .2, 5, 'wood', { rx: -.5, col: 0x7a5a40 });
      W.cyl(-18, 4.5, 20, .4, 3, 'rock');
      return {
        spawn: { pos: V(0, .2, 0), yaw: Math.PI * .75 }, pilot: V(-3, 1.7, -3),
        gates: [gate(W, 10, 0, 14, Math.PI / 4, 2.6, 2.2), gate(W, -14, .1, 21.5, 0, 1.5, 2.1, 0x22ddff), gate(W, 40, 31.7, -60, 0, 5, 3), gate(W, 40, 16, -60, Math.PI / 2, 3.2, 2.6), gate(W, 120, 2, 60, Math.PI / 2, 3, 3), gate(W, -60, 1, -40, 0, 3, 3)],
      };
    },
  },
];

export { RNG, V, wall, windowHoles, shell, slab, crate, barrel, pallet, container, CCOL, tree, car, fence, lattice, truss, rubble, hpipe, gate, lightPole, ground };
