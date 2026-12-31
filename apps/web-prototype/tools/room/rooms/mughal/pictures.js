'use strict';
// The garden pavilion's drawn pictures: node pictures.js OUT [art,floor,table,jali,plants,pishtaq,bay,gateart]
//   art     the bands every moulding, frieze and hem is cut from (BANDS below), 2048 wide, repeating, and under them
//           single things (SPOTS): flowering plants carved in marble, corners of arches, a carpet, brocades
//   floor   a quarter of the pavilion's floor, table a quarter of the table's top (the game turns them over for the rest)
//   jali    a screen of pierced marble, repeating; its -m picture is green where stone is left
//   plants  cut-outs on nothing (LEAVES): flowers of the beds, sprigs of cypress and orange, a garland of marigolds
//   pishtaq, bay, gateart   walls of the mausoleum and of the great gate, for far.py
// Flat colours stand for stones: surfaces.py puts the stone itself in their place.
const { run } = require('../../pen.js');
const BANDS = { vine: [0, 224], lotus: [224, 128], chevron: [352, 96], star: [448, 160], guard: [608, 64], tassel: [672, 128], paisley: [800, 160], bead: [960, 48] };      // top and height
const SPOTS = { iris: [0, 1024, 384, 640], lily: [384, 1024, 384, 640], corner: [768, 1024, 512, 512], carpet: [1280, 1024, 768, 512], brocade: [768, 1536, 256, 256], stripes: [1024, 1536, 256, 256], rose: [1280, 1536, 256, 256], sun: [1536, 1536, 256, 256], drape: [0, 1664, 768, 384], ceiling: [1792, 1536, 256, 256], train: [768, 1792, 1280, 256] };
const LEAVES = { iris: [0, 0, 256, 512], tulip: [256, 0, 256, 512], carnation: [512, 0, 256, 512], poppy: [768, 0, 256, 512], sprig: [0, 512, 256, 512], orange: [256, 512, 256, 256], roses: [256, 768, 256, 256], garland: [512, 512, 512, 80], pad: [512, 600, 256, 256], lotus: [768, 600, 256, 256], grass: [512, 864, 512, 160] };      // cut-outs
const FLOOR = 20.6, TABLE = 11.0;            // units their pictures reach from the middle
const ARCH = { half: 11.6, w: 10.4, h: 10.1, top: 11.7 };      // the great arches: a column to the middle, half the opening, its height over the columns, the wall's

function draw(pen, name, BANDS, SPOTS, FLOOR, TABLE, LEAVES, ARCH) {
  const C = { w: '#f4f1ea', c: '#b5452c', o: '#d98a3a', y: '#d8b04a', g: '#2f6b47', G: '#86b184', b: '#1f3f8a', t: '#3fa0a8', k: '#17130f', u: '#6b3b78', p: '#cf7f86', s: '#9a4a33', S: '#c98a62', a: '#ffcc33', m: '#ebe7de', d: '#0f3a2c', x: '#7a1420' };
  // white marble, carnelian, agate, jasper, jade dark and light, lapis, turquoise, onyx, amethyst, rose; red sandstone dark and light, gold, bare marble; green and crimson silk
  const P = pen(C, 33), { TAU, R, pair, shape, line, brush, disc, box, bar } = P, res = {};
  const over = (c, y, h, m, fn) => { const n = Math.round(c.w / m); for (let i = 0; i < n; i++) { c.save(); c.at(i * m, y, 1); fn(m, h, i); c.restore(); } };
  // ---- flowers as the Mughal stone cutters drew them; each grows up from (0, 0), about 100 high
  // a leaf in two halves, one darker: from (0, 0) along a bend
  function leaf(c, x, y, len, turn, bend, a, b, o) {
    c.save(); c.at(x, y, len / 100, len / 100, turn); const q = bend || 0, w = (o && o.w) || 15;
    shape(c, [[0, 0, 1], [w * 0.8 + q * 0.3, -26], [w + q * 0.8, -60], [q * 1.5, -100, 1], [q * 0.7, -56], [q * 0.2, -26]], a || 'g', o || {}); shape(c, [[0, 0, 1], [-w * 0.8 + q * 0.3, -26], [-w + q * 0.8, -60], [q * 1.5, -100, 1], [q * 0.7, -56], [q * 0.2, -26]], b || 'G', o || {}); c.restore();
  }
  const petals = (c, n, a, b, o, r0, r1, w) => { for (let i = 0; i < n; i++) { c.save(); c.at(0, 0, 1, 1, i / n * TAU); shape(c, [[0, -r0, 1], [w, -r0 - (r1 - r0) * 0.45], [w * 0.72, -r1 * 0.92], [0, -r1], [-w * 0.72, -r1 * 0.92], [-w, -r0 - (r1 - r0) * 0.45]], a, o); if (b) brush(c, [[0, -r0 - 2], [0, -r1 * 0.72]], b, [w * 0.55, w * 0.18, 0.5], { proud: 0 }); c.restore(); } };
  const F = {
    poppy(c, a, b, o) { petals(c, 5, a, b, o, 4, 46, 22); shape(c, disc(0, 0, 10), 'y', o); for (let i = 0; i < 9; i++) shape(c, disc(Math.cos(i * TAU / 9) * 15, Math.sin(i * TAU / 9) * 15, 2.2), 'k', {}); shape(c, disc(0, 0, 4), 'g', {}); },
    star(c, a, b, o) { petals(c, 8, a, null, o, 3, 44, 11); petals(c, 8, b, null, o, 3, 26, 7); shape(c, disc(0, 0, 8), 'y', o); },
    tulip(c, a, b, o) { shape(c, [[-24, -2, 1], [-34, -34], [-24, -70, 1], [-12, -48], [0, -78, 1], [12, -48], [24, -70, 1], [34, -34], [24, -2, 1], [0, 8]], a, o); shape(c, [[0, 6, 1], [13, -28], [0, -66, 1], [-13, -28]], b, o); brush(c, [[0, 2], [0, -48]], 'k', [2.5, 1.6, 0.4]); },
    iris(c, a, b, o) { for (const q of [-1, 1]) { shape(c, [[0, 0, 1], [q * 24, -8], [q * 46, 14], [q * 38, 34, 1], [q * 26, 18], [q * 8, 12]], a, o); shape(c, [[0, 0, 1], [q * 20, -26], [q * 32, -58, 1], [q * 10, -48]], a, o); } shape(c, [[0, 4, 1], [15, -30], [0, -76, 1], [-15, -30]], b, o); shape(c, [[0, 0, 1], [13, 22], [0, 44, 1], [-13, 22]], b, o); brush(c, [[0, 6], [0, 34]], 'y', [5, 3, 0.5]); },
    carnation(c, a, b, o) { const e = []; for (let i = 0; i <= 14; i++) { const t = -1.15 + 2.3 * i / 14, r = i % 2 ? 50 : 62; e.push([Math.sin(t) * r, -Math.cos(t) * r - 4, 1]); } shape(c, [[0, 0, 1], ...e], a, o); const f = []; for (let i = 0; i <= 8; i++) { const t = -0.85 + 1.7 * i / 8, r = i % 2 ? 30 : 38; f.push([Math.sin(t) * r, -Math.cos(t) * r - 2, 1]); } shape(c, [[0, 0, 1], ...f], b, o); shape(c, [[-9, 4, 1], [-12, -14], [0, -8], [12, -14], [9, 4, 1], [0, 14]], 'g', o); },
    bud(c, a, b, o) { shape(c, [[0, 4, 1], [13, -14], [0, -42, 1], [-13, -14]], a, o); shape(c, [[-10, 2, 1], [-9, -18], [0, -8], [9, -18], [10, 2, 1], [0, 10]], 'g', o); },
  };
  const bloom = (c, kind, x, y, s, turn, a, b, o) => { c.save(); c.at(x, y, s, s, turn || 0); F[kind](c, a, b, Object.assign({ proud: 1 }, o)); c.restore(); };
  // an arabesque that fills the corner beside an arch: its root at (0, 0), growing to +x, +y (down); size 100
  function arabesque(c, s, stemCol, o) {
    o = o || {}; const A = o.flowers || ['c', 'o', 'b', 'p'], W = o.w || 3.2;
    const curl = (x, y, r, a0, turn, n) => Array.from({ length: n || 12 }, (_, i) => { const t = i / ((n || 12) - 1), a = a0 + turn * t, q = r * (1 - t * 0.72); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
    c.save(); c.at(0, 0, s / 100);
    for (const [x, y, r, a, t, k, m] of [[26, 24, 19, 2.6, 5.4, 'poppy', 0], [66, 18, 15, 3.3, 5.2, 'star', 1], [18, 66, 15, 1.4, -5.2, 'star', 1], [92, 12, 9, 3.4, 4.8, 'bud', 2], [12, 92, 9, 1.3, -4.8, 'bud', 2], [47, 48, 11, 3.9, 5.0, 'carnation', 3]]) {
      const L = curl(x, y, r, a, t); brush(c, L, stemCol, [W, W, W * 0.8, W * 0.5], { proud: 1 }); const e = L[L.length - 1]; bloom(c, k, e[0], e[1], r / 85, a, A[m], A[(m + 1) % 4]);
      for (const f of [0.15, 0.35, 0.55]) { const i = Math.round(f * 11), p = L[i], n = L[Math.min(11, i + 1)], d = Math.atan2(n[0] - p[0], -(n[1] - p[1])); leaf(c, p[0], p[1], r * 0.62, d + (t > 0 ? -0.8 : 0.8), t > 0 ? -12 : 12, o.leaf || 'g', o.leaf2 || 'G', { proud: 1, w: 13 }); }
    }
    brush(c, [[4, 4], [18, 8], [40, 6], [60, 5], [84, 4]], stemCol, [W * 1.3, W, W, W * 0.7], { proud: 1 }); brush(c, [[4, 4], [8, 18], [6, 40], [5, 60], [4, 84]], stemCol, [W * 1.3, W, W, W * 0.7], { proud: 1 }); c.restore();
  }
  const B = {
    vine(c, m, h, i) {          // a running stem that swings up and down, a great flower in every bow
      const cy = h / 2, q = i % 2 ? -1 : 1, K = [['poppy', 'c', 'o'], ['iris', 'b', 't'], ['carnation', 'p', 'c'], ['tulip', 'o', 'y'], ['star', 'u', 'p'], ['poppy', 'b', 't'], ['carnation', 'c', 'y'], ['iris', 'p', 'w']][i % 8];
      const y = (t) => cy + q * Math.sin(t * Math.PI) * h * 0.30, pts = []; for (let k = -1; k <= 13; k++) pts.push([k / 12 * m, y(k / 12)]); brush(c, pts, 'g', [5.5, 5, 5.5], { proud: 1 });
      const X = m * 0.5, Y = cy - q * h * 0.10; brush(c, [[m * 0.10, y(0.10)], [m * 0.24, cy + q * h * 0.02], [m * 0.42, cy + q * h * 0.10], [X, Y]], 'g', [4.5, 4, 3], { proud: 1 }); bloom(c, K[0], X, Y - (q > 0 ? 0 : -6), h / 210, q > 0 ? 0 : Math.PI, K[1], K[2]);
      for (const [t, s, l] of [[0.22, 1, 46], [0.36, 1, 52], [0.64, 1, 52], [0.80, 1, 44], [0.02, -1, 40], [0.92, -1, 40]]) { const a = Math.atan2(m * 0.02, -(y(t + 0.02) - y(t))); leaf(c, t * m, y(t), l * h / 224, a + (s * q > 0 ? 0.9 : -0.9), s * q * 12, 'g', 'G', { proud: 1 }); }
      for (const [t, k] of [[0.12, 'p'], [0.88, 'o']]) { const e = [t * m + (t < 0.5 ? -8 : 8), cy + q * h * 0.36]; brush(c, [[t * m, y(t)], e], 'g', [3, 2.5, 2], { proud: 1 }); bloom(c, 'bud', e[0], e[1], h / 300, q > 0 ? Math.PI : 0, k, 'y'); }
    },
    lotus(c, m, h) {            // petals of a lotus side by side, as they are carved round the foot of a dome
      for (const [x, k, col] of [[0, 1, 'm'], [m, 1, 'm']]) { c.save(); c.at(x, h, 1); shape(c, [[-m * 0.30, 0, 1], [-m * 0.40, -h * 0.45], [0, -h * 0.94, 1], [m * 0.40, -h * 0.45], [m * 0.30, 0, 1]], col, { proud: 1 }); c.restore(); }
      c.save(); c.at(m / 2, h, 1); shape(c, [[-m * 0.36, 0, 1], [-m * 0.48, -h * 0.48], [0, -h * 1.0, 1], [m * 0.48, -h * 0.48], [m * 0.36, 0, 1]], 'm', { proud: 1 }); line(c, [[-m * 0.27, 0], [-m * 0.36, -h * 0.44], [0, -h * 0.84, 1], [m * 0.36, -h * 0.44], [m * 0.27, 0]], '#c9c2b4', 3); line(c, [[0, -h * 0.10], [0, -h * 0.62]], '#c9c2b4', 2.5); c.restore();
    },
    chevron(c, m, h) { for (const [x, col] of [[-m / 2, 'k'], [0, 'y'], [m / 2, 'k'], [m, 'y']]) shape(c, [[x, h, 1], [x + m / 4, h, 1], [x + m / 2 + m / 4, h / 2, 1], [x + m / 4, 0, 1], [x, 0, 1], [x + m / 2, h / 2, 1]], col, {}); },
    star(c, m, h) {             // eight-pointed stars of white marble in red stone, long hexagons between them
      bar(c, 0, 0, m, h, 's'); const st = (x, y, r, col) => { const p = []; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + TAU / 32 * 0, q = i % 2 ? r * 0.765 : r; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q, 1]); } shape(c, p, col, { proud: 0 }); };
      st(m / 2, h / 2, h * 0.44, 'w'); st(m / 2, h / 2, h * 0.32, 'S'); st(m / 2, h / 2, h * 0.17, 'w'); for (const x of [0, m]) { shape(c, [[x - m * 0.12, h / 2, 1], [x, h * 0.20, 1], [x + m * 0.12, h / 2, 1], [x, h * 0.80, 1]], 'w', {}); shape(c, [[x - m * 0.07, h / 2, 1], [x, h * 0.32, 1], [x + m * 0.07, h / 2, 1], [x, h * 0.68, 1]], 'k', {}); }
      bar(c, 0, 0, m, h * 0.045, 'w'); bar(c, 0, h * 0.955, m, h * 0.045, 'w');
    },
    guard(c, m, h) { bar(c, 0, 0, m, 5, 'k'); bar(c, 0, h - 5, m, 5, 'k'); bloom(c, 'star', m / 2, h / 2, h / 130, 0, 'c', 'y'); for (const x of [0, m]) { leaf(c, x, h / 2, 24, Math.PI / 2, 0, 'g', 'G', { proud: 1, w: 26 }); leaf(c, x, h / 2, 24, -Math.PI / 2, 0, 'g', 'G', { proud: 1, w: 26 }); } },
    tassel(c, m, h) { bar(c, 0, 0, m, h * 0.16, 'a', { proud: 1 }); shape(c, disc(m / 2, h * 0.24, m * 0.22), 'a', { proud: 1 }); for (let i = 0; i < 5; i++) brush(c, [[m / 2 + (i - 2) * m * 0.05, h * 0.32], [m / 2 + (i - 2) * m * 0.13, h * 0.96]], 'a', [m * 0.10, m * 0.12, m * 0.08], { proud: 1 }); },
    paisley(c, m, h) {
      for (const [x, q] of [[m * 0.25, 1], [m * 0.75, -1]]) { c.save(); c.at(x, h * 0.62, q * h / 170, h / 170); shape(c, [[-22, 30], [-34, 0], [-18, -34], [16, -62], [34, -52, 1], [20, -40], [30, -8], [26, 28], [2, 44]], 'c', { proud: 1 }); shape(c, [[-14, 24], [-23, 0], [-10, -26], [12, -44], [14, -34], [18, -6], [15, 22], [0, 32]], 'y', { proud: 1 }); c.restore(); bloom(c, 'star', x - q * 2, h * 0.64, h / 330, 0, 'b', 'w'); }
      for (const x of [0, m / 2, m]) { bloom(c, 'bud', x, h * 0.80, h / 210, 0, 'p', 'o'); leaf(c, x, h * 0.84, 34, -1.0, -8, 'g', 'G', { proud: 1 }); leaf(c, x, h * 0.84, 34, 1.0, 8, 'g', 'G', { proud: 1 }); }
    },
    bead(c, m, h) { shape(c, disc(m / 2, h / 2, h * 0.36), 'a', { proud: 1 }); },
  };
  const M = { vine: 256, lotus: 128, chevron: 64, star: 128, guard: 64, tassel: 64, paisley: 256, bead: 64 }, GROUND = { vine: 'w', lotus: '#cfc8ba', chevron: 'w', star: 's', guard: 'w', tassel: 'x', paisley: 'x', bead: 'k' };
  // a plant carved in white marble, seven flowers on their stems, out of a little mound
  function plant(c, w, h, kind) {
    const o = { proud: 1 }, k = Object.assign({}, C); for (const q of 'coygGbtkup') C[q] = '#ebe7de'; C.k = '#c4bdae'; C.G = '#e2ddd1';
    c.save(); c.at(w / 2, h * 0.93, w / 384);
    for (const [x, y, b, s, t] of [[0, -430, 0, 1.25, 0], [-92, -345, -40, 1.05, -0.35], [92, -345, 40, 1.05, 0.35], [-138, -215, -80, 0.95, -0.8], [138, -215, 80, 0.95, 0.8], [-104, -110, -70, 0.7, -1.2], [104, -110, 70, 0.7, 1.2]]) { brush(c, [[0, 0], [b * 0.4, y * 0.34], [x * 0.92, y * 0.72], [x, y]], 'g', [7, 6, 5, 4], o); bloom(c, kind, x, y, s, t, 'c', 'o'); }
    for (const [x, y, l, a] of [[-6, -20, 170, -0.55], [6, -20, 170, 0.55], [-4, -60, 200, -0.24], [4, -60, 200, 0.24], [-14, -8, 120, -1.0], [14, -8, 120, 1.0]]) leaf(c, x, y, l, a, a * 26, 'g', 'G', { proud: 1, w: 11 }); shape(c, [[-120, 22, 1], [-80, -2], [-34, 6], [0, -12], [34, 6], [80, -2], [120, 22, 1]], 'g', o); c.restore(); Object.assign(C, k);
  }
  const G = {
    iris: (c, w, h) => plant(c, w, h, 'iris'), lily: (c, w, h) => plant(c, w, h, 'tulip'),
    corner(c, w, h) {           // half the wall over a great arch, column on the left: a branch along its top, one down its side
      c.g.scale(w / ARCH.half, h / ARCH.top); c.m.scale(w / ARCH.half, h / ARCH.top); const o = { proud: 1 };
      for (const [e, col, t] of [[0.18, 'k', 0.07], [0.36, 'c', 0.05]]) { bar(c, e, e, ARCH.half, t, col); bar(c, e, e, t, ARCH.top, col); }
      const put = (kind, x, y, r, t, a, b) => bloom(c, kind, x, y, r * 0.021, t, a, b), S = (pts, lv) => { brush(c, pts, 'g', [0.13, 0.11, 0.10, 0.07], o); for (const [x, y, l, t, b] of lv) leaf(c, x, y, l, t, b || 0, 'g', 'G', o); };
      S([[2.2, 2.4], [3.2, 1.2], [4.5, 1.1], [5.5, 2.0], [6.6, 2.2], [7.6, 1.4], [8.6, 1.0], [9.6, 1.4], [10.5, 1.5], [11.6, 1.2]], [[3.0, 1.35, 1.0, 0.4], [3.4, 1.2, 0.9, 2.4], [4.4, 1.1, 0.9, 0.9], [5.2, 1.7, 0.9, 1.1], [5.4, 1.9, 0.9, 2.9], [6.3, 2.2, 0.8, 2.3], [7.0, 1.9, 0.8, 0.5], [7.5, 1.45, 0.7, 2.4], [8.2, 1.1, 0.7, 0.6], [9.0, 1.15, 0.65, 2.5], [9.9, 1.45, 0.6, 0.7], [10.4, 1.5, 0.6, 2.2]]);
      S([[2.2, 2.4], [1.1, 3.3], [1.0, 4.7], [1.8, 5.7], [1.6, 6.8], [1.0, 7.7], [0.95, 8.8], [1.15, 9.8], [0.95, 10.9]], [[1.3, 3.1, 0.9, -2.4], [1.05, 3.9, 0.9, 2.4], [1.05, 4.6, 0.8, -2.7], [1.5, 5.3, 0.8, 1.7], [1.75, 6.2, 0.75, 2.6], [1.3, 7.2, 0.7, -2.5], [1.0, 8.1, 0.65, 2.5], [0.95, 8.9, 0.6, -2.7], [1.1, 9.8, 0.55, 2.6]]);
      brush(c, [[4.5, 1.1], [4.3, 2.0], [4.0, 2.7]], 'g', [0.09, 0.08, 0.06], o); brush(c, [[1.0, 4.7], [2.2, 4.4], [2.9, 4.7]], 'g', [0.09, 0.08, 0.06], o);
      put('poppy', 2.2, 2.4, 1.15, 0, 'c', 'o'); put('iris', 4.0, 3.2, 0.82, Math.PI, 'b', 't'); put('carnation', 3.2, 4.8, 0.78, 1.9, 'p', 'c'); put('star', 6.0, 1.05, 0.62, 0, 'o', 'c'); put('tulip', 6.9, 2.9, 0.46, Math.PI, 'o', 'y'); put('poppy', 8.6, 1.75, 0.50, 0, 'p', 'c'); put('star', 11.6, 1.2, 0.55, 0, 'b', 't'); put('bud', 10.0, 0.9, 0.55, 0, 'c', 'o'); put('star', 1.0, 6.0, 0.50, 0, 'u', 'p'); put('tulip', 1.7, 7.9, 0.42, 1.2, 'o', 'y'); put('poppy', 0.85, 9.5, 0.40, 0, 'c', 'o');
    },
    carpet(c, w, h) {
      bar(c, 0, 0, w, h, 'x'); const st = 64; for (let j = 0; j <= h / st + 1; j++) for (let i = 0; i <= w / st + 1; i++) { const x = i * st + (j % 2 ? st / 2 : 0), y = j * st; line(c, [[x - st / 2, y], [x, y - st * 0.40], [x + st / 2, y], [x, y + st * 0.40], [x - st / 2, y]], 'y', 3, { flush: 1 }); bloom(c, ['poppy', 'carnation', 'iris', 'tulip'][(i + 2 * j) % 4], x, y + 10, 0.34, 0, ['w', 'p', 'o', 'y'][(i + j) % 4], ['c', 'w', 'b', 'c'][(i + j) % 4], { proud: 0 }); }
      c.g.lineWidth = 62; c.g.strokeStyle = C.b; c.g.strokeRect(38, 38, w - 76, h - 76); c.g.lineWidth = 5; c.g.strokeStyle = C.y; for (const e of [5, 71, 80]) c.g.strokeRect(e, e, w - 2 * e, h - 2 * e);
      const n = 14; for (let i = 0; i < n; i++) for (const y of [38, h - 38]) bloom(c, 'star', 38 + (w - 76) * (i + 0.0) / (n - 1), y, 0.42, 0, i % 2 ? 'c' : 'w', 'y', { proud: 0 }); for (let i = 1; i < 9; i++) for (const x of [38, w - 38]) bloom(c, 'star', x, 38 + (h - 76) * i / 9, 0.42, 0, i % 2 ? 'w' : 'c', 'y', { proud: 0 });
    },
    brocade(c, w, h) { bar(c, 0, 0, w, h, 'd'); for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) { for (let i = 0; i < 4; i++) leaf(c, x, y, 62, i * TAU / 4 + TAU / 8, 10, 'a', 'a', { proud: 1 }); bloom(c, 'star', x, y, 0.9, 0, 'a', 'y'); } line(c, [[0, h / 2], [w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]].map((p) => [...p, 1]), 'a', 5, { proud: 1 }); },
    stripes(c, w, h) { bar(c, 0, 0, w, h, 'x'); for (let i = 0; i < 4; i++) { bar(c, i * 64 + 4, 0, 6, h, 'a', { proud: 1 }); bar(c, i * 64 + 22, 0, 38, h, i % 2 ? '#8f1c28' : '#6a0f1a'); for (let j = 0; j < 4; j++) bloom(c, 'bud', i * 64 + 41, j * 64 + 44, 0.62, 0, 'a', 'y'); } },
    rose(c, w, h) { bloom(c, 'poppy', w / 2, h / 2, 2.4, 0, 'c', 'o'); for (let i = 0; i < 8; i++) leaf(c, w / 2 + Math.sin(i * TAU / 8) * 60, h / 2 - Math.cos(i * TAU / 8) * 60, 62, i * TAU / 8, 0, 'g', 'G', { proud: 1 }); },
    sun(c, w, h) { shape(c, disc(w / 2, h / 2, w * 0.47), 'a', { proud: 1 }); for (let i = 0; i < 16; i++) { c.save(); c.at(w / 2, h / 2, 1, 1, i / 16 * TAU); shape(c, [[-9, -52, 1], [0, -112, 1], [9, -52, 1]], i % 2 ? 'x' : 'd', { sunk: 1 }); c.restore(); } shape(c, disc(w / 2, h / 2, 44), 'd', { sunk: 1 }); bloom(c, 'star', w / 2, h / 2, 0.9, 0, 'a', 'y'); },
    drape(c, w, h) {            // silk of the hangings: its hem is at the foot
      bar(c, 0, 0, w, h, 'x'); for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { const x = (i + (j % 2 ? 0.5 : 0)) * w / 8 + 24, y = j * 62 + 44; bloom(c, 'carnation', x, y, 0.42, 0, 'a', 'y'); leaf(c, x, y + 10, 26, 0.9, 6, 'a', 'a', { proud: 1 }); leaf(c, x, y + 10, 26, -0.9, -6, 'a', 'a', { proud: 1 }); }
      bar(c, 0, 262, w, 6, 'a', { proud: 1 }); bar(c, 0, 268, w, 84, 'd'); for (let i = 0; i < 8; i++) { const x = (i + 0.5) * w / 8; bloom(c, 'poppy', x, 310, 0.62, 0, 'a', 'y'); leaf(c, x + 48, 340, 52, 0, 8, 'a', 'a', { proud: 1 }); leaf(c, x + 48, 340, 40, 0.8, 8, 'a', 'a', { proud: 1 }); leaf(c, x + 48, 340, 40, -0.8, -8, 'a', 'a', { proud: 1 }); } bar(c, 0, 352, w, 6, 'a', { proud: 1 }); for (let i = 0; i < w / 8; i++) bar(c, i * 8 + 1, 358, 6, 26, 'a', { proud: 1 });
    },
    train(c, w, h) {            // a peacock's train, root on the left: green barbs, an eye on every feather
      bar(c, 0, 0, w, h, '#1c5a3a'); for (let i = 0; i < 420; i++) { const x = R() * w, y = R() * h, q = (y - h / 2) * 0.10; brush(c, [[x, y], [x + 30, y + q * 0.5], [x + 64, y + q]], R() < 0.5 ? '#2f8a55' : R() < 0.5 ? '#8a7a2c' : '#154a3a', [2, 4, 1], {}); }
      for (let j = 0; j < 13; j++) for (let i = 0; i < 6; i++) { const x = 120 + j * 92 + (i % 2) * 46 + R() * 14, y = (i + 0.5) * h / 6 + R() * 8 - 4, k = (0.45 + 0.65 * x / w) * h / 256; c.save(); c.at(x, y, k * 1.2, k); shape(c, [[-46, 0, 1], [-18, -30], [20, -28], [34, 0], [20, 28], [-18, 30]], '#a8842c', { proud: 1 }); shape(c, [[-30, 0, 1], [-10, -23], [18, -21], [28, 0], [18, 21], [-10, 23]], '#3fb08a', {}); shape(c, disc(6, 0, 17), '#1fa0b4', {}); shape(c, [[-10, 0, 1], [0, -11], [12, -10], [17, 0, 1], [12, 10], [0, 11]], '#141c5a', {}); c.restore(); }
    },
    ceiling(c, w, h) { bar(c, 0, 0, w, h, 'd'); const n = 4, s = w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * s, y = (j + 0.5) * s; line(c, [[x - s / 2, y, 1], [x, y - s / 2, 1], [x + s / 2, y, 1], [x, y + s / 2, 1], [x - s / 2, y, 1]], 'a', 4, { proud: 1 }); bloom(c, 'star', x, y, 0.46, 0, 'a', 'y'); bloom(c, 'star', x + s / 2, y + s / 2, 0.24, 0, 'w', 'y'); } },
  };
  if (name === 'art') {
    const c = pair(2048, 2048, 'w');
    for (const n in BANDS) { const [y, h] = BANDS[n]; c.save(); c.clip(box(0, y, 2048, h)); bar(c, 0, y, 2048, h, GROUND[n]); over(c, y, h, M[n], (m, q, i) => B[n](c, m, q, i)); c.restore(); }
    for (const n in SPOTS) { const [x, y, w, h] = SPOTS[n]; c.save(); c.clip(box(x, y, w, h)); c.at(x, y, 1); G[n](c, w, h); c.restore(); }
    res.art = c.a; res['art-m'] = c.b;
  }
  const poly = (n, r, ph) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU + (ph || 0)) * r, Math.sin(i / n * TAU + (ph || 0)) * r, 1]);
  if (name === 'floor') {       // the quarter to the right of and below the middle
    const N = 2048, s = N / FLOOR, c = pair(N, N, 'w'), at = (x, y, k, t) => c.at(x * s, y * s, (k || 1) * s, (k || 1) * s, t || 0);
    // the field: stars of white marble and red stone laid without end
    const st = 2.7, star = (x, y, r, col) => shape(c, Array.from({ length: 16 }, (_, i) => { const a = i / 16 * TAU, q = i % 2 ? r * 0.765 : r; return [(x + Math.cos(a) * q) * s, (y + Math.sin(a) * q) * s, 1]; }), col, {});
    bar(c, 0, 0, N, N, 's'); for (let j = -1; j < 9; j++) for (let i = -1; i < 9; i++) { const x = i * st, y = j * st; star(x, y, 1.16, 'w'); star(x, y, 0.92, 'S'); star(x, y, 0.80, 'w'); c.save(); at(x + st / 2, y + st / 2); shape(c, poly(4, 0.78, 0), 'w', {}); shape(c, poly(4, 0.60, 0), 'k', {}); shape(c, poly(4, 0.46, 0), 'w', {}); c.restore(); c.save(); at(x, y); c.at(0, 0, 0.0085); bloom(c, 'star', 0, 0, 1.3, 0, 'g', 'y', { proud: 0 }); c.restore(); }
    // round the table: a great wheel of white marble with a wreath
    const ring = (r, col) => shape(c, disc(0, 0, r * s), col, {}); ring(12.4, 'k'); ring(12.28, 'w'); ring(9.4, 'k'); ring(9.28, 'y'); ring(9.12, 'k'); ring(9.0, 'w');
    for (let i = 0; i < 9; i++) { const a = (i + 0.5) / 9 * Math.PI / 2, q = i % 2 ? -1 : 1, K = [['poppy', 'c', 'o'], ['iris', 'b', 't'], ['carnation', 'p', 'c'], ['tulip', 'o', 'y'], ['poppy', 'c', 'y'], ['tulip', 'o', 'y'], ['carnation', 'p', 'c'], ['iris', 'b', 't'], ['poppy', 'c', 'o']][i]; c.save(); at(Math.sin(a) * 10.84, Math.cos(a) * 10.84, 0.0125, Math.PI - a); const S = []; for (let k = -1; k <= 13; k++) S.push([(k / 12 - 0.5) * 152, q * Math.cos((k / 12 - 0.5) * Math.PI) * 62 - q * 20]); brush(c, S, 'g', [5, 5, 5], {}); bloom(c, K[0], 0, q > 0 ? 18 : -6, 1.05, q > 0 ? 0 : Math.PI, K[1], K[2], { proud: 0 }); for (const [x, y, t] of [[-52, 14, -0.6], [52, 14, 0.6], [-30, 34, -1.2], [30, 34, 1.2]]) leaf(c, x, q * y, 46, q > 0 ? t : Math.PI - t, 8, 'g', 'G', { proud: 0 }); c.restore(); }
    for (const r of [8.2, 5.2]) { ring(r, 'k'); ring(r - 0.12, 'w'); } for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI / 2; c.save(); at(Math.sin(a) * 6.7, Math.cos(a) * 6.7, 1, Math.PI - a); shape(c, [[-0.34, 1.3, 1], [-0.42, 0.2], [0, -1.35, 1], [0.42, 0.2], [0.34, 1.3, 1]], i % 2 ? 'c' : 'd', {}); shape(c, [[-0.18, 1.1, 1], [-0.24, 0.2], [0, -0.95, 1], [0.24, 0.2], [0.18, 1.1, 1]], i % 2 ? 'o' : 'G', {}); c.restore(); }
    // the border along the edge
    for (const f of [0, 1]) { c.save(); if (f) { c.g.transform(0, 1, 1, 0, 0, 0); c.m.transform(0, 1, 1, 0, 0, 0); } const y0 = 17.5 * s, h = 2.5 * s; c.clip(new Path2D(`M0 ${y0} L${17.5 * s} ${y0} L${20.6 * s} ${20.6 * s} L0 ${20.6 * s} Z`)); bar(c, 0, y0, N, 3.1 * s, 'w'); bar(c, 0, y0, N, 0.16 * s, 'k'); bar(c, 0, y0 + 0.26 * s, N, 0.10 * s, 'c'); bar(c, 0, y0 + h - 0.36 * s, N, 0.10 * s, 'c'); bar(c, 0, y0 + h - 0.16 * s, N, 0.16 * s, 'k'); bar(c, 0, y0 + h, N, 0.6 * s, 's');
      const m = 18.75 / 8 * s; for (let i = 0; i < 9; i++) { c.save(); c.at(i * m, y0 + 0.36 * s, 1); B.vine(c, m, h - 0.72 * s, i); c.restore(); } c.restore(); }
    c.save(); at(18.95, 18.95); shape(c, disc(0, 0, 1.24), 'k', {}); shape(c, disc(0, 0, 1.14), 'w', {}); c.at(0, 0, 0.02); bloom(c, 'poppy', 0, 0, 1.0, 0, 'c', 'o', { proud: 0 }); c.restore();
    res.floor = c.a; res['floor-m'] = c.b;
  }
  if (name === 'table') {       // white marble, laid with stones: a wreath along the lobes, a great plant in every corner
    const N = 2048, s = N / TABLE, c = pair(N, N, 'w'), at = (x, y, k, t) => c.at(x * s, y * s, (k || 1) * s, (k || 1) * s, t || 0), R0 = (a) => 10.62 - 0.46 * (1 - Math.pow(Math.abs(Math.cos(a * 8)), 0.75)), lobe = (k, n) => { const p = new Path2D(); for (let i = -8; i <= (n || 408); i++) { const a = i / 400 * Math.PI / 2, r = (R0(a) - k) * s; i === -8 ? p.moveTo(Math.sin(a) * r, Math.cos(a) * r) : p.lineTo(Math.sin(a) * r, Math.cos(a) * r); } return p; };
    for (const [k, col, w] of [[0.16, 'a', 0.09], [0.30, 'k', 0.04], [1.14, 'k', 0.04], [1.24, 'a', 0.06]]) line(c, lobe(k), col, w * s, { flush: 1 });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI / 2, q = i % 2, K = q ? ['iris', 'b', 't'] : ['poppy', 'c', 'o'], a0 = i / 8 * Math.PI / 2; c.save(); at(Math.sin(a) * 9.80, Math.cos(a) * 9.80, 0.0064, Math.PI - a); bloom(c, K[0], 0, 14, 1.0, 0, K[1], K[2], { proud: 0 }); for (const [x, y, t, l] of [[-34, 30, -1.35, 84], [34, 30, 1.35, 84], [-20, 6, -0.95, 66], [20, 6, 0.95, 66]]) leaf(c, x, y, l, t, t * 12, 'g', 'G', { proud: 0 }); c.restore(); c.save(); at(Math.sin(a0) * 9.56, Math.cos(a0) * 9.56, 0.0064, Math.PI - a0); bloom(c, 'bud', 0, 0, 1.1, 0, q ? 'p' : 'y', 'o', { proud: 0 }); leaf(c, -4, 6, 48, -1.0, -8, 'g', 'G', { proud: 0 }); leaf(c, 4, 6, 48, 1.0, 8, 'g', 'G', { proud: 0 }); c.restore(); }
    // the frame round the board: onyx, gold, a running vine
    const sq = (r, col) => shape(c, box(-N, -N, N + r * s, N + r * s), col, {}); sq(6.62, 'a'); sq(6.54, 'k'); sq(6.44, 'w'); for (const f of [0, 1]) { c.save(); if (f) { c.g.transform(0, 1, 1, 0, 0, 0); c.m.transform(0, 1, 1, 0, 0, 0); } c.clip(new Path2D(`M0 ${5.5 * s} L${5.5 * s} ${5.5 * s} L${6.44 * s} ${6.44 * s} L0 ${6.44 * s} Z`)); const m = 5.97 / 5 * s; for (let i = 0; i < 6; i++) { c.save(); c.at(i * m, 5.52 * s, 1); B.vine(c, m, 0.90 * s, i); c.restore(); } c.restore(); } sq(5.50, 'k'); sq(5.42, 'a'); sq(5.34, 's');
    // between frame and wreath a branch lies along each side, great in the middle and small towards the corners
    for (const f of [0, 1]) { c.save(); if (f) { c.g.transform(0, 1, 1, 0, 0, 0); c.m.transform(0, 1, 1, 0, 0, 0); } at(0, 7.80, 0.0132, 0); brush(c, [[0, 26], [40, -30], [96, -44], [140, -10], [176, 6], [224, -20], [268, -46], [306, -58]], 'g', [6, 5.5, 5, 4.5, 4, 3], {});
      brush(c, [[62, -44], [84, -10], [78, 26], [56, 30]], 'g', [4, 4, 3.5, 3], {}); brush(c, [[150, -4], [160, -34], [150, -52]], 'g', [3.5, 3, 2.5], {}); brush(c, [[206, -8], [214, -34], [202, -54]], 'g', [3.2, 3, 2.5], {});
      bloom(c, 'iris', 0, 10, 1.25, 0, 'b', 't', { proud: 0 }); bloom(c, 'carnation', 62, 44, 0.86, 0.2, 'p', 'c', { proud: 0 }); bloom(c, 'poppy', 122, 28, 0.80, 0, 'c', 'o', { proud: 0 }); brush(c, [[122, -22], [128, 0]], 'g', [3.5, 3], {}); bloom(c, 'bud', 148, -48, 0.62, -0.3, 'y', 'o', { proud: 0 }); bloom(c, 'star', 186, 22, 0.62, 0, 'u', 'p', { proud: 0 }); bloom(c, 'bud', 200, -52, 0.56, -0.3, 'c', 'o', { proud: 0 }); bloom(c, 'tulip', 244, -14, 0.52, 0.4, 'o', 'y', { proud: 0 }); bloom(c, 'star', 288, -40, 0.36, 0, 'c', 'y', { proud: 0 }); bloom(c, 'bud', 312, -58, 0.40, 1.2, 'p', 'o', { proud: 0 });
      for (const [x, y, t, l] of [[22, -8, 1.5, 46], [34, -26, 0.3, 40], [56, -42, 0.7, 40], [72, -44, 2.3, 44], [100, -44, 0.6, 40], [116, -30, 2.4, 40], [132, -16, 0.6, 38], [84, 0, 1.2, 38], [80, 18, 3.6, 34], [164, 2, 2.4, 40], [168, 6, 0.6, 34], [198, -2, 0.7, 34], [212, -14, 2.4, 36], [232, -26, 0.4, 32], [252, -38, 2.2, 32], [270, -46, 0.5, 28], [290, -54, 2.2, 26]]) leaf(c, x, y, l, t, 8, 'g', 'G', { proud: 0 }); c.restore(); }
    res.table = c.a; res['table-m'] = c.b;
  }
  if (name === 'jali') {        // six-sided holes round six-pointed stars; the tile is 256 x 444 (one to root three)
    const w = 512, h = 888, c = pair(w, h, 'k'), a = w / 2; const L = (x0, y0, x1, y1, t) => line(c, `M${x0} ${y0} L${x1} ${y1}`, 'm', t, { proud: 1 });
    for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) for (const [ox, oy] of [[0, 0], [a / 2, h / 4]]) { const X = i * a + ox, Y = j * h / 2 + oy, r = a / 2; for (let k = 0; k < 6; k++) { const p = k * TAU / 6, q = p + TAU / 6, e = p + TAU / 12; L(X + Math.cos(p) * r, Y + Math.sin(p) * r, X + Math.cos(q) * r, Y + Math.sin(q) * r, 17); L(X + Math.cos(e) * r * 0.5, Y + Math.sin(e) * r * 0.5, X + Math.cos(e + TAU / 3) * r * 0.5, Y + Math.sin(e + TAU / 3) * r * 0.5, 13); L(X + Math.cos(e) * r * 0.5, Y + Math.sin(e) * r * 0.5, X + Math.cos(e) * r * 0.87, Y + Math.sin(e) * r * 0.87, 13); } }
    res.jali = c.a; res['jali-m'] = c.b;
  }
  if (name === 'plants') {
    const c = pair(1024, 1024), at = (n, fn) => { const [x, y, w, h] = LEAVES[n]; c.save(); c.clip(box(x, y, w, h)); c.at(x, y, 1); const k = { sprig: 1, garland: 1, pad: 1, lotus: 1, grass: 1 }[n] || (h > w ? 0.84 : 0.80); c.at(w * (1 - k) / 2, h > w ? h * (1 - k) : h * (1 - k) / 2, k); fn(w, h); c.restore(); }, D = ['#1d4a24', '#2f6a30', '#3f7d38', '#548f42'], green = () => D[Math.floor(R() * 4)];
    const clump = (kind, cols, leaf) => (w, h) => {      // a plant of the flower beds: leaves from the ground, stems, flowers
      for (let i = 0; i < 26; i++) { const x = w / 2 + (R() - 0.5) * w * 0.30, a = (R() - 0.5) * 1.5, l = (0.35 + 0.45 * R()) * h * leaf; const g = green(); if (kind === 'carnation' || kind === 'poppy') { const X = x + Math.sin(a) * l, Y = h - Math.cos(a) * l; brush(c, [[x, h], [(x + X) / 2 + a * 8, (h + Y) / 2], [X, Y]], g, [3, 2.5, 1.5]); for (const q of [-1, 1]) for (const t of [0.45, 0.75, 1]) leaf_(x + (X - x) * t, h + (Y - h) * t, l * 0.24, a + q * 0.9, g); } else brush(c, [[x, h], [x + Math.sin(a) * l * 0.45, h - l * 0.62], [x + Math.sin(a) * l * 1.05, h - l * Math.cos(a * 0.8)]], g, [9, 11, 1]); }
      for (let i = 0; i < 7; i++) { const x = w / 2 + (R() - 0.5) * w * 0.2, X = w * (0.14 + 0.72 * ((i * 0.37 + 0.1) % 1)), Y = h * (0.12 + 0.36 * R()), q = cols[i % cols.length]; brush(c, [[x, h], [(x * 0.7 + X * 0.3), h * 0.62 + Y * 0.3], [X, Y]], green(), [5, 4, 3]); bloom(c, kind, X, Y, 0.62 * (kind === 'tulip' ? 1.1 : 1) * (0.85 + 0.3 * R()), (X - w / 2) * 0.004, q[0], q[1], { proud: 1 }); }
    };
    function leaf_(x, y, l, a, g) { c.save(); c.at(x, y, l / 100, l / 100, a); shape(c, [[0, 0, 1], [20, -34], [16, -72], [0, -104, 1], [-16, -72], [-20, -34]], g, { proud: 1 }); c.restore(); }
    at('iris', clump('iris', [['#5a3fa8', '#8f6ad0'], ['#3f58b8', '#7f9ae0'], ['#8f6ad0', '#c8a8e8']], 1.05)); at('tulip', clump('tulip', [['#d8452c', '#e87a3a'], ['#e8a13a', '#f0c860'], ['#c83248', '#e07a80']], 0.85)); at('carnation', clump('carnation', [['#e08a9a', '#f0b8c0'], ['#f0e6e0', '#e0a0a8'], ['#d04a60', '#e88a90']], 0.9)); at('poppy', clump('poppy', [['#d23a24', '#7a1410'], ['#e05a34', '#8a1a10'], ['#d23a24', '#7a1410']], 0.75));
    at('sprig', (w, h) => { for (let i = 0; i < 150; i++) { const t = Math.pow(R(), 0.8), y = h - t * h * 0.86, sp = w * 0.40 * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.92)) * (R() < 0.5 ? -1 : 1) * Math.sqrt(R()), x = w / 2 + sp, l = (36 + 40 * R()); brush(c, [[x - sp * 0.10, y], [x + sp * 0.04, y - l * 0.6], [x + sp * 0.10, y - l * 1.25]], ['#16361c', '#1f4a26', '#2c5f30', '#3d7340'][Math.floor(R() * 4)], [6, 9, 1]); } });
    const crown = (extra) => (w, h) => { for (let i = 0; i < 74; i++) { const a = R() * TAU, r = Math.sqrt(R()) * w * 0.40; leaf_(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r + 14, 34 + 22 * R(), a + 1.57 + (R() - 0.5) * 1.6, green()); } extra(w, h); };
    at('orange', crown((w, h) => { for (const [x, y] of [[0.36, 0.42], [0.62, 0.60], [0.55, 0.30]]) { shape(c, disc(x * w, y * h, 15), '#e07a1c', { proud: 1 }); shape(c, disc(x * w - 4, y * h - 5, 6), '#f0a040', {}); } })); at('roses', crown((w, h) => { for (const [x, y, k] of [[0.34, 0.40, 0], [0.60, 0.62, 1], [0.62, 0.32, 0], [0.38, 0.68, 1], [0.50, 0.50, 0]]) bloom(c, 'poppy', x * w, y * h, 0.44, R() * 6, k ? '#f0e4dc' : '#c8283a', k ? '#e8b8b8' : '#8a1020', { proud: 1 }); }));
    at('garland', (w, h) => { for (let i = 0; i < 16; i++) { const x = (i + 0.5) * w / 16, q = i % 4 === 3, a = q ? '#e0b020' : '#e07818'; for (let k = 0; k < 14; k++) { const t = k / 14 * TAU; shape(c, disc(x + Math.cos(t) * 13, h / 2 + Math.sin(t) * 24, 8.5), k % 2 ? a : (q ? '#f0c840' : '#f09030'), { proud: 1 }); } shape(c, disc(x, h / 2, 16), q ? '#f0c840' : '#e88420', { proud: 1 }); shape(c, disc(x, h / 2, 7), q ? '#c89010' : '#b85008', {}); } });
    at('pad', (w, h) => { c.at(w / 2, h / 2, 1); c.g.save(); const p = new Path2D(); p.moveTo(0, 0); for (let i = 0; i <= 60; i++) { const a = 0.16 + i / 60 * (TAU - 0.32), r = w * 0.46 * (1 + 0.012 * Math.sin(a * 9)); p.lineTo(Math.cos(a) * r, Math.sin(a) * r); } p.closePath(); shape(c, p, '#2c6236', { proud: 1 }); for (let i = 0; i < 17; i++) { const a = 0.3 + i / 17 * (TAU - 0.4); brush(c, [[0, 0], [Math.cos(a) * w * 0.24, Math.sin(a) * w * 0.24], [Math.cos(a) * w * 0.43, Math.sin(a) * w * 0.43]], '#5a9a58', [3, 2, 1], {}); } c.g.restore(); });
    at('lotus', (w, h) => { c.at(w / 2, h / 2, w / 110); petals(c, 9, '#e8a8c0', '#d06a90', { proud: 1 }, 4, 50, 15); petals(c, 8, '#f0c0d0', '#e090b0', { proud: 1 }, 2, 36, 12); petals(c, 6, '#f8dce4', '#f0b8c8', { proud: 1 }, 0, 22, 9); shape(c, disc(0, 0, 9), '#e0b840', { proud: 1 }); });
    at('grass', (w, h) => { for (let i = 0; i < 260; i++) { const x = R() * w, l = h * (0.35 + 0.6 * R()), a = (R() - 0.5) * 0.7; brush(c, [[x, h], [x + a * l * 0.4, h - l * 0.6], [x + a * l, h - l]], green(), [6, 5, 1]); } });
    res.plants = c.a;
  }
  // walls for the distance. Metres; y up from the foot
  function wall(W, H, px, ground, fn) { const c = pair(Math.round(W * px), Math.round(H * px), ground); c.at(W / 2 * px, H * px, px, -px); fn(c); return c; }
  const rect = (c, x0, x1, y0, y1, w, col) => { bar(c, x0, y0, w, y1 - y0, col); bar(c, x1 - w, y0, w, y1 - y0, col); bar(c, x0, y1 - w, x1 - x0, w, col); };
  // corners beside an arch, filled with an arabesque; and a running vine up, over and down a frame
  const corners = (c, x, y, s, st, o) => { for (const q of [-1, 1]) { c.save(); c.at(q * x, y, -q, -1); arabesque(c, s, st, o); c.restore(); } };
  function frame(c, x, y0, y1, w, o) { const k = w * 0.8 / 224, m = 224 * k * 1.15; const run_ = (L, i0) => { const n = Math.max(1, Math.round(L / m)); for (let i = 0; i < n; i++) { c.save(); c.at(i * L / n, 0, k); B.vine(c, L / n / k, 224, (i + i0) % 8); c.restore(); } }; for (const q of [-1, 1]) { c.save(); c.at(q > 0 ? x + w * 0.9 : -x - w * 0.1, y0, 1, 1, Math.PI / 2); run_(y1 - y0, 0); c.restore(); } c.save(); c.at(-x, y1 + w * 0.1, 1); run_(2 * x, 3); c.restore(); }
  if (name === 'pishtaq') {
    const c = wall(20.4, 33, 44, 'w', (c) => {
      rect(c, -9.6, 9.6, 0.8, 31.6, 0.14, 'k'); rect(c, -9.1, 9.1, 0.8, 24.6, 0.10, 'k'); rect(c, -7.3, 7.3, 0.8, 22.8, 0.12, 'k'); frame(c, 7.4, 0.8, 22.9, 1.55); bar(c, -9.6, 24.9, 19.2, 0.12, 'k'); bar(c, -9.6, 25.25, 19.2, 0.08, 'c'); bar(c, -9.6, 28.05, 19.2, 0.08, 'c'); { const k = 2.4 / 224, n = 7, m = 18.8 / n / k; for (let i = 0; i < n; i++) { c.save(); c.at(-9.4 + i * m * k, 28.0, k, -k); B.vine(c, m, 224, (i * 5) % 8); c.restore(); } } for (let i = 0; i < 22; i++) { c.save(); c.at(-9.4 + (i + 0.5) * 18.8 / 22, 28.35, 1); shape(c, [[-0.36, 0, 1], [-0.40, 1.3], [0, 2.9, 1], [0.40, 1.3], [0.36, 0, 1]], '#d6d0c3', { proud: 1 }); shape(c, [[-0.18, 0.2, 1], [-0.22, 1.1], [0, 2.1, 1], [0.22, 1.1], [0.18, 0.2, 1]], '#ebe7de', { proud: 1 }); c.restore(); } corners(c, 6.9, 22.2, 7.2, 'g', { w: 2.6 });
    }); res.pishtaq = c.a;
  }
  if (name === 'bay') { const c = wall(10.45, 10.75, 96, 'w', (c) => { rect(c, -4.8, 4.8, 0.9, 10.1, 0.10, 'k'); rect(c, -4.55, 4.55, 0.9, 9.85, 0.05, 'c'); corners(c, 4.3, 9.6, 3.6, 'g', { w: 2.6 }); for (const q of [-1, 1]) for (const y of [1.0, 4.0]) { c.save(); c.at(q * 4.0, y, 0.0052, -0.0052); for (const [a, k] of [[0, 1], [-0.5, 0.7], [0.5, 0.7]]) { brush(c, [[0, 0], [Math.sin(a) * 90, -Math.cos(a) * 260 * k], [Math.sin(a) * 150, -Math.cos(a) * 440 * k]], '#d2cbbb', [14, 11, 8], {}); bloom(c, 'tulip', Math.sin(a) * 150, -Math.cos(a) * 440 * k, 1.0, a, '#d2cbbb', '#c6beac'); } c.restore(); } }); res.bay = c.a; }
  if (name === 'gateart') { const c = wall(20.8, 30, 40, 's', (c) => { bar(c, -9.7, 0.8, 19.4, 28.4, 'w'); bar(c, -9.2, 0.8, 18.4, 27.9, 's'); bar(c, -8.9, 0.8, 17.8, 25.0, 'w'); frame(c, 7.2, 0.8, 24.0, 1.6); bar(c, -7.0, 0.8, 14, 23.0, 's'); rect(c, -6.9, 6.9, 0.8, 23.6, 0.12, 'k'); corners(c, 6.6, 23.2, 7.0, 'w', { w: 2.8, leaf: 'w', leaf2: 'S', flowers: ['w', 'y', 'c', 'w'] }); }); res.gateart = c.a; }
  return res;
}
module.exports = { BANDS, SPOTS, FLOOR, TABLE, LEAVES, ARCH };
if (require.main === module) run(process.argv[2], draw, process.argv[3] ? process.argv[3].split(',') : ['art', 'floor', 'table', 'jali', 'plants', 'pishtaq', 'bay', 'gateart'], [BANDS, SPOTS, FLOOR, TABLE, LEAVES, ARCH]);
