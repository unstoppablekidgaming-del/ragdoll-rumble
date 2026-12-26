// ================================================================
//  ONLINE ROOMS: 20 fixed rooms on our own server (Cloudflare).
//  Everyone connects straight to the server; the first player in a
//  room hosts the match and the server passes messages along.
// ================================================================
const ROOM_SRV = (new URLSearchParams(location.search).get('rooms') || 'https://ragdoll-rumble.unstoppablekidgaming.workers.dev').replace(/\/$/, '');
const ROOM_N = 20;
const ROOM_WS = ROOM_SRV.replace(/^http/, 'ws') + '/ws';
// a link to one friend, seen from the host (behaves like a PeerJS DataConnection)
class SrvConn {
  constructor(ws, id) { this.ws = ws; this.id = id; this.peer = 'srv-' + id; this.open = false; this.h = {}; this.relay = true; this.srv = true; this.closed = false; }
  on(ev, fn) { (this.h[ev] || (this.h[ev] = [])).push(fn); return this; }
  emit(ev, a) { for (const f of this.h[ev] || []) try { f(a); } catch (e) { console.error(e); } }
  send(t) { if (!this.closed && this.ws.readyState === 1) this.ws.send(this.id + '|' + t); }
  close() { if (this.closed) return; this.send('{"t":"bye"}'); this.closed = true; this.open = false; this.emit('close'); }
  remoteClosed() { if (this.closed) return; this.closed = true; this.open = false; this.emit('close'); }
}
// the link to the host, seen from a friend
class SrvHostConn {
  constructor(ws) { this.ws = ws; this.peer = 'srv-host'; this.open = false; this.h = {}; this.relay = true; this.srv = true; this.closed = false; }
  on(ev, fn) { (this.h[ev] || (this.h[ev] = [])).push(fn); return this; }
  emit(ev, a) { for (const f of this.h[ev] || []) try { f(a); } catch (e) { console.error(e); } }
  send(t) { if (!this.closed && this.ws.readyState === 1) this.ws.send(t); }
  close() { if (this.closed) return; this.closed = true; this.open = false; try { this.ws.close(1000); } catch (e) { } this.emit('close'); }
  remoteClosed() { if (this.closed) return; this.closed = true; this.open = false; this.emit('close'); }
}
// one message to the server reaches every friend
function srvBroadcast(js) {
  const ws = NET.srvWs; if (!ws || ws.readyState !== 1 || NET.role !== 'host') return false;
  if (NET.conns.some(c => c.open && !c.srv)) return false;
  ws.send('*|' + js); return true;
}
function srvMeta() {
  const ws = NET.srvWs; if (!ws || ws.readyState !== 1 || NET.role !== 'host') return;
  const humans = 1 + SET.slots.filter(s => s.mode === 'net').length;
  ws.send('@meta|' + JSON.stringify({ n: (SET.slots[0].name || 'Host').slice(0, 12), s: NET.started ? 1 : 0, m: SET.mode || 'versus', h: humans, f: SET.slots.filter((s, i) => i > 0 && s.mode === 'off').length }));
}
setInterval(srvMeta, 2000);
function roomJoin(r, opts = {}) {
  const name = (SET.slots[0].name || SET.netName || '').trim();
  netLeave(true); NET.srvRoom = r; netSetStatus('Connecting to Room ' + r + '…');
  if (curScreen !== 'scrRooms' && curScreen !== 'scrJoin') showScreen('scrJoin');
  let ws; try { ws = new WebSocket(ROOM_WS + '?room=' + r); } catch (e) { netSetStatus('Could not reach the game server.', true); return; }
  NET.srvWs = ws; const myWs = ws; let role = null, hc = null; const conns = new Map();
  const giveUp = setTimeout(() => { if (!role && NET.srvWs === myWs) { try { ws.close(); } catch (e) { } NET.srvWs = null; netSetStatus("Can't reach the game server right now. Try again in a moment.", true); if (opts.onFail) opts.onFail(); } }, 6000);
  ws.onmessage = e => {
    if (NET.srvWs !== myWs) return; const m = String(e.data);
    if (m.startsWith('@role|')) {
      clearTimeout(giveUp); const [, rl, id] = m.split('|'); role = rl; NET.srvId = id;
      if (rl === 'host') {
        NET.role = 'host'; NET.code = 'R' + r; NET.inputs = {}; NET.quick = true; NET.public = false; NET.hostOpen = true;
        SET.slots.forEach((s, i) => { if (i === 0) s.mode = 'kb'; else s.mode = 'off'; }); if (SET.mode === 'boss') SET.mode = 'versus'; saveSet();
        showScreen('scrPlayers'); netSetStatus('You are hosting Room ' + r + '. The match starts 5 s after someone joins (or press START).'); srvMeta();
      } else {
        NET.role = 'client'; NET.code = 'R' + r; hc = new SrvHostConn(ws); NET.host = hc; netWireClient(hc, name, NET.code); hc.open = true; hc.emit('open');
        if (curScreen !== 'scrLobby') showScreen('scrJoin');
      }
      return;
    }
    if (m === '@full') { clearTimeout(giveUp); netSetStatus('Room ' + r + ' is full. Pick another room.', true); if (opts.onFail) opts.onFail(); return; }
    if (m === '@hostleft') {   // the host left: everyone comes back to the room and the first one in hosts
      NET.srvWs = null; netSetStatus('The host left. Rejoining Room ' + r + '…');
      roomRejoin(r); return;
    }
    if (m === '@pong') return;
    if (role === 'client') { if (hc) hc.emit('data', m); return; }
    if (role === 'host') {
      const bar = m.indexOf('|'); if (bar < 1) return; const id = m.slice(0, bar), body = m.slice(bar + 1);
      if (body === '__open') { const c = new SrvConn(ws, id); conns.set(id, c); netAccept(c); setTimeout(() => { c.open = true; c.emit('open'); }, 0); return; }
      const c = conns.get(id); if (!c) return;
      if (body === '__bye') { conns.delete(id); c.remoteClosed(); return; }
      c.emit('data', body);
    }
  };
  ws.onclose = ev => {
    clearTimeout(giveUp);
    if (NET.srvWs !== myWs) return; NET.srvWs = null;
    if (role === 'client' && hc) { if (ev.code === 4000) roomRejoin(r); else hc.remoteClosed(); return; }
    if (role === 'host') { for (const c of conns.values()) c.remoteClosed(); netSetStatus('Lost the connection to the game server.', true); return; }
    if (!role) { netSetStatus("Can't reach the game server right now. Try again in a moment.", true); if (opts.onFail) opts.onFail(); }
  };
}
function roomRejoin(r) {
  if (NET.rejoining) return; NET.rejoining = true; NET.srvWs = null;
  setTimeout(() => { NET.rejoining = false; if (NET.srvRoom !== r) return; if (!G.attract) startAttract(); showScreen('scrJoin'); NET.srvRoom = r; roomJoin(r); netSetStatus('The host left. Rejoining Room ' + r + '…'); }, 300 + Math.random() * 900);
}
// ---------- the room list ----------
let roomsT = null;
async function roomsFetch() { const r = await fetch(ROOM_SRV + '/rooms', { cache: 'no-store' }); if (!r.ok) throw new Error('rooms ' + r.status); return r.json(); }
function roomsShow() { showScreen('scrRooms'); roomsRefresh(); clearInterval(roomsT); roomsT = setInterval(() => { if (curScreen === 'scrRooms') roomsRefresh(); else clearInterval(roomsT); }, 2000); }
async function roomsRefresh() {
  const el = $('roomGrid'); let list;
  try { list = await roomsFetch(); $('roomsNote').textContent = 'Pick a room. Empty room? You host it, and friends can join the same room number.'; $('roomsNote').style.color = ''; }
  catch (e) { $('roomsNote').textContent = /REPLACE/.test(ROOM_SRV) ? 'The room server is not set up yet. Use a private room code below for now.' : "Can't reach the game server right now. You can still use a private room code below."; $('roomsNote').style.color = '#ff6a6a'; if (!el.children.length) list = Array.from({ length: ROOM_N }, (_, i) => ({ r: i + 1, p: 0 })); else return; }
  el.innerHTML = '';
  for (const o of list) {
    const d = document.createElement('button'), m = o.m || {}, full = o.p >= 8;
    d.className = 'room' + (o.p ? ' busy' : '') + (full ? ' full' : '');
    const st = !o.p ? 'EMPTY · YOU HOST' : full ? 'FULL' : m.s ? 'PLAYING ' + String(m.m || 'versus').toUpperCase() : 'WAITING';
    d.innerHTML = `<b>ROOM ${o.r}</b><span class="rp">${o.p}/8</span><small>${st}${o.p && m.n ? ' · ' + esc(m.n) : ''}</small>`;
    d.onclick = () => { if (full) return; Snd.ui(); roomJoin(o.r); };
    el.appendChild(d);
  }
}
// Quick Join: the busiest room with space, else an empty one; falls back to the relay rooms
async function roomsQuick() {
  netLeave(true); showScreen('scrJoin'); $('joinCode').value = ''; netSetStatus('Looking for a game…');
  let list; try { list = await roomsFetch(); } catch (e) { quickJoin(); return; }
  const open = list.filter(o => o.p > 0 && o.p < 8 && (!o.m || o.m.f !== 0)).sort((a, b) => b.p - a.p || ((a.m && a.m.s) - (b.m && b.m.s)));
  const empty = list.filter(o => o.p === 0);
  const tries = open.concat(empty.slice(0, 1));
  const next = () => { const o = tries.shift(); if (!o) { netSetStatus('All rooms are full right now. Try again soon.', true); return; } roomJoin(o.r, { onFail: next }); };
  next();
}

// ---------- players online right now (main menu) ----------
const ONLINE = { id: (() => { try { let v = sessionStorage.getItem('rr_pid'); if (!v) { v = Math.random().toString(36).slice(2, 12); sessionStorage.setItem('rr_pid', v); } return v; } catch (e) { return Math.random().toString(36).slice(2, 12); } })(), n: null, busy: false };
async function onlinePing() {
  if (ONLINE.busy || document.hidden) return; ONLINE.busy = true;
  try {
    const r = await fetch(ROOM_SRV + '/online?id=' + ONLINE.id, { cache: 'no-store' }); if (!r.ok) throw new Error('online ' + r.status);
    const j = await r.json(); ONLINE.n = j.online | 0; ONLINE.rooms = j.inRooms | 0;
  } catch (e) { ONLINE.n = null; }
  ONLINE.busy = false; onlineUI();
}
function onlineUI() {
  const el = document.getElementById('onlineNow'); if (!el) return;
  const n = ONLINE.n; el.classList.toggle('off', n === null);
  document.getElementById('onlineN').textContent = n === null ? '—' : n;
  document.getElementById('onlineRooms').textContent = n === null ? '(offline)' : ONLINE.rooms ? '· ' + ONLINE.rooms + ' IN ROOMS' : '';
}
onlinePing(); setInterval(onlinePing, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) onlinePing(); });
