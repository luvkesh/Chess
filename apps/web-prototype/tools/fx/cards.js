'use strict';
// The pictures of the captures, wins and trails on the Collection's cards: each effect at its best moment, filmed in
// the built game on a clock that stands still between two pictures.
//   node tools/fx/cards.js OUT [part of an id ...]          one picture each, OUT/<id>.jpg (1040 x 720)
//   node tools/fx/cards.js OUT --strip [part of an id ...]  twelve moments of each, to choose from: OUT/<id>-<ms>.jpg (520 x 360)
//   python3 tools/fx/cards.py OUT                           packs them: meshes/fxcards-<capture|victory|trail>.bin
// CARDS below says for each where it is shown (room, set, board), what is taken or moves, the moment (ms after the move
// starts, for a win after the blow) and the camera { yaw, pitch, dist, at, fov }. Needs playwright; no graphics card.
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright');
const here = path.join(__dirname, '..', '..'), dist = process.env.DIST || path.join(here, 'dist');
const ITEMS = JSON.parse(fs.readFileSync(path.join(here, '..', '..', 'packages', 'content', 'catalog.json'), 'utf8')).items;

const NEAR = { yaw: 0.12, pitch: 0.24, dist: 4.0, at: [-0.5, 0.78, -0.5], fov: 34 };      // a piece on d5
const SEAT = { yaw: 0.25, pitch: 0.3, dist: 15.5, at: [0.3, 1.3, -0.5], fov: 34 };          // the whole table
const PATH = { yaw: 0.25, pitch: 0.3, dist: 6.2, at: [-0.75, 0.5, 1.9], fov: 34 };          // a queen that came from h6 to c1, towards the eye; the top right corner stays free for the card's rarity
const CARDS = {
  // captures: the black queen on d5 is taken (victim: another piece)
  'capture.cocoa-dust.v1': { room: 'salon', set: 'cocoa-gilt', board: 'walnut', at: 2560 },
  'capture.gold-sparks.v1': { room: 'deco', set: 'manhattan', board: 'walnut', at: 2030 },
  'capture.ruby-petals.v1': { room: 'paris', set: 'ruby-pearl', board: 'walnut', at: 2450 },
  'capture.ink.v1': { room: 'ming', set: 'dynasty', board: 'walnut', at: 2000 },
  'capture.frost.v1': { room: 'winter', set: 'tsarina', board: 'walnut', at: 2060 },
  'capture.cocoa-nibs.v1': { room: 'salon', set: 'cocoa-gilt', board: 'walnut', at: 2230 },
  'capture.caramel-sparks.v1': { room: 'venice', set: 'murano', board: 'walnut', at: 1640 },
  'capture.fire-burst.v1': { room: 'norse', set: 'norse', board: 'walnut', at: 1800 },
  'capture.lightning.v1': { room: 'stonehenge', set: 'sarsen', board: 'walnut', at: 1560 },
  'capture.petal-burst.v1': { room: 'tokyo', set: 'sunshadow', board: 'walnut', at: 2060 },
  'capture.stone-shatter.v1': { room: 'athens', set: 'olympian', board: 'walnut', at: 2070 },
  'capture.sand-burst.v1': { room: 'nile', set: 'pharaoh', board: 'walnut', at: 1780 },
  'capture.starfall.v1': { room: 'nile', set: 'pharaoh', board: 'walnut', at: 1580 },
  'capture.lotus.v1': { room: 'mughal', set: 'maharaja', board: 'walnut', at: 2420 },
  'capture.sandstorm.v1': { room: 'indus', set: 'harappa', board: 'walnut', at: 1700 },
  'victory.confetti.v1': { room: 'salon', set: 'staunton', board: 'walnut', at: 6900, cam: { yaw: 0.25, pitch: 0.24, dist: 12.5, at: [0.8, 1.6, -0.8] } },
  'victory.sparks.v1': { room: 'deco', set: 'manhattan', board: 'walnut', at: 2300, cam: { yaw: 0.3, pitch: 0.24, dist: 8.5, at: [2.2, 0.6, 2.2] } },
  'victory.fireworks.v1': { room: 'mughal', set: 'maharaja', board: 'walnut', at: 8080, cam: { yaw: 0.1, pitch: 0.12, dist: 15, at: [0, 2.9, -1] } },
  'victory.petals.v1': { room: 'venice', set: 'ruby-pearl', board: 'walnut', at: 7000, cam: { yaw: 0.25, pitch: 0.3, dist: 12, at: [1.2, 0.8, 0.4] } },
  'victory.harvest.v1': { room: 'paris', set: 'staunton', board: 'walnut', at: 8080, cam: { yaw: 0.1, pitch: 0.12, dist: 15, at: [0, 2.9, -1] } },
  'victory.fire-storm.v1': { room: 'norse', set: 'norse', board: 'walnut', at: 5100, cam: { yaw: 0.2, pitch: 0.22, dist: 14, at: [0.2, 1.8, -1] } },
  'victory.lightning-storm.v1': { soft: 0, room: 'stonehenge', set: 'sarsen', board: 'walnut', at: 6600, cam: { yaw: 0.2, pitch: 0.2, dist: 13.5, at: [0.8, 2.0, -0.6] } },
  'victory.petal-storm.v1': { room: 'tokyo', set: 'sunshadow', board: 'walnut', at: 5900, cam: { yaw: 0.2, pitch: 0.24, dist: 13, at: [0.8, 1.5, -0.4] } },
  'victory.stone-storm.v1': { room: 'roma', set: 'imperial', board: 'walnut', at: 6600, cam: { yaw: 0.12, pitch: 0.2, dist: 14.5, at: [0, 1.9, -1] } },
  'victory.ink-vortex.v1': { room: 'ming', set: 'dynasty', board: 'walnut', at: 4000, cam: { yaw: 0.15, pitch: 0.22, dist: 14, at: [0, 1.8, -1] } },
  'victory.blizzard.v1': { room: 'winter', set: 'tsarina', board: 'walnut', at: 5000, cam: { yaw: 0.25, pitch: 0.24, dist: 13, at: [0.5, 1.3, -0.6] } },
  'victory.chocolate-fountain.v1': { room: 'salon', set: 'cocoa-gilt', board: 'walnut', at: 5600, cam: { yaw: 0.05, pitch: 0.2, dist: 10.5, at: [0, 1.7, -3.4] } },
  'victory.desert-wind.v1': { room: 'nile', set: 'pharaoh', board: 'walnut', at: 2500, cam: { yaw: 0.25, pitch: 0.26, dist: 13, at: [0.5, 0.9, -0.4] } },
  'victory.nile-fireworks.v1': { room: 'nile', set: 'pharaoh', board: 'walnut', at: 3100, cam: { yaw: 0.1, pitch: 0.12, dist: 15, at: [0, 2.9, -1] } },
  'victory.lotus.v1': { room: 'mughal', set: 'maharaja', board: 'walnut', at: 6000, cam: { yaw: 0.35, pitch: 0.3, dist: 11, at: [2.2, 0.6, 1.2] } },
  'victory.sandstorm.v1': { soft: 0, room: 'indus', set: 'harappa', board: 'walnut', at: 3100, cam: { yaw: 0.25, pitch: 0.22, dist: 14, at: [0.3, 1.5, -0.6] } },
  'trail.gold.v1': { room: 'salon', set: 'staunton', board: 'walnut', at: 420 },
  'trail.mint.v1': { room: 'inca', set: 'inca', board: 'walnut', at: 620 },
  'trail.ruby.v1': { room: 'venice', set: 'ruby-pearl', board: 'walnut', at: 250 },
  'trail.caramel.v1': { room: 'salon', set: 'cocoa-gilt', board: 'walnut', at: 420 },
  'trail.cinnamon.v1': { room: 'mughal', set: 'maharaja', board: 'walnut', at: 420 },
  'trail.fire.v1': { room: 'norse', set: 'norse', board: 'walnut', at: 330 },
  'trail.lightning.v1': { room: 'stonehenge', set: 'sarsen', board: 'walnut', at: 250 },
  'trail.bubbles.v1': { room: 'venice', set: 'murano', board: 'walnut', at: 620 },
  'trail.petals.v1': { room: 'tokyo', set: 'sunshadow', board: 'walnut', at: 450 },
  'trail.stardust.v1': { room: 'library', set: 'staunton', board: 'walnut', at: 500 },
  'trail.frost.v1': { room: 'winter', set: 'tsarina', board: 'walnut', at: 620 },
  'trail.rainbow.v1': { room: 'marble', set: 'marble', board: 'walnut', at: 420 },
  'trail.ripple.v1': { room: 'nile', set: 'pharaoh', board: 'walnut', at: 560 },
  'trail.scarab.v1': { room: 'nile', set: 'pharaoh', board: 'walnut', at: 330 },
  'trail.nile-stars.v1': { room: 'nile', set: 'pharaoh', board: 'walnut', at: 500 },
  'trail.lotus.v1': { room: 'mughal', set: 'maharaja', board: 'walnut', at: 620 },
};
const FAR = 40;      // what the depth picture calls white
const STRIP = { capture: [700, 1230, 1300, 1420, 1600, 1850, 2100, 2350, 2600, 2900, 3300, 3900], victory: [300, 800, 1500, 2300, 3100, 4000, 5000, 6000, 6600, 7200, 8000, 9000], trail: [260, 380, 500, 620, 760, 1000] };
const MEN = {
  capture: [[6, 6], [56, 5], [62, -6], [61, -4], [54, -1], [55, -1], [53, -1], [47, -1], [35, -5]],      // the white queen comes from a8, behind on the left
  victory: [[6, 6], [13, 1], [14, 1], [15, 1], [8, 1], [17, 1], [60, 4], [27, 5], [18, 3], [62, -6], [53, -1], [54, -1], [55, -1], [48, -1], [41, -1], [46, -3], [35, -4], [10, 1], [50, -1]],
  trail: [[47, 5], [57, -6], [58, -4], [50, -1], [49, -1], [48, -1], [55, -1], [53, -1], [61, -3], [0, 6]],
};
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.webp': 'image/webp', '.txt': 'text/plain', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const args = process.argv.slice(2), OUT = args.shift(), strip = args.includes('--strip'), only = args.filter((a) => a[0] !== '-');
const [W, H] = strip ? [520, 360] : [1040, 720], T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0) + 's', ...a);

const ids = Object.keys(CARDS).filter((id) => !only.length || only.some((o) => id.includes(o)));
// those that share a room and a set go to the same browser, one after another
const groups = {}; for (const id of ids) { const c = CARDS[id], k = c.room; (groups[k] = groups[k] || []).push(id); }
const lanes = [[], [], []]; for (const g of Object.values(groups).sort((a, b) => b.length - a.length)) lanes.sort((a, b) => a.length - b.length)[0].push(...g.sort((a, b) => (CARDS[a].set < CARDS[b].set ? -1 : 1)));

async function lane(url, list) {
  if (!list.length) return;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await b.newPage({ viewport: { width: W, height: H } }); page.setDefaultTimeout(0);
  page.on('pageerror', (e) => log('PAGE ERROR', e.message)); page.on('console', (m) => { if (/THREE|shader|WebGL.*rror|fx:/i.test(m.text()) && !/GPU stall/.test(m.text())) log('console:', m.text().slice(0, 600)); });
  await page.addInitScript(() => {
    window.__SHOT = true; window.__ANIM = true;
    const real = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window); let virt = null;
    performance.now = () => (virt === null ? real() : virt); window.requestAnimationFrame = (cb) => raf((t) => cb(virt === null ? t : virt));
    window.__clock = { hold() { if (virt === null) virt = real(); }, go() { virt = null; }, step(ms) { virt += ms; } }; window.__raf = raf;
  });
  await page.goto(url + '/game.html', { waitUntil: 'commit' }); await page.waitForFunction(() => window.__view && window.__cam && window.__fly); await page.waitForTimeout(1000);
  await page.addStyleTag({ content: 'body *:not(canvas) { visibility: hidden !important; } canvas { visibility: visible !important; } .cine-skip { display: none !important; }' });
  for (const id of list) {
    const item = ITEMS.find((i) => i.id === id), fam = item.category, C = CARDS[id], cam = Object.assign({}, { capture: NEAR, victory: SEAT, trail: PATH }[fam], C.cam);
    let men = C.men || MEN[fam]; if (C.victim) men = men.map(([s, p]) => (s === 35 ? [s, C.victim] : [s, p]));
    await page.evaluate(async ([C, men]) => {
      const v = window.__view; window.__clock.go(); if (window.__effects) window.__effects.clear(); v.skipCapture && v.skipCapture();
      v.setTheme({ board: C.board }, { set: C.set }); v.setRoom({ room: C.room }); v.setAttract(false, true); v.setInsets({}, true); v.setView('white', 'player', true); v.setBoard(men, []); v.setAnimations(true);
      await v.ready; if (v.P && v.P.ready) await v.P.ready(C.set); await v.roomReady();
    }, [C, men]);
    await page.evaluate((cam) => { window.__lock = () => { const f = window.__fly; Object.assign(f, { on: true, yaw: cam.yaw, tYaw: cam.yaw, pitch: cam.pitch, tPitch: cam.pitch, dist: cam.dist, tDist: cam.dist, fov: cam.fov, glide: null }); f.at.set(...cam.at); f.tAt.set(...cam.at); }; window.__lock(); window.__view.requestRender(); }, cam);
    const fx = { capture: fam === 'capture' ? item.data : { kind: 'none', colors: [] }, trail: fam === 'trail' ? item.data : null, victory: fam === 'victory' ? item.data : { kind: 'none', colors: [] } };
    await page.evaluate(async (fx) => { window.__view.setFx(fx); await window.__view.fxReady(6000); }, fx); await page.waitForTimeout(500);
    await page.evaluate(([fam, C, item, men]) => {
      const v = window.__view; window.__clock.hold(); let s = (C.seed || 7) >>> 0; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      if (fam === 'victory') {
        const tall = { 1: 0.78, 2: 1.15, 3: 1.32, 4: 1, 5: 1.5, 6: 1.7 }, d = item.data;
        window.__effects.storm(d.storm, 2.5, 3.5, { kx: 2.5, kz: -3.5, top: 1.7, men: men.map(([s, p]) => ({ x: s % 8 - 3.5, z: 3.5 - (s >> 3), h: tall[Math.abs(p)], own: p > 0 })), colors: d.colors, form: d.form || '', el: { stone: '#b8ad9c', dust: '#cdbfa8' } });
      } else { const [from, to] = C.move || (fam === 'capture' ? [56, 35] : [47, 2]), who = men.find((m) => m[0] === from)[1]; v.animateMove({ from, to, capturedSq: fam === 'capture' ? to : -1, mover: who }, () => {}); }
    }, [fam, C, item, men]);
    let now = 0;
    for (const t of strip ? C.strip || STRIP[fam] : [C.at]) {
      const u = await page.evaluate(async ([a, b2, q]) => {
        const R = window.__view.three.renderer, real = R.render, N = Math.max(1, Math.round((b2 - a) / (1000 / 60))), st = (b2 - a) / N;
        for (let i = 1; i <= N; i++) { window.__clock.step(st); window.__lock(); R.render = i < N ? () => {} : real; window.__view.requestRender(); await new Promise((r) => window.__raf(() => window.__raf(r))); }
        R.render = real; return R.domElement.toDataURL('image/jpeg', q);
      }, [now, t, strip ? 0.88 : 0.96]);
      now = t; fs.writeFileSync(path.join(OUT, id + (strip ? '-' + String(t).padStart(4, '0') : '') + '.jpg'), Buffer.from(u.split(',')[1], 'base64'));
    }
    // once more without the effect, and how far away everything is, with it (red) and without (green): cards.py blurs the room
    // behind it, as a lens would
    if (!strip) {
      const [b2, d] = await page.evaluate(async ([q, far]) => {
        const v = window.__view, { renderer: R, scene, camera } = v.three, fx = scene.getObjectByName('effects'), w = R.domElement.width, h = R.domElement.height, rt = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) });
        const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { d: { value: rt.depthTexture }, k: { value: new THREE.Vector3(camera.near, camera.far, far) } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
          fragmentShader: 'uniform sampler2D d; uniform vec3 k; varying vec2 u; void main() { float z = texture2D(d, u).r * 2.0 - 1.0; gl_FragColor = vec4(vec3(2.0 * k.x * k.y / (k.y + k.x - z * (k.y - k.x)) / k.z), 1.0); }' })), s2 = new THREE.Scene(), out = new THREE.WebGLRenderTarget(w, h); s2.add(quad); quad.frustumCulled = false;
        const depth = () => { R.setRenderTarget(rt); R.clear(); R.render(scene, camera); R.setRenderTarget(out); R.render(s2, camera); const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(out, 0, 0, w, h, px); R.setRenderTarget(null); return px; };
        const A = depth(); fx.visible = false; v.requestRender(); await new Promise((r) => window.__raf(() => window.__raf(r))); const b2 = R.domElement.toDataURL('image/jpeg', q), B = depth(); fx.visible = true; rt.dispose(); out.dispose();
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4; im.data[o] = A[a]; im.data[o + 1] = B[a]; im.data[o + 3] = 255; } g.putImageData(im, 0, 0); return [b2, c.toDataURL('image/png')];
      }, [0.96, FAR]);
      for (const [n, u] of [['-room.jpg', b2], ['-far.png', d]]) fs.writeFileSync(path.join(OUT, id + n), Buffer.from(u.split(',')[1], 'base64'));
      fs.writeFileSync(path.join(OUT, id + '.json'), JSON.stringify({ dist: cam.dist, far: FAR, soft: C.soft === undefined ? { capture: 1, trail: 0.8, victory: 0.35 }[fam] : C.soft }));
    }
    log(id);
  }
  await b.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dist, u === '/' || u === '/game.html' ? 'chackmate.html' : u);
    if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); const url = 'http://127.0.0.1:' + server.address().port;
  await Promise.all(lanes.map((l) => lane(url, l)));
  server.close();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
