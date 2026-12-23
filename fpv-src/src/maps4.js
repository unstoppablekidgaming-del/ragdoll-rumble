// Four more maps: desert ghost town, ski resort, tropical island, abandoned prison.
import { MAPS, RNG, V, wall, shell, slab, CCOL, tree, car, fence, lattice, truss, rubble, hpipe, gate, lightPole, ground, pallet, barrel } from './maps.js';
import * as P from './props.js';

function palm(W, R, x, z, s = 1, y = 0) {
  const h = (7 + R() * 5) * s, lean = (R() - .5) * .5, a = R() * 6.28;
  const tx = x + Math.cos(a) * lean * h * .5, tz = z + Math.sin(a) * lean * h * .5;
  W.beam(V(x, y, z), V(tx, y + h, tz), .32 * s, 'wood', { col: 0x9a8060 });
  for (let k = 0; k < 7; k++) { const b = k / 7 * 6.28 + R() * .3; W.box(tx + Math.cos(b) * 2 * s, y + h - .4 * s, tz + Math.sin(b) * 2 * s, 4.2 * s, .12, 1 * s, 'grass', { ry: -b, rz: -.35, col: 0x6a9a4a, collide: false }); }
}
function pine(W, R, x, z, s = 1, y = 0) { // snowy pine
  const h = (8 + R() * 7) * s; W.cyl(x, y + h * .2, z, .25 * s, h * .4, 'wood', { col: 0x7a6050, seg: 7 });
  for (let k = 0; k < 4; k++) { const r = (2.8 - k * .6) * s; W.cyl(x, y + h * (.3 + k * .18), z, r, h * .28, 'grass', { r2: .1, seg: 9, col: 0x3a5a40, collide: k < 2 }); W.cyl(x, y + h * (.3 + k * .18) + h * .05, z, r * .8, h * .14, 'snow', { r2: .1, seg: 9, collide: false }); }
}
function cactus(W, x, z, h = 4) { W.cyl(x, h / 2, z, .3, h, 'grass', { col: 0x5a7a40, seg: 8 }); W.cyl(x + .7, h * .55, z, .2, h * .35, 'grass', { col: 0x5a7a40, seg: 8 }); W.box(x + .4, h * .4, z, .7, .3, .3, 'grass', { col: 0x5a7a40 }); }
function hut(W, x, z, ry, col) { // western false-front building
  const c = Math.cos(ry), s = Math.sin(ry);
  W.block(x, 0, z, 9, 5, 12, 'wood', { ry, col });
  W.box(x - s * 6.2, 4.8, z - c * 6.2, 9, 3.6, .3, 'wood', { ry, col }); // false front
  W.box(x - s * 7.4, 3, z - c * 7.4, 9, .2, 2.4, 'wood', { ry, col: 0x6a5040 }); // porch roof
  for (const k of [-1, 1]) W.box(x - s * 8.4 + c * k * 4.2, 1.5, z - c * 8.4 - s * k * 4.2, .2, 3, .2, 'wood', { ry });
}

const NEW = [
  {
    id: 'ghosttown', name: 'DESERT GHOST TOWN', desc: 'A dusty western main street, a collapsed mine, a water tower, an old railway trestle and red mesas.',
    sky: { top: 0x4a7ad0, hor: 0xf0d8b0, sun: [.5, .55, .4], sunCol: 0xfff0d0, sunI: 3.2, fog: 0xe8d0b0, fogD: 900, hemi: 1.0, exposure: .95 },
    groundMat: 'sand', outerMat: 'sand', bounds: 560,
    build(W) {
      const R = RNG(3101);
      ground(W, 0, 0, 900, 900, 'sand');
      ground(W, 0, 0, 16, 300, 'dirt', .02);
      // main street: false-front buildings both sides
      const cols = [0xc8a888, 0xb89070, 0xd8c0a0, 0xa88868, 0xc89878];
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const z = -105 + i * 30 + (R() - .5) * 4; if (R() < .15) { rubble(W, R, s * 16, z, 6, 10, 'wood'); continue; } hut(W, s * 16, z, s > 0 ? -Math.PI / 2 : Math.PI / 2, cols[(i + (s > 0)) % 5]); }
      // saloon (2 storey) + church
      shell(W, R, -18, 110, 16, 14, 9, { mat: 'wood', floors: 2, fh: 4.5, roofHoles: .25, doors: [{ side: 3, u0: 5, u1: 9, y0: 0, y1: 3 }] });
      W.block(26, 0, 120, 12, 8, 20, 'plaster', { col: 0xe8dcc8, plain: true }); W.block(26, 8, 108, 5, 10, 5, 'plaster', { col: 0xe8dcc8, plain: true }); W.box(26, 19.5, 108, .4, 3, .4, 'wood'); W.box(26, 20, 108, 1.8, .35, .35, 'wood');
      // water tower + windmill pump
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) W.beam(V(40 + a * 3.5, 0, -40 + b * 3.5), V(40 + a * 2.5, 12, -40 + b * 2.5), .3, 'wood');
      W.cyl(40, 15, -40, 4, 6, 'wood', { col: 0x8a6a50 }); W.cyl(40, 18.4, -40, 4.3, 1, 'rust', { r2: .5, col: 0x6a4a3a });
      lattice(W, V(-50, 0, -60), 14, 1.6, 'rust', 0x7a6050, 2); for (let k = 0; k < 12; k++) W.box(-50, 14.5, -60.9, .25, 3.5, .05, 'rust', { rz: k / 12 * 6.28, collide: false });
      // railway trestle across a dry wash
      ground(W, 120, 0, 60, 900, 'gravel', .01);
      for (let z = -300; z <= 300; z += 10) { const h = 10 + Math.max(0, 14 - Math.abs(z) / 12); for (const s of [-1, 1]) W.beam(V(120 + s * 3, 0, z), V(120 + s * 1.5, h, z), .35, 'wood', { col: 0x6a5040 }); W.box(120, h, z, 4.6, .4, .4, 'wood', { col: 0x6a5040 }); W.box(120, h - 5, z, 5.4, .3, .3, 'wood', { col: 0x6a5040 }); if (z < 300) W.box(120, h + .4, z + 5, 3.6, .3, 10, 'wood', { col: 0x5a4030 }); }
      for (let i = 0; i < 4; i++) P.trainWagon(W, 120, 18.2 + .4, -40 + i * 15.5, 0, [0x5a3020, 0x6a4a3a, 0x7a5a3a, 0x4a3a2a][i]);
      // collapsed mine entrance in a mesa + mine carts on rails
      W.block(-170, 0, 140, 120, 45, 80, 'rock', { col: 0xc8805a }); W.block(-150, 45, 150, 70, 14, 50, 'rock', { col: 0xb87050 });
      W.block(-109, 0, 110, 4, 6, 8, 'rock', { col: 0x3a2a20 }); // dark mine mouth
      for (const s of [-1, 1]) W.box(-108, 3, 110 + s * 3.5, .4, 6, .4, 'wood'); W.box(-108, 6, 110, .4, .4, 7.6, 'wood');
      P.rails(W, -108, 110, -40, 80); for (let i = 0; i < 3; i++) W.block(-90 + i * 14, .4, 102 - i * 6, 2, 1.4, 1.4, 'rust', { ry: .4 });
      // mesas on the horizon (layered)
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + .3, d = 300 + R() * 120, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x - 120) < 30) continue; const w = 50 + R() * 60, h = 30 + R() * 60; W.block(x, 0, z, w, h, w * .8, 'rock', { col: 0xc87850, ry: R() }); W.block(x, h, z, w * .7, h * .25, w * .55, 'rock', { col: 0xd89060, ry: R() }); }
      // desert life
      for (let i = 0; i < 90; i++) { const x = -420 + R() * 840, z = -420 + R() * 840; if (Math.abs(x) < 30 && Math.abs(z) < 150) continue; R() < .5 ? cactus(W, x, z, 3 + R() * 4) : P.rock(W, R, x, z, .6 + R() * 2); }
      for (let i = 0; i < 6; i++) P.wreck(W, R, -60 + R() * 120, -160 + R() * 40);
      P.poleLine(W, [[-8, -200], [-8, -140], [-8, -80], [-8, -20], [-8, 40], [-8, 100], [-8, 160]], 8);
      return {
        spawn: { pos: V(0, .2, -150), yaw: Math.PI }, pilot: V(4, 1.7, -152),
        gates: [gate(W, 0, 1, -110, 0, 6, 4), gate(W, 0, 6, -20, 0, 10, 4.5, 0x22ddff), gate(W, 40, 1, -40, 0, 4.4, 10), gate(W, 120, 2, 0, Math.PI / 2, 4.5, 5.8), gate(W, 120, 27.2, 60, 0, 3.6, 3), gate(W, -108, .4, 110, Math.PI / 2, 6, 5.2, 0xff5a1f), gate(W, 26, 20.8, 108, 0, 4, 3, 0x22ddff, 18.4), gate(W, 0, 1, 90, 0, 6, 4)],
      };
    },
  },
  {
    id: 'ski', name: 'SKI RESORT', desc: 'Snowy mountain slopes, a chairlift on pylons, a gondola station, a big ski jump, chalets and pine forest.',
    sky: { top: 0x3a6ab8, hor: 0xd8e4f0, sun: [.4, .45, -.6], sunCol: 0xfff8f0, sunI: 2.8, fog: 0xdce6f0, fogD: 800, hemi: 1.1, exposure: .85 },
    groundMat: 'snow', outerMat: 'snow', bounds: 560,
    build(W) {
      const R = RNG(3202);
      ground(W, 0, 0, 900, 900, 'snow');
      // mountain slope: big tilted snow slabs stepping up to the north
      for (let k = 0; k < 7; k++) { const z = 80 + k * 50, y0 = k * 18; W.box(0, y0 + 9, z + 25, 700, 18, 54, 'snow', { rx: -.0, col: 0xffffff }); W.box(0, y0 + 18.2, z + 25, 700, .6, 54, 'snow', { rx: .3, collide: false }); }
      for (let i = 0; i < 6; i++) { const x = -330 + i * 130; W.block(x, 0, 460, 120, 160 + R() * 120, 90, 'rock', { col: 0xa8a8b0, ry: R() * .4 }); W.block(x, 0, 445, 110, 120 + R() * 60, 70, 'snow', { ry: R() * .3 }); }
      // chairlift: pylons climbing the slope, cable, chairs
      for (let k = 0; k < 8; k++) { const z = 40 + k * 45, base = Math.max(0, Math.floor((z - 80) / 50 + 1)) * 18, x = -60; W.box(x, base + 7, z, .7, 14, .7, 'paint', { col: 0x5a5a5a }); W.box(x, base + 14, z, 7, .4, .4, 'paint', { col: 0x5a5a5a });
        if (k) for (const s of [-1, 1]) { const zp = z - 45, bp = Math.max(0, Math.floor((zp - 80) / 50 + 1)) * 18; W.beam(V(x + s * 3.3, bp + 13.8, zp), V(x + s * 3.3, base + 13.8, z), .05, 'paint', { col: 0x222222, collide: false }); const m = .5; W.box(x + s * 3.3, (bp + base) / 2 + 11.5, (zp + z) / 2, 1.6, .3, .7, 'paint', { col: s > 0 ? 0xd02020 : 0x2050d0 }); W.box(x + s * 3.3, (bp + base) / 2 + 12.8, (zp + z) / 2, .05, 2.4 * m, .05, 'paint', { col: 0x444444, collide: false }); } }
      // base station + lodge + chalets
      W.block(-60, 0, 20, 16, 5, 12, 'wood', { col: 0x8a5a3a }); W.box(-60, 6.2, 20, 18, .5, 14, 'paint', { col: 0x3a3a3a, rx: .15 });
      shell(W, R, 30, 10, 36, 18, 10, { mat: 'wood', floors: 2, fh: 5, roofHoles: 0, doors: [{ side: 0, u0: 16, u1: 20, y0: 0, y1: 3.2 }] });
      for (const s of [-1, 1]) W.box(30, 11.5, 10 + s * 4.6, 38, .4, 10, 'snow', { rx: s * .45 });
      for (let i = 0; i < 10; i++) { const x = -200 + i * 40 + R() * 10, z = -60 - R() * 80; W.block(x, 0, z, 8, 5, 8, 'wood', { col: [0x8a5a3a, 0x7a4a30, 0x9a6a4a][i % 3], ry: R() * .5 }); for (const s of [-1, 1]) W.box(x, 6.3, z + s * 2.2, 9, .3, 5, 'snow', { rx: s * .5 }); }
      // ski jump: inrun on a tower + landing hill
      W.beam(V(150, 0, 220), V(150, 70, 300), 3, 'concrete', { col: 0xd0d0d0 });
      W.beam(V(150, 70, 300), V(150, 30, 210), 4, 'snow', { col: 0xffffff }); W.box(150, 70, 304, 6, 6, 6, 'paint', { col: 0xc02020 });
      W.beam(V(150, 25, 200), V(150, 0, 120), 14, 'snow', {});
      // pine forest & snowmobiles & signs & cannons
      for (let i = 0; i < 260; i++) { const x = -420 + R() * 840, z = -400 + R() * 420; if (Math.abs(x + 60) < 12 && z > 0) continue; if (Math.abs(x - 30) < 30 && Math.abs(z - 10) < 20) continue; if (Math.hypot(x, z + 80) < 15) continue; pine(W, R, x, z, .7 + R() * .6); }
      for (let i = 0; i < 6; i++) W.block(10 + i * 4, .2, -30, 1.2, 1, 2.6, 'paint', { col: CCOL[i % CCOL.length] });
      for (let i = 0; i < 8; i++) { const x = -150 + i * 40, z = 75; W.box(x, 2, z, .3, 4, .3, 'paint', { col: 0x444444 }); W.cyl(x, 4.3, z + .6, .5, 1.6, 'paint', { col: 0xe8e8e8, rx: 1.2, seg: 10 }); }
      for (let i = 0; i < 30; i++) W.box(-120 + i * 8, .9, 60, .1, 1.8, .1, 'plastic', { col: i % 2 ? 0xd02020 : 0x2050d0, collide: false });
      return {
        spawn: { pos: V(0, .2, -80), yaw: Math.PI }, pilot: V(4, 1.7, -82),
        gates: [gate(W, -60, 3, 20, 0, 6, 4, 0xff5a1f, 0), gate(W, -60, 26, 180, 0, 5, 8, 0x22ddff, 18), gate(W, 30, 1, 1, 0, 3.6, 2.2), gate(W, 150, 40, 220, 0, 10, 8), gate(W, 150, 72, 300, 0, 8, 6, 0x22ddff, 70), gate(W, 150, 6, 140, 0, 14, 6), gate(W, -100, 1, -60, Math.PI / 2, 6, 5)],
      };
    },
  },
  {
    id: 'island', name: 'TROPICAL ISLAND', desc: 'White beaches and palm trees, a long wooden pier, a lighthouse, beach huts, a shipwreck and a jungle hill.',
    sky: { top: 0x2a7ad8, hor: 0xc8ecf8, sun: [.35, .7, .45], sunCol: 0xfff8e0, sunI: 3.2, fog: 0xc8e4f0, fogD: 1000, hemi: 1.05, exposure: .95 },
    groundMat: 'sand', outerMat: 'water', bounds: 560, groundY: -8, water: -1,
    build(W) {
      const R = RNG(3303);
      W.groundY = -8;
      // island built from stacked discs: beach ring + grass interior + jungle hill
      W.cyl(0, -4.5, 0, 230, 7, 'sand', { seg: 40, r2: 220, ts: 6 });
      W.cyl(0, -.5, 0, 222, 1, 'sand', { seg: 40, r2: 200 });
      W.cyl(-20, .3, 30, 160, .6, 'grass', { seg: 36, r2: 150 });
      for (let k = 0; k < 6; k++) W.cyl(-40, 1 + k * 7, 60, 90 - k * 14, 7, k > 3 ? 'rock' : 'grass', { seg: 24, r2: 90 - k * 14 - 12, col: k > 3 ? 0x8a8a7a : 0x6a8a4a });
      // palms all around the beach and jungle on the hill
      for (let i = 0; i < 120; i++) { const a = R() * 6.28, d = 150 + R() * 50; palm(W, R, Math.cos(a) * d, Math.sin(a) * d, .8 + R() * .5); }
      for (let i = 0; i < 160; i++) { const a = R() * 6.28, d = R() * 85, x = -40 + Math.cos(a) * d, z = 60 + Math.sin(a) * d, y = Math.max(0, (1 - d / 90) * 40); R() < .6 ? palm(W, R, x, z, .7 + R() * .4, y) : P.bush(W, R, x, z, 1 + R() * 1.4); }
      // long pier to the south + boats
      for (let z = -200; z >= -330; z -= 4) { W.box(0, 1.2, z, 5, .3, 4.1, 'wood'); if (z % 12 === 0) for (const s of [-1, 1]) W.cyl(s * 2.3, -2, z, .2, 6.6, 'wood', { seg: 6 }); }
      W.block(0, 1.35, -326, 10, 3, 8, 'wood', { col: 0xb0d8e8 });
      for (let i = 0; i < 5; i++) { const x = (i % 2 ? 1 : -1) * (8 + R() * 6), z = -230 - i * 22; W.box(x, -.6, z, 3, 1.6, 8, 'paint', { col: [0xf0f0f0, 0x2a7ad0, 0xe8c020][i % 3] }); W.cyl(x, 4, z, .08, 8, 'paint', { col: 0xeeeeee, seg: 6, collide: false }); }
      // lighthouse on rocks
      W.cyl(190, -2, 120, 16, 8, 'rock', { seg: 14, r2: 10 }); W.cyl(190, 14, 120, 4, 26, 'plaster', { r2: 3, seg: 16, col: 0xf4f4f0 });
      for (let k = 0; k < 4; k++) W.cyl(190, 4 + k * 6, 120, 4.05 - k * .25, 2.4, 'paint', { seg: 16, col: 0xd02020, collide: false });
      W.cyl(190, 28.5, 120, 3.4, 3, 'glass', { seg: 12 }); W.cyl(190, 30.5, 120, 3.8, 1.2, 'paint', { r2: .4, col: 0xd02020, seg: 12 });
      // beach huts, loungers, umbrellas, volleyball net, bar
      for (let i = 0; i < 8; i++) { const a = -2.2 + i * .14, x = Math.cos(a) * 180, z = Math.sin(a) * 180; W.block(x, 0, z, 5, 3, 5, 'wood', { ry: -a }); W.box(x, 3.6, z, 6.5, .3, 6.5, 'grass', { ry: -a + .785, col: 0xc8b070 }); }
      for (let i = 0; i < 20; i++) { const a = -1.4 + i * .05, x = Math.cos(a) * 195, z = Math.sin(a) * 195; W.box(x, .25, z, .7, .3, 1.9, 'plastic', { ry: -a, col: 0xffffff }); if (i % 2) { W.cyl(x + 1, 1.3, z, .04, 2.6, 'paint', { seg: 6, collide: false, col: 0xdddddd }); W.cyl(x + 1, 2.6, z, 1.4, .4, 'plastic', { r2: .1, seg: 10, col: CCOL[i % CCOL.length], collide: false }); } }
      for (const s of [-1, 1]) W.box(60 + s * 5, 1.2, -170, .1, 2.4, .1, 'paint', { col: 0xffffff }); W.box(60, 2.1, -170, 10, 1, .02, 'plastic', { col: 0xffffff, collide: false });
      // shipwreck on the reef
      W.box(-260, -1, -120, 10, 6, 40, 'rust', { rz: .35, ry: .6, col: 0x6a4a3a }); W.box(-258, 3, -118, 4, 8, 6, 'rust', { rz: .35, ry: .6 }); W.cyl(-262, 6, -112, .5, 14, 'wood', { rz: .6, seg: 6 });
      // jetty helipad + radio mast on the hill top
      W.cyl(-40, 43, 60, 8, .6, 'concrete', { seg: 20 }); lattice(W, V(-30, 43, 66), 22, 1.4, 'paint', 0xe8e8e8, 2);
      return {
        spawn: { pos: V(0, 1.6, -205), yaw: Math.PI }, pilot: V(3, 3, -207), water: -1,
        gates: [gate(W, 0, 2, -260, 0, 4, 3, 0xff5a1f, 1.35), gate(W, 60, 3.2, -170, 0, 8, 3), gate(W, 190, 33, 120, 0, 6, 5, 0x22ddff, 31), gate(W, 120, 6, 60, Math.PI / 2, 8, 6), gate(W, -40, 46, 60, 0, 8, 6, 0x22ddff, 43.3), gate(W, -260, 6, -120, 0, 10, 6), gate(W, -120, 2, -150, Math.PI / 2, 6, 4)],
      };
    },
  },
  {
    id: 'prison', name: 'ABANDONED PRISON', desc: 'A rotting cell block with three tiers of walkways, guard towers, razor-wire walls, a yard and an exercise cage.',
    sky: { top: 0x5a6a80, hor: 0xb8b8b0, sun: [-.5, .5, .5], sunCol: 0xfff0d8, sunI: 2.0, fog: 0xa8aaa8, fogD: 620, hemi: .85, exposure: 1.05 },
    groundMat: 'concrete', outerMat: 'grass', bounds: 520,
    build(W) {
      const R = RNG(3404);
      ground(W, 0, 0, 260, 220, 'concrete'); ground(W, 60, 50, 80, 60, 'dirt', .02);
      // perimeter wall + guard towers + razor wire
      for (const [a, b, c, d] of [[-125, -105, 125, -105], [125, -105, 125, 105], [125, 105, -125, 105], [-125, 105, -125, -105]]) wall(W, a, b, c, d, 7, 1, 'concrete', [], 0, { col: 0xb8b4ac });
      for (const [x, z] of [[-125, -105], [125, -105], [125, 105], [-125, 105]]) { W.block(x, 0, z, 5, 12, 5, 'concrete'); W.block(x, 12, z, 7, 3.4, 7, 'glass'); W.box(x, 15.7, z, 8, .4, 8, 'concrete'); lightPole(W, x + 3, z + 3, 17); }
      for (let x = -124; x <= 124; x += 2) for (const z of [-105, 105]) W.cyl(x, 7.6, z, .45, .05, 'rust', { rx: Math.PI / 2, ry: Math.PI / 2, seg: 8, open: true, collide: false });
      // cell block: long hall with 3 tiers of cells along both sides and walkways in the middle void
      const L = 120, D = 28, H = 14;
      shell(W, R, -20, -40, L, D, H, { mat: 'brick', floors: 1, fh: H, ww: 1.2, wg: 4, sill: 9, wh: 2.4, roofHoles: .15, solidFloors: 1, doors: [{ side: 2, u0: 11, u1: 17, y0: 0, y1: 5 }, { side: 3, u0: 11, u1: 17, y0: 0, y1: 5 }] });
      for (let tier = 0; tier < 3; tier++) for (const s of [-1, 1]) {
        const y = tier * 4.4, zc = -40 + s * 10;
        W.box(-20, y + 4.4, zc, L - 1, .3, 7.5, 'concrete'); // cell ceilings / next floor
        for (let x = -78; x <= 38; x += 3.5) W.box(x, y + 2.2, zc, .2, 4.4, 7.5, 'concrete', { col: 0xc8c4bc }); // cell walls
        for (let x = -78; x <= 38; x += .5) if ((x * 2) % 7 !== 0) W.box(x, y + 2.2, -40 + s * 6.2, .06, 4.4, .06, 'rust', { col: 0x5a5a5a, collide: false }); // bars
        if (tier) { W.box(-20, y + .1, -40 + s * 4.9, L - 1, .2, 2.4, 'rust', { col: 0x6a6a6a }); W.box(-20, y + 1.1, -40 + s * 3.7, L - 1, .08, .08, 'rust', { col: 0x8a8a3a }); }
      }
      for (let tier = 1; tier < 3; tier++) for (const x of [-60, -20, 20]) W.box(x, tier * 4.4 + .1, -40, 2, .2, 7.4, 'rust', { col: 0x6a6a6a }); // bridges
      for (const x of [-79, 39]) for (let k = 0; k < 5; k++) W.box(x, k * 2.2 + 1, -40 + (k - 2) * 1.6, 2, .2, 1.4, 'rust', { col: 0x6a6a6a }); // stairs
      // safety netting + hanging lights
      W.box(-20, 4.6, -40, L - 2, .03, 2, 'rust', { col: 0x4a4a4a, collide: false });
      for (let x = -70; x <= 30; x += 16) { W.box(x, H - 2, -40, .04, 3.6, .04, 'paint', { col: 0x222222, collide: false }); W.box(x, H - 3.9, -40, .9, .3, .9, 'light', { collide: false }); }
      // admin block, chapel, yard cage, basketball court, buses
      shell(W, R, 70, -60, 36, 20, 9, { mat: 'plaster', floors: 2, fh: 4.5, roofHoles: .2, doors: [{ side: 2, u0: 8, u1: 12, y0: 0, y1: 3 }] });
      for (const [a, b, c, d] of [[30, 25, 95, 25], [95, 25, 95, 80], [95, 80, 30, 80]]) fence(W, a, b, c, d, 5);
      for (const s of [-1, 1]) { W.box(62 + s * 26, 2, 52, .2, 4, .2, 'paint', { col: 0x888888 }); W.box(62 + s * 25.4, 3.2, 52, .1, .9, 1.8, 'paint', { col: 0xffffff }); W.cyl(62 + s * 24.8, 3.05, 52, .23, .04, 'rust', { open: true, col: 0xd06020, collide: false }); }
      for (let i = 0; i < 6; i++) { W.box(40 + i * 4, .4, 30, 2, .1, .6, 'wood'); P.bench(W, 40 + i * 4, 32, 0); }
      P.bus(W, -90, 60, .3, 0xd8d8d0); P.bus(W, -70, 70, .1, 0xd8d8d0); P.van(W, -100, 30, 1.2, 0x2a3a5a);
      P.graffiti(W, R, -60, 1.6, -54.3, 0, 6); P.graffiti(W, R, 0, 1.6, -25.7, Math.PI, 6);
      for (let i = 0; i < 25; i++) P.bush(W, R, -120 + R() * 240, -100 + R() * 200, .6 + R() * .8);
      for (let i = 0; i < 70; i++) { const a = R() * 6.28, d = 150 + R() * 200; tree(W, R, Math.cos(a) * d, Math.sin(a) * d, .8 + R() * .5); }
      P.poleLine(W, [[-200, -130], [-120, -130], [-40, -130], [40, -130], [120, -130], [200, -130]], 10);
      return {
        spawn: { pos: V(-100, .2, -80), yaw: -Math.PI / 2 }, pilot: V(-104, 1.7, -78),
        gates: [gate(W, -80, .3, -40, Math.PI / 2, 5, 4.6, 0xff5a1f), gate(W, -40, 5.5, -40, Math.PI / 2, 2.6, 2.8, 0x22ddff, 4.5), gate(W, 0, 9.9, -40, Math.PI / 2, 2.6, 2.8, 0x22ddff, 8.9), gate(W, 39.5, .3, -40, Math.PI / 2, 5, 4.6), gate(W, 62, 6, 52, 0, 6, 4), gate(W, 125, 16.5, 105, 0, 6, 4, 0xff5a1f, 16), gate(W, 70, 9.8, -60, 0, 8, 4, 0x22ddff, 9.4)],
      };
    },
  },
];
MAPS.push(...NEW);
