'use strict';
// Draws the pictures of the Midnight Library:   node rooms/library/pictures.js OUT [names...]
//   art      the running borders (BANDS) and the single pictures (SPOTS): gilding on walnut and midnight blue, paper, leather
//   spines   the backs of sixty-four books, 32 by 2: chess, stars and tales, every title a real one
//   carpet   the ring of the round carpet: twelve constellations with their Latin names, woven round the sky
//   table    a quarter of the table's top: green leather tooled in gold, a walnut frame with a line of brass
//   stain    the glass of the great window (./window.js) and of the rose over it; stain-m: how much one sees through it
//   globe    the world as an old map, 360 by 180 degrees
// Flat colours stand for gold, leather, wool and woods: surfaces.py puts the real ones in their place.
const { run } = require('../../pen.js');
const { BANDS, ornaments } = require('../../ornaments.js');
const W = require('./window.js');
Object.assign(BANDS, { moons: [912, 96, 1024], stars: [1008, 64, 256] });
// the first verse of Vida's poem on chess of 1527, one piece a side round the gallery: "We play an image of war, battles
// that look like true ones, armies feigned in boxwood, and the kingdoms of a game"
const VERSE = ['LVDIMVS EFFIGIEM', 'BELLI', 'SIMVLATAQVE VERIS', 'PRAELIA', 'BVXO ACIES FICTAS', 'ET LVDICRA', 'REGNA', 'VIDA · SCACCHIA LVDVS · MDXXVII'];
const SPOTS = { dial: [0, 1360, 512, 512], crest: [512, 1360, 384, 384], door: [896, 1360, 320, 640], pilaster: [1216, 1360, 96, 688], page: [1312, 1360, 512, 352], cover: [1824, 1360, 224, 304], chart: [1312, 1712, 400, 336], cushion: [1712, 1712, 208, 208], score: [1920, 1712, 128, 176], calendar: [512, 1744, 304, 304], edges: [0, 1960, 512, 88], label: [0, 1872, 512, 88] };
VERSE.forEach((v, i) => { SPOTS['verse' + i] = [(i % 2) * 1024, 1072 + (i >> 1) * 72, 1024, 72]; });
const TABLE = { reach: 9.9, half: 9.6 };              // units its picture reaches, half the table
const STAIN = { w: 1536, h: 1024, k: W.GLASS.k, rose: [1236, 300, 288],      // the window's glass from the left, the rose about its middle
  lamps: { bulb: [960, 624, 128, 128], shade: [1104, 624, 256, 128], amber: [1376, 624, 128, 128] } };      // and glass with a light behind it: opal, the green of reading lamps, amber

function draw(pen, name, BANDS, SPOTS, VERSE, TABLE, STAIN, GLASS, OPEN, ornaments) {
  const C = { gold: '#e3b34a', pale: '#f4d98c', old: '#c98a2a', k: '#1c0e08', cream: '#3a2013', shade: '#2b160c', red: '#14213f', dark: '#0d1730', night: '#122044', deep: '#0b1630', paper: '#efe3c6', ink: '#3a2a1c', rubric: '#a3202a',
    w: '#4a2814', x: '#6b3c1e', g: '#17442f', o: '#ffcc33' };      // the table: walnut and its cross-banding, leather, brass
  const P = pen(C, 41), { R, TAU, pair, shape, line, brush, disc, box, bar } = P, O = ornaments(P), { acanthus, flower, bands } = O;
  const both = (n, c) => ({ [n]: c.a, [n + '-m']: c.b }), canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const clip = (c, x, y, w, h, fn) => { c.save(); c.clip(box(x, y, w, h)); fn(); c.restore(); };
  // letters, on the paint and as worked: o.proud, else cut; o.space between them, o.align, o.turn
  function text(c, s, x, y, size, col, o) {
    o = o || {}; for (const [q, f] of [[c.g, C[col] || col], [c.m, o.proud ? '#0f0' : o.flat ? '#000' : '#00c']]) { q.save(); q.translate(x, y); if (o.turn) q.rotate(o.turn); q.font = `${o.weight || 700} ${size}px ${o.face || 'Cinzel'}`; q.textAlign = o.align || 'center'; q.textBaseline = 'middle'; q.letterSpacing = (o.space || 0) + 'px'; q.fillStyle = f; if (o.wide) { const w = q.measureText(s).width; if (w > o.wide) q.scale(o.wide / w, 1); } q.fillText(s, (o.space || 0) / 2, 0); q.restore(); }
  }
  const star = (c, x, y, r, n, col, o) => { const p = new Path2D(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i / n * Math.PI, k = i % 2 ? r * ((o && o.waist) || 0.38) : r * (o && o.long && i % 4 === 0 ? 1 : (o && o.long) ? 0.62 : 1); p[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); } p.closePath(); return shape(c, p, col, Object.assign({ proud: 1 }, o)); };
  // chess pieces from the side, a king 115 high, their feet at (x, y)
  const FOOT = (w, a, h) => `C ${w - 2} ${-h - 6} ${a + 3} ${-h - 8} ${a} ${-h - 15}`;
  const MEN = {
    pawn: 'M -22 0 L 22 0 L 22 -6 C 20 -12 14 -14 12 -20 C 8 -32 7 -42 8 -50 L 14 -52 L 14 -56 L 8 -58 C 18 -62 18 -82 0 -82 C -18 -82 -18 -62 -8 -58 L -14 -56 L -14 -52 L -8 -50 C -7 -42 -8 -32 -12 -20 C -14 -14 -20 -12 -22 -6 Z',
    rook: `M -24 0 L 24 0 L 24 -7 ${FOOT(24, 15, 7)} C 12 -36 12 -48 13 -58 L 20 -64 L 20 -84 L 12 -84 L 12 -77 L 5 -77 L 5 -84 L -5 -84 L -5 -77 L -12 -77 L -12 -84 L -20 -84 L -20 -64 L -13 -58 C -12 -48 -12 -36 -15 -22 C -18 -15 -22 -13 -24 -7 Z`,
    bishop: `M -24 0 L 24 0 L 24 -7 ${FOOT(24, 13, 7)} C 9 -36 8 -46 8 -56 L 15 -58 L 15 -62 L 9 -65 C 18 -74 14 -88 0 -99 C -14 -88 -18 -74 -9 -65 L -15 -62 L -15 -58 L -8 -56 C -8 -46 -9 -36 -13 -22 C -16 -15 -22 -13 -24 -7 Z`,
    queen: `M -25 0 L 25 0 L 25 -7 ${FOOT(25, 14, 7)} C 9 -38 8 -54 9 -66 L 16 -68 L 16 -72 L 10 -75 L 20 -96 L 12 -90 L 7 -98 L 0 -91 L -7 -98 L -12 -90 L -20 -96 L -10 -75 L -16 -72 L -16 -68 L -9 -66 C -8 -54 -9 -38 -14 -22 C -17 -15 -23 -13 -25 -7 Z`,
    king: `M -25 0 L 25 0 L 25 -7 ${FOOT(25, 14, 7)} C 9 -38 8 -54 9 -66 L 16 -68 L 16 -72 L 10 -75 L 17 -93 C 10 -98 5 -98 3 -98 L 3 -103 L 9 -103 L 9 -109 L 3 -109 L 3 -115 L -3 -115 L -3 -109 L -9 -109 L -9 -103 L -3 -103 L -3 -98 C -5 -98 -10 -98 -17 -93 L -10 -75 L -16 -72 L -16 -68 L -9 -66 C -8 -54 -9 -38 -14 -22 C -17 -15 -23 -13 -25 -7 Z`,
    knight: 'M -23 0 L 24 0 L 24 -7 C 22 -12 18 -14 17 -20 C 23 -38 27 -58 16 -76 C 10 -88 0 -94 -6 -95 L -7 -105 L -13 -94 C -20 -90 -24 -80 -28 -70 C -33 -62 -39 -58 -38 -52 C -36 -45 -30 -44 -26 -48 C -22 -50 -18 -50 -14 -52 C -10 -54 -6 -56 -3 -59 C -5 -46 -16 -36 -18 -22 C -18 -15 -22 -12 -23 -7 Z',
  };
  function man(c, kind, x, y, s, col, o) {
    o = o || {}; c.save(); c.at(x, y, s * (o.flip ? -1 : 1), s); shape(c, MEN[kind], col, Object.assign({ proud: 1 }, o)); const e = o.vein || 'k', d = (p, w) => line(c, p, e, w, {});
    if (o.vein !== null) { if (kind === 'knight') { shape(c, disc(-13, -76, 2.6), e); d('M -4 -94 C 8 -84 14 -68 11 -48', 2); d('M -2 -80 C 6 -72 8 -62 4 -52', 1.6); d('M -34 -53 L -27 -55', 1.6); } else if (kind === 'bishop') { d('M 4 -90 L -5 -74', 2.4); d('M -9 -65 L 9 -65', 1.8); } else d('M -9 -68 L 9 -68', 1.8); d('M -19 -8 L 19 -8', 1.8); } c.restore();
  }
  // constellations: stars at [x, y] in a field of 100 by 100, y up; the lines between them; the brightest
  const SKY = {
    'VRSA MAIOR': [[[4, 34], [24, 47], [36, 52], [52, 56], [78, 70], [82, 48], [58, 40]], [[0, 1, 2, 3, 4, 5, 6, 3]], [1, 4]],
    CASSIOPEIA: [[[8, 62], [30, 30], [50, 56], [70, 24], [94, 50]], [[0, 1, 2, 3, 4]], [1, 3]],
    ORION: [[[26, 82], [70, 78], [41, 49], [49, 53], [57, 57], [33, 16], [76, 20], [48, 96], [47, 37]], [[0, 2, 5, 6, 4, 1, 7, 0], [2, 3, 4], [0, 1]], [0, 6]],
    LEO: [[[74, 28], [76, 46], [67, 56], [69, 70], [82, 80], [92, 72], [28, 54], [6, 38], [30, 36]], [[0, 1, 2, 3, 4, 5], [2, 6, 7, 8, 0], [6, 8]], [0, 7]],
    CYGNVS: [[[16, 86], [38, 62], [60, 38], [84, 10], [16, 38], [4, 22], [62, 82], [80, 92]], [[0, 1, 2, 3], [5, 4, 1, 6, 7]], [0, 3]],
    PEGASVS: [[[42, 28], [44, 66], [8, 66], [6, 28], [62, 22], [76, 18], [94, 36], [62, 76], [82, 88]], [[0, 1, 2, 3, 0, 4, 5, 6], [1, 7, 8]], [1, 6]],
    SCORPIVS: [[[92, 84], [96, 66], [92, 50], [74, 62], [66, 56], [60, 46], [54, 30], [52, 16], [40, 8], [24, 8], [14, 20], [20, 32]], [[0, 3], [1, 3], [2, 3], [3, 4, 5, 6, 7, 8, 9, 10, 11]], [4, 11]],
    TAVRVS: [[[50, 40], [58, 34], [66, 38], [61, 48], [55, 54], [16, 88], [6, 58], [82, 26], [92, 12]], [[6, 0, 1, 2, 3, 4, 5], [2, 7, 8]], [0, 5]],
    GEMINI: [[[26, 90], [10, 76], [40, 66], [24, 54], [60, 46], [42, 34], [80, 40], [62, 18], [90, 30]], [[0, 2, 4, 6, 8], [1, 3, 5, 7], [2, 3]], [0, 1]],
    AQVILA: [[[50, 58], [44, 66], [57, 51], [14, 84], [86, 72], [66, 30], [30, 26]], [[1, 0, 2], [3, 0, 4], [0, 5, 6]], [0]],
    DRACO: [[[88, 66], [96, 52], [84, 44], [76, 56], [60, 70], [48, 86], [36, 68], [42, 42], [30, 24], [14, 28], [4, 42]], [[3, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]], [0, 1]],
    'VRSA MINOR': [[[94, 88], [78, 76], [62, 66], [46, 54], [28, 62], [16, 42], [36, 34]], [[0, 1, 2, 3, 4, 5, 6, 3]], [0]],
  };
  function constellation(c, s, x, y, w, h, o) {      // about (x, y)
    const [S, L, big] = s, at = (i) => [x + (S[i][0] - 50) / 100 * w, y - (S[i][1] - 50) / 100 * h], k = o.k || 1;
    for (const l of L) for (let i = 0; i < l.length - 1; i++) { const a = at(l[i]), b = at(l[i + 1]), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, e = 11 * k / d; line(c, `M ${a[0] + (b[0] - a[0]) * e} ${a[1] + (b[1] - a[1]) * e} L ${b[0] - (b[0] - a[0]) * e} ${b[1] - (b[1] - a[1]) * e}`, o.line || 'old', (o.thick || 2.4) * k, { proud: 1 }); }
    S.forEach((_, i) => { const [a, b] = at(i), m = big.includes(i); star(c, a, b, (m ? 17 : 10.5) * k, m ? 8 : 4, m ? o.star || 'pale' : o.dim || 'gold', { waist: m ? 0.36 : 0.34, long: m ? 1 : 0 }); });
  }

  function art() {
    const N = 2048, c = pair(N, N, 'cream'), spot = (n, fn) => { const [x, y, w, h] = SPOTS[n]; clip(c, x, y, w, h, () => fn(x, y, w, h, x + w / 2, y + h / 2)); };
    bands(c, BANDS, N);
    const rules = (x, y, w, h, list, col) => { for (const [d, t, k] of list) line(c, box(x + d, y + d, w - 2 * d, h - 2 * d, k || 0), col || 'gold', t, { proud: 1 }); };
    const scroll = (X, Y, q, k, turn, col) => { c.save(); c.at(X, Y, q * k, k, turn || 0); brush(c, [[0, 0], [34, -8], [70, -36], [72, -78], [40, -96], [16, -74], [30, -52], [46, -60]], col || 'gold', [7, 11, 12, 11, 9, 8, 7, 5], { proud: 1 }); acanthus(c, 40, -10, 0.55, 'gold', { turn: 1.2 }); acanthus(c, 70, -50, 0.42, 'old', { turn: 0.4 }); c.restore(); };
    { // the moon from new to full and back, eight a turn, between small stars
      const [y, h, w] = BANDS.moons; clip(c, 0, y, N, h, () => {
        bar(c, 0, y, N, h, 'night'); for (const q of [0, h - 7]) bar(c, 0, y + q, N, 7, 'gold', { proud: 1 });
        for (let i = -1; i <= 16; i++) { const X = i * 128 + 64, Y = y + h / 2, f = ((i % 8) + 8) % 8, r = 28; if (f === 0) line(c, disc(X, Y, r - 2), 'old', 4, { proud: 1 }); else { shape(c, disc(X, Y, r), 'old', { proud: 1 }); shape(c, disc(X, Y, r - 3), 'deep', { sunk: 1 }); const lit = f <= 4 ? 1 : -1, k = Math.cos(f / 4 * Math.PI) * r; const p = new Path2D(); p.arc(X, Y, r, lit > 0 ? -Math.PI / 2 : Math.PI / 2, lit > 0 ? Math.PI / 2 : Math.PI * 1.5); p.ellipse(X, Y, Math.abs(k), r, 0, lit > 0 ? Math.PI / 2 : Math.PI * 1.5, lit > 0 ? -Math.PI / 2 : Math.PI / 2, (k > 0) === (lit > 0)); shape(c, p, 'pale', { proud: 1 }); }
          star(c, X + 64, Y, 13, 8, 'gold', { long: 1 }); for (const [a, b] of [[44, -24], [84, 22], [46, 26], [82, -24]]) star(c, X + a, Y + b, 4.5, 4, 'gold'); }
      });
    }
    { const [y, h] = BANDS.stars; clip(c, 0, y, N, h, () => { bar(c, 0, y, N, h, 'night'); for (let i = 0; i < 32; i++) { star(c, i * 64 + 32, y + 18 + (i % 2) * 28, i % 4 === 0 ? 11 : 7, i % 4 === 0 ? 8 : 5, 'gold', { long: i % 4 === 0 ? 1 : 0 }); star(c, i * 64 + 4, y + 46 - (i % 2) * 28, 3.5, 4, 'old'); } }); }
    VERSE.forEach((v, i) => spot('verse' + i, (x, y, w, h, X, Y) => {      // gilt letters on midnight blue
      bar(c, x, y, w, h, i === 7 ? 'old' : 'night'); if (i < 7) for (const q of [5, h - 8]) bar(c, x, y + q, w, 3, 'old', { proud: 1 }); const m = v.length, size = i === 7 ? 34 : 46; text(c, v, X, Y + 3, size, i === 7 ? 'k' : 'pale', { proud: i < 7, space: i === 7 ? 6 : m < 8 ? 26 : 12, wide: w - (i === 7 ? 90 : 220) });
      if (i < 7) for (const q of [-1, 1]) { const l = c.g; void l; const half = Math.min((w - 220) / 2, m * (m < 8 ? 31 : 23)); star(c, X + q * (half + 40), Y, 14, 8, 'gold', { long: 1 }); line(c, `M ${X + q * (half + 66)} ${Y} L ${X + q * 496} ${Y}`, 'old', 3, { proud: 1 }); }
    }));
    spot('dial', (x, y, w, h, X, Y) => {      // the great clock: hours twice round, the signs of the year, sun and moon
      bar(c, x, y, w, h, 'cream'); shape(c, disc(X, Y, 254), 'night'); line(c, disc(X, Y, 248), 'gold', 10, { proud: 1 }); shape(c, disc(X, Y, 236), '#0f1b3a'); line(c, disc(X, Y, 188), 'gold', 5, { proud: 1 }); line(c, disc(X, Y, 196), 'old', 2, { proud: 1 });
      const N12 = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']; N12.forEach((s, i) => { const a = i / 12 * TAU - Math.PI / 2; text(c, s, X + Math.cos(a) * 214, Y + Math.sin(a) * 214, 31, 'pale', { proud: 1, turn: a + Math.PI / 2, wide: 62 }); });
      for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; const r = i % 5 ? 4 : 0; if (r) line(c, `M ${X + Math.cos(a) * 190} ${Y + Math.sin(a) * 190} L ${X + Math.cos(a) * 196} ${Y + Math.sin(a) * 196}`, 'gold', 3, { proud: 1 }); }
      // the ring of the constellations
      shape(c, disc(X, Y, 182), 'deep', { line: 3, edge: 'old' }); Object.keys(SKY).forEach((n, i) => { const a = (i + 0.5) / 12 * TAU, b = i / 12 * TAU; constellation(c, SKY[n], X + Math.cos(a) * 146, Y + Math.sin(a) * 146, 56, 50, { k: 0.42, thick: 3 }); line(c, `M ${X + Math.cos(b) * 112} ${Y + Math.sin(b) * 112} L ${X + Math.cos(b) * 180} ${Y + Math.sin(b) * 180}`, 'old', 2, { proud: 1 }); });
      line(c, disc(X, Y, 110), 'gold', 5, { proud: 1 }); shape(c, disc(X, Y, 106), 'night'); for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, q = i % 2; line(c, q ? `M ${X + Math.cos(a) * 44} ${Y + Math.sin(a) * 44} L ${X + Math.cos(a) * 88} ${Y + Math.sin(a) * 88}` : [[X + Math.cos(a) * 44, Y + Math.sin(a) * 44], [X + Math.cos(a + 0.07) * 62, Y + Math.sin(a + 0.07) * 62], [X + Math.cos(a - 0.05) * 80, Y + Math.sin(a - 0.05) * 80], [X + Math.cos(a) * 98, Y + Math.sin(a) * 98]], q ? 'old' : 'gold', q ? 3 : 5, { proud: 1 }); }
      shape(c, disc(X, Y, 46), 'gold', { proud: 1, line: 3, edge: 'k' }); shape(c, disc(X, Y, 40), 'pale', { proud: 1 });
      for (const q of [-1, 1]) { shape(c, disc(X + q * 14, Y - 9, 4.5, 3), 'k'); line(c, [[X + q * 22, Y - 17], [X + q * 14, Y - 21], [X + q * 6, Y - 17]], 'k', 2.4); shape(c, disc(X + q * 22, Y + 6, 6), '#e8b45c'); } line(c, [[X, Y - 10], [X - 4, Y + 4], [X + 3, Y + 6]], 'k', 2); line(c, [[X - 14, Y + 14], [X, Y + 22], [X + 14, Y + 14]], 'k', 2.6);
      for (const q of [-1, 1]) for (const s of [-1, 1]) { c.save(); c.at(X + q * 214, Y + s * 214, 1, 1, Math.atan2(s, q) + Math.PI / 2); for (const t of [0, 0.7, -0.7]) acanthus(c, 0, 26, t ? 0.42 : 0.6, t ? 'old' : 'gold', { turn: t }); c.restore(); }
    });
    spot('crest', (x, y, w, h, X, Y) => {      // a knight in a wreath of laurel under stars
      bar(c, x, y, w, h, 'cream'); shape(c, disc(X, Y, 184), 'night', { line: 12, edge: 'gold' }); line(c, disc(X, Y, 184), 'gold', 12, { proud: 1 }); line(c, disc(X, Y, 170), 'old', 4, { proud: 1 });
      for (const q of [-1, 1]) for (let i = 0; i < 13; i++) { const a = Math.PI / 2 - q * (0.22 + i * 0.185), r = 138; for (const e of [-1, 1]) { c.save(); c.at(X + Math.cos(a) * r, Y + Math.sin(a) * r, 0.88, 0.88, a - q * Math.PI / 2 + e * 0.55); shape(c, 'M 0 0 C 10 -14 30 -12 44 0 C 30 12 10 14 0 0 Z', e > 0 ? 'gold' : 'old', { proud: 1, line: 1.5 }); line(c, 'M 5 0 L 36 0', 'k', 1.3); c.restore(); } }
      man(c, 'knight', X + 8, Y + 92, 1.72, 'gold'); for (const [a, b, r] of [[-62, -62, 13], [58, -76, 10], [72, -26, 7], [-76, -14, 7]]) star(c, X + a, Y + b, r, 8, 'pale', { long: 1 }); for (const t of [0, 0.5, -0.5]) acanthus(c, X, Y + 172, t ? 0.42 : 0.5, 'pale', { turn: t });
    });
    spot('door', (x, y, w, h, X) => {      // one leaf: a tall panel with an arch, a small one below
      bar(c, x, y, w, h, 'cream'); const f = (a, b, r) => { line(c, box(x + 34, y + a, w - 68, b, r || 0), 'shade', 16, { sunk: 1 }); line(c, box(x + 46, y + a + 12, w - 92, b - 24, r || 0), 'gold', 5, { proud: 1 }); }; f(40, 372); f(446, 160);
      line(c, `M ${x + 74} ${y + 372} L ${x + 74} ${y + 190} C ${x + 74} ${y + 120} ${X - 34} ${y + 96} ${X} ${y + 74} C ${X + 34} ${y + 96} ${x + w - 74} ${y + 120} ${x + w - 74} ${y + 190} L ${x + w - 74} ${y + 372}`, 'old', 7, { proud: 1 });
      man(c, 'rook', X, y + 356, 1.35, 'gold'); star(c, X, y + 168, 26, 8, 'pale', { long: 1 }); for (const q of [-1, 1]) { scroll(X + q * 14, y + 398, q, 0.62, 0.2); star(c, X + q * 46, y + 214, 9, 8, 'gold', { long: 1 }); }
      flower(c, X, y + 526, 34, 'gold', 'pale', 8); for (const q of [-1, 1]) { scroll(X + q * 34, y + 556, q, 0.80, 0.25); acanthus(c, X + q * 40, y + 526, 0.5, 'old', { turn: q * Math.PI / 2 }); }
    });
    spot('pilaster', (x, y, w, h, X) => {      // a stem that climbs, a chess piece in every loop
      bar(c, x, y, w, h, 'cream'); for (const q of [5, w - 10]) bar(c, x + q, y, 5, h, 'gold', { proud: 1 }); const M = ['pawn', 'rook', 'knight', 'bishop']; M.forEach((m, j) => { const Y = y + h - 26 - j * 168; for (const q of [-1, 1]) brush(c, [[X, Y + 6], [X + q * 30, Y - 30], [X + q * 30, Y - 92], [X, Y - 134]], 'gold', [4, 7, 7, 4], { proud: 1 }); man(c, m, X, Y - 22, 0.72, 'pale'); for (const q of [-1, 1]) { acanthus(c, X, Y - 128, 0.30, 'gold', { turn: q * 0.9 }); acanthus(c, X + q * 26, Y - 58, 0.20, 'old', { turn: q * 0.5 }); } acanthus(c, X, Y - 128, 0.34, 'pale', {}); });
    });
    spot('page', (x, y, w, h, X) => {      // an open book: an initial with vines, columns, two boards, a border of flowers and birds
      bar(c, x, y, w, h, 'paper'); const g = c.g, fold = g.createLinearGradient(x, 0, x + w, 0); for (const [t, a] of [[0, 0.16], [0.03, 0], [0.42, 0], [0.5, 0.34], [0.58, 0], [0.97, 0], [1, 0.16]]) fold.addColorStop(t, `rgba(70,44,20,${a})`);
      const BL = ['#24407c', '#a3202a', '#2f6a44', '#c98a2a']; const vine = (x0, y0, x1, y1) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 15); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = x0 + (x1 - x0) * t, b = y0 + (y1 - y0) * t, q = i % 2 ? 1 : -1, dx = y1 === y0 ? 0 : q * 4, dy = y1 === y0 ? q * 4 : 0; shape(c, disc(a + dx, b + dy, 3.6), BL[i % 4], { line: 0.8, edge: 'ink' }); shape(c, disc(a - dx, b - dy, 1.8), '#d9a83c', { proud: 1 }); } line(c, `M ${x0} ${y0} L ${x1} ${y1}`, '#5c7a3c', 1.6); };
      const lines = (x0, y0, wide, n, gap, from) => { for (let j = 0; j < n; j++) { let u = x0 + (j < 3 ? from || 0 : 0); while (u < x0 + wide - 4) { const l = Math.min(4 + R() * 13, x0 + wide - u); line(c, `M ${u} ${y0 + j * gap} L ${u + l} ${y0 + j * gap}`, j === 0 ? '#a3202a' : '#4a3626', 2.3, { flush: 1 }); u += l + 3.4; } } };
      const board = (x0, y0, s) => { bar(c, x0 - 3, y0 - 3, s * 8 + 6, s * 8 + 6, '#c98a2a'); for (let i = 0; i < 64; i++) bar(c, x0 + (i % 8) * s, y0 + (i >> 3) * s, s, s, (i + (i >> 3)) % 2 ? '#24407c' : '#f7eed8'); for (const [m, a, b, k] of [['king', 4, 7, '#f4d98c'], ['king', 3, 0, '#1c0e08'], ['queen', 5, 3, '#f4d98c'], ['knight', 2, 4, '#f4d98c'], ['rook', 6, 1, '#1c0e08'], ['pawn', 1, 5, '#f4d98c'], ['pawn', 6, 5, '#f4d98c'], ['pawn', 2, 1, '#1c0e08']]) man(c, m, x0 + (a + 0.5) * s, y0 + (b + 0.94) * s, s / 125, k, { line: 5, edge: k === '#1c0e08' ? '#f4d98c' : '#1c0e08', proud: 0, vein: null }); };
      for (const q of [0, 1]) { const x0 = x + 26 + q * 246; vine(x0 - 10, y + 16, x0 - 10, y + h - 16); vine(x0 - 10, y + h - 14, x0 + 214, y + h - 14); if (!q) vine(x0 - 10, y + 14, x0 + 214, y + 14); }
      bar(c, x + 30, y + 30, 58, 58, '#24407c', { line: 3, edge: '#c98a2a' }); text(c, 'L', x + 59, y + 61, 50, '#f4d98c', { proud: 1 }); lines(x + 30, y + 36, 196, 10, 10.5, 64); board(x + 60, y + 148, 17); lines(x + 30, y + 300, 196, 3, 10.5);
      text(c, 'SCACCHIA', X + 118, y + 36, 21, 'rubric', { space: 2, flat: 1 }); lines(X + 20, y + 58, 196, 7, 10.5); board(X + 50, y + 142, 17); lines(X + 20, y + 296, 196, 4, 10.5); g.fillStyle = fold; g.fillRect(x, y, w, h);
    });
    spot('cover', (x, y, w, h, X, Y) => { bar(c, x, y, w, h, '#5a1420'); rules(x, y, w, h, [[12, 5], [22, 2], [40, 3]]); for (const q of [-1, 1]) for (const s of [-1, 1]) acanthus(c, X + q * 58, Y + s * 98, 0.42, 'gold', { turn: Math.atan2(-q, s) + Math.PI }); shape(c, disc(X, Y, 54, 66), '#3a0c14', { line: 5, edge: 'gold' }); line(c, disc(X, Y, 54, 66), 'gold', 5, { proud: 1 }); man(c, 'king', X, Y + 44, 0.78, 'gold'); for (const s of [-1, 1]) star(c, X, Y + s * 96, 12, 8, 'pale', { long: 1 }); });
    spot('chart', (x, y, w, h, X, Y) => {      // a chart of the northern sky on old paper
      bar(c, x, y, w, h, '#e6d6b0'); line(c, box(x + 8, y + 8, w - 16, h - 16), '#8a5a2c', 2); shape(c, disc(X, Y, 150), '#15264c', { line: 4, edge: '#c98a2a' }); for (const r of [50, 100]) line(c, disc(X, Y, r), '#5c76a8', 1.2); for (let i = 0; i < 12; i++) line(c, `M ${X} ${Y} L ${X + Math.cos(i / 12 * TAU) * 150} ${Y + Math.sin(i / 12 * TAU) * 150}`, '#40588a', 1);
      for (let i = 0; i < 150; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 146; shape(c, disc(X + Math.cos(a) * r, Y + Math.sin(a) * r, 0.7 + R() * 1.1), '#e8ecf6'); } Object.values(SKY).forEach((s, i) => { const a = i / 12 * TAU * (i < 8 ? 1.5 : 3) + (i < 8 ? 0 : 0.4), r = i < 8 ? 108 : 46; constellation(c, s, X + Math.cos(a) * r, Y + Math.sin(a) * r, 60, 54, { k: 0.42, thick: 2.6, line: '#d9b15c', star: '#fff2c8', dim: '#f4e6c0' }); });
      for (const [a, b] of [[-168, -132], [168, -132], [-168, 132], [168, 132]]) star(c, X + a, Y + b, 18, 8, '#a3202a', { long: 1, proud: 0 });
    });
    spot('cushion', (x, y, w, h, X, Y) => { bar(c, x, y, w, h, '#182a5c'); rules(x, y, w, h, [[14, 6]]); star(c, X, Y, 52, 8, 'gold', { long: 1 }); line(c, disc(X, Y, 64), 'old', 4, { proud: 1 }); for (const q of [-1, 1]) for (const s of [-1, 1]) star(c, X + q * 66, Y + s * 66, 13, 8, 'pale', { long: 1 }); });
    spot('score', (x, y, w, h, X) => {      // Anderssen and Kieseritzky, London 1851
      const IMMORTAL = ['e4 e5', 'f4 ef4', 'Bc4 Qh4+', 'Kf1 b5', 'Bb5 Nf6', 'Nf3 Qh6', 'd3 Nh5', 'Nh4 Qg5', 'Nf5 c6', 'g4 Nf6', 'Rg1 cb5', 'h4 Qg6', 'h5 Qg5', 'Qf3 Ng8', 'Bf4 Qf6', 'Nc3 Bc5', 'Nd5 Qb2', 'Bd6 Bg1', 'e5 Qa1+', 'Ke2 Na6', 'Ng7+ Kd8', 'Qf6+ Nf6', 'Be7#'];
      bar(c, x, y, w, h, 'paper'); text(c, 'XII', X, y + 16, 15, 'rubric', { flat: 1 }); line(c, `M ${X} ${y + 28} L ${X} ${y + h - 10}`, '#b79a68', 1.2); 
      IMMORTAL.forEach((m, i) => { const g = c.g, long = m.length > 7; g.save(); g.translate(x + 7 + (i > 12 ? 60 : 0) + R(), y + 37 + (i % 13) * 11 + R()); g.rotate((R() - 0.5) * 0.05); g.transform(1, 0, -0.26, 1, 0, 0); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = '700 7px Cinzel'; g.fillStyle = '#8a5a3a'; g.fillText(String(i + 1), 0, 0); g.font = `600 ${long ? 10.5 : 12}px "Cormorant Garamond"`; g.fillStyle = '#1c2350'; g.fillText(m, 10, 0); g.restore(); }); });
    spot('calendar', (x, y, w, h, X, Y) => {      // the age of the moon: twenty-nine days and a half
      bar(c, x, y, w, h, 'cream'); shape(c, disc(X, Y, 148), 'night'); line(c, disc(X, Y, 144), 'gold', 8, { proud: 1 }); for (let i = 0; i < 29; i++) { const a = i / 29 * TAU - Math.PI / 2; text(c, String(i + 1), X + Math.cos(a) * 124, Y + Math.sin(a) * 124, 14, 'pale', { proud: 1, turn: a + Math.PI / 2 }); } line(c, disc(X, Y, 106), 'old', 4, { proud: 1 });
      shape(c, disc(X, Y, 100), 'deep'); for (let i = 0; i < 40; i++) { const a = R() * TAU, r = 50 + R() * 44; star(c, X + Math.cos(a) * r, Y + Math.sin(a) * r, 2.5 + R() * 4, 4, 'gold'); } shape(c, disc(X, Y, 44), 'pale', { proud: 1, line: 3, edge: 'old' }); for (const [a, b, r] of [[-14, -14, 11], [12, -6, 8], [-4, 16, 9], [20, 16, 5]]) shape(c, disc(X + a, Y + b, r), '#e0bd66');
    });
    spot('edges', (x, y, w, h) => { bar(c, x, y, w, h, '#d8c59a'); for (let i = 0; i < 60; i++) line(c, `M ${x} ${y + 1 + i * 1.5} L ${x + w} ${y + 1 + i * 1.5 + (R() - 0.5)}`, i % 3 ? '#c3ad7e' : '#a88e5e', 0.8); });
    spot('label', (x, y, w, h, X, Y) => { bar(c, x, y, w, h, 'gold', { proud: 1 }); line(c, box(x + 8, y + 8, w - 16, h - 16), 'k', 3); text(c, 'MIDNIGHT LIBRARY', X, Y + 2, 36, 'k', { space: 3, wide: w - 60 }); });
    return both('art', c);
  }

  function spines() {
    // [colour of the leather, of the label, lines of the title, year or volume, how it is dressed]
    const B = { wine: '#5a1420', red: '#7c1f22', navy: '#16285a', blue: '#25508a', green: '#174a33', moss: '#3f5128', calf: '#8a5628', tan: '#b07a40', brown: '#472613', black: '#1b1412', cream: '#d8c49a', plum: '#47204a', teal: '#1c5058', rust: '#94481c' };
    const L = [
      ['wine', 'black', ['PHILIDOR', 'ANALYSE'], '1749', 0], ['calf', 'red', ['DAMIANO'], '1512', 1], ['cream', 'red', ['LVCENA'], '1497', 2], ['green', 'red', ['GRECO'], '1625', 3], ['navy', 'red', ['RVY', 'LOPEZ'], '1561', 0], ['brown', 'green', ['STAVNTON', 'HANDBOOK'], '1847', 1], ['tan', 'black', ['CAXTON', 'GAME AND', 'PLAYE'], '1474', 2], ['teal', 'red', ['THROVGH THE LOOKING-GLASS'], '1871', 4],
      ['plum', 'black', ['VIDA', 'LVDVS'], '1527', 0], ['rust', 'navy', ['STAMMA', 'ALEPPO'], '1737', 3], ['black', 'red', ['PONZIANI'], '1769', 1], ['blue', 'brown', ['LOLLI'], '1763', 2], ['calf', 'navy', ['SALVIO'], '1604', 0], ['cream', 'green', ['COZIO'], 'II', 3], ['red', 'black', ['MORPHY', 'GAMES'], '1860', 1], ['navy', 'brown', ['ANDERSSEN'], '1852', 0],
      ['green', 'black', ['AL-ADLI', 'SHATRANJ'], '840', 3], ['brown', 'red', ['ALFONSO X', 'LIBRO DE', 'JVEGOS'], '1283', 2], ['wine', 'navy', ['CESSOLIS'], '1300', 1], ['blue', 'red', ['CAISSA'], '1763', 4], ['tan', 'green', ['FRANKLIN', 'MORALS', 'OF CHESS'], '1786', 0], ['black', 'green', ['TWISS'], '1787', 3], ['moss', 'red', ['SARRATT'], '1808', 1], ['rust', 'black', ['LEWIS'], '1831', 2],
      ['navy', 'red', ['BILGVER', 'HANDBVCH'], '1843', 0], ['calf', 'black', ['JAENISCH'], '1842', 3], ['plum', 'red', ['PETROFF'], '1824', 1], ['cream', 'navy', ['LA BOVR-', 'DONNAIS'], '1833', 2], ['green', 'brown', ['OPENINGS'], 'I', 0], ['green', 'brown', ['OPENINGS'], 'II', 0], ['wine', 'green', ['ENDINGS'], 'I', 0], ['wine', 'green', ['ENDINGS'], 'II', 0],
      ['navy', 'black', ['GALILEI', 'SIDEREVS', 'NVNCIVS'], '1610', 5], ['blue', 'black', ['KEPLER', 'HARMONICE', 'MVNDI'], '1619', 5], ['black', 'navy', ['COPERNICVS'], '1543', 5], ['plum', 'navy', ['PTOLEMY', 'ALMAGEST'], 'VII', 5], ['teal', 'navy', ['HEVELIVS'], '1690', 5], ['navy', 'red', ['BAYER', 'VRANO-', 'METRIA'], '1603', 5], ['calf', 'green', ['HOMER', 'ODYSSEY'], 'XXIV', 1], ['calf', 'green', ['HOMER', 'ILIAD'], 'XXIV', 1],
      ['red', 'navy', ['VIRGIL', 'AENEID'], 'XII', 0], ['brown', 'black', ['DANTE', 'COMMEDIA'], '1472', 2], ['green', 'red', ['A MIDSVMMER NIGHTS DREAM'], '1600', 4], ['wine', 'black', ['THE TEMPEST'], '1623', 4], ['tan', 'red', ['AESOP', 'FABLES'], 'I', 3], ['moss', 'brown', ['GRIMM', 'TALES'], '1812', 1], ['rust', 'green', ['PERRAVLT'], '1697', 2], ['blue', 'red', ['ANDERSEN', 'TALES'], '1837', 3],
      ['teal', 'red', ['THOVSAND', 'AND ONE', 'NIGHTS'], 'I', 5], ['teal', 'red', ['THOVSAND', 'AND ONE', 'NIGHTS'], 'II', 5], ['teal', 'red', ['THOVSAND', 'AND ONE', 'NIGHTS'], 'III', 5], ['rust', 'red', ['PANCHA-', 'TANTRA'], 'V', 3], ['red', 'green', ['FIRDAVSI', 'BOOK OF', 'KINGS'], '1010', 2], ['brown', 'navy', ['MARCO', 'POLO'], '1298', 0], ['cream', 'black', ['DON QVIXOTE'], 'I', 4], ['cream', 'black', ['DON QVIXOTE'], 'II', 4],
      ['navy', 'black', ['FROM THE EARTH TO THE MOON'], '1865', 4], ['green', 'navy', ['GVLLIVER'], '1726', 1], ['calf', 'red', ['CRVSOE'], '1719', 0], ['black', 'red', ['EVLER', 'THE', 'KNIGHT'], '1759', 3], ['plum', 'green', ['ATLAS', 'OF THE', 'STARS'], 'I', 5], ['moss', 'red', ['HERBAL'], '1597', 3], ['brown', 'red', ['A TO K'], 'I', 0], ['brown', 'red', ['L TO Z'], 'II', 0]];
    const w = 64, H = 512, c = pair(2048, 1024, 'k');
    L.forEach(([a, b, T, year, dress], i) => {
      const x = (i % 32) * w, y = (i >> 5) * H, X = x + w / 2, au = a === 'tan' ? '#5a2f10' : a === 'cream' ? 'old' : 'gold'; clip(c, x, y, w, H, () => {
        bar(c, x, y, w, H, B[a]); const rule = (Y, t, o) => bar(c, x, Y, w, t, au, Object.assign({ proud: 1 }, o)), men = ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king'], m = men[(i * 5 + 2) % 6];
        const orn = (Y, k, s) => { if (k === 0) star(c, X, Y, 17 * s, 8, au, { long: 1 }); else if (k === 1) { c.save(); c.at(X, Y + 22 * s, 0.42 * s, 0.42 * s); man(c, m, 0, 0, 1, au, { vein: null }); c.restore(); } else if (k === 2) { for (let j = 0; j < 4; j++) { c.save(); c.at(X, Y, 0.21 * s, 0.21 * s, j * Math.PI / 2 + Math.PI / 4); acanthus(c, 0, -8, 1, au, { vein: null }); c.restore(); } shape(c, disc(X, Y, 4.5 * s), au, { proud: 1 }); } else if (k === 3) { shape(c, disc(X, Y, 16 * s), au, { proud: 1 }); shape(c, disc(X + 6 * s, Y - 4 * s, 13 * s), B[a]); star(c, X + 9 * s, Y - 3 * s, 6 * s, 5, au); } else flower(c, X, Y, 17 * s, au, B[b], 6); };
        const bandAt = (Y) => { bar(c, x, Y - 6, w, 12, B[a], { proud: 1 }); c.g.fillStyle = 'rgba(255,240,210,0.13)'; c.g.fillRect(x, Y - 5, w, 4); c.g.fillStyle = 'rgba(0,0,0,0.25)'; c.g.fillRect(x, Y + 3, w, 4); for (const q of [-11, 9]) rule(Y + q, 2.2); };
        rule(y + 8, 3); rule(y + 14, 1.5); rule(y + H - 11, 3); rule(y + H - 17, 1.5);
        if (dress === 4) {      // the title runs up the back
          const t = T[0]; bar(c, x + 9, y + 74, w - 18, 316, B[b]); for (const q of [74, 387]) rule(y + q, 3); for (const q of [9, w - 12]) bar(c, x + q, y + 74, 3, 316, au, { proud: 1 }); const cut = t.length > 14 ? t.lastIndexOf(' ', Math.ceil(t.length / 2) + 3) : -1, two = cut > 0 ? [t.slice(0, cut), t.slice(cut + 1)] : [t];
          two.forEach((s, j) => text(c, s, X + (two.length > 1 ? (j ? -10 : 10) : 1), y + 232, two.length > 1 ? 19 : 27, 'pale', { proud: 1, turn: Math.PI / 2, wide: 290, space: 1 })); orn(y + 46, i % 3 ? 0 : 1, 1); orn(y + 430, i % 2 ? 3 : 2, 1.05); text(c, year, X, y + 474, 14, au, { proud: 1, wide: 52 }); return;
        }
        const five = dress === 0 || dress === 5, Bn = five ? [84, 164, 244, 324, 404] : dress === 1 ? [112, 224, 336, 432] : dress === 2 ? [70, 190, 310, 430] : [96, 208, 368]; for (const q of Bn) bandAt(y + q);
        const t0 = five ? 84 : dress === 1 ? 112 : dress === 2 ? 70 : 96, t1 = five ? 164 : dress === 1 ? 224 : dress === 2 ? 190 : 208, mid = y + (t0 + t1) / 2, tall = t1 - t0 - 26; bar(c, x, y + t0 + 13, w, tall, B[b]); const s = Math.min(16, tall / T.length * 0.74), step = Math.min(19, tall / T.length);
        T.forEach((l, j) => text(c, l, X, mid + (j - (T.length - 1) / 2) * step + 1, s, 'pale', { proud: 1, wide: 55 }));
        const cells = [0, ...Bn, H]; cells.slice(0, -1).forEach((q, j) => { const e = cells[j + 1], Y = y + (q + e) / 2 + (j === 0 ? 5 : j === cells.length - 2 ? -6 : 0), size = Math.min(1.15, (e - q) / 74); if (q === t0) return; if (j === cells.length - 2) { text(c, year, X, Y, 15, au, { proud: 1, wide: 52 }); return; } orn(Y, dress === 5 ? (j % 2 ? 3 : 0) : (i + (dress === 3 ? j : 0)) % 5, size); if (e - q > 100) for (const v of [-1, 1]) star(c, X, Y + v * 38, 5, 4, au); });
        // rubbed edges and the shade of the round back
      });
      const g = c.g.createLinearGradient(x, 0, x + w, 0); for (const [t, k] of [[0, 0.62], [0.14, 0.22], [0.42, 0], [0.62, 0], [0.88, 0.2], [1, 0.62]]) g.addColorStop(t, `rgba(0,0,0,${k})`); c.g.fillStyle = g; c.g.fillRect(x, y, w, H);
    });
    return both('spines', c);
  }

  function carpet() {
    const W1 = 4096, H = 512, c = pair(W1, H, 'night'), names = Object.keys(SKY), cell = W1 / 12;      // top: the outer edge
    for (const [y, h, col] of [[0, 14, 'gold'], [14, 50, '#6a1a22'], [64, 8, 'gold'], [72, 10, 'deep'], [H - 60, 8, 'gold'], [H - 52, 40, '#6a1a22'], [H - 12, 12, 'gold']]) bar(c, 0, y, W1, h, col, col === 'gold' ? { proud: 1 } : {});
    for (let i = 0; i < 64; i++) { const x = i * 64; star(c, x + 32, 39, 17, 8, 'pale', { long: 1 }); shape(c, disc(x, 39, 5), 'gold', { proud: 1 }); for (const q of [-1, 1]) brush(c, [[x + 32 + q * 9, 39], [x + 32 + q * 17, 27], [x + 32 + q * 26, 39]], 'old', [2, 5, 2], { proud: 1 }); star(c, x + 32, H - 32, 11, 8, 'pale', { long: 1 }); shape(c, disc(x, H - 32, 3.6), 'gold', { proud: 1 }); }
    for (let i = 0; i < 1100; i++) { const x = R() * W1, y = 88 + R() * (H - 156), r = 0.8 + R() * R() * 3.2; if (r > 2.6) star(c, x, y, r * 1.9, 4, '#c9d2ea', { proud: 0 }); else shape(c, disc(x, y, r), '#8ea0cc'); }
    { const p = []; for (let i = 0; i <= 256; i++) p.push([i * 16, 262 + Math.sin(i * 16 / W1 * TAU) * 58]); for (let i = 0; i < 256; i += 2) line(c, [p[i], p[i + 1]], '#7f6a3c', 3.2, { flush: 1 }); }
    names.forEach((n, i) => {
      const X = (i + 0.5) * cell; constellation(c, SKY[n], X, 236, 226, 214, { k: 1.12, thick: 3 }); text(c, n, X, 402, 30, 'gold', { proud: 1, space: 5 });
      // the moon grows and wanes between them
      const x = i * cell, y = 250, r = 23, f = i % 12, k = Math.cos(f / 6 * Math.PI) * r, lit = f <= 6; for (const o of i === 0 ? [0, W1] : [0]) { line(c, disc(x + o, y, r + 9), 'old', 3, { proud: 1 }); shape(c, disc(x + o, y, r), '#233766'); if (f) { const p = new Path2D(); p.arc(x + o, y, r, lit ? -Math.PI / 2 : Math.PI / 2, lit ? Math.PI / 2 : Math.PI * 1.5); p.ellipse(x + o, y, Math.abs(k), r, 0, lit ? Math.PI / 2 : Math.PI * 1.5, lit ? -Math.PI / 2 : Math.PI / 2, (k > 0) === lit); shape(c, p, 'pale', { proud: 1 }); } for (const q of [-1, 1]) for (const [d, s] of [[62, 9], [86, 5.5]]) star(c, x + o, y + q * d, s, 8, 'gold', { long: 1 }); }
    });
    return both('carpet', c);
  }

  function table() {      // x to the right, y toward the players; the leather's edge at 8.35, the frame out to the table's
    const N = 1024, U = N / TABLE.reach, c = pair(N, N, 'w'), H = TABLE.half, sq = (r) => box(-r * U, -r * U, 2 * r * U, 2 * r * U), ring = (r, col, w, o) => line(c, sq(r), col, w * U, o);
    shape(c, sq(H), 'x'); shape(c, sq(9.18), 'w'); ring(9.18, 'o', 0.05, { proud: 1 }); shape(c, sq(8.52), 'x'); ring(8.52, 'o', 0.06, { proud: 1 }); shape(c, sq(8.35), 'g');
    // cross-banding: short pieces of wood at right angles to the edge
    for (let i = 0; i < 44; i++) for (const [a, b] of [[H, 9.18]]) { const u = i * 0.23 * U; line(c, `M ${u} ${a * U} L ${u} ${b * U}`, 'k', 0.8); line(c, `M ${a * U} ${u} L ${b * U} ${u}`, 'k', 0.8); } line(c, `M ${8.52 * U} ${8.52 * U} L ${H * U} ${H * U}`, 'k', 1);
    // tooling: a roll of palmettes between double lines
    for (const [r, w] of [[8.12, 0.045], [8.02, 0.02], [7.16, 0.02], [7.06, 0.045]]) ring(r, 'gold', w, {}); const m = 0.62, n = 11; for (let i = 0; i < n; i++) for (const s of [0, 1]) { const u = (i + 0.5) * m * U, v = 7.86 * U; c.save(); if (s) c.at(v, u, 1, 1, Math.PI / 2 * 3); else c.at(u, v, 1, 1); acanthus(c, 0, 0, 0.46, 'gold', { flat: 1, vein: 'g' }); for (const q of [-1, 1]) line(c, [[q * 6, 2], [q * 24, -8], [q * 30, -30], [q * 20, -40], [q * 14, -30]], 'gold', 3); c.restore(); shape(c, s ? disc(v - 0.12 * U, i * m * U, 4) : disc(i * m * U, v - 0.12 * U, 4), 'gold'); }
    { const X = 7.59 * U; shape(c, box(X - 0.46 * U, X - 0.46 * U, 0.92 * U, 0.92 * U), 'g'); for (const r of [0.42, 0.36]) line(c, box(X - r * U, X - r * U, 2 * r * U, 2 * r * U), 'gold', 2, {}); star(c, X, X, 0.30 * U, 8, 'gold', { long: 1, proud: 0 }); }
    // a rosette in each corner of the band round the board, a star before the middle of each side
    { const X = 6.59 * U; for (let i = 0; i < 8; i++) { c.save(); c.at(X, X, 0.40, 0.40, i / 8 * TAU); acanthus(c, 0, -4, i % 2 ? 0.86 : 1.02, 'gold', { flat: 1, vein: 'g' }); c.restore(); } shape(c, disc(X, X, 7), 'g', { line: 2, edge: 'gold' }); for (const s of [0, 1]) for (const d of [5.55, 4.95]) { const q = [d * U, 6.59 * U]; if (s) q.reverse(); star(c, q[0], q[1], (d > 5 ? 0.15 : 0.10) * U, 4, 'gold', { proud: 0 }); } }
    for (const [x, y] of [[0, 6.62], [6.62, 0]]) star(c, x * U, y * U, 0.26 * U, 8, 'gold', { long: 1, proud: 0 }); ring(6.12, 'gold', 0.05, {}); ring(6.0, 'gold', 0.02, {}); ring(5.4, 'gold', 0.03, {});
    return both('table', c);
  }

  function stain() {
    const [a, g] = canvas(STAIN.w, STAIN.h), [b, m] = canvas(STAIN.w, STAIN.h), K = STAIN.k, X = (x) => (x - GLASS.x) * K, Y = (y) => STAIN.h - 8 - (y - GLASS.y) * K;
    g.fillStyle = '#000'; g.fillRect(0, 0, STAIN.w, STAIN.h); m.fillStyle = '#fff'; m.fillRect(0, 0, STAIN.w, STAIN.h);
    const HUE = { ruby: '#c8182a', blue: '#1f49c8', sky: '#4f8fe0', gold: '#f2b63a', amber: '#d97a1c', green: '#1f9a56', violet: '#7a35b0', pearl: '#dfe9ea', rose: '#d85a7a' };
    // a pane: its light, how much one sees through it (0..1), a lead round it
    const pane = (p, hue, see, lead) => { const q = p instanceof Path2D ? p : new Path2D(p); g.fillStyle = HUE[hue] || hue; g.fill(q); m.fillStyle = `rgb(${see * 255 | 0},0,0)`; m.fill(q); if (lead !== 0) cut(q, lead || 3); };
    const cut = (q, w) => { for (const [k, c] of [[g, '#000'], [m, '#000']]) { k.strokeStyle = c; k.lineWidth = w; k.stroke(q); } };
    const poly = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](X(x), Y(y))); p.closePath(); return p; }, inside = (q, fn) => { for (const k of [g, m]) { k.save(); k.clip(q); } fn(); for (const k of [g, m]) k.restore(); };
    const figure = (kind, x, y, s, hue) => { const p = new Path2D(); p.addPath(new Path2D(MEN[kind]), new DOMMatrix([s, 0, 0, s, x, y])); pane(p, hue, 0.12, 2.2); };
    const starOf = (x, y, r, n) => { const p = new Path2D(); for (let i = 0; i < n * 2; i++) { const t = -Math.PI / 2 + i / n * Math.PI, k = i % 2 ? r * 0.4 : r; p[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * k, y + Math.sin(t) * k); } p.closePath(); return p; };
    const men = { 0: 'king', '-3': 'queen', 3: 'bishop', '-5.45': 'rook', 5.45: 'knight' }, ground = { 0: 'ruby', '-3': 'blue', 3: 'blue', '-5.45': 'ruby', 5.45: 'ruby' };
    for (const o of OPEN) {
      const q = poly(o.pts); inside(q, () => {
        if (o.kind === 'light') {
          const [cx, spring] = o.at, w = o.w / 2, x0 = X(cx - w), x1 = X(cx + w), bw = 0.30 * K, top = Y(spring + 0.05), foot = Y(GLASS.y);
          // clear quarries, a breath of green in them, a star in yellow stain on every other one
          pane(box(x0, 0, x1 - x0, STAIN.h), '#0a1012', 0.93, 0); const dx = 0.60 * K, dy = 0.92 * K; for (let j = -1; j < 14; j++) for (let i = 0; i < 6; i++) { const u = X(cx) + (i - 2.5) * dx, v = foot - (j + 0.5) * dy; if (v < top - 30) continue; if ((i + j) % 2) { const p = starOf(u + dx / 2 * 0, v, 4.6, 4); g.fillStyle = 'rgba(200,150,50,0.55)'; g.fill(p); } }
          for (const s of [-1, 1]) for (let i = -14; i < 26; i++) cut(new Path2D(`M ${X(cx) + (i - 5) * dx} ${foot} l ${s * 24 * dx / 2} ${-24 * dy / 2}`), 2.1);
          // a border of small coloured pieces up both sides
          const hues = ['ruby', 'gold', 'blue', 'gold']; for (const e of [x0, x1 - bw]) for (let y = foot, i = 0; y > top - 40; y -= 0.44 * K, i++) pane(box(e, y - 0.44 * K, bw, 0.44 * K), hues[i % 4], 0.30, 2.2);
          // a shield with a crown of stars, low in the light
          { const u = X(cx), v = Y(3.0), s = 0.92 * K, p = new Path2D(`M ${u - s * 0.62} ${v - s * 0.72} L ${u + s * 0.62} ${v - s * 0.72} L ${u + s * 0.62} ${v + s * 0.10} C ${u + s * 0.60} ${v + s * 0.55} ${u + s * 0.22} ${v + s * 0.80} ${u} ${v + s * 0.95} C ${u - s * 0.22} ${v + s * 0.80} ${u - s * 0.60} ${v + s * 0.55} ${u - s * 0.62} ${v + s * 0.10} Z`); pane(p, o.n % 2 ? 'blue' : 'ruby', 0.22, 4); inside(p, () => { if (o.n === 2) { for (let i = 0; i < 25; i++) if ((i % 5 + (i / 5 | 0)) % 2) pane(box(u - s * 0.62 + (i % 5) * s * 0.248, v - s * 0.72 + (i / 5 | 0) * s * 0.36, s * 0.248, s * 0.36), 'gold', 0.15, 1.4); } else if (o.n % 2) for (const [e, f] of [[-0.3, -0.36], [0.3, -0.36], [0, 0.28]]) pane(starOf(u + e * s, v + f * s, s * 0.24, 8), 'gold', 0.12, 1.4); else { pane(box(u - s * 0.7, v - s * 0.16, s * 1.4, s * 0.34), 'gold', 0.15, 2); figure('pawn', u, v - s * 0.20, s / 220, 'pearl'); figure('pawn', u, v + s * 0.70, s / 220, 'pearl'); } }); }
          // the head: a canopy of blue with stars over a band of gold
          pane(box(x0, 0, x1 - x0, top), 'blue', 0.34, 3); pane(box(x0, top - 6, x1 - x0, 0.26 * K), 'gold', 0.2, 3); for (const [e, f, r] of [[0, 1.05, 11], [-0.62, 0.55, 8], [0.62, 0.55, 8], [0, 0.45, 6]]) pane(starOf(X(cx + e), Y(spring + f), r, 8), 'gold', 0.12, 1.2);
        } else if (o.kind === 'foil') {
          const [x, y] = o.at, r = o.r * K, u = X(x), v = Y(y); pane(box(u - r - 4, v - r - 4, 2 * r + 8, 2 * r + 8), ground[x] === 'ruby' ? 'blue' : 'ruby', 0.28, 0); for (let i = 0; i < o.foils; i++) { const t = -Math.PI / 2 + (i + 0) / o.foils * TAU; cut(new Path2D(`M ${u} ${v} L ${u + Math.cos(t + Math.PI / o.foils) * r * 1.1} ${v + Math.sin(t + Math.PI / o.foils) * r * 1.1}`), 2.4); pane(disc(u + Math.cos(t) * r * 0.79, v + Math.sin(t) * r * 0.79, r * 0.13), 'gold', 0.12, 1.6); }
          pane(disc(u, v, r * 0.63), 'gold', 0.15, 3); pane(disc(u, v, r * 0.55), ground[x], 0.20, 2.4); figure(men[x], u + (men[x] === 'knight' ? r * 0.04 : 0), v + r * 0.40, r * 0.80 / 100, 'pearl');
        } else { const u = X(o.at[0]), v = Y(o.at[1]), r = o.r * K; pane(box(u - r, v - r, 2 * r, 2 * r), 'green', 0.3, 0); pane(starOf(u, v, r * 0.8, 6), 'gold', 0.12, 1.6); }
      });
    }
    { // the rose: a knight in the middle, eight petals with the men of the first rank, a ring of squares light and dark
      const [u, v, r] = STAIN.rose, at = (t, k) => [u + Math.cos(t) * r * k, v + Math.sin(t) * r * k], sector = (t0, t1, k0, k1) => { const p = new Path2D(); p.arc(u, v, r * k1, t0, t1); p.arc(u, v, r * k0, t1, t0, true); p.closePath(); return p; }; pane(disc(u, v, r * 1.02), 'blue', 0.25, 0);
      for (let i = 0; i < 64; i++) for (const k of [0, 1]) pane(sector(i / 64 * TAU, (i + 1) / 64 * TAU, 0.90 + k * 0.05, 0.95 + k * 0.05), (i + k) % 2 ? 'pearl' : '#101830', (i + k) % 2 ? 0.15 : 0.05, 1.6); for (let i = 0; i < 16; i++) { const [x, y] = at((i + 0.5) / 16 * TAU, 0.80); pane(sector(i / 16 * TAU, (i + 1) / 16 * TAU, 0.70, 0.90), i % 2 ? 'violet' : 'blue', 0.28, 3.4); pane(disc(x, y, r * 0.066), i % 2 ? 'gold' : 'green', 0.16, 2.6); pane(starOf(x, y, r * 0.044, 6), i % 2 ? 'ruby' : 'pearl', 0.1, 1.2); }
      ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'].forEach((k, i) => { const t = -Math.PI / 2 + (i - 4) / 8 * TAU, [x, y] = at(t, 0.48), p = new Path2D(); const e = [at(t - 0.20, 0.30), at(t - 0.36, 0.56), at(t, 0.70), at(t + 0.36, 0.56), at(t + 0.20, 0.30)]; p.moveTo(...e[0]); p.quadraticCurveTo(...at(t - 0.42, 0.42), ...e[1]); p.quadraticCurveTo(...at(t - 0.30, 0.70), ...e[2]); p.quadraticCurveTo(...at(t + 0.30, 0.70), ...e[3]); p.quadraticCurveTo(...at(t + 0.42, 0.42), ...e[4]); p.closePath(); pane(p, i % 2 ? 'green' : 'ruby', 0.2, 4); figure(k, x, y + r * 0.115, r / 460, 'gold'); });
      pane(disc(u, v, r * 0.285), 'gold', 0.12, 4); pane(disc(u, v, r * 0.245), 'blue', 0.16, 3); figure('knight', u + r * 0.02, v + r * 0.175, r / 285, 'pearl');
    }
    { // lamp glass: brightest where the flame stands behind it
      const { bulb, shade, amber } = STAIN.lamps, round = ([x, y, w, h], list) => { const q = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w * 0.62); list.forEach(([t, k]) => q.addColorStop(t, k)); g.fillStyle = q; g.fillRect(x, y, w, h); };
      round(bulb, [[0, '#fff3cf'], [0.45, '#f8d48c'], [1, '#c98a3c']]); round(amber, [[0, '#ffd27a'], [0.5, '#e8922c'], [1, '#8a3f0e']]);
      const [x, y, w, h] = shade, q = g.createLinearGradient(0, y, 0, y + h); for (const [t, k] of [[0, '#0b3a22'], [0.35, '#12683a'], [0.72, '#2f9a55'], [0.92, '#9ad07a'], [1, '#d8e8a0']]) q.addColorStop(t, k); g.fillStyle = q; g.fillRect(x, y, w, h); const e = g.createLinearGradient(x, 0, x + w, 0); for (const [t, k] of [[0, 0.45], [0.2, 0.05], [0.5, 0], [0.8, 0.05], [1, 0.45]]) e.addColorStop(t, `rgba(2,20,10,${k})`); g.fillStyle = e; g.fillRect(x, y, w, h);
    }
    return { stain: a, 'stain-m': b };
  }

  function globe() {
    const W1 = 1024, H = 512, c = pair(W1, H, '#2b4a63'), X = (l) => (l + 180) / 360 * W1, Y = (l) => (90 - l) / 180 * H, land = (p, col, o) => { const q = p.map(([a, b]) => [X(a), Y(b)]); shape(c, q, col || '#dcbf86', Object.assign({ line: 2, edge: '#6b3f1c', proud: 1 }, o)); };
    for (let i = 0; i < 260; i++) { const x = R() * W1, y = R() * H, l = 6 + R() * 16; line(c, `M ${x} ${y} q ${l / 4} -2.2 ${l / 2} 0 t ${l / 2} 0`, '#3f6480', 1.1, { flush: 1 }); }
    for (let l = -180; l < 180; l += 15) line(c, `M ${X(l)} 0 L ${X(l)} ${H}`, '#6f8a92', l % 90 ? 0.8 : 1.6, { flush: 1 }); for (let l = -75; l < 90; l += 15) line(c, `M 0 ${Y(l)} L ${W1} ${Y(l)}`, '#6f8a92', l ? 0.8 : 2, { flush: 1 }); { const p = []; for (let i = 0; i <= 64; i++) p.push([i * 16, Y(23.4 * Math.sin(i / 64 * TAU))]); line(c, p, '#c98a2a', 2, { flush: 1 }); }
    const A = '#dcbf86', B = '#cfa766', D = '#e4cd9c';
    land([[-9, 37], [-9, 43], [-2, 43], [-1, 46], [-4, 48], [1, 50], [4, 52], [8, 54], [8, 57], [10, 57], [11, 54], [14, 54], [19, 54], [21, 57], [24, 59], [30, 60], [23, 60], [21, 62], [25, 65], [22, 66], [17, 61], [18, 59], [14, 55], [11, 59], [5, 59], [5, 62], [13, 67], [20, 70], [28, 71], [40, 67], [33, 66], [38, 64], [44, 66], [46, 68], [55, 69], [60, 69], [68, 73], [73, 71], [80, 73], [87, 75], [104, 78], [113, 74], [130, 71], [140, 73], [160, 70], [170, 69], [180, 69], [180, 65], [172, 60], [163, 60], [162, 56], [157, 51], [156, 57], [160, 61], [155, 59], [143, 59], [135, 55], [141, 52], [140, 47], [135, 43], [130, 42], [127, 39], [129, 36], [126, 34], [125, 39], [121, 40], [118, 39], [122, 37], [119, 35], [122, 31], [120, 27], [116, 23], [110, 21], [108, 21], [106, 18], [109, 13], [107, 10], [105, 9], [103, 11], [100, 13], [100, 8], [103, 4], [104, 1], [101, 3], [98, 8], [98, 16], [94, 16], [91, 22], [87, 21], [80, 15], [80, 10], [77, 8], [73, 17], [72, 21], [67, 25], [57, 26], [51, 28], [48, 30], [52, 24], [56, 26], [60, 22], [55, 17], [45, 13], [43, 14], [39, 21], [35, 28], [34, 31], [36, 36], [30, 36], [27, 37], [26, 40], [29, 41], [36, 42], [41, 41], [37, 45], [39, 47], [33, 46], [30, 45], [28, 42], [24, 40], [23, 36], [19, 41], [13, 45], [13, 43], [18, 40], [16, 38], [12, 42], [9, 44], [3, 43], [0, 40], [-2, 37], [-6, 36]], D);
    shape(c, [[50, 46], [54, 46], [54, 38], [50, 38], [49, 42]].map(([a, b]) => [X(a), Y(b)]), '#2b4a63', { line: 1.4, edge: '#6b3f1c' });
    land([[-17, 15], [-16, 20], [-13, 27], [-10, 31], [-6, 35], [-2, 35], [3, 37], [10, 37], [11, 34], [15, 32], [20, 31], [23, 33], [29, 31], [33, 31], [35, 27], [37, 21], [40, 15], [43, 11], [51, 12], [49, 6], [44, 0], [40, -4], [39, -9], [41, -15], [36, -19], [35, -24], [33, -28], [29, -33], [24, -34], [19, -34], [16, -28], [14, -22], [12, -17], [13, -10], [9, -1], [9, 4], [4, 6], [-3, 5], [-8, 4], [-13, 9]], B); land([[44, -16], [49, -12], [50, -16], [47, -25], [44, -24]], B);
    land([[-168, 66], [-156, 71], [-140, 70], [-128, 70], [-110, 68], [-95, 72], [-82, 69], [-87, 64], [-94, 60], [-92, 57], [-82, 55], [-80, 51], [-78, 57], [-77, 62], [-70, 60], [-64, 59], [-56, 53], [-60, 50], [-66, 50], [-61, 46], [-67, 45], [-70, 42], [-74, 40], [-76, 35], [-81, 31], [-80, 26], [-82, 29], [-90, 30], [-97, 27], [-97, 21], [-94, 18], [-90, 21], [-87, 21], [-88, 16], [-83, 15], [-83, 10], [-78, 8], [-83, 8], [-86, 12], [-95, 16], [-105, 20], [-110, 26], [-113, 31], [-110, 23], [-115, 29], [-117, 33], [-121, 35], [-124, 40], [-124, 47], [-130, 54], [-138, 59], [-150, 60], [-158, 56], [-164, 55], [-158, 59], [-166, 61], [-162, 64]], A);
    land([[-77, 8], [-72, 12], [-62, 10], [-52, 5], [-50, 0], [-40, -3], [-35, -7], [-39, -15], [-41, -22], [-48, -26], [-53, -33], [-58, -35], [-57, -38], [-62, -39], [-65, -45], [-69, -51], [-68, -55], [-74, -52], [-74, -42], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 1]], B); land([[114, -22], [122, -18], [130, -12], [136, -12], [140, -17], [142, -11], [146, -19], [153, -26], [150, -37], [144, -39], [138, -34], [131, -32], [123, -34], [115, -34]], D);
    for (const p of [[[-45, 60], [-53, 66], [-55, 70], [-68, 76], [-60, 82], [-35, 83], [-18, 80], [-22, 72], [-32, 68], [-42, 62]], [[-80, 73], [-66, 66], [-64, 62], [-75, 64], [-88, 70]], [[-118, 72], [-105, 73], [-102, 69], [-116, 69]], [[-90, 77], [-65, 82], [-90, 82]], [[-5, 50], [1, 51], [0, 53], [-2, 56], [-3, 58], [-6, 58], [-5, 55], [-3, 54], [-5, 52]], [[-10, 52], [-6, 52], [-6, 55], [-9, 54]], [[-24, 65], [-14, 64], [-15, 66], [-22, 66]], [[131, -1], [141, -3], [150, -10], [143, -9], [138, -8], [133, -4]], [[173, -35], [178, -38], [175, -41], [172, -40]], [[167, -46], [173, -41], [171, -46]], [[109, 1], [117, 7], [118, 1], [114, -4], [110, -3]], [[95, 5], [104, -2], [106, -6], [101, -2]], [[106, -6], [114, -8], [106, -8]], [[119, -5], [120, 1], [125, 1], [121, -2], [123, -5]], [[120, 18], [122, 18], [126, 7], [122, 7]], [[130, 32], [136, 34], [140, 36], [142, 40], [145, 44], [141, 45], [140, 40], [136, 36]], [[80, 9], [82, 7], [80, 6]], [[-85, 22], [-78, 23], [-74, 20], [-78, 20]], [[-74, 19], [-69, 19], [-71, 18]], [[145, -41], [148, -41], [147, -43]]]) land(p, A);
    { const p = [[-180, -90], [-180, -76]]; for (let l = -170; l <= 180; l += 14) p.push([l, -69 - 6 * Math.abs(Math.sin(l / 31)) - (l < -30 && l > -80 ? -4 : 0)]); p.push([180, -90]); land(p, D); }
    const t = (s, l, b, size, col, turn) => text(c, s, X(l), Y(b), size, col || '#d9c08a', { flat: 1, space: 2, turn: turn || 0 }); t('OCEANVS', -38, 32, 13); t('ATLANTICVS', -36, 24, 13); t('MARE', -140, 6, 16); t('PACIFICVM', -138, -4, 16); t('OCEANVS', 78, -14, 13); t('INDICVS', 79, -22, 13); t('AFRICA', 21, 6, 15, '#6b3f1c'); t('EVROPA', 24, 51, 10, '#6b3f1c'); t('ASIA', 92, 50, 20, '#6b3f1c'); t('AMERICA', -102, 46, 14, '#6b3f1c'); t('AVSTRALIA', 134, -25, 10, '#6b3f1c');
    { const x = X(-118), y = Y(-38); for (let i = 0; i < 16; i++) line(c, `M ${x} ${y} L ${x + Math.cos(i / 16 * TAU) * 150} ${y + Math.sin(i / 16 * TAU) * 150}`, '#7f8f86', 0.8, { flush: 1 }); shape(c, disc(x, y, 30), '#e4cd9c', { line: 2, edge: '#c98a2a' }); star(c, x, y, 28, 8, '#a3202a', { long: 1 }); star(c, x, y, 13, 4, '#d9a83c'); }
    const ship = (l, b, s) => { c.save(); c.at(X(l), Y(b), s); shape(c, [[-20, 0, 1], [-14, 12], [14, 12], [22, -4, 1]], '#6b3f1c', { line: 1 }); for (const [a, h] of [[-9, 26], [5, 32]]) { line(c, `M ${a} 0 L ${a} ${-h}`, '#3a2010', 2); shape(c, [[a - 1, -h, 1], [a + 14, -h * 0.55], [a - 1, -5, 1]], '#efe3c6', { line: 1, edge: '#6b3f1c' }); } c.restore(); }; ship(-28, -18, 0.9); ship(150, 22, 0.8); ship(66, -38, 0.8);
    return both('globe', c);
  }
  return { art, spines, carpet, table, stain, globe }[name]();
}
if (require.main === module) run(process.argv[2], draw, process.argv.slice(3).length ? process.argv.slice(3) : ['art', 'spines', 'carpet', 'table', 'stain', 'globe'], [BANDS, SPOTS, VERSE, TABLE, STAIN, W.GLASS, W.openings(), ornaments], ['700 40px Cinzel', '600 40px "Cormorant Garamond"']);
module.exports = { BANDS, SPOTS, VERSE, TABLE, STAIN };
