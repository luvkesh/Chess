'use strict';
// The arena's drawn pictures: node pictures.js OUT [art,floor,table]
//   art     the bands every moulding, frieze and hanging is cut from (BANDS below), 2048 wide, repeating, and under
//           them single things (SPOTS)
//   floor   a quarter of the platform's floor, laid of coloured marbles; the game turns it over for the other three
//   table   a quarter of the table's top: porphyry with other stones and gilt bronze let into it
// Flat colours stand for stones: surfaces.py puts the stone itself in their place (STONES there).
const { run } = require('../../pen.js');
const BANDS = { scroll: [0, 208], key: [208, 96], guilloche: [304, 96], egg: [400, 104], leaf: [504, 104], bead: [608, 48], laurel: [656, 96], dentil: [752, 48], swag: [800, 256], fringe: [1056, 48] };   // top and height
const SPOTS = { spqr: [0, 1120, 768, 224], eagle: [768, 1120, 256, 256], sun: [1024, 1120, 256, 256], bolt: [1280, 1120, 256, 256], wolf: [1536, 1120, 256, 256], lion: [1792, 1120, 256, 256], redflag: [0, 1392, 320, 480], purpleflag: [320, 1392, 320, 480], scutum: [640, 1392, 320, 480], bluescutum: [960, 1392, 320, 480], drape: [1280, 1392, 512, 480], rosette: [1792, 1392, 256, 256] };   // left, top, width, height
const FLOOR = 17.6, TABLE = 10.1;            // units their pictures reach from the middle

function draw(pen, name, BANDS, SPOTS, FLOOR, TABLE) {
  const C = { p: '#5a1a22', y: '#d9a441', g: '#1f4a35', w: '#f3ead6', v: '#b9a9b4', k: '#17110e', o: '#ffcc33', m: '#ece3d2', r: '#8e1f1a', b: '#1f3f78', u: '#4a1a55' };      // porphyry, yellow, green, white, veined, black, gilt bronze; bare marble; paints
  const P = pen(C, 21), { TAU, R, pair, shape, line, brush, disc, box, bar } = P, res = {};
  const over = (c, y, h, m, fn) => { const n = Math.round(c.w / m); for (let i = 0; i < n; i++) { c.save(); c.at(i * m, y, 1); fn(m, h, i); c.restore(); } };
  // an acanthus leaf, its foot at (0, 0), growing up, 100 high
  function acanthus(c, x, y, s, col, o) {
    o = o || {}; c.save(); c.at(x, y, s * (o.flip ? -1 : 1), s, o.turn); const L = [[0, 0]], lobes = [[14, 16, 30, 24], [20, 36, 38, 48], [20, 58, 34, 74], [13, 78, 20, 92]];
    for (const q of [1, -1]) { const S = []; for (const [a, b, d, e] of lobes) S.push([q * a * 0.62, -b + 6], [q * d, -e + 6, 1], [q * a * 0.9, -e - 2]); if (q > 0) L.push(...S, [0, -104, 1]); else L.push(...S.reverse()); }
    shape(c, L, col, { proud: 1 }); line(c, 'M0 -4 L0 -92', o.vein || 'k', 2.2); for (const [a, b, d, e] of lobes) for (const q of [-1, 1]) line(c, [[0, -b + 12], [q * a * 0.6, -b - 2], [q * d * 0.82, -e + 5]], o.vein || 'k', 1.5); c.restore();
  }
  const flower = (c, x, y, r, a, b, n) => { for (let i = 0; i < (n || 8); i++) { const t = i / (n || 8) * TAU; c.save(); c.at(x, y, r / 50, r / 50, t); shape(c, [[0, 0, 1], [-13, -22], [-12, -44], [0, -50], [12, -44], [13, -22]], a, { proud: 1 }); line(c, 'M0 -8 L0 -40', 'k', 2); c.restore(); } shape(c, disc(x, y, r * 0.24), b || a, { proud: 1 }); };
  const O = {
    scroll(c, m, h, i) {      // a rolling tendril of acanthus, gold
      const q = i % 2 ? -1 : 1, cy = h / 2 + q * 8, x = m / 2, g = 'y'; c.save(); c.m.globalAlpha = 1;
      brush(c, [[-8, h / 2 - q * 58], [m * 0.16, h / 2 - q * 74], [m * 0.42, cy - q * 76], [m * 0.80, cy - q * 44], [m * 0.90, cy + q * 14], [m * 0.70, cy + q * 58], [m * 0.36, cy + q * 52], [m * 0.24, cy + q * 6], [m * 0.42, cy - q * 32], [m * 0.62, cy - q * 14]], g, [11, 12, 12, 11, 10, 9, 8, 7, 6, 5], { proud: 1 });
      brush(c, [[m * 0.88, cy - q * 20], [m * 0.98, cy + q * 24], [m * 1.02, h / 2 + q * 58]], g, [9, 10, 11], { proud: 1 }); flower(c, x + 4, cy + q * 4, 30, 'w', 'y', 7);
      for (const [px, py, a, s] of [[0.20, -72, 0.4, 0.36], [0.66, -66, 1.2, 0.34], [0.88, 0, 2.2, 0.36], [0.62, 60, 3.6, 0.32], [0.26, 34, 5.0, 0.30], [0.98, 46, 2.6, 0.34]]) acanthus(c, m * px, cy + q * py, s, g, { turn: q > 0 ? a - 0.2 : Math.PI - a + 0.2 });
      c.restore();
    },
    key(c, m, h) { const t = h / 9; for (const q of [c.g, c.m]) { q.lineCap = 'butt'; q.lineJoin = 'miter'; } line(c, `M0 ${7.5 * t} L${m * 0.5 / 1} ${7.5 * t} M${t * 1} ${7.5 * t} L${t} ${1.5 * t} L${7 * t} ${1.5 * t} L${7 * t} ${5.5 * t} L${3 * t} ${5.5 * t} L${3 * t} ${3.5 * t} L${5 * t} ${3.5 * t} M${m * 0.5} ${7.5 * t} L${m} ${7.5 * t}`, 'y', t, { proud: 1 }); for (const q of [c.g, c.m]) { q.lineCap = 'round'; q.lineJoin = 'round'; } },
    guilloche(c, m, h) { const A = [], B = []; for (let i = -2; i <= 26; i++) { const t = i / 24; A.push([t * m, h / 2 + Math.sin(t * TAU) * h * 0.27]); B.push([t * m, h / 2 - Math.sin(t * TAU) * h * 0.27]); } const two = (L) => { line(c, L, 'k', h * 0.30, { flush: 1 }); line(c, L, 'w', h * 0.22, { proud: 1 }); line(c, L, 'r', h * 0.06); }; two(A); two(B); two(A.slice(0, 11)); two(A.slice(20)); for (const x of [0.25, 0.75]) shape(c, disc(m * x, h / 2, h * 0.10), 'y', { proud: 1 }); },
    egg(c, m, h) {
      const egg = (k) => [[0, h * 0.98], [-m * 0.24 * k, h * 0.80], [-m * 0.36 * k, h * 0.40], [-m * 0.34 * k, 0, 1], [m * 0.34 * k, 0, 1], [m * 0.36 * k, h * 0.40], [m * 0.24 * k, h * 0.80]];
      for (const X of [0, m]) { c.save(); c.at(X, 0, 1); shape(c, egg(1.12), 'm', { proud: 1 }); shape(c, egg(0.94).map(([x, y, q]) => [x, y * 0.95, q]), '#6f5a44', {}); shape(c, egg(0.74).map(([x, y, q]) => [x, y * 0.90, q]), 'm', { proud: 1 }); c.restore(); }
      shape(c, [[m / 2, h, 1], [m / 2 - 9, h * 0.70, 1], [m / 2 - 3, h * 0.70, 1], [m / 2 - 4, 0, 1], [m / 2 + 4, 0, 1], [m / 2 + 3, h * 0.70, 1], [m / 2 + 9, h * 0.70, 1]], 'm', { proud: 1 });
    },
    leaf(c, m, h) { for (const X of [0, m]) acanthus(c, X, h, h / 106 * 1.25, 'm', { vein: '#6f5a44' }); acanthus(c, m / 2, h, h / 106, 'm', { vein: '#6f5a44' }); },
    bead(c, m, h) { shape(c, disc(m * 0.30, h / 2, m * 0.27, h * 0.42), 'y', { proud: 1 }); for (const k of [0.68, 0.84]) shape(c, [[m * k, h * 0.06, 1], [m * (k + 0.07), h / 2], [m * k, h * 0.94, 1], [m * (k - 0.07), h / 2]], 'y', { proud: 1 }); },
    laurel(c, m, h) {
      for (let i = 0; i < 2; i++) for (const q of [-1, 1]) for (const [dx, a, l] of [[0, 0.66, 54], [22, 0.18, 52]]) { const x = i * m / 2 + dx, y = h / 2 + q * (dx ? 3 : 7); c.save(); c.at(x, y, 1, 1, q * a); shape(c, [[0, 0, 1], [l * 0.35, -q * 2 - 9], [l * 0.75, -8], [l, 0, 1], [l * 0.75, 8], [l * 0.35, 9 - q * 2]], dx ? '#c08e2c' : 'y', { proud: 1 }); line(c, `M4 0 L${l * 0.86} 0`, '#6b4a12', 1.8); c.restore(); }
      for (let i = 0; i < 2; i++) for (const q of [-1, 1]) shape(c, disc(i * m / 2 + 8, h / 2 + q * 32, 5.5), 'y', { proud: 1 });
    },
    dentil(c, m, h) { shape(c, [[m * 0.16, 0, 1], [m * 0.84, 0, 1], [m * 0.84, h * 0.92, 1], [m * 0.16, h * 0.92, 1]], 'm', { proud: 1 }); shape(c, [[-m * 0.16, 0, 1], [m * 0.16, 0, 1], [m * 0.16, h, 1], [-m * 0.16, h, 1]], '#5d4a38', {}); shape(c, [[m * 0.84, 0, 1], [m * 1.16, 0, 1], [m * 1.16, h, 1], [m * 0.84, h, 1]], '#5d4a38', {}); },
    swag(c, m, h) {           // garlands of fruit hung from ox skulls, ribbons flying, a rosette over each
      const M = '#ece3d2', d = '#6f5a44', hang = (t) => [m * t, 58 + 118 * Math.sin(Math.PI * t) ** 0.9];
      for (let i = 0; i <= 30; i++) { const t = 0.04 + 0.92 * i / 30, [x, y] = hang(t), w = 13 + 22 * Math.sin(Math.PI * t); for (let k = 0; k < 5; k++) { const a = R() * TAU, r = Math.sqrt(R()) * w, kind = (i * 5 + k) % 4; c.save(); c.at(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r, 1, 1, R() * TAU); if (kind < 2) { shape(c, [[0, 11, 1], [-7, 0], [0, -13, 1], [7, 0]], M, { proud: 1, line: 1.6, edge: d }); line(c, 'M0 8 L0 -8', d, 1.4); } else shape(c, disc(0, 0, kind === 2 ? 8.5 : 6), M, { proud: 1, line: 1.6, edge: d }); c.restore(); } }
      for (const X of [0, m]) { for (const q of [-1, 1]) { brush(c, [[X, 56], [X + q * 22, 96], [X + q * 14, 150], [X + q * 30, 214]], M, [6, 14, 12, 16], { proud: 1, line: 1.4, edge: d }); brush(c, [[X + q * 26, 34], [X + q * 42, 22], [X + q * 47, 2]], M, [10, 8, 3], { proud: 1, line: 1.4, edge: d }); } shape(c, [[X - 28, 28], [X - 25, 56], [X - 14, 92], [X - 17, 116], [X, 126], [X + 17, 116], [X + 14, 92], [X + 25, 56], [X + 28, 28], [X, 18]], M, { proud: 1, line: 1.8, edge: d }); for (const q of [-1, 1]) { shape(c, disc(X + q * 14, 58, 7.5, 9.5), d, {}); shape(c, disc(X + q * 5, 110, 3, 6), d, {}); } }
      flower(c, m / 2, 46, 34, M, M, 8);
    },
    fringe(c, m, h) { for (let i = 0; i < 6; i++) shape(c, [[i * m / 6 + 1, 0, 1], [(i + 1) * m / 6 - 1, 0, 1], [(i + 1) * m / 6 - 2, h * 0.9], [(i + 0.5) * m / 6, h], [i * m / 6 + 2, h * 0.9]], i % 2 ? 'y' : '#b98a3a', { proud: 1 }); bar(c, 0, 0, m, h * 0.26, 'y', { proud: 1 }); },
  };
  // capitals as they are cut in stone: strokes thick and thin, with serifs. 100 high, x their left side; the width comes back
  const thick = 15, thin = 7;
  function capital(c, ch, x, y, k, col) {
    c.save(); c.at(x, y, k); const pr = { proud: 1 }, stem = (a, w, y0, y1) => { shape(c, [[a - w / 2, y0, 1], [a + w / 2, y0, 1], [a + w / 2, y1, 1], [a - w / 2, y1, 1]], col, pr); for (const [v, q] of [[y0, 1], [y1, -1]]) shape(c, [[a - w / 2 - 9, v, 1], [a + w / 2 + 9, v, 1], [a + w / 2, v + q * 7], [a - w / 2, v + q * 7]], col, pr); }, bow = (a, y0, y1, r) => brush(c, [[a, y0 + 3], [a + r * 0.55, y0 + 3], [a + r, (y0 + y1) / 2], [a + r * 0.55, y1 - 3], [a, y1 - 3]], col, [thin, thin + 2, thick + 1, thin + 2, thin], pr); let w = 60;
    if (ch === 'S') { brush(c, [[48, -84], [44, -97], [22, -101], [6, -86], [12, -64], [34, -50], [48, -30], [42, -6], [20, 1], [4, -6], [2, -20]], col, [4, thin, thin + 1, thick - 2, thick, thick + 1, thick, thin + 3, thin, thin, 4], pr); w = 54; }
    if (ch === 'P' || ch === 'R') { stem(14, thick, -100, 0); bow(18, -100, -48, 38); w = 60; if (ch === 'R') { brush(c, [[30, -52], [52, -20], [74, 0], [84, 1]], col, [thick, thick, thick - 2, 4], pr); w = 78; } }
    if (ch === 'Q' || ch === 'O') { brush(c, Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU - Math.PI / 2; return [48 + Math.cos(a) * 42, -50 + Math.sin(a) * 47]; }), col, [thin, 11, thick, thick + 1, thick, 11, thin, 11, thick, thick + 1, thick, 11, thin], pr); w = 96; if (ch === 'Q') brush(c, [[52, -8], [74, 10], [104, 18]], col, [thick - 2, thick - 3, 4], pr); }
    if (ch === '.') { shape(c, [[10, -58, 1], [18, -48, 1], [10, -38, 1], [2, -48, 1]], col, pr); w = 22; }
    c.restore(); return w * k;
  }
  const word = (c, t, x, y, h, col) => { const k = h / 100, gap = 16 * k; let w = 0; const W = { S: 54, P: 60, Q: 96, R: 78, '.': 22 }; for (const q of t) w += W[q] * k + gap; let a = x - (w - gap) / 2; for (const q of t) a += capital(c, q, a, y, k, col) + gap; };
  const wreath = (c, x, y, r, s, col, dark) => { for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, k = (Math.floor(i / 2) + 0.5) / 13, a = Math.PI / 2 + side * k * Math.PI * 0.94; for (const q of [-1, 0, 1]) { c.save(); c.at(x + Math.cos(a) * (r + q * 7 * s), y + Math.sin(a) * (r + q * 7 * s), s, s, a + side * (Math.PI / 2) + q * 0.42 * -side); shape(c, [[0, 0, 1], [9, -6.5], [22, -5], [30, 0, 1], [22, 5], [9, 6.5]], q ? dark || col : col, { proud: 1 }); c.restore(); } } };
  function eagle(c, x, y, s, col, ink) {
    c.save(); c.at(x, y, s); const T = { proud: 1, line: 2, edge: ink };
    for (const q of [-1, 1]) { for (let j = 0; j < 9; j++) { const a = (72 - j * 17) * Math.PI / 180, l = 78 - Math.abs(j - 2) * 5; c.save(); c.at(q * (20 + j * 1.0), -26 + j * 2.6, 1); shape(c, [[0, 0, 1], [q * Math.cos(a) * l * 0.5 - Math.sin(a) * 8, -Math.sin(a) * l * 0.5 - q * Math.cos(a) * 8 * q], [q * Math.cos(a) * l, -Math.sin(a) * l, 1], [q * Math.cos(a) * l * 0.5 + Math.sin(a) * 8, -Math.sin(a) * l * 0.5 + Math.cos(a) * 8]], col, T); c.restore(); } for (let j = 0; j < 7; j++) { const a = (66 - j * 20) * Math.PI / 180, l = 40; shape(c, [[q * 18, -24 + j * 2, 1], [q * (18 + Math.cos(a) * l), -24 + j * 2 - Math.sin(a) * l], [q * (18 + Math.cos(a - 0.3) * l * 0.8), -20 + j * 2 - Math.sin(a - 0.3) * l * 0.8]], col, T); } }
    for (const q of [-1, 0, 1]) shape(c, [[q * 4 - 7, 34], [q * 20 - 8, 74, 1], [q * 20 + 8, 74, 1], [q * 4 + 7, 34]], col, T); shape(c, [[0, -44], [-20, -30], [-24, 4], [-12, 38], [0, 46], [12, 38], [24, 4], [20, -30]], col, T); for (let r = 0; r < 6; r++) for (let j = -2; j <= 2; j++) { const X = j * 8 + (r % 2 ? 4 : 0), Y = -22 + r * 10; if (Math.abs(X) < 17) line(c, [[X - 3, Y], [X, Y + 4], [X + 3, Y]], ink, 1.8, {}); }
    shape(c, [[-10, -38], [-12, -58], [-2, -72], [12, -72], [20, -64], [31, -56, 1], [27, -50], [18, -52], [12, -38]], col, T); shape(c, disc(11, -62, 2.6), ink); for (const q of [-1, 1]) line(c, [[q * 8, 40], [q * 14, 54], [q * 22, 57]], col, 6, { proud: 1 }); c.restore();
  }
  function bolt(c, x, y, s, col, ink) { c.save(); c.at(x, y, s); for (const v of [-1, 1]) for (const q of [-1, 0, 1]) { const pts = q ? [[0, 0], [q * 26, v * 22], [q * 14, v * 42], [q * 34, v * 58], [q * 22, v * 90]] : [[0, 0], [0, v * 100]]; line(c, 'M' + pts.map((p) => p.join(' ')).join(' L'), col, q ? 8 : 9, { proud: 1 }); const e = pts[pts.length - 1]; shape(c, [[e[0] - 10, e[1] - v * 6, 1], [e[0], e[1] + v * 18, 1], [e[0] + 10, e[1] - v * 6, 1]], col, { proud: 1 }); } for (const q of [-1, 1]) for (let j = 0; j < 4; j++) shape(c, [[0, -8 + j * 5, 1], [q * (34 - j * 3), -26 + j * 12], [q * (70 - j * 8), -20 + j * 13, 1], [q * 34, -10 + j * 10]], col, { proud: 1, line: 1.6, edge: ink }); shape(c, disc(0, 0, 17, 25), col, { proud: 1, line: 2.4, edge: ink }); for (const q of [-7, 0, 7]) line(c, [[q, -20], [q * 1.3, 0], [q, 20]], ink, 2); c.restore(); }
  function beast(c, x, y, s, kind, col, ink) {      // the she-wolf, or a lion: 200 wide, standing on y
    c.save(); c.at(x, y, s); const T = { proud: 1, line: 2.2, edge: ink }, leg = (a, b) => shape(c, [[a - 11, -64], [a - 8, -34], [b - 6, -8], [b - 9, 0, 1], [b + 14, 0, 1], [b + 7, -10], [a + 8, -34], [a + 13, -64]], col, T); leg(-52, -42); leg(48, 60); brush(c, kind === 'wolf' ? [[-74, -92], [-96, -76], [-96, -34], [-88, -20]] : [[-74, -84], [-102, -80], [-104, -40], [-90, -26]], col, [9, 9, 10, 4], T);
    shape(c, [[-80, -92], [-60, -106], [-10, -100], [40, -108], [66, -98], [72, -70], [54, -52], [10, -58], [-30, -56], [-58, -50], [-80, -66]], col, T); leg(-66, -72); leg(62, 70); if (kind === 'wolf') { for (let j = 0; j < 5; j++) line(c, [[-24 + j * 12, -96], [-28 + j * 12, -80], [-24 + j * 12, -64]], ink, 2); for (const q of [-14, 4, 22]) shape(c, disc(q, -52, 5, 9), col, T); }
    if (kind === 'lion') { const M = []; for (let j = 0; j < 22; j++) { const a = j / 22 * TAU, r = j % 2 ? 48 : 36; M.push([72 + Math.cos(a) * r * 0.92, -108 + Math.sin(a) * r, j % 2]); } shape(c, M, col, T); shape(c, [[64, -130], [88, -134], [110, -116], [116, -100], [106, -90], [84, -88], [66, -100]], col, T); line(c, [[116, -98], [100, -98], [92, -102]], ink, 2.4); shape(c, disc(94, -115, 3), ink); } else { shape(c, [[52, -96], [70, -128], [80, -136], [82, -158, 1], [94, -138], [112, -128], [134, -114], [132, -104], [108, -102], [92, -92], [76, -70]], col, T); shape(c, disc(104, -122, 3), ink); line(c, [[132, -108], [116, -110], [108, -114]], ink, 2.2); for (let j = 0; j < 4; j++) line(c, [[58 + j * 5, -88 - j * 9], [66 + j * 5, -92 - j * 9], [70 + j * 5, -84 - j * 9]], ink, 2); }
    if (kind === 'wolf') for (const [a, q] of [[-26, 1], [22, -1]]) { shape(c, disc(a, -30, 7), col, T); shape(c, [[a - 8, -4, 1], [a - 6, -22], [a + 6, -22], [a + 9, -4, 1]], col, T); line(c, [[a, -20], [a + q * 8, -34], [a + q * 6, -44]], col, 5, { proud: 1 }); } c.restore();
  }

  if (name === 'art') {
    const c = pair(2048, 2048, 'm'), W = 2048, field = (n, col) => { const [y, h] = BANDS[n]; bar(c, 0, y, W, h, col); return [y, h]; };
    const run = (n, ground, m) => { const [y, h] = field(n, ground); c.save(); c.clip(box(0, y, W, h)); over(c, y, h, m, (a, b, i) => O[n](c, a, b, i)); c.restore(); };
    run('scroll', 'p', 256); run('key', 'r', 96 * 8 / 9 * 1.5); run('guilloche', 'g', 128); run('egg', 'm', 128); run('leaf', 'm', 128); run('bead', 'r', 64); run('laurel', 'p', 128); run('dentil', 'm', 32); run('swag', 'm', 256); run('fringe', '#7a5a1c', 32);
    for (const n of ['scroll', 'key']) { const [y, h] = BANDS[n]; bar(c, 0, y, W, 7, 'y', { proud: 1 }); bar(c, 0, y + h - 7, W, 7, 'y', { proud: 1 }); }
    const spot = (n, fn) => { const [x, y, w, h] = SPOTS[n]; c.save(); c.clip(box(x, y, w, h)); c.at(x, y, 1); fn(w, h); c.restore(); };
    const frame = (w, h, a, col, t) => { for (const [x, y, u, v] of [[a, a, w - 2 * a, t], [a, h - a - t, w - 2 * a, t], [a, a, t, h - 2 * a], [w - a - t, a, t, h - 2 * a]]) bar(c, x, y, u, v, col, { proud: 1 }); };
    spot('spqr', (w, h) => { bar(c, 0, 0, w, h, 'p'); frame(w, h, 10, 'y', 9); frame(w, h, 25, 'y', 3); word(c, 'S.P.Q.R', w / 2, h - 58, 108, 'y'); });
    for (const [n, g] of [['eagle', 'p'], ['sun', 'b'], ['bolt', 'r'], ['wolf', 'g'], ['lion', 'p']]) spot(n, () => { bar(c, 0, 0, 256, 256, g); shape(c, disc(128, 128, 124), 'y', { proud: 1 }); shape(c, disc(128, 128, 114), g); for (let i = 0; i < 48; i++) shape(c, disc(128 + Math.cos(i / 48 * TAU) * 106, 128 + Math.sin(i / 48 * TAU) * 106, 3.2), 'y', { proud: 1 }); });
    spot('eagle', () => eagle(c, 128, 138, 1.14, 'y', '#5a3a10')); spot('bolt', () => bolt(c, 128, 128, 0.78, 'y', '#5a3a10')); spot('wolf', () => beast(c, 118, 196, 0.82, 'wolf', 'y', '#3a2608')); spot('lion', () => beast(c, 116, 192, 0.82, 'lion', 'y', '#3a2608'));
    spot('sun', () => { for (let i = 0; i < 24; i++) { c.save(); c.at(128, 128, 1, 1, i / 24 * TAU); shape(c, [[-8, -48, 1], [0, i % 2 ? -78 : -96, 1], [8, -48, 1]], 'y', { proud: 1 }); c.restore(); } shape(c, disc(128, 128, 52), 'y', { proud: 1, line: 2.4, edge: '#5a3a10' }); for (const q of [-1, 1]) { shape(c, disc(128 + q * 18, 120, 6.5, 4.4), '#5a3a10'); line(c, [[128 + q * 8, 110], [128 + q * 18, 105], [128 + q * 29, 110]], '#5a3a10', 3); } line(c, [[128, 118], [124, 134], [131, 136]], '#5a3a10', 2.6); line(c, [[114, 148], [128, 154], [142, 148]], '#5a3a10', 3.2); });
    const flag = (n, ground, deep, fn) => spot(n, (w, h) => { bar(c, 0, 0, w, h, ground); const g = c.g; for (let i = 0; i < 7; i++) { const q = g.createLinearGradient(i * w / 7, 0, (i + 1) * w / 7, 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, deep); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(i * w / 7, 0, w / 7 + 1, h); } frame(w, h, 8, 'y', 7); frame(w, h, 22, 'y', 2.5); fn(w, h); });
    const flags = (w, h) => { wreath(c, w / 2, 170, 78, 1.0, 'y', '#c08e2c'); word(c, 'SPQR', w / 2, 330, 62, 'y'); for (const y of [262, 344]) bar(c, 46, y, w - 92, 3.5, 'y', { proud: 1 }); bolt(c, w / 2, 170, 0.46, 'y', '#5a3a10'); flower(c, w / 2, 400, 30, 'y', 'w', 8); for (const q of [-1, 1]) flower(c, w / 2 + q * 82, 400, 18, 'y', 'w', 6); };
    flag('redflag', '#a01a14', 'rgba(70,0,0,.34)', flags); flag('purpleflag', '#4e1450', 'rgba(20,0,30,.36)', (w, h) => { eagle(c, w / 2, 178, 1.2, 'y', '#5a3a10'); word(c, 'SPQR', w / 2, 356, 58, 'y'); for (const y of [284, 372]) bar(c, 46, y, w - 92, 3.5, 'y', { proud: 1 }); for (const q of [-1, 0, 1]) flower(c, w / 2 + q * 74, 418, 18, 'y', 'w', 6); });
    const shield = (n, ground, dark) => spot(n, (w, h) => { bar(c, 0, 0, w, h, ground); frame(w, h, 6, 'y', 12); frame(w, h, 28, dark, 5); const cx = w / 2, cy = h / 2; for (const v of [-1, 1]) { for (let j = 0; j < 5; j++) { const a = (j - 2) * 0.42; line(c, 'M' + [[cx, cy + v * 40], [cx + Math.sin(a) * 60, cy + v * (40 + Math.cos(a) * 60)], [cx + Math.sin(a) * 60 + 12 * (j % 2 ? 1 : -1), cy + v * (40 + Math.cos(a) * 78)], [cx + Math.sin(a) * 118, cy + v * (40 + Math.cos(a) * 138)]].map((p) => p.join(' ')).join(' L'), 'y', 8, { proud: 1 }); } } for (const q of [-1, 1]) for (let j = 0; j < 5; j++) shape(c, [[cx + q * 38, cy - 22 + j * 11, 1], [cx + q * 90, cy - 54 + j * 24], [cx + q * 128, cy - 44 + j * 22, 1], [cx + q * 84, cy - 26 + j * 17]], 'y', { proud: 1, line: 1.6, edge: dark }); shape(c, disc(cx, cy, 46), 'y', { proud: 1, line: 3, edge: dark }); shape(c, disc(cx, cy, 32), '#e8bd5c', { proud: 1, line: 2, edge: dark }); shape(c, disc(cx, cy, 15), 'y', { proud: 1 }); });
    shield('scutum', '#9c1c16', '#4a0c08'); shield('bluescutum', '#1d3f80', '#0c1c40');
    flag('drape', '#8e1716', 'rgba(60,0,0,.40)', (w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) flower(c, 88 + j * 112, 92 + i * 98, 20, 'y', 'w', 6); });
    spot('rosette', () => { bar(c, 0, 0, 256, 256, 'm'); shape(c, disc(128, 128, 122), '#6f5a44'); shape(c, disc(128, 128, 116), 'm', { proud: 1 }); shape(c, disc(128, 128, 100), '#8a745a'); for (let i = 0; i < 8; i++) acanthus(c, 128 + Math.sin(i / 8 * TAU) * 18, 128 - Math.cos(i / 8 * TAU) * 18, 0.78, 'm', { turn: i / 8 * TAU, vein: '#6f5a44' }); flower(c, 128, 128, 44, 'm', 'm', 6); });
    res.art = c.a; res['art-m'] = c.b;
  }

  // ---- stones let into stones ---------------------------------------------------------------------------------------
  const oct = (a, x, y, t) => { const p = new Path2D(), k = a / Math.cos(Math.PI / 8); for (let i = 0; i < 8; i++) { const q = (i + 0.5) / 8 * TAU + (t || 0); p[i ? 'lineTo' : 'moveTo']((x || 0) + Math.cos(q) * k, (y || 0) + Math.sin(q) * k); } p.closePath(); return p; };
  const poly = (x, y, r, n, t) => { const p = new Path2D(); for (let i = 0; i < n; i++) { const q = i / n * TAU + (t || 0); p[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * r, y + Math.sin(q) * r); } p.closePath(); return p; };
  const star = (x, y, r, n, k, t) => { const p = new Path2D(); for (let i = 0; i < 2 * n; i++) { const q = i / (2 * n) * TAU + (t || 0), s = i % 2 ? r * k : r; p[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * s, y + Math.sin(q) * s); } p.closePath(); return p; };
  const wedge = (r0, r1, a0, a1) => { const p = new Path2D(); p.arc(0, 0, r1, a0, a1); p.arc(0, 0, r0, a1, a0, true); p.closePath(); return p; };
  if (name === 'floor') {
    const N = 2048, c = pair(N, N, 'v'); c.at(0, 0, N / FLOOR); const s = (p, col) => shape(c, p, col);
    for (const [a, col] of [[17.6, 'w'], [17.25, 'p'], [16.62, 'o'], [16.54, 'w'], [16.36, 'g'], [15.72, 'o'], [15.64, 'w'], [15.42, 'y'], [15.10, 'p'], [15.02, 'v']]) s(oct(a), col);
    // squares on the sides, discs on the corners, small ones between, and bands that weave from one to the next
    const RD = 12.95, at = (k) => { const a = k / 16 * TAU; return [Math.cos(a) * RD, Math.sin(a) * RD, a]; };
    for (let k = 0; k < 16; k++) { const a = (k + 0.5) / 16 * TAU; for (const [w, col] of [[0.62, 'w'], [0.50, 'g'], [0.22, 'y']]) { c.g.lineCap = 'butt'; line(c, wedge(RD - 0.001, RD + 0.001, a - 0.12, a + 0.12), col, w, { flush: 1 }); } c.g.lineCap = 'round'; }
    for (let k = 0; k < 16; k++) {
      const [x, y, a] = at(k);
      if (k % 2) { for (const [r, col] of [[1.98, 'w'], [1.86, 'g'], [1.50, 'o'], [1.45, 'w'], [1.33, 'p'], [0.62, 'o'], [0.57, 'y']]) s(disc(x, y, r), col); for (let j = 0; j < 12; j++) { const q = j / 12 * TAU + a; s(disc(x + Math.cos(q) * 1.68, y + Math.sin(q) * 1.68, 0.10), 'y'); } s(star(x, y, 0.50, 8, 0.45, a), 'k'); }
      else { for (const [r, col] of [[2.42, 'w'], [2.26, 'p'], [1.94, 'o'], [1.88, 'w'], [1.72, 'y']]) s(poly(x, y, r, 4, a + Math.PI / 4), col); for (const [r, col] of [[1.70, 'g'], [1.18, 'w'], [1.06, 'v'], [0.78, 'o'], [0.73, 'p']]) s(r > 1.5 ? poly(x, y, r, 4, a) : disc(x, y, r), col); s(star(x, y, 0.62, 4, 0.30, a), 'w'); for (let j = 0; j < 4; j++) { const q = a + Math.PI / 4 + j * Math.PI / 2; s(disc(x + Math.cos(q) * 1.30, y + Math.sin(q) * 1.30, 0.17), 'p'); } }
    }
    for (const r of [10.85]) { s(disc(0, 0, r), 'w'); s(disc(0, 0, r - 0.14), 'p'); s(disc(0, 0, r - 0.62), 'o'); s(disc(0, 0, r - 0.68), 'w'); s(disc(0, 0, r - 0.82), 'k'); }
    for (let k = 0; k < 48; k++) { s(wedge(8.6, 10.02, k / 48 * TAU, (k + 0.5) / 48 * TAU), 'y'); } s(disc(0, 0, 8.62), 'o'); s(disc(0, 0, 8.55), 'v');
    for (let k = 0; k < 16; k++) s(star(Math.cos((k + 0.5) / 16 * TAU) * 7.2, Math.sin((k + 0.5) / 16 * TAU) * 7.2, 1.15, 4, 0.55, (k + 0.5) / 16 * TAU), k % 2 ? 'g' : 'p'); s(disc(0, 0, 5.4), 'g'); s(disc(0, 0, 5.2), 'v');
    res.floor = c.a;
  }
  if (name === 'table') {
    const N = 2048, c = pair(N, N, 'p'); c.at(0, 0, N / TABLE); const s = (p, col) => shape(c, p, col), sq = (a, col) => s(box(-a, -a, 2 * a, 2 * a), col);
    for (const [a, col] of [[10.1, 'o'], [9.80, 'p'], [9.46, 'o'], [9.41, 'g'], [9.06, 'o'], [9.01, 'w'], [8.90, 'o'], [8.85, 'p']]) s(oct(a), col);
    // gilt studs in the green ring
    for (let e = 0; e < 8; e++) for (let j = -4; j <= 4; j++) { const a = e / 8 * TAU, t = j * 0.80, x = Math.cos(a) * 9.235 - Math.sin(a) * t, y = Math.sin(a) * 9.235 + Math.cos(a) * t; s(j % 2 ? disc(x, y, 0.075) : poly(x, y, 0.13, 4, a), 'o'); }
    // a side's field: a roundel with a star, branches of laurel going out from it
    for (let e = 0; e < 4; e++) {
      const a = e / 4 * TAU, T = (u, v) => [Math.cos(a) * u - Math.sin(a) * v, Math.sin(a) * u + Math.cos(a) * v], [x, y] = T(7.52, 0);
      for (const q of [-1, 1]) {
        const stem = [[7.52, 0.9], [7.62, 1.9], [7.56, 2.9], [7.30, 3.85], [6.98, 4.55]].map(([u, v]) => T(u, q * v)); line(c, stem, 'o', 0.05, { flush: 1 });
        for (let i = 0; i < 15; i++) { const t = 0.06 + 0.94 * i / 14, k = t * 4 * 0.9999, j = Math.floor(k), f = k - j, A = stem[j], B = stem[Math.min(4, j + 1)], px = A[0] + (B[0] - A[0]) * f, py = A[1] + (B[1] - A[1]) * f, d = Math.atan2(B[1] - A[1], B[0] - A[0]), l = 0.74 - 0.16 * t; for (const w of [-1, 1]) { c.save(); c.at(px, py, 1, 1, d + w * 0.52); shape(c, [[0, 0, 1], [l * 0.35, -0.10], [l * 0.72, -0.085], [l, 0, 1], [l * 0.72, 0.085], [l * 0.35, 0.10]], 'o'); line(c, `M${l * 0.16} 0 L${l * 0.80} 0`, 'p', 0.022, { flush: 1 }); c.restore(); } if (i % 3 === 1) s(disc(px - Math.sin(d) * 0.24, py + Math.cos(d) * 0.24, 0.07), 'r'); }
      }
      for (const [r, col] of [[1.10, 'o'], [1.05, 'w'], [0.94, 'g'], [0.70, 'o'], [0.65, 'y']]) s(disc(x, y, r), col); s(star(x, y, 0.60, 8, 0.52, a), 'p'); s(star(x, y, 0.44, 8, 0.40, a + TAU / 16), 'o'); s(disc(x, y, 0.13), 'w');
    }
    // round the board: gilt, yellow, a line of black and white
    sq(6.06, 'o'); sq(6.01, 'w'); sq(5.93, 'k'); sq(5.88, 'y'); sq(5.72, 'o'); sq(5.66, 'k'); for (const [u, v] of [[6.06, 6.06]]) { s(poly(u, v, 0.36, 4, 0), 'o'); s(poly(u, v, 0.30, 4, 0), 'g'); s(disc(u, v, 0.11), 'o'); }
    res.table = c.a;
  }
  return res;
}

if (require.main === module) { const [, , out, names] = process.argv; run(out, draw, (names || 'art,floor,table').split(','), [BANDS, SPOTS, FLOOR, TABLE]); }
module.exports = { BANDS, SPOTS, FLOOR, TABLE };
