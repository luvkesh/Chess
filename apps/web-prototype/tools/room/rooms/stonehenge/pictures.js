'use strict';
// What is carved, painted and picked at Stonehenge:   node rooms/stonehenge/pictures.js OUT [names...]
//   table   the top of the altar stone, seen from above: spirals, lozenges and chevrons as on the pots and passage
//           graves of the time, rubbed with ochre, and the line of the midsummer sunrise (up is north)
//   art     the running bands of its rim and of the grooved pots (BANDS)
//   plants  grass, wild flowers and trodden earth, to be cut out (PLANTS)
// Each comes with a mask (<name>-m): red what is cut in, green what stands out.
const { run } = require('../../pen.js');
const TABLE = [2048, 1816, 21.2, 18.8];                                                    // dots, units
const BANDS = { spiral: [0, 256, 256], chevron: [256, 128, 128], lozenge: [384, 128, 128], cord: [512, 64, 64], comb: [576, 64, 64], plain: [640, 128, 256], clay: [768, 128, 128], claydots: [896, 128, 64] };      // from, high, one motif long
const PLANTS = { tuft: [0, 0, 256, 256], blades: [256, 0, 256, 256], seed: [512, 0, 256, 256], daisy: [768, 0, 256, 256], butter: [0, 256, 256, 256], harebell: [256, 256, 256, 256], clover: [512, 256, 256, 256], thistle: [768, 256, 256, 256], earth: [0, 512, 512, 512], poppy: [512, 512, 256, 256], sorrel: [768, 512, 256, 256], ash: [512, 768, 256, 256], fern: [768, 768, 256, 256] };

function draw(pen, name, TABLE, BANDS, PLANTS) {
  const P = pen({ red: '#8c3a22', ochre: '#a8622c', dark: '#5b4a3c', white: '#e8dfca' }, 23), { TAU, R, pair, shape, line, disc, box, bar } = P, mix = (a, b, t) => a + (b - a) * t, res = {};
  // a groove picked with a stone: its edge trembles
  const shaky = (pts, k) => pts.map(([x, y]) => [x + (R() - 0.5) * k, y + (R() - 0.5) * k]);
  const curl = (x, y, r, turns, a0, q) => Array.from({ length: Math.round(turns * 22) + 1 }, (_, i) => { const t = i / Math.round(turns * 22), a = a0 + q * t * turns * TAU, d = r * (1 - 0.93 * t); return [x + Math.cos(a) * d, y + Math.sin(a) * d]; });
  const groove = (c, pts, w, o) => line(c, shaky(pts, w * 0.16), (o && o.col) || 'red', w, { sunk: 1 });
  const straight = (x0, y0, x1, y1, step) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (step || 34))); return Array.from({ length: n + 1 }, (_, i) => [mix(x0, x1, i / n), mix(y0, y1, i / n)]); };
  // straight grooves with corners: every leg by itself
  const legs = (c, pts, w, o) => { for (let i = 0; i < pts.length - 1; i++) groove(c, straight(...pts[i], ...pts[i + 1]), w, o); };

  if (name === 'table') {
    const [W, H, UX] = TABLE, u = W / UX, c = pair(W, H, '#a59a88'), X = (x) => W / 2 + x * u, Y = (z) => H / 2 + z * u, w = 0.15 * u;
    const frame = (hx, hz, r, n) => { const p = [], e = [[hx - r, -hz + r, -TAU / 4], [hx - r, hz - r, 0], [-hx + r, hz - r, TAU / 4], [-hx + r, -hz + r, TAU / 2]]; for (const [x, z, a] of e) for (let i = 0; i <= n; i++) { const t = a + i / n * TAU / 4; p.push([X(x + Math.cos(t) * r), Y(z + Math.sin(t) * r)]); } p.push(p[0]); return p; };
    const whole = (hx, hz, r) => { const q = frame(hx, hz, r, 7), p = []; for (let i = 0; i < q.length - 1; i++) p.push(...straight(...q[i], ...q[i + 1], 40).slice(0, -1)); p.push(p[0]); return p; };
    groove(c, whole(9.55, 8.42, 1.5), w * 1.15); groove(c, whole(8.55, 7.42, 1.1), w);
    // between the two: chevrons along the long sides, lozenges along the short ones
    for (const q of [-1, 1]) {
      const n = 26; for (let i = 0; i < n; i++) { const x0 = mix(-7.0, 7.0, i / n), x1 = mix(-7.0, 7.0, (i + 1) / n), m = (x0 + x1) / 2; if (Math.abs(m) < 0.8) continue; legs(c, [[X(x0), Y(q * 8.16)], [X(m), Y(q * 7.70)], [X(x1), Y(q * 8.16)]], w * 0.72, { col: i % 2 ? 'red' : 'ochre' }); }
      const k = 11; for (let i = 0; i < k; i++) { const z0 = mix(-5.9, 5.9, i / k), z1 = mix(-5.9, 5.9, (i + 1) / k), m = (z0 + z1) / 2; legs(c, [[X(q * 8.80), Y(m)], [X(q * 9.05), Y(z0 + 0.05)], [X(q * 9.30), Y(m)], [X(q * 9.05), Y(z1 - 0.05)], [X(q * 8.80), Y(m)]], w * 0.66, { col: 'red' }); shape(c, disc(X(q * 9.05), Y(m), w * 0.42), 'ochre', { sunk: 1 }); }
    }
    // corners: two spirals that run into each other
    for (const [q, s] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const [dx, dz, r, a] of [[7.12, 6.42, 0.98, 0.1], [5.35, 6.62, 0.62, 2.4], [7.55, 4.90, 0.62, 4.1]]) groove(c, curl(X(q * dx), Y(s * dz), r * u, r > 0.9 ? 4 : 2.6, a, q * s), w * 0.92, { col: r > 0.9 ? 'red' : 'ochre' });
    // the rising sun in the north, and the line it comes along
    for (const r of [0.55, 0.95, 1.35]) groove(c, Array.from({ length: 30 }, (_, i) => { const a = Math.PI + i / 29 * Math.PI; return [X(Math.cos(a) * r), Y(-6.15 + Math.sin(a) * r * 0.86)]; }), w);
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) / 9 * Math.PI; groove(c, straight(X(Math.cos(a) * 1.55), Y(-6.15 + Math.sin(a) * 1.55 * 0.86), X(Math.cos(a) * 1.92), Y(-6.15 + Math.sin(a) * 1.92 * 0.80), 12), w * 0.8, { col: 'ochre' }); }
    groove(c, straight(X(-1.9), Y(-6.02), X(1.9), Y(-6.02)), w * 0.9); groove(c, straight(X(0), Y(6.0), X(0), Y(8.9)), w); shape(c, disc(X(0), Y(6.6), w * 1.6), 'red', { sunk: 1 });
    for (const q of [-1, 1]) for (let i = 0; i < 3; i++) shape(c, disc(X(q * (0.75 + i * 0.62)), Y(6.75 + 0.12 * i), w * (1.3 - 0.25 * i)), 'ochre', { sunk: 1 });      // cups for the days
    return { table: c.a, 'table-m': c.b };
  }

  if (name === 'art') {
    const N = 2048, c = pair(N, 1024, '#a59a88'), g = c.g;
    { const [y, h, m] = BANDS.spiral, w = 13; for (let i = -1; i <= N / m; i++) { const x = (i + 0.5) * m; groove(c, curl(x, y + h * 0.52, 88, 3.2, i % 2 ? 0 : Math.PI, i % 2 ? 1 : -1), w, { col: 'red' }); groove(c, [[x + 88, y + h * 0.52], [x + 108, y + h * (i % 2 ? 0.80 : 0.22)], [x + m / 2, y + h * (i % 2 ? 0.88 : 0.13)], [x + m - 108, y + h * (i % 2 ? 0.80 : 0.22)], [x + m - 88, y + h * 0.52]], w * 0.8, { col: 'ochre' }); } for (const q of [10, h - 10]) groove(c, straight(0, y + q, N, y + q, 64), 9); }
    for (const [n, y0] of [['chevron', 0], ['clay', 0]]) { const [y, h, m] = BANDS[n]; if (n === 'clay') bar(c, 0, y, N, h, '#a4603a'); for (let i = 0; i < N / m; i++) for (const k of [0, 30, 60]) legs(c, [[i * m, y + y0 + 14 + k + 36], [(i + 0.5) * m, y + 14 + k], [(i + 1) * m, y + 14 + k + 36]], n === 'clay' ? 7 : 9, { col: n === 'clay' ? '#5a2c18' : k === 30 ? 'ochre' : 'red' }); }
    { const [y, h, m] = BANDS.lozenge; for (let i = 0; i < N / m; i++) for (const k of [1, 0.55]) { const x = (i + 0.5) * m, Y = y + h / 2, a = m * 0.46 * k, b = h * 0.40 * k; legs(c, [[x - a, Y], [x, Y - b], [x + a, Y], [x, Y + b], [x - a, Y]], 8, { col: k === 1 ? 'red' : 'ochre' }); } }
    { const [y, h] = BANDS.cord; for (let i = 0; i < N / 16; i++) line(c, [[i * 16, y + h - 14], [i * 16 + 12, y + 14]], '#6e6354', 7, { sunk: 1 }); }
    { const [y, h] = BANDS.comb; for (const q of [16, 32, 48]) groove(c, straight(0, y + q, N, y + q, 48), 7, { col: '#6e6354' }); void h; }
    { const [y, h, m] = BANDS.claydots; bar(c, 0, y, N, h, '#a4603a'); for (const q of [16, h - 16]) groove(c, straight(0, y + q, N, y + q, 40), 8, { col: '#5a2c18' }); for (let i = 0; i < N / m; i++) for (const q of [0.36, 0.64]) shape(c, disc((i + (q > 0.5 ? 0.5 : 0)) * m + 16, y + h * q, 9), '#5a2c18', { sunk: 1 }); }
    void g; return { art: c.a, 'art-m': c.b };
  }

  // on glass: what is not painted is cut away
  const c = pair(1024, 1024, null), g = c.g; g.clearRect(0, 0, 1024, 1024); g.lineCap = 'round'; g.lineJoin = 'round';
  const cell = (n, fn) => { const [x, y, w, h] = PLANTS[n]; g.save(); g.beginPath(); g.rect(x + 1, y + 1, w - 2, h - 2); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  // a blade of grass: from its foot, l long, leaning by a, its tip bent by k
  const blade = (x, y, a, l, w, col, k) => { const tip = [x + Math.sin(a) * l + k * l * 0.4, y - Math.cos(a) * l * (1 - Math.abs(k) * 0.25)], mid = [x + Math.sin(a) * l * 0.5, y - Math.cos(a) * l * 0.62]; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(mid[0] - w * 0.8, mid[1], ...tip); g.quadraticCurveTo(mid[0] + w * 0.8, mid[1], x + w, y); g.closePath(); g.fillStyle = col; g.fill(); };
  const green = (l) => `hsl(${mix(72, 98, R())},${mix(30, 48, R())}%,${(l || 24) + 20 * R()}%)`, straw = () => `hsl(${mix(46, 58, R())},${mix(30, 46, R())}%,${48 + 18 * R()}%)`;
  const grass = (n, long, wide, dry, spread) => { for (let i = 0; i < n; i++) { const x = 128 + (R() - 0.5) * spread, back = i / n; blade(x, 257, (x - 128) * 0.0045 + (R() - 0.5) * 0.42, long * (0.55 + 0.45 * R()) * (1 - 0.35 * back), wide * (0.7 + 0.6 * R()), R() < dry ? straw() : green(18 + 14 * back), (R() - 0.5) * 0.9); } };
  const stalk = (x0, y0, x1, y1, k, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + k, (y0 + y1) / 2, x1, y1); g.stroke(); };
  const leaf = (x, y, a, l, w, col) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, -w, l, 0); g.quadraticCurveTo(l * 0.4, w, 0, 0); g.fillStyle = col; g.fill(); g.restore(); };
  cell('tuft', () => grass(96, 246, 3.6, 0.14, 150)); cell('blades', () => grass(60, 190, 4.4, 0.05, 190));
  cell('seed', () => { grass(46, 170, 3.2, 0.20, 130); for (let i = 0; i < 17; i++) { const x = 128 + (R() - 0.5) * 210, y = 22 + 70 * R(); stalk(128 + (x - 128) * 0.35, 257, x, y, (R() - 0.5) * 22, 1.8, straw()); const a = Math.atan2(y - 257, (x - 128) * 0.65); for (let j = 0; j < 13; j++) { const t = j * 4.2; for (const q of [-1, 1]) leaf(x - Math.cos(a) * t, y - Math.sin(a) * t, a + q * 0.45, 9 - j * 0.12, 2.4, straw()); } } });
  const bloom = (n, foot, low, high, leaves, head) => { grass(leaves, 120, 3.4, 0.05, 150); for (let i = 0; i < n; i++) { const x = 20 + 216 * (i + 0.2 + 0.6 * R()) / n, y = mix(low, high, R()); stalk(128 + (x - 128) * foot, 257, x, y, (R() - 0.5) * 26, 2.2, green(26)); head(x, y, i); } };
  cell('daisy', () => bloom(11, 0.45, 34, 140, 40, (x, y) => { const s = 0.55 + 0.45 * R(), t = (R() - 0.5) * 0.7; g.save(); g.translate(x, y); g.rotate(t); g.scale(1, s); for (let k = 0; k < 17; k++) { g.save(); g.rotate(k / 17 * TAU); g.fillStyle = k % 3 ? '#f8f5ec' : '#e4e3da'; g.beginPath(); g.ellipse(13, 0, 9.5, 2.9, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#e0a21e'; g.beginPath(); g.arc(0, 0, 6.4, 0, TAU); g.fill(); g.fillStyle = '#f4c84a'; g.beginPath(); g.arc(-1.4, -1.6, 3.4, 0, TAU); g.fill(); g.restore(); }));
  cell('butter', () => bloom(15, 0.45, 40, 170, 44, (x, y) => { g.save(); g.translate(x, y); g.scale(1, 0.72); for (let k = 0; k < 5; k++) { g.save(); g.rotate(k / 5 * TAU + 0.3); g.fillStyle = k % 2 ? '#f6cb16' : '#e9b50c'; g.beginPath(); g.ellipse(6.4, 0, 6.6, 5.2, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#c98d08'; g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill(); g.restore(); }));
  cell('harebell', () => bloom(12, 0.4, 40, 150, 40, (x, y) => { const q = R() < 0.5 ? -1 : 1; stalk(x, y, x + q * 9, y + 7, 0, 1.4, '#6f7d4a'); g.save(); g.translate(x + q * 9, y + 6); g.rotate(q * -0.25); g.fillStyle = `hsl(${232 + 14 * R()},${46 + 12 * R()}%,${62 + 10 * R()}%)`; g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(-9, 10, -11, 21); g.lineTo(-6.5, 17.5); g.lineTo(-3, 22); g.lineTo(0, 17.5); g.lineTo(4, 22); g.lineTo(7, 17.5); g.lineTo(11, 21); g.quadraticCurveTo(9, 10, 3, 0); g.closePath(); g.fill(); g.restore(); }));
  cell('clover', () => { grass(30, 90, 3.2, 0.03, 170); for (let i = 0; i < 34; i++) { const x = 14 + 228 * R(), y = 150 + 86 * R(); stalk(x, 257, x, y, 6 * (R() - 0.5), 1.6, green(24)); for (let k = 0; k < 3; k++) leaf(x, y, k * TAU / 3 + R(), 15, 8, green(24)); } for (let i = 0; i < 13; i++) { const x = 18 + 220 * R(), y = 96 + 70 * R(), pink = R() < 0.65; stalk(x, 257, x, y, 10 * (R() - 0.5), 1.9, green(26)); for (let k = 0; k < 46; k++) { const a = R() * TAU, r = 11 * Math.sqrt(R()); g.fillStyle = pink ? `hsl(${322 + 12 * R()},${44 + 16 * R()}%,${56 + 22 * R()}%)` : `hsl(60,18%,${78 + 16 * R()}%)`; g.beginPath(); g.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.86, 1.6, 4, a + Math.PI / 2, 0, TAU); g.fill(); } } });
  cell('thistle', () => bloom(6, 0.35, 26, 120, 26, (x, y) => { for (let k = 0; k < 9; k++) leaf(x + (128 - x) * 0.30 * k / 9 * 1.1, y + 18 + k * 13, (k % 2 ? 0.5 : Math.PI - 0.5) + 0.3 * R(), 30, 7, `hsl(${100 + 10 * R()},20%,${36 + 10 * R()}%)`); g.fillStyle = '#56703f'; g.beginPath(); g.ellipse(x, y + 8, 10, 11, 0, 0, TAU); g.fill(); for (let k = 0; k < 46; k++) { const a = -Math.PI / 2 + (R() - 0.5) * 1.9; g.strokeStyle = `hsl(${300 + 16 * R()},${46 + 14 * R()}%,${46 + 22 * R()}%)`; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x + (R() - 0.5) * 10, y + 1); g.lineTo(x + Math.cos(a) * 17, y + 2 + Math.sin(a) * 18); g.stroke(); } }));
  cell('poppy', () => bloom(8, 0.4, 36, 140, 40, (x, y) => { g.save(); g.translate(x, y); g.scale(1, 0.72); for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * TAU / 4 + 0.4); g.fillStyle = k % 2 ? '#c92a1c' : '#e2452c'; g.beginPath(); g.ellipse(8, 0, 11.5, 10.5, 0, 0, TAU); g.fill(); g.restore(); } g.fillStyle = '#231418'; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); g.restore(); }));
  cell('sorrel', () => bloom(12, 0.4, 24, 110, 40, (x, y) => { for (let k = 0; k < 44; k++) { const t = R(); g.fillStyle = `hsl(${8 + 16 * R()},${44 + 14 * R()}%,${36 + 18 * R()}%)`; g.beginPath(); g.ellipse(x + (128 - x) * 0.22 * t + (R() - 0.5) * 11 * (0.4 + t), y + t * 76, 2.4, 2, 0, 0, TAU); g.fill(); } }));
  cell('fern', () => { for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.24 + (R() - 0.5) * 0.1, l = 226 - 14 * Math.abs(i - 4), col = `hsl(${92 + 12 * R()},${36 + 10 * R()}%,${22 + 12 * R()}%)`; for (let j = 1; j < 26; j++) { const t = j / 26, b = a + (i - 4) * 0.10 * t, x = 128 + Math.cos(b) * l * t, y = 256 + Math.sin(b) * l * t, w = 44 * Math.pow(Math.sin(Math.PI * (0.08 + 0.9 * t)), 0.8) * (1 - 0.35 * t); for (const q of [-1, 1]) leaf(x, y, b + q * 1.12, w, 4.4, col); } } });
  // trodden chalky earth, torn at its edges; and ashes
  const patch = (n, col, grit, seed) => cell(n, (w, h) => { const k = Array.from({ length: 9 }, () => R() * TAU), rim = (a) => w * 0.40 * (1 + 0.10 * Math.sin(a * 3 + k[0]) + 0.07 * Math.sin(a * 5 + k[1]) + 0.05 * Math.sin(a * 9 + k[2]) + 0.03 * Math.sin(a * 17 + k[3])); g.beginPath(); for (let i = 0; i < 220; i++) { const a = i / 220 * TAU, r = rim(a); g[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.closePath(); g.fillStyle = col; g.fill(); for (let i = 0; i < 2600 * (w / 512) ** 2 + 500; i++) { const a = R() * TAU, r = rim(a) * Math.sqrt(R()) * (R() < 0.10 ? 1.16 : 1.02), s = (0.8 + 3.6 * R() * R()) * w / 512; g.fillStyle = grit(); g.beginPath(); g.ellipse(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, s * 1.3, s, R() * 3, 0, TAU); g.fill(); } void seed; });
  patch('earth', '#7f6f58', () => { const l = R(); return l < 0.42 ? `hsl(${34 + 8 * R()},${18 + 8 * R()}%,${34 + 14 * R()}%)` : l < 0.86 ? `hsl(${36 + 6 * R()},${18 + 8 * R()}%,${48 + 12 * R()}%)` : `hsl(44,16%,${68 + 14 * R()}%)`; });
  patch('ash', '#4a4541', () => { const l = R(); return l < 0.5 ? `hsl(20,6%,${12 + 14 * R()}%)` : `hsl(30,5%,${40 + 34 * R()}%)`; });
  return { plants: c.a };
}
if (require.main === module) run(process.argv[2], draw, process.argv.slice(3).length ? process.argv.slice(3) : ['table', 'art', 'plants'], [TABLE, BANDS, PLANTS]).catch((e) => { console.log('FAIL', e.message); process.exit(1); });
module.exports = { TABLE, BANDS, PLANTS };
