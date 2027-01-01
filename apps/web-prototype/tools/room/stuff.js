'use strict';
// What most rooms' files need besides shapes.js: soft noise, curves, and small things made of the fields of
// a sheet of stuffs (stuffs.py).   const { mix, step, noise, through, stuffs } = require('../stuff.js');
//   const { of, lump, made, stick, pipe, lath } = stuffs(['clay', 'gloss', ...]);     the same sixteen names, in the same order
const L = require('./shapes.js');
const { THREE, K, geo, turn, block, sheet } = L;
const mix = (a, b, t) => a + (b - a) * t, step = L.smooth;
const noise = (() => {
  const p = new Float32Array(4096), r = L.rng(77); for (let i = 0; i < 4096; i++) p[i] = r();
  const dot = (i, j) => p[((i * 57 + j * 131) % 4096 + 4096) % 4096];
  return (x, y) => { let s = 0, a = 0.5; for (let o = 0; o < 4; o++) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, U = u * u * (3 - 2 * u), W = v * v * (3 - 2 * v); s += a * ((dot(i, j) * (1 - U) + dot(i + 1, j) * U) * (1 - W) + (dot(i, j + 1) * (1 - U) + dot(i + 1, j + 1) * U) * W); a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.01 + 5.3; } return s / 0.9375; };
})();
const through = (pts, closed) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!closed), k = (t) => Math.min(1, Math.max(0, t)); return { p: (t) => c.getPointAt(k(t)).toArray(), d: (t) => c.getTangentAt(k(t)).toArray(), length: c.getLength() }; };
const fold = (x) => { const m = ((x % 2) + 2) % 2; return m > 1 ? 2 - m : m; };   // back and forth, so nothing crosses into the next field

// opt.centred: a stick shows its field from edge to edge (without it, it is folded at the stick's middle and plain along it)
function stuffs(names, m, opt) {
  m = m || 'things'; const F = {}; names.forEach((n, i) => { F[n] = [i % 4, i >> 2]; }); const get = (f) => { if (!F[f]) throw new Error('no stuff ' + f); return F[f]; };
  // a place in a field; k: how many times it is laid over a unit
  const of = (f, k) => { const [i, j] = get(f); return (a, b) => [(i + 0.05 + 0.90 * fold(a * (k || 1))) / 4, 1 - (j + 0.05 + 0.90 * fold(b * (k || 1))) / 4]; };
  const on = (f, size, k) => { const q = of(f), s = Math.min(k || 0.5, 0.98 / size); return (a, b) => q(0.5 + a * s, 0.5 + b * s); };      // for a block of this size, whose middle is (0, 0)
  const lump = (f, tint) => { const [i, j] = get(f); return Object.assign({ uv: [(i + 0.05) / 4, 1 - (j + 0.95) / 4], uvk: 0.225 }, tint ? { tint } : {}); };   // for a three.js geometry's own picture coordinates
  const made = (f, P, n, mx, o) => { const q = of(f); turn(m, P, n, mx, Object.assign({ uv: (t, r) => q(t * 2, r.d * ((o && o.k) || 0.6)) }, o)); };
  const stick = (f, w, h, d, mx, o) => block(m, w, h, d, mx, Object.assign({ uv: opt && opt.centred ? on(f, Math.max(w, h, d)) : of(f, 0.5), r: Math.min(w, h, d) * 0.14 }, o));
  const wall = (o) => (o && typeof o.side === 'string' ? { side: o.side } : {});     // the side of the room a thing goes with, when it is not to be read off its place
  // a round rod through the points; r may be [at the start, at the end]; `end`: the share of r left at its tip
  const pipe = (f, pts, r, mx, o) => { o = o || {}; const [a, b] = Array.isArray(r) ? r : [r, r * (o.end === undefined ? 1 : o.end)]; geo(m, K.tube(pts, a, Object.assign({ segs: 8, radial: 6 }, a === b ? {} : { radiusAt: (t) => mix(1, b / a, t) }, o)), mx, Object.assign(lump(f, o.tint), wall(o))); };
  // a bent lath of four flat sides through the points: w wide along o.across (or a vector o.side), d thick; either may be [at the start, at the end] or a function of the way along
  const lath = (f, pts, w, d, mx, o) => {
    o = o || {}; const c = through(pts), q = of(f, 0.6), n = o.segs || 8, side = new THREE.Vector3(...(o.across || (Array.isArray(o.side) ? o.side : [1, 0, 0]))).normalize(), at = (v, t) => (Array.isArray(v) ? mix(v[0], v[1], t) : typeof v === 'function' ? v(t) : v), a = new THREE.Vector3(), b = new THREE.Vector3(), m2 = mx || new THREE.Matrix4();
    const P = (t, x, y) => { a.set(...c.d(t)); b.crossVectors(a, side).normalize(); const p = c.p(t); return new THREE.Vector3(p[0] + side.x * x * at(w, t) / 2 + b.x * y * at(d, t) / 2, p[1] + side.y * x * at(w, t) / 2 + b.y * y * at(d, t) / 2, p[2] + side.z * x * at(w, t) / 2 + b.z * y * at(d, t) / 2).applyMatrix4(m2).toArray(); }, C = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    C.forEach((u, i) => { const v = C[(i + 1) % 4]; sheet(m, (s, t) => P(t, mix(u[0], v[0], s), mix(u[1], v[1], s)), 1, n, 1, c.length, Object.assign({ vert: true, tint: o.tint, uv: (s, t) => q(t * c.length, 0.1 + 0.2 * i + 0.18 * s) }, wall(o))); });
    for (const t of [0, 1]) sheet(m, (r, s) => P(t, (r * 2 - 1) * (t ? 1 : -1), s * 2 - 1), 1, 1, 1, 1, Object.assign({ vert: true, flip: true, tint: o.tint, uv: (r, s) => q(r * 0.2, s * 0.2) }, wall(o)));
  };
  return { of, on, lump, made, stick, pipe, lath };
}
module.exports = { mix, step, noise, through, fold, stuffs };
