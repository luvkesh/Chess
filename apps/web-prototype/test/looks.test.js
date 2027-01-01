// Every look the catalog and the Journey hand out must exist in the 3D code: piece sets in
// pieces3d.js, boards and rooms in world3d.js. A missing id would quietly fall back to the
// default, so a prize would look like something the player already has.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const catalog = require('../../../packages/content/catalog.json');
const campaign = require('../../../packages/content/campaign.json');

const src = (f) => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8');
// The keys of an object literal `const NAME = { ... };`, at its first level of nesting.
function keysOf(text, name) {
  const start = text.indexOf('const ' + name + ' = {');
  assert.ok(start >= 0, name + ' not found');
  const end = text.indexOf('\n  };', start);
  const body = text.slice(start, end);
  const keys = new Set([...body.matchAll(/^ {4}'?([a-z][\w-]*)'?: \{/gm)].map((m) => m[1]));
  // Later additions: `Object.assign(NAME, { ... });`
  for (let i = text.indexOf('Object.assign(' + name + ', {'); i >= 0; i = text.indexOf('Object.assign(' + name + ', {', i + 1)) {
    const more = text.slice(i, text.indexOf('\n  });', i));
    for (const m of more.matchAll(/^ {4}'?([a-z][\w-]*)'?: \{/gm)) keys.add(m[1]);
  }
  return keys;
}
const pieces = src('pieces3d.js'), world = src('world3d.js');
const SETS = new Set([...keysOf(pieces, 'SETS'), ...keysOf(pieces, 'COLOURWAYS')]);
const BOARDS = keysOf(world, 'BOARDS'), ROOMS = keysOf(world, 'ROOMS');
assert.ok(SETS.has('regency') && BOARDS.has('walnut') && ROOMS.has('salon'), 'defaults present');

const field = { pieces: ['set', SETS], board: ['board', BOARDS], room: ['room', ROOMS] };
let n = 0;
for (const it of catalog.items) {
  const f = field[it.category];
  if (!f) continue;
  assert.ok(f[1].has(it.data[f[0]]), it.id + ': no ' + it.category + ' called ' + it.data[f[0]]);
  n++;
}
// Finished rooms (src/rooms3d.js, made by tools/room/): every pack belongs to a room of the game, is
// whole, has a picture for its card, and stays within what a phone can take: 6 MB to fetch, 45 MB on
// its graphics card, and few enough meshes (60 in view, which tools/room/check.js measures).
const MESHES = path.join(__dirname, '../meshes');
let finished = 0;
for (const f of fs.readdirSync(MESHES).filter((x) => /^room-.*\.bin$/.test(x))) {
  const id = f.slice(5, -4), b = fs.readFileSync(path.join(MESHES, f)), at = 8 + b.readUInt32LE(4);
  assert.strictEqual(b.toString('latin1', 0, 4), 'CRM1', f + ' is not a room');
  const h = JSON.parse(b.toString('utf8', 8, at)), blobs = [h.geo, ...Object.values(h.pics).map((p) => p.at)];
  assert.ok(ROOMS.has(id) && h.id === id, f + ': no room called ' + h.id);
  assert.strictEqual(at + Math.max(...blobs.map(([from, n]) => from + n)), b.length, f + ' is not whole');
  assert.ok(b.length <= 6e6, f + ': ' + b.length + ' bytes to fetch');
  assert.ok(h.memory[0] + h.memory[1] <= 45e6, f + ': ' + h.memory + ' bytes on the graphics card');
  assert.ok(h.groups.length <= 75, f + ': ' + h.groups.length + ' meshes');
  assert.ok(fs.existsSync(path.join(MESHES, 'room-' + id + '.webp')), f + ': no picture for its card (tools/room/card.js)');
  finished++;
}
// Captures play one of five sequences by the piece taken: the queen's (4 s), two for a rook,
// bishop or knight (2 s each) and two for a pawn (1 s each), and every one has its moment of impact.
const scene = src('scene.js'), SCENES = keysOf(scene, 'SCENES');
const durs = Object.fromEntries([...scene.slice(scene.indexOf('const SCENES = {')).matchAll(/^ {4}([a-z]+): \{ dur: (\d+), impact: (\d+)/gm)].map((m) => [m[1], [+m[2], +m[3]]]));
const want = { queen: 4000, clash: 2000, vault: 2000, flick: 1000, pop: 1000 };
assert.deepStrictEqual([...SCENES].sort(), Object.keys(want).sort(), 'the five capture sequences');
for (const [k, ms] of Object.entries(want)) { assert.strictEqual(durs[k][0], ms, k + ' lasts ' + durs[k][0] + ' ms'); assert.ok(durs[k][1] > 0 && durs[k][1] < ms / 2, k + ': the hit comes in the first half'); }
assert.ok(/LEVEL = \{ 1: 3, 2: 2, 3: 2, 4: 2, 5: 1 \}/.test(scene) && /SEQUENCES = \{ 1: \['queen'\], 2: \['clash', 'vault'\], 3: \['flick', 'pop'\] \}/.test(scene), 'queen level 1, rook/bishop/knight level 2, pawn level 3');
// Capture and victory effects with an element name one elements3d.js can play, and every
// element has both a capture effect and a victory effect, so captures and wins match.
const FAMILIES = require('../src/elements3d.js').FAMILIES;
assert.strictEqual(FAMILIES.length, 11, 'eleven element families');
for (const f of FAMILIES) {
  assert.ok(catalog.items.some((i) => i.category === 'capture' && i.data.strike === f), 'no capture effect for ' + f);
  assert.ok(catalog.items.some((i) => i.category === 'victory' && i.data.storm === f), 'no victory effect for ' + f);
}
for (const i of catalog.items) {
  if (i.data && i.data.strike) assert.ok(FAMILIES.includes(i.data.strike), i.id + ': unknown strike');
  if (i.data && i.data.storm) assert.ok(FAMILIES.includes(i.data.storm), i.id + ': unknown storm');
}
// Every trail has its own style, one trails3d.js draws (and, where there is no kit, scene.js).
const STYLES = [...scene.slice(scene.indexOf('function trailParticle')).slice(0, 4000).matchAll(/case '([a-z]+)':/g)].map((m) => m[1]).concat('dust');
const styles = catalog.items.filter((i) => i.category === 'trail' && i.data).map((i) => i.data.style);
for (const st of styles) assert.ok(STYLES.includes(st), 'no trail style ' + st);
assert.strictEqual(new Set(styles).size, styles.length, 'two trails share a style');
{ const t3 = src('trails3d.js'), ways = new Set([...t3.slice(t3.indexOf('const WAYS = {')).matchAll(/^ {4}([a-z]+)(?:: |\()/gm)].map((m) => m[1])); for (const st of styles) assert.ok(ways.has(st), 'trails3d.js has no trail ' + st); }
for (const e of campaign.eras) {
  assert.ok(SETS.has(e.set), e.id + ' set ' + e.set);
  assert.ok(BOARDS.has(e.board), e.id + ' board ' + e.board);
  assert.ok(ROOMS.has(e.room), e.id + ' room ' + e.room);
}
// No two sets share models: every set names its own pieces module, its knight its own horse,
// and its king its own cross.
const uniq = (list, what) => { const seen = new Set(); for (const x of list) { assert.ok(!seen.has(x), what + ' used twice: ' + x); seen.add(x); } return list.length; };
uniq([...pieces.matchAll(/\bpieces: ([A-Z]+),/g)].map((m) => m[1]), 'pieces module');
uniq([...pieces.matchAll(/horse\(\{ base: [\d.]+, (mane: '\w+', seed: \d+(?:, form: \{[^}]*\})?)/g)].map((m) => m[1].replace(/seed: \d+, /, '')), 'horse');
uniq([...pieces.matchAll(/crossOf\('(\w+)', [\d.]+, [\d.]+\), 0, 0,/g)].map((m) => m[1]), 'king cross');
// Era rooms paint their landmark outside the windows.
const painters = new Set([...world.slice(world.indexOf('const LAND = {'), world.indexOf('\n  };', world.indexOf('const LAND = {'))).matchAll(/^ {4}([a-z]+): \{/gm)].map((m) => m[1]));
for (const m of world.matchAll(/landmark: '([a-z]+)'/g)) assert.ok(painters.has(m[1]), 'no painter for ' + m[1]);
// Room floors are parquet (the default), marble octagons, stone flags or planks. A chequered
// floor around the table would read as a second chessboard.
for (const m of world.matchAll(/\bfloor: '([a-z]+)'/g)) assert.ok(['parquet', 'octagon', 'stone', 'planks'].includes(m[1]), 'unknown or chequered floor: ' + m[1]);
// Every room has its element: a capture strike and a win storm that elements3d.js can play.
const EL = require('../src/elements3d.js');
for (const id of ROOMS) {
  const e = EL.ROOMS[id];
  assert.ok(e, 'room ' + id + ' has no element');
  assert.ok(['fire', 'lightning', 'stone', 'petals'].includes(e.strike), id + ': unknown capture strike ' + e.strike);
  assert.ok(['petals', 'fire', 'lightning'].includes(e.storm), id + ': unknown win storm ' + e.storm);
}
for (const k of Object.keys(EL.ROOMS)) assert.ok(ROOMS.has(k), 'element for a room that does not exist: ' + k);
// Every look an effect asks for with `form` is one the effects know, and everything they are made of is built in.
const FORMS = { strike: { sand: ['burst', 'vortex'], star: ['fireworks'], lotus: ['bloom'] }, storm: { sand: ['burst', 'vortex'], lotus: ['bloom'], diwali: ['fireworks'], harvest: ['fireworks'], nile: ['fireworks'] } };
for (const i of catalog.items) if (i.data && i.data.form) { const as = i.data.strike ? 'strike' : 'storm'; assert.ok((FORMS[as][i.data.form] || []).includes(i.data[as]), i.id + ': no ' + i.data[as] + ' in the form ' + i.data.form); }
const build = fs.readFileSync(path.join(__dirname, '../build.py'), 'utf8');
for (const f of ['break3d', 'fx3d', 'wins3d', 'trails3d', 'elements3d']) assert.ok(build.includes(f + '.js'), 'build.py leaves out ' + f + '.js');
for (const f of new Set(['fx3d', 'wins3d', 'trails3d', 'elements3d'].flatMap((n) => [...src(n + '.js').matchAll(/films: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]))))) assert.ok(fs.existsSync(path.join(MESHES, 'fx-' + f + '.webp')), 'no film called ' + f);
// Every capture, win and trail has its filmed picture for the cards (tools/fx/cards.js, cards.py), and no picture is left over.
for (const family of ['capture', 'victory', 'trail']) {
  const b = require('fs').readFileSync(require('path').join(__dirname, '../meshes/fxcards-' + family + '.bin')), h = b.readUInt32LE(0), list = JSON.parse(b.toString('utf8', 4, 4 + h));
  assert.deepStrictEqual(Object.keys(list).sort(), catalog.items.filter((i) => i.category === family && i.data && i.data.colors && i.data.colors.length).map((i) => i.id).sort(), 'the pictures of every ' + family);
  for (const [id, [at, n]] of Object.entries(list)) { const p = b.subarray(4 + h + at, 4 + h + at + n); assert.ok(p.length === n && p.toString('latin1', 0, 4) === 'RIFF' && p.toString('latin1', 8, 12) === 'WEBP', id + ' is a picture'); }
}
// Every capture, win, blow on the king, trail and small cheer ends on its own, and a tap (calm) clears a win within
// about half a second, puddles and cracks included: in every family, every form and the look for a calmer player (run
// headless on three.js; the films of fire and smoke do not load here, as on a slow line).
{
  const g = global, keep = { window: g.window, document: g.document, fetch: g.fetch };
  const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : /^create(Linear|Radial)Gradient$|^createPattern$/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  g.window = g; g.document = { createElement: () => ({ getContext: () => ctx2d, style: {} }), createElementNS: () => ({ style: {}, getContext: () => ctx2d }) }; g.fetch = () => Promise.reject(new Error('no films here'));
  require('vm').runInThisContext(require('fs').readFileSync(require('path').join(__dirname, '../vendor/three.bundle.js'), 'utf8'));
  let now = 1000, quiet = false;
  const realNow = performance.now; performance.now = () => now;
  const scene3 = new THREE.Scene(), camera = new THREE.PerspectiveCamera(34, 1.5); camera.position.set(0, 9, 12);
  const E = EL(THREE, { scene: scene3, camera, renderer: { domElement: { height: 800 }, initTexture() {} }, reflect: 3, level: () => 2, rich: () => true, calm: () => quiet, wake() {}, floorY: (x, z) => (Math.max(Math.abs(x), Math.abs(z)) < 4.03 ? 0 : -0.46) });
  const tick = (ms) => { now += ms; E.step(now); }, settle = (max) => { let t = 0; for (; t < max && E.active(); t += 33) tick(33); return t; };
  const piece = () => { const o = new THREE.Group(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.33, 1.2, 12, 6), new THREE.MeshStandardMaterial()); m.position.y = 0.6; o.add(m); scene3.add(o); return o; };
  const looks = (as) => FAMILIES.map((f) => [f, '']).concat(Object.entries(FORMS[as]).flatMap(([form, in_]) => in_.map((f) => [f, form])), [['calm', '']]);
  const men = [{ x: 1.5, z: 2.5, h: 0.8, own: true }, { x: -1.5, z: -2.5, h: 1, own: false }];
  for (const [fam, form] of looks('strike')) {
    const obj = piece(), what = fam + (form && ' (' + form + ')') + ' capture', a = E.take(fam, { obj, key: null, m: { x: 2, y: 0.3, z: -2 }, x: 0, z: -2, dx: -1, dz: 0, P: 1.5, L: 1, life: 1100, el: {}, form, posts: [] });
    assert.ok(a, what + ' plays'); for (let t = 400; t > 0; t -= 33) { a.run(t); tick(33); }
    a.hit(); for (let t = 0; t <= 1100; t += 33) { a.step(Math.min(1, t / 1100)); tick(33); }
    a.end(); a.walk(0, -2); a.arrive(0.5); tick(33); a.arrive(1); a.drop();
    const t = settle(20000); assert.ok(t < 9000, what + ' ends by itself (after ' + t + ' ms)'); scene3.remove(obj);
  }
  for (const [fam, form] of looks('storm')) {
    const what = fam + (form && ' (' + form + ')') + ' win', opt = { form, el: {}, kx: -1.5, kz: -3.5, men };
    const obj = piece(), blow = E.smite(fam, { obj, x: -1.5, z: -3.5, H: 1.6, dx: -1, dz: 0, form, el: {} }); for (let t = 0; t < 600; t += 33) { if (blow && blow.skin) blow.skin.set(t / 600, 0); tick(33); } if (blow && blow.skin) blow.skin.off(); scene3.remove(obj);
    E.storm(fam, 1.5, 3.5, opt); let t = 0; for (; t < 20000 && E.storming(); t += 33) tick(33);
    assert.ok(Math.abs(t - EL.STORM_MS) < 100, what + ' lasts ' + t + ' ms'); t = settle(20000); assert.ok(t < 3000, what + ' clears away by itself (after ' + t + ' ms)');
    E.storm(fam, 1.5, 3.5, opt); for (let i = 0; i < 90; i++) tick(33);
    assert.ok(E.calm() && !E.storming(), what + ' calms'); t = settle(20000); assert.ok(t < 1200, what + ' is gone soon after a tap (after ' + t + ' ms)');
  }
  for (const it of catalog.items.filter((i) => i.category === 'trail' && i.data)) for (quiet of [false, true]) {
    const a = E.trail(it.data.style, it.data.colors, 1); assert.ok(a, it.id + ' plays'); for (let k = 0; k <= 1; k += 0.06) { a.at(4 * k - 2, 0.2, 3 * k - 2); tick(33); } a.land();
    assert.ok(E.active(), it.id + ' leaves something behind'); const t = settle(20000); assert.ok(t < 8000, it.id + ' ends by itself (after ' + t + ' ms)');
  }
  for (const kind of ['confetti', 'petals', 'fireworks', 'sparks']) for (quiet of [false, true]) { E.cheer(0, 1.2, 0, { kind, colors: ['#ffcf5a', '#ff6a8a'] }); assert.ok(E.active()); const t = settle(20000); assert.ok(t < 5000, 'the small cheer (' + kind + ') ends by itself (after ' + t + ' ms)'); }
  E.clear(); assert.ok(!E.active(), 'nothing is left');
  performance.now = realNow; delete g.THREE; Object.assign(g, keep);
}
console.log('looks ok:', n, 'catalog looks,', SETS.size, 'sets,', BOARDS.size, 'boards,', ROOMS.size, 'rooms,', finished, 'of them finished');
