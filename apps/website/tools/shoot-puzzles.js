// Draws the pictures of the training modules' puzzles (the cards beside the puzzle table), each a
// close look at that puzzle's own position on the starting set and board, from its player's side.
//   node apps/website/tools/shoot-puzzles.js [modules]     e.g. node apps/website/tools/shoot-puzzles.js openings,time
// Reads play.json (tools/pick-play.js) and writes one strip of six per module, img/pz-<module>.webp
// (side by side, in the order of the cards); then run python3 apps/website/build.py.
// Shoot them again when the starting set or board changes, or after pick-play.js picks new positions.
// Needs Playwright with Chromium, Pillow and a fresh build of the game (apps/web-prototype/build.py).
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../../..');
const play = require('../play.json');
const catalog = require(path.join(root, 'packages/content/catalog.json'));
const first = (k) => catalog.items.find((i) => i.id === catalog.defaults[k]).data;
const SET = first('pieces').set, BOARD = first('board').board;
const only = process.argv[2] ? process.argv[2].split(',') : null;
const W = 900, H = 600;   // each picture is drawn at twice its size on the strip
const RED = '#ff3c22', GOLD = '#ff9c1a';

const sq = (u) => [u.charCodeAt(0) - 97, +u[1] - 1];
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR';
function men(fen) {
  const out = [];
  fen.split(' ')[0].split('/').forEach((row, i) => { let f = 0; for (const c of row) { if (/\d/.test(c)) { f += +c; continue; } out.push([c.toLowerCase(), c === c.toLowerCase() ? 'b' : 'w', f, 7 - i]); f++; } });
  return out;
}
// The part of the board the picture looks at: the squares the puzzle is about (its arrows and its
// answer; for an opening the men that have left home, for an endgame every man that is left), at
// least five files by four ranks.
function spec(mod, ex) {
  const side = ex.fen.split(' ')[1], arrows = [];
  const arrow = (u, c) => arrows.push([...sq(u), ...sq(u.slice(2)), c]);
  if (ex.threat) arrow(ex.threat, RED);
  if (ex.played) arrow(ex.played, RED);
  (ex.options || []).forEach((u) => arrow(u, GOLD));
  const home = men(START).map(String), all = men(ex.fen);
  let key = mod === 'openings' ? all.filter((m) => !home.includes(String(m))).map((m) => [m[2], m[3]])
    : mod === 'endgame' ? all.map((m) => [m[2], m[3]])
    : [sq(ex.answers[0]), sq(ex.answers[0].slice(2))].concat(arrows.flatMap((a) => [[a[0], a[1]], [a[2], a[3]]]));
  if (ex.mate) key = key.concat(all.filter((m) => m[0] === 'k' && m[1] !== side).map((m) => [m[2], m[3]]));
  const span = (i, n) => {
    let a = Math.min(...key.map((k) => k[i])), b = Math.max(...key.map((k) => k[i]));
    while (b - a + 1 < n) { if (a > 0) a--; if (b - a + 1 < n && b < 7) b++; }
    return [a, b];
  };
  const [x0, x1] = span(0, 5), [y0, y1] = span(1, 4), box = [x0 - 4, 3 - y1, x1 - 3, 4 - y0];
  return { set: SET, board: BOARD, men: all, side, arrows, box: side === 'b' ? [-box[2], -box[3], -box[0], -box[1]] : box, w: W, h: H };
}

// Run in the page: the position on the game's own board and pieces, in a warm low light, seen from
// the player's side of the table a little to one side.
function draw(X, a) {
  const { THREE, P, W, envFor } = X, s = new THREE.Scene(), T = new THREE.Group(), flip = a.side === 'b';
  s.environment = envFor({ wall: '#2c2019', floor: '#17100c', ceiling: '#241a14', key: '#fff6ea', keyI: 6, window: '#fff1e0', windowI: 1.1, rim: '#ffe6c4', rimI: 5, lamp: '#ffd2a0', lampI: 4, fill: 0.42 });
  s.environmentIntensity = 0.66;
  const light = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); s.add(l); };
  light('#ffecd6', 1.3, -4, 8, 5); light('#ffd9ae', 1.1, 5, 4, -5); light('#ffe8cf', 0.5, -5, 4, -4);
  s.add(new THREE.HemisphereLight('#fff0dc', '#1c120c', 0.22));
  T.add(W.board(a.board, flip ? 'black' : 'white'));
  a.men.forEach(([t, side, f, r]) => { const p = P.make(a.set, t, side, 'show'); p.position.set(f - 3.5, 0, 3.5 - r); if (side === 'b') p.rotation.y = Math.PI; T.add(p); });
  a.arrows.forEach(([f1, r1, f2, r2, c]) => {
    const dx = f2 - f1, dz = r1 - r2, len = Math.hypot(dx, dz) - 0.12, head = Math.min(0.55, len * 0.45), g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: c }), shaft = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.05, len - head), mat), sh = new THREE.Shape();
    shaft.position.z = (len - head) / 2;
    sh.moveTo(-0.29, 0); sh.lineTo(0.29, 0); sh.lineTo(0, head);
    const tip = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }), mat);
    tip.rotation.x = Math.PI / 2; tip.position.set(0, 0.025, len - head);
    g.add(shaft, tip); g.position.set(f1 - 3.5, 0.05, 3.5 - r1); g.rotation.y = Math.atan2(dx, dz); T.add(g);
  });
  if (flip) T.rotation.y = Math.PI;
  s.add(T);
  // the camera steps back until the part it looks at stands inside the picture, a little above the
  // middle: the puzzle's name lies over the foot of the card
  const cam = new THREE.PerspectiveCamera(26, a.w / a.h, 0.05, 400), v = new THREE.Vector3();
  cam.setViewOffset(a.w, a.h, 0, a.h * 0.06, a.w, a.h);
  const [x0, z0, x1, z1] = a.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, el = 0.56, yaw = 0.2;
  for (let d = 4; d < 40; d *= 1.02) {
    cam.position.set(cx + d * Math.cos(el) * Math.sin(yaw), 0.35 + d * Math.sin(el), cz + d * Math.cos(el) * Math.cos(yaw));
    cam.lookAt(cx, 0.35, cz); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    let inside = true;
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? x1 : x0, i & 2 ? 0.7 : 0, i & 4 ? z1 : z0).project(cam); if (Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) inside = false; }
    if (inside) break;
  }
  s.background = null;
  return { scene: s, camera: cam, dispose: () => {} };
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pz-'));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.addInitScript(() => { window.__SHOT = true; });
  const dist = path.join(root, 'apps/web-prototype/dist');
  const server = require('http').createServer((q, r) => {
    const f = path.join(dist, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  await page.goto('http://127.0.0.1:' + server.address().port + '/chackmate.html', { waitUntil: 'commit', timeout: 0 });
  await page.waitForFunction(() => window.__view && window.__icon, null, { timeout: 300000 });
  await page.waitForTimeout(1500);
  // the set's meshes arrive first, so no picture shows stand-in pieces
  await page.evaluate((set) => window.__view.snapshot({ kind: 'piece', set, type: 'p', side: 'w' }, 32, 32), SET);
  const done = [];
  for (const mod of Object.keys(play.modules)) {
    if (mod === 'tactics' || only && !only.includes(mod)) continue;   // the tactics wear the theme cards' own pictures
    for (const [i, ex] of play.modules[mod].entries()) {
      const url = await page.evaluate(([src, a]) => { const fn = eval('(' + src + ')'); return window.__icon((X) => fn(X, a), a.w, a.h); }, [draw.toString(), spec(mod, ex)]);
      fs.writeFileSync(path.join(tmp, mod + '-' + i + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
    }
    done.push(mod); console.log(mod, 'done');
  }
  await browser.close();
  server.close();
  // six side by side on the card's own dark brown, which each picture's foot fades into (the name lies there)
  require('child_process').execFileSync('python3', ['-c', `
import os, sys
from PIL import Image, ImageChops
tmp, img, w, h = sys.argv[1], sys.argv[2], int(sys.argv[4]), int(sys.argv[5])
fade = Image.linear_gradient('L').resize((w, h)).point(lambda v: 255 - max(0, min(255, round((v / 255 - 0.68) / 0.3 * 255))))
for mod in sys.argv[3].split(','):
    strip = Image.new('RGB', (6 * w, h), (44, 18, 3))
    for i in range(6):
        im = Image.open(os.path.join(tmp, '%s-%d.webp' % (mod, i))).convert('RGBA').resize((w, h), Image.LANCZOS)
        strip.paste(im, (i * w, 0), ImageChops.multiply(im.getchannel('A'), fade))
    out = os.path.join(img, 'pz-%s.webp' % mod)
    strip.save(out, 'WEBP', quality=74, method=6)
    print('wrote', os.path.basename(out), os.path.getsize(out) // 1024, 'KB')
`, tmp, path.join(__dirname, '../img'), done.join(','), String(W / 2), String(H / 2)], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true });
})();
