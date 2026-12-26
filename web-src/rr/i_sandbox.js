// ================================================================
//  SANDBOX: you + training dummies. No rounds, no coins. Respawn dummies any time.
// ================================================================
const SBX = { n: 3, wi: -1, meT: 0, ts: 1, grav: 1, zoom: 1, zm: 1 };
const SBX_W = () => WEAPONS.filter(w => w.cat !== 'boss');
function makeDummy(i) {
  const used = new Set(G.players.map(p => p.slot.color)); let c = 0; while (used.has(c) && c < COLORS.length - 1) c++;
  const p = new Player(i, { mode: 'cpu', color: c, name: 'DUMMY ' + i }); p.dummy = true; p.cos = [0, 0, 0, 0, 0]; return p;
}
function startSandbox() {
  if (NET.role) netLeave(true);
  trackReset(); F3.length = 0;
  G.players = [new Player(0, Object.assign({}, SET.slots[0], { mode: 'kb' }))];
  for (let i = 1; i <= SBX.n; i++) G.players.push(makeDummy(i));
  G.reform = null; G.slide = null; G.attract = false; G.mode = 'sandbox'; G.tag = null; G.bossLevel = 1; G.round = 0; G.roundN = 0; G.say = null;
  G.mapIdx = Math.floor(Math.random() * 100); G.lastCoreRound = -9; G.mapQueue = []; G.lastMap = null; SBX.wi = -1; SBX.meT = 0;
  showScreen(null); G.paused = false; G.helpT = 0; startRound(); sbxCard(); Snd.go(); sbxBar();
}
function sbxCard() { if (G.card) G.card.sub = 'SANDBOX · R RESPAWNS THE DUMMIES'; }
function sbxSpot(k, taken) {
  const sp = G.map.def.spawns; for (let j = 0; j < sp.length; j++) { const s = sp[(k + j) % sp.length], q = safeSpawn(s[0], s[1], taken); if (q) return q; } return sp[k % sp.length];
}
function sbxRespawn() {
  if (G.cine && G.cine.done) G.cine = null;
  if (G.mode !== 'sandbox' || !G.map) return; const taken = G.players.filter(p => p.alive && !p.dummy).map(p => [p.x, p.y]); let k = 1;
  for (const p of G.players) if (p.dummy) { const s = sbxSpot(k++, taken); taken.push(s); p.waiting = false; p.spawn(s[0], s[1]); p.wounds = null; p.dent = null; p.hp = p.maxhp; }
  popText(G.cam.x, G.cam.y - 180, 'DUMMIES RESPAWNED', '#ffd23a', 26); Snd.ui();
}
function sbxAdd() {
  if (G.mode !== 'sandbox' || G.players.length >= 8) { popText(G.cam.x, G.cam.y - 180, '8 FIGHTERS MAX', '#ff6a6a', 24); return; }
  const p = makeDummy(G.players.length); G.players.push(p); SBX.n = G.players.length - 1;
  const s = sbxSpot(G.players.length, G.players.filter(q => q.alive).map(q => [q.x, q.y])); p.spawn(s[0], s[1]); Snd.ui();
}
function sbxRemove() {
  if (G.mode !== 'sandbox') return; const i = G.players.map(p => !!p.dummy).lastIndexOf(true); if (i < 0) return;
  G.players.splice(i, 1); SBX.n = G.players.length - 1; Snd.ui();
}
function sbxWeapon(d) {
  const me = G.players[0]; if (!me || !me.alive) return; const L = SBX_W(); SBX.wi = (SBX.wi + d + L.length) % L.length; me.give(L[SBX.wi]); Snd.ui();
}
function sbxTick(rdt) {
  sbxPhysics(rdt);
  const me = G.players[0]; if (!me) return;
  if (!me.alive) { SBX.meT += rdt; if (SBX.meT > 1.4) { SBX.meT = 0; const s = sbxSpot(0, G.players.filter(p => p.alive).map(p => [p.x, p.y])); me.waiting = false; me.spawn(s[0], s[1]); me.wounds = null; me.dent = null; } } else SBX.meT = 0;
}
function sbxBar() { const b = $('sbxBar'); if (b) b.style.display = G.mode === 'sandbox' && !G.attract && !curScreen && !(G.cine && !G.cine.done) ? '' : 'none'; }
setInterval(sbxBar, 100);
document.querySelectorAll('#sbxBar button').forEach(b => b.addEventListener('click', e => {
  const a = b.dataset.a; b.blur();
  if (a === 'respawn') sbxRespawn(); else if (a === 'add') sbxAdd(); else if (a === 'remove') sbxRemove();
  else if (a === 'wprev') sbxWeapon(-1); else if (a === 'wnext') sbxWeapon(1);
  else if (a === 'time') sbxCycle('ts'); else if (a === 'grav') sbxCycle('grav'); else if (a === 'zin') sbxZoom(1); else if (a === 'zout') sbxZoom(-1);
  else if (a === 'spw') sbxSpawn(false); else if (a === 'spc') sbxSpawn(true);
  else if (a === 'stage') { startRound(); sbxCard(); } else if (a === 'exit') { G.mode = 'versus'; quitToMenu(); }
  sbxBar();
}));
addEventListener('keydown', e => {
  if (G.mode !== 'sandbox' || curScreen || G.attract || (e.target && e.target.tagName === 'INPUT')) return;
  if (e.code === 'KeyR') sbxRespawn(); else if (e.code === 'BracketRight') sbxWeapon(1); else if (e.code === 'BracketLeft' || e.code === 'KeyZ') sbxWeapon(-1);
  else if (e.code === 'Minus' || e.code === 'NumpadSubtract') sbxZoom(-1); else if (e.code === 'Equal' || e.code === 'NumpadAdd') sbxZoom(1);
});
// ---- sandbox toggles: time scale, gravity, zoom, spawn a chosen weapon or crate ----
const SBX_STEPS = { ts: [1, .5, .25, .1, 2], grav: [1, .5, .25, 1.5, 2] };
function sbxCycle(k) { const L = SBX_STEPS[k], i = (L.indexOf(SBX[k]) + 1) % L.length; SBX[k] = L[i]; sbxLabels(); Snd.ui(); }
function sbxLabels() { const t = $('sbxTime'), g = $('sbxGrav'); if (t) t.textContent = 'TIME ' + SBX.ts + '×'; if (g) g.textContent = 'GRAVITY ' + SBX.grav + '×'; for (const [e, on] of [[t, SBX.ts !== 1], [g, SBX.grav !== 1]]) if (e) e.classList.toggle('hot', on); }
function sbxZoom(d) { SBX.zoom = clamp(+(SBX.zoom * (d > 0 ? 1.25 : .8)).toFixed(3), .4, 3.2); popText(G.cam.x, G.cam.y - 160, 'ZOOM ' + SBX.zoom.toFixed(2) + '×', '#fff', 18); }
function sbxWSelFill() { const s = $('sbxWSel'); if (!s || s.options.length) return; for (const w of SBX_W()) { const o = document.createElement('option'); o.value = w.id; o.textContent = w.name; s.appendChild(o); } s.addEventListener('change', () => s.blur()); s.addEventListener('keydown', e => e.stopPropagation()); }
function sbxSpawn(crate) {
  const me = G.players[0], id = $('sbxWSel') && $('sbxWSel').value, def = WEAPONS.find(w => w.id === id); if (!me || !def || G.mode !== 'sandbox') return;
  const x = clamp(me.x + me.face * 70, 40, G.map.W - 40);
  if (crate) G.items.push(makeItem('crate', x, Math.max(40, me.y - 380), def, def.ammo, { vr: 0 }));
  else G.items.push(makeItem('gun', x, me.y - 120, def, def.ammo, { vy: -200 }));
  Snd.ui();
}
function sbxPhysics(rdt) {
  const m = G.map; if (!m) return;
  if (m._g0 === undefined) m._g0 = m.grav;
  m.grav = m._g0 * (G.mode === 'sandbox' && !G.attract ? SBX.grav : 1);
}
// sandbox zoom rides on top of the normal camera
const _camSbx = updateCamera;
updateCamera = function (rdt) {
  const on = G.mode === 'sandbox' && !G.attract && !G.cine;
  if (G.cam && SBX.zm !== 1) G.cam.z /= SBX.zm;
  _camSbx(rdt);
  SBX.zm = lerp(SBX.zm, on ? SBX.zoom : 1, 1 - Math.exp(-8 * rdt));
  if (Math.abs(SBX.zm - 1) < .002 && !on) SBX.zm = 1;
  if (G.cam) G.cam.z *= SBX.zm;
  // zoomed in: keep the camera on you instead of the middle of the stage
  const me = G.players[0];
  if (on && G.cam && me && SBX.zm > 1.05) { const k = clamp((SBX.zm - 1) / 1, 0, 1), tx = me.x, ty = me.y - 50, kp = 1 - Math.exp(-6 * rdt); SBX.cx = lerp(SBX.cx ?? G.cam.x, lerp(G.cam.x, tx, k), kp); SBX.cy = lerp(SBX.cy ?? G.cam.y, lerp(G.cam.y, ty, k), kp); G.cam.x = SBX.cx; G.cam.y = SBX.cy; }
  else { SBX.cx = undefined; SBX.cy = undefined; }
};
sbxWSelFill(); sbxLabels();
$('sandboxBtn').onclick = () => { Snd.ui(); startSandbox(); };
