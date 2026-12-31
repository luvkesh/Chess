'use strict';
// The Midnight Library: eight walls of old books on two floors under a dome of glass, where it is always midnight. A great
// window of stained glass (-z) looks over the roofs of an old university town to its clock tower, which strikes twelve
// (painted, ./library/far.py). Round the room from the window: a winding stair (north-east), a fire under the portrait of the
// owl (east), a lectern with Vida's poem of chess of 1527 (south-east), the doors (south), a reading table (south-west), a
// clock of the stars (west), a globe, a telescope and a ladder on its rail (north-west). Verses of the poem run round the
// gallery; on its corner posts stand the eight pieces of a back rank, and the same eight are drawn in stars in the dome, from
// which an orrery hangs.
// ../layout.js reads this; WORK lies in the folder that holds ls/ (library/surfaces.py), lview/ (../view.py), parts/ (the
// Salon's armchair), orn/ (its carved knight) and lparts/ (library/parts.py: the cat).
const path = require('path');
const L = require('../shapes.js');
const { mix, step, through, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, TABLE, STAIN } = require('./library/pictures.js');
const GLASS = require('./library/window.js');
const FAR = require('./library/far.json');
const { THREE, TAU, add3, rng, part, mat, geo, xf, mesh, sheet, plane, flat, outline, pf, sweep, turn, use, FLOORP, circle } = L;
const at = (f) => path.join(L.work, '..', f), V3 = THREE.Vector3;
const FL = -4.6, TOP = -0.46, GY = 10.7, EAVES = 24;                            // the floor, the table's top, the gallery's floor, where the dome begins
const RW = 24, RB = 22.3, RU = 22.8, RG = 19.5;                                 // how far from the middle: the walls, the fronts of the cases below and above, the gallery's edge
const CO = Math.cos(Math.PI / 8), TOE = Math.tan(Math.PI / 8), UP = [0, 1, 0], ON = (o, more) => Object.assign({}, o, more);
const lights = [], flames = [], fires = [], steam = [], halos = [], pivots = {}, moves = [];
const NAMES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
L.sides((x, y, z) => (Math.hypot(x, z) < 13 ? '' : NAMES[((Math.round(Math.atan2(x, -z) / TAU * 8) % 8) + 8) % 8]));
const GROUND = { side: 'ground' }, ROOF = { side: 'roof' };

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const worked = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o), carved = (n, o) => ON({ c: n + '-c', n: n + '-n', r: n + '-r' }, o);
const DRAWN = {
  art: [[0.350, 0.238, 0.120], carved('art', { gloss: 1.1, open: 0.15 })],
  book: [[0.182, 0.112, 0.062], carved('book', { gloss: 0.9 })],
  carpet: [[0.118, 0.067, 0.057], worked('carpet', { gloss: 0.3, sheen: [0.03, 0.035, 0.06] })],
  floor: [[0.121, 0.044, 0.013], worked('floor', { gloss: 1.2, open: 0.2 })],
  wood: [[0.079, 0.024, 0.008], worked('wood', { gloss: 1.15, open: 0.15 })],
  stone: [[0.524, 0.445, 0.308], worked('stone', { gloss: 0.6 })],
  table: [[0.090, 0.088, 0.039], carved('table', { gloss: 1.1, open: 0.3, top: 1 })],
  things: [[0.452, 0.361, 0.264], carved('things', { gloss: 1.1, open: 0.3 })],
  globe: [[0.30, 0.26, 0.17], { c: 'globe-c', rough: 0.34, gloss: 1.0, roll: 1 / 90 }],
  owl: [[0.24, 0.18, 0.11], { c: 'owl-c', rough: 0.42, gloss: 0.7 }],
  chair: [[0.114, 0.039, 0.017], carved('chair', { gloss: 1.15 })],
  lamp: [[0.4, 0.4, 0.3], { kind: 'view', c: 'stain-c', glow: [1, 1, 1] }],
  glass: [[0.6, 0.55, 0.5], { kind: 'crystal', stain: 1 }, { clear: true }],
  pane: [[0.5, 0.5, 0.5], { kind: 'pane', glow: [0.8, 0.8, 0.8] }, { clear: true }],
  stain: [[0.5, 0.5, 0.5], { kind: 'pane', c: 'stain-c', r: 'stain-r', stained: [1, 1, 1], glow: [0.5, 0.5, 0.5] }, { clear: true }],
  ghost: [[0.40, 0.36, 0.26], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe, lath } = stuffs(['walnut', 'gold', 'brass', 'iron', 'navy', 'emerald', 'paper', 'cream', 'leather', 'ebony', 'marble', 'fur', 'silver', 'ivory', 'wine', 'soot']);

// The painted sheet. A run of a moulding takes a whole number of motifs from its band.
const PIX = 2048, V = (y) => 1 - y / PIX;
{ const bands = {}; for (const [n, [y, h, m]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m, n: PIX / m }; for (const n of ['gold', 'cream', 'crimson']) { const [y, h, m] = BANDS[n]; bands[n] = { v0: V(y + h - 8), v1: V(y + 8), h: h - 16, m, n: PIX / m }; } L.trims({ w: 1, bands }); }
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PIX, V(y + 3 + (h - 6) * (1 - b))]; };
const picture = (name, o, u, v, w, h, opt) => plane('art', o, u, v, w, h, ON({ uv: (s, t) => spot(name, s, t) }, opt));
const round = (name, r, m, opt) => { const g = new THREE.CircleGeometry(r, r < 0.4 ? 14 : 36), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, ...spot(name, U.getX(i), U.getY(i))); geo('art', g, m, opt); };
const shine = (name, a, b) => { const [x, y, w, h] = STAIN.lamps[name]; return [(x + 4 + (w - 8) * a) / STAIN.w, 1 - (y + 4 + (h - 8) * (1 - b)) / STAIN.h]; };      // glass with a light behind it
const GRAIN = { tile: 5 }, ALONG = { tile: 5, rot: true }, ASHLAR = { tile: 5 };    // wood standing, wood lying, limestone

// ---- walls: a runs along each from its middle as one looks at it, y is the room's own height, d out of it --------------
// k counts them round the room from the window, by the right; k + 0.5 is the corner between two
const wall = (k, r) => { const q = k * Math.PI / 4, s = Math.sin(q), c = Math.cos(q), o = [s * r, 0, -c * r]; return { k, r, u: [c, 0, s], n: [-s, 0, c], o, side: NAMES[((Math.floor(k + 0.01) % 8) + 8) % 8], O: (a, y, d) => [o[0] + c * a - s * (d || 0), y, o[2] + s * a + c * (d || 0)] }; };
const basis = (W, a, y, d) => new THREE.Matrix4().makeBasis(new V3(...W.u), new V3(0, 1, 0), new V3(...W.n)).setPosition(...W.O(a, y, d));
const back = (W) => W.n.map((v) => -v), deeper = (W, d) => wall(W.k, W.r - d);
// a moulding on a wall: the path as one sees it goes up on the left, over and down on the right; its profile runs from the outside in
const run = (m, W, pts, closed, P, o) => sweep(m, pts.map(([a, y]) => [-a, y]).reverse(), closed, P, { O: W.o, U: W.u.map((v) => -v), V: UP, N: W.n }, ON({ vert: true, every: 3, side: W.side }, o));
const oblong = (a0, y0, a1, y1) => [[a0, y0], [a0, y1], [a1, y1], [a1, y0]];
const over = (c, r, y, n) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [c + Math.cos(a) * r, y + Math.sin(a) * r]; });      // half a circle, from left to right
const THIN = pf(0.09, 0).band('gold').l(0.09, 0.05).c(0, 0.10, 0.35, 2).l(-0.09, 0.05).l(-0.09, 0);
const FRAME = (w) => pf(w, 0).band('gold').l(w, 0.10 + w * 0.12).band('rope').c(w * 0.86, 0.16 + w * 0.16, 0.4, 3).band('gold').l(w * 0.80, 0.12 + w * 0.12).band('acanthus').c(w * 0.24, 0.10 + w * 0.30, 0.16, 4).band('bead').c(w * 0.10, 0.08 + w * 0.22, 0.45, 3).band('gold').l(0, 0.05);
// a box on a wall's frame: from a0 to a1 along it, y0 to y1, d0 to d1 out of it. skip: letters of f(ront) l r t(op) u(nderside)
function block(m, W, a0, a1, y0, y1, d0, d1, o) {
  o = o || {}; const S = o.skip || '', w = a1 - a0, h = y1 - y0, d = d1 - d0, q = ON({ vert: true, side: W.side, tile: 5 }, o), tall = ON(q, { nv: Math.max(1, Math.ceil(h / 3)) }), wide = ON(tall, { nu: Math.max(1, Math.ceil(w / 3)) }), lie = ON(q, { rot: !o.rot, nu: wide.nu });
  if (!S.includes('f')) plane(m, W.O(a0, y0, d1), W.u, UP, w, h, wide); if (!S.includes('l')) plane(m, W.O(a0, y0, d0), W.n, UP, d, h, tall); if (!S.includes('r')) plane(m, W.O(a1, y0, d1), back(W), UP, d, h, tall);
  if (!S.includes('t')) plane(m, W.O(a0, y1, d1), W.u, back(W), w, d, lie); if (!S.includes('u')) plane(m, W.O(a0, y0, d0), W.u, W.n, w, d, lie);
}
const corner = (r, j) => { const a = (j + 0.5) * Math.PI / 4; return [Math.sin(a) * r / CO, -Math.cos(a) * r / CO]; };      // (x, z) of the corner between walls j and j + 1, r from the middle to a wall
const EIGHT = [0, 1, 2, 3, 4, 5, 6, 7], ring = (r) => EIGHT.map((j) => corner(r, j));
// a moulding round the room: a goes towards the middle, b is its height; from the window's right round to its left, or all round
const around = (m, r, P, o) => sweep(m, ring(r), !!(o && o.all), P, FLOORP(0), ON({ vert: true, every: 3 }, o));
const local = (m) => ({ P: (x, y, z) => new V3(x, y, z).applyMatrix4(m).toArray(), D: (x, y, z) => new V3(x, y, z).transformDirection(m).toArray(), M: (x, y, z, ...r) => m.clone().multiply(xf(x, y, z, ...r)) });
// a carved part dressed in one of the stuffs
function dress(file, mx, stuff, o) { const nm = new THREE.Matrix3().getNormalMatrix(mx), v = new V3(), q = of(stuff, 0.5); for (const g of L.readPart(at(file))) { const pos = [], nor = [], uv = []; for (let i = 0; i < g.pos.length; i += 3) { uv.push(...q(g.pos[i] + g.pos[i + 2] * 0.6, g.pos[i + 1])); pos.push(...v.fromArray(g.pos, i).applyMatrix4(mx).toArray()); nor.push(...v.fromArray(g.nor, i).applyMatrix3(nm).normalize().toArray()); } mesh('things', pos, nor, uv, g.idx, null, ON({ shade: g.shade }, o)); } }

// ---- light -----------------------------------------------------------------------------------------------
const lit = (p, c, a, b, fire) => lights.push([1, ...p, 0, ...c, ...a, ...b, fire ? 1 : 0]);                 // a glowing rectangle; it shines to where a x b points
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);
const WARM = [80, 57, 34];
const ball = (r, m, S) => { const g = new THREE.SphereGeometry(r, 16, 10), U = g.attributes.uv; for (let i = 0; i < U.count; i++) { const y = U.getY(i); U.setXY(i, ...shine('bulb', 0.5 + 0.42 * Math.sin(y * Math.PI) * Math.cos(U.getX(i) * TAU), 0.12 + 0.76 * y)); } geo('lamp', g, m, S); };      // an opal globe
const candle = (x, y, z, big, o) => { made('ivory', pf(0.105 * big, 0).l(0.095 * big, 0.62 * big).l(0, 0.60 * big), 6, xf(x, y, z), ON({ tint: [1.35, 1.15, 0.92] }, o)); flames.push([x, y + 0.72 * big, z, L.inPart(), 0, 1.15 * big]); burn(x, y + 0.98 * big, z, 0.12, WARM, true); };

// ---- the floor: oak laid in herringbone; a round carpet of the stars ------------------------------------------------------
const TF = 5.6;
{
  const board = (x, z) => [x / TF, -z / TF], r0 = 14.6, r1 = RW;
  for (const k of EIGHT) { const W = wall(k, 0), half = r1 * TOE; sheet('floor', (s, t) => { const r = mix(r0, r1, t), a = (s * 2 - 1) * r * TOE; return [W.u[0] * a - W.n[0] * r, FL, W.u[2] * a - W.n[2] * r]; }, 2, 2, half * 2, r1 - r0, ON({ k: 1.0, at: (s, t) => [half + (s * 2 - 1) * mix(r0, r1, t) * TOE, (r1 - r0) * t], uv: (s, t) => { const r = mix(r0, r1, t), a = (s * 2 - 1) * r * TOE; return board(W.u[0] * a - W.n[0] * r, W.u[2] * a - W.n[2] * r); } }, GROUND)); }
  plane('floor', [-9.2, FL, 9.2], [1, 0, 0], [0, 0, -1], 18.4, 18.4, ON({ k: 0.3, uv: (s, t) => board(-9.2 + 18.4 * s, 9.2 - 18.4 * t) }, GROUND));
  const a0 = 8.8, a1 = 16, H = FL + 0.09, rows = [[a0, FL], [a0 + 0.04, H], [a0 + 2.4, H], [a1 - 2.4, H], [a1 - 0.04, H], [a1, FL]], n = 8, arc = Math.PI / 4;
  const row = (t) => { const i = Math.min(4, Math.floor(t * 5 + 1e-6)), k = t * 5 - i; return [mix(rows[i][0], rows[i + 1][0], k), mix(rows[i][1], rows[i + 1][1], k)]; };
  for (const k of EIGHT) {      // light falls on an eighth of it laid flat, its middle upwards
    const wide = a1 * Math.sin(arc / 2), low = a0 * Math.cos(arc / 2); sheet('carpet', (s, t) => { const [r, y] = row(t), q = (k + s - 0.5) * arc; return [Math.sin(q) * r, y, -Math.cos(q) * r]; }, n, 5, wide * 2, a1 - low, ON({ k: 1.1, at: (s, t) => { const r = row(t)[0], q = (s - 0.5) * arc; return [wide + Math.sin(q) * r, Math.cos(q) * r - low]; }, uv: (s, t) => [(k + s) / 8, 0.004 + 0.992 * (row(t)[0] - a0) / (a1 - a0)] }, GROUND));
  }
}

// ---- books --------------------------------------------------------------------------------------------------
// One shelf from a0 to a1 on a wall's frame, its board at y, `tall` the room over it. Some books are one of a set, some lean
// at the end of theirs, some lie; here and there something else stands between them.
const PAPER = of('paper', 0.6), gaps = [];                                      // gaps: [wall, a, y, d, room, height], filled below
function shelf(W, a0, a1, y, tall, seed, o) {
  o = o || {}; const r = rng(seed), list = [], S = { side: W.side }, end = a1 - 0.04; let x = a0 + 0.04, since = 9;
  while (x < end - 0.24) {
    const left = end - x; since++;
    if (since > 2 && r() < 0.13 && left > 1.6 && x > a0 + 0.5) { const w = 0.8 + r() * 0.4; if (r() < 0.45 && tall > 1.5) { list.push({ gap: w }); gaps.push([W, x + w / 2, y, w, tall, Math.floor(r() * 1e6)]); x += w; since = 0; continue; } const n = 3 + Math.floor(r() * 3), long = Math.min(left - 0.3, 1.25 + r() * 0.35); list.push({ lying: Array.from({ length: n }, (_, i) => ({ k: Math.floor(r() * 64), t: 0.24 + r() * 0.12, h: long * (1 - 0.07 * i - 0.05 * r()), off: r() * 0.1, g: 0.85 + r() * 0.3 })), x, w: long }); x += long + 0.05; since = 0; continue; }
    const set = r() < 0.66 ? 3 + Math.floor(r() * 5) : 1, k = Math.floor(r() * 64), h = tall * (0.68 + r() * 0.27), t = h / 8 * (1.15 + r() * 0.6), g = 0.84 + r() * 0.32; if (x + t >= end) break;
    for (let i = 0; i < set && x + t < end; i++) { const last = i === set - 1 && r() < 0.35 && x + t + 0.35 < end, lean = last ? 0.10 + 0.08 * r() : 0; list.push({ k, h: h * (1 + (set > 1 ? 0.006 : 0.02) * (r() - 0.5)), t, x, lean, d: (r() - 0.5) * (set > 1 ? 0.03 : 0.10), g: g * (1 + (r() - 0.5) * 0.06) }); x += t + 0.004 + lean * h; if (last) { list.push({ gap: 0 }); break; } }
  }
  const pos = [], nor = [], uv = [], idx = [], tint = [], P2 = [], N2 = [], U2 = [], I2 = [], n = o.fine ? 4 : 3, dep = o.deep || 1.0, up = y < 4.5;
  const put = (a, h, d, m, q, g) => { pos.push(...W.O(a, y + h, d)); nor.push(W.u[0] * m[0] + W.n[0] * m[2], m[1], W.u[2] * m[0] + W.n[2] * m[2]); uv.push(...q); tint.push(g, g, g); };
  const page = (a, b, h, d0, d1) => { const s = P2.length / 3; for (const [p, q] of [[a, d0], [b, d0], [a, d1], [b, d1]]) { P2.push(...W.O(p, y + h, q)); N2.push(0, 1, 0); U2.push(...PAPER(p * 0.4, q * 0.4)); } I2.push(s, s + 1, s + 2, s + 1, s + 3, s + 2); };
  list.forEach((b, j) => {
    if (b.gap !== undefined) return;
    if (b.lying) {
      let h = 0; for (const q of b.lying) { const u0 = (q.k % 32) / 32, v0 = q.k < 32 ? 0.5 : 0, s = pos.length / 3, x0 = b.x + q.off, d = -0.12; for (let i = 0; i <= n; i++) { const e = (i / n - 0.5) * 2, sn = Math.sin(e), cs = Math.cos(e); for (const v of [0, 1]) put(x0 + v * q.h, h + (sn / Math.sin(1) + 1) * q.t / 2, d + (cs - Math.cos(1)) * q.t * 0.4, [0, sn, cs], [u0 + (0.04 + 0.92 * i / n) / 32, v0 + 0.004 + (1 - v) * 0.492], q.g); if (i < n) idx.push(s + i * 2, s + i * 2 + 1, s + i * 2 + 2, s + i * 2 + 1, s + i * 2 + 3, s + i * 2 + 2); }
        for (const [v, m] of [[0, -1], [1, 1]]) { const e = P2.length / 3; for (const [p, z] of [[0.03, d], [q.t - 0.03, d], [0.03, d - dep], [q.t - 0.03, d - dep]]) { P2.push(...W.O(x0 + v * q.h, y + h + p, z)); N2.push(W.u[0] * m, 0, W.u[2] * m); U2.push(...PAPER(p, z)); } I2.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); }
        h += q.t; if (up) { const c = pos.length / 3; for (const [a, z] of [[0, d], [q.h, d], [0, d - dep], [q.h, d - dep]]) put(x0 + a, h, z, [0, 1, 0], [u0 + 0.10 / 32, v0 + 0.03], q.g); idx.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); } }
      return;
    }
    const u0 = (b.k % 32) / 32, v0 = b.k < 32 ? 0.5 : 0, s = pos.length / 3, d = -0.12 + b.d, sl = (h) => h * b.lean;
    for (let i = 0; i <= n; i++) { const e = (i / n - 0.5) * 2, sn = Math.sin(e), cs = Math.cos(e); for (const v of [0, 1]) put(b.x + (sn / Math.sin(1) + 1) * b.t / 2 + sl(v * b.h), v * b.h, d + (cs - Math.cos(1)) * b.t * 0.4, [sn, 0, cs], [u0 + (0.04 + 0.92 * i / n) / 32, v0 + 0.004 + v * 0.492], b.g); if (i < n) idx.push(s + i * 2, s + i * 2 + 2, s + i * 2 + 1, s + i * 2 + 1, s + i * 2 + 2, s + i * 2 + 3); }
    // its covers, where a neighbour does not hide them, and the edges of its leaves, seen from above
    for (const [q, m, e] of [[list[j - 1], -1, 0], [list[j + 1], 1, b.t]]) { const h0 = q && q.h && !q.lean ? q.h : q && q.lying && m > 0 ? q.lying.reduce((a, c) => a + c.t, 0) : 0; if (h0 > b.h - 0.05 && !b.lean) continue; const c = pos.length / 3; for (const [h, z] of [[h0, 0], [b.h, 0], [h0, -dep], [b.h, -dep]]) put(b.x + e + sl(h), h, d + z, [m, 0, 0], [u0 + 0.10 / 32, v0 + 0.03 + 0.4 * h / b.h], b.g); idx.push(c, c + 1, c + 2, c + 1, c + 3, c + 2); }
    if (up) page(b.x + sl(b.h) + 0.02, b.x + sl(b.h) + b.t - 0.02, b.h - 0.03, d - 0.02, d - dep);
  });
  mesh('book', pos, nor, uv, idx, null, ON({ tint }, S)); mesh('things', P2, N2, U2, I2, null, S);
}

// A bookcase between a0 and a1: its back, boards with a gilt bead, an arched head. rows: [the board's top, the room over it]
const DEPTH = 1.5, dark = [0.55, 0.55, 0.55];
function bookcase(W, a0, a1, rows, top, seed, o) {
  o = o || {}; const S = { side: W.side }, w = a1 - a0, y0 = rows[0][0], c = (a0 + a1) / 2, spring = top - 1.15, inner = (u, a, d, n) => plane('wood', W.O(a, y0, d), u, UP, DEPTH, top - y0, ON(ON({ vert: true, nv: rows.length, nu: 1 }, GRAIN), S));
  plane('wood', W.O(a0, y0, -DEPTH), W.u, UP, w, top - y0, ON(ON({ vert: true, nu: 2, nv: rows.length * 2, tint: dark }, GRAIN), S)); inner(back(W), a0, 0); inner(W.n, a1, -DEPTH);
  rows.forEach(([y, tall], i) => {
    const e = ON(ON({ vert: true, nu: 2 }, ALONG), S); plane('wood', W.O(a0, y, 0), W.u, back(W), w, DEPTH, e); if (i) { if (y > 2) plane('wood', W.O(a0, y - 0.16, -DEPTH), W.u, W.n, w, DEPTH, e); run('art', W, [[a0, y - 0.16], [a1, y - 0.16]], false, pf(0.16, 0).band('bead').c(0, 0, 0.35, 2)); }
    shelf(W, a0, a1, y, tall, seed * 31 + i * 7, o);
  });
  const n = 10, rise = 0.75, head = Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [c + Math.cos(a) * w / 2, spring + Math.sin(a) * rise]; });
  flat('wood', outline([[a0, top], ...head, [a1, top]].map(([a, y]) => [a - a0, y])), W.O(a0, 0, 0.02), W.u, UP, ON(ON({ vert: true }, ALONG), S)); run('art', deeper(W, 0.02), head, false, pf(0.13, 0).band('gold').l(0.13, 0.06).c(0.0, 0.10, 0.35, 2).l(-0.02, -0.10), {});
}
const LOW = [[-4.1, 2.6], [-1.34, 2.1], [0.92, 2.0], [3.08, 1.9], [5.14, 1.8], [7.1, 1.7]], HIGH = [[11.1, 2.0], [13.26, 1.95], [15.36, 1.85], [17.36, 1.75], [19.26, 1.6]], LT = 8.95, HT = 20.95;
// posts between the cases, each with a slender turned column before it, brass at its foot and head
function upright(W, a, w, y0, y1) {
  const S = { side: W.side }; block('wood', W, a - w / 2, a + w / 2, y0, y1, -0.2, 0.14, { skip: 'tu' }); const m = basis(W, a, 0, 0.16), arc = [0, Math.PI];
  turn('wood', pf(0.17, y0 + 0.5).thru([[0.15, (y0 + y1) / 2], [0.12, y1 - 0.75]], 2), 6, m, ON({ arc, uv: (t, q) => [t * 0.15 + a * 0.13, q.d / 5] }, S)); for (const P of [pf(0.24, y0).l(0.24, y0 + 0.28).c(0.18, y0 + 0.52, 0.3, 2), pf(0.13, y1 - 0.78).c(0.16, y1 - 0.62, 0.4, 2).c(0.27, y1 - 0.2, -0.2, 2).l(0.27, y1)]) turn('things', P, 6, m, ON({ arc, uv: (t, q) => of('gold', 0.6)(t * 2, q.d) }, S));
}
const BAYS = [[-8.25, -3.08], [-2.58, 2.58], [3.08, 8.25]];
function cases(k, r, rows, top, seed, bays, posts) { const W = wall(k, r); bays.forEach(([a0, a1], i) => bookcase(W, a0, a1, rows, top, seed + i * 13)); for (const [a, w] of posts) upright(W, a, w, rows[0][0], top); }
const ALL = [[-2.83, 0.5], [2.83, 0.5], [-8.38, 0.26], [8.38, 0.26]];
for (const k of [1, 3, 5, 7]) cases(k, RB, LOW, LT, 100 * k + 3, BAYS, ALL);
for (const k of [1, 2, 3, 4, 5, 6, 7]) cases(k, RU, HIGH, HT, 100 * k + 57, BAYS, ALL);
cases(2, RB, LOW, LT, 251, [[-8.25, -4.75], [4.75, 8.25]], [[-8.38, 0.26], [8.38, 0.26], [-4.6, 0.3], [4.6, 0.3]]);                      // beside the fire
cases(4, RB, LOW, LT, 451, [[-8.25, -4.55], [4.55, 8.25]], [[-8.38, 0.26], [8.38, 0.26], [-4.4, 0.3], [4.4, 0.3]]);                      // the doors
cases(6, RB, LOW, LT, 651, [[-8.25, -3.75], [3.75, 8.25]], [[-8.38, 0.26], [8.38, 0.26], [-3.6, 0.3], [3.6, 0.3]]);                      // the clock

// foot, cornices, the moon's phases round the foot of the dome: full in the middle of every wall
around('art', RB, pf(0.42, FL).band('gold').l(0.42, FL + 0.08).l(0.30, FL + 0.10).band('cream').l(0.30, FL + 0.38).band('gold').c(0.16, -4.10, 0.3, 2).l(-0.2, -4.10));
around('art', RB, pf(-0.1, LT - 0.02).band('gold').l(0.16, LT - 0.02).l(0.16, LT + 0.10).band('laurel').c(0.42, LT + 0.42, 0.18, 3).band('gold').l(0.48, LT + 0.44).l(0.48, LT + 0.54).band('egg').c(0.80, LT + 0.80, 0.25, 3).band('gold').l(0.86, LT + 0.82).l(0.86, LT + 0.98).l(0.7, 10.02));
around('art', RU, pf(0.36, GY).band('gold').l(0.36, GY + 0.07).l(0.26, GY + 0.09).band('cream').l(0.26, GY + 0.32).band('gold').c(0.14, 11.1, 0.3, 2).l(-0.2, 11.1));
around('art', RU, pf(-0.1, HT - 0.02).band('gold').l(0.18, HT - 0.02).l(0.18, HT + 0.10).band('acanthus').c(0.62, HT + 0.66, -0.2, 4).band('gold').l(0.70, HT + 0.68).l(0.70, 21.75));
{
  const len = 2 * RU * TOE, [y, h] = BANDS.moons, O = { all: 1, every: 5 }; plane('wood', [-RU * TOE - 0.4, 21.75, -RW], [1, 0, 0], [0, 0, 1], 2 * RU * TOE + 0.8, RW - RU + 0.7, ON({ vert: true, nu: 4, side: 'n' }, ALONG));
  around('art', RU, pf(0.70, 21.75).band('gold').l(0.78, 21.77).band('rope').c(0.66, 21.92, 0.45, 3).band('gold').l(0.60, 21.95), O);
  around('art', RU, pf(0.60, 21.95).l(0.60, 23.65), ON(O, { uv: (q, r) => [q / len * 0.5 + 1 / 32, mix(V(y + h - 2), V(y + 2), r.v)] }));
  around('art', RU, pf(0.60, 23.65).band('gold').l(0.68, 23.67).band('bead').c(0.68, 23.81, 0.45, 3).band('gold').l(0.74, 23.83).band('egg').c(1.02, 24.02, 0.25, 3).band('gold').l(1.08, 24.04).l(1.08, 24.16).l(0.2, 24.16), O);
}

// the piers in the corners: a climbing stem with chess pieces in its loops
const collar = (W, w, P) => sweep('art', [[w, 0.7], [w, 0], [-w, 0], [-w, 0.7]], false, P, { O: W.O(0, 0, 0), U: W.u, V: back(W), N: UP }, { vert: true, every: 4, side: W.side });      // a moulding round the front of one
for (const k of EIGHT) {
  const W = wall(k + 0.5, RB / CO - 0.80), S = { side: W.side }, w = 0.72; block('wood', W, -w, w, FL, LT, -0.7, 0, { skip: 'tu' }); picture('pilaster', W.O(-0.55, 0.30, 0.02), W.u, UP, 1.10, 7.88, ON({ vert: true, nv: 5 }, S)); run('art', W, oblong(-0.52, -3.5, 0.52, -0.1), true, THIN); round('cushion', 0.30, basis(W, 0, -1.8, 0.03), S);
  collar(W, w, pf(0.26, FL).band('gold').l(0.26, FL + 0.08).l(0.18, FL + 0.10).band('cream').l(0.18, FL + 0.44).band('gold').c(0.0, FL + 0.62, 0.3, 2)); collar(W, w, pf(0, LT - 0.52).band('gold').l(0.10, LT - 0.50).band('bead').c(0.10, LT - 0.36, 0.45, 3).band('gold').l(0, LT - 0.34));
  collar(W, w, pf(0, LT - 0.10).band('gold').l(0.10, LT).band('laurel').c(0.26, LT + 0.42, 0.18, 3).band('gold').l(0.30, LT + 0.54).band('egg').c(0.48, LT + 0.80, 0.25, 3).band('gold').l(0.52, LT + 0.82).l(0.52, 10.02));
  const T = wall(k + 0.5, RU / CO - 0.75); block('wood', T, -0.55, 0.55, GY, HT + 0.8, -0.7, 0, { skip: 'tu' }); picture('pilaster', T.O(-0.44, 12.2, 0.02), T.u, UP, 0.88, 6.3, ON({ vert: true, nv: 3 }, S)); run('art', T, oblong(-0.38, 18.9, 0.38, 20.4), true, THIN);
  collar(T, 0.55, pf(0.18, GY).band('gold').l(0.18, GY + 0.06).band('cream').l(0.12, GY + 0.32).band('gold').c(0, 11.16, 0.3, 2)); collar(T, 0.55, pf(0, HT - 0.02).band('gold').l(0.10, HT).band('acanthus').c(0.42, HT + 0.66, -0.2, 4).band('gold').l(0.48, HT + 0.68).l(0.48, 21.75));
}

// ---- the great window: tracery of limestone, stained glass, a seat under it -------------------------------------------------
const NORTH = wall(0, RW), DEEP = 1.2, JAMB = 0.30;
{
  const S = { side: 'n' }, half = 10.8, hole = GLASS.arch(JAMB), rose = [0, 18.95, 2.15], disc = (r, n) => circle(r, n).map(([x, y]) => [rose[0] + x, rose[1] + y]), P = (pts) => { const p = new THREE.Path(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
  { const s = outline([[-half, FL], [half, FL], [half, 21.8], [-half, 21.8]]); s.holes.push(P(hole), P(disc(rose[2], 36))); flat('stone', s, NORTH.O(0, 0, 0), NORTH.u, UP, ON({ k: 1.1 }, ON(ASHLAR, S))); }
  // the reveal, its mouldings one behind the other
  const frame = hole; run('stone', NORTH, frame, false, pf(0.56, 0).l(0.56, 0.10).c(0.38, 0.22, 0.4, 3).l(0.32, 0.12).c(0.10, 0.12, -0.35, 4).l(0.06, 0.20).c(-0.02, 0.12, 0.4, 2).l(-0.02, -0.30), ON({ smooth: true, every: 9 }, ON(ASHLAR, S)));
  run('stone', deeper(NORTH, -0.30), frame, false, pf(-0.02, 0).c(-0.14, -0.10, 0.4, 3).l(-0.10, -0.30).c(0, -0.45, -0.3, 3).l(0, -0.90), ON({ smooth: true }, ON(ASHLAR, S)));
  // the plate of tracery
  const Z = deeper(NORTH, -DEEP + 0.05), F = { O: Z.o, U: Z.u, V: UP, N: Z.n }, holes = GLASS.openings(); { const s = outline(hole); for (const h of holes) s.holes.push(P(h.pts)); flat('stone', s, Z.O(0, 0, 0), Z.u, UP, ON({ k: 1.6 }, ON(ASHLAR, S))); }
  for (const h of holes) sweep('stone', h.pts, true, h.kind === 'eye' ? pf(0, -0.40).l(0, -0.10).l(-0.06, 0) : pf(0, -0.40).l(0, -0.20).l(-0.10, -0.06).l(-0.10, 0.03).c(-0.17, 0.0, 0.4, 2), F, ON({ vert: true, smooth: true }, ON(ASHLAR, S)));
  for (const [x, top] of [[-4.83, 7.15], [-1.61, 8.75], [1.61, 8.75], [4.83, 7.15]]) {      // a shaft before each mullion
    const m = basis(Z, x, 0, 0.02), o = ON({ arc: [0, Math.PI], uv: (t, q) => [t * 0.1 + x, q.d / 5] }, S); turn('stone', pf(0.21, GLASS.SILL).l(0.21, GLASS.SILL + 0.30).c(0.13, GLASS.SILL + 0.52, 0.35, 3).l(0.12, 3).l(0.12, top - 0.55).l(0.16, top - 0.50).l(0.12, top - 0.44).c(0.24, top - 0.08, -0.2, 3).l(0.24, top + 0.06).l(0, top + 0.06), 6, m, o);
  }
  plane('stain', Z.O(GLASS.GLASS.x, GLASS.GLASS.y, -0.30), Z.u, UP, GLASS.GLASS.w, GLASS.GLASS.h, ON({ vert: true, uv: (s, t) => [s * GLASS.GLASS.w * 60 / STAIN.w, 1 - (1016 - t * GLASS.GLASS.h * 60) / STAIN.h] }, S));
  // the rose above it: sixteen lights round eight round a knight
  { const [cx, cy, R] = rose, W = deeper(NORTH, -0.75), O = [cx, cy, W.o[2]], f = { O, U: [1, 0, 0], V: UP, N: [0, 0, 1] }, Q = STAIN.rose, hoop = (r, w, d) => sweep('stone', circle(r, 32), true, pf(w / 2, -0.2).l(w / 2, d * 0.5).l(w / 4, d).l(-w / 4, d).l(-w / 2, d * 0.5).l(-w / 2, -0.2), f, ON({ vert: true, smooth: true }, ON(ASHLAR, S)));
    run('stone', NORTH, disc(R, 36).reverse(), true, pf(0.46, 0).l(0.46, 0.10).c(0.28, 0.22, 0.4, 3).l(0.22, 0.10).c(0, 0.0, -0.3, 3).l(0, -1.0), ON({ smooth: true }, ON(ASHLAR, S)));
    flat('stain', outline(circle(R, 32)), [cx, cy, W.o[2] - 0.12], [1, 0, 0], UP, ON({ vert: true, uv: (x, y) => [(Q[0] + x / R * Q[2] * 1.0) / STAIN.w, 1 - (Q[1] - y / R * Q[2] * 1.0) / STAIN.h] }, S));
    hoop(0.275 * R, 0.10, 0.12); hoop(0.69 * R, 0.11, 0.14); hoop(0.915 * R, 0.09, 0.12); const bar = (r0, r1, a, w) => lath('marble', [r0, r1].map((r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, W.o[2] + 0.02]), w, 0.20, null, { across: [-Math.sin(a), Math.cos(a), 0], segs: 1, side: 'n' });
    for (let i = 0; i < 8; i++) bar(0.275 * R, 0.69 * R, (i + 0.5) / 8 * TAU, 0.10); for (let i = 0; i < 16; i++) bar(0.69 * R, 0.915 * R, (i + 0.5) / 16 * TAU, 0.07); }
  // the seat: a panelled chest the width of the window, cushions of midnight blue
  const y1 = -2.12, W = NORTH, D = 2.05; block('stone', W, -8.9, 8.9, y1, GLASS.SILL - JAMB, 0, 0.12, { skip: 'lru' }); run('stone', W, [[-8.7, GLASS.SILL - JAMB], [8.7, GLASS.SILL - JAMB]], false, pf(0.02, -1.2).l(0.02, 0.36).c(-0.12, 0.36, 0.4, 2).l(-0.22, 0.22).l(-0.30, 0.12), ON({ every: 4 }, ASHLAR));
  block('wood', W, -8.45, 8.45, FL, y1, 0, D, { skip: 'ulr', rot: true }); run('art', W, [[-8.4, y1], [8.4, y1]], false, pf(0.10, D - 1).band('gold').l(0.10, D + 0.14).band('rope').c(-0.10, D + 0.14, 0.45, 3).band('gold').l(-0.14, D), { every: 3 });
  for (let i = 0; i < 5; i++) { const c = (i - 2) * 3.3; run('art', deeper(W, D), oblong(c - 1.45, FL + 0.55, c + 1.45, y1 - 0.45), true, THIN); block('art', deeper(W, D), c - 1.36, c + 1.36, FL + 0.64, y1 - 0.54, 0, 0.012, { skip: 'lrtu', uv: (s, t) => [0.2 + s * 0.1, V(888) + (t - 0.5) * 0.015] }); stick('navy', 3.18, 0.44, 1.86, basis(W, c, y1 + 0.32, D / 2 + 0.08), ON({ r: 0.15 }, S)); }
  const pillow = (a, d, s, r, tilt) => { const m = basis(W, a, y1 + 0.52 + s * 0.44, d).multiply(xf(0, 0, 0, r, s, -0.42, tilt)); for (const e of [-1, 1]) sheet('art', (p, q) => { const x = p * 2 - 1, y = q * 2 - 1, h = 0.22 * Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - y ** 4))) * e, k = 1 - 0.08 * (1 - Math.abs(x * y)); return new V3(x * 0.62 * k * e, y * 0.62 * k, h).applyMatrix4(m).toArray(); }, 5, 5, 1.2, 1.2, ON({ vert: true, uv: (p, q) => spot('cushion', p, q) }, S)); };
  pillow(-7.0, 0.62, 1.25, 0.35, 0.10); pillow(-5.7, 0.70, 1.05, -0.2, -0.16); pillow(7.0, 0.62, 1.25, -0.35, -0.12); pillow(3.6, 0.72, 1.1, 0.15, 0.2);
  const book = basis(W, -3.2, y1 + 0.58, 1.05).multiply(xf(0, 0, 0, 0.5)); stick('wine', 1.25, 0.07, 0.86, book, S); for (const e of [-1, 1]) sheet('art', (s, t) => new V3((e > 0 ? s : s - 1) * 0.60, 0.05 + 0.10 * Math.sin((e > 0 ? s : 1 - s) * 2.6 + 0.25), (0.5 - t) * 0.80).applyMatrix4(book).toArray(), 4, 1, 0.6, 0.8, ON({ vert: true, uv: (s, t) => spot('page', (e > 0 ? 0.5 : 0) + s * 0.5, t) }, S));
}

// ---- the gallery: verses on its front, a rail of brass, the back rank on its corner posts ---------------------------------------
const VERSES = 7, KERB = 11.2, RAIL = 13.0;
{
  around('art', RG, pf(-2.9, 10.0).band('stars').l(-1.62, 10.0).band('gold').l(-1.50, 10.0).band('stars').l(-0.22, 10.0).band('gold').l(-0.18, 9.64).band('rope').c(0.02, 9.72, 0.5, 3).band('gold').l(0, 9.78));
  around('art', RG, pf(0, 10.86).band('gold').l(0.06, 10.88).band('bead').c(0.06, 10.98, 0.45, 2).band('gold').l(0.10, 11.0).c(0.14, KERB, 0.35, 2).l(-0.34, KERB).l(-0.34, GY)); around('wood', RG, pf(-0.34, GY).l(-3.35, GY), ALONG);
  around('wood', RG, pf(-0.32, RAIL).c(0.10, RAIL, 0.25, 3).c(0.10, RAIL + 0.16, 0.45, 2).c(-0.32, RAIL + 0.16, 0.12, 3).c(-0.32, RAIL, 0.45, 2), ON({ smooth: false }, ALONG));
  for (let k = 1; k <= VERSES; k++) {
    const W = wall(k, RG), S = { side: W.side }, w = 1024 / 72 * 1.08; block('art', W, -RG * TOE, RG * TOE, 9.78, 10.86, -0.01, 0, { skip: 'lrtu', uv: (s, t) => [0.3 + s * 0.2, V(888) + (t - 0.5) * 0.01] }); picture('verse' + (k - 1), W.O(-w / 2, 9.78, 0.012), W.u, UP, w, 1.08, ON({ vert: true, nu: 6 }, S));
    const n = 24, m = W, o = ON({}, S); for (let i = 0; i <= n; i++) { const a = -7.35 + 14.7 * i / n, b = basis(m, a, 0, -0.11); if (i % 2) made('brass', pf(0.05, KERB).l(0.05, RAIL), 4, b, o); else made('brass', pf(0.12, KERB).c(0.05, KERB + 0.26, -0.2, 2).l(0.05, KERB + 0.80).c(0.05, KERB + 1.10, 0.5, 3).l(0.05, RAIL), 5, b, o); }
    for (const a of [-8.1, -2.83, 2.83, 8.1]) {      // carved brackets under it
      const B = wall(k, RB), Q = through([[0.05, 7.7, 0], [0.18, 8.35, 0], [0.62, 8.95, 0], [1.35, 9.22, 0], [2.05, 9.38, 0], [2.42, 9.72, 0], [2.45, 10.0, 0]]), pt = Array.from({ length: 11 }, (_, i) => Q.p(i / 10)), hw = 0.20; for (const e of [-1, 1]) flat('wood', outline([[0, 7.7], ...pt.map((p) => [p[0], p[1]]), [0, 10]]), B.O(a + e * hw, 0, 0), B.n, UP, ON({ vert: true, flip: e < 0 ? false : true, tile: 5 }, S));
      sheet('art', (s, t) => { const p = Q.p(t); return B.O(a + (0.5 - s) * 2 * hw, p[1], p[0]); }, 1, 10, 0.4, 3.6, ON({ vert: true, uv: (s, t) => [t * 9 * 128 / PIX, V(1.5 + 125 * s)] }, S));
    }
  }
  // a post at each corner of the rail, on it a piece of the back rank, from the window's left round to its right
  const R0 = () => pf(0.42, 0).l(0.42, 0.14).c(0.30, 0.34, -0.25, 3).l(0.30, 0.42), top = {
    rook: (m, S) => { made('gold', pf(0.42, 0).l(0.42, 0.14).c(0.24, 0.36, -0.2, 3).l(0.20, 0.95).c(0.32, 1.12, -0.3, 2).l(0.32, 1.40).l(0.22, 1.40).l(0.22, 1.28).l(0, 1.28), 14, m, S); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; stick('gold', 0.16, 0.16, 0.10, m.clone().multiply(xf(Math.sin(a) * 0.27, 1.47, Math.cos(a) * 0.27, a)), S); } },
    knight: (m, S) => { made('gold', R0().c(0.36, 0.52, 0.4, 2).l(0, 0.52), 14, m, S); dress('orn/horse.part', m.clone().multiply(xf(0, 0.48, 0, 0, 1.35)), 'gold', S); },
    bishop: (m, S) => { made('gold', pf(0.42, 0).l(0.42, 0.14).c(0.22, 0.36, -0.2, 3).c(0.14, 1.02, -0.05, 3).l(0.28, 1.08).l(0.14, 1.18).c(0.24, 1.44, 0.25, 3).c(0.05, 1.82, 0.12, 4).c(0.0, 1.98, 0.5, 3), 14, m, S); },
    queen: (m, S) => { made('gold', pf(0.44, 0).l(0.44, 0.15).c(0.24, 0.40, -0.2, 3).c(0.15, 1.28, -0.05, 3).l(0.30, 1.35).l(0.16, 1.46).c(0.32, 1.86, -0.12, 3).l(0.24, 1.88).l(0, 1.80), 14, m, S); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; geo('things', new THREE.SphereGeometry(0.06, 6, 5), m.clone().multiply(xf(Math.cos(a) * 0.29, 1.92, Math.sin(a) * 0.29)), ON(lump('gold'), S)); } geo('things', new THREE.SphereGeometry(0.11, 8, 6), m.clone().multiply(xf(0, 1.96, 0)), ON(lump('gold'), S)); },
    king: (m, S) => { made('gold', pf(0.46, 0).l(0.46, 0.15).c(0.25, 0.42, -0.2, 3).c(0.16, 1.40, -0.05, 3).l(0.32, 1.48).l(0.17, 1.60).c(0.33, 2.02, -0.12, 3).c(0, 2.16, 0.2, 3), 14, m, S); stick('gold', 0.09, 0.42, 0.07, m.clone().multiply(xf(0, 2.34, 0)), S); stick('gold', 0.28, 0.09, 0.07, m.clone().multiply(xf(0, 2.38, 0)), S); },
  };
  ['rook', 'knight', 'bishop', 'king', 'queen', 'bishop', 'knight', 'rook'].forEach((who, j) => {
    const W = wall(j + 0.5, (RG - 0.12) / CO), S = { side: j === 7 ? 'nw' : NAMES[j === 0 ? 1 : j] }, w = 0.42; block('wood', W, -w, w, 9.5, RAIL + 0.30, -w * 2, 0, ON({ skip: 't' }, S)); run('art', W, oblong(-0.24, KERB + 0.12, 0.24, RAIL - 0.12), true, THIN, S); made('gold', pf(0.02, 8.98).c(0.16, 9.18, 0.5, 3).l(0.10, 9.28).c(0.40, 9.5, -0.2, 3), 10, basis(W, 0, 0, -w), S);
    sweep('art', [[w, 0], [-w, 0], [-w, 2 * w], [w, 2 * w]].map(([x, y]) => [x, y]), true, pf(0, RAIL + 0.12).band('gold').l(0.10, RAIL + 0.20).band('egg').c(0.20, RAIL + 0.36, 0.2, 2).band('gold').l(0.20, RAIL + 0.46).l(-0.42, RAIL + 0.46), { O: W.O(0, 0, 0), U: W.u, V: back(W), N: UP }, { vert: true, every: 4, side: S.side }); top[who](basis(W, 0, RAIL + 0.46, -w).multiply(xf(0, 0, 0, 0, 1.12)), S);
  });
  // where it ends beside the window
  for (const [k, q] of [[1, -1], [7, 1]]) { const W = wall(k, RG), S = { side: W.side }, a = q * RG * TOE, u = q > 0 ? back(W) : W.n, z = q > 0 ? 0 : -3.3; plane('art', W.O(a, 9.64, z), u, UP, 3.3, 1.56, ON({ vert: true, uv: (s, t) => [0.3 + s * 0.05, V(888) + (t - 0.5) * 0.01] }, S)); lath('walnut', [W.O(a - q * 0.12, RAIL + 0.08, 0), W.O(a - q * 0.12, RAIL + 0.08, -3.3)], 0.36, 0.18, null, { across: W.u, segs: 1, side: W.side }); for (let i = 1; i < 6; i++) made('brass', pf(0.05, KERB).l(0.05, RAIL), 4, basis(W, a - q * 0.12, 0, -i * 0.56), S); }
}

// ---- the dome: ribs and bars of brass, glass between them, eight pieces drawn in stars, one in each field ------------------------------
const DOME = through([[22.95, EAVES + 0.1, 0], [21.3, 27.4, 0], [18.5, 30.5, 0], [14, 32.9, 0], [8.5, 34.6, 0], [3.0, 35.5, 0]]);
const field = (k, a, t, d) => { const p = DOME.p(t), q = DOME.d(t), r = p[0] - (d || 0) * q[1], W = wall(k, r); return W.O(a * r * TOE, p[1] + (d || 0) * q[0], 0); };      // a: -1 to 1 across a field, t: up it, d: inwards
{
  const N = 8, S = ROOF; for (const k of EIGHT) {
    lath('walnut', Array.from({ length: N + 1 }, (_, i) => field(k, 1, i / N, 0.10)), [0.62, 0.36], [0.62, 0.40], null, { across: wall(k + 0.5, 1).u, segs: N, side: 'roof' }); lath('gold', Array.from({ length: N + 1 }, (_, i) => field(k, 1, i / N, 0.45)), [0.16, 0.10], 0.08, null, { across: wall(k + 0.5, 1).u, segs: N, side: 'roof' });
    for (const a of [-0.5, 0, 0.5]) lath('brass', Array.from({ length: N + 1 }, (_, i) => field(k, a, i / N, 0.02)), a ? 0.13 : 0.2, 0.18, null, { across: wall(k, 1).u, segs: N, side: 'roof' });
    for (const t of [0.17, 0.34, 0.51, 0.68, 0.84]) lath('brass', [field(k, -1, t, 0.02), field(k, 1, t, 0.02)], 0.13, 0.15, null, { across: DOME.d(t).map((v, i) => (i === 0 ? v * -wall(k, 1).n[0] : i === 1 ? v : DOME.d(t)[0] * -wall(k, 1).n[2])), segs: 1, side: 'roof' });
    sheet('pane', (s, t) => field(k, s * 2 - 1, t, -0.04), 1, 6, 1, 1, ON({ vert: true, flip: false }, S));
  }
  around('art', 3.0, pf(-0.1, 35.35).band('gold').l(0.0, 35.2).band('egg').c(0.35, 35.42, -0.2, 3).band('gold').l(0.35, 35.7), { all: 1, side: 'roof' }); for (const k of EIGHT) lath('gold', [wall(k + 0.5, 0.3).O(0, 35.45, 0), wall(k + 0.5, 3.0).O(0, 35.45, 0)], [0.14, 0.26], 0.12, null, { across: wall(k + 0.5, 1).u, segs: 1, side: 'roof' }); made('gold', pf(0.05, 34.9).c(0.5, 35.15, 0.4, 3).l(0.5, 35.35).c(0.1, 35.7, 0.3, 3), 12, null, S);
  // stars of brass on thin rods: [the piece's stars, in a field one wide and one high, which are joined]
  const base = [[-0.42, 0.02], [0.42, 0.02], [0.34, 0.16], [-0.34, 0.16]], foot = [[0, 1], [1, 2], [3, 0]], PIECES = {
    rook: [[...base, [-0.24, 0.62], [0.24, 0.62], [-0.36, 0.76], [0.36, 0.76], [-0.36, 0.98], [0.36, 0.98], [-0.12, 0.86], [0.12, 0.86]], [...foot, [3, 4], [2, 5], [4, 6], [5, 7], [6, 8], [7, 9], [8, 10], [10, 11], [11, 9]]],
    knight: [[...base, [-0.20, 0.42], [-0.42, 0.52], [-0.38, 0.68], [-0.12, 0.88], [0.0, 1.02], [0.22, 0.84], [0.36, 0.48], [-0.06, 0.60]], [...foot, [3, 4], [4, 11], [11, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 2]]],
    bishop: [[...base, [-0.14, 0.44], [0.14, 0.44], [-0.27, 0.62], [0.27, 0.62], [0.0, 0.92], [0.0, 1.06], [0.10, 0.70]], [...foot, [3, 4], [2, 5], [4, 6], [5, 7], [6, 8], [7, 8], [8, 9], [7, 10]]],
    queen: [[...base, [-0.18, 0.56], [0.18, 0.56], [-0.44, 0.92], [-0.20, 0.78], [0.0, 1.02], [0.20, 0.78], [0.44, 0.92]], [...foot, [3, 4], [2, 5], [4, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 5]]],
    king: [[...base, [-0.18, 0.54], [0.18, 0.54], [-0.38, 0.80], [0.38, 0.80], [0.0, 0.86], [0.0, 1.10], [-0.11, 1.0], [0.11, 1.0]], [...foot, [3, 4], [2, 5], [4, 6], [5, 7], [6, 8], [8, 7], [8, 9], [10, 11]]],
  };
  ['queen', 'king', 'bishop', 'knight', 'rook', 'rook', 'knight', 'bishop'].forEach((who, k) => {      // the queen over the window, the king on her right
    const [stars, rods] = PIECES[who], p = stars.map(([x, y]) => { const t = 0.12 + y * 0.44, r = DOME.p(t)[0]; return field(k, x * 9.6 / (r * TOE), t, 0.55); }); for (const [a, b] of rods) pipe('gold', [p[a], p[b]], 0.045, null, { segs: 1, radial: 4, side: 'roof' });
    p.forEach((q, i) => { const s = i % 4 === 0 || i === stars.length - 1 ? 0.34 : 0.22; const at = ON({ uv: shine('bulb', 0.5, 0.45), uvk: 0 }, S); geo('lamp', new THREE.OctahedronGeometry(1, 0), xf(...q, k, [s * 0.5, s * 0.5, s * 0.5]), at); for (const l of [[0.17, 1.45, 0.17], [1.0, 0.17, 0.17]]) geo('lamp', new THREE.OctahedronGeometry(1, 0), xf(...q, k * Math.PI / 4, l.map((v) => v * s)), at); halos.push([...q, s * 2.6, 0.42, 0.33, 0.19, '']); });
  });
}

// ---- east: the fire, over it the portrait of the owl of Athens ------------------------------------------------------------------
const MANTEL = 1.55;
{
  const W = wall(2, 21.1), S = { side: 'e' }, hw = 4.3, ow = 2.3, oh = -0.75, D = 1.9, q = of('soot', 0.35), black = (o, u, v, w, h) => plane('things', o, u, v, w, h, ON({ uv: (s, t) => q(s * w, t * h), nu: 2, nv: 2, vert: true }, S)), T = 10.0;
  flat('stone', outline([[-hw, FL], [-ow, FL], [-ow, oh - 0.7], ...over(0, 1, 0, 12).slice(1, -1).map(([x, y]) => [x * ow, oh - 0.7 + y * 0.7]), [ow, oh - 0.7], [ow, FL], [hw, FL], [hw, T], [-hw, T]]), W.O(0, 0, 0), W.u, UP, ON({ k: 1.1 }, ON(ASHLAR, S))); block('stone', W, -hw, hw, FL, T, -1.4, 0, ON({ skip: 'ftu' }, ASHLAR));
  black(W.O(-ow, FL, -D), W.u, UP, 2 * ow, oh - FL + 0.4); black(W.O(-ow, FL, -0.5), back(W), UP, D - 0.5, oh - FL); black(W.O(ow, FL, -D), W.n, UP, D - 0.5, oh - FL); black(W.O(-ow, FL + 0.05, 0), W.u, back(W), 2 * ow, D); black(W.O(-ow, oh + 0.02, -D), W.u, W.n, 2 * ow, D);
  const hood = [[-ow, FL], [-ow, oh - 0.7], ...over(0, 1, 0, 12).slice(1, -1).map(([x, y]) => [x * ow, oh - 0.7 + y * 0.7]), [ow, oh - 0.7], [ow, FL]]; run('stone', W, hood, false, pf(0.46, 0).l(0.46, 0.14).c(0.30, 0.26, 0.4, 3).l(0.24, 0.14).c(0.02, 0.10, -0.3, 3).l(0, 0).l(0, -0.5), ON({ every: 9 }, ON(ASHLAR, S)));
  // the mantel: gilt walnut on two consoles
  for (const e of [-1, 1]) { block('wood', W, e * 3.42 - 0.52, e * 3.42 + 0.52, FL, MANTEL - 0.75, 0, 0.42, { skip: 'u' }); run('art', deeper(W, 0.42), oblong(e * 3.42 - 0.34, FL + 0.9, e * 3.42 + 0.34, -0.6), true, THIN); picture('pilaster', W.O(e * 3.42 - 0.25, FL + 1.05, 0.44), W.u, UP, 0.50, 2.75, ON({ vert: true, uv: (s, t) => spot('pilaster', s, t * 0.765) }, S)); block('wood', W, e * 3.42 - 0.62, e * 3.42 + 0.62, FL, FL + 0.7, 0, 0.55, { skip: 'u' });
    round('crest', 0.40, basis(W, e * 3.42, 0.1, 0.44), S); }
  sweep('art', [[hw, 1.3], [hw, 0], [-hw, 0], [-hw, 1.3]], false, pf(0.10, MANTEL - 0.85).band('gold').l(0.46, MANTEL - 0.85).l(0.46, MANTEL - 0.72).band('scroll').l(0.46, MANTEL - 0.28).band('gold').l(0.52, MANTEL - 0.26).band('egg').c(0.86, MANTEL - 0.06, 0.2, 3).band('gold').l(0.94, MANTEL - 0.05).c(0.94, MANTEL + 0.08, 0.5, 3).l(-0.1, MANTEL + 0.08), { O: W.O(0, 0, 0), U: W.u, V: back(W), N: UP }, ON({ vert: true, every: 2.4 }, S));
  // the portrait: an oval in a gilt frame
  const py = 5.35, ph = 5.9, pw = 4.9, P = deeper(W, 0.12), oval = (rx, ry, n) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.cos(a) * rx, py + Math.sin(a) * ry]; }), m = outline([[-pw / 2, py - ph / 2], [pw / 2, py - ph / 2], [pw / 2, py + ph / 2], [-pw / 2, py + ph / 2]]), h = new THREE.Path(); oval(pw * 0.445, ph * 0.455, 40).forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); m.holes.push(h);
  flat('wood', m, P.O(0, 0, 0.10), P.u, UP, ON({ vert: true }, ON(ALONG, S))); plane('owl', P.O(-pw / 2, py - ph / 2, 0), P.u, UP, pw, ph, ON({ k: 1.4, uv: (s, t) => [0.03 + s * 0.94, 0.02 + t * 0.94] }, S)); run('art', deeper(P, 0.10), oval(pw * 0.445, ph * 0.455, 40).reverse(), true, pf(0.16, 0).band('gold').l(0.16, 0.06).band('bead').c(0.02, 0.10, 0.4, 3).band('gold').l(-0.02, -0.10), ON({ smooth: true }, S)); run('art', deeper(P, 0.02), oblong(-pw / 2, py - ph / 2, pw / 2, py + ph / 2), true, FRAME(0.42)); block('things', P, -0.95, 0.95, py - ph / 2 - 0.36, py - ph / 2 - 0.08, 0, 0.34, { uv: (s, t) => of('gold', 1)(s, t * 0.2) });
  // on the mantel: candles, an hourglass, a small globe, books
  const y = MANTEL + 0.08; for (const [a, k] of [[-3.55, 1.25], [-2.95, 0.95], [3.55, 1.25], [2.95, 0.95]]) { const p = W.O(a, y, 0.45); made('brass', pf(0.30, 0).l(0.30, 0.06).c(0.07, 0.24, -0.3, 3).l(0.06, 0.5 * k).c(0.13, 0.62 * k, 0.4, 2).l(0.06, 0.74 * k).l(0.06, 1.1 * k).c(0.20, 1.3 * k, -0.3, 2).l(0.18, 1.34 * k).l(0, 1.3 * k), 10, xf(...p), S); candle(p[0], p[1] + 1.30 * k, p[2], 1.1, S); }
  // logs, fire dogs, a fender
  const log = (a, d, y0, a1, d1, y2, r) => pipe('walnut', [W.O(a, y0, -d), W.O((a + a1) / 2, (y0 + y2) / 2 + 0.05, -(d + d1) / 2), W.O(a1, y2, -d1)], [r, r * 0.88], null, { segs: 3, radial: 8, side: 'e', tint: [0.9, 0.75, 0.62] }); log(-1.55, 0.72, FL + 0.62, 1.5, 0.82, FL + 0.66, 0.25); log(-1.35, 1.35, FL + 0.66, 1.45, 1.25, FL + 0.62, 0.27); log(-1.2, 1.10, FL + 1.08, 1.15, 0.95, FL + 1.14, 0.21); log(-0.7, 1.2, FL + 1.36, 0.9, 0.85, FL + 1.46, 0.15);
  for (const e of [-1, 1]) { const m2 = basis(W, e * 1.45, FL, -0.12); made('brass', pf(0.26, 0).c(0.10, 0.22, -0.3, 2).l(0.09, 0.7).c(0.20, 0.95, 0.4, 3).c(0.08, 1.25, 0.4, 3).c(0, 1.42, 0.4, 2), 9, m2, S); stick('iron', 0.12, 0.12, 1.5, m2.clone().multiply(xf(0, 0.36, -0.75)), S); }
  fires.push({ at: W.O(0, FL + 0.72, -1.0), w: 3.0, h: 2.7, n: 4, round: 1 }); lit(W.O(-1.2, FL + 0.95, -0.75), [46, 19, 6], add3([0, 0, 0], W.u, 2.4), [0, 1.6, 0], true); lit(W.O(-1.2, FL + 1.0, -0.5), [40, 17, 5.4], add3([0, 0, 0], W.u, 2.4), back(W), true);
  sweep('things', [[-3.0, 0], [-3.0, 2.1], [3.0, 2.1], [3.0, 0]].map(([a, d]) => [a, -d]), false, pf(-0.05, FL).l(-0.05, FL + 0.62).c(0.05, FL + 0.62, 0.5, 2).l(0.05, FL), { O: W.O(0, 0, 0), U: W.u, V: back(W), N: UP }, ON({ vert: true, uv: (s, r) => of('brass', 0.5)(s, r.d) }, S));
  block('stone', W, -3.9, 3.9, FL, FL + 0.07, 0, 2.6, ON({ skip: 'u', tint: [0.8, 0.78, 0.74] }, ASHLAR));
}

// ---- south: the doors, a sun of coloured glass over them ------------------------------------------------------------------------
{
  const W = wall(4, RB - 0.05), S = { side: 's' }, hw = 3.2, y1 = 1.9, sy = 2.62, H = 4.18; const hole = over(0, hw, sy, 24); flat('wood', outline([[-4.25, FL], [-hw, FL], ...hole, [hw, FL], [4.25, FL], [4.25, LT], [-4.25, LT]]), W.O(0, 0, 0), W.u, UP, ON({ k: 0.9 }, ON(GRAIN, S)));
  for (const e of [-1, 1]) { const w = hw - 0.02, x = e < 0 ? -hw : 0.02; picture('door', W.O(x, FL + 0.02, -0.42), W.u, UP, w, y1 - FL, ON({ k: 1.2, uv: (s, t) => spot('door', e < 0 ? s : 1 - s, t) }, S)); const m = basis(W, e * 0.34, -1.35, -0.38); made('brass', pf(0.17, -0.42).c(0.17, 0.42, 0.10, 3).l(0, 0.42), 4, m.clone().multiply(xf(0, 0, 0, 0, [0.7, 1, 0.25])), S); geo('things', new THREE.TorusGeometry(0.21, 0.045, 6, 14), m.clone().multiply(xf(0, -0.12, 0.10)), ON(lump('brass'), S)); geo('things', new THREE.SphereGeometry(0.08, 8, 6), m.clone().multiply(xf(0, 0.10, 0.10)), ON(lump('brass'), S)); }
  lath('gold', [W.O(0, FL, -0.40), W.O(0, y1, -0.40)], 0.10, 0.09, null, { across: W.u, segs: 1, side: 's' }); block('wood', W, -hw, hw, y1, sy, -0.6, -0.18, ON({ skip: 'lr' }, ALONG)); picture('label', W.O(-1.85, y1 + 0.05, -0.165), W.u, UP, 3.70, 0.62, ON({ vert: true }, S));
  geo('lamp', (() => { const g = new THREE.CircleGeometry(hw, 24, 0, Math.PI), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, ...shine('amber', U.getX(i), U.getY(i))); return g; })(), basis(W, 0, sy, -0.46), S);
  for (let i = 1; i < 12; i++) { const a = i / 12 * Math.PI; lath('iron', [0.72, hw].map((r) => W.O(Math.cos(a) * r, sy + Math.sin(a) * r, -0.40)), 0.10, 0.10, null, { across: add3(W.u.map((v) => v * -Math.sin(a)), UP, Math.cos(a)), segs: 1, side: 's' }); } for (const r of [0.72, 2.15]) run('things', deeper(W, -0.44), over(0, r, sy, 18), false, pf(0.06, 0).l(0.06, 0.10).l(-0.06, 0.10).l(-0.06, 0), ON({ smooth: true, uv: (s, r2) => of('iron', 1)(s, r2.d) }, S)); round('crest', 0.70, basis(W, 0, sy + 0.05, -0.30), S);
  run('art', W, [[-hw, FL], ...hole, [hw, FL]], false, pf(0.62, 0).band('gold').l(0.62, 0.14).band('laurel').c(0.26, 0.26, 0.2, 3).band('gold').l(0.20, 0.18).band('bead').c(0.06, 0.12, 0.4, 3).band('gold').l(0.0, 0.06).band('cream').l(0, -0.5), { every: 4 }); lit(W.O(-2.4, sy + 0.3, -0.30), [9, 5.2, 1.9], add3([0, 0, 0], W.u, 4.8), [0, 2.0, 0]);
  round('crest', 0.95, basis(W, 0, 7.75, 0.05), S); run('art', W, circle(0.95, 32).map(([x, y]) => [x, 7.75 + y]).reverse(), true, pf(0.26, 0).band('gold').l(0.26, 0.10).band('rope').c(0.05, 0.12, 0.45, 3).band('gold').l(-0.02, 0.04), { smooth: true, side: 's' });
}

// ---- west: the clock of the stars. It is always midnight here; only its pendulum swings -------------------------------------------
{
  const W = wall(6, 21.2), S = { side: 'w' }, hw = 3.05, cy = 5.05, dr = 2.35; block('wood', W, -hw - 0.35, hw + 0.35, FL, FL + 1.1, -1.2, 0.35, { skip: 'u' }); block('wood', W, -hw, hw, FL + 1.1, 2.2, -1.2, 0, { skip: 'utf' }); block('wood', W, -hw - 0.2, hw + 0.2, 2.2, 7.9, -1.2, 0.15, { skip: 'u' });
  // the trunk: a glazed door in the middle, a small dial on either side of it
  const door = [-1.35, FL + 1.55, 1.35, 1.65]; { const s = outline([[-hw, FL + 1.1], [hw, FL + 1.1], [hw, 2.2], [-hw, 2.2]]), h = new THREE.Path(); [[door[0], door[1]], [door[2], door[1]], [door[2], door[3]], [door[0], door[3]]].forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); s.holes.push(h); flat('wood', s, W.O(0, 0, 0), W.u, UP, ON({ k: 1.0 }, ON(GRAIN, S))); }
  plane('wood', W.O(door[0], door[1], -0.9), W.u, UP, 2.7, door[3] - door[1], ON({ vert: true, nv: 3, nu: 2, tint: [1.1, 1.1, 1.1] }, ON(GRAIN, S))); for (const [a, u, d] of [[door[0], back(W), 0], [door[2], W.n, -0.9]]) plane('wood', W.O(a, door[1], d), u, UP, 0.9, door[3] - door[1], ON({ vert: true, nv: 3 }, ON(GRAIN, S))); plane('wood', W.O(door[0], door[1], 0), W.u, back(W), 2.7, 0.9, ON({ vert: true, nu: 2 }, ON(ALONG, S)));
  run('art', W, oblong(...door), true, pf(0.22, 0).band('gold').l(0.22, 0.08).band('bead').c(0.10, 0.12, 0.4, 3).band('gold').l(0.0, 0.05).l(0, -0.12)); plane('pane', W.O(door[0], door[1], -0.05), W.u, UP, 2.7, door[3] - door[1], ON({ vert: true }, S));
  for (const e of [-1, 1]) { const m = basis(W, e * 0.86, 0, -0.55); pipe('iron', [[0, 1.6, 0], [0, e < 0 ? -0.2 : -1.0, 0]], 0.02, m, ON({ segs: 1, radial: 4 }, S)); made('brass', pf(0, (e < 0 ? -0.2 : -1.0) - 1.6).l(0.2, (e < 0 ? -0.2 : -1.0) - 1.52).l(0.2, (e < 0 ? -0.2 : -1.0) - 0.12).c(0.03, e < 0 ? -0.2 : -1.0, 0.3, 2), 12, m, S); }
  { const p = W.O(0, 1.5, -0.45), m = basis(W, 0, 1.5, -0.45); part('pendulum'); pivots.pendulum = p; pipe('brass', [[0, 0, 0], [0, -3.0, 0]], 0.035, m, { segs: 1, radial: 5 }); made('brass', pf(0, -0.09).c(0.62, 0, -0.12, 4).c(0, 0.09, -0.12, 4), 22, m.clone().multiply(xf(0, -3.1, 0, 0, 1, Math.PI / 2))); round('crest', 0.40, m.clone().multiply(xf(0, -3.1, 0.075))); part(''); moves.push({ part: 'pendulum', swing: { at: p, axis: W.n, by: 0.11 }, time: 2 }); }
  for (const [e, name] of [[-1, 'calendar'], [1, 'crest']]) { const m = basis(W, e * 2.18, 0.35, 0.03); round(name, 0.66, m, S); run('art', W, circle(0.66, 28).map(([x, y]) => [e * 2.18 + x, 0.35 + y]).reverse(), true, pf(0.12, 0).band('gold').l(0.12, 0.08).c(0.0, 0.10, 0.4, 2).l(-0.02, 0.02), { smooth: true }); run('art', W, oblong(e * 2.18 - 0.58, FL + 1.65, e * 2.18 + 0.58, -0.75), true, THIN); round('cushion', 0.34, basis(W, e * 2.18, -1.95, 0.03), S); }
  // the great dial, its hands together at twelve
  const H = deeper(W, 0.15); picture('dial', H.O(-2.5, cy - 2.5, 0.02), H.u, UP, 5.0, 5.0, ON({ k: 1.8 }, S)); run('art', H, oblong(-2.5, cy - 2.5, 2.5, cy + 2.5), true, FRAME(0.34)); run('things', deeper(H, 0.03), circle(dr, 40).map(([x, y]) => [x, cy + y]).reverse(), true, pf(0.10, 0).l(0.10, 0.10).c(-0.08, 0.10, 0.5, 3).l(-0.08, 0), { smooth: true, uv: (s, r) => of('gold', 0.6)(s, r.d) });
  { const m = basis(H, 0, cy, 0.14), leaf = (pts, z) => flat('things', outline(pts), local(m).P(0, 0, z), W.u, UP, ON({ vert: true, uv: (x, y) => of('gold', 0.5)(x, y) }, S)); leaf([[-0.09, -0.5], [0.09, -0.5], [0.06, 0.9], [0.24, 1.12], [0.05, 1.32], [0, 1.62], [-0.05, 1.32], [-0.24, 1.12], [-0.06, 0.9]], 0.0); leaf([[-0.05, -0.75], [0.05, -0.75], [0.035, 1.5], [0.12, 1.62], [0, 2.18], [-0.12, 1.62], [-0.035, 1.5]], 0.05);
    const t = TAU * 0.31; leaf([[-0.04, 0], [0.04, 0], [0.03, 1.12], [-0.03, 1.12]].map(([x, y]) => [x * Math.cos(t) + y * Math.sin(t), y * Math.cos(t) - x * Math.sin(t)]), -0.05); made('silver', pf(0, 0.05).c(0.17, 0, -0.3, 3).c(0, -0.05, -0.3, 3), 12, m.clone().multiply(xf(Math.sin(t) * 1.2, Math.cos(t) * 1.2, -0.03, 0, 1, Math.PI / 2)), S); made('gold', pf(0.15, 0).c(0, 0.12, 0.4, 3), 12, m.clone().multiply(xf(0, 0, 0.05, 0, 1, Math.PI / 2)), S); }
  // turned columns, a broken gable with the queen of the night: the moon full between the scrolls
  for (const e of [-1, 1]) { const m = basis(W, e * (hw - 0.02), 0, 0.42); turn('wood', pf(0.22, 2.75).thru([[0.21, 4.4], [0.17, 7.1]], 3), 10, m, ON({ uv: (t, q) => [t * 0.25, q.d / 5] }, S)); made('gold', pf(0.32, 2.32).l(0.32, 2.5).c(0.24, 2.76, 0.4, 3), 10, m, S); made('gold', pf(0.18, 7.0).c(0.18, 7.14, 0.5, 2).c(0.34, 7.52, -0.2, 3).l(0.34, 7.62), 10, m, S); }
  sweep('art', [[hw + 0.2, 1.2], [hw + 0.2, -0.32], [-hw - 0.2, -0.32], [-hw - 0.2, 1.2]], false, pf(0.0, 7.6).band('gold').l(0.08, 7.62).l(0.08, 7.70).band('laurel').c(0.22, 7.98, 0.2, 3).band('gold').l(0.26, 8.0).band('egg').c(0.46, 8.18, 0.25, 3).band('gold').l(0.50, 8.2).l(0.50, 8.32).l(-1, 8.32), { O: W.O(0, 0, 0), U: W.u, V: back(W), N: UP }, ON({ vert: true, every: 3 }, S)); block('wood', W, -hw - 0.2, hw + 0.2, 2.2, 2.34, 0.1, 0.72, S);
  for (const e of [-1, 1]) lath('gold', [[3.45, 8.32], [2.6, 8.62], [1.75, 9.15], [1.05, 9.38], [0.78, 9.12], [0.98, 8.92], [1.16, 9.05]].map(([a, y]) => W.O(e * a, y, 0.05)), [0.62, 0.5], [0.26, 0.16], null, { across: W.n, segs: 14, side: 'w' }); { const m = basis(W, 0, 9.0, 0.05); made('gold', pf(0.34, -0.68).l(0.34, -0.55).c(0.12, -0.42, -0.3, 2), 12, m, S); ball(0.46, m, S); burn(...W.O(0, 9.0, 0.05), 0.46, [5.5, 4.8, 3.6]); halos.push([...W.O(0, 9.0, 0.5), 1.4, 0.30, 0.26, 0.18, '']); }
}

// ---- lamps: opal globes on brass arms at the piers, long shaded ones over the shelves ----------------------------------------------
for (const k of EIGHT) { const W = wall(k + 0.5, RB / CO - 0.80), S = { side: W.side }, m = basis(W, 0, 3.55, 0); made('brass', pf(0.24, 0).c(0.06, 0.12, 0.4, 3), 12, m.clone().multiply(xf(0, 0, 0, 0, 1, Math.PI / 2)), S); pipe('brass', [[0, 0, 0.05], [0, -0.42, 0.40], [0, -0.30, 0.95], [0, 0.18, 1.02]], [0.07, 0.05], m, ON({ segs: 8, radial: 6 }, S)); lath('brass', [[0, -0.36, 0.55], [0, -0.08, 0.72], [0, 0.0, 0.52], [0, -0.16, 0.45]], 0.09, 0.05, m, ON({ segs: 6 }, S)); made('brass', pf(0.05, 0.15).c(0.24, 0.32, -0.3, 3).l(0.24, 0.38).l(0, 0.34), 12, m.clone().multiply(xf(0, 0, 1.02)), S); const g = m.clone().multiply(xf(0, 0.68, 1.02)), p = new V3().applyMatrix4(g); ball(0.37, g, S); burn(p.x, p.y, p.z, 0.40, [120, 82, 46]); halos.push([p.x, p.y, p.z, 1.5, 0.44, 0.33, 0.20, '']); }
const strip = (W, a0, a1, y, d) => {                                            // a shaded lamp over a case, throwing its light down the backs of the books
  const S = { side: W.side }, m = basis(W, 0, y, d), c = (a0 + a1) / 2, w = (a1 - a0) * 0.62; lath('brass', [[c - w / 2, 0, 0], [c + w / 2, 0, 0]], 0.26, 0.16, m, ON({ across: [0, 0.55, 0.85], segs: 1 }, S)); plane('lamp', local(m).P(c - w / 2 + 0.05, -0.085, -0.10), W.u, local(m).D(0, -0.45, 0.89), w - 0.1, 0.20, ON({ vert: true, uv: (s, t) => shine('bulb', 0.3 + 0.4 * s, 0.4 + 0.2 * t) }, S)); for (const e of [-0.36, 0.36]) pipe('brass', [[c + e * w, 0.02, 0.02], [c + e * w, 0.30, -0.14], [c + e * w, 0.22, -d + 0.02]], 0.035, m, ON({ segs: 4, radial: 4 }, S));
  lit(local(m).P(c - w / 2, -0.10, -0.08), [84, 54, 28], add3([0, 0, 0], W.u, w), local(m).D(0, -0.09, 0.18).map((v) => v * 0.2));
};
for (const k of [1, 3, 5, 7]) for (const [a0, a1] of BAYS) strip(wall(k, RB), a0, a1, LT - 0.18, 1.30);
for (const [k, x] of [[2, 4.75], [4, 4.55], [6, 3.75]]) for (const e of [-1, 1]) strip(wall(k, RB), Math.min(e * x, e * 8.25), Math.max(e * x, e * 8.25), LT - 0.18, 1.30);
for (const k of [1, 2, 3, 4, 5, 6, 7]) for (const [a0, a1] of BAYS) strip(wall(k, RU), a0, a1, HT - 0.10, 1.05);
strip(wall(2, 21.1), -2.6, 2.6, 9.15, 1.15); strip(wall(6, 21.2), -2.4, 2.4, 8.12, 1.35);
for (let k = 1; k < 8; k++) { const W = wall(k, RG + 0.45); lit(W.O(-7.2, 9.94, 0), [17, 11.2, 6.2], add3([0, 0, 0], W.u, 14.4), [-W.n[0] * 0.30, -0.14, -W.n[2] * 0.30]); }      // behind the gallery's edge
for (let k = 0; k < 8; k++) { const W = wall(k, RU - 1.4); lit(W.O(-7.2, 21.6, 0), [13, 8.6, 4.8], add3([0, 0, 0], W.u, 14.4), [-W.n[0] * 0.30, -0.14, -W.n[2] * 0.30]); }      // behind the cornice of the dome
// what stands behind it all
for (let k = 1; k < 8; k++) plane('wood', wall(k, RW + 0.4).O(-10.4, FL, 0), wall(k, 1).u, UP, 20.8, 29, ON({ vert: true, nu: 2, nv: 3, tint: [0.5, 0.5, 0.5], side: NAMES[k] }, GRAIN)); for (const [k, x0, x1] of [[2, 4.25, 4.5], [6, 3.0, 3.5]]) for (const e of [-1, 1]) block('wood', wall(k, RB), Math.min(e * x0, e * x1), Math.max(e * x0, e * x1), FL, LT, -0.2, 0.10, { skip: 'tu' });

// ---- north-east: the winding stair -----------------------------------------------------------------------------------------------
const STAIR = [12.0, -12.0, 2.45];
part('stair');
{
  const [cx, cz, R] = STAIR, n = 19, rise = (GY + 0.02 - FL) / n, a1 = -Math.PI * 0.25 + 0.36, da = -0.40, r0 = 0.24, m = xf(cx, 0, cz), P = (r, a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];      // a: from +x towards +z; the last step lands on the gallery
  made('iron', pf(0.62, FL).l(0.62, FL + 0.12).c(0.30, FL + 0.40, -0.3, 3).l(r0, FL + 0.6).l(r0, RAIL + 0.4).c(0.40, RAIL + 0.62, -0.3, 2).l(0.40, RAIL + 0.7).l(0.2, RAIL + 0.76), 10, m); dress('orn/horse.part', xf(cx, RAIL + 0.70, cz, 2.4, 1.15), 'gold');
  const CURVE = [[r0, -0.92], [0.42, -0.70], [0.72, -0.50], [1.12, -0.36], [1.52, -0.27], [1.86, -0.13], [2.02, 0]], BRACKET = outline([[r0, 0], ...CURVE]);
  for (let h = FL + 2.6; h < RAIL; h += 2.62) made('gold', pf(r0, h).c(r0, h + 0.24, 0.5, 3), 10, m);
  const rail = []; for (let i = 0; i < n; i++) {
    const y = FL + rise * (i + 1), a = a1 - da * (n - 1 - i), b = a + da * 1.14, q = of('walnut', 0.5), f = of('gold', 1), wedge = (y0, up) => sheet('things', (s, t) => P(mix(r0, R, t), mix(up ? b : a, up ? a : b, s), y0), 2, 1, 1, 1, { vert: true, uv: (s, t) => q(s * 0.6, t * 1.2) }); wedge(y, true); wedge(y - 0.12, false);
    sheet('things', (s, t) => P(R, mix(b, a, s), mix(y - 0.12, y, t)), 3, 1, 1, 1, { vert: true, uv: (s, t) => f(s, t * 0.1) }); for (const [e, d] of [[a, 1], [b, -1]]) sheet('things', (s, t) => P(d > 0 ? mix(r0, R, s) : mix(R, r0, s), e, mix(y - 0.12, y, t)), 1, 1, 1, 1, { vert: true, uv: (s, t) => f(s, t * 0.1) });
    // under each step a curl of iron; on it two rods
    const c = (a + b) / 2, d = [-Math.sin(c), 0, Math.cos(c)]; for (const e of [-1, 1]) flat('things', BRACKET, P(0, c, y - 0.12).map((v, j) => v + d[j] * 0.03 * e), [Math.cos(c), 0, Math.sin(c)], UP, { vert: true, flip: e > 0, uv: (p, h) => of('iron', 0.6)(p, h) }); lath('iron', CURVE.map(([r, h]) => P(r, c, y - 0.12 + h)), 0.10, 0.03, null, { across: d, segs: CURVE.length - 1 });
    for (const e of [0.12, 0.62]) { const g = mix(a, b, e), h = RAIL - GY - 0.05 + rise * (e - 0.4) * 1; made(e < 0.5 ? 'brass' : 'iron', e < 0.5 ? pf(0.09, 0).c(0.04, 0.22, -0.2, 2).l(0.04, h * 0.5).c(0.04, h * 0.5 + 0.24, 0.5, 3).l(0.04, h) : pf(0.035, 0).l(0.035, h), e < 0.5 ? 5 : 4, xf(...P(R - 0.10, g, y))); }
    rail.push(P(R - 0.10, a, y + RAIL - GY - 0.4 * rise)); if (i === n - 1) rail.push(P(R - 0.10, b, y + RAIL - GY + 0.4 * rise));
  }
  pipe('walnut', [P(R - 0.10, a1 - da * n, FL + RAIL - GY), ...rail], 0.12, null, { segs: n * 3, radial: 6 }); { const p = P(R - 0.10, a1 - da * (n - 0.6), 0); made('walnut', pf(0.24, FL).l(0.24, FL + 0.5).c(0.16, FL + 0.7, 0.3, 2).l(0.13, FL + 2.0).l(0.22, FL + 2.3).l(0.22, FL + 2.6), 8, xf(p[0], 0, p[2])); made('gold', pf(0.24, 0).l(0.24, 0.10).c(0.12, 0.26, -0.2, 2).l(0.10, 0.52).c(0.19, 0.60, -0.2, 2).c(0.10, 0.72, 0.2, 2).c(0, 1.08, 0.5, 4), 12, xf(p[0], FL + 2.6, p[2])); }
}
part('');

// ---- north-west: a globe that turns, a telescope, a ladder on its rail --------------------------------------------------------------
const GLOBE = [-12.9, 0.35, -12.6, 2.35];
part('globe');
{
  const [x, y, z, r] = GLOBE, tilt = 0.41, m = xf(x, y, z, -0.6), A = m.clone().multiply(xf(0, 0, 0, 0, 1, 0, -tilt)); { const g = new THREE.SphereGeometry(r, 36, 22); geo('globe', g, A, {}); }
  const hoop = (R, w, d, mx, n) => { const q = of('brass', 0.5); turn('things', pf(R, -w / 2).l(R + d, -w / 2).l(R + d, w / 2).l(R, w / 2).l(R, -w / 2), n || 40, mx, { uv: (t, u) => q(t * 6, u.d) }); };
  hoop(r + 0.10, 0.22, 0.10, m.clone().multiply(xf(0, 0, 0, 0, 1, Math.PI / 2))); { const q = of('walnut', 0.6); turn('things', pf(r + 0.24, -0.18).c(r + 0.72, -0.12, 0.2, 2).l(r + 0.78, 0.0).l(r + 0.74, 0.06).l(r + 0.24, 0.06).l(r + 0.24, -0.18), 40, m, { uv: (t, u) => q(t * 6, u.d) }); } for (const e of [1, -1]) made('brass', pf(0.14, 0).c(0, 0.34, 0.4, 3), 8, A.clone().multiply(xf(0, e * (r + 0.02), 0, 0, 1, e > 0 ? 0 : Math.PI)));
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.5, c = Math.cos(a), s = Math.sin(a), h = y - FL, b = m.clone().multiply(xf(c * (r + 0.5), 0, s * (r + 0.5))); turn('things', pf(0.16, -h).c(0.26, -h + 0.42, 0.4, 3).l(0.13, -h + 0.58).c(0.13, -h + 1.0, 0.1, 2).c(0.30, -h + 2.0, 0.25, 3).c(0.13, -h + 2.9, 0.12, 3).l(0.24, -h + 3.1).l(0.24, -h + 3.35).c(0.13, -h + 3.7, 0.2, 2).l(0.20, -0.18), 9, b, { uv: (t, u) => of('walnut', 0.5)(t, u.d) }); lath('walnut', [[c * (r + 0.5), -h + 0.8, s * (r + 0.5)], [c * 0.3, -h + 0.95, s * 0.3]], 0.30, 0.18, m, { across: [0, 1, 0], segs: 1 }); }
  made('gold', pf(0.10, -0.42).c(0.42, 0, 0.3, 3).c(0.10, 0.42, 0.3, 3).c(0, 0.6, 0.3, 2), 10, m.clone().multiply(xf(0, FL - y + 0.98, 0)));
}
part('scope');
{
  const x = -6.6, z = -19.6, m = xf(x, FL, z, 0.20), H = 4.6, A = m.clone().multiply(xf(0, H + 0.42, 0, 0, 1, -Math.PI / 2 + 0.42)), tube = (r0, r1, a, b, f) => made(f, pf(r0, a).l(r1, b), 16, A); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5, c = Math.cos(a), s = Math.sin(a); lath('walnut', [[c * 0.22, H - 0.1, s * 0.22], [c * 1.35, 0, s * 1.35]], [0.26, 0.16], [0.16, 0.12], m, { across: [-s, 0, c], segs: 1 }); lath('brass', [[c * 0.75, H * 0.48, s * 0.75], [0, H * 0.44, 0]], 0.10, 0.04, m, { across: [-s, 0, c], segs: 1 }); }
  made('brass', pf(0.34, H - 0.22).l(0.34, H).c(0.14, H + 0.12, -0.3, 2).l(0.12, H + 0.26), 12, m); stick('brass', 0.34, 0.30, 0.42, m.clone().multiply(xf(0, H + 0.24, 0)));
  tube(0.29, 0.31, -1.0, 2.6, 'leather'); tube(0.22, 0.22, -1.9, -1.0, 'brass'); tube(0.16, 0.16, -2.5, -1.9, 'brass'); for (const [y, r] of [[-1.02, 0.33], [0, 0.34], [2.5, 0.36]]) made('gold', pf(r, y).c(r, y + 0.16, 0.5, 2), 16, A); made('gold', pf(0.33, 2.6).l(0.40, 2.72).l(0.40, 2.96).l(0.33, 2.98).l(0.31, 2.7).l(0, 2.7), 16, A); for (const y of [-1.95, -2.55]) made('gold', pf(0.17, y).c(0.17, y + 0.12, 0.5, 2), 12, A); made('gold', pf(0, -2.62).l(0.24, -2.60).l(0.20, -2.5), 12, A);
  pipe('brass', [[0.42, -1.6, 0], [0.42, 0.1, 0]], 0.07, A, { segs: 1, radial: 6 });
}
part('');
{
  const W = wall(7, RB), S = { side: 'nw' }, y = 8.02; pipe('brass', [W.O(-8.0, y, 0.52), W.O(8.0, y, 0.52)], 0.075, null, ON({ segs: 1, radial: 7 }, S)); for (const a of [-7.9, -2.83, 2.83, 7.9]) { const m = basis(W, a, y, 0); pipe('brass', [[0, 0.02, 0.14], [0, 0, 0.52]], 0.06, m, ON({ segs: 1, radial: 5 }, S)); made('brass', pf(0.14, 0).c(0, 0.10, 0.4, 2), 8, m.clone().multiply(xf(0, 0, 0.14, 0, 1, Math.PI / 2)), S); geo('things', new THREE.SphereGeometry(0.12, 7, 5), m.clone().multiply(xf(0, 0, 0.52)), ON(lump('brass'), S)); }
  const a = -4.9, foot = 2.5, head = 0.52, N = 11, Q = (e, t) => W.O(a + e * 0.92, mix(FL, y + 0.85, t), mix(foot, head - 0.13, t)); for (const e of [-1, 1]) { lath('walnut', [Q(e, 0.02), Q(e, 1)], 0.30, 0.14, null, { across: [W.n[0], 0.15, W.n[2]], segs: 3, side: 'nw' }); made('brass', pf(0.09, -0.20).l(0.20, -0.20).l(0.20, 0).l(0.09, 0), 12, new THREE.Matrix4().makeBasis(new V3(...W.n), new V3(...W.u), new V3(0, 1, 0)).setPosition(...W.O(a + e * 0.92 + 0.1, FL + 0.20, foot)), S); lath('brass', [Q(e, 0.985), W.O(a + e * 0.92, y + 0.32, 0.62), W.O(a + e * 0.92, y + 0.10, 0.70), W.O(a + e * 0.92, y - 0.08, 0.56)], 0.14, 0.06, null, { across: W.u, segs: 5, side: 'nw' }); }
  for (let i = 1; i < N; i++) { const t = i / N, p = Q(-1, t), q = Q(1, t); lath('walnut', [p, q], 0.34, 0.09, null, { across: W.n, segs: 1, side: 'nw' }); }
}

// ---- lamps for reading: brass, a shade of green glass --------------------------------------------------------------------------------
function banker(x, y, z, ry, s, S) {
  const m = xf(x, y, z, ry, s), { M, P } = local(m); made('brass', pf(0.62, 0).l(0.62, 0.08).c(0.40, 0.20, 0.3, 2).l(0.12, 0.26).c(0.09, 0.42, -0.2, 2).l(0.07, 1.0).c(0.12, 1.12, 0.4, 2).l(0.06, 1.22).l(0.06, 1.5), 16, M(0, 0, 0, 0, [1.25, 1, 0.85]), S); pipe('brass', [[-0.62, 1.55, 0], [0.62, 1.55, 0]], 0.045, m, ON({ segs: 1, radial: 6 }, S)); for (const e of [-1, 1]) { made('gold', pf(0.09, 0).c(0, 0.14, 0.4, 3), 8, M(e * 0.62, 1.55, 0, 0, 1, 0, -e * Math.PI / 2), S); lath('brass', [[0, 1.42, 0], [e * 0.34, 1.34, 0], [e * 0.58, 1.55, 0]], 0.07, 0.05, m, ON({ across: [0, 0, 1], segs: 4 }, S)); }
  const R = 0.52, w = 0.95, n = 12, shade = (r, up, out) => sheet(up ? 'lamp' : 'things', (p, t) => { const a = mix(0.12, 1.02, t) * Math.PI, k = mix(-1, 1, p); return P(k * w * (1 - 0.06 * Math.sin(a)), 1.52 + Math.sin(a) * r * 0.92, -Math.cos(a) * r - 0.05); }, 2, n, 1, 1, ON({ vert: true, flip: !out, uv: (p, t) => (up ? shine('shade', p, 0.06 + 0.90 * Math.pow(Math.abs(t * 2 - 1), 1.5)) : of('emerald', 0.4)(p, t)) }, S)); shade(R, true, true); shade(R - 0.03, true, false);
  for (const e of [-1, 1]) { const g = new THREE.CircleGeometry(R, 12, 0, Math.PI), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, ...shine('shade', 0.5, 0.90 - 0.86 * Math.pow(Math.max(0, U.getY(i) * 2 - 1), 0.8))); geo('lamp', g, M(e * w, 1.52, -0.05, e * Math.PI / 2, [1, 0.92, 1]), S); } for (const e of [0, 1]) lath('brass', [[-w, 1.50, (e ? 1 : -1) * R - 0.05], [w, 1.50, (e ? 1 : -1) * R - 0.05]], 0.05, 0.05, m, ON({ across: [0, 0, 1], segs: 1 }, S)); pipe('brass', [[0.30, 1.4, 0.16], [0.30, 1.02, 0.17]], 0.012, m, ON({ segs: 1, radial: 3 }, S)); geo('things', new THREE.SphereGeometry(0.04, 6, 4), M(0.30, 1.0, 0.17), ON(lump('brass'), S));
  lit(P(-0.7, 1.44, -0.25), [58, 42, 22], local(m).D(1, 0, 0).map((v) => v * 1.4 * s), local(m).D(0, 0, 1).map((v) => v * 0.34 * s)); burn(...P(0, 1.66, 0), 0.22 * s, [3, 9, 4]); halos.push([...P(0, 1.55, 0.1), 1.5 * s, 0.10, 0.22, 0.12, L.inPart()]);
}
// an open book, a stack of closed ones: some of the `book` sheet's backs
const spine = (k, u, v) => [((k % 32) + 0.05 + 0.90 * u) / 32, (k < 32 ? 0.5 : 0) + 0.004 + 0.492 * v];
function volume(m, w, h, d, k, S) {                                             // lying: w its back's length, h its thickness, d how deep; its back to +z
  const { P } = local(m), n = 4, pos = [], nor = [], uv = [], idx = []; for (let i = 0; i <= n; i++) { const e = (i / n - 0.5) * 2; for (const v of [0, 1]) { pos.push(...P((v - 0.5) * w, h / 2 + Math.sin(e) / Math.sin(1) * h / 2, d / 2 + (Math.cos(e) - Math.cos(1)) * h * 0.5)); nor.push(...local(m).D(0, Math.sin(e), Math.cos(e))); uv.push(...spine(k, i / n, 1 - v)); } if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  mesh('book', pos, nor, uv, idx, null, S); const T = 0.05, cover = (y) => L.block('book', w, T, d, m.clone().multiply(xf(0, y, 0)), ON({ r: 0.02, uv: spine(k, 0.05, 0.10) }, S)); cover(T / 2); cover(h - T / 2); L.block('things', w - 0.10, h - T * 1.6, d - 0.08, m.clone().multiply(xf(0, h / 2, 0.01)), ON({ r: 0.01, uv: (a, b) => PAPER(a * 0.3, b * 0.3) }, S));
}
function openBook(m, w, h, S, name) { const { P } = local(m); for (const e of [-1, 1]) sheet('art', (s, t) => { const a = e > 0 ? s : 1 - s; return P(e * a * w / 2, 0.05 + 0.13 * w / 3 * Math.sin(Math.min(1, a * 1.15) * 2.4 + 0.35), (0.5 - t) * h); }, 5, 1, w / 2, h, ON({ vert: true, uv: (s, t) => spot(name || 'page', (e > 0 ? 0.5 : 0) + s * 0.5, t) }, S)); L.block('book', w * 1.04, 0.05, h * 1.05, m.clone().multiply(xf(0, 0.025, 0)), ON({ r: 0.02, uv: spine(4, 0.05, 0.10) }, S)); for (const e of [-1, 1]) for (const z of [-1, 1]) lath('paper', [[0.02 * e, 0.06, z * h / 2], [e * w * 0.24, 0.12 * w / 3 + 0.02, z * h / 2], [e * w / 2, 0.05, z * h / 2]], 0.02, 0.12 * w / 3, m, ON({ across: [0, 0, 1], segs: 4 }, S)); }

// ---- south-west: a long table to read at --------------------------------------------------------------------------------------------
{
  const W = wall(5, 17.0), S = { side: 'sw' }, m = basis(W, 0, 0, 0), { M } = local(m), y = TOP + 0.15, w = 9.4, d = 3.0; stick('walnut', w, 0.24, d, M(0, y - 0.12, 0), S); stick('leather', w - 0.7, 0.03, d - 0.6, M(0, y + 0.006, 0), ON({ tint: [0.5, 0.9, 0.7] }, S)); run('art', deeper(W, d / 2 - 0.15), [[-w / 2 + 0.3, y - 0.68], [w / 2 - 0.3, y - 0.68]], false, pf(0.36, 0).band('laurel').l(0, 0), { every: 4 });
  block('wood', W, -w / 2 + 0.3, w / 2 - 0.3, y - 0.75, y - 0.24, -d / 2 + 0.18, d / 2 - 0.18, ON({ skip: 't' }, ALONG)); for (const x of [-1, 1]) { for (const z of [-1, 1]) turn('wood', pf(0.22, FL).c(0.30, FL + 0.32, 0.4, 3).l(0.16, FL + 0.48).l(0.16, FL + 0.7).c(0.44, FL + 1.6, 0.22, 4).c(0.17, FL + 2.7, 0.14, 4).l(0.28, FL + 2.85).l(0.28, y - 0.7), 10, M(x * (w / 2 - 0.75), 0, z * (d / 2 - 0.62)), ON({ uv: (t, q) => [t * 0.4, q.d / 5] }, S)); lath('walnut', [[x * (w / 2 - 0.75), FL + 0.6, -d / 2 + 0.6], [x * (w / 2 - 0.75), FL + 0.6, d / 2 - 0.6]], 0.26, 0.20, m, ON({ across: [1, 0, 0], segs: 1 }, S)); } lath('walnut', [[-w / 2 + 0.75, FL + 0.6, 0], [w / 2 - 0.75, FL + 0.6, 0]], 0.30, 0.20, m, ON({ across: [0, 0, 1], segs: 1 }, S));
  for (const x of [-2.6, 2.6]) { const p = M(x, y, -0.35).elements; banker(p[12], p[13], p[14], Math.atan2(W.n[0], W.n[2]), 1.12, S); } openBook(M(-2.5, y + 0.02, 0.85, 0.08), 1.75, 1.15, S); openBook(M(2.3, y + 0.02, 0.90, -0.12), 1.6, 1.1, S, 'chart'); volume(M(0.1, y + 0.02, 0.1, 0.3), 1.5, 0.30, 1.05, 37, S); volume(M(0.05, y + 0.32, 0.12, 0.05), 1.4, 0.26, 1.0, 12, S); volume(M(0.12, y + 0.58, 0.06, 0.55), 1.2, 0.22, 0.9, 50, S);
  for (const [x, r] of [[-2.5, 0.10], [2.4, -0.16]]) {                          // two chairs, their backs like rooks
    const c = M(x, FL, 2.7, Math.PI + r), C = (...a) => c.clone().multiply(xf(...a)), hs = 2.45; stick('walnut', 1.9, 0.18, 1.8, C(0, hs, 0), S); stick('navy', 1.7, 0.24, 1.6, C(0, hs + 0.18, 0), ON({ r: 0.10 }, S)); for (const e of [-1, 1]) { lath('walnut', [[e * 0.84, 0, -0.95], [e * 0.84, hs, -0.80], [e * 0.88, hs + 2.7, -1.05]], 0.18, 0.22, c, ON({ across: [1, 0, 0], segs: 4 }, S)); made('walnut', pf(0.09, 0).c(0.14, 0.3, 0.4, 2).l(0.10, 0.5).l(0.14, hs - 0.1), 7, C(e * 0.8, 0, 0.72), S); geo('things', new THREE.SphereGeometry(0.11, 7, 5), C(e * 0.88, hs + 2.82, -1.05), ON(lump('gold'), S)); }
    lath('walnut', [[-0.9, hs + 2.35, -1.02], [0, hs + 2.35, -1.10], [0.9, hs + 2.35, -1.02]], 0.62, 0.12, c, ON({ across: [0, 1, 0], segs: 3 }, S)); for (const e of [-0.6, -0.2, 0.2, 0.6]) lath('walnut', [[e, hs, -0.84], [e * 1.03, hs + 2.1, -1.04]], 0.10, 0.06, c, ON({ across: [1, 0, 0], segs: 1 }, S));
  }
}

// ---- south-east: Vida's poem open on a lectern, a lamp over it -----------------------------------------------------------------------
part('lectern');
{
  const W = wall(3, 17.4), S = { side: 'se' }, m = basis(W, 0, 0, 0), { M, P } = local(m), y = 0.55; made('walnut', pf(1.05, FL).l(1.05, FL + 0.14).c(0.80, FL + 0.34, 0.3, 2).l(0.44, FL + 0.44).c(0.22, FL + 0.9, -0.25, 3).l(0.20, FL + 1.3).c(0.42, FL + 2.0, 0.25, 4).c(0.18, FL + 2.9, 0.12, 3).l(0.16, y - 0.9).c(0.46, y - 0.46, -0.25, 3).l(0.46, y - 0.38), 16, m, S); for (const h of [FL + 1.22, FL + 2.86, y - 0.96]) made('gold', pf(0.21, h).c(0.21, h + 0.16, 0.5, 2), 14, m, S); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.785; made('gold', pf(0.10, 0).c(0.22, 0.14, 0.4, 2).c(0.06, 0.26, 0.3, 2), 8, M(Math.cos(a) * 0.98, FL - 0.02, Math.sin(a) * 0.98), S); }
  const D = M(0, y, 0, 0, 1, 0.62), Q = (...a) => D.clone().multiply(xf(...a)); stick('walnut', 3.5, 0.16, 2.5, Q(0, 0, 0), S); stick('walnut', 3.5, 0.26, 0.14, Q(0, 0.14, 1.22), S); { const l = local(D); picture('verse7', l.P(-1.6, -0.05, 1.302), l.D(1, 0, 0), l.D(0, 1, 0), 3.2, 0.225, ON({ vert: true }, S)); } openBook(Q(0, 0.09, 0.02), 2.9, 1.99, S); lath('wine', [[0.05, 0.40, -0.95], [0.08, 0.36, 0.2], [0.10, 0.22, 1.02], [0.16, -0.3, 1.38]], 0.12, 0.02, D, ON({ across: [1, 0, 0], segs: 6 }, S));
  pipe('brass', [P(1.45, y - 0.2, -0.75), P(1.55, y + 1.5, -1.0), P(1.1, y + 2.5, -0.9), P(0.35, y + 2.45, -0.45)], 0.05, null, ON({ segs: 12, radial: 6 }, S)); const k = M(0.0, y + 2.38, -0.28, 0, 1, 0.35); made('brass', pf(0.72, -0.12).c(0.44, 0.22, 0.25, 4).c(0.10, 0.34, 0.2, 2).l(0, 0.36), 16, k, S); made('gold', pf(0.70, -0.13).c(0.74, -0.09, 0.5, 2).l(0.70, -0.06), 16, k, S); geo('lamp', (() => { const g = new THREE.CircleGeometry(0.62, 16), U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, ...shine('bulb', U.getX(i), U.getY(i))); return g.rotateX(Math.PI / 2); })(), k.clone().multiply(xf(0, -0.08, 0)), S);
  { const l = local(k), c = 0.8; lit(l.P(-c / 2, -0.12, -c / 2), [46, 32, 17], l.D(1, 0, 0).map((v) => v * c), l.D(0, 0, 1).map((v) => v * c)); }
}
part('');

// ---- east: a wing chair by the fire, a small round table with a cup of cocoa -------------------------------------------------------------
use(at('parts/chair.part'), xf(16.6, FL, 4.3, Math.PI / 2 + Math.PI + 0.55, 0.92), { side: 'e' });
{
  const S = { side: 'e' }, x = 16.9, z = -3.6, m = xf(x, FL, z), h = 3.1; made('walnut', pf(0.12, 0.8).c(0.30, 1.4, 0.25, 3).l(0.12, 2.0).l(0.20, h - 0.12).l(1.18, h - 0.10).c(1.18, h, 0.5, 2).l(0, h), 20, m, S); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.4, c = Math.cos(a), s = Math.sin(a); lath('walnut', [[c * 0.08, 0.95, s * 0.08], [c * 0.5, 0.75, s * 0.5], [c * 0.85, 0.2, s * 0.85], [c * 1.1, 0.05, s * 1.1]], [0.26, 0.16], [0.30, 0.10], m, ON({ across: [-s, 0, c], segs: 6 }, S)); }
  const c = xf(x - 0.35, FL + h, z + 0.3, 0.6); made('cream', pf(0.40, 0.02).c(0.44, 0.07, 0.4, 2).l(0.2, 0.03), 16, c, S); made('navy', pf(0.16, 0.03).c(0.27, 0.22, 0.2, 2).l(0.29, 0.52).l(0.26, 0.52).l(0.24, 0.42).l(0, 0.42), 14, c, S); geo('things', new THREE.CircleGeometry(0.25, 12).rotateX(-Math.PI / 2), c.clone().multiply(xf(0, 0.44, 0)), ON(lump('wine', [0.7, 0.9, 0.7]), S)); pipe('navy', [[0.27, 0.42, 0], [0.46, 0.40, 0], [0.42, 0.18, 0], [0.24, 0.16, 0]], 0.04, c, ON({ segs: 7, radial: 5 }, S)); steam.push({ at: [x - 0.35, FL + h + 0.95, z + 0.3], w: 0.55, h: 1.3 }); volume(xf(x + 0.35, FL + h, z - 0.35, 0.9), 1.15, 0.24, 0.82, 21, S);
}

// ---- the orrery under the dome: an opal sun, five planets that go round it -------------------------------------------------------------
const SUN = [0, 17.4, 0];
part('chand');
{
  const [, y] = SUN, m = xf(0, y, 0), q = of('gold', 0.5), hoop = (r, w, d, mx, n) => turn('things', pf(r, -w / 2).l(r + d, -w / 2).l(r + d, w / 2).l(r, w / 2).l(r, -w / 2), n || 40, mx, { uv: (t, u) => q(t * 6, u.d) });
  pipe('brass', [[0, 34.9, 0], [0, y + 2.2, 0]], 0.075, null, { segs: 1, radial: 6 }); for (const h of [21, 25, 29, 33]) made('gold', pf(0.07, -0.25).c(0.26, 0, 0.3, 3).c(0.07, 0.25, 0.3, 3), 10, xf(0, h, 0)); made('gold', pf(0.10, 2.9).c(0.42, 2.45, -0.3, 3).l(0.30, 2.2).c(0.55, 1.75, -0.2, 3).l(0.10, 1.72), 14, m, { flip: true });
  ball(0.98, m); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, l = i % 2 ? 1.42 : 1.62; lath('gold', [[Math.cos(a) * 0.98, 0, Math.sin(a) * 0.98], [Math.cos(a) * 1.2, 0.05 * (i % 2 ? 1 : -1), Math.sin(a) * 1.2], [Math.cos(a) * l, 0, Math.sin(a) * l]], [0.24, 0.02], 0.05, m, { across: [-Math.sin(a), 0, Math.cos(a)], segs: 4 }); } hoop(1.66, 0.07, 0.05, m); hoop(1.74, 0.10, 0.06, m.clone().multiply(xf(0, 0, 0, 0.3, 1, Math.PI / 2))); hoop(1.80, 0.10, 0.06, m.clone().multiply(xf(0, 0, 0, 0.3 + Math.PI / 2, 1, Math.PI / 2)));
  made('brass', pf(0.16, -3.2).l(0.16, -1.9).c(0.30, -1.75, -0.3, 2).l(0.12, -1.55).l(0.12, -0.95), 12, m); made('gold', pf(0.02, -4.1).c(0.34, -3.62, 0.35, 4).c(0.16, -3.2, 0.2, 3), 14, m); burn(0, y, 0, 1.0, [330, 232, 134]); halos.push([0, y, 0, 3.3, 0.34, 0.25, 0.14, 'chand']);
  // [how far out, seconds round, where it starts, the planet's radius, its colour, a moon, a ring]
  [[1.9 + 0.35, 17, 0.10, 0.17, [0.9, 0.75, 0.6], 'silver'], [3.0, 29, 0.42, 0.27, [1.5, 1.15, 0.6], 'cream'], [3.85, 41, 0.78, 0.30, [0.5, 1.2, 2.6], 'navy', 1], [4.85, 67, 0.25, 0.56, [1.1, 0.80, 0.55], 'cream'], [6.0, 97, 0.60, 0.44, [1.2, 0.95, 0.55], 'gold', 0, 1]].forEach(([r, time, start, s, tint, stuff, moon, belt], i) => {
    const name = 'planet' + i, h = -1.98 - i * 0.24; part(name); pivots[name] = SUN; made('brass', pf(0.19, h - 0.08).l(0.26, h - 0.05).l(0.26, h + 0.05).l(0.19, h + 0.08), 12, m); pipe('brass', [[-1.0, h, 0], [r - 0.10, h, 0], [r, h + 0.14, 0], [r, -s - 0.02, 0]], [0.055, 0.04], m, { segs: 10, radial: 5 }); made('gold', pf(0, -0.16).c(0.16, 0, 0.3, 2).c(0, 0.16, 0.3, 2), 8, m.clone().multiply(xf(-1.05, h, 0, 0, 1, 0, Math.PI / 2))); made('gold', pf(0.05, h + 0.4).c(0.05, h + 0.62, 0.5, 3), 7, m.clone().multiply(xf(r, 0, 0)));
    geo('things', new THREE.SphereGeometry(s, 16, 11), m.clone().multiply(xf(r, 0, 0, 0, 1, 0, 0.3)), ON(lump(stuff), { tint })); if (s > 0.4) for (const [e, w] of [[-0.2, 0.10], [0.12, 0.14]]) made('leather', pf(Math.sqrt(s * s - e * e) + 0.004, e - w / 2).l(Math.sqrt(s * s - e * e) + 0.010, e).l(Math.sqrt(s * s - (e + w / 2) ** 2) + 0.004, e + w / 2), 16, m.clone().multiply(xf(r, 0, 0, 0, 1, 0, 0.3)), { tint: [1.6, 1.3, 1.0] }); if (belt) made('gold', pf(s * 1.4, 0.015).l(s * 2.1, 0.015).l(s * 2.1, -0.015).l(s * 1.4, -0.015).l(s * 1.4, 0.015), 30, m.clone().multiply(xf(r, 0, 0, 0, 1, 0, 0.42)), { flip: true });
    if (moon) { pipe('brass', [[r, -s - 0.10, 0], [r + 0.30, -s - 0.02, 0.35], [r + 0.42, 0.0, 0.50]], 0.025, m, { segs: 5, radial: 4 }); geo('things', new THREE.SphereGeometry(0.10, 9, 6), m.clone().multiply(xf(r + 0.42, 0.08, 0.50)), lump('silver')); }
    moves.push({ part: name, in: 'chand', spin: { at: SUN, axis: [0, 1, 0] }, time, at: start });
  });
}
part('');

// ---- the table: green leather in a walnut frame, on four turned legs ----------------------------------------------------------------------
{
  const H = TABLE.half, i0 = 4.9; part('table'); for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (const [a0, a1, b0, b1] of [[i0, H, 0, H], [0, i0, i0, H]]) { const X = (s) => mix(a0, a1, sx > 0 ? s : 1 - s), Z = (t) => mix(b0, b1, sz > 0 ? 1 - t : t); sheet('table', (s, t) => [sx * X(s), TOP, sz * Z(t)], 1, 1, a1 - a0, b1 - b0, { k: 1.5, uv: (s, t) => [X(s) / TABLE.reach, 1 - Z(t) / TABLE.reach] }); }      // a quarter of the top, four times, open under the board
  const Q = (d) => [[-H + d, -H + d], [-H + d, H - d], [H - d, H - d], [H - d, -H + d]], E = { vert: true, every: 2.4 }, F = FLOORP(0);
  sweep('art', Q(0), true, pf(-0.34, TOP - 0.64).band('gold').l(-0.04, TOP - 0.60).band('acanthus').c(0.16, TOP - 0.22, 0.2, 4).band('gold').l(0.20, TOP - 0.20).band('rope').c(0.05, TOP + 0.01, 0.5, 3).band('gold').l(-0.05, TOP), F, E); part('under');
  sweep('art', Q(0.62), true, pf(-0.30, TOP - 1.72).band('gold').l(0.06, TOP - 1.70).c(0.06, TOP - 1.58, 0.5, 2).band('scroll').l(0.0, TOP - 1.52).l(0.0, TOP - 0.76).band('gold').l(0.06, TOP - 0.72).l(0.06, TOP - 0.60), F, E); sweep('wood', Q(0.92), true, pf(-2.0, TOP - 1.70).l(0, TOP - 1.70), F, ON(ALONG, E));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const m = xf(sx * (H - 1.35), 0, sz * (H - 1.35)); L.block('things', 1.62, 0.62, 1.62, m.clone().multiply(xf(0, TOP - 1.98, 0)), { r: 0.06, uv: (a, b) => of('walnut', 0.4)(a, b) }); made('gold', pf(0.62, TOP - 2.42).c(0.62, TOP - 2.26, 0.5, 3), 20, m);
    sheet('wood', (() => { const C = through([[0.40, TOP - 2.36, 0], [0.90, TOP - 2.62, 0], [0.98, TOP - 2.95, 0], [0.62, TOP - 3.35, 0], [0.34, TOP - 3.55, 0]]); return (s, t) => { const a = -s * TAU, p = C.p(t), k = 1 - 0.10 * (1 - Math.abs(Math.sin(a * 7))) * Math.sin(Math.PI * t); return new V3(Math.cos(a) * p[0] * k, p[1], Math.sin(a) * p[0] * k).applyMatrix4(m).toArray(); }; })(), 42, 9, 1, 1, { vert: true, flip: false, uv: (s, t) => [s * 1.2, t * 0.4] });
    made('gold', pf(0.40, TOP - 3.68).c(0.36, TOP - 3.50, 0.5, 3), 18, m); made('walnut', pf(0.62, FL).l(0.66, FL + 0.10).l(0.66, FL + 0.30).c(0.34, FL + 0.44, 0.3, 2).l(0.34, TOP - 3.6), 18, m);
  }
  for (const [a, b] of [[[-1, -1], [1, 1]], [[-1, 1], [1, -1]]]) lath('walnut', [a, b].map(([x, z]) => [x * (H - 1.35), FL + 0.36, z * (H - 1.35)]), 0.62, 0.22, null, { across: [a[1] * -1, 0, a[0]], segs: 6 }); made('gold', pf(0.70, FL + 0.46).l(0.70, FL + 0.56).c(0.34, FL + 0.74, -0.3, 3).c(0.62, FL + 1.25, 0.3, 3).c(0.16, FL + 1.75, 0.25, 3).c(0, FL + 2.05, 0.4, 3), 16);
  part(''); L.cbox('ghost', 9.9, 0.44, 9.9, [0, TOP + 0.22, 0], { skip: 'u', vert: true });
}

// ---- on the table: far on the left a reading lamp, on the right books; near on the left a chart of the sky, on the right ink and the score --------
part('ontable');
{
  banker(-7.95, TOP, -7.35, 0.42, 1.25);
  const s = xf(7.85, TOP, -7.35, -0.35), up = (...a) => s.clone().multiply(xf(...a)); volume(up(0, 0, 0, 0), 2.9, 0.46, 2.15, 33); volume(up(0.05, 0.46, 0.02, 0.10), 2.75, 0.40, 2.06, 14); volume(up(-0.05, 0.86, 0, -0.07), 2.62, 0.36, 2.0, 58);
  // a chart held flat by a chess pawn and a burning-glass
  const c = xf(-8.0, TOP + 0.03, 6.75, 0.32), C = local(c); sheet('art', (p, t) => { const x = (p - 0.5) * 2.9, z = (0.5 - t) * 2.4, e = Math.max(0, Math.abs(x) - 1.12); return C.P(x, 0.02 + e * e * 1.6, z); }, 12, 1, 2.9, 2.4, { k: 1.4, uv: (p, t) => spot('chart', p, t) }); for (const e of [-1, 1]) pipe('paper', [[e * 1.50, 0.20, -1.2], [e * 1.50, 0.20, 1.2]], 0.10, c, { segs: 1, radial: 9 });
  made('gold', pf(0.24, 0).l(0.24, 0.08).c(0.10, 0.26, -0.2, 3).l(0.09, 0.50).c(0.18, 0.58, -0.2, 2).c(0.09, 0.70, 0.2, 2).c(0, 1.02, 0.5, 5), 16, C.M(-0.95, 0.02, 0.82)); { const g = C.M(0.55, 0.12, 0.35, 0.7); geo('things', new THREE.TorusGeometry(0.50, 0.055, 7, 26).rotateX(Math.PI / 2), g, lump('gold')); geo('glass', new THREE.SphereGeometry(0.47, 18, 8).scale(1, 0.16, 1), g, { tint: [1.0, 1.02, 1.04] }); made('walnut', pf(0.055, 0.52).c(0.10, 0.95, 0.1, 3).c(0.07, 1.42, 0.1, 3).l(0, 1.46), 9, g.clone().multiply(xf(0, 0, 0, 0, 1, Math.PI / 2))); }
  // ink, a white quill, the score of the game, a candle
  const k = xf(8.1, TOP, 6.1, -0.28), K = local(k); made('ebony', pf(0.72, 0).l(0.74, 0.10).l(0.66, 0.16).l(0, 0.16), 24, k); turn('glass', pf(0.34, 0.16).c(0.40, 0.30, 0.2, 2).l(0.38, 0.62).c(0.20, 0.78, 0.3, 3).l(0.20, 0.86), 16, k, { tint: [0.55, 0.75, 1.5], uv: () => [0, 0] }); made('navy', pf(0.30, 0.18).l(0.33, 0.48).l(0, 0.48), 14, k, { tint: [0.3, 0.3, 0.4] }); made('gold', pf(0.21, 0.82).c(0.24, 0.92, 0.5, 2).l(0.15, 0.94), 14, k); lath('ivory', [[0.02, 0.5, 0], [0.30, 1.5, -0.12], [0.75, 2.55, -0.30], [1.25, 3.25, -0.42]], [0.05, 0.02], 0.03, k, { across: [0, 0.3, 1], segs: 8 }); { const q = of('paper', 0.6), spineOf = through([[0.20, 1.2, -0.08], [0.45, 1.9, -0.19], [0.80, 2.62, -0.31], [1.30, 3.32, -0.43]]); for (const e of [-1, 1]) for (const f of [0, 1]) sheet('things', (a, t) => { const p = spineOf.p(t), w = 0.34 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)) ** 0.7 * (e > 0 ? 1 : 0.7), x = f ? 1 - a : a; return K.P(p[0] - e * w * x * 0.34, p[1] + e * w * x * 0.12 - 0.10 * x, p[2] + e * w * x * 0.95); }, 2, 8, 1, 1, { vert: true, tint: [1.35, 1.3, 1.25], uv: (a, t) => q(a * 0.4, t * 2.2) }); }
  { const p = xf(7.55, TOP + 0.012, 8.05, 0.16), P = local(p); plane('art', P.P(-0.72, 0, 0.98), P.D(1, 0, 0), P.D(0, 0, -1), 1.44, 1.96, { k: 2, uv: (a, t) => spot('score', a, t) }); plane('things', P.P(-0.80, -0.006, 1.05), P.D(1, 0, 0), P.D(0, 0, -1), 1.62, 2.12, { k: 1.2, uv: (a, t) => PAPER(a, t) }); }
  { const x = 9.05, z = 4.55, b = xf(x, TOP, z); made('brass', pf(0.46, 0).l(0.48, 0.05).c(0.30, 0.12, -0.2, 2).l(0.12, 0.14).l(0.11, 0.42).l(0.16, 0.44).l(0.15, 0.50).l(0, 0.48), 18, b); pipe('brass', [[0.44, 0.06, 0], [0.70, 0.18, 0], [0.62, 0.36, 0], [0.42, 0.24, 0]], 0.04, b, { segs: 8, radial: 5 }); candle(x, TOP + 0.46, z, 1.25); }
}
part('');

// asleep on the books: the library's cat
part('cat'); pivots.cat = [7.85, TOP + 1.22, -7.35]; use(at('lparts/cat.part'), xf(7.82, TOP + 1.215, -7.45, -0.40, 1.04)); moves.push({ part: 'cat', time: 3.6, breathe: { at: pivots.cat, by: [0.010, 0.026, 0.010] } });
part('');

// ---- for the game -------------------------------------------------------------------------------------------
{ const az = -8 * Math.PI / 180, up = 42 * Math.PI / 180, k = 5.2; lights.push([2, Math.sin(az) * Math.cos(up), Math.sin(up), -Math.cos(az) * Math.cos(up), 0.012, 0.62 * k, 0.80 * k, 1.18 * k, 0, 0, 0, 0, 0, 0]); }      // the moon through the coloured glass
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = ON({ file: at('ls/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = ON({ file: at(`ls/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 82 }); two('art', 'n', { tile: 1, sharp: 8, q: 74, wide: 1024 }); two('art', 'r', { tile: 1, q: 76, wide: 1024 });
colour('book', { sharp: 8, q: 82 }); two('book', 'n', { q: 72, wide: 1024 }); two('book', 'r', { q: 76, wide: 1024 });
colour('carpet', { tile: 1, sharp: 8, q: 82, wide: 3072 }); two('carpet', 'n', { tile: 1, q: 68, wide: 1024 }); two('carpet', 'r', { tile: 1, q: 72, wide: 1024 });
colour('floor', { tile: 1, sharp: 8, q: 82 }); two('floor', 'n', { tile: 1, q: 70, wide: 512 }); two('floor', 'r', { tile: 1, q: 74, wide: 512 });
colour('wood', { tile: 1, q: 80, wide: 512 }); two('wood', 'n', { tile: 1, q: 70, wide: 512 }); two('wood', 'r', { tile: 1, q: 74, wide: 256 });
colour('stone', { tile: 1, q: 80 }); two('stone', 'n', { tile: 1, q: 72, wide: 512 }); two('stone', 'r', { tile: 1, q: 74, wide: 256 });
colour('table', { sharp: 8, q: 86 }); two('table', 'n', { q: 72, wide: 512 }); two('table', 'r', { q: 78, wide: 512 });
colour('things', { q: 84 }); two('things', 'n', { q: 72, wide: 512 }); two('things', 'r', { q: 78, wide: 512 });
colour('globe', { tile: 1, q: 82 }); colour('owl', { q: 86 }); colour('stain', { sharp: 8, q: 86 }); two('stain', 'r', { q: 78, wide: 768 });
pics['chair-c'] = { file: at('parts/chair-c.png'), kind: 'colour', half: 1, q: 80 }; pics['chair-n'] = { file: at('parts/chair-n.png'), kind: 'two', half: 1, q: 72 }; pics['chair-r'] = { file: at('parts/chair-r.png'), kind: 'two', half: 1, q: 72 };
const GAIN = 1.0, SHINES = 3.4 * GAIN / Math.PI; mats.lamp.glow = [2.6, 2.5, 2.4];
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 86, wide: 1792 }], ['spires-c', 'colour', { sharp: 4, q: 86, wide: 1152 }], ['near-c', 'colour', { sharp: 4, q: 84, wide: 2048 }], ['town-c', 'colour', { sharp: 4, q: 80, wide: 2048 }], ['cover-r', 'two', { q: 84, wide: 1024 }], ['cover2-r', 'two', { q: 84, wide: 1024 }]]) pics[n] = ON({ file: at('lview/' + n + '.png'), kind }, o);
const AZ = -4.9 * Math.PI / 180, EL = 6.6 * Math.PI / 180, layer = (n, a, k, o) => ON({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp }, o);
module.exports = {
  lights, pivots, split: 400, gel: at('ls/gel.f32'), whole: ['art', 'wood', 'table', 'floor', 'carpet', 'pane', 'stain', 'lamp', 'owl', 'globe'],
  pack: {
    flames, fires, steam, halos, simplify: { parts: {}, mats: { stone: 0.010 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, mirrored: [], env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-RW, FL, -25.3], [RW, 36, RW]], probe: [0, 3.4, 0], floorY: FL, tableY: TOP, chandelierY: SUN[1], chandelierR: 6.6, aside: ['stair', 'globe', 'scope', 'lectern'], under: 9.6, bounds: { r: 16, y0: -4, y1: 13.5, tableS: 9.9, tableY: TOP, solid: [] },
      outdoor: false, vista: true, fog: '#0c1226', fogDensity: 0, hemi: ['#f3dcb6', '#4a3524'], lights: { hemi: 0.75, chand: 0, color: '#ffd09a', fire: 1 }, glow: 1.0,
      key: { from: [-6, 19, 12], color: '#ffe2ba', power: 4.0 },
    },
    far: { eye: [0, 5.5, 0], sun: [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL)], low: -4, bend: 1.35, warp: FAR.sky.warp, glow: SHINES, halo: [0.09, 0.13, 0.24], moon: { az: -4.9, el: 6.6, size: 0.95, light: [2.9, 2.9, 2.7], phase: [-0.42, 0.30, 0.86] }, stars: 260,
      sheets: [layer('town', 'cover-r', 0, { on: [[1800, -420], [1800, 700]] }), layer('spires', 'cover-r', 1, { on: [[900, -200], [900, 400]] }), layer('near', 'cover2-r', 0, { on: [[36, -72], [480, -72], [480, 140]] })] },
    snow: { box: [-9, 9, FL + 0.3, 14, -23, -3], n: 200, size: 0.030, fall: 0.05, wind: [0.06, 0.04], light: [0.42, 0.46, 0.56] },
    birds: [], moves,
  },
};
