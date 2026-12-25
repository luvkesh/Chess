'use strict';
// For drawing a room's pictures in a browser's canvas: pen(C) gives the helpers below to a page's own
// drawing function (C: names of colours), and run() starts that function and saves what it returns.
//   const pen = require('../../pen.js');
//   pen.run(out, draw, ['art', 'table'], [BANDS]);     draw(pen, name, ...args) -> { file: canvas }; args: data or functions
// Every picture comes as a pair: <name>.png is the paint, <name>-m.png tells surfaces.py how it is worked:
// red what is sunk into the ground, green what stands proud of it, blue the lines cut into a shape.
const fs = require('fs'), path = require('path');

function pen(C, seed) {
  const TAU = Math.PI * 2; let S = seed || 7;
  const R = () => { S = (S + 0x6D2B79F5) | 0; let t = Math.imul(S ^ (S >>> 15), 1 | S); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // a pair of canvases: paint, and how the ground is worked
  function pair(w, h, ground) {
    const [a, b] = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }), g = a.getContext('2d'), m = b.getContext('2d');
    if (ground) { g.fillStyle = C[ground] || ground; g.fillRect(0, 0, w, h); } m.fillStyle = '#000'; m.fillRect(0, 0, w, h); m.globalCompositeOperation = 'lighter';
    for (const q of [g, m]) { q.lineCap = 'round'; q.lineJoin = 'round'; }
    return { a, b, g, m, w, h, save() { g.save(); m.save(); }, restore() { g.restore(); m.restore(); }, at(x, y, k, ky, turn) { for (const q of [g, m]) { q.translate(x, y); if (turn) q.rotate(turn); q.scale(k, ky === undefined ? k : ky); } }, clip(p) { g.clip(p); m.clip(p); } };
  }
  // a smooth line through points [x, y]; a third value makes that point a corner
  function smooth(pts, open) {
    const n = pts.length, p = new Path2D(), P = (i) => pts[open ? Math.max(0, Math.min(n - 1, i)) : (i + n) % n], T = (i) => { const q = P(i); if (q[2]) return [0, 0]; const a = P(i - 1), b = P(i + 1); return [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6]; };
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (open ? n - 1 : n); i++) { const a = P(i), b = P(i + 1), s = T(i), t = T(i + 1); p.bezierCurveTo(a[0] + s[0], a[1] + s[1], b[0] - t[0], b[1] - t[1], b[0], b[1]); }
    if (!open) p.closePath(); return p;
  }
  const asPath = (d, open) => (d instanceof Path2D ? d : Array.isArray(d) ? smooth(d, open) : new Path2D(d));
  const SUNK = '#f00', PROUD = '#0f0', LINE = '#00f'; let depth = 1;
  const tone = (c) => (c === SUNK ? `rgb(${255 * depth | 0},0,0)` : c === LINE ? `rgb(0,0,${200 * depth | 0})` : `rgb(0,${255 * depth | 0},0)`);
  // a painted shape. o: proud (raised) or sunk, neither: flush; line (0 for none), edge (the contour's colour), rule
  function shape(c, d, col, o) {
    o = o || {}; const p = asPath(d); c.g.fillStyle = C[col] || col; c.g.fill(p, o.rule || 'nonzero'); if (o.proud || o.sunk) { c.m.fillStyle = tone(o.proud ? PROUD : SUNK); c.m.fill(p, o.rule || 'nonzero'); }
    if (o.line) { c.g.lineWidth = o.line; c.g.strokeStyle = C[o.edge] || o.edge || C.k; c.g.stroke(p); } return p;
  }
  // o: sunk or proud, else cut
  function line(c, d, col, w, o) { o = o || {}; const p = asPath(d, true); c.g.strokeStyle = C[col] || col; c.g.lineWidth = w; c.g.stroke(p); if (!o.flush) { c.m.strokeStyle = tone(o.sunk ? SUNK : o.proud ? PROUD : LINE); c.m.lineWidth = w; c.m.stroke(p); } return p; }
  // a stroke that swells and thins, as a brush leaves it: widths at its points
  function brush(c, pts, col, w, o) {
    o = o || {}; const n = 40, P = (t) => { const k = Math.min(pts.length - 1.0001, t * (pts.length - 1)), i = Math.floor(k), u = k - i, q = (j) => pts[Math.max(0, Math.min(pts.length - 1, j))], [a, b, d, e] = [q(i - 1), q(i), q(i + 1), q(i + 2)]; return [0, 1].map((j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * u * u + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * u * u * u)); };
    const W = (t) => { const k = t * (w.length - 1), i = Math.min(w.length - 2, Math.floor(k)); return w[i] + (w[i + 1] - w[i]) * (k - i); }, A = [], B = [];
    for (let i = 0; i <= n; i++) { const t = i / n, p = P(t), a = P(Math.max(0, t - 0.01)), b = P(Math.min(1, t + 0.01)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * W(t) / 2, y = (b[0] - a[0]) / l * W(t) / 2; A.push([p[0] + x, p[1] + y]); B.unshift([p[0] - x, p[1] - y]); }
    const path = new Path2D(); A.concat(B).forEach((p, i) => (i ? path.lineTo(...p) : path.moveTo(...p))); path.closePath(); return shape(c, path, col, o);
  }
  const disc = (x, y, r, ry, turn) => { const p = new Path2D(); p.ellipse(x, y, r, ry || r, turn || 0, 0, TAU); return p; };
  const box = (x, y, w, h, r) => { const p = new Path2D(); if (r) p.roundRect(x, y, w, h, r); else p.rect(x, y, w, h); return p; };
  const bar = (c, x, y, w, h, col, o) => shape(c, box(x, y, w, h), col, o);
  return { TAU, R, C, pair, smooth, asPath, shape, line, brush, disc, box, bar, deep: (d) => { depth = d; } };
}

// fonts: the game's own typefaces the drawing writes with, such as ['700 40px Cinzel']
async function run(out, draw, names, args, fonts) {
  const { chromium } = require('playwright'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => console.log(m.text()));
  if (fonts) { await p.setContent(`<style>${fs.readFileSync(path.join(__dirname, '../../vendor/fonts.css'), 'utf8')}</style>`); await p.evaluate((F) => Promise.all(F.map((f) => document.fonts.load(f))).then(() => 0), fonts); }
  for (const n of names) {
    const r = await p.evaluate(`(() => { const r = (${draw.toString()})(${pen.toString()}, ${[n].concat(args || []).map((a) => (typeof a === 'function' ? a.toString() : JSON.stringify(a))).join(', ')}), png = {}; for (const k in r) png[k] = r[k].toDataURL('image/png').split(',')[1]; return png; })()`);
    for (const k in r) { fs.writeFileSync(path.join(out, k + '.png'), Buffer.from(r[k], 'base64')); console.log(k); }
  }
  await b.close();
}
module.exports = { pen, run };
