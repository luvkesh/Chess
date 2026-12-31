'use strict';
// The Norse Fireside: a great hall on a fjord, about 900, on a night of northern lights. The hall lies north to south, two rows
// of carved posts carry its roof; its north gable (-z) stands open, so that Home looks over the long hearth, between two dragon
// posts, down to the water, where a longship lies, and to the mountains across it (painted, ./norse/far.py). The high seat stands
// in the south under the world tree; along both sides run raised benches with furs, over them a tapestry and a row of shields.
// In the west (-x) a loom and the hound, in the east the weapons. 5.6 units are a metre.
// ../layout.js reads this; WORK lies in the folder that holds nor-s/ (surfaces.py), nor-view/ (../view.py), nor-parts/ (parts.py),
// hparts/ (../stonehenge/parts.py: the hound).
const path = require('path');
const L = require('../shapes.js');
const { mix, step, noise, through, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, TABLE, PLANTS } = require('./norse/pictures.js');
const FAR = require('./norse/far.json');
const { THREE, TAU, add3, cross, nrm, rng, part, mat, geo, xf, mesh, sheet, plane, flat, outline, pf, sweep, turn, use, FLOORP, rect } = L;
const at = (f) => path.join(L.work, '..', f), V3 = THREE.Vector3;
const FL = -4.6, TOP = -0.46, WL = -32, PY = -2.7;                       // the floor, the table's top, the water, the benches along the sides
const PX = 17.5, WX = 29, NZ = -28, SZ = 28, RIDGE = 32, HEAD = 14.6;    // the posts' rows, the walls, the gables, the ridge, the posts' heads
const ZS = [-28, -17, -6, 6, 17, 28], roofY = (x) => RIDGE - Math.abs(x);
const UP = [0, 1, 0], R = rng(29), ON = (o, more) => Object.assign({}, o, more);
const lights = [], flames = [], fires = [], steam = [], pivots = {}, moves = [];
const NAMES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
L.sides((x, y, z) => (Math.hypot(x, z) < 12 ? '' : NAMES[((Math.round(Math.atan2(x, -z) / TAU * 8) % 8) + 8) % 8]));
const GROUND = { side: 'ground' }, ROOF = { side: 'roof' }, OUT = { side: 'out' };

// ---- what things are made of ---------------------------------------------------------------------------------------
const worked = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o), carved = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r' }, o), CUT = (n, o) => ON({ c: n + '-c', r: n + '-r', rk: 'cut' }, o);
const DRAWN = {
  wood: [[0.196, 0.090, 0.037], worked('wood', { tint: [1.72, 1.95, 2.30], gloss: 0.8, bump: 1.2 })],
  floor: [[0.171, 0.081, 0.035], worked('wood', { tint: [1.50, 1.76, 2.20], gloss: 1.1, bump: 1.0 })],
  art: [[0.245, 0.125, 0.056], carved('art', { gloss: 0.9 })],
  table: [[0.315, 0.152, 0.061], carved('table', { tint: [1.28, 1.38, 1.60], gloss: 1.1, open: 0.3, top: 1 })],
  things: [[0.457, 0.308, 0.178], carved('things', { gloss: 1.0, open: 0.3 })],
  fur: [[0.232, 0.172, 0.120], CUT('fur', { rough: 0.88, gloss: 0.5 }), { sheet: true, cut: at('nor-s/fur.cut') }],
  leaf: [[0.216, 0.189, 0.084], CUT('plants', { rough: 0.8, gloss: 0.6, thin: 0.3 }), { sheet: true, cut: at('nor-s/plants.cut') }],
  snow: [[0.66, 0.70, 0.757], worked('snow', { gloss: 0.6 })],
  ember: [[0.05, 0.028, 0.018], { c: 'things-c', n: 'things-n', tint: [0.22, 0.16, 0.14], rough: 0.95, gloss: 0.3, glow: [1.5, 0.29, 0.024], most: 1 }],
  smoke: [[0, 0, 0], { kind: 'veil', r: 'mist-r', glow: [1, 1, 1], thick: 1, roll: 0.0022 }, { clear: true, sheet: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe, lath } = stuffs(['oak', 'birch', 'cut', 'rope', 'iron', 'fur', 'bronze', 'bone', 'gold', 'silver', 'red', 'ochre', 'apple', 'soot', 'wool', 'leather']);
const PIX = 2048, V = (y) => 1 - y / PIX, T = {};
for (const [n, [y, h, m]] of Object.entries(BANDS)) { const e = ['gold', 'wood', 'red', 'black'].includes(n) ? 8 : 1.5; T[n] = { v0: V(y + h - e), v1: V(y + e), h: h - 2 * e, m, n: PIX / m }; }
L.trims({ w: 12, bands: T });
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PIX, V(y + 3 + (h - 6) * (1 - b))]; };
const picture = (name, o, u, v, w, h, opt) => plane('art', o, u, v, w, h, ON({ uv: (s, t) => spot(name, s, t) }, opt));
// a run of a carved band on a flat board: from o, along u, its upper edge towards v
const strip = (band, o, u, v, w, h, opt) => { const B = T[band], k = Math.max(1, Math.round(w * B.h / (B.m * h))) / B.n, a = (opt && opt.u0) || 0; plane('art', o, u, v, w, h, ON({ vert: true, nu: Math.max(1, Math.ceil(w / 3.2)), uv: (s, t) => [a + (opt && opt.back ? 1 - s : s) * k, B.v0 + (B.v1 - B.v0) * t] }, opt)); };
let board = 0; const grain = (across, along, k) => [(((k === undefined ? board : k) % 4) + 0.07 + 0.86 * across) / 4, along / 6 + (k === undefined ? board : k) * 0.37];       // one board of the four on the picture of wood
// a squared timber from p to q, w wide along `side`, d thick; every 3 units its light is taken anew
function beam(p, q, w, d, o) {
  o = o || {}; const u = add3(q, p, -1), len = Math.hypot(...u), D = nrm(u), A = nrm(o.across || cross(Math.abs(D[1]) > 0.9 ? [0, 0, 1] : UP, D)), B = cross(D, A), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], skip = o.skip || ''; board++;
  C.forEach((c, i) => { if (skip.includes(String(i))) return; const e = C[(i + 1) % 4], a = add3(add3(p, A, c[0] * w / 2), B, c[1] * d / 2), f = [e[0] - c[0], e[1] - c[1]], l = i % 2 ? d : w; plane(o.m || 'wood', a, add3(A.map((x) => x * f[0] / 2), B, f[1] / 2), D, l, len, ON({ vert: true, nv: Math.max(1, Math.ceil(len / 3.4)), uv: (s, t) => grain(s, t * len) }, o)); });
  if (o.ends) for (const [e, g] of [[p, -1], [q, 1]]) { const n = D.map((x) => x * g); plane('things', add3(add3(e, A, -w / 2 * g), B, -d / 2), A.map((x) => x * g), B, w, d, ON({ vert: true, uv: (s, t) => of('cut')(0.15 + s * 0.7, 0.15 + t * 0.7) }, o)); void n; }
}
// a bracket that holds two timbers: a board with a hollow curve, in the plane of a and b, from o along a (la) and along b (lb), d thick
function knee(o, a, b, la, lb, d, opt) {
  const n = nrm(cross(a, b)), pts = [[0, 0], [la, 0]], N = 7; for (let i = 1; i < N; i++) { const q = i / N * Math.PI / 2; pts.push([la - la * 0.93 * Math.sin(q) + 0.07 * la * (1 - Math.sin(q)), lb - lb * 0.93 * Math.cos(q) - 0.07 * lb * Math.cos(q)]); } pts.push([0, lb]); board++;
  const P = (q, e) => add3(add3(add3(o, a, q[0]), b, q[1]), n, e), k = board;
  for (const e of [1, -1]) flat('wood', outline(pts), add3(o, n, e * d / 2), a, b, ON({ vert: true, flip: e < 0, uv: (x, y) => grain(Math.min(1, y / lb), x, k) }, opt));
  const E = pts.slice(1, -1).concat([pts[pts.length - 1]]); sheet('art', (s, t) => { const i = Math.min(E.length - 2, Math.floor(s * (E.length - 1) + 1e-9)), f = s * (E.length - 1) - i; return P([mix(E[i][0], E[i + 1][0], f), mix(E[i][1], E[i + 1][1], f)], (t - 0.5) * d); }, E.length - 1, 1, 1, 1, ON({ vert: true, uv: (s, t) => [s * 5 / T.tooth.n, mix(T.tooth.v0, T.tooth.v1, t)] }, opt));
}
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);
const towards = (p, d, s) => new THREE.Matrix4().compose(new V3(...p), new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), new V3(...d).normalize()), new V3(s || 1, s || 1, s || 1));
const M = (m, x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r)), ball = (f, r, m, tint, n) => geo('things', new THREE.SphereGeometry(r, ...(n || [10, 7])), m, lump(f, tint)), hoop = (f, r, w, m, tint, n) => geo('things', new THREE.TorusGeometry(r, w, ...(n || [5, 16])), m, lump(f, tint));
const LOG = [0.62, 0.52, 0.46];
function log(a, b, r, o) { o = o || {}; const d = add3(b, a, -1), n = o.n || 8; pipe('oak', [a, b], [r, r * 0.94], o.mx, { segs: 1, radial: n, tint: o.tint || LOG }); for (const [p, e, q] of [[a, -1, r], [b, 1, r * 0.94]]) geo('things', new THREE.CircleGeometry(q, n), o.mx ? o.mx.clone().multiply(towards(p, d.map((x) => x * e))) : towards(p, d.map((x) => x * e)), lump('cut', o.end)); }
const chain = (a, b, r, m) => { const n = Math.max(2, Math.round(Math.hypot(...add3(b, a, -1)) / (r * 2.05))); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = [0, 1, 2].map((k) => mix(a[k], b[k], t)), q = towards(p, add3(b, a, -1)).multiply(xf(0, 0, 0, 0, [0.72, 0.72, 1.25], Math.PI / 2, 0)).multiply(xf(0, 0, 0, i % 2 ? Math.PI / 2 : 0)); geo('things', new THREE.TorusGeometry(r, r * 0.30, 3, 7), m ? m.clone().multiply(q) : q, lump('iron', [0.7, 0.7, 0.75])); } };

// ---- the floor, the raised sides, the walls, the roof ----------------------------------------------------------------------
{
  const run = (x, z) => [x / 6, -z / 6];
  for (const [z0, z1] of [[NZ - 0.6, -9], [9, SZ + 0.6]]) plane('floor', [-18.7, FL, z1], [1, 0, 0], [0, 0, -1], 37.4, z1 - z0, ON(GROUND, { k: 0.8, uv: (s, t) => run(-18.7 + 37.4 * s, z1 + (z0 - z1) * t) }));
  for (const q of [-1, 1]) plane('floor', [q > 0 ? 8.5 : -18.7, FL, 9], [1, 0, 0], [0, 0, -1], 10.2, 18, ON(GROUND, { k: 0.8, uv: (s, t) => run((q > 0 ? 8.5 : -18.7) + 10.2 * s, 9 - 18 * t) })); plane('floor', [-8.5, FL, 9], [1, 0, 0], [0, 0, -1], 17, 18, ON(GROUND, { k: 0.3, uv: (s, t) => run(-8.5 + 17 * s, 9 - 18 * t) }));
  for (const q of [-1, 1]) {
    const E = { side: q > 0 ? 'e' : 'w' }, x0 = q * 18.7, x1 = q * WX;
    plane('floor', q > 0 ? [x0, PY, SZ + 0.6] : [x1, PY, SZ + 0.6], [1, 0, 0], [0, 0, -1], WX - 18.7, SZ - NZ + 1.2, ON(E, { k: 0.8, uv: (s, t) => run(mix(q > 0 ? 18.7 : -WX, q > 0 ? WX : -18.7, s) + 3, SZ - (SZ - NZ) * t) }));
    const u = [0, 0, q > 0 ? 1 : -1], o = (y) => [x0, y, q > 0 ? NZ - 0.6 : SZ + 0.6]; strip('ring', o(PY - 1.55), u, UP, SZ - NZ + 1.2, 1.35, E); for (const [y, h] of [[FL, 0.35], [PY - 0.20, 0.20]]) strip('red', o(y), u, UP, SZ - NZ + 1.2, h, E);
    // the wall: boards standing side by side, the tapestry before them
    plane('wood', [x1, PY, q > 0 ? NZ : SZ], u, UP, SZ - NZ, roofY(WX) - PY, ON(E, { k: 0.6, tile: 6 }));
    const B = T.tapestry, len = 4.75 * B.m / B.h, n = Math.round((SZ - NZ) / len); for (let i = 0; i < n; i++) { const w = (SZ - NZ) / n, z = q > 0 ? NZ + i * w : SZ - i * w; sheet('art', (s, t) => [x1 - q * (0.10 + 0.10 * (1 + Math.sin(s * w * 1.9 + i)) * (1 - t * 0.6)), PY + 0.35 + t * 4.75, z + (q > 0 ? 1 : -1) * s * w], 24, 1, w, 4.75, ON(E, { k: 0.8, uv: (s, t) => [s, mix(B.v0, B.v1, t)], tint: [0.92, 0.88, 0.82] })); }
    pipe('oak', [[x1 - q * 0.25, PY + 5.2, NZ], [x1 - q * 0.25, PY + 5.2, SZ]], 0.12, null, ON(E, { segs: 8, radial: 5 }));
  }
  // the roof: boards from the eaves to the ridge; two holes in it let the smoke out and the sky in
  const HOLES = [[-21, -10.5], [11, 21]], rise = Math.SQRT2;
  for (const q of [-1, 1]) {
    const slope = (z0, z1, x0, x1, k) => sheet('wood', (s, t) => { const x = mix(x1, x0, t); return [q * x, roofY(x), mix(z0, z1, q > 0 ? 1 - s : s)]; }, 1, Math.max(1, Math.round((x1 - x0) / 8)), z1 - z0, (x1 - x0) * rise, ON(ROOF, { k, flip: true, uv: (s, t) => [mix(z0, z1, q > 0 ? 1 - s : s) / 6, mix(x1, x0, t) * rise / 6] }));
    slope(NZ - 1.6, SZ + 0.6, 3.2, WX, 0.6); let z = NZ - 1.6; for (const [a, b] of HOLES) { slope(z, a, 0, 3.2, 0.6); z = b; } slope(z, SZ + 0.6, 0, 3.2, 0.6);
    for (const [a, b] of HOLES) beam([q * 3.2, roofY(3.2) - 0.2, a], [q * 3.2, roofY(3.2) - 0.2, b], 0.5, 0.8, ON(ROOF));
  }
  for (const [a, b] of HOLES) for (const z of [a, b]) for (const q of [-1, 1]) beam([0, RIDGE - 0.2, z], [q * 3.4, roofY(3.4) - 0.2, z], 0.5, 0.7, ROOF);
}

// ---- posts, beams, rafters -----------------------------------------------------------------------------------------------------
const SHAFT = (h) => pf(1.18, 0).band('black').l(1.18, 0.55).band('wood').c(0.96, 1.0, -0.3, 2).l(0.93, 2.0).band('rope').l(0.95, 2.35).band('beast').l(0.88, 5.2).band('rope').l(0.90, 5.55).band('wood').l(0.84, 7.3).band('gold').l(0.88, 7.44).band('ring').l(0.80, 9.0).band('gold').l(0.85, 9.14).band('wood').l(0.79, 11.0)
  .band('rope').l(0.82, 11.35).band('plait').l(0.77, 13.4).band('gold').l(0.82, 13.55).band('wood').l(0.77, 15.2).band('rope').l(0.84, 15.55).band('runes').l(0.86, 16.5).band('tooth').c(1.22, h - 1.0, -0.12, 3).band('black').l(1.25, h - 0.4).l(1.0, h);
const POST = (x, z, name, S) => { if (name) part(name); turn('art', SHAFT(HEAD - FL), 14, xf(x, FL, z, (x + z) * 0.7), S || {}); if (name) part(''); };
const ASIDE = [];
for (const q of [-1, 1]) for (const z of ZS) { const aside = Math.abs(z) === 6, n = aside ? `post${q > 0 ? 'e' : 'w'}${z > 0 ? 's' : 'n'}` : ''; if (aside) ASIDE.push(n); if (z !== NZ) POST(q * PX, z, n); else POST(q * PX, z, '', { side: 'n' }); }
for (const q of [-1, 1]) {
  const S = { side: q > 0 ? 'e' : 'w' }, x = q * PX, u = [0, 0, q > 0 ? 1 : -1], z0 = q > 0 ? NZ : SZ;
  strip('ring', [x - q * 0.62, HEAD - 0.05, z0], u, UP, SZ - NZ, 1.25, S); beam([x, HEAD + 0.55, NZ - 1.4], [x, HEAD + 0.55, SZ], 1.2, 1.24, ON(S, { skip: q > 0 ? '3' : '1' }));      // the plate on the posts' heads: its inner side carved
  for (const x1 of [9.5, 23.6]) beam([q * x1, roofY(x1) - 0.95, NZ - 1.4], [q * x1, roofY(x1) - 0.95, SZ], 0.7, 0.7, ON(ROOF, { across: nrm([1, -q, 0]) }));
}
beam([0, RIDGE - 0.9, NZ - 1.6], [0, RIDGE - 0.9, SZ], 0.8, 0.9, ROOF);
for (let i = 0; i <= 10; i++) { const z = mix(NZ, SZ, i / 10); for (const q of [-1, 1]) beam([q * (WX + 0.2), roofY(WX) - 0.6, z], [q * 0.2, RIDGE - 0.7, z], 0.62, 0.7, ON(ROOF, { across: [0, 0, 1], skip: '2' })); }
// tie beams over the hall, carved with beasts, on them the king posts and their struts
for (const z of [NZ, -17, 17, SZ]) {
  const S = { side: z < -20 ? 'n' : z > 20 ? 's' : z < 0 ? 'n' : 's' }, y = HEAD - 1.3; for (const q of [-1, 1]) if (!(z === SZ && q > 0)) strip('beast', [-PX * q, y, z + q * 0.55], [q, 0, 0], UP, PX * 2, 1.75, S);
  beam([-PX, y + 0.875, z], [PX, y + 0.875, z], 1.1, 1.75, ON(S, { across: [0, 0, 1], skip: '13' })); beam([0, y + 1.7, z], [0, RIDGE - 1, z], 0.9, 0.9, S);
  for (const q of [-1, 1]) { beam([q * 0.4, y + 3.0, z], [q * 8.6, roofY(8.6) - 1.0, z], 0.6, 0.6, ON(S, { across: [0, 0, 1] })); if (z !== NZ) knee([q * (PX - 0.75), y - 0.05, z], [-q, 0, 0], [0, -1, 0], 4.6, 4.2, 0.55, S); }
}

// ---- both gables: open to the fjord in the north, boarded in the south ----------------------------------------------------------------
for (const q of [-1, 1]) {
  const a = PX + 0.2, S = { side: 'n' }, pts = [[0, 0], [WX - a, 0], [WX - a, roofY(WX) - FL], [0, roofY(a) - FL]]; flat('wood', outline(pts), [q * a, FL, NZ - 0.5], [q, 0, 0], UP, ON(S, { flip: q < 0, k: 0.6, uv: (x, y) => [x / 6, y / 6] }));
  // the great doors, thrown open: planks, bands of iron, a carved board across each
  const m = xf(q * (PX + 0.2), FL, NZ - 1.0, q > 0 ? -1.86 : Math.PI + 1.86), w = 12.5, h = 16.2, D = 0.5; for (const e of [1, -1]) { const g = (x, y, d) => new V3(x, y, d).applyMatrix4(m).toArray(), dir = (x, y, z) => new V3(x, y, z).transformDirection(m).toArray(); plane('wood', g(e > 0 ? 0 : w, 0, e * D / 2), dir(e, 0, 0), UP, w, h, ON(OUT, { vert: true, nu: 3, nv: 4, tile: 6 })); if (e * q > 0 || true) for (const y of [2.2, 10.6]) plane('art', g(e > 0 ? 0.7 : w - 0.7, y, e * (D / 2 + 0.05)), dir(e, 0, 0), UP, w - 1.4, (w - 1.4) * 260 / 688, ON(OUT, { vert: true, nu: 3, uv: (s, t) => spot(y < 5 ? 'door' : 'chest', s, t) })); for (const y of [1.2, 8.4, 15.4]) plane('things', g(e > 0 ? 0 : w, y - 0.3, e * (D / 2 + 0.07)), dir(e, 0, 0), UP, w, 0.6, ON(OUT, { vert: true, nu: 4, tint: [0.62, 0.62, 0.66], uv: (s, t) => of('iron')(s * 8, t * 0.4) })); }
}
{
  const S = { side: 's' }, pts = [[-WX, 0], [WX, 0], [WX, roofY(WX) - FL], [0, RIDGE - FL], [-WX, roofY(WX) - FL]]; flat('wood', outline(pts.map(([x, y]) => [-x, y]).reverse()), [0, FL, SZ + 0.3], [-1, 0, 0], UP, ON(S, { k: 0.7, uv: (x, y) => [x / 6, y / 6] }));
  strip('runes', [-PX, FL + 0.02, NZ - 0.62], [1, 0, 0], UP, PX * 2, 0.01, { side: 'n' });
  beam([-PX, FL + 0.12, NZ - 0.3], [PX, FL + 0.12, NZ - 0.3], 1.4, 0.5, { side: 'n', across: [0, 0, 1] });                  // the threshold
}

// ---- the dragon posts: two at the gate, two at the high seat ---------------------------------------------------------------------------
const DRAGON = (x, y, z, ry, s, S) => use(at('nor-parts/dragon.part'), xf(x, y, z, ry, s), S);
for (const q of [-1, 1]) { const x = q * 14.7, z = NZ + 1.0, S = { side: 'n' }; turn('art', pf(1.05, 0).band('black').l(1.05, 0.7).band('red').c(0.86, 1.1, -0.3, 2).band('rope').l(0.84, 1.45).band('beast').l(0.80, 4.4).band('rope').l(0.82, 4.75).band('plait').l(0.78, 6.6).band('gold').l(0.88, 6.8).band('red').l(0.72, 7.0).l(0.1, 7.05), 14, xf(x, FL, z), S); DRAGON(x, FL + 6.9, z, -q * 0.62, 1.75, S); }

// ---- the long hearths ---------------------------------------------------------------------------------------------------------------------
const rock = (m, w, h, d, k, S) => { const g = new THREE.SphereGeometry(1, 9, 6), P = g.attributes.position; for (let i = 0; i < P.count; i++) { let p = [P.getX(i), P.getY(i), P.getZ(i)]; p = p.map((x) => Math.sign(x) * Math.pow(Math.abs(x), 0.62)); const f = 0.92 + 0.22 * (noise(p[0] * 1.6 + k * 3.1, p[1] * 1.6 + p[2] * 1.3 + k) - 0.5); P.setXYZ(i, p[0] * w / 2 * f, p[1] * h / 2 * f, p[2] * d / 2 * f); } g.computeVertexNormals(); geo('things', g, m, ON(lump('bone', [0.150, 0.155, 0.175].map((x) => x * (0.75 + 0.5 * R()))), S)); };
const HEARTHS = [[0, -16.6, 5.2, 'n'], [0, 15.6, 3.2, 's']];
for (const [x, z, a, s] of HEARTHS) {
  const S = { side: s }, b = 2.5; plane('things', [x - b, FL + 0.30, z + a], [1, 0, 0], [0, 0, -1], b * 2, a * 2, ON(S, { vert: true, nu: 4, nv: 8, tint: [1.6, 1.5, 1.5], uv: (u, v) => of('soot')(u * 2, v * 4) }));
  const ringed = []; for (let k = -b; k <= b + 0.01; k += 1.25) ringed.push([k, a], [k, -a]); for (let k = -a + 1.3; k < a - 0.4; k += 1.3) ringed.push([-b - 0.1, k], [b + 0.1, k]); ringed.forEach(([u, v], i) => rock(xf(x + u, FL + 0.42, z + v, R() * 0.5 + (Math.abs(u) > b ? 1.57 : 0)), 1.35, 1.05, 1.1, i + z, S));
  plane('leaf', [x - 4.6, FL + 0.03, z + a + 2.0], [1, 0, 0], [0, 0, -1], 9.2, a * 2 + 4, ON(S, { vert: true, nu: 2, nv: 3, tint: [0.42, 0.40, 0.39], uv: (u, v) => { const [X, Y, W, H] = PLANTS.ash; return [(X + W * u) / 1024, 1 - (Y + H * (1 - v)) / 1024]; } }));
  const n = Math.round(a * 1.7); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 - 1, k = z + t * (a - 1.1), q = i % 2 ? 1 : -1; log([x - q * (1.7 + 0.3 * R()), FL + 0.55, k - 0.9 + R() * 0.5], [x + q * (0.5 + 0.5 * R()), FL + 1.35 + 0.35 * R(), k + 0.8 - R() * 0.5], 0.27 + 0.07 * R(), { n: 7, tint: [0.42, 0.34, 0.30], end: [0.5, 0.4, 0.34] }); }
  for (let i = 0; i < a * 9; i++) { const u = (R() * 2 - 1) * 1.6, v = (R() * 2 - 1) * (a - 0.9), g = new THREE.IcosahedronGeometry(0.30, 0), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const f = 0.8 + 0.5 * noise(P.getX(k) * 9 + i, P.getY(k) * 9 + P.getZ(k) * 5); P.setXYZ(k, P.getX(k) * f, P.getY(k) * f * 0.7, P.getZ(k) * f); } g.computeVertexNormals(); geo('ember', g, xf(x + u, FL + 0.48 + 0.25 * (1 - Math.abs(u) / 1.6), z + v, R() * 6), ON(lump('soot'), S)); }
  const f = Math.round(a / 1.7); for (let i = 0; i < f; i++) { const k = z + ((i + 0.5) / f * 2 - 1) * (a - 0.9); fires.push({ at: [x, FL + 0.55, k], w: 4.0, h: (s === 'n' ? 6.6 : 4.0) * (0.86 + 0.28 * ((i * 0.618) % 1)), n: 2, round: true }); }
  burn(x, FL + 2.9, z, 0.95, s === 'n' ? [690, 336, 130] : [560, 272, 104], true);
  if (s === 'n') steam.push({ at: [x, FL + 5.0, z], w: 9, h: 27, ink: [0.17, 0.145, 0.135, 0.10], pace: 0.05 });
}
// a cauldron on a tripod beside the north hearth, over embers of its own
{
  const S = { side: 'n' }, x = 6.9, z = -15.4, m = xf(x, 0.7, z, 0.5), I = [0.55, 0.55, 0.58], ap = 6.1; made('iron', pf(0.02, -1.55).c(1.05, -1.15, 0.12, 4).c(1.62, 0, 0.18, 4).l(1.58, 0.42).c(1.78, 0.62, -0.3, 2).l(1.66, 0.66).c(1.46, 0.30, 0.3, 2).l(1.44, 0.10), 20, m, ON(S, { tint: [0.42, 0.40, 0.40] })); made('leather', pf(1.46, 0.28).l(0, 0.28), 16, m, ON(S, { tint: [0.9, 0.7, 0.5] }));
  for (const q of [-1, 1]) hoop('iron', 0.24, 0.06, M(m, q * 1.72, 0.62, 0, Math.PI / 2), [0.6, 0.6, 0.62], [4, 9]); pipe('iron', [[-1.72, 0.8, 0], [-1.45, 2.3, 0], [0, 3.1, 0], [1.45, 2.3, 0], [1.72, 0.8, 0]], 0.085, m, ON(S, { segs: 14, radial: 5, tint: I })); chain([x, 6.6, z], [x, 3.75, z], 0.24);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4, c = Math.cos(a), d = Math.sin(a); pipe('iron', [[x + c * 3.3, FL, z + d * 3.3], [x + c * 0.12, 6.9, z + d * 0.12], [x - c * 0.35, 7.7, z - d * 0.35]], 0.115, null, ON(S, { segs: 6, radial: 6, tint: I })); } hoop('iron', 0.26, 0.08, (() => { const q = xf(x, 6.85, z); q.multiply(xf(0, 0, 0, 0, 1, Math.PI / 2)); return q; })(), I, [5, 12]);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; rock(xf(x + Math.cos(a) * 1.75, FL + 0.34, z + Math.sin(a) * 1.75, -a), 0.85, 0.85, 1.1, i * 1.7, S); } for (let i = 0; i < 20; i++) { const a = R() * TAU, d = R() * 1.2; geo('ember', new THREE.IcosahedronGeometry(0.27, 0), xf(x + Math.cos(a) * d, FL + 0.35 + 0.2 * (1 - d), z + Math.sin(a) * d, R() * 6), ON(lump('soot'), S)); }
  fires.push({ at: [x, FL + 0.4, z], w: 1.9, h: 2.5, n: 2, round: true }); burn(x, FL + 1.4, z, 0.4, [240, 115, 44], true); steam.push({ at: [x, 1.1, z], w: 2.4, h: 4.6 });
}
// lamps of soapstone over the benches, one in the middle of each bay
for (const q of [-1, 1]) for (const z of [-22.5, -11.5, 0, 11.5, 22.5]) {
  const S = { side: NAMES[q > 0 ? (z < 0 ? 1 : z ? 3 : 2) : (z < 0 ? 7 : z ? 5 : 6)] }, x = q * 22.6, y = 4.3; made('bone', pf(0.08, 0).c(0.62, 0.30, 0.22, 3).l(0.66, 0.42).l(0.56, 0.42).c(0.05, 0.16, -0.2, 2), 14, xf(x, y, z), ON(S, { tint: [0.34, 0.34, 0.36] })); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; pipe('iron', [[x + Math.cos(a) * 0.6, y + 0.4, z + Math.sin(a) * 0.6], [x, y + 1.7, z]], 0.028, null, ON(S, { segs: 1, radial: 3 })); }
  pipe('iron', [[x, y + 1.7, z], [x, roofY(22.6) - 0.1, z]], 0.035, null, ON(S, { segs: 1, radial: 4 })); flames.push([x, y + 0.58, z, '', 0, 1.7]); const w = q > 0 && !z ? 0.4 : 1; burn(x, y + 0.85, z, 0.20, [380 * w, 222 * w, 106 * w], true); burn(x, y - 0.35, z, 0.20, [330 * w, 193 * w, 92 * w], true);
}

// ---- shields along both sides, under the plates ------------------------------------------------------------------------------------------------
const disc = (name, r, m, o, n) => { const g = new THREE.CircleGeometry(r, n || 22), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, ...spot(name, U.getX(i), U.getY(i))); geo('art', g, m, o); };
function shield(i, m, r, S) { disc('shield' + (i % 6), r, M(m, 0, 0, 0.09), S); const h = of('leather'), n = 22; sheet('things', (s, t) => { const a = s * TAU; return new V3(Math.cos(a) * r, Math.sin(a) * r, 0.09 - 0.2 * t).applyMatrix4(m).toArray(); }, n, 1, 1, 1, ON(S, { vert: true, flip: true, tint: [0.6, 0.5, 0.42], uv: (s, t) => h(s * 8, t * 0.2) })); const g = new THREE.SphereGeometry(r * 0.24, 10, 4, 0, TAU, 0, Math.PI / 2); g.rotateX(Math.PI / 2); g.scale(1, 1, 0.75); geo('things', g, M(m, 0, 0, 0.10), ON(lump('iron', [0.85, 0.85, 0.9]), S)); }
{
  let k = 0; for (const q of [-1, 1]) for (let b = 0; b < 5; b++) { const S = { side: NAMES[[[7, 6, 6, 6, 5], [1, 2, 2, 2, 3]][q > 0 ? 1 : 0][b]] }, z0 = ZS[b], z1 = ZS[b + 1]; for (let i = 0; i < 4; i++, k++) shield(k * 5 + b, xf(q * (PX - 0.15), 12.35, mix(z0, z1, (i + 0.5) / 4 * 0.80 + 0.10), -q * Math.PI / 2, 1, 0.10, (k * 0.9) % 0.5 - 0.25), 1.28, S); }
  for (const q of [-1, 1]) pipe('oak', [[q * (PX - 0.05), 13.7, NZ], [q * (PX - 0.05), 13.7, SZ]], 0.10, null, { side: q > 0 ? 'e' : 'w', segs: 6, radial: 4 });
}

// ---- furs -------------------------------------------------------------------------------------------------------------------------------------------
// kind: 0 reindeer, 1 bear; P(u, v) -> [place, facing] with u, v from -1 to 1 (v = -1: the neck)
function hide(kind, P, S, lift) {
  const n = 7; for (let j = 0; j < 4; j++) { const pos = [], nor = [], uv = [], idx = []; for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const [p, q] = P(a / n * 2 - 1, b / n * 2 - 1); pos.push(...add3(p, q, 0.03 + j * (lift || 0.048))); nor.push(...q); uv.push((j + 0.015 + 0.97 * a / n) / 4, 1 - (kind + 0.015 + 0.97 * b / n) / 2); }
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const c = b * (n + 1) + a; idx.push(c, c + 1, c + n + 1, c + 1, c + n + 2, c + n + 1); } mesh('fur', pos, nor, uv, idx, null, S); }
}
// over the front edge of a bench along a side wall: q the side, z its middle
const overEdge = (q, z, w, l, turn, y, x0) => (u, v) => { const X = v * l, Z = u * w, c = Math.cos(turn || 0), s = Math.sin(turn || 0), a = X * c - Z * s, b = X * s + Z * c, e = (x0 === undefined ? 18.7 : x0), h = y === undefined ? PY : y, d = e - 0.1 - (22.6 + a - 0); if (d < 0) return [[q * (22.6 + a), h + 0.02 + 0.05 * noise(a * 2, b * 2), z + b], [0, 1, 0]]; const t = Math.min(1, d / 0.5); return [[q * (e - 0.12 - 0.05 * t), h - d * 0.96, z + b], nrm([-q * t, 1 - t, 0])]; };
hide(0, overEdge(-1, -10.6, 5.4, 6.4, 0.15), { side: 'w' }); hide(1, overEdge(1, -11.0, 5.6, 6.4, -0.2), { side: 'e' }); hide(0, overEdge(1, 11.6, 5.4, 6.3, 0.25), { side: 'e' }); hide(1, overEdge(-1, 9.0, 5.6, 6.4, -0.1), { side: 'w' });

// ---- west: the loom; the hound on its fur; a chest ----------------------------------------------------------------------------------------------------
{
  const S = { side: 'w' }, m = xf(-27.0, PY, 0.2, Math.PI / 2), H = 7.4, lean = 0.9, W = 3.5;            // it leans against the wall; seen from +x
  for (const q of [-1, 1]) { beam(new V3(q * W, 0, lean + 0.5).applyMatrix4(m).toArray(), new V3(q * W, H, 0).applyMatrix4(m).toArray(), 0.55, 0.40, S); pipe('oak', [[q * W, 3.4, 0.9], [q * W, 3.3, 2.0]], 0.13, m, ON(S, { segs: 1, radial: 5 })); }
  const g = (x, t, d) => new V3(x, H * t, mix(lean + 0.5, 0, t) + (d || 0)).applyMatrix4(m).toArray(); log(g(-W - 0.7, 0.985, 0.3), g(W + 0.7, 0.985, 0.3), 0.26, { tint: [0.9, 0.8, 0.7] }); log(g(-W - 0.2, 0.44, 1.05), g(W + 0.2, 0.44, 1.05), 0.12, { n: 6 }); log(g(-W + 0.1, 0.16, 0.25), g(W - 0.1, 0.16, 0.25), 0.14, { n: 6 });
  sheet('art', (s, t) => g(mix(-W + 0.4, W - 0.4, s), mix(0.55, 0.97, t), 0.32 + 0.03 * Math.sin(s * 14)), 6, 2, 1, 1, ON(S, { vert: true, uv: (s, t) => spot('cloth', s, 0.35 + 0.65 * t) })); const w = of('wool', 1);
  for (let i = 0; i < 26; i++) { const x = mix(-W + 0.45, W - 0.45, i / 25), d = i % 2 ? 0.75 : 0.18; pipe('wool', [g(x, 0.55, 0.36), g(x, 0.30, 0.36 + d * 0.6), g(x + (R() - 0.5) * 0.08, 0.085, d)], 0.060, null, ON(S, { segs: 2, radial: 4, tint: [0.95, 0.9, 0.8] })); if (i % 2) hoop('bone', 0.21, 0.10, towards(g(x + 0.1, 0.055, d), [1, 0.2, i % 4 ? 0.2 : -0.2]), [0.55, 0.42, 0.34], [5, 9]); } void w;
  // a basket of wool, spindles
  { const b = xf(-24.4, PY, 5.6); made('rope', pf(0.02, 0).l(0.8, 0).c(1.05, 1.1, 0.12, 3).c(0.95, 1.2, 0.6, 2).l(0.85, 0.9), 16, b, ON(S, { tint: [0.8, 0.66, 0.5] })); for (const [x, z, y, c] of [[0, 0, 1.15, [1, 0.96, 0.9]], [0.5, 0.2, 1.1, [0.62, 0.14, 0.10]], [-0.45, 0.25, 1.12, [0.16, 0.26, 0.42]], [0.05, -0.5, 1.1, [0.95, 0.66, 0.26]]]) ball('wool', 0.42, M(b, x, y, z), c, [12, 8]); }
  // the hound
  const h = xf(-21.6, PY + 0.22, -9.4, 1.15, 4.6); part('hound'); pivots.hound = [-21.6, PY, -9.4]; use(at('hparts/hound.part'), h, { tint: [1.75, 1.70, 1.62] }); moves.push({ part: 'hound', time: 3.9, breathe: { at: pivots.hound, by: [0.006, 0.022, 0.012] } }); const root = new V3(0, 0.235, -0.52).applyMatrix4(h).toArray(); part('tail'); pivots.tail = root; use(at('hparts/tail.part'), h, { tint: [1.75, 1.70, 1.62] }); moves.push({ part: 'tail', time: 2.6, swing: { at: root, axis: [0, 1, 0], by: 0.13 } }); part('');
  // a chest with a carved front
  { const c = xf(-24.6, PY, 13.4, Math.PI / 2), w = 5.6, d = 2.7, y = 2.1; const P = (x, y, z) => new V3(x, y, z).applyMatrix4(c).toArray(), D = (x, y, z) => new V3(x, y, z).transformDirection(c).toArray(); plane('art', P(-w / 2, 0.35, d / 2), D(1, 0, 0), UP, w, y, ON(S, { vert: true, nu: 3, uv: (s, t) => spot('chest', s, t) })); for (const q of [-1, 1]) { plane('wood', P(q * w / 2, 0.35, q * d / 2), D(0, 0, -q), UP, d, y, ON(S, { vert: true, uv: (s, t) => grain(t, s * d, 1) })); for (const e of [-1, 1]) stick('oak', 0.36, y + 0.55, 0.36, M(c, q * (w / 2 - 0.05), y / 2 + 0.2, e * (d / 2 - 0.05)), S); }
    const f = (s) => { const a = Math.PI * s; return [Math.cos(a), Math.sin(a)]; }; sheet('wood', (s, t) => { const [z, q] = f(s); return P(mix(-w / 2 - 0.12, w / 2 + 0.12, t), y + 0.35 + q * 0.75, z * (d / 2 + 0.1)); }, 7, 2, 1, 1, ON(S, { vert: true, flip: true, uv: (s, t) => grain(s, t * w, 2) })); for (const x of [-1.9, 0, 1.9]) sheet('things', (s, t) => { const [z, q] = f(s); return P(x + (t - 0.5) * 0.42, y + 0.35 + q * 0.79, z * (d / 2 + 0.14)); }, 7, 1, 1, 1, ON(S, { vert: true, flip: true, tint: [0.62, 0.62, 0.66], uv: (s, t) => of('iron')(s * 2, t * 0.3) })); stick('iron', 0.9, 0.9, 0.12, M(c, 0, y - 0.1, d / 2 + 0.06), ON(S, { tint: [0.7, 0.7, 0.74] })); }
}

// ---- east: weapons; barrels; a bed of furs -----------------------------------------------------------------------------------------------------------------
{
  const S = { side: 'e' }, X = 25.6; for (const z of [-5.6, 5.6]) beam([X, PY, z], [X, PY + 8.0, z], 0.6, 0.6, S); for (const y of [2.6, 6.7]) beam([X - 0.1, PY + y, -6.4], [X - 0.1, PY + y, 6.4], 0.5, 0.5, S);
  const blade = (f, m, w, l, th, o) => { for (const e of [1, -1]) sheet('things', (s, t) => { const u = s * 2 - 1, k = (o && o.k ? o.k(t) : Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t)) ** 0.8); return new V3(u * w * k, t * l, e * (th * (1 - Math.abs(u)) + 0.004)).applyMatrix4(m).toArray(); }, 2, 7, 1, 1, ON(S, { vert: true, flip: e < 0, tint: [0.95, 0.97, 1.02], uv: (s, t) => of(f)(s * 0.5, t * 1.6) })); };
  [[-4.9, 0.05], [-3.9, -0.04], [-3.0, 0.07]].forEach(([z, a], i) => { const m = xf(X - 0.75, PY, z, Math.PI / 2, 1, 0, a), h = 6.7 + i * 0.25; pipe('birch', [[0, 0, 0], [0, h, 0]], 0.11, m, ON(S, { segs: 3, radial: 6, tint: [0.8, 0.72, 0.62] })); made('iron', pf(0.15, h - 0.2).l(0.075, h + 0.7), 7, m, S); blade('silver', M(m, 0, h + 0.45, 0), 0.32, 1.9, 0.09); });      // spears
  [[-1.5, 0.10], [0.25, -0.08]].forEach(([z, a], i) => { const m = xf(X - 0.85, PY + 0.1, z, Math.PI / 2, 1, 0, a); pipe('oak', [[0, 0, 0], [0.05, 3.6, 0], [0, 7.4, 0]], 0.14, m, ON(S, { segs: 4, radial: 7, tint: [1.4, 1.3, 1.2] })); for (const e of [1, -1]) sheet('things', (s, t) => { const w = mix(0.42, 1.45, Math.pow(t, 1.5)), y = 6.6 + (s - 0.5) * 2 * w - 0.22 * t, x = 0.1 + t * 1.95 - 0.32 * Math.pow(Math.abs(s - 0.5) * 2, 2) * t; return new V3(x * (i ? 1 : -1), y, e * 0.17 * (1 - t) + e * 0.012).applyMatrix4(m).toArray(); }, 6, 6, 1, 1, ON(S, { vert: true, flip: (e > 0) === !!i, tint: [1.25, 1.27, 1.35], uv: (s, t) => of('iron')(s, t) })); });      // broad axes
  for (const z of [2.0, 3.3]) { const m = xf(X - 0.65, PY + 7.1, z, Math.PI / 2, 1, 0, Math.PI); blade('silver', M(m, 0, 0.6, 0), 0.27, 5.3, 0.06, { k: (t) => (t < 0.86 ? 1 - 0.18 * t : (1 - t) / 0.14 * 0.85) }); stick('gold', 1.3, 0.24, 0.30, M(m, 0, 0.5, 0), S); pipe('leather', [[0, 0.45, 0], [0, -0.65, 0]], 0.13, m, ON(S, { segs: 1, radial: 6 })); geo('things', new THREE.SphereGeometry(0.30, 9, 6), M(m, 0, -0.80, 0, 0, [1.35, 0.8, 0.7]), ON(lump('gold'), S)); }       // swords
  { const m = xf(X - 0.65, PY + 4.1, 4.75, Math.PI / 2); pipe('birch', [[0.15, -3.8, 0], [-0.50, -2.5, 0], [-0.70, 0, 0], [-0.50, 2.5, 0], [0.15, 3.8, 0]], [0.12, 0.12], m, ON(S, { segs: 14, radial: 6 })); pipe('wool', [[0.15, -3.8, 0], [0.15, 3.8, 0]], 0.028, m, ON(S, { segs: 1, radial: 3 })); }      // a bow
  shield(2, xf(X - 0.95, PY + 1.75, 1.9, -Math.PI / 2, 1, 0.20), 1.75, S); shield(4, xf(X - 1.10, PY + 1.7, -1.9, -Math.PI / 2, 1, 0.22), 1.7, S);
  const barrel = (x, y, z, r, h, q) => { const m = xf(x, y, z, R() * 6); turn('things', pf(r * 0.82, 0).c(r * 0.82, h, 0.09, 6).l(r * 0.70, h).l(r * 0.70, h - 0.16).l(0, h - 0.16), 18, m, ON(q, { uv: (t, k) => of('oak')(t * 6, k.d * 0.5), tint: [1.15, 1.05, 0.95] })); for (const k of [0.10, 0.30, 0.70, 0.90]) made('iron', pf(r * (0.835 + 0.175 * Math.sin(Math.PI * (k - 0.03))), h * k - 0.09).l(r * (0.835 + 0.175 * Math.sin(Math.PI * (k + 0.03))), h * k + 0.09), 18, m, ON(q, { tint: [0.6, 0.6, 0.64] })); };
  barrel(25.4, PY, -24.0, 1.5, 3.6, { side: 'ne' }); barrel(22.4, PY, -25.0, 1.35, 3.2, { side: 'ne' }); barrel(26.0, PY, -20.4, 1.25, 3.0, { side: 'ne' }); barrel(-25.6, PY, -23.6, 1.5, 3.6, { side: 'nw' }); barrel(-22.6, PY, -25.2, 1.3, 3.1, { side: 'nw' });
}

// ---- south: the high seat between two dragon posts, under the world tree -------------------------------------------------------------------------------------------
{
  const S = { side: 's' }, DY = FL + 1.5, z0 = 21.6; plane('floor', [-9, DY, SZ + 0.3], [1, 0, 0], [0, 0, -1], 18, SZ + 0.3 - z0, ON(S, { k: 0.8, uv: (s, t) => [s * 3, t] })); strip('beast', [9, FL + 0.1, z0], [-1, 0, 0], UP, 18, 1.4, S); for (const q of [-1, 1]) plane('wood', [q * 9, FL, q > 0 ? SZ : z0], [0, 0, -q], UP, SZ - z0, 1.5, ON(S, { vert: true, nu: 2, uv: (s, t) => grain(t, s * 6, 1) }));
  for (const q of [-1, 1]) { turn('art', pf(0.98, 0).band('black').l(0.98, 0.5).band('rope').l(0.80, 0.85).band('beast').l(0.74, 3.7).band('rope').l(0.77, 4.05).band('plait').l(0.72, 5.8).band('gold').l(0.80, 6.0).band('red').l(0.66, 6.1).l(0.1, 6.15), 14, xf(q * 4.6, DY, 25.2), S); DRAGON(q * 4.6, DY + 6.0, 25.2, Math.PI + q * 0.35, 1.6, S); }
  // the seat: a carved back, arms that end in rolls, a bear's fur
  const by = DY + 1.9; beam([-3.3, by - 0.25, 25.6], [3.3, by - 0.25, 25.6], 3.4, 0.5, ON(S, { across: [0, 0, 1] })); strip('ring', [3.3, DY, 23.88], [-1, 0, 0], UP, 6.6, 1.45, S); picture('chest', [3.3, by, 26.9], [-1, 0, 0], UP, 6.6, 3.6, ON(S, { vert: true, nu: 3, nv: 2 })); beam([-3.6, by + 3.75, 27.0], [3.6, by + 3.75, 27.0], 0.6, 0.42, ON(S, { across: [0, 0, 1] }));
  for (const q of [-1, 1]) { beam([q * 3.35, by + 1.35, 23.9], [q * 3.35, by + 1.35, 27.0], 0.5, 0.40, S); plane('wood', [q * 3.32, DY, q > 0 ? 24.0 : 27.0], [0, 0, q], UP, 3.0, 3.1, ON(S, { vert: true, uv: (s, t) => grain(s, t * 3, 2), flip: false })); hoop('oak', 0.30, 0.15, xf(q * 3.35, by + 1.35, 23.75, Math.PI / 2), [1.2, 1.1, 1], [6, 12]); }
  hide(0, (u, v) => { const w = u * 4.3, a = (v * 1.42 + 1) * 2.75; if (a < 2.3) return [[w, by + 2.4 - a + 0.05, 26.72], [0, 0, -1]]; if (a < 4.9) return [[w, by + 0.06, 26.72 - (a - 2.3)], [0, 1, 0]]; return [[w, by - (a - 4.9), 23.90], [0, 0, -1]]; }, S, 0.06);
  picture('tree', [8.4, 6.6, SZ + 0.08], [-1, 0, 0], UP, 16.8, 16.8 * 520 / 760, ON(S, { k: 1.0 })); for (const [a, b, w, h] of [[8.9, 6.1, 17.8, 0.5], [8.9, 6.6 + 11.5, 17.8, 0.5]]) strip('rope', [a, b, SZ + 0.02], [-1, 0, 0], UP, w, h, S);
  for (const q of [-1, 1]) { sheet('art', (s, t) => [q * 12.9 - (s - 0.5) * 5.2, 1.6 + t * 9.4 + 0, SZ - 0.02 - 0.10 * (1 + Math.sin(s * 15)) * (1.1 - t)], 12, 2, 5.2, 9.4, ON(S, { k: 0.9, uv: (s, t) => spot(q > 0 ? 'cloth' : 'rug', s, t) })); pipe('oak', [[q * 12.9 - 3, 11.1, SZ - 0.2], [q * 12.9 + 3, 11.1, SZ - 0.2]], 0.12, null, ON(S, { segs: 1, radial: 5 })); }
  // two ravens: both on the back of the seat
  for (const q of [-1, 1]) use(at('nor-parts/raven.part'), xf(q * 2.35, by + 3.95, 27.0, Math.PI + q * 0.75, 2.6), ON(S, { tint: [1.5, 1.5, 1.6] }));
  // braziers of iron on both sides
  for (const q of [-1, 1]) { const m = xf(q * 7.3, DY, 23.4), y = 5.2; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; pipe('iron', [[Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0], [Math.cos(a) * 0.12, 1.5, Math.sin(a) * 0.12], [0, 2.4, 0]], 0.08, m, ON(S, { segs: 5, radial: 5, tint: [0.55, 0.55, 0.58] })); } pipe('iron', [[0, 2.3, 0], [0, y, 0]], 0.10, m, ON(S, { segs: 1, radial: 6, tint: [0.55, 0.55, 0.58] })); made('iron', pf(0.1, y - 0.1).c(0.85, y + 0.55, 0.25, 4).l(0.80, y + 0.58).c(0.1, y + 0.1, -0.2, 3), 14, m, ON(S, { tint: [0.5, 0.5, 0.52] })); fires.push({ at: [q * 7.3, DY + y + 0.25, 23.4], w: 1.5, h: 2.2, n: 2, round: true }); burn(q * 7.3, DY + y + 1.3, 23.4, 0.34, [560, 274, 106], true); }
}
// torches of iron on the gate's posts
for (const q of [-1, 1]) { const x = q * (PX - 1.5), y = 6.2, z = NZ + 1.4, S = { side: 'n' }; pipe('iron', [[q * (PX - 0.6), y - 1.2, NZ + 0.7], [x, y - 1.5, z], [x, y, z]], 0.09, null, ON(S, { segs: 6, radial: 5, tint: [0.6, 0.6, 0.62] })); made('iron', pf(0.08, 0).l(0.40, 0.8).l(0.34, 0.8).l(0.05, 0.2), 9, xf(x, y - 0.1, z), ON(S, { tint: [0.6, 0.6, 0.62] })); fires.push({ at: [x, y + 0.5, z], w: 1.1, h: 1.9, n: 2, round: true }); burn(x, y + 1.4, z, 0.28, [470, 230, 88], true); }

// ---- hung up under the roof to dry: herbs, stockfish; rushes on the floor -------------------------------------------------------------------
{
  const cut = (n) => { const [X, Y, W, H] = PLANTS[n]; return (u, v) => [(X + 2 + (W - 4) * u) / 1024, 1 - (Y + 2 + (H - 4) * (1 - v)) / 1024]; };
  const hang = (n, x, z, w, h, k, S) => { const y = roofY(23.6) - 1.35, f = cut(n); for (let i = 0; i < 2; i++) { const a = k + i * 1.45, c = Math.cos(a), d = Math.sin(a), P = [], N = [], U = [], I = []; for (let v = 0; v <= 2; v++) for (const u of [0, 1]) { P.push(x + c * (u - 0.5) * w, y - h + h * v / 2, z + d * (u - 0.5) * w); N.push(...nrm([-Math.sign(x), 0.25, 0.2 * (u - 0.5)])); U.push(...f(u, v / 2)); } for (let v = 0; v < 2; v++) I.push(v * 2, v * 2 + 1, v * 2 + 2, v * 2 + 1, v * 2 + 3, v * 2 + 2); mesh('leaf', P, N, U, I, null, S); } };
  [['yarrow', -1, -15.3], ['angelica', -1, -13.9], ['yarrow', -1, -8.0], ['angelica', -1, 7.8], ['yarrow', -1, 9.2], ['yarrow', -1, 14.6], ['fish', 1, -16.0], ['fish', 1, -14.4], ['fish', 1, -8.4], ['fish', 1, 8.2], ['angelica', 1, 9.8], ['yarrow', 1, 14.8]].forEach(([n, q, z], i) => hang(n, q * 23.6, z, n === 'fish' ? 2.7 : 1.9, n === 'fish' ? 2.7 : 3.6, i * 0.8, { side: q > 0 ? 'e' : 'w' }));
  const f = cut('rushes'); for (const [x, z, r, a] of [[13.6, 3, 3.1, 0.3], [15.0, -7.5, 3.3, 1.9], [-14.2, -4, 3.2, 2.4], [-14.8, 7.0, 3.3, 0.9], [9.5, 13.5, 3.3, 4.0], [-8.6, 14.8, 3.4, 5.2], [-9.4, -14.6, 3.3, 1.2], [6.0, 21.0, 2.8, 2.9]]) { const c = Math.cos(a) * r, d = Math.sin(a) * r, y = z > 20 ? FL + 0.03 : FL + 0.03; mesh('leaf', [x - c + d, y, z - d - c, x - c - d, y, z - d + c, x + c - d, y, z + d + c, x + c + d, y, z + d - c], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [...f(0, 0), ...f(1, 0), ...f(1, 1), ...f(0, 1)], [0, 1, 2, 0, 2, 3], null, { side: 'ground', tint: [0.85, 0.80, 0.72] }); }
}

// ---- the ring of oil lamps over the table ---------------------------------------------------------------------------------------------------------------------------------
const RY = 10.4, RR = 4.6; part('chand');
{
  const I = [0.44, 0.44, 0.48]; for (const [r, y, w] of [[RR, 0, 0.16], [RR, 0.62, 0.10]]) { const g = new THREE.TorusGeometry(r, w, 6, 48); g.rotateX(Math.PI / 2); g.scale(1, y ? 1 : 1.7, 1); geo('things', g, xf(0, RY + y, 0), lump('iron', I)); }
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, x = Math.cos(a) * RR, z = Math.sin(a) * RR; pipe('iron', [[x, RY, z], [x, RY + 0.62, z]], 0.07, null, { segs: 1, radial: 5, tint: I }); made('bronze', pf(0.05, 0.60).c(0.46, 0.92, 0.25, 3).l(0.42, 0.94).c(0.05, 0.72, -0.2, 2), 12, xf(x, RY, z)); flames.push([x, RY + 1.08, z, 'chand', 0, 1.7]); burn(x, RY + 1.35, z, 0.20, [520, 305, 145], true); burn(x * 0.8, RY - 1.3, z * 0.8, 0.20, [260, 153, 74], true); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; chain([Math.cos(a) * RR, RY + 0.6, Math.sin(a) * RR], [0, RY + 8.2, 0], 0.26); } hoop('iron', 0.45, 0.11, xf(0, RY + 8.5, 0), I); chain([0, RY + 8.8, 0], [0, RIDGE - 1.2, 0], 0.34);
}
part('');

// ---- the table: one oak, a frame of knotwork, two trestles ----------------------------------------------------------------------------------------------------------------------------
{
  const X = TABLE.x, Z = TABLE.z, r = TABLE.reach, ox = 8.6, oz = 7.2; part('table'); for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) plane('table', [sx > 0 ? 0 : -X, TOP, sz > 0 ? Z : 0], [1, 0, 0], [0, 0, -1], X, Z, { k: 1.5, uv: (s, t) => { const x = sx > 0 ? s * X : X - s * X, z = sz > 0 ? Z - t * Z : t * Z; return [x / r, 1 - z / r]; } });
  sweep('art', rect(-X, -Z, X, Z), true, pf(-0.10, TOP - 1.05).band('black').l(0, TOP - 1.0).band('runes').l(0, TOP - 0.18).band('gold').c(-0.10, TOP, 0.4, 3), FLOORP(0), { vert: true, every: 2.4 }); part('under');
  plane('wood', [-X, TOP - 1.05, -Z], [1, 0, 0], [0, 0, 1], X * 2, Z * 2, { vert: true, nu: 2, nv: 2, tile: 6 });
  for (const q of [-1, 1]) { for (const e of [-1, 1]) { beam([q * ox, FL, e * oz * 0.96], [q * ox, TOP - 1.0, e * oz * 0.42], 0.9, 0.75, { across: [1, 0, 0] }); knee([q * ox, TOP - 1.05, e * oz * 0.42], [0, 0, e], [0, -1, 0], 2.6, 1.7, 0.6); } beam([q * ox, FL + 0.9, -oz * 0.84], [q * ox, FL + 0.9, oz * 0.84], 0.7, 0.6, { across: [1, 0, 0] }); }
  beam([-ox - 0.9, FL + 1.7, 0], [ox + 0.9, FL + 1.7, 0], 0.6, 0.8, { across: [0, 0, 1], ends: true }); part('');
}
part('ontable');
{
  const P = (x, z, ry, s) => xf(x, TOP + 0.005, z, ry, s), r = rng(5), dot = (f, m, x, y, z, s, tint, n) => geo('things', new THREE.SphereGeometry(s, ...(n || [10, 7])), M(m, x, y, z, r() * 6, 1, r()), lump(f, tint));
  { // north-west: a horn full of mead on its stand, bound in silver; a bowl of nuts and apples
    const m = P(-9.1, -7.0, 0.5), way = through([[-0.95, 1.55, 0], [-0.60, 0.95, 0], [0.05, 0.62, 0], [0.75, 0.70, 0], [1.25, 1.10, 0], [1.42, 1.62, 0]]), w = [0.42, 0.055], pts = Array.from({ length: 7 }, (_, i) => way.p(i / 6));
    pipe('bone', pts, w, m, { segs: 22, radial: 12, tint: [0.62, 0.48, 0.36] }); const d = way.d(0), rim = M(m, ...way.p(0.005)).multiply(towards([0, 0, 0], d)); geo('things', new THREE.CylinderGeometry(0.455, 0.435, 0.34, 18, 1, true).rotateX(Math.PI / 2), rim.clone().multiply(xf(0, 0, 0.12)), lump('silver')); hoop('silver', 0.45, 0.035, rim, null, [5, 18]); hoop('gold', 0.435, 0.03, rim.clone().multiply(xf(0, 0, 0.30)), null, [5, 18]); geo('things', new THREE.CircleGeometry(0.42, 16).rotateY(Math.PI), rim.clone().multiply(xf(0, 0, 0.06)), lump('ochre', [0.9, 0.62, 0.30]));
    ball('silver', 0.11, M(m, 1.43, 1.68, 0)); for (const q of [-1, 1]) { pipe('silver', [[0.35 + q * 0.30, 0, q * 0.42], [0.35 + q * 0.12, 0.30, q * 0.20], [0.35, 0.44, 0]], 0.05, m, { segs: 5, radial: 5 }); pipe('silver', [[-0.35 + q * 0.30, 0, -q * 0.42], [-0.35 + q * 0.12, 0.34, -q * 0.20], [-0.35, 0.50, 0]], 0.05, m, { segs: 5, radial: 5 }); }
    const b = P(-7.35, -7.75, 0.2, 0.86); made('birch', pf(0.02, 0).l(0.55, 0).c(0.62, 0.10, -0.3, 2).thru([[1.05, 0.42], [1.22, 0.80]], 4).c(1.12, 0.84, 0.6, 2).thru([[0.95, 0.50], [0.5, 0.24], [0.02, 0.20]], 3), 24, b); for (const [x, y, z, s] of [[0, 0.62, 0, 0.32], [0.50, 0.66, 0.15, 0.29], [-0.38, 0.64, 0.42, 0.30], [-0.42, 0.66, -0.34, 0.29], [0.20, 0.66, -0.52, 0.28], [0.03, 1.06, -0.05, 0.29]]) { dot('apple', b, x, y, z, s, [0.95 + 0.2 * r(), 0.95, 0.9], [12, 9]); pipe('oak', [[x, y + s * 0.9, z], [x + 0.05, y + s * 1.35, z + 0.03]], 0.02, b, { segs: 1, radial: 3 }); }
    for (let i = 0; i < 7; i++) dot('birch', b, 0.45 + 0.75 * r() + (i > 4 ? 0.6 : 0), i > 4 ? 0.12 : 0.80, 0.45 + 0.5 * r(), 0.12, [0.72, 0.42, 0.24], [7, 5]);
  }
  { // north-east: a helmet with a guard round the eyes; a twisted ring of gold for the arm
    const m = P(8.75, -6.9, -0.45, 1.0), I = [0.78, 0.79, 0.84]; made('iron', pf(1.12, 0.75).l(1.14, 0.95).c(0.92, 1.85, 0.10, 4).c(0.10, 2.42, 0.12, 4).l(0, 2.44), 26, m, { tint: I }); made('bronze', pf(1.10, 0.66).l(1.19, 0.68).l(1.19, 1.00).l(1.12, 1.02), 26, m); made('bronze', pf(0.16, 2.38).c(0.12, 2.58, 0.3, 2).l(0.03, 2.86).l(0, 2.87), 10, m);
    const arc = (a) => Array.from({ length: 9 }, (_, i) => { const t = i / 8, q = [[1.13, 0.95], [1.09, 1.35], [0.98, 1.72], [0.78, 2.03], [0.50, 2.27], [0.20, 2.41]], k = t * 5, j = Math.min(4, Math.floor(k)), f = k - j, R2 = mix(q[j][0], q[j + 1][0], f) + 0.035, y = mix(q[j][1], q[j + 1][1], f) + 0.02; return [Math.cos(a) * R2, y, Math.sin(a) * R2]; }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 2; lath('bronze', arc(a), 0.24, 0.06, m, { across: [-Math.sin(a), 0, Math.cos(a)], segs: 8 }); }
    for (const q of [-1, 1]) { const e = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU, x = q * 0.42 + Math.cos(a) * 0.36, y = 0.56 + Math.sin(a) * 0.27; return [x, y, Math.sqrt(Math.max(0, 1.16 * 1.16 - x * x)) + 0.03]; }); pipe('bronze', e, 0.075, m, { segs: 24, radial: 6 }); } pipe('bronze', [[0, 0.98, 1.20], [0, 0.55, 1.26], [0, 0.10, 1.20]], [0.10, 0.07], m, { segs: 5, radial: 6 });
    sheet('things', (s, t) => { const a = mix(0.62, TAU - 0.62, s) + Math.PI / 2, k = 1.13 + 0.16 * t; return new V3(Math.cos(a) * k, 0.72 - 0.70 * t, Math.sin(a) * k).applyMatrix4(m).toArray(); }, 20, 2, 1, 1, { vert: true, uv: (s, t) => of('leather')(s * 5, t), tint: [0.62, 0.55, 0.50] }); for (let i = 0; i < 14; i++) { const a = mix(0.7, TAU - 0.7, i / 13) + Math.PI / 2; dot('bronze', m, Math.cos(a) * 1.27, 0.16, Math.sin(a) * 1.27, 0.06, null, [6, 4]); }
    const k = P(6.95, -8.2, 0), n = 60; for (const q of [0, 1, 2]) { const tw = Array.from({ length: n + 1 }, (_, i) => { const a = 0.45 + i / n * (TAU - 0.9), b = i / n * TAU * 7 + q * TAU / 3; return [Math.cos(a) * (0.62 + 0.065 * Math.cos(b)), 0.12 + 0.065 * Math.sin(b), Math.sin(a) * (0.62 + 0.065 * Math.cos(b))]; }); pipe('gold', tw, 0.058, k, { segs: 84, radial: 5 }); } for (const a of [0.42, -0.42]) dot('gold', k, Math.cos(a) * 0.62, 0.13, Math.sin(a) * 0.62, 0.135, null, [10, 7]);
  }
  { // south-west: a pouch and the stones that were cast from it
    const m = P(-8.9, 7.1, 0.6, 0.95); turn('things', pf(0.02, 0.02).c(0.85, 0.10, 0.10, 3).c(0.95, 0.75, 0.32, 5).c(0.34, 1.22, 0.12, 4).c(0.62, 1.52, -0.22, 3).l(0.56, 1.50).c(0.30, 1.24, 0.2, 2), 22, m, { uv: (t, q) => of('leather')(t * 5, q.d), tint: [0.9, 0.8, 0.72] }); for (const y of [1.20, 1.27]) { const g = new THREE.TorusGeometry(0.36, 0.045, 5, 18); g.rotateX(Math.PI / 2); geo('things', g, M(m, 0, y, 0), lump('rope')); } pipe('rope', [[0.34, 1.24, 0.1], [0.75, 0.85, 0.35], [1.05, 0.10, 0.30], [1.45, 0.05, 0.55]], 0.04, m, { segs: 12, radial: 5 });
    const RUNE = { f: [[-.12, -.3, -.12, .3], [-.12, 0, .16, .22], [-.12, -.14, .1, .04]], u: [[-.14, -.3, -.14, .3], [-.14, .3, .15, .12], [.15, .12, .15, -.3]], r: [[-.13, -.3, -.13, .3], [-.13, .3, .15, .17], [.15, .17, -.1, .02], [-.1, .02, .17, -.3]], b: [[-.12, -.3, -.12, .3], [-.12, .3, .15, .16], [.15, .16, -.12, .02], [-.12, .01, .15, -.14], [.15, -.14, -.12, -.3]], k: [[-.10, -.3, -.10, .3], [-.10, -.04, .15, .24]], d: [[-.12, -.3, -.12, .3], [-.12, .17, .15, .01], [.15, .01, -.12, -.15]], l: [[-.10, -.3, -.10, .3], [-.10, .3, .15, .10]] };
    [['f', 1.55, 0.45, 0.4], ['u', 2.05, -0.35, -0.5], ['r', 1.15, 1.35, 0.9], ['b', 2.35, 0.85, 0.1], ['k', 0.15, 1.75, -0.4], ['d', 1.95, 1.75, 1.6], ['l', -0.75, 1.55, 0.7]].forEach(([k, x, z, a], i) => { const q = P(-8.9 + x, 7.1 + z * 0.72 - 0.25, a), g = new THREE.SphereGeometry(1, 14, 9); g.scale(0.36, 0.115, 0.44); geo('things', g, M(q, 0, 0.11, 0), lump('bone', [[0.95, 0.92, 0.86], [0.42, 0.46, 0.50], [0.80, 0.62, 0.46]][i % 3])); for (const [x0, y0, x1, y1] of RUNE[k]) { const f = (x, y) => [x, 0.11 + 0.115 * Math.sqrt(Math.max(0.05, 1 - (x / 0.36) ** 2 - (y / 0.44) ** 2)), -y]; pipe('red', [f(x0, y0), f((x0 + x1) / 2, (y0 + y1) / 2), f(x1, y1)], 0.024, q, { segs: 3, radial: 4, tint: i % 3 === 1 ? [1.6, 1.3, 1.1] : [0.85, 0.7, 0.7] }); } });
  }
  { // south-east: a ship being carved for a child, the knife, shavings
    const m = P(8.35, 6.95, -0.5), LEN = 1.75, y1 = (t) => 0.42 + 0.62 * Math.pow(Math.abs(t), 3), wb = (t) => 0.44 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.3)), 0.75); for (const q of [-1, 1]) for (let i = 0; i < 5; i++) sheet('things', (s, t) => { const u = (s * 2 - 1), k = (i + t) / 5, w = wb(u) * Math.pow(k, 0.55) + 0.022 * (1 - t); return new V3(q * w, 0.10 + (y1(u) - 0.05) * Math.pow(k, 1.35), u * LEN).applyMatrix4(m).toArray(); }, 16, 1, 1, 1, { vert: true, flip: q < 0, uv: (s, t) => of('birch')(s * 2.2, (i + t) * 0.16) });
    sheet('things', (s, t) => { const u = s * 2 - 1, w = wb(u) * 0.92 * (t * 2 - 1); return new V3(w, 0.06 + y1(u) * 0.62 - 0.10 * (1 - (t * 2 - 1) ** 2), u * LEN).applyMatrix4(m).toArray(); }, 14, 4, 1, 1, { vert: true, uv: (s, t) => of('birch')(s * 2, t * 0.6), tint: [0.8, 0.74, 0.66] }); for (const q of [-1, 1]) pipe('birch', [[0, 0.12, q * LEN * 0.90], [0, 0.62, q * LEN * 1.02], [0, 1.15, q * LEN * 1.06], [0, 1.52, q * LEN * 0.98], [0, 1.60, q * LEN * 0.86], [0, 1.46, q * LEN * 0.84]], [0.075, 0.04], m, { segs: 12, radial: 6 });
    pipe('birch', [[0, 0.2, 0], [0, 2.3, 0]], [0.055, 0.035], m, { segs: 1, radial: 6 }); pipe('birch', [[-0.85, 2.05, 0], [0.85, 2.05, 0]], 0.035, m, { segs: 1, radial: 5 }); for (let i = 0; i < 6; i++) for (const e of [0, 1]) sheet('things', (s, t) => new V3(-0.78 + (i + s) * 0.26, mix(0.95, 2.03, t), 0.05 + 0.24 * Math.sin(Math.PI * t) * Math.sin(Math.PI * (i + s) / 6)).applyMatrix4(m).toArray(), 1, 5, 1, 1, { vert: true, flip: !!e, uv: (s, t) => of('wool')(s * 0.3 + i, t), tint: i % 2 ? [0.95, 0.9, 0.82] : [0.60, 0.10, 0.07] });
    const k = P(6.7, 8.15, 0.55); sheet('things', (s, t) => { const u = s * 2 - 1; return new V3(t * 1.35 + 0.1, 0.035 + 0.035 * (1 - Math.abs(u)), 0.13 * u * (t > 0.6 ? (1 - t) / 0.4 : 1) + (t > 0.6 ? 0.13 * (t - 0.6) / 0.4 : 0)).applyMatrix4(k).toArray(); }, 2, 8, 1, 1, { vert: true, uv: (s, t) => of('silver')(s * 0.4, t) }); pipe('bone', [[0.1, 0.10, 0], [-0.45, 0.12, 0.03], [-0.95, 0.10, 0]], [0.10, 0.125], k, { segs: 7, radial: 8, tint: [0.9, 0.82, 0.7] }); hoop('bronze', 0.105, 0.03, M(k, 0.08, 0.10, 0, Math.PI / 2), null, [5, 12]);
    for (let i = 0; i < 9; i++) { const x = 6.6 + 3.6 * r(), z = 8.4 - 1.0 * r() - (x > 8 ? 0 : 1.2), q = P(Math.min(x, 10.2), Math.min(z, 8.6), r() * 6), w = 0.10 + 0.05 * r(), R0 = 0.10 + 0.07 * r(), tn = 1.1 + 0.9 * r(); sheet('things', (s, t) => { const a = t * tn * TAU, rr = R0 * (1 - 0.35 * t); return new V3((s - 0.5) * w * 1.6 + t * 0.22, R0 + 0.01 - Math.cos(a) * rr, Math.sin(a) * rr).applyMatrix4(q).toArray(); }, 1, 14, 1, 1, { vert: true, uv: (s, t) => of('birch')(s * 0.2, t * 1.4), tint: [1.05, 1.0, 0.92] }); }
  }
}
part('');

// ---- outside: the slope to the water, planks down it, a landing stage, the longship ----------------------------------------------------------------------------------------------------------
const slope = (x, z) => { const d = -(z - NZ), base = d < 9 ? FL : mix(FL, WL - 1.4, Math.pow(step(9, 82, d), 0.9)); return base + (d > 9 ? 1.6 * (noise(x * 0.055 + 9, z * 0.055) - 0.5) * step(9, 30, d) * 2 : 0) + 7 * step(26, 90, Math.abs(x - 4)) * step(6, 40, d) * step(130, 70, d); };
sheet('snow', (s, t) => { const z = mix(NZ - 0.4, -128, Math.pow(t, 1.25)), x = (s * 2 - 1) * (40 + 95 * t); return [x, slope(x, z) - 0.05, z]; }, 26, 18, 150, 110, ON(OUT, { k: 0.4, flip: false, uv: (s, t) => { const z = mix(NZ - 0.4, -128, Math.pow(t, 1.25)), x = (s * 2 - 1) * (40 + 95 * t); return [x / 12, -z / 12]; } }));
{
  const px = (d) => 2 + 9 * step(10, 60, d); for (let i = 0; i < 22; i++) { const d = 3 + i * 2.7, z = NZ - d, x = px(d), y = slope(x, z); beam([x - 2.6, y + 0.22, z], [x + 2.6, y + 0.22 + 0.1 * (R() - 0.5), z + 0.3 * (R() - 0.5)], 1.9, 0.30, ON(OUT, { across: [0, 0, 1], skip: '02'.replace(i % 2 ? '' : '', '') })); }
  const SX = 11.2, y = WL + 5.4; for (let i = 0; i < 26; i++) beam([SX - 3.4, y, -90 - i * 3], [SX + 3.4, y, -90 - i * 3], 2.7, 0.4, ON(OUT, { across: [0, 0, 1] })); for (let i = 0; i < 7; i++) for (const q of [-1, 1]) pipe('oak', [[SX + q * 3.2, WL - 3, -92 - i * 12], [SX + q * 3.2, y + 1.6, -92 - i * 12]], 0.5, null, ON(OUT, { segs: 2, radial: 7 }));
  for (const [x, z, y0] of [[SX - 3.2, -152, y + 1.4], [SX + 3.2, -116, y + 1.4], [px(20) - 4.6, NZ - 20, slope(px(20) - 4.6, NZ - 20)], [px(44) + 4.6, NZ - 44, slope(px(44) + 4.6, NZ - 44)]]) { pipe('oak', [[x, y0 - 0.5, z], [x, y0 + 7.4, z]], 0.24, null, ON(OUT, { segs: 2, radial: 6 })); made('iron', pf(0.1, 0).l(0.55, 1.0).l(0.45, 1.0).l(0.1, 0.3), 9, xf(x, y0 + 7.2, z), ON(OUT, { tint: [0.6, 0.6, 0.62] })); fires.push({ at: [x, y0 + 8.0, z], w: 1.9, h: 3.2, n: 2, round: true }); burn(x, y0 + 9.4, z, 0.5, [260, 126, 48], true); }
  // spruces to both sides
  const cut = (n) => { const [X, Y, W, H] = PLANTS[n]; return (u, v) => [(X + 2 + (W - 4) * u) / 1024, 1 - (Y + 2 + (H - 4) * (1 - v)) / 1024]; }, seen = cut('tree');
  const tree = (x, z, h, k) => { const y = slope(x, z) - 0.6; for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI + k, c = Math.cos(a), d = Math.sin(a), P = [], N = [], U = [], I = []; for (let v = 0; v <= 4; v++) for (let u = 0; u <= 2; u++) { const e = (u - 1) * h * 0.42; P.push(x + c * e, y + h * v / 4, z + d * e); N.push(...nrm([c * (u - 1) * 0.7, 0.75, d * (u - 1) * 0.7])); U.push(...seen(u / 2, v / 4)); if (v < 4 && u < 2) { const o = v * 3 + u; I.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); } } mesh('leaf', P, N, U, I, null, ON(OUT, { tint: [1.7, 1.75, 1.8] })); } };
  for (const [x, z, h] of [[-31, -54, 25], [-40, -64, 33], [-30, -78, 22], [-50, -58, 30], [46, -52, 31], [39, -66, 24], [56, -72, 36], [-58, -84, 38], [68, -88, 34]]) tree(x, z, h, x * 0.1);
}
{ // the longship at anchor, her sail still set; 23 metres
  const p = [-82, WL, -318], m = xf(...p, 0.92), S = {}, HL = 60, y1 = (t) => 7.0 + 15 * Math.pow(Math.abs(t), 3.2), wb = (t) => 13 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.4)), 0.72), g = (x, y, z) => new V3(x, y, z).applyMatrix4(m).toArray(); part('ship'); pivots.ship = p;
  for (const q of [-1, 1]) for (let i = 0; i < 6; i++) sheet('things', (s, t) => { const u = s * 2 - 1, k = 0.34 + 0.66 * (i + t) / 6, w = wb(u) * Math.pow(k, 0.5) + 0.34 * (1 - t); return g(q * w, -5 + (y1(u) + 5) * Math.pow(k, 1.2), u * HL); }, 20, 1, 1, 1, ON(S, { vert: true, flip: q < 0, uv: (s, t) => of('oak')(s * 9, (i + t) * 0.3), tint: i === 5 ? [1.5, 1.2, 0.9] : [0.95, 0.85, 0.75] }));
  sheet('things', (s, t) => { const u = s * 2 - 1; return g(wb(u) * 0.95 * (t * 2 - 1), 2.6 + (y1(u) - 7) * 0.8, u * HL); }, 14, 2, 1, 1, { vert: true, uv: (s, t) => of('oak')(s * 6, t), tint: [0.7, 0.6, 0.5] });
  pipe('oak', [[0, -1, HL * 0.95], [0, 9, HL * 1.045], [0, 22, HL * 1.11], [0, 29, HL * 1.12]], [1.3, 1.0], m, { segs: 7, radial: 6 }); use(at('nor-parts/ship.part'), M(m, 0, 27, HL * 1.12, 0, 4.4), {}); { const t = Array.from({ length: 16 }, (_, i) => { const a = -0.3 + i / 15 * TAU * 1.15, r = 5.2 * (1 - 0.70 * i / 15); return [0, 31 + Math.sin(a) * r, -HL * 1.10 + 5.0 - Math.cos(a) * r]; }); pipe('oak', [[0, -1, -HL * 0.95], [0, 10, -HL * 1.05], [0, 22, -HL * 1.10], ...t], [1.3, 0.45], m, { segs: 26, radial: 5 }); }
  for (const q of [-1, 1]) for (let i = 0; i < 11; i++) { const u = (i - 5) / 5 * 0.56; disc('shield' + ((i * 5 + (q > 0 ? 2 : 0)) % 6), 2.7, M(m, q * (wb(u) + 0.75), y1(u) - 0.4, u * HL, q * Math.PI / 2, 1), { tint: [1.1, 1.1, 1.1] }, 11); }
  pipe('birch', [[0, 0, 3], [0, 66, 3]], [0.95, 0.55], m, { segs: 3, radial: 6, tint: [0.7, 0.6, 0.5] }); pipe('birch', [[-25, 57, 4.2], [25, 57, 4.2]], 0.6, m, { segs: 4, radial: 5, tint: [0.7, 0.6, 0.5] });
  for (let i = 0; i < 10; i++) for (const e of [0, 1]) sheet('things', (s, t) => { const x = -24 + (i + s) * 4.8, k = (i + s) / 10; return g(x * (1 - 0.06 * (1 - t)), mix(20 + 3.5 * Math.pow(Math.abs(k * 2 - 1), 2), 56.6, t), 5.0 + 9.0 * Math.sin(Math.PI * Math.pow(t, 0.8)) * (0.35 + 0.65 * Math.sin(Math.PI * k)) - e * 0.12); }, 1, 7, 1, 1, { vert: true, flip: !!e, uv: (s, t) => of('wool')(s * 0.6 + i, t * 3), tint: i % 2 ? [1.0, 0.96, 0.88] : [0.62, 0.085, 0.055] });
  for (const [a, b] of [[[0, 65, 3], [0, 26, HL * 1.08]], [[0, 65, 3], [0, 24, -HL * 1.08]], [[0, 62, 3], [12.6, 7.2, -8]], [[0, 62, 3], [-12.6, 7.2, -8]], [[0, 62, 3], [12.2, 7.4, -18]], [[0, 62, 3], [-12.2, 7.4, -18]], [[-24, 21, 6], [-10, 8, -30]], [[24, 21, 6], [10, 8, -30]]]) pipe('rope', [a, b], 0.16, m, { segs: 1, radial: 3 });
  for (const [x, z, k] of [[3, -42, 0], [-4, -26, 1], [5, 20, 2], [-3, 34, 3], [2, 44, 4]]) { const c = [[0.6, 0.12, 0.09], [0.18, 0.26, 0.40], [0.95, 0.9, 0.8], [0.35, 0.42, 0.22], [0.75, 0.5, 0.2]][k]; made('wool', pf(1.9, 0).l(1.5, 4.6).c(1.25, 7.4, 0.1, 2).l(0.6, 8.0), 7, M(m, x, 3.4, z), { tint: c }); ball('leather', 0.95, M(m, x, 12.2, z), [1.5, 1.4, 1.2], [6, 5]); }
  { const c = new V3(0, 9.6, HL * 0.42).applyMatrix4(m); made('iron', pf(0.3, 5.2).l(1.5, 7.6).l(1.3, 7.6).l(0.2, 5.8), 8, M(m, 0, 0, HL * 0.42), { tint: [0.6, 0.6, 0.62] }); flames.push([c.x, c.y - 1.2, c.z, 'ship', 1, 4.5]); burn(c.x, c.y + 1.0, c.z, 1.0, [420, 205, 78], true); }
  { const l = new V3(0, 14, -HL * 0.86).applyMatrix4(m); flames.push([l.x, l.y, l.z, 'ship', 1, 5.0]); burn(l.x, l.y, l.z, 1.1, [240, 118, 45], true); }
  moves.push({ part: 'ship', from: p, to: [p[0] + 6, WL, p[2] + 5], time: 60, at: 0.2, rock: 0.012, bob: 0.35, back: true, mirror: true }); part('');
}

lights.push([2, ...nrm([-0.72, 0.46, 0.52]), 0.012, 0.62, 0.80, 0.95, 0, 0, 0, 0, 0, 0]);

// ---- smoke under the roof -------------------------------------------------------------------------------------------------------------------------------
for (const [y, k, d] of [[17.5, 0.20, 0.34], [21, 0.17, 0.40]]) { const n = 12, w = (RIDGE - y) * 0.96; for (const [zz, uu] of [[-20, 0], [-7, 0.31], [7, 0.62], [20, 0.13]]) { const shade = [], tint = []; for (let j = 0; j <= 1; j++) for (let i = 0; i <= n; i++) { shade.push(d * Math.sin(Math.PI * i / n)); tint.push(k * 1.25, k * 0.88, k * 0.66); } sheet('smoke', (s, t) => [mix(-w, w, s), y - 2.5 + t * 8, zz], n, 1, 1, 1, { vert: true, side: 'haze', shade, tint, uv: (s, t) => [s * 0.9 + uu + y * 0.1, t] }); } }

// ---- for the game ------------------------------------------------------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('nor-s/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`nor-s/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 82 }); two('art', 'n', { tile: 1, sharp: 4, q: 72, wide: 1024 }); two('art', 'r', { tile: 1, q: 76, wide: 1024 });
colour('table', { sharp: 8, q: 82 }); two('table', 'n', { sharp: 8, q: 70, wide: 1024 }); two('table', 'r', { q: 78, wide: 768 });
colour('wood', { tile: 1, sharp: 8, q: 80 }); two('wood', 'n', { tile: 1, sharp: 4, q: 70, wide: 512 }); two('wood', 'r', { tile: 1, q: 74, wide: 256 });
colour('snow', { tile: 1, sharp: 4, q: 76, wide: 512 }); two('snow', 'n', { tile: 1, q: 72, wide: 512 }); two('snow', 'r', { tile: 1, q: 72, wide: 256 });
colour('things', { q: 82 }); two('things', 'n', { q: 66, wide: 512 }); two('things', 'r', { q: 78, wide: 512 });
colour('fur', { q: 82 }); two('fur', 'r', { q: 86 }); colour('plants', { q: 80 }); two('plants', 'r', { q: 84 }); two('mist', 'r', { tile: 1, q: 86, wide: 512 }); two('ripple', 'n', { tile: 1, q: 78 });
const GAIN = 1.0, EYE = 5.5, tan = (d) => Math.tan(d * Math.PI / 180);
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 90 }], ['fjord-c', 'colour', { sharp: 4, q: 86 }], ['cover-r', 'two', { q: 88 }]]) pics[n] = Object.assign({ file: at('nor-view/' + n + '.png'), kind }, o);
module.exports = {
  lights, pivots, split: 500, whole: ['table', 'ember', 'floor', 'smoke'],
  pack: {
    flames, fires, steam, simplify: { parts: { ontable: 0.003, ship: 0.05 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, mirrored: ['ship'], env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-WX, FL, NZ - 1], [WX, 26, SZ]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: RY, chandelierR: RR + 0.4, aside: ASIDE, under: 10.2, bounds: { r: 16, y0: -4, y1: 13.5, tableS: 10.2, tableY: TOP, solid: [] },
      outdoor: false, vista: true, fog: '#1d2a30', fogDensity: 0, hemi: ['#e8c8a0', '#5a3a26'], lights: { hemi: 0.75, chand: 0, color: '#ffb870', fire: 1 }, glow: 1.0,
      key: { from: [7, 16, 10], color: '#ffd2a0', power: 4.0 },
    },
    far: { eye: [0, EYE, 0], sun: [-0.72, 0.46, 0.52], low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [0, 0, 0], stars: 320,
      pool: [-580, 580, -580, -76], water: WL, beyond: 52, end: -8000, mirrors: 0, away: 900, calm: 0.34, grain: 1.6, reach: 34, deep: [0.004, 0.012, 0.018], glitter: [0, 0, 0],
      sheets: [{ c: 'fjord-c', a: 'cover-r', k: 0, f: FAR.fjord.f, warp: FAR.fjord.warp, on: [[560, EYE + 560 * tan(FAR.fjord.f[2])], [560, EYE + 560 * tan(FAR.fjord.f[3])]] }] },
    snow: { box: [-60, 60, -30, 22, -150, NZ - 3], n: 700, size: 0.16, fall: 1.5, wind: [0.5, 0.25], light: [0.30, 0.40, 0.44] },
    birds: [], moves,
  },
};
