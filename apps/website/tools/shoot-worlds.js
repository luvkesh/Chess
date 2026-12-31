// Draws the stills of the Worlds chapter: each place as the page itself frames it (the landmark clear of
// the title, the board in front; showcase in src/index.html), without the page's words, for wide screens,
// for tall ones and for phones. The page shows one while a world's room is on its way, and instead of the
// table where WebGL is missing.
//   python3 apps/website/build.py --preview DIR
//   node apps/website/tools/shoot-worlds.js DIR [ids]     e.g. node apps/website/tools/shoot-worlds.js DIR mughal,paris
// Writes img/<era>-world.webp, img/<era>-tall.webp and img/<era>-phone.webp; build the preview again to carry
// them. Shoot them again when a room, a set, a board or that framing changes. Needs Playwright with Chromium,
// and Pillow. A browser for each shape works through the places at the same time (about three minutes for all).
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const [dir, only, shape] = process.argv.slice(2);   // a third argument draws one shape alone
if (!dir || !fs.existsSync(path.join(dir, 'index.html'))) { console.error('give the folder of a preview build'); process.exit(1); }
const ERAS = require('../../../packages/content/campaign.json').eras.map((e) => e.id);
const ids = only ? only.split(',') : ERAS;
const SHAPES = { world: [1600, 900, 1], tall: [820, 1180, 1], phone: [390, 844, 2] };   // width, height, pixels to one of the page's

(async () => {
  const root = path.resolve(dir), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'worlds-'));
  const server = require('http').createServer((q, r) => {
    const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const shoot = async ([shape, [width, height, deviceScaleFactor]]) => {
    const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
    await page.addInitScript(() => { window.__SHOT = true; });   // the table keeps still
    await page.goto('http://127.0.0.1:' + server.address().port + '/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => window.__view && document.querySelector('#world.live'), null, { timeout: 120000 });
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('#worlds').scrollIntoView(); });
    await page.addStyleTag({ content: 'body *:not(#world):not(canvas) { visibility: hidden !important; } #world::after { display: none; }' });
    for (const id of ids) {
      await page.evaluate((i) => document.querySelectorAll('#places button')[i].click(), ERAS.indexOf(id));
      await page.waitForFunction(() => !document.querySelector('#world.swap'), null, { timeout: 120000 });
      const ok = await page.evaluate(() => window.__view.roomReady());
      await page.waitForTimeout(2500);
      // the clip is measured from the top of the page, and its scale is what gives a phone's picture its two pixels to one
      const cdp = await page.context().newCDPSession(page), y = await page.evaluate(() => window.scrollY);
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y, width, height, scale: deviceScaleFactor } });
      fs.writeFileSync(path.join(tmp, id + '-' + shape + '.png'), Buffer.from(shot.data, 'base64'));
      console.log(id, shape, ok ? 'done' : 'done, but without its finished room');
    }
    await browser.close();
  };
  await Promise.all(Object.entries(SHAPES).filter(([s]) => !shape || s === shape).map(shoot));
  server.close();
  require('child_process').execFileSync('python3', ['-c', `
import os, sys
from PIL import Image
for i in sorted(os.listdir(sys.argv[1])):
    out = os.path.join(sys.argv[2], i[:-4] + '.webp')
    Image.open(os.path.join(sys.argv[1], i)).convert('RGB').save(out, 'WEBP', quality=72 if '-phone' in i else 80, method=6)
    print('wrote', os.path.basename(out), os.path.getsize(out) // 1024, 'KB')
`, tmp, path.join(__dirname, '../img')], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true });
})();
