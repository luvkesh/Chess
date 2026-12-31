'use strict';
// Draws the neon of Times Square, 1930:   node rooms/deco/signs.js OUT       (before far.py and sprites.py, and once more after sprites.py)
//   signs      one sheet of the signs that move in the game (SIGNS): the game hangs them up itself, sharper than the painted
//              square behind them, and far.py lets the painted street shine in the same light
//   signs-m    when each spot of the sheet is lit: red how far on in its round, green the kind of round (HOW)
//              (below them what sprites.py made: cars and an airship; there the red of signs-m is how much they cover)
//   boards     the signs that stay as they are, painted into the square by far.py (BOARDS)
//   signs.json where each lies on its sheet and hangs in the square
// Lettering in the game's own typefaces, the brands' marks from src/ads.
const fs = require('fs'), path = require('path');
const { pen } = require('../../pen.js');
const ROOT = path.join(__dirname, '../../../..');
const SHEET = [2048, 1344], FLAT = [1024, 1024];     // (its last 128 rows are sprites.py's: cars and an airship)
// x, y, w, h on the sheet
const SIGNS = {
  ticker: [0, 0, 2048, 56], chackmate: [0, 64, 704, 768], aertrip: [712, 64, 672, 448], jongclub: [1392, 64, 448, 640], nibbland: [712, 520, 512, 512],
  hotel: [1848, 64, 96, 496], theatre: [1952, 64, 96, 624], diner: [1848, 568, 96, 432], chess: [1232, 712, 112, 496], music: [1352, 712, 96, 432], toys: [1456, 712, 96, 384], books: [1560, 712, 96, 432],
  arrow: [0, 840, 352, 368], marquee: [360, 840, 344, 120], marquee2: [360, 968, 344, 120], bulbs: [360, 1096, 344, 48], tubes: [360, 1152, 344, 56], soda: [1664, 712, 176, 400],
};
const BOARDS = { royal: [0, 0, 512, 256], grand: [512, 0, 512, 160], gazette: [512, 160, 512, 96], roof: [0, 256, 512, 192], candy: [512, 256, 256, 256], phono: [768, 256, 256, 256], shoes: [0, 448, 512, 128], hats: [0, 576, 512, 128], radio: [512, 512, 256, 256], toy: [768, 512, 256, 256], cafe: [0, 704, 512, 128], cinema: [512, 768, 512, 256], ballet: [0, 832, 512, 192] };
// where they hang, in metres: x, y (over the street), z (away from us is less) of the middle, width, height; all look at us (+z), the farthest first
const HANG = [
  ['jongclub', 0, 23.1, -139.4, 11.9, 17], ['nibbland', 38.6, 39.2, -121.6, 14.6, 14.6], ['hotel', -28, 21, -106, 3, 15.5], ['chess', 28, 18.6, -104, 3.4, 15.1], ['music', -28, 24, -86, 3, 13.5],
  ['chackmate', -40.7, 34.8, -79.6, 19.4, 21.2], ['soda', 27.6, 17.4, -79, 4.4, 10], ['aertrip', 41.5, 37.4, -77.5, 19.5, 13], ['diner', 28, 14.6, -53, 2.9, 13],
  ['theatre', -28.1, 14.7, -50, 2.8, 18.2], ['arrow', -35.2, 23.9, -46, 8, 8.4], ['toys', 28.2, 13.6, -28, 2.9, 11.6], ['books', -28.2, 13.4, -26, 2.9, 13],
];
// how a spot is lit, by the green channel: always; a bulb that chases its neighbour; written on letter by letter; one of two pictures in turn
const HOW = { still: 0, chase: 85, write: 170, turn: 255 };

function draw(pen, SHEET, FLAT, SIGNS, BOARDS, HOW, IMG) {
  const P = pen({}, 1930), { smooth, disc, box } = P;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const CINZEL = '"Cinzel"', JOST = '"Jost"', CORM = '"Cormorant Garamond"';
  const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, rgba = (c, a) => `rgba(${hex(c).join(',')},${a})`, pale = (c, k) => `rgb(${hex(c).map((v) => Math.round(v + (255 - v) * k)).join(',')})`;
  const [A, g] = canvas(...SHEET), [B, m] = canvas(...SHEET); g.fillStyle = '#050406'; g.fillRect(0, 0, ...SHEET); m.fillStyle = '#000'; m.fillRect(0, 0, ...SHEET);
  for (const q of [g, m]) { q.lineCap = 'round'; q.lineJoin = 'round'; }
  const path = (d, open) => (d instanceof Path2D ? d : Array.isArray(d) ? smooth(d, open === undefined ? true : open) : new Path2D(d));
  // a glass tube: its glow on the board behind it, its colour, the bright gas in its middle
  function tube(q, d, col, w, o) {
    o = o || {}; const p = path(d, o.open); q.save(); q.globalCompositeOperation = 'lighter'; q.strokeStyle = col; for (const [k, a] of [[9, 0.035], [6, 0.05], [4, 0.09], [2.6, 0.16]]) { q.globalAlpha = a * (o.glow === undefined ? 1 : o.glow); q.lineWidth = w * k; q.stroke(p); }
    q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.strokeStyle = col; q.lineWidth = w * 1.25; q.stroke(p); q.strokeStyle = pale(col, 0.72); q.lineWidth = w * 0.55; q.stroke(p); q.restore();
  }
  const bulb = (q, x, y, r, col, k) => { q.save(); q.globalCompositeOperation = 'lighter'; const a = q.createRadialGradient(x, y, 0, x, y, r * 2.6); a.addColorStop(0, pale(col, 0.85)); a.addColorStop(0.30, pale(col, 0.35)); a.addColorStop(0.42, rgba(col, 0.42 * (k || 1))); a.addColorStop(1, rgba(col, 0)); q.fillStyle = a; q.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); q.restore(); };
  const when = (x, y, w, h, t, how) => { m.fillStyle = `rgb(${Math.round((t % 1) * 255)},${HOW[how]},0)`; m.fillRect(x, y, w, h); };
  // bulbs along a line of corners, `step` apart, chasing one another in threes
  function chain(pts, step, r, col, o) {
    o = o || {}; let left = 0, i = 0; for (let k = 0; k + 1 < pts.length; k++) { const [a, b] = [pts[k], pts[k + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = left; for (; s < l - 0.01; s += step) { const x = a[0] + (b[0] - a[0]) * s / l, y = a[1] + (b[1] - a[1]) * s / l; bulb(g, x, y, r, col); if (!o.still) when(x - step / 2, y - step / 2, step, step, (i % 3) / 3 + 0.02, 'chase'); i++; } left = s - l; }
  }
  const loop = (pts) => pts.concat([pts[0]]), oblong = (x, y, w, h) => loop([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  // letters cut from a typeface as outlines of tube, or full of light; returns where each stands
  function letters(q, text, cx, y, font, size, col, o) {
    o = o || {}; q.save(); q.font = font.replace('#', size); q.textAlign = 'left'; q.textBaseline = 'alphabetic'; const sp = o.sp || 0, W = [...text].map((c) => q.measureText(c).width), all = W.reduce((a, b) => a + b, 0) + sp * (text.length - 1); let x = o.left ? cx : cx - all / 2; const at = [];
    const w = o.w || size * 0.045, edge = o.edge || col, x0 = Math.floor(x - size * 0.4), y0 = Math.floor(y - size * 1.25), [N, n] = canvas(Math.ceil(all + size * 0.8), Math.ceil(size * 1.8));
    [...text].forEach((c, i) => { at.push([x, W[i]]); x += W[i] + sp; });
    q.save(); q.globalCompositeOperation = 'lighter'; q.strokeStyle = edge; q.lineJoin = 'round'; for (const [k, a] of [[9, 0.04], [5, 0.08], [3, 0.16]]) { q.globalAlpha = a * (o.glow === undefined ? 1 : o.glow); q.lineWidth = w * k; [...text].forEach((c, i) => q.strokeText(c, at[i][0], y)); } q.restore();
    if (o.fill) { q.fillStyle = o.fill === true ? col : o.fill; [...text].forEach((c, i) => q.fillText(c, at[i][0], y)); }
    // the tube follows the letter's outer edge only: the parts of a letter overlap one another
    const ring = (colour, a, b) => { n.setTransform(1, 0, 0, 1, 0, 0); n.globalCompositeOperation = 'source-over'; n.clearRect(0, 0, N.width, N.height); n.translate(-x0, -y0); n.font = q.font; n.lineJoin = 'round'; n.fillStyle = n.strokeStyle = colour; n.lineWidth = a * 2; [...text].forEach((c, i) => { n.strokeText(c, at[i][0], y); n.fillText(c, at[i][0], y); }); n.globalCompositeOperation = 'destination-out'; n.lineWidth = b * 2; [...text].forEach((c, i) => { if (b > 0) n.strokeText(c, at[i][0], y); n.fillText(c, at[i][0], y); }); q.drawImage(N, x0, y0); };
    ring(edge, w * 1.05, 0); ring(pale(edge, 0.72), w * 0.80, w * 0.25);
    q.restore(); return at;
  }
  const fit = (text, font, size, w, sp) => { for (let s = size; s > 6; s--) { g.font = font.replace('#', s); if (g.measureText(text).width + (sp || 0) * s * (text.length - 1) <= w) return s; } return 6; };
  const sign = (n, ground, fn) => { const [x, y, w, h] = SIGNS[n]; for (const q of [g, m]) { q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip(); } g.fillStyle = ground; g.fillRect(x, y, w, h); fn(x, y, w, h, x + w / 2, y + h / 2); for (const q of [g, m]) q.restore(); };
  // the iron frame and sheet metal behind the tubes
  const back = (x, y, w, h, a, b, seam) => { const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, a); k.addColorStop(1, b); g.fillStyle = k; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 1.5; for (let i = seam || 64; i < w; i += seam || 64) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i, y + h); g.stroke(); } for (let i = seam || 64; i < h; i += seam || 64) { g.beginPath(); g.moveTo(x, y + i); g.lineTo(x + w, y + i); g.stroke(); } };
  const KNIGHT = [[42, 238, 1], [46, 214], [60, 190], [80, 170], [88, 152], [66, 148], [48, 156], [34, 166], [16, 164], [6, 148], [10, 128], [26, 108], [40, 84], [58, 58], [74, 46], [80, 22, 1], [94, 40], [104, 18, 1], [114, 42], [142, 66], [164, 104], [172, 148], [170, 196], [174, 238, 1]];
  const move = (pts, x, y, s, flip) => pts.map((p) => [x + (flip ? -p[0] : p[0]) * s, y + p[1] * s].concat(p.slice(2)));

  // the largest: a knight before a rising sun, the game's name in lamps, a row of squares changing colour
  sign('chackmate', '#0a0308', (x, y, w, h, X) => {
    back(x, y, w, h, '#1c0612', '#0a0308'); const RED = '#ff2d4e', GOLD = '#ffb52e', CREAM = '#ffe9b8', PINK = '#ff4fa3';
    // rays, lit from the horse outward
    const cy = y + 330, inner = `M ${x + 46} ${y + 112} H ${x + 90} V ${y + 76} H ${x + 146} V ${y + 46} H ${x + w - 146} V ${y + 76} H ${x + w - 90} V ${y + 112} H ${x + w - 46} V ${y + 676} H ${x + 46} Z`; for (const q of [g, m]) { q.save(); q.clip(new Path2D(inner)); }
    for (let i = 0; i <= 22; i++) { const a = Math.PI * (1.06 - i / 22 * 1.12), c = Math.cos(a), s = -Math.sin(a); for (let k = 0; k < 3; k++) { const r0 = 178 + k * 52, r1 = r0 + 40 + (i % 2 ? 0 : 6), p = [[X + c * r0, cy + s * r0], [X + c * r1, cy + s * r1]]; tube(g, p, k === 1 ? PINK : i % 2 ? RED : GOLD, 4.4, { glow: 0.8 }); m.strokeStyle = `rgb(${Math.round((0.99 - k / 3) % 1 * 255)},${HOW.chase},0)`; m.lineWidth = 24; m.lineCap = 'butt'; m.stroke(path(p)); } } for (const q of [g, m]) q.restore();
    const s = 1.22, hx = X - 92 * s, hy = cy - 158; tube(g, move(KNIGHT, hx, hy, s), GOLD, 7.5, { open: false }); g.fillStyle = 'rgba(255,170,40,0.10)'; g.fill(smooth(move(KNIGHT, hx, hy, s)));
    tube(g, move([[98, 46, 1], [118, 66], [104, 84, 1], [134, 92], [116, 114, 1], [148, 122], [126, 144, 1], [156, 152], [130, 174, 1], [158, 186], [134, 206, 1]], hx, hy, s), RED, 5);
    tube(g, move([[58, 82], [66, 75], [76, 80]], hx, hy, s), CREAM, 4.5); tube(g, move([[70, 146], [88, 134], [96, 112]], hx, hy, s), CREAM, 4); tube(g, move([[17, 140], [24, 136]], hx, hy, s), CREAM, 4); tube(g, move([[74, 204], [104, 196], [140, 206]], hx, hy, s), CREAM, 4);
    tube(g, `M ${X - 128} ${cy + 146} L ${X + 128} ${cy + 146}`, GOLD, 6); tube(g, `M ${X - 146} ${cy + 164} L ${X + 146} ${cy + 164}`, RED, 5);
    const f = '700 #px ' + CINZEL, size = fit('CHACKMATE', f, 120, w - 124, 0.03), at = letters(g, 'CHACKMATE', X, y + 610, f, size, RED, { sp: size * 0.03, w: 4.6, fill: '#ffc65a' }); at.forEach(([a, b], i) => when(a - size * 0.015, y + 528, b + size * 0.03, 92, 0.05 + i * 0.066, 'write'));
    letters(g, 'CHESS, THROUGH THE AGES', X, y + 662, '500 #px ' + JOST, 31, CREAM, { sp: 5.5, w: 1.6, fill: CREAM, glow: 0.7 });
    const n = 16, q = (w - 96) / n; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const k = (i + j) % 2, a = x + 48 + i * q, b = y + 688 + j * 24; g.fillStyle = k ? '#ffcf6a' : '#e0244a'; g.fillRect(a + 1.5, b + 1.5, q - 3, 21); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(a + 6, b + 6, q - 12, 11); when(a, b, q, 24, k * 0.5, 'turn'); }
    chain(loop([[x + 18, y + 84], [x + 62, y + 84], [x + 62, y + 48], [x + 118, y + 48], [x + 118, y + 18], [x + w - 118, y + 18], [x + w - 118, y + 48], [x + w - 62, y + 48], [x + w - 62, y + 84], [x + w - 18, y + 84], [x + w - 18, y + h - 18], [x + 18, y + h - 18]]), 15.2, 5.6, '#ffc24a');
    tube(g, `M ${x + 36} ${y + 102} H ${x + 80} V ${y + 66} H ${x + 136} V ${y + 36} H ${x + w - 136} V ${y + 66} H ${x + w - 80} V ${y + 102} H ${x + w - 36} V ${y + 676} H ${x + 36} Z`, PINK, 3.6, { glow: 0.8 });
  });

  // an airliner on its way round a globe
  sign('aertrip', '#020a12', (x, y, w, h, X) => {
    back(x, y, w, h, '#06202c', '#020a12'); const TEAL = '#17e6c8', BLUE = '#2fa8ff', WHITE = '#fff4dc', gx = x + 150, gy = y + 152, r = 100;
    tube(g, disc(gx, gy, r), BLUE, 5); for (const k of [0.36, 0.74]) tube(g, disc(gx, gy, r * k, r), BLUE, 2.8, { glow: 0.7 }); for (const k of [-0.5, 0, 0.5]) { const a = r * Math.sqrt(1 - k * k); tube(g, `M ${gx - a} ${gy + k * r} H ${gx + a}`, BLUE, 2.8, { glow: 0.7 }); }
    { const n = 34, at = (t) => { const a = Math.PI * (1.02 - t * 0.80); return [x + 322 + Math.cos(a) * 284, y + 270 - Math.sin(a) * 210]; }; for (let i = 0; i < n; i++) { const p = at(i / n); bulb(g, p[0], p[1], 5.2, '#ffd45a'); when(p[0] - 9, p[1] - 9, 18, 18, 1 - (i % 5) / 5, 'chase'); } }
    // the machine: three engines, a high wing
    const T = (pts, col, wd, open) => tube(g, move(pts, x + 372, y + 84, 0.98), col, wd || 5, { open: open === undefined ? true : open });
    T([[16, 74], [28, 58], [60, 50], [120, 48], [190, 54], [238, 62], [240, 70], [180, 84], [110, 92], [50, 92], [24, 86]], WHITE, 5.5, false); T([[218, 58, 1], [240, 16], [252, 18], [246, 62, 1]], TEAL, 5); T([[196, 66], [262, 58]], TEAL, 5); T([[36, 46, 1], [180, 30, 1], [182, 40, 1], [38, 57, 1], [36, 46, 1]], TEAL, 5); T([[10, 58, 1], [10, 92, 1]], '#ffd45a', 5); T([[54, 58], [54, 36]], WHITE, 3); for (let i = 0; i < 5; i++) T([[84 + i * 24, 64], [96 + i * 24, 65]], '#ffd45a', 7); T([[70, 92, 1], [82, 112, 1]], WHITE, 4); g.save(); tube(g, disc(x + 372 + 82, y + 84 + 120, 11), WHITE, 4); g.restore();
    const f = '500 #px ' + JOST, at = letters(g, 'AERTRIP', X, y + 366, f, 104, TEAL, { sp: 22, w: 4.4, fill: '#b9fff0' }); at.forEach(([a, b], i) => when(a - 11, y + 284, b + 22, 88, 0.05 + i * 0.085, 'write'));
    letters(g, 'ONE TRIP. EVERY PIECE, PLANNED.', X, y + 408, '500 #px ' + JOST, 25, WHITE, { sp: 3.6, w: 1.2, fill: WHITE, glow: 0.6 }); chain(oblong(x + 13, y + 13, w - 26, h - 26), 14.1, 5, '#7fe9ff');
  });

  // three tiles laid out in a fan
  sign('jongclub', '#02100a', (x, y, w, h, X) => {
    back(x, y, w, h, '#073020', '#02100a'); const JADE = '#23f09a', GOLD = '#ffc44e', RED = '#ff3a3a', WHITE = '#fff2d8';
    [[-1, -0.24], [1, 0.24], [0, 0]].forEach(([i, a]) => {
      for (const q of [g, m]) { q.save(); q.translate(X + i * 108, y + 206 + Math.abs(i) * 22); q.rotate(a); }
      g.fillStyle = '#04140d'; g.fill(box(-58, -84, 116, 168, 16)); tube(g, box(-56, -82, 112, 164, 15), i ? JADE : GOLD, 5.5); tube(g, box(-46, -72, 92, 144, 9), WHITE, 2.6, { glow: 0.6 });
      if (i < 0) for (const [a2, b, c] of [[-22, -44, RED], [22, -44, JADE], [0, 0, GOLD], [-22, 44, JADE], [22, 44, RED]]) { tube(g, disc(a2, b, 14), c, 4.2); tube(g, disc(a2, b, 4), c, 3); }
      else if (i > 0) for (const [a2, b, c] of [[-24, -34, JADE], [0, -34, RED], [24, -34, JADE], [-24, 34, JADE], [0, 34, JADE], [24, 34, JADE]]) { tube(g, `M ${a2} ${b - 22} V ${b + 22}`, c, 5.5); for (const e of [-22, 0, 22]) tube(g, `M ${a2 - 7} ${b + e} H ${a2 + 7}`, c, 3); }
      else { tube(g, [[0, 48], [-30, 30], [-38, 0], [-22, 6], [-26, -26], [-8, -8], [0, -48], [8, -8], [26, -26], [22, 6], [38, 0], [30, 30], [0, 48]], RED, 5); tube(g, `M 0 48 V 62 M -16 56 Q 0 50 16 56`, JADE, 4); }
      when(-62, -88, 124, 176, 0.05 + (i + 1) * 0.12, 'write'); for (const q of [g, m]) q.restore();
    });
    const lw = w - 76, lh = lw * 152 / 979; g.save(); g.shadowColor = '#ffb52e'; g.shadowBlur = 22; for (let i = 0; i < 3; i++) g.drawImage(IMG.jongclub, X - lw / 2, y + 366, lw, lh); g.restore(); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.75; g.drawImage(IMG.jongclub, X - lw / 2, y + 366, lw, lh); g.restore(); when(x + 30, y + 354, w - 60, lh + 24, 0.46, 'write');
    letters(g, 'THE TABLE AWAITS', X, y + 474, '500 #px ' + JOST, 30, WHITE, { sp: 5, w: 1.4, fill: WHITE, glow: 0.7 });
    for (let k = 0; k < 5; k++) { const p = `M ${X - 34 - k * 30} ${y + 510} L ${X} ${y + 510 + 20 + k * 14} L ${X + 34 + k * 30} ${y + 510}`; tube(g, p, k % 2 ? GOLD : JADE, 4.2, { glow: 0.8 }); } for (let i = 0; i < 40; i++) for (let k = 0; k < 5; k++) { const t = i / 40, half = 34 + k * 30, px = X - half + t * half * 2, py = y + 510 + (20 + k * 14) * (1 - Math.abs(t * 2 - 1)); when(px - half / 40 - 1, py - 7, half / 20 + 2, 14, (4 - k) / 5 + 0.05, 'chase'); }
    chain(oblong(x + 12, y + 12, w - 24, h - 24), 13.9, 5, '#ffd36a');
  });

  // an egg that cracks, and who looks out of it
  sign('nibbland', '#070410', (x, y, w, h, X) => {
    back(x, y, w, h, '#1a0d38', '#070410'); const cx = X, cy = y + 214, PINK = '#ff5cae', CREAM = '#fff0cf', GREEN = '#7dff5a', BLUE = '#58c8ff';
    tube(g, [[cx - 96, cy - 6, 1], [cx - 104, cy + 52], [cx - 72, cy + 112], [cx, cy + 134], [cx + 72, cy + 112], [cx + 104, cy + 52], [cx + 96, cy - 6, 1]], CREAM, 6.5); tube(g, `M ${cx - 101} ${cy + 40} H ${cx + 101}`, PINK, 6); tube(g, `M ${cx - 100} ${cy + 60} H ${cx + 100}`, PINK, 6); for (const [a, b, c] of [[-46, 88, BLUE], [34, 98, '#b88cff'], [58, 80, BLUE]]) tube(g, disc(cx + a, cy + b, 6), c, 4);
    const zig = Array.from({ length: 9 }, (_, i) => `${i ? 'L' : 'M'} ${cx - 96 + i * 24} ${cy - 6 + (i % 2 ? 20 : 0)}`).join(' '); tube(g, zig, CREAM, 6);
    // its cap flies off: first near, then far
    for (const [dx, dy, a, t] of [[92, -92, 0.45, 0], [150, -150, 0.95, 0.5]]) { g.save(); g.translate(cx + dx, cy + dy); g.rotate(a); tube(g, [[-46, 10, 1], [-34, -24], [0, -44], [34, -24], [46, 10, 1]], CREAM, 5); tube(g, 'M -46 10 L -34 20 L -22 10 L -10 20 L 2 10 L 14 20 L 26 10 L 36 20 L 46 10', CREAM, 4.5); g.restore(); } when(cx + 36, cy - 142, 104, 92, 0, 'turn'); when(cx + 84, cy - 190, 128, 50, 0.5, 'turn'); when(cx + 140, cy - 142, 74, 40, 0.5, 'turn');
    const O = document.createElement('canvas'); O.width = w; O.height = h; const q = O.getContext('2d'); q.lineCap = q.lineJoin = 'round'; q.translate(-x, -y);
    tube(q, [[cx - 46, cy - 4, 1], [cx - 52, cy - 44], [cx - 26, cy - 76], [cx, cy - 80], [cx + 26, cy - 76], [cx + 52, cy - 44], [cx + 46, cy - 4, 1]], GREEN, 6); tube(q, [[cx, cy - 80], [cx - 2, cy - 104]], GREEN, 5); tube(q, [[cx - 2, cy - 104, 1], [cx - 26, cy - 128], [cx - 44, cy - 120], [cx - 28, cy - 104], [cx - 2, cy - 104, 1], [cx + 22, cy - 134], [cx + 44, cy - 130], [cx + 28, cy - 106], [cx - 2, cy - 104, 1]], GREEN, 5); for (const e of [-22, 22]) tube(q, [[cx + e - 9, cy - 44], [cx + e, cy - 52], [cx + e + 9, cy - 44]], CREAM, 4.5); tube(q, [[cx - 10, cy - 30], [cx, cy - 23], [cx + 10, cy - 30]], PINK, 4.5);
    g.save(); g.globalCompositeOperation = 'lighter'; g.drawImage(O, x, y); g.restore();
    const cols = ['#ffe04a', '#ff6a3a', '#ff9a3a', '#4ac0ff', '#ffe04a', '#ff6ab8', '#ffa03a', '#fff04a'], f = '600 #px ' + JOST, size = fit('NIBBLAND', f, 96, w - 84, 0.06); g.font = f.replace('#', size); const W = [...'NIBBLAND'].map((c) => g.measureText(c).width), all = W.reduce((a, b) => a + b, 0) + size * 0.06 * 7; let a0 = X - all / 2; [...'NIBBLAND'].forEach((c, i) => { letters(g, c, a0, y + 436 + (i % 2 ? -5 : 5), f, size, cols[i], { left: 1, w: 5, fill: rgba(cols[i], 0.42) }); when(a0 - size * 0.03, y + 352, W[i] + size * 0.06, 104, 0.05 + i * 0.075, 'write'); a0 += W[i] + size * 0.06; });
    letters(g, 'A TINY PET WORLD', X, y + 482, '500 #px ' + JOST, 25, CREAM, { sp: 5, w: 1.2, fill: CREAM, glow: 0.7 }); chain(oblong(x + 12, y + 12, w - 24, h - 24), 13.6, 5, '#ff9ad0');
  });

  // signs that stand out from the house fronts, a letter under a letter
  const blade = (n, text, col, edge, ground, top) => sign(n, ground, (x, y, w, h, X) => {
    back(x, y, w, h, ground, '#040306', 48); const y0 = y + (top ? w * 0.95 : 26), n = text.length, step = (y + h - 26 - y0) / n, size = Math.min(w * 0.74, step * 1.12); if (top) top(X, y + w * 0.52, w);
    [...text].forEach((c, i) => { const Y = y0 + (i + 0.5) * step; letters(g, c, X, Y + size * 0.355, '600 #px ' + JOST, size, col, { w: 3.6, fill: rgba(col, 0.5) }); when(x + 14, Y - step / 2, w - 28, step, 0.05 + i * 0.08, 'write'); });
    chain(oblong(x + 8, y + 8, w - 16, h - 16), 13.3, 4.4, edge);
  });
  blade('hotel', 'HOTEL', '#ffcf4a', '#ff9a3a', '#0c2418'); blade('theatre', 'THEATRE', '#ff3a4a', '#ffe08a', '#1c0608'); blade('music', 'MUSIC', '#c07aff', '#ff8ad0', '#12082a'); blade('toys', 'TOYS', '#ffe04a', '#5ad0ff', '#1c0a10'); blade('books', 'BOOKS', '#6aff8a', '#fff0b0', '#06180c'); blade('diner', 'DINER', '#ff5ab0', '#6af0ff', '#081424');
  blade('chess', 'CHESS', '#4ae0ff', '#ffd05a', '#061420', (X, Y) => { tube(g, [[X - 17, Y + 24, 1], [X - 12, Y + 10], [X - 7, Y - 4], [X - 14, Y - 6, 1], [X + 14, Y - 6, 1], [X + 7, Y - 4], [X + 12, Y + 10], [X + 17, Y + 24, 1], [X - 17, Y + 24, 1]], '#ffd05a', 3.8); tube(g, disc(X, Y - 18, 11), '#ffd05a', 3.8); });
  // a tall glass with a straw: bubbles rise in it
  sign('soda', '#100414', (x, y, w, h, X) => {
    back(x, y, w, h, '#2a0a22', '#100414', 44); const PINK = '#ff5aa8', CREAM = '#fff0d0'; tube(g, [[X - 48, y + 96, 1], [X - 30, y + 258, 1], [X - 12, y + 280], [X - 10, y + 304], [X - 40, y + 318, 1], [X + 40, y + 318, 1], [X + 10, y + 304], [X + 12, y + 280], [X + 30, y + 258, 1], [X + 48, y + 96, 1]], CREAM, 5); tube(g, `M ${X - 43} ${y + 134} H ${X + 43}`, PINK, 5);
    tube(g, [[X - 46, y + 94], [X - 34, y + 66], [X - 8, y + 62], [X + 8, y + 44], [X + 34, y + 62], [X + 46, y + 94]], '#ffe08a', 5); tube(g, disc(X - 4, y + 38, 9), '#ff3a4a', 4.5); tube(g, `M ${X + 16} ${y + 56} L ${X + 40} ${y + 22} L ${X + 58} ${y + 22}`, '#ff3a4a', 5); for (let i = 0; i < 12; i++) { const px = X + [-18, 6, 20, -6][i % 4], py = y + 240 - i * 8.6; tube(g, disc(px, py, 4), PINK, 3); when(px - 9, py - 4.3, 18, 8.6, 1 - (i % 4) / 4 - 0.02, 'chase'); }
    letters(g, 'SODA', X, y + 368, '600 #px ' + JOST, 46, '#6af0ff', { sp: 5, w: 3.2, fill: 'rgba(106,240,255,0.4)' }); chain(oblong(x + 9, y + 9, w - 18, h - 18), 13.2, 4.6, '#ffb0d8');
  });
  // an arrow of lamps that points down to a door
  sign('arrow', '#0c0406', (x, y, w, h, X) => {
    back(x, y, w, h, '#240810', '#0c0406'); const A2 = [[x + 34, y + 60], [x + 226, y + 60], [x + 268, y + 100], [x + 268, y + 216], [x + 318, y + 216], [x + 236, y + 338], [x + 160, y + 216], [x + 204, y + 216], [x + 204, y + 124], [x + 34, y + 124]]; chain(loop(A2), 14, 5.6, '#ffd35a'); tube(g, 'M ' + [[x + 52, y + 78], [x + 218, y + 78], [x + 250, y + 108], [x + 250, y + 234], [x + 286, y + 234], [x + 236, y + 304], [x + 186, y + 234], [x + 222, y + 234], [x + 222, y + 106], [x + 52, y + 106]].map((p) => p.join(' ')).join(' L ') + ' Z', '#ff3a4a', 4.4);
    letters(g, 'OPEN', x + 104, y + 196, '600 #px ' + JOST, 46, '#6af0ff', { sp: 2, w: 3.4, fill: 'rgba(106,240,255,0.4)' }); letters(g, 'TILL', x + 104, y + 252, '600 #px ' + JOST, 46, '#6af0ff', { sp: 2, w: 3.4, fill: 'rgba(106,240,255,0.4)' }); letters(g, 'DAWN', x + 92, y + 308, '600 #px ' + JOST, 46, '#ffb84a', { sp: 2, w: 3.4, fill: 'rgba(255,184,74,0.4)' });
  });
  // the boards over the theatres' doors: black letters on white light
  const board = (n, a, b, c) => sign(n, '#fff3cf', (x, y, w, h, X) => { const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, '#fff8e0'); k.addColorStop(1, '#ffe6a8'); g.fillStyle = k; g.fillRect(x, y, w, h); g.fillStyle = c; g.textAlign = 'center'; g.font = `600 ${fit(a, '600 #px ' + JOST, 40, w - 48, 0)}px ${JOST}`; g.fillText(a, X, y + 58); g.font = `600 ${fit(b, '600 #px ' + JOST, 30, w - 48, 0)}px ${JOST}`; g.fillText(b, X, y + 94); chain(oblong(x + 7, y + 7, w - 14, h - 14), 13.2, 4.6, '#ff9a2a'); });
  board('marquee', 'THE ROYAL GAME', 'A MUSICAL IN 64 SQUARES', '#7a0c1c'); board('marquee2', 'THE KNIGHT LEAPS', 'EVERY EVENING AT EIGHT', '#0c2a5a');
  sign('bulbs', '#140806', (x, y, w, h) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 21; i++) { const px = x + 8.2 + i * 16.4, py = y + 8 + j * 16; bulb(g, px, py, 6, '#ffc24a'); when(px - 8.2, py - 8, 16.4, 16, ((i + j) % 3) / 3 + 0.02, 'chase'); } });
  sign('tubes', '#060410', (x, y, w, h) => { for (const [i, c] of ['#ff3a9a', '#3ae8ff', '#ffb52e'].entries()) tube(g, `M ${x - 20} ${y + 12 + i * 16} H ${x + w + 20}`, c, 5); });
  // the news running round the tower, in lamps: five by seven to a letter
  sign('ticker', '#0a0502', (x, y, w, h) => {
    const F = { A: '01110100011000111111100011000110001', B: '11110100011000111110100011000111110', C: '01110100011000010000100001000101110', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', F: '11111100001000011110100001000010000', G: '01110100011000010111100011000101110', H: '10001100011000111111100011000110001', I: '01110001000010000100001000010001110', J: '00111000100001000010000101001001100', K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', O: '01110100011000110001100011000101110', P: '11110100011000111110100001000010000', Q: '01110100011000110001101011001001101', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', V: '10001100011000110001100010101000100', W: '10001100011000110101101011101110001', X: '10001100010101000100010101000110001', Y: '10001100010101000100001000010000100', Z: '11111000010001000100010001000011111', ' ': '0'.repeat(35), ',': '00000000000000000000001000010001000', '.': '00000000000000000000000000110001100', '*': '00100001001111101110011101010110001' };
    const text = '* CHACKMATE. THE JOURNEY REACHES NEW YORK  * CHESS CLUB OPENS ON BROADWAY  ', d = 2048 / (text.length * 6); g.fillStyle = '#0a0502'; g.fillRect(x, y, w, h); const r = d * 0.47, y0 = y + h / 2 - 3.5 * d + d / 2; [...text].forEach((c, i) => { for (let k = 0; k < 35; k++) if ((F[c] || F[' '])[k] === '1') bulb(g, x + (i * 6 + k % 5 + 0.5) * d, y0 + Math.floor(k / 5) * d, r, c === '*' ? '#ff5a3a' : '#ffb52e', 0.6); }); console.log('ticker: ' + text.length + ' letters, ' + d.toFixed(2) + ' px a lamp');
    for (const q of [2, h - 4]) { g.fillStyle = '#ffc860'; g.fillRect(x, y + q, w, 2); }
  });

  // the signs that stay: painted boards and lamps, for the square behind
  const [D, b] = canvas(...FLAT); b.fillStyle = '#08060a'; b.fillRect(0, 0, ...FLAT); b.lineCap = b.lineJoin = 'round';
  const flat = (n, ground, fn) => { const [x, y, w, h] = BOARDS[n]; b.save(); b.beginPath(); b.rect(x, y, w, h); b.clip(); b.fillStyle = ground; b.fillRect(x, y, w, h); fn(x, y, w, h, x + w / 2, y + h / 2); b.restore(); };
  const line = (t, X, Y, font, size, w, col, o) => { b.font = font.replace('#', size); let s = size; for (; s > 8; s--) { b.font = font.replace('#', s); if (b.measureText(t).width + (o && o.sp || 0) * (t.length - 1) <= w) break; } letters(b, t, X, Y, font, s, col, ON2({ w: s * 0.045, fill: rgba(col, 0.55) }, o)); }, ON2 = (a, c) => Object.assign({}, a, c);
  flat('royal', '#1a0410', (x, y, w, h, X) => { line('PALACE', X, y + 118, '700 #px ' + CINZEL, 110, w - 60, '#ffcf6a', { sp: 6 }); tube(b, `M ${x + 60} ${y + 146} H ${x + w - 60}`, '#ff4a7a', 5); line('THEATRE OF STARS', X, y + 204, '500 #px ' + JOST, 44, w - 80, '#fff0d0', { sp: 4 }); tube(b, box(x + 14, y + 14, w - 28, h - 28, 26), '#ff4a7a', 5); });
  flat('grand', '#0a1420', (x, y, w, h, X) => { line('GRAND HOTEL', X, y + 106, '700 #px ' + CINZEL, 80, w - 50, '#ffe0a0', { sp: 4 }); tube(b, box(x + 10, y + 10, w - 20, h - 20, 12), '#ff9a3a', 4.5); });
  flat('gazette', '#100a06', (x, y, w, h, X) => line('THE EVENING GAZETTE', X, y + 62, '600 #px ' + CORM, 52, w - 40, '#fff0d0', { w: 1.6 }));
  flat('roof', '#0c0418', (x, y, w, h, X) => { line('Roof Garden', X, y + 118, 'italic 600 #px ' + CORM, 104, w - 60, '#ff6ac0', {}); tube(b, [[x + 70, y + 150], [X, y + 138], [x + w - 70, y + 150]], '#5ae8ff', 4.5); });
  flat('candy', '#2a0818', (x, y, w, h, X) => { for (let i = 0; i < 3; i++) { const cy = y + 84, cx = X + (i - 1) * 74; tube(b, disc(cx, cy, 26), ['#ff5aa0', '#ffe04a', '#6af0c0'][i], 5); tube(b, `M ${cx - 26} ${cy} L ${cx - 38} ${cy - 13} V ${cy + 13} Z M ${cx + 26} ${cy} L ${cx + 38} ${cy - 13} V ${cy + 13} Z`, ['#ff5aa0', '#ffe04a', '#6af0c0'][i], 4); } line('SWEETS', X, y + 200, '600 #px ' + JOST, 66, w - 40, '#fff0d0', { sp: 3 }); });
  flat('phono', '#0a0c24', (x, y, w, h, X) => { tube(b, disc(X, y + 96, 66), '#6ab8ff', 5); tube(b, disc(X, y + 96, 44), '#6ab8ff', 3); tube(b, disc(X, y + 96, 18), '#ffb84a', 5); line('RECORDS', X, y + 218, '600 #px ' + JOST, 54, w - 40, '#ffd86a', { sp: 2 }); });
  flat('shoes', '#1c0c04', (x, y, w, h, X) => line('SHOES & HATS', X, y + 86, '600 #px ' + JOST, 70, w - 50, '#ffb84a', { sp: 4 })); flat('hats', '#04140c', (x, y, w, h, X) => line('FLOWERS', X, y + 88, 'italic 600 #px ' + CORM, 96, w - 60, '#8affa0', { sp: 4 })); flat('cafe', '#1c0410', (x, y, w, h, X) => line('ICE CREAM', X, y + 88, '600 #px ' + JOST, 76, w - 50, '#ff8ac8', { sp: 5 }));
  flat('radio', '#06101c', (x, y, w, h, X) => { for (let i = 1; i < 4; i++) for (const q of [-1, 1]) tube(b, Array.from({ length: 9 }, (_, k) => { const a = (k / 8 - 0.5) * 1.5; return [X + q * Math.cos(a) * i * 26, y + 84 + Math.sin(a) * i * 26]; }), '#5ad8ff', 4.5); tube(b, disc(X, y + 84, 7), '#ff5a5a', 5); tube(b, `M ${X} ${y + 94} V ${y + 146}`, '#ffd86a', 5); line('RADIO', X, y + 216, '600 #px ' + JOST, 66, w - 60, '#ffd86a', { sp: 4 }); });
  flat('toy', '#200a08', (x, y, w, h, X) => { tube(b, disc(X, y + 92, 42), '#ffb04a', 5); for (const q of [-1, 1]) { tube(b, disc(X + q * 34, y + 56, 16), '#ffb04a', 5); tube(b, disc(X + q * 15, y + 84, 4), '#fff0d0', 4); } tube(b, [[X - 14, y + 108], [X, y + 116], [X + 14, y + 108]], '#fff0d0', 4); line('TOYS', X, y + 214, '600 #px ' + JOST, 70, w - 60, '#6af0ff', { sp: 5 }); });
  flat('cinema', '#120418', (x, y, w, h, X) => { line('CINEMA', X, y + 132, '700 #px ' + JOST, 120, w - 70, '#ff4a6a', { sp: 8 }); line('ALL TALKING, ALL SINGING', X, y + 196, '500 #px ' + JOST, 32, w - 80, '#ffe9b0', { sp: 3 }); tube(b, box(x + 14, y + 20, w - 28, h - 40, 14), '#5ae8ff', 5); });
  flat('ballet', '#04101a', (x, y, w, h, X) => { line('BALLROOM', X, y + 116, '700 #px ' + CINZEL, 90, w - 60, '#7ae8ff', { sp: 5 }); for (let i = 0; i < 9; i++) { const c = X - 160 + i * 40; tube(b, `M ${c - 12} ${y + 160} L ${c} ${y + 142} L ${c + 12} ${y + 160}`, '#ff7ab8', 4); } });
  // what sprites.py made, once it has: our crest goes on the airship's flank
  if (IMG.sprites) {
    const y = SHEET[1] - 128; g.drawImage(IMG.sprites, 0, y); m.drawImage(IMG.cover, 0, y); m.save(); m.globalCompositeOperation = 'multiply'; m.fillStyle = '#ff0000'; m.fillRect(0, y, SHEET[0], 128); m.restore();
    const X = 1536 + 292, Y = y + 62, k = 0.155; g.fillStyle = '#4a1038'; g.fill(disc(X, Y, 23)); g.strokeStyle = '#ffcf6a'; g.lineWidth = 2.6; g.stroke(disc(X, Y, 23)); g.lineWidth = 0.9; g.stroke(disc(X, Y, 19.4)); g.fillStyle = '#ffc650'; g.fill(smooth(move(KNIGHT, X + 92 * k, Y - 129 * k, k, true)));
  }
  return { signs: A, 'signs-m': B, boards: D };
}

async function main(out) {
  const { chromium } = require('playwright'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => console.log(m.text()));
  await p.setContent(`<style>${fs.readFileSync(path.join(ROOT, 'vendor/fonts.css'), 'utf8')}</style>`);
  const jong = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'src/ads/jongclub-wordmark.svg')).toString('base64');
  const drawn = ['sprites', 'sprites-m'].map((n) => path.join(out, n + '.png')).filter((f) => fs.existsSync(f)).map((f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64'));
  const r = await p.evaluate(`(async () => {
    await Promise.all(['700 80px "Cinzel"', '600 80px "Jost"', '500 80px "Jost"', '600 80px "Cormorant Garamond"', 'italic 600 80px "Cormorant Garamond"'].map((f) => document.fonts.load(f)));
    const [im, sprites, cover] = await Promise.all(${JSON.stringify([jong, ...drawn])}.map(async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; }));
    const r = (${draw.toString()})(${pen.toString()}, ${[SHEET, FLAT, SIGNS, BOARDS, HOW].map((a) => JSON.stringify(a)).join(', ')}, { jongclub: im, sprites, cover }), png = {}; for (const k in r) png[k] = r[k].toDataURL('image/png').split(',')[1]; return png;
  })()`);
  for (const k in r) { fs.writeFileSync(path.join(out, k + '.png'), Buffer.from(r[k], 'base64')); console.log(k); }
  fs.writeFileSync(path.join(out, 'signs.json'), JSON.stringify({ SHEET, FLAT, SIGNS, BOARDS, HANG }));
  await b.close();
}
module.exports = { SHEET, FLAT, SIGNS, BOARDS, HANG, HOW };
if (require.main === module) main(process.argv[2]);
