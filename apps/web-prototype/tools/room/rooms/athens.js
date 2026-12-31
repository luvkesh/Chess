'use strict';
// The Painted Stoa of Athens, about 440 BC, on a bright afternoon. A long marble hall stands open on its far side
// (-z) between Doric columns; the sun comes in between them in blades and crosses the floor. Beyond lie the market
// place and the Acropolis, where the Parthenon is nearly finished (painted, ./athens/far.py). Behind the players the
// wall carries the great paintings the hall is named for, bronze shields over them, and in a niche in the middle
// stands Athena in gold and ivory.
// ../layout.js reads this; WORK lies in the folder that holds as/ (surfaces.py), aview/ (../view.py) and aparts/ (statue.py).
const path = require('path');
const L = require('../shapes.js');
const { mix, step, noise, stuffs } = require('../stuff.js');
const { BANDS, SPOTS, PLANTS } = require('./athens/pictures.js');
const FAR = require('./athens/far.json');
const { THREE, TAU, add3, rng, mat, part, geo, xf, use, sheet, plane, flat, outline, pf, sweep, turn, fluted, block, cbox, FLOORP, rect, circle } = L;
const at = (f) => path.join(L.work, '..', f);
const FL = -4.6, TOP = -0.46;                                                   // floor, table top
const CZ = -20.5, BZ = 23.5, EX = 55;                                           // the line of columns, the back wall, half the hall's length
const HC = 19, YA = FL + HC, CE = YA + 4.4;                                     // a column's height, what it carries, the ceiling
const COLS = [9.2, 19.4, 29.6, 39.8, 50.0];
const UP = [0, 1, 0], R = rng(5);
const lights = [], flames = [], fires = [], pivots = {}, moves = [];
L.sides((x, y, z) => (z < -12.5 ? 'n' : z > 12.5 ? 's' : x > 13 ? 'e' : x < -13 ? 'w' : ''));
const GROUND = { side: 'ground' }, ROOF = { side: 'roof' };

// ---- what things are made of: the light each gives back, and how the game draws it --------------------
const worked = (n, o) => Object.assign({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o);
const DRAWN = {
  marble: [[0.70, 0.635, 0.53], worked('marble', { gloss: 0.9 })],
  slab: [[0.665, 0.60, 0.50], worked('slab', { gloss: 1.1 })],
  art: [[0.50, 0.33, 0.25], worked('art', { gloss: 0.9 })],
  ring: [[0.21, 0.26, 0.245], worked('ring', { gloss: 0.9 })],
  wall: [[0.36, 0.27, 0.19], worked('wall', { gloss: 0.7 })],
  table: [[0.08, 0.03, 0.02], { c: 'table-c', n: 'table-n', r: 'table-r', gloss: 1.2, open: 0.3, top: 1 }],
  things: [[0.38, 0.27, 0.18], { c: 'things-c', n: 'things-n', r: 'things-r', gloss: 1.1, open: 0.3 }],
  cloth: [[0.55, 0.42, 0.30], { c: 'things-c', n: 'things-n', rough: 0.9, gloss: 0.4, thin: 0.35 }, { sheet: true }],
  leaf: [[0.13, 0.17, 0.07], { c: 'plants-c', r: 'plants-r', rk: 'cut', rough: 0.8, gloss: 1.0, thin: 0.45, sway: 0.20, most: 7 }, { sheet: true, cut: at('as/plants.cut') }],
  ember: [[0.05, 0.028, 0.018], { c: 'things-c', n: 'things-n', tint: [0.22, 0.16, 0.14], rough: 0.95, gloss: 0.3, glow: [1.25, 0.24, 0.02], most: 1 }],
  ghost: [[0.45, 0.45, 0.36], {}, { ghost: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe, lath } = stuffs(['clay', 'gloss', 'bronze', 'gold', 'olivewood', 'ebony', 'linen', 'red', 'ivory', 'fig', 'olive', 'grape', 'marble', 'silver', 'bark', 'soot']);

// The painted sheet. A run of a moulding takes a whole number of motifs from its band.
const PX = 2048, V = (y) => 1 - y / PX;
{
  const MOTIF = { scene: 512, palm: 256, key: 256, wave: 128, egg: 128, leaf: 128, bead: 64, laurel: 128, tongue: 2048 / 48, rays: 2048 / 24 }, bands = {};
  for (const [n, [y, h]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m: MOTIF[n], n: PX / MOTIF[n] };
  for (const [n, y0, y1] of [['gold', 521, 527], ['blue', 737, 742], ['red', 842, 845], ['black', 1185, 1188]]) bands[n] = { v0: V(y1), v1: V(y0), h: y1 - y0, m: 4, n: 512 };   // stripes, for fillets
  L.trims({ w: 1, bands });
}
// a flat piece of a band: its whole height over the height h, from dot u0 on
const painted = (band, o, u, v, w, h, u0, opt) => { const [y, high] = BANDS[band], px = high / h; plane('art', o, u, v, w, h, Object.assign({ uv: (s, t) => [((u0 || 0) + s * w * px) / PX, V(y + 1.5 + (high - 3) * (1 - t))] }, opt)); };
const spot = (name, a, b) => { const [x, y, w, h] = SPOTS[name]; return [(x + 3 + (w - 6) * a) / PX, V(y + 3 + (h - 6) * (1 - b))]; };
const CLAY = [1.05, 1.32, 1.30], MB = { tile: 9 };                                                         // marble, a picture every nine units
const down = (m, x0, z0, x1, z1, y, o) => plane(m, [x0, y, z0], [1, 0, 0], [0, 0, 1], x1 - x0, z1 - z0, o);   // a face looking down

// ---- light -----------------------------------------------------------------------------------------------
const AZ = 57 * Math.PI / 180, EL = 34 * Math.PI / 180, SUN = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL)];
lights.push([2, ...SUN, 0.010, 8.8, 7.5, 5.7, 0, 0, 0, 0, 0, 0]);
lights.push([1, -52, 15.4, -18.6, 0, 19, 17.4, 14.6, 104, 0, 0, 0, 1.5, 0.56, 0]);      // what a bright day outside throws into the hall: from high up between the columns, onto the paintings
lights.push([1, -3, 9.6, BZ - 5.2, 0, 17, 14.6, 11, 6, 0, 0, 0, 1.6, 1.2, 0]);           // and on Athena
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);

// ---- the floor: slabs of marble, a mosaic of pebbles round the table ----------------------------------------
const RI = 11.6, RO = 17.6, ZN = CZ - 2.2;
const paving = (x0, z0, x1, z1, y, o) => plane('slab', [x0, y, z1], [1, 0, 0], [0, 0, -1], x1 - x0, z1 - z0, Object.assign({ uv: (s, t) => [mix(x0, x1, s) / 10.2, -mix(z1, z0, t) / 10.2] }, GROUND, o));
{
  const X = 20.4, hole = (r, n) => { const p = new THREE.Path(); circle(r, n).forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; }, uv = (x, y) => [x / 10.2, y / 10.2];
  const s = outline([[-X, -BZ], [X, -BZ], [X, -ZN], [-X, -ZN]]); s.holes.push(hole(RO, 96));
  flat('slab', s, [0, FL, 0], [1, 0, 0], [0, 0, -1], Object.assign({ uv, k: 1.2 }, GROUND));
  for (const q of [-1, 1]) paving(q > 0 ? X : -EX, ZN, q > 0 ? EX : -X, BZ, FL, { k: 0.7 });
  const mid = new THREE.Shape(); circle(RI, 72).forEach(([x, y], i) => (i ? mid.lineTo(x, y) : mid.moveTo(x, y))); flat('slab', mid, [0, FL, 0], [1, 0, 0], [0, 0, -1], Object.assign({ uv, k: 0.8 }, GROUND));
  const N = 8; for (let i = 0; i < N; i++) {                                     // four pictures go round, each cut in two
    const a0 = i / N * TAU, a1 = (i + 1) / N * TAU, P = (s, t) => { const a = mix(a1, a0, s), r = mix(RI, RO, t); return [Math.cos(a) * r, FL, Math.sin(a) * r]; };
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (let k = 0; k <= 12; k++) for (const t of [0, 1]) { const p = P(k / 12, t); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); }
    sheet('ring', P, 12, 1, x1 - x0, z1 - z0, Object.assign({ at: (s, t) => { const p = P(s, t); return [p[0] - x0, p[2] - z0]; }, uv: (s, t) => [(1 - s) * 0.5 + (i % 2) * 0.5, 0.004 + 0.992 * t], k: 1.2, flip: true }, GROUND));
  }
}
// three steps down to the terrace in front, its paving, and the wall it ends at
const YT = FL - 3.0, ZT = -37.5;
for (let i = 0; i < 3; i++) cbox('marble', 2 * EX + 8, 1.0, 1.5, [0, FL - 0.5 - i, ZN - 0.75 - i * 1.45], Object.assign({ skip: 'bu', k: 0.4 }, MB, GROUND));
paving(-EX - 4, ZT, EX + 4, ZN - 2.9, YT, { k: 0.5, tint: [0.95, 0.92, 0.87] });
cbox('marble', 2 * EX + 8, 1.7, 1.2, [0, YT + 0.85, ZT - 0.6], Object.assign({ skip: 'u', k: 0.4 }, MB, GROUND));
cbox('marble', 2 * EX + 8.4, 0.28, 1.6, [0, YT + 1.84, ZT - 0.6], Object.assign({ skip: '', k: 0.4 }, MB, GROUND));

// ---- the columns -----------------------------------------------------------------------------------------
const RB = 1.55, RT = 1.19, HS = 17.05;
function column(x, z, fine) {
  const nf = 20, y0 = FL, rad = (t) => mix(RB, RT, t) + 0.05 * Math.sin(Math.PI * t), u0 = R() * 7;
  fluted('marble', xf(x, y0, z), HS, nf, rad, { seg: fine ? 4 : 2, nv: fine ? 6 : 3, tile: 9, u0 });
  const m = xf(x, y0 + HS, z), n = fine ? 30 : 14, stone = (t, r) => [u0 + t, r.d / 9];
  // grooves under the head, painted rings, the cushion, and the slab on it
  turn('marble', pf(RT - 0.06, -0.55).l(RT - 0.09, -0.52).l(RT - 0.09, -0.46).l(RT + 0.02, -0.42).l(RT + 0.02, 0.02).l(RT + 0.07, 0.04), n, m, { uv: stone });
  turn('art', pf(RT + 0.05, 0.03).band('red').l(RT + 0.10, 0.12).band('gold').l(RT + 0.14, 0.17).band('blue').l(RT + 0.19, 0.26), n, m);
  turn('marble', pf(RT + 0.17, 0.26).thru([[RT + 0.42, 0.56], [RT + 0.60, 0.86], [RT + 0.64, 1.02], [RT + 0.56, 1.10]], fine ? 3 : 2).l(RT + 0.4, 1.10), n, m, { uv: stone });
  block('marble', 3.9, 0.85, 3.9, m.clone().multiply(xf(0, 1.10 + 0.425, 0)), { r: 0.045, tile: 9 });
}
for (const [i, x] of COLS.entries()) for (const q of [-1, 1]) column(q * x, CZ, i < 2);
for (const q of [-1, 1]) column(q * (EX + 5.4), CZ, false);

// ---- what they carry: a beam, a frieze of palmettes, and the ceiling's edge. The same runs round the hall ----
const HB = 2.0, HF = 1.7;                                                       // beam, frieze
function carried(o, u, w, opt) {                                                // from the corner o along u
  const y = (d) => add3(o, UP, d); plane('marble', y(0), u, UP, w, HB - 0.32, Object.assign({}, MB, opt)); painted('bead', y(HB - 0.32), u, UP, w, 0.32, 0, opt); painted('palm', y(HB), u, UP, w, HF, 0, opt);
}
const CROWN = () => pf(0, HB + HF).band('leaf').c(0.34, CE - YA - 0.10, -0.2, 4).band('gold').l(0.42, CE - YA - 0.04).l(0.42, CE - YA + 0.05);
for (let i = 0; i < 6; i++) { const w = 2 * EX / 6, x = -EX + i * w; carried([x, YA, CZ + 1.45], [1, 0, 0], w, { k: 0.7, side: 'n' }); }
down('marble', -EX - 9, CZ - 1.45, EX + 9, CZ + 1.45, YA, Object.assign({ k: 0.5, side: 'n' }, MB));
// its outside: beam, red band, the frieze's blocks, the edge of the roof
{
  const z = CZ - 1.45, X = EX + 9, y = (d) => [X, YA + d, z]; plane('marble', y(0), [-1, 0, 0], UP, 2 * X, HB, Object.assign({ k: 0.3, side: 'n' }, MB)); plane('art', y(HB), [-1, 0, 0], UP, 2 * X, 0.2, { uv: () => [0.3, V(843)], k: 0.2, side: 'n' }); plane('marble', y(HB + 0.2), [-1, 0, 0], UP, 2 * X, 2.2, Object.assign({ k: 0.3, side: 'n' }, MB));
  for (let i = 0; i * 2.55 < X; i++) for (const q of i ? [-1, 1] : [1]) for (const d of [-0.5, 0, 0.5]) plane('art', [q * i * 2.55 + d + 0.19, YA + HB + 0.2, z - 0.10], [-1, 0, 0], UP, 0.38, 2.1, { vert: true, uv: () => [0.3, V(739)], side: 'n' });
  sweep('marble', [[X, z], [-X, z]], false, pf(0, HB + 2.4).l(1.5, HB + 2.55).l(1.5, HB + 3.1).c(1.75, HB + 3.6, 0.3, 3).l(-1.6, HB + 4.4), { O: [0, YA, 0], U: [1, 0, 0], V: [0, 0, 1], N: UP }, { vert: true, every: 8, tile: 9, side: 'n' });
}
sweep('art', [[-EX, CZ + 1.45], [EX, CZ + 1.45]], false, CROWN(), FLOORP(YA), { vert: true, every: 6, side: 'n' });

// ---- the ceiling: beams across the hall, between them coffers with gilt stars -------------------------------
{
  const z0 = CZ + 1.45, D = BZ - z0, apart = 5.1, w = 1.1, h = 1.15, nb = 10, rows = 20, cell = (apart - w) / 2, dz = D / rows, e = 0.24, d = 0.55, O = Object.assign({ vert: true }, MB, ROOF);
  for (let i = -nb; i <= nb; i++) {
    const x = i * apart; for (const q of [-1, 1]) { const o = [x + q * w / 2, CE - h, q > 0 ? BZ : z0], u = [0, 0, -q]; plane('marble', o, u, UP, D, h - 0.3, Object.assign({ nu: 9 }, O)); painted('tongue', add3(o, UP, h - 0.3), u, UP, D, 0.3, 0, Object.assign({ vert: true, nu: 9 }, ROOF)); }
    plane('art', [x - w / 2, CE - h, z0], [1, 0, 0], [0, 0, 1], w, D, Object.assign({ vert: true, nv: 9, uv: (s, t) => [t * D * 100 / PX, V(BANDS.key[0] + 2 + (BANDS.key[1] - 4) * s)] }, ROOF));
  }
  for (let i = -nb; i < nb; i++) for (let k = 0; k < 2; k++) for (let j = 0; j < rows; j++) {
    const x = i * apart + w / 2 + k * cell, z = z0 + j * dz, x1 = x + cell, z1 = z + dz, star = Object.assign({ vert: true, uv: (s, t) => spot('star', s, t) }, ROOF);
    if (Math.abs(i + 0.5) > 4) { down('art', x, z, x1, z1, CE, star); continue; }
    down('marble', x, z, x1, z + e, CE, O); down('marble', x, z1 - e, x1, z1, CE, O); down('marble', x, z + e, x + e, z1 - e, CE, O); down('marble', x1 - e, z + e, x1, z1 - e, CE, O);
    const side = (o, u, l) => plane('marble', o, u, UP, l, d, Object.assign({ flip: true }, O)); side([x1 - e, CE, z + e], [-1, 0, 0], cell - 2 * e); side([x + e, CE, z1 - e], [1, 0, 0], cell - 2 * e); side([x + e, CE, z + e], [0, 0, 1], dz - 2 * e); side([x1 - e, CE, z1 - e], [0, 0, -1], dz - 2 * e);
    down('art', x + e, z + e, x1 - e, z1 - e, CE + d, star);
  }
}
for (const q of [-1, 1]) down('marble', q > 0 ? 51 : -EX, CZ + 1.45, q > 0 ? EX : -51, BZ, CE, Object.assign({ vert: true }, MB, ROOF));
plane('marble', [EX + 9, YA + HB + HF, BZ + 0.5], [-1, 0, 0], UP, 2 * EX + 18, 4, Object.assign({ vert: true, side: 'n' }, MB));    // behind the crown: no sky comes in over the wall
plane('marble', [-EX - 9, CE + 1.0, BZ + 6], [1, 0, 0], [0, 0, -1], 2 * EX + 18, BZ + 6 - CZ + 3, Object.assign({ vert: true, side: 'n' }, MB));   // the roof, to keep the sky out

// ---- the painted wall ----------------------------------------------------------------------------------------
const NW = 4.8, NH = 17.0, ND = 3.4;                                            // the niche: half its width, its height and depth
const DARK = [0.27, 0.33, 0.44], BLUE = [0.10, 0.19, 0.44], ORDER = { half: [9.2, 29.6, 50.0] };
const PIC = { x: [19.4, 39.8], w: 16.6, h: 8.3, y: 6.7 };                       // the paintings: their middles, size, foot over the floor
for (const q of [-1, 1]) {
  const wall = (m, x0, x1, y0, y1, o) => plane(m, [q > 0 ? x1 : -x0, FL + y0, BZ], [-1, 0, 0], UP, x1 - x0, y1 - y0, Object.assign({ k: 0.7 }, MB, o)), OCHRE = { tint: [0.98, 0.74, 0.46] };
  for (const [x0, x1] of [[NW, 9.2], [9.2, 29.6], [29.6, 50], [50, EX]]) {
    wall('slab', x0, x1, 0, 4.4, { tint: DARK, tile: 10.2 }); painted('wave', [q > 0 ? x1 : -x0, FL + 4.4, BZ], [-1, 0, 0], UP, x1 - x0, 0.75, 0, { k: 0.7 });
    if (x1 - x0 < 10) wall('marble', x0, x1, 5.15, HC, OCHRE);
    else { const c = (x0 + x1) / 2, a = c - PIC.w / 2, b = c + PIC.w / 2, y = PIC.y, Y = y + PIC.h; wall('marble', x0, x1, 5.15, y, OCHRE); wall('marble', x0, x1, Y, HC, OCHRE); wall('marble', x0, a, y, Y, OCHRE); wall('marble', b, x1, y, Y, OCHRE); }
  }
  PIC.x.forEach((c, i) => {                                                     // four paintings on one sheet, each in a frame of gilt and meander
    const j = q < 0 ? i : 2 + i, o = [q * c + PIC.w / 2, FL + PIC.y, BZ], sx = j % 2 / 2, sy = 1 - (j >> 1) * 0.5; plane('wall', add3(o, [0, 0, -1], 0.02), [-1, 0, 0], UP, PIC.w, PIC.h, { k: 1.0, uv: (s, t) => [sx + 0.002 + 0.496 * s, sy - 0.498 + 0.496 * t] });
    const w = PIC.w / 2, y0 = FL + PIC.y, P = [[q * c - w, y0], [q * c - w, y0 + PIC.h], [q * c + w, y0 + PIC.h], [q * c + w, y0]];
    sweep('art', P, true, pf(0.70, 0).band('gold').l(0.70, 0.10).l(0.62, 0.16).band('key').l(0, 0.16).band('gold').l(0, 0), { O: [0, 0, BZ], U: [1, 0, 0], V: UP, N: [0, 0, -1] }, { k: 1 });
    for (const [n, x] of [[['owl', 'lion', 'ship', 'bull'][j], 0], [['dolphin', 'horse', 'sun', 'dolphin'][j], -5.4], [['sun', 'dolphin', 'horse', 'lion'][j], 5.4]]) {   // bronze shields over them
      const m = xf(q * c + x, FL + 17.05, BZ - 0.06).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)), r = 1.32;
      made('bronze', pf(r, 0).l(r, 0.06).c(r - 0.06, 0.12, 0.4, 2).l(r - 0.20, 0.12).l(r - 0.22, 0.10).c(r * 0.68, 0.25, 0.1, 2), 28, m, { k: 0.5 });
      sheet('art', (s, t) => { const a = s * TAU, d = t * r * 0.70, p = new THREE.Vector3(Math.cos(a) * d, 0.245 + 0.08 * (1 - (d / r) ** 2), Math.sin(a) * d).applyMatrix4(m); return [p.x, p.y, p.z]; }, 28, 2, 1, 1, { vert: true, uv: (s, t) => { const a = s * TAU; return spot(n, 0.5 - Math.cos(a) * t * 0.49, 0.5 - Math.sin(a) * t * 0.49); } });
    }
  });
  wall('marble', 0, NW, NH, HC, OCHRE);
  carried([q > 0 ? EX : 0, YA, BZ - 0.02], [-1, 0, 0], EX, { k: 0.6 });
  sweep('art', q > 0 ? [[EX, BZ], [0, BZ]] : [[0, BZ], [-EX, BZ]], false, CROWN(), FLOORP(YA), { vert: true, every: 6 });
  // the bench at its foot
  cbox('marble', EX - 6.4, 0.34, 2.1, [q * (EX + 6.4) / 2, FL + 1.60, BZ - 1.0], Object.assign({ skip: 'b', k: 0.6 }, MB));
  cbox('marble', EX - 6.7, 1.43, 1.7, [q * (EX + 6.7) / 2, FL + 0.715, BZ - 0.85], Object.assign({ skip: 'bu', k: 0.5 }, MB));
  // half columns with scrolled heads
  for (const x of ORDER.half) {
    const m = xf(q * x, FL, BZ - 0.1), r0 = 0.98, r1 = 0.82, h = HC - 0.95, A = [Math.PI, TAU], fine = x < 30;
    turn('marble', pf(1.34, 0).l(1.34, 0.18).c(1.34, 0.46, 0.5, 4).l(1.12, 0.50).c(1.12, 0.68, -0.4, 3).c(1.10, 0.90, 0.5, 4).l(r0 + 0.03, 0.94), 12, m, { arc: A, uv: (t, r) => [t, r.d / 9] });
    fluted('marble', xf(q * x, FL + 0.94, BZ - 0.1), h - 0.94, 12, (t) => mix(r0, r1, t), { arc: [0, Math.PI], depth: 0.11, fillet: 0.14, seg: fine ? 4 : 2, nv: 3, tile: 9, u0: R() * 5 });
    turn('art', pf(r1 - 0.02, h - 0.1).band('gold').l(r1 + 0.08, h).band('egg').c(r1 + 0.32, h + 0.42, 0.35, 4), 14, m, { arc: A });
    block('marble', 2.7, 0.30, 1.6, m.clone().multiply(xf(0, h + 0.80, -0.35)), { tile: 9, r: 0.05 });
    const O = [q * x, FL + h + 0.40, BZ - 1.22];
    for (const k of [-1, 1]) {
      const sp = []; for (let i = 0; i <= 26; i++) { const t = i / 26, a = Math.PI / 2 - t * 2.4 * TAU, r = 0.52 * Math.pow(0.12, t); sp.push([k * (1.12 - Math.cos(a) * r), Math.sin(a) * r]); } if (k > 0) sp.reverse();
      sweep('things', sp, false, pf(-0.055, 0).l(-0.04, 0.09).l(0.04, 0.09).l(0.055, 0), { O, U: [1, 0, 0], V: UP, N: [0, 0, -1] }, { smooth: true, vert: true, uv: (s, r) => of('gold')(s, 0.4) });
      geo('marble', new THREE.CylinderGeometry(0.50, 0.50, 1.1, 14).rotateX(Math.PI / 2), xf(q * x + k * 1.12, O[1], O[2] + 0.55), { uvk: 0.1 }); geo('things', new THREE.SphereGeometry(0.09, 8, 6), xf(q * x + k * 1.12, O[1], O[2] - 0.04), lump('gold'));
    }
    block('marble', 2.24, 0.30, 0.9, xf(q * x, O[1] + 0.33, O[2] + 0.47), { tile: 9, r: 0.02 });
  }
}
// the niche, deep blue, gilt round its edge, and Athena on her plinth
{
  const y = FL, z1 = BZ + ND, B = { k: 0.8, tint: BLUE, tile: 10.2 }; plane('slab', [NW, y, z1], [-1, 0, 0], UP, 2 * NW, NH, B);
  for (const q of [-1, 1]) plane('slab', [q * NW, y, q > 0 ? BZ : z1], [0, 0, q], UP, ND, NH, B);
  down('art', -NW, BZ, NW, z1, y + NH, { k: 0.5, uv: (s, t) => spot('star', (s * 3) % 1, t) }); paving(-NW, BZ, NW, z1, FL, { side: 's', k: 0.6 });
  sweep('art', [[-NW, 0], [-NW, NH], [NW, NH], [NW, 0]], false, pf(1.12, 0).band('gold').l(1.12, 0.22).l(0.98, 0.40).band('key').l(0.34, 0.40).band('leaf').c(0, 0.22, 0.3, 4).band('gold').l(0, 0), { O: [0, FL, BZ], U: [1, 0, 0], V: UP, N: [0, 0, -1] }, { vert: true, every: 3 });
}

// ---- the hall's two ends: a tall bronze door in each -----------------------------------------------------------
for (const q of [-1, 1]) {
  const X = q * EX, u = [0, 0, q], z = q > 0 ? CZ - 1.4 : BZ, w = BZ - CZ + 1.4, side = q > 0 ? 'e' : 'w', S = { side, k: 0.35 }, DZ = 1.5, dw = 4.1, dh = 13.4, at_ = (d, y) => add3([X, FL + y, z], u, d), mid = Math.abs(DZ - z);
  for (const [a, b] of [[0, mid - dw], [mid + dw, w]]) { plane('slab', at_(a, 0), u, UP, b - a, 4.4, Object.assign({ tint: DARK, tile: 10.2 }, S)); painted('wave', at_(a, 4.4), u, UP, b - a, 0.75, 0, S); plane('marble', at_(a, 5.15), u, UP, b - a, HC - 5.15, Object.assign({ tint: [0.98, 0.74, 0.46] }, MB, S)); }
  plane('marble', at_(mid - dw, dh), u, UP, 2 * dw, HC - dh, Object.assign({ tint: [0.98, 0.74, 0.46] }, MB, S)); carried([X, YA, z], u, w, S); sweep('art', q > 0 ? [[X, CZ], [X, BZ]] : [[X, BZ], [X, CZ]], false, CROWN(), FLOORP(YA), { vert: true, every: 8, side });
  const F = { O: at_(mid, 0), U: u, V: UP, N: [-q, 0, 0] }; sweep('art', [[-dw, 0], [-dw, dh], [dw, dh], [dw, 0]], false, pf(0.86, 0).band('gold').l(0.86, 0.2).l(0.74, 0.34).band('laurel').c(0, 0.24, 0.05, 2).band('gold').l(0, -0.8), F, { vert: true, every: 4 });
  const D = new THREE.Matrix4().makeBasis(new THREE.Vector3(...u), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-q, 0, 0)).setPosition(...at_(mid, 0)), T = (x, y, z_) => D.clone().multiply(xf(x, y, z_));
  for (const k of [-1, 1]) { stick('bronze', dw - 0.04, dh, 0.3, T(k * dw / 2, dh / 2, -0.75), { k: 0.4 }); for (let i = 0; i < 4; i++) { stick('bronze', dw - 1.0, dh / 4 - 0.8, 0.2, T(k * dw / 2, (i + 0.5) * dh / 4, -0.6), { r: 0.08 }); if (i === 2) { const m = T(k * dw / 2, (i + 0.5) * dh / 4, -0.48).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)); made('gold', pf(0.62, 0).l(0.62, 0.08).l(0.50, 0.12).c(0.46, 0.05, 0.3, 3).l(0.30, 0.05).c(0, 0.28, 0.4, 4), 20, m); } } for (let i = 0; i <= 4; i++) for (let j = 0; j < 5; j++) geo('things', new THREE.SphereGeometry(0.12, 6, 3, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), T(k * (0.5 + j * (dw - 1.0) / 4), 0.35 + i * (dh - 0.7) / 4, -0.6), lump('gold')); }
}
// beyond the ends the terrace is closed by low walls
for (const q of [-1, 1]) cbox('marble', 1.4, 6.0, 15, [q * (EX + 4.6), YT + 3.0, ZT + 6.9], Object.assign({ skip: 'u', k: 0.3 }, MB, GROUND));

// ---- the table: black gloss with figures left in the colour of the clay, on a bronze base with lions' legs ------
part('table');
const TR = 10.6;
{
  const s = new THREE.Shape(); circle(TR - 0.14, 128).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); const h = new THREE.Path(); rect(-4.9, -4.9, 4.9, 4.9).forEach(([x, y], i) => (i ? h.lineTo(x, y) : h.moveTo(x, y))); h.closePath(); s.holes.push(h);
  flat('table', s, [0, TOP, 0], [1, 0, 0], [0, 0, -1], { uv: (x, y) => [0.5 + x / (2 * TR), 0.5 + y / (2 * TR)], k: 1.6 });
  // the edge: a gilt lip, eggs and darts, a bead
  const n = 128, y = TOP; made('gold', pf(TR - 0.05, -0.10).c(TR - 0.02, -0.03, 0.4, 3).c(TR - 0.14, 0, 0.5, 4), 112, xf(0, y, 0), { k: 0.3 });
  turn('art', pf(TR - 0.34, -0.56).band('egg').c(TR - 0.05, -0.10, 0.28, 5), n, xf(0, y, 0), { k: 1 }); made('gold', pf(TR - 0.5, -0.70).l(TR - 0.36, -0.70).c(TR - 0.34, -0.56, 0.5, 4), 112, xf(0, y, 0), { k: 0.3 });
  made('ebony', pf(1.5, -0.70).l(TR - 0.48, -0.70), 64, xf(0, y, 0), { k: 0.2 });
  // the drum it rests on, and the step under it
  made('bronze', pf(6.3, 0).l(6.3, 0.34).c(6.1, 0.52, 0.4, 3).l(5.2, 0.60).c(4.5, 1.1, -0.35, 5).l(4.1, 2.0).c(4.3, 2.9, 0.1, 4).l(5.4, 3.34).l(5.7, 3.46), 44, xf(0, FL, 0), { k: 0.2 });
  turn('art', pf(4.09, 1.62).band('gold').l(4.14, 1.66).band('laurel').l(4.14, 2.28).band('gold').l(4.09, 2.32), 44, xf(0, FL, 0));
}
for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * TAU; use(at('aparts/leg.part'), xf(Math.sin(a) * 7.1, FL, Math.cos(a) * 7.1, a)); }
cbox('ghost', 9.9, 0.44, 9.9, [0, TOP + 0.22, 0], { skip: 'u', vert: true });    // the board, which the game draws itself
part('');
// small things on it, out of the way of the pieces
part('ontable');
{ // near on the left a lamp of black clay, its wick alight
  const x = -7.0, z = 6.4, m = xf(x, TOP, z, 0.7, 1.15), T = (...a) => m.clone().multiply(xf(...a));
  made('clay', pf(0.42, 0).l(0.42, 0.05).c(0.62, 0.20, -0.25, 4).c(0.52, 0.42, -0.35, 5).l(0.44, 0.44).c(0.40, 0.40, 0.3, 2).l(0.16, 0.37).l(0.14, 0.30), 26, m, { tint: CLAY }); made('gloss', pf(0.605, 0.15).c(0.605, 0.27, 0.12, 2), 26, m); made('gold', pf(0.50, 0.425).c(0.46, 0.455, 0.4, 3).l(0.42, 0.43), 26, m);
  pipe('clay', [[0.45, 0.24, 0], [0.80, 0.24, 0], [1.02, 0.31, 0]], 0.15, m, { segs: 6, radial: 9, tint: CLAY }); made('gloss', pf(0.155, 0).c(0.17, 0.10, 0.3, 3).l(0.12, 0.11).l(0.08, 0.04), 12, T(1.02, 0.29, 0)); pipe('clay', [[-0.52, 0.18, 0], [-0.84, 0.22, 0], [-0.90, 0.42, 0], [-0.70, 0.52, 0], [-0.50, 0.38, 0]], 0.06, m, { segs: 10, radial: 6, tint: CLAY });
  const w = new THREE.Vector3(1.02, 0.42, 0).applyMatrix4(m); flames.push([w.x, w.y + 0.02, w.z, 'ontable']); burn(w.x, w.y + 0.22, w.z, 0.09, [92, 42, 13], true);
  for (const [cx, cz, r] of [[0.1, -1.0, 0.3], [0.55, -0.85, 1.2], [0.32, -0.60, 2.2]]) { const c = T(cx, 0, cz, r); made('silver', pf(0.20, 0).c(0.20, 0.05, 0.6, 3).l(0.17, 0.045).l(0, 0.05), 18, c); geo('things', new THREE.SphereGeometry(0.09, 8, 5).scale(1, 0.35, 1.25), c.clone().multiply(xf(0, 0.045, 0)), lump('silver')); }
}
{ // near on the right a roll of papyrus, half open, a tablet of wax and a stylus
  const m = xf(7.0, TOP, 6.2, -0.45), w = 1.7, l = 1.9, rl = 0.125, v3 = new THREE.Vector3(), T = (x, y, z) => v3.set(x, y, z).applyMatrix4(m).toArray(), Y = (s, t) => 0.035 + 0.025 * Math.sin(s * 9) * (1 - Math.abs(2 * s - 1)) + 0.04 * Math.pow(Math.abs(2 * t - 1), 6), paper = [1.0, 0.86, 0.62], q = of('linen');
  sheet('things', (s, t) => T((s - 0.5) * l, Y(s, t), (0.5 - t) * w), 14, 6, 1, 1, { vert: true, tint: paper, uv: (s, t) => q(s * 1.4, t * 1.2) });
  const r = rng(9), ink = of('ebony')(0.5, 0.5); for (let c = 0; c < 3; c++) for (let i = 0; i < 11; i++) { let x = 0.10 + c * 0.29; const x1 = x + 0.245 - (i === 10 ? 0.12 : 0.02 * r()); while (x < x1) { const n = 0.025 + 0.05 * r(), t0 = 0.88 - i * 0.072; sheet('things', (s, t) => { const S = x + n * s, U = t0 + 0.022 * t, p = T((S - 0.5) * l, Y(S, U) + 0.006, (0.5 - U) * w); return p; }, 1, 1, 1, 1, { vert: true, uv: () => ink }); x += n + 0.012; } }
  for (const k of [-1, 1]) { const mm = m.clone().multiply(xf(k * (l / 2 + rl * 0.6), rl + 0.01, 0, 0, 1, Math.PI / 2)); made('linen', pf(rl, -w / 2 - 0.02).l(rl, w / 2 + 0.02), 14, mm, { tint: paper }); made('olivewood', pf(0, -w / 2 - 0.18).l(0.05, -w / 2 - 0.16).l(0.05, w / 2 + 0.16).l(0, w / 2 + 0.18), 8, mm); }
}
{ // far on the right a wine cup of silver, wide and shallow, full of figs, grapes and olives
  const x = 6.9, z = -6.3, r = rng(31), b = xf(x, TOP, z, 0.4, 1.12);
  made('silver', pf(0.42, 0).l(0.42, 0.05).c(0.14, 0.14, -0.3, 4).l(0.12, 0.34).thru([[0.50, 0.46], [0.92, 0.62], [1.12, 0.84]], 4).l(1.08, 0.86).thru([[0.86, 0.68], [0.4, 0.54], [0, 0.50]], 3), 32, b); made('gold', pf(1.115, 0.80).c(1.10, 0.875, 0.4, 3).l(1.06, 0.85), 32, b); for (const k of [-1, 1]) pipe('silver', [[0.98, 0.66, -0.28 * k], [1.40, 0.76, -0.24 * k], [1.44, 0.80, 0.20 * k], [0.98, 0.68, 0.28 * k]].map(([a, y, c]) => [a * k, y, c]), 0.045, b, { segs: 14, radial: 6 });
  for (const [px, pz, a] of [[-0.42, 0.30, 0.3], [0.02, 0.52, 1.6], [-0.16, -0.10, 2.8], [-0.62, -0.22, 4]]) made('fig', pf(0, 0).thru([[0.17, 0.03], [0.27, 0.17], [0.23, 0.33], [0.10, 0.44]], 3).l(0.045, 0.54).l(0.05, 0.60).l(0, 0.60), 14, b.clone().multiply(xf(px, 0.62 + (px > -0.3 && pz < 0.2 ? 0.16 : 0), pz, a, 1.05, 0.5 * Math.sin(a), 0.4 * Math.cos(a))), { tint: [2.0 + 0.8 * r(), 1.55, 1.9] });
  for (let i = 0; i < 30; i++) { const t = i / 30, a = i * 2.4, d = 0.34 * Math.sqrt(1 - t * 0.7) * Math.sqrt(r() * 0.6 + 0.4); geo('things', new THREE.SphereGeometry(0.118, 7, 5), b.clone().multiply(xf(0.48 + Math.cos(a) * d + t * 0.34, 0.80 + 0.12 * (1 - t) + 0.14 * r() - t * 0.10, -0.20 + Math.sin(a) * d)), lump('olive', [1.9 + 0.5 * r(), 2.3, 1.1])); } pipe('bark', [[0.30, 0.95, -0.28], [0.22, 1.12, -0.36], [0.10, 1.20, -0.50]], 0.022, b, { segs: 5, radial: 5 });
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + 1; geo('things', new THREE.SphereGeometry(0.075, 7, 5).scale(1, 1.3, 1), b.clone().multiply(xf(0.42 + 0.26 * Math.cos(a), 0.74 + 0.05 * r(), 0.42 + 0.20 * Math.sin(a), r() * 6, 1, 1.2)), lump('olive', [1.0 + 0.7 * r(), 1.1, 0.8])); }
}
{ // far on the left a jug and an owl of silver
  const m = xf(-7.0, TOP, -6.3, 0.5, 1.0);
  made('gloss', pf(0.36, 0).l(0.36, 0.06).c(0.30, 0.10, 0.3, 2).thru([[0.46, 0.34]], 3), 28, m); turn('art', pf(0.46, 0.34).band('scene').thru([[0.56, 0.62], [0.50, 0.98]], 5), 28, m); turn('art', pf(0.50, 0.98).band('tongue').c(0.24, 1.22, 0.25, 4), 28, m); made('gloss', pf(0.24, 1.22).thru([[0.19, 1.42], [0.24, 1.60], [0.33, 1.70]], 3).l(0.30, 1.715).l(0.18, 1.58), 28, m); pipe('gloss', [[-0.28, 1.66, 0], [-0.52, 1.72, 0], [-0.60, 1.40, 0], [-0.48, 0.96, 0]], 0.05, m, { segs: 12, radial: 6 });
}
part('');

// ---- Athena in her niche --------------------------------------------------------------------------------------
{
  const z = BZ + 0.75, h = 1.7, S = 1.04, m = xf(0, FL + h, z, Math.PI, S); cbox('marble', 7.4, h - 0.5, 4.4, [0, FL + (h - 0.5) / 2, z + 0.1], Object.assign({ skip: 'u' }, MB)); cbox('marble', 7.9, 0.5, 4.9, [0, FL + h - 0.25, z + 0.1], Object.assign({ skip: '' }, MB)); painted('leaf', [3.7, FL + h - 0.86, z - 2.11], [-1, 0, 0], UP, 7.4, 0.34, 0);
  use(at('aparts/athena.part'), m);
  const sh = m.clone().multiply(xf(2.75, 2.32, 0.35, -0.55)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.08)), r = 2.3;
  made('gold', pf(r, -0.10).l(r, 0.02).c(r - 0.08, 0.11, 0.4, 3).l(r - 0.36, 0.13).l(r - 0.40, 0.08).c(r * 0.62, 0.40, 0.12, 5), 48, sh); sheet('art', (s, t) => { const a = s * TAU, d = t * r * 0.64, p = new THREE.Vector3(Math.cos(a) * d, 0.385 + 0.16 * (1 - (d / (r * 0.64)) ** 2), Math.sin(a) * d).applyMatrix4(sh); return p.toArray(); }, 40, 4, 1, 1, { vert: true, flip: false, uv: (s, t) => { const a = s * TAU; return spot('sun', 0.5 + Math.cos(a) * t * 0.49, 0.5 - Math.sin(a) * t * 0.49); } }); made('gold', pf(r + 0.02, -0.10).l(0, -0.06), 40, sh);
}
// ---- fires in tripods before her ---------------------------------------------------------------------------------
function tripod(x, z, h, ry) {
  const m = xf(x, FL, z, ry);
  made('bronze', pf(0, h - 0.62).thru([[0.80, h - 0.48], [1.32, h - 0.02], [1.46, h + 0.50]], 4).l(1.60, h + 0.56).l(1.60, h + 0.68).l(1.40, h + 0.68).thru([[1.16, h + 0.28], [0, h + 0.10]], 3), 30, m); made('gold', pf(1.50, h + 0.47).c(1.58, h + 0.60, 0.5, 4), 30, m); turn('art', pf(1.34, h + 0.02).band('laurel').thru([[1.44, h + 0.26], [1.475, h + 0.46]], 3), 30, m, {});
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU, c = Math.cos(a), s = Math.sin(a), side = [-s, 0, c], T = (r, y) => [c * r, y, s * r];
    lath('bronze', [T(1.50, h + 0.55), T(1.52, h * 0.72), T(1.46, h * 0.36), T(1.42, 0.42)], [0.46, 0.34], 0.13, m, { side, segs: 7 }); geo('things', new THREE.SphereGeometry(0.27, 12, 8).scale(1.4, 0.95, 1.05), m.clone().multiply(xf(c * 1.52, 0.24, s * 1.52, -a)), lump('bronze')); for (const k of [-0.13, 0, 0.13]) geo('things', new THREE.SphereGeometry(0.105, 8, 6), m.clone().multiply(xf(c * 1.84 - s * k, 0.12, s * 1.84 + c * k)), lump('gold'));
    geo('things', new THREE.TorusGeometry(0.40, 0.055, 6, 22), m.clone().multiply(xf(c * 1.52, h + 1.08, s * 1.52, Math.PI / 2 - a)), lump('gold')); const b = (i + 1) / 3 * TAU; for (const y of [h * 0.40]) pipe('bronze', [T(1.42, y), [Math.cos(b) * 1.42, y, Math.sin(b) * 1.42]], 0.05, m, { segs: 1, radial: 6 });
  }
  for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 1.14 * Math.sqrt((i + 0.4) / 26), g = new THREE.IcosahedronGeometry(0.25, 0), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const f = 0.8 + 0.5 * noise(P.getX(k) * 9 + i, P.getY(k) * 9 + P.getZ(k) * 5); P.setXYZ(k, P.getX(k) * f, P.getY(k) * f * 0.8, P.getZ(k) * f); } g.computeVertexNormals(); geo('ember', g, m.clone().multiply(xf(Math.cos(a) * d, h + 0.42 + 0.16 * (1 - d) + 0.08 * R(), Math.sin(a) * d, R() * 6)), lump('soot')); }
  fires.push({ at: [x, FL + h + 0.45, z], w: 2.1, h: 2.7, n: 3, round: true }); burn(x, FL + h + 1.6, z, 0.60, [50, 19, 5.2], true);
}
for (const q of [-1, 1]) tripod(q * 7.0, 19.4, 3.2, 0.3 * q);

// ---- vases -------------------------------------------------------------------------------------------------------
function amphora(x, z, s, ry) {      // a prize of the games: black figures on the clay
  const m = xf(x, FL, z, ry, s);
  made('gloss', pf(0.62, 0).c(0.66, 0.12, 0.4, 3).l(0.62, 0.24).l(0.44, 0.34).l(0.46, 0.40), 28, m); turn('art', pf(0.46, 0.40).band('rays').thru([[0.78, 0.95], [1.02, 1.38]], 4).band('black').l(1.12, 1.56), 32, m); turn('art', pf(1.12, 1.56).band('scene').thru([[1.42, 2.25], [1.60, 3.05], [1.55, 3.90]], 5).band('black').l(1.53, 4.0).band('tongue').c(0.86, 4.62, 0.16, 6), 32, m);
  made('gloss', pf(0.86, 4.62).c(0.62, 4.86, -0.2, 3).l(0.56, 5.02), 28, m); turn('art', pf(0.56, 5.02).band('laurel').thru([[0.55, 5.36], [0.62, 5.62]], 3), 28, m); made('gloss', pf(0.62, 5.62).c(0.98, 5.98, -0.2, 4).l(0.99, 6.10).l(0.86, 6.12).c(0.5, 5.7, 0.2, 3).l(0.46, 5.1), 28, m);
  for (const q of [-1, 1]) lath('gloss', [[q * 0.56, 5.48, 0], [q * 1.02, 5.66, 0], [q * 1.34, 5.24, 0], [q * 1.36, 4.60, 0], [q * 1.22, 4.22, 0]], 0.28, 0.13, m, { side: [0, 0, 1], segs: 12 });
}
amphora(-12.6, -14.4, 1.0, 2.2);
function jar(x, z, s, tint, y) {      // plain oil jars
  const m = xf(x, y === undefined ? FL : y, z, R() * 6, s); made('clay', pf(0.24, 0).thru([[0.42, 0.30], [0.86, 1.05], [1.02, 1.80], [0.92, 2.40], [0.50, 2.86]], 3).thru([[0.33, 3.05], [0.32, 3.42], [0.38, 3.62]], 2).l(0.50, 3.68).l(0.50, 3.82).l(0.36, 3.84).l(0.28, 3.4), 18, m, { tint, k: 0.5 }); for (const q of [-1, 1]) pipe('clay', [[q * 0.34, 3.52, 0], [q * 0.70, 3.56, 0], [q * 0.86, 3.10, 0], [q * 0.76, 2.62, 0]], 0.09, m, { segs: 7, radial: 5, tint });
}
jar(-15.2, -15.6, 1.0, [1.0, 1.24, 1.24]); jar(-14.5, -12.5, 0.72, [1.12, 1.5, 1.45]); jar(13.4, 20.6, 1.05, [0.98, 1.2, 1.2]); jar(15.4, 19.8, 0.8, [1.15, 1.6, 1.6]); jar(-24.6, 20.8, 1.1, [1.0, 1.28, 1.3]); jar(25.0, -15.5, 1.1, [0.95, 1.2, 1.2]);

// ---- a chair with a lyre on it, and a chest --------------------------------------------------------------------
{
  const m = xf(-16.2, FL, 2.6, 1.95, 1.12), T = (...a) => m.clone().multiply(xf(...a)), w = 1.22;
  for (const q of [-1, 1]) { lath('olivewood', [[q * w, 2.45, 1.02], [q * w * 1.01, 1.7, 1.10], [q * w * 1.04, 0.9, 1.40], [q * w * 1.08, 0, 2.05]], [0.34, 0.24], [0.30, 0.17], m, { segs: 9 }); lath('olivewood', [[q * w * 1.08, 0, -2.0], [q * w * 1.04, 0.9, -1.42], [q * w * 1.01, 1.7, -1.14], [q * w, 2.5, -1.08], [q * w, 3.5, -1.22], [q * w, 4.9, -1.66]], [0.24, 0.26], [0.17, 0.16], m, { segs: 14 }); stick('olivewood', 0.24, 0.30, 2.1, T(q * w, 2.34, -0.03)); }
  for (const z of [-1.05, 1.0]) stick('olivewood', 2 * w, 0.28, 0.24, T(0, 2.34, z)); stick('red', 2 * w - 0.05, 0.42, 2.15, T(0, 2.66, -0.02), { r: 0.19 }); lath('olivewood', [[-1.62, 5.0, -0.92], [-1.10, 5.0, -1.56], [0, 5.0, -1.86], [1.10, 5.0, -1.56], [1.62, 5.0, -0.92]], 0.86, 0.13, m, { side: [0, 1, 0], segs: 16 });
  const l = T(0.1, 3.72, -0.42, 0.25, 0.92, -0.36, 0.05), Q = (...a) => l.clone().multiply(xf(...a)); geo('things', new THREE.SphereGeometry(0.72, 18, 12).scale(1, 0.92, 0.36), Q(0, 0, -0.10), lump('ebony', [2.6, 1.7, 1.0])); made('linen', pf(0.64, 0).l(0, 0.02), 24, Q(0, 0, 0.12, 0, 1, Math.PI / 2), { tint: [1.0, 0.85, 0.64] });
  for (const q of [-1, 1]) pipe('ivory', [[q * 0.42, 0.40, 0], [q * 0.78, 0.95, 0.02], [q * 0.70, 1.55, 0.05], [q * 0.44, 1.98, 0.02]], 0.065, l, { segs: 12, radial: 7 }); pipe('gold', [[-0.72, 1.86, 0.04], [0.72, 1.86, 0.04]], 0.055, l, { segs: 1, radial: 8 }); stick('olivewood', 0.5, 0.09, 0.09, Q(0, -0.26, 0.17)); for (let i = 0; i < 7; i++) pipe('silver', [[-0.21 + i * 0.07, -0.26, 0.21], [-0.27 + i * 0.09, 1.86, 0.11]], 0.012, l, { segs: 1, radial: 3 });
  const c = xf(18.0, FL, 4.8, -1.9, 1.1), C = (...a) => c.clone().multiply(xf(...a)); for (const x of [-1.35, 1.35]) for (const z of [-0.72, 0.72]) stick('olivewood', 0.30, 2.05, 0.30, C(x, 1.02, z)); stick('olivewood', 2.66, 1.35, 1.50, C(0, 1.18, 0), { r: 0.02 }); stick('ebony', 3.24, 0.16, 1.92, C(0, 2.12, 0)); stick('olivewood', 2.96, 0.14, 1.66, C(0, 2.26, 0)); for (let i = 0; i < 3; i++) for (const k of [-1, 1]) made('gold', pf(0.17, 0).l(0.17, 0.03).c(0, 0.09, 0.4, 3), 14, C(-0.86 + i * 0.86, 1.2, 0.752 * k, 0, 1, k * Math.PI / 2));
  // cloth folded on it, and a helmet
  for (const [y, t, k] of [[2.46, [1.0, 1.0, 1.0], 0], [2.68, [0.42, 0.62, 1.5], 0.06]]) stick('linen', 1.32, 0.22, 1.2, C(-0.55, y, 0, k), { r: 0.09, tint: t });
  const h = C(0.82, 2.33, 0, 0.5, 1.02); made('bronze', pf(0.56, 0).thru([[0.50, 0.22], [0.56, 0.62], [0.50, 0.95], [0.26, 1.16]], 4).l(0, 1.20), 26, h); lath('red', [[0, 0.95, 0.74], [0, 1.42, 0.42], [0, 1.55, -0.12], [0, 1.24, -0.66], [0, 0.62, -0.92]], 0.14, 0.44, h, { segs: 14 }); stick('gold', 0.10, 0.44, 0.12, h.clone().multiply(xf(0, 0.34, 0.56)));
}

// ---- outside: the owl on its column, an olive tree, bushes in pots -----------------------------------------------
{
  const x = 14.4, z = -30.5, m = xf(x, YT, z), h = 9.4; cbox('marble', 2.6, 0.7, 2.6, [x, YT + 0.35, z], Object.assign({ skip: 'u' }, MB)); made('marble', pf(0.98, 0.7).c(0.98, 0.98, 0.5, 4).l(0.80, 1.02).c(0.80, 1.24, 0.5, 4).l(0.62, 1.28), 28, m, { k: 0.3 });
  fluted('marble', xf(x, YT + 1.28, z), h - 1.28, 16, (t) => mix(0.62, 0.52, t), { depth: 0.08, fillet: 0.16, seg: 2, nv: 2, tile: 9 });
  turn('art', pf(0.50, h).band('egg').c(0.74, h + 0.34, 0.35, 4), 24, m); block('marble', 1.7, 0.42, 1.5, m.clone().multiply(xf(0, h + 0.55, 0)), { tile: 9, r: 0.06 }); for (const q of [-1, 1]) for (const k of [-1, 1]) made('gold', pf(0.34, 0).l(0.34, 0.04).l(0.24, 0.05).c(0, 0.10, 0.3, 3), 18, m.clone().multiply(xf(q * 0.86, h + 0.42, k * 0.76, 0, 1, k * Math.PI / 2))); geo('things', new THREE.CylinderGeometry(0.34, 0.34, 1.52, 18).rotateX(Math.PI / 2), m.clone().multiply(xf(0.86, h + 0.42, 0)), lump('marble')); geo('things', new THREE.CylinderGeometry(0.34, 0.34, 1.52, 18).rotateX(Math.PI / 2), m.clone().multiply(xf(-0.86, h + 0.42, 0)), lump('marble'));
  use(at('aparts/owl.part'), m.clone().multiply(xf(0, h + 0.76, 0, -0.35, 1.15)));
}
const pc = (name) => { const [x, y, w, h] = PLANTS[name]; return (s, t) => [(x + 2 + (w - 4) * s) / 512, 1 - (y + 2 + (h - 4) * (1 - t)) / 1024]; };
// a card with leaves on it, growing from p along d, bent down by `sag`, its face turned by `roll`
function card(name, p, d, len, wide, sag, roll, tint) {
  const D = new THREE.Vector3(...d).normalize(), S = new THREE.Vector3(0, 1, 0).cross(D); if (S.lengthSq() < 1e-4) S.set(1, 0, 0); S.normalize().applyAxisAngle(D, roll); const uv = pc(name);
  sheet('leaf', (s, t) => { const k = (s - 0.5) * wide; return [p[0] + D.x * len * t + S.x * k, p[1] + D.y * len * t + S.y * k - sag * len * t * t, p[2] + D.z * len * t + S.z * k]; }, 2, 3, 1, 1, { vert: true, tint, uv });
}
function olive(x, z, y0, h, sd) {
  const r = rng(sd), f = of('bark'), top = y0 + h * 0.42, lean = [(r() - 0.5) * 2.4, (r() - 0.5) * 1.6], cx = (t) => [x + lean[0] * t * t + 0.35 * Math.sin(t * 5 + sd), y0 + (top - y0) * t, z + lean[1] * t * t + 0.3 * Math.cos(t * 4 + sd)];
  sheet('things', (s, t) => { const c = cx(t), a = -s * TAU, q = h * 0.085 * (1.35 - 0.75 * Math.min(1, t * 2.6) + 0.18 * t + 0.10 * step(0.8, 1, t)) * (1 + 0.24 * Math.sin(a * 3 + t * 7 + sd) + 0.12 * Math.sin(a * 5 - t * 9)); return [c[0] + Math.cos(a) * q, c[1], c[2] + Math.sin(a) * q]; }, 16, 10, 1, 1, { vert: true, uv: (s, t) => f(s * 3, t * 2.4) });
  const o = cx(0.95), n = 7; for (let i = 0; i < n; i++) {
    const a = i / n * TAU + r(), up = 0.55 + 0.5 * r(), l = h * (0.34 + 0.16 * r()), e = [o[0] + Math.cos(a) * l * Math.cos(up), o[1] + l * Math.sin(up) + h * 0.10, o[2] + Math.sin(a) * l * Math.cos(up)], mid = [mix(o[0], e[0], 0.5) + (r() - 0.5) * 0.7, mix(o[1], e[1], 0.45), mix(o[2], e[2], 0.5) + (r() - 0.5) * 0.7]; pipe('bark', [o, mid, e], h * 0.024, null, { segs: 6, radial: 6, end: 0.4 });
    for (let k = 0; k < 15; k++) { const t = 0.35 + 0.65 * r(), b = t < 0.5 ? [0, 1, 2].map((j) => mix(o[j], mid[j], t * 2)) : [0, 1, 2].map((j) => mix(mid[j], e[j], t * 2 - 1)), th = r() * TAU, el = -0.25 + 1.2 * r(), g = 0.75 + 0.5 * r(); card('olive', b, [Math.cos(th) * Math.cos(el) + Math.cos(a) * 0.5, Math.sin(el), Math.sin(th) * Math.cos(el) + Math.sin(a) * 0.5], h * (0.22 + 0.10 * r()), h * (0.13 + 0.04 * r()), 0.30 + 0.3 * r(), r() * 3, [g, g, g]); }
  }
}
olive(-17.6, -31.0, YT, 15.5, 3); olive(31.5, -31.6, YT, 13.5, 11); olive(-41, -31, YT, 14, 23);
function bush(name, x, z, y, s, n, sd) { const r = rng(sd); for (let i = 0; i < n; i++) { const a = i / n * Math.PI + r() * 0.3, t = (r() - 0.5) * 0.9, g = 0.8 + 0.4 * r(); card(name, [x + (r() - 0.5) * 0.5 * s, y, z + (r() - 0.5) * 0.5 * s], [Math.cos(a) * t, 1, Math.sin(a) * t], s * (0.9 + 0.3 * r()), s, 0.0, a, [g, g, g]); } }
function laurel(x, z, s, sd) { const r = rng(sd), y = FL + 1.6 * s, t = 2.5 * s, c = [x + 0.1, y + t + 1.25 * s, z]; pot(x, z, FL, s, '', 0, sd); pipe('bark', [[x, y, z], [x + 0.14, y + t * 0.5, z + 0.05], [c[0], y + t, z]], 0.13 * s, null, { segs: 5, radial: 7 }); for (let i = 0; i < 46; i++) { const u = 1 - 2 * (i + 0.5) / 46, a = i * 2.4 + r() * 0.5, q = Math.sqrt(1 - u * u), d = [Math.cos(a) * q, u + 0.25, Math.sin(a) * q], g = 0.75 + 0.55 * r(); card('laurel', [0, 1, 2].map((k) => c[k] + d[k] * 0.35 * s), d, s * (1.35 + 0.35 * r()), s * 1.0, 0.12, r() * 6, [g, g, g]); } }
function pot(x, z, y, s, plant, k, sd) { const m = xf(x, y, z, 0, s); made('clay', pf(0.62, 0).l(0.66, 0.10).thru([[0.92, 0.80], [1.10, 1.62]], 3).l(1.24, 1.68).l(1.24, 1.92).l(1.06, 1.92).l(1.0, 1.66).l(0, 1.66), 20, m, { k: 0.6, tint: CLAY }); turn('art', pf(0.985, 1.05).band('wave').l(1.075, 1.46), 20, m, { tint: [1.0, 0.92, 0.85] }); if (plant) bush(plant, x, z, y + 1.5 * s, k * s, 7, sd); }
pot(-9.2, -33.6, YT, 1.5, 'oleander', 3.4, 5); pot(4.6, -34.6, YT, 1.3, 'lavender', 2.6, 6); pot(-3.8, -35.0, YT, 1.15, 'oleander', 3.0, 7); pot(23.4, -32.6, YT, 1.6, 'oleander', 3.4, 8); pot(9.6, -34.4, YT, 1.2, 'lavender', 2.6, 9); pot(-26.4, -32.8, YT, 1.5, 'lavender', 2.8, 10); laurel(-24.8, 18.6, 1.25, 12); laurel(24.8, 18.8, 1.25, 13);
for (let i = 0; i < 22; i++) { const x = -52 + i * 5 + (R() - 0.5) * 3; bush(R() < 0.5 ? 'grass' : 'lavender', x, ZT + 0.35, YT - 0.05, 1.3 + 0.9 * R(), 3, 40 + i); }

// ---- for the game -------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) if (n !== 'ghost') mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('as/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`as/${n}-${k}.png`), kind: 'two' }, o); };
colour('art', { tile: 1, sharp: 8, q: 80, wide: 1536 }); two('art', 'n', { tile: 1, q: 76, wide: 768 }); two('art', 'r', { tile: 1, q: 74, wide: 512 });
colour('marble', { tile: 1, sharp: 8, q: 82, wide: 512 }); two('marble', 'n', { tile: 1, sharp: 8, q: 70, wide: 512 }); two('marble', 'r', { tile: 1, q: 74, wide: 256 });
colour('slab', { tile: 1, sharp: 8, q: 82 }); two('slab', 'n', { tile: 1, sharp: 8, q: 70, wide: 512 }); two('slab', 'r', { tile: 1, q: 74, wide: 256 });
colour('table', { sharp: 8, q: 86 }); two('table', 'n', { sharp: 4, q: 78, wide: 1024 }); two('table', 'r', { q: 78, wide: 1024 });
colour('wall', { sharp: 8, q: 84, wide: 1536 }); two('wall', 'n', { q: 72, wide: 512 }); two('wall', 'r', { q: 74, wide: 512 });
colour('ring', { sharp: 8, q: 80 }); two('ring', 'n', { sharp: 4, q: 74, wide: 1024 }); two('ring', 'r', { q: 74, wide: 512 });
colour('things', { q: 82 }); two('things', 'n', { q: 72 }); two('things', 'r', { q: 78 });
colour('plants', { q: 82 }); two('plants', 'r', { q: 84 });
const GAIN = 1.0;
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 88 }], ['land-c', 'colour', { sharp: 4, q: 85 }], ['near-c', 'colour', { sharp: 4, q: 85 }], ['cover-r', 'two', { q: 84 }]]) pics[n] = Object.assign({ file: at('aview/' + n + '.png'), kind }, o);
const layer = (n, k, o) => Object.assign({ c: n + '-c', a: 'cover-r', k, f: FAR[n].f, warp: FAR[n].warp }, o);
module.exports = {
  lights, pivots, split: 400, whole: ['table', 'slab', 'ember', 'ring', 'wall', 'cloth'],
  pack: {
    flames, fires, simplify: { parts: { ontable: 0.003 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-EX, FL, CZ - 6], [EX, CE, BZ]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, bounds: { r: 16, y0: -4, y1: 13.5, tableR: TR + 0.3, tableY: TOP, solid: [[-8.4, -1, 5.0, -5.6, 1.4, 7.6], [5.6, -1, 5.0, 8.4, 0.6, 7.4], [5.4, -1, -7.7, 8.4, 1.4, -4.9], [-7.8, -1, -7.0, -6.2, 1.9, -5.6]] },
      outdoor: false, vista: true, fog: '#a9c4dc', fogDensity: 0, hemi: ['#f4f2ee', '#8a7a66'], lights: { hemi: 0.75, chand: 0, color: '#ffd9a8', fire: 1 }, glow: 1.0,
      key: { from: [SUN[0] * 20, SUN[1] * 20, SUN[2] * 20], color: '#fff0d8', power: 4.2 },
    },
    far: { eye: [0, 5.5, 12], sun: SUN, low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [1, 0.9, 0.75], sheets: [layer('land', 0, { on: [[50, -26], [300, -26], [620, 0], [620, 160]] }), layer('near', 1, { z: -165, foot: -26, wide: 900 })] },
    birds: [{ from: [70, 16, -120], go: [-7.5, 0.1, -1.2], span: 200, n: 9, size: 0.8, tint: [0.16, 0.17, 0.22] }], moves,
  },
};
