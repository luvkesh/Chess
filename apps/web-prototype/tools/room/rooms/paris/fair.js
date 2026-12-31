'use strict';
// Drawings for far.py: node fair.js OUT [plan,hall,dome]
//   plan   the ground of the fair's gardens from above: 360 m across, from 60 m behind the terrace to 700 m before it
//   hall   what one sees through the great windows of the palaces: four halls of iron and glass with their lamps lit
//   dome   an eighth of a dome's skin: glazed tiles, blue, turquoise and gold
const { run } = require('../../pen.js');
function draw(pen, name) {
  const TAU = Math.PI * 2, canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  function plan() {
    const S = 8, X = 180, Z0 = 60, Z1 = -700, [c, g] = canvas(2 * X * S, (Z0 - Z1) * S); g.scale(S, S);
    const P = pen({}, 5), R = P.R, box = (x0, x1, z0, z1, col) => { for (const s of [-1, 1]) { g.fillStyle = col; g.fillRect(X + Math.min(s * x0, s * x1), z0 - Z1, x1 - x0, z1 - z0); } };
    g.fillStyle = '#b39a72'; g.fillRect(0, 0, 2 * X, Z0 - Z1);
    for (let i = 0; i < 26000; i++) { const v = R(); g.fillStyle = v < 0.5 ? 'rgba(92,72,46,0.13)' : 'rgba(236,216,172,0.13)'; const r = 0.12 + R() * R() * 1.1; g.beginPath(); g.ellipse(R() * 2 * X, R() * (Z0 - Z1), r, r * (0.4 + R()), R() * 3, 0, 7); g.fill(); }
    // the walks, trodden paler
    box(15, 31.5, -700, 40, 'rgba(226,204,160,0.30)'); box(64, 92, -700, 40, 'rgba(226,204,160,0.22)');
    const lawn = (x0, x1, z0, z1, flowers) => {
      box(x0 - 0.35, x1 + 0.35, z0 - 0.35, z1 + 0.35, '#cfc2a4'); box(x0, x1, z0, z1, '#3d5a24');
      for (let z = z0; z < z1; z += 5) box(x0, x1, z, Math.min(z1, z + 2.5), 'rgba(96,132,58,0.45)');
      if (flowers) { const a = Math.max(x0, 0.01); box(a + (x0 ? 0.6 : 0), x1 - 0.6, z0 + 0.6, z1 - 0.6, '#2b2015'); box(a + (x0 ? 3.4 : 0), x1 - 3.4, z0 + 3.4, z1 - 3.4, '#46662a'); for (let z = z0 + 3.4; z < z1 - 3.4; z += 5) box(a + (x0 ? 3.4 : 0), x1 - 3.4, z, Math.min(z1 - 3.4, z + 2.5), 'rgba(104,142,62,0.45)'); }
    };
    for (const [z0, z1, f] of [[-58, -28, 1], [-132, -72, 1], [-250, -146, 0], [-400, -264, 0], [-540, -414, 0], [-690, -554, 0]]) lawn(34, 62, z0, z1, f);
    lawn(0, 14, -160, -86, 1); for (const [z0, z1] of [[-250, -174], [-400, -264], [-540, -414], [-690, -554]]) lawn(0, 14, z0, z1, 0);
    // scrolls of pale sand on the first lawns
    g.lineCap = 'round'; g.strokeStyle = '#d9c79a'; for (const s of [-1, 1]) for (const [x, z0, z1] of [[48, -128, -76], [48, -56, -30]]) for (let z = z0 + 9; z < z1 - 5; z += 15) for (const q of [-1, 1]) { g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * 9, r = 5.4 * (1 - t * 0.86); g.lineTo(X + s * x + q * (5.6 - Math.cos(a) * r), z - Z1 + Math.sin(a) * r); } g.stroke(); }
    // the round place with the basin: rings of pale and rosy slabs
    const cx = X, cz = -60 - Z1; for (const [r, col] of [[21, '#cfc0a0'], [20.2, '#a88468'], [18.8, '#d9ccb0'], [14.2, '#b4927a'], [13.6, '#ddd2ba']]) { g.fillStyle = col; g.beginPath(); g.arc(cx, cz, r, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(90,70,52,0.5)'; g.lineWidth = 0.08; for (let i = 0; i < 64; i++) { const a = i / 64 * 2 * Math.PI; g.beginPath(); g.moveTo(cx + Math.cos(a) * 11, cz + Math.sin(a) * 11); g.lineTo(cx + Math.cos(a) * 20, cz + Math.sin(a) * 20); g.stroke(); } for (const r of [15.4, 16.6, 17.8]) { g.beginPath(); g.arc(cx, cz, r, 0, 7); g.stroke(); }
    return { plan: c };
  }

  function hall() {
    const [c, g] = canvas(2048, 1024), R = pen({}, 21).R, W = 512, H = 1024, vx = 256, vy = 640;
    const dark = (a) => `rgba(52,22,10,${a})`, blob = (x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
    const man = (x, y, k, lady) => { g.beginPath(); if (lady) { g.moveTo(x - 15 * k, y); g.quadraticCurveTo(x - 13 * k, y - 26 * k, x - 4 * k, y - 40 * k); g.lineTo(x - 6 * k, y - 60 * k); g.lineTo(x + 6 * k, y - 60 * k); g.lineTo(x + 4 * k, y - 40 * k); g.quadraticCurveTo(x + 19 * k, y - 34 * k, x + 17 * k, y); } else { g.moveTo(x - 9 * k, y); g.lineTo(x - 10 * k, y - 58 * k); g.lineTo(x + 10 * k, y - 58 * k); g.lineTo(x + 9 * k, y); } g.fill(); g.beginPath(); g.ellipse(x, y - 67 * k, 5.5 * k, 7 * k, 0, 0, TAU); g.fill(); if (lady) { g.beginPath(); g.ellipse(x, y - 73 * k, 12 * k, 4 * k, 0, 0, TAU); g.fill(); } else { g.fillRect(x - 6 * k, y - 86 * k, 12 * k, 14 * k); g.fillRect(x - 9 * k, y - 74 * k, 18 * k, 3 * k); } };
    const wheel = (x, y, r, n) => { g.lineWidth = r * 0.13; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.lineWidth = r * 0.06; for (let i = 0; i < n; i++) { const a = i / n * TAU + 0.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } g.beginPath(); g.arc(x, y, r * 0.16, 0, TAU); g.fill(); };
    const show = [
      () => { wheel(180, 800, 118, 8); g.fillRect(286, 780, 150, 120); g.fillRect(300, 690, 46, 100); g.fillRect(200, 792, 170, 14); g.fillRect(398, 640, 22, 150); wheel(420, 850, 44, 6); },                                       // a steam engine
      () => { g.beginPath(); g.arc(256, 720, 118, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,214,130,0.55)'; g.lineWidth = 3; for (const k of [0.25, 0.6, 0.9]) { g.beginPath(); g.ellipse(256, 720, 118 * k, 118, 0, 0, TAU); g.stroke(); } for (const y of [-60, 0, 60]) { g.beginPath(); g.ellipse(256, 720 + y, Math.sqrt(118 * 118 - y * y), 12, 0, 0, TAU); g.stroke(); } g.fillRect(196, 836, 120, 64); g.fillRect(170, 884, 172, 30); },      // the great globe
      () => { g.fillRect(196, 790, 120, 120); g.fillRect(180, 776, 152, 16); g.beginPath(); g.moveTo(222, 776); g.quadraticCurveTo(214, 690, 242, 650); g.lineTo(236, 610); g.quadraticCurveTo(256, 572, 276, 610); g.lineTo(270, 650); g.quadraticCurveTo(300, 690, 290, 776); g.fill(); g.lineWidth = 12; g.beginPath(); g.moveTo(274, 640); g.quadraticCurveTo(312, 610, 318, 556); g.stroke(); blob(320, 546, 46, 'rgba(255,240,190,0.95)'); g.fillStyle = dark(0.9); for (const x of [70, 440]) { g.fillRect(x - 40, 830, 80, 80); g.beginPath(); for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.08 + 0.84 * i / 8); g.moveTo(x, 832); g.quadraticCurveTo(x + Math.cos(a) * 46, 832 + Math.sin(a) * 96, x + Math.cos(a) * 84, 832 + Math.sin(a) * 66); } g.lineWidth = 8; g.stroke(); } },      // a figure with a torch between palms
      () => { g.beginPath(); g.arc(256, 770, 78, 0, TAU); g.fill(); g.fillRect(150, 830, 212, 66); g.fillRect(232, 620, 48, 90); g.fillRect(222, 612, 68, 14); wheel(178, 880, 38, 6); wheel(334, 880, 38, 6); blob(256, 716, 30, 'rgba(255,244,200,0.9)'); g.fillStyle = dark(0.9); g.strokeStyle = 'rgba(255,214,130,0.5)'; g.lineWidth = 4; g.beginPath(); g.arc(256, 770, 62, 0, TAU); g.stroke(); },            // a locomotive
    ];
    for (let n = 0; n < 4; n++) {
      g.save(); g.translate(n * W, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip();
      let q = g.createLinearGradient(0, 0, 0, H); for (const [t, v] of [[0, '#6a3a1a'], [0.30, '#c47a34'], [0.55, '#ffcf80'], [0.68, '#ffe0a2'], [0.86, '#e09a4c'], [1, '#8a4a20']]) q.addColorStop(t, v); g.fillStyle = q; g.fillRect(0, 0, W, H);
      blob(vx, vy, 300, 'rgba(255,240,196,0.85)');
      // the nave: iron arches one behind the other, glass between them
      for (let i = 0; i < 9; i++) { const k = 0.13 * Math.pow(1.36, i), hw = 250 * k * 1.25, spring = vy - 330 * k, foot = vy + 260 * k, a = 0.25 + 0.5 * i / 8; g.strokeStyle = dark(a); for (const [r, w] of [[1, 20], [0.88, 9]]) { g.lineWidth = w * k; g.beginPath(); g.moveTo(vx - hw * r, foot); g.lineTo(vx - hw * r, spring); g.bezierCurveTo(vx - hw * r, spring - hw * 1.15 * r, vx + hw * r, spring - hw * 1.15 * r, vx + hw * r, spring); g.lineTo(vx + hw * r, foot); g.stroke(); } g.lineWidth = 3 * k; g.beginPath(); for (let j = 0; j <= 26; j++) { const u = Math.PI * j / 26, r = j % 2 ? 1 : 0.88; g.lineTo(vx - Math.cos(u) * hw * r, spring - Math.sin(u) * hw * 0.87 * r); } g.stroke(); }
      g.strokeStyle = dark(0.20); g.lineWidth = 2; for (let i = -7; i <= 7; i++) { g.beginPath(); g.moveTo(vx + i * 5, vy - 80); g.lineTo(vx + i * 90, -40); g.stroke(); }
      // galleries on both sides with people at the rail
      for (const s of [-1, 1]) for (const [y0, y1] of [[560, 350], [650, 700]]) { const X0 = vx + s * 60, X1 = vx + s * 270; g.fillStyle = dark(0.55); g.beginPath(); g.moveTo(X0, y0); g.lineTo(X1, y1); g.lineTo(X1, y1 + 46); g.lineTo(X0, y0 + 12); g.fill(); g.strokeStyle = dark(0.6); for (let i = 1; i < 16; i++) { const t = Math.pow(i / 16, 1.6), x = X0 + (X1 - X0) * t, y = y0 + (y1 - y0) * t; g.lineWidth = 1 + 3 * t; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 8 - 30 * t); g.stroke(); if (R() < 0.5) { g.fillStyle = dark(0.8); man(x, y + 4, 0.18 + 0.62 * t, R() < 0.5); } } g.lineWidth = 4; g.beginPath(); g.moveTo(X0, y0 - 8); g.lineTo(X1, y1 - 38); g.stroke(); }
      // round lamps in two rows
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const k = 0.18 * Math.pow(1.55, i), x = vx + s * 86 * k * 1.4, y = vy - 300 * k; g.strokeStyle = dark(0.5); g.lineWidth = 2.5 * k; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 260 * k); g.stroke(); blob(x, y, 74 * k, 'rgba(255,246,214,0.95)'); g.fillStyle = '#fffdf0'; g.beginPath(); g.arc(x, y, 17 * k, 0, TAU); g.fill(); }
      // long flags
      for (const [x, col] of [[58, '#7a1420'], [454, '#1c2f6a']]) { g.fillStyle = col; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x - 24, 330); g.lineTo(x + 24, 330); g.lineTo(x + 24, 560); g.lineTo(x, 530); g.lineTo(x - 24, 560); g.fill(); g.globalAlpha = 1; g.fillStyle = '#ffd98a'; g.fillRect(x - 28, 324, 56, 7); }
      g.fillStyle = dark(0.55); g.fillRect(0, 900, W, 124); g.fillStyle = g.strokeStyle = dark(0.92); show[n]();
      g.fillStyle = dark(0.94); for (let i = 0; i < 9; i++) man(20 + i * 58 + R() * 30, 1010 + R() * 14, 1.25 + R() * 0.35, R() < 0.5);
      g.restore();
    }
    return { hall: c };
  }

  function dome() {
    const [c, g] = canvas(1024, 1024), W = 1024, H = 1024, star = (x, y, r, n, k, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 2 * n; i++) { const a = i / n * Math.PI - Math.PI / 2, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); };
    g.fillStyle = '#1d6f86'; g.fillRect(0, 0, W, H);
    // scales of glazed tiles, three greens and blues
    const col = ['#1f7f92', '#2a93a0', '#17607e', '#3aa7a4']; for (let j = 0, y = 0; y < H + 32; j++, y += 21) for (let i = -1; i < 34; i++) { const x = i * 32 + (j % 2) * 16; g.fillStyle = col[(i * 7 + j * 5 + ((i * j) % 3) + 40) % 4]; g.beginPath(); g.arc(x, y, 17, 0, Math.PI); g.lineTo(x, y - 17); g.fill(); g.strokeStyle = 'rgba(8,40,58,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 17, 0, Math.PI); g.stroke(); }
    // white ribs with gold studs at both sides, a net of gold with stars between them
    for (const x of [0, W]) { g.fillStyle = '#efe6d2'; g.fillRect(x - 84, 0, 168, H); g.fillStyle = '#173f78'; g.fillRect(x - 92, 0, 14, H); g.fillRect(x + 78, 0, 14, H); for (let y = 32; y < H; y += 64) { star(x - 44, y, 22, 8, 0.6, '#d9a43a'); star(x + 44, y, 22, 8, 0.6, '#d9a43a'); g.fillStyle = '#b5452c'; g.beginPath(); g.arc(x, y + 32, 10, 0, TAU); g.fill(); } }
    g.strokeStyle = '#e3b44a'; g.lineWidth = 9; const x0 = 100, x1 = W - 100, m = (x1 - x0) / 4; for (let j = -1; j < 9; j++) for (let i = 0; i < 4; i++) { const x = x0 + i * m, y = j * 128; g.beginPath(); g.moveTo(x, y + 64); g.quadraticCurveTo(x + m * 0.32, y + 48, x + m / 2, y); g.quadraticCurveTo(x + m * 0.68, y + 48, x + m, y + 64); g.quadraticCurveTo(x + m * 0.68, y + 80, x + m / 2, y + 128); g.quadraticCurveTo(x + m * 0.32, y + 80, x, y + 64); g.stroke(); star(x + m / 2, y + 64, 34, 8, 0.5, '#f0c860'); star(x + m / 2, y + 64, 15, 8, 0.6, '#b5452c'); star(x, y, 20, 8, 0.5, '#f3ead6'); }
    for (const [y, h, a, b] of [[960, 64, '#173f78', '#efe6d2'], [0, 40, '#173f78', '#efe6d2']]) { g.fillStyle = a; g.fillRect(0, y, W, h); for (let x = 32; x < W; x += 64) star(x, y + h / 2, h * 0.40, 8, 0.6, b); g.fillStyle = '#d9a43a'; g.fillRect(0, y ? y - 10 : h, W, 10); }
    return { dome: c };
  }
  return { plan, hall, dome }[name]();
}
if (require.main === module) run(process.argv[2], draw, process.argv.slice(3).length ? process.argv.slice(3) : ['plan', 'hall', 'dome'], []);
