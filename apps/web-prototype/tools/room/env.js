// Takes the pictures a room's metal, polish and glass reflect, in the real game page:
//   node tools/room/env.js ROOM WORK
// The room must be in dist (write.py, build.py). Two are taken: `env` from the room's middle with the
// table cleared away, for the room itself, and `envtable` from over the table, for the pieces and the
// board. Each is taken more than once, the later ones with the earlier in place, so that gilt shows
// gilt. Leaves WORK/env.f32 and WORK/envtable.f32 for write.py.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { open, dress } = require('./shots.js');
const [room, work] = process.argv.slice(2);
const J = JSON.parse(fs.readFileSync(path.join(work, 'room.json'), 'utf8')), E = J.env;
const tool = path.join(work, 'envblur'), src = path.join(__dirname, 'env.cpp');
if (!fs.existsSync(tool) || fs.statSync(tool).mtimeMs < fs.statSync(src).mtimeMs) execFileSync('g++', ['-O3', '-march=native', '-fopenmp', '-o', tool, src]);

(async () => {
  const { page, close } = await open({ w: 320, h: 180 });
  if (!(await dress(page, room))) throw new Error('the finished room did not load');
  const take = (o) => page.evaluate(async (o) => {
    const T = window.THREE, { renderer: R, scene, room: M } = window.__view.three, U = M.uniforms, F = o.face, big = F * 2;
    const rt = new T.WebGLCubeRenderTarget(big, { type: T.HalfFloatType }), cam = new T.CubeCamera(0.1, o.far, rt); cam.position.set(...o.at); scene.add(cam);
    if (M.cull) M.cull(null);
    const seen = new Map(); scene.traverse((c) => { if (c !== scene) seen.set(c, c.visible); });
    scene.children.forEach((c) => { if (c !== M.group.parent && !c.isLight && c !== cam) c.visible = false; });
    for (const p of o.hide) if (M.parts[p]) M.parts[p].visible = false;
    M.group.traverse((c) => { if (c.name === 'snow') c.visible = false; });      // what falls does not hang still in the picture
    const cap = U.uCap.value, on = U.uEnvOn.value, was = U.tE.value; U.uCap.value = o.cap;
    const half = T.DataUtils.fromHalfFloat, raw = new Uint16Array(big * big * 4), out = new Float32Array(F * F * 18);
    const shoot = () => {
      cam.update(R, scene);
      for (let f = 0; f < 6; f++) {
        R.readRenderTargetPixels(rt, 0, 0, big, big, raw, f);
        for (let y = 0; y < F; y++) for (let x = 0; x < F; x++) for (let k = 0; k < 3; k++) { let s = 0; for (const q of [0, 1, big, big + 1]) s += Math.min(o.most, half(raw[((y * 2) * big + x * 2 + q) * 4 + k])); out[((f * F + y) * F + x) * 3 + k] = s / 4; }
      }
    };
    // the picture so far, in the coded form the room's shaders read, with plain smaller sizes
    const coded = () => {
      const k = U.uEk.value, faces = [];
      for (let f = 0; f < 6; f++) {
        let n = F, a = out.slice(f * F * F * 3, (f + 1) * F * F * 3); const mipmaps = [];
        for (;;) {
          const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { for (let c = 0; c < 3; c++) { const x = a[i * 3 + c] / k; d[i * 4 + c] = Math.round(Math.sqrt(Math.min(1, 1.004 * x / (1 + x))) * 255); } d[i * 4 + 3] = 255; }
          mipmaps.push({ data: d, width: n, height: n }); if (mipmaps.length > U.uLods.value) break;
          const m = n / 2, b = new Float32Array(m * m * 3); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) for (let c = 0; c < 3; c++) { const i = (y * 2 * n + x * 2) * 3 + c; b[(y * m + x) * 3 + c] = (a[i] + a[i + 3] + a[i + n * 3] + a[i + n * 3 + 3]) / 4; } n = m; a = b;
        }
        faces.push({ mipmaps, width: F, height: F });
      }
      const t = new T.CompressedCubeTexture(faces, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
    };
    if (o.bounce) { U.uLods.value = 6; U.uEnvOn.value = 0; shoot(); for (let i = 0; i < o.bounce; i++) { const t = coded(); U.tE.value = t; U.uEnvOn.value = 1; shoot(); if (i === o.bounce - 1) window.__env = t; } } else { U.tE.value = window.__env; U.uEnvOn.value = 1; shoot(); }
    U.uCap.value = cap; U.uEnvOn.value = on; U.tE.value = was; seen.forEach((v, c) => { c.visible = v; }); scene.remove(cam); rt.dispose();
    const b = new Uint8Array(out.buffer); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s);
  }, o);
  const L = J.look, far = L.outdoor || J.far ? 4000 : 200;
  const sets = { env: { at: L.probe, hide: ['table', 'ontable', 'chand'].concat(L.unseen || []), bounce: 2 }, envtable: { at: [0, 1.6, 0], hide: ['ontable'], bounce: 0 } };
  for (const [name, o] of Object.entries(sets)) {
    const raw = path.join(work, name + '.raw');
    fs.writeFileSync(raw, Buffer.from(await take(Object.assign({ face: E[name].face, far, cap: 0.3, most: 60 }, o)), 'base64'));
    execFileSync(tool, [raw, path.join(work, name + '.f32'), String(E[name].face), String(E[name].sizes)]);
  }
  await close();
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
