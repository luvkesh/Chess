'use strict';
// Draws the pictures of the palace on the Grand Canal:   node rooms/venice/pictures.js OUT [names...]
//   panes   the lit and the dark windows of the palaces outside, eight side by side (far.py)
//   art     the running borders (BANDS) and the single pictures (SPOTS): gilding on white stucco, damask, doors
//   table   a quarter of the table's top: stones and gilt bronze let into dark red marble
//   floor   the floor's pattern: red and white marble, small black stones where they meet
// Flat colours stand for gold and for stones: surfaces.py puts the real ones in their place.
const { run } = require('../../pen.js');
const { BANDS, ornaments } = require('../../ornaments.js');
const SPOTS = { damask: [0, 912, 512, 640], velvet: [512, 912, 384, 480], panel: [896, 912, 512, 384], door: [1408, 912, 320, 640], lion: [1728, 912, 320, 320], shell: [1728, 1232, 320, 320], rose: [512, 1392, 384, 384], pilaster: [896, 1296, 128, 752], strap: [1024, 1296, 384, 256], etched: [1024, 1552, 384, 496], keys: [0, 1552, 512, 128], music: [0, 1680, 256, 368], sheet: [256, 1680, 256, 368], cards: [512, 1776, 384, 272], lid: [1408, 1552, 640, 496] };
const TABLE = { reach: 12.8, c: 5.0, r: 5.5 };      // units its picture reaches; its four round leaves: their middles at (c, c), their radius

function draw(pen, name, BANDS, SPOTS, TABLE, ornaments) {
  const C = { gold: '#e3b34a', pale: '#f4d98c', old: '#c98a2a', k: '#7a4a12', cream: '#f0e6d2', shade: '#d8c8aa', teal: '#0f5058', deep: '#0a3a43', sea: '#1d7078', light: '#3a959a', red: '#8e1420', dark: '#650c17', rose: '#b52a34', navy: '#15234e', black: '#17110f',
    p: '#5a1a22', w: '#f3ead6', v: '#b9a9b4', g: '#1f4a35', y: '#d9a441', b: '#1f3f78', m: '#b5746a', o: '#ffcc33', n: '#0f0b09' };      // the second row: stones, and gilt bronze (o)
  const P = pen(C, 11), { R, TAU, pair, shape, line, brush, disc, box, bar } = P, { acanthus, flower, rocaille, silk, bands } = ornaments(P);
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const both = (n, c) => ({ [n]: c.a, [n + '-m']: c.b });
  // the winged lion of Saint Mark with his paw on the open book, about 300 wide, its middle at (x, y)
  function lion(c, x, y, s, col, dk, page) {
    c.save(); c.at(x, y, s); const F = (d, o) => shape(c, d, col, Object.assign({ proud: 1, line: 2.5, edge: dk }, o)), B = (p, w) => brush(c, p, col, w, { proud: 1, line: 2, edge: dk });
    for (const [a, b, d, e, w] of [[-14, -20, 74, -128, 25], [-6, -14, 102, -116, 24], [4, -8, 122, -98, 23], [12, 0, 134, -76, 22], [18, 8, 138, -52, 20], [22, 16, 132, -28, 18]]) B([[a, b], [(a + d) / 2 - 16, (b + e) / 2 - 22], [d, e]], [12, w, 5]);      // the wing
    B([[104, 36], [140, 26], [150, -6], [136, -24], [142, -44]], [13, 10, 8, 7, 14]); B([[92, 46], [104, 84], [88, 104], [96, 128], [118, 130]], [42, 30, 17, 14, 12]); B([[70, 50], [66, 88], [50, 106], [54, 128], [76, 130]], [38, 28, 16, 14, 12]);
    F([[-58, 6], [-20, -12], [40, -4], [92, 4], [116, 30], [104, 62], [56, 66], [6, 70], [-40, 76], [-70, 52]]); B([[-34, 52], [-38, 92], [-34, 126], [-54, 130]], [34, 21, 15, 12]); B([[-60, 44], [-96, 62], [-112, 78], [-122, 76]], [30, 21, 16, 14]);
    for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, X = -74 + Math.cos(a) * 34, Y = -26 + Math.sin(a) * 38; B([[-74 + Math.cos(a) * 14, -26 + Math.sin(a) * 16], [X + Math.cos(a + 0.6) * 8, Y + Math.sin(a + 0.6) * 8], [X + Math.cos(a) * 14, Y + Math.sin(a) * 14]], [16, 15, 4]); }
    F([[-74, -62], [-98, -48], [-102, -24], [-92, -2], [-74, 8], [-56, -2], [-46, -24], [-50, -48]]); for (const q of [-1, 1]) { shape(c, disc(-74 + q * 13, -32, 4.2, 3.4), dk); line(c, [[-74 + q * 21, -39], [-74 + q * 13, -42], [-74 + q * 5, -38]], dk, 2.5); shape(c, disc(-74 + q * 24, -54, 8, 9), col, { proud: 1, line: 2, edge: dk }); }
    shape(c, 'M -80 -20 L -68 -20 L -74 -12 Z', dk); line(c, 'M -74 -12 L -74 -6 M -86 -4 Q -78 2 -74 -5 Q -70 2 -62 -4', dk, 2.5); line(c, disc(-74, -30, 62), 'pale', 4, { proud: 1 });
    shape(c, 'M -146 88 L -112 78 L -80 90 L -80 130 L -112 120 L -146 130 Z', page, { proud: 1, line: 3, edge: dk }); line(c, 'M -112 78 L -112 120', dk, 2.5); for (let i = 0; i < 4; i++) for (const q of [0, 1]) line(c, q ? `M -106 ${88 + i * 8} L -86 ${94 + i * 8}` : `M -140 ${94 + i * 8} L -118 ${88 + i * 8}`, dk, 1.6); c.restore();
  }

  function art() {
    const N = 2048, c = pair(N, N, 'cream'), clip = (x, y, w, h, fn) => { c.save(); c.clip(box(x, y, w, h)); fn(); c.restore(); };
    const spot = (n, fn) => { const [x, y, w, h] = SPOTS[n]; clip(x, y, w, h, () => fn(x, y, w, h)); };
    bands(c, BANDS, N);
    spot('damask', (x, y, w, h) => silk(c, x, y, w, h, C.teal, C.sea, C.light)); spot('velvet', (x, y, w, h) => silk(c, x, y, w, h, C.red, C.rose, C.gold));
    spot('panel', (x, y, w, h) => {      // the foot of the wall: a field of sea green in a gilt frame, leaves curling out of a vase
      bar(c, x, y, w, h, 'cream'); line(c, box(x + 20, y + 20, w - 40, h - 40), 'gold', 12, { proud: 1 }); line(c, box(x + 34, y + 34, w - 68, h - 68), 'old', 4, { proud: 1 }); const X = x + w / 2, Y = y + h / 2; shape(c, box(x + 44, y + 44, w - 88, h - 88), '#8fb3ab');
      for (const q of [-1, 1]) { brush(c, [[X, Y + 96], [X + q * 70, Y + 92], [X + q * 150, Y + 60], [X + q * 172, Y + 4], [X + q * 128, Y - 34], [X + q * 86, Y - 4], [X + q * 104, Y + 30], [X + q * 128, Y + 18]], 'gold', [8, 11, 11, 10, 9, 7, 6, 4], { proud: 1 }); brush(c, [[X + q * 166, Y - 8], [X + q * 190, Y - 60], [X + q * 158, Y - 100], [X + q * 128, Y - 82], [X + q * 140, Y - 66]], 'gold', [8, 9, 8, 6, 4], { proud: 1 }); for (const [a, b, t, s] of [[80, 92, 0.5, 0.5], [150, 58, 0.2, 0.46], [172, -4, -0.4, 0.5], [120, -34, -1.4, 0.4], [186, -56, 0.8, 0.44], [156, -100, -0.9, 0.36], [60, 92, 1.9, 0.36], [104, 34, 2.6, 0.32]]) acanthus(c, X + q * a, Y + b, s, 'gold', { turn: q * t }); flower(c, X + q * 114, Y + 8, 22, 'pale', 'gold', 6); }
      shape(c, [[X, Y + 104], [X - 30, Y + 92, 1], [X - 12, Y + 74], [X - 34, Y + 34], [X - 30, Y - 4, 1], [X + 30, Y - 4, 1], [X + 34, Y + 34], [X + 12, Y + 74], [X + 30, Y + 92, 1]], 'gold', { proud: 1, line: 2 }); for (const [t, s] of [[0, 1.05], [0.42, 0.9], [-0.42, 0.9], [0.86, 0.7], [-0.86, 0.7]]) acanthus(c, X, Y - 2, s, t ? 'gold' : 'pale', { turn: t });
    });
    spot('door', (x, y, w, h) => {      // a leaf of the great doors: sea green, a gilt shell above, a bunch of ribbons
      bar(c, x, y, w, h, '#2f6b66'); rocaille(c, x + w / 2, y + h / 2, w - 64, h - 64, 'gold', 13); const X = x + w / 2; for (let i = -4; i <= 4; i++) acanthus(c, X, y + 170, 0.78 - Math.abs(i) * 0.05, i % 2 ? 'old' : 'gold', { turn: i * 0.36 }); shape(c, disc(X, y + 170, 15), 'pale', { proud: 1, line: 2 });
      for (const q of [-1, 1]) { brush(c, [[X, y + 186], [X + q * 40, y + 230], [X + q * 20, y + 290], [X + q * 54, y + 350], [X + q * 14, y + 420], [X, y + 470]], 'gold', [5, 8, 8, 8, 7, 4], { proud: 1 }); for (const [a, b, t] of [[34, 226, 1.0], [26, 290, -0.6], [48, 350, 1.4], [18, 414, 2.4]]) acanthus(c, X + q * a, y + b, 0.42, 'gold', { turn: q * t }); } flower(c, X, y + 320, 34, 'pale', 'gold', 8); for (const t of [2.6, -2.6, Math.PI]) acanthus(c, X, y + 470, 0.7, 'gold', { turn: t });
    });
    spot('lion', (x, y, w, h) => { bar(c, x, y, w, h, 'navy'); shape(c, disc(x + w / 2, y + h / 2, 150), 'navy', { line: 14, edge: 'gold' }); line(c, disc(x + w / 2, y + h / 2, 150), 'gold', 14, { proud: 1 }); lion(c, x + w / 2 + 6, y + h / 2 + 6, 0.83, 'gold', 'k', 'pale'); });
    spot('shell', (x, y, w, h) => {      // a corner of a gilt frame: a shell between two curling ribs
      bar(c, x, y, w, h, 'cream'); const X = x + 58, Y = y + 58; for (let i = 0; i <= 8; i++) { const a = Math.PI / 4 + (i - 4) * 0.27; brush(c, [[X, Y], [X + Math.cos(a) * 80, Y + Math.sin(a) * 80], [X + Math.cos(a) * 158, Y + Math.sin(a) * 158]], i % 2 ? 'old' : 'gold', [8, 24, 40], { proud: 1, line: 2 }); } for (const q of [0, 1]) { const T = (a, b) => (q ? [x + b, y + a] : [x + a, y + b]); brush(c, [T(20, 20), T(110, 14), T(210, 40), T(284, 20), T(306, 54), T(276, 72)], 'gold', [22, 24, 20, 16, 12, 6], { proud: 1, line: 2 }); for (const [a, b, t, s] of [[150, 26, 2.3, 0.6], [220, 40, 2.7, 0.7], [270, 30, 1.6, 0.5]]) { const p = T(a, b); acanthus(c, p[0], p[1], s, 'gold', { turn: q ? Math.PI / 2 - t : t }); } } shape(c, disc(X, Y, 24), 'pale', { proud: 1, line: 3 });
    });
    spot('rose', (x, y, w, h) => { bar(c, x, y, w, h, 'navy'); line(c, box(x + 8, y + 8, w - 16, h - 16), 'gold', 14, { proud: 1 }); for (let i = 0; i < 12; i++) acanthus(c, x + w / 2, y + h / 2, 1.52, i % 2 ? 'old' : 'gold', { turn: i * TAU / 12 }); for (let i = 0; i < 8; i++) acanthus(c, x + w / 2, y + h / 2, 0.86, 'pale', { turn: (i + 0.5) * TAU / 8 }); shape(c, disc(x + w / 2, y + h / 2, 24), 'gold', { proud: 1, line: 3 }); for (const [a, b, t] of [[0, 0, 2.36], [1, 0, 3.93], [1, 1, 5.5], [0, 1, 0.785]]) acanthus(c, x + 18 + a * (w - 36), y + 18 + b * (h - 36), 0.8, 'gold', { turn: t }); });
    spot('pilaster', (x, y, w, h) => { bar(c, x, y, w, h, 'cream'); for (const q of [6, w - 14]) bar(c, x + q, y, 8, h, 'gold', { proud: 1 }); const X = x + w / 2; for (let j = 0; j < 4; j++) { const Y = y + 184 * (j + 1) + 6; for (const q of [-1, 1]) { brush(c, [[X, Y], [X + q * 34, Y - 24], [X + q * 38, Y - 74], [X + q * 12, Y - 96], [X + q * 8, Y - 66], [X + q * 20, Y - 62]], 'gold', [7, 8, 8, 7, 5, 3], { proud: 1 }); acanthus(c, X + q * 34, Y - 30, 0.34, 'gold', { turn: q * 0.9 }); acanthus(c, X + q * 24, Y - 90, 0.32, 'gold', { turn: q * 0.3 }); } acanthus(c, X, Y - 84, 0.86, 'gold'); flower(c, X, Y - 20, 20, 'pale', 'gold', 6); } });
    spot('strap', (x, y, w, h) => { bar(c, x, y, w, h, 'cream'); rocaille(c, x + w / 2, y + h / 2, w - 44, h - 44, 'gold', 9); const X = x + w / 2, Y = y + h / 2; for (let i = -3; i <= 3; i++) acanthus(c, X, Y + 46, 0.94 - Math.abs(i) * 0.08, i % 2 ? 'old' : 'gold', { turn: i * 0.45 }); for (const q of [-1, 1]) brush(c, [[X, Y + 50], [X + q * 60, Y + 54], [X + q * 112, Y + 20], [X + q * 104, Y - 28], [X + q * 76, Y - 14]], 'gold', [8, 9, 9, 7, 4], { proud: 1 }); });
    spot('etched', (x, y, w, h) => {      // the mirror's border: flowers cut into blue glass
      bar(c, x, y, w, h, '#1b3f78'); const X = x + w / 2, f = '#a8c4e4'; line(c, box(x + 10, y + 10, w - 20, h - 20), f, 4, { sunk: 1 }); for (let j = 0; j < 3; j++) { const Y = y + h * (j + 0.5) / 3; flower(c, X, Y, 46, f, '#dbe8f6', 8, '#1b3f78'); for (const q of [-1, 1]) { brush(c, [[X + q * 40, Y], [X + q * 96, Y - 44], [X + q * 150, Y - 10], [X + q * 132, Y + 26]], f, [5, 6, 5, 3]); for (const [a, b, t, s] of [[80, -34, 0.4, 0.42], [128, -34, 1.2, 0.4], [60, 14, 1.9, 0.44], [104, 40, 2.4, 0.4]]) acanthus(c, X + q * a, Y + b, s, f, { turn: q * t, vein: '#1b3f78', flat: 1 }); } } });
    spot('keys', (x, y, w, h) => { bar(c, x, y, w, h, 'black'); const n = 22, k = w / n; for (let i = 0; i < n; i++) { bar(c, x + i * k + 1, y + 2, k - 2, h - 4, '#2a1b12', { proud: 1 }); line(c, `M ${x + i * k + 3} ${y + h - 22} L ${x + (i + 1) * k - 3} ${y + h - 22}`, 'gold', 1.5); } for (let i = 0; i < n; i++) if (![2, 6].includes(i % 7)) bar(c, x + (i + 1) * k - k * 0.30, y + 2, k * 0.60, h * 0.60, '#f3ead6', { proud: 1, line: 1.5, edge: 'k' }); });      // dark keys and pale sharps, as they had them
    spot('music', (x, y, w, h) => { bar(c, x, y, w, h, '#efe0bd'); for (let j = 0; j < 9; j++) { const Y = y + 40 + j * 36; for (let i = 0; i < 5; i++) line(c, `M ${x + 18} ${Y + i * 5} L ${x + w - 18} ${Y + i * 5}`, '#6a4a2a', 1, { flush: 1 }); for (let i = 0; i < 16; i++) { const X = x + 30 + i * 13 + R() * 4, V = Y + Math.floor(R() * 8) * 2.5; shape(c, disc(X, V, 4, 3, -0.4), '#2a1810'); line(c, `M ${X + 3.5} ${V} L ${X + 3.5} ${V - 16}`, '#2a1810', 1.4, { flush: 1 }); } } });
    spot('sheet', (x, y, w, h) => { bar(c, x, y, w, h, '#ead9b4'); for (let j = 0; j < 13; j++) line(c, `M ${x + 26} ${y + 90 + j * 18} q 20 -5 40 0 t 40 0 t 40 0 t 40 0 t ${20 + R() * 26} 0`, '#4a2c18', 1.8, { flush: 1 }); shape(c, disc(x + w - 56, y + h - 44, 22), '#a01c1c', { proud: 1, line: 2, edge: 'dark' }); brush(c, [[x + 30, y + 64], [x + 52, y + 30], [x + 66, y + 66], [x + 88, y + 40], [x + 120, y + 62]], '#4a2c18', [2, 5, 4, 4, 2]); });
    spot('cards', (x, y, w, h) => { bar(c, x, y, w, h, 'cream'); for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) { const X = x + i * 32 + (j % 2) * 16, Y = y + j * 32; shape(c, `M ${X} ${Y - 16} L ${X + 16} ${Y} L ${X} ${Y + 16} L ${X - 16} ${Y} Z`, ['red', 'teal', 'gold', 'navy', 'cream'][(i * 2 + j) % 5]); } });      // Harlequin's coat
    spot('lid', (x, y, w, h) => { bar(c, x, y, w, h, '#2f6b66'); rocaille(c, x + w / 2, y + h / 2, w - 70, h - 70, 'gold', 12); for (let i = 0; i < 26; i++) { const a = R() * TAU, d = 0.3 + R() * 0.6, X = x + w / 2 + Math.cos(a) * d * w * 0.36, Y = y + h / 2 + Math.sin(a) * d * h * 0.36; flower(c, X, Y, 11 + R() * 10, ['pale', '#d98a92', '#e8c8b8'][i % 3], 'gold', 6); acanthus(c, X, Y, 0.24, 'gold', { turn: R() * TAU }); } });
    return both('art', c);
  }

  function table() {      // a quarter: x to the right, y toward the players; four round leaves of dark red marble, framed in gilt bronze
    const N = 2048, U = N / TABLE.reach, c = pair(N, N, 'p'), M = TABLE.c * U, L = (r, col, w) => line(c, disc(M, M, r * U), col, w * U), at = (a, r) => [M + Math.cos(a) * r * U, M + Math.sin(a) * r * U];
    // the border along the edge: a band of white marble with a running vine between bronze lines
    shape(c, `M ${M} ${M} m ${-5.22 * U} 0 a ${5.22 * U} ${5.22 * U} 0 1 0 ${10.44 * U} 0 a ${5.22 * U} ${5.22 * U} 0 1 0 ${-10.44 * U} 0 M ${M} ${M} m ${-4.30 * U} 0 a ${4.30 * U} ${4.30 * U} 0 1 1 ${8.60 * U} 0 a ${4.30 * U} ${4.30 * U} 0 1 1 ${-8.60 * U} 0`, 'w', { rule: 'evenodd' });
    const n = 22; for (let i = 0; i < n; i++) { const a0 = i / n * TAU, da = TAU / n, q = i % 2 ? 1 : -1, V = (t, r) => at(a0 + t * da, 4.76 + r * q); brush(c, [V(-0.04, 0), V(0.25, 0.26), V(0.5, 0.30), V(0.75, 0.20), V(1.04, 0)], 'g', [9, 11, 11, 11, 9]); for (const [t, r, s, k] of [[0.18, 0.20, 0.50, 0.95], [0.72, 0.16, 0.48, -0.9], [0.46, 0.26, 0.42, 2.5], [0.92, 0.02, 0.40, 1.2]]) { const p = V(t, r), v = V(t + 0.2, r + 0.1 * Math.sign(k)); acanthus(c, p[0], p[1], s, 'g', { turn: Math.atan2(v[0] - p[0], -(v[1] - p[1])) + k * 0.5, vein: 'w', flat: 1 }); } const f = V(0.5, -0.12); flower(c, f[0], f[1], 34, i % 3 ? 'm' : 'b', 'y', 6, 'w'); for (const [t, r] of [[0.16, -0.18], [0.24, -0.24], [0.84, -0.22]]) { const p = V(t, r); shape(c, disc(p[0], p[1], 9), i % 2 ? 'y' : 'm'); } }
    for (const [r, w] of [[5.30, 0.05], [5.20, 0.09], [4.32, 0.09], [4.20, 0.035]]) L(r, 'o', w);
    // where two leaves meet, the border runs into the middle: a ground of the red marble, with a star of the winds under the board
    shape(c, box(0, 0, M + 0.02 * U, M + 0.02 * U), 'p'); { const k = 6.05 * U; shape(c, box(0, 0, k, k), 'p'); line(c, `M ${k} 0 L ${k} ${k} L 0 ${k}`, 'o', 0.09 * U); line(c, `M ${k - 0.2 * U} 0 L ${k - 0.2 * U} ${k - 0.2 * U} L 0 ${k - 0.2 * U}`, 'o', 0.03 * U); }
    { const [x, y] = at(Math.PI / 4, 2.95); c.save(); c.at(x, y, 1, 1, Math.PI * 0.75);      // a shell in the corner that stays free
      for (let i = -4; i <= 4; i++) { c.save(); c.at(0, 40, 1, 1, i * 0.30); shape(c, [[0, 0, 1], [-20, -96], [-24, -150], [0, -176], [24, -150], [20, -96]], i % 2 ? 'm' : 'w', { line: 5, edge: 'o' }); c.restore(); } for (const q of [-1, 1]) { brush(c, [[0, 60], [q * 70, 70], [q * 130, 30], [q * 176, 44], [q * 190, 4], [q * 160, -10]], 'o', [10, 13, 12, 10, 8, 4]); for (const [a, b, t, s] of [[80, 66, 2.2, 0.62], [140, 32, 1.4, 0.6], [178, 40, 2.4, 0.5]]) acanthus(c, q * a, b, s, 'g', { turn: q * t, vein: 'o', flat: 1 }); } shape(c, disc(0, 46, 26), 'b', { line: 7, edge: 'o' }); c.restore(); }
    return both('table', c);
  }

  function floor() {      // laid aslant: squares of red and of white marble, a black stone at every crossing
    const N = 1024, c = pair(N, N, 'w'), k = N / 2; for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) { const x = i * k, y = j * k, q = k / 2; for (const [a, b, col] of [[0, 0, 'm'], [q, q, 'w']]) { const X = x + a, Y = y + b; shape(c, `M ${X} ${Y - q} L ${X + q} ${Y} L ${X} ${Y + q} L ${X - q} ${Y} Z`, col); line(c, `M ${X} ${Y - q} L ${X + q} ${Y} L ${X} ${Y + q} L ${X - q} ${Y} Z`, 'n', 5); line(c, `M ${X} ${Y - q + 60} L ${X + q - 60} ${Y} L ${X} ${Y + q - 60} L ${X - q + 60} ${Y} Z`, col === 'm' ? 'w' : 'y', 9); } }
    for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) { const x = i * k, y = j * k, q = k / 2; for (const [a, b] of [[q, 0], [0, q]]) { const X = x + a, Y = y + b, e = 42; shape(c, `M ${X - e} ${Y - e} L ${X + e} ${Y - e} L ${X + e} ${Y + e} L ${X - e} ${Y + e} Z`, 'n'); line(c, disc(X, Y, 20), 'y', 5); } }
    return both('floor', c);
  }

  function panes() {      // each 128 wide: six rooms with their lights on, two dark; leaded panes, curtains, people at a ball
    const [c, g] = canvas(1024, 512), W = 128, H = 512;
    for (let n = 0; n < 8; n++) {
      g.save(); g.translate(n * W, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip(); const lit = n < 6;
      const wall = [['#e8a04c', '#ffd890'], ['#d8803a', '#ffc870'], ['#c86a34', '#f8b060'], ['#e0a860', '#ffe0a0'], ['#b85a38', '#f0a058'], ['#d89048', '#ffd080']][n] || ['#0c1420', '#1c2a40'];
      const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, wall[0]); q.addColorStop(0.45, wall[1]); q.addColorStop(1, wall[0]); g.fillStyle = q; g.fillRect(0, 0, W, H);
      if (lit) {
        // a gilt ceiling line, a picture on the far wall, a chandelier with its candles
        g.fillStyle = 'rgba(120,50,20,0.55)'; g.fillRect(0, 60, W, 8); g.fillStyle = 'rgba(90,30,16,0.5)'; g.fillRect(28 + n * 5, 210, 44, 60); g.strokeStyle = 'rgba(255,236,170,0.9)'; g.lineWidth = 4; g.strokeRect(28 + n * 5, 210, 44, 60);
        if (n % 2 === 0) { const x = 64 + n * 3; g.strokeStyle = 'rgba(110,50,14,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 120); g.stroke(); for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + i * 9, 158, x + i * 13, 132); g.stroke(); const k = g.createRadialGradient(x + i * 13, 122, 0, x + i * 13, 122, 16); k.addColorStop(0, '#fffbe0'); k.addColorStop(0.3, 'rgba(255,240,190,0.8)'); k.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = k; g.fillRect(x + i * 13 - 16, 106, 32, 32); } }
        // people: a mask, a cloak, a wide skirt
        const man = (x, y, k) => { g.fillStyle = 'rgba(46,14,12,0.92)'; g.beginPath(); g.moveTo(x - 20 * k, y); g.quadraticCurveTo(x - 20 * k, y - 80 * k, x - 7 * k, y - 104 * k); g.lineTo(x + 7 * k, y - 104 * k); g.quadraticCurveTo(x + 20 * k, y - 80 * k, x + 20 * k, y); g.fill(); g.beginPath(); g.ellipse(x, y - 116 * k, 9 * k, 11 * k, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x - 20 * k, y - 122 * k); g.quadraticCurveTo(x, y - 140 * k, x + 20 * k, y - 122 * k); g.quadraticCurveTo(x, y - 128 * k, x - 20 * k, y - 122 * k); g.fill(); };
        const lady = (x, y, k) => { g.fillStyle = 'rgba(60,16,26,0.92)'; g.beginPath(); g.moveTo(x - 34 * k, y); g.quadraticCurveTo(x - 26 * k, y - 54 * k, x - 6 * k, y - 66 * k); g.lineTo(x - 9 * k, y - 96 * k); g.lineTo(x + 9 * k, y - 96 * k); g.lineTo(x + 6 * k, y - 66 * k); g.quadraticCurveTo(x + 26 * k, y - 54 * k, x + 34 * k, y); g.fill(); g.beginPath(); g.ellipse(x, y - 110 * k, 9 * k, 11 * k, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(x, y - 122 * k, 11 * k, 13 * k, 0, 0, TAU); g.fill(); };
        if (n === 1) { man(44, 512, 1.5); lady(92, 512, 1.4); } if (n === 3) lady(60, 512, 1.55); if (n === 4) { man(84, 512, 1.55); } if (n === 5) { lady(36, 512, 1.4); man(88, 512, 1.5); }
        // curtains drawn to the sides
        const col = ['#7a1418', '#23406a', '#8a4a12', '#6a1020', '#2a5a4a', '#8a1a20'][n]; for (const s of [-1, 1]) { const x = s < 0 ? 0 : W; g.fillStyle = col; g.globalAlpha = 0.85; g.beginPath(); g.moveTo(x, 0); g.lineTo(x - s * 40, 0); g.quadraticCurveTo(x - s * 32, 120, x - s * 9, 210); g.quadraticCurveTo(x - s * 13, 360, x - s * 15, H); g.lineTo(x, H); g.fill(); g.globalAlpha = 0.35; g.strokeStyle = '#1a0606'; g.lineWidth = 3; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(x - s * i * 10, 0); g.quadraticCurveTo(x - s * i * 8, 120, x - s * i * 3, 210); g.lineTo(x - s * i * 4, H); g.stroke(); } g.globalAlpha = 1; }
      } else { const k = g.createLinearGradient(0, 0, W, H); k.addColorStop(0.2, 'rgba(120,140,190,0.30)'); k.addColorStop(0.5, 'rgba(60,70,110,0.05)'); k.addColorStop(0.8, 'rgba(150,110,130,0.20)'); g.fillStyle = k; g.fillRect(0, 0, W, H); }
      // round panes set in lead, two wooden wings
      g.strokeStyle = lit ? 'rgba(70,34,14,0.34)' : 'rgba(4,6,10,0.8)'; g.lineWidth = 2; const s = 16; for (let y = 0, j = 0; y < H + s; y += s * 0.866, j++) for (let x = (j % 2) * s / 2; x < W + s; x += s) { g.beginPath(); g.arc(x, y, s / 2 - 0.5, 0, TAU); g.stroke(); }
      g.fillStyle = lit ? '#4a2612' : '#0a0c10'; g.fillRect(W / 2 - 4, 0, 8, H); g.fillRect(0, 0, 5, H); g.fillRect(W - 5, 0, 5, H); for (const y of [150, 330]) g.fillRect(0, y, W, 6);
      g.restore();
    }
    return { panes: c };
  }
  return { panes, art, table, floor }[name]();
}
if (require.main === module) run(process.argv[2], draw, process.argv.slice(3).length ? process.argv.slice(3) : ['panes', 'art', 'table', 'floor'], [BANDS, SPOTS, TABLE, ornaments]);
module.exports = { BANDS, SPOTS, TABLE };
