// A film camera for the game's own renderer: many exposures of one frame, each from another point of the lens, another
// point of the lamps and another part of the pixel, added up in linear light. That gives a picture soft shadows, a lens's
// depth of field, clean edges and the dark between things that stand close, which no live frame has time for.
//   node apps/website/tools/film/shoot.js <address of a preview's index.html> <shots.json> <raw folder> [only,these,ids]
// Each shot (shots.py lists them) leaves three files in the raw folder: <id>.f16, the frame (RGB half floats, linear light,
// top row first); <id>.dep, three float32 planes at half size (depth, distance from the board's middle, height); <id>.json,
// the shot and what came of it. A shot with `matte` also leaves <id>.mat. develop.py makes the pictures, maps.py the ring's maps.
// On a computer without a graphics card a full-size shot takes two to eight minutes; two at a time fill four cores.
const { chromium } = require('playwright'), fs = require('fs'), http = require('http');
const [url, list, out, only] = process.argv.slice(2);
const shots = JSON.parse(fs.readFileSync(list, 'utf8')).filter((s) => !only || only.split(',').includes(s.id));
(async () => {
  fs.mkdirSync(out, { recursive: true });
  // the page hands its frames over on a port of this computer only
  const srv = http.createServer((q, r) => {
    r.setHeader('Access-Control-Allow-Origin', '*'); r.setHeader('Access-Control-Allow-Headers', '*');
    const name = decodeURIComponent(q.url.slice(1));
    if (q.method !== 'POST' || !/^[\w-]+\.(f16|dep|mat)$/.test(name)) { r.end(); return; }
    const f = fs.createWriteStream(out + '/' + name); q.pipe(f); f.on('finish', () => r.end('ok'));
  });
  await new Promise((k) => srv.listen(0, '127.0.0.1', k));
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--disable-web-security'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); p.on('console', (m) => { if (/rror/.test(m.text())) console.log(m.text().slice(0, 300)); });
  await p.addInitScript(() => { window.__SHOT = 1; });
  await p.route('**/rooky.webp', (r) => r.abort());   // Rooky sits at the page's own table; he stays out of these pictures
  await p.goto(url, { waitUntil: 'load', timeout: 180000 }); await p.waitForFunction(() => window.__view, null, { timeout: 90000 });
  await p.addStyleTag({ content: 'body > *:not(#world) { display: none !important; } #world { position: fixed !important; inset: 0 !important; }' });
  for (const f of ['gold.js', 'camera.js']) await p.addScriptTag({ path: __dirname + '/' + f });
  for (const s of shots) {
    const t0 = Date.now(), r = await p.evaluate(([s, port]) => window.CAM.shoot(s, port), [s, srv.address().port]).catch((e) => ({ error: e.message.slice(0, 400) }));
    fs.writeFileSync(out + '/' + s.id + '.json', JSON.stringify(Object.assign({}, s, r)));
    console.log(s.id, r.error || 'ok', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  }
  await b.close(); srv.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
