'use strict';
// Draws the pictures of the roof garden over Times Square, 1930:   node rooms/deco/pictures.js OUT [names...]
//   panes   the windows of the houses outside, eight side by side: six rooms with their lights on, two dark (far.py)
//   shops   eight shop windows, four to a row (far.py)
//   art     the running borders (BANDS) and the single pictures (SPOTS): gold, chrome, pearl and woods laid into black lacquer
//   glass   what shines by itself: lamp glass, etched doors, the radio's dial, a clock, lit windows (LIT)
//   table   a quarter of the table's top: a skyline and a sunburst in black lacquer, gold and mother of pearl
//   floor   terrazzo between strips of brass: fans over fans
// Flat colours stand for gold, stones and woods: surfaces.py puts the real ones in their place.
const { run } = require('../../pen.js');
const BANDS = { gold: [0, 64, 256], chrome: [64, 64, 256], black: [128, 64, 256], ivory: [192, 64, 256], reed: [256, 64, 256], stud: [320, 48, 48], fans: [368, 128, 128], chevron: [496, 96, 96], steps: [592, 96, 128], fountain: [688, 192, 256], city: [880, 208, 512] };      // top, height, repeat
const SPOTS = { door: [0, 1088, 416, 896], dial: [416, 1088, 512, 288], sun: [928, 1088, 512, 512], drum: [1440, 1088, 320, 320], clock: [1760, 1088, 288, 288], paper: [416, 1376, 320, 416], stand: [736, 1376, 192, 256], menu: [1440, 1408, 320, 416], panel: [928, 1600, 512, 448], plate: [1760, 1376, 288, 128], lens: [1760, 1504, 192, 192], label: [736, 1632, 192, 96], checks: [1440, 1840, 512, 64], seat: [1440, 1920, 128, 128] };
const LIT = { rib: [0, 0, 256, 256], wins: [256, 0, 256, 256], tuner: [512, 0, 256, 128], face: [768, 0, 256, 256], leaf: [0, 256, 256, 768], shell: [512, 128, 256, 128], menu: [256, 256, 512, 320], sundial: [768, 256, 256, 256], bulb: [256, 576, 128, 128], hot: [768, 512, 256, 64] };      // hot: eight colours of neon, side by side
const TABLE = { reach: 12.4, side: 10.4 };      // units its picture reaches; from the middle to a side of the hexagon

function draw(pen, name, BANDS, SPOTS, LIT, TABLE) {
  const C = { gold: '#e3b34a', old: '#c98a2a', chrome: '#c9ced6', steel: '#8f969f', black: '#120f10', ivory: '#f0e6cf', pearl: '#e9e4e2', green: '#12483a', jade: '#3f8f74', k: '#5a3a14', red: '#9c1f2c', paper: '#efe8d6', ink: '#1d1a18',
    macassar: '#3a2016', walnut: '#7a4a26', maple: '#d9b076', rose: '#8c3f24', n: '#0f0b09', g: '#0e3329', o: '#ffcc33', e: '#efe6da', h: '#43210f', c: '#d9ccb0', s: '#c0c8d2' };
  const P = pen(C, 1930), { R, TAU, pair, smooth, shape, line, brush, disc, box, bar } = P;
  const both = (n, c) => ({ [n]: c.a, [n + '-m']: c.b });
  const p2 = (x, y) => x.toFixed(1) + ' ' + y.toFixed(1), poly = (pts) => 'M ' + pts.map((p) => p2(...p)).join(' L ') + ' Z';
  // a ray from (x, y), between two angles (0 to the right, a quarter turn up); its outer end is round or straight
  const ray = (x, y, r0, r1, a, b, round) => { const q = (r, t) => p2(x + Math.cos(t) * r, y - Math.sin(t) * r), k = r1 * Math.sin((b - a) / 2); return `M ${q(r0, a)} L ${q(r1, a)} ${round ? `A ${k.toFixed(1)} ${k.toFixed(1)} 0 0 0 ${q(r1, b)}` : `A ${r1} ${r1} 0 0 0 ${q(r1, b)}`} L ${q(r0, b)} ${r0 ? `A ${r0} ${r0} 0 0 1 ${q(r0, a)}` : ''} Z`; };
  // a fan of n rays in turn in these colours
  const fan = (c, x, y, r0, r1, n, a0, a1, cols, o) => { for (let i = 0; i < n; i++) { const w = (a1 - a0) / n, t = Math.abs((i + 0.5) / n * 2 - 1), r = r1 * (o && o.tall ? 1 - o.tall * t * t : 1); shape(c, ray(x, y, r0, r, a0 + i * w, a0 + (i + 1) * w, !(o && o.straight)), cols[i % cols.length], Object.assign({ proud: 1, line: 2, edge: 'old' }, o)); } };
  // a tower that steps back, w wide and h high, standing at (x, y); its windows are cut
  function tower(c, x, y, w, h, kind, col, o) {
    const S = [[[1, 0.42], [0.74, 0.68], [0.50, 0.84], [0.28, 0.92], [0.05, 1]], [[1, 0.55], [0.80, 0.80], [0.58, 0.90], [0.16, 0.95], [0.03, 1]], [[1, 0.30], [0.86, 0.58], [0.70, 0.82], [0.54, 1]], [[1, 0.70], [0.62, 0.88], [0.30, 1]]][kind], pts = [], back = []; let y0 = 0;
    for (const [k, t] of S) { pts.push([x - w * k / 2, y - y0 * h], [x - w * k / 2, y - t * h]); back.push([x + w * k / 2, y - y0 * h], [x + w * k / 2, y - t * h]); y0 = t; } o = o || {}; shape(c, poly(pts.concat(back.reverse())), col, Object.assign({ proud: 1, line: 2.5, edge: 'gold' }, o));
    const n = o.rows || 3; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, top = Math.abs(u) < 0.4 ? S[1][1] : S[0][1]; line(c, `M ${p2(x + u * w * 0.36, y - 4)} L ${p2(x + u * w * 0.36, y - h * top + 6)}`, o.win || 'gold', w * (o.fine || 0.36) / n, {}); }
  }

  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const rgba = (r, q, b, a) => `rgba(${r},${q},${b},${a === undefined ? 1 : a})`;

  function panes() {      // each 128 by 256
    const [c, g] = canvas(1024, 256), W = 128, H = 256;
    for (let n = 0; n < 8; n++) {
      const x = n * W; g.save(); g.beginPath(); g.rect(x, 0, W, H); g.clip(); const lit = n < 6, warm = [[255, 206, 128], [255, 190, 104], [255, 222, 160], [250, 180, 96], [216, 226, 220], [255, 204, 140]][n] || [40, 42, 68];
      const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, rgba(...warm)); q.addColorStop(1, lit ? rgba(warm[0] * 0.72, warm[1] * 0.62, warm[2] * 0.5) : rgba(66, 46, 82)); g.fillStyle = q; g.fillRect(x, 0, W, H);
      if (!lit) { g.fillStyle = 'rgba(112,96,110,0.55)'; g.fillRect(x, 0, W, n % 2 ? 60 : 104); for (const [y, col] of [[40, 'rgba(255,70,150,0.42)'], [170, 'rgba(70,220,255,0.30)']]) { const k = g.createRadialGradient(x + (n % 2 ? 30 : 96), y, 0, x + (n % 2 ? 30 : 96), y, 70); k.addColorStop(0, col); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(x, 0, W, H); } }
      const dark = (a) => `rgba(46,24,16,${a})`;
      if (n === 0) { g.fillStyle = rgba(252, 226, 176); g.fillRect(x, 0, W, 92); for (let i = 0; i < 9; i++) { g.fillStyle = dark(0.10); g.fillRect(x, i * 10.4, W, 2); } g.fillStyle = dark(0.55); g.fillRect(x, 90, W, 4); g.fillRect(x + 62, 94, 3, 14); g.fillStyle = dark(0.6); g.fill(smooth([[x + 78, 256, 1], [x + 76, 200], [x + 92, 186], [x + 90, 170], [x + 100, 160], [x + 110, 170], [x + 108, 186], [x + 124, 200], [x + 126, 256, 1]])); }
      if (n === 1) { for (const [a, b] of [[0, 30], [98, 128]]) for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${170 - i % 2 * 40},${50 + i % 2 * 14},40,0.9)`; g.fillRect(x + a + i * (b - a) / 6, 0, (b - a) / 6, H); } g.fillStyle = dark(0.65); g.fill(smooth([[x + 52, 176, 1], [x + 58, 150, 1], [x + 78, 150, 1], [x + 84, 176, 1]])); g.fillRect(x + 66, 176, 4, 34); g.fillRect(x + 40, 210, 56, 5); }
      if (n === 2) { for (let i = 0; i < 11; i++) { g.fillStyle = dark(0.16); g.fillRect(x, i * 14 + 4, W, 6); } g.fillStyle = dark(0.5); g.fillRect(x, 156, W, 4); }
      if (n === 3) { g.fillStyle = dark(0.4); g.fillRect(x, 120, 44, 136); for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.fillStyle = ['#7a3020', '#30505a', '#8a6a28', '#5a2a4a', '#2a4a30'][(i + j) % 5]; g.fillRect(x + 3 + j * 8, 124 + i * 26, 6, 20); } g.fillStyle = 'rgba(255,240,200,0.9)'; g.fill(disc(x + 92, 70, 16)); }
      if (n === 4) { g.fillStyle = dark(0.35); g.fillRect(x + 8, 180, 112, 6); for (const a of [34, 88]) { g.fill(smooth([[x + a - 17, 180, 1], [x + a - 15, 146], [x + a, 138], [x + a + 15, 146], [x + a + 17, 180, 1]])); g.fill(disc(x + a, 126, 11, 13)); } }
      if (n === 5) { g.fillStyle = 'rgba(255,244,214,0.55)'; for (const s of [0, 1]) g.fill(smooth(s ? [[x + 128, 0, 1], [x + 70, 0, 1], [x + 84, 90], [x + 116, 170, 1], [x + 128, 176, 1]] : [[x, 0, 1], [x + 58, 0, 1], [x + 44, 90], [x + 12, 170, 1], [x, 176, 1]])); g.fillStyle = 'rgba(60,84,40,0.8)'; for (let i = 0; i < 9; i++) g.fill(disc(x + 46 + R() * 36, 206 + R() * 26, 10, 4, R() * 3)); g.fillStyle = dark(0.8); g.fillRect(x + 48, 228, 32, 28); }
      g.fillStyle = lit ? 'rgba(40,24,18,0.92)' : 'rgba(8,8,12,1)'; for (const r of [[x, 0, 6, H], [x + W - 6, 0, 6, H], [x, 0, W, 6], [x, H - 7, W, 7], [x, H * 0.5 - 4, W, 8]]) g.fillRect(...r); g.restore();
    }
    return { panes: c };
  }

  function shops() {      // each 256 by 192
    const [c, g] = canvas(1024, 384), W = 256, H = 192, hues = [['#ffd28a', '#e8925a'], ['#ffe6b4', '#d8a06a'], ['#ffe0a0', '#c86a4a'], ['#ffd8a0', '#8a5a3a'], ['#fff0c8', '#e0a878'], ['#ffc8a0', '#b84a5a'], ['#d8f0ff', '#7aa0c8'], ['#ffe8b0', '#c88a4a']];
    for (let n = 0; n < 8; n++) {
      const x = n % 4 * W, y = Math.floor(n / 4) * H; g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); const q = g.createLinearGradient(0, y, 0, y + H); q.addColorStop(0, hues[n][0]); q.addColorStop(1, hues[n][1]); g.fillStyle = q; g.fillRect(x, y, W, H);
      const base = y + 156; g.fillStyle = 'rgba(90,40,24,0.55)'; g.fillRect(x, base, W, 40); const at = (i, k) => x + (i + 0.5) * W / k, C = ['#c8243c', '#1f6a8a', '#2a7a4a', '#e0a020', '#6a2a7a', '#f4ecd8'];
      for (let i = 0; i < 5; i++) {
        const a = at(i, 5), col = C[(i + n) % 6]; g.fillStyle = col; g.strokeStyle = '#4a2a1c'; g.lineWidth = 2;
        if (n === 0) { g.fill(disc(a, base - 40 - i % 2 * 26, 22, 6)); g.fill(smooth([[a - 12, base - 42 - i % 2 * 26, 1], [a - 10, base - 60 - i % 2 * 26], [a, base - 64 - i % 2 * 26], [a + 10, base - 60 - i % 2 * 26], [a + 12, base - 42 - i % 2 * 26, 1]])); g.beginPath(); g.moveTo(a, base - 36 - i % 2 * 26); g.lineTo(a, base); g.stroke(); }      // hats
        if (n === 1) { for (let j = 0; j < 3; j++) { g.fillStyle = [col, '#fff4e0', col][j]; g.fillRect(a - 20 + j * 5, base - 14 - j * 13, 40 - j * 10, 12); } g.fillStyle = '#d02030'; g.fill(disc(a, base - 46, 4)); }      // cakes
        if (n === 2) { for (let j = 0; j < 12; j++) { g.fillStyle = C[(i + j) % 6]; g.fill(disc(a + Math.cos(j * 2.4) * 15, base - 50 + Math.sin(j * 2.4) * 16, 7)); } g.fillStyle = '#2a5a30'; g.fill(smooth([[a - 10, base, 1], [a - 14, base - 30, 1], [a + 14, base - 30, 1], [a + 10, base, 1]])); }      // flowers
        if (n === 3) for (let j = 0; j < 3; j++) for (let k = 0; k < 6; k++) { g.fillStyle = C[(i * 3 + j + k) % 6]; g.fillRect(a - 23 + k * 7.8, base - 34 - j * 42, 6.6, 32); }      // books
        if (n === 4) { g.fillStyle = col; g.fill(smooth([[a - 18, base, 1], [a - 7, base - 48, 1], [a - 13, base - 82], [a, base - 88], [a + 13, base - 82], [a + 7, base - 48, 1], [a + 20, base, 1]])); g.fillStyle = '#f0d0b0'; g.fill(disc(a, base - 100, 9, 11)); }      // gowns
        if (n === 5) { g.fillStyle = '#6a3a1e'; g.fill(smooth([[a - 20, base, 1], [a - 20, base - 34], [a, base - 60], [a + 20, base - 34], [a + 20, base, 1]])); g.fillStyle = '#ffd070'; g.fill(disc(a, base - 32, 10)); g.fillRect(a - 12, base - 14, 24, 5); }      // radios
        if (n === 6) { g.fillStyle = col; g.fill(disc(a, base - 18, 17)); g.fill(disc(a, base - 46, 12)); for (const e of [-9, 9]) g.fill(disc(a + e, base - 56, 5)); }      // toys
        if (n === 7) { g.fillStyle = col; g.fill(smooth([[a - 20, base - 10, 1], [a - 18, base - 30], [a - 8, base - 28], [a + 4, base - 16], [a + 20, base - 10], [a + 20, base - 4, 1], [a - 20, base - 4, 1]])); g.fill(smooth([[a - 20, base - 60, 1], [a - 18, base - 80], [a - 8, base - 78], [a + 4, base - 66], [a + 20, base - 60], [a + 20, base - 54, 1], [a - 20, base - 54, 1]])); }      // shoes
      }
      for (let i = 0; i < 6; i++) { const k = g.createRadialGradient(at(i, 6), y + 12, 0, at(i, 6), y + 12, 30); k.addColorStop(0, 'rgba(255,255,240,0.95)'); k.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = k; g.fillRect(x, y, W, 50); } g.fillStyle = '#2a1a14'; for (const r of [[x, y, 5, H], [x + W - 5, y, 5, H], [x, y, W, 5], [x, y + H - 8, W, 8]]) g.fillRect(...r); g.restore();
    }
    return { shops: c };
  }
  function art() {
    const N = 2048, c = pair(N, N, 'black'), G = { proud: 1, line: 2, edge: 'k' };
    for (const n of ['gold', 'chrome', 'black', 'ivory']) bar(c, 0, BANDS[n][0], N, BANDS[n][1], n);
    const along = (n, f) => { const [y, h, m] = BANDS[n]; c.save(); c.clip(box(0, y, N, h)); for (let i = -1; i <= N / m; i++) f(i * m, y, m, h); c.restore(); }, rule = (y, h, col) => bar(c, 0, y, N, h, col, { proud: 1 });
    { const y = BANDS.reed[0]; for (const [a, h] of [[6, 9], [22, 6], [36, 6], [49, 9]]) rule(y + a, h, 'chrome'); }
    along('stud', (x, y, m, h) => { shape(c, disc(x + m / 2, y + h / 2, 15), 'gold', G); }); { const [y, h] = BANDS.stud; rule(y, 4, 'gold'); rule(y + h - 4, 4, 'gold'); }
    along('fans', (x, y, m, h) => { shape(c, disc(x + m / 2, y + h - 4, 63), 'gold', G); shape(c, disc(x + m / 2, y + h - 4, 57), 'black'); fan(c, x + m / 2, y + h - 4, 20, 50, 7, 0, Math.PI, ['pearl', 'jade'], { line: 2.5, edge: 'gold' }); shape(c, disc(x + m / 2, y + h - 4, 16), 'gold', G); bar(c, x - 3, y + 12, 6, 66, 'gold', { proud: 1 }); shape(c, disc(x, y + 60, 9), 'pearl', { proud: 1, line: 4, edge: 'gold' }); }); { const [y, h] = BANDS.fans; rule(y, 6, 'gold'); rule(y + h - 8, 8, 'gold'); }
    along('chevron', (x, y, m, h) => { for (const [a, w, col] of [[6, 14, 'gold'], [26, 22, 'ivory'], [54, 8, 'gold'], [68, 12, 'jade']]) shape(c, poly([[x, y + h - a], [x + m / 2, y + h - a - m / 2 + 4], [x + m, y + h - a], [x + m, y + h - a - w], [x + m / 2, y + h - a - w - m / 2 + 4], [x, y + h - a - w]]), col, { proud: 1, line: 1.5, edge: 'k' }); });
    along('steps', (x, y, m, h) => { [[122, 20, 'gold'], [98, 20, 'black'], [92, 18, 'pearl'], [66, 20, 'gold'], [38, 16, 'jade']].forEach(([w], i) => { const t = [0, 20, 22, 42, 62][i], k = [['gold', 20], ['black', 2], ['ivory', 20], ['gold', 20], ['jade', 20]][i]; if (i !== 1) bar(c, x + m / 2 - w / 2, y + h - 6 - t - k[1], w, k[1], k[0], { proud: 1, line: 2, edge: 'k' }); }); }); rule(BANDS.steps[0] + 90, 6, 'gold'); rule(BANDS.steps[0], 4, 'gold');
    // water that froze as it rose: jets that curl over on both sides of a stem
    along('fountain', (x, y, m, h) => {
      const X = x + m / 2, B = y + h - 10, jet = (q, w, top, r, col, k) => { const pts = [[X + q * 4, B]]; for (let i = 0; i <= 9; i++) { const a = Math.PI - i / 9 * 4.4; pts.push([X + q * (w + r + Math.cos(a) * r * (1 - i * 0.055)), top + r - Math.sin(a) * r * (1 - i * 0.055)]); } brush(c, pts, col, [k * 0.6, k, k, k * 0.9, k * 0.7, k * 0.45], { proud: 1, line: 1.5, edge: 'k' }); };
      for (const q of [-1, 1]) { jet(q, 52, y + 74, 25, 'jade', 12); jet(q, 30, y + 42, 27, 'gold', 13); jet(q, 9, y + 16, 25, 'pearl', 13); } fan(c, X, B, 6, 40, 5, 0.12, Math.PI - 0.12, ['gold', 'jade'], { line: 2, edge: 'k' });
      brush(c, [[X, B], [X, y + 60], [X, y + 18]], 'gold', [12, 9, 3], G); shape(c, disc(x, B - 20, 13), 'pearl', { proud: 1, line: 4, edge: 'gold' }); shape(c, disc(x, B - 52, 8), 'gold', G); shape(c, disc(x, B - 74, 5), 'gold', G);
    }); { const [y, h] = BANDS.fountain; rule(y, 6, 'gold'); rule(y + h - 8, 8, 'gold'); }
    // the sun comes up behind the towers
    along('city', (x, y, m, h) => {
      const X = x + m / 2, B = y + h - 10; for (let i = 0; i < 18; i++) { const w = Math.PI / 18; shape(c, ray(X, B, 60, 300, i * w + w * 0.18, (i + 1) * w - w * 0.18, false), i % 2 ? 'gold' : 'old', { proud: 1, line: 0 }); }
      shape(c, disc(X, B, 74), 'gold', G); for (const [dx, w, t, k, col] of [[-226, 52, 104, 2, 'steel'], [226, 52, 104, 2, 'steel'], [-172, 46, 142, 0, 'ivory'], [172, 46, 142, 0, 'ivory'], [-120, 48, 92, 3, 'jade'], [120, 48, 92, 3, 'jade'], [-72, 44, 128, 2, 'pearl'], [72, 44, 128, 2, 'pearl'], [0, 62, 190, 0, 'chrome'], [-36, 30, 74, 3, 'ivory'], [36, 30, 74, 3, 'ivory'], [256, 56, 82, 3, 'ivory'], [-256, 56, 82, 3, 'ivory']]) tower(c, X + dx, B, w, t, k, col, { win: 'black', edge: 'k' });
    }); { const [y, h] = BANDS.city; rule(y, 6, 'gold'); rule(y + h - 10, 10, 'gold'); }

    const within = (n, f, round) => { const [x, y, w, h] = SPOTS[n]; c.save(); c.clip(round ? disc(x + w / 2, y + h / 2, w / 2) : box(x, y, w, h)); c.at(x, y, 1); f(w, h); c.restore(); }, text = (t, x, y, size, col, o) => { o = o || {}; for (const [g, k] of [[c.g, C[col] || col], [c.m, o.flat ? null : '#0f0']]) if (k) { g.font = `${o.weight || 700} ${size}px ${o.font || 'Cinzel'}`; g.textAlign = o.left ? 'left' : 'center'; g.textBaseline = 'middle'; g.fillStyle = k; g.fillText(t, x, y); } };
    // half of a lift's doors: woods and brass, fans that open one above the other; its left edge is where the two halves meet
    within('door', (w, h) => {
      bar(c, 0, 0, w, h, 'macassar'); const F = { line: 3, edge: 'gold', proud: 0 };
      const tier = (y, r, n, cols) => { shape(c, disc(0, y, r + 20), 'gold', { line: 0 }); shape(c, disc(0, y, r + 14), 'walnut', { line: 0 }); for (let i = 0; i < n; i++) { const q = Math.PI / 2 / n; shape(c, ray(0, y, r * 0.26, r, i * q, (i + 1) * q, true), cols[i % cols.length], F); } shape(c, disc(0, y, r * 0.24), 'gold', { proud: 1 }); shape(c, disc(0, y, r * 0.15), 'jade', { line: 3, edge: 'k' }); bar(c, 0, y, w, h - y, 'macassar'); };
      tier(330, 300, 8, ['maple', 'rose', 'walnut', 'rose']); bar(c, 0, 330, w, 7, 'gold', { proud: 1 }); tier(590, 236, 7, ['maple', 'jade', 'walnut']); bar(c, 0, 590, w, 7, 'gold', { proud: 1 }); tier(806, 192, 6, ['maple', 'rose', 'walnut']); bar(c, 0, 806, w, 7, 'gold', { proud: 1 });
      for (let i = 0; i < 5; i++) { const x = 330 + i * 16; bar(c, x, 346, 6, h - 346, 'gold', { proud: 1 }); } for (const y of [842, 858, 874]) bar(c, 0, y, w, 5, 'gold', { proud: 1 });
      for (const b of [[0, 0, w, 10], [w - 12, 0, 12, h], [0, 0, 7, h], [0, h - 10, w, 10]]) bar(c, ...b, 'gold', { proud: 1 });
    });
    // the hand above the lift tells its floor
    within('dial', (w, h) => {
      const X = w / 2, Y = h - 26; bar(c, 0, 0, w, h, 'black'); shape(c, ray(X, Y, 0, 250, 0, Math.PI), 'gold', G); shape(c, ray(X, Y, 0, 238, 0, Math.PI), 'ivory'); shape(c, ray(X, Y, 0, 168, 0, Math.PI), 'gold', G); fan(c, X, Y, 30, 156, 13, 0, Math.PI, ['black', 'jade'], { line: 2, edge: 'gold', straight: 1 });
      const F = ['G', '10', '20', '30', '40', '50', '60', '70', 'R']; F.forEach((t, i) => { const a = Math.PI * (1 - (i + 0.5) / F.length); c.save(); c.at(X + Math.cos(a) * 203, Y - Math.sin(a) * 203, 1, 1, Math.PI / 2 - a); text(t, 0, 2, 40, i === 8 ? 'red' : 'ink'); c.restore(); }); bar(c, 0, Y, w, 26, 'gold', { proud: 1 }); for (let i = 0; i < 40; i++) bar(c, i * 13 + 2, Y + 8, 7, 10, 'black');
    });
    within('sun', (w) => { const M = w / 2; shape(c, disc(M, M, 254), 'gold', G); shape(c, disc(M, M, 240), 'black'); fan(c, M, M, 74, 232, 32, 0, TAU, ['gold', 'pearl', 'jade', 'pearl'], { line: 2, edge: 'k' }); shape(c, disc(M, M, 76), 'gold', G); shape(c, disc(M, M, 64), 'black'); fan(c, M, M, 18, 58, 16, 0, TAU, ['gold', 'jade'], { line: 1.5, edge: 'k', straight: 1 }); shape(c, disc(M, M, 18), 'pearl', { proud: 1, line: 3, edge: 'gold' }); }, true);
    // the big drum: the band's name over a skyline
    within('drum', (w) => { const M = w / 2; bar(c, 0, 0, w, w, 'ivory'); for (let i = 0; i < 24; i++) if (i % 2) shape(c, ray(M, M + 60, 0, 260, i * TAU / 24, (i + 1) * TAU / 24), '#f3cf8a'); for (const [dx, a, t, k, col] of [[-96, 34, 70, 2, 'jade'], [96, 34, 70, 2, 'jade'], [-58, 34, 104, 0, 'black'], [58, 34, 104, 0, 'black'], [0, 48, 150, 0, 'red'], [-28, 24, 60, 3, 'jade'], [28, 24, 60, 3, 'jade']]) tower(c, M + dx, M + 60, a, t, k, col, { win: 'gold', proud: 0 }); bar(c, 0, M + 60, w, 200, 'black'); text('THE MIDNIGHT', M, M + 84, 25, 'gold', { flat: 1 }); text('KNIGHTS', M, M + 114, 32, 'gold', { flat: 1 }); line(c, disc(M, M, M - 7), 'gold', 10, { flush: 1 }); }, true);
    within('clock', (w) => { const M = w / 2; bar(c, 0, 0, w, w, 'ivory'); line(c, disc(M, M, M - 8), 'gold', 14, { proud: 1 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.save(); c.at(M + Math.sin(a) * 104, M - Math.cos(a) * 104, 1, 1, a); bar(c, -5, -16, 10, 32, 'ink'); c.restore(); } fan(c, M, M, 20, 74, 24, 0, TAU, ['gold', 'ivory'], { line: 0, straight: 1, proud: 0 }); }, true);
    // the evening paper
    within('paper', (w, h) => {
      bar(c, 0, 0, w, h, 'paper'); text('The Chackmate Times', w / 2, 26, 27, 'ink', { flat: 1, font: 'Cormorant Garamond' }); bar(c, 14, 44, w - 28, 2, 'ink'); text('NEW YORK, 1930      LATE CITY EDITION', w / 2, 54, 9.5, 'ink', { flat: 1, weight: 600, font: 'Jost' }); bar(c, 14, 62, w - 28, 2, 'ink'); text('KNIGHT TAKES CITY', w / 2, 84, 27, 'ink', { flat: 1 }); text('A quiet game on a rooftop stops Broadway', w / 2, 107, 14.5, 'ink', { flat: 1, font: 'Cormorant Garamond' });
      bar(c, 92, 122, 136, 150, '#cfc7b2'); for (const [dx, a, t, k] of [[-46, 24, 70, 2], [46, 24, 78, 2], [-20, 24, 100, 0], [22, 26, 92, 3]]) tower(c, 160 + dx, 262, a, t, k, '#8d8676', { win: '#5d574b', edge: '#5d574b', proud: 0, line: 1 }); bar(c, 92, 262, 136, 10, '#3d392f'); c.g.fillStyle = C.ink; c.g.fill(smooth([[142, 264, 1], [138, 244], [150, 214], [144, 200], [158, 184], [168, 168, 1], [178, 186], [190, 214], [182, 222], [170, 214], [178, 246], [180, 264, 1]]));      // a knight against the towers
      const col = (x, y, k, n) => { for (let i = 0; i < n; i++) bar(c, x, y + i * 7.4, k * (i % 6 === 5 ? 0.45 + 0.4 * R() : 1), 2.6, '#6d675a'); }; col(14, 124, 68, 38); col(238, 124, 68, 38); col(92, 292, 62, 15); col(166, 292, 62, 15);
    });
    within('stand', (w, h) => { bar(c, 0, 0, w, h, 'black'); for (const [a, k, col] of [[0, 12, 'gold'], [18, 4, 'gold']]) line(c, box(a + k / 2, a + k / 2, w - 2 * a - k, h - 2 * a - k), col, k, { proud: 1 }); fan(c, w / 2, h - 30, 24, 84, 9, 0.05, Math.PI - 0.05, ['gold', 'ivory'], { line: 2, edge: 'k' }); shape(c, disc(w / 2, 78, 44), 'gold', G); shape(c, disc(w / 2, 78, 36), 'black'); text('MK', w / 2, 81, 32, 'gold'); });
    within('menu', (w, h) => { bar(c, 0, 0, w, h, 'black'); line(c, box(8, 8, w - 16, h - 16), 'gold', 6, { proud: 1 }); fan(c, w / 2, 78, 14, 50, 9, 0, Math.PI, ['gold', 'jade'], { line: 2, edge: 'k' }); text('SODA FOUNTAIN', w / 2, 104, 25, 'gold'); bar(c, 40, 124, w - 80, 2, 'gold'); ['Black & White', 'Egg Cream', 'Banana Split', 'Root Beer Float', 'Ice Cream Soda', 'Cherry Phosphate', 'Hot Fudge Sundae', 'Malted Milk'].forEach((t, i) => { text(t, 34, 150 + i * 30, 24, 'ivory', { flat: 1, left: 1, weight: 600, font: 'Cormorant Garamond' }); text(['15', '10', '25', '15', '15', '10', '20', '15'][i] + '¢', w - 48, 150 + i * 30, 22, 'gold', { flat: 1, weight: 600, font: 'Cormorant Garamond' }); }); });
    // panels between the lifts: dark ebony, a tall lotus in brass and light woods
    within('panel', (w, h) => { bar(c, 0, 0, w, h, 'macassar'); for (const a of [12, 28]) line(c, box(a, a, w - 2 * a, h - 2 * a), 'gold', a === 12 ? 7 : 3, { proud: 1 }); for (const [y, r, cols] of [[h - 44, 178, ['walnut', 'maple', 'rose']], [h - 44, 104, ['jade', 'maple']]]) fan(c, w / 2, y, 30, r, 11, 0.06, Math.PI - 0.06, cols, { line: 3, edge: 'gold', proud: 0 }); fan(c, w / 2, h - 200, 0, 176, 5, Math.PI * 0.30, Math.PI * 0.70, ['maple', 'rose'], { line: 3, edge: 'gold', proud: 0, tall: 0.3 }); shape(c, disc(w / 2, h - 44, 30), 'gold', G); bar(c, 32, h - 44, w - 64, 8, 'gold', { proud: 1 }); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) bar(c, w / 2 + q * (196 - i * 14) - 3, 60 + i * 26, 6, h - 104 - i * 26, 'gold', { proud: 1 }); });
    within('plate', (w, h) => { bar(c, 0, 0, w, h, 'gold'); line(c, box(8, 8, w - 16, h - 16), 'k', 3); text('MAIL', w / 2, h / 2 + 4, 52, 'black', { flat: 1 }); for (const q of [-1, 1]) fan(c, w / 2 + q * 104, h / 2 + 16, 4, 24, 5, 0, Math.PI, ['black'], { line: 0, proud: 0 }); });
    within('lens', (w) => { const M = w / 2, g = c.g; bar(c, 0, 0, w, w, 'black'); for (const [r, col] of [[94, '#1b1b1f'], [80, 'chrome'], [74, '#0c0c10'], [58, '#191d2a'], [44, '#0a0c14']]) shape(c, disc(M, M, r), col); const q = g.createRadialGradient(M - 14, M - 16, 0, M, M, 44); q.addColorStop(0, 'rgba(150,170,230,0.9)'); q.addColorStop(0.4, 'rgba(90,60,140,0.6)'); q.addColorStop(1, 'rgba(10,10,20,0)'); g.fillStyle = q; g.fill(disc(M, M, 44)); }, true);
    within('label', (w, h) => { bar(c, 0, 0, w, h, 'red'); line(c, box(6, 6, w - 12, h - 12), 'gold', 4, { proud: 1 }); text('TAXI', w / 2, h / 2 + 3, 46, 'gold'); });
    within('checks', (w, h) => { bar(c, 0, 0, w, h, 'ivory'); for (let i = 0; i < 16; i++) bar(c, i * 32, i % 2 ? 0 : 32, 32, 32, 'black'); });
    within('seat', (w) => { const M = w / 2; bar(c, 0, 0, w, w, 'red'); line(c, disc(M, M, M - 6), 'chrome', 12, { proud: 1 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(c, `M ${M} ${M} L ${p2(M + Math.cos(a) * 52, M + Math.sin(a) * 52)}`, '#6d1420', 2); } shape(c, disc(M, M, 7), 'chrome', { proud: 1 }); }, true);
    return both('art', c);
  }

  function glass() {      // what shines by itself; 1 is as bright as white
    const c = pair(1024, 1024, '#000000'), g = c.g, at = (n, f) => { const [x, y, w, h] = LIT[n]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); }, rect = (x, y, w, h, k) => { g.fillStyle = k; g.fillRect(x, y, w, h); };
    const wash = (x, y, r, w, h, a) => { const k = g.createRadialGradient(x, y, 0, x, y, r); a.forEach((v, i) => k.addColorStop(i / (a.length - 1), v)); g.fillStyle = k; g.fillRect(0, 0, w, h); };
    at('rib', (w, h) => {                                                          // fluted glass, brightest where the lamp stands behind it
      const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#e79a48'); v.addColorStop(0.30, '#ffd896'); v.addColorStop(0.58, '#fff0ce'); v.addColorStop(0.86, '#ffcb80'); v.addColorStop(1, '#de8f3e'); g.fillStyle = v; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) { const k = g.createLinearGradient(i * 16, 0, i * 16 + 16, 0); k.addColorStop(0, 'rgba(128,64,18,0.78)'); k.addColorStop(0.22, 'rgba(214,140,62,0.35)'); k.addColorStop(0.46, 'rgba(255,251,238,0.80)'); k.addColorStop(0.72, 'rgba(255,214,140,0.10)'); k.addColorStop(1, 'rgba(128,64,18,0.78)'); g.fillStyle = k; g.fillRect(i * 16, 0, 16, h); }
    });
    at('wins', (w, h) => { rect(0, 0, w, h, '#0b0907'); for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) { const v = R(); if (v < 0.13) continue; rect(i * 32 + 9, j * 21.33 + 3, 14, 15, v < 0.3 ? '#b9783a' : v < 0.75 ? '#ffce7a' : '#ffe7b6'); } });
    at('tuner', (w, h) => { rect(0, 0, w, h, '#ffc46a'); wash(w / 2, h, h * 1.25, w, h, ['rgba(255,238,196,1)', 'rgba(255,206,120,0.7)', 'rgba(196,104,34,0.95)']); g.strokeStyle = '#3a1c0c'; for (let i = 0; i <= 40; i++) { const a = Math.PI * (0.06 + 0.88 * i / 40), r = i % 5 ? 92 : 82; g.lineWidth = i % 5 ? 1.5 : 3; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * r, h - Math.sin(a) * r); g.lineTo(w / 2 + Math.cos(a) * 104, h - Math.sin(a) * 104); g.stroke(); } g.fillStyle = '#3a1c0c'; g.font = '700 17px Jost'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['55', '60', '70', '80', '100', '120', '150'].forEach((t, i) => { const a = Math.PI * (0.91 - 0.82 * i / 6); g.fillText(t, w / 2 + Math.cos(a) * 66, h - Math.sin(a) * 66); }); g.strokeStyle = '#c02018'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2 + 44, h - 92); g.stroke(); });
    at('face', (w) => { const M = w / 2; rect(0, 0, w, w, '#000'); wash(M, M, M, w, w, ['#fff2cc', '#ffe6b0', '#ffd488', '#f0b058']); g.strokeStyle = '#2a1408'; for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; g.lineWidth = i % 5 ? 2 : 9; g.beginPath(); g.moveTo(M + Math.sin(a) * (i % 5 ? 108 : 86), M - Math.cos(a) * (i % 5 ? 108 : 86)); g.lineTo(M + Math.sin(a) * 118, M - Math.cos(a) * 118); g.stroke(); } g.lineCap = 'round'; for (const [a, r, k] of [[0.68, 58, 11], [4.71, 88, 7]]) { g.lineWidth = k; g.beginPath(); g.moveTo(M - Math.sin(a) * 14, M + Math.cos(a) * 14); g.lineTo(M + Math.sin(a) * r, M - Math.cos(a) * r); g.stroke(); } g.fillStyle = '#2a1408'; g.fill(disc(M, M, 10)); });      // five and twenty to... a quarter to nearly two
    // one leaf of the glass doors: a sunburst etched into milky glass; its left edge is where the two leaves meet
    at('leaf', (w, h) => {
      const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#ffd79a'); k.addColorStop(0.45, '#ffc070'); k.addColorStop(1, '#d98238'); g.fillStyle = k; g.fillRect(0, 0, w, h); const clear = (d) => { g.fillStyle = 'rgba(255,248,226,0.85)'; g.fill(new Path2D(d)); g.strokeStyle = 'rgba(150,80,26,0.8)'; g.lineWidth = 2; g.stroke(new Path2D(d)); };
      for (let i = 0; i < 9; i++) { const q = Math.PI / 18; clear(ray(0, 470, 74, i % 2 ? 236 : 208, i * q + 0.02, (i + 1) * q - 0.02, true)); } clear(ray(0, 470, 0, 60, 0, Math.PI / 2)); clear(poly([[0, 486], [150, 486], [150, 498], [0, 498]])); clear(poly([[0, 510], [110, 510], [110, 520], [0, 520]]));
      for (let i = 0; i < 6; i++) { const q = Math.PI / 12; clear(ray(0, 190, 40, 130 - i % 2 * 18, i * q + 0.03, (i + 1) * q - 0.03, true)); } for (let i = 0; i < 4; i++) clear(poly([[204 - i * 22, 540 + i * 30], [212 - i * 22, 540 + i * 30], [212 - i * 22, 744], [204 - i * 22, 744]])); clear(poly([[0, 560], [96, 560], [96, 570], [0, 570]]));
      for (const [x, y, r, a] of [[60, 640, 70, 0.20], [170, 660, 60, 0.18], [120, 330, 90, 0.10]]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(90,40,16,${a * 2})`); q.addColorStop(1, 'rgba(90,40,16,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }      // people behind it, seen as shades
    });
    at('shell', (w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#fff0cc'); k.addColorStop(0.3, '#ffcf86'); k.addColorStop(1, '#c86a28'); g.fillStyle = k; g.fillRect(0, 0, w, h); });
    at('menu', (w, h) => { rect(0, 0, w, h, '#2a0f0a'); const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#c23a2a'); k.addColorStop(1, '#8c1f1a'); g.fillStyle = k; g.fillRect(8, 8, w - 16, h - 16); g.strokeStyle = '#ffe2a0'; g.lineWidth = 5; g.strokeRect(20, 20, w - 40, h - 40); g.fillStyle = '#fff2cf'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 58px Cinzel'; g.fillText('SODA', w / 2, 84); g.fillText('FOUNTAIN', w / 2, 150); g.fillStyle = '#ffd27a'; g.fillRect(90, 194, w - 180, 4); g.font = '600 44px Cormorant Garamond'; g.fillText('Ice cream and egg creams', w / 2, 240); });
    at('sundial', (w) => { const M = w / 2; wash(M, M, M, w, w, ['#fff6dc', '#ffe0a0', '#ffc060', '#d07828']); for (let i = 0; i < 24; i++) if (i % 2) { g.fillStyle = 'rgba(150,72,20,0.35)'; g.fill(new Path2D(ray(M, M, 26, M, i * TAU / 24, (i + 1) * TAU / 24))); } });
    at('bulb', (w) => { const M = w / 2; rect(0, 0, w, w, '#ffc978'); wash(M, M, M, w, w, ['#ffffff', '#fff4d0', '#ffd890', '#ffb858']); });
    at('hot', (w, h) => { ['#ff3a8a', '#ff3a28', '#ffa232', '#fff0d8', '#3ce8d4', '#3e94ff', '#54ff82', '#aa5cff'].forEach((k, i) => { rect(i * 32, 0, 32, h, k); }); });
    return { glass: c.a };
  }

  function table() {      // a quarter: x to the right, y toward the players
    const N = 2048, U = N / TABLE.reach, c = pair(N, N, 'n'), k30 = Math.cos(Math.PI / 6), hex = (r) => { const v = r / k30; return `M ${p2(v * U, 0)} L ${p2(v * U / 2, r * U)} L ${p2(0, r * U)}`; }, ring = (r, col, w) => line(c, hex(r), col, w * U), inside = (r) => new Path2D(`${hex(r)} L 0 0 Z`);
    // rays from the middle, black and dark green lacquer, a hair of gold between them
    c.save(); c.clip(inside(9.42)); for (let i = 0; i < 18; i++) { const q = Math.PI / 36, a = i * q; if (i % 2) shape(c, poly([[0, 0], [Math.cos(a) * 14 * U, Math.sin(a) * 14 * U], [Math.cos(a + q) * 14 * U, Math.sin(a + q) * 14 * U]]), 'g'); } for (let i = 0; i <= 18; i++) { const a = i * Math.PI / 36; line(c, `M 0 0 L ${p2(Math.cos(a) * 14 * U, Math.sin(a) * 14 * U)}`, 'o', 0.022 * U); }
    // towers stand up all round the board, and point away from it
    const sky = (turn, list) => { c.save(); c.at(0, 0, 1, 1, turn); for (const [x, d, w, t, k, col, win] of list) { tower(c, x * U, -d * U, w * U, t * U, k, col, { win: win || 'o', fine: win ? 0.30 : 0.15, edge: 'o', line: 0.028 * U, rows: w > 0.7 ? 4 : 3 }); } c.restore(); };
    const back = (q) => [[q * 4.35, 5.5, 0.72, 2.05, 2, 'h', 'o'], [q * 3.55, 5.5, 0.80, 2.75, 0, 'e'], [q * 2.72, 5.5, 0.74, 2.2, 3, 'g', 'o'], [q * 1.90, 5.5, 0.82, 3.10, 2, 'h', 'o'], [q * 1.02, 5.5, 0.78, 2.55, 3, 'e']];
    sky(Math.PI, back(-1).concat(back(1), [[0, 5.5, 1.04, 3.82, 0, 'e']]));
    sky(Math.PI * 2 / 3, [[-3.6, 6.9, 0.78, 1.45, 2, 'h', 'o'], [-2.75, 6.9, 0.80, 2.05, 0, 'e'], [-1.88, 6.9, 0.78, 1.6, 3, 'g', 'o'], [1.88, 6.9, 0.78, 1.6, 3, 'g', 'o'], [-0.98, 6.9, 0.80, 2.1, 2, 'h', 'o'], [0.98, 6.9, 0.80, 2.1, 2, 'h', 'o'], [0, 6.9, 0.96, 2.46, 0, 'e']]); c.restore();
    // the border: small fans in gold and pearl between lines; a great fan in every corner
    const B0 = 9.46, B1 = 10.22; shape(c, `${hex(B1)} L 0 ${B0 * U} L ${p2(B0 / k30 * U / 2, B0 * U)} L ${p2(B0 / k30 * U, 0)} Z`, 'n');
    const row = (turn, from, to) => { c.save(); c.at(0, 0, 1, 1, turn); const w = 0.62, y = -(B0 + 0.03) * U; for (let x = from; x < to; x += w) { const X = x * U; shape(c, ray(X, y, 0, 0.300 * U, 0, Math.PI), 'o'); fan(c, X, y, 0.09 * U, 0.215 * U, 7, 0, Math.PI, ['e', 'n'], { line: 2.5, edge: 'o', proud: 0 }); shape(c, ray(X, y, 0, 0.085 * U, 0, Math.PI), 'o'); shape(c, disc(X + w / 2 * U, y - 0.50 * U, 0.075 * U), 'e', { line: 4, edge: 'o' }); } c.restore(); };
    row(Math.PI, -5.27, 5.6); row(Math.PI * 2 / 3, -5.27, 5.6);
    for (const [r, w] of [[9.44, 0.06], [9.34, 0.022]]) ring(r, 'o', w);
    for (const [x, y, a] of [[TABLE.side / k30, 0, Math.PI], [TABLE.side / k30 / 2, TABLE.side, Math.PI * 2 / 3]]) { const X = x * U, Y = y * U, h = Math.PI / 3; shape(c, ray(X, Y, 0, 3.30 * U, a - h, a + h), 'o'); shape(c, ray(X, Y, 0, 3.24 * U, a - h, a + h), 'n'); fan(c, X, Y, 0.95 * U, 2.98 * U, 13, a - h, a + h, ['e', 'g', 'o', 'g'], { line: 0.028 * U, edge: 'o', proud: 0 }); shape(c, ray(X, Y, 0, 0.92 * U, a - h, a + h), 'o'); fan(c, X, Y, 0.30 * U, 0.80 * U, 7, a - h, a + h, ['n', 'e'], { line: 4, edge: 'o', proud: 0 }); }
    for (const [r, col, w] of [[10.30, 'o', 0.07], [10.20, 's', 0.05]]) ring(r, col, w);
    return both('table', c);
  }

  function floor() {      // two fans to a side, six rows deep
    const N = 1024, c = pair(N, N, 'black'), W = 512, H = N / 6, r = 256; for (let j = -2; j < 8; j++) for (let i = -1; i < 3; i++) {
      const x = i * W + (j & 1 ? W / 2 : 0), y = j * H; shape(c, disc(x, y, r), 'o'); shape(c, disc(x, y, r - 5), 'black'); shape(c, disc(x, y, r - 26), 'o'); shape(c, disc(x, y, r - 30), 'black');
      const Y = y + H * 0.5; for (let k = 0; k < 9; k++) { const q = Math.PI * 0.80 / 9, a = Math.PI * 0.10 + k * q, d = r - 48, m = a + q / 2, R1 = (d * d - (H * 0.5) ** 2 * Math.cos(m) ** 2) ** 0.5 + H * 0.5 * Math.sin(m); shape(c, ray(x, Y, 62, R1, a + 0.022, a + q - 0.022, true), k % 8 ? k % 2 ? 'black' : 'green' : 'c', { line: 4, edge: 'o' }); } shape(c, disc(x, Y, 52), 'o'); shape(c, disc(x, Y, 46), 'c'); shape(c, disc(x, Y, 24), 'green', { line: 4, edge: 'o' });
    } return both('floor', c);
  }
  return ({ panes, shops, art, glass, table, floor })[name]();
}

module.exports = { BANDS, SPOTS, LIT, TABLE };
if (require.main === module) { const names = process.argv.slice(3); run(process.argv[2], draw, names.length ? names : ['panes', 'shops', 'art', 'glass', 'table', 'floor'], [BANDS, SPOTS, LIT, TABLE], ['700 40px Cinzel', '600 40px "Cormorant Garamond"', '700 40px "Cormorant Garamond"', '600 40px Jost', '700 40px Jost']); }
