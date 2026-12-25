'use strict';
// The Grand Cocoa Salon: a Regency drawing room at night. Crimson silk between mahogany pilasters, a
// marble fireplace under a carved mirror, books, champions' portraits, three tall windows on a moonlit
// garden, and a chocolate knight under a glass dome beside the table.
// ../layout.js reads this; WORK lies in the folder that holds parts/, orn/, tex/ and trim/ (../README.md).
const path = require('path');
const L = require('../shapes.js');
const { THREE, K, TAU, add3, cross, nrm, rng, mat, part, mesh, geo, xf, use, sheet, plane, flat, outline, pf, sweep, turn, block, cbox, FLOORP, rect, circle, arch } = L;
const at = (f) => path.join(L.work, '..', f);
L.trims(at('trim/trim.json'));
const FL = -4.6, CE = 17.4, HX = 20, HZ = 19, TOP = -0.46, R = rng(11);
const BZ = -HZ + 1.8, BW = 6.2;                    // the chimney breast: its face, half its width
const lights = [], flames = [], steam = [], pivots = {};
L.sides((x, y, z) => (z < -HZ + 3.4 ? 'n' : z > HZ - 3.2 ? 's' : x > HX - 3.2 ? 'e' : x < -HX + 3.2 ? 'w' : y > CE - 3 ? 'top' : ''));

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const WOOD = [0.100, 0.0335, 0.0150], CREAM = [0.64, 0.57, 0.46], WHITE = [0.70, 0.66, 0.59], GOLD = [0.93, 0.635, 0.26], COCOA = [0.088, 0.0335, 0.0165];
const trimmed = (o) => Object.assign({ n: 'trim-n', r: 'trim-r', rk: 'shade' }, o), carved = (o) => Object.assign({ n: 'orn-n', r: 'orn-r', rk: 'shade' }, o);
const DRAWN = {
  wood: [WOOD, { c: 'wood-c', n: 'wood-n', r: 'wood-r', gloss: 1.05, coat: 0.26 }],
  woodtrim: [WOOD, trimmed({ tint: WOOD, rough: 0.38, gloss: 1.1, coat: 0.3 })],
  silk: [[0.147, 0.0183, 0.0214], { c: 'damask-c', n: 'damask-n', r: 'damask-r', sheen: [0.10, 0.034, 0.03], gloss: 1.5, most: 5.5 }],
  gilt: [[0.55, 0.37, 0.14], trimmed({ tint: GOLD, rough: 0.40, metal: 0.95 })],
  carving: [[0.55, 0.37, 0.14], carved({ tint: GOLD, rough: 0.40, metal: 0.95 })],
  plaster: [CREAM, trimmed({ tint: CREAM, rough: 0.85, gloss: 0.5 })],
  stucco: [CREAM, carved({ tint: CREAM, rough: 0.85, gloss: 0.5 })],
  marble: [[0.66, 0.62, 0.56], { c: 'marble-c', r: 'marble-r', gloss: 1.2 }],
  marbletrim: [WHITE, trimmed({ tint: WHITE, rough: 0.30, gloss: 1.2 })],
  sculpture: [WHITE, carved({ tint: WHITE, rough: 0.30, gloss: 1.2, most: 4.5 })],
  darkmarble: [[0.046, 0.030, 0.024], { c: 'darkmarble-c', rough: 0.15, gloss: 1.4 }],
  brick: [[0.060, 0.034, 0.026], { c: 'brick-c', n: 'brick-n', rough: 0.9, gloss: 0.4 }],
  parquet: [[0.200, 0.100, 0.044], { c: 'parquet-c', n: 'parquet-n', r: 'parquet-r', gloss: 1.1 }],
  rug: [[0.115, 0.076, 0.042], { c: 'rug-c', rough: 0.95, gloss: 0.4, sheen: [0.10, 0.09, 0.08] }],
  fringe: [[0.50, 0.40, 0.25], { tint: [0.50, 0.40, 0.25], rough: 0.9, gloss: 0.4 }],
  book: [[0.219, 0.129, 0.070], { c: 'books-c', n: 'books-n', r: 'books-r', gloss: 1.1 }],
  chair: [[0.114, 0.039, 0.017], { c: 'chair-c', n: 'chair-n', r: 'chair-r', gloss: 1.15 }],
  velvet: [[0.165, 0.012, 0.024], { c: 'velvet-c', n: 'velvet-n', rough: 0.85, gloss: 0.6, sheen: [0.42, 0.03, 0.05] }, { sheet: true }],
  canvas: [[0.12, 0.09, 0.06], { c: 'paint', rough: 0.36, gloss: 0.9 }],
china: [[0.55, 0.50, 0.46], { c: 'china-c', rough: 0.12, gloss: 1.3 }],
  veneer: [[0.232, 0.069, 0.020], { c: 'veneer-c', r: 'veneer-r', gloss: 1.35, coat: 0.7, top: 1 }],
  sweet: [[0.16, 0.10, 0.07], { c: 'sweets-c', n: 'sweets-n', r: 'sweets-r', gloss: 1.3 }],
  truffle: [COCOA, { tint: COCOA, rough: 0.33, gloss: 1.5, coat: 0.25 }],
  petal: [[0.70, 0.36, 0.30], { rough: 0.6, gloss: 0.5, thin: 0.6, sheen: [0.10, 0.06, 0.05] }, { sheet: true }],
wax: [[0.85, 0.77, 0.62], { tint: [0.88, 0.78, 0.60], rough: 0.38, most: 6 }],
  iron: [[0.03, 0.03, 0.03], { tint: [0.035, 0.032, 0.030], rough: 0.5, metal: 0.4 }],
  steel: [[0.03, 0.03, 0.05], { tint: [0.030, 0.034, 0.055], rough: 0.25, metal: 0.6 }],
  silver: [[0.60, 0.59, 0.56], { tint: [0.90, 0.87, 0.82], rough: 0.17, metal: 1, open: 0.4 }],
  mirror: [[0.35, 0.33, 0.30], { tint: [0.93, 0.92, 0.90], rough: 0.02, metal: 1, point: 0, open: 1 }],
  ember: [[0.08, 0.035, 0.018], { c: 'wood-c', n: 'wood-n', tint: [0.55, 0.45, 0.42], rough: 0.95, gloss: 0.3, glow: [3.4, 0.80, 0.09], most: 6 }],
  crystal: [[0.6, 0.6, 0.6], { kind: 'crystal' }, { clear: true }],
  pane: [[0.1, 0.1, 0.1], { kind: 'pane' }, { clear: true }],
  dome: [[0.1, 0.1, 0.1], { kind: 'pane', glow: [1.7, 1.7, 1.7] }, { clear: true }],
  garden: [[0.02, 0.03, 0.05], { kind: 'view', c: 'garden-c', glow: [0.58, 0.58, 0.61] }, { clear: true }],
  ghost: [[0.14, 0.07, 0.035], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const ORN = { gilt: { orn: 'carving' }, plaster: { orn: 'stucco' }, marble: { orn: 'sculpture' } };
const orn = (name, mx, as) => use(at('orn/' + name + '.part'), mx, { mats: ORN[as || 'gilt'] });
const sweets = (name, mx, tint) => use(at('parts/' + name + '.part'), mx, { tint });
const DOT = { uv: [0.4, 0.83], uvk: 0 }, SOFT = { uv: [0.3, 0.806], uvk: 0.05 };   // plain gilt: one spot, or a small patch, of the trims
const flatR = (m) => m.clone().multiply(xf(0, 0, 0, 0, 1, Math.PI / 2));           // turned parts that grow out of a wall

// ---- lights -------------------------------------------------------------------------------------------
const CANDLE = [1, 0.69, 0.40];
function candle(x, y, z, h, power) {
  turn('wax', pf(0.088, 0).l(0.086, h * 0.6).l(0.084, h - 0.03).l(0.06, h).l(0, h - 0.03), 8, xf(x, y, z));
  flames.push([x, y + h + 0.17, z, L.inPart()]);
  lights.push([0, x, y + h + 0.17, z, 0.085, ...CANDLE.map((c) => c * (power || 1) * 165), 0, 0, 0, 0, 0, 0]);
}
const PAN = (m) => turn('gilt', pf(0.05, -0.12).l(0.12, -0.04).l(0.07, 0.02).band('bead').c(0.27, 0.11, -0.2, 2).band().l(0.12, 0.09).l(0.11, 0.24).l(0, 0.24), 10, m);   // what a candle stands in
const lamp = (o, e1, e2, c, fire) => lights.push([1, ...o, 0, ...c, ...e1, ...e2, fire ? 1 : 0]);

// ---- walls: u along, v up, n into the room ---------------------------------------------------------------
const walls = {
  N: { O: [0, FL, -HZ], U: [1, 0, 0], V: [0, 1, 0], N: [0, 0, 1], w: 2 * HX }, E: { O: [HX, FL, 0], U: [0, 0, 1], V: [0, 1, 0], N: [-1, 0, 0], w: 2 * HZ },
  S: { O: [0, FL, HZ], U: [-1, 0, 0], V: [0, 1, 0], N: [0, 0, -1], w: 2 * HX }, W: { O: [-HX, FL, 0], U: [0, 0, -1], V: [0, 1, 0], N: [1, 0, 0], w: 2 * HZ },
};
const P3 = (w, u, v, n) => add3(add3(add3(w.O, w.U, u), w.V, v), w.N, n || 0);
const off = (w, n) => ({ O: P3(w, 0, 0, n || 0), U: w.U, V: w.V, N: w.N, w: w.w });
const wm = (w, u, v, n, s) => { const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...w.U), new THREE.Vector3(...w.V), new THREE.Vector3(...w.N)); m.setPosition(...P3(w, u, v, n)); return s ? m.multiply(xf(0, 0, 0, 0, s)) : m; };
const floorAt = (w, u, n) => { const p = P3(w, u, 0, n); return [p[0], p[2]]; };
const V = { vert: true }, WV = { vert: true, tile: 6 };
// a moulding along a wall, and one that steps out round something `d` deep
const runOn = (m, w, u0, u1, y, P, o) => sweep(m, [floorAt(w, u0, 0), floorAt(w, u1, 0)], false, P, FLOORP(w.O[1] + y), o || (m === 'wood' ? WV : V));
const wrap = (m, w, u0, u1, d, y, P, o) => sweep(m, [floorAt(w, u0, 0), floorAt(w, u0, d), floorAt(w, u1, d), floorAt(w, u1, 0)], false, P, FLOORP(w.O[1] + y), o || (m === 'wood' ? WV : V));
// frames are traced from the opening outwards: how far in from the outer edge, how far off the wall
const frame = (m, w, u0, v0, u1, v1, P, n, o) => sweep(m, rect(u0, v0, u1, v1), true, P, off(w, n), o || (m === 'wood' ? WV : V));
const SKIRT = pf(0, 0).l(0.34, 0).l(0.34, 0.95).c(0.26, 1.06, 0.3, 3).l(0.26, 1.12).s(0.1, 1.4, 0.22, 3).l(0.1, 1.46).l(0, 1.5);
const RAIL = pf(0.04, -0.34).c(0.12, -0.2, -0.25, 3).l(0.16, -0.18).l(0.16, -0.12).c(0.34, 0.06, 0.28, 3).l(0.38, 0.06).c(0.38, 0.2, 0.42, 3).l(0.3, 0.2).c(0.1, 0.34, -0.25, 3).l(0, 0.36);
const RAILBEAD = pf(0.39, 0.05).band('bead').c(0.39, 0.21, 0.5, 4);
const FIELD = pf(0.62, 0.02).l(0.3, 0.09).l(0.3, 0.05).c(0.16, 0.18, -0.3, 3).c(0.04, 0.1, 0.4, 3).l(0, 0.0);
const LINE = pf(0.06, 0.10).band('bead').c(-0.06, 0.10, 0.5, 4);
const ROPE = pf(0.20, 0.0).band('rope').c(0.0, 0.0, 0.5, 5);
const ARCHI = pf(0, 0).l(0, 0.20).c(-0.14, 0.20, 0.5, 4).l(-0.14, 0.14).l(-0.55, 0.20).c(-0.78, 0.40, 0.3, 4).c(-1.02, 0.26, 0.4, 4).l(-1.06, 0);   // round an opening, growing outward

// a big box against a wall: its middle, and how far it stands off; skip: f(ront) l r t(op) u(nderside)
function wbox(m, w, u, v, n, W, H, D, o) {
  o = o || {}; const S = o.skip || '', put = (f, ...q) => { if (!S.includes(f)) plane(m, ...q, o); }, back = w.N.map((x) => -x), a = u - W / 2, b = v - H / 2;
  put('f', P3(w, a, b, n + D), w.U, w.V, W, H); put('l', P3(w, a, b, n), w.N, w.V, D, H); put('r', P3(w, a + W, b, n + D), back, w.V, D, H); put('t', P3(w, a, b + H, n + D), w.U, back, W, D); put('u', P3(w, a, b, n), w.U, w.N, W, D);
}
// running ornament on a flat strip, its light in the light picture
const strip = (m, w, band, u0, u1, v0, v1, n, k) => sheet(m, (s, t) => P3(w, u0 + (u1 - u0) * s, v0 + (v1 - v0) * t, n), k === 0 ? 8 : 1, 1, u1 - u0, v1 - v0, { uv: (s, t) => L.trimUV({ band, v: t, h: v1 - v0 }, s * (u1 - u0), u1 - u0), k: k || 1, vert: k === 0 });   // k 0: its light at the corners

// one raised panel with a gilt bead inside its frame
function panel(w, u0, v0, u1, v1, n) {
  frame('wood', w, u0, v0, u1, v1, FIELD, (n || 0) + 0.004);
  plane('wood', P3(w, u0 + 0.6, v0 + 0.6, (n || 0) + 0.024), w.U, w.V, u1 - u0 - 1.2, v1 - v0 - 1.2, { tile: 6, u0: R(), v0: R(), rot: v1 - v0 > (u1 - u0) * 0.7, k: 0.8 });
  frame('gilt', w, u0 + 0.27, v0 + 0.27, u1 - 0.27, v1 - 0.27, LINE, (n || 0) + 0.004);
}
function dado(w, u0, u1, n) {      // the lower wall between two openings
  const W = u1 - u0, gap = 0.55, pw = (W - gap * (n + 1)) / n;
  plane('wood', P3(w, u0, 1.3, 0), w.U, w.V, W, 4.0, { tile: 6, rot: true, k: 0.8 });
  for (let i = 0; i < n; i++) { const a = u0 + gap + i * (pw + gap); panel(w, a, 1.95, a + pw, 4.65); }
  runOn('wood', w, u0, u1, 0, SKIRT); runOn('wood', w, u0, u1, 5.3, RAIL); runOn('gilt', w, u0, u1, 5.3, RAILBEAD);
}
function silk(w, u0, u1, holes, y0) {      // and the upper
  const s = outline(rect(u0, y0 === undefined ? 5.6 : y0, u1, 16.6));
  (holes || []).forEach((h) => { const p = new THREE.Path(); h.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); s.holes.push(p); });
  flat('silk', s, P3(w, 0, 0, 0), w.U, w.V, { tile: 5 });
}
const roped = (w, u0, u1) => frame('gilt', w, u0, 5.72, u1, 16.48, ROPE, 0);
// a fluted pilaster from the dado rail up to the frieze, its capital of gilt acanthus
function pilaster(w, u, wide) {
  const h = wide / 2, d = 0.26, y0 = 5.66, y1 = 16.6, F = 0.40698, G = 0.49927, k = Math.round(wide / 0.24), base = y0 + 0.62, neck = y1 - 1.55;
  wrap('wood', w, u - h, u + h, d, y0, pf(0.14, 0).l(0.14, 0.34).c(0.02, 0.46, -0.2, 3).l(0, 0.62));
  wrap('gilt', w, u - h, u + h, d, y0, pf(0.14, 0.34).band('laurel').c(0.10, 0.52, 0.4, 4));
  const e = 0.3 * 0.75, face = (v0, v1, a, b, nv) => sheet('woodtrim', (s, t) => P3(w, u - h + s * wide, v0 + (v1 - v0) * t, d), 1, nv, 1, 1, { vert: true, uv: (s, t) => [0.004 + s * k / 32, F + (G - F) * (a + (b - a) * t)] });
  face(base, base + e, 0, 0.3, 1); face(base + e, neck - e, 0.3, 0.7, 5); face(neck - e, neck, 0.7, 1, 1);
  for (const q of [-1, 1]) sheet('wood', (s, t) => P3(w, u + q * h, base + (neck - base) * t, d * (q < 0 ? s : 1 - s)), 1, 5, d, neck - base, { vert: true, tile: 6 });
  wrap('gilt', w, u - h, u + h, d, neck, pf(0, 0).band('bead').c(0, 0.16, 0.5, 4).band('acanthus').thru([[0.02, 0.5], [0.09, 0.9], [0.26, 1.16]], 3).band().l(0.30, 1.18).l(0.30, 1.30));
  wrap('wood', w, u - h, u + h, d, neck + 1.30, pf(0.34, 0).l(0.34, 0.12).c(0.40, 0.25, -0.2, 3).l(0, 0.25));
}
// a gilt back plate, two arms and their candles
function sconce(w, u, v, n) {
  const m = wm(w, u, v, n || 0); orn('plate', m.clone().multiply(xf(-0.56, -1.25, 0)));
  for (const q of [-1, 1]) {
    geo('gilt', K.tube([[0, -0.38, 0.12], [0.30 * q, -0.72, 0.42], [0.66 * q, -0.55, 0.66], [0.84 * q, -0.18, 0.66], [0.82 * q, 0.02, 0.66]], 0.052, { segs: 11, radial: 6, radiusAt: (t) => 1.25 - 0.4 * t }), m, SOFT);
    const p = P3(w, u + 0.82 * q, v + 0.02, (n || 0) + 0.66); PAN(xf(...p)); candle(p[0], p[1] + 0.2, p[2], 0.78, 0.9);
  }
}
// a champion's portrait: its place in the sheet of paintings, its middle, its width
const PICT = pf(1.0, 0.12).band('bead').c(0.86, 0.20, 0.3, 4).band().s(0.70, 0.34, -0.2, 3).band('acanthus').c(0.22, 0.42, 0.20, 5).band().l(0.19, 0.42).l(0.17, 0.34).band('rope').c(0.03, 0.26, 0.45, 4).band().l(0, 0.20).l(0, 0);
const scaled = (P, k) => { const q = pf(0, 0); q.p = P.p.map(([a, b]) => [a * k, b * k]); q.b = P.b; return q; };
function portrait(w, cell, u, v, pw, corners) {
  const ph = pw * 510 / 408, fw = pw > 5 ? 0.95 : 0.72, x = cell % 5, y = Math.floor(cell / 5), e = 3;
  sheet('canvas', (s, t) => P3(w, u - pw / 2 + s * pw, v - ph / 2 + t * ph, 0.12 * fw), 1, 1, pw, ph, { uv: (s, t) => [(x * 408 + e + s * (408 - 2 * e)) / 2048, 1 - ((y + 1) * 510 - e - t * (510 - 2 * e)) / 1024], k: 0.9 });
  const a = pw / 2 + fw * 0.97, b = ph / 2 + fw * 0.97; frame('gilt', w, u - a, v - b, u + a, v + b, scaled(PICT, fw), 0);
  if (corners) for (const p of [-1, 1]) for (const q of [-1, 1]) orn('corner', wm(w, u + p * (a + 0.02), v + q * (b + 0.02), 0.30 * fw).multiply(xf(0, 0, 0, 0, [-p * 0.95, -q * 0.95, 1])).multiply(xf(-0.14, -0.14, 0)));
  block('gilt', pw * 0.34, 0.24, 0.05, wm(w, u, v - ph / 2 - fw * 0.52, 0.45 * fw), DOT);
}

// ---- cornice, frieze and cove go all the way round, stepping out over the chimney breast --------------------
const PER = [[-HX, -HZ], [-BW, -HZ], [-BW, BZ], [BW, BZ], [BW, -HZ], [HX, -HZ], [HX, HZ], [-HX, HZ]], EV = { vert: true, every: 2.2 };
sweep('plaster', PER, true, pf(0.02, 0).l(0.02, 0.12).band('rinceau').l(0.02, 0.44).l(0.02, 0.76).l(0.02, 1.08).l(0.02, 1.40).band().l(0.02, 1.52), FLOORP(FL + 16.6), EV);
sweep('gilt', PER, true, pf(0.02, -0.12).l(0.10, -0.12).band('laurel').c(0.10, 0.14, 0.45, 5).band().l(0.02, 0.14), FLOORP(FL + 16.6), EV);
sweep('gilt', PER, true, pf(0.02, 0).band('bead').c(0.02, 0.16, 0.5, 4), FLOORP(FL + 17.96), EV);
sweep('plaster', PER, true, pf(0.02, 0).l(0.12, 0).l(0.12, 0.08).band('egg').c(0.44, 0.44, 0.24, 5).band().l(0.48, 0.44).l(0.48, 0.52).l(0.54, 0.52).l(0.54, 1.04).l(0.80, 1.04).l(0.80, 1.10)
  .l(0.98, 1.14).l(1.46, 1.16).l(1.46, 1.56).l(1.52, 1.58).band('acanthus').s(1.94, 2.22, 0.24, 4).band().l(1.94, 2.42).l(0, 2.42), FLOORP(FL + 18.1), EV);
sweep('gilt', PER, true, pf(0.82, 0).band('bead').c(0.94, 0.10, 0.45, 4), FLOORP(FL + 19.14), EV);
// dentils: the three sides that can be seen from below, and their undersides
{
  const pos = [], nor = [], uv = [], idx = [], quad = (a, b, c, d, n) => { const k = pos.length / 3; pos.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) { nor.push(...n); uv.push(0.4, 0.83); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const flush = () => { if (idx.length) mesh('plaster', pos.slice(), nor.slice(), uv.slice(), idx.slice(), null); pos.length = nor.length = uv.length = idx.length = 0; };
  PER.forEach((a, i) => {
    const b = PER[(i + 1) % PER.length], ln = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / ln, 0, (b[1] - a[1]) / ln], out = [-d[2], 0, d[0]], n = Math.round(ln / 0.60), y0 = FL + 18.66, y1 = FL + 19.12;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n * ln, c = [a[0] + d[0] * t, 0, a[1] + d[2] * t]; if (Math.abs(c[0]) > HX - 0.75 && Math.abs(c[2]) > HZ - 0.75) continue;
      const q = (s, o, y) => { const p = add3(add3(c, d, s * 0.165), out, o); p[1] = y; return p; };
      quad(q(-1, 0.76, y0), q(1, 0.76, y0), q(1, 0.76, y1), q(-1, 0.76, y1), out); quad(q(-1, 0.54, y0), q(1, 0.54, y0), q(1, 0.76, y0), q(-1, 0.76, y0), [0, -1, 0]);
      quad(q(-1, 0.54, y0), q(-1, 0.76, y0), q(-1, 0.76, y1), q(-1, 0.54, y1), d.map((x) => -x)); quad(q(1, 0.76, y0), q(1, 0.54, y0), q(1, 0.54, y1), q(1, 0.76, y1), d);
    }
    flush();
  });
}

// ---- ceiling: a cove, two rings of leaves, a rose of sixteen acanthus leaves ---------------------------------
const CY = CE - 0.1, UP = { O: [0, CY, 0], U: [1, 0, 0], V: [0, 0, 1], N: [0, -1, 0] };
sweep('plaster', [[-HX, BZ], [HX, BZ], [HX, HZ], [-HX, HZ]], true, pf(1.8, 0).c(3.3, 1.38, -0.2, 6), FLOORP(FL + 20.52), EV);
plane('plaster', [-HX, FL + 20.51, -HZ], [1, 0, 0], [0, 0, 1], 2 * HX, 3.75, { uv: () => [0.4, 0.83], k: 0.4 });
flat('plaster', outline(rect(-HX, -HZ, HX, HZ)), [0, CY, 0], [1, 0, 0], [0, 0, 1], { uv: () => [0.4, 0.83], k: 0.55 });
const ring = (m, r, n, P, o) => sweep(m, circle(r, n), true, P, UP, Object.assign({ smooth: true, vert: true }, o));
ring('plaster', 11.7, 80, pf(1.30, 0).l(1.28, 0.10).band('bead').c(1.12, 0.12, 0.4, 3).band().l(1.10, 0.10).band('guilloche').c(0.36, 0.10, 0.16, 5).band().l(0.34, 0.12).band('bead').c(0.18, 0.10, 0.4, 3).band().l(0, 0));
ring('gilt', 10.42, 80, pf(0.18, 0).band('bead').c(0, 0, 0.5, 4)); ring('gilt', 11.87, 80, pf(0.18, 0).band('bead').c(0, 0, 0.5, 4));
ring('plaster', 5.35, 56, pf(0.86, 0).l(0.84, 0.10).band('laurel').c(0.24, 0.10, 0.35, 6).band().l(0.18, 0.04).l(0, 0)); ring('gilt', 4.52, 56, pf(0.16, 0).band('pearl').c(0, 0, 0.5, 4));
const onCeiling = (a, r, s) => { const y = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), z = new THREE.Vector3(0, -1, 0), x = y.clone().cross(z), m = new THREE.Matrix4().makeBasis(x, y, z); m.setPosition(y.x * r, CY, y.z * r); return s ? m.multiply(xf(0, 0, 0, 0, s)) : m; };
for (let i = 0; i < 16; i++) orn('rose', onCeiling(i / 16 * TAU, 0.72, 1).multiply(xf(-0.85, 0, 0)), 'plaster');
turn('gilt', pf(0, 0).l(0.10, 0.02).band('acanthus').thru([[0.55, 0.26], [0.92, 0.30]], 3).band().l(0.94, 0.42), 28, xf(0, CY - 0.42, 0));
for (const p of [-1, 1]) for (const q of [-1, 1]) orn('corner', new THREE.Matrix4().makeBasis(new THREE.Vector3(-p, 0, 0), new THREE.Vector3(0, 0, -q), new THREE.Vector3(0, -1, 0)).setPosition(p * 16.2, CY, q * 15.0).multiply(xf(0, 0, 0, 0, [2.3, 2.3, 1.4])), 'plaster');

// ---- floor: Versailles panels, and the carpet ------------------------------------------------------------------
const RW = 27, RD = 24.5;
for (const [x0, x1, z0, z1] of [[-HX, -RW / 2 + 0.5, -HZ, HZ], [RW / 2 - 0.5, HX, -HZ, HZ], [-RW / 2 + 0.5, RW / 2 - 0.5, -HZ, -RD / 2 + 0.5], [-RW / 2 + 0.5, RW / 2 - 0.5, RD / 2 - 0.5, HZ]]) {
  const S = 5, pos = [], nor = [], uv = [], uv2 = [], idx = [], tint = [];
  for (let i = -4; i < 4; i++) for (let j = -4; j < 4; j++) {
    const a = Math.max(x0, i * S), b = Math.min(x1, (i + 1) * S), c = Math.max(z0, j * S), d = Math.min(z1, (j + 1) * S), r = rng(i * 31 + j * 7 + 400); if (a >= b || c >= d) continue;
    const t = 0.88 + r() * 0.24, turnBy = Math.floor(r() * 4), warm = 1 + (r() - 0.5) * 0.08, k = pos.length / 3;
    for (const [x, z] of [[a, c], [b, c], [b, d], [a, d]]) { let u = x / S - i, v = z / S - j; for (let q = 0; q < turnBy; q++) [u, v] = [v, 1 - u]; pos.push(x, FL, z); nor.push(0, 1, 0); uv.push(u, v); uv2.push(x - x0, z - z0); tint.push(t * warm, t, t / warm); }
    idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  mesh('parquet', pos, nor, uv, idx, { w: x1 - x0, h: z1 - z0, uv2, k: 1.1 }, { tint });
}
sheet('rug', (s, t) => [(s - 0.5) * RW, FL + 0.13, (0.5 - t) * RD], 2, 2, RW, RD, { uv: (s, t) => [Math.abs(2 * s - 1), Math.abs(2 * t - 1)], k: 1.15 });
sweep('fringe', rect(-RW / 2, -RD / 2, RW / 2, RD / 2).reverse(), true, pf(0, 0).l(0, 0.07).c(-0.07, 0.13, 0.3, 3), FLOORP(FL), V);
for (const s of [-1, 1]) {
  const pos = [], nor = [], uv = [], idx = [], n = 130;
  for (let i = 0; i < n; i++) { const z = (i + 0.5) / n * RD - RD / 2, j = (R() - 0.5) * 0.09, l = 0.60 + R() * 0.12, x = s * (RW / 2 - 0.02), h = 0.066, k = pos.length / 3; pos.push(x, FL + 0.10, z - h * 0.8, x, FL + 0.10, z + h * 0.8, x + s * l, FL + 0.03, z + j - h, x + s * l, FL + 0.03, z + j + h); for (let q = 0; q < 4; q++) { nor.push(0, 1, 0); uv.push(0, 0); } idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  mesh('fringe', pos, nor, uv, idx, null);
}

// ---- north: the chimney breast ----------------------------------------------------------------------------------
const B = { O: [0, FL, BZ], U: [1, 0, 0], V: [0, 1, 0], N: [0, 0, 1], w: 2 * BW };
function stick(x, y, z, k) {      // a candlestick
  turn('gilt', pf(0.36, 0).band('laurel').c(0.27, 0.13, 0.3, 3).band().thru([[0.12, 0.22], [0.09, 0.40]], 3).band('acanthus').thru([[0.17, 0.66], [0.09, 0.96]], 3).band('bead').c(0.10, 1.08, 0.5, 3).band().thru([[0.21, 1.20]], 3).l(0.19, 1.25).l(0.11, 1.22).l(0.11, 1.36).l(0, 1.36), 18, xf(x, y, z, 0, k));
  candle(x, y + 1.30 * k, z, 0.85, 0.85);
}
// porcelain: bands of the painted sheet round a turned shape. v0, v1: the part of the sheet it wears
const glaze = (P, n, mx, v0, v1, times) => { const rows = L.profRows(P), len = rows.len; turn('china', P, n, mx, { uv: (t, r) => [t * (times || 1), v0 + (v1 - v0) * r.d / len] }); };
{
  const ow = 5.0, oh = 4.5, by = 4.8, s = new THREE.Shape();
  [[-BW, 0], [-ow / 2, 0], [-ow / 2, oh], [ow / 2, oh], [ow / 2, 0], [BW, 0], [BW, 5.6], [-BW, 5.6]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  flat('wood', s, P3(B, 0, 0), B.U, B.V, { tile: 6, rot: true, k: 0.8 }); flat('silk', outline(rect(-BW, 5.6, BW, 16.6)), P3(B, 0, 0), B.U, B.V, { tile: 5 });
  for (const q of [-1, 1]) {
    const o = [q * BW, FL, q < 0 ? -HZ : BZ], u = [0, 0, q < 0 ? 1 : -1]; plane('silk', add3(o, [0, 5.6, 0]), u, [0, 1, 0], 1.8, 11, { tile: 5 }); plane('wood', o, u, [0, 1, 0], 1.8, 5.6, { tile: 6, rot: true, k: 0.8 });
    const path3 = q < 0 ? [[-BW, -HZ], [-BW, BZ], [-4.42, BZ]] : [[4.42, BZ], [BW, BZ], [BW, -HZ]]; sweep('wood', path3, false, SKIRT, FLOORP(FL), WV); sweep('wood', path3, false, RAIL, FLOORP(FL + 5.3), WV); sweep('gilt', path3, false, RAILBEAD, FLOORP(FL + 5.3), V);
  }
  roped(off(B, 0.004), -BW + 0.12, BW - 0.12);
  // the firebox, narrowing to the back
  const bz = -2.0, bw = 3.6, bh = 3.9, c = (x, y, n) => P3(B, x, y, n);
  const Q = (a, b, d, e) => sheet('brick', (s1, t) => [0, 1, 2].map((i) => (1 - s1) * (a[i] * (1 - t) + e[i] * t) + s1 * (b[i] * (1 - t) + d[i] * t)), 1, 1, Math.hypot(...add3(b, a, -1)), Math.hypot(...add3(e, a, -1)), { tile: 2.4 });
  Q(c(-bw / 2, 0, bz), c(bw / 2, 0, bz), c(bw / 2, bh, bz), c(-bw / 2, bh, bz)); Q(c(-ow / 2, 0, 0), c(-bw / 2, 0, bz), c(-bw / 2, bh, bz), c(-ow / 2, oh, 0)); Q(c(bw / 2, 0, bz), c(ow / 2, 0, 0), c(ow / 2, oh, 0), c(bw / 2, bh, bz));
  Q(c(-ow / 2, oh, 0), c(-bw / 2, bh, bz), c(bw / 2, bh, bz), c(ow / 2, oh, 0)); Q(c(-ow / 2, 0.02, 0), c(ow / 2, 0.02, 0), c(bw / 2, 0.02, bz), c(-bw / 2, 0.02, bz));
  // dark slips, white jambs with a carved console on each, a frieze with a knight in a laurel wreath
  sweep('darkmarble', [[ow / 2, 0], [ow / 2, oh], [-ow / 2, oh], [-ow / 2, 0]], false, pf(0, -0.10).l(0, 0.10).l(-0.32, 0.10), off(B, 0), { vert: true, tile: 4, every: 1.5 });
  for (const q of [-1, 1]) {
    const x = q * (ow / 2 + 0.3 + 0.78);
    cbox('marble', 1.76, 0.86, 0.72, P3(B, x, 0.43, 0.36), { skip: 'bu', tile: 5, k: 1.4 }); cbox('marble', 1.56, by - 0.86, 0.48, P3(B, x, (by + 0.86) / 2, 0.24), { skip: 'bu', tile: 5, k: 1.4 }); wrap('marbletrim', B, x - 0.78, x + 0.78, 0.48, 0.86, pf(0.10, 0).band('laurel').c(0, 0.16, 0.3, 3));
    orn('console', wm(B, x, 1.16, 0.47).multiply(xf(0, 0, 0, 0, [1.06, 1.04, 0.95])).multiply(xf(-0.7, 0, 0)), 'marble');
    cbox('marble', 1.60, 1.24, 0.60, P3(B, x, by + 0.62, 0.30), { skip: 'b', tile: 5, k: 1.4 }); orn('roundel', wm(B, x, by + 0.62, 0.59, 0.80).multiply(xf(-0.7, -0.705, 0)), 'marble');
  }
  const fw = ow / 2 + 0.3; cbox('marble', fw * 2, 0.10, 0.44, P3(B, 0, by + 0.05, 0.22), { skip: 'bt', tile: 5, k: 1.4 });
  strip('marbletrim', B, 'rinceau', -fw, fw, by + 0.10, by + 1.24, 0.44, 0);
  cbox('marble', 2.86, 1.24, 0.14, P3(B, 0, by + 0.62, 0.50), { skip: 'b', tile: 5, k: 1.4 }); orn('tablet', wm(B, 0, by + 0.62, 0.565, 0.90).multiply(xf(-1.5, -0.655, 0)), 'marble');
  const hx = fw + 1.62, SH = pf(0, 0).l(0.06, 0).band('bead').c(0.12, 0.10, 0.3, 3).band('egg').c(0.36, 0.28, 0.24, 4).band().l(0.56, 0.30).c(0.62, 0.36, 0.3, 3).c(0.60, 0.50, 0.3, 3).l(0.56, 0.52);
  wrap('marbletrim', B, -hx, hx, 0.66, by + 1.22, SH, { vert: true, every: 1.0 }); plane('marble', [-hx - 0.58, FL + by + 1.735, BZ + 1.24], [1, 0, 0], [0, 0, -1], 2 * hx + 1.16, 1.24, { tile: 5, k: 1.5 });
  cbox('darkmarble', 9.6, 0.22, 3.1, P3(B, 0, 0.11, 1.55), { skip: 'ub', tile: 5 });
  // a brass fender, fire dogs, logs
  const fen = [[-4.1, BZ + 0.75], [-4.1, BZ + 2.85], [4.1, BZ + 2.85], [4.1, BZ + 0.75]];
  sweep('gilt', fen, false, pf(0, 0).l(0.14, 0).band('bead').c(0.06, 0.12, 0.3, 3).band('key').l(0.06, 0.50).band().l(0.12, 0.54).band('rope').c(-0.02, 0.60, 0.5, 4).band().l(-0.04, 0.50).l(-0.04, 0), FLOORP(FL + 0.22), V);
  for (const [x, z] of [[-4.1, BZ + 2.85], [4.1, BZ + 2.85]]) turn('gilt', pf(0.20, 0).l(0.20, 0.50).band('bead').c(0.20, 0.62, 0.4, 3).band('acanthus').thru([[0.10, 0.70], [0.20, 0.92], [0.06, 1.12], [0, 1.18]], 3), 14, xf(x, FL + 0.22, z));
  for (const q of [-1, 1]) {
    turn('gilt', pf(0.24, 0).band('laurel').c(0.18, 0.16, 0.3, 3).band().thru([[0.09, 0.30], [0.08, 0.42]], 2).band('acanthus').thru([[0.19, 0.64], [0.08, 0.92]], 3).band('bead').c(0.09, 1.02, 0.5, 3).band().thru([[0.20, 1.18], [0.17, 1.36], [0.05, 1.46], [0, 1.60]], 3), 16, xf(q * 1.42, FL + 0.14, BZ - 0.05, 0, 1.12));
    block('iron', 0.13, 0.13, 1.7, xf(q * 1.15, FL + 0.58, BZ - 0.95));
  }
  const log = (x, y, z, r, len, turnBy, tip, seed) => {
    const m = xf(x, FL + y, BZ + z, turnBy, 1, 0, 0).multiply(xf(0, 0, 0, 0, 1, 0, Math.PI / 2 + tip)), rr = rng(seed), wob = Array.from({ length: 6 * 11 }, () => 0.86 + rr() * 0.26), pos = [], nor = [], uv = [], idx = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j <= 10; j++) { const a = j / 10 * TAU, q = r * wob[i * 11 + j % 10]; pos.push(Math.cos(a) * q, (i / 5 - 0.5) * len, Math.sin(a) * q); nor.push(Math.cos(a), 0, Math.sin(a)); uv.push(i / 5 * 0.45 + seed * 0.21, j / 10 * 0.30 + seed * 0.13); if (i < 5 && j < 10) { const k = i * 11 + j; idx.push(k, k + 11, k + 1, k + 1, k + 11, k + 12); } }
    L.put('ember', pos, nor, uv, idx, m, { tint: [0.5, 0.42, 0.38] }); for (const e of [-1, 1]) { const g = new THREE.CircleGeometry(r * 0.98, 10); geo('ember', g, m.clone().multiply(xf(0, e * len / 2, 0, 0, 1, -e * Math.PI / 2)), { uvk: 0.05, uv: [0.3, 0.3], tint: [2.2, 1.9, 1.5] }); }
  };
  log(-0.05, 0.92, -0.62, 0.25, 2.9, 0.06, 0.02, 1); log(0.12, 0.92, -1.25, 0.28, 2.7, -0.09, -0.02, 2); log(0.0, 1.36, -0.92, 0.21, 2.5, 0.30, 0.10, 3); log(-0.25, 1.68, -0.95, 0.15, 1.9, -0.42, -0.16, 4);
  lamp(P3(B, -1.25, 0.9, -0.50), [2.5, 0, 0], [0, 1.7, 0], [24, 10.4, 3.2], true);

  // the mirror: an arch, its frame of beads and laurel, a carved shell over it
  const mw = 6.0, my = 7.25, mh = 7.0, ap = arch(mw, mh, 2.5, 26).map(([x, y]) => [x, y + my]);
  flat('mirror', outline(ap), P3(B, 0, 0, 0.12), B.U, B.V, { vert: true });
  const e = 0.03, loop = [[-mw / 2 + e, my], [-mw / 2, my], [-mw / 2, my + e], ...ap.slice(1, -1), [mw / 2, my + e], [mw / 2, my], [mw / 2 - e, my]].reverse();
  sweep('gilt', loop, true, pf(0.02, 0.12).band('pearl').c(-0.12, 0.22, 0.3, 3).band().s(-0.26, 0.34, -0.2, 3).band('laurel').c(-0.62, 0.40, 0.24, 5).band().l(-0.65, 0.34).band('bead').c(-0.79, 0.26, 0.45, 3).band().l(-0.82, 0.18).l(-0.82, 0), off(B, 0), { smooth: true, vert: true });
  for (const q of [-1, 1]) orn('crest', wm(B, 0, my + mh + 0.42, 0.30).multiply(xf(0, 0, 0, 0, [q * 0.98, 0.86, 1])).multiply(xf(0, -1.45, 0)));
  for (const q of [-1, 1]) sconce(B, q * 5.05, 11.0, 0.01);

  // on the shelf: the knight's clock between two cobalt vases and two candlesticks
  const y = FL + by + 1.735, z = BZ + 0.72, CK = y + 1.36;
  cbox('darkmarble', 2.1, 0.30, 0.80, [0, y + 0.15, z], { skip: 'u', tile: 4 }); cbox('darkmarble', 1.5, 0.34, 0.60, [0, y + 0.47, z], { skip: 'u', tile: 4 });
  sweep('gilt', [[-1.05, z - 0.4], [-1.05, z + 0.4], [1.05, z + 0.4], [1.05, z - 0.4]], false, pf(0.02, 0).l(0.06, 0).band('laurel').c(0.03, 0.17, 0.3, 3), FLOORP(y), V); sweep('gilt', [[-0.75, z - 0.3], [-0.75, z + 0.3], [0.75, z + 0.3], [0.75, z - 0.3]], false, pf(0, 0).band('bead').c(0, 0.11, 0.5, 3), FLOORP(y + 0.53), V);
  const face = (d) => xf(0, CK, z + d, 0, 1, Math.PI / 2);      // turned about the hands' axis
  turn('gilt', pf(0.60, -0.30).l(0.66, -0.26).l(0.66, 0.22).band('egg').c(0.54, 0.36, 0.28, 4).band('bead').c(0.47, 0.31, 0.3, 3), 40, face(0));
  { const n = 36, pos = [0, CK, z + 0.30], nor = [0, 0, 1], u0 = 1832 / 2048, v0 = 1 - 710 / 1024, uv = [u0, v0], idx = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; pos.push(Math.cos(a) * 0.49, CK + Math.sin(a) * 0.49, z + 0.30); nor.push(0, 0, 1); uv.push(u0 + Math.cos(a) * 200 / 2048, v0 + Math.sin(a) * 200 / 1024); if (i) idx.push(0, i, i + 1); } mesh('canvas', pos, nor, uv, idx, null); }
  turn('pane', pf(0.47, 0.33).c(0, 0.42, 0.10, 4), 24, face(0));
  for (const q of [-1, 1]) orn('bracket', xf(q * 0.62, y + 0.60, z + 0.02).multiply(xf(0, 0, 0, 0, [q * 0.72, 0.80, 0.9])).multiply(xf(-0.08, -0.07, 0)));
  turn('gilt', pf(0.34, 0).band('bead').c(0.32, 0.10, 0.5, 3).band().thru([[0.20, 0.16], [0.24, 0.24]], 2).l(0, 0.24), 18, xf(0, CK + 0.60, z)); orn('horse', xf(0, CK + 0.82, z, 0.9, 0.80));
  const hand = (name, len, w1) => { part(name); pivots[name] = [0, CK, z + 0.335]; const P = [[-w1, -0.09], [w1, -0.09], [w1 * 0.8, len * 0.55], [w1 * 1.9, len * 0.68], [0, len], [-w1 * 1.9, len * 0.68], [-w1 * 0.8, len * 0.55]]; flat('steel', outline(P), [0, CK, z + 0.335 + (len > 0.3 ? 0.012 : 0)], [1, 0, 0], [0, 1, 0], V); part(''); };
  hand('hour', 0.27, 0.018); hand('minute', 0.40, 0.013); geo('gilt', new THREE.SphereGeometry(0.035, 8, 5), xf(0, CK, z + 0.35), DOT);
  for (const q of [-1, 1]) {
    const m = xf(q * 2.35, y, z, 0.3 * q, 0.98); block('gilt', 0.56, 0.12, 0.56, m.clone().multiply(xf(0, 0.06, 0)), DOT); turn('gilt', pf(0.24, 0.12).band('bead').c(0.22, 0.22, 0.4, 3).band().thru([[0.11, 0.30], [0.12, 0.36]], 2), 18, m);
    glaze(pf(0.12, 0.36).thru([[0.27, 0.56], [0.40, 0.88], [0.44, 1.16], [0.38, 1.38], [0.20, 1.50]], 3), 24, m, 0.5, 0.75, 1 / 3); turn('gilt', pf(0.21, 1.49).band('bead').c(0.19, 1.58, 0.4, 3).band('flute').thru([[0.16, 1.70], [0.20, 1.86], [0.31, 1.94]], 3).band().l(0.27, 1.95).l(0.12, 1.72).l(0, 1.70), 20, m);
    for (const p of [-1, 1]) geo('gilt', K.tube([[0.19 * p, 1.80, 0], [0.46 * p, 1.84, 0], [0.56 * p, 1.58, 0], [0.42 * p, 1.30, 0]], 0.036, { segs: 12, radial: 5 }), m, SOFT);
    stick(q * 3.62, y, z, 1.28);
  }
}

// ---- books: an alcove on each side, cupboards under it -----------------------------------------------------------
function shelfOf(x0, x1, y, z, tall, seed) {
  const r = rng(seed); let x = x0;
  while (x < x1 - 0.12) {
    if (r() < 0.06) { x += 0.22 + r() * 0.45; continue; }
    const run = r() < 0.72 ? 3 + Math.floor(r() * 6) : 1, k = Math.floor(r() * 16), h = tall * (0.70 + r() * 0.26), t = 0.20 + r() * 0.17, d = 0.95 + r() * 0.2, u0 = (k % 8) / 8, v0 = k < 8 ? 0.5 : 0;
    for (let i = 0; i < run && x + t < x1; i++) {
      const hh = h * (1 + (r() - 0.5) * 0.012), z0 = z + (r() - 0.5) * 0.06, lean = i === run - 1 && r() < 0.3 ? 0.10 * hh : 0, g = 0.86 + r() * 0.28, tint = [g * (1 + (r() - 0.5) * 0.08), g, g], n = 4, pos = [], nor = [], uv = [], idx = [];
      const add = (p, m, q) => { pos.push(x + p[0] + (p[1] / hh) * lean, y + p[1], z0 + p[2]); nor.push(...m); uv.push(...q); };
      for (let j = 0; j <= n; j++) { const a = (j / n - 0.5) * 2.1, sx = (Math.sin(a) / Math.sin(1.05) + 1) * t / 2, sz = (Math.cos(a) - Math.cos(1.05)) * t * 0.42; for (const v of [0, 1]) add([sx, v * hh, sz], [Math.sin(a), 0, Math.cos(a)], [u0 + (0.03 + 0.94 * j / n) / 8, v0 + 0.004 + v * 0.492]); if (j < n) idx.push(j * 2, j * 2 + 2, j * 2 + 1, j * 2 + 1, j * 2 + 2, j * 2 + 3); }
      for (const [sx, nx] of [[0, -1], [t, 1]]) { const b = pos.length / 3; for (const [v, dz] of [[0, 0], [1, 0], [0, -d], [1, -d]]) add([sx, v * hh, dz], [nx, 0, 0], [u0 + 0.004, v0 + 0.02]); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      mesh('book', pos, nor, uv, idx, null, { tint });
      const X = x + lean, Y = y + hh - 0.03; mesh('fringe', [X + 0.02, Y, z0, X + t - 0.02, Y, z0, X + 0.02, Y, z0 - d, X + t - 0.02, Y, z0 - d], [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], [0, 0, 0, 0, 0, 0, 0, 0], [0, 1, 2, 1, 3, 2], null);
      x += t + 0.004 + lean;
    }
  }
}
for (const q of [-1, 1]) {
  const N = walls.N, cx = q * 13.1, w = 9.8, dp = 1.7, y0 = 5.2, y1 = 15.4, ap = arch(w, y1 - y0, 2.6, 20).map(([x, y]) => [x + cx, y + y0]), x0 = q < 0 ? -HX : BW, x1 = q < 0 ? -BW : HX, s = outline(rect(x0, 5.2, x1, 16.6)), h = new THREE.Path();
  ap.forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); s.holes.push(h); flat('wood', s, P3(N, 0, 0), N.U, N.V, { tile: 6, rot: true, k: 0.8 });
  sweep('wood', ap.slice().reverse(), false, ARCHI, off(N, 0), { tile: 6, smooth: true, vert: true }); sweep('gilt', ap.slice().reverse(), false, pf(-0.56, 0.21).band('laurel').c(-0.77, 0.38, 0.12, 4), off(N, 0.012), { smooth: true, vert: true });
  // a carved keystone, garlands on the strips beside the arch
  orn('spray', wm(N, cx, y1 - 0.12, 0.30, 1.25).multiply(xf(-0.57, 0, 0))); for (const e of [-1, 1]) for (const f of [-1, 1]) orn('corner', wm(N, cx + e * 4.6, 16.35, 0.01).multiply(xf(0, 0, 0, 0, [-e * 0.92, -0.92, 0.8])));
  pilaster(N, q * 6.82, 1.2); pilaster(N, q * 19.05, 1.3); orn('drop', wm(N, q * 6.82, 15.0, 0.27, 0.95).multiply(xf(-0.55, -3.35, 0))); orn('drop', wm(N, q * 19.05, 15.0, 0.27, 0.95).multiply(xf(-0.55, -3.35, 0)));
  flat('wood', outline(ap), P3(N, 0, 0, -dp), N.U, N.V, { tile: 6, rot: true, k: 0.7 });
  for (let i = 0; i < ap.length - 1; i++) { const a = P3(N, ...ap[i], 0), b = P3(N, ...ap[i + 1], 0), d = add3(b, a, -1), ln = Math.hypot(...d); sheet('wood', (s3, t) => add3(add3(a, d, t), [0, 0, -1], s3 * dp), 1, ln > 3 ? 4 : 1, dp, ln, { tile: 6, vert: true }); }
  const ys = [5.2, 7.1, 9.0, 10.9, 12.8];
  ys.forEach((yy, i) => {
    cbox('wood', w, 0.16, dp - 0.12, P3(N, cx, yy + 0.08, -dp / 2 - 0.03), { skip: 'blr', tile: 6, k: 0.8 }); sweep('gilt', [[cx - w / 2, yy + 0.08], [cx + w / 2, yy + 0.08]], false, pf(-0.05, -0.09).band('bead').c(0.05, -0.09, -0.4, 3), off(N, 0), V);
    if (i < 4) shelfOf(cx - w / 2 + 0.1, cx + w / 2 - 0.1, FL + yy + 0.17, -HZ - 0.3, 1.66, 100 + i * 7 + (q > 0 ? 50 : 0));
  });
  // on the top shelf: a marble knight, or a silver cup, between lying books
  const ty = FL + 12.97, tz = -HZ - 0.85;
  if (q < 0) { turn('darkmarble', pf(0.52, 0).l(0.52, 0.12).thru([[0.36, 0.24], [0.34, 0.34], [0.46, 0.44]], 3).l(0.46, 0.50).l(0, 0.50), 20, xf(cx, ty, tz), { uv: (t, r) => [t, r.b] }); orn('horse', xf(cx, ty + 0.50, tz, 0.7, 1.62), 'marble'); } else {
    turn('silver', pf(0.46, 0).l(0.44, 0.10).thru([[0.16, 0.24], [0.12, 0.44], [0.34, 0.62], [0.60, 1.00], [0.62, 1.46]], 4).l(0.68, 1.52).l(0.64, 1.54).l(0.56, 1.44).l(0, 1.2), 26, xf(cx, ty, tz)); for (const p of [-1, 1]) geo('silver', K.tube([[0.58 * p, 1.36, 0], [0.98 * p, 1.34, 0], [0.92 * p, 0.92, 0], [0.48 * p, 0.80, 0]], 0.045, { segs: 14, radial: 6 }), xf(cx, ty, tz));
  }
  for (const u of [-1, 1]) for (let i = 0; i < 3; i++) { const k = (i * 5 + (u > 0 ? 3 : 0) + (q > 0 ? 7 : 0)) % 16; block('book', 1.5 - i * 0.10, 0.27, 1.05, xf(cx + u * 2.7 + (R() - 0.5) * 0.12, ty + 0.14 + i * 0.28, tz, (R() - 0.5) * 0.2), { r: 0.03, uv: [(k % 8 + 0.06) / 8, k < 8 ? 0.52 : 0.02] }); }
  // a brass lamp over the shelves
  geo('gilt', new THREE.CylinderGeometry(0.13, 0.13, 3.4, 10, 1), wm(N, cx, y1 - 0.62, 0.72).multiply(xf(0, 0, 0, 0, 1, 0, Math.PI / 2)), SOFT); for (const u of [-1.2, 1.2]) geo('gilt', K.tube([[u, 0.1, 0.1], [u, 0.55, 0.3], [u, 0.45, 0.65], [u, 0.05, 0.72]], 0.045, { segs: 8, radial: 5 }), wm(N, cx, y1 - 0.62, 0), SOFT);
  lamp([cx - 1.6, FL + y1 - 0.78, -HZ + 0.62], [3.2, 0, 0], [0, -0.10, 0.22], [30, 18.5, 9.2]);
  // cupboards
  const cw = 13.2, D = off(N, 0.7), cm = q * 12.8, c0 = cm - cw / 2; cbox('wood', cw, 4.9, 0.7, P3(N, cm, 2.45, 0.35), { skip: 'bu', tile: 6, rot: true, k: 0.8 }); cbox('wood', cw + 0.3, 0.3, 1.0, P3(N, cm, 5.05, 0.45), { skip: 'b', tile: 6, k: 0.8 }); wrap('gilt', N, cm - cw / 2 - 0.15, cm + cw / 2 + 0.15, 0.95, 4.98, pf(0, 0).band('bead').c(0, 0.14, 0.5, 3));
  runOn('wood', D, c0, c0 + cw, 0, SKIRT);
  for (let i = 0; i < 4; i++) { const a = c0 + 0.2 + i * cw / 4, pw = cw / 4 - 0.4; panel(D, a, 1.72, a + pw, 4.68); turn('gilt', pf(0.05, 0).l(0.05, 0.08).thru([[0.12, 0.13], [0.11, 0.22], [0, 0.26]], 2), 10, flatR(wm(D, a + (i % 2 ? 0.13 : pw - 0.13), 3.2, 0.12))); }
}

// ---- west: a double door between two champions ---------------------------------------------------------------------
{
  const w = walls.W, dw = 8.0, dh = 12.4, h = dw / 2;
  flat('silk', outline([[-HZ, 5.6], [-h, 5.6], [-h, dh], [h, dh], [h, 5.6], [HZ, 5.6], [HZ, 16.6], [-HZ, 16.6]]), P3(w, 0, 0), w.U, w.V, { tile: 5 }); dado(w, -HZ, -h - 1.05, 3); dado(w, h + 1.05, HZ, 3);
  sweep('wood', [[h, 0], [h, dh], [-h, dh], [-h, 0]], false, ARCHI, off(w, 0.02), WV); sweep('gilt', [[h, 0], [h, dh], [-h, dh], [-h, 0]], false, pf(-0.58, 0.21).band('laurel').c(-0.77, 0.38, 0.12, 3), off(w, 0.03), V);
  // an entablature with a gilt knight, a cornice on brackets
  wbox('wood', w, 0, dh + 1.8, 0, dw + 2.1, 1.5, 0.30, { tile: 6 }); orn('tablet', wm(w, 0, dh + 1.8, 0.30, 1.06).multiply(xf(-1.5, -0.655, 0))); for (const q of [-1, 1]) orn('console', wm(w, q * (h + 0.5), dh + 1.05, 0.18, 0.46).multiply(xf(-0.7, 0, 0)));
  wrap('wood', w, -h - 1.05, h + 1.05, 0.30, dh + 2.55, pf(0, 0).l(0.12, 0.02).c(0.34, 0.24, 0.24, 4).l(0.70, 0.26).l(0.70, 0.48).s(0.94, 0.80, 0.22, 3).l(0, 0.84)); wrap('gilt', w, -h - 1.05, h + 1.05, 0.30, dh + 2.55, pf(0.13, 0.01).band('egg').c(0.35, 0.23, 0.24, 4));
  for (const q of [-1, 1]) {
    const x0 = q < 0 ? -h : 0.03, W = h - 0.03; plane('wood', P3(w, x0, 0, -0.30), w.U, w.V, W, dh, { tile: 6, rot: true });
    for (const [a, b] of [[0.8, 3.9], [4.5, 8.7], [9.3, 11.7]]) panel(off(w, -0.296), x0 + 0.55, a, x0 + W - 0.55, b);
    turn('gilt', pf(0.17, 0).band('bead').c(0.15, 0.07, 0.4, 3).band().thru([[0.06, 0.12], [0.06, 0.30]], 2).thru([[0.17, 0.42], [0.14, 0.58], [0, 0.63]], 3), 16, flatR(wm(w, q * 0.34, 5.6, -0.28)));
  }
  sweep('gilt', [[0, 0], [0, dh]], false, pf(-0.07, 0).band('rope').c(0.07, 0, -0.5, 4), off(w, -0.29), V);
  for (const q of [-1, 1]) { pilaster(w, q * 6.2, 1.2); pilaster(w, q * 17.9, 1.2); sconce(w, q * 6.2, 10.4, 0.26); sconce(w, q * 17.9, 10.4, 0.26); roped(w, q < 0 ? -17.2 : 6.9, q < 0 ? -6.9 : 17.2); }
  portrait(w, 1, -12.05, 11.05, 5.4, true); portrait(w, 2, 12.05, 11.05, 5.4, true);
}

// ---- south: the champion of champions over a marble console table --------------------------------------------------------
{
  const w = walls.S; silk(w, -HX, HX); dado(w, -HX, HX, 7);
  portrait(w, 0, 0, 11.45, 5.5, true); [[4, -9.4], [8, 9.4], [3, -15.9], [5, 15.9]].forEach(([c, u]) => portrait(w, c, u, 11.05, 3.7));
  for (const q of [-1, 1]) { pilaster(w, q * 5.5, 1.2); pilaster(w, q * 12.65, 1.2); sconce(w, q * 5.5, 10.4, 0.26); sconce(w, q * 12.65, 10.4, 0.26); roped(w, q < 0 ? -11.95 : 6.2, q < 0 ? -6.2 : 11.95); roped(w, q < 0 ? -19.88 : 13.35, q < 0 ? -13.35 : 19.88); }
  roped(w, -4.8, 4.8);
  // the console table: two scrolled legs, a frieze of gilt key, a dark marble top
  wbox('darkmarble', w, 0, 5.13, 0, 7.4, 0.26, 2.1, { tile: 5 }); wbox('wood', w, 0, 4.69, 0, 6.8, 0.62, 1.8, { skip: 't', tile: 6 }); wrap('gilt', w, -3.4, 3.4, 1.8, 4.44, pf(0.01, 0).band('key').l(0.01, 0.50)); wrap('gilt', w, -3.7, 3.7, 2.1, 5.03, pf(0, 0).band('bead').c(0, 0.20, 0.35, 4));
  for (const q of [-1, 1]) { const m = wm(w, q * 2.75, 0.30, 0); wbox('wood', w, q * 2.75, 2.33, 0, 1.3, 4.1, 0.9, { skip: 'tu', tile: 6, rot: true }); orn('console', m.clone().multiply(xf(0, 0.1, 0.90, 0, [1.05, 1.24, 1.3])).multiply(xf(-0.7, 0, 0))); }
  wbox('wood', w, 0, 0.15, 0, 7.2, 0.30, 2.0, { skip: 'u', tile: 6 });
  for (const q of [-1, 1]) { const p = P3(w, q * 2.6, 5.26, 1.0); glaze(pf(0.34, 0).l(0.32, 0.10).thru([[0.22, 0.24], [0.50, 0.80], [0.62, 1.30], [0.50, 1.76], [0.26, 2.02], [0.24, 2.20], [0.40, 2.40]], 3), 24, xf(...p), 0, 0.5, 0.5); turn('gilt', pf(0.40, 2.38).band('bead').c(0.36, 2.44, 0.4, 3), 20, xf(...p)); }
  turn('silver', pf(0.62, 0).l(0.58, 0.10).thru([[0.20, 0.22], [0.16, 0.40], [0.60, 0.62], [1.10, 0.92]], 4).l(1.08, 0.96).thru([[0.60, 0.70], [0, 0.58]], 3), 28, xf(...P3(w, 0, 5.26, 1.05)));
}

// ---- east: three tall windows on the garden, curtained in velvet ---------------------------------------------------------
const WZ = [-11.4, 0, 11.4], WW = 6.0, WY0 = 1.5, WY1 = 14.4, WD = 1.5;
{
  const w = walls.E, out = [-HZ, ...WZ.flatMap((z) => [z - WW / 2 - 1.05, z + WW / 2 + 1.05]), HZ];
  silk(w, -HZ, HZ, WZ.map((z) => rect(z - WW / 2, WY0, z + WW / 2, WY1)), 0);
  for (let i = 0; i < 8; i += 2) dado(off(w, 0.03), out[i], out[i + 1], 1);
  sheet('garden', (s, t) => { const a = (s - 0.5) * 150 * Math.PI / 180, b = (-30 + t * 58) * Math.PI / 180; return [Math.cos(a) * 160, 3 + Math.tan(b) * 160, Math.sin(a) * 160]; }, 20, 6, 60, 30, { uv: (s, t) => [s, t], vert: true });      // as seen from the middle of the room
  for (const q of [-1, 1]) { pilaster(w, q * 5.7, 1.2); sconce(w, q * 5.7, 10.4, 0.26); }
  for (const z of WZ) {
    const o = rect(z - WW / 2, WY0, z + WW / 2, WY1); sweep('wood', o.slice().reverse(), true, ARCHI, off(w, 0.02), WV);
    o.forEach((a, i) => { const b = o[(i + 1) % 4], A = P3(w, a[0], a[1], 0), d = add3(P3(w, b[0], b[1], 0), A, -1), ln = Math.hypot(...d); sheet('wood', (s, t) => add3(add3(A, d, t), w.N, -s * WD), 1, 1, WD, ln, { tile: 6, k: 0.8 }); });
    const bar = (u0, v0, u1, v1, t, d) => { const across = Math.abs(u1 - u0) > Math.abs(v1 - v0), ln = across ? u1 - u0 : v1 - v0; block('wood', across ? ln : t, across ? t : ln, d, wm(w, (u0 + u1) / 2, (v0 + v1) / 2, -WD + 0.2), { r: Math.min(t, d) * 0.3, tile: 6, tint: [1.6, 1.8, 2.0] }); };
    for (const x of [z - WW / 2 + 0.16, z, z + WW / 2 - 0.16]) bar(x, WY0, x, WY1, x === z ? 0.36 : 0.32, 0.4); for (const y of [WY0 + 0.2, WY1 - 0.16]) bar(z - WW / 2, y, z + WW / 2, y, 0.34, 0.42);
    for (const u of [-1.5, 1.5]) bar(z + u, WY0, z + u, WY1, 0.10, 0.22); for (let i = 1; i < 6; i++) bar(z - WW / 2, WY0 + (WY1 - WY0) * i / 6, z + WW / 2, WY0 + (WY1 - WY0) * i / 6, 0.10, 0.22);
    runOn('wood', w, z - WW / 2 - 1.05, z + WW / 2 + 1.05, 0, SKIRT);
    plane('pane', P3(w, z - WW / 2, WY0, -WD + 0.2), w.U, w.V, WW, WY1 - WY0, { vert: true });
    lamp(P3(w, z - WW / 2 + 0.3, WY0 + 0.3, -WD + 0.45), w.U.map((x) => x * (WW - 0.6)), [0, WY1 - WY0 - 0.6, 0], [0.95, 1.35, 2.4]);
    // curtains: pinched at the top, drawn in by a rope at the waist, resting on the floor
    const top = WY1 + 0.9, bot = 0.10, H = top - bot, tie = 0.36;
    for (const q of [-1, 1]) {
      const ph = R() * 9, wide = 3.1;
      sheet('velvet', (s, t) => {
        const y = top - t * H, k = Math.exp(-Math.pow((1 - t - tie) / 0.17, 2)), low = Math.max(0, (t - 0.72) / 0.28), wd = wide - 1.95 * k + 0.35 * low, sp = q * (WW / 2 + 1.30 - s * wd), amp = (0.36 - 0.17 * k + 0.10 * low) * (0.42 + 0.58 * Math.min(1, t * 4));
        const a = s * TAU * 6 + ph + Math.sin(t * 2.6 + ph) * 0.4, f = Math.sin(a) + 0.28 * Math.sin(2 * a + 0.9) + 0.22 * Math.sin(s * TAU * 2.3 + ph * 2 + t * 1.8);
        return P3(w, z + sp + q * 0.10 * k * Math.sin(t * 20), y, 0.98 + f * amp - 0.10 * k + 0.35 * low * low);
      }, 46, 14, 6.6, H, { tile: 3, flip: q < 0, k: 0.75 });
      const ty = top - (1 - tie) * H, m = wm(w, z + q * (WW / 2 + 0.72), ty, 0.92);
      sweep('gilt', circle(0.68, 20).map(([a, b]) => [a, b * 0.62]).reverse(), true, pf(-0.09, -0.09).band('rope').c(-0.09, 0.09, 0.5, 5), { O: [0, 0, 0].map((_, i) => new THREE.Vector3().setFromMatrixPosition(m).toArray()[i]), U: w.U, V: w.N, N: w.V }, { smooth: true, vert: true });
      for (const d of [0.42, 0.62]) { const a = P3(w, z + q * (WW / 2 + 0.72 + (d - 0.42)), ty - 0.05, 0.92 + 0.62); geo('gilt', K.tube([[0, 0, 0], [0.02, -0.4 - d * 0.5, 0.02], [0, -0.8 - d, 0]], 0.03, { segs: 6, radial: 5 }), xf(...a), SOFT); turn('gilt', pf(0.18, 0).band('flute').l(0.15, 0.52).band('bead').c(0.12, 0.62, 0.4, 3).band().thru([[0.13, 0.72], [0.03, 0.84]], 3), 12, xf(a[0], a[1] - 1.55 - d, a[2])); }
    }
    // a gilt pelmet, a swagged valance with a fringe
    const by = WY1 + 0.62, bw = WW / 2 + 1.72;
    wrap('gilt', w, z - bw, z + bw, 1.42, by, pf(0, 0).band('bead').c(0, 0.14, 0.45, 3).band().l(0.04, 0.16).band('rinceau').l(0.04, 0.80).band().l(0.10, 0.84).band('egg').c(0.30, 1.04, 0.24, 4).band().l(0.34, 1.10).l(0, 1.10), { vert: true, every: 2.4 });
    for (let k = 0; k < 3; k++) {
      const hw = bw / 3 * 1.12, c = z + (k - 1) * bw * 2 / 3 * 0.96;
      sheet('velvet', (s, t) => { const x = (s - 0.5) * 2, sag = (1 - x * x) * (0.40 + 1.50 * t) + 0.30 * t * Math.abs(x), fold = Math.sin(t * TAU * 3.6 + 0.6) * 0.15 * (1 - Math.abs(x) * 0.55); return P3(w, c + x * hw * (1 - 0.05 * t), by + 0.04 - sag, 1.46 + fold + 0.16 * (1 - x * x) - 0.02 * Math.abs(k - 1)); }, 12, 16, 3.4, 2.4, { tile: 3, k: 0.7, flip: true });
      sheet('gilt', (s, t) => { const x = (s - 0.5) * 2, sag = (1 - x * x) * 1.90 + 0.30 * Math.abs(x); return P3(w, c + x * hw * 0.95, by + 0.06 - sag - t * 0.30, 1.50 + 0.16 * (1 - x * x) + (t ? 0.03 : 0)); }, 16, 1, 3, 0.3, { vert: true, flip: true, uv: (s, t) => [s * 24 / 32, 0.499 - t * 0.092] });
    }
  }
}

// ---- the table: a turned pedestal on four sabre legs, an inlaid top, laurel round its edge ------------------------------------
// a round inlaid top: the picture holds a quarter of it
function top(x, y, z, r, n, k) {
  const pos = [x, y, z], nor = [0, 1, 0], uv = [0, 0], uv2 = [r, r], idx = [];
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a); pos.push(x + c * r, y, z + s * r); nor.push(0, 1, 0); uv.push(Math.abs(c) * 0.998, Math.abs(s) * 0.998); uv2.push(r + c * r, r + s * r); if (i) idx.push(0, i, i + 1); }
  mesh('veneer', pos, nor, uv, idx, k ? { w: 2 * r, h: 2 * r, uv2, k } : null);
}
const foot = (m, x, s) => { geo('gilt', new THREE.SphereGeometry(0.36, 12, 8).scale(1.5, 0.8, 1), m.clone().multiply(xf(x, 0.36 * s, 0, 0, s)), DOT); turn('gilt', pf(0.24, 0).l(0.24, 0.12).l(0, 0.12), 12, m.clone().multiply(xf(x, 0, 0, 0, s))); };
part('table');
{
  const R0 = 8.2, edge = (m, P, o) => sweep(m, circle(R0, 112).reverse(), true, P, { O: [0, TOP, 0], U: [1, 0, 0], V: [0, 0, 1], N: [0, 1, 0] }, Object.assign({ smooth: true, vert: true, tile: 6 }, o));
  top(0, TOP, 0, R0, 112, 1.9);
  edge('wood', pf(0.13, -0.10).l(0.13, -0.06).c(0, 0, 0.3, 3)); edge('gilt', pf(0.10, -0.46).l(0.13, -0.44).band('laurel').c(0.13, -0.10, 0.18, 5)); edge('wood', pf(-0.7, -0.70).l(-0.06, -0.70).c(0.08, -0.58, 0.3, 3).l(0.10, -0.46));
  sweep('wood', circle(R0 - 1.0, 72).reverse(), true, pf(0, -1.55).l(0.10, -1.50).l(0.04, -1.40).l(0.02, -0.68), { O: [0, TOP, 0], U: [1, 0, 0], V: [0, 0, 1], N: [0, 1, 0] }, { smooth: true, vert: true, tile: 6 }); sweep('gilt', circle(R0 - 0.98, 72).reverse(), true, pf(0, -1.44).band('bead').c(0, -1.28, 0.5, 3), { O: [0, TOP, 0], U: [1, 0, 0], V: [0, 0, 1], N: [0, 1, 0] }, { smooth: true, vert: true });
  const m = xf(0, FL, 0), grain = { uv: (t, r) => [r.b / 6, t * 0.8] };
  turn('wood', pf(1.2, 0.72).l(1.2, 0.95).c(0.95, 1.12, 0.3, 3), 32, m, grain); turn('gilt', pf(0.96, 1.10).band('bead').c(0.94, 1.26, 0.5, 4), 32, m); turn('wood', pf(0.92, 1.24).thru([[0.62, 1.42], [0.54, 1.72]], 3), 32, m, grain); turn('woodtrim', pf(0.54, 1.72).band('acanthus').thru([[0.88, 2.16], [0.92, 2.46], [0.52, 2.86]], 4), 32, m); turn('gilt', pf(0.54, 2.84).band('laurel').c(0.56, 3.02, 0.4, 4), 32, m); turn('wood', pf(0.58, 3.02).l(1.4, 3.30).l(1.4, 3.6), 32, m, grain);
  for (let i = 0; i < 4; i++) { const a = xf(0, FL, 0, i / 4 * TAU + Math.PI / 4); geo('wood', K.tube([[0.5, 1.5, 0], [1.6, 1.55, 0], [3.0, 0.85, 0], [4.3, 0.3, 0], [5.0, 0.32, 0]], 0.36, { segs: 22, radial: 10, radiusAt: (t) => 1.1 - 0.5 * t }), a.clone().multiply(xf(0, 0, 0, 0, [1, 1, 0.8])), { uvk: 0.9 }); foot(a, 5.0, 1); }
}
// the board, which the game draws itself, still keeps the light off the table
cbox('ghost', 9.9, 0.44, 9.9, [0, TOP + 0.22, 0], { skip: 'u', vert: true });
part('');

// ---- two side tables ----------------------------------------------------------------------------------------------------------
const SX = 10.3, SZ = -4.9, SR = 2.05;
for (const q of [-1, 1]) {
  const x = q * SX, m = xf(x, FL, SZ), PL = { O: [x, TOP, SZ], U: [1, 0, 0], V: [0, 0, 1], N: [0, 1, 0] }, o = { smooth: true, vert: true, tile: 6 }, grain = { uv: (t, r) => [r.b / 6, t * 0.5] };
  top(x, TOP, SZ, SR, 48, 1.8); sweep('wood', circle(SR, 48).reverse(), true, pf(-1.4, -0.26).l(-0.02, -0.26).c(0.06, -0.12, 0.3, 3).l(0.03, 0), PL, o); sweep('gilt', circle(SR, 48).reverse(), true, pf(0.03, -0.02).band('rope').c(0.0, 0.16, 0.35, 4).band().l(-0.05, 0.15).l(-0.05, 0), PL, { smooth: true, vert: true });
  turn('wood', pf(0.42, 0.72).c(0.34, 0.94, 0.2, 3).thru([[0.20, 1.3], [0.22, 1.6]], 3), 20, m, grain); turn('woodtrim', pf(0.22, 1.6).band('acanthus').thru([[0.40, 1.98], [0.36, 2.34], [0.19, 2.72]], 3), 20, m); turn('gilt', pf(0.20, 2.70).band('bead').c(0.20, 2.84, 0.5, 3), 16, m); turn('wood', pf(0.19, 2.84).thru([[0.17, 3.2], [0.24, 3.5], [0.66, 3.80]], 3).l(0.95, 3.90), 20, m, grain);
  for (let i = 0; i < 3; i++) { const a = xf(x, FL, SZ, i / 3 * TAU + 0.5); geo('wood', K.tube([[0.15, 1.05, 0], [0.75, 1.0, 0], [1.32, 0.38, 0], [1.72, 0.18, 0]], 0.18, { segs: 14, radial: 8, radiusAt: (t) => 1.1 - 0.45 * t }), a, { uvk: 0.5 }); foot(a, 1.74, 0.46); }
}
{ // left: the chocolate knight under his glass, blush roses behind him
  const x = -SX + 0.42, z = SZ + 0.42, m = xf(x, TOP, z);
  turn('darkmarble', pf(0.98, 0).l(0.98, 0.16).c(0.90, 0.22, 0.3, 3).l(0.86, 0.22), 36, m, { uv: (t, r) => [t * 1.5, r.b] }); turn('gilt', pf(0.90, 0.20).band('laurel').c(0.84, 0.40, 0.3, 4).band().l(0.82, 0.40), 36, m); turn('darkmarble', pf(0.84, 0.39).l(0, 0.39), 36, m, { uv: (t, r) => [0.5 + Math.cos(t * TAU) * r.a * 0.4, 0.5 + Math.sin(t * TAU) * r.a * 0.4] });
  const kn = m.clone().multiply(xf(0, 0.40, 0, 0.62, 1.98));
  turn('truffle', pf(0.300, 0).l(0.306, 0.012).c(0.298, 0.054, 0.35, 4).l(0.276, 0.062).l(0.284, 0.072).c(0.266, 0.107, 0.45, 4).thru([[0.230, 0.128], [0.206, 0.150]], 3).l(0.214, 0.156).c(0.206, 0.196, 0.5, 5).l(0.17, 0.202), 48, kn); use(at('parts/knight.part'), kn, { mats: { chocolate: 'truffle' } });
  turn('dome', pf(0.78, 0.40).l(0.78, 1.96).c(0, 2.74, 0.2071, 9), 36, m); turn('gilt', pf(0.13, 2.73).band('bead').c(0.08, 2.81, 0.3, 3).band().thru([[0.05, 2.86], [0.11, 2.96], [0, 3.06]], 3), 12, m); turn('gilt', pf(0.82, 0.39).band('rope').c(0.77, 0.47, 0.5, 4), 36, m);
  const rx = -SX - 0.92, rz = SZ - 0.82, r0 = xf(rx, TOP, rz);
  glaze(pf(0.30, 0).l(0.29, 0.06).thru([[0.20, 0.18], [0.40, 0.56], [0.52, 0.98], [0.38, 1.42], [0.25, 1.62], [0.34, 1.80]], 3), 26, r0, 0, 0.5, 0.5); turn('china', pf(0.34, 1.80).l(0.31, 1.80).l(0.22, 1.60).l(0, 1.55), 20, r0, { uv: () => [0.02, 0.03] }); turn('gilt', pf(0.31, 0).band('bead').c(0.28, 0.09, 0.4, 3), 24, r0);
  const r = rng(5), blooms = [[0, 2.62, 0.02, 0, 0.98]]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.35; blooms.push([Math.cos(a) * 0.62, 2.26 + (i % 2) * 0.14 + r() * 0.06, Math.sin(a) * 0.62, a, 0.84 + r() * 0.14]); }
  blooms.forEach(([a, b, c, , s], i) => { const up = nrm([a * 1.25, 1, c * 1.25 + 0.25]), q = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...up))); q.setPosition(rx + a, TOP + b - 0.16, rz + c); use(at(`parts/rose${i % 3 === 1 ? 2 : 1}.part`), q.multiply(xf(0, 0, 0, i * 1.9, s)), { tint: [[1, 1, 1], [1, 0.86, 0.84], [0.96, 1.05, 1.02]][i % 3] }); });
  const leaflet = (o, a, up, len, tint) => {      // from o toward the compass point a, folded along its rib
    const u0 = [Math.cos(a), 0, Math.sin(a)], v0 = [-Math.sin(a), 0, Math.cos(a)];
    sheet('petal', (S, T) => { const w = (S - 0.5) * 2 * len * 0.31 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(T, 0.8) * 0.97 + 0.02)), 0.85), y = up * T * len - 0.55 * T * T * len + Math.abs(w) * 0.45; return [0, 1, 2].map((k) => o[k] + u0[k] * T * len + v0[k] * w + (k === 1 ? y : 0)); }, 2, 4, 1, 1, { vert: true, flip: true, tint });
  };
  for (let i = 0; i < 13; i++) {
    const a = i / 13 * TAU + r() * 0.3, d = 0.48 + r() * 0.24, y = 1.80 + r() * 0.42, o = [rx + Math.cos(a) * d, TOP + y, rz + Math.sin(a) * d], g = 0.85 + r() * 0.5, tint = [g * 0.063, g * 0.125, g * 0.038], up = 0.05 + r() * 0.4;
    for (const [da, l] of [[0, 0.52], [0.95, 0.40], [-0.95, 0.40]]) leaflet(o, a + da, up, l + r() * 0.08, tint);
  }
}
// a plate: its rim is the top of the last band of the painted sheet, its middle the bottom
const plate = (r, m) => { const round = r > 0.8 ? 1 : 0.5; turn('china', pf(r * 0.52, 0).l(r * 0.54, 0.03).thru([[r * 0.86, 0.09], [r, 0.17]], 2).l(r * 0.985, 0.19), 28, m, { uv: (t) => [t * round, 0.995] }); turn('china', pf(r * 0.985, 0.19).thru([[r * 0.84, 0.115], [r * 0.52, 0.055]], 2).l(0, 0.05), 28, m, { uv: (t, q) => [t * round, 0.752 + 0.245 * Math.max(0, Math.min(1, (q.a / r - 0.52) / 0.48))] }); };
const PINK = [1.00, 0.50, 0.52], PISTA = [0.72, 0.86, 0.50], CAFE = [0.72, 0.50, 0.32], IVORY = [1.05, 0.96, 0.80];
{ // right: three tiers of chocolates and macarons, and a cup of hot chocolate
  const x = SX + 0.36, z = SZ - 0.38, m = xf(x, TOP, z), P = (y, r) => m.clone().multiply(xf(0, y, 0)) && [y, r];
  turn('gilt', pf(0.44, 0).band('laurel').c(0.34, 0.14, 0.3, 3).band().thru([[0.09, 0.24], [0.07, 0.34]], 2), 20, m);
  const tiers = [[0.30, 1.32, 11, 0.98], [1.34, 1.00, 8, 0.72], [2.22, 0.70, 5, 0.42]], kinds = ['macaron', 'truffle', 'coin', 'macaron', 'square', 'heart', 'macaron', 'almond', 'shell', 'cup']; let k = 0; const r = rng(9), mac = [PINK, IVORY, PISTA, CAFE];
  tiers.forEach(([y, rad, n, ro], i) => {
    plate(rad, m.clone().multiply(xf(0, y, 0))); const y1 = i < 2 ? tiers[i + 1][0] : 2.95; turn('gilt', pf(0.12, y + 0.06).band('bead').c(0.08, y + 0.14, 0.4, 3).band().thru([[0.05, y + 0.24], [0.065, (y + y1) / 2], [0.05, y1 - 0.06]], 2).l(0.10, y1), 12, m);
    for (let j = 0; j < n; j++, k++) { const a = j / n * TAU + i * 0.7, kind = kinds[k % kinds.length], q = m.clone().multiply(xf(Math.cos(a) * ro, y + 0.118, Math.sin(a) * ro, -a)).multiply(xf(0, 0, 0, 0, 1, 0, 0.10)).multiply(xf(0, 0, 0, r() * 6, 0.98)); if (kind === 'macaron') q.multiply(xf(0, 0.02, 0, 0, 1, (r() - 0.5) * 0.3)); sweets(kind, q, kind === 'macaron' ? mac[k % 4] : undefined); }
  });
  turn('gilt', pf(0.10, 2.94).thru([[0.16, 3.04], [0.06, 3.14]], 3), 14, m); sweep('gilt', circle(0.20, 20).reverse(), true, pf(-0.04, -0.04).band('rope').c(-0.04, 0.04, 0.5, 4), { O: [x, TOP + 3.36, z], U: [1, 0, 0], V: [0, 1, 0], N: [0, 0, 1] }, { smooth: true, vert: true });
  // the cup stands in front, steaming
  const cx = SX - 1.05, cz = SZ + 1.12, c = xf(cx, TOP, cz, -0.6); plate(0.56, c);
  glaze(pf(0.17, 0.06).l(0.18, 0.12).thru([[0.27, 0.22], [0.33, 0.42], [0.36, 0.60]], 3), 24, c, 0.5, 0.75, 1 / 3); turn('china', pf(0.36, 0.60).l(0.345, 0.61).l(0.32, 0.50), 24, c, { uv: (t) => [t, 0.03] }); turn('truffle', pf(0.325, 0.50).l(0, 0.50), 20, c, { uv: () => [0.985, 0.015] }); geo('china', K.tube([[0.35, 0.50, 0], [0.55, 0.52, 0], [0.54, 0.26, 0], [0.30, 0.22, 0]], 0.032, { segs: 12, radial: 6 }), c, { uvk: 0, uv: [0.02, 0.03] });
  geo('silver', K.tube([[-0.42, 0.20, 0.12], [-0.20, 0.16, 0.34], [0.05, 0.17, 0.46]], 0.022, { segs: 8, radial: 5 }), c); geo('silver', new THREE.SphereGeometry(0.09, 10, 6).scale(1.3, 0.35, 0.9), c.clone().multiply(xf(0.12, 0.17, 0.47)));
  steam.push({ at: [cx, TOP + 0.56, cz], w: 0.85, h: 1.9 });
}

part('ontable');
{ // on the table itself: a candelabrum far right, a silver dish of chocolates near on the left
  const m = xf(6.05, TOP, -4.8, -0.5, 1.12);
  turn('gilt', pf(0.52, 0).l(0.52, 0.06).band('laurel').c(0.40, 0.20, 0.3, 4).band('acanthus').thru([[0.17, 0.34], [0.12, 0.46]], 3).band('bead').c(0.12, 0.56, 0.5, 3).band('acanthus').thru([[0.21, 0.76], [0.19, 0.94], [0.09, 1.12]], 3).band('bead').c(0.10, 1.22, 0.5, 3).band().thru([[0.16, 1.34], [0.08, 1.44]], 2), 22, m);
  const cup = (px, py, pz) => { PAN(m.clone().multiply(xf(px, py - 0.02, pz))); const w = new THREE.Vector3(px, py + 0.18, pz).applyMatrix4(m); candle(w.x, w.y, w.z, 0.80, 0.82); };
  cup(0, 1.52, 0);
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, g = m.clone().multiply(xf(0, 0, 0, a)); geo('gilt', K.tube([[0, 1.02, 0], [0.26, 0.76, 0], [0.58, 0.82, 0], [0.74, 1.04, 0], [0.74, 1.18, 0]], 0.046, { segs: 14, radial: 7, radiusAt: (t) => 1.3 - 0.45 * t }), g, SOFT); geo('gilt', K.tube([[0.40, 0.78, 0], [0.52, 0.98, 0], [0.38, 1.06, 0], [0.34, 0.95, 0]], 0.026, { segs: 10, radial: 5 }), g, SOFT); cup(Math.cos(a) * 0.74, 1.24, -Math.sin(a) * 0.74); }
  const bx = -6.05, bz = 4.8, b = xf(bx, TOP, bz), r = rng(21); turn('silver', pf(0.40, 0).l(0.36, 0.07).thru([[0.12, 0.16], [0.13, 0.26], [0.60, 0.38], [0.92, 0.64]], 4).l(0.90, 0.67).thru([[0.58, 0.44], [0, 0.36]], 3), 36, b);
  const inBowl = ['cup', 'truffle', 'almond', 'cup', 'heart', 'coin', 'truffle', 'cup', 'square', 'almond', 'shell', 'cup']; for (let i = 0; i < 12; i++) { const ringed = i < 8, a = i / (ringed ? 8 : 4) * TAU + (ringed ? 0 : 0.4), d = ringed ? 0.60 : 0.22, tilt = ringed ? 0.42 : 0.10; sweets(inBowl[i], xf(bx + Math.cos(a) * d, TOP + (ringed ? 0.52 : 0.60), bz + Math.sin(a) * d, -a + Math.PI / 2).multiply(xf(0, 0, 0, 0, 0.98, -tilt)).multiply(xf(0, 0, 0, r() * 6))); }
}
part('');

// ---- wing chairs by the fire --------------------------------------------------------------------------------------------------------
for (const q of [-1, 1]) use(at('parts/chair.part'), xf(q * 9.6, FL, -11.6, -q * 0.62));

// ---- the chandelier: a tent and a basket of cut glass on a gilt ring, eighteen candles ---------------------------------------------------
part('chand');
{
  const oct = new THREE.OctahedronGeometry(1, 0), Y = new THREE.Vector3(0, 1, 0), RY = 9.55, RR = 1.95, m = xf(0, 0, 0);
  const bead = (p, d, w, l) => { const q = new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(...nrm(d))); geo('crystal', oct, new THREE.Matrix4().compose(new THREE.Vector3(...p), q, new THREE.Vector3(w, l, w))); };
  // beads along a line, touching
  const string = (f, w, l) => { const n = 60, pts = Array.from({ length: n + 1 }, (_, i) => f(i / n)); let gone = 0, next = l; for (let i = 0; i < n; i++) { const d = add3(pts[i + 1], pts[i], -1), ln = Math.hypot(...d); while (next <= gone + ln) { bead(add3(pts[i], d, (next - gone) / ln), d, w, l); next += l * 2; } gone += ln; } };
  const drop = (x, y, z, s) => { bead([x, y - 0.05 * s, z], [0, 1, 0], 0.045 * s, 0.05 * s); bead([x, y - 0.30 * s, z], [0, 1, 0], 0.085 * s, 0.21 * s); };
  turn('gilt', pf(0.05, 13.9).l(0.05, CY - 0.6), 8, m); turn('gilt', pf(0.40, 13.20).band('laurel').c(0.46, 13.50, 0.2, 4).band('acanthus').thru([[0.62, 13.72], [0.80, 14.0]], 3).band().l(0.70, 13.95).l(0.10, 13.55).l(0.06, 14.1), 24, m);
  turn('gilt', pf(RR - 0.10, RY - 0.24).l(RR + 0.02, RY - 0.22).band('bead').c(RR + 0.04, RY - 0.10, 0.4, 3).band('guilloche').c(RR + 0.04, RY + 0.22, 0.12, 4).band('bead').c(RR + 0.02, RY + 0.34, 0.4, 3).band().l(RR - 0.10, RY + 0.36).l(RR - 0.10, RY - 0.24), 48, m);
  turn('gilt', pf(0, 7.42).thru([[0.12, 7.52], [0.10, 7.66]], 2).band('acanthus').thru([[0.30, 7.84], [0.40, 8.02]], 3).band('bead').c(0.38, 8.14, 0.5, 3).band().l(0.30, 8.14), 20, m); drop(0, 7.44, 0, 1.5);
  turn('gilt', pf(0.07, 8.1).l(0.07, 13.3), 6, m);
  for (let i = 0; i < 24; i++) {
    const a = (i + 0.5) / 24 * TAU, c = Math.cos(a), s = Math.sin(a);
    string((t) => { const r = 0.44 + (RR - 0.06 - 0.44) * Math.pow(t, 2.1), y = 13.24 - (13.24 - RY - 0.36) * t; return [c * r, y, s * r]; }, 0.050, 0.105);
    string((t) => { const r = RR - 0.04 - (RR - 0.42) * (1 - Math.cos(t * Math.PI / 2)) , y = RY - 0.26 - (RY - 0.26 - 8.12) * Math.sin(t * Math.PI / 2); return [c * r, y, s * r]; }, 0.050, 0.105);
    drop(c * (RR + 0.06), RY - 0.22, s * (RR + 0.06), 0.85); if (i % 2) drop(c * 0.66, 13.74, s * 0.66, 0.9);
  }
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, c = Math.cos(a), s = Math.sin(a), r = 3.5, y = RY + 0.36, a2 = (i + 1) / 12 * TAU, put = (q, h) => [c * q, h, s * q];
    geo('gilt', K.tube([put(RR + 0.02, RY), put(2.35, RY - 0.42), put(2.95, RY - 0.46), put(3.42, RY - 0.12), put(r, y - 0.10)], 0.058, { segs: 11, radial: 6, radiusAt: (t) => 1.25 - 0.4 * t }), null, SOFT); geo('gilt', K.tube([put(2.55, RY - 0.44), put(2.72, RY - 0.14), put(2.50, RY - 0.04), put(2.42, RY - 0.20)], 0.032, { segs: 9, radial: 5 }), null, SOFT);
    PAN(xf(c * r, y, s * r, 0, 1.06)); candle(c * r, y + 0.20, s * r, 0.80, 1.15);
    for (let k = 0; k < 5; k++) { const b = a + (k - 2) * 1.02; drop(c * r + Math.cos(b) * 0.27, y + 0.09, s * r + Math.sin(b) * 0.27, 0.62); } drop(c * r, y - 0.16, s * r, 0.9);
    string((t) => { const x = (c * (1 - t) + Math.cos(a2) * t) * r, z = (s * (1 - t) + Math.sin(a2) * t) * r; return [x, y + 0.02 - Math.sin(Math.PI * t) * 0.62, z]; }, 0.044, 0.092);
    if (i % 2) { const b = a + TAU / 24, X = Math.cos(b) * RR, Z = Math.sin(b) * RR; PAN(xf(X, RY + 0.36, Z, 0, 0.9)); candle(X, RY + 0.54, Z, 0.80, 1.05); }
  }
}
part('');

// ---- what the loader is told ---------------------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pic = (file, kind, o) => Object.assign({ file: at(file + '.png'), kind }, o), T = { tile: 1 };
const pics = {
  'trim-n': pic('trim/trim-n', 'two', T), 'trim-r': pic('trim/trim-r', 'two', { tile: 1, half: 1 }), 'orn-n': pic('orn/orn-n', 'two'), 'orn-r': pic('orn/orn-r', 'two', { half: 1 }),
  'chair-c': pic('parts/chair-c', 'colour', { half: 1 }), 'chair-n': pic('parts/chair-n', 'two'), 'chair-r': pic('parts/chair-r', 'two', { half: 1 }), 'sweets-c': pic('parts/sweets-c', 'colour'), 'sweets-n': pic('parts/sweets-n', 'two'), 'sweets-r': pic('parts/sweets-r', 'two'),
  'rug-c': pic('tex/rug-c', 'colour', { sharp: 8 }), 'veneer-c': pic('tex/veneer-c', 'colour', { sharp: 8, q: 86 }), 'veneer-r': pic('tex/veneer-r', 'two'), paint: pic('tex/paint', 'colour'), 'garden-c': pic('tex/garden-c', 'colour'), 'china-c': pic('tex/china-c', 'colour', T),
};
for (const [n, maps] of Object.entries({ wood: 'cnr', parquet: 'cnr', marble: 'cr', darkmarble: 'c', brick: 'cn', damask: 'cnr', velvet: 'cn', books: 'cnr' })) for (const k of maps) pics[n + '-' + k] = pic(`tex/${n}-${k}`, k === 'c' ? 'colour' : 'two', Object.assign({ tile: 1 }, (k === 'n' && /wood|parquet|books|brick|damask/.test(n)) || (k === 'c' && /brick|^marble/.test(n)) ? { half: 1 } : null, n === 'parquet' ? { sharp: 8 } : null));
module.exports = {
  lights, pivots, whole: ['plaster', 'silver', 'china'],
  pack: {
    flames, steam, fires: [{ at: [0, FL + 0.85, BZ - 0.70], w: 3.1, h: 2.9, n: 3, deep: 0.7 }],
    light: { gain: 15.5, k: 3, most: 8.5 }, mats, pics, env: { k: 3, env: { face: 512, sizes: 7 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-HX, FL, -HZ], [HX, CE, HZ]], probe: [0, 4.4, 1.5], floorY: FL, tableY: TOP, chandelierY: 7.8, bounds: { r: 14, y0: -4, y1: 12, tableS: 8.45, tableY: TOP, solid: [-1, 1].flatMap((q) => [[8.4, FL, -7.0, 12.7, 2.4, -2.9], [6.4, FL, -12.2, 10.8, -0.5, -8.9]].map((b) => (q > 0 ? b : [-b[3], b[1], b[2], -b[0], b[4], b[5]]))).concat([[4.8, TOP, -6.1, 7.4, 2.5, -3.5], [-7.3, TOP, 3.6, -4.8, 0.7, 6.0]]) },
      fog: '#05060c', fogDensity: 0, hemi: ['#ffe2c0', '#1a0d08'], lights: { hemi: 0.35, chand: 14, color: '#ffcb8f', fire: 1 }, glow: 1.0,
    },
  },
};
