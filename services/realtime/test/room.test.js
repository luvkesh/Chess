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
console.log('realtime room rules: all passed');
