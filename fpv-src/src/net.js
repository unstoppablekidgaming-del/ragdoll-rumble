// PeerJS star network: host relays everyone's state at 20 Hz. Public lobbies use fixed host ids; private rooms use a code.
const PREFIX = 'rrfpv2-';
function peerOpts() {
  if (typeof window.netPeerOpts === 'function') { try { return window.netPeerOpts(); } catch (e) { } }
  return { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'turn:eu-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' }, { urls: 'turn:us-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' }] } };
}
export class Net {
  constructor(game) { this.g = game; this.peer = null; this.conns = new Map(); this.host = false; this.players = new Map(); this.myId = null; this.room = null; this.status = 'offline'; this.sendT = 0; }
  get on() { return !!this.peer && this.status === 'online'; }
  log(s) { this.status = s; this.g.netStatus && this.g.netStatus(s); }
  leave() { try { this.peer && this.peer.destroy(); } catch (e) { } this.peer = null; this.conns.clear(); this.players.clear(); this.host = false; this.room = null; this.status = 'offline'; this.g.netStatus && this.g.netStatus('offline'); }
  // join room; if nobody hosts it, become the host
  join(room, mapId, wantHost = false) {
    if (typeof window.Peer !== 'function') { this.log('PeerJS missing'); return; }
    this.leave(); this.room = room; this.mapId = mapId; this.log('connecting…');
    const asClient = () => {
      const p = this.peer = new window.Peer(undefined, peerOpts());
      p.on('open', id => {
        this.myId = id;
        const c = p.connect(PREFIX + room, { reliable: false, serialization: 'json' });
        let ok = false;
        c.on('open', () => { ok = true; this.host = false; this.hostConn = c; this.conns.set('host', c); c.send({ t: 'hello', name: this.g.name(), col: this.g.color() }); this.log('online'); });
        c.on('data', d => this.onData(c, d));
        c.on('close', () => { if (this.peer === p) { this.log('host left'); this.g.toast && this.g.toast('Host left the room'); this.leave(); } });
        setTimeout(() => { if (!ok && this.peer === p) { p.destroy(); asHost(); } }, 6000);
      });
      p.on('error', e => { if (this.peer !== p) return; if (e.type === 'peer-unavailable') { p.destroy(); asHost(); } else this.log('net error: ' + e.type); });
    };
    const asHost = () => {
      const p = this.peer = new window.Peer(PREFIX + room, peerOpts());
      p.on('open', id => { this.myId = id; this.host = true; this.log('online'); this.g.toast && this.g.toast('Hosting room ' + room.replace(/^pub-/, 'PUBLIC ')); });
      p.on('connection', c => {
        c.on('open', () => { this.conns.set(c.peer, c); });
        c.on('data', d => this.onData(c, d));
        c.on('close', () => { this.conns.delete(c.peer); const pl = this.players.get(c.peer); this.players.delete(c.peer); if (pl) this.broadcast({ t: 'bye', id: c.peer, name: pl.name }); this.g.onPlayers && this.g.onPlayers(); });
      });
      p.on('error', e => { if (this.peer !== p) return; if (e.type === 'unavailable-id') { p.destroy(); setTimeout(asClient, 400 + Math.random() * 600); } else this.log('net error: ' + e.type); });
    };
    if (wantHost) asHost(); else asClient();
  }
  broadcast(m, except) { for (const [k, c] of this.conns) if (c.open && k !== except) try { c.send(m); } catch (e) { } }
  onData(c, d) {
    if (!d || typeof d !== 'object') return;
    if (this.host) {
      if (d.t === 'hello') { this.players.set(c.peer, { id: c.peer, name: String(d.name || 'PILOT').slice(0, 14), col: d.col | 0, s: null, best: null }); c.send({ t: 'welcome', map: this.mapId, id: c.peer }); this.broadcast({ t: 'join', name: String(d.name || 'PILOT').slice(0, 14) }, c.peer); this.g.toast && this.g.toast((d.name || 'PILOT') + ' joined'); this.g.onPlayers && this.g.onPlayers(); }
      else if (d.t === 's') { const pl = this.players.get(c.peer); if (pl) { pl.s = d; pl.at = performance.now(); } }
      else if (d.t === 'lap' || d.t === 'chat') { const pl = this.players.get(c.peer); if (!pl) return; if (d.t === 'lap') pl.best = pl.best == null ? d.time : Math.min(pl.best, d.time); const m = { ...d, id: c.peer, name: pl.name }; this.broadcast(m, c.peer); this.g.onMsg && this.g.onMsg(m); }
    } else {
      if (d.t === 'welcome') { this.myId = d.id; if (d.map && d.map !== this.g.mapId()) this.g.loadMap(d.map, true); }
      else if (d.t === 'map') { this.g.loadMap(d.map, true); }
      else if (d.t === 'w') { // world state from host
        const seen = new Set();
        for (const s of d.all) { if (s.id === this.myId) continue; seen.add(s.id); let pl = this.players.get(s.id); if (!pl) this.players.set(s.id, pl = { id: s.id }); pl.name = s.name; pl.col = s.col; pl.best = s.best; pl.s = s; pl.at = performance.now(); }
        for (const k of [...this.players.keys()]) if (!seen.has(k)) this.players.delete(k);
        this.g.onPlayers && this.g.onPlayers();
      } else this.g.onMsg && this.g.onMsg(d);
    }
  }
  tick(dt, me) {
    if (!this.on) return;
    this.sendT -= dt; if (this.sendT > 0) return; this.sendT = .05;
    const r = v => Math.round(v * 1000) / 1000;
    const s = { t: 's', p: [r(me.pos.x), r(me.pos.y), r(me.pos.z)], q: [r(me.q.x), r(me.q.y), r(me.q.z), r(me.q.w)], v: [r(me.vel.x), r(me.vel.y), r(me.vel.z)], m: r(me.motor), c: me.crashed ? 1 : 0 };
    if (this.host) {
      const all = [{ id: this.myId, name: this.g.name(), col: this.g.color(), best: this.g.best(), ...s }];
      const now = performance.now();
      for (const pl of this.players.values()) if (pl.s && now - pl.at < 5000) all.push({ id: pl.id, name: pl.name, col: pl.col, best: pl.best, p: pl.s.p, q: pl.s.q, v: pl.s.v, m: pl.s.m, c: pl.s.c });
      this.broadcast({ t: 'w', all });
    } else if (this.hostConn && this.hostConn.open) this.hostConn.send(s);
  }
  send(m) { if (!this.on) return; if (this.host) { this.broadcast({ ...m, id: this.myId, name: this.g.name() }); } else if (this.hostConn) this.hostConn.send(m); }
  setMap(id) { this.mapId = id; if (this.host) this.broadcast({ t: 'map', map: id }); }
}
