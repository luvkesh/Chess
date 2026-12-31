'use strict';
// The floor of the Colosseum in Rome, AD 113, just after sunset. On an eight-sided platform of coloured marbles stands
// a table of porphyry; an avenue of torches runs from it over the raked sand to the gate, where the gladiators have
// drawn up; all round rise the seats with some forty thousand people, a torch at every few steps, and behind the players
// sits the emperor (painted, ./roma/far.py). Near by: eight great fires, four columns with two Victories and two
// trophies, the she-wolf, a rack of arms, an altar between lions, the legions' standards.
// ../layout.js reads this; WORK lies in the folder that holds rs/ (surfaces.py), rview/ (../view.py) and rparts/ (statue.py).
const path = require('path');
const L = require('../shapes.js');
const { mix, noise, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, FLOOR, TABLE } = require('./roma/pictures.js');
const FAR = require('./roma/far.json');
const { THREE, TAU, rng, mat, part, geo, xf, use, sheet, plane, flat, outline, pf, sweep, turn, block, cbox, FLOORP, rect } = L;
const at = (f) => path.join(L.work, '..', f);
const FL = -4.6, TOP = -0.46, SAND = -7.5, T8 = Math.tan(Math.PI / 8);            // the platform, the table's top, the arena
const AP = 17.5, AT = 10.0;                                                        // from the middle to a side: platform, table
const UP = [0, 1, 0], R = rng(9);
const lights = [], flames = [], fires = [], pivots = {}, moves = [];
L.sides((x, y, z) => (z < -12.5 ? 'n' : z > 12.5 ? 's' : x > 13 ? 'e' : x < -13 ? 'w' : ''));
const GROUND = { side: 'ground' };

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const worked = (n, o) => Object.assign({ c: n + '-c', n: n + '-n', r: n + '-r' }, o);
const DRAWN = {
  marble: [[0.70, 0.675, 0.63], worked('marble', { gloss: 0.9, rk: 'shade' })],
  porph: [[0.115, 0.030, 0.036], { c: 'porph-c', r: 'porph-r', gloss: 1.1 }],
  floor: [[0.47, 0.39, 0.33], worked('floor', { gloss: 1.0 })],
  sand: [[0.66, 0.49, 0.324], worked('sand', { gloss: 0.35, rk: 'shade' })],
  art: [[0.46, 0.35, 0.28], worked('art', { gloss: 1.0 })],
  table: [[0.20, 0.12, 0.07], { c: 'table-c', r: 'table-r', gloss: 1.15, open: 0.3, top: 1 }],
  things: [[0.38, 0.27, 0.18], { c: 'things-c', n: 'things-n', r: 'things-r', gloss: 1.1, open: 0.3 }],
  flag: [[0.25, 0.07, 0.05], worked('art', { gloss: 0.6, thin: 0.35 }), { sheet: true }],
  cloth: [[0.30, 0.05, 0.05], { c: 'things-c', n: 'things-n', rough: 0.8, gloss: 0.4, thin: 0.35 }, { sheet: true }],
  ember: [[0.05, 0.028, 0.018], { c: 'things-c', n: 'things-n', tint: [0.22, 0.16, 0.14], rough: 0.95, gloss: 0.3, glow: [1.5, 0.30, 0.03], most: 1 }],
  ghost: [[0.40, 0.36, 0.32], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe, lath } = stuffs(['marble', 'porphyry', 'giallo', 'verde', 'bronze', 'gold', 'silver', 'iron', 'walnut', 'leather', 'linen', 'red', 'purple', 'grape', 'bark', 'soot']);

const PX = 2048, V = (y) => 1 - y / PX;
{
  const MOTIF = { scroll: 512, key: 128, guilloche: 128, egg: 128, leaf: 128, bead: 64, laurel: 128, dentil: 32, swag: 256, fringe: 32 }, bands = {};
  for (const [n, [y, h]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m: MOTIF[n], n: PX / MOTIF[n] };
  bands.gold = { v0: V(6), v1: V(2), h: 4, m: 4, n: 512 };
  L.trims({ w: 1, bands });
}
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 2 + (w - 4) * a) / PX, V(y + 2 + (h - 4) * (1 - b))]; };
const painted = (band, o, u, v, w, h, u0, opt) => { const [y, high] = BANDS[band], px = high / h; plane('art', o, u, v, w, h, Object.assign({ uv: (s, t) => [((u0 || 0) + s * w * px) / PX, V(y + 1.5 + (high - 3) * (1 - t))] }, opt)); };
const MB = { tile: 9 }, GILT = [1.0, 0.70, 0.34];
const oct = (a, back) => { const k = a / Math.cos(Math.PI / 8), p = Array.from({ length: 8 }, (_, i) => { const q = (i + 0.5) / 8 * TAU; return [Math.cos(q) * k, Math.sin(q) * k]; }); return back ? p.reverse() : p; };      // reversed, a moulding's `a` points outward
// a quarter of an eight-sided face looking up, a from the middle to its sides, turned over for the other three; `gap`: half the square left open
function quarters(m, a, y, picture, gap, o) {
  const g = gap || 0, P = g ? [[g, 0], [a, 0], [a, a * T8], [a * T8, a], [0, a], [0, g], [g, g]] : [[0, 0], [a, 0], [a, a * T8], [a * T8, a], [0, a]];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const swap = sx * sz > 0; flat(m, outline(P), [0, y, 0], swap ? [0, 0, sz] : [sx, 0, 0], swap ? [sx, 0, 0] : [0, 0, sz], Object.assign({ uv: (x, z) => (swap ? [z / picture, 1 - x / picture] : [x / picture, 1 - z / picture]) }, o)); }
}

// ---- light -----------------------------------------------------------------------------------------------
const KEY = [-22, 26, -17];                                                        // what is left of the day, from the bright sky ahead
lights.push([0, ...KEY, 3.0, 165, 112, 70, 0, 0, 0, 0, 0, 0]);
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);

// ---- the platform ------------------------------------------------------------------------------------------
quarters('floor', AP, FL, FLOOR, 0, Object.assign({ k: 1.1 }, GROUND));
{
  const h = (FL - SAND) / 3, d = 1.6, P = pf(3 * d, 0.0).l(3 * d, h - 0.10).c(3 * d - 0.10, h, 0.35, 3).l(2 * d, h).l(2 * d, 2 * h - 0.10).c(2 * d - 0.10, 2 * h, 0.35, 3).l(d, 2 * h);
  sweep('marble', oct(AP, true), true, P, FLOORP(SAND), Object.assign({ k: 0.6 }, MB, GROUND));
  sweep('art', oct(AP, true), true, pf(d, 2 * h).band('gold').l(d, 2 * h + 0.14).band('laurel').l(d, 3 * h - 0.20).band('gold').l(d, 3 * h - 0.13), FLOORP(SAND), Object.assign({ k: 0.6, sheet: true }, GROUND));
  sweep('marble', oct(AP, true), true, pf(d, 3 * h - 0.13).l(d + 0.05, 3 * h - 0.13).l(d + 0.05, 3 * h - 0.06).c(d - 0.02, 3 * h, 0.35, 3).l(-0.02, 3 * h), FLOORP(SAND), Object.assign({ k: 0.6 }, MB, GROUND));
}
// ---- the sand: finely lit near by and along the avenue, roughly beyond -------------------------------------------
{
  const Q = 42, AV = 26, E = 136, tile = 11, sd = (x0, z0, x1, z1, o) => plane('sand', [x0, SAND, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, Object.assign({ uv: (s, t) => [mix(x0, x1, s) / tile, -mix(z1, z0, t) / tile] }, GROUND, o));
  const s = outline(rect(-Q, -Q, Q, Q)), p = new THREE.Path(); oct(AP + 4.7).forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); s.holes.push(p);
  flat('sand', s, [0, SAND, 0], [1, 0, 0], [0, 0, -1], Object.assign({ uv: (x, y) => [x / tile, y / tile], k: 0.55 }, GROUND));
  sd(-AV, -E, AV, -Q, { k: 0.42 }); const far = (a, b, c, d, nu, nv) => sd(a, b, c, d, { vert: true, nu, nv });
  const o = 0.05; far(-E, -E, -AV + o, -Q, 9, 8); far(AV - o, -E, E, -Q, 9, 8); far(-E, -Q - o, -Q + o, Q + o, 8, 7); far(Q - o, -Q - o, E, Q + o, 8, 7); far(-E, Q - o, E, E, 20, 8);      // each reaches a little over the next: no crack between them
}

// ---- fires ---------------------------------------------------------------------------------------------------------
const embers = (m, r, h, n) => { for (let i = 0; i < n; i++) { const a = i * 2.4, d = r * Math.sqrt((i + 0.4) / n), g = new THREE.IcosahedronGeometry(0.30, 0), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const f = 0.8 + 0.5 * noise(P.getX(k) * 9 + i, P.getY(k) * 9 + P.getZ(k) * 5); P.setXYZ(k, P.getX(k) * f, P.getY(k) * f * 0.8, P.getZ(k) * f); } g.computeVertexNormals(); geo('ember', g, m.clone().multiply(xf(Math.cos(a) * d, h + 0.18 * (1 - d / r) + 0.10 * R(), Math.sin(a) * d, R() * 6)), lump('soot')); } };
function greatfire(x, z, ry) {      // a bronze bowl on a tall stand with lions' feet, on a block of marble
  const m = xf(x, SAND, z, ry), T = (...a) => m.clone().multiply(xf(...a));
  block('marble', 4.4, 0.7, 4.4, T(0, 0.35, 0), { tile: 9, r: 0.06 }); block('porph', 3.7, 0.8, 3.7, T(0, 1.10, 0), { tile: 6, r: 0.04 }); block('marble', 4.1, 0.34, 4.1, T(0, 1.67, 0), { tile: 9, r: 0.06 });
  const y = 1.84; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5, c = Math.cos(a), s = Math.sin(a); lath('bronze', [[c * 0.42, y + 1.75, s * 0.42], [c * 0.62, y + 1.15, s * 0.62], [c * 1.05, y + 0.72, s * 1.05], [c * 1.42, y + 0.26, s * 1.42]], [0.42, 0.40], [0.34, 0.30], m, { side: [-s, 0, c], segs: 7 }); geo('things', new THREE.SphereGeometry(0.30, 10, 7).scale(1.35, 0.85, 1.05), T(c * 1.52, y + 0.24, s * 1.52, -a), lump('bronze')); for (const k of [-0.15, 0, 0.15]) geo('things', new THREE.SphereGeometry(0.115, 7, 5), T(c * 1.88 - s * k, y + 0.12, s * 1.88 + c * k), lump('gold')); }
  made('bronze', pf(0.30, y + 1.0).l(0.52, y + 1.3).c(0.52, y + 1.62, 0.5, 4).l(0.30, y + 1.72).thru([[0.25, y + 2.6], [0.23, y + 4.0]], 3).l(0.40, y + 4.06).c(0.40, y + 4.34, 0.5, 4).l(0.24, y + 4.40).l(0.23, y + 5.0), 18, m); turn('art', pf(0.26, y + 1.78).band('leaf').thru([[0.34, y + 2.2], [0.52, y + 2.55]], 3), 18, m, { tint: GILT }); turn('art', pf(0.25, y + 4.42).band('leaf').thru([[0.36, y + 4.9], [0.72, y + 5.35]], 3), 18, m, { tint: GILT });
  made('bronze', pf(0.24, y + 5.0).thru([[0.70, y + 5.28], [1.42, y + 5.82], [1.72, y + 6.42]], 4).l(1.92, y + 6.50).l(1.92, y + 6.68).l(1.70, y + 6.68).thru([[1.30, y + 6.20], [0, y + 5.92]], 3), 30, m); made('gold', pf(1.82, y + 6.46).c(1.95, y + 6.60, 0.5, 4), 30, m); turn('art', pf(1.44, y + 5.84).band('laurel').thru([[1.62, y + 6.12], [1.735, y + 6.42]], 3), 30, m);
  embers(m, 1.35, y + 6.42, 24); const Y = SAND + y + 6.40; fires.push({ at: [x, Y, z], w: 2.8, h: 4.0, n: 3, round: true }); burn(x, Y + 1.7, z, 0.75, [92, 35, 9.5], true);
}
for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; greatfire(Math.cos(a) * 25.6, Math.sin(a) * 25.6, -a); }
function torch(x, z) {              // the avenue: iron stands with a basket of fire
  const m = xf(x, SAND, z, R() * 6); made('marble', pf(1.0, 0).l(1.0, 0.42).l(0.82, 0.5).l(0, 0.5), 8, m); made('iron', pf(0.34, 0.5).l(0.14, 0.9).l(0.12, 5.6).l(0.30, 5.8).thru([[0.72, 6.2], [0.92, 6.8]], 2).l(1.02, 6.86).l(1.0, 7.0).l(0.8, 6.95).l(0, 6.5), 12, m); embers(m, 0.62, 6.72, 7);
  const Y = SAND + 6.6; fires.push({ at: [x, Y, z], w: 1.9, h: 3.0, n: 2, round: true }); burn(x, Y + 1.2, z, 0.5, [92, 35, 9.5], true);
}
for (const z of [-46, -70, -98, -128]) for (const q of [-1, 1]) torch(q * 14.5, z);
// the parade's own fires and the great ones by the gate burn too: { bearing, metres off, height, size } as in far.py
{ const far = (x, y, z, k) => fires.push({ at: [x * 5.6, SAND + y * 5.6, z * 5.6], w: 0.86 * k * 5.6, h: 1.16 * k * 5.6, n: 1 }); for (const q of [-1, 1]) { for (const az of [10.1, 23.9, 31.6, 42.3]) { const a = q * az * Math.PI / 180; far(Math.sin(a) * 68, 2.46, -Math.cos(a) * 68, 1.15); } far(q * 21.2, 6.95, -174, 3.5); } }

// ---- columns of porphyry with gilt heads; what stands on each looks over the table ----------------------------------------
function column(x, z, what, s) {
  const ry = Math.atan2(-x, -z), m = xf(x, SAND, z, ry, 0.9), T = (...a) => m.clone().multiply(xf(...a)), y1 = 4.5, H = 7.5, r0 = 1.18, r1 = 1.0, y2 = y1 + 0.92 + H;
  block('marble', 5.0, 0.8, 5.0, T(0, 0.4, 0), { tile: 9, r: 0.07 }); block('marble', 4.0, 3.1, 4.0, T(0, 2.35, 0), { tile: 9, r: 0.05 }); block('marble', 4.7, 0.5, 4.7, T(0, 4.15, 0), { tile: 9, r: 0.12 }); block('marble', 4.3, 0.2, 4.3, T(0, 4.42, 0), { tile: 9, r: 0.04 });
  for (let i = 0; i < 4; i++) { const n = m.clone().multiply(new THREE.Matrix4().makeRotationY(i * TAU / 4)), p = (a, b, c) => new THREE.Vector3(a, b, c).applyMatrix4(n).toArray(); sheet(i ? 'porph' : 'art', (u, v) => p((u - 0.5) * 2.9, 1.25 + v * 2.2, 2.012), 1, 1, 2.9, 2.2, { vert: true, uv: i ? (u, v) => [u * 0.5, v * 0.4] : (u, v) => spot(what === 'victory' ? 'eagle' : 'wolf', (u - 0.5) * 1.12 + 0.5, (v - 0.5) * 0.86 + 0.5) }); }
  made('marble', pf(1.72, y1).l(1.72, y1 + 0.16).c(1.72, y1 + 0.42, 0.5, 5).l(1.42, y1 + 0.46).c(1.42, y1 + 0.62, -0.4, 4).c(1.40, y1 + 0.86, 0.5, 5).l(r0 + 0.02, y1 + 0.92), 30, m);
  turn('porph', pf(r0, y1 + 0.90).thru([[r0 + 0.02, y1 + 3.0], [mix(r0, r1, 0.6), y1 + 5.6], [r1, y2 - 0.04]], 2), 34, m, { uv: (t, r) => [t * 1.25, r.d / 6] });
  const g = { tint: GILT }; made('gold', pf(r1, y2 - 0.04).c(r1, y2 + 0.14, 0.5, 4), 34, m); turn('art', pf(r1 + 0.02, y2 + 0.12).band('leaf').thru([[r1 + 0.10, y2 + 0.55], [r1 + 0.34, y2 + 0.92], [r1 + 0.46, y2 + 0.86]], 3), 32, m, g); turn('art', pf(r1 + 0.04, y2 + 0.60).band('leaf').thru([[r1 + 0.16, y2 + 1.10], [r1 + 0.46, y2 + 1.50], [r1 + 0.62, y2 + 1.44]], 3), 32, T(0, 0, 0, 0.2), g); made('marble', pf(r1 + 0.02, y2 + 0.9).thru([[r1 + 0.14, y2 + 1.4], [r1 + 0.44, y2 + 1.84]], 3), 24, m, g);
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU, sp = []; for (let k = 0; k <= 16; k++) { const t = k / 16, w = Math.PI * 0.5 - t * 2.1 * TAU, q = 0.34 * Math.pow(0.16, t); sp.push([Math.cos(a) * (1.70 - Math.cos(w) * q * 0.9), y2 + 1.55 + Math.sin(w) * q, Math.sin(a) * (1.70 - Math.cos(w) * q * 0.9)]); } pipe('gold', sp, 0.085, m, { segs: 26, radial: 5 }); }
  block('marble', 3.1, 0.34, 3.1, T(0, y2 + 2.02, 0), { tile: 9, r: 0.08 }); use(at('rparts/' + what + '.part'), T(0, y2 + 2.18, 0, 0, s));
}
for (const q of [-1, 1]) { column(q * 23.5, -23.5, 'victory', 0.92); column(q * 23.5, 23.5, 'trophy', 1.0); }

// ---- the legions' standards ---------------------------------------------------------------------------------------------------
function standard(x, z, ry, kind) {
  const m = xf(x, SAND, z, ry, 1, 0.02), T = (...a) => m.clone().multiply(xf(...a)), P = (a, b, c) => new THREE.Vector3(a, b, c).applyMatrix4(m).toArray();
  made('marble', pf(1.15, 0).l(1.15, 0.5).c(0.95, 0.72, 0.4, 3).l(0, 0.74), 18, m); pipe('walnut', [[0, 0.6, 0], [0, 12.2, 0]], 0.135, m, { segs: 1, radial: 8 }); for (const y of [1.6, 5.2]) made('gold', pf(0.13, y - 0.14).c(0.13, y + 0.14, 0.7, 5), 12, m);
  if (kind === 'eagle') {
    use(at('rparts/eagle.part'), T(0, 12.5, 0, 0, 1.35)); for (let i = 0; i < 3; i++) { const c = T(0, 10.9 - i * 1.55, 0.2, 0, 1, Math.PI / 2); made('gold', pf(0.66, -0.06).l(0.66, 0.03).c(0.58, 0.08, 0.4, 2).l(0.46, 0.06).l(0.42, 0.02).c(0, 0.20, 0.25, 4), 22, c); }
    geo('things', new THREE.TorusGeometry(0.62, 0.10, 6, 24), T(0, 6.35, 0.2), lump('gold')); stick('gold', 1.5, 0.12, 0.12, T(0, 7.15, 0.1));
  } else {
    const w = 1.62, h = 4.3, y1 = 11.3; pipe('gold', [[-w - 0.25, y1 + 0.12, 0.16], [w + 0.25, y1 + 0.12, 0.16]], 0.09, m, { segs: 1, radial: 7 }); for (const q of [-1, 1]) geo('things', new THREE.SphereGeometry(0.19, 10, 7), T(q * (w + 0.3), y1 + 0.12, 0.16), lump('gold')); made('gold', pf(0, 13.5).l(0.26, 12.75).l(0.12, 12.5).l(0.16, 12.2).l(0, 12.15), 6, m, { });
    const f = (u, v) => P((u - 0.5) * 2 * w, y1 - (1 - v) * h, 0.24 + 0.11 * Math.sin(u * 13 + v * 2.4) * (0.35 + 0.65 * (1 - v)) + 0.12 * (1 - v)); sheet('flag', f, 14, 7, 2 * w, h, { vert: true, uv: (u, v) => spot(kind, u, v) }); sheet('flag', (u, v) => { const p = f(u, 0); return [p[0], p[1] - (1 - v) * 0.34, p[2]]; }, 14, 1, 2 * w, 0.34, { vert: true, uv: (u, v) => [u * 0.18, V(BANDS.fringe[0] + 2 + (BANDS.fringe[1] - 4) * (1 - v))] });
  }
}
for (const q of [-1, 1]) { standard(q * 17.4, -32.0, q * 0.25, 'eagle'); standard(q * 20.6, -34.6, q * 0.2, q > 0 ? 'redflag' : 'purpleflag'); }

// ---- to the left the she-wolf, between two standards -------------------------------------------------------------------------------
{
  const x = -31, m = xf(x, SAND, 0, Math.PI / 2), T = (...a) => m.clone().multiply(xf(...a)); block('marble', 8.4, 0.7, 4.8, T(0, 0.35, 0), { tile: 9, r: 0.07 }); block('marble', 7.2, 3.0, 3.6, T(0, 2.2, 0), { tile: 9, r: 0.05 }); block('marble', 7.9, 0.55, 4.3, T(0, 3.95, 0), { tile: 9, r: 0.12 });
  painted('swag', [x + 1.82, SAND + 1.35, 3.3], [0, 0, -1], UP, 6.6, 1.65, 0, { vert: true, nu: 6 }); painted('egg', [x + 1.82, SAND + 3.22, 3.55], [0, 0, -1], UP, 7.1, 0.42, 0, { vert: true, nu: 6 }); use(at('rparts/wolf.part'), T(-0.1, 4.22, 0, 0, 1.08));
  standard(x + 0.4, 8.6, Math.PI / 2, 'redflag'); standard(x + 0.4, -8.6, Math.PI / 2, 'purpleflag');
}
// ---- to the right what the gladiators will take up: shields, helmets, spears, tridents, swords, a net ---------------------------------------
{
  const x = 29.5, m = xf(x, SAND, 0, -Math.PI / 2), T = (...a) => m.clone().multiply(xf(...a)), P = (a, b, c) => new THREE.Vector3(a, b, c).applyMatrix4(m).toArray(), W = 7.6;
  for (const q of [-1, 0, 1]) { stick('walnut', 0.55, 6.4, 0.55, T(q * W, 3.2, -0.6)); stick('walnut', 0.42, 0.42, 3.0, T(q * W, 0.21, 0.1)); lath('walnut', [[q * W, 0.4, 1.3], [q * W, 3.6, -0.4]], 0.34, 0.28, m, { segs: 1 }); } for (const [y, z, h, d] of [[6.35, -0.6, 0.35, 1.5], [3.4, -0.45, 0.32, 0.4], [1.1, -0.2, 0.3, 0.4]]) stick('walnut', 2 * W + 1.0, h, d, T(0, y, z));
  const scutum = (a, kind, lean, turn_) => { const n = T(a, 0.05, 1.05, turn_, 1, -lean), rr = 2.5, w = 1.5, h = 4.7, p = (u, v, k) => { const t = (u - 0.5) * w * 2 / rr; return new THREE.Vector3(Math.sin(t) * (rr + k), v * h, Math.cos(t) * (rr + k) - rr).applyMatrix4(n).toArray(); }; sheet('art', (u, v) => p(u, v, 0), 8, 1, 2 * w, h, { vert: true, uv: (u, v) => spot(kind, u, v) }); sheet('things', (u, v) => p(1 - u, v, -0.09), 8, 1, 2 * w, h, { vert: true, uv: (u, v) => of('walnut')(u * 2, v * 3) }); const e = []; for (let i = 0; i <= 8; i++) e.push([i / 8, 0]); for (let i = 1; i <= 2; i++) e.push([1, i / 2]); for (let i = 1; i <= 8; i++) e.push([1 - i / 8, 1]); e.push([0, 0.5]); pipe('gold', e.map(([u, v]) => { const t = (u - 0.5) * w * 2 / rr; return [Math.sin(t) * rr, v * h, Math.cos(t) * rr - rr]; }), 0.10, n, { segs: 40, radial: 5, closed: true }); geo('things', new THREE.SphereGeometry(0.62, 14, 6, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.55), n.clone().multiply(xf(0, h / 2, 0)), lump('gold')); };
  scutum(-5.4, 'scutum', 0.24, 0.10); scutum(5.2, 'bluescutum', 0.24, -0.12); scutum(-1.9, 'bluescutum', 0.22, -0.04);
  for (const [a, s, r] of [[-6.2, 1.25, 0.2], [-2.4, 1.2, -0.15], [2.4, 1.25, 0.1], [6.1, 1.2, -0.25]]) use(at('rparts/helmet-far.part'), T(a, 6.52, -0.55, r, s));
  for (const [a, b, tip] of [[1.0, 0.6, 'spear'], [1.75, 1.05, 'trident'], [2.45, 2.2, 'spear'], [-3.7, -3.4, 'trident'], [7.0, 6.9, 'spear']]) {
    const lo = [a, 0.02, 1.5], hi = [b, 9.6, -0.95], d = new THREE.Vector3(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), n = m.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(...hi), q, new THREE.Vector3(1, 1, 1))); pipe('walnut', [lo, hi], 0.095, m, { segs: 1, radial: 6 });
    if (tip === 'spear') { geo('things', new THREE.ConeGeometry(0.24, 1.3, 4).scale(1, 1, 0.3), n.clone().multiply(xf(0, 0.75, 0)), lump('iron')); made('iron', pf(0.13, -0.5).l(0.15, 0.15).l(0, 0.2), 8, n); } else { made('iron', pf(0.13, -0.5).l(0.15, 0.1).l(0, 0.12), 8, n); pipe('iron', [[-0.55, 1.1, 0], [-0.50, 0.35, 0], [0, 0.10, 0], [0.50, 0.35, 0], [0.55, 1.1, 0]], 0.075, n, { segs: 14, radial: 6 }); pipe('iron', [[0, 0, 0], [0, 1.25, 0]], 0.075, n, { segs: 1, radial: 6 }); for (const k of [-0.55, 0, 0.55]) geo('things', new THREE.ConeGeometry(0.14, 0.42, 4).scale(1, 1, 0.5), n.clone().multiply(xf(k, k ? 1.24 : 1.40, 0)), lump('iron')); }
  }
  for (let i = 0; i < 4; i++) { const a = 3.1 + i * 0.95, n = T(a, 3.15, -0.12, 0, 1, 0.03, 0.02 * (i % 2 ? 1 : -1)); stick('silver', 0.26, 2.0, 0.06, n.clone().multiply(xf(0, -1.55, 0)), { r: 0.025 }); stick('gold', 0.72, 0.13, 0.2, n.clone().multiply(xf(0, -0.52, 0))); pipe('leather', [[0, -0.5, 0], [0, 0.05, 0]], 0.085, n, { segs: 1, radial: 7 }); geo('things', new THREE.SphereGeometry(0.15, 9, 6), n.clone().multiply(xf(0, 0.12, 0)), lump('gold')); }
  { const a = -4.35, net = (u, v) => P(a + (u - 0.5) * (1.7 - 0.7 * v) + 0.05 * Math.sin(v * 9), 3.25 - (1 - v) * 2.7 + 0.25 * Math.sin(u * 3.1) * (1 - v), -0.05 + 0.18 * Math.sin(u * 7 + v * 3)); for (let i = 0; i <= 8; i++) for (const q of [0, 1]) { const pts = []; for (let k = 0; k <= 5; k++) { const v = k / 5, u = i / 8 + (q ? 1 : -1) * v * 0.6; if (u >= 0 && u <= 1) pts.push(net(u, v)); } if (pts.length > 2) pipe('linen', pts, 0.026, null, { segs: 5, radial: 3, tint: [0.70, 0.55, 0.36] }); } }
  // a bench before it, a bucket of sand
  for (const q of [-1, 1]) stick('marble', 0.5, 1.4, 1.3, T(q * 2.3, 0.7, 4.6)); stick('marble', 6.0, 0.34, 1.6, T(0, 1.57, 4.6)); use(at('rparts/helmet-far.part'), T(-1.6, 1.74, 4.6, 0.6, 1.05)); stick('red', 1.9, 0.16, 1.3, T(1.3, 1.82, 4.6, 0.1), { r: 0.06 });
}
// ---- behind the players an altar with its fire, a lion on each side -------------------------------------------------------------------------
{
  const z = 30.5, m = xf(0, SAND, z, Math.PI), T = (...a) => m.clone().multiply(xf(...a)); block('marble', 6.0, 0.6, 5.0, T(0, 0.3, 0), { tile: 9, r: 0.07 }); block('marble', 4.4, 3.4, 3.4, T(0, 2.3, 0), { tile: 9, r: 0.05 }); block('marble', 5.1, 0.5, 4.0, T(0, 4.25, 0), { tile: 9, r: 0.12 });
  painted('swag', [2.12, SAND + 1.45, z - 1.72], [-1, 0, 0], UP, 4.24, 2.12, 0, { vert: true, nu: 4 }); painted('egg', [2.18, SAND + 3.58, z - 1.72], [-1, 0, 0], UP, 4.36, 0.40, 0, { vert: true, nu: 4 }); for (const q of [-1, 1]) made('marble', pf(0.42, -2.0).l(0.42, 2.0), 12, T(q * 2.1, 4.85, 0, 0, 1, Math.PI / 2));
  made('bronze', pf(0.7, 4.5).l(0.6, 4.6).thru([[0.9, 4.75], [1.35, 5.15]], 3).l(1.5, 5.2).l(1.45, 5.34).l(1.2, 5.3).l(0, 5.0), 24, m); embers(m, 1.0, 5.22, 12); fires.push({ at: [0, SAND + 5.2, z], w: 2.0, h: 2.8, n: 3, round: true }); burn(0, SAND + 6.4, z, 0.55, [92, 35, 9.5], true);
  for (const q of [-1, 1]) { const n = xf(q * 10.4, SAND, z + 1.0, Math.PI), N = (...a) => n.clone().multiply(xf(...a)); block('marble', 4.4, 0.5, 7.4, N(0, 0.25, 0), { tile: 9, r: 0.06 }); block('porph', 3.8, 1.5, 6.8, N(0, 1.25, 0), { tile: 6, r: 0.05 }); block('marble', 4.2, 0.4, 7.2, N(0, 2.2, 0), { tile: 9, r: 0.10 }); use(at('rparts/lion.part'), N(0, 2.4, -0.1, 0, 1.12)); }
}

// ---- the table: porphyry let with other stones and gilt bronze, on four winged lions ----------------------------------------------------------
part('table');
{
  quarters('table', AT - 0.10, TOP, TABLE, 4.9, { k: 1.6 }); const E = oct(AT, true), P = FLOORP(TOP), e = { vert: true, every: 1.6 };
  sweep('things', E, true, pf(0, -0.14).c(0.03, -0.05, 0.3, 3).c(-0.10, 0, 0.5, 4), P, Object.assign({ uv: (s, r) => of('gold')(s * 0.4, r.d) }, e)); sweep('art', E, true, pf(-0.10, -0.62).band('gold').l(-0.02, -0.58).band('laurel').l(-0.02, -0.18).band('gold').l(0, -0.14), P, e);
  sweep('art', E, true, pf(-0.62, -1.02).band('bead').c(-0.52, -0.92, 0.4, 3).band('egg').c(-0.10, -0.62, 0.28, 5), P, e); sweep('porph', E, true, pf(-1.5, -1.10).l(-0.70, -1.10).l(-0.62, -1.02), P, Object.assign({ tile: 6 }, e));
  flat('things', outline(oct(AT - 1.5)), [0, TOP - 1.10, 0], [1, 0, 0], [0, 0, 1], { vert: true, uv: () => of('soot')(0.5, 0.5) });
  // the step it stands on, the pillar in the middle, the lions
  sweep('marble', oct(8.7, true), true, pf(0, 0).l(0, 0.16).c(-0.10, 0.26, 0.4, 3).l(-0.16, 0.30).c(-0.26, 0.42, 0.4, 3).l(-7.6, 0.42), FLOORP(FL), Object.assign({ k: 0.6 }, MB));
  turn('art', pf(2.55, 0.42).band('leaf').c(2.35, 0.86, -0.2, 4).band('swag').l(2.30, 2.36).band('egg').c(2.75, 2.86, 0.2, 4), 48, xf(0, FL, 0)); made('porphyry', pf(2.75, 2.86).l(3.1, 3.02).l(3.1, 3.10), 32, xf(0, FL, 0));
}
for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; use(at('rparts/griffin.part'), xf(Math.sin(a) * 6.2, FL + 0.42, Math.cos(a) * 6.2, a, 0.785)); }
cbox('ghost', 9.9, 0.44, 9.9, [0, TOP + 0.22, 0], { skip: 'u', vert: true });    // the board, which the game draws itself
part('');
// small things on it, out of the way of the pieces
part('ontable');
{ // near on the left a purse, and gold and silver coins that have run out of it
  const m = xf(-6.75, TOP, 6.35, 0.6, 1.0), T = (...a) => m.clone().multiply(xf(...a)), r = rng(5), head = (c, f) => { made(f, pf(0.215, 0).c(0.215, 0.045, 0.5, 3).l(0.185, 0.042).l(0.175, 0.034).l(0, 0.034), 16, c); geo('things', new THREE.SphereGeometry(0.085, 7, 5).scale(0.85, 0.35, 1.15), c.clone().multiply(xf(0.01, 0.034, 0)), lump(f)); };
  const bag = [[0, 0, 0], [0.30, 0, 0], [0.44, 0.06, 0.01], [0.53, 0.19, 0.02], [0.53, 0.35, 0.03], [0.45, 0.50, 0.05], [0.31, 0.63, 0.10], [0.17, 0.73, 0.17], [0.125, 0.79, 0.10], [0.17, 0.85, 0.15], [0.25, 0.94, 0.22], [0.28, 1.01, 0.25], [0.25, 1.00, 0.24], [0.15, 0.90, 0.2], [0.03, 0.82, 0]];
  sheet('things', (u, v) => { const [q, y, f] = bag[Math.round(v * 14)], a = -u * TAU, e = q * (1 + f * Math.cos(a * 9 + y * 2) + 0.05 * Math.sin(a * 2 + 1)); return new THREE.Vector3(-0.46 + Math.cos(a) * e + 0.16 * y * y, y * 0.92, -0.10 + Math.sin(a) * e).applyMatrix4(m).toArray(); }, 40, 14, 1, 1, { vert: true, uv: (u, v) => of('leather')(u * 2, v), tint: [1.15, 0.95, 0.80] });
  geo('things', new THREE.TorusGeometry(0.145, 0.032, 6, 18).rotateX(Math.PI / 2), T(-0.36, 0.725, -0.10), lump('gold')); for (const [x, z] of [[0.02, 0.22], [-0.10, 0.27]]) { pipe('gold', [[-0.32, 0.72, 0.05], [-0.24 + x, 0.62, 0.20 + z * 0.4], [-0.10 + x, 0.30, 0.30 + z], [0.02 + x, 0.05, 0.40 + z]], 0.018, m, { segs: 9, radial: 5 }); geo('things', new THREE.SphereGeometry(0.05, 7, 5), T(0.02 + x, 0.05, 0.40 + z), lump('gold')); }
  for (let i = 0; i < 6; i++) head(T(0.62 + 0.03 * r(), i * 0.046, -0.50 + 0.03 * r(), r() * 6), 'gold'); for (let i = 0; i < 3; i++) head(T(0.96 + 0.03 * r(), i * 0.046, -0.16 + 0.03 * r(), r() * 6), 'silver'); for (const [x, z, f] of [[0.46, 0.18, 'gold'], [0.80, 0.34, 'silver'], [0.34, 0.60, 'gold'], [0.92, 0.72, 'gold'], [0.0, 0.62, 'silver']]) head(T(x, 0, z, r() * 6), f); head(T(0.60, 0.06, 0.52, 0.4, 1, 0.24, 0.10), 'gold');
}
{ // near on the right the winner's wreath, laurel in gold
  const m = xf(6.75, TOP, 6.3, 0.5, 1.0), r = rng(3), rr = 0.74; pipe('gold', Array.from({ length: 13 }, (_, i) => { const a = 0.22 + i / 12 * (TAU - 0.44); return [Math.sin(a) * rr, 0.10 + 0.02 * Math.sin(a * 3), Math.cos(a) * rr]; }), 0.035, m, { segs: 36, radial: 5 });
  const L1 = (a, side, len, up) => { const c = [Math.sin(a) * rr, 0.10, Math.cos(a) * rr], t = a < Math.PI ? 1 : -1, d = [Math.cos(a) * t, 0, -Math.sin(a) * t], o = [Math.sin(a) * side, 0, Math.cos(a) * side], dir = [d[0] * 0.80 + o[0] * 0.55, up, d[2] * 0.80 + o[2] * 0.55], n = new THREE.Vector3(...dir).normalize(), s = new THREE.Vector3(0, 1, 0).cross(n).normalize(), q = of('gold'), g = 0.86 + 0.22 * r(); for (const w of [-1, 1]) sheet('things', (u, v) => { const k = (u - 0.5) * 0.15 * Math.sin(Math.PI * Math.pow(v, 0.72)) * 1.0; return new THREE.Vector3(c[0] + n.x * len * v + s.x * k, c[1] + n.y * len * v + 0.045 * Math.sin(v * 2.6) - 0.10 * Math.abs(u - 0.5) + w * 0.003, c[2] + n.z * len * v + s.z * k).applyMatrix4(m).toArray(); }, 2, 4, 1, 1, { vert: true, flip: w > 0, uv: (u, v) => q(u, v), tint: [g, g, g * 0.9] }); };
  for (let i = 0; i < 17; i++) { const a = 0.24 + i / 16 * (Math.PI - 0.42); for (const t of [a, TAU - a]) { L1(t, 1, 0.33, 0.12 + 0.2 * r()); L1(t + 0.05, -1, 0.30, 0.10 + 0.2 * r()); if (i % 2) L1(t, 0.1, 0.30, 0.55); } if (i % 4 === 2) for (const t of [a, TAU - a]) geo('things', new THREE.SphereGeometry(0.045, 7, 5), m.clone().multiply(xf(Math.sin(t) * (rr + 0.12), 0.16, Math.cos(t) * (rr + 0.12))), lump('gold')); }
  sheet('cloth', (u, v) => new THREE.Vector3((u - 0.5) * 0.16 + 0.10 * Math.sin(v * 5), 0.06 + 0.03 * Math.sin(v * 9), rr + 0.02 + v * 0.62).applyMatrix4(m).toArray(), 2, 8, 1, 1, { vert: true, uv: (u, v) => of('linen')(u * 0.3, v), tint: [0.72, 0.055, 0.06] }); sheet('cloth', (u, v) => new THREE.Vector3((u - 0.5) * 0.16 - 0.28 * v, 0.06 + 0.03 * Math.sin(v * 7 + 1), rr + 0.02 + v * 0.50).applyMatrix4(m).toArray(), 2, 8, 1, 1, { vert: true, uv: (u, v) => of('linen')(u * 0.3, v), tint: [0.72, 0.055, 0.06] });
}
{ // far on the right a silver cup on a foot, heaped with grapes
  const x = 6.65, z = -6.25, r = rng(31), b = xf(x, TOP, z, 0.4, 1.0); made('silver', pf(0.48, 0).l(0.48, 0.05).c(0.16, 0.16, -0.3, 4).l(0.12, 0.36).c(0.12, 0.48, 0.5, 3).l(0.11, 0.52).thru([[0.50, 0.62], [0.88, 0.80], [1.02, 1.04]], 4).l(1.08, 1.08).l(1.02, 1.10).thru([[0.78, 0.86], [0, 0.72]], 3), 32, b); made('gold', pf(1.03, 1.02).c(1.075, 1.10, 0.4, 3), 32, b); turn('art', pf(0.60, 0.655).band('leaf').thru([[0.86, 0.79], [0.985, 0.98]], 3), 32, b, { tint: [0.95, 0.95, 1.0] });
  for (let i = 0; i < 74; i++) { const t = i / 74, a = i * 2.39996, d = 0.80 * Math.sqrt(1 - t * 0.86) * Math.sqrt(0.25 + 0.75 * r()), y = 0.98 + 0.50 * t + 0.08 * r(); geo('things', new THREE.SphereGeometry(0.125, 8, 6), b.clone().multiply(xf(Math.cos(a) * d, y, Math.sin(a) * d)), lump('grape', i % 5 ? [1.5 + r() * 0.6, 1.0, 1.4] : [2.4, 0.9, 1.0])); }
  for (let i = 0; i < 12; i++) { const t = i / 12, a = 0.9 + 0.35 * r(); geo('things', new THREE.SphereGeometry(0.120, 8, 6), b.clone().multiply(xf(Math.cos(a) * (0.92 + 0.20 * Math.sin(t * 3)) + 0.12 * (r() - 0.5), 1.06 - t * 0.62, Math.sin(a) * (0.92 + 0.20 * Math.sin(t * 3)) + 0.12 * (r() - 0.5))), lump('grape', [1.5 + r() * 0.6, 1.0, 1.4])); } pipe('bark', [[0, 1.45, 0], [0.1, 1.66, 0.05], [0.28, 1.74, 0.12]], 0.035, b, { segs: 5, radial: 5 });
}
use(at('rparts/helmet.part'), xf(-6.55, TOP, -6.2, 0.75, 0.80));                   // and far on the left a gladiator's helmet
part('');

// ---- petals, thrown from the seats -----------------------------------------------------------------------------------------------------------
{
  const r = rng(77), q = of('linen'), petal = (x, y, z, s) => { const a = r() * TAU, c = Math.cos(a), n = Math.sin(a), t = r() < 0.72 ? [0.62 + 0.25 * r(), 0.05, 0.075] : [0.95, 0.52 + 0.2 * r(), 0.56]; sheet('cloth', (u, v) => { const k = (u - 0.5) * s * (0.75 + 0.5 * Math.sin(v * 2.8)), l = (v - 0.5) * s * 1.15; return [x + c * k - n * l, y + 0.03 + s * 0.55 * ((u - 0.5) ** 2 + (v - 0.5) ** 2), z + n * k + c * l]; }, 2, 1, 1, 1, { vert: true, tint: t, uv: () => q(0.3, 0.3), side: 'ground' }); };
  for (let i = 0; i < 260; i++) { const a = r() * TAU, d = 5.5 + 11.6 * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.max(Math.abs(x), Math.abs(z), (Math.abs(x) + Math.abs(z)) * 0.7071) < 16.9 && Math.hypot(x, z) > 9.4) petal(x, FL, z, 0.20 + 0.10 * r()); }
  for (let i = 0; i < 220; i++) { const x = (r() - 0.5) * 17, z = -23 - 40 * r() * r(); petal(x, SAND, z, 0.24 + 0.12 * r()); }
}

// ---- for the game -------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('rs/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`rs/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 82, wide: 1280 }); two('art', 'n', { tile: 1, q: 76, wide: 768 }); two('art', 'r', { tile: 1, q: 74, wide: 768 });
colour('marble', { tile: 1, sharp: 8, q: 80, wide: 512 }); two('marble', 'n', { tile: 1, sharp: 8, q: 68, wide: 512 }); two('marble', 'r', { tile: 1, q: 74, wide: 256 });
colour('porph', { tile: 1, sharp: 8, q: 82, wide: 512 }); two('porph', 'r', { tile: 1, q: 74, wide: 256 });
colour('floor', { sharp: 8, q: 82, wide: 1536 }); two('floor', 'n', { q: 70, wide: 512 }); two('floor', 'r', { q: 76, wide: 768 });
colour('table', { sharp: 8, q: 86 }); two('table', 'r', { q: 78, wide: 768 });
colour('sand', { tile: 1, sharp: 8, q: 76, wide: 512 }); two('sand', 'n', { tile: 1, sharp: 8, q: 74 }); two('sand', 'r', { tile: 1, q: 70, wide: 256 });
colour('things', { q: 82 }); two('things', 'n', { q: 72 }); two('things', 'r', { q: 78 });
const GAIN = 1.0;
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 86 }], ['front-c', 'colour', { sharp: 4, q: 82 }], ['side-c', 'colour', { sharp: 4, q: 80 }], ['near-c', 'colour', { sharp: 4, q: 82 }], ['sails-c', 'colour', { sharp: 4, q: 82 }], ['cover-r', 'two', { q: 84 }], ['cover2-r', 'two', { q: 84 }]]) pics[n] = Object.assign({ file: at('rview/' + n + '.png'), kind }, o);
// the ring of seats, as ./roma/far.py builds it: how far beyond the arena's edge, and how high
const M = 5.6, G0 = SAND + 0.06, RING = [0, -62 * M, 70 * M, 115 * M], bowl = [[88, G0], [150, G0], [260, G0], [0, SAND, 1], [0, SAND + 3.2 * M, 1], [5 * M, SAND + 5.9 * M, 1], [17.9 * M, SAND + 12.2 * M, 1], [20 * M, SAND + 15.4 * M, 1], [30.7 * M, SAND + 21.3 * M, 1], [32.4 * M, SAND + 25.4 * M, 1], [38.5 * M, SAND + 28.9 * M, 1], [39.2 * M, SAND + 36 * M, 1], [42 * M, SAND + 62 * M, 1]];
const SAILS = FAR.sails.f.slice(2).map((h) => [560, 5.5 + 560 * Math.tan(h * Math.PI / 180)]);
const layer = (n, a, k, o) => Object.assign({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp }, o);
module.exports = {
  lights, pivots, split: 400, whole: ['table', 'floor', 'ember', 'sand', 'cloth'],
  pack: {
    flames, fires, simplify: { parts: { ontable: 0.003 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-90, SAND, -90], [90, 60, 90]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, bounds: { r: 16, y0: -4, y1: 13.5, tableR: AT + 0.9, tableY: TOP, solid: [[-8.0, -1, 5.3, -5.7, 0.5, 7.6], [5.7, -1, 5.3, 7.9, 0.4, 7.6], [5.5, -1, -7.4, 7.9, 1.5, -5.1], [-7.5, -1, -7.2, -5.6, 1.6, -5.2]] },
      outdoor: true, vista: true, haze: 0.0004, fog: '#7a4a3c', fogDensity: 0, hemi: ['#e8b090', '#5a3a2a'], lights: { hemi: 0.75, chand: 0, color: '#ffb274', fire: 1 }, glow: 1.0,
      key: { from: KEY, color: '#ffd0a0', power: 3.9 },
    },
    far: { eye: [0, 5.5, 0], sun: [0, 0.05, -1], low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [0, 0, 0], sheets: [layer('front', 'cover-r', 0, { on: bowl, oval: RING }), layer('side', 'cover-r', 1, { on: bowl, oval: RING }), layer('side', 'cover-r', 1, { f: [-62, -180, ...FAR.side.f.slice(2)], on: bowl, oval: RING }), layer('near', 'cover2-r', 0, { on: [[362, SAND - 8], [362, SAND + 38]] }), layer('sails', 'cover2-r', 1, { on: SAILS }), layer('sails', 'cover2-r', 1, { f: [-30, -180, ...FAR.sails.f.slice(2)], on: SAILS })] },
    birds: [{ from: [60, 46, -210], go: [-6.5, 0.1, -0.8], span: 240, n: 9, size: 1.0, tint: [0.10, 0.06, 0.07] }], moves,
  },
};
