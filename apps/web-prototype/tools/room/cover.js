// Does anything of a room stand between the player and the board?   node tools/room/cover.js ROOM...
//   In every view of a game, from both sides, on a computer and on a phone with the move list open and closed, a line
//   is drawn from the eye to the middle of each of the 64 squares. A lamp, a beam or a planet that one of them meets
//   hides that square: put what hangs over the table into the part `chand`, which steps aside (README.md).
//   About 20 seconds a room. It looks at three moments, for what moves.
'use strict';
const fs = require('fs'), path = require('path'), { open } = require('./shots.js');
const SIZES = { computer: [1280, 800], phone: [390, 844] };

// the shapes of the room as plain triangles, without those that can never be in the way
const unpack = () => {
  const T = window.THREE, list = [];
  window.__view.three.room.group.traverse((m) => {
    const u = m.isMesh && m.material.uniforms; if (!u || !u.uB0 || m.material.transparent) return;
    const q = m.geometry.attributes.position, ix = m.geometry.index, P = new Float32Array(q.count * 3), o = u.uB0.value, d = u.uB1.value, keep = [], moves = !!m.parent && m.parent.position.lengthSq() > 0;
    for (let i = 0; i < q.count; i++) { P[i * 3] = o.x + q.getX(i) * d.x; P[i * 3 + 1] = o.y + q.getY(i) * d.y; P[i * 3 + 2] = o.z + q.getZ(i) * d.z; }
    for (let i = 0; i < ix.count; i += 3) {
      const t = [0, 1, 2].map((k) => ix.getX(i + k)), x = t.map((k) => P[k * 3]), y = t.map((k) => P[k * 3 + 1]), z = t.map((k) => P[k * 3 + 2]);
      if (moves || (Math.max(...y) > 0.6 && Math.min(...x) < 6 && Math.max(...x) > -6 && Math.min(...z) < 18 && Math.max(...z) > -18)) keep.push(...t);
    }
    if (!keep.length) return;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(keep);
    const s = new T.Mesh(g, new T.MeshBasicMaterial({ side: m.material.side })); s.matrixAutoUpdate = false; list.push({ s, m });
  });
  window.__solid = list;
};
const look = async () => {
  const v = window.__view, T = window.THREE, R = new T.Raycaster(), cv = v.three.renderer.domElement, wait = (ms) => new Promise((r) => setTimeout(r, ms)), found = [];
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const sheet = document.getElementById('g-sheet'), phone = innerWidth < 700;
  for (const open of phone ? [false, true] : [null]) {
    if (open !== null && (sheet.getAttribute('aria-expanded') === 'true') !== open) { sheet.click(); await wait(350); window.dispatchEvent(new Event('resize')); }
    for (const side of ['white', 'black']) for (const view of ['player', 'room', 'top']) {
      const hidden = new Map(); v.setView(side, view, true);
      for (let n = 0; n < 3; n++) {
        if (n) { window.__skew += 6100; v.setPaused(false); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); v.setPaused(true); }
        Object.assign(window.__cam.ins, window.__cam.tIns); cv.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', pointerId: 77, clientX: innerWidth / 2, clientY: innerHeight / 3, bubbles: true }));   // (places the camera at once)
        window.__scene.updateMatrixWorld();
        const eye = v.three.camera.position.clone(), solid = window.__solid.filter((q) => shown(q.m)).map((q) => { q.s.matrixWorld.copy(q.m.matrixWorld); q.s.name = q.m.name; return q.s; });
        for (let i = 0; i < 64; i++) {
          const to = new T.Vector3(i % 8 - 3.5, 0.1, 3.5 - (i >> 3)).sub(eye), far = to.length(); R.set(eye, to.normalize()); R.near = 0.3; R.far = far - 0.4;
          const h = R.intersectObjects(solid, false)[0]; if (h) hidden.set('abcdefgh'[i % 8] + ((i >> 3) + 1), h.object.name + ' at ' + h.point.toArray().map((x) => x.toFixed(1)).join(' '));
        }
      }
      if (hidden.size) found.push([(phone ? 'phone' + (open ? ', list open' : '') : 'computer') + ', ' + side + ', ' + view + ' view: ' + hidden.size + ' squares hidden (' + [...hidden.keys()].slice(0, 6).join(' ') + ')', [...hidden.values()][0]].join(', by ')); } }
  return found;
};

(async () => {
  const rooms = process.argv.slice(2), { page: p, close } = await open({ w: 1280, h: 800 }); let bad = 0;
  // once more, with shapes that stay readable after they went to the graphics card and a clock that can be put forward
  await p.route('**/chackmate.html', async (r) => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).split('this.array = null').join('void 0') }); });
  await p.addInitScript(() => { window.__SHOT = true; const now = performance.now.bind(performance); window.__skew = 0; performance.now = () => now() + window.__skew; });
  await p.reload({ waitUntil: 'commit' }); await p.waitForFunction(() => window.__view && window.__cam && window.__start); await p.waitForTimeout(500);
  await p.evaluate(async () => { const v = window.__view; v.setQuality('low'); window.__start({ mode: 'local', level: 1, color: 'white', tc: 'none' }); await new Promise((r) => setTimeout(r, 300)); document.querySelectorAll('#modals > *').forEach((m) => m.remove()); v.skipIntro(); });
  for (const room of rooms) {
    const there = await p.evaluate(async (room) => { const v = window.__view; v.setPaused(false); v.setRoom({ room }); const ok = await v.roomReady(); await new Promise((r) => setTimeout(r, 150)); v.setPaused(true); return ok; }, room);
    if (!there) { console.log(room + ': not a finished room'); bad++; continue; }
    await p.evaluate(unpack); let list = [];
    for (const s of Object.values(SIZES)) { await p.setViewportSize({ width: s[0], height: s[1] }); await p.waitForTimeout(150); list = list.concat(await p.evaluate(look)); }
    console.log(room + ': ' + (list.length ? list.join('\n    ') : 'every square can be seen')); bad += list.length;
  }
  await close(); process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
