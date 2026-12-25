// Renders the site's era pictures from the built game, so they always match it.
//   node apps/website/tools/shoot.js [eras]     e.g. node apps/website/tools/shoot.js egypt,venice
//   node apps/website/tools/shoot.js items room.marble-hall.v1,board.night-marble.v1   (just those items)
// Writes PNGs to apps/website/tools/out/ (git-ignored); then run python3 apps/website/tools/to-webp.py.
// Needs Playwright with Chromium. WebGL runs on SwiftShader, so the first picture takes a minute.
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../../..');
const C = require(path.join(root, 'packages/content/campaign.json'));
const out = path.join(__dirname, 'out');
const only = process.argv[2] ? process.argv[2].split(',') : null;
// The home-screen camera with the board pushed down, so the room and its window fill the picture.
// The page shows these stills until its live 3D table is ready, or instead of it without WebGL.
const VIEWS = [
  { name: 'hero', attract: true, ins: { top: 560, left: 200, right: 200 } },
];
// Pedestal velvet (the set's tint) and its sheen.
const FELT = { egypt: ['#1d2f7a', '#7f9cff'], greece: ['#2a5a7a', '#9cd2ff'], rome: ['#4a1840', '#ff9cd8'], mughal: ['#0e5a52', '#9fe0cc'],
  ming: ['#8a1e16', '#ffb09c'], venice: ['#14506a', '#9cdcff'], paris: ['#4a1426', '#ffb0c4'], russia: ['#13563a', '#9fe0bc'], deco: ['#2a2a36', '#c8c8e0'] };

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.addInitScript(() => { window.__SHOT = true; });
  // the built game (named chacklate-chess.html before the game was renamed Chackmate)
  const built = ['chackmate.html', 'chacklate-chess.html'].map((n) => path.join(root, 'apps/web-prototype/dist', n)).find((f) => fs.existsSync(f));
  // Served over http, not opened as a file: the modelled sets fetch their mesh packs (dist/meshes)
  // beside the page, and a file page may not fetch.
  const dist = path.dirname(built);
  const server = require('http').createServer((q, r) => {
    const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  await page.goto('http://127.0.0.1:' + server.address().port + '/' + path.basename(built), { waitUntil: 'commit', timeout: 0 });
  await page.waitForFunction(() => window.__view && window.__cam, null, { timeout: 300000 });
  await page.waitForTimeout(2500);
  // Only the table: every element but the canvas is hidden, to the last button (the coach's corner panel
  // makes its own bubble visible, which once left its replay, captions and sound buttons in the pictures).
  await page.addStyleTag({ content: 'body *:not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }' });
  if (!only || only.includes('crest')) {
    // The logo: the black gold-and-silver knight, alone. Dropping CircleGeometry leaves out the floor disc.
    const url = await page.evaluate(() => {
      const T = window.THREE, Circle = T.CircleGeometry;
      T.CircleGeometry = class extends T.BufferGeometry {};
      try { return window.__view.snapshot({ kind: 'piece', set: 'gold-silver', type: 'n', side: 'b' }, 1000, 1200); } finally { T.CircleGeometry = Circle; }
    });
    fs.writeFileSync(path.join(out, 'knight.png'), Buffer.from(url.split(',')[1], 'base64'));
    console.log('crest done');
  }
  // the eras, and the room, board and set every player starts with (the page's puzzles are solved there)
  const catalog = require(path.join(root, 'packages/content/catalog.json'));
  const first = (k) => catalog.items.find((i) => i.id === catalog.defaults[k]).data;
  const home = { id: first('room').room, room: first('room').room, board: first('board').board, set: first('pieces').set, home: true };
  for (const e of C.eras.concat([home])) {
    if (only && !only.includes(e.id)) continue;
    for (const v of VIEWS) {
      await page.evaluate(([e, v]) => {
        const w = window.__view;
        w.setTheme({ board: e.board }, { set: e.set }); w.setRoom({ room: e.room });
        w.setInsets(v.ins, true);
        if (v.attract) w.setAttract(true, true); else w.setView('white', v.view, true);
      }, [e, v]);
      // the room's finished version, where it has one, comes in a pack of its own
      await page.evaluate(() => window.__view.roomReady());
      // a snapshot waits for a modelled set's pack, so the table's own pieces are in by the screenshot
      await page.evaluate((set) => window.__view.snapshot({ kind: 'piece', set, type: 'p', side: 'w' }, 64, 64), e.set);
      await page.waitForTimeout(3500);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await page.waitForTimeout(1200);
      await page.screenshot({ path: path.join(out, `${e.id}-${v.name}.png`) });
    }
    if (e.home) { console.log(e.id, 'done'); continue; }
    // The era set on a velvet pedestal, as on the game's collection cards (transparent background).
    const [felt, sheen] = FELT[e.id] || ['#5c1428', '#ff9cb8'];
    const url = await page.evaluate(([set, felt, sheen]) => window.__view.snapshot({ kind: 'vignette', felt, sheen, items: [
      { set, type: 'q', side: 'b', x: -0.66, z: -0.2, rot: 0.45 }, { set, type: 'k', side: 'w', x: 0.02, z: 0.04, rot: 0.1 }, { set, type: 'n', side: 'w', x: 0.68, z: 0.2, rot: -1.25 },
    ] }, 640, 480), [e.set, felt, sheen]);
    fs.writeFileSync(path.join(out, `set-${e.id}.png`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(e.id, 'done');
  }
  if (!only || only.includes('ranks')) {
    // The Progress chapter's rank road: each rank's emblem as the game draws it (app.js rankEmblem, RANK_METAL),
    // the starting set's white piece gilded: in bronze, as on the day the rank is reached (its first step),
    // and the Grandmaster, which has no steps, in gold.
    const RANKS = [['pawn', 'p', '#c8875a'], ['knight', 'n', '#c8875a'], ['bishop', 'b', '#c8875a'], ['rook', 'r', '#c8875a'],
      ['queen', 'q', '#c8875a'], ['king', 'k', '#c8875a'], ['grandmaster', 'k', '#ffcf5a']];
    for (const [rank, type, gild] of RANKS) {
      const url = await page.evaluate(([set, type, gild]) => window.__view.snapshot({ kind: 'piece', set, type, side: 'w', gild, floor: false }, 480, 480),
        [first('pieces').set, type, gild]);
      fs.writeFileSync(path.join(out, `ic-rank-${rank}.png`), Buffer.from(url.split(',')[1], 'base64'));
      console.log('rank', rank, 'done');
    }
  }
  if (!only || only.includes('items')) {
    // A thumbnail of every set, board and place for the Collect showroom, drawn as its stage
    // draws it (the page's spec()): a set in the stage's studio light on the era's velvet (a warm
    // brown for the rest), here four of its pieces (both knights, the black queen and the white
    // king) so they read at strip size; a board with its suite's pieces at full detail; a place.
    // Drawn at twice the size and halved by to-webp.py, for clean edges.
    const eraOf = {}; C.eras.forEach((e) => { eraOf[e.set] = e.id; });
    const CAT = { pieces: 'sets', board: 'boards', room: 'places' };
    for (const it of catalog.items) {
      const cat = CAT[it.category]; if (!cat) continue;
      if (process.argv[3] && !process.argv[3].split(',').includes(it.id)) continue;
      const d = it.data, [felt, sheen] = FELT[eraOf[d.set]] || ['#3a2414', '#c8a47a'];
      // (fit: the stage shows the picture cropped to its own 50:43 until the live 3D starts;
      // centre: the plinth whole, in the middle of the picture)
      const spec = cat === 'sets' ? { kind: 'lineup', set: d.set, felt, sheen, fit: 50 / 43, centre: true,
        order: [['n', 'b'], ['q', 'b'], ['k', 'w'], ['n', 'w']], slots: [[-1.0, 0.35], [-0.38, -0.3], [0.38, -0.3], [1.0, 0.35]] }
        : cat === 'boards' ? { kind: 'board', board: d.board, detail: 'show' } : { kind: 'room', room: d.room };
      const url = await page.evaluate(([spec]) => window.__view.snapshot(spec, 960, 720), [spec]);
      if (!url) { console.log('no picture for', it.id); continue; }
      fs.writeFileSync(path.join(out, `item-${cat}-${it.id.split('.')[1]}.png`), Buffer.from(url.split(',')[1], 'base64'));
      console.log(it.id, 'done');
    }
  }
  await browser.close();
  server.close();
})();
