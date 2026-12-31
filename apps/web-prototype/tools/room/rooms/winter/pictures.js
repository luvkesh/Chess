'use strict';
// Draws the pictures of the palace ballroom in St Petersburg:   node rooms/winter/pictures.js OUT [names...]
//   panes   the windows of the palaces outside, eight side by side: six rooms with their lights on, two dark (far.py)
//   art     the running borders (BANDS) and the single pictures (SPOTS): gilding on white, enamel, lacquer, velvet
//   table   a quarter of the table's top: malachite, white marble, rhodonite and lapis between lines of gilt bronze
//   floor   the parquet: a star of many woods in a wreath
//   frost   flowers of ice on the window panes, cut out (surfaces.py)
//   ice     16 by 64 m of the frozen canal with the lines the skaters leave, snow along its walls (far.py)
//   street  the snow of the embankment, 14.4 by 57.6 m from the railing (left) to the houses, tracks of sleighs and feet (far.py)
// Flat colours stand for gold, stones and woods: surfaces.py puts the real ones in their place.
const { run } = require('../../pen.js');
const { BANDS, ornaments } = require('../../ornaments.js');
const SPOTS = { velvet: [0, 912, 384, 480], panel: [384, 912, 384, 904], dado: [768, 912, 512, 256], star: [1280, 912, 384, 384], enamel: [1664, 912, 384, 384], door: [768, 1168, 320, 640], pilaster: [1088, 1168, 128, 752], lacquer: [1216, 1296, 448, 320], plate: [1664, 1296, 256, 256], round: [1920, 1296, 128, 128], heart: [1920, 1424, 128, 128], music: [1216, 1616, 224, 304], fan: [1440, 1616, 448, 224], medal: [0, 1392, 384, 384], keys: [0, 1824, 512, 96] };
const TABLE = { reach: 12.4, side: 11.0 };      // units its picture reaches; from the middle to a side of the octagon
const FROST = { corner: [0, 0, 512, 512], fern: [512, 0, 512, 512] };

function draw(pen, name, BANDS, SPOTS, TABLE, FROST, ornaments) {
  const C = { gold: '#e3b34a', pale: '#f4d98c', old: '#c98a2a', k: '#7a4a12', cream: '#f3eee3', shade: '#ddd6c8', red: '#8e1226', dark: '#600a18', rose: '#b3263c', green: '#0d5a3a', leaf: '#2c8a5c', black: '#120d0c', blue: '#1c4a8c',
    m: '#0f6b43', w: '#f3ead6', r: '#b5606e', b: '#1f3f78', y: '#d9a441', o: '#ffcc33', n: '#0f0b09', // stones, and gilt bronze (o)
    t: '#e6c48e', q: '#a8743c', h: '#7a4322', p: '#43210f', a: '#7c2a24' };      // woods: maple, oak, walnut, rosewood, amaranth
  const P = pen(C, 23), { R, TAU, pair, shape, line, brush, disc, box, bar } = P, O = ornaments(P), { acanthus, flower, silk, bands } = O;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const both = (n, c) => ({ [n]: c.a, [n + '-m']: c.b });
  // the firebird of the tales, its wings raised, its long tail falling in curls; about 300 high, its breast at (x, y)
  function firebird(c, x, y, s, a, b, vein, o) {
    o = o || {}; c.save(); c.at(x, y, s * (o.flip ? -1 : 1), s); const F = (p, w, col) => brush(c, p, col || a, w, { proud: 1, line: 1.6, edge: vein });
    for (const [px, py, qx, qy, ex, ey] of [[30, 40, 80, 120, 40, 210], [22, 46, 40, 130, -14, 222], [12, 48, -6, 130, -66, 196], [2, 48, -44, 112, -108, 156], [36, 32, 116, 92, 108, 176]]) {      // the tail
      F([[px * 0.4, 20], [px, py], [qx, qy], [ex, ey]], [9, 13, 12, 7]); for (const q of [-1, 1]) for (const t of [0.45, 0.62, 0.78]) { const X = px + (ex - px) * t + (qx - (px + ex) / 2) * 0.8 * (1 - Math.abs(2 * t - 1)), Y = py + (ey - py) * t; brush(c, [[X, Y], [X + q * 14, Y + 6], [X + q * 22, Y + 22]], b, [2, 6, 1.5], { proud: 1 }); }
      shape(c, disc(ex, ey, 17, 20), a, { proud: 1, line: 1.6, edge: vein }); shape(c, disc(ex, ey, 10, 12), b, { proud: 1 }); shape(c, disc(ex, ey, 4.5, 5.5), vein);
    }
    for (const q of [-1, 1]) for (let i = 0; i < 7; i++) { const t = -0.35 - i * 0.24, l = 142 - i * 11 + (i === 0 ? -20 : 0), cx = q * (i < 3 ? 18 : 14), dx = q * Math.cos(t) * l, dy = Math.sin(t) * l; F([[cx, -2], [cx + dx * 0.55 - q * 10, dy * 0.45 - 12], [cx + dx, dy - 16]], [8, 21, 5], i % 2 ? b : a); }      // the wings
    shape(c, [[0, -62], [-20, -40], [-27, 4], [-14, 40], [4, 58], [22, 38], [28, 2], [20, -40]], a, { proud: 1, line: 2, edge: vein }); for (let j = 0; j < 5; j++) for (let i = -2; i <= 2; i++) { const X = i * 10 + (j % 2) * 5, Y = -26 + j * 14; if (Math.abs(X) < 22) line(c, `M ${X - 5} ${Y} Q ${X} ${Y + 8} ${X + 5} ${Y}`, vein, 1.4); }
    F([[0, -44], [-10, -76], [-2, -98]], [30, 18, 15]); shape(c, disc(-4, -104, 14, 12), a, { proud: 1, line: 2, edge: vein }); shape(c, 'M -16 -108 L -36 -100 L -16 -97 Z', b, { proud: 1, line: 1.4, edge: vein }); shape(c, disc(-8, -106, 2.8), vein);
    for (const t of [-0.5, 0, 0.5]) { const X = 4 + Math.sin(t + 0.2) * 34, Y = -112 - Math.cos(t + 0.2) * 34; line(c, `M 2 -114 Q ${(2 + X) / 2 + 5} ${(Y - 114) / 2} ${X} ${Y}`, a, 3, { proud: 1 }); shape(c, disc(X, Y, 5, 6), b, { proud: 1 }); } c.restore();
  }
  // a horse at full gallop to the left, about 240 long
  function horse(c, x, y, s, col, mane, edge) {
    c.save(); c.at(x, y, s); const B = (p, w, cl) => brush(c, p, cl || col, w, { proud: 1, line: 1.5, edge });
    B([[-34, 16], [-74, 22], [-100, 6], [-116, 14]], [24, 13, 8, 9]); B([[48, 8], [70, 40], [104, 40], [122, 54]], [40, 17, 9, 9]); B([[-24, 20], [-56, 46], [-92, 44], [-102, 54]], [24, 13, 8, 9]); B([[40, 12], [44, 48], [76, 68], [92, 84]], [38, 16, 9, 9]);
    B([[58, -18], [92, -36], [126, -24], [152, -34]], [10, 20, 16, 3], mane); shape(c, [[-46, -12], [-20, -28], [20, -24], [54, -28], [70, -8], [58, 18], [16, 24], [-28, 26], [-48, 12]], col, { proud: 1, line: 1.5, edge });
    B([[-32, -4], [-62, -34], [-84, -58]], [48, 30, 19]); B([[-78, -62], [-98, -48], [-114, -36]], [24, 17, 13]); shape(c, 'M -80 -72 L -76 -90 L -68 -70 Z', col, { line: 1.5, edge }); shape(c, disc(-90, -56, 2.6), edge); for (let i = 0; i < 7; i++) { const t = i / 6; B([[-74 + t * 50, -72 + t * 48], [-54 + t * 50, -84 + t * 44], [-34 + t * 46, -74 + t * 40]], [7, 9, 1], mane); } c.restore();
  }

  function art() {
    const N = 2048, c = pair(N, N, 'cream'), clip = (x, y, w, h, fn) => { c.save(); c.clip(box(x, y, w, h)); fn(); c.restore(); }, spot = (n, fn) => { const [x, y, w, h] = SPOTS[n]; clip(x, y, w, h, () => fn(x, y, w, h, x + w / 2, y + h / 2)); };
    bands(c, BANDS, N);
    const frame = (x, y, w, h, d) => { line(c, box(x + d, y + d, w - 2 * d, h - 2 * d), 'gold', 11, { proud: 1 }); line(c, box(x + d + 13, y + d + 13, w - 2 * d - 26, h - 2 * d - 26), 'old', 3.5, { proud: 1 }); };
    // a scroll that rolls up at its end, leaves along it
    const scroll = (X, Y, q, k, turn, col) => { c.save(); c.at(X, Y, q * k, k, turn || 0); brush(c, [[0, 0], [34, -8], [70, -36], [72, -78], [40, -96], [16, -74], [30, -52], [46, -60]], col || 'gold', [7, 11, 12, 11, 9, 7, 5, 3], { proud: 1 }); for (const [a, b, t, s] of [[24, -6, 1.9, 0.38], [58, -24, 0.2, 0.42], [74, -62, 0.7, 0.34], [52, -92, -0.5, 0.32], [20, -92, -1.4, 0.28]]) acanthus(c, a, b, s, col || 'gold', { turn: t }); c.restore(); };
    spot('velvet', (x, y, w, h) => silk(c, x, y, w, h, '#74091c', '#a3182f', '#c43a4c'));
    spot('panel', (x, y, w, h, X) => {      // the wall between the windows: a firebird over scrolls, a lyre and ribbons below
      bar(c, x, y, w, h, 'cream'); frame(x, y, w, h, 16); const v = y + 300;
      for (const q of [-1, 1]) { scroll(X + q * 8, y + 150, q, 1.05, 0); scroll(X + q * 4, y + h - 60, q, 1.25, 0); scroll(X + q * 6, y + h - 190, q, 0.85, 0.2); }
      for (const [t, s] of [[0, 1.0], [0.5, 0.8], [-0.5, 0.8], [1.0, 0.6], [-1.0, 0.6]]) { acanthus(c, X, y + 150, s, t ? 'old' : 'gold', { turn: t }); acanthus(c, X, y + h - 54, s * 1.15, t ? 'old' : 'gold', { turn: t }); }
      firebird(c, X, v + 60, 1.12, 'gold', 'pale', 'k'); line(c, [[X, v + 330], [X + 5, v + 380], [X - 5, v + 430], [X, y + h - 160]], 'old', 4, { proud: 1 });
      for (let i = 0; i < 4; i++) for (const q of [-1, 1]) acanthus(c, X, v + 345 + i * 36, 0.36, i % 2 ? 'old' : 'gold', { turn: q * 1.0 }); flower(c, X, v + 330, 20, 'pale', 'gold', 8); flower(c, X, y + h - 176, 22, 'pale', 'gold', 8);
    });
    spot('dado', (x, y, w, h, X, Y) => { bar(c, x, y, w, h, 'cream'); frame(x, y, w, h, 14); shape(c, box(x + 40, y + 40, w - 80, h - 80), '#e6ded0'); for (const q of [-1, 1]) { scroll(X + q * 26, Y + 40, q, 1.05, 0.15); scroll(X + q * 120, Y + 44, q, 0.80, 0.25, 'old'); } for (const t of [0, 0.6, -0.6, 1.2, -1.2]) acanthus(c, X, Y + 52, 0.98 - Math.abs(t) * 0.3, t ? 'old' : 'gold', { turn: t }); shape(c, disc(X, Y + 50, 13), 'pale', { proud: 1, line: 2 }); });
    spot('star', (x, y, w, h, X, Y) => { bar(c, x, y, w, h, 'cream'); line(c, box(x + 9, y + 9, w - 18, h - 18), 'gold', 14, { proud: 1 }); shape(c, disc(X, Y, 158), '#efe7d8', { line: 9, edge: 'gold' }); for (let i = 0; i < 16; i++) acanthus(c, X, Y, 1.42, i % 2 ? 'old' : 'gold', { turn: i * TAU / 16 }); for (let i = 0; i < 8; i++) acanthus(c, X, Y, 0.8, 'pale', { turn: (i + 0.5) * TAU / 8 }); shape(c, disc(X, Y, 25), 'gold', { proud: 1, line: 2 }); for (const a of [-1, 1]) for (const b of [-1, 1]) flower(c, X + a * 152, Y + b * 152, 24, 'gold', 'pale', 6); });
    spot('enamel', (x, y, w, h) => {      // the egg: ruby enamel over fine rays, a net of gold laurel with diamonds at its knots
      bar(c, x, y, w, h, '#8a0f2a'); for (let j = 0; j < 96; j++) line(c, Array.from({ length: 25 }, (_, i) => [x + i * 16, y + j * 4 + 2 + Math.sin(i * TAU / 6 + j * 0.16) * 2.6]), j % 2 ? '#a51c3a' : '#780a22', 1.8, { flush: 1 });
      for (let i = -4; i <= 8; i++) for (const q of [-1, 1]) line(c, `M ${x + i * 64 + (q > 0 ? 0 : 384)} ${y} L ${x + i * 64 + (q > 0 ? 384 : 0)} ${y + h}`, 'gold', 5, { proud: 1 }); for (let j = 0; j <= 12; j++) for (let i = 0; i <= 12; i++) if ((i + j) % 2 === 0) { const X = x + i * 32, Y = y + j * 32; shape(c, disc(X, Y, 9), 'gold', { proud: 1, line: 1.5 }); shape(c, disc(X, Y, 5.5), '#f6f4ff', { proud: 1 }); }
    });
    spot('door', (x, y, w, h, X) => { bar(c, x, y, w, h, 'cream'); for (const [a, b] of [[22, 262], [300, 150], [466, 152]]) { line(c, box(x + 26, y + a, w - 52, b), 'gold', 9, { proud: 1 }); line(c, box(x + 38, y + a + 12, w - 76, b - 24), 'old', 3, { proud: 1 }); } firebird(c, X, y + 128, 0.62, 'gold', 'pale', 'k'); for (const q of [-1, 1]) { scroll(X + q * 4, y + 430, q, 0.95, 0.1); scroll(X + q * 4, y + 594, q, 0.95, 0.1); } for (const Y of [430, 596]) for (const t of [0, 0.6, -0.6]) acanthus(c, X, y + Y, 0.86, t ? 'old' : 'gold', { turn: t }); });
    spot('pilaster', (x, y, w, h, X) => { bar(c, x, y, w, h, 'cream'); for (const q of [6, w - 14]) bar(c, x + q, y, 8, h, 'gold', { proud: 1 }); for (let j = 0; j < 4; j++) { const Y = y + 188 * (j + 1) - 6; for (const q of [-1, 1]) scroll(X + q * 2, Y, q, 0.58, 0); for (const t of [0, 0.7, -0.7]) acanthus(c, X, Y, 0.74 - Math.abs(t) * 0.2, t ? 'old' : 'gold', { turn: t }); flower(c, X, Y - 116, 17, 'pale', 'gold', 7); line(c, `M ${X} ${Y - 98} L ${X} ${Y - 78} M ${X} ${Y - 134} L ${X} ${Y - 176}`, 'old', 4, { proud: 1 }); } });
    spot('lacquer', (x, y, w, h) => {      // a black lacquer box: three horses and a sleigh fly over the snow, stars, birches
      bar(c, x, y, w, h, 'black'); line(c, box(x + 9, y + 9, w - 18, h - 18), 'gold', 6, { proud: 1 }); line(c, box(x + 19, y + 19, w - 38, h - 38), 'old', 2); clip(x + 22, y + 22, w - 44, h - 44, () => {
        for (let i = 0; i < 44; i++) shape(c, disc(x + 30 + R() * (w - 60), y + 30 + R() * 130, 0.8 + R() * 1.6), 'pale'); shape(c, disc(x + w - 80, y + 72, 24), '#f7ecc8'); shape(c, disc(x + w - 70, y + 66, 22), 'black'); shape(c, [[x - 20, y + h + 60], [x - 20, y + 236], [x + 90, y + 220], [x + 220, y + 246], [x + 350, y + 226], [x + w + 20, y + 240], [x + w + 20, y + h + 60]], '#c8d6ec'); shape(c, [[x - 20, y + h + 60], [x - 20, y + 270], [x + 130, y + 262], [x + 300, y + 282], [x + w + 20, y + 264], [x + w + 20, y + h + 60]], '#eef4fb');
        for (const [X, H] of [[52, 150], [392, 170], [424, 120]]) { line(c, [[x + X, y + 246], [x + X + 3, y + 246 - H * 0.5], [x + X - 4, y + 246 - H]], '#dfe6ee', 5); for (let i = 0; i < 9; i++) { const q = i % 2 ? 1 : -1, Y = y + 240 - H * (0.35 + i * 0.07); line(c, [[x + X, Y], [x + X + q * 16, Y - 16], [x + X + q * 26, Y - 4]], '#dfe6ee', 1.6); } }
        const g = (X, Y, s, a, b) => horse(c, x + X, y + Y, s, a, b, '#2a0c06'); g(140, 196, 0.62, '#efe6d6', '#c8b89c'); g(166, 226, 0.66, '#7a2d12', '#e0a040'); g(128, 214, 0.72, '#d9d4cc', '#8a8078');
        for (const q of [0, 1]) line(c, [[x + 196, y + 214 + q * 12], [x + 250, y + 214 + q * 9], [x + 292, y + 220]], 'gold', 2.5); shape(c, [[x + 268, y + 214, 1], [x + 292, y + 232], [x + 352, y + 230], [x + 372, y + 190], [x + 392, y + 172, 1], [x + 382, y + 214], [x + 356, y + 248], [x + 286, y + 248]], 'red', { proud: 1, line: 3, edge: 'gold' }); line(c, [[x + 254, y + 244], [x + 268, y + 262], [x + 350, y + 264], [x + 402, y + 262]], 'gold', 4, { proud: 1 });
        shape(c, [[x + 276, y + 226], [x + 270, y + 186], [x + 286, y + 172], [x + 300, y + 188], [x + 304, y + 226]], '#1f4f8a', { proud: 1, line: 1.5, edge: 'gold' }); shape(c, disc(x + 286, y + 164, 10), '#e8b890', { line: 1.2 }); shape(c, `M ${x + 272} ${y + 160} q 14 -22 28 0 Z`, 'red', { line: 1.5, edge: 'gold' }); line(c, [[x + 272, y + 196], [x + 250, y + 200], [x + 236, y + 210]], '#1f4f8a', 8); shape(c, [[x + 322, y + 232], [x + 320, y + 196], [x + 338, y + 180], [x + 354, y + 198], [x + 356, y + 232]], '#e6dccb', { proud: 1, line: 1.5, edge: 'gold' }); shape(c, disc(x + 338, y + 170, 10), '#f0c8a0', { line: 1.2 }); shape(c, disc(x + 339, y + 164, 13, 8), '#b8482a', { line: 1.2, edge: 'gold' });
        for (let i = 0; i < 26; i++) shape(c, disc(x + 200 + R() * 220, y + 252 + R() * 26, 2 + R() * 4), '#ffffff'); });
    });
    spot('plate', (x, y, w, h, X, Y) => { bar(c, x, y, w, h, '#f4f1ea'); shape(c, disc(X, Y, 118), '#f7f5ef', { line: 7, edge: 'gold' }); for (let i = 0; i < 48; i++) for (const q of [-1, 1]) { const a = i / 48 * TAU, b = a + q * 0.34; line(c, `M ${X + Math.cos(a) * 112} ${Y + Math.sin(a) * 112} L ${X + Math.cos(b) * 66} ${Y + Math.sin(b) * 66}`, 'blue', 2.4, { flush: 1 }); } for (let i = 0; i < 48; i++) { const a = (i + 0.5) / 48 * TAU; shape(c, disc(X + Math.cos(a) * 91, Y + Math.sin(a) * 91, 2.6), 'gold', { proud: 1 }); } line(c, disc(X, Y, 64), 'gold', 4, { proud: 1 }); for (let i = 0; i < 8; i++) acanthus(c, X, Y, 0.42, 'blue', { turn: i / 8 * TAU, vein: '#f4f1ea' }); shape(c, disc(X, Y, 8), 'gold', { proud: 1 }); });
    const ice = '#fbf4e8', ginger = '#8a4a1c'; for (const n of ['round', 'heart']) spot(n, (x, y, w, h, X, Y) => {      // gingerbread with lines of sugar
      bar(c, x, y, w, h, ginger); if (n === 'round') { line(c, disc(X, Y, 54), ice, 5, { proud: 1 }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; shape(c, disc(X + Math.cos(a) * 44, Y + Math.sin(a) * 44, 4), ice, { proud: 1 }); } for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; brush(c, [[X, Y], [X + Math.cos(a - 0.3) * 20, Y + Math.sin(a - 0.3) * 20], [X + Math.cos(a) * 36, Y + Math.sin(a) * 36], [X + Math.cos(a + 0.3) * 20, Y + Math.sin(a + 0.3) * 20], [X, Y]], ice, [3, 4, 4, 4, 3], { proud: 1 }); } shape(c, disc(X, Y, 7), '#c8203a', { proud: 1 }); }
      else { const H = (k) => [[X, Y + 52 * k, 1], [X - 48 * k, Y + 4 * k], [X - 48 * k, Y - 34 * k], [X - 22 * k, Y - 46 * k], [X, Y - 24 * k, 1], [X + 22 * k, Y - 46 * k], [X + 48 * k, Y - 34 * k], [X + 48 * k, Y + 4 * k], [X, Y + 52 * k, 1]]; line(c, H(1), ice, 5, { proud: 1 }); line(c, H(0.78), '#e0405a', 3, { proud: 1 }); for (let i = 0; i < 5; i++) flower(c, X + [-24, 24, 0, -12, 12][i], Y + [-16, -16, 2, 14, 14][i], 9, ice, '#e8b030', 5, ginger); }
    });
    spot('music', (x, y, w, h) => { bar(c, x, y, w, h, '#f1e6c8'); for (let j = 0; j < 7; j++) { const Y = y + 40 + j * 36; for (let i = 0; i < 5; i++) line(c, `M ${x + 16} ${Y + i * 5} L ${x + w - 16} ${Y + i * 5}`, '#5a4632', 1, { flush: 1 }); let v = 3; for (let i = 0; i < 15; i++) { v = Math.max(0, Math.min(8, v + Math.floor(R() * 5) - 2)); const X = x + 28 + i * 12, V = Y + v * 2.5; shape(c, disc(X, V, 4, 3, -0.4), '#1c1410'); line(c, `M ${X + 3.5} ${V} L ${X + 3.5} ${V - 16}`, '#1c1410', 1.3, { flush: 1 }); if (i % 4 < 3) line(c, `M ${X + 3.5} ${V - 16} L ${X + 15} ${V - 15}`, '#1c1410', 2.4, { flush: 1 }); } } });
    spot('fan', (x, y, w, h, X) => {      // a fan of lace over gilt sticks
      bar(c, x, y, w, h, '#f3ece2'); const Y = y + h - 4; for (let i = 0; i <= 18; i++) { const a = Math.PI * (1 + i / 18), k = [X + Math.cos(a) * 80, Y + Math.sin(a) * 80], e = [X + Math.cos(a) * 214, Y + Math.sin(a) * 214]; line(c, `M ${X} ${Y} L ${k[0]} ${k[1]}`, i % 2 ? 'gold' : 'pale', 11, { proud: 1 }); line(c, `M ${k[0]} ${k[1]} L ${e[0]} ${e[1]}`, '#d8c8b4', 2, { proud: 1 }); }
      for (const [r, n, s] of [[196, 26, 13], [160, 20, 15], [122, 16, 13]]) for (let i = 0; i < n; i++) { const a = Math.PI * (1 + (i + 0.5) / n); flower(c, X + Math.cos(a) * r, Y + Math.sin(a) * r, s, '#ffffff', 'gold', 6, '#cbb8a2'); } for (const [r, t] of [[212, 5], [180, 2.5], [140, 2.5], [100, 4]]) line(c, `M ${X - r} ${Y} A ${r} ${r} 0 0 1 ${X + r} ${Y}`, r > 200 || r < 110 ? 'gold' : '#cbb8a2', t, { proud: 1 });
    });
    spot('medal', (x, y, w, h, X, Y) => { bar(c, x, y, w, h, 'green'); line(c, disc(X, Y, 180), 'gold', 14, { proud: 1 }); line(c, disc(X, Y, 164), 'pale', 4, { proud: 1 }); firebird(c, X + 6, Y - 26, 0.92, 'gold', 'pale', 'k'); });
    spot('keys', (x, y, w, h) => { bar(c, x, y, w, h, 'black'); const n = 28, k = w / n; for (let i = 0; i < n; i++) bar(c, x + i * k + 0.7, y + 2, k - 1.4, h - 4, '#f4ecdc', { proud: 1 }); for (let i = 0; i < n; i++) if (![2, 6].includes(i % 7)) bar(c, x + (i + 1) * k - k * 0.30, y + 2, k * 0.60, h * 0.62, '#120d0c', { proud: 1 }); });
    return both('art', c);
  }

  function table() {      // a quarter: x to the right, y toward the players
    const N = 2048, U = N / TABLE.reach, c = pair(N, N, 'm'), T = Math.tan(Math.PI / 8), oct = (r) => { const s = r * U, k = s * T; return `M 0 ${s} L ${k} ${s} L ${s} ${k} L ${s} 0`; }, ring = (r, col, w) => line(c, oct(r), col, w * U), Q = (a, r) => [Math.cos(a) * r * U, Math.sin(a) * r * U];
    // the border: white marble between lines of bronze, a garland of stone flowers running round it
    shape(c, `${oct(10.62)} L ${8.55 * U} 0 L ${8.55 * U} ${8.55 * T * U} L ${8.55 * T * U} ${8.55 * U} L 0 ${8.55 * U} Z`, 'w'); for (const [r, col, w] of [[10.72, 'o', 0.09], [10.55, 'n', 0.05], [8.62, 'n', 0.05], [8.46, 'o', 0.09], [8.24, 'o', 0.035]]) ring(r, col, w);
    // the garland, one stretch a side: along the side at x = 9.58 (and the same laid over the slope and the side below)
    const stretch = (fx) => { const pts = [], n = 6; for (let i = 0; i <= n * 4; i++) { const t = i / (n * 4) * 2 - 1; pts.push(fx(t, Math.sin(t * Math.PI * n / 2) * 0.42)); } brush(c, pts, 'm', pts.map(() => 13), { line: 0 });
      for (let i = 0; i < n * 2; i++) { const t = (i + 0.5) / (n * 2) * 2 - 1, q = i % 2 ? 1 : -1, w = Math.sin(t * Math.PI * n / 2) * 0.42, a = fx(t, w), b = fx(t + 0.02, w), dir = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const [s, u] of [[0.62, 0.9], [0.62, -0.9], [0.5, 2.3], [0.5, -2.3]]) acanthus(c, a[0], a[1], s, i % 3 ? 'm' : 'y', { turn: dir + Math.PI / 2 + u * q, vein: 'o' }); }
      for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, p = fx(t * 0.94, 0); flower(c, p[0], p[1], 56, i % 2 ? 'r' : 'b', 'y', 9, 'o'); shape(c, disc(p[0], p[1], 9), 'o'); } };
    const S = 9.58, h = S * T; for (const a of [0, Math.PI / 4, Math.PI / 2]) stretch((t, d) => { const u = (S + d) * U, v = t * h * U * 0.985; return [Math.cos(a) * u - Math.sin(a) * v, Math.sin(a) * u + Math.cos(a) * v]; });
    for (const a of [Math.PI / 8, Math.PI * 3 / 8]) { const [x, y] = Q(a, S / Math.cos(Math.PI / 8)); c.save(); c.at(x, y, 1, 1, a + Math.PI / 4); shape(c, box(-74, -74, 148, 148), 'n', { line: 9, edge: 'o' }); c.restore(); for (let i = 0; i < 8; i++) acanthus(c, x, y, 0.60, 'o', { turn: i / 8 * TAU, vein: 'n' }); shape(c, disc(x, y, 15), 'r', { line: 4, edge: 'o' }); }
    // under the board and round it: malachite, in a star of eight points of rhodonite and white
    const k = 6.02 * U; line(c, `M ${k} 0 L ${k} ${k} L 0 ${k}`, 'o', 0.10 * U); line(c, `M ${k - 0.26 * U} 0 L ${k - 0.26 * U} ${k - 0.26 * U} L 0 ${k - 0.26 * U}`, 'o', 0.03 * U);
    for (const a of [0, Math.PI / 2]) for (const q of [-1, 1]) { const X = 7.22, f = (u, v) => [Math.cos(a) * u * U - Math.sin(a) * v * q * U, Math.sin(a) * u * U + Math.cos(a) * v * q * U], [x, y] = f(X, 2.1); for (const [t, s] of [[0, 1.05], [0.6, 0.8], [-0.6, 0.8]]) acanthus(c, ...f(X, 0.4), s, 'o', { turn: a + (q > 0 ? Math.PI : 0) + t, vein: 'm' }); flower(c, x, y, 50, 'r', 'w', 9, 'o'); for (const t of [0.8, 2.3, -0.8, -2.3]) acanthus(c, x, y, 0.62, 'o', { turn: a + t, vein: 'm' }); }
    return both('table', c);
  }

  function floor() {      // one square of the parquet: a star of eight points in a wreath, stars in the corners
    const N = 1024, c = pair(N, N, 't'), M = N / 2, J = 'p', S = (d, col) => shape(c, d, col, { line: 2.5, edge: J }), pt = (a, r, x, y) => [(x === undefined ? M : x) + Math.cos(a) * r, (y === undefined ? M : y) + Math.sin(a) * r], poly = (pts) => 'M ' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join(' L ') + ' Z';
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = TAU / 16; S(poly([[M, M], pt(a, 520), pt(a + q, 520)]), i % 2 ? 't' : '#dcb67c'); }
    const star = (x, y, r, k, cols) => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + Math.PI / 8, b = TAU / 16; for (const q of [-1, 1]) S(poly([[x, y], pt(a, r, x, y), pt(a + q * b, r * k, x, y)]), cols[q > 0 ? 0 : 1]); } };
    // the wreath
    shape(c, disc(M, M, 424), 'h', { line: 3, edge: J }); shape(c, disc(M, M, 338), 't', { line: 3, edge: J }); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, p = pt(a, 381), t = a + Math.PI / 2; for (const q of [-1, 1]) { c.save(); c.at(p[0], p[1], 1.25, 1.25, t + q * 0.55); S('M 0 0 C 10 -14 28 -12 38 0 C 28 12 10 14 0 0 Z', q > 0 ? 't' : 'y'); c.restore(); } } for (const [r, w, col] of [[432, 8, 'p'], [330, 8, 'p'], [318, 3, 'a']]) line(c, disc(M, M, r), col, w);
    star(M, M, 312, 0.50, ['a', 'q']); star(M, M, 196, 0.46, ['p', 't']); shape(c, disc(M, M, 52), 'a', { line: 3, edge: J }); for (let i = 0; i < 8; i++) { c.save(); c.at(M, M, 0.44, 0.44, i / 8 * TAU); S('M 0 0 C -30 -40 -22 -84 0 -104 C 22 -84 30 -40 0 0 Z', 't'); c.restore(); }
    for (const x of [0, N]) for (const y of [0, N]) { shape(c, disc(x, y, 262), 'q', { line: 3, edge: J }); shape(c, disc(x, y, 236), 't', { line: 3, edge: J }); star(x, y, 226, 0.48, ['h', 'a']); shape(c, disc(x, y, 34), 'p', { line: 3, edge: 't' }); }
    for (const [x, y] of [[M, 0], [M, N], [0, M], [N, M]]) S(poly([[x - 74, y], [x, y - 74], [x + 74, y], [x, y + 74]]), 'a');
    return both('floor', c);
  }

  function panes() {      // each 128 wide
    const [c, g] = canvas(1024, 512), W = 128, H = 512, rgba = (r, q, b, a) => `rgba(${r},${q},${b},${a})`, spark = (x, y, r, k) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(255, 252, 226, k || 1)); q.addColorStop(0.3, rgba(255, 220, 130, 0.75 * (k || 1))); q.addColorStop(1, rgba(255, 180, 80, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    for (let n = 0; n < 8; n++) {
      g.save(); g.translate(n * W, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip(); const lit = n < 6, wall = [['#e2943c', '#ffd07c'], ['#d97f38', '#ffc06a'], ['#e8a850', '#ffe0a0'], ['#cf7434', '#f8b460'], ['#dd9444', '#ffd488'], ['#d0803c', '#fcc878']][n] || ['#0b1526', '#182844'], q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, wall[0]); q.addColorStop(0.42, wall[1]); q.addColorStop(1, wall[0]); g.fillStyle = q; g.fillRect(0, 0, W, H);
      if (lit) {
        g.fillStyle = 'rgba(130,60,20,0.45)'; g.fillRect(0, 74, W, 7); if (n % 3 === 1) { g.fillStyle = 'rgba(80,28,16,0.5)'; g.fillRect(40, 190, 50, 70); g.strokeStyle = 'rgba(255,236,170,0.9)'; g.lineWidth = 5; g.strokeRect(40, 190, 50, 70); }
        if (n % 2 === 0) { const x = 64; g.strokeStyle = 'rgba(120,60,16,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 130); g.stroke(); for (let i = -4; i <= 4; i++) spark(x + i * 9, 140 + Math.abs(i) * -3, 13); for (let i = -3; i <= 3; i++) spark(x + i * 7, 160, 8, 0.8); }
        if (n === 3) { for (let i = 0; i < 6; i++) { const y = 220 + i * 44, w = 14 + i * 9; g.fillStyle = i % 2 ? '#1d4a2a' : '#235a34'; g.beginPath(); g.moveTo(64, y - 40); g.lineTo(64 - w, y + 36); g.lineTo(64 + w, y + 36); g.fill(); } for (let i = 0; i < 34; i++) { const t = R(), y = 210 + t * 280, w = 8 + t * 46; spark(64 + (R() * 2 - 1) * w, y, 9, 0.95); } spark(64, 176, 22); }      // a fir tree with candles
        const man = (x, y, k) => { g.fillStyle = 'rgba(30,14,22,0.92)'; g.beginPath(); g.moveTo(x - 17 * k, y); g.quadraticCurveTo(x - 20 * k, y - 80 * k, x - 7 * k, y - 104 * k); g.lineTo(x + 7 * k, y - 104 * k); g.quadraticCurveTo(x + 20 * k, y - 80 * k, x + 17 * k, y); g.fill(); g.beginPath(); g.ellipse(x, y - 116 * k, 9 * k, 11 * k, 0, 0, TAU); g.fill(); }, lady = (x, y, k, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x - 36 * k, y); g.quadraticCurveTo(x - 24 * k, y - 50 * k, x - 6 * k, y - 66 * k); g.lineTo(x - 9 * k, y - 96 * k); g.lineTo(x + 9 * k, y - 96 * k); g.lineTo(x + 6 * k, y - 66 * k); g.quadraticCurveTo(x + 24 * k, y - 50 * k, x + 36 * k, y); g.fill(); g.fillStyle = 'rgba(70,30,22,0.95)'; g.beginPath(); g.ellipse(x, y - 110 * k, 8 * k, 10 * k, 0, 0, TAU); g.ellipse(x, y - 122 * k, 7 * k, 6 * k, 0, 0, TAU); g.fill(); };
        if (n === 0) { man(48, 512, 1.4); lady(88, 512, 1.35, '#8a2438'); } if (n === 2) { lady(46, 512, 1.4, '#e9dcc8'); man(94, 512, 1.45); } if (n === 5) lady(66, 512, 1.5, '#2f5a8a');
        const col = ['#8a1a26', '#2a5a4a', '#7a1420', '#8a1a26', '#24507a', '#6a1420'][n]; for (const s of [-1, 1]) { const x = s < 0 ? 0 : W; g.fillStyle = col; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(x, 0); g.lineTo(x - s * 62, 0); g.quadraticCurveTo(x - s * 44, 90, x - s * 12, 210); g.quadraticCurveTo(x - s * 17, 360, x - s * 19, H); g.lineTo(x, H); g.fill(); g.globalAlpha = 1; }
      } else { const k = g.createLinearGradient(0, 0, W, H); k.addColorStop(0.1, 'rgba(120,160,230,0.32)'); k.addColorStop(0.5, 'rgba(60,80,130,0.05)'); k.addColorStop(0.9, 'rgba(120,150,210,0.22)'); g.fillStyle = k; g.fillRect(0, 0, W, H); }
      g.fillStyle = lit ? '#f1e8d6' : '#8796b4'; g.globalAlpha = 0.95; g.fillRect(W / 2 - 4, 0, 8, H); g.fillRect(0, 0, 6, H); g.fillRect(W - 6, 0, 6, H); for (const y of [0, 130, 316]) g.fillRect(0, y, W, 7); g.globalAlpha = 1;
      const f = g.createLinearGradient(0, H - 60, 0, H); f.addColorStop(0, 'rgba(230,240,255,0)'); f.addColorStop(1, 'rgba(230,240,255,0.55)'); g.fillStyle = f; g.fillRect(0, H - 60, W, 60); g.restore();      // frost along the sill
    }
    return { panes: c };
  }

  function frost() {      // flowers of ice: plumes that branch and branch again; white on nothing
    const [c, g] = canvas(1024, 512); g.lineCap = 'round';
    const plume = (x, y, a, l, w, d) => { const n = Math.max(4, Math.round(l / (d > 1 ? 26 : 13))); let X = x, Y = y, b = a; const bend = (R() - 0.5) * 1.1 / n; for (let i = 0; i < n; i++) { const t = i / n, s = l / n, X1 = X + Math.cos(b) * s, Y1 = Y + Math.sin(b) * s; g.lineWidth = Math.max(1.3, w * (1 - t)); g.beginPath(); g.moveTo(X, Y); g.lineTo(X1, Y1); g.stroke(); if (d > 0 && i > 0) for (const q of [-1, 1]) plume(X1, Y1, b + q * (0.80 + R() * 0.25), l * (0.40 - 0.28 * t) * (0.75 + R() * 0.5), w * 0.55, d - 1); X = X1; Y = Y1; b += bend * (1 + R()); } };
    const field = (x0, list) => { g.save(); g.beginPath(); g.rect(x0, 0, 512, 512); g.clip(); for (const [x, y, a, l, w] of list) plume(x0 + x, y, a, l, w || 5, 2); g.restore(); };
    g.strokeStyle = '#fff'; field(0, [[2, 510, -1.50, 440, 7], [2, 510, -0.80, 330, 7], [2, 510, -0.08, 450, 7], [2, 510, -1.12, 300], [2, 510, -0.42, 310], [2, 300, -0.35, 130], [2, 150, -0.3, 90], [250, 510, -1.35, 120], [400, 510, -1.6, 80]]);
    field(512, [...Array(9)].map((_, i) => [28 + i * 57, 511, -Math.PI / 2 + (R() - 0.5) * 0.7, 120 + 170 * Math.abs(Math.cos(i * 1.7)) * (0.6 + 0.4 * R())]));
    return { frost: c };
  }

  function bank(g, side, W, H, wide, col) {      // snow heaped along one edge, its line the same at top and bottom
    g.fillStyle = col; g.beginPath(); g.moveTo(side < 0 ? 0 : W, 0); for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, d = wide * (1 + 0.32 * Math.sin(3 * a + side) + 0.22 * Math.sin(7 * a + 1.3 * side) + 0.14 * Math.sin(17 * a)); g.lineTo(side < 0 ? d : W - d, i / 64 * H); } g.lineTo(side < 0 ? 0 : W, H); g.fill();
  }

  function ice() {
    const W = 1024, H = 4096, [c, g] = canvas(W, H), q = g.createLinearGradient(0, 0, W, 0); for (const [t, k] of [[0, '#8fa9bd'], [0.3, '#4a6d86'], [0.5, '#3f627c'], [0.7, '#4a6d86'], [1, '#8fa9bd']]) q.addColorStop(t, k); g.fillStyle = q; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * H, r = 40 + R() * 190, k = g.createRadialGradient(x, y, 0, x, y, r), w = R() < 0.6; k.addColorStop(0, w ? 'rgba(206,224,238,0.30)' : 'rgba(22,44,62,0.30)'); k.addColorStop(1, w ? 'rgba(206,224,238,0)' : 'rgba(22,44,62,0)'); g.fillStyle = k; for (const o of [-H, 0, H]) { g.save(); g.translate(0, o); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); } }
    g.lineCap = 'round'; for (let i = 0; i < 2600; i++) { const x = 90 + R() * (W - 180), y = R() * H, r = (1 + R() * R() * 16) * 64, a = R() * TAU, b = a + (0.15 + R() * 0.9) * (r < 200 ? 3 : 1); g.strokeStyle = `rgba(232,242,250,${0.16 + R() * 0.42})`; g.lineWidth = 1 + R() * 1.8; for (const o of [-H, 0, H]) { g.beginPath(); g.arc(x + r * Math.cos(a + 2.5), y + r * Math.sin(a + 2.5) + o, r, a, b); g.stroke(); } }
    for (const [w, k] of [[96, 'rgba(196,212,228,0.75)'], [66, '#d9e4ee'], [40, '#eef4fa']]) for (const s of [-1, 1]) bank(g, s, W, H, w, k);
    return { ice: c };
  }

  function street() {
    const W = 512, H = 2048, m = W / 14.4, [c, g] = canvas(W, H); g.fillStyle = '#c9d5e2'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 200; i++) { const x = R() * W, y = R() * H, r = 20 + R() * 80, k = g.createRadialGradient(x, y, 0, x, y, r), w = R() < 0.5; k.addColorStop(0, w ? 'rgba(244,248,252,0.45)' : 'rgba(146,164,188,0.35)'); k.addColorStop(1, 'rgba(200,212,226,0)'); g.fillStyle = k; for (const o of [-H, 0, H]) g.fillRect(x - r, y - r + o, 2 * r, 2 * r); }
    const line = (x, w, k, a, f) => { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= 96; i++) { const t = i / 96 * TAU, X = x + a * Math.sin(f * t + x) + a * 0.5 * Math.sin((f + 2) * t); if (i) g.lineTo(X, i / 96 * H); else g.moveTo(X, 0); } g.stroke(); };
    for (const x of [4.0, 6.6, 8.6]) for (let j = 0; j < 3; j++) { const o = (R() - 0.5) * 0.7, f = 1 + Math.floor(R() * 3); line((x + o) * m, 26, 'rgba(158,174,196,0.35)', 4, f); for (const s of [-0.5, 0.5]) { line((x + o + s) * m, 4.5, 'rgba(112,130,156,0.75)', 4, f); line((x + o + s) * m + 3.5, 1.6, 'rgba(250,252,255,0.8)', 4, f); } }
    for (const [x0, x1, n] of [[0.8, 2.6, 900], [10.6, 13.4, 1700], [2.6, 10.6, 500]]) for (let i = 0; i < n; i++) { g.fillStyle = `rgba(122,140,166,${0.25 + R() * 0.4})`; g.beginPath(); g.ellipse((x0 + R() * (x1 - x0)) * m, R() * H, 2.4, 5, (R() - 0.5) * 0.7, 0, TAU); g.fill(); }
    for (const [x, w] of [[0.35, 14], [9.95, 13]]) { line(x * m, w * 1.8, 'rgba(238,244,250,0.7)', 3, 3); line(x * m, w, '#f4f8fc', 3, 3); }
    return { street: c };
  }
  return { panes, art, table, floor, frost, ice, street }[name]();
}
if (require.main === module) run(process.argv[2], draw, process.argv.slice(3).length ? process.argv.slice(3) : ['panes', 'art', 'table', 'floor', 'frost', 'ice', 'street'], [BANDS, SPOTS, TABLE, FROST, ornaments]);
module.exports = { BANDS, SPOTS, TABLE, FROST };
