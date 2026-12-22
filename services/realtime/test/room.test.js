// The room rules the Worker applies to every message (src/room-core.js).
'use strict';
const assert = require('assert');
const core = require('../src/room-core.js');

// patches merge, null removes a key
assert.deepStrictEqual(core.merge({ a: 1, b: 2 }, { b: null, c: 3 }), { a: 1, c: 3 });
assert.deepStrictEqual(core.readPatch(JSON.stringify({ t: 'presence', patch: { seek: { tc: '5+3' } } }), { app: 'chackmate' }), { app: 'chackmate', seek: { tc: '5+3' } });
// anything else is ignored
for (const bad of ['nope', '[]', JSON.stringify({ t: 'emit', patch: {} }), JSON.stringify({ t: 'presence', patch: [1] }), JSON.stringify({ t: 'presence', patch: { big: 'x'.repeat(core.MAX_PRESENCE) } })])
  assert.strictEqual(core.readPatch(bad, {}), null, bad.slice(0, 30));
// a flood is slowed: the burst goes through, then about ten a second
let b = null, ok = 0;
for (let i = 0; i < 100; i++) { const r = core.allow(b, 1000); b = r.bucket; if (r.ok) ok++; }
assert.strictEqual(ok, 30);
assert.ok(core.allow(b, 1100).ok && !core.allow(b, 1100).ok);
// room names and origins
assert.ok(core.goodRoom('lobby') && core.goodRoom('cm-abc123') && core.goodRoom('cm-w1a2b3') && !core.goodRoom('cm-') && !core.goodRoom('admin') && !core.goodRoom('cm-ABC'));
assert.ok(core.goodOrigin('https://chackmate.chacklate.com') && core.goodOrigin('https://chackmate-beta.pages.dev') && core.goodOrigin('http://localhost:8787'));
assert.ok(!core.goodOrigin('https://evil.example') && !core.goodOrigin('http://chackmate.chacklate.com') && !core.goodOrigin('https://chacklate.com.evil.io') && !core.goodOrigin(null));
// presence is limited in bytes: 3000 three-byte characters are too many
assert.strictEqual(core.readPatch(JSON.stringify({ t: 'presence', patch: { name: '\u20ac'.repeat(3000) } }), {}), null);
assert.ok(core.readPatch(JSON.stringify({ t: 'presence', patch: { name: 'x'.repeat(3000) } }), {}));
// a malformed message from a page never throws
for (const bad of [undefined, null, 42, '', 'null', '{"t":"presence","patch":null}', '{"t":"presence","patch":"x"}', '{"t":"presence","patch":{"__proto__":{"x":1}}}'])
  assert.doesNotThrow(() => core.readPatch(bad, {}));

(async () => {
  // Peer ids come from a page's secret key: the same key gets the same id back after a dropped line,
  // and nobody can ask for someone else's id to push them off their line.
  const P = (q) => new URLSearchParams(q);
  const none = () => false;
  const k = 'abcdefghij0123456789xyzw';
  const one = await core.peerFor(P('key=' + k), none), two = await core.peerFor(P('key=' + k + '&peer=pzzzzzzzz'), none);
  assert.match(one.peer, /^p[0-9a-f]{16}$/);
  assert.deepStrictEqual(one, two);
  assert.strictEqual(one.replace, true);
  assert.notStrictEqual((await core.peerFor(P('key=' + k.replace('a', 'b')), none)).peer, one.peer);
  // the page's side (wsroom.js) derives the same id
  assert.strictEqual(await core.peerOf(k), one.peer);
  // naming an id outright: only an old page's 8-character one, only while it is free, never replacing
  const taken = (id) => id === one.peer || id === 'pabcd1234';
  for (const q of ['peer=' + one.peer, 'peer=pabcd1234', 'peer=' + one.peer + '&key=short', 'peer=PABCD1234'])
    { const r = await core.peerFor(P(q), taken); assert.ok(r.peer !== one.peer && r.peer !== 'pabcd1234' && !r.replace, q); }
  assert.deepStrictEqual(await core.peerFor(P('peer=pfree1234'), taken), { peer: 'pfree1234', replace: false });
  console.log('realtime room rules: all passed');
})().catch((e) => { console.error(e); process.exit(1); });
