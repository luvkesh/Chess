'use strict';
// Machu Picchu, about 1450: a terrace of the city in the clouds, soon after sunrise. The sun stands in the east-south-east over the
// gorge; north (-z) one looks down on the city and up to Huayna Picchu, both painted like all that is far (./inca/far.py, their clouds
// by ../mist.py). In the west stands the Temple of the Three Windows, its last course not laid yet, snow peaks in its windows; in the
// south rise terraces with maize and quinoa, water runs from one of them into a basin; in the east lies the gorge under its clouds.
// 5.6 units are a metre. ../layout.js reads this; WORK lies in the folder that holds inc-s/ (surfaces.py), inc-view/ (../view.py),
// inc-parts/ (parts.py).
const path = require('path');
const L = require('../shapes.js');
const { mix, step, noise, through, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, TABLE, LEAF } = require('./inca/pictures.js');
const FAR = require('./inca/far.json');
const { THREE, TAU, add3, cross, nrm, rng, part, mat, geo, xf, mesh, sheet, plane, flat, outline, pf, sweep, turn, block, use, FLOORP, rect } = L;
const at = (f) => path.join(L.work, '..', f), V3 = THREE.Vector3, M4 = THREE.Matrix4;
const FL = -4.6, TOP = -0.46, EYE = 5.5, tan = (d) => Math.tan(d * Math.PI / 180);
const UP = [0, 1, 0], ON = (o, more) => Object.assign({}, o, more), neg = (v) => v.map((x) => -x);
const SUN = nrm([0.869, 0.407, 0.282]);
const lights = [[2, ...SUN, 0.011, 9.0, 6.6, 4.2, 0, 0, 0, 0, 0, 0]], flames = [], steam = [], halos = [], pivots = {}, moves = [];
const NAMES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'], sideOf = (x, z) => NAMES[((Math.round(Math.atan2(x, -z) / TAU * 8) % 8) + 8) % 8];
L.sides((x, y, z) => (Math.hypot(x, z) < 12 ? '' : sideOf(x, z)));
const GROUND = { side: 'ground' };

// ---- what things are made of ---------------------------------------------------------------------------------------
const worked = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o), carved = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r' }, o), CUT = (n, o) => ON({ c: n + '-c', r: n + '-r', rk: 'cut' }, o);
const DRAWN = {
  ashlar: [[0.270, 0.236, 0.190], worked('ashlar', { gloss: 0.4, tint: [0.70, 0.665, 0.62] })],
  wall: [[0.300, 0.275, 0.225], worked('wall', { gloss: 0.4 })],
  pave: [[0.350, 0.330, 0.265], worked('pave', { gloss: 0.5 })],
  lawn: [[0.118, 0.172, 0.042], worked('lawn', { gloss: 0.25 })],
  thatch: [[0.400, 0.285, 0.125], worked('thatch', { gloss: 0.3 })],
  art: [[0.480, 0.297, 0.170], carved('art', { gloss: 1.0 })],
  table: [[0.240, 0.062, 0.042], { c: 'table-c', n: 'table-n', r: 'table-r', gloss: 0.35, open: 0.3, top: 1, tint: [0.70, 0.68, 0.70] }],
  things: [[0.517, 0.376, 0.248], carved('things', { gloss: 0.9, open: 0.3 })],
  leaf: [[0.253, 0.244, 0.069], CUT('leaf', { rough: 0.74, gloss: 0.5, thin: 0.40 }), { sheet: true, cut: at('inc-s/leaf.cut') }],
  green: [[0.253, 0.244, 0.069], CUT('leaf', { rough: 0.70, gloss: 0.6, thin: 0.55, sway: 0.16 }), { sheet: true, cut: at('inc-s/leaf.cut') }],
  cloth: [[0.350, 0.207, 0.137], { c: 'cloth-c', rough: 0.88, gloss: 0.35, thin: 0.35, sway: 0.18, tint: [0.86, 0.84, 0.84] }, { sheet: true }],
  water: [[0.10, 0.14, 0.15], { rough: 0.06, gloss: 1.4, tint: [0.035, 0.060, 0.062] }],
  fall: [[0, 0, 0], { kind: 'veil', r: 'fall-r', glow: [1, 1, 1], thick: 0.4, roll: 0.62 }, { clear: true, sheet: true }],
  mist: [[0, 0, 0], { kind: 'veil', r: 'mist-r', lit: true, glow: [1, 1, 1], thick: 1, roll: 0.0020 }, { clear: true, sheet: true }],
  haze: [[0, 0, 0], { kind: 'veil', r: 'mist-r', lit: true, glow: [1, 1, 1], thick: 1, roll: 0.0013 }, { clear: true, sheet: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, on, lump, made, stick, pipe, lath } = stuffs(['granite', 'thatch', 'wool', 'brown', 'gold', 'silver', 'bronze', 'clay', 'cream', 'wood', 'cane', 'rope', 'black', 'maize', 'red', 'husk'], 'things', { centred: true });
const PIX = 2048, V = (y) => 1 - y / PIX, T = {};
for (const [n, [y, h, m]] of Object.entries(BANDS)) { const e = h <= 40 ? 8 : 1.5; T[n] = { v0: V(y + h - e), v1: V(y + e), h: h - 2 * e, m, n: PIX / m }; }
L.trims({ w: 12, bands: T });
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PIX, V(y + 3 + (h - 6) * (1 - b))]; };
const strip = (band, o, u, v, w, h, opt) => { const B = T[band], k = Math.max(1, Math.round(w * B.h / (B.m * h))) / B.n, a = (opt && opt.u0) || 0; plane((opt && opt.m) || 'art', o, u, v, w, h, ON({ vert: true, nu: Math.max(1, Math.ceil(w / 3.2)), uv: (s, t) => [a + s * k, B.v0 + (B.v1 - B.v0) * t] }, opt)); };
const M = (m, x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r)), ball = (f, r, m, tint, n, S) => geo('things', new THREE.SphereGeometry(r, ...(n || [10, 7])), m, ON(lump(f, tint), S)), hoop = (f, r, w, m, tint, n, S) => geo('things', new THREE.TorusGeometry(r, w, ...(n || [5, 16])), m, ON(lump(f, tint), S));
const disc = (f, r, m, tint, S, n) => geo('things', new THREE.CircleGeometry(r, n || 9), m, ON(lump(f, tint), S));
const burn = (x, y, z, r, c) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, 1]);
const GR = 14, WR = 17, PR = 16, LR = 14, TR = 8;       // units one picture covers: ashlar, a terrace's wall, flags, turf, thatch
let seed = 1; const R = rng(4242), pick = (a) => a[Math.floor(R() * a.length)], jit = (k) => (R() - 0.5) * 2 * k;
// one hewn stone, w long, h high, d deep, its middle at mx
const stone = (w, h, d, mx, o) => { const v = 0.62 + 0.26 * R(), c = [1.02 * v, 0.96 * v, (0.86 + 0.10 * R()) * v]; block('things', w, h, d, mx, ON({ r: Math.min(w, h, d) * 0.17, uv: on('granite', Math.max(w, h, d), 0.42), tint: c }, o)); };

// ---- cards of leaves ------------------------------------------------------------------------------------------------------------
const SEEN = {}; for (const [n, [X, Y, W, H]] of Object.entries(LEAF)) SEEN[n] = (u, v) => [(X + 3 + (W - 6) * u) / 2048, 1 - (Y + 3 + (H - 6) * (1 - v)) / 1024];
// a card: its middle c, r and u half its sides, n(corner) the way the light finds it
function card(name, c, r, u, n, o) {
  const f = SEEN[name], P = [], N = [], U = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = add3(add3(c, r, a), u, b); P.push(...p); N.push(...(typeof n === 'function' ? n(p) : n)); U.push(...f((a + 1) / 2, (b + 1) / 2)); }
  mesh((o && o.m) || 'leaf', P, N, U, [0, 1, 2, 0, 2, 3], null, o);
}
// a plant of n crossed cards that stands at (x, y, z), w wide and h high, turned by k
const tuft = (name, x, y, z, w, h, k, o, n) => { n = n || 2; for (let i = 0; i < n; i++) { const a = k + i * Math.PI / n, c = [Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2]; card(name, [x, y + h / 2 - 0.05, z], c, [0, h / 2, 0], (p) => nrm([(p[0] - x) / w, 0.9, (p[2] - z) / w]), o); } };
const lying = (name, x, y, z, w, d, a, o) => { const c = Math.cos(a), s = Math.sin(a); card(name, [x, y, z], [c * w / 2, 0, s * w / 2], [s * d / 2, 0, -c * d / 2], UP, ON({ side: 'ground' }, o)); };
// one that grows out of a wall: n the wall's face, w wide, h high; it leans out by `out`
const fromWall = (name, p, n, w, h, out, o) => { const u = nrm(cross(UP, n)), d = nrm(add3([0, 1, 0], n, out)); card(name, add3(add3(p, d, h / 2), n, 0.05), u.map((x) => x * w / 2), d.map((x) => x * h / 2), nrm(add3(n, UP, 0.8)), o); };
const along = (A, t) => { const n = A.length - 1, i = Math.min(n - 1, Math.floor(t * n + 1e-6)); return mix(A[i], A[i + 1], t * n - i); };
const shade = () => { const v = 0.84 + 0.34 * R(); return [v * (0.94 + 0.14 * R()), v, v * (0.86 + 0.2 * R())]; };

// ---- the lie of the land ---------------------------------------------------------------------------------------------------------
const X0 = -30, X1 = 31, Z0 = -26, Z1 = 26, S1 = 2.9, S2 = 9.4, ZS2 = 44;                      // the terrace; the height of the two behind it in the south, where the second begins
const turf = (x, z) => FL + 0.42 * (noise(x * 0.11 + 5, z * 0.11 + 2) - 0.46) * step(12, 17, Math.hypot(x, z * 1.05)) * step(0, 3, X1 - x) * step(0, 3, x - X0) * step(0, 2.5, Z1 - z);
const PLAT = Array.from({ length: 44 }, (_, i) => { const a = i / 44 * TAU, c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c) / 15.0, 3.2) + Math.pow(Math.abs(s) / 13.6, 3.2), -1 / 3.2) * (1 + (i % 2 ? 0.028 : -0.016) + jit(0.018)); return [c * k, s * k]; });

// ---- the ground --------------------------------------------------------------------------------------------------------------------
sheet('lawn', (s, t) => { const x = mix(X0 - 1.4, X1 + 1, s), z = mix(Z1 + 0.6, Z0 - 0.8, t); return [x, turf(x, z), z]; }, 26, 22, 62, 53, ON(GROUND, { k: 0.55, uv: (s, t) => [mix(X0 - 1.4, X1 + 1, s) / LR, -mix(Z1 + 0.6, Z0 - 0.8, t) / LR] }));
const flags = (pts, y, k) => { flat('pave', outline(pts.map(([x, z]) => [x, -z])), [0, y, 0], [1, 0, 0], [0, 0, -1], ON(GROUND, { k: k || 0.8, uv: (x, v) => [x / PR, v / PR] })); const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], u = nrm([b[0] - a[0], 0, b[1] - a[1]]), w = Math.hypot(b[0] - a[0], b[1] - a[1]), c = cross(u, UP), out = c[0] * a[0] + c[2] * a[1] > 0; plane('pave', [a[0], y - 0.34, a[1]], u, UP, w, 0.34, ON(GROUND, { vert: true, flip: !out, tint: [0.8, 0.78, 0.72], uv: (s, t) => [(i * 2.1 + s * w) / PR, t * 0.34 / PR] })); } };
flags(PLAT, FL + 0.16, 0.95);
flags([[-13.6, -1.2], [-15.8, -1.5], [-18.2, -1.0], [-20.6, -1.4], [-22.9, -1.1], [-23.0, 1.4], [-22.8, 4.0], [-23.1, 6.6], [-20.8, 6.8], [-18.4, 6.4], [-16.0, 6.7], [-13.5, 6.1]], FL + 0.13, 0.7);
flags([[-3.9, 13.0], [-4.4, 15.6], [-4.0, 18.2], [-4.5, 20.8], [-4.1, 23.2], [-4.3, 26.2], [2.9, 26.2], [2.6, 23.4], [3.0, 20.9], [2.5, 18.2], [2.8, 15.6], [2.4, 13.0]], FL + 0.12, 0.7);

// ---- north: the edge of the terrace, five more below it --------------------------------------------------------------------------------
// a row of coping stones from p along u for w units; h high, d deep; each a little different
function coping(p, u, w, h, d, o) { const n = cross(u, UP), a = Math.atan2(-u[2], u[0]); let x = 0; while (x < w - 0.3) { let l = 1.9 + 1.7 * R(); if (w - x - l < 1.6) l = w - x; const q = add3(add3(p, u, x + l / 2), n, -d / 2 + jit(0.10)), k = h * (0.88 + 0.26 * R()); stone(l - 0.07, k, d * (0.9 + 0.2 * R()), xf(q[0], q[1] + k / 2, q[2], a + jit(0.02), 1, jit(0.015), jit(0.012)), o); x += l; } }
coping([X0 - 1.2, FL - 0.30, Z0 - 0.0], [1, 0, 0], X1 - X0 + 2.4, 0.78, 1.5, { side: 'n' });
const STEP = 1.7, DEEP = 13, wide = (k) => 40 + 6 * k, tread = (k) => [FL - STEP * k, Z0 - 1.3 - DEEP * (k - 1)];
for (let k = 1; k <= 5; k++) {
  const [y, z] = tread(k), W = wide(k), S = { side: 'n' }; plane('lawn', [-W, y, z], [1, 0, 0], [0, 0, -1], W * 2, DEEP + 0.1, ON(S, { k: 0.16, uv: (s, t) => [(s * 2 * W + k * 5) / LR, t * DEEP / LR] }));
  for (const q of [-1, 1]) plane('wall', [q * W, y - 13, q > 0 ? z : z - DEEP], [0, 0, -q], UP, DEEP, 13, ON(S, { k: 0.1, uv: (s, t) => [s * DEEP / WR, t * 13 / WR] }));
  coping([-W, y - 0.42, z - DEEP + 1.2], [1, 0, 0], W * 2, 0.62, 1.2, S);
}

// ---- walls -------------------------------------------------------------------------------------------------------------------------------
// a wall that faces u x UP and leans back by `lean` on its height: o its lower corner; its outline and holes given in units along and up
function front(m, o, u, lean, pts, holes, opt) {
  const n = cross(u, UP), v = [-n[0] * lean, 1, -n[2] * lean], G = m === 'ashlar' ? GR : WR, S = outline(pts); for (const h of holes || []) S.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const [a, b] = (opt && opt.at) || [0, 0]; flat(m, S, o, u, v, ON({ k: 0.5, uv: (x, y) => [(x + a) / G, (y + b) / G] }, opt)); return (x, y, z) => add3(add3(add3(o, u, x), v, y), n, -(z || 0));
}
const trap = (c, y0, y1, w0, w1) => [[c - w0 / 2, y0], [c + w0 / 2, y0], [c + w1 / 2, y1], [c - w1 / 2, y1]];
// the sides of an opening, D deep; with a back it is a niche
function reveal(P, h, D, m, opt, back) {
  const G = m === 'ashlar' ? GR : WR; h.forEach((a, i) => { const b = h[(i + 1) % h.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); sheet(m, (s, t) => P(mix(a[0], b[0], s), mix(a[1], b[1], s), t * D), 2, 1, l, D, ON({ k: 0.6, uv: i % 2 ? (s, t) => [t * D / G, (a[1] + s * l) / G] : (s, t) => [(a[0] + s * l) / G, t * D / G] }, opt)); });
  if (back) { const S = outline(h), o = P(0, 0, D), u = add3(P(1, 0, D), o, -1), v = add3(P(0, 1, D), o, -1); flat(m, S, o, u, v, ON({ k: 0.6, uv: (x, y) => [x / G + 0.37, y / G + 0.21] }, opt)); }
}

// ---- west: the Temple of the Three Windows ------------------------------------------------------------------------------------------------
const TZ0 = 25.5, TW = 45, TH = 20.4, TD = 3.6;
{
  const S = { side: 'w' }, WIN = [10.2, 22.5, 34.8].map((c) => trap(c, 5.4, 16.4, 7.4, 6.0)), NI = [3.1, 41.9].map((c) => trap(c, 6.4, 12.6, 3.6, 2.9));
  const P = front('ashlar', [X0, FL, TZ0], [0, 0, -1], 0.045, [[0, 0], [TW, 0], [TW, TH], [0, TH]], [...WIN, ...NI], ON(S, { k: 0.62 }));
  for (const w of WIN) reveal(P, w, TD, 'ashlar', S); for (const w of NI) reveal(P, w, 1.7, 'ashlar', S, true);
  const lay = (a, y, w, h, d, z, o) => { const p = P(a, y, z || 0); stone(w, h, d, xf(p[0], p[1], p[2], Math.PI / 2 + jit(0.006), 1, -0.045), ON(S, o)); };
  for (const w of WIN) { const c = (w[0][0] + w[1][0]) / 2; lay(c, 17.9, 9.4 + jit(0.5), 2.9, 1.6, 0.66, { r: 0.22 }); lay(c + jit(0.3), 4.55, 10.2 + jit(0.4), 1.6, 1.6, 0.64, { r: 0.2 }); for (const q of [-1, 1]) { lay(c + q * 4.65, 7.4, 1.9, 3.9, 1.5, 0.64, { r: 0.2 }); lay(c + q * 4.25, 13.9, 1.7, 4.6, 1.5, 0.64, { r: 0.2 }); } }
  for (const w of NI) { const c = (w[0][0] + w[1][0]) / 2; lay(c, 13.6, 4.8, 1.9, 1.4, 0.58, { r: 0.18 }); lay(c, 5.75, 5.0, 1.2, 1.4, 0.58, { r: 0.16 }); }
  { // the last course, not finished yet
    let a = 0; const top = [2.1, 1.9, 2.3, 1.8, 2.2, 2.0, 2.4, 1.9, 2.2, 1.7, 0, 1.9, 0, 0]; for (let i = 0; a < TW - 0.5; i++) { const l = Math.min(TW - a, 2.7 + 1.5 * R()), h = top[i % top.length]; if (h) lay(a + l / 2, TH + h / 2 - 0.05, l - 0.06, h, TD - 0.1, TD / 2, { r: 0.24 }); a += l; }
    lay(33.4, TH + 0.42, 0.62, 0.62, 0.62, 1.3, { r: 0.28, tint: [0.5, 0.48, 0.46] }); lay(36.6, TH + 0.36, 0.5, 0.5, 0.6, 1.0, { r: 0.24, tint: [0.42, 0.40, 0.38] });   // hammer stones left there
  }
  for (const a of [6.4, 8.1, 19.4, 25.6, 31.2, 38.3]) { const p = P(a + jit(0.8), 1.0 + 1.6 * R(), -0.14); stone(0.55, 0.42, 0.5, xf(p[0], p[1], p[2], Math.PI / 2), ON(S, { r: 0.16 })); }      // bosses the ropes held
  // its two side walls, stepped where the masons stopped
  const side = [[0, 0], [6.6, 0], [6.6, 20.4], [4.6, 20.4], [4.6, 15.4], [2.3, 15.4], [2.3, 9.8], [0, 9.8]], flip = side.map(([x, y]) => [6.6 - x, y]).reverse();
  front('ashlar', [-23.9, FL, TZ0], [-1, 0, 0], 0.0, side, [], ON({ side: 'sw' }, { at: [3, 5] })); front('ashlar', [X0 - 0.5, FL, TZ0 - TW], [1, 0, 0], 0.0, flip, [], ON({ side: 'nw' }, { at: [8, 2] }));
  for (const [z, s] of [[TZ0 + 3, 'sw'], [TZ0 - TW, 'nw']]) for (const [x, y0, y1] of [[-23.9, 0, 9.8], [-26.2, 9.8, 15.4], [-28.5, 15.4, 20.4]]) { front('ashlar', [x, FL + y0, z], [0, 0, -1], 0.0, [[0, 0], [3, 0], [3, y1 - y0], [0, y1 - y0]], [], { side: s, at: [y1 * 2, y0] }); const l = x < -28 ? 2.0 : 2.4; stone(l + 0.1, 0.9, 3.15, xf(x - l / 2 + 0.06, FL + y1 + 0.40, z - 1.5), { side: s, r: 0.2 }); }
  // the floor before it, a step of long stones
  flags([[-22.4, TZ0 + 0.3], [-22.2, 14], [-22.5, 2], [-22.2, -10], [-22.4, TZ0 - TW - 0.2], [X0 - 0.4, TZ0 - TW - 0.2], [X0 - 0.4, TZ0 + 0.3]], FL + 0.40, 0.7); coping([-21.7, FL - 0.24, TZ0], [0, 0, -1], TW, 0.62, 1.3, S);
  { // the stone of three steps, a half of the stepped cross; its shadow makes the other half
    const x = -25.4, z = 3.0; for (const [w, y0, h, d] of [[6.8, 0.36, 1.5, 2.1], [4.3, 1.84, 1.45, 2.04], [1.9, 3.27, 1.45, 1.98]]) stone(w, h, d, xf(x, FL + y0 + h / 2, z, Math.PI / 2), ON(S, { r: 0.10, tint: [0.78, 0.74, 0.67] }));
  }
}
// ---- south: two walls of the terraces, steps that fly out of the first ------------------------------------------------------------------------
{
  const S = { side: 's' }; front('wall', [X1 + 1.2, FL - 0.4, Z1], [-1, 0, 0], 0.05, [[0, 0], [66, 0], [66, S1 - FL + 0.4], [0, S1 - FL + 0.4]], [], ON(S, { k: 0.45 })); coping([X1 + 1.2, S1 - 0.12, Z1 + 0.14], [-1, 0, 0], 52, 0.62, 1.6, S);
  plane('lawn', [-36, S1, ZS2 + 0.6], [1, 0, 0], [0, 0, -1], 72, ZS2 - Z1 - 0.4, ON(S, { k: 0.3, nu: 1, uv: (s, t) => [s * 72 / LR, t * 18 / LR] }));
  front('wall', [40, S1 - 0.3, ZS2], [-1, 0, 0], 0.05, [[0, 0], [90, 0], [90, S2 - S1 + 0.3], [0, S2 - S1 + 0.3]], [], ON(S, { k: 0.3, at: [7, 3] })); coping([40, S2 - 0.12, ZS2 + 0.12], [-1, 0, 0], 90, 0.6, 1.5, S);
  plane('lawn', [-50, S2, 60.5], [1, 0, 0], [0, 0, -1], 90, 16.4, ON(S, { k: 0.2, uv: (s, t) => [s * 90 / LR + 0.4, t * 16.4 / LR] }));
  front('wall', [40, S2 - 0.3, 60], [-1, 0, 0], 0.05, [[0, 0], [90, 0], [90, 5.6], [0, 5.6]], [], ON(S, { k: 0.2, at: [2, 9] })); coping([40, S2 + 5.1, 60.1], [-1, 0, 0], 90, 0.6, 1.4, S); plane('lawn', [-50, S2 + 5.1, 78], [1, 0, 0], [0, 0, -1], 90, 18, ON(S, { k: 0.14, uv: (s, t) => [s * 90 / LR + 0.7, t * 18 / LR] }));
  for (let i = 0; i < 7; i++) { const x = 4.6 - i * 1.55, y = FL + 0.95 + i * 0.98; stone(2.0, 0.44, 2.3, xf(x, y, Z1 - 0.62 + 0.05 * (y - FL), jit(0.03), 1, 0, jit(0.02)), ON(S, { r: 0.09 })); }
  plane('wall', [X1 + 1.2, FL - 4, Z1], [0, 0, 1], UP, 18, S1 - FL + 4, ON({ side: 'e' }, { k: 0.15, flip: true, uv: (s, t) => [s * 18 / WR, t * 11 / WR] })); plane('wall', [40, S1 - 6, ZS2], [0, 0, 1], UP, 16, S2 - S1 + 6, ON({ side: 'e' }, { k: 0.15, flip: true, uv: (s, t) => [s * 16 / WR, t * 12 / WR] }));
}
// ---- the fountain: water led along the terrace falls from a spout of stone into a basin --------------------------------------------------------------
const FX = -13.2;
{
  const S = { side: 's' }, z = Z1 + 0.05, y = FL + 5.5, G = { r: 0.12 }; for (const q of [-1, 1]) { stone(1.5, 3.4, 1.0, xf(FX + q * 2.05, FL + 1.7, z), ON(S, G)); stone(1.35, 3.3, 1.0, xf(FX + q * 1.95, FL + 5.0, z + 0.12), ON(S, G)); } stone(6.0, 1.15, 1.2, xf(FX, FL + 7.1, z + 0.12), ON(S, G));
  front('ashlar', [FX + 1.5, FL, z + 0.18], [-1, 0, 0], 0.03, [[0, 0], [3.0, 0], [3.0, 6.8], [0, 6.8]], [], ON(S, { k: 0.9, tint: [0.62, 0.64, 0.62] }));
  for (const q of [-1, 1]) stone(0.36, 0.62, 2.6, xf(FX + q * 0.52, y + 0.08, z - 0.86), ON(S, { r: 0.07 })); stone(1.4, 0.32, 2.55, xf(FX, y - 0.30, z - 0.84), ON(S, { r: 0.07 })); plane('water', [FX - 0.36, y + 0.02, z + 0.3], [1, 0, 0], [0, 0, -1], 0.72, 2.42, ON(S, { vert: true }));
  const lip = z - 2.10, dy = y - FL - 1.02, w = 0.66; for (const [dz, k, u] of [[0, 1.15, 0], [0.05, 0.8, 0.43]]) sheet('fall', (s, t) => [FX + (s - 0.5) * w * (1 - 0.25 * t + 0.5 * t * t), y + 0.03 - dy * t * t - 0.10 * t, lip + dz - 0.95 * t], 2, 8, 1, 1, { vert: true, side: 's', uv: (s, t) => [t * 1.3 + u, 0.02 + 0.96 * s], tint: [0.80 * k, 0.88 * k, 0.95 * k], shade: Array.from({ length: 27 }, () => 0.85) });
  const B = [FX, z - 2.9], bw = 6.2, bd = 4.4, h = 1.35; for (const q of [-1, 1]) { stone(bw, h, 0.72, xf(B[0], FL + h / 2, B[1] + q * (bd / 2 - 0.36)), ON(S, { r: 0.12 })); stone(0.72, h, bd - 1.4, xf(B[0] + q * (bw / 2 - 0.36), FL + h / 2, B[1]), ON(S, { r: 0.12 })); } plane('water', [B[0] - bw / 2 + 0.6, FL + 1.02, B[1] + bd / 2 - 0.6], [1, 0, 0], [0, 0, -1], bw - 1.2, bd - 1.2, ON(S, { vert: true, nu: 6, nv: 4, uv: (s, t) => [s * 2, t * 2] }));
  steam.push({ at: [FX, FL + 1.0, lip - 0.9], w: 2.0, h: 1.5, ink: [0.75, 0.82, 0.88, 0.22] });
  for (const [x, dz, n, w, hh] of [[FX - 3.9, -0.9, 'fern', 2.6, 2.4], [FX + 4.0, -0.8, 'fern', 2.8, 2.6], [FX - 3.8, -3.6, 'broad', 2.2, 2.2], [FX + 3.9, -3.9, 'fern', 2.0, 1.8], [FX + 4.6, -2.3, 'broad', 2.6, 2.6], [FX - 4.9, -2.0, 'fern', 2.4, 2.2]]) tuft(n, x, FL, z + dz, w, hh, R() * 3, { m: 'green', side: 's', tint: shade() }, 3);
}
// ---- east: a low wall over the gorge ------------------------------------------------------------------------------------------------------------
{ const S = { side: 'e' }; front('wall', [X1, FL - 0.4, Z0 - 1], [0, 0, 1], 0.03, [[0, 0], [53.4, 0], [53.4, 2.95], [0, 2.95]], [], ON(S, { k: 0.5, at: [4, 6] })); coping([X1 - 0.12, FL + 2.45, Z0 - 1], [0, 0, 1], 53.4, 0.62, 2.2, S); }

// ---- a thatched house -----------------------------------------------------------------------------------------------------------------------
// its middle (x, z) on the ground y; w long (its door looks to its own +z), d deep, hw the walls' height, hr the ridge's; turned by ry
function house(x, y, z, w, d, hw, hr, ry, S, o) {
  o = o || {}; const m = xf(x, y, z, ry), G = (p) => new V3(...p).applyMatrix4(m).toArray(), D = (v) => new V3(...v).transformDirection(m).toArray(), k = o.k || 0.5;
  const wallOf = (p, u, pts, holes) => front('wall', G(p), D(u), 0.0, pts, holes, ON(S, { k, at: [x + p[0], p[2]] })), door = o.door === undefined ? [trap(w / 2, 0.01, hw * 0.86, 4.4, 3.4)] : o.door, P = wallOf([-w / 2, 0, d / 2], [1, 0, 0], [[0, 0], [w, 0], [w, hw], [0, hw]], door);
  for (const h of door) { reveal(P, h, 2.2, 'wall', S); const c = (h[0][0] + h[1][0]) / 2, p = P(c, h[2][1] + 0.65, 0.3); stone(h[1][0] - h[0][0] + 1.6, 1.3, 1.1, xf(p[0], p[1], p[2], ry), S); if (!o.dark) { const q = P(c, h[2][1] / 2, 2.6); void q; } }
  wallOf([w / 2, 0, -d / 2], [-1, 0, 0], [[0, 0], [w, 0], [w, hw], [0, hw]], []); const top = hr - 0.7, gable = [[0, 0], [d, 0], [d, hw], [d / 2, top], [0, hw]], g = trap(d / 2, hw * 0.86, hw * 0.86 + 3.6, 2.4, 1.9);
  for (const q of [-1, 1]) { const Q = wallOf([q * w / 2, 0, q * d / 2], [0, 0, -q], gable, o.plain ? [] : [g]); if (!o.plain) reveal(Q, g, 1.6, 'wall', S); for (let i = 0; i < (o.plain ? 0 : 4); i++) for (const e of [-1, 1]) { const a = d / 2 + e * (d / 2 - 0.9 - i * d * 0.11), h = hw + 0.1 + i * (top - hw) * 0.215, p = Q(a, h, -0.32); geo('things', new THREE.CylinderGeometry(0.22, 0.26, 0.9, 7).rotateX(Math.PI / 2), new M4().multiplyMatrices(xf(p[0], p[1], p[2], ry + q * Math.PI / 2), new M4()), ON(lump('granite'), S)); } }
  // the thatch: thick, its courses combed down, a little hollow between the rafters and full at the eaves
  const over = 1.7, H = hr - hw, half = d / 2 + over, slope = Math.hypot(half, H + over * H / (d / 2)), end = w / 2 + 1.25, th = 1.15, ey = hw - over * H / (d / 2);
  const skin = (q, lift) => (s, t) => { const a = mix(-end, end, s), sag = -0.35 * Math.sin(t * Math.PI) * (0.6 + 0.4 * Math.cos(s * TAU * 3)), roll = 1 - Math.pow(Math.abs(s * 2 - 1), 14), z0 = q * half * (1 - t), y0 = mix(ey, hr, t); return G([q > 0 ? a : -a, y0 + (lift ? th * (0.55 + 0.45 * roll) : 0) + sag, z0 + q * (lift ? 0.30 * (1 - t) : 0)]); };
  for (const q of [-1, 1]) { sheet('thatch', skin(q, true), 12, 6, w, slope, ON(S, { k, uv: (s, t) => [s * (w + 2.5) / TR + (q > 0 ? 0 : 0.4), t * slope / TR] }));
    const a = skin(q, true), b = skin(q, false); sheet('thatch', (s, t) => (t < 0.5 ? b(s, 0) : a(s, 0)).map((v, i) => mix(b(s, 0)[i], a(s, 0)[i], t)), 12, 1, w, th, ON(S, { vert: true, tint: [0.62, 0.56, 0.5], uv: (s, t) => [s * (w + 2.5) / TR, t * 0.16] }));
    for (const e of [0, 1]) sheet('thatch', (s, t) => { const r = e ? 1 - s : s; return a(e, r).map((v, i) => mix(b(e, r)[i], v, t)); }, 6, 1, slope, th, ON(S, { vert: true, tint: [0.7, 0.62, 0.54], uv: (s, t) => [s * slope / TR, t * 0.16] }));
    const n = Math.round(w / 3.2); for (let i = 0; i < n; i++) for (const [t, dn, big] of [[0.0, 0.55, 1.5]]) { const s = (i + 0.5 + (t ? 0.35 * Math.sin(i * 3 + t * 9) : 0)) / n, p = a(s, t), up = nrm(add3(a(s, Math.min(1, t + 0.1)), p, -1)), nn = nrm(cross(D([q, 0, 0]), up)), u = D([q, 0, 0]); card('eaves', add3(add3(p, up, -dn + big * 0.25), nn, 0.10 + (t ? 0.05 : 0.02)), u.map((v) => v * w / n * 0.62), up.map((v) => v * big / 2), nn, ON(S, { tint: [0.74, 0.68, 0.60] })); } }
  // the ridge, bound down with ropes; sticks cross over it
  geo('things', new THREE.CylinderGeometry(0.62, 0.62, end * 2 + 0.3, 9, 5).rotateZ(Math.PI / 2), M(m, 0, hr + th - 0.12, 0), ON(lump('thatch'), S)); const nr = Math.max(3, Math.round(w / 3.4)); for (let i = 0; i < nr; i++) { const a = mix(-end + 1.0, end - 1.0, i / (nr - 1)); hoop('rope', 0.70, 0.085, M(m, a, hr + th - 0.12, 0, Math.PI / 2), null, [5, 12], S); if (!o.plain) for (const q of [-1, 1]) pipe('wood', [[a - q * 0.5, hr + th + 0.9, -q * 0.62], [a, hr + th + 0.42, 0], [a + q * 0.55, hr + th - 1.0, q * 1.55]], 0.10, m, ON(S, { segs: 3, radial: 5 })); }
  return { G, D };
}
{
  const S = { side: 'ne' }, [y] = tread(1), h = house(36.5, y, -37.0, 15.5, 11.5, 10.2, 22.0, 0.16, S), p = h.G([0, 0, 4.4]);
  plane('things', h.G([-5, 0.05, -3.5]), h.D([1, 0, 0]), h.D([0, 0, -1]), 10, 0.1, ON(S, { vert: true })); void p; const f = h.G([0.4, 1.2, 1.6]); flames.push([f[0], f[1], f[2], '', 0, 5]); burn(f[0], f[1] + 1.2, f[2], 0.6, [300, 130, 40]); halos.push([f[0], f[1] + 1.4, f[2], 5.0, 0.20, 0.09, 0.03, '']);
  for (const [a, b, w, k] of [[-7.4, 7.2, 'fern', 2.6], [-5.6, 7.0, 'lupin', 3.4], [5.4, 7.0, 'lupin', 3.6], [7.2, 6.9, 'fern', 2.8], [-8.8, 5.4, 'lupin', 3.2]]) { const q = h.G([a, 0, b]); tuft(w, q[0], q[1], q[2], w === 'lupin' ? k * 0.5 : k, k, R() * 3, { side: 'ne', m: 'green', tint: shade() }, 3); }
}
{ const S = { side: 's' }; house(-23, S2, 52.5, 11, 8.5, 6.2, 14.6, Math.PI + 0.5, S, { plain: true, k: 0.3, dark: true, door: [trap(5.5, 1.6, 5.4, 2.0, 1.6)] }); house(20, S2, 53.5, 10, 8.5, 6.2, 14.6, Math.PI - 0.45, S, { plain: true, k: 0.3, dark: true, door: [trap(5, 1.6, 5.4, 2.0, 1.6)] }); }

// ---- a tree of the cloud forest: moss, orchids and bromeliads live on it -------------------------------------------------------------------------
function tree(foot, top, spread, high, sd, o) {
  o = o || {}; const r = rng(sd), S = o.S || { side: sideOf(foot[0], foot[2]) }, c = add3(foot, top), TWIG = [], BOUGH = [], dir = (v, k) => nrm([v[0] + (r() - 0.5) * k, v[1] + (r() - 0.5) * k * 0.7, v[2] + (r() - 0.5) * k]), G = { tint: [0.86, 0.78, 0.66] };
  const R0 = o.r || 1.0, fork = add3(foot, [top[0] * 0.4, top[1] * 0.42, top[2] * 0.4]);
  sheet('things', (s, t) => { const a = -s * TAU, k = R0 * along([1.7, 1.25, 1.04, 0.98, 1.0, 1.1], t) * (1 + (0.14 - 0.05 * t) * Math.sin(a * 5 + t * 2.6 + sd) + 0.06 * Math.sin(a * 9 - t * 2)), b = 0.55 * Math.sin(t * Math.PI), p = [mix(foot[0], fork[0], t * t) + b, mix(foot[1] - 0.6, fork[1] + 0.6, t), mix(foot[2], fork[2], t * t) - b * 0.6]; return [p[0] + Math.cos(a) * k, p[1], p[2] + Math.sin(a) * k]; }, 18, 7, 1, 1, ON(ON(S, G), { vert: true, uv: (s, t) => of('wood')(s * 3, t * 3) }));
  const bough = (p, to, rad, depth) => { const d = add3(to, p, -1), l = Math.hypot(...d), side = nrm(cross(d, dir(UP, 1.5))), a = add3(add3(p, d, 0.34), side, l * 0.16 * (r() - 0.5) * 2), b = add3(add3(add3(p, d, 0.70), side, -l * 0.13 * (r() - 0.5) * 2), UP, 0.05 * l); pipe('wood', [p, a, b, to], [rad, rad * 0.5], null, ON(ON(S, G), { segs: [7, 5, 3][depth], radial: [7, 5, 4][depth] })); if (depth < 2) BOUGH.push([p, a, b, to, rad]); return [p, a, b, to]; };
  const lobe = (a, y) => 0.66 + 0.66 * noise(Math.cos(a) * 1.5 + sd + y * 0.8, Math.sin(a) * 1.5 + 7), seat = (a, y, k) => [c[0] + Math.cos(a) * spread * k * lobe(a, y), c[1] + y * high * 0.40 * (0.55 + 0.5 * lobe(a, y)), c[2] + Math.sin(a) * spread * k * lobe(a, y)], n0 = o.limbs || 5;
  for (let i = 0; i < n0; i++) {
    const a = (i + 0.35 * r()) / n0 * TAU + sd, P = bough(add3(fork, [0, -0.3, 0]), seat(a, -0.45 + 0.5 * r(), 0.44 + 0.12 * r()), R0 * 0.46, 0);
    for (let j = 0; j < 3; j++) { const b = a + (j - 1) * 0.55 + (r() - 0.5) * 0.3, g = seat(b, (j % 2 ? 0.55 : -0.35) + 0.6 * (r() - 0.35), 0.72 + 0.26 * r()), Q = bough(j < 2 ? P[2] : P[3], g, R0 * 0.24, 1); for (let k = 0; k < 2; k++) { const z = b + (k - 0.5) * 0.5, h = seat(z, (g[1] - c[1]) / (high * 0.36) + (r() - 0.45) * 0.9, 0.82 + 0.18 * r()); bough(k ? Q[2] : Q[3], h, R0 * 0.09, 2); TWIG.push(h, [0, 1, 2].map((e) => mix(Q[2][e], h[e], 0.5))); } TWIG.push(g); }
  }
  for (let i = 0; i < 6; i++) { const Q = bough(fork, seat(r() * TAU, 0.95 + 0.4 * r(), 0.42 * r()), R0 * 0.2, 1); TWIG.push(Q[2], Q[3]); }
  const N = (p) => nrm([(p[0] - c[0]) / spread, (p[1] - c[1]) / high * 1.6 + 0.15, (p[2] - c[2]) / spread]), K = o.cards || 2; let i = 0;
  for (const t of TWIG) for (let k = 0; k < K; k++) { const q = add3(t, [(r() - 0.5) * 2.5, (r() - 0.45) * 2.2, (r() - 0.5) * 2.5]), out = dir(N(q), 1.5), s = (o.size || 1) * (1.9 + 0.8 * r()), a = nrm(cross(out, dir(UP, 0.5))), b = cross(out, a), v = 0.80 + 0.40 * r(); card(['tree0', 'tree1', 'tree0'][i++ % 3], q, a.map((x) => x * s), b.map((x) => x * s * (b[1] < 0 ? -1 : 1)), N, ON(S, { m: 'green', tint: [v * (1 + 0.25 * r()), v * 1.04, v * 0.9] })); }
  BOUGH.forEach((b, i) => { if (b[4] < R0 * 0.2) return; for (let k = 0; k < 2; k++) { const t = 0.25 + 0.5 * r(), p = [0, 1, 2].map((e) => mix(b[k ? 1 : 2][e], b[k ? 2 : 3][e], t)), a = r() * 3, n = ['bromel', 'moss', 'orchid', 'fern', 'moss'][(i * 2 + k) % 5], w = n === 'moss' ? 2.0 : 1.7, up = n !== 'moss'; for (const e of [0, 1.57]) card(n, add3(p, UP, up ? w * 0.42 : -w * 0.42), [Math.cos(a + e) * w / 2, 0, Math.sin(a + e) * w / 2], [0, w / 2, 0], (q) => nrm([q[0] - p[0], 1, q[2] - p[2]]), ON(S, { m: 'green', tint: shade() })); } });
  return { fork, BOUGH };
}
{
  const t = tree([25.5, S1, 36.5], [-1.5, 13.0, -2.0], 9.5, 9.0, 5, { S: { side: 'se' }, r: 1.05, size: 1.1 }), low = t.BOUGH.filter((b) => b[4] > 0.4).sort((a, b) => a[2][2] - b[2][2])[0];
  use(at('inc-parts/tunki.part'), xf(low[2][0], low[2][1] + 0.18, low[2][2], Math.PI + 0.7, 2.6), { side: 'se' });
  for (let i = 0; i < 16; i++) { // tops of trees that grow below the wall, over the gorge
    const z = -25 + i * 3.4 + jit(1.2), x = 37 + 6 * R(), y = -7.6 + 2.6 * R() + 0.35 * Math.max(0, 6 - Math.abs(z + 14)) * 0.5, w = 5.6 + 2.4 * R(); for (let k = 0; k < 3; k++) { const a = R() * 3; card(k % 2 ? 'tree1' : 'tree0', [x + jit(1.2), y + jit(0.8), z + jit(1.4)], [Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2], [0, w * 0.46, 0], (p) => nrm([(p[0] - x) / w, 0.8 + (p[1] - y) / w, (p[2] - z) / w]), { m: 'green', side: 'e', tint: shade().map((v) => v * 0.9) }); }
  }
  for (let i = 0; i < 12; i++) { const z = -17 + i * 3.7 + jit(1), x = -36.5 - 4 * R(), y = -3.4 + 1.8 * R(), w = 5.6 + 2 * R(); for (let k = 0; k < 2; k++) { const a = 1.57 + jit(0.8); card(k % 2 ? 'tree1' : 'tree0', [x + jit(0.8), y + jit(0.6), z + jit(1.2)], [Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2], [0, w * 0.46, 0], (p) => nrm([(p[0] - x) / w, 0.8 + (p[1] - y) / w, (p[2] - z) / w]), { m: 'green', side: 'w', tint: shade() }); } }
}

// ---- what grows on the terraces --------------------------------------------------------------------------------------------------------------------
{
  const maize = (x, y, z, h, s) => tuft(R() < 0.5 ? 'maize0' : 'maize1', x, y, z, h * 0.52, h, R() * 3.1, { m: 'green', side: s, tint: shade() }), quin = (n, x, y, z, h, s) => tuft(n, x, y, z, h * 0.50, h, R() * 3.1, { m: 'green', side: s, tint: shade() });
  for (let j = 0; j < 5; j++) for (let i = 0; i < 13; i++) maize(-1.6 + i * 1.62 + jit(0.35), S1 - 0.1, 30.6 + j * 2.3 + jit(0.35), 9.4 + 2.4 * R(), 's');
  for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) { const x = -23.6 + i * 1.66 + jit(0.3), z = 31.6 + j * 2.5 + jit(0.4); quin(x < -14 ? 'quinoa' : 'quinoo', x, S1 - 0.1, z, 5.6 + 1.5 * R(), 's'); }
  for (let i = 0; i < 34; i++) { const x = -21 + i * 1.5 + jit(0.6), n = ['lupin', 'daisy', 'grass', 'herb', 'lupin', 'clover', 'grass'][i % 7], h = { lupin: 2.7, daisy: 1.3, grass: 1.7, herb: 1.2, clover: 0.9 }[n] * (0.85 + 0.4 * R()); if (Math.abs(x - FX) > 2.4) tuft(n, x, S1, 28.3 + jit(0.5), n === 'lupin' ? h * 0.55 : h * (n === 'clover' ? 2 : 1.05), h, R() * 3, { m: 'green', side: 's', tint: shade() }); }
  for (let i = 0; i < 40; i++) maize(-46 + i * 2.2 + jit(0.6), S2 - 0.1, 48 + (i % 3) * 3 + jit(0.6), 8.6 + 2 * R(), 's');
  for (let i = 0; i < 30; i++) { const q = i % 2 ? 1 : -1, x = q * (21.5 + (i >> 1) * 1.55 + jit(0.4)), z = Z0 - 5 - 3.2 * (i % 3) + jit(0.5); if (q > 0 && x > 24) continue; quin(q < 0 ? 'quinoa' : 'quinoo', x, tread(1)[0] - 0.1, z, 6.0 + 1.4 * R(), 'n'); }
  // what lives in the joints of the walls
  const W1 = [0, 0, -1], pl = ['fern', 'orchid', 'bromel', 'fern', 'moss', 'orchid', 'fern', 'bromel', 'moss', 'fern', 'orchid'];
  for (let i = 0; i < 24; i++) { const x = 29 - i * 1.75 + jit(0.7), n = pl[i % pl.length], w = n === 'moss' ? 2.6 : 1.5 + 0.7 * R(); if (Math.abs(x - FX) < 3.4 || (x < 6.6 && x > -6.4)) continue; const y = FL + 1.4 + 4.6 * R(); if (n === 'moss') card(n, [x, S1 - w * 0.4, Z1 - 0.12], [-w / 2, 0, 0], [0, w / 2, 0], W1, { m: 'green', side: 's', tint: shade() }); else fromWall(n, [x, y, Z1 + 0.1], W1, w, w, 0.75, { m: 'green', side: 's', tint: shade() }); }
  for (const [z, y, n, w] of [[23.9, 2.4, 'fern', 1.5], [19.2, 1.3, 'orchid', 1.4], [9.6, 1.2, 'fern', 1.3], [-3.9, 1.7, 'orchid', 1.5], [-7.4, 0.9, 'fern', 1.2], [-13.4, 3.1, 'bromel', 1.4], [21.4, 14.6, 'bromel', 1.5], [-3.2, 12.2, 'fern', 1.1]]) fromWall(n, [X0 - (y + 0.4) * 0.045 + 0.02, FL + y, z], [1, 0, 0], w, w, 0.7, { m: 'green', side: 'w', tint: shade() });
  for (let i = 0; i < 16; i++) { const z = -24 + i * 3.2 + jit(0.9), n = pl[(i * 3) % pl.length], w = 1.3 + 0.6 * R(); if (n === 'moss') card(n, [X1 - 0.15, FL + 1.75, z], [0, 0, w], [0, w * 0.8, 0], [-1, 0.2, 0], { m: 'green', side: 'e', tint: shade() }); else fromWall(n, [X1 - 0.05, FL + 0.4 + 1.6 * R(), z], [-1, 0, 0], w, w, 0.7, { m: 'green', side: 'e', tint: shade() }); }
}
// a bush with red bells, the flower of the Inca
const cantuta = (x, z, w, h, s) => { const y = turf(x, z); for (let i = 0; i < 7; i++) { const a = i * 2.4, k = i ? 0.24 : 0, b = R() * 3; card('cantuta', [x + Math.cos(a) * w * k, y + h * (0.46 - 0.10 * k * 4 * R()), z + Math.sin(a) * w * k], [Math.cos(b) * w / 2, 0, Math.sin(b) * w / 2], [Math.cos(a) * k * h * 0.4, h / 2, Math.sin(a) * k * h * 0.4], (p) => nrm([(p[0] - x) / w * 1.5, 0.4 + (p[1] - y) / h, (p[2] - z) / w * 1.5]), { m: 'green', side: s, tint: shade() }); } };
cantuta(-28.2, -23.6, 5.6, 6.4, 'nw'); cantuta(27.6, -23.4, 6.0, 6.8, 'ne'); cantuta(23.4, -24.6, 4.0, 4.4, 'ne'); cantuta(28.4, 22.6, 5.6, 6.2, 'se'); cantuta(-8.6, 24.3, 3.6, 3.9, 's');
{ // turf that stands up: round the flags, at the foot of the walls, here and there; feather grass in the corners
  const g = (n, x, z, h, w, s) => tuft(n, x, turf(x, z), z, w || h * 1.1, h, R() * 3.1, { m: 'green', side: s || 'ground', tint: shade() });
  for (let i = 0; i < 150; i++) { const a = i / 150 * TAU + jit(0.02), c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c) / 15.0, 3.2) + Math.pow(Math.abs(s) / 13.6, 3.2), -1 / 3.2) * (1.015 + 0.045 * R()); g(i % 9 === 4 ? 'daisy' : i % 13 === 6 ? 'clover' : 'grass', c * k, s * k, 0.55 + 0.55 * R(), 0.9 + 0.5 * R()); }
  for (let i = 0; i < 210; i++) { const x = mix(X0 + 7.5, X1 - 1.2, R()), z = mix(Z0 + 1.2, Z1 - 1.4, R()); if (Math.hypot(x / 15.6, z / 14.2) < 1.02 || (x < -13 && z > -2 && z < 7.4) || (z > 12 && Math.abs(x + 0.6) < 4.2)) continue; const n = i % 5 === 1 ? 'daisy' : i % 7 === 3 ? 'clover' : i % 11 === 5 ? 'herb' : 'grass'; g(n, x, z, (n === 'grass' ? 0.8 : 0.7) + 0.7 * R(), 1.2 + 0.9 * R()); }
  for (let i = 0; i < 46; i++) { const z = mix(Z0, Z1, i / 46) + jit(0.4); g(i % 4 ? 'grass' : 'fern', X1 - 0.8 - 0.4 * R(), z, 1.2 + 0.9 * R(), 1.6, 'e'); } for (let i = 0; i < 40; i++) { const x = mix(X0 + 9.5, X1, i / 40) + jit(0.4); if (Math.abs(x + 0.8) < 4.8 || Math.abs(x - FX) < 3.6) continue; g(i % 4 ? 'grass' : 'fern', x, Z1 - 0.7 - 0.5 * R(), 1.3 + 1.0 * R(), 1.7, 's'); } for (let i = 0; i < 44; i++) { const x = mix(X0, X1, i / 44) + jit(0.4); g('grass', x, Z0 + 1.6 + 0.6 * R(), 1.0 + 0.8 * R(), 1.5, 'n'); }
  for (const [x, z, h] of [[-26.4, -24.7, 4.2], [-20.6, -24.4, 3.4], [-18.8, -24.9, 2.6], [20.6, -24.6, 3.6], [30.0, -18.6, 3.6], [29.6, 16.2, 3.8], [29.9, 12.4, 2.8], [18.8, 24.5, 3.8], [21.2, 24.9, 3.0], [-19.6, -21.6, 2.2]]) tuft('ichu', x, turf(x, z), z, h * 1.15, h, R() * 3, { m: 'green', side: sideOf(x, z), tint: shade() }, 3);
}

// ---- pots, gold, cloth ---------------------------------------------------------------------------------------------------------------------------
// the jar with a pointed foot (urpu): two ears low on its body, a knob for the rope; it stands in a ring of twisted grass. S its height
function urpu(m, S, n, o) {
  const p = (r, h) => [r * S, h * S], main = (o && o.main) || 'fern'; n = n || 24;
  turn('art', pf(...p(0.02, 0)).band('slip').c(...p(0.20, 0.13), 0.12, 3).band('zig').c(...p(0.335, 0.27), 0.05, 2).band(main).c(...p(0.365, 0.47), 0.07, 4).band('diamond').c(...p(0.265, 0.61), 0.10, 3).band('slip').c(...p(0.112, 0.71), -0.06, 3).band('black').l(...p(0.100, 0.735)).band('steps').l(...p(0.095, 0.85)).band('slip').c(...p(0.20, 0.985), -0.16, 4), n, m, o);
  turn('art', pf(...p(0.20, 0.985)).band('slip').l(...p(0.186, 1.0)).c(...p(0.112, 0.905), 0.10, 2), n, m, o); turn('art', pf(...p(0.112, 0.905)).band('slip').c(...p(0.078, 0.84), 0.05, 1).l(0, 0.8 * S), n, m, ON({ tint: [0.26, 0.20, 0.20] }, o));
  for (const q of [-1, 1]) hoop('clay', 0.058 * S, 0.018 * S, M(m, q * 0.375 * S, 0.35 * S, 0), [0.9, 0.62, 0.5], [6, 12], o); ball('clay', 0.036 * S, M(m, 0, 0.575 * S, 0.292 * S, 0, [1, 1.1, 1.2]), [0.9, 0.62, 0.5], [8, 6], o); for (const y of [0.02, 0.055]) hoop('rope', (0.14 + y) * S, 0.030 * S, M(m, 0, y * S, 0, 0, 1, Math.PI / 2), null, [6, 16], o);
}
const kero = (m, S, n, o) => { const p = (r, h) => [r * S, h * S]; turn('art', pf(...p(0.30, 0)).band('gold').l(...p(0.305, 0.04)).c(...p(0.265, 0.30), -0.04, 2).band('fret').l(...p(0.285, 0.62)).band('gold').c(...p(0.385, 1.0), -0.05, 3), n || 28, m, o); turn('art', pf(...p(0.385, 1.0)).band('gold').l(...p(0.360, 1.0)).l(...p(0.275, 0.5)).l(0, 0.44 * S), n || 28, m, o);  if (o && o.full) disc('black', 0.327 * S, M(m, 0, 0.80 * S, 0, 0, 1, -Math.PI / 2), [9, 0.9, 3.4], {}, 28); };
// a round picture of the sheet, facing +z
function medal(name, r, m, n, o) { const P = [0, 0, 0], N = [0, 0, 1], U = [...spot(name, 0.5, 0.5)], I = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a); P.push(c * r, s * r, 0); N.push(0, 0, 1); U.push(...spot(name, 0.5 + c * 0.488, 0.5 + s * 0.488)); if (i) I.push(0, i, i + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); geo('art', g, m, o); }
function sun(m, r, n, o) { medal('sun', r, M(m, 0, 0, 0.035 * r), n, o); hoop('gold', r * 0.99, 0.045 * r, m, null, [6, n], o); disc('gold', r, M(m, 0, 0, -0.03 * r, Math.PI), null, o, n); }
// a length of cloth (0..7) that hangs from o along u, w wide and h long
function cloth(i, o, u, w, h, S, sd, sag) {
  const n = cross(u, UP), r = rng(sd || Math.round(o[0] * 7 + o[2] * 13 + i)), a = 0.14 + 0.08 * r(), f = 1.4 + 1.2 * r(), p = r() * 6, q = (r() - 0.5) * 0.25;
  sheet('cloth', (s, t) => { const b = 1 - t, fold = a * (0.45 + 0.55 * b) * Math.sin(s * TAU * f + p + b * 0.7) + a * 0.5 * Math.sin(s * TAU * f * 2.3 + p * 2) * b, x = s * w * (1 - 0.03 * b) + 0.015 * w * b; return add3(add3(add3(o, u, x), UP, -h * b - (sag || 0) * Math.sin(s * Math.PI) * 0.3 + 0.05 * b * Math.sin(s * 9 + p)), n, fold + q * b * b * 2); }, 9, 6, 1, 1, ON({ vert: true, uv: (s, t) => [(i + 0.012 + 0.976 * s) / 8, 0.004 + 0.992 * t] }, S));
}
const basket = (m, S, o) => { turn('things', pf(0.62 * S, 0).c(0.86 * S, 0.62 * S, 0.12, 4).l(0.90 * S, 0.70 * S).l(0.82 * S, 0.72 * S).l(0.72 * S, 0.40 * S).l(0, 0.40 * S), 16, m, ON(o, { uv: (t, q) => of('rope')(t * 4, q.d * 1.2), tint: [1.05, 0.92, 0.70] })); hoop('cane', 0.87 * S, 0.055 * S, M(m, 0, 0.71 * S, 0, 0, 1, Math.PI / 2), null, [5, 16], o); };
const yarn = (f, r, m, tint, o) => { ball(f, r, m, tint, [10, 8], o); for (const [a, b, c] of [[0.3, 0.2, 0], [1.2, 0.9, 0.4], [2.3, 0.4, 1.1], [0.9, 1.7, 2.0]]) hoop(f, r * 0.985, r * 0.075, M(m, 0, 0, 0, a, 1, b, c), tint && tint.map((v) => v * 1.12), [4, 14], o); };

// ---- in the temple and on the turf ------------------------------------------------------------------------------------------------------------------
{
  const S = { side: 'w' }; sun(xf(-25.4, FL + 6.62, 3.0, Math.PI / 2, 1, -0.10), 1.72, 48, S); for (const q of [-1, 1]) stone(0.7, 0.85, 1.3, xf(-25.35, FL + 5.05, 3.0 + q * 0.72, Math.PI / 2), ON(S, { r: 0.1 }));
  const niche = (z, y, x) => xf(X0 - 0.95 + (x || 0), FL + y, z, 0.4); for (const [z, k] of [[TZ0 - 3.8, 2.5], [TZ0 - 2.4, 2.5]]) kero(niche(z, 6.42), k, 24, S); urpu(niche(TZ0 - 41.9, 6.42), 4.7, 24, S);
  for (const [x, z, k, b] of [[-26.6, -15.6, 6.2, 'fern'], [-24.4, -17.4, 5.2, 'llamas'], [-26.9, 18.9, 5.8, 'fern'], [-24.9, 21.6, 6.4, 'toqapu']]) urpu(xf(x, FL + 0.42, z, Math.PI / 2 + jit(0.5)), k, 24, ON(S, { main: b }));
  { // the coat of the Inca himself, every square of it another sign
    const m = xf(-24.9, FL + 0.40, -10.6, Math.PI / 2 + 0.12), G = (v) => new V3(...v).applyMatrix4(m).toArray(), w = 5.0, h = 7.2, y0 = 1.9; for (const q of [-1, 1]) pipe('wood', [[q * 3.1, 0, -0.1], [q * 3.05, 9.9, -0.1]], [0.17, 0.13], m, ON(S, { segs: 2, radial: 7 })); pipe('wood', [[-3.5, 9.15, 0], [3.5, 9.15, 0]], 0.13, m, ON(S, { segs: 3, radial: 7 })); for (const q of [-1, 1]) ball('gold', 0.24, M(m, q * 3.05, 9.95, -0.1), null, [9, 7], S);
    for (const q of [1, -1]) sheet('art', (s, t) => { const x = (s - 0.5) * w, b = 1 - t; return G([q * x, y0 + h * t, q * (0.17 + 0.10 * b + 0.10 * Math.sin(s * 15 + 1) * b + 0.05 * Math.sin(s * 31))]); }, 10, 5, w, h, ON(S, { vert: true, tint: [0.62, 0.58, 0.58], uv: (s, t) => spot('tunic', s, t) })); for (let i = 0; i < 9; i++) card('fringe', G([(i - 4) * w / 9, y0 - 0.34, 0.27]), [0, 0, -w / 18 * 1.02], [0, 0.40, 0], [1, 0.2, 0], ON(S, {}));
  }
  { // a block on its way: on rollers, with ropes, a crowbar of bronze
    const m = xf(-19.7, turf(-19.7, -9.6), -9.6, 1.15), Q = { side: 'w' }; for (let i = 0; i < 5; i++) { pipe('wood', [[-2.2, 0.34, -2.6 + i * 1.3], [2.2, 0.34, -2.6 + i * 1.3 + jit(0.12)]], [0.34, 0.31], m, ON(Q, { segs: 2, radial: 9 })); for (const q of [-1, 1]) disc('cane', 0.32, M(m, q * 2.21, 0.34, -2.6 + i * 1.3, q * Math.PI / 2), [0.8, 0.7, 0.55], Q, 9); }
    block('things', 3.0, 2.7, 5.2, M(m, 0, 2.05, 0), ON(Q, { r: 0.24, uv: on('granite', 5.2, 0.19), tint: [0.80, 0.76, 0.69] })); for (const z of [-1.3, 1.2]) for (const q of [-0.09, 0.09]) sheet('things', (s, t) => { const c = [[1.56, 0.68], [1.56, 3.46], [-1.56, 3.46], [-1.56, 0.68], [1.56, 0.68]], a = s * 4, i = Math.min(3, Math.floor(a + 1e-6)), f = a - i, x = mix(c[i][0], c[i + 1][0], f), y = mix(c[i][1], c[i + 1][1], f), k = t * TAU; return new V3(x + Math.cos(k) * 0.075 * Math.sign(x || 1), y + Math.cos(k) * 0.075 * (y > 2 ? 1 : -1), z + q + Math.sin(k) * 0.085).applyMatrix4(m).toArray(); }, 4, 5, 1, 1, ON(Q, { vert: true, uv: (s, t) => of('rope')(s * 8, t) }));
    pipe('rope', [[0.4, 3.2, 2.7], [0.6, 1.2, 4.6], [1.4, 0.12, 6.6], [2.9, 0.10, 7.4], [3.6, 0.10, 6.2], [2.6, 0.12, 5.4]], 0.10, m, ON(Q, { segs: 16, radial: 5 })); pipe('bronze', [[1.7, 0.05, -3.3], [1.9, 1.5, -2.95], [2.1, 4.4, -2.3]], [0.11, 0.09], m, ON(Q, { segs: 3, radial: 7 }));
  }
}
const beast = (n, x, z, a, k, s, y, tint) => use(at(`inc-parts/${n}.part`), xf(x, y === undefined ? turf(x, z) - 0.03 : y, z, a, k), { side: s, tint: tint || [0.86, 0.84, 0.80] });
beast('llama', -17.6, -21.4, 0.62, 5.3, 'nw'); beast('rest', 22.6, -8.2, -2.15, 4.9, 'e'); beast('cria', 19.2, -18.6, -0.75, 4.4, 'ne'); beast('intihuatana', -25.2, -23.6, 0.42, 4.6, 'nw', undefined, [0.74, 0.71, 0.66]);
beast('vizcacha', 31.9, 2.0, -1.9, 2.5, 'e', FL + 3.06); beast('vizcacha', 32.0, -1.4, -0.5, 2.2, 'e', FL + 3.06); beast('vizcacha', -13.0 + 21.2, 26.9, 2.7, 2.4, 's', S1 + 0.46); beast('vizcacha', -25.1, TZ0 + 1.5, 2.0, 2.3, 'sw', FL + 9.8 + 0.83); 
{ // south-east: a loom pegged to the ground, half a cloth on it; wool in baskets; what is done hangs on a line
  const S = { side: 'se' }, m = xf(20.2, FL + 0.06, 13.2, 0.9), G = (v) => new V3(...v).applyMatrix4(m).toArray(), D = (v) => new V3(...v).transformDirection(m).toArray(), len = 10.4, w = 3.5; for (const z of [-len / 2, len / 2]) { pipe('wood', [[-2.4, 0.62, z], [2.4, 0.62, z]], 0.15, m, ON(S, { segs: 2, radial: 7 })); for (const q of [-1, 1]) pipe('wood', [[q * 2.1, -0.2, z - Math.sign(z) * 0.26], [q * 2.15, 1.35, z + Math.sign(z) * 0.05]], [0.16, 0.13], m, ON(S, { segs: 2, radial: 6 })); }
  const y = 0.68, half = 5.7; strip('llamas', G([-w / 2, y, len / 2]), D([0, 0, -1]), D([1, 0, 0]), half, w * 0.36, ON(S, { flip: true })); strip('toqapu', G([-w / 2 + w * 0.36, y, len / 2]), D([0, 0, -1]), D([1, 0, 0]), half, w * 0.28, ON(S, { flip: true })); strip('llamas', G([-w / 2 + w * 0.64, y, len / 2]), D([0, 0, -1]), D([1, 0, 0]), half, w * 0.36, ON(S, { flip: true }));
  for (let i = 0; i < 26; i++) { const x = -w / 2 + (i + 0.5) / 26 * w; pipe(['red', 'red', 'cream', 'maize', 'black', 'red', 'cream'][i % 7], [[x, y, len / 2 - half], [x, y + 0.02, -len / 2]], 0.028, m, ON(S, { segs: 1, radial: 3 })); } for (const [z, f] of [[-0.85, 'wood'], [-1.45, 'cane'], [-2.6, 'cane']]) pipe(f, [[-2.0, y + 0.07, z], [2.0, y + 0.07, z]], z > -1 ? 0.11 : 0.07, m, ON(S, { segs: 1, radial: 6 }));
  const Y = [['red', null], ['cream', null], ['maize', [1.0, 0.8, 0.5]], ['brown', null], ['red', [0.35, 0.8, 3.0]], ['black', [1.4, 1.1, 1.0]]]; for (const [x, z, k] of [[25.0, 9.4, 1.35], [26.6, 11.6, 1.2]]) { const b = xf(x, turf(x, z), z, R() * 3); basket(b, k, S); for (let i = 0; i < 6; i++) { const [f, t] = Y[i], a = i / 5 * TAU; yarn(f, 0.36 * k, M(b, i < 5 ? Math.cos(a) * 0.44 * k : 0, (i < 5 ? 0.62 : 0.92) * k, i < 5 ? Math.sin(a) * 0.44 * k : 0, a), t, S); } } yarn('red', 0.42, xf(23.6, FL + 0.42, 8.6), null, S); yarn('maize', 0.36, xf(24.0, FL + 0.38, 7.5), [1.0, 0.8, 0.5], S);
  const Q = { side: 's' }, z = 24.5, y1 = FL + 8.1; for (const x of [8.4, 17.0, 25.6]) pipe('wood', [[x, FL, z], [x + 0.1, y1 + 0.9, z]], [0.20, 0.15], null, ON(Q, { segs: 3, radial: 7 })); pipe('rope', [[8.4, y1 + 0.2, z], [12.6, y1 - 0.15, z], [17.0, y1 + 0.2, z], [21.2, y1 - 0.15, z], [25.6, y1 + 0.2, z]], 0.07, null, ON(Q, { segs: 16, radial: 5 })); [[3, 12.4], [2, 16.4], [0, 20.9], [5, 24.9]].forEach(([c, x], i) => cloth(c, [x, y1 + 0.08, z - 0.12], [-1, 0, 0], 3.5, 6.1, Q, 70 + i, 0.5));
  urpu(xf(FX + 4.7, FL, 21.9, Math.PI + 0.3), 5.4, 24, { side: 's' }); urpu(xf(FX + 6.6, FL, 23.4, Math.PI - 0.4), 6.4, 24, { side: 's', main: 'llamas' }); for (const [x, zz, k] of [[6.6, 23.2, 1.7], [-6.2, 22.6, 1.5]]) { const b = xf(x, turf(x, zz), zz); basket(b, k, Q); for (let i = 0; i < 9; i++) cob(M(b, jit(0.55) * k, 0.55 * k + 0.05 * i, jit(0.55) * k, R() * 6, 0.75, 1.3 + jit(0.3)), [[1, 1, 1], [0.32, 0.10, 0.20], [1.1, 1.3, 1.9], [0.85, 0.22, 0.12]][i % 4], Q, 8); }
}
// a cob of maize, 2 long, its tip upwards; tint: the colour of its grains
function cob(m, tint, o, n, round) {
  turn('art', pf(0.12, 0.02).c(0.31, 0.45, 0.10, 3).c(0.30, 1.05, 0.02, 2).c(0.27, 1.45, 0.015, 2).c(0.03, 2.02, 0.11, 4), n || 14, m, ON(o, { tint, uv: (t, q) => { const w = (x) => (x > 1 ? 2 - x : x); return spot('kernels', w(t * 2), Math.min(1, Math.max(0, w((q.b - 0.05) / 1.0)))); } }));
  pipe('husk', [[0, -0.36, 0], [0, 0.10, 0]], [0.075, 0.13], m, ON(o, { segs: 1, radial: 7, tint: [0.86, 0.80, 0.58] }));
  (round || [0.4, 2.0, 3.5, 5.1]).forEach((a, i) => { const c = Math.cos(a), s = Math.sin(a), k = 0.9 + 0.22 * ((i * 7) % 3) / 2; lath('husk', [[c * 0.05, -0.14, s * 0.05], [c * 0.30, 0.16, s * 0.30], [c * 0.40, 0.56 * k, s * 0.40], [c * 0.55, 0.98 * k, s * 0.55], [c * 0.86, 1.30 * k, s * 0.86]], (t) => 0.03 + 0.40 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t)), 0.8), [0.034, 0.012], m, ON(o, { side: undefined, across: [-s, 0, c], segs: 6, tint: [1.06, 0.98, 0.74] })); });
}

// ---- the table: a slab on fitted stones, over it a cloth red with cochineal ------------------------------------------------------------------------------
{
  const X = TABLE.x, Z = TABLE.z, r = TABLE.reach; part('table'); for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) plane('table', [sx > 0 ? 0 : -X, TOP, sz > 0 ? Z : 0], [1, 0, 0], [0, 0, -1], X, Z, { k: 1.5, uv: (s, t) => { const x = sx > 0 ? s * X : X - s * X, z = sz > 0 ? Z - t * Z : t * Z; return [x / r, 1 - z / r]; } });
  // what hangs over the edge: it swells and falls in folds, lower at the corners
  const c = 0.42, P = []; for (const [a, b, e] of [[-X + c, Z - c, 1], [X - c, Z - c, 0], [X - c, -Z + c, 3], [-X + c, -Z + c, 2]]) for (let k = 0; k <= 4; k++) { const q = (e === 1 ? Math.PI : e === 0 ? Math.PI / 2 : e === 3 ? 0 : -Math.PI / 2) - k * Math.PI / 8; P.push([a + Math.cos(q) * c, b + Math.sin(q) * c, Math.cos(q), Math.sin(q), Math.sin(k / 4 * Math.PI)]); }
  const D = [0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; D.push(D[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const LEN = D[P.length], put = (s) => { const d = s * LEN; let i = 0; while (i < P.length - 1 && D[i + 1] < d - 1e-6) i++; const a = P[i], b = P[(i + 1) % P.length], f = (d - D[i]) / (D[i + 1] - D[i]); return a.map((v, k) => mix(v, b[k], f)); };
  const HT = 1.42, wave = (s) => 0.55 * Math.sin(s * TAU * 27) + 0.30 * Math.sin(s * TAU * 44 + 1.3) + 0.25 * Math.sin(s * TAU * 11 + 0.4), fall = (s, t) => { const [x, z, nx, nz, cr] = put(s), l = Math.hypot(nx, nz), o = 0.02 + 0.10 * Math.min(1, t * 7) + t * (0.16 + 0.13 * wave(s) + 0.42 * cr); return [x + nx / l * o, TOP - 0.012 * (t > 0) - HT * Math.pow(t, 1.08) * (1 + 0.20 * cr) + 0.03 * wave(s * 0.7 + 0.2) * t, z + nz / l * o]; }, B = T.llamas, rep = Math.round(LEN * (B.h / B.m) / (HT * 0.98)) / B.n, NS = 156;
  const dim = []; for (let j = 0; j <= 5; j++) for (let i = 0; i <= NS; i++) { const q = put(i / NS), k = 1 - 0.36 * Math.max(0, (q[2] * SUN[0] + q[3] * SUN[2]) / Math.hypot(q[2], q[3])); dim.push(k, k, k); }      // white wool full in the sun would glare
  sheet('art', (s, t) => fall(s, 1 - t), NS, 5, LEN, HT, { vert: true, flip: false, tint: dim, uv: (s, t) => [s * rep, B.v0 + (B.v1 - B.v0) * t] });
  { const n = 72, pos = [], nor = [], uv = [], idx = []; for (let i = 0; i < n; i++) for (const [a, b] of [[0, 1], [1, 1], [1, 0], [0, 0]]) { const s = (i + a) / n, p = fall(s, 1), q = put(s), l = Math.hypot(q[2], q[3]); pos.push(p[0] + q[2] / l * (0.02 + (1 - b) * 0.05), p[1] + 0.03 - (1 - b) * 0.52, p[2] + q[3] / l * (0.02 + (1 - b) * 0.05)); nor.push(q[2] / l, 0.15, q[3] / l); uv.push(...SEEN.fringe(a, b)); if (b === 0 && a === 0) { const k = i * 4; idx.push(k, k + 1, k + 2, k, k + 2, k + 3); } } mesh('leaf', pos, nor, uv, idx, null, {}); }
  part('under'); plane('things', [-X, TOP - 0.62, -Z], [1, 0, 0], [0, 0, 1], X * 2, Z * 2, { vert: true, nu: 2, nv: 2, uv: (s, t) => of('granite')(s * 5, t * 5) });
  for (const [a, b, u, w] of [[-6.2, 5.0, [1, 0, 0], 12.4], [6.2, 5.0, [0, 0, -1], 10.0], [6.2, -5.0, [-1, 0, 0], 12.4], [-6.2, -5.0, [0, 0, 1], 10.0]]) { const n = cross(u, UP), y1 = TOP - 0.62, H = y1 - FL; sheet('ashlar', (s, t) => add3(add3([a, FL + t * H, b], u, s * w), n, 0.55 * (1 - t) * 1), 4, 2, w, H, { vert: true, uv: (s, t) => [(s * w + (u[0] ? 0 : 4.4)) / GR, t * H / GR] }); }
  part('');
}
part('ontable');
{
  const P = (x, z, ry, s) => xf(x, TOP + 0.005, z, ry, s);
  { // north-west: a painted jar and two cups of gold
    urpu(P(-8.8, -6.9, 0.35), 3.3, 40, { main: 'fern' }); kero(P(-6.7, -7.7, 0.2), 1.45, 40, { full: true }); kero(P(-7.75, -5.35, 0.9), 1.30, 40, { full: true });      // the drink of purple maize
  }
  { // north-east: the sun, and a llama of gold in a blanket
    const m = P(8.75, -7.05, 0.20); block('things', 2.3, 0.26, 1.15, M(m, 0, 0.13, 0), { r: 0.06, uv: on('wood', 2.4), tint: [0.9, 0.8, 0.7] }); for (const q of [-1, 1]) { block('things', 0.24, 1.35, 0.30, M(m, q * 0.92, 0.80, -0.16, 0, 1, -0.16), { r: 0.05, uv: on('wood', 1.4), tint: [0.9, 0.8, 0.7] }); ball('gold', 0.13, M(m, q * 0.92, 1.52, -0.28), null, [10, 8]); } sun(M(m, 0, 1.86, -0.05, 0, 1, -0.16), 1.62, 64);
    const q = P(6.75, -7.65, -0.30), w = 1.55, cush = (s, t) => { const x = s * 2 - 1, z = 1 - t * 2, k = Math.max(Math.abs(x), Math.abs(z)), e = 0.90 + 0.10 * Math.cos(Math.min(Math.abs(x), Math.abs(z)) * 1.57), y = 0.30 * Math.pow(Math.max(0, 1 - Math.pow(k, 5)), 0.55); return new V3(x * w / 2 * e, y, z * w / 2 * e).applyMatrix4(q).toArray(); }; sheet('art', cush, 14, 14, w, w, { vert: true, uv: (s, t) => spot('cushion', s, t) }); use(at('inc-parts/votive.part'), M(q, 0, 0.275, -0.03, 0.55, 2.05));
  }
  { // south-west: a quipu, its knots the numbers of a province; a spindle, wool
    const m = P(-8.75, 5.75, 0.10), r = rng(31), C = [['cream', null], ['brown', null], ['red', null], ['maize', [0.95, 0.75, 0.45]], ['cream', [0.95, 0.85, 0.68]], ['red', [0.30, 0.75, 2.6]], ['black', [1.6, 1.3, 1.1]]]; pipe('brown', [[-1.55, 0.06, 0.18], [-0.9, 0.06, 0.02], [0, 0.06, -0.06], [0.9, 0.06, 0.0], [1.75, 0.06, 0.16], [2.25, 0.06, 0.02]], 0.060, m, { segs: 16, radial: 6, tint: [0.9, 0.7, 0.55] }); ball('red', 0.11, M(m, 2.3, 0.11, 0.0), null, [9, 7]);
    for (let i = 0; i < 17; i++) { const x = -1.40 + i * 0.185, l = 1.7 + 0.75 * r(), a = (i - 8) * 0.018 + 0.03 * (r() - 0.5), b = 0.05 * (r() - 0.5), z0 = 0.02 + 0.10 * Math.pow(Math.abs(i - 8) / 8, 2), W = (t) => [x + a * l * t + b * Math.sin(t * 7), 0.040, z0 + l * t], [f, t] = C[Math.floor(r() * C.length)]; pipe(f, [0, 0.25, 0.5, 0.75, 1].map(W), 0.030, m, { segs: 7, radial: 5, tint: t || undefined }); for (const k of [0.30 + 0.06 * r(), 0.36 + 0.06 * r(), 0.58 + 0.05 * r(), 0.82]) if (r() < 0.86) { const q = W(k); ball(f, 0.056, M(m, q[0], 0.055, q[2], 0, [1, 1, 1.35]), t, [6, 5]); } }
    const s = P(-6.35, 7.85, 1.05); pipe('wood', [[0, 0.20, -1.3], [0, 0.20, 1.2]], [0.045, 0.030], s, { segs: 2, radial: 7 }); turn('art', pf(0.03, -0.07).band('slip').c(0.21, 0, 0.3, 3).c(0.03, 0.07, 0.3, 3), 20, M(s, 0, 0.20, 0.92, 0, 1, Math.PI / 2)); made('wool', pf(0.03, -0.62).c(0.17, 0.02, 0.10, 4).c(0.03, 0.55, 0.12, 4), 14, M(s, 0, 0.20, 0.05, 0, 1, Math.PI / 2), { k: 1.4 }); pipe('wool', [[0.05, 0.22, -0.55], [0.45, 0.04, -0.9], [0.75, 0.03, -0.35], [0.62, 0.03, 0.4], [1.05, 0.03, 0.85]], 0.022, s, { segs: 16, radial: 4 });
    yarn('red', 0.42, P(-9.3, 8.25, 0.4).multiply(xf(0, 0.42, 0)), null); yarn('red', 0.34, P(-8.45, 8.35, 1.4).multiply(xf(0, 0.34, 0)), [0.32, 0.78, 2.8]); yarn('maize', 0.31, P(-9.0, 7.5, 2.4).multiply(xf(0, 0.31, 0)), [0.98, 0.78, 0.45]);
  }
  { // south-east: pipes of cane, and maize of four colours
    const m = P(8.55, 6.45, Math.PI - 0.62), N = 7, q = 0.27, B = T.zig, G = (e, v) => new V3(...v).applyMatrix4(e).toArray(), D = (e, v) => new V3(...v).transformDirection(e).toArray();
    for (const [lay, y] of [[0, 0.14], [1, 0.40]]) for (let i = 0; i < N; i++) { const l = (2.75 - i * 0.24) * (lay ? 0.94 : 1), r = 0.131, e = M(m, (3 - i) * q, y, -1.25 + l, 0, 1, -Math.PI / 2); turn('things', pf(0, 0).l(r * 0.90, 0).l(r, 0.03).l(r, l - 0.03).l(r * 0.94, l).l(r * 0.70, l).l(r * 0.66, l - 0.30).l(0, l - 0.30), 12, e, { tint: [1.02 - 0.05 * (i % 3), 0.80 + 0.03 * (i % 2), 0.46], uv: (t, c) => of('husk')(t * 2, 0.08 * i + c.d * 0.55) }); disc('black', r * 0.665, M(e, 0, l - 0.27, 0, 0, 1, -Math.PI / 2), [0.7, 0.5, 0.4], {}, 9); }
    for (const [z, a] of [[-0.72, 0.03], [-0.02, -0.10]]) { const e = M(m, 0, 0.27, z, a), hw = 0.965, hh = 0.285, w = 0.26, one = 2 * hh * B.h / (B.m * w) / B.n; strip('zig', G(e, [-hw, hh, w / 2]), D(e, [1, 0, 0]), D(e, [0, 0, -1]), hw * 2, w); for (const s of [-1, 1]) plane('art', G(e, [s * hw, -hh, s * w / 2]), D(e, [0, 0, -s]), D(e, [0, 1, 0]), w, hh * 2, { vert: true, uv: (a, b) => [b * one, B.v0 + (B.v1 - B.v0) * (s > 0 ? a : 1 - a)] }); }
    { const e = M(m, 0.42, 0.565, -0.72); ball('red', 0.085, M(e, 0, 0.03, 0, 0, [1.25, 0.8, 1]), null, [8, 6]); for (const [x, z] of [[0.30, 0.46], [-0.12, 0.60]]) lath('red', [[0, 0.03, 0], [x * 0.5, 0.055, z * 0.45], [x, 0.0, z]], [0.07, 0.11], 0.02, e, { across: [1, 0, -0.3], segs: 4 }); }
    pipe('red', [[0.95, 0.30, -0.72], [1.32, 0.06, -0.5], [1.5, 0.05, 0.3], [1.1, 0.05, 1.0], [0.95, 0.05, 1.7]], 0.045, m, { segs: 14, radial: 5 });
    const K = [[1, 1, 1], [0.34, 0.11, 0.22], [1.1, 1.3, 1.9], [0.85, 0.24, 0.13]]; [[7.05, 8.15, 1.30], [8.35, 8.30, 1.62], [6.55, 7.25, 0.95], [9.55, 7.95, 2.0]].forEach(([x, z, a], i) => cob(P(x, z, a).multiply(xf(0, 0.33, 0, 0, 0.95, Math.PI / 2)), K[i], {}, 20, [Math.PI, 3.9, 5.35, 0]));
  }
}
part('');

// ---- cloud that drifts between the city and the peak, and over the gorge --------------------------------------------------------------------------------
{
  const veil = (m, r, a0, a1, e0, e1, reps, off, k, dense, side) => { const n = 28, tint = [], shade = []; for (let j = 0; j <= 1; j++) for (let i = 0; i <= n; i++) { const s = i / n; tint.push(1.00 * k, 1.04 * k, 1.10 * k); shade.push(dense * step(0, 0.2, s) * step(1, 0.8, s)); } sheet(m, (s, t) => { const a = mix(a0, a1, s) * Math.PI / 180; return [Math.sin(a) * r, EYE + r * tan(mix(e0, e1, t)), -Math.cos(a) * r]; }, n, 1, 1, 1, { vert: true, side, uv: (s, t) => [s * reps + off, t], tint, shade }); };
  veil('mist', 236, -40, 52, -6.4, 9.6, 1.5, 0.10, 1.0, 0.44, 'n'); veil('haze', 250, -108, -26, -4.6, 11.0, 1.35, 0.55, 1.0, 0.34, 'n'); veil('haze', 170, 50, 166, -13.0, 4.0, 1.7, 0.3, 0.92, 0.34, 'e');
}

// ---- for the game ------------------------------------------------------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('inc-s/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`inc-s/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 82, wide: 1792 }); two('art', 'n', { tile: 1, sharp: 4, q: 64, wide: 768 }); two('art', 'r', { tile: 1, q: 74, wide: 512 });
colour('table', { sharp: 8, q: 82, wide: 1280 }); two('table', 'n', { sharp: 4, q: 58, wide: 640 }); two('table', 'r', { q: 76, wide: 256 });
for (const [n, c, w] of [['ashlar', 1024, 640], ['wall', 768, 512], ['pave', 768, 512], ['lawn', 768, 512]]) { colour(n, { tile: 1, sharp: 8, q: 78, wide: c }); two(n, 'n', { tile: 1, sharp: 4, q: 64, wide: w }); two(n, 'r', { tile: 1, q: 70, wide: 256 }); }
colour('thatch', { tile: 1, sharp: 8, q: 80 }); two('thatch', 'n', { tile: 1, sharp: 4, q: 68 }); two('thatch', 'r', { tile: 1, q: 72, wide: 128 });
colour('things', { q: 82 }); two('things', 'n', { q: 66, wide: 512 }); two('things', 'r', { q: 78, wide: 512 }); colour('cloth', { q: 80, wide: 1024 });
colour('leaf', { q: 80, wide: 1536 }); two('leaf', 'r', { q: 84, wide: 1536 }); two('mist', 'r', { tile: 1, q: 88 }); two('fall', 'r', { tile: 1, q: 86 });
const GAIN = 1.0;
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 90, wide: 2048 }], ['city-c', 'colour', { sharp: 8, q: 85, wide: 3072 }], ['peak-c', 'colour', { sharp: 4, q: 85, wide: 2688 }], ['east-c', 'colour', { q: 84 }], ['west-c', 'colour', { q: 84 }], ['cover-r', 'two', { q: 88 }], ['cover2-r', 'two', { q: 84, wide: 1536 }]]) pics[n] = Object.assign({ file: at('inc-view/' + n + '.png'), kind }, o);
// each sheet begins below the ground that hides its lower edge, runs out and stands up at the end; below its own lower edge its last clouds go on
const layer = (n, a, k, d, low) => ({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp || 0, on: [...(low ? [[d, EYE + d * tan(low)]] : []), [d, EYE + d * tan(FAR[n].f[2])], [560, EYE + 560 * tan(FAR[n].f[2])], [560, EYE + 560 * tan(FAR[n].f[3])]] });
module.exports = {
  lights, pivots, split: 1e6, apart: [],
  pack: {
    flames, steam, halos, simplify: { mats: { lawn: 0.02 }, parts: { ontable: 0.003 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-44, FL, -60], [44, 40, 44]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, aside: [], under: 10.6, bounds: { r: 16, y0: -4, y1: 13.5, tableS: 10.2, tableY: TOP, solid: [] },
      outdoor: true, vista: true, unseen: ['under'], fog: '#c8d6e4', fogDensity: 0, hemi: ['#d2e2f6', '#56683a'], lights: { hemi: 0.8, chand: 0, color: '#ffe0b4', fire: 1 }, glow: 1.0,
      key: { from: SUN.map((v) => v * 22), color: '#ffe6c2', power: 4.4 },
    },
    far: { eye: [0, EYE, 0], sun: SUN, low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [1, 0.84, 0.58], sheets: [layer('west', 'cover2-r', 1, 60, -30), layer('east', 'cover2-r', 0, 60, -30), layer('peak', 'cover-r', 1, 150, -24), layer('city', 'cover-r', 0, 110)] },
    birds: [{ from: [-90, 34, -210], go: [7.5, 0.25, 1.6], span: 330, n: 2, size: 3.0, tint: [0.09, 0.09, 0.10] }], moves,
  },
};
