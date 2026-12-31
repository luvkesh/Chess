'use strict';
// A hall of sculpture under a vault of glass, a summer's noon: white marble, gilt lines, green palms, blue sky. In the north
// (-z) a flight of steps between two lions goes up to the Winged Victory on the prow of her ship (./marble/nike.py), palms
// and agapanthus in beds on both sides, behind her a wall of glass and the garden (painted, ./marble/far.py). In the west
// (-x) the hall is open to a terrace with orange trees and the lake beyond; in the east a gallery of red stucco under a
// coffered ceiling keeps the statues, a block of marble still half horse, a shelf of plaster casts. Behind the players
// water falls from shell to shell. The table is black marble inlaid with flowers of coloured stone.
// ../layout.js reads this; WORK lies in the folder that holds bs/ (marble/surfaces.py), bparts/ (nike.py), aparts/, rparts/,
// vparts/, gparts/ (sculptures of Athens, Rome, Venice and Giza, here in marble and plaster) and bview/ (../view.py).
const path = require('path');
const L = require('../shapes.js');
const { mix, through, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, TABLE, PLANTS } = require('./marble/pictures.js');
const FAR = require('./marble/far.json');
const { THREE, TAU, add3, rng, part, mat, geo, xf, sheet, plane, flat, outline, pf, sweep, turn, fluted, cbox, use, FLOORP, rect, circle } = L;
const at = (f) => path.join(L.work, '..', f), V3 = THREE.Vector3, ON = (o, more) => Object.assign({}, o, more), DEG = Math.PI / 180;
const FL = -4.6, TOP = -0.46, LAWN = -10.6;                                     // the floor, the table's top, the garden's ground
const CX = 22.5, CZ = 28.2, HC = 14, YA = FL + HC, YE = YA + 3.18;               // the columns' axes, their height, the head of what they carry
const ZN = -50, ZS = 29.4, EX = 31, WX = -44, LAND = 1.4, STEP0 = -18, STEP1 = -31.6;      // the glass wall in the north, the wall in the south, the gallery's wall, the terrace's edge, the landing, the steps
const RV = 29, HALF = 21.4, VY = YE - Math.sqrt(RV * RV - HALF * HALF), A0 = Math.asin(HALF / RV);      // the vault: its radius, half its span, its middle
const UP = [0, 1, 0], SUN = (() => { const l = Math.hypot(0.50, 0.72, 0.48); return [0.50 / l, 0.72 / l, 0.48 / l]; })();
const lights = [], fires = [], flames = [], steam = [], pivots = {}, moves = [];
L.sides((x, y, z) => (Math.abs(x) < 13.2 && z > -14 && z < 14 ? '' : z < -15.5 ? (x < -13.6 ? 'nw' : x > 13.6 ? 'ne' : 'n') : z > 20 ? (x < -9 ? 'sw' : x > 9 ? 'se' : 's') : x > 0 ? 'e' : 'w'));
const GROUND = { side: 'ground' }, ROOFN = { side: 'roofn' }, ROOFS = { side: 'roofs' };

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const worked = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o), carved = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r' }, o);
const DRAWN = {
  marble: [[0.884, 0.849, 0.785], worked('marble', { gloss: 0.8, open: 0.2 })],
  art: [[0.800, 0.740, 0.651], carved('art', { gloss: 1.1, open: 0.2 })],
  table: [[0.119, 0.098, 0.083], { c: 'table-c', r: 'table-r', gloss: 1.2, open: 0.3, top: 1 }],
  floor: [[0.610, 0.591, 0.555], carved('floor', { gloss: 1.2, open: 0.25 })],
  wall: [[0.348, 0.039, 0.018], worked('wall', { gloss: 0.7 })],
  plants: [[0.113, 0.228, 0.069], { c: 'plants-c', r: 'plants-r', rk: 'cut', rough: 0.58, gloss: 1.0, thin: 0.42, sway: 0.07 }, { sheet: true, cut: at('bs/plants.cut') }],
  things: [[0.575, 0.417, 0.302], carved('things', { gloss: 1.1, open: 0.3 })],
  water: [[0.05, 0.10, 0.10], { tint: [0.035, 0.085, 0.085], n: 'water-n', rough: 0.05, gloss: 2.2, open: 0.6, bump: 0.55, roll: 0.012 }],
  fall: [[0.8, 0.85, 0.9], { kind: 'veil', r: 'fall-r', glow: [1, 1, 1], thick: 0.55, roll: 0.55 }, { clear: true, sheet: true }],
  shaft: [[0, 0, 0], { kind: 'veil', r: 'shaft-r', glow: [1, 1, 1], thick: 0 }, { clear: true, sheet: true }],
  glass: [[0.5, 0.5, 0.5], { kind: 'pane', glow: [0.55, 0.58, 0.62] }, { clear: true }],
  phial: [[0.5, 0.5, 0.5], { kind: 'pane', glow: [1.9, 1.9, 1.85] }, { clear: true }],
  crystal: [[0.6, 0.55, 0.5], { kind: 'crystal', stain: 1, split: 0.01 }, { clear: true }],
  ghost: [[0.30, 0.27, 0.24], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe, lath } = stuffs(['marble', 'grey', 'gold', 'bronze', 'white', 'clay', 'soil', 'bark', 'steel', 'walnut', 'sand', 'paper', 'grape', 'peach', 'orange', 'cream']);
lights.push([2, ...SUN, 0.010, 3.8, 3.3, 2.55, 0, 0, 0, 0, 0, 0]);

// The painted sheet. A run of a moulding takes a whole number of motifs from its band.
const PIX = 2048, V = (y) => 1 - y / PIX;
{ const bands = {}; for (const [n, [y, h, m]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m, n: PIX / m }; for (const n of ['gold', 'cream', 'crimson']) { const [y, h, m] = BANDS[n]; bands[n] = { v0: V(y + h - 8), v1: V(y + 8), h: h - 16, m, n: PIX / m }; } L.trims({ w: 1, bands }); }
const painted = (band, o, u, v, w, h, from, opt) => { const [y, high] = BANDS[band], px = high / h; plane('art', o, u, v, w, h, ON({ uv: (s, t) => [((from || 0) + s * w * px) / PIX, V(y + 1.5 + (high - 3) * (1 - t))] }, opt)); };      // a flat piece of a band
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PIX, V(y + 3 + (h - 6) * (1 - b))]; };
const picture = (name, o, u, v, w, h, opt) => plane('art', o, u, v, w, h, ON({ uv: (s, t) => spot(name, s, t) }, opt));
const round = (name, r, m, opt) => { const g = new THREE.CircleGeometry(r, r < 0.4 ? 14 : 32), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, ...spot(name, U.getX(i), U.getY(i))); geo('art', g, m, opt); };
const relief = (o, u, w, h, opt) => { const [x, y, pw, ph] = SPOTS.relief, one = h * pw / ph, n = Math.max(1, Math.round(w / one)); for (let i = 0; i < n; i++) plane('art', add3(o, u, i * w / n), u, UP, w / n, h, ON({ uv: (s, t) => [(x + 1 + (pw - 2) * s) / PIX, V(y + 3 + (ph - 6) * (1 - t))] }, opt)); };      // the riders
const MB = { tile: 8 }, WALL = { tile: 7 }, TF = 12;
const laid = (x0, z0, x1, z1, y, o) => plane('floor', [x0, y, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, ON(ON({ uv: (s, t) => [mix(x0, x1, s) / TF, -mix(z1, z0, t) / TF] }, GROUND), o));
const slab = (x0, x1, y0, y1, z0, z1, o) => cbox('marble', x1 - x0, y1 - y0, z1 - z0, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], ON(MB, o));
const local = (m) => ({ P: (x, y, z) => new V3(x, y, z).applyMatrix4(m).toArray(), D: (x, y, z) => new V3(x, y, z).transformDirection(m).toArray(), M: (x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r)) });
const lit = (x, y, z, c, a, b) => lights.push([1, x, y, z, 0, ...c, ...a, ...b, 0]);
const JET = (t) => 0.51 + 0.48 * t, STRAND = (t) => 0.01 + 0.48 * t;           // the halves of the picture of falling water
const veil = (m, fn, nu, nv, k, o) => sheet(m, fn, nu, nv, 1, 1, ON({ vert: true, shade: new Array((nu + 1) * (nv + 1)).fill(k) }, o));      // falling water, k: how dense
const splash = (at, r0, r1, h, n, k, o) => sheet('fall', (s, t) => { const a = t * TAU, r = mix(r0, r1, s), p = at(Math.cos(a) * r, Math.sin(a) * r); p[1] += h * Math.sqrt(s); return p; }, 1, n, 1, 1, ON({ vert: true, shade: Array.from({ length: 2 * (n + 1) }, (_, i) => (i % 2 ? 0 : k)), tint: [0.92, 0.97, 1.0] }, o));      // where water strikes water
const CAST = (S) => ON({ mats: { things: 'marble' } }, S);                       // marble/casts.py leaves its pieces on the field of marble of `things`; most take the hall's own marble

// ---- walls: a runs along each from its middle as one looks at it, y from the floor, d out of it -------------------------
const EAST = { u: [0, 0, 1], n: [-1, 0, 0], o: [EX, 0, 0], O: (a, y, d) => [EX - (d || 0), FL + y, a], side: 'e' }, SOUTH = { u: [-1, 0, 0], n: [0, 0, -1], o: [0, 0, ZS], O: (a, y, d) => [-a, FL + y, ZS - (d || 0)], side: 's' };
const deeper = (W, d) => ON(W, { o: add3(W.o, W.n, d), O: (a, y, e) => W.O(a, y, d + (e || 0)) });
const basis = (W, a, y, d) => new THREE.Matrix4().makeBasis(new V3(...W.u), new V3(0, 1, 0), new V3(...W.n)).setPosition(...W.O(a, y, d));
const run = (m, W, pts, closed, P, o) => sweep(m, pts.map(([a, y]) => [-a, y + FL]).reverse(), closed, P, { O: W.o, U: W.u.map((v) => -v), V: UP, N: W.n }, ON({ vert: true, every: 3 }, o));
const oblong = (a0, y0, a1, y1) => [[a0, y0], [a0, y1], [a1, y1], [a1, y0]];
const over = (c, r, y, n) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [c + Math.cos(a) * r, y + Math.sin(a) * r]; });
const hole = (c, r, y, n) => [[c - r, 0], ...over(c, r, y, n || 24), [c + r, 0]];

// ---- the floor, and two long basins let into it ---------------------------------------------------------------------------
const R0 = 15.5, R1 = 18.7, RZ0 = -12, RZ1 = 22;                                // the basins: from, to (on both sides), and their ends
laid(-6, -6, 6, 6, FL, { k: 0.8 }); laid(-R0, -6, -6, 6, FL, { k: 1 }); laid(6, -6, R0, 6, FL, { k: 1 }); laid(-R0, STEP0, R0, -6, FL, { k: 1 }); laid(-R0, 6, R0, ZS, FL, { k: 1 });
for (const q of [-1, 1]) {
  const x = (a, b) => (q > 0 ? [a, b] : [-b, -a]), put = (a, z0, b, z1, k) => { const [x0, x1] = x(a, b); laid(x0, z0, x1, z1, FL, { k }); };
  put(R0, STEP0 - 1.4, R1, RZ0, 1); put(R0, RZ1, R1, ZS, 1); put(R1, STEP0 - 1.4, CX + 1.4, 6, 1); put(R1, 6, CX + 1.4, ZS + 2, 1); if (q > 0) { put(CX + 1.4, STEP0, EX, 6, 0.8); put(CX + 1.4, 6, EX, ZS, 0.8); } else { put(CX + 1.4, ZN - 1, -WX, -14, 0.6); put(CX + 1.4, -14, -WX, 14, 0.7); put(CX + 1.4, 14, -WX, 42, 0.6); }
  put(CX - 1.5, ZN, CX + 2.6, STEP0 - 1.4, 0.7); const [a, b] = x(R0, R1), S = { side: q > 0 ? 'e' : 'w' }, edge = rect(a, RZ0, b, RZ1);
  sweep('marble', edge.slice().reverse(), true, pf(-0.30, FL - 0.8).l(-0.30, FL + 0.10).c(0.14, FL + 0.16, 0.45, 4).l(0.20, FL), FLOORP(0), ON({ vert: true, every: 3 }, ON(MB, S)));
  sweep('art', edge.slice().reverse(), true, pf(0.62, FL + 0.012).band('gold').l(0.46, FL + 0.012), FLOORP(0), ON({ vert: true, every: 6 }, S));
  plane('water', [a, FL - 0.20, RZ1], [1, 0, 0], [0, 0, -1], R1 - R0, RZ1 - RZ0, ON({ k: 0.7, uv: (s, t) => [t * 9, s * 0.9] }, S));
  // thin bows of water leap along them
  for (let i = 0; i < 7; i++) { const z = RZ0 + 3 + i * (RZ1 - RZ0 - 6) / 6, X0 = q * (R1 - 0.25), X1 = q * (R0 + 0.55), h = 2.3; for (const w of [0, 1]) veil('fall', (s, t) => { const e = (t - 0.5) * mix(0.42, 1.0, s), y = FL - 0.1 + 4 * h * s * (1 - s); return [mix(X0, X1, s), y + (w ? e : 0), z + (w ? 0 : e)]; }, 9, 1, 0.9, ON({ tint: [0.92, 0.96, 1.0], uv: (s, t) => [s * 0.9 + i * 0.3, JET(t)] }, S)); splash((a, b) => [X1 + a, FL - 0.22, z + b], 0.12, 0.40, 0.36, 7, 0.9, ON({ uv: (s, t) => [s * 0.12 + i * 0.3, STRAND(0.2 + 0.6 * t)] }, S)); }
}

// ---- columns -----------------------------------------------------------------------------------------------------------------
function curl(m, H, r0, r1, w, a, S, fine) {                                    // a leaf that leans out and rolls over at its tip
  const A = [Math.cos(a), Math.sin(a)], C = through([[r0, 0.10, 0], [r0 * 1.10, H * 0.45, 0], [mix(r0, r1, 0.62), H * 0.84, 0], [r1, H, 0], [r1 * 1.07, H * 0.88, 0], [r1 * 0.98, H * 0.76, 0]]);
  const f = (s, t) => { const p = C.p(t), x = (s - 0.5) * 2, wd = w * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.10 + t * 0.84))) * (1 + 0.10 * Math.sin(t * 19)), out = p[0] - Math.abs(x) * 0.10 * H + 0.05 * H * (1 - Math.abs(x)); return new V3(A[0] * out - A[1] * x * wd, p[1], A[1] * out + A[0] * x * wd).applyMatrix4(m).toArray(); };
  sheet('marble', (s, t) => f(1 - s, t), fine ? 3 : 2, 4, 1, 1, ON({ vert: true, uv: (s, t) => [s * 0.2, t * 0.3] }, S)); if (fine) sheet('marble', (s, t) => f(s, 0.62 + 0.38 * t), 1, 2, 1, 1, ON({ vert: true, uv: (s, t) => [s * 0.2, t * 0.3] }, S));
}
function column(x, z, S, fine, h, y0) {
  h = h || HC; const y = y0 === undefined ? FL : y0, m = xf(x, y, z), r = 0.94, neck = 0.80, hc = 2.20, ring = (P, k) => turn('marble', P, fine ? 20 : 12, m, ON({ uv: (t, q) => [t * 0.7 + x * 0.13, q.d / 8 + (k || 0)] }, S));
  cbox('marble', 2.76, 0.42, 2.76, [x, y + 0.21, z], ON(ON(MB, { skip: 'u' }), S)); ring(pf(1.36, 0.42).c(1.36, 0.80, 0.5, 3).l(1.18, 0.84).c(1.18, 1.14, -0.3, 2).c(1.20, 1.38, 0.5, 2).l(r, 1.44).l(r, 1.62));
  fluted('marble', xf(x, y + 1.60, z), h - hc - 1.86, fine ? 18 : 14, (t) => mix(r, neck, Math.pow(t, 1.5)), ON({ depth: 0.11, seg: fine ? 3 : 2, nv: fine ? 3 : 2, tile: 8 }, S));
  made('gold', pf(neck * 1.0, h - hc - 0.30).c(neck * 1.0, h - hc - 0.06, 0.55, 3).l(neck * 0.94, h - hc), fine ? 20 : 12, m, S);
  const q = xf(x, y + h - hc, z); turn('marble', pf(neck * 0.92, 0).thru([[neck * 0.94, hc * 0.55], [neck * 1.32, hc * 0.90]], 3), fine ? 16 : 10, q, ON({ uv: (t, w) => [t, w.d / 8] }, S));
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + TAU / 16; curl(q, hc * 0.46, neck * 0.96, neck * 1.38, neck * 0.38, a, S, fine); curl(q, hc * 0.80, neck * 0.98, neck * 1.52, neck * 0.38, a + TAU / 16, S, fine); }
  for (let i = 0; i < 4; i++) {                                                 // the volutes under the corners, gilt
    const a = (i + 0.5) / 4 * TAU, c = Math.cos(a), s = Math.sin(a), P = (u, v) => [c * u, v, s * u], n = fine ? 7 : 5; lath('gold', [P(neck * 1.0, hc * 0.52), P(neck * 1.30, hc * 0.82), P(neck * 1.74, hc * 0.93), P(neck * 1.90, hc * 0.80), P(neck * 1.76, hc * 0.70), P(neck * 1.62, hc * 0.77), P(neck * 1.70, hc * 0.83)], [0.16, 0.12], 0.10, q, ON({ across: [-s, 0, c], segs: n }, S));
    const b = i / 4 * TAU; geo('things', new THREE.SphereGeometry(0.20, fine ? 6 : 5, fine ? 4 : 3), q.clone().multiply(xf(Math.cos(b) * neck * 1.50, hc * 0.955, Math.sin(b) * neck * 1.50)), ON(lump('gold'), S));
  }
  const R = neck * 2.02, H0 = y + h - hc * 0.095, face = []; for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU, b = a + TAU / 4, p0 = [Math.cos(a + 0.09) * R, Math.sin(a + 0.09) * R], p1 = [Math.cos(b - 0.09) * R, Math.sin(b - 0.09) * R]; for (let k = 0; k <= 4; k++) { const t = k / 4, e = 1 - 0.17 * 4 * t * (1 - t); face.push([x + mix(p0[0], p1[0], t) * e, z + mix(p0[1], p1[1], t) * e]); } }
  sweep('marble', face.slice().reverse(), true, pf(-0.22, H0).l(0, H0).c(0.06, H0 + hc * 0.095, 0.2, 2), FLOORP(0), ON({ vert: true, every: 9 }, ON(MB, S))); flat('marble', outline(face.map(([a, b]) => [a, b])), [0, H0 + 0.01, 0], [1, 0, 0], [0, 0, 1], ON({ vert: true, flip: false }, ON(MB, S)));
}
const BAYS = [-44, -36, -28, -20, -12, -4, 4, 12, 20, 28.2];
for (const q of [-1, 1]) for (const z of BAYS) column(q * CX, z, {}, z > -22);
for (const x of [-15, -7.9, 7.9, 15]) column(x, CZ, {}, true);

// ---- what they carry: three steps of white marble, a frieze of gilt scrolls, egg and leaf -----------------------------------------
{
  const i = CX - 1.15, s = CZ - 1.15, P = () => pf(-2.3, 0).band('cream').l(0, 0).l(0, 0.40).l(0.05, 0.42).l(0.05, 0.80).band('bead').c(0.12, 0.98, 0.4, 2).band('gold').l(0.14, 1.04).l(0.0, 1.06).band('scroll').l(0.0, 2.10).band('gold').l(0.10, 2.14).band('egg').c(0.42, 2.44, -0.2, 3).band('gold').l(0.50, 2.47).l(0.50, 2.66).band('acanthus').c(0.98, 3.06, -0.22, 4).band('gold').l(1.02, 3.10).l(1.02, 3.18).band('cream').l(-2.3, 3.18);
  sweep('art', [[i, ZN], [i, -18]], false, P(), FLOORP(YA), { vert: true, every: 4, side: 'ne' }); sweep('art', [[i, -18], [i, s], [-i, s], [-i, -18]], false, P(), FLOORP(YA), { vert: true, every: 4 }); sweep('art', [[-i, -18], [-i, ZN]], false, P(), FLOORP(YA), { vert: true, every: 4, side: 'nw' });
  // seen from the gallery and the terrace: plain
  for (const q of [-1, 1]) plane('marble', [q * (CX + 1.15), YA, q > 0 ? ZN : ZS], [0, 0, q], UP, ZS - ZN, 3.18, ON({ flip: false, k: 0.4, side: q > 0 ? 'e' : 'w' }, MB));
}

// ---- the vault: ribs of white iron with a gilt line under them, bars, glass ----------------------------------------------------------
{
  const P = (a, r, z) => [Math.sin(a) * r, VY + Math.cos(a) * r, z], N = 18, wh = of('white', 0.35), gold = BANDS.rope;
  const girder = (z, w, d, m, S) => {
    const L0 = 2 * A0 * RV, a = (s) => mix(-A0, A0, s), uv = (s, t) => wh(s * L0, t * 0.6);
    if (m === 'art') sheet('art', (s, t) => P(a(s), RV - d, z + mix(w / 2, -w / 2, t)), N, 1, 1, 1, ON({ vert: true, uv: (s, t) => [s * L0 * (gold[1] / w) / PIX, V(gold[0] + 1.5 + (gold[1] - 3) * t)] }, S)); else sheet('things', (s, t) => P(a(s), RV - d, z + mix(w / 2, -w / 2, t)), N, 1, 1, 1, ON({ vert: true, uv }, S));
    for (const e of [-1, 1]) sheet('things', (s, t) => P(a(e > 0 ? s : 1 - s), mix(RV - d, RV + 0.1, t), z + e * w / 2), N, 1, 1, 1, ON({ vert: true, uv }, S));
  };
  for (const z of BAYS) girder(z, 0.62, 1.05, 'art', z < -8 ? ROOFN : ROOFS);
  for (let z = -48; z < ZS; z += 2) if (!BAYS.some((b) => Math.abs(b - z) < 0.7)) girder(z, 0.13, 0.24, 'things', z < -8 ? ROOFN : ROOFS);
  for (const [z0, z1, S] of [[ZN, -8, ROOFN], [-8, ZS, ROOFS]]) {
    for (let i = 1; i < 14; i++) { const a = mix(-A0, A0, i / 14), big = i % 7 === 0, w = big ? 0.42 : 0.16, d = big ? 0.75 : 0.34, r = [Math.sin(a), Math.cos(a)], c = [Math.cos(a), -Math.sin(a)], Q = (e, k) => [r[0] * (RV - k) + c[0] * e, VY + r[1] * (RV - k) + c[1] * e]; for (const [p, q] of [[Q(-w / 2, d), Q(w / 2, d)], [Q(w / 2, d), Q(w / 2, 0)], [Q(-w / 2, 0), Q(-w / 2, d)]]) plane('things', [p[0], p[1], z0], [0, 0, 1], [q[0] - p[0], q[1] - p[1], 0], z1 - z0, 1, ON({ vert: true, nu: 6, uv: (s, t) => wh(s * (z1 - z0), t * 0.4) }, S)); }
    sheet('glass', (s, t) => P(mix(-A0, A0, s), RV, mix(z1, z0, t)), 14, 1, 1, 1, ON({ vert: true }, S));
  }
  // both ends: a fan of glass over a bar, in the north the wall of glass under it
  for (const [z, q, S] of [[ZN, 1, { side: 'n' }], [ZS - 0.2, -1, { side: 's' }]]) {
    const bar = (x0, y0, x1, y1, w) => lath(q > 0 ? 'bronze' : 'white', [[x0, y0, z], [(x0 + x1) / 2, (y0 + y1) / 2, z], [x1, y1, z]], w, w * 1.3, null, ON({ across: Math.abs(x1 - x0) > Math.abs(y1 - y0) ? [0, 1, 0] : [1, 0, 0], segs: 2, tint: q > 0 ? [0.42, 0.50, 0.55] : undefined }, S));
    bar(-HALF, YE, HALF, YE, 0.42); for (let i = 1; i < 10; i++) { const a = (i / 10 - 0.5) * 2 * 1.30, c = [Math.sin(a), Math.cos(a)]; let t = 3.4; while (Math.hypot(c[0] * t, YE + c[1] * t - VY) < RV - 0.2 && t < 40) t += 0.1; bar(c[0] * 3.4, YE + c[1] * 3.4, c[0] * t, YE + c[1] * t, 0.17); }
    pipe('gold', over(0, 3.4, YE, 14).map(([x, y]) => [x, y, z]), 0.16, null, ON({ segs: 16, radial: 5 }, S)); pipe(q > 0 ? 'bronze' : 'white', over(0, 6.6, YE, 14).map(([x, y]) => [x, y, z]), 0.10, null, ON({ segs: 16, radial: 4, tint: q > 0 ? [0.42, 0.50, 0.55] : undefined }, S));
    const fan = outline([[-HALF, 0], ...Array.from({ length: 15 }, (_, i) => { const a = mix(-A0, A0, i / 14); return [Math.sin(a) * RV, VY + Math.cos(a) * RV - YE]; }), [HALF, 0]].reverse()); flat('glass', fan, [0, YE, z], [q, 0, 0], UP, ON({ vert: true }, S));
    if (q > 0) { for (const x of [-17.2, -12.9, -8.6, -4.3, 0, 4.3, 8.6, 12.9, 17.2]) bar(x, LAND + 1.0, x, YE, x === 0 ? 0.2 : 0.26); for (const y of [LAND + 4.6, LAND + 8.2]) bar(-HALF, y, HALF, y, 0.16); plane('glass', [-HALF, LAND + 1.2, z], [1, 0, 0], UP, 2 * HALF, YE - LAND - 1.2, ON({ vert: true }, S)); slab(-HALF, HALF, FL - 5, LAND + 1.2, ZN - 0.7, ZN + 0.5, ON({ skip: 'lru', k: 0.6 }, S)); painted('guilloche', [-HALF, LAND + 0.30, ZN + 0.52], [1, 0, 0], UP, 2 * HALF, 0.62, 0, ON({ nu: 6 }, S)); }
  }
}

// ---- the steps, the lions, the landing ----------------------------------------------------------------------------------------------
const SW = 12, NS = 8;
for (let i = 0; i < NS; i++) {
  const h = (LAND - FL) / NS, d = (STEP0 - STEP1) / NS, y = FL + i * h, z = STEP0 - i * d, S = { side: 'n' }, b = 0.07;
  plane('marble', [-SW, y, z], [1, 0, 0], UP, 2 * SW, h - b, ON(ON(MB, { k: 0.9, v0: i * 0.3 }), S)); plane('marble', [-SW, y + h - b, z], [1, 0, 0], [0, Math.SQRT1_2, -Math.SQRT1_2], 2 * SW, b * Math.SQRT2, ON(ON(MB, { vert: true, nu: 8 }), S)); plane('marble', [-SW, y + h, z - b], [1, 0, 0], [0, 0, -1], 2 * SW, d - b, ON(ON(MB, { k: 0.9, v0: i * 0.37 }), S));
  painted('gold', [-SW, y + h - 0.30, z + 0.012], [1, 0, 0], UP, 2 * SW, 0.10, 0, ON({ nu: 6 }, S));
}
laid(-SW, ZN, SW, STEP1, LAND, { k: 0.8, side: 'n' });
for (const q of [-1, 1]) {
  const S = { side: q > 0 ? 'ne' : 'nw' }, a = Math.min(q * SW, q * 14.4), b = Math.max(q * SW, q * 14.4), x = q * 13.2;
  slab(a, b, FL, -2.4, -21.6, -16.6, ON({ skip: 'u' }, S)); slab(a, b, FL, 2.9, STEP1 - 0.4, -21.6, ON({ skip: 'u' }, S)); slab(a, b, LAND - 0.2, LAND + 1.2, ZN, STEP1 - 0.4, ON({ skip: 'uf' }, S));
  for (const [y0, z0, z1] of [[-2.4, -21.6, -16.6], [2.9, STEP1 - 0.4, -21.6]]) sweep('art', rect(a, z0, b, z1).reverse(), true, pf(-0.10, y0 - 0.44).band('gold').l(0.02, y0 - 0.42).band('egg').c(0.18, y0 - 0.14, -0.2, 3).band('gold').l(0.24, y0 - 0.11).l(0.24, y0 + 0.02).l(-0.3, y0 + 0.02), FLOORP(0), ON({ vert: true, every: 2.4 }, S));
  use(at('bparts/c-lion.part'), xf(x, -2.38, -19.0, 0, 1.0), CAST(S));
}

// ---- the Winged Victory on the prow of her ship ----------------------------------------------------------------------------------------
{
  const S = { side: 'n' }, k = 0.90, X = 0, Z = -40.8, ry = 0.30, y0 = LAND + 0.95, deck = y0 + 4.35 * k; slab(-5.6, 5.6, LAND, LAND + 0.5, Z - 6, Z + 7.4, ON({ skip: 'u' }, S)); slab(-4.9, 4.9, LAND + 0.5, y0, Z - 5.3, Z + 6.7, ON({ skip: 'u' }, S));
  use(at('bparts/prow.part'), xf(X, deck, Z, ry, k), ON({ mats: { things: 'things' } }, S)); use(at('bparts/nike.part'), xf(X, deck, Z - 0.3, ry, k), ON({}, S));
  picture('label', [-1.9, LAND + 0.56, Z + 6.72], [1, 0, 0], UP, 3.8, 0.36, ON({}, S)); 
}

// ---- beds with palms, ferns and blue lilies ----------------------------------------------------------------------------------------------
const leaf = (name, a, b) => { const [x, y, w, h] = PLANTS[name]; return [(x + 3 + (w - 6) * a) / 1024, 1 - (y + 3 + (h - 6) * (1 - b)) / 1024]; };
function frond(m, a, lean, long, wide, droop, name, S, tint, n) {                // a leaf bent over its rib: out along `a`, first steeply up, then down
  const c = Math.cos(a), s = Math.sin(a), C = through([[0, 0, 0], [Math.cos(lean) * long * 0.32, Math.sin(lean) * long * 0.34, 0], [Math.cos(lean) * long * 0.68, Math.sin(lean) * long * 0.52 - droop * long * 0.10, 0], [Math.cos(lean) * long * 0.92 + droop * long * 0.06, Math.sin(lean) * long * 0.46 - droop * long * 0.42, 0]]);
  for (const q of [-1, 1]) sheet('plants', (u, t) => { const p = C.p(t), w = u * wide / 2, sag = u * wide * 0.16; return new V3(c * p[0] - s * q * w, p[1] - sag, s * p[0] + c * q * w).applyMatrix4(m).toArray(); }, 1, n || 6, 1, 1, ON({ vert: true, flip: q > 0, uv: (u, t) => leaf(name, 0.5 + q * u * 0.5, t), tint }, S));
}
const R = rng(1863);
function palm(x, y, z, h, long, n, S) {
  const b = [R() * 0.8 - 0.4, R() * 0.8 - 0.4], top = [b[0], h, b[1]]; pipe('bark', [[0, -0.2, 0], [b[0] * 0.3, h * 0.5, b[1] * 0.4], top], [0.34, 0.22], xf(x, y, z), ON({ segs: 7, radial: 7 }, S)); const m = xf(x + b[0], y + h - 0.1, z + b[1]);
  for (let i = 0; i < n; i++) { const k = i / n; frond(m, i * 2.399 + R() * 0.3, mix(1.25, 0.15, k), long * (0.85 + 0.3 * R()), long * 0.30, 0.35 + 0.75 * k, 'frond', S, [0.80 + 0.35 * R(), 0.95 + 0.25 * R(), 0.85]); }
}
const fern = (x, y, z, k, S) => { const m = xf(x, y, z, 0, k); for (let i = 0; i < 9; i++) frond(m, i * 2.399 + R(), mix(1.1, 0.35, i / 9), 2.6 * (0.8 + 0.4 * R()), 0.95, 0.7, 'fern', S, [0.9 + 0.4 * R(), 1.0 + 0.3 * R(), 0.8], 4); };
const lily = (x, y, z, k, S) => { for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI + R(), c = Math.cos(a) * k * 0.85, s = Math.sin(a) * k * 0.85; plane('plants', [x - c, y, z - s], [c / k / 0.85, 0, s / k / 0.85], UP, 1.7 * k, 2.55 * k, ON({ vert: true, uv: (u, t) => leaf('lily', u, t) }, S)); } };
const ivy = (x, y, z, w, h, nz, S) => plane('plants', [x - w / 2, y - h, z + 0.05 * nz], [1, 0, 0], UP, w, h, ON({ vert: true, uv: (u, t) => leaf('ivy', u, t), tint: [0.62, 0.66, 0.55] }, S));
for (const q of [-1, 1]) {
  const S = { side: q > 0 ? 'ne' : 'nw' }, x0 = Math.min(q * 14.4, q * (CX - 1.5)), x1 = Math.max(q * 14.4, q * (CX - 1.5)), g = of('soil', 0.4), beds = [[-2.7, -20.2, -29.5], [0.6, -29.5, ZN + 0.5]];
  for (const [y, z0, z1] of beds) {
    slab(x0, x1, FL, y, z0 - 0.7, z0, ON({ skip: 'ulr', k: 1.0 }, S)); painted('scroll', [x0, y - 1.32, z0 + 0.014], [1, 0, 0], UP, x1 - x0, 1.0, 0, ON({ nu: 4 }, S)); sweep('art', [[x1, z0], [x0, z0]], false, pf(0, y - 0.24).band('gold').l(0.10, y - 0.20).band('egg').c(0.24, y - 0.02, -0.2, 3).band('gold').l(0.28, y).l(0.28, y + 0.08).l(-0.70, y + 0.08), FLOORP(0), ON({ vert: true, every: 2 }, S));
    slab(q > 0 ? x1 - 0.5 : x0, q > 0 ? x1 : x0 + 0.5, FL, y, z1, z0 - 0.7, ON({ skip: 'ufb' }, S)); plane('things', [x0, y - 0.25, z0 - 0.7], [1, 0, 0], [0, 0, -1], x1 - x0, z0 - z1 - 0.7, ON({ vert: true, nu: 5, nv: 6, uv: (s, t) => g(s * 7, t * 12) }, S)); for (let i = 0; i < 2; i++) ivy(mix(x0, x1, 0.25 + 0.5 * i), y + 0.1, z0 + 0.12, 3.3, 2.3, 1, S);
  }
  palm(q * 18.2, -2.9, -23.0, 6.6, 6.2, 15, S); palm(q * 16.6, -2.9, -27.2, 9.2, 6.8, 15, S); palm(q * 19.2, 0.3, -33.4, 8.4, 6.8, 14, S); palm(q * 16.2, 0.3, -38.4, 11.0, 7.2, 14, S); palm(q * 19.0, 0.3, -45.0, 9.6, 7.0, 12, S);
  for (const [x, y, z, k] of [[15.4, -2.9, -21.7, 1.0], [20.2, -2.9, -21.9, 1.1], [17.9, -2.9, -25.2, 1.3], [20.1, -2.9, -27.4, 1.2], [15.3, 0.3, -31.0, 1.1], [19.9, 0.3, -31.0, 1.2], [17.5, 0.3, -36.0, 1.4], [15.2, 0.3, -42.4, 1.3], [19.8, 0.3, -40.6, 1.4], [16.6, 0.3, -46.8, 1.4]]) fern(q * x, y, z, k, S);
  for (const [x, y, z, k] of [[16.9, -2.95, -21.4, 0.85], [18.6, -2.95, -21.3, 0.95], [19.4, -2.95, -23.6, 0.95], [15.3, -2.95, -23.8, 0.9], [16.8, 0.3, -30.9, 1.0], [18.4, 0.3, -30.8, 0.9], [15.2, 0.3, -34.6, 1.1], [18.2, 0.3, -42.0, 1.1]]) lily(q * x, y, z, k, S);
}
{ const S = (q) => ({ side: q > 0 ? 'ne' : 'nw' }); for (const q of [-1, 1]) { const m = xf(q * 13.2, 2.92, -24.0); turn('marble', pf(0.62, 0).l(0.62, 0.16).c(0.22, 0.36, -0.3, 3).l(0.20, 0.62).c(0.90, 1.25, 0.25, 4).c(1.02, 2.10, 0.1, 3).l(1.24, 2.30).l(1.22, 2.42).l(0.9, 2.30), 20, m, ON({ uv: (t, w) => [t, w.d / 8] }, S(q))); made('gold', pf(1.03, 1.86).c(1.04, 2.02, 0.5, 2), 20, m, S(q)); for (let i = 0; i < 3; i++) lily(q * 13.2 + (i - 1) * 0.4, 5.1, -24.0 + (i % 2) * 0.3, 0.95, S(q)); fern(q * 13.2, 5.15, -24.0, 0.75, S(q)); } }

{
  const S = { side: 'ne' }, x = CX + 2.6, h = HC + 0.2, L0 = STEP0 - ZN, u = [0, 0, 1], o = [x, FL, ZN]; plane('wall', add3(o, UP, 2.4), u, UP, L0, h - 2.4, ON(ON(WALL, { k: 0.8 }), S)); plane('marble', add3(add3(o, UP, 0), [-1, 0, 0], 0.08), u, UP, L0, 2.4, ON(ON(MB, { k: 0.5 }), S)); painted('gold', add3(add3(o, UP, 9.2), [-1, 0, 0], 0.03), u, UP, L0, 0.14, 0, ON({ nu: 4 }, S)); painted('scroll', add3(add3(o, UP, h - 1.5), [-1, 0, 0], 0.03), u, UP, L0, 1.2, 0, ON({ nu: 4 }, S));
}

// ---- east: the gallery -------------------------------------------------------------------------------------------------------------------
const WY = 2.4, CEIL = YA + 0.7;                                                // over the floor: the marble foot of its wall; its ceiling
function carving(W, a, w, h, y, S) { run('art', W, oblong(a - w / 2, y, a + w / 2, y + h), true, pf(0.22, 0).band('gold').l(0.22, 0.10).band('rope').c(0.02, 0.18, 0.4, 3).band('gold').l(0, 0.06), S); }
const plinth = (x, z, w, h, S, o) => { slab(x - w / 2, x + w / 2, FL, FL + h, z - w / 2, z + w / 2, ON({ skip: 'u' }, ON(S, o))); for (const [y, e, t] of [[0.18, 0.18, 0.36], [h - 0.12, 0.16, 0.24]]) cbox('marble', w + 2 * e, t, w + 2 * e, [x, FL + y, z], ON(ON(MB, { skip: 'u' }), S)); stick('gold', w + 0.08, 0.07, w + 0.08, xf(x, FL + h - 0.36, z), S); };
{
  const W = EAST, S = { side: 'e' }, A = STEP0, B = ZS, nr = 3.0, ny = 8.6, top = CEIL - FL;
  // the wall, with one niche for the goddess
  flat('wall', outline([[A, WY], [-nr, WY], [-nr, ny], ...over(0, nr, ny, 20).slice(1, -1), [nr, ny], [nr, WY], [B, WY], [B, top], [A, top]]), W.O(0, 0), W.u, UP, ON(ON({ k: 1.0 }, WALL), S)); for (const [a0, a1] of [[A, -nr], [nr, B]]) { plane('marble', W.O(a0, 0, 0.10), W.u, UP, a1 - a0, WY, ON(ON(MB, { k: 0.8 }), S)); run('art', W, [[a0, 0], [a1, 0]], false, pf(WY + 0.02, 0).band('gold').l(WY + 0.02, 0.24).c(WY - 0.12, 0.28, 0.3, 2).band('bead').c(WY - 0.32, 0.16, 0.3, 2).band('gold').l(WY - 0.36, 0.10), S); run('marble', W, [[a0, 0], [a1, 0]], false, pf(0.62, 0.10).l(0.52, 0.22).l(0.0, 0.24), ON(MB, S)); }
  const D = 2.6, n = 16; sheet('marble', (s, t) => { const a = mix(0, Math.PI, s); return W.O(-Math.cos(a) * nr, mix(0, ny, t), -Math.sin(a) * D); }, n, 5, 9.4, ny, ON(ON(MB, { k: 0.8 }), S));
  sheet('marble', (s, t) => { const a = mix(0, Math.PI, s), e = t * Math.PI / 2, fl = 1 + 0.045 * Math.cos(s * TAU * 11) * Math.sin(Math.min(1, (1 - t) * 1.4) * Math.PI / 2); return W.O(-Math.cos(a) * Math.cos(e) * nr * fl, ny + Math.sin(e) * nr, -Math.sin(a) * Math.cos(e) * D * fl); }, 44, 8, 9, 4, ON(ON(MB, { vert: true }), S));
  plane('marble', W.O(-nr, 0.02, 0), W.u, [1, 0, 0], 2 * nr, D, ON(ON(MB, { flip: true }), S)); sweep('art', over(0, nr * 0.985, ny, 20).map(([a, y]) => W.O(a, y, 0)).map((p) => [p[2], p[1]]).reverse(), false, pf(0.55, 0).band('gold').l(0.55, 0.16).band('laurel').c(0.16, 0.30, 0.2, 3).band('gold').l(0.08, 0.22).l(0, -0.2), { O: [EX, 0, 0], U: [0, 0, 1], V: UP, N: [-1, 0, 0] }, ON({ vert: true, smooth: true, flip: false }, S));
  for (const q of [-1, 1]) for (const e of [0]) run('art', W, q < 0 ? [[-nr, 0.6], [-nr, ny]] : [[nr, ny], [nr, 0.6]], false, pf(0.55, 0).band('gold').l(0.55, 0.16).band('laurel').c(0.16, 0.30, 0.2, 3).band('gold').l(0.08, 0.22).l(0, -0.2), S);
  // pilasters opposite the columns, a run of riders over the panels, coffers with gilt roses
  for (const z of [-12, -4, 4, 12, 20]) { cbox('marble', 0.7, top - 1.9, 1.5, [EX - 0.30, FL + (top - 1.9) / 2, z], ON(ON(MB, { skip: 'rtu', k: 0.9 }), S)); sweep('art', [[EX, z - 0.80], [EX - 0.68, z - 0.80], [EX - 0.68, z + 0.80], [EX, z + 0.80]], false, pf(0, FL + top - 1.95).band('bead').c(0.02, FL + top - 1.72, 0.4, 2).band('acanthus').thru([[0.05, FL + top - 1.1], [0.36, FL + top - 0.30]], 3).band('gold').l(0.40, FL + top - 0.24).l(0.40, FL + top), FLOORP(0), ON({ vert: true, every: 2 }, S)); }
  const run2 = (band, ring, T) => sweep('art', ring, true, pf(-0.10, CEIL - 0.03).band('gold').l(0.0, CEIL - 0.03).l(0.0, CEIL + 0.10).band('bead').l(0.0, CEIL + 0.34).band('cream').l(0.0, CEIL + 0.62), FLOORP(0), ON({ vert: true, every: 4 }, T));
  const frieze = [-16, -8, 8, 16, 24.6]; for (const a of [-8, 8, 16, 24.6]) { const w = a > 20 ? 7.2 : 6.0; relief(W.O(a - w / 2, 10.6, 0.05), W.u, w, 1.95, S); carving(W, a, w + 0.1, 2.05, 10.55, S); carving(W, a, w + 0.1, 6.6, 3.2, S); }
  carving(W, -15.2, 4.4, 6.6, 3.2, S); void frieze;
  const c = 4.05, x0 = CX + 1.15, nz = Math.floor((B - A) / c), cz = (B - A) / nz, cw = (EX - x0) / 2; for (let i = 0; i < nz; i++) {
    const z = A + i * cz, x1 = x0 + cw; picture('coffer', [x0, CEIL, z], [1, 0, 0], [0, 0, 1], cw, cz, ON({ k: 0.7 }, S));
    for (const [o, u, v, w, h] of [[[x1, CEIL, z], [1, 0, 0], [0, 0, 1], cw, 0.42], [[x1, CEIL, z + cz - 0.42], [1, 0, 0], [0, 0, 1], cw, 0.42], [[x1, CEIL, z + 0.42], [1, 0, 0], [0, 0, 1], 0.42, cz - 0.84], [[EX - 0.42, CEIL, z + 0.42], [1, 0, 0], [0, 0, 1], 0.42, cz - 0.84]]) painted('cream', o, u, v, w, h, 0, ON({ vert: true }, S));
    run2('gold', [[x1 + 0.42, z + 0.42], [EX - 0.42, z + 0.42], [EX - 0.42, z + cz - 0.42], [x1 + 0.42, z + cz - 0.42]], S);
    plane('glass', [x1 + 0.42, CEIL + 0.6, z + 0.42], [1, 0, 0], [0, 0, 1], cw - 0.84, cz - 0.84, ON({ vert: true }, S)); lit(x1 + 0.42, CEIL + 0.55, z + 0.42, [5.2, 5.3, 5.2], [cw - 0.84, 0, 0], [0, 0, cz - 0.84]);
  }
  sweep('art', [[EX, A], [EX, B]], false, pf(0, CEIL - 0.46).band('gold').l(0.08, CEIL - 0.44).band('egg').c(0.40, CEIL - 0.10, -0.2, 3).band('gold').l(0.46, CEIL - 0.08).l(0.46, CEIL), FLOORP(0), ON({ vert: true, every: 4 }, S));
  // both ends of the gallery
  for (const [z, q] of [[A, 1], [B, -1]]) { const o = q > 0 ? [CX + 1.1, FL, z] : [EX, FL, z], u = [q, 0, 0], w = EX - CX - 1.1, T = { side: q > 0 ? 'ne' : 'se' }; plane('wall', add3(o, UP, WY), u, UP, w, top - WY, ON(ON(WALL, { k: 0.8 }), T)); plane('marble', add3(o, [0, 0, q], 0.08), u, UP, w, WY, ON(ON(MB, { k: 0.8 }), T)); painted('gold', add3(add3(o, UP, WY - 0.05), [0, 0, q], 0.10), u, UP, w, 0.20, 0, T); round('cameo', 1.7, new THREE.Matrix4().makeBasis(new V3(...u), new V3(0, 1, 0), new V3(0, 0, q)).setPosition((CX + 1.1 + EX) / 2, FL + 7.6, z + q * 0.10), T); geo('art', new THREE.TorusGeometry(1.78, 0.14, 6, 32), xf((CX + 1.1 + EX) / 2, FL + 7.6, z + q * 0.10), ON({ uv: [0, V(BANDS.gold[0] + 40)], uvk: 0.0001 }, T)); }

  // the goddess in her niche
  plinth(EX + 0.7, 0, 3.0, 2.3, S); use(at('bparts/c-athena.part'), xf(EX + 0.7, FL + 2.3, 0, -Math.PI / 2, 0.74), CAST(S));
  // a block of marble that is becoming a horse: the head is out, the rest still rough; a scaffold with the sculptor's tools
  { const x = 27.6, z = -8, m = xf(x, FL, z, -Math.PI / 2 + 0.35), { M } = local(m); for (const a of [-1.5, 1.5]) stick('walnut', 0.5, 0.5, 4.4, M(a, 0.25, 0), S); stick('walnut', 4.2, 0.24, 4.2, M(0, 0.62, 0), S);
    use(at('bparts/block.part'), M(0, 0.74, 0), S);
    const post = (a, b, h) => pipe('walnut', [[a, 0, b], [a, h, b]], 0.11, m, ON({ segs: 1, radial: 6 }, S)); for (const b of [-2.4, 1.0]) { post(2.7, b, 7.4); post(4.3, b, 7.4); } stick('walnut', 2.2, 0.14, 4.0, M(3.5, 4.2, -0.7), S); for (const h of [1.2, 2.2, 3.2]) stick('walnut', 0.10, 0.10, 3.4, M(4.3, h, -0.7), S); for (const b of [-2.4, 1.0]) stick('walnut', 1.7, 0.12, 0.12, M(3.5, 6.4, b), S);
    pipe('steel', [[3.2, 4.32, -1.6], [3.3, 4.34, -0.6]], 0.06, m, ON({ segs: 1, radial: 5 }, S)); geo('things', new THREE.CylinderGeometry(0.20, 0.17, 0.5, 9), M(3.7, 4.55, 0.2), ON(lump('walnut'), S)); for (let i = 0; i < 26; i++) { const a = R() * TAU, r = 2.3 + 1.9 * R(); geo('things', new THREE.TetrahedronGeometry(0.10 + 0.17 * R(), 0), M(Math.cos(a) * r, 0.08, Math.sin(a) * r, a * 3, 1, a), ON(lump('marble'), S)); } }
  // a horse's head on a tall plinth
  plinth(28.3, 8, 2.5, 3.6, S); use(at('bparts/horse.part'), xf(28.3, FL + 3.6, 8, -Math.PI / 2 - 0.55, 1.0), S);
  // shelves of plaster casts
  { const z = 16, w = 5.6, x = EX - 0.9; for (const y of [3.4, 5.7, 8.0]) { stick('walnut', 1.6, 0.16, w, xf(x, FL + y, z), S); for (const b of [-2.3, 2.3]) lath('gold', [[EX - 0.05, FL + y - 0.9, z + b], [x + 0.2, FL + y - 0.55, z + b], [x - 0.6, FL + y - 0.10, z + b]], 0.14, 0.12, null, ON({ across: [0, 0, 1], segs: 4 }, S)); }
    const cast = (file, y, b, k, turn) => use(at('bparts/c-' + file + '.part'), xf(x, FL + y + 0.08, z + b, -Math.PI / 2 + (turn || 0), k), S); cast('owl', 3.4, -1.9, 0.62, 0.3); cast('cat', 3.4, 0.0, 0.50, 0.5); cast('helmet', 3.4, 1.9, 0.62, -0.5); cast('mask', 5.7, -1.8, 0.62, 0.2); cast('eagle', 5.7, 0.2, 0.42, 0.0); cast('face', 5.7, 2.0, 0.60, -0.2); cast('victory', 8.0, -1.7, 0.36, 0.3); cast('cockle', 8.7, 0.3, 0.62, 0); cast('wolf', 8.0, 2.0, 0.34, -0.3); }
  // a great vase of bronze
  { const x = 27.9, z = 24.4, m = xf(x, FL + 2.2, z); plinth(x, z, 2.7, 2.2, S); made('bronze', pf(0.72, 0).l(0.72, 0.16).c(0.26, 0.42, -0.3, 3).l(0.24, 0.70).c(0.95, 1.55, 0.22, 5).c(1.16, 2.9, 0.12, 4).c(0.60, 4.0, 0.12, 4).c(0.52, 4.7, -0.15, 3).l(0.92, 5.05).l(0.90, 5.16).l(0.5, 5.0), 26, m, S); for (const y of [0.74, 2.95, 3.98]) made('gold', pf([0.28, 1.18, 0.64][[0.74, 2.95, 3.98].indexOf(y)], y - 0.08).c([0.30, 1.18, 0.60][[0.74, 2.95, 3.98].indexOf(y)], y + 0.10, 0.5, 2), 24, m, S); for (const e of [0, Math.PI]) lath('gold', [[1.05, 2.8, 0], [1.62, 3.5, 0], [1.50, 4.6, 0], [0.86, 4.86, 0]], [0.26, 0.18], 0.14, m.clone().multiply(xf(0, 0, 0, e + 0.6)), ON({ across: [0, 0, 1], segs: 9 }, S)); }
  { const x = 27.4, z = -14.8; plinth(x, z, 2.4, 3.2, S); use(at('bparts/c-lion-w.part'), xf(x, FL + 3.2, z, -Math.PI / 2 + 0.6, 0.62), CAST(S)); }
  // lamps of gilt bronze hang in its bays, a glow behind their glass
  for (const z of [-8, 0, 8, 16, 24]) { const m = xf(26.6, CEIL - 4.4, z); pipe('gold', [[0, 1.5, 0], [0, 4.4, 0]], 0.045, m, ON({ segs: 1, radial: 5 }, S)); made('gold', pf(0.05, 1.5).c(0.46, 0.95, -0.2, 3).l(0.50, 0.86).l(0.40, 0.84), 12, m, S); made('gold', pf(0.40, -0.52).l(0.50, -0.50).l(0.46, -0.62).c(0.05, -1.05, 0.25, 3), 12, m, S); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; stick('gold', 0.05, 1.36, 0.05, m.clone().multiply(xf(Math.cos(a) * 0.45, 0.17, Math.sin(a) * 0.45)), S); } turn('crystal', pf(0.42, -0.50).l(0.42, 0.85), 12, m, ON({ tint: [1.1, 1.05, 0.95], uv: () => [0, 0] }, S)); fires.push({ at: [26.6, CEIL - 4.75, z], w: 0.34, h: 0.75, n: 2, round: 1 }); lights.push([0, 26.6, CEIL - 4.35, z, 0.28, 120, 78, 40, 0, 0, 0, 0, 0, 0, 1]); }
}

// ---- west: the terrace, its balustrade, orange trees in white tubs -----------------------------------------------------------------------------
{
  const rail = FL + 4.6, bal = (P0, u, n0, len, S) => {                          // along u from P0: a kerb, turned balusters, a rail, piers with balls and vases
    const n = [u[2], 0, -u[0]], box = (a0, a1, y0, y1, d, o) => { const c = add3(P0, u, (a0 + a1) / 2), L0 = a1 - a0; cbox('marble', Math.abs(u[0]) * L0 + Math.abs(n[0]) * d, y1 - y0, Math.abs(u[2]) * L0 + Math.abs(n[2]) * d, [c[0], (y0 + y1) / 2, c[2]], ON(ON(MB, { k: 0.6 }), ON(S, o))); };
    box(0, len, LAWN, FL + 0.55, 1.5, { skip: 'u' }); box(0, len, rail - 0.55, rail, 1.3, {}); const k = Math.round(len / 10.4), one = len / k; for (let i = 0; i <= k; i++) box(Math.max(0, i * one - 0.85), Math.min(len, i * one + 0.85), FL + 0.5, rail + 0.35, 1.7, { skip: 'u' });
    const Q = pf(0.30, 0).l(0.18, 0.30).l(0.40, 1.05).l(0.30, 1.60).l(0.17, 2.40).l(0.30, 2.95), m = Math.round((one - 1.9) / 1.45); for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) { const p = add3(P0, u, i * one + 0.95 + (j + 0.5) * (one - 1.9) / m); turn('marble', Q, 6, xf(p[0], FL + 0.55, p[2]), ON({ uv: (t, w) => [t * 0.3 + j * 0.17, w.d / 8] }, S)); }
    return (i) => add3(P0, u, i * one);
  };
  const a = bal([WX, 0, ZN], [0, 0, 1], 0, 42 - ZN, { side: 'w' }), S = { side: 'w' }; bal([WX, 0, 42], [1, 0, 0], 0, 34 - WX, { side: 'sw' }); bal([-CX - 1.4, 0, ZN], [-1, 0, 0], 0, -CX - 1.4 - WX, { side: 'nw' });
  const vase = (p, y, k, T) => { const m = xf(p[0], y, p[2], 0, k); turn('marble', pf(0.52, 0).l(0.52, 0.14).c(0.18, 0.32, -0.3, 2).l(0.17, 0.50).c(0.78, 1.10, 0.25, 3).c(0.84, 1.70, 0.1, 2).l(1.04, 1.86).l(1.00, 1.96).l(0.7, 1.86), 16, m, ON({ uv: (t, w) => [t, w.d / 8] }, T)); for (let i = 0; i < 3; i++) lily(p[0] + (i - 1) * 0.3 * k, y + 1.7 * k, p[2], 0.62 * k, T); };
  for (let i = 1; i < 9; i++) vase(a(i), rail + 0.35, 1.05, S);
  // the terrace goes on round the south
  laid(-CX - 1.4, ZS, 34, 42, FL, { k: 0.5, side: 'ground' });
  const tree = (x, z, k, T) => {
    const w = 2.9 * k, h = 2.7 * k, y = FL + 0.35, m = xf(x, y, z); for (const [a1, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { stick('white', 0.34, h + 0.35, 0.34, m.clone().multiply(xf(a1 * w / 2, h / 2, b * w / 2)), T); geo('things', new THREE.SphereGeometry(0.27, 6, 4), m.clone().multiply(xf(a1 * w / 2, h + 0.42, b * w / 2)), ON(lump('gold'), T)); }
    for (let i = 0; i < 4; i++) { const c = m.clone().multiply(xf(0, 0, 0, i * Math.PI / 2)); { const o = new V3(-w / 2 + 0.1, 0.1, w / 2 - 0.02).applyMatrix4(c).toArray(), g2 = of('white', 0.3); plane('things', o, new V3(1, 0, 0).transformDirection(c).toArray(), UP, w - 0.2, h - 0.2, ON({ vert: true, uv: (s, t) => g2(s * 3, t * 3) }, T)); } for (const e of [0.18, h - 0.12]) stick('white', w, 0.26, 0.20, c.clone().multiply(xf(0, e, w / 2)), T); stick('gold', w - 0.9, 0.06, 0.05, c.clone().multiply(xf(0, h * 0.78, w / 2 + 0.02)), T); stick('gold', w - 0.9, 0.06, 0.05, c.clone().multiply(xf(0, h * 0.26, w / 2 + 0.02)), T); }
    const g = of('soil', 0.5); plane('things', [x - w / 2, y + h - 0.25, z + w / 2], [1, 0, 0], [0, 0, -1], w, w, ON({ vert: true, uv: (s, t) => g(s * 2, t * 2) }, T)); pipe('bark', [[0, h - 0.3, 0], [0.06, h + 1.6 * k, 0.05], [0, h + 3.4 * k, 0]], [0.20 * k, 0.13 * k], m, ON({ segs: 4, radial: 7 }, T));
    const c = [x, y + h + 4.6 * k, z], r = 2.25 * k, N = 74; for (let i = 0; i < N; i++) { const v = 1 - 2 * (i + 0.5) / N, a2 = i * 2.39996, q = Math.sqrt(1 - v * v), d = [Math.cos(a2) * q, v, Math.sin(a2) * q], u = nrmz(L.cross(Math.abs(d[1]) > 0.9 ? [1, 0, 0] : UP, d)), e = L.cross(d, u), t = R() * TAU, U = [0, 1, 2].map((j) => u[j] * Math.cos(t) + e[j] * Math.sin(t)), W2 = [0, 1, 2].map((j) => -u[j] * Math.sin(t) + e[j] * Math.cos(t)), s = 1.75 * k, o = [0, 1, 2].map((j) => c[j] + d[j] * r * (0.80 + 0.26 * R()) - (U[j] + W2[j]) * s / 2), k2 = 0.72 + 0.34 * (v * 0.5 + 0.5) + 0.16 * R(); const bend = 0.22 * s; sheet('plants', (p, q2) => [0, 1, 2].map((j) => o[j] + U[j] * s * p + W2[j] * s * q2 + d[j] * bend * (1 - 4 * (p - 0.5) ** 2) * (1 - 4 * (q2 - 0.5) ** 2)), 2, 2, 1, 1, ON({ vert: true, uv: (p, q2) => leaf('orange', p, q2), tint: [k2, k2, k2] }, T)); }
  };
  const nrmz = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  for (const z of [-24, -8, 8, 24]) tree(-37.4, z, 1.06, S); for (const x of [-19, -9.5, 9.5, 19]) tree(x, 37.0, 1.0, { side: x < 0 ? 'sw' : 'se' });
  for (const z of [-16, 0, 16]) { const T = { side: 'w' }; slab(-39.4, -36.8, FL + 1.75, FL + 2.15, z - 2.9, z + 2.9, T); for (const e of [-2.0, 2.0]) slab(-39.0, -37.2, FL, FL + 1.75, z + e - 0.35, z + e + 0.35, ON({ skip: 'ut' }, T)); }
}

// ---- south: water falls from shell to shell ------------------------------------------------------------------------------------------------------
{
  const W = SOUTH, S = { side: 's' }, hw = 6.6, r = 3.4, ys = 8.0, D = 2.4, THICK = 2.8; flat('marble', outline([[-hw, 0], [-r, 0], [-r, ys], ...over(0, r, ys, 20).slice(1, -1), [r, ys], [r, 0], [hw, 0], [hw, HC + 0.1], [-hw, HC + 0.1]]), W.O(0, 0), W.u, UP, ON(ON({ k: 1.1 }, MB), S)); for (const q of [-1, 1]) plane('marble', W.O(q * hw, 0, q > 0 ? 0 : -THICK), [0, 0, q > 0 ? 1 : -1], UP, THICK, HC, ON(ON({ k: 0.6 }, MB), S)); plane('marble', W.O(hw, 0, -THICK), W.u.map((v) => -v), UP, 2 * hw, HC, ON(ON({ k: 0.4 }, MB), S));
  const n = 18, SEA = [0.22, 0.45, 0.50]; sheet('marble', (s, t) => { const a = mix(0, Math.PI, s); return W.O(-Math.cos(a) * r, mix(0, ys, t), -Math.sin(a) * D); }, n, 5, 9.4, ys, ON(ON({ k: 0.9, tint: SEA }, MB), S)); { const way = Array.from({ length: 19 }, (_, i) => { const a = Math.PI * i / 18; return [Math.cos(a) * r, ZS + Math.sin(a) * D]; }); for (const [y, band, h] of [[6.9, 'guilloche', 0.62], [2.0, 'guilloche', 0.62]]) sweep('art', way, false, pf(0.02, FL + y - 0.10).band('gold').l(0.05, FL + y).band(band).l(0.05, FL + y + h).band('gold').l(0.02, FL + y + h + 0.10), FLOORP(0), ON({ vert: true, smooth: true }, S)); }
  sheet('marble', (s, t) => { const a = mix(0, Math.PI, s), e = t * Math.PI / 2, fl = 1 + 0.05 * Math.cos(s * TAU * 11) * Math.sin(Math.min(1, (1 - t) * 1.4) * Math.PI / 2); return W.O(-Math.cos(a) * Math.cos(e) * r * fl, ys + Math.sin(e) * r, -Math.sin(a) * Math.cos(e) * D * fl); }, 44, 8, 9, 4, ON(ON({ vert: true }, MB), S));
  run('art', W, hole(0, r, ys, 24), false, pf(0.72, 0).band('gold').l(0.72, 0.18).band('laurel').c(0.26, 0.36, 0.2, 3).band('gold').l(0.16, 0.26).band('bead').c(0.02, 0.18, 0.4, 2).band('gold').l(0, -0.2), ON({ smooth: true }, S)); use(at('vparts/shell.part'), basis(W, 0, ys + r + 0.85, 0.30), S);
  for (const q of [-1, 1]) { picture('swag', W.O(q * 5.15 - 1.05, 10.2, 0.04), W.u, UP, 2.1, 1.5, S); picture('cameo', W.O(q * 5.15 - 0.95, 6.6, 0.04), W.u, UP, 1.9, 1.9, S); run('art', W, circle(1.0, 28).map(([x, y]) => [q * 5.15 + x, 7.55 + y]).reverse(), true, pf(0.20, 0).band('gold').l(0.20, 0.12).band('rope').c(0, 0.16, 0.4, 2).band('gold').l(-0.04, 0.02), ON({ smooth: true }, S)); }
  // the shells, the water between them, the basin
  const shells = [[0, 8.2, 0.2, 0.62, 1.4], [0, 5.9, 0.5, 0.95, 2.1], [0, 3.6, 0.9, 1.30, 2.9]], dish = (y, d, rx) => { const m = basis(W, 0, y, d); sheet('marble', (s, t) => { const a = mix(0, Math.PI, s), q = Math.pow(t, 0.8), rr = rx * q * (1 + 0.035 * Math.cos(s * TAU * 9.5) * t), y1 = -0.62 * rx * 0.42 * (1 - t * t) + 0.05 * Math.cos(s * TAU * 9.5) * t; return new V3(-Math.cos(a) * rr, y1, Math.sin(a) * rr * 0.86).applyMatrix4(m).toArray(); }, 38, 6, 3, 2, ON(ON({ vert: true }, MB), S)); sheet('marble', (s, t) => { const a = mix(Math.PI, 0, s), q = Math.pow(t, 0.8), rr = rx * q * (1.02 + 0.035 * Math.cos(s * TAU * 9.5) * t), y1 = -0.62 * rx * 0.46 * (1 - t * t) - 0.10 + 0.05 * Math.cos(s * TAU * 9.5) * t; return new V3(-Math.cos(a) * rr, y1, Math.sin(a) * rr * 0.86).applyMatrix4(m).toArray(); }, 30, 6, 3, 2, ON(ON({ vert: true }, MB), S)); sheet('water', (s, t) => { const a = mix(0, Math.PI, s); return new V3(-Math.cos(a) * rx * 0.90 * t, -0.03, Math.sin(a) * rx * 0.77 * t).applyMatrix4(m).toArray(); }, 16, 2, 2, 1, ON({ vert: true, uv: (s, t) => [t * 0.5, s * 0.5] }, S)); };
  for (const [, y, d, , rx] of shells) dish(y, d, rx);
  const strands = (y0, y1, d, rx, k, n2) => { for (let i = 0; i < n2; i++) { const am = mix(0.13, 0.87, n2 > 1 ? i / (n2 - 1) : 0.5) * Math.PI, half = 0.115 / rx * 2.1, B = basis(W, 0, 0, d); sheet('fall', (s, t) => { const a = am + (t - 0.5) * 2 * half * (0.8 + 0.7 * s), out = 1.0 + 0.13 * Math.sqrt(s); return new V3(-Math.cos(a) * rx * out, mix(y0, y1, s * s * 0.6 + s * 0.4) + 0.05, Math.sin(a) * rx * 0.86 * out).applyMatrix4(B).toArray(); }, 4, 1, 1, 1, ON({ vert: true, shade: [1, 0.92, 0.80, 0.68, 0.55, 1, 0.92, 0.80, 0.68, 0.55].map((v) => v * k), tint: [0.92, 0.97, 1.0], uv: (s, t) => [s * 0.42 + i * 0.37, i % 3 === 1 ? STRAND(t) : JET(0.12 + 0.76 * t)] }, S)); splash((a, b) => new V3(-Math.cos(am) * rx * 1.13 + a, y1 + 0.02, Math.sin(am) * rx * 0.86 * 1.13 + b).applyMatrix4(B).toArray(), 0.10, 0.32, 0.30, 6, 0.8, ON({ uv: (s, t) => [s * 0.1 + i * 0.3, STRAND(0.2 + 0.6 * t)] }, S)); } };
  strands(8.2, 5.9, 0.2, 1.40, 1.0, 5); strands(5.9, 3.6, 0.5, 2.1, 1.0, 7); strands(3.6, 1.35, 0.9, 2.9, 1.0, 9);
  use(at('bparts/c-face.part'), basis(W, 0, 9.55, -D + 0.5).multiply(xf(0, 0, 0, 0, 0.95)), CAST(S)); veil('fall', (s, t) => W.O((t - 0.5) * mix(0.9, 1.5, s), mix(9.3, 8.2, s), -D + 1.05 + 1.0 * Math.sqrt(s) * 0.9), 4, 1, 1, ON({ tint: [0.92, 0.97, 1], uv: (s, t) => [s * 0.3, JET(t)] }, S));
  const rim = Array.from({ length: 25 }, (_, i) => { const a = Math.PI * i / 24; return [Math.cos(a) * 5.2, ZS - Math.sin(a) * 4.4]; }), M2 = ON(MB, S); sweep('marble', rim, false, pf(0.10, FL).l(0.10, FL + 0.30).c(-0.02, FL + 0.44, -0.3, 2).l(-0.06, FL + 0.95).c(0.10, FL + 1.12, -0.2, 2).c(0.02, FL + 1.44, 0.5, 4).l(-0.40, FL + 1.44).l(-0.46, FL + 0.4), FLOORP(0), ON({ vert: true, smooth: true }, M2)); sweep('art', rim, false, pf(-0.03, FL + 0.50).band('scroll').l(-0.05, FL + 0.92), FLOORP(0), ON({ vert: true, smooth: true }, S));
  flat('water', outline([...rim.map(([x, z]) => [x * 0.94, -(ZS - (ZS - z) * 0.93)]), [-r, -(ZS + D)], [r, -(ZS + D)]].reverse()), [0, FL + 1.18, 0], [1, 0, 0], [0, 0, -1], ON({ vert: true, uv: (x, y) => [x * 0.22, y * 0.22] }, S));
  for (const q of [-1, 1]) { fern(q * 6.0, FL + 0.1, ZS - 1.0, 1.25, S); fern(q * 6.9, FL + 0.1, ZS - 2.2, 1.0, S); }
  // beds of green outside, seen past the columns
}

// ---- shafts of sun in the dust of the air -----------------------------------------------------------------------------------------------------------
for (const [x, z, w, k] of [[14, 6, 3.6, 0.9], [9, -14, 4.2, 0.8], [17, -26, 4.6, 0.9], [4, 14, 3.2, 0.7], [19, 18, 3.4, 0.7]]) {      // each where the light comes in, up at the glass
  const y = VY + Math.sqrt(Math.max(1, (RV - 1.4) ** 2 - x * x)), len = (y - FL) / SUN[1] * 0.96, d = SUN.map((v) => -v), across = L.nrm(L.cross(d, UP)); for (const turnBy of [0, 1.05, 2.1]) { const c = Math.cos(turnBy), s = Math.sin(turnBy), up = L.cross(across, d), a = [0, 1, 2].map((j) => across[j] * c + up[j] * s); sheet('shaft', (u, t) => [0, 1, 2].map((j) => [x, y, z][j] + d[j] * len * u + a[j] * (t - 0.5) * w * (1 + 0.25 * u)), 2, 1, 1, 1, { vert: true, side: 'shafts', tint: [0.115 * k, 0.10 * k, 0.075 * k], uv: (u, t) => [u, t] }); }
}

// ---- the table: black marble, eight sides, a garland of flowers in coloured stones --------------------------------------------------------------------
const corners = (r) => { const k = r * Math.tan(Math.PI / 8); return [[k, r], [r, k], [r, -k], [k, -r], [-k, -r], [-r, -k], [-r, k], [-k, r]]; };
{
  const { reach, side } = TABLE, k = side * Math.tan(Math.PI / 8), face = outline([[0, 0], [side, 0], [side, k], [k, side], [0, side]]), top = corners(side); for (const sx of [1, -1]) for (const sz of [1, -1]) { const e = sx * sz > 0; flat('table', face, [0, TOP, 0], e ? [0, 0, sz] : [sx, 0, 0], e ? [sx, 0, 0] : [0, 0, sz], { k: 1.0, uv: (x, y) => [(e ? y : x) / reach, 1 - (e ? x : y) / reach] }); }
  sweep('art', top, true, pf(-0.30, TOP - 0.66).band('gold').l(0.0, TOP - 0.62).band('egg').c(0.22, TOP - 0.24, 0.25, 3).band('gold').l(0.26, TOP - 0.19).band('rope').c(0.10, TOP + 0.02, 0.35, 3).band('gold').l(-0.02, TOP), FLOORP(0), { vert: true, every: 2 }); part('under');
  const under = corners(side - 0.55); sweep('art', under, true, pf(-1.6, TOP - 1.74).band('cream').l(-0.05, TOP - 1.74).band('gold').l(0.0, TOP - 1.70).band('scroll').l(0.0, TOP - 0.72).band('gold').l(0.06, TOP - 0.62), FLOORP(0), { vert: true, every: 2 }); for (let i = 0; i < 8; i++) { const m = xf(Math.sin(i / 8 * TAU) * (side - 0.52), TOP - 1.22, Math.cos(i / 8 * TAU) * (side - 0.52), i / 8 * TAU); round('rose', 0.58, m, {}); geo('things', new THREE.TorusGeometry(0.60, 0.07, 5, 20), m, lump('gold')); }
  const base = corners(8.2); sweep('marble', base, true, pf(0.16, FL).l(0.16, FL + 0.34).c(0.0, FL + 0.50, -0.3, 2).l(-0.04, FL + 0.62).c(-0.24, FL + 0.78, 0.4, 3).l(-0.5, FL + 0.78), FLOORP(0), ON({ vert: true, every: 2 }, MB)); flat('marble', outline(base.map(([x, z]) => [x, -z]).reverse()), [0, FL + 0.77, 0], [1, 0, 0], [0, 0, -1], ON({ k: 0.6 }, MB)); sweep('art', corners(7.5), true, pf(0.12, FL + 0.785).band('gold').l(0, FL + 0.785), FLOORP(0), { vert: true, every: 4 });
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; use(at('wparts/griffin.part'), xf(Math.sin(a) * 6.9, FL + 0.78, Math.cos(a) * 6.9, a, 0.575), { mats: { things: 'marble' } }); cbox('marble', 1.7, 0.18, 1.7, [Math.sin(a) * 6.9, TOP - 1.80, Math.cos(a) * 6.9], ON(MB, { vert: true })); }
  const m = xf(0, FL + 0.78, 0); turn('marble', pf(2.4, 0).l(2.4, 0.16).c(1.5, 0.42, -0.25, 3).c(1.9, 1.15, 0.2, 4).c(1.0, 1.75, 0.15, 3).l(1.5, 2.1), 22, m, { uv: (t, q) => [t * 1.4, q.d / 8] }); made('gold', pf(1.50, 0.34).c(1.50, 0.52, 0.5, 2), 22, m); part(''); cbox('ghost', 10.7, 0.44, 10.7, [0, TOP + 0.22, 0], { skip: 'b' });
}

// ---- what stands on it ----------------------------------------------------------------------------------------------------------------------------------
part('ontable');
{                                                                               // far left: a dish of alabaster with grapes, figs and peaches
  const x = -8.15, z = -4.85, m = xf(x, TOP, z, 0.3), { M } = local(m); turn('marble', pf(0.72, 0).l(0.72, 0.09).c(0.26, 0.26, -0.3, 3).l(0.20, 0.46).c(0.52, 0.66, -0.2, 3).c(1.52, 1.00, -0.08, 4).l(1.60, 1.08).l(1.50, 1.10).c(0.4, 0.80, 0.08, 3).l(0, 0.78), 34, m, { uv: (t, q) => [t, q.d / 8], tint: [1.0, 0.93, 0.80] }); made('gold', pf(1.58, 1.04).c(1.60, 1.12, 0.5, 2), 34, m); made('gold', pf(0.23, 0.40).c(0.23, 0.52, 0.5, 2), 18, m);
  const ball = (f, a, y, b, r, tint, sq) => geo('things', new THREE.SphereGeometry(r, r < 0.2 ? 8 : 14, r < 0.2 ? 6 : 10), M(a, y, b, a * 9 + b * 5, [1, sq || 0.94, 1], 0.2, 0.15), lump(f, tint)); for (const [a, b, y] of [[-0.52, 0.42, 1.18], [0.18, 0.72, 1.16], [0.62, 0.10, 1.20], [0.02, 0.05, 1.42]]) ball('peach', a, y, b, 0.36); for (const [a, b, y] of [[-0.70, -0.32, 1.16], [-0.16, -0.62, 1.20], [0.95, 0.66, 1.18]]) { ball('grape', a, y, b, 0.27, [0.55, 0.45, 0.62], 1.02); pipe('bark', [[a, y + 0.24, b], [a + 0.03, y + 0.40, b]], [0.06, 0.03], m, { segs: 2, radial: 5 }); }
  const g = rng(9); for (let i = 0; i < 46; i++) { const t = i / 46, a = g() * TAU, r = 0.36 * (1 - t * 0.72); ball('grape', 0.72 + t * 0.95 + Math.cos(a) * r * 0.8, 1.42 - t * 0.98 + Math.sin(a) * r * 0.7, -0.36 + Math.sin(a) * r, 0.125, [1, 1, 1.1], 1); } for (const [a, b, r, s] of [[0.5, -0.7, 2.2, 0.85]]) plane('plants', new V3(a, 1.36, b).applyMatrix4(m).toArray(), new V3(Math.cos(r), 0.25, Math.sin(r)).normalize().toArray(), new V3(-Math.sin(r), 0.3, Math.cos(r)).normalize().toArray(), s, s, { vert: true, uv: (u, t) => leaf('ivy', 0.05 + 0.35 * u, 0.05 + 0.4 * t) });
}
{                                                                               // far right: an hourglass in gilt bronze
  const x = 8.1, z = -4.8, m = xf(x, TOP, z, 0.4), { M } = local(m); for (const y of [0, 2.62]) { made('gold', pf(0.98, y).c(1.02, y + 0.14, 0.5, 3).l(0.90, y + 0.18).l(0.86, y + 0.26).l(0, y + 0.26), 28, m); } for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; made('bronze', pf(0.10, 0.24).l(0.10, 0.32).thru([[0.06, 0.6], [0.12, 1.43], [0.06, 2.26]], 2).l(0.10, 2.54).l(0.10, 2.64), 9, M(Math.cos(a) * 0.80, 0, Math.sin(a) * 0.80)); geo('things', new THREE.SphereGeometry(0.13, 9, 6), M(Math.cos(a) * 0.80, 2.96, Math.sin(a) * 0.80), lump('gold')); }
  const half = [[0.18, 0.27], [0.44, 0.36], [0.60, 0.56], [0.65, 0.80], [0.57, 1.06], [0.36, 1.28], [0.14, 1.39], [0.055, 1.44]], G = [...half, ...half.slice(0, -1).reverse().map(([r, y]) => [r, 2.88 - y])], sand = { tint: [1.5, 1.05, 0.62] }; turn('phial', pf(...G[0]).thru(G.slice(1), 2), 24, m, { uv: () => [0, 0] }); made('sand', pf(0.16, 0.28).l(0.42, 0.37).l(0.57, 0.56).l(0.60, 0.70).l(0.30, 0.94).l(0, 1.10), 22, m, sand); made('sand', pf(0.03, 1.46).l(0.13, 1.51).l(0.33, 1.61).l(0.50, 1.78).l(0.46, 1.86).l(0.20, 1.76).l(0, 1.66), 20, m, sand); pipe('sand', [[0, 1.5, 0], [0, 1.05, 0]], 0.020, m, ON({ segs: 1, radial: 5 }, sand));
}
{                                                                               // near right: a small bust of a horse on a drum of porphyry
  const x = 8.2, z = 5.0, m = xf(x, TOP, z, 0.35); made('gold', pf(0.92, 0).l(0.92, 0.08).l(0.80, 0.14), 26, m); turn('wall', pf(0.78, 0.10).l(0.78, 0.60), 26, m, { uv: (t, q) => [t, q.d / 7], tint: [0.8, 1.0, 1.3] }); made('gold', pf(0.80, 0.56).c(0.86, 0.68, 0.4, 2).l(0.74, 0.74).l(0, 0.74), 26, m); use(at('bparts/horse.part'), xf(x, TOP + 0.74, z, 2.55, 0.42), {});
}
{                                                                               // near left, along the slanting edge: a drawing of a knight, mallet, chisels, callipers, the knight half cut
  const m = xf(-7.75, TOP, 5.95, -Math.PI / 4), { M } = local(m);               // here x runs along the edge towards the players, z out to it
  { const { P, D } = local(xf(-7.55, TOP, 5.52, 0.24)), o = P(-1.25, 0.02, 0.98), u = D(1, 0, 0), v = D(0, 0, -1); sheet('art', (s, t) => { const q = add3(add3(o, u, s * 2.5), v, t * 1.96), c = Math.max(0, s - 0.86) * 2.4 + Math.max(0, 0.12 - t) * 1.8; return [q[0], q[1] + 0.02 + c * c * 1.2, q[2]]; }, 10, 8, 2.5, 1.96, { vert: true, uv: (s, t) => spot('sketch', s, t) }); }
  { const c = M(-1.55, 0.42, -1.75, 0.30, 1, 0, Math.PI / 2 - 0.02); geo('things', new THREE.CylinderGeometry(0.40, 0.33, 0.95, 18), c, lump('walnut')); made('steel', pf(0.41, 0.30).c(0.41, 0.42, 0.4, 2), 18, c); made('walnut', pf(0.11, -1.9).c(0.15, -1.75, 0.4, 2).thru([[0.10, -1.2], [0.13, -0.5]], 2), 10, c); }
  for (const [a, b, r, w] of [[2.75, 0.62, -0.06, 0.20], [2.95, 0.16, 0.05, 0.13], [2.65, -0.32, -0.02, 0.26]]) { const c = M(a, 0.13, b, r, 1, 0, Math.PI / 2); made('walnut', pf(0.075, 0.12).thru([[0.10, 0.4], [0.12, 0.86]], 2).c(0.04, 0.95, 0.4, 2), 9, c); made('gold', pf(0.085, 0.06).c(0.085, 0.16, 0.4, 2), 9, c); lath('steel', [[0, 0.10, 0], [0, -0.55, 0], [0, -1.0, 0]], [0.10, w], [0.10, 0.03], c, { across: [0, 0, 1], segs: 3 }); }
  { const c = M(2.55, 0.06, -1.45, -0.7); for (const e of [-1, 1]) pipe('steel', [[0, 0.02 * e, -0.95], [e * 0.52, 0.02 * e, -0.40], [e * 0.50, 0, 0.30], [e * 0.14, 0, 0.82]], [0.055, 0.02], c, { segs: 10, radial: 5 }); geo('things', new THREE.CylinderGeometry(0.10, 0.10, 0.12, 12), c.clone().multiply(xf(0, 0, -0.95)), lump('gold')); }
  { const c = M(-2.75, 0, -0.10, 0.35); stick('marble', 0.98, 0.34, 0.98, c.clone().multiply(xf(0, 0.17, 0)), { tint: [0.80, 0.76, 0.68] }); use(at('bparts/c-knight.part'), c.clone().multiply(xf(0, 0.30, 0, 0.9, 0.86)), { tint: [0.86, 0.80, 0.70] }); const g = rng(21); for (let i = 0; i < 14; i++) { const a = g() * TAU, r = 0.60 + g() * 0.42; geo('things', new THREE.TetrahedronGeometry(0.04 + 0.05 * g(), 0), c.clone().multiply(xf(Math.cos(a) * r, 0.03, Math.sin(a) * r, a * 3, 1, a)), lump('marble')); } }
}
part('');

// ---- for the game ----------------------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = ON({ file: at('bs/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = ON({ file: at(`bs/${n}-${k}.png`), kind: 'two' }, o); };
colour('marble', { tile: 1, q: 82, wide: 1024 }); two('marble', 'n', { tile: 1, q: 68, wide: 512 }); two('marble', 'r', { tile: 1, q: 72, wide: 256 });
colour('art', { tile: 1, sharp: 8, q: 80 }); two('art', 'n', { tile: 1, sharp: 8, q: 74, wide: 1024 }); two('art', 'r', { tile: 1, q: 76, wide: 1024 });
colour('table', { sharp: 8, q: 86, wide: 1792 }); two('table', 'r', { q: 80, wide: 1024 }); colour('floor', { tile: 1, sharp: 8, q: 84 }); two('floor', 'n', { tile: 1, q: 70, wide: 512 }); two('floor', 'r', { tile: 1, q: 76, wide: 512 });
colour('wall', { tile: 1, q: 80 }); two('wall', 'n', { tile: 1, q: 70, wide: 256 }); two('wall', 'r', { tile: 1, q: 72, wide: 256 }); colour('plants', { q: 84 }); two('plants', 'r', { q: 86 });
colour('things', { q: 82 }); two('things', 'n', { q: 68, wide: 512 }); two('things', 'r', { q: 78, wide: 512 }); two('water', 'n', { tile: 1, q: 78 }); two('fall', 'r', { tile: 1, q: 86 }); two('shaft', 'r', { q: 88 });
const GAIN = 0.80, layers = Object.keys(FAR).filter((n) => FAR[n].f), layer = (n, a, k) => ({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp, on: [[46, LAWN], [260, LAWN], [260, 92]] });
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 88, wide: 2048 }], ...layers.map((n) => [n + '-c', 'colour', ON({ sharp: 4, q: 84 }, n === 'west' ? { wide: 2688 } : {})]), ['cover-r', 'two', { q: 86, wide: 1536 }], ['cover2-r', 'two', { q: 86, wide: 1536 }]]) pics[n] = ON({ file: at('bview/' + n + '.png'), kind }, o);
module.exports = {
  lights, pivots, split: 400, whole: ['table', 'floor', 'water', 'fall', 'shaft', 'glass', 'phial', 'crystal'],
  pack: {
    flames, fires, steam, simplify: { mats: { marble: 0.012, things: 0.007 }, parts: { ontable: 0.003 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[WX, FL, ZN], [EX, 21.8, 42]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, under: 11.3, bounds: { r: 16, y0: -4, y1: 13.5, tableR: 12.0, tableY: TOP, solid: [] },
      outdoor: false, vista: true, fog: '#bcd2e6', fogDensity: 0, hemi: ['#f6f4ee', '#9a8c78'], lights: { hemi: 0.75, chand: 0, color: '#ffe0b4', fire: 1 }, glow: 1.0,
      key: { from: SUN.map((v) => v * 20), color: '#fff2dc', power: 4.2 },
    },
    far: { eye: [0, 5.5, 0], sun: SUN, low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [1, 0.92, 0.78], sheets: [layer('front', 'cover-r', 0), layer('west', 'cover-r', 1), layer('east', 'cover2-r', 0)] },
    snow: { box: [-16, 16, FL + 0.4, 12, -30, 20], n: 150, size: 0.030, fall: -0.05, wind: [0.16, 0.08], light: [1.1, 1.0, 0.8] }, birds: [{ from: [70, 34, -170], go: [-6.0, 0.1, 0.8], span: 200, n: 9, size: 0.9, tint: [0.85, 0.85, 0.88] }], moves,
  },
};
