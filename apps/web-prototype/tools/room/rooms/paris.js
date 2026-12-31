'use strict';
// A cafe's terrace in the gardens below the Eiffel Tower, on an evening of the World's Fair of 1889. In front (-z) a stone
// balustrade with two candelabra opens on steps to the gardens, their basin, the palaces with blue domes and the tower
// (painted, ./paris/far.py); left and right stand arbours of green lattice with climbing roses, behind the players the
// cafe itself, its fan lights of coloured glass, its awning, its guests (painted, ./paris/cafe.py).
// ../layout.js reads this; WORK lies in the folder that holds ps/ (paris/surfaces.py) and pview/ (../view.py).
const path = require('path');
const L = require('../shapes.js');
const { mix, fold, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, GLASS, LEAVES, TABLE } = require('./paris/pictures.js');
const FAR = require('./paris/far.json');
const { THREE, TAU, add3, rng, part, mat, geo, xf, sheet, plane, flat, outline, pf, sweep, turn, cbox, FLOORP, rect } = L;
const at = (f) => path.join(L.work, '..', f), V3 = THREE.Vector3;
const FL = -4.6, TOP = -0.46, GARDEN = -15.8;                                   // the floor, the table's top, the gardens' ground
const EYE = [0, 5.5, 0], FS = 138;                                                    // where the far view was painted from, how far off its gardens stand upright
const NZ = -22.5, CZ = 25, AX = 20.2, AY = 23.8;                                // the balustrade, the cafe's front, both walls of an arbour
const UP = [0, 1, 0], lights = [], flames = [], halos = [], steam = [], pivots = {}, moves = [];
L.sides((x, y, z) => (z < -17.4 ? 'n' : z > 17.4 ? 's' : x > 16 ? 'e' : x < -16 ? 'w' : ''));
const GROUND = { side: 'ground' };

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const worked = (n, o) => Object.assign({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o), cut = (n, o) => Object.assign({ c: n + '-c', r: n + '-r', rk: 'cut' }, o);
const DRAWN = {
  art: [[0.521, 0.398, 0.256], { c: 'art-c', n: 'art-n', r: 'art-r', gloss: 1.1, open: 0.2 }],
  cloth: [[0.60, 0.34, 0.27], { c: 'art-c', rough: 0.85, gloss: 0.5, thin: 0.35 }, { sheet: true }],
  floor: [[0.581, 0.493, 0.326], worked('floor', { gloss: 1.1, open: 0.25 })],
  stone: [[0.687, 0.585, 0.397], worked('stone', { gloss: 0.7 })],
  table: [[0.437, 0.409, 0.367], { c: 'table-c', r: 'table-r', gloss: 1.2, open: 0.3, top: 1 }],
  things: [[0.43, 0.332, 0.231], { c: 'things-c', n: 'things-n', r: 'things-r', gloss: 1.1, open: 0.3 }],
  leaf: [[0.127, 0.162, 0.071], cut('leaves', { rough: 0.8, gloss: 0.9, thin: 0.4, sway: 0.10, most: 7 }), { sheet: true, cut: at('ps/leaves.cut') }],
  treil: [[0.040, 0.133, 0.070], cut('treil', { rough: 0.7, gloss: 0.9, thin: 0.05 }), { sheet: true, cut: at('ps/treil.cut') }],
  verre: [[0.3, 0.27, 0.18], { kind: 'view', c: 'verre-c', glow: [1.75, 1.55, 1.30] }],
  lamp: [[0.6, 0.5, 0.35], { kind: 'view', c: 'verre-c', glow: [2.7, 2.0, 1.22] }, { clear: true }],
  cafe: [[0.4, 0.3, 0.2], { kind: 'view', c: 'cafe-c', glow: [1, 1, 1] }],
  pane: [[0.1, 0.1, 0.1], { kind: 'pane', glow: [0.8, 0.8, 0.85] }, { clear: true }],
  glass: [[0.6, 0.5, 0.4], { kind: 'crystal', stain: 1 }, { clear: true }],
  ghost: [[0.40, 0.34, 0.28], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe, lath } = stuffs(['marble', 'porcelain', 'gold', 'brass', 'iron', 'green', 'cream', 'crimson', 'rattan', 'walnut', 'crust', 'choco', 'linen', 'leaf', 'bark', 'soot']);

const blown = (P, n, m, o) => turn('glass', P, n, m, Object.assign({ uv: () => [0, 0] }, o));

// The painted sheet. A run of a moulding takes a whole number of motifs from its band.
const PIX = 2048, V = (y) => 1 - y / PIX;
{ const bands = {}; for (const [n, [y, h, m]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m, n: PIX / m }; for (const n of ['gold', 'cream', 'green', 'iron']) { const [y, h, m] = BANDS[n]; bands[n] = { v0: V(y + h - 8), v1: V(y + 8), h: h - 16, m, n: PIX / m }; } L.trims({ w: 1, bands }); }
const painted = (band, o, u, v, w, h, from, opt) => { const [y, high] = BANDS[band], px = high / h; plane('art', o, u, v, w, h, Object.assign({ uv: (s, t) => [((from || 0) + s * w * px) / PIX, V(y + 1.5 + (high - 3) * (1 - t))] }, opt)); };      // a flat piece of a band
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PIX, V(y + 3 + (h - 6) * (1 - b))]; };
const picture = (name, o, u, v, w, h, opt) => plane('art', o, u, v, w, h, Object.assign({ uv: (s, t) => spot(name, s, t) }, opt));
const coat = (band) => { const y = BANDS[band][0]; return (a, b) => [a * 0.06, V(y + 8 + 32 * fold(b * 0.3))]; };      // a plain coat of paint
const pane = (name, a, b) => { const [x, y, w, h] = GLASS[name]; return [(x + 2 + (w - 4) * a) / 1024, 1 - (y + 2 + (h - 4) * (1 - b)) / 1024]; };
const MB = { tile: 6 };

// ---- walls: a runs along each from its middle as one looks at it, y from the floor, d out of it -------------------------
const SOUTH = { u: [-1, 0, 0], n: [0, 0, -1], o: [0, 0, CZ], O: (a, y, d) => [-a, FL + y, CZ - (d || 0)], side: 's', s: -1 };
const EAST = { u: [0, 0, 1], n: [-1, 0, 0], o: [AX, 0, 0], O: (a, y, d) => [AX - (d || 0), FL + y, a], side: 'e', s: 1 }, WEST = { u: [0, 0, -1], n: [1, 0, 0], o: [-AX, 0, 0], O: (a, y, d) => [-AX + (d || 0), FL + y, -a], side: 'w', s: -1 };
const deeper = (W, d) => Object.assign({}, W, { o: add3(W.o, W.n, d), O: (a, y, e) => W.O(a, y, d + (e || 0)) });
const basis = (W, a, y, d) => new THREE.Matrix4().makeBasis(new V3(...W.u), new V3(0, 1, 0), new V3(...W.n)).setPosition(...W.O(a, y, d));
// a moulding on a wall: the path as one sees it goes up on the left, over and down on the right; its profile runs from the outside in
const run = (m, W, pts, closed, P, o) => sweep(m, pts.map(([a, y]) => [-a, y + FL]).reverse(), closed, P, { O: W.o, U: W.u.map((v) => -v), V: UP, N: W.n }, Object.assign({ vert: true, every: 3, side: W.side }, o));
const oblong = (a0, y0, a1, y1) => [[a0, y0], [a0, y1], [a1, y1], [a1, y0]];
const over = (c, r, y, n, a) => Array.from({ length: n + 1 }, (_, i) => { const q = Math.PI * (1 - i / n); return [c + Math.cos(q) * r, y + Math.sin(q) * (a || r)]; });      // half a round, from the left over to the right
const FRAME = (w) => pf(w, 0).band('gold').l(w, 0.08 + w * 0.10).band('rope').c(w * 0.62, 0.12 + w * 0.12, 0.4, 3).band('gold').l(w * 0.40, 0.10).l(0, 0.05);

// ---- light -----------------------------------------------------------------------------------------------
const lit = (x, y, z, c, a, b) => lights.push([1, x, y, z, 0, ...c, ...a, ...b, 0]);
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);
const GAS = [46, 30, 15];
// a globe of milk glass with a flame in it; the light of many may come from one ball (`own`: this one gives its own)
function globe(x, y, z, r, o) { o = o || {}; const [gx, gy, gw] = GLASS[o.of || 'globe'], k = gw * 0.94 / 1024; geo('lamp', new THREE.SphereGeometry(r, o.n || 14, o.n ? Math.ceil(o.n * 0.65) : 9), xf(x, y, z), Object.assign({ uv: [(gx + gw * 0.03) / 1024, 1 - (gy + gw * 0.97) / 1024], uvk: k }, o.side ? { side: o.side } : {})); if (o.halo !== 0) halos.push([x, y, z, r * (o.halo || 5.5), ...(o.tint || [0.11, 0.066, 0.030])]); if (o.own) burn(x, y, z, r * 0.9, GAS.map((c) => c * o.own)); }

// ---- the floor -------------------------------------------------------------------------------------------------
const TF = 4.4, slabs = (x0, z0, x1, z1, y, o) => plane('floor', [x0, y, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, Object.assign({ uv: (s, t) => [mix(x0, x1, s) / TF, -mix(z1, z0, t) / TF] }, GROUND, o));
slabs(-AY - 1.2, NZ - 0.4, AY + 1.2, -8, FL, { k: 0.9 }); slabs(-AY - 1.2, 8, AY + 1.2, CZ, FL, { k: 0.8 }); slabs(-AY - 1.2, -8, -8, 8, FL, { k: 0.9 }); slabs(8, -8, AY + 1.2, 8, FL, { k: 0.9 }); slabs(-8, -8, 8, 8, FL, { k: 0.8 }); for (const e of [-1, 1]) slabs(e > 0 ? 14.6 : -AY - 1.2, CZ, e > 0 ? AY + 1.2 : -14.6, CZ + 1.2, FL, { side: 's' });

// ---- leaves and flowers -------------------------------------------------------------------------------------------
const pc = (name) => { const [x, y, w, h] = LEAVES[name]; return (s, t) => [(x + 2 + (w - 4) * s) / 1024, 1 - (y + 2 + (h - 4) * (1 - t)) / 1024]; };
// a card of leaves growing from p along d, its face toward f, bent down by `sag`
function card(name, p, d, f, len, wide, sag, tint, side, n) {
  const D = new V3(...d).normalize(), S = new V3().crossVectors(D, new V3(...f)); if (S.lengthSq() < 1e-3) S.set(1, 0, 0); S.normalize(); const uv = pc(name), [nu, nv] = n || [1, 2], F = new V3().crossVectors(S, D);
  sheet('leaf', (s, t) => { const k = (s - 0.5) * wide, b = 0.10 * wide * (1 - 4 * (s - 0.5) ** 2); return [p[0] + D.x * len * t + S.x * k + F.x * b, p[1] + D.y * len * t + S.y * k + F.y * b - sag * len * t * t, p[2] + D.z * len * t + S.z * k + F.z * b]; }, nu, nv, 1, 1, Object.assign({ vert: true, tint, uv }, side ? { side } : {}));
}
// a rose seen from f: cupped
function rosette(p, f, r, turnBy, tint, side) {
  const N = new V3(...f).normalize(), A = new V3(0, 1, 0).cross(N); if (A.lengthSq() < 1e-3) A.set(1, 0, 0); A.normalize().applyAxisAngle(N, turnBy); const B = new V3().crossVectors(N, A), uv = pc('rose');
  sheet('leaf', (s, t) => { const x = s * 2 - 1, y = t * 2 - 1, h = r * 0.42 * (1 - 0.5 * (x * x + y * y)); return [p[0] + (A.x * x + B.x * y) * r + N.x * h, p[1] + (A.y * x + B.y * y) * r + N.y * h, p[2] + (A.z * x + B.z * y) * r + N.z * h]; }, 2, 2, 1, 1, Object.assign({ vert: true, tint, uv }, side ? { side } : {}));
}
const PINKS = [[1.5, 1.25, 1.25], [1.9, 1.75, 1.7], [1.7, 0.75, 0.75], [1.35, 1.1, 0.95]];
// a ball of leaves with roses: an urn's, a crown's
function ball(x, y, z, r, o) {
  const g = rng(o.seed || 1), n = o.n || 60, S = o.side, sq = o.squash || 1; geo('things', new THREE.SphereGeometry(r * 0.70, 10, 7), xf(x, y, z, 0, [1, sq, 1]), Object.assign(lump('leaf', [0.30, 0.34, 0.26]), S ? { side: S } : {}));
  for (let i = 0; i < n; i++) { const u = 1 - (o.low || 1.7) * (i + 0.5) / n, a = i * 2.39996 + g() * 0.6, q = Math.sqrt(Math.max(0, 1 - u * u)), d = [Math.cos(a) * q, u, Math.sin(a) * q], k = (o.tint || 1.2) * (0.7 + 0.6 * g()), l = (o.leaf || 1.5) * (0.8 + 0.4 * g()), b = [d[1] * Math.cos(a + 1.2) - 0.2 * d[0], 0.5 * q + 0.35, d[1] * Math.sin(a + 1.2) - 0.2 * d[2]]; card(o.name || (i % 2 ? 'spray' : 'spray2'), [x + d[0] * r * 0.62 - b[0] * l * 0.4, y + d[1] * r * sq * 0.62 - b[1] * l * 0.4, z + d[2] * r * 0.62 - b[2] * l * 0.4], b, d, l, l * 0.95, 0.10, [k, k, k * 0.9], S); }
  for (let i = 0; i < (o.roses || 0); i++) { const u = 0.95 - 1.35 * (i + 0.5) / o.roses, a = i * 2.39996 + 0.7 + g() * 0.5, q = Math.sqrt(Math.max(0, 1 - u * u)), d = [Math.cos(a) * q, u, Math.sin(a) * q]; rosette([x + d[0] * r * 1.02, y + d[1] * r * sq * 1.02, z + d[2] * r * 1.02], [d[0], d[1] + 0.25, d[2]], (o.rose || 0.42) * (0.85 + 0.35 * g()), g() * 6, PINKS[Math.floor(g() * 4)], S); }
}

// ---- north: the balustrade, its piers, steps down to the gardens ----------------------------------------------------------------
const RAIL = 1.0, GATE = 6.2;
function rail(x0, x1) {
  const S = Object.assign({ vert: true, every: 2.5, side: 'n' }, MB), F = { O: [0, 0, NZ], U: [1, 0, 0], V: [0, 0, 1], N: UP }, band = (d, P) => sweep('stone', rect(x0, -d / 2, x1, d / 2).reverse(), true, P, F, S);
  band(1.0, pf(0.12, FL).l(0.12, FL + 0.55).c(0, FL + 0.70, 0.4, 3).l(0, FL + 0.85).l(-0.5, FL + 0.85)); band(0.86, pf(-0.10, RAIL - 0.56).l(0.02, RAIL - 0.52).c(0.10, RAIL - 0.40, 0.4, 3).l(0.10, RAIL - 0.12).c(0.02, RAIL, 0.4, 3).l(-0.43, RAIL));
  const h = RAIL - 0.56 - FL - 0.85, P = pf(0.24, 0).l(0.24, 0.16).l(0.15, 0.22).c(0.15, 0.36, 0.45, 2).thru([[0.27, h * 0.30], [0.24, h * 0.42], [0.12, h * 0.70]], 2).c(0.12, h * 0.80, 0.45, 2).l(0.13, h - 0.34).l(0.23, h - 0.20).l(0.23, h), n = Math.round((x1 - x0) / 1.02);
  for (let i = 0; i < n; i++) turn('stone', P, 9, xf(x0 + (i + 0.5) * (x1 - x0) / n, FL + 0.85, NZ), { side: 'n', uv: (t, q) => [t * 0.25 + i * 0.13, q.d / 6 + i * 0.37] });
}
function pier(x, w, high) {
  const S = Object.assign({ side: 'n', k: 1.2 }, MB), y1 = RAIL + high; cbox('stone', w, y1 - FL, w, [x, (y1 + FL) / 2, NZ], Object.assign({ skip: 'u' }, S)); const B = (d, P) => sweep('stone', rect(x - w / 2, NZ - w / 2, x + w / 2, NZ + w / 2).reverse(), true, P, FLOORP(0), Object.assign({ vert: true, every: 2.5, side: 'n' }, MB));
  B(0, pf(0.20, FL).l(0.20, FL + 0.6).c(0.0, FL + 0.82, 0.35, 3)); B(0, pf(0, y1 - 0.42).c(0.18, y1 - 0.26, 0.3, 3).l(0.24, y1 - 0.24).l(0.24, y1 - 0.04).l(0.16, y1).l(-w / 2, y1)); return y1;
}
for (const q of [-1, 1]) { const a = [q * (GATE + 1.0), q * 14.1].sort((m, n) => m - n), b = [q * 15.7, q * 22.9].sort((m, n) => m - n); rail(...a); rail(...b); }
{
  const S = Object.assign({ side: 'n', k: 0.6 }, MB); for (let i = 0; i < 6; i++) { const d = 1.55, y = FL - 0.90 * (i + 1), z = NZ - 0.4 - d * i; plane('stone', [-5.2, y, z], [1, 0, 0], UP, 10.4, 0.90, Object.assign({ flip: true }, S)); plane('stone', [-5.2, y, z], [1, 0, 0], [0, 0, -1], 10.4, d, S); }
  for (const q of [-1, 1]) { cbox('stone', 1.6, 6.2, 9.4, [q * 6.0, FL - 3.1, NZ - 5.6], Object.assign({ skip: 'b', k: 0.5, side: 'n' }, MB)); }
}

// ---- two candelabra of cast iron at the head of the steps ------------------------------------------------------------------------------
function candelabrum(x, z, y0, turnBy) {
  const m = xf(x, y0, z, turnBy), M = (...a) => m.clone().multiply(xf(...a)), S = { side: 'n' }, p = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  stick('green', 1.75, 0.34, 1.75, M(0, 0.17, 0), S); stick('gold', 1.56, 0.10, 1.56, M(0, 0.39, 0), S); stick('green', 1.36, 1.70, 1.36, M(0, 1.29, 0), S);
  for (let i = 0; i < 4; i++) { const q = M(0, 0, 0, i * Math.PI / 2), o = new V3(-0.52, 0.62, 0.70).applyMatrix4(q).toArray(), u = new V3(1, 0, 0).transformDirection(q).toArray(); picture('medal', o, u, UP, 1.04, 0.83, S); lath('gold', [[0.60, 0.42, 0.60], [0.86, 0.30, 0.86], [0.80, 0.02, 0.80]], [0.24, 0.40], 0.20, q, { across: [1, 0, -1], segs: 4, side: 'n' }); painted('acanthus', new V3(-0.66, 1.62, 0.70).applyMatrix4(q).toArray(), u, UP, 1.32, 0.44, 0, S); }
  made('gold', pf(0.92, 2.14).l(0.96, 2.22).c(0.80, 2.34, 0.4, 2), 16, m, S); turn('art', pf(0.52, 2.30).band('acanthus').thru([[0.74, 2.62], [0.62, 3.10], [0.40, 3.52]], 3), 14, m, S); made('gold', pf(0.42, 3.48).c(0.42, 3.66, 0.5, 3).l(0.30, 3.68), 14, m, S);
  made('green', pf(0.30, 3.62).thru([[0.27, 4.6], [0.22, 6.3]], 2), 10, m, S); turn('art', pf(0.245, 4.86).band('rope').c(0.245, 5.10, 0.45, 3), 12, m, S); made('gold', pf(0.23, 6.20).c(0.26, 6.42, 0.5, 3).l(0.20, 6.46), 12, m, S); turn('art', pf(0.22, 6.42).band('acanthus').thru([[0.34, 6.72], [0.60, 7.02]], 2), 12, m, S); made('gold', pf(0.60, 7.00).c(0.58, 7.14, 0.5, 2).l(0.2, 7.16), 14, m, S);
  made('green', pf(0.17, 7.1).thru([[0.15, 7.8], [0.13, 8.5]], 1), 8, m, S); made('gold', pf(0.14, 8.42).c(0.42, 8.66, -0.2, 3).l(0.44, 8.74).l(0.2, 8.74), 12, m, S);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, T = { across: [-Math.sin(a), 0, Math.cos(a)], side: 'n' }; pipe('green', [p(0.16, a, 7.2), p(0.80, a, 6.72), p(1.50, a, 6.72), p(1.94, a, 7.10)], [0.12, 0.085], m, { segs: 8, radial: 6, side: 'n' }); lath('gold', [p(0.24, a, 7.75), p(0.70, a, 8.02), p(1.02, a, 7.60), p(0.80, a, 7.20), p(0.56, a, 7.38)], [0.16, 0.10], 0.07, m, Object.assign({ segs: 8 }, T)); lath('gold', [p(0.9, a, 6.70), p(1.2, a, 6.30), p(1.62, a, 6.42)], [0.20, 0.06], 0.06, m, Object.assign({ segs: 4 }, T));
    const c = new V3(...p(1.94, a, 7.10)).applyMatrix4(m); made('gold', pf(0.08, -0.10).c(0.34, 0.16, -0.25, 3).l(0.36, 0.24).l(0.2, 0.24), 10, xf(c.x, c.y, c.z), S); globe(c.x, c.y + 0.74, c.z, 0.60, { side: 'n' }); made('gold', pf(0.16, 1.30).l(0.18, 1.38).c(0.05, 1.50, 0.3, 2).l(0.0, 1.66), 8, xf(c.x, c.y, c.z), S);
  }
  const c = new V3(0, 8.74, 0).applyMatrix4(m); globe(c.x, c.y + 0.66, c.z, 0.76, { side: 'n' }); made('gold', pf(0.20, 1.38).l(0.24, 1.46).c(0.07, 1.62, 0.3, 2).l(0.0, 1.90), 8, xf(c.x, c.y, c.z), S); burn(c.x, c.y - 0.55, c.z, 1.55, GAS.map((v) => v * 0.52));
}
for (const q of [-1, 1]) {
  candelabrum(q * GATE, NZ, pier(q * GATE, 1.9, 0.35), 0);
  for (const [x, s] of [[14.9, 3], [23.7, 5]]) { const y = pier(q * x, 1.6, 0.25), m = xf(q * x, y, NZ, 0, 1.1), S = { side: 'n' }; made('marble', pf(0.62, 0).l(0.62, 0.14).c(0.24, 0.34, -0.3, 3).c(0.24, 0.50, 0.45, 2).thru([[0.66, 0.84], [0.78, 1.20]], 3).c(1.02, 1.38, -0.2, 2).l(1.02, 1.52).l(0.86, 1.52).l(0.7, 1.3), 18, m, S); ball(q * x, y + 2.35, NZ, 1.25, { seed: s + q, n: 46, roses: 22, rose: 0.42, leaf: 1.25, side: 'n', low: 1.55 }); }
}

// ---- orange trees in white tubs -------------------------------------------------------------------------------------------------------------
function tub(x, z, s, sd) {
  const S = { side: z < 0 ? 'n' : 's' }, m = xf(x, FL, z, 0, s), M = (...a) => m.clone().multiply(xf(...a)), g = rng(sd); stick('cream', 2.3, 2.1, 2.3, M(0, 1.35, 0), S); for (const y of [0.42, 2.30]) stick('green', 2.46, 0.24, 2.46, M(0, y, 0), S);
  for (const p of [-1, 1]) for (const q of [-1, 1]) { stick('green', 0.30, 2.6, 0.30, M(p * 1.16, 1.30, q * 1.16), S); made('gold', pf(0.10, 2.58).c(0.20, 2.80, 0.35, 3).c(0, 3.02, 0.35, 3), 8, M(p * 1.16, 0, q * 1.16), S); }
  plane('things', new V3(-1.1, 2.36, 1.1).applyMatrix4(m).toArray(), [1, 0, 0], [0, 0, -1], 2.2 * s, 2.2 * s, Object.assign({ uv: of('soot', 0.4), vert: true }, S)); pipe('bark', [[0, 2.3, 0], [0.08, 3.6, 0.05], [0, 5.0, 0]], [0.20 * s, 0.14 * s], m, Object.assign({ segs: 4, radial: 7 }, S));
  const c = new V3(0, 6.5, 0).applyMatrix4(m); ball(c.x, c.y, c.z, 1.95 * s, { seed: sd, n: 92, name: 'orange', leaf: 1.75 * s, side: S.side, low: 1.95, tint: 1.25 }); for (let i = 0; i < 13; i++) { const u = 0.8 - 1.5 * (i + 0.5) / 13, a = i * 2.39996 + g(), q = Math.sqrt(1 - u * u), r = 2.02 * s; geo('things', new THREE.SphereGeometry(0.27 * s, 9, 7), xf(c.x + Math.cos(a) * q * r, c.y + u * r, c.z + Math.sin(a) * q * r), Object.assign({}, S, lump('crust', [2.0, 1.0, 0.35]))); }
}
for (const q of [-1, 1]) { tub(q * 11.0, -19.3, 0.86, 21 + q); tub(q * 18.0, -19.3, 0.80, 31 + q); }

// ---- east and west: arbours of green lattice, roses climbing over them ----------------------------------------------------------------------
const BAYS = [-16.62, -6.87, 2.88, 12.63], HW = 3.4, SPR = 8.3, DADO = 4.1, LT = 2.4, EAVE = 12.0;      // the middle of each arch, half its width, where it springs, the lattice below it, one repeat of the lattice, the frieze over it
function arbour(W, seed) {
  const g = rng(seed), S = { side: W.side }, A = (z) => W.s * z, far = deeper(W, AX - AY), wall = (Q, holes, a0, a1, o) => { const s = outline([[a0, 0.25], [a1, 0.25], [a1, EAVE], [a0, EAVE]]); for (const c of holes) { const h = new THREE.Path(); [[c - HW, DADO], [c - HW, SPR], ...over(c, HW, SPR, 20).slice(1, -1), [c + HW, SPR], [c + HW, DADO]].forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); s.holes.push(h); } flat('treil', s, Q.O(0, 0), W.u, UP, Object.assign({ uv: (x, y) => [x / LT, y / LT], k: 0.5 }, S, o)); };
  const ends = [A(-21.5), A(17.5)].sort((m, n) => m - n), shut = [A(17.5), A(CZ)].sort((m, n) => m - n), cs = BAYS.map(A); part('lattice-' + W.side); wall(W, cs, ...ends); wall(far, cs, ...ends); wall(W, [], ...shut); part('');      // (it steps aside when it stands before the eye)
  const beam = (Q, z0, z1, y, h, d, f) => stick(f || 'green', Math.abs(z1 - z0), h, d, basis(Q, A((z0 + z1) / 2), y, 0.06), S);
  for (const Q of [W, far]) {
    for (const z of [-21.5, -11.75, -2.0, 7.75, 17.5]) { stick('green', 0.62, 14.0, 0.62, basis(Q, A(z), 7.0, 0.06), S); made('gold', pf(0.16, 0).l(0.30, 0.10).c(0.30, 0.22, 0.4, 2).l(0.14, 0.26).c(0.40, 0.62, 0.32, 4).c(0.10, 1.04, 0.32, 4).l(0, 1.25), 12, basis(Q, A(z), 14.0, 0.06), S); }
    for (let i = 0; i < 4; i++) { const z = BAYS[i], a = A(z), e = 4.56; for (const [y, h] of [[0.18, 0.36], [DADO, 0.26], [EAVE, 0.28], [EAVE + 1.25, 0.32]]) beam(Q, z - e, z + e, y, h, 0.42); lath('green', [[a - HW, DADO], [a - HW, SPR - 0.6], [a - HW, SPR], ...over(a, HW, SPR, 12).slice(1, -1), [a + HW, SPR], [a + HW, SPR - 0.6], [a + HW, DADO]].map(([x, y]) => Q.O(x, y, 0.05)), 0.34, 0.22, null, { across: W.n, segs: 34, side: W.side }); }
  }
  for (let i = 0; i < 4; i++) painted('whip', W.O(A(BAYS[i]) - 4.6, EAVE + 0.10, 0.10), W.u, UP, 9.2, 1.06, i * 300, S); painted('whip', W.O(Math.min(...shut), EAVE + 0.10, 0.10), W.u, UP, CZ - 17.5, 1.06, 0, S); for (const [y, h] of [[0.18, 0.36], [EAVE, 0.28], [EAVE + 1.25, 0.32]]) beam(W, 17.7, CZ, y, h, 0.42);
  for (let i = 0; i < 25; i++) { const z = -21.0 + i * 1.6; stick('green', 0.16, 0.24, AY - AX + 1.3, basis(W, A(z), 13.68, (AX - AY) / 2 + 0.1), S); }
  // the roses: up the posts, over the arches, along the eaves
  const leaf = (a, y, d) => { const k = 0.9 + 0.7 * g(), th = g() * TAU, l = 1.25 + 0.8 * g(); card(g() < 0.5 ? 'spray' : 'spray2', W.O(a - Math.cos(th) * l * 0.4, y - Math.sin(th) * l * 0.4, d), [W.u[0] * Math.cos(th), Math.sin(th), W.u[2] * Math.cos(th)], [W.n[0] + 0.5 * (g() - 0.5), 0.35 * (g() - 0.2), W.n[2] + 0.5 * (g() - 0.5)], l, l * 0.95, 0.12, [k, k, k * 0.88], W.side); };
  const flower = (a, y, d) => rosette(W.O(a, y, d), [W.n[0] + 0.6 * (g() - 0.5), 0.45 * (g() - 0.3), W.n[2] + 0.6 * (g() - 0.5)], 0.40 + 0.22 * g(), g() * 6, PINKS[Math.floor(g() * 4)], W.side);
  for (let i = 0; i < 4; i++) {
    const c = A(BAYS[i]); for (let j = 0; j < 118; j++) { const r = g(), d = 0.30 + 0.40 * g(); let p; if (r < 0.42) { const y = 0.6 + 11.6 * Math.pow(g(), 0.75); p = [c + (g() < 0.5 ? -1 : 1) * (4.1 + 0.75 * (g() - 0.35)), y]; } else if (r < 0.80) { const q = Math.PI * g(), R = HW + 0.25 + 0.85 * g(); p = [c + Math.cos(q) * R, SPR + Math.sin(q) * R]; } else p = [c + 9.4 * (g() - 0.5), EAVE - 0.3 + 0.9 * g()]; leaf(p[0], p[1], d); if (j % 3 === 0) flower(p[0] + 0.4 * (g() - 0.5), p[1] + 0.4 * (g() - 0.5), d + 0.30); }
    for (let j = 0; j < 26; j++) { const z = BAYS[i] + 9.4 * (g() - 0.5); leaf(A(z), EAVE + 1.2 + 0.7 * g(), -0.3 - 3.2 * g()); }
  }
  for (let j = 0; j < 90; j++) { const a = mix(shut[0], shut[1], g()), y = 1 + 11.5 * Math.sqrt(g()); leaf(a, y, 0.25 + 0.4 * g()); if (j % 3 === 0) flower(a, y, 0.65); }
}
arbour(EAST, 5); arbour(WEST, 6);
for (const W of [EAST, WEST]) for (const z of BAYS) {      // a lamp in the crown of each arch
  const S = { side: W.side }, p = W.O(W.s * z, 9.3, (AX - AY) / 2); stick('gold', 0.06, 3.9, 0.06, xf(p[0], p[1] + 2.35, p[2]), S); made('gold', pf(0.34, 0.26).c(0.08, 0.52, 0.3, 3), 10, xf(...p), S); globe(...p, 0.48, { side: W.side, own: 1.7 }); made('gold', pf(0, -0.62).c(0.10, -0.50, 0.4, 2).l(0.05, -0.44), 6, xf(...p), S);
}

// ---- chairs of bent wood and small marble tables ------------------------------------------------------------------------------------------------
function chair(x, z, ry, f) {
  const m = xf(x, FL, z, ry), S = {}, w = f || 'walnut', P = (r, a, y) => [Math.sin(a) * r, y, Math.cos(a) * r], hoop = (h, wd, y0, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = Math.PI * t, k = Math.sin(a); return [-Math.cos(a) * wd * (0.86 + 0.14 * k), y0 + h * Math.pow(k, 0.62), -0.98 - 0.42 * Math.pow(k, 0.62)]; });
  made('rattan', pf(1.0, 2.50).c(1.0, 2.62, 0.45, 2).l(0, 2.56), 16, m, S); made(w, pf(1.0, 2.38).l(1.13, 2.40).c(1.13, 2.62, 0.45, 2).l(1.0, 2.62), 16, m, S); for (const a of [0.62, -0.62]) pipe(w, [P(0.98, a, 2.45), P(1.10, a, 1.2), P(1.28, a, 0)], [0.105, 0.075], m, { segs: 3, radial: 5 });
  for (const e of [-1, 1]) pipe(w, [[e * 1.02, 0, -1.32], [e * 0.94, 1.3, -1.06], [e * 0.94, 2.5, -0.98]], [0.08, 0.10], m, { segs: 3, radial: 5 }); pipe(w, hoop(2.75, 0.94, 2.45, 14), 0.10, m, { segs: 18, radial: 5 }); pipe(w, hoop(2.05, 0.56, 2.45, 12), 0.075, m, { segs: 15, radial: 5 });
  pipe(w, Array.from({ length: 13 }, (_, i) => P(1.0, i / 12 * TAU, 1.15)), 0.06, m, { segs: 16, radial: 4 });
}
function bistro(x, z, sd, S) {
  const m = xf(x, FL, z, sd), M = (...a) => m.clone().multiply(xf(...a)), y = 4.05; made('marble', pf(0, y - 0.16).l(1.62, y - 0.16).c(1.62, y, 0.4, 3).l(0, y), 26, m, S); made('brass', pf(1.60, y - 0.20).l(1.67, y - 0.18).l(1.67, y - 0.04).l(1.62, y - 0.02), 26, m, S);
  made('iron', pf(0.46, y - 0.22).c(0.14, y - 0.55, -0.3, 3).thru([[0.12, 2.6], [0.22, 2.2], [0.12, 1.8], [0.15, 0.95]], 2), 10, m, S); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; lath('iron', [[Math.cos(a) * 0.10, 1.35, Math.sin(a) * 0.10], [Math.cos(a) * 0.72, 0.98, Math.sin(a) * 0.72], [Math.cos(a) * 1.02, 0.34, Math.sin(a) * 1.02], [Math.cos(a) * 1.36, 0.06, Math.sin(a) * 1.36]], [0.16, 0.26], [0.30, 0.12], m, { across: [-Math.sin(a), 0, Math.cos(a)], segs: 6 }); }
  const cup = (a, r, k) => { const c = M(Math.cos(a) * r, y, Math.sin(a) * r, a, k || 1); made('porcelain', pf(0.18, 0).l(0.42, 0.06).l(0.44, 0.09).l(0, 0.05), 14, c, S); made('porcelain', pf(0.13, 0.05).c(0.25, 0.30, 0.2, 3).l(0.27, 0.36).l(0.24, 0.35).l(0.2, 0.24), 12, c, S); made('choco', pf(0.24, 0.29).l(0, 0.29), 10, c, S); }; cup(0.6, 0.95); cup(3.5, 0.92);
  { const c = M(-0.25, y, 0.75); made('porcelain', pf(0.30, 0).c(0.30, 0.42, 0.2, 3).c(0.16, 0.66, 0.25, 2).l(0.20, 0.74).l(0, 0.80), 12, c, S); } for (const [a, k] of [[1.35, 1], [1.6, 0.86]]) { blown(pf(0.10, y).l(0.16, y + 0.02).l(0.20, y + 0.55).l(0.18, y + 0.55).l(0.12, y + 0.10), 9, M(Math.cos(a + 3) * 0.7, 0, Math.sin(a + 3) * 0.7), Object.assign({ tint: [1.0, 0.92, 0.75] }, S)); }
}
const seat = (x, z, turnBy, sd) => { bistro(x, z, sd, {}); for (const e of [-1, 1]) { const a = turnBy + e * Math.PI / 2 + 0.18 * e; chair(x + Math.sin(a) * 2.75, z + Math.cos(a) * 2.75, a + Math.PI + 0.15 * e); } };
seat(-16.6, -11.6, 0.35, 1); seat(16.6, -11.6, -0.35, 2); seat(-9.3, 21.4, 0.10, 3); seat(9.3, 21.4, -0.10, 4); seat(-15.6, 16.4, 0.9, 5); seat(15.6, 16.4, -0.9, 6);

// ---- south: the cafe, a pavilion of green iron and glass ------------------------------------------------------------------------------------------
const HALF = 14.6, DOORS = [-9, 0, 9], DW = 3.55, DS = 7.8, WALL = 18.0, BACK = 10;      // half its width, its three arches, half their width, where they spring, the top of its wall, how deep one looks in
{
  const W = SOUTH, S = { side: 's' }, green = { uv: coat('green'), side: 's', k: 0.5 }, cream = { uv: coat('cream'), side: 's', k: 0.4 }, ring = (c) => [[c - DW, 0], [c - DW, DS], ...over(c, DW, DS, 22).slice(1, -1), [c + DW, DS], [c + DW, 0]];
  flat('art', outline([[-HALF, 0], ...DOORS.flatMap(ring), [HALF, 0], [HALF, 13.6], [-HALF, 13.6]]), W.O(0, 0), W.u, UP, green); plane('art', W.O(-HALF, 13.6), W.u, UP, 2 * HALF, WALL - 13.6, cream);
  for (const c of DOORS) {
    run('art', W, ring(c), false, pf(0.42, 0).band('gold').l(0.42, 0.10).band('rope').c(0.20, 0.20, 0.4, 3).band('gold').l(0.14, 0.10).band('green').l(0, 0.06).l(0, -0.55), { smooth: true });
    const inner = DW - 1.15, fan = outline([...over(0, DW, 0, 26), ...(c ? [] : over(0, inner, 0, 22).reverse())]);      // over the open door only a border of glass: one sees into the hall
    flat('verre', fan, W.O(c, DS + 0.12, -0.30), W.u, UP, Object.assign({ uv: (x, y) => pane('fan', 0.5 + x / (2 * DW), y / DW) }, S)); for (const e of c ? [0] : [-1, 1]) { const w = c ? 2 * DW : 1.2, at = c + e * (DW - 0.6); stick('green', w, 0.42, 0.46, basis(W, at, DS, -0.28), S); stick('gold', w, 0.09, 0.50, basis(W, at, DS - 0.24, -0.28), S); }
    if (!c) run('art', deeper(W, -0.34), over(0, inner, DS + 0.12, 22), false, pf(0.10, 0).band('gold').l(0.10, 0.14).l(-0.10, 0.14).l(-0.10, 0), { smooth: true });
    if (c) {      // a window: bars of iron, a painted panel at its foot
      painted('whip', W.O(c - DW, 0.25, -0.26), W.u, UP, 2 * DW, 1.35, c * 40, S); for (const [y, h] of [[0.13, 0.26], [1.72, 0.24], [5.4, 0.16]]) stick('green', 2 * DW, h, 0.36, basis(W, c, y, -0.28), S); for (const x of [-DW + 0.1, -1.18, 1.18, DW - 0.1]) stick('green', 0.18, DS - 1.7, 0.30, basis(W, c + x, (DS + 1.7) / 2, -0.28), S);
      plane('pane', W.O(c - DW, 1.8, -0.22), W.u, UP, 2 * DW, DS - 2.0, Object.assign({ vert: true }, S)); for (const x of [-1.18, 1.18]) lath('gold', [[-0.55, DS - 0.75, 0], [-0.18, DS - 0.95, 0], [0, DS - 1.7, 0]].map(([a, y]) => W.O(c + x + a, y, -0.14)), [0.20, 0.06], 0.05, null, { across: W.n, segs: 4, side: 's' });
    } else for (const e of [-1, 1]) {      // the door stands open
      const o = (y, d) => W.O(e * (DW - 0.12), y, d); picture('door', o(0.15, e > 0 ? -2.4 : -0.5), [0, 0, -e], UP, 1.9, 4.18, S); for (const d of [-0.5, -2.4]) stick('green', 0.16, DS - 0.2, 0.16, basis(W, e * (DW - 0.12), DS / 2, d), S); stick('green', 0.18, 0.3, 2.0, basis(W, e * (DW - 0.12), 4.45, -1.45), S); stick('green', 0.18, 0.3, 2.0, basis(W, e * (DW - 0.12), DS - 0.3, -1.45), S);
    }
  }
  for (const a of [-4.5, 4.5, -13.55, 13.55]) {      // between them: gilt lilies on green, a slender column before each pier
    picture('lily', W.O(a - 0.74, 1.9, 0.05), W.u, UP, 1.48, 4.07, S); run('art', W, oblong(a - 0.80, 1.84, a + 0.80, 6.03), true, pf(0.09, 0).band('gold').l(0.09, 0.08).l(-0.03, 0.08).l(-0.03, 0.03)); stick('green', 1.9, 1.3, 0.30, basis(W, a, 0.65, 0.12), S); stick('gold', 1.94, 0.10, 0.36, basis(W, a, 1.36, 0.12), S);
    const m = basis(W, a, 0, 0.62); made('green', pf(0.40, 0).l(0.40, 1.0).c(0.26, 1.24, 0.3, 3).thru([[0.21, 4.6], [0.19, 9.0]], 1), 9, m, S); for (const y of [1.18, 6.9]) made('gold', pf(0.25, y).c(0.25, y + 0.24, 0.5, 3), 10, m, S); turn('art', pf(0.20, 7.6).band('acanthus').thru([[0.30, 7.95], [0.52, 8.35]], 2), 12, m, S); stick('green', 1.0, 0.24, 0.9, basis(W, a, 8.48, 0.52), S);
  }
  // the awning: red and cream, scalloped
  const AWN = 14.4, SW = 1.03, D = 6.0, y0 = 14.0, y1 = 11.9, stripe = (a) => a * 128 / SW / PIX, VY = (t) => V(BANDS.valance[0] + 8 + 112 * t), drape = (s, t) => { const a = mix(-AWN, AWN, s); return W.O(a, mix(y0, y1, t) - 0.35 * Math.sin(Math.PI * t) - 0.05 * Math.abs(Math.sin(Math.PI * a / 4.8)) * t, 0.05 + D * t); };
  sheet('cloth', drape, 24, 5, 2 * AWN, 6.4, Object.assign({ flip: true, k: 0.5, uv: (s, t) => [stripe(mix(-AWN, AWN, s)), VY(t)] }, S)); sheet('cloth', (s, t) => { const a = mix(-AWN, AWN, s), b = drape(s, 1); return [b[0], b[1] - t * (0.78 + 0.30 * Math.abs(Math.sin(Math.PI * a / SW))), b[2] - 0.04 * t]; }, 112, 1, 2 * AWN, 1, Object.assign({ vert: true, uv: (s, t) => [stripe(mix(-AWN, AWN, s)), VY(t)] }, S));
  for (const e of [-1, 1]) flat('cloth', outline([[0, y0], [D * 0.5, (y0 + y1) / 2 - 0.35], [D, y1], [D, y1 - 0.9], [0, y0 - 1.6]]), W.O(e * AWN, 0, 0.05), W.n, UP, Object.assign({ vert: true, uv: (x, y) => [stripe(x), VY(0.5 + 0.02 * y)] }, S));
  for (const a of [-14.3, -4.5, 4.5, 14.3]) { pipe('iron', [W.O(a, y1 - 0.15, D), W.O(a, 11.0, 2.8), W.O(a, 9.2, 0.7)], 0.075, null, { segs: 6, radial: 5, side: 's' }); pipe('iron', [W.O(a, y1 - 0.10, D), W.O(a, (y0 + y1) / 2 - 0.52, D / 2), W.O(a, y0 - 0.2, 0.1)], 0.06, null, { segs: 5, radial: 5, side: 's' }); }
  pipe('iron', [W.O(-AWN, y1 + 0.02, D), W.O(AWN, y1 + 0.02, D)], 0.08, null, { segs: 1, radial: 5, side: 's' });
  // the sign, garlands of roses beside it, a cornice
  picture('sign', W.O(-4.9, 14.9, 0.34), W.u, UP, 9.8, 2.45, Object.assign({ k: 2 }, S)); run('art', deeper(W, 0.30), oblong(-4.9, 14.9, 4.9, 17.35), true, FRAME(0.30)); for (const e of [-1, 1]) painted('swag', W.O(e > 0 ? 5.5 : -14.4, 14.85, 0.03), W.u, UP, 8.9, 1.9, 0, S);
  run('art', W, [[-HALF - 0.1, 0], [HALF + 0.1, 0]], false, pf(19.5, -1.4).band('cream').l(19.5, 1.10).band('gold').l(19.25, 1.14).l(19.15, 1.06).band('acanthus').c(18.55, 0.62, 0.22, 4).band('gold').l(18.45, 0.62).band('egg').c(18.05, 0.28, 0.25, 3).band('gold').l(17.95, 0.24).l(17.85, 0.02), { every: 4 });
  for (const e of [-1, 1]) { plane('art', W.O(e * HALF, 0, e > 0 ? 0 : -1.6), [0, 0, e], UP, 1.6, 13.6, green); plane('art', W.O(e * HALF, 13.6, e > 0 ? 0 : -12), [0, 0, e], UP, 12, 5.9, cream); }
  // over the middle a great half round of glass, a roof of zinc behind it
  { const R = 6.3, y = 19.5, Q = deeper(W, -0.35); flat('verre', outline(over(0, R, 0, 34)), Q.O(0, y), W.u, UP, Object.assign({ uv: (a, b) => pane('fan', 0.5 + a / (2 * R), b / R) }, S)); run('art', Q, over(0, R, y, 34), false, pf(0.95, -0.5).band('green').l(0.95, 0.30).band('gold').l(0.80, 0.42).band('laurel').l(0.34, 0.42).band('gold').l(0.26, 0.34).band('bead').c(0.0, 0.10, 0.3, 3), { smooth: true });
    sheet('things', (s, t) => { const a = Math.PI * s; return W.O(Math.cos(a) * (R + 0.9), y + Math.sin(a) * (R + 0.9), mix(-0.8, -11, t)); }, 18, 2, 1, 1, Object.assign({ vert: true, uv: (s, t) => of('iron', 0.5)(s * 12, t * 4), tint: [3.4, 3.8, 4.2] }, S)); const m = basis(Q, 0, y + R + 0.85, 0); for (const [a, l] of [[0, 1.6], [0.6, 1.25], [-0.6, 1.25], [1.15, 0.95], [-1.15, 0.95]]) lath('gold', [[0, 0, 0], [Math.sin(a) * l * 0.6, Math.cos(a) * l * 0.6 + 0.1, 0.12], [Math.sin(a) * l * 1.15, Math.cos(a) * l, 0.05]], [0.34, 0.10], 0.10, m, { across: [Math.cos(a), -Math.sin(a), 0], segs: 5, side: 's' });
    for (const e of [-1, 1]) { const u = basis(Q, e * 10.8, y, 0); made('marble', pf(0.62, 0).l(0.62, 0.2).c(0.24, 0.5, -0.3, 3).thru([[0.70, 1.1], [0.95, 1.6]], 3).l(1.1, 1.9).l(0.9, 1.9), 16, u, S); const p = W.O(e * 10.8, y + 2.7, -0.35); ball(...p, 1.5, { seed: 60 + e, n: 40, roses: 16, rose: 0.5, leaf: 1.5, side: 's' }); } }
  // inside: the floor goes on, lamps, a painted distance
  const IN = { side: 's' }; plane('floor', [-HALF, FL, CZ + BACK], [1, 0, 0], [0, 0, -1], 2 * HALF, BACK, Object.assign({ k: 0.5, uv: (s, t) => [mix(-HALF, HALF, s) / TF, t * BACK / TF] }, IN)); plane('cafe', W.O(-HALF, 0, -BACK), W.u, UP, 2 * HALF, 14.6, Object.assign({ uv: (s, t) => { const a = mix(-HALF, HALF, s), y = FL + 14.6 * t - 4.4, D = 180 / Math.PI; return [(Math.atan(a / 49) * D + 17.2) / 34.4, (Math.atan(y / Math.hypot(49, a)) * D + 10.8) / 17.6]; }, nu: 14, nv: 8 }, IN));
  plane('art', [-HALF, FL + 14.6, CZ], [1, 0, 0], [0, 0, 1], 2 * HALF, BACK, cream); for (const e of [-1, 1]) plane('art', W.O(e * (HALF - 0.02), 0, e > 0 ? -BACK : 0), [0, 0, -e], UP, BACK, 14.6, cream);
  for (const e of [-1, 1]) { const m = basis(W, e * 4.5, 0, -4.6); made('green', pf(0.55, 0).l(0.55, 1.1).c(0.34, 1.4, 0.3, 3).thru([[0.30, 7], [0.27, 12.2]], 1), 12, m, S); turn('art', pf(0.28, 11.6).band('acanthus').thru([[0.44, 12.2], [0.86, 12.9]], 2), 14, m, S); for (const y of [1.35, 11.4]) made('gold', pf(0.32, y).c(0.32, y + 0.3, 0.5, 3), 12, m, S); }
  for (const a of [-9, 0, 9]) { const p = W.O(a, 9.6, -4.4); stick('gold', 0.07, 4.4, 0.07, xf(p[0], p[1] + 2.9, p[2]), S); made('gold', pf(0.5, 0.42).c(0.12, 0.74, 0.3, 3), 10, xf(...p), S); globe(...p, 0.66, { side: 's', own: 2.2 }); }
  lit(-HALF + 1, FL + 1, CZ + BACK - 0.4, [0.55, 0.34, 0.16], [0, 13, 0], [2 * HALF - 2, 0, 0]);      // what the lit hall beyond gives
  for (const a of [-11.2, -4.5, 4.5, 11.2]) { const p = W.O(a, 9.6, 3.4); stick('iron', 0.06, 2.6, 0.06, xf(p[0], p[1] + 1.8, p[2]), S); made('gold', pf(0.36, 0.26).c(0.08, 0.52, 0.3, 3), 10, xf(...p), S); globe(...p, 0.46, { side: 's', own: 1.35 }); }
  for (const e of [-1, 1]) { const p = W.O(e * 5.9, 17.9, 1.5); lath('gold', [W.O(e * 5.9, 15.6, 0.05), W.O(e * 5.9, 15.9, 0.9), W.O(e * 5.9, 17.2, 1.5)], [0.16, 0.10], 0.10, null, { across: [1, 0, 0], segs: 6, side: 's' }); globe(p[0], p[1] - 0.2, p[2], 0.44, { side: 's', own: 1.0 }); }
}
// its wings: tiles with irises, garlands, lamps
for (const e of [-1, 1]) {
  const W = deeper(SOUTH, -0.8), S = { side: 's' }, a0 = e > 0 ? HALF : -AY - 1, w = AY + 1 - HALF, c = e * (HALF + AY) / 2, cream = { uv: coat('cream'), side: 's', k: 0.5 }; plane('art', W.O(a0, 0), W.u, UP, w, 14.4, cream); painted('green', W.O(a0, 0, 0.12), W.u, UP, w, 1.6, 0, S); run('art', W, [[a0, 0], [a0 + w, 0]], false, pf(1.85, 0).band('gold').l(1.85, 0.18).c(1.60, 0.14, 0.4, 2), {});
  picture('tiles', W.O(c - 1.25, 2.7, 0.06), W.u, UP, 2.5, 6.88, Object.assign({ k: 2 }, S)); run('art', W, oblong(c - 1.25, 2.7, c + 1.25, 9.58), true, FRAME(0.34)); painted('swag', W.O(a0, 11.4, 0.03), W.u, UP, w, 1.8, 0, S); run('art', W, [[a0, 0], [a0 + w, 0]], false, pf(14.9, -0.8).band('cream').l(14.9, 0.80).band('gold').l(14.7, 0.84).band('egg').c(14.2, 0.40, 0.25, 3).band('gold').l(14.1, 0.36).band('laurel').l(13.6, 0.30).band('gold').l(13.5, 0), { every: 4 });
  for (const q of [-1, 1]) { const a = c + q * 3.0, p = W.O(a, 8.1, 1.05); lath('gold', [W.O(a, 6.2, 0.02), W.O(a, 6.0, 0.7), W.O(a, 6.8, 1.10), W.O(a, 7.5, 1.05)], [0.20, 0.12], 0.12, null, { across: [1, 0, 0], segs: 7, side: 's' }); made('gold', pf(0.10, -0.62).c(0.30, -0.36, -0.2, 3).l(0.2, -0.34), 10, xf(...p), S); globe(...p, 0.44, { side: 's', own: 1.0 }); }
}

// ---- before the wings: a column with posters, a stall of flowers ------------------------------------------------------------------------------------
{
  const x = -18.6, z = 21.4, S = { side: 's' }, m = xf(x, FL, z), R = 1.55, tours = ['tour', 'bal', 'tour', 'bal']; made('green', pf(1.9, 0).l(1.9, 0.5).c(1.62, 0.8, 0.3, 3).l(1.62, 1.3), 24, m, S); made('gold', pf(1.62, 1.26).c(1.62, 1.50, 0.5, 3), 24, m, S);
  for (let i = 0; i < 4; i++) sheet('art', (s, t) => { const a = Math.PI * 0.30 - (i + s) / 4 * TAU; return [x + Math.cos(a) * R, FL + 1.45 + t * 6.0, z + Math.sin(a) * R]; }, 7, 1, 2.4, 6.0, Object.assign({ k: 2, uv: (s, t) => spot(tours[i], s, t) }, S));
  made('gold', pf(1.60, 7.36).c(1.60, 7.60, 0.5, 3), 24, m, S); turn('art', pf(1.62, 7.55).band('green').l(1.62, 8.0).band('acanthus').c(2.2, 8.7, -0.2, 4).band('gold').l(2.3, 8.75).l(2.3, 8.95).l(1.9, 9.0), 24, m, S); made('green', pf(1.95, 8.95).c(0.72, 10.4, 0.18, 6).c(0.30, 11.1, -0.2, 3).l(0.26, 11.4), 20, m, Object.assign({ tint: [1.25, 1.3, 1.25] }, S)); made('gold', pf(0.34, 11.3).c(0.34, 11.6, 0.5, 3).thru([[0.12, 11.8], [0.30, 12.3], [0.05, 13.0], [0, 13.1]], 2), 12, m, S); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; lath('gold', [[Math.cos(a) * 2.2, 8.9, Math.sin(a) * 2.2], [Math.cos(a) * 2.45, 9.5, Math.sin(a) * 2.45], [Math.cos(a) * 2.1, 9.9, Math.sin(a) * 2.1]], [0.3, 0.1], 0.1, m, { across: [-Math.sin(a), 0, Math.cos(a)], segs: 4, side: 's' }); }
}
{
  const x = 18.8, z = 21.6, S = { side: 's' }, g = rng(8), m = xf(x, FL, z), M = (...a) => m.clone().multiply(xf(...a));
  for (const [y, d, w] of [[1.1, -0.9, 5.4], [2.2, 0.1, 5.4], [3.3, 1.1, 5.4]]) { stick('green', w, 0.16, 1.5, M(0, y, d), S); stick('gold', w + 0.04, 0.07, 1.54, M(0, y - 0.11, d), S); } for (const e of [-1, 1]) for (const [h, d] of [[1.1, -1.5], [3.3, 1.7], [2.2, 0.1]]) stick('green', 0.16, h, 0.16, M(e * 2.55, h / 2, d), S);
  const kinds = ['rose', 'violet', 'orange', 'rose', 'rose', 'violet', 'rose', 'orange', 'rose', 'violet', 'rose', 'rose']; for (let i = 0; i < 12; i++) {
    const r = Math.floor(i / 4), X = -1.95 + (i % 4) * 1.3, y = 1.18 + r * 1.1, d = -0.9 + r * 1.0, c = M(X, y, d); made(i % 3 ? 'iron' : 'brass', pf(0.34, 0).l(0.48, 0.80).l(0.52, 0.84).l(0.44, 0.84), 10, c, Object.assign({ tint: i % 3 ? [3.2, 3.4, 3.6] : [1, 1, 1] }, S)); const p = new V3(0, 0.84, 0).applyMatrix4(c), hue = PINKS[(i * 7 + r) % 4];
    for (let k = 0; k < 9; k++) { const a = k * 2.4 + i, q = 0.42 * Math.sqrt((k + 0.4) / 9), h = 0.55 + 0.5 * g() - q * 0.5, f = [Math.cos(a) * q * 1.6, 0.8, Math.sin(a) * q * 1.6 - 0.6], b = [p.x + Math.cos(a) * q * 1.4, p.y + h, p.z + Math.sin(a) * q * 1.4]; if (kinds[i] === 'rose') rosette(b, f, 0.30, a, hue, 's'); else card(kinds[i], [b[0], b[1] - 0.5, b[2]], [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4 - 0.15], [Math.cos(a) * 0.3, 0.4, -1], 0.95, 0.85, 0, [1.4, 1.4, 1.4], 's'); if (k % 3 === 0) card('spray', [p.x, p.y - 0.1, p.z], [Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8], [Math.cos(a), 0.3, Math.sin(a) - 0.5], 0.95, 0.8, 0.2, [1.2, 1.3, 1.1], 's'); }
  }
  pipe('walnut', [[0, 0, 1.9], [0, 9.6, 1.9]], 0.10, m, { segs: 1, radial: 6, side: 's' }); const N = 16; for (const f of [0, 1]) sheet('cloth', (s, t) => { const a = (f ? s : 1 - s) * TAU, r = 3.5 * t; return new V3(Math.cos(a) * r, 9.7 - 1.45 * t * t - 0.10 * t * (1 - Math.abs(Math.cos(a * N / 2))), 1.9 + Math.sin(a) * r).applyMatrix4(m).toArray(); }, 48, 3, 1, 1, Object.assign({ vert: true, uv: (s, t) => [(s * N * 128 + 64) / PIX, V(BANDS.valance[0] + 10 + 100 * t)] }, S)); made('gold', pf(0.16, 9.66).c(0, 10.1, 0.4, 3), 8, xf(x, FL, z + 1.9), S);
}
// palms beside the doors
for (const e of [-1, 1]) { const x = e * 13.5, z = 23.0, S = { side: 's' }, g = rng(12 + e), m = xf(x, FL, z); made('porcelain', pf(0.72, 0).l(0.78, 0.14).thru([[1.10, 0.9], [1.05, 1.6]], 3).l(1.22, 1.72).l(1.22, 1.9).l(1.0, 1.9).l(0.9, 1.6).l(0, 1.6), 18, m, Object.assign({ tint: [0.24, 0.42, 0.86] }, S)); made('gold', pf(1.12, 1.02).c(1.12, 1.18, 0.5, 2), 18, m, S); for (let i = 0; i < 13; i++) { const a = i * 2.39996, up = 0.35 + 1.0 * (i / 13), l = 3.6 + 0.8 * g(), d = [Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)], k = 1.0 + 0.5 * g(); const uv = pc('palm'), D = new V3(...d), T = new V3(-Math.sin(a), 0, Math.cos(a)); sheet('leaf', (s, t) => { const w = (t - 0.5) * 1.7, q = s * l; return [x + D.x * q + T.x * w, FL + 1.8 + D.y * q - 0.10 * q * q * (1.2 - 0.6 * Math.sin(up)) - 0.18 * w * w, z + D.z * q + T.z * w]; }, 5, 2, 1, 1, Object.assign({ vert: true, tint: [k, k, k], uv }, S)); } }

// ---- chestnut trees in the gardens, behind the cafe and the arbours -----------------------------------------------------------------------------------
{
  const g = rng(31); for (const [x, z, h, r, sd] of [[34, 21, 24, 7.5, 's'], [-34, 22, 25, 7.5, 's'], [29, 36, 28, 8.5, 's'], [-28, 38, 29, 8.5, 's'], [12, 46, 30, 9, 's'], [-13, 47, 29, 9, 's'], [40, 4, 21, 7, 'e'], [-41, 6, 21, 7, 'w']]) {
    const S = { side: sd }, top = GARDEN + h; pipe('bark', [[x, GARDEN, z], [x + 0.4, GARDEN + h * 0.45, z], [x, top - r * 0.2, z]], [1.1, 0.6], null, Object.assign({ segs: 3, radial: 7 }, S));
    // the crown: big boughs of leaves round a middle one, each with its own top
    const boughs = [[0, 0.42, 0, 0.62]]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + g() * 0.7, q = 0.52 + 0.16 * g(); boughs.push([Math.cos(a) * q, -0.32 + 0.55 * g(), Math.sin(a) * q, 0.42 + 0.14 * g()]); }
    for (const [bx, by, bz, k] of boughs) {
      const c = [x + bx * r, top + by * r, z + bz * r], R = k * r, n = k > 0.6 ? 44 : 27; geo('things', new THREE.SphereGeometry(R * 0.80, 8, 5), xf(...c), Object.assign({}, S, lump('leaf', [0.24, 0.28, 0.20])));
      for (let i = 0; i < n; i++) {
        const u = 1 - 1.62 * (i + 0.5) / n, a = i * 2.39996 + g() * 0.5, q = Math.sqrt(1 - u * u), d = [Math.cos(a) * q, u, Math.sin(a) * q]; if (d[0] * bx + d[1] * (by - 0.1) + d[2] * bz < -0.42) continue;      // what other boughs hide
        const l = 2.6 + 1.5 * g(), th = g() * TAU, k = 0.75 + 0.75 * g(), T = new V3(-Math.sin(a), 0, Math.cos(a)), B = new V3().crossVectors(new V3(...d), T), e = [0, 1, 2].map((j) => T.getComponent(j) * Math.cos(th) + B.getComponent(j) * Math.sin(th)); card(i % 2 ? 'spray' : 'spray2', [0, 1, 2].map((j) => c[j] + d[j] * R * 0.92 - e[j] * l * 0.4), e, d, l, l * 0.95, 0.10, [k, k * 1.05, k * 0.85], sd, [1, 1]);
      }
    }
  }
}

// ---- the table: a round of white marble on cast iron, blue marble and brass round the board ----------------------------------------------------------------
const RT = 11.25;
{
  const n = 22, arc = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI / 2; return [Math.cos(a) * RT, Math.sin(a) * RT]; }), rim = L.circle(RT, 88).reverse(), O = { vert: true, smooth: true };
  for (const sx of [1, -1]) for (const sz of [1, -1]) { const k = sx * sz > 0; flat('table', outline([[0, 0], ...arc]), [0, TOP, 0], k ? [0, 0, sz] : [sx, 0, 0], k ? [sx, 0, 0] : [0, 0, sz], { k: 1.0, uv: (x, y) => [(k ? y : x) / TABLE, 1 - (k ? x : y) / TABLE] }); }
  sweep('art', rim, true, pf(-0.03, TOP).band('gold').l(0.05, TOP + 0.02).band('rope').c(0.24, TOP - 0.16, 0.3, 3).band('gold').l(0.20, TOP - 0.20).c(-0.10, TOP - 0.44, 0.2, 3).l(-0.36, TOP - 0.46), FLOORP(0), O);
  sweep('art', rim, true, pf(-0.34, TOP - 0.44).band('whip').l(-0.40, TOP - 1.16).band('bead').c(-0.46, TOP - 1.30, 0.4, 3).band('gold').c(-0.70, TOP - 1.40, -0.3, 2).l(-1.8, TOP - 1.40), FLOORP(0), Object.assign({ tint: [2.4, 2.4, 2.4] }, O));
  const LIFT = { tint: [1.8, 1.8, 1.8] }; for (let i = 0; i < 6; i++) {      // legs of iron, bent like stems, gilt leaves on them
    const a = (i + 0.5) / 6 * TAU, p = (q, y) => [Math.cos(a) * q, y, Math.sin(a) * q], T = { across: [-Math.sin(a), 0, Math.cos(a)], segs: 13 }; lath('green', [p(9.1, TOP - 1.2), p(9.75, TOP - 1.6), p(9.8, TOP - 2.15), p(9.2, TOP - 2.75), p(8.3, TOP - 3.25), p(7.85, FL + 0.55), p(8.05, FL + 0.24), p(8.6, FL + 0.12)], [0.80, 0.50], [0.50, 0.24], null, Object.assign({}, T, { segs: 20 }, LIFT)); lath('green', [p(8.3, TOP - 3.2), p(6.6, TOP - 2.75), p(4.6, TOP - 2.7), p(2.9, TOP - 3.05), p(1.3, FL + 0.75)], [0.40, 0.56], [0.28, 0.40], null, Object.assign({}, T, { segs: 12 }, LIFT));
    lath('gold', [p(9.45, TOP - 1.25), p(10.03, TOP - 1.62), p(10.08, TOP - 2.15), p(9.5, TOP - 2.75), p(8.75, TOP - 3.1)], [0.66, 0.10], 0.10, null, Object.assign({}, T, { segs: 12 })); lath('gold', [p(8.75, FL + 0.28), p(8.2, FL + 0.44), p(8.06, FL + 0.8), p(8.35, FL + 1.25)], [0.60, 0.12], 0.10, null, Object.assign({}, T, { segs: 8 }));
  }
  made('green', pf(1.9, 0).l(1.9, 0.22).c(1.2, 0.55, -0.2, 4).thru([[0.72, 1.0], [1.05, 1.7], [0.66, 2.3], [1.30, 2.75]], 4), 20, xf(0, FL, 0), { k: 0.4, tint: [1.8, 1.8, 1.8] }); made('gold', pf(1.94, 0.18).c(1.90, 0.32, 0.4, 2).l(1.6, 0.34), 20, xf(0, FL, 0)); cbox('ghost', 9.9, 0.44, 9.9, [0, TOP + 0.22, 0], { skip: 'b' });
}
const T = TOP;
{                                                                               // behind on the left a lamp: bronze lilies, a shade of coloured glass
  const x = -7.95, z = -4.75, m = xf(x, T, z, 0.3), v = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; made('gold', pf(1.05, 0).l(1.05, 0.07).c(0.80, 0.22, 0.3, 3).c(0.26, 0.46, -0.25, 4).l(0.1, 0.5), 26, m, { tint: [0.72, 0.68, 0.62] });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; pipe('gold', Array.from({ length: 9 }, (_, j) => { const t = j / 8; return v(mix(0.34, 0.07, Math.pow(t, 0.6)), a + t * 4.2, 0.30 + t * 2.35); }), [0.115, 0.075], m, { segs: 18, radial: 7, tint: [0.72, 0.68, 0.62] }); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; lath('gold', [v(0.30, a, 0.42), v(0.72, a, 0.36), v(1.08, a, 0.13), v(1.28, a, 0.05)], [0.34, 0.06], 0.05, m, { across: [-Math.sin(a), 0, Math.cos(a)], segs: 5, tint: [0.72, 0.68, 0.62] }); }
  const y0 = 2.42, hr = (t) => [mix(1.82, 0.30, Math.pow(t, 1.55)), y0 + 1.28 * Math.pow(Math.sin(t * Math.PI / 2), 0.92)]; for (const h of [0, 1]) sheet('verre', (s, t) => { const a = -(h + s) * Math.PI, [r, y] = hr(t), k = 1 + 0.018 * Math.cos((h + s) * Math.PI * 10) * (1 - t); return new V3(Math.cos(a) * r * k, y - 0.05 * Math.cos((h + s) * Math.PI * 10) * (1 - t) ** 3, Math.sin(a) * r * k).applyMatrix4(m).toArray(); }, 20, 6, 3, 1.6, { uv: (s, t) => pane('shade', s, t) });
  made('gold', pf(0.34, y0 + 1.24).c(0.14, y0 + 1.46, 0.3, 3).thru([[0.08, y0 + 1.60], [0.13, y0 + 1.74], [0, y0 + 1.92]], 2), 14, m, { tint: [0.72, 0.68, 0.62] }); made('gold', pf(1.80, y0 - 0.02).c(1.86, y0 + 0.07, 0.5, 2).l(1.80, y0 + 0.09), 40, m, { tint: [0.72, 0.68, 0.62] });
  sheet('things', (s, t) => { const a = s * TAU, [r, y] = hr(t); return new V3(Math.cos(a) * r * 0.97, y - 0.03, Math.sin(a) * r * 0.97).applyMatrix4(m).toArray(); }, 24, 4, 1, 1, { vert: true, uv: (s, t) => of('cream', 1)(s * 3, t) }); burn(x, T + 2.86, z, 0.20, [135, 74, 30], true); halos.push([x, T + 3.0, z, 4.6, 0.045, 0.027, 0.012]);
}
{                                                                               // behind on the right a vase of Sevres blue with roses
  const x = 7.95, z = -4.75, m = xf(x, T, z, 0.4), g = rng(77), blue = { tint: [0.10, 0.19, 0.62] }; made('gold', pf(0.62, 0).l(0.62, 0.10).c(0.40, 0.22, -0.3, 3).l(0.30, 0.24), 22, m); made('porcelain', pf(0.28, 0.22).c(0.28, 0.40, 0.4, 2).thru([[0.58, 0.80], [0.74, 1.22], [0.52, 1.74], [0.30, 2.05]], 4).c(0.52, 2.36, -0.25, 3).l(0.46, 2.36).l(0.26, 2.1), 24, m, blue);
  for (const [r, y] of [[0.30, 0.38], [0.545, 0.72], [0.53, 1.72], [0.315, 2.03], [0.52, 2.34]]) made('gold', pf(r, y - 0.035).c(r, y + 0.035, 0.5, 2), 22, m); for (let i = 0; i < 4; i++) { const q = m.clone().multiply(xf(0, 1.20, 0, i * Math.PI / 2)); geo('art', (() => { const e = new THREE.CircleGeometry(0.30, 18), U = e.attributes.uv; for (let j = 0; j < U.count; j++) U.setXY(j, ...spot('plate', mix(0.36, 0.64, U.getX(j)), mix(0.36, 0.64, U.getY(j)))); return e; })(), q.clone().multiply(xf(0, 0, 0.752)), {}); }
  for (const e of [-1, 1]) lath('gold', [[e * 0.50, 1.70, 0], [e * 0.92, 1.92, 0], [e * 0.98, 1.42, 0], [e * 0.72, 1.12, 0]], [0.12, 0.08], 0.08, m, { across: [0, 0, 1], segs: 9 });
  const plain = coat('cream'), bloom = (p, f, r, tint) => {      // a rose: petals round petals, the outer ones curling back
    const N = new V3(...f).normalize(), A = new V3(1, 0, 0).cross(N).normalize(), B = new V3().crossVectors(N, A), n = 12; for (let i = 0; i < n; i++) {
      const o = i / (n - 1), a0 = i * 2.39996 + p[0] * 3, wide = mix(1.9, 0.86, Math.sqrt(o)), k = 0.66 + 0.44 * o, R = r * mix(0.16, 0.98, Math.pow(o, 0.85)), H = r * mix(1.12, 0.62, o), curl = 0.75 * o * o;
      sheet('cloth', (s, t) => { const u = s * 2 - 1, a = a0 + u * wide * Math.sin(Math.PI * (0.16 + 0.62 * t)), lip = Math.max(0, t - 0.55) / 0.45, q = R * (0.22 + 0.78 * Math.pow(t, 0.62)) * (1 - 0.10 * u * u) + r * 0.34 * curl * lip * lip, h = H * Math.sin(Math.min(1, t * 1.15) * 1.45) - r * 0.42 * curl * lip * lip - 0.20 * r * u * u * t * t; return [0, 1, 2].map((j) => p[j] + A.getComponent(j) * Math.cos(a) * q + B.getComponent(j) * Math.sin(a) * q + N.getComponent(j) * h); }, 4, 4, 1, 1, { vert: true, uv: (s, t) => plain(s * 4, t * 0.4), tint: tint.map((c) => c * k) });
    }
  };
  const tints = [[2.1, 0.62, 1.15], [2.3, 1.45, 2.2], [2.5, 2.2, 3.0], [2.2, 1.0, 1.65]]; for (let i = 0; i < 12; i++) { const u = 0.98 - 1.02 * Math.pow(i / 12, 1.1), a = i * 2.39996 + 0.5, q = Math.sqrt(1 - u * u), f = [Math.cos(a) * q, u + 0.15, Math.sin(a) * q], c = [x + f[0] * 1.02, T + 2.75 + f[1] * 0.92, z + f[2] * 1.02]; bloom(c, f, 0.44 * (0.9 + 0.25 * g()), tints[i % 4]); pipe('leaf', [[x + f[0] * 0.15, T + 2.25, z + f[2] * 0.15], [x + f[0] * 0.55, T + 2.6 + f[1] * 0.3, z + f[2] * 0.55], c], 0.035, null, { segs: 3, radial: 4 }); }
  for (let i = 0; i < 24; i++) { const a = i * 2.39996, u = 0.7 - 1.1 * (i / 24), q = Math.sqrt(1 - u * u), d = [Math.cos(a) * q, u * 0.6 + 0.1, Math.sin(a) * q], k = 1.0 + 0.5 * g(); card(i % 2 ? 'spray' : 'spray2', [x + d[0] * 0.3, T + 2.62 + d[1] * 0.4, z + d[2] * 0.3], d, [d[0] * 0.4, 1, d[2] * 0.4], 1.35, 1.05, 0.22, [k, k, k * 0.85], '', [2, 3]); }
}
{                                                                               // near on the left croissants on porcelain, a cup of chocolate, the evening paper
  const disc = (m, P, name) => turn('art', P, 32, m, { uv: (t, r) => spot(name, 0.5 + Math.cos(t * TAU) * r.a / 3.5, 0.5 - Math.sin(t * TAU) * r.a / 3.5) }), m = xf(-8.0, T, 4.85, 0.5); made('porcelain', pf(1.10, 0).l(1.72, 0.20).c(1.74, 0.25, 0.4, 2), 32, m); disc(m, pf(1.74, 0.25).l(1.70, 0.255).l(1.16, 0.09).l(0.6, 0.075).l(0, 0.075), 'plate');
  const roll = (n, r0) => sheet('things', (s, t) => {      // a croissant: one long roll of leaves, bent
    const u = s * 2 - 1, b = t * TAU, a = u * 1.75, turns = (u * 4.4 + 0.42 * Math.cos(b) * Math.sign(u || 1) + 20) % 1, w = r0 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.3)), 0.60) * (1 + 0.16 * (u > 0 ? turns : 1 - turns) - 0.06), R = 0.62 + w * Math.cos(b); return new V3(Math.sin(a) * R, w * Math.sin(b) * (Math.sin(b) < 0 ? 0.80 : 1.0), -Math.cos(a) * R * 0.94 + 0.3).applyMatrix4(n).toArray(); }, 60, 11, 1, 1, { vert: true, flip: true, uv: (s, t) => of('crust', 1)(s * 5.5, 0.15 + 0.7 * fold(t * 2)), tint: [1.05, 0.95, 0.85] });
  roll(m.clone().multiply(xf(-0.42, 0.40, -0.28, 0.4, 1.0)), 0.36); roll(m.clone().multiply(xf(0.52, 0.40, 0.18, 2.6, 0.98)), 0.36); roll(m.clone().multiply(xf(0.05, 0.92, 0.0, 1.35, 0.96, 0.10)), 0.35);
  { const c = xf(-9.75, T, 2.45, 0.8, 1.45); disc(c.clone().multiply(xf(0, 0, 0, 0, 0.30)), pf(1.74, 0.25).l(1.70, 0.255).l(1.16, 0.09).l(0, 0.075), 'plate'); made('porcelain', pf(0.34, 0).l(0.52, 0.06).l(0.52, 0.075), 24, c); made('porcelain', pf(0.17, 0.04).c(0.31, 0.34, 0.2, 4).l(0.34, 0.44).l(0.31, 0.44).l(0.27, 0.34), 22, c); made('gold', pf(0.335, 0.42).c(0.325, 0.455, 0.5, 2), 22, c); made('choco', pf(0.30, 0.375).l(0, 0.375), 16, c); lath('porcelain', [[0.30, 0.38, 0], [0.50, 0.36, 0], [0.48, 0.20, 0], [0.26, 0.14, 0]], 0.07, 0.05, c, { across: [0, 0, 1], segs: 6 }); steam.push({ at: [-9.75, T + 0.62, 2.45], w: 0.75, h: 1.7 }); }
  { const n = xf(-6.35, T, 8.0, 0.42), page = (w, h, y, o, from) => sheet('art', (s, t) => new V3((s - 0.5) * w, y + 0.05 * Math.sin(s * 3.1) + 0.10 * Math.pow(s, 6), (0.5 - t) * h).applyMatrix4(n).toArray(), 8, 1, w, h, Object.assign({ k: 2, uv: (s, t) => spot('news', from + s * (1 - from), t) }, o)); page(3.05, 2.05, 0.05, {}, 0); }
}
{                                                                               // near on the right macarons on a stand, scent in cut glass, a box of chocolates
  const m = xf(7.95, T, 4.95), g = rng(18); made('porcelain', pf(0.74, 0).l(0.74, 0.05).c(0.17, 0.24, -0.25, 4).l(0.14, 0.50).c(0.42, 0.72, -0.2, 3).l(1.55, 0.80).c(1.60, 0.90, 0.4, 2).l(1.52, 0.90).l(0, 0.83), 30, m); for (const [r, y] of [[0.745, 0.045], [1.605, 0.87], [0.15, 0.48]]) made('gold', pf(r, y - 0.03).c(r, y + 0.03, 0.5, 2), 28, m);
  const hues = [[1.05, 0.42, 0.50], [0.62, 0.85, 0.46], [1.15, 0.92, 0.42], [0.72, 0.58, 0.95], [1.1, 0.72, 0.66], [0.48, 0.26, 0.17], [1.15, 1.05, 0.90]], macaron = (n, hue) => { const c = hues[hue % 7], even = of('cream', 0.3), O = { tint: c, uv: (t, r) => even(1.2 + 0.2 * Math.cos(t * TAU), 1.4 + 0.2 * Math.sin(t * TAU) + r.a * 0.3) }; made('cream', pf(0.30, -0.15).c(0.36, -0.08, 0.4, 2).l(0.355, -0.05), 13, n, O); made('linen', pf(0.32, -0.05).c(0.32, 0.05, 0.3, 2), 13, n, { tint: c.map((v) => 0.45 + v * 0.5) }); made('cream', pf(0.355, 0.05).l(0.36, 0.08).c(0.26, 0.17, 0.22, 3).l(0, 0.20), 13, n, O); };
  [[9, 1.12], [8, 0.94], [6, 0.74], [5, 0.54], [3, 0.30], [1, 0]].forEach(([n, r], j) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + j * 0.5 + 0.1 * g(); macaron(m.clone().multiply(xf(Math.cos(a) * r, 1.10 + j * 0.42 + (r ? 0 : -0.10), Math.sin(a) * r, 0)).multiply(new THREE.Matrix4().makeRotationY(-a)).multiply(xf(0, 0, 0, 0, 1, 0, r ? -0.95 : 0)), j * 2 + i); } });
  { const n = xf(9.75, T, 2.35, 0.35), amber = [1.9, 0.86, 0.20]; blown(pf(0.40, 0).l(0.50, 0.08).l(0.55, 0.72), 8, n, { tint: amber }); blown(pf(0.55, 0.72).l(0.56, 0.86).c(0.17, 1.18, 0.28, 3).l(0.15, 1.30), 8, n, { tint: [1.05, 0.98, 0.86] }); made('gold', pf(0.19, 1.24).c(0.19, 1.40, 0.4, 2).l(0.12, 1.42), 14, n); blown(pf(0.09, 1.40).l(0.30, 1.66).l(0.34, 1.86).l(0.14, 2.10).l(0, 2.12), 8, n, { tint: [1.1, 0.95, 0.72] }); picture('medal', new V3(-0.26, 0.24, 0.545).applyMatrix4(n).toArray(), new V3(1, 0, 0).transformDirection(n).toArray(), UP, 0.52, 0.42, { vert: true, tint: [1.1, 1.05, 0.9] }); }
  { const n = xf(6.45, T, 8.15, -0.38), M = (...a) => n.clone().multiply(xf(...a)); stick('crimson', 2.5, 0.42, 1.45, M(0, 0.21, 0), { tint: [0.55, 0.45, 0.55] }); stick('gold', 2.36, 0.05, 1.31, M(0, 0.41, 0)); stick('linen', 2.26, 0.05, 1.21, M(0, 0.425, 0)); for (let i = 0; i < 10; i++) { const q = M(-0.86 + (i % 5) * 0.43, 0.45, i < 5 ? -0.28 : 0.28), c = (i * 3) % 4; made(c === 1 ? 'cream' : 'choco', pf(0.17, 0).c(0.15, 0.15, 0.25, 3).l(0.05, 0.20).l(0, 0.20), c === 2 ? 4 : 10, q, { tint: c === 3 ? [2.6, 2.3, 2.2] : c === 1 ? [1.05, 0.95, 0.80] : [1.3, 1.2, 1.2] }); made('gold', pf(0.05, 0.19).l(0, 0.24), 6, q); }
    const l = M(0, 1.09, -1.04, 0, 1, 1.13); stick('crimson', 2.56, 0.09, 1.50, l, { tint: [0.55, 0.45, 0.55] }); const o = new V3(-1.22, 0.052, 0.69).applyMatrix4(l), u = new V3(1, 0, 0).transformDirection(l), w = new V3(0, 0, -1).transformDirection(l); picture('box', o.toArray(), u.toArray(), w.toArray(), 2.44, 1.38, { k: 2 }); }
}

// a soft light over the table, from where the game's own light stands
{ const c = new V3(9, 15.5, 9), d = new V3(0, TOP, 0).sub(c).normalize(), u = new V3().crossVectors(d, new V3(0, 1, 0)).normalize(), v = new V3().crossVectors(d, u), w = 9; c.addScaledVector(u, -w / 2).addScaledVector(v, -w / 2); lit(c.x, c.y, c.z, [5.7, 4.2, 2.6], u.multiplyScalar(w).toArray(), v.multiplyScalar(w).toArray()); }

// ---- a balloon on its rope beyond the gardens ----------------------------------------------------------------------------------------------------
{
  const c = [128, 74, -392]; part('balloon'); pivots.balloon = c; const m = xf(...c), R = 15.5, shape = (t) => { const a = t * Math.PI; return [R * Math.sin(a) * (a > 1.8 ? 1 - 0.20 * ((a - 1.8) / 1.34) ** 2 : 1) + 0.6 * (t > 0.97 ? 1 : 0), R * (0.10 + Math.cos(a) * (a > 1.57 ? 1.22 : 1.0))]; };
  sheet('cloth', (s, t) => { const a = s * TAU, [r, y] = shape(0.985 * t), k = 1 + 0.018 * Math.abs(Math.sin(a * 8)); return new V3(Math.cos(a) * r * k, y, Math.sin(a) * r * k).applyMatrix4(m).toArray(); }, 48, 14, 1, 1, { vert: true, uv: (s, t) => [(s * 16 * 128) / PIX, V(BANDS.valance[0] + 10 + 100 * t)], tint: [1.1, 1.1, 1.1] });
  for (const [t0, t1, b] of [[0.40, 0.52, 'swag'], [0.365, 0.395, 'gold'], [0.525, 0.55, 'gold']]) for (const h of [0, 1]) sheet('art', (s, t) => { const a = (h + s) * Math.PI, [r, y] = shape(mix(t0, t1, 1 - t)); return new V3(Math.cos(a) * (r + 0.35), y, Math.sin(a) * (r + 0.35)).applyMatrix4(m).toArray(); }, 16, 2, 1, 1, { vert: true, flip: true, uv: (s, t) => [s, V(BANDS[b][0] + 6 + (BANDS[b][1] - 12) * (1 - t))] });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, [r, y] = shape(0.80); pipe('walnut', [[Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * 1.9, -26.5, Math.sin(a) * 1.9]], 0.10, m, { segs: 1, radial: 3 }); } made('rattan', pf(1.7, -30.5).l(2.2, -27.2).l(1.9, -27.2), 12, m); made('gold', pf(2.2, -27.4).c(2.2, -26.9, 0.5, 2), 12, m); pipe('walnut', [[0, -30.5, 0], [4, -60, 3], [6, -100, 6]], 0.12, m, { segs: 5, radial: 3 }); part('');
  moves.push({ part: 'balloon', from: c, to: [131, 86, -396], time: 95, at: 0.15, bob: 0.5, rock: 0.012, back: true });
}

// ---- the fountain in the axis plays in changing colours; from the tower's top three lights go round --------------------------------------------------------
// (the basin is painted: the water is put on the sheet that carries it, smaller by as much as that stands nearer)
const jets = [];
{
  const g = rng(91), at = [0, GARDEN, -60 * 5.6], near = FS / Math.hypot(at[0], at[2]), put = (x, y, z) => [at[0] + x * 5.6, at[1] + y * 5.6, at[2] + z * 5.6].map((v, i) => EYE[i] + (v - EYE[i]) * near), jet = (a, b, rise, wide, hue) => jets.push([...put(...a), ...put(...b), rise * 5.6 * near, wide * 5.6 * near, g(), hue]);
  for (let i = 0; i < 18; i++) { const a = (i + 0.5) / 18 * TAU, c = Math.cos(a), s = Math.sin(a); jet([c * 9.4, 0.7, s * 9.4], [c * 4.4, 0.8, s * 4.4], 3.6, 0.75, 0); }      // from the rim inward
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, c = Math.cos(a), s = Math.sin(a); jet([c * 0.12, 6.4, s * 0.12], [c * 2.0, 4.9, s * 2.0], 4.6 + 0.8 * g(), 0.55, 0.25); } jet([-0.05, 6.4, 0], [0.05, 6.4, 0], 6.2, 0.8, 0.25);      // the plume
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, c = Math.cos(a), s = Math.sin(a); jet([c * 3.0, 4.75, s * 3.0], [c * 3.9, 0.8, s * 3.9], 0.35, 0.95, 0.5); }      // over the brim of the bowl
}
const beams = [], TOWER = [0, 5.5 + 500 * Math.tan(22.4 * Math.PI / 180), -500]; for (const [i, c] of [[0, [0.30, 0.42, 0.85]], [1, [0.80, 0.74, 0.62]], [2, [0.85, 0.34, 0.30]]]) beams.push([...TOWER, i / 3 * TAU + 0.4, 0.10, 1 / 9, 0, 0, 0.05, 0.2, 560, 1.5, 62, ...c.map((v) => v * 0.30)]);

// ---- for the game -------------------------------------------------------------------------------------------
{ const az = -7 * Math.PI / 180, up = 4 * Math.PI / 180, k = 1.63 * 1.1; lights.push([2, Math.sin(az) * Math.cos(up), Math.sin(up), -Math.cos(az) * Math.cos(up), 0.03, 1.25 * k, 0.62 * k, 0.40 * k, 0, 0, 0, 0, 0, 0]); }      // what is left of the sun, as in far.py
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('ps/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`ps/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 84 }); two('art', 'n', { tile: 1, sharp: 8, q: 74, wide: 768 }); two('art', 'r', { tile: 1, q: 76, wide: 768 });
colour('floor', { tile: 1, sharp: 8, q: 80, wide: 512 }); two('floor', 'n', { tile: 1, q: 70, wide: 512 }); two('floor', 'r', { tile: 1, q: 74, wide: 256 });
colour('stone', { tile: 1, q: 78, wide: 512 }); two('stone', 'n', { tile: 1, q: 70, wide: 256 }); two('stone', 'r', { tile: 1, q: 74, wide: 256 });
colour('table', { sharp: 8, q: 88 }); two('table', 'r', { q: 80, wide: 512 }); colour('verre', { q: 86, wide: 768 });
colour('leaves', { q: 82, wide: 768 }); two('leaves', 'r', { q: 84, wide: 1024 }); colour('treil', { tile: 1, q: 78, wide: 256 }); two('treil', 'r', { tile: 1, q: 84, wide: 256 });
colour('things', { q: 82 }); two('things', 'n', { q: 72, wide: 512 }); two('things', 'r', { q: 78, wide: 512 });
const GAIN = 1.0;
pics['cafe-c'] = { file: at('pcafe/cafe-c.png'), kind: 'colour', q: 84 }; mats.cafe.glow = [1, 1, 1].map((v) => v * 3.4 * GAIN / Math.PI);
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 86 }], ['tour-c', 'colour', { sharp: 4, q: 86 }], ['fair-c', 'colour', { sharp: 4, q: 85 }], ['cover-r', 'two', { q: 84, wide: 1536 }]]) pics[n] = Object.assign({ file: at('pview/' + n + '.png'), kind }, o);
const G0 = GARDEN - 0.05, layer = (n, a, k, o) => Object.assign({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp }, o);
module.exports = {
  lights, pivots, split: 400, whole: ['table', 'floor', 'cafe', 'verre'],
  pack: {
    flames, halos, steam, fires: [], simplify: { parts: { balloon: 0.04 }, mats: { stone: 0.010, leaf: 0.012 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, mirrored: [], env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-AX, FL, NZ], [AX, 13, CZ]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, aside: ['lattice-e', 'lattice-w'], bounds: { r: 16, y0: -4, y1: 13.5, tableR: RT, tableY: TOP, solid: [] },
      outdoor: true, vista: true, fog: '#5a5470', fogDensity: 0, hemi: ['#c4bcd8', '#6e5238'], lights: { hemi: 0.75, chand: 0, color: '#ffd09a', fire: 1 }, glow: 1.0,
      key: { from: [11, 17, 10], color: '#ffe2bc', power: 3.6 },
    },
    far: {
      eye: EYE, beams, jets: { hues: [[1.0, 0.42, 0.50], [0.98, 0.72, 0.28], [0.34, 0.62, 1.0], [0.50, 0.95, 0.62]], list: jets }, sun: [Math.sin(-0.122) * 0.9976, 0.07, -Math.cos(-0.122) * 0.9976], low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [0, 0, 0], stars: 160,
      sheets: [layer('tour', 'cover-r', 0, { on: [[575, G0], [575, 420]] }), layer('fair', 'cover-r', 1, { on: [[24, G0], [90, G0], [FS, G0], [FS, 130]] })],      // the ground lies flat as far as the balustrade hides it, then all stands upright
    },
    birds: [], moves,
  },
};
