
// ================================================================
//  STAGES
// ================================================================
const S = (x, y, w, h, o = {}) => Object.assign({ x, y, w, h, oneway: false }, o);
const PLANKS = (x0, y, n, w, o = {}) => Array.from({ length: n }, (_, i) => S(x0 + i * w, y, w, 18, Object.assign({ loose: true, hp: 30, style: 'wood' }, o)));
const VIADUCT = (x0, y0, x1, ground) => {
  const out = [], bw = 60, bh = 38;
  for (let x = x0; x + bw <= x1 + 1; x += bw) out.push(S(x, y0, bw, bh, { hp: 40, crumb: true }));
  for (let px = x0; px + bw <= x1 + 1; px += bw * 5) for (let y = y0 + bh; y + bh <= ground + 1; y += bh) out.push(S(px, y, bw, bh, { hp: 40, crumb: true }));
  return out;
};
// a viaduct built from real physics crates (40x40): pillars of stacked crates with a crate deck on top
const CRATE_BRIDGE = (x0, x1, ground, pillarH, every) => {
  const out = [], top = ground - pillarH * 40, sleep = { sleep: true };
  for (let x = x0 + 20; x <= x1 - 20; x += 40) out.push(['box', x, top, sleep]);
  for (let x = x0 + 20; x <= x1 - 20; x += 40 * every) for (let k = 0; k < pillarH; k++) out.push(['box', x, ground - k * 40, sleep]);
  return out;
};
const STACK = (x, y, rows, cols) => { const a = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols - (r % 2 ? 1 : 0); c++) a.push(['box', x + c * 41 + (r % 2 ? 20 : 0), y - r * 40]); return a; };
const O = (x, y, w, o = {}) => Object.assign({ x, y, w, h: 16, oneway: true }, o);
const THEMES = {
  city: { sky: ['#07061a', '#241048', '#c2386a'], plat: 'building', fog: '#3a1450', light: '#ff4fd8', weather: 'rain', sun: { c: '#ffe6f2', r: 60, x: .78, y: .2, glow: '#ff6ad5' } },
  foundry: { sky: ['#0d0302', '#3a0d05', '#ff5a1a'], plat: 'metal', fog: '#ff4a10', light: '#ff7a1a', weather: 'embers' },
  ice: { sky: ['#071630', '#2a5e98', '#bfe2ff'], plat: 'ice', fog: '#cfeaff', light: '#bff4ff', weather: 'snow', sun: { c: '#ffffff', r: 34, x: .2, y: .18, glow: '#bfe8ff' } },
  sky: { sky: ['#1f6fd0', '#6fb8ff', '#ffe6bd'], plat: 'grass', fog: '#ffffff', light: '#fff2b0', weather: 'birds', sun: { c: '#fff8d8', r: 70, x: .8, y: .16, glow: '#fff1a8' } },
  saw: { sky: ['#1b0f16', '#6b2d2a', '#ffad4a'], plat: 'wood', fog: '#ff9a4a', light: '#ffb060', weather: 'leaves', sun: { c: '#ffd890', r: 90, x: .5, y: .62, glow: '#ff8a3a' } },
  moon: { sky: ['#000003', '#04041a', '#12123a'], plat: 'moon', fog: '#5a6cff', light: '#9fb4ff', weather: 'none' },
  temple: { sky: ['#03100b', '#0d3424', '#4e8a5c'], plat: 'stone', fog: '#7fd6a0', light: '#ffcf6a', weather: 'dust' },
  storm: { sky: ['#03050a', '#141b2a', '#384660'], plat: 'rock', fog: '#8aa0c8', light: '#cfe0ff', weather: 'heavyrain' },
  factory: { sky: ['#0a0d12', '#1b2632', '#3b5468'], plat: 'metal', fog: '#5ab0ff', light: '#ffb020', weather: 'sparks' },
  toy: { sky: ['#ff7cc8', '#ffc4e6', '#fff1b8'], plat: 'toy', fog: '#ffffff', light: '#ffffff', weather: 'confetti', sun: { c: '#fffbe0', r: 60, x: .15, y: .2, glow: '#fff4a0' } },
};
Object.assign(THEMES, {
  lab: { sky: ['#03060d', '#0b182b', '#1a3350'], plat: 'metal', fog: '#3ad0ff', light: '#3ad0ff', weather: 'dust' },
  desert: { sky: ['#2a1438', '#c95f4c', '#ffcf86'], plat: 'sand', fog: '#ffb070', light: '#ffd08a', weather: 'dust', sun: { c: '#fff0c8', r: 100, x: .3, y: .5, glow: '#ff9a4a' } },
  eclipse: { sky: ['#05020c', '#170828', '#38103e'], plat: 'metal', fog: '#ff3d6a', light: '#ff3d6a', weather: 'embers' },
  dawn: { sky: ['#2b1d4a', '#e0708a', '#ffd2a0'], plat: 'stone', fog: '#ffb8a0', light: '#ffd9a8', weather: 'dust', sun: { c: '#fff3d8', r: 90, x: .22, y: .56, glow: '#ff9a6a' } },
  swamp: { sky: ['#06120f', '#1c3b33', '#7aa77a'], plat: 'wood', fog: '#9fd6a8', light: '#d8ffb0', weather: 'leaves', sun: { c: '#f2ffd8', r: 46, x: .7, y: .24, glow: '#bfff9a' } },
  yard: { sky: ['#120a08', '#4a2216', '#d8743a'], plat: 'metal', fog: '#ff9a5a', light: '#ffb060', weather: 'dust', sun: { c: '#ffd0a0', r: 80, x: .74, y: .58, glow: '#ff7a3a' } },
});
const MAPS = [
  { id: 'roof', name: 'Neon Rooftops', theme: 'city', W: 1800, H: 1000, gim: 'Rain-slick rooftops',
    plats: [S(80, 620, 420, 800), S(640, 700, 520, 800), S(1300, 600, 420, 800), O(200, 470, 200), O(800, 530, 220), O(1400, 450, 200), O(530, 370, 150), O(1120, 370, 150), O(850, 240, 100)],
    props: [['box', 720, 700], ['box', 720, 660], ['barrel', 1090, 700], ['box', 1360, 600]],
    spawns: [[260, 620], [1520, 600], [900, 700], [300, 470]] },
  { id: 'foundry', name: 'Magma Foundry', theme: 'foundry', W: 2000, H: 1150, gim: 'Rising lava · geysers',
    plats: [S(100, 820, 380, 70), S(810, 840, 380, 70), S(1520, 820, 380, 70), O(340, 620, 260), O(1400, 620, 260), O(860, 580, 280),
      S(560, 720, 170, 22, { move: { dx: 700, dy: 0, period: 7 } }), O(140, 420, 200), O(1660, 420, 200), O(900, 370, 200)],
    props: [['barrel', 300, 820], ['box', 1000, 840], ['barrel', 1700, 820]],
    spawns: [[280, 820], [1700, 820], [1000, 840], [1000, 580]], lava: { base: 1010, peak: 760, period: 17 }, geysers: [{ x: 600, w: 80, period: 7.5, phase: 0 }, { x: 1320, w: 80, period: 7.5, phase: .5 }] },
  { id: 'frost', name: 'Frostbite Peak', theme: 'ice', W: 2000, H: 1150, gim: 'Slippery ice · wind gusts',
    plats: [S(0, 560, 260, 800, { style: 'rock' }), S(1740, 560, 260, 800, { style: 'rock' }), S(380, 780, 1240, 90, { mat: 'ice' }),
      O(500, 580, 240, { mat: 'ice' }), O(1260, 580, 240, { mat: 'ice' }), O(860, 430, 280, { mat: 'ice' }), O(110, 380, 150, { mat: 'ice' }), O(1740, 380, 150, { mat: 'ice' })],
    props: [['box', 900, 780], ['box', 1100, 780], ['barrel', 1000, 430]],
    spawns: [[150, 560], [1850, 560], [700, 780], [1300, 780]], wind: true },
  { id: 'sky', name: 'Sky Citadel', theme: 'sky', W: 2800, H: 1650, gim: 'Huge arena · lifts',
    plats: [S(1100, 1000, 600, 120), S(300, 1150, 450, 110), S(2050, 1150, 450, 110), S(120, 720, 300, 60), S(2380, 720, 300, 60),
      S(830, 930, 160, 24, { move: { dx: 0, dy: -330, period: 5 }, style: 'metal' }), S(1810, 930, 160, 24, { move: { dx: 0, dy: -330, period: 5, phase: .5 }, style: 'metal' }),
      S(1150, 560, 500, 50), O(1190, 380, 140), O(1470, 380, 140), O(560, 790, 170), O(2070, 790, 170), O(1330, 230, 140)],
    props: [['box', 1200, 1000], ['box', 1600, 1000], ['barrel', 1400, 560], ['box', 500, 1150]],
    spawns: [[520, 1150], [2280, 1150], [1250, 1000], [1550, 1000]] },
  { id: 'saw', name: 'Sawmill', theme: 'saw', W: 1900, H: 1150, gim: 'Saw blades · breakable planks',
    plats: [S(0, 900, 700, 300), S(1200, 900, 700, 300), S(700, 1040, 500, 160), O(760, 700, 380, { hp: 70 }), O(180, 680, 260), O(1460, 680, 260), O(560, 480, 200), O(1140, 480, 200), O(860, 300, 180)],
    props: [['box', 300, 900], ['box', 340, 900], ['box', 320, 860], ['box', 1600, 900], ['barrel', 1500, 900]],
    spawns: [[250, 900], [1650, 900], [820, 700], [1240, 480]],
    saws: [{ ax: 770, ay: 1010, bx: 1130, by: 1010, r: 62, period: 3.2 }, { ax: 950, ay: 390, bx: 950, by: 610, r: 44, period: 4 }] },
  { id: 'moon', name: 'Lunar Outpost', theme: 'moon', W: 2200, H: 1350, grav: .45, gim: 'Low gravity',
    plats: [S(150, 1050, 800, 300), S(1250, 1050, 800, 300), O(400, 800, 260, { style: 'metal' }), O(1540, 800, 260, { style: 'metal' }), O(970, 700, 260, { style: 'metal' }),
      O(600, 500, 200, { style: 'metal' }), O(1400, 500, 200, { style: 'metal' }), O(1000, 320, 200, { style: 'metal' })],
    props: [['box', 500, 1050], ['box', 1700, 1050], ['barrel', 1100, 700], ['box', 1740, 1050]],
    spawns: [[350, 1050], [1850, 1050], [1100, 700], [700, 500]] },
  { id: 'temple', name: 'Sunken Temple', theme: 'temple', W: 1900, H: 1250, gim: 'Crumbling floors · spike pit',
    plats: [S(150, 820, 220, 600), S(1530, 820, 220, 600), S(850, 860, 200, 500), O(420, 760, 150, { crumble: true }), O(630, 680, 150, { crumble: true }), O(1120, 680, 150, { crumble: true }), O(1330, 760, 150, { crumble: true }),
      S(480, 460, 300, 40), S(1120, 460, 300, 40), O(870, 590, 160, { crumble: true }), O(860, 300, 180)],
    spikes: [{ x: -200, y: 1160, w: 2300, h: 120 }],
    props: [['box', 250, 820], ['box', 1650, 820], ['barrel', 950, 860]],
    spawns: [[260, 820], [1640, 820], [950, 860], [630, 460]] },
  { id: 'storm', name: 'Storm Spire', theme: 'storm', W: 1800, H: 1150, gim: 'Lightning strikes',
    plats: [S(200, 850, 1400, 400), S(820, 560, 160, 290), O(350, 660, 240), O(1210, 660, 240), O(580, 450, 170), O(1050, 450, 170), O(160, 480, 140), O(1500, 480, 140)],
    props: [['barrel', 400, 850], ['barrel', 1400, 850], ['box', 700, 850], ['box', 1100, 850]],
    spawns: [[540, 850], [1260, 850], [900, 560], [470, 660]], lightning: true },
  { id: 'factory', name: 'Assembly Line', theme: 'factory', W: 2000, H: 1150, gim: 'Conveyors · crushers',
    plats: [S(100, 880, 800, 70, { conv: 220 }), S(1100, 880, 800, 70, { conv: -220 }), O(300, 660, 400, { conv: -160 }), O(1300, 660, 400, { conv: 160 }), S(850, 560, 300, 40), O(180, 430, 200), O(1620, 430, 200), O(900, 330, 200)],
    crushers: [{ x: 430, w: 120, period: 4.6, phase: 0 }, { x: 1450, w: 120, period: 4.6, phase: .5 }],
    props: [['box', 200, 880], ['box', 1800, 880], ['barrel', 1000, 560]],
    spawns: [[280, 430], [1720, 430], [1000, 560], [1000, 330]] },
  { id: 'bounce', name: 'Bounce Castle', theme: 'toy', W: 1900, H: 1150, gim: 'Bounce pads',
    plats: [S(100, 900, 500, 90), S(1300, 900, 500, 90), S(800, 985, 300, 40, { bouncy: true }), S(30, 620, 110, 30, { bouncy: true }), S(1760, 620, 110, 30, { bouncy: true }),
      O(300, 660, 200), O(1400, 660, 200), O(820, 520, 260), O(600, 340, 160), O(1140, 340, 160)],
    props: [['box', 300, 900], ['box', 1600, 900], ['barrel', 950, 520]],
    spawns: [[300, 900], [1600, 900], [950, 520], [400, 660]] },
  { id: 'glacier', name: 'Glacier Span', theme: 'ice', W: 2200, H: 1200, gim: 'Collapsing bridge',
    plats: [S(0, 700, 420, 800, { style: 'rock' }), S(1780, 700, 420, 800, { style: 'rock' }), ...PLANKS(420, 700, 16, 85),
      O(700, 500, 200, { mat: 'ice' }), O(1300, 500, 200, { mat: 'ice' }), O(1000, 330, 200, { mat: 'ice' }), O(110, 480, 170, { mat: 'ice' }), O(1920, 480, 170, { mat: 'ice' })],
    props: [['barrel', 1100, 700], ['box', 640, 700], ['box', 1560, 700]],
    spawns: [[220, 700], [1980, 700], [800, 500], [1400, 500]] },
  { id: 'canyon', name: 'Crate Canyon', theme: 'desert', W: 2100, H: 1150, gim: 'Topple the stacks',
    plats: [S(100, 820, 500, 400), S(800, 880, 500, 300), S(1500, 820, 500, 400), O(620, 650, 160), O(1320, 650, 160), O(950, 560, 200), O(380, 520, 180), O(1540, 520, 180)],
    props: [...STACK(240, 820, 3, 3), ['barrel', 500, 820], ['barrel', 500, 776], ...STACK(960, 880, 4, 3), ['barrel', 1140, 880], ['barrel', 1250, 880], ...STACK(1720, 820, 3, 3), ['barrel', 1600, 820]],
    spawns: [[170, 820], [1930, 820], [1050, 560], [860, 880]] },
  { id: 'lab', name: 'Prism Lab', theme: 'lab', W: 2000, H: 1150, gim: 'Sweeping lasers',
    plats: [S(150, 900, 1700, 300), S(450, 640, 90, 260), S(1460, 640, 90, 260), O(240, 720, 180), O(1580, 720, 180), O(800, 660, 400), O(560, 450, 200), O(1240, 450, 200), O(900, 280, 200)],
    lasers: [{ x: 640, y: 110, a0: .3, a1: .7, period: 5.5, on: 3, off: 2.4, phase: 0 }, { x: 1360, y: 110, a0: .7, a1: .3, period: 5.5, on: 3, off: 2.4, phase: .5 }, { x: 168, y: 862, a0: 0, a1: 0, period: 1, on: 1, off: 3.6, phase: .3 }],
    props: [['box', 300, 900], ['box', 1700, 900], ['barrel', 1000, 660]],
    spawns: [[330, 720], [1670, 720], [1000, 660], [650, 450], [1350, 450]] },
  { id: 'trestle', name: 'Snowcap Trestles', theme: 'ice', W: 2200, H: 1200, gim: 'Shoot the supports · bridges tilt',
    plats: [S(0, 760, 300, 600, { style: 'rock' }), S(1900, 760, 300, 600, { style: 'rock' }), S(1040, 710, 120, 640, { style: 'rock' }),
      S(320, 700, 660, 22, { deck: 'A', mat: 'ice' }), S(370, 722, 44, 600, { hp: 70, sup: 'A' }), S(886, 722, 44, 600, { hp: 70, sup: 'A' }),
      S(1220, 700, 660, 22, { deck: 'B', mat: 'ice' }), S(1270, 722, 44, 600, { hp: 70, sup: 'B' }), S(1786, 722, 44, 600, { hp: 70, sup: 'B' }),
      O(1000, 520, 200, { mat: 'ice' }), O(90, 580, 160, { mat: 'ice' }), O(1950, 580, 160, { mat: 'ice' })],
    props: [['box', 640, 700], ['box', 1560, 700], ['barrel', 1100, 710]],
    spawns: [[150, 760], [2050, 760], [560, 700], [1640, 700]] },
  { id: 'viaduct', name: 'Crate Viaduct', theme: 'desert', W: 2200, H: 1150, gim: 'A bridge of crates · knock it down',
    plats: [S(0, 980, 2200, 400, { style: 'sand' }), O(240, 420, 200), O(1760, 420, 200), O(1000, 380, 200)],
    props: [...CRATE_BRIDGE(160, 1880, 980, 9, 6), ['barrel', 700, 980], ['barrel', 1500, 980]],
    spawns: [[120, 980], [2080, 980], [340, 420], [1860, 420]] },
  { id: 'yard', name: 'Wrecking Yard', theme: 'yard', W: 2200, H: 1150, gim: 'Wrecking ball · swinging platforms',
    plats: [S(250, 880, 1700, 300), S(330, 560, 80, 320), S(1790, 560, 80, 320), O(90, 700, 160), O(1950, 700, 160), O(480, 710, 170), O(1550, 710, 170),
      O(0, 0, 190, { swing: { ax: 760, ay: 110, len: 370, th: .25 } }), O(0, 0, 190, { swing: { ax: 1440, ay: 110, len: 370, th: -.25 } })],
    balls: [{ x: 1100, y: 100, len: 700, amp: .95, period: 5.4, r: 48 }],
    props: [...STACK(440, 880, 2, 2), ['barrel', 1720, 880], ['box', 1660, 880]],
    spawns: [[370, 560], [1830, 560], [290, 880], [1915, 880]] },
  { id: 'cinder', name: 'Cinder Furnace', theme: 'foundry', W: 2000, H: 1150, gim: 'Pillars heat up · lava floor',
    plats: [S(110, 860, 480, 60), S(1410, 860, 480, 60), S(760, 910, 480, 40), S(800, 470, 400, 40), S(965, 510, 70, 260, { heat: { period: 8, phase: .25 } }),
      S(30, 330, 80, 700, { heat: { period: 8, phase: 0 } }), S(1890, 330, 80, 700, { heat: { period: 8, phase: .5 } }),
      O(270, 640, 220), O(1510, 640, 220), O(840, 250, 320), S(640, 720, 80, 30), S(1280, 720, 80, 30)],
    props: [['box', 420, 860], ['barrel', 1580, 860], ['box', 1060, 910]],
    lava: { base: 1000, peak: 1000, period: 20 },
    spawns: [[300, 860], [1700, 860], [900, 470], [1100, 910]] },
  { id: 'thorn', name: 'Thornspire Hall', theme: 'storm', W: 2000, H: 1100, gim: 'Spiked spire · tick bomb', bomb: true,
    plats: [S(60, 900, 1880, 260), S(0, 260, 60, 900), S(1940, 260, 60, 900), S(984, 200, 32, 470, { spiky: true }), S(940, 160, 120, 40),
      O(240, 700, 220), O(1540, 700, 220), O(560, 520, 200), O(1240, 520, 200)],
    props: [['box', 300, 900], ['box', 1700, 900]],
    spawns: [[260, 900], [1740, 900], [640, 520], [1340, 520]] },
  { id: 'stacks', name: 'Dusty Junction', theme: 'desert', W: 2100, H: 1150, gim: 'Tumbling stacks · rolling barrels',
    plats: [S(80, 860, 1940, 300), O(300, 620, 220), O(1580, 620, 220), O(880, 520, 340), O(560, 380, 180), O(1360, 380, 180)],
    props: [...STACK(500, 860, 4, 3), ...STACK(1480, 860, 4, 3), ['barrel', 1000, 860], ['barrel', 1040, 860], ['barrel', 1020, 816], ['box', 960, 520], ['box', 1160, 520]],
    spawns: [[200, 860], [1900, 860], [1050, 520], [800, 860]] },
  { id: 'ruins', name: 'Sunrise Ruins', theme: 'dawn', W: 2000, H: 1150, gim: 'Crumbling bridge · saw pit',
    plats: [S(80, 880, 520, 300), S(1400, 880, 520, 300), O(620, 860, 140, { crumble: true }), O(780, 860, 140, { crumble: true }), O(940, 860, 120, { crumble: true }), O(1080, 860, 140, { crumble: true }), O(1240, 860, 140, { crumble: true }),
      S(860, 560, 280, 40), O(300, 640, 200), O(1500, 640, 200), O(560, 420, 180), O(1260, 420, 180), O(900, 250, 200)],
    saws: [{ ax: 640, ay: 1040, bx: 1360, by: 1040, r: 64, period: 4.2 }],
    props: [['box', 200, 880], ['box', 240, 880], ['box', 220, 840], ['barrel', 1700, 880]],
    spawns: [[330, 880], [1670, 880], [1000, 560], [400, 640]] },
  { id: 'bayou', name: 'Bayou Docks', theme: 'swamp', W: 2000, H: 1150, gim: 'Rotten planks · drifting raft · swinging dock',
    plats: [S(0, 820, 380, 500), S(1620, 820, 380, 500), ...PLANKS(380, 820, 4, 80), ...PLANKS(1300, 820, 4, 80),
      S(720, 880, 170, 24, { move: { dx: 390, dy: 0, period: 6.5 }, style: 'wood' }),
      O(220, 600, 200), O(1580, 600, 200), O(860, 560, 280), O(0, 0, 170, { swing: { ax: 1000, ay: 110, len: 280, th: .3 } })],
    props: [['barrel', 120, 820], ['box', 1840, 820], ['box', 1880, 820]],
    spawns: [[200, 820], [1800, 820], [1000, 560], [320, 600]] },
  { id: 'towers', name: 'Twin Towers', theme: 'city', W: 2200, H: 1300, gim: 'Lifts between towers · wind gusts', wind: true,
    plats: [S(180, 700, 540, 800), S(1480, 700, 540, 800), S(830, 1000, 160, 24, { move: { dx: 0, dy: -460, period: 6 }, style: 'metal' }), S(1210, 540, 160, 24, { move: { dx: 0, dy: 460, period: 6 }, style: 'metal' }),
      O(300, 480, 220), O(1680, 480, 220), O(980, 320, 240), O(60, 880, 120), O(2020, 880, 120)],
    props: [['box', 600, 700], ['box', 1600, 700], ['barrel', 1100, 320]],
    spawns: [[340, 700], [1860, 700], [580, 700], [1620, 700]] },
  { id: 'gearworks', name: 'Gear Works', theme: 'factory', W: 2000, H: 1150, gim: 'Conveyors · crushers · hot core',
    plats: [S(100, 880, 640, 70, { conv: 200 }), S(1260, 880, 640, 70, { conv: -200 }), S(740, 960, 520, 60, { style: 'metal' }), S(965, 640, 70, 320, { heat: { period: 9, phase: 0 } }),
      O(240, 660, 240), O(1520, 660, 240), S(800, 560, 400, 30, { style: 'metal' }), O(900, 360, 200)],
    crushers: [{ x: 300, w: 110, period: 5, phase: .2 }, { x: 1590, w: 110, period: 5, phase: .7 }],
    props: [['box', 160, 880], ['box', 1840, 880], ['barrel', 1100, 560]],
    spawns: [[600, 880], [1400, 880], [900, 560], [1100, 560]] },
  { id: 'skybridge', name: 'Cloud Bridges', theme: 'sky', W: 2600, H: 1400, gim: 'Thin bridges · bounce pads · gusts', wind: true,
    plats: [S(100, 900, 500, 80), S(2000, 900, 500, 80), S(900, 980, 800, 24, { style: 'metal' }), S(650, 1010, 140, 30, { bouncy: true }), S(1810, 1010, 140, 30, { bouncy: true }),
      O(480, 640, 260), O(1860, 640, 260), S(1100, 620, 400, 30), O(1180, 400, 240)],
    props: [['box', 300, 900], ['box', 2300, 900], ['barrel', 1300, 620]],
    spawns: [[300, 900], [2300, 900], [1100, 980], [1500, 980]] },
  { id: 'icelake', name: 'Frozen Lake', theme: 'ice', W: 2200, H: 1200, gim: 'Ice floor · shoot the pier legs',
    plats: [S(100, 860, 700, 300, { mat: 'ice' }), S(1400, 860, 700, 300, { mat: 'ice' }), S(800, 860, 600, 22, { deck: 'C', mat: 'ice' }), S(830, 882, 40, 500, { hp: 60, sup: 'C', style: 'rock' }), S(1330, 882, 40, 500, { hp: 60, sup: 'C', style: 'rock' }),
      O(300, 640, 220, { mat: 'ice' }), O(1680, 640, 220, { mat: 'ice' }), O(950, 560, 300, { mat: 'ice' }), O(1000, 360, 200, { mat: 'ice' })],
    props: [['box', 500, 860], ['box', 1700, 860], ['barrel', 1100, 560]],
    spawns: [[300, 860], [1900, 860], [600, 860], [1600, 860]] },
  { id: 'sprawl', name: 'Rooftop Sprawl', theme: 'sky', W: 5600, H: 2400, gim: 'Huge tag arena', tagOnly: true,
    plats: [S(0, 2100, 5600, 400, { style: 'grass' }), S(-80, 0, 80, 2500), S(5600, 0, 80, 2500),
      // west tower + ledges
      S(400, 1300, 160, 800), O(160, 1820, 220), O(160, 1540, 220), O(160, 1260, 220), O(560, 1650, 260), O(560, 1300, 520), O(900, 1000, 260),
      // block house + chimney + low tunnel
      S(1200, 1700, 520, 400), S(1380, 1400, 180, 300), O(1100, 1500, 120), O(1760, 1450, 220), S(1950, 1960, 520, 40), S(2440, 1880, 40, 120), O(1700, 1100, 260),
      S(2000, 2080, 140, 22, { bouncy: true }),
      // central spire with ledges both sides
      S(2650, 900, 300, 1200), O(2440, 1850, 210), O(2440, 1560, 210), O(2440, 1270, 210), O(2950, 1720, 210), O(2950, 1430, 210), O(2950, 1140, 210), O(2550, 700, 500),
      // sky shuttle
      S(3220, 1260, 200, 24, { move: { dx: 620, dy: 0, period: 6.5 }, style: 'metal' }), O(3500, 860, 260),
      // east complex
      S(4100, 1600, 620, 500), S(4300, 1200, 220, 400), O(3880, 1380, 220), O(4720, 1360, 260), O(4380, 950, 320), S(3700, 2080, 140, 22, { bouncy: true }),
      // far east tower
      S(5120, 1100, 160, 1000), O(5280, 1820, 320), O(5280, 1520, 320), O(5280, 1220, 320), O(4860, 1150, 260), O(4900, 760, 260)],
    props: [...STACK(800, 2100, 2, 3), ['barrel', 1600, 1700], ['box', 3300, 2100], ['barrel', 4500, 1600], ['box', 4560, 1600]],
    spawns: [[300, 2100], [1280, 1700], [2800, 900], [4180, 1600], [5400, 2100], [3500, 2100], [900, 2100], [2200, 2100], [4420, 1200], [700, 1300]] },
  { id: 'clock', name: 'Tick Tock Hall', theme: 'storm', W: 2000, H: 1100, gim: 'Tick bomb every round', bomb: true,
    plats: [S(100, 880, 1800, 300), S(0, 300, 100, 900), S(1900, 300, 100, 900), S(960, 560, 80, 320), O(280, 700, 240), O(1480, 700, 240), O(660, 520, 200), O(1140, 520, 200), O(880, 340, 240)],
    props: [['box', 400, 880], ['box', 1600, 880]],
    spawns: [[300, 880], [1700, 880], [760, 520], [1240, 520]] },
  { id: 'pendulum', name: 'Pendulum Works', theme: 'factory', W: 2000, H: 1100, gim: 'Hanging laser · shoot it to swing',
    plats: [S(150, 880, 1700, 300), S(90, 140, 60, 1040), S(1850, 140, 60, 1040), S(150, 120, 1700, 40), S(430, 800, 90, 80), S(1480, 800, 90, 80),
      O(290, 620, 210), O(1500, 620, 210), O(570, 440, 190), O(1240, 440, 190)],
    hangers: [{ x: 1000, y: 160, len: 230 }],
    props: [['barrel', 700, 880], ['barrel', 1300, 880]],
    spawns: [[330, 880], [1670, 880], [660, 440], [1330, 440]] },
  { id: 'quarry', name: 'Stone Quarry', theme: 'desert', W: 2000, H: 1150, gim: 'Crumbling ledges · deep pit',
    plats: [S(60, 880, 560, 300), S(1380, 880, 560, 300), S(760, 980, 480, 200), O(620, 880, 140, { crumble: true }), O(1240, 880, 140, { crumble: true }),
      S(880, 620, 240, 40), O(260, 650, 220), O(1520, 650, 220), O(560, 460, 180), O(1260, 460, 180), O(900, 300, 200)],
    props: [['box', 200, 880], ['box', 240, 880], ['box', 220, 840], ['barrel', 1700, 880], ['box', 1000, 980]],
    spawns: [[330, 880], [1670, 880], [1000, 620], [1000, 980]] },
  { id: 'harbor', name: 'Night Harbor', theme: 'city', W: 2000, H: 1150, gim: 'Drifting barge between the piers',
    plats: [S(0, 820, 520, 500), S(1480, 820, 520, 500), S(700, 900, 240, 26, { move: { dx: 600, dy: 0, period: 7 }, style: 'wood' }),
      O(140, 600, 240), O(1620, 600, 240), S(860, 560, 280, 40), O(560, 420, 180), O(1260, 420, 180), O(940, 260, 120)],
    props: [['box', 400, 820], ['box', 400, 780], ['barrel', 1600, 820]],
    spawns: [[260, 820], [1740, 820], [1000, 560], [260, 600]] },
  { id: 'greenhouse', name: 'Glass Greenhouse', theme: 'swamp', W: 2000, H: 1150, gim: 'Breakable glass shelves',
    plats: [S(100, 900, 1800, 260), O(260, 700, 300, { hp: 40, style: 'ice' }), O(1440, 700, 300, { hp: 40, style: 'ice' }), O(820, 640, 360, { hp: 40, style: 'ice' }),
      O(500, 480, 240, { hp: 40, style: 'ice' }), O(1260, 480, 240, { hp: 40, style: 'ice' }), O(880, 320, 240, { hp: 40, style: 'ice' }), S(40, 560, 120, 40), S(1840, 560, 120, 40)],
    props: [['barrel', 1000, 900], ['box', 700, 900], ['box', 1300, 900]],
    spawns: [[300, 900], [1700, 900], [1000, 640], [620, 480]] },
  { id: 'gardens', name: 'Hanging Gardens', theme: 'sky', W: 2000, H: 1150, gim: 'Swinging platforms over the drop',
    plats: [S(100, 880, 500, 300), S(1400, 880, 500, 300), O(0, 0, 190, { swing: { ax: 820, ay: 100, len: 420, th: .3 } }), O(0, 0, 190, { swing: { ax: 1180, ay: 100, len: 420, th: -.3 } }),
      S(860, 620, 280, 40), O(260, 640, 200), O(1540, 640, 200), O(900, 380, 200)],
    props: [['box', 200, 880], ['barrel', 1800, 880]],
    spawns: [[300, 880], [1700, 880], [1000, 620], [360, 640]] },
  { id: 'shaft', name: 'Elevator Shaft', theme: 'factory', W: 1900, H: 1200, gim: 'Rising and falling lifts',
    plats: [S(0, 900, 520, 400), S(1380, 900, 520, 400), S(560, 950, 180, 24, { move: { dx: 0, dy: -520, period: 6 }, style: 'metal' }), S(1160, 950, 180, 24, { move: { dx: 0, dy: -520, period: 6, phase: .5 }, style: 'metal' }),
      S(800, 700, 300, 40), O(120, 640, 220), O(1560, 640, 220), O(820, 420, 260), O(100, 380, 180), O(1620, 380, 180)],
    props: [['barrel', 400, 900], ['box', 1500, 900]],
    spawns: [[260, 900], [1640, 900], [950, 700], [200, 640]] },
  { id: 'boxfort', name: 'Box Fort', theme: 'dawn', W: 2000, H: 1100, gim: 'Simple arena · stacked crates',
    plats: [S(200, 860, 1600, 300), O(400, 640, 300), O(1300, 640, 300), O(820, 460, 360)],
    props: [...STACK(880, 860, 3, 4)],
    spawns: [[350, 860], [1650, 860], [520, 640], [1450, 640]] },
  { id: 'subway', name: 'Last Train', theme: 'city', W: 2200, H: 1150, gim: 'Train car rolls through · crumbling platform ends',
    plats: [S(0, 860, 440, 400), S(1760, 860, 440, 400), S(560, 980, 1080, 200, { style: 'metal' }), S(620, 760, 420, 40, { move: { dx: 540, dy: 0, period: 8 }, style: 'metal' }),
      ...PLANKS(440, 860, 3, 40, { style: 'metal', hp: 40 }), ...PLANKS(1640, 860, 3, 40, { style: 'metal', hp: 40 }), O(160, 640, 220), O(1820, 640, 220), O(960, 520, 280), O(560, 400, 160), O(1480, 400, 160)],
    props: [['box', 200, 860], ['barrel', 2000, 860], ['box', 1100, 980]],
    spawns: [[220, 860], [1980, 860], [1100, 520], [260, 640]] },
  { id: 'mines', name: 'Gold Mine', theme: 'yard', W: 2000, H: 1200, gim: 'Mine carts on a loop · crumbling beams',
    plats: [S(0, 940, 2000, 300, { style: 'rock' }), S(400, 760, 1200, 40, { conv: 180, style: 'wood' }), S(0, 560, 300, 40, { style: 'wood' }), S(1700, 560, 300, 40, { style: 'wood' }),
      ...PLANKS(660, 520, 17, 40, { hp: 30 }), O(840, 300, 320), O(120, 380, 160), O(1720, 380, 160)],
    props: [['barrel', 500, 760], ['barrel', 1500, 760], ['box', 150, 940], ['box', 1850, 940]],
    spawns: [[200, 940], [1800, 940], [600, 760], [1400, 760]] },
  { id: 'aqueduct', name: 'Old Aqueduct', theme: 'dawn', W: 2200, H: 1200, gim: 'Arches over the drop · loose stones',
    plats: [S(60, 860, 360, 400, { style: 'stone' }), S(780, 860, 640, 400, { style: 'stone' }), S(1780, 860, 360, 400, { style: 'stone' }), ...PLANKS(420, 860, 9, 40, { style: 'stone', hp: 50 }), ...PLANKS(1420, 860, 9, 40, { style: 'stone', hp: 50 }),
      O(180, 640, 200), O(1820, 640, 200), O(900, 640, 400), O(560, 460, 180), O(1460, 460, 180), O(1000, 300, 200)],
    props: [['box', 900, 860], ['box', 1300, 860], ['barrel', 1100, 640]],
    spawns: [[240, 860], [1960, 860], [1100, 860], [1100, 640]] },
  { id: 'jungle', name: 'Canopy Rope Bridge', theme: 'swamp', W: 2200, H: 1250, gim: 'Rope bridge snaps · swinging vines',
    plats: [S(0, 760, 420, 600, { style: 'rock' }), S(1780, 760, 420, 600, { style: 'rock' }), ...PLANKS(420, 760, 34, 40, { hp: 24 }),
      O(0, 0, 160, { swing: { ax: 760, ay: 80, len: 440, th: .35 } }), O(0, 0, 160, { swing: { ax: 1440, ay: 80, len: 440, th: -.35 } }), O(140, 540, 200), O(1860, 540, 200), O(1000, 420, 200)],
    props: [['box', 160, 760], ['barrel', 2040, 760]],
    spawns: [[220, 760], [1980, 760], [320, 540], [1880, 540]] },
  { id: 'reactor', name: 'Reactor Ring', theme: 'lab', W: 2000, H: 1150, gim: 'Sweeping beam · bounce pads',
    plats: [S(200, 900, 600, 300), S(1200, 900, 600, 300), S(880, 980, 240, 40, { bouncy: true }), S(860, 640, 280, 50, { style: 'metal' }), O(320, 680, 220), O(1460, 680, 220), O(540, 460, 200), O(1260, 460, 200), O(900, 300, 200)],
    lasers: [{ x: 1000, y: 120, a0: .15, a1: .85, period: 6, on: 3.4, off: 2.4, phase: .2 }],
    props: [['box', 300, 900], ['box', 1700, 900], ['barrel', 1000, 640]],
    spawns: [[380, 900], [1620, 900], [1000, 640], [640, 460]] },
  { id: 'glacierfall', name: 'Ice Falls', theme: 'ice', W: 2000, H: 1250, gim: 'Ice slides · falling lifts', 
    plats: [S(0, 700, 360, 600, { style: 'rock' }), S(1640, 700, 360, 600, { style: 'rock' }), S(500, 980, 1000, 60, { mat: 'ice' }), S(420, 820, 170, 24, { move: { dx: 0, dy: -380, period: 6 }, style: 'metal' }), S(1410, 820, 170, 24, { move: { dx: 0, dy: -380, period: 6, phase: .5 }, style: 'metal' }),
      O(720, 720, 560, { mat: 'ice' }), O(860, 470, 280, { mat: 'ice' }), O(120, 480, 180, { mat: 'ice' }), O(1700, 480, 180, { mat: 'ice' })],
    props: [['box', 800, 980], ['box', 1200, 980], ['barrel', 1000, 720]],
    spawns: [[180, 700], [1820, 700], [800, 980], [1200, 980]] },
  // ---- cage fight arenas: walled in on every side, fists and melee only
  { id: 'octagon', name: 'The Octagon', theme: 'factory', W: 1900, H: 1100, gim: 'Locked cage · fists and blades', cage: true,
    plats: [S(160, 880, 1580, 300, { style: 'metal' }), S(100, 180, 60, 1000, { style: 'metal' }), S(1740, 180, 60, 1000, { style: 'metal' }), S(100, 130, 1700, 50, { style: 'metal' }),
      S(160, 760, 120, 120, { style: 'metal' }), S(1620, 760, 120, 120, { style: 'metal' }), O(420, 650, 260), O(1220, 650, 260), O(800, 470, 300)],
    props: [],
    spawns: [[420, 880], [1480, 880], [800, 880], [1100, 880]] },
  { id: 'scrapcage', name: 'Scrapyard Cage', theme: 'yard', W: 1900, H: 1100, gim: 'Locked cage · crumbling scaffold', cage: true,
    plats: [S(160, 880, 1580, 300, { style: 'metal' }), S(100, 160, 60, 1020, { style: 'metal' }), S(1740, 160, 60, 1020, { style: 'metal' }), S(100, 110, 1700, 50, { style: 'metal' }),
      ...PLANKS(300, 660, 8, 40, { hp: 30 }), ...PLANKS(1280, 660, 8, 40, { hp: 30 }), O(760, 560, 380), O(500, 380, 200), O(1200, 380, 200)],
    props: [['box', 900, 880], ['box', 1000, 880]],
    spawns: [[360, 880], [1540, 880], [740, 880], [1160, 880]] },
  { id: 'icecage', name: 'Frozen Cage', theme: 'ice', W: 1900, H: 1100, gim: 'Locked cage · slippery floor', cage: true,
    plats: [S(160, 880, 1580, 300, { mat: 'ice' }), S(100, 160, 60, 1020, { style: 'rock' }), S(1740, 160, 60, 1020, { style: 'rock' }), S(100, 110, 1700, 50, { style: 'rock' }),
      O(360, 680, 240, { mat: 'ice' }), O(1300, 680, 240, { mat: 'ice' }), O(800, 520, 300, { mat: 'ice' })],
    props: [],
    spawns: [[400, 880], [1500, 880], [780, 880], [1120, 880]] },
  { id: 'eclipse', name: 'Eclipse Core', theme: 'eclipse', W: 2000, H: 1150, gim: 'Boss arena', boss: true,
    plats: [S(150, 900, 1700, 300), S(0, 760, 150, 500), S(1850, 760, 150, 500), O(380, 700, 240), O(1380, 700, 240), S(880, 780, 240, 120), O(640, 540, 200), O(1160, 540, 200)],
    props: [['barrel', 300, 900], ['barrel', 1700, 900]],
    spawns: [[400, 900], [1600, 900], [800, 900], [1200, 900]] },
];
const mapOn = m => !SET.mOff[m.id];

// ---------------- background layer generation ----------------
function smoothNoise(r) { const p = [r() * 9, r() * 9, r() * 9, r() * 9], f = [.0021 + r() * .001, .0057 + r() * .002, .013 + r() * .004, .031]; return x => .5 + .24 * Math.sin(x * f[0] + p[0]) + .14 * Math.sin(x * f[1] + p[1]) + .08 * Math.sin(x * f[2] + p[2]) + .04 * Math.sin(x * f[3] + p[3]); }
function ridge(g, r, x0, x1, base, col, amp, cap) {
  const n = smoothNoise(r); g.beginPath(); g.moveTo(x0, base + 900);
  for (let x = x0; x <= x1; x += 12) g.lineTo(x, base - amp * n(x)); g.lineTo(x1, base + 900); g.closePath();
  g.fillStyle = col; g.fill();
  if (cap) { g.save(); g.clip(); const gr = g.createLinearGradient(0, base - amp, 0, base - amp * .45); gr.addColorStop(0, cap); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x0, base - amp * 1.2, x1 - x0, amp * .8); g.restore(); }
  return n;
}
function skyline(g, r, x0, x1, base, col, minH, maxH, minW, maxW, wins, winP, deco) {
  let x = x0;
  while (x < x1) {
    const w = lerp(minW, maxW, r()), h = lerp(minH, maxH, r());
    g.fillStyle = col; g.fillRect(x, base - h, w, h + 900);
    if (deco) {
      if (r() < .35) g.fillRect(x + w * .5 - 2, base - h - 50 * r() - 20, 4, 70);
      if (r() < .25) { g.fillRect(x + w * .2, base - h - 14, w * .6, 14); }
      if (r() < .18) { g.fillStyle = pick(deco); g.globalAlpha = .85; g.fillRect(x + 6, base - h + 20, w - 12, 5); g.globalAlpha = 1; }
    }
    if (wins) for (let wy = base - h + 14; wy < base + 300; wy += 17) for (let wx = x + 7; wx < x + w - 9; wx += 13) if (r() < winP) { g.fillStyle = wins[(r() * wins.length) | 0]; g.globalAlpha = .25 + .6 * r(); g.fillRect(wx, wy, 6, 8); }
    g.globalAlpha = 1; x += w + lerp(-4, 26, r());
  }
}
function trees(g, r, x0, x1, n, base, col, size) { g.fillStyle = col; for (let x = x0; x < x1; x += size * (.5 + r() * .7)) { const y = base - size * .4 * n(x) * 0, h = size * (.7 + r() * .7), bx = base - (n ? 0 : 0); g.beginPath(); g.moveTo(x, bx - h + y); g.lineTo(x + h * .28, bx + y); g.lineTo(x - h * .28, bx + y); g.fill(); g.fillRect(x - 2, bx + y - 2, 4, 10); } }
function clouds(g, r, x0, x1, y0, y1, n, col, sz) {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) { const cx = lerp(x0, x1, r()), cy = lerp(y0, y1, r()), s = sz * (.6 + r() * .8); for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(cx + (k - 2.5) * s * .35 + r() * 10, cy - Math.sin(k / 5 * Math.PI) * s * .3, s * (.35 + r() * .2), s * (.25 + r() * .12), 0, 0, TAU); g.fill(); } }
}
function columns(g, r, x0, x1, base, col, minH, maxH, gap) {
  g.fillStyle = col; let x = x0;
  while (x < x1) {
    const h = lerp(minH, maxH, r()), w = 40 + r() * 30; g.fillRect(x, base - h, w, h + 900);
    if (r() < .7) { g.fillRect(x - 8, base - h - 14, w + 16, 14); } else { g.beginPath(); g.moveTo(x, base - h); g.lineTo(x + w * .4, base - h - 22); g.lineTo(x + w, base - h + 8); g.fill(); }
    if (r() < .3) { g.fillRect(x, base - h - 90, w + gap * .9, 22); }
    x += w + gap * (.6 + r() * .8);
  }
}
function makeLayer(m, p, yTop, yBot, fn, scale = .5) {
  const x0 = -m.W * .7, x1 = m.W * 1.7, w = x1 - x0, h = yBot - yTop;
  scale = Math.min(scale, 4600 / w);   // keep huge maps' backdrops a sane size
  const c = document.createElement('canvas'); c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
  const g = c.getContext('2d'); g.scale(scale, scale); g.translate(-x0, -yTop);
  const r = mulberry((m.W * 7 + p * 1000 + yTop) | 0); fn(g, r, x0, x1);
  return { p, img: c, x: x0, y: yTop, w, h };
}
function buildLayers(m) {
  const W = m.W, H = m.H, L = [], t = m.def.theme, B = H * .82;
  if (t === 'city') {
    L.push(makeLayer(m, .12, -200, H + 600, (g, r, a, b) => skyline(g, r, a, b, B + 60, '#1c1238', 260, 650, 50, 130, ['#6a4aa8', '#ff6ad5'], .12)));
    L.push(makeLayer(m, .3, -200, H + 600, (g, r, a, b) => skyline(g, r, a, b, B + 140, '#130b29', 200, 560, 60, 150, ['#ff5ad8', '#3df5ff', '#ffd23a'], .2, ['#ff3df0', '#3df5ff'])));
    L.push(makeLayer(m, .55, -100, H + 700, (g, r, a, b) => skyline(g, r, a, b, B + 240, '#0a0619', 160, 460, 70, 170, ['#ffd46a', '#ff8ae6', '#7af6ff'], .26, ['#ff3df0', '#3df5ff', '#ffd23a'])));
  } else if (t === 'foundry') {
    L.push(makeLayer(m, .12, -200, H + 600, (g, r, a, b) => ridge(g, r, a, b, B, '#2b0905', 420)));
    L.push(makeLayer(m, .3, -300, H + 600, (g, r, a, b) => { g.fillStyle = '#1b0604'; let x = a; while (x < b) { const w = 30 + r() * 30, h = 300 + r() * 500; g.fillRect(x, B + 100 - h, w, h + 600); g.fillRect(x - 6, B + 100 - h, w + 12, 16); x += 120 + r() * 260; } skyline(g, r, a, b, B + 160, '#1b0604', 80, 220, 120, 300, ['#ff6a1a', '#ffaa3a'], .08); }));
    L.push(makeLayer(m, .55, -100, H + 700, (g, r, a, b) => { skyline(g, r, a, b, B + 260, '#0e0302', 120, 300, 140, 320, ['#ff7a2a'], .05); g.strokeStyle = '#0e0302'; g.lineWidth = 6; for (let i = 0; i < 14; i++) { const x = lerp(a, b, r()); g.beginPath(); g.moveTo(x, -100); g.lineTo(x + r() * 40 - 20, 300 + r() * 300); g.stroke(); } }));
  } else if (t === 'ice') {
    L.push(makeLayer(m, .1, -300, H + 600, (g, r, a, b) => ridge(g, r, a, b, B - 50, '#6f97c8', 700, '#f4fbff')));
    L.push(makeLayer(m, .28, -200, H + 600, (g, r, a, b) => ridge(g, r, a, b, B + 80, '#46699a', 520, '#e6f4ff')));
    L.push(makeLayer(m, .5, -100, H + 700, (g, r, a, b) => { const n = ridge(g, r, a, b, B + 220, '#243c60', 300, '#cfe6ff'); g.fillStyle = '#1a2c48'; for (let x = a; x < b; x += 26 + r() * 40) { const y = B + 220 - 300 * n(x), h = 50 + r() * 50; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * .3, y + 5); g.lineTo(x - h * .3, y + 5); g.fill(); } }));
  } else if (t === 'sky') {
    L.push(makeLayer(m, .08, -300, H + 600, (g, r, a, b) => clouds(g, r, a, b, H * .3, H * .9, 26, 'rgba(255,255,255,.5)', 160)));
    L.push(makeLayer(m, .25, -300, H + 600, (g, r, a, b) => { for (let i = 0; i < 9; i++) { const x = lerp(a, b, r()), y = lerp(H * .2, H * .7, r()), s = 60 + r() * 90; g.fillStyle = '#7aa9d8'; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.lineTo(x + s * .2, y + s * 1.2); g.closePath(); g.fill(); g.fillStyle = '#9ad0a0'; g.fillRect(x - s, y - 8, s * 2, 10); if (r() < .5) { g.fillStyle = '#86a9cc'; g.fillRect(x - s * .3, y - s * .9, s * .25, s * .9); g.beginPath(); g.moveTo(x - s * .35, y - s * .9); g.lineTo(x - s * .175, y - s * 1.2); g.lineTo(x, y - s * .9); g.fill(); } } }));
    L.push(makeLayer(m, .45, -200, H + 800, (g, r, a, b) => clouds(g, r, a, b, H * .85, H * 1.25, 40, 'rgba(255,255,255,.85)', 220)));
  } else if (t === 'saw') {
    L.push(makeLayer(m, .12, -200, H + 600, (g, r, a, b) => ridge(g, r, a, b, B, '#4a1f22', 360)));
    L.push(makeLayer(m, .3, -200, H + 600, (g, r, a, b) => { const n = ridge(g, r, a, b, B + 120, '#2c1215', 200); g.fillStyle = '#2c1215'; for (let x = a; x < b; x += 14 + r() * 20) { const y = B + 120 - 200 * n(x), h = 60 + r() * 80; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * .25, y + 5); g.lineTo(x - h * .25, y + 5); g.fill(); } }));
    L.push(makeLayer(m, .55, -100, H + 700, (g, r, a, b) => { const n = ridge(g, r, a, b, B + 260, '#160809', 120); g.fillStyle = '#160809'; for (let x = a; x < b; x += 20 + r() * 30) { const y = B + 260 - 120 * n(x), h = 120 + r() * 140; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * .22, y + 5); g.lineTo(x - h * .22, y + 5); g.fill(); } }));
  } else if (t === 'moon') {
    L.push(makeLayer(m, .15, -200, H + 600, (g, r, a, b) => { ridge(g, r, a, b, B + 40, '#232338', 260); }));
    L.push(makeLayer(m, .38, -200, H + 700, (g, r, a, b) => { ridge(g, r, a, b, B + 180, '#16162a', 160); g.fillStyle = '#16162a'; for (let i = 0; i < 7; i++) { const x = lerp(a, b, r()), s = 60 + r() * 80; g.beginPath(); g.arc(x, B + 120, s, Math.PI, 0); g.fill(); g.fillRect(x - 3, B + 120 - s - 70, 6, 70); g.fillStyle = '#ff4060'; g.fillRect(x - 4, B + 120 - s - 76, 8, 8); g.fillStyle = '#16162a'; } }));
  } else if (t === 'temple') {
    L.push(makeLayer(m, .12, -200, H + 600, (g, r, a, b) => columns(g, r, a, b, B + 20, '#103325', 300, 600, 120)));
    L.push(makeLayer(m, .35, -200, H + 700, (g, r, a, b) => { columns(g, r, a, b, B + 160, '#0a2219', 260, 520, 180); g.strokeStyle = '#0d3a22'; g.lineWidth = 4; for (let i = 0; i < 30; i++) { const x = lerp(a, b, r()); g.beginPath(); g.moveTo(x, -200); g.quadraticCurveTo(x + 40 * (r() - .5), 100, x + 30 * (r() - .5), 100 + r() * 400); g.stroke(); } }));
  } else if (t === 'storm') {
    L.push(makeLayer(m, .1, -300, H + 600, (g, r, a, b) => ridge(g, r, a, b, B, '#1a2232', 600)));
    L.push(makeLayer(m, .3, -200, H + 600, (g, r, a, b) => { ridge(g, r, a, b, B + 120, '#111725', 400); g.fillStyle = '#111725'; g.fillRect(W * .5 - 30, B - 600, 60, 800); g.beginPath(); g.moveTo(W * .5 - 50, B - 600); g.lineTo(W * .5, B - 760); g.lineTo(W * .5 + 50, B - 600); g.fill(); }));
    L.push(makeLayer(m, .55, -100, H + 700, (g, r, a, b) => ridge(g, r, a, b, B + 280, '#090c14', 220)));
  } else if (t === 'factory') {
    L.push(makeLayer(m, .12, -200, H + 600, (g, r, a, b) => { skyline(g, r, a, b, B + 40, '#16202a', 250, 520, 120, 260, ['#3a6a8a'], .05); }));
    L.push(makeLayer(m, .35, -200, H + 700, (g, r, a, b) => {
      g.fillStyle = '#0e151c'; let x = a; while (x < b) { const w = 90 + r() * 120, h = 200 + r() * 300; g.beginPath(); g.ellipse(x + w / 2, B + 160 - h, w / 2, 30, 0, 0, TAU); g.fill(); g.fillRect(x, B + 160 - h, w, h + 600); x += w + 60 + r() * 160; }
      g.strokeStyle = '#0e151c'; g.lineWidth = 18; for (let i = 0; i < 8; i++) { const y = lerp(0, B, r()); g.beginPath(); g.moveTo(a, y); g.lineTo(b, y + r() * 40); g.stroke(); }
      for (let i = 0; i < 40; i++) { g.fillStyle = pick(['#ffb020', '#40d0ff', '#ff4040']); g.fillRect(lerp(a, b, r()), lerp(0, B, r()), 5, 5); }
    }));
  } else if (t === 'lab') {
    L.push(makeLayer(m, .14, -200, H + 600, (g, r, a, b) => skyline(g, r, a, b, B + 60, '#0b1626', 250, 560, 80, 200, ['#3ad0ff', '#7af6ff'], .06)));
    L.push(makeLayer(m, .38, -200, H + 700, (g, r, a, b) => { columns(g, r, a, b, B + 180, '#060d18', 280, 600, 160); for (let i = 0; i < 30; i++) { g.fillStyle = pick(['#3ad0ff', '#ff3d6a']); g.fillRect(lerp(a, b, r()), lerp(0, B, r()), 4, 4); } }));
  } else if (t === 'desert') {
    L.push(makeLayer(m, .12, -200, H + 600, (g, r, a, b) => ridge(g, r, a, b, B + 20, '#b8673f', 260)));
    L.push(makeLayer(m, .32, -200, H + 600, (g, r, a, b) => skyline(g, r, a, b, B + 140, '#8a4630', 140, 360, 200, 420, null, 0)));
    L.push(makeLayer(m, .55, -100, H + 700, (g, r, a, b) => { const n = ridge(g, r, a, b, B + 280, '#4a2218', 110); g.fillStyle = '#4a2218'; for (let x = a; x < b; x += 120 + r() * 260) { const y = B + 280 - 110 * n(x), h = 50 + r() * 60; g.fillRect(x - 5, y - h, 10, h + 5); g.fillRect(x - 18, y - h * .7, 6, h * .35); g.fillRect(x - 18, y - h * .7 + h * .3, 18, 6); g.fillRect(x + 12, y - h * .55, 6, h * .3); g.fillRect(x, y - h * .55 + h * .25, 18, 6); } }));
  } else if (t === 'eclipse') {
    L.push(makeLayer(m, .12, -200, H + 600, (g, r, a, b) => columns(g, r, a, b, B + 40, '#1a0a26', 300, 620, 140)));
    L.push(makeLayer(m, .38, -200, H + 700, (g, r, a, b) => ridge(g, r, a, b, B + 220, '#0d0616', 200)));
  } else if (t === 'dawn') {
    L.push(makeLayer(m, .1, -300, H + 600, (g, r, a, b) => { clouds(g, r, a, b, H * .05, H * .45, 14, 'rgba(255,214,200,.35)', 140); ridge(g, r, a, b, B + 20, '#a05a78', 300); }));
    L.push(makeLayer(m, .3, -200, H + 600, (g, r, a, b) => { ridge(g, r, a, b, B + 140, '#6a3a5a', 160); columns(g, r, a, b, B + 140, '#6a3a5a', 200, 460, 220); }));
    L.push(makeLayer(m, .55, -100, H + 700, (g, r, a, b) => { const n = ridge(g, r, a, b, B + 280, '#3a1e36', 140); g.fillStyle = '#3a1e36'; for (let x = a; x < b; x += 160 + r() * 260) { const y = B + 280 - 140 * n(x), h = 120 + r() * 200; g.fillRect(x - 14, y - h, 28, h + 6); g.fillRect(x - 24, y - h - 12, 48, 14); } }));
  } else if (t === 'swamp') {
    L.push(makeLayer(m, .1, -300, H + 600, (g, r, a, b) => ridge(g, r, a, b, B, '#2a4a40', 220)));
    const trees = (col, base, hMin, hMax, gap) => (g, r, a, b) => { g.fillStyle = col; for (let x = a; x < b; x += gap * (.6 + r() * .8)) { const h = lerp(hMin, hMax, r()), w = 14 + r() * 16; g.fillRect(x - w / 2, base - h, w, h + 600); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + (r() - .5) * 120, base - h + (r() - .2) * 60, 60 + r() * 70, 30 + r() * 30, 0, 0, TAU); g.fill(); } g.strokeStyle = col; g.lineWidth = 3; for (let k = 0; k < 5; k++) { const vx = x + (r() - .5) * 140; g.beginPath(); g.moveTo(vx, base - h + 20); g.quadraticCurveTo(vx + 10, base - h + 120, vx - 6, base - h + 140 + r() * 160); g.stroke(); } } };
    L.push(makeLayer(m, .3, -200, H + 600, trees('#183229', B + 120, 380, 640, 260)));
    L.push(makeLayer(m, .55, -100, H + 700, trees('#0b1a15', B + 280, 420, 760, 340)));
  } else if (t === 'toy') {
    L.push(makeLayer(m, .12, -200, H + 600, (g, r, a, b) => { ridge(g, r, a, b, B + 40, '#ffb6e0', 300); clouds(g, r, a, b, H * .1, H * .5, 14, 'rgba(255,255,255,.7)', 120); }));
    L.push(makeLayer(m, .35, -200, H + 700, (g, r, a, b) => { const n = ridge(g, r, a, b, B + 200, '#ff8cc6', 220); for (let i = 0; i < 14; i++) { const x = lerp(a, b, r()), y = B + 200 - 220 * n(x); g.fillStyle = '#fff'; g.fillRect(x - 4, y - 120, 8, 120); g.fillStyle = pick(['#ff4b4b', '#4dd0ff', '#ffd23a', '#7dff6a']); g.beginPath(); g.arc(x, y - 130, 26, 0, TAU); g.fill(); } }));
  }
  return L;
}

// ---------------- platform pre-rendering ----------------
const PAD = { x: 12, t: 16, b: 70 };
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function renderPlatform(pl, m) {
  const style = pl.style, w = pl.w, h = Math.min(pl.h, 820), RS = w * h > 300000 ? 1 : 1.5;
  const c = document.createElement('canvas'); c.width = Math.ceil((w + PAD.x * 2) * RS); c.height = Math.ceil((h + PAD.t + PAD.b) * RS);
  const g = c.getContext('2d'); g.scale(RS, RS); g.translate(PAD.x, PAD.t);
  const r = mulberry((pl.x * 13 + pl.y * 7) | 0), thin = h <= 24;
  let gr;
  switch (style) {
    case 'building': {
      gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a2348'); gr.addColorStop(.3, '#17122e'); gr.addColorStop(1, '#07050f');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let y = 40; y < h; y += 34) for (let x = 16; x < w - 26; x += 30) { const lit = r() < .32; g.fillStyle = lit ? pick(['#ffd97a', '#ff9ae8', '#8af4ff', '#ffe9b0']) : '#0d0a1c'; g.globalAlpha = lit ? .55 + r() * .45 : 1; g.fillRect(x, y, 16, 20); if (lit) { g.globalAlpha = .12; g.fillRect(x - 4, y - 4, 24, 28); } }
      g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, 0, 6, h); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(w - 8, 0, 8, h);
      g.fillStyle = '#3b3264'; g.fillRect(-6, 0, w + 12, 12); g.fillStyle = m.theme.light; g.fillRect(-6, 0, w + 12, 3);
      g.fillStyle = '#241d42'; for (let x = 10; x < w - 10; x += 22) g.fillRect(x, -12, 3, 12); g.fillRect(0, -13, w, 3);
      break;
    }
    case 'metal': {
      gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7b848f'); gr.addColorStop(.25, '#4b525c'); gr.addColorStop(1, '#22262c');
      g.fillStyle = gr; roundRect(g, 0, 0, w, h, 3); g.fill();
      if (!thin) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; for (let x = 60; x < w; x += 60) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x, h); g.stroke(); }
        g.fillStyle = 'rgba(255,255,255,.35)'; for (let x = 12; x < w; x += 30) { g.beginPath(); g.arc(x, 14, 2, 0, TAU); g.fill(); g.beginPath(); g.arc(x, h - 10, 2, 0, TAU); g.fill(); }
        g.save(); g.beginPath(); g.rect(0, h - 10, w, 10); g.clip(); g.fillStyle = '#ffc21a'; g.fillRect(0, h - 10, w, 10); g.fillStyle = '#1a1a1a'; for (let x = -20; x < w + 20; x += 22) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 10, h - 10); g.lineTo(x + 20, h - 10); g.lineTo(x + 10, h); g.fill(); } g.restore();
      } else { g.fillStyle = '#ffc21a'; g.fillRect(0, h - 4, w, 4); }
      g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, 0, w, 2);
      break;
    }
    case 'ice': {
      gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(220,245,255,.97)'); gr.addColorStop(.4, 'rgba(140,205,245,.93)'); gr.addColorStop(1, 'rgba(60,130,200,.9)');
      g.fillStyle = gr; roundRect(g, 0, 0, w, h, thin ? 4 : 8); g.fill();
      g.save(); g.clip(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; for (let x = -h; x < w; x += 46 + r() * 40) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); } g.restore();
      g.fillStyle = '#fff'; g.fillRect(2, 0, w - 4, 4);
      g.fillStyle = 'rgba(200,240,255,.9)'; for (let x = 8; x < w - 8; x += 10 + r() * 22) { const l = 8 + r() * (thin ? 18 : 34); g.beginPath(); g.moveTo(x - 4, h - 1); g.lineTo(x + 4, h - 1); g.lineTo(x, h + l); g.fill(); }
      break;
    }
    case 'grass': {
      gr = g.createLinearGradient(0, 0, 0, h + 60); gr.addColorStop(0, '#8a5a34'); gr.addColorStop(1, '#4a2a17');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h * .6);
      if (!thin) { for (let x = w; x >= 0; x -= w / 8) g.lineTo(x, h + (Math.sin(x / w * Math.PI)) * Math.min(64, w * .14) * (0.6 + r() * .4)); }
      else g.lineTo(0, h); g.closePath(); g.fill();
      g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < w * h / 900; i++) { g.beginPath(); g.ellipse(r() * w, 14 + r() * (h - 10), 4 + r() * 8, 3 + r() * 5, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#3f9a36'; g.fillRect(0, 0, w, 12); g.fillStyle = '#6ad451'; g.fillRect(0, 0, w, 6);
      g.fillStyle = '#7ae660'; for (let x = 2; x < w; x += 5 + r() * 6) { g.beginPath(); g.moveTo(x, 2); g.lineTo(x + 2, -5 - r() * 7); g.lineTo(x + 4, 2); g.fill(); }
      g.fillStyle = '#3f9a36'; for (let x = 4; x < w - 4; x += 18 + r() * 20) { const l = 6 + r() * 12; g.beginPath(); g.ellipse(x, 12, 5, l, 0, 0, Math.PI); g.fill(); }
      if (r() < .6 && w > 120) { g.fillStyle = pick(['#ff6a8a', '#ffe14a', '#fff']); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(r() * w, -3, 2.5, 0, TAU); g.fill(); } }
      break;
    }
    case 'wood': {
      gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#b77a42'); gr.addColorStop(1, '#6b4220');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(40,20,5,.55)'; g.lineWidth = 2; for (let y = 14; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
      for (let y = 0; y < h; y += 16) for (let x = (y / 16 % 2) * 50 + 30; x < w; x += 100 + r() * 30) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 14); g.stroke(); }
      g.strokeStyle = 'rgba(255,220,170,.12)'; g.lineWidth = 1; for (let i = 0; i < w * h / 400; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + r() * 30, y + r() * 2 - 1); g.stroke(); }
      g.fillStyle = '#d6a067'; g.fillRect(0, 0, w, 3); g.fillStyle = '#3a2614'; for (let x = 8; x < w; x += 40) { g.beginPath(); g.arc(x, 7, 1.8, 0, TAU); g.fill(); }
      break;
    }
    case 'moon': {
      gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#a5a5b5'); gr.addColorStop(.2, '#6c6c7e'); gr.addColorStop(1, '#2a2a38');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < w * h / 2500; i++) { const x = r() * w, y = 10 + r() * h, s = 5 + r() * 22; g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(x, y, s, s * .55, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.ellipse(x, y + s * .2, s * .8, s * .35, 0, 0, Math.PI); g.fill(); }
      g.fillStyle = '#c8c8d8'; g.fillRect(0, 0, w, 3);
      break;
    }
    case 'stone': {
      g.fillStyle = '#56624f'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 22) for (let x = (y / 22 % 2) * -24; x < w; x += 48) { g.fillStyle = shade('#6c7a63', (r() - .5) * .25); g.fillRect(x + 2, y + 2, 44, 18); }
      g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; for (let i = 0; i < w / 80; i++) { let x = r() * w, y = 0; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - .5) * 20; y += 10 + r() * 16; g.lineTo(x, y); } g.stroke(); }
      gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,10,5,.7)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#3d8a3a'; g.fillRect(0, 0, w, 6); g.fillStyle = '#58b04a'; g.fillRect(0, 0, w, 3);
      g.fillStyle = '#3d8a3a'; for (let x = 4; x < w; x += 9 + r() * 20) { const l = 6 + r() * 26; g.fillRect(x, 3, 3, l); g.beginPath(); g.arc(x + 1.5, 3 + l, 3, 0, TAU); g.fill(); }
      break;
    }
    case 'rock': {
      gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#596070'); gr.addColorStop(1, '#22262f');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,.1)'; for (let i = 0; i < w * h / 5000; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18 + r() * 24, y + r() * 16); g.lineTo(x + r() * 12, y + 18 + r() * 22); g.fill(); }
      gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < w * h / 4000; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30, y + 5); g.lineTo(x + 10, y + 25); g.fill(); }
      if (m.def.theme === 'ice') { g.fillStyle = '#f4fbff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); for (let x = w; x >= 0; x -= 14) g.lineTo(x, 8 + r() * 14); g.closePath(); g.fill(); }
      else { g.fillStyle = '#7e889a'; g.fillRect(0, 0, w, 3); }
      break;
    }
    case 'sand': {
      gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e6ae66'); gr.addColorStop(.35, '#c47a42'); gr.addColorStop(1, '#6e3a20');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(90,40,15,.35)'; g.lineWidth = 3; for (let y = 22; y < h; y += 18 + r() * 16) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 40) g.lineTo(x, y + Math.sin(x * .03 + y) * 3); g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.12)'; for (let i = 0; i < w * h / 2500; i++) g.fillRect(r() * w, r() * h, 3 + r() * 6, 2);
      g.fillStyle = '#f6cf8a'; g.fillRect(0, 0, w, 4); g.fillStyle = 'rgba(255,240,200,.5)'; g.fillRect(0, 0, w, 1.5);
      break;
    }
    case 'toy': {
      const base = pick(['#ff5a8a', '#4dc6ff', '#ffcf3a', '#7be05a', '#b56bff']);
      gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, shade(base, .25)); gr.addColorStop(1, shade(base, -.25));
      g.fillStyle = gr; roundRect(g, 0, 0, w, h, Math.min(12, h / 2)); g.fill();
      g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.22)'; for (let x = -h; x < w + h; x += 36) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 16, 0); g.lineTo(x + 16 - h, h); g.lineTo(x - h, h); g.fill(); } g.restore();
      g.fillStyle = 'rgba(255,255,255,.6)'; roundRect(g, 6, 3, w - 12, 4, 2); g.fill();
      break;
    }
  }
  // modern shading pass: side falloff, ambient occlusion toward the bottom, rim light on top
  if (style !== 'ice') {
    g.save(); g.globalCompositeOperation = 'source-atop';
    const sh = g.createLinearGradient(0, 0, w, 0); sh.addColorStop(0, 'rgba(255,255,255,.07)'); sh.addColorStop(.12, 'rgba(0,0,0,0)'); sh.addColorStop(.85, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = sh; g.fillRect(-PAD.x, -PAD.t, w + PAD.x * 2, h + PAD.t + PAD.b);
    if (!thin) { const ao = g.createLinearGradient(0, Math.min(h, 60), 0, h + 20); ao.addColorStop(0, 'rgba(0,0,0,0)'); ao.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = ao; g.fillRect(-PAD.x, 0, w + PAD.x * 2, h + PAD.b); }
    const rim = g.createLinearGradient(0, -PAD.t, 0, 10); rim.addColorStop(0, rgba(m.theme.light, 0)); rim.addColorStop(.6, rgba(m.theme.light, .22)); rim.addColorStop(1, rgba(m.theme.light, 0)); g.fillStyle = rim; g.fillRect(-PAD.x, -PAD.t, w + PAD.x * 2, PAD.t + 10);
    g.restore();
  }
  // soft contact shadow, baked once
  let shadow = null;
  try {
    const sc = .5, bl = 14; shadow = document.createElement('canvas'); shadow.width = Math.ceil((w + PAD.x * 2 + bl * 4) * sc); shadow.height = Math.ceil((h + PAD.t + PAD.b + bl * 4) * sc);
    const sg = shadow.getContext('2d'); sg.scale(sc, sc); sg.filter = 'blur(' + bl + 'px) brightness(0)'; sg.drawImage(c, bl * 2, bl * 2, (w + PAD.x * 2), (h + PAD.t + PAD.b)); shadow.pad = bl * 2;
  } catch (e) { shadow = null; }
  return { img: c, RS, shadow };
}
