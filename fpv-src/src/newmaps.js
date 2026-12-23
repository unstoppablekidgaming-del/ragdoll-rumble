// Five extra maps, appended to MAPS.
import { MAPS, RNG, V, wall, shell, slab, container, CCOL, tree, car, fence, lattice, truss, rubble, hpipe, gate, lightPole, ground, pallet, barrel } from './maps.js';
import * as P from './props.js';

const NEW = [
  {
    id: 'refinery', name: 'OIL REFINERY', desc: 'A maze of pipe racks, distillation columns with catwalk rings, sphere tanks, a burning flare stack and a cooling tower.',
    sky: { top: 0x4a5a7a, hor: 0xe0a070, sun: [-.6, .2, .5], sunCol: 0xffb070, sunI: 2.3, fog: 0xb89a88, fogD: 700, hemi: .8, exposure: 1.1 },
    groundMat: 'concrete', outerMat: 'dirt', bounds: 540,
    build(W) {
      const R = RNG(2101);
      ground(W, 0, 0, 480, 420, 'asphalt'); ground(W, 140, -105, 150, 130, 'gravel', .02); ground(W, -110, 90, 140, 90, 'concrete', .02);
      // main pipe rack along z=0: steel bents every 8 m, 3 decks of pipes
      for (let x = -200; x <= 200; x += 8) { for (const s of [-1, 1]) W.box(x, 5, s * 4, .4, 10, .4, 'rust', { col: 0x6a6a72 }); for (const y of [4, 7, 10]) W.box(x, y, 0, .3, .3, 8.4, 'rust', { col: 0x6a6a72 }); }
      const pc = [0x9a9a9a, 0xb8a040, 0x6a7a8a, 0x8a4a3a, 0xd8d8d0];
      for (let i = 0; i < 5; i++) for (const y of [4.6, 7.6, 10.6]) hpipe(W, 0, y + (i % 2) * .2, -3 + i * 1.5, 404, .25 + (i % 3) * .08, Math.PI / 2, pc[(i + y | 0) % 5]);
      // cross rack along x=40
      for (let z = -150; z <= 150; z += 8) { if (Math.abs(z) < 6) continue; for (const s of [-1, 1]) W.box(40 + s * 3, 4, z, .4, 8, .4, 'rust', { col: 0x6a6a72 }); W.box(40, 8, z, 6.4, .3, .3, 'rust', { col: 0x6a6a72 }); }
      for (let i = 0; i < 4; i++) hpipe(W, 40 - 2.2 + i * 1.4, 8.5, 0, 300, .3, 0, pc[i]);
      // distillation units: columns with catwalks, linked to the rack
      const cols = [[-30, -30, 3.2, 58], [-14, -34, 2.4, 44], [0, -28, 3.6, 66], [16, -36, 2, 36], [-30, 30, 2.8, 50], [-10, 34, 2.2, 40], [10, 28, 3, 54]];
      for (const [x, z, r, h] of cols) { P.column(W, x, z, r, h); W.cyl(x, h + 1.5, z, .5, 3, 'rust', { col: 0x6a6a72 }); W.beam(V(x, h * .6, z), V(x, 10.6, z > 0 ? 3 : -3), .5, 'rust', { col: 0x9a9a9a }); }
      for (let i = 0; i < 4; i++) { const x = -60 + i * 10; W.block(x, 0, -60, 6, 3, 14, 'paint', { col: 0xc8c8c0 }); W.cyl(x, 6, -60, 2.2, 14, 'paint', { col: 0xd8d8d0, rx: Math.PI / 2, seg: 16 }); }
      // sphere tanks
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) P.sphereTank(W, -160 + i * 30, 75 + j * 32, 10);
      // big tank farm with bund walls
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = 95 + i * 32, z = -145 + j * 70; W.cyl(x, 9, z, 13, 18, 'paint', { col: j ? 0xe8e4dc : 0xd8d0c0, seg: 28 }); W.cyl(x, 18.2, z, 13.2, .4, 'paint', { col: 0x8a8a8a, seg: 28 }); W.beam(V(x + 13, 0, z), V(x + 1, 18.2, z - 12), .5, 'rust', { col: 0x8a8a8a }); }
      for (const [a, b, c, d] of [[75, -175, 210, -175], [210, -175, 210, -40], [210, -40, 75, -40], [75, -40, 75, -175]]) wall(W, a, b, c, d, 1.6, .5, 'concrete');
      // flare stack + flame
      lattice(W, V(190, 0, 150), 72, 3, 'paint', 0xc02020, 4); W.cyl(190, 36, 150, .7, 72, 'rust', { seg: 10 });
      W.cyl(190, 76, 150, 1.2, 6, 'light', { r2: .2, collide: false, col: 0xffa030 });
      // cooling tower, control room, loading racks, trucks
      P.coolingTower(W, -170, -140, 26, 64);
      shell(W, R, -120, -40, 30, 16, 8, { mat: 'plaster', floors: 2, fh: 4, roofHoles: 0, doors: [{ side: 0, u0: 12, u1: 16, y0: 0, y1: 3 }] });
      for (let i = 0; i < 6; i++) { const x = -40 + i * 14; W.box(x, 6, 160, 10, .4, 12, 'paint', { col: 0xe0b020 }); for (const s of [-1, 1]) W.box(x + s * 4.5, 3, 160, .4, 6, .4, 'rust'); P.semi(W, x, 160, 0, 0xe8e8e8); }
      P.poleLine(W, [[-230, 200], [-150, 200], [-70, 200], [10, 200], [90, 200], [170, 200]], 12);
      fence(W, -235, -205, 235, -205); fence(W, -235, 205, 235, 205); fence(W, -235, -205, -235, 205); fence(W, 235, -205, 235, 205);
      for (let i = 0; i < 40; i++) { const x = -220 + R() * 440, z = -200 + R() * 400; if (Math.abs(z) < 10 || Math.hypot(x + 200, z - 20) < 15) continue; barrel(W, x, 0, z, [0x2a5aa8, 0xc02020, 0xe0b020][i % 3]); }
      for (let k = 0; k < 8; k++) lightPole(W, -210 + k * 60, 20, 14);
      return {
        spawn: { pos: V(-200, .2, 20), yaw: -Math.PI / 2 }, pilot: V(-205, 1.7, 26),
        gates: [gate(W, -150, 1, 14, Math.PI / 2, 4, 4), gate(W, -80, 1, 0, Math.PI / 2, 5, 2.4, 0x22ddff), gate(W, -22, 20, -32, 0, 3, 4), gate(W, 40, 1, -80, 0, 4, 6), gate(W, 140, 20, -110, Math.PI / 2, 4, 4), gate(W, 178, 40, 150, Math.PI / 2, 6, 6, 0x22ddff), gate(W, -170, 30, -140, 0, 8, 8), gate(W, -145, 2, 90, 0, 4, 3)],
      };
    },
  },
  {
    id: 'downtown', name: 'DOWNTOWN', desc: 'Skyscraper canyons, an elevated metro, skybridges, rooftop billboards and a plaza. Dive the glass towers.',
    sky: { top: 0x3a6ab0, hor: 0xd8e0e8, sun: [.4, .65, -.4], sunCol: 0xfff2dc, sunI: 2.7, fog: 0xc0ccd8, fogD: 900, hemi: 1, exposure: 1.0 },
    groundMat: 'asphalt', outerMat: 'concrete', bounds: 580,
    build(W) {
      const R = RNG(2202), S = 80, B = 56; // block pitch + block size
      ground(W, 0, 0, 760, 760, 'asphalt');
      const towers = [];
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
        const cx = i * S, cz = j * S;
        ground(W, cx, cz, B + 6, B + 6, 'concrete', .12, .14); // sidewalk
        if (i === 0 && j === 0) continue; // plaza
        const d = Math.hypot(i, j), hMax = 30 + Math.max(0, 5 - d) * 30;
        // 1-4 towers per block
        const split = R() < .5 ? 1 : 2;
        for (let a = 0; a < split; a++) for (let b = 0; b < split; b++) {
          const w = B / split - 4, x = cx - B / 2 + (a + .5) * B / split, z = cz - B / 2 + (b + .5) * B / split, h = 14 + R() * hMax;
          const mat = R() < .55 ? 'facade' : R() < .5 ? 'glass' : 'brick';
          W.block(x, 0, z, w, h, w, mat); towers.push([x, z, w, h]);
          if (h > 50 && R() < .6) { W.block(x, h, z, w * .7, h * .25, w * .7, mat); if (R() < .5) P.antenna(W, x, h * 1.25, z, 10 + R() * 14); }
          else { P.hvac(W, x - w / 4, h, z); if (R() < .5) P.roofTank(W, x + w / 4, h, z + w / 5); }
          if (R() < .25) P.billboard(W, x, z, R() * 3, h + 1, CCOL[Math.floor(R() * CCOL.length)]);
        }
      }
      // plaza: fountain, trees, benches, a sculpture arch
      W.cyl(0, .4, 0, 8, .8, 'concrete', { seg: 28 }); W.cyl(0, .82, 0, 7.4, .05, 'water', { seg: 28, collide: false }); W.cyl(0, 2, 0, .8, 4, 'concrete', { seg: 12 });
      for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; tree(W, R, Math.cos(a) * 22, Math.sin(a) * 22, .7); P.bench(W, Math.cos(a + .3) * 14, Math.sin(a + .3) * 14, -a); }
      for (const s of [-1, 1]) W.box(s * 6, 9, 20, 1.5, 18, 1.5, 'paint', { col: 0xc02020 }); W.box(0, 18.5, 20, 13.5, 1.5, 1.5, 'paint', { col: 0xc02020 });
      // elevated metro on the street at z = -40 and a station
      for (let x = -360; x <= 360; x += 24) W.box(x, 6, -40, 1.4, 12, 1.4, 'concrete');
      W.box(0, 12.4, -40, 720, .8, 8, 'concrete'); for (const s of [-1, 1]) W.box(0, 13.2, -40 + s * 3.9, 720, .8, .2, 'concrete');
      for (let i = 0; i < 5; i++) P.trainWagon(W, -80 + i * 15.5, 12.8, -40, Math.PI / 2, 0xd0d4d8);
      W.box(120, 18, -40, 30, .4, 12, 'glass'); for (const s of [-1, 1]) for (const t of [-1, 1]) W.box(120 + s * 14, 15.2, -40 + t * 5.5, .3, 5.6, .3, 'paint', { col: 0x444444 });
      // skybridges between neighbouring towers across streets
      for (let k = 0; k < 14; k++) { const i = Math.floor(R() * 7) - 3, j = Math.floor(R() * 7) - 3, y = 22 + Math.floor(R() * 5) * 10; if (i === 0 && j === 0) continue; if (R() < .5) W.box(i * S + S / 2, y, j * S, S - B + 8, 4, 6, 'glass'); else W.box(i * S, y, j * S + S / 2, 6, 4, S - B + 8, 'glass'); }
      // street life
      for (let k = -4; k <= 4; k++) for (const s of [-1, 1]) {
        const z = k * S + S / 2; for (let x = -340; x < 340; x += 14 + R() * 30) { if (R() < .6) continue; if (R() < .15) P.bus(W, x, z + s * 3, Math.PI / 2, 0xd03030); else if (R() < .3) P.van(W, x, z + s * 3, Math.PI / 2); else car(W, R, x, 0, z + s * 3, Math.PI / 2); }
      }
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if ((i + j) % 2 === 0) P.trafficLight(W, i * S + B / 2 + 3, j * S + B / 2 + 3, 0);
      for (let x = -340; x <= 340; x += 40) for (const z of [-B / 2 - 2, B / 2 + 2]) lightPole(W, x + 20, z + 80, 8);
      return {
        spawn: { pos: V(0, .2, -30), yaw: Math.PI }, pilot: V(5, 1.7, -32),
        gates: [gate(W, 0, 12, 20, 0, 10.5, 5.5, 0x22ddff), gate(W, 40, 2, 80, Math.PI / 2, 6, 5), gate(W, 120, 14.6, -40, Math.PI / 2, 6, 2.8, 0xff5a1f, 12.8), gate(W, 200, 30, -80, 0, 8, 8), gate(W, 120, 60, 40, Math.PI / 2, 10, 10, 0x22ddff), gate(W, -40, 3, 120, Math.PI / 2, 6, 6), gate(W, -120, 1, -40, Math.PI / 2, 8, 4.4), gate(W, -40, 20, -80, 0, 8, 8)],
      };
    },
  },
  {
    id: 'airfield', name: 'ABANDONED AIRFIELD', desc: 'A cracked 900 m runway, open hangars with old aircraft, a control tower, radar mast, fuel farm and boneyard.',
    sky: { top: 0x5a8ad0, hor: 0xe8dcc0, sun: [.2, .5, .8], sunCol: 0xfff0d0, sunI: 2.9, fog: 0xd8d0c0, fogD: 1100, hemi: 1.0, exposure: 1.0 },
    groundMat: 'grass', outerMat: 'grass', bounds: 620,
    build(W) {
      const R = RNG(2303);
      ground(W, 0, 0, 920, 46, 'asphalt'); ground(W, 0, 120, 700, 24, 'asphalt', .01); ground(W, 0, 190, 560, 110, 'concrete', .02);
      for (const x of [-320, 0, 320]) ground(W, x, 60, 20, 100, 'asphalt', .005);
      const ln = (x, z, w, d, c = 0xf0f0f0) => W.box(x, .04, z, w, .02, d, 'paint', { col: c, collide: false });
      for (let x = -420; x < 420; x += 40) ln(x, 0, 24, .9);
      for (const s of [-1, 1]) { for (let k = -4; k <= 4; k++) if (k) ln(s * 430, k * 4.4, 24, 2.2); ln(0, s * 21.5, 900, .6); }
      for (let x = -340; x <= 340; x += 20) ln(x, 120, 8, .3, 0xe0c020);
      for (let i = 0; i < 60; i++) W.box(-440 + R() * 880, .035, -20 + R() * 40, .2 + R() * .4, .02, 2 + R() * 8, 'concreteDark', { ry: R() * 3, collide: false }); // cracks
      // hangars: open front facing the apron (-z)
      for (const hx of [-170, 0, 170]) {
        const w = 70, d = 50, h = 16, z0 = 225;
        wall(W, hx - w / 2, z0 + d, hx + w / 2, z0 + d, h, .4, 'corrugated', [{ u0: 10, u1: 14, y0: 0, y1: 3 }]);
        wall(W, hx - w / 2, z0, hx - w / 2, z0 + d, h, .4, 'corrugated', [{ u0: 20, u1: 30, y0: 6, y1: 9 }]); wall(W, hx + w / 2, z0 + d, hx + w / 2, z0, h, .4, 'corrugated');
        for (let k = 0; k < 10; k++) { const a = (k + .5) / 10 * Math.PI, ax = hx - Math.cos(a) * w / 2, ay = h + Math.sin(a) * 8, dx = Math.sin(a) * w / 2, dy = Math.cos(a) * 8; if (R() < .15) continue; W.box(ax, ay, z0 + d / 2, Math.hypot(dx, dy) * Math.PI / 10 * 1.08, .3, d, 'corrugated', { rz: Math.atan2(dy, dx), col: 0xb8b0a0 }); }
        for (let k = 0; k <= 5; k++) truss(W, V(hx - w / 2, h, z0 + k * 10), V(hx + w / 2, h, z0 + k * 10), 1.4, 'rust', 0x7a6a5a, 3);
        P.plane(W, hx, z0 + 25, Math.PI * (R() < .5 ? 0 : 1), .8, [0xe8e8e8, 0xd8c8a0, 0x9aa0a8][Math.floor(R() * 3)]);
        for (let k = 0; k < 6; k++) pallet(W, hx - 30 + k * 4, 0, z0 + 46, 0, R() < .5 ? .9 : 0);
      }
      // control tower
      W.cyl(-300, 14, 190, 3.2, 28, 'concrete', { seg: 16 }); W.cyl(-300, 30, 190, 6, 4, 'glass', { seg: 12 }); W.cyl(-300, 28, 190, 6.6, .5, 'concrete', { seg: 12 }); W.cyl(-300, 32.3, 190, 6.8, .6, 'paint', { col: 0x444444, seg: 12 });
      P.antenna(W, -300, 32.6, 190, 8); shell(W, R, -300, 170, 30, 14, 8, { mat: 'plaster', floors: 2, fh: 4, roofHoles: .1, doors: [{ side: 0, u0: 13, u1: 17, y0: 0, y1: 3 }] });
      // radar mast + rotating dish (static) and windsock
      lattice(W, V(300, 0, 180), 30, 3, 'paint', 0xe0e0e0, 3); W.box(300, 32, 180, 14, 4, .4, 'paint', { col: 0xd8d8d8 });
      W.cyl(-360, 4, -40, .1, 8, 'paint', { col: 0xdddddd, seg: 6 }); W.cyl(-360, 7.6, -38.5, .5, 3, 'plastic', { col: 0xff6a20, rx: Math.PI / 2, r2: .25, collide: false });
      // fuel farm
      for (let i = 0; i < 4; i++) W.cyl(380 + (i % 2) * 18, 6, 160 + Math.floor(i / 2) * 18, 7, 12, 'paint', { col: 0xe8e4dc, seg: 24 });
      // boneyard: planes parked in rows, some wrecked
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const x = -150 + i * 70, z = -110 - j * 70; if (R() < .3) { rubble(W, R, x, z, 8, 10, 'rust'); P.plane(W, x, z, R() * 6, .7, 0x9a9a9a); } else P.plane(W, x, z, -.4 + R() * .8, 1 + R() * .3, [0xe8e8e8, 0xd8d0c0, 0xc8d0e0][(i + j) % 3]); }
      for (let i = 0; i < 6; i++) P.van(W, -250 + i * 6, 155, 0, [0xe0b020, 0xf0f0f0][i % 2]);
      for (let k = 0; k < 10; k++) lightPole(W, -270 + k * 60, 145, 14);
      for (let x = -450; x <= 450; x += 30) for (const s of [-1, 1]) W.cyl(x, .3, s * 25, .2, .6, 'light', { seg: 6, collide: false });
      fence(W, -480, -230, 480, -230); fence(W, -480, 290, 480, 290);
      for (let i = 0; i < 80; i++) { const x = -560 + R() * 1120, z = R() < .5 ? -240 - R() * 120 : 300 + R() * 120; tree(W, R, x, z, .8 + R() * .7); }
      for (let i = 0; i < 40; i++) { const x = -460 + R() * 920, z = -220 + R() * 180; if (Math.abs(z) < 30) continue; P.bush(W, R, x, z, .8 + R()); }
      return {
        spawn: { pos: V(-380, .2, 0), yaw: -Math.PI / 2 }, pilot: V(-385, 1.7, 8),
        gates: [gate(W, -300, 2, 0, Math.PI / 2, 10, 5), gate(W, -170, 4, 225, 0, 20, 8, 0x22ddff), gate(W, -23, .2, 275, 0, 3.4, 2.5), gate(W, 170, 4, 225, 0, 20, 8, 0x22ddff), gate(W, 300, 36, 180, 0, 6, 4, 0xff5a1f, 34), gate(W, 95, 2, -110, Math.PI / 2, 6, 4), gate(W, -10, 14, -150, Math.PI / 2, 8, 8), gate(W, -300, 30, 178, 0, 4, 4)],
      };
    },
  },
  {
    id: 'dam', name: 'HYDRO DAM', desc: 'A 60 m concrete dam in a rock canyon: spillway chutes, penstocks, a powerhouse, the reservoir and pylons marching downstream.',
    sky: { top: 0x4a7ac0, hor: 0xc8d8e0, sun: [-.4, .6, .55], sunCol: 0xfff4e0, sunI: 2.6, fog: 0xb8c8d0, fogD: 900, hemi: .95, exposure: 1.0 },
    groundMat: 'grass', outerMat: 'water', bounds: 600, groundY: -6, water: -1.5,
    build(W) {
      const R = RNG(2404), H = 60, CW = 90; // dam height, canyon half-width at the dam
      W.groundY = -6;
      // downstream banks (river runs along z in |x| < 26)
      for (const s of [-1, 1]) { W.block(s * (26 + 60), -6, -220, 120, 6, 440, 'rock', { col: 0x9a9a88 }); ground(W, s * (26 + 60), -220, 120, 440, 'grass', .02); }
      // canyon walls both sides, ragged tops
      for (let z = -440; z <= 440; z += 20) for (const s of [-1, 1]) { const h = (z > 0 ? H + 20 : H + 10) + R() * 30, ww = 40 + R() * 20, xin = (z > 0 ? CW + 10 : CW) + (z < -150 ? 30 : 0) + R() * 8; W.block(s * (xin + ww / 2), -6, z, ww, h + 6, 22, 'rock', { col: 0xb0a890 }); for (let q = 0; q < 3; q++) { const bh = 8 + R() * 18; W.box(s * (xin + 2 + R() * 6), -6 + R() * h, z + (R() - .5) * 16, 8 + R() * 8, bh, 10 + R() * 8, 'rock', { rx: (R() - .5) * .6, ry: R() * 3, rz: (R() - .5) * .6, col: [0xa8a088, 0x9a9484, 0xb8ac94][q] }); } W.box(s * (xin + ww / 2), h + .3, z, ww + 2, 1.2, 24, 'grass', { rz: s * .08, col: 0x8a9a6a, collide: false }); if (R() < .6) tree(W, R, s * (xin + 6 + R() * 10), z, .7); }
      // dam body: stepped downstream face, crest road, parapets
      for (let k = 0; k < 8; k++) { const y0 = -6 + k * (H + 6) / 8, th = 40 - k * 4.4; W.block(0, y0, 6 - th / 2, 2 * CW, (H + 6) / 8, th, 'concrete', { col: 0xc0bcb0 }); }
      W.box(0, H + .3, 1.5, 2 * CW, .6, 9, 'asphalt'); for (const s of [-1, 1]) W.box(0, H + 1.2, 1.5 + s * 4.5, 2 * CW, 1.2, .4, 'concrete');
      for (let x = -80; x <= 80; x += 16) { W.cyl(x, H + 3.5, 6.2, .1, 6, 'paint', { col: 0x777777, seg: 6 }); W.box(x, H + 6.5, 5.6, .4, .15, 1.2, 'light', { collide: false }); }
      // spillway chutes (open channels down the face) and gate towers
      for (const sx of [-50, 50]) { for (let k = 0; k < 6; k++) W.box(sx, H - 5 - k * 10.6, -4 - k * 5.2, 14, .8, 12, 'concrete', { rx: -.45, col: 0xb0aca0 }); for (const s of [-1, 1]) W.beam(V(sx + s * 7.4, H, 0), V(sx + s * 7.4, 0, -31), 1, 'concrete', { col: 0xc8c4b8 }); W.block(sx, H, 6, 12, 10, 8, 'concrete', { col: 0xd0ccc0 }); W.box(sx, H + 10.4, 6, 13, .8, 9, 'paint', { col: 0x2a4a6a }); }
      // penstocks to the powerhouse
      for (let i = -2; i <= 2; i++) W.beam(V(i * 8, H - 12, 0), V(i * 8, 4, -42), 2.2, 'rust', { col: 0x5a6a5a });
      W.block(0, -6, -55, 60, 22, 22, 'concrete', { col: 0xb8b4a8 }); W.box(0, 16.4, -55, 62, .6, 24, 'paint', { col: 0x5a3a2a });
      for (let i = 0; i < 6; i++) W.box(-25 + i * 10, 8, -66.2, 6, 8, .3, 'glass');
      for (let i = -2; i <= 2; i++) W.cyl(i * 10, 17.5, -50, 2, 2.2, 'paint', { col: 0xe0b020, seg: 14 });
      // switchyard + pylons marching downstream on the east bank
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { W.box(50 + i * 8, 4, -60 - j * 8, .4, 8, .4, 'paint', { col: 0x999999 }); W.cyl(50 + i * 8, 1.5, -64 - j * 8, .8, 3, 'paint', { col: 0x8a9a8a, seg: 10 }); }
      fence(W, 44, -52, 84, -52); fence(W, 44, -84, 84, -84);
      for (let k = 0; k < 6; k++) { const z = -100 - k * 60, x = 60 + (k % 2) * 6; lattice(W, V(x, 0, z), 36, 3, 'paint', 0x9a9a9a, 3); W.box(x, 34, z, 16, .6, .6, 'paint', { col: 0x9a9a9a }); if (k) for (const o of [-7, 0, 7]) W.box(x + o, 31, z + 30, .05, .05, 60, 'paint', { col: 0x222222, collide: false }); }
      // reservoir (upstream) as a pool at y = H - 4
      W.box(0, H - 4.05, 240, 2 * (CW + 10), .1, 470, 'water', { collide: false });
      for (let k = 0; k < 6; k++) W.cyl(-60 + k * 24, H - 3.4, 20, .7, 1.2, 'paint', { col: 0xf06020, seg: 10 }); // log boom floats
      W.box(-60, H - 3.6, 120, 8, 1.4, 4, 'paint', { col: 0xf0f0f0 }); // boat
      // downstream: bridge, river rocks, picnic area
      W.box(0, 8, -250, 54, 1, 8, 'concrete'); for (const s of [-1, 1]) W.box(0, 9.2, -250 + s * 3.8, 54, 1.2, .3, 'concrete'); for (const x of [-14, 14]) W.box(x, 1, -250, 2, 14, 4, 'concrete');
      for (let i = 0; i < 30; i++) P.rock(W, R, -22 + R() * 44, -80 - R() * 340, .6 + R() * 1.6, -3);
      for (let i = 0; i < 4; i++) P.picnic(W, -50 - i * 5, -160, 0); P.van(W, -60, -140, .4, 0x2a5a8a);
      return {
        spawn: { pos: V(20, H + .8, 1.5), yaw: 0 }, pilot: V(26, H + 2.3, 3), water: -1.5, pools: [{ y: H - 4, x0: -CW - 10, x1: CW + 10, z0: 6, z1: 475 }],
        gates: [gate(W, -50, H - 30, -16, 0, 12, 8, 0x22ddff, H - 30), gate(W, 0, 18, -55, Math.PI / 2, 4, 4, 0xff5a1f, 16.7), gate(W, 60, 24, -160, Math.PI / 2, 12, 8), gate(W, 0, 1, -250, 0, 24, 5.5, 0x22ddff, -1.5), gate(W, -40, 30, -120, 0, 8, 8), gate(W, 50, H - 30, -16, 0, 12, 8, 0x22ddff, H - 30), gate(W, 0, H + 2, 60, 0, 10, 6, 0xff5a1f, H - 4)],
      };
    },
  },
  {
    id: 'mall', name: 'ABANDONED MALL', desc: 'A dead two-storey mall: a skylit atrium, frozen escalators, gutted shopfronts, a food court and an empty car park.',
    sky: { top: 0x6a7a90, hor: 0xc8c0b8, sun: [.5, .6, .3], sunCol: 0xfff0dc, sunI: 2.0, fog: 0xb0aca8, fogD: 650, hemi: .9, exposure: 1.05 },
    groundMat: 'asphalt', outerMat: 'grass', bounds: 520,
    build(W) {
      const R = RNG(2505), MW = 180, MD = 84, FH = 6, H = 12;
      ground(W, 0, -40, 440, 340, 'asphalt'); ground(W, 0, 0, MW, MD, 'concrete', .03);
      // outer walls with entrances
      const ent = [{ u0: MW / 2 - 8, u1: MW / 2 + 8, y0: 0, y1: 4.5 }];
      wall(W, -MW / 2, -MD / 2, MW / 2, -MD / 2, H, .5, 'plaster', [...ent, { u0: 20, u1: 30, y0: 7, y1: 10 }, { u0: 150, u1: 160, y0: 7, y1: 10 }]);
      wall(W, MW / 2, MD / 2, -MW / 2, MD / 2, H, .5, 'plaster', [...ent, { u0: 30, u1: 36, y0: 0, y1: 4 }]);
      wall(W, -MW / 2, MD / 2, -MW / 2, -MD / 2, H, .5, 'plaster', [{ u0: MD / 2 - 6, u1: MD / 2 + 6, y0: 0, y1: 4.5 }]);
      wall(W, MW / 2, -MD / 2, MW / 2, MD / 2, H, .5, 'plaster', [{ u0: MD / 2 - 6, u1: MD / 2 + 6, y0: 0, y1: 4.5 }]);
      for (const s of [-1, 1]) { W.box(0, 5, s * (MD / 2 + 3), 24, .4, 6, 'paint', { col: 0x2a2a2a }); W.box(0, H + 2, s * (MD / 2 + .3), 30, 4, .4, 'paint', { col: 0xc02a4a }); }
      // upper floor with a long atrium void down the middle (corridor 24 wide), shops 30 deep each side
      const AW = 24, SD = (MD - AW) / 2;
      for (const s of [-1, 1]) slab(W, R, 0, FH, s * (AW / 2 + SD / 2), MW - 1, SD - .5, .4, 'concrete', .03, 10);
      for (const s of [-1, 1]) { W.box(0, FH + .7, s * AW / 2, MW - 30, 1, .1, 'glass'); for (const x of [-60, 0, 60]) W.box(x, FH + 1.6, s * AW / 2, 14, .1, .3, 'paint', { col: 0x888888, collide: false }); }
      for (const s of [-1, 1]) for (let k = -1; k <= 1; k++) W.box(k * 60, FH, 0, 4, .4, AW, 'concrete'); // bridges across atrium
      // shopfronts: partitions every 15 m with open fronts, roll shutters part-down
      for (const f of [0, FH]) for (const s of [-1, 1]) for (let x = -MW / 2 + 15; x < MW / 2; x += 15) {
        W.box(x, f + FH / 2, s * (AW / 2 + SD / 2 + 1), .3, FH - .4, SD - 2, 'plaster', { col: 0xd8d4cc });
        const sx = x - 7.5, sh = R(); W.box(sx, f + FH - .6, s * (AW / 2 + 1), 15, 1.2, .3, 'paint', { col: CCOL[Math.floor(R() * CCOL.length)] });
        if (sh < .3) W.box(sx, f + FH - 1.2 - 1.5, s * (AW / 2 + 1.2), 14, 3, .08, 'corrugated', { col: 0x9a9a9a });
        if (R() < .5) for (let k = 0; k < 3; k++) W.block(sx - 4 + k * 4, f, s * (AW / 2 + 8 + R() * 10), 2, 1.4, 1, 'wood');
      }
      // escalators (sloped, frozen) in the atrium
      for (const [x, d] of [[-30, 1], [30, -1]]) { W.box(x, FH / 2, -4 * d, 2.4, .5, 14, 'paint', { rx: d * Math.atan2(FH, 12), col: 0x8a8a8a }); W.box(x + 1.4, FH / 2 + .8, -4 * d, .2, 1, 14, 'glass', { rx: d * Math.atan2(FH, 12) }); W.box(x - 1.4, FH / 2 + .8, -4 * d, .2, 1, 14, 'glass', { rx: d * Math.atan2(FH, 12) }); }
      // fountain + planters + kiosk
      W.cyl(0, .4, 0, 6, .8, 'concrete', { seg: 24 }); W.cyl(0, .5, 0, 5.5, .05, 'water', { seg: 24, collide: false }); W.cyl(0, 2.5, 0, .6, 4, 'concrete');
      for (const x of [-70, -45, 45, 70]) { W.box(x, .5, 0, 3, 1, 3, 'concrete'); tree(W, R, x, 0, .45); }
      // food court at the east end
      for (let i = 0; i < 24; i++) { const x = 60 + (i % 6) * 4, z = -8 + Math.floor(i / 6) * 5; W.cyl(x, .75, z, .6, .08, 'paint', { col: 0xe8e8e0, seg: 12 }); W.cyl(x, .37, z, .06, .75, 'paint', { col: 0x444444, seg: 6, collide: false }); }
      // roof: solid over the shops, skylight frames over the atrium with broken panes
      for (const s of [-1, 1]) slab(W, R, 0, H, s * (AW / 2 + SD / 2), MW, SD, .4, 'concrete', .06, 12);
      for (let x = -MW / 2; x <= MW / 2; x += 6) W.box(x, H + 1.6, 0, .25, .25, AW, 'paint', { col: 0x5a5a5a });
      for (const s of [-1, 1]) W.box(0, H + .8, s * AW / 2, MW, 1.6, .3, 'paint', { col: 0x5a5a5a });
      for (let x = -MW / 2 + 3; x < MW / 2; x += 6) if (R() < .35) W.box(x, H + 1.65, 0, 5.6, .05, AW - .4, 'glass', { collide: true });
      for (let i = 0; i < 5; i++) P.hvac(W, -70 + i * 35, H + .2, 26); P.roofTank(W, 80, H + .2, -28);
      // trash, rubble, puddles inside
      for (let i = 0; i < 6; i++) { const x = -80 + R() * 160, z = -8 + R() * 16; if (Math.abs(x) < 10) continue; P.puddle(W, x, z, 1.5 + R() * 2); }
      rubble(W, R, -50, 8, 5, 10);
      // car park: bays, light poles, abandoned cars, carts, sign pylon
      for (let r = 0; r < 5; r++) for (let k = -14; k <= 14; k++) { const z = -70 - r * 22; W.box(k * 5.5, .04, z, .15, .02, 5, 'paint', { col: 0xf0f0f0, collide: false }); if (R() < .22) car(W, R, k * 5.5 + 2.75, 0, z, 0); }
      for (let r = 0; r < 3; r++) for (let k = -3; k <= 3; k++) lightPole(W, k * 30, -81 - r * 44, 10);
      for (let i = 0; i < 14; i++) { const x = -90 + R() * 180, z = -60 - R() * 120; W.box(x, .5, z, .6, 1, 1, 'paint', { col: 0xb0b0b8, ry: R() * 3, collide: false }); }
      W.box(-150, 10, -60, 1.6, 20, 1.6, 'concrete'); W.box(-150, 18, -60, 8, 6, 1.2, 'paint', { col: 0xc02a4a });
      for (let i = 0; i < 4; i++) P.dumpster(W, 92, -20 + i * 6, Math.PI / 2, 0x3a5a3a);
      P.semi(W, 110, 20, 0, CCOL[2]); W.block(96, 0, 20, 4, 1.4, 14, 'concrete');
      for (let i = 0; i < 50; i++) { const x = -210 + R() * 420, z = 60 + R() * 70; P.bush(W, R, x, z, .7 + R()); if (R() < .4) tree(W, R, x + 3, z + 2, .7); }
      P.billboard(W, 150, -150, .6, 10, 0x2a5aa8);
      return {
        spawn: { pos: V(0, .2, -60), yaw: Math.PI }, pilot: V(4, 1.7, -62),
        gates: [gate(W, 0, .3, -MD / 2, 0, 12, 4), gate(W, -60, 1, 0, Math.PI / 2, 6, 3.6), gate(W, -30, 7, 6, 0, 4, 3, 0x22ddff, FH), gate(W, 60, 7.5, 0, Math.PI / 2, 4, 3.2, 0xff5a1f, FH), gate(W, 87, 1, 0, Math.PI / 2, 8, 3.4), gate(W, 0, H + 3, 0, Math.PI / 2, 10, 6, 0x22ddff, H + 1.8), gate(W, -150, 1, -60, 0, 6, 6)],
      };
    },
  },
];
MAPS.push(...NEW);
