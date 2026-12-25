// Takes the picture a finished room shows on its card in the Collection, with the real game:
// the room with its own board and pieces, from where the card's close-up starts (cardView in
// src/scene.js, or `card: { eye, at, fov }` in the room file's look).
//   node tools/room/card.js salon nile ...     writes meshes/room-<id>.webp; then run build.py
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const { open, dress } = require('./shots.js');
const W = 1040, H = 720;

async function take(id) {
  const { page, close } = await open({ w: W, h: H });
  try {
    if (!(await dress(page, id))) throw new Error(id + ' is not a finished room');
    const png = await page.evaluate(async () => {
      const v = window.__view, fly = window.__fly, c = window.__cardView(), d = c.eye.map((x, i) => x - c.at[i]), far = Math.hypot(...d);
      v.setInsets({}, true); v.setAttract(false, true);
      const yaw = Math.atan2(d[0], d[2]), pitch = Math.asin(d[1] / far);
      Object.assign(fly, { on: true, yaw, tYaw: yaw, pitch, tPitch: pitch, dist: far, tDist: far, fov: c.fov, glide: null }); fly.at.set(...c.at); fly.tAt.set(...c.at);
      for (let i = 0; i < 3; i++) { v.requestRender(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }
      return document.querySelector('canvas').toDataURL('image/png').split(',')[1];
    });
    const tmp = path.join(os.tmpdir(), `card-${id}.png`), out = path.join(__dirname, '../../meshes', `room-${id}.webp`);
    fs.writeFileSync(tmp, Buffer.from(png, 'base64'));
    execFileSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2], quality=84, method=6)', tmp, out]);
    fs.unlinkSync(tmp);
    console.log(out, (fs.statSync(out).size / 1024).toFixed(0) + ' KB');
  } finally { await close(); }
}

(async () => { await Promise.all(process.argv.slice(2).map(take)); })().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
