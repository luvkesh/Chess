'use strict';
// The Giza terrace, about 1330 BC, an hour before the sun goes. A temple's terrace over the Nile: painted
// columns with palm-leaf tops carry a beam on either side of the table, and the floor round the table is
// painted as a pond, as floors were in the palaces of that time. Beyond the quay the river, with boats, and
// on its far side the pyramids (painted, ./nile/far.py). Behind the players stands the temple's gate, with
// two kings enthroned before it.
// ../layout.js reads this; WORK lies in the folder that holds gs/ (surfaces.py), gtex/ (view.py) and gparts/
// (statues.py), and must hold gtex/sky.f32.
const path = require('path');
const L = require('../shapes.js');
const { BANDS, SPOTS } = require('./nile/pictures.js');
const { THREE, K, TAU, add3, nrm, rng, mat, part, mesh, geo, xf, use, sheet, plane, pf, sweep, turn, put, block, cbox, FLOORP, rect } = L;
const at = (f) => path.join(L.work, '..', f);
const FL = -4.6, TOP = -0.46, YW = -8.7, QUAY = FL - 3.1;                      // floor, table top, water, quay
const TX = 23, TN = -17.6, TS = 22.4;                                          // the terrace: half its width, its two ends
const UP = [0, 1, 0], R = rng(5);
const lights = [], flames = [], fires = [], pivots = {}, moves = [];
L.sides((x, y, z) => (z < -12.5 ? 'n' : z > 12.5 ? 's' : x > 12.5 ? 'e' : x < -12.5 ? 'w' : ''));
const GROUND = { side: 'ground' };                                             // never left out, from wherever one looks

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const worked = (n, o) => Object.assign({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o);
const DRAWN = {
  art: [[0.48, 0.32, 0.16], worked('art', { gloss: 0.8 })],
  stone: [[0.665, 0.426, 0.191], worked('stone', { gloss: 0.7 })],
  slab: [[0.575, 0.35, 0.147], worked('slab', { gloss: 0.9 })],
  ring: [[0.40, 0.38, 0.27], worked('ring', { gloss: 1.0, bump: 0.45 })],
  table: [[0.61, 0.50, 0.36], { c: 'table-c', n: 'table-n', r: 'table-r', gloss: 1.2, open: 0.3, top: 1 }],
  things: [[0.37, 0.24, 0.13], { c: 'things-c', n: 'things-n', r: 'things-r', gloss: 1.1, open: 0.3 }],
  cloth: [[0.60, 0.50, 0.38], { c: 'things-c', n: 'things-n', rough: 0.9, gloss: 0.4, thin: 0.5, sway: -9 }, { sheet: true }],
  leaf: [[0.125, 0.22, 0.044], { c: 'plants-c', r: 'plants-r', rk: 'cut', rough: 0.9, gloss: 1.2, thin: 0.45, sway: 0.42, most: 9 }, { sheet: true, cut: at('gs/plants.cut') }],
  reed: [[0.125, 0.22, 0.044], { c: 'plants-c', r: 'plants-r', rk: 'cut', rough: 0.9, gloss: 0.8, thin: 0.45, sway: 0.16, most: 9 }, { sheet: true, cut: at('gs/plants.cut') }],
  sand: [[0.60, 0.36, 0.145], { tint: [0.60, 0.36, 0.145], n: 'sand-n', rough: 0.95, gloss: 0.4 }],
  ember: [[0.05, 0.028, 0.018], { c: 'things-c', n: 'things-n', tint: [0.22, 0.16, 0.14], rough: 0.95, gloss: 0.3, glow: [1.25, 0.24, 0.02], most: 1 }],
  ghost: [[0.30, 0.20, 0.10], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);

// The painted sheet. A run of a moulding takes a whole number of motifs from its band.
const PX = 2048, V = (y) => 1 - y / PX;
{
  const MOTIF = { scene: 512, names: 256, line: 256, lotus: 128, ties: 128, leaves: 128, sheath: 256, wings: 1024 }, bands = {};
  for (const [n, [y, h]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m: MOTIF[n], n: PX / MOTIF[n] };
  for (const [n, y0, y1] of [['gold', 1289, 1294], ['blue', 1049, 1054], ['red', 803, 807]]) bands[n] = { v0: V(y1), v1: V(y0), h: y1 - y0, m: 4, n: 512 };   // stripes, for fillets
  L.trims({ w: 1, bands });
}
// a flat piece of a band: `px` dots a unit, from dot u0 on; its whole height over the height h
const painted = (band, o, u, v, w, h, px, u0, opt) => { const [y, high] = BANDS[band]; plane('art', o, u, v, w, h, Object.assign({ uv: (s, t) => [(u0 + s * w * px) / PX, V(y + 1.5 + (high - 3) * (1 - t))] }, opt)); };
// a place in one of the single things under the bands, a and b from 0 to 1 from its lower left corner
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PX, V(y + 3 + (h - 6) * (1 - b))]; };
// masonry in courses c high (three of them fill the upper half of its picture), and smooth blocks (the lower half)
function wall(o, u, v, w, h, c, opt) {
  const T = c * 6; let y = 0;
  for (let i = 0; y < h - 1e-6; i++) { const e = Math.min(3 * c, h - y); plane('stone', add3(o, v, y), u, v, w, e, Object.assign({ uv: (s, t) => [((opt && opt.u0) || 0) + 0.37 * i + s * w / T, 0.5 + t * e / T] }, opt)); y += e; }
}
const SMOOTH = { uv: (a, b) => [a / 5 + 0.5, 0.25 + b / 5] };                   // for small blocks of stone
// the sheet of stuffs: sixteen fields
const FIELDS = { bark: [0, 0], basket: [1, 0], clay: [2, 0], linen: [3, 0], cedar: [0, 1], ebony: [1, 1], bronze: [2, 1], gold: [3, 1], black: [0, 2], granite: [1, 2], alabaster: [2, 2], glass: [3, 2], pomegranate: [0, 3], date: [1, 3], lime: [2, 3], leaf: [3, 3] };
const fold = (x) => { const m = ((x % 2) + 2) % 2; return m > 1 ? 2 - m : m; };  // back and forth, so nothing crosses into the next field
const of = (f, k) => (a, b) => [(FIELDS[f][0] + 0.05 + 0.90 * fold(a * (k || 1))) / 4, 1 - (FIELDS[f][1] + 0.05 + 0.90 * fold(b * (k || 1))) / 4];
const lump = (f) => ({ uv: [(FIELDS[f][0] + 0.05) / 4, 1 - (FIELDS[f][1] + 0.95) / 4], uvk: 0.225 });
const made = (f, P, n, mx, o) => { const q = of(f); turn('things', P, n, mx, Object.assign({ uv: (t, r) => q(t * 2, r.d * ((o && o.k) || 0.6)) }, o)); };
const stick = (f, w, h, d, mx, o) => block('things', w, h, d, mx, Object.assign({ uv: of(f, 0.5), r: Math.min(w, h, d) * 0.14 }, o));
const pipe = (f, pts, r, mx, o) => geo('things', K.tube(pts, r, Object.assign({ segs: 8, radial: 6 }, o)), mx, Object.assign(lump(f), o && o.tint ? { tint: o.tint } : {}));

// soft noise, the same everywhere
const noise = (() => {
  const p = new Float32Array(4096), r = rng(77); for (let i = 0; i < 4096; i++) p[i] = r();
  const dot = (i, j) => p[((i * 57 + j * 131) % 4096 + 4096) % 4096];
  return (x, y) => { let s = 0, a = 0.5; for (let o = 0; o < 4; o++) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, U = u * u * (3 - 2 * u), W = v * v * (3 - 2 * v); s += a * ((dot(i, j) * (1 - U) + dot(i + 1, j) * U) * (1 - W) + (dot(i, j + 1) * (1 - U) + dot(i + 1, j + 1) * U) * W); a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.01 + 5.3; } return s / 0.9375; };
})();
const step = L.smooth, mix = (a, b, t) => a + (b - a) * t;
const through = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); return { p: (t) => c.getPointAt(Math.min(1, Math.max(0, t))).toArray(), d: (t) => c.getTangentAt(Math.min(1, Math.max(0, t))).toArray() }; };

// ---- light: the low sun, and fires -----------------------------------------------------------------------
const SUN = nrm([0.90, 0.30, -0.16]);
lights.push([2, ...SUN, 0.03, 10.0, 6.3, 3.3, 0, 0, 0, 0, 0, 0]);
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);

// ---- the floor, and the pond painted on it -----------------------------------------------------------------
const RI = 9.4, RO = 13.2;
const paving = (x0, z0, x1, z1, y, o) => plane('slab', [x0, y, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, Object.assign({ uv: (s, t) => [mix(x0, x1, s) / 11, -mix(z1, z0, t) / 11] }, GROUND, o));
paving(-TX, TN, TX, -RO, FL); paving(-TX, RO, TX, TS + 4, FL); paving(-TX, -RO, -RO, RO, FL); paving(RO, -RO, TX, RO, FL);
// a square frame cut at its corners, each side the same picture: from half `a` (picture's foot) to half `b`
const framed = (m, a, b, y, o) => {
  for (let k = 0; k < 4; k++) {
    const turnBy = ([x, z]) => { for (let i = 0; i < k; i++) [x, z] = [-z, x]; return [x, y, z]; };
    sheet(m, (s, t) => { const h = mix(a, b, t); return turnBy([(s - 0.5) * 2 * h, -h]); }, 1, 1, 2 * b, b - a, Object.assign({ uv: (s, t) => { const h = mix(a, b, t); return [((s - 0.5) * 2 * h + b) / (2 * b), t]; }, at: (s, t) => [(s - 0.5) * 2 * mix(a, b, t) + b, t * (b - a)] }, o));
  }
};
framed('ring', RI, RO, FL, GROUND);
for (const [x0, z0, x1, z1] of [[-RI, -RI, RI, -7.2], [-RI, 7.2, RI, RI], [-RI, -7.2, -7.2, 7.2], [7.2, -7.2, RI, 7.2]]) paving(x0, z0, x1, z1, FL);   // between it and the table's foot

// the terrace's own sides, down into the sand
for (const [o, u, w] of [[[-TX, FL - 3, TS + 4], [1, 0, 0], 2 * TX], [[TX + 0.6, FL - 3, TS + 4], [0, 0, -1], TS + 4 - TN], [[-TX - 0.6, FL - 3, TN], [0, 0, 1], TS + 4 - TN]]) wall(o, u, UP, w, 3, 1, Object.assign({ k: 0.3 }, GROUND));

// ---- the river front: steps down to the quay, a parapet, and the cats of the goddess on either side ---------
for (let i = 0; i < 6; i++) cbox('stone', 11.6, 0.52, 1.0, [0, FL - 0.26 - i * 0.52, TN - 0.5 - i * 0.85], { skip: 'bu', tile: 5, side: 'ground' });
paving(-70, -27.4, 70, TN, QUAY, { k: 0.45 });
wall([70, YW - 1.4, -27.4], [-1, 0, 0], UP, 140, 3.0, 0.9, { vert: true, nu: 20, side: 'ground' });
{ const e = [[70, -27.4], [-70, -27.4]]; sweep('stone', e, false, pf(-0.1, 0).l(0.28, 0).l(0.28, 0.42).l(-0.9, 0.42), FLOORP(QUAY - 0.35), { uv: (s, r) => [s / 5, 0.05 + r.d / 5], vert: true, side: 'ground' }); }
// a wall seen from both sides, with its coping
function parapet(x0, z0, x1, z1, o) {
  const l = Math.hypot(x1 - x0, z1 - z0), u = [(x1 - x0) / l, 0, (z1 - z0) / l], n = [-u[2], 0, u[0]], w = 0.6, h = 1.75, p = (k) => add3([k > 0 ? x0 : x1, FL, k > 0 ? z0 : z1], n, w * k);
  for (const k of [1, -1]) wall(p(k), u.map((c) => c * k), UP, l, h, 0.875, o);
  const c = [(x0 + x1) / 2, FL + h + 0.15, (z0 + z1) / 2]; if (Math.abs(u[0]) > 0.5) cbox('stone', l, 0.3, 1.6, c, { tile: 5 }); else cbox('stone', 1.6, 0.3, l, c, { tile: 5 });
}
for (const q of [-1, 1]) {
  if (q > 0) parapet(8.6, TN + 1, TX, TN + 1); else parapet(-TX, TN + 1, -8.6, TN + 1);
  parapet(q * TX, TN + 0.4, q * TX, TS + 0.4, { u0: 0.3 });
  wall([q > 0 ? TX : -8.6, QUAY, TN], [-1, 0, 0], UP, TX - 8.6, 3.1, 0.875, { k: 0.3 });           // under the terrace, to the river
  // the plinth: a ring with the king's name between his cobras, a cornice of leaves
  const x = q * 7.3, z = -16.4, h = 2.2;
  cbox('stone', 3.1, 0.4, 3.1, [x, FL + 0.2, z], { skip: 'u', tile: 5 });
  const P = rect(x - 1.2, z - 1.2, x + 1.2, z + 1.2).reverse();
  P.forEach((a, i) => { const b = P[(i + 1) % 4], u = nrm([b[0] - a[0], 0, b[1] - a[1]]); painted('names', [a[0], FL + 0.4, a[1]], u, UP, 2.4, h, 127, 128 + 256 * i - 152.5); });
  sweep('art', P, true, pf(0, 0).band('ties').c(0, 0.24, 0.5, 4).band('leaves').c(0.34, 0.78, -0.24, 5).band('gold').l(0.36, 0.90), FLOORP(FL + 0.4 + h), { k: 1.2 });
  plane('stone', [x - 1.56, FL + 1.3 + h, z + 1.56], [1, 0, 0], [0, 0, -1], 3.12, 3.12, { tile: 7 });
  use(at('gparts/cat.part'), xf(x, FL + 1.3 + h, z - 0.05, -q * 0.22, 0.95));
}

// ---- columns: a palm trunk in stone, painted from foot to neck, nine fronds for its head ---------------------
const SHAFT = [['sheath', 1.66, 2], ['line', 1.15, 1], ['scene', 4.16, 3], ['names', 2.24, 2], ['ties', 0.51, 1]], SH = 9.72;
const thick = (y) => 1.36 - 0.17 * y / SH - 0.16 * Math.pow(Math.max(0, 1 - y / 1.5), 2);
const FROND = through([[1.17, 0, 0], [1.25, 0.55, 0], [1.40, 1.12, 0], [1.72, 1.70, 0], [2.16, 2.10, 0], [2.52, 2.14, 0], [2.70, 1.90, 0]]);
const HEAD = 2.16, CROWN = 0.60;
// k: which meeting of king and god looks toward the table
function column(x, z, k) {
  const facing = Math.atan2(-z, -x), n = 36, y0 = FL + 0.45, pos = [], nor = [], uv = [], uv2 = [], idx = [], rows = [];
  turn('stone', pf(1.92, 0).l(1.95, 0.06).l(1.95, 0.32).c(1.84, 0.45, 0.25, 3).l(1.1, 0.46), 28, xf(x, FL, z), { uv: (t, r) => [t * 2, 0.05 + r.d * 0.15] });
  let y = 0; for (const [b, h, cut] of SHAFT) { const [top, high] = BANDS[b]; for (let i = 0; i <= cut; i++) rows.push([y + h * i / cut, V(top + high - 1.5 - (high - 3) * i / cut), i === cut]); y += h; }
  rows.forEach(([h, v, end], j) => {
    const r = thick(h), lean = (thick(h + 0.02) - thick(h - 0.02)) / 0.04;
    for (let i = 0; i <= n; i++) { const a = facing + Math.PI - i / n * TAU, c = Math.cos(a), s = Math.sin(a); pos.push(x + c * r, y0 + h, z + s * r); nor.push(...nrm([c, -lean, s])); uv.push((-256 + 512 * k + 1024 * i / n) / PX, v); uv2.push(i / n * 8.05, h); }
    if (!end) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i; idx.push(p, p + 1, p + n + 1, p + 1, p + n + 2, p + n + 1); }
  });
  mesh('art', pos, nor, uv, idx, { w: 8.05, h: SH, uv2, k: 1 });
  // the head
  const yh = y0 + SH, wide = (t) => (t < 0.62 ? 1 : Math.sqrt(Math.max(0.0004, 1 - ((t - 0.62) / 0.38) ** 2)));
  turn('stone', pf(1.0, 0).thru([[1.10, 0.9], [1.34, 1.6], [1.62, HEAD - 0.02]], 3).l(0.9, HEAD), 18, xf(x, yh, z), { uv: (t, r) => [t * 2, 0.05 + r.d * 0.12] });
  for (let f = 0; f < 9; f++) {
    const mid = facing - f / 9 * TAU;
    sheet('art', (s, t) => {
      const p = FROND.p(t), d = FROND.d(t), q = s * 2 - 1, w = wide(t), swell = (0.16 * (1 - q * q) + 0.05 * Math.exp(-q * q * 50)) * (0.4 + 0.6 * w), a = mid - q * w * TAU / 18, r = p[0] + d[1] * swell;
      return [x + Math.cos(a) * r, yh + p[1] - d[0] * swell, z + Math.sin(a) * r];
    }, 8, 11, 1, 1, { vert: true, uv: (s, t) => spot('frond', 0.5 + (s - 0.5) * wide(t), t) });
  }
  block('stone', 2.3, CROWN, 2.3, xf(x, yh + HEAD + CROWN / 2, z), Object.assign({ r: 0.05 }, SMOOTH));
}
const BX = 15.6, BN = -14.4, BS = 9.5, OUT = 20.6;                                // where they stand
[[-BX, BN, 0], [BX, BN, 1], [-OUT, BN, 3], [OUT, BN, 2], [-BX, BS, 2], [BX, BS, 3]].forEach((c) => column(...c));

// ---- the beams over them: a line of writing, a bound roll, a hollow cornice of leaves ------------------------
const BY = FL + 0.45 + SH + HEAD + CROWN, HW = 1.25, FAS = 1.55, BE = 11.6, EE = OUT + 1.4;
const CORNICE = (y, s) => pf(0, y).band('ties').c(0, y + 0.44 * s, 0.5, 5).band('leaves').c(0.80 * s, y + 1.72 * s, -0.24, 7).band('gold').l(0.82 * s, y + 1.95 * s);
for (const q of [-1, 1]) {
  // its outline on the plan, the open side on the left as one goes round
  const P = [[BX + HW, BE], [BX + HW, BN + HW], [EE, BN + HW], [EE, BN - HW], [BX - HW, BN - HW], [BX - HW, BE]].map(([x, z]) => [q * x, z]); if (q < 0) P.reverse();
  sweep('art', P, true, CORNICE(FAS, 1), FLOORP(BY), { k: 0.8 });
  P.forEach((a, i) => {
    const b = P[(i + 1) % 6], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, 0, (b[1] - a[1]) / l], n = [-u[2], 0, u[0]], o = (y) => [a[0], BY + y, a[1]];
    if (n[0] === -q && l > 20) painted('line', o(0), u, UP, l, FAS, 93, q > 0 ? 0 : 900, { k: 0.8 });                                        // toward the table
    else if (n[2] > 0.5 && l < 6 && Math.abs(a[0]) > BX + 1) { painted('ties', o(0), u, UP, l, 0.26, 246, 0); painted('wings', o(0.26), u, UP, l, 1.03, 1024 / l, q > 0 ? 0 : 1024); painted('ties', o(1.29), u, UP, l, 0.26, 246, 0); }   // the winged sun
    else if (n[2] > 0.5) painted('names', o(0), u, UP, l, FAS, 180, 384 - 90 * l);                                                               // a ring at the end
    else wall(o(0), u, UP, l, FAS, FAS, { k: 0.4 });
  });
  const x0 = q > 0 ? BX - HW : -BX - HW;
  painted('names', [x0, BY, BE], [0, 0, -1], [1, 0, 0], BE - BN + HW, 2 * HW, 112, 0, { k: 0.7 });                                              // seen from below
  painted('names', [q > 0 ? EE : -BX - HW, BY, BN + HW], [-1, 0, 0], [0, 0, -1], EE - BX - HW, 2 * HW, 112, 0, { k: 0.7 });
  const top = BY + FAS + 1.95; plane('stone', [x0 - 0.8, top, BE + 0.8], [1, 0, 0], [0, 0, -1], 2 * HW + 1.6, BE - BN + HW + 1.6, { tile: 9, k: 0.3 }); plane('stone', [q > 0 ? BX + HW + 0.8 : -EE - 0.8, top, BN + HW + 0.8], [1, 0, 0], [0, 0, -1], EE - BX - HW, 2 * HW + 1.6, { tile: 9, k: 0.3 });
}

// ---- behind the players: the gate of the temple ---------------------------------------------------------------
// A tower's front leans back and in as it rises; its pictures are cut by its edges, not squeezed.
const GZ = 23.2, LEAN = 0.075, HT = 13.2;
for (const q of [-1, 1]) {
  const X0 = (y) => 4.7 + y * 0.012, X1 = (y) => 22.6 - y * LEAN, Z = (y) => GZ + y * LEAN;
  const course = (m, y0, y1, uvAt, o) => sheet(m, (s, t) => { const y = mix(y0, y1, t); return [q * mix(X1(y), X0(y), q > 0 ? s : 1 - s), FL + y, Z(y)]; }, 1, 1, 18, y1 - y0, Object.assign({ uv: (s, t) => { const y = mix(y0, y1, t), x = mix(X1(y), X0(y), q > 0 ? s : 1 - s); return uvAt((22.6 - x) * (q > 0 ? 1 : -1), t, y - y0); } }, o));
  const blocks = (T, v0) => (x, t, y) => [x / T, v0 + y / T], strip = (b, px, u0) => (x, t) => [(u0 + x * px) / PX, V(BANDS[b][0] + 1.5 + (BANDS[b][1] - 3) * (1 - t))];
  course('stone', 0, 1.2, blocks(6, 0.05)); course('stone', 1.2, 4.0, blocks(5.6, 0.5)); course('art', 4.0, 4.9, strip('lotus', 124, 0));
  course('art', 4.9, 11.6, strip('scene', 77.6, q > 0 ? 0 : 1024)); course('art', 11.6, HT, strip('line', 90, 300));
  const back = GZ + 5, P = [[X1(HT), back], [X1(HT), Z(HT)], [X0(HT), Z(HT)], [X0(HT), back]].map(([x, z]) => [q * x, z]); if (q < 0) P.reverse();
  sweep('art', P, false, CORNICE(0, 1.05), FLOORP(FL + HT), { k: 0.6 });
  plane('stone', [q > 0 ? X0(HT) - 0.8 : -X1(HT) - 0.8, FL + HT + 2.04, back], [1, 0, 0], [0, 0, -1], X1(HT) - X0(HT) + 1.6, back - Z(HT) + 0.8, { tile: 9, k: 0.2 });
  plane('stone', [q * X1(0), FL, q > 0 ? GZ : back], [0, 0, q], UP, 5, HT, { tile: 9, k: 0.2 }); plane('stone', [q * X0(0), FL, q > 0 ? back : GZ], [0, 0, -q], UP, 5, HT, { tile: 9, k: 0.2 });
  // the bound roll down its edges
  for (const X of [X0, X1]) for (let i = 0; i < 4; i++) { const y0 = HT * i / 4, y1 = HT * (i + 1) / 4, pos = [], nor = [], uv = [], idx = []; for (const y of [y0, y1]) for (let j = 0; j <= 8; j++) { const a = j / 8 * TAU, c = Math.cos(a), s = Math.sin(a); pos.push(q * X(y) + c * 0.30, FL + y, Z(y) + s * 0.30); nor.push(c, 0, s); uv.push(y * 110 / PX, V(1058 + 60 * fold(j / 4))); } for (let j = 0; j < 8; j++) idx.push(j, j + 1, j + 9, j + 1, j + 10, j + 9); mesh('art', pos, nor, uv, idx, null); }
  // the door's posts: the king's rings, one above another; inside, plain stone
  const xo = 4.75, xi = 3.35, w = xo - xi; for (let i = 0; i < 7; i++) painted('names', [q > 0 ? xo : -xi, FL + 1.0 + i * 1.34, GZ - 0.6], [-1, 0, 0], UP, w, 1.34, 176, 128 + 256 * i - 88 * w);
  plane('stone', [q > 0 ? xo : -xi, FL, GZ - 0.6], [-1, 0, 0], UP, w, 1.0, { tile: 5 }); plane('stone', [q * xi, FL, q > 0 ? GZ + 5 : GZ - 0.6], [0, 0, -q], UP, 5.6, 10.4, { uv: (s, t) => [s * 0.9, 0.5 + 0.5 * t], k: 0.5 }); plane('stone', [q * xo, FL, q > 0 ? GZ - 0.6 : GZ + 1], [0, 0, q], UP, 1.6, 10.4, { tile: 9, k: 0.3 });
  // a mast of cedar with a pennant
  for (const [x, c] of [[11.9, [1.05, 0.30, 0.16]], [18.6, [0.16, 0.36, 0.95]]]) {
    const z = GZ - 0.55, h = 19.5; made('cedar', pf(0.26, 0).l(0.24, 6).l(0.21, 12).l(0.17, h), 8, xf(q * x, FL, z), { k: 0.15 }); made('gold', pf(0.17, 0).l(0.20, 0.1).l(0.16, 0.5).l(0, 1.3), 8, xf(q * x, FL + h, z)); made('bronze', pf(0.30, 0).l(0.36, 0.2).l(0.36, 1.1).l(0.27, 1.3), 10, xf(q * x, FL, z));
    const f = of('linen'); sheet('cloth', (s, t) => { const y = h - 0.5 - (1 - t) * 6.2, a = 1 - t; return [q * x + 0.16 + s * (1.5 - 0.5 * a), FL + y - s * 0.25 * a, z - 0.10 + Math.sin(s * 4 + a * 5) * 0.16 * a]; }, 4, 10, 1, 1, { vert: true, tint: c, uv: (s, t) => f(s * 0.9, 1 - t) });
  }
}
{ // the lintel: the winged sun over the door
  const y = FL + 10.4, z = GZ - 0.6, h = 1.85, w = 9.5, o = [w / 2, y, z]; painted('wings', o, [-1, 0, 0], UP, w, h, 1024 / w, 0); plane('stone', [-3.4, y, z], [1, 0, 0], [0, 0, 1], 6.8, 5.6, { tile: 9, k: 0.4 });
  sweep('art', [[w / 2, z + 1], [w / 2, z], [-w / 2, z], [-w / 2, z + 1]], false, CORNICE(0, 0.9), FLOORP(y + h), { k: 0.8 }); plane('stone', [-w / 2 - 0.7, y + h + 1.75, z + 5.6], [1, 0, 0], [0, 0, -1], w + 1.4, 6.3, { tile: 9, k: 0.2 });
}
// the court behind it, and a pair of obelisks
paving(-7, TS + 4, 7, 70, FL, { k: 0.3 });
for (const q of [-1, 1]) {
  const m = xf(q * 5.2, FL, 56), side = (f, w0, w1, y0, y1, n) => {      // four sides, drawing in from w0 to w1; n rows, one fold of the picture each
    const u = of(f); for (let i = 0; i < 4; i++) for (let k = 0; k < n; k++) {
      const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]], a = P[i], b = P[(i + 1) % 4], N = nrm([(a[0] + b[0]) / 2, 0.06, (a[1] + b[1]) / 2]), [s, t] = [k / n, (k + 1) / n], [W0, W1, Y0, Y1] = [mix(w0, w1, s), mix(w0, w1, t), mix(y0, y1, s), mix(y0, y1, t)];
      put('things', [a[0] * W0, Y0, a[1] * W0, b[0] * W0, Y0, b[1] * W0, b[0] * W1, Y1, b[1] * W1, a[0] * W1, Y1, a[1] * W1], [N, N, N, N].flat(), [...u(0, k % 2), ...u(1, k % 2), ...u(1, 1 - k % 2), ...u(0, 1 - k % 2)], [0, 1, 2, 0, 2, 3], m, {});
    }
  };
  side('granite', 2.0, 2.0, 0, 1.4, 1); side('granite', 1.25, 0.82, 1.4, 17, 6); side('gold', 0.82, 0.02, 17, 18.8, 1);
}

// ---- the enthroned kings ---------------------------------------------------------------------------------------
for (const q of [-1, 1]) {
  const x = q * 8.4, z = 18.9, y = FL + 0.7, m = xf(x, y, z, Math.PI, 1);
  cbox('stone', 5.4, 0.7, 7.2, [x, FL + 0.35, z - 0.9], { skip: 'u', tile: 6 });
  use(at('gparts/king.part'), m);
  // the throne: sides of feathers over a row of signs, a low back
  const seat = 3.3, w = 1.85, z0 = 1.0, z1 = -2.0, F = (o, u, wd, h, name, a0, a1) => plane('art', o, u, UP, wd, h, { uv: (s, t) => spot(name, mix(a0, a1, s), t) });
  for (const k of [-1, 1]) { const X = x + k * w, zA = z + (k > 0 ? 2.0 : -1.0), u = [0, 0, -k]; F([X, y, zA], u, 3.0, 0.7, 'amulets', 0, 0.42); F([X, y + 0.7, zA], u, 3.0, seat - 0.7, 'feathers', 0, 0.58); F([X, y + seat, z + (k > 0 ? 2.0 : 1.35)], u, 0.65, 1.6, 'feathers', 0, 0.14); }
  F([x + w, y, z - 1.0], [-1, 0, 0], 2 * w, seat, 'feathers', 0.2, 0.92); plane('stone', [x - w, y + seat, z + 2.0], [1, 0, 0], [0, 0, -1], 2 * w, 3.0, { tile: 8 }); plane('stone', [x - w, y + seat + 1.6, z + 2.0], [1, 0, 0], [0, 0, -1], 2 * w, 0.65, { tile: 8 }); F([x + w, y + seat, z + 1.35], [-1, 0, 0], 2 * w, 1.6, 'feathers', 0.2, 0.92); plane('stone', [x - w, y, z + 2.0], [1, 0, 0], UP, 2 * w, seat + 1.6, { tile: 10, k: 0.3 });
}

// ---- the table: alabaster inlaid with gold, lapis and carnelian, on a base like a shrine ------------------------
part('table');
const TH = 8.5, sq = (h) => rect(-h, -h, h, h).reverse(), GOLDEN = { uv: () => of('gold')(0.4, 0.5), vert: true, every: 6 };
framed('table', 4.9, TH, TOP, { k: 1.6 });
sq(TH).forEach((a, i, P) => { const b = P[(i + 1) % 4], u = nrm([b[0] - a[0], 0, b[1] - a[1]]); for (let k = 0; k < 4; k++) plane('art', add3([a[0], TOP - 0.50, a[1]], u, k * TH / 2), u, UP, TH / 2, 0.46, { uv: (s, t) => spot('petals', 0.8 * s, t), k: 1.2 }); });
for (const y of [-0.52, -0.05]) sweep('things', sq(TH), true, pf(0, y - 0.05).c(0, y + 0.05, 0.42, 4), FLOORP(TOP), GOLDEN);
plane('stone', [-TH, TOP - 0.55, -TH], [1, 0, 0], [0, 0, 1], 2 * TH, 2 * TH, { tile: 40, k: 0.15 });
sweep('art', sq(6.95), true, pf(0, TOP - 2.14).band('ties').c(0, TOP - 1.86, 0.5, 5).band('leaves').c(1.15, TOP - 0.62, -0.25, 7).band('gold').l(1.17, TOP - 0.52), FLOORP(0), { k: 1 });
sq(6.95).forEach((a, i, P) => { const b = P[(i + 1) % 4], u = nrm([b[0] - a[0], 0, b[1] - a[1]]); for (let k = 0; k < 2; k++) plane('art', add3([a[0], FL + 0.68, a[1]], u, k * 6.95), u, UP, 6.95, TOP - 2.14 - FL - 0.68, { uv: (s, t) => spot('amulets', 0.75 * s, t) }); });
cbox('stone', 14.7, 0.68, 14.7, [0, FL + 0.34, 0], { skip: 'u', tile: 6 });
cbox('ghost', 9.9, 0.44, 9.9, [0, TOP + 0.22, 0], { skip: 'u', vert: true });    // the board, which the game draws itself

part('ontable');
{ // near on the left an alabaster lamp, its cup a lotus; the flame shines through the thin stone of the petals
  const x = -6.9, z = 6.7, m = xf(x, TOP, z, 0.2), q = of('alabaster'), OUT = 0.03;
  made('alabaster', pf(0.56, 0).c(0.60, 0.05, 0.3, 3).l(0.60, 0.09).c(0.52, 0.16, 0.3, 4).thru([[0.26, 0.30], [0.16, 0.56], [0.15, 0.78], [0.18, 0.96]], 4), 40, m); made('gold', pf(0.17, 0.90).c(0.22, 0.96, 0.4, 3).c(0.17, 1.03, 0.4, 3), 28, m);
  // eight petals, broad and pointed, every second one standing a little behind the others
  const n = 96, petal = (s) => 1 - Math.pow(Math.abs(2 * (((s * 8) % 1 + 1) % 1) - 1), 2.6), odd = (s) => (Math.floor(((s % 1) + 1) % 1 * 8) % 2 ? -1 : 1);
  const at0 = (s, t, o) => { const a = -s * TAU, p = petal(s), h = t * (0.80 + 0.20 * p), r = 0.15 + 0.66 * Math.pow(Math.sin(Math.min(1, h) * Math.PI / 2), 0.78) + 0.05 * Math.pow(t, 6) * p + 0.035 * p * t * (1 + 0.3 * odd(s)) - o * (0.35 + 0.65 * t); return [x + Math.cos(a) * r, TOP + 1.00 + o * (1 - t) + 1.08 * Math.pow(h, 1.3), z + Math.sin(a) * r]; };
  const lit = (s, t) => { const k = Math.pow(t, 1.6) * (0.75 + 0.25 * petal(s)); return [1 + 1.5 * k, 1 + 1.05 * k, 1 + 0.6 * k]; }, uv = (s, t) => q(s * 4, t);
  const tints = (nv, f) => { const l = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= n; i++) l.push(...f(i / n, j / nv)); return l; };
  sheet('things', (s, t) => at0(s, t, 0), n, 12, 1, 1, { vert: true, uv, tint: tints(12, lit) });
  sheet('things', (s, t) => at0(s, t, OUT * 2), n, 8, 1, 1, { vert: true, flip: true, uv, tint: tints(8, (s, t) => lit(s, t * 0.8)) });
  sheet('things', (s, t) => { const a = at0(s, 1, 0), b = at0(s, 1, OUT * 2), k = 0.02 * Math.sin(t * Math.PI); return [mix(a[0], b[0], t), mix(a[1], b[1], t) + k, mix(a[2], b[2], t)]; }, n, 2, 1, 1, { vert: true, uv: (s, t) => q(s * 4, 0.9 + 0.1 * t), tint: tints(2, (s) => lit(s, 1)) });
  flames.push([x, TOP + 2.02, z, 'ontable']); burn(x, TOP + 2.02, z, 0.1, [260, 114, 34], true);
}
{ // far on the right a bronze bowl of pomegranates and dates
  const x = 6.7, z = -5.9, r = rng(31), b = xf(x, TOP, z);
  made('bronze', pf(0.52, 0).l(0.50, 0.05).c(0.36, 0.13, 0.3, 3).thru([[0.72, 0.28], [1.00, 0.50], [1.10, 0.72]], 4).l(1.06, 0.74).thru([[0.90, 0.50], [0.60, 0.32], [0, 0.26]], 3), 32, b); made('gold', pf(1.08, 0.66).c(1.12, 0.77, 0.5, 4).l(1.04, 0.77), 32, b);
  const pom = (px, py, pz, s, a, c) => {
    const m = b.clone().multiply(xf(px, py, pz, r() * 6, s, a, c)), tint = [0.85 + 0.35 * r(), 0.8 + 0.5 * r(), 1];
    made('pomegranate', pf(0, 0).thru([[0.17, 0.03], [0.285, 0.17], [0.285, 0.32], [0.17, 0.45], [0.07, 0.475]], 3).l(0.055, 0.50).l(0.085, 0.54).l(0.04, 0.52), 14, m, { tint, k: 1 });
    for (let k = 0; k < 6; k++) { const a1 = k / 6 * TAU, c0 = Math.cos(a1), s0 = Math.sin(a1); geo('things', new THREE.ConeGeometry(0.028, 0.09, 4), m.clone().multiply(xf(c0 * 0.078, 0.555, s0 * 0.078, 0, 1, s0 * 0.5, -c0 * 0.5)), Object.assign({ tint }, lump('pomegranate'))); }
  };
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.2; pom(Math.cos(a) * 0.62, 0.42, Math.sin(a) * 0.62, 1.05 + 0.1 * r(), Math.sin(a) * 0.45 + (r() - 0.5) * 0.5, -Math.cos(a) * 0.45); }
  pom(0.02, 0.76, 0.04, 1.12, 0.12, -0.2); pom(-0.30, 0.70, 0.26, 1.0, 0.7, 0.5);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 0.24 + 0.40 * r(); geo('things', new THREE.SphereGeometry(0.085, 7, 5), b.clone().multiply(xf(Math.cos(a) * d, 0.80 + 0.12 * r() - d * 0.12, Math.sin(a) * d, r() * 6, [0.8, 0.8, 1.55], r() - 0.5)), Object.assign({ tint: [1.5, 1.2, 1.0] }, lump('date'))); }
}
{ // near on the right a gold ankh on an ebony foot
  const m = xf(6.9, TOP, 6.0, -0.35, 1.12), T = (x, y, z) => m.clone().multiply(xf(x, y, z));
  stick('ebony', 0.86, 0.16, 0.56, T(0, 0.08, 0)); stick('gold', 0.70, 0.05, 0.42, T(0, 0.185, 0)); stick('ebony', 0.44, 0.10, 0.30, T(0, 0.26, 0));
  const arm = (x0, y0, x1, y1, w0, w1) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), n = [-dy / l, dx / l], sec = [[1, 0.5], [0.6, 1], [-0.6, 1], [-1, 0.5], [-1, -0.5], [-0.6, -1], [0.6, -1], [1, -0.5]], pos = [], nor = [], uv = [], idx = []; sec.forEach((c, i) => { const d = sec[(i + 1) % 8], k = nrm([(c[0] + d[0]) / 2, (c[1] + d[1]) / 2]); for (const [q, w, X, Y] of [[c, w0, x0, y0], [d, w0, x0, y0], [d, w1, x1, y1], [c, w1, x1, y1]]) { pos.push(X + n[0] * q[0] * w, Y + n[1] * q[0] * w, q[1] * 0.075); nor.push(n[0] * k[0], n[1] * k[0], k[1]); uv.push(...of('gold')((q[0] * w + q[1] * 0.075) * 1.4, (X === x0 && Y === y0 ? 0 : l) * 0.9)); } const p = i * 4; idx.push(p, p + 1, p + 2, p, p + 2, p + 3); }); const cap = pos.length / 3; for (const [X, Y, w, e] of [[x0, y0, w0, -1], [x1, y1, w1, 1]]) { for (const q of sec) { pos.push(X + n[0] * q[0] * w, Y + n[1] * q[0] * w, q[1] * 0.075); nor.push(e * dx / l, e * dy / l, 0); uv.push(...of('gold')(0.3, 0.5)); } } for (const k of [0, 8]) for (let i = 1; i < 7; i++) idx.push(cap + k, cap + k + i, cap + k + i + 1); put('things', pos, nor, uv, idx, m, {}); };
  arm(0, 0.30, 0, 1.02, 0.105, 0.075); arm(-0.02, 1.06, -0.42, 1.06, 0.07, 0.115); arm(0.02, 1.06, 0.42, 1.06, 0.07, 0.115); stick('glass', 0.20, 0.20, 0.17, T(0, 1.06, 0), { r: 0.03 });
  pipe('gold', [[0, 1.12, 0], [-0.17, 1.36, 0], [-0.255, 1.62, 0], [-0.17, 1.86, 0], [0, 1.94, 0], [0.17, 1.86, 0], [0.255, 1.62, 0], [0.17, 1.36, 0]], 0.072, m, { closed: true, segs: 28, radial: 8 });
}
{ // far on the left a papyrus half unrolled, the king before Isis on it, and a scribe's palette
  const m = xf(-6.75, TOP, -6.1, 0.28), w = 2.1, l = 2.0, rl = 0.13, v3 = new THREE.Vector3(), T = (x, y, z) => v3.set(x, y, z).applyMatrix4(m).toArray(), ivory = [1.25, 1.18, 1.05];
  sheet('art', (s, t) => T((s - 0.5) * l, 0.045 + 0.03 * Math.sin(s * 9) * (1 - Math.abs(2 * s - 1)) + 0.05 * Math.pow(Math.abs(2 * t - 1), 6), (0.5 - t) * w), 12, 6, 1, 1, { vert: true, tint: ivory, uv: (s, t) => [(512 + 512 * s) / PX, V(4 + 512 * (1 - t))] });
  for (const q of [-1, 1]) { const mm = m.clone().multiply(xf(q * (l / 2 + rl * 0.6), rl + 0.01, 0, 0, 1, Math.PI / 2)); turn('art', pf(rl, -w / 2 - 0.02).l(rl, w / 2 + 0.02), 14, mm, { tint: ivory, uv: (t, r) => [(400 + 200 * t) / PX, V(1980 + 60 * r.v)] }); made('ebony', pf(0, -w / 2 - 0.16).l(0.05, -w / 2 - 0.14).l(0.05, w / 2 + 0.14).l(0, w / 2 + 0.16), 8, mm); }
  const p = m.clone().multiply(xf(0.3, 0, 1.5, 0.12)); stick('cedar', 1.7, 0.09, 0.34, p.clone().multiply(xf(0, 0.045, 0))); for (const [x, c] of [[0.58, 'pomegranate'], [0.34, 'black']]) made(c, pf(0.085, 0.092).l(0.085, 0.096).l(0, 0.096), 12, p.clone().multiply(xf(x, 0, 0))); for (const z of [-0.05, 0.05]) made('leaf', pf(0.018, 0).l(0.018, 1.0).l(0.004, 1.08), 5, p.clone().multiply(xf(-0.75, 0.115, z, 0, 1, 0, -Math.PI / 2)), { tint: [1.6, 1.0, 0.8] });
}
part('');

// ---- what stands about on the terrace ------------------------------------------------------------------------
for (const q of [-1, 1]) { // braziers: a bronze bowl on three bent legs
  const x = q * 11.4, z = -14.2, h = 3.0, m = xf(x, FL, z, 0.4);
  made('bronze', pf(0, h - 0.5).thru([[0.72, h - 0.38], [1.28, h + 0.08], [1.50, h + 0.60]], 4).l(1.62, h + 0.66).l(1.62, h + 0.78).l(1.42, h + 0.78).thru([[1.18, h + 0.34], [0, h + 0.14]], 3), 30, m);
  made('gold', pf(1.56, h + 0.58).c(1.60, h + 0.70, 0.5, 4), 30, m);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, c = Math.cos(a), s = Math.sin(a); pipe('bronze', [[1.12, h + 0.02], [0.62, h * 0.56], [0.94, h * 0.18], [1.30, 0.10]].map(([r, y]) => [c * r, y, s * r]), 0.095, m, { segs: 14, radial: 7 }); geo('things', new THREE.SphereGeometry(0.17, 9, 6).scale(1.35, 0.7, 1), m.clone().multiply(xf(c * 1.36, 0.11, s * 1.36, -a)), lump('gold')); pipe('bronze', [[c * 0.62, h * 0.56, s * 0.62], [0, h * 0.50, 0]], 0.05, m, { segs: 2, radial: 5 }); }
  for (let i = 0; i < 30; i++) { const a = i * 2.4, d = 1.18 * Math.sqrt((i + 0.4) / 30), g = new THREE.IcosahedronGeometry(0.24, 0), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const f = 0.8 + 0.5 * noise(P.getX(k) * 9 + i, P.getY(k) * 9 + P.getZ(k) * 5); P.setXYZ(k, P.getX(k) * f, P.getY(k) * f * 0.8, P.getZ(k) * f); } g.computeVertexNormals(); geo('ember', g, m.clone().multiply(xf(Math.cos(a) * d, h + 0.62 + 0.24 * (1 - (d / 1.18) ** 2) + 0.06 * R(), Math.sin(a) * d, R() * 6, 1, R() * 2)), lump('black')); }
  fires.push({ at: [x, FL + h + 0.55, z], w: 2.3, h: 2.9, n: 3, round: true }); burn(x, FL + h + 1.7, z, 0.62, [62, 24, 6.5], true);
}
// wine jars with a band of lotus painted round the shoulder
function jar(x, z, s, tint, lie) {
  const m = xf(x, FL, z, R() * 6, s); if (lie) m.multiply(xf(0, 0.80, 0, 0, 1, Math.PI / 2 - 0.05));
  made('clay', pf(0.22, 0).thru([[0.50, 0.42], [0.76, 1.10], [0.83, 1.55]], 4), 26, m, { tint, k: 0.5 });
  turn('art', pf(0.83, 1.55).band('blue').l(0.835, 1.62).band('lotus').thru([[0.79, 1.98], [0.66, 2.26]], 3).band('blue').l(0.62, 2.32), 26, m, { tint: [1.1, 1.05, 1.0] });
  made('clay', pf(0.62, 2.32).thru([[0.36, 2.54], [0.30, 2.80], [0.33, 3.04]], 3).l(0.43, 3.10).l(0.42, 3.18).l(0.32, 3.16).l(0.24, 2.8), 26, m, { tint, k: 0.5 });
  for (const q of [-1, 1]) pipe('clay', [[q * 0.29, 2.74, 0], [q * 0.62, 2.86, 0], [q * 0.74, 2.52, 0], [q * 0.63, 2.24, 0]], 0.062, m, { segs: 10, radial: 6, tint });
}
jar(-14.0, -10.6, 1.12, [0.80, 0.98, 1.20]); jar(-15.4, -11.4, 0.9, [0.62, 0.74, 1.0]); jar(-13.0, -11.9, 0.72, [0.95, 1.22, 1.45]);
jar(20.4, 13.2, 1.15, [0.78, 0.98, 1.2]); jar(19.0, 14.6, 0.86, [0.92, 1.15, 1.35]); jar(-20.6, 14.4, 1.05, [0.74, 0.9, 1.1]);
{ // a basket of bread and dates
  const x = 14.0, z = -11.0, m = xf(x, FL, z), r = rng(8);
  made('basket', pf(0.95, 0).thru([[1.22, 0.5], [1.32, 1.02]], 3).l(1.40, 1.10).l(1.26, 1.12).l(1.10, 0.8).l(0, 0.7), 34, m, { k: 0.7 });
  for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? 0.62 : 0; geo('things', new THREE.SphereGeometry(0.40, 12, 8).scale(1.25, 0.62, 1), m.clone().multiply(xf(Math.cos(a) * d, 1.16 + (i ? 0.02 : 0.30), Math.sin(a) * d, r() * 6, 1, (r() - 0.5) * 0.5)), Object.assign({ tint: [0.95, 0.66, 0.40] }, lump('lime'))); }
  for (let i = 0; i < 34; i++) { const a = i * 2.4, d = 1.12 * Math.sqrt((i + 6) / 40); geo('things', new THREE.SphereGeometry(0.13, 6, 5), m.clone().multiply(xf(Math.cos(a) * d, 1.06 + 0.16 * r(), Math.sin(a) * d, r() * 6, [0.8, 0.8, 1.55], r() * 1.4)), Object.assign({ tint: [1.6, 1.3, 1.1] }, lump('date'))); }
}
{ // senet, the game of thirty squares, on a cedar stand
  const m = xf(-14.4, FL, -4.6, 1.25), T = (x, y, z, ...q) => m.clone().multiply(xf(x, y, z, ...q));
  stick('cedar', 3.9, 0.16, 2.0, T(0, 2.32, 0)); stick('gold', 3.7, 0.06, 1.8, T(0, 2.21, 0));
  for (const a of [-1, 1]) for (const b of [-1, 1]) { pipe('cedar', [[a * 1.66, 2.2, b * 0.72], [a * 1.74, 1.5, b * 0.80], [a * 1.60, 0.7, b * 0.70], [a * 1.68, 0.16, b * 0.76]], 0.11, m, { segs: 10, radial: 7 }); stick('gold', 0.26, 0.16, 0.32, T(a * 1.68, 0.08, b * 0.80)); }
  for (const a of [-1, 1]) pipe('cedar', [[a * 1.62, 0.75, -0.7], [a * 1.62, 0.75, 0.7]], 0.05, m, { segs: 2, radial: 6 }); pipe('cedar', [[-1.62, 0.75, 0], [1.62, 0.75, 0]], 0.05, m, { segs: 2, radial: 6 });
  stick('ebony', 3.1, 0.46, 0.98, T(0, 2.63, 0), { r: 0.02 }); const ivory = of('alabaster', 1), blue = of('glass', 1);
  for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) { const x = (i - 4.5) * 0.30, z = (j - 1) * 0.30, f = j === 1 && i > 4 && i % 2 ? blue : ivory, h = 0.128; put('things', [x - h, 2.874, z + h, x + h, 2.874, z + h, x + h, 2.874, z - h, x - h, 2.874, z - h], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [...f(i * 0.09, j * 0.3), ...f(i * 0.09 + 0.08, j * 0.3), ...f(i * 0.09 + 0.08, j * 0.3 + 0.2), ...f(i * 0.09, j * 0.3 + 0.2)], [0, 1, 2, 0, 2, 3], m, {}); }
  for (const [i, j, k] of [[0, 0, 0], [2, 0, 1], [3, 0, 0], [5, 0, 1], [8, 0, 0], [9, 1, 1], [7, 1, 0], [4, 1, 1], [1, 1, 0], [2, 2, 1]]) made(k ? 'glass' : 'alabaster', k ? pf(0.10, 0).l(0.10, 0.05).l(0.065, 0.11).l(0.10, 0.20).l(0.10, 0.25).l(0, 0.25) : pf(0.11, 0).l(0.10, 0.04).l(0.045, 0.26).l(0.06, 0.31).l(0, 0.36), 12, T((i - 4.5) * 0.30, 2.875, (j - 1) * 0.30), { k: 2 });
  for (let i = 0; i < 4; i++) stick(i % 2 ? 'alabaster' : 'ebony', 0.62, 0.035, 0.06, T(0.9 + i * 0.16, 2.42, 0.78, 0.5 + i * 0.7));
}
// drifts of sand in the corners
{
  const drift = (cx, cz, rx, rz, h, sd) => sheet('sand', (s, t) => { const a = s * TAU, w = 1 + 0.5 * (noise(Math.cos(a) * 1.3 + sd, Math.sin(a) * 1.3 + sd) - 0.5); return [cx + Math.cos(a) * t * rx * w, FL - 0.02 + h * Math.pow(Math.max(0, 1 - t * t), 1.6), cz + Math.sin(a) * t * rz * w]; }, 20, 6, 3, 2, { vert: true, uv: (s, t) => { const a = s * TAU; return [(cx + Math.cos(a) * t * rx) / 6, (cz + Math.sin(a) * t * rz) / 6]; } });
  drift(-21.6, -15.4, 3.0, 2.2, 0.60, 1); drift(21.8, -15.2, 2.6, 2.6, 0.55, 2); drift(-22.0, 1.5, 1.5, 5.2, 0.46, 3); drift(22.1, 4.2, 1.5, 4.4, 0.42, 4); drift(-10.8, -15.8, 2.6, 0.8, 0.30, 5); drift(21.4, 21.4, 3.2, 2.4, 0.6, 6); drift(-21.2, 21.6, 3.4, 2.2, 0.6, 7); drift(-14.4, 22.3, 4.0, 1.0, 0.35, 8); drift(15.0, 22.4, 3.0, 0.9, 0.3, 9);
}

// ---- the desert on three sides ------------------------------------------------------------------------------
function land(x, z) {
  const ax = Math.abs(x), D = Math.max(ax - TX, z - 26, 0);
  let h = FL - 1.8 + (noise(x * 0.028 + 9, z * 0.028 + 40) - 0.45) * 7 * step(4, 50, D) + (noise(x * 0.011 + 2, z * 0.011) - 0.4) * 9 * step(60, 220, D) + (noise(x * 0.11, z * 0.11 + 7) - 0.5) * 0.9 * step(1, 9, D);
  h = mix(h, FL - 0.03, (1 - step(8, 17, ax)) * step(20, 26, z) * (1 - step(58, 96, z)));                        // the court behind the gate
  const quay = 1 - step(64, 76, ax); return mix(mix(YW - 1.2, QUAY + 0.05, quay), h, step(mix(-33, -21.6, quay), mix(-10, -5, quay), z));   // down to the quay, and past its ends into the river
}
{
  const X = (t) => TX + 0.5 + 380 * Math.pow(t, 2.3), Zs = (t) => 26 + 380 * Math.pow(t, 2.3), shore = (x) => mix(-21, -33, step(64, 76, x)), A = 0.38;
  const P = (s, t) => { const q = s < 0.5 ? 1 : -1, k = s < 0.5 ? s : 1 - s; let x, z; if (k < A) { x = X(t); z = mix(shore(x), Zs(t), Math.pow(k / A, 1.25)); } else { x = X(t) * (1 - (k - A) / (0.5 - A)); z = Zs(t); } x *= q; return [x, land(x, z), z]; };
  sheet('sand', P, 100, 34, 200, 46, Object.assign({ k: 0.17, uv: (s, t) => { const p = P(s, t); return [p[0] / 13, p[2] / 13]; } }, GROUND));
}

// ---- palms -----------------------------------------------------------------------------------------------------
function palm(x, z, h, lean, way, o) {
  o = o || {}; const y0 = land(x, z) - 0.4, r = rng(Math.round(x * 31 + z * 7) + 999), la = way * Math.PI / 180, cx = (t) => [x + Math.cos(la) * lean * t * t, y0 + h * t, z + Math.sin(la) * lean * t * t], N = 12, rows = Math.round(h / 1.25), f = of('bark');
  sheet('things', (s, t) => { const c = cx(t), a = -s * TAU, q = 0.62 * (1.22 - 0.50 * Math.min(1, t * 5) - 0.12 * t + 0.42 * step(0.92, 1, t)); return [c[0] + Math.cos(a) * q, c[1], c[2] + Math.sin(a) * q]; }, N, rows, 1, 1, { vert: true, uv: (s, t) => f(s * 2, t * rows / 2) });
  const [px, py, pz] = cx(1), n = o.n || 34, len = o.l || 8.2, seg = 8;
  for (let i = 0; i < n; i++) {
    const age = i / n, a = i * 2.39996 + r(), l = len * (0.86 + 0.26 * r()) * (i < 4 ? 0.78 : 1), up = 1.32 - 2.05 * age + 0.15 * (r() - 0.5), droop = 1.15 + 0.55 * r(), dry = age > 0.88 ? 1 : 0, ca = Math.cos(a), sa = Math.sin(a), tw = (r() - 0.5) * 0.5;
    const spine = [[0.25, 0.15]]; for (let k = 1; k <= seg; k++) { const e = up - droop * Math.pow((k - 0.5) / seg, 1.35), p = spine[k - 1]; spine.push([p[0] + Math.cos(e) * l / seg, p[1] + Math.sin(e) * l / seg]); }
    const tint = dry ? [2.0, 1.05, 0.9] : [0.85 + 0.35 * r(), 0.9 + 0.25 * r(), 0.8 + 0.3 * r()];
    for (const q of [-1, 1]) sheet('leaf', (s, t) => {
      const k = Math.min(seg - 1e-6, t * seg), j = Math.floor(k), u = k - j, d = mix(spine[j][0], spine[j + 1][0], u), y = mix(spine[j][1], spine[j + 1][1], u), w = s * l * 0.165, dn = -w * (0.45 + 0.35 * t), side = q * w + tw * t * w;
      return [px + ca * d - sa * side, py + y + dn + 0.1, pz + sa * d + ca * side];
    }, 1, seg, 1, 1, { vert: true, tint, uv: (s, t) => [(128 + q * s * 126) / 512, 0.005 + 0.99 * t] });
  }
  for (let c = 0; c < (o.dates || 0); c++) { const a = 1.3 + c * 2.1, e = 1.1; for (let j = 0; j < 22; j++) { const q = j / 22, w = 0.34 * Math.sin(Math.PI * Math.min(1, q + 0.12)); geo('things', new THREE.OctahedronGeometry(0.17, 0), xf(px + Math.cos(a) * e + (r() - 0.5) * 2 * w, py - 0.4 - q * 1.7, pz + Math.sin(a) * e + (r() - 0.5) * 2 * w), Object.assign({ tint: [2.2, 1.35, 0.9] }, lump('date'))); } }
}
palm(-26.4, -22.0, 18.5, 4.6, -40, { dates: 3, n: 38, l: 8.8 }); palm(-31.5, -16.5, 15.0, 3.0, 25, { dates: 2 }); palm(-34, -3, 20, 4, 60, { dates: 2 }); palm(-29.5, 9, 16, 3.4, -30); palm(-41, -20, 17, 4, 200, { n: 26 }); palm(-46, 4, 18, 3, 10, { n: 26 });
palm(27.6, -21.0, 16.5, 3.6, 170, { dates: 3, n: 38, l: 8.4 }); palm(32.5, -14.0, 20.0, 4.4, 215, { dates: 2 }); palm(35, 3, 17, 3.6, 120, { dates: 2 }); palm(30, 14, 19, 3.8, 200); palm(44, -17, 18, 4, -20, { n: 26 }); palm(47, 8, 16, 3, 170, { n: 26 });
palm(-7.6, 47, 14, 2.4, 20, { n: 26 }); palm(8.4, 42, 15.5, 2.6, 160, { n: 26 }); palm(-13, 40, 17, 3, 190, { n: 26 }); palm(17, 52, 16, 3, 40, { n: 26 });

// papyrus and reeds along the quay's foot and on the banks beyond its ends
{
  const r = rng(12), CELL = { papyrus: [256, 0, 256, 512], reeds: [256, 512, 256, 256], lotus: [256, 768, 256, 256] };
  const clump = (kind, x, y, z, w, h, a, k) => { const [cx, cy, cw, ch] = CELL[kind], c = Math.cos(a), s = Math.sin(a), n = nrm([-s * 0.4, 0.85, c * 0.4]), pos = [], nor = [], uv = [], idx = []; for (let j = 0; j <= 2; j++) for (const q of [-1, 1]) { pos.push(x + c * q * w / 2, y + h * j / 2, z + s * q * w / 2); nor.push(...n); uv.push((cx + cw * (0.5 + q * 0.494)) / 512, 1 - (cy + ch * (1 - j / 2 * 0.99 - 0.005)) / 1024); } for (let j = 0; j < 2; j++) idx.push(j * 2, j * 2 + 1, j * 2 + 3, j * 2, j * 2 + 3, j * 2 + 2); put('reed', pos, nor, uv, idx, null, { tint: k }); };
  const bank = (x, z, y) => { const k = 0.55 + 0.35 * r(), t = [k * 1.15, k * (0.92 + 0.14 * r()), k * 0.9]; if (r() < 0.62) clump('papyrus', x, y, z, 3.6 + r() * 1.4, 6.2 + r() * 2.6, (r() - 0.5) * 1.6, t); else clump('reeds', x, y, z, 3.8 + r() * 1.8, 3.4 + r() * 1.6, (r() - 0.5) * 1.6, t); };
  for (let i = 0; i < 74; i++) { const q = i % 2 ? 1 : -1, x = q * (15.5 + 52 * Math.pow(r(), 1.25)); bank(x, -28.1 - r() * 3.0, YW - 0.5); }
  for (let i = 0; i < 56; i++) { const q = i % 2 ? 1 : -1, x = q * (70 + 110 * r()), z = -27.5 - r() * 4.0; bank(x, z, Math.max(YW - 0.5, land(x, z) - 0.2)); }
}

// ---- boats on the river --------------------------------------------------------------------------------------
// Built where it is lit, about the spot where its mast meets the water; the game moves it from there.
function boat(name, z, s, yard, tint) {
  part(name); const m = xf(0, YW, z, 0, s), v = new THREE.Vector3(), T = (x, y, w) => v.set(x, y, w).applyMatrix4(m).toArray();
  // a hull like a bundle of reeds, both ends rising
  const deck = (u) => 0.9 + 3.3 * Math.pow(Math.abs(u), 3.4), keel = (u) => -0.55 + 3.4 * Math.pow(Math.abs(u), 2.9), beam = (u) => 1.75 * Math.pow(Math.max(0.0015, 1 - Math.pow(Math.abs(u), 2.4)), 0.62) + 0.10, X = (u) => u * 8.6, wood = of('cedar', 1);
  for (const q of [-1, 1]) { sheet('things', (a, b) => { const u = a * 2 - 1, c = b * Math.PI / 2; return T(X(u), mix(keel(u), deck(u), 1 - Math.cos(c)), q * beam(u) * Math.sin(c)); }, 24, 6, 1, 1, { vert: true, flip: q < 0, uv: (a, b) => wood(a * 6, b * 1.4), tint: [1.5, 1.35, 1.1] }); }
  sheet('things', (a, b) => { const u = (a * 2 - 1) * 0.93; return T(X(u), deck(u) - 0.10, (b * 2 - 1) * beam(u) * 0.96); }, 20, 1, 1, 1, { vert: true, flip: true, uv: (a, b) => wood(a * 5, b), tint: [1.25, 1.2, 1.1] });
  for (const q of [-1, 1]) { const u = 0.985 * q; geo('things', new THREE.ConeGeometry(0.42, 1.1, 10).rotateX(Math.PI), m.clone().multiply(xf(X(u) + q * 0.3, deck(u) + 0.55, 0, 0, 1, 0, -q * 0.45)), Object.assign({ tint: [0.9, 1.1, 0.7] }, lump('leaf'))); }
  // a cabin of painted mats, amidships toward the stern
  stick('basket', 3.0, 1.9, 2.0, m.clone().multiply(xf(2.6, 1.85, 0)), { tint: [1.5, 1.35, 1.2] }); stick('linen', 3.4, 0.22, 2.4, m.clone().multiply(xf(2.6, 2.9, 0)));
  const rope = (a, b, w) => pipe('linen', [a, b], w || 0.035, m, { segs: 1, radial: 4, tint: [0.7, 0.6, 0.45] });
  // mast, yards and the broad low sail, braced to the wind from the right
  const H = 12.4, lo = 2.6, hi = 11.2, W = 6.4, ca = Math.cos(yard), sa = Math.sin(yard), S = (x, y, d) => [-1.2 + ca * x - sa * d, y, sa * x + ca * d]; pipe('cedar', [[-1.0, 0.2, 0], [-1.0, H, 0]], 0.14, m, { segs: 1, radial: 7 });
  for (const y of [lo, hi]) pipe('cedar', [S(-W - 0.5, y, 0), S(0, y + (y === lo ? 0.10 : -0.10), 0), S(W + 0.5, y, 0)], 0.10, m, { segs: 4, radial: 6 });
  const f = of('linen'); for (const q of [-1, 1]) for (let c = 0; c < 6; c++) sheet('things', (a, b) => { const y = mix(lo, hi, (c + b) / 6), x = (a * 2 - 1) * W, belly = 1.55 * Math.sin(Math.PI * (c + b) / 6) * (1 - Math.pow(Math.abs(a * 2 - 1), 2.5)); return T(...S(x, y, belly + q * 0.02)); }, 10, 2, 1, 1, { vert: true, flip: q < 0, uv: (a, b) => f(a * 3, b), tint: tint.map((k) => k * (c % 2 ? 1 : 0.92)) });
  for (const [x, y] of [[-8.2, 3.6], [8.2, 3.6]]) rope([-1.0, H - 0.2, 0], [x, y, 0]); for (const q of [-1, 1]) { rope([-1.0, H - 0.4, 0], S(q * W, hi, 0)); rope(S(q * W, hi, 0), [6.2, 1.8, q * 0.6]); }
  // a steering oar, and the crew
  for (const q of [-1, 1]) { pipe('cedar', [[7.2, 3.3, q * 0.7], [8.6, 0.2, q * 1.2]], 0.07, m, { segs: 1, radial: 5 }); stick('cedar', 0.10, 1.5, 0.5, m.clone().multiply(xf(8.8, -0.2, q * 1.27, 0, 1, 0, -0.42))); }
  const man = (x, z1, a, up) => { const p = m.clone().multiply(xf(x, 0.86 + (Math.abs(x) > 5 ? 0.7 : 0), z1, a, 1.12)); made('linen', pf(0.20, 0.55).l(0.24, 0.6).l(0.17, 1.02), 8, p); made('clay', pf(0.13, 0).l(0.15, 0.55), 6, p, { tint: [0.55, 0.45, 0.42] }); made('clay', pf(0.16, 1.0).l(0.23, 1.38).l(0.08, 1.50).l(0.075, 1.56).c(0.05, 1.84, 0.55, 4).l(0, 1.86), 8, p, { tint: [0.6, 0.48, 0.44] }); geo('things', new THREE.SphereGeometry(0.135, 8, 5), p.clone().multiply(xf(0, 1.74, -0.02)), lump('black')); for (const q of [-1, 1]) pipe('clay', [[q * 0.22, 1.36, 0], [q * 0.28, 1.1, 0.14], [q * 0.14, up ? 1.5 : 1.02, 0.42]], 0.045, p, { segs: 4, radial: 5, tint: [0.6, 0.48, 0.44] }); };
  man(6.4, 0, -1.57, 0); man(-3.6, 0.5, 1.2, 1); man(-4.6, -0.4, 1.57, 1); man(-7.0, 0, -1.4, 0); man(0.4, 0.8, 0.4, 0);
  part('');
  pivots[name] = [0, YW, z];
}
boat('boat1', -84, 1.0, 0.50, [1.10, 1.02, 0.86]); boat('boat2', -101, 0.94, 0.36, [1.06, 0.80, 0.56]);
moves.push({ part: 'boat1', from: [430, YW, -84], to: [-430, YW, -84], time: 520, at: 0.545, bob: 0.10, rock: 0.018, mirror: true }, { part: 'boat2', from: [430, YW, -101], to: [-430, YW, -101], time: 690, at: 0.41, bob: 0.08, rock: 0.014, mirror: true });

// ---- for the game -------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('gs/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`gs/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 76 }); two('art', 'n', { tile: 1, q: 76, half: 1 }); two('art', 'r', { tile: 1, q: 74 });
for (const n of ['stone', 'slab']) { colour(n, { tile: 1, sharp: 8, q: 80 }); two(n, 'n', { tile: 1, sharp: 8, q: 66 }); two(n, 'r', { tile: 1, q: 74 }); }
colour('ring', { sharp: 8, q: 82 }); two('ring', 'n', { sharp: 4, q: 80, half: 1 }); two('ring', 'r', { q: 76 });
colour('table', { sharp: 8, q: 86 }); two('table', 'n', { sharp: 4, q: 82 }); two('table', 'r', { q: 80 });
colour('things', { q: 82 }); two('things', 'n', { q: 76 }); two('things', 'r', { q: 78 });
colour('plants', { q: 82 }); two('plants', 'r', { q: 88 }); two('sand', 'n', { tile: 1, sharp: 8, q: 74 });
const GAIN = 1.0;
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 88 }], ['bank-c', 'colour', { sharp: 4, q: 85 }], ['sand-c', 'colour', { sharp: 4, q: 85 }], ['far-r', 'two', { q: 84 }], ['ripple-n', 'two', { tile: 1, sharp: 8 }]]) pics[n] = Object.assign({ file: at('gtex/' + n + '.png'), kind }, o);
module.exports = {
  lights, pivots, split: 400, apart: ['s'], whole: ['ring', 'table', 'slab', 'cloth', 'ember', 'sand'],
  pack: {
    flames, fires, simplify: { parts: { ontable: 0.003 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-60, FL, -60], [60, 40, 60]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, bounds: { r: 14, y0: -4, y1: 11.2, tableS: TH + 0.35, tableY: TOP, solid: [[-8.1, -1, 5.5, -5.7, 2.2, 7.9], [5.3, -1, -7.3, 8.1, 1.6, -4.5], [6.0, -1, 5.3, 7.8, 2.1, 6.7]] },
      outdoor: true, vista: true, haze: 0.0016, fog: '#d8a679', fogDensity: 0, hemi: ['#ffdcb4', '#7a5230'], lights: { hemi: 0.7, chand: 0, color: '#ffc890', fire: 1 }, glow: 1.0,
      key: { from: [18, 11.5, -3.2], color: '#ffcb8f', power: 4.6 },
    },
    far: { eye: [0, 5.5, 12], sun: SUN, bank: [80, -7.5, 12.8], sand: [80, -3.2, 12.8], low: -4, bend: 1.35, glow: 3.4 * GAIN / Math.PI, water: YW, shore: -119, quay: -27.4, deep: [0.098, 0.084, 0.048].map((c) => c * GAIN), glitter: [1.0, 0.65, 0.32].map((c) => c * GAIN) },
    birds: [{ from: [120, 26, -190], go: [-5.2, 0, -0.6], span: 260, n: 11, size: 1.25, tint: [0.85, 0.74, 0.62] }], moves,
  },
};
