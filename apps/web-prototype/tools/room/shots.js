// Pictures of a finished room in the real game: node tools/room/shots.js ROOM OUTDIR [pose...]
//   SIZE=1600x900 DSF=1   the window
//   SET=regency BOARD=walnut   what stands on the table (left out: the room's own)
//   UI=1   with the menus: home, and `game` for a real game in the room; UI=bare: they keep their places, unseen
//   OLD=1  the stand-in from world3d.js instead of the finished room
// Poses: home seat low (the game's own cameras; home135: when Home has turned that far), and the free ones in POSES or in rooms/<room>.poses.json.
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const [room, out, ...want] = process.argv.slice(2), here = path.resolve(__dirname, '../..'), dist = process.env.DIST || path.join(here, 'dist');
const [W, H] = (process.env.SIZE || '1600x900').split('x').map(Number);
// yaw, pitch, distance, the point looked at, and the lens
const POSES = {
  north: { yaw: 0, pitch: 0.12, dist: 15, at: [0, 2.4, -2], fov: 58 }, south: { yaw: Math.PI, pitch: 0.10, dist: 14, at: [0, 3.0, 2], fov: 58 },
  east: { yaw: -Math.PI / 2, pitch: 0.08, dist: 14, at: [2, 3.0, 0], fov: 60 }, west: { yaw: Math.PI / 2, pitch: 0.08, dist: 14, at: [-2, 3.0, 0], fov: 60 },
  corner: { yaw: 0.72, pitch: 0.2, dist: 17, at: [-1.5, 1.6, -1], fov: 60 }, corner2: { yaw: -0.75, pitch: 0.17, dist: 17, at: [1.5, 1.8, -1], fov: 60 },
};
const more = path.join(__dirname, 'rooms', room + '.poses.json');
if (fs.existsSync(more)) Object.assign(POSES, JSON.parse(fs.readFileSync(more, 'utf8')));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.mp3': 'audio/mpeg' };

async function open(o) {
  o = o || {};
  const server = http.createServer((q, r) => {
    const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await b.newPage({ viewport: { width: o.w || W, height: o.h || H }, deviceScaleFactor: +(process.env.DSF || 1) });
  page.setDefaultTimeout(0);
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  page.on('console', (m) => { if (/404|WebSocket/.test(m.text())) return; if (m.type() === 'error' || /THREE|shader|rooms:|pieces:/i.test(m.text())) console.log('console:', m.text().slice(0, 900)); });
  await page.addInitScript((worn) => {
    window.__SHOT = true;
    // with the menus the player's own look is shown, so the player owns this room and has put it on
    if (worn) localStorage.setItem('chacklate-chess:v2', JSON.stringify({ progress: { v: 1, equipped: worn, granted: Object.fromEntries(Object.values(worn).map((id) => [id, 1])) } }));
  }, process.env.UI && room ? Object.assign({ room: `room.${room}.v1` }, process.env.BOARD && { board: `board.${process.env.BOARD}.v1` }, process.env.SET && { pieces: `pieces.${process.env.SET}.v1` }) : null);
  if (process.env.OLD) await page.route('**/room-*', (r) => r.abort());
  await page.goto('http://127.0.0.1:' + server.address().port + '/chackmate.html', { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__view && window.__cam && window.__fly);
  if (process.env.UI === 'bare') await page.addStyleTag({ content: 'body *:not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; }' });
  return { page, close: async () => { await b.close(); server.close(); } };
}
async function dress(page, id) {
  const [ready, look] = await page.evaluate(async ([id, set, board]) => {
    const v = window.__view, s = window.__suites[id], look = { board: board || (s && s.board) || 'walnut', set: set || (s && s.set) || 'regency', room: id };
    v.setTheme({ board: look.board }, { set: look.set }); v.setRoom({ room: id });
    return [await v.roomReady(), look];
  }, [id, process.env.SET, process.env.BOARD]);
  if (process.env.OLD) await page.waitForTimeout(9000);   // the pieces arrive on their own
  page.look = look; return ready;
}
async function pose(page, s) {
  if (process.env.UI) await page.evaluate(() => { for (const m of document.querySelectorAll('.modal [data-close]')) m.click(); });   // the first visit's question
  if (s === 'game') { await page.evaluate(([look]) => window.__start({ mode: 'ai', color: 'white', level: 0, tc: 'none', fen: '', look }), [page.look]); await page.waitForTimeout(3500); await page.evaluate(() => window.__view.roomReady()); return; }
  await page.evaluate(([s, P, ui]) => {
    const v = window.__view, fly = window.__fly, cam = window.__cam, home = /^home(\d*)$/.exec(s);
    if (home) { cam.yaw = cam.tYaw = home[1] * Math.PI / 180; fly.on = false; if (ui) window.dispatchEvent(new Event('resize')); else v.setInsets(innerWidth > 700 ? { top: 300, left: 200, right: 200 } : { top: 66 }, true); v.setAttract(true, true); return; }
    v.setAttract(false, true);
    if (s === 'seat' || s === 'low') { fly.on = false; v.setInsets({ top: 60, bottom: 40 }, true); v.setView('white', 'player', true); if (s === 'low') v.setFocus({ pitch: 0.33 }, true); return; }
    const p = P[s]; if (!p) throw new Error('no pose ' + s);
    v.setInsets({}, true); Object.assign(fly, { on: true, yaw: p.yaw, tYaw: p.yaw, pitch: p.pitch, tPitch: p.pitch, dist: p.dist, tDist: p.dist, fov: p.fov, glide: null }); fly.at.set(...p.at); fly.tAt.set(...p.at);
  }, [s, POSES, !!process.env.UI]);
  if (process.env.UI) await page.evaluate(() => window.__view.roomReady());
  await page.waitForTimeout(250);
}
async function shot(page, file) {
  if (process.env.UI) { await page.evaluate(async () => { for (let i = 0; i < 2; i++) { window.__view.requestRender(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); } }); await page.screenshot({ path: file, type: 'jpeg', quality: 92 }); return; }
  const u = await page.evaluate(async () => {
    const v = window.__view;
    for (let i = 0; i < 2; i++) { v.requestRender(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }
    return v.three.renderer.domElement.toDataURL('image/jpeg', 0.93);
  });
  fs.writeFileSync(file, Buffer.from(u.split(',')[1], 'base64'));
}
module.exports = { open, dress, pose, shot, POSES };

if (require.main === module) (async () => {
  fs.mkdirSync(out, { recursive: true });
  const { page, close } = await open(), t0 = Date.now();
  console.log('finished room:', await dress(page, room), ((Date.now() - t0) / 1000).toFixed(1) + 's');
  await page.waitForTimeout(500);
  for (const s of want.length ? want : ['home', 'seat', 'corner', 'corner2']) { const t = Date.now(); await pose(page, s); await shot(page, path.join(out, s + '.jpg')); console.log(s, ((Date.now() - t) / 1000).toFixed(1) + 's'); }
  await close();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
