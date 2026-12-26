// Extra detail for every map: run after the base build. Props avoid spawn, pilot and race gates.
import { RNG, V, CCOL, tree, car, container, pallet, barrel, crate, rubble, hpipe, fence, lightPole, lattice, truss, shell, slab, wall, ground, gate } from './maps.js';
import * as P from './props.js';

function guard(info) {
  const pts = [info.spawn.pos, info.pilot, ...(info.gates || [])];
  return (x, z, r = 7) => pts.every(p => Math.hypot(p.x - x, p.z - z) > r);
}
// scatter n items in rect [x0,x1]x[z0,z1] calling fn(x,z,R)
function scatter(R, ok, n, x0, x1, z0, z1, fn, r = 7) { let k = 0, tries = 0; while (k < n && tries++ < n * 8) { const x = x0 + R() * (x1 - x0), z = z0 + R() * (z1 - z0); if (!ok(x, z, r)) continue; fn(x, z, R); k++; } }

export const EXTRAS = {
  factory(W, info) {
    const R = RNG(1101), ok = guard(info);
    // pallet racking + forklifts inside the hall
    for (let i = 0; i < 4; i++) P.rack(W, -62 + i * 4.5, -20, 0, 16, 4, 0, R);
    P.forklift(W, -40, -12, .6); P.forklift(W, 30, 20, 2.2); P.forklift(W, 90, 30, 1);
    // mezzanine office inside hall (fly underneath / through)
    W.box(48, 4, -22, 20, .25, 16, 'concrete'); for (const [a, b] of [[38, -30], [58, -30], [38, -14], [58, -14]]) W.box(a, 2, b, .3, 4, .3, 'rust');
    wall(W, 38, -14, 58, -14, 3, .15, 'plaster', [{ u0: 3, u1: 5, y0: 4.1, y1: 6.2 }, { u0: 8, u1: 12, y0: 5, y1: 6.5 }, { u0: 14, u1: 18, y0: 5, y1: 6.5 }], 4.1);
    // overhead ducts and hanging chains
    for (const z of [-28, 28]) hpipe(W, 0, 14, z, 130, .5, Math.PI / 2, 0x8a8a8a);
    for (let x = -50; x <= 50; x += 20) W.box(x, 11, 8, .05, 8, .05, 'rust', { collide: false });
    // fallen roof sections + rubble + puddles inside
    for (let i = 0; i < 5; i++) { const x = -55 + i * 26 + R() * 6, z = -10 + R() * 20; if (!ok(x, z)) continue; W.box(x, 1.2, z, 12, .2, 8, 'corrugated', { rx: .25 + R() * .3, rz: (R() - .5) * .3, col: 0xc8c0b0 }); rubble(W, R, x, z, 4, 8); P.puddle(W, x + 6, z + 3, 2.5); }
    // graffiti on the hall walls
    for (let x = -60; x < 60; x += 14) { P.graffiti(W, R, x, 1.6, -32.25, 0, 5); if (R() > .4) P.graffiti(W, R, x + 7, 1.6, 32.25, Math.PI, 5); }
    // rail siding into the east door with wagons
    P.rails(W, 70, 0, 220, 0); P.trainWagon(W, 110, .2, 0, Math.PI / 2); P.trainWagon(W, 128, .2, 0, Math.PI / 2, 0x3a4a6a); P.trainWagon(W, 160, .2, 0, Math.PI / 2, 0x5a5a5a);
    // yard clutter
    scatter(R, ok, 10, -180, 180, -160, -60, (x, z) => P.dumpster(W, x, z, R() * 3));
    scatter(R, ok, 14, -180, 180, 40, 160, (x, z) => P.tires(W, x, z, 3 + Math.floor(R() * 5)));
    scatter(R, ok, 8, 60, 190, 80, 160, (x, z) => P.reel(W, x, z, R() * 3));
    scatter(R, ok, 12, -190, 190, -160, 160, (x, z) => P.wreck(W, R, x, z), 10);
    scatter(R, ok, 30, -190, 190, -160, 160, (x, z) => P.bush(W, R, x, z, .8 + R()), 4);
    for (let i = 0; i < 6; i++) P.semi(W, -170 + i * 16, -150, 0, CCOL[i % CCOL.length]);
    P.poleLine(W, [[-195, -165], [-195, -110], [-195, -55], [-195, 0], [-195, 55], [-195, 110], [-195, 165]], 11);
    P.billboard(W, 0, 175, 0, 10, 0x8a2a2a);
    // gantry walkway bridge between the hall and the tank farm
    W.box(95, 12, -44.5, 50, .25, 2, 'rust', { col: 0x8a7a6a }); for (let x = 72; x <= 118; x += 4) W.box(x, 12.6, -43.6, .05, 1.1, .05, 'paint', { col: 0xb0a040, collide: false });
  },
  construction(W, info) {
    const R = RNG(1202), ok = guard(info);
    P.silo(W, -70, -20, 10); P.silo(W, -64, -20, 10, 0, 0xc8c8c0);
    P.mixer(W, -50, -30, .4); P.mixer(W, 40, 30, 2.6); P.mixer(W, 100, -10, 1.2);
    P.excavatorArm(W, -30, 60, 2.2); P.excavatorArm(W, 150, -100, 4);
    // site hoist against the tower
    lattice(W, V(25, 0, -17.5), 42, 1.5, 'paint', 0xd0d0d0, 3); W.box(25, 12, -19.5, 2.2, 2.6, 2.2, 'container', { col: 0xe0a010 });
    // mobile crane with raised boom
    P.semi(W, 50, -20, 0, 0xe0b020); W.beam(V(50, 3.5, -22), V(50, 38, -2), .8, 'paint', { col: 0xe0b020 }); W.box(50, 25, -2, .03, 26, .03, 'paint', { col: 0x222222, collide: false });
    // rebar foundation grid for the next building
    for (let i = 0; i < 9; i++) { W.box(-80 + i * 3, .6, -100 + 0, .06, .06, 24, 'rust', { collide: false }); W.box(-68, .6, -112 + i * 3, 24, .06, .06, 'rust', { collide: false }); }
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2 === 0) W.box(-80 + i * 3, 1.5, -112 + j * 3, .05, 3, .05, 'rust', { collide: false });
    W.block(-68, 0, -100, 30, .4, 30, 'concrete', { col: 0x9a9890 });
    // materials everywhere
    scatter(R, ok, 16, -30, 30, -40, 40, (x, z) => P.blockPallet(W, x, z, R() * 3), 3);
    scatter(R, ok, 10, -100, 100, -100, 100, (x, z) => P.steelStack(W, x, z, R() * 3, 6 + Math.floor(R() * 6)));
    scatter(R, ok, 12, -160, 160, -160, 160, (x, z) => P.generator(W, x, z, R() * 3));
    scatter(R, ok, 10, -160, 160, -160, 160, (x, z) => P.dumpster(W, x, z, R() * 3, 0xd06a10));
    scatter(R, ok, 8, -150, 150, -150, 150, (x, z) => P.scaffoldTower(W, x, z, 6 + Math.floor(R() * 3) * 2));
    for (let x = -170; x < 170; x += 6) if (ok(x, -144, 4)) P.cone(W, x, -144);
    for (let x = -160; x < 100; x += 4) if (ok(x, -156, 6)) P.barrier(W, x, -157, Math.PI / 2);
    for (let i = 0; i < 8; i++) P.van(W, -150 + i * 7, 150, 0, [0xf0f0f0, 0x2a4a8a, 0xc0c0c0][i % 3]);
    P.poleLine(W, [[-175, 170], [-115, 170], [-55, 170], [5, 170], [65, 170], [125, 170]], 10);
    // second (taller) tower crane on the far side
    lattice(W, V(110, 0, 10), 55, 2, 'paint', 0xc8302a, 3); truss(W, V(110, 58, 10), V(110, 58, 60), 2, 'paint', 0xc8302a, 3); truss(W, V(110, 58, 10), V(110, 58, -8), 1.5, 'paint', 0xc8302a, 3); W.box(110, 57, -6, 3, 3, 2.4, 'concrete');
  },
  garage(W, info) {
    const R = RNG(1303), ok = guard(info);
    // streets: traffic, buses, bus stops, traffic lights
    for (const z of [-40, 40]) for (let x = -230; x < 230; x += 20 + R() * 25) if (ok(x, z)) { if (R() > .7) P.bus(W, x, z + (R() > .5 ? 2 : -2), Math.PI / 2, [0xe8c020, 0xd03030, 0x2a6ad0][Math.floor(R() * 3)]); else if (R() > .5) P.van(W, x, z + 2, Math.PI / 2); else car(W, R, x, 0, z - 2, Math.PI / 2); }
    for (const x of [-120, -40, 40, 120]) for (const z of [-40, 40]) P.trafficLight(W, x + 8, z + 8, 0);
    for (let k = -5; k <= 5; k++) if (k % 2) { P.busStop(W, k * 40, 46, 0); P.bench(W, k * 40 + 6, 47, 0); }
    // rooftop clutter on the garage + ticket booth + barriers
    const top = 6 * 3.2;
    for (let i = 0; i < 4; i++) P.hvac(W, -30 + i * 9, top + .15, -16);
    P.roofTank(W, 30, top + .15, -14);
    W.block(-50, 0, 12, 3, 2.6, 2.4, 'glass'); for (let z = 6; z < 18; z += 3) P.barrier(W, -54, z, 0);
    // trees + benches along sidewalks
    for (let x = -220; x <= 220; x += 18) { if (ok(x, 33)) tree(W, R, x, 33, .6); if (ok(x, -33)) tree(W, R, x, -33, .6); }
    // billboards and a skybridge between towers
    P.billboard(W, 60, -60, .3, 14, 0x2a2a6a); P.billboard(W, -70, 60, 2.8, 12, 0xa02a2a); P.billboard(W, 150, 50, 1.6, 16, 0x2a8a3a);
    W.box(0, 30, -120, 60, 3, 4, 'glass'); W.box(0, 28.4, -120, 60, .3, 4.4, 'concrete');
    // elevated metro on pillars around the block
    for (let x = -240; x <= 240; x += 20) W.box(x, 7, -46, 1.2, 14, 1.2, 'concrete');
    W.box(0, 14.3, -46, 490, .8, 7, 'concrete'); for (let i = 0; i < 4; i++) P.trainWagon(W, -60 + i * 15.5, 14.7, -46, Math.PI / 2, 0xc8c8c8);
    scatter(R, ok, 16, -230, 230, -230, 230, (x, z) => P.dumpster(W, x, z, R() * 3, 0x3a5a8a));
  },
  port(W, info) {
    const R = RNG(1404), ok = guard(info);
    // tank farm east of the yard
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) W.cyl(215 + i * 24, 8, -200 + j * 30, 10, 16, 'paint', { col: 0xe8e4dc, seg: 24 });
    for (let i = 0; i < 6; i++) hpipe(W, 240, 1 + i * .5, -150, 80, .3, 0, 0x9a9a9a);
    // reach stackers + trucks with containers on the roads
    for (let i = 0; i < 6; i++) { const x = -200 + i * 70; if (!ok(x, 30)) continue; P.semi(W, x, 30, Math.PI / 2, CCOL[i % CCOL.length]); }
    for (let i = 0; i < 4; i++) { const x = -180 + i * 95, z = -30; P.forklift(W, x, z, R() * 3); }
    // tug boats + buoys in the water
    for (let i = 0; i < 4; i++) { const x = -250 + i * 120, z = 140 + R() * 60; W.box(x, -1.4, z, 5, 3, 14, 'paint', { col: 0xc03020, ry: R() * 3 }); W.box(x, 1.8, z, 3.5, 3, 4, 'paint', { col: 0xf0f0f0 }); W.cyl(x, 4.4, z, .5, 2.5, 'paint', { col: 0x222222 }); }
    for (let i = 0; i < 12; i++) W.cyl(-260 + i * 45, -1.2, 230, .8, 2.2, 'paint', { col: i % 2 ? 0xd02020 : 0x20a040, seg: 10 });
    // gatehouse, rail line with wagons, more floodlights
    W.block(-260, 0, -60, 8, 4, 6, 'plaster'); W.box(-260, 4.3, -55, 12, .3, 16, 'paint', { col: 0x2a4a8a }); for (const z of [-50, -60, -70]) P.barrier(W, -250, z, 0);
    P.rails(W, -270, -250, 270, -250); for (let i = 0; i < 10; i++) P.trainWagon(W, -200 + i * 15, .2, -250, Math.PI / 2, CCOL[i % CCOL.length]);
    scatter(R, ok, 14, -260, 260, -240, 20, (x, z) => P.reel(W, x, z, R() * 3), 6);
    scatter(R, ok, 20, -260, 260, -240, 20, (x, z) => pallet(W, x, 0, z, R() * 3, R() > .5 ? .8 : 0), 4);
    P.poleLine(W, [[-270, -235], [-200, -235], [-130, -235], [-60, -235], [10, -235], [80, -235], [150, -235], [220, -235]], 12);
  },
  race(W, info) {
    const R = RNG(1505), ok = guard(info);
    // second dive tower, tunnel, gate ladder, barriers, crowd area
    for (const [a, b] of [[-2, -2], [2, -2], [2, 2], [-2, 2]]) W.box(-80 + a, 15, 120 + b, .1, 30, .1, 'paint', { col: 0xaaaaaa });
    for (let y = 5; y <= 30; y += 5) W.box(-80, y, 120, 4.2, .1, 4.2, 'wood');
    for (let k = 0; k < 8; k++) { W.box(90, 1.6, 20 + k * 2.4, .2, 3.2, .3, 'plastic', { col: 0x222222 }); W.box(94, 1.6, 20 + k * 2.4, .2, 3.2, .3, 'plastic', { col: 0x222222 }); W.box(92, 3.2, 20 + k * 2.4, 4.2, .2, .3, 'plastic', { col: k % 2 ? 0xff3355 : 0xffffff }); }
    for (let k = 0; k < 4; k++) W.box(-110, 2 + k * 3.2, 40, 2.4, .2, .2, 'plastic', { col: 0xff3355 }), W.box(-110, 2 + k * 3.2, 40, .2, .2, .2, 'plastic');
    for (const s of [-1, 1]) W.box(-110, 7, 40 + s * 1.3, .2, 14, .2, 'plastic', { col: 0x22ddff });
    for (let x = -60; x <= 60; x += 3) if (ok(x, -40, 3)) P.barrier(W, x, -40, Math.PI / 2, 0xffffff);
    for (let i = 0; i < 20; i++) car(W, R, -60 + (i % 10) * 6, 0, -60 - Math.floor(i / 10) * 8, 0);
    for (let i = 0; i < 4; i++) { P.generator(W, -70 + i * 6, -45, 0); }
    // pylons, flags, bushes, rocks around the field
    scatter(R, ok, 40, -120, 120, -20, 180, (x, z) => P.cone(W, x, z), 5);
    scatter(R, ok, 40, -200, 200, -200, 250, (x, z) => P.bush(W, R, x, z, .7 + R()), 5);
    scatter(R, ok, 20, -200, 200, -200, 250, (x, z) => P.rock(W, R, x, z, .8 + R() * 1.5), 6);
    for (let i = 0; i < 4; i++) P.billboard(W, -90 + i * 60, 200, 0, 6, [0xff3355, 0x22a0ff, 0xffb020, 0x22c060][i]);
    P.poleLine(W, [[-230, -120], [-150, -120], [-70, -120], [10, -120], [90, -120], [170, -120], [250, -120]], 9);
  },
  quarry(W, info) {
    const R = RNG(1606), ok = guard(info);
    for (let i = 0; i < 5; i++) { const a = i * 1.2, x = Math.cos(a) * 45, z = Math.sin(a) * 35; if (ok(x, z, 10)) P.excavatorArm(W, x, z, a + 2); }
    scatter(R, ok, 40, -70, 70, -55, 55, (x, z) => P.rock(W, R, x, z, 1 + R() * 2.5), 5);
    for (let i = 0; i < 3; i++) W.cyl(60 + i * 7, 3.5, 30, 2.5, 7, 'paint', { col: 0xe8e8e0 });
    W.block(70, 0, 50, 14, 4, 8, 'container', { col: 0xd8d8d0 }); W.block(70, 4, 50, 14, 2.6, 8, 'container', { col: 0xc8c8c0 });
    for (let i = 0; i < 8; i++) P.generator(W, -60 + i * 4, 50, 0);
    lattice(W, V(-50, 0, 40), 22, 2.5, 'rust', 0xa05030, 3);
    P.poleLine(W, [[-60, -50], [-20, -55], [20, -55], [60, -50]], 9);
    for (let i = 0; i < 6; i++) W.beam(V(-40 + i * 12, 30 + i * 2, -120), V(-40 + i * 12, 2, -40), .9, 'rust', { col: 0x6a5a4a });
    W.cyl(-10, 1.5, -20, 18, .3, 'water', { seg: 24, collide: false });
  },
  hospital(W, info) {
    const R = RNG(1707), ok = guard(info);
    // ambulance bay canopy + bollards
    W.box(0, 4.5, -18, 24, .4, 8, 'concrete'); for (const x of [-11, 11]) for (const z of [-21, -15]) W.box(x, 2.25, z, .4, 4.5, .4, 'concrete');
    for (let i = 0; i < 6; i++) W.cyl(-10 + i * 4, .5, -22.5, .15, 1, 'paint', { col: 0xe0c020, seg: 8 });
    // collapsed corner with a rubble ramp
    for (let i = 0; i < 8; i++) W.box(40 + i * .5, 1 + i * 1.6, 16 + i * .8, 10, .4, 8, 'concrete', { rx: .3, rz: .1 * i, col: 0xa8a49c });
    rubble(W, R, 44, 20, 8, 25);
    // beds/wheelchairs through the ground floor
    scatter(R, ok, 30, -46, 46, -11, 11, (x, z) => W.block(x, .3, z, .9, .5, 2, 'paint', { col: 0xd8d8d0, ry: R() * 3 }), 2);
    // graffiti, overgrowth, wrecked cars, bus, substation
    for (let x = -44; x < 44; x += 9) P.graffiti(W, R, x, 1.5, -13.25, 0, 4);
    scatter(R, ok, 40, -120, 120, -100, 80, (x, z) => P.bush(W, R, x, z, .8 + R() * .8), 5);
    scatter(R, ok, 10, -120, 120, -100, -30, (x, z) => P.wreck(W, R, x, z), 8);
    P.bus(W, 80, -70, .7, 0xe8e8e8);
    for (let i = 0; i < 3; i++) W.block(-100 + i * 5, 0, -20, 3, 3, 2, 'paint', { col: 0x7a8a7a }); fence(W, -105, -25, -85, -25); fence(W, -105, -15, -85, -15);
    P.poleLine(W, [[-110, -100], [-110, -50], [-110, 0], [-110, 50]], 10);
    for (let i = 0; i < 4; i++) P.hvac(W, -40 + i * 10, 6 * 3.6 + .2, 8);
    P.antenna(W, -45, 6 * 3.6, -9, 12); P.dish(W, -40, 6 * 3.6, -10, 1.4);
  },
  stadium(W, info) {
    const R = RNG(1808), ok = guard(info);
    // advertising boards around the pitch + dugouts + corner flags
    for (let x = -50; x <= 50; x += 6) for (const s of [-1, 1]) W.box(x, .5, s * 36.5, 5.8, 1, .15, 'paint', { col: [0xd02a2a, 0x2a5ad0, 0xf0c020, 0xffffff][(x / 6 + 10) % 4 | 0] });
    for (const s of [-1, 1]) { W.block(s * 10, 0, -37.8, 8, 2.2, 2, 'glass'); W.box(s * 10, 2.3, -37.8, 8.4, .15, 2.4, 'paint', { col: 0x2a2a2a }); }
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { W.box(a * 52.5, .8, b * 34, .04, 1.6, .04, 'paint', { col: 0xffffff, collide: false }); W.box(a * 52.5 + .2, 1.45, b * 34, .4, .3, .02, 'plastic', { col: 0xffd020, collide: false }); }
    // giant screens at both ends
    for (const s of [-1, 1]) { W.box(s * 76, 16, 0, 1, 8, 18, 'paint', { col: 0x111111 }); W.box(s * 75.4, 16, 0, .1, 7, 17, 'light', { collide: false }); }
    // food kiosks + buses + flag poles outside
    for (let i = 0; i < 8; i++) { const x = -90 + i * 25; W.block(x, 0, -95, 6, 3, 4, 'paint', { col: CCOL[i % CCOL.length] }); W.box(x, 3.2, -93.5, 7, .2, 3, 'plastic', { col: 0xffffff }); }
    for (let i = 0; i < 6; i++) P.bus(W, 100 + (i % 3) * 5, -40 + Math.floor(i / 3) * 16, 0, [0xe8c020, 0x2a6ad0][i % 2]);
    for (let i = 0; i < 10; i++) { const x = -110 + i * 24; W.cyl(x, 6, -108, .08, 12, 'paint', { col: 0xcccccc, seg: 6 }); W.box(x + .9, 11, -108, 1.8, 1.1, .03, 'plastic', { col: CCOL[i % CCOL.length], collide: false }); }
    scatter(R, ok, 20, -150, 150, -140, 140, (x, z) => { if (Math.abs(x) < 95 && Math.abs(z) < 82) return; P.dumpster(W, x, z, R() * 3, 0x3a3a3a); });
    P.poleLine(W, [[-160, 150], [-90, 150], [-20, 150], [50, 150], [120, 150]], 11);
  },
  bridge(W, info) {
    const R = RNG(1909), ok = guard(info), dy = 24;
    // lamp posts + sign gantries on the deck
    for (let z = -230; z <= 230; z += 20) for (const s of [-1, 1]) { W.cyl(s * 10.4, dy + 4, z, .1, 7, 'paint', { col: 0x666666, seg: 6 }); W.box(s * 9.6, dy + 7.4, z, 1.8, .15, .4, 'paint', { col: 0x444444, collide: false }); }
    for (const z of [-180, 180]) { W.box(-10.5, dy + 3.5, z, .4, 7, .4, 'paint', { col: 0x555555 }); W.box(10.5, dy + 3.5, z, .4, 7, .4, 'paint', { col: 0x555555 }); W.box(0, dy + 6.6, z, 21, .5, .5, 'paint', { col: 0x555555 }); W.box(-4, dy + 5.6, z, 7, 1.8, .15, 'paint', { col: 0x1a6a3a }); W.box(4, dy + 5.6, z, 7, 1.8, .15, 'paint', { col: 0x1a6a3a }); }
    // a train on the rail bridge
    for (let i = 0; i < 7; i++) P.trainWagon(W, 260, 10.3, -60 + i * 15.5, 0, i === 0 ? 0xc83020 : CCOL[i % CCOL.length]);
    // marina: piers + boats on both banks
    for (let k = 0; k < 3; k++) { const x = -260 + k * 70; W.box(x, -.6, -130, 3, 1, 40, 'wood'); for (let i = 0; i < 4; i++) { W.box(x + 6, -1.2, -140 + i * 9, 3, 1.6, 7, 'paint', { col: [0xf0f0f0, 0x2a4a8a][i % 2] }); W.cyl(x + 6, 3.5, -140 + i * 9, .08, 8, 'paint', { col: 0xcccccc, seg: 6, collide: false }); } }
    // riverside cafe + promenade lights + benches
    W.block(-120, 0, -165, 14, 4, 8, 'glass'); W.box(-120, 4.2, -165, 16, .3, 10, 'paint', { col: 0x2a2a2a });
    for (let x = -300; x <= 300; x += 15) if (ok(x, -158, 5)) { lightPole(W, x, -158, 6); P.bench(W, x + 4, -160, Math.PI); }
    // highway toll plaza on the south approach
    for (let i = 0; i < 6; i++) { W.block(-12 + i * 4.8, 0, -380, 1.4, 2.6, 4, 'glass'); } W.box(0, 6, -380, 32, .6, 10, 'paint', { col: 0xe8e8e8 });
    scatter(R, ok, 30, -500, 500, -400, -170, (x, z) => P.bush(W, R, x, z, 1 + R()), 6);
    scatter(R, ok, 20, -500, 500, 170, 400, (x, z) => P.rock(W, R, x, z, 1 + R() * 2), 6);
    P.poleLine(W, [[-480, 200], [-380, 200], [-280, 200], [-180, 200], [-80, 200], [20, 200], [120, 200], [220, 200]], 14);
  },
  forest(W, info) {
    const R = RNG(2010), ok = guard(info);
    // campsite
    for (let i = 0; i < 6; i++) P.tent(W, 70 + (i % 3) * 6, 40 + Math.floor(i / 3) * 7, R() * 3, [0x2a8a4a, 0xd06a20, 0x2a5ac8][i % 3]);
    for (let i = 0; i < 4; i++) P.picnic(W, 60 + i * 4, 56, 0);
    W.cyl(78, .2, 50, 1, .4, 'rock'); P.van(W, 92, 44, 1.2, 0x3a6a3a);
    // wooden footbridge over a stream
    W.box(-40, .03, 60, 200, .06, 6, 'water', { collide: false, ry: .4 }); W.box(-40, 1.5, 60, 2.4, .2, 10, 'wood', { ry: .4 - Math.PI / 2 }); for (const s of [-1, 1]) W.box(-40 + s * 1.1 * Math.cos(.4), 2.1, 60 - s * 1.1 * Math.sin(.4), .08, 1, 10, 'wood', { ry: .4 - Math.PI / 2, collide: false });
    // stone ruins
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; W.box(-100 + Math.cos(a) * 8, 1.5 + R() * 1.5, -80 + Math.sin(a) * 8, 5, 3 + R() * 3, 1, 'rock', { ry: -a, col: 0xc8c0b0 }); }
    // deer stands, power line cutting through the woods, abandoned bus
    for (let i = 0; i < 4; i++) { const x = -150 + i * 100, z = 130 - i * 50; if (!ok(x, z)) continue; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) W.box(x + a, 3, z + b, .12, 6, .12, 'wood'); W.block(x, 6, z, 2.4, 1.4, 2.4, 'wood'); }
    P.poleLine(W, [[-270, -150], [-180, -120], [-90, -90], [0, -60], [90, -30], [180, 0], [270, 30]], 14);
    P.bus(W, -150, 150, .9, 0x8a8a6a);
    scatter(R, ok, 60, -270, 270, -270, 270, (x, z) => P.bush(W, R, x, z, .7 + R() * .7), 4);
    scatter(R, ok, 50, -270, 270, -270, 270, (x, z) => P.rock(W, R, x, z, .6 + R() * 2), 5);
  },
};
