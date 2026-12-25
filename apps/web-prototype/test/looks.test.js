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
// Finished sets and boards (src/table3d.js, made by tools/table/): the same, with both armies or with
// trays and a clock. A set and a board together stay under 6 MB to fetch and 60 MB on the graphics card,
// and what lies on the table under 150,000 triangles (a few pieces near the eye show their fine shape on top).
const onTable = { set: 0, board: 0 }, ARMY = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
for (const f of fs.readdirSync(MESHES).filter((x) => /^(set|board)-.*\.bin$/.test(x))) {
  const kind = f.split('-')[0], id = f.slice(kind.length + 1, -4), b = fs.readFileSync(path.join(MESHES, f)), at = 8 + b.readUInt32LE(4);
  assert.strictEqual(b.toString('latin1', 0, 4), 'CRM1', f + ' is not a ' + kind);
  const h = JSON.parse(b.toString('utf8', 8, at)), blobs = [h.geo, ...Object.values(h.pics).map((p) => p.at)], card = h.memory[0] + h.memory[1];
  assert.ok({ set: SETS, board: BOARDS }[kind].has(id) && h.id === id, f + ': no ' + kind + ' called ' + h.id);
  assert.strictEqual(at + Math.max(...blobs.map(([from, n]) => from + n)), b.length, f + ' is not whole');
  let triangles = 0;
  if (kind === 'set') {
    for (const side of ['w', 'b']) for (const [type, n] of Object.entries(ARMY)) { const s = h.sides[side].parts[type]; assert.ok(s, f + ': no ' + side + type); triangles += n * s.np / 3; }
    assert.ok(b.length <= 5e6 && card <= 42e6 && triangles <= 125000, f + ': ' + [b.length, card, triangles]);
  } else {
    for (const k of ['board', 'w', 'b', 'long', 'short', 'clock', 'button', 'hand', 'flag', 'dials', 'glass']) { assert.ok(h.parts[k], f + ': no ' + k); triangles += h.parts[k].ni / 3; }
    assert.ok(b.length <= 1e6 && card <= 18e6 && triangles <= 25000, f + ': ' + [b.length, card, triangles]);
  }
  onTable[kind]++;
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
// Every trail has its own style, one scene.js draws.
const STYLES = [...scene.slice(scene.indexOf('function trailParticle')).slice(0, 4000).matchAll(/case '([a-z]+)':/g)].map((m) => m[1]).concat('dust');
const styles = catalog.items.filter((i) => i.category === 'trail' && i.data).map((i) => i.data.style);
for (const st of styles) assert.ok(STYLES.includes(st), 'no trail style ' + st);
assert.strictEqual(new Set(styles).size, styles.length, 'two trails share a style');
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
// Every room has its element: a capture strike and a win storm that elements3d.js can play,
// a strike of about 3 s and a storm of about 10 s.
const EL = require('../src/elements3d.js'), elements = src('elements3d.js');
for (const id of ROOMS) {
  const e = EL.ROOMS[id];
  assert.ok(e, 'room ' + id + ' has no element');
  assert.ok(['fire', 'lightning', 'stone', 'petals'].includes(e.strike), id + ': unknown capture strike ' + e.strike);
  assert.ok(['petals', 'fire', 'lightning'].includes(e.storm), id + ': unknown win storm ' + e.storm);
}
for (const k of Object.keys(EL.ROOMS)) assert.ok(ROOMS.has(k), 'element for a room that does not exist: ' + k);
for (const [name, ms] of [['STRIKES', 3000], ['STORMS', 10000]]) {
  const body = elements.slice(elements.indexOf('const ' + name + ' = {'));
  const durs = [...body.slice(0, body.indexOf('\n  };')).matchAll(/^ {4}([a-z]+): \{ dur: (\d+)/gm), ...elements.matchAll(new RegExp('^  ' + name + '\\.([a-z]+) = \\{ dur: (\\d+)', 'gm'))];
  assert.deepStrictEqual(durs.map((m) => m[1]).sort(), FAMILIES.slice().sort(), name + ' has one effect per family');
  for (const m of durs) assert.strictEqual(+m[2], ms, name + ' ' + m[1] + ' lasts ' + m[2] + ' ms');
}
// Every family's strike, storm and touch on a piece ends on its own, and a tap (calm) clears a
// storm within about half a second, puddles and cracks included (run headless on three.js).
{
  const g = global, keep = { window: g.window, document: g.document };
  const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : /^create(Linear|Radial)Gradient$|^createPattern$/.test(k) ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  g.window = g; g.document = { createElement: () => ({ getContext: () => ctx2d, style: {} }), createElementNS: () => ({ style: {}, getContext: () => ctx2d }) };
  require('vm').runInThisContext(require('fs').readFileSync(require('path').join(__dirname, '../vendor/three.bundle.js'), 'utf8'));
  let now = 1000;
  const realNow = performance.now; performance.now = () => now;
  const E = EL(THREE, { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), level: () => 2, rich: () => true, wake() {}, floorY: () => 0 });
  const run = (max) => { let t = 0; for (; t < max; t += 33) { now += 33; if (!E.step(now, 0.033)) break; E.draw(600, 1); } return t; };
  for (const fam of FAMILIES) {
    E.clear(); E.strike(fam, 1, -2, { power: 1.5 });
    assert(run(20000) <= EL.STRIKE_MS + 2500, fam + ' strike ends');
    E.fate(fam, 'aura', 0, 0.5, 0, 0.1); E.fate(fam, 'hold', 0, 0.5, 0, 0.5, 0.1); E.fate(fam, 'end', 0, 0.5, 0, 1.6); E.fate(fam, 'tray', 0, 0.5, 0);
    assert(run(20000) < 8000, fam + ' touch on a piece ends');
    E.storm(fam, 0, 0, {}); run(2000);
    assert(E.calm() && !E.storming(), fam + ' storm calms');
    assert(run(20000) < 1200, fam + ' storm is gone soon after a tap');
  }
  performance.now = realNow; delete g.THREE; Object.assign(g, keep);
}
console.log('looks ok:', n, 'catalog looks,', SETS.size, 'sets,', BOARDS.size, 'boards,', ROOMS.size, 'rooms; finished:', onTable.set, 'sets,', onTable.board, 'boards,', finished, 'rooms');
