'use strict';
// Carved and gilt ornament that more than one room wears, drawn with ./pen.js: acanthus leaves, flowers, rolling tendrils,
// figured silk, frames of curling ribs, and the running borders (BANDS) at the top of a room's picture `art`.
// It works inside the page that draws: hand it to pen.js's run() as one more argument,
//   run(OUT, draw, names, [BANDS, SPOTS, ornaments])    and in draw:    const O = ornaments(P), { acanthus, bands } = O;
// Colours it asks of the pen: gold, pale, old, k (the dark line), cream, shade, red, dark.
// top, height, how wide one repeat is
const BANDS = { acanthus: [0, 128, 128], scroll: [128, 192, 512], guilloche: [320, 64, 64], egg: [384, 80, 64], bead: [464, 48, 32], rope: [512, 48, 64], laurel: [560, 80, 128], fringe: [640, 128, 32], gold: [768, 48, 64], cream: [816, 48, 64], crimson: [864, 48, 64] };

function ornaments(P) {
  const { TAU, shape, line, brush, disc, box, bar } = P;
  // an acanthus leaf, its foot at (x, y), 100 high at s 1
  function acanthus(c, x, y, s, col, o) {
    o = o || {}; c.save(); c.at(x, y, s * (o.flip ? -1 : 1), s * (o.tall || 1), o.turn); const L = [[0, 0]], lobes = [[14, 16, 30, 24], [20, 36, 38, 48], [20, 58, 34, 74], [13, 78, 20, 92]];
    for (const q of [1, -1]) { const S = []; for (const [a, b, d, e] of lobes) S.push([q * a * 0.62, -b + 6], [q * d, -e + 6, 1], [q * a * 0.9, -e - 2]); if (q > 0) L.push(...S, [0, -104, 1]); else L.push(...S.reverse()); }
    shape(c, L, col, { proud: o.flat ? 0 : 1 }); if (o.vein !== null) { line(c, 'M0 -4 L0 -92', o.vein || 'k', 2.2); for (const [a, b, d, e] of lobes) for (const q of [-1, 1]) line(c, [[0, -b + 12], [q * a * 0.6, -b - 2], [q * d * 0.82, -e + 5]], o.vein || 'k', 1.5); } c.restore();
  }
  const flower = (c, x, y, r, a, b, n, vein) => { for (let i = 0; i < (n || 8); i++) { const t = i / (n || 8) * TAU; c.save(); c.at(x, y, r / 50, r / 50, t); shape(c, [[0, 0, 1], [-13, -22], [-12, -44], [0, -50], [12, -44], [13, -22]], a, { proud: 1 }); line(c, 'M0 -8 L0 -40', vein || 'k', 2); c.restore(); } shape(c, disc(x, y, r * 0.24), b, { proud: 1, line: 1.5 }); };
  const curl = (x, y, r0, r1, a0, turns, n) => Array.from({ length: n || 22 }, (_, i) => { const t = i / ((n || 22) - 1), a = a0 + turns * TAU * t, r = r0 * Math.pow(r1 / r0, t); return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
  // a rolling tendril of acanthus, one repeat m wide about the line y
  function tendril(c, x0, y, m, g, i, k, fl) {
    const q = i % 2 ? -1 : 1, x = x0 + m / 2, cy = y + q * 6 * k; brush(c, [[x0 - 8, y - q * 50 * k], [x0 + m * 0.16, y - q * 66 * k], [x0 + m * 0.42, cy - q * 70 * k], [x0 + m * 0.80, cy - q * 42 * k], [x0 + m * 0.90, cy + q * 14 * k], [x0 + m * 0.70, cy + q * 54 * k], [x0 + m * 0.36, cy + q * 48 * k], [x0 + m * 0.24, cy + q * 6 * k], [x0 + m * 0.42, cy - q * 30 * k], [x0 + m * 0.60, cy - q * 14 * k]], g, [10, 11, 11, 10, 9, 8, 7, 6, 5].map((v) => v * k * 1.1), { proud: 1 });
    brush(c, [[x0 + m * 0.88, cy - q * 20 * k], [x0 + m * 0.98, cy + q * 24 * k], [x0 + m * 1.02, y + q * 50 * k]], g, [8, 9, 10].map((v) => v * k), { proud: 1 }); flower(c, x + 4, cy + q * 4 * k, 27 * k, fl ? fl[0] : g, fl ? fl[1] : 'pale', 7);
    for (const [px, py, a, s] of [[0.14, -56, 1.1, 0.38], [0.36, -66, 1.5, 0.30], [0.62, -56, 2.0, 0.36], [0.86, -10, 2.9, 0.34], [0.74, 46, 4.3, 0.34], [0.36, 46, 5.3, 0.32], [0.24, 4, 0.2, 0.30], [0.96, 36, 2.4, 0.36], [0.46, -30, 1.5, 0.24]]) acanthus(c, x0 + m * px, cy + q * py * k, s * k * 1.75, g, { turn: q > 0 ? a - 0.2 : Math.PI - a + 0.2 });
  }
  // figured silk: a pointed net of ribbons, a pomegranate in each of its meshes; w by h repeats without a seam
  function silk(c, x0, y0, w, h, A, B, D) {
    c.save(); c.clip(box(x0, y0, w, h)); bar(c, x0, y0, w, h, A); const one = (x, y) => {
      c.save(); c.at(x, y, w / 512, h / 640);
      for (const q of [-1, 1]) {
        const net = [[0, -322], [q * 30, -262], [q * 150, -190], [q * 226, -90], [q * 256, 0], [q * 226, 90], [q * 150, 190], [q * 30, 262], [0, 322]]; line(c, net, B, 30, { proud: 1 }); line(c, net, A, 15, { flush: 1 }); line(c, net, D, 5, { flush: 1 });
        for (const [a, b, t, s] of [[92, -226, 0.9, 0.62], [196, -140, 0.5, 0.60], [204, 128, 2.5, 0.60], [104, 220, 2.2, 0.62]]) { acanthus(c, q * a, b, s, B, { turn: q * t, vein: A }); acanthus(c, q * (a - 40), b + (b > 0 ? -30 : 30), s * 0.7, B, { turn: q * (t + 2.6), vein: A }); }
        for (const [a, b, t, s] of [[18, 150, 0.95, 1.05], [26, 120, 1.45, 0.95], [58, 40, 0.55, 0.80], [14, 190, 2.0, 0.85]]) acanthus(c, q * a, b, s, B, { turn: q * t, vein: A });
      }
      shape(c, [[0, 118], [-70, 70], [-84, 0], [-52, -66], [-30, -92], [-44, -134, 1], [-14, -112], [0, -150, 1], [14, -112], [44, -134, 1], [30, -92], [52, -66], [84, 0], [70, 70]], B, { proud: 1 }); shape(c, [[0, 92], [-50, 54], [-60, 0], [-36, -52], [0, -78], [36, -52], [60, 0], [50, 54]], A);
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = i * 24 + (j % 2) * 12, Y = j * 27 + 6; if (Math.hypot(X / 52, (Y - 4) / 72) < 0.92) shape(c, disc(X, Y, 9, 11), D, { proud: 1 }); }
      acanthus(c, 0, -146, 0.95, B, { vein: A }); for (const q of [-1, 1]) acanthus(c, q * 8, -146, 0.75, B, { turn: q * 0.75, vein: A }); c.restore();
    };
    for (const [a, b] of [[0.5, 0.5], [0, 0], [1, 0], [0, 1], [1, 1]]) one(x0 + a * w, y0 + b * h); c.restore();
  }
  // a frame of curling ribs with leaves at its corners, w by h about (x, y)
  function rocaille(c, x, y, w, h, col, t) {
    line(c, box(x - w / 2, y - h / 2, w, h, Math.min(w, h) * 0.16), col, t, { proud: 1 }); for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const X = x + sx * (w / 2 - 4), Y = y + sy * (h / 2 - 4); for (const [a, k] of [[0, 0.9], [0.8, 0.62], [-0.8, 0.62]]) acanthus(c, X - sx * 10, Y - sy * 10, t * 0.075 * k, col, { turn: Math.atan2(sx, -sy) + a }); shape(c, disc(X - sx * 14, Y - sy * 14, t * 1.0), 'pale', { proud: 1, line: 2 }); }
    for (const [a, b, u] of [[0, -h / 2, 0], [0, h / 2, Math.PI], [-w / 2, 0, -Math.PI / 2], [w / 2, 0, Math.PI / 2]]) for (const [d, k] of [[0, 0.8], [0.9, 0.6], [-0.9, 0.6]]) acanthus(c, x + a, y + b, t * 0.065 * k, col, { turn: u + d });
  }
  // the running borders of BANDS across a pair of pictures N wide
  function bands(c, BANDS, N) {
    const clip = (x, y, w, h, fn) => { c.save(); c.clip(box(x, y, w, h)); fn(); c.restore(); };
    const band = (n, ground, fn) => { const [y, h, w] = BANDS[n]; clip(0, y, N, h, () => { bar(c, 0, y, N, h, ground); for (let i = -1; i <= N / w; i++) if (fn) fn(i * w, y, w, h, i); }); };
    band('acanthus', 'shade', (x, y, w, h) => { acanthus(c, x + w, y + h + 6, 1.02, 'old', { tall: 1.1 }); }); band('acanthus', null, null);
    { const [y, h, w] = BANDS.acanthus; clip(0, y, N, h, () => { bar(c, 0, y, N, h, 'shade'); for (let i = 0; i <= N / w; i++) acanthus(c, i * w, y + h + 4, 1.0, 'old', { tall: 1.12 }); for (let i = 0; i < N / w; i++) { acanthus(c, (i + 0.5) * w, y + h + 4, 1.18, 'gold', { tall: 1.0 }); } bar(c, 0, y + h - 9, N, 9, 'gold', { proud: 1 }); }); }
    band('scroll', 'cream', (x, y, w, h, i) => { tendril(c, x, y + h / 2, w, 'gold', i, 1.12, ['gold', 'pale']); }); { const [y, h] = BANDS.scroll; for (const q of [0, h - 10]) bar(c, 0, y + q, N, 10, 'gold', { proud: 1 }); }
    band('guilloche', 'old', (x, y, w, h) => { shape(c, disc(x + w / 2, y + h / 2, 9), 'pale', { proud: 1 }); }); { const [y, h, w] = BANDS.guilloche; clip(0, y, N, h, () => { for (const q of [0, 1]) { const pts = []; for (let i = -2; i <= N / 8 + 2; i++) pts.push([i * 8, y + h / 2 + Math.cos(i * 8 / w * Math.PI + q * Math.PI) * 21]); line(c, pts, 'gold', 14, { proud: 1 }); line(c, pts, 'k', 2, {}); } bar(c, 0, y, N, 5, 'gold', { proud: 1 }); bar(c, 0, y + h - 5, N, 5, 'gold', { proud: 1 }); }); }
    band('egg', 'shade', (x, y, w, h) => { shape(c, `M ${x + 6} ${y} C ${x + 4} ${y + 46} ${x + 18} ${y + 74} ${x + 32} ${y + 76} C ${x + 46} ${y + 74} ${x + 60} ${y + 46} ${x + 58} ${y} Z`, 'gold', { proud: 1, line: 2 }); shape(c, `M ${x + 15} ${y} C ${x + 14} ${y + 38} ${x + 22} ${y + 62} ${x + 32} ${y + 64} C ${x + 42} ${y + 62} ${x + 50} ${y + 38} ${x + 49} ${y} Z`, 'cream', { proud: 1 }); shape(c, `M ${x - 4} ${y + 8} L ${x} ${y + 76} L ${x + 4} ${y + 8} Z`, 'gold', { proud: 1 }); });
    band('bead', 'old', (x, y, w, h) => { shape(c, disc(x + 11, y + h / 2, 13), 'gold', { proud: 1, line: 2 }); shape(c, disc(x + 27, y + h / 2, 4, 12), 'pale', { proud: 1 }); });
    band('rope', 'old', (x, y, w, h) => { for (const q of [0, 32]) brush(c, [[x + q - 14, y + h + 4], [x + q + 8, y + h * 0.62], [x + q + 18, y + h * 0.38], [x + q + 40, y - 4]], q ? 'gold' : 'pale', [10, 22, 22, 10], { proud: 1, line: 2 }); });
    band('laurel', 'shade', (x, y, w, h) => { for (let i = 0; i < 4; i++) for (const q of [-1, 0, 1]) { c.save(); c.at(x + i * 32, y + h / 2 + q * 13, 1, 1, q * 0.5); shape(c, 'M 0 0 C 10 -15 30 -13 44 0 C 30 13 10 15 0 0 Z', q ? 'gold' : 'pale', { proud: 1, line: 1.6 }); line(c, 'M 5 0 L 36 0', 'k', 1.4); c.restore(); } for (const q of [0, h - 6]) bar(c, x, y + q, w, 6, 'gold', { proud: 1 }); });
    band('fringe', 'dark', (x, y, w, h) => { shape(c, disc(x + 16, y + 40, 10, 9), 'gold', { proud: 1 }); for (let i = 0; i < 8; i++) line(c, `M ${x + 2 + i * 4} ${y + 48} L ${x + 2 + i * 4 + (i - 3.5) * 0.4} ${y + h}`, i % 2 ? 'gold' : 'old', 3.2, { proud: 1 }); }); { const [y] = BANDS.fringe; bar(c, 0, y, N, 26, 'gold', { proud: 1 }); for (let x = 0; x < N; x += 32) line(c, `M ${x} ${y + 24} L ${x + 16} ${y + 3} L ${x + 32} ${y + 24}`, 'k', 3); }
    band('gold', 'gold'); { const [y, h] = BANDS.gold; bar(c, 0, y, N, h, 'gold', { proud: 1 }); } band('cream', 'cream'); band('crimson', 'red');
  }
  return { acanthus, flower, curl, tendril, silk, rocaille, bands };
}
module.exports = { BANDS, ornaments };
