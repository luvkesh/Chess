// Renders the Collect section's three tab icons (Chess sets, Boards, Places) with the game's own
// renderer, pieces, boards and landmarks, on transparent backgrounds.
//   node apps/website/tools/shoot-tabs.js [names]      e.g. node apps/website/tools/shoot-tabs.js sets,places
// Writes the masters tools/hero/ic-sets.png, ic-boards-tile.png and ic-places.png (440px, cropped square)
// and img/ic-<same>.webp for the page; then run python3 apps/website/build.py.
// Needs Playwright with Chromium and a fresh build of the game (apps/web-prototype/build.py).
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../../..');
const outDir = process.env.TABS_OUT || path.join(__dirname, 'out', 'tabs');
const FILE = { sets: 'ic-sets', boards: 'ic-boards-tile', places: 'ic-places' };
// Variants to choose from (VARIANTS=1 renders them all to tools/out/tabs/var-*.webp for a pick sheet).
const P3 = (s) => [['q', 'b', -0.5, -0.16, 0.5], ['k', 'w', 0.06, 0.02, 0.15], ['n', 'w', 0.58, 0.3, -1.2]];
const VARIANTS = [
  ['sets-maharaja', 'sets', { set: 'maharaja', felt: '#0e5a52', sheen: '#9fe0cc' }],
  ['sets-tsarina-hero', 'sets', { set: 'tsarina', plinth: false, el: 0.12, fit: 0.86, pieces: [['q', 'b', -0.42, -0.25, 0.4], ['k', 'w', 0.18, 0.1, 0.2]] }],
  ['sets-opulent', 'sets', { set: 'opulent', felt: '#1d2f7a', sheen: '#7f9cff' }],
  ['sets-pharaoh', 'sets', { set: 'pharaoh', felt: '#1d2f7a', sheen: '#7f9cff' }],
  ['sets-murano', 'sets', { set: 'murano', felt: '#4a1426', sheen: '#ffb0c4' }],
  ['sets-gold-silver', 'sets', { set: 'gold-silver', plinth: false, el: 0.14, fit: 0.86 }],
  ['boards-jaipur', 'boards', { board: 'jaipur', set: 'maharaja', el: 0.42 }],
  ['boards-lapis', 'boards', { board: 'lapis', el: 0.42, turn: 0.75 }],
  ['boards-regency', 'boards', { board: 'regency', set: 'regency', el: 0.42 }],
  ['boards-mughal', 'boards', { board: 'mughal', el: 0.42, turn: 0.75 }],
  ['boards-emerald', 'boards', { board: 'emerald', set: 'jade-onyx', el: 0.42 }],
  ['boards-obsidian', 'boards', { board: 'obsidian', el: 0.42, turn: 0.75 }],
  ['places-taj', 'places', { vista: 'taj', water: true, box: [-31, 31, -160, -96], el: 0.3, top: 52 }],
  ['places-eiffel', 'places', { vista: 'eiffel', box: [-22, 22, -140, -96], el: 0.22, top: 68, base: '#5a6a3a' }],
  ['places-colosseum', 'places', { vista: 'colosseum', box: [-92, 92, -68, 68], el: 0.4, top: 56, base: '#8a6a4a' }],
  ['places-castle', 'places', { vista: 'castle', box: [-12, 34, -114, -82], el: 0.25, top: 38, base: '#3a5a2a' }],
  ['places-church', 'places', { vista: 'church', box: [-14, 14, -132, -97], el: 0.25, top: 50, base: '#6a6a72' }],
];
const only = process.argv[2] ? process.argv[2].split(',') : null;
const SIZE = 880;   // drawn at twice the 440px master, then halved for clean edges

// Each icon builds a scene from the game's parts: a function run in the page, given
// { THREE, K, P, W, buildSpec, envFor }, returning { scene, camera, dispose }.
const ICONS = {
  // Chess sets: the Maharaja queen, king and knight on a velvet plinth (the owner's pick, 2026-12-04).
  sets: { args: { set: 'maharaja', felt: '#0e5a52', sheen: '#9fe0cc' }, fn: (X, a) => studio(X, (g) => {
    const { P } = X;
    if (a.plinth !== false) g.add(velvet(X, a.r || 1.0, a.felt || '#3a0814', a.sheen || '#c86a88'));
    (a.pieces || [['q', 'b', -0.5, -0.16, 0.5], ['k', 'w', 0.06, 0.02, 0.15], ['n', 'w', 0.58, 0.3, -1.2]]).forEach(([t, side, x, z, rot]) => {
      const p = P.make(a.set, t, side, 'show'); p.position.set(x, 0, z); p.rotation.y = rot; g.add(p);
    });
    return { el: a.el || 0.24, yaw: a.yaw || 0, fov: 26, fit: a.fit || 0.9 };
  }) },
  // Boards: the Mughal board, whole, tilted towards the viewer (the owner's pick).
  boards: { args: { board: 'mughal', el: 0.42, turn: 0.75 }, fn: (X, a) => studio(X, (g) => {
    const { THREE, P, W } = X, t = new THREE.Group();
    t.add(W.board(a.board, 'white'));
    const big = (p, x, z, ry) => { const w = new THREE.Group(); w.add(p); w.scale.setScalar(a.scale || 2.6); w.position.set(x, 0, z); w.rotation.y = ry; t.add(w); };
    if (a.set) { big(P.make(a.set, 'k', 'w', 'show'), 1.5, 1.5, 0); big(P.make(a.set, 'n', 'b', 'show'), -1.5, -0.5, Math.PI - 0.9); }
    t.rotation.y = a.turn === undefined ? 0.62 : a.turn; g.add(t);
    return { el: a.el || 0.5, yaw: a.yaw === undefined ? 0.25 : a.yaw, fov: 24, fit: a.fit || 0.74 };
  }) },
  // Places: the game's own Taj Mahal with its long pool and cypresses, cut out as a model on a
  // marble-and-gold base.
  places: { args: { vista: 'taj', water: true, box: [-31, 31, -160, -96], el: 0.3, top: 52 }, fn: (X, a) => studio(X, (g) => {
    const { THREE, K, W, renderer } = X;
    const rgba = (h, al) => { const n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + al + ')'; };
    const LM = ChacklateLandmarks(THREE, K, { canvas: W.canvas, texFrom: W.texFrom, shade: W.shade, rgba, glowTexture: W.glowTexture, flame: W.flame });
    const v = LM.build(a.vista, { groundY: 0 });
    const B = a.box || [-33, 33, -163, -72];
    renderer.localClippingEnabled = true;
    const planes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -B[0]), new THREE.Plane(new THREE.Vector3(-1, 0, 0), B[1]),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), -B[2]), new THREE.Plane(new THREE.Vector3(0, 0, -1), B[3]), new THREE.Plane(new THREE.Vector3(0, 1, 0), 1.5)];
    const keep = [], gone = [];
    v.group.updateMatrixWorld(true);
    v.group.traverse((m) => {
      if (!m.isMesh && !m.isSprite && !m.isPoints) return;
      const bb = new THREE.Box3().setFromObject(m);
      const big = bb.max.x - bb.min.x > 250 || bb.max.y - bb.min.y > 150;
      if (m.isSprite || m.isPoints || big && !(bb.max.y - bb.min.y < 5) || bb.max.y < 0.2 && bb.min.y < -0.5 || bb.max.z < B[2] || bb.min.z > B[3] || bb.min.x > B[1] || bb.max.x < B[0]) { gone.push(m); return; }
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mt) => { mt.clippingPlanes = planes; mt.fog = false; if (mt.emissiveIntensity) mt.emissiveIntensity *= 0.1; if (mt.map && mt.color && mt.color.g > mt.color.r * 1.2) mt.color.multiplyScalar(2.2); });
      keep.push(m);
    });
    gone.forEach((m) => m.parent.remove(m));
    g.add(v.group);
    // the model's base: a slab of the garden's red sandstone banded in gold
    const w = B[1] - B[0], d = B[3] - B[2], cx = (B[0] + B[1]) / 2, cz = (B[2] + B[3]) / 2;
    const sand = new THREE.MeshPhysicalMaterial({ color: a.base || '#7a3a2a', roughness: 0.6, clearcoat: 0.5 });
    const gold = new THREE.MeshPhysicalMaterial({ color: '#e2b35e', metalness: 1, roughness: 0.22, clearcoat: 0.4 });
    // the long pool's water, a deep reflecting blue
    if (a.water) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(8, B[3] - Math.max(B[2], -88)).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#1d4f8a', roughness: 0.05, metalness: 0.2, clearcoat: 1, clippingPlanes: planes }));
    water.position.set(0, -0.15, (B[3] + Math.max(B[2], -88)) / 2); g.add(water); }
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 4, d), sand); slab.position.set(cx, -3.5, cz); g.add(slab);
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 1.2, d + 0.8), gold); band.position.set(cx, -1.4, cz); g.add(band);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 1.2, d + 1.6), gold); foot.position.set(cx, -6, cz); g.add(foot);
    return { yaw: a.yaw === undefined ? -0.5 : a.yaw, el: a.el || 0.42, fov: 24, fit: a.fit || 0.93, box: [B[0], -7, B[2], B[1], a.top || 54, B[3]] };
  }) },
};

// A gold-rimmed velvet plinth, as the game's collection vignettes.
function velvet(X, R, feltC, sheenC) {
  const { THREE } = X, g = new THREE.Group();
  const gold = new THREE.MeshPhysicalMaterial({ color: '#e2b35e', metalness: 1, roughness: 0.22, clearcoat: 0.4 });
  const felt = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(feltC).multiplyScalar(0.4), roughness: 0.92, sheen: 0.6, sheenColor: new THREE.Color(sheenC).multiplyScalar(0.3), sheenRoughness: 0.6 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.08, 96), felt); top.position.y = -0.04;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.06, 18, 160), gold); rim.rotation.x = Math.PI / 2;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.07, R * 0.9, 0.16, 96), gold); base.position.y = -0.14;
  const foot = new THREE.Mesh(new THREE.TorusGeometry(R * 0.9, 0.04, 14, 128), gold); foot.rotation.x = Math.PI / 2; foot.position.y = -0.22;
  g.add(top, rim, base, foot);
  return g;
}

// A warm studio (key above left, soft fill, two rims behind) and a camera fitted to the subject.
function studio(X, make) {
  const { THREE, envFor } = X;
  const s = new THREE.Scene();
  s.environment = envFor({ wall: '#2b1b13', floor: '#160d09', ceiling: '#22160f', key: '#fff4e4', keyI: 8, window: '#fff1e0', windowI: 3.6, rim: '#ffe0b4', rimI: 6.5, lamp: '#ffc27a', lampI: 6, fill: 0.5 });
  s.environmentIntensity = 1.0;
  const L = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); s.add(l); };
  L('#fff1de', 2.8, -4, 7, 6); L('#ffe6c8', 0.6, 6, 2.5, 5); L('#ffd7a0', 1.8, 3.5, 4, -6); L('#ffe9cc', 1.1, -4, 3, -6);
  s.add(new THREE.HemisphereLight('#ffe8d0', '#1a0e08', 0.25));
  const g = new THREE.Group(); s.add(g);
  const o = make(g) || {};
  g.updateMatrixWorld(true);
  const box = o.box ? new THREE.Box3(new THREE.Vector3(o.box[0], o.box[1], o.box[2]), new THREE.Vector3(o.box[3], o.box[4], o.box[5])).applyMatrix4(g.matrixWorld) : new THREE.Box3().setFromObject(g), ce = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(o.fov || 26, 1, 0.05, 400);
  const el = o.el || 0.3, rad = sz.length() / 2;
  const d = (rad * (o.fit || 0.98)) / Math.sin((cam.fov * Math.PI) / 360);
  const yaw = o.yaw || 0;
  cam.position.set(ce.x + d * Math.cos(el) * Math.sin(yaw), ce.y + d * Math.sin(el), ce.z + d * Math.cos(el) * Math.cos(yaw));
  cam.lookAt(ce); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  s.background = null;
  return { scene: s, camera: cam, dispose: () => {} };
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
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
  await page.waitForTimeout(2000);
  // the helpers go into the page once, the icons by name
  await page.evaluate(`window.__tabs = { velvet: ${velvet.toString()}, studio: ${studio.toString()} };`);
  const jobs = process.env.VARIANTS ? VARIANTS.map(([n, k, a]) => ['var-' + n, { fn: ICONS[k].fn, args: a }]) : Object.entries(ICONS);
  for (const [name, ic] of jobs) {
    if (only && !only.includes(name)) continue;
    // a modelled set's meshes arrive first, so the icon never shows stand-in pieces
    if (ic.args.set) await page.evaluate((set) => window.__view.snapshot({ kind: 'piece', set, type: 'p', side: 'w' }, 32, 32), ic.args.set);
    const url = await page.evaluate(([src, a, n]) => {
      const { velvet, studio } = window.__tabs;   // eslint-disable-line no-unused-vars
      const fn = eval('(' + src + ')');
      return window.__icon((X) => fn(X, a), n, n);
    }, [ic.fn.toString(), ic.args, SIZE]);
    fs.writeFileSync(path.join(outDir, `tab-${name}-raw.webp`), Buffer.from(url.split(',')[1], 'base64'));
    console.log(name, 'done');
  }
  await browser.close();
  server.close();
  if (process.env.TABS_OUT || process.env.VARIANTS) return;
  // cropped square around the subject, then shrunk to the 440px master and the page's WebP
  require('child_process').execFileSync('python3', ['-c', `
import sys, os
from PIL import Image
raw, hero, img = sys.argv[1:4]
for pair in sys.argv[4].split(','):
    src, dst = pair.split(':')
    f = os.path.join(raw, 'tab-' + src + '-raw.webp')
    if not os.path.exists(f): continue
    im = Image.open(f).convert('RGBA')
    x0, y0, x1, y1 = im.getbbox(); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; side = max(x1 - x0, y1 - y0) * 1.04
    sq = im.crop((int(cx - side / 2), int(cy - side / 2), int(cx + side / 2), int(cy + side / 2))).resize((440, 440), Image.LANCZOS)
    sq.save(os.path.join(hero, dst + '.png')); sq.save(os.path.join(img, dst + '.webp'), 'WEBP', quality=90, method=6)
    print('wrote', dst)
`, outDir, path.join(__dirname, 'hero'), path.join(__dirname, '../img'), Object.entries(FILE).map(([a, b]) => a + ':' + b).join(',')], { stdio: 'inherit' });
})();
