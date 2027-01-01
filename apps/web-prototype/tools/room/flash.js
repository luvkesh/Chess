// Looks for flashes: one dot of the picture far too bright, which the bloom spreads wide for a frame as the camera turns.
//   node tools/room/flash.js ROOM...            Home all round; STEPS=36 stops (or AT=200,220 these), SIZE=960x600,
//                                               OUT=dir keeps both pictures of every stop that fails
// At each stop the picture is drawn twice, the second time turned by a hair (a pixel or so): the two are as good as the same
// unless such a dot is in one of them. Prints the largest change of any patch of the picture (0 to 1) and where it was.
'use strict';
const fs = require('fs'), path = require('path'), { open, dress } = require('./shots.js');
const [W, H] = (process.env.SIZE || '960x600').split('x').map(Number), STEPS = +(process.env.STEPS || 36), MOST = +(process.env.MOST || 0.10);
const STOPS = process.env.AT ? process.env.AT.split(',').map(Number) : Array.from({ length: STEPS }, (_, i) => i * 360 / STEPS);

async function look(page, id) {
  if (!(await dress(page, id))) throw new Error(id + ' is not a finished room');
  await page.waitForTimeout(500);
  return page.evaluate(async ([STOPS, MOST, keep]) => {
    const v = window.__view, cam = window.__cam, cv = document.querySelector('canvas'), k = document.createElement('canvas'); k.width = 64; k.height = 40;
    const g = k.getContext('2d', { willReadFrequently: true }), out = []; g.imageSmoothingQuality = 'high'; window.__fly.on = false;
    v.setInsets({ top: 300, left: 200, right: 200 }, true); v.setAttract(true, true);
    // time stands still, or the flames differ too
    const raf = window.requestAnimationFrame.bind(window), now = performance.now(); window.requestAnimationFrame = (f) => raf(() => f(now)); performance.now = () => now;
    const at = async (deg) => {
      cam.yaw = cam.tYaw = deg * Math.PI / 180; v.requestRender(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      g.drawImage(cv, 0, 0, 64, 40); const d = g.getImageData(0, 0, 64, 40).data, a = []; for (let i = 0; i < d.length; i += 4) a.push((d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1) / 255); return a;
    };
    await at(STOPS[0]); await at(STOPS[0]);
    for (const deg of STOPS) {
      const a = await at(deg), A = keep && cv.toDataURL('image/jpeg', 0.9), b = await at(deg + 0.07); let most = 0, where = 0; a.forEach((x, j) => { const e = Math.abs(x - b[j]); if (e > most) { most = e; where = j; } });
      out.push([most, +deg.toFixed(1), +((where % 64 + 0.5) / 64).toFixed(2), +((Math.floor(where / 64) + 0.5) / 40).toFixed(2)].concat(keep && most > MOST ? [A, cv.toDataURL('image/jpeg', 0.9)] : []));
    }
    return out.sort((x, y) => y[0] - x[0]);
  }, [STOPS, MOST, !!process.env.OUT]);
}

(async () => {
  let bad = 0;
  await Promise.all(process.argv.slice(2).map(async (id) => {
    const { page, close } = await open({ w: W, h: H });
    try { const r = await look(page, id), n = r.filter((x) => x[0] > MOST); bad += n.length; if (process.env.OUT) n.forEach((x) => [4, 5].forEach((j) => fs.writeFileSync(path.join(process.env.OUT, `${id}-${x[1]}-${'ab'[j - 4]}.jpg`), Buffer.from(x[j].split(',')[1], 'base64')))); console.log(`${n.length ? 'FLASH' : 'ok   '} ${id}: ${n.length} of ${STOPS.length} stops; most ${r.slice(0, 3).map((x) => `${x[0].toFixed(3)} at home${x[1]} (${x[2]}, ${x[3]})`).join(', ')}`); } finally { await close(); }
  }));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
