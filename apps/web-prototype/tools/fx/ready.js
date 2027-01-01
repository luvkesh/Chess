'use strict';
// Is everything an effect needs made ready ahead of time? Plays a capture, the checkmate with its win, and the small cheer
// in the built game and counts what the graphics card is given in the middle of them: programs to link and uploads over
// 0.3 MB. Both lists must stay empty, or the picture would stop for a moment on a player's computer.
//   node tools/fx/ready.js [family[/form] ...] [--set=murano] [--board=walnut] [--room=salon] [--level=4]
// Families: fire lightning petals stone melt freeze fireworks weld vortex burst bloom, forms: burst/sand bloom/lotus
// vortex/sand fireworks/star (captures), fireworks/diwali fireworks/harvest fireworks/nile (wins). About 25 s each.
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright');
const dist = process.env.DIST || path.join(__dirname, '..', '..', 'dist'), opt = {}, list = [];
for (const a of process.argv.slice(2)) { const m = /^--(\w+)=(.*)$/.exec(a); if (m) opt[m[1]] = m[2]; else list.push(a); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.webp': 'image/webp', '.json': 'application/json' };

(async () => {
  const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]), f = path.join(dist, u === '/game.html' ? 'chackmate.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await b.newPage({ viewport: { width: 320, height: 240 } }); page.setDefaultTimeout(0); let bad = 0;
  page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', e.message); });
  await page.addInitScript(() => {
    window.__SHOT = true; window.__ANIM = true; window.__late = null; const P = WebGL2RenderingContext.prototype, link = P.linkProgram, at = P.attachShader, src = P.shaderSource, S = new WeakMap(), A = new WeakMap();
    P.shaderSource = function (s, t) { S.set(s, t); return src.call(this, s, t); }; P.attachShader = function (p, s) { A.set(p, (A.get(p) || '') + S.get(s)); return at.call(this, p, s); };
    P.linkProgram = function (p) { if (window.__late) window.__late.push('program ' + ((/#define SHADER_NAME (\S*)/.exec(A.get(p)) || [])[1] || '?')); return link.call(this, p); };
    for (const k of ['texImage2D', 'compressedTexImage2D', 'texSubImage2D', 'compressedTexSubImage2D', 'bufferData']) { const f = P[k]; P[k] = function (...a) { const d = k === 'bufferData' ? a[1] : a[a.length - 1], n = (d && (d.byteLength || (d.width || 0) * (d.height || 0) * 4)) || 0; if (window.__late && n > 300000) window.__late.push(k + ' ' + (n / 1e6).toFixed(2) + ' MB'); return f.apply(this, a); }; }
  });
  await page.goto('http://127.0.0.1:' + server.address().port + '/game.html', { waitUntil: 'commit' }); await page.waitForFunction(() => window.__view && window.__effects); await page.waitForTimeout(800);
  const POS = [[6, 6], [5, 4], [8, 1], [9, 1], [13, 1], [14, 1], [1, 2], [39, 5], [56, -4], [58, -3], [59, -5], [60, -6], [48, -1], [53, -1], [54, -1], [35, -2]];
  await page.evaluate(async ([POS, O]) => { const v = window.__view; v.setTheme({ board: O.board || 'walnut' }, { set: O.set || 'regency' }); v.setRoom({ room: O.room || 'salon' }); v.setAttract(false, true); v.setInsets({}, true); v.setView('white', 'player', true); v.setBoard(POS, []); v.setAnimations(true); if (v.roomReady) await v.roomReady(); await v.ready; if (v.P && v.P.ready) await v.P.ready(O.set || 'regency'); if (O.level) v.setPerf(+O.level); await new Promise((r) => setTimeout(r, 400)); }, [POS, opt]);
  for (const k of list.length ? list : ['fire', 'stone', 'petals']) {
    const r = await page.evaluate(async ([strike, form, POS]) => {
      const v = window.__view, E = window.__effects, wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), clean = async () => { v.calm(); E.clear(); v.setBoard(POS, []); await wait(300); }, out = {};
      await clean(); v.setFx({ capture: { kind: 'sparks', strike, form }, victory: { kind: 'confetti', storm: strike, form } }); const t = performance.now(); await v.fxReady(60000); out.readyAfter = Math.round(performance.now() - t) + ' ms';
      window.__late = []; await new Promise((ok) => v.animateMove({ from: 39, to: 35, capturedSq: 35, mover: 5 }, ok)); out.capture = window.__late; window.__late = null; await clean();
      window.__late = []; v.celebrate('win', 60, [], 6, { storm: true, reason: 'checkmate' }); await wait(12500); out.win = window.__late; window.__late = null; await clean();
      window.__late = []; v.celebrate('win', -1, null, -1); await wait(3500); out.cheer = window.__late; window.__late = null; await clean(); return out;
    }, [k.split('/')[0], k.split('/')[1] || '', POS]);
    bad += r.capture.length + r.win.length + r.cheer.length; console.log(k, JSON.stringify(r));
  }
  await b.close(); server.close(); console.log(bad ? 'NOT READY: ' + bad : 'ready: nothing is made in the middle of an effect'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
