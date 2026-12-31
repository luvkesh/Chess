'use strict';
// Stonehenge at sunrise on midsummer's day, about 2500 BC. The board stands on the altar stone, inside the horseshoe of
// the five great trilithons; Home looks along the axis to the north-east (-z), where the sun comes up over the Heel Stone,
// through the middle gap of the ring of thirty uprights and their lintels. Between the two stands a double row of the
// smaller bluestones. The circle is nearly finished: the last lintel but one still lies on its crib of oak logs (to the
// right), another stone waits on its sledge. A fire burns, a dog sleeps by it, mist lies between the stones.
// Four fifths of the true size: M units are one metre. North is up in the table's carving, as in the drawing.
// ../layout.js reads this; WORK lies in the folder that holds hs/ (surfaces.py), hview/ (../view.py), hparts/ (parts.py).
const path = require('path');
const L = require('../shapes.js');
const { mix, step, noise, stuffs } = require('../stuff.js');
const { TABLE, BANDS, PLANTS } = require('./stonehenge/pictures.js');
const FAR = require('./stonehenge/far.json');
const { THREE, TAU, nrm, rng, mat, part, geo, xf, sheet, mesh, flat, outline, pf, sweep, turn, use, FLOORP } = L;
const at = (f) => path.join(L.work, '..', f);
const FL = -4.6, TOP = -0.46, M = 4.44, CZ = -4;                       // the ground, the table's top, the middle of the circle
const RR = 68, RT = 33;                                                 // to the middle of the ring's stones, and of the trilithons
const UP = [0, 1, 0], R = rng(17), lights = [], flames = [], fires = [], steam = [], pivots = {}, moves = [];
const SIDES = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
L.sides((x, y, z) => (Math.hypot(x, z) < 12 ? '' : SIDES[(Math.round(Math.atan2(x, -z) / (TAU / 8)) + 8) % 8]));
const GROUND = { side: 'ground' };

// ---- what things are made of ---------------------------------------------------------------------------------
const worked = (n, o) => Object.assign({ c: n + '-c', n: n + '-n', r: n + '-r', rk: 'shade' }, o), CUT = { c: 'plants-c', r: 'plants-r', rk: 'cut' };
const DRAWN = {
  sarsen: [[0.375, 0.345, 0.285], worked('sarsen', { gloss: 0.7, bump: 1.7 })],
  table: [[0.40, 0.345, 0.275], worked('table', { gloss: 0.9, open: 0.3, top: 1 })],
  art: [[0.34, 0.275, 0.205], worked('art', { gloss: 0.8 })],
  grass: [[0.135, 0.165, 0.060], worked('grass', { gloss: 0.5 })],
  things: [[0.37, 0.255, 0.146], { c: 'things-c', n: 'things-n', r: 'things-r', gloss: 1.0, open: 0.3 }],
  leaf: [[0.17, 0.19, 0.07], Object.assign({ rough: 0.8, gloss: 0.7, thin: 0.5, sway: 0.16, most: 7 }, CUT), { sheet: true, cut: at('hs/plants.cut') }],
  earth: [[0.24, 0.20, 0.145], Object.assign({ rough: 0.95, gloss: 0.4 }, CUT), { clear: true, cut: at('hs/plants.cut') }],
  ember: [[0.05, 0.028, 0.018], { c: 'things-c', n: 'things-n', tint: [0.22, 0.16, 0.14], rough: 0.95, gloss: 0.3, glow: [1.35, 0.26, 0.02], most: 1 }],
  mist: [[0, 0, 0], { kind: 'veil', r: 'mist-r', glow: [1, 1, 1], thick: 1, roll: 0.0016 }, { clear: true, sheet: true }],
  haze: [[0, 0, 0], { kind: 'veil', r: 'mist-r', glow: [1, 1, 1], thick: 1, roll: -0.0011 }, { clear: true, sheet: true }],
  gold: [[0.62, 0.42, 0.14], { metal: 1, rough: 0.26, tint: [1.0, 0.56, 0.13] }],
  shaft: [[0, 0, 0], { kind: 'veil', r: 'shaft-r', glow: [1, 1, 1], thick: 0 }, { clear: true, sheet: true }],
};
for (const [n, [albedo, , o]] of Object.entries(DRAWN)) mat(n, albedo, o);
const { of, lump, made, stick, pipe, lath } = stuffs(['oak', 'bark', 'cut', 'rope', 'hide', 'fur', 'flint', 'antler', 'clay', 'chalk', 'berry', 'hazel', 'apple', 'soot', 'wool', 'straw']);
{
  const PX = 2048, V = (y) => 1 - y / 1024, bands = {}; for (const [n, [y, h, m]] of Object.entries(BANDS)) bands[n] = { v0: V(y + h - 1.5), v1: V(y + 1.5), h, m, n: PX / m }; L.trims({ w: 12, bands });
}

// ---- light -----------------------------------------------------------------------------------------------------
const EL = 5.2 * Math.PI / 180, SUN = [0, Math.sin(EL), -Math.cos(EL)], SEEN = [0, Math.sin(3.7 * Math.PI / 180), -Math.cos(3.7 * Math.PI / 180)];
lights.push([2, ...SUN, 0.012, 26, 12.5, 4.6, 0, 0, 0, 0, 0, 0]);
const burn = (x, y, z, r, c, fire) => lights.push([0, x, y, z, r, ...c, 0, 0, 0, 0, 0, 0, fire ? 1 : 0]);

// ---- noise in space ----------------------------------------------------------------------------------------------
const lumps = (() => {
  const p = new Float32Array(4096), r = rng(91); for (let i = 0; i < 4096; i++) p[i] = r() * 2 - 1; const H = (i, j, k) => p[((i * 57 + j * 131 + k * 233) % 4096 + 4096) % 4096], S = (f) => f * f * (3 - 2 * f);
  return (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = S(x - i), v = S(y - j), w = S(z - k), X = (b, c) => mix(H(i, j + b, k + c), H(i + 1, j + b, k + c), u); return mix(mix(X(0, 0), X(1, 0), v), mix(X(0, 1), X(1, 1), v), w); };
})();
const rough = (x, y, z) => lumps(x, y, z) * 0.62 + lumps(x * 2.1 + 7, y * 2.1, z * 2.1 + 3) * 0.30 + lumps(x * 4.3, y * 4.3 + 5, z * 4.3) * 0.14;

// ---- stones ------------------------------------------------------------------------------------------------------
// the outline of a stone from above, as places [x, z, facing x, facing z, how far along], rounded at its corners: up its left side,
// along its front (+z), down its right side; and, unless `open`, back along its back
function ring(w, d, c, nw, nd, nc, open) {
  const a = w / 2 - c, b = d / 2 - c, p = [], go = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) p.push([mix(x0, x1, i / n), mix(z0, z1, i / n)]); }, arc = (x, z, t, n) => { for (let i = 0; i < n; i++) { const q = t - i / n * TAU / 4; p.push([x + Math.cos(q) * c, z + Math.sin(q) * c]); } };
  go(-w / 2, -b, -w / 2, b, nd); arc(-a, b, TAU / 2, nc); go(-a, d / 2, a, d / 2, nw); arc(a, b, TAU / 4, nc); go(w / 2, b, w / 2, -b, nd);
  if (open) p.push([w / 2, -b]); else { arc(a, -b, 0, nc); go(a, -d / 2, -a, -d / 2, nw); arc(-a, -b, -TAU / 4, nc); p.push(p[0].slice()); }
  const n = p.length; let l = 0; return p.map((q, i) => { const A = p[i ? i - 1 : open ? 0 : n - 2], B = p[i < n - 1 ? i + 1 : open ? n - 1 : 1], t = nrm([B[0] - A[0], B[1] - A[1], 0]); if (i) l += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); return [q[0], q[1], -t[1], t[0], l]; });
}
// A stone: w wide, d deep, h high, standing at the foot of the matrix mx. o: open (its back left out), nw nd nc nv (corners along
// its front, its sides, round its edges, and up), c (how round its edges are), tap (how much slimmer its head is), rough, foot (how deep it
// goes into the ground), dome (its head closed and round), vert (light at its corners), k, tint
function stone(w, d, h, sd, mx, o) {
  o = Object.assign({ nw: 4, nd: 2, nc: 2, nv: 10, c: 0.9, tap: 0.10, rough: 1, foot: 1.0, k: 1 }, o); const P = ring(w, d, o.c, o.nw, o.nd, o.nc, o.open), N = P.length - 1, q = [sd * 7.13 % 50, sd * 3.71 % 50, sd * 11.9 % 50], v = new THREE.Vector3(), H = h + o.foot;
  const edge = (s) => { const f = Math.min(N - 1e-6, Math.max(0, s * N)), i = Math.floor(f), u = f - i, a = P[i], b = P[i + 1]; return a.map((x, j) => mix(x, b[j], u)); };
  const fn = (s, t) => {
    const [x, z, nx, nz] = edge(s); let y, k = 1; if (o.dome) { const e = Math.max(0, (t - (1 - o.dome)) / o.dome); k = Math.sqrt(Math.max(0, 1 - e * e)); y = -o.foot + H * (e ? (1 - o.dome) + o.dome * Math.pow(e, 0.8) * 0.72 : t); } else y = -o.foot + H * t;
    const u = Math.max(0, y / h), g = (1 - o.tap * Math.pow(Math.min(1, u), 1.5)) * k, a = [x * 0.13 + q[0], y * 0.11 + q[1], z * 0.13 + q[2]];
    let e = (rough(...a) * 0.95 + lumps(x * 0.62 + q[1], y * 0.55 + q[2], z * 0.62) * 0.26 - 0.9 * step(0.30, 0.75, lumps(a[0] * 1.9 + 20, a[1] * 1.6, a[2] * 1.9))) * o.rough * (0.35 + 0.65 * k); if (!o.dome) { const r = Math.max(0, 1 - (h - y) / 0.8); e -= 0.55 * (1 - Math.sqrt(Math.max(0, 1 - r * r))); }
    v.set(x * g + nx * e, y + (o.dome ? 0.5 * o.rough * k * lumps(x * 0.4 + q[2], q[0], z * 0.4) * step(0.6, 1, t) : 0), z * g + nz * e).applyMatrix4(mx); return [v.x, v.y, v.z];
  };
  // darker and green where it stands in the wet grass, streaks below its head, each stone its own shade
  const own = 0.90 + 0.20 * ((sd * 0.618) % 1), rose = (sd * 0.377) % 1, tint = []; for (let j = 0; j <= o.nv; j++) for (let i = 0; i <= N; i++) { const [x, y, z] = fn(i / N, j / o.nv), up = y - FL, wet = (o.dry ? 0 : 1 - step(0.2, 4.2, up + 1.6 * lumps(x * 0.5, 3, z * 0.5))), n = 0.5 + 0.5 * lumps(x * 0.21 + 9, y * 0.05, z * 0.21), s = own * mix(0.86, 1.10, n); for (let c = 0; c < 3; c++) tint.push(s * [1.02 + 0.06 * rose, 1.0, 0.99 - 0.06 * rose][c] * mix(1, [0.62, 0.74, 0.50][c], wet * 0.75) * (o.tint ? o.tint[c] : 1)); }
  const T = o.tile || 11, u0 = sd * 0.37 % 1, v0 = sd * 0.71 % 1, W = P[N][4]; sheet(o.m || 'sarsen', fn, N, o.nv, W, H, Object.assign({ at: (s, t) => [edge(s)[4], t * H], uv: (s, t) => [edge(s)[4] / T + u0, t * H / T + v0], tint }, o.vert ? { vert: true } : { k: o.k }, o.side ? { side: o.side } : {}));
  if (o.lid) { const c = fn(0, 1).map((_, i) => { let s = 0; for (let j = 0; j < N; j++) s += fn(j / N, 1)[i] / N; return s; }); sheet(o.m || 'sarsen', (s, t) => fn(s, 1).map((x, i) => mix(x, c[i], t)), N, 1, W, 2, Object.assign({ vert: true, tint: [own, own, own], uv: (s, t) => { const e = edge(s); return [e[0] * (1 - t) / T + u0, e[1] * (1 - t) / T + v0]; } }, o.side ? { side: o.side } : {})); }
  return fn;
}
const facing = (a, r, y) => xf(Math.sin(a) * r, y === undefined ? FL : y, CZ - Math.cos(a) * r, -a), DEG = Math.PI / 180, ON = (mx, ...q) => mx.clone().multiply(xf(...q));      // a place on a circle round the middle, looking inwards (a: from north to east)
const lying = (mx, len, x, y, z) => ON(mx, x - len / 2, y, z, 0, 1, 0, -Math.PI / 2);                                                                     // for a stone laid on its side along x

// the ring: thirty uprights, a lintel over every gap but one
const HU = 4.1 * M, HL = 3.6;
for (let i = 0; i < 30; i++) {
  const a = (i + 0.5) * 12 * DEG, r = rng(300 + i); stone(9.3 * (0.94 + 0.12 * r()), 4.9, HU, 11 + i, ON(facing(a, RR), 0, 0, 0, (r() - 0.5) * 0.04, 1, (r() - 0.5) * 0.02, (r() - 0.5) * 0.025), { open: true, nw: 4, nd: 1, nc: 1, nv: 9, k: 0.62, c: 1.0, lid: i === 1 || i === 2 });
  if (i !== 1) stone(HL, 4.4, 14.7, 61 + i, lying(facing((i + 1) * 12 * DEG, RR + 0.1), 14.7, 0, FL + HU + HL / 2 - FL - 0.16, 0), { open: true, nw: 2, nd: 1, nc: 1, nv: 7, k: 0.55, c: 0.5, tap: 0, foot: 0, rough: 0.42, dry: true });
}
// the trilithons
for (const [deg, h, sd] of [[62, 4.95, 3], [-62, 4.90, 7], [118, 5.45, 12], [-118, 5.35, 15], [180, 6.2, 21]]) {
  const m = facing(deg * DEG, RT), H = h * M, big = deg === 180 ? 1.06 : 1, w = 9.7 * big, gap = 1.7;
  for (const e of [-1, 1]) stone(w, 5.3, H, sd * 5 + e, ON(m, e * (w + gap) / 2, 0, 0, e * 0.03, 1, 0, e * -0.012), { open: true, nw: 12, nd: 5, nc: 3, nv: 27, k: 1.05, c: 1.15, tap: 0.13, rough: 1.25 });
  stone(4.8 * big, 5.7, 20.8 * big, sd * 9 + 2, lying(m, 20.8 * big, 0, H + 2.4 * big - 0.2, 0.1), { open: true, nw: 5, nd: 4, nc: 3, nv: 18, k: 0.95, c: 0.8, tap: 0.0, foot: 0, rough: 0.75, dry: true, lid: true });
}
// the bluestones, two and two
for (let i = 0; i < 30; i++) for (const j of [0, 1]) {
  const r = rng(900 + i * 2 + j), a = (i + 0.5) * 12 * DEG + (r() - 0.5) * 0.03, q = j ? 55.5 : 49; if (i === 0 || i === 29 || r() < 0.10) continue; const h = (1.35 + 0.75 * r()) * M;
  stone(2.7 + 1.4 * r(), 2.0 + 0.9 * r(), h, 200 + i * 2 + j, ON(facing(a, q + r()), 0, 0, 0, (r() - 0.5) * 0.7, 1, (r() - 0.5) * 0.10, (r() - 0.5) * 0.12), { nw: 2, nd: 1, nc: 2, nv: 9, c: 0.8, dome: 0.30, rough: 0.72, vert: true, tint: [0.66, 0.76, 0.86], tap: 0.22 });
}

// ---- the ground ----------------------------------------------------------------------------------------------------
const GY = (x, z) => { const r = Math.hypot(x, z); return FL + (noise(x / 21 + 5, z / 21 + 9) - 0.5) * 1.1 * step(15, 44, r) + (noise(x / 6, z / 6 + 3) - 0.5) * 0.22 * step(10, 20, r); };
const lawn = (x, z) => { const n = noise(x / 9 + 3, z / 9), k = 0.74 + 0.52 * n, d = step(0.52, 0.80, noise(x / 23 + 40, z / 23)), way = Math.exp(-Math.pow((x + 1.5 * Math.sin(z / 17)) / 4.2, 2)) * step(-9, -18, z) * 0.55, bare = step(16.5, 11, Math.hypot(x * 0.95, z) + 3 * (n - 0.5)), e = Math.max(d, way); return [k * mix(mix(1, 1.42, e), 2.05, bare), k * mix(mix(1, 1.12, e), 1.34, bare), k * mix(mix(1, 1.30, e), 1.75, bare)]; };
function turf(P, nu, nv, w, h, o) { const tint = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, z] = P(i / nu, j / nv); tint.push(...lawn(x, z)); } sheet('grass', (s, t) => { const [x, z] = P(s, t); return [x, GY(x, z), z]; }, nu, nv, w, h, Object.assign({ tint, uv: (s, t) => { const [x, z] = P(s, t); return [x / 14, -z / 14]; } }, GROUND, o)); }
turf((s, t) => [mix(-42, 42, s), mix(42, -42, t)], 28, 28, 84, 84, { k: 0.9 });
const polar = (r0, r1) => (s, t) => { const a = s * TAU, r = mix(r1, r0, t); return [Math.sin(-a) * r, -Math.cos(a) * r]; };
turf((s, t) => { const a = s * TAU, d = [Math.sin(-a), -Math.cos(a)], q = 42 / Math.max(Math.abs(d[0]), Math.abs(d[1])), r = mix(84, q, t); return [d[0] * r, d[1] * r]; }, 64, 8, 395, 36, { k: 0.50 });
turf(polar(84, 190), 64, 4, 860, 106, { k: 0.13 });

// ---- grass and flowers -----------------------------------------------------------------------------------------------
const FIRE = [-17.2, -14.4], SLEDGE = [18.4, -16.5];
const cell = (name) => { const [x, y, w, h] = PLANTS[name]; return (s, t) => [(x + 2 + (w - 4) * s) / 1024, 1 - (y + 2 + (h - 4) * (1 - t)) / 1024]; };
// a tuft, standing upright; its light is that of the turf round it and of the sun it stands up into
function tuft(name, x, z, w, h, turned, tint, crossed) {
  const uv = cell(name), y = GY(x, z) - 0.05; for (let k = 0; k < (crossed ? 2 : 1); k++) {
    const a = turned + k * 1.45, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, lx = (R() - 0.5) * 0.5 * h, lz = (R() - 0.5) * 0.5 * h, n = nrm([(R() - 0.5) * 0.5, 0.8, -0.62]);
    mesh('leaf', [x - c, y, z - s, x + c, y, z + s, x - c + lx, y + h, z - s + lz, x + c + lx, y + h, z + s + lz], [...n, ...n, ...n, ...n], [...uv(0, 0), ...uv(1, 0), ...uv(0, 1), ...uv(1, 1)], [0, 1, 2, 1, 3, 2], null, { tint });
  }
}
const free = (x, z) => { const r = Math.hypot(x, z), q = Math.hypot(x, z - CZ); if (r < 12.6 || Math.hypot(x - FIRE[0], z - FIRE[1]) < 6.4 || (Math.abs(x - SLEDGE[0]) < 5.2 && Math.abs(z - SLEDGE[1]) < 7.5)) return false; return !(Math.abs(q - RT) < 3.6 && [62, 118, 180, -62, -118].some((d) => { const a = d * DEG, u = (x * Math.cos(a) + (z - CZ) * Math.sin(a)); return Math.sin(a) * x - Math.cos(a) * (z - CZ) > 0 && Math.abs(u) < 11.2; })); };
{
  const shade = () => { const g = 0.78 + 0.5 * R(), y = R(); return [g * mix(0.95, 1.25, y), g, g * mix(1.0, 0.8, y)]; };
  for (let i = 0, n = 0; n < 2300 && i < 16000; i++) { const a = R() * TAU, r = Math.sqrt(mix(12.6 * 12.6, 36 * 36, R())), x = Math.sin(a) * r, z = -Math.cos(a) * r; if (!free(x, z) || noise(x / 5 + 60, z / 5) < 0.36 || Math.abs(x) < 3.2 && z < 0 && R() < 0.6) continue; const s = 0.75 + 0.75 * R() + 0.012 * r; tuft(R() < 0.55 ? 'tuft' : R() < 0.7 ? 'blades' : 'seed', x, z, 1.9 * s, 1.25 * s, R() * TAU, shade(), r < 26); n++; }
  for (let i = 0, n = 0; n < 2100 && i < 16000; i++) { const a = R() * TAU, r = Math.sqrt(mix(36 * 36, 66 * 66, R())), x = Math.sin(a) * r, z = CZ - Math.cos(a) * r; if (!free(x, z) || noise(x / 7 + 60, z / 7) < 0.40 || Math.abs(x) < 3.6 && z < 0 && R() < 0.6) continue; const s = 1.15 + 0.9 * R(); tuft(R() < 0.6 ? 'tuft' : R() < 0.5 ? 'blades' : 'seed', x, z, 2.3 * s, 1.35 * s, R() * TAU, shade()); n++; }
  // small dry tufts and flints where people walk round the table
  for (let i = 0; i < 420; i++) { const a = R() * TAU, r = mix(6.5, 15.5, Math.sqrt(R())), x = Math.sin(a) * r, z = -Math.cos(a) * r, s = 0.40 + 0.38 * R() + 0.05 * Math.max(0, r - 11), g = 0.95 + 0.5 * R(); if (!free(x * 1.6, z * 1.6) && r > 9) continue; tuft(R() < 0.5 ? 'tuft' : R() < 0.75 ? 'blades' : 'daisy', x, z, 1.7 * s, 0.95 * s, R() * TAU, [g * 1.35, g * 1.1, g * 0.95], r < 14); }
  for (let i = 0; i < 90; i++) { const a = R() * TAU, r = mix(7, 24, R()), x = Math.sin(a) * r, z = -Math.cos(a) * r, s = 0.10 + 0.16 * R() * R(); const g = new THREE.SphereGeometry(s, 6, 4), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const f = 1 + 0.35 * lumps(P.getX(k) / s + i, P.getY(k) / s, P.getZ(k) / s); P.setXYZ(k, P.getX(k) * f * 1.3, P.getY(k) * f * 0.6, P.getZ(k) * f); } geo('things', g, xf(x, GY(x, z) + s * 0.25, z, a * 3), lump(R() < 0.6 ? 'chalk' : 'flint', R() < 0.6 ? [0.7, 0.66, 0.6] : [1.5, 1.3, 1.1])); }
  // round the foot of every stone
  for (const d of [62, 118, 180, -62, -118]) for (let i = 0; i < 46; i++) { const m = facing(d * DEG, RT), u = (R() * 2 - 1) * 11.4, p = new THREE.Vector3(u, 0, 2.7 + 1.0 * R()).applyMatrix4(m), s = 0.9 + 0.8 * R(); tuft(R() < 0.66 ? 'tuft' : R() < 0.5 ? 'fern' : 'seed', p.x, p.z, 1.9 * s, 1.4 * s, -d * DEG + (R() - 0.5), shade()); }
  for (let i = 0; i < 260; i++) { const a = R() * TAU, m = facing(a, RR - 3.1 - 1.2 * R()), p = new THREE.Vector3(0, 0, 0).applyMatrix4(m), s = 1.3 + 0.9 * R(); if (Math.abs(p.x) < 3) continue; tuft(R() < 0.75 ? 'tuft' : 'fern', p.x, p.z, 2.4 * s, 1.5 * s, -a + (R() - 0.5), shade()); }
  // flowers, each kind in its own patches
  const kinds = [['daisy', 16], ['butter', 15], ['harebell', 11], ['clover', 13], ['poppy', 9], ['thistle', 5], ['sorrel', 8]]; kinds.forEach(([k, n], j) => { for (let c = 0; c < n; c++) { const a = R() * TAU, r = mix(15, 46, R()), X = Math.sin(a) * r, Z = CZ - Math.cos(a) * r; for (let i = 0; i < 5; i++) { const x = X + (R() - 0.5) * 5.5, z = Z + (R() - 0.5) * 5.5; if (!free(x, z)) continue; const s = 0.95 + 0.5 * R(), g = 0.95 + 0.25 * R(); tuft(k, x, z, 1.7 * s, (j === 5 ? 2.3 : 1.6) * s, R() * TAU, [g, g, g], r < 24); } } });
}
const patch = (name, x, z, w, y, sd, k) => { const uv = cell(name), a = sd * 1.7, c = Math.cos(a), s = Math.sin(a); sheet('earth', (u, t) => { const p = (u - 0.5) * w, q = (t - 0.5) * w, X = x + p * c - q * s, Z = z - p * s - q * c; return [X, GY(X, Z) + y, Z]; }, 5, 5, w, w, Object.assign({ uv, k: k || 0.8 }, GROUND)); };
patch('earth', FIRE[0], FIRE[1], 15, 0.075, 2); patch('ash', FIRE[0], FIRE[1], 7.4, 0.11, 4); patch('earth', SLEDGE[0], SLEDGE[1], 17, 0.07, 3); patch('earth', 1.2, -26, 13, 0.05, 5); patch('earth', -1.0, -40, 14, 0.055, 6); patch('earth', 0.6, -56, 15, 0.06, 7);

// ---- the altar stone ------------------------------------------------------------------------------------------------
part('table');
{
  const HX = 10.15, HZ = 8.98, n = 84, pts = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), e = 2 / 7.5, q = 1 + 0.016 * lumps(c * 2.4 + 4, s * 2.4, 1.5) + 0.006 * lumps(c * 8, s * 8, 4); return [Math.sign(c) * Math.pow(Math.abs(c), e) * HX * q, Math.sign(s) * Math.pow(Math.abs(s), e) * HZ * q]; });
  const [, , UX, UZ] = TABLE, IN = 0.22, inner = pts.map(([x, z]) => [x * (1 - IN / HX), z * (1 - IN / HZ)]);
  flat('table', outline(inner.map(([x, z]) => [x, -z])), [0, TOP, 0], [1, 0, 0], [0, 0, -1], { uv: (x, y) => [x / UX + 0.5, y / UZ + 0.5], k: 3.0 });
  sweep('art', pts.slice().reverse(), true, pf(-1.7, -1.62).band('plain').l(-0.30, -1.58).c(0.0, -1.32, 0.25, 3).band('spiral').l(0.03, -0.32).band('plain').c(-IN, 0, 0.28, 4), FLOORP(TOP), { smooth: true, step: 21, k: 2.2 });
}
part('under');
for (const [x, z, w, d, sd, ry] of [[-5.6, 0.4, 4.0, 11.5, 31, 0.05], [5.5, -0.3, 4.2, 11.0, 37, -0.06], [0.2, 5.6, 5.0, 3.0, 41, 0.1]]) stone(w, d, 2.72, sd, xf(x, FL, z, ry), { nw: 3, nd: 5, nc: 2, nv: 5, c: 0.8, tap: 0.06, rough: 0.6, foot: 0.3, k: 0.7 });
part('');

// ---- wood, rope and fire -----------------------------------------------------------------------------------------------
const V3 = (p) => new THREE.Vector3(...p), towards = (p, d, s) => new THREE.Matrix4().compose(V3(p), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), V3(d).normalize()), new THREE.Vector3(s || 1, s || 1, s || 1));
function log(a, b, r, o) { o = o || {}; const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = o.n || 8; pipe(o.f || 'bark', [a, b], [r, r * (o.end || 0.94)], o.mx, { segs: 1, radial: n, tint: o.tint }); for (const [p, e, q] of [[a, -1, r], [b, 1, r * (o.end || 0.94)]]) geo('things', new THREE.CircleGeometry(q, n), o.mx ? o.mx.clone().multiply(towards(p, d.map((x) => x * e))) : towards(p, d.map((x) => x * e)), lump('cut', o.tint)); }
const ropes = (pts, r, mx, o) => pipe('rope', pts, r, mx, Object.assign({ segs: pts.length * 3, radial: 5 }, o));

// the fire, stones round it, logs to sit on with hides over them
{
  const [x, z] = FIRE, y = GY(x, z), m = xf(x, y, z);
  for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.1 * R(), s = 0.8 + 0.4 * R(); stone(1.25 * s, 1.0 * s, 0.85 * s, 400 + i, ON(m, Math.cos(a) * 2.35, 0, Math.sin(a) * 2.35, -a + 1.57 + (R() - 0.5) * 0.4), { nw: 2, nd: 1, nc: 1, nv: 4, c: 0.3, dome: 0.4, rough: 0.35, foot: 0.2, vert: true, tint: [0.8, 0.72, 0.66], dry: true }); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.3, l = 1.7 + 0.5 * R(), up = 0.55 + 0.35 * R(); log([Math.cos(a) * l, 0.22, Math.sin(a) * l], [Math.cos(a + 0.25) * 0.22, 0.3 + l * up, Math.sin(a + 0.25) * 0.22], 0.20 + 0.06 * R(), { n: 6, mx: m, tint: [0.55, 0.48, 0.44] }); }
  for (let i = 0; i < 24; i++) { const a = i * 2.4, d = 1.5 * Math.sqrt((i + 0.4) / 24), g = new THREE.IcosahedronGeometry(0.27, 0), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const f = 0.8 + 0.5 * noise(P.getX(k) * 9 + i, P.getY(k) * 9 + P.getZ(k) * 5); P.setXYZ(k, P.getX(k) * f, P.getY(k) * f * 0.7, P.getZ(k) * f); } g.computeVertexNormals(); geo('ember', g, ON(m, Math.cos(a) * d, 0.24 + 0.10 * (1.5 - d), Math.sin(a) * d, R() * 6), lump('soot')); }
  fires.push({ at: [x, y + 0.30, z], w: 3.0, h: 3.9, n: 3, round: true }); burn(x, y + 1.9, z, 0.7, [120, 46, 12], true); 
  steam.push({ at: [x + 0.4, y + 2.2, z], w: 10, h: 25, ink: [0.42, 0.31, 0.29, 0.36], pace: 0.075 }, { at: [x, y + 1.6, z + 0.1], w: 7, h: 15, ink: [0.32, 0.20, 0.13, 0.20], pace: 0.12 });
  for (const [a, l, h] of [[2.5, 6.4, 'hide'], [4.15, 6.0, 'wool'], [5.75, 6.6, 'hide']]) { const c = [Math.cos(a) * 5.3, Math.sin(a) * 5.3], t = [-Math.sin(a), Math.cos(a)], r = 0.82, A = [c[0] - t[0] * l / 2, r * 0.92, c[1] - t[1] * l / 2], B = [c[0] + t[0] * l / 2, r * 0.86, c[1] + t[1] * l / 2]; log(A, B, r, { n: 12, mx: m });
    const f = of(h, 0.32); sheet('things', (s, q) => { const w = mix(-0.30, 0.26, s) * l, g = (q - 0.5) * 3.7, e = r + 0.06 + 0.05 * lumps(w * 2 + a, g * 2, 1), X = c[0] + t[0] * w, Z = c[1] + t[1] * w, wob = 1 + 0.10 * lumps(w * 1.7, a, 3); return [x + X + Math.cos(a) * Math.sin(g) * e * wob, y + r * 0.9 + Math.cos(g) * e, z + Z + Math.sin(a) * Math.sin(g) * e * wob]; }, 7, 10, 1, 1, { vert: true, flip: true, uv: (s, q) => f(s * l * 0.56, q * 3.2) }); }
}
// torches along the way of the sun
for (const [x, z] of [[-7.6, -27], [7.8, -28], [-8.6, -48], [8.4, -47]]) { const y = GY(x, z), h = 8.6 + 0.8 * R(); pipe('oak', [[x, y - 0.3, z], [x + 0.1, y + h * 0.5, z], [x, y + h, z]], [0.20, 0.15], null, { segs: 3, radial: 7 }); made('straw', pf(0.16, 0).c(0.46, 0.7, 0.2, 3).l(0.40, 1.25).l(0, 1.3), 9, xf(x, y + h - 0.5, z)); for (const k of [0.1, 0.45, 0.8]) geo('things', new THREE.TorusGeometry(0.26 + 0.16 * k, 0.045, 4, 10), xf(x, y + h - 0.4 + k * 0.6, z, 0, 1, Math.PI / 2), lump('rope')); fires.push({ at: [x, y + h + 0.45, z], w: 1.5, h: 2.3, n: 2, round: true }); burn(x, y + h + 1.4, z, 0.4, [80, 30, 8], true); }

// the last lintel but one on its way up: a crib of logs, laid crosswise, levers and a ladder
{
  const m = facing(24 * DEG, RR - 6.2), n = 9, d = 1.24; for (let i = 0; i < n; i++) { const y = 0.55 + i * d * 0.96, along = i % 2 === 0; if (along) for (const z of [-2.5, 2.5]) log([-7.6 - R(), y, z], [7.4 + R(), y, z], 0.62, { n: 8, mx: m }); else for (const x of [-6.2, -2.1, 2.1, 6.2]) log([x + 0.3 * R(), y, -3.8 - 0.6 * R()], [x, y, 3.7 + 0.6 * R()], 0.60, { n: 8, mx: m }); }
  const y = 0.55 + n * d * 0.96 - 0.1; stone(HL, 4.4, 14.4, 95, lying(m, 14.4, 0, y + HL / 2, 0), { nw: 3, nd: 2, nc: 1, nv: 8, k: 0.6, c: 0.5, tap: 0, foot: 0, rough: 0.42, dry: true, lid: true });
  for (const q of [-1, 1]) log([q * 8.6, y + 3.6, 6.4], [q * 5.2, y - 0.5, -1.0], 0.30, { n: 6, mx: m, f: 'oak' }); ropes([[-3.4, y - 0.1, 2.5], [-3.4, y + HL + 0.1, 2.4], [-3.4, y + HL + 0.1, -2.4]], 0.16, m); ropes([[3.6, y - 0.1, 2.5], [3.6, y + HL + 0.1, 2.4], [3.6, y + HL + 0.1, -2.4]], 0.16, m);
  for (const q of [-0.8, 0.8]) pipe('oak', [[q + 9.6, 0, 5.4], [q + 8.6, y + 2, 2.4]], [0.20, 0.15], m, { segs: 1, radial: 6 }); for (let i = 1; i < 10; i++) { const t = i / 10.5; pipe('oak', [[-1.0 + 9.6 - t, y * t + 2 * t, 5.4 - 3 * t], [1.0 + 9.6 - t, y * t + 2 * t, 5.4 - 3 * t]], 0.12, m, { segs: 1, radial: 5 }); }
}
// a bluestone on a sledge of oak, rollers before it, ropes in the grass
{
  const [x, z] = SLEDGE, m = xf(x, GY(x, z), z, 0.42); for (let i = 0; i < 5; i++) log([-3.4 - R(), 0.42, 4.6 - i * 2.5], [3.3 + R(), 0.42, 4.4 - i * 2.5 + 0.4 * R()], 0.42, { n: 8, mx: m });
  for (const q of [-1, 1]) lath('oak', [[q * 1.55, 1.25, 5.4], [q * 1.55, 1.18, 0], [q * 1.55, 1.25, -4.4], [q * 1.4, 1.75, -5.9], [q * 1.2, 2.5, -6.5]], 0.72, 0.66, m, { across: [1, 0, 0], segs: 10 }); for (const k of [-3.6, -0.6, 2.4, 4.6]) log([-2.5, 1.86, k], [2.5, 1.86, k + 0.1], 0.32, { n: 7, mx: m, f: 'oak' });
  stone(3.1, 2.7, 9.4, 77, m.clone().multiply(xf(0, 3.40, 5.0, 0, 1, -Math.PI / 2)), { nw: 4, nd: 3, nc: 2, nv: 14, c: 0.7, dome: 0.12, tap: 0.18, rough: 0.7, foot: 0.4, vert: true, tint: [0.66, 0.76, 0.86], dry: true, lid: false });
  for (const k of [-2.4, 0.8, 3.4]) ropes([[-1.75, 1.3, k], [-1.92, 2.4, k + 0.05], [-1.70, 4.5, k + 0.1], [0, 5.02, k + 0.1], [1.70, 4.5, k + 0.05], [1.92, 2.4, k], [1.75, 1.3, k]], 0.13, m);
  for (const q of [-1, 1]) ropes([[q * 1.2, 2.3, -6.3], [q * 2.0, 0.9, -8.2], [q * 3.4, 0.16, -11.0], [q * 2.6, 0.14, -14.2], [q * 4.6, 0.14, -17.0], [q * 3.6, 0.14, -19.4]], 0.15, m);
}

// the hound lies before the fire and looks at whoever sits at the table; its tail beats now and then
{
  const mx = xf(-16.6, GY(-16.6, -9.2) + 0.02, -9.2, 1.32, 5.0); part('hound'); pivots.hound = [-16.6, FL, -9.2]; use(at('hparts/hound.part'), mx, { tint: [1.75, 1.70, 1.62] }); moves.push({ part: 'hound', time: 3.9, breathe: { at: pivots.hound, by: [0.006, 0.022, 0.012] } });
  const root = new THREE.Vector3(0, 0.235, -0.52).applyMatrix4(mx).toArray(); part('tail'); pivots.tail = root; use(at('hparts/tail.part'), mx, { tint: [1.75, 1.70, 1.62] }); moves.push({ part: 'tail', time: 2.6, swing: { at: root, axis: [0, 1, 0], by: 0.13 } }); part('');
}
// jackdaws on the lintels
function jackdaw(x, y, z, ry, s, look) {
  const m = xf(x, y, z, ry, s), soot = (c, k) => lump('soot', [0.42 * k, 0.44 * k, 0.55 * k]); geo('things', new THREE.SphereGeometry(0.30, 8, 6), ON(m, 0, 0.46, 0, 0, 1, -0.62).scale(new THREE.Vector3(0.80, 0.82, 1.45)), soot(0, 1)); geo('things', new THREE.SphereGeometry(0.185, 7, 5), ON(m, look * 0.03, 0.80, 0.24, look), lump('soot', [0.95, 0.98, 1.12]));
  geo('things', new THREE.ConeGeometry(0.055, 0.24, 5), ON(m, Math.sin(look) * 0.23 + look * 0.03, 0.78, 0.24 + Math.cos(look) * 0.23, look, 1, Math.PI / 2 + 0.1), lump('soot', [0.3, 0.3, 0.3])); geo('things', new THREE.BoxGeometry(0.17, 0.05, 0.62), ON(m, 0, 0.20, -0.44, 0, 1, -0.50), soot(0, 0.8)); for (const q of [-1, 1]) pipe('soot', [[q * 0.10, 0.28, 0.02], [q * 0.11, 0, 0.06]], 0.028, m, { segs: 1, radial: 3 });
}
for (const [deg, off, ry, look] of [[-24, -2.1, 0.5, 0.7], [-24, 0.4, -0.3, -0.5], [0, 3.6, 2.6, 0.4], [36, 1.2, 0.8, 0.9], [60, -3, 2.0, -0.6], [-84, 2, 1.2, 0.5], [156, -1, 0.3, -0.7]]) { const m = facing(deg * DEG, RR), p = new THREE.Vector3(off, HU + HL - 0.22, 1.0).applyMatrix4(m); jackdaw(p.x, p.y, p.z, -deg * DEG + ry, 1.25, look); }
{ const m = facing(-62 * DEG, RT), p = new THREE.Vector3(6.2, 4.90 * M + 4.42, 1.2).applyMatrix4(m); jackdaw(p.x, p.y, p.z, 0.9, 1.25, 0.7); }

// ---- on the altar -------------------------------------------------------------------------------------------------------
part('ontable');
{
  const T = (x, z, ry, s) => xf(x, TOP + 0.005, z, ry, s), r = rng(5), clay = [0.98, 0.94, 0.88];
  const card = (name, m, x, y, z, w, h, ry, lean, g) => { const uv = cell(name), c = Math.cos(ry) * w / 2, s = Math.sin(ry) * w / 2, lx = Math.cos(lean[0]) * lean[1], lz = Math.sin(lean[0]) * lean[1], v = [[x - c, y, z - s], [x + c, y, z + s], [x - c + lx, y + h, z - s + lz], [x + c + lx, y + h, z + s + lz]].map((p) => new THREE.Vector3(...p).applyMatrix4(m).toArray()).flat(), n = nrm([lx * 0.5, 0.75, -0.6]); mesh('leaf', v, [...n, ...n, ...n, ...n], [...uv(0, 0), ...uv(1, 0), ...uv(0, 1), ...uv(1, 1)], [0, 1, 2, 1, 3, 2], null, { tint: [g, g, g] }); };
  { // a grooved pot, full of what the meadow gave
    const m = T(-8.35, -6.85, 0.3, 0.84); turn('art', pf(0.02, 0).band('plain').l(0.66, 0).c(0.76, 0.09, 0.4, 3).band('clay').c(0.95, 1.0, 0.06, 3).band('claydots').l(0.99, 1.36).band('clay').c(1.0, 2.0, 0.04, 2).band('plain').l(1.08, 2.10).c(0.96, 2.14, 0.6, 3).l(0.90, 1.70), 30, m, { tint: clay }); made('soot', pf(0.90, 1.74).l(0, 1.74), 16, m);
    [['daisy', 0.1, 1.7], ['poppy', 1.3, 1.9], ['harebell', 2.2, 2.0], ['butter', 3.1, 1.8], ['daisy', 3.9, 1.75], ['poppy', 4.7, 1.75], ['seed', 5.5, 2.4], ['clover', 0.7, 1.5], ['seed', 2.7, 2.3], ['fern', 4.3, 1.7], ['harebell', 5.9, 2.0], ['fern', 1.8, 1.6]].forEach(([k, a, h], i) => card(k, m, Math.cos(a) * 0.35, 1.55, Math.sin(a) * 0.35, 1.7, h, a * 1.9 + i, [a, 0.75 + 0.25 * r()], 1.0 + 0.2 * r()));
  }
  { // a turned bowl of crab apples, nuts and berries
    const m = T(8.3, -6.8, 0.2); made('oak', pf(0.02, 0).l(0.62, 0).c(0.70, 0.10, -0.3, 2).thru([[1.18, 0.42], [1.42, 0.86]], 4).c(1.32, 0.90, 0.6, 3).thru([[1.10, 0.52], [0.60, 0.24], [0.02, 0.20]], 4), 30, m, { tint: [0.86, 0.72, 0.60] });
    const ball = (f, x, y, z, s, tint, d) => geo('things', new THREE.SphereGeometry(s, ...[[5, 4], [8, 6], [14, 10]][d]), ON(m, x, y, z, r() * 6, 1, r() * 0.9), lump(f, tint));
    for (const [x, y, z, s] of [[0, 0.62, 0, 0.33], [0.56, 0.66, 0.18, 0.30], [-0.42, 0.64, 0.46, 0.31], [-0.50, 0.66, -0.36, 0.30], [0.22, 0.68, -0.60, 0.29], [0.16, 0.72, 0.66, 0.28], [0.05, 1.10, -0.10, 0.30], [-0.88, 0.80, 0.10, 0.25], [0.82, 0.80, -0.42, 0.25]]) { ball('apple', x, y, z, s, [0.95 + 0.2 * r(), 0.95 + 0.2 * r(), 0.9], 2); pipe('oak', [[x, y + s * 0.9, z], [x + 0.05, y + s * 1.35, z + 0.03]], 0.02, m, { segs: 1, radial: 3 }); }
    for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 0.55 + 0.5 * r(); ball('hazel', Math.cos(a) * d, 0.80 + 0.10 * r(), Math.sin(a) * d, 0.125, [1, 1, 1], 1); } for (const [x, z] of [[-1.75, 0.6], [-1.55, 0.95], [-1.95, 1.05]]) ball('hazel', x, 0.12, z, 0.13, [1, 1, 1], 1);
    for (const [cx, cz, cy] of [[0.55, 0.62, 0.98], [-0.18, -0.84, 0.92], [-0.95, -0.35, 0.94]]) for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.055 * Math.sqrt(i); ball('berry', cx + Math.cos(a) * d * 1.3, cy + 0.10 - d * 0.5, cz + Math.sin(a) * d * 1.3, 0.062, [0.7, 0.55, 0.8], 0); }
  }
  { // an antler for a pick, and the balls of stone that dressed the sarsens
    const m = T(-8.05, 6.75, 0.55); pipe('antler', [[-1.9, 0.17, 0.25], [-0.9, 0.18, 0.02], [0.3, 0.20, -0.10], [1.4, 0.19, 0.08], [2.05, 0.18, 0.40]], [0.15, 0.115], m, { segs: 14, radial: 8 }); geo('things', new THREE.TorusGeometry(0.17, 0.05, 5, 12), ON(m, -1.85, 0.17, 0.24, 1.32), lump('antler')); pipe('antler', [[-1.6, 0.18, 0.16], [-1.55, 0.26, -0.45], [-1.15, 0.34, -1.05], [-0.60, 0.36, -1.40]], [0.115, 0.022], m, { segs: 9, radial: 7 }); pipe('antler', [[0.25, 0.20, -0.10], [0.45, 0.24, -0.50], [0.85, 0.28, -0.78]], [0.085, 0.02], m, { segs: 6, radial: 6 }); pipe('antler', [[2.0, 0.18, 0.36], [2.3, 0.22, 0.70], [2.35, 0.26, 1.10]], [0.10, 0.02], m, { segs: 5, radial: 6 }); pipe('antler', [[2.0, 0.18, 0.36], [2.45, 0.22, 0.40], [2.80, 0.28, 0.60]], [0.09, 0.02], m, { segs: 5, radial: 6 });
    for (const [x, z, s, q] of [[-0.35, 1.05, 0.40, 1], [0.65, 1.20, 0.31, 2], [0.12, 1.75, 0.24, 3]]) { const g = new THREE.SphereGeometry(s, 16, 11), P = g.attributes.position; for (let k = 0; k < P.count; k++) { const a = [P.getX(k), P.getY(k), P.getZ(k)], f = 1 + 0.10 * lumps(a[0] / s * 1.6 + q * 7, a[1] / s * 1.6, a[2] / s * 1.6); P.setXYZ(k, a[0] * f, a[1] * f * 0.90, a[2] * f); } geo('things', g, ON(m, x, s * 0.88, z, q * 2), lump(q === 2 ? 'flint' : 'chalk', q === 2 ? [1, 1, 1] : [0.72, 0.68, 0.62])); }
  }
  { // an axe of polished greenstone in an ash haft, arrowheads, the gold lozenge of a chief on its square of hide
    const m = T(7.45, 6.65, -0.42); pipe('oak', [[-2.2, 0.15, 0.35], [-0.8, 0.15, 0.12], [0.7, 0.17, 0.0], [2.30, 0.20, -0.05]], [0.10, 0.165], m, { segs: 11, radial: 9 }); geo('things', new THREE.SphereGeometry(0.27, 12, 8), ON(m, 1.75, 0.22, -0.05).scale(new THREE.Vector3(1.25, 0.80, 1.0)), lump('oak'));
    { const g = of('flint', 0.5), b = ON(m, 1.76, 0.23, 0.55, 0.05); for (const q of [1, -1]) sheet('things', (s, t) => { const u = 2 * s - 1, w = 0.13 + 0.37 * Math.pow(t, 0.72), th = 0.155 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t)), 0.62) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u), 2.4))), v = new THREE.Vector3(u * w * q, th * q, -(t * 1.95 - 0.16 * Math.pow(Math.abs(u), 2.2) * t + 0.07 * (1 - t) * (1 - u * u) * -1)).applyMatrix4(b); return [v.x, v.y, v.z]; }, 10, 12, 1, 1, { vert: true, uv: (s, t) => g(s * 1.2, t * 1.8), tint: [0.80, 1.75, 1.05] }); } geo('things', new THREE.SphereGeometry(0.165, 9, 6), ON(m, 2.30, 0.20, -0.05), lump('cut')); for (const q of [-0.46, -0.38, 0.40, 0.48]) geo('things', new THREE.TorusGeometry(0.170, 0.036, 5, 14), ON(m, 1.76 + q, 0.20, -0.04, 1.54), lump('rope')); for (let i = 0; i < 7; i++) geo('things', new THREE.TorusGeometry(0.108, 0.026, 4, 10), ON(m, -2.0 + i * 0.09, 0.15, 0.32 - i * 0.014, 1.42), lump('hide', [0.7, 0.6, 0.5]));
    for (const [x, z, a] of [[-0.9, 1.0, 0.4], [-0.45, 1.25, 1.1], [-1.25, 1.35, 2.2]]) geo('things', new THREE.OctahedronGeometry(1, 0), ON(m, x, 0.05, z, a).scale(new THREE.Vector3(0.12, 0.040, 0.25)), lump('flint', [3.2, 2.6, 1.9]));
    const h = of('hide', 0.4); sheet('things', (s, t) => { const x = 0.35 + s * 1.7, z = 0.72 + t * 1.45; const v = new THREE.Vector3(x + 0.05 * lumps(t * 4, 2, s), 0.035 + 0.025 * lumps(s * 3, t * 3, 5), z + 0.05 * lumps(s * 4, 7, t)).applyMatrix4(m); return [v.x, v.y, v.z]; }, 6, 6, 1, 1, { vert: true, flip: true, uv: (s, t) => h(s * 1.7, t * 1.45), tint: [0.62, 0.50, 0.42] });
    const c = ON(m, 1.2, 0.085, 1.44, 0.2), dia = (k, y) => [[k * 0.62, y, 0], [0, y, k * 0.50], [-k * 0.62, y, 0], [0, y, -k * 0.50]]; const P = [], N = [], I = [], quad = (a, b, c2, d) => { const n = P.length / 3, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], q = nrm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); for (const p of [a, b, c2, d]) { const w = new THREE.Vector3(...p).applyMatrix4(c), nn = new THREE.Vector3(...q).transformDirection(c); P.push(w.x, w.y, w.z); N.push(nn.x, nn.y, nn.z); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    const rows = [[1.0, -0.03], [0.985, 0.020], [0.90, 0.045], [0.86, 0.030], [0.82, 0.030], [0.78, 0.045], [0.68, 0.045], [0.64, 0.030], [0.60, 0.030], [0.56, 0.045], [0.44, 0.045], [0.40, 0.030], [0.36, 0.030], [0.32, 0.048], [0.0, 0.062]]; for (let i = 0; i + 1 < rows.length; i++) { const a = dia(...rows[i]), b = dia(...rows[i + 1]); for (let q = 0; q < 4; q++) { const w = (q + 1) % 4; quad(a[w], a[q], b[q], b[w]); } } mesh('gold', P, N, P.filter((_, i) => i % 3 !== 1).map(() => 0), I, null, {});
  }
  { // a cup of chalk with fat and a wick
    const m = T(-9.0, -4.35, 0); made('chalk', pf(0.02, 0).l(0.30, 0).thru([[0.42, 0.20], [0.40, 0.42]], 3).c(0.33, 0.44, 0.6, 2).thru([[0.28, 0.28], [0.02, 0.24]], 2), 18, m); made('straw', pf(0.29, 0.30).l(0, 0.32), 12, m, { tint: [1.6, 1.3, 0.8] }); fires.push({ at: [-9.0, TOP + 0.30, -4.35], w: 0.30, h: 0.62, n: 2, round: true, part: 'ontable' }); burn(-9.0, TOP + 0.72, -4.35, 0.10, [16, 6.2, 1.7], true);
  }
}
part('');

// ---- mist ---------------------------------------------------------------------------------------------------------------
const glowing = (a, k) => { const t = Math.pow(0.5 + 0.5 * Math.cos(a), 2.6); return [mix(0.30, 1.05, t) * k, mix(0.31, 0.60, t) * k, mix(0.46, 0.34, t) * k]; };
function bank(m, r, h, y, reps, k, dense) { const n = 48, tint = [], shade = []; for (let j = 0; j <= 1; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU; tint.push(...glowing(a, k)); shade.push(dense); } sheet(m, (s, t) => { const a = s * TAU; return [Math.sin(a) * r, FL + y + t * h, CZ * 0.6 - Math.cos(a) * r]; }, n, 1, 1, 1, { vert: true, side: 'mist', uv: (s, t) => [s * reps, t], tint, shade }); }
bank('haze', 150, 9.5, -1.2, 7, 1.0, 0.55); bank('mist', 100, 7.5, -1, 6, 0.95, 0.52); bank('haze', 61, 7.0, -0.8, 5, 0.85, 0.50); bank('mist', 44, 5.2, -0.6, 4, 0.75, 0.40);
// the sun comes through the gaps as shafts
for (const g of [-3, -2, -1, 0, 1, 2, 3]) { const a = g * 12 * DEG, X = Math.sin(a) * RR, Z = CZ - Math.cos(a) * RR, y1 = HU - 0.6, len = 62, k = 0.34 * (1 - 0.13 * Math.abs(g)); for (const q of [-1.7, 0, 1.7]) sheet('shaft', (s, t) => [X + q, FL + mix(-0.2, y1 - s * len * Math.tan(EL), t), Z + 3 + s * len], 1, 1, 1, 1, { vert: true, side: 'mist', tint: [1.0 * k, 0.56 * k, 0.20 * k], uv: (s, t) => [s, t] }); }

// ---- for the game ----------------------------------------------------------------------------------------------------------
const mats = {}; for (const [n, [, d]] of Object.entries(DRAWN)) mats[n] = d;
const pics = {}, colour = (n, o) => { pics[n + '-c'] = Object.assign({ file: at('hs/' + n + '-c.png'), kind: 'colour' }, o); }, two = (n, k, o) => { pics[n + '-' + k] = Object.assign({ file: at(`hs/${n}-${k}.png`), kind: 'two' }, o); };
colour('sarsen', { tile: 1, sharp: 8, q: 84 }); two('sarsen', 'n', { tile: 1, sharp: 8, q: 68 }); two('sarsen', 'r', { tile: 1, q: 74, wide: 256 });
colour('grass', { tile: 1, sharp: 8, q: 76 }); two('grass', 'n', { tile: 1, sharp: 4, q: 74, wide: 512 }); two('grass', 'r', { tile: 1, q: 72, wide: 256 });
colour('table', { sharp: 8, q: 79 }); two('table', 'n', { sharp: 8, q: 66 }); two('table', 'r', { q: 78, wide: 1024 });
colour('art', { tile: 1, sharp: 8, q: 80, wide: 1024 }); two('art', 'n', { tile: 1, q: 76, wide: 1024 }); two('art', 'r', { tile: 1, q: 74, wide: 512 });
colour('things', { q: 82 }); two('things', 'n', { q: 64 }); two('things', 'r', { q: 78 });
colour('plants', { q: 84 }); two('plants', 'r', { q: 86 }); two('mist', 'r', { tile: 1, q: 88 }); two('shaft', 'r', { q: 88 });
const layer = (n, a, k) => ({ c: n + '-c', a, k, f: FAR[n].f, warp: FAR[n].warp, on: [[188, FL - 0.7], [560, FL - 0.7], [560, 84]] });
const GAIN = 1.0, layers = Object.keys(FAR).filter((n) => FAR[n].f);
for (const [n, kind, o] of [['sky-c', 'colour', { levels: 1, q: 90 }], ...layers.map((n) => [n + '-c', 'colour', { sharp: 4, q: 86 }]), ['cover-r', 'two', { q: 88 }], ['cover2-r', 'two', { q: 88 }]]) pics[n] = Object.assign({ file: at('hview/' + n + '.png'), kind }, o);
module.exports = {
  lights, pivots, split: 500, whole: ['table', 'ember', 'earth', 'mist', 'haze', 'shaft', 'art'],
  pack: {
    flames, fires, steam, simplify: { mats: { sarsen: 0.012, grass: 0.012 }, parts: { ontable: 0.003 } }, light: { gain: GAIN, k: 4, most: 14 }, mats, pics, env: { k: 2.5, env: { face: 256, sizes: 6 }, envtable: { face: 256, sizes: 1 } },
    look: {
      box: [[-66, FL, CZ - 66], [66, 40, CZ + 66]], probe: [0, 3.2, 0], floorY: FL, tableY: TOP, chandelierY: 7.8, under: 9.4, bounds: { r: 16, y0: -4, y1: 13.5, tableS: 10.2, tableY: TOP, solid: [] },
      outdoor: false, vista: true, fog: '#c9a58c', fogDensity: 0, hemi: ['#cfc4d8', '#5d5a3c'], lights: { hemi: 0.95, chand: 0, color: '#ffc58a', fire: 1 }, glow: 0.9,
      key: { from: [4, 12, -22], color: '#ffc88a', power: 3.6 },
    },
    far: { eye: [0, 5.5, 0], sun: SEEN, low: -4, bend: 1.35, warp: FAR.sky.warp, glow: 3.4 * GAIN / Math.PI, halo: [1.5, 0.95, 0.48], sheets: [layer('front', 'cover-r', 0), layer('east', 'cover-r', 1), layer('west', 'cover2-r', 0)] },
    birds: [{ from: [60, 24, -150], go: [-6.5, 0.1, 0.6], span: 190, n: 11, size: 0.9, tint: [0.12, 0.10, 0.12] }], snow: { box: [-26, 26, FL + 0.4, 9, -44, 14], n: 220, size: 0.034, fall: -0.06, wind: [0.22, 0.10], light: [1.5, 0.85, 0.36] }, moves,
  },
};
