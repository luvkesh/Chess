'use strict';
// The Tokyo Sky Garden: a garden on the roof of a tower, 205 metres above the city, in the blue hour of an evening in April. The
// table stands on a deck of cedar in the middle of a pond that ends in the air: north (-z) a vermilion gate stands in the water and
// frames Mount Fuji, and Tokyo Tower is lit beside it (painted, ./tokyo/far.py). In the east an arched bridge and bamboo lit from
// below, in the south a tea house with paper doors, in the west raked gravel and a shrine of the rice fox. 5.6 units are a metre.
// ../layout.js reads this; WORK lies in the folder that holds tok-s/ (surfaces.py), tok-view/ (../view.py), tok-parts/ (parts.py),
// lparts/ (../library/parts.py: the cat).
const path = require('path');
const L = require('../shapes.js');
const { mix, step, noise, through, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, TABLE, LEAF } = require('./tokyo/pictures.js');
const FAR = require('./tokyo/far.json');
const { THREE, TAU, add3, cross, nrm, rng, part, mat, geo, xf, mesh, sheet, plane, flat, outline, pf, sweep, turn, block, use, FLOORP, rect } = L;
const at = (f) => path.join(L.work, '..', f), V3 = THREE.Vector3;
const FL = -4.6, TOP = -0.46, WL = -5.5, LAND = -4.95;                    // the deck, the table's top, the water, the garden
const DX = 14, DZ = 12.6;                                                 // half the deck
const UP = [0, 1, 0], ON = (o, more) => Object.assign({}, o, more);
const lights = [], flames = [], steam = [], halos = [], pivots = {}, moves = [], MIRRORED = [];
const NAMES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'], sideOf = (x, z) => NAMES[((Math.round(Math.atan2(x, -z) / TAU * 8) % 8) + 8) % 8];
L.sides((x, y, z) => (Math.hypot(x, z) < 12 ? '' : sideOf(x, z)));
const GROUND = { side: 'ground' };

// ---- what things are made of ---------------------------------------------------------------------------------------
const worked = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o), carved = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r' }, o), CUT = (n, o) => ON({ c: n + '-c', r: n + '-r', rk: 'cut' }, o);
const PAPER = [1.30, 1.06, 0.84];
const DRAWN = {
  deck: [[0.150, 0.072, 0.031], worked('wood', { tint: [1.20, 1.16, 1.14], gloss: 1.2, bump: 1.1 })],
  wood: [[0.202, 0.094, 0.038], worked('wood', { tint: [0.92, 0.95, 1.0], gloss: 0.9 })],
  art: [[0.40, 0.20, 0.10], carved('art', { gloss: 1.0 })],
  paper: [[0.70, 0.48, 0.28], { kind: 'view', c: 'art-c', glow: PAPER }, { clear: true }],
  eye: [[0.1, 0.5, 0.6], { kind: 'view', c: 'art-c', glow: [0.16, 1.25, 2.1] }, { clear: true }],
  table: [[0.075, 0.057, 0.038], carved('table', { gloss: 0, open: 0.3, top: 1 })],
  things: [[0.412, 0.330, 0.257], carved('things', { gloss: 1.0, open: 0.3 })],
  moss: [[0.101, 0.156, 0.025], worked('moss', { gloss: 0.5 })],
  gravel: [[0.597, 0.561, 0.504], worked('gravel', { gloss: 0.6 })],
  roof: [[0.065, 0.080, 0.108], worked('roof', { gloss: 1.1 })],
  leaf: [[0.525, 0.345, 0.317], CUT('leaf', { rough: 0.74, gloss: 0.5, thin: 0.35 }), { sheet: true, cut: at('tok-s/leaf.cut') }],
  bloom: [[0.62, 0.42, 0.44], CUT('leaf', { rough: 0.74, gloss: 0.5, thin: 0.45, sway: 0.20 }), { sheet: true, cut: at('tok-s/leaf.cut') }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, on, lump, made, stick, pipe, lath } = stuffs(['granite', 'moss', 'bark', 'culm', 'cedar', 'verm', 'black', 'gold', 'paper', 'shell', 'steel', 'glaze', 'straw', 'indigo', 'copper', 'sweet'], 'things', { centred: true });
const PIX = 2048, V = (y) => 1 - y / PIX, T = {};
for (const [n, [y, h, m]] of Object.entries(BANDS)) { const e = ['gold', 'verm', 'black', 'cedar'].includes(n) ? 8 : 1.5; T[n] = { v0: V(y + h - e), v1: V(y + e), h: h - 2 * e, m, n: PIX / m }; }
L.trims({ w: 12, bands: T });
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PIX, V(y + 3 + (h - 6) * (1 - b))]; };
const picture = (name, o, u, v, w, h, opt) => plane((opt && opt.m) || 'art', o, u, v, w, h, ON({ uv: (s, t) => spot(name, s, t) }, opt));
// a run of a band on a flat board: from o, along u, its upper edge towards v
const strip = (band, o, u, v, w, h, opt) => { const B = T[band], k = Math.max(1, Math.round(w * B.h / (B.m * h))) / B.n, a = (opt && opt.u0) || 0; plane((opt && opt.m) || 'art', o, u, v, w, h, ON({ vert: true, nu: Math.max(1, Math.ceil(w / 3.2)), uv: (s, t) => [a + s * k, B.v0 + (B.v1 - B.v0) * t] }, opt)); };
let board = 0; const grain = (across, along, k) => [(((k === undefined ? board : k) % 4) + 0.07 + 0.86 * across) / 4, along / 6 + (k === undefined ? board : k) * 0.37];       // one board of the four on the picture of wood
// a squared timber from p to q, w wide along `side`, d thick; every 3 units its light is taken anew
function beam(p, q, w, d, o) {
  o = o || {}; const u = add3(q, p, -1), len = Math.hypot(...u), D = nrm(u), A = nrm(o.across || cross(Math.abs(D[1]) > 0.9 ? [0, 0, 1] : UP, D)), B = cross(D, A), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], skip = o.skip || ''; board++; const k0 = board;
  C.forEach((c, i) => { if (skip.includes(String(i))) return; const e = C[(i + 1) % 4], a = add3(add3(p, A, c[0] * w / 2), B, c[1] * d / 2), f = [e[0] - c[0], e[1] - c[1]], l = i % 2 ? d : w; plane(o.m || 'wood', a, add3(A.map((x) => x * f[0] / 2), B, f[1] / 2), D, l, len, ON({ vert: true, nv: Math.max(1, Math.ceil(len / 3.4)), uv: o.band ? (s, t) => [t * len / 9, mix(T[o.band].v0, T[o.band].v1, 0.1 + 0.8 * s)] : (s, t) => grain(s, t * len, k0) }, o)); });
  if (o.ends) for (const [e, g] of [[p, -1], [q, 1]]) plane(o.m || 'wood', add3(add3(e, A, -w / 2 * g), B, -d / 2), A.map((x) => x * g), B, w, d, ON({ vert: true, uv: o.band ? (s, t) => [0.3 + s * 0.05, mix(T[o.band].v0, T[o.band].v1, 0.2 + 0.6 * t)] : (s, t) => grain(s, t * d, k0) }, o));
}
const burn = (x, y, z, r, c) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, 0]);
const lit = (p, c, a, b) => lights.push([1, ...p, 0, ...c, ...a, ...b, 0]);                 // a glowing rectangle; it shines to where a x b points
const towards = (p, d, s) => new THREE.Matrix4().compose(new V3(...p), new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), new V3(...d).normalize()), new V3(s || 1, s || 1, s || 1));
const M = (m, x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r)), ball = (f, r, m, tint, n, S) => geo('things', new THREE.SphereGeometry(r, ...(n || [10, 7])), m, ON(lump(f, tint), S)), hoop = (f, r, w, m, tint, n, S) => geo('things', new THREE.TorusGeometry(r, w, ...(n || [5, 16])), m, ON(lump(f, tint), S));
const leafed = (n) => { const [X, Y, W, H] = LEAF[n]; return (u, v) => [(X + 3 + (W - 6) * u) / 2048, 1 - (Y + 3 + (H - 6) * (1 - v)) / 1024]; }, SEEN = {}; for (const n of Object.keys(LEAF)) SEEN[n] = leafed(n);
// a card of leaves: its middle c, r and u half its sides, n(corner) the way the light finds it
function card(name, c, r, u, n, o) {
  const f = SEEN[name], P = [], N = [], U = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = add3(add3(c, r, a), u, b); P.push(...p); N.push(...(typeof n === 'function' ? n(p) : n)); U.push(...f((a + 1) / 2, (b + 1) / 2)); }
  mesh((o && o.m) || 'leaf', P, N, U, [0, 1, 2, 0, 2, 3], null, o);
}
// a plant of crossed cards that stands at (x, y, z), w wide and h high
const tuft = (name, x, y, z, w, h, k, o, n) => { for (let i = 0; i < (n || 2); i++) { const a = k + i * Math.PI / (n || 2), c = [Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2]; card(name, [x, y + h / 2 - 0.05, z], c, [0, h / 2, 0], (p) => nrm([(p[0] - x) / w, 0.75, (p[2] - z) / w]), o); } };
// one that lies: petals, moss
const lying = (name, x, y, z, w, d, a, o) => { const c = Math.cos(a), s = Math.sin(a); card(name, [x, y, z], [c * w / 2, 0, s * w / 2], [s * d / 2, 0, -c * d / 2], UP, ON({ side: 'ground' }, o)); };

const along = (A, t) => { const n = A.length - 1, i = Math.min(n - 1, Math.floor(t * n + 1e-6)); return mix(A[i], A[i + 1], t * n - i); };       // a profile given by its heights, all the way t from 0 to 1

// ---- the deck, the pond's shore, the garden ----------------------------------------------------------------------------
{
  // boards from north to south; in the middle, under the table, their light need not be fine
  const run = (x, z) => [x / 5.2, -z / 5.2], bay = (x0, x1, z0, z1, k) => plane('deck', [x0, FL, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, ON(GROUND, { k, uv: (s, t) => run(mix(x0, x1, s), mix(z1, z0, t)) }));
  bay(-DX, DX, -DZ, -8.4, 0.9); bay(-DX, DX, 8.4, DZ, 0.9); bay(-DX, -9.4, -8.4, 8.4, 0.9); bay(9.4, DX, -8.4, 8.4, 0.9); bay(-9.4, 9.4, -8.4, 8.4, 0.3);
  sweep('art', rect(-DX, -DZ, DX, DZ), true, pf(-0.75, FL + 0.03).band('cedar').l(0, FL + 0.03).band('black').c(0.10, FL - 0.10, 0.3, 2).l(0.10, FL - 0.62).band('cedar').l(-0.4, FL - 0.62).l(-0.4, WL - 0.5), FLOORP(0), { side: 'ground', vert: true, every: 3.2, flip: true });
}
// The shore, from the north-west round by the south to the north-east; `out` is where the roof ends.
const SHORE = through([[-23.5, 0, -44], [-22.5, 0, -27], [-24.5, 0, -19], [-22, 0, -11], [-21.6, 0, -3], [-22.8, 0, 5], [-21, 0, 12], [-19.5, 0, 17.5], [-12, 0, 18.4], [-4, 0, 17.6], [4, 0, 18.0], [12, 0, 17.2], [19, 0, 15.6], [22.5, 0, 12.2], [28, 0, 11.6], [35, 0, 11.0], [39, 0, 6], [40, 0, -1], [38.5, 0, -8], [33, 0, -11.4], [27, 0, -12.2], [23, 0, -16], [22.2, 0, -23], [24.5, 0, -30], [24, 0, -44]]);
const EX = 47, EZ = 38, OUTER = (() => { const P = [[-EX, 0, -44], [-EX, 0, EZ], [EX, 0, EZ], [EX, 0, -44]], D = [EZ + 44, EX * 2, EZ + 44], S = D[0] + D[1] + D[2]; return (t) => { let l = t * S, i = 0; while (i < 2 && l > D[i]) l -= D[i++]; return P[i].map((x, j) => mix(x, P[i + 1][j], Math.min(1, l / D[i]))); }; })();
const outAt = (t) => OUTER(t < 0.36 ? t / 0.36 * 0.318 : t < 0.60 ? mix(0.318, 0.682, (t - 0.36) / 0.24) : mix(0.682, 1, (t - 0.60) / 0.40));
const height = (x, z) => LAND + 0.55 * (noise(x * 0.09 + 5, z * 0.09) - 0.42) + 0.9 * step(5.5, 0, Math.hypot(x + 33, z - 11)) + 0.7 * step(7, 0, Math.hypot(x - 33, z + 20));
{
  const rise = [0, 0.045, 0.10, 0.20, 0.42, 0.72, 1], hi = [WL - 0.8, WL + 0.18, -0.30, -0.06, 0, 0, 0], n = 88;
  const P = (s, t) => { const i = Math.min(5, Math.floor(t * 6 + 1e-6)), f = t * 6 - i, k = mix(rise[i], rise[i + 1], f), a = SHORE.p(s), b = outAt(s), x = mix(a[0], b[0], k), z = mix(a[2], b[2], k), g = height(x, z), y = (j) => (j < 2 ? hi[j] : g + hi[j]); return [x, mix(y(i), y(i + 1), f), z]; };
  sheet('moss', P, n, 6, 200, 16, { side: 'ground', k: 0.42, flip: true, uv: (s, t) => { const p = P(s, t); return [p[0] / 5.5, p[2] / 5.5]; } });
}
beam([-24.4, WL - 0.02, -43.8], [24.6, WL - 0.02, -43.8], 0.7, 0.14, { side: 'ground', m: 'art', band: 'black', across: [0, 0, 1] });
const ROCK = (i, x, y, z, s, a, S) => use(at(`tok-parts/${S && S.low ? 'stone' : 'rock'}${i}.part`), xf(x, y, z, a, s), S || {});
{ // boulders along the shore
  const r = rng(12); for (let i = 0; i < 46; i++) { const t = (i + 0.2 + 0.6 * r()) / 46, p = SHORE.p(t); if (t > 0.965 || t < 0.03 || (Math.abs(p[2] - 0) < 2.2 && p[0] < 0) || (Math.abs(p[0]) < 3 && p[2] > 0) || (p[0] > 22 && p[0] < 30 && p[2] > -13.5 && p[2] < 12.5)) continue; const k = r() < 0.22 ? 0 : 1 + Math.floor(r() * 3), s = (k ? 2.0 + 1.9 * r() : 2.3 + 0.8 * r()); ROCK(k, p[0] + (r() - 0.5) * 0.8, WL + (k ? 0.35 : 1.0) + 0.2 * r(), p[2] + (r() - 0.5) * 0.8, s, r() * 6, { side: 'ground', low: true }); }
}

// ---- gates of the shrine -------------------------------------------------------------------------------------------------
// a bowed timber across a gate: its middle at (0, y, 0) in m, `half` long, h high, d deep below and D above; its ends rise by `lift`
function bowed(m, half, y, h, d, D, lift, slant, bands, S, n) {
  const P = (x, e, z) => new V3(x, y + e + lift * Math.pow(Math.abs(x) / half, 2.6), z).applyMatrix4(m).toArray(), X = (s, t) => (s * 2 - 1) * (half + slant * t), N = n || 14, tint = bands.tint, V = (b, t) => mix(T[b].v0, T[b].v1, 0.1 + 0.8 * t);
  for (const q of [1, -1]) sheet('art', (s, t) => P(X(s, t) * q, h * t, q * mix(d, D, t) / 2), N, 1, 1, 1, ON(S, { vert: true, tint, uv: (s, t) => [s * half / 6, V(bands.front, t)] }));
  for (const [t, f] of [[1, true], [0, false]]) sheet('art', (s, e) => P(X(s, t), h * t, (e - 0.5) * (t ? D : d)), N, 1, 1, 1, ON(S, { vert: true, flip: f, uv: (s, e) => [s * half / 6, V(t ? bands.top : bands.front, e)] }));
  for (const q of [1, -1]) sheet('art', (s, t) => P(q * (half + slant * t), h * t, (0.5 - s) * q * mix(d, D, t)), 1, 1, 1, 1, ON(S, { vert: true, uv: (s, t) => [0.1 + s * 0.05, V(bands.end || bands.top, t)] }));
}
// half: from the middle to a pillar; H: the top of the lower beam, all measured from the pillars' feet
function torii(m, half, H, r, S, o) {
  o = o || {}; const lean = 0.035, n = o.n || 12, top = H * (o.ratio || 1.235), x1 = half - lean * top; for (const q of [-1, 1]) { const p = M(m, q * half, 0, 0, 0, 1, 0, q * lean); turn('art', pf(r * 1.18, 0).band('black').l(r * 1.18, o.foot || H * 0.13).band('verm').l(r * 1.02, (o.foot || H * 0.13) + 0.02).l(r * 0.88, top).band('black').l(r * 1.25, top + 0.02).l(r * 1.25, top + r * 0.42), n, p, S); }
  const w = r * 1.05; beam(new V3(-half - r * 2.3, H - r * 0.9, 0).applyMatrix4(m).toArray(), new V3(half + r * 2.3, H - r * 0.9, 0).applyMatrix4(m).toArray(), r * 1.8, w, ON(S, { m: 'art', band: 'verm', across: new V3(0, 1, 0).toArray(), ends: true }));
  for (const q of [-1, 1]) for (const e of [-1, 1]) stick('verm', r * 0.55, r * 0.5, w * 0.9, M(m, q * half - lean * q * H + e * r * 1.12, H + r * 0.10, 0), S);
  bowed(m, x1 + r * 3.3, top + r * 0.42, r * 1.35, r * 1.7, r * 1.7, r * 0.95, r * 0.25, { front: 'verm', top: 'verm', end: 'verm' }, S, o.seg); bowed(m, x1 + r * 3.9, top + r * 1.77, r * 1.15, r * 2.2, r * 2.5, r * 1.12, r * 0.45, { front: 'verm', top: 'black', end: 'black' }, S, o.seg); bowed(m, x1 + r * 4.15, top + r * 2.92, r * 0.42, r * 2.9, r * 2.5, r * 1.22, r * 0.12, { front: 'black', top: 'black', end: 'gold' }, S, o.seg);
  stick('verm', r * 1.2, top - H + r * 0.45, w * 0.8, M(m, 0, (top + H) / 2 + r * 0.2, 0), S);
  if (o.crest) for (const q of [1, -1]) { const h = (top - H) + r * 0.1, d = w / 2 + 0.16, w2 = h * 0.92; stick('black', w2 + 0.34, h + 0.34, 0.24, M(m, 0, (top + H) / 2 + r * 0.22, q * (d - 0.10)), S); const P = (x, y) => new V3(q * x, (top + H) / 2 + r * 0.22 + y, q * (d + 0.03)).applyMatrix4(m).toArray(); picture('crest', P(-w2 / 2, -h / 2), new V3(q, 0, 0).transformDirection(m).toArray(), UP, w2, h, ON(S, { vert: true, tint: [1.9, 1.8, 1.6] })); }
}
const TZ = -28, TH = 18.0, HALF = 8.6;
{
  const S = { side: 'n' }, m = xf(0, WL - 0.6, TZ); part('torii'); pivots.torii = [0, WL, TZ]; MIRRORED.push('torii');
  torii(m, HALF, TH, 0.84, {}, { n: 18, foot: 2.6, crest: true, seg: 22, ratio: 1.185 });
  // the smaller posts that hold it before and behind, as in the sea at Itsukushima
  for (const q of [-1, 1]) for (const e of [-1, 1]) { const x = q * (HALF - 0.1), z = e * 3.5; turn('art', pf(0.60, 0).band('black').l(0.60, 1.9).band('verm').l(0.50, 1.95).l(0.44, 7.6).band('black').l(0.62, 7.62).l(0.62, 7.9), 12, M(m, x, 0, z), {}); bowed(M(m, x, 0, z, Math.PI / 2), 1.05, 7.9, 0.34, 1.5, 1.2, 0.10, 0.08, { front: 'black', top: 'black', end: 'gold' }, {}, 4); }
  for (const q of [-1, 1]) for (const y of [3.4, 6.2]) beam(new V3(q * (HALF - 0.15), y, -4.6).applyMatrix4(m).toArray(), new V3(q * (HALF - 0.15), y, 4.6).applyMatrix4(m).toArray(), 0.42, 0.66, { m: 'art', band: 'verm', ends: true });
  // a rope of rice straw twisted for the gods, with white paper folded in lightning
  const x1 = HALF - 1.35, Y = (x) => TH - 1.80 - 0.30 * (1 - (x / x1) ** 2), th = (x) => 0.12 + 0.30 * Math.pow(Math.max(0, 1 - (x / x1) ** 2), 0.7); for (const k of [0, 1, 2]) pipe('straw', Array.from({ length: 33 }, (_, i) => { const x = mix(-x1, x1, i / 32), a = i * 1.15 + k * TAU / 3, r = th(x) * 0.62; return [x, Y(x) + Math.sin(a) * r, 0.62 + Math.cos(a) * r]; }), 0.22, m, { segs: 64, radial: 5 });
  for (const x of [-5.6, -2.7, 2.7, 5.6]) { let px = x, y = Y(x) - th(x) - 0.05; for (let i = 0; i < 4; i++) { const w = 0.44, h = 0.62, dx = i % 2 ? -0.24 : 0.24; for (const e of [1, -1]) sheet('things', (s, t) => new V3(px + e * (s - 0.5) * w - dx * (1 - t), y - h * (1 - t), 0.62 + 0.05 * (i % 2) + 0.02 * e).applyMatrix4(m).toArray(), 1, 1, 1, 1, { vert: true, tint: [1.15, 1.2, 1.3], uv: (s, t) => of('paper')(s * 0.4, t * 0.4) }); y -= h * 0.82; px -= dx; } pipe('straw', [[x + 0.5, Y(x + 0.5) - 0.3, 0.62], [x + 0.5, Y(x + 0.5) - 1.5, 0.66]], [0.05, 0.13], m, { segs: 2, radial: 5 }); }
  part(''); for (const q of [-1, 1]) for (const e of [-1, 1]) burn(q * (HALF - 1.5), WL + 0.5, TZ + e * 2.1, 0.42, [260, 172, 100]);
}

// ---- cherry trees ------------------------------------------------------------------------------------------------------------
// foot, where the crown's middle is, how wide and high it is; weeping: its boughs hang; name: a part of its own that the pond shows again
function cherry(foot, top, wide, high, seed, o) {
  o = o || {}; const r = rng(seed), S = o.name ? {} : { side: o.side || sideOf(foot[0], foot[2]) }, c = [foot[0] + top[0], foot[1] + top[1], foot[2] + top[2]], TWIG = [], dir = (v, k) => nrm([v[0] + (r() - 0.5) * k, v[1] + (r() - 0.5) * k * 0.7, v[2] + (r() - 0.5) * k]); if (o.name) { part(o.name); pivots[o.name] = [foot[0], WL, foot[2]]; if (o.mirror) MIRRORED.push(o.name); }
  const fork = add3(foot, [top[0] * 0.45, high * 0.34, top[2] * 0.45]), R0 = o.r || 0.95; pipe('bark', [add3(foot, [0, -1.2, 0]), add3(foot, [0.1, 0.3, 0]), add3(foot, [top[0] * 0.05 + 0.35, high * 0.12, top[2] * 0.05 - 0.25]), add3(foot, [top[0] * 0.30 - 0.2, high * 0.24, top[2] * 0.30 + 0.2]), fork], R0, null, ON(S, { segs: 10, radial: 9, radiusAt: (t) => (1.75 - 1.05 * Math.min(1, t * 2.6)) * (1 - 0.18 * t) }));
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + r(); pipe('bark', [add3(foot, [Math.cos(a) * 0.5, 0.85, Math.sin(a) * 0.5]), add3(foot, [Math.cos(a) * 1.25, 0.16, Math.sin(a) * 1.25]), add3(foot, [Math.cos(a) * 2.3, -0.25, Math.sin(a) * 2.3])], [0.42 * R0, 0.10], null, ON(S, { segs: 4, radial: 5 })); }
  const bough = (p, to, rad, depth) => { const d = add3(to, p, -1), l = Math.hypot(...d), side = nrm(cross(d, dir(UP, 1.5))), a = add3(add3(p, d, 0.34), side, l * 0.13 * (r() - 0.5) * 2), b = add3(add3(add3(p, d, 0.70), side, -l * 0.11 * (r() - 0.5) * 2), UP, (o.weeping ? 0.10 : 0.05) * l); pipe('bark', [p, a, b, to], [rad, rad * 0.55], null, ON(S, { segs: [7, 5, 3][depth], radial: [7, 5, 4][depth] })); return [p, a, b, to]; };
  const seat = (a, y, k) => [c[0] + Math.cos(a) * wide * k, c[1] + y * high * 0.33, c[2] + Math.sin(a) * wide * k], n0 = o.limbs || 5;
  for (let i = 0; i < n0; i++) {
    const a = (i + 0.35 * r()) / n0 * TAU + seed, e = seat(a, -0.35 + 0.5 * r(), 0.42 + 0.12 * r()), P = bough(add3(fork, [0, -0.25, 0]), e, R0 * 0.52, 0); for (let j = 0; j < 4; j++) { const b = a + (j - 1.5) * 0.52 + (r() - 0.5) * 0.3, y = (j % 2 ? 0.55 : -0.25) + 0.6 * (r() - 0.35), g = seat(b, y, 0.70 + 0.26 * r()), Q = bough(j < 2 ? P[2] : P[3], g, R0 * 0.27, 1); for (let k = 0; k < 3; k++) { const z = b + (k - 1) * 0.34 + (r() - 0.5) * 0.2, h = seat(z, y + (k === 1 ? 0.45 : -0.2) + 0.4 * (r() - 0.5), 0.86 + 0.24 * r()); const U = bough(k < 1 ? Q[2] : Q[3], h, R0 * 0.12, 2); TWIG.push(U[1], U[2], U[3]); } TWIG.push(Q[2]); } TWIG.push(P[3]);
  }
  for (let i = 0; i < 7; i++) { const a = r() * TAU, g = seat(a, 0.9 + 0.35 * r(), 0.30 * r()); const Q = bough(fork, g, R0 * 0.24, 1); TWIG.push(Q[2], Q[3]); }
  // blossom: cards about the twigs, lit as if the whole crown were one round thing
  const N = (p) => nrm([(p[0] - c[0]) / wide, (p[1] - c[1]) / high * 1.6 + 0.12, (p[2] - c[2]) / wide]), K = o.cards || 3; for (const t of TWIG) for (let i = 0; i < K; i++) {
    const q = add3(t, [(r() - 0.5) * 2.3, (r() - 0.35) * 1.7, (r() - 0.5) * 2.3]), out = dir(N(q), 1.5), s = (o.size || 1) * (1.45 + 0.75 * r()), a = nrm(cross(out, dir(UP, 1.2))), b = cross(out, a), tint = 0.90 + 0.18 * r(); card(r() < 0.55 ? 'full' : 'bloom', q, a.map((x) => x * s), b.map((x) => x * s), N, ON(S, { m: 'bloom', tint: [tint * 1.08, tint * (1.02 + 0.10 * r()), tint * 1.06] })); }
  if (o.weeping) for (const t of TWIG) if (r() < o.weeping && Math.hypot(t[0] - c[0], t[2] - c[2]) > wide * 0.5) { const l = 2.4 + 2.1 * r(), a = Math.atan2(t[2] - c[2], t[0] - c[0]) + Math.PI / 2 + (r() - 0.5) * 1.6, w = 1.25 + 0.3 * r(), n = (p) => nrm([(p[0] - c[0]) / wide, 0.15, (p[2] - c[2]) / wide]); card('bough', add3(t, [0, -l + 0.5, 0]), [Math.cos(a) * w, 0, Math.sin(a) * w], [0, l, 0], n, ON(S, { m: 'bloom', tint: [1.08, 1.06, 1.06] })); }
  if (o.name) part('');
  // petals lie under it; a lamp stands among the roots
  for (let i = 0; i < (o.fallen || 5); i++) { const a = r() * TAU, d = 1.6 + wide * 0.75 * r(), x = foot[0] + Math.cos(a) * d, z = foot[2] + Math.sin(a) * d, k = 4.2 + 2.6 * r(); if (Math.abs(x) < DX && Math.abs(z) < DZ) continue; lying('petals', x, inPond(x, z, 2.2) ? WL + 0.03 + 0.012 * r() : height(x, z) + 0.10 + 0.02 * i, z, k, k, r() * 6, { tint: [1.0, 0.86, 0.90] }); }
}
const inPond = (x, z, m) => { let best = 1e9, k = 0; for (let i = 0; i <= 120; i++) { const p = SHORE.p(i / 120), d = Math.hypot(p[0] - x, p[2] - z); if (d < best) { best = d; k = i; } } const p = SHORE.p(k / 120), q = SHORE.d(k / 120), s = (x - p[0]) * q[2] - (z - p[2]) * q[0]; return s > 0 && best > (m || 0); };
const ground = (x, z) => height(x, z) - 0.05;
cherry([-28.5, height(-28.5, -24.5), -24.5], [2.4, 15.4, 0.5], 9.2, 8.6, 3, { side: 'nw', limbs: 6, fallen: 9 });
cherry([28.8, height(28.8, -25.5), -25.5], [-1.0, 16.2, 0.6], 9.4, 8.2, 8, { side: 'ne', limbs: 6, weeping: 0.62, fallen: 9 });
cherry([-37, height(-37, 21), 21], [1.5, 14.0, -1.0], 8.6, 8.0, 14, { side: 'sw', limbs: 5 });
cherry([34.5, height(34.5, 25), 25], [-1.5, 14.6, -1.0], 8.8, 8.2, 21, { side: 'se', limbs: 5 });
for (const [x, z, k] of [[-27.0, -21.0, 1], [-30.5, -22.5, 0.8], [27.0, -21.8, 1], [31.5, -23.0, 0.8], [-34.6, 18.0, 0.9], [-39, 18.5, 0.7], [32.0, 22.2, 0.9], [36.5, 22.2, 0.7]]) { const y = height(x, z) + 1.0; burn(x, y, z, 0.55, [470 * k, 345 * k, 290 * k]); made('black', pf(0.28, -0.85).c(0.96, -0.22, -0.2, 3).l(0.90, -0.22).c(0.02, -0.60, 0.2, 2), 12, xf(x, y, z), { side: sideOf(x, z) }); }
{ // petals that drift on the pond, thickest where the wind leaves them
  const r = rng(40); for (const [x, z, k] of [[-18, -18, 5], [-12, -29, 5], [16, -20, 5], [13, -29, 5], [19, -28, 6], [-19, -8, 4.5], [-17.6, 3, 4], [18, 8, 5], [21, 0, 4.5], [32, -4, 5], [35, 4, 5], [8, 15.4, 4], [-15, 15.2, 4.4], [0, -20, 4.2], [-5.5, -24, 4.5], [5, -31, 5]]) lying('petals', x, WL + 0.035 + 0.01 * r(), z, k * (0.9 + 0.3 * r()), k * (0.8 + 0.3 * r()), r() * 6);
  for (const [x, z, k] of [[-12.4, -10.6, 3.0], [11.9, 10.9, 3.2], [12.6, -4, 2.4], [-12.2, 9.2, 2.8]]) lying('petals', x, FL + 0.03, z, k, k, r() * 6, { tint: [0.95, 0.95, 0.95] });
}

// ---- lanterns ------------------------------------------------------------------------------------------------------------------
// of paper: its upper rim hangs at (x, y, z); band: white or red, w: how big; its light
function lantern(x, y, z, band, w, o, light) {
  o = o || {}; const h = 2.42 * w, r = 0.78 * w, B = T[band], m = xf(x, y - h, z, o.turn || 0), P = pf(r * 0.55, 0).c(r, h * 0.28, 0.12, 3).c(r, h * 0.72, 0.03, 3).c(r * 0.55, h, 0.12, 3); let len = 0; { const R = L.profRows(P); len = R.len || R[R.length - 1].d; }
  turn('paper', P, 14, m, ON(o.S, { uv: (t, q) => [t * 512 / PIX, mix(B.v0, B.v1, 0.075 + 0.85 * q.d / len)] }));
  for (const [y0, y1] of [[-0.13 * w, 0.05 * w], [h - 0.05 * w, h + 0.13 * w]]) made('black', pf(r * 0.50, y0).l(r * 0.62, y0 + 0.02).l(r * 0.62, y1 - 0.02).l(r * 0.40, y1), 12, m, o.S); if (!o.plain) { pipe('verm', [[0, -0.1 * w, 0], [0, -0.75 * w, 0]], [0.035 * w, 0.075 * w], m, ON(o.S, { segs: 1, radial: 5 })); pipe('steel', [[0, h + 0.1 * w, 0], [0, h + (o.cord || 0.45), 0]], 0.03, m, ON(o.S, { segs: 1, radial: 3 })); }
  const k = light === undefined ? 1 : light; if (k) burn(x, y - h / 2, z, r * 0.95, (band === 'red' ? [250, 78, 33] : [240, 170, 98]).map((v) => v * k)); halos.push([x, y - h / 2, z, 3.4 * w, ...(band === 'red' ? [0.115, 0.032, 0.012] : [0.105, 0.066, 0.034]), o.part || '']);
}
const ASIDE = [];
for (const q of [-1, 1]) { // two cords of lanterns beside the deck, between four posts that stand in the water
  const X = q * 16.6, Y0 = 9.4, n = 7, sag = (t) => Y0 - 1.5 * (1 - (2 * t - 1) ** 2), Z = (t) => mix(-13.4, 13.4, t), name = q > 0 ? 'cordeast' : 'cordwest'; part(name); ASIDE.push(name);
  pipe('steel', Array.from({ length: 15 }, (_, i) => [X, sag(i / 14), Z(i / 14)]), 0.045, null, { segs: 28, radial: 3, tint: [0.25, 0.25, 0.28] });
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; lantern(X, sag(t) - 0.35, Z(t), i % 2 ? 'red' : 'white', 0.86, { turn: q * 1.2 + i, part: name, cord: 0.36 }); }
  for (const e of [-1, 1]) { const z = e * 13.4; for (const [f, P] of [['black', pf(0.34, WL - 0.6).l(0.34, WL + 0.9)], ['gold', pf(0.34, WL + 0.9).l(0.38, WL + 0.94).l(0.37, WL + 1.12)], ['black', pf(0.33, WL + 1.12).l(0.23, Y0 - 0.1)], ['gold', pf(0.23, Y0 - 0.1).l(0.30, Y0).l(0.30, Y0 + 0.14)], ['black', pf(0.30, Y0 + 0.14).c(0.05, Y0 + 0.62, 0.32, 3)]]) made(f, P, 10, xf(X, 0, z)); pipe('black', [[X, Y0 - 0.55, z], [X, Y0 - 0.32, z - e * 0.7], [X, sag(e > 0 ? 1 : 0) - 0.02, z - e * 0.05]], 0.07, null, { segs: 6, radial: 5 }); }
  part('');
}
// four lamps of paper and black laths stand at the deck's corners
for (const [x, z] of [[-12.3, -11.0], [12.3, -11.0], [-12.3, 11.0], [12.3, 11.0]]) {
  const S = { side: sideOf(x, z) }, w = 1.5, h = 2.5, y = FL + 0.35, B = T.kumiko; for (const [ux, uz] of [[1, 0], [0, -1], [-1, 0], [0, 1]]) { const n = [-uz, ux].map((v) => -v); plane('paper', [x - ux * w / 2 - n[0] * 0 + (uz ? Math.sign(-uz) * w / 2 : 0), y, z - uz * w / 2 + (ux ? Math.sign(ux) * w / 2 : 0)], [ux, 0, uz], UP, w, h, { side: 'ground', vert: true, uv: (s, t) => [s * 160 / PIX, mix(B.v0, B.v1, t)] }); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) stick('black', 0.15, h + 0.75, 0.15, xf(x + a * w / 2, y + h / 2 - 0.02, z + b * w / 2), S); stick('black', w + 0.5, 0.16, w + 0.5, xf(x, y + h + 0.12, z), S); stick('black', w + 0.12, 0.10, w + 0.12, xf(x, y - 0.04, z), S);
  burn(x, y + h * 0.55, z, 0.66, [185, 124, 68]); halos.push([x, y + h / 2, z, 3.6, 0.075, 0.046, 0.023, '']);
}
// stone lanterns: hexagons turned from one profile; `legs`: the kind that looks at the snow, on three bowed feet
function stone(x, y, z, k, legs, S, turned) {
  const m = xf(x, y, z, turned || 0, k), G = { tint: [0.80, 0.80, 0.82] }, hex = (P, mx, o) => made('granite', P, 6, mx || m, ON(ON(S, G), o)); let b = 0;
  if (legs) { for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU, c = Math.cos(a), d = Math.sin(a); lath('granite', [[c * 1.75, -0.4, d * 1.75], [c * 1.80, 0.5, d * 1.80], [c * 1.35, 1.25, d * 1.35], [c * 0.55, 1.60, d * 0.55]], [0.52, 0.72], [0.42, 0.50], m, ON(S, { across: [-d, 0, c], segs: 6, tint: G.tint })); } b = 1.45; hex(pf(0.6, b).l(1.55, b + 0.12).l(1.62, b + 0.42).l(1.05, b + 0.55).l(0, b + 0.55)); b += 0.55; }
  else { hex(pf(1.5, -0.4).l(1.5, 0.35).l(1.15, 0.75).l(0.62, 0.95).c(0.54, 2.4, 0.03, 2).l(0.70, 2.5).l(0.70, 2.75).l(0.54, 2.85).l(0.56, 4.3).l(1.25, 4.75).l(1.30, 5.10).l(0.95, 5.20).l(0, 5.20)); b = 5.2; }
  const w = legs ? 0.86 : 0.78, h = legs ? 1.05 : 1.25; for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * TAU, c = Math.cos(a), d = Math.sin(a), e = w * Math.cos(Math.PI / 6), o = new V3(c * (e - 0.05) + d * w * 0.34, b + 0.16, d * (e - 0.05) - c * w * 0.34).applyMatrix4(m).toArray(), B = T.kumiko; plane('paper', o, new V3(-d, 0, c).transformDirection(m).toArray(), UP, w * 0.68 * k, (h - 0.32) * k, ON(S, { vert: true, flip: true, uv: (s, t) => [(0.02 + s * 0.96) * 80 / PIX, mix(B.v0, B.v1, 0.01 + 0.48 * t)] })); const q = (i / 6) * TAU; stick('granite', 0.26, h, 0.26, M(m, Math.cos(q) * w * 0.94, b + h / 2, Math.sin(q) * w * 0.94, -q), ON(S, G)); for (const v of [0.08, h - 0.08]) stick('granite', w * 0.95, 0.18, 0.18, M(m, c * e, b + v, d * e, -a + Math.PI / 2), ON(S, G)); }
  b += h; const R = legs ? 2.55 : 1.75; hex(pf(0.7, b).l(R * 0.96, b + 0.02).l(R, b + 0.24).c(0.42, b + (legs ? 1.05 : 1.15), -0.13, 4).l(0.30, b + (legs ? 1.10 : 1.20)), m); made('granite', pf(0.28, b + 1.08).l(0.36, b + 1.18).l(0.24, b + 1.26).c(0.33, b + 1.55, 0.35, 3).c(0.02, b + 1.98, 0.05, 3), 9, m, ON(S, G));
  if (legs) for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4, d = R * 0.55; geo('things', new THREE.SphereGeometry(0.62, 8, 5), M(m, Math.cos(a) * d, b + 0.42, Math.sin(a) * d, 0, [1, 0.32, 1]), ON(S, lump('moss', [0.85, 0.9, 0.8]))); }
  const p = new V3(0, b - h * 0.45, 0).applyMatrix4(m); burn(p.x, p.y, p.z, 0.44 * k, [210, 135, 66]); halos.push([p.x, p.y, p.z, 3.2 * k, 0.085, 0.052, 0.024, '']);
}
{ const S = { side: 'n' }; part('torii'); use(at('tok-parts/rock2.part'), xf(-13.6, WL + 0.15, -21.5, 0.5, [4.9, 4.2, 4.6]), {}); use(at('tok-parts/rock1.part'), xf(-16.4, WL + 0.3, -19.7, 2.2, 2.6), {}); stone(-13.6, WL + 1.0, -21.5, 0.92, true, {}, 0.3); part('');
  part('torii'); use(at('tok-parts/rock2.part'), xf(14.6, WL + 0.10, -22.4, 2.4, [4.2, 4.0, 4.4]), {}); use(at('tok-parts/rock0.part'), xf(17.2, WL + 0.9, -24.0, 1.1, 2.3), {}); use(at('tok-parts/rock3.part'), xf(12.4, WL + 0.2, -20.6, 0.4, 2.1), {}); stone(14.6, WL + 0.9, -22.4, 0.86, false, {}, 0.2); part(''); void S;
  for (const [x, z] of [[-11.8, -20.2], [16.6, -20.6]]) tuft('iris', x, WL - 0.1, z, 3.0, 2.5, x, { side: sideOf(x, z) }); }

// ---- south: the tea house --------------------------------------------------------------------------------------------------------
{
  const S = { side: 's' }, FT = -3.25, WT = 13.4, Z0 = 20.6, Z1 = 23.2, Z2 = 32.5, BAY = WT / 4, DH = 5.2, EAVE = 3.55, k0 = { side: 's' };
  // veranda, its edge, its posts on stones; a broad stone to step up by
  plane('wood', [-WT - 0.4, FT, Z1], [1, 0, 0], [0, 0, -1], WT * 2 + 0.8, Z1 - Z0, ON(S, { k: 0.8, uv: (s, t) => [t * (Z1 - Z0) / 6, s * (WT * 2 + 0.8) / 6] })); beam([WT + 0.4, FT - 0.26, Z0 + 0.12], [-WT - 0.4, FT - 0.26, Z0 + 0.12], 0.26, 0.5, ON(k0, { across: [0, 0, 1], ends: true }));
  for (let i = 0; i < 5; i++) { const x = mix(WT, -WT, i / 4); stick('cedar', 0.40, 1.7, 0.40, xf(x, FT - 1.0, Z0 + 0.3), S); ROCK(3, x, LAND + 0.05, Z0 + 0.3, 1.25, i, ON(S, { low: true })); } plane('things', [WT, LAND - 0.3, Z0 + 1.1], [-1, 0, 0], UP, WT * 2, 1.5, ON(S, { vert: true, nu: 6, tint: [0.10, 0.08, 0.07], uv: (s, t) => of('cedar')(s * 6, t) }));
  use(at('tok-parts/rock2.part'), xf(-3.3, LAND + 0.55, 19.2, 0.1, [4.2, 2.7, 1.9]), S);
  // posts, the beams between them, the paper doors
  for (let i = 0; i <= 4; i++) { const x = mix(WT, -WT, i / 4); beam([x, FT, Z1], [x, EAVE + 0.4, Z1], 0.44, 0.44, S); if (i !== 2) beam([x, FT, Z0 + 0.35], [x, EAVE - 0.25, Z0 + 0.35], 0.34, 0.34, S); }
  for (const [y, h] of [[FT + DH + 0.13, 0.30], [EAVE + 0.15, 0.42]]) beam([WT, y, Z1 - 0.02], [-WT, y, Z1 - 0.02], 0.36, h, ON(S, { across: [0, 0, 1] })); beam([WT + 1.2, EAVE - 0.35, Z0 + 0.35], [-WT - 1.2, EAVE - 0.35, Z0 + 0.35], 0.36, 0.46, ON(S, { across: [0, 0, 1], ends: true }));
  for (let i = 0; i < 8; i++) { if (i === 4 || i === 5) continue; const x = WT - i * BAY; picture('door' + [0, 1, 2, 3, 4, 4, 5, 6][i], [x - 0.02, FT, Z1 - (i % 2 ? 0.02 : 0.14)], [-1, 0, 0], UP, BAY - 0.04, DH, ON(S, { m: 'paper', vert: true })); }
  { const B = T.kumiko, y = FT + DH + 0.30, h = EAVE - 0.06 - y; plane('paper', [WT, y, Z1 + 0.02], [-1, 0, 0], UP, WT * 2, h, ON(S, { vert: true, uv: (s, t) => [s * 14 * 160 / PIX, mix(B.v0, B.v1, 0.02 + 0.5 * t)] })); }
  lit([WT, FT + 1.1, Z1 - 0.2], [4.2, 2.7, 1.35], [0, DH - 1.1, 0], [-WT, 0, 0]); lit([-BAY * 2, FT + 1.1, Z1 - 0.2], [4.2, 2.7, 1.35], [0, DH - 1.1, 0], [-BAY * 2, 0, 0]);
  { // a curtain with blossoms over the open bays
    const x0 = 0, w = BAY * 2, h = 1.95, y1 = FT + DH; for (let i = 0; i < 4; i++) sheet('art', (s, t) => [x0 - (i + mix(0.02, 0.98, s)) * w / 4, y1 - h * (1 - t), Z1 - 0.30 - 0.07 * Math.sin((i + s) * 9) * (1 - t)], 5, 2, 1, 1, ON(S, { vert: true, uv: (s, t) => spot('noren', (0.17 + ((i % 3) + s) * 1 - 0.17) / 3, t) })); pipe('culm', [[x0 + 0.2, y1 + 0.02, Z1 - 0.30], [x0 - w - 0.2, y1 + 0.02, Z1 - 0.30]], 0.07, null, ON(S, { segs: 1, radial: 5 }));
  }
  // the room behind them: straw mats, a gilt screen, a paper lamp, a kettle on its brazier
  const X0 = 2.4, X1 = -9.2, W = X0 - X1; plane('things', [X1, FT + 0.02, Z2], [1, 0, 0], [0, 0, -1], W, Z2 - Z1, ON(S, { vert: true, nu: 5, nv: 4, tint: [0.80, 0.86, 0.60], uv: (s, t) => of('straw')(s * 9, t * 7) })); for (let i = 1; i < 4; i++) stick('indigo', 0.13, 0.03, Z2 - Z1, xf(X1 + W * i / 4, FT + 0.03, (Z1 + Z2) / 2), S);
  plane('things', [X0, FT, Z2], [-1, 0, 0], UP, W, 7, ON(S, { vert: true, nu: 5, nv: 3, tint: [0.80, 0.62, 0.40], uv: (s, t) => of('paper')(s * 3, t * 2) })); for (const [x, u, z] of [[X0, 1, Z1], [X1, -1, Z2]]) plane('things', [x, FT, z], [0, 0, u], UP, Z2 - Z1, 7, ON(S, { vert: true, nu: 4, nv: 3, tint: [0.80, 0.62, 0.40], uv: (s, t) => of('paper')(s * 3, t * 2) }));
  { const w = 9.4, h = 4.05, z = 30.4, x0 = 1.2; for (let i = 0; i < 6; i++) { const p = (j) => [x0 - (j / 6) * w, FT + 0.05, z + (j % 2 ? -0.62 : 0.10)], a = p(i), b = p(i + 1), d = add3(b, a, -1), l = Math.hypot(...d); plane('art', a, nrm(d), UP, l, h, ON(S, { vert: true, nv: 3, nu: 2, uv: (s, t) => spot('screen', (i + s) / 6, t) })); } }
  { const x = -7.6, z = 28.4, B = T.kumiko; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), d = Math.sin(a), n = [d, 0, -c]; plane('paper', add3(add3([x, FT + 0.35, z], [c, 0, d], -0.6), n, 0.6), [c, 0, d], UP, 1.2, 2.0, ON(S, { vert: true, flip: false, uv: (s, t) => [s * 120 / PIX, mix(B.v0, B.v1, t * 0.98)] })); } burn(x, FT + 1.5, z, 0.62, [88, 55, 28]); burn(-2.6, 2.4, 27.6, 0.6, [80, 50, 26]); }
  made('black', pf(0.9, FT + 0.05).l(0.95, FT + 0.8).l(0.8, FT + 0.85).l(0, FT + 0.7), 16, xf(-1.6, 0, 27.0), S); made('black', pf(0.02, 0).c(0.75, 0.45, 0.22, 4).c(0.42, 0.98, 0.24, 4).l(0.44, 1.02).c(0, 1.16, 0.2, 2), 18, xf(-1.6, FT + 0.8, 27.0), ON(S, { tint: [3.0, 2.6, 2.4] })); steam.push({ at: [-1.6, FT + 1.95, 27.0], w: 1.0, h: 2.6 });
  // the roof: tiles from curved eaves to the ridge
  const EX2 = WT + 3.3, ZE = 18.9, ZR = 28.0, ZB = 2 * ZR - ZE, RX = 9.0, RY = 9.6, pr = (t) => Math.pow(t, 1.28), up = (x, t) => 0.95 * Math.pow(Math.abs(x) / EX2, 4) * (1 - t) ** 2, Y = (x, t) => mix(EAVE, RY, pr(t)) + up(x, t), LEN = 11.4;
  const slope = (fx, w, n) => sheet('roof', fx, n, 8, w, LEN, ON(S, { k: 0.7, uv: (s, t) => { const p = fx(s, t); return [(w > 20 ? p[0] : p[2]) / 4.6, t * LEN / 6.4]; } }));
  slope((s, t) => { const x = mix(EX2, -EX2, s) * mix(1, RX / EX2, t); return [x, Y(mix(EX2, -EX2, s), t), mix(ZE, ZR, t)]; }, EX2 * 2, 20); slope((s, t) => { const x = mix(-EX2, EX2, s) * mix(1, RX / EX2, t); return [x, Y(mix(EX2, -EX2, s), t), mix(ZB, ZR, t)]; }, EX2 * 2, 10);
  for (const q of [-1, 1]) slope((s, t) => { const z = mix(ZE, ZB, q > 0 ? 1 - s : s); return [q * mix(EX2, RX, t), mix(EAVE, RY, pr(t)) + 0.95 * Math.pow(Math.abs(z - ZR) / (ZR - ZE), 4) * (1 - t) ** 2, mix(z, ZR, t)]; }, (ZB - ZE), 8);
  const G = { tint: [0.40, 0.45, 0.55] }; for (const q of [-1, 1]) for (const [z, d] of [[ZE, 1], [ZB, -1]]) pipe('granite', Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [q * mix(EX2 + 0.1, RX, t), Y(EX2, t) + 0.20, mix(z - d * 0.1, ZR, t)]; }), 0.30, null, ON(ON(S, G), { segs: 12, radial: 6 }));
  stick('granite', RX * 2 + 0.8, 0.9, 0.62, xf(0, RY + 0.42, ZR), ON(S, G)); pipe('granite', [[-RX - 0.7, RY + 0.95, ZR], [RX + 0.7, RY + 0.95, ZR]], 0.30, null, ON(ON(S, G), { segs: 1, radial: 8 })); for (const q of [-1, 1]) { stick('granite', 0.5, 1.7, 1.15, xf(q * (RX + 0.6), RY + 0.72, ZR), ON(S, G)); pipe('granite', [[q * (RX + 0.6), RY + 1.4, ZR], [q * (RX + 1.0), RY + 2.0, ZR], [q * (RX + 0.7), RY + 2.6, ZR]], [0.32, 0.08], null, ON(ON(S, G), { segs: 5, radial: 6 })); }
  // round tile ends along the eaves, the board under them, the boards of the ceiling
  for (let i = 0; i < 45; i++) { const x = mix(EX2 - 0.2, -EX2 + 0.2, i / 44); geo('things', new THREE.CircleGeometry(0.235, 9).rotateY(Math.PI), xf(x, Y(x, 0) + 0.04, ZE - 0.05), ON(S, lump('granite', [0.42, 0.46, 0.55]))); }
  sheet('art', (s, t) => { const x = mix(EX2, -EX2, s); return [x, Y(x, 0) - 0.42 + 0.40 * t, ZE + 0.06]; }, 16, 1, 1, 1, ON(S, { vert: true, uv: (s, t) => [s * 4, mix(T.cedar.v0, T.cedar.v1, t)] })); sheet('wood', (s, t) => { const x = mix(EX2, -EX2, s); return [x, mix(Y(x, 0) - 0.40, EAVE + 0.1, t), mix(ZE + 0.06, Z1, t)]; }, 12, 2, 1, 1, ON(S, { vert: true, flip: true, uv: (s, t) => [t * 0.75, s * 6] }));
  for (let i = 0; i < 4; i++) { const x = [10.05, 3.35, -3.35, -10.05][i]; lantern(x, 2.75, 19.9, i % 2 ? 'white' : 'red', 0.92, { S, turn: Math.PI / 4 + 2.36 + i * 0.1 - 0.0, cord: 0.55 }, 0.8); }
  // walls to the sides and behind: plaster between posts
  for (const q of [-1, 1]) { plane('things', [q * WT, LAND - 0.2, q > 0 ? Z2 + 2 : Z1], [0, 0, -q], UP, Z2 + 2 - Z1, EAVE + 1.2 - LAND, ON({ side: q > 0 ? 'se' : 'sw' }, { vert: true, nu: 4, nv: 3, tint: [0.85, 0.72, 0.52], uv: (s, t) => of('paper')(s * 3, t * 2) })); for (const z of [Z1 + 0.1, (Z1 + Z2) / 2 + 1, Z2 + 1.9]) beam([q * (WT + 0.05), LAND - 0.2, z], [q * (WT + 0.05), EAVE + 0.9, z], 0.42, 0.42, { side: q > 0 ? 'se' : 'sw' }); beam([q * (WT + 0.05), FT + 2.4, Z1], [q * (WT + 0.05), FT + 2.4, Z2 + 2], 0.3, 0.3, { side: q > 0 ? 'se' : 'sw' }); }
  // the cat of the house sleeps on a cushion
  { const m = xf(6.4, FT, 21.7, Math.PI + 0.35); block('things', 2.7, 0.42, 2.2, M(m, 0, 0.22, 0.1), ON(S, { r: 0.18, tint: [0.62, 0.08, 0.06], uv: of('paper', 0.4) })); use(at('lparts/cat.part'), M(m, 0, 0.42, 0, 0, 1.12), ON(S, { shift: [-3, 0], tint: [0.95, 0.60, 0.36] })); }
}
// stepping stones over the pond, from the deck to the tea house
for (const [x, z, s, a] of [[-1.7, 13.9, 2.5, 0.3], [-3.7, 15.6, 2.4, 1.6], [-2.4, 17.6, 2.5, 2.7]]) use(at('tok-parts/rock2.part'), xf(x, WL + 0.38, z, a, [s, s * 1.05, s * 0.86]), GROUND);

// ---- east: the arched bridge, the gardener on it, bamboo ----------------------------------------------------------------------------
const BX = 26.5, BL = 11.2, arch = (z) => -4.55 + 3.5 * Math.pow(Math.max(0, 1 - (z / BL) ** 2), 0.92);
{
  const S = {}; part('bridge'); pivots.bridge = [BX, WL, 0]; MIRRORED.push('bridge'); const HW = 2.3, Z = (s) => (s * 2 - 1) * BL, seg = 26;
  part(''); sheet('wood', (s, t) => [BX - HW + t * HW * 2, arch(Z(s)), Z(s)], seg, 1, 1, 1, { side: 'e', vert: true, flip: false, tint: [0.80, 0.80, 0.82], uv: (s, t) => [s * BL * 2.5 / 6, t * HW * 2 / 6] }); part('bridge');
  for (const q of [-1, 1]) {
    const x = BX + q * HW, side = (y0, y1, d, band, k) => { for (const e of [1, -1]) sheet('art', (s, t) => { const z = Z(e * q > 0 ? 1 - s : s); return [x + e * d, arch(z) + mix(y0, y1, t), z]; }, seg, 1, 1, 1, { vert: true, uv: (s, t) => [s * 2.5, mix(T[band].v0, T[band].v1, 0.1 + 0.8 * t)] }); for (const y of [y1, y0]) sheet('art', (s, t) => { const z = Z(s); return [x + (t - 0.5) * 2 * d * (q < 0 ? 1 : -1), arch(z) + y, z]; }, seg, 1, 1, 1, { vert: true, flip: y === y0 ? q > 0 : q < 0, uv: (s, t) => [s * 2.5, mix(T[band].v0, T[band].v1, 0.1 + 0.8 * t)] }); void k; };
    side(-0.62, 0.14, 0.20, 'verm'); side(1.28, 1.46, 0.10, 'verm'); side(2.26, 2.52, 0.16, 'verm');
    for (const z of [-10.7, -7.2, -3.6, 0, 3.6, 7.2, 10.7]) { const y = arch(z), big = Math.abs(z) > 10; turn('art', pf(big ? 0.34 : 0.26, -0.9).band('verm').l(big ? 0.34 : 0.26, big ? 2.95 : 2.55).band('gold').l((big ? 0.34 : 0.26) + 0.05, big ? 3.0 : 2.6).l((big ? 0.34 : 0.26) + 0.05, big ? 3.18 : 2.75), 9, xf(x, y, z), S); made('black', pf(0.30, 0).c(0.42, 0.34, 0.25, 3).c(0.24, 0.62, 0.1, 2).c(0.02, 1.05, -0.12, 3), 9, xf(x, y + (big ? 3.18 : 2.75), z, 0, big ? 1.1 : 0.85), S); }
    for (const z of [-7.2, 0, 7.2]) stick('verm', 0.5, 4.6, 0.5, xf(x - q * 0.5, arch(z) - 2.7, z), S);
  }
  for (const z of [-7.2, 0, 7.2]) beam([BX - HW + 0.2, arch(z) - 1.5, z], [BX + HW - 0.2, arch(z) - 1.5, z], 0.4, 0.5, { m: 'art', band: 'verm' }); part('');
}
{ // the gardener: one of the robots, in a workman's coat and a straw hat, sweeps petals from the bridge
  const gz = 1.6, gy = arch(gz) + 0.02, m = xf(BX - 0.35, gy, gz, -Math.PI / 2 + 0.35, 1.12), white = [1.0, 1.0, 1.0]; part('gardener'); pivots.gardener = [BX - 0.35, gy, gz];
  for (const q of [-1, 1]) { const f = M(m, q * 0.42, 0, 0.05); made('shell', pf(0.44, 0).c(0.46, 0.22, 0.1, 2).c(0.30, 0.52, 0.2, 3).l(0.22, 0.55), 12, M(f, 0, 0, 0.12, 0, [0.82, 1, 1.25])); pipe('steel', [[0, 0.5, 0], [0, 1.35, 0]], 0.15, f, { segs: 1, radial: 8 }); ball('shell', 0.27, M(f, 0, 1.0, 0.02), white, [12, 8]); made('indigo', pf(0.30, 1.15).l(0.36, 1.9).l(0.30, 2.0), 12, f, { tint: [0.8, 0.8, 0.9] }); }
  made('shell', pf(0.02, 1.62).c(0.72, 1.95, 0.18, 4).l(0.80, 3.0).c(0.42, 3.72, 0.22, 4).l(0.20, 3.80), 20, m); // its body
  { const coat = (s) => { const a = mix(0.36, TAU - 0.36, s) + Math.PI / 2; return [Math.cos(a), Math.sin(a)]; }; for (const e of [1, 0]) sheet('things', (s, t) => { const [c, d] = coat(s), y = mix(1.30, 3.74, t), r = (t < 0.76 ? mix(1.02, 0.90, t / 0.76) : mix(0.90, 0.46, Math.pow((t - 0.76) / 0.24, 1.5))) - (e ? 0 : 0.03); return new V3(c * r, y, d * r).applyMatrix4(m).toArray(); }, 22, 7, 1, 1, { vert: true, flip: !e, uv: (s, t) => of('indigo')(s * 6, t * 3) }); }
  { const h = M(m, 0, 2.52, 0), B = T.hemp; sheet('art', (s, t) => { const a = mix(0.36, TAU - 0.36, s) + Math.PI / 2; return new V3(Math.cos(a) * 1.035, -1.20 + t * 0.44, Math.sin(a) * 1.035).applyMatrix4(h).toArray(); }, 22, 1, 1, 1, { vert: true, flip: false, uv: (s, t) => [s * 5 * 256 / PIX, mix(B.v0, B.v1, t)] }); hoop('paper', 0.93, 0.075, (() => { const q = M(m, 0, 2.18, 0); q.multiply(xf(0, 0, 0, 0, 1, Math.PI / 2)); return q; })(), [0.62, 0.06, 0.04], [6, 24]); }
  { const g = new THREE.CircleGeometry(0.52, 22), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, ...spot('crest', 0.5 + (U.getX(i) - 0.5) * 0.98, 0.5 + (U.getY(i) - 0.5) * 0.98)); geo('art', g, M(m, 0, 2.98, -0.93, Math.PI, 1, 0.10)); }
  // its head turns slowly from side to side
  const hm = M(m, 0, 3.86, 0), root = new V3(0, 0, 0).applyMatrix4(hm).toArray(); part('face'); pivots.face = root; made('steel', pf(0.24, -0.12).l(0.24, 0.12), 10, hm); made('shell', pf(0.02, 0.06).c(0.80, 0.46, 0.30, 5).c(0.84, 0.92, 0.06, 3).c(0.02, 1.56, 0.34, 7), 24, M(hm, 0, 0, 0, 0, [1.08, 1, 0.96])); { const g = new THREE.SphereGeometry(1, 22, 14, 0, TAU, 0, Math.PI / 2); g.rotateX(Math.PI / 2); geo('things', g, M(hm, 0, 0.80, 0.42, 0, [0.70, 0.50, 0.46]), lump('black')); }
  for (const q of [-1, 1]) { const g = new THREE.CircleGeometry(1, 16), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, 0.02, V(808)); geo('eye', g, M(hm, q * 0.265, 0.82, 0.872, q * 0.32, [0.105, 0.155, 1])); const e = new THREE.CylinderGeometry(0.22, 0.26, 0.16, 14); e.rotateZ(Math.PI / 2); geo('things', e, M(hm, q * 0.92, 0.80, 0), lump('steel')); }
  made('straw', pf(1.72, 1.02).l(1.74, 1.06).c(0.08, 1.92, -0.06, 5).l(0, 1.94), 24, hm); made('straw', pf(0.02, 1.80).l(1.70, 1.02), 24, hm, { tint: [0.7, 0.65, 0.55] }); for (const [r0, y] of [[1.73, 1.04], [1.10, 1.36]]) { const g = new THREE.TorusGeometry(r0, 0.035, 4, 28); g.rotateX(Math.PI / 2); geo('things', g, M(hm, 0, y, 0), lump('straw', [0.6, 0.42, 0.28])); } moves.push({ part: 'face', time: 11, swing: { at: root, axis: [0, 1, 0], by: 0.34 } });
  // its arms and the broom swing together
  const turnAt = new V3(0, 3.2, 0).applyMatrix4(m).toArray(); part('broom'); pivots.broom = turnAt; const hand = [[-0.42, 2.30, 1.28], [0.52, 1.62, 1.20]], el = [[-1.10, 2.42, 0.62], [1.12, 2.30, 0.52]], sh = [[-0.72, 3.22, 0.05], [0.72, 3.22, 0.05]];
  for (const i of [0, 1]) { pipe('indigo', [sh[i], add3(el[i], [0, 0.08, 0])], [0.34, 0.46], m, { segs: 3, radial: 10 }); pipe('steel', [el[i], hand[i]], 0.12, m, { segs: 1, radial: 8 }); pipe('shell', [add3(el[i], add3(hand[i], el[i], -1), 0.35), add3(el[i], add3(hand[i], el[i], -1), 0.92)], [0.20, 0.16], m, { segs: 1, radial: 10 }); ball('shell', 0.21, M(m, ...hand[i]), white, [10, 7]); }
  const dirB = nrm(add3(hand[1], hand[0], -1)), top = add3(hand[0], dirB, -1.6), low = add3(hand[1], dirB, 1.35); pipe('culm', [top, low], 0.075, m, { segs: 1, radial: 7 }); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, e = add3(low, dirB, 1.05); pipe('straw', [add3(low, dirB, -0.35), add3(low, dirB, 0.2), [e[0] + Math.cos(a) * 0.42, Math.max(0.05, e[1] + 0.05), e[2] + Math.sin(a) * 0.36]], [0.06, 0.085], m, { segs: 3, radial: 4, tint: [0.62, 0.50, 0.38] }); } hoop('verm', 0.12, 0.045, M(m, ...low).multiply(towards([0, 0, 0], dirB)), null, [5, 10]);
  moves.push({ part: 'broom', time: 3.4, swing: { at: turnAt, axis: [0, 1, 0], by: 0.24 } }); part('');
  lying('petals', BX - 1.0, arch(0.2) + 0.05, 0.3, 2.4, 2.2, 0.6, { side: 'e' });
}
{ // bamboo: canes with their rings, leaves above; lamps between them
  const r = rng(77), cane = (x, z, h, lean) => { const y = height(x, z) - 0.1, S = { side: sideOf(x, z) }, a = r() * TAU, d = [Math.cos(a) * lean, 0, Math.sin(a) * lean], R0 = 0.19 + 0.08 * r(), way = (t) => [x + d[0] * t * t * h * 0.1, y + h * t, z + d[2] * t * t * h * 0.1], k = 0.85 + 0.3 * r(); pipe('culm', [0, 0.33, 0.66, 1].map(way), [R0, R0 * 0.45], null, ON(S, { segs: 5, radial: 6, tint: [k, k, k * 0.95] })); for (let i = 1; i < 9; i++) { const p = way(i / 11); geo('things', new THREE.CylinderGeometry(R0 * 1.14, R0 * 1.14, 0.09, 6, 1, true), xf(...p), ON(S, lump('culm', [0.55, 0.6, 0.45]))); }
    for (let i = 0; i < 6; i++) { const t = 0.42 + 0.58 * (i + r()) / 6, p = way(Math.min(1, t)), b = r() * TAU, s = 1.7 + 0.9 * r(), n = nrm([Math.cos(b), 0.5, Math.sin(b)]), q = [-Math.sin(b) * s, 0, Math.cos(b) * s]; card('bamboo', add3(p, n, 0.9), q, [0, s, 0], () => n, ON(S, { m: 'bloom', tint: [1.10 + 0.30 * r(), 1.18, 0.92] })); } };
  for (let i = 0; i < 30; i++) cane(41.6 + 4.0 * ((i * 0.618) % 1), mix(-27, 3.5, (i + r()) / 30), 14 + 6 * r(), 0.6 + 0.8 * r()); for (let i = 0; i < 9; i++) cane(41.5 + 4.0 * ((i * 0.618) % 1), mix(17.5, 31, (i + r()) / 9), 13 + 6 * r(), 0.6 + 0.8 * r());
  for (const [x, z] of [[41.2, -21], [41.8, -12], [41.6, -3], [41.4, 21], [41.6, 28]]) burn(x, height(x, z) + 0.7, z, 0.40, [190, 215, 92]);
}
// ---- west: raked gravel, a path of stone, the gates and the house of the rice fox ---------------------------------------------------------------
{
  const field = (z0, z1, x0, x1) => { // an oval of white gravel, its furrows bent round the stones that stand in it
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = (x1 - x0) / 2, b = (z1 - z0) / 2, y = LAND + 0.24, stones = [[cx - 1.4, cz - b * 0.36, 1, 3.6], [cx + 2.2, cz + b * 0.30, 0, 2.6], [cx + 0.4, cz + b * 0.44, 3, 1.9]];
    const N = 40, K = 10, P = (s, t) => { const w = s * TAU, e = 1 / Math.pow(Math.pow(Math.abs(Math.cos(w)), 3) + Math.pow(Math.abs(Math.sin(w)), 3), 1 / 3); return [cx + Math.cos(w) * a * e * t, y, cz + Math.sin(w) * b * e * t]; };
    sheet('gravel', P, N, K, a * 5.2, b * 0.9, { side: 'ground', k: 0.5, flip: true, uv: (s, t) => { const p = P(s, t); let v = p[2]; for (const [x, z, , r] of stones) { const d = Math.hypot(p[0] - x, p[2] - z), q = Math.exp(-((d / r) ** 2) * 0.5); v += Math.sign(p[2] - z || 1) * q * r * 0.42; } return [p[0] / 6, v / 6]; } });
    const kerb = []; for (let i = 0; i < 40; i++) { const p = P(i / 40, 1.0); kerb.push([p[0], p[2]]); } sweep('things', kerb, true, pf(-0.22, LAND - 0.1).l(-0.22, LAND + 0.42).l(0.22, LAND + 0.42).l(0.22, LAND - 0.1), FLOORP(0), { vert: true, smooth: true, side: 'ground', step: 10, tint: [0.45, 0.47, 0.52], uv: (run, q) => of('granite')(run * 0.3, q.d * 0.3) });
    for (const [x, z, i, s] of stones) { ROCK(i, x, y + (i ? 0.45 : 1.3), z, s, x + z, { side: sideOf(x, z) }); lying('moss', x, y + 0.03, z, s * 1.9, s * 1.6, x, {}); }
  };
  field(-17.5, -4.4, -36.5, -25.4); field(4.4, 13.6, -34.0, -25.0);
  const S = { side: 'w' }; for (let i = 0; i < 9; i++) for (const q of [-1, 1]) { const x = -23.4 - i * 1.9, y = LAND + 0.42; block('things', 1.82, 0.5, 1.72, xf(x, y - 0.22, q * 0.88, 0), ON({ side: 'ground' }, { r: 0.06, tint: [0.78, 0.78, 0.80].map((v) => v * (0.88 + 0.2 * ((i * 7 + q * 3) % 5) / 5)), uv: ((a, b) => (u, v) => of('granite')(0.5 + a + u * 0.42, 0.5 + b + v * 0.42))(((i * 5 + q * 2 + 9) % 7 - 3) * 0.035, ((i * 3 + q + 9) % 5 - 2) * 0.05) })); }
  for (let i = 0; i < 5; i++) torii(xf(-24.8 - i * 2.75, LAND, 0, Math.PI / 2), 2.75, 6.7, 0.31, S, { n: 8, foot: 1.0, seg: 6 });
  // the little house: a stone base with steps, red posts, doors of lattice with a lamp behind them, a bowed roof
  const X = -41.6, m = xf(X, LAND, 0, Math.PI / 2), st = (f, w, h, d, x, y, z, o) => stick(f, w, h, d, M(m, x, y, z), ON(S, o)), G = { tint: [0.78, 0.78, 0.80] }; st('granite', 7.6, 1.5, 6.4, 0, 0.6, 0, G); for (let i = 0; i < 3; i++) st('granite', 3.4, 0.46, 0.75, 0, 0.23 + i * 0.44, 4.9 - i * 0.62, G);
  for (const a of [-1, 1]) for (const b of [-1, 1]) st('verm', 0.36, 5.4, 0.36, a * 1.9, 4.0, b * 1.7); st('cedar', 4.6, 0.36, 4.2, 0, 1.75, 0); st('verm', 4.5, 0.42, 0.36, 0, 6.2, 1.72); st('verm', 4.5, 0.42, 0.36, 0, 2.5, 1.72); { const B = T.kumiko, o = (x, y, z) => new V3(x, y, z).applyMatrix4(m).toArray(); for (const q of [-1, 1]) plane('paper', o(q > 0 ? 0.03 : -1.7, 2.7, 1.6), new V3(1, 0, 0).transformDirection(m).toArray(), UP, 1.67, 3.3, ON(S, { vert: true, uv: (s, t) => [s * 120 / PIX, mix(B.v0, B.v1, 0.01 + 0.98 * t)] })); for (const q of [-1, 1]) plane('things', o(q * 1.85, 1.9, q * 1.7), new V3(0, 0, -q).transformDirection(m).toArray(), UP, 3.4, 4.5, ON(S, { vert: true, tint: [1.1, 1.05, 1.0], uv: (s, t) => of('paper')(s, t) })); }
  lit(new V3(-1.7, 2.7, 1.75).applyMatrix4(m).toArray(), [3.0, 1.8, 0.8], new V3(3.4, 0, 0).transformDirection(m).toArray().map((v) => v * 3.4), [0, 3.3, 0]);
  for (const q of [-1, 1]) sheet('things', (s, t) => { const z = mix(-3.6, 4.4, s), x = q * 3.7 * (1 - t); return new V3(x, 6.15 + 2.7 * Math.pow(t, 1.45) + 0.35 * Math.pow(Math.abs(s * 2 - 1), 3) * (1 - t * 0.4), z).applyMatrix4(m).toArray(); }, 8, 7, 1, 1, ON(S, { vert: true, flip: q < 0, uv: (s, t) => of('copper')(s * 3, t * 2), tint: [0.95, 1.0, 1.0] })); for (const q of [-1, 1]) sheet('things', (s, t) => { const z = mix(-3.6, 4.4, s), x = q * 3.7 * (1 - t); return new V3(x, 5.95 + 2.7 * Math.pow(t, 1.45) + 0.35 * Math.pow(Math.abs(s * 2 - 1), 3) * (1 - t * 0.4), z).applyMatrix4(m).toArray(); }, 4, 5, 1, 1, ON(S, { vert: true, flip: q > 0, uv: (s, t) => of('cedar')(s * 3, t * 2) }));
  st('black', 0.62, 0.55, 8.6, 0, 9.1, 0.4); for (const z of [-2.6, -0.4, 1.8, 3.6]) pipe('gold', [[-0.75, 9.45, z], [0.75, 9.45, z]], 0.17, m, ON(S, { segs: 1, radial: 8 })); for (const z of [-3.7, 4.5]) for (const q of [-1, 1]) beam(new V3(q * 0.9, 8.3, z).applyMatrix4(m).toArray(), new V3(-q * 1.0, 11.0, z).applyMatrix4(m).toArray(), 0.34, 0.16, ON(S, { m: 'art', band: 'verm', ends: true }));
  { const g = pf(0.02, -0.40).c(0.33, -0.12, 0.3, 3).c(0.33, 0.12, 0.2, 2).c(0.05, 0.36, 0.3, 3); made('gold', g, 14, M(m, 0, 5.3, 2.5), S); pipe('verm', [[0, 5.6, 2.5], [0, 6.2, 2.5]], 0.06, m, ON(S, { segs: 1, radial: 5 })); pipe('straw', [[0, 5.0, 2.55], [0.05, 3.0, 2.75]], [0.10, 0.15], m, ON(S, { segs: 3, radial: 6, tint: [1.1, 0.55, 0.45] })); }
  for (const q of [-1, 1]) { const x = -24.4, z = q * 5.0; block('things', 2.7, 2.1, 2.2, xf(x, LAND + 0.9, z), ON(S, ON(G, { r: 0.12, uv: on('granite', 2.7) }))); block('things', 3.1, 0.4, 2.6, xf(x, LAND + 2.1, z), ON(S, ON(G, { r: 0.10, uv: on('granite', 3.1) }))); use(at('tok-parts/fox.part'), xf(x - 0.35, LAND + 2.28, z, Math.PI / 2 - q * 0.12, 4.3), S); burn(x + 2.4, LAND + 0.55, z * 1.04, 0.24, [250, 178, 116]); }
  for (const [x, z, w, n] of [[-23.6, 8.4, 3.2, 'azalea'], [-23.4, -8.3, 3.0, 'azalea'], [-38.4, -6.4, 4.4, 'azalea'], [-38.8, 6.6, 4.2, 'azalea'], [-37.6, -11.8, 4.8, 'azalea'], [-43.4, -8.6, 5.2, 'azalea'], [-43.4, 7.8, 5.0, 'azalea'], [-43.0, -15.0, 5.0, 'azalea']]) tuft(n, x, height(x, z) - 0.1, z, w, w * 0.62, x, { side: sideOf(x, z) }, 3);
}
// ---- where the roof ends: a clipped hedge, azaleas before it; a seat under a red parasol; carp ----------------------------------------------------
{
  const edge = [[-EX, -44], [-EX, EZ], [EX, EZ], [EX, -44]]; for (let i = 0; i < 3; i++) { const [a, b] = [edge[i], edge[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(len / 9), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], v = [u[1], -u[0]]; for (let k = 0; k < n; k++) { const x0 = a[0] + u[0] * len * (k + 0.5) / n, z0 = a[1] + u[1] * len * (k + 0.5) / n; sheet('moss', (s, t) => { const g = (k + s) / n * len, y = along([0, 2.6, 3.1, 3.2, 3.0], t) + 0.16 * noise(g * 0.8, t * 5), d = along([2.1, 2.0, 1.5, 0.6, -0.4], t); return [a[0] + u[0] * g + v[0] * d, LAND - 0.2 + y, a[1] + u[1] * g + v[1] * d]; }, 5, 4, len / n, 4.6, { side: 'ground', k: 0.45, flip: false, tint: [0.62, 0.74, 0.62], uv: (s, t) => [(k + s) / n * len / 3.4, t * 1.5] }); } }
  const r = rng(5), put = (n, x, z, w, h, k) => tuft(n, x, height(x, z) - 0.1, z, w, h, r() * 3, { side: sideOf(x, z) }, k || 2);
  for (const [x, z, w] of [[-17.4, 22.0, 4.0], [17.8, 21.6, 4.2], [-20.5, 30, 5.2], [20.6, 30.5, 5.2], [24, 33, 5.4], [-26, 34, 5.4], [-41, 14.5, 5.0], [-42.8, 27, 5.4], [-33, 33.5, 5.2], [33, 33.8, 5.4], [41.5, 13.8, 4.8], [26.2, 17.8, 4.2], [30.4, 15.0, 3.4], [-26.5, -29.5, 4.6], [-33.5, -28, 5.4], [-41.8, -24, 5.4], [-40.6, -31.5, 5.2], [27.6, -30.6, 4.6], [34.6, -29, 5.4], [38.6, -17, 4.8], [26.6, -18.2, 3.6], [-24.9, 16.6, 3.8], [39.8, 36, 5.0]]) put('azalea', x, z, w, w * 0.62, 3);
  for (const [x, z, h] of [[-21.4, -13.4, 2.9], [-22.7, -24.0, 3.2], [-20.4, 9.3, 2.8], [-15.4, 18.9, 2.6], [15.2, 17.6, 2.7], [21.2, 13.8, 3.0], [23.2, -18.8, 3.0], [36.4, -10.4, 3.2], [37.8, 9.0, 3.0], [22.4, -26.6, 3.1], [40.4, -5, 2.9]]) put('grass', x, z, h * 0.72, h, 2);
  for (const [x, z] of [[-20.6, -6.4], [-20.2, 13.8], [-9.4, 17.9], [9.0, 17.2], [21.4, 10.6], [32.6, 10.4], [38.3, 2.6], [30.2, -10.6]]) tuft('iris', x, WL + 0.1, z, 3.0, 2.5, r() * 3, { side: sideOf(x, z) });
  { // the parasol and the bench with its red felt, west of the tea house
    const S = { side: 'sw' }, x = -23.6, z = 23.4, y = height(x, z), m = xf(x, y, z, 0.62); for (const [a, b] of [[-1.7, -0.75], [1.7, -0.75], [-1.7, 0.75], [1.7, 0.75]]) stick('cedar', 0.22, 1.9, 0.22, M(m, a, 0.95, b), S); block('things', 4.6, 0.24, 2.3, M(m, 0, 2.0, 0), ON(S, { r: 0.08, tint: [0.72, 0.055, 0.035], uv: on('paper', 4.6) })); for (const q of [-1, 1]) sheet('things', (s, t) => new V3((s - 0.5) * 4.62 * q, 1.35 + 0.65 * t, q * 1.17).applyMatrix4(m).toArray(), 2, 1, 1, 1, ON(S, { vert: true, tint: [0.72, 0.055, 0.035], uv: (s, t) => of('paper')(s, t * 0.3) }));
    const p = M(m, -2.9, 0, 0.2, 0, 1, 0, -0.10), R0 = 4.3; pipe('cedar', [[0, -0.2, 0], [0, 9.4, 0]], 0.13, p, ON(S, { segs: 2, radial: 7, tint: [0.4, 0.3, 0.26] })); for (const e of [1, 0]) sheet('things', (s, t) => { const a = s * TAU, r0 = mix(0.12, R0, t) * (1 - 0.012 * (Math.abs((s * 24) % 1 - 0.5) * 2)); return new V3(Math.cos(a) * r0, 9.3 - 1.9 * Math.pow(t, 1.15) - (e ? 0 : 0.05), Math.sin(a) * r0).applyMatrix4(p).toArray(); }, 48, 5, 1, 1, ON(S, { vert: true, flip: !!e, tint: e ? [0.80, 0.060, 0.035] : [0.62, 0.10, 0.05], uv: (s, t) => of('paper')(s * 9, t * 2) }));
    for (const [k, w] of [[0.995, 0.05], [0.62, 0.10], [0.70, 0.04]]) { const g = new THREE.TorusGeometry(R0 * k, w, 4, 40); g.rotateX(Math.PI / 2); geo('things', g, M(p, 0, 9.3 - 1.9 * Math.pow(k, 1.15) + 0.02, 0), ON(S, lump('shell', [1, 0.96, 0.88]))); } made('black', pf(0.22, 9.2).l(0.24, 9.5).c(0.03, 9.85, 0.2, 3), 9, p, S); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; pipe('culm', [[Math.cos(a) * 0.15, 7.7, Math.sin(a) * 0.15], [Math.cos(a) * R0 * 0.55, 9.3 - 1.9 * Math.pow(0.55, 1.15) - 0.1, Math.sin(a) * R0 * 0.55]], 0.035, p, ON(S, { segs: 1, radial: 3 })); }
    { const c = M(m, 0.7, 2.12, 0.1); made('black', pf(0.95, 0).l(1.0, 0.10).l(0.94, 0.10).l(0, 0.05), 20, c, S); for (const [a, b] of [[-0.35, 0.1], [0.3, -0.25]]) made('glaze', pf(0.16, 0.06).c(0.27, 0.42, 0.12, 3).l(0.24, 0.42).l(0.05, 0.12), 12, M(c, a, 0, b), S); } lantern(x + 3.4, y + 7.2, z - 2.6, 'white', 0.9, { S, turn: 2.2, cord: 0.3 }, 0.9); pipe('cedar', [[x + 4.5, y - 0.2, z - 2.0], [x + 4.4, y + 7.9, z - 2.05], [x + 3.4, y + 7.55, z - 2.6]], 0.10, null, ON(S, { segs: 8, radial: 6, tint: [0.4, 0.3, 0.26] }));
  }
  // carp: two shoals that go round against each other, just under the surface
  const shoal = (name, cx, cz, time, L0) => { part(name); pivots[name] = [cx, WL, cz]; for (const [k, a, r0, s] of L0) { const c = Math.cos(a), d = Math.sin(a), dir = Math.sign(time); card('koi' + k, [cx + c * r0, WL + 0.02 + 0.004 * k, cz + d * r0], [c * 0.62 * s * dir, 0, d * 0.62 * s * dir], [d * 1.8 * s, 0, -c * 1.8 * s].map((v) => v * dir), UP, { tint: [0.62, 0.66, 0.74] }); } moves.push({ part: name, time, spin: { at: [cx, WL, cz], axis: [0, 1, 0] } }); part(''); };
  shoal('koi1', 1.5, -21.0, -70, [[0, 0.2, 5.4, 1.0], [1, 0.75, 6.4, 0.9], [2, 1.25, 5.0, 1.05], [0, 3.0, 6.0, 0.85], [3, 3.5, 5.0, 1.0], [1, 4.3, 6.6, 0.95], [2, 5.2, 5.4, 0.8]]); shoal('koi2', 20.3, 1.0, 58, [[3, 0.4, 3.4, 0.9], [0, 1.5, 4.0, 0.95], [1, 2.9, 3.2, 0.85], [2, 4.2, 4.0, 0.9], [0, 5.3, 3.3, 0.8]]); shoal('koi3', -18.0, -4.0, 52, [[1, 0.2, 2.6, 0.85], [2, 2.0, 2.9, 0.8], [0, 3.8, 2.5, 0.9], [3, 5.0, 2.9, 0.75]]);
}

// ---- the table: black lacquer, forty coats, sown with gold and mother of pearl ---------------------------------------------------------------------
{
  const X = TABLE.x, Z = TABLE.z, r = TABLE.reach; part('table'); for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) plane('table', [sx > 0 ? 0 : -X, TOP, sz > 0 ? Z : 0], [1, 0, 0], [0, 0, -1], X, Z, { k: 1.5, uv: (s, t) => { const x = sx > 0 ? s * X : X - s * X, z = sz > 0 ? Z - t * Z : t * Z; return [x / r, 1 - z / r]; } });
  sweep('art', rect(-X, Z, X, -Z), true, pf(-0.55, TOP - 1.35).band('gold').l(-0.42, TOP - 1.30).band('waves').l(-0.20, TOP - 0.42).band('gold').l(0, TOP - 0.36).band('black').c(0.0, TOP - 0.05, -0.5, 4).c(-0.06, TOP, 0.4, 2), FLOORP(0), { vert: true, every: 2.4 }); part('under');
  plane('wood', [-X, TOP - 1.35, -Z], [1, 0, 0], [0, 0, 1], X * 2, Z * 2, { vert: true, nu: 2, nv: 2, tile: 6, tint: [0.3, 0.2, 0.2] });
  for (const a of [-1, 1]) for (const b of [-1, 1]) { // cat's paws, shod with gold
    const x = a * (X - 1.0), z = b * (Z - 1.0), d = nrm([a, 0, b]), P = (o, y) => [x + d[0] * o, y, z + d[2] * o]; pipe('black', [P(-0.15, TOP - 1.1), P(0.35, TOP - 2.0), P(0.18, TOP - 3.0), P(-0.10, TOP - 3.6), P(0.16, FL + 0.32)], 0.5, null, { segs: 14, radial: 10, radiusAt: (t) => 1.25 - 0.85 * Math.sin(Math.min(1, t * 1.15) * Math.PI / 2) + 0.35 * step(0.86, 1, t) }); made('gold', pf(0.52, 0).c(0.50, 0.34, 0.2, 3).l(0.34, 0.46), 14, xf(...P(0.20, FL))); made('gold', pf(0.64, 0).l(0.68, 0.10).l(0.60, 0.22), 14, xf(...P(0.10, TOP - 1.62)));
  }
  part('');
}
part('ontable');
{
  const P = (x, z, ry, s) => xf(x, TOP + 0.005, z, ry, s), r = rng(8);
  { // north-west: a small cherry, a hundred years old, in a dish of blue and white
    const m = P(-8.55, -6.95, 0.35, 0.90); sheet('things', (s, t) => { const a = s * TAU, k = along([0.86, 1.0, 1.08, 1.10, 1.02, 0.98], t), y = along([0.12, 0.22, 0.52, 0.62, 0.62, 0.50], t), e = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), 0.25); return new V3(Math.cos(a) * e * 1.36 * k, y, Math.sin(a) * e * 0.98 * k).applyMatrix4(m).toArray(); }, 36, 5, 1, 1, { vert: true, flip: true, uv: (s, t) => of('glaze')(s * 5, t * 0.9) }); for (const a of [-1, 1]) for (const b of [-1, 1]) stick('glaze', 0.36, 0.20, 0.30, M(m, a * 0.95, 0.09, b * 0.62));
    sheet('things', (s, t) => { const a = s * TAU, e = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 4) + Math.pow(Math.abs(Math.sin(a)), 4), 0.25); return new V3(Math.cos(a) * e * 1.34 * t, 0.56 + 0.26 * (1 - t * t) + 0.05 * noise(Math.cos(a) * t * 3 + 4, Math.sin(a) * t * 3), Math.sin(a) * e * 0.96 * t).applyMatrix4(m).toArray(); }, 24, 5, 1, 1, { vert: true, uv: (s, t) => of('moss')(Math.cos(s * TAU) * t, Math.sin(s * TAU) * t) });
    const way = [[-0.35, 0.62, 0.05], [-0.62, 1.05, 0.0], [-0.25, 1.50, 0.12], [0.22, 1.85, -0.02], [0.10, 2.35, -0.10], [-0.22, 2.75, 0.0]]; pipe('bark', way, [0.26, 0.07], m, { segs: 22, radial: 9 }); for (let i = 0; i < 4; i++) { const a = i * 1.6; pipe('bark', [[-0.38, 0.86, 0.05], [-0.38 + Math.cos(a) * 0.35, 0.72, 0.05 + Math.sin(a) * 0.3], [-0.38 + Math.cos(a) * 0.62, 0.62, 0.05 + Math.sin(a) * 0.5]], [0.11, 0.03], m, { segs: 5, radial: 5 }); }
    const pads = [[-1.35, 1.75, 0.1, 0.62], [1.15, 2.15, 0.15, 0.66], [-0.95, 2.55, -0.25, 0.55], [0.75, 2.85, -0.2, 0.52], [-0.20, 3.10, 0.05, 0.62], [0.15, 2.05, 0.75, 0.46], [0.0, 2.35, -0.8, 0.46]], from = [2, 3, 4, 4, 5, 3, 4]; pads.forEach(([x, y, z, s], i) => { const b = way[from[i]]; pipe('bark', [b, [mix(b[0], x, 0.5), mix(b[1], y, 0.35), mix(b[2], z, 0.5)], [x, y - 0.12, z]], [0.075, 0.03], m, { segs: 6, radial: 5 }); for (let k = 0; k < 7; k++) { const q = [x + (r() - 0.5) * s * 1.1, y + (r() - 0.3) * 0.34, z + (r() - 0.5) * s * 1.0], n = nrm([(q[0] - x) + (r() - 0.5) * 0.6, 0.55, (q[2] - z) + (r() - 0.5) * 0.6]), a = nrm(cross(n, [r() - 0.5, r() - 0.5, r() - 0.5])), c2 = cross(n, a), w = (0.42 + 0.16 * r()) * 0.98, G = (v) => new V3(...v).applyMatrix4(m).toArray(), D = (v) => new V3(...v).transformDirection(m).toArray(); card(k % 2 ? 'full' : 'bloom', G(q), D(a).map((v) => v * w), D(c2).map((v) => v * w), D(n), {}); } });
    for (const [x, z, s] of [[0.75, 0.35, 0.20], [0.98, -0.1, 0.13], [-0.95, 0.45, 0.12]]) ball('granite', s, M(m, x, 0.72, z, r() * 6, [1.2, 0.8, 1]), [0.8, 0.8, 0.85], [8, 6]);
  }
  { // north-east: tea for two on a tray, with rice cakes of three colours
    const m = P(8.05, -6.85, -0.30, 1); made('verm', pf(1.80, 0.02).l(1.96, 0.05).l(2.02, 0.10).l(2.02, 0.24).l(1.95, 0.25).l(1.92, 0.12).l(1.86, 0.12), 36, m, { tint: [0.62, 0.42, 0.40] }); { const g = new THREE.CircleGeometry(1.90, 40); g.rotateX(-Math.PI / 2); geo('things', g, M(m, 0, 0.12, 0), lump('verm', [0.62, 0.42, 0.40])); } { const g = new THREE.TorusGeometry(1.985, 0.028, 5, 48); g.rotateX(Math.PI / 2); geo('things', g, M(m, 0, 0.25, 0), lump('gold')); }
    const k = M(m, -0.55, 0.12, -0.45, 0.5); made('steel', pf(0.40, 0).l(0.44, 0.05).c(0.86, 0.62, 0.20, 5).c(0.42, 1.12, 0.22, 5).l(0.42, 1.16).l(0.36, 1.16), 28, k, { tint: [0.20, 0.19, 0.20] }); made('steel', pf(0.40, 1.15).c(0.10, 1.32, 0.16, 3).l(0.06, 1.38).c(0.10, 1.50, 0.4, 3).l(0, 1.53), 20, k, { tint: [0.20, 0.19, 0.20] }); for (let j = 0; j < 4; j++) for (let i = 0; i < 26; i++) { const a = (i + (j % 2) / 2) / 26 * TAU, y = 0.52 + j * 0.115, q = 0.865 - 0.35 * Math.pow(Math.max(0, y - 0.62), 1.7) * 2.2; if (Math.abs(((a + 0.3) % TAU) - 0.3) < 0.34) continue; geo('things', new THREE.IcosahedronGeometry(0.030, 0), M(k, Math.cos(a) * q, y, Math.sin(a) * q), lump('steel', [0.22, 0.21, 0.22])); }
    pipe('steel', [[0.74, 0.56, 0], [1.05, 0.72, 0], [1.14, 0.98, 0], [1.28, 1.08, 0]], [0.15, 0.075], k, { segs: 10, radial: 9, tint: [0.20, 0.19, 0.20] }); pipe('copper', [[-0.52, 1.02, 0], [-0.66, 1.55, 0], [-0.32, 2.05, 0], [0.32, 2.05, 0], [0.66, 1.55, 0], [0.52, 1.02, 0]], 0.052, k, { segs: 22, radial: 7, tint: [1.5, 0.9, 0.6] });
    for (const [x, z] of [[0.95, -0.75], [1.15, 0.45]]) { const c = M(m, x, 0.12, z); made('glaze', pf(0.18, 0).l(0.20, 0.08).c(0.37, 0.50, 0.12, 4).l(0.40, 0.62).c(0.34, 0.60, 0.5, 2).c(0.10, 0.16, -0.12, 3).l(0, 0.14), 20, c); made('moss', pf(0.33, 0.46).l(0, 0.46), 16, c, { tint: [0.75, 0.95, 0.42] }); } steam.push({ at: [8.95, TOP + 0.62, -7.85], w: 0.42, h: 1.2 }, { at: [9.3, TOP + 0.62, -6.75], w: 0.42, h: 1.2 });
    const d = P(6.35, -8.0, 0.35); made('glaze', pf(0.42, 0).l(0.46, 0.08).c(0.92, 0.20, -0.1, 3).l(0.90, 0.24).c(0.40, 0.12, 0.1, 3).l(0, 0.12), 26, d, { tint: [1.1, 1.1, 1.1] }); for (const q of [-1, 0, 1]) { const e = M(d, 0, 0.32, q * 0.36, q * 0.10); pipe('culm', [[-0.60, 0, 0], [0.98, 0.03, 0]], 0.024, e, { segs: 1, radial: 5 }); [[0.62, 0.70, 0.28], [1.25, 1.22, 1.12], [1.02, 0.62, 0.72]].forEach((t, i) => ball(i === 1 ? 'paper' : i ? 'sweet' : 'moss', 0.172, M(e, -0.30 + i * 0.33, 0.0, 0), t, [12, 9])); }
  }
  { // south-west: a robot of painted tin with its key
    const m = P(-8.75, 6.95, -0.28, 1.0), tin = [1.0, 1.0, 1.0]; for (const q of [-1, 1]) { stick('black', 0.40, 0.24, 0.62, M(m, q * 0.27, 0.12, 0.04)); stick('steel', 0.27, 0.42, 0.30, M(m, q * 0.27, 0.42, 0)); } block('things', 1.12, 1.02, 0.74, M(m, 0, 1.12, 0), { r: 0.12, tint: [0.92, 0.92, 0.92], uv: of('verm', 0.5) }); stick('gold', 0.86, 0.10, 0.03, M(m, 0, 0.80, 0.385)); { const g = new THREE.CircleGeometry(0.225, 20); geo('things', g, M(m, -0.24, 1.22, 0.376), lump('shell')); hoop('gold', 0.225, 0.028, M(m, -0.24, 1.22, 0.378), null, [6, 20]); pipe('verm', [[-0.24, 1.22, 0.39], [-0.12, 1.34, 0.39]], 0.016, m, { segs: 1, radial: 4 }); } for (const [x, y, f] of [[0.18, 1.32, 'gold'], [0.36, 1.32, 'steel'], [0.18, 1.12, 'steel'], [0.36, 1.12, 'gold']]) ball(f, 0.062, M(m, x, y, 0.375), tin, [10, 7]);
    made('steel', pf(0.20, 1.62).l(0.20, 1.76), 12, m); block('things', 0.86, 0.66, 0.66, M(m, 0, 2.08, 0), { r: 0.11, tint: [1.0, 1.05, 1.15], uv: of('shell', 0.5) }); stick('black', 0.66, 0.30, 0.05, M(m, 0, 2.14, 0.325)); for (const q of [-1, 1]) { const g = new THREE.CircleGeometry(0.085, 14), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, 0.02, V(808)); geo('eye', g, M(m, q * 0.155, 2.14, 0.356)); hoop('gold', 0.095, 0.018, M(m, q * 0.155, 2.14, 0.354), null, [5, 14]); const e = new THREE.CylinderGeometry(0.13, 0.13, 0.12, 12); e.rotateZ(Math.PI / 2); geo('things', e, M(m, q * 0.48, 2.08, 0), lump('verm')); } for (let i = 0; i < 5; i++) stick('steel', 0.05, 0.09, 0.03, M(m, -0.2 + i * 0.1, 1.87, 0.335)); pipe('steel', [[0, 2.40, 0], [0, 2.72, 0]], 0.025, m, { segs: 1, radial: 6 }); ball('verm', 0.075, M(m, 0, 2.76, 0), tin, [10, 7]);
    for (const q of [-1, 1]) { ball('steel', 0.17, M(m, q * 0.62, 1.44, 0), tin, [12, 8]); pipe('steel', [[q * 0.66, 1.42, 0], [q * 0.80, 1.05, 0.12], [q * 0.76, 0.78, 0.40]], 0.075, m, { segs: 8, radial: 8 }); hoop('verm', 0.115, 0.045, M(m, q * 0.76, 0.72, 0.47, 0, 1, 0.5), null, [6, 14]); }
    { const b = M(m, 0, 1.14, -0.40); pipe('gold', [[0, 0, 0.05], [0, 0, -0.32]], 0.05, b, { segs: 1, radial: 7 }); for (const q of [-1, 1]) hoop('gold', 0.17, 0.045, M(b, q * 0.19, 0, -0.38), null, [6, 16]); } // the key in its back
  }
  { // south-east: a twig of blossom in a tall vase, three cranes of folded paper
    const m = P(9.25, 7.35, 0.4, 0.80); made('shell', pf(0.40, 0).l(0.44, 0.06).c(0.66, 0.95, 0.10, 5).c(0.24, 1.85, 0.18, 5).c(0.30, 2.25, -0.12, 4).l(0.26, 2.24).l(0.17, 1.9), 26, m, { tint: [0.46, 0.72, 0.60] }); const tw = [[0, 1.9, 0], [0.12, 2.7, -0.05], [-0.15, 3.35, 0.1], [0.10, 4.05, 0.05]]; pipe('bark', tw, [0.055, 0.025], m, { segs: 12, radial: 6 }); const B = [[tw[1], [0.62, 3.25, -0.15]], [tw[2], [-0.72, 3.85, 0.25]], [tw[2], [0.35, 3.85, -0.35]]]; for (const [a, b] of B) pipe('bark', [a, [mix(a[0], b[0], 0.55), mix(a[1], b[1], 0.40), mix(a[2], b[2], 0.55)], b], [0.035, 0.018], m, { segs: 6, radial: 5 });
    for (const [x, y, z, s] of [[0.10, 4.1, 0.05, 0.42], [0.62, 3.25, -0.15, 0.40], [-0.72, 3.85, 0.25, 0.42], [0.35, 3.85, -0.35, 0.36], [-0.05, 3.40, 0.10, 0.34], [0.36, 2.98, -0.08, 0.30], [-0.42, 3.55, 0.20, 0.32], [0.12, 2.72, 0.02, 0.26]]) for (let k = 0; k < 3; k++) { const n = nrm([r() - 0.5, 0.5 + 0.4 * r(), r() - 0.5]), a = nrm(cross(n, [r() - 0.5, r() - 0.5, r() - 0.5])), c2 = cross(n, a), D = (v) => new V3(...v).transformDirection(m).toArray(); card(k ? 'bloom' : 'full', new V3(x + (r() - 0.5) * 0.25, y + (r() - 0.5) * 0.2, z + (r() - 0.5) * 0.25).applyMatrix4(m).toArray(), D(a).map((v) => v * s), D(c2).map((v) => v * s), D(n), {}); }
    const crane = (x, z, a, s, tint, band) => { const q = P(x, z, a, s), F = [[[0, 0.16, 0.42], [0.13, 0.34, 0], [0, 0.10, 0]], [[0, 0.16, -0.42], [0.13, 0.34, 0], [0, 0.10, 0]], [[0, 0.16, 0.42], [0, 0.44, 0.10], [0.13, 0.34, 0]], [[0, 0.16, -0.42], [0, 0.44, -0.10], [0.13, 0.34, 0]], [[0.05, 0.30, 0.20], [0.05, 0.30, -0.20], [0.86, 0.66, 0.02]], [[0, 0.14, 0.36], [0.045, 0.20, 0.30], [0, 0.72, 0.74]], [[0, 0.14, -0.36], [0.045, 0.20, -0.30], [0, 0.80, -0.78]], [[0, 0.72, 0.74], [0.035, 0.66, 0.70], [0, 0.54, 0.93]]]; for (const [e, tri] of F.flatMap((f) => [[1, f], [-1, f]])) for (const back of [0, 1]) { const T3 = tri.map((p) => new V3(p[0] * e, p[1], p[2]).applyMatrix4(q).toArray()), I = (e > 0) === !back ? [0, 1, 2] : [0, 2, 1], n = nrm(cross(add3(T3[I[1]], T3[I[0]], -1), add3(T3[I[2]], T3[I[0]], -1))), B2 = band && T[band]; mesh(band ? 'art' : 'things', T3.flat(), [...n, ...n, ...n], tri.flatMap((p) => (band ? [p[0] * 0.10 + p[2] * 0.10 + 0.3, mix(B2.v0, B2.v1, Math.min(1, 0.05 + p[1] * 0.9))] : of('paper')(p[0] * 0.6 + 0.5, p[2] * 0.6 + 0.5))), I, null, tint ? { tint } : {}); } };
    crane(7.35, 7.85, 2.5, 0.92, [1.25, 1.28, 1.35]); crane(6.15, 8.25, 3.6, 0.74, [1.0, 0.09, 0.05]); crane(8.05, 6.25, 1.2, 0.70, null, 'hemp');
  }
}
part('');

// ---- for the game ------------------------------------------------------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('tok-s/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`tok-s/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 84 }); two('art', 'n', { tile: 1, sharp: 4, q: 70, wide: 1024 }); two('art', 'r', { tile: 1, q: 76, wide: 1024 });
colour('table', { sharp: 8, q: 84 }); two('table', 'n', { sharp: 8, q: 70, wide: 1024 }); two('table', 'r', { q: 78, wide: 1024 });
colour('wood', { tile: 1, sharp: 8, q: 80 }); two('wood', 'n', { tile: 1, sharp: 4, q: 70, wide: 512 }); two('wood', 'r', { tile: 1, q: 74, wide: 256 });
colour('moss', { tile: 1, sharp: 4, q: 78 }); two('moss', 'n', { tile: 1, q: 72, wide: 256 }); two('moss', 'r', { tile: 1, q: 72, wide: 128 });
colour('gravel', { tile: 1, sharp: 4, q: 78, wide: 512 }); two('gravel', 'n', { tile: 1, sharp: 4, q: 74, wide: 512 }); two('gravel', 'r', { tile: 1, q: 72, wide: 256 });
colour('roof', { tile: 1, sharp: 4, q: 78 }); two('roof', 'n', { tile: 1, sharp: 4, q: 74 }); two('roof', 'r', { tile: 1, q: 72, wide: 256 });
colour('things', { q: 82 }); two('things', 'n', { q: 66, wide: 512 }); two('things', 'r', { q: 78, wide: 512 });
colour('leaf', { q: 82 }); two('leaf', 'r', { q: 86 }); two('ripple', 'n', { tile: 1, q: 78 });
const GAIN = 1.0, EYE = 5.5, tan = (d) => Math.tan(d * Math.PI / 180);
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 90, wide: 2048 }], ['city-c', 'colour', { sharp: 4, q: 86 }], ['east-c', 'colour', { q: 82 }], ['west-c', 'colour', { q: 82 }], ['cover-r', 'two', { q: 88 }], ['cover2-r', 'two', { q: 84, wide: 1536 }]]) pics[n] = Object.assign({ file: at('tok-view/' + n + '.png'), kind }, o);
const layer = (n, a, k) => ({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp || 0, on: [[62, EYE + 62 * tan(FAR[n].f[2])], [560, EYE + 560 * tan(FAR[n].f[2])], [560, EYE + 560 * tan(FAR[n].f[3])]] });
module.exports = {
  lights, pivots, split: 1100, whole: ['table', 'deck', 'eye'],
  pack: {
    flames, steam, halos, simplify: { mats: { moss: 0.02, gravel: 0.012 }, parts: { ontable: 0.003, bridge: 0.008 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, mirrored: MIRRORED, env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-EX, FL, -44], [EX, 40, EZ]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, aside: ASIDE, under: 10.6, bounds: { r: 16, y0: -4, y1: 13.5, tableS: 10.2, tableY: TOP, solid: [] },
      outdoor: true, vista: true, unseen: ['under'], fog: '#3a3560', fogDensity: 0, hemi: ['#aab0e6', '#5a4038'], lights: { hemi: 0.9, chand: 0, color: '#ffc58a', fire: 1 }, glow: 1.0,
      key: { from: [6, 15, 9], color: '#ffe2cc', power: 3.6 },
    },
    far: { eye: [0, EYE, 0], sun: nrm([0.05, 0.06, -1]), low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [0, 0, 0], stars: 90, moon: { az: 27.5, el: 15.5, size: 0.62, light: [1.9, 1.7, 1.35], phase: nrm([-0.42, -0.70, -0.42]) },
      pool: [-45, 45, -44, 30], water: WL, mirrors: 2, away: 900, calm: 0.26, grain: 2.6, reach: 30, shine: 2.3, deep: [0.010, 0.022, 0.030], glitter: [0, 0, 0],
      sheets: [layer('east', 'cover-r', 1), layer('west', 'cover2-r', 0), layer('city', 'cover-r', 0)] },
    snow: { petals: true, box: [-30, 30, WL, 17, -34, 24], n: 520, size: 0.26, fall: 1.25, wind: [0.9, 0.35], light: [0.95, 0.58, 0.67] },
    birds: [], moves,
  },
};
