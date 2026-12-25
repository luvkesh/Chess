'use strict';
// The Salon's drawn pictures: node pictures.js OUT
//   paint.png   nine portraits and the clock's face   words.png   the titles on the books' spines
const fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const APP = path.resolve(__dirname, '../../../..'), out = process.argv[2];
const WHO = ['lion', 'elephant', 'eagle', 'cat', 'panda', 'wolf', 'bear', 'owl', 'rooster'], art = {};
for (const a of WHO) art[a] = 'data:image/webp;base64,' + fs.readFileSync(`${APP}/src/art/avatar-${a}.webp`).toString('base64');

async function draw(WHO, art, only) {
  const TAU = Math.PI * 2, res = {}; let S = 7;
  const R = () => { S = (S + 0x6D2B79F5) | 0; let t = Math.imul(S ^ (S >>> 15), 1 | S); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  await Promise.all(['700 40px Cinzel', '600 40px Cinzel'].map((f) => document.fonts.load(f)));
  if (only === 'paint') { // ---- portraits: ten cells of 400 by 508, the last one the clock's face
    const c = cv(2048, 1024), g = c.getContext('2d'), w = 408, h = 510; g.fillStyle = '#120a08'; g.fillRect(0, 0, 2048, 1024);
    for (let i = 0; i < 9; i++) {
      const im = new Image(); im.src = art[WHO[i]]; await im.decode(); const x = (i % 5) * w, y = Math.floor(i / 5) * h;
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      const tone = ['#4a2a1c', '#2e3a2c', '#33302a', '#3c2230', '#2a3440'][i % 5]; let q = g.createRadialGradient(x + w * 0.42, y + h * 0.34, 20, x + w / 2, y + h / 2, h * 0.72); q.addColorStop(0, tone); q.addColorStop(1, '#0d0806'); g.fillStyle = q; g.fillRect(x, y, w, h);
      // the head comes from a round picture: its edge is melted into the dark ground
      const k = cv(im.width, im.height), t = k.getContext('2d'); t.drawImage(im, 0, 0); t.globalCompositeOperation = 'destination-in'; q = t.createRadialGradient(k.width / 2, k.height * 0.47, k.width * 0.30, k.width / 2, k.height / 2, k.width * 0.475); q.addColorStop(0, '#000'); q.addColorStop(0.72, 'rgba(0,0,0,0.96)'); q.addColorStop(1, 'rgba(0,0,0,0)'); t.fillStyle = q; t.fillRect(0, 0, k.width, k.height);
      const s = h * 0.98; g.drawImage(k, x + w / 2 - s / 2, y + h * 0.53 - s / 2, s, s);
      // old varnish: warmer, darker at the edges, fine cracks, brush marks
      g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f3d9ac'; g.fillRect(x, y, w, h); q = g.createRadialGradient(x + w / 2, y + h * 0.45, h * 0.30, x + w / 2, y + h / 2, h * 0.72); q.addColorStop(0, '#fff'); q.addColorStop(1, '#5a4636'); g.fillStyle = q; g.fillRect(x, y, w, h);
      g.globalCompositeOperation = 'overlay'; for (let n = 0; n < 420; n++) { g.strokeStyle = `rgba(${R() < 0.5 ? '255,236,200' : '20,10,4'},${0.03 + R() * 0.05})`; g.lineWidth = 2 + R() * 5; const a = R() * w, b = R() * h, d = R() * TAU, l = 14 + R() * 40; g.beginPath(); g.moveTo(x + a, y + b); g.quadraticCurveTo(x + a + Math.cos(d) * l * 0.5 + 6, y + b + Math.sin(d) * l * 0.5, x + a + Math.cos(d) * l, y + b + Math.sin(d) * l); g.stroke(); }
      g.restore(); g.globalCompositeOperation = 'source-over';
    }
    const cx = 4 * w + 200, cy = h + 200, r = 196; g.save(); g.translate(cx, cy);
    let q = g.createRadialGradient(-50, -60, 10, 0, 0, r); q.addColorStop(0, '#fdfaf2'); q.addColorStop(0.85, '#f1ead9'); q.addColorStop(1, '#d9ccb0'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, r + 6, 0, TAU); g.fill();
    g.strokeStyle = '#1b1512'; g.fillStyle = '#1b1512'; g.lineWidth = 1.6; for (const k of [186, 174]) { g.beginPath(); g.arc(0, 0, k, 0, TAU); g.stroke(); } for (let i = 0; i < 60; i++) { g.save(); g.rotate(i / 60 * TAU); g.fillRect(-(i % 5 ? 0.8 : 2.6), -186, i % 5 ? 1.6 : 5.2, 12); g.restore(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 44px Cinzel'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { g.save(); g.rotate(i / 12 * TAU); g.translate(0, -143); g.scale(n.length > 3 ? 0.62 : n.length > 2 ? 0.76 : 0.95, 1.12); g.fillText(n, 0, 0); g.restore(); });
    g.strokeStyle = '#b8872f'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 106, 0, TAU); g.stroke(); g.lineWidth = 1.4; for (let i = 0; i < 24; i++) { g.save(); g.rotate(i / 24 * TAU); g.beginPath(); g.moveTo(0, -30); g.bezierCurveTo(10, -52, 12, -66, 0, -88); g.bezierCurveTo(-12, -66, -10, -52, 0, -30); g.stroke(); g.restore(); }
    g.fillStyle = '#f7f1e2'; g.fillRect(-62, 52, 124, 26); g.fillStyle = '#2a201a'; g.font = '600 17px Cinzel'; g.fillText('CHACKMATE', 0, 66); g.fillStyle = '#b8872f'; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); g.restore(); res.paint = c;
  }
  if (only === 'words') { // ---- sixteen spines, 128 by 512 each: only the lettering, white on black
    const c = cv(1024, 1024), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const T = ['PHILIDOR|ANALYSE', 'GRECO', 'LUCENA|REPETICION', 'RUY|LOPEZ', 'DAMIANO', 'STAMMA|OF ALEPPO', 'THE|ENDGAME', 'STAUNTON|HANDBOOK', 'MORPHY|GAMES', 'COZIO|II', 'PONZIANI', 'SALVIO|TRATTATO', 'OPENINGS|VOL. I', 'OPENINGS|VOL. II', 'KNIGHTS|TOUR', 'LOLLI'];
    T.forEach((t, i) => { const x = (i % 8) * 128 + 64, y = Math.floor(i / 8) * 512 + 138; t.split('|').forEach((s, k, a) => { const px = k ? 17 : 25; g.font = `700 ${px}px Cinzel`; const wide = g.measureText(s).width; g.save(); g.translate(x, y + (k - (a.length - 1) / 2) * 27); g.scale(Math.min(1, 100 / wide), 1.12); g.fillText(s, 0, 0); g.restore(); }); }); res.words = c;
  }
  const png = {}; for (const k in res) png[k] = res[k].toDataURL('image/png').split(',')[1]; return png;
}
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.setContent('<style>' + fs.readFileSync(APP + '/vendor/fonts.css', 'utf8') + '</style><p style="font:700 20px Cinzel">A</p>');
  for (const one of (process.argv[3] || 'paint,words').split(',')) {
    const r = await p.evaluate('(' + draw.toString() + ')(' + JSON.stringify(WHO) + ',' + JSON.stringify(one === 'paint' ? art : {}) + ',' + JSON.stringify(one) + ')');
    for (const k in r) { fs.writeFileSync(path.join(out, k + '.png'), Buffer.from(r[k], 'base64')); console.log(k); }
  }
  await b.close();
})();
