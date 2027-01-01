'use strict';
// A ballroom of the Winter Palace in St Petersburg on a moonlit night in 1907. Three tall arched windows (-z) look up a frozen
// canal with skaters, a winter fair and a troika to the Church of the Savior on Spilled Blood (painted, ./winter/far.py); it
// snows. Between the windows stand columns of malachite. In the east (+x) a fire burns in a hearth of malachite under a tall
// mirror, in the west (-x) the picture of a troika (./winter/painting.py) hangs over a sofa, beside it a cabinet of jewelled eggs
// and a grand piano. Behind the players three doors stand open to the great hall, where the ball is on (painted,
// ./winter/ball.py; some couples turn before the painted ones). Four chandeliers of cut crystal light the room.
// ../layout.js reads this; WORK lies in the folder that holds ws/ (winter/surfaces.py), wparts/ (winter/parts.py; the table's griffins are
// Rome's: roma/statue.py wparts griffin=.38), rparts/ and vparts/ (the carvings of Rome and Venice), wball/ (ball.py) and wview/ (../view.py).
const path = require('path');
const L = require('../shapes.js');
const { mix, through, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, TABLE } = require('./winter/pictures.js');
const FAR = require('./winter/far.json');
const { THREE, TAU, add3, rng, part, mat, geo, xf, sheet, plane, flat, outline, pf, sweep, turn, cbox, use, FLOORP, rect, circle } = L;
const at = (f) => path.join(L.work, '..', f), V3 = THREE.Vector3;
const FL = -4.6, TOP = -0.46, STREET = -32.6, ICE = STREET - 9.5;                // the floor, the table's top, the street outside, the ice of the canal
const NZ = -17.8, SZ = 22, WX = 22, CE = 17.4;                                  // the wall with the windows, the one behind us, half the room's width, the ceiling
const WY = 3.5, YS = 17.2, DEEP = 13, HALF = 18.2, HH = 19;                     // over the floor: the walls' panelled foot, their end; beyond the doors: how far the picture of the hall hangs, half its width, its height
const UP = [0, 1, 0], ON = (o, more) => Object.assign({}, o, more);
const lights = [], flames = [], fires = [], steam = [], pivots = {}, moves = [];
L.sides((x, y, z) => (z < -12.5 ? 'n' : z > 12.5 ? 's' : x > 13 ? 'e' : x < -13 ? 'w' : ''));
const GROUND = { side: 'ground' }, ROOF = { side: 'roof' }, OUT = { side: 'out' };

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const worked = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o);
const DRAWN = {
  art: [[0.691, 0.539, 0.380], { c: 'art-c', n: 'art-n', r: 'art-r', gloss: 1.1, open: 0.15 }],
  velvet: [[0.267, 0.012, 0.024], worked('velvet', { gloss: 0.35, sheen: [0.20, 0.03, 0.045] }), { sheet: true }],
  floor: [[0.489, 0.278, 0.109], worked('floor', { gloss: 1.25, open: 0.25 })],
  stone: [[0.875, 0.841, 0.771], worked('stone', { gloss: 0.7 })],
  mala: [[0.013, 0.151, 0.066], { c: 'mala-c', r: 'mala-r', gloss: 1.25, open: 0.3 }],
  table: [[0.159, 0.243, 0.157], { c: 'table-c', r: 'table-r', gloss: 1.2, open: 0.3, top: 1 }],
  canvas: [[0.312, 0.276, 0.326], { c: 'canvas-c', rough: 0.42, gloss: 0.7 }],
  drift: [[0.719, 0.787, 0.883], worked('drift', { gloss: 0.6 })],
  things: [[0.494, 0.420, 0.331], { c: 'things-c', n: 'things-n', r: 'things-r', gloss: 1.1, open: 0.3 }],
  leaf: [[0.20, 0.24, 0.10], { c: 'things-c', rough: 0.6, gloss: 0.8, thin: 0.4, sway: 0.10 }, { sheet: true }],
  mirror: [[0.35, 0.34, 0.33], { tint: [0.90, 0.90, 0.88], rough: 0.02, metal: 1, point: 0, open: 1 }],
  glass: [[0.6, 0.55, 0.5], { kind: 'crystal', stain: 1 }, { clear: true }],
  pane: [[0.5, 0.5, 0.5], { kind: 'pane', glow: [0.9, 0.9, 0.9] }, { clear: true }],
  frost: [[0.5, 0.5, 0.5], { kind: 'pane', glow: [0, 0, 0], c: 'frost-c', frost: [0.26, 0.33, 0.46] }, { clear: true }],
  ball: [[0.4, 0.26, 0.15], { kind: 'view', c: 'ball-c', glow: [1, 1, 1] }],
  ghost: [[0.40, 0.30, 0.20], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe, lath } = stuffs(['marble', 'malachite', 'gold', 'silver', 'brass', 'iron', 'walnut', 'ebony', 'cream', 'crimson', 'snow', 'ivory', 'ginger', 'leaf', 'paper', 'soot']);

// The painted sheet. A run of a moulding takes a whole number of motifs from its band.
const PIX = 2048, V = (y) => 1 - y / PIX;
{ const bands = {}; for (const [n, [y, h, m]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m, n: PIX / m }; for (const n of ['gold', 'cream', 'crimson']) { const [y, h, m] = BANDS[n]; bands[n] = { v0: V(y + h - 8), v1: V(y + 8), h: h - 16, m, n: PIX / m }; } L.trims({ w: 1, bands }); }
const painted = (band, o, u, v, w, h, from, opt) => { const [y, high] = BANDS[band], px = high / h; plane('art', o, u, v, w, h, ON({ uv: (s, t) => [((from || 0) + s * w * px) / PIX, V(y + 1.5 + (high - 3) * (1 - t))] }, opt)); };      // a flat piece of a band
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PIX, V(y + 3 + (h - 6) * (1 - b))]; };
const picture = (name, o, u, v, w, h, opt) => plane('art', o, u, v, w, h, ON({ uv: (s, t) => spot(name, s, t) }, opt));
const round = (name, r, m, opt) => { const g = new THREE.CircleGeometry(r, r < 0.4 ? 14 : 32), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, ...spot(name, U.getX(i), U.getY(i))); geo('art', g, m, opt); };
const VM = [3.4, 4.25], WHITE = { tile: 6 }, GREEN = { tile: 5 };               // one repeat of the velvet, of the stucco, of the malachite

// ---- walls: a runs along each from its middle as one looks at it, y from the floor, d out of it -------------------------
const NORTH = { u: [1, 0, 0], n: [0, 0, 1], o: [0, 0, NZ], O: (a, y, d) => [a, FL + y, NZ + (d || 0)], side: 'n' }, SOUTH = { u: [-1, 0, 0], n: [0, 0, -1], o: [0, 0, SZ], O: (a, y, d) => [-a, FL + y, SZ - (d || 0)], side: 's' };
const EAST = { u: [0, 0, 1], n: [-1, 0, 0], o: [WX, 0, 0], O: (a, y, d) => [WX - (d || 0), FL + y, a], side: 'e' }, WEST = { u: [0, 0, -1], n: [1, 0, 0], o: [-WX, 0, 0], O: (a, y, d) => [-WX + (d || 0), FL + y, -a], side: 'w' };
const deeper = (W, d) => ON(W, { o: add3(W.o, W.n, d), O: (a, y, e) => W.O(a, y, d + (e || 0)) });
const basis = (W, a, y, d) => new THREE.Matrix4().makeBasis(new V3(...W.u), new V3(0, 1, 0), new V3(...W.n)).setPosition(...W.O(a, y, d));
// a moulding on a wall: the path as one sees it goes up on the left, over and down on the right; its profile runs from the outside in
const run = (m, W, pts, closed, P, o) => sweep(m, pts.map(([a, y]) => [-a, y + FL]).reverse(), closed, P, { O: W.o, U: W.u.map((v) => -v), V: UP, N: W.n }, ON({ vert: true, every: 3, side: W.side }, o));
const oblong = (a0, y0, a1, y1) => [[a0, y0], [a0, y1], [a1, y1], [a1, y0]];
const over = (c, r, y, n) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [c + Math.cos(a) * r, y + Math.sin(a) * r]; });      // half a circle, from left to right
const hole = (c, r, y, n) => [[c - r, 0], ...over(c, r, y, n || 24), [c + r, 0]];
const shell = (W, a, y, d, s, turnBy, o) => use(at(s > 0.8 ? 'vparts/shell.part' : 'vparts/cockle.part'), basis(W, a, y, d).multiply(xf(0, 0, 0, 0, s, 0, turnBy || 0)), ON({ side: W.side }, o));
const FRAME = (w) => pf(w, 0).band('gold').l(w, 0.10 + w * 0.12).band('rope').c(w * 0.86, 0.16 + w * 0.16, 0.4, 3).band('gold').l(w * 0.80, 0.12 + w * 0.12).band('acanthus').c(w * 0.24, 0.10 + w * 0.30, 0.16, 4).band('bead').c(w * 0.10, 0.08 + w * 0.22, 0.45, 3).band('gold').l(0, 0.05);
const THIN = pf(0.10, 0).band('gold').l(0.10, 0.07).c(0, 0.13, 0.35, 2).l(-0.10, 0.07).l(-0.10, 0);
const slab = (m, W, a0, a1, y0, y1, d, o) => plane(m, W.O(a0, y0, d || 0), W.u, UP, a1 - a0, y1 - y0, ON(ON({ side: W.side }, m === 'mala' ? GREEN : WHITE), o));
const local = (m) => ({ P: (x, y, z) => new V3(x, y, z).applyMatrix4(m).toArray(), D: (x, y, z) => new V3(x, y, z).transformDirection(m).toArray(), M: (x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r)) });

// ---- light -----------------------------------------------------------------------------------------------
const lit = (x, y, z, c, a, b) => lights.push([1, x, y, z, 0, ...c, ...a, ...b, 0]);
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);
const WARM = [80, 60, 38];
const wax = (x, y, z, big, o) => { made('ivory', pf(0.105 * big, 0).l(0.095 * big, 0.62 * big).l(0, 0.60 * big), 6, xf(x, y, z), ON({ tint: [1.35, 1.15, 0.92] }, o)); flames.push([x, y + 0.72 * big, z, L.inPart(), 0, 1.15 * big]); };
const candle = (x, y, z, big, o) => { wax(x, y, z, big, o); burn(x, y + 0.98 * big, z, 0.12, WARM, true); };
const pan = (m, k, S) => made('gold', pf(0.05, -0.16).l(0.14, -0.05).c(0.32, 0.06, -0.25, 2).l(0.28, 0.08).l(0.08, 0.02), 7, m.clone().multiply(xf(0, 0, 0, 0, k)), S);
const drop = (x, y, z, s, c, o) => geo('glass', new THREE.OctahedronGeometry(1, 0), xf(x, y, z, x * 3 + z * 5, [0.085 * s, 0.17 * s, 0.085 * s]), ON({ tint: c || [1.05, 1.02, 0.98] }, o));
const string = (a, b, sag, n, s, S) => { for (let i = 1; i < n; i++) { const t = i / n; drop(mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t), s * (0.85 + 0.3 * (i % 2)), i % 5 === 2 ? [0.80, 0.95, 1.25] : undefined, S); } };

// ---- the floor: stars of many woods -------------------------------------------------------------------------------------
const TF = 1024 / 113, laid = (x0, z0, x1, z1, o) => plane('floor', [x0, FL, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, ON(ON({ uv: (s, t) => [mix(x0, x1, s) / TF, -mix(z1, z0, t) / TF] }, GROUND), o));
laid(-WX, NZ - 1.2, WX, -6, { k: 1.0 }); laid(-WX, 6, WX, SZ + 1.2, { k: 0.8 }); laid(-WX, -6, -6, 6, { k: 1.0 }); laid(6, -6, WX, 6, { k: 1.0 }); laid(-6, -6, 6, 6, { k: 0.8 });

// ---- the far wall: three windows ----------------------------------------------------------------------------------------
const WIN = [[-13.2, 3.7, 11.6, [-1.25, 1.25]], [0, 5.0, 11.6, [-2.45, 2.45]], [13.2, 3.7, 11.6, [-1.25, 1.25]]], BARS = [4.2, 7.9, 11.6];      // each window's middle, half its width, where its arch springs, its upright bars
flat('stone', outline([[-WX, 0], ...WIN.flatMap(([c, r, y]) => hole(c, r, y)), [WX, 0], [WX, YS + 0.3], [-WX, YS + 0.3]]), NORTH.O(0, 0), NORTH.u, UP, ON({ k: 1.2, side: 'n' }, WHITE));
for (const [c, r, y, xs] of WIN) {
  const S = { side: 'n' }, edge = hole(c, r, y), high = (x) => y + Math.sqrt(Math.max(0, r * r - x * x)), bar = (x0, y0, x1, y1, d) => cbox('stone', x1 - x0, y1 - y0, d || 0.20, NORTH.O(c + (x0 + x1) / 2, (y0 + y1) / 2, -0.62), ON({ skip: 'b', k: 1.2 }, ON(WHITE, S)));
  run('art', NORTH, edge, false, pf(0.66, 0).band('gold').l(0.66, 0.14).band('laurel').c(0.40, 0.28, 0.3, 3).band('gold').l(0.32, 0.20).band('cream').l(0.12, 0.20).band('bead').c(0.0, 0.10, 0.4, 3).band('gold').l(0, 0), { smooth: true });
  run('stone', NORTH, edge, false, pf(0, 0.02).l(0, -0.55).l(-0.24, -0.55).l(-0.24, -0.80).l(0, -0.80).l(0, -1.3), ON({ smooth: true }, WHITE));
  for (const x of xs) { bar(x - 0.11, 0.2, x + 0.11, high(x)); painted('gold', NORTH.O(c + x - 0.035, 0.5, -0.50), UP, [-1, 0, 0], high(x) - 0.6, 0.07, 0, S); }
  const lanes = [-r + 0.2, ...xs, r - 0.2]; lanes.slice(1).forEach((x1, i) => { const x0 = lanes[i], mid = c === 0 && i === 1; if (!mid) for (const h of BARS) bar(x0, h - 0.09, x1, h + 0.09, 0.16); bar(x0, 0.0, x1, 0.75, 0.30);
    // frost grows in the corners of every pane
    for (const [k, h] of (mid ? [0.75] : [0.75, ...BARS]).entries()) { const w = Math.min(x1 - x0 - 0.2, mid ? 2.3 : 2.1) * (1 - 0.13 * k), tall = w * (1.05 - 0.12 * k); if (h + 0.4 > high(Math.max(Math.abs(x0), Math.abs(x1)))) continue; for (const e of [0, 1]) plane('frost', NORTH.O(c + (e ? x1 - 0.1 - w : x0 + 0.1), h + 0.08, -0.60), [1, 0, 0], UP, w, tall, ON({ vert: true, uv: (s, t) => [0.002 + 0.496 * (e ? 1 - s : s), 0.004 + 0.99 * t] }, S)); } });
  plane('pane', NORTH.O(c - r, 0.7, -0.66), [1, 0, 0], UP, 2 * r, y + r - 0.7, ON({ vert: true }, S));
  if (c) { run('stone', deeper(NORTH, -0.72), over(c, 1.7, y, 16), false, pf(0.10, 0).l(0.10, 0.18).l(-0.10, 0.18).l(-0.10, 0), WHITE); for (const a of [0.78, Math.PI / 2, Math.PI - 0.78]) lath('cream', [1.75, r - 0.1].map((q) => NORTH.O(c + Math.cos(a) * q, y + Math.sin(a) * q, -0.62)), 0.18, 0.16, null, { across: [-Math.sin(a), Math.cos(a), 0], segs: 1, side: 'n' }); }
  shell(NORTH, c, y + r + 0.35, 0.22, c ? 0.55 : 0.70);
}

// ---- columns of malachite, their capitals of curling gilt leaves -----------------------------------------------------------------
function curled(m, H, r0, r1, w, a, S, tint) { const A = [Math.cos(a), Math.sin(a)], C = through([[r0, 0.10, 0], [r0 * 1.10, H * 0.45, 0], [mix(r0, r1, 0.62), H * 0.84, 0], [r1, H, 0], [r1 * 1.07, H * 0.88, 0], [r1 * 0.98, H * 0.76, 0]]), q = of('gold', 0.5); const f = (s, t) => { const p = C.p(t), x = (s - 0.5) * 2, tooth = 1 + 0.10 * Math.sin(t * 19), wd = w * (0.55 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.10 + t * 0.84))) * tooth, out = p[0] - Math.abs(x) * 0.10 * H + 0.05 * H * (1 - Math.abs(x)); return new THREE.Vector3(A[0] * out - A[1] * x * wd, p[1], A[1] * out + A[0] * x * wd).applyMatrix4(m).toArray(); }; sheet('things', f, 3, 5, 1, 1, Object.assign({ vert: true, tint, uv: (s, t) => q(s, t * 1.6) }, S)); sheet('things', (s, t) => f(1 - s, t), 2, 4, 1, 1, Object.assign({ vert: true, tint, uv: (s, t) => q(s, t * 1.6) }, S)); }
function column(x, z, h, r, m, S, y0) {
  const c = xf(x, y0 === undefined ? FL : y0, z), ch = r * 2.7, on = (y) => c.clone().multiply(xf(0, y, 0)), green = m === 'mala', sh = { uv: (t, q) => (green ? [t, q.d / 5] : [t * 0.75 + x * 0.13, q.d / 6]) };
  cbox('stone', r * 3.1, 1.5, r * 3.1, [x, c.elements[13] + 0.75, z], ON({ skip: 'b', k: 1 }, ON(WHITE, S))); for (const y of [0.12, 1.44]) stick('gold', r * 3.3, 0.20, r * 3.3, on(y), S);
  made('gold', pf(r * 1.50, 1.54).c(r * 1.50, 1.84, 0.5, 3).l(r * 1.26, 1.90).c(r * 1.20, 2.10, -0.4, 2).c(r * 1.20, 2.26, 0.45, 3).l(r * 1.0, 2.32), 18, c, S);
  turn(m, pf(r, 2.3).thru([[r * 0.99, h * 0.45], [r * 0.87, h - ch - 0.2]], 2), 18, c, ON(sh, S)); made('gold', pf(r * 0.87, h - ch - 0.24).c(r * 0.87, h - ch + 0.02, 0.55, 3), 16, c, S);
  const q = on(h - ch); made('gold', pf(r * 0.84, 0).thru([[r * 0.90, ch * 0.5], [r * 1.30, ch * 0.9]], 2), 12, q, S);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; curled(q, ch * 0.52, r * 0.88, r * 1.34, r * 0.34, a, S); curled(q, ch * 0.90, r * 0.90, r * (i % 2 ? 1.95 : 1.5), r * 0.36, a + TAU / 16 * (i % 2 ? 1 : 1), S); }
  cbox('stone', r * 2.9, 0.34, r * 2.9, [x, c.elements[13] + h - 0.16, z], ON({ skip: 't', k: 1 }, ON(WHITE, S)));
}
for (const x of [6.65, 8.2, 18.35, 20.3]) for (const q of [-1, 1]) column(q * x, NZ + 1.05, YS - 0.1, 0.60, 'mala', { side: 'n' });

// ---- curtains of crimson velvet, tied back, under gilt boxes --------------------------------------------------------------------------
function curtain(x, q, wide, top, S) {                                          // it hangs from x inwards; q: -1 on the left, 1 on the right
  const tie = 0.40, H = top - 0.08, ph = x * 1.7, z0 = NZ + 0.52; sheet('velvet', (s, t) => {
    const y = top - t * H, k = Math.exp(-(((1 - t - tie) / 0.15) ** 2)), low = Math.max(0, (t - 0.72) / 0.28), wd = wide * (1 - 0.62 * k * 1.0 - 0.10 * low), amp = (0.24 - 0.10 * k + 0.08 * low) * (0.4 + 0.6 * Math.min(1, t * 4)), a = s * TAU * 4 + ph + Math.sin(t * 2.6 + ph) * 0.4, f = Math.sin(a) + 0.28 * Math.sin(2 * a + 0.9) + 0.22 * Math.sin(s * TAU * 1.7 + ph * 2 + t * 1.8); return [x - q * s * wd, FL + y, z0 + f * amp - 0.06 * k + 0.2 * low * low]; }, 26, 12, 3.4, H, ON({ flip: q < 0, k: 0.8, uv: (s, t) => [s * 3.4 / VM[0], -t * H / VM[1]] }, S));
  const ty = FL + top - (1 - tie) * H, m = xf(x - q * wide * 0.19, ty, z0); geo('things', new THREE.TorusGeometry(0.46, 0.08, 6, 18).rotateX(Math.PI / 2).scale(1, 1, 0.82), m, ON(S, lump('gold'))); pipe('gold', [[-q * 0.2, 0, 0.36], [-q * 0.22, -0.7, 0.46], [-q * 0.2, -1.2, 0.44]], 0.035, m, ON({ segs: 4, radial: 4 }, S)); made('gold', pf(0.17, 0).l(0.14, 0.45).c(0.11, 0.55, 0.4, 2).c(0.03, 0.75, 0.3, 2), 8, m.clone().multiply(xf(-q * 0.2, -1.9, 0.44)), S);
}
for (const [c, r] of WIN) {
  const S = { side: 'n' }, w = r + (c ? 0.72 : 0.85), top = YS - 0.35, z = NZ + 0.52, n = c ? 3 : 4; for (const q of [-1, 1]) curtain(c + q * w, q, c ? 1.75 : 2.1, top, S);
  for (let i = 0; i < n; i++) {                                                // swags between them, their fringe
    const x0 = c - w + 2 * w * i / n, x1 = x0 + 2 * w / n, f = (s, t) => { const k = 4 * s * (1 - s); return [mix(x0, x1, s), FL + top - t * 0.55 - k * (0.25 + 1.15 * t), z + 0.34 + 0.18 * k + 0.09 * Math.sin(t * 13) * k]; }; sheet('velvet', (s, t) => f(s, t), 9, 7, 2 * w / n, 1.6, ON({ flip: true, k: 0.8, uv: (s, t) => [mix(x0, x1, s) / VM[0], -t * 1.8 / VM[1]] }, S)); sheet('art', (s, t) => { const p = f(s, 1); return [p[0], p[1] - 0.34 * t, p[2] + 0.02]; }, 9, 1, 2 * w / n, 0.34, ON({ vert: true, flip: true, uv: (s, t) => [mix(x0, x1, s) * 128 / 0.34 / PIX * 0.5, V(642 + 124 * t)] }, S));
    if (i) for (const h of [0, 0.30]) made('gold', pf(0.05, 0).l(0.13, -0.5 - h).l(0.10, -0.9 - h).l(0, -0.95 - h), 7, xf(x0, FL + top - 0.45, z + 0.40), S);
  }
  sweep('art', [[c + w + 0.35, NZ], [c + w + 0.35, z + 0.45], [c - w - 0.35, z + 0.45], [c - w - 0.35, NZ]], false, pf(0, FL + top - 0.38).band('rope').c(0.06, FL + top - 0.20, 0.45, 3).band('gold').l(0.02, FL + top - 0.16).band('laurel').l(0.02, FL + top + 0.36).band('gold').l(0.16, FL + top + 0.44).l(0.16, FL + top + 0.54).l(-0.5, FL + top + 0.54), FLOORP(0), ON({ vert: true, every: 2 }, S)); shell(NORTH, c, top + 0.50, 1.0, c ? 0.34 : 0.42);
}

// ---- outside: a balcony deep in snow --------------------------------------------------------------------------------------------------
const BF = FL - 0.3, BZ = NZ - 5.4, RAIL = -1.75;                               // its floor, its front, the top of its rail (without the snow)
{
  const S = OUT, g = rng(5), heaped = (x0, x1, z0, z1, y, h, nx, nz, o) => sheet('drift', (s, t) => { const x = mix(x0, x1, s), z = mix(z1, z0, t), e = Math.min(1, Math.min(s, 1 - s) * nx * 1.2) * Math.min(1, Math.min(t, 1 - t) * nz * 0.9); return [x, y + h * Math.pow(e, 0.5) * (0.80 + 0.12 * Math.sin(x * 0.9 + z) + 0.10 * Math.sin(x * 2.3 + 1)), z]; }, nx, nz, x1 - x0, z1 - z0, ON({ k: 0.8, uv: (s, t) => [mix(x0, x1, s) / 5, mix(z1, z0, t) / 5] }, ON(S, o)));
  heaped(-WX, WX, BZ + 0.4, NZ - 0.7, BF, 0.55, 40, 7);
  sweep('stone', rect(-WX, -0.42, WX, 0.42).reverse(), true, pf(-0.06, RAIL - 0.50).l(0.02, RAIL - 0.48).c(0.10, RAIL - 0.36, 0.4, 3).l(0.10, RAIL - 0.12).c(0.02, RAIL, 0.4, 3).l(-0.42, RAIL), { O: [0, 0, BZ], U: [1, 0, 0], V: [0, 0, 1], N: UP }, ON({ vert: true, every: 2 }, ON(WHITE, S))); cbox('stone', 2 * WX, 0.7, 0.9, [0, BF + 0.35, BZ], ON({ skip: 'blr' }, ON(WHITE, S)));
  const h = RAIL - 0.5 - BF - 0.7, P = pf(0.19, 0).l(0.19, 0.12).l(0.11, 0.18).thru([[0.21, h * 0.30], [0.10, h * 0.72]], 2).l(0.17, h - 0.18).l(0.17, h), post = [-21.4, -14.2, -7.1, 7.1, 14.2, 21.4];
  for (let i = 0; i < 40; i++) { const x = -20.9 + i * 41.8 / 39; if (!post.some((p) => Math.abs(p - x) < 0.9)) turn('stone', P, 6, xf(x, BF + 0.7, BZ), ON({ uv: (t, q) => [t * 0.2, q.d / 6 + i * 0.37] }, S)); }
  for (const x of post) { cbox('stone', 1.3, RAIL - BF, 1.1, [x, (RAIL + BF) / 2, BZ], ON({ skip: 'ub', k: 1.1 }, ON(WHITE, S))); heaped(x - 0.80, x + 0.80, BZ - 0.70, BZ + 0.70, RAIL + 0.02, 0.62, 6, 6); }
  for (let i = 0; i < 5; i++) heaped(post[i] + 0.75, post[i + 1] - 0.75, BZ - 0.46, BZ + 0.46, RAIL - 0.01, 0.34 + 0.06 * g(), i === 2 ? 26 : 14, 4);
}

// ---- the other walls: white, gilt lines, firebirds; the frieze and the ceiling ---------------------------------------------------------------
function foot(W, a0, a1) {                                                      // panels at the foot, their base and rail
  const n = Math.max(1, Math.round((a1 - a0) / 5.4)), w = (a1 - a0) / n, S = { side: W.side }; slab('stone', W, a0, a1, 0, WY, 0, { k: 0.7 }); for (let i = 0; i < n; i++) { const p = Math.min(w - 0.6, 4.9); picture('dado', W.O(a0 + (i + 0.5) * w - p / 2, 0.72, 0.03), W.u, UP, p, WY - 1.12, S); }
  const line = (P) => run('art', W, [[a0, 0], [a1, 0]], false, P, { every: 4 }); line(pf(0.58, 0).band('gold').l(0.58, 0.07).band('cream').l(0.44, 0.16).l(0.0, 0.18)); line(pf(WY + 0.12, 0).band('gold').l(WY + 0.12, 0.24).c(WY, 0.28, 0.3, 2).band('egg').c(WY - 0.28, 0.06, 0.2, 3).band('gold').l(WY - 0.34, 0));
}
const panel = (W, a0, a1, y0, y1) => run('art', W, oblong(a0, y0, a1, y1), true, THIN);
function bird(W, a, y, w) { const h = w * 904 / 384, S = { side: W.side }; picture('panel', W.O(a - w / 2, y, 0.04), W.u, UP, w, h, ON({ k: 1.6 }, S)); run('art', W, oblong(a - w / 2, y, a + w / 2, y + h), true, FRAME(0.30)); }
for (const [W, cuts] of [[WEST, [[-SZ, -NZ]]], [EAST, [[NZ, -4.4], [4.4, SZ]]], [SOUTH, [[-WX, -14.6], [14.6, WX]]]]) for (const [a0, a1] of cuts) { foot(W, a0, a1); slab('stone', W, a0, a1, WY, YS + 0.2, 0, { k: 0.7 }); }
{
  const y0 = FL + YS, F = { O: [0, 0, 0], U: [1, 0, 0], V: [0, 0, 1], N: UP };
  sweep('art', rect(-WX, NZ, WX, SZ), true, pf(0, y0 - 0.12).band('gold').l(0.10, y0 - 0.10).band('bead').c(0.10, y0 + 0.12, 0.45, 3).band('gold').l(0.04, y0 + 0.16).band('scroll').l(0.04, y0 + 1.76).band('gold').l(0.12, y0 + 1.80).band('egg').c(0.62, y0 + 2.35, -0.2, 3).band('gold').l(0.76, y0 + 2.40).l(0.76, y0 + 2.62).band('acanthus').c(2.4, CE - 0.42, -0.26, 5).band('gold').l(2.52, CE - 0.38).band('rope').c(2.52, CE - 0.06, 0.5, 3).band('gold').l(2.8, CE), F, { vert: true, every: 4, side: 'roof' });
  // the ceiling: a great rose, ribs of laurel, smaller roses in the corners
  const S = ROOF, down = (m, x0, z0, x1, z1, y, o) => plane(m, [x0, y, z0], [1, 0, 0], [0, 0, 1], x1 - x0, z1 - z0, ON(S, o)), Q = { O: [0, CE, 0], U: [1, 0, 0], V: [0, 0, 1], N: [0, -1, 0] }, zm = (NZ + SZ) / 2;
  down('stone', -WX + 2.5, NZ + 2.5, WX - 2.5, SZ - 2.5, CE, ON({ k: 0.4 }, WHITE));
  const well = (cx, cz, w, h) => { down('stone', cx - w / 2, cz - h / 2, cx + w / 2, cz + h / 2, CE - 0.05, ON({ k: 0.4, tint: [0.62, 0.86, 0.80] }, WHITE)); sweep('art', rect(cx - w / 2, cz - h / 2, cx + w / 2, cz + h / 2).reverse(), true, pf(0.72, 0).band('gold').l(0.72, 0.16).band('laurel').c(0.20, 0.40, 0.2, 4).band('gold').l(0.10, 0.30).band('bead').c(0, 0.08, 0.4, 3), Q, ON({ vert: true, every: 3 }, S)); };
  const rose = (x, z, r) => { round('star', r, new THREE.Matrix4().makeBasis(new V3(1, 0, 0), new V3(0, 0, 1), new V3(0, -1, 0)).setPosition(x, CE - 0.14, z), S); sweep('art', circle(r, 40).map(([a, b]) => [x + a, z + b]).reverse(), true, pf(0.34, 0).band('gold').l(0.34, 0.24).band('rope').c(0.02, 0.24, 0.45, 3).band('gold').l(0, 0.12), Q, ON({ vert: true, smooth: true }, S)); };
  well(0, zm, 17.4, 17.4); rose(0, zm, 7.0); for (const q of [-1, 1]) { well(q * 14.6, zm, 7.2, 17.4); rose(q * 14.6, zm, 3.0); for (const e of [-1, 1]) { well(q * 14.6, zm + e * 13.3, 7.2, 6.4); rose(q * 14.6, zm + e * 13.3, 2.4); } } for (const e of [-1, 1]) well(0, zm + e * 13.3, 17.4, 6.4);
}

// ---- east: the hearth of malachite under a tall mirror ---------------------------------------------------------------------------------------
const EGG = (n) => pf(0.03, 0).thru([[0.35, 0.15], [0.50, 0.50], [0.44, 0.93], [0.25, 1.25], [0.03, 1.40]], n || 3);
const enamel = (m, s, c, o) => { const e = m.clone().multiply(xf(0, 0, 0, 0, s)); made('gold', pf(0.34, 0).l(0.34, 0.06).c(0.08, 0.16, -0.3, 2).l(0.07, 0.34).c(0.24, 0.52, -0.2, 2), 8, e, o); made('cream', EGG(2), 11, e.clone().multiply(xf(0, 0.42, 0)), ON({ tint: c, k: 0.2 }, o)); for (const [y, r] of [[0.88, 0.505], [1.30, 0.455]]) made('gold', pf(r, y).c(r, y + 0.10, 0.5, 2), 11, e, o); made('gold', pf(0.10, 1.78).c(0, 1.98, 0.4, 2), 7, e, o); };
const urn = (x, y, z, s, S) => {                                       // a great vase of malachite, gilt mounts
  const m = xf(x, y, z, 0, s); cbox('stone', 1.5 * s, 0.24 * s, 1.5 * s, [x, y + 0.12 * s, z], ON({ skip: 'b' }, ON(WHITE, S))); made('gold', pf(0.62, 0.24).c(0.62, 0.42, 0.5, 2).c(0.22, 0.62, -0.3, 3).l(0.20, 0.86).c(0.42, 1.04, -0.2, 2), 14, m, S);
  turn('mala', pf(0.36, 1.02).c(0.92, 1.72, 0.20, 5).c(0.86, 2.30, 0.18, 4).c(0.62, 2.62, -0.2, 3), 18, m, ON({ uv: (t, q) => [t, q.d / 4] }, S)); made('gold', pf(0.60, 2.58).c(0.66, 2.74, 0.5, 3).c(0.92, 3.02, -0.2, 3).l(0.94, 3.10).l(0.80, 3.10).l(0.60, 2.86), 18, m, S); made('gold', pf(0.945, 1.80).c(0.945, 1.96, 0.5, 3), 18, m, S);
  for (const e of [0, Math.PI]) lath('gold', [[0.88, 1.96, 0], [1.16, 2.10, 0], [1.22, 2.56, 0], [0.98, 2.86, 0], [0.86, 2.70, 0]], 0.20, 0.09, m.clone().multiply(xf(0, 0, 0, e)), { across: [0, 0, 1], segs: 8, side: S.side });
};
const pedestal = (x, z, h, S) => { cbox('stone', 1.9, h, 1.9, [x, FL + h / 2, z], ON({ skip: 'b' }, ON(WHITE, S))); for (const [y, w] of [[0.14, 2.14], [h - 0.12, 2.10], [h - 0.55, 1.98], [0.52, 1.98]]) stick('gold', w, 0.16, w, xf(x, FL + y, z), S); };
{
  const W = EAST, S = { side: 'e' }, ow = 2.3, oh = 4.0, hw = 4.4, top = 6.4, D = 2.0, q = of('soot', 0.35), Q = deeper(W, 0.55), dark = (o, u, v, w, h) => plane('things', o, u, v, w, h, ON({ uv: (s, t) => q(s * w, t * h) }, S));
  flat('mala', outline([[-hw, 0], [-ow, 0], [-ow, oh], [ow, oh], [ow, 0], [hw, 0], [hw, top], [-hw, top]]), Q.O(0, 0), W.u, UP, ON({ k: 1.2 }, ON(GREEN, S))); for (const e of [-1, 1]) plane('mala', W.O(e * hw, 0, e > 0 ? 0.55 : 0), W.n.map((v) => v * (e > 0 ? -1 : 1)), UP, 0.55, top, ON(GREEN, S)); slab('stone', W, -hw, hw, top - 0.15, YS + 0.2, 0, { k: 0.8 });
  dark(W.O(-ow, 0, -D), W.u, UP, 2 * ow, oh); dark(W.O(-ow, 0, 0.25), W.n.map((v) => -v), UP, D + 0.55, oh); dark(W.O(ow, 0, -D - 0.30), W.n, UP, D + 0.55, oh); dark(W.O(-ow, 0.03, 0.55), W.u, W.n.map((v) => -v), 2 * ow, D + 0.55); dark(W.O(-ow, oh, -D - 0.30), W.u, W.n, 2 * ow, D + 0.55);
  run('art', Q, [[-ow, 0], [-ow, oh], [ow, oh], [ow, 0]], false, pf(0.52, 0).band('gold').l(0.52, 0.14).band('laurel').c(0.20, 0.24, 0.25, 3).band('gold').l(0.14, 0.16).band('bead').c(0.0, 0.10, 0.4, 3).band('gold').l(0, -0.3), {});
  for (const e of [-1, 1]) {                                                    // columns before it, gilt feet and heads
    const m = basis(Q, e * 3.62, 0, 0.52); cbox('stone', 1.2, 0.9, 1.1, Q.O(e * 3.62, 0.45, 0.52), ON({ skip: 'b' }, ON(WHITE, S))); stick('gold', 1.28, 0.12, 1.18, m.clone().multiply(xf(0, 0.92, 0)), S); made('gold', pf(0.50, 0.98).c(0.50, 1.18, 0.5, 3).l(0.38, 1.30), 14, m, S); turn('mala', pf(0.36, 1.28).thru([[0.36, 2.6], [0.31, 4.3]], 2), 14, m, ON({ uv: (t, r) => [t * 0.5, r.d / 5] }, S)); made('gold', pf(0.32, 4.26).c(0.34, 4.42, 0.4, 2), 14, m, S);
    const c = m.clone().multiply(xf(0, 4.4, 0)); for (let i = 0; i < 8; i++) curled(c, i % 2 ? 0.75 : 0.50, 0.30, i % 2 ? 0.58 : 0.46, 0.13, i / 8 * TAU, S);
  }
  painted('scroll', Q.O(-hw + 0.05, 5.10, 1.04), W.u, UP, 2 * hw - 0.1, 0.96, 0, S); for (const e of [-1, 1]) plane('stone', Q.O(e * (hw - 0.05), 5.05, e > 0 ? 1.04 : 0), W.n.map((v) => v * (e > 0 ? -1 : 1)), UP, 1.04, 1.05, ON(WHITE, S)); plane('stone', Q.O(-hw + 0.05, 5.05, 0), W.u, W.n, 2 * hw - 0.1, 1.05, ON(WHITE, S));
  sweep('art', [[WX - 0.55, -hw + 0.05], [WX - 0.55 - 1.05, -hw + 0.05], [WX - 0.55 - 1.05, hw - 0.05], [WX - 0.55, hw - 0.05]], false, pf(0, 5.05).band('gold').l(0.08, 5.08).l(0.08, 5.18).l(0.0, 5.20).l(0, 5.98).band('egg').c(0.30, 6.24, -0.2, 3).band('gold').l(0.42, 6.27).l(0.42, 6.44), FLOORP(FL), ON({ vert: true, every: 2 }, S)); plane('mala', W.O(-hw - 0.40, 6.44, 2.02), W.u, W.n.map((v) => -v), 2 * hw + 0.8, 2.02, ON(GREEN, S));
  shell(Q, 0, 5.62, 1.10, 0.50); const my = 11.4, mw = 6.4, mh = 7.6; plane('mirror', W.O(-mw / 2, my - mh / 2, 0.10), W.u, UP, mw, mh, S); run('art', W, oblong(-mw / 2, my - mh / 2, mw / 2, my + mh / 2), true, FRAME(0.85)); shell(W, 0, my + mh / 2 + 0.95, 0.34, 0.95);
  const fx = WX - 0.1, log = (y, z0, x0, z1, x1, r, k) => pipe('walnut', [[x0, FL + y, z0], [(x0 + x1) / 2, FL + y + 0.04, (z0 + z1) / 2], [x1, FL + y + k, z1]], [r, r * 0.9], null, { segs: 3, radial: 8, side: 'e', tint: [0.75, 0.6, 0.5] }); log(0.62, -1.7, fx + 0.35, 1.7, fx + 0.45, 0.24, 0.05); log(0.66, -1.5, fx + 1.05, 1.6, fx + 0.95, 0.27, 0); log(1.05, -1.4, fx + 0.65, 1.3, fx + 0.85, 0.20, 0.12); log(1.30, -0.9, fx + 0.9, 1.1, fx + 0.5, 0.15, 0.25);
  for (const e of [-1, 1]) { made('gold', pf(0.34, 0).c(0.24, 0.18, 0.3, 2).thru([[0.10, 0.45], [0.20, 0.85], [0.08, 1.15]], 2).c(0.08, 1.62, 0.55, 5).c(0, 1.80, 0.3, 2), 12, xf(WX - 0.75, FL, e * 1.35), S); stick('iron', 1.9, 0.12, 0.12, xf(fx + 0.55, FL + 0.38, e * 1.15), S); }
  fires.push({ at: [fx + 0.62, FL + 0.70, 0], w: 3.1, h: 2.7, n: 4, round: 1 }); lit(fx + 0.35, FL + 0.95, -1.2, [31, 13.2, 4.1], [0, 0, 2.4], [0, 1.7, 0]);
  clock(xf(WX - 1.05, FL + 6.46, 0, -Math.PI / 2, 1.05), S); for (const e of [-1, 1]) urn(WX - 1.1, FL + 6.46, e * 3.3, 0.56, S);
}
function clock(m, S) {                                                          // a gilt clock on the shelf
  const M = (x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r)); stick('ebony', 1.7, 0.18, 0.8, M(0, 0.09, 0), S); stick('gold', 1.35, 0.14, 0.62, M(0, 0.25, 0), S); for (const e of [-1, 1]) lath('gold', [[e * 0.55, 0.32, 0], [e * 0.72, 0.62, 0], [e * 0.44, 0.95, 0], [e * 0.52, 1.35, 0]], [0.30, 0.20], 0.24, m, { across: [0, 0, 1], segs: 7, side: S.side }); made('gold', pf(0.52, -0.22).l(0.56, -0.12).c(0.56, 0.16, 0.3, 3).l(0.46, 0.20).l(0.44, 0.13).l(0, 0.13), 20, M(0, 1.18, 0, 0, 1, Math.PI / 2), S); geo('things', new THREE.CircleGeometry(0.43, 20), M(0, 1.18, 0.145), ON(S, lump('ivory', [1.3, 1.25, 1.1]))); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; stick('ebony', 0.035, i % 3 ? 0.07 : 0.12, 0.01, M(Math.sin(a) * 0.35, 1.18 + Math.cos(a) * 0.35, 0.155, 0, 1, 0, -a), S); } stick('ebony', 0.045, 0.24, 0.01, M(0.07, 1.27, 0.162, 0, 1, 0, -0.7), S); stick('ebony', 0.03, 0.34, 0.01, M(-0.10, 1.31, 0.166, 0, 1, 0, 0.7), S); use(at('vparts/cockle.part'), M(0, 1.92, 0.05, 0, 0.26), S);
}
// a light on the wall: gilt, three candles, crystals
function sconce(W, a, y) {
  const S = { side: W.side }, m = basis(W, a, y, 0); made('gold', pf(0.04, -0.95).thru([[0.20, -0.55], [0.12, -0.15], [0.26, 0.30], [0.10, 0.75], [0.16, 1.0], [0.02, 1.25]], 2), 9, m.clone().multiply(xf(0, 0, 0.08)), S); shell(W, a, y + 0.10, 0.24, 0.24);
  for (const [b, h, d] of [[-0.78, 0.16, 0.85], [0, 0.46, 1.12], [0.78, 0.16, 0.85]]) { pipe('gold', [[0, -0.36, 0.1], [b * 0.55, -0.62, d * 0.55], [b, -0.40, d], [b, h - 0.12, d]], [0.055, 0.04], m, { segs: 7, radial: 5, side: W.side }); const p = new V3(b, h, d).applyMatrix4(m); pan(xf(p.x, p.y, p.z), 0.72, S); wax(p.x, p.y + 0.08, p.z, 0.80, S); for (const e of [0.6, 2.2, 3.7, 5.3]) drop(p.x + Math.cos(e) * 0.22, p.y - 0.20, p.z + Math.sin(e) * 0.22, 0.95, undefined, S); }
  const p = W.O(a, y + 1.25, 1.05); burn(...p, 0.22, WARM, true);
}
for (const a of [-6.3, 6.3]) sconce(EAST, a, 9.6); for (const a of [-13.0, 13.0]) sconce(EAST, a, 9.6);
for (const a of [-9.65, 9.65]) bird(EAST, a, 5.0, 3.9);

// ---- seats of gilt wood and crimson velvet -----------------------------------------------------------------------------------------------
const cushion = (m, w, h, d, y, z, o) => { const f = (s, t) => { const X = s * 2 - 1, Z = t * 2 - 1; return new V3(X * w / 2, y + h * Math.pow(Math.max(0, (1 - X ** 8) * (1 - Z ** 8)), 0.5), z - Z * d / 2).applyMatrix4(m).toArray(); }; sheet('velvet', f, 8, 6, w, d, ON({ k: 1, uv: (s, t) => [s * w / VM[0], t * d / VM[1]] }, o)); };
const back = (m, w, h, y, z, lean, o) => { const f = (s, t) => { const X = s * 2 - 1, Y = t * 2 - 1; return new V3(X * w / 2, y + Y * h / 2, z - lean * Y + 0.22 * Math.sqrt(Math.max(0, (1 - X ** 8) * (1 - Y ** 8)))).applyMatrix4(m).toArray(); }; sheet('velvet', f, 8, 6, w, h, ON({ k: 1, uv: (s, t) => [0.15 + s * w / VM[0], 0.1 + t * h / VM[1]] }, o)); };
function settee(W, a, w) {
  const m = basis(W, a, 0, 1.75), S = { side: W.side }, { M } = local(m), x = w / 2; cushion(m, w - 0.3, 0.42, 2.5, 2.05, 0.05, S); back(m, w - 0.5, 2.5, 4.0, -1.10, 0.10, S); stick('gold', w, 0.34, 2.6, M(0, 1.92, 0), S); stick('gold', w - 0.2, 0.20, 0.22, M(0, 2.70, -1.24), S); lath('gold', [[-x + 0.1, 5.2, -1.32], [-x * 0.5, 5.55, -1.34], [0, 5.85, -1.36], [x * 0.5, 5.55, -1.34], [x - 0.1, 5.2, -1.32]], 0.22, 0.30, m, { across: [0, 0, 1], segs: 12, side: S.side }); use(at('vparts/cockle.part'), M(0, 6.05, -1.20, 0, 0.42), S);
  for (const e of [-1, 1]) {
    lath('gold', [[e * x, 0.05, -1.36], [e * x, 2.0, -1.20], [e * x, 5.3, -1.32]], 0.26, 0.24, m, { across: [1, 0, 0], segs: 5, side: S.side }); lath('gold', [[e * x, 3.75, -1.2], [e * (x + 0.08), 3.90, 0.2], [e * (x + 0.10), 3.62, 1.05], [e * (x + 0.05), 3.25, 1.12], [e * x, 3.32, 0.80]], [0.30, 0.22], 0.20, m, { across: [1, 0, 0], segs: 9, side: S.side }); lath('gold', [[e * x, 3.4, 0.85], [e * x, 2.7, 0.70], [e * x, 2.0, 1.12]], 0.26, 0.20, m, { across: [1, 0, 0], segs: 6, side: S.side });
    for (const b of [e * (x - 0.05), e * x * 0.36]) lath('gold', [[b, 1.8, 1.18], [b, 1.2, 1.40], [b, 0.55, 1.12], [b, 0.05, 1.30]], [0.34, 0.20], [0.28, 0.18], m, { across: [1, 0, 0], segs: 7, side: S.side });
  }
}
function chair(x, z, ry, S) {
  const m = xf(x, FL, z, ry), { M } = local(m); cushion(m, 2.6, 0.40, 2.4, 2.35, 0.02, S); back(m, 2.05, 2.5, 4.75, -1.12, 0.10, S); for (const [w, h, d, p] of [[2.8, 0.30, 0.18, [0, 2.24, 1.22]], [0.18, 0.30, 2.5, [1.32, 2.24, 0]], [0.18, 0.30, 2.5, [-1.32, 2.24, 0]], [2.4, 0.22, 0.20, [0, 3.38, -1.16]]]) stick('gold', w, h, d, M(...p), S);
  sheet('velvet', (s, t) => new V3(mix(1.05, -1.05, s), mix(3.4, 6.0, t), -1.26 - 0.10 * (t * 2 - 1)).applyMatrix4(m).toArray(), 1, 1, 2, 2.6, ON({ uv: (s, t) => [s * 0.6, t * 0.6] }, S)); lath('gold', [[-1.15, 5.9, -1.28], [0, 6.35, -1.30], [1.15, 5.9, -1.28]], 0.24, 0.32, m, { across: [0, 0, 1], segs: 8, side: S && S.side }); use(at('vparts/cockle.part'), M(0, 6.55, -1.16, 0, 0.34), S || {});
  for (const e of [-1, 1]) { lath('gold', [[e * 1.32, 2.2, 1.20], [e * 1.40, 1.6, 1.34], [e * 1.26, 0.8, 1.12], [e * 1.36, 0.05, 1.34]], [0.32, 0.20], [0.28, 0.18], m, { across: [1, 0, 0], segs: 6, side: S && S.side }); lath('gold', [[e * 1.30, 0.05, -1.50], [e * 1.26, 2.2, -1.18], [e * 1.22, 6.0, -1.30]], 0.22, 0.20, m, { across: [1, 0, 0], segs: 5, side: S && S.side }); lath('gold', [[e * 1.26, 3.95, -1.2], [e * 1.52, 4.05, 0], [e * 1.52, 3.75, 0.85], [e * 1.42, 3.0, 0.75], [e * 1.34, 2.3, 0.95]], [0.24, 0.18], 0.18, m, { across: [1, 0, 0], segs: 9, side: S && S.side }); }
}
settee(EAST, -9.65, 5.0); settee(EAST, 9.65, 5.0);
for (const [x, z] of [[19.3, -14.0], [19.3, 17.2]]) { const S = { side: 'e' }; pedestal(x, z, 3.6, S); urn(x, FL + 3.6, z, 1.18, S); }

// ---- west: the troika over a sofa, a cabinet of jewelled eggs, the piano ---------------------------------------------------------------------------
{
  const W = WEST, S = { side: 'w' }, c = 0.4, w = 9.6, h = 6.0, y = 11.1; plane('canvas', W.O(c - w / 2, y - h / 2, 0.16), W.u, UP, w, h, ON({ k: 1.2, tint: [1.2, 1.2, 1.2], uv: (s, t) => [0.004 + 0.992 * s, 0.006 + 0.988 * t] }, S)); run('art', deeper(W, 0.08), oblong(c - w / 2, y - h / 2, c + w / 2, y + h / 2), true, FRAME(0.95)); shell(W, c, y + h / 2 + 1.05, 0.34, 0.90);
  settee(W, c, 6.6); sconce(W, c + 7.0, 9.6); sconce(W, c - 7.0, 9.6); bird(W, -13.3, 7.8, 3.4);
  // the cabinet: gilt posts, a glass front, three shelves, on each three eggs
  const a = 12.0, d = 1.9, cw = 5.0, ch = 9.6, foot0 = 1.5, m = basis(W, a, 0, d / 2), { M } = local(m), HUES = [[1.05, 0.05, 0.09], [0.06, 0.22, 0.75], [0.96, 0.92, 0.85], [0.05, 0.52, 0.30], [0.95, 0.40, 0.52], [0.32, 0.62, 0.92], [0.50, 0.12, 0.55], [0.98, 0.66, 0.16], [0.06, 0.45, 0.55]];
  cbox('stone', d, foot0, cw, W.O(a, foot0 / 2, d / 2), ON({ skip: 'b' }, ON(WHITE, S))); painted('scroll', W.O(a - cw / 2 + 0.2, 0.42, d + 0.02), W.u, UP, cw - 0.4, 0.86, 30, S); for (const [q, e] of [[foot0, 0.14], [0.14, 0.18], [ch, 0.24]]) stick('gold', cw + 2 * e, 0.24, d + 2 * e, M(0, q, 0), S);
  plane('velvet', W.O(a - cw / 2 + 0.1, foot0, 0.10), W.u, UP, cw - 0.2, ch - foot0, ON({ uv: (s, t) => [s * cw / VM[0], t * (ch - foot0) / VM[1]] }, S)); for (const e of [-1, 1]) { for (const z of [-1, 1]) stick('gold', 0.24, ch - foot0, 0.24, M(e * (cw / 2 - 0.12), (ch + foot0) / 2, z * (d / 2 - 0.12)), S); }
  for (let i = 0; i < 3; i++) { const q = foot0 + 0.10 + i * 2.62; if (i) stick('gold', cw - 0.3, 0.10, d - 0.2, M(0, q - 0.05, 0), S); for (let j = 0; j < 3; j++) enamel(M((j - 1) * 1.48, q, 0.1), 0.92, HUES[i * 3 + j], S); }
  plane('pane', W.O(a - cw / 2 + 0.2, foot0 + 0.1, d - 0.06), W.u, UP, cw - 0.4, ch - foot0 - 0.2, ON({ vert: true }, S)); lit(...W.O(a - cw / 2 + 0.4, ch - 0.2, 0.3), [5.2, 3.9, 2.5], W.u.map((v) => v * (cw - 0.8)), W.n.map((v) => -v * -1.2));
  run('art', W, [[a - cw / 2 - 0.1, ch + 0.1], [a, ch + 1.5], [a + cw / 2 + 0.1, ch + 0.1]], false, pf(0.25, 0).band('gold').l(0.25, 1.3).band('laurel').c(-0.15, 1.45, 0.3, 3).band('gold').l(-0.2, 1.3).l(-0.2, 0), { every: 4 }); slab('stone', W, a - cw / 2, a + cw / 2, ch, ch + 0.1, 1.0, {}); flat('stone', outline([[a - cw / 2, ch], [a, ch + 1.4], [a + cw / 2, ch]].reverse()), W.O(0, 0, 0.9), W.u, UP, ON(WHITE, S)); shell(W, a, ch + 0.62, 1.05, 0.34);
}
{                                                                               // white and gold, its lid open
  const S = { side: 'w' }, LACQUER = ON({ tint: [1.12, 1.14, 1.20] }, ON(WHITE, S)), X0 = -21.3, Z0 = 16.9, m = xf(X0, FL, Z0), { P, D, M } = local(m), y0 = 3.4, y1 = 5.1, bend = through([[8, -3.0, 0], [7.7, -4.8, 0], [6.0, -6.5, 0], [4.9, -8.2, 0], [3.7, -9.8, 0], [2.0, -10.5, 0], [0.7, -10.3, 0]]), line = [[0, 0], [8, 0], ...Array.from({ length: 15 }, (_, i) => bend.p(i / 14).slice(0, 2)), [0, -9.6]], world = line.map(([x, z]) => [x + X0, z + Z0]);
  { const P0 = () => pf(-0.6, FL + y0).band('cream').l(0.10, FL + y0).band('gold').l(0.10, FL + y0 + 0.10).c(0.02, FL + y0 + 0.26, -0.3, 3).band('scroll').l(0.02, FL + y1 - 0.20).band('gold').l(0.10, FL + y1 - 0.12).c(-0.04, FL + y1, 0.5, 3).band('cream').l(-0.30, FL + y1); sweep('art', world.slice(0, 2), false, P0(), FLOORP(0), ON({ vert: true }, S)); sweep('art', world.slice(1), false, P0(), FLOORP(0), ON({ vert: true, smooth: true }, S)); } flat('stone', outline(line.map(([x, z]) => [x, z]).reverse()), P(0, y0 + 0.02, 0), [1, 0, 0], [0, 0, 1], LACQUER);
  const inside = outline(line.map(([x, z]) => [mix(x, 3.2, 0.05), -mix(z, -4.5, 0.05)])); flat('things', inside, P(0, y1 - 0.62, 0), [1, 0, 0], [0, 0, -1], ON({ uv: (x, y) => of('gold', 0.10)(x, y), tint: [0.80, 0.70, 0.55] }, S)); for (let i = 0; i < 5; i++) stick('gold', 0.16, 0.14, 7.2 - i * 1.15, M(1.0 + i * 1.35, y1 - 0.42, -1.4 - (7.2 - i * 1.15) / 2, -0.10), S); stick('gold', 7.2, 0.20, 0.30, M(4.0, y1 - 0.40, -1.3), S);
  for (let i = 0; i < 22; i++) { const x = 0.6 + i * 0.32; pipe('silver', [[x, y1 - 0.46, -1.35], [x * 0.86 + 0.1, y1 - 0.46, -9.3 + i * 0.30]], 0.012, m, { segs: 1, radial: 3, side: 'w' }); }
  const a = 0.66, lid = (x, z, e) => new V3(x * Math.cos(a) - Math.sin(a) * e, y1 + 0.06 + x * Math.sin(a) + Math.cos(a) * e, z).applyMatrix4(m).toArray(), O = lid(0, 0, 0), U = D(Math.cos(a), Math.sin(a), 0); flat('stone', outline(line.map(([x, z]) => [x, z]).reverse()), O, U, [0, 0, 1], ON({ k: 0.8 }, LACQUER)); flat('stone', outline(line.map(([x, z]) => [x, -z])), lid(0, 0, 0.12), U, [0, 0, -1], ON({ k: 0.8 }, LACQUER));
  pipe('gold', line.concat([line[0]]).map(([x, z]) => lid(x, z, 0.06)), 0.10, null, { segs: 40, radial: 6, side: 'w' }); const inset = line.map(([x, z]) => lid(mix(x, 3.3, 0.14), mix(z, -4.6, 0.14), -0.02)); pipe('gold', inset.concat([inset[0]]), 0.045, null, { segs: 40, radial: 4, side: 'w' }); plane('art', lid(1.6, -1.2, -0.03), D(0, 0, -1), U, 5.2, 2.6, ON({ uv: (s, t) => spot('dado', 0.08 + 0.84 * s, 0.10 + 0.80 * t) }, S)); pipe('gold', [P(6.4, y1 - 0.1, -3.4), lid(6.9, -3.4, 0)], 0.055, null, { segs: 1, radial: 5, side: 'w' });
  stick('cream', 8.0, 0.75, 1.55, M(4.0, 3.72, 0.72), S); picture('keys', P(0.5, 4.13, 1.44), D(1, 0, 0), D(0, 0, -1), 7.0, 1.16, S); for (const e of [0.22, 7.78]) stick('cream', 0.44, 0.95, 1.5, M(e, 4.4, 0.74), S); stick('cream', 7.1, 0.9, 0.12, M(4.0, 4.62, 0.24), S); stick('gold', 8.1, 0.10, 1.62, M(4.0, 3.40, 0.72), S); for (const e of [-1, 1]) picture('music', P(4.0 + e * 0.92 - 0.80, 5.32, -0.35), D(1, 0, 0), new V3(0, 1, -0.32).normalize().toArray(), 1.6, 2.17, S); stick('gold', 4.2, 0.12, 0.45, M(4.0, 5.26, -0.28), S); stick('gold', 4.1, 2.2, 0.08, M(4.0, 6.30, -0.76, 0, 1, -0.31), S);
  for (const [x, z] of [[0.9, 0.3], [7.1, 0.3], [2.3, -8.9]]) { made('gold', pf(0.16, 0).l(0.30, 0.10).c(0.16, 0.34, 0.3, 2).l(0.17, 0.55).thru([[0.26, 2.2], [0.40, 2.75]], 3).c(0.40, 3.05, 0.5, 2).l(0.55, 3.15).l(0.55, 3.42), 12, M(x, 0, z), S); }
  lit(X0 + 0.8, FL + y1 - 0.30, Z0 - 8.4, [1.5, 1.22, 0.92], [0, 0, 6.8], [4.4, 0, 0]);      // what its golden board sends up into the lid
  for (const x of [0.22, 7.78]) { const c = M(x, 4.87, 0.62); made('gold', pf(0.30, 0).l(0.30, 0.06).c(0.07, 0.20, -0.3, 2).thru([[0.06, 0.42], [0.12, 0.58], [0.05, 0.74]], 2).c(0.20, 0.92, -0.2, 2).l(0.18, 0.96), 12, c, S); const q = new V3(0, 0.92, 0).applyMatrix4(c); candle(q.x, q.y, q.z, 0.85, S); }
  const b = M(4.0, 0, 3.2); cushion(b, 3.0, 0.34, 1.5, 2.55, 0, S); stick('gold', 3.0, 0.26, 1.5, b.clone().multiply(xf(0, 2.45, 0)), S); for (const x of [-1.3, 1.3]) for (const z of [-0.6, 0.6]) made('gold', pf(0.10, 0).thru([[0.16, 0.5], [0.13, 1.4], [0.20, 2.35]], 2), 8, b.clone().multiply(xf(x, 0, z)), S);
}

// ---- south: three doors to the great hall ----------------------------------------------------------------------------------------------------------
const DOORS = [-11, 0, 11], DW = 3.5, DS = 10.4;                                // their middles, half their width, where their arches spring
{
  const W = SOUTH, S = { side: 's' }; flat('stone', outline([[-14.6, 0], ...DOORS.flatMap((c) => hole(c, DW, DS)), [14.6, 0], [14.6, YS + 0.2], [-14.6, YS + 0.2]]), W.O(0, 0), W.u, UP, ON({ k: 0.9 }, ON(WHITE, S)));
  for (const c of DOORS) {
    const e = hole(c, DW, DS); run('mala', W, e, false, pf(0.95, 0).l(0.95, 0.22).l(0.24, 0.22).l(0.24, 0), ON({ smooth: true }, GREEN)); run('art', W, e, false, pf(1.10, 0).band('gold').l(1.10, 0.24).band('rope').c(0.90, 0.32, 0.4, 3).band('gold').l(0.86, 0.20), { smooth: true }); run('art', W, e, false, pf(0.34, 0.20).band('gold').l(0.34, 0.30).band('bead').c(0.10, 0.30, 0.45, 3).band('gold').l(0.0, 0.10).l(0, 0), { smooth: true }); run('stone', W, e, false, pf(0, 0.01).l(0, -1.2), ON({ smooth: true }, WHITE)); shell(W, c, DS + DW + 0.85, 0.34, 0.80);
    for (const q of [-1, 1]) { const o = (y, d) => W.O(c + q * (DW + 0.02), y, d); picture('door', o(0.1, q > 0 ? -4.4 : -1.2), [0, 0, -q], UP, 3.2, 8.4, S); }      // its leaves stand open
  }
  for (const a of [-5.5, 5.5]) { picture('pilaster', W.O(a - 0.62, 1.7, 0.03), W.u, UP, 1.24, 7.3, ON({ k: 1.4 }, S)); panel(W, a - 0.70, a + 0.70, 1.62, 9.08); round('medal', 1.25, basis(W, a, 12.7, 0.08), S); run('art', W, circle(1.25, 32).map(([x, y]) => [a + x, y + 12.7]).reverse(), true, FRAME(0.36), { smooth: true }); }
  for (const a of [-18.8, 18.8]) { bird(W, a, 5.4, 3.8); }
  // the hall itself: its floor, its near columns, the painted distance
  plane('floor', [-HALF, FL, SZ + DEEP], [1, 0, 0], [0, 0, -1], 2 * HALF, DEEP - 1.2, ON({ k: 0.6, uv: (s, t) => [mix(-HALF, HALF, s) / TF, -mix(SZ + DEEP, SZ + 1.2, t) / TF] }, S)); for (const e of [-1, 1]) plane('stone', W.O(e * HALF, 0, e > 0 ? -DEEP : 0), [0, 0, -e], UP, DEEP, HH, ON({ k: 0.3 }, ON(WHITE, S))); plane('stone', [-HALF, FL + HH, SZ], [1, 0, 0], [0, 0, 1], 2 * HALF, DEEP, ON({ k: 0.3 }, ON(WHITE, S)));
  plane('ball', W.O(-HALF, 0, -DEEP), W.u, UP, 2 * HALF, HH, ON({ uv: (s, t) => { const a = mix(-HALF, HALF, s), y = FL + HH * t - 4.4, G = 180 / Math.PI; return [(Math.atan(a / 49) * G + 21) / 42, (Math.atan(y / Math.hypot(49, a)) * G + 10.8) / 22.6]; }, nu: 16, nv: 9 }, S));
  for (const a of [-5.5, 5.5]) column(-a, SZ + 2.5, HH - 0.1, 0.62, 'stone', S); lit(-HALF + 1, FL + 1, SZ + DEEP - 0.4, [2.0, 1.52, 1.02], [0, 14, 0], [2 * HALF - 2, 0, 0]);
}
chair(-7.6, 20.0, Math.PI, { side: 's' }); chair(7.6, 20.0, Math.PI, { side: 's' });

// ---- chandeliers of cut crystal ----------------------------------------------------------------------------------------------------------------------
function lustre(x, y, z) {                                                      // y: its great hoop
  const S = { side: z < 0 ? 'n' : 's' }, m = xf(x, y, z), up = (h) => xf(x, y + h, z), hoop = (r, h) => made('gold', pf(r - 0.09, h - 0.12).l(r + 0.09, h - 0.10).l(r + 0.12, h + 0.08).l(r - 0.05, h + 0.12).l(r - 0.09, h - 0.12), 28, m, S), ring = (r, h, i, n) => { const a = i / n * TAU; return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r]; };
  stick('gold', 0.08, CE - y - 4.6, 0.08, xf(x, (CE + y + 4.6) / 2, z), S); made('gold', pf(0.05, -0.80).l(0.16, -0.66).c(0.62, -0.30, 0.3, 3).c(0.95, -0.14, -0.3, 3).l(0.95, 0), 16, xf(x, CE - 0.10, z), S); made('gold', pf(0.05, 3.7).l(0.42, 3.9).c(0.56, 4.15, -0.3, 2).c(0.10, 4.6, 0.3, 3), 14, m, S);
  const ruby = (P, h) => turn('glass', P, 12, up(h), ON({ tint: [1.35, 0.10, 0.16], uv: () => [0, 0] }, S)); ruby(pf(0.10, 0).thru([[0.34, 0.45], [0.30, 0.95], [0.12, 1.35]], 2), 2.1); ruby(pf(0.10, 0).thru([[0.46, 0.60], [0.40, 1.15], [0.12, 1.65]], 2), 0.05); made('gold', pf(0.14, 1.62).c(0.34, 1.78, 0.3, 2).l(0.34, 1.86).c(0.12, 2.12, 0.3, 2), 12, m, S); made('gold', pf(0.03, -1.5).c(0.30, -1.2, 0.4, 2).l(0.12, -0.9).thru([[0.32, -0.45], [0.12, 0.06]], 2), 12, m, S);
  hoop(2.45, 0); hoop(1.62, 1.75); hoop(0.95, 3.1);
  for (const [r, h, n, big] of [[2.45, 0, 12, 0.92], [1.62, 1.75, 8, 0.84]]) for (let i = 0; i < n; i++) {
    const p = ring(r + 0.32, h + 0.20, i + 0.5, n), q = ring(r, h, i + 0.5, n), a = ring(r, h - 0.08, i, n), b = ring(r, h - 0.08, i + 1, n); pipe('gold', [[q[0], q[1], q[2]], [mix(q[0], p[0], 0.7), q[1] - 0.22, mix(q[2], p[2], 0.7)], [p[0], p[1] - 0.10, p[2]]], 0.035, null, { segs: 4, radial: 4, side: S.side }); pan(xf(...p), 0.70, S); wax(p[0], p[1] + 0.08, p[2], big, S); drop(p[0], p[1] - 0.34, p[2], 1.35, i % 3 ? undefined : [1.3, 0.12, 0.18], S);
    string(a, b, 0.40, 6, 0.80, S); if (r > 2) { string(ring(1.62, 1.68, i, n), a, 0.42, 8, 0.85, S); string(a, ring(0.24, -1.35, i, n), 0.42, 9, 0.85, S); } else string(ring(0.95, 3.0, i, n), a, 0.30, 7, 0.75, S);
  }
  for (let i = 0; i < 6; i++) string(ring(0.30, 4.1, i, 6), ring(0.95, 3.1, i, 6), 0.20, 5, 0.75, S); drop(x, y - 1.75, z, 2.0, [1.3, 0.12, 0.18], S); burn(x, y + 1.2, z, 0.45, WARM.map((v) => v * 5.4), true);      // its candles in one
}
const LUSTRES = ['lustre0', 'lustre1', 'lustre2', 'lustre3'];                          // (they step aside when they hang before the eye)
for (const q of [-1, 1]) { part(LUSTRES[q + 1]); lustre(q * 14.2, 7.4, -10.4); part(LUSTRES[q + 2]); lustre(q * 13.6, 7.4, 12.8); part(''); }

// ---- the table: eight sides of malachite and marble let into one another, a gilt edge, four griffins under it -----------------------------------------------------
const corners = (r) => { const k = r * Math.tan(Math.PI / 8); return [[k, r], [r, k], [r, -k], [k, -r], [-k, -r], [-r, -k], [-r, k], [-k, r]]; };
{
  const { reach, side } = TABLE, k = side * Math.tan(Math.PI / 8), face = outline([[0, 0], [side, 0], [side, k], [k, side], [0, side]]), top = corners(side); for (const sx of [1, -1]) for (const sz of [1, -1]) { const e = sx * sz > 0; flat('table', face, [0, TOP, 0], e ? [0, 0, sz] : [sx, 0, 0], e ? [sx, 0, 0] : [0, 0, sz], { k: 1.0, uv: (x, y) => [(e ? y : x) / reach, 1 - (e ? x : y) / reach] }); }
  sweep('art', top, true, pf(-0.26, TOP - 0.58).band('gold').l(0.02, TOP - 0.52).band('egg').c(0.22, TOP - 0.18, 0.25, 3).band('gold').l(0.26, TOP - 0.14).band('rope').c(0.08, TOP + 0.02, 0.3, 3).band('gold').l(-0.02, TOP), FLOORP(0), { vert: true, every: 2 }); const under = corners(side - 0.42); part('under');
  sweep('mala', under, true, pf(0, TOP - 1.18).l(0, TOP - 0.52), FLOORP(0), ON({ vert: true, every: 2 }, GREEN)); sweep('art', under, true, pf(-1.9, TOP - 1.48).band('gold').l(-0.14, TOP - 1.48).l(-0.02, TOP - 1.42).band('laurel').c(0.02, TOP - 1.14, 0.35, 3), FLOORP(0), { vert: true, every: 2 });
  for (let i = 0; i < 8; i++) { const m = xf(Math.sin(i / 8 * TAU) * (side - 0.42), TOP - 0.86, Math.cos(i / 8 * TAU) * (side - 0.42), i / 8 * TAU); round('round', 0.27, m.clone().multiply(xf(0, 0, 0.05)), {}); geo('things', new THREE.TorusGeometry(0.30, 0.05, 5, 14), m.clone().multiply(xf(0, 0, 0.04)), lump('gold')); for (const e of [-1, 1]) for (const [p, q] of [[0.34, 2.15], [2.15, 3.95]]) { const at = (t) => [e * mix(p, q, t), 0.20 - 0.40 * Math.sin(t * Math.PI), 0.06]; pipe('gold', [0, 0.17, 0.34, 0.5].map(at), [0.030, 0.085], m, { segs: 3, radial: 4 }); pipe('gold', [0.5, 0.66, 0.83, 1].map(at), [0.085, 0.030], m, { segs: 3, radial: 4 }); round('round', 0.15, m.clone().multiply(xf(e * q, 0.20, 0.07)), {}); } }
  const base = corners(8.4), y1 = FL + 0.62; sweep('art', base, true, pf(0.14, FL).band('gold').l(0.14, FL + 0.10).l(0.06, FL + 0.16).band('laurel').l(0.06, y1 - 0.12).band('gold').c(-0.06, y1, 0.4, 2).l(-0.30, y1), FLOORP(0), { vert: true, every: 2 }); flat('mala', outline(base.map(([x, z]) => [x, -z]).reverse()), [0, y1 - 0.01, 0], [1, 0, 0], [0, 0, -1], ON({ k: 0.6 }, GREEN));
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; use(at('wparts/griffin.part'), xf(Math.sin(a) * 7.0, y1, Math.cos(a) * 7.0, a, 0.62), { shift: [2, 0] }); stick('gold', 1.7, 0.16, 1.7, xf(Math.sin(a) * 7.0, TOP - 1.56, Math.cos(a) * 7.0, a)); }
  const m = xf(0, y1, 0); made('gold', pf(2.3, 0).l(2.3, 0.18).c(1.5, 0.42, -0.2, 3), 18, m); turn('mala', pf(1.45, 0.36).c(1.95, 1.25, 0.2, 5).c(1.20, 2.1, 0.15, 3).l(1.35, 2.3), 20, m, { uv: (t, q) => [t * 2, q.d / 5] }); part(''); cbox('ghost', 10.7, 0.44, 10.7, [0, TOP + 0.22, 0], { skip: 'b' });
}

// ---- what stands on the table: far on the left a candelabrum, on the right the samovar; near on the left tea and gingerbread, on the right a jewelled egg -----------------
{
  const x = -8.05, z = -4.75, m = xf(x, TOP, z, 0.3), N = 5; made('gold', pf(0.86, 0).l(0.86, 0.10).c(0.56, 0.26, -0.2, 3).c(0.20, 0.44, -0.3, 3).l(0.16, 0.62), 20, m); turn('mala', pf(0.15, 0.60).c(0.34, 0.95, 0.25, 3).c(0.14, 1.40, 0.2, 3), 14, m, { uv: (t, q) => [t, q.d / 4] }); made('gold', pf(0.15, 1.36).c(0.26, 1.50, 0.5, 3).l(0.12, 1.62).thru([[0.09, 2.1], [0.16, 2.5], [0.08, 2.75]], 2).c(0.20, 2.95, 0.3, 2).l(0.05, 3.0), 14, m);
  for (let i = 0; i < N; i++) { const a = i / N * TAU + 0.3, c = Math.cos(a), s = Math.sin(a), P = (r, h) => [c * r, h, s * r]; pipe('gold', [P(0.10, 2.15), P(0.48, 1.86), P(0.92, 2.02), P(1.02, 2.46)], [0.07, 0.05], m, { segs: 9, radial: 6 }); lath('gold', [P(0.42, 1.9), P(0.62, 2.22), P(0.44, 2.42), P(0.34, 2.24)], [0.14, 0.05], 0.05, m, { across: [-s, 0, c], segs: 6 }); const p = new V3(...P(1.02, 2.58)).applyMatrix4(m); pan(xf(p.x, p.y, p.z), 0.95); candle(p.x, p.y + 0.10, p.z, 0.92); for (let j = 0; j < 5; j++) { const b = j / 5 * TAU; drop(p.x + Math.cos(b) * 0.30, p.y - 0.12, p.z + Math.sin(b) * 0.30, 0.9, j === 2 ? [1.3, 0.12, 0.18] : undefined); } string([p.x, p.y - 0.08, p.z], [x, TOP + 2.05, z], 0.24, 6, 0.6); }
  pan(xf(x, TOP + 3.02, z), 1.0); candle(x, TOP + 3.10, z, 0.98);
}
{                                                                               // the samovar: gold, a teapot of blue and white on its crown, glasses of tea on the tray
  const x = 8.05, z = -4.75, m = xf(x, TOP, z, -0.5), { M } = local(m); made('silver', pf(1.72, 0.10).c(1.80, 0.16, 0.5, 2).l(1.74, 0.20).l(1.62, 0.07).l(0, 0.07), 32, m, { k: 0.3 }); made('silver', pf(1.62, 0).l(1.72, 0.10), 32, m);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.785; made('brass', pf(0.10, 0.06).c(0.13, 0.20, 0.4, 2).l(0.04, 0.26), 7, M(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55)); } made('brass', pf(0.80, 0.24).l(0.80, 0.34).c(0.42, 0.50, -0.2, 3).l(0.34, 0.72).c(0.52, 0.86, -0.2, 2).c(0.92, 1.42, 0.18, 4).c(0.98, 2.10, 0.10, 4).c(0.80, 2.42, 0.25, 3).l(0.86, 2.48).l(0.86, 2.56).c(0.48, 2.70, -0.2, 3).l(0.44, 3.0).c(0.60, 3.10, -0.2, 2).l(0.60, 3.18).l(0.42, 3.18), 26, m);
  for (let i = 0; i < 13; i++) { const a = i / 13 * TAU; lath('brass', [[Math.cos(a) * 0.62, 0.98, Math.sin(a) * 0.62], [Math.cos(a) * 0.96, 1.46, Math.sin(a) * 0.96], [Math.cos(a) * 1.00, 1.96, Math.sin(a) * 1.00], [Math.cos(a) * 0.86, 2.36, Math.sin(a) * 0.86]], [0.20, 0.16], 0.07, m, { across: [-Math.sin(a), 0, Math.cos(a)], segs: 5 }); } for (const y of [1.30, 2.18]) made('gold', pf(y < 2 ? 0.94 : 1.02, y).c(y < 2 ? 0.98 : 1.0, y + 0.10, 0.5, 2), 26, m);
  for (const e of [-1, 1]) { pipe('brass', [[e * 0.92, 2.10, 0], [e * 1.36, 2.22, 0], [e * 1.42, 1.76, 0], [e * 0.98, 1.62, 0]], 0.055, m, { segs: 9, radial: 6 }); pipe('ivory', [[e * 1.37, 2.12, 0], [e * 1.43, 1.98, 0], [e * 1.40, 1.80, 0]], 0.09, m, { segs: 4, radial: 7 }); }
  pipe('brass', [[0, 0.86, 0.60], [0, 0.90, 1.06], [0, 0.82, 1.22], [0, 0.62, 1.24]], [0.10, 0.07], m, { segs: 7, radial: 7 }); made('brass', pf(0.12, 0.92).c(0.12, 1.08, 0.5, 2).l(0.05, 1.10).l(0.05, 1.28), 8, M(0, 0, 1.02)); lath('gold', [[-0.24, 1.34, 1.02], [0, 1.28, 1.02], [0.24, 1.34, 1.02]], 0.12, 0.05, m, { across: [0, 0, 1], segs: 4 });
  const blue = [0.16, 0.30, 0.80]; made('cream', pf(0.30, 3.18).c(0.52, 3.52, 0.25, 4).c(0.26, 3.86, 0.25, 3).l(0.28, 3.90), 20, m, { k: 0.3 }); made('cream', pf(0.527, 3.44).c(0.527, 3.56, 0.3, 2), 20, m, { tint: blue }); made('cream', pf(0.29, 3.88).c(0.07, 4.04, 0.2, 3).l(0.07, 4.08), 14, m, { tint: blue }); made('gold', pf(0.05, 4.06).c(0, 4.22, 0.5, 3), 8, m); pipe('cream', [[0.40, 3.42, 0], [0.70, 3.56, 0], [0.80, 3.84, 0]], [0.10, 0.05], m, { segs: 6, radial: 7 }); pipe('gold', [[-0.42, 3.72, 0], [-0.76, 3.74, 0], [-0.74, 3.42, 0], [-0.46, 3.36, 0]], 0.045, m, { segs: 8, radial: 5 });
  const top = M(0.80, 3.98, 0).elements; steam.push({ at: [top[12], top[13] + 0.75, top[14]], w: 0.9, h: 2.0 });
}
const glassOfTea = (x, z, r, k) => {                                            // in a holder of pierced silver, on a saucer
  const m = xf(x, TOP, z, r, k); made('cream', pf(0.34, 0).l(0.36, 0.05).c(0.62, 0.13, -0.15, 2).l(0.60, 0.15).l(0.30, 0.09), 22, m, { tint: [0.20, 0.34, 0.86] }); made('gold', pf(0.61, 0.12).l(0.64, 0.14).l(0.60, 0.16), 22, m); turn('glass', pf(0.262, 0.12).l(0.278, 0.74).l(0, 0.74), 18, m, { tint: [1.30, 0.36, 0.05], uv: () => [0, 0] }); turn('glass', pf(0.278, 0.74).l(0.288, 0.95).l(0.268, 0.95).l(0.262, 0.75), 18, m, { tint: [1.0, 0.98, 0.95], uv: () => [0, 0] }); made('gold', pf(0.292, 0.93).c(0.286, 0.965, 0.5, 2), 18, m); made('cream', pf(0.13, 0.752).l(0, 0.756), 12, xf(new V3(0.06, 0, 0.05).applyMatrix4(m).x, TOP, new V3(0.06, 0, 0.05).applyMatrix4(m).z, r, k), { tint: [1.5, 1.35, 0.30] });
  made('silver', pf(0.29, 0.08).l(0.31, 0.12).l(0.31, 0.20), 18, m); made('silver', pf(0.31, 0.50).l(0.32, 0.56), 18, m); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; pipe('silver', [[Math.cos(a) * 0.305, 0.18, Math.sin(a) * 0.305], [Math.cos(a + 0.26) * 0.315, 0.36, Math.sin(a + 0.26) * 0.315], [Math.cos(a) * 0.31, 0.52, Math.sin(a) * 0.31]], 0.018, m, { segs: 3, radial: 3 }); } pipe('silver', [[0.31, 0.50, 0], [0.52, 0.48, 0], [0.50, 0.24, 0], [0.31, 0.20, 0]], 0.035, m, { segs: 8, radial: 5 });
};
glassOfTea(-6.75, 6.95, 0.5, 1.15); glassOfTea(9.55, -2.35, 2.2, 1.0);
{                                                                               // gingerbread and a honey cake on a stand
  const x = -8.15, z = 4.95, m = xf(x, TOP, z, 0.4), { M } = local(m); made('gold', pf(0.62, 0).l(0.62, 0.07).c(0.14, 0.24, -0.3, 3).thru([[0.10, 0.44], [0.17, 0.62], [0.11, 0.78]], 2).c(0.5, 0.92, -0.2, 2), 18, m); made('cream', pf(0.4, 0.88).c(1.42, 1.0, -0.06, 3).l(1.46, 1.07).l(1.38, 1.08).l(0, 0.98), 36, m, { k: 0.3 }); made('gold', pf(1.43, 1.02).c(1.44, 1.09, 0.5, 2), 36, m); round('plate', 1.30, M(0, 1.035, 0, 0, 1, -Math.PI / 2), {});
  const cake = (a0, a1, dx, dz) => { const R = 0.86, c = M(dx, 1.04, dz), n = 16; for (let l = 0; l < 6; l++) { const y0 = l * 0.105, side2 = (r, u, v, f, tint, k) => sheet('things', (s, t) => { const a = mix(a1, a0, s); return new V3(Math.cos(a) * r, mix(u, v, t), Math.sin(a) * r).applyMatrix4(c).toArray(); }, n, 1, 2, 0.1, { vert: true, tint, uv: (s, t) => of(f, 1)(s * 2 + l, t * k) }); side2(R, y0, y0 + 0.078, 'ginger', [1.25, 1.2, 1.1], 0.2); side2(R - 0.015, y0 + 0.078, y0 + 0.105, 'cream', [1.05, 1.0, 0.92], 0.1); for (const [a, e] of [[a0, 1], [a1, -1]]) for (const [u, v, f] of [[y0, y0 + 0.078, 'ginger'], [y0 + 0.078, y0 + 0.105, 'cream']]) sheet('things', (s, t) => { const r = e > 0 ? mix(R, 0, s) : mix(0, R, s); return new V3(Math.cos(a) * r, mix(u, v, t), Math.sin(a) * r).applyMatrix4(c).toArray(); }, 1, 1, 1, 0.1, { vert: true, flip: false, uv: (s, t) => of(f, 1)(s, t * 0.1 + l * 0.13) }); }
    const S1 = outline([[0, 0], ...Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n); return [Math.cos(a) * R, Math.sin(a) * R]; })]); flat('things', S1, new V3(0, 0.63, 0).applyMatrix4(c).toArray(), new V3(1, 0, 0).transformDirection(c).toArray(), new V3(0, 0, 1).transformDirection(c).toArray(), { flip: true, vert: true, tint: [1.12, 1.06, 0.98], uv: (a, b) => of('cream', 0.6)(a, b) }); for (let i = 0; i < 9; i++) { const a = mix(a0, a1, (i + 0.5) / 9); geo('things', new THREE.SphereGeometry(0.055, 7, 5), c.clone().multiply(xf(Math.cos(a) * 0.74, 0.66, Math.sin(a) * 0.74)), lump('crimson', [2.0, 0.7, 0.8])); } };
  cake(0.95, TAU - 0.1, 0, 0); cake(0.05, 0.62, 0.42, 0.24);
  const cookie = (name, a, b, r, ry, tilt) => { const c = xf(a, TOP + 0.10, b, ry, 1, tilt || 0), g = name === 'heart' ? outline(Array.from({ length: 30 }, (_, i) => { const t = i / 30 * TAU; return [0.052 * 16 * Math.sin(t) ** 3 * r, 0.052 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * r]; }).reverse()) : outline(circle(0.78 * r, 28)); const o = new V3(0, 0.09, 0).applyMatrix4(c).toArray(), u = new V3(1, 0, 0).transformDirection(c).toArray(), v = new V3(0, 0, -1).transformDirection(c).toArray(); flat('art', g, o, u, v, { k: 1.5, uv: (x1, y1) => spot(name, 0.5 + x1 / (1.75 * r), (name === 'heart' ? 0.50 : 0.5) + y1 / (1.75 * r)) }); const e = g.getPoints(1), q = of('ginger', 0.6); const pts = e.map((p) => [p.x, p.y]); for (let i = 0; i < pts.length; i++) { const p = pts[i], n = pts[(i + 1) % pts.length]; sheet('things', (s, t) => new V3(mix(n[0], p[0], s), mix(-0.10, 0.09, t), -mix(n[1], p[1], s)).applyMatrix4(c).toArray(), 1, 1, 0.1, 0.2, { vert: true, flip: true, uv: (s, t) => q(i * 0.1 + s * 0.1, t * 0.2) }); } };
  cookie('heart', -9.55, 2.75, 0.92, 0.35); cookie('round', -8.55, 7.05, 0.78, 0.2); cookie('round', -9.6, 6.6, 0.70, 0.9);
}
{                                                                               // the egg in its stand, a lacquer box with a troika, a fan of lace
  const x = 8.0, z = 4.75, m = xf(x, TOP, z, -0.4), { M } = local(m); made('gold', pf(0.78, 0).l(0.78, 0.08).c(0.50, 0.22, -0.2, 3).l(0.46, 0.30).c(0.14, 0.46, -0.3, 3).l(0.12, 0.70), 24, m); turn('mala', pf(0.72, 0.085).l(0.52, 0.215), 24, m, { uv: (t, q) => [t, q.d / 4] });
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, c = Math.cos(a), s = Math.sin(a); lath('gold', [[c * 0.10, 0.62, s * 0.10], [c * 0.40, 0.72, s * 0.40], [c * 0.66, 1.05, s * 0.66], [c * 0.78, 1.45, s * 0.78], [c * 0.90, 1.52, s * 0.90]], [0.20, 0.10], 0.07, m, { across: [-s, 0, c], segs: 8 }); }
  const E = through([[0.02, 0, 0], [0.42, 0.14, 0], [0.70, 0.60, 0], [0.70, 1.10, 0], [0.50, 1.66, 0], [0.22, 1.98, 0], [0.02, 2.06, 0]]); sheet('art', (s, t) => { const p = E.p(t), a = -s * TAU; return new V3(Math.cos(a) * p[0], 0.78 + p[1], Math.sin(a) * p[0]).applyMatrix4(m).toArray(); }, 30, 18, 4, 2.4, { vert: true, uv: (s, t) => spot('enamel', 0.01 + 0.98 * Math.abs(((s * 4) % 2) - 1), t * 0.62) });
  for (const [y, r] of [[0.70 + 0.78, 0.715], [1.34 + 0.78, 0.625]]) { made('gold', pf(r, y - 0.05).c(r, y + 0.07, 0.5, 3), 30, m); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; geo('things', new THREE.SphereGeometry(0.042, 6, 4), M(Math.cos(a) * (r + 0.045), y + 0.01, Math.sin(a) * (r + 0.045)), lump('cream', [1.5, 1.5, 1.5])); } } made('gold', pf(0.20, 2.76).l(0.22, 2.82).c(0.06, 2.95, -0.2, 2).l(0.05, 3.02), 12, m); geo('glass', new THREE.OctahedronGeometry(0.13, 1), M(0, 3.14, 0), { tint: [1.5, 1.5, 1.6] });
  // the box
  const b = xf(9.55, TOP, 2.45, 0.35), B = local(b); stick('ebony', 1.9, 0.62, 1.36, B.M(0, 0.33, 0)); stick('gold', 1.94, 0.05, 1.40, B.M(0, 0.44, 0)); plane('art', B.P(-0.90, 0.651, 0.64), B.D(1, 0, 0), B.D(0, 0, -1), 1.80, 1.28, { k: 2, uv: (s, t) => spot('lacquer', s, t) });
  // the fan
  const f = xf(6.75, TOP + 0.035, 7.6, 0.25), F = local(f), n = 26; for (let i = 0; i < n; i++) { const a0 = Math.PI * (0.06 + 0.88 * i / n), a1 = Math.PI * (0.06 + 0.88 * (i + 1) / n), h = (k) => (k % 2 ? 0.075 : 0.02); sheet('art', (s, t) => { const a = mix(a1, a0, s), r = mix(0.62, 1.62, t), y = mix(h(i + 1), h(i), s) * (0.4 + 0.6 * t); return F.P(Math.cos(a) * r, y, -Math.sin(a) * r); }, 1, 1, 0.2, 1, { vert: true, uv: (s, t) => { const a = mix(a1, a0, s), r = mix(0.62, 1.62, t) / 1.62; return spot('fan', 0.5 + Math.cos(a) * r * 0.488, 0.02 + Math.sin(a) * r * 0.96); } }); lath('ivory', [[0, 0.02, 0], [Math.cos((a0 + a1) / 2) * 0.70, 0.05, -Math.sin((a0 + a1) / 2) * 0.70]], [0.05, 0.12], 0.02, f, { across: [-Math.sin((a0 + a1) / 2), 0, -Math.cos((a0 + a1) / 2)], segs: 1 }); } made('gold', pf(0.09, 0).c(0, 0.10, 0.5, 2), 10, f); pipe('crimson', [[0, 0.03, 0], [0.25, 0.04, 0.35], [0.05, 0.04, 0.70], [0.30, 0.03, 0.95]], 0.025, f, { segs: 8, radial: 4 }); made('crimson', pf(0.03, 0).l(0.11, 0.42).l(0, 0.42), 8, f.clone().multiply(xf(0.30, 0.09, 0.95, 0.5, 1, Math.PI / 2 - 0.1)));
}

// ---- what moves: two troikas in the streets, people on the ice, three couples who waltz past the doors ----------------------------------------------------------
{
  const going = (name, file, p, turn, how) => { part(name); use(at('wparts/' + file + '.part'), xf(...p, turn), how.over ? { tint: [2.7, 2.35, 2.05] } : {}); part(''); pivots[name] = p; moves.push(ON({ part: name }, how)); };
  going('troika', 'troika', [72.8, STREET, -200], Math.PI, { from: [72.8, STREET, 10], to: [72.8, STREET, -520], time: 23, at: 0.30, swell: 0.04, over: 1 }); going('troika2', 'troika', [-76, STREET, -200], 0, { from: [-76, STREET, -520], to: [-76, STREET, 10], time: 29, at: 0.62, swell: 0.04, over: 1 });
  [[30, 58, 27, 0.10], [19, 40, -20, 0.55], [34, 66, 36, 0.62]].forEach(([rx, rz, time, start], i) => going('skate' + i, 'skate' + i, [0, ICE, -200 - 20 * i], 0, { ring: { at: [0, ICE, -292], r: [rx, rz], lean: 0.10 }, time, at: start, over: 1 }));
  for (let i = 0; i < 3; i++) going('pair' + i, 'pair' + i, [(i - 1) * 9, FL, 30.2], 0.6 + i * 2, { ring: { at: [0, FL, 30.4], r: [12.2, 1.5], spin: 3.4 }, time: 23, at: i / 3 });
}

// ---- for the game -------------------------------------------------------------------------------------------
{ const az = -36 * Math.PI / 180, up = 29 * Math.PI / 180, k = 1.63 * 1.1; lights.push([2, Math.sin(az) * Math.cos(up), Math.sin(up), -Math.cos(az) * Math.cos(up), 0.02, 0.62 * k, 0.80 * k, 1.18 * k, 0, 0, 0, 0, 0, 0]); }      // the moon through the windows
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = ON({ file: at('ws/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = ON({ file: at(`ws/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 82 }); two('art', 'n', { tile: 1, sharp: 8, q: 74, wide: 1024 }); two('art', 'r', { tile: 1, q: 76, wide: 1024 });
colour('velvet', { tile: 1, q: 80, wide: 512 }); two('velvet', 'n', { tile: 1, q: 72, wide: 512 }); two('velvet', 'r', { tile: 1, q: 74, wide: 256 });
colour('floor', { tile: 1, sharp: 8, q: 84 }); two('floor', 'n', { tile: 1, q: 72, wide: 512 }); two('floor', 'r', { tile: 1, q: 76, wide: 512 });
colour('stone', { tile: 1, q: 80, wide: 256 }); two('stone', 'n', { tile: 1, q: 70, wide: 256 }); two('stone', 'r', { tile: 1, q: 74, wide: 256 });
colour('mala', { tile: 1, sharp: 8, q: 84 }); two('mala', 'r', { tile: 1, q: 74, wide: 256 }); colour('drift', { tile: 1, q: 78, wide: 256 }); two('drift', 'n', { tile: 1, q: 72, wide: 256 }); two('drift', 'r', { tile: 1, q: 74, wide: 256 });
colour('table', { sharp: 8, q: 86, wide: 1856 }); two('table', 'r', { q: 80, wide: 512 }); colour('canvas', { q: 86 }); colour('frost', { q: 80, wide: 1024 });
colour('things', { q: 84 }); two('things', 'n', { q: 72, wide: 512 }); two('things', 'r', { q: 78, wide: 512 });
const GAIN = 1.0;
pics['ball-c'] = { file: at('wball/ball-c.png'), kind: 'colour', q: 85 }; mats.ball.glow = [1, 1, 1].map((v) => v * 3.4 * GAIN / Math.PI);
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 86, wide: 1792 }], ['church-c', 'colour', { sharp: 4, q: 86 }], ['town-c', 'colour', { sharp: 4, q: 84, wide: 3584 }], ['cover-r', 'two', { q: 84, wide: 1536 }]]) pics[n] = ON({ file: at('wview/' + n + '.png'), kind }, o);
const AZ = -5.8 * Math.PI / 180, EL = 7.4 * Math.PI / 180, layer = (n, a, k, o) => ON({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp }, o);
module.exports = {
  lights, pivots, split: 400, whole: ['table', 'floor', 'canvas', 'pane', 'frost', 'ball'],
  pack: {
    flames, fires, steam, simplify: { parts: {}, mats: { stone: 0.010, drift: 0.02 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, mirrored: [], env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-WX, FL, NZ - 1], [WX, CE, SZ]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, aside: LUSTRES, under: 11.3, bounds: { r: 16, y0: -4, y1: 13.5, tableR: 12.2, tableY: TOP, solid: [] },
      outdoor: false, vista: true, fog: '#1c2a4c', fogDensity: 0, hemi: ['#f6e6cc', '#5a4632'], lights: { hemi: 0.75, chand: 0, color: '#ffd09a', fire: 1 }, glow: 1.0,
      key: { from: [13, 17, 9], color: '#ffe6c4', power: 4.0 },
    },
    far: { eye: [0, 5.5, 0], sun: [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL)], low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [0.10, 0.14, 0.24], moon: { az: -5.8, el: 7.4, size: 0.80, light: [2.9, 2.9, 2.7], phase: [-0.35, 0.25, -0.90] }, stars: 220,
      sheets: [layer('church', 'cover-r', 0, { on: [[420, STREET], [420, 220]] }), layer('town', 'cover-r', 1, { walls: [-84, 84, -230], canal: [-44.8, 44.8, -230], on: [[0, ICE, 2, 0.35], [0, ICE, 2], [0.5, STREET, 2], [0, STREET, 1], [0, 190, 1]] })] },
    snow: { box: [-60, 60, -34, 30, -100, NZ - 6.6], n: 900, size: 0.20, fall: 2.6, wind: [0.7, 0.35], light: [0.62, 0.72, 0.95] },
    birds: [], moves,
  },
};
