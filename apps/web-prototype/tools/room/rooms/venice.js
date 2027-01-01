'use strict';
// The great hall of a palace in Venice about 1700, in the blue hour after sunset. On its far side (-z) a Gothic arcade of
// white stone opens on a balcony over the Grand Canal: palaces with lit windows, the Rialto Bridge, boats (painted,
// ./venice/far.py), all of it mirrored in the game's own water, on which gondolas go by. In the west (-x) hangs a great
// mirror of cut glass between views of the city, in the east a fire burns in a hearth of white marble, behind the players
// are the doors, a virginal and a globe. Four chandeliers from Murano light the room.
// ../layout.js reads this; WORK lies in the folder that holds vs/ (venice/surfaces.py), vparts/ (venice/carvings.py) and vview/ (../view.py).
const path = require('path');
const L = require('../shapes.js');
const { mix, through, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, TABLE } = require('./venice/pictures.js');
const FAR = require('./venice/far.json');
const { THREE, K, TAU, add3, rng, part, mat, geo, xf, sheet, plane, flat, outline, pf, sweep, turn, put, cbox, use, FLOORP, rect, circle } = L;
const at = (f) => path.join(L.work, '..', f);
const FL = -4.6, TOP = -0.46, WATER = -32.6;                                    // floor, table top, the canal
const NZ = -17.6, SZ = 22, WX = 22, CE = 19;                                    // the arcade, the wall behind us, half the room's width, the ceiling
const WY = 3.8, YS = 18.4;                                                      // heights over the floor: the panelled foot of the walls, the end of their silk
const UP = [0, 1, 0];
const lights = [], flames = [], fires = [], pivots = {}, moves = [];
L.sides((x, y, z) => (z < -12.5 ? 'n' : z > 12.5 ? 's' : x > 13 ? 'e' : x < -13 ? 'w' : ''));
const GROUND = { side: 'ground' }, ROOF = { side: 'roof' }, OUT = { side: 'out' };

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const worked = (n, o) => Object.assign({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o);
const DRAWN = {
  art: [[0.60, 0.44, 0.25], { c: 'art-c', n: 'art-n', r: 'art-r', gloss: 1.1, open: 0.15 }],
  damask: [[0.026, 0.224, 0.247], worked('damask', { gloss: 0.9, sheen: [0.03, 0.08, 0.08], tint: [3.0, 2.0, 1.9] })],
  velvet: [[0.369, 0.043, 0.031], worked('velvet', { gloss: 0.35, sheen: [0.20, 0.045, 0.035] }), { sheet: true }],
  floor: [[0.575, 0.407, 0.332], worked('floor', { gloss: 1.3, open: 0.25 })],
  stone: [[0.768, 0.70, 0.576], worked('stone', { gloss: 0.7 })],
  table: [[0.168, 0.089, 0.075], { c: 'table-c', r: 'table-r', gloss: 1.2, open: 0.3, top: 1 }],
  canvas: [[0.355, 0.343, 0.299], { c: 'canvas-c', rough: 0.42, gloss: 0.7 }],
  things: [[0.421, 0.349, 0.261], { c: 'things-c', n: 'things-n', r: 'things-r', gloss: 1.1, open: 0.3 }],
  leaf: [[0.20, 0.24, 0.10], { c: 'things-c', rough: 0.6, gloss: 0.8, thin: 0.4, sway: 0.12 }, { sheet: true }],
  mirror: [[0.35, 0.34, 0.33], { tint: [0.88, 0.91, 0.92], rough: 0.02, metal: 1, point: 0, open: 1 }],
  glass: [[0.6, 0.5, 0.4], { kind: 'crystal', stain: 1 }, { clear: true }],
  ghost: [[0.40, 0.30, 0.20], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe, lath } = stuffs(['marble', 'rosso', 'gold', 'silver', 'brass', 'iron', 'walnut', 'ebony', 'cream', 'crimson', 'navy', 'teal', 'ivory', 'paper', 'leaf', 'soot']);

// The painted sheet. A run of a moulding takes a whole number of motifs from its band.
const PIX = 2048, V = (y) => 1 - y / PIX;
{ const bands = {}; for (const [n, [y, h, m]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m, n: PIX / m }; for (const n of ['gold', 'cream', 'crimson']) { const [y, h, m] = BANDS[n]; bands[n] = { v0: V(y + h - 8), v1: V(y + 8), h: h - 16, m, n: PIX / m }; } L.trims({ w: 1, bands }); }
const painted = (band, o, u, v, w, h, from, opt) => { const [y, high] = BANDS[band], px = high / h; plane('art', o, u, v, w, h, Object.assign({ uv: (s, t) => [((from || 0) + s * w * px) / PIX, V(y + 1.5 + (high - 3) * (1 - t))] }, opt)); };      // a flat piece of a band
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PIX, V(y + 3 + (h - 6) * (1 - b))]; };
const picture = (name, o, u, v, w, h, opt) => plane('art', o, u, v, w, h, Object.assign({ uv: (s, t) => spot(name, s, t) }, opt));
const PAINTINGS = { bridge: [0, 0, 1024, 640], bank: [1024, 0, 1024, 640], lagoon: [0, 640, 614, 384], heaven: [614, 640, 820, 384], north: [1434, 640, 614, 384] };      // as in venice/surfaces.py
const canvas = (name, o, u, v, w, h, opt) => { const [x, y, pw, ph] = PAINTINGS[name]; plane('canvas', o, u, v, w, h, Object.assign({ uv: (s, t) => [(x + 3 + (pw - 6) * s) / 2048, 1 - (y + 3 + (ph - 6) * (1 - t)) / 1024] }, opt)); };
const DM = [4.3, 5.4], VM = [3.4, 4.25], MB = { tile: 6 };                      // one repeat of the silks

// ---- walls: a runs along each from its middle as one looks at it, y from the floor, d out of it -------------------------
const NORTH = { u: [1, 0, 0], n: [0, 0, 1], o: [0, 0, NZ], O: (a, y, d) => [a, FL + y, NZ + (d || 0)], side: 'n' }, SOUTH = { u: [-1, 0, 0], n: [0, 0, -1], o: [0, 0, SZ], O: (a, y, d) => [-a, FL + y, SZ - (d || 0)], side: 's' };
const EAST = { u: [0, 0, 1], n: [-1, 0, 0], o: [WX, 0, 0], O: (a, y, d) => [WX - (d || 0), FL + y, a], side: 'e' }, WEST = { u: [0, 0, -1], n: [1, 0, 0], o: [-WX, 0, 0], O: (a, y, d) => [-WX + (d || 0), FL + y, -a], side: 'w' };
const deeper = (W, d) => Object.assign({}, W, { o: add3(W.o, W.n, d), O: (a, y, e) => W.O(a, y, d + (e || 0)) });
const basis = (W, a, y, d) => new THREE.Matrix4().makeBasis(new THREE.Vector3(...W.u), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...W.n)).setPosition(...W.O(a, y, d));
// a moulding on a wall: the path as one sees it goes up on the left, over and down on the right; its profile runs from the outside in
const run = (m, W, pts, closed, P, o) => sweep(m, pts.map(([a, y]) => [-a, y + FL]).reverse(), closed, P, { O: W.o, U: W.u.map((v) => -v), V: UP, N: W.n }, Object.assign({ vert: true, every: 3, side: W.side }, o));
const oblong = (a0, y0, a1, y1) => [[a0, y0], [a0, y1], [a1, y1], [a1, y0]];
const silk = (W, a0, a1, y0, y1, o) => plane('damask', W.O(a0, y0), W.u, UP, a1 - a0, y1 - y0, Object.assign({ side: W.side, k: 0.6, uv: (s, t) => [mix(a0, a1, s) / DM[0], mix(y0, y1, t) / DM[1]] }, o));
const shell = (W, a, y, d, s, turnBy, o) => use(at(s > 0.8 ? 'vparts/shell.part' : 'vparts/cockle.part'), basis(W, a, y, d).multiply(xf(0, 0, 0, 0, s, 0, turnBy || 0)), Object.assign({ side: W.side }, o));
const FRAME = (w) => pf(w, 0).band('gold').l(w, 0.10 + w * 0.12).band('rope').c(w * 0.86, 0.16 + w * 0.16, 0.4, 3).band('gold').l(w * 0.80, 0.12 + w * 0.12).band('acanthus').c(w * 0.24, 0.10 + w * 0.30, 0.16, 4).band('bead').c(w * 0.10, 0.08 + w * 0.22, 0.45, 3).band('gold').l(0, 0.05);
function painting(W, name, a, y, w, h, fw) { const Q = deeper(W, 0.10); canvas(name, Q.O(a - w / 2, y - h / 2, 0.06), W.u, UP, w, h, { side: W.side, k: 1.2, tint: [1.25, 1.38, 1.6] }); run('art', Q, oblong(a - w / 2, y - h / 2, a + w / 2, y + h / 2), true, FRAME(fw || 0.85)); }

// ---- light -----------------------------------------------------------------------------------------------
const lit = (x, y, z, c, a, b) => lights.push([1, x, y, z, 0, ...c, ...a, ...b, 0]);
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);
const WARM = [90, 50, 22];
function candle(x, y, z, big, p, h) { h = h || 0.62; made('ivory', pf(0.105 * big, 0).l(0.10 * big, h * big).c(0.04 * big, (h + 0.03) * big, 0.3, 2).l(0, (h - 0.02) * big), 9, xf(x, y, z), { tint: [1.35, 1.15, 0.92] }); flames.push([x, y + (h + 0.10) * big, z, p || '', 0, 1.2 * big]); burn(x, y + (h + 0.36) * big, z, 0.12, WARM, true); }

// ---- the floor -------------------------------------------------------------------------------------------------
const TF = 9.05, slabs = (x0, z0, x1, z1, y, o) => plane('floor', [x0, y, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, Object.assign({ uv: (s, t) => [mix(x0, x1, s) / TF, -mix(z1, z0, t) / TF] }, GROUND, o));
slabs(-WX, NZ - 1.2, WX, -6, FL, { k: 1.0 }); slabs(-WX, 6, WX, SZ, FL, { k: 0.8 }); slabs(-WX, -6, -6, 6, FL, { k: 1.0 }); slabs(6, -6, WX, 6, FL, { k: 1.0 }); slabs(-6, -6, 6, 6, FL, { k: 0.8 });

// ---- the far wall: an arcade of white stone -------------------------------------------------------------------------
const SP = 7.2, ARCHES = [[-18.6, 2.5, 5.7, 0.55], [-12.2, 2.5, 5.7, 0.55], [0, 8.3, 9.7, 1.0], [12.2, 2.5, 5.7, 0.55], [18.6, 2.5, 5.7, 0.55]];      // heights over the floor: where the arches spring; each arch: its middle, half its width, its rise, how far its cusps reach in
function ogee(c, hw, rise, cusp, n, off) {                                      // from its left foot up to the point and down again, off: that much wider
  const Z = (p, t) => { const q = 1 - t; return [0, 1].map((j) => q * q * q * p[0][j] + 3 * q * q * t * p[1][j] + 3 * q * t * t * p[2][j] + t * t * t * p[3][j]); }, A = [[1, 0], [1, 0.38], [0.80, 0.62], [0.46, 0.74]], B = [[0.46, 0.74], [0.20, 0.83], [0.06, 0.90], [0, 1]];
  const P = Array.from({ length: 2 * n + 1 }, (_, i) => { const t = i / n, p = t <= 1 ? Z(A, t) : Z(B, t - 1); return [p[0] * hw, p[1] * rise]; }), H = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(2 * n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = i / (2 * n), d = cusp * Math.max(0, 1 - Math.abs(k - 0.36) / 0.15) ** 1.4 - (off || 0); return [Math.max(0, p[0] - (b[1] - a[1]) / l * d), p[1] + (b[0] - a[0]) / l * d]; });
  H[2 * n] = [0, rise + (off || 0) * 1.5]; return H.map(([x, y]) => [c - x, SP + y]).concat(H.slice(0, -1).reverse().map(([x, y]) => [c + x, SP + y]));
}
const lobes = (c, y, r, n) => Array.from({ length: 4 * n }, (_, i) => { const m = (1 - Math.floor(i / n)) * Math.PI / 2, b = m + 1.70 * (1 - 2 * (i % n) / n); return [c + (Math.cos(m) * 0.56 + Math.cos(b) * 0.50) * r, y + (Math.sin(m) * 0.56 + Math.sin(b) * 0.50) * r]; });      // four round leaves, clockwise from the top one
const QUATRE = [-18.6, -12.2, 12.2, 18.6], QY = 15.75, QR = 1.75;
{
  const pts = [[-WX, 0], [-WX + 0.9, 0]]; for (const [c, hw, rise, cusp] of ARCHES) pts.push(...ogee(c, hw, rise, cusp, hw > 5 ? 22 : 14)); pts.push([WX - 0.9, 0], [WX, 0], [WX, YS], [-WX, YS]);
  const S = outline(pts); for (const c of QUATRE) { const h = new THREE.Path(); lobes(c, QY, QR, 8).forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); S.holes.push(h); }
  flat('stone', S, NORTH.O(0, 0), NORTH.u, UP, Object.assign({ k: 1.5, side: 'n' }, MB));
  const ROLL = pf(0.46, 0).l(0.46, 0.12).c(0.30, 0.26, 0.4, 2).l(0.24, 0.16).c(0.04, 0.22, 0.45, 3).l(0, 0.10).l(0, -1.2);      // a moulding round each opening, and the thickness of the wall
  for (const [c, hw, rise, cusp] of ARCHES) { const P = ogee(c, hw, rise, cusp, hw > 5 ? 22 : 14); run('stone', NORTH, P, false, ROLL, Object.assign({ smooth: true }, MB)); run('art', NORTH, ogee(c, hw, rise, cusp * 0.25, hw > 5 ? 22 : 14, 0.74), false, pf(0.16, 0).band('rope').c(-0.02, 0.10, 0.4, 3).l(-0.04, 0), { smooth: true }); }
  for (const c of QUATRE) run('stone', NORTH, lobes(c, QY, QR, 8), true, ROLL, Object.assign({ smooth: true }, MB));
  // a leaf of gilt stone on the point of every arch, medals with the lion between them
  for (const [c, hw, rise] of ARCHES) { const m = basis(NORTH, c, SP + rise - 0.1, 0.25), s = hw > 5 ? 1 : 0.62; for (const [a, l] of [[0, 1.3], [0.75, 0.95], [-0.75, 0.95], [1.45, 0.75], [-1.45, 0.75]]) lath('gold', [[0, 0.35 * s, 0], [Math.sin(a) * l * 0.6 * s, (0.35 + Math.cos(a) * l * 0.6) * s, 0.18 * s], [Math.sin(a) * l * s, (0.35 + Math.cos(a) * l) * s, 0.30 * s], [Math.sin(a) * l * 1.12 * s, (0.35 + Math.cos(a) * l * 0.98) * s, 0.52 * s]], [0.50 * s, 0.10 * s], 0.10 * s, m, { across: [Math.cos(a), -Math.sin(a), 0], segs: 6, side: 'n' }); geo('things', new THREE.SphereGeometry(0.26 * s, 10, 8), m.clone().multiply(xf(0, 0.34 * s, 0.10 * s)), Object.assign({ side: 'n' }, lump('gold'))); }
  for (const q of [-1, 1]) { const c = q * 6.55, y = 15.6, r = 1.55; geo('art', (() => { const g = new THREE.CircleGeometry(r, 36), U = g.attributes.uv; for (let i = 0; i < U.count; i++) { const x = U.getX(i); U.setXY(i, ...spot('lion', q > 0 ? x : 1 - x, U.getY(i))); } return g; })(), basis(NORTH, c, y, 0.06), { side: 'n' }); run('art', NORTH, circle(r, 40).map(([x, z]) => [c + x, y + z]).reverse(), true, FRAME(0.42), { smooth: true }); }
}
// a capital of curling leaves on a round shaft: gold on its leaves, a square slab on top
function curled(m, H, r0, r1, w, a, S, tint) { const A = [Math.cos(a), Math.sin(a)], C = through([[r0, 0.10, 0], [r0 * 1.10, H * 0.45, 0], [mix(r0, r1, 0.62), H * 0.84, 0], [r1, H, 0], [r1 * 1.07, H * 0.88, 0], [r1 * 0.98, H * 0.76, 0]]), q = of('gold', 0.5); const f = (s, t) => { const p = C.p(t), x = (s - 0.5) * 2, tooth = 1 + 0.10 * Math.sin(t * 19), wd = w * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.10 + t * 0.84))) * tooth, out = p[0] - Math.abs(x) * 0.10 * H + 0.05 * H * (1 - Math.abs(x)); return new THREE.Vector3(A[0] * out - A[1] * x * wd, p[1], A[1] * out + A[0] * x * wd).applyMatrix4(m).toArray(); }; sheet('things', f, 4, 6, 1, 1, Object.assign({ vert: true, tint, uv: (s, t) => q(s, t * 1.6) }, S)); sheet('things', (s, t) => f(1 - s, t), 2, 5, 1, 1, Object.assign({ vert: true, tint, uv: (s, t) => q(s, t * 1.6) }, S)); }
function column(x, z, h, r, o) {
  o = o || {}; const S = { side: o.side || 'n' }, m = xf(x, FL, z), ch = r * 2.5; stick('marble', r * 3.0, 0.42, r * 3.0, m.clone().multiply(xf(0, 0.21, 0)), S);
  turn('stone', pf(r * 1.42, 0.42).c(r * 1.42, 0.78, 0.45, 4).l(r * 1.22, 0.80).c(r * 1.16, 1.02, -0.4, 3).c(r * 1.16, 1.22, 0.45, 3).l(r * 1.02, 1.24).c(r, 1.40, -0.2, 2).thru([[r * 0.98, h * 0.45], [r * 0.86, h - ch - 0.10]], 3).c(r * 0.86, h - ch + 0.10, 0.45, 3), 22, m, Object.assign({ uv: (t, q) => [t * 0.75 + x * 0.13, q.d / 6] }, S));
  const c = xf(x, FL + h - ch - 0.45, z); turn('stone', pf(r * 0.84, 0.05).thru([[r * 0.90, ch * 0.5], [r * 1.28, ch]], 3), 18, c, Object.assign({ uv: (t, q) => [t * 0.6, q.d / 6] }, S)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, k = i % 2; curled(c, ch * (k ? 1.0 : 0.80), r * 0.88, r * (k ? 1.86 : 1.40), r * (k ? 0.40 : 0.36), a, S, [1, 1, 1]); curled(c, ch * 0.48, r * 0.88, r * 1.22, r * 0.24, a + TAU / 16, S, [0.95, 0.92, 0.85]); }
  stick('marble', r * 3.0, 0.26, r * 3.0, xf(x, FL + h - 0.32, z), S); stick('marble', r * 2.6, 0.22, r * 2.6, xf(x, FL + h - 0.10, z), S);
}
for (const x of [-15.4, -9.0, 9.0, 15.4]) column(x, NZ - 0.6, SP, 0.52);
for (const q of [-1, 1]) { const S = { side: 'n' }; cbox('stone', 0.9, SP, 1.2, [q * (WX - 0.45), FL + SP / 2, NZ - 0.6], Object.assign({ skip: 'tub' + (q > 0 ? 'r' : 'l'), k: 1.0 }, MB, S)); }

// ---- the balcony over the water ------------------------------------------------------------------------------------------
const BF = FL - 2.4, BZ = NZ - 7.0, RAIL = -1.42;                               // its floor, its front, the top of its rail
{
  const S = OUT; for (let i = 0; i < 3; i++) cbox('stone', 44, 0.8, 1.0 + i * 0.01, [0, FL - 0.4 - i * 0.8, NZ - 1.7 - i * 1.0], Object.assign({ skip: 'flru', k: 0.7 }, MB, S)); plane('stone', [-WX, BF, NZ - 1.2], [1, 0, 0], [0, 0, -1], 44, 6.2, Object.assign({ k: 0.8 }, MB, S));
  const rail = (y0, y1, d) => sweep('stone', rect(-WX, -d / 2, WX, d / 2).reverse(), true, y1 > -3 ? pf(-0.06, y0).l(0.02, y0 + 0.02).c(0.10, y0 + 0.14, 0.4, 3).l(0.10, y1 - 0.12).c(0.02, y1, 0.4, 3).l(-d / 2, y1) : pf(0.10, y0).l(0.10, y0 + 0.5).c(0, y0 + 0.62, 0.4, 3).l(0, y1).l(-d / 2, y1), { O: [0, 0, BZ], U: [1, 0, 0], V: [0, 0, 1], N: UP }, Object.assign({ vert: true, every: 2 }, MB, S));
  rail(RAIL - 0.52, RAIL, 0.86); rail(BF, BF + 0.9, 0.80);
  const h = RAIL - 0.52 - BF - 0.9, P = pf(0.20, 0).l(0.20, 0.14).l(0.13, 0.20).c(0.13, 0.32, 0.4, 2).thru([[0.115, h * 0.45], [0.105, h - 0.62]], 1).c(0.12, h - 0.50, 0.4, 2).l(0.21, h - 0.32).l(0.21, h - 0.24), post = [-WX + 0.6, -14.0, -7.4, 7.4, 14.0, WX - 0.6];
  for (let i = 0; i < 38; i++) { const x = -21.2 + i * 42.4 / 37; if (post.some((p) => Math.abs(p - x) < 0.95)) continue; turn('stone', P, 8, xf(x, BF + 0.9, BZ), Object.assign({ uv: (t, q) => [t * 0.2, q.d / 6 + i * 0.37] }, S)); for (const e of [-1, 1]) sheet('stone', (s, t) => [x + e * (0.10 + 0.47 * s), BF + 0.9 + h - 0.24 + t * 0.24 * Math.sqrt(Math.max(0, 1 - (1 - s) ** 2)) * 0 + (t ? 0.24 : -0.55 * (1 - s) ** 2 + 0.10 * s), BZ + 0.16], 3, 1, 0.5, 0.4, Object.assign({ vert: true, flip: e < 0 }, MB, S)); }      // little columns, half an arch on each side of them
  for (const x of post) { cbox('stone', 1.5, RAIL - BF - 0.1, 1.2, [x, (RAIL + BF) / 2, BZ], Object.assign({ skip: 'u', k: 1.2 }, MB, S)); cbox('stone', 1.8, 0.30, 1.5, [x, RAIL + 0.10, BZ], Object.assign({ skip: '', k: 1.2 }, MB, S)); }
  for (const q of [-1, 1]) use(at('vparts/lion.part'), xf(q * 7.75, RAIL + 0.25, BZ, -q * Math.PI / 2, 0.80), S);      // Saint Mark's lions look at each other
}
const leafy = (m, p, d, len, wide, sag, tint, o) => { const D = new THREE.Vector3(...d).normalize(), T = new THREE.Vector3(0, 1, 0).cross(D); if (T.lengthSq() < 1e-4) T.set(1, 0, 0); T.normalize(); const q = of('leaf', 1), W = [0.10, 1.0, 0.62, 0.02]; sheet(m, (s, t) => { const i = Math.min(2, Math.floor(t * 3)), w = mix(W[i], W[i + 1], t * 3 - i) * wide * (s - 0.5); return [p[0] + D.x * len * t + T.x * w, p[1] + D.y * len * t - sag * len * t * t, p[2] + D.z * len * t + T.z * w]; }, 1, 3, 1, 1, Object.assign({ vert: true, flip: true, tint, uv: (s, t) => q(s * 0.4, t * 0.6) }, o)); };
for (const [x, sd] of [[-14, 3], [14, 5], [-21.0, 7], [21.0, 9]]) {               // urns of red geraniums on the other posts
  const r = rng(sd), S = OUT, m = xf(x, RAIL + 0.25, BZ, 0, 1.15); made('marble', pf(0.42, 0).l(0.42, 0.12).c(0.18, 0.30, -0.3, 3).c(0.18, 0.44, 0.4, 2).thru([[0.52, 0.72], [0.60, 1.05]], 3).c(0.76, 1.18, -0.2, 2).l(0.76, 1.30).l(0.62, 1.30).l(0.55, 1.10), 18, m, S);
  for (let i = 0; i < 84; i++) { const a = r() * TAU, e = 0.1 + 1.25 * r(), d = 0.35 + 0.85 * r(), p = [x + Math.cos(a) * d * Math.cos(e) * 1.1, RAIL + 1.75 + Math.sin(e) * d * 0.95 - (d > 0.95 ? 0.35 : 0), BZ + Math.sin(a) * d * Math.cos(e) * 0.9], g = 0.55 + 0.7 * r(); leafy('leaf', p, [Math.cos(a), 0.7 * r(), Math.sin(a)], 0.48, 0.52, 0.4, [0.62 * g, 0.95 * g, 0.60 * g], S); if (i < 34) { const b = [p[0] + Math.cos(a) * 0.16, p[1] + 0.22, p[2] + Math.sin(a) * 0.16]; for (let j = 0; j < 3; j++) leafy('leaf', b, [Math.cos(j * 2.1 + a), 0.75, Math.sin(j * 2.1 + a)], 0.22, 0.26, 0.1, [3.4, 0.16, 0.30], S); } }
}

// ---- the walls: panels at the foot, sea green silk, gilt frames, a frieze and the ceiling's cove ---------------------------------------------
const CASES = pf(0, 0).band('gold').l(0, 0.10).band('rope').c(-0.12, 0.16, 0.4, 3).band('gold').l(-0.18, 0.08).l(-0.18, 0);
function foot(W, a0, a1) {                                                      // the painted panels, their base and rail
  const n = Math.max(1, Math.round((a1 - a0) / 4.6)), w = (a1 - a0) / n, S = { side: W.side }; for (let i = 0; i < n; i++) { picture('panel', W.O(a0 + i * w + 0.32, 0.62), W.u, UP, w - 0.64, WY - 1.02, Object.assign({ k: 1.0 }, S)); for (const e of [0, 1]) painted('cream', W.O(a0 + i * w + e * (w - 0.32), 0.5, 0.0), W.u, UP, 0.32, WY - 0.8, 0, S); }
  for (const [y0, y1] of [[0.45, 0.62], [WY - 0.40, WY - 0.2]]) painted('cream', W.O(a0, y0), W.u, UP, a1 - a0, y1 - y0, 0, S); const line = (P) => run('art', W, [[a0, 0], [a1, 0]], false, P, { every: 4 });
  line(pf(0.52, 0).band('gold').l(0.52, 0.06).band('cream').l(0.42, 0.14).l(0.0, 0.16)); line(pf(WY + 0.12, 0).band('gold').l(WY + 0.12, 0.22).c(WY, 0.26, 0.3, 2).band('egg').c(WY - 0.28, 0.06, 0.2, 3).band('gold').l(WY - 0.34, 0));
}
function dress(W, cuts) { for (const [a0, a1] of cuts) { foot(W, a0, a1); silk(W, a0, a1, WY, YS); run('art', W, oblong(a0 + 0.12, WY + 0.22, a1 - 0.12, YS - 0.10), true, CASES); } }
dress(WEST, [[-SZ, -NZ]]); dress(EAST, [[NZ, -4.6], [4.6, SZ]]); dress(SOUTH, [[-WX, -5.0], [5.0, WX]]);
{
  const y0 = FL + YS, F = { O: [0, 0, 0], U: [1, 0, 0], V: [0, 0, 1], N: UP }, C = rect(-WX, NZ, WX, SZ), O = { vert: true, every: 4, side: 'roof' };
  sweep('art', C, true, pf(0, y0 - 0.12).band('gold').l(0.10, y0 - 0.10).band('bead').c(0.10, y0 + 0.12, 0.45, 3).band('gold').l(0.04, y0 + 0.16).band('scroll').l(0.04, y0 + 1.86).band('gold').l(0.12, y0 + 1.90).band('egg').c(0.62, y0 + 2.45, -0.2, 3).band('gold').l(0.76, y0 + 2.50).l(0.76, y0 + 2.72).band('acanthus').c(2.5, CE - 0.42, -0.26, 5).band('gold').l(2.62, CE - 0.38).band('rope').c(2.62, CE - 0.06, 0.5, 3).band('gold').l(2.9, CE), F, O);
}

// ---- the ceiling: carved and gilt, three painted skies in it ----------------------------------------------------------------------------
{
  const S = ROOF, down = (m, x0, z0, x1, z1, y, o) => plane(m, [x0, y, z0], [1, 0, 0], [0, 0, 1], x1 - x0, z1 - z0, Object.assign({}, S, o)), Q = { O: [0, CE, 0], U: [1, 0, 0], V: [0, 0, 1], N: [0, -1, 0] }, z0 = NZ + 2.7, z1 = SZ - 2.7, zm = (z0 + z1) / 2;
  down('art', -WX + 2.6, z0 - 0.1, WX - 2.6, z1 + 0.1, CE, { k: 0.4, uv: (s, t) => [(0.05 + 0.9 * s), V(840 - t * 16)] });
  const well = (name, cx, cz, w, h, fw, turned) => { const [x, y, pw, ph] = PAINTINGS[name]; plane('canvas', [cx - w / 2, CE - 0.08, cz - h / 2], [1, 0, 0], [0, 0, 1], w, h, Object.assign({ k: 0.6, tint: [1.45, 1.85, 2.5], uv: (s, t) => { const [a, b] = turned ? [t, s] : [s, t]; return [(x + 3 + (pw - 6) * a) / 2048, 1 - (y + 3 + (ph - 6) * (1 - b)) / 1024]; } }, S)); sweep('art', rect(cx - w / 2, cz - h / 2, cx + w / 2, cz + h / 2).reverse(), true, FRAME(fw), Q, Object.assign({ vert: true, every: 4 }, S)); };
  well('heaven', 0, zm, 20, 9.4, 1.5); well('north', 0, z0 + 4.3, 9.6, 5.4, 1.0); well('north', 0, z1 - 4.3, 9.6, 5.4, 1.0); for (const q of [-1, 1]) well('north', q * 15.3, zm, 5.4, 9.6, 1.0, true);
  for (const x of [-15.3, 15.3]) for (const z of [z0 + 4.3, z1 - 4.3]) { down('art', x - 2.7, z - 2.7, x + 2.7, z + 2.7, CE - 0.06, { k: 0.6, uv: (s, t) => spot('rose', s, t) }); sweep('art', rect(x - 2.7, z - 2.7, x + 2.7, z + 2.7).reverse(), true, FRAME(0.8), Q, Object.assign({ vert: true, every: 3 }, S)); }
  for (const x of [-9.2, 9.2]) for (const z of [z0 + 4.3, z1 - 4.3]) { down('art', x - 2.6, z - 1.7, x + 2.6, z + 1.7, CE - 0.05, { k: 0.6, uv: (s, t) => spot('strap', s, t) }); }
}

// ---- the curtains at both ends of the arcade ------------------------------------------------------------------------------------------------------
for (const q of [-1, 1]) {
  const S = { side: 'n' }, top = YS - 0.5, tie = 0.36, H = top - 0.1, ph = q * 2 + 3; sheet('velvet', (s, t) => {
    const y = top - t * H, k = Math.exp(-(((1 - t - tie) / 0.16) ** 2)), low = Math.max(0, (t - 0.72) / 0.28), wd = 3.6 - 2.1 * k + 0.3 * low, amp = (0.34 - 0.15 * k + 0.10 * low) * (0.4 + 0.6 * Math.min(1, t * 4)), a = s * TAU * 6 + ph + Math.sin(t * 2.6 + ph) * 0.4, f = Math.sin(a) + 0.28 * Math.sin(2 * a + 0.9) + 0.22 * Math.sin(s * TAU * 2.3 + ph * 2 + t * 1.8); return [q * (WX - 0.15 - s * wd), FL + y, NZ + 0.85 + f * amp - 0.10 * k + 0.3 * low * low]; }, 44, 14, 6.4, H, { flip: q < 0, k: 0.8, uv: (s, t) => [s * 6.4 / VM[0], -t * H / VM[1]], side: 'n' });
  const ty = FL + top - (1 - tie) * H, m = xf(q * (WX - 0.95), ty, NZ + 0.75); geo('things', new THREE.TorusGeometry(0.72, 0.10, 7, 24).rotateX(Math.PI / 2).scale(1, 1, 0.72), m, Object.assign({}, S, lump('gold'))); for (const e of [0, 0.3]) { pipe('gold', [[-q * 0.3 - q * e, 0, 0.5], [-q * 0.32 - q * e, -0.6 - e, 0.62], [-q * 0.3 - q * e, -1.1 - e, 0.6]], 0.035, m, Object.assign({ segs: 4, radial: 5 }, S)); made('gold', pf(0.20, 0).l(0.16, 0.5).c(0.13, 0.62, 0.4, 3).c(0.03, 0.82, 0.3, 3), 10, m.clone().multiply(xf(-q * 0.3 - q * e, -1.85 - e, 0.6)), S); }
  pipe('gold', [[q * (WX - 0.1), FL + YS - 0.35, NZ + 0.85], [q * (WX - 4.1), FL + YS - 0.35, NZ + 0.85]], 0.10, null, Object.assign({ segs: 1, radial: 8 }, S)); geo('things', new THREE.SphereGeometry(0.24, 12, 9), xf(q * (WX - 4.2), FL + YS - 0.35, NZ + 0.85), Object.assign({}, S, lump('gold')));
  sheet('velvet', (s, t) => { const x = (s * 2 - 1), k = 1 - x * x; return [q * (WX - 2.0 - x * 2.0), FL + YS - 0.25 - k * (0.5 + 1.1 * t) - 0.9 * t * (1 - 0.3 * k), NZ + 1.25 + 0.22 * k + 0.10 * Math.sin(t * 15 + s * 3) * k]; }, 12, 10, 4, 2.4, { flip: q < 0, k: 0.8, uv: (s, t) => [s * 4 / VM[0], -t * 2.4 / VM[1]], side: 'n' });
  sheet('art', (s, t) => { const x = (s * 2 - 1), k = 1 - x * x; return [q * (WX - 2.0 - x * 2.0), FL + YS - 0.25 - k * 1.6 - 0.9 * (1 - 0.3 * k) - 0.42 * t, NZ + 1.27 + 0.22 * k + 0.02 * t]; }, 14, 1, 4, 0.42, { vert: true, flip: q < 0, side: 'n', uv: (s, t) => [s * 4 * 128 / 0.42 / PIX * 0.5, V(640 + 2 + 124 * t)] });
}

// ---- glass from Murano: stems, arms, leaves and blossoms of many colours ------------------------------------------------------------------------------
const GLASS = { clear: [1.02, 0.98, 0.90], amber: [1.30, 0.84, 0.34], rose: [1.30, 0.34, 0.44], sea: [0.26, 0.95, 0.78], blue: [0.24, 0.46, 1.30], milk: [1.40, 1.32, 1.18], ruby: [1.25, 0.08, 0.10] }, stained = (c) => (Array.isArray(c) ? c : GLASS[c]);
const blown = (P, n, m, c, o) => turn('glass', P, n, m, Object.assign({ tint: stained(c), uv: () => [0, 0] }, o)), rod = (pts, r, m, c, o) => geo('glass', K.tube(pts, r, Object.assign({ segs: 9, radial: 4 }, o)), m, Object.assign({ tint: stained(c) }, o && o.side ? { side: o.side } : {}));
const bothWays = (f, nu, nv, o) => { sheet('glass', f, nu, nv, 1, 1, Object.assign({ vert: true }, o)); sheet('glass', (s, t) => f(1 - s, t), nu, nv, 1, 1, Object.assign({ vert: true }, o)); };
function blade(m, a, ry, w, c, o) { const C = through(ry.map(([r, y]) => [r, y, 0])), q = [Math.cos(a), Math.sin(a)]; bothWays((s, t) => { const p = C.p(t), d = C.d(t), x = s * 2 - 1, v = w * Math.sin(Math.PI * (0.08 + 0.90 * t)), k = 0.26 * v * Math.abs(x), r = p[0] - d[1] * k; return new THREE.Vector3(q[0] * r - q[1] * x * v, p[1] + d[0] * k, q[1] * r + q[0] * x * v).applyMatrix4(m).toArray(); }, 2, 4, Object.assign({ tint: stained(c) }, o)); }
function blossom(m, r, c, o) { for (let i = 0; i < 5; i++) bothWays((s, t) => { const a = (i + (s - 0.5) * (0.35 + 1.0 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.62)))) / 5 * TAU, q = r * (0.10 + 0.90 * t); return new THREE.Vector3(Math.cos(a) * q, r * (0.62 * t * t + 0.10 * (2 * s - 1) ** 2), Math.sin(a) * q).applyMatrix4(m).toArray(); }, 2, 1, Object.assign({ tint: stained(c) }, o)); geo('glass', new THREE.OctahedronGeometry(r * 0.26, 0), m.clone().multiply(xf(0, r * 0.22, 0)), Object.assign({ tint: GLASS.amber }, o)); }
const drop = (x, y, z, s, c, o) => geo('glass', new THREE.OctahedronGeometry(1, 0), xf(x, y - 0.30 * s, z, 0.4, [0.085 * s, 0.26 * s, 0.085 * s]), Object.assign({ tint: stained(c || 'clear') }, o));
const wax = (x, y, z, big, o) => { made('ivory', pf(0.105 * big, 0).l(0.095 * big, 0.62 * big).l(0, 0.60 * big), 6, xf(x, y, z), Object.assign({ tint: [1.35, 1.15, 0.92] }, o)); flames.push([x, y + 0.72 * big, z, L.inPart(), 0, 1.15 * big]); };
const pan = (x, y, z, k, c, o) => { const m = xf(x, y, z, 0, k); blown(pf(0.05, -0.16).l(0.15, -0.04).c(0.36, 0.09, -0.25, 2).l(0.34, 0.12).l(0.12, 0.05).l(0.15, 0.36).l(0.10, 0.36), 8, m, c, o); };
function murano(x, y, z, turnBy) {
  const m = xf(x, y, z, turnBy || 0), N = 8, S = { side: z < 0 ? 'n' : 's' };
  stick('gold', 0.09, CE - y - 2.9, 0.09, xf(x, (CE + y + 2.9) / 2, z), S); made('gold', pf(0.05, -0.80).l(0.16, -0.66).c(0.62, -0.30, 0.3, 3).c(0.95, -0.14, -0.3, 3).l(0.95, 0), 16, xf(x, CE - 0.05, z), S); for (const h of [4.0, 5.6, 7.2]) blown(pf(0.06, -0.26).c(0.06, 0.26, 0.55, 5), 10, xf(x, y + h, z), 'clear', S);
  blown(pf(0, -2.62).c(0.11, -2.36, 0.4, 3).c(0.05, -2.18, 0.2, 2).c(0.05, -1.86, 0.55, 5), 10, m, 'rose', S); blown(pf(0.06, -1.88).thru([[0.30, -1.62], [0.52, -1.28], [0.40, -0.96], [0.20, -0.78]], 3), 14, m, 'amber', S);
  blown(pf(0.18, -0.82).c(0.95, -0.36, -0.28, 4).l(0.98, -0.28).c(0.30, -0.42, 0.10, 3), 18, m, 'clear', S); blown(pf(0.26, -0.44).thru([[0.38, -0.18], [0.24, 0.10], [0.15, 0.42], [0.22, 0.70], [0.36, 0.98], [0.24, 1.22]], 3), 14, m, 'sea', S); blown(pf(0.20, 1.18).c(0.62, 1.44, -0.26, 3).l(0.64, 1.50).c(0.18, 1.42, 0.10, 2), 14, m, 'clear', S); blown(pf(0.16, 1.40).thru([[0.30, 1.66], [0.34, 1.96], [0.16, 2.28], [0.12, 2.56], [0.22, 2.76], [0.05, 2.96]], 3), 12, m, 'amber', S);
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, c = Math.cos(a + 0), q = Math.sin(a), at3 = (r, h) => [c * r, h, q * r], W = new THREE.Vector3(...at3(2.62, 0.38)).applyMatrix4(m);
    rod([at3(0.42, -0.36), at3(0.95, -0.86), at3(1.70, -0.98), at3(2.34, -0.56), at3(2.52, -0.10), at3(2.62, 0.24)], 0.085, m, i % 2 ? 'clear' : 'amber', { segs: 11, radial: 5, radiusAt: (t) => 1.25 - 0.55 * t, side: S.side }); rod([at3(1.30, -0.98), at3(1.66, -0.52), at3(1.34, -0.30), at3(1.14, -0.55), at3(1.30, -0.66)], 0.05, m, i % 2 ? 'amber' : 'clear', { segs: 7, radial: 3, side: S.side });
    pan(W.x, W.y, W.z, 1.0, i % 2 ? 'rose' : 'blue', S); wax(W.x, W.y + 0.24, W.z, 0.95, S); const wa = Math.atan2(W.z - z, W.x - x); for (const e of [-0.5, 0.5]) drop(W.x + Math.cos(wa + e) * 0.33, W.y + 0.06, W.z + Math.sin(wa + e) * 0.33, 0.85, 'clear', S);
    const b = a + TAU / N / 2, B = (r, h) => new THREE.Vector3(Math.cos(b) * r, h, Math.sin(b) * r).applyMatrix4(m); blade(m, b, [[0.35, -0.32], [0.95, 0.10], [1.55, 0.50], [2.05, 0.42], [2.20, 0.12]], 0.21, i % 2 ? 'sea' : 'clear', S); blade(m, a, [[0.40, -0.40], [0.80, 0.24], [1.02, 0.78], [1.34, 0.92], [1.50, 0.72]], 0.17, 'sea', S); { const p = B(1.72, 0.66), n = Math.atan2(p.z - z, p.x - x); blossom(xf(p.x, p.y, p.z, -n).multiply(xf(0, 0, 0, 0, 1, 0, -0.75)), 0.40, ['rose', 'blue', 'milk', 'amber'][i % 4], S); }
    if (i % 2) { blade(m, a, [[0.25, 1.42], [0.72, 1.86], [1.10, 2.06], [1.42, 1.78]], 0.17, 'sea', S); blade(m, b, [[0.20, 2.55], [0.42, 3.02], [0.72, 3.16], [0.92, 2.92]], 0.13, 'clear', S); const p = B(0.92, 1.92), n = Math.atan2(p.z - z, p.x - x); blossom(xf(p.x, p.y, p.z, -n).multiply(xf(0, 0, 0, 0, 1, 0, -0.75)), 0.34, ['milk', 'rose'][(i >> 1) % 2], S); }
  }
  burn(x, y + 1.25, z, 0.42, WARM.map((v) => v * 2.6), true);      // its eight candles in one
}
const LUSTRES = ['lustre0', 'lustre1', 'lustre2', 'lustre3'];                          // (they step aside when they hang before the eye)
for (const q of [-1, 1]) { part(LUSTRES[q + 1]); murano(q * 13.6, 6.9, -11.4, 0.2 * q); part(LUSTRES[q + 2]); murano(q * 13.4, 6.9, 12.6, 0.5 - 0.2 * q); part(''); }
// a light on the wall: a plate of blue cut glass in gilt, two arms
function sconce(W, a, y) { const S = { side: W.side }, Q = deeper(W, 0.05); picture('etched', Q.O(a - 0.62, y - 0.95, 0.04), W.u, UP, 1.24, 1.9, Object.assign({ tint: [2.0, 2.3, 2.4] }, S)); run('art', Q, oblong(a - 0.62, y - 0.95, a + 0.62, y + 0.95), true, FRAME(0.30)); shell(Q, a, y + 1.20, 0.12, 0.30); for (const e of [-1, 1]) { const p = (b, h, d) => W.O(a + e * b, y + h, d), t = p(0.62, 0.10, 1.05); rod([p(0.08, -0.62, 0.12), p(0.22, -0.86, 0.55), p(0.46, -0.66, 0.95), p(0.62, -0.10, 1.05)], 0.06, null, 'amber', { segs: 8, side: W.side }); pan(...t, 0.85, 'rose', S); wax(t[0], t[1] + 0.20, t[2], 0.85, S); } const c = W.O(a, y + 1.3, 1.10); burn(...c, 0.18, WARM.map((v) => v * 2.0), true); }
for (const a of [-5.6, 5.6]) { sconce(WEST, a, 9.4); sconce(EAST, a, 9.6); sconce(SOUTH, a * 1.12, 8.6); }

// ---- west: the great mirror over its console, views of the city on both sides ------------------------------------------------------------------------------
function etched(W, a0, y0, w, h, upright) { plane('art', W.O(a0, y0, 0.10), W.u, UP, w, h, { side: W.side, uv: (s, t) => { const b = upright ? t : s, c = upright ? s : t; const k = (upright ? h : w) / 3.3; return spot('etched', 0.29 + 0.42 * c, 0.5 + (b - 0.5) * Math.min(1, k)); }, tint: [2.0, 2.3, 2.4] }); }
function mirror(W, a, y, w, h, b, S) {                                           // of cut glass: a wide plate, a border of blue strips, blossoms of glass where they meet
  const x0 = a - w / 2, x1 = a + w / 2, y0 = y - h / 2, y1 = y + h / 2, n = Math.max(1, Math.round(h / (b * 3))), k = Math.max(1, Math.round(w / (b * 3))), o = { side: W.side };
  plane('mirror', W.O(x0, y0, 0.12), W.u, UP, w, h, o); for (let i = 0; i < n; i++) for (const e of [x0 - b, x1]) etched(W, e, y0 + h * i / n, b, h / n, true); for (let i = 0; i < k; i++) for (const e of [y0 - b, y1]) etched(W, x0 + w * i / k, e, w / k, b, false); for (const e of [x0 - b, x1]) for (const f of [y0 - b, y1]) picture('rose', W.O(e, f, 0.10), W.u, UP, b, b, o);
  run('art', W, oblong(x0, y0, x1, y1), true, pf(0.10, 0.08).band('gold').l(0.10, 0.18).band('bead').c(-0.10, 0.18, 0.5, 3).band('gold').l(-0.12, 0.10)); run('art', W, oblong(x0 - b, y0 - b, x1 + b, y1 + b), true, FRAME(0.55));
  for (const e of [x0 - b / 2, x1 + b / 2]) for (const f of [y0 - b / 2, y1 + b / 2, ...(h > 5 ? [y] : [])]) { blossom(basis(W, e, f, 0.18).multiply(xf(0, 0, 0, 0, 1, Math.PI / 2)), 0.42 * Math.min(1.1, b), 'milk', o); for (const g of [0.7, 3.9]) { const M = basis(W, e, f, 0.18).multiply(xf(0, 0, 0, 0, 1, Math.PI / 2)); blade(M, g, [[0.15, 0.06], [0.50, 0.20], [0.92, 0.10]], 0.13, 'sea', o); } }
  shell(W, a, y1 + b + 0.62, 0.30, S || 0.9); for (const e of [-1, 1]) blade(basis(W, a + e * 1.2, y1 + b + 0.35, 0.3).multiply(xf(0, 0, 0, 0, 1, Math.PI / 2)), e > 0 ? 0 : Math.PI, [[0, 0], [0.7, 0.3], [1.3, 0.1]], 0.24, 'sea', o);
}
function console2(W, a, w, d, h, o) {                                            // a marble slab on gilt scrolls
  const S = { side: W.side }, m = basis(W, a, 0, 0); stick('rosso', w, 0.20, d, m.clone().multiply(xf(0, h - 0.10, d / 2)), S); painted('scroll', W.O(a - w / 2 + 0.1, h - 0.82, d - 0.12), W.u, UP, w - 0.2, 0.60, 40, S); stick('gold', w - 0.1, 0.10, d - 0.1, m.clone().multiply(xf(0, h - 0.25, d / 2 - 0.03)), S);
  for (const e of [-1, 1]) { const x = e * (w / 2 - 0.42); lath('gold', [[x, h - 0.3, d - 0.42], [x, h - 1.0, d - 0.16], [x, h * 0.52, d - 0.55], [x, h * 0.26, d - 0.42], [x, 0.10, d - 0.30]], [0.52, 0.30], [0.34, 0.20], m, { across: [1, 0, 0], segs: 9, side: W.side }); lath('gold', [[e * 0.5, h - 0.9, d - 0.2], [e * (w * 0.28), h - 1.15, d - 0.2], [x, h - 1.5, d - 0.28]], [0.22, 0.10], 0.14, m, { across: [0, 1, 0], segs: 6, side: W.side }); geo('things', new THREE.SphereGeometry(0.20, 8, 6), m.clone().multiply(xf(x, 0.18, d - 0.28)), Object.assign({}, S, lump('gold'))); }
  shell(W, a, h - 1.02, d - 0.05, 0.42); lath('gold', [[-w / 2 + 0.5, 0.36, d - 0.45], [0, 0.62, d * 0.45], [w / 2 - 0.5, 0.36, d - 0.45]], 0.24, 0.14, m, { across: [0, 1, 0], segs: 8, side: W.side });
}
const vase = (x, y, z, k, c, c2, o) => { const m = xf(x, y, z, 0, k); blown(pf(0.30, 0).l(0.30, 0.05).c(0.09, 0.14, -0.3, 2).thru([[0.10, 0.22], [0.36, 0.52], [0.42, 0.86], [0.20, 1.28], [0.15, 1.52], [0.30, 1.74]], 2).l(0.27, 1.74).l(0.12, 1.50), 12, m, c, o); for (const e of [0, Math.PI]) rod([[0.36, 0.92, 0], [0.62, 1.10, 0], [0.56, 1.42, 0], [0.20, 1.52, 0]], 0.045, m.clone().multiply(xf(0, 0, 0, e + 0.6)), c2, Object.assign({ segs: 7, radial: 4 }, o)); };
mirror(WEST, 0, 10.6, 5.2, 6.8, 1.10, 1.0); console2(WEST, 0, 6.8, 2.1, 4.1); painting(WEST, 'bank', -12.0, 10.8, 8.6, 5.38, 0.95); painting(WEST, 'lagoon', 10.4, 10.8, 7.4, 4.63, 0.95);
{ const y = FL + 4.1, x = -WX + 1.1, S = { side: 'w' }; vase(x, y, -2.5, 1.15, 'blue', 'milk', S); vase(x, y, 2.5, 1.15, 'rose', 'clear', S); use(at('vparts/face.part'), xf(x + 0.25, y + 1.42, 0, Math.PI / 2, 0.80, -0.10), S); lath('gold', [[-0.5, 0.05, 0], [0, 0.4, 0], [0.2, 1.3, 0]], 0.3, 0.08, xf(x - 0.2, y, 0), { across: [0, 0, 1], segs: 5, side: 'w' }); }
for (const [W, a, w] of [[WEST, -12.0, 5.4], [WEST, 10.4, 5.0]]) console2(W, a, w, 1.7, 3.9);
{ const y = FL + 3.9, S = { side: 'w' }; for (const [z, k, c, d] of [[12.0, 1.35, 'amber', 'sea'], [-10.4, 1.35, 'sea', 'milk']]) vase(-WX + 0.95, y, z, k, c, d, S); }

// ---- east: a fire of logs in a hearth of white marble, the bridge above it --------------------------------------------------------------------------------------------
{
  const W = EAST, S = { side: 'e' }, ow = 2.35, oh = 4.2, hw = 4.6, top = 6.6, D = 2.0, q = of('soot', 0.35), Q = deeper(W, 0.55), dark = (o, u, v, w, h) => plane('things', o, u, v, w, h, Object.assign({ uv: (s, t) => q(s * w, t * h) }, S));
  flat('stone', outline([[-hw, 0], [-ow, 0], [-ow, oh], [ow, oh], [ow, 0], [hw, 0], [hw, top], [-hw, top]]), Q.O(0, 0), W.u, UP, Object.assign({ k: 1.2 }, MB, S)); for (const e of [-1, 1]) plane('stone', W.O(e * hw, 0, e > 0 ? 0.55 : 0), W.n.map((v) => v * (e > 0 ? -1 : 1)), UP, 0.55, top, Object.assign({}, MB, S)); silk(W, -hw, hw, top - 0.15, YS);
  dark(W.O(-ow, 0, -D), W.u, UP, 2 * ow, oh); dark(W.O(-ow, 0, 0.25), W.n.map((v) => -v), UP, D + 0.55, oh); dark(W.O(ow, 0, -D - 0.30), W.n, UP, D + 0.55, oh); dark(W.O(-ow, 0.03, 0.55), W.u, W.n.map((v) => -v), 2 * ow, D + 0.55); dark(W.O(-ow, oh, -D - 0.30), W.u, W.n, 2 * ow, D + 0.55);
  run('stone', Q, [[-ow, 0], [-ow, oh], [ow, oh], [ow, 0]], false, pf(0.62, 0).l(0.62, 0.16).c(0.42, 0.26, 0.3, 3).l(0.34, 0.16).c(0.06, 0.20, 0.4, 3).l(0, 0.06).l(0, -0.3), MB); run('art', Q, [[-ow - 0.70, 0], [-ow - 0.70, oh + 0.70], [ow + 0.70, oh + 0.70], [ow + 0.70, 0]], false, pf(0.08, 0).band('rope').c(-0.08, 0.08, 0.4, 3).l(-0.09, 0), {});
  for (const e of [-1, 1]) { const m = basis(Q, e * 3.85, 0, 0.42); stick('marble', 1.25, 0.6, 1.0, m.clone().multiply(xf(0, 0.3, 0)), S); turn('stone', pf(0.42, 0.6).c(0.42, 0.85, 0.4, 3).l(0.32, 0.95).thru([[0.36, 2.2], [0.30, 3.9]], 3).c(0.34, 4.05, 0.4, 2), 16, m, Object.assign({ uv: (t, r) => [t * 0.5, r.d / 6] }, S)); for (let i = 0; i < 3; i++) { const g = i / 3 * TAU; pipe('gold', Array.from({ length: 11 }, (_, j) => { const t = j / 10, r = 0.40 - 0.04 * t; return [Math.cos(g + t * 5.2) * r, 1.0 + t * 2.9, Math.sin(g + t * 5.2) * r]; }), 0.05, m, { segs: 20, radial: 4, side: 'e' }); } for (let i = 0; i < 8; i++) curled(m.clone().multiply(xf(0, 4.0, 0)), i % 2 ? 0.85 : 0.65, 0.30, i % 2 ? 0.72 : 0.55, 0.17, i / 8 * TAU, S); stick('marble', 1.35, 0.24, 1.1, m.clone().multiply(xf(0, 4.95, 0)), S); }
  painted('scroll', Q.O(-hw + 0.1, 5.12, 0.92), W.u, UP, 2 * hw - 0.2, 0.92, 0, S); for (const e of [-1, 1]) plane('stone', Q.O(e * (hw - 0.1), 5.07, e > 0 ? 0.92 : 0), W.n.map((v) => v * (e > 0 ? -1 : 1)), UP, 0.92, 1.05, Object.assign({}, MB, S)); plane('stone', Q.O(-hw + 0.1, 5.07, 0), W.u, W.n, 2 * hw - 0.2, 0.94, Object.assign({}, MB, S));
  sweep('stone', [[WX - 0.55, -hw + 0.1], [WX - 0.55 - 0.94, -hw + 0.1], [WX - 0.55 - 0.94, hw - 0.1], [WX - 0.55, hw - 0.1]], false, pf(0, 6.02).l(0.10, 6.04).c(0.34, 6.26, 0.25, 3).l(0.44, 6.28).l(0.44, 6.48).c(0.36, 6.56, 0.4, 2).l(-1.6, 6.56), FLOORP(FL), Object.assign({ vert: true, every: 2 }, MB, S));
  shell(Q, 0, 5.62, 0.98, 0.52); painting(W, 'bridge', 0, 11.6, 9.0, 5.62, 1.0);
  const fx = WX - 0.1, log = (y, z0, x0, z1, x1, r, k) => { pipe('walnut', [[x0, FL + y, z0], [(x0 + x1) / 2, FL + y + 0.04, (z0 + z1) / 2], [x1, FL + y + k, z1]], [r, r * 0.9], null, { segs: 3, radial: 8, side: 'e', tint: [0.75, 0.6, 0.5] }); }; log(0.62, -1.7, fx + 0.35, 1.7, fx + 0.45, 0.24, 0.05); log(0.66, -1.5, fx + 1.05, 1.6, fx + 0.95, 0.27, 0); log(1.05, -1.4, fx + 0.65, 1.3, fx + 0.85, 0.20, 0.12); log(1.30, -0.9, fx + 0.55, 0.9, fx + 0.95, 0.15, 0.25);
  for (const e of [-1, 1]) { made('brass', pf(0.34, 0).c(0.24, 0.18, 0.3, 2).thru([[0.10, 0.45], [0.20, 0.85], [0.08, 1.15]], 2).c(0.08, 1.62, 0.55, 5).c(0, 1.80, 0.3, 2), 12, xf(WX - 0.75, FL, e * 1.35), S); stick('iron', 1.9, 0.12, 0.12, xf(fx + 0.55, FL + 0.38, e * 1.15), S); }
  fires.push({ at: [fx + 0.62, FL + 0.70, 0], w: 3.1, h: 2.7, n: 4, round: 1 }); lit(fx + 0.35, FL + 0.95, -1.2, [31, 13.2, 4.1], [0, 0, 2.4], [0, 1.7, 0]);
  for (const [z, k, c, d] of [[-3.3, 1.0, 'blue', 'clear'], [3.4, 1.05, 'rose', 'milk']]) vase(WX - 1.0, FL + 6.56, z, k, c, d, S); clock(xf(WX - 1.05, FL + 6.56, 0, -Math.PI / 2), S);
}
function clock(m, S) {                                                          // a gilt clock on the shelf
  const M = (x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r)); stick('ebony', 1.7, 0.18, 0.8, M(0, 0.09, 0), S); stick('gold', 1.35, 0.14, 0.62, M(0, 0.25, 0), S); for (const e of [-1, 1]) lath('gold', [[e * 0.55, 0.32, 0], [e * 0.72, 0.62, 0], [e * 0.44, 0.95, 0], [e * 0.52, 1.35, 0]], [0.30, 0.20], 0.24, m, { across: [0, 0, 1], segs: 7, side: S.side }); made('gold', pf(0.52, -0.22).l(0.56, -0.12).c(0.56, 0.16, 0.3, 3).l(0.46, 0.20).l(0.44, 0.13).l(0, 0.13), 20, M(0, 1.18, 0, 0, 1, Math.PI / 2), S); geo('things', new THREE.CircleGeometry(0.43, 20), M(0, 1.18, 0.145), Object.assign({}, S, lump('ivory', [1.3, 1.25, 1.1]))); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; stick('ebony', 0.035, i % 3 ? 0.07 : 0.12, 0.01, M(Math.sin(a) * 0.35, 1.18 + Math.cos(a) * 0.35, 0.155, 0, 1, 0, -a), S); } stick('ebony', 0.045, 0.24, 0.01, M(0.07, 1.27, 0.162, 0, 1, 0, -0.7), S); stick('ebony', 0.03, 0.34, 0.01, M(-0.10, 1.31, 0.166, 0, 1, 0, 0.7), S); use(at('vparts/cockle.part'), M(0, 1.92, 0.05, 0, 0.26), S);
}
for (const e of [-1, 1]) { mirror(EAST, e * 11.4, 10.4, 2.7, 6.6, 0.78, 0.68); console2(EAST, e * 11.4, 4.6, 1.7, 3.9); vase(WX - 0.95, FL + 3.9, e * 11.4, 1.3, e > 0 ? 'milk' : 'ruby', e > 0 ? 'rose' : 'amber', { side: 'e' }); }

// ---- south: the doors, a virginal, an armillary sphere, chairs ------------------------------------------------------------------------------------------------------------------
{
  const W = SOUTH, S = { side: 's' }, dw = 3.5, dh = 7.5; silk(W, -5, 5, 8.6, YS); for (const e of [-1, 1]) { picture('pilaster', W.O(e * 4.62 - 0.38, 0.5, 0.04), W.u, UP, 0.76, 8.1, Object.assign({ k: 1 }, S)); }
  for (const e of [0, 1]) picture('door', W.O(-dw + e * dw, 0, -0.02), W.u, UP, dw, dh + 0.12, Object.assign({ k: 1 }, S)); plane('stone', W.O(-5, 0, 0.0), W.u, UP, 5 - dw - 0.0, 8.6, Object.assign({}, MB, S)); plane('stone', W.O(dw, 0, 0.0), W.u, UP, 5 - dw, 8.6, Object.assign({}, MB, S)); plane('stone', W.O(-dw, dh + 0.1, 0), W.u, UP, 2 * dw, 1.0, Object.assign({}, MB, S));
  run('art', W, [[-dw, 0], [-dw, dh + 0.1], [dw, dh + 0.1], [dw, 0]], false, FRAME(0.62)); run('art', W, [[0, 0], [0, dh + 0.1]], false, pf(0.10, 0).band('gold').l(0.10, 0.10).band('rope').c(-0.10, 0.10, 0.4, 3).band('gold').l(-0.10, 0), {}); painted('scroll', W.O(-5.0, 8.55, 0.30), W.u, UP, 10, 0.95, 0, S);
  sweep('art', [[5.05, SZ], [5.05, SZ - 0.32], [-5.05, SZ - 0.32], [-5.05, SZ]], false, pf(0, FL + 9.45).band('gold').l(0.10, FL + 9.48).band('egg').c(0.46, FL + 9.82, -0.2, 3).band('gold').l(0.56, FL + 9.86).l(0.56, FL + 10.05).l(-0.4, FL + 10.05), FLOORP(0), { vert: true, every: 2, side: 's' }); shell(W, 0, 11.0, 0.45, 1.15);
  for (const e of [-1, 1]) for (const h of [2.2, 5.4]) made('gold', pf(0.10, 0).l(0.07, 0.16).c(0.07, 0.42, 0.55, 4), 8, basis(W, e * 0.42, h, 0).multiply(xf(0, 0, 0, 0, 1, Math.PI / 2)), S);
}
function chair(x, z, ry) {                                                      // gilt and carved, crimson velvet
  const m = xf(x, FL, z, ry), M = (a, b, c, ...r) => m.clone().multiply(xf(a, b, c, ...r));
  sheet('velvet', (s, t) => { const X = s * 2 - 1, Z = t * 2 - 1; return new THREE.Vector3(X * 1.42, 2.36 + 0.34 * Math.sqrt(Math.max(0, (1 - X ** 6) * (1 - Z ** 6))), -Z * 1.30).applyMatrix4(m).toArray(); }, 8, 8, 2.8, 2.6, { k: 1, uv: (s, t) => [s * 2.8 / VM[0], t * 2.6 / VM[1]] });
  sheet('velvet', (s, t) => { const X = s * 2 - 1, Y = t * 2 - 1; return new THREE.Vector3(X * 1.16, 4.75 + Y * 1.35, -1.16 - 0.10 * Y + 0.24 * Math.sqrt(Math.max(0, (1 - X ** 6) * (1 - Y ** 6)))).applyMatrix4(m).toArray(); }, 6, 6, 2.3, 2.7, { k: 1, uv: (s, t) => [0.15 + s * 2.3 / VM[0], 0.1 + t * 2.7 / VM[1]] }); plane('velvet', new THREE.Vector3(1.2, 3.35, -1.26).applyMatrix4(m).toArray(), new THREE.Vector3(-1, 0, 0).transformDirection(m).toArray(), UP, 2.4, 2.8, { uv: (s, t) => [s * 0.7, t * 0.65] });
  for (const e of [-1, 1]) { lath('gold', [[e * 1.36, 2.3, 1.22], [e * 1.50, 1.75, 1.36], [e * 1.26, 0.85, 1.20], [e * 1.44, 0.06, 1.42]], [0.34, 0.20], [0.30, 0.18], m, { across: [1, 0, 0], segs: 7 }); lath('gold', [[e * 1.34, 0.05, -1.62], [e * 1.30, 1.4, -1.24], [e * 1.30, 3.2, -1.18], [e * 1.30, 5.0, -1.24], [e * 1.10, 6.25, -1.38]], [0.24, 0.20], 0.22, m, { across: [1, 0, 0], segs: 8 }); lath('gold', [[e * 1.32, 4.15, -1.18], [e * 1.58, 4.20, -0.2], [e * 1.62, 3.95, 0.8], [e * 1.60, 3.62, 1.28]], [0.26, 0.34], 0.14, m, { across: [1, 0, 0], segs: 7 }); lath('gold', [[e * 1.60, 3.62, 1.26], [e * 1.66, 3.1, 1.34], [e * 1.46, 2.4, 0.95]], [0.24, 0.18], 0.16, m, { across: [1, 0, 0], segs: 5 }); }
  stick('gold', 2.7, 0.30, 0.16, M(0, 2.24, 1.26)); stick('gold', 0.16, 0.30, 2.5, M(1.40, 2.24, 0)); stick('gold', 0.16, 0.30, 2.5, M(-1.40, 2.24, 0)); stick('gold', 2.5, 0.22, 0.18, M(0, 3.32, -1.2)); stick('gold', 2.4, 0.26, 0.18, M(0, 6.18, -1.36)); use(at('vparts/cockle.part'), M(0, 6.55, -1.22, 0, 0.46), {}); lath('gold', [[-1.35, 0.55, 1.15], [0, 0.95, 0], [1.35, 0.55, -1.25]], 0.16, 0.12, m, { across: [0, 1, 0], segs: 5 }); lath('gold', [[1.35, 0.55, 1.15], [0, 0.95, 0], [-1.35, 0.55, -1.25]], 0.16, 0.12, m, { across: [0, 1, 0], segs: 5 });
}
chair(-18.6, 5.4, 1.35); chair(18.9, -6.4, -1.35); chair(18.9, 6.4, -1.75); chair(8.2, 19.6, Math.PI + 0.1);
{                                                                               // the virginal: a long case on gilt scrolls, its lid open to a painting
  const m = xf(-12.6, FL, 18.6, Math.PI - 0.0), S = { side: 's' }, M = (x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r)), P = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray(), D = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(m).toArray(), w = 7.4, h = 0.95, y = 3.55, d = 2.5;
  picture('strap', P(-w / 2, y, d / 2), D(1, 0, 0), UP, w * 0.22, h, S); picture('strap', P(w * 0.28, y, d / 2), D(1, 0, 0), UP, w * 0.22, h, S); for (const e of [-1, 1]) picture('strap', P(e * w / 2, y, e * d / 2), D(0, 0, -e), UP, d, h, S); plane('things', P(-w / 2, y + h - 0.12, d / 2), D(1, 0, 0), D(0, 0, -1), w, d, Object.assign({ uv: of('cream', 0.4), tint: [0.8, 0.7, 0.5] }, S));
  const kw = w * 0.56; picture('keys', P(-kw / 2, y + 0.34, d / 2 + 0.62), D(1, 0, 0), D(0, 0, -1), kw, 0.95, S); stick('walnut', kw + 0.3, 0.30, 1.0, M(0, y + 0.16, d / 2 + 0.16), S); plane('things', P(-kw / 2, y + 0.34, d / 2 - 0.32), D(1, 0, 0), UP, kw, 0.60, Object.assign({ uv: of('gold', 0.4) }, S)); for (const e of [-1, 1]) stick('walnut', 0.16, 0.62, 1.0, M(e * (kw / 2 + 0.08), y + 0.42, d / 2 + 0.16), S);
  const lid = (e) => { const f = (s, t) => P(-w / 2 + w * s, y + h + t * 2.45 * 0.97, -d / 2 - t * 2.45 * 0.26 - (e ? 0.07 : 0)); sheet('art', e ? (s, t) => f(1 - s, t) : f, 1, 1, w, 2.45, Object.assign({ uv: (s, t) => spot('lid', s, 0.18 + 0.64 * t) }, S)); }; lid(0); lid(1); for (const [a, b, c] of [[w, 0.10, 2.5], [w, 0.10, 0]]) stick('gold', a + 0.1, b, 0.14, M(0, y + h + c, -d / 2 - c * 0.26), S); for (const e of [-1, 1]) lath('gold', [[e * w / 2, y + h, -d / 2], [e * w / 2, y + h + 2.45, -d / 2 - 0.64]], 0.14, 0.10, m, { across: [0, 0, 1], segs: 1, side: 's' });
  for (const [px, pz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) lath('gold', [[px * (w / 2 - 0.35), y, pz * (d / 2 - 0.25)], [px * (w / 2 - 0.05), y - 0.7, pz * (d / 2 - 0.05)], [px * (w / 2 - 0.75), 1.3, pz * (d / 2 - 0.35)], [px * (w / 2 - 0.35), 0.06, pz * (d / 2 - 0.05)]], [0.50, 0.24], [0.40, 0.20], m, { across: [0, 0, 1], segs: 8, side: 's' }); stick('gold', w - 0.2, 0.22, d - 0.2, M(0, y - 0.11, 0), S);
  const ms = M(0, y + h + 0.75, -0.25, 0, 1, -0.35); stick('gold', 2.3, 1.55, 0.06, ms, S); for (const e of [-1, 1]) { const q = ms.clone().multiply(xf(e * 0.50, 0.02, 0.045)); geo('art', (() => { const g = new THREE.PlaneGeometry(0.96, 1.36), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, ...spot(e < 0 ? 'music' : 'sheet', U.getX(i), U.getY(i))); return g; })(), q, S); }
  { const s = xf(-12.6, FL, 14.7), T = (x, y2, z, ...r) => s.clone().multiply(xf(x, y2, z, ...r)); sheet('velvet', (a, t) => { const X = a * 2 - 1, Z = t * 2 - 1; return new THREE.Vector3(X * 1.3, 2.05 + 0.28 * Math.sqrt(Math.max(0, (1 - X ** 6) * (1 - Z ** 6))), -Z * 0.95).applyMatrix4(s).toArray(); }, 8, 6, 2.6, 1.9, { side: 's', uv: (a, t) => [a * 0.75, t * 0.45] }); stick('gold', 2.6, 0.26, 1.9, T(0, 1.94, 0), S); for (const [px, pz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) lath('gold', [[px * 1.1, 1.85, pz * 0.78], [px * 1.28, 1.35, pz * 0.92], [px * 1.0, 0.6, pz * 0.72], [px * 1.2, 0.05, pz * 0.88]], [0.28, 0.16], 0.22, s, { across: [1, 0, 0], segs: 6, side: 's' }); }
}
{                                                                               // the heavens in gilt rings
  const x = 14.6, z = 15.4, y = 0.55, S = { side: 's' }, m = xf(x, y, z, 0.5), ring = (r, w, t, a, b, f) => { const q = m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(a, b, 0.35))), P = pf(r, -w / 2).l(r + t, -w / 2).l(r + t, w / 2).l(r, w / 2).l(r, -w / 2); made(f || 'gold', P, 36, q, S); };
  ring(1.98, 0.16, 0.08, 0, 0); ring(1.94, 0.12, 0.07, Math.PI / 2, 0); ring(1.94, 0.12, 0.07, Math.PI / 2, Math.PI / 2); ring(1.72, 0.42, 0.05, 0.41, 0, 'brass'); ring(1.80, 0.10, 0.06, 0, 0.001, 'silver'); geo('things', new THREE.SphereGeometry(0.42, 16, 12), m, Object.assign({}, S, lump('navy', [1.6, 1.6, 1.8]))); pipe('gold', [[-0.75, -1.95, 0], [0, 0, 0], [0.75, 1.95, 0]], 0.04, m, { segs: 1, radial: 5, side: 's' });
  made('gold', pf(2.28, -0.12).l(2.62, -0.10).l(2.62, 0.08).l(2.28, 0.10).l(2.28, -0.12), 40, xf(x, y, z), S); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; lath('walnut', [[Math.cos(a) * 2.45, -0.1, Math.sin(a) * 2.45], [Math.cos(a) * 2.2, -1.5, Math.sin(a) * 2.2], [Math.cos(a) * 0.5, -2.6, Math.sin(a) * 0.5]], [0.20, 0.34], 0.20, xf(x, y, z), { across: [-Math.sin(a), 0, Math.cos(a)], segs: 7, side: 's' }); lath('gold', [[Math.cos(a) * 0.3, -4.0, Math.sin(a) * 0.3], [Math.cos(a) * 1.0, -4.35, Math.sin(a) * 1.0], [Math.cos(a) * 1.6, -5.08, Math.sin(a) * 1.6]], [0.40, 0.30], 0.26, xf(x, y, z), { across: [-Math.sin(a), 0, Math.cos(a)], segs: 6, side: 's' }); }
  made('walnut', pf(0.40, -4.45).c(0.52, -4.10, 0.3, 3).thru([[0.24, -3.5], [0.44, -3.0], [0.30, -2.55]], 3).l(0.55, -2.40).l(0, -2.40), 14, xf(x, y, z), S);
}

// ---- the table: four leaves of dark red marble with stones let in, a gilt edge, scrolls and shells under it ---------------------------------------------------------------------------------------
{
  const { reach, c, r } = TABLE, a0 = Math.atan2(-c, Math.sqrt(r * r - c * c)), a1 = Math.PI / 2 - a0, n = 40, arc = (q, k) => Array.from({ length: n + 1 }, (_, i) => { const a = a1 + (a0 - a1) * i / n, x = c + (q || r) * Math.cos(a), z = c + (q || r) * Math.sin(a); return [k ? z : x, k ? x : z]; }), e0 = Math.sqrt(r * r - c * c) + c;
  for (const sx of [1, -1]) for (const sz of [1, -1]) { const k = sx * sz > 0, A = arc(); A[0] = [0, e0]; A[n] = [e0, 0]; const S = outline([[0, 0], ...A]); flat('table', S, [0, TOP, 0], k ? [0, 0, sz] : [sx, 0, 0], k ? [sx, 0, 0] : [0, 0, sz], { k: 1.0, uv: (x, y) => [(k ? y : x) / reach, 1 - (k ? x : y) / reach] }); }
  const loop = []; for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const A = arc().map(([x, z]) => [Math.max(0, x) * sx, Math.max(0, z) * sz]); if (sx * sz < 0) A.reverse(); A.pop(); loop.push(...A); }
  sweep('art', loop, true, pf(-0.02, TOP).band('gold').l(0.06, TOP + 0.02).band('rope').c(0.24, TOP - 0.14, 0.3, 3).band('gold').l(0.20, TOP - 0.18).band('egg').c(0.02, TOP - 0.50, 0.25, 3).band('gold').l(-0.24, TOP - 0.56), FLOORP(0), { vert: true, smooth: true });
  part('under'); sweep('art', loop, true, pf(-0.30, TOP - 0.54).band('scroll').l(-0.36, TOP - 1.16).band('gold').c(-0.52, TOP - 1.28, -0.3, 2).l(-1.6, TOP - 1.28), FLOORP(0), { vert: true, smooth: true });
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    const o = [sx * 0.7071, sz * 0.7071], p = (q, y) => [o[0] * q, y, o[1] * q], T = { across: [-o[1], 0, o[0]], segs: 12 }; lath('gold', [p(8.0, TOP - 1.2), p(9.1, TOP - 1.7), p(8.3, TOP - 2.6), p(6.0, TOP - 3.0), p(5.3, TOP - 3.5), p(6.6, FL + 0.12)], [0.95, 0.60], [0.55, 0.40], null, T); lath('gold', [p(6.2, TOP - 3.0), p(4.6, TOP - 2.5), p(3.0, TOP - 2.9), p(1.4, FL + 0.7)], [0.50, 0.75], [0.36, 0.50], null, Object.assign({}, T, { segs: 9 })); made('gold', pf(0, -0.3).c(0.42, -0.1, 0.3, 3).c(0.42, 0.16, 0.4, 3).c(0, 0.3, 0.3, 3), 10, xf(...p(6.6, FL + 0.30))); use(at('vparts/cockle.part'), xf(...p(9.0, TOP - 1.65), Math.atan2(o[0], o[1]), 0.62, 0.15), {}); for (const e of [-1, 1]) lath('gold', [p(8.6, TOP - 1.3), [o[0] * 7.6 - o[1] * e * 1.4, TOP - 1.75, o[1] * 7.6 + o[0] * e * 1.4], [o[0] * 6.9 - o[1] * e * 2.6, TOP - 1.35, o[1] * 6.9 + o[0] * e * 2.6]], [0.30, 0.12], 0.16, null, { across: [0, 1, 0], segs: 6 });
  }
  made('gold', pf(1.9, 0).l(1.9, 0.22).c(1.2, 0.55, -0.2, 4).thru([[0.72, 1.0], [1.05, 1.7], [0.66, 2.3], [1.30, 2.9]], 4), 20, xf(0, FL, 0), { k: 0.4 }); part(''); cbox('ghost', 9.9, 0.44, 9.9, [0, TOP + 0.22, 0], { skip: 'b' });
}
// near on the left a tall goblet and a jug, on the right a mask on its stand; behind them candles and a gondola
{
  const T = TOP, G = (x, z, k, c, c2, c3) => { const m = xf(x, T, z, 0.4, k); blown(pf(0.52, 0).l(0.53, 0.04).c(0.08, 0.16, -0.25, 3).l(0.06, 0.24), 22, m, c); blown(pf(0.06, 0.22).c(0.06, 0.44, 0.55, 4).c(0.05, 0.62, 0.45, 3), 12, m, 'amber'); for (const e of [0, Math.PI]) { const q = m.clone().multiply(xf(0, 0, 0, e)); rod([[0.05, 0.56, 0], [0.30, 0.66, 0], [0.40, 0.92, 0.03], [0.24, 1.10, 0], [0.10, 0.98, -0.03], [0.18, 0.86, 0]], 0.045, q, c2, { segs: 14, radial: 6, radiusAt: (t) => 1.2 - 0.6 * t }); blossom(q.clone().multiply(xf(0.42, 0.94, 0, 0, 1, 0, -1.4)), 0.13, 'rose'); } rod([[0, 0.60, 0], [0, 1.22, 0]], 0.05, m, c3, { segs: 2, radial: 7 }); blown(pf(0.05, 1.18).c(0.05, 1.32, 0.5, 3).thru([[0.30, 1.44], [0.50, 1.78], [0.52, 2.10], [0.60, 2.36]], 4).l(0.565, 2.36).thru([[0.48, 2.06], [0.44, 1.78], [0.2, 1.52], [0, 1.48]], 3), 24, m, c); blown(pf(0.615, 2.30).c(0.62, 2.38, 0.4, 2).l(0.56, 2.38), 24, m, 'amber'); };
  G(-8.15, 4.35, 0.98, 'ruby', 'sea', 'amber'); G(-6.55, 6.6, 0.72, 'sea', 'amber', 'milk');
  { const m = xf(-9.35, T, 5.9, 0.9, 1.0); blown(pf(0.42, 0).l(0.44, 0.06).c(0.16, 0.18, -0.3, 2).thru([[0.55, 0.52], [0.66, 0.92], [0.42, 1.42], [0.20, 1.78], [0.20, 2.02], [0.36, 2.30]], 4).l(0.33, 2.30).l(0.16, 2.0), 22, m, 'blue'); rod([[0.22, 1.95, 0], [0.62, 2.02, 0], [0.86, 1.60, 0], [0.62, 1.10, 0]], 0.06, m, 'amber', { segs: 12, radial: 6 }); for (const h of [1.5, 1.62]) blown(pf(0.40 - (h - 1.5) * 1.1, h).c(0.40 - (h - 1.5) * 1.1, h + 0.07, 0.5, 2), 20, m, 'milk'); }
  // the mask, its stand and plumes
  { const m = xf(7.75, T, 4.95, -0.42); made('gold', pf(0.72, 0).l(0.72, 0.08).c(0.46, 0.20, -0.2, 3).c(0.12, 0.34, -0.3, 3).thru([[0.09, 0.60], [0.15, 0.85], [0.07, 1.05]], 2).l(0.05, 1.5), 20, m); use(at('vparts/mask.part'), m.clone().multiply(xf(0, 1.55, 0.16, 0, 0.92, -0.08)), {});
    const plume = (a, len, bend, stuff, tint, z) => {                               // a feather: a quill with thin barbs on both sides, its tip curling over
      const C = through([[Math.sin(a) * 0.30, 1.92, z], [Math.sin(a) * (0.40 + 0.34 * len), 1.95 + 0.70 * len, z - 0.06], [Math.sin(a) * (0.50 + 0.74 * len) + bend * 0.12, 1.95 + 1.24 * len, z - 0.02], [Math.sin(a) * (0.60 + 0.98 * len) + bend * 0.50, 1.95 + 1.34 * len, z + 0.16], [Math.sin(a) * (0.64 + 1.06 * len) + bend * 0.80, 1.95 + 1.10 * len, z + 0.30]]), q = of(stuff, 0.5), n = 76, pos = [], nor = [], uv = [], idx = [], rr = rng(3 + Math.round(a * 9));
      for (let i = 0; i < n; i++) for (const e of [-1, 1]) { const t = 0.05 + 0.95 * i / (n - 1), p = C.p(t), d = C.d(t), g = new THREE.Vector3(-d[1], d[0], 0).normalize().multiplyScalar(e), w = 0.44 * len ** 0.5 * Math.sin(Math.PI * Math.min(0.88, 0.20 + 0.68 * t)) * (0.80 + 0.4 * rr()), f = 0.62 + 0.3 * rr(), h = 0.021 + 0.010 * rr(), B = (u, side, drop) => [p[0] + g.x * w * u + d[0] * (w * f * u + side * h), p[1] + g.y * w * u + d[1] * (w * f * u + side * h) - 0.16 * w * drop, p[2] + d[2] * w * f * u + 0.10 * w * Math.sin(u * 2.2) + 0.03 * (rr() - 0.5)], k = pos.length / 3; pos.push(...B(0, -1.2, 0), ...B(0, 1.2, 0), ...B(0.62, -1, 0.3), ...B(0.62, 1, 0.3), ...B(1, 0, 1.3)); for (let j = 0; j < 5; j++) { nor.push(g.x * 0.35, 0.3, 0.88); uv.push(...q(t + 0.02 * j, 0.2 + 0.1 * j * e)); } idx.push(...(e > 0 ? [k, k + 1, k + 2, k + 2, k + 1, k + 3, k + 2, k + 3, k + 4] : [k, k + 2, k + 1, k + 2, k + 3, k + 1, k + 2, k + 4, k + 3])); }
      put('leaf', pos, nor, uv, idx, m, { tint }); pipe('ivory', Array.from({ length: 7 }, (_, i) => C.p(i / 6)), [0.030, 0.010], m, { segs: 10, radial: 4, tint });
    };
    [[0, 1.30, 0.6, 'ivory', [1.35, 1.32, 1.25], -0.02], [-0.55, 1.12, -0.6, 'crimson', [2.2, 1.6, 1.6], -0.08], [0.55, 1.12, 0.7, 'crimson', [2.2, 1.6, 1.6], -0.08], [-1.05, 0.90, -0.9, 'ivory', [1.45, 0.80, 0.16], -0.14], [1.05, 0.90, 0.9, 'ivory', [1.45, 0.80, 0.16], -0.14]].forEach((v) => plume(...v)); }
  { const m = xf(6.35, T, 6.75, 0.5); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.20; sheet('art', (s, t) => { const g = a + (s - 0.5) * 0.21, q = 0.35 + 1.25 * t; return new THREE.Vector3(Math.sin(g) * q, 0.05 + (i % 2 ? s : 1 - s) * 0.05 * t, -Math.cos(g) * q + 0.8).applyMatrix4(m).toArray(); }, 1, 1, 1, 1, { vert: true, uv: (s, t) => { const g = a + (s - 0.5) * 0.21, q = 0.35 + 1.25 * t; return spot('cards', 0.5 + Math.sin(g) * q * 0.30, Math.cos(g) * q * 0.58); } }); } for (let i = 0; i < 10; i++) { const a = (i - 4.5) * 0.20; lath('gold', [[Math.sin(a) * 0.05, 0.03, 0.8 - Math.cos(a) * 0.05], [Math.sin(a) * 1.58, 0.05, 0.8 - Math.cos(a) * 1.58]], [0.05, 0.04], 0.03, m, { across: [Math.cos(a), 0, Math.sin(a)], segs: 1 }); } }
  // five candles on a stem of gilt bronze
  { const m = xf(-7.9, T, -4.7, 0.35), v = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r]; made('gold', pf(0.92, 0).l(0.92, 0.10).c(0.70, 0.26, 0.3, 3).c(0.24, 0.56, -0.3, 4).thru([[0.16, 0.80], [0.32, 1.10], [0.14, 1.42], [0.12, 1.80], [0.26, 2.05], [0.12, 2.35]], 4).c(0.16, 2.62, 0.4, 2), 24, m); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; lath('gold', [v(a, 0.10, 1.80), v(a, 0.55, 1.45), v(a, 1.05, 1.62), v(a, 1.12, 2.05)], [0.14, 0.12], 0.14, m, { across: [-Math.sin(a), 0, Math.cos(a)], segs: 9 }); lath('gold', [v(a, 0.42, 1.52), v(a, 0.62, 1.88), v(a, 0.40, 1.98), v(a, 0.36, 1.80)], [0.08, 0.06], 0.09, m, { across: [-Math.sin(a), 0, Math.cos(a)], segs: 6 }); curled(m.clone().multiply(xf(0, 0.12, 0)), 0.5, 0.35, 0.72, 0.18, a + 0.78, {}); const p = new THREE.Vector3(...v(a, 1.12, 2.05)).applyMatrix4(m); made('gold', pf(0.05, -0.06).c(0.27, 0.06, -0.3, 3).l(0.24, 0.09).l(0.12, 0.06).l(0.12, 0.24).l(0, 0.24), 12, xf(p.x, p.y, p.z)); candle(p.x, p.y + 0.20, p.z, 0.92); } const p = new THREE.Vector3(0, 2.62, 0).applyMatrix4(m); made('gold', pf(0.05, -0.06).c(0.29, 0.06, -0.3, 3).l(0.26, 0.09).l(0.12, 0.06).l(0.12, 0.24).l(0, 0.24), 12, xf(p.x, p.y, p.z)); candle(p.x, p.y + 0.20, p.z, 1.05); }
  { const m = xf(8.1, T, -4.9, -0.32); stick('ebony', 3.0, 0.16, 0.95, m.clone().multiply(xf(0, 0.08, 0)), {}); stick('gold', 2.86, 0.05, 0.82, m.clone().multiply(xf(0, 0.185, 0)), {}); for (const e of [-0.7, 0.7]) lath('gold', [[e, 0.2, -0.2], [e, 0.44, 0], [e, 0.2, 0.2]], 0.10, 0.06, m, { across: [1, 0, 0], segs: 4 }); use(at('vparts/model.part'), m.clone().multiply(xf(0, 0.44, 0, Math.PI / 2, 0.31)), { tint: [1.7, 1.6, 1.6] }); }
}

// ---- gondolas on the water ------------------------------------------------------------------------------------------------------------------------------------
{
  const boat = (name, from, to, time, start, lamp, shape = 'gondola') => { const y = Math.atan2(from[0] - to[0], from[1] - to[1]), p = [from[0], WATER, from[1]]; part(name); use(at(`vparts/${shape}.part`), xf(...p, y), {}); const l = new THREE.Vector3(...lamp).applyMatrix4(xf(...p, y)); flames.push([l.x, l.y, l.z, name, 1, 2.6]); part(''); pivots[name] = p; moves.push({ part: name, from: p, to: [to[0], WATER, to[1]], time, at: start, rock: 0.010, bob: 0.25, mirror: true }); };
  boat('coming', [44, -560], [8, -44], 120, 0.40, [0, 6.2, -9]); boat('going', [-14, -60], [-52, -570], 130, 0.46, [0, 6.2, -9]); boat('resting', [-108, -246], [-76, -254], 400, 0.4, [0, 6.2, -9], 'distant');
}

// ---- for the game -------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('vs/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`vs/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 84 }); two('art', 'n', { tile: 1, sharp: 8, q: 76, wide: 1024 }); two('art', 'r', { tile: 1, q: 78, wide: 1024 });
for (const n of ['damask', 'velvet']) { colour(n, { tile: 1, sharp: 8, q: 80 }); two(n, 'n', { tile: 1, q: 70, wide: 256 }); two(n, 'r', { tile: 1, q: 74, wide: 256 }); }
colour('floor', { tile: 1, sharp: 8, q: 82 }); two('floor', 'n', { tile: 1, sharp: 8, q: 72, wide: 512 }); two('floor', 'r', { tile: 1, q: 76, wide: 512 });
colour('stone', { tile: 1, q: 78, wide: 512 }); two('stone', 'n', { tile: 1, q: 70, wide: 256 }); two('stone', 'r', { tile: 1, q: 74, wide: 256 });
colour('table', { sharp: 8, q: 88 }); two('table', 'r', { q: 82, wide: 1024 }); colour('canvas', { sharp: 4, q: 86, wide: 1536 });
colour('things', { q: 84 }); two('things', 'n', { q: 72, wide: 512 }); two('things', 'r', { q: 78 }); two('ripple', 'n', { tile: 1, q: 78 });
const GAIN = 1.0;
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 86 }], ['canal-c', 'colour', { sharp: 4, q: 85 }], ['cover-r', 'two', { q: 84 }]]) pics[n] = Object.assign({ file: at('vview/' + n + '.png'), kind }, o);
const AZ = -8 * Math.PI / 180, layer = (n, a, k, o) => Object.assign({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp }, o);
module.exports = {
  lights, pivots, split: 400, whole: ['table', 'floor', 'canvas'],
  pack: {
    flames, fires, simplify: { parts: { coming: 0.06, going: 0.08, resting: 0.08 }, mats: { stone: 0.014, leaf: 0.015, things: 0.012, glass: 0.012 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, mirrored: ['coming', 'going', 'resting'], env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-WX, FL, NZ - 1], [WX, CE, SZ]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, aside: LUSTRES, under: 9.2, bounds: { r: 16, y0: -4, y1: 13.5, tableR: 12.8, tableY: TOP, solid: [] },
      outdoor: false, vista: true, fog: '#5a3a58', fogDensity: 0, hemi: ['#f4dcc4', '#6a4a3a'], lights: { hemi: 0.75, chand: 0, color: '#ffc78a', fire: 1 }, glow: 1.0,
      key: { from: [13, 17, 9], color: '#ffdfb6', power: 4.0 },
    },
    far: { eye: [0, 5.5, 0], sun: [Math.sin(AZ) * 0.9994, 0.035, -Math.cos(AZ) * 0.9994], low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [0, 0, 0], moon: { az: 6.2, el: 9.3, size: 0.62, light: [2.7, 2.5, 2.2], phase: [-0.75, -0.55, -0.35] }, stars: 260,
      pool: [-123, 123, -580, BZ - 1.2], water: WATER, beyond: 52, end: -1680, mirrors: 0, away: 600, calm: 0.42, grain: 2.0, reach: 34, deep: [0.008, 0.020, 0.034], glitter: [1.0, 0.55, 0.32],
      sheets: [layer('canal', 'cover-r', 0, { walls: [-123, 123, -560], on: [[-20, WATER + 0.3, 1], [0, WATER + 0.3, 1], [0, 190, 1]] })] },
    birds: [], moves,
  },
};
