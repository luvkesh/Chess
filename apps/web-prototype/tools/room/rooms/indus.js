'use strict';
// Mohenjo-daro, about 2500 BC: a paved court on the citadel, the Great Bath before it. Morning; the sun stands low in the east over
// the lower town and the river (painted, ./indus/far.py). North (-z) the bath lies between galleries on brick piers, a house of two
// storeys closes it; in the east one looks over a low wall onto the city, in the south stands the potters' house, in the west the
// dyers hang their cloth. 5.6 units are a metre; the bath is a little shorter than the real one, which was 12 metres by 7.
// ../layout.js reads this; WORK lies in the folder that holds ind-s/ (surfaces.py), ind-view/ (../view.py), ind-parts/ (parts.py).
const path = require('path');
const L = require('../shapes.js');
const { mix, step, noise, through, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, TABLE, LEAF } = require('./indus/pictures.js');
const FAR = require('./indus/far.json');
const { THREE, TAU, add3, cross, nrm, rng, part, mat, geo, xf, mesh, sheet, plane, flat, outline, pf, sweep, turn, block, use, FLOORP, rect } = L;
const at = (f) => path.join(L.work, '..', f), V3 = THREE.Vector3;
const FL = -4.6, TOP = -0.46, WL = -5.5, BOT = -13.0;                      // the court, the table's top, the water, the bath's floor (as deep as it looks, not as it is)
const PX = 20, PS = -16, PN = -76;                                        // the bath: half its width, its south and its north end
const UP = [0, 1, 0], ON = (o, more) => Object.assign({}, o, more), neg = (v) => v.map((x) => -x);
const SUN = nrm([0.853, 0.358, -0.380]);
const lights = [[2, ...SUN, 0.011, 9.6, 6.9, 4.2, 0, 0, 0, 0, 0, 0]], flames = [], steam = [], halos = [], pivots = {}, moves = [], MIRRORED = ['house:brickw,plasterw,art,plaster,cloth'];
// The galleries and the house north of the bath are one part, so that the water can show them again.
let HOUSE = false; const house = (on) => { HOUSE = on; part(on ? 'house' : ''); if (on) pivots.house = [0, WL, -47]; };
const NAMES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'], sideOf = (x, z) => NAMES[((Math.round(Math.atan2(x, -z) / TAU * 8) % 8) + 8) % 8];
L.sides((x, y, z) => (Math.hypot(x, z) < 12 ? '' : sideOf(x, z)));
const GROUND = { side: 'ground' };

// ---- what things are made of ---------------------------------------------------------------------------------------
const worked = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o), carved = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r' }, o), CUT = (n, o) => ON({ c: n + '-c', r: n + '-r', rk: 'cut' }, o);
const BACK = [0.80, 0.60, 0.38], NONE = [0, 0, 0];                           // sunlight the bath throws back into the western gallery
const DRAWN = {
  brick: [[0.480, 0.223, 0.110], worked('brick', { gloss: 0.5 })],
  brickw: [[0.480, 0.223, 0.110], worked('brick', { gloss: 0.5, caustic: BACK })],
  pave: [[0.512, 0.252, 0.127], worked('pave', { gloss: 0.7 })],
  bath: [[0.470, 0.260, 0.150], worked('pave', { gloss: 0, caustic: NONE, tint: [0.92, 1.03, 1.18] })],
  plaster: [[0.765, 0.682, 0.531], worked('plaster', { gloss: 0.4 })],
  plasterw: [[0.765, 0.682, 0.531], worked('plaster', { gloss: 0.4, caustic: BACK })],
  earth: [[0.420, 0.270, 0.160], worked('plaster', { gloss: 0.2, tint: [0.55, 0.40, 0.30] })],
  wood: [[0.155, 0.064, 0.024], worked('wood', { gloss: 0.9 })],
  woodw: [[0.155, 0.064, 0.024], worked('wood', { gloss: 0.7, caustic: BACK })],
  art: [[0.357, 0.149, 0.091], carved('art', { gloss: 1.0 })],
  bathwood: [[0.155, 0.064, 0.024], worked('wood', { gloss: 0, caustic: NONE, tint: [1.3, 1.25, 1.2] })],
  table: [[0.148, 0.077, 0.055], carved('table', { gloss: 0, open: 0.3, top: 1, tint: [1.55, 1.35, 1.25] })],
  things: [[0.519, 0.337, 0.225], carved('things', { gloss: 1.0, open: 0.3 })],
  leaf: [[0.240, 0.246, 0.076], CUT('leaf', { rough: 0.72, gloss: 0.6, thin: 0.35 }), { sheet: true, cut: at('ind-s/leaf.cut') }],
  green: [[0.300, 0.320, 0.090], CUT('leaf', { rough: 0.66, gloss: 0.7, thin: 0.5, sway: 0.16 }), { sheet: true, cut: at('ind-s/leaf.cut') }],
  cloth: [[0.407, 0.249, 0.183], { c: 'cloth-c', rough: 0.86, gloss: 0.5, thin: 0.45, sway: 0.30 }, { sheet: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, on, lump, made, stick, pipe, lath } = stuffs(['brick', 'clay', 'slip', 'cream', 'copper', 'gold', 'shell', 'lapis', 'carnel', 'cedar', 'reed', 'rope', 'linen', 'bark', 'pitch', 'steat'], 'things', { centred: true });
const PIX = 2048, V = (y) => 1 - y / PIX, T = {}, BR = 12.5;                // BR: units one picture of bricks covers
for (const [n, [y, h, m]] of Object.entries(BANDS)) { const e = ['gold', 'pitch', 'cream', 'slip'].includes(n) ? 8 : 1.5; T[n] = { v0: V(y + h - e), v1: V(y + e), h: h - 2 * e, m, n: PIX / m }; }
L.trims({ w: 12, bands: T });
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PIX, V(y + 3 + (h - 6) * (1 - b))]; };
const picture = (name, o, u, v, w, h, opt) => plane((opt && opt.m) || 'art', o, u, v, w, h, ON({ uv: (s, t) => spot(name, s, t) }, opt));
// a run of a band on a flat board: from o, along u, its upper edge towards v
const strip = (band, o, u, v, w, h, opt) => { const B = T[band], k = Math.max(1, Math.round(w * B.h / (B.m * h))) / B.n, a = (opt && opt.u0) || 0; plane((opt && opt.m) || 'art', o, u, v, w, h, ON({ vert: true, nu: Math.max(1, Math.ceil(w / 3.2)), uv: (s, t) => [a + s * k, B.v0 + (B.v1 - B.v0) * t] }, opt)); };
let board = 0; const grain = (across, along, k) => [(((k === undefined ? board : k) % 4) + 0.07 + 0.86 * across) / 4, along / 6 + (k === undefined ? board : k) * 0.37];       // one board of the four on the picture of wood
// a squared timber from p to q, w wide along `across`, d thick; every 3 units its light is taken anew
function beam(p, q, w, d, o) {
  o = o || {}; const u = add3(q, p, -1), len = Math.hypot(...u), D = nrm(u), A = nrm(o.across || cross(Math.abs(D[1]) > 0.9 ? [0, 0, 1] : UP, D)), B = cross(D, A), C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], skip = o.skip || ''; board++; const k0 = board;
  C.forEach((c, i) => { if (skip.includes(String(i))) return; const e = C[(i + 1) % 4], a = add3(add3(p, A, c[0] * w / 2), B, c[1] * d / 2), f = [e[0] - c[0], e[1] - c[1]], l = i % 2 ? d : w; plane(o.m || (HOUSE ? 'woodw' : 'wood'), a, add3(A.map((x) => x * f[0] / 2), B, f[1] / 2), D, l, len, ON({ vert: true, nv: Math.max(1, Math.ceil(len / 3.4)), uv: (s, t) => grain(s, t * len, k0) }, o)); });
  if (o.ends) for (const [e, g] of [[p, -1], [q, 1]]) plane(o.m || (HOUSE ? 'woodw' : 'wood'), add3(add3(e, A, -w / 2 * g), B, -d / 2), A.map((x) => x * g), B, w, d, ON({ vert: true, uv: (s, t) => grain(s, t * d, k0) }, o));
}
const burn = (x, y, z, r, c) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, 1]);
const M = (m, x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r)), ball = (f, r, m, tint, n, S) => geo('things', new THREE.SphereGeometry(r, ...(n || [10, 7])), m, ON(lump(f, tint), S)), hoop = (f, r, w, m, tint, n, S) => geo('things', new THREE.TorusGeometry(r, w, ...(n || [5, 16])), m, ON(lump(f, tint), S));
const leafed = (n) => { const [X, Y, W, H] = LEAF[n]; return (u, v) => [(X + 3 + (W - 6) * u) / 2048, 1 - (Y + 3 + (H - 6) * (1 - v)) / 1024]; }, SEEN = {}; for (const n of Object.keys(LEAF)) SEEN[n] = leafed(n);
// a card of leaves: its middle c, r and u half its sides, n(corner) the way the light finds it
function card(name, c, r, u, n, o) {
  if (HOUSE) part(''); const f = SEEN[name], P = [], N = [], U = []; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = add3(add3(c, r, a), u, b); P.push(...p); N.push(...(typeof n === 'function' ? n(p) : n)); U.push(...f((a + 1) / 2, (b + 1) / 2)); }
  mesh((o && o.m) || 'leaf', P, N, U, [0, 1, 2, 0, 2, 3], null, o); if (HOUSE) part('house');
}
// a plant of crossed cards that stands at (x, y, z), w wide and h high
const tuft = (name, x, y, z, w, h, k, o, n) => { for (let i = 0; i < (n || 2); i++) { const a = k + i * Math.PI / (n || 2), c = [Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2]; card(name, [x, y + h / 2 - 0.05, z], c, [0, h / 2, 0], (p) => nrm([(p[0] - x) / w, 0.75, (p[2] - z) / w]), o); } };
const BLOOM = [1.12, 0.92, 0.78];     // flowers keep their warm pink under a blue sky
// a shrub: its foot, how wide and high; twigs lean out all round, the outer ones lower
function shrub(name, x, y, z, w, h, n, seed, o) {
  const r = rng(seed); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.5, k = Math.sqrt((i + 0.4) / n), d = w * 0.36 * k, l = h * (0.98 - 0.42 * k + 0.14 * (r() - 0.5)), b = a + Math.PI / 2 + (r() - 0.5) * 0.7, s = l * (0.40 + 0.06 * r()), lean = 0.62 * k, up = nrm([Math.cos(a) * lean, 1, Math.sin(a) * lean]), v = 0.88 + 0.26 * r(); card(name, [x + Math.cos(a) * d * 0.55 + up[0] * l / 2, y + up[1] * l / 2, z + Math.sin(a) * d * 0.55 + up[2] * l / 2], [Math.cos(b) * s, 0, Math.sin(b) * s], up.map((q) => q * l / 2), (p) => nrm([(p[0] - x) / w * 1.3, 0.5 + 0.5 * (p[1] - y) / h, (p[2] - z) / w * 1.3]), ON({ m: 'green', tint: name === 'oleander' ? BLOOM.map((c) => c * v) : [v, v, v] }, o)); }
}
// one that lies
const lying = (name, x, y, z, w, d, a, o) => { const c = Math.cos(a), s = Math.sin(a); card(name, [x, y, z], [c * w / 2, 0, s * w / 2], [s * d / 2, 0, -c * d / 2], UP, ON({ side: 'ground' }, o)); };
const along = (A, t) => { const n = A.length - 1, i = Math.min(n - 1, Math.floor(t * n + 1e-6)); return mix(A[i], A[i + 1], t * n - i); };       // a profile given by its heights, all the way t from 0 to 1
const WALL = (o, u, a, b, c, d, off) => (s, t) => [((off || 0) + o[0] * Math.abs(u[0]) + o[2] * Math.abs(u[2]) + mix(a, b, s) * Math.sign(u[0] + u[2])) / BR, (o[1] + mix(c, d, t) - FL) / BR];
// a wall that looks to u x UP: o its lower corner, w long, h high; holes: [from, to, bottom, top], cut `deep` into it
function wall(m, o, u, w, h, holes, opt) {
  opt = opt || {}; holes = holes || []; const X = [0, w], n = cross(u, UP), d = opt.deep || 1.1; for (const q of holes) X.push(q[0], q[1]); X.sort((a, b) => a - b); const P = (x, y, z) => add3(add3(add3(o, u, x), UP, y), n, -z);
  const piece = (a, b, c, e) => plane(m, P(a, c, 0), u, UP, b - a, e - c, ON({ k: 0.5, uv: WALL(o, u, a, b, c, e) }, opt));
  for (let i = 0; i + 1 < X.length; i++) { const a = X[i], b = X[i + 1]; if (b - a < 1e-4) continue; let y = 0; for (const q of holes.filter((q) => q[0] < b - 1e-4 && q[1] > a + 1e-4).sort((c, e) => c[2] - e[2])) { if (q[2] > y + 1e-4) piece(a, b, y, q[2]); y = q[3]; } if (y < h - 1e-4) piece(a, b, y, h); }
  const R = ON(opt, { vert: true }); if (m === 'plasterw') m = 'plaster'; for (const [a, b, c, e] of holes) {
    const f = (z0, len) => (s, t) => [(z0 + s * len) / BR, (o[1] + mix(c, e, t) - FL) / BR], g = (s, t) => [mix(a, b, s) / BR, t * d / BR]; plane(m, P(a, c, 0), neg(n), UP, d, e - c, ON(R, { nv: 2, uv: f(0, d) })); plane(m, P(b, c, d), n, UP, d, e - c, ON(R, { nv: 2, uv: f(3, d) }));
    plane(m, P(a, e, d), u, n, b - a, d, ON(R, { nu: 2, uv: g })); if (c > 0.01) plane(m, P(a, c, 0), u, neg(n), b - a, d, ON(R, { nu: 2, uv: g }));
  }
}
// a pier of brick, each side lit finely
function pier(m, x, z, w, d, y0, y1, o) { for (const [u, a, b] of [[[1, 0, 0], w, d], [[0, 0, -1], d, w], [[-1, 0, 0], w, d], [[0, 0, 1], d, w]]) { const n = cross(u, UP), p = [x - u[0] * a / 2 + n[0] * b / 2, y0, z - u[2] * a / 2 + n[2] * b / 2]; plane(m, p, u, UP, a, y1 - y0, ON({ k: 0.42, uv: (s, t) => [(s * a + (u[0] ? 0 : 0.78)) / BR, (mix(y0, y1, t) - FL) / BR] }, o)); } }
// a flat slab seen from above and from its rim
const slab = (m, x0, x1, y0, y1, z0, z1, o) => { const q = (o && o.q) || BR; plane(m, [x0, y1, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, ON({ vert: true, nu: Math.ceil((x1 - x0) / 4), nv: Math.ceil((z1 - z0) / 4), uv: (s, t) => [mix(x0, x1, s) / q, -mix(z1, z0, t) / q] }, o)); for (const [p, u, w] of [[[x0, y0, z1], [1, 0, 0], x1 - x0], [[x1, y0, z1], [0, 0, -1], z1 - z0], [[x1, y0, z0], [-1, 0, 0], x1 - x0], [[x0, y0, z0], [0, 0, 1], z1 - z0]]) plane(m, p, u, UP, w, y1 - y0, ON({ vert: true, nu: Math.ceil(w / 4), uv: (s, t) => [s * w / q, mix(y0, y1, t) / q] }, o)); };
const disc = (f, r, m, tint, S, n) => geo('things', new THREE.CircleGeometry(r, n || 9), m, ON(lump(f, tint), S));
// a length of dyed cotton (0..7 on their sheet): it hangs from o along u, w wide and h long; sag: how far its line hangs through
function cloth(i, o, u, w, h, S, seed, sag) {
  const n = cross(u, UP), r = rng(seed || Math.round(o[0] * 7 + o[2] * 13 + i)), a = 0.16 + 0.10 * r(), f = 1.6 + 1.3 * r(), p = r() * 6, q = (r() - 0.5) * 0.3;
  sheet('cloth', (s, t) => { const b = 1 - t, fold = a * (0.45 + 0.55 * b) * Math.sin(s * TAU * f + p + b * 0.7) + a * 0.5 * Math.sin(s * TAU * f * 2.3 + p * 2) * b, x = s * w * (1 - 0.03 * b) + 0.015 * w * b; return add3(add3(add3(o, u, x), UP, -h * b - (sag || 0) * Math.sin(s * Math.PI) * 0.3 + 0.06 * b * Math.sin(s * 9 + p)), n, fold + q * b * b * 2); }, 9, 6, 1, 1, ON({ vert: true, uv: (s, t) => [(i + 0.012 + 0.976 * s) / 8, 0.004 + 0.992 * t] }, S));
}
// a clay lamp with its flame
function lamp(x, y, z, k, S, a) { const m = xf(x, y, z, a || 0, k || 1); made('slip', pf(0.30, 0).c(0.62, 0.26, 0.10, 3).l(0.56, 0.32).c(0.10, 0.12, 0.2, 2).l(0, 0.12), 12, m, S); const p = new V3(0.44, 0.42, 0).applyMatrix4(m); flames.push([p.x, p.y + 0.18, p.z, '', 0, 2.6 * (k || 1)]); burn(p.x, p.y + 0.45, p.z, 0.20, [230, 118, 42]); halos.push([p.x, p.y + 0.4, p.z, 3.0, 0.11, 0.055, 0.02, '']); }

// ---- painted pots: black on red ------------------------------------------------------------------------------------------
// what: jar, belly, beaker, bowl; `main` the band round its body; S its height; dark: what one sees inside
function pot(m, what, main, S, n, o) {
  const p = (r, h) => [r * S, h * S], A = (P, ...q) => { for (const [k, ...v] of q) if (k === 'b') P.band(v[0]); else P[k](...p(v[0], v[1]), ...v.slice(2)); return P; }, start = (r, h) => pf(...p(r, h)); n = n || 20;
  if (what === 'jar') { turn('art', A(start(0.16, 0), ['b', 'slip'], ['c', 0.30, 0.22, 0.10, 3], ['b', 'pitch'], ['l', 0.318, 0.25], ['b', main], ['c', 0.375, 0.60, 0.10, 5], ['b', 'pitch'], ['l', 0.372, 0.625], ['b', 'scales'], ['c', 0.235, 0.80, 0.14, 3], ['b', 'pitch'], ['l', 0.20, 0.83], ['b', 'slip'], ['c', 0.155, 0.90, -0.12, 2], ['c', 0.225, 0.99, -0.16, 3]), n, m, o); turn('art', pf(...p(0.225, 0.99)).band('pitch').l(...p(0.195, 1.0)).c(...p(0.13, 0.90), 0.12, 2).l(0, 0.86 * S), n, m, o); }
  else if (what === 'belly') { turn('art', A(start(0.20, 0), ['b', 'slip'], ['c', 0.46, 0.30, 0.13, 3], ['b', 'pitch'], ['l', 0.475, 0.335], ['b', main], ['c', 0.44, 0.66, 0.13, 4], ['b', 'pitch'], ['l', 0.42, 0.69], ['b', 'comb'], ['c', 0.26, 0.82, 0.10, 2], ['b', 'slip'], ['c', 0.23, 0.90, -0.12, 2], ['c', 0.32, 0.99, -0.16, 3]), n, m, o); turn('art', pf(...p(0.32, 0.99)).band('pitch').l(...p(0.29, 1.0)).c(...p(0.20, 0.90), 0.12, 2).l(0, 0.84 * S), n, m, o); }
  else if (what === 'beaker') { turn('art', A(start(0.20, 0), ['b', 'slip'], ['l', 0.23, 0.10], ['b', 'check'], ['l', 0.25, 0.28], ['b', main], ['c', 0.33, 0.78, 0.04, 3], ['b', 'pitch'], ['l', 0.345, 0.82], ['b', 'slip'], ['c', 0.42, 0.99, -0.08, 2]), n, m, o); turn('art', pf(...p(0.42, 0.99)).band('pitch').l(...p(0.40, 1.0)).l(...p(0.28, 0.6)).l(0, 0.55 * S), n, m, o); }
  else { turn('art', A(start(0.30, 0), ['b', 'slip'], ['l', 0.32, 0.10], ['c', 0.80, 0.55, 0.12, 4], ['b', main], ['l', 0.98, 0.92], ['b', 'pitch'], ['l', 1.0, 1.0]), n, m, o); turn('art', A(start(1.0, 1.0), ['b', 'slip'], ['l', 0.94, 1.0], ['b', 'comb'], ['l', 0.78, 0.62], ['b', 'slip'], ['c', 0, 0.22, -0.1, 4]), n, m, o); }
}

// ---- plants ------------------------------------------------------------------------------------------------------------------------
// a date palm: foot (x, y0, z), h high, its trunk leans by `lean` towards `way` (degrees from +x)
function palm(x, y0, z, h, lean, way, o) {
  o = o || {}; const S = o.S || { side: sideOf(x, z) }, r = rng(Math.round(x * 31 + z * 7) + 999), la = way * Math.PI / 180, cx = (t) => [x + Math.cos(la) * lean * t * t, y0 + h * t, z + Math.sin(la) * lean * t * t], N = 9, rows = Math.round(h / 1.6), f = of('bark'), R = o.r || 0.66;
  sheet('things', (s, t) => { const c = cx(t), a = -s * TAU, q = R * (1.25 - 0.45 * Math.min(1, t * 5) - 0.10 * t + 0.45 * step(0.90, 1, t)); return [c[0] + Math.cos(a) * q, c[1], c[2] + Math.sin(a) * q]; }, N, rows, 1, 1, ON(S, { vert: true, tint: [0.85, 0.74, 0.62], uv: (s, t) => f(s * 2, t * rows / 2) }));
  const [px, py, pz] = cx(1), n = o.n || 26, len = o.l || 7.6, seg = o.seg || 5, [X, Y, W, H] = LEAF.palm;
  for (let i = 0; i < n; i++) {
    const age = i / n, a = i * 2.39996 + r(), l = len * (0.86 + 0.26 * r()) * (i < 4 ? 0.78 : 1), up = 1.30 - 1.95 * age + 0.15 * (r() - 0.5), droop = 1.15 + 0.55 * r(), dry = age > 0.90, ca = Math.cos(a), sa = Math.sin(a), tw = (r() - 0.5) * 0.5, spine = [[0.2, 0.15]];
    for (let k = 1; k <= seg; k++) { const e = up - droop * Math.pow((k - 0.5) / seg, 1.35), p = spine[k - 1]; spine.push([p[0] + Math.cos(e) * l / seg, p[1] + Math.sin(e) * l / seg]); }
    const tint = dry ? [1.9, 1.0, 0.8] : [0.80 + 0.30 * r(), 0.90 + 0.22 * r(), 0.66 + 0.24 * r()];
    for (const q of [-1, 1]) sheet('leaf', (s, t) => { const d = along(spine.map((p) => p[0]), t), y = along(spine.map((p) => p[1]), t), w = s * l * 0.17, dn = -w * (0.45 + 0.35 * t), side = q * w + tw * t * w; return [px + ca * d - sa * side, py + y + dn + 0.1, pz + sa * d + ca * side]; }, 1, seg, 1, 1, ON(S, { vert: true, tint, flip: q < 0, uv: (s, t) => [(X + 4 + (W - 8) * t) / 2048, 1 - (Y + H / 2 + q * s * (H / 2 - 3)) / 1024] }));
  }
  for (let c = 0; c < (o.dates || 0); c++) { const a = 1.3 + c * 2.1, e = [px + Math.cos(a) * 1.25, py - 1.5, pz + Math.sin(a) * 1.25]; for (const b of [0, 1]) { const w = [Math.cos(a + b * 1.57 + 0.4) * 0.85, 0, Math.sin(a + b * 1.57 + 0.4) * 0.85]; card('date', e, w, [0, 1.35, 0], [Math.cos(a), 0.3, Math.sin(a)], ON(S, { tint: [1.5, 1.3, 1.1] })); } }
}
// the sacred fig: foot, where its crown's middle is, how wide and high it is
function pipal(foot, top, wide, high, seed, o) {
  o = o || {}; const r = rng(seed), S = o.S || { side: sideOf(foot[0], foot[2]) }, c = add3(foot, top), TWIG = [], dir = (v, k) => nrm([v[0] + (r() - 0.5) * k, v[1] + (r() - 0.5) * k * 0.7, v[2] + (r() - 0.5) * k]), G = { tint: [1.0, 0.94, 0.86] };
  const R0 = o.r || 1.7, fork = add3(foot, [top[0] * 0.35, top[1] * 0.46, top[2] * 0.35]);
  sheet('things', (s, t) => { const a = -s * TAU, k = R0 * along([1.9, 1.35, 1.08, 1.0, 1.02, 1.12], t) * (1 + (0.16 - 0.06 * t) * Math.sin(a * 5 + t * 1.6 + seed) + 0.07 * Math.sin(a * 9 - t * 2)), p = [mix(foot[0], fork[0], t * t), mix(foot[1] - 0.8, fork[1] + 0.8, t), mix(foot[2], fork[2], t * t)]; return [p[0] + Math.cos(a) * k, p[1], p[2] + Math.sin(a) * k]; }, 26, 7, 1, 1, ON(ON(S, G), { vert: true, uv: (s, t) => of('bark')(s * 4, t * 3) }));
  const bough = (p, to, rad, depth) => { const d = add3(to, p, -1), l = Math.hypot(...d), side = nrm(cross(d, dir(UP, 1.5))), a = add3(add3(p, d, 0.34), side, l * 0.13 * (r() - 0.5) * 2), b = add3(add3(add3(p, d, 0.70), side, -l * 0.11 * (r() - 0.5) * 2), UP, 0.05 * l); pipe('bark', [p, a, b, to], [rad, rad * 0.5], null, ON(ON(S, G), { segs: [7, 5, 3][depth], radial: [8, 5, 4][depth] })); return [p, a, b, to]; };
  const lobe = (a, y) => 0.66 + 0.66 * noise(Math.cos(a) * 1.5 + seed + y * 0.8, Math.sin(a) * 1.5 + 7), seat = (a, y, k) => [c[0] + Math.cos(a) * wide * k * lobe(a, y), c[1] + y * high * 0.40 * (0.55 + 0.5 * lobe(a, y)), c[2] + Math.sin(a) * wide * k * lobe(a, y)], n0 = o.limbs || 6;
  for (let i = 0; i < n0; i++) {
    const a = (i + 0.35 * r()) / n0 * TAU + seed, P = bough(add3(fork, [0, -0.4, 0]), seat(a, -0.45 + 0.5 * r(), 0.44 + 0.12 * r()), R0 * 0.44, 0);
    for (let j = 0; j < 4; j++) { const b = a + (j - 1.5) * 0.5 + (r() - 0.5) * 0.3, g = seat(b, (j % 2 ? 0.55 : -0.35) + 0.6 * (r() - 0.35), 0.72 + 0.26 * r()), Q = bough(j < 2 ? P[2] : P[3], g, R0 * 0.22, 1); for (let k = 0; k < 3; k++) { const z = b + (k - 1) * 0.36, h = seat(z, (g[1] - c[1]) / (high * 0.36) + (r() - 0.45) * 0.9, 0.82 + 0.18 * r()); bough(k ? Q[2] : Q[3], h, R0 * 0.085, 2); TWIG.push(h, [mix(Q[2][0], h[0], 0.5), mix(Q[2][1], h[1], 0.5), mix(Q[2][2], h[2], 0.5)]); } TWIG.push(g); }
  }
  for (let i = 0; i < 9; i++) { const Q = bough(fork, seat(r() * TAU, 0.95 + 0.4 * r(), 0.42 * r()), R0 * 0.2, 1); TWIG.push(Q[2], Q[3]); }
  const N = (p) => nrm([(p[0] - c[0]) / wide, (p[1] - c[1]) / high * 1.6 + 0.15, (p[2] - c[2]) / wide]), K = o.cards || 3; let i = 0;
  for (const t of TWIG) for (let k = 0; k < K; k++) { const q = add3(t, [(r() - 0.5) * 2.5, (r() - 0.45) * 2.2, (r() - 0.5) * 2.5]), out = dir(N(q), 1.5), s = (o.size || 1) * (1.75 + 0.7 * r()), a = nrm(cross(out, dir(UP, 0.5))), b = cross(out, a), v = 0.86 + 0.34 * r(); card(['pipal0', 'pipal1', 'pipal2'][i++ % 3], q, a.map((x) => x * s), b.map((x) => x * s * (b[1] < 0 ? -1 : 1)), N, ON(S, { m: 'green', tint: [v * (1 + 0.25 * r()), v * 1.04, v * 0.9] })); }
  return c;
}

// ---- the court, the walks round the bath, the ground beyond ----------------------------------------------------------------
{
  const run = (x, z) => [x / BR, -z / BR], bay = (m, x0, x1, z0, z1, y, k, o) => plane(m, [x0, y, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, ON(GROUND, ON({ k, uv: (s, t) => run(mix(x0, x1, s), mix(z1, z0, t)) }, o)));
  bay('pave', -13.2, 13.2, -13.2, -7, FL, 0.7); bay('pave', -13.2, 13.2, 7, 13.2, FL, 0.7); bay('pave', -13.2, -7, -7, 7, FL, 0.7); bay('pave', 7, 13.2, -7, 7, FL, 0.7);
  bay('pave', -30, 31, PS, -13.2, FL, 0.8); bay('pave', -30, 31, 13.2, 33, FL, 0.7); bay('pave', -30, -13.2, -13.2, 13.2, FL, 0.8); bay('pave', 13.2, 31, -13.2, 13.2, FL, 0.8);
  bay('pave', -50, -30, PS, 33, FL, 0.45); for (const q of [-1, 1]) bay('pave', q < 0 ? -36 : PX, q < 0 ? -PX : 36, -90, PS, FL, 0.55); bay('pave', -PX, PX, -90, PN, FL, 0.55);
  // round the table a floor of tiles with circles that cut one another, as one was found in Kalibangan
  const n = 12, R = 13.2, B = SPOTS.tile, f = (a) => { const i = Math.min(n - 1, Math.floor(a * n + 1e-6)), u = a * n - i; return i % 2 ? 1 - u : u; };
  sheet('art', (s, t) => [mix(-R, R, s), FL + 0.03, mix(R, -R, t)], n * 2, n * 2, R * 2, R * 2, ON(GROUND, { k: 1.0, uv: (s, t) => { const i = Math.round(s * n * 2), j = Math.round(t * n * 2), q = (k) => [0, 0.5, 1, 0.5][k % 4]; return [(B[0] + 3 + (B[2] - 6) * q(i)) / PIX, V(B[1] + 3 + (B[3] - 6) * q(j))]; } }));
  for (const [a, b, u, w] of [[-R - 0.25, R + 0.25, [1, 0, 0]], [R + 0.25, R + 0.25, [0, 0, -1]], [R + 0.25, -R - 0.25, [-1, 0, 0]], [-R - 0.25, -R - 0.25, [0, 0, 1]]]) { const c = cross(u, UP); strip('comb', [a - c[0] * 0.0 + u[0] * 0.0, FL + 0.045, b], u, neg(c), R * 2 + 0.5, 0.85, ON(GROUND, {})); void w; }
  // dry earth beyond the walls
  const E = (x0, x1, z0, z1) => sheet('earth', (s, t) => { const x = mix(x0, x1, s), z = mix(z1, z0, t); return [x, FL - 0.18, z]; }, 3, 3, x1 - x0, z1 - z0, ON(GROUND, { k: 0.12, uv: (s, t) => [mix(x0, x1, s) / 14, mix(z1, z0, t) / 14] }));
  E(-82, -50, -120, 80); E(-50, -36, -120, PS); E(-50, 42, 33, 80); E(-36, 60, -126, -90);
}
const slope = (x, z) => { const d = Math.max(0, x - 31.6); return -5.3 - d * 0.200 + 1.5 * (noise(x * 0.06 + 3, z * 0.06) - 0.46) * step(0, 7, d) + 0.5 * (noise(x * 0.21, z * 0.21 + 9) - 0.46) * step(0, 4, d); };
sheet('earth', (s, t) => { const x = 31.4 + 52 * s, z = mix(80, -126, t); return [x, slope(x, z), z]; }, 14, 44, 52, 206, ON(GROUND, { k: 0.2, uv: (s, t) => [s * 52 / 14, t * 206 / 14] }));

// ---- the bath --------------------------------------------------------------------------------------------------------------------
{
  const G = { side: 'ground' }, W = (o, u, w, h, v) => plane('bath', o, u, UP, w, h, ON(G, { k: 0.4, uv: (s, t) => [(v + s * w) / BR, t * h / BR] }));
  W([-PX, BOT, PS], [0, 0, -1], PS - PN, FL - BOT, 0); W([PX, BOT, PN], [0, 0, 1], PS - PN, FL - BOT, 3); W([PX, BOT, PS], [-1, 0, 0], PX * 2, FL - BOT, 5); W([-PX, BOT, PN], [1, 0, 0], PX * 2, FL - BOT, 7);
  plane('bath', [-PX, BOT, PS], [1, 0, 0], [0, 0, -1], PX * 2, PS - PN, ON(G, { k: 0.42, uv: (s, t) => [s * PX * 2 / BR, t * (PS - PN) / BR] }));
  // stairs down at both ends, their edges of wood set in pitch; at their foot a broad step across the bath
  const HW = 12.5, N = 8, RI = (FL - BOT - 0.2) / N, TR = 1.45, U = { uv: null };
  for (const [z0, q] of [[PS, -1], [PN, 1]]) {
    const face = q < 0 ? [-1, 0, 0] : [1, 0, 0], x0 = q < 0 ? HW : -HW, out = [0, 0, q];
    for (let i = 0; i < N; i++) {
      const y = FL - RI * (i + 1), z = z0 + q * TR * i, zz = z + q * TR, uv = (h, v) => (s, t) => [s * HW * 2 / BR, (v + t * h) / BR];
      plane('bath', [x0, y, z + q * 0.02], face, UP, HW * 2, RI, ON(G, { vert: true, nu: 8, uv: uv(RI, i * 0.39) })); plane('bath', [x0, y, zz], face, neg(out), HW * 2, TR - 0.02, ON(G, { vert: true, nu: 8, uv: uv(TR, i * 1.2) }));
      plane('bathwood', [x0, y + 0.02, zz + q * 0.01], face, neg(out), HW * 2, 0.34, ON(G, { vert: true, nu: 8, uv: (s, t) => grain(t, s * HW * 2, i) })); plane('bathwood', [x0, y - 0.30, zz + q * 0.03], face, UP, HW * 2, 0.32, ON(G, { vert: true, nu: 8, uv: (s, t) => grain(t, s * HW * 2, i + 1) }));
      for (const e of [-1, 1]) plane('bath', [e * HW, BOT, e * q > 0 ? z : zz], [0, 0, e * q > 0 ? q : -q], UP, TR, y - BOT, ON(G, { vert: true, nv: 2, uv: (s, t) => [(z + s * TR) / BR, t * (y - BOT) / BR] }));
    }
    const zl = z0 + q * TR * N, d = 5.2, h = 2.1; plane('bath', [q < 0 ? PX : -PX, BOT, zl + q * d], face, UP, PX * 2, h, ON(G, { vert: true, nu: 10, uv: (s, t) => [s * PX * 2 / BR, t * h / BR] })); plane('bath', [q < 0 ? PX : -PX, BOT + h, zl + q * d], face, neg(out), PX * 2, d, ON(G, { vert: true, nu: 10, nv: 2, uv: (s, t) => [s * PX * 2 / BR, t * d / BR] }));
  } void U;
  // its rim: bricks laid on edge, a line of pitch within
  const K = 1.35, y = FL + 0.16; for (const [p, u, w, c] of [[[-PX - K, 0, PS + K], [0, 0, -1], PS - PN + 2 * K, [1, 0, 0]], [[PX + K, 0, PN - K], [0, 0, 1], PS - PN + 2 * K, [-1, 0, 0]], [[PX, 0, PS + K], [-1, 0, 0], PX * 2, [0, 0, -1]], [[-PX, 0, PN - K], [1, 0, 0], PX * 2, [0, 0, 1]]]) {
    plane('pave', [p[0], y, p[2]], u, c, w, K, ON(G, { k: 0.8, flip: cross(u, c)[1] < 0, tint: [1.08, 1.05, 1.0], uv: (s, t) => [t * K / BR, s * w / BR] })); const o = add3([p[0], FL - 0.6, p[2]], c, K); plane('brick', o, u, UP, w, 0.76, ON(G, { vert: true, nu: Math.ceil(w / 4), flip: cross(u, UP)[0] * c[0] + cross(u, UP)[2] * c[2] < 0, uv: (s, t) => [t * 0.76 / BR, s * w / BR] }));
    plane('brick', [p[0], FL, p[2]], u, UP, w, 0.16, ON(G, { vert: true, nu: Math.ceil(w / 5), flip: cross(u, UP)[0] * c[0] + cross(u, UP)[2] * c[2] > 0, uv: (s, t) => [t * 0.16 / BR, s * w / BR] }));
  }
}

// ---- the galleries beside it ----------------------------------------------------------------------------------------------------
const ZP = Array.from({ length: 7 }, (_, i) => -18.4 - i * 9.6), GA = 25.6, GB = 35.2, ZG0 = -14.6, ZG1 = -79.0, HB = 9.55, HR = 11.6;      // piers, the beam's top, the roof
function eaves(q, W, PL, o, u, w, S, logs) { // the edge of a roof seen from the bath: ends of logs, a painted frieze, a parapet; o: where it begins, at the height 0
  const n = cross(u, UP), P = (a, y, z) => add3(add3([o[0], y, o[2]], u, a), n, z || 0); void q; void W;
  strip('pipal', P(0, HB + 0.72, 0.02), u, UP, w, 1.33, S); plane(PL, P(0, HB, 0), u, UP, w, 2.05, ON(S, { vert: true, nu: Math.ceil(w / 4), uv: (s, t) => [s * w / BR, t * 2 / BR] }));
  for (let i = 0; i < logs; i++) { const a = (i + 0.5) / logs * w; geo('things', new THREE.CircleGeometry(0.34, 7), new THREE.Matrix4().compose(new V3(...P(a, HB + 0.36, 0.30)), new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), new V3(...n)), new V3(1, 1, 1)), ON(lump('cedar', [0.95, 0.8, 0.7]), S)); }
  beam(P(0, HR + 0.30, 0.25), P(w, HR + 0.30, 0.25), 0.9, 0.55, ON(S, { m: 'plaster', across: n, uv: (s, t) => [t * w / BR, s * 0.07] })); // its cap
}
for (const q of [-1, 1]) {
  const w = q < 0, B = 'brickw', W = 'woodw', PL = 'plaster'; house(true);
  const rows = w ? [GA] : [GA, GB], len = ZG0 - ZG1;
  for (const X of rows) {
    for (const z of ZP) { pier(B, q * X, z, 3.125, 3.125, FL, HB - 2.2, {}); block('things', 2.3, 0.85, 6.4, xf(q * X, HB - 1.77, z), { r: 0.16, tint: [0.80, 0.72, 0.66], uv: on('cedar', 6.4) }); }
    beam([q * X, HB - 0.75, ZG0], [q * X, HB - 0.75, ZG1], 2.0, 1.25, { m: W, across: [1, 0, 0], ends: true });
  }
  // the carved face of the beam towards the bath
  if (w) strip('carved', [-GA + 1.02, HB - 1.33, ZG0], [0, 0, -1], UP, len, 1.15, {}); else strip('carved', [GA - 1.02, HB - 1.33, ZG1], [0, 0, 1], UP, len, 1.15, {});
  for (let i = 0; i < 26; i++) { const z = ZG0 - (i + 0.5) / 26 * len; geo('things', new THREE.CylinderGeometry(0.36, 0.36, GB - GA + 2.2, 6, 3, true).rotateZ(Math.PI / 2), xf(q * (GA + GB) / 2, HB + 0.30, z), lump('cedar', [0.70, 0.58, 0.50])); }
  plane(W, [Math.min(q * 24.2, q * 36.2), HB + 0.66, ZG1], [1, 0, 0], [0, 0, 1], 12, len, { vert: true, nu: 2, nv: 12, tint: [1.7, 1.5, 1.3], uv: (s, t) => [t * len / 6, s * 2] });
  slab('plaster', Math.min(q * 24.4, q * 36.2), Math.max(q * 24.4, q * 36.2), HB + 0.7, HR, ZG1, ZG0, { q: 14, tint: [0.62, 0.47, 0.34] });
  if (w) eaves(q, W, PL, [-24.3, 0, ZG0], [0, 0, -1], len, {}, 26); else eaves(q, W, PL, [24.3, 0, ZG1], [0, 0, 1], len, {}, 26);
  eaves(q, W, PL, [Math.min(q * 24.3, q * 36.2), 0, ZG0 + 0.05], [1, 0, 0], 11.9, {}, 5);
  if (w) { // the wall behind the western one: doors and niches, a dado of red
    const doors = [[15.3, 20.7], [34.5, 39.9], [53.7, 59.1]], o = [-GB, FL, ZG0], u = [0, 0, -1], D = 3.3; wall('plasterw', o, u, len, D, doors.map(([a, b]) => [a, b, 0, D]), { k: 0.45, tint: [0.50, 0.17, 0.10] });
    wall('plasterw', [-GB, FL + D, ZG0], u, len, HB + 0.7 - FL - D, [...doors.map(([a, b]) => [a, b, 0, 10.4 - D]), ...[7.0, 26.2, 45.4].map((a) => [a, a + 3.0, 1.9, 6.1])], { k: 0.5, tint: [0.62, 0.53, 0.42] }); plane('things', [-GB - 1.12, FL, ZG0], u, UP, len, 12, { vert: true, nu: 6, nv: 2, tint: [0.7, 0.5, 0.4], uv: (s, t) => of('pitch')(s * 9, t * 2) });
    for (const [a, b] of doors) { const z0 = ZG0 - a, z1 = ZG0 - b, x = -GB + 0.12; for (const z of [z0, z1]) beam([x, FL, z], [x, FL + 10.4, z], 0.5, 0.62, { m: 'woodw' }); beam([x, FL + 10.7, z0 + 1.1], [x, FL + 10.7, z1 - 1.1], 0.6, 0.75, { m: 'woodw', across: UP, ends: true }); }
    cloth(0, [-GB + 0.3, FL + 10.2, ZG0 - 34.6], u, 3.3, 9.6, {}, 3); cloth(4, [-GB + 0.3, FL + 10.2, ZG0 - 15.4], u, 3.1, 9.6, {}, 5); cloth(6, [-GB + 0.3, FL + 10.2, ZG0 - 53.8], u, 3.3, 9.6, {}, 8);
    for (const a of [7.0, 26.2, 45.4]) { lamp(-GB - 0.45, FL + D + 1.92, ZG0 - a - 1.5, 0.95, {}, 0); block('brick', 2.6, 1.9, 8.2, xf(-GB + 1.35, FL + 0.95, ZG0 - a - 1.5), { r: 0.1, tile: BR }); }
    pot(xf(-GB + 1.3, FL + 1.9, ZG0 - 5.6, 1), 'belly', 'circles', 2.3, 16); pot(xf(-GB + 1.3, FL + 1.9, ZG0 - 29.8, 2), 'jar', 'ibex', 3.0, 16); pot(xf(-GB + 1.4, FL + 1.9, ZG0 - 48.8, 2), 'belly', 'pipal', 2.5, 16); house(false);
    // cloth thrown over the parapet to dry, cushions of flowers on the roof
    house(true); for (const [i, z, l] of [[4, -24.5, 5.2], [2, -43.0, 4.6], [5, -47.0, 5.6], [1, -66.0, 4.8]]) cloth(i, [-24.3 + 0.55, HR + 0.62, z], [0, 0, -1], 3.7, l, {}, i + 11);
  } else { // a low parapet between the outer piers, a lattice over it
    for (let i = 0; i < 6; i++) { const z1 = ZP[i] - 1.56, z0 = ZP[i + 1] + 1.56, h = 2.9; for (const [x, u, z] of [[GB - 0.5, [0, 0, 1], z0], [GB + 0.5, [0, 0, -1], z1]]) wall('brick', [x, FL, z], u, z1 - z0, h, [], { vert: true, nu: 3 }); slab('plaster', GB - 0.75, GB + 0.75, FL + h, FL + h + 0.3, z0, z1, {}); }
    pot(xf(GB - 0.1, FL + 3.2, -23.4), 'belly', 'pipal', 2.4, 16); pot(xf(GB - 0.1, FL + 3.2, -40.8, 2), 'jar', 'circles', 3.2, 16);
  }
  house(false);
}

// ---- north: the house that closes the bath ------------------------------------------------------------------------------------------------
{
  const S = {}; house(true);
  const XP = [-GA, -15.7, -5.8, 5.8, 15.7, GA], Z = -80.2, ZW = -90, X0 = -36.2, W = 72.4, u = [1, 0, 0], H2 = 22.2;
  for (const x of XP) { pier('brickw', x, Z, 3.125, 3.125, FL, HB - 2.2, S); block('things', 6.4, 0.85, 2.3, xf(x, HB - 1.77, Z), { r: 0.16, tint: [0.80, 0.72, 0.66], uv: on('cedar', 6.4) }); }
  beam([-GA + 1, HB - 0.75, Z], [GA - 1, HB - 0.75, Z], 2.0, 1.25, { m: 'woodw', across: [0, 0, 1] }); strip('carved', [-GA + 1, HB - 1.33, Z + 1.02], u, UP, GA * 2 - 2, 1.15, S);
  for (let i = 0; i < 20; i++) geo('things', new THREE.CylinderGeometry(0.36, 0.36, 11.6, 6, 3, true).rotateX(Math.PI / 2), xf(mix(-23.4, 23.4, i / 19), HB + 0.30, -84.6), lump('cedar', [0.70, 0.58, 0.50]));
  plane('woodw', [-24.4, HB + 0.66, ZW], u, [0, 0, 1], 48.8, 11.6, { vert: true, nu: 10, nv: 2, tint: [1.7, 1.5, 1.3], uv: (s, t) => [s * 48.8 / 6, t * 2] }); eaves(0, '', 'plaster', [-24.3, 0, Z + 1.35], u, 48.6, S, 20);
  slab('plaster', X0, X0 + W, HB + 0.7, HR, ZW, -78.9, { tint: [0.70, 0.55, 0.42] });
  // below: a passage through the middle, two doors with curtains, niches with lamps
  const holes = [[32.6, 39.8, 0, 11.4], [17.6, 23.4, 0, 10.4], [49.0, 54.8, 0, 10.4], [26.6, 29.6, 5.0, 9.2], [42.8, 45.8, 5.0, 9.2], [9.6, 12.6, 5.0, 9.2], [59.8, 62.8, 5.0, 9.2]]; wall('plasterw', [X0, FL, ZW], u, W, HB + 0.7 - FL, holes, { k: 0.45, tint: [1, 0.97, 0.92] });
  for (const [a, b] of [holes[1], holes[2]]) { beam([X0 + a, FL, ZW + 0.1], [X0 + a, FL + 10.4, ZW + 0.1], 0.6, 0.5); beam([X0 + b, FL, ZW + 0.1], [X0 + b, FL + 10.4, ZW + 0.1], 0.6, 0.5); beam([X0 + a - 1, FL + 10.7, ZW + 0.1], [X0 + b + 1, FL + 10.7, ZW + 0.1], 0.6, 0.75, { across: [0, 0, 1], ends: true }); }
  cloth(6, [X0 + 17.7, FL + 10.2, ZW + 0.3], u, 3.6, 9.8, S, 2); cloth(0, [X0 + 51.2, FL + 10.2, ZW + 0.3], u, 3.5, 9.8, S, 4);
  for (const a of [26.6, 42.8, 9.6, 59.8]) lamp(X0 + a + 1.5, FL + 5.02, ZW - 0.5, 1.0, S, -Math.PI / 2); for (const [a, b] of [[17.6, 23.4], [49, 54.8]]) plane('things', [X0 + a - 0.2, FL, ZW - 1.12], u, UP, b - a + 0.4, 10.6, { vert: true, tint: [0.7, 0.5, 0.4], uv: (s, t) => of('pitch')(s, t) }); for (const a of [26.6, 42.8, 9.6, 59.8]) plane('plaster', [X0 + a - 0.1, FL + 4.9, ZW - 1.10], u, UP, 3.2, 4.4, { vert: true, tint: [0.9, 0.6, 0.4], uv: (s, t) => [s * 0.2, t * 0.3] });
  beam([X0 + 32.6, FL, ZW + 0.2], [X0 + 32.6, FL + 11.4, ZW + 0.2], 0.9, 0.8); beam([X0 + 39.8, FL, ZW + 0.2], [X0 + 39.8, FL + 11.4, ZW + 0.2], 0.9, 0.8); strip('carved', [X0 + 31.4, FL + 11.4, ZW + 0.35], u, UP, 9.6, 1.35, S); beam([X0 + 31.4, FL + 12.0, ZW + 0.1], [X0 + 41, FL + 12.0, ZW + 0.1], 0.48, 1.3, { across: [0, 0, 1], ends: true });
  for (const [x, v] of [[-3.6, [0, 0, -1]], [3.6, [0, 0, 1]]]) plane('brick', [x, FL, v[2] < 0 ? ZW : ZW - 16], v, UP, 16, 11.4, { vert: true, nu: 6, nv: 3, uv: (s, t) => [s * 16 / BR, t * 11.4 / BR] }); plane('woodw', [-3.6, FL + 11.4, ZW - 16], u, [0, 0, 1], 7.2, 16, { vert: true, nv: 6, tint: [1.4, 1.2, 1.1], uv: (s, t) => [s * 7.2 / 6, t * 3] }); plane('brick', [-3.6, FL + 0.02, ZW], u, [0, 0, -1], 7.2, 16, { vert: true, nv: 8, nu: 2, uv: (s, t) => [s * 7.2 / BR, t * 16 / BR] });
  // above: a veranda of timber with a rail of lattice, a wall of white plaster behind
  wall('plasterw', [X0, HR, ZW], u, W, H2 - HR + 0.4, [[33.3, 39.1, 0, 8.6], [21.4, 25.0, 2.6, 7.4], [47.4, 51.0, 2.6, 7.4], [11.6, 15.2, 2.6, 7.4], [57.2, 60.8, 2.6, 7.4]], { k: 0.4, tint: [1.0, 0.97, 0.90] }); plane('things', [X0, HR, ZW - 1.12], u, UP, W, 9, { vert: true, nu: 8, tint: [0.7, 0.5, 0.4], uv: (s, t) => of('pitch')(s * 8, t) });
  for (const a of [21.4, 47.4, 11.6, 57.2]) { card('lattice', [X0 + a + 1.8, HR + 5.0, ZW - 0.35], [1.8, 0, 0], [0, 2.4, 0], [0, 0, 1], { tint: [1.5, 1.4, 1.3] }); for (const [y, w] of [[HR + 7.65, 5.2], [HR + 2.4, 4.6]]) beam([X0 + a + 1.8 - w / 2, y, ZW + 0.1], [X0 + a + 1.8 + w / 2, y, ZW + 0.1], 0.6, 0.45, { across: [0, 0, 1], ends: true }); }
  strip('circles', [X0, HR + 9.0, ZW + 0.03], u, UP, W, 1.25, S); cloth(2, [-2.8, HR + 8.4, ZW + 0.25], u, 2.9, 7.9, S, 9);
  const zr = Z + 0.6; for (const x of XP) { beam([x, HR, zr], [x, H2 - 0.6, zr], 0.85, 0.85); for (const q of [-1, 1]) lath('cedar', [[x + q * 0.3, H2 - 3.6, zr], [x + q * 0.9, H2 - 2.0, zr], [x + q * 2.6, H2 - 1.0, zr]], 0.55, 0.42, null, { across: [0, 0, 1], segs: 4, tint: [0.8, 0.7, 0.62] }); } beam([-GA - 1.4, H2 - 0.6, zr], [GA + 1.4, H2 - 0.6, zr], 1.0, 0.95, { across: [0, 0, 1], ends: true }); strip('carved', [-GA - 1.4, H2 - 1.03, zr + 0.52], u, UP, GA * 2 + 2.8, 0.86, S);
  for (let i = 0; i < 5; i++) { const a = XP[i] + 0.45, b = XP[i + 1] - 0.45, k = Math.round((b - a) / 3.2), w = (b - a) / k; for (let j = 0; j < k; j++) card('lattice', [a + (j + 0.5) * w, HR + 2.05, zr], [w / 2, 0, 0], [0, 1.45, 0], [0, 0, 1], { tint: [1.35, 1.2, 1.05] }); beam([a, HR + 3.6, zr], [b, HR + 3.6, zr], 0.5, 0.34, { across: [0, 0, 1] }); }
  for (let i = 0; i < 24; i++) disc('cedar', 0.30, xf(mix(-34, 34, i / 23), H2 + 0.28, zr + 1.25), [0.95, 0.8, 0.7], S, 7); plane('woodw', [X0, H2 + 0.05, ZW], u, [0, 0, 1], W, zr + 1.0 - ZW, { vert: true, nu: 12, nv: 2, tint: [1.5, 1.35, 1.2], uv: (s, t) => [s * W / 6, t * 2] });
  slab('plaster', X0 - 0.4, X0 + W + 0.4, H2 + 0.05, H2 + 1.7, ZW - 14, zr + 0.95, { tint: [1.0, 0.95, 0.86] }); strip('scales', [X0 - 0.4, H2 + 0.62, zr + 0.98], u, UP, W + 0.8, 0.98, S);
  // its ends, seen from the walks
  for (const q of [-1, 1]) { const v = [0, 0, -q]; wall('brick', [q * 36.2, FL, q > 0 ? zr : ZW - 14], v, zr - ZW + 14, H2 - FL, [], { vert: true, nu: 6, nv: 6 }); }
  // on the roof a small upper room and a canopy of palm leaves
  { const x = 14, w = 13, z = -93, h = 5.6, y = H2 + 1.7; wall('brick', [x, y, z], u, w, h, [[2.0, 4.6, 1.2, 4.0], [7.6, 11.0, 0, 4.4]], { vert: true, nu: 2, nv: 2 }); plane('things', [x + 1, y, z - 1.1], u, UP, 11, 5, { vert: true, tint: [0.7, 0.5, 0.4], uv: (s, t) => of('pitch')(s, t) }); wall('brick', [x, y, z - 9], [0, 0, 1], 9, h, [], { vert: true, nu: 3, nv: 2 }); slab('plaster', x - 0.4, x + w + 0.4, y + h, y + h + 0.8, z - 9, z + 0.5, {}); cloth(7, [x + 7.7, y + 4.2, z + 0.2], u, 2.4, 4.1, S, 1); }
  { const x = -22, z = -91.5, w = 12, y = H2 + 1.7; for (const a of [0, 1]) for (const b of [0, 1]) beam([x + a * w, y, z - b * 6], [x + a * w, y + 4.6 - b * 0.5, z - b * 6], 0.34, 0.34); for (const b of [0, 1]) beam([x - 0.7, y + 4.6 - b * 0.5, z - b * 6], [x + w + 0.7, y + 4.6 - b * 0.5, z - b * 6], 0.34, 0.34); for (let i = 0; i < 4; i++) { const X = x + (i + 0.5) * w / 4; card('thatch', [X, y + 4.3, z + 0.3], [w / 8 + 0.3, 0, 0], [0, 0.9, 0.3], [0, 0.2, 1], { tint: [1.2, 1.1, 1.0] }); card('thatch', [X, y + 4.75, z - 3], [w / 8 + 0.3, 0, 0], [0, -0.25, -3.4], UP, { tint: [1.2, 1.1, 1.0] }); } }
  house(false);
}

// two great jars where the walk to the bath begins
for (const q of [-1, 1]) { const x = q * 15.6, z = -13.6, S = { side: q < 0 ? 'jarnw' : 'jarne' }; pot(xf(x, FL, z, q < 0 ? 0.6 : 2.2), 'jar', 'peacock', 7.2, 30, S); turn('art', pf(1.5, FL).band('slip').l(1.6, FL + 0.3).l(1.3, FL + 0.42).l(1.0, FL + 0.42), 18, xf(x, 0, z), S); shrub('oleander', x, FL + 6.5, z, 6.2, 4.9, 15, 5 + q, S); shrub('neem', x, FL + 6.4, z, 5.6, 2.8, 6, 8 + q, S); }
{ // flowers left on the water, a heron on the rim
  const r = rng(5); for (const [x, z, k] of [[-16.8, -21.5, 2.9], [-14.6, -19.4, 2.4], [-17.6, -26.8, 2.5], [-15.9, -31.0, 2.1], [16.9, -22.2, 2.8], [17.6, -27.5, 2.4], [14.8, -19.2, 2.2], [16.6, -61.5, 2.9], [14.4, -65.5, 2.4], [-16.8, -64.6, 2.8], [-14.8, -69.0, 2.3], [-17.2, -58.6, 2.2]]) { lying('pad', x, WL + 0.03 + 0.01 * r(), z, k, k, r() * 6, { tint: [0.9, 1.0, 0.9] }); if (r() < 0.62) { const w = 1.5 + 0.4 * r(); for (const a of [0.3, 1.87]) card('lotus', [x + 0.2, WL + w * 0.40, z], [Math.cos(a) * w / 2, 0, Math.sin(a) * w / 2], [0, w * 0.42, 0], [0, 0.8, 0.6], GROUND); } }
  use(at('ind-parts/egret.part'), xf(-21.0, FL + 0.16, -24.6, 1.05, 3.3), { side: 'nw' }); use(at('ind-parts/egret.part'), xf(21.2, FL + 0.16, -57.5, -2.2, 3.2), { side: 'n' });
}
// ---- the fig tree in the north-east; date palms --------------------------------------------------------------------------------------------
pipal([42.0, slope(42, -26) + 0.2, -26], [-1.6, 26.8, -1.5], 15.0, 15.5, 4, { S: { side: 'ne' }, r: 1.9 });
palm(-44.5, FL - 0.4, -24.5, 21, 3.6, 30, { dates: 2 }); palm(-49.5, FL - 0.4, -37, 24, 4.4, 200, {}); palm(-57, FL - 0.4, -9, 19, 3.0, 40, {}); palm(-59, FL - 0.4, 19, 21, 3.6, -30, { dates: 2 });
palm(-33.5, FL - 0.4, 38.5, 20, 3.2, -60, { dates: 2 }); palm(-23, FL - 0.4, 43, 23.5, 3.4, 170, {}); palm(38.5, slope(38.5, 21) - 0.3, 21.5, 19.5, 4.2, 140, { dates: 2 }); palm(44.5, slope(44.5, 31) - 0.3, 31, 22, 3.4, 60, {});
palm(-38, FL - 0.4, -106, 25, 3.0, 20, { n: 22, l: 9 }); palm(39, FL - 1.5, -101, 26, 3.4, 190, { n: 22, l: 9 }); palm(57, slope(57, 23) - 0.5, 23, 12.5, 2.4, 120, { n: 20 });
{ // what grows on the slope below the wall
  const r = rng(31), kinds = ['grass', 'oleander', 'neem', 'herb', 'grass', 'neem', 'reed']; for (let i = 0; i < 118; i++) { const x = 33.5 + 44 * Math.pow(r(), 1.25), z = mix(-58, 58, (i + r()) / 118), y = slope(x, z), n = kinds[Math.floor(r() * 7)], k = Math.min((2.6 + 2.2 * r()) * (1 + (x - 33) * 0.012), z > -16 && z < 20 ? 2.0 + (x - 33) * 0.075 : 9); tuft(n, x, y - 0.1, z, k * (n === 'neem' ? 1.5 : 1), k * (n === 'neem' ? 0.95 : 0.9), r() * 3, { side: sideOf(x, z), tint: [0.9 + 0.3 * r(), 0.95 + 0.2 * r(), 0.9] }, 2); }
}

// ---- east: the wall one looks over, and who sits on it ---------------------------------------------------------------------------------------
{
  const S = { side: 'e' }, z0 = ZG0 + 0.4, z1 = 33.4, h = 2.8; wall('brick', [31, FL, z0], [0, 0, 1], z1 - z0, h, [], { k: 0.6 }); wall('brick', [32.4, FL - 3.6, z1], [0, 0, -1], z1 - z0, h + 3.6, [], { vert: true, nu: 10 }); slab('plaster', 30.75, 32.65, FL + h, FL + h + 0.42, z0, z1, { side: 'e' });
  for (const z of [-13.0, 1.5, 14.8, 26.5]) { block('brick', 2.5, 1.0, 2.5, xf(31.7, FL + h + 0.92, z), ON(S, { r: 0.08, tile: BR })); }
  const y = FL + h + 0.42; pot(xf(31.7, y + 1.0, 1.5, 0.4), 'belly', 'pipal', 2.7, 18, S); shrub('oleander', 31.7, y + 3.2, 1.5, 4.4, 3.5, 11, 3, S); pot(xf(31.7, y + 1.0, 14.8, 1.4), 'belly', 'circles', 2.7, 18, S); shrub('herb', 31.7, y + 3.4, 14.8, 3.4, 3.0, 8, 4, S); pot(xf(31.7, y + 1.0, 26.5, 2.4), 'jar', 'ibex', 3.7, 18, { side: 'se' }); shrub('neem', 31.7, y + 4.2, 26.5, 4.6, 3.2, 10, 6, { side: 'se' }); pot(xf(31.7, y + 1.0, -13.0, 0.9), 'jar', 'pipal', 3.0, 18, { side: 'ne' });
  { // the peacock: its train of eyes falls over the wall and comes to rest on the floor
    const k = 4.2, z = -4.6, [X, Y, W, H] = LEAF.train; use(at('ind-parts/peacock.part'), xf(31.45, y, z, 0.10, k), S);
    const way = through([[31.32, y + 2.50, z - 1.75], [31.0, y + 2.10, z - 2.9], [30.45, y + 1.05, z - 4.0], [30.15, y - 0.30, z - 4.9], [29.95, y - 1.65, z - 5.7], [29.45, FL + 0.42, z - 6.6], [28.3, FL + 0.10, z - 7.7]]), face = [[-0.30, 0.94, -0.1], [-0.55, 0.80, -0.1], [-0.88, 0.45, 0], [-0.98, 0.18, 0], [-0.95, 0.30, 0], [-0.60, 0.80, 0], [-0.22, 0.97, 0]];
    for (const e of [0, 1]) sheet('leaf', (s, t) => { const c = way.p(t), q = Math.min(1, t + 0.02), d = add3(way.p(q), way.p(Math.max(0, q - 0.04)), -1), n0 = [0, 1, 2].map((i) => along(face.map((f) => f[i]), t)), b = nrm(cross(n0, d)), n = nrm(cross(d, b)), a = (s - 0.5) * 2, w = 0.34 + 1.30 * Math.pow(t, 0.62); return add3(add3(c, b, a * w), n, -a * a * w * 0.22 - 0.012 * e); }, 6, 12, 1, 1, ON(S, { vert: true, flip: !e, tint: e ? [0.5, 0.45, 0.4] : [2.1, 2.2, 2.3], uv: (s, t) => [(X + 4 + (W - 8) * t) / 2048, 1 - (Y + 3 + (H - 6) * s) / 1024] })); }
  { // a couch of cord before the wall, a cloth and a cushion on it
    const m = xf(26.2, FL, 7.4, 0.06), G = { tint: [0.95, 0.80, 0.70] }; for (const a of [-1, 1]) for (const b of [-1, 1]) made('cedar', pf(0.30, 0).l(0.34, 0.2).c(0.22, 0.7, -0.1, 2).c(0.40, 1.5, 0.12, 3).l(0.30, 1.75).l(0.36, 2.5).c(0.02, 3.0, 0.3, 3), 10, M(m, a * 2.3, 0, b * 4.9), ON(S, G)); for (const a of [-1, 1]) pipe('cedar', [[a * 2.3, 2.1, -4.9], [a * 2.3, 2.1, 4.9]], 0.22, m, ON(ON(S, G), { segs: 3, radial: 7 })); for (const b of [-1, 1]) pipe('cedar', [[-2.3, 2.1, b * 4.9], [2.3, 2.1, b * 4.9]], 0.22, m, ON(ON(S, G), { segs: 1, radial: 7 }));
    sheet('things', (s, t) => new V3(mix(-2.2, 2.2, s), 2.22 - 0.25 * Math.sin(s * Math.PI) * Math.sin(t * Math.PI), mix(4.8, -4.8, t)).applyMatrix4(m).toArray(), 3, 5, 1, 1, ON(S, { vert: true, uv: (s, t) => of('rope')(s * 3, t * 7) })); sheet('cloth', (s, t) => { const a = mix(-2.75, 2.75, s), e = Math.max(0, Math.abs(a) - 2.4); return new V3(Math.sign(a) * Math.min(Math.abs(a), 2.4 + e * 0.35), 2.42 - 0.20 * Math.cos(a * 0.65) - e * 2.6 + 0.02, mix(4.2, -1.6, t)).applyMatrix4(m).toArray(); }, 10, 3, 1, 1, ON(S, { vert: true, uv: (s, t) => [(4 + 0.02 + 0.96 * s) / 8, 0.004 + 0.55 * t] })); block('things', 3.4, 0.9, 1.6, M(m, 0, 2.75, -3.7), ON(S, { r: 0.4, tint: [0.75, 0.12, 0.08], uv: on('linen', 3.4) })); }
}

// ---- south: the potters' house --------------------------------------------------------------------------------------------------------------
{
  const S = { side: 's' }, Z = 27.6, XE = 31, W = 41, u = [-1, 0, 0], X = (a) => XE - a, H1 = 11.9, H2 = 25.0, y2 = FL + H1, k0 = { k: 0.55 };
  // ground storey: a door in a carved frame, windows with lattices
  const low = [[22.2, 27.8, 0, 10.4], [33.4, 36.9, 5.0, 8.9], [12.2, 15.7, 5.0, 8.9], [3.4, 6.9, 5.0, 8.9]], up = [[11.4, 16.6, 1.3, 9.9], [22.4, 26.2, 3.6, 8.2], [33.2, 37.0, 3.6, 8.2], [3.2, 7.0, 3.6, 8.2]];
  wall('brick', [XE, FL, Z], u, W, H1, low, k0); wall('brick', [XE, y2, Z], u, W, H2 - H1, up, k0); plane('things', [XE, FL, Z + 1.12], u, UP, W, H2, ON(S, { vert: true, nu: 6, nv: 4, tint: [0.7, 0.5, 0.4], uv: (s, t) => of('pitch')(s * 5, t * 3) }));
  strip('circles', [XE, y2 - 0.1, Z - 0.16], u, UP, W, 1.35, S); for (const [y, d, v] of [[y2 + 1.25, 0.16, neg([0, 0, -1])], [y2 - 0.1, 0.16, null]]) plane('plaster', v ? [XE, y, Z - d] : [XE, y, Z], u, v || [0, 0, -1], W, d, ON(S, { vert: true, nu: 8, flip: !v, uv: (s, t) => [s * W / BR, t * 0.02] }));
  for (const [q, y] of [[low, FL], [up, y2]]) for (const [a, b, c, e] of q) if (c > 2) { const x = X((a + b) / 2), w = (b - a) / 2, h = (e - c) / 2; card('lattice', [x, y + (c + e) / 2, Z + 0.45], [-w, 0, 0], [0, h, 0], [0, 0, -1], ON(S, { tint: [1.5, 1.35, 1.2] })); beam([x + w + 0.7, y + e + 0.28, Z - 0.05], [x - w - 0.7, y + e + 0.28, Z - 0.05], 0.55, 0.55, ON(S, { across: [0, 0, 1], ends: true })); beam([x + w + 0.4, y + c - 0.12, Z - 0.05], [x - w - 0.4, y + c - 0.12, Z - 0.05], 0.7, 0.24, ON(S, { across: [0, 0, 1], ends: true })); }
  { const a = X(22.2), b = X(27.8); for (const x of [a, b]) beam([x, FL, Z - 0.05], [x, FL + 10.4, Z - 0.05], 0.75, 0.7, S); strip('carved', [a + 1.3, FL + 10.35, Z - 0.42], u, UP, a - b + 2.6, 1.3, S); beam([a + 1.3, FL + 11.0, Z - 0.06], [b - 1.3, FL + 11.0, Z - 0.06], 0.7, 1.28, ON(S, { across: [0, 0, 1], ends: true })); cloth(1, [a - 0.4, FL + 10.1, Z + 0.25], u, 3.4, 9.7, S, 6); slab('brick', b - 1.2, a + 1.2, FL, FL + 0.55, Z - 2.2, Z, S); lamp(b - 2.6, FL + 6.0, Z - 0.75, 0.9, S, 0); stick('cedar', 1.5, 0.25, 1.4, xf(b - 2.5, FL + 5.86, Z - 0.65), S); }
  // ends of the roof's logs, the parapet
  for (let i = 0; i < 17; i++) for (const y of [FL + H2 - 2.6]) geo('things', new THREE.CylinderGeometry(0.36, 0.36, 1.5, 7, 1, false).rotateX(Math.PI / 2), xf(X((i + 0.5) / 17 * W), y, Z - 0.6), ON(S, lump('cedar', [0.85, 0.7, 0.62]))); slab('plaster', XE - W - 0.2, XE + 0.2, FL + H2, FL + H2 + 0.5, Z - 0.25, Z + 1.2, S);
  { // a balcony of timber with an awning
    const x0 = 24.6, x1 = 10.4, zf = 23.0, y = y2 + 1.2, w = x0 - x1; plane('wood', [x0, y, Z], u, [0, 0, -1], w, Z - zf, ON(S, { vert: true, nu: 5, nv: 2, flip: false, tint: [1.5, 1.4, 1.3], uv: (s, t) => [t * 0.8, s * w / 6] })); plane('wood', [x0, y - 0.4, zf], u, [0, 0, 1], w, Z - zf, ON(S, { vert: true, nu: 5, nv: 2, tint: [1.2, 1.1, 1.0], uv: (s, t) => [t * 0.8, s * w / 6] }));
    beam([x0 + 0.4, y - 0.35, zf], [x1 - 0.4, y - 0.35, zf], 0.7, 0.8, ON(S, { across: [0, 0, 1], ends: true })); strip('carved', [x0 + 0.4, y - 0.74, zf - 0.37], u, UP, w + 0.8, 0.78, S); for (const x of [x0, (x0 + x1) / 2, x1]) { beam([x, FL, zf], [x, y - 0.7, zf], 0.8, 0.8, S); for (const q of [-1, 1]) if ((q > 0) !== (x === x0) || x === (x0 + x1) / 2) lath('cedar', [[x + q * 0.3, y - 3.4, zf], [x + q * 0.8, y - 1.9, zf], [x + q * 2.3, y - 0.85, zf]], 0.5, 0.4, null, ON(S, { across: [0, 0, 1], segs: 4, tint: [0.8, 0.7, 0.62] })); beam([x, y, zf + 0.1], [x, y + 8.0, zf + 0.1], 0.42, 0.42, S); }
    for (let i = 0; i < 5; i++) card('lattice', [x0 - (i + 0.5) * w / 5, y + 1.75, zf + 0.05], [-w / 10, 0, 0], [0, 1.35, 0], [0, 0, -1], ON(S, { tint: [1.4, 1.25, 1.1] })); for (const x of [x0, x1]) card('lattice', [x, y + 1.75, (zf + Z) / 2], [0, 0, (Z - zf) / 2 * (x === x0 ? -1 : 1)], [0, 1.35, 0], [x === x0 ? 1 : -1, 0, 0], ON(S, { tint: [1.4, 1.25, 1.1] })); beam([x0 + 0.3, y + 3.25, zf + 0.05], [x1 - 0.3, y + 3.25, zf + 0.05], 0.5, 0.35, ON(S, { across: [0, 0, 1], ends: true })); for (const x of [x0, x1]) beam([x, y + 3.25, zf], [x, y + 3.25, Z], 0.4, 0.3, S); beam([x0 + 0.4, y + 8.0, zf + 0.1], [x1 - 0.4, y + 8.0, zf + 0.1], 0.36, 0.36, ON(S, { across: [0, 0, 1], ends: true }));
    for (let i = 0; i < 4; i++) { const xa = x0 - i * w / 4 - 0.05, ww = w / 4 - 0.1, c = [4, 2, 4, 2][i]; sheet('cloth', (s, t) => { const v = 1 - t, x = xa - s * ww, d = v * 7.2, over = Math.max(0, d - 5.6); return [x, y + 9.6 - Math.min(d, 5.6) * 0.27 - over * 0.92 - 0.35 * Math.sin(Math.min(1, d / 5.6) * Math.PI) - 0.05 * Math.sin(s * 9), Z - 0.1 - Math.min(d, 5.6) * 0.92 - over * 0.05]; }, 4, 8, 1, 1, ON(S, { vert: true, flip: false, uv: (s, t) => [(c + 0.012 + 0.976 * s) / 8, 0.004 + 0.55 * t] })); }
    pot(xf(x0 - 2.0, y, zf + 1.6, 1), 'belly', 'scales', 2.0, 14, S); shrub('herb', x0 - 2.0, y + 1.8, zf + 1.6, 2.6, 2.4, 6, 9, S); cloth(6, [x1 + 6.4, y + 3.5, zf - 0.35], u, 3.0, 4.6, S, 21); cloth(3, [x1 + 3.1, y + 3.5, zf - 0.35], u, 2.7, 3.6, S, 22); }
  // the side of the house over the lower roof, and that roof
  wall('brick', [XE - W, FL, Z + 16], [0, 0, -1], 16, H2, [], { k: 0.3 }); wall('brick', [XE, FL, Z], [0, 0, 1], 16, H2, [[5, 8.4, 16, 20.4]], { k: 0.3 }); plane('things', [XE - 1.1, FL + 14, Z + 3], [0, 0, 1], UP, 8, 8, { vert: true, tint: [0.7, 0.5, 0.4], uv: (s, t) => of('pitch')(s, t) });
  // the lower wing with the potters' stall
  const ZL = 30.6, xw = -10, wl = 22, hl = 11.4; wall('plaster', [xw, FL, ZL], u, wl, hl, [[13.6, 18.8, 0, 10.0], [4.6, 8.0, 5.0, 8.8]], { k: 0.5, tint: [1.0, 0.96, 0.88] }); plane('things', [xw, FL, ZL + 1.12], u, UP, wl, 11, { vert: true, tint: [0.7, 0.5, 0.4], uv: (s, t) => of('pitch')(s, t) }); wall('plaster', [xw - wl, FL, ZL + 13], [0, 0, -1], 13, hl, [], { k: 0.3, tint: [1.0, 0.96, 0.88] });
  for (let i = 0; i < 10; i++) disc('cedar', 0.34, xf(xw - (i + 0.5) * wl / 10, FL + hl - 1.7, ZL - 0.05, Math.PI), [0.95, 0.8, 0.7], { side: 'sw' }); slab('plaster', xw - wl - 0.2, xw, FL + hl, FL + hl + 0.45, ZL - 0.25, ZL + 13, { side: 'sw' }); card('lattice', [xw - 6.3, FL + 6.9, ZL + 0.45], [-1.7, 0, 0], [0, 1.9, 0], [0, 0, -1], { side: 'sw', tint: [1.5, 1.35, 1.2] });
  { const Q = { side: 'sw' }, a = xw - 13.6, b = xw - 18.8; for (const x of [a, b]) beam([x, FL, ZL - 0.05], [x, FL + 10, ZL - 0.05], 0.7, 0.6, Q); beam([a + 1, FL + 10.3, ZL - 0.05], [b - 1, FL + 10.3, ZL - 0.05], 0.6, 0.7, ON(Q, { across: [0, 0, 1], ends: true })); strip('stripe', [xw, FL + 3.4, ZL - 0.04], u, UP, 13.0, 0.8, Q); }
  { // shelves of pots under palm leaves on four posts
    const Q = { side: 'sw' }, x0 = -11.6, x1 = -23.0, za = 23.6, zb = 29.6, h = 10.2; for (const x of [x0, x1]) for (const z of [za, zb]) pipe('cedar', [[x, FL, z], [x + 0.1, FL + h + (z === zb ? 1.5 : 0), z]], [0.27, 0.22], null, ON(Q, { segs: 3, radial: 7, tint: [0.9, 0.75, 0.65] })); for (const [z, y] of [[za, FL + h], [zb, FL + h + 1.5]]) pipe('cedar', [[x0 + 0.8, y, z], [x1 - 0.8, y, z]], 0.22, null, ON(Q, { segs: 4, radial: 6, tint: [0.9, 0.75, 0.65] }));
    for (let i = 0; i < 4; i++) { const X = x0 - (i + 0.5) * (x0 - x1) / 4; for (const [e, y, z, d] of [[0.25, FL + h + 0.42, 25.2, -2.2], [0, FL + h + 1.32, 28.4, -2.4]]) card('thatch', [X, y + e, z], [-(x0 - x1) / 8 - 0.35, 0, 0], [0, -0.55, d], [0, 1, -0.2], ON(Q, { tint: [1.15, 1.05, 0.95] })); card('thatch', [X, FL + h - 0.35, 22.95], [-(x0 - x1) / 8 - 0.35, 0, 0], [0, -0.75, -0.12], [0, 0.3, -1], ON(Q, { tint: [1.2, 1.1, 1.0] })); }
    const forms = [['jar', 'peacock'], ['belly', 'pipal'], ['beaker', 'ibex'], ['belly', 'circles'], ['jar', 'scales'], ['bowl', 'comb'], ['belly', 'ibex'], ['jar', 'pipal']], r = rng(12); for (let j = 0; j < 3; j++) { const y = FL + 1.5 + j * 2.75, z = 26.0 + j * 1.35; block('things', x0 - x1 - 0.9, 0.24, 1.5, xf((x0 + x1) / 2, y, z), ON(Q, { r: 0.05, tint: [0.95, 0.8, 0.7], uv: on('cedar', 11) })); for (const x of [x0 - 1, (x0 + x1) / 2, x1 + 1]) stick('cedar', 0.3, y - FL, 0.9, xf(x, (y + FL) / 2 - 0.1, z), Q); for (let i = 0; i < 6; i++) { const [f, b] = forms[(i * 3 + j * 2) % 8], sz = f === 'bowl' ? 0.85 : f === 'jar' ? 2.25 : 1.75, x = x0 - 1.35 - i * 1.74; pot(xf(x + 0.2 * (r() - 0.5), y + 0.12, z, r() * 6), f, b, sz * (0.9 + 0.15 * r()), 12, Q); } }
    // the wheel he throws on, a lump of clay growing into a jar
    const m = xf(-17.4, FL, 21.0); made('cedar', pf(0.4, 0).l(0.4, 0.8).l(1.95, 0.85).l(2.0, 1.1).l(1.95, 1.25).l(0, 1.25), 26, m, ON(Q, { tint: [1.0, 0.85, 0.75] })); made('clay', pf(0.62, 1.25).c(1.02, 2.1, 0.12, 4).c(0.62, 3.0, 0.14, 4).c(0.80, 3.4, -0.2, 2).l(0.66, 3.4).l(0.5, 3.0).l(0, 2.6), 22, m, ON(Q, { tint: [0.60, 0.50, 0.44] })); stick('cedar', 2.4, 0.3, 1.2, xf(-14.0, FL + 1.3, 21.6, 0.3), Q); for (const q of [-1, 1]) stick('cedar', 0.3, 1.2, 1.0, xf(-14 + q * 0.9, FL + 0.6, 21.6 - q * 0.28, 0.3), Q);
    for (const [x, z, f, b, k] of [[-25.6, 22.4, 'jar', 'peacock', 6.2], [-27.9, 24.4, 'belly', 'circles', 4.3], [-25.0, 26.4, 'jar', 'ibex', 5.2], [-8.6, 25.4, 'belly', 'peacock', 4.6], [-6.0, 24.0, 'belly', 'pipal', 3.2]]) pot(xf(x, FL, z, x), f, b, k, 22, { side: x < -12 ? 'sw' : 's' }); }
}
{ // the bull rests in the sun before the house, barley heaped beside him
  const S = { side: 'se' }; use(at('ind-parts/zebu.part'), xf(20.0, FL, 17.6, -2.05, 4.5), ON(S, { tint: [0.74, 0.70, 0.65] })); const r = rng(9); for (let i = 0; i < 9; i++) lying('barley', 11.4 + 3.2 * r(), FL + 0.10 + 0.05 * i, 18.6 + 2.6 * r(), 2.6, 2.6, r() * 6, { tint: [1.0, 0.95, 0.85] }); for (let i = 0; i < 5; i++) tuft('barley', 11.8 + 2.2 * r(), FL, 19.2 + 1.8 * r(), 2.2, 1.3, r() * 3, S, 2);
  made('steat', pf(1.5, 0).c(2.1, 0.9, 0.10, 3).l(2.1, 1.3).l(1.8, 1.3).c(1.2, 0.5, 0.1, 3).l(0, 0.5), 20, xf(13.4, FL, 15.2), ON(S, { tint: [0.9, 0.85, 0.8] })); made('lapis', pf(1.86, 1.02).l(0, 1.02), 18, xf(13.4, FL, 15.2), ON(S, { tint: [0.7, 1.15, 0.34] }));
}

// ---- west: the well, the dyers' tubs and their cloth -----------------------------------------------------------------------------------------
{
  const S = { side: 'w' }; { // the well, its bricks laid as wedges; a rope over a forked frame
    const x = -23.0, z = 14.6, m = xf(x, FL, z), Q = { side: 'sw' }; turn('brick', pf(3.5, 0).l(3.4, 2.7).l(3.4, 3.0).l(2.4, 3.0).l(2.4, -3), 26, m, ON(Q, { tint: [1.0, 0.95, 0.9], uv: (t, q) => [t * 21 / BR, q.d / BR] })); made('pitch', pf(2.4, -0.6).l(0, -0.6), 16, m, Q);
    for (const q of [-1, 1]) pipe('cedar', [[q * 3.0, 0, 0], [q * 3.05, 8.6, 0]], [0.32, 0.24], m, ON(Q, { segs: 4, radial: 7, tint: [0.9, 0.75, 0.65] })); pipe('cedar', [[-3.7, 8.3, 0], [3.7, 8.3, 0]], 0.26, m, ON(Q, { segs: 3, radial: 7, tint: [0.9, 0.75, 0.65] })); made('cedar', pf(0.75, -0.3).l(0.55, 0).l(0.75, 0.3), 14, M(m, 0, 8.3, 0, 0, 1, 0, Math.PI / 2), Q); pipe('rope', [[0.0, 8.95, 0.0], [0.05, 8.2, 0.72], [0, 5.6, 0.75]], 0.085, m, ON(Q, { segs: 5, radial: 5 })); pot(M(m, 0, 3.9, 0.75), 'belly', 'comb', 1.8, 14, Q); pipe('rope', [[0, 8.2, -0.72], [0.4, 4.2, -1.9], [1.2, 3.05, -2.9], [2.4, 0.2, -3.9]], 0.085, m, ON(Q, { segs: 8, radial: 5 })); pot(xf(x + 4.6, FL, z - 1.8), 'belly', 'pipal', 2.8, 18, Q); pot(xf(x + 4.9, FL, z + 1.5, 2), 'jar', 'circles', 3.6, 18, Q); }
  const dye = [[-26.4, -9.2, [0.55, 0.035, 0.03]], [-27.6, -2.2, [0.030, 0.075, 0.38]], [-26.6, 5.0, [0.95, 0.46, 0.03]]]; for (const [x, z, c] of dye) { const m = xf(x, FL, z); turn('brick', pf(2.95, 0).l(2.85, 2.2).l(2.3, 2.25).l(2.25, 1.5), 24, m, ON(S, { uv: (t, q) => [t * 18 / BR, q.d / BR] })); made('linen', pf(2.28, 1.75).l(0, 1.75), 20, m, ON(S, { tint: c })); }
  pipe('cedar', [[-27.2, FL + 5.2, -4.6], [-26.9, FL + 1.4, -1.4]], 0.13, null, ON(S, { segs: 2, radial: 6 })); steam.push({ at: [-26.4, FL + 2.0, -9.2], w: 2.6, h: 5.0, ink: [0.62, 0.52, 0.44, 0.30] });
  for (const [X, ids, off] of [[-34.0, [0, 1, null, 2, 4, 3, null, 6, 5], 0], [-42.0, [7, null, 3, 6, 1, null, 0, 2, 4], 1.4]]) { const y = FL + 14.6; for (const z of [-13.5, -1.2, 11.1, 23.4]) pipe('cedar', [[X, FL, z + off], [X, y + 1.0, z + off]], [0.30, 0.22], null, ON(S, { segs: 4, radial: 7, tint: [0.9, 0.75, 0.65] })); pipe('cedar', [[X, y, -14.6 + off], [X, y, 24.5 + off]], 0.17, null, ON(S, { segs: 8, radial: 6, tint: [0.9, 0.75, 0.65] })); ids.forEach((c, i) => { if (c === null) return; const z = -13.0 + off + Math.floor(i / 3) * 12.3 + (i % 3) * 3.95; cloth(c, [X + 0.20, y + 0.1, z + 3.65], [0, 0, -1], 3.6, 13.2, S, i + 40, 0.5); }); }
  // the yard's wall with its gate
  wall('brick', [-50, FL, 33], [0, 0, -1], 49, 6.0, [[24, 30, 0, 6.0]], { k: 0.4, deep: 1.4 }); for (const [a, b] of [[-16, 3], [9, 33]]) slab('plaster', -51.6, -49.7, FL + 6.0, FL + 6.45, a, b, { side: 'w' }); for (const [x, z, f, b, k] of [[-47.2, -11.5, 'jar', 'peacock', 6.0], [-46.8, -6.0, 'belly', 'pipal', 4.4], [-47.4, 13.2, 'jar', 'circles', 5.6], [-46.6, 18.4, 'belly', 'ibex', 4.2]]) pot(xf(x, FL, z, z), f, b, k, 16, S);
}

// ---- the table: rosewood inlaid with shell, lapis and carnelian, on a foot of brick --------------------------------------------------------------
{
  const X = TABLE.x, Z = TABLE.z, r = TABLE.reach; part('table'); for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) plane('table', [sx > 0 ? 0 : -X, TOP, sz > 0 ? Z : 0], [1, 0, 0], [0, 0, -1], X, Z, { k: 1.5, uv: (s, t) => { const x = sx > 0 ? s * X : X - s * X, z = sz > 0 ? Z - t * Z : t * Z; return [x / r, 1 - z / r]; } });
  sweep('art', rect(-X, Z, X, -Z), true, pf(-0.62, TOP - 1.55).band('gold').l(-0.45, TOP - 1.50).band('carved').l(-0.24, TOP - 0.50).band('gold').l(0, TOP - 0.44).band('inlay').l(0.0, TOP - 0.06).band('gold').c(-0.06, TOP, 0.4, 2), FLOORP(0), { vert: true, every: 2.4 }); part('under');
  plane('things', [-X, TOP - 1.55, -Z], [1, 0, 0], [0, 0, 1], X * 2, Z * 2, { vert: true, nu: 2, nv: 2, uv: (s, t) => of('cedar')(s * 6, t * 6), tint: [0.6, 0.5, 0.45] });
  for (const [a, b, u, w] of [[-5.4, 4.6, [1, 0, 0], 10.8], [5.4, 4.6, [0, 0, -1], 9.2], [5.4, -4.6, [-1, 0, 0], 10.8], [-5.4, -4.6, [0, 0, 1], 9.2]]) { plane('brick', [a, FL, b], u, UP, w, TOP - 1.55 - FL, { vert: true, nu: 3, nv: 2, uv: (s, t) => [s * w / BR, t * (TOP - 1.55 - FL) / BR] }); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const m = xf(a * (X - 1.3), FL, b * (Z - 1.3)); made('copper', pf(0.50, 0).l(0.58, 0.05).l(0.52, 0.42).l(0.44, 0.46), 14, m); made('cedar', pf(0.44, 0.44).c(0.60, 0.85, 0.16, 3).c(0.34, 1.35, -0.12, 3).c(0.74, 2.05, 0.18, 4).c(0.48, 2.50, 0.12, 2).l(0.66, 2.62).l(0.66, 2.75), 14, m, { tint: [0.85, 0.62, 0.52] }); for (const y of [1.36, 2.52]) hoop('gold', y < 2 ? 0.37 : 0.51, 0.05, M(m, 0, y, 0, 0, 1, Math.PI / 2), null, [5, 16]); }
  part('');
}
part('ontable');
{
  const P = (x, z, ry, s) => xf(x, TOP + 0.005, z, ry, s), r = rng(8);
  { // north-west: a painted jar with lotus from the bath
    const m = P(-8.75, -6.95, 0.5, 1), G = (v) => new V3(...v).applyMatrix4(m).toArray(), D = (v) => new V3(...v).transformDirection(m).toArray(); pot(m, 'belly', 'peacock', 1.95, 32);
    for (const [x, y, z, w, k] of [[-0.15, 3.55, 0.1, 1.15, 0], [0.75, 3.00, 0.35, 1.05, 0], [-0.80, 2.95, -0.2, 0.95, 0], [0.35, 4.05, -0.35, 0.42, 1], [-0.55, 3.75, 0.55, 0.38, 1]]) { pipe('reed', [[x * 0.2, 1.7, z * 0.2], [x * 0.5, 2.3, z * 0.5], [x, y - 0.30, z]], 0.035, m, { segs: 6, radial: 5, tint: [0.35, 0.60, 0.22] }); for (const a of k ? [0.3, 1.87] : [0.35, 1.40, 2.45]) card(k ? 'bud' : 'lotus', G([x, y, z]), D([Math.cos(a), 0, Math.sin(a)]).map((v) => v * w / 2), [0, k ? w * 0.95 : w * 0.46, 0], D([0, 0.75, 0.65]), { tint: BLOOM }); }
    for (const [x, y, z, w, a] of [[0.95, 2.35, -0.35, 1.25, 0.5], [-0.85, 2.30, 0.55, 1.15, 2.3], [0.1, 2.25, 0.95, 1.05, 4.0]]) { pipe('reed', [[x * 0.15, 1.7, z * 0.15], [x * 0.6, 2.2, z * 0.6], [x, y - 0.02, z]], 0.032, m, { segs: 5, radial: 5, tint: [0.35, 0.60, 0.22] }); const n = nrm([x * 0.35, 1, z * 0.35]), u = nrm(cross(n, [Math.sin(a), 0, Math.cos(a)])), v = cross(n, u); card('pad', G([x, y, z]), D(u).map((q) => q * w / 2), D(v).map((q) => q * w / 2), D(n), {}); }
    { // one floats in a dish of water
      const d = P(-6.35, -7.75, 0.4, [1.15, 0.62, 1.15]), e = P(-6.35, -7.75, 0.4, 1), g = (v) => new V3(...v).applyMatrix4(e).toArray(), q = (v) => new V3(...v).transformDirection(e).toArray(); pot(d, 'bowl', 'comb', 0.80, 26); disc('lapis', 0.80, M(e, 0, 0.36, 0, 0, 1, -Math.PI / 2), [0.7, 1.15, 0.34], {}, 20);
      for (const a of [0.2, 1.25, 2.3]) card('lotus', g([0.08, 0.60, 0.02]), q([Math.cos(a), 0, Math.sin(a)]).map((v) => v * 0.50), [0, 0.25, 0], q([0, 0.8, 0.6]), { tint: BLOOM }); { const a = 2.2; card('pad', g([-0.36, 0.375, 0.34]), q([Math.cos(a), 0, Math.sin(a)]).map((v) => v * 0.33), q([-Math.sin(a), 0, Math.cos(a)]).map((v) => v * -0.33), UP, {}); } }
  }
  { // north-east: a trader's scales with his cubes of stone; carnelian beads in a dish
    const m = P(8.55, -7.05, -0.35, 1); block('things', 2.3, 0.24, 1.0, M(m, 0, 0.12, 0), { r: 0.05, tint: [0.75, 0.55, 0.46], uv: on('cedar', 2.4) }); made('copper', pf(0.26, 0.24).l(0.28, 0.32).c(0.085, 0.52, 0.2, 3).l(0.07, 2.55).c(0.02, 2.86, 0.3, 3), 14, m); for (const y of [0.9, 1.8]) hoop('gold', 0.085, 0.035, M(m, 0, y, 0, 0, 1, Math.PI / 2), null, [6, 14]);
    const tilt = 0.10, b = M(m, 0, 2.55, 0.10, 0, 1, 0, tilt); pipe('copper', [[-1.18, 0.0, 0], [-0.6, 0.03, 0], [0, 0.07, 0], [0.6, 0.03, 0], [1.18, 0, 0]], 0.042, b, { segs: 10, radial: 7 }); hoop('gold', 0.10, 0.03, M(b, 0, 0.09, 0), null, [6, 16]);
    for (const q of [-1, 1]) { const e = [q * 1.16 * Math.cos(tilt), 2.55 + q * 1.16 * Math.sin(tilt), 0.10], y = e[1] - 1.42; hoop('copper', 0.05, 0.018, M(m, e[0], e[1] - 0.05, e[2], 1.2), null, [5, 10]); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; pipe('rope', [[e[0], e[1] - 0.08, e[2]], [e[0] + Math.cos(a) * 0.46, y + 0.12, e[2] + Math.sin(a) * 0.46]], 0.014, m, { segs: 1, radial: 4 }); } made('copper', pf(0, 0).c(0.50, 0.14, 0.10, 4).l(0.50, 0.16).c(0, 0.03, -0.1, 4), 24, M(m, e[0], y, e[2]), { tint: [1.0, 0.95, 0.9] }); if (q < 0) for (let i = 0; i < 9; i++) ball(i % 3 ? 'carnel' : 'gold', 0.085, M(m, e[0] + Math.cos(i * 2.4) * 0.08 * Math.sqrt(i) * 1.6, y + 0.11 + (i < 4 ? 0.07 : 0), e[2] + Math.sin(i * 2.4) * 0.08 * Math.sqrt(i) * 1.6), null, [9, 7]); else for (const [x, z, w] of [[-0.10, 0.02, 0.27], [0.18, -0.08, 0.18], [0.10, 0.20, 0.14]]) block('things', w, w, w, M(m, e[0] + x, y + 0.045 + w / 2, e[2] + z, x * 9), { r: 0.012, tint: [1.0, 0.95, 0.86], uv: on('cream', 0.6) }); }
    for (const [x, z, w, a] of [[-1.75, 0.95, 0.46, 0.2], [-1.15, 1.25, 0.36, 0.9], [-0.68, 1.42, 0.28, 0.4], [-0.32, 1.50, 0.21, 1.2], [-0.05, 1.52, 0.15, 0.1]]) { const c = [[1.0, 0.95, 0.86], [0.75, 0.55, 0.42], [1.0, 0.95, 0.86], [0.55, 0.50, 0.48], [0.9, 0.6, 0.45]][Math.round(w * 7) % 5]; block('things', w, w, w, M(m, x, w / 2, z, a), { r: 0.018, tint: c, uv: on('cream', 0.7) }); }
    const d = P(6.35, -7.75, 0.4, 0.62); pot(d, 'bowl', 'comb', 0.62, 24); for (let i = 0; i < 22; i++) { const a = i * 2.39996, q = 0.105 * Math.sqrt(i + 0.3); ball(['carnel', 'lapis', 'carnel', 'gold', 'shell'][i % 5], 0.10 + 0.02 * (i % 3), M(d, Math.cos(a) * q, 0.36 + 0.10 * r(), Math.sin(a) * q, 0, [1, 0.9, 1]), null, [8, 6]); }
    const way = through([[-1.2, 0.06, 0.3], [-1.55, 0.06, -0.35], [-1.35, 0.06, -1.05], [-0.7, 0.06, -1.35], [0.1, 0.06, -1.25], [0.75, 0.06, -1.5]]); for (let i = 0; i <= 26; i++) { const p = way.p(i / 26), big = i % 6 === 3; geo('things', new THREE.SphereGeometry(big ? 0.115 : 0.080, 8, 6), M(d, p[0], big ? 0.115 : 0.08, p[2], 0, 1 / 0.62), lump(big ? 'gold' : i % 2 ? 'carnel' : 'shell')); }
  }
  { // south-west: a child's cart of clay with its two oxen
    const m = P(-8.35, 6.95, 0.62, 1.0), G = { tint: [1.02, 0.90, 0.82] }; for (const q of [-1, 1]) { const w = M(m, q * 0.66, 0.52, -0.85, 0, 1, 0, Math.PI / 2); made('clay', pf(0.02, -0.11).l(0.13, -0.11).l(0.16, -0.06).l(0.48, -0.06).c(0.52, 0, 0.3, 2).c(0.48, 0.06, 0.3, 2).l(0.16, 0.06).l(0.13, 0.11).l(0.02, 0.11), 22, w, G); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; pipe('pitch', [[Math.cos(a) * 0.17, -q * 0.066, Math.sin(a) * 0.17], [Math.cos(a) * 0.46, -q * 0.066, Math.sin(a) * 0.46]], 0.016, w, { segs: 1, radial: 4 }); } } pipe('cedar', [[-0.86, 0.52, -0.85], [0.86, 0.52, -0.85]], 0.055, m, { segs: 1, radial: 7 });
    block('things', 0.98, 0.10, 1.72, M(m, 0, 0.66, -0.80), { r: 0.03, tint: G.tint, uv: on('clay', 1.8) }); for (const q of [-1, 1]) { for (let i = 0; i < 5; i++) stick('clay', 0.07, 0.50, 0.07, M(m, q * 0.45, 0.94, -1.56 + i * 0.38), G); stick('clay', 0.075, 0.08, 1.68, M(m, q * 0.45, 1.19, -0.80), G); } for (const z of [-1.62, 0.02]) stick('clay', 0.98, 0.08, 0.075, M(m, 0, 1.19, z), G);
    for (const [x, z, w, b] of [[-0.18, -1.25, 'jar', 'scales'], [0.20, -0.95, 'belly', 'comb'], [-0.16, -0.55, 'belly', 'circles'], [0.20, -0.28, 'jar', 'ibex']]) pot(M(m, x, 0.71, z, x * 9), w, b, w === 'jar' ? 0.95 : 0.66, 14); pipe('cedar', [[0, 0.62, 0.0], [0, 0.70, 0.75], [0, 0.93, 1.55]], 0.045, m, { segs: 5, radial: 6 }); pipe('cedar', [[-0.72, 0.98, 1.52], [-0.35, 1.03, 1.54], [0.35, 1.03, 1.54], [0.72, 0.98, 1.52]], 0.050, m, { segs: 6, radial: 6 });
    for (const q of [-1, 1]) use(at('ind-parts/toyox.part'), M(m, q * 0.40, 0, 1.28, q * -0.03, 1.10));
  }
  { // south-east: the man in the robe of trefoils; seals, a tablet, dice
    const m = P(8.75, 7.15, -0.42, 1); block('things', 1.75, 0.34, 1.12, M(m, 0, 0.17, 0), { r: 0.05, tint: [0.80, 0.60, 0.50], uv: on('cedar', 1.9) }); block('things', 1.55, 0.06, 0.94, M(m, 0, 0.36, 0), { r: 0.02, uv: on('gold', 1.7) }); use(at('ind-parts/priest.part'), M(m, 0, 0.26, 0, 0, 2.15), { tint: [0.80, 0.76, 0.70] });
    const seal = (n, x, z, a, w) => { const q = P(x, z, a), c = Math.cos(a), k = Math.sin(a), h = 0.17; block('things', w, h, w, M(q, 0, h / 2, 0), { r: 0.03, tint: [0.80, 0.70, 0.58], uv: on('steat', w * 1.1) }); picture(n, new V3(-w * 0.47, h + 0.004, w * 0.47).applyMatrix4(q).toArray(), [c, 0, -k], [-k, 0, -c], w * 0.94, w * 0.94, { vert: true, tint: [0.82, 0.72, 0.60] }); };
    seal('unicorn', 6.55, 6.55, 0.22, 1.06); seal('elephant', 6.35, 7.85, -0.30, 0.98); seal('tiger', 7.55, 8.15, 0.12, 0.92);
    { const q = P(9.55, 5.55, -0.5), c = Math.cos(-0.5), k = Math.sin(-0.5), w = 1.12; block('things', w, 0.16, w, M(q, 0, 0.08, 0), { r: 0.05, tint: [0.95, 0.85, 0.78], uv: on('clay', w * 1.1) }); picture('tablet', new V3(-w * 0.46, 0.165, w * 0.46).applyMatrix4(q).toArray(), [c, 0, -k], [-k, 0, -c], w * 0.92, w * 0.92, { vert: true }); }
    const PIP = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]] }; for (const [x, z, a, top, f1, f2] of [[8.05, 5.35, 0.5, 5, 3, 1], [7.45, 4.95, 1.15, 2, 4, 1]]) { const w = 0.34, q = P(x, z, a); block('things', w, w, w, M(q, 0, w / 2, 0), { r: 0.03, tint: [1.05, 0.92, 0.80], uv: on('clay', 0.6) }); for (const [k, e] of [[top, M(q, 0, w + 0.003, 0, 0, 1, -Math.PI / 2)], [f1, M(q, 0, w / 2, w / 2 + 0.003)], [f2, M(q, w / 2 + 0.003, w / 2, 0, Math.PI / 2)]]) for (const [u, v] of PIP[k]) disc('pitch', 0.030, M(e, u * 0.09, v * 0.09, 0), [0.8, 0.7, 0.65], {}, 8); }
  }
}
part('');

// ---- for the game ------------------------------------------------------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('ind-s/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`ind-s/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 84 }); two('art', 'n', { tile: 1, sharp: 4, q: 70, wide: 768 }); two('art', 'r', { tile: 1, q: 76, wide: 512 });
colour('table', { sharp: 8, q: 84 }); two('table', 'n', { sharp: 8, q: 70, wide: 768 }); two('table', 'r', { q: 78, wide: 512 });
for (const n of ['brick', 'pave']) { colour(n, { tile: 1, sharp: 8, q: 80 }); two(n, 'n', { tile: 1, sharp: 4, q: 66, wide: 768 }); two(n, 'r', { tile: 1, q: 72, wide: 256 }); }
colour('plaster', { tile: 1, sharp: 4, q: 78, wide: 512 }); two('plaster', 'n', { tile: 1, q: 72, wide: 512 }); two('plaster', 'r', { tile: 1, q: 72, wide: 128 });
colour('wood', { tile: 1, sharp: 8, q: 80 }); two('wood', 'n', { tile: 1, sharp: 4, q: 70, wide: 512 }); two('wood', 'r', { tile: 1, q: 74, wide: 256 });
colour('things', { q: 82 }); two('things', 'n', { q: 66, wide: 512 }); two('things', 'r', { q: 78, wide: 512 }); colour('cloth', { q: 80, wide: 1536 });
colour('leaf', { q: 82 }); two('leaf', 'r', { q: 86, wide: 1536 }); two('ripple', 'n', { tile: 1, q: 78 }); two('caustic', 'r', { tile: 1, q: 80 });
const GAIN = 1.0, EYE = 5.5, tan = (d) => Math.tan(d * Math.PI / 180);
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 90, wide: 2048 }], ['town-c', 'colour', { sharp: 4, q: 86 }], ['north-c', 'colour', { q: 82 }], ['south-c', 'colour', { q: 82 }], ['cover-r', 'two', { q: 88 }], ['cover2-r', 'two', { q: 84, wide: 1024 }]]) pics[n] = Object.assign({ file: at('ind-view/' + n + '.png'), kind }, o);
// each sheet begins below the ground that hides its lower edge, runs out and stands up at the end
const layer = (n, a, k, d) => ({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp || 0, on: [[d, EYE + d * tan(FAR[n].f[2])], [560, EYE + 560 * tan(FAR[n].f[2])], [560, EYE + 560 * tan(FAR[n].f[3])]] });
module.exports = {
  lights, pivots, split: 1e6, apart: ['jarnw', 'jarne'],
  pack: {
    flames, steam, halos, simplify: { mats: { earth: 0.02 }, parts: { ontable: 0.003 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, mirrored: MIRRORED, env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-50, FL, -90], [50, 40, 40]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, aside: [], under: 10.6, bounds: { r: 16, y0: -4, y1: 13.5, tableS: 10.2, tableY: TOP, solid: [] },
      outdoor: true, vista: true, unseen: ['under'], fog: '#d9b48c', fogDensity: 0, hemi: ['#d6e2f2', '#8a5f3c'], lights: { hemi: 0.8, chand: 0, color: '#ffd2a0', fire: 1 }, glow: 1.0,
      key: { from: SUN.map((v) => v * 22), color: '#ffdcb0', power: 4.4 },
    },
    far: { eye: [0, EYE, 0], sun: SUN, low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [1, 0.80, 0.50],
      pool: [-PX, PX, PN, PS], water: WL, mirrors: 1, away: 900, calm: 0.30, grain: 2.4, reach: 34, shine: 4.6, clear: [0.085, 0.030, 0.036], deep: [0.030, 0.300, 0.290], glitter: [1.2, 0.85, 0.5],
      sheets: [layer('south', 'cover2-r', 0, 75), layer('north', 'cover-r', 1, 100), layer('town', 'cover-r', 0, 72)] },
    birds: [{ from: [130, 34, -60], go: [-6.0, 0.1, -2.2], span: 260, n: 9, size: 1.0, tint: [0.80, 0.72, 0.62] }], moves,
  },
};
