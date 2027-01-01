// The film camera's half that runs in the page (see shoot.js): dresses the live table for a shot and exposes it.
// A shot, in the board's squares and as shots.py writes it:
//   room, board, set, fen   what stands there          W, H, samples   the picture's size, and how many exposures
//   pos, look, fov, shift   the camera; `shift` moves the picture on its film, so that towers stay upright
//   aperture, focus         the lens: its radius, and what it is focused on (a point, or a distance)
//   light, lights, key      the key light's size, the lamps added to it, and its own power
//   around                  1: the table, the board and the pieces get the sky's light from where they can see it
//   air                     haze, the glow on the horizon, the sky's and the far world's colours
//   lamps, dusk             light and dusk on a finished room's painted surroundings, by bearing and height
//   cast, gild, polish      pieces of gold.js, the set's own pieces in gold, and how much the board mirrors
//   matte                   also writes what stands in front of a guest across the board
// The page gives the finished frame, its depths and the matte to shoot.js over a local port.
(function () {
  const T = window.THREE, V = window.__view, { renderer: R, scene, camera } = V.three;
  let accum = null, amb = null, frame = null, frame2 = null, seen = null, mirror = null, flat = null, size = '';
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const add = new T.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float k; void main() { vec3 c = texture2D(t, u).rgb; c = min(max(c, 0.0), vec3(40.0)); gl_FragColor = vec4(c * k, 1.0); }', blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
  const sum = (frag) => new T.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: null }, o: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 u; uniform sampler2D t, a, o; uniform float k; void main() { ' + frag + ' }', blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
  const addDirect = sum('vec3 c = min(max(texture2D(t, u).rgb, 0.0), vec3(40.0)) - min(max(texture2D(a, u).rgb, 0.0), vec3(40.0)); gl_FragColor = vec4(c * k, k);');
  const addAround = sum('vec3 c = min(max(texture2D(a, u).rgb, 0.0), vec3(40.0)); vec2 v = texture2D(o, u).rg; gl_FragColor = vec4(c * v.r * k, v.g * k);');
  const join = new T.ShaderMaterial({ uniforms: { t: { value: null }, a: { value: null }, m: { value: 1 } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 u; uniform sampler2D t, a; void main() { vec4 A = texture2D(a, u); gl_FragColor = vec4(texture2D(t, u).rgb + A.rgb / max(A.a, 0.05), 1.0); }', depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false });
  // one lamp of the sky's dome: red with its shadow, green without
  const domeS = new T.DirectionalLight('#ff0000', Math.PI * 2), domeN = new T.DirectionalLight('#00ff00', Math.PI * 2); domeS.castShadow = true; domeS.shadow.mapSize.set(2048, 2048);
  Object.assign(domeS.shadow.camera, { left: -8.5, right: 8.5, top: 8.5, bottom: -8.5, near: 2, far: 44 }); domeS.shadow.bias = -0.0004; domeS.shadow.normalBias = 0.03; domeS.shadow.radius = 2; domeS.visible = domeN.visible = false; scene.add(domeS, domeN);
  const air = new T.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: null }, inv: { value: new T.Matrix4() }, world: { value: new T.Matrix4() }, eye: { value: new T.Vector3() },
      haze: { value: new T.Vector4() }, hazeD: { value: new T.Vector3(40, 200, 0) }, glow: { value: new T.Vector4() }, glowD: { value: new T.Vector4(0, 0.12, 0.5, 0) }, up: { value: new T.Vector4() }, upD: { value: new T.Vector4(60, 22, 0, 30) }, sky: { value: new T.Vector4(1, 1, 1, 0) }, far: { value: new T.Vector4(1, 1, 1, 30) } },
    vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 u; uniform sampler2D t, d; uniform mat4 inv, world; uniform vec3 eye, hazeD; uniform vec4 haze, glow, glowD, up, upD, sky, far;
      void main() { vec3 c = min(max(texture2D(t, u).rgb, 0.0), vec3(40.0)); float z = texture2D(d, u).r; vec4 v = inv * vec4(vec3(u, z) * 2.0 - 1.0, 1.0); v /= v.w; vec3 w = (world * v).xyz; vec3 ray = normalize(w - eye); float D = distance(w, eye), el = asin(ray.y), az = atan(ray.x, -ray.z);
        float isSky = smoothstep(380.0, 470.0, D);
        c *= mix(vec3(1.0), far.rgb, smoothstep(far.a, far.a * 1.6, D) * (1.0 - isSky));
        c *= mix(vec3(1.0), sky.rgb, isSky);
        float lit = smoothstep(upD.x, upD.x * 1.15, D) * (1.0 - isSky); c *= 1.0 + up.rgb * up.a * lit * exp(-max(w.y - upD.z, 0.0) / upD.y);
        float h = (1.0 - exp(-max(D - hazeD.x, 0.0) / hazeD.y)) * haze.a * (1.0 - isSky); c = mix(c, haze.rgb, h);
        float side = exp(-pow((az - glowD.x) / max(glowD.z, 0.01), 2.0)); c += glow.rgb * glow.a * mix(1.0, side, glowD.w) * exp(-abs(el) / glowD.y) * smoothstep(hazeD.x, hazeD.x + 60.0, D);
        gl_FragColor = vec4(c, 1.0); }`, depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false });
  let breath = null;
  function airy(s, rt) {
    if (!s.air) return rt.texture; const A = s.air, U = air.uniforms, set = (n, v) => { if (v) U[n].value.fromArray(v); };
    U.haze.value.set(0, 0, 0, 0); U.glow.value.set(0, 0, 0, 0); U.up.value.set(0, 0, 0, 0); U.sky.value.set(1, 1, 1, 0); U.far.value.set(1, 1, 1, 30); U.hazeD.value.set(40, 200, 0); U.glowD.value.set(0, 0.12, 0.5, 0); U.upD.value.set(60, 22, 0, 30);
    for (const n of ['haze', 'hazeD', 'glow', 'glowD', 'up', 'upD', 'sky', 'far']) set(n, A[n]);
    U.t.value = rt.texture; U.d.value = rt.depthTexture; U.inv.value.copy(camera.projectionMatrixInverse); U.world.value.copy(camera.matrixWorld); U.eye.value.copy(camera.position);
    const to = breath[rt === frame ? 0 : 1]; quad.material = air; R.setRenderTarget(to); R.render(qs, qc); return to.texture;
  }
  const plaster = new T.MeshLambertMaterial({ color: '#ffffff', side: T.DoubleSide });
  // how much of the dome each spot of the table, the board and the pieces sees, from one side at a time
  function around(i) {
    const c = 0.1 + 0.9 * halton(i + 1, 2), sn = Math.sqrt(1 - c * c), ph = halton(i + 1, 3) * Math.PI * 2;
    for (const l of [domeS, domeN]) { l.position.set(20 * sn * Math.cos(ph), 20 * c, 20 * sn * Math.sin(ph)); l.updateMatrixWorld(true); l.visible = true; }
    const off = scene.children.filter((o) => o.isLight && o !== domeS && o !== domeN && o.visible), kids = scene.children.filter((o) => !o.isLight), table = kids.filter((o) => { let r = false; o.traverse((m) => { if (m.isMesh && m.receiveShadow) r = true; }); return r; }), rest = kids.filter((o) => !table.includes(o) && o.visible);
    const env = scene.environment, bg = scene.background, fog = scene.fog; off.forEach((l) => { l.visible = false; });
    // the room only stands in front: its depth, not its colour
    const wear = []; const tv = table.map((o) => o.visible); table.forEach((o) => { o.visible = false; });
    const got = new Set(); rest.forEach((o) => o.traverse((m) => { if (m.material) [].concat(m.material).forEach((t) => { if (got.has(t)) return; got.add(t); wear.push([t, t.colorWrite]); t.colorWrite = false; }); }));
    scene.background = null; scene.environment = null; scene.fog = null;
    R.setRenderTarget(seen); R.setClearColor(0xffffff, 1); R.clear(); R.autoClear = false; R.render(scene, camera);
    wear.forEach(([t, w]) => { t.colorWrite = w; }); table.forEach((o, j) => { o.visible = tv[j]; }); const rv = rest.map((o) => o.visible); rest.forEach((o) => { o.visible = false; });
    // lace, flames and glows of the table's own things are left out of it
    const hid = []; table.forEach((o) => o.traverse((m) => { if (m.visible && (m.isPoints || m.isSprite || (m.isMesh && !m.receiveShadow && !m.castShadow))) { hid.push(m); m.visible = false; } }));
    scene.overrideMaterial = plaster; R.shadowMap.needsUpdate = true; R.render(scene, camera); scene.overrideMaterial = null; R.autoClear = true;
    hid.forEach((m) => { m.visible = true; }); rest.forEach((o, j) => { o.visible = rv[j]; }); off.forEach((l) => { l.visible = true; }); domeS.visible = domeN.visible = false;
    scene.background = bg; scene.environment = env; scene.fog = fog; R.setClearColor('#120a07');
  }
  const dep = new T.ShaderMaterial({ uniforms: { d: { value: null }, inv: { value: new T.Matrix4() }, world: { value: new T.Matrix4() } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 u; uniform sampler2D d; uniform mat4 inv, world; void main() { float z = texture2D(d, u).r; vec4 v = inv * vec4(vec3(u, z) * 2.0 - 1.0, 1.0); v /= v.w; vec4 w = world * v; gl_FragColor = vec4(-v.z, length(w.xyz), w.y, 1.0); }', depthTest: false, depthWrite: false, blending: T.NoBlending, toneMapped: false });
  const REFLECT = 2, mirrorCam = new T.PerspectiveCamera(), texM = new T.Matrix4();
  const plane = () => scene.children.find((o) => o.isMesh && o.material && o.material.uniforms && o.material.uniforms.tRefl);
  const base = { P: new T.Matrix4() };
  function setup(W, H, msaa) {
    const k = [W, H, msaa].join(); if (k === size) return; size = k;
    for (const t of [accum, amb, frame, frame2, seen, mirror, flat]) if (t) t.dispose();
    accum = new T.WebGLRenderTarget(W, H, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false });
    frame = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: msaa, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    frame.depthTexture = new T.DepthTexture(W, H, T.FloatType);
    if (breath) breath.forEach((b) => b.dispose()); breath = [0, 1].map(() => new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false }));
    amb = accum.clone(); frame2 = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: msaa, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); frame2.depthTexture = new T.DepthTexture(W, H, T.FloatType); seen = new T.WebGLRenderTarget(W, H, { type: T.HalfFloatType, samples: msaa, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
    mirror = new T.WebGLRenderTarget(Math.round(W * 0.75), Math.round(H * 0.75), { type: T.HalfFloatType, samples: 2 });
    flat = new T.WebGLRenderTarget(W >> 1, H >> 1, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); flat.depthTexture = new T.DepthTexture(W >> 1, H >> 1, T.FloatType);
  }
  // the board's polish mirrors the pieces: the game's own way (renderReflection in scene.js), for the camera as it stands
  function reflect(gloss) {
    const pl = plane(); if (!pl || !pl.visible) return;
    pl.updateMatrixWorld();
    const n = new T.Vector3(0, 1, 0), mp = new T.Vector3(), cp = camera.position, view = new T.Vector3().subVectors(mp, cp).reflect(n).negate().add(mp), rot = new T.Matrix4().extractRotation(camera.matrixWorld);
    const look = new T.Vector3(0, 0, -1).applyMatrix4(rot).add(cp), target = new T.Vector3().subVectors(mp, look).reflect(n).negate().add(mp);
    mirrorCam.position.copy(view); mirrorCam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); mirrorCam.lookAt(target); mirrorCam.far = camera.far; mirrorCam.near = camera.near; mirrorCam.updateMatrixWorld();
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix); mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); mirrorCam.layers.set(REFLECT);
    texM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); texM.multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse).multiply(pl.matrixWorld);
    const u = pl.material.uniforms; u.tRefl.value = mirror.texture; u.texMat.value.copy(texM); u.camPos.value.copy(camera.position);
    const bg = scene.background, fog = scene.fog; scene.background = null; scene.fog = null; pl.visible = false;
    R.setRenderTarget(mirror); R.setClearColor(0x000000, 1); R.clear(); R.render(scene, mirrorCam); R.setClearColor('#120a07');
    pl.visible = true; scene.background = bg; scene.fog = fog;
  }
  function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }
  function aim(s) {
    camera.clearViewOffset(); camera.position.set(...s.pos); camera.up.set(0, 1, 0); camera.near = 0.12; camera.far = 640; camera.fov = s.fov; camera.aspect = s.W / s.H;
    camera.lookAt(...s.look); camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] += s.shift[0]; camera.projectionMatrix.elements[9] += s.shift[1];
    camera.updateMatrixWorld(true); base.P.copy(camera.projectionMatrix); base.pos = camera.position.clone();
    base.right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0); base.up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1); base.fwd = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 2).negate();
    base.F = Array.isArray(s.focus) ? new T.Vector3(...s.focus).sub(base.pos).dot(base.fwd) : s.focus || 10;
  }
  const FEN0 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', PIECE = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
  const pieces = (fen) => { const o = []; (fen || FEN0).split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += +c; else { o.push([(7 - r) * 8 + f, PIECE[c.toLowerCase()] * (c === c.toUpperCase() ? 1 : -1)]); f++; } } }); return o; };
  const LAMP = `
    uniform vec4 uLamp[4], uLampAt[4], uDusk, uDuskAt;
    vec3 lamps(vec3 c, vec2 a) { a.x -= 360.0 * floor(a.x / 360.0 + 0.5);
      for (int i = 0; i < 4; i++) { if (uLamp[i].a <= 0.0) continue; vec2 d = (a - uLampAt[i].xy) / uLampAt[i].zw; c *= 1.0 + uLamp[i].rgb * uLamp[i].a * exp(-pow(abs(d.x), 4.0)) * exp(-max(d.y, 0.0)); }
      return mix(c, uDusk.rgb, uDusk.a * exp(-max(a.y - uDuskAt.x, 0.0) / uDuskAt.y) * (1.0 - uDuskAt.w * exp(-pow(abs(a.x) / uDuskAt.z, 4.0)))); }
    void main() {`;
  const lampU = { uLamp: { value: [0, 1, 2, 3].map(() => new T.Vector4()) }, uLampAt: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 10, 3)) }, uDusk: { value: new T.Vector4() }, uDuskAt: { value: new T.Vector4(0, 3, 8, 0) } }, patched = new WeakSet();
  function lampsOn(s) {
    lampU.uLamp.value.forEach((v, i) => v.fromArray((s.lamps && s.lamps[i] && s.lamps[i].c) || [0, 0, 0, 0])); lampU.uLampAt.value.forEach((v, i) => v.fromArray((s.lamps && s.lamps[i] && s.lamps[i].at) || [0, 0, 10, 3]));
    lampU.uDusk.value.fromArray((s.dusk && s.dusk.c) || [0, 0, 0, 0]); lampU.uDuskAt.value.fromArray((s.dusk && s.dusk.at) || [0, 3, 8, 0]);
    scene.traverse((o) => { const m = o.material; if (!m || !m.fragmentShader || patched.has(m) || !/onSheet\(a/.test(m.fragmentShader)) return; patched.add(m);
      m.fragmentShader = m.fragmentShader.replace(/(texture(?:2D|Lod)\(tF\d?, onSheet\(a, uF\d?, uWarp\d?\)(?:, 1\.0)?\)\.rgb \* uSky\.w)/g, 'lamps($1, a)').replace(/(\n\s*vec3 mirrored\(|\n\s*void main\(\) \{)/, (x) => LAMP.replace('void main() {', '') + x); Object.assign(m.uniforms, lampU); m.needsUpdate = true; });
  }
  let worn = '', keyAt = null;
  async function dress(s) {
    const w = JSON.stringify([s.room, s.board, s.set, s.fen, s.gild]); if (w === worn) return;
    V.setPaused(false); V.setAnimations(false); V.setFullDetail(true);
    V.setTheme({ board: s.board }, { set: s.set }); V.setRoom({ room: s.room }); V.setView('white', 'player', true);
    V.setBoard(pieces(s.fen), null); V.setHighlights({}); V.setArrows([]);
    const ok = await V.roomReady(); await new Promise((r) => setTimeout(r, 2500));
    // the pieces' own pack may come a little later than the room
    for (let i = 0; i < 120 && document.querySelector('#world.swap'); i++) await new Promise((r) => setTimeout(r, 250));
    V.setBoard(pieces(s.fen), null); await new Promise((r) => setTimeout(r, 1200)); V.setPaused(true); worn = w; keyAt = null; return ok;
  }
  const f16 = (() => { const f = new Float32Array(1), u = new Uint32Array(f.buffer); return (v) => { f[0] = v; const x = u[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112; if (e <= 0) return s; if (e >= 31) return s | 0x7bff; return s | (e << 10) | ((x >> 13) & 0x3ff); }; })();
  // what stands in front of a guest across the board (the table, the board, the pieces): white on black, through the same lens
  async function matte(s, port) {
    const W = s.W, H = s.H, N = s.matte, white = new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide }); white.toneMapped = false;
    const kids = scene.children.filter((o) => !o.isLight && o.visible), table = kids.filter((o) => { let r = false; o.traverse((m) => { if (m.isMesh && m.receiveShadow) r = true; }); return r; }), rest = kids.filter((o) => !table.includes(o));
    const hid = []; table.forEach((o) => o.traverse((m) => { if (m.visible && (m.isPoints || m.isSprite || (m.isMesh && !m.receiveShadow && !m.castShadow))) { hid.push(m); m.visible = false; } })); rest.forEach((o) => { o.visible = false; });
    const env = scene.environment, bg = scene.background, fog = scene.fog; scene.background = null; scene.environment = null; scene.fog = null; scene.overrideMaterial = white;
    aim(s); R.setRenderTarget(accum); R.setClearColor(0x000000, 0); R.clear();
    for (let i = 0; i < N; i++) {
      const r = Math.sqrt(halton(i + 1, 2)) * (s.aperture || 0), a = halton(i + 1, 3) * Math.PI * 2, dx = r * Math.cos(a), dy = r * Math.sin(a), jx = halton(i + 1, 5) - 0.5, jy = halton(i + 1, 7) - 0.5;
      camera.position.copy(base.pos).addScaledVector(base.right, dx).addScaledVector(base.up, dy); camera.updateMatrixWorld(true);
      const P = camera.projectionMatrix.copy(base.P).elements; P[8] += -dx / base.F * P[0] + 2 * jx / W; P[9] += -dy / base.F * P[5] + 2 * jy / H; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      R.setRenderTarget(frame); R.setClearColor(0x000000, 1); R.clear(); R.render(scene, camera);
      quad.material = add; add.uniforms.t.value = frame.texture; add.uniforms.k.value = 1 / N; R.autoClear = false; R.setRenderTarget(accum); R.render(qs, qc); R.autoClear = true;
    }
    scene.overrideMaterial = null; scene.background = bg; scene.environment = env; scene.fog = fog; rest.forEach((o) => { o.visible = true; }); hid.forEach((m) => { m.visible = true; }); R.setClearColor('#120a07'); aim(s);
    const buf = new Float32Array(W * H * 4); R.readRenderTargetPixels(accum, 0, 0, W, H, buf); const o = new Uint8Array(W * H);
    for (let y = 0, q = 0; y < H; y++) { let i = (H - 1 - y) * W * 4; for (let x = 0; x < W; x++, i += 4) o[q++] = Math.max(0, Math.min(255, Math.round(buf[i] * 255))); }
    await fetch('http://127.0.0.1:' + port + '/' + s.id + '.mat', { method: 'POST', body: new Blob([o]) }); white.dispose();
  }
  async function shoot(s, port) {
    const W = s.W, H = s.H, N = s.samples || 16, dressed = await dress(s);
    // the trays for taken pieces are empty at the start of a game: two red lids beside the board
    scene.children.forEach((o) => { if (o.isGroup && o.children[0] && o.children[0].userData.long !== undefined) o.visible = false; });
    scene.traverse((o) => { const u = o.material && o.material.uniforms; if (u && u.uOn) u.uOn.value.forEach((v, i) => { if (i & 1) v.z = 0; }); });   // nor the shade they lay on a finished room's table
    // the four groups of the scene, in the order the game adds them: room, board, pieces, effects
    const four = scene.children.filter((o) => o.isGroup).slice(0, 4);
    // pieces cast in one metal
    if (s.gild) { const g = s.gild; four[2].traverse((m) => { if (!m.isMesh || m.userData.gilt === JSON.stringify(g)) return; const was = m.userData.was || (m.userData.was = m.material), one = (x) => { const n = new T.MeshPhysicalMaterial({ color: g.color || '#e6ad48', metalness: 1, roughness: g.rough === undefined ? 0.24 : g.rough, envMapIntensity: g.env || 1.4, clearcoat: g.coat || 0, clearcoatRoughness: 0.1 }); for (const k of ['normalMap', 'aoMap', 'aoMapIntensity']) if (x[k]) n[k] = x[k]; if (x.normalScale) n.normalScale.copy(x.normalScale); n.vertexColors = false; n.side = x.side; return n; }; m.material = Array.isArray(was) ? was.map(one) : one(was); m.userData.gilt = JSON.stringify(g); }); }
    if (window.GOLD) { const m = GOLD.place(scene, R, s.cast, s.gild || {}); if (m && s.gild) four[2].traverse((x) => { if (x.isMesh && x.material && x.material.metalness === 1) { x.material.envMap = m.envMap; x.material.envMapIntensity = m.envMapIntensity; } }); }
    lampsOn(s); setup(W, H, s.msaa === undefined ? 4 : s.msaa);
    const key = scene.children.find((o) => o.isDirectionalLight && o.castShadow); if (!keyAt) keyAt = key.position.clone();
    if (s.key) { key.position.set(...s.key.pos || keyAt.toArray()); if (s.key.power) key.intensity = s.key.power; } const kp = key.position.clone();
    const extra = (s.lights || []).map((l) => { const o = new T.SpotLight(l.color || '#ffd9a0', l.power || 60, l.reach || 40, l.angle || 0.5, l.soft === undefined ? 0.8 : l.soft, l.decay === undefined ? 2 : l.decay); o.position.set(...l.pos); o.target.position.set(...(l.at || [0, 0, 0])); if (l.cast) { o.castShadow = true; o.shadow.mapSize.set(2048, 2048); o.shadow.camera.near = 1; o.shadow.camera.far = 60; o.shadow.bias = -0.0002; o.shadow.normalBias = 0.03; o.shadow.radius = 3; } o.userData.at = o.position.clone(); o.userData.big = l.big || 0; scene.add(o, o.target); return o; });
    aim(s);
    const pl = plane(), gloss = pl ? pl.material.uniforms.strength.value : 0; if (pl && s.polish) pl.material.uniforms.strength.value = gloss * s.polish;
    for (const t of [accum, amb]) { R.setRenderTarget(t); R.setClearColor(0x000000, 0); R.clear(); } R.setClearColor('#120a07');
    R.autoClear = true;
    const t0 = performance.now();
    for (let i = 0; i < N; i++) {
      const r = Math.sqrt(halton(i + 1, 2)) * (s.aperture || 0), a = halton(i + 1, 3) * Math.PI * 2, dx = r * Math.cos(a), dy = r * Math.sin(a), jx = halton(i + 1, 5) - 0.5, jy = halton(i + 1, 7) - 0.5;
      camera.position.copy(base.pos).addScaledVector(base.right, dx).addScaledVector(base.up, dy); camera.updateMatrixWorld(true);
      const P = camera.projectionMatrix.copy(base.P).elements; P[8] += -dx / base.F * P[0] + 2 * jx / W; P[9] += -dy / base.F * P[5] + 2 * jy / H; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      if (s.light) { const lr = Math.sqrt(halton(i + 1, 11)) * s.light, la = halton(i + 1, 13) * Math.PI * 2; key.position.copy(kp); key.position.x += lr * Math.cos(la); key.position.z += lr * Math.sin(la); key.updateMatrixWorld(true); }
      extra.forEach((l, j) => { if (l.userData.big) { const lr = Math.sqrt(halton(i + 1, 17 + j * 2)) * l.userData.big, la = halton(i + 1, 19 + j * 4) * Math.PI * 2; l.position.copy(l.userData.at); l.position.x += lr * Math.cos(la); l.position.y += lr * Math.sin(la) * 0.7; l.position.z += lr * Math.sin(la) * 0.7; l.updateMatrixWorld(true); } });
      if (s.light || i === 0 || extra.length) R.shadowMap.needsUpdate = true;
      reflect();
      R.setRenderTarget(frame); R.clear(); R.render(scene, camera);
      if (s.around) {
        const kI = key.intensity; key.intensity = 0; extra.forEach((l) => { l.userData.i = l.intensity; l.intensity = 0; }); R.setRenderTarget(frame2); R.clear(); R.render(scene, camera); key.intensity = kI; extra.forEach((l) => { l.intensity = l.userData.i; });
        const lit = airy(s, frame), all = airy(s, frame2); around(i);
        R.autoClear = false;
        for (const [m, to] of [[addDirect, accum], [addAround, amb]]) { quad.material = m; m.uniforms.t.value = lit; m.uniforms.a.value = all; m.uniforms.o.value = seen.texture; m.uniforms.k.value = 1 / N; R.setRenderTarget(to); R.render(qs, qc); }
        R.autoClear = true;
      } else { const lit = airy(s, frame); quad.material = add; add.uniforms.t.value = lit; add.uniforms.k.value = 1 / N; R.autoClear = false; R.setRenderTarget(accum); R.render(qs, qc); R.autoClear = true; }
      if (i % 4 === 3) await new Promise((k) => setTimeout(k, 0));
    }
    if (s.around) { const both = accum.clone(); quad.material = join; join.uniforms.t.value = accum.texture; join.uniforms.a.value = amb.texture; R.setRenderTarget(both); R.render(qs, qc); accum.dispose(); accum = both; }
    const ms = performance.now() - t0;
    const buf = new Float32Array(W * H * 4); R.readRenderTargetPixels(accum, 0, 0, W, H, buf);
    const o = new Uint16Array(W * H * 3); for (let y = 0, q = 0; y < H; y++) { let i = (H - 1 - y) * W * 4; for (let x = 0; x < W; x++, i += 4) { o[q++] = f16(buf[i]); o[q++] = f16(buf[i + 1]); o[q++] = f16(buf[i + 2]); } }
    await fetch('http://127.0.0.1:' + port + '/' + s.id + '.f16', { method: 'POST', body: new Blob([o]) });
    // how far everything is, from the lens's middle
    key.position.copy(kp); aim(s); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); if (pl) pl.visible = false; R.setRenderTarget(flat); R.clear(); R.render(scene, camera); if (pl) pl.visible = true;
    const w = W >> 1, h = H >> 1, df = new T.WebGLRenderTarget(w, h, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false });
    quad.material = dep; dep.uniforms.d.value = flat.depthTexture; dep.uniforms.inv.value.copy(camera.projectionMatrixInverse); dep.uniforms.world.value.copy(camera.matrixWorld); R.setRenderTarget(df); R.render(qs, qc);
    const db = new Float32Array(w * h * 4), dd = new Float32Array(w * h * 3); R.readRenderTargetPixels(df, 0, 0, w, h, db); df.dispose();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((h - 1 - y) * w + x) * 4, q = y * w + x; dd[q] = db[i]; dd[w * h + q] = db[i + 1]; dd[2 * w * h + q] = db[i + 2]; }
    await fetch('http://127.0.0.1:' + port + '/' + s.id + '.dep', { method: 'POST', body: new Blob([dd]) });
    if (s.matte) await matte(s, port);
    R.setRenderTarget(null); extra.forEach((l) => { scene.remove(l, l.target); l.dispose(); }); if (pl && s.polish) pl.material.uniforms.strength.value = gloss;
    const at = (v) => { const q = new T.Vector3(...v).project(camera); return [(q.x + 1) / 2, (1 - q.y) / 2].map((n) => +n.toFixed(4)); };
    return { ready: dressed, msPerSample: Math.round(ms / N), F: +base.F.toFixed(2), key: kp.toArray().map((n) => +n.toFixed(1)), power: key.intensity, corners: [[-4, 0, 4], [4, 0, 4], [4, 0, -4], [-4, 0, -4]].map(at) };
  }
  window.CAM = { shoot, dress, V, scene, camera };
})();
