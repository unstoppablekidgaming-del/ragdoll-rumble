
// ================================================================
//  BACKGROUND PROPS: chunky pixel-art scenery behind every stage.
//  Each prop is a list of shapes in sprite pixels (x centred, y up from
//  the ground at 0): ['r', x, y, w, h, col] rects, ['c', cx, cy, r, col]
//  circles, ['t', x1, y1, x2, y2, x3, y3, col] triangles. A colour is a hex
//  or a palette key: L0-2 leaves, T0-1 trunk/wood, S0-2 stone, A0-2 accent.
//  The Roblox version builds the very same shapes out of parts.
// ================================================================
const BGP = (() => {
  const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mx = (a, b, t) => '#' + hx(a).map((v, i) => Math.round(v + (hx(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
  const rp = c => [mx(c, '#000000', .38), c, mx(c, '#ffffff', .32)];
  const R = (x, y, w, h, c) => ['r', x, y, w, h, c], C = (x, y, r, c) => ['c', x, y, r, c], T = (a, b, c2, d, e, f, c) => ['t', a, b, c2, d, e, f, c];
  const K = k => Array.isArray(k) ? k : [k + '0', k + '1', k + '2'];
  // a shaded block: dark right/bottom edge, light top/left edge
  const box = (x, y, w, h, k) => { const [d, m, l] = K(k); const o = [R(x, y, w, h, m)]; if (w > 3 && h > 3) o.push(R(x + w - 2, y, 2, h, d), R(x, y + h - 2, w, 2, d), R(x, y, w - 2, 1, l), R(x, y, 1, h - 2, l)); return o; };
  // a cluster of round blobs (foliage, rocks): all darks, then mids, then highlights
  const cluster = (bs, k) => { const [d, m, l] = K(k); return [...bs.map(([x, y, r]) => C(x, y, r, d)), ...bs.map(([x, y, r]) => C(x - 1, y - 1, Math.max(1, r - 1), m)), ...bs.filter(b => b[2] >= 4).map(([x, y, r]) => C(x - Math.round(r * .35), y - Math.round(r * .4), Math.max(1, Math.round(r * .4)), l))]; };
  const diag = (x, y, n, c, dir = 1) => { const o = []; for (let i = 0; i < n; i++) o.push(R(x + i * dir, y + i, 1, 1, c)); return o; };
  const wheel = (x, y, r) => [C(x, y, r, '#17171c'), C(x, y, Math.max(1, r - 2), '#8a9098')];
  const S = {};
  // ---------------- nature ----------------
  S.tree_round = [...box(-2, -16, 4, 16, 'T'), ...cluster([[0, -24, 9], [-7, -20, 6], [7, -21, 6], [-2, -29, 6], [4, -28, 5]], 'L')];
  S.tree_oak = [...box(-3, -20, 7, 20, 'T'), R(-6, -2, 13, 2, 'T0'), R(-8, -17, 5, 2, 'T0'), R(4, -15, 6, 2, 'T0'), ...cluster([[0, -30, 11], [-11, -24, 8], [11, -25, 8], [-6, -36, 7], [7, -35, 7], [-13, -30, 5], [13, -31, 5]], 'L')];
  S.tree_pine = (() => { const o = [...box(-1, -7, 3, 7, 'T')]; for (let i = 0; i < 3; i++) { const yb = -5 - i * 8, hw = 11 - i * 3, yt = yb - 13; o.push(T(-hw, yb, hw, yb, 0, yt, 'L0'), T(-hw + 1, yb - 1, Math.round(hw * .3), yb - 1, 0, yt + 1, 'L1'), T(-hw + 3, yb - 2, -1, yb - 2, -1, yt + 5, 'L2')); } return o; })();
  S.tree_palm = (() => { const o = []; for (let i = 0; i < 8; i++) o.push(...box(Math.round(i * i * .07), -4 - i * 4, 3, 5, 'T')); const tx = 5, ty = -36; o.push(T(tx, ty, tx - 15, ty + 7, tx - 6, ty + 2, 'L0'), T(tx, ty, tx + 15, ty + 8, tx + 6, ty + 2, 'L0'), T(tx, ty, tx - 12, ty - 4, tx - 4, ty + 2, 'L1'), T(tx, ty, tx + 12, ty - 3, tx + 4, ty + 2, 'L1'), T(tx, ty - 1, tx - 3, ty - 9, tx + 3, ty - 9, 'L2'), C(tx - 1, ty + 2, 2, '#6a4a22'), C(tx + 2, ty + 2, 2, '#6a4a22')); return o; })();
  S.tree_dead = [...box(-2, -24, 4, 24, 'T'), R(-8, -18, 7, 2, 'T0'), R(-9, -25, 2, 8, 'T0'), R(2, -14, 7, 2, 'T0'), R(8, -21, 2, 8, 'T0'), R(-1, -30, 2, 7, 'T0'), R(-12, -27, 4, 2, 'T0'), R(9, -23, 4, 2, 'T0'), R(-5, -2, 10, 2, 'T0')];
  S.tree_willow = [...S.tree_oak, ...[-14, -10, -6, -2, 3, 7, 11, 14].map((x, i) => R(x, -28 + (i % 3) * 2, 1, 10 + (i * 7) % 9, 'L0')), ...[-12, -4, 5, 12].map(x => R(x, -26, 1, 14, 'L2'))];
  S.tree_lolli = [R(-1, -26, 2, 26, '#f4efe6'), R(0, -26, 1, 26, '#cfc8bc'), C(0, -32, 9, 'A0'), C(-1, -33, 8, 'A1'), C(-3, -35, 4, 'A2'), C(1, -31, 3, '#ffffff'), C(1, -31, 1, 'A1')];
  S.bush = [...cluster([[0, -6, 7], [-7, -5, 5], [7, -5, 5], [-3, -10, 5], [4, -9, 5]], 'L'), R(-11, -2, 22, 2, 'L0')];
  S.bush_small = [...cluster([[0, -4, 4], [-4, -3, 3], [4, -3, 3]], 'L'), R(-6, -1, 12, 1, 'L0')];
  S.grass = [R(-5, -1, 11, 1, 'L0'), R(-4, -4, 1, 4, 'L1'), R(-2, -6, 1, 6, 'L2'), R(0, -3, 1, 3, 'L1'), R(2, -5, 1, 5, 'L2'), R(4, -4, 1, 4, 'L1')];
  S.flowers = [R(-6, -1, 13, 1, 'L0'), ...[-4, 0, 4].flatMap((x, i) => [R(x, -5 - i % 2, 1, 5 + i % 2, 'L1'), R(x - 1, -7 - i % 2, 3, 2, i === 1 ? '#fff3a0' : 'A1'), R(x, -8 - i % 2, 1, 1, 'A2')])];
  S.rock = [...box(-12, -8, 14, 8, 'S'), ...box(-3, -12, 12, 12, 'S'), ...box(6, -6, 8, 6, 'S'), R(-3, -12, 4, 1, 'S2')];
  S.rock_flat = [...box(-14, -5, 28, 5, 'S'), ...box(-9, -9, 17, 4, 'S'), R(-9, -9, 6, 1, 'S2')];
  S.cactus = (() => { const g = rp('#4c9a3e'); return [...box(-2, -24, 5, 24, g), ...box(-8, -17, 3, 9, g), R(-7, -10, 6, 3, g[1]), ...box(5, -21, 3, 9, g), R(2, -15, 5, 3, g[1]), R(0, -25, 2, 1, '#ff6a8a'), R(-1, -20, 1, 1, g[2]), R(1, -12, 1, 1, g[2])]; })();
  S.skull = [C(0, -5, 4, '#ece6d6'), R(-2, -2, 4, 2, '#ece6d6'), R(-2, -6, 1, 2, '#2a2420'), R(1, -6, 1, 2, '#2a2420'), R(-1, -1, 1, 1, '#2a2420'), R(1, -1, 1, 1, '#2a2420'), R(-6, -1, 4, 1, '#d8d0bc'), R(3, -1, 4, 1, '#d8d0bc')];
  S.log_pile = [[-6, -3], [0, -3], [6, -3], [-3, -8], [3, -8], [0, -13]].flatMap(([x, y]) => [C(x, y, 3, 'T0'), C(x, y, 2, '#c8a070'), R(x, y, 1, 1, 'T0')]);
  S.stump = [...box(-4, -6, 8, 6, 'T'), R(-5, -7, 10, 2, '#c8a070'), R(-3, -7, 6, 1, '#a8804e'), R(-6, -2, 2, 2, 'T0'), R(4, -2, 2, 2, 'T0'), R(3, -9, 1, 3, '#8a9098'), R(1, -10, 5, 2, '#b8bcc4')];
  S.mushroom = [R(-1, -6, 3, 6, '#efe6d2'), R(1, -6, 1, 6, '#c8bea8'), R(-4, -10, 8, 1, '#c03a3a'), R(-5, -9, 10, 2, '#c03a3a'), R(-6, -7, 12, 1, '#8a2020'), R(-2, -9, 1, 1, '#ffffff'), R(2, -8, 1, 1, '#ffffff'), R(-4, -8, 1, 1, '#ffffff')];
  S.reeds = [R(-6, -1, 13, 1, 'L0'), ...[-5, -3, -1, 1, 3, 5].flatMap((x, i) => { const h = 9 + (i * 5) % 7; return [R(x, -h, 1, h, i % 2 ? 'L1' : 'L2'), ...(i % 2 ? [] : [R(x, -h - 3, 1, 3, '#7a5030')])]; })];
  S.gravestone = [...box(-4, -12, 8, 12, 'S'), C(0, -12, 4, 'S1'), R(-1, -12, 2, 7, 'S0'), R(-3, -10, 6, 2, 'S0'), R(-6, -1, 12, 1, 'L0')];
  S.pillar = [...box(-5, -32, 10, 30, 'S'), R(-7, -34, 14, 3, 'S2'), R(-7, -3, 14, 3, 'S0'), R(-2, -30, 1, 26, 'S0'), R(2, -30, 1, 26, 'S0')];
  S.pillar_broken = [...box(-5, -18, 10, 16, 'S'), R(-5, -20, 4, 2, 'S1'), R(1, -21, 3, 3, 'S1'), R(-7, -3, 14, 3, 'S0'), R(-2, -16, 1, 13, 'S0'), R(2, -16, 1, 13, 'S0'), ...box(7, -4, 5, 4, 'S'), ...box(-12, -3, 4, 3, 'S')];
  S.statue_head = [...box(-6, -24, 12, 24, 'S'), R(-6, -18, 12, 2, 'S0'), R(-4, -16, 3, 2, 'S0'), R(1, -16, 3, 2, 'S0'), R(-1, -15, 2, 7, 'S2'), R(-3, -6, 6, 1, 'S0'), R(-6, -24, 12, 2, 'L1'), R(-6, -22, 2, 5, 'L1'), R(4, -22, 2, 3, 'L1')];
  S.torch = [R(-1, -18, 2, 18, 'T0'), R(-2, -19, 4, 2, '#555c66'), C(0, -22, 3, '#ff7a1a'), C(0, -23, 2, '#ffd040'), R(0, -25, 1, 1, '#fff6c0')];
  S.torch.light = [0, -22, '#ff8a2a'];
  S.crystal = [T(-5, 0, 1, 0, -2, -16, 'A0'), T(-4, -1, -1, -1, -2, -13, 'A2'), T(0, 0, 6, 0, 4, -11, 'A1'), T(-8, 0, -3, 0, -6, -8, 'A1'), R(-9, -1, 16, 1, 'S0')];
  S.crystal.light = [-1, -8, 'A1'];
  S.obelisk = [...box(-4, -34, 8, 34, 'S'), T(-4, -34, 4, -34, 0, -41, 'S2'), R(-1, -28, 2, 2, 'A2'), R(-1, -22, 2, 2, 'A2'), R(-1, -16, 2, 2, 'A2'), R(-6, -2, 12, 2, 'S0')];
  S.obelisk.light = [0, -22, 'A2'];
  S.ice_spike = [T(-4, 0, 4, 0, 0, -18, '#8ec4e6'), T(-4, 0, 0, 0, 0, -18, '#d8f2ff'), T(3, 0, 9, 0, 6, -11, '#8ec4e6'), T(3, 0, 6, 0, 6, -11, '#cfeeff'), T(-9, 0, -4, 0, -6, -7, '#a8d8f2')];
  S.snowman = [C(0, -4, 5, '#f4f8ff'), C(0, -12, 4, '#ffffff'), C(-2, -5, 2, '#dfe8f4'), R(-1, -13, 1, 1, '#222'), R(1, -13, 1, 1, '#222'), R(0, -12, 3, 1, '#ff8a2a'), R(-4, -16, 8, 1, '#2a2a30'), R(-3, -19, 6, 3, '#2a2a30'), R(-3, -8, 6, 1, '#d03030')];
  // ---------------- crates, barrels, sacks ----------------
  const wood = rp('#a8743a');
  S.crate = [...box(-7, -14, 14, 14, wood), R(-6, -10, 12, 1, wood[0]), R(-6, -5, 12, 1, wood[0]), ...diag(-5, -12, 10, wood[0]), R(-7, -14, 2, 2, '#5a5f68'), R(5, -14, 2, 2, '#5a5f68'), R(-7, -2, 2, 2, '#5a5f68'), R(5, -2, 2, 2, '#5a5f68')];
  S.crate_metal = [...box(-7, -14, 14, 14, rp('#6a737e')), R(-5, -12, 10, 10, '#56606a'), R(-5, -12, 10, 1, '#8a949e'), R(-7, -14, 2, 2, '#c8ccd2'), R(5, -14, 2, 2, '#c8ccd2'), R(-7, -2, 2, 2, '#3a3f48'), R(5, -2, 2, 2, '#3a3f48'), R(-2, -3, 4, 1, '#2a2e36')];
  S.crate_hazard = [...box(-7, -14, 14, 14, rp('#3a3f48')), ...[-7, -3, 1, 5].flatMap(x => [R(x, -14, 2, 2, '#f0c020'), R(x + 2, -14, 2, 2, '#1a1a1a'), R(x, -2, 2, 2, '#f0c020'), R(x + 2, -2, 2, 2, '#1a1a1a')]), R(-4, -10, 8, 6, '#2a2e36'), R(-3, -9, 6, 1, '#4a505a')];
  S.crate_tnt = [...box(-7, -14, 14, 14, wood), R(-6, -10, 12, 6, '#c83030'), R(-6, -10, 12, 1, '#e85050'), R(-4, -8, 1, 3, '#ffffff'), R(-5, -8, 3, 1, '#ffffff'), R(-1, -8, 1, 3, '#ffffff'), R(1, -8, 1, 3, '#ffffff'), R(0, -8, 1, 1, '#ffffff'), R(4, -8, 1, 3, '#ffffff'), R(3, -8, 3, 1, '#ffffff')];
  S.chest = [...box(-7, -10, 14, 10, rp('#9a6a3a')), ...box(-7, -15, 14, 5, rp('#8a5a30')), R(-5, -15, 2, 15, '#c8a030'), R(3, -15, 2, 15, '#c8a030'), R(-1, -11, 2, 3, '#f0d050'), R(-7, -10, 14, 1, '#4a2e14')];
  S.barrel_wood = [...box(-5, -13, 10, 13, rp('#9a6a3a')), R(-2, -13, 1, 13, '#7a5028'), R(1, -13, 1, 13, '#7a5028'), R(-5, -11, 10, 1, '#8a9098'), R(-5, -3, 10, 1, '#8a9098'), R(-4, -14, 8, 1, '#b8844e')];
  S.barrel = [...box(-4, -12, 8, 12, 'A'), R(-4, -9, 8, 1, '#2a2e36'), R(-4, -4, 8, 1, '#2a2e36'), R(-3, -13, 6, 1, 'A2'), R(-1, -8, 2, 3, '#f0f0f0')];
  S.sack = [C(0, -6, 6, '#9a6a3a'), C(-1, -7, 5, '#b8844e'), C(-2, -8, 2, '#d0a070'), R(-2, -14, 4, 3, '#9a6a3a'), R(-3, -12, 6, 1, '#d8b060'), R(-6, -1, 12, 1, '#7a5028')];
  S.bucket = [...box(-4, -8, 8, 8, rp('#9a6a3a')), R(-4, -6, 8, 1, '#8a9098'), R(-4, -2, 8, 1, '#8a9098'), R(-4, -11, 1, 3, '#8a9098'), R(3, -11, 1, 3, '#8a9098'), R(-3, -12, 6, 1, '#8a9098'), R(-3, -8, 6, 1, '#4a8ac8')];
  S.hay = [...box(-8, -10, 16, 10, rp('#d8b048')), R(-4, -10, 1, 10, '#9a7a2a'), R(3, -10, 1, 10, '#9a7a2a'), R(-7, -9, 2, 1, '#f0d070'), R(0, -6, 2, 1, '#f0d070'), R(5, -4, 2, 1, '#f0d070')];
  // ---------------- city ----------------
  const bld = (w, h, body, win, tall) => { const o = [...box(-w / 2, -h, w, h, rp(body)), R(-w / 2 - 1, -h - 2, w + 2, 2, mx(body, '#000000', .5))]; for (let y = -h + 4; y < -10; y += tall ? 5 : 7) for (let x = -w / 2 + 3; x < w / 2 - 4; x += tall ? 4 : 6) { o.push(R(x, y, tall ? 3 : 4, tall ? 4 : 5, win)); o.push(R(x, y, 1, 1, '#d8f0ff')); } o.push(R(-3, -8, 6, 8, '#2a2024'), R(-3, -8, 6, 1, '#4a3a3a')); return o; };
  S.bld_brick = bld(30, 46, '#a5523a', '#3d6fb8');
  S.bld_gray = bld(28, 54, '#8a8f98', '#2e5a90');
  S.bld_glass = bld(26, 66, '#3d6fb8', '#7fb4ec', true);
  S.bld_shop = [...bld(30, 34, '#b8643a', '#3d6fb8'), R(-15, -13, 30, 3, '#e04848'), ...[-15, -9, -3, 3, 9].map(x => R(x, -13, 3, 3, '#ffffff')), R(-12, -10, 9, 7, '#7fb4ec')];
  S.water_tower = [R(-7, -14, 1, 14, '#5a4030'), R(6, -14, 1, 14, '#5a4030'), R(-7, -8, 14, 1, '#5a4030'), ...diag(-6, -13, 6, '#5a4030'), ...box(-8, -26, 16, 12, rp('#8a6a48')), R(-8, -22, 16, 1, '#5a4030'), R(-8, -17, 16, 1, '#5a4030'), T(-9, -26, 9, -26, 0, -33, '#6a5038'), T(-9, -26, 0, -26, 0, -33, '#7a5e42')];
  S.billboard = [R(-8, -12, 2, 12, '#555c66'), R(6, -12, 2, 12, '#555c66'), ...box(-13, -27, 26, 15, ['#3a3f48', '#d8d4cc', '#f4f0e8']), R(-11, -25, 22, 11, 'A1'), R(-11, -25, 9, 11, 'A2'), C(5, -20, 3, '#ffffff'), R(-13, -12, 26, 1, '#3a3f48')];
  S.lamp = [R(0, -34, 2, 34, '#3a3f48'), R(-1, -2, 4, 2, '#2a2e36'), R(0, -35, 7, 2, '#3a3f48'), R(5, -34, 4, 3, '#2a2e36'), R(6, -31, 2, 1, '#ffe48a')];
  S.lamp.light = [7, -30, '#ffe48a'];
  S.traffic = [R(0, -26, 2, 26, '#3a3f48'), R(-1, -2, 4, 2, '#2a2e36'), ...box(-2, -37, 6, 12, ['#16181e', '#2a2d34', '#4a4e58']), C(1, -34, 1, '#ff4040'), C(1, -31, 1, '#ffc040'), C(1, -28, 1, '#40e070')];
  S.hydrant = [...box(-3, -8, 6, 8, rp('#c83030')), R(-4, -9, 8, 2, '#8a1c1c'), R(-1, -11, 2, 2, '#c83030'), R(-5, -6, 2, 2, '#a52626'), R(3, -6, 2, 2, '#a52626')];
  S.bench = [R(-9, -9, 18, 2, '#a8743a'), R(-9, -6, 18, 2, '#a8743a'), R(-9, -5, 18, 1, '#7a5228'), R(-8, -4, 1, 4, '#333840'), R(7, -4, 1, 4, '#333840'), R(-8, -9, 1, 5, '#333840'), R(7, -9, 1, 5, '#333840')];
  S.trash = [...box(-4, -10, 8, 10, rp('#6f7a84')), R(-5, -11, 10, 2, '#4a535c'), R(-2, -9, 1, 8, '#56606a'), R(1, -9, 1, 8, '#56606a')];
  S.vending = [...box(-6, -22, 12, 22, rp('#c43a3a')), R(-4, -20, 6, 12, '#22293a'), ...[-19, -16, -13].flatMap(y => [R(-3, y, 1, 2, '#ffd040'), R(-1, y, 1, 2, '#40c0ff'), R(1, y, 1, 2, '#60e070')]), R(3, -18, 2, 4, '#d8d8d8'), R(-4, -6, 8, 2, '#1a1a1a')];
  S.vending.light = [-1, -14, '#9fd8ff'];
  S.cone = [T(-4, 0, 4, 0, 0, -10, '#ff7a1a'), T(-4, 0, 0, 0, 0, -10, '#ff9a4a'), R(-2, -6, 4, 2, '#ffffff'), R(-5, -1, 10, 1, '#c25a10')];
  S.barrier = [R(-10, -9, 20, 3, '#f2f2f2'), R(-8, -9, 3, 3, '#e03030'), R(-2, -9, 3, 3, '#e03030'), R(4, -9, 3, 3, '#e03030'), R(-9, -6, 1, 6, '#8a9098'), R(8, -6, 1, 6, '#8a9098'), R(-10, -1, 4, 1, '#555'), R(6, -1, 4, 1, '#555')];
  S.car = [...box(-12, -9, 24, 6, 'A'), ...box(-7, -14, 13, 5, 'A'), R(-6, -13, 5, 3, '#9fd0ee'), R(0, -13, 5, 3, '#9fd0ee'), R(-6, -13, 1, 1, '#ffffff'), R(11, -8, 1, 2, '#ffe48a'), R(-12, -8, 1, 2, '#ff4040'), R(-12, -5, 24, 1, 'A0'), ...wheel(-7, -3, 3), ...wheel(7, -3, 3)];
  S.wreck = [...box(-12, -8, 24, 5, rp('#8a4a2a')), ...box(-6, -12, 11, 4, rp('#7a3e22')), R(-5, -11, 4, 2, '#2a2a30'), R(0, -11, 4, 2, '#3a4048'), R(-9, -7, 3, 2, '#5a2a14'), R(4, -6, 4, 2, '#a86a3a'), R(-12, -4, 24, 1, '#4a2410'), ...wheel(-7, -2, 3), R(5, -3, 5, 3, '#3a2a20')];
  S.dumpster = [...box(-10, -10, 20, 10, rp('#2f7a44')), R(-11, -12, 22, 2, '#245c33'), R(-8, -8, 4, 1, '#ffffff'), ...wheel(-7, -1, 1), ...wheel(7, -1, 1), R(-4, -14, 3, 2, '#3a3f48')];
  S.booth = [...box(-5, -26, 10, 26, rp('#c43030')), R(-3, -22, 6, 15, '#9fd0ee'), R(-3, -15, 6, 1, '#c43030'), R(-3, -22, 1, 15, '#d8f0ff'), R(-5, -27, 10, 2, '#8a1c1c'), R(-2, -25, 4, 2, '#ffffff')];
  S.neon = [R(-1, -20, 2, 20, '#3a3f48'), ...box(-10, -31, 20, 11, ['#100c18', '#1e1830', '#2a2440']), R(-9, -30, 18, 1, 'A2'), R(-9, -22, 18, 1, 'A2'), R(-9, -30, 1, 9, 'A2'), R(8, -30, 1, 9, 'A2'), R(-5, -27, 7, 2, 'A1'), T(2, -29, 2, -23, 6, -26, 'A1')];
  S.neon.light = [0, -26, 'A1'];
  S.ac = [...box(-6, -8, 12, 8, rp('#b8bcc4')), C(-2, -4, 3, '#6a7078'), C(-2, -4, 1, '#3a3f48'), R(3, -7, 2, 6, '#8a9098')];
  S.dish = [R(-1, -10, 2, 10, '#6a7078'), R(-4, -1, 8, 1, '#4a505a'), C(0, -15, 7, '#d8dce2'), C(1, -15, 5, '#b8bcc4'), R(0, -16, 6, 1, '#6a7078'), R(5, -17, 2, 2, '#3a3f48')];
  S.fence = (() => { const o = [R(-15, -16, 1, 16, '#6a7078'), R(14, -16, 1, 16, '#6a7078'), R(-15, -16, 30, 1, '#6a7078')]; for (let i = 0; i < 6; i++) { o.push(...diag(-14 + i * 5, -15, 5, '#8a9098')); o.push(...diag(-9 + i * 5, -15, 5, '#8a9098', -1)); } for (let y = -10; y < 0; y += 5) for (let i = 0; i < 6; i++) { o.push(...diag(-14 + i * 5, y, 5, '#8a9098')); o.push(...diag(-9 + i * 5, y, 5, '#8a9098', -1)); } return o; })();
  // ---------------- industry ----------------
  S.smokestack = [...box(-5, -62, 10, 62, rp('#7a3a2a')), R(-6, -58, 12, 2, '#4a2218'), R(-6, -38, 12, 2, '#4a2218'), R(-6, -63, 12, 2, '#3a1a12'), R(-3, -60, 1, 56, '#9a5a44')];
  S.tank = [...box(-12, -24, 24, 22, rp('#8a949e')), R(-11, -26, 22, 2, '#a8b2bc'), R(-11, -2, 2, 2, '#555c66'), R(9, -2, 2, 2, '#555c66'), R(8, -22, 1, 20, '#4a505a'), ...[-19, -15, -11, -7].map(y => R(8, y, 3, 1, '#4a505a')), R(-12, -14, 24, 2, 'A1')];
  S.pipes = [R(-16, -20, 32, 4, '#7d8692'), R(-16, -17, 32, 1, '#5a626c'), R(-16, -20, 32, 1, '#a8b2bc'), R(10, -20, 4, 20, '#7d8692'), R(10, -20, 1, 20, '#a8b2bc'), R(-17, -21, 3, 6, '#5a626c'), R(9, -21, 6, 3, '#5a626c'), R(9, -10, 6, 2, '#5a626c'), C(-4, -22, 2, '#c83030'), R(-5, -21, 2, 1, '#e85050')];
  S.furnace = [...box(-12, -22, 24, 22, rp('#6a3a2a')), R(-6, -13, 12, 11, '#2a0e08'), R(-5, -11, 10, 9, '#ff6a1a'), R(-4, -8, 8, 6, '#ffc040'), R(-2, -5, 4, 3, '#fff0b0'), ...box(4, -34, 5, 12, rp('#5a3020')), R(-12, -16, 24, 1, '#4a2418')];
  S.furnace.light = [0, -8, '#ff6a1a'];
  S.crane = (() => { const y = '#e0a020', o = [R(-3, -62, 1, 62, y), R(2, -62, 1, 62, y)]; for (let k = -60; k < 0; k += 6) { o.push(R(-3, k, 6, 1, y)); o.push(...diag(-2, k + 1, 4, '#b07a10')); } o.push(R(-22, -64, 46, 2, y), R(-22, -66, 46, 1, '#b07a10'), ...box(-5, -60, 10, 7, rp(y)), R(-3, -58, 4, 3, '#9fd0ee'), R(20, -62, 1, 22, '#2a2a30'), R(18, -40, 5, 2, '#555c66'), R(19, -38, 1, 2, '#555c66'), ...box(-22, -62, 7, 6, rp('#555c66'))); return o; })();
  S.container = [...box(-18, -15, 36, 15, 'A'), ...[-15, -11, -7, -3, 1, 5, 9].map(x => R(x, -14, 1, 13, 'A0')), R(13, -14, 1, 13, 'A2'), R(15, -10, 2, 1, '#c8ccd2'), R(15, -6, 2, 1, '#c8ccd2')];
  S.tires = [[-6, -3], [0, -3], [6, -3], [-3, -9], [3, -9], [0, -15]].flatMap(([x, y]) => [C(x, y, 3, '#17171c'), C(x, y, 1, '#4a4e56')]);
  S.gear = (() => { const o = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; o.push(R(Math.round(Math.cos(a) * 9) - 2, Math.round(-11 + Math.sin(a) * 9) - 2, 4, 4, '#6a737e')); } o.push(C(0, -11, 8, '#7d8692'), C(-1, -12, 6, '#9aa4ae'), C(0, -11, 2, '#3a3f48')); return o; })();
  S.conveyor = [R(-20, -6, 40, 3, '#3a3f48'), ...[-17, -12, -7, -2, 3, 8, 13, 18].map(x => C(x, -4, 1, '#8a9098')), R(-18, -3, 2, 3, '#555c66'), R(16, -3, 2, 3, '#555c66'), ...box(-14, -12, 7, 6, rp('#b08850')), ...box(2, -11, 6, 5, rp('#b08850')), R(-11, -12, 1, 6, '#8a6a38')];
  S.robot_arm = [...box(-5, -5, 10, 5, rp('#e0a020')), ...box(-2, -19, 4, 14, rp('#e0a020')), C(0, -19, 3, '#555c66'), ...box(0, -22, 13, 4, rp('#e0a020')), C(13, -20, 2, '#555c66'), R(13, -24, 2, 3, '#3a3f48'), R(13, -17, 2, 3, '#3a3f48'), R(-4, -3, 1, 1, '#ff4040')];
  // ---------------- tech / space ----------------
  S.tube = [...box(-5, -4, 10, 4, rp('#5a626c')), R(-4, -25, 8, 21, '#a8e8f0'), R(-4, -21, 8, 17, 'A1'), R(-1, -19, 2, 8, 'A0'), C(0, -20, 1, 'A0'), R(-3, -24, 1, 19, '#e8ffff'), R(2, -16, 1, 1, '#ffffff'), R(1, -11, 1, 1, '#ffffff'), ...box(-5, -28, 10, 3, rp('#5a626c'))];
  S.tube.light = [0, -14, 'A1'];
  S.server = [...box(-6, -27, 12, 27, ['#101218', '#1e2128', '#2e323c']), ...[-24, -20, -16, -12, -8, -4].flatMap((y, i) => [R(-5, y, 10, 2, '#2a2e36'), R(2, y, 1, 1, i % 2 ? '#40ff80' : '#40c0ff'), R(4, y, 1, 1, i % 3 ? '#40c0ff' : '#ff4060')])];
  S.server.light = [0, -14, '#40c0ff'];
  S.computer = [R(-10, -8, 20, 2, '#6a5038'), R(-9, -6, 2, 6, '#5a4030'), R(7, -6, 2, 6, '#5a4030'), ...box(-5, -16, 10, 7, rp('#2e323c')), R(-4, -15, 8, 5, 'A1'), R(-3, -14, 4, 1, 'A2'), R(-3, -12, 6, 1, 'A2'), R(-1, -9, 2, 1, '#2e323c')];
  S.computer.light = [0, -12, 'A1'];
  S.tesla = [...box(-5, -6, 10, 6, rp('#5a626c')), ...box(-2, -26, 4, 20, rp('#c87a3a')), ...[-23, -19, -15, -11].map(y => R(-3, y, 6, 1, '#8a4a1a')), C(0, -29, 4, '#b8bcc4'), C(-1, -30, 2, '#e8ecf2')];
  S.tesla.light = [0, -29, '#9fd8ff'];
  S.lander = [R(-9, -6, 1, 6, '#b8bcc4'), R(8, -6, 1, 6, '#b8bcc4'), R(-11, -1, 4, 1, '#b8bcc4'), R(7, -1, 4, 1, '#b8bcc4'), ...box(-7, -16, 14, 10, rp('#d8b048')), ...box(-4, -22, 8, 6, rp('#c8ccd2')), R(-1, -20, 2, 2, '#2a3448'), R(3, -27, 1, 5, '#8a9098'), C(3, -28, 1, '#ff4040'), R(-6, -11, 12, 1, '#a88a30')];
  S.rover = [...box(-9, -10, 18, 5, rp('#c8ccd2')), ...wheel(-7, -3, 2), ...wheel(0, -3, 2), ...wheel(7, -3, 2), R(5, -16, 1, 6, '#8a9098'), R(4, -18, 4, 2, '#3a3f48'), R(-8, -12, 10, 2, '#2a4a8a'), R(-8, -12, 10, 1, '#4a7ad8')];
  // ---------------- toys ----------------
  S.blocks = [...box(-8, -8, 8, 8, rp('#e04848')), ...box(0, -8, 8, 8, rp('#4878e0')), ...box(-4, -16, 8, 8, rp('#f0c030')), R(-5, -6, 1, 4, '#ffffff'), R(-6, -6, 3, 1, '#ffffff'), R(3, -6, 2, 4, '#ffffff'), R(-1, -14, 2, 4, '#ffffff')];
  S.teddy = [C(0, -6, 5, '#a8743a'), C(0, -14, 4, '#a8743a'), C(-3, -17, 2, '#a8743a'), C(3, -17, 2, '#a8743a'), C(0, -13, 2, '#d8b088'), R(-2, -15, 1, 1, '#1a1a1a'), R(1, -15, 1, 1, '#1a1a1a'), C(0, -5, 3, '#d8b088'), C(-5, -8, 2, '#8a5a2a'), C(5, -8, 2, '#8a5a2a'), C(-3, -1, 2, '#8a5a2a'), C(3, -1, 2, '#8a5a2a'), R(-2, -10, 4, 1, '#e04848')];
  S.ball = [C(0, -7, 7, '#e04848'), R(-7, -8, 14, 2, '#ffffff'), C(-3, -10, 2, '#ff9a9a'), C(0, -7, 2, '#4878e0')];
  S.train = [...box(-12, -10, 10, 8, rp('#e04848')), ...box(-12, -16, 6, 6, rp('#4878e0')), ...box(0, -8, 10, 6, rp('#f0c030')), R(-5, -14, 2, 4, '#333840'), R(-2, -5, 2, 1, '#555'), ...wheel(-10, -2, 2), ...wheel(-4, -2, 2), ...wheel(2, -2, 2), ...wheel(8, -2, 2)];
  // ---------------- liminal ----------------
  S.chair = [R(-4, -8, 8, 2, '#2a2e36'), R(-4, -16, 2, 8, '#2a2e36'), R(-4, -16, 1, 8, '#4a505a'), R(-1, -6, 2, 4, '#555c66'), R(-4, -2, 8, 1, '#555c66'), C(-4, -1, 1, '#1a1a1a'), C(4, -1, 1, '#1a1a1a')];
  S.desk = [R(-12, -10, 24, 2, '#b89a70'), R(-12, -10, 24, 1, '#d8bc90'), R(-11, -8, 2, 8, '#8a7050'), ...box(3, -8, 7, 8, rp('#a88a60')), R(5, -6, 3, 1, '#5a4a30'), R(5, -3, 3, 1, '#5a4a30')];
  S.wet_sign = [T(-5, 0, 5, 0, 0, -13, '#f0c020'), T(-5, 0, 0, 0, 0, -13, '#f8d850'), R(0, -10, 1, 5, '#1a1a1a'), R(0, -4, 1, 1, '#1a1a1a')];
  S.plant = [...box(-3, -6, 6, 6, rp('#b86a3a')), R(-4, -7, 8, 1, '#8a4a20'), ...cluster([[0, -11, 4], [-3, -9, 3], [3, -9, 3], [0, -14, 3]], 'L')];
  S.cooler = [...box(-3, -12, 6, 12, rp('#e8e8ec')), ...box(-3, -20, 6, 8, ['#4a90c0', '#8fc8ec', '#d8f0ff']), R(-2, -9, 1, 1, '#3070d0'), R(1, -9, 1, 1, '#d03030')];
  S.lounger = [R(-9, -5, 13, 2, '#f4f4f4'), R(-9, -4, 13, 1, '#4ab0e0'), R(3, -10, 2, 6, '#f4f4f4'), R(4, -11, 2, 2, '#f4f4f4'), R(-8, -3, 1, 3, '#c8ccd2'), R(2, -3, 1, 3, '#c8ccd2')];
  S.ladder = [R(-4, -16, 1, 16, '#c8ccd2'), R(3, -16, 1, 16, '#c8ccd2'), R(-4, -17, 3, 1, '#c8ccd2'), R(1, -17, 3, 1, '#c8ccd2'), ...[-12, -8, -4].map(y => R(-4, y, 8, 1, '#a8b0b8'))];
  S.extinguisher = [...box(-2, -10, 5, 10, rp('#d03030')), R(-1, -12, 3, 2, '#333840'), R(2, -11, 2, 1, '#333840'), R(-1, -6, 3, 2, '#ffffff')];
  S.cabinet = [...box(-5, -16, 10, 16, rp('#8a9098')), ...[-15, -10, -5].flatMap(y => [R(-4, y, 8, 4, '#7a8088'), R(-1, y + 1, 2, 1, '#3a3f48')])];

  // foliage, wood, stone and accent colours, and which props stand on which stages
  const P = (L, Tw, St, A, F) => ({ L: rp(L), T: rp(Tw), S: rp(St), A: A.map(rp), F });
  const TH = {
    sky: { pal: P('#4caa3c', '#7a5030', '#9aa2ac', ['#e04848', '#ffb030', '#ff7ac8'], 1), ground: ['#5cb848', '#3e8a32', '#8a5a30'], near: [['tree_round', 3], ['tree_oak', 3], ['bush', 3], ['flowers', 2], ['grass', 3], ['rock', 1], ['hay', 1]], far: [['tree_round', 3], ['tree_pine', 2], ['tree_oak', 2], ['bush', 2]] },
    yard: { pal: P('#6a8a3a', '#6a4a2a', '#8a8478', ['#c83030', '#3a6ab8', '#e0a020', '#3a8a4a'], 0), ground: ['#8a7458', '#5e4e3a', '#4a3e30'], near: [['wreck', 3], ['tires', 3], ['barrel', 2], ['container', 2], ['crate', 2], ['fence', 2], ['dumpster', 1], ['cone', 2], ['bush_small', 2], ['crate_hazard', 1]], far: [['crane', 2], ['container', 3], ['wreck', 2], ['tires', 2], ['tree_dead', 1]] },
    city: { pal: P('#3a9a5a', '#5a4030', '#8a8f98', ['#e04848', '#3a7ad8', '#f0c030', '#48b878', '#ff6ad5'], 0), ground: ['#6a6478', '#45405a', '#2e2a3c'], near: [['lamp', 3], ['traffic', 1], ['hydrant', 2], ['bench', 2], ['trash', 2], ['vending', 1], ['car', 3], ['booth', 1], ['neon', 2], ['tree_round', 2], ['cone', 1], ['ac', 1]], far: [['bld_brick', 3], ['bld_gray', 3], ['bld_glass', 2], ['bld_shop', 2], ['water_tower', 2], ['billboard', 2]] },
    foundry: { pal: P('#4a3a2a', '#3a2418', '#5a4a44', ['#c83030', '#e0a020', '#8a949e'], 0), ground: ['#3a2a24', '#24180f', '#1a1008'], near: [['furnace', 2], ['pipes', 3], ['barrel', 2], ['gear', 2], ['crate_metal', 2], ['tank', 1], ['crate_hazard', 1]], far: [['smokestack', 3], ['tank', 2], ['crane', 1], ['pipes', 2], ['tree_dead', 1]] },
    ice: { pal: P('#2e6a6a', '#5a4030', '#9ab8d0', ['#d03030', '#3a7ad8'], 0), ground: ['#f2f8ff', '#cfe2f4', '#9ab8d8'], near: [['tree_pine', 4], ['ice_spike', 2], ['rock', 2], ['snowman', 1], ['bush_small', 1], ['crate', 1]], far: [['tree_pine', 5], ['ice_spike', 2], ['rock_flat', 1]], snow: 1 },
    saw: { pal: P('#d8762a', '#6a4020', '#8a7a6a', ['#c83030', '#e0a020'], 0), ground: ['#8a5a30', '#5e3a1e', '#3e2614'], near: [['tree_round', 3], ['tree_pine', 2], ['log_pile', 3], ['stump', 3], ['bush', 2], ['mushroom', 2], ['barrel_wood', 1], ['crate', 1]], far: [['tree_pine', 4], ['tree_round', 3], ['tree_oak', 2]] },
    moon: { pal: P('#5a6a8a', '#4a4a5a', '#8a8a9a', ['#40c0ff', '#a070ff'], 0), ground: ['#8a8a98', '#5e5e6c', '#3a3a48'], near: [['lander', 1], ['rover', 2], ['dish', 2], ['rock', 3], ['crystal', 2], ['crate_metal', 1]], far: [['rock_flat', 3], ['rock', 3], ['dish', 1], ['crystal', 2]] },
    temple: { pal: P('#2e8a3a', '#6a4a2a', '#7a8a6a', ['#40e0a0', '#e0a020'], 0), ground: ['#3e7a32', '#2a5a24', '#1e3e1a'], near: [['tree_palm', 3], ['statue_head', 2], ['pillar_broken', 2], ['torch', 2], ['bush', 3], ['tree_willow', 1], ['chest', 1], ['sack', 1]], far: [['tree_palm', 3], ['pillar', 3], ['tree_willow', 2], ['statue_head', 1]] },
    storm: { pal: P('#3a4a3a', '#3a3030', '#6a707a', ['#8a90a0'], 0), ground: ['#3a404a', '#262a32', '#181a20'], near: [['tree_dead', 4], ['gravestone', 3], ['pillar_broken', 2], ['rock', 2], ['bush_small', 1], ['torch', 1]], far: [['tree_dead', 4], ['pillar', 2], ['gravestone', 2]] },
    factory: { pal: P('#3a6a4a', '#5a4030', '#7a828c', ['#e0a020', '#3a7ad8', '#c83030', '#48a868'], 0), ground: ['#5a626c', '#3e444c', '#2a2e34'], near: [['conveyor', 3], ['robot_arm', 2], ['crate_metal', 2], ['barrel', 2], ['gear', 1], ['crate_hazard', 1], ['pipes', 1], ['crate', 1]], far: [['tank', 3], ['smokestack', 2], ['container', 2], ['pipes', 2]] },
    toy: { pal: P('#ff8ac8', '#f4efe6', '#c8b8e8', ['#ff6ab0', '#6ad8ff', '#ffd040', '#8aff9a'], 1), ground: ['#ffc8e8', '#ff9ad0', '#d870b0'], near: [['blocks', 3], ['teddy', 2], ['ball', 2], ['tree_lolli', 3], ['train', 2], ['tree_round', 1]], far: [['tree_lolli', 4], ['blocks', 2], ['tree_round', 2]] },
    lab: { pal: P('#3aa08a', '#3a3f48', '#6a7a8a', ['#40e0a0', '#40c0ff', '#a070ff'], 0), ground: ['#3a4a5a', '#283440', '#1a222c'], near: [['tube', 3], ['server', 2], ['computer', 2], ['tesla', 2], ['crate_hazard', 1], ['cabinet', 1]], far: [['tank', 2], ['server', 3], ['tube', 2]] },
    desert: { pal: P('#8a9a3a', '#8a5a30', '#c87850', ['#d84030', '#e0a020'], 0), ground: ['#e8b870', '#c8904a', '#9a6a34'], near: [['cactus', 4], ['rock', 2], ['skull', 2], ['tree_palm', 1], ['tree_dead', 1], ['bush_small', 1], ['barrel_wood', 1], ['sack', 1]], far: [['cactus', 3], ['rock_flat', 2], ['rock', 2], ['tree_palm', 1]] },
    eclipse: { pal: P('#6a3a8a', '#3a2440', '#5a4a6a', ['#c070ff', '#ff4080'], 0), ground: ['#3a2a4a', '#261a34', '#160e20'], near: [['obelisk', 2], ['crystal', 3], ['tree_dead', 2], ['pillar_broken', 2], ['torch', 2], ['gravestone', 1]], far: [['obelisk', 2], ['pillar', 2], ['tree_dead', 2], ['crystal', 2]] },
    dawn: { pal: P('#ff9ac0', '#6a4a3a', '#c8a8b8', ['#ff7aa8', '#ffd0e0'], 1), ground: ['#8ab868', '#6a9a50', '#4a6a3a'], near: [['tree_round', 4], ['pillar_broken', 2], ['statue_head', 1], ['bush', 3], ['flowers', 3], ['bench', 1]], far: [['tree_round', 3], ['pillar', 3], ['tree_oak', 2]] },
    swamp: { pal: P('#4a6a2a', '#3a3020', '#5a6a5a', ['#a0e060', '#e0a020'], 0), ground: ['#3e4a2a', '#2a3420', '#1a2214'], near: [['tree_willow', 3], ['tree_dead', 2], ['reeds', 3], ['mushroom', 2], ['bush', 2], ['stump', 2], ['bucket', 1]], far: [['tree_willow', 3], ['tree_dead', 3], ['reeds', 2]] },
    lim_back: { pal: P('#5a8a4a', '#6a5030', '#9a8a60', ['#d8c060'], 0), near: [['wet_sign', 2], ['chair', 2], ['bucket', 1], ['plant', 1], ['cabinet', 1]] },
    lim_pool: { pal: P('#4aa060', '#c8ccd2', '#c8d8e0', ['#4ab0e0'], 0), near: [['lounger', 3], ['ladder', 2], ['plant', 2], ['wet_sign', 1]] },
    lim_office: { pal: P('#3a8a4a', '#6a5030', '#8a9098', ['#40c0ff'], 0), near: [['desk', 3], ['chair', 3], ['cooler', 1], ['plant', 2], ['cabinet', 2], ['computer', 1]] },
    lim_stair: { pal: P('#4a7a4a', '#5a4030', '#8a8a8a', ['#d03030'], 0), near: [['extinguisher', 2], ['bucket', 2], ['cabinet', 1], ['crate', 1], ['wet_sign', 1]] },
  };
  return { S, TH, rp, mx };
})();

// ---------------- drawing (web) ----------------
const BGP_CACHE = {};
function bgpCol(c, pal, ai) { if (c[0] === '#') return c; const k = c[0], i = +c[1]; if (k === 'A') return pal.A[ai % pal.A.length][i]; return (pal[k] || pal.S)[i]; }
// a prop as a crisp pixel sprite with a dark outline, cached per palette
function bgpSprite(name, pal, ai, key) {
  const ck = name + '|' + key + '|' + ai; if (BGP_CACHE[ck]) return BGP_CACHE[ck];
  const parts = BGP.S[name]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of parts) {
    if (p[0] === 'r') { x0 = Math.min(x0, p[1]); y0 = Math.min(y0, p[2]); x1 = Math.max(x1, p[1] + p[3]); y1 = Math.max(y1, p[2] + p[4]); }
    else if (p[0] === 'c') { x0 = Math.min(x0, p[1] - p[3]); y0 = Math.min(y0, p[2] - p[3]); x1 = Math.max(x1, p[1] + p[3] + 1); y1 = Math.max(y1, p[2] + p[3] + 1); }
    else { for (let i = 1; i < 7; i += 2) { x0 = Math.min(x0, p[i]); y0 = Math.min(y0, p[i + 1]); x1 = Math.max(x1, p[i] + 1); y1 = Math.max(y1, p[i + 1] + 1); } }
  }
  x0 = Math.floor(x0); y0 = Math.floor(y0); x1 = Math.ceil(x1); y1 = Math.ceil(y1);
  const w = x1 - x0 + 2, h = y1 - y0 + 2, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.translate(1 - x0, 1 - y0);
  for (const p of parts) {
    g.fillStyle = bgpCol(p[p.length - 1], pal, ai);
    if (p[0] === 'r') g.fillRect(Math.round(p[1]), Math.round(p[2]), Math.round(p[3]), Math.round(p[4]));
    else if (p[0] === 'c') { const r = Math.round(p[3]); for (let yy = -r; yy <= r; yy++) { const hw = Math.floor(Math.sqrt(r * r - yy * yy) + .5); g.fillRect(p[1] - hw, p[2] + yy, hw * 2 + 1, 1); } }
    else { const P = [[p[1], p[2]], [p[3], p[4]], [p[5], p[6]]], ya = Math.min(P[0][1], P[1][1], P[2][1]), yb = Math.max(P[0][1], P[1][1], P[2][1]);
      for (let y = Math.floor(ya); y < Math.ceil(yb); y++) { const yc = y + .5, xs = []; for (let i = 0; i < 3; i++) { const [ax, ay] = P[i], [bx, by] = P[(i + 1) % 3]; if ((ay <= yc && by > yc) || (by <= yc && ay > yc)) xs.push(ax + (yc - ay) / (by - ay) * (bx - ax)); } if (xs.length >= 2) { const l = Math.round(Math.min(...xs)), rr = Math.round(Math.max(...xs)); if (rr > l) g.fillRect(l, y, rr - l, 1); } } }
  }
  // 1-pixel outline in a darker shade of whatever it borders
  const id = g.getImageData(0, 0, w, h), d = id.data, src = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (src[i + 3]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = (yy * w + xx) * 4; if (src[j + 3]) { d[i] = src[j] * .3; d[i + 1] = src[j + 1] * .3; d[i + 2] = src[j + 2] * .35; d[i + 3] = 235; break; } }
  }
  g.putImageData(id, 0, 0);
  const out = { c, ox: x0 - 1, oy: y0 - 1, w, h }; BGP_CACHE[ck] = out; return out;
}
function bgpPick(list, r) { let t = 0; for (const [, wt] of list) t += wt; let v = r() * t; for (const [n, wt] of list) { v -= wt; if (v <= 0) return n; } return list[0][0]; }
// a pixel ground strip the props stand on
function bgpGround(g, a, b, y, cols, px, r, snow) {
  g.fillStyle = cols[1]; g.fillRect(a, y, b - a, 2000);
  g.fillStyle = cols[0]; g.fillRect(a, y, b - a, px * 2);
  g.fillStyle = cols[2]; for (let x = a; x < b; x += px * (3 + Math.floor(r() * 6))) { g.fillRect(Math.round(x / px) * px, y + px * (3 + Math.floor(r() * 10)), px * (1 + Math.floor(r() * 3)), px); }
  if (snow) { g.fillStyle = '#ffffff'; g.fillRect(a, y - px, b - a, px); }
  for (let x = a; x < b; x += px * (2 + Math.floor(r() * 5))) { g.fillStyle = cols[0]; g.fillRect(Math.round(x / px) * px, y - px, px, px); }
}
// one row of props across the whole backdrop
function bgpRow(m, th, list, p, ground, px, fogK, dense) {
  const pal = th.pal, key = m.def.theme, fog = m.theme.fog || '#8899aa';
  return makeLayer(m, p, ground - 260, ground + 500, (g, r, a, b) => {
    g.imageSmoothingEnabled = false;
    if (th.ground) bgpGround(g, a, b, ground, th.ground, px, r, th.snow);
    m.propLights = m.propLights || [];
    let x = a + r() * 60;
    while (x < b) {
      const n = bgpPick(list, r), ai = Math.floor(r() * 9), s = bgpSprite(n, pal, ai, key), w = s.w * px;
      const sx = Math.round(x / px) * px;
      g.drawImage(s.c, sx + s.ox * px, ground + s.oy * px, w, s.h * px);
      const L = BGP.S[n].light; if (L && p > .6) m.propLights.push({ x: sx + L[0] * px, y: ground + L[1] * px, p, col: L[2][0] === '#' ? L[2] : bgpCol(L[2], pal, ai) });
      x += w * (dense ? .55 : .8) + px * (4 + r() * 30);
    }
    // distance haze
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = fogK; g.fillStyle = fog; g.fillRect(a, ground - 400, b - a, 1400); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }, p > .6 ? .75 : .5);
}
const _buildLayersP = buildLayers;
buildLayers = function (m) {
  const L = _buildLayersP(m), th = BGP.TH[m.def.theme]; m.propLights = [];
  if (!th) return L;
  try {
    if (m.def.liminal) {
      const fy = m.def.floorY || m.H * .8;
      L.push(makeLayer(m, .97, fy - 200, fy + 40, (g, r, a, b) => { g.imageSmoothingEnabled = false; let x = a + 140; while (x < b) { const n = bgpPick(th.near, r), s = bgpSprite(n, th.pal, Math.floor(r() * 9), m.def.theme); g.drawImage(s.c, Math.round(x) + s.ox * 3, fy + s.oy * 3, s.w * 3, s.h * 3); x += s.w * 3 + 90 + r() * 260; } }, .95));
      return L;
    }
    const B = m.H * .82;
    L.push(bgpRow(m, th, th.far, .45, B - 70, 3, .38, true));
    L.push(bgpRow(m, th, th.near, .72, B + 25, 4, .12, false));
  } catch (e) { console.warn('props', e); }
  return L.sort((a, b) => a.p - b.p);
};
