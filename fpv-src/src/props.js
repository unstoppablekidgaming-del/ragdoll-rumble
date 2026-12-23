// Reusable detailed props built from boxes/cylinders. Every function takes (W, ...) and a yaw where useful.
import * as THREE from 'three';
import { V, CCOL, car, tree, lattice, truss, hpipe, pallet, barrel } from './maps.js';

const rot = (x, z, ry, a, b) => [x + Math.cos(ry) * a + Math.sin(ry) * b, z - Math.sin(ry) * a + Math.cos(ry) * b]; // local (a right, b back) -> world
const wheel = (W, x, y, z, r, w, ry, col = 0x141414) => W.cyl(x, y, z, r, w, 'paint', { rz: Math.PI / 2, ry, col, seg: 12, collide: false });

export function forklift(W, x, z, ry, y = 0) {
  W.block(x, y + .3, z, 1.2, 1, 2.2, 'paint', { ry, col: 0xe0a818 });
  const [cx, cz] = rot(x, z, ry, 0, .7); W.block(cx, y + .3, cz, 1.2, .9, .7, 'paint', { ry, col: 0x333333 }); // counterweight
  for (const s of [-1, 1]) { const [px, pz] = rot(x, z, ry, s * .55, .2); W.box(px, y + 1.9, pz, .06, 1.6, .06, 'paint', { ry, col: 0x222222, collide: false }); }
  const [rx, rz] = rot(x, z, ry, 0, .2); W.box(rx, y + 2.7, rz, 1.2, .06, 1.2, 'paint', { ry, col: 0x222222 });
  const [mx, mz] = rot(x, z, ry, 0, -1.2); W.box(mx, y + 1.4, mz, .9, 2.6, .12, 'paint', { ry, col: 0x2a2a2a });
  for (const s of [-1, 1]) { const [fx, fz] = rot(x, z, ry, s * .3, -1.8); W.box(fx, y + .2, fz, .12, .06, 1.1, 'paint', { ry, col: 0x444444, collide: false }); }
  for (const [a, b] of [[-.62, -.7], [.62, -.7], [-.62, .7], [.62, .7]]) { const [wx, wz] = rot(x, z, ry, a, b); wheel(W, wx, y + .3, wz, .3, .22, ry); }
}
export function dumpster(W, x, z, ry, col = 0x2a6a3a, y = 0) { W.block(x, y, z, 1.9, 1.3, 1.2, 'paint', { ry, col }); W.box(x, y + 1.36, z, 1.95, .08, 1.25, 'paint', { ry, col: 0x1a1a1a, rx: -.08 }); }
export function cone(W, x, z, y = 0) { W.cyl(x, y + .35, z, .17, .7, 'plastic', { r2: .03, col: 0xff6a10, seg: 8, collide: false }); W.box(x, y + .02, z, .4, .04, .4, 'plastic', { col: 0x222222, collide: false }); }
export function barrier(W, x, z, ry, col = 0xd8d4cc, y = 0) { W.block(x, y, z, .6, .25, 3, 'concrete', { ry, col }); W.block(x, y + .25, z, .3, .6, 3, 'concrete', { ry, col }); }
export function tires(W, x, z, n = 6, y = 0) { for (let i = 0; i < n; i++) W.cyl(x + (i % 2) * .3 - .15, y + .15 + i * .3, z + (i % 3) * .1, .4, .28, 'paint', { col: 0x121212, seg: 12 }); }
export function reel(W, x, z, ry, y = 0) { W.cyl(x, y + .8, z, .8, .1, 'wood', { rx: Math.PI / 2, ry, seg: 16 }); const [a, b] = rot(x, z, ry, 0, .6); W.cyl(a, y + .8, b, .8, .1, 'wood', { rx: Math.PI / 2, ry, seg: 16 }); const [c, d] = rot(x, z, ry, 0, .3); W.cyl(c, y + .8, d, .5, .5, 'paint', { rx: Math.PI / 2, ry, col: 0x222222, seg: 12 }); }
export function generator(W, x, z, ry, y = 0) { W.block(x, y, z, 1.3, 1.4, 2.6, 'paint', { ry, col: 0xe8c020 }); W.block(x, y + 1.4, z, .3, .5, .3, 'paint', { col: 0x222222 }); for (let i = 0; i < 4; i++) { const [a, b] = rot(x, z, ry, .66, -.9 + i * .6); W.box(a, y + .8, b, .02, .5, .4, 'paint', { ry, col: 0x333333, collide: false }); } }
export function van(W, x, z, ry, col = 0xf0f0f0, y = 0) { W.block(x, y + .35, z, 2, 2.1, 5.2, 'paint', { ry, col }); const [a, b] = rot(x, z, ry, 0, -2.45); W.box(a, y + 1.75, b, 1.9, .8, .2, 'glass', { ry, collide: false }); for (const [p, q] of [[-.95, -1.7], [.95, -1.7], [-.95, 1.7], [.95, 1.7]]) { const [wx, wz] = rot(x, z, ry, p, q); wheel(W, wx, y + .36, wz, .36, .25, ry); } }
export function bus(W, x, z, ry, col = 0xe8c020, y = 0) {
  W.block(x, y + .4, z, 2.5, 2.8, 11.5, 'paint', { ry, col });
  for (const s of [-1, 1]) { const [a, b] = rot(x, z, ry, s * 1.26, 0); W.box(a, y + 2.2, b, .04, 1, 10.5, 'glass', { ry, collide: false }); }
  for (const [p, q] of [[-1.1, -3.8], [1.1, -3.8], [-1.1, 3.6], [1.1, 3.6]]) { const [wx, wz] = rot(x, z, ry, p, q); wheel(W, wx, y + .5, wz, .5, .3, ry); }
}
export function semi(W, x, z, ry, col = CCOL[1], y = 0) {
  const [a, b] = rot(x, z, ry, 0, -6.5); W.block(a, y + .5, b, 2.5, 2.7, 2.6, 'paint', { ry, col: 0xb02020 }); W.block(a, y + .5, b, 2.5, .9, 3.3, 'paint', { ry, col: 0x222222 });
  W.box(x, y + 2.1, z, 2.5, 2.7, 12, 'container', { ry, col }); W.box(x, y + .55, z, 1.2, .3, 12, 'paint', { ry, col: 0x222222, collide: false });
  for (const q of [-7, -4.6, 3.4, 4.8]) for (const s of [-1, 1]) { const [wx, wz] = rot(x, z, ry, s * 1, q); wheel(W, wx, y + .5, wz, .5, .3, ry); }
}
export function wreck(W, R, x, z, y = 0) { car(W, R, x, y, z, R() * 6.28); W.box(x, y + 1.2, z, .8, .3, .8, 'rust', { rx: .4, rz: .3, collide: false }); }
export function busStop(W, x, z, ry) { for (const s of [-1, 1]) { const [a, b] = rot(x, z, ry, s * 1.8, .5); W.box(a, 1.2, b, .08, 2.4, .08, 'paint', { col: 0x555555 }); } W.box(x, 2.45, z, 4, .08, 1.6, 'glass', { ry }); const [c, d] = rot(x, z, ry, 0, .75); W.box(c, 1.3, d, 3.6, 2, .05, 'glass', { ry, collide: false }); W.box(x, .45, z, 3, .08, .5, 'wood', { ry }); }
export function bench(W, x, z, ry) { W.box(x, .45, z, 1.8, .06, .45, 'wood', { ry }); const [a, b] = rot(x, z, ry, 0, .2); W.box(a, .8, b, 1.8, .4, .05, 'wood', { ry, collide: false }); }
export function trafficLight(W, x, z, ry) { W.cyl(x, 3, z, .1, 6, 'paint', { col: 0x333333, seg: 8 }); const [a, b] = rot(x, z, ry, -2, 0); W.box((x + a) / 2, 5.9, (z + b) / 2, 4, .12, .12, 'paint', { ry, col: 0x333333 }); W.box(a, 5.4, b, .35, 1, .3, 'paint', { ry, col: 0x111111 }); W.box(a, 5.65, b, .2, .2, .32, 'light', { ry, col: 0xff3020, collide: false }); }
export function powerPole(W, x, z, h = 10) { W.cyl(x, h / 2, z, .14, h, 'wood', { col: 0x7a6250, seg: 8 }); W.box(x, h - .6, z, 2.4, .12, .12, 'wood', { col: 0x6a5240 }); for (const s of [-1, 0, 1]) W.cyl(x + s * 1.05, h - .45, z, .05, .2, 'plastic', { col: 0xddddcc, seg: 6, collide: false }); }
export function wires(W, a, b, h = 10) { for (const s of [-1, 0, 1]) { const p = V(a.x + s * 1.05, h - .4, a.z), q = V(b.x + s * 1.05, h - .4, b.z), m = p.clone().add(q).multiplyScalar(.5); m.y -= .8; W.beam(p, m, .03, 'paint', { col: 0x111111, collide: false }); W.beam(m, q, .03, 'paint', { col: 0x111111, collide: false }); } }
export function poleLine(W, pts, h = 10) { for (let i = 0; i < pts.length; i++) { powerPole(W, pts[i][0], pts[i][1], h); if (i) wires(W, V(pts[i - 1][0], 0, pts[i - 1][1]), V(pts[i][0], 0, pts[i][1]), h); } }
export function billboard(W, x, z, ry, h = 9, col = 0x2a5aa8) { for (const s of [-1, 1]) { const [a, b] = rot(x, z, ry, s * 3, 0); W.box(a, h / 2, b, .3, h, .3, 'rust'); } W.box(x, h + 1.8, z, 9, 3.6, .25, 'paint', { ry, col }); const [c, d] = rot(x, z, ry, 0, -.2); W.box(c, h + 1.8, d, 8.4, 3, .05, 'paint', { ry, col: [0xffffff, 0xffd02a, 0xff4060][(x * 7 | 0) & 1 ? 0 : 1], collide: false }); W.box(x, h, z, 9, .1, 1, 'rust', { ry }); }
export function hvac(W, x, y, z, ry = 0) { W.block(x, y, z, 2.2, 1.4, 3, 'paint', { ry, col: 0xc8c8c4 }); W.cyl(x, y + 1.5, z - .6, .55, .2, 'paint', { col: 0x666666, seg: 14 }); W.cyl(x, y + 1.5, z + .6, .55, .2, 'paint', { col: 0x666666, seg: 14 }); }
export function roofTank(W, x, y, z) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) W.box(x + a, y + 1.5, z + b, .15, 3, .15, 'rust'); W.cyl(x, y + 4.5, z, 1.8, 3, 'wood', { col: 0x8a7058, seg: 16 }); W.cyl(x, y + 6.3, z, 1.9, .7, 'rust', { r2: .3, seg: 16 }); }
export function antenna(W, x, y, z, h = 8) { W.cyl(x, y + h / 2, z, .06, h, 'paint', { col: 0x999999, seg: 6, collide: false }); W.box(x, y + h * .7, z, 1.2, .05, .05, 'paint', { col: 0x999999, collide: false }); W.box(x, y + h * .85, z, .8, .05, .05, 'paint', { col: 0x999999, collide: false }); }
export function dish(W, x, y, z, r = 1, ry = 0) { W.cyl(x, y + .6, z, .08, 1.2, 'paint', { col: 0x888888, seg: 6 }); W.cyl(x, y + 1.4, z, r, .15, 'paint', { r2: r * .4, rx: 1.1, ry, col: 0xeeeeee, seg: 16 }); }
export function rack(W, x, z, ry, len = 12, levels = 4, y = 0, R) { // pallet racking with loads
  const H = levels * 1.6;
  for (let i = 0; i <= len / 2.7; i++) for (const s of [-1, 1]) { const [a, b] = rot(x, z, ry, s * .55, -len / 2 + i * 2.7); W.box(a, y + H / 2, b, .08, H, .08, 'paint', { ry, col: 0x2a5ac8 }); }
  for (let l = 1; l <= levels; l++) {
    for (const s of [-1, 1]) { const [a, b] = rot(x, z, ry, s * .55, 0); W.box(a, y + l * 1.6 - .1, b, .1, .12, len, 'paint', { ry, col: 0xff7a10 }); }
    for (let i = 0; i < len / 1.35 - 1; i++) if (!R || R() > .3) { const [a, b] = rot(x, z, ry, 0, -len / 2 + .8 + i * 1.35); W.box(a, y + (l - 1) * 1.6 + .75, b, 1, 1.1, 1.1, 'paint', { ry, col: [0xc8b090, 0x7a9ac0, 0xd8d0c0, 0x9a6a4a][(i + l) % 4] }); }
  }
}
export function steelStack(W, x, z, ry, n = 6, len = 9, y = 0) { for (let i = 0; i < n; i++) { const [a, b] = rot(x, z, ry, (i % 3 - 1) * .5, 0); W.box(a, y + .15 + Math.floor(i / 3) * .32, b, .3, .3, len, 'rust', { ry }); } }
export function blockPallet(W, x, z, ry, y = 0) { pallet(W, x, y, z, ry); W.box(x, y + .7, z, 1.1, 1.1, .95, 'concrete', { ry, col: 0xc8c4bc }); }
export function scaffoldTower(W, x, z, h = 8, y = 0) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) W.box(x + a * .9, y + h / 2, z + b * .6, .05, h, .05, 'paint', { col: 0xaaaaaa }); for (let k = 2; k <= h; k += 2) W.box(x, y + k, z, 1.9, .05, 1.3, 'wood', { collide: k === h }); }
export function silo(W, x, z, h = 9, y = 0, col = 0xd8d8d0) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) W.box(x + a * 1.3, y + 2, z + b * 1.3, .2, 4, .2, 'paint', { col }); W.cyl(x, y + 4 + h / 2, z, 1.8, h, 'paint', { col, seg: 16 }); W.cyl(x, y + 3.4, z, 1.8, 1.2, 'paint', { r2: .3, col, seg: 16 }); W.cyl(x, y + 4 + h + .5, z, 1.8, 1, 'paint', { r2: .3, col, seg: 16 }); }
export function mixer(W, x, z, ry, y = 0) { const [a, b] = rot(x, z, ry, 0, -3.2); W.block(a, y + .5, b, 2.5, 2.4, 2, 'paint', { ry, col: 0xf0f0f0 }); W.box(x, y + .7, z, 2.4, .4, 6, 'paint', { ry, col: 0x333333 }); W.cyl(x, y + 2.4, z, 1.2, 4.4, 'paint', { rx: Math.PI / 2 - .25, ry, col: 0xe07020, r2: .7, seg: 14 }); for (const q of [-3, 1.2, 2.6]) for (const s of [-1, 1]) { const [wx, wz] = rot(x, z, ry, s * 1.1, q); wheel(W, wx, y + .5, wz, .5, .3, ry); } }
export function excavatorArm(W, x, z, ry, y = 0) { W.block(x, y, z, 3, 1, 4.6, 'paint', { col: 0x222222, ry }); W.block(x, y + 1, z, 3, 1.6, 3, 'paint', { col: 0xe0a010, ry }); const tip = V(x + 4 * Math.sin(ry), y + 5, z + 4 * Math.cos(ry)); W.beam(V(x, y + 2.5, z), tip, .5, 'paint', { col: 0xe0a010 }); W.beam(tip, V(x + 6 * Math.sin(ry), y + .8, z + 6 * Math.cos(ry)), .4, 'paint', { col: 0xe0a010 }); }
export function tent(W, x, z, ry, col = 0x2a8a4a) { W.box(x, .7, z, 2.2, .1, 2.6, 'plastic', { ry, rz: .55, col, collide: false }); const [a, b] = rot(x, z, ry, .6, 0); W.box(a, .7, b, 1.6, .1, 2.6, 'plastic', { ry, rz: -.55, col, collide: false }); W.block(x, 0, z, 1.8, 1.2, 2.4, 'plastic', { ry, col, collide: true }); }
export function picnic(W, x, z, ry) { W.box(x, .75, z, 1.8, .06, .8, 'wood', { ry }); for (const s of [-1, 1]) { const [a, b] = rot(x, z, ry, 0, s * .7); W.box(a, .45, b, 1.8, .05, .3, 'wood', { ry, collide: false }); } }
export function rock(W, R, x, z, s = 1, y = 0) { W.box(x, y + s * .35, z, s * (1 + R() * .6), s * .8, s * (1 + R() * .5), 'rock', { ry: R() * 3, rx: (R() - .5) * .4, rz: (R() - .5) * .4 }); }
export function bush(W, R, x, z, s = 1) { W.cyl(x, s * .45, z, s * (.8 + R() * .4), s * .9, 'grass', { r2: s * .4, seg: 9, col: 0x8aa872, collide: false }); }
export function plane(W, x, z, ry, s = 1, col = 0xe8e8e8, y = 0) { // light aircraft / airliner silhouette
  W.cyl(x, y + 2.2 * s, z, 1.4 * s, 22 * s, 'paint', { rx: Math.PI / 2, ry, col, r2: 1.4 * s, seg: 16 });
  const [nx, nz] = rot(x, z, ry, 0, -11.5 * s); W.cyl(nx, y + 2.2 * s, nz, .2 * s, 2 * s, 'paint', { rx: Math.PI / 2, ry, col, r2: 1.4 * s, seg: 16, collide: false });
  W.box(x, y + 1.8 * s, z, 26 * s, .3 * s, 4 * s, 'paint', { ry, col });
  const [tx, tz] = rot(x, z, ry, 0, 10 * s); W.box(tx, y + 2.6 * s, tz, 9 * s, .2 * s, 2.2 * s, 'paint', { ry, col }); W.box(tx, y + 4.4 * s, tz + 0, .3 * s, 4 * s, 2.6 * s, 'paint', { ry, col: CCOL[1] });
  for (const k of [-1, 1]) { const [ex, ez] = rot(x, z, ry, k * 6 * s, -1 * s); W.cyl(ex, y + 1.1 * s, ez, .7 * s, 3 * s, 'paint', { rx: Math.PI / 2, ry, col: 0x9a9a9a, seg: 12 }); }
  for (const [a, b] of [[0, -8], [-2, 1], [2, 1]]) { const [wx, wz] = rot(x, z, ry, a * s, b * s); W.box(wx, y + .5 * s, wz, .15, 1 * s, .15, 'paint', { col: 0x333333, collide: false }); }
}
export function graffiti(W, R, x, y, z, ry, w = 4) { const c = [0xff3a8a, 0x2ad8ff, 0xffd020, 0x6aff3a, 0xa040ff][Math.floor(R() * 5)]; for (let i = 0; i < 5; i++) W.box(x + Math.cos(ry) * (i - 2) * w / 6, y + (R() - .5) * .8, z - Math.sin(ry) * (i - 2) * w / 6, w / 6, .5 + R() * .8, .03, 'paint', { ry, rz: (R() - .5) * .6, col: i % 2 ? c : 0x111111, collide: false }); }
export function puddle(W, x, z, r = 2) { W.cyl(x, .02, z, r, .02, 'water', { seg: 14, collide: false }); }
export function trainWagon(W, x, y, z, ry, col = 0x6a3a2a) { W.block(x, y + .9, z, 2.9, 3, 14, 'corrugated', { ry, col }); W.box(x, y + .6, z, 2.4, .4, 14.5, 'paint', { ry, col: 0x222222 }); for (const q of [-5, 5]) { const [a, b] = rot(x, z, ry, 0, q); W.block(a, y, b, 2, .6, 2.4, 'rust', { ry, col: 0x333333 }); } }
export function rails(W, x0, z0, x1, z1, y = 0) { const L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(x1 - x0, z1 - z0); for (const s of [-.72, .72]) { const [a, b] = rot((x0 + x1) / 2, (z0 + z1) / 2, ry, s, 0); W.box(a, y + .08, b, .08, .16, L, 'rust', { ry, collide: false }); } for (let i = 0; i < L; i += .9) W.box(x0 + (x1 - x0) * i / L, y + .03, z0 + (z1 - z0) * i / L, 2.4, .1, .25, 'wood', { ry, col: 0x6a5a4a, collide: false }); }
export function sphereTank(W, x, z, r, y = 0, col = 0xe8e8e8) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) W.box(x + a * r * .6, y + r * .8, z + b * r * .6, .4, r * 1.6, .4, 'rust'); const n = 7; for (let i = 0; i < n; i++) { const t0 = -1 + (i + .5) * 2 / n, rr = r * Math.sqrt(1 - t0 * t0); W.cyl(x, y + r * 1.6 + t0 * r, z, rr, r * 2 / n + .02, 'paint', { col, seg: 20 }); } }
export function coolingTower(W, x, z, r = 22, h = 60) { const n = 10; for (let i = 0; i < n; i++) { const t = (i + .5) / n, k = .62 + .38 * Math.abs(t - .7) / .7 * 1.3, rr = r * Math.min(1, k); const seg = 18; for (let j = 0; j < seg; j++) { const a = j / seg * 6.283; W.box(x + Math.cos(a) * rr, h * t, z + Math.sin(a) * rr, 1, h / n + .1, 2 * Math.PI * rr / seg + .3, 'concrete', { ry: -a, col: 0xd8d4cc }); } } for (let j = 0; j < 12; j++) { const a = j / 12 * 6.283; W.box(x + Math.cos(a) * r * .95, 3, z + Math.sin(a) * r * .95, .6, 6, .6, 'concrete'); } }
export function column(W, x, z, r, h, y = 0, col = 0xd0d0c8) { W.cyl(x, y + h / 2, z, r, h, 'paint', { col, seg: 18 }); for (let k = 4; k < h; k += 6) { W.cyl(x, y + k, z, r + 1.1, .12, 'rust', { seg: 18, open: true, collide: false }); W.cyl(x, y + k + .55, z, r + 1.1, 1, 'paint', { open: true, col: 0xe0b020, collide: false, seg: 18 }); } }
export { car, tree, lattice, truss, hpipe, pallet, barrel };
