// Drone classes and paint jobs.
// drag = drag multiplier calibrated so full-throttle level flight tops out near `top` km/h (tools/calib.js).
export const TYPES = [
  { id: 'whoop', name: 'TINY WHOOP', size: '65mm · 1S', desc: 'Ducted indoor micro. Slow, bouncy, nearly unbreakable.', mass: .032, twr: 4.2, top: 45, drag: .147, rate: .9, scale: .32, radius: .05, cells: 1, cap: 300, amp: .18, pitch: 2.3, duct: true, crashV: 14, tilt: 30, label: 'MICRO' },
  { id: 'cine', name: 'CINEWHOOP', size: '3" · 4S', desc: 'Ducted camera rig. Smooth and stable for cinematic shots.', mass: .32, twr: 5, top: 75, drag: .646, rate: .7, scale: .62, radius: .1, cells: 4, cap: 850, amp: .45, pitch: 1.5, duct: true, crashV: 9, tilt: 32, label: 'CINE' },
  { id: 'free', name: 'FREESTYLE', size: '5" · 6S', desc: 'The all-rounder. Punchy, flippy, made for tricks.', mass: .68, twr: 9, top: 150, drag: .585, rate: 1, scale: 1, radius: .16, cells: 6, cap: 1300, amp: 1, pitch: 1, crashV: 6.5, tilt: 38, label: 'VOLTCORE' },
  { id: 'racer', name: 'RACER', size: '5" · 6S', desc: 'Stripped-down race frame. Brutal thrust, razor-sharp turns.', mass: .55, twr: 13, top: 190, drag: .407, rate: 1.15, scale: .95, radius: .15, cells: 6, cap: 1100, amp: 1.15, pitch: 1.12, crashV: 6.5, tilt: 42, label: 'RACE' },
  { id: 'lr', name: 'LONG RANGE', size: '7" · 6S Li-ion', desc: 'Efficient cruiser with a huge battery. Floaty and smooth.', mass: 1, twr: 6, top: 160, drag: .54, rate: .75, scale: 1.4, radius: .22, cells: 6, cap: 4000, amp: 1.2, pitch: .72, crashV: 6, tilt: 38, label: 'LONG' },
  { id: 'x', name: 'X-CLASS', size: '13" · 12S', desc: 'A monster. Insane top speed, slow to turn, heavy hits.', mass: 4.5, twr: 6, top: 220, drag: 1.298, rate: .55, scale: 2.6, radius: .42, cells: 12, cap: 6000, amp: 4, pitch: .45, crashV: 5.5, tilt: 42, label: 'XCLASS' },
];
export const SKINS = [
  { name: 'CLASSIC', frame: 0x777777, accent: 0xff3355, prop: 0xff3355, led: 0xff3355 },
  { name: 'ICE', frame: 0x8899aa, accent: 0x22ddff, prop: 0x22ddff, led: 0x22ddff },
  { name: 'STEALTH', frame: 0x2a2a2a, accent: 0x222222, prop: 0x111111, led: 0x3344ff },
  { name: 'NEON', frame: 0x555555, accent: 0x55ff66, prop: 0xff3fd0, led: 0x55ff66 },
  { name: 'GOLD', frame: 0x8a7a50, accent: 0xffc53a, prop: 0x111111, led: 0xffcc00 },
  { name: 'CHROME', frame: 0xc8c8d0, accent: 0xe8e8f0, prop: 0x99aabb, led: 0xffffff },
  { name: 'CAMO', frame: 0x4a5a3a, accent: 0x7a6a3a, prop: 0x3a4a2a, led: 0x88ff44 },
  { name: 'ARCTIC', frame: 0xe0e4e8, accent: 0xffffff, prop: 0x99ccff, led: 0x99ccff },
  { name: 'LAVA', frame: 0x3a2a2a, accent: 0xff5a1a, prop: 0xffaa00, led: 0xff4400 },
  { name: 'POLICE', frame: 0x334466, accent: 0x2255ff, prop: 0xffffff, led: 0xff2233 },
  { name: 'CANDY', frame: 0xc890b8, accent: 0xff7ad8, prop: 0x8af0ff, led: 0xff9ae8 },
  { name: 'VOID', frame: 0x1a1030, accent: 0xb05cff, prop: 0x6a2aff, led: 0xb05cff },
];
export const skinCss = i => '#' + SKINS[i % SKINS.length].accent.toString(16).padStart(6, '0');
