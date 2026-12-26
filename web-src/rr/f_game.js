function esc(t) { return String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }

// ================================================================
//  GAME FLOW
// ================================================================
function nextMapDef() {
  const cg = G.mode === 'cage';
  G.roundN = (G.roundN || 0) + 1;
  if (G.roundN % 10 === 0 && !cg) { const lim = MAPS.filter(m => m.liminal); G.limIdx = (G.limIdx || 0) + 1; G.sayStats = true; return G.lastMap = lim[(G.limIdx - 1) % lim.length]; }
  const ok = m => !m.boss && !m.tagOnly && !m.liminal && !!m.cage === cg;
  let list = MAPS.filter(m => ok(m) && mapOn(m)); if (!list.length) list = MAPS.filter(ok);
  if (SET.order === 'shuffle') { if (!G.mapQueue.length) { G.mapQueue = shuffle(list.slice()); if (G.lastMap && G.mapQueue.length > 1 && G.mapQueue[G.mapQueue.length - 1] === G.lastMap) G.mapQueue.unshift(G.mapQueue.pop()); } return G.lastMap = G.mapQueue.pop(); }
  const d = list[G.mapIdx % list.length]; G.mapIdx++; return G.lastMap = d;
}
function resetWorld(def) {
  G.map = loadMap(def); PIDX = new Map(G.map.plats.map((p, i) => [p, i])); G.projs = []; G.parts = []; G.tracers = []; G.bolts = []; G.decals = []; EYES.length = 0; GCH.length = 0; JETS.length = 0; G.items = []; G.rags = []; G.lights = []; G.pops = [];
  G.props = (def.props || []).map(([k, x, y, o]) => { const p = Object.assign(makeProp(k, x, y), o || {}); p.hp0 = p.hp; return p; });
  G.slow = 0; G.timeScale = 1; G.hitstop = 0; G.trauma = 0; G.impact = 0; G.killcam = null; G.kc = null; G.kcView = null; G.roundOver = 0; G.cine = null; G.crateT = 1.2; G.feed = []; G.boss = null; G.card = null; G.quip = null; G.bossBanner = null; G.bombs = []; G.tgts = []; G.winLine = null; G.titanBanner = null; G.coreT = -1; G.bombT = -1; G.coreCd = null;
  const raw = shuffle(def.spawns.slice()), sp = [];
  for (const s of raw) { const q = safeSpawn(s[0], s[1], sp); if (q) sp.push(q); }
  if (!sp.length) sp.push(...raw.map(s => s.slice()));
  // more fighters than listed spawn points: spread the rest over the solid platforms
  if (sp.length < G.players.length) {
    const ok = s => s && s.alive && !s.move && !s.swing && !s.loose && !s.tilt && !s.bouncy && !s.conv && !s.crumble && !s.crumb && !s.hp && !s.heat && !s.spiky;
    const lasered = c => (G.map.lasers || []).some(L => { const a = Math.atan2(c[1] - 40 - L.y, c[0] - L.x) / Math.PI; return a >= Math.min(L.a0, L.a1) - .06 && a <= Math.max(L.a0, L.a1) + .06; });
    const near = [], extra = [];
    // first: right beside the stage's own spawn points, on the same floor
    for (const off of [80, -80, 160, -160]) for (const b of raw) { const c = [b[0] + off, b[1]], gb = groundBelow(c[0], c[1] - 6, 30); if (gb && Math.abs(gb.y - b[1]) < 6 && ok(gb)) near.push(c); }
    for (const s of G.map.plats) if (ok(s) && s.w >= 90) for (let x = s.x + 45; x <= s.x + s.w - 45; x += 60) extra.push([x, s.y]);
    for (const [list, gap] of [[near, 100], [near, 70], [shuffle(extra), 110], [extra, 70]]) for (const c of list) { if (sp.length >= G.players.length) break; if (spawnBad(c[0], c[1]) || lasered(c)) continue; if (sp.every(t => Math.abs(t[0] - c[0]) > gap || Math.abs(t[1] - c[1]) > 90)) sp.push(c); }
  }
  { const base = sp.length; let k = 0; while (sp.length < G.players.length) { const b = sp[k % base], off = (Math.floor(k / base) + 1) * 70 * (k % 2 ? -1 : 1); k++; sp.push(safeSpawn(b[0] + off, b[1], sp) || safeSpawn(b[0] - off, b[1], sp) || [b[0] + off * .4, b[1]]); } }
  G.players.forEach((p, i) => {
    const s = sp[i % sp.length]; p.waiting = false; p.spawn(s[0] + (i >= sp.length ? 30 : 0), s[1]);
    if (!G.attract) { let h = 0; while (h < 380 && !solidAt(p.x, p.y - p.h - h - 12, true)) h += 10; if (h > 60) { p.y -= h - 20; p.lastBY = p.y; p.vy = 150; p.limp = .45; p.muscle = .1; p.computePose(0); } }
  });
  G.snapCam = true;
}
function startMatch() {
  const slots = SET.slots.map((s, i) => ({ s, i })).filter(o => o.s.mode !== 'off');
  if (slots.length < (SET.mode === 'boss' ? 1 : 2)) return false;
  if (SET.mode === 'tag' && slots.length < 2) return false;
  trackReset(); F3.length = 0;
  G.players = slots.map(o => new Player(o.i, o.s));
  G.reform = null; G.slide = null; G.attract = false; G.mode = SET.mode === 'boss' ? 'boss' : SET.mode === 'tag' ? 'tag' : SET.mode === 'cage' ? 'cage' : 'versus'; G.tag = null; G.bossLevel = 1; G.round = 0; G.roundN = 0; G.say = null; G.mapIdx = Math.floor(Math.random() * 100); G.lastCoreRound = -9; G.mapQueue = []; G.lastMap = null;
  showScreen(null); G.paused = false; G.helpT = 7;
  startRound(); Snd.go(); netOnMatchStart(); return true;
}
function startRound() {
  const boss = G.mode === 'boss';
  const def = boss ? MAPS.find(m => m.boss) : G.mode === 'tag' ? MAPS.find(m => m.tagOnly) : nextMapDef(); resetWorld(def);
  G.round++; G.state = 'countdown'; G.cd = 2.4; G.letter = 0; G.banner = null;
  if (G.sayStats) { G.sayStats = false; sayStats(); }
  if (boss) { G.boss = makeBoss(G.bossLevel); for (const p of G.players) p.score = G.bossLevel - 1; }
  else if (G.mode === 'tag') { G.tag = null; }
  else {
    // the Power Core is a rare treat: from round 3, about 1 round in 8, and never within 4 rounds of the last one
    if (SET.titan && G.round >= 3 && G.round - (G.lastCoreRound || -9) >= 4 && Math.random() < .13) { G.coreT = rand(9, 15); G.lastCoreRound = G.round; }
    if (SET.bomb && !def.bomb && Math.random() < .16) G.bombT = rand(9, 16);
  }
  G.card = { name: def.name.toUpperCase(), sub: boss ? 'LEVEL ' + G.bossLevel + '  ·  THE WARDEN' : G.mode === 'tag' ? 'TAG · ROUND ' + G.round + '  ·  DON\'T BE IT WHEN THE FUSE RUNS OUT' : (G.mode === 'cage' ? 'CAGE FIGHT · ' : '') + 'ROUND ' + G.round + '  ·  ' + def.gim.toUpperCase(), col: boss ? '#ff3d6a' : '#ffd23a', t: 0, life: 3.5 };
}
function endRound() {
  if (G.mode === 'boss') {
    G.state = 'roundEnd'; G.endT = 2.6; const won = !!(G.boss && G.boss.gone); G.bossWon = won;
    if (won) { for (const p of G.players) p.stats.wins++; G.banner = { text: 'LEVEL ' + G.bossLevel + ' CLEARED', col: '#7dff6a', size: 58, t: 0, life: 2.6, y: .42, bar: true, big: true }; Snd.win(); }
    else G.banner = { text: 'DEFEATED', col: '#ff3d6a', size: 72, t: 0, life: 2.6, y: .42, bar: true, big: true };
    G.roundWinner = null; return;
  }
  const alive = G.players.filter(p => p.alive), w = alive.length === 1 ? alive[0] : null;
  G.state = 'roundEnd'; G.endT = 3.2;
  if (w) {
    w.score++; w.stats.wins++;
    G.winLine = { text: pick(WIN_LINES), sub: w.name.toUpperCase() + ' TAKES THE ROUND', col: w.color, t: 0 };
    Snd.win(); for (let i = 0; i < 60; i++) part(w.x + rand(-60, 60), w.y - 120, rand(-400, 400), rand(-900, -300), rand(1.5, 2.5), 4, pick(['#ff4b4b', '#4dd0ff', '#ffd23a', '#7dff6a', '#fff', w.color]), 'confetti', { g: 900, dr: 1.2, vr: rand(-10, 10) });
  } else G.winLine = { text: pick(['NOBODY WINS', 'MUTUAL DESTRUCTION', 'DRAW!']), sub: 'EVERYONE WENT DOWN', col: '#ffffff', t: 0 };
  G.roundWinner = w;
}
function afterRound() {
  if (G.mode === 'boss') {
    if (G.bossWon) { G.bossLevel++; slideToNext(); }
    else matchEnd(null);
    return;
  }
  const w = G.roundWinner;
  // endless: rounds keep coming; the HUD just counts each fighter's wins this session
  slideToNext();
}
function slideToNext() {
  const cap = captureCarry(); netEvent('__slide', []); startRound(); beginReform(cap);
}
function matchEnd(w) {
  G.state = 'matchEnd'; G.winLine = null; G.winner = w; G.banner = null; G.letter = 0; G.confT = 0;
  const t = document.getElementById('endTitle');
  if (w) { t.textContent = w.name.toUpperCase() + ' WINS!'; t.style.color = w.color; }
  else { t.textContent = 'DEFEATED AT LEVEL ' + G.bossLevel; t.style.color = '#ff3d6a'; }
  const rows = [...G.players].sort((a, b) => b.score - a.score).map(p => `<tr><td style="color:${p.color}">${esc(p.name)}${p === w ? ' 👑' : ''}</td><td>${p.score}</td><td>${p.stats.kills}</td><td>${p.stats.deaths}</td><td>${Math.round(p.stats.dmg)}</td><td>${p.stats.shots}</td></tr>`).join('');
  document.getElementById('statTable').innerHTML = '<tr><th>FIGHTER</th><th>ROUNDS</th><th>KILLS</th><th>DEATHS</th><th>DAMAGE</th><th>SHOTS</th></tr>' + rows;
  setTimeout(() => { if (G.state === 'matchEnd') { showScreen('scrEnd'); netEvent('__end', [t.textContent, t.style.color, document.getElementById('statTable').innerHTML]); } }, 1400);
  Snd.win();
}
function startAttract() {
  G.attract = true; G.mode = 'versus'; G.state = 'play'; G.paused = false; G.trans = null; G.reform = null; G.banner = null; G.letter = 0;
  const cols = shuffle([0, 1, 2, 3, 4, 5, 6]);
  G.players = [0, 1].map(i => { const p = new Player(i, { mode: 'cpu', color: cols[i] }); return p; });
  const pool = MAPS.filter(m => !m.boss && !m.tagOnly && mapOn(m)); resetWorld(pick(pool.length ? pool : MAPS));
}
function quitToMenu() {
  G.paused = false;
  if (NET.role === 'host') { NET.started = false; netSendAll({ t: 'menu' }); startAttract(); showScreen('scrPlayers'); netLobbyBroadcast(); return; }
  if (NET.role === 'client') netLeave();
  startAttract(); showScreen('scrMain');
}

// ================================================================
//  MAIN LOOP
// ================================================================
let last = performance.now(), acc = 0;
function step(dt) {
  G.t += dt;
  if (G.state === 'countdown') {
    const prev = Math.ceil(G.cd - .4); G.cd -= dt; const now = Math.ceil(G.cd - .4);
    if (now !== prev && now >= 1 && now <= 3) Snd.tick();
    if (G.cd <= 0) { G.state = 'play'; Snd.go(); if (G.mode === 'tag' && !G.attract) tagStart(); if (G.map.def.bomb && !G.attract) spawnBomb(G.map.W / 2, 160, 20); G.banner = { text: 'FIGHT!', col: '#ff5a3c', size: 96, t: 0, life: .9, y: .44, big: true }; }
  }
  buildTargets();
  if (G.state === 'play' && !G.attract) {
    if (G.coreT > 0) { G.coreT -= dt; if (G.coreT <= 0 && !G.players.some(p => p.titan)) startCoreCountdown(); }
    updateCoreCountdown(dt);
    if (G.bombT > 0) { G.bombT -= dt; if (G.bombT <= 0) spawnBomb(G.map.W / 2, 140, 15); }
  }
  updateMap(dt);
  for (const p of G.players) p.update(dt);
  updateBoss(dt); updateBombs(dt); if (G.mode === 'tag') updateTag(dt);
  updateProps(dt); updateItems(dt); updateProjs(dt);
  for (const r of G.rags) r.update(dt);
  updateParts(dt);
  if (G.state === 'play' && G.mode !== 'tag') {
    G.crateT -= dt;
    if (G.crateT <= 0) { G.crateT = rand(3.2, 6.2) / SET.crate; if (G.items.filter(i => i.kind === 'crate').length < (SET.crate > 2 ? 6 : 3)) spawnCrate(); }
  }
}
function updateParts(dt) {
  // particles
  for (const q of G.parts) {
    q.t -= dt; if (q.g) q.vy += q.g * dt; if (q.dr) { const f = Math.max(0, 1 - q.dr * dt); q.vx *= f; q.vy *= f; }
    if (q.burn && Math.random() < .5) part(q.x, q.y, rand(-20, 20), rand(-60, -10), rand(.2, .4), rand(4, 8), pick(['#ffb347', '#ff6a1a']), 'fire', { add: true, grow: -14 });
    q.x += q.vx * dt; q.y += q.vy * dt; if (q.vr) q.rot += q.vr * dt; if (q.grow) q.sz = Math.max(.1, q.sz + q.grow * dt);
    if (q.k === 'paint') { if (solidAt(q.x, q.y, true)) { const v = Math.hypot(q.vx, q.vy); addDecal(q.x, q.y, q.sz * rand(.8, 1.5), q.col, .95, Math.round(Math.atan2(q.vy, q.vx) * 100) / 100, Math.round(Math.min(1.6, v / 500) * 100) / 100); q.t = 0; } }
    else if (q.k === 'shell' || q.k === 'debris' || q.k === 'confetti') { if (q.vy > 0) { const s = solidAt(q.x, q.y, true); if (s) { q.y = s.y - 1; q.vy *= -.3; q.vx *= .6; q.vr *= .5; if (q.k === 'confetti') { q.vy = 0; q.vx = 0; q.g = 0; q.vr = 0; } } } }
  }
  G.parts = G.parts.filter(q => q.t > 0);
}
function frame(now) {
  let rdt = Math.min(.1, (now - last) / 1000); last = now; // keep real-time speed down to 10 fps instead of slowing the game
  if (!G.paused && G.map) {
    if (NET.role === 'client' && NET.started) netClientFrame(rdt);
    else {
    // input
    for (const p of G.players) { if (p.cpu) aiThink(p, rdt); p.poll(); }
    if (G.impact > 0) { G.impact -= rdt; if (G.impact <= 0) G.impact = 0; } G.impactCd = Math.max(0, (G.impactCd || 0) - rdt);
    const kcOn = kcUpdate(rdt);
    if (G.hitstop > 0) G.hitstop -= rdt;
    else {
      if (kcOn) G.timeScale = .025; else if (G.slow > 0) { G.slow -= rdt; const k = clamp(G.slow / .35, 0, 1); G.timeScale = lerp(1, G.slowAmt, k); } else G.timeScale = 1;
      acc += rdt * G.timeScale * (G.mode === 'sandbox' && !G.attract ? SBX.ts : 1); let n = 0;
      while (acc >= STEP && n < 13) { step(STEP); acc -= STEP; n++; }
      if (n >= 13) acc = 0;
    }
    }
    G.trauma = Math.max(0, G.trauma - rdt * 1.7);
    G.flash = Math.max(0, G.flash - rdt * 3);
    G.letter = G.slow > .2 && G.killcam ? Math.min(1, G.letter + rdt * 4) : Math.max(0, G.letter - rdt * 2);
    tickPunchFx(rdt);
    const ts = G.hitstop > 0 ? 0 : rdt * G.timeScale * (G.mode === 'sandbox' && !G.attract ? SBX.ts : 1);
    for (const t of G.tracers) t.life -= ts; G.tracers = G.tracers.filter(t => t.life > 0);
    for (const b of G.bolts) b.life -= ts; G.bolts = G.bolts.filter(b => b.life > 0);
    for (const l of G.lights) l.life -= ts; G.lights = G.lights.filter(l => l.life > 0);
    for (const p of G.pops) p.t += rdt; G.pops = G.pops.filter(p => p.t < p.life);
    if (!G.paused && ts > 0) { goreTick(ts); goreTick2(ts); chunkTick(ts); jetTick(ts); bleedTick(ts); woundTick(); bloodTick(ts); f3Tick(ts); trackTick(); }
    if (!G.paused) cineTick(rdt);
    // round flow (real time) — the host / offline game owns this
    const alive = G.players.filter(p => p.alive).length;
    if (NET.role === 'client' && NET.started) { }
    else if (G.attract) { if (alive <= 1) { G.roundOver += rdt; if (G.roundOver > 2.5) { const pool = MAPS.filter(m => !m.boss && !m.tagOnly && mapOn(m)); for (const p of G.players) p.score = 0; resetWorld(pick(pool.length ? pool : MAPS)); } } }
    else if (G.state === 'play' && G.mode === 'boss') { if (alive === 0 || (G.boss && G.boss.gone)) { G.roundOver += rdt; if (G.roundOver > 1.9) endRound(); } }
    else if (G.state === 'play' && G.mode === 'tag') { }
    else if (G.mode === 'sandbox') { if (G.state === 'play') sbxTick(rdt); }
    else if (G.state === 'play' && alive <= 1) { G.roundOver += G.cine && !G.cine.done ? 0 : rdt; if (G.roundOver > 1.9) endRound(); }
    else if (G.state === 'roundEnd') { G.endT -= rdt; if (G.endT <= 0 && !G.trans) afterRound(); }
    else if (G.state === 'matchEnd' && G.winner && G.winner.alive) { G.confT -= rdt; if (G.confT <= 0) { G.confT = .25; const w = G.winner; for (let i = 0; i < 10; i++) part(w.x + rand(-300, 300), w.y - 500, rand(-100, 100), rand(0, 200), rand(2, 3), 4, pick(['#ff4b4b', '#4dd0ff', '#ffd23a', '#7dff6a', '#fff', w.color]), 'confetti', { g: 300, dr: 1.5, vr: rand(-10, 10) }); } }
    if (G.trans && !(NET.role === 'client' && NET.started)) { G.trans.t += rdt; if (G.trans.phase === 'in' && G.trans.t > .42) { startRound(); G.trans.phase = 'out'; G.trans.t = 0; } else if (G.trans.phase === 'out' && G.trans.t > .5) G.trans = null; }
    updateCamera(rdt);
    updateWeather(rdt, G.map);
  }
  netHostTick(rdt);
  pollMenuPads();
  render(rdt);
  requestAnimationFrame(frame);
}

// ================================================================
//  MENUS
// ================================================================
const $ = id => document.getElementById(id);
let curScreen = null;
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  curScreen = id;
  if (id === 'scrMain' && NET.role) netLeave();
  const cl = NET.role === 'client'; $('rematchBtn').style.display = cl ? 'none' : ''; $('skipBtn').style.display = NET.role ? 'none' : ''; $('pSettings').style.display = cl ? 'none' : '';
  const nb = $('netBar'); if (nb) nb.style.display = NET.role === 'host' ? '' : 'none';
  if (id === 'scrPlayers') buildSlots(); if (id === 'scrWeapons') buildWeapons(); if (id === 'scrMaps') buildMaps(); if (id === 'scrSettings') buildSettings();
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { Snd.ui(); showScreen(b.dataset.go === 'scrMain' && settingsFromPause ? 'scrPause' : b.dataset.go); if (b.dataset.go === 'scrMain') settingsFromPause = false; }));
let settingsFromPause = false;
// main-menu mode buttons: preset the fighter slots, then open the fighter screen
const MODE_HINT = {
  versus: 'VERSUS · last fighter standing wins the round. Fill empty slots with CPU bots, or host an online room and send friends the code.',
  tag: 'TAG · one fighter is IT. Touch or punch someone to pass it on (no tag-backs for 1.6s). When the 60s fuse runs out, IT explodes and everyone else scores. Works with any mix of players and CPU bots on a huge map.',
  cage: 'CAGE FIGHT · locked in a walled arena with fists and melee weapons only. No guns. Last one standing wins the round.',
  boss: 'BOSS FIGHT · team up (or go solo) against the Warden. Friendly fire is off.',
};
function presetMode(k) {
  const S = SET.slots, human = m => m !== 'off' && m !== 'cpu';
  S[0].mode = 'kb';
  if (k === 'solo') { SET.mode = 'versus'; for (let i = 1; i < 4; i++) S[i].mode = 'cpu'; }
  else if (k === 'tag') { SET.mode = 'tag'; if (S.filter(s => s.mode !== 'off').length < 3) for (let i = 1; i < 4 && S.filter(s => s.mode !== 'off').length < 3; i++) if (S[i].mode === 'off') S[i].mode = 'cpu'; }
  else if (k === 'boss') { SET.mode = 'boss'; }
  else if (k === 'cage') { SET.mode = 'cage'; if (S.filter(s => s.mode !== 'off').length < 2) for (let i = 1; i < 4; i++) if (S[i].mode === 'off') S[i].mode = 'cpu'; }
  // keep colours unique
  const used = new Set(); S.forEach(s => { if (s.mode === 'off') return; while (used.has(s.color)) s.color = (s.color + 1) % COLORS.length; used.add(s.color); });
  saveSet(); Snd.ui(); showScreen('scrPlayers');
}
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => presetMode(b.dataset.mode)));
const MODES = ['off', 'cpu'];
const MODE_LABEL = { off: 'EMPTY', kb: 'YOU', cpu: 'CPU BOT', net: 'ONLINE FRIEND' };
let previews = [];
function buildSlots() {
  const el = $('slots'); el.innerHTML = ''; previews = [];
  netLobbyBroadcast();
  $('scrPlayers').classList.toggle('netOn', NET.role === 'host');
  const nb = $('netBar'); if (nb) { nb.style.display = NET.role === 'host' ? '' : 'none'; if (NET.role === 'host') { $('netCode').textContent = NET.code; $('netLink').value = netShareLink(); $('pubBtn').querySelector('span').textContent = NET.public ? 'PUBLIC: ON' : 'PUBLIC: OFF'; $('pubBtn').style.display = NET.srvRoom ? 'none' : ''; $('netCode').textContent = NET.srvRoom ? 'ROOM ' + NET.srvRoom : NET.code; } }
  $('startBtn').querySelector('span').textContent = NET.role === 'host' ? 'START ONLINE MATCH' : 'FIGHT!';
  const mh = $('modeHint'); if (mh) mh.textContent = MODE_HINT[SET.mode || 'versus'] || MODE_HINT.versus;
  const ms = $('modeSeg'); if (ms) { ms.innerHTML = ''; [['versus', 'VERSUS'], ['cage', 'CAGE FIGHT'], ['tag', 'TAG'], ['boss', 'BOSS FIGHT (CO-OP)']].forEach(([v, l]) => { const b = document.createElement('button'); b.textContent = l; if ((SET.mode || 'versus') === v) b.className = 'on'; b.onclick = () => { SET.mode = v; saveSet(); Snd.ui(); buildSlots(); }; ms.appendChild(b); }); }
  SET.slots.forEach((s, i) => {
    const d = document.createElement('div'); d.className = 'slot' + (s.mode === 'off' ? ' off' : ' active'); d.style.setProperty('--c', COLORS[s.color].c);
    const fixed = i === 0 || s.mode === 'net';
    d.innerHTML = `<div class="pn">P${i + 1}</div><canvas width="300" height="300"></canvas><div class="cyc">${fixed ? '<span></span>' : '<button data-d="-1">◀</button>'}<div>${MODE_LABEL[s.mode] || 'CPU BOT'}</div>${fixed ? '<span></span>' : '<button data-d="1">▶</button>'}</div><div class="sw"></div><input class="nm" maxlength="12" ${s.mode === 'net' ? 'disabled' : ''} placeholder="${s.mode === 'cpu' ? 'CPU ' + (i + 1) : i === 0 ? 'YOU' : 'P' + (i + 1)}" value="${esc(s.name || '')}">${s.mode !== 'net' && s.mode !== 'off' ? '<button class="sty">STYLE</button>' : ''}`;
    const nm = d.querySelector('.nm'); nm.oninput = () => { s.name = nm.value.trim(); if (i === 0) { SET.netName = s.name; const mn = $('mainName'); if (mn) mn.value = s.name; } saveSet(); netLobbyBroadcast(); };
    const st = d.querySelector('.sty'); if (st) st.onclick = () => { Snd.ui(); openLocker(i, 'scrPlayers'); };
    d.querySelectorAll('.cyc button').forEach(b => b.onclick = () => { s.mode = MODES[(MODES.indexOf(s.mode) + +b.dataset.d + MODES.length) % MODES.length]; Snd.ui(); saveSet(); buildSlots(); });
    const sw = d.querySelector('.sw');
    COLORS.forEach((c, ci) => { const b = document.createElement('b'); b.style.background = c.c; b.title = c.n; const taken = SET.slots.some((o, j) => j !== i && o.mode !== 'off' && o.color === ci); if (ci === s.color) b.className = 'sel'; else if (taken) b.className = 'taken'; b.onclick = () => { if (taken || s.mode === 'net') return; s.color = ci; Snd.ui(); saveSet(); buildSlots(); }; sw.appendChild(b); });
    el.appendChild(d);
    const pv = new Player(i, s); pv.preview = true; pv.previewW = pick(WEAPONS.filter(weaponOn).concat([null])); pv.pt = rand(0, 3);
    previews.push({ cv: d.querySelector('canvas'), p: pv, s });
  });
}
function drawPreviews(rdt) {
  for (const o of previews) {
    const g = o.cv.getContext('2d'), p = o.p; o.p.pt += rdt;
    if (p.pt > 2.6) { p.pt = 0; const pool = WEAPONS.filter(weaponOn); p.previewW = Math.random() < .2 || !pool.length ? null : pick(pool); }
    Object.assign(p, { x: 0, y: 0, vx: 0, vy: 0, grounded: true, face: 1, aim: Math.sin(G.t) * .15, landSquash: 0, blocking: false, frozen: 0, weapon: p.previewW, punchT: 0, mv: null, chg: 0, ledge: null, cling: 0, flipT: 0, throwT: 0, swingT: 0, kick: 0, in: {}, charge: 0, spin: 0, phase: p.phase || 0 });
    if (p.weapon && p.weapon.kind === 'melee') { p.swingT = (p.pt % 1.3) < .3 ? .3 - (p.pt % 1.3) : 0; p.swingDur = .3; }
    p.computePose(rdt);
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 300, 300);
    g.setTransform(2.6, 0, 0, 2.6, 150, 268);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 0, 24, 5, 0, 0, TAU); g.fill();
    const col = COLORS[o.s.color].c, w = p.weapon;
    drawStick(g, p.joints, col, { face: 1, cos: o.s.cos || p.cos, weapon: () => { if (!w) return; if (w.kind === 'melee') drawWeapon(g, w, p.joints[6].x, p.joints[6].y, p.bladeSeg().a); else if (w.kind !== 'throw') drawWeapon(g, w, p.joints[6].x, p.joints[6].y, p.aim); else drawWeapon(g, w, p.joints[6].x, p.joints[6].y, 0); } });
  }
}
function buildWeapons() {
  const el = $('cats'); el.innerHTML = '';
  for (const [cat, label] of CATS) {
    const ws = WEAPONS.filter(w => w.cat === cat), on = ws.some(weaponOn);
    const d = document.createElement('div'); d.className = 'cat';
    d.innerHTML = `<h3>${label}<div class="tog ${on ? 'on' : ''}"></div></h3><div class="chips"></div>`;
    d.querySelector('.tog').onclick = () => { ws.forEach(w => { if (on) SET.wOff[w.id] = true; else delete SET.wOff[w.id]; }); Snd.ui(); saveSet(); buildWeapons(); };
    const ch = d.querySelector('.chips');
    for (const w of ws) {
      const c = document.createElement('div'); c.className = 'chip' + (weaponOn(w) ? ' on' : ''); c.innerHTML = `<canvas width="92" height="40"></canvas>${w.name}`;
      c.onclick = () => { if (weaponOn(w)) SET.wOff[w.id] = true; else delete SET.wOff[w.id]; Snd.ui(); saveSet(); buildWeapons(); };
      ch.appendChild(c);
      const g = c.querySelector('canvas').getContext('2d'); g.scale(2, 2); const L = w.kind === 'melee' ? w.len + 10 : (w.len || 10) + 20, sc = Math.min(1, 40 / L);
      drawWeapon(g, w, w.kind === 'melee' ? 23 - (w.len * sc) / 2 : 23 - (w.len || 0) * sc / 2, 10, 0, { scale: sc });
    }
    el.appendChild(d);
  }
}
$('wAll').onclick = () => { SET.wOff = {}; saveSet(); buildWeapons(); Snd.ui(); };
$('wNone').onclick = () => { SET.wOff = {}; WEAPONS.forEach(w => SET.wOff[w.id] = true); saveSet(); buildWeapons(); Snd.ui(); };
$('wMelee').onclick = () => { SET.wOff = {}; WEAPONS.forEach(w => { if (w.cat !== 'melee') SET.wOff[w.id] = true; }); saveSet(); buildWeapons(); Snd.ui(); };
const thumbCache = {};
function mapThumb(def) {
  if (thumbCache[def.id]) return thumbCache[def.id];
  const c = document.createElement('canvas'); c.width = 400; c.height = 225; const g = c.getContext('2d'), th = THEMES[def.theme];
  const gr = g.createLinearGradient(0, 0, 0, 225); gr.addColorStop(0, th.sky[0]); gr.addColorStop(.6, th.sky[1]); gr.addColorStop(1, th.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, 400, 225);
  const sc = Math.min(400 / (def.W + 160), 225 / (def.H + 120)), ox = (400 - def.W * sc) / 2, oy = (225 - def.H * sc) / 2 + 5;
  g.setTransform(sc, 0, 0, sc, ox, oy);
  const m = { def, theme: th, W: def.W, H: def.H };
  const L = buildLayers(m); for (const l of L) g.drawImage(l.img, l.x, l.y, l.w, l.h);
  if (def.lava) { g.fillStyle = '#ff5a1a'; g.fillRect(-200, def.lava.base - 60, def.W + 400, 600); }
  for (const p of def.plats) {
    const pl = Object.assign({}, p); pl.style = p.style || (p.mat === 'ice' ? 'ice' : p.hp > 0 ? 'wood' : th.plat);
    if (p.conv) { g.fillStyle = '#2c323b'; g.fillRect(p.x, p.y, p.w, Math.min(p.h, 70)); g.fillStyle = '#ffc21a'; g.fillRect(p.x, p.y, p.w, 6); continue; }
    if (p.bouncy) { g.fillStyle = '#ff4fb0'; g.fillRect(p.x, p.y, p.w, p.h); continue; }
    const r = renderPlatform(pl, m); g.drawImage(r.img, p.x - PAD.x, p.y - PAD.t, r.img.width / r.RS, r.img.height / r.RS);
  }
  for (const s of def.saws || []) { g.fillStyle = '#c9d4de'; g.beginPath(); g.arc(s.ax, s.ay, s.r, 0, TAU); g.fill(); }
  for (const s of def.spikes || []) { g.fillStyle = '#9aa4b0'; g.fillRect(s.x, s.y, s.w, 40); }
  for (const c2 of def.crushers || []) { g.fillStyle = '#7a838f'; g.fillRect(c2.x, 0, c2.w, 200); g.fillStyle = '#ffc21a'; g.fillRect(c2.x, 180, c2.w, 20); }
  thumbCache[def.id] = c; return c;
}
function buildMaps() {
  const el = $('maps'); el.innerHTML = '';
  for (const def of MAPS) {
    if (def.boss || def.tagOnly) continue;
    const d = document.createElement('div'); d.className = 'mapc' + (mapOn(def) ? ' on' : '');
    d.innerHTML = `<canvas width="400" height="225"></canvas><div class="mn"><span>${def.name}</span><span class="mg">${def.gim}</span></div>`;
    d.querySelector('canvas').getContext('2d').drawImage(mapThumb(def), 0, 0);
    d.onclick = () => { if (mapOn(def)) { if (MAPS.filter(m => !m.boss && !m.tagOnly && mapOn(m)).length > 1) SET.mOff[def.id] = true; } else delete SET.mOff[def.id]; Snd.ui(); saveSet(); buildMaps(); };
    el.appendChild(d);
  }
  const seg = $('mapOrder'); seg.innerHTML = '';
  [['cycle', 'CYCLE IN ORDER'], ['shuffle', 'SHUFFLE']].forEach(([v, l]) => { const b = document.createElement('button'); b.textContent = l; if (SET.order === v) b.className = 'on'; b.onclick = () => { SET.order = v; saveSet(); buildMaps(); Snd.ui(); }; seg.appendChild(b); });
}
function buildSettings() {
  const el = $('sets'); el.innerHTML = '';
  const rows = [
    ['Starting health', '', 'hp', [[50, '50'], [100, '100'], [150, '150'], [250, '250']]],
    ['Crate drops', 'How often weapon crates fall from the sky', 'crate', [[.55, 'RARE'], [1, 'NORMAL'], [1.7, 'FREQUENT'], [3, 'CHAOS']]],
    ['CPU skill', 'How well bots aim, react and block. Each level is a step up', 'cpu', [[0, 'EASY'], [1, 'NORMAL'], [2, 'HARD'], [3, 'EXPERT']]],
    ['Slow-motion kills', 'Bullet-time on every kill, kill-cam on the last one', 'slowmo', [[true, 'ON'], [false, 'OFF']]],
    ['Stage look', 'Minimal flat blocks, or the detailed textured stages', 'look', [['minimal', 'MINIMAL'], ['detailed', 'DETAILED']]],
    ['Lighting', 'REALISTIC: real light and shadow from every flash, fire and lamp, depth of field, dust and film grain · FLAT: the plain look (performance mode always uses flat)', 'real', [[true, 'REALISTIC'], [false, 'FLAT']]],
    ['Kill cam', 'Slow-motion camera that rides the bullet, fist or blade into the kill', 'killcam', [['final', 'FINAL KILL'], ['every', 'EVERY KILL'], [false, 'OFF']]],
    ['Impact frames', 'Ink-style black & white flash frames on kills and huge hits (turn off if sensitive to flashing)', 'impact', [[true, 'HARD'], ['soft', 'SOFT'], [false, 'OFF']]],
    ['Gore', 'EXTREME: eyeballs on nerves, brains, bone, detailed wounds and dripping blood · CLASSIC: the older, simpler blood · LOW: almost no blood', 'gore', [['extreme', 'EXTREME'], ['classic', 'CLASSIC'], ['low', 'LOW']]],
    ['Body chunks', 'Eyeballs, brains, bone and teeth flying out on kills (blood stays either way)', 'chunks', [[true, 'ON'], [false, 'OFF']]],
    ['Screen shake', '', 'shake', [[0, 'OFF'], [.5, 'LOW'], [1, 'NORMAL'], [1.6, 'WILD']]],
    ['Low performance mode', 'For slower phones and laptops: lower resolution, fewer particles, simpler blood, no weather or flash frames. Maxes out the frame rate', 'perf', [[true, 'ON'], [false, 'OFF']]],
    ['FPS counter', 'Shows frames per second in the corner', 'fps', [[true, 'ON'], [false, 'OFF']]],
    ['Effects detail', 'Particles, weather and paint splatter', 'fx', [[0, 'LOW'], [1, 'HIGH']]],
    ['Health bars & tags', '', 'hud', [[true, 'ON'], [false, 'OFF']]],
    ['Power core', 'Sometimes a glowing core drops — whoever grabs it becomes the Titan boss', 'titan', [[true, 'ON'], [false, 'OFF']]],
    ['Tick bombs', 'Random countdown bombs on any stage (Tick Tock Hall always has one)', 'bomb', [[true, 'ON'], [false, 'OFF']]],
  ];
  for (const [label, sub, key, opts] of rows) {
    const d = document.createElement('div'); d.className = 'set'; d.innerHTML = `<label>${label}${sub ? `<small>${sub}</small>` : ''}</label><div class="seg"></div>`;
    const seg = d.querySelector('.seg');
    for (const [v, l] of opts) { const b = document.createElement('button'); b.textContent = l; if (SET[key] === v) b.className = 'on'; b.onclick = () => { SET[key] = v; saveSet(); buildSettings(); Snd.ui(); }; seg.appendChild(b); }
    el.appendChild(d);
  }
  const d = document.createElement('div'); d.className = 'set'; d.innerHTML = `<label>Volume<small>Press M to mute at any time</small></label><input type="range" min="0" max="1" step="0.05" value="${SET.volume}">`;
  d.querySelector('input').oninput = e => { SET.volume = +e.target.value; Snd.setVol(SET.volume); saveSet(); }; el.appendChild(d);
}
function tryStart() {
  const n = SET.slots.filter(s => s.mode !== 'off').length;
  if (n < (SET.mode === 'boss' ? 1 : 2)) {
    const free = SET.slots.find(s => s.mode === 'off'); if (free) { free.mode = 'cpu'; const used = SET.slots.filter(s => s !== free && s.mode !== 'off').map(s => s.color); if (used.includes(free.color)) free.color = COLORS.findIndex((c, i) => !used.includes(i)); saveSet(); }
  }
  Snd.ui(); startMatch();
}
$('startBtn').onclick = tryStart;
$('resumeBtn').onclick = () => { if (NET.role !== 'client') G.paused = false; showScreen(null); Snd.ui(); };
$('quitBtn').onclick = () => { Snd.ui(); quitToMenu(); };
$('skipBtn').onclick = () => { G.paused = false; showScreen(null); G.roundWinner = null; G.state = 'roundEnd'; G.endT = 0; G.banner = null; Snd.ui(); };
$('pSettings').onclick = () => { settingsFromPause = true; showScreen('scrSettings'); };
$('rematchBtn').onclick = () => { Snd.ui(); startMatch(); };
$('endMenu').onclick = () => { Snd.ui(); quitToMenu(); };
function onGlobalKey(e) {
  if (e.code === 'KeyM') { const mu = Snd.toggle(); if (G.map && !G.attract) popText(G.cam.x, G.cam.y - 200, mu ? 'MUTED' : 'SOUND ON', '#fff', 26); }
  if (e.code === 'Escape' && NET.role === 'client' && NET.started) { showScreen(curScreen === 'scrPause' ? null : 'scrPause'); return; }
  if (e.code === 'Escape') {
    if (!G.attract && (G.state === 'play' || G.state === 'countdown' || G.state === 'roundEnd')) {
      if (curScreen === 'scrSettings' && settingsFromPause) { showScreen('scrPause'); return; }
      G.paused = !G.paused; showScreen(G.paused ? 'scrPause' : null); return;
    }
    if (curScreen && curScreen !== 'scrMain' && curScreen !== 'scrEnd') { showScreen('scrMain'); settingsFromPause = false; }
  }
  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && NET.role && (!curScreen || curScreen === 'scrLobby' || curScreen === 'scrPlayers')) { chatOpen(); return; }
  if (e.code === 'KeyY' && NET.role && !curScreen) { chatOpen(); return; }
  if (e.code === 'Enter' || e.code === 'NumpadEnter') {
    if (curScreen === 'scrMain') showScreen('scrPlayers');
    else if (curScreen === 'scrPlayers') tryStart();
    else if (curScreen === 'scrEnd' && NET.role !== 'client') startMatch();
    else if (curScreen === 'scrPause') { G.paused = false; showScreen(null); }
  }
}
let padStartPrev = false;
function pollMenuPads() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : []; let st = false;
  for (const gp of gps) if (gp && (gpBtn(gp, 9))) st = true;
  if (st && !padStartPrev) onGlobalKey({ code: G.attract || curScreen ? 'Enter' : 'Escape' });
  padStartPrev = st;
}
let prevT = performance.now();
(function previewLoop(now) { const dt = Math.min(.05, (now - prevT) / 1000); prevT = now; if (curScreen === 'scrPlayers') drawPreviews(dt); if (curScreen === 'scrLocker') drawLocker(dt); requestAnimationFrame(previewLoop); })(prevT);


// ---------------- LOCKER: hats, outfits and shoes ----------------
const LK = { slot: 0, back: 'scrMain', p: null, t: 0 };
function openLocker(i, back) {
  LK.slot = i; LK.back = back || 'scrMain'; const s = SET.slots[i]; if (!s.cos) s.cos = s.mode === 'cpu' ? cosRandom() : [0, 0, 0];
  LK.p = new Player(i, s); LK.p.preview = true; LK.t = 0;
  $('lockHint').textContent = (i === 0 ? 'Your fighter' : 'Fighter P' + (i + 1)) + ' · hats, outfits, shoes, a finisher for the last kill of the match, and paint. Buy more in the SHOP.';
  showScreen('scrLocker'); buildLocker();
}
function buildLocker() {
  const s = SET.slots[LK.slot], el = $('lockRows'); el.innerHTML = ''; s.cos = cosOk(s.cos); const bot = s.mode === 'cpu';
  [['HAT', HATS, 'hat'], ['OUTFIT', TOPS, 'top'], ['SHOES', SHOES, 'shoe'], ['FINISHER', FINISHERS, 'fin'], ['PAINT', PAINTS, 'paint']].forEach(([lab, list, kind], k) => {
    const d = document.createElement('div'), v = s.cos[k], have = list.map((_, i) => i + 1).filter(i => bot || owns(kind, i)), tot = list.length;
    d.innerHTML = `<small>${lab} <span style="opacity:.5">${have.length}/${tot} OWNED</span></small><div class="cyc"><button data-d="-1">◀</button><div>${v ? list[v - 1].n.toUpperCase() : 'NONE'}</div><button data-d="1">▶</button></div>`;
    d.querySelectorAll('button').forEach(b => b.onclick = () => { const opts = [0, ...have], i = Math.max(0, opts.indexOf(s.cos[k])); s.cos[k] = opts[(i + +b.dataset.d + opts.length) % opts.length]; Snd.ui(); saveSet(); buildLocker(); if (k === 3 && s.cos[3]) lockFinPreview(); });
    el.appendChild(d);
  });
  if (LK.p) LK.p.cos = s.cos;
}
function lockFinPreview() { LK.fin = 2.4; F3.length = 0; const F = FINISHERS[SET.slots[LK.slot].cos[3] - 1]; if (F) { const sv = G.bolts; G.bolts = []; try { F.d(0, -40, COLORS[SET.slots[LK.slot].color].c); } catch (e) { } G.bolts = sv; } }
function drawLocker(rdt) {
  const cv = $('lockCv'), g = cv.getContext('2d'), p = LK.p; if (!p) return; LK.t += rdt;
  const face = Math.floor(LK.t / 3.2) % 2 ? -1 : 1;
  Object.assign(p, { x: 0, y: 0, vx: 0, vy: 0, grounded: true, face, aim: face > 0 ? 0 : Math.PI, landSquash: 0, blocking: false, frozen: 0, weapon: null, punchT: 0, mv: null, chg: 0, ledge: null, cling: 0, flipT: 0, throwT: 0, swingT: 0, kick: 0, in: {}, charge: 0, spin: 0, phase: p.phase || 0 });
  p.computePose(rdt);
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 520, 520); g.setTransform(4.4, 0, 0, 4.4, 260, 470);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(0, 0, 24, 5, 0, 0, TAU); g.fill();
  const cs = SET.slots[LK.slot].cos, pcol = cs[4] ? paintCol(cs[4], LK.t, 0) : COLORS[SET.slots[LK.slot].color].c;
  drawStick(g, p.joints, pcol, { face, cos: cs });
  if (LK.fin > 0) { LK.fin -= rdt; f3Tick(rdt); g.save(); g.scale(.5, .5); f3Draw(g); g.restore(); }
}
$('lockRand').onclick = () => { const s0 = SET.slots[LK.slot]; s0.cos = cosRandom(); if (s0.mode !== 'cpu') [['top', 1], ['fin', 3], ['paint', 4]].forEach(([k, i]) => { if (!owns(k, s0.cos[i])) s0.cos[i] = 0; }); Snd.ui(); saveSet(); buildLocker(); };
$('lockClear').onclick = () => { SET.slots[LK.slot].cos = [0, 0, 0, 0, 0]; Snd.ui(); saveSet(); buildLocker(); };
$('lockDone').onclick = () => { Snd.ui(); showScreen(LK.back); };
$('lockerBtn').onclick = () => { Snd.ui(); openLocker(0, 'scrMain'); };
{ const mn = $('mainName'); mn.value = SET.slots[0].name || SET.netName || '';
  mn.oninput = () => { const v = mn.value.replace(/[^\w \-.!?]/g, '').slice(0, 12); SET.slots[0].name = v.trim(); SET.netName = v.trim(); $('joinName').value = v.trim(); saveSet(); };
}
$('quickBtn').onclick = () => { Snd.ui(); roomsQuick(); };
$('roomsBtn').onclick = () => { Snd.ui(); roomsShow(); };
$('pubBtn').onclick = () => { Snd.ui(); NET.public = !NET.public; relayAnnounce(); buildSlots(); };

// ---------------- SHOP + CHALLENGE BOARD ----------------
const SHOP = { tab: 'top' };
const SHOP_TABS = [['top', 'OUTFITS'], ['fin', 'FINISHERS'], ['paint', 'PAINTS']];
function itemPrice(kind, i) { const L = kind === 'top' ? TOPS : kind === 'fin' ? FINISHERS : PAINTS; return L[i - 1].p || 0; }
let shopPrev = null;
function drawShopPrev(cv, cos, col) {
  if (!shopPrev) { shopPrev = new Player(0, { mode: 'cpu', color: 0 }); shopPrev.preview = true; }
  const p = shopPrev; Object.assign(p, { x: 0, y: 0, vx: 0, vy: 0, grounded: true, face: 1, aim: 0, landSquash: 0, blocking: false, frozen: 0, weapon: null, punchT: 0, mv: null, chg: 0, ledge: null, cling: 0, flipT: 0, throwT: 0, swingT: 0, kick: 0, in: {}, charge: 0, spin: 0, phase: 0 });
  p.computePose(0); const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(1.9, 0, 0, 1.9, cv.width / 2, cv.height - 10);
  drawStick(g, p.joints, col, { face: 1, cos });
}
function buildShop() {
  coinUI(); const tabs = $('shopTabs'); tabs.innerHTML = '';
  for (const [k, n] of SHOP_TABS) { const b = document.createElement('button'); b.textContent = n; if (k === SHOP.tab) b.className = 'on'; b.onclick = () => { SHOP.tab = k; Snd.ui(); buildShop(); }; tabs.appendChild(b); }
  const grid = $('shopGrid'); grid.innerHTML = ''; const base = COLORS[SET.slots[0].color].c, me = cosOk(SET.slots[0].cos);
  const list = SHOP.tab === 'top' ? TOPS.map((t, i) => [t, i + 1]).filter(([t, i]) => i > 20) : (SHOP.tab === 'fin' ? FINISHERS : PAINTS).map((t, i) => [t, i + 1]);
  for (const [it, i] of list) {
    const own = owns(SHOP.tab, i), d = document.createElement('div'); d.className = 'shopItem' + (own ? ' owned' : '');
    const k = SHOP.tab === 'top' ? 1 : SHOP.tab === 'fin' ? 3 : 4, eq = me[k] === i;
    d.innerHTML = `<canvas width="192" height="192"></canvas><b>${esc(it.n.toUpperCase())}</b><button>${own ? (eq ? 'EQUIPPED' : 'EQUIP') : '<i class="coinI"></i>' + it.p}</button>`;
    const cv = d.querySelector('canvas');
    if (SHOP.tab === 'top') drawShopPrev(cv, [0, i, 0, 0, 0], base);
    else if (SHOP.tab === 'paint') drawShopPrev(cv, [0, 0, 0, 0, i], paintCol(i, 1, 0));
    else { const g = cv.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 0, 192, 192); F3.length = 0; try { it.d(96, 110, base); } catch (e) { } for (let t = 0; t < 14; t++) f3Tick(.04); f3Draw(g); F3.length = 0; }
    const btn = d.querySelector('button'); if (!own && PROF.coins < it.p) btn.disabled = true;
    btn.onclick = () => {
      if (!own) { if (PROF.coins < it.p) return; PROF.coins -= it.p; PROF.own[SHOP.tab].push(i); Snd.win && Snd.win(); coinToast('UNLOCKED · ' + it.n.toUpperCase()); }
      const s = SET.slots[0]; s.cos = cosOk(s.cos); s.cos[k] = eq ? 0 : i; saveSet(); saveProf(); buildShop();
    };
    grid.appendChild(d);
  }
}
function buildChal() {
  chEnsure(); coinUI();
  for (const [key, el] of [['d', 'chalDay'], ['w', 'chalWeek']]) {
    const box = $(el); box.innerHTML = '';
    PROF.ch[key].list.forEach(c => {
      const d = document.createElement('div'); d.className = 'chal'; const done = c.p >= c.n;
      d.innerHTML = `<div class="row" style="justify-content:space-between;margin:0"><b>${esc(c.t)}</b><span class="coinPill"><i></i>${c.c}</span></div><div class="bar"><div style="width:${Math.round(c.p / c.n * 100)}%"></div></div><div class="row" style="justify-content:space-between;margin:0"><small>${c.p} / ${c.n}</small><button ${!done || c.claimed ? 'disabled' : ''}>${c.claimed ? 'CLAIMED' : 'CLAIM'}</button></div>`;
      d.querySelector('button').onclick = () => { if (!done || c.claimed) return; c.claimed = true; PROF.coins += c.c; saveProf(); Snd.win && Snd.win(); coinToast('+' + c.c + ' COINS'); buildChal(); };
      box.appendChild(d);
    });
  }
  const now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0); const h = Math.floor((mid - now) / 36e5), m = Math.floor((mid - now) / 6e4) % 60;
  $('chalHint').textContent = 'Dailies reset in ' + h + 'h ' + m + 'm · weeklies reset every Monday.';
}
$('shopBtn').onclick = () => { Snd.ui(); showScreen('scrShop'); buildShop(); };
$('chalBtn').onclick = () => { Snd.ui(); showScreen('scrChal'); buildChal(); };
$('shopLocker').onclick = () => { Snd.ui(); openLocker(0, 'scrShop'); };
$('chalShop').onclick = () => { Snd.ui(); showScreen('scrShop'); buildShop(); };
coinUI(); chEnsure();
