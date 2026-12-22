// Chackmate live tables on Cloudflare: GET /rt/<room> upgrades to a WebSocket that joins one
// Durable Object per room name. The page side is apps/web-prototype/src/wsroom.js.
//
// Messages (JSON):
//   server -> page  { t: 'hello', you, peers: [{ peer, presence }] }   on joining
//                   { t: 'state', peer, presence }                     someone's presence changed (or they joined)
//                   { t: 'bye', peer }                                 someone left
//   page -> server  { t: 'presence', patch }                           keys set to null are removed
//   'ping' -> 'pong' keeps the line open without waking the room.
import { DurableObject } from 'cloudflare:workers';
import core from './room-core.js';

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = /^\/rt\/([a-z0-9-]+)$/.exec(url.pathname);
    if (!m) return new Response(url.pathname === '/' ? 'Chackmate live tables' : 'Not found', { status: url.pathname === '/' ? 200 : 404 });
    if (!core.goodRoom(m[1])) return new Response('Bad room', { status: 400 });
    if (!core.goodOrigin(req.headers.get('Origin'))) return new Response('Forbidden', { status: 403 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  // Everyone here now, with what each page last said about itself.
  peers() {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a) out.push({ peer: a.peer, presence: a.presence || {} }); }
    return out;
  }
  send(ws, msg) { try { ws.send(JSON.stringify(msg)); } catch (e) { /* closing */ } }
  others(except, msg) { const text = JSON.stringify(msg); for (const ws of this.ctx.getWebSockets()) if (ws !== except) { try { ws.send(text); } catch (e) { /* closing */ } } }

  async fetch(req) {
    if (this.ctx.getWebSockets().length >= core.MAX_PEERS) return new Response('Room full', { status: 503 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    // A page keeps its peer id across a dropped line (it is derived from the page's secret key, see
    // room-core.js), so its game goes on; a second line with the same key replaces the first.
    const open = (id) => this.ctx.getWebSockets().some((ws) => { const a = ws.deserializeAttachment(); return a && a.peer === id; });
    const { peer, replace } = await core.peerFor(new URL(req.url).searchParams, open);
    let presence = {};
    if (replace) for (const ws of this.ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (a && a.peer === peer) { presence = a.presence || {}; ws.serializeAttachment(null); try { ws.close(4000, 'replaced'); } catch (e) { /* gone */ } }
    }
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ peer, presence, bucket: null });
    this.send(server, { t: 'hello', you: peer, peers: this.peers() });
    this.others(server, { t: 'state', peer, presence });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, text) {
    const a = ws.deserializeAttachment();
    if (!a) return;
    const r = core.allow(a.bucket, Date.now());
    a.bucket = r.bucket;
    if (!r.ok) { ws.serializeAttachment(a); return; }
    const next = core.readPatch(typeof text === 'string' ? text : '', a.presence);
    if (!next) { ws.serializeAttachment(a); return; }
    // a presence the platform will not keep is dropped, and the page's last one stands
    try { ws.serializeAttachment(Object.assign({}, a, { presence: next })); } catch (e) { ws.serializeAttachment(a); return; }
    this.others(ws, { t: 'state', peer: a.peer, presence: next });
  }

  async webSocketClose(ws) { this.gone(ws); }
  async webSocketError(ws) { this.gone(ws); }
  gone(ws) {
    const a = ws.deserializeAttachment();
    try { ws.close(1000, 'bye'); } catch (e) { /* already closed */ }
    if (a) this.others(ws, { t: 'bye', peer: a.peer });
  }
}
