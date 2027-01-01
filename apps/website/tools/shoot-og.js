// Draws the picture a link to the site or the game shows when it is shared (og:image): the crest, the name
// and the site's promise in the sky over the gold pieces, as the story's last picture has them.
//   node apps/website/tools/shoot-og.js
// Reads film/place-closing.webp (tools/film) and writes img/og-1200x630.jpg. Draw it again after that picture
// changes. Needs Playwright with Chromium.
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../../..'), img = path.join(__dirname, '../img');
const uri = (f, type) => 'data:' + type + ';base64,' + fs.readFileSync(f).toString('base64');
const html = `<!doctype html><meta charset="utf-8"><style>${fs.readFileSync(path.join(root, 'apps/web-prototype/vendor/fonts.css'), 'utf8')}
body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: #120c0a; }
.place { position: absolute; left: 0; top: -46px; width: 1200px; height: auto; }
.shade { position: absolute; inset: 0; background: radial-gradient(43% 38% at 50% 27%, rgba(20, 8, 26, .78), rgba(20, 8, 26, .5) 62%, rgba(20, 8, 26, 0)); }
.name { position: absolute; inset: 30px 0 auto; display: grid; justify-items: center; }
.name img { width: 104px; height: 104px; filter: drop-shadow(0 8px 20px rgba(0, 0, 0, .6)); }
.name b { margin: 2px 0 0; font: 700 84px/1.06 'Cinzel', serif; letter-spacing: .02em; background: linear-gradient(180deg, #fff3c9 8%, #f8cf70 50%, #e29a3a 96%); -webkit-background-clip: text; color: transparent; filter: drop-shadow(0 4px 14px rgba(0, 0, 0, .7)); }
.name i { margin: 4px 0 0; font: italic 600 46px/1.1 'Cormorant Garamond', serif; color: #fff7ea; text-shadow: 0 2px 14px rgba(0, 0, 0, .85); }
</style><img class="place" src="${uri(path.join(__dirname, '../film/place-closing.webp'), 'image/webp')}"><div class="shade"></div>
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
