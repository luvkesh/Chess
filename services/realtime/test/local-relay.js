// A stand-in for the Cloudflare relay on this machine, with the same room rules (src/room-core.js)
// and the same messages as src/worker.js, for tests without wrangler:
//   node services/realtime/test/local-relay.js 8787
//   RT=ws://127.0.0.1:8787 node apps/web-prototype/test/online.e2e.js
'use strict';
const http = require('http');
const crypto = require('crypto');
const core = require('../src/room-core.js');
const { Socket } = require('../../game-server/src/ws.js');

function start(port) {
  const rooms = new Map();   // name -> Set of sockets, each with .att = { peer, presence, bucket }
  const srv = http.createServer((q, r) => { r.writeHead(q.url === '/' ? 200 : 404); r.end(q.url === '/' ? 'Chackmate live tables' : 'Not found'); });
  srv.on('upgrade', async (req, stream) => {
    const url = new URL(req.url, 'http://x');
    const m = /^\/rt\/([a-z0-9-]+)$/.exec(url.pathname);
    const no = (code, text) => stream.end('HTTP/1.1 ' + code + ' ' + text + '\r\n\r\n');
    if (!m || !core.goodRoom(m[1])) return no(400, 'Bad room');
    if (!core.goodOrigin(req.headers.origin)) return no(403, 'Forbidden');
    const set = rooms.get(m[1]) || new Set();
    rooms.set(m[1], set);
    if (set.size >= core.MAX_PEERS) return no(503, 'Room full');
    const { peer, replace } = await core.peerFor(url.searchParams, (id) => [...set].some((s) => s.att && s.att.peer === id));
    let presence = {};
    if (replace) for (const s of set) if (s.att && s.att.peer === peer) { presence = s.att.presence; s.att = null; s.close(4000); }
    const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
    stream.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
    const ws = new Socket(stream, req);
    ws.att = { peer, presence, bucket: null };
    set.add(ws);
    const others = (msg) => { for (const s of set) if (s !== ws && s.open) s.send(msg); };
    ws.send({ t: 'hello', you: peer, peers: [...set].filter((s) => s.att).map((s) => ({ peer: s.att.peer, presence: s.att.presence })) });
    others({ t: 'state', peer, presence });
    // ws.js hands over parsed JSON; the worker reads the text, so it is written back for the same rules
    ws.on('message', (msg) => {
      const a = ws.att;
      if (!a) return;
      const r = core.allow(a.bucket, Date.now());
      a.bucket = r.bucket;
      if (!r.ok) return;
      const next = core.readPatch(JSON.stringify(msg), a.presence);
      if (!next) return;
      a.presence = next;
      others({ t: 'state', peer: a.peer, presence: next });
    });
    ws.on('close', () => { set.delete(ws); if (ws.att) others({ t: 'bye', peer: ws.att.peer }); });
  });
  return new Promise((res) => srv.listen(port || 0, '127.0.0.1', () => res(srv)));
}

module.exports = { start };
if (require.main === module) start(+process.argv[2] || 8787).then((s) => console.log('local relay on ws://127.0.0.1:' + s.address().port));
