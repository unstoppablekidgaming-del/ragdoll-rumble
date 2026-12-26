
// ================================================================
//  ONLINE RELAY: game traffic goes through public MQTT servers over
//  secure websockets, so two players never need a direct link.
//  Works on networks where peer-to-peer (PeerJS) is blocked.
//  Each room uses its own topics; the host listens on every server
//  that answers, and a friend uses whichever server reaches the host.
// ================================================================
const RELAY_BROKERS = new URLSearchParams(location.search).get('relay') ? new URLSearchParams(location.search).get('relay').split(',')   // ?relay=ws://... for local testing
  : ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const RELAY_ROOT = 'ragdollrumble/v1/';
const _te = new TextEncoder(), _td = new TextDecoder();
function mqStr(s) { const b = _te.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
function mqLen(n) { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; o.push(d); } while (n > 0); return o; }
// a tiny MQTT 3.1.1 client: connect, subscribe and publish at QoS 0
class MQ {
  constructor(url, onMsg) {
    this.url = url; this.onMsg = onMsg; this.ready = false; this.dead = false; this.buf = new Uint8Array(0); this.pid = 1; this.subs = [];
    this.id = 'rr' + Math.random().toString(36).slice(2, 12);
    this.onReady = null; this.onDown = null;
    try { this.ws = new WebSocket(url, 'mqtt'); } catch (e) { this.dead = true; return; }
    this.ws.binaryType = 'arraybuffer';
    this.ws.onopen = () => this.raw([0x10, ...mqLen(10 + 2 + this.id.length), 0, 4, 77, 81, 84, 84, 4, 2, 0, 60, ...mqStr(this.id)]);
    this.ws.onmessage = e => this.feed(new Uint8Array(e.data));
    this.ws.onclose = this.ws.onerror = () => { const was = !this.dead; this.dead = true; this.ready = false; clearInterval(this.ping); if (was && this.onDown) this.onDown(this); };
  }
  raw(a) { if (this.ws && this.ws.readyState === 1) this.ws.send(a instanceof Uint8Array ? a : new Uint8Array(a)); }
  feed(d) {
    const b = new Uint8Array(this.buf.length + d.length); b.set(this.buf); b.set(d, this.buf.length); this.buf = b;
    for (;;) {
      if (this.buf.length < 2) return;
      let len = 0, mul = 1, i = 1, byte;
      do { if (i >= this.buf.length) return; byte = this.buf[i++]; len += (byte & 127) * mul; mul *= 128; } while (byte & 128);
      if (this.buf.length < i + len) return;
      const type = this.buf[0] >> 4, qos = (this.buf[0] >> 1) & 3, retained = this.buf[0] & 1, body = this.buf.subarray(i, i + len);
      this.buf = this.buf.slice(i + len);
      if (type === 2) { // CONNACK
        if (body[1] === 0) { this.ready = true; this.ping = setInterval(() => this.raw([0xC0, 0]), 25000); for (const t of this.subs) this.sub(t, true); if (this.onReady) this.onReady(this); }
        else this.close();
      } else if (type === 3) { // PUBLISH
        const tl = (body[0] << 8) | body[1], topic = _td.decode(body.subarray(2, 2 + tl)); let p = 2 + tl; if (qos) p += 2;
        try { this.onMsg(topic, _td.decode(body.subarray(p)), this, retained); } catch (e) { }
      }
    }
  }
  sub(topic, again) {
    if (!again) this.subs.push(topic); if (!this.ready) return;
    const id = this.pid++ & 65535 || 1, t = mqStr(topic);
    this.raw([0x82, ...mqLen(2 + t.length + 1), id >> 8, id & 255, ...t, 0]);
  }
  pub(topic, text, retain) {
    if (!this.ready) return false;
    const t = mqStr(topic), p = _te.encode(text), head = [retain ? 0x31 : 0x30, ...mqLen(t.length + p.length), ...t], out = new Uint8Array(head.length + p.length);
    out.set(head); out.set(p, head.length); this.raw(out); return true;
  }
  close() { this.dead = true; this.ready = false; clearInterval(this.ping); try { if (this.ws && this.ws.readyState === 1) this.raw([0xE0, 0]); this.ws.close(); } catch (e) { } }
}
// compression keeps relay traffic small (game snapshots shrink several times over)
function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
async function relayZip(text) { const cs = new CompressionStream('deflate-raw'), w = cs.writable.getWriter(); w.write(_te.encode(text)); w.close(); return b64(new Uint8Array(await new Response(cs.readable).arrayBuffer())); }
async function relayUnzip(b) { const bin = atob(b), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(u8); w.close(); return new Response(ds.readable).text(); }
let zLast = null, zLastP = null;   // the same snapshot goes to every friend: pack it once
function relayZipOnce(text) { if (text !== zLast) { zLast = text; zLastP = relayZip(text); } return zLastP; }
const RELAY_ZIP = typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
// a relay link that behaves like a PeerJS DataConnection (on/send/close/open/peer)
class RelayConn {
  constructor(mq, myTopic, peerTopic, peerId, myId) { this.mq = mq; this.myTopic = myTopic; this.peerTopic = peerTopic; this.peer = peerId; this.myId = myId; this.open = false; this.h = {}; this.relay = true; this.closed = false; }
  on(ev, fn) { (this.h[ev] || (this.h[ev] = [])).push(fn); return this; }
  emit(ev, a) { for (const f of this.h[ev] || []) try { f(a); } catch (e) { console.error(e); } }
  ctl(word) { this.mq.pub(this.peerTopic, this.myId + '|' + word); }
  // messages stay in order: each one waits for the previous to be packed / unpacked
  send(text) {
    if (this.closed) return;
    const big = RELAY_ZIP && text.length > 300;
    if (!big && !this.sBusy) { this.mq.pub(this.peerTopic, this.myId + '|T' + text); return; }   // small and nothing waiting: send now
    this.sBusy = (this.sBusy || 0) + 1;
    this.sq = (this.sq || Promise.resolve()).then(async () => { const body = big ? 'Z' + await relayZipOnce(text) : 'T' + text; if (!this.closed) this.mq.pub(this.peerTopic, this.myId + '|' + body); }).catch(() => { }).then(() => { this.sBusy--; });
  }
  recv(body) {
    if (body[0] !== 'Z' && !this.rBusy) { if (!this.closed) this.emit('data', body.slice(1)); return; }
    this.rBusy = (this.rBusy || 0) + 1;
    this.rq = (this.rq || Promise.resolve()).then(async () => { const t = body[0] === 'Z' ? await relayUnzip(body.slice(1)) : body.slice(1); if (!this.closed) this.emit('data', t); }).catch(() => { }).then(() => { this.rBusy--; });
  }
  close() { if (this.closed) return; this.ctl('__bye'); this.closed = true; this.open = false; this.emit('close'); }
  remoteClosed() { if (this.closed) return; this.closed = true; this.open = false; this.emit('close'); }
}
function relayClose() { for (const m of NET.relays || []) m.close(); NET.relays = []; }

// ---------- host: listen for friends on every server that answers ----------
function relayHost(code) {
  relayClose(); NET.relayConns = new Map(); NET.relayUp = 0;
  const hostTopic = RELAY_ROOT + code + '/h';
  NET.relays = RELAY_BROKERS.map(url => {
    const m = new MQ(url, (topic, text, mq) => {
      if (NET.role !== 'host' || NET.code !== code) return;
      const bar = text.indexOf('|'); if (bar < 1) return;
      const id = text.slice(0, bar), body = text.slice(bar + 1);
      let c = NET.relayConns.get(id);
      if (body === '__open') {
        if (c && !c.closed) { c.ctl('__ok'); return; }
        c = new RelayConn(mq, hostTopic, RELAY_ROOT + code + '/c/' + id, 'relay-' + id, 'h');
        NET.relayConns.set(id, c); netAccept(c); c.ctl('__ok');
        setTimeout(() => { c.open = true; c.emit('open'); }, 0);
        return;
      }
      if (!c) return;
      if (body === '__bye') { NET.relayConns.delete(id); c.remoteClosed(); return; }
      c.recv(body);
    });
    m.sub(hostTopic);
    m.onReady = () => { NET.relayUp++; netHostReady(); };
    m.onDown = () => { NET.relayUp = Math.max(0, NET.relayUp - 1); };
    return m;
  });
}
// ---------- friend: find the host through whichever server reaches it ----------
function relayJoin(code, name, onFail) {
  relayClose();
  const id = Math.random().toString(36).slice(2, 10), myTopic = RELAY_ROOT + code + '/c/' + id, hostTopic = RELAY_ROOT + code + '/h';
  let won = false, reached = 0, tries = 0;
  const timer = setTimeout(() => { if (won) return; relayClose(); onFail(reached > 0); }, 7000);
  NET.relays = RELAY_BROKERS.map(url => {
    const m = new MQ(url, (topic, text, mq) => {
      if (won || topic !== myTopic || text.slice(text.indexOf('|') + 1) !== '__ok') return;
      won = true; clearTimeout(timer);
      for (const o of NET.relays) if (o !== mq) o.close(); NET.relays = [mq];
      const c = new RelayConn(mq, myTopic, hostTopic, 'relay-host', id);
      mq.onMsg = (t, tx) => { if (t !== myTopic) return; const b = tx.slice(tx.indexOf('|') + 1); if (b === '__bye') { c.remoteClosed(); return; } if (b !== '__ok') c.recv(b); };
      mq.onDown = () => c.remoteClosed();
      NET.host = c; netWireClient(c, name, code); c.open = true; c.emit('open');
    });
    m.sub(myTopic);
    m.onReady = () => {
      reached++; netSetStatus('Found a relay server. Looking for room ' + code + '…');
      const knock = () => { if (won || m.dead || NET.role !== 'client') return; m.pub(hostTopic, id + '|__open'); if (++tries < 12) setTimeout(knock, 600); };
      knock();
    };
    return m;
  });
}

// ---------- QUICK JOIN: public rooms list themselves on the relay servers ----------
const RELAY_LOBBY = RELAY_ROOT + 'lobby/';
function relayAnnounce(clear) {
  if (!NET.code) return;
  const free = SET.slots.filter((s, i) => i > 0 && s.mode === 'off').length;
  const humans = 1 + SET.slots.filter(s => s.mode === 'net').length;
  const body = clear || !NET.public || NET.role !== 'host' || !free ? '' : JSON.stringify({ c: NET.code, h: humans, f: free, s: NET.started ? 1 : 0, m: SET.mode || 'versus', t: Date.now() });
  NET.listed = !!body; if (!body) return;
  // live announcements only (not stored on the server), so a closed tab drops off the list within seconds
  for (const m of NET.relays || []) if (m.ready) m.pub(RELAY_LOBBY + NET.code, body);
}
setInterval(() => { if (NET.role === 'host' && NET.public) relayAnnounce(); }, 2000);
// look for open public rooms for a few seconds; calls done(list), best first
function relayFindRooms(done) {
  const rooms = new Map(), ms = [];
  for (const url of RELAY_BROKERS) {
    const m = new MQ(url, (topic, text, mq, retained) => {
      if (retained || !topic.startsWith(RELAY_LOBBY) || !text) return;   // stored (old) listings are ignored
      try { const r = JSON.parse(text); if (!r.c || !(r.f > 0)) return; const o = rooms.get(r.c); if (!o || o.t < r.t) rooms.set(r.c, r); } catch (e) { }
    });
    m.sub(RELAY_LOBBY + '+'); ms.push(m);
  }
  setTimeout(() => {
    for (const m of ms) m.close();
    const list = [...rooms.values()].sort((a, b) => (a.s - b.s) || (b.h - a.h) || (b.t - a.t));
    done(list, ms.some(m => m.ready || m.wasReady));
  }, 3400);
  for (const m of ms) { const r = m.onReady; m.onReady = x => { m.wasReady = true; if (r) r(x); }; }
}
function quickJoin() {
  const name = (SET.slots[0].name || SET.netName || '').trim();
  netLeave(true); showScreen('scrJoin'); $('joinCode').value = ''; netSetStatus('Looking for an open game…');
  const myTry = NET.quickTry = (NET.quickTry || 0) + 1;
  relayFindRooms((list, reached) => {
    if (NET.quickTry !== myTry || curScreen !== 'scrJoin') return;
    if (!reached) { netSetStatus(NET_NO_SERVER_ALL, true); return; }
    const next = () => {
      const r = list.shift();
      if (!r) { netSetStatus('No open games right now. Starting a public room for others to join…'); setTimeout(() => { if (NET.quickTry === myTry && curScreen === 'scrJoin') { netHost(true); } }, 900); return; }
      $('joinCode').value = r.c; netJoin(r.c, name); NET.quickNext = next;
      netSetStatus('Joining a ' + (r.m || 'versus').toUpperCase() + ' game (' + r.h + ' player' + (r.h > 1 ? 's' : '') + ')…');
    };
    next();
  });
}
