// Where the live table's own camera rests in each world, for the Worlds' stills: a still and the live table then show one
// and the same view, and the ring of light can clear the one away from the other.
//   node apps/website/tools/film/seats.js <address of a preview's index.html>      writes seats.json beside this file
// Run it again after a change to LANDMARK or showcase() in src/index.html, or to the camera in the game's scene.js, and then
// take the worlds' pictures again (shots.py worlds, shoot.js, develop.py, maps.py).
const { chromium } = require('playwright'), fs = require('fs'), url = process.argv[2];
const SHAPE = { wide: [1524, 867], tall: [390, 844] };
(async () => {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] }), all = {};
  for (const [shape, [width, height]] of Object.entries(SHAPE)) {
    const p = await b.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });   // at rest the camera sways a little
    await p.addInitScript(() => { window.__SHOT = 1; });
    await p.goto(url, { waitUntil: 'load', timeout: 180000 });
    await p.waitForFunction(() => window.__view && document.querySelector('#world.live'), null, { timeout: 120000 });
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('#worlds').scrollIntoView(); });
    await p.waitForTimeout(1500);
    all[shape] = {};
    for (const [i, id] of (await p.evaluate(() => window.SITE.eras.map((e) => e.id))).entries()) {
      all[shape][id] = await p.evaluate(async (i) => {
        await window.__seat(i); await new Promise((k) => setTimeout(k, 400));
        const c = window.__view.three.camera, f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), P = c.projectionMatrix.elements, r = (v) => +v.toFixed(4);
        return { pos: c.position.toArray().map(r), look: c.position.clone().addScaledVector(f, 10).toArray().map(r), fov: r(Math.atan(1 / P[5]) * 360 / Math.PI), shift: [r(P[8]), r(P[9])] };
      }, i);
      console.log(shape, id, JSON.stringify(all[shape][id]));
    }
    await p.close();
  }
  await b.close();
  const line = (o) => Object.entries(o).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n');
  fs.writeFileSync(__dirname + '/seats.json', '{\n' + Object.entries(all).map(([k, v]) => ' ' + JSON.stringify(k) + ': {\n' + line(v) + '\n }').join(',\n') + '\n}\n');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
