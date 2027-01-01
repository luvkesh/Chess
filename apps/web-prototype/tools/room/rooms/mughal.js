'use strict';
// A garden pavilion in Agra, about 1650, by moonlight. Four great cusped arches of white marble let with flowers of
// carnelian, lapis and jade; through the one ahead the long pool runs between cypresses and oil lamps to the Taj Mahal
// (painted, ./mughal/far.py). To the left a low seat with silks and a veena, to the right a peacock on the pierced
// marble railing, behind the players the court before the great gate. Moonlight falls in from the right through the
// railing, lanterns hang in the corners, and a lamp inside the table's pierced foot throws its pattern on the floor.
// ../layout.js reads this; WORK lies in the folder that holds ms/ (surfaces.py), mview/ (../view.py) and mparts/.
const path = require('path');
const L = require('../shapes.js');
const { mix, step, noise, through, fold, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, FLOOR, TABLE, LEAVES, ARCH } = require('./mughal/pictures.js');
const FAR = require('./mughal/far.json');
const { THREE, K, TAU, rng, mat, part, geo, xf, sheet, plane, flat, outline, pf, sweep, turn, block, cbox, FLOORP } = L;
const at = (f) => path.join(L.work, '..', f);
const FL = -4.6, TOP = -0.46, LAWN = -9.4, WALK = -8.82, RIM = -8.7, WATER = -9.95;      // the pavilion's floor, the table's top; the garden
const A = ARCH.half, C = 17.6, E = FLOOR, SP = 5.5, WT = SP + ARCH.top, CE = WT + 3.0, IN = C - 0.9;      // columns beside the great arches and at the corners, edge of the floor; top of the columns, of the arches' wall, the ceiling; the wall's face
const POOL = [-17.5, 17.5, -548, -34];
const UP = [0, 1, 0];
const lights = [], flames = [], fires = [], pivots = {}, moves = [];
L.sides((x, y, z) => (z < -12.5 ? 'n' : z > 12.5 ? 's' : x > 12.5 ? 'e' : x < -12.5 ? 'w' : ''));
const GROUND = { side: 'ground' };

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const worked = (n, o) => Object.assign({ c: n + '-c', n: n + '-n', r: n + '-r' }, o);
const cards = { c: 'plants-c', r: 'plants-r', rk: 'cut', rough: 0.8, gloss: 1.0, thin: 0.45, sway: 0.16, most: 6 };
const DRAWN = {
  marble: [[0.745, 0.735, 0.70], worked('marble', { gloss: 1.0, rk: 'shade' })],
  floor: [[0.555, 0.457, 0.398], worked('floor', { gloss: 1.1 })],
  art: [[0.52, 0.43, 0.36], worked('art', { gloss: 1.0 })],
  table: [[0.624, 0.531, 0.475], { c: 'table-c', r: 'table-r', gloss: 1.1, open: 0.3, top: 1 }],
  stone: [[0.34, 0.165, 0.11], worked('stone', { gloss: 0.5, rk: 'shade' })],
  lawn: [[0.05, 0.088, 0.03], worked('lawn', { gloss: 0.25, rk: 'shade' })],
  things: [[0.40, 0.31, 0.23], { c: 'things-c', n: 'things-n', r: 'things-r', gloss: 1.1, open: 0.3 }],
  jali: [[0.665, 0.656, 0.625], { c: 'jali-c', r: 'jali-r', rk: 'cut', rough: 0.34, gloss: 1.0, thin: 0.05 }, { sheet: true, cut: at('ms/jali.cut') }],
  lattice: [[0.40, 0.27, 0.10], { c: 'jali-c', r: 'jali-r', rk: 'cut', tint: [1.0, 0.62, 0.22], rough: 0.32, metal: 1, gloss: 1.0 }, { sheet: true, clear: true }],
  silk: [[0.20, 0.06, 0.05], worked('art', { gloss: 0.7, thin: 0.35 }), { sheet: true }],
  leaf: [[0.13, 0.17, 0.07], cards, { sheet: true, cut: at('ms/plants.cut') }],
  glow: [[0.5, 0.4, 0.3], { c: 'things-c', n: 'things-n', tint: [1.0, 0.8, 0.5], rough: 0.6, gloss: 0.4, glow: [5.2, 2.5, 0.8], most: 1 }, { clear: true }],
  ghost: [[0.55, 0.52, 0.48], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe } = stuffs(['marble', 'gold', 'silver', 'bronze', 'walnut', 'ebony', 'linen', 'red', 'jade', 'lapis', 'ruby', 'leaf', 'bark', 'soot', 'ivory', 'sandstone']);

const PX = 2048, V = (y) => 1 - y / PX;
{
  const MOTIF = { vine: 256, lotus: 128, chevron: 64, star: 128, guard: 64, tassel: 64, paisley: 256, bead: 64 }, bands = {};
  for (const [n, [y, h]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m: MOTIF[n], n: PX / MOTIF[n] };
  { bands.gold = { v0: V(BANDS.tassel[0] + 7), v1: V(BANDS.tassel[0] + 3), h: 4, m: 4, n: 512 }; }
  L.trims({ w: 1, bands });
}
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 1.5 + (w - 3) * a) / PX, V(y + 1.5 + (h - 3) * (1 - b))]; };
const bloom = (name, a, b) => { const [x, y, w, h] = LEAVES[name]; return [(x + 2 + (w - 4) * a) / 1024, 1 - (y + 2 + (h - 4) * (1 - b)) / 1024]; };
const MB = { tile: 7 }, ST = { tile: 12 };
const sq = (a, back) => (back ? [[a, -a], [-a, -a], [-a, a], [a, a]] : [[a, a], [-a, a], [-a, -a], [a, -a]]);      // turned back, a moulding's `a` points outward
// the four sides, seen from the table: U to the right, O outward
const SIDES = [[[1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0]], [[-1, 0, 0], [0, 0, 1]], [[0, 0, -1], [-1, 0, 0]]];      // north, east, south, west
const P4 = (i, u, y, n) => { const [U, O] = SIDES[i]; return [U[0] * u + O[0] * n, y, U[2] * u + O[2] * n]; };
const turned = (i) => new THREE.Matrix4().makeRotationY(-i * Math.PI / 2);                                             // north to that side

// ---- light -----------------------------------------------------------------------------------------------
const SUN = (() => { const d = [0.62, 0.56, 0.55], l = Math.hypot(...d); return d.map((x) => x / l); })();              // the moon that lights the marble, over our right shoulder
const MOON = 1.54;      // the garden is painted in a brighter moon than the one that falls into the pavilion: its ground makes up for that
lights.push([2, ...SUN, 0.012, 2.75, 3.02, 3.5, 0, 0, 0, 0, 0, 0]);
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);

// ---- the floor and the terrace it lies on ----------------------------------------------------------------------
for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = sx * sz > 0; flat('floor', outline([[0, 0], [E, 0], [E, E], [0, E]]), [0, FL, 0], w ? [0, 0, sz] : [sx, 0, 0], w ? [sx, 0, 0] : [0, 0, sz], Object.assign({ uv: (x, z) => (w ? [z / E, 1 - x / E] : [x / E, 1 - z / E]), k: 0.95 }, GROUND)); }
{
  const Q = FLOORP(FL), S = sq(E, true), o = Object.assign({ vert: true, every: 3 }, GROUND);
  sweep('stone', S, true, pf(0.10, LAWN - FL - 0.2).l(0.10, -2.05), Q, Object.assign({}, ST, o)); sweep('art', S, true, pf(0.10, -2.05).band('gold').l(0.16, -2.05).l(0.16, -1.95).band('star').l(0.16, -0.95).band('gold').l(0.22, -0.95).l(0.22, -0.88), Q, o);
  sweep('marble', S, true, pf(0.22, -0.88).c(0.40, -0.55, -0.25, 3).l(0.40, -0.06).c(0.34, 0, 0.3, 2).l(-0.02, 0), Q, Object.assign({}, MB, o));
  for (const q of [-1, 1]) for (let k = 1; k < 5; k++) { const z = q * (E + 0.4 + (k - 0.5) * 1.75), y = FL - 0.844 * k; cbox('marble', 14.4, y - LAWN, 1.75, [0, (y + LAWN) / 2, z], Object.assign({ vert: true, nx: 4 }, MB, GROUND)); }
  for (const q of [-1, 1]) for (const p of [-1, 1]) { const z = q * (E + 1.9); cbox('stone', 2.9, 4.0, 3.0, [p * 8.75, LAWN + 2.0, z], Object.assign({ vert: true }, ST, GROUND)); cbox('marble', 3.2, 0.42, 3.3, [p * 8.75, LAWN + 4.2, z], Object.assign({ vert: true }, MB, GROUND)); }
}
// ---- the garden near by: the pool's rims, red walks, lawns; what lies farther is painted -----------------------------
{
  const F = 172, r = rng(5), cool = [MOON * 0.94, MOON * 0.97, MOON * 1.06];
  const g = (m, x0, z0, x1, z1, y, nu, nv, o) => {
    const grass = m === 'lawn', tint = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = grass ? 0.62 + 0.62 * noise(mix(x0, x1, i / nu) / 21 + 40, mix(z1, z0, j / nv) / 21 + 40) : 1; tint.push(...cool.map((c) => c * k * (m === 'marble' ? 0.86 : 1))); }
    plane(m, [x0, y, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, Object.assign({ vert: true, nu, nv, tint }, m === 'marble' ? MB : ST, grass ? { tile: 13 } : {}, GROUND, o));
  };
  // red flags, laid in squares turned this way and that, each square its own red
  const flags = (x0, z0, x1, z1, y, c) => { const nx = Math.round((x1 - x0) / c), nz = Math.round((z1 - z0) / c), w = (x1 - x0) / nx, d = (z1 - z0) / nz; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = Math.floor(r() * 4), k = 0.84 + 0.30 * r(), e = 0.95 + 0.1 * r(); plane('stone', [x0 + i * w, y, z0 + (j + 1) * d], [1, 0, 0], [0, 0, -1], w, d, Object.assign({ vert: true, tint: [cool[0] * k, cool[1] * k * e, cool[2] * k * e], uv: (s, t) => [[s, t], [t, 1 - s], [1 - s, 1 - t], [1 - t, s]][q] }, GROUND)); } };
  for (const q of [-1, 1]) {
    const X = (a, b) => (q > 0 ? [a, b] : [-b, -a]), row = (m, a, b, z0, z1, y, nu, nv, o) => g(m, X(a, b)[0], z0, X(a, b)[1], z1, y, nu, nv, o);
    row('marble', 17.5, 20.6, -196, -31, RIM, 4, 84); row('marble', 17.5, 20.6, -548, -196, RIM, 1, 24); plane('marble', [q * 17.5, WATER - 1.5, q > 0 ? -31 : -548], [0, 0, q > 0 ? -1 : 1], UP, 517, RIM - WATER + 1.5, Object.assign({ vert: true, nu: 60, flip: true }, MB, GROUND));
    row('stone', 20.6, 25.2, -F, -21, WALK, 2, 76, { rot: true }); flags(X(25.2, 37.4)[0], -F, X(25.2, 37.4)[1], -21, WALK, 12); row('marble', 37.4, 39.1, -F, -21, WALK + 0.35, 1, 24); plane('marble', [q * 37.4, WALK, q > 0 ? -F : -21], [0, 0, q > 0 ? 1 : -1], UP, F - 21, 0.35, Object.assign({ vert: true, nu: 12 }, MB, GROUND));
    row('lawn', 39.1, F, -F, -21, LAWN, 34, 38); row('lawn', 20.9, F, -21, 33.6, LAWN, 38, 14); row('marble', 20.9, F, 33.2, 34.4, WALK + 0.12, 24, 1);
    { const h = 3.4, x0 = q * 42.6, x1 = q * 46.5, o = Object.assign({ vert: true, nu: 24, tile: 5, tint: [0.82, 0.84, 1.0] }, GROUND); plane('lawn', [x0, LAWN, q > 0 ? -46 : -F], [0, 0, q > 0 ? -1 : 1], UP, F - 46, h, Object.assign({}, o, { flip: true })); plane('lawn', [Math.min(x0, x1), LAWN + h, -46], [1, 0, 0], [0, 0, -1], 3.9, F - 46, Object.assign({}, o, { nu: 1, nv: 24 })); plane('lawn', [Math.min(x0, x1), LAWN, -46], [1, 0, 0], UP, 3.9, h, Object.assign({}, o, { nu: 1 })); }
  }
  g('marble', -20.6, -34, 20.6, -31, RIM, 14, 1); plane('marble', [-17.5, WATER - 1.5, -34], [1, 0, 0], UP, 35, RIM - WATER + 1.5, Object.assign({ vert: true, nu: 8, flip: true }, MB, GROUND)); plane('marble', [-20.6, WALK, -31], [1, 0, 0], UP, 41.2, RIM - WALK, Object.assign({ vert: true, nu: 8 }, MB, GROUND)); flags(-20.6, -31, 20.6, -20.8, WALK, 10);
  flags(-F, 34.4, F, F, WALK, 11.5); flags(-20.9, 20.8, 20.9, 34.4, WALK, 10.5);
}

// ---- columns, as the emperor's masons turned them: a pot of lotus petals, a slender shaft with flowers climbing it, a lotus head -------
function column(x, z) {
  const m = xf(x, FL, z), T = (...a) => m.clone().multiply(xf(...a)), y1 = 8.55, r = (y) => mix(0.80, 0.60, step(1.9, y1, y));
  block('marble', 2.7, 0.55, 2.7, T(0, 0.275, 0), { tile: 7, r: 0.05 }); turn('marble', pf(1.16, 0.55).c(1.16, 0.85, 0.5, 4).l(1.0, 0.90), 24, m, { uv: (t, q) => [t, q.d / 7] });
  turn('art', pf(1.0, 0.90).band('lotus').thru([[1.24, 1.28], [1.16, 1.72], [0.84, 2.02]], 3), 24, m); made('gold', pf(0.84, 2.0).c(0.84, 2.18, 0.6, 4).l(0.79, 2.18), 20, m);
  for (let i = 0; i < 8; i++) { const n = i % 2, w = n ? 0.52 : 0.265, a0 = (i >> 1) * TAU / 4 + (n ? 0.265 : -0.265) , a1 = a0 + (n ? TAU / 4 - 0.53 : 0.53);
    sheet(n ? 'marble' : 'art', (s, t) => { const a = -mix(a0, a1, s), y = mix(2.16, y1, t), q = r(y); return new THREE.Vector3(Math.sin(a) * -q, y, Math.cos(a) * q).applyMatrix4(m).toArray(); }, n ? 4 : 2, 11, 1, 6.4, { vert: true, uv: n ? (s, t) => [s * 0.15 + i, t * 0.9] : (s, t) => { const [y0, h] = BANDS.vine; return [(i * 256 + t * 6.4 / 0.42 * 112) / PX, V(y0 + 5 + (h - 10) * s)]; } }); }
  made('gold', pf(0.60, y1 - 0.04).c(0.60, y1 + 0.14, 0.6, 4), 20, m); turn('art', pf(0.62, y1 + 0.12).band('lotus').thru([[0.72, y1 + 0.55], [1.02, y1 + 0.92], [1.22, y1 + 0.98]], 3), 24, m); block('marble', 2.4, 0.56, 2.4, T(0, y1 + 1.27, 0), { tile: 7, r: 0.06 });
}
for (const i of [0, 1, 2, 3]) for (const q of [-1, 1]) { const p = P4(i, q * A, 0, C); column(p[0], p[2]); } for (const x of [-C, C]) for (const z of [-C, C]) column(x, z);

// ---- the arches: cusped, the wall over them let with flowers -------------------------------------------------------------
// a foliated arch from one side to the other: half as wide, height over its springing, n foils `deep`, k steps in each
function foils(w, h, n, deep, k) {
  const B = []; for (let i = 0; i <= 600; i++) { const x = -Math.cos(i / 600 * Math.PI), q = Math.abs(x); B.push([x * w, (0.86 * Math.sqrt(Math.max(0, 1 - Math.pow(q, 2.8))) + 0.14 * (1 - q)) * h]); }
  const S = [0]; for (let i = 1; i <= 600; i++) S.push(S[i - 1] + Math.hypot(B[i][0] - B[i - 1][0], B[i][1] - B[i - 1][1])); const at_ = (s) => { let i = 1; while (i < 600 && S[i] < s) i++; const t = (s - S[i - 1]) / (S[i] - S[i - 1] || 1), a = B[i - 1], b = B[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [mix(a[0], b[0], t), mix(a[1], b[1], t), dy / l, -dx / l]; };
  return Array.from({ length: n * k + 1 }, (_, i) => { const s = i / (n * k), [x, y, nx, ny] = at_(s * S[600]), d = deep * (1 - Math.pow(Math.abs(Math.sin(Math.PI * n * s)), 0.6)); return [x + nx * d, Math.max(0, y + ny * d)]; });
}
const along = (P, f) => { const i = Math.min(P.length - 2, Math.floor(f)), t = f - i; return [mix(P[i][0], P[i + 1][0], t), mix(P[i][1], P[i + 1][1], t)]; };
const GREAT = foils(ARCH.w, ARCH.h, 9, 0.95, 8), SMALL = foils(1.8, 3.6, 5, 0.40, 5);
for (let i = 0; i < 4; i++) {
  const Pn = (u, y, n) => P4(i, u, y, n), [U] = SIDES[i], half = GREAT.slice(36), far = i === 0 ? 1 : 0.75;
  for (const q of [-1, 1]) {      // the wall over half a great arch, then the narrow bay beside it
    const w = half.map(([x, y]) => [x, y]), P = [[0, w[0][1]], ...w.slice(1), [ARCH.half, 0], [ARCH.half, ARCH.top], [0, ARCH.top]].map(([x, y]) => [q * x, y]); if (q < 0) P.reverse();
    flat('art', outline(P), Pn(0, SP, IN), U, UP, { k: 0.42 * far, uv: (x, y) => spot('corner', 1 - Math.abs(x) / ARCH.half, y / ARCH.top) });
    const c = (A + C) / 2, bay = [[ARCH.half, 0], ...SMALL.map(([x, y]) => [c + x, y]), [IN + 0.03, 0], [IN + 0.03, ARCH.top], [ARCH.half, ARCH.top]].map(([x, y]) => [q * x, y]); if (q < 0) bay.reverse(); flat('marble', outline(bay), Pn(0, SP, IN), U, UP, Object.assign({ k: 0.36 * far }, MB));
    plane('art', Pn(q * c - 1.45, SP + 5.0, IN - 0.03), U, UP, 2.9, 4.83, { vert: true, uv: (s, t) => spot(q > 0 ? 'iris' : 'lily', s, t) });
    for (const [a, b, h, l] of [[-1.6, 4.85, 'x', 3.2], [-1.6, 9.83, 'x', 3.2], [-1.6, 4.85, 'y', 5.1], [1.48, 4.85, 'y', 5.1]]) { plane('art', Pn(q * c + a, SP + b, IN - 0.045), U, UP, h === 'x' ? l : 0.12, h === 'x' ? 0.12 : l, { vert: true, uv: () => [0.3, V(BANDS.tassel[0] + 5)] }); }
    { const hole = SMALL.map(([x, y]) => [q * (c + x), y]); if (q < 0) hole.reverse(); flat('jali', outline(hole), Pn(0, SP, C), U, UP, { vert: true, uv: (x, y) => [x / 0.95, y / 1.645] }); }
    for (let f = 0; f < 5; f++) sheet('marble', (s, t) => { const p = along(SMALL, (f + s) * 5); return Pn(q * (c + p[0]), SP + p[1], mix(IN, IN + 1.8, t)); }, 5, 1, 1.4, 1.8, Object.assign({ vert: true, flip: q > 0 }, MB));
  }
  for (let f = 0; f < 9; f++) sheet('marble', (s, t) => { const p = along(GREAT, (f + s) * 8); return Pn(p[0], SP + p[1], mix(IN, IN + 1.8, t)); }, 8, 2, 3.6, 1.8, Object.assign({ vert: true, flip: true }, MB));
  geo('things', K.tube(GREAT.map(([x, y]) => Pn(x, SP + y, IN - 0.02)), 0.085, { segs: 72, radial: 4 }), null, lump('gold'));
  // the cornice inside: a line of gold, a running vine, lotus petals under the ceiling
  sweep('art', [Pn(-IN - 0.02, 0, IN), Pn(IN + 0.02, 0, IN)].map((p) => [p[0], p[2]]), false, pf(0, 0).band('gold').l(0.10, 0).l(0.10, 0.14).l(0.04, 0.14).band('vine').l(0.04, 1.70).band('gold').l(0.12, 1.70).l(0.12, 1.84).band('lotus').c(0.80, 2.56, -0.25, 4).band('gold').l(0.90, 2.56).l(0.90, 2.72).l(0.84, 2.72).l(0.84, 3.05), FLOORP(WT), { vert: true, every: 3 });
}
{ const w = IN - 0.8, n = 8, d = 2 * w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) plane('art', [-w + i * d, CE, -w + j * d], [1, 0, 0], [0, 0, 1], d, d, { vert: true, uv: (s, t) => spot('ceiling', s, t) }); }
flat('art', outline(L.circle(3.4, 40)), [0, CE - 0.06, 0], [1, 0, 0], [0, 0, 1], { vert: true, uv: (x, y) => spot('sun', 0.5 + x / 7.2, 0.5 + y / 7.2) });
cbox('ghost', 2 * E + 5, 0.5, 2 * E + 5, [0, CE + 0.6, 0], { vert: true });

// ---- railings of pierced marble between the columns ------------------------------------------------------------------------
function railing(i, u0, u1, n) {
  const W = u1 - u0, w = W / n, h = 3.3, J = 0.95, T = (u, y) => new THREE.Matrix4().makeTranslation(...P4(i, u, y, C)).multiply(turned(i));
  block('marble', W, 0.5, 0.95, T((u0 + u1) / 2, FL + 0.25), { tile: 7, r: 0.04 }); block('marble', W, 0.42, 0.90, T((u0 + u1) / 2, FL + h - 0.21), { tile: 7, r: 0.12 });
  for (let k = 0; k < n; k++) for (const d of [-0.12, 0.12]) plane('jali', P4(i, u0 + k * w + (d < 0 ? 0 : 0), FL + 0.5, C + d), SIDES[i][0], UP, w, h - 0.92, { vert: true, nu: 2, nv: 2, uv: (s, t) => [(u0 + (k + s) * w) / J, t * (h - 0.92) / (J * 1.732)] });
  for (let k = 0; k <= n; k++) if (n > 1 || (k && k < n)) { const u = u0 + k * w; if (k === 0 || k === n) continue; block('marble', 0.55, h + 0.35, 1.05, T(u, FL + (h + 0.35) / 2), { tile: 7, r: 0.05 }); made('marble', pf(0.20, h + 0.35).l(0.24, h + 0.45).thru([[0.34, h + 0.68], [0.20, h + 0.98], [0.02, h + 1.22]], 3), 10, T(u, FL)); }
}
for (const i of [1, 3]) railing(i, -A + 0.9, A - 0.9, 5); for (const i of [0, 1, 2, 3]) for (const q of [-1, 1]) railing(i, q > 0 ? A + 0.9 : -C + 0.9, q > 0 ? C - 0.9 : -A - 0.9, 1);

// ---- lanterns in the corners ----------------------------------------------------------------------------------------------------
function lantern(x, z, y) {
  const m = xf(x, y, z, 0.3); pipe('bronze', [[0, 2.5, 0], [0, CE - y, 0]], 0.045, m, { segs: 1, radial: 5 });
  made('gold', pf(1.02, 0.82).l(1.06, 0.92).c(0.96, 1.04, 0.4, 3).thru([[0.98, 1.35], [0.62, 1.78], [0.20, 2.10], [0.13, 2.30]], 3).c(0.13, 2.52, 0.6, 3).l(0, 2.62), 18, m); made('gold', pf(0, -1.98).c(0.12, -1.72, 0.5, 3).l(0.12, -1.62).thru([[0.48, -1.36], [0.80, -0.98]], 3).l(0.90, -0.94).l(0.86, -0.84), 18, m);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = a + TAU / 6, p = (s, t) => { const r = mix(0.82, 0.98, t), u = [mix(Math.cos(a), Math.cos(b), s) * r, mix(Math.sin(a), Math.sin(b), s) * r]; return new THREE.Vector3(u[0], mix(-0.86, 0.84, t), -u[1]).applyMatrix4(m).toArray(); }; sheet('lattice', p, 1, 1, 1, 1.7, { vert: true, uv: (s, t) => [s * 1.0, t * 1.0] }); pipe('gold', [[Math.cos(a) * 0.83, -0.88, -Math.sin(a) * 0.83], [Math.cos(a) * 1.0, 0.86, -Math.sin(a) * 1.0]], 0.055, m, { segs: 1, radial: 5 }); }
  turn('glow', pf(0.0, -0.86).l(0.62, -0.84).l(0.76, 0.82).l(0, 0.84), 12, m, { uv: () => of('ivory')(0.5, 0.5) }); burn(x, y, z, 0.58, [46, 31, 17]);
}
for (const x of [-14.6, 14.6]) for (const z of [-14.6, 14.6]) lantern(x, z, 7.8);

// ---- cypresses along the pool, each in its little bed; the pool shows them again ---------------------------------------------------
part('trees');
{
  const r = rng(41), Y = WALK; for (let k = 0; k < 14; k++) for (const q of [-1, 1]) {
    const x = q * 26, z = -52 - 36 * k, h = 20 + 2.4 * (r() - 0.5), m = xf(x, Y, z, r() * 6), near = k < 5; if (k < 7) { for (const [w, d, X, Z] of [[3.9, 0.35, 0, -1.8], [3.9, 0.35, 0, 1.8], [0.35, 3.3, -1.8, 0], [0.35, 3.3, 1.8, 0]]) cbox('stone', w, 0.4, d, [x + X, Y + 0.2, z + Z], Object.assign({ vert: true, tint: [1.2, 1.2, 1.25] }, ST)); plane('lawn', [x - 1.65, Y + 0.24, z + 1.65], [1, 0, 0], [0, 0, -1], 3.3, 3.3, { vert: true, tile: 9 }); } made('bark', pf(0.36, 0).l(0.30, 1.6), 6, m);
    const w = (t) => 2.05 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.10 + 0.90 * t)), 0.62) * (1 - 0.35 * t); made('leaf', pf(0, 0.8).thru([[w(0.1) * 0.74, 0.10 * h], [w(0.3) * 0.80, 0.3 * h], [w(0.55) * 0.80, 0.55 * h], [w(0.8) * 0.74, 0.8 * h], [0, h * 0.97]], near ? 2 : 1), near ? 9 : 6, m, { tint: [0.16, 0.21, 0.20] });
    const rows = near ? 8 : 4, across = near ? 7 : 5; for (let j = 0; j < rows; j++) for (let i = 0; i < across; i++) { const t = (j + 0.25) / rows * 0.86, a = (i + (j % 2) * 0.5 + r() * 0.3) / across * TAU, q2 = w(t + 0.06), H = h / rows * 2.1, W = q2 * 2.3 * Math.sin(Math.PI / across) * 1.7, c = Math.cos(a), s = Math.sin(a), tint = 0.75 + 0.35 * r(); sheet('leaf', (u, v) => { const y = t * h + 0.5 + v * H, o = q2 * (0.86 + 0.22 * Math.sin(v * 2.6)) * (1 - 0.30 * v * t), k2 = (u - 0.5) * W; return new THREE.Vector3(c * o - s * k2, Math.min(y, h * 1.04), s * o + c * k2).applyMatrix4(m).toArray(); }, 1, near ? 2 : 1, 1, 1, { vert: true, flip: true, tint: [tint * 0.62, tint * 0.72, tint * 0.80], uv: (u, v) => bloom('sprig', u, v) }); }
  }
}
// ---- oil lamps on the pool's rims ----------------------------------------------------------------------------------------------------
part('lamps');
for (let k = 0; k < 16; k++) for (const q of [-1, 1]) { const x = q * 19, z = -43 - 18 * k, m = xf(x, RIM, z); made('bronze', pf(0.34, 0).l(0.30, 0.08).l(0.12, 0.22).thru([[0.30, 0.36], [0.50, 0.55], [0.56, 0.70]], 2).l(0.46, 0.66).l(0, 0.52), k < 6 ? 12 : 7, m); flames.push([x, RIM + 0.72, z, 'lamps', 1, 3.4]); if (k < 9) burn(x, RIM + 1.4, z, 0.20, [150, 64, 18], true); }
part('');

// ---- over the table a ring of lights, hung from the sun in the ceiling ------------------------------------------------------------------
part('chand');
const V3 = THREE.Vector3, on = (m) => (x, y, z) => new V3(x, y, z).applyMatrix4(m).toArray();
lights.push([1, -1.5, 14.5, -1.5, 0, 46, 37.5, 27.5, 3, 0, 0, 0, 0, 3, 0]);
{
  const y = 15.6, m = xf(0, y, 0), p = on(m); made('gold', pf(1.72, -0.14).l(2.02, -0.22).c(2.16, 0, 0.45, 4).l(2.02, 0.22).l(1.72, 0.14).l(1.72, -0.14), 40, m); turn('art', pf(1.60, -0.62).band('lotus').c(2.0, -0.20, -0.2, 3), 40, m); burn(0, y, 0, 0.7, [36, 26, 15]);
  sheet('lattice', (s, t) => { const a = -s * TAU, b = (t - 0.5) * Math.PI * 0.94; return p(Math.cos(a) * Math.cos(b) * 1.05, Math.sin(b) * 1.05, Math.sin(a) * Math.cos(b) * 1.05); }, 18, 9, 1, 1, { vert: true, uv: (s, t) => [s * 8, t * 2] }); turn('glow', pf(0, -0.8).c(0.8, 0, 0.42, 4).c(0, 0.8, 0.42, 4), 12, m, { uv: () => of('ivory')(0.5, 0.5) }); made('gold', pf(0, -1.75).c(0.16, -1.52, 0.6, 3).l(0.05, -1.36).l(0.32, -1.02), 12, m); made('gold', pf(0.32, 1.02).l(0.10, 1.3).l(0.10, 3.0).thru([[0.34, 3.2], [0.10, 3.5]], 3).l(0.10, CE - y - 0.3).l(0.6, CE - y - 0.05), 12, m);
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6, c = Math.cos(a), s = Math.sin(a), n = xf(c * 1.9, y + 0.2, s * 1.9); pipe('gold', [[c * 1.9, 0.2, s * 1.9], [c * 0.3, 3.2, s * 0.3]], 0.045, m, { segs: 1, radial: 5 }); made('gold', pf(0.10, 0).l(0.09, 0.12).c(0.30, 0.42, 0.35, 3).l(0.30, 0.46), 10, n); turn('glow', pf(0.27, 0.42).c(0.34, 0.80, 0.25, 3).l(0.27, 1.0), 10, n, { uv: () => of('ivory')(0.5, 0.5) }); flames.push([c * 1.9, y + 1.12, s * 1.9, 'chand']); }
}
part('');
// ---- in three corners tall lamps of brass, five wicks each --------------------------------------------------------------------------------
function oillamp(x, z) {
  const m = xf(x, FL, z); made('bronze', pf(1.05, 0).c(1.0, 0.2, 0.5, 3).l(0.72, 0.30).thru([[0.42, 0.62], [0.20, 0.95]], 3).l(0.30, 1.05).l(0.16, 1.2).l(0.13, 2.4).thru([[0.30, 2.6], [0.13, 2.8]], 3).l(0.11, 4.3).thru([[0.26, 4.5], [0.12, 4.7]], 3).l(0.12, 5.2).c(0.55, 5.5, -0.2, 3).l(1.02, 5.62).l(1.05, 5.76).l(0.9, 5.72).l(0.16, 5.64).l(0.12, 6.0).thru([[0.24, 6.2], [0.20, 6.5], [0, 6.9]], 3), 16, m);
  for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.6; flames.push([x + Math.cos(a) * 0.98, FL + 5.98, z + Math.sin(a) * 0.98, '', 0, 1.35]); } burn(x, FL + 6.6, z, 0.22, [90, 43, 14], true);
}
oillamp(-14.3, -14.2); oillamp(-14.3, 14.3); oillamp(14.3, 14.3);
// ---- a peacock on the marble railing, looking over the water to the tomb, its train hanging down inside --------------------------------------
{
  const m = xf(15.0, FL + 3.32, -17.55, 1.80, 0.92), P = on(m), lerp = (list, t) => { const k = t * (list.length - 1), i = Math.min(list.length - 2, Math.floor(k)), f = step(0, 1, k - i) * 0.35 + (k - i) * 0.65; return list[i].map((q, j) => mix(q, list[i + 1][j], f)); };
  // [forward, up, half as wide, half as high, colour]
  const BODY = [[-2.0, 2.05, 0.10, 0.06, 0.05, 0.20, 0.12], [-1.45, 2.05, 0.48, 0.40, 0.05, 0.24, 0.13], [-0.7, 1.95, 0.76, 0.72, 0.09, 0.30, 0.13], [0.1, 1.92, 0.84, 0.84, 0.05, 0.27, 0.22], [0.72, 2.18, 0.72, 0.74, 0.015, 0.16, 0.36], [1.12, 2.68, 0.50, 0.50, 0.010, 0.11, 0.44], [1.22, 3.25, 0.32, 0.33, 0.010, 0.10, 0.46], [1.14, 3.85, 0.235, 0.25, 0.010, 0.10, 0.46], [1.10, 4.40, 0.19, 0.205, 0.010, 0.10, 0.45], [1.20, 4.86, 0.175, 0.19, 0.010, 0.10, 0.45], [1.42, 5.10, 0.185, 0.19, 0.012, 0.10, 0.42], [1.66, 5.10, 0.13, 0.125, 0.10, 0.16, 0.30], [1.80, 5.05, 0.05, 0.05, 0.2, 0.2, 0.2]];
  const nu = 14, nv = 34, spine = (t) => lerp(BODY, t), at_ = (s, t) => { const b = spine(t), a = spine(Math.min(1, t + 0.01)), z = spine(Math.max(0, t - 0.01)), dx = a[0] - z[0], dy = a[1] - z[1], l = Math.hypot(dx, dy) || 1, q = s * TAU, up = Math.cos(q) * b[3]; return [b[0] - dy / l * up, b[1] + dx / l * up, Math.sin(q) * b[2]]; }, tint = [];
  for (let j = 0; j <= nv; j++) { const b = spine(j / nv); for (let i = 0; i <= nu; i++) { const under = step(0.2, -0.75, Math.cos(i / nu * TAU)) * step(0.45, 0.25, j / nv), k = 0.85 + 0.4 * noise(i * 0.9, j * 0.7); tint.push(...[4, 5, 6].map((c, w) => mix(b[c], [0.05, 0.04, 0.035][w], under) * k * 1.7)); } }
  sheet('things', (s, t) => P(...at_(s, t)), nu, nv, 1, 1, { vert: true, tint, uv: (s, t) => of('marble')(s * 2, t * 5) });
  for (const q of [-1, 1]) {      // the folded wing, barred; the leg; the white about the eye
    const bars = [], a = 9, b = 12; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) { const w = Math.sin((i / a * 2.2 + j / b * 3.4) * 5.2 + noise(i, j) * 2) > 0, tail = j / b < 0.30; bars.push(...(tail ? [0.42, 0.20, 0.07] : w ? [0.62, 0.52, 0.36] : [0.09, 0.06, 0.045])); }
    sheet('things', (s, t) => { const u = mix(0.10, 0.345, t), c = 0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.15)), x = at_(q * mix(0.055, 0.27, s) , u); const o = 1.05 + 0.05 * Math.sin(Math.PI * s) * c, m0 = spine(u); return P(x[0] - 0.55 * (1 - t) * (1 - t), m0[1] + (x[1] - m0[1]) * o, x[2] * (o + 0.02)); }, a, b, 1, 1, { vert: true, flip: q > 0, tint: bars, uv: (s, t) => of('linen')(s, t) });
    pipe('linen', [[0.05, 1.3, q * 0.30], [0.16, 0.75, q * 0.30], [0.02, 0.05, q * 0.28]], 0.055, m, { segs: 4, radial: 5, tint: [0.55, 0.5, 0.42] }); for (const [x, z] of [[0.42, 0.02], [0.32, 0.2], [0.3, -0.16], [-0.2, 0]]) pipe('linen', [[0.02, 0.06, q * 0.28], [x, 0.02, q * 0.28 + z]], 0.04, m, { segs: 1, radial: 4, tint: [0.55, 0.5, 0.42] });
    geo('things', new THREE.SphereGeometry(1, 7, 5), m.clone().multiply(xf(1.50, 5.15, q * 0.135, 0, [0.13, 0.075, 0.06])), lump('marble', [1.2, 1.2, 1.15])); geo('things', new THREE.SphereGeometry(0.036, 6, 4), m.clone().multiply(xf(1.53, 5.14, q * 0.185)), lump('soot'));
  }
  geo('things', new THREE.ConeGeometry(0.075, 0.36, 7), m.clone().multiply(xf(1.93, 5.02, 0, 0, 1, 0, -Math.PI / 2 - 0.25)), lump('linen', [0.42, 0.40, 0.36]));
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.17 + 0.18, q = (i % 2 ? 1 : -1) * 0.03, e = [1.34 - Math.sin(a) * 0.72, 5.24 + Math.cos(a) * 0.72, q]; pipe('things' && 'soot', [[1.38, 5.24, 0], e], 0.014, m, { segs: 1, radial: 3 }); geo('things', new THREE.SphereGeometry(1, 5, 4), m.clone().multiply(xf(...e, 0, [0.075, 0.11, 0.05])), lump('marble', [0.02, 0.16, 0.55])); }
  // the train: three layers of long feathers
  const FALL = through([[-1.1, 2.62, 0], [-1.9, 2.44, 0], [-2.75, 1.85, 0], [-3.35, 0.55, 0], [-3.72, -1.2, 0], [-4.05, -2.75, 0], [-4.9, -3.42, 0], [-6.1, -3.5, 0], [-7.3, -3.52, 0]]);
  for (const [lift, len, wide] of [[0, 1, 1], [0.07, 0.80, 0.86], [0.13, 0.58, 0.72]]) sheet('silk', (s, t) => { const u = t * len, c = FALL.p(u), d = FALL.d(u), w = wide * mix(0.62, 1.55, step(0, 0.62, u)) * (1 - 0.35 * step(0.86, 1, t)), x = (s - 0.5) * 2, h = lift + 0.34 * (1 - x * x) * mix(1.2, 0.75, u); return P(c[0] - d[1] * h * -1 * -1, c[1] + d[0] * h * -1, x * w + 0.10 * Math.sin(u * 5)); }, 8, 22, 1, 1, { vert: true, flip: true, uv: (s, t) => spot('train', mix(0.02 + (1 - len) * 0.2, 0.98, t), s) });
}
// ---- to the left a low seat with silks, a veena and a book -----------------------------------------------------------------------------------
const cloth = (name) => (a, b) => spot(name, fold(a), fold(b));
function roll(name, mx, l, r) {      // a bolster lying along its own y
  const n = Math.max(2, Math.round(l / (r * 1.7))), q = cloth(name); sheet('art', (s, t) => { const e = Math.min(t, 1 - t) * l, k = r * (e < 0.22 ? 0.72 + 0.28 * Math.sqrt(1 - Math.pow(1 - e / 0.22, 2)) : 1), a = -s * TAU; return new V3(Math.cos(a) * k, t * l, Math.sin(a) * k).applyMatrix4(mx).toArray(); }, 16, n * 4, 1, l, { vert: true, uv: (s, t) => q(s * 4, t * n) });
  for (const e of [0, 1]) made('gold', pf(0, -0.16).c(0.13, -0.06, 0.6, 3).l(0.10, 0).l(r * 0.74, 0.03), 14, mx.clone().multiply(e ? xf(0, l, 0, 0, 1, Math.PI) : xf(0, 0, 0)));
}
{
  const X = -14.25, m = xf(X, FL, 0), T = (...a) => m.clone().multiply(xf(...a)), a = 2.0, b = 4.9, Q = (d, y) => [[a + d, -b - d], [-a - d, -b - d], [-a - d, b + d], [a + d, b + d]].map(([x, z]) => [X + x, z]);
  for (const x of [-1, 1]) for (const z of [-1, 0, 1]) made('gold', pf(0.20, 0).c(0.32, 0.12, 0.5, 3).l(0.22, 0.28).thru([[0.36, 0.52], [0.22, 0.76]], 3).l(0.36, 0.9), 12, T(x * (a - 0.4), 0, z * (b - 0.5)));
  sweep('art', Q(0), true, pf(-0.2, 0.84).band('gold').l(0, 0.84).l(0.04, 0.84).l(0.04, 0.93).band('star').l(0.04, 1.46).band('gold').l(0.10, 1.50).l(0.10, 1.60).l(-0.1, 1.62), FLOORP(FL), { vert: true, every: 2 }); stick('linen', 2 * a - 0.12, 0.46, 2 * b - 0.12, T(0, 1.80, 0), { r: 0.17, n: 3 });
  const over = through([[-1.9, 2.05, 0], [0, 2.05, 0], [1.75, 2.05, 0], [2.06, 1.86, 0], [2.12, 1.3, 0], [2.14, 0.72, 0]]); sheet('silk', (s, t) => { const p = over.p(1 - t); return [X + p[0], FL + p[1] + 0.012 * Math.sin(s * 40), (s - 0.5) * 7.0]; }, 18, 12, 1, 1, { vert: true, flip: true, uv: (s, t) => spot('carpet', s, t) });
  roll('brocade', T(-1.05, 2.72, -3.3, 0, 1, Math.PI / 2), 6.6, 0.62); roll('stripes', T(-0.7, 2.56, 3.75, -Math.PI / 2 + 0.25, 1, Math.PI / 2), 2.1, 0.5); roll('stripes', T(-0.9, 2.56, -4.4, -Math.PI / 2 - 0.2, 1, Math.PI / 2), 2.1, 0.5); roll('rose', T(0.35, 2.42, -1.2, 0.5, 1, Math.PI / 2), 1.5, 0.36);
  {      // its back: silk in a cusped frame of gold, set with stones; over it the parasol of a king
    const y0 = 1.7, side = 3.1, foil = foils(side, 2.5, 7, 0.34, 5), H = 4.7, rim = [[-side, y0], ...foil.map(([x, y]) => [x, H + y]), [side, y0]];
    const pt = (u, y, n) => [X - 1.86 + n, FL + y, -u]; flat('silk', outline([[-side, y0], [side, y0], ...foil.map(([x, y]) => [x, H + y]).reverse()]), pt(0, 0, 0), [0, 0, -1], UP, { vert: true, uv: (u, y) => spot('carpet', 0.5 + u / (2 * side) * 0.98, (y - y0) / (H + 2.5 - y0)) });
    geo('things', K.tube(rim.map(([u, y]) => pt(u, y, 0.03)), 0.13, { segs: 80, radial: 6 }), null, lump('gold')); for (let i = 0; i <= 14; i++) { const e = foil[Math.min(foil.length - 1, Math.round(i / 14 * (foil.length - 1)))], w = xf(...pt(e[0] * 0.90, H + e[1] * 0.88 - 0.10, 0.06), 0, [0.5, 1, 1]); geo('things', new THREE.SphereGeometry(i % 2 ? 0.10 : 0.14, 8, 6), w, lump(i % 2 ? 'ivory' : i % 4 ? 'jade' : 'ruby', i % 2 ? [1.1, 1.1, 1.2] : i % 4 ? [2.2, 2.4, 2] : [2.2, 0.4, 0.5])); }
    for (const u of [-1, 1]) { const w = T(-1.86, 1.55, u * side); made('gold', pf(0.17, 0).l(0.17, 2.9).thru([[0.30, 3.1], [0.17, 3.32]], 2).l(0.17, 4.0).l(0.32, 4.1).thru([[0.36, 4.4], [0.16, 4.78], [0, 5.1]], 3), 12, w); } made('gold', pf(0.12, 0).thru([[0.34, 0.3], [0.12, 0.6], [0.2, 0.75], [0, 1.15]], 3), 10, T(-1.84, H + 2.3, 0));
    const u0 = T(-1.95, 0, 0), n = 16, top = 12.6; made('gold', pf(0.10, 1.6).l(0.10, top - 0.2).thru([[0.26, top + 0.1], [0.09, top + 0.35], [0.20, top + 0.6], [0, top + 1.0]], 3), 9, u0);
    const dome = (s, t) => { const a2 = -s * TAU, rib = 1 - 0.045 * Math.abs(Math.sin(a2 * n / 2)) * t, r = 2.9 * Math.sin(t * 1.35) / Math.sin(1.35) * rib, y = top - 0.2 - 1.7 * (1 - Math.cos(t * 1.35)); return new V3(Math.cos(a2) * r, y, Math.sin(a2) * r).applyMatrix4(u0).toArray(); }; sheet('silk', dome, n * 3, 6, 1, 1, { vert: true, tint: [2.4, 2.1, 2.1], uv: (s, t) => { const g = fold(s * n); return spot('drape', 0.05 + 0.10 * g, 1 - 0.55 * t); } });
    sheet('silk', (s, t) => { const p2 = dome(s, 1), k = Math.abs(Math.sin(s * TAU * n / 2)); return [p2[0], p2[1] - t * (0.55 + 0.25 * k), p2[2]]; }, n * 4, 1, 1, 1, { vert: true, tint: [2.4, 2.1, 2.1], uv: (s, t) => spot('drape', fold(s * 6), 0.16 * (1 - t)) }); geo('things', K.tube(Array.from({ length: n * 3 }, (_, i) => dome(i / (n * 3), 1)), 0.055, { segs: n * 4, radial: 5, closed: true }), null, lump('gold'));
  }
  { const v = T(0.55, 3.02, 2.0, 0.12, 1, 0.08, 0), W = (...q) => v.clone().multiply(xf(...q)); pipe('walnut', [[0, 0, -3.1], [0, 0, 3.1]], 0.17, v, { segs: 1, radial: 9, tint: [1.2, 0.9, 0.7] });      // the veena: a long neck over two gourds
    for (const z of [-1.7, 1.75]) { geo('things', new THREE.SphereGeometry(0.80, 18, 12), W(0, -0.62, z), lump('walnut', [2.0, 1.35, 0.8])); made('gold', pf(0.30, -0.06).c(0.30, 0.06, 0.6, 3), 14, W(0, 0.0, z)); made('gold', pf(0.82, -0.05).c(0.82, 0.05, 0.6, 2), 20, W(0, -0.62, z)); }
    for (let i = 0; i < 14; i++) stick('gold', 0.34, 0.10, 0.045, W(0, 0.20, -1.5 + i * 0.27)); for (const z of [-3.1, 3.1]) made('gold', pf(0.19, 0).l(0.22, 0.12).thru([[0.30, 0.34], [0.14, 0.62], [0, 0.72]], 3), 12, W(0, 0, z, 0, 1, z > 0 ? Math.PI / 2 : -Math.PI / 2)); for (const x of [-0.05, 0.05]) pipe('gold', [[x, 0.27, -2.9], [x, 0.27, 2.9]], 0.012, v, { segs: 1, radial: 3 }); for (let i = 0; i < 4; i++) made('ivory', pf(0.05, 0).l(0.05, 0.4).l(0.10, 0.5).l(0, 0.62), 7, W(i % 2 ? 0.15 : -0.15, 0, 2.3 + (i >> 1) * 0.35, 0, 1, 0, i % 2 ? -1.4 : 1.4)); }
  { const v = T(0.7, 2.06, -2.9, Math.PI / 2 - 0.35), W = (...q) => v.clone().multiply(xf(...q)); for (const q of [-1, 1]) { stick('walnut', 1.0, 0.07, 1.35, W(q * 0.10, 0.42, 0, 0, 1, 0, q * 0.72), { tint: [1.3, 1, 0.8] }); stick('red', 0.98, 0.05, 1.35, W(q * 0.47, 0.78, 0, 0, 1, 0, q * 0.42)); stick('linen', 0.92, 0.10, 1.26, W(q * 0.45, 0.85, 0, 0, 1, 0, q * 0.40)); sheet('art', (s, t) => new V3((s - 0.5) * 0.74, 0.056, (0.5 - t) * 1.08).applyMatrix4(W(q * 0.45, 0.85, 0, 0, 1, 0, q * 0.40)).toArray(), 1, 1, 1, 1, { vert: true, uv: (s, t) => spot(q > 0 ? 'rose' : 'brocade', s, t) }); } }
}
// ---- to the right the stars, engraved on a globe of brass ------------------------------------------------------------------------------------------
{
  const m = xf(14.5, FL, 1.2, 0.2), T = (...a) => m.clone().multiply(xf(...a)), p = on(m), R0 = 1.62, w = 2 * R0 * Math.tan(Math.PI / 8), h = 2.5;
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8, c = Math.cos(a), s = Math.sin(a), q = (u, y) => p(c * R0 - s * (u - 0.5) * w * -1, y, s * R0 + c * (u - 0.5) * w * -1); sheet('art', (u, t) => q(u, 0.22 + t * (h - 0.42)), 1, 3, w, h, { vert: true, uv: (u, t) => spot(i % 2 ? 'iris' : 'lily', u, t) }); pipe('gold', [[c * R0 - s * w / 2, 0.2, s * R0 + c * w / 2], [c * R0 - s * w / 2, h - 0.2, s * R0 + c * w / 2]], 0.05, m, { segs: 1, radial: 5 }); }
  for (const [y0, y1, e] of [[0, 0.24, 0.16], [h - 0.24, h, 0.22]]) turn('marble', pf(0, y0).l(R0 * 1.082 + e, y0).l(R0 * 1.082 + e, y1).l(0, y1), 8, T(0, 0, 0, Math.PI / 8), { uv: (t, r) => [t * 2, r.d / 7] }); flat('art', outline(L.circle(1.45, 28)), p(0, h + 0.015, 0), [0, 0, 1], [1, 0, 0], { vert: true, uv: (x, y) => spot('sun', 0.5 + x / 2.9, 0.5 + y / 2.9) });
  const g = T(0, h + 2.25, 0, 0.4, 1, 0, 0.41), G = (...a) => g.clone().multiply(xf(...a)); geo('things', new THREE.SphereGeometry(1.32, 30, 20), g, lump('bronze', [1.0, 0.86, 0.66])); made('gold', pf(1.40, -0.04).l(1.50, -0.04).l(1.50, 0.04).l(1.40, 0.04).l(1.40, -0.04), 40, G(0, 0, 0, 0, 1, Math.PI / 2)); for (const [y, e] of [[0, 0], [0, 0.41]]) made('gold', pf(1.325, y - 0.03).l(1.345, y).l(1.325, y + 0.03), 36, G(0, 0, 0, 0, 1, 0, e)); for (const y of [-0.55, 0.55]) made('gold', pf(1.21, y - 0.02).l(1.232, y).l(1.19, y + 0.02), 32, g);
  made('bronze', pf(1.62, h + 2.17).l(1.92, h + 2.17).l(1.92, h + 2.31).l(1.62, h + 2.31).l(1.62, h + 2.17), 40, m); for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + 0.4; made('bronze', pf(0.16, 0).c(0.20, 0.10, 0.5, 2).l(0.09, 0.2).thru([[0.19, 0.6], [0.08, 1.1], [0.17, 1.6], [0.08, 2.0]], 2).l(0.12, 2.18), 9, T(Math.cos(a) * 1.76, h, Math.sin(a) * 1.76, 0, [1, 1, 1])); }
}
// ---- marble urns of roses beside the steps, lilies on the water, orange trees on the lawns ------------------------------------------------------------
const tuft = (name, m, r, n, seed, o) => { const q = rng(seed); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = 1 - t * (o.low || 1.25), a = i * 2.39996 + q() * 0.5, h = Math.sqrt(Math.max(0, 1 - y * y)), d = new V3(Math.cos(a) * h, y, Math.sin(a) * h), u = new V3(-d.z, 0.3 * (q() - 0.5), d.x).normalize(), v = new V3().crossVectors(d, u).normalize(), w = r * o.w * (0.85 + 0.3 * q()), c = d.clone().multiplyScalar(r * (0.86 + 0.16 * q())), k = (o.tint || 1) * (0.8 + 0.4 * q()); sheet('leaf', (s, t2) => { const x = (s - 0.5) * w, z = (t2 - 0.5) * w, e = c.clone().addScaledVector(u, x).addScaledVector(v, z).addScaledVector(d, -(x * x + z * z) / r * 0.45); return e.applyMatrix4(m).toArray(); }, 1, 1, 1, 1, { vert: true, tint: [k * 0.9, k * 0.95, k], uv: (s, t2) => bloom(name, s, t2) }); } };
for (const x of [-8.75, 8.75]) for (const z of [-22.5, 22.5]) { const m = xf(x, LAWN + 4.41, z); turn('marble', pf(0.95, 0).l(0.95, 0.16).l(0.55, 0.24).thru([[0.36, 0.5], [0.70, 0.86], [1.14, 1.5], [1.02, 1.95]], 3).l(1.18, 2.08).l(1.02, 2.12).l(0.9, 1.9), 20, m, { uv: (t, r) => [t, r.d / 7] }); geo('things', new THREE.SphereGeometry(0.95, 9, 6), m.clone().multiply(xf(0, 2.3, 0)), lump('leaf', [0.25, 0.30, 0.26])); tuft('roses', m.clone().multiply(xf(0, 2.3, 0)), 1.35, 20, 7 + x, { w: 1.15, low: 1.25, tint: 1.5 }); }
{
  const r = rng(77); for (const [x, z, n] of [[-13.4, -64, 9], [13.6, -71, 8], [-13.8, -101, 8], [13.0, -112, 8], [-12.8, -146, 6], [13.6, -156, 6]]) for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 5.2, X = Math.max(-16.4, Math.min(16.4, x + Math.cos(a) * d * 0.55)), Z = z + Math.sin(a) * d * 1.7, w = 1.0 + 0.8 * r(), e = r() * TAU, y = WATER + 0.05 + 0.008 * i, c = Math.cos(e) * w, s = Math.sin(e) * w; sheet('leaf', (u, v) => { const p = u * 2 - 1, q = v * 2 - 1; return [X + p * c - q * s, y, Z - p * s - q * c]; }, 1, 1, 1, 1, { vert: true, side: 'ground', tint: [1.0, 1.1, 1.2], uv: (u, v) => bloom('pad', u, v) });
    if (i % 3 === 0) sheet('leaf', (u, v) => { const p = u * 2 - 1, q = v * 2 - 1, h = Math.min(1, Math.hypot(p, q)); return [X + 0.4 + p * 1.05 * (1 - 0.18 * h), y + 0.12 + 0.85 * h * h, Z + 0.3 - q * 1.05 * (1 - 0.18 * h)]; }, 4, 4, 1, 1, { vert: true, side: 'ground', tint: [1.35, 1.25, 1.35], uv: (u, v) => bloom('lotus', u, v) });
  }
}
part('oranges');
{ let k = 0; for (const q of [-1, 1]) for (const [x, z] of [[64, -62], [64, -98], [64, -134], [98, -44], [98, -86], [98, -128], [68, -6], [112, 6], [140, -38], [150, 12]]) { const m = xf(q * x, LAWN, z, k), h = 5.4 + (k % 3) * 0.5; made('bark', pf(0.55, 0).l(0.36, 0.8).l(0.30, h), 6, m); const top = m.clone().multiply(xf(0, h + 1.2, 0, 0, [1, 0.92, 1])); geo('things', new THREE.SphereGeometry(2.9, 9, 7), top, lump('leaf', [0.13, 0.17, 0.15])); tuft('orange', top, 3.9, 34, 60 + k++, { w: 0.92, low: 1.8, tint: 0.70 }); } }
part('');

// ---- the table: white marble let with precious stones, on a pierced drum with a lamp in it ----------------------------------------------------------
const LOBE = (a) => 10.62 - 0.46 * (1 - Math.pow(Math.abs(Math.cos(a * 8)), 0.75));      // as in ./mughal/pictures.js
part('table');
{
  const g = 4.9, n = 34, edge = Array.from({ length: n + 1 }, (_, i) => { const a = i / n * TAU / 4, q = LOBE(a); return [Math.cos(a) * q, Math.sin(a) * q]; }), P = [[g, 0], ...edge, [0, g], [g, g]];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = sx * sz > 0; flat('table', outline(P), [0, TOP, 0], w ? [0, 0, sz] : [sx, 0, 0], w ? [sx, 0, 0] : [0, 0, sz], { k: 1.5, uv: (x, z) => (w ? [z / TABLE, 1 - x / TABLE] : [x / TABLE, 1 - z / TABLE]) }); }
  const N = 4 * n, ring = (d) => Array.from({ length: N }, (_, i) => { const a = -i / N * TAU, q = LOBE(a) + d; return [Math.cos(a) * q, Math.sin(a) * q]; }), e = { vert: true, smooth: true }, Q = FLOORP(TOP);
  sweep('things', ring(0), true, pf(0.02, -0.12).c(0, 0, 0.45, 3), Q, Object.assign({ uv: (s, r) => of('gold')(s * 0.4, r.d) }, e)); sweep('art', ring(0), true, pf(-0.04, -0.60).band('gold').l(0.0, -0.58).band('guard').l(0.0, -0.18).band('gold').l(0.03, -0.12), Q, e); sweep('art', ring(-0.05), true, pf(-0.95, -1.12).band('lotus').c(0, -0.60, 0.28, 5), Q, e); sweep('marble', ring(-0.05), true, pf(-4.4, -1.24).l(-0.95, -1.12), Q, Object.assign({}, MB, e));
  const m = xf(0, FL, 0), h = TOP - FL; turn('marble', pf(6.2, 0).l(6.2, 0.14).c(6.0, 0.30, 0.4, 3).l(5.5, 0.34).c(5.2, 0.62, 0.35, 4).l(5.0, 0.66).l(0, 0.66), 64, m, { uv: (t, q) => [t * 5, q.d / 7] }); turn('art', pf(5.0, 0.60).band('lotus').c(4.75, 1.02, -0.2, 3), 64, m); made('gold', pf(4.62, 0.98).c(4.62, 1.14, 0.6, 3), 48, m); made('gold', pf(4.62, 2.46).c(4.62, 2.62, 0.6, 3), 48, m); turn('art', pf(4.66, 2.58).band('lotus').c(6.3, h - 1.22, -0.22, 5), 64, m);
  sheet('jali', (s, t) => { const a = -s * TAU, q = 4.6; return [Math.cos(a) * q, FL + mix(1.06, 2.54, t), Math.sin(a) * q]; }, 48, 1, 1, 1, { vert: true, uv: (s, t) => [s * 32, t * 1.48 / (0.903 * 1.732)] }); sheet('jali', (s, t) => { const a = -s * TAU, q = 4.42; return [Math.cos(a) * q, FL + mix(1.06, 2.54, t), Math.sin(a) * q]; }, 48, 1, 1, 1, { vert: true, uv: (s, t) => [s * 32, t * 1.48 / (0.903 * 1.732)] });
  burn(0, FL + 1.75, 0, 0.13, [900, 410, 130]);
}
cbox('ghost', 9.9, 0.44, 9.9, [0, TOP + 0.22, 0], { skip: 'u', vert: true });    // the board, which the game draws itself
part('ontable');
{      // a brass lamp of five wicks, a silver bottle for rose water, pomegranates, a box of enamel and gold
  const T = (x, z, r) => xf(x, TOP, z, r || 0), ball = (f, r, mx, t, n) => geo('things', new THREE.SphereGeometry(r, n || 14, Math.ceil((n || 14) * 0.7)), mx, lump(f, t));
  { const x = -7.95, z = -4.6, m = T(x, z); made('bronze', pf(0.74, 0).c(0.72, 0.12, 0.5, 3).l(0.42, 0.20).thru([[0.17, 0.42], [0.26, 0.56]], 3).c(1.06, 0.86, -0.18, 4).l(1.10, 0.98).l(1.0, 0.97).l(0.2, 0.74).l(0.10, 0.9).thru([[0.20, 1.10], [0.11, 1.30], [0.17, 1.5], [0, 1.72]], 3), 24, m);
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.3; flames.push([x + Math.cos(a) * 0.98, TOP + 1.16, z + Math.sin(a) * 0.98, 'ontable']); } burn(x, TOP + 1.9, z, 0.14, [120, 55, 17], true); const r = rng(3); for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + r() * 0.2, d = 1.32 + r() * 0.16; const h = 0.16 + 0.05 * r(), n2 = xf(x + Math.cos(a) * d, TOP, z + Math.sin(a) * d, r() * 6), hue = r(), tint = []; for (let j = 0; j <= 4; j++) for (let k = 0; k <= 14; k++) { const w = (k + j) % 2 ? 1 : 0.70; tint.push(1.9 * w, mix(0.42, 0.98, hue) * w * (1 + 0.1 * j), 0.05 * w); } sheet('things', (s, t) => { const q = -s * TAU, k = Math.cos(s * TAU * 7 + t * 4 * Math.PI), e = h * (Math.cos(t * 1.45) * (1.04 + 0.12 * k) + 0.04); return new V3(Math.cos(q) * e, h * (0.24 + 0.70 * Math.sin(t * 1.45)) * (1 + 0.05 * k), Math.sin(q) * e).applyMatrix4(n2).toArray(); }, 14, 4, 1, 1, { vert: true, tint, uv: (s, t) => of('linen')(s, t) }); } }
  { const m = T(7.95, -4.6); made('silver', pf(0.62, 0).c(0.60, 0.12, 0.5, 3).l(0.30, 0.22).l(0.24, 0.34).thru([[0.62, 0.72], [0.66, 1.04], [0.30, 1.52], [0.13, 1.95]], 4).l(0.075, 2.9).l(0.12, 2.96).thru([[0.22, 3.12], [0.17, 3.32], [0, 3.42]], 3), 24, m); for (const [r, y] of [[0.665, 0.92], [0.315, 1.5], [0.145, 1.92], [0.11, 2.6]]) made('gold', pf(r, y - 0.03).c(r, y + 0.03, 0.6, 2), 20, m); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; ball(i % 3 ? 'ruby' : 'jade', 0.075, m.clone().multiply(xf(Math.cos(a) * 0.655, 1.08, Math.sin(a) * 0.655)), [2.0, i % 3 ? 0.5 : 2.2, 1.2], 8); } }
  { const m = T(-7.95, 4.7), N = (...a) => m.clone().multiply(xf(...a)); made('gold', pf(0.62, 0).l(0.60, 0.14).c(1.30, 0.42, -0.15, 4).l(1.36, 0.50).l(1.24, 0.48).c(0.5, 0.24, 0.12, 3).l(0, 0.22), 32, m);
    for (const [x, y, z, r, e] of [[-0.48, 0.68, -0.30, 0.50, 0.3], [0.44, 0.66, -0.42, 0.46, -0.4], [-0.06, 1.24, -0.22, 0.44, 0.1]]) { const n = N(x, y, z, e * 9, 1, e, e * 0.8); ball('ruby', r, n.clone().multiply(xf(0, 0, 0, 0, [1.04, 0.95, 1.04])), [1.7, 1.5, 1.4], 16); made('ruby', pf(0.13, r * 0.90).l(0.10, r * 1.08).l(0.19, r * 1.30).l(0.06, r * 1.1), 7, n, { tint: [1, 0.8, 0.6] }); }
    const n = N(0.10, 0.60, 0.56, 0, 1, 0.95), r = rng(12); geo('things', new THREE.SphereGeometry(0.47, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2), n, lump('ruby')); made('linen', pf(0.47, 0).l(0.40, 0.03).l(0, -0.02), 16, n, { tint: [1, 0.88, 0.7] }); for (let i = 0; i < 26; i++) { const a = i * 2.39996, d = 0.37 * Math.sqrt((i + 0.5) / 26); ball('ruby', 0.066, n.clone().multiply(xf(Math.cos(a) * d, 0.04 + 0.02 * r(), Math.sin(a) * d)), [1.9, 0.35, 0.5], 6); } }
  { const m = T(7.95, 4.7, -0.5), N = (...a) => m.clone().multiply(xf(...a)), w = 1.9, d = 1.3, h = 0.86; for (const x of [-1, 1]) for (const z of [-1, 1]) { made('gold', pf(0.10, 0).c(0.14, 0.08, 0.6, 2).l(0.08, 0.2), 8, N(x * w * 0.42, 0, z * d * 0.38)); pipe('gold', [[x * w / 2, 0.2, z * d / 2], [x * w / 2, 0.2 + h, z * d / 2]], 0.05, m, { segs: 1, radial: 6 }); } stick('lapis', w, h, d, N(0, 0.2 + h / 2, 0), { tint: [1.7, 1.8, 1.9] });
    for (const y of [0.22, 0.2 + h]) for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) pipe('gold', [[a[0] * w / 2, y, a[1] * d / 2], [b[0] * w / 2, y, b[1] * d / 2]], 0.05, m, { segs: 1, radial: 6 });
    const lid = (s, t) => { const a = s * TAU, c = Math.cos(a), e = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(e)), q = Math.cos(t * Math.PI / 2); return new V3(c * k * w / 2 * mix(q, Math.min(1, q * 1.15), 0.5), 0.24 + h + 0.62 * Math.sin(t * Math.PI / 2), -e * k * d / 2 * mix(q, Math.min(1, q * 1.15), 0.5)).applyMatrix4(m).toArray(); }; sheet('things', lid, 32, 6, 1, 1, { vert: true, tint: [1.7, 1.8, 1.9], uv: (s, t) => { const a = s * TAU; return of('lapis')(0.5 + 0.45 * Math.cos(a) * (1 - 0.6 * t), 0.5 + 0.45 * Math.sin(a) * (1 - 0.6 * t)); } });
    for (const s of [0.125, 0.375, 0.625, 0.875]) geo('things', K.tube(Array.from({ length: 7 }, (_, i) => lid(s, i / 6)), 0.035, { segs: 8, radial: 5 }), null, lump('gold')); made('gold', pf(0.26, 0.84 + h).thru([[0.12, 0.92 + h], [0.10, 1.0 + h]], 2).l(0.18, 1.06 + h), 12, m); ball('ruby', 0.17, N(0, 1.16 + h, 0), [2.2, 0.35, 0.5], 12); for (const q of [-1, 1]) for (const x of [-0.5, 0, 0.5]) ball(x ? 'jade' : 'ruby', x ? 0.09 : 0.13, N(x, 0.2 + h / 2, q * d / 2, 0, [1, 1, 0.5]), x ? [2, 2.4, 1.6] : [2.2, 0.4, 0.5], 9);
    const beads = through([[-1.3, 0, 0.3], [-1.5, 0, 0.95], [-0.7, 0, 1.25], [0.15, 0, 0.98], [0.9, 0, 1.2], [1.35, 0, 0.8]]); for (let i = 0; i < 30; i++) { const p = beads.p(i / 29); ball('ivory', 0.078, N(p[0], 0.078, p[2]), [1.15, 1.2, 1.35], 8); } }
}
part('');

// ---- for the game -------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('ms/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`ms/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 84 }); two('art', 'n', { tile: 1, q: 74, wide: 1024 }); two('art', 'r', { tile: 1, q: 74, wide: 768 });
colour('marble', { tile: 1, sharp: 8, q: 80, wide: 512 }); two('marble', 'n', { tile: 1, q: 66, wide: 512 }); two('marble', 'r', { tile: 1, q: 74, wide: 256 });
colour('floor', { sharp: 8, q: 84, wide: 1280 }); two('floor', 'n', { q: 70, wide: 512 }); two('floor', 'r', { q: 76, wide: 768 });
colour('table', { sharp: 8, q: 88, wide: 1792 }); two('table', 'r', { q: 78, wide: 768 });
colour('stone', { tile: 1, sharp: 8, q: 78, wide: 512 }); two('stone', 'n', { tile: 1, q: 68, wide: 512 }); two('stone', 'r', { tile: 1, q: 72, wide: 256 });
colour('lawn', { tile: 1, sharp: 8, q: 74, wide: 256 }); two('lawn', 'n', { tile: 1, q: 66, wide: 256 }); two('lawn', 'r', { tile: 1, q: 70, wide: 256 });
colour('jali', { tile: 1, q: 80, wide: 256 }); two('jali', 'r', { tile: 1, q: 84, wide: 512 }); colour('plants', { q: 82 }); two('plants', 'r', { q: 84 });
colour('things', { q: 82 }); two('things', 'n', { q: 72, wide: 512 }); two('things', 'r', { q: 78 }); two('ripple', 'n', { tile: 1, q: 78 });
const GAIN = 1.0;
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 86 }], ['front-c', 'colour', { sharp: 4, q: 84 }], ['side-c', 'colour', { sharp: 4, q: 80 }], ['cover-r', 'two', { q: 84 }]]) pics[n] = Object.assign({ file: at('mview/' + n + '.png'), kind }, o);
const G0 = LAWN - 0.05, land = [[40, G0], [150, G0], [300, G0], [440, G0], [560, G0], [580, G0 + 2], [580, 190]];      // the garden, flat to the pool's end; there it stands up
const layer = (n, a, k, o) => Object.assign({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp }, o);
module.exports = {
  lights, pivots, split: 400, whole: ['table', 'floor', 'glow', 'stone', 'lawn'],
  pack: {
    flames, fires, simplify: { parts: { ontable: 0.003 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, mirrored: ['trees', 'lamps'], env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-C, FL, -C], [C, CE, C]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, hangsHigh: true, bounds: { r: 16, y0: -4, y1: 13.5, tableR: 11.0, tableY: TOP, solid: [] },
      outdoor: true, vista: true, fog: '#1a2a4c', fogDensity: 0, hemi: ['#9db4e4', '#6e5238'], lights: { hemi: 0.75, chand: 0, color: '#ffc78a', fire: 1 }, glow: 1.0,
      key: { from: [-15, 20, -13], color: '#ffdcb0', power: 3.6 },
    },
    far: { eye: [0, 5.5, 0], sun: [Math.sin(0.227) * 0.988, 0.153, -Math.cos(0.227) * 0.988], low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [0, 0, 0], moon: { az: 13, el: 8.6, size: 1.15, light: [2.6, 2.7, 2.7] }, stars: 900,
      pool: POOL, water: WATER, mirrors: 0, away: 1500, calm: 0.35, grain: 2.2, reach: 34, deep: [0.010, 0.022, 0.040], glitter: [0.5, 0.55, 0.62], sheets: [layer('front', 'cover-r', 0, { on: land }), layer('side', 'cover-r', 1, { on: land }), layer('side', 'cover-r', 1, { f: [-62, -180, ...FAR.side.f.slice(2)], on: land })] },
    birds: [], moves,
  },
};
