'use strict';
// Giza's drawn pictures: node pictures.js OUT [art,ring,table,plants,wall]
//   art     the bands every carved and painted stone is cut from (BANDS below), 2048 wide, repeating, and
//           under them single things (SPOTS)
//   ring    one side of the painted pool round the table      table   one side of the inlaid table top
//   plants  what is to be cut out: palm frond, papyrus, reeds, lotus
// <name>.png is the paint. <name>-m.png tells surfaces.py how it is worked: red what is sunk into the stone,
// green what stands proud of it, blue the lines cut inside a figure (table: red gold, green glazed stone).
// The columns carry the names of the king of the day: Nebkheperure, Tutankhamun, ruler of Heliopolis.
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const out = process.argv[2];
const BANDS = { scene: [0, 520], names: [520, 280], line: [800, 144], lotus: [944, 112], ties: [1056, 64], leaves: [1120, 176], sheath: [1296, 208], wings: [1504, 208] };   // top and height
const SPOTS = { frond: [0, 1712, 320, 336], amulets: [336, 1712, 1024, 160], feathers: [1376, 1712, 672, 336], petals: [336, 1880, 1024, 88], stone: [336, 1976, 336, 72], gold: [688, 1976, 336, 72], lapis: [1040, 1976, 320, 72] };   // left, top, width, height
const HIGH = 2048;

async function draw(only, BANDS, SPOTS, HIGH) {
  const TAU = Math.PI * 2, res = {}; let S = 7;
  const R = () => { S = (S + 0x6D2B79F5) | 0; let t = Math.imul(S ^ (S >>> 15), 1 | S); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const C = { b: '#1d4a86', t: '#2a8a8f', g: '#2f7349', r: '#a2371f', y: '#d19c31', w: '#efe3c6', k: '#231711', s: '#9c5130', o: '#c67a35', l: '#7fb2b4', f: '#dcae62', p: '#6d8f45' };
  // a pair of canvases: paint, and how the stone is worked
  function pair(w, h, ground) {
    const [a, b] = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }), g = a.getContext('2d'), m = b.getContext('2d');
    if (ground) { g.fillStyle = ground; g.fillRect(0, 0, w, h); } m.fillStyle = '#000'; m.fillRect(0, 0, w, h); m.globalCompositeOperation = 'lighter';
    for (const q of [g, m]) { q.lineCap = 'round'; q.lineJoin = 'round'; }
    return { a, b, g, m, w, h, save() { g.save(); m.save(); }, restore() { g.restore(); m.restore(); }, at(x, y, k, ky, turn) { for (const q of [g, m]) { q.translate(x, y); if (turn) q.rotate(turn); q.scale(k, ky === undefined ? k : ky); } }, clip(p) { g.clip(p); m.clip(p); } };
  }
  // a smooth closed line through points [x, y]; a third value makes that point a corner
  function smooth(pts, open) {
    const n = pts.length, p = new Path2D(), P = (i) => pts[open ? Math.max(0, Math.min(n - 1, i)) : (i + n) % n], T = (i) => { const q = P(i); if (q[2]) return [0, 0]; const a = P(i - 1), b = P(i + 1); return [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6]; };
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (open ? n - 1 : n); i++) { const a = P(i), b = P(i + 1), s = T(i), t = T(i + 1); p.bezierCurveTo(a[0] + s[0], a[1] + s[1], b[0] - t[0], b[1] - t[1], b[0], b[1]); }
    if (!open) p.closePath(); return p;
  }
  const asPath = (d) => (d instanceof Path2D ? d : Array.isArray(d) ? smooth(d) : new Path2D(d));
  const SUNK = '#f00', PROUD = '#0f0', LINE = '#00f';
  let depth = 1;                                               // how deep what follows is cut
  const tone = (c) => (c === SUNK ? `rgb(${255 * depth | 0},0,0)` : c === LINE ? `rgb(0,0,${200 * depth | 0})` : `rgb(0,${255 * depth | 0},0)`);
  // a painted shape let into the stone (or standing proud of it), with a dark contour
  function shape(c, d, col, o) {
    o = o || {}; const p = asPath(d); c.g.fillStyle = C[col] || col; c.g.fill(p, o.rule || 'nonzero'); c.m.fillStyle = tone(o.proud ? PROUD : SUNK); if (!o.flush) c.m.fill(p, o.rule || 'nonzero');
    if (o.line !== 0) { c.g.lineWidth = o.line || 1.6; c.g.strokeStyle = o.edge || 'rgba(42,18,10,.62)'; c.g.stroke(p); } return p;
  }
  function line(c, d, col, w, o) { o = o || {}; const p = d instanceof Path2D ? d : Array.isArray(d) ? smooth(d, true) : new Path2D(d); c.g.strokeStyle = C[col] || col; c.g.lineWidth = w; c.g.stroke(p); c.m.strokeStyle = tone(o.sunk ? SUNK : LINE); c.m.lineWidth = w; if (!o.flush) c.m.stroke(p); }
  const disc = (x, y, r, ry) => { const p = new Path2D(); p.ellipse(x, y, r, ry || r, 0, 0, TAU); return p; };
  const box = (x, y, w, h, r) => { const p = new Path2D(); if (r) p.roundRect(x, y, w, h, r); else p.rect(x, y, w, h); return p; };

  // ---- signs, each in a box 100 by 100, looking left --------------------------------------------------------
  const G = {
    sun(c) { shape(c, disc(50, 50, 38), 'r', { line: 5, edge: C.y }); shape(c, disc(50, 50, 9), 'y', { flush: 1 }); },
    scarab(c) {
      for (const q of [-1, 1]) { line(c, [[50 + q * 20, 42], [50 + q * 34, 30], [50 + q * 30, 14]], 'k', 5, { sunk: 1 }); line(c, [[50 + q * 24, 60], [50 + q * 42, 60], [50 + q * 46, 76]], 'k', 5, { sunk: 1 }); line(c, [[50 + q * 20, 78], [50 + q * 34, 86], [50 + q * 30, 99]], 'k', 5, { sunk: 1 }); }
      shape(c, [[50, 36], [70, 42], [78, 62], [70, 86], [50, 96], [30, 86], [22, 62], [30, 42]], 'b'); shape(c, [[26, 40], [32, 24], [50, 19], [68, 24], [74, 40], [50, 45]], 't'); shape(c, [[36, 22], [38, 8, 1], [44, 12, 1], [50, 6, 1], [56, 12, 1], [62, 8, 1], [64, 22], [50, 25]], 'b');
      line(c, 'M50 46 L50 94', 'k', 2.6); line(c, 'M28 44 C40 50 60 50 72 44', 'k', 2.6); line(c, [[36, 54], [32, 68], [38, 84]], 'l', 1.6); line(c, [[64, 54], [68, 68], [62, 84]], 'l', 1.6);
    },
    many(c) { for (const x of [22, 50, 78]) shape(c, box(x - 6, 22, 12, 56, 4), 'r'); },
    basket(c) { shape(c, 'M2 40 L98 40 C94 78 74 92 50 92 C26 92 6 78 2 40Z', 'p'); for (let i = 0; i < 9; i++) line(c, `M${10 + i * 10} 44 L${22 + i * 7} ${84 - Math.abs(i - 4) * 5}`, i % 2 ? 'y' : 'g', 3); line(c, 'M2 41 L98 41', 'k', 3); },
    reed(c) { shape(c, [[47, 99, 1], [47, 52, 1], [40, 40], [36, 20], [46, 4], [58, 2, 1], [62, 18], [60, 36], [54, 50, 1], [54, 99, 1]], 'g'); line(c, [[50, 50], [50, 28], [56, 8]], 'k', 2.2); for (let i = 0; i < 4; i++) line(c, `M${50} ${42 - i * 8} L${59} ${34 - i * 8}`, 'k', 1.5); },
    game(c) { shape(c, box(2, 46, 96, 38, 2), 'w'); for (let i = 1; i < 10; i++) line(c, `M${2 + i * 9.6} 46 L${2 + i * 9.6} 84`, 'k', 1.8); for (const y of [58.6, 71.3]) line(c, `M2 ${y} L98 ${y}`, 'k', 1.8); for (let i = 0; i < 9; i++) shape(c, [[5 + i * 10.4, 46, 1], [6.4 + i * 10.4, 36], [5.6 + i * 10.4, 29], [9 + i * 10.4, 25], [12.4 + i * 10.4, 29], [11.6 + i * 10.4, 36], [13 + i * 10.4, 46, 1]], i % 2 ? 'b' : 'y', { line: 1 }); },
    water(c) { const p = []; for (let i = 0; i <= 12; i++) p.push([2 + i * 8, i % 2 ? 38 : 58, 1]); for (let i = 12; i >= 0; i--) p.push([2 + i * 8, i % 2 ? 48 : 68, 1]); shape(c, p, 'b'); },
    loaf(c) { shape(c, 'M12 78 C12 24 88 24 88 78Z', 'y'); line(c, 'M24 70 C28 44 72 44 76 70', 'o', 2.4); },
    chick(c) {
      shape(c, [[22, 34], [6, 42, 1], [21, 45], [24, 58], [36, 74], [56, 78], [78, 70], [97, 74, 1], [84, 58], [62, 42], [50, 28], [42, 14], [28, 14]], 'y'); shape(c, [[44, 46], [60, 48], [78, 62], [62, 68], [46, 60]], 'r', { flush: 1 });
      for (const x of [48, 60]) { line(c, `M${x} 76 L${x} 96 L${x - 14} 98`, 'r', 4.4, { sunk: 1 }); } shape(c, disc(31, 25, 4), 'k', { flush: 1, line: 0 }); line(c, 'M50 50 C58 58 66 60 74 62', 'k', 2);
    },
    ankh(c) { shape(c, 'M50 52 C36 40 27 30 27 18 C27 -4 73 -4 73 18 C73 30 64 40 50 52Z M50 40 C58 32 62 26 62 18 C62 6 38 6 38 18 C38 26 42 32 50 40Z', 'y', { rule: 'evenodd' }); shape(c, 'M44 50 L56 50 L60 99 L40 99Z', 'y'); shape(c, 'M16 46 L46 50 L46 58 L16 62Z M84 46 L54 50 L54 58 L84 62Z', 'y'); shape(c, box(43, 47, 14, 13, 2), 'r', { flush: 1 }); },
    crook(c) { line(c, [[46, 99], [46, 60], [46, 26], [54, 8], [70, 6], [76, 18], [68, 28]], 'y', 10, { sunk: 1 }); for (let y = 34; y < 96; y += 14) line(c, `M41 ${y} L51 ${y}`, 'b', 5); },
    pillar(c) { shape(c, 'M36 98 L40 22 L60 22 L64 98Z', 'r'); shape(c, box(30, 14, 40, 9), 'w'); shape(c, box(45, 2, 10, 13), 'y'); line(c, 'M46 28 L44 94 M54 28 L56 94', 'k', 2); shape(c, box(28, 90, 44, 8), 'w', { flush: 1 }); },
    sedge(c) { line(c, 'M50 99 L50 22', 'g', 6, { sunk: 1 }); for (const [y, l] of [[78, 26], [60, 30], [42, 26]]) for (const q of [-1, 1]) line(c, [[50, y], [50 + q * l * 0.6, y - 10], [50 + q * l, y - 4]], 'g', 5, { sunk: 1 }); shape(c, [[50, 30], [38, 20], [42, 4], [50, 12, 1], [58, 4], [62, 20]], 'y'); },
    bee(c) {
      shape(c, [[36, 44], [40, 10], [58, 4], [56, 24], [48, 46]], 'w'); shape(c, [[44, 46], [58, 14], [76, 10], [70, 30], [54, 50]], 'l'); shape(c, [[30, 46], [44, 44], [54, 50], [70, 52], [90, 66], [98, 82, 1], [80, 80], [60, 70], [42, 66], [30, 60]], 'y'); shape(c, [[30, 46], [18, 44], [10, 52], [14, 62], [30, 60]], 'k');
      for (const x of [58, 68, 78]) line(c, `M${x} ${50 + (x - 58) * 0.45} L${x - 4} ${70 + (x - 58) * 0.4}`, 'k', 4); for (const x of [30, 40, 52]) line(c, [[x, 62], [x - 6, 78], [x - 16, 84]], 'k', 3.2, { sunk: 1 }); line(c, 'M12 50 C4 42 4 34 10 28 M16 48 C12 38 14 30 20 26', 'k', 2.4);
    },
    duck(c) {
      shape(c, [[24, 14], [10, 18], [2, 24, 1], [16, 28], [22, 38], [18, 54], [30, 70], [52, 74], [72, 64], [98, 58, 1], [80, 50], [56, 44], [38, 42], [36, 28], [34, 18]], 'b'); shape(c, [[40, 48], [58, 50], [82, 58], [60, 66], [42, 60]], 'w', { flush: 1 });
      for (const x of [42, 54]) line(c, `M${x} 72 L${x} 95 L${x - 13} 98 M${x} 95 L${x + 7} 98`, 'r', 4.2, { sunk: 1 }); shape(c, disc(24, 20, 3), 'y', { flush: 1, line: 0 }); for (let i = 0; i < 4; i++) line(c, `M${48 + i * 8} 52 L${52 + i * 9} 62`, 'k', 1.8);
    },
    feather(c) { shape(c, [[46, 99, 1], [45, 52], [40, 30], [46, 8], [60, 2], [72, 12], [70, 24], [62, 20], [60, 30], [62, 54], [54, 70], [53, 99, 1]], 'w'); line(c, [[50, 98], [50, 60], [50, 30], [58, 12]], 'k', 2.6); for (let i = 0; i < 6; i++) line(c, `M50 ${64 - i * 8} L${60} ${56 - i * 8}`, i % 2 ? 'r' : 'g', 2.6); },
    djed(c) { shape(c, 'M38 98 L42 36 L58 36 L62 98Z', 'g'); for (let i = 0; i < 4; i++) shape(c, box(24, 4 + i * 10, 52, 6.6, 3), i % 2 ? 'y' : 'b'); for (const y of [46, 52]) line(c, `M41 ${y} L59 ${y}`, 'y', 2.6); shape(c, box(30, 92, 40, 7), 'r'); },
    was(c) { line(c, [[52, 14], [50, 40], [50, 88]], 'y', 7, { sunk: 1 }); line(c, 'M50 86 L41 98 M50 86 L59 98', 'y', 6, { sunk: 1 }); shape(c, [[54, 20], [40, 22], [20, 24], [18, 16], [34, 12], [46, 4, 1], [50, 8], [60, 2, 1], [58, 12]], 'y'); },
    good(c) { line(c, 'M50 6 L50 58', 'r', 7, { sunk: 1 }); line(c, 'M32 16 L68 16', 'r', 6, { sunk: 1 }); line(c, 'M36 28 L64 28', 'r', 5, { sunk: 1 }); shape(c, [[50, 48], [68, 56], [72, 78], [60, 95], [50, 98], [40, 95], [28, 78], [32, 56]], 'r'); line(c, 'M50 58 L50 92', 'y', 3); },
    eye(c) { line(c, [[4, 34], [28, 14], [62, 12], [97, 32]], 'k', 7.5, { sunk: 1 }); shape(c, [[2, 48], [28, 30], [58, 28], [96, 44, 1], [66, 58], [34, 60]], 'w', { line: 5, edge: C.k }); shape(c, disc(50, 44, 13.5), 'b', { flush: 1, line: 2.6 }); shape(c, disc(50, 44, 6), 'k', { flush: 1, line: 0 }); line(c, 'M42 60 C42 74 38 84 32 92 L44 78', 'k', 6, { sunk: 1 }); line(c, [[54, 60], [66, 76], [84, 84], [94, 74], [88, 64], [80, 70]], 'k', 5.4, { sunk: 1 }); },
    mouth(c) { shape(c, 'M2 52 C24 30 76 30 98 52 C76 74 24 74 2 52Z', 'r'); line(c, 'M10 52 C34 47 66 47 90 52', 'k', 3); },
    owl(c) {
      shape(c, [[34, 10, 1], [44, 14], [58, 14], [68, 9, 1], [71, 26], [78, 42], [82, 60], [92, 84], [80, 88], [70, 72], [56, 80], [40, 78], [32, 60], [30, 40], [30, 24]], 'y'); shape(c, [[50, 40], [72, 46], [80, 62], [70, 72], [56, 64]], 'o', { flush: 1 }); for (const x of [42, 59]) { shape(c, disc(x, 24, 7), 'w', { flush: 1 }); shape(c, disc(x, 24, 3.4), 'k', { flush: 1, line: 0 }); }
      shape(c, 'M47 28 L54 28 L50 37Z', 'k', { flush: 1, line: 0 }); for (const x of [46, 58]) line(c, `M${x} 78 L${x} 95 L${x - 12} 98 M${x} 95 L${x + 6} 98`, 'y', 5, { sunk: 1 }); for (let i = 0; i < 4; i++) line(c, `M${40 + i * 5} ${46 + i * 3} L${44 + i * 6} ${58 + i * 3}`, 'k', 1.7);
    },
    vulture(c) { shape(c, [[14, 22], [4, 30, 1], [16, 34], [26, 34], [30, 48], [36, 66], [54, 76], [74, 74], [90, 96, 1], [96, 84], [88, 62], [70, 40], [50, 32], [38, 22], [28, 12], [18, 13]], 'b'); shape(c, [[42, 42], [62, 48], [84, 74], [64, 66], [46, 58]], 'r', { flush: 1 }); for (const x of [48, 60]) line(c, `M${x} 74 L${x} 95 L${x - 12} 98 M${x} 95 L${x + 6} 98`, 'y', 4.6, { sunk: 1 }); shape(c, disc(22, 20, 3), 'w', { flush: 1, line: 0 }); for (let i = 0; i < 4; i++) line(c, `M${52 + i * 7} ${50 + i * 4} L${56 + i * 8} ${62 + i * 4}`, 'k', 1.8); },
    viper(c) { line(c, [[98, 62], [80, 54], [66, 66], [50, 74], [34, 64], [26, 48], [18, 42]], 'y', 10, { sunk: 1 }); shape(c, [[24, 34], [8, 40], [2, 47, 1], [12, 52], [26, 52], [32, 44]], 'y'); line(c, 'M16 38 L10 26 M22 37 L20 24', 'k', 3.4, { sunk: 1 }); for (let i = 0; i < 5; i++) shape(c, disc(40 + i * 11, 68 + Math.sin(i * 1.7) * 5, 2.4), 'k', { flush: 1, line: 0 }); },
    hand(c) { shape(c, [[98, 50, 1], [98, 66, 1], [62, 68], [36, 72], [8, 74], [2, 66], [10, 61], [30, 60], [6, 56], [4, 49], [14, 47], [34, 50], [46, 48], [38, 38], [44, 30], [56, 38], [68, 48]], 's'); line(c, 'M14 54 L36 56 M14 67 L36 65', 'k', 2.2); },
    leg(c) { shape(c, [[56, 2, 1], [76, 2, 1], [74, 30], [72, 60], [74, 84], [80, 96, 1], [22, 98, 1], [14, 92], [30, 86], [52, 78], [56, 52], [54, 26]], 's'); line(c, 'M20 94 L30 94', 'k', 2); },
    house(c) { shape(c, 'M6 22 L94 22 L94 80 L62 80 L62 68 L82 68 L82 34 L18 34 L18 80 L6 80Z', 'b'); },
    sieve(c) { shape(c, disc(50, 50, 36), 'g', { line: 4 }); for (const d of [-20, -7, 7, 20]) { const w = Math.sqrt(33 * 33 - d * d); line(c, `M${50 - w} ${50 + d} L${50 + w} ${50 + d}`, 'k', 3); } },
    cloth(c) { line(c, [[40, 98], [40, 60], [42, 20], [54, 8], [64, 20], [64, 48]], 'r', 11, { sunk: 1 }); },
    falcon(c) {
      shape(c, [[24, 14], [14, 24], [12, 32, 1], [22, 30], [28, 36], [26, 54], [36, 70], [50, 76], [66, 74], [92, 97, 1], [96, 88], [78, 60], [58, 36], [48, 20], [36, 11]], 'b'); shape(c, [[42, 38], [58, 46], [84, 80], [62, 70], [44, 58]], 't', { flush: 1 }); shape(c, [[24, 32], [32, 34], [40, 58], [40, 70], [30, 58]], 'w', { flush: 1, line: 1 });
      for (const x of [44, 56]) line(c, `M${x} 74 L${x} 94 L${x - 13} 98 M${x} 94 L${x + 7} 98`, 'y', 5, { sunk: 1 }); shape(c, disc(27, 22, 4), 'y', { flush: 1, line: 1.4 }); line(c, 'M26 27 L30 36', 'k', 3); for (let i = 0; i < 4; i++) line(c, `M${50 + i * 7} ${48 + i * 7} L${54 + i * 7} ${62 + i * 5}`, 'k', 1.8);
    },
    cobra(c) { line(c, [[92, 96], [70, 98], [58, 88], [70, 76], [60, 64]], 'g', 8, { sunk: 1 }); shape(c, [[36, 10], [22, 14], [12, 20, 1], [24, 25], [28, 34], [24, 50], [30, 70], [46, 84], [62, 82], [64, 66], [58, 44], [52, 22], [44, 11]], 'y'); shape(c, [[30, 34], [44, 32], [52, 52], [50, 72], [38, 70], [30, 52]], 'b', { flush: 1 }); for (let i = 0; i < 4; i++) line(c, `M31 ${42 + i * 8} L51 ${42 + i * 8}`, 'r', 2.6); shape(c, disc(29, 17, 2.6), 'k', { flush: 1, line: 0 }); },
    flag(c) { line(c, 'M44 99 L44 6', 'y', 7, { sunk: 1 }); shape(c, [[46, 6, 1], [84, 16, 1], [82, 30], [62, 28], [47, 30, 1]], 'g'); for (let y = 40; y < 96; y += 12) line(c, `M40 ${y} L48 ${y}`, 'r', 3); },
    given(c) { shape(c, 'M50 6 L78 97 L22 97Z', 'w'); shape(c, 'M50 44 L64 97 L36 97Z', 'r', { flush: 1 }); },
    lands(c) { for (const y of [26, 58]) { shape(c, box(4, y, 92, 12, 6), 'r'); for (const x of [24, 50, 76]) shape(c, disc(x, y + 20, 4), 'k', { line: 0 }); } },
    gold(c) { shape(c, 'M6 28 C20 60 80 60 94 28 L90 52 C74 74 26 74 10 52Z', 'y'); for (let i = 0; i < 6; i++) shape(c, disc(20 + i * 12, 70 + Math.sin((i + 0.5) / 6 * Math.PI) * 6, 4), 'y', { line: 1 }); },
  };
  // a sign put down at x, y, `s` wide; flip: looking right
  function sign(c, n, x, y, s, flip, high) { c.save(); c.at(x + (flip ? s : 0), y, (flip ? -1 : 1) * s / 100, (high || s) / 100); G[n](c); c.restore(); }
  // a royal ring standing on its bar, with rows of signs in it: [['sun'], ['reed', ['game', 'water']]]
  function ring(c, x, y, w, h, rows, flip) {
    shape(c, box(x, y, w, h, w * 0.5), 'f', { line: 0 }); c.g.strokeStyle = C.b; c.g.lineWidth = w * 0.085; c.g.stroke(box(x, y, w, h, w * 0.5)); c.m.strokeStyle = tone(LINE); c.m.lineWidth = w * 0.03; for (const k of [0.045, -0.045]) c.m.stroke(box(x + w * k, y + w * k, w * (1 - 2 * k), h - 2 * w * k, w * 0.5));
    shape(c, box(x - w * 0.06, y + h + w * 0.02, w * 1.12, w * 0.12, w * 0.05), 'b'); const total = rows.reduce((s, r) => s + (r.h || 1), 0), y0 = y + w * 0.20, H = h - w * 0.36; let yy = y0;
    for (const r of rows) { const rh = H * (r.h || 1) / total, L = r.s || r, n = L.length, iw = w * (r.w || 0.70), cell = Math.min(iw / n, rh * 1.02); L.forEach((q, i) => { const k = flip ? n - 1 - i : i, cx = x + w / 2 + (k - (n - 1) / 2) * cell; if (Array.isArray(q)) q.forEach((e, j) => sign(c, e, cx - cell * 0.47, yy + rh * (j / q.length) + rh * 0.02, cell * 0.94, flip, rh / q.length * 0.96)); else sign(c, q, cx - cell * 0.46, yy + rh * 0.03, cell * 0.92, flip, Math.min(rh * 0.94, cell * 1.25)); }); yy += rh; }
  }
  const THRONE = [{ s: ['sun'], h: 0.8 }, { s: ['scarab'], h: 1.25 }, { s: ['many'], h: 0.55 }, { s: ['basket'], h: 0.7 }];
  const NAME = [{ s: ['reed', ['game', 'water']], h: 1.05, w: 0.74 }, { s: ['loaf', 'chick', 'loaf'], h: 0.8, w: 0.74 }, { s: ['ankh'], h: 1.05 }, { s: ['crook', 'pillar', 'sedge'], h: 1, w: 0.74 }];

  // ---- figures in the old canon: eighteen fists from the sole to the brow -------------------------------------
  // o: head (blue, nemes, white, falcon, jackal, horns, plumes), skin, arms (offer, sceptre, raise), dress
  function figure(c, x, y, u, flip, o) {
    c.save(); c.at(x, y, (flip ? -1 : 1) * u, -u); const lw = 0.09, L = (d, col, w, q) => line(c, d, col, w || lw, q), F = (d, col, q) => shape(c, d, col, Object.assign({ line: lw }, q)); const sk = o.skin || 's', robe = o.dress;
    // staff behind the hand
    if (o.arms === 'sceptre') { L([[5.3, 0.1], [5.3, 16.2]], 'y', 0.34, { sunk: 1 }); L('M5.3 0.5 L4.9 0 M5.3 0.5 L5.7 0', 'y', 0.24, { sunk: 1 }); F([[5.1, 16.0], [5.5, 17.0], [6.9, 16.5], [6.9, 16.9], [5.9, 17.5], [5.4, 18.0, 1], [5.2, 17.6], [4.7, 17.9, 1], [4.95, 16.9]], 'y'); }
    // the arm on the far side, then legs, body, clothes
    if (o.arms === 'sceptre') F([[2.6, 15.8], [3.4, 15.2], [3.9, 13.4], [4.4, 12.5], [5.6, 12.7], [5.7, 12.0], [4.2, 11.6], [3.3, 12.4], [2.6, 14.0]], sk);
    else if (o.arms === 'offer') { F([[2.5, 15.8], [3.3, 15.0], [3.7, 13.4], [4.6, 13.0], [6.4, 14.5], [6.7, 14.0], [4.9, 12.2], [3.6, 12.2], [2.7, 13.6]], sk); }
    else F([[2.5, 15.8], [3.4, 15.2], [4.1, 14.2], [5.6, 16.8], [5.5, 18.0], [6.0, 18.1], [6.4, 16.6], [4.7, 13.0], [3.6, 12.8], [2.6, 14.2]], sk);
    if (robe) {
      for (const [a, b] of [[-1.9, 1.0], [0.4, 3.6]]) F([[a, 0.1, 1], [a - 0.05, 0.7], [a + 0.6, 1.3], [a + 1.4, 1.2], [b, 0.5], [b + 0.3, 0.1, 1]], sk);
      F([[-1.55, 13.9], [-1.25, 12.2], [-1.9, 10.2], [-1.75, 6.0], [-1.6, 1.3, 1], [1.7, 1.3, 1], [1.7, 6.0], [1.75, 9.6], [1.15, 12.2], [1.6, 13.9], [0.4, 13.8]], robe); for (const h of [2.0, 13.6, 12.4]) L(`M${h < 3 ? -1.6 : -1.35} ${h} L${h < 3 ? 1.7 : 1.4} ${h}`, 'y', 0.34); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) shape(c, disc(-1.15 + j * 0.78 + (i % 2) * 0.2, 3.4 + i * 1.45, 0.13), 'y', { flush: 1, line: 0 });
    } else {
      F([[-3.4, 0.05, 1], [-3.35, 0.55], [-2.85, 1.2], [-3.05, 3.6], [-2.5, 6.0], [-1.9, 9.0, 1], [1.0, 9.0, 1], [-0.9, 6.2], [-1.6, 4.0], [-2.0, 1.3], [-0.7, 0.55], [-0.35, 0.05, 1]], sk); F([[1.5, 0.05, 1], [1.5, 0.6], [1.95, 1.3], [1.35, 3.8], [0.9, 6.0], [-0.8, 9.0, 1], [1.9, 9.0, 1], [2.5, 6.2], [2.75, 4.0], [2.8, 1.35], [4.3, 0.55], [4.75, 0.05, 1]], sk);
      L([[1.55, 6.3], [1.9, 5.9], [2.2, 6.2]], 'k', 0.08); L([[-1.6, 6.3], [-1.3, 5.9], [-1.0, 6.2]], 'k', 0.08);
      if (o.tail !== 0) L([[-1.5, 10.4], [-2.6, 8.6], [-3.3, 5.0], [-3.7, 2.0]], 'w', 0.34, { sunk: 1 });
    }
    F([[-1.35, 10.9, 1], [-1.45, 12.4], [-2.3, 14.4], [-3.15, 15.2], [-2.9, 15.95], [-1.4, 16.3], [-0.7, 16.9, 1], [0.8, 16.9, 1], [1.2, 16.3], [2.7, 16.0], [3.05, 15.3], [2.2, 14.3], [1.3, 12.4], [1.25, 10.9, 1]], robe ? sk : sk);
    if (robe) F([[-1.5, 9.8, 1], [-1.3, 12.2], [-1.95, 14.0], [-1.2, 16.1, 1], [-0.6, 16.1, 1], [-0.7, 14.2], [0.8, 14.2], [0.7, 16.1, 1], [1.2, 16.1, 1], [1.9, 14.0], [1.2, 12.2], [1.5, 9.8, 1]], robe, { line: 0.05 });
    else {
      F([[-1.45, 11.1, 1], [-1.9, 9.4], [-2.7, 6.9, 1], [0.8, 6.5, 1], [3.7, 6.7, 1], [2.2, 9.6], [1.3, 11.1, 1]], o.kilt || 'w'); for (let i = 0; i < 6; i++) L(`M${1.2 - i * 0.12} ${10.6 - i * 0.1} L${3.2 - i * 0.62} 6.75`, 'k', 0.06); for (let i = 0; i < 4; i++) L(`M${-1.3 + i * 0.25} 10.5 L${-2.3 + i * 0.62} 6.9`, 'k', 0.06);
      F([[0.5, 10.8, 1], [1.2, 10.8, 1], [1.9, 6.9, 1], [0.9, 6.7, 1]], 'b', { flush: 1 }); for (let i = 0; i < 4; i++) L(`M${0.75 + i * 0.13} ${9.9 - i * 0.9} L${1.42 + i * 0.12} ${9.9 - i * 0.9}`, 'y', 0.22); F(box(-1.5, 10.75, 2.9, 0.55, 0.1), 'y', { flush: 1 }); L('M-1.45 11.02 L1.35 11.02', 'b', 0.16);
    }
    // broad collar
    F([[-1.7, 16.15], [-1.5, 15.0], [0.1, 14.35], [1.6, 15.0], [1.75, 16.15], [0.8, 16.75, 1], [-0.7, 16.75, 1]], 'y', { flush: 1 }); for (const [k, col] of [[0.0, 'b'], [0.42, 'r'], [0.8, 't']]) L([[-1.5 + k * 0.7, 16.0], [-1.25 + k * 0.6, 15.15 + k * 0.5], [0.1, 14.6 + k * 0.9], [1.35 - k * 0.6, 15.15 + k * 0.5], [1.55 - k * 0.7, 16.0]], col, 0.24);
    // the arm on the near side
    if (o.arms === 'sceptre') { F([[-2.95, 15.9], [-3.4, 14.6], [-3.3, 12.6], [-3.0, 10.4], [-2.9, 9.2], [-2.3, 9.1], [-2.3, 10.6], [-2.35, 12.6], [-2.2, 14.6]], sk); c.save(); c.at(-3.35, 9.4, 0.021, -0.021); G.ankh(c); c.restore(); L('M-2.95 9.35 L-2.2 9.45', sk, 0.42, { flush: 1 }); L('M-3.35 12.9 L-2.35 12.9 M-3.05 10.3 L-2.3 10.35', 'y', 0.3); }
    else if (o.arms === 'offer') { F([[-2.9, 15.9], [-3.1, 14.8], [-1.9, 13.2], [-0.4, 11.9], [1.2, 11.9], [5.6, 13.6], [5.4, 14.2], [1.2, 12.9], [-0.2, 13.3], [-1.6, 15.0]], sk); L('M3.9 12.9 L3.7 13.7 M-1.5 13.0 L-0.9 13.9', 'y', 0.3); for (const [px, py] of [[7.0, 14.9], [6.0, 14.3]]) { F(disc(px, py, 0.62, 0.55), 'l'); F(box(px - 0.3, py + 0.45, 0.6, 0.35, 0.1), 'l'); } }
    else { F([[-2.9, 15.9], [-3.1, 14.8], [-1.2, 13.0], [0.6, 12.4], [2.6, 14.6], [4.4, 17.0], [4.4, 18.2], [3.9, 18.3], [3.5, 17.2], [1.6, 14.6], [0.6, 13.5], [-1.4, 15.0]], sk); }
    // head
    const H = o.head, face = () => { F([[-0.9, 16.5, 1], [-0.95, 17.3], [-1.15, 18.4], [-0.7, 19.3], [0.4, 19.5], [1.25, 19.0], [1.35, 18.4], [1.72, 17.85], [1.45, 17.65], [1.5, 17.35], [1.4, 17.05], [1.05, 16.85], [0.75, 16.5, 1]], sk); L([[0.35, 18.35], [0.8, 18.55], [1.25, 18.35]], 'k', 0.11); F([[0.4, 18.12], [0.8, 18.28], [1.2, 18.1], [0.8, 17.98]], 'w', { line: 0.09, edge: C.k, flush: 1 }); F(disc(0.85, 18.13, 0.13), 'k', { flush: 1, line: 0 }); L([[0.4, 18.1], [-0.1, 18.0]], 'k', 0.11); L('M1.15 17.3 L1.45 17.32', 'k', 0.07); };
    const cobra = (px, py) => { L([[px, py], [px + 0.42, py + 0.1], [px + 0.4, py + 0.75], [px + 0.72, py + 0.85]], 'y', 0.24, { sunk: 1 }); };
    if (H === 'falcon') { F([[-1.3, 16.4, 1], [-1.35, 18.2], [-0.8, 19.3], [0.4, 19.5], [1.2, 18.9], [1.75, 18.2], [1.8, 17.7, 1], [1.2, 18.0], [0.9, 17.5], [1.0, 16.4, 1]], 'b'); F([[0.2, 18.9], [1.0, 18.7], [1.2, 18.1], [0.7, 17.4], [0.2, 17.8]], 'w', { flush: 1 }); F(disc(0.72, 18.5, 0.22), 'k', { flush: 1, line: 0 }); L([[0.7, 18.3], [0.65, 17.7], [0.35, 17.3]], 'k', 0.16); F([[-1.35, 18.4], [-1.9, 16.6], [-1.6, 14.9, 1], [-0.7, 15.0, 1], [-0.5, 16.8]], 't'); F(disc(0.0, 21.1, 1.62), 'r', { line: 0.2, edge: C.y }); cobra(1.35, 20.2); }
    else if (H === 'jackal') { F([[-1.2, 16.4, 1], [-1.2, 18.0], [-0.9, 18.8], [-0.95, 21.0, 1], [-0.2, 19.6], [0.2, 19.4], [0.3, 21.0, 1], [0.85, 19.1], [1.6, 18.5], [3.1, 17.95], [3.1, 17.5], [1.6, 17.3], [0.9, 16.9], [0.9, 16.4, 1]], 'k'); L([[0.6, 18.5], [0.95, 18.6], [1.25, 18.45]], 'y', 0.13); F([[-1.1, 18.4], [-1.9, 16.8], [-1.7, 14.7, 1], [-0.7, 14.8, 1], [-0.4, 16.8]], 'b'); for (let i = 0; i < 4; i++) L(`M-1.75 ${15.2 + i * 0.6} L-0.65 ${15.2 + i * 0.6}`, 'y', 0.12); }
    else {
      if (robe || H === 'plumes') F([[-0.6, 19.6], [0.9, 19.5], [1.3, 18.9], [0.3, 18.4], [-0.1, 17.4], [0.2, 15.4], [0.2, 14.3, 1], [-0.7, 14.3, 1], [-1.9, 15.6], [-1.9, 17.8]], H === 'plumes' ? 'y' : 'k'); face();
      if (robe) { F([[-0.2, 19.5], [0.9, 19.3], [1.3, 18.8], [0.5, 18.6], [0.1, 17.6], [0.25, 15.6], [0.2, 14.4, 1], [-0.5, 14.4, 1], [-1.75, 16.0], [-1.7, 18.2]], 'k'); L([[1.3, 18.85], [0.2, 19.0], [-1.6, 18.5]], 'y', 0.26); }
      if (H === 'blue') { F([[1.38, 18.55, 1], [1.25, 19.8], [0.75, 21.0], [-0.4, 21.6], [-1.5, 21.0], [-2.1, 19.6], [-1.7, 18.3], [-1.05, 17.1, 1], [-0.55, 17.2], [-0.5, 18.2], [0.3, 18.75]], 'b'); L([[1.38, 18.6], [0.3, 18.85], [-0.5, 18.3], [-0.6, 17.2]], 'y', 0.24); for (let i = 0; i < 11; i++) F(disc(-1.45 + (i % 4) * 0.72 + (i > 3 ? 0.3 : 0), 19.3 + Math.floor(i / 4) * 0.72, 0.13), 'y', { flush: 1, line: 0 }); cobra(1.4, 18.9); L([[-1.2, 17.2], [-1.9, 16.0], [-2.1, 14.4]], 'r', 0.24, { sunk: 1 }); }
      if (H === 'nemes') { F([[1.4, 18.6, 1], [0.9, 19.7], [-0.3, 19.9], [-1.2, 19.2], [-2.0, 17.2], [-2.3, 15.6, 1], [-0.9, 15.9], [-0.6, 14.6, 1], [0.35, 14.6, 1], [0.3, 16.6], [0.0, 17.8], [0.4, 18.6]], 'y'); for (let i = 0; i < 7; i++) L([[-2.15 + i * 0.13, 15.9 + i * 0.5], [-0.8 + i * 0.1, 16.2 + i * 0.46], [0.2, 16.4 + i * 0.42]], 'b', 0.2); for (let i = 0; i < 4; i++) L(`M-0.55 ${14.8 + i * 0.38} L0.3 ${14.8 + i * 0.38}`, 'b', 0.17); cobra(1.35, 18.9); }
      if (H === 'white') { F([[1.38, 18.5, 1], [1.1, 20.2], [0.5, 22.2], [0.15, 23.2], [-0.35, 23.5], [-0.8, 23.0], [-0.75, 21.8], [-1.5, 20.0], [-1.7, 18.2], [-1.05, 17.0, 1], [-0.5, 17.3], [-0.4, 18.3]], 'w'); cobra(1.38, 18.9); }
      if (H === 'horns') { F([[-0.7, 19.3, 1], [-0.75, 20.0, 1], [0.75, 20.0, 1], [0.8, 19.3, 1]], 'y'); F(disc(0.0, 21.5, 1.15), 'r'); F([[-0.3, 20.0], [-1.5, 20.6], [-1.7, 22.0], [-1.15, 23.3, 1], [-1.25, 22.0], [-0.9, 21.0], [0.0, 20.5], [0.9, 21.0], [1.25, 22.0], [1.15, 23.3, 1], [1.7, 22.0], [1.5, 20.6], [0.3, 20.0]], 'y'); }
      if (H === 'plumes') { F(box(-1.1, 19.3, 2.3, 0.8, 0.1), 'r'); for (const q of [-1, 1]) { F([[q * 0.05, 20.0, 1], [q * 0.05, 24.2], [q * 0.5, 24.9], [q * 1.05, 24.4], [q * 1.1, 22.0], [q * 1.0, 20.0, 1]], 't'); L(`M${q * 0.55} 20.1 L${q * 0.55} 24.4`, 'y', 0.13); for (let i = 0; i < 6; i++) L(`M${q * 0.1} ${20.7 + i * 0.6} L${q * 1.0} ${20.7 + i * 0.6}`, i % 2 ? 'r' : 'y', 0.13); } }
      if (H !== 'plumes') { F([[-0.45, 17.6], [-0.2, 18.2], [-0.02, 17.8], [-0.2, 17.2]], sk, { flush: 1 }); }
    }
    c.restore();
  }
  // a tall table heaped with offerings
  function offerings(c, x, y, u) { c.save(); c.at(x, y, u, -u); const F = (d, col, q) => shape(c, d, col, Object.assign({ line: 0.09 }, q)); F([[-1.2, 0, 1], [-0.4, 2.0], [-0.3, 5.4, 1], [0.3, 5.4, 1], [0.4, 2.0], [1.2, 0, 1]], 'o'); F(box(-2.0, 5.4, 4.0, 0.5, 0.2), 'o'); for (let i = 0; i < 5; i++) F(disc(-1.5 + i * 0.75, 6.4, 0.42, 0.5), i % 2 ? 'y' : 'w'); for (let i = 0; i < 4; i++) F([[-1.4 + i * 0.75, 6.8, 1], [-1.2 + i * 0.75, 8.2], [-0.85 + i * 0.75, 8.2], [-0.65 + i * 0.75, 6.8, 1]], i % 2 ? 'r' : 'w'); for (const q of [-1, 0, 1]) { line(c, [[q * 0.4, 8.2], [q * 1.0, 9.6], [q * 1.5, 10.4]], 'g', 0.16, { sunk: 1 }); F([[q * 1.5, 10.2, 1], [q * 1.5 - 0.7, 11.4, 1], [q * 1.5 - 0.2, 11.0], [q * 1.5, 11.8, 1], [q * 1.5 + 0.2, 11.0], [q * 1.5 + 0.7, 11.4, 1]], 't'); } c.restore(); }

  if (only === 'art') {
    const W = 2048, c = pair(W, HIGH, '#d3b27b'), B = (n) => BANDS[n], bar = (y, h, col, q) => { c.g.fillStyle = C[col] || col; c.g.fillRect(0, y, W, h); c.m.fillStyle = tone(q || PROUD); if (q !== 0) c.m.fillRect(0, y, W, h); };
    const inside = (n, fn) => { const [y, h] = B(n); c.save(); c.clip(box(0, y, W, h)); fn(y, h); c.restore(); };
    // what crosses the right edge comes in again on the left
    const round = (fn) => { for (const d of [0, -W]) { c.save(); c.at(d, 0, 1); fn(); c.restore(); } };
    inside('scene', (y0, h) => {
      const foot = y0 + h - 26, u = 19.2; bar(y0, 9, 'b'); bar(y0 + 12, 5, 'r'); bar(foot + 2, 8, 'k'); bar(foot + 11, 8, 'r'); bar(foot + 20, 6, 'y');
      // four meetings of the king with a god, two for each turn of a column
      const gods = [{ head: 'falcon', kilt: 'y' }, { head: 'horns', dress: 'r', skin: '#d9a44c' }, { head: 'jackal', kilt: 'g' }, { head: 'plumes', skin: '#3f7c93', kilt: 'w' }], crowns = ['blue', 'nemes', 'white', 'blue'], arms = ['offer', 'raise', 'offer', 'raise'];
      const TEXT = [['flag', 'good', 'basket', 'lands'], ['djed', 'was', 'ankh', 'given'], ['sun', 'falcon', 'mouth', 'loaf'], ['house', 'leg', 'water', 'sun']];
      for (let k = 0; k < 4; k++) { const x = k * 512; round(() => {
        figure(c, x + 118, foot, u, false, { head: crowns[k], arms: arms[k], kilt: 'w' }); offerings(c, x + 262, foot, u * (k % 2 ? 1 : 0.94)); figure(c, x + 402, foot, u, true, Object.assign({ arms: 'sceptre' }, gods[k]));
        // names over their heads, in narrow columns
        depth = 0.8; const t0 = y0 + 26; ring(c, x + 172, t0, 42, 104, THRONE, false); ring(c, x + 222, t0, 42, 104, NAME, false); TEXT[k].forEach((s, i) => sign(c, s, x + 274 + (i % 2) * 34, t0 + Math.floor(i / 2) * 42, 31, true)); for (const q of [166, 218, 270]) { c.g.fillStyle = C.b; c.g.fillRect(x + q - 1, t0 - 6, 2.4, 124); }
        const more = [['ankh', 'djed', 'was'], ['mouth', 'water', 'viper'], ['reed', 'good', 'mouth'], ['cloth', 'loaf', 'eye']][k]; more.forEach((s, i) => sign(c, s, x + 488, t0 + i * 38 + 130, 30, true)); [['falcon', 'loaf', 'hand'], ['vulture', 'leg', 'sieve'], ['owl', 'water', 'chick'], ['duck', 'sun', 'given']][k].forEach((s, i) => sign(c, s, x + 6, t0 + i * 38, 31, false)); depth = 1;
      }); }
    });
    inside('names', (y0, h) => {   // the king's two names under plumes, between cobras crowned with the sun
      bar(y0 + 2, 9, 'y'); bar(y0 + 14, 5, 'b'); bar(y0 + h - 19, 5, 'b'); bar(y0 + h - 11, 9, 'r');
      for (let k = 0; k < 8; k++) { const x = k * 256; round(() => {
        const y = y0 + 84; ring(c, x + 84, y, 88, 154, k % 2 ? NAME : THRONE, false); for (const q of [-1, 1]) { shape(c, [[x + 128 + q * 3, y - 4, 1], [x + 128 + q * 3, y - 48], [x + 128 + q * 14, y - 60], [x + 128 + q * 27, y - 50], [x + 128 + q * 26, y - 20], [x + 128 + q * 22, y - 4, 1]], q > 0 ? 't' : 'b'); line(c, `M${x + 128 + q * 14} ${y - 4} L${x + 128 + q * 14} ${y - 52}`, 'y', 2.4); } shape(c, disc(x + 128, y - 14, 15), 'r', { line: 3, edge: C.y });
        for (const q of [0, 1]) { const X = q ? x + 182 : x + 16; sign(c, 'cobra', X, y + 38, 60, !!q, 108); shape(c, disc(X + (q ? 40 : 20), y + 28, 15), 'r', { line: 3, edge: C.y }); }
        sign(c, 'gold', x - 34, y + 118, 68, false, 40); sign(c, k % 2 ? 'ankh' : 'was', x - 17, y + 40, 34, false, 74);
      }); }
    });
    inside('line', (y0, h) => {   // one line of writing, twice round: the king of Upper and Lower Egypt, lord of the two lands ...
      bar(y0 + 2, 7, 'r'); bar(y0 + 11, 3, 'k'); bar(y0 + h - 14, 3, 'k'); bar(y0 + h - 9, 7, 'r'); const Y = y0 + 21, H = h - 42;
      const words = [['sedge', 'loaf'], ['bee', 'loaf'], 'TH', ['given'], ['ankh'], [['basket', 'lands']], ['duck'], ['sun'], 'NA', ['given'], ['ankh'], ['djed'], ['was'], [['sun', 'water']], ['good'], ['flag'], [['mouth', 'loaf']], ['falcon'], ['feather'], [['house', 'water']], ['eye'], ['reed'], ['owl'], [['basket', 'loaf']], ['scarab'], ['cobra'], [['sieve', 'loaf']], ['ankh'], ['vulture'], [['hand', 'water']], ['djed'], ['good'], [['mouth', 'viper']], ['lands']];
      const narrow = { sedge: 0.6, reed: 0.42, ankh: 0.58, given: 0.5, djed: 0.52, was: 0.5, good: 0.5, flag: 0.5, feather: 0.42, cobra: 0.9, pillar: 0.5, crook: 0.5, cloth: 0.4 }; const wide = words.map((w) => (typeof w === 'string' ? 2.35 : w.reduce((s, q) => s + (Array.isArray(q) ? 0.9 : narrow[q] || 1), 0) + 0.12)), sum = wide.reduce((a, b) => a + b, 0), k = W / 1 / sum; let x = 0;
      words.forEach((w, i) => { if (typeof w === 'string') { c.save(); c.at(x + 6, Y + H, 1, 1, -Math.PI / 2); const rows = w === 'TH' ? THRONE : NAME; void rows; c.restore(); const rx = x + 4, rw = wide[i] * k - 14; shape(c, box(rx, Y, rw, H, H / 2), 'f', { line: 0 }); c.g.strokeStyle = C.b; c.g.lineWidth = 9; c.g.stroke(box(rx, Y, rw, H, H / 2)); shape(c, box(rx + rw + 2, Y - 2, 8, H + 4, 3), 'b'); const L = w === 'TH' ? [['sun', 1], ['scarab', 1], ['many', 0.8], ['basket', 1.1]] : [['reed', 0.4], [['game', 'water'], 0.9], [['loaf', 'chick'], 0.7], ['ankh', 0.55], ['crook', 0.45], ['pillar', 0.45], ['sedge', 0.55]], t = L.reduce((a, q) => a + q[1], 0); let X = rx + H * 0.22; const q0 = (rw - H * 0.44) / t; for (const [s, ww] of L) { const cw = q0 * ww; if (Array.isArray(s)) s.forEach((e, j) => sign(c, e, X, Y + H * 0.10 + j * H * 0.40, cw * 0.94, false, H * 0.40)); else { const hh = Math.min(H * 0.76, cw * 0.94 * (s === 'sun' ? 1.02 : 2.2)); sign(c, s, X, Y + (H - hh) / 2, cw * 0.94, false, hh); } X += cw; } }
        else { let X = x; w.forEach((q) => { const cw = (Array.isArray(q) ? 0.9 : narrow[q] || 1) * k; if (Array.isArray(q)) q.forEach((e, j) => sign(c, e, X + 2, Y + j * H * 0.5, cw - 5, false, H * 0.48)); else sign(c, q, X + 2, Y + 1, cw - 5, false, H - 2); X += cw; }); } x += wide[i] * k; });
    });
    inside('lotus', (y0, h) => {   // open lotus, bud, open lotus
      bar(y0, 7, 'y'); bar(y0 + h - 8, 8, 'b'); bar(y0 + h - 12, 3, 'y'); const n = 16, w = W / n, y1 = y0 + h - 14; for (let i = 0; i < n; i++) { const x = i * w + w / 2; round(() => { line(c, `M${x} ${y1} C${x} ${y1 - 24} ${x + w / 2} ${y1 - 24} ${x + w / 2} ${y1}`, 'g', 4); line(c, `M${x - w / 2} ${y1} L${x - w / 2} ${y0 + 56} M${x} ${y1} L${x} ${y0 + 66}`, 'g', 4);
        for (const [a, col] of [[-1, 'b'], [1, 'b'], [-0.55, 't'], [0.55, 't'], [0, 'w']]) shape(c, [[x - 4, y0 + 74, 1], [x + a * 40 - 8, y0 + 36], [x + a * 47, y0 + 16 - (1 - Math.abs(a)) * 4, 1], [x + a * 40 + 8, y0 + 40], [x + 4, y0 + 74, 1]], col, { proud: 1 }); shape(c, [[x - 20, y0 + 56], [x, y0 + 80], [x + 20, y0 + 56], [x, y0 + 64]], 'g', { proud: 1 });
        const X = x + w / 2; shape(c, [[X, y0 + 14, 1], [X + 12, y0 + 40], [X + 8, y0 + 62], [X, y0 + 68], [X - 8, y0 + 62], [X - 12, y0 + 40]], 'r', { proud: 1 }); shape(c, [[X, y0 + 30, 1], [X + 9, y0 + 56], [X, y0 + 68], [X - 9, y0 + 56]], 'g', { proud: 1 }); }); }
    });
    inside('ties', (y0, h) => { const n = 5, t = h / n; for (let i = 0; i < n; i++) { bar(y0 + i * t + 1, t - 2.5, ['b', 'y', 'r', 'y', 'g'][i]); for (let j = 0; j < 128; j++) if (j % 8 === 0) { c.g.fillStyle = 'rgba(40,20,10,.35)'; c.g.fillRect(j * 16, y0 + i * t, 3, t); } } });
    inside('leaves', (y0, h) => {   // the tall leaves of a cornice, each rounded at its head
      bar(y0 + h - 9, 9, 'y'); const n = 48, w = W / n; for (let i = 0; i < n; i++) { const col = ['b', 'w', 'r', 'w', 'g', 'w'][i % 6]; const x = i * w; shape(c, box(x + 2.5, y0 + 7, w - 5, h - 18, [w * 0.45, w * 0.45, 0, 0]), col, { proud: 1, line: 2 }); if (col !== 'w') line(c, `M${x + w / 2} ${y0 + 26} L${x + w / 2} ${y0 + h - 16}`, 'y', 3); }
    });
    inside('sheath', (y0, h) => {   // the pointed leaves round a column's foot
      bar(y0, 6, 'k'); const n = 16, w = W / n; for (const back of [1, 0]) for (let i = 0; i < n; i++) { const x = (i + (back ? 0.5 : 0)) * w; round(() => { const y1 = y0 + h + 2; (back ? [['t', 1, 0.86], ['w', 0.74, 0.66], ['r', 0.48, 0.42]] : [['g', 1, 0.97], ['y', 0.80, 0.80], ['p', 0.62, 0.64], ['b', 0.36, 0.40]]).forEach(([col, a, b]) => { const hw = w / 2 * a, H = h * b * (back ? 1 : 0.98); shape(c, `M${x + w / 2 - hw} ${y1} C${x + w / 2 - hw} ${y1 - H * 0.5} ${x + w / 2 - hw * 0.35} ${y1 - H * 0.8} ${x + w / 2} ${y1 - H} C${x + w / 2 + hw * 0.35} ${y1 - H * 0.8} ${x + w / 2 + hw} ${y1 - H * 0.5} ${x + w / 2 + hw} ${y1}Z`, col, { proud: 1, line: 2 }); }); line(c, `M${x + w / 2} ${y1} L${x + w / 2} ${y1 - h * 0.7}`, 'k', 2); }); }
    });
    inside('wings', (y0, h) => {   // the winged sun, twice
      for (const cx of [512, 1536]) { const cy = y0 + 78; for (const q of [-1, 1]) for (const [L0, len, n, col, col2, dy] of [[470, 128, 24, 'b', 't', 0], [330, 86, 17, 'r', 'o', 0], [210, 52, 12, 'y', 'g', 0]]) for (let i = n - 1; i >= 0; i--) { const t = (i + 0.5) / n, X = cx + q * (46 + t * (L0 - 46)), a = q * (0.10 + 0.62 * t * t), l = len * (0.78 + 0.32 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1))); c.save(); c.at(X, cy - 26 + 12 * t * t + dy, 1, 1, -a); shape(c, [[-10.5, 0, 1], [-10, l * 0.72], [0, l], [10, l * 0.72], [10.5, 0, 1]], i % 2 ? col : col2, { proud: 1, line: 1.4 }); line(c, `M0 8 L0 ${l * 0.8}`, 'k', 1.3); c.restore(); }
        for (const q of [-1, 1]) line(c, [[cx + q * 40, cy - 26], [cx + q * 200, cy - 29], [cx + q * 360, cy - 24], [cx + q * 478, cy - 12]], 'y', 13); for (const q of [-1, 1]) { line(c, [[cx + q * 34, cy + 20], [cx + q * 66, cy + 46], [cx + q * 58, cy + 84], [cx + q * 84, cy + 92]], 'y', 11, { sunk: 1 }); shape(c, disc(cx + q * 90, cy + 86, 8), 'y'); } shape(c, disc(cx, cy, 45), 'r', { proud: 1, line: 8, edge: C.y }); shape(c, disc(cx, cy, 14), 'y', { proud: 1, line: 0 }); }
    });
    // ---- single things in the foot of the sheet
    const spot = (n, fn) => { const [x, y, w, h] = SPOTS[n]; c.save(); c.clip(box(x, y, w, h)); c.at(x, y, 1); fn(w, h); c.restore(); };
    const fill = (w, h, col) => { c.g.fillStyle = C[col] || col; c.g.fillRect(0, 0, w, h); };
    spot('frond', (w, h) => {   // a leaf of a palm capital: its rib, and leaflets folded against it
      fill(w, h, 'g'); const n = 17; for (const q of [-1, 1]) for (let i = 0; i < n; i++) { const y = h * 1.12 - i * h / (n - 3.2), l = w * 0.52; shape(c, [[w / 2 + q * 11, y, 1], [w / 2 + q * l * 0.55, y - 36], [w / 2 + q * l, y - 86, 1], [w / 2 + q * l, y - 62, 1], [w / 2 + q * l * 0.55, y - 15], [w / 2 + q * 11, y + 18, 1]], i % 3 === 0 ? 'p' : i % 3 === 1 ? 'g' : 't', { proud: 1, line: 2.4 }); }
      shape(c, [[w / 2 - 15, h, 1], [w / 2 - 12, h * 0.4], [w / 2 - 7, 0, 1], [w / 2 + 7, 0, 1], [w / 2 + 12, h * 0.4], [w / 2 + 15, h, 1]], 'y', { proud: 1, line: 2.4 });
    });
    spot('amulets', (w, h) => { fill(w, h, 'b'); for (let i = 0; i < 12; i++) sign(c, ['ankh', 'djed', 'was'][i % 3], 6 + i * w / 12, 14, w / 12 - 12, false, h - 32); c.g.fillStyle = C.y; c.g.fillRect(0, 0, w, 8); c.g.fillRect(0, h - 10, w, 10); c.m.fillStyle = PROUD; c.m.fillRect(0, 0, w, 8); c.m.fillRect(0, h - 10, w, 10); });
    spot('feathers', (w, h) => { fill(w, h, 'b'); const a = 42, b = 34; for (let j = -1; j < h / b + 1; j++) for (let i = -1; i < w / a + 1; i++) { const x = i * a + (j % 2 ? a / 2 : 0), y = h - j * b; shape(c, [[x, y - 58, 1], [x + a, y - 58, 1], [x + a, y - 18], [x + a / 2, y], [x, y - 18]], ['b', 't', 'r'][((j % 3) + 3) % 3], { proud: 1, line: 3.4, edge: C.y }); line(c, `M${x + a / 2} ${y - 50} L${x + a / 2} ${y - 9}`, 'y', 2); } });
    spot('petals', (w, h) => { fill(w, h, 'w'); const n = 20; for (let i = 0; i < n; i++) shape(c, disc((i + 0.5) * w / n, h / 2, w / n * 0.46), ['r', 'b', 't', 'b'][i % 4], { proud: 1, line: 3, edge: C.y }); for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) { const t = k * TAU / 8; shape(c, disc((i + 0.5) * w / n + Math.cos(t) * 13, h / 2 + Math.sin(t) * 13, 4.6), 'w', { flush: 1, line: 0 }); } });
    spot('stone', () => {}); spot('gold', (w, h) => fill(w, h, 'y')); spot('lapis', (w, h) => fill(w, h, 'b'));
    res.art = c.a; res['art-m'] = c.b;
  }

  // what swims and grows in the pool, drawn upright, about 100 by 100
  const POOL = {
    fish(c, col) { shape(c, [[4, 50], [22, 30], [50, 24], [72, 38], [80, 46], [98, 28, 1], [94, 50], [98, 72, 1], [80, 56], [70, 66], [48, 74], [22, 68]], col); shape(c, [[28, 29], [40, 12, 1], [48, 16], [56, 14, 1], [62, 20], [70, 22, 1], [70, 36], [50, 25]], 'r'); shape(c, [[40, 73], [46, 88, 1], [58, 84], [58, 70]], 'r'); shape(c, disc(17, 45, 4.4), 'w', { line: 1 }); shape(c, disc(16.5, 45, 2), 'k', { line: 0, flush: 1 }); line(c, [[28, 34], [33, 49], [28, 64]], 'k', 2); for (let i = 0; i < 9; i++) line(c, [[39 + (i % 3) * 11, 36 + Math.floor(i / 3) * 11], [43 + (i % 3) * 11, 41 + Math.floor(i / 3) * 11], [39 + (i % 3) * 11, 46 + Math.floor(i / 3) * 11]], 'k', 1.3); },
    duck(c) { shape(c, [[22, 20], [10, 24], [2, 31, 1], [14, 34], [22, 40], [20, 52], [26, 66], [48, 74], [74, 70], [98, 52, 1], [80, 50], [58, 44], [38, 48], [34, 38], [36, 26], [31, 19]], 'w'); shape(c, [[38, 50], [58, 47], [84, 53], [66, 64], [44, 62]], 'b', { flush: 1 }); shape(c, [[22, 20], [12, 24], [20, 33], [33, 37], [35, 26], [30, 19]], 'g', { flush: 1 }); shape(c, [[10, 24], [2, 31, 1], [14, 34], [18, 29]], 'y', { flush: 1 }); shape(c, disc(23, 26, 2.4), 'k', { line: 0, flush: 1 }); for (let i = 0; i < 4; i++) line(c, `M${48 + i * 8} 51 L${53 + i * 8} 60`, 'k', 1.5); shape(c, [[88, 52], [98, 44, 1], [96, 58, 1]], 'k', { line: 0, flush: 1 }); },
    lotus(c) { line(c, 'M50 100 L50 66', 'g', 5, { sunk: 1 }); for (const [a, col] of [[-1, 'b'], [1, 'b'], [-0.5, 'l'], [0.5, 'l'], [0, 'w']]) shape(c, [[46, 72, 1], [50 + a * 40 - 9, 40], [50 + a * 46, 14 - (1 - Math.abs(a)) * 6, 1], [50 + a * 40 + 9, 44], [54, 72, 1]], col); shape(c, [[26, 56], [50, 78], [74, 56], [50, 64]], 'g'); },
    bud(c) { line(c, 'M50 100 L50 60', 'g', 5, { sunk: 1 }); shape(c, [[50, 14, 1], [66, 44], [60, 62], [50, 68], [40, 62], [34, 44]], 'l'); shape(c, [[50, 32, 1], [62, 58], [50, 68], [38, 58]], 'g'); },
    leaf(c) { shape(c, [[50, 58, 1], [20, 84], [4, 56], [20, 26], [50, 16], [80, 26], [96, 56], [80, 84]], 'g'); for (const a of [-2.6, -2.1, -1.57, -1.05, -0.5]) line(c, `M50 54 L${50 + Math.cos(a) * 38} ${54 + Math.sin(a) * 34}`, 'p', 2.4); },
    papyrus(c) { line(c, 'M50 100 L50 44', 'g', 5, { sunk: 1 }); shape(c, [[46, 52, 1], [30, 34], [8, 18, 1], [28, 8], [50, 4], [72, 8], [92, 18, 1], [70, 34], [54, 52, 1]], 'p'); for (let i = -4; i <= 4; i++) line(c, `M50 50 L${50 + i * 9.4} ${10 + Math.abs(i) * 1.6}`, i % 2 ? 'g' : 'y', 2.2); shape(c, [[44, 54, 1], [38, 38], [50, 46], [62, 38], [56, 54, 1]], 'r'); },
    flower(c) { line(c, 'M50 100 L50 40', 'g', 5, { sunk: 1 }); line(c, 'M50 80 C36 76 30 66 28 58 M50 74 C64 70 70 62 72 54', 'g', 4.5, { sunk: 1 }); for (let k = 0; k < 9; k++) { const t = k * TAU / 9; shape(c, disc(50 + Math.cos(t) * 17, 32 + Math.sin(t) * 17, 8.6), 'b', { line: 1.4 }); } shape(c, disc(50, 32, 9), 'y'); },
  };
  const put = (c, n, x, y, w, h, flip, col, turn) => { c.save(); c.at(x + (flip ? w : 0), y, (flip ? -1 : 1) * w / 100, (h || w) / 100, turn); POOL[n](c, col); c.restore(); };
  // a border of coloured blocks between dark bars, n across
  function blocks(c, y, h, n, W, cols, gap) { const w = W / n; for (let i = 0; i < n; i++) { c.g.fillStyle = C[cols[i % cols.length]] || cols[i % cols.length]; c.g.fillRect(i * w + gap, y, w - 2 * gap, h); } }

  if (only === 'ring') {   // row 0 lies away from the table
    const W = 2048, H = 296, c = pair(W, H, '#e2cda0'), bar = (y, h, col) => { c.g.fillStyle = C[col] || col; c.g.fillRect(0, y, W, h); };
    bar(0, H, 'k'); bar(8, 26, 'w'); blocks(c, 8, 26, 64, W, ['b', 'w', 'r', 'w', 'g', 'w'], 2); bar(40, 58, '#e2cda0'); bar(98, 5, 'k'); bar(103, 158, '#4f9da3'); bar(268, 20, 'w'); blocks(c, 268, 20, 128, W, ['r', 'w', 'b', 'w'], 2);
    for (let i = 0; i < 46; i++) put(c, ['papyrus', 'flower', 'papyrus', 'bud'][i % 4], i * W / 46 + 2, 42 + (i % 4 === 3 ? 10 : 0), W / 46 - 5, i % 4 === 3 ? 48 : 58, false);
    c.save(); c.clip(box(0, 103, W, 158)); for (let j = 0; j < 9; j++) { const p = []; for (let i = 0; i <= 128; i++) p.push([i * 16, 114 + j * 17.5 + (i % 2 ? 6 : -6), 1]); line(c, p, '#1f5f80', 3.4); }
    const fishes = ['#cf8a4a', '#8fa9a0', '#d9b25e', '#b8604a']; let x = 40; const row = ['leaf', 'lotus', 'fish', 'duck', 'bud', 'leaf', 'fish', 'lotus', 'duck', 'leaf', 'fish', 'lotus']; for (let i = 0; x < W - 60; i++) { const n = row[i % row.length], w = { fish: 104, duck: 116, lotus: 78, bud: 44, leaf: 72 }[n], y = 112 + R() * (n === 'duck' ? 34 : 52); put(c, n, x, y, w, n === 'bud' ? 84 : w * 0.96, R() > 0.5, fishes[i % 4]); if (n !== 'duck' && R() > 0.45) put(c, 'fish', x + 14, y > 142 ? 106 : 206, 62, 56, R() > 0.5, fishes[(i + 2) % 4]); x += w + 20 + R() * 30; } c.restore();
    res.ring = c.a; res['ring-m'] = c.b;
  }

  if (only === 'table') {   // row 0 is the table's edge; gold cells filled with glass and stone, in pale alabaster
    const W = 2048, H = 432, c = pair(W, H, '#e9dcc0'), GOLD = '#e2b04e', gold = '#f00', glass = '#0f0'; c.m.globalCompositeOperation = 'source-over';
    const G2 = { b: '#1b3f8c', t: '#2d97a0', r: '#a8301f', g: '#2c7a58', w: '#f3ead2', k: '#1c1512', y: GOLD }, cell = (d, col, w) => { const p = asPath(d); c.g.fillStyle = G2[col] || col; c.g.fill(p); c.m.fillStyle = col === 'y' ? gold : glass; c.m.fill(p); if (w !== 0) for (const [q, s] of [[c.g, GOLD], [c.m, gold]]) { q.strokeStyle = s; q.lineWidth = w || 3; q.stroke(p); } }, rod = (d, w) => { const p = Array.isArray(d) ? smooth(d, true) : asPath(d); for (const [q, s] of [[c.g, GOLD], [c.m, gold]]) { q.strokeStyle = s; q.lineWidth = w; q.stroke(p); } };
    const bar = (y, h, col) => cell(box(0, y, W, h), col, 0);
    bar(0, 14, 'y'); bar(14, 38, 'k'); { const n = 64, w = W / n; for (let i = 0; i < n; i++) cell(box(i * w + 3, 17, w - 6, 32, 4), ['b', 'w', 'r', 'w', 't', 'w'][i % 6], 3); } bar(52, 8, 'y'); bar(60, 58, 'b'); bar(118, 7, 'y');
    for (let i = 0; i < 40; i++) { const x = (i + 0.5) * W / 40, y = 89 + (i % 2 ? 11 : -11), p = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * TAU / 10, r = k % 2 ? 4.4 : 14.5; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r, 1]); } cell(p, 'y', 0); }
    bar(388, 7, 'y'); bar(395, 28, 'k'); { const n = 96, w = W / n; for (let i = 0; i < n; i++) cell(box(i * w + 2.5, 398, w - 5, 22, [9, 9, 0, 0]), ['t', 'r', 'b'][i % 3], 2.4); } bar(423, 9, 'y');
    const lotus = (x, y, s) => { c.save(); c.at(x, y, s); rod('M0 0 L0 60', 5); for (const [a, col] of [[-1, 'b'], [1, 'b'], [-0.55, 't'], [0.55, 't'], [0, 'w']]) cell([[-4, 0, 1], [a * 42 - 9, -36], [a * 50, -64 - (1 - Math.abs(a)) * 8, 1], [a * 42 + 9, -32], [4, 0, 1]], col, 3); cell([[-24, -16], [0, 6], [24, -16], [0, -7]], 'g', 3); c.restore(); }, bud = (x, y, s, lean) => { c.save(); c.at(x, y, s, s, lean); rod('M0 0 L0 58', 5); cell([[0, -58, 1], [15, -26], [9, -4], [0, 2], [-9, -4], [-15, -26]], 'r', 3); c.restore(); };
    // the middle: a scarab with spread wings lifts the sun
    { const cx = W / 2, cy = 270; for (const q of [-1, 1]) { for (const [L0, len, n, a1, a2] of [[430, 108, 20, 'b', 't'], [320, 78, 15, 'r', 'w'], [215, 48, 10, 't', 'b']]) for (let i = n - 1; i >= 0; i--) { const t = (i + 0.5) / n, X = cx + q * (56 + t * (L0 - 56)), a = q * (0.06 + 0.52 * t * t), l = len * (0.76 + 0.34 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08))); c.save(); c.at(X, cy - 40 - 34 * Math.sin(t * 2.2) + 26 * t * t, 1, 1, -a); cell([[-9.6, 0, 1], [-9.2, l * 0.74], [0, l], [9.2, l * 0.74], [9.6, 0, 1]], i % 2 ? a1 : a2, 2.6); c.restore(); } rod([[cx + q * 46, cy - 40], [cx + q * 180, cy - 74], [cx + q * 320, cy - 70], [cx + q * 440, cy - 44]], 13); }
      for (const q of [-1, 1]) { rod([[cx + q * 26, cy - 40], [cx + q * 46, cy - 66], [cx + q * 36, cy - 92]], 8); rod([[cx + q * 30, cy + 30], [cx + q * 50, cy + 52], [cx + q * 40, cy + 84]], 8); }
      cell([[cx, cy - 34], [cx + 36, cy - 26], [cx + 48, cy + 10], [cx + 38, cy + 46], [cx, cy + 62], [cx - 38, cy + 46], [cx - 48, cy + 10], [cx - 36, cy - 26]], 'b', 5); cell([[cx - 40, cy - 26], [cx - 30, cy - 50], [cx, cy - 58], [cx + 30, cy - 50], [cx + 40, cy - 26], [cx, cy - 18]], 't', 5); rod(`M${cx} ${cy - 18} L${cx} ${cy + 60}`, 4); cell(disc(cx, cy - 98, 34), 'r', 7); cell(box(cx - 62, cy + 88, 124, 18, 9), 'y', 0); }
    for (const q of [-1, 1]) {
      const X = (x) => W / 2 + q * x; for (const x of [560, 800]) { lotus(X(x), 236, 1.22); bud(X(x - 58), 262, 1.0, -q * 0.30); bud(X(x + 58), 262, 1.0, q * 0.30); rod([[X(x - 40), 322], [X(x), 306], [X(x + 40), 322]], 5); cell(disc(X(x), 318, 11), 'r', 4); for (const k of [-1, 1]) cell([[X(x), 330, 1], [X(x) + k * 24, 340], [X(x) + k * 44, 368, 1], [X(x) + k * 14, 362]], 'g', 3); }
      for (const [n, x] of [['ankh', 680]]) { c.save(); const w = 74; c.at(X(x) - w / 2, 176, w / 100, 1.72); cell('M50 52 C36 40 27 30 27 18 C27 -4 73 -4 73 18 C73 30 64 40 50 52Z', 'y', 0); cell('M50 42 C59 33 62 27 62 18 C62 6 38 6 38 18 C38 27 41 33 50 42Z', '#e9dcc0', 0); c.m.fillStyle = '#000'; c.m.fill(asPath('M50 42 C59 33 62 27 62 18 C62 6 38 6 38 18 C38 27 41 33 50 42Z')); cell('M43 50 L57 50 L61 100 L39 100Z', 'b', 5); cell('M14 45 L46 50 L46 59 L14 64Z M86 45 L54 50 L54 59 L86 64Z', 't', 4); cell(box(42, 47, 16, 15, 2), 'r', 4); void n; c.restore(); }
    }
    res.table = c.a; res['table-m'] = c.b;
  }

  if (only === 'plants') {   // on glass: what is not painted is cut away
    const c = pair(512, 1024, null), g = c.g; g.clearRect(0, 0, 512, 1024);
    const blade = (x0, y0, x1, y1, w, col, bend) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = x0 + dx * 0.4 + nx * bend, my = y0 + dy * 0.4 + ny * bend; g.beginPath(); g.moveTo(x0 + nx * w * 0.35, y0 + ny * w * 0.35); g.quadraticCurveTo(mx + nx * w, my + ny * w, x1, y1); g.quadraticCurveTo(mx - nx * w, my - ny * w, x0 - nx * w * 0.35, y0 - ny * w * 0.35); g.closePath(); g.fillStyle = col; g.fill(); };
    const green = (k, y) => `hsl(${84 - 26 * y + 10 * R()},${38 + 14 * R()}%,${k}%)`;
    // the palm's leaf, tip at the top
    for (const pass of [0, 1]) for (let i = 0; i < 96; i++) { const t = i / 96, y = 1000 - t * 950, l = 116 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.10 + t * 0.88)), 0.62), up = 0.55 + 0.75 * t; for (const q of [-1, 1]) { const a = up + (R() - 0.5) * 0.20, L = l * (0.86 + 0.2 * R()); blade(128 + q * 3, y + (q > 0 ? 5 : 0), 128 + q * L * Math.cos(a * 0.8), y - L * Math.sin(a) * 0.95, 4.8 + 1.6 * R(), green(pass ? 30 + 12 * R() : 20 + 8 * R(), t * R()), q * (6 + 8 * R())); } }
    { const w = g.createLinearGradient(0, 1024, 0, 20); w.addColorStop(0, '#a98a4a'); w.addColorStop(0.5, '#8f9a4c'); w.addColorStop(1, '#6f8a3c'); g.fillStyle = w; g.beginPath(); g.moveTo(119, 1024); g.lineTo(126.4, 40); g.lineTo(129.6, 40); g.lineTo(137, 1024); g.closePath(); g.fill(); }
    // papyrus: tall stalks, each with its mop of threads
    for (const [x, top, r, lean] of [[330, 150, 52, -26], [384, 70, 62, 4], [440, 130, 54, 24], [356, 236, 44, -14], [414, 226, 46, 14], [300, 262, 36, -40], [474, 270, 34, 38]]) { const bx = 384 + (x - 384) * 0.35; g.strokeStyle = green(30 + 8 * R(), 0.1); g.lineWidth = 5; g.beginPath(); g.moveTo(bx, 512); g.quadraticCurveTo(bx + lean * 0.1, (top + 512) / 2, x, top); g.stroke(); for (let k = 0; k < 74; k++) { const a = -Math.PI / 2 + (R() - 0.5) * 3.9, l = r * (0.72 + 0.34 * R()), ex = x + Math.cos(a) * l, ey = top + Math.sin(a) * l * 0.92 + 5; g.strokeStyle = green(32 + 20 * R(), 0.15); g.lineWidth = 1.9; g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + Math.cos(a) * l * 0.6, top + Math.sin(a) * l * 0.75 - 5, ex, ey); g.stroke(); } blade(x, top + 16, x, top - 14, 7, green(36, 0.4), 0); }
    // reeds, and a bunch of lotus
    for (let i = 0; i < 74; i++) { const x = 262 + R() * 244, b = 384 + (x - 384) * 0.55; blade(b, 768, x + (R() - 0.5) * 20, 524 + R() * 120, 3.4 + 2.2 * R(), green(22 + 22 * R(), R() * 0.7), (R() - 0.5) * 26); }
    c.save(); c.m.globalCompositeOperation = 'source-over'; for (const [x, y, s, a, n] of [[300, 800, 78, -0.35, 'lotus'], [420, 792, 78, 0.30, 'lotus'], [352, 778, 92, 0, 'lotus'], [276, 860, 50, -0.6, 'bud'], [462, 850, 50, 0.55, 'bud'], [330, 860, 48, -0.2, 'bud'], [400, 858, 48, 0.2, 'bud']]) { g.strokeStyle = '#3c7a44'; g.lineWidth = 6; g.beginPath(); g.moveTo(384, 1022); g.quadraticCurveTo(384 + (x + s / 2 - 384) * 0.4, y + s * 1.6, x + s / 2, y + s * 0.8); g.stroke(); put(c, n, x, y, s, s, false, null); } c.restore();
    res.plants = c.a;
  }
  const png = {}; for (const k in res) png[k] = res[k].toDataURL('image/png').split(',')[1]; return png;
}
module.exports = { BANDS, SPOTS };
if (require.main === module) (async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => console.log(m.text()));
  for (const one of (process.argv[3] || 'art').split(',')) {
    const r = await p.evaluate(`(${draw.toString()})(${JSON.stringify(one)}, ${JSON.stringify(BANDS)}, ${JSON.stringify(SPOTS)}, ${HIGH})`);
    for (const k in r) { fs.writeFileSync(path.join(out, k + '.png'), Buffer.from(r[k], 'base64')); console.log(k); }
  }
  await b.close();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
