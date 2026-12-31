'use strict';
// A Chinese dragon drawn along any line, with its pearl and its clouds, for pen.js pictures: gold laid on lacquer, silk, porcelain.
//   const { dragons } = require('../../dragon.js');  inside a drawing function: const { dragon, pearl, cloud, waves } = dragons(P);
//   dragon(c, points, w, o)   points [x, y] from the neck to the tail, w: how thick the body is, o: { body, belly, line, fin, hair,
//                             flip: the back on the other side, nod: the head bent, turn: -1 for a head upside down, legs: [[where along it, how long, how far it bends], ...] }
function dragons(P) {
  const { shape, line, brush, disc } = P;
  const GOLD = { body: '#e3b34a', belly: '#f4d98c', line: '#7a4a12', fin: '#c98a2a', hair: '#d9a440', eye: '#fff4dc', red: '#a8201a' };
  function spine(pts) {      // even steps along a smooth line
    const Q = [], n = pts.length, q = (j) => pts[Math.max(0, Math.min(n - 1, j))];
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 24; k++) { const u = k / 24, [a, b, d, e] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; Q.push([0, 1].map((j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * u * u + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * u * u * u))); }
    Q.push(pts[n - 1]); const S = [0]; for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const L = S[S.length - 1];
    const at = (t) => { const s = Math.max(0, Math.min(1, t)) * L; let i = 1; while (i < S.length - 1 && S[i] < s) i++; const k = (s - S[i - 1]) / (S[i] - S[i - 1] || 1); return [Q[i - 1][0] + (Q[i][0] - Q[i - 1][0]) * k, Q[i - 1][1] + (Q[i][1] - Q[i - 1][1]) * k]; };
    const dir = (t) => { const a = at(t - 0.006), b = at(t + 0.006), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    return { at, dir, L };
  }
  function dragon(c, pts, w, o) {
    o = Object.assign({}, GOLD, o); const s = spine(pts), up = o.flip ? -1 : 1, fine = Math.max(0.7, w * 0.045);
    const wide = (t) => w * (t < 0.12 ? 0.62 + 0.38 * Math.sin(t / 0.12 * Math.PI / 2) : t < 0.45 ? 1 : Math.pow(Math.max(0, 1 - (t - 0.45) / 0.555), 0.75) * 0.95 + 0.05), side = (t, k) => { const p = s.at(t), d = s.dir(t); return [p[0] + d[1] * k * up, p[1] - d[0] * k * up]; };      // k > 0: toward the back
    const claws = (x, y, a, z) => { for (let i = 0; i < 5; i++) { const b = a + (i < 4 ? (i - 1.5) * 0.46 : 2.7), l = z * (i < 4 ? 1 : 0.7), e = [x + Math.cos(b) * l, y + Math.sin(b) * l], m = [x + Math.cos(b + 0.25) * l * 0.55, y + Math.sin(b + 0.25) * l * 0.55]; brush(c, [[x, y], m, e], o.body, [z * 0.34, z * 0.26, 0.4], { proud: 1, line: fine, edge: o.line }); } shape(c, disc(x, y, z * 0.34, z * 0.30, a), o.body, { proud: 1, line: fine, edge: o.line }); };
    const flame = (x, y, a, l, k, n, spread) => { for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * spread, q = l * (1 - 0.16 * Math.abs(i - (n - 1) / 2)); brush(c, [[x, y], [x + Math.cos(b + 0.35) * q * 0.45, y + Math.sin(b + 0.35) * q * 0.45], [x + Math.cos(b - 0.1) * q * 0.8, y + Math.sin(b - 0.1) * q * 0.8], [x + Math.cos(b + 0.3) * q, y + Math.sin(b + 0.3) * q]], o.hair, [k, k * 1.1, k * 0.6, 0.3], { proud: 1, line: fine * 0.7, edge: o.line }); } };
    const leg = ([t, len, bend, out], back) => {
      const k = out === undefined ? -1 : out, p = side(t, k * wide(t) * 0.15), d = s.dir(t), n = [d[1] * up * k, -d[0] * up * k], l = w * len, e = [p[0] + n[0] * l * 0.62 + d[0] * l * 0.52 * bend, p[1] + n[1] * l * 0.62 + d[1] * l * 0.52 * bend], f = [e[0] + n[0] * l * 0.50 - d[0] * l * 0.58 * bend, e[1] + n[1] * l * 0.50 - d[1] * l * 0.58 * bend], a = Math.atan2(f[1] - e[1], f[0] - e[0]);
      flame(e[0], e[1], Math.atan2(d[1] * bend + n[1] * 0.2, d[0] * bend + n[0] * 0.2), w * 1.1, w * 0.16, 4, 0.34); shape(c, disc(p[0], p[1], w * 0.41), o.body, { proud: 1, line: fine, edge: o.line }); shape(c, disc(e[0], e[1], w * 0.21), o.body, { proud: 1, line: fine, edge: o.line }); brush(c, [p, [(p[0] + e[0]) / 2 + d[0] * l * 0.1 * bend, (p[1] + e[1]) / 2 + d[1] * l * 0.1 * bend], e], o.body, [w * 0.82, w * 0.62, w * 0.40], { proud: 1, line: fine, edge: o.line }); brush(c, [e, [(e[0] + f[0]) / 2, (e[1] + f[1]) / 2], f], o.body, [w * 0.42, w * 0.34, w * 0.30], { proud: 1, line: fine, edge: o.line }); claws(f[0], f[1], a, w * 0.62);
      for (let i = 1; i < 4; i++) { const q = i / 4, x = p[0] + (e[0] - p[0]) * q, y = p[1] + (e[1] - p[1]) * q; line(c, `M ${x - n[1] * w * 0.2} ${y + n[0] * w * 0.2} Q ${x + n[0] * w * 0.16} ${y + n[1] * w * 0.16} ${x + n[1] * w * 0.2} ${y - n[0] * w * 0.2}`, o.line, fine); }
    };
    const legs = o.legs || [[0.20, 1.5, 1], [0.27, 1.5, -1, 1], [0.58, 1.4, -1], [0.66, 1.4, 1, 1]]; legs.forEach((l) => l[3] === 1 && leg(l));
    { const n = Math.round(s.L / (w * 0.36)); for (let i = 1; i < n - 1; i++) { const t = i / n, a = side(t - 0.4 / n, wide(t) * 0.44), b = side(t + 0.55 / n, wide(t) * 0.44), e = side(t + 1.05 / n, wide(t) * (0.44 + 0.30 * (1 - 0.4 * t)) + w * 0.05); shape(c, `M ${a} Q ${side(t, wide(t) * 0.62)} ${e} Q ${side(t + 0.8 / n, wide(t) * 0.52)} ${b} Z`, o.fin, { proud: 1, line: fine * 0.8, edge: o.line }); } }      // the comb along its back
    { const N = 150, A = [], B = []; for (let i = 0; i <= N; i++) { const t = i / N; A.push(side(t, wide(t) / 2)); B.unshift(side(t, -wide(t) / 2)); } const p = new Path2D(); A.concat(B).forEach((q, i) => (i ? p.lineTo(...q) : p.moveTo(...q))); p.closePath(); shape(c, p, o.body, { proud: 1, line: fine * 1.3, edge: o.line }); }
    { const N = 110, p = new Path2D(); for (let i = 0; i <= N; i++) { const t = i / N; (i ? p.lineTo.bind(p) : p.moveTo.bind(p))(...side(t, -wide(t) * 0.16)); } for (let i = N; i >= 0; i--) { const t = i / N; p.lineTo(...side(t, -wide(t) * 0.47)); } p.closePath(); shape(c, p, o.belly, { line: fine, edge: o.line }); const n = Math.round(s.L / (w * 0.19)); for (let i = 1; i < n; i++) { const t = i / n; line(c, `M ${side(t, -wide(t) * 0.17)} Q ${side(t + 0.3 / n, -wide(t) * 0.32)} ${side(t, -wide(t) * 0.47)}`, o.line, fine * 0.8); } }
    { const step = w * 0.215, n = Math.round(s.L / step); for (let i = 1; i < n; i++) for (let j = 0; j < 3; j++) { const t = (i + (j % 2) * 0.5) / n, k = wide(t), y = (-0.06 + j * 0.20) * k; if (t > 0.97) continue; const a = side(t, y - 0.105 * k), b = side(t, y + 0.105 * k), e = side(t + 1.05 / n, y); line(c, `M ${a} Q ${side(t + 0.95 / n, y - 0.10 * k)} ${e} Q ${side(t + 0.95 / n, y + 0.10 * k)} ${b}`, o.line, fine * 0.85); } }      // scales, one over the other
    legs.forEach((l) => l[3] !== 1 && leg(l));
    { const e = s.at(1), d = s.dir(0.995); flame(e[0], e[1], Math.atan2(d[1], d[0]), w * 1.9, w * 0.24, 5, 0.36); }
    // the head, drawn looking to the right, one unit the thickness of the body
    const h = s.at(0), hd = s.dir(0), z = w * (o.head || 0.98), a = Math.atan2(-hd[1], -hd[0]) + (o.nod || 0); c.save(); c.at(h[0], h[1], z, z * (Math.cos(a) < 0 ? -1 : 1) * (o.turn || 1), a); const f = 0.045, S = (d, col, q) => shape(c, d, col, Object.assign({ proud: 1, line: f, edge: o.line }, q)), B = (p, col, k, q) => brush(c, p, col, k, Object.assign({ proud: 1, line: f * 0.7, edge: o.line }, q));
    for (let i = 0; i < 8; i++) { const q = -0.95 + i * 0.30; B([[-0.15, q * 0.45], [-0.75, q * 0.75 - 0.05], [-1.35, q * 0.95 + 0.10 * Math.sin(i * 2)], [-1.95 + 0.12 * (i % 3), q * 1.15 + 0.22 * Math.cos(i * 1.7)]], o.hair, [0.20, 0.26, 0.18, 0.01]); }      // the mane
    for (const q of [0, 0.22]) { B([[-0.10 + q, -0.52], [-0.60 + q, -0.98], [-1.20 + q, -1.10], [-1.75 + q, -1.42]], o.belly, [0.20, 0.16, 0.13, 0.03]); B([[-0.86 + q, -1.05], [-1.10 + q, -1.40], [-1.02 + q, -1.68]], o.belly, [0.12, 0.10, 0.02]); }      // antlers
    S('M 0.18 0.10 C 0.45 0.22 0.85 0.24 1.08 0.17 C 1.30 0.16 1.40 0.34 1.28 0.46 C 1.05 0.62 0.60 0.64 0.20 0.56 C -0.10 0.52 -0.35 0.44 -0.42 0.30 Z', o.body); S('M 0.25 0.12 C 0.55 0.20 0.90 0.16 1.20 0.02 C 1.32 0.02 1.34 0.10 1.22 0.18 C 0.90 0.30 0.50 0.30 0.22 0.24 Z', o.red);
    for (let i = 0; i < 5; i++) { const x = 0.55 + i * 0.15; shape(c, `M ${x} 0.02 L ${x + 0.05} 0.15 L ${x + 0.10} 0.0 Z`, o.eye, { proud: 1 }); shape(c, `M ${x + 0.04} 0.25 L ${x + 0.08} 0.13 L ${x + 0.13} 0.25 Z`, o.eye, { proud: 1 }); }
    S('M -0.50 0.30 C -0.62 0.0 -0.50 -0.42 -0.20 -0.56 C 0.02 -0.68 0.30 -0.66 0.46 -0.50 C 0.58 -0.40 0.74 -0.36 0.92 -0.42 C 1.10 -0.60 1.38 -0.66 1.50 -0.46 C 1.62 -0.26 1.55 -0.08 1.36 -0.06 C 1.10 0.0 0.80 0.02 0.52 0.06 C 0.30 0.10 0.10 0.22 -0.06 0.36 C -0.20 0.44 -0.42 0.44 -0.50 0.30 Z', o.body);
    line(c, 'M 1.30 -0.42 C 1.16 -0.44 1.12 -0.28 1.24 -0.24', o.line, f); line(c, 'M 0.62 -0.28 C 0.80 -0.22 0.98 -0.24 1.06 -0.34 M 0.62 -0.14 C 0.84 -0.10 1.04 -0.12 1.16 -0.18 M -0.30 0.20 C -0.10 0.10 0.02 -0.02 0.10 -0.14', o.line, f * 0.8);
    S('M 0.10 -0.36 C 0.20 -0.52 0.44 -0.50 0.52 -0.34 C 0.44 -0.22 0.22 -0.20 0.10 -0.36 Z', o.eye); shape(c, disc(0.34, -0.35, 0.075), '#1a0f0a', {}); for (let i = 0; i < 4; i++) B([[0.06 + i * 0.13, -0.46], [-0.02 + i * 0.13, -0.62], [-0.10 + i * 0.14, -0.80 - 0.05 * i]], o.hair, [0.11, 0.10, 0.01]);
    S('M -0.30 -0.36 C -0.62 -0.52 -0.86 -0.46 -1.02 -0.30 C -0.80 -0.18 -0.52 -0.16 -0.28 -0.22 Z', o.belly); for (let i = 0; i < 4; i++) B([[0.95 - i * 0.26, 0.56], [0.86 - i * 0.28, 0.80], [0.62 - i * 0.30, 0.98 + 0.05 * i]], o.hair, [0.11, 0.09, 0.01]);
    B([[1.42, -0.20], [1.86, 0.10], [2.02, -0.36], [2.42, -0.52]], o.belly, [0.07, 0.06, 0.05, 0.01], { line: f * 0.5 }); B([[1.30, -0.10], [1.62, 0.42], [1.42, 0.80], [1.72, 1.12]], o.belly, [0.07, 0.06, 0.05, 0.01], { line: f * 0.5 }); c.restore();
  }
  function pearl(c, x, y, r, o) {
    o = Object.assign({}, GOLD, o); for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.52; brush(c, [[x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8], [x + Math.cos(a + 0.3) * r * 1.7, y + Math.sin(a + 0.3) * r * 1.7], [x + Math.cos(a - 0.1) * r * 2.5, y + Math.sin(a - 0.1) * r * 2.6]], o.fin, [r * 0.5, r * 0.4, 0.5], { proud: 1, line: r * 0.06, edge: o.line }); }
    shape(c, disc(x, y, r), o.belly, { proud: 1, line: r * 0.09, edge: o.line }); line(c, `M ${x - r * 0.1} ${y - r * 0.1} a ${r * 0.25} ${r * 0.25} 0 1 1 ${r * 0.3} ${r * 0.2} a ${r * 0.45} ${r * 0.45} 0 1 1 ${-r * 0.62} ${-r * 0.36}`, o.line, r * 0.09);
  }
  // a cloud of three curls with a tail; s: its size, a: the way it drifts
  function cloud(c, x, y, s, a, o) {
    o = Object.assign({ col: GOLD.fin, edge: GOLD.line }, o); c.save(); c.at(x, y, s, s * (o.over ? -1 : 1), a || 0);
    brush(c, [[-0.2, 0.12], [-0.9, 0.22], [-1.5, 0.02], [-2.1, 0.20]], o.col, [0.34, 0.26, 0.16, 0.01], { proud: 1, line: 0.05, edge: o.edge }); brush(c, [[0.0, 0.25], [-0.6, 0.48], [-1.2, 0.40]], o.col, [0.26, 0.18, 0.01], { proud: 1, line: 0.05, edge: o.edge });
    for (const [px, py, r, d] of [[0.62, 0.10, 0.40, 1], [-0.30, -0.02, 0.36, -1], [0.16, -0.26, 0.46, 1]]) { shape(c, disc(px, py, r), o.col, { proud: 1, line: 0.055, edge: o.edge }); line(c, `M ${px - 0.8 * r * d} ${py + 0.12 * r} a ${0.62 * r} ${0.62 * r} 0 1 ${d > 0 ? 1 : 0} ${0.95 * r * d} ${0.45 * r} a ${0.32 * r} ${0.32 * r} 0 1 ${d > 0 ? 1 : 0} ${-0.36 * r * d} ${-0.48 * r}`, o.edge, 0.055); }
    c.restore();
  }
  // the sea breaking on rocks, from x0 to x1, its foot at y, h high
  function waves(c, x0, x1, y, h, o) {
    o = Object.assign({ cols: ['#1d4f8c', '#2f7a8c', '#1f7a5c', '#c98a2a'], foam: '#f3ead6', edge: GOLD.line, rocks: ['#c98a2a', '#4f8fc0', '#5fae86'] }, o); const n = Math.max(1, Math.round((x1 - x0) / (h * 2.4))), W = (x1 - x0) / n;
    for (let i = 0; i <= n; i++) for (const [d, k, q] of [[-0.21, 0.80, 1], [0.21, 0.74, 2], [0, 1.12, 0]]) for (const [z, m] of [[1, 0], [0.74, 1], [0.48, 2], [0.24, 3]]) {      // rocks: peaks in bands of colour, one within the other
      const x = x0 + (i + d) * W, b = 0.125 * W * z, t = h * (0.30 + (k - 0.30) * (0.30 + 0.70 * z)), l = h * 0.30; shape(c, `M ${x - b} ${y - l * 0.6} L ${x - b} ${y - l} C ${x - b} ${y - t * 0.80} ${x - b * 0.5} ${y - t * 0.86} ${x} ${y - t} C ${x + b * 0.5} ${y - t * 0.86} ${x + b} ${y - t * 0.80} ${x + b} ${y - l} L ${x + b} ${y - l * 0.6} Z`, m === 3 ? o.foam : m ? o.rocks[(q + m - 1) % o.rocks.length] : o.cols[q], { proud: m < 2 ? 1 : 0, line: h * 0.016, edge: o.edge }); }
    for (let j = 0; j < 3; j++) for (let i = -1; i <= n * 4; i++) { const r = W / 7.2, x = x0 + (i + (j % 2) * 0.5) * W / 4, yy = y - h * (0.34 - j * 0.15); for (let k = 0; k < 4; k++) shape(c, disc(x, yy, r * (1 - k * 0.25)), k === 0 ? o.foam : o.cols[(k + j) % 3], { proud: k < 1, line: h * 0.014, edge: o.edge }); }
  }
  return { dragon, pearl, cloud, waves, spine, GOLD };
}
module.exports = { dragons };
