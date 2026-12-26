// ================================================================
//  LIMINAL STAGES: built from Kenney "Retro Textures Liminal" (CC0).
//  One shows up every 10th round.
// ================================================================
Object.assign(THEMES, {
  lim_back: { sky: ['#5a4a1a', '#8a7a3a', '#b8a860'], plat: 'lim_carpet', fog: '#c8b870', light: '#fff4c0', weather: null, lim: { wall: 'l_wall_yellow_pattern', low: 'l_wall_yellow_pattern_panel', door: ['l_wall_yellow_arch_open', 'l_doorway_wood_light', 'l_door_wood'], ceil: 'l_ceiling_medium', lamp: 'l_ceiling_medium_light_on', tint: 'rgba(60,50,10,.18)' } },
  lim_pool: { sky: ['#a8c8d8', '#d8eef4', '#ffffff'], plat: 'lim_tile', fog: '#e8f6fa', light: '#ffffff', weather: null, lim: { wall: 'l_pool_wall', low: 'l_pool_wall', door: [], ceil: 'l_ceiling_medium', lamp: 'l_ceiling_large_light_on', tint: 'rgba(80,140,160,.12)', water: true } },
  lim_office: { sky: ['#1a2230', '#2a3448', '#46546a'], plat: 'lim_concrete', fog: '#3a4658', light: '#d8e8ff', weather: null, lim: { wall: 'l_wall_blue_stripes_panel', low: 'l_wall_blue_light_panel', door: ['l_door_elevator', 'l_door_wood', 'l_door_emergency_exit_sign'], ceil: 'l_ceiling_medium', lamp: 'l_ceiling_medium_light_on', tint: 'rgba(10,20,40,.35)' } },
  lim_stair: { sky: ['#202020', '#383838', '#585858'], plat: 'lim_metal', fog: '#444', light: '#ffe8c0', weather: null, lim: { wall: 'l_wall_concrete', low: 'l_wall_concrete_dirt', door: ['l_door_emergency_exit_sign', 'l_door_emergency_exit_boarded'], ceil: 'l_ceiling_medium', lamp: 'l_ceiling_medium_light_on', tint: 'rgba(0,0,0,.3)' } },
});
const LIM_STYLE = { lim_carpet: ['l_carpet_green', 'l_wall_yellow_pattern_panel'], lim_tile: ['l_pool_tiles_line', 'l_pool_side'], lim_concrete: ['l_wall_concrete', 'l_wall_concrete'], lim_metal: ['l_metal_structure_bolts', 'l_wall_concrete_dirt'], lim_ceiling: ['l_ceiling_medium', 'l_ceiling_medium'], lim_wall: ['l_wall_yellow_pattern', 'l_wall_yellow_pattern'], lim_pooltile: ['l_pool_tiles_small', 'l_pool_tiles'] };
function texFill(g, key, x, y, w, h, sc = 2) { if (!artOk(key)) { g.fillStyle = '#888'; g.fillRect(x, y, w, h); return; } const im = ART[key], tw = im.naturalWidth * sc, th = im.naturalHeight * sc; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.imageSmoothingEnabled = false; for (let yy = y; yy < y + h; yy += th) for (let xx = x; xx < x + w; xx += tw) g.drawImage(im, xx, yy, tw, th); g.restore(); }
const _renderPlatformOld = renderPlatform;
renderPlatform = function (pl, m) {
  const st = LIM_STYLE[pl.style]; if (!st) return SET.look === 'detailed' ? _renderPlatformOld(pl, m) : minimalPlatform(pl, m);
  const w = pl.w, h = Math.min(pl.h, 820), RS = 1, c = document.createElement('canvas'); c.width = Math.ceil(w + PAD.x * 2); c.height = Math.ceil(h + PAD.t + PAD.b);
  const g = c.getContext('2d'); g.translate(PAD.x, PAD.t);
  const top = Math.min(h, pl.style === 'lim_ceiling' ? h : 16);
  texFill(g, st[1], 0, 0, w, h, 2);
  if (pl.style !== 'lim_ceiling') texFill(g, st[0], 0, 0, w, top, 1);
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, top, w, 3); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, w, 1.5);
  const gr = g.createLinearGradient(0, top, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = gr; g.fillRect(0, top, w, h - top);
  g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  return { img: c, RS, shadow: null };
};
const _buildLayersOld = buildLayers;
buildLayers = function (m) {
  const th = THEMES[m.def.theme], L = th && th.lim; if (!L) return _buildLayersOld(m);
  const floorY = m.def.floorY || m.H * .8, ceilY = m.def.ceilY || 100;
  const back = makeLayer(m, .97, -400, m.H + 700, (g, r, a, b) => {
    texFill(g, L.wall, a, -400, b - a, m.H + 1100, 2);
    texFill(g, L.low, a, floorY - 150, b - a, 1000, 2);
    for (let x = a + 200; x < b; x += 380 + r() * 380) if (L.door.length) { const k = L.door[Math.floor(r() * L.door.length)]; if (artOk(k)) g.drawImage(ART[k], Math.round(x / 128) * 128, floorY - 256, 128, 256); }
    for (const y of [floorY - 380, floorY - 760]) if (y > ceilY + 120 && r() < .9) for (let x = a + 100; x < b; x += 512) { if (r() < .5 && L.door.length && artOk(L.door[0])) g.drawImage(ART[L.door[0]], Math.round(x / 128) * 128, y - 256 + 120, 128, 256); }
    texFill(g, L.ceil, a, -400, b - a, ceilY + 400, 2);
    for (let x = a + 64; x < b; x += 256) if (artOk(L.lamp)) { g.drawImage(ART[L.lamp], x, ceilY - 128, 128, 128); }
    if (L.water) { texFill(g, 'l_pool_water', a, floorY + 90, b - a, 900, 2); g.fillStyle = 'rgba(120,200,230,.25)'; g.fillRect(a, floorY + 90, b - a, 900); }
    g.fillStyle = L.tint; g.fillRect(a, -400, b - a, m.H + 1100);
    const gr = g.createLinearGradient(0, ceilY, 0, floorY + 300); gr.addColorStop(0, 'rgba(255,250,220,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(a, ceilY, b - a, floorY + 300 - ceilY);
  }, .95);
  return [back];
};
MAPS.push(
  { id: 'backrooms', name: 'The Backrooms', theme: 'lim_back', liminal: true, W: 2000, H: 1150, floorY: 900, ceilY: 110, gim: 'Liminal · every 10th round',
    plats: [S(0, 900, 860, 300, { style: 'lim_carpet' }), S(1140, 900, 860, 300, { style: 'lim_carpet' }), S(0, 60, 2000, 50, { style: 'lim_ceiling' }),
      S(420, 560, 64, 200, { style: 'lim_wall' }), S(1516, 560, 64, 200, { style: 'lim_wall' }), S(180, 640, 220, 26, { style: 'lim_carpet' }), S(1600, 640, 220, 26, { style: 'lim_carpet' }),
      S(860, 660, 280, 26, { style: 'lim_carpet' }), S(640, 440, 240, 26, { style: 'lim_carpet' }), S(1120, 440, 240, 26, { style: 'lim_carpet' })],
    spawns: [[200, 900], [1800, 900], [290, 640], [1710, 640]] },
  { id: 'poolrooms', name: 'The Poolrooms', theme: 'lim_pool', liminal: true, W: 2000, H: 1150, floorY: 880, ceilY: 100, gim: 'Liminal · do not fall in the pool',
    plats: [S(0, 880, 760, 320, { style: 'lim_tile' }), S(1240, 880, 760, 320, { style: 'lim_tile' }), S(0, 50, 2000, 50, { style: 'lim_ceiling' }),
      S(930, 800, 140, 26, { style: 'lim_pooltile' }), S(500, 620, 220, 28, { style: 'lim_pooltile' }), S(1280, 620, 220, 28, { style: 'lim_pooltile' }), S(860, 470, 280, 28, { style: 'lim_pooltile' }),
      S(120, 470, 180, 28, { style: 'lim_pooltile' }), S(1700, 470, 180, 28, { style: 'lim_pooltile' })],
    spawns: [[180, 880], [1820, 880], [610, 620], [1390, 620]] },
  { id: 'nightoffice', name: 'Night Shift Hallway', theme: 'lim_office', liminal: true, W: 2100, H: 1150, floorY: 920, ceilY: 110, gim: 'Liminal · two empty floors',
    plats: [S(0, 920, 900, 280, { style: 'lim_concrete' }), S(1200, 920, 900, 280, { style: 'lim_concrete' }), S(0, 60, 2100, 50, { style: 'lim_ceiling' }),
      S(0, 560, 680, 34, { style: 'lim_concrete' }), S(1420, 560, 680, 34, { style: 'lim_concrete' }), S(880, 400, 340, 30, { style: 'lim_concrete' }), S(960, 740, 180, 26, { style: 'lim_concrete' })],
    spawns: [[200, 920], [1900, 920], [300, 560], [1800, 560]] },
  { id: 'stairwell', name: 'Emergency Stairwell', theme: 'lim_stair', liminal: true, W: 2000, H: 1150, floorY: 960, ceilY: 110, gim: 'Liminal · endless stairs',
    plats: [S(0, 960, 840, 240, { style: 'lim_concrete' }), S(1160, 960, 840, 240, { style: 'lim_concrete' }), S(0, 60, 2000, 50, { style: 'lim_ceiling' }),
      S(220, 850, 150, 28, { style: 'lim_metal' }), S(400, 740, 150, 28, { style: 'lim_metal' }), S(580, 630, 150, 28, { style: 'lim_metal' }), S(760, 520, 150, 28, { style: 'lim_metal' }),
      S(1630, 850, 150, 28, { style: 'lim_metal' }), S(1450, 740, 150, 28, { style: 'lim_metal' }), S(1270, 630, 150, 28, { style: 'lim_metal' }), S(1090, 520, 150, 28, { style: 'lim_metal' }), S(900, 380, 200, 28, { style: 'lim_metal' })],
    spawns: [[150, 960], [1850, 960], [655, 630], [1345, 630]] },
);

// minimal look: flat solid blocks with a bright top edge, coloured from the stage theme
function minimalPlatform(pl, m) {
  const w = pl.w, h = Math.min(pl.h, 820), RS = 1, c = document.createElement('canvas'); c.width = Math.ceil(w + PAD.x * 2); c.height = Math.ceil(h + PAD.t + PAD.b);
  const g = c.getContext('2d'); g.translate(PAD.x, PAD.t); const th = m.theme;
  const body = pl.style === 'ice' ? '#7ab8e0' : pl.style === 'wood' ? '#7a5232' : mix(th.fog, '#0a0a12', .62), edge = pl.style === 'ice' ? '#e8f8ff' : pl.style === 'wood' ? '#b8844e' : mix(th.light, '#ffffff', .25);
  g.fillStyle = body; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = edge; g.fillRect(0, 0, w, Math.min(4, h));
  if (pl.oneway) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, h - 3, w, 3); }
  return { img: c, RS, shadow: null };
}
