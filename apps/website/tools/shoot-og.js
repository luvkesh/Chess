// Draws the picture a link to the site or the game shows when it is shared (og:image): the crest, the name
// and the site's promise over the Taj Mahal's table, as the Worlds chapter frames it.
//   node apps/website/tools/shoot-og.js
// Reads img/mughal-world.webp (tools/shoot-worlds.js) and writes img/og-1200x630.jpg. Draw it again after
// that picture changes. Needs Playwright with Chromium.
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../../..'), img = path.join(__dirname, '../img');
const uri = (f, type) => 'data:' + type + ';base64,' + fs.readFileSync(f).toString('base64');
const html = `<!doctype html><meta charset="utf-8"><style>${fs.readFileSync(path.join(root, 'apps/web-prototype/vendor/fonts.css'), 'utf8')}
body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: #120c0a; }
.place { position: absolute; left: -14px; top: -34px; width: 1228px; height: auto; }
.shade { position: absolute; inset: 0; background: linear-gradient(0deg, rgba(12, 8, 6, .94) 0%, rgba(12, 8, 6, .86) 20%, rgba(12, 8, 6, .4) 36%, transparent 50%); }
.name { position: absolute; left: 58px; bottom: 40px; display: grid; grid-template-columns: auto auto; align-items: center; column-gap: 26px; }
.name img { grid-row: 1 / 3; width: 148px; height: 148px; filter: drop-shadow(0 10px 24px rgba(0, 0, 0, .6)); }
.name b { align-self: end; font: 700 80px/1 'Cinzel', serif; letter-spacing: .02em; background: linear-gradient(180deg, #fff0c4 6%, #f3cf80 46%, #c98f3c 96%); -webkit-background-clip: text; color: transparent; filter: drop-shadow(0 4px 14px rgba(0, 0, 0, .65)); }
.name i { align-self: start; margin: 8px 0 0 5px; font: italic 600 43px/1.1 'Cormorant Garamond', serif; color: #fff7ea; text-shadow: 0 2px 14px rgba(0, 0, 0, .8); }
</style><img class="place" src="${uri(path.join(img, 'mughal-world.webp'), 'image/webp')}"><div class="shade"></div>
<div class="name"><img src="${uri(path.join(root, 'apps/web-prototype/src/crest.webp'), 'image/webp')}"><b>CHACKMATE</b><i>Chess, through the ages.</i></div>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => Promise.all([document.fonts.load("700 88px Cinzel", 'CHACKMATE'), document.fonts.load("italic 600 47px 'Cormorant Garamond'", 'Chess')]).then(() => document.fonts.ready));
  const out = path.join(img, 'og-1200x630.jpg');
  await page.screenshot({ path: out, type: 'jpeg', quality: 86 });
  await browser.close();
  console.log('wrote', path.basename(out), Math.round(fs.statSync(out).size / 1024), 'KB');
})();
