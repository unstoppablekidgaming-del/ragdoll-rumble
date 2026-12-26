import * as THREE from 'three';
import { World } from './world.js';
import { MAPS } from './maps.js';
import { Quad, RATE_PRESETS } from './physics.js';
import { buildDrone, animateDrone } from './drone.js';
import { FPVFX, makeSky, WindStreaks } from './fx.js';
import { Input } from './input.js';
import { Net } from './net.js';
import { CSS, HTML } from './ui.js';
import { Sound } from './audio.js';
import { EXTRAS } from './extras.js';
import { TYPES, SKINS, skinCss } from './drones.js';
import { U, AIR, Mirror, installSoftShadows, shadeDrone } from './shade.js';
import './newmaps.js';
import './maps4.js';

const SK = 'fpvdrone_settings_v1';
const DEF = { quality: 1, video: 2, lens: .35, tilt: 25, fov: 118, mode: 'look', rates: 'freestyle', wind: .4, infBat: false, touch: 'auto', vol: .7, name: 'PILOT', color: 0, cam: 'fpv', map: 'factory', type: 2, skin: 0, sens: 2.5, rush: 2, learned: 0, shade: 1 };
const COLORS = [0xff3355, 0x22ddff, 0xffcc00, 0x55ff66, 0xff7a1a, 0xb05cff, 0xffffff, 0xff5ad8];
const $ = (r, s) => r.querySelector(s);
const fmtT = t => { if (t == null || !isFinite(t)) return '--:--.--'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };

class App {
  constructor() {
    this.S = Object.assign({}, DEF, JSON.parse(localStorage.getItem(SK) || '{}'));
    if (!this.S.v2) { this.S.v2 = 1; this.S.skin = this.S.color | 0; }
    if (!this.S.v3) { this.S.v3 = 1; this.S.mode = 'arcade'; this.S.video = 2; }
    if (!this.S.v4) { this.S.v4 = 1; this.S.mode = 'look'; this.S.cam = 'fpv'; }
    if (!this.S.v5) { this.S.v5 = 1; this.S.sens = 2.5; }
    if (this.S.mode !== 'acro' && this.S.mode !== 'look') this.S.mode = 'arcade';
    this.S.name = String(this.S.name || 'PILOT').replace(/[^\w \-]/g, '').slice(0, 14) || 'PILOT';
    this.best = JSON.parse(localStorage.getItem(SK + '_best') || '{}');
    this.active = false; this.state = 'menu'; this.world = null; this.map = null; this.remote = new Map();
  }
  save() { localStorage.setItem(SK, JSON.stringify(this.S)); }
  // ---------- lifecycle ----------
  open() {
    if (!this.root) this.build();
    this.root.style.display = 'block'; this.active = true; this.lastT = performance.now();
    this.show('menu');
    if (!this.raf) this.raf = requestAnimationFrame(t => this.frame(t));
  }
  close() {
    this.active = false; this.net.leave(); if (this.root) this.root.style.display = 'none';
    if (this.audio) { this.audio.stopAmbience(); this.audio.suspend(); }
    cancelAnimationFrame(this.raf); this.raf = 0;
    this.onExit && this.onExit();
  }
  build() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const root = this.root = document.createElement('div'); root.id = 'fpvRoot'; root.innerHTML = HTML; document.body.appendChild(root);
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; installSoftShadows(); this.mirror = new Mirror();
    $(root, '#fpvView').appendChild(r.domElement);
    this.osd = $(root, '#fpvOSD'); this.octx = this.osd.getContext('2d');
    this.fx = new FPVFX(r);
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(90, 1, .03, 3000);
    this.input = new Input(root); this.input.buildTouch($(root, '#fpvTouch'));
    this.input.onKey = (k, e) => this.key(k, e);
    this.input.onButton = i => this.padButton(i);
    this.net = new Net({ name: () => this.S.name, color: () => (this.S.skin | 0) + 100 * (this.S.type | 0), best: () => this.lapBest, mapId: () => this.map && this.map.id, loadMap: (id, fromNet) => this.loadMap(id, fromNet), toast: s => this.toast(s), netStatus: s => this.netStatus(s), onPlayers: () => this.drawPlayers(), onMsg: m => this.onMsg(m) });
    // showcase scene for menus
    this.show3d = new THREE.Scene(); this.show3d.background = new THREE.Color(0x0b0f16);
    this.show3d.add(new THREE.HemisphereLight(0x9fc4ff, 0x202018, 1.2)); const dl = new THREE.DirectionalLight(0xffffff, 2.5); dl.position.set(2, 3, 1); this.show3d.add(dl);
    const rl = new THREE.DirectionalLight(0x22ddff, 2); rl.position.set(-3, 1, -2); this.show3d.add(rl);
    this.showDrone = this.mkDrone(this.S.type, this.S.skin, true); this.show3d.add(this.showDrone);
    this.showCam = new THREE.PerspectiveCamera(35, 1, .1, 100); this.showCam.position.set(0, .9, 2.6); this.showCam.lookAt(0, .1, 0);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(2, 48), new THREE.MeshStandardMaterial({ color: 0x141a24, roughness: .6, metalness: .3 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -.12; this.show3d.add(fl);
    window.addEventListener('resize', () => this.resize()); this.resize();
    this.bindUI();
  }
  resize() {
    if (!this.renderer) return;
    const w = innerWidth, h = innerHeight, q = this.S.quality, pr = Math.min(devicePixelRatio || 1, [1, 1.25, 2][q]);
    this.renderer.setPixelRatio(pr * [.7, .9, 1][q]); this.renderer.setSize(w, h);
    this.fx.setSize(w * pr, h * pr, [.7, .9, 1][q]);
    const dpr = Math.min(2, devicePixelRatio || 1); this.osd.width = w * dpr; this.osd.height = h * dpr; this.osdScale = dpr;
    this.cam.aspect = w / h; this.showCam.aspect = w / h; this.showCam.updateProjectionMatrix(); this.applyFov();
  }
  // the view widens as you speed up and narrows as you slow down; the Field of view setting is what you see at cruise
  applyFov() { const h = Math.min(155, this.S.fov + (this.fovK || 0)) * Math.PI / 180, a = this.cam.aspect; this.cam.fov = Math.min(150, 2 * Math.atan(Math.tan(h / 2) / Math.max(1, a)) * 180 / Math.PI * (a < 1 ? 1 : 1)); if (a < 1) this.cam.fov = Math.min(140, (this.S.fov + (this.fovK || 0)) * .95); this.cam.updateProjectionMatrix(); }
  // ---------- UI ----------
  show(name) {
    this.scr = name; this.state = name === 'fly' ? 'fly' : name === 'pause' ? 'pause' : 'menu';
    for (const el of this.root.querySelectorAll('.fpvScr')) el.classList.toggle('on', el.dataset.s === name);
    this.root.classList.toggle('flying', name === 'fly' || name === 'pause');
    this.updateTouchVis();
    if (name === 'maps') this.drawMaps();
    if (name === 'settings') this.drawSettings();
    if (name === 'multi') { $(this.root, '#fpvName').value = this.S.name; this.drawColors(); }
    if (name === 'controls') this.drawControls();
    if (name === 'hangar') this.drawHangar();
  }
  updateTouchVis() {
    const coarse = matchMedia('(pointer: coarse)').matches, on = this.S.touch === 'on' || (this.S.touch === 'auto' && coarse);
    $(this.root, '#fpvTouch').style.display = on && this.state === 'fly' ? 'block' : 'none';
    if (on && this.input.source === 'keyboard' && this.state === 'fly') this.input.source = 'touch';
  }
  bindUI() {
    const R = this.root;
    const sw = $(R, '#fpvSwipe'); let sid = null, lx = 0, ly = 0;
    sw.addEventListener('pointerdown', e => { sid = e.pointerId; lx = e.clientX; ly = e.clientY; try { sw.setPointerCapture(e.pointerId); } catch (_) { } this.input.source = 'touch'; e.preventDefault(); });
    sw.addEventListener('pointermove', e => { if (e.pointerId !== sid || !this.quad) return; const k = Math.PI / Math.max(320, innerWidth) * 1.15 * this.S.sens; this.quad.mouseDX = (this.quad.mouseDX || 0) + (e.clientX - lx) * k; this.quad.mouseDY = (this.quad.mouseDY || 0) + (e.clientY - ly) * k; lx = e.clientX; ly = e.clientY; });
    const swEnd = e => { if (e.pointerId === sid) sid = null; }; sw.addEventListener('pointerup', swEnd); sw.addEventListener('pointercancel', swEnd);
    for (const b of R.querySelectorAll('[data-hold]')) {
      const v = +b.dataset.hold, on = e => { this.touchHold = v; b.classList.add('on'); if (this.quad) this.quad.started = true; e.preventDefault(); }, off = () => { if (this.touchHold === v) this.touchHold = 0; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
    }
    R.addEventListener('mousedown', e => { if (this.state === 'fly' && this.S.mode === 'look' && !matchMedia('(pointer: coarse)').matches && !e.target.closest('button') && !document.pointerLockElement) { try { R.requestPointerLock(); } catch (_) { } } });
    document.addEventListener('mousemove', e => { if (document.pointerLockElement === R && this.quad && this.state === 'fly') { const k = .0022 * this.S.sens / 2; this.quad.mouseDX = (this.quad.mouseDX || 0) + e.movementX * k; this.quad.mouseDY = (this.quad.mouseDY || 0) + e.movementY * k; } });
    R.addEventListener('click', e => {
      const b = e.target.closest('[data-go],[data-act]'); if (!b) return;
      this.sfx('click');
      if (b.dataset.go) this.show(b.dataset.go);
      const a = b.dataset.act; if (!a) return;
      if (a === 'exit') this.close();
      if (a === 'free') { this.mode = 'free'; this.show('maps'); }
      if (a === 'race') { this.mode = 'race'; this.show('maps'); }
      if (a === 'resume') this.show('fly');
      if (a === 'reset') { this.resetDrone(); this.show('fly'); }
      if (a === 'pmaps') { if (this.net.on && !this.net.host) { this.toast('Only the host can change map'); return; } this.show('maps'); }
      if (a === 'quit') { this.net.leave(); this.unloadMap(); this.show('menu'); }
      if (a === 'psettings') { this.settingsBack = 'pause'; this.show('settings'); }
      if (a === 'settingsBack') { this.show(this.settingsBack || 'menu'); this.settingsBack = null; }
      if (a === 'quick') this.startNet('pub-' + ($(R, '#fpvLobby').value || '1'));
      if (a === 'host') { const code = Math.random().toString(36).slice(2, 7).toUpperCase(); this.startNet(code, true); }
      if (a === 'joincode') { const c = $(R, '#fpvCode').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length < 3) return this.toast('Enter a room code'); this.startNet(c); }
      if (a === 'cal') this.calibrate();
      if (a === 'tcam') this.cycleCam();
      if (a === 'treset') this.resetDrone();
      if (a === 'tmenu') this.show('pause');
    });
    $(R, '#fpvName').addEventListener('change', e => { this.S.name = e.target.value.replace(/[^\w \-]/g, '').slice(0, 14) || 'PILOT'; e.target.value = this.S.name; this.save(); });
  }
  drawMaps() {
    const g = $(this.root, '#fpvMapGrid'); g.innerHTML = '';
    for (const m of MAPS) {
      const b = document.createElement('button'); b.className = 'fpvMap';
      const bt = this.best[m.id];
      b.innerHTML = `<div class="mname">${m.name}</div><div class="mdesc">${m.desc}</div><div class="mbest">${m.build ? 'BEST LAP ' + fmtT(bt) : ''}</div>`;
      b.style.setProperty('--a', '#' + new THREE.Color(m.sky.top).getHexString()); b.style.setProperty('--b', '#' + new THREE.Color(m.sky.hor).getHexString());
      b.onclick = () => { this.sfx('click'); this.S.map = m.id; this.save(); if (this.net.on && this.net.host) this.net.setMap(m.id); this.loadMap(m.id); };
      g.appendChild(b);
    }
    $(this.root, '#fpvMapTitle').textContent = this.mode === 'race' ? 'RACE — PICK A TRACK' : this.net.on ? 'MULTIPLAYER — PICK A MAP' : 'FREE FLY — PICK A MAP';
  }
  drawColors() {
    const c = $(this.root, '#fpvColors'); c.innerHTML = '';
    SKINS.forEach((sk, i) => { const b = document.createElement('button'); b.className = 'sw' + (i === this.S.skin ? ' on' : ''); b.title = sk.name; b.style.background = skinCss(i); b.onclick = () => { this.S.skin = i; this.save(); this.drawColors(); this.recolorShow(); }; c.appendChild(b); });
  }
  mkDrone(t, s, show) {
    const T = TYPES[t | 0] || TYPES[2], d = buildDrone(this.renderer, 0, { skin: SKINS[(s | 0) % SKINS.length], type: T, tilt: this.S.tilt });
    if (show) d.scale.setScalar(6 * T.scale ** .15); return d;
  }
  recolorShow() { this.show3d.remove(this.showDrone); this.showDrone = this.mkDrone(this.S.type, this.S.skin, true); this.show3d.add(this.showDrone); }
  drawHangar() {
    const R = this.root, S = this.S, T = TYPES[S.type] || TYPES[2];
    const tb = $(R, '#fpvTypes'); tb.innerHTML = '';
    TYPES.forEach((t, i) => { const b = document.createElement('button'); b.className = i === S.type ? 'on' : ''; b.innerHTML = `${t.name}<small>${t.size}</small>`; b.onclick = () => { S.type = i; this.save(); this.sfx('click'); this.drawHangar(); this.recolorShow(); }; tb.appendChild(b); });
    const maxR = RATE_PRESETS[S.rates].max, hover = (1.5 + 118 * Math.sqrt(1 / T.twr) ** 2.6) * T.amp * 1.5, mins = T.cap / 1000 / hover * 60 * .85;
    const bar = (l, v, f, txt) => `<div class="stat"><span>${l}</span><i><b style="width:${Math.max(4, Math.min(100, f * 100))}%"></b></i><em>${txt}</em></div>`;
    $(R, '#fpvTypeInfo').innerHTML = `<div style="font-size:13px;opacity:.85;margin-bottom:6px">${T.desc}</div>` +
      bar('TOP SPEED', T.top, T.top / 230, T.top + ' km/h') + bar('TURN RATE', T.rate, T.rate / 1.2, Math.round(maxR * T.rate) + ' °/s') + bar('THRUST', T.twr, T.twr / 14, T.twr + ':1 TWR') +
      bar('WEIGHT', T.mass, Math.log10(T.mass * 1000) / 3.8, T.mass < 1 ? Math.round(T.mass * 1000) + ' g' : T.mass.toFixed(1) + ' kg') + bar('FLIGHT TIME', mins, mins / 14, mins.toFixed(1) + ' min') + bar('TOUGHNESS', T.crashV, T.crashV / 14, T.crashV + ' m/s');
    const sb = $(R, '#fpvSkins'); sb.innerHTML = '';
    SKINS.forEach((sk, i) => { const b = document.createElement('button'); b.className = i === S.skin ? 'on' : ''; const h = c => '#' + c.toString(16).padStart(6, '0'); b.style.background = `linear-gradient(135deg,${h(sk.frame)} 0 45%,${h(sk.accent)} 45% 75%,${h(sk.prop)} 75%)`; b.textContent = sk.name; b.onclick = () => { S.skin = i; this.save(); this.sfx('click'); this.drawHangar(); this.recolorShow(); }; sb.appendChild(b); });
    const cs = $(R, '#fpvCamSeg'); cs.innerHTML = '';
    for (const [v, t] of [['fpv', '1ST PERSON (FPV)'], ['chase', '3RD PERSON'], ['los', 'LINE OF SIGHT']]) { const b = document.createElement('button'); b.textContent = t; if (S.cam === v) b.className = 'on'; b.onclick = () => { S.cam = v; this.save(); this.drawHangar(); }; cs.appendChild(b); }
  }
  drawSettings() {
    const S = this.S, box = $(this.root, '#fpvSet'); box.innerHTML = '';
    const seg = (label, key, opts, after) => {
      const row = document.createElement('div'); row.className = 'srow'; row.innerHTML = `<label>${label}</label><div class="seg"></div>`;
      for (const [v, t] of opts) { const b = document.createElement('button'); b.textContent = t; if (S[key] === v) b.className = 'on'; b.onclick = () => { S[key] = v; this.save(); this.drawSettings(); after && after(); this.applySettings(); }; row.lastChild.appendChild(b); }
      box.appendChild(row);
    };
    const slider = (label, key, min, max, step, fmt) => {
      const row = document.createElement('div'); row.className = 'srow'; row.innerHTML = `<label>${label}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${S[key]}"><span>${fmt(S[key])}</span>`;
      const inp = row.querySelector('input'); inp.oninput = () => { S[key] = +inp.value; row.lastChild.textContent = fmt(S[key]); this.save(); this.applySettings(); };
      box.appendChild(row);
    };
    seg('Graphics', 'quality', [[0, 'LOW'], [1, 'MEDIUM'], [2, 'HIGH']], () => { this.resize(); if (this.map) this.toast('Re-open the map to rebuild textures at the new quality'); });
    seg('Advanced lighting', 'shade', [[1, 'ON (mist, reflections, soft corners)'], [0, 'OFF (faster)']], () => { this.eco = 0; });
    seg('Video look', 'video', [[2, 'CLEAN'], [1, 'DIGITAL HD'], [0, 'ANALOG']]);
    slider('Look sensitivity', 'sens', .5, 6, .1, v => v.toFixed(1) + 'x');
    slider('Lens fisheye', 'lens', 0, .8, .05, v => Math.round(v * 100) + '%');
    seg('Speed effects', 'rush', [[2, 'FULL'], [1, 'LIGHT'], [0, 'OFF']]);
    slider('Camera angle', 'tilt', 0, 50, 1, v => v + '°');
    slider('Field of view', 'fov', 80, 150, 1, v => v + '°');
    seg('Controls', 'mode', [['look', 'LOOK-TO-FLY (swipe / mouse)'], ['arcade', 'ARCADE (sticks)'], ['acro', 'ACRO (real FPV)']]);
    seg('Rates', 'rates', [['beginner', 'BEGINNER'], ['freestyle', 'FREESTYLE'], ['racing', 'RACING']]);
    slider('Wind', 'wind', 0, 1.5, .05, v => (v * 6).toFixed(0) + ' m/s');
    seg('Battery', 'infBat', [[false, 'REAL (sags)'], [true, 'INFINITE']]);
    seg('Touch controls', 'touch', [['auto', 'AUTO'], ['on', 'ON'], ['off', 'OFF']]);
    slider('Volume', 'vol', 0, 1, .05, v => Math.round(v * 100) + '%');
  }
  applySettings() {
    const S = this.S; this.applyFov();
    this.input.easy = S.mode !== 'acro'; this.root.classList.toggle('lookmode', S.mode === 'look'); this.input.setPadLabels(S.mode === 'look'); if (this.input.easy && this.input.touch.L.id == null) this.input.touch.L.y = 0;
    if (this.quad) { this.quad.mode = S.mode; this.quad.rates = RATE_PRESETS[S.rates]; this.quad.windAmt = S.wind; this.quad.infiniteBattery = S.infBat; }
    if (this.drone) this.drone.userData.cam.rotation.x = S.tilt * Math.PI / 180;
    if (this.audio) this.audio.master.gain.value = S.vol * .6;
    this.updateTouchVis();
  }
  drawControls() {
    const p = this.input.pad(), m = this.input.map;
    $(this.root, '#fpvPadInfo').innerHTML = p ? `Connected: <b>${p.id.slice(0, 48)}</b> (${p.axes.length} axes)` : 'No controller detected — plug in a gamepad or a USB radio (EdgeTX / OpenTX joystick mode) and move a stick.';
    const seg = $(this.root, '#fpvPadType'); seg.innerHTML = '';
    for (const [v, t] of [['gamepad', 'GAMEPAD'], ['radio', 'RC TRANSMITTER']]) { const b = document.createElement('button'); b.textContent = t; if (m.padType === v) b.className = 'on'; b.onclick = () => { m.padType = v; this.input.save(); this.drawControls(); }; seg.appendChild(b); }
    $(this.root, '#fpvMapInfo').textContent = `Throttle: axis ${m.t.a}${m.t.inv ? ' (inv)' : ''} · Yaw: ${m.y.a}${m.y.inv ? ' (inv)' : ''} · Pitch: ${m.p.a}${m.p.inv ? ' (inv)' : ''} · Roll: ${m.r.a}${m.r.inv ? ' (inv)' : ''}${m.arm ? ' · Arm switch: axis ' + m.arm.a : ''}`;
  }
  async calibrate() {
    const inp = this.input, msg = $(this.root, '#fpvCalMsg');
    if (!inp.pad()) { msg.textContent = 'No controller found. Move a stick first.'; return; }
    const steps = [['t', 'Push THROTTLE (left stick) fully UP'], ['y', 'Push YAW (left stick) fully RIGHT'], ['p', 'Push PITCH (right stick) fully UP'], ['r', 'Push ROLL (right stick) fully RIGHT']];
    const m = inp.map;
    for (const [k, text] of steps) {
      msg.textContent = 'Centre the sticks…'; await new Promise(r => setTimeout(r, 1200));
      const base = inp.snapshot(); msg.textContent = text;
      const t0 = performance.now(); let res = null;
      while (!res && performance.now() - t0 < (k === 'arm' ? 5000 : 15000)) { await new Promise(r => setTimeout(r, 50)); res = inp.detect(base); }
      if (res) { if (k === 'arm') m.arm = { a: res.a, on: res.sign }; else m[k] = { a: res.a, inv: res.sign < 0 }; }
      else if (k === 'arm') delete m.arm;
    }
    inp.save(); msg.textContent = 'Saved! Fly safe.'; this.drawControls();
  }
  // ---------- net ----------
  startNet(room, host) {
    this.net.join(room, this.S.map, host);
    this.mode = 'free';
    $(this.root, '#fpvRoomCode').textContent = room.startsWith('pub-') ? 'PUBLIC LOBBY ' + room.slice(4) : 'ROOM CODE: ' + room;
    this.loadMap(this.S.map);
  }
  netStatus(s) { const el = $(this.root, '#fpvNet'); if (el) el.textContent = s === 'online' ? (this.net.host ? 'HOST · ' : '') + 'ONLINE' : s.toUpperCase(); }
  onMsg(m) {
    if (m.t === 'lap') this.toast(`${m.name} lap ${fmtT(m.time)}`);
    if (m.t === 'join') this.toast(m.name + ' joined');
    if (m.t === 'bye') this.toast(m.name + ' left');
  }
  drawPlayers() {
    const el = $(this.root, '#fpvPlayers'); if (!el) return;
    if (!this.net.on) { el.style.display = 'none'; return; }
    const rows = [{ name: this.S.name + ' (you)', best: this.lapBest, col: (this.S.skin | 0) + 100 * (this.S.type | 0) }, ...[...this.net.players.values()].map(p => ({ name: p.name, best: p.best, col: p.col }))];
    rows.sort((a, b) => (a.best ?? 1e9) - (b.best ?? 1e9));
    el.style.display = 'block';
    el.innerHTML = `<div class="ph">${$(this.root, '#fpvRoomCode').textContent} · ${rows.length} PILOT${rows.length > 1 ? 'S' : ''}</div>` + rows.map(r => `<div><i style="background:#${skinCss((r.col | 0) % 100).slice(1)}"></i>${(r.name || '').replace(/</g, '')}<b>${r.best != null ? fmtT(r.best) : ''}</b></div>`).join('');
  }
  // ---------- map ----------
  unloadMap() {
    if (this.audio) this.audio.stopAmbience();
    if (this.world) { this.world.dispose(); this.world = null; }
    for (const o of [...this.scene.children]) this.scene.remove(o);
    for (const r of this.remote.values()) r.mesh && this.scene.remove(r.mesh);
    if (this.wind) { this.wind.dispose(); this.wind = null; }
    this.remote.clear(); this.map = null; this.quad = null;
  }
  loadMap(id, fromNet) {
    const def = MAPS.find(m => m.id === id) || MAPS[0];
    const ld = $(this.root, '#fpvLoading'); ld.style.display = 'flex'; $(ld, 'b').textContent = def.name;
    setTimeout(() => {
      this.unloadMap();
      const sc = this.scene, W = this.world = new World(sc, this.renderer, this.S.quality);
      if (def.groundY != null) W.groundY = def.groundY;
      const info = def.build(W);
      if (EXTRAS[def.id]) EXTRAS[def.id](W, info);
      // outer terrain + distant hills
      const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(9);
      for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283 + R() * .1, d = 900 + R() * 500, r = 120 + R() * 220, h = 40 + R() * 140; W.cyl(Math.cos(a) * d, W.groundY + h / 2 - 2, Math.sin(a) * d, r, h, def.outerMat === 'water' ? 'grass' : def.outerMat, { r2: r * .15, seg: 10, collide: false, col: 0x8a9a7a, ts: 40 }); }
      W.finalize();
      const outer = def.outerMat === 'water' ? W.material('water') : W.material(def.outerMat).clone(); if (def.outerMat !== 'water') { const o0 = W.material(def.outerMat); outer.onBeforeCompile = o0.onBeforeCompile; outer.customProgramCacheKey = o0.customProgramCacheKey; }
      const pg = new THREE.PlaneGeometry(8000, 8000); pg.rotateX(-Math.PI / 2);
      const uv = pg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 8000 / 6, uv.getY(k) * 8000 / 6);
      const col = new Float32Array(pg.attributes.position.count * 3).fill(1); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const op = new THREE.Mesh(pg, outer); op.position.y = def.water ?? (W.groundY - .35); op.receiveShadow = true; sc.add(op);
      // lighting shared by every material on this map
      const air = AIR[def.id] || AIR.default, seaY = def.water ?? (def.outerMat === 'water' ? op.position.y : null); if (seaY != null) W.waters.push({ x: 0, z: 0, y: seaY, r: 4000 });
      this.waterHide = [...(W.waterMeshes || []), ...(def.outerMat === 'water' ? [op] : [])]; U.uWet.value = air[3];
      { const cw = W.waters.filter(w => !w.thin && w.r > 2.5).sort((a, b) => b.r - a.r); U.uWat.value.forEach((v, i) => cw[i] ? v.set(cw[i].x, cw[i].z, cw[i].r, cw[i].y) : v.set(0, 0, 0, -1e4)); }
      this.mist = [air[0], seaY != null ? Math.min(0, seaY) : Math.max(W.groundY, -2), air[1], air[2]]; U.uRefY.value = -1e4; this.eco = 0; this.slowT = 0;
      // sky, fog, lights, environment
      const sky = def.sky; this.sky = makeSky(sky); sc.add(this.sky);
      sc.fog = new THREE.Fog(sky.fog, 60, sky.fogD * 2);
      sc.add(new THREE.HemisphereLight(sky.top, 0x5a5048, sky.hemi));
      const sun = this.sun = new THREE.DirectionalLight(sky.sunCol, sky.sunI); this.sunDir = new THREE.Vector3(...sky.sun).normalize(); U.uSunD.value.copy(this.sunDir); U.uSunC.value.set(sky.sunCol).multiplyScalar(sky.sunI * .5); U.uRimC.value.set(sky.hor).lerp(new THREE.Color(sky.sunCol), .4); this.mistC = new THREE.Color(sky.fog).lerp(new THREE.Color(sky.hor), .4).multiplyScalar(.85); this.mistS = new THREE.Color(sky.sunCol).multiplyScalar(sky.sunI * .22);
      sun.castShadow = true; const ss = [1024, 2048, 4096][this.S.quality]; sun.shadow.mapSize.set(ss, ss);
      const sc2 = sun.shadow.camera; sc2.left = -70; sc2.right = 70; sc2.top = 70; sc2.bottom = -70; sc2.near = 1; sc2.far = 600; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
      sc.add(sun); sc.add(sun.target);
      const pm = new THREE.PMREMGenerator(this.renderer); const envS = new THREE.Scene(); envS.add(makeSky(sky)); sc.environment = pm.fromScene(envS, 0, .1, 5000).texture; pm.dispose();
      this.exposure = sky.exposure;
      // gates + highlight panels
      this.gates = (info.gates || []).map(g => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(g.w, g.h), new THREE.MeshBasicMaterial({ color: 0x22ffaa, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
        m.position.set(g.x, g.y + g.h / 2, g.z); m.rotation.y = g.ry; sc.add(m);
        return { ...g, mesh: m, n: new THREE.Vector3(Math.sin(g.ry), 0, Math.cos(g.ry)), u: new THREE.Vector3(Math.cos(g.ry), 0, -Math.sin(g.ry)) };
      });
      // the drone
      this.map = { id: def.id, def, info };
      const q = this.quad = new Quad(W); q.setType(TYPES[this.S.type] || TYPES[2]); this.applySettings();
      this.drone = this.mkDrone(this.S.type, this.S.skin); shadeDrone(this.drone); sc.add(this.drone); this.dType = TYPES[this.S.type] || TYPES[2]; if (this.audio) this.audio.pitch = this.dType.pitch;
      this.wind = new WindStreaks([40, 70, 110][this.S.quality]); sc.add(this.wind.mesh); this.rush = 0; this.fovK = 0;
      this.resetDrone();
      this.lapBest = this.best[def.id] ?? null;
      ld.style.display = 'none';
      this.show('fly'); this.ensureAudio(); if (this.audio) { this.audio.startAmbience(def.id); this.audio.master.gain.value = this.S.vol; this.sfx('esc'); } this.drawPlayers();
      { const tch = this.input.source === 'touch' || matchMedia('(pointer: coarse)').matches, md = this.S.mode;
        if (md !== 'look' || this.S.learned >= 3) this.toast(md === 'look' ? (tch ? 'Swipe or hold the arrows to look — you fly where you look · BOOST / SLOW on the left' : 'Mouse (click to lock) or arrows to look · W boost · S slow · A/D slide') : md === 'acro' ? (tch ? 'ACRO: left stick throttle + yaw, right stick pitch/roll' : 'ACRO: W/S throttle · arrows pitch/roll · A/D yaw') : (tch ? 'Left buttons: up/down + turn · right buttons: move' : 'W up · S down · arrows move · A/D turn · C camera · R reset')); }
    }, 30);
  }
  resetDrone() {
    if (!this.map) return; const sp = this.map.info.spawn;
    const off = this.net.on ? new THREE.Vector3((Math.random() - .5) * 6, 0, (Math.random() - .5) * 6) : new THREE.Vector3();
    this.quad.reset(sp.pos.clone().add(off).setY(sp.pos.y + .1), sp.yaw); this.input.kThr = 0;
    this.race = { next: 0, lap: 0, start: null, last: null, cur: null, split: 0 };
    this.crashFx = 0; this.splashed = false; this.lesson = null;
    if (this.mode === 'race' || true) this.gates && this.gates.forEach(g => g.mesh.material.opacity = 0);
  }
  toggleArm() {
    const q = this.quad; if (!q) return;
    if (q.armed) { q.arm(false); this.sfx('disarm'); }
    else if (q.crashed) this.toast('Crashed — press RESET');
    else if (this.input.out.t > .06) this.toast('THROTTLE HIGH — lower it to arm');
    else { q.arm(true); this.sfx('arm'); }
  }
  cycleCam() { const o = ['fpv', 'chase', 'los']; this.S.cam = o[(o.indexOf(this.S.cam) + 1) % 3]; this.save(); this.toast({ fpv: '1ST PERSON', chase: '3RD PERSON', los: 'LINE OF SIGHT (pilot view)' }[this.S.cam]); }
  key(k, e) {
    if (this.state === 'fly') {
      if (k === 'KeyR') this.resetDrone();
      if (k === 'KeyC') this.cycleCam();
      if (k === 'KeyM') { this.S.mode = { look: 'arcade', arcade: 'acro', acro: 'look' }[this.S.mode] || 'look'; this.applySettings(); this.save(); this.toast(this.S.mode.toUpperCase() + ' MODE'); }
      if (k === 'Escape' || k === 'KeyP') this.show('pause');
    } else if (this.state === 'pause' && (k === 'Escape' || k === 'KeyP')) this.show('fly');
  }
  padButton(i) {
    if (this.state !== 'fly') { if (i === 9 && this.state === 'pause') this.show('fly'); return; }
    if (i === 1) this.resetDrone();
    if (i === 3) this.cycleCam();
    if (i === 9) this.show('pause');
  }
  toast(s) { const el = $(this.root, '#fpvToast'); el.textContent = s; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }
  // ---------- audio ----------
  ensureAudio() {
    if (this.audio) { this.audio.resume(); return; }
    try { this.audio = new Sound(this.S.vol); } catch (e) { this.audio = null; }
  }
  sfx(type, k) {
    const A = this.audio; if (!A) return;
    if (type === 'hit') A.hit(k || 3); else if (type === 'crash') A.crash(); else if (type === 'splash') A.splash();
    else if (type === 'arm') A.arm(); else if (type === 'disarm') A.disarm(); else if (type === 'gate') A.gate(); else if (type === 'lap') A.lap(k);
    else if (type === 'esc') A.escStartup(); else if (type === 'click') A.click();
  }
  updateAudio(dt) {
    const A = this.audio, q = this.quad; if (!A || !q) return;
    A.pitch = this.dType ? this.dType.pitch : 1;
    const i = q.input, mp = this.drone.userData.motorPos;
    const diff = mp.map((p, k) => -i.r * Math.sign(p.x) + i.p * Math.sign(p.z) + i.y * (k % 2 ? 1 : -1));
    const los = this.S.cam === 'los', near = los ? Math.max(.06, 1 - q.pos.distanceTo(this.map.info.pilot) / 150) : this.S.cam === 'chase' ? .8 : 1;
    this.indoorT = (this.indoorT || 0) - dt;
    if (this.indoorT <= 0) { this.indoorT = .3; this.indoor = this.world.raycast(q.pos, new THREE.Vector3(0, 1, 0), 30) < 30; }
    const c = this.cam, f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
    A.update({ dt, motor: q.armed && !q.crashed ? q.motor : 0, diff, near, speed: q.vel.length(), wash: q.washShake, hiss: this.S.cam === 'fpv' && this.S.video === 0 ? (1 - this.signal) * .22 + .012 : 0, indoor: this.indoor && !los, crit: q.volt / q.cells < 3.3, armed: q.armed, camPos: c.position, camFwd: f, camUp: u });
    const keep = new Set();
    for (const [id, r] of this.remote) { keep.add(id); A.remoteVoice(id, r.pos, r.m || 0); }
    A.dropRemote(keep);
  }
  // ---------- per-frame ----------
  frame(now) {
    this.raf = requestAnimationFrame(t => this.frame(t));
    if (!this.active) return;
    const dt = Math.min(.05, (now - this.lastT) / 1000); this.lastT = now;
    const r = this.renderer;
    if (this.audio && (this.state !== 'fly') !== this.audioPaused) { this.audioPaused = this.state !== 'fly'; this.audio.bus.gain.setTargetAtTime(this.audioPaused ? 0 : 1, this.audio.ctx.currentTime, .05); }
    if (this.state === 'menu' || !this.map) {
      this.showDrone.rotation.y += dt * .5; animateDrone(this.showDrone, .15, dt);
      this.showDrone.position.y = Math.sin(now / 900) * .05; this.showDrone.position.x += ((this.scr === 'hangar' && innerWidth > 760 ? .42 : 0) - this.showDrone.position.x) * Math.min(1, dt * 6);
      r.setRenderTarget(null); r.toneMappingExposure = 1; r.render(this.show3d, this.showCam);
      this.octx.clearRect(0, 0, this.osd.width, this.osd.height);
      return;
    }
    const q = this.quad, inp = this.input.update(dt);
    if (this.state === 'fly') {
      q.input.t = inp.t; q.input.r = inp.r; q.input.p = inp.p; q.input.y = inp.y;
      if (this.S.mode === 'look' && this.input.source === 'touch') { q.input.t = .5 + .5 * (this.touchHold || 0); q.input.y = 0; q.input.r *= this.S.sens / 2; q.input.p *= this.S.sens / 2; }
      // look-to-fly: remember safe spots, respawn there shortly after a crash
      if (this.S.mode === 'look') {
        if (!q.crashed) { this.safeT = (this.safeT || 0) - dt; if (this.safeT <= 0) { this.safeT = .5; (this.safe || (this.safe = [])).push({ p: q.pos.clone(), yaw: q.yaw }); if (this.safe.length > 6) this.safe.shift(); } }
        else if (q.crashT > 1.1) {
          const s0 = this.safe && this.safe.length > 3 ? this.safe[0] : null; this.safe = [];
          if (s0) { const keep = this.race; this.quad.reset(s0.p, s0.yaw); this.race = keep; this.crashFx = 0; this.splashed = false; } else this.resetDrone();
        }
      }
    } else { q.input.t = this.S.mode !== 'acro' ? .5 : 0; q.input.p = q.input.r = q.input.y = 0; }
    // physics substeps
    const H = 1 / 400; this.acc = (this.acc || 0) + dt; let n = 0;
    const prev = q.pos.clone();
    while (this.acc >= H && n < 24) { q.step(H); this.acc -= H; n++; }
    if (n >= 24) this.acc = 0;
    // water
    const wy = this.map.info.water;
    const pool = (this.map.info.pools || []).find(p => q.pos.x > p.x0 && q.pos.x < p.x1 && q.pos.z > p.z0 && q.pos.z < p.z1 && q.pos.y < p.y - .05 && q.pos.y > p.y - 6);
    if (pool) { if (!this.splashed) { this.splashed = true; this.sfx('splash'); this.toast('SPLASH! Drone is in the water — RESET'); } q.crashed = true; q.vel.multiplyScalar(.9); q.vel.y = Math.max(q.vel.y, -.5); q.pos.y = Math.max(q.pos.y, pool.y - .4); }
    else if (wy != null && q.pos.y < wy - .05) { if (!this.splashed) { this.splashed = true; this.sfx('splash'); this.toast('SPLASH! Drone is in the water — RESET'); } q.crashed = true; q.vel.multiplyScalar(.9); q.vel.y = Math.max(q.vel.y, -.5); q.pos.y = Math.max(q.pos.y, wy - .4); }
    for (const e of q.events.splice(0)) { if (e === 'crash') { this.crashFx = 1; this.sfx('crash'); this.toast('CRASHED! Press RESET (R)'); } else if (e && e.hit && e.hit > 1.5) this.sfx('hit', e.hit); }
    if (q.pos.distanceTo(this.map.info.spawn.pos) > 2500) this.resetDrone();
    this.raceUpdate(prev, q.pos);
    // drone visual
    const d = this.drone; d.position.copy(q.pos); d.quaternion.copy(q.q); if (this.S.mode === 'look' && !q.crashed) d.rotateX(q.nose || 0); animateDrone(d, q.motor, dt);
    this.updateRush(dt); if (this.state === 'fly') this.teach(dt);
    // signal quality
    const pilot = this.map.info.pilot, dist = q.pos.distanceTo(pilot);
    this.sigT = (this.sigT || 0) - dt;
    if (this.sigT <= 0) { this.sigT = .15; const dir = q.pos.clone().sub(pilot).normalize(); const hit = this.world.raycast(pilot, dir, dist); this.occl = hit < dist - .5 ? 1 : 0; }
    this.occS = (this.occS ?? 0) + ((this.occl || 0) - (this.occS ?? 0)) * Math.min(1, dt * 3);
    const range = this.S.video === 1 ? 900 : 650;
    let sig = 1 - Math.pow(dist / range, 2) - this.occS * (.25 + dist / range * .9);
    sig += (Math.sin(now / 130) * .5 + Math.sin(now / 47) * .5) * .04 * (1 - sig);
    this.signal = 1; // perfect video link (no low-signal breakup)
    // remote pilots
    this.updateRemote(dt);
    this.net.tick(dt, q);
    // camera
    this.updateCamera(dt);
    // sun + shadows follow the drone
    const sun = this.sun; sun.position.copy(q.pos).addScaledVector(this.sunDir, 250); sun.target.position.copy(q.pos); sun.target.updateMatrixWorld();
    this.sky.position.copy(this.cam.position);
    // render
    this.crashFx = Math.max(0, this.crashFx - dt * 2.2);
    U.uT.value = now / 1000 % 1000;
    // a phone that can't keep up loses the extras one step at a time instead of dropping frames
    const Q = this.S.shade ? Math.max(0, this.S.quality - (this.eco || 0)) : 0;
    this.slowT = dt > .03 ? this.slowT + dt : Math.max(0, this.slowT - dt * .5); if (Q && this.slowT > 3) { this.eco++; this.slowT = 0; this.toast('Some lighting effects lowered to keep it smooth'); }
    if (Q) this.mirror.update(r, this.scene, this.cam, this.world.waters, [...this.waterHide, this.wind.mesh, ...(this.S.cam === 'fpv' ? [d] : [])], Q > 1 ? .6 : .4, Q > 1 ? 1 : 2); else U.uRefY.value = -1e4;
    const air = Q ? { sun, mist: this.mist, col: this.mistC, sunCol: this.mistS, q: Q } : null;
    if (this.S.cam === 'fpv') {
      d.visible = false;
      this.fx.render(this.scene, this.cam, { time: now / 1000, signal: this.signal, vib: Math.min(1.5, q.vib * .8), mode: this.S.video, lens: this.S.lens, stat: this.crashFx * .8, exposure: this.exposure, bloom: this.S.quality ? .5 : 0, speed: this.S.quality ? Math.max(0, this.rush - .45) * 1.6 * this.S.rush / 2 : 0, air });
      d.visible = true;
    } else {
      if (air) this.fx.render(this.scene, this.cam, { time: now / 1000, signal: 1, vib: 0, mode: 2, lens: 0, stat: 0, exposure: this.exposure, bloom: .4, air, aa: 4 });
      else { r.setRenderTarget(null); r.toneMappingExposure = this.exposure; r.render(this.scene, this.cam); }
    }
    this.drawOSD(now);
    this.updateAudio(dt);
  }
  // how fast it feels, 0 (hover) to about 1 (flat out for this drone); drives view width, wind streaks and shake
  updateRush(dt) {
    const q = this.quad, vmax = (q.topMs || 40) * .85, v = Math.min(1.15, q.vel.length() / vmax), k = this.S.rush / 2;
    this.rush = (this.rush || 0) + ((q.crashed ? 0 : v) - (this.rush || 0)) * (1 - Math.exp(-dt * 5));
    const r = this.rush; this.fovK = (r < .55 ? (r - .55) * 22 : (r - .55) * 34) * k;
    if (this.wind) this.wind.update(this.cam, q.vel, this.S.cam === 'los' ? 0 : Math.max(0, Math.min(1, (r - .4) * 1.7)) * k);
  }
  // first flight: three things to try, one at a time. Each ticks off when you do it, then never comes back.
  teach(dt) {
    const S = this.S, q = this.quad; if (S.mode !== 'look' || S.learned >= 3 || q.crashed) return;
    const L = this.lesson || (this.lesson = { yaw: q.yaw, p: q.lookP, turned: 0, t: 0 });
    let ok = false;
    if (S.learned === 0) { L.turned += Math.abs(q.yaw - L.yaw) + Math.abs(q.lookP - L.p); ok = L.turned > .6; }
    else { const th = (q.input.t - .5) * 2; if (S.learned === 1 ? th > .5 : th < -.5) L.t += dt; ok = L.t > .7; }
    L.yaw = q.yaw; L.p = q.lookP;
    if (ok) { S.learned++; this.lesson = null; this.save(); this.sfx('gate'); if (S.learned === 3) this.toast("That's all of it. Go fly!"); }
  }
  updateCamera(dt) {
    const q = this.quad, c = this.cam, mode = this.S.cam;
    if (mode === 'fpv') {
      const off = new THREE.Vector3(0, .02, -.055).multiplyScalar(this.dType ? this.dType.scale : 1).applyQuaternion(q.q);
      c.position.copy(q.pos).add(off);
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.S.mode === 'look' ? 0 : this.S.tilt * Math.PI / 180);
      c.quaternion.copy(q.q).multiply(tilt);
      // tiny high-frequency shake from motors / props
      const sh = q.vib * .0025; c.rotateX((Math.random() - .5) * sh); c.rotateY((Math.random() - .5) * sh);
      // flat out, the air buffets the camera: slow smooth rumble, not jitter
      const bf = Math.max(0, this.rush - .7) * .014 * this.S.rush, T = performance.now() / 1000;
      if (bf > 0) { c.rotateX(bf * (Math.sin(T * 31) * .5 + Math.sin(T * 47.3) * .5)); c.rotateZ(bf * (Math.sin(T * 27.1) * .6 + Math.sin(T * 40.7) * .4)); }
      c.near = .05; this.applyFov();
    } else if (mode === 'chase') {
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q.q); fwd.y = 0; if (fwd.lengthSq() < .01) fwd.set(0, 0, -1); fwd.normalize();
      const rk = Math.max(0, this.rush - .4) * this.S.rush / 2, ds = this.dType ? Math.max(.45, Math.sqrt(this.dType.scale)) : 1, want = q.pos.clone().addScaledVector(fwd, -(1.5 + .5 * rk) * ds).add(new THREE.Vector3(0, .55 * ds, 0));
      const dir = want.clone().sub(q.pos), L = dir.length(); dir.normalize();
      const hit = this.world.raycast(q.pos, dir, L); if (hit < L) want.copy(q.pos).addScaledVector(dir, Math.max(.3, hit - .2));
      // ease the offset, not the position: the camera swings round smoothly but never gets left behind at speed
      want.sub(q.pos); if (!this.chaseO) this.chaseO = want.clone();
      this.chaseO.lerp(want, 1 - Math.exp(-dt * 6)); c.position.copy(q.pos).add(this.chaseO); c.lookAt(q.pos.x, q.pos.y + .2, q.pos.z);
      if (this.S.mode === 'look') c.rotateZ((q.bank || 0) * .35); // lean the view into turns with the drone
      const cf = 75 + 26 * rk; if (Math.abs(c.fov - cf) > .05) { c.fov = cf; c.updateProjectionMatrix(); }
    } else {
      const p = this.map.info.pilot; c.position.copy(p); c.lookAt(q.pos);
      const d = p.distanceTo(q.pos), f = Math.max(12, Math.min(70, 2 * Math.atan(6 / Math.max(1, d)) * 180 / Math.PI * 3));
      c.fov += (f - c.fov) * Math.min(1, dt * 2); c.updateProjectionMatrix();
    }
  }
  raceUpdate(a, b) {
    const G = this.gates; if (!G || !G.length) return; const R = this.race, racing = this.mode === 'race' || this.net.on;
    const t = performance.now() / 1000;
    G.forEach((g, i) => { const on = racing && i === R.next; g.mesh.material.opacity = on ? .18 + Math.sin(t * 6) * .08 : racing ? .0 : .05; g.mesh.material.color.setHex(i === 0 ? 0xffee44 : 0x22ffaa); });
    if (!racing || this.quad.crashed) return;
    const g = G[R.next], pa = a.clone().sub(g), pb = b.clone().sub(g);
    pa.set(a.x - g.x, a.y, a.z - g.z); pb.set(b.x - g.x, b.y, b.z - g.z);
    const da = pa.dot(g.n), db = pb.dot(g.n);
    if (da * db < 0) {
      const k = da / (da - db), hit = pa.lerp(pb, k), u = hit.dot(g.u), y = hit.y - g.y;
      if (Math.abs(u) < g.w / 2 + .05 && y > -.05 && y < g.h + .05) {
        if (R.next === 0) {
          if (R.start != null && R.passed >= G.length - 1) {
            const lap = t - R.start; R.last = lap; R.lap++;
            if (this.lapBest == null || lap < this.lapBest) { this.lapBest = lap; if (!this.best[this.map.id] || lap < this.best[this.map.id]) { this.best[this.map.id] = lap; localStorage.setItem(SK + '_best', JSON.stringify(this.best)); this.toast('NEW BEST LAP ' + fmtT(lap)); } }
            else this.toast('LAP ' + fmtT(lap));
            this.sfx('lap', lap === this.lapBest); this.net.send({ t: 'lap', time: lap }); this.drawPlayers();
          } else this.sfx('gate');
          R.start = t; R.passed = 0;
        } else { R.passed = (R.passed || 0) + 1; this.sfx('gate'); }
        R.next = (R.next + 1) % G.length;
      }
    }
  }
  updateRemote(dt) {
    const now = performance.now(), seen = new Set();
    for (const p of this.net.players.values()) {
      if (!p.s || !p.s.p) continue; seen.add(p.id);
      let r = this.remote.get(p.id);
      if (!r) {
        r = { mesh: this.mkDrone((p.col | 0) / 100 | 0, (p.col | 0) % 100), pos: new THREE.Vector3(...p.s.p), q: new THREE.Quaternion(...p.s.q) };
        r.mesh.scale.multiplyScalar(1.4); // easier to spot
        const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); x.font = 'bold 34px Arial'; x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = '#000'; x.strokeText(p.name || 'PILOT', 128, 44); x.fillStyle = '#fff'; x.fillText(p.name || 'PILOT', 128, 44);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true })); sp.scale.set(1.6, .4, 1); sp.position.y = .35; sp.renderOrder = 10; r.mesh.add(sp);
        this.scene.add(r.mesh); this.remote.set(p.id, r);
      }
      const lag = Math.min(.25, (now - p.at) / 1000);
      const tgt = new THREE.Vector3(...p.s.p).addScaledVector(new THREE.Vector3(...(p.s.v || [0, 0, 0])), lag);
      r.pos.lerp(tgt, 1 - Math.exp(-dt * 14)); r.q.slerp(new THREE.Quaternion(...p.s.q), 1 - Math.exp(-dt * 16));
      r.m = p.s.c ? 0 : (p.s.m || 0); r.mesh.position.copy(r.pos); r.mesh.quaternion.copy(r.q); animateDrone(r.mesh, r.m, dt);
    }
    for (const [k, r] of this.remote) if (!seen.has(k)) { this.scene.remove(r.mesh); this.remote.delete(k); }
  }
  // ---------- OSD ----------
  drawOSD(now) {
    const c = this.octx, W = this.osd.width; let H = this.osd.height; const s = this.osdScale, q = this.quad;
    c.clearRect(0, 0, W, H);
    const u = Math.min(W, H * 1.4) / 46, H0 = H; // osd character cell
    c.font = `bold ${u * 1.05}px "Courier New", monospace`; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const txt = (t, x, y, al = 'left', col = '#fff') => { c.textAlign = al; c.lineWidth = u * .28; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
    const fpv = this.S.cam === 'fpv';
    const mx = W * (fpv ? .1 : .04), my = H * (fpv ? .1 : .06), cx = W / 2, cy = H0 / 2;
    const cell = (q.volt / q.cells);
    const low = cell < 3.5, crit = cell < 3.3, blink = Math.floor(now / 300) % 2;
    txt(`${q.volt.toFixed(1)}V`, mx, my, 'left', crit ? '#ff4040' : low ? '#ffd040' : '#fff');
    txt(`${Math.round(q.used)}mAh`, mx, my + u * 1.4);
    txt(`${q.amps.toFixed(1)}A`, mx, my + u * 2.8);
    const ft = q.flightTime; txt(`${Math.floor(ft / 60)}:${String(Math.floor(ft % 60)).padStart(2, '0')}`, W - mx, my, 'right');
    txt(this.S.video === 1 ? 'HD' : this.S.video === 0 ? 'ANA' : 'CLN', W - mx, my + u * 2.8, 'right');
    // name centre top
    txt(this.S.name.toUpperCase(), cx, my, 'center');
    // look-to-fly crosshair: fixed + in the centre of the view (3rd person: where the drone is heading)
    if (this.S.mode === 'look') {
      let ax = W / 2, ay = this.osd.height / 2, ok = true;
      if (!fpv) { const L = q.lookP || 0, aim = new THREE.Vector3(-Math.sin(q.yaw) * Math.cos(L), Math.sin(L), -Math.cos(q.yaw) * Math.cos(L)).multiplyScalar(60).add(q.pos).project(this.cam); ok = aim.z < 1; ax = (aim.x * .5 + .5) * W; ay = (-aim.y * .5 + .5) * this.osd.height; }
      if (ok) { const r = 16 * s, t = 4.5 * s; c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 5 * s; c.fillStyle = 'rgba(255,255,255,.95)'; c.fillRect(ax - r, ay - t / 2, 2 * r, t); c.fillRect(ax - t / 2, ay - r, t, 2 * r); c.restore(); }
      const tch = matchMedia('(pointer: coarse)').matches, les = this.S.learned;
      if (les < 3 && !q.crashed) txt((les + 1) + '/3  ' + (tch ? ['SWIPE TO LOOK - YOU FLY THERE', 'HOLD BOOST', 'HOLD SLOW'] : ['MOVE THE MOUSE - YOU FLY WHERE YOU LOOK', 'HOLD W TO BOOST', 'HOLD S TO SLOW DOWN'])[les], cx, cy + 60 * s, 'center', '#7fffd4');
      else if (!q.started && !q.crashed) txt(tch ? 'SWIPE TO GO' : 'MOVE THE MOUSE OR PRESS W TO GO', cx, cy + 60 * s, 'center');
    }
    // crosshair + horizon
    if (fpv && this.S.mode !== 'look') {
      txt('-+-', cx, cy, 'center');
      const at = q.attitude(), ppd = (H / this.cam.fov) * (180 / Math.PI) * .5;
      c.save(); c.translate(cx, cy - this.S.tilt * Math.PI / 180 * ppd * 0); c.rotate(-at.roll);
      const off = (at.pitch + this.S.tilt * Math.PI / 180) * ppd;
      c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = s * 2; c.shadowColor = '#000'; c.shadowBlur = 3;
      c.beginPath(); for (let k = -4; k <= 4; k++) { if (Math.abs(k) < 1) continue; c.moveTo(k * u * 1.2 - u * .4, off); c.lineTo(k * u * 1.2 + u * .4, off); } c.stroke();
      c.restore();
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = s * 2; c.beginPath(); for (const sx of [-1, 1]) { c.moveTo(cx + sx * u * 7, cy - u * 3); c.lineTo(cx + sx * u * 7, cy + u * 3); } c.stroke();
    }
    // bottom row (lifted above the touch sticks on phones)
    const tEl = this.root.querySelector('#fpvTouch'), touchOn = tEl.style.display === 'block';
    if (touchOn) { const sb = tEl.querySelector('.fpvPad.R').getBoundingClientRect(); H = (sb.top - 6) * s + my; }
    txt(`${Math.round(q.speedKmh())}KM/H`, mx, H - my, 'left');
    const alt = q.pos.y - (this.map.info.spawn.pos.y - .2);
    txt(`${alt.toFixed(1)}M`, mx, H - my - u * 1.4, 'left');
    txt(`THR ${Math.round(q.input.t * 100)}%`, W - mx, H - my, 'right');
    // home arrow + distance
    const hp = this.map.info.pilot, dx = hp.x - q.pos.x, dz = hp.z - q.pos.z, hd = Math.hypot(dx, dz), head = q.attitude().heading;
    const ang = Math.atan2(-dx, -dz) - head;
    c.save(); c.translate(W - mx - u * 6, H - my - u * 1.4); c.rotate(-ang); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = s * 2; c.beginPath(); c.moveTo(0, -u * .6); c.lineTo(u * .45, u * .5); c.lineTo(0, u * .25); c.lineTo(-u * .45, u * .5); c.closePath(); c.stroke(); c.fill(); c.restore();
    txt(`${Math.round(hd)}M`, W - mx, H - my - u * 1.4, 'right');
    // mode + warnings
    const mode = { acro: 'ACRO', look: 'LOOK', arcade: 'ARCADE' }[this.S.mode] || 'ARCADE';
    txt(mode, cx, H - my, 'center');
    let warn = '';
    if (q.crashed) warn = this.splashed ? 'IN WATER - RESET' : 'CRASH - RESET';
    else if (crit) warn = 'LAND NOW';
    else if (low) warn = 'LOW BATTERY';
    else if (q.washShake > .45) warn = 'PROP WASH';
    if (warn && (blink || !q.armed)) txt(warn, cx, cy + u * 4, 'center', q.crashed || crit ? '#ff5050' : '#fff');
    // race HUD
    const R = this.race, racing = this.mode === 'race' || this.net.on;
    if (racing && this.gates && this.gates.length) {
      const t = R.start != null ? performance.now() / 1000 - R.start : null;
      txt(`LAP ${R.lap + 1}  ${fmtT(t)}`, cx, my + u * 1.6, 'center', '#7fffd4');
      txt(`LAST ${fmtT(R.last)}  BEST ${fmtT(this.lapBest)}`, cx, my + u * 3, 'center');
      txt(`GATE ${R.next + 1}/${this.gates.length}`, cx, H - my - u * 1.4, 'center');
      // arrow to next gate projected
      const g = this.gates[R.next], gp = new THREE.Vector3(g.x, g.y + g.h / 2, g.z).project(this.cam);
      if (gp.z < 1 && Math.abs(gp.x) < 1 && Math.abs(gp.y) < 1) { const sx = (gp.x * .5 + .5) * W, sy = (-gp.y * .5 + .5) * H0; c.strokeStyle = '#7fffd4'; c.lineWidth = s * 3; c.strokeRect(sx - u, sy - u, u * 2, u * 2); }
      else { const a2 = Math.atan2(gp.z < 1 ? -gp.y : gp.y, gp.z < 1 ? gp.x : -gp.x); const rr = Math.min(W, H0) * .32; c.save(); c.translate(cx + Math.cos(a2) * rr, cy - Math.sin(a2) * rr); c.rotate(-a2); c.fillStyle = '#7fffd4'; c.beginPath(); c.moveTo(u, 0); c.lineTo(-u * .6, u * .7); c.lineTo(-u * .6, -u * .7); c.fill(); c.restore(); }
    }
    // stick monitor (helps beginners)
    if (this.input.source === 'keyboard') {
      const o = this.input.out, bx = cx, by = H - my - u * 3.2, rs = u * 1.1;
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = s * 1.5;
      for (const [ox, X, Y] of [[-rs * 1.4, o.y, o.t * 2 - 1], [rs * 1.4, o.r, o.p]]) { c.strokeRect(bx + ox - rs / 2, by - rs / 2, rs, rs); c.fillStyle = '#fff'; c.beginPath(); c.arc(bx + ox + X * rs / 2, by - Y * rs / 2, s * 3, 0, 7); c.fill(); }
    }
  }
}

const app = new App();
window.FPV = { open: () => app.open(), close: () => app.close(), set onExit(f) { app.onExit = f; }, app };
