'use strict';
// The great window of the Midnight Library as outlines: ../library.js cuts them out of the stone, pictures.js paints the glass
// that fills them. x from the window's middle, y in the room's own height (the table's top is at -0.46).
//   GLASS        what the picture of the glass covers: left, sill, width, height, dots a unit
//   arch(d, n)   the opening in the wall, d wider all round, from the sill on the left over the point to the sill on the right
//   openings()   [{ kind: 'light' | 'foil' | 'eye', at: [x, y], r | w, pts }]     each a closed outline, anticlockwise as one looks at it
const A = 7.8, SILL = -1.2, SPRING = 6.6, POINT = 15.6, RISE = POINT - SPRING, R = (A * A + RISE * RISE) / (2 * A), TAU = Math.PI * 2;
const GLASS = { x: -A, y: SILL, w: 2 * A, h: POINT - SILL, k: 60 };
const LIGHT = { w: 2.72, gap: 3.22, spring: [7.0, 8.6, 9.4, 8.6, 7.0], rise: 2.0 };
const FOILS = [[0, 13.35, 1.28, 8], [-3.0, 12.1, 1.10, 6], [3.0, 12.1, 1.10, 6], [-5.45, 10.15, 0.90, 5], [5.45, 10.15, 0.90, 5]];
const EYES = [[1.5, 11.3, 0.30], [4.7, 11.75, 0.42], [1.75, 14.02, 0.36]];

// a pointed arch of two arcs: half its width, its rise; t runs from the left springing over the point to the right one
function pointed(a, h) {
  const r = (a * a + h * h) / (2 * a), e = Math.asin(h / r);
  return (t) => { const q = t < 0.5 ? -1 : 1, u = (t < 0.5 ? t : 1 - t) * 2 * e; return [q * (a - r + r * Math.cos(u)), r * Math.sin(u)]; };
}
function arch(d, n) {
  d = d || 0; const P = pointed(A + d, RISE + d * 1.1), m = 2 * (n || 14), out = [[-A - d, SILL - d]];
  for (let i = 0; i <= m; i++) { const p = P(i / m); out.push([p[0], SPRING + p[1]]); }
  out.push([A + d, SILL - d]); return out;
}
// how far a cusp reaches in at t, the cusps standing at `at`
const cusp = (t, at, wide, deep) => { let k = 0; for (const c of at) k = Math.max(k, Math.pow(Math.max(0, 1 - Math.abs(t - c) / wide), 1.6)); return k * deep; };
function light(i) {
  const c = (i - 2) * LIGHT.gap, w = LIGHT.w / 2, y = LIGHT.spring[i], P = pointed(w, LIGHT.rise), n = 24, up = [];
  for (let j = 0; j <= n; j++) { const t = j / n, p = P(t), k = cusp(t, [0.27, 0.73], 0.16, 0.46), l = Math.hypot(p[0], p[1] + 0.5) || 1; up.push([c + p[0] * (1 - k / l), y + p[1] - (p[1] + 0.5) * k / l]); }
  return { kind: 'light', n: i, at: [c, y], w: LIGHT.w, pts: [[c + w, SILL], ...up.reverse(), [c - w, SILL]] };
}
function foil([x, y, r, n]) {
  const m = n * 8, at = Array.from({ length: n }, (_, i) => (i + 0.5) / n), pts = [];
  for (let j = 0; j < m; j++) { const t = j / m, k = r - cusp(t, at, 0.42 / n, r * 0.24), a = Math.PI / 2 + t * TAU; pts.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); }
  return { kind: 'foil', at: [x, y], r, foils: n, pts };
}
const eye = ([x, y, r]) => ({ kind: 'eye', at: [x, y], r, pts: Array.from({ length: 12 }, (_, j) => { const a = j / 12 * TAU; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }) });
const openings = () => [...[0, 1, 2, 3, 4].map(light), ...FOILS.map(foil), ...EYES.flatMap((e) => [e, [-e[0], e[1], e[2]]]).map(eye)];
module.exports = { A, SILL, SPRING, POINT, GLASS, arch, openings };
