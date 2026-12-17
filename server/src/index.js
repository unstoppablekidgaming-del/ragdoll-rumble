// Ragdoll Rumble room server: 20 fixed rooms, up to 8 fighters each.
// The first player in a room hosts the match in their browser; this server
// just passes messages between the host and everyone else, fast.
import { DurableObject } from 'cloudflare:workers';
const ROOMS = 20, MAX = 8;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/' ) return new Response('Ragdoll Rumble rooms: ok', { headers: CORS });
    if (url.pathname === '/rooms' || url.pathname === '/ws' || url.pathname === '/online') return env.HUB.get(env.HUB.idFromName('hub')).fetch(req);
    return new Response('not found', { status: 404, headers: CORS });
  },
};
export class Hub extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.seq = 0; this.seen = new Map(); }
  list(room) { return this.ctx.getWebSockets('r' + room).filter(w => !this.info(w).left); }
  info(ws) { try { return ws.deserializeAttachment() || {}; } catch (e) { return {}; } }
  hostOf(room) { return this.list(room).find(w => this.info(w).host); }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/online') {
      // presence: every open game tab checks in about every 30 s with a random id (no personal data)
      const now = Date.now(), id = (url.searchParams.get('id') || '').slice(0, 24).replace(/[^a-z0-9]/gi, '');
      if (id && this.seen.size < 50000) this.seen.set(id, now);
      for (const [k, t] of this.seen) if (now - t > 70000) this.seen.delete(k);
      let inRooms = 0; for (let r = 1; r <= ROOMS; r++) inRooms += this.list(r).length;
      return new Response(JSON.stringify({ online: Math.max(this.seen.size, inRooms), inRooms }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    if (url.pathname === '/rooms') {
      const out = [];
      for (let r = 1; r <= ROOMS; r++) {
        const ws = this.list(r), h = ws.find(w => this.info(w).host), hi = h ? this.info(h) : null;
        out.push({ r, p: ws.length, open: !!h, m: hi && hi.meta ? hi.meta : null });
      }
      return new Response(JSON.stringify(out), { headers: { ...CORS, 'Content-Type': 'application/json' } });
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426, headers: CORS });
    const room = Math.floor(+url.searchParams.get('room'));
    if (!(room >= 1 && room <= ROOMS)) return new Response('bad room', { status: 400, headers: CORS });
    const pair = new WebSocketPair(), [cl, sv] = Object.values(pair);
    const others = this.list(room);
    this.ctx.acceptWebSocket(sv, ['r' + room]);
    if (others.length >= MAX) { sv.send('@full'); sv.close(4001, 'full'); return new Response(null, { status: 101, webSocket: cl }); }
    const id = (Date.now() % 1e8).toString(36) + (this.seq++ % 1296).toString(36);
    const host = !others.some(w => this.info(w).host);
    sv.serializeAttachment({ room, id, host });
    sv.send('@role|' + (host ? 'host' : 'client') + '|' + id);
    if (!host) { const h = this.hostOf(room); if (h) try { h.send(id + '|__open'); } catch (e) { } }
    return new Response(null, { status: 101, webSocket: cl });
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 200000) return;
    const me = this.info(ws); if (!me.room) return;
    if (me.host) {
      const bar = msg.indexOf('|'); if (bar < 1) return;
      const to = msg.slice(0, bar), body = msg.slice(bar + 1);
      if (to === '@meta') { try { me.meta = JSON.parse(body); ws.serializeAttachment(me); } catch (e) { } return; }
      for (const w of this.list(me.room)) { if (w === ws) continue; const o = this.info(w); if (to === '*' || o.id === to) { try { w.send(body); } catch (e) { } if (to !== '*') break; } }
      return;
    }
    if (msg === '@ping') { try { ws.send('@pong'); } catch (e) { } return; }
    const h = this.hostOf(me.room); if (h) try { h.send(me.id + '|' + msg); } catch (e) { }
  }
  gone(ws) {
    const me = this.info(ws); if (!me.room || me.left) return; me.left = true; try { ws.serializeAttachment(me); } catch (e) { }
    if (me.host) { for (const w of this.list(me.room)) if (w !== ws) { try { w.send('@hostleft'); w.close(4000, 'host left'); } catch (e) { } } }
    else { const h = this.hostOf(me.room); if (h) try { h.send(me.id + '|__bye'); } catch (e) { } }
  }
  webSocketClose(ws) { this.gone(ws); try { ws.close(); } catch (e) { } }
  webSocketError(ws) { this.gone(ws); }
}
