'use strict';
// A study in the Forbidden City on a clear evening about 1420, all red lacquer and gold. On its far side (-z) a
// round moon gate, dragons climbing it on both sides, frames the great court with the Hall of Supreme Harmony
// (painted, ./ming/far.py). In the west (-x) a pair of doors stands open to the low sun; in the east hang ink
// paintings over a long table; behind the players stands the golden dragon throne on its dais.
// ../layout.js reads this; WORK lies in the folder that holds cs/ (ming/surfaces.py) and cview/ (../view.py).
const path = require('path');
const L = require('../shapes.js');
const { mix, step, noise, through, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, GATE, TABLE, RUG, SCROLLS } = require('./ming/pictures.js');
const FAR = require('./ming/far.json');
const { THREE, K, TAU, add3, nrm, rng, part, mat, geo, xf, sheet, plane, flat, outline, pf, sweep, turn, block, cbox, FLOORP, rect, circle } = L;
const at = (f) => path.join(L.work, '..', f);
const FL = -4.6, TOP = -0.46;                                                   // floor, table top
const NZ = -17.6, SZ = 22, WX = 22, CE = 17.4;                                  // the far wall, the one behind us, half the room's width, the ceiling
const YB = GATE.y1, HB = 2.0, PX = 13, PZ = 13.6;                               // the beams' underside and height; the four pillars
const UP = [0, 1, 0];
const lights = [], flames = [], fires = [], pivots = {}, moves = [];
L.sides((x, y, z) => (z < -12.5 ? 'n' : z > 12.5 ? 's' : x > 13 ? 'e' : x < -13 ? 'w' : ''));
const GROUND = { side: 'ground' }, ROOF = { side: 'roof' };

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const worked = (n, o) => Object.assign({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o);
const DRAWN = {
  art: [[0.39, 0.186, 0.111], { c: 'art-c', n: 'art-n', r: 'art-r', gloss: 1.15, open: 0.15 }],
  lacquer: [[0.239, 0.010, 0.006], worked('lacquer', { gloss: 1.2, open: 0.15 })],
  floor: [[0.085, 0.067, 0.054], worked('floor', { gloss: 1.35, open: 0.25 })],
  rug: [[0.40, 0.24, 0.12], worked('rug', { gloss: 0.3, sheen: [0.10, 0.08, 0.05] })],
  stone: [[0.68, 0.65, 0.576], worked('stone', { gloss: 0.8 })],
  table: [[0.376, 0.077, 0.028], { c: 'table-c', r: 'table-r', gloss: 1.2, open: 0.3, top: 1 }],
  lattice: [[0.324, 0.097, 0.035], { c: 'lattice-c', r: 'lattice-r', rk: 'cut', rough: 0.35, gloss: 1.0, thin: 0 }, { sheet: true, cut: at('cs/lattice.cut') }],
  paper: [[0.70, 0.50, 0.30], { kind: 'view', c: 'paper-c', glow: [1.25, 1.2, 1.15] }],
  silk: [[0.70, 0.50, 0.30], { kind: 'view', c: 'paper-c', glow: [1.25, 1.2, 1.15] }, { clear: true }],      // the lanterns' own: their light goes through
  scroll: [[0.606, 0.518, 0.323], { c: 'scroll-c', rough: 0.85, gloss: 0.4 }],
  things: [[0.415, 0.329, 0.217], { c: 'things-c', n: 'things-n', r: 'things-r', gloss: 1.1, open: 0.3 }],
  leaf: [[0.20, 0.24, 0.10], { c: 'things-c', rough: 0.6, gloss: 0.8, thin: 0.4, sway: 0.12 }, { sheet: true }],
  ghost: [[0.40, 0.30, 0.20], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe, lath } = stuffs(['lacquer', 'gold', 'bronze', 'rosewood', 'ebony', 'celadon', 'porcelain', 'yellow', 'silk', 'jade', 'paper', 'peach', 'leaf', 'bark', 'soot', 'stone']);

// The painted sheet. A run of a moulding takes a whole number of motifs from its band.
const PIX = 2048, V = (y) => 1 - y / PIX;
{
  const bands = {}; for (const [n, [y, h, m]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m, n: PIX / m };
  bands.gold = { v0: V(822), v1: V(778), h: 44, m: 64, n: 32 }; bands.red = { v0: V(886), v1: V(842), h: 44, m: 64, n: 32 }; L.trims({ w: 1, bands });
}
// a flat piece of a band over the height h; from: the dot it starts at
const painted = (band, o, u, v, w, h, from, opt) => { const [y, high] = BANDS[band], px = high / h; plane('art', o, u, v, w, h, Object.assign({ uv: (s, t) => [((from || 0) + s * w * px) / PIX, V(y + 1.5 + (high - 3) * (1 - t))] }, opt)); };
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PIX, V(y + 3 + (h - 6) * (1 - b))]; };
const picture = (name, o, u, v, w, h, opt) => plane('art', o, u, v, w, h, Object.assign({ uv: (s, t) => spot(name, s, t) }, opt));
const RED = { tile: 6 }, MB = { tile: 7 };
const down = (m, x0, z0, x1, z1, y, o) => plane(m, [x0, y, z0], [1, 0, 0], [0, 0, 1], x1 - x0, z1 - z0, o);   // a face looking down
const gilt = (s, r) => of('gold')(s * 0.4, r.d);

// ---- light -----------------------------------------------------------------------------------------------
const AZ = -118 * Math.PI / 180, EL = 7.6 * Math.PI / 180, SUN = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL)];
lights.push([2, ...SUN, 0.022, 6.4, 3.6, 1.5, 0, 0, 0, 0, 0, 0]);
const lit = (x, y, z, c, a, b) => lights.push([1, x, y, z, 0, ...c, ...a, ...b, 0]);
lit(-11, 12.4, -11, [2.6, 1.95, 1.3], [22, 0, 0], [0, 0, 22]);                     // the painted ceiling gives back all the evening
lit(-15, 9.4, 15, [1.5, 1.05, 0.62], [30, 0, 0], [0, 0, -30]);                    // the lanterns' light on their way up to it
lit(WX - 2.6, 12.2, -5.5, [7.5, 5.8, 3.8], [0, 0, 11], [-0.9, -1.2, 0]);          // the great painting's own
lit(-6.5, 11.4, 15.6, [8.5, 6.1, 3.6], [13, 0, 0], [0, 1.0, 1.0]);                // and the throne's
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);

// ---- the floor of golden bricks, the emperor's carpet on it ---------------------------------------------------
const bricks = (x0, z0, x1, z1, y, o) => plane('floor', [x0, y, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, Object.assign({ uv: (s, t) => [mix(x0, x1, s) / 20, -mix(z1, z0, t) / 20] }, GROUND, o));
{
  const Q = RUG, y = FL; bricks(-WX, NZ - 1.0, WX, -Q, y, { k: 1.1 }); bricks(-WX, Q, WX, SZ, y, { k: 0.9 }); bricks(-WX, -Q, -Q, Q, y, { k: 1.2 }); bricks(Q, -Q, WX, Q, y, { k: 0.9 });
  const h = 0.12, n = 1; for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {      // a quarter of the carpet, four times
    const X = (s) => (sx > 0 ? s : 1 - s), Z = (t) => (sz > 0 ? 1 - t : t);
    sheet('rug', (s, t) => [sx * X(s) * Q, FL + h, sz * Z(t) * Q], n, n, Q, Q, Object.assign({ k: 0.8, uv: (s, t) => [0.002 + 0.996 * X(s), 0.998 - 0.996 * Z(t)] }, GROUND));
  }
  sweep('things', rect(-Q, -Q, Q, Q), true, pf(0.0, h).l(-0.05, 0), FLOORP(FL), { vert: true, every: 6, uv: (s, r) => of('silk')(s * 0.3, r.d) });
}

// ---- lattice doors: frames of lacquer with a gilt bead, flowers of bars above, a dragon below --------------------
// A door stands on o, u to its right as one looks at it, n toward us; w wide, h high. glow: where on the paper's sheet its
// light lies ('west', 'north', or none: one sees through). foot: how high the closed part is
const PAPER = { west: [0.02, 0.02, 0.46, 0.96], north: [0.52, 0.52, 0.46, 0.46], lamp: [0.52, 0.02, 0.46, 0.46] };
function door(o, u, n, w, h, glow, c) {
  c = Object.assign({ foot: 0.33, side: undefined }, c); const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(...u), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n)).setPosition(...o), S = c.side ? { side: c.side } : {}, P = (x, y, z) => add3(add3(add3(o, u, x), UP, y), n, z);
  const T = (x, y, z) => M.clone().multiply(xf(x, y, z)), st = 0.24, d = 0.22, bar = (x0, x1, y0, y1, dz) => block('things', x1 - x0, y1 - y0, d, T((x0 + x1) / 2, (y0 + y1) / 2, dz || 0), Object.assign({ r: 0.035, uv: of('lacquer', 0.35) }, S));
  const f = c.foot * h, two = c.foot > 0, y1 = two ? f + 0.62 : st; bar(0, st, 0, h); bar(w - st, w, 0, h); bar(st, w - st, h - st, h); bar(st, w - st, 0, st);
  if (two) { bar(st, w - st, f - st / 2, f + st / 2); bar(st, w - st, f + 0.62 - st / 2, f + 0.62 + st / 2); }
  const back = -0.06, a = w - 2 * st, bead = (x0, y0, x1, y1_) => sweep('things', [[x0, y0], [x0, y1_], [x1, y1_], [x1, y0]].map(([x, y]) => [-x, y]).reverse(), true, pf(0, 0).l(0.0, 0.14).c(-0.075, 0.10, 0.4, 2).l(-0.085, 0.02), { O: P(0, 0, 0), U: u.map((v) => -v), V: UP, N: n }, Object.assign({ vert: true, every: 8, uv: gilt }, S));
  const lo = two ? y1 + st / 2 : st, hi = h - st, b = hi - lo, k = 2.3;
  plane('lattice', P(st, lo, 0.02), u, UP, a, b, Object.assign({ vert: true, nu: 1, nv: Math.max(1, Math.round(b / 2.5)), uv: (s, t) => [s * a / k + 0.125, t * b / (k * 0.867)] }, S)); bead(st, lo, w - st, hi);
  if (glow) { const g = PAPER[glow]; plane('paper', P(st, lo, -0.10), u, UP, a, b, Object.assign({ vert: true, uv: (s, t) => [g[0] + g[2] * ((c.from || 0) + s * (c.part || 1)), g[1] + g[3] * t] }, S)); }
  if (two) { picture('strip', P(st, f + st / 2, back), u, UP, a, 0.62 - st, Object.assign({ vert: true }, S)); picture('skirt', P(st, st, back), u, UP, a, f - 1.5 * st, Object.assign({ vert: true }, S)); bead(st, st, w - st, f - st / 2); }
}
// a bay of them from o along u: k doors w wide in all under a transom; open: the ones left out
function bay(o, u, n, w, k, glow, c) {
  c = Object.assign({ h: 12.6, y: FL + 0.0, sill: 0.34, open: [], top: 3.4 }, c); const S = c.side ? { side: c.side } : {}, H = YB - FL - c.sill - c.top - 0.3, dw = w / k, at_ = (x, y) => add3(add3(o, u, x), UP, y);
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(...u), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n)).setPosition(...o), rail = (y, h, d) => block('things', w, h, d, M.clone().multiply(xf(w / 2, y, 0)), Object.assign({ r: 0.04, uv: of('lacquer', 0.3) }, S));
  rail(c.sill / 2, c.sill, 0.5); rail(c.sill + H + 0.15, 0.30, 0.42);
  for (let i = 0; i < k; i++) if (!c.open.includes(i)) door(at_(i * dw + 0.02, c.sill), u, n, dw - 0.04, H, glow, { side: c.side, from: i / k, part: 1 / k });
  const m = Math.max(1, Math.round(k / 2)), tw = w / m; for (let i = 0; i < m; i++) door(at_(i * tw + 0.02, c.sill + H + 0.30), u, n, tw - 0.04, c.top, c.topGlow === undefined ? glow : c.topGlow, { foot: 0, side: c.side, from: i / m, part: 1 / m });
}

// ---- the far wall: the moon gate between dragons, a pillar and doors on each side --------------------------------
const GC = GATE.cy, GR = 7.9, GO = GATE.r;                                      // its middle, the opening, the ring's outer edge
{
  const z = NZ, r = GO - 0.2, a1 = Math.acos((FL - GC) / r), n = 40;
  for (const q of [1, -1]) {
    const P = []; for (let i = 0; i <= n; i++) { const a = a1 * i / n; P.push([q * Math.sin(a) * r, GC + Math.cos(a) * r]); } P.push([q * GATE.half, FL], [q * GATE.half, YB], [0, YB]); if (q < 0) P.reverse();
    const [sx, sy, sw, sh] = SPOTS.gate; flat('art', outline(P), [0, 0, z], [1, 0, 0], UP, { side: 'n', k: 1.5, uv: (x, y) => [(sx + 2 + Math.abs(x) / GATE.half * (sw - 4)) / PIX, V(sy + 2 + (GATE.y1 - y) / (GATE.y1 - GATE.y0) * (sh - 4))] });
  }
  // the ring: gold, beads and running clouds carved round it; and the thickness of the wall
  const C = circle(GR, 96).reverse(), O = { O: [0, GC, z], U: [-1, 0, 0], V: UP, N: [0, 0, 1] };
  sweep('art', C, true, pf(GO - GR, 0).band('gold').l(GO - GR, 0.16).c(GO - GR - 0.10, 0.26, 0.4, 3).band('bead').l(GO - GR - 0.32, 0.30).band('gold').l(GO - GR - 0.36, 0.36).c(0.10, 0.36, 0.0, 1).l(0.05, 0.36).c(0, 0.30, 0.4, 3).l(0, 0.12), O, { smooth: true, vert: true, side: 'n' });
  sweep('lacquer', C, true, pf(0, 0.12).l(0, -1.25), O, { smooth: true, vert: true, tile: 6, side: 'n' });
  sweep('art', C, true, pf(0.02, -0.42).band('gold').l(-0.05, -0.46).l(-0.05, -0.62).l(0.02, -0.66), O, { smooth: true, vert: true, side: 'n' });
  // the frame round the dragons
  for (const q of [-1, 1]) cbox('lacquer', 1.0, YB - FL, 0.9, [q * (GATE.half + 0.5), (YB + FL) / 2, z + 0.05], Object.assign({ skip: 'btu', k: 0.8, side: 'n' }, RED));
  for (const q of [-1, 1]) { const x0 = GATE.half + 1.0, w = WX - x0; bay([q > 0 ? x0 : -WX, FL, z], [1, 0, 0], [0, 0, 1], w, 3, 'north', { side: 'n' }); }
}
// ---- beams along the walls and between the pillars, painted with paired dragons; carved arms under the ceiling ------
function beam(o, u, n, w, opt) {                                                // from o along u, seen from n
  const Y = (y) => add3(o, UP, y), h = HB - 0.32; const E = Object.assign({ k: 0.8 }, opt); painted('beam', Y(0.16), u, UP, w, h, 512 - (w * 256 / h / 2) % 1024 + 2048, E); painted('gold', Y(0), u, UP, w, 0.16, 0, E); painted('gold', Y(HB - 0.16), u, UP, w, 0.16, 0, E);
 
}
const ARM = [[0.20, 0.34, 'blue'], [0.62, 0.46, 'green'], [1.04, 0.56, 'blue']], TINT = { blue: [0.32, 0.50, 1.15], green: [0.36, 1.45, 0.70] };
function arms(o, u, n, opt) {                                                   // one set of carved arms on a beam, stepping out along n
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(...u), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n)).setPosition(...o), T = (x, y, z) => M.clone().multiply(xf(x, y, z)), b = (w, h, d, x, y, z, c) => geo('things', new THREE.BoxGeometry(w, h, d), T(x, y, z), Object.assign(lump(c === 'gold' ? 'gold' : 'celadon', c === 'gold' ? undefined : TINT[c]), opt));
  b(0.34, 0.26, 0.34, 0, 0.13, 0.12, 'green');
  ARM.forEach(([y, w, c], i) => { const z = 0.12 + i * 0.30; b(w * 2, 0.20, 0.18, 0, y + 0.16, z, c); b(0.18, 0.20, 0.62 + 0.3 * i, 0, y + 0.16, z / 2 + 0.18, c); for (const x of [-w + 0.08, w - 0.08]) b(0.20, 0.17, 0.22, x, y + 0.35, z, c === 'blue' ? 'green' : 'blue'); b(w * 2 - 0.1, 0.05, 0.02, 0, y + 0.16, z + 0.10, 'gold'); });
}
const YT = YB + HB;                                                             // the beams' top
{
  const runs = [[[-WX, YB, NZ + 0.55], [1, 0, 0], [0, 0, 1], 2 * WX, 'n', 15], [[WX, YB, SZ - 0.55], [-1, 0, 0], [0, 0, -1], 2 * WX, 's', 15], [[-WX + 0.55, YB, SZ], [0, 0, -1], [1, 0, 0], SZ - NZ, 'w', 13], [[WX - 0.55, YB, NZ], [0, 0, 1], [-1, 0, 0], SZ - NZ, 'e', 13]];
  for (const [o, u, n, w, side, k] of runs) {
    beam(o, u, n, w, { side, k: 0.7 }); plane('lacquer', add3(o, UP, HB), u, UP, w, CE - YT, Object.assign({ side, k: 0.5 }, RED)); painted('gold', add3(o, n, -0.75), u, n, w, 0.75, 0, { side, k: 0.4 });
    for (let i = 0; i < k; i++) arms(add3(add3(add3(o, u, (i + 0.5) * w / k), UP, HB), n, 0), u, n, { side });
  }
  // free beams on the four pillars: two along, two across
  for (const q of [-1, 1]) for (const [a, u, n, L0, w, side] of [[[q * PX, NZ], [0, 0, 1], [1, 0, 0], NZ, SZ - NZ, q > 0 ? 'e' : 'w'], [[-WX, q * PZ], [1, 0, 0], [0, 0, 1], -WX, 2 * WX, q > 0 ? 's' : 'n']]) {
    const hw = 0.62; for (const d of [-1, 1]) { const o = u[2] ? [a[0] + d * hw, YB, d > 0 ? NZ + w : NZ] : [d > 0 ? -WX : WX, YB, a[1] + d * hw], U = u[2] ? [0, 0, -d] : [d, 0, 0]; beam(o, U, n, w, { side, k: 0.6 }); }
    if (u[2]) down('art', a[0] - hw, NZ, a[0] + hw, SZ, YB, { side, k: 0.5, uv: (s, t) => [t * w * 60 / PIX, V(BANDS.cloud[0] + 3 + (BANDS.cloud[1] - 6) * s)] }); else down('art', -WX, a[1] - hw, WX, a[1] + hw, YB - 0.01, { side, k: 0.5, uv: (s, t) => [s * w * 60 / PIX, V(BANDS.cloud[0] + 3 + (BANDS.cloud[1] - 6) * t)] });
   
  }
}
// ---- the ceiling: painted fields between green ribs, a gilt well with a dragon over the table ------------------------
{
  const n = 16, m = 14, dx = 2 * WX / n, dz = (SZ - NZ) / m, W = 6.6, e = 0.17;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = -WX + i * dx, z = NZ + j * dz, cx = x + dx / 2, cz = z + dz / 2; if (Math.abs(cx) < W && Math.abs(cz) < W) continue; down('art', x + e, z + e, x + dx - e, z + dz - e, CE, Object.assign({ vert: true, uv: (s, t) => spot((i + j) % 2 ? 'coffer' : 'rose', s, 1 - t) }, ROOF)); }
  const rib = (x0, z0, x1, z1) => { const al = z1 - z0 > x1 - x0; down('things', x0, z0, x1, z1, CE - 0.26, Object.assign({ vert: true, nu: al ? 1 : 8, nv: al ? 8 : 1, tint: [0.16, 0.58, 0.34], uv: (s, t) => of('celadon', 0.3)(s, t * 4) }, ROOF)); for (const q of [0, 1]) plane('things', al ? [q ? x1 : x0, CE - 0.26, q ? z1 : z0] : [q ? x0 : x1, CE - 0.26, q ? z1 : z0], al ? [0, 0, q ? -1 : 1] : [q ? 1 : -1, 0, 0], UP, al ? z1 - z0 : x1 - x0, 0.27, Object.assign({ vert: true, nu: 8, uv: (s, t) => of('gold', 0.3)(s * 4, t) }, ROOF)); };
  const X0 = Math.ceil((WX - W) / dx) * dx - WX, X1 = -X0, Z0 = NZ + Math.ceil((-W - NZ) / dz) * dz, Z1 = NZ + Math.floor((W - NZ) / dz) * dz;
  for (let i = 0; i <= n; i++) { const x = -WX + i * dx; if (x > X0 + 0.1 && x < X1 - 0.1) { rib(x - e, NZ, x + e, Z0); rib(x - e, Z1, x + e, SZ); } else rib(x - e, NZ, x + e, SZ); }
  for (let j = 0; j <= m; j++) { const z = NZ + j * dz; if (z > Z0 + 0.1 && z < Z1 - 0.1) { rib(-WX, z - e, X0, z + e); rib(X1, z - e, WX, z + e); } else rib(-WX, z - e, WX, z + e); }
  // the well: a square, eight sides, a round, each deeper
  const oct = (r, k) => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) / 8 * TAU; return [Math.cos(a) * r, Math.sin(a) * r * (k || 1)]; }), cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, Q = { O: [cx, CE, cz], U: [1, 0, 0], V: [0, 0, 1], N: UP }, half = (X1 - X0) / 2;
  sweep('art', rect(-half, -(Z1 - Z0) / 2, half, (Z1 - Z0) / 2), true, pf(0, -0.3).band('gold').l(0.14, -0.3).l(0.14, 0.1).band('lotus').c(0.75, 1.0, -0.2, 3).band('gold').l(0.95, 1.05), Q, Object.assign({ vert: true, every: 3 }, ROOF));
  const s = outline(rect(-half, -half, half, half)), o1 = oct(half - 0.9); { const h = new THREE.Path(); o1.forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); s.holes.push(h); }
  flat('things', s, [cx, CE + 1.05, cz], [1, 0, 0], [0, 0, 1], Object.assign({ vert: true, tint: [0.10, 0.20, 0.62], uv: (x, y) => of('celadon', 0.2)(x, y) }, ROOF));
  sweep('art', o1, true, pf(0, 1.05).band('gold').l(0.1, 1.05).l(0.1, 1.25).band('beam').l(0.18, 2.3).band('gold').l(0.35, 2.36).band('lotus').c(1.2, 3.1, -0.2, 3).band('gold').l(1.4, 3.15), Q, Object.assign({ vert: true, every: 2 }, ROOF));
  const d = new THREE.Shape(); circle(half - 1.6, 32).forEach(([x, y], i) => (i ? d.lineTo(x, y) : d.moveTo(x, y))); flat('art', d, [cx, CE + 3.16, cz], [1, 0, 0], [0, 0, 1], Object.assign({ k: 0.8, uv: (x, y) => spot('medal', 0.5 + x / (2 * half - 3.0), 0.5 + y / (2 * half - 3.0)) }, ROOF));
}

// ---- the four pillars: gold dragons winding up red lacquer, on drums of white marble ------------------------------------
const PR = 0.95;
const PILLARS = ['pillar0', 'pillar1', 'pillar2', 'pillar3'];                          // (they step aside when they stand before the eye)
for (const [i, [x, z, a0]] of [[PX, -PZ, 0.32], [-PX, -PZ, 0.98], [PX, PZ, 0.55], [-PX, PZ, 0.2]].entries()) {
  part(PILLARS[i]); const m = xf(x, FL, z), S = {}, y0 = 1.7, y1 = 15.6, H = YB - FL;
  turn('stone', pf(1.62, 0).l(1.62, 0.34).c(1.50, 0.46, 0.4, 2).l(1.42, 0.48).c(1.18, 1.02, -0.1, 5).l(1.14, 1.10).l(PR, 1.12), 32, m, Object.assign({ uv: (t, r) => [t * 1.4, r.d / 7] }, S));
  turn('art', pf(PR + 0.02, 1.10).band('gold').l(PR + 0.05, 1.12).l(PR + 0.05, 1.24).band('lotus').l(PR + 0.03, y0 - 0.02).band('gold').l(PR + 0.02, y0), 30, m, S);
  sheet('art', (s, t) => { const a = (s + a0) * TAU; return [x - Math.cos(a) * PR, FL + mix(y0, y1, t), z - Math.sin(a) * PR]; }, 30, 5, TAU * PR, y1 - y0, Object.assign({ k: 1.0, flip: true, uv: (s, t) => spot('coil', 1 - s, t) }, S));
  turn('art', pf(PR, y1).band('gold').l(PR + 0.05, y1 + 0.02).l(PR + 0.05, y1 + 0.14).band('fret').l(PR + 0.04, y1 + 0.80).band('gold').l(PR + 0.05, y1 + 0.94).l(PR, y1 + 0.96).band('red').l(PR, H), 30, m, S); part('');
}

// ---- the west: two bays closed with glowing paper, the middle one open to the sunset --------------------------------------
{
  const x = -WX, u = [0, 0, -1], n = [1, 0, 0], S = { side: 'w' }, O = (z) => [x, FL, z], B = [[PZ - 0.4, 5.0], [4.0, -4.0], [-5.0, -PZ + 0.4]];
  bay(O(B[0][0]), u, n, B[0][0] - B[0][1], 4, 'west', S); bay(O(B[2][0]), u, n, B[2][0] - B[2][1], 4, 'west', S);
  bay(O(B[1][0]), u, n, B[1][0] - B[1][1], 4, 'west', Object.assign({ open: [0, 1, 2, 3], topGlow: null }, S));
  bay(O(SZ), u, n, SZ - PZ - 0.4, 3, 'west', S); bay(O(-PZ - 0.4), u, n, -NZ - PZ - 0.4 + 0.02, 1, 'west', S);
  for (const [a, b] of [[5.0, 4.0], [-4.0, -5.0], [PZ + 0.4, PZ - 0.4], [-PZ + 0.4, -PZ - 0.4]]) cbox('lacquer', 0.9, YB - FL, a - b, [x, (YB + FL) / 2, (a + b) / 2], Object.assign({ skip: 'tu', k: 0.8 }, RED, S));
  // two of its doors, folded back into the room, let the sun through their bars
  const H = YB - FL - 0.34 - 3.7; for (const [z, a] of [[3.95, 0.30], [-3.95, -0.30]]) { const d = [Math.cos(a), 0, -Math.sin(a)]; for (let i = 0; i < 1; i++) door([x + 0.25, FL + 0.34, z], d, nrm([Math.sin(a), 0, Math.cos(a)]), 2.0, H, null, { side: 'w' }); }
  // the warm light of the paper: from each bay
  for (const [a, b] of [[SZ - 0.5, PZ + 0.8], [B[0][0], B[0][1]], [B[2][0], B[2][1]]]) lights.push([1, x + 0.35, FL + 1.5, b, 0, 5.6, 3.1, 1.25, 0, 11, 0, 0, 0, a - b, 0]);
}

// ---- outside the gate: a terrace of white marble with its balustrade, steps going down to the court ------------------------
{
  const z1 = -27.2, w = 26, S = { side: 'n' }, open = 5.0; plane('stone', [-w, FL - 0.02, NZ - 0.9], [1, 0, 0], [0, 0, -1], 2 * w, NZ - 0.9 - z1, Object.assign({ k: 0.8, tint: [0.92, 0.90, 0.88] }, MB, S));
  const rails = (a, b, n, ends, S) => {                                           // a balustrade from a to b (x, z): posts with a lotus bud, carved panels between them
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), gap = L / n, flat_ = Math.abs(dx) > Math.abs(dz), at_ = (t) => [a[0] + dx * t, a[1] + dz * t], slab = (len, h, d, t, y, o) => { const [x, z] = at_(t); cbox('stone', flat_ ? len : d, h, flat_ ? d : len, [x, FL + y, z], Object.assign({ skip: (flat_ ? 'lr' : 'fb') + (o.u ? 'u' : '') + (o.t ? 't' : ''), k: o.k, tint: o.tint }, MB, S)); };
    for (let i = 0; i <= n; i++) if (ends || (i && i < n)) { const [x, z] = at_(i / n); block('stone', 0.92, 5.0, 0.92, xf(x, FL + 2.5, z), Object.assign({ r: 0.06, tile: 7 }, S)); turn('stone', pf(0.40, 5.0).c(0.52, 5.14, 0.4, 2).c(0.40, 5.30, 0.4, 2).l(0.34, 5.40).c(0.50, 5.62, 0.35, 3).l(0.54, 6.30).c(0.40, 6.62, 0.4, 3).c(0, 6.86, 0.3, 3), 14, xf(x, FL, z), Object.assign({ uv: (t, r) => [t, r.d / 5] }, S)); }
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, l = gap - 0.92; slab(l, 2.5, 0.42, t, 1.25, { u: 1, k: 0.8 }); slab(l, 0.62, 0.52, t, 3.95, { k: 0.6 }); for (const d of [-l / 3, 0, l / 3]) { const [x, z] = at_(t + d / L); turn('stone', pf(0.20, 2.5).c(0.34, 2.9, -0.2, 3).c(0.16, 3.25, -0.2, 3).l(0.30, 3.64), 8, xf(x, FL, z), Object.assign({ uv: (q, r) => [q, r.d / 5] }, S)); } slab(l - 0.7, 1.5, 0.52, t, 1.35, { u: 1, t: 1, k: 0.9, tint: [0.84, 0.82, 0.80] }); }
  };
  for (const q of [-1, 1]) rails([q * open, z1 + 0.5], [q * w, z1 + 0.5], 5, true, S);
  { const W = { side: 'w' }, x1 = -29.6; plane('stone', [x1 - 0.6, FL - 0.02, 13], [1, 0, 0], [0, 0, -1], -WX - 0.2 - x1 + 0.6, 26, Object.assign({ k: 0.8, tint: [0.80, 0.77, 0.74] }, MB, W)); rails([x1, 12.6], [x1, -12.6], 5, true, W); }
  for (let i = 0; i < 9; i++) cbox('stone', 2 * open - 0.9, 0.9, 1.9, [0, FL - 0.47 - 0.9 * i - 0.02, z1 - 0.95 - 1.9 * i], Object.assign({ skip: 'lru' + (i ? '' : ''), k: 0.35 }, MB, S));
}


// ---- walls hung with silk; the paintings, the shelves of the collector -----------------------------------------------------
const EAST = { u: [0, 0, 1], n: [-1, 0, 0], O: (a, y, d) => [WX - (d || 0), FL + y, a], side: 'e' };      // a: along the wall as one looks at it, from its middle
const SOUTH = { u: [-1, 0, 0], n: [0, 0, -1], O: (a, y, d) => [-a, FL + y, SZ - (d || 0)], side: 's' };
const basis = (W, a, y, d) => new THREE.Matrix4().makeBasis(new THREE.Vector3(...W.u), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...W.n)).setPosition(...W.O(a, y, d));
const laid = (name, o, u, w, h, i, j, opt) => plane('art', o, u, UP, w, h, Object.assign({ uv: (s, t) => spot(name, i % 2 ? 1 - s : s, j % 2 ? 1 - t : t) }, opt));      // one piece of a silk; every other one mirrored, so that no seam shows
function silk(W, name, a0, a1, y0, y1, unit) {                                  // a wall hung with one of the silks, piece by piece
  const n = Math.max(1, Math.round((a1 - a0) / unit)), m = Math.max(1, Math.round((y1 - y0) / unit)), w = (a1 - a0) / n, h = (y1 - y0) / m;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) laid(name, W.O(a0 + i * w, y0 + j * h), W.u, w, h, i, j, { side: W.side, k: 0.5 });
}
const molding = (W, a0, a1, y0, y1, P, o) => sweep('art', [[-a0, y0], [-a0, y1], [-a1, y1], [-a1, y0]].map(([x, y]) => [x, y + FL]).reverse(), true, P, { O: W.side === 'e' ? [WX, 0, 0] : [0, 0, SZ], U: W.u.map((v) => -v), V: UP, N: W.n }, Object.assign({ vert: true, every: 4, side: W.side }, o));
const WY = 3.6;                                                                 // the height of the panelled foot of the wall
for (const [W, half, cuts] of [[EAST, null, [NZ, -6.9, 6.9, SZ]], [SOUTH, WX, [-WX, -PX, PX, WX]]]) for (let i = 0; i < 3; i++) {
  const a0 = cuts[i] + 0.45, a1 = cuts[i + 1] - 0.45; plane('lacquer', W.O(a0, 0), W.u, UP, a1 - a0, WY, Object.assign({ side: W.side, k: 0.8 }, RED)); silk(W, W === EAST ? 'yellow' : 'brocade', a0, a1, WY, YB - FL, 2.9);
  molding(W, a0, a1, WY, YB - FL, pf(0.0, 0).band('gold').l(0.0, 0.16).l(-0.14, 0.20).band('fret').l(-0.52, 0.16).band('gold').l(-0.60, 0.16).l(-0.60, 0));
  const k = Math.max(2, Math.round((a1 - a0) / 3.1)), w = (a1 - a0) / k; for (let j = 0; j < k; j++) { picture('strip', W.O(a0 + j * w + 0.3, 0.5, 0.03), W.u, UP, w - 0.6, WY - 1.0, { side: W.side, k: 0.8 }); }
}
for (const [W, list] of [[EAST, [NZ + 0.45, -6.9, 6.9, SZ - 0.45]], [SOUTH, [-WX + 0.45, -PX, PX, WX - 0.45]]]) for (const a of list) { const c = W.O(a, (YB - FL) / 2, 0.2); cbox('lacquer', W === EAST ? 0.9 : 0.9, YB - FL, 0.9, c, Object.assign({ skip: 'tu', k: 0.7, side: W.side }, RED)); }

// a painting on a scroll: silk round it, a rod with jade at its foot
function hanging(W, name, a, y, w, h, silkOf, mount) {
  const [sx, sy, sw, sh] = SCROLLS[name], S = { side: W.side }, mx = mount[0], my = mount[1], d = 0.10, k = 1.6; plane('scroll', W.O(a - w / 2, y, d + 0.02), W.u, UP, w, h, Object.assign({ k: 1.2, uv: (s, t) => [(sx + 2 + s * (sw - 4)) / 1024, 1 - (sy + 2 + (1 - t) * (sh - 4)) / 1024] }, S));
  const tile = (a0, y0, w_, h_) => { const n = Math.max(1, Math.round(w_ / k)), m = Math.max(1, Math.round(h_ / k)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) laid(silkOf, W.O(a0 + i * w_ / n, y0 + j * h_ / m, d), W.u, w_ / n, h_ / m, i, j, Object.assign({ vert: true }, S)); };
  tile(a - w / 2 - mx, y - my, w + 2 * mx, my); tile(a - w / 2 - mx, y + h, w + 2 * mx, my); tile(a - w / 2 - mx, y, mx, h); tile(a + w / 2, y, mx, h);
  const rod = (yy, r, over) => { const m = basis(W, a, yy, d + r).multiply(xf(0, 0, 0, 0, 1, 0, Math.PI / 2)), l = w / 2 + mx + over; made('rosewood', pf(r, -l).l(r, l), 10, m, S); if (over > 0.1) for (const q of [-1, 1]) made('jade', pf(r * 1.0, 0).c(r * 1.7, 0.10, 0.4, 2).l(r * 1.7, 0.30).c(0, 0.42, 0.4, 3), 10, m.clone().multiply(xf(0, q * l, 0, 0, 1, q < 0 ? Math.PI : 0)), S); }; rod(y - my, 0.15, 0.30); rod(y + h + my, 0.08, 0.05);
  pipe('gold', [W.O(a - w * 0.3, y + h + my, 0.1), W.O(a, y + h + my + 0.9, 0.06), W.O(a + w * 0.3, y + h + my, 0.1)], 0.03, null, Object.assign({ segs: 4, radial: 4 }, S));
}
hanging(EAST, 'hills', 0, 6.3, 10.6, 5.95, 'blue', [0.75, 1.05]);
hanging(SOUTH, 'bamboo', -17.4, 6.0, 3.7, 5.2, 'yellow', [0.45, 1.6]); hanging(SOUTH, 'plum', 17.4, 6.0, 3.7, 5.2, 'yellow', [0.45, 1.6]);

// ---- vases, dishes and small treasures ------------------------------------------------------------------------------------
function vase(m, kind, o) {                                                     // one high; blue and white, or a plain glaze
  const uv = (t, r) => spot('vase', Math.min(0.999, t), Math.min(1, r.d / 1.18)), b = o && o.glaze;
  const BODY = { meiping: (P) => P.thru([[0.24, 0.10], [0.36, 0.52], [0.34, 0.74], [0.13, 0.86]], 4), jar: (P) => P.thru([[0.30, 0.12], [0.44, 0.45], [0.36, 0.72], [0.22, 0.78]], 4), bottle: (P) => P.thru([[0.30, 0.14], [0.33, 0.30], [0.16, 0.52], [0.085, 0.74]], 4) }[kind](pf(0.19, 0.03)), n = (o && o.n) || 20;
  if (b) made(b, BODY, n, m, o); else turn('art', BODY, n, m, Object.assign({}, o, { uv })); const g = b || 'porcelain';
  made(g, pf(0.17, 0).l(0.19, 0.03), n, m, o); if (kind === 'meiping') made(g, pf(0.13, 0.86).c(0.10, 0.92, -0.3, 2).l(0.145, 0.97).c(0.13, 1.0, 0.5, 2).l(0.08, 0.98), n, m, o); if (kind === 'jar') { made(g, pf(0.22, 0.78).l(0.21, 0.86).l(0.24, 0.87).c(0.02, 1.04, 0.35, 4), n, m, o); geo('things', new THREE.SphereGeometry(0.05, 8, 6), m.clone().multiply(xf(0, 1.07, 0)), Object.assign(lump(g), o && o.side ? { side: o.side } : {})); } if (kind === 'bottle') made(g, pf(0.085, 0.74).c(0.10, 0.96, -0.1, 3).c(0.17, 1.0, 0.3, 2).l(0.13, 1.0), n, m, o);
}
function dish(m, o) { turn('art', pf(0.02, 0.02).l(0.5, 0.10), 24, m, Object.assign({ uv: (t, r) => spot('plate', 0.5 + Math.cos(t * TAU) * r.a * 0.98, 0.5 + Math.sin(t * TAU) * r.a * 0.98), flip: true }, o)); made('porcelain', pf(0.20, 0).l(0.22, -0.02).c(0.52, 0.09, 0.15, 3).l(0.50, 0.105), 24, m, o); }
function plate(W, a, y, d, r) { const m = basis(W, a, y + r * 0.98, d).multiply(xf(0, 0, 0, 0, 2 * r, Math.PI / 2 - 0.16)), S = { side: W.side }; const disc = new THREE.CircleGeometry(0.48, 26), U = disc.attributes.uv; for (let i = 0; i < U.count; i++) { const [x, y_] = spot('plate', U.getX(i), U.getY(i)); U.setXY(i, x, y_); } geo('art', disc.rotateX(-Math.PI / 2), m.clone().multiply(xf(0, 0.045, 0)), S); made('porcelain', pf(0.2, -0.05).c(0.51, 0.05, 0.15, 2).l(0.47, 0.055), 26, m, S); const f = basis(W, a, y, d); for (const q of [-1, 1]) lath('rosewood', [[q * r * 0.55, r * 0.55, 0.12 * r + 0.08], [q * r * 0.55, 0.06, 0.25 * r + 0.1], [q * r * 0.5, 0.06, -0.55 * r]], 0.10, 0.08, f, Object.assign({ segs: 4 }, S)); }
function books(m, n, sd, o) { const r = rng(sd); let y = 0; for (let i = 0; i < n; i++) { const w = 0.9 + 0.15 * r(), d = 1.25 + 0.1 * r(), h = 0.16 + 0.1 * r(), q = m.clone().multiply(xf((r() - 0.5) * 0.08, y + h / 2, (r() - 0.5) * 0.08, (r() - 0.5) * 0.12)); stick('paper', w - 0.04, h - 0.05, d - 0.04, q, Object.assign({ r: 0.01 }, o)); for (const k of [-1, 1]) stick('silk', w, 0.03, d, q.clone().multiply(xf(0, k * (h / 2 - 0.015), 0)), Object.assign({ r: 0.005 }, o)); y += h; } }
function rock(m, s, o) {                                                          // a mountain carved of one stone, on its own low stand
  const g = new THREE.SphereGeometry(0.5, 22, 15), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), up = Math.max(0, y + 0.1), a = Math.atan2(z, x), ridge = 1 - Math.abs(2 * noise(Math.cos(a) * 2.3 + 9 + s, Math.sin(a) * 2.3 + y * 2.6) - 1), f = 0.72 + 0.50 * ridge + 0.28 * noise(x * 7 + 3, z * 7 + y * 6), tall = 1 + 1.0 * Math.exp(-((x - 0.12) ** 2) * 16) * up + 0.5 * Math.exp(-((x + 0.26) ** 2) * 30) * up; P.setXYZ(i, x * f * 1.45, (y + 0.42) * tall * 1.05, z * f * 0.72); }
  g.computeVertexNormals(); geo('things', g, m.clone().multiply(xf(0, 0.09 * s, 0, 0, s)), Object.assign(lump((o && o.of) || 'jade'), o && o.side ? { side: o.side } : {})); stick('rosewood', 1.35 * s, 0.14 * s, 0.72 * s, m.clone().multiply(xf(0, 0.07 * s, 0)), o && o.side ? { side: o.side } : {});
}
function burner(m, o) {                                                         // a gilt tripod with two ears and a lion's knob
  made('gold', pf(0.05, 0.34).thru([[0.36, 0.40], [0.50, 0.64], [0.44, 0.88]], 4).l(0.50, 0.92).l(0.50, 1.0).l(0.42, 1.0).thru([[0.34, 1.16], [0.10, 1.30]], 3).l(0.08, 1.36), 24, m, o); turn('art', pf(0.505, 0.60).band('fret').l(0.485, 0.78), 24, m, o || {}); geo('things', new THREE.SphereGeometry(0.11, 10, 8).scale(1, 0.85, 1.2), m.clone().multiply(xf(0, 1.42, 0)), Object.assign(lump('gold'), o)); geo('things', new THREE.SphereGeometry(0.07, 8, 6), m.clone().multiply(xf(0, 1.50, 0.12)), Object.assign(lump('gold'), o));
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.52; lath('gold', [[Math.cos(a) * 0.32, 0.48, Math.sin(a) * 0.32], [Math.cos(a) * 0.46, 0.26, Math.sin(a) * 0.46], [Math.cos(a) * 0.40, 0.10, Math.sin(a) * 0.40], [Math.cos(a) * 0.50, 0, Math.sin(a) * 0.50]], [0.20, 0.13], [0.16, 0.12], m, Object.assign({ across: [-Math.sin(a), 0, Math.cos(a)], segs: 6 }, o)); } for (const q of [-1, 1]) pipe('gold', [[q * 0.44, 0.92, -0.14], [q * 0.62, 1.10, -0.12], [q * 0.64, 1.28, 0], [q * 0.62, 1.10, 0.12], [q * 0.44, 0.92, 0.14]], 0.045, m, Object.assign({ segs: 9, radial: 5 }, o));
}
{ // the long table under the great painting: a gilt burner between two vases, a mountain of jade, a sceptre
  const W = EAST, S = { side: 'e' }, m = basis(W, 0, 0, 1.45), T = (x, y, z, ...a) => m.clone().multiply(xf(x, y, z, ...a)), h = 4.7; stick('rosewood', 12.4, 0.26, 1.9, T(0, h, 0), S); for (const q of [-1, 1]) { lath('rosewood', [[q * 6.1, h + 0.04, 0], [q * 6.45, h + 0.14, 0], [q * 6.6, h + 0.42, 0]], 1.9, 0.18, m, Object.assign({ across: [0, 0, 1], segs: 5 }, S)); for (const z of [-0.72, 0.72]) stick('rosewood', 0.34, h - 0.2, 0.26, T(q * 5.2, h / 2 - 0.1, z), S); stick('rosewood', 0.16, h - 1.4, 1.2, T(q * 5.2, h / 2, 0), S); stick('rosewood', 0.4, 0.22, 1.9, T(q * 5.2, 0.12, 0), S); }
  for (const z of [-0.78, 0.78]) { stick('rosewood', 10.1, 0.42, 0.14, T(0, h - 0.34, z), S); for (const q of [-1, 1]) lath('rosewood', [[q * 5.0, h - 1.5, z], [q * 4.75, h - 0.75, z], [q * 3.7, h - 0.52, z]], [0.3, 0.2], 0.12, m, Object.assign({ across: [q * 0.4, 1, 0], segs: 5 }, S)); }
  const y = h + 0.13; vase(T(-4.5, y, 0, 0.6, 3.9), 'meiping', S); vase(T(4.5, y, 0, 2.6, 3.9), 'meiping', S); burner(T(0, y, 0, 0, 1.75), S); rock(T(-2.3, y, 0, 0.2), 1.0, S); lath('jade', [[1.6, y + 0.16, 0.2], [2.4, y + 0.30, 0.1], [3.2, y + 0.18, 0.2]], 0.24, 0.12, m, Object.assign({ across: [0, 0, 1], segs: 6 }, S)); geo('things', new THREE.SphereGeometry(0.28, 10, 7).scale(1, 0.45, 1.2), T(1.55, y + 0.24, 0.2), Object.assign(lump('jade'), S));
}
{ const S = { side: 'w' }; made('stone', pf(1.9, 0).l(1.9, 0.5).l(1.5, 0.62).l(1.4, 1.5).l(1.7, 1.66).l(1.7, 1.9).l(0, 1.9), 8, xf(-26.4, FL, 0), S); burner(xf(-26.4, FL + 1.9, 0, Math.PI / 2, 2.7), S); }      // out on the terrace, against the evening
function shelf(W, a, w, h, sd) {                                                // boards that break off at different heights, a treasure in each place
  const S = { side: W.side }, d = 1.35, m = basis(W, a, 0, d / 2 + 0.12), T = (x, y, z, ...b) => m.clone().multiply(xf(x, y, z, ...b)), b = 0.16, B = (x0, x1, y) => stick('rosewood', x1 - x0, b, d, T((x0 + x1) / 2, y, 0), S), U = (x, y0, y1) => stick('rosewood', b, y1 - y0, d, T(x, (y0 + y1) / 2, 0), S), l = -w / 2, r = w / 2;
  U(l, 0, h); U(r, 0, h); B(l, r, h); B(l, r, 2.7); B(l, r, 0.4); for (const q of [-1, 1]) { stick('rosewood', w / 2 - 0.2, 2.1, 0.1, T(q * w / 4, 1.55, d / 2 - 0.12), S); geo('things', new THREE.SphereGeometry(0.10, 8, 6), T(q * 0.24, 1.6, d / 2), Object.assign(lump('gold'), S)); picture('strip', W.O(a + q * w / 4 - (w / 4 - 0.35), 1.0, d + 0.10), W.u, UP, w / 2 - 0.7, 1.1, Object.assign({ vert: true }, S)); }
  const c = l + w * 0.42, e = l + w * 0.68; U(c, 2.7, 6.1); B(c, r, 5.0); B(l, c, 6.1); U(e, 5.0, h); B(l, e, 8.2); B(e, r, 7.6); U(c, 6.1, 8.2); const Y = (y) => y + b / 2;
  vase(T(l + w * 0.21, Y(2.7), 0, sd, 2.7), 'jar', S); dish(T((c + r) / 2 - 0.2, Y(2.7) + 0.02, 0, 0, 2.0), S); books(T(r - 0.9, Y(2.7), 0, 0.1), 5, sd, S); vase(T(l + w * 0.21, Y(6.1), 0, 1 + sd, 1.75), 'bottle', S); rock(T((c + e) / 2, Y(5.0), 0, 0.3), 0.75, S); plate(W, a + (e + r) / 2, Y(5.0), 0.75, 0.86); vase(T((c + e) / 2, Y(6.1) - 0.2 + 0.2, 0, 2, 1.5), 'jar', Object.assign({ glaze: 'celadon' }, S)); vase(T((e + r) / 2, Y(7.6), 0, 2, h - 7.6 - 0.35), 'bottle', Object.assign({ glaze: 'celadon' }, S)); burner(T(l + w * 0.18, Y(8.2), 0, 0, (h - 8.4) / 1.6), S); books(T(l + w * 0.48, Y(8.2), 0, 1.5), 3, sd + 1, S);
}
shelf(EAST, -10.2, 5.2, 10.4, 3); shelf(EAST, 10.2, 5.2, 10.4, 5);

// ---- the dragon throne on its dais, a screen of five leaves behind it -------------------------------------------------------
const DY = 1.24;
{
  const S = { side: 's' }, step_ = (x, z0, y0, y1) => { cbox('lacquer', 2 * x, y1 - y0, SZ - z0, [0, FL + (y0 + y1) / 2, (z0 + SZ) / 2], Object.assign({ skip: 'fu', k: 0.8 }, RED, S)); const P = [[-x, SZ], [-x, z0], [x, z0], [x, SZ]]; sweep('art', P.slice().reverse(), false, pf(0.02, y0).band('fret').l(0.02, y1 - 0.12).band('gold').l(0.08, y1 - 0.10).c(0.02, y1 + 0.02, 0.5, 3).l(-0.3, y1 + 0.02), FLOORP(FL), Object.assign({ vert: true, every: 4 }, S)); };
  step_(8.2, 17.0, 0, 0.62); step_(7.2, 17.9, 0.62, DY);
  // the screen
  const leaf = [[0, 3.7, 9.6, 21.3, 0], [3.45, 3.1, 8.7, 21.0, 0.24], [6.2, 2.5, 7.8, 20.35, 0.44]];
  for (const [i, [x0, w, h, z, a]] of leaf.entries()) for (const q of i ? [-1, 1] : [1]) {
    const m = xf(q * x0, FL + DY, z, Math.PI + q * a), T = (x, y, d) => m.clone().multiply(xf(x, y, d)), P = (x, y, d) => new THREE.Vector3(x, y, d).applyMatrix4(m).toArray(), ux = nrm(new THREE.Vector3(1, 0, 0).transformDirection(m).toArray()), n = nrm(new THREE.Vector3(0, 0, 1).transformDirection(m).toArray()), f = 0.24, e = w - 2 * f;
    for (const x of [-w / 2 + f / 2, w / 2 - f / 2]) stick('gold', f, h, 0.32, T(x, h / 2, 0), S); for (const y of [0.35, 1.35, h - 1.15, h - 0.12]) stick('gold', w - f, 0.2, 0.28, T(0, y, 0), S);
    picture('strip', P(-e / 2, 0.45, 0.02), ux, UP, e, 0.8, Object.assign({ k: 0.8 }, S)); picture('strip', P(-e / 2, h - 1.05, 0.02), ux, UP, e, 0.83, Object.assign({ k: 0.8 }, S)); const y0 = 1.45, y1 = h - 1.25, s2 = Math.min(e, y1 - y0), g = (y1 - y0 - s2);
    picture('medal', P(-s2 / 2, y0 + g * 0.62, 0.02), ux, UP, s2, s2, Object.assign({ k: 1.1 }, S)); picture('sea', P(-e / 2, y0, 0.02), ux, UP, e, g * 0.62, Object.assign({ k: 0.8 }, S)); if (g > 0.3) picture('strip', P(-e / 2, y0 + g * 0.62 + s2, 0.02), ux, UP, e, g * 0.38, Object.assign({ k: 0.8 }, S));
    sweep('things', [[-s2 / 2, 0], [-s2 / 2, s2], [s2 / 2, s2], [s2 / 2, 0]].map(([x, y]) => [-x, y]).reverse(), true, pf(0.0, 0).l(0, 0.10).l(-0.07, 0.08).l(-0.07, 0), { O: P(0, y0 + g * 0.62, 0.02), U: ux.map((v) => -v), V: UP, N: n }, Object.assign({ vert: true, uv: gilt }, S));
    // a crest of clouds
    for (const [cx, cy, r] of [[0, 0.42, 0.46], [-0.27 * w, 0.24, 0.32], [0.27 * w, 0.24, 0.32]]) { geo('things', new THREE.TorusGeometry(r, 0.10, 6, 18), T(cx, h + cy, 0), Object.assign(lump('gold'), S)); geo('things', new THREE.SphereGeometry(r * 0.42, 10, 6).scale(1, 1, 0.5), T(cx, h + cy, 0), Object.assign(lump(cx ? 'gold' : 'lacquer'), S)); } stick('gold', w * 0.92, 0.16, 0.22, T(0, h + 0.03, 0), S);
  }
  // the throne
  const y0 = DY, m = xf(0, FL + y0, 19.1, Math.PI), T = (x, y, z, ...a) => m.clone().multiply(xf(x, y, z, ...a)), a = 2.35, b = 1.55, Q = { O: [0, FL + y0, 19.1], U: [1, 0, 0], V: [0, 0, 1], N: UP };
  sweep('art', rect(-a, -b, a, b).reverse(), true, pf(-0.2, 0).band('gold').l(0.10, 0).l(0.10, 0.20).c(0, 0.34, -0.3, 2).band('lotus').c(-0.18, 0.80, -0.3, 3).band('gold').l(-0.12, 0.84).l(-0.12, 0.92).band('diaper').l(-0.12, 1.30).band('gold').l(-0.12, 1.38).l(0.06, 1.44).band('fret').l(0.06, 1.86).band('gold').c(-0.05, 2.0, 0.4, 3).l(-0.4, 2.0), Q, Object.assign({ vert: true, every: 2 }, S));
  stick('yellow', 2 * a - 0.2, 0.44, 2 * b - 0.2, T(0, 2.18, 0), Object.assign({ r: 0.16 }, S)); picture('sea', [a - 0.4, FL + y0 + 2.41, 19.1 - b + 0.35], [-1, 0, 0], [0, 0, 1], 2 * a - 0.8, 2 * b - 0.7, Object.assign({ k: 0.8 }, S));
  const back = [[-2.2, 3.15, 1.35], [-2.35, 3.55, 0.6], [-2.35, 4.1, -0.5], [-1.95, 4.9, -1.2], [-1.0, 5.5, -1.42], [0, 5.7, -1.46], [1.0, 5.5, -1.42], [1.95, 4.9, -1.2], [2.35, 4.1, -0.5], [2.35, 3.55, 0.6], [2.2, 3.15, 1.35]];
  geo('things', K.tube(back, 0.22, { segs: 40, radial: 9 }), m, Object.assign(lump('gold'), S)); { const c = through(back); for (let i = 1; i < 30; i++) { const t = i / 30, p = c.p(t); geo('things', new THREE.ConeGeometry(0.11, 0.30, 4), T(p[0], p[1] + 0.26, p[2], 0, 1, 0, -c.d(t)[0] * 0.4), Object.assign(lump('gold'), S)); } }
  for (const [x, z, h] of [[-2.25, 1.2, 1.0], [2.25, 1.2, 1.0], [-2.3, 0, 1.75], [2.3, 0, 1.75], [-1.9, -1.2, 2.7], [1.9, -1.2, 2.7], [-1.0, -1.40, 3.3], [1.0, -1.40, 3.3]]) { made('gold', pf(0.13, 2.0).c(0.19, 2.2, 0.3, 2).l(0.12, 2.3).l(0.12, 2.0 + h), 9, T(x, 0, z), S); geo('things', new THREE.SphereGeometry(0.19, 9, 7), T(x, 2.0 + h * 0.52, z), Object.assign(lump('gold'), S)); }
  picture('medal', new THREE.Vector3(-0.95, 2.6, -1.36).applyMatrix4(m).toArray(), [-1, 0, 0], UP, 1.9, 2.75, Object.assign({ k: 1.0 }, S)); stick('gold', 2.1, 2.9, 0.12, T(0, 3.98, -1.44), S);
  for (const q of [-1, 1]) { head(T(q * 2.2, 3.22, 1.5, 0, 0.62), S); for (const [x, y, z, r] of [[1.55, 4.0, -1.28, 0.30], [2.32, 3.0, -0.3, 0.26], [2.30, 2.75, 0.62, 0.22]]) geo('things', new THREE.TorusGeometry(r, 0.055, 6, 14), T(q * x, y, z, x > 2 ? Math.PI / 2 : 0), Object.assign(lump('gold'), S)); }
  head(T(0, 6.05, -1.30, 0, 1.0), S); geo('things', new THREE.SphereGeometry(0.24, 12, 9), T(0, 6.75, -1.1), Object.assign(lump('lacquer', [1.6, 1.1, 1.0]), S));
}
function head(m, o) {                                                           // a dragon's head of gold: snout, brows, horns, mane, whiskers
  const G = (g, ...a) => geo('things', g, m.clone().multiply(xf(...a)), Object.assign(lump('gold'), o)); G(new THREE.SphereGeometry(0.34, 12, 9).scale(1.05, 0.88, 1.1), 0, 0, 0); G(new THREE.SphereGeometry(0.24, 10, 8).scale(1.0, 0.62, 1.45), 0, -0.05, 0.40); G(new THREE.SphereGeometry(0.21, 10, 7).scale(1.0, 0.42, 1.35), 0, -0.24, 0.32, 0, 1, 0.28); for (const q of [-1, 1]) {
    G(new THREE.SphereGeometry(0.085, 8, 6), q * 0.12, 0.05, 0.70); G(new THREE.SphereGeometry(0.085, 8, 6), q * 0.19, 0.16, 0.24); geo('things', new THREE.SphereGeometry(0.05, 7, 5), m.clone().multiply(xf(q * 0.21, 0.16, 0.30)), Object.assign(lump('ebony'), o)); pipe('gold', [[q * 0.16, 0.24, -0.02], [q * 0.26, 0.52, -0.16], [q * 0.22, 0.80, -0.40], [q * 0.34, 1.0, -0.52]], 0.055, m, Object.assign({ segs: 7, radial: 5, end: 0.3 }, o)); pipe('gold', [[q * 0.24, 0.66, -0.28], [q * 0.42, 0.78, -0.24]], 0.035, m, Object.assign({ segs: 2, radial: 4, end: 0.3 }, o));
    pipe('gold', [[q * 0.14, 0.0, 0.66], [q * 0.44, 0.10, 0.80], [q * 0.62, -0.10, 0.66], [q * 0.80, 0.02, 0.60]], 0.024, m, Object.assign({ segs: 8, radial: 4, end: 0.3 }, o)); for (let i = 0; i < 5; i++) pipe('gold', [[q * 0.28, 0.14 - i * 0.12, -0.10], [q * (0.52 + 0.05 * i), 0.20 - i * 0.17, -0.28], [q * (0.72 + 0.03 * i), 0.34 - i * 0.24, -0.46]], 0.05, m, Object.assign({ segs: 5, radial: 4, end: 0.15 }, o)); G(new THREE.ConeGeometry(0.025, 0.12, 5), q * 0.10, -0.16, 0.62, 0, 1, Math.PI); } }

// ---- lights: cranes that hold a candle, lanterns under the ceiling ------------------------------------------------------------
function candle(x, y, z, big, p) { made('paper', pf(0.12 * big, 0).l(0.12 * big, 0.62 * big).c(0.05 * big, 0.64 * big, 0.3, 2).l(0, 0.60 * big), 10, xf(x, y, z), { tint: [1.25, 1.05, 0.85] }); flames.push([x, y + 0.72 * big, z, p || '', 0, 1.25 * big]); burn(x, y + 0.98 * big, z, 0.12, [88, 42, 13], true); }
function crane(x, z, ry, s, side) {      // on a tortoise, as they stand before every throne
  const m = xf(x, FL, z, ry, s), S = { side }, G = (g, ...a) => geo('things', g, m.clone().multiply(xf(...a)), Object.assign(lump('gold'), S)), B = (g, ...a) => geo('things', g, m.clone().multiply(xf(...a)), Object.assign(lump('bronze'), S));
  made('stone', pf(1.0, 0).l(1.0, 0.22).c(0.86, 0.34, 0.4, 3).l(0, 0.34), 20, m, S); B(new THREE.SphereGeometry(0.62, 16, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.62, 1.2), 0, 0.42, 0); G(new THREE.TorusGeometry(0.63, 0.05, 5, 22).rotateX(Math.PI / 2).scale(1, 1, 1.2), 0, 0.44, 0); for (const q of [-1, 1]) for (const k of [-1, 1]) B(new THREE.SphereGeometry(0.16, 8, 6).scale(1, 0.7, 1.4), q * 0.5, 0.42, k * 0.55, q * k * 0.6); pipe('bronze', [[0, 0.46, 0.6], [0, 0.62, 0.90], [0, 0.80, 1.02]], 0.11, m, Object.assign({ segs: 4, radial: 7 }, S)); B(new THREE.SphereGeometry(0.15, 9, 7).scale(0.9, 0.85, 1.25), 0, 0.86, 1.08);
  for (const q of [-1, 1]) { pipe('gold', [[q * 0.10, 0.78, 0.04], [q * 0.11, 1.75, 0.0], [q * 0.13, 2.55, 0.06]], 0.055, m, Object.assign({ segs: 4, radial: 6 }, S)); G(new THREE.SphereGeometry(0.09, 7, 5), q * 0.11, 1.74, 0); for (const a of [-0.5, 0, 0.5]) pipe('gold', [[q * 0.10, 0.80, 0.04], [q * 0.10 + Math.sin(a) * 0.22, 0.80, 0.04 + Math.cos(a) * 0.24]], 0.03, m, Object.assign({ segs: 1, radial: 4 }, S)); }
  G(new THREE.SphereGeometry(0.42, 16, 11).scale(0.82, 0.80, 1.45), 0, 2.86, 0, 0, 1, -0.22); for (const q of [-1, 1]) G(new THREE.SphereGeometry(0.40, 12, 8).scale(0.22, 0.72, 1.50), q * 0.31, 2.92, -0.10, 0, 1, -0.16); for (let i = -2; i <= 2; i++) lath('gold', [[i * 0.05, 2.88, -0.42], [i * 0.10, 2.72, -0.80], [i * 0.13, 2.42, -1.08]], [0.16, 0.05], 0.03, m, Object.assign({ segs: 4 }, S));
  pipe('gold', [[0, 2.92, 0.16], [0, 3.30, 0.72], [0, 3.86, 0.72], [0, 4.36, 0.54], [0, 4.80, 0.62]], [0.20, 0.10], m, Object.assign({ segs: 12, radial: 9 }, S)); G(new THREE.SphereGeometry(0.15, 10, 8).scale(0.9, 0.95, 1.15), 0, 4.88, 0.68); geo('things', new THREE.SphereGeometry(0.075, 8, 6), m.clone().multiply(xf(0, 5.03, 0.66)), Object.assign(lump('lacquer', [1.6, 1.2, 1.1]), S)); pipe('gold', [[0, 4.88, 0.80], [0, 4.93, 1.36]], 0.05, m, Object.assign({ segs: 2, radial: 6, end: 0.2 }, S));
  pipe('gold', [[0, 4.90, 1.12], [0.02, 5.02, 1.18], [0, 5.22, 1.14]], 0.03, m, Object.assign({ segs: 4, radial: 5 }, S)); made('gold', pf(0.05, 5.20).thru([[0.20, 5.26], [0.30, 5.40]], 3).l(0.27, 5.41).l(0.05, 5.30), 14, m.clone().multiply(xf(0, 0, 1.14)), S); const w = new THREE.Vector3(0, 5.32, 1.14).applyMatrix4(m); candle(w.x, w.y, w.z, 1.1);
}
crane(10.3, -14.7, -0.55, 1.42, 'n'); crane(-10.3, -14.7, 0.55, 1.42, 'n'); crane(9.6, 18.6, Math.PI + 0.5, 1.35, 's'); crane(-9.6, 18.6, Math.PI - 0.5, 1.35, 's');
const SCARLET = [2.4, 4.0, 4.0];
function lantern(x, y, z, s, p, small) {      // of the palace: six panes of painted silk in rosewood, dragons' heads at the corners, red tassels
  const m = xf(x, y, z, 0.26, s), n = 6, r = 1.0, h = 2.1, C = (i, q) => { const a = i / n * TAU; return [Math.cos(a) * q, Math.sin(a) * q]; }, g = PAPER.lamp;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = C(i, r), [x1, z1] = C(i + 1, r), P = (q, yy) => new THREE.Vector3(mix(x0, x1, q), yy, mix(z0, z1, q)).applyMatrix4(m).toArray(); sheet('silk', (a, t) => P(1 - a, mix(0, h, t)), 1, 1, 1, 1, { vert: true, uv: (a, t) => [g[0] + g[2] * a, g[1] + g[3] * t] });
    lath('gold', [[x0 * 1.02, -0.05, z0 * 1.02], [x0 * 1.02, h / 2, z0 * 1.02], [x0 * 1.02, h + 0.05, z0 * 1.02]], 0.10, 0.10, m, { segs: 1, across: [z0, 0, -x0] }); for (const yy of [0, h]) lath('gold', [[x0 * 1.02, yy, z0 * 1.02], [(x0 + x1) * 0.51, yy, (z0 + z1) * 0.51], [x1 * 1.02, yy, z1 * 1.02]], 0.12, 0.12, m, { segs: 1, across: [0, 1, 0] });
    if (!small) { pipe('gold', [[x0, h + 0.10, z0], [x0 * 1.4, h + 0.18, z0 * 1.4], [x0 * 1.7, h + 0.50, z0 * 1.7], [x0 * 1.62, h + 0.66, z0 * 1.62]], [0.07, 0.045], m, { segs: 6, radial: 5 }); pipe('lacquer', [[x0 * 1.66, h + 0.46, z0 * 1.66], [x0 * 1.66, h - 0.4, z0 * 1.66]], 0.02, m, { segs: 1, radial: 4 }); made('lacquer', pf(0.03, 0).l(0.09, -0.10).l(0.11, -1.0).l(0.02, -1.0), 7, m.clone().multiply(xf(x0 * 1.66, h - 0.4, z0 * 1.66)), { flip: true, tint: SCARLET }); geo('things', new THREE.SphereGeometry(0.08, 7, 5), m.clone().multiply(xf(x0 * 1.66, h - 0.38, z0 * 1.66)), lump('jade')); }
  }
  made('rosewood', pf(r * 1.12, h + 0.02).l(r * 1.16, h + 0.14).c(r * 0.55, h + 0.42, -0.25, 3).l(r * 0.52, h + 0.62).l(r * 0.62, h + 0.66).l(r * 0.60, h + 0.78).l(0, h + 0.86), n, m); made('rosewood', pf(0, -0.30).l(r * 0.55, -0.28).c(r * 1.12, -0.08, -0.2, 2).l(r * 1.12, 0.02).l(0.2, 0.02), n, m); if (!small) { made('lacquer', pf(0.03, 0).l(0.14, -0.14).l(0.18, -1.5).l(0.02, -1.5), 9, m.clone().multiply(xf(0, -0.45, 0)), { flip: true, tint: SCARLET }); geo('things', new THREE.SphereGeometry(0.14, 9, 7), m.clone().multiply(xf(0, -0.40, 0)), lump('gold')); pipe('gold', [[0, h + 0.8, 0], [0, (CE - 0.26 - y) / s, 0]], 0.035, m, { segs: 1, radial: 5 }); }
  burn(x, y + 1.05 * s, z, 0.42 * s, small ? [22, 11.5, 4.8] : [80, 43, 19]);
}
for (const [x, z] of [[16.9, -9.6], [-16.9, -9.6], [16.9, 9.4], [-16.9, 9.4]]) lantern(x, 7.6, z, 1.5);

// ---- the table: carved lacquer with gold, on four bowed legs -----------------------------------------------------------------
part('table');
const TB = TABLE;
{
  const y = TOP, i0 = 4.9; for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (const [a0, a1, b0, b1] of [[i0, TB - 0.12, 0, TB - 0.12], [0, i0, i0, TB - 0.12]]) {      // a quarter of the top, four times, open under the board
    const X = (s) => mix(a0, a1, sx > 0 ? s : 1 - s), Z = (t) => mix(b0, b1, sz > 0 ? 1 - t : t); sheet('table', (s, t) => [sx * X(s), y, sz * Z(t)], 1, 1, a1 - a0, b1 - b0, { k: 1.5, uv: (s, t) => [X(s) / TB, 1 - Z(t) / TB] });
  }
  const Q = (d) => rect(-TB + d, -TB + d, TB - d, TB - d).reverse(), E = { vert: true, every: 2.4 }, F = FLOORP(y);
  sweep('things', Q(0), true, pf(0.0, -0.13).c(-0.12, 0, 0.45, 4), F, Object.assign({ uv: gilt }, E));
  sweep('art', Q(0), true, pf(-0.10, -0.80).band('gold').l(0, -0.78).l(0, -0.72).band('fret').l(0, -0.20).band('gold').l(0.0, -0.13), F, E);
  sweep('art', Q(0.55), true, pf(-0.04, -1.42).band('gold').l(0.06, -1.40).l(0.06, -1.32).band('diaper').l(0, -0.88).band('gold').l(0.04, -0.84).l(0.45, -0.80), F, E);
  sweep('art', Q(0.35), true, pf(-0.30, -2.30).band('gold').l(-0.02, -2.28).l(0.02, -2.18).band('cloud').c(0.10, -1.56, 0.12, 3).band('gold').c(-0.15, -1.40, 0.4, 3), F, E);
  sweep('lacquer', Q(0.9), true, pf(-1.4, -2.2).l(-0.4, -2.2), F, Object.assign({ tile: 6 }, E));
  sweep('art', Q(1.0), true, pf(-0.62, FL - y + 0.02).band('gold').l(0.0, FL - y + 0.02).l(0, FL - y + 0.08).band('fret').l(0, FL - y + 0.44).band('gold').c(-0.06, FL - y + 0.52, 0.4, 2).l(-0.62, FL - y + 0.52).l(-0.62, FL - y + 0.02), F, E);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const m = xf(sx * (TB - 1.0), FL, sz * (TB - 1.0), Math.atan2(sx, sz)), P = [[0, 2.60, 0.35], [0, 2.1, 0.62], [0, 1.5, 0.50], [0, 0.95, 0.16], [0, 0.62, 0.10], [0, 0.46, 0.26]];
    lath('lacquer', P, [1.55, 0.72], [0.9, 0.42], m, { segs: 12 }); for (const q of [-1, 1]) lath('gold', P.map(([x, h, d], i) => [q * mix(0.78, 0.36, i / 5), h, d + mix(0.44, 0.20, i / 5)]), 0.09, 0.07, m, { segs: 12 }); geo('things', new THREE.SphereGeometry(0.40, 14, 10).scale(1.15, 0.8, 1), m.clone().multiply(xf(0, 0.68, 0.36)), lump('gold')); const v = new THREE.TorusGeometry(0.26, 0.09, 6, 16); geo('things', v, m.clone().multiply(xf(0, 1.0, 0.60)), lump('gold'));
    const e = 0.06; geo('things', new THREE.SphereGeometry(0.14, 8, 6).scale(1, 0.35, 1), xf(sx * (TB - 0.55), TOP + e * 0, sz * (TB - 0.55)), lump('gold'));
  }
}
cbox('ghost', 9.9, 0.44, 9.9, [0, TOP + 0.22, 0], { skip: 'u', vert: true });    // the board, which the game draws itself
part('');

// ---- on the table, out of the way of the pieces ------------------------------------------------------------------------------
part('ontable');
const leafy = (m, p, d, len, wide, sag, tint) => { const D = new THREE.Vector3(...d).normalize(), S = new THREE.Vector3(0, 1, 0).cross(D); if (S.lengthSq() < 1e-4) S.set(1, 0, 0); S.normalize(); const q = of('leaf', 1), W = [0.10, 1.0, 0.62, 0.02]; sheet(m, (s, t) => { const i = Math.min(2, Math.floor(t * 3)), w = mix(W[i], W[i + 1], t * 3 - i) * wide * (s - 0.5); return [p[0] + D.x * len * t + S.x * w, p[1] + D.y * len * t - sag * len * t * t, p[2] + D.z * len * t + S.z * w]; }, 1, 3, 1, 1, { vert: true, flip: true, tint, uv: (s, t) => q(s * 0.4, t * 0.6) }); };
function plum(m, pts, seed, n, s, o) {                                           // a bare branch in flower
  const r = rng(seed), c = through(pts); pipe('bark', pts, [0.075 * s, 0.03 * s], m, Object.assign({ segs: 14, radial: 6 }, o)); const twigs = []; for (let i = 0; i < 6; i++) { const t = 0.30 + 0.11 * i, p = c.p(t), a = r() * TAU, l = (0.7 + 0.6 * r()) * s, e = [p[0] + Math.cos(a) * l * 0.7, p[1] + l * (0.35 + 0.5 * r()), p[2] + Math.sin(a) * l * 0.6], k = [mix(p[0], e[0], 0.5) + 0.12 * s, mix(p[1], e[1], 0.45), mix(p[2], e[2], 0.5)]; pipe('bark', [p, k, e], [0.04 * s, 0.016 * s], m, Object.assign({ segs: 5, radial: 5 }, o)); twigs.push(through([p, k, e])); }
  const v = new THREE.Vector3(); for (let i = 0; i < n; i++) { const w = i % 7, k = w < 6 ? twigs[w] : c, t = w < 6 ? 0.25 + 0.75 * r() : 0.45 + 0.55 * r(), p = k.p(t), yaw = r() * TAU, tilt = 0.4 + r() * 1.3, b = m.clone().multiply(xf(p[0], p[1], p[2], yaw, s * (0.9 + 0.35 * r()), tilt)).multiply(xf(0, 0.035, 0)), g = 0.85 + 0.35 * r(), col = r() < 0.55 ? [1.5 * g, 0.55 * g, 0.62 * g] : [1.5 * g, 0.95 * g, 0.98 * g], open = r() < 0.8 ? 1 : 0.45; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU, q = of('paper', 1); sheet('leaf', (S, T) => { const d = T * 0.155 * open, x = (S - 0.5) * 0.17 * Math.sin(Math.PI * Math.min(1, 0.12 + T * 0.80)) * (open < 1 ? 0.8 : 1), h = 0.05 * T * T + (open < 1 ? 0.14 * T : 0); v.set(Math.cos(a) * d - Math.sin(a) * x, h, Math.sin(a) * d + Math.cos(a) * x).applyMatrix4(b); return v.toArray(); }, 1, 2, 1, 1, Object.assign({ vert: true, tint: col, uv: (S, T) => q(S * 0.5, T * 0.5) }, o)); } geo('things', new THREE.SphereGeometry(0.032, 6, 4), b.clone().multiply(xf(0, 0.03, 0)), Object.assign(lump('yellow', [1.4, 1.2, 0.8]), o)); }
}
{ // near on the left a pot of tea and two cups on a tray
  const m = xf(-7.75, TOP, 5.2, 0.5, 1.15), T = (...a) => m.clone().multiply(xf(...a)), uv = (t, r) => spot('vase', Math.min(0.999, t), 0.02 + 0.90 * Math.min(1, r.d / 1.15));
  stick('rosewood', 2.5, 0.10, 1.7, T(0, 0.05, 0), { r: 0.04 }); for (const [w, d, x, z] of [[2.5, 0.08, 0, 0.82], [2.5, 0.08, 0, -0.82], [0.08, 1.56, 1.21, 0], [0.08, 1.56, -1.21, 0]]) stick('rosewood', w, 0.20, d, T(x, 0.14, z), { r: 0.02 });
  const p = T(-0.42, 0.10, -0.06, 0.3, 1.0); made('porcelain', pf(0.26, 0).l(0.28, 0.05), 24, p); turn('art', pf(0.28, 0.05).thru([[0.52, 0.28], [0.54, 0.50], [0.30, 0.78]], 5), 28, p, { uv }); made('porcelain', pf(0.31, 0.77).l(0.31, 0.82).l(0.26, 0.83).c(0.10, 0.94, 0.25, 3).l(0.05, 0.95).c(0.10, 1.04, -0.4, 2).c(0, 1.10, 0.5, 3), 22, p); pipe('porcelain', [[0.44, 0.34, 0], [0.70, 0.44, 0], [0.80, 0.68, 0], [0.96, 0.84, 0]], [0.12, 0.055], p, { segs: 9, radial: 8 }); pipe('porcelain', [[-0.42, 0.66, 0], [-0.74, 0.72, 0], [-0.84, 0.46, 0], [-0.66, 0.24, 0], [-0.48, 0.24, 0]], 0.055, p, { segs: 12, radial: 7 }); made('gold', pf(0.315, 0.775).c(0.32, 0.815, 0.4, 2), 22, p);
  for (const [x, z, a] of [[0.72, 0.36, 1], [0.62, -0.42, 2.6]]) { const c = T(x, 0.10, z, a, 0.62); made('porcelain', pf(0.40, 0.02).c(0.44, 0.06, 0.4, 2).l(0.20, 0.03), 20, c, { flip: true }); made('porcelain', pf(0.17, 0.04).l(0.18, 0.10), 18, c); turn('art', pf(0.18, 0.10).thru([[0.32, 0.26], [0.38, 0.50]], 3), 22, c, { uv }); made('porcelain', pf(0.38, 0.50).l(0.35, 0.505).thru([[0.30, 0.30], [0, 0.14]], 3), 20, c); const t = new THREE.CircleGeometry(0.335, 18).rotateX(-Math.PI / 2); geo('things', t, c.clone().multiply(xf(0, 0.42, 0)), lump('peach', [0.50, 0.42, 0.16])); }
}
{ // near on the right the peaches of long life
  const m = xf(7.75, TOP, 5.3, -0.3, 1.05), T = (...a) => m.clone().multiply(xf(...a)); made('celadon', pf(0.46, 0).l(0.48, 0.10).l(0.42, 0.14).thru([[0.80, 0.26], [1.10, 0.44]], 3).c(1.12, 0.48, 0.5, 2).l(1.06, 0.47).thru([[0.76, 0.30], [0, 0.20]], 3), 30, m); made('gold', pf(1.105, 0.445).c(1.12, 0.485, 0.5, 2).l(1.07, 0.475), 30, m);
  for (const [x, z, y, a, s] of [[-0.44, 0.22, 0.22, 0.4, 1], [0.42, 0.28, 0.22, 2.2, 1.04], [0.02, -0.46, 0.22, 4.0, 1], [0.02, 0.04, 0.80, 5.2, 0.96]]) { const b = T(x, y, z, a, s, 0.10 * Math.cos(a * 2), 0.12), g = new THREE.SphereGeometry(0.42, 20, 14), P = g.attributes.position, tint = []; for (let i = 0; i < P.count; i++) { const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), an = Math.atan2(pz, px), groove = 1 - 0.075 * Math.exp(-(an * an) * 14) * (1 - Math.abs(py / 0.42) * 0.4), up = Math.max(0, py / 0.42), tip = 0.14 * up ** 7; P.setXYZ(i, px * groove * (1 - 0.10 * up * up), 0.42 + py * 0.96 + tip, pz * groove * (1 - 0.10 * up * up)); const k = step(-0.7, 0.9, py / 0.42 + 0.5 * Math.sin(an + a)); tint.push(1.05 + 0.10 * k, mix(1.05, 0.52, k), mix(0.90, 0.62, k)); } g.computeVertexNormals(); geo('things', g, b, Object.assign(lump('peach'), { tint })); }
  for (const [x, y, z, a, l] of [[-0.72, 0.50, 0.42, 2.6, 0.9], [0.80, 0.52, 0.40, 0.4, 0.85], [0.16, 0.56, -0.86, 4.9, 0.9], [-0.30, 0.95, -0.42, 3.9, 0.7], [0.42, 0.98, 0.30, 0.9, 0.72]]) { const p = new THREE.Vector3(x * 0.72, y + 0.1, z * 0.72).applyMatrix4(m), d = new THREE.Vector3(Math.cos(a), 0.32, Math.sin(a)); leafy('leaf', p.toArray(), d.toArray(), l, 0.30, 0.45, [0.85, 1.15, 0.6]); }
}
{ // far on the left a branch of plum in a vase of blue and white
  const m = xf(-7.7, TOP, -5.3, 0.6), S = 2.15; vase(m.clone().multiply(xf(0, 0, 0, 0, S)), 'meiping', { n: 30 }); plum(m, [[0, S * 0.94, 0], [0.10, S + 0.55, 0.05], [0.62, S + 1.35, 0.10], [0.50, S + 2.10, -0.10], [1.15, S + 2.9, 0.05]], 21, 46, 1.0); plum(m, [[0, S * 0.94, 0], [-0.22, S + 0.45, 0.10], [-0.80, S + 0.95, 0.20], [-1.05, S + 1.65, 0.05]], 33, 26, 0.85);
}
{ // far on the right a small lantern, and before it a brush at rest on five hills of jade
  const x = 7.7, z = -5.4; lantern(x, TOP + 0.50, z, 0.72, 'ontable', true); const m = xf(x, TOP, z, 0.26), T = (...a) => m.clone().multiply(xf(...a)); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; stick('rosewood', 0.10, 0.36, 0.10, T(Math.cos(a) * 0.72, 0.18, Math.sin(a) * 0.72), { r: 0.02 }); } stick('rosewood', 1.8, 0.08, 1.8, T(0, 0.04, 0), { r: 0.03 }); pipe('gold', [[0, 0.50 + 0.72 * 2.95, 0], [0.0, 0.50 + 0.72 * 3.25, 0]], 0.03, m, { segs: 1, radial: 5 }); geo('things', new THREE.TorusGeometry(0.16, 0.03, 6, 16), T(0, 0.50 + 0.72 * 3.42, 0), lump('gold'));
  const b = xf(7.5, TOP, -2.95, 1.75); for (const [k, h] of [[-0.36, 0.20], [-0.18, 0.30], [0, 0.40], [0.18, 0.30], [0.36, 0.20]]) geo('things', new THREE.ConeGeometry(0.13, h, 7).scale(1, 1, 0.7), b.clone().multiply(xf(k, h / 2, 0)), lump('jade')); const br = b.clone().multiply(xf(0.09, 0.27, 0.0, 0, 1, Math.PI / 2 - 0.06)); made('rosewood', pf(0, -1.25).l(0.045, -1.22).l(0.05, 0.75).l(0.06, 0.80).l(0.05, 0.84), 9, br); made('gold', pf(0.055, 0.80).l(0.055, 0.88), 9, br); made('paper', pf(0.05, 0.86).c(0.075, 1.05, 0.2, 3).c(0, 1.42, 0.12, 4), 9, br, { tint: [0.55, 0.48, 0.42] });
}
part('');

// ---- by the window a scholar's desk and chair; bamboo and an old pine in pots -----------------------------------------------------
{
  const S = { side: 'w' }, m = xf(-18.4, FL, 9.3, Math.PI / 2), T = (x, y, z, ...a) => m.clone().multiply(xf(x, y, z, ...a)), h = 4.5; stick('rosewood', 7.4, 0.24, 2.9, T(0, h, 0), S); for (const x of [-3.2, 3.2]) for (const z of [-1.15, 1.15]) lath('rosewood', [[x, h - 0.1, z], [x * 1.01, h / 2, z * 1.02], [x * 1.03, 0.4, z * 1.05], [x * 0.98, 0, z]], [0.36, 0.26], [0.36, 0.26], m, Object.assign({ segs: 5 }, S)); for (const z of [-1.2, 1.2]) { stick('rosewood', 6.6, 0.44, 0.13, T(0, h - 0.36, z), S); picture('strip', new THREE.Vector3(-1.4, h - 0.56, z + 0.08).applyMatrix4(m).toArray(), nrm(new THREE.Vector3(1, 0, 0).transformDirection(m).toArray()), UP, 2.8, 0.40, Object.assign({ vert: true }, S)); }
  const y = h + 0.12; { const q = T(-0.2, y + 0.015, 0.25, 0.08), v = new THREE.Vector3(), P = (s, t) => v.set((s - 0.5) * 3.0, 0.012, (0.5 - t) * 1.7).applyMatrix4(q).toArray(), [sx, sy, sw, sh] = SCROLLS.cranes; sheet('scroll', P, 1, 1, 3.0, 1.7, Object.assign({ k: 0.9, uv: (s, t) => [(sx + 2 + s * (sw - 4)) / 1024, 1 - (sy + 60 + (1 - t) * (sh - 120)) / 1024] }, S)); for (const e of [-1, 1]) made('paper', pf(0.14, -0.88).l(0.14, 0.88), 12, q.clone().multiply(xf(e * 1.6, 0.13, 0, 0, 1, Math.PI / 2)), S); }
  made('rosewood', pf(0.40, 0).c(0.44, 0.5, 0.1, 2).l(0.38, 1.05).l(0.32, 1.05).l(0.32, 0.4), 16, T(2.4, y, -0.7), S); for (let i = 0; i < 7; i++) { const a = i * 0.9; pipe(i % 2 ? 'rosewood' : 'jade', [[2.4 + Math.cos(a) * 0.12, y + 0.3, -0.7 + Math.sin(a) * 0.12], [2.4 + Math.cos(a) * 0.38, y + 1.9 + 0.12 * (i % 3), -0.7 + Math.sin(a) * 0.38]], 0.05, m, Object.assign({ segs: 1, radial: 6 }, S)); const p = T(2.4 + Math.cos(a) * 0.40, y + 1.96 + 0.12 * (i % 3), -0.7 + Math.sin(a) * 0.40); made('paper', pf(0.055, 0).c(0.08, 0.16, 0.2, 2).c(0, 0.44, 0.1, 3), 7, p, Object.assign({ tint: i % 3 ? [0.8, 0.7, 0.6] : [0.12, 0.10, 0.10] }, S)); }
  stick('ebony', 1.0, 0.16, 0.7, T(2.4, y + 0.08, 0.5), S); made('ebony', pf(0.30, 0.17).l(0.28, 0.12).l(0, 0.12), 14, T(2.4, y, 0.5), S); books(T(-2.7, y, -0.4, 0.2), 6, 12, S); rock(T(-2.5, y, 0.85, 0.1), 0.55, S); { const q = T(0.9, y, -1.0); made('gold', pf(0.40, 0).c(0.34, 0.10, 0.3, 2).l(0.07, 0.16).l(0.07, 0.9).c(0.26, 1.0, -0.3, 2).l(0.24, 1.05).l(0.05, 1.02), 14, q, S); const w = new THREE.Vector3(0, 1.02, 0).applyMatrix4(q); candle(w.x, w.y, w.z, 1.0); }
  // the chair: a round back rail and a tall splat, a yellow cushion
  const c = xf(-14.9, FL, 9.2, -Math.PI / 2 + 0.25), C = (x, yy, z, ...a) => c.clone().multiply(xf(x, yy, z, ...a)), hs = 2.75; stick('rosewood', 2.9, 0.18, 2.4, C(0, hs, 0), S); stick('yellow', 2.5, 0.26, 2.0, C(0, hs + 0.20, 0), Object.assign({ r: 0.10 }, S)); for (const x of [-1.25, 1.25]) { pipe('rosewood', [[x, 0, 1.05], [x, hs, 1.0], [x, hs + 1.1, 0.95]], 0.12, c, Object.assign({ segs: 4, radial: 7 }, S)); pipe('rosewood', [[x, 0, -1.05], [x, hs, -1.0], [x * 0.94, hs + 2.2, -1.12]], 0.12, c, Object.assign({ segs: 5, radial: 7 }, S)); stick('rosewood', 0.10, 0.16, 2.0, C(x, 0.7, 0), S); }
  for (const z of [-1.03, 1.03]) { stick('rosewood', 2.4, 0.16, 0.10, C(0, z > 0 ? 0.45 : 1.0, z), S); stick('rosewood', 2.4, 0.34, 0.08, C(0, hs - 0.26, z), S); } pipe('rosewood', [[1.42, hs + 1.0, 1.25], [1.46, hs + 1.2, 0.5], [1.30, hs + 1.7, -0.5], [0.8, hs + 2.2, -1.05], [0, hs + 2.36, -1.24], [-0.8, hs + 2.2, -1.05], [-1.30, hs + 1.7, -0.5], [-1.46, hs + 1.2, 0.5], [-1.42, hs + 1.0, 1.25]], 0.12, c, Object.assign({ segs: 26, radial: 7 }, S)); lath('rosewood', [[0, hs + 0.1, -0.98], [0, hs + 0.9, -0.92], [0, hs + 1.7, -1.10], [0, hs + 2.3, -1.20]], 0.72, 0.09, c, Object.assign({ segs: 8 }, S));
}
function pot(x, z, r, h, side) { const m = xf(x, FL, z), S = { side }; made('porcelain', pf(r * 0.72, 0).l(r * 0.74, 0.10), 26, m, S); turn('art', pf(r * 0.74, 0.10).thru([[r * 0.98, h * 0.5], [r, h * 0.86]], 4), 28, m, Object.assign({ uv: (t, q) => spot('vase', Math.min(0.999, (t * 2) % 1.0001), Math.min(1, q.d / h)) }, S)); made('porcelain', pf(r, h * 0.86).c(r * 1.12, h * 0.93, 0.3, 2).c(r * 1.08, h, 0.4, 2).l(r * 0.92, h).l(r * 0.90, h * 0.88), 28, m, S); geo('things', new THREE.CircleGeometry(r * 0.91, 22).rotateX(-Math.PI / 2), m.clone().multiply(xf(0, h * 0.9, 0)), Object.assign(lump('soot', [2.2, 1.7, 1.2]), S)); }
function bamboo(x, z, side, sd) {
  const r = rng(sd), S = { side }; pot(x, z, 1.35, 2.3, side); for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + r(), q = 0.55 * r() + 0.2, h = 8.5 + 4.2 * r(), l = [(r() - 0.5) * 1.6, (r() - 0.5) * 1.6], c = (t) => [x + Math.cos(a) * q + l[0] * t * t, FL + 2.0 + h * t, z + Math.sin(a) * q + l[1] * t * t], N = 11; for (let k = 0; k < N; k++) { const t0 = k / N, t1 = (k + 0.97) / N, w = 0.105 * (1 - 0.6 * t0); pipe('jade', [c(t0), c(t1)], [w, w * 0.96], null, Object.assign({ segs: 1, radial: 6, tint: [0.62, 0.85, 0.42] }, S)); if (k) geo('things', new THREE.TorusGeometry(w * 1.02, 0.018, 4, 8).rotateX(Math.PI / 2), xf(...c(t0)), Object.assign(lump('jade', [0.9, 1.0, 0.7]), S)); if (k > 2) for (let b = 0; b < 2; b++) { const p = c(t0), th = r() * TAU, el = 0.2 + 0.4 * r(), len = 0.8 + 0.7 * r(), e = [p[0] + Math.cos(th) * len, p[1] + len * el, p[2] + Math.sin(th) * len]; pipe('leaf', [p, e], [0.02, 0.01], null, Object.assign({ segs: 1, radial: 4 }, S)); for (let j = 0; j < 6; j++) { const u = 0.35 + 0.13 * j, g = 0.75 + 0.6 * r(), an = th + (r() - 0.5) * 2.2; leafy('leaf', [mix(p[0], e[0], u), mix(p[1], e[1], u), mix(p[2], e[2], u)], [Math.cos(an), 0.1 - 0.5 * r(), Math.sin(an)], 0.9 + 0.5 * r(), 0.17, 0.35, [0.85 * g, 1.05 * g, 0.55 * g]); } } }
  }
}
bamboo(-19.6, -14.9, 'n', 4);
{ // a pine of a hundred years, not taller than a child, on its stand
  const x = 19.3, z = -14.6, S = { side: 'n' }, h = 3.9, m = xf(x, FL, z, 0.35), T = (a, y, b, ...c) => m.clone().multiply(xf(a, y, b, ...c)), r = rng(8); stick('rosewood', 2.6, 0.18, 2.0, T(0, h, 0), S); for (const a of [-1, 1]) for (const b of [-1, 1]) lath('rosewood', [[a * 1.05, h, b * 0.8], [a * 1.10, h * 0.6, b * 0.84], [a * 1.02, h * 0.2, b * 0.78], [a * 1.16, 0, b * 0.9]], [0.24, 0.18], [0.24, 0.18], m, Object.assign({ segs: 7 }, S)); stick('rosewood', 2.1, 0.14, 1.6, T(0, 0.9, 0), S); stick('rosewood', 2.3, 0.36, 0.10, T(0, h - 0.27, 0.82), S);
  made('silk', pf(0, 0).l(0.72, 0.0).c(0.98, 0.34, 0.12, 3).l(1.04, 0.36).l(1.04, 0.44).l(0.92, 0.44).l(0, 0.36), 24, T(0, h + 0.09, 0, 0, [1.18, 1, 0.80]), Object.assign({ tint: [0.7, 0.75, 0.8] }, S)); rock(T(0.72, h + 0.42, 0.12, 0.7), 0.42, Object.assign({ of: 'stone' }, S));
  const tr = [[-0.25, h + 0.4, 0], [-0.42, h + 1.1, 0.10], [0.15, h + 1.8, 0.16], [0.42, h + 2.5, -0.06], [-0.10, h + 3.2, -0.12], [-0.28, h + 3.9, 0.02]]; pipe('bark', tr, [0.26, 0.07], m, Object.assign({ segs: 16, radial: 9 }, S)); const c = through(tr), pads = [[-1.25, 1.75, 0.15, 0.85, 0.24], [1.45, 2.35, 0.2, 0.95, 0.42], [-1.15, 3.0, -0.25, 0.80, 0.66], [0.85, 3.55, 0.1, 0.72, 0.80], [-0.28, 4.25, 0.0, 0.80, 1.0], [0.25, 2.75, 0.75, 0.55, 0.55]];
  for (const [px, py, pz, pr, t] of pads) { const o = c.p(t); if (t < 1) pipe('bark', [o, [mix(o[0], px, 0.55), mix(o[1], h + py, 0.35), mix(o[2], pz, 0.5)], [px, h + py - 0.05, pz]], [0.09, 0.04], m, Object.assign({ segs: 6, radial: 6 }, S)); for (let i = 0; i < 74; i++) { const a = i * 2.4, d = pr * Math.sqrt((i + 0.5) / 74), hh = 0.26 * (1 - (d / pr) ** 2) + 0.04, p = new THREE.Vector3(px + Math.cos(a) * d, h + py + hh, pz + Math.sin(a) * d * 0.85).applyMatrix4(m).toArray(), g = 0.55 + 0.6 * r(); leafy('leaf', p, [Math.cos(a) * d / pr * 0.8 + 0.3 * (r() - 0.5), 1, Math.sin(a) * d / pr * 0.8 + 0.3 * (r() - 0.5)], 0.30 + 0.10 * r(), 0.16, 0, [0.80 * g, 1.45 * g, 0.80 * g]); } }
}

// ---- for the game -------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('cs/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`cs/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 84 }); two('art', 'n', { tile: 1, sharp: 8, q: 76, wide: 1024 }); two('art', 'r', { tile: 1, q: 78, wide: 1024 });
colour('lacquer', { tile: 1, q: 76, wide: 256 }); two('lacquer', 'n', { tile: 1, q: 70, wide: 256 }); two('lacquer', 'r', { tile: 1, q: 74, wide: 256 });
colour('floor', { tile: 1, sharp: 8, q: 80 }); two('floor', 'n', { tile: 1, sharp: 8, q: 72, wide: 512 }); two('floor', 'r', { tile: 1, q: 76, wide: 512 });
colour('rug', { sharp: 8, q: 84 }); two('rug', 'n', { q: 70, wide: 512 }); two('rug', 'r', { q: 70, wide: 256 });
colour('stone', { tile: 1, q: 78, wide: 512 }); two('stone', 'n', { tile: 1, q: 70, wide: 256 }); two('stone', 'r', { tile: 1, q: 74, wide: 256 });
colour('table', { sharp: 8, q: 88 }); two('table', 'r', { q: 82, wide: 1024 });
colour('lattice', { tile: 1, q: 80, wide: 256 }); two('lattice', 'r', { tile: 1, q: 84, wide: 512 }); colour('paper', { q: 80, wide: 256 }); colour('scroll', { sharp: 4, q: 86 });
colour('things', { q: 84 }); two('things', 'n', { q: 72, wide: 512 }); two('things', 'r', { q: 78 });
const GAIN = 1.0;
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 86 }], ['front-c', 'colour', { sharp: 4, q: 85 }], ['side-c', 'colour', { sharp: 4, q: 80 }], ['court-c', 'colour', { q: 80 }], ['cover-r', 'two', { q: 84 }], ['cover2-r', 'two', { q: 80, wide: 1024 }]]) pics[n] = Object.assign({ file: at('cview/' + n + '.png'), kind }, o);
const G0 = -23.6, land = [[60, G0], [150, G0], [300, G0], [440, G0], [560, G0], [580, G0 + 3], [580, 190]];      // the court, flat to the foot of the great hall; there it stands up
const layer = (n, a, k, o) => Object.assign({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp }, o);
module.exports = {
  lights, pivots, split: 400, whole: ['table', 'floor', 'rug', 'scroll'],
  pack: {
    flames, fires, simplify: { parts: { ontable: 0.003 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-WX, FL, NZ - 1], [WX, CE, SZ]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, aside: PILLARS, bounds: { r: 16, y0: -4, y1: 13.5, tableS: TABLE + 0.4, tableY: TOP, solid: [[-9.2, -1, 4.0, -6.2, 1.2, 6.5], [6.5, -1, 4.0, 9.0, 1.2, 6.6], [-9.2, -1, -6.6, -6.0, 4.6, -4.2], [6.8, -1, -6.4, 8.7, 2.4, -4.4]] },
      outdoor: false, vista: true, fog: '#c99a86', fogDensity: 0, hemi: ['#f0dcc8', '#8a4a32'], lights: { hemi: 0.75, chand: 0, color: '#ffc78a', fire: 1 }, glow: 1.0,
      key: { from: [-15, 17, 10], color: '#ffdfb6', power: 4.0 },
    },
    far: { eye: [0, 5.5, 0], sun: SUN, low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [1.0, 0.62, 0.30], sheets: [layer('court', 'cover-r', 0, { on: land }), layer('front', 'cover-r', 1, { on: land }), layer('side', 'cover2-r', 0, { on: land })] },
    birds: [{ from: [-150, 74, -430], go: [9, 0.15, 0.6], span: 330, n: 11, size: 1.5, tint: [0.85, 0.82, 0.80] }], moves,
  },
};
