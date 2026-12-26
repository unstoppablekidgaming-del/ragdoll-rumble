
// ================================================================
//  ONLINE MULTIPLAYER (host-authoritative, peer-to-peer via PeerJS)
//  The host's browser runs the whole simulation. Friends send their
//  inputs and receive world snapshots + effect events ~30x a second.
// ================================================================
const NET = { role: null, peer: null, conns: [], host: null, code: '', inputs: {}, started: false, ready: false, ev: [], depth: 0, replay: false,
  snapT: 0, seq: 0, platLast: [], mapId: null, rosterKey: '', mySlot: -1, lastIn: '', inT: 0, jN: 0, aN: 0, prevJ: 0, prevA: 0, status: '', lobby: null, hostPaused: false };
const NET_PREFIX = 'ragdollrumble-v1-';
const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
// helpers for getting two home networks talking: STUN finds each player's public address, TURN relays the
// game traffic when a direct link is impossible (some relays use the normal web ports, which strict networks allow)
const NET_ICE = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
  { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' },
];
function netPeerOpts() {
  const q = new URLSearchParams(location.search), o = { debug: 0, config: { iceServers: NET_ICE } };
  if (q.get('peerhost')) { o.host = q.get('peerhost'); o.port = +(q.get('peerport') || 9000); o.path = q.get('peerpath') || '/'; o.secure = q.get('peersecure') === '1'; }
  return o;
}
const NET_NO_SERVER_ALL = "Can't reach any online server. Your network, firewall or parental controls may be blocking online play.";
const NET_NO_SERVER = "Can't reach the online server (0.peerjs.com). Your network, firewall or parental controls may be blocking it.";
function netErrText(e) {
  const t = e && e.type;
  if (t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') return NET_NO_SERVER;
  if (t === 'browser-incompatible') return 'This browser does not support online play. Try Chrome, Edge or Firefox.';
  if (t === 'webrtc') return 'The direct connection failed. Try again, or try a different network.';
  return 'Network error: ' + (t || (e && e.message) || 'unknown');
}
function netAvailable() { return typeof Peer !== 'undefined'; }
function netSetStatus(t, bad) { NET.status = t; for (const id of ['netStatus', 'joinStatus', 'joinStatus2']) { const e = $(id); if (e) { e.textContent = t; e.style.color = bad ? '#ff6a6a' : '#9fe8ff'; } } }

// ---------- serialisation ----------
const NETSKIP = new Set(['img', 'RS', 'cache', 'prevIn', 'aiIn', 'ai', 'slot', 'layers', 'theme', 'off', 'cons', 'stats', 'swingHits', 'previewW']);
const NETSKIP_P = new Set(['pts', 'off', 'slot', 'ai', 'aiIn', 'prevIn', 'stats', 'swingHits', 'mode', 'cpu', 'name', 'color', 'cname', 'idx', 'score_', 'reform']);
let PIDX = new Map();
function netNum(v) { return Number.isFinite(v) ? Math.round(v * 100) / 100 : (v > 0 ? 1e9 : v < 0 ? -1e9 : 0); }
function ser(v, d = 0, skip = NETSKIP) {
  if (v === null || v === undefined) return v;
  const t = typeof v;
  if (t === 'number') return netNum(v);
  if (t === 'string' || t === 'boolean') return v;
  if (t !== 'object') return undefined;
  if (d > 0 && v instanceof Player) return { $p: G.players.indexOf(v) };
  if (v.id && WBYID[v.id] === v) return { $w: v.id };
  if (PIDX.has(v) && d > 0) return { $s: PIDX.get(v) };
  if (d > 0 && v.isProp && G.props) { const i = G.props.indexOf(v); if (i >= 0) return { $o: i }; }
  if (v instanceof Map || v instanceof Set || (typeof HTMLCanvasElement !== 'undefined' && v instanceof HTMLCanvasElement) || (typeof HTMLImageElement !== 'undefined' && v instanceof HTMLImageElement)) return undefined;
  if (d > 4) return undefined;
  if (Array.isArray(v)) return v.map(x => { const r = ser(x, d + 1); return r === undefined ? null : r; });
  const o = {};
  for (const k of Object.keys(v)) { if (skip.has(k)) continue; const r = ser(v[k], d + 1); if (r !== undefined) o[k] = r; }
  return o;
}
function deser(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(deser);
  if (v.$p !== undefined) return G.players[v.$p] || null;
  if (v.$w !== undefined) return WBYID[v.$w] || null;
  if (v.$s !== undefined) return G.map ? G.map.plats[v.$s] || null : null;
  if (v.$o !== undefined) return G.props[v.$o] || null;
  const o = {}; for (const k in v) o[k] = deser(v[k]); return o;
}

// ---------- effect events (host records, clients replay) ----------
function netWrap(name, fn) {
  return function (...a) {
    if (NET.localSim) return name === 'part' ? {} : undefined;   // the host sends these effects; don't play them twice
    if (NET.role === 'host' && NET.started && NET.depth === 0 && NET.conns.length) {
      if (NET.ev.length < 900 || name !== 'part') NET.ev.push([name, a.map(x => ser(x, 1))]);
    }
    NET.depth++; try { return fn.apply(this, a); } finally { NET.depth--; }
  };
}
part = netWrap('part', part); sparks = netWrap('sparks', sparks); smoke = netWrap('smoke', smoke); dust = netWrap('dust', dust); paint = netWrap('paint', paint);
debris = netWrap('debris', debris); light = netWrap('light', light); ring = netWrap('ring', ring); addShake = netWrap('addShake', addShake);
impactFrame = netWrap('impactFrame', impactFrame); parryFx = netWrap('parryFx', parryFx); popEyes = netWrap('popEyes', popEyes); popGore = netWrap('popGore', popGore); guardBreakFx = netWrap('guardBreakFx', guardBreakFx); hitStop = netWrap('hitStop', hitStop); addDecal = netWrap('addDecal', addDecal); popText = netWrap('popText', popText); fireBurst = netWrap('fireBurst', fireBurst); explodeFx = netWrap('explodeFx', explodeFx);
for (const k of Object.keys(Snd)) if (typeof Snd[k] === 'function' && !['unlock', 'toggle', 'setVol', 'ui'].includes(k)) Snd[k] = netWrap('Snd.' + k, Snd[k]);
muzzleGlow = netWrap('muzzleGlow', muzzleGlow); addWound = netWrap('addWound', addWound); finisherFx = netWrap('finisherFx', finisherFx); bleedJet = netWrap('bleedJet', bleedJet);
const NET_CALL = { bleedJet: (...a) => bleedJet(...a), popEyes: (...a) => popEyes(...a), popGore: (...a) => popGore(...a), parryFx: (...a) => parryFx(...a), guardBreakFx: (...a) => guardBreakFx(...a), hitStop: (...a) => hitStop(...a), addWound: (...a) => addWound(...a), muzzleGlow: (...a) => muzzleGlow(...a), finisherFx: (...a) => finisherFx(...a), part: (...a) => part(...a), sparks: (...a) => sparks(...a), smoke: (...a) => smoke(...a), dust: (...a) => dust(...a), paint: (...a) => paint(...a), debris: (...a) => debris(...a), light: (...a) => light(...a), ring: (...a) => ring(...a), addShake: (...a) => addShake(...a), impactFrame: (...a) => impactFrame(...a), addDecal: (...a) => addDecal(...a), popText: (...a) => popText(...a), fireBurst: (...a) => fireBurst(...a), explodeFx: (...a) => explodeFx(...a) };
function netReplay(evs) {
  for (const [n, a] of evs) {
    try {
      const args = a.map(deser);
      if (n === '__slide') { beginReform(NET.carry); NET.carry = null; continue; }
      if (n === '__end') { $('endTitle').textContent = args[0]; $('endTitle').style.color = args[1]; $('statTable').innerHTML = args[2]; showScreen('scrEnd'); continue; }
      if (n.startsWith('Snd.')) { const f = Snd[n.slice(4)]; if (f) f(...args); continue; }
      const f = NET_CALL[n]; if (f) f(...args);
    } catch (e) { }
  }
}

// ---------- snapshots ----------
const NET_GKEYS = ['cine', 'kcView', 'state', 'cd', 'round', 'mode', 't', 'roundOver', 'endT', 'slow', 'slowAmt', 'timeScale', 'killcam', 'banner', 'card', 'quip', 'bossBanner', 'titanBanner', 'winLine', 'feed', 'coreCd', 'tag', 'boss', 'bombs', 'trans', 'flash', 'flashCol', 'winner', 'bossLevel', 'tracers', 'bolts', 'paused', 'say', 'finBanner'];
const NET_MAPARR = ['saws', 'lasers', 'geysers', 'hangers', 'balls', 'crushers', 'strikes'];
function netBuildSnap(full) {
  const m = G.map, s = { t: 's', seq: ++NET.seq, map: m.def.id, roster: G.players.map(p => [p.idx, p.name, p.slot.color, p.cpu ? 1 : 0, p.score]) };
  s.g = {}; for (const k of NET_GKEYS) s.g[k] = ser(G[k], 1);
  if (G.tag) s.g.tag = { it: ser(G.tag.it, 1), t: netNum(G.tag.t), tick: G.tag.tick };
  s.p = G.players.map(p => { const d = ser(p, 0, NETSKIP_P); delete d.T; delete d.in; delete d._tmp; d.joints = []; for (const j of p.joints) d.joints.push(Math.round(j.x * 10) / 10, Math.round(j.y * 10) / 10); return d; });
  s.rags = G.rags.map(r => ({ gib: r.gib || 0, cut: r.cut, face: r.face, spine: r.spine, guts: r.guts, noHead: r.noHead, hole: r.hole, cine: r.cine, col: r.col, burnt: r.burnt, frozen: r.frozen, t: netNum(r.t), name: r.name, pl: ser(r.pl, 1), wn: r.wounds ? r.wounds.map(w => [w.a, w.b, netNum(w.t), w.type, netNum(w.sz), w.sd, netNum(w.born), netNum(w.dx || 0), netNum(w.dy || 0), netNum(w.side || 0), netNum(w.ang || 0)]) : undefined, pts: r.pts.map(q => [netNum(q.x), netNum(q.y)]) }));
  s.projs = G.projs.map(b => ser(b, 1)); s.items = G.items.map(i => ser(i, 1));
  // crates and barrels: a compact row each, and only the ones that changed
  const pr = {}; if (full || !NET.propLast || NET.propN !== G.props.length) { NET.propLast = []; NET.propN = G.props.length; }
  G.props.forEach((p, i) => { const a = [p.kind === 'barrel' ? 1 : 0, Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round((p.rot || 0) * 100) / 100, p.alive ? 1 : 0, p.fuse > 0 ? 1 : 0, p.w, p.h], js = a.join(); if (NET.propLast[i] !== js) { pr[i] = a; NET.propLast[i] = js; } });
  s.pr = pr; s.prn = G.props.length;
  const mm = { t: netNum(m.t), ht: netNum(m.ht || 0), windF: netNum(m.windF || 0), tilting: m.tilting, wind: ser(m.wind, 1), lava: ser(m.lava, 1) };
  for (const k of NET_MAPARR) mm[k] = ser(m[k], 1);
  const pl = {}; m.plats.forEach((p, i) => { const o = ser(p, 0); delete o.style; const js = JSON.stringify(o); if (full || NET.platLast[i] !== js) { pl[i] = o; NET.platLast[i] = js; } });
  mm.plats = pl; s.m = mm; s.ev = NET.ev; NET.ev = [];
  return s;
}
function netSendAll(o) { const js = JSON.stringify(o); if (srvBroadcast(js)) return; for (const c of NET.conns) if (c.open) try { c.send(js); } catch (e) { } }
function netHostTick(rdt) {
  if (NET.role === 'host') { const now = performance.now(); for (const c of NET.conns.slice()) { const I = NET.inputs[c.slot]; if (I && now - I.lastT > 6000) netDropConn(c); } }
  if (NET.role !== 'host' || !NET.started || !G.map || G.attract) return;
  NET.snapT -= rdt; if (NET.snapT > 0) return; NET.snapT = 1 / 30;
  const full = NET.seq % 60 === 0 || NET.mapId !== G.map.def.id || NET.needFull; NET.mapId = G.map.def.id; NET.needFull = false;
  if (full) NET.platLast = [];
  const s = netBuildSnap(full); s.full = full; s.g.paused = G.paused; netSendAll(s);
}
function netApplySnap(s) {
  const def = MAPS.find(m => m.id === s.map); if (!def) return;
  if (G.map && s.ev && s.ev.some(e => e[0] === '__slide')) { try { NET.carry = captureCarry(); } catch (e) { NET.carry = null; } }
  const rk = JSON.stringify(s.roster.map(r => r.slice(0, 4)));
  if (rk !== NET.rosterKey) {
    NET.rosterKey = rk; const old = G.players;
    G.players = s.roster.map(([i, n, c, cpu]) => { const ex = old.find(p => p.idx === i); if (ex && ex.slot.color === c && ex.name === n) return ex; const p = new Player(i, { mode: cpu ? 'cpu' : 'net', color: c, name: n }); p.alive = false; p.x = 0; p.y = 0; p.weapon = null; p.spawnInv = 0; return p; });
  }
  s.roster.forEach((r, i) => { if (G.players[i]) G.players[i].score = r[4]; });
  if (!G.map || G.map.def.id !== s.map) {
    if (!s.full) return;
    G.map = loadMap(def); PIDX = new Map(G.map.plats.map((p, i) => [p, i]));
    G.parts = []; G.decals = []; G.lights = []; G.pops = []; G.snapCam = true;
  }
  const m = G.map, mm = s.m;
  for (const i in mm.plats) { const tgt = m.plats[i], o = deser(mm.plats[i]); if (!tgt) continue; delete o.img; delete o.RS; Object.assign(tgt, o); }
  for (const k of NET_MAPARR) if (mm[k]) { const arr = deser(mm[k]); m[k] = arr.map((o, i) => Object.assign(m[k][i] || {}, o)); }
  m.t = mm.t; m.ht = mm.ht; m.windF = mm.windF; m.tilting = mm.tilting; if (mm.wind) m.wind = deser(mm.wind); if (mm.lava && m.lava) Object.assign(m.lava, mm.lava);
  for (const k of NET_GKEYS) if (k !== 'tag' && k !== 'paused') G[k] = deser(s.g[k]);
  NET.hostPaused = !!s.g.paused;
  G.tag = s.g.tag ? { it: deser(s.g.tag.it), t: s.g.tag.t, tick: s.g.tag.tick, immune: new Map() } : null;
  G.boss = G.boss || null; G.bombs = G.bombs || []; G.tracers = G.tracers || []; G.bolts = G.bolts || [];
  s.p.forEach((d, i) => {
    const p = G.players[i]; if (!p) return; const o = deser(d), wasAlive = p.alive;
    const fj = o.joints; o.joints = []; for (let k = 0; k < fj.length; k += 2) o.joints.push({ x: fj[k], y: fj[k + 1] });
    if ((p.idx === NET.mySlot && G.mode !== 'boss' || p.netLocal) && !o.titan) { netApplyMine(p, o, wasAlive); return; }
    if (o.titan) p.netLocal = false;   // the Titan is run by the host only
    const prevJ = p.joints.map(j => ({ x: j.x, y: j.y }));
    Object.assign(p, o);
    // smooth limbs between snapshots
    p.netJ = p.joints.map(j => ({ x: j.x, y: j.y })); p.T = p.netJ;
    if (wasAlive && p.alive && Math.hypot(prevJ[1].x - p.netJ[1].x, prevJ[1].y - p.netJ[1].y) < 160) p.joints = prevJ;
  });
  G.rags = s.rags.map(r => { const o = Object.create(Ragdoll.prototype); Object.assign(o, r); if (r.wn) { const prev = (G.rags.find(q => q.cine === r.cine && q.pl === deser(r.pl) && q.wounds && q.wounds.length === r.wn.length) || {}).wounds; o.wounds = prev || r.wn.map(a => ({ a: a[0], b: a[1], t: a[2], type: a[3], sz: a[4], sd: a[5], born: a[6], dx: a[7], dy: a[8], side: a[9], ang: a[10], spurt: 0, drip: .8 })); delete o.wn; } o.pl = deser(r.pl); if (r.gib) o.segs = GIB_SEGS; o.pts = r.pts.map(([x, y]) => ({ x, y, px: x, py: y })); return o; });
  G.projs = s.projs.map(deser); G.items = s.items.map(deser);
  if (s.prn !== undefined) { if (G.props.length !== s.prn) G.props = Array.from({ length: s.prn }, () => makeProp('box', 0, 0)); for (const i in s.pr) { const a = s.pr[i], p = G.props[i]; if (!p) continue; Object.assign(p, { kind: a[0] ? 'barrel' : 'box', x: a[1], y: a[2], rot: a[3], alive: !!a[4], fuse: a[5] ? .1 : 0, w: a[6], h: a[7] }); } }
  G.tgts = []; NET.ready = true;
  if (s.ev && s.ev.length) netReplay(s.ev);
}
// ---------- the online friend's own fighter moves on their own screen right away ----------
const NET_LOCAL_KEEP = ['x', 'y', 'vx', 'vy', 'grounded', 'ground', 'wasGrounded', 'coyote', 'jumpBuf', 'atkBuf', 'thrBuf', 'wallT', 'wallDir', 'cling', 'ledge', 'ledgeCd', 'dropT', 'airMoves', 'flipT', 'flipDir',
  'face', 'aim', 'joints', 'phase', 'landSquash', 'limp', 'muscle', 'off', 'lastBY', 'in', 'prevIn', 'downPressed', 'bounced', 'kbSeen', 'netLocal', 'pts', 'T', 'pbUsed', 'wepJump', 'recT', 'mantle', 'wobble', '_lgx', '_lgy', '_ledgeEase'];
function netLocalMe() { return NET.role === 'client' ? G.players.find(p => p.idx === NET.mySlot) || null : null; }
function netApplyMine(p, o, wasAlive) {
  // the host's copy trails ours by the round trip, so only a long, large disagreement counts as being out of step
  const far = Math.hypot((o.x || 0) - p.x, (o.y || 0) - p.y) > 500 + Math.hypot(p.vx || 0, p.vy || 0) * .6;
  p.farN = far ? (p.farN || 0) + 1 : 0;
  const snap = !p.netLocal || !wasAlive || !o.alive || (o.kb | 0) !== (p.kbSeen | 0) || p.farN > 20;
  if (snap) p.farN = 0;
  if (!snap) { for (const k of NET_LOCAL_KEEP) delete o[k]; Object.assign(p, o); return; }
  // dying is the host's call, but where we were is ours: keep our own spot unless it's far off (avoids a backwards hop on death)
  if (p.netLocal && wasAlive && !o.alive && (o.kb | 0) === (p.kbSeen | 0) && Math.hypot((o.x || 0) - p.x, (o.y || 0) - p.y) < 90) { o.x = p.x; o.y = p.y; }
  Object.assign(p, o); p.kbSeen = o.kb | 0; p.netJ = null; p.netLocal = true; p.mode = 'kb';
  if (p.pts) for (let i = 0; i < 11 && i < p.joints.length; i++) { const q = p.pts[i], j = p.joints[i]; q.x = q.px = j.x; q.y = q.py = j.y; }
  if (p.off) for (const q of p.off) { q.vx = 0; q.vy = 0; }
}
function netLocalSim(rdt) {
  const me = netLocalMe(); if (!me || !me.alive || !me.netLocal || me.titan || NET.hostPaused || !G.map) { NET.lacc = 0; return; }
  if (!me.prevIn) me.prevIn = readInput('');
  NET.lacc = Math.min(.2, (NET.lacc || 0) + rdt * (G.timeScale || 1));
  NET.localSim = true;
  try { while (NET.lacc >= STEP) { NET.lacc -= STEP; me.poll(); me.update(STEP); } } finally { NET.localSim = false; }
}
// host: put the friend's fighter where their own screen says it is, unless the host has since knocked it around
function netRemoteMove(p) {
  const I = NET.inputs[p.idx]; if (!I || !I.pos || !I.posNew) return; I.posNew = false;
  const q = I.pos; if ((q[5] | 0) !== (p.kb | 0) || p.titan) return;
  // the report is half a round trip old: carry it forward by that much, then ease toward it instead of yanking the fighter back
  const lat = clamp(((q[6] | 0) || 80) / 2000, 0, .2), tx = q[0] + q[2] * lat, ty = q[1] + (p.grounded && q[3] >= 0 ? 0 : q[3] * lat);
  const d = Math.hypot(tx - p.x, ty - p.y);
  if (d > 140) { p.x = tx; p.y = ty; } else if (d > 1.5) { const k = d > 40 ? .6 : .35; p.x += (tx - p.x) * k; p.y += (ty - p.y) * k; }
  p.vx = q[2]; p.vy = q[3]; if (q[4] === 1 || q[4] === -1) p.face = q[4];
}
function netClientFrame(rdt) {
  NET.pingT = (NET.pingT || 0) - rdt; if (NET.pingT <= 0 && NET.host && NET.host.open) { NET.pingT = 1; try { NET.host.send(JSON.stringify({ t: 'pg', ts: performance.now() })); } catch (e) { } }
  // inputs
  const s = readInput('kb');
  if (s.jump && !NET.prevJ) NET.jN++; if (s.attack && !NET.prevA) NET.aN++; NET.prevJ = s.jump; NET.prevA = s.attack; if (s.throw && !NET.prevT) NET.tN = (NET.tN || 0) + 1; NET.prevT = s.throw; if (s.kick && !NET.prevK) NET.kN = (NET.kN || 0) + 1; NET.prevK = s.kick; if (s.upper && !NET.prevU) NET.uN = (NET.uN || 0) + 1; NET.prevU = s.upper;
  const me = netLocalMe();
  const msg = { t: 'in', s: { left: s.left, right: s.right, up: s.up, jump: s.jump, down: s.down, attack: s.attack, block: s.block, kick: s.kick, upper: s.upper, aim: s.aim, ax: netNum(s.ax), ay: netNum(s.ay) }, j: NET.jN, a: NET.aN, h: NET.tN || 0, k: NET.kN || 0, u: NET.uN || 0,
    m: me && me.alive && me.netLocal ? [Math.round(me.x * 10) / 10, Math.round(me.y * 10) / 10, Math.round(me.vx), Math.round(me.vy), me.face, me.kbSeen | 0, NET.ping | 0] : null };
  const js = JSON.stringify(msg); NET.inT -= rdt; NET.inGap = (NET.inGap || 0) - rdt;
  if (((js !== NET.lastIn && NET.inGap <= 0) || NET.inT <= 0) && NET.host && NET.host.open) { NET.lastIn = js; NET.inT = .1; NET.inGap = 1 / 30; try { NET.host.send(js); } catch (e) { } }
  // effect timers the host's own loop would count down (left alone they freeze lights, trails and impact frames)
  if (G.hitstop > 0) G.hitstop = Math.max(0, G.hitstop - rdt);
  if (G.impact > 0) G.impact = Math.max(0, G.impact - rdt); G.impactCd = Math.max(0, (G.impactCd || 0) - rdt);
  if (!NET.ready) return;
  netLocalSim(rdt);
  const ts = rdt * (G.timeScale || 1);
  if (!NET.hostPaused) {
    G.t += ts;
    for (const b of G.projs) if (b && !b.stuck && !b.active) { b.x += (b.vx || 0) * ts; b.y += (b.vy || 0) * ts; if (b.t !== undefined) b.t += ts; }
    updateParts(ts);
  }
  const k = 1 - Math.exp(-28 * rdt);
  for (const p of G.players) if (p.netJ && p.alive && !p.netLocal) for (let i = 0; i < p.joints.length; i++) { p.joints[i].x = lerp(p.joints[i].x, p.netJ[i].x, k); p.joints[i].y = lerp(p.joints[i].y, p.netJ[i].y, k); }
  if (G.impact > 0) { G.impact -= rdt; if (G.impact <= 0) G.impact = 0; }
}

// ---------- host side ----------
function netRandCode() { let c = ''; for (let i = 0; i < 5; i++) c += CODE_CH[Math.floor(Math.random() * CODE_CH.length)]; return c; }
function netHostReady() {
  if (NET.role !== 'host' || NET.hostOpen) return; NET.hostOpen = true;
  netSetStatus(NET.quick ? 'Public room open. Waiting for someone to Quick Join… the match starts 5 s after they arrive.' : 'Room open. Share the code or link with friends.'); if (curScreen === 'scrPlayers') buildSlots();
  if (NET.public) setTimeout(relayAnnounce, 300);
}
function netHost(quick) {
  netLeave(true); NET.role = 'host'; NET.quick = !!quick; NET.public = !!quick; NET.code = netRandCode(); NET.inputs = {};
  SET.slots.forEach((s, i) => { if (i === 0) s.mode = 'kb'; else if (quick || s.mode === 'net' || (s.mode !== 'off' && s.mode !== 'cpu')) s.mode = 'off'; });
  if (quick && SET.mode === 'boss') SET.mode = 'versus';
  saveSet(); netSetStatus('Creating room…');
  const code = NET.code;
  relayHost(code);   // relay servers: friends on any network can reach the room
  const stuck = setTimeout(() => { if (NET.role === 'host' && NET.code === code && !NET.hostOpen) netSetStatus(NET_NO_SERVER_ALL, true); }, 10000);
  if (netAvailable()) {   // plus direct peer-to-peer
    const peer = NET.peer = new Peer(NET_PREFIX + code, netPeerOpts());
    peer.on('open', () => netHostReady());
    peer.on('connection', c => netAccept(c));
    peer.on('error', e => { if (e.type === 'unavailable-id') { NET.code = netRandCode(); netHost(); return; } });   // failures are reported once, by the 10 s check above
    peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
  }
  showScreen('scrPlayers');
}
function netAccept(c) {
  c.on('open', () => {
    if (NET.role !== 'host') { c.close(); return; }
    const old = NET.conns.find(o => o.peer === c.peer);   // the same friend reconnecting: keep their slot
    if (old) { old.replaced = true; try { old.close(); } catch (e) { } c.slot = old.slot; NET.conns[NET.conns.indexOf(old)] = c; if (NET.inputs[c.slot]) NET.inputs[c.slot].lastT = performance.now(); if (NET.started) { NET.needFull = true; c.send(JSON.stringify({ t: 'start', slot: c.slot })); } netLobbyBroadcast(); return; }
    const si = SET.slots.findIndex((s, i) => i > 0 && s.mode === 'off');
    if (si < 0) { c.send(JSON.stringify({ t: 'full' })); setTimeout(() => c.close(), 300); return; }
    c.slot = si; NET.conns.push(c);
    const used = SET.slots.filter((s, i) => i !== si && s.mode !== 'off').map(s => s.color);
    const s = SET.slots[si]; s.mode = 'net'; s.netId = c.peer; s.name = 'Friend ' + si; if (used.includes(s.color)) s.color = COLORS.findIndex((x, i) => !used.includes(i));
    NET.inputs[si] = { s: readInput(''), j: 0, a: 0, pj: 0, pa: 0, lastT: performance.now() };
    if (NET.started && G.map && !G.attract) {
      const p = new Player(si, s); p.alive = false; p.waiting = true; p.deathT = -9; G.players.push(p); NET.needFull = true;
      G.bossBanner = { text: 'A FRIEND JOINED — IN NEXT ROUND', t: 0 };
      c.send(JSON.stringify({ t: 'start', slot: si }));
    }
    netLobbyBroadcast(); if (curScreen === 'scrPlayers') buildSlots(); Snd.ui();
  });
  c.on('data', raw => {
    let m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return; }
    const I = NET.inputs[c.slot]; if (!I) return; I.lastT = performance.now();
    if (m.t === 'bye') { netDropConn(c); try { c.close(); } catch (e) { } return; }
    if (m.t === 'pg') { try { c.send(JSON.stringify({ t: 'po', ts: m.ts })); } catch (e) { } return; }
    if (m.t === 'chat') { chatPost(c.slot, m.m, c); return; }
    if (m.t === 'in') { if (m.m) { I.pos = m.m; I.posNew = true; } I.s = m.s; if (m.j > I.j) I.pj = 1; if (m.a > I.a) I.pa = 1; I.j = m.j; I.a = m.a; if ((m.h || 0) > (I.h || 0)) I.pt = 1; I.h = m.h || 0; if ((m.k || 0) > (I.k || 0)) I.pk = 1; I.k = m.k || 0; if ((m.u || 0) > (I.u || 0)) I.pu = 1; I.u = m.u || 0; }
    else if (m.t === 'hello') {
      const s = SET.slots[c.slot]; s.name = String(m.name || '').replace(/[^\w \-.!?]/g, '').slice(0, 12) || s.name; s.cos = cosOk(m.cos);
      const p = G.players.find(p => p.idx === c.slot && p.mode === 'net'); if (p) { p.name = s.name; p.cos = s.cos.slice(); }
      if (NET.public) relayAnnounce();
      if (NET.quick && !NET.started && !NET.autoT) NET.autoT = setTimeout(() => { NET.autoT = null; if (NET.role === 'host' && !NET.started && curScreen === 'scrPlayers' && NET.conns.length) { netSetStatus('Starting…'); $('startBtn').click(); } }, 5000);
      netLobbyBroadcast(); if (curScreen === 'scrPlayers') buildSlots();
    }
  });
  c.on('close', () => netDropConn(c));
  c.on('error', () => netDropConn(c));
}
function netDropConn(c) {
  if (c.replaced) return;
  if (!NET.conns.includes(c)) return; NET.conns = NET.conns.filter(x => x !== c);
  const s = SET.slots[c.slot]; delete NET.inputs[c.slot];
  const p = G.players.find(p => p.idx === c.slot && p.mode === 'net');
  if (p) { p.mode = 'cpu'; p.cpu = true; G.bossBanner = { text: p.name.toUpperCase() + ' LEFT — A BOT TAKES OVER', t: 0 }; }
  if (s && s.mode === 'net') { s.mode = 'off'; s.netId = null; }
  netLobbyBroadcast(); if (curScreen === 'scrPlayers') buildSlots(); if (NET.public) relayAnnounce();
}
function netLobbyBroadcast() {
  if (NET.role !== 'host') return;
  const L = { t: 'lobby', code: NET.code, mode: SET.mode || 'versus', slots: SET.slots.map((s, i) => ({ m: s.mode === 'kb' ? 'host' : s.mode, n: s.name || (s.mode === 'cpu' ? 'CPU ' + (i + 1) : s.mode === 'kb' ? 'Host' : ''), c: s.color })) };
  for (const c of NET.conns) if (c.open) { L.you = c.slot; try { c.send(JSON.stringify(L)); } catch (e) { } }
}
function netInputFor(p) {
  const I = NET.inputs[p.idx]; if (!I) return readInput('');
  if (I.pj) { p.jumpBuf = .13; I.pj = 0; } if (I.pa) { p.atkBuf = .14; I.pa = 0; } if (I.pt) { p.thrBuf = .35; I.pt = 0; } if (I.pk) { p.kickBuf = .14; I.pk = 0; } if (I.pu) { p.upBuf = .14; I.pu = 0; }
  return Object.assign(readInput(''), I.s);
}
function netShareLink() { return location.origin + location.pathname + (NET.srvRoom ? '#room=' + NET.srvRoom : '#join=' + NET.code); }

// ---------- client side ----------
function netJoin(code, name) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) { netSetStatus('Type the 5-letter room code.', true); return; }
  netLeave(true); NET.role = 'client'; NET.code = code; netSetStatus('Connecting to room ' + code + '…');
  // 1) relay servers (work almost anywhere)  2) direct peer-to-peer as a fallback
  relayJoin(code, name, reached => {
    if (NET.role !== 'client' || NET.code !== code) return;
    if (NET.quickNext) { const n = NET.quickNext; NET.quickNext = null; n(); return; }
    if (!netAvailable()) { netSetStatus(reached ? 'No room with code ' + code + '. Check the code with the host.' : NET_NO_SERVER_ALL, true); return; }
    netSetStatus('Trying a direct connection to room ' + code + '…');
    netJoinP2P(code, name, reached);
  });
}
function netWireClient(c, name, code) {
  c.on('open', () => {
    c.everOpen = true; NET.quickNext = null; c.send(JSON.stringify({ t: 'hello', name, cos: SET.slots[0].cos || [0, 0, 0] })); netSetStatus('Connected! Waiting for the host to start…');
    const ka = setInterval(() => { if (NET.host !== c || !c.open) { clearInterval(ka); return; } try { c.send('{"t":"ka"}'); } catch (e) { } }, 2000);
  });
  c.on('data', raw => { let m; try { m = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return; } netClientMsg(m); });
  c.on('close', () => { if (NET.role === 'client' && NET.host === c && c.everOpen) netKicked('The host closed the room.'); });
  c.on('error', () => { });
}
function netJoinP2P(code, name, relayReached) {
  const peer = NET.peer = new Peer(undefined, netPeerOpts());
  const stuck = setTimeout(() => { if (NET.peer === peer && !peer.open) netSetStatus(relayReached ? 'No room with code ' + code + '. Check the code with the host.' : NET_NO_SERVER_ALL, true); }, 10000);
  let tries = 0;
  const attempt = () => {
    if (NET.peer !== peer || NET.role !== 'client') return;
    tries++; if (tries > 1) netSetStatus('Still trying to reach room ' + code + ' (attempt ' + tries + ' of 3)…');
    const c = NET.host = peer.connect(NET_PREFIX + code, { reliable: true });
    let ice = '';
    const watchIce = () => { const pc = c.peerConnection; if (!pc) return setTimeout(watchIce, 200); pc.addEventListener('iceconnectionstatechange', () => { ice = pc.iceConnectionState; }); };
    watchIce();
    const to = setTimeout(() => {
      if (c.open || NET.host !== c) return;
      try { c.close(); } catch (e) { }
      if (tries < 3) { attempt(); return; }
      netSetStatus(ice === 'failed' || ice === 'disconnected' ? 'Found room ' + code + ' but your two networks could not link up. Try a different Wi-Fi or a phone hotspot on one side.' : 'Could not reach room ' + code + '. Check the code, and make sure the host still has the room open.', true);
    }, 9000);
    c.on('open', () => clearTimeout(to));
    netWireClient(c, name, code);
  };
  peer.on('open', () => { clearTimeout(stuck); attempt(); });
  peer.on('disconnected', () => { try { if (NET.peer === peer) peer.reconnect(); } catch (e) { } });
  peer.on('error', e => netSetStatus(e.type === 'peer-unavailable' ? 'No room with code ' + code + '. Check the code with the host.' : relayReached ? 'No room with code ' + code + '. Check the code with the host.' : netErrText(e), true));
}
function netClientMsg(m) {
  if (m.t === 'lobby') { NET.lobby = m; NET.mySlot = m.you; if (!NET.started) { renderClientLobby(); if (curScreen !== 'scrLobby') showScreen('scrLobby'); } }
  else if (m.t === 'bye') { if (!NET.srvRoom) netKicked('The host left the room.'); }   // in a server room everyone rejoins instead
  else if (m.t === 'chat') { chatAdd(m); }
  else if (m.t === 'po') { const r = performance.now() - m.ts; NET.ping = NET.ping ? Math.round(lerp(NET.ping, r, .4)) : Math.round(r); }
  else if (m.t === 'full') { netKicked('That room is full (8 fighters max).'); }
  else if (m.t === 'start') { NET.mySlot = m.slot ?? NET.mySlot; netClientStart(); }
  else if (m.t === 's') { if (!NET.started) netClientStart(); netApplySnap(m); }
  else if (m.t === 'menu') { NET.started = false; NET.ready = false; startAttract(); G.paused = false; renderClientLobby(); showScreen('scrLobby'); }
}
function netClientStart() {
  NET.started = true; NET.ready = false; NET.rosterKey = ''; G.attract = false; G.paused = false; G.players = []; G.map = null;
  G.projs = []; G.parts = []; G.items = []; G.props = []; G.rags = []; G.decals = []; G.lights = []; G.pops = []; G.tracers = []; G.bolts = []; G.bombs = [];
  showScreen(null);
}
function renderClientLobby() {
  const L = NET.lobby, el = $('lobbyList'); if (!el || !L) return;
  $('lobbyCode').textContent = String(L.code).replace(/^R(\d+)$/, '$1'); $('lobbyMode').textContent = { versus: 'VERSUS', cage: 'CAGE FIGHT', tag: 'TAG', boss: 'BOSS FIGHT (CO-OP)' }[L.mode] || 'VERSUS';
  el.innerHTML = L.slots.map((s, i) => s.m === 'off' ? '' : `<div class="lob" style="--c:${COLORS[s.c].c}"><b></b>${esc(s.n || 'Friend')}${i === L.you ? ' <i>(YOU)</i>' : ''}<span>${s.m === 'host' ? 'HOST' : s.m === 'cpu' ? 'BOT' : 'ONLINE'}</span></div>`).join('');
}
function netKicked(msg) { netLeave(); startAttract(); showScreen('scrJoin'); netSetStatus(msg, true); }
function netLeave(quiet) {
  if (NET.role === 'host' && NET.listed) relayAnnounce(true);
  if (NET.autoT) { clearTimeout(NET.autoT); NET.autoT = null; } NET.quick = false; NET.public = false; NET.quickNext = null;
  { const w = NET.srvWs; NET.srvWs = null; NET.srvRoom = null; if (w) setTimeout(() => { try { w.close(1000); } catch (e) { } }, 200); }
  if (NET.role === 'host') { netSendAll({ t: 'bye' }); SET.slots.forEach(s => { if (s.mode === 'net') { s.mode = 'off'; s.netId = null; } }); saveSet(); }
  for (const c of NET.conns) try { c.close(); } catch (e) { }
  try { if (NET.host) { if (NET.host.open) NET.host.send(JSON.stringify({ t: 'bye' })); const h = NET.host; setTimeout(() => { try { h.close(); } catch (e) { } }, 150); } } catch (e) { }
  { const pr = NET.peer; if (pr) setTimeout(() => { try { pr.destroy(); } catch (e) { } }, 250); }
  { const rs = NET.relays || []; NET.relays = []; setTimeout(() => { for (const m of rs) m.close(); }, 250); }
  NET.hostOpen = false; NET.relayUp = 0; NET.relayConns = new Map();
  Object.assign(NET, { role: null, peer: null, conns: [], host: null, started: false, ready: false, ev: [], inputs: {}, lobby: null, rosterKey: '', mapId: null, platLast: [] });
}
// hooks into game flow (host)
function netOnMatchStart() {
  PIDX = new Map(G.map.plats.map((p, i) => [p, i]));
  if (NET.role !== 'host') return;
  NET.started = true; NET.needFull = true; NET.ev = []; if (NET.public) relayAnnounce();
  for (const c of NET.conns) if (c.open) try { c.send(JSON.stringify({ t: 'start', slot: c.slot })); } catch (e) { }
}
function netEvent(name, args) { if (NET.role === 'host' && NET.started) NET.ev.push([name, args.map(a => ser(a, 1))]); }
// ================================================================
//  CHAT: clients send to the host, the host stamps the sender and relays to everyone.
// ================================================================
const CHAT_BAD = /\b(fuck\w*|shit\w*|bitch\w*|cunt\w*|nigg\w*|fag\w*|retard\w*|whore\w*|slut\w*|dick\w*|pussy\w*|asshole\w*)\b/gi;
function chatClean(t) { return String(t || '').replace(/[\u0000-\u001f]/g, '').slice(0, 80).trim().replace(CHAT_BAD, w => w[0] + '*'.repeat(w.length - 1)); }
const CHAT = { last: {} };
function chatPost(slot, text, conn) {   // host only
  const m = chatClean(text); if (!m) return; const now = performance.now(); if (now - (CHAT.last[slot] || 0) < 700) return; CHAT.last[slot] = now;
  const s = SET.slots[slot] || {}, p = G.players.find(q => q.idx === slot), msg = { t: 'chat', n: (p && p.name) || s.name || ('P' + (slot + 1)), c: (p && p.color) || (COLORS[s.color] || COLORS[0]).c, m };
  netSendAll(msg); chatAdd(msg);
}
function chatSend(text) {
  const m = chatClean(text); if (!m) return;
  if (NET.role === 'host') chatPost(SET.slots.findIndex(s => s.mode === 'kb'), m);
  else if (NET.role === 'client' && NET.host && NET.host.open) { try { NET.host.send(JSON.stringify({ t: 'chat', m })); } catch (e) { } }
}
function chatAdd(msg) {
  const log = $('chatLog'); if (!log) return; chatShow();
  const d = document.createElement('div'); d.innerHTML = '<b style="color:' + esc(msg.c || '#fff') + '">' + esc(msg.n || '?') + '</b>' + esc(chatClean(msg.m));
  log.appendChild(d); while (log.children.length > 7) log.firstChild.remove();
  setTimeout(() => d.classList.add('old'), 9000); Snd.ui && Snd.ui();
}
function chatShow() { const b = $('chatBox'); if (b) b.style.display = NET.role ? '' : 'none'; }
function chatOpen() { chatShow(); const b = $('chatBox'), i = $('chatIn'); if (!NET.role || !b) return; b.classList.add('open'); i.value = ''; i.focus(); setTimeout(() => i.focus(), 0); keys.clear(); }
function chatClose() { const b = $('chatBox'); b.classList.remove('open'); $('chatIn').blur(); }
$('chatIn').addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Enter' || e.code === 'NumpadEnter') { chatSend($('chatIn').value); chatClose(); e.preventDefault(); } else if (e.code === 'Escape') { chatClose(); e.preventDefault(); } });
$('chatIn').addEventListener('blur', () => $('chatBox').classList.remove('open'));
setInterval(chatShow, 1000);
