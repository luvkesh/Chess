// The numbers a finished room must keep to: node tools/room/check.js ROOM [pose...]
//   per pose: triangles and parts in view, of the room and of all that is drawn, and the time a picture takes
//   from the seat: how much brighter the light squares are than the dark ones (at least 3 times), and on a phone
//   with a message open, how much of the screen's width the board takes (all of it means its outer files are cut off)
//   memory on the graphics card (pictures and shapes) and the size of the pack
// SIZE, SET, BOARD as for shots.js. Times are rough without a graphics card: compare them, OLD=1 beside the new.
'use strict';
const fs = require('fs'), path = require('path');
const { open, dress, pose } = require('./shots.js');
const [room, ...want] = process.argv.slice(2);
const LIMIT = { triangles: 150000, parts: 60, memory: 45, download: 6, contrast: 3, phone: 0.92 };
const say = (name, value, limit, more) => console.log(`${(more ? value >= limit : value <= limit) ? 'ok  ' : 'OVER'} ${name}: ${typeof value === 'number' && value % 1 ? value.toFixed(2) : value} (${more ? 'at least' : 'at most'} ${limit})`);

// what is in the camera's view now
const seen = () => {
  const v = window.__view, T = window.THREE, { camera, scene, room } = v.three, f = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), n = { room: [0, 0], all: [0, 0] };
  const mine = new Set(); room.group.traverse((o) => mine.add(o));
  scene.traverseVisible((o) => {
    if (!o.isMesh && !o.isPoints && !o.isSprite) return;
    if (o.frustumCulled && !f.intersectsObject(o)) return;
    const g = o.geometry, t = o.isMesh ? (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? Object.values(g.attributes).find((q) => q.isInstancedBufferAttribute).count : 1) : 2;
    for (const k of mine.has(o) ? ['room', 'all'] : ['all']) { n[k][0] += Math.round(t); n[k][1]++; }
  });
  return n;
};
// light squares against dark ones on the four empty rows, read from the picture itself
const contrast = async () => {
  const v = window.__view, T = window.THREE, { camera, renderer } = v.three, from = renderer.domElement;
  v.requestRender(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const c = Object.assign(document.createElement('canvas'), { width: from.width, height: from.height }), g = c.getContext('2d'); g.drawImage(from, 0, 0);
  const D = g.getImageData(0, 0, c.width, c.height).data, lin = (x) => (x /= 255) <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4), P = new T.Vector3(), sums = [[], []];
  const at = (x, z) => { P.set(x, 0, z).project(camera); return [(P.x + 1) / 2 * c.width, (1 - P.y) / 2 * c.height]; };
  for (let r = 2; r < 6; r++) for (let f = 0; f < 8; f++) {
    const [x, y] = at(f - 3.5, 3.5 - r), [x2] = at(f - 3.1, 3.5 - r), w = Math.max(3, Math.round(Math.abs(x2 - x) * 0.8)), l = [];
    for (let j = -(w >> 1); j < w >> 1; j++) for (let i = -w; i < w; i++) { const k = ((Math.round(y) + j) * c.width + Math.round(x) + i) * 4; l.push(0.2126 * lin(D[k]) + 0.7152 * lin(D[k + 1]) + 0.0722 * lin(D[k + 2])); }
    sums[(r + f) % 2].push(l.sort((a, b) => a - b)[l.length >> 1]);
  }
  const m = sums.map((l) => l.reduce((a, b) => a + b, 0) / l.length); return { ratio: (Math.max(...m) + 0.05) / (Math.min(...m) + 0.05), light: Math.max(...m), dark: Math.min(...m) };
};
// the near edge of the board, as a share of the screen's width
const width = async () => {
  const v = window.__view, { camera } = v.three, P = new window.THREE.Vector3(), x = (a) => P.set(a, 0, 4).project(camera).x;
  v.setInsets({ top: 96, bottom: 380 }, true); v.setView('white', 'player', true); v.requestRender(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return (x(4) - x(-4)) / 2;
};
// the time one picture takes, start to finish: the middle of nine
const time = () => {
  const v = window.__view, { renderer, scene, camera } = v.three, gl = renderer.getContext(), px = new Uint8Array(4), t = [];
  for (let i = 0; i < 9; i++) { const a = performance.now(); renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a); }
  return t.sort((a, b) => a - b)[4];
};

(async () => {
  const { page, close } = await open();
  console.log('finished room:', await dress(page, room));
  await page.waitForTimeout(400);
  let most = [0, 0], all = [0, 0];
  for (const s of want.length ? want : ['home', 'seat', 'low', 'corner', 'corner2', 'south']) {
    await pose(page, s); const n = await page.evaluate(seen), ms = await page.evaluate(time);
    if (!/corner|south|north|east|west/.test(s) || want.length) { most = most.map((x, i) => Math.max(x, n.room[i])); all = all.map((x, i) => Math.max(x, n.all[i])); }
    console.log(`     ${s}: room ${n.room[0]} triangles in ${n.room[1]} parts, the whole picture ${n.all[0]} in ${n.all[1]}, ${ms.toFixed(0)} ms`);
    if (s === 'seat') { const c = await page.evaluate(contrast); say('light squares over dark ones', c.ratio, LIMIT.contrast, true); console.log(`     light ${c.light.toFixed(3)}, dark ${c.dark.toFixed(3)}`); }
  }
  if (!want.length || want.includes('seat')) { await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(600); await pose(page, 'seat'); say("the board on a phone, of the screen's width", await page.evaluate(width), LIMIT.phone); }
  say('triangles in view', most[0], LIMIT.triangles); say('parts in view', most[1], LIMIT.parts); say('whole table, triangles', all[0], 330000); say('whole table, parts', all[1], 100);
  const pack = path.join(__dirname, '../../meshes', `room-${room}.bin`);
  if (fs.existsSync(pack)) {
    const b = fs.readFileSync(pack), head = JSON.parse(b.subarray(8, 8 + b.readUInt32LE(4)).toString());
    say('download, MB', b.length / 1e6, LIMIT.download);
    const shapes = head.groups.reduce((s, g) => s + g.n * (g.map ? 24 : 28) + g.ni * (g.n > 65535 ? 4 : 2), 0) / 1e6;
    console.log(`     shapes on the card ${shapes.toFixed(1)} MB (pictures: see write.py)`);
  }
  await close();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
