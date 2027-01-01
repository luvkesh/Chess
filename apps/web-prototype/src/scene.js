// Chackmate table scene (three.js). Same API as the old hand-written renderer, so the game
// logic drives it unchanged: setBoard, setHighlights, setArrows, animateMove, celebrate,
// setView, setShift, setClock and friends. The scene is a lit room around a round table:
// an inlaid board, sculpted pieces with real reflections and shadows, velvet trays for
// captures, a chess clock, candles, a chandelier, and a gentle glow on bright highlights.
function ChacklateScene(canvas, options) {
  // three's compileAsync polls each material's program until it is ready, but a material freed
  // while it waits (a room or set switched away mid-compile, a lost context) has no program
  // left and the poll threw on the page, leaving the promise hanging. This one lets it go.
  function safeCompileAsync(r) {
    r.compileAsync = function (sc, cam, target) {
      let mats;
      try { mats = r.compile(sc, cam, target || null); } catch (e) { return Promise.resolve(sc); }
      return new Promise((res) => {
        const poll = () => {
          mats.forEach((m) => { const p = r.properties.get(m).currentProgram; let ok = true; try { ok = !p || p.isReady(); } catch (e) { ok = true; } if (ok) mats.delete(m); });
          if (!mats.size) res(sc); else setTimeout(poll, 10);
        };
        setTimeout(poll, 0);
      });
    };
  }
  'use strict';
  const THREE = window.THREE;
  if (!THREE) return null;
  // The shadow pass draws every caster with one shared depth material and copies the caster's
  // picture onto it, though a solid caster's picture changes nothing in its shadow. The shared
  // material then kept the last room's table top (2048 px) and drew it again after the room had
  // freed it, so each tour of the rooms left two or three 21 MB pictures on the GPU for good.
  // Solid casters now cast without their picture: no stale picture, and a lighter shadow pass.
  if (!THREE.Mesh.prototype.__solidShadows) {
    THREE.Mesh.prototype.__solidShadows = true;
    THREE.Mesh.prototype.onBeforeShadow = function (r, o, cam, shadowCam, geo, depthMat) {
      if (depthMat && depthMat.map && !(depthMat.alphaTest > 0) && !depthMat.alphaToCoverage) depthMat.map = null;
    };
  }
  const opts = Object.assign({ onSquare() {}, canDrag() { return false; }, onDrop() { return false; }, onContextLost() {}, onContextRestored() {}, onPerf() {}, onExplore() {} }, options);
  // Edges are smoothed once. Frames are drawn into the composer's target, which smooths them; a
  // canvas that smoothed its edges too kept four more copies of every pixel on the GPU for
  // nothing. Only a table that starts on low graphics is drawn straight into the canvas, so only
  // that one asks for a smoothed canvas.
  const straight = opts.quality === 'low';
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: straight, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__SHOT });
  } catch (e) { return null; }
  if (!renderer.getContext()) return null;
  const K = ChacklateKit(THREE), P = ChacklatePieces(THREE, K), W = ChacklateWorld(THREE, K);
  // rooms made ahead of time, which take the place of world3d.js's own (rooms3d.js)
  const RF = typeof ChacklateRooms === 'function' ? ChacklateRooms(THREE, renderer) : null;
  // the 3D avatars (the game has them; the website's table does without)
  const AV = typeof ChacklateAvatars === 'function' ? ChacklateAvatars(THREE, K) : null;
  const TAU = Math.PI * 2;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  safeCompileAsync(renderer);
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Shadows only change when something on the table moves, not when the camera does, so the
  // shadow map is redrawn on demand (dirtyShadows) instead of on every frame.
  renderer.shadowMap.autoUpdate = false;
  let shadowDirty = true;
  // Another game's table (Xiangqi) set in this room in place of the chessboard: it brings its own
  // group, answers taps through click(raycaster) and animates through step(now).
  let alt = null;
  const dirtyShadows = () => { shadowDirty = true; };
  renderer.setClearColor('#120a07');

  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const clamp01 = (t) => Math.min(1, Math.max(0, t));
  const sqX = (sq) => (sq & 7) - 3.5;
  const sqZ = (sq) => 3.5 - (sq >> 3);
  const TYPE = { 1: 'p', 2: 'n', 3: 'b', 4: 'r', 5: 'q', 6: 'k' };
  const kindOf = (p) => Math.abs(p);
  // Every image texture an object's materials use. Render-target textures (reflection maps,
  // shadows) are left out: they hold no picture to upload again.
  function texturesOf(root, out = new Set()) {
    const take = (v) => { if (v && v.isTexture && !v.isRenderTargetTexture) out.add(v); };
    root.traverse((m) => {
      if (!m.material) return;
      for (const mat of [].concat(m.material)) {
        for (const k in mat) take(mat[k]);
        if (mat.uniforms) for (const k in mat.uniforms) take(mat.uniforms[k] && mat.uniforms[k].value);
      }
    });
    return out;
  }
  // Takes the textures in `old` that `now` no longer uses off the GPU. They stay in the shared
  // texture cache with their canvas, so a room or set that comes back uploads them again.
  // Without this every room visited stayed in GPU memory, and on a phone switching through
  // the places ran Safari out of memory (the tab reloaded).
  function releaseTextures(old, now) {
    old.forEach((t) => { if (!now.has(t)) t.dispose(); });
  }
  // The same for the meshes' buffers. The pieces' geometries live in the set caches and were
  // never let go, so each set shown on the table or drawn for a menu picture (the collection
  // draws dozens) stayed in GPU memory for good. A geometry used again is simply uploaded again.
  function geometriesOf(root, out = new Set()) {
    root.traverse((m) => { if (m.geometry && m.geometry.isBufferGeometry) out.add(m.geometry); });
    return out;
  }
  function releaseGeometries(old, now) {
    old.forEach((g) => { if (!now.has(g)) g.dispose(); });
  }
  // what the pieces hold on the GPU, before they are rebuilt; release(...) lets go of what the
  // table no longer draws
  const heldBy = (root) => ({ tex: texturesOf(root), geo: geometriesOf(root) });
  // (what the museum's live stage shows stays too: a dispose frees it in both renderers)
  function releaseHeld(was) {
    releaseTextures(was.tex, texturesOf(stageScene, texturesOf(scene)));
    releaseGeometries(was.geo, geometriesOf(stageScene, geometriesOf(scene)));
  }

  // ------------------------------------------------------------------ scene graph
  const scene = new THREE.Scene();
  // far enough that a landmark at the back of its vista (the pyramids stand 190 out) is never
  // cut off when the camera swings round to the far side of the table
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 640);
  const roomGroup = new THREE.Group(), boardGroup = new THREE.Group(), pieceGroup = new THREE.Group(), fxGroup = new THREE.Group();
  scene.add(roomGroup, boardGroup, pieceGroup, fxGroup);
  const key = new THREE.DirectionalLight('#ffeedd', 2.0);
  function tableShadow(light) {
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    Object.assign(light.shadow.camera, { left: -7.5, right: 7.5, top: 7.5, bottom: -7.5, near: 2, far: 40 });
    light.shadow.bias = -0.0003; light.shadow.normalBias = 0.025; light.shadow.radius = 3;
  }
  tableShadow(key);
  scene.add(key, key.target);
  // The rim light sits low behind the board and well off to one side, so its mirror image on
  // the polished table stays out of the low home-screen view; both lights turn with the
  // player's side.
  const RIM = 0.6, rim = new THREE.DirectionalLight('#ffd6a0', RIM); scene.add(rim);
  // From a few places only the free camera reaches, that mirror image would lie on the board and
  // blind the eye. The light fades as it nears the table's edge.
  function calmRim(eye, light) {
    const k = eye.y / light.position.y;
    const off = Math.max(Math.abs(eye.x + light.position.x * k), Math.abs(eye.z + light.position.z * k)) - 6;
    light.intensity = RIM * (eye.y > 0 ? Math.min(1, Math.max(0, off / 4)) : 1);
  }
  // Out of doors the key light is the room's own sun, and stays where that stands.
  let sun = null;
  function placeLights(side) {
    const k = side === 'black' ? -1 : 1;
    if (sun) key.position.set(sun.from[0], sun.from[1], sun.from[2]); else key.position.set(-6 * k, 14, 7 * k);
    key.color.set(sun ? sun.color : '#ffeedd'); key.intensity = sun ? sun.power : 2.0;
    rim.position.set(8 * k, 3, -8 * k);
    dirtyShadows();
  }
  placeLights('white');
  const hemi = new THREE.HemisphereLight('#ffe2c0', '#1a0d08', 0.35); scene.add(hemi);
  const chandLight = new THREE.PointLight('#ffc480', 14, 40, 2); chandLight.position.set(0, 7.2, 0); scene.add(chandLight);

  // ------------------------------------------------------------------ performance level
  // 0 is full detail. When frames keep arriving late the level steps up (see govern) and the
  // table gives up detail in this order: resolution, MSAA, the piece reflections, then bloom
  // and the dust motes. Phones and small machines start a step or two in. 'low' quality
  // starts at 1x resolution and only lowers it further.
  const PERF_DPR = { high: [1.75, 1.5, 1.25, 1, 1, 0.85], low: [1, 1, 0.85, 0.75, 0.75, 0.75] };
  const MAX_PERF = 5;
  // Small screens with dense pixels (phones) cost little per CSS pixel, so a flat scale like
  // 1.25 leaves a 3x phone soft. Each level also has a budget of drawn pixels: a small canvas
  // may go above PERF_DPR until it reaches the budget (never above the screen's own ratio).
  // A desktop window is already past the budget, so it keeps PERF_DPR.
  const PERF_PIXELS = { high: [3.0e6, 2.2e6, 1.6e6, 1.1e6, 0.9e6, 0.7e6], low: [0, 0, 0, 0, 0, 0] };
  const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  let perf = (() => {
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
    if (mem <= 2 || cores <= 2) return 3;
    if (coarse && (mem <= 4 || cores <= 4)) return 2;
    if (coarse || mem <= 4) return 1;
    return 0;
  })();
  if (window.__SHOT) perf = 0;   // screenshots always show full detail
  if (perf >= 1) K.setTextureBudget(1024, perf >= 3 ? 2 : 4);
  // While a collection item is being shown off on the table ("Try it on the table") the
  // table draws at full detail and up to 2x resolution, whatever level it has fallen to:
  // the view is mostly still, and a soft, blocky preview sells the item short.
  let fullDetail = false;
  const lvl = () => (fullDetail ? 0 : perf);
  const hq = () => fullDetail || quality === 'high';
  const reflectOn = () => hq() && lvl() < 3;
  const bloomOn = () => hq() && lvl() < 4;

  // ------------------------------------------------------------------ post-processing
  let composer = null, bloom = null, quality = straight ? 'low' : 'high', animations = true;
  function disposeComposer() {
    if (!composer) return;
    composer.passes.forEach((p) => { if (p.dispose) p.dispose(); });
    composer.dispose();
    composer = null; bloom = null;
  }
  function buildComposer() {
    disposeComposer();
    if (straight && !bloomOn()) return;
    // Every pass works on the composer's second target (its read buffer); the first is never
    // drawn into, so it never takes any memory.
    const rt = new THREE.WebGLRenderTarget(1, 1, { samples: lvl() >= 2 ? 2 : 4, type: THREE.HalfFloatType });
    composer = new THREE.EffectComposer(renderer, rt);
    composer.addPass(new THREE.RenderPass(scene, camera));
    if (bloomOn()) {
      bloom = new THREE.UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.55, 1.25);
      noFlash(bloom.materialHighPassFilter);
      composer.addPass(bloom);
    }
    composer.addPass(finalPass());
    sizeComposer();
  }
  // A speck of gold that throws the sun at the eye is some hundred times brighter than all round it, and the bloom
  // made a flare of it for the one frame it stood there. So a pixel counts for the bloom as 12 at most, unless
  // its neighbours are as bright: a lamp, the sun.
  function noFlash(mat) {
    const read = 'vec4 texel = texture2D( tDiffuse, vUv );';
    if (!mat.fragmentShader.includes(read)) console.error('bloom: the bright pass has changed');
    mat.fragmentShader = mat.fragmentShader.replace(read, `
      vec2 px = 1.0 / vec2( textureSize( tDiffuse, 0 ) ); vec4 texel = vec4( 0.0 );
      for ( int i = 0; i < 4; i ++ ) {
        vec3 c = texture2D( tDiffuse, vUv + px * ( vec2( float( i % 2 ), float( i / 2 ) ) - 0.5 ) ).rgb; float l = luminance( c );
        if ( l < 1e6 ) texel += vec4( c, 1.0 ) * ( 12.0 / max( 12.0, l ) );
      }
      texel /= max( texel.a, 1e-3 );`);
  }
  // Render targets are resized in place: making new ones on every resize (and browser zoom
  // fires lots of them) leaked the old bloom buffers until the GPU ran out of memory.
  const sizeV = new THREE.Vector2();
  function sizeComposer() {
    if (!composer) return;
    renderer.getSize(sizeV);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(sizeV.x, sizeV.y);
  }
  // The last pass takes the frame to the canvas: a warm grade and a vignette in linear light, then
  // tone mapping. All in one go, as a pass of its own for the grade cost one more trip over every
  // pixel and a second full-size target.
  function finalPass() {
    const pass = new THREE.OutputPass(), read = 'gl_FragColor = texture2D( tDiffuse, vUv );';
    pass.material.fragmentShader = pass.material.fragmentShader.replace(read, read + `
      vec2 fromMiddle = vUv - 0.5;
      gl_FragColor.rgb *= vec3(1.03, 1.0, 0.95) * (1.0 - 0.42 * smoothstep(0.25, 0.85, dot(fromMiddle, fromMiddle) * 2.2));`);
    return pass;
  }

  // ------------------------------------------------------------------ planar reflection of the pieces
  const REFLECT = 2;
  let reflRT = null;
  const mirrorCam = new THREE.PerspectiveCamera();
  const texMat = new THREE.Matrix4();
  const reflMat = new THREE.ShaderMaterial({
    uniforms: { tRefl: { value: null }, texMat: { value: texMat }, strength: { value: 0.3 }, camPos: { value: new THREE.Vector3() } },
    vertexShader: 'uniform mat4 texMat; varying vec4 vUv; varying vec3 vW; void main() { vUv = texMat * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D tRefl; uniform float strength; uniform vec3 camPos; varying vec4 vUv; varying vec3 vW;
      void main() {
        vec2 uv = vUv.xy / vUv.w; vec2 o = vec2(0.0018, 0.0026);
        vec3 c = texture2D(tRefl, uv).rgb * 0.36 + (texture2D(tRefl, uv + vec2(o.x, 0.0)).rgb + texture2D(tRefl, uv - vec2(o.x, 0.0)).rgb + texture2D(tRefl, uv + vec2(0.0, o.y)).rgb + texture2D(tRefl, uv - vec2(0.0, o.y)).rgb) * 0.16;
        vec3 v = normalize(camPos - vW); float fres = 0.3 + 0.7 * pow(1.0 - max(v.y, 0.0), 2.5);
        gl_FragColor = vec4(c * strength * fres, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const reflPlane = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), reflMat);
  reflPlane.rotation.x = -Math.PI / 2; reflPlane.position.y = 0.0015; reflPlane.renderOrder = 1;
  scene.add(reflPlane);
  function renderReflection() {
    if (!reflRT || !reflectOn() || !reflPlane.visible) return;
    reflPlane.updateMatrixWorld();
    const n = new THREE.Vector3(0, 1, 0), mp = new THREE.Vector3(0, 0, 0), cp = camera.position;
    const view = new THREE.Vector3().subVectors(mp, cp).reflect(n).negate().add(mp);
    const rot = new THREE.Matrix4().extractRotation(camera.matrixWorld);
    const look = new THREE.Vector3(0, 0, -1).applyMatrix4(rot).add(cp);
    const target = new THREE.Vector3().subVectors(mp, look).reflect(n).negate().add(mp);
    mirrorCam.position.copy(view);
    mirrorCam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n);
    mirrorCam.lookAt(target);
    mirrorCam.far = camera.far; mirrorCam.near = camera.near;
    mirrorCam.updateMatrixWorld();
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirrorCam.layers.set(REFLECT);
    texMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    texMat.multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse).multiply(reflPlane.matrixWorld);
    reflMat.uniforms.camPos.value.copy(camera.position);
    const bg = scene.background, fog = scene.fog;
    scene.background = null; scene.fog = null;
    reflPlane.visible = false;
    renderer.setRenderTarget(reflRT);
    renderer.setClearColor(0x000000, 1); renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(null);
    renderer.setClearColor('#120a07');
    reflPlane.visible = true;
    scene.background = bg; scene.fog = fog;
  }

  // ------------------------------------------------------------------ themes
  let boardId = 'walnut', setId = 'regency', roomId = 'salon', labelSide = 'white';
  let room = null, boardMesh = null;
  // The home screen's slow orbit: low across the board, and lower still where a landmark
  // stands beyond it, so the horizon (and the landmark) rises into view above the menus.
  const attractPose = () => (room && room.vista ? { pitch: 0.17, lookY: 2.4 } : { pitch: 0.36, lookY: 0.9 });
  function takePose() {
    const a = show ? frameShow() : attractPose();
    cam.tPitch = a.pitch; cam.tLookY = a.lookY; cam.tFov = a.fov || LENS; cam.tTurn = a.turn || 0;
    if (show) cam.tYaw = cam.yaw + Math.atan2(Math.sin(a.turn - cam.yaw), Math.cos(a.turn - cam.yaw));   // the short way round
  }
  const isRoom = (id) => !!room && room.def === W.ROOMS[id];
  function loadRoom(id, wait) {
    if (id === roomId && (holding || (room && room.def && roomGroup.children.length))) return;
    roomId = id; holding = false;
    if (isRoom(id) && (room.finished || !finished(id))) return;   // gone back to before the next had come
    if (!finished(id) || !room) { showRoom(W.room(id)); finishRoom(id); return; }
    // The room before it stays for a moment. Most often the finished one is there by then, and its
    // stand-in is never seen. With `wait` it stays for as long as that takes.
    finishRoom(id);
    if (!wait) setTimeout(() => standIn(id), patience);
  }
  function standIn(id) {
    if (id !== roomId || isRoom(id) || glLost) return;
    fadeOver(); showRoom(W.room(id)); requestRender();
  }
  // sets a room round the table in place of the one that is there
  function showRoom(next) {
    const before = texturesOf(roomGroup);
    while (roomGroup.children.length) roomGroup.children.pop();
    if (room && room.dispose) room.dispose();
    room = next;
    roomGroup.add(room.group);
    releaseTextures(before, texturesOf(scene));
    scene.fog = new THREE.FogExp2(room.fog, room.fogDensity);
    scene.background = new THREE.Color(room.fog);
    hemi.color.set(room.hemi[0]); hemi.groundColor.set(room.hemi[1]); hemi.intensity = room.lights.hemi;
    chandLight.intensity = room.lights.chand; chandLight.color.set(room.lights.color);
    sun = room.key || null; placeLights(labelSide);
    scene.environment = room.finished ? room.environment(renderer) : W.environment(renderer, room.env);
    W.trimEnvironments(renderer, 2, [scene.environment]);
    // the glow of the room's sky and lamps on everything. Twice this laid a pale veil over the
    // polished boards: in bright rooms the dark squares came out almost as light as the light ones
    scene.environmentIntensity = room.glow === undefined ? 0.45 : room.glow;
    // flames are reflected in the board too
    room.flames.forEach((f) => { f.m.layers.enable(REFLECT); f.halo.layers.enable(REFLECT); });
    (room.reflect || []).forEach((m) => m.layers.enable(REFLECT));
    trayParts.velvet.sheen = room.key ? Math.min(1, 1.8 / room.key.power) : 1;   // a low, strong sun would set the velvet alight
    placeTrays();
    dirtyShadows();
    if (attract) takePose();
    warm();
  }
  // A room's finished version comes in a pack of its own, some seconds after the room was asked for.
  // It goes onto the graphics card a few pictures at a time while another is still shown (all at once
  // would stop the table for a moment), and then the view fades from the one into the other.
  const finished = (id) => !!RF && RF.has(id);
  // how long a stand-in is held back for it, in ms: longer on a page that has something else to show meanwhile
  const patience = opts.patience || 2500;
  let coming = null, early = null;   // { id, kit }: the one on its way to the table, and one got ready before it is asked for
  const kitOf = (id) => ({ id, kit: RF.load(id, perf >= 3 || quality === 'low' ? 1 : 0) });
  function loadFinished(id) {
    if (!coming || coming.id !== id) { coming = early && early.id === id ? early : kitOf(id); if (coming === early) early = null; }
    return coming.kit;
  }
  async function finishRoom(id) {
    if (!finished(id)) return;
    const wanted = () => id === roomId && !(isRoom(id) && room.finished) && !glLost;
    const kit = await loadFinished(id);
    if (coming && coming.id === id) coming = null;
    if (!kit) standIn(id);
    const next = wanted() ? RF.make(kit, W.ROOMS[id]) : null;
    if (!next) return;
    await upload(next, wanted);
    if (wanted()) await compileNow(next.group);
    if (!wanted()) { next.dispose(); return; }
    fadeOver();
    showRoom(next);
    requestRender();
  }
  async function upload(next, wanted) {
    let since = performance.now();
    for (const t of next.textures) {
      if (!wanted()) return;
      renderer.initTexture(t);
      if (performance.now() - since > 6) { await new Promise((r) => setTimeout(r, 0)); since = performance.now(); }
    }
  }
  // The first room. If it has a finished version the table waits a little for that, so most players
  // never see the stand-in; on a slow line the stand-in opens the game and is replaced later. On a page
  // that can wait longer the table opens whole: the finished room, with the set's own pieces in it.
  let holding = false;
  function firstRoom(id) {
    if (!finished(id)) { loadRoom(id); return; }
    roomId = id; holding = true;
    const wanted = () => holding && roomId === id;
    let next;   // not there yet; null if it cannot be had
    const open = () => {
      if (!wanted()) return;
      holding = false;
      if (next) showRoom(next); else { showRoom(W.room(id)); finishRoom(id); }
      requestRender();
    };
    loadFinished(id).then(async (kit) => {
      if (!wanted()) return;
      coming = null;
      next = RF.make(kit, W.ROOMS[id]);
      if (opts.patience) { await P.ready(setId); if (next) await upload(next, wanted); }
      if (wanted()) open(); else if (next && room !== next) next.dispose();
    });
    setTimeout(open, patience);
  }
  // The picture as it stands is laid over the table and fades out once the next one has been drawn.
  let afterDraw = null;
  function fadeOver() {
    if (!animations || !drawnOnce || paused || document.hidden || window.__SHOT) return;
    render(performance.now());   // a drawn picture can only be copied in the same moment
    const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.className = 'table-fade';
    c.getContext('2d').drawImage(canvas, 0, 0);
    canvas.after(c);
    const gone = () => c.remove();
    afterDraw = () => { c.addEventListener('transitionend', gone); setTimeout(gone, 2000); requestAnimationFrame(() => c.classList.add('gone')); };
    setTimeout(gone, 8000);
  }
  function loadBoard(id) {
    if (boardMesh && id === boardId) return;
    boardId = id;
    if (boardMesh) { boardGroup.remove(boardMesh); boardMesh.userData.dispose(); }
    boardMesh = W.board(id, labelSide);
    softGlints(boardMesh);
    boardGroup.add(boardMesh);
    dirtyShadows();
    warm();
  }
  // A lamp over a polished board is mirrored in it as a hard white dot, right where the pieces
  // stand. The board and the trays keep their gloss, but a lamp's image in them stays a soft sheen.
  const SHEEN = 0.12;
  function softenGlints(sh) {
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directSpecular /= 1.0 + reflectedLight.directSpecular / ${SHEEN.toFixed(3)};
      #ifdef USE_CLEARCOAT
        clearcoatSpecularDirect /= 1.0 + clearcoatSpecularDirect / ${SHEEN.toFixed(3)};
      #endif`);
  }
  // (a material that brings a shader of its own sees to this itself)
  function softGlints(mesh) {
    mesh.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial && !{}.hasOwnProperty.call(m, 'onBeforeCompile')) m.onBeforeCompile = softenGlints; });
  }
  function loadSet(id) {
    if (id === setId && sprites.length && sprites[0].obj && sprites[0].obj.userData.set === id) return;
    const turned = stance(setId) !== stance(id);
    setId = P.SETS[id] ? id : 'regency';
    if (turned) for (const s of sprites) if (!s.anim && !s.grave) s.yaw = baseYaw(s.piece, s.sq);
    const before = heldBy(pieceGroup);
    if (EL) EL.kit.forget();   // the parts the old set's pieces were cut into
    for (const s of sprites.concat(graveyard)) rebuildSprite(s);
    // the old set's painted textures and meshes come off the GPU (they upload again if it comes back)
    releaseHeld(before);
    warm();
    // a set modelled in Blender swaps its meshes in once its pack has arrived
    if (P.pending(setId)) {
      const want = setId;
      P.ready(want).then((ok) => { if (ok && setId === want) { if (EL) EL.kit.forget(); const was = heldBy(pieceGroup); for (const s of sprites.concat(graveyard)) rebuildSprite(s); releaseHeld(was); warm(); requestRender(); } });
    }
  }
  // New materials have their shaders compiled before they are drawn. Drawing first would
  // compile them on the page's thread and freeze it for seconds on a phone; compileAsync lets
  // the GPU driver compile them in the background, and the table keeps its last frame (or
  // the page its poster) until they are ready. ready() resolves once that first frame is drawn.
  let compiling = null, warmWanted = false, drawnOnce = false;
  const readyWaits = [];
  function warm() { warmWanted = true; }
  // called by frame(): true while the next frame has to wait for its shaders
  function compileFirst() {
    if (compiling || holding) return true;
    if (!warmWanted || !renderer.compileAsync) return false;
    warmWanted = false;
    const mine = compiling = Promise.all([compileNow(scene), compileMirrored(scene)]).then(() => { if (compiling === mine) { compiling = null; requestRender(); } });
    return true;
  }
  function compileNow(what, by) {
    // a shader depends on what it draws into: made for the canvas it would not fit the composer's
    // target, and the first frame would stop to make every one of them again
    if (composer) renderer.setRenderTarget(composer.readBuffer);
    const made = renderer.compileAsync(what, by || camera, what === scene ? null : scene).catch(() => {});
    renderer.setRenderTarget(null);
    // never waits more than a few seconds (a lost context can leave it unfinished)
    return Promise.race([made, new Promise((r) => setTimeout(r, 4000))]);
  }

  // The board's mirror image is drawn without lamps and without haze, so what it shows needs a second set of shaders.
  function compileMirrored(what) {
    if (!reflectOn() || !composer) return null;
    const list = [], fog = scene.fog; mirrorCam.layers.set(REFLECT);
    what.traverse((m) => { if (m.material && m.layers.test(mirrorCam.layers)) list.push(m); });
    scene.fog = null;
    try { return compileNow({ traverse: (f) => list.forEach(f), traverseVisible() {} }, mirrorCam); } finally { scene.fog = fog; }
  }

  // ------------------------------------------------------------------ trays and clock
  // Captured pieces rest on velvet in walnut trays: beside the board on wide screens, in
  // front of each player on tall ones.
  const TABLE_Y = -0.46;
  let trays = null, layoutPortrait = false;
  const trayParts = (() => {
    const wood = new THREE.MeshPhysicalMaterial({ color: '#2a170e', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.14 });
    const pile = K.canvasTex('tray-velvet', 256, 1024, (g, w, h) => {
      g.fillStyle = '#3c0d18'; g.fillRect(0, 0, w, h);
      const R = K.rng(17);
      for (let i = 0; i < 26000; i++) { g.fillStyle = R() > 0.5 ? 'rgba(255,190,200,0.05)' : 'rgba(0,0,0,0.09)'; g.fillRect(R() * w, R() * h, 1, 2); }
      // a soft inner shadow where the velvet meets the rails
      const edge = (x0, y0, x1, y1) => { const grd = g.createLinearGradient(x0, y0, x1, y1); grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, w, h); };
      edge(0, 0, 26, 0); edge(w, 0, w - 26, 0); edge(0, 0, 0, 26); edge(0, h, 0, h - 26);
    });
    const velvet = new THREE.MeshPhysicalMaterial({ map: pile, color: '#ffffff', roughness: 0.9, sheen: 1, sheenRoughness: 0.32, sheenColor: new THREE.Color('#c86478') });
    const frameG = W.slab(W.roundedSquare(1, 0.1), 0, 0.15, 0.025); frameG.scale(0.8, 1, 2.8);
    const bedG = new THREE.PlaneGeometry(1.38, 5.36); bedG.rotateX(-Math.PI / 2); bedG.translate(0, 0.152, 0);
    const rimG = K.merge([-1, 1].map((k) => { const b = new THREE.BoxGeometry(1.5, 0.028, 0.028); b.translate(0, 0.158, k * 2.7); return b; })
      .concat([-1, 1].map((k) => { const b = new THREE.BoxGeometry(0.028, 0.028, 5.4); b.translate(k * 0.72, 0.158, 0); return b; })));
    return { wood, velvet, frameG, bedG, rimG, long: 5.6 };
  })();
  // On wide screens the chess clock stands in the middle of one side, between the two players,
  // as it does at a real board; the tray on that side is cut into two short trays either side of it.
  const clockSign = () => (labelSide === 'black' ? -1 : 1);
  const shortTray = (() => {
    const frameG = W.slab(W.roundedSquare(1, 0.1), 0, 0.15, 0.025); frameG.scale(0.8, 1, 1.1);
    const bedG = new THREE.PlaneGeometry(1.38, 2.0); bedG.rotateX(-Math.PI / 2); bedG.translate(0, 0.152, 0);
    const rimG = K.merge([-1, 1].map((k) => { const b = new THREE.BoxGeometry(1.5, 0.028, 0.028); b.translate(0, 0.158, k * 1.04); return b; })
      .concat([-1, 1].map((k) => { const b = new THREE.BoxGeometry(0.028, 0.028, 2.08); b.translate(k * 0.72, 0.158, 0); return b; })));
    return { frameG, bedG, rimG, long: 2.2 };
  })();
  function placeTrays() {
    if (trays) scene.remove(trays);
    trays = new THREE.Group();
    for (const s of [-1, 1]) {
      const split = !layoutPortrait && s === clockSign();
      for (const z of split ? [-1.85, 1.85] : [0]) {
        const t = new THREE.Group(), P = split ? shortTray : trayParts;
        const frame = new THREE.Mesh(P.frameG, trayParts.wood); frame.castShadow = true; frame.receiveShadow = true;
        const bed = new THREE.Mesh(P.bedG, trayParts.velvet); bed.receiveShadow = true;
        t.add(frame, bed, new THREE.Mesh(P.rimG, K.MAT.gold())); t.userData.long = P.long;
        if (layoutPortrait) { t.rotation.y = Math.PI / 2; t.position.set(0, TABLE_Y, s * 6.3); } else t.position.set(s * 6.1, TABLE_Y, z);
        trays.add(t);
      }
    }
    softGlints(trays);
    scene.add(trays);
    layShade();
    dirtyShadows();
  }
  // a finished room's table shades itself round what stands on it (rooms3d.js)
  function layShade() {
    if (!room || !room.standing) return;
    const on = trays.children.map((t) => ({ x: t.position.x, z: t.position.z, w: 1.6, d: t.userData.long, h: 0.15, turn: t.rotation.y }));
    if (clock && clock.visible) on.push({ x: clock.position.x, z: clock.position.z, w: 1.76, d: 0.56, h: 0.72, turn: clock.rotation.y });
    room.standing(on);
  }
  const TRAY_Y = TABLE_Y + 0.152;
  function gravePos(capturer, i) {
    const col = Math.floor(i / 8), row = i % 8;
    if (layoutPortrait) return capturer > 0 ? [-2.31 + row * 0.66, 5.98 + col * 0.64] : [2.31 - row * 0.66, -5.98 - col * 0.64];
    if (capturer === clockSign()) {
      // the clock's side: three places in each short tray, the near one filled first
      const c = Math.floor(i / 6), r = i % 6, z = [2.62, 1.96, 1.3, -1.3, -1.96, -2.62][r];
      return capturer > 0 ? [5.78 + c * 0.64, z] : [-5.78 - c * 0.64, -z];
    }
    return capturer > 0 ? [5.78 + col * 0.64, 2.31 - row * 0.66] : [-5.78 - col * 0.64, -2.31 + row * 0.66];
  }
  const graveYaw = (capturer) => (layoutPortrait ? (capturer > 0 ? 0 : Math.PI) : capturer > 0 ? -Math.PI / 2 : Math.PI / 2);
  function relayoutGrave() {
    for (const s of graveyard) {
      if (s.cap === undefined) continue;
      const [x, z] = gravePos(s.cap, s.gi); s.x = x; s.z = z; s.yaw = graveYaw(s.cap); placeSprite(s);
    }
  }
  function placeClock() {
    if (!clock) return;
    // in the middle of the side, its long side along the board's edge so each player has a face
    // and a button at their end, turned a little toward the player watching
    const k = clockSign();
    clock.rotation.y = k > 0 ? -Math.PI / 2 + 0.85 : Math.PI / 2 + 0.85;
    clock.position.set(k * 6.1, TABLE_Y, 0);
    clock.scale.setScalar(0.8);
    clock.visible = !!clockState && !layoutPortrait;
    layShade();
    dirtyShadows();
  }
  // Chess clock: a walnut case with two brass-rimmed faces and plungers. A clock skin dresses the
  // whole clock (its case, rims and plungers, and the faces), so two skins never look alike
  // (user, 2026-11-06: "the clock skins have no difference").
  let clock = null, clockState = null, clockSkin = null, clockKey = '';
  const clockCanvas = document.createElement('canvas'); clockCanvas.width = 1024; clockCanvas.height = 384;
  const clockTex = new THREE.CanvasTexture(clockCanvas); clockTex.colorSpace = THREE.SRGBColorSpace;
  function buildClock() {
    const g = new THREE.Group();
    const wood = new THREE.MeshPhysicalMaterial({ color: '#3a1f12', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 0.7), wood); body.position.y = 0.45; body.castShadow = true; body.receiveShadow = true; g.add(body);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.75), new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false }));
    face.position.set(0, 0.47, 0.352); g.add(face);
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 20), K.MAT.brass().clone()); b.position.set(s * 0.6, 0.98, 0); b.castShadow = true; g.add(b);
      b.userData.side = s; g.userData['btn' + s] = b;
      const bez = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.03, 8, 40), K.MAT.gold().clone()); bez.position.set(s * 0.5, 0.47, 0.36); g.add(bez);
      g.userData.metals = (g.userData.metals || []).concat([b.material, bez.material]);
    }
    g.userData.wood = wood;
    g.visible = false;
    return g;
  }
  // the skin's case and metal on the clock itself
  function dressClock() {
    if (!clock || !clockSkin) return;
    if (clockSkin.body) clock.userData.wood.color.set(clockSkin.body);
    if (clockSkin.metal) for (const m of clock.userData.metals) m.color.set(clockSkin.metal);
  }
  // Two faces that never look alike: White's is ivory with dark figures, Black's is ebony with
  // gold ones. The face whose time is running lights up with a gold ring and a glowing dot; the
  // one waiting dims. Each player's face is at their own end of the clock.
  const clockFmt = (ms) => { const s = Math.max(0, ms) / 1000; if (s < 10) return s.toFixed(1); const m = Math.floor(s / 60); return m + ':' + String(Math.floor(s % 60)).padStart(2, '0'); };
  // what the faces show: the clock is painted (and the table drawn) only when this changes
  const clockShows = () => (clockState ? clockFmt(clockState.blackMs) + '|' + clockFmt(clockState.whiteMs) + '|' + clockState.active + '|' + (clockSkin && clockSkin.id) + '|' + (labelSide === 'black') : '');
  function drawClock() {
    if (!clockState) return;
    const fmt = clockFmt, flip = labelSide === 'black';
    const k = clockShows();
    if (k === clockKey) return;
    clockKey = k;
    const g = clockCanvas.getContext('2d');
    const sk = clockSkin || { face: '#f4ead8', ink: '#2a1a10', glow: '#b8862e', accent: '#d2466f' };
    const FACE = { w: { face: sk.face, ink: sk.ink }, b: { face: '#231510', ink: '#f1cf86' } };
    const metal = sk.metal || '#ffd982';
    g.fillStyle = sk.body ? W.shade(sk.body, -0.55) : '#1a0e08'; g.fillRect(0, 0, 1024, 384);
    for (let i = 0; i < 2; i++) {
      const who = (i === 0) !== flip ? 'b' : 'w', f = FACE[who];
      const cx = 256 + i * 512, on = clockState.active === who, idle = clockState.active && !on;
      if (on) { g.fillStyle = 'rgba(255, 214, 130, 0.35)'; g.beginPath(); g.arc(cx, 192, 182, 0, TAU); g.fill(); }
      g.lineWidth = on ? 16 : 8; g.strokeStyle = on ? W.shade(metal, 0.15) : W.shade(metal, -0.45);
      g.beginPath(); g.arc(cx, 192, 160, 0, TAU); g.stroke();
      const grd = g.createRadialGradient(cx, 170, 20, cx, 192, 156);
      grd.addColorStop(0, W.shade(f.face, who === 'b' ? 0.12 : 0)); grd.addColorStop(1, W.shade(f.face, -0.18));
      g.fillStyle = grd; g.beginPath(); g.arc(cx, 192, 152, 0, TAU); g.fill();
      g.globalAlpha = idle ? 0.55 : 1;
      g.fillStyle = f.ink;
      g.font = '600 92px "Cinzel", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(fmt(who === 'b' ? clockState.blackMs : clockState.whiteMs), cx, 196);
      g.globalAlpha = 1;
      if (on) { g.fillStyle = sk.accent; g.beginPath(); g.arc(cx, 292, 12, 0, TAU); g.fill(); }
      if (idle) { g.fillStyle = 'rgba(0, 0, 0, 0.28)'; g.beginPath(); g.arc(cx, 192, 152, 0, TAU); g.fill(); }
    }
    clockTex.needsUpdate = true;
  }
  clock = buildClock(); scene.add(clock); placeClock();

  // ------------------------------------------------------------------ sprites (pieces)
  let sprites = [], graveyard = [], particles = [], arrows = [];
  let highlights = {}, selectedSq = -1, hoverSq = -1, dragging = null, attract = false, captureFxOn = true;
  let fx = { capture: { kind: 'dust', colors: ['#c8a27a', '#8a5a3a'] }, victory: { kind: 'confetti', colors: ['#e3b25a', '#d2466f', '#f4ebe3'] }, trail: null };
  const shadowTex = K.canvasTex('contact', 128, 128, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(0,0,0,0.75)'); grd.addColorStop(0.45, 'rgba(0,0,0,0.42)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
  const contactGeo = new THREE.PlaneGeometry(1, 1); contactGeo.rotateX(-Math.PI / 2);
  const contactMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.8 });
  // A set whose figures are already posed in the model (riders on camels, horses and elephants
  // standing side on) is not turned again: its knights and bishops stand like the other pieces.
  // A set made to be seen from the front (face: 'viewer': the sculpted sets, true 3D figures
  // whose fronts are drawn from their pictures) turns both armies toward whoever is looking, as
  // the set's own reference picture shows them, and turns them again when the board is turned.
  const facesViewer = (id) => !!(P.SETS[id] && P.SETS[id].face === 'viewer');
  const posedSet = (id) => !!(P.SETS[id] && (P.SETS[id].posed || P.SETS[id].face === 'viewer'));
  const stance = (id) => (facesViewer(id) ? 'viewer' : posedSet(id) ? 'posed' : 'turned');
  function baseYaw(piece, sq) {
    if (facesViewer(setId)) return labelSide === 'black' ? Math.PI : 0;
    if (!posedSet(setId)) {
      if (kindOf(piece) === 2) return piece > 0 ? Math.PI - 0.95 : -0.95;   // knights look ahead, turned to show their profile
      if (kindOf(piece) === 3) return piece > 0 ? Math.PI * 0.75 : -Math.PI * 0.25;
    }
    return piece > 0 ? Math.PI : 0;
  }
  function makeSprite(piece, sq) {
    const s = { piece, sq, x: sqX(sq), z: sqZ(sq), y: 0, scale: 1, tilt: 0, bow: 0, yaw: baseYaw(piece, sq), anim: null, lift: 0, glow: 0, obj: null, contact: null };
    rebuildSprite(s);
    return s;
  }
  function rebuildSprite(s) {
    if (s.obj) pieceGroup.remove(s.obj);
    // table pieces use the lighter build, except while an item is shown off close up
    const obj = P.make(setId, TYPE[kindOf(s.piece)], s.piece > 0 ? 'w' : 'b', fullDetail ? 'show' : 'play');
    obj.traverse((m) => { m.layers.enable(REFLECT); });
    s.obj = obj;
    pieceGroup.add(obj);
    if (!s.contact) { s.contact = new THREE.Mesh(contactGeo, contactMat); s.contact.renderOrder = 2; fxGroup.add(s.contact); }
    s.placed = '';
    placeSprite(s);
  }
  function dropSprite(s) { if (s.obj) pieceGroup.remove(s.obj); if (s.contact) fxGroup.remove(s.contact); s.obj = null; s.contact = null; dirtyShadows(); }
  const poseQ = new THREE.Quaternion(), poseV = new THREE.Vector3();
  function placeSprite(s) {
    const o = s.obj;
    if (!o) return;
    const base = s.grave ? TRAY_Y : 0;
    const lift = s.y + s.lift;
    // every sprite is placed on every frame; only a real change redraws the shadows
    const q = s.squash || 0;
    // a pose from the physics (the beaten king's fall): where its base is, and its turn
    const P = s.pose;
    const at = P ? P.p.join(',') + ',' + P.q.join(',') : s.x + ',' + s.z + ',' + (base + lift) + ',' + s.yaw + ',' + s.tilt + ',' + s.bow + ',' + s.scale + ',' + q;
    if (at !== s.placed) { s.placed = at; dirtyShadows(); }
    if (P) {
      // the body's frame starts at the bottom of the mesh, which may sit a hair off zero
      const low = (P.low !== undefined ? P.low : 0);
      poseQ.set(P.q[0], P.q[1], P.q[2], P.q[3]);
      poseV.set(0, -low, 0).applyQuaternion(poseQ);
      o.position.set(P.p[0] + poseV.x, base + P.p[1] + poseV.y, P.p[2] + poseV.z);
      o.quaternion.copy(poseQ);
      o.scale.setScalar(1);
      if (s.contact) s.contact.visible = false;
      return;
    }
    o.position.set(s.x, base + lift + Math.sin(Math.abs(s.tilt)) * 0.3 * s.scale, s.z);
    // bow tips the piece toward the way it faces (capture scenes); tilt tips it sideways
    o.rotation.set(s.bow || 0, s.yaw, s.tilt || 0, 'YXZ');
    // squash flattens a piece (melting, a bounce); below zero it stretches tall
    if (q) o.scale.set(s.scale * (1 + q * 0.6), s.scale * (1 - q), s.scale * (1 + q * 0.6)); else o.scale.setScalar(s.scale);
    if (s.contact) {
      const r = (kindOf(s.piece) === 1 ? 0.62 : 0.78) * s.scale * (1 + lift * 0.8);
      s.contact.scale.set(r, 1, r);
      s.contact.position.set(s.x, base + 0.004, s.z);
      s.contact.visible = !s.tilt && Math.abs(s.bow || 0) < 0.3;
      s.contact.material = contactMat;
    }
  }

  // ------------------------------------------------------------------ highlights and arrows
  const SHAPES = ['fill', 'frame', 'dot', 'ring', 'glow', 'rim'].map((name) => K.canvasTex('hl-' + name, 256, 256, (g, w) => {
    g.clearRect(0, 0, w, w);
    if (name === 'fill') { g.fillStyle = '#fff'; W.roundRect(g, 10, 10, w - 20, w - 20, 26); g.fill(); }
    if (name === 'frame') { g.strokeStyle = '#fff'; g.lineWidth = 14; W.roundRect(g, 14, 14, w - 28, w - 28, 24); g.stroke(); }
    if (name === 'dot') { const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w * 0.17); grd.addColorStop(0, '#fff'); grd.addColorStop(0.7, 'rgba(255,255,255,0.9)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, w, w); }
    if (name === 'ring') { g.strokeStyle = '#fff'; g.lineWidth = 16; g.beginPath(); g.arc(w / 2, w / 2, w * 0.4, 0, TAU); g.stroke(); }
    if (name === 'glow') { const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.5, 'rgba(255,255,255,0.5)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, w, w); }
    if (name === 'rim') { g.strokeStyle = '#fff'; g.lineWidth = 34; W.roundRect(g, 22, 22, w - 44, w - 44, 30); g.stroke(); }
  }));
  const hlGeo = new THREE.PlaneGeometry(1, 1); hlGeo.rotateX(-Math.PI / 2);
  const hlPool = [];
  let hlUsed = 0;
  function hl(sq, color, alpha, shape, scale, glowy, through) {
    let m = hlPool[hlUsed];
    if (!m) { m = new THREE.Mesh(hlGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 3; hlPool.push(m); fxGroup.add(m); }
    hlUsed++;
    m.visible = true;
    m.material.map = SHAPES[shape];
    m.material.color.set(color).multiplyScalar(glowy ? 1.6 : 1);
    m.material.opacity = alpha;
    m.material.blending = glowy ? THREE.AdditiveBlending : THREE.NormalBlending;
    m.material.depthFunc = through ? THREE.GreaterDepth : THREE.LessEqualDepth;   // through: only where something stands before it
    m.scale.set(scale || 1, 1, scale || 1);
    m.position.set(sqX(sq), 0.004 + hlUsed * 0.0002, sqZ(sq));
    m.userData.pulse = shape === 4 ? { base: 0.65, amp: 0.3 } : null;
    m.userData.ripple = null;
    return m;
  }
  // In the Room view a golden pearl lies on every square the piece in hand may go to: from low down the flat dots
  // are slivers, and pieces stand before them. Where one does, the pearl shines through it.
  const pearlGeo = new THREE.BufferGeometry(); pearlGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(32 * 3), 3)); pearlGeo.setDrawRange(0, 0);
  const pearls = [THREE.LessEqualDepth, THREE.GreaterDepth].map((depthFunc, i) => {
    const m = new THREE.Points(pearlGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthFunc, uniforms: { uPx: { value: new THREE.Vector3(500, 11, 20) }, uA: { value: i ? 0.66 : 1 } },
      vertexShader: 'uniform vec3 uPx; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = clamp(0.28 * uPx.x / -p.z, uPx.y, uPx.z); }',
      fragmentShader: `uniform float uA; void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q); if (r > 1.0) discard;
        float b = r / 0.76, h = sqrt(max(0.0, 1.0 - b * b)); vec3 n = vec3(q.x, -q.y, h);
        float up = dot(n, normalize(vec3(-0.25, 0.9, 0.35))) * 0.5 + 0.5;
        vec3 c = mix(vec3(0.06, 0.014, 0.0007), vec3(0.44, 0.165, 0.012), smoothstep(0.12, 0.52, up)); c = mix(c, vec3(0.95, 0.49, 0.10), smoothstep(0.5, 0.9, up));
        c += vec3(1.9, 1.5, 0.85) * smoothstep(0.95, 0.99, dot(n, normalize(vec3(-0.34, 0.5, 0.8)))); c += vec3(0.30, 0.10, 0.01) * smoothstep(0.55, 0.95, b) * smoothstep(0.45, 0.1, up);
        float body = 1.0 - smoothstep(0.92, 1.05, b), rim = 1.0 - smoothstep(0.76, 1.0, r);
        gl_FragColor = vec4(mix(vec3(0.03, 0.01, 0.004), c, body), uA * max(body, rim * 0.72));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
    m.onBeforeRender = (r, sc, c) => { const k = canvas.height / 2, d = r.getPixelRatio(); m.material.uniforms.uPx.value.set(k * c.projectionMatrix.elements[5], 11 * d, 20 * d); };
    m.frustumCulled = false; m.renderOrder = 4; m.visible = false; fxGroup.add(m); return m;
  });
  function lay(squares) {
    const n = Math.min(32, squares.length), at = pearlGeo.attributes.position;
    for (let i = 0; i < n; i++) at.setXYZ(i, sqX(squares[i]), 0.13, sqZ(squares[i]));
    at.needsUpdate = true; pearlGeo.setDrawRange(0, n); for (const m of pearls) m.visible = n > 0;
  }
  // A square the coach points at ("this glowing square is e4"). Light and dark squares on
  // every era board need it to read at a glance, so it never relies on adding light alone
  // (additive gold on a cream square just turns white): a dark rim, a saturated tint and a
  // solid bright frame carry it on light squares, the halo carries it on dark ones, and a
  // ripple keeps drawing the eye while animations are on.
  function spot(sq, color, pulse) {
    hl(sq, '#0b0603', 0.7, 5, 1.04);
    hl(sq, color, 0.62, 0, 0.9);
    const frame = hl(sq, color, 1, 5, 0.94);
    if (!pulse) return;
    hl(sq, color, 0.55, 4, 1.9, true).userData.pulse = { base: 0.45, amp: 0.25 };
    frame.userData.pulse = { base: 0.85, amp: 0.15 };
    hl(sq, color, 0.9, 3, 1, true).userData.ripple = true;
  }
  function drawHighlights() {
    hlUsed = 0;
    const h = highlights;
    if (h.lastFrom >= 0) hl(h.lastFrom, '#f0c26a', 0.22, 0);
    if (h.lastTo >= 0) { hl(h.lastTo, '#f0c26a', 0.28, 0); hl(h.lastTo, '#f6d58a', 0.7, 1); }
    if (h.hintFrom >= 0) spot(h.hintFrom, '#2fd8ff', true);
    if (h.hintTo >= 0) spot(h.hintTo, '#2fd8ff', h.hintFrom < 0 || h.hintFrom === undefined);
    for (const s of h.marks || []) hl(s.sq, s.color || '#3fe0c8', s.alpha || 0.45, s.shape === undefined ? 0 : s.shape);
    for (const s of h.spots || []) spot(s.sq, s.color || '#2fd8ff', s.pulse !== false);
    if (h.check >= 0) hl(h.check, '#ff3b30', 0.95, 4, 1.35, true);
    if (h.selected >= 0) { hl(h.selected, '#e9b65c', 0.32, 0); hl(h.selected, '#ffd27a', 0.9, 1, 1, true); }
    const cursor = dragging && dragging.moved ? dragging.over : hoverSq;
    if (cursor >= 0 && cursor !== h.selected) hl(cursor, '#fff1d6', 0.55, 1);
    // move dots: a soft dark well with a gold glint, readable on light and dark squares
    for (const t of h.targets || []) { hl(t, '#1a0d04', 0.55, 2, 1.1); hl(t, '#ffd27a', 0.9, 2, 0.52, true); }
    for (const t of h.captures || []) { hl(t, '#1a0d04', 0.35, 3, 1.02); hl(t, '#ff8aa0', 0.85, 3, 0.96, true); }
    // in the Room view the marks of the piece in hand shine through the pieces that hide them
    if (cam.tLow > 0.5) {
      if (h.selected >= 0) hl(h.selected, '#ffd27a', 0.5, 1, 1, false, true);
      for (const t of h.captures || []) hl(t, '#ff6f88', 0.6, 3, 0.96, false, true);
    }
    lay(cam.tLow > 0.5 ? h.targets || [] : []);
    for (let i = hlUsed; i < hlPool.length; i++) hlPool[i].visible = false;
  }
  // Move arrows are painted, not built from triangles: one canvas the size of the board, laid on
  // it just above the squares. That gives what flat triangles could not: soft edges, a shaft that
  // swells from tail to head, a knight's path that turns on a curve, a ring round the piece that
  // moves (the shaft starts at its edge, never hidden under the piece), a dark enamel rim so the
  // colour reads on cream and walnut alike, a gloss line and a soft shadow that lifts it off the
  // wood. The coach's colour is a warm amber that sits with gold, ivory and wood; green (right)
  // and red (wrong) keep their meaning in calmer tones.
  const ARROW_TONE = { '#2fd8ff': '#f2a93b', '#3ee07a': '#3fbf6f', '#ff4a40': '#e4524a' };
  const arrowTone = (c) => ARROW_TONE[(c || '#2fd8ff').toLowerCase()] || c;
  const arrowLayer = { mesh: null, size: 0, shownAt: 0 };
  function arrowPath(a) {
    const x0 = sqX(a.from), z0 = sqZ(a.from), x1 = sqX(a.to), z1 = sqZ(a.to);
    const df = Math.abs((a.from & 7) - (a.to & 7)), dr = Math.abs((a.from >> 3) - (a.to >> 3));
    const pts = [];
    if (df * dr === 2) {
      // a knight: the long leg first, then a rounded turn into the short one
      const c = df > dr ? [x1, z0] : [x0, z1], r = 0.42, N = 28;
      const toward = (p, q, d) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + (q[0] - p[0]) * d / l, p[1] + (q[1] - p[1]) * d / l]; };
      const p1 = toward(c, [x0, z0], r), p2 = toward(c, [x1, z1], r);
      pts.push([x0, z0]);
      for (let i = 0; i <= N; i++) { const t = i / N, u = 1 - t; pts.push([u * u * p1[0] + 2 * u * t * c[0] + t * t * p2[0], u * u * p1[1] + 2 * u * t * c[1] + t * t * p2[1]]); }
      pts.push([x1, z1]);
    } else pts.push([x0, z0], [x1, z1]);
    return pts;
  }
  // walks a polyline and returns points every `step`, from distance d0 to (length - d1)
  function resample(pts, d0, d1, step) {
    const seg = []; let L = 0;
    for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(l); L += l; }
    const at = (d) => { let i = 0; while (i < seg.length - 1 && d > seg[i]) { d -= seg[i]; i++; } const t = seg[i] ? Math.min(1, d / seg[i]) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t, (pts[i + 1][0] - pts[i][0]) / (seg[i] || 1), (pts[i + 1][1] - pts[i][1]) / (seg[i] || 1)]; };
    const out = [], end = L - d1, n = Math.max(2, Math.ceil((end - d0) / step));
    for (let i = 0; i <= n; i++) out.push(at(d0 + (end - d0) * i / n));
    return { out, L };
  }
  function paintArrow(g, a, S) {
    const px = S / 8, P = (x, z) => [(x + 4) * px, (z + 4) * px];
    const col = new THREE.Color(arrowTone(a.color)), wk = a.width || 1;
    const hex = (c) => '#' + c.getHexString();
    const deep = hex(col.clone().lerp(new THREE.Color('#1a0d04'), 0.72));
    const lite = hex(col.clone().lerp(new THREE.Color('#fff6e4'), 0.55));
    const body = hex(col), tail = hex(col.clone().lerp(new THREE.Color('#1a0d04'), 0.18));
    const RING = 0.34, w0 = 0.075 * wk, w1 = 0.12 * wk, HL = 0.44 * wk, HW = 0.3 * wk, STOP = 0.12;
    const { out, L } = resample(arrowPath(a), RING + 0.02, STOP + HL * 0.82, 0.04);
    const n = out.length - 1;
    // outline: left edge out, head, right edge back
    const left = [], right = [];
    out.forEach(([x, z, ux, uz], i) => { const t = i / n, w = w0 + (w1 - w0) * t * t * (3 - 2 * t); left.push(P(x - uz * w, z + ux * w)); right.push(P(x + uz * w, z - ux * w)); });
    const [ex, ez, ux, uz] = out[n];
    const tip = P(ex + ux * HL * 0.82 + ux * 0, ez + uz * HL * 0.82);
    const back = 0.1;   // the head's back edge sweeps forward a little: a crisper, less clip-art head
    const hl = P(ex - uz * HW - ux * back * HL, ez + ux * HW - uz * back * HL), hr = P(ex + uz * HW - ux * back * HL, ez - ux * HW - uz * back * HL);
    const outline = () => {
      g.beginPath(); g.moveTo(...left[0]);
      for (const p of left) g.lineTo(...p);
      g.lineTo(...hl); g.lineTo(...tip); g.lineTo(...hr);
      for (let i = right.length - 1; i >= 0; i--) g.lineTo(...right[i]);
      g.closePath();
    };
    const [sx, sz] = P(sqX(a.from), sqZ(a.from));
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    // 1. soft shadow under everything
    g.shadowColor = 'rgba(12,6,2,0.55)'; g.shadowBlur = px * 0.12; g.shadowOffsetY = px * 0.035;
    g.fillStyle = deep; g.strokeStyle = deep;
    outline(); g.lineWidth = px * 0.05; g.fill(); g.stroke();
    g.beginPath(); g.arc(sx, sz, RING * px, 0, TAU); g.lineWidth = px * 0.075; g.stroke();
    g.shadowColor = 'transparent';
    // 2. the ring round the moving piece
    g.beginPath(); g.arc(sx, sz, RING * px, 0, TAU); g.lineWidth = px * 0.038; g.strokeStyle = tail; g.stroke();
    // 3. the body: deeper at the tail, full colour at the head
    const [ax, az] = P(out[0][0], out[0][1]);
    const grad = g.createLinearGradient(ax, az, tip[0], tip[1]);
    grad.addColorStop(0, tail); grad.addColorStop(0.6, body); grad.addColorStop(1, body);
    outline(); g.fillStyle = grad; g.fill();
    // 4. a gloss line down the middle, fading out before the tip
    g.beginPath();
    out.forEach(([x, z], i) => { const p = P(x, z); if (i) g.lineTo(...p); else g.moveTo(...p); });
    g.lineTo(...P(ex + ux * HL * 0.35, ez + uz * HL * 0.35));
    const gl = g.createLinearGradient(ax, az, tip[0], tip[1]);
    gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, lite); gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.strokeStyle = gl; g.globalAlpha = 0.55; g.lineWidth = px * w0 * 0.55; g.stroke();
    g.restore();
    return L;
  }
  // the layer itself, and the arrows painted on it
  function arrowPlane(S) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = S;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const geo = new THREE.PlaneGeometry(8, 8); geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, premultipliedAlpha: false }));
    mesh.position.y = 0.012; mesh.renderOrder = 4;
    return mesh;
  }
  function paintArrows(mesh, list) {
    const tex = mesh.material.map, S = tex.image.width, g = tex.image.getContext('2d');
    g.clearRect(0, 0, S, S);
    for (const a of list) { g.globalAlpha = a.alpha || 0.94; paintArrow(g, a, S); }
    g.globalAlpha = 1;
    tex.needsUpdate = true;
  }
  function drawArrows() {
    const lay = arrowLayer;
    if (!arrows.length) { if (lay.mesh) lay.mesh.visible = false; return; }
    const S = lvl() >= 3 ? 1024 : 2048;
    if (!lay.mesh || lay.size !== S) {
      if (lay.mesh) { fxGroup.remove(lay.mesh); lay.mesh.geometry.dispose(); lay.mesh.material.map.dispose(); lay.mesh.material.dispose(); }
      lay.mesh = arrowPlane(S); lay.size = S;
      fxGroup.add(lay.mesh);
    }
    paintArrows(lay.mesh, arrows);
    lay.mesh.visible = true;
    // a new set of arrows fades in (a quarter second) unless motion is off
    lay.shownAt = reducedMotion() || window.__SHOT ? 0 : performance.now();
    lay.mesh.material.opacity = lay.shownAt ? 0 : 1;
  }

  // ------------------------------------------------------------------ particles
  const MAXP = 1600;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(MAXP * 3), pCol = new Float32Array(MAXP * 4), pSize = new Float32Array(MAXP), pShape = new Float32Array(MAXP);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 4));
  pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute('shape', new THREE.BufferAttribute(pShape, 1));
  const pMat = (additive) => new THREE.ShaderMaterial({
    uniforms: { scale: { value: 600 } },
    vertexShader: `attribute vec4 color; attribute float size; attribute float shape; uniform float scale; varying vec4 vC; varying float vS;
      void main() { vC = color; vS = shape; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec4 vC; varying float vS;
      void main() { vec2 d = gl_PointCoord - 0.5; float a = vS > 0.5 ? step(max(abs(d.x), abs(d.y) * 1.6), 0.45) : smoothstep(0.5, 0.0, length(d)); if (a < 0.01) discard; gl_FragColor = vec4(vC.rgb, vC.a * a); }`,
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false,
  });
  const pAdd = new THREE.Points(pGeo, pMat(true)), pNorm = new THREE.Points(pGeo.clone(), pMat(false));
  pAdd.frustumCulled = false; pNorm.frustumCulled = false; pAdd.renderOrder = 6; pNorm.renderOrder = 5;
  scene.add(pAdd, pNorm);
  const lin = (h) => new THREE.Color(h);
  // opt: { speed } for a ring; { style, size, life } for a trail (see trailOf)
  function spawn(kind, x, y, z, colors, count, opt) {
    if (!animations) return;
    const cols = (colors && colors.length ? colors : ['#ffffff']).map(lin);
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAXP - 2) break;
      const a = kind === 'ring' ? (i / count) * TAU : Math.random() * TAU, sp = Math.random();
      const c = cols[i % cols.length];
      const p = { x, y, z, vx: Math.cos(a) * sp, vy: 0, vz: Math.sin(a) * sp, born: now, life: 700, size: 0.06, color: c, alpha: 1, kind, square: false, add: true, g: 0, drag: 0.9 };
      if (kind === 'dust') { p.vx *= 1.3; p.vz *= 1.3; p.vy = 0.4 + Math.random() * 0.7; p.g = 2.2; p.life = 650; p.size = 0.05 + Math.random() * 0.05; p.add = false; p.alpha = 0.7; }
      else if (kind === 'sparks') { p.vx *= 3.2; p.vz *= 3.2; p.vy = 1.5 + Math.random() * 2.2; p.g = 6; p.life = 560; p.size = 0.035 + Math.random() * 0.03; }
      else if (kind === 'petals') { p.vx *= 1.2; p.vz *= 1.2; p.vy = 1.2 + Math.random() * 1.2; p.g = 1.4; p.life = 1300; p.size = 0.08; p.square = true; p.add = false; p.drag = 0.6; }
      else if (kind === 'ink') { p.vx *= 0.6; p.vz *= 0.6; p.vy = 0.5 + Math.random() * 0.6; p.g = -0.2; p.life = 900; p.size = 0.14 + Math.random() * 0.1; p.add = false; p.alpha = 0.5; p.grow = 1.8; }
      else if (kind === 'frost') { p.vx *= 1.6; p.vz *= 1.6; p.vy = 0.8 + Math.random(); p.g = 1.0; p.life = 900; p.size = 0.045 + Math.random() * 0.03; }
      else if (kind === 'confetti') { p.vx *= 2.5; p.vz *= 2.5; p.vy = 3.5 + Math.random() * 3; p.g = 4.2; p.life = 2800; p.size = 0.08; p.square = true; p.add = false; p.drag = 0.5; p.flutter = Math.random() * 6; }
      else if (kind === 'firework') { const e = Math.random() * Math.PI - Math.PI / 2; p.vx = Math.cos(a) * Math.cos(e) * 3; p.vz = Math.sin(a) * Math.cos(e) * 3; p.vy = Math.sin(e) * 3 + 0.6; p.g = 1.6; p.life = 1600; p.size = 0.06; }
      else if (kind === 'mote') { p.vx = (Math.random() - 0.5) * 0.05; p.vz = (Math.random() - 0.5) * 0.05; p.vy = 0.02 + Math.random() * 0.04; p.g = 0; p.life = 9000 + Math.random() * 6000; p.size = 0.03 + Math.random() * 0.03; p.alpha = 0.3; p.drag = 1; p.born = now - Math.random() * 4000; }
      else if (kind === 'ring') { const v = 3.4 * ((opt && opt.speed) || 1); p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = 0.05; p.g = 0; p.drag = 0.3; p.life = 560; p.size = 0.11; }
      else if (kind === 'aura') { p.vx *= 0.25; p.vz *= 0.25; p.vy = 0.6 + Math.random() * 0.8; p.g = -0.2; p.life = 900; p.size = 0.09 + Math.random() * 0.06; }
      else if (kind === 'trail') trailParticle(p, opt || {});
      particles.push(p);
    }
    requestRender();
  }
  // One particle of a move trail, by the trail's style; o.size and o.life scale it for the
  // piece's level (see trailOf).
  function trailParticle(p, o) {
    const sz = o.size || 1, lf = o.life || 1, r = Math.random();
    p.vx *= 0.25; p.vz *= 0.25; p.vy = 0.12; p.g = 0; p.drag = 0.5; p.alpha = 0.88; p.life = 950 * lf; p.size = (0.1 + r * 0.05) * sz;
    switch (o.style) {
      case 'comet': p.life = 1150 * lf; p.size = (0.13 + r * 0.07) * sz; p.vy = 0.05; break;
      case 'flame': p.vy = 0.7 + r * 0.7; p.g = -0.6; p.life = 800 * lf; p.size = (0.12 + r * 0.06) * sz; p.grow = 1.3; break;
      case 'sparks': p.vx *= 14; p.vz *= 14; p.vy = 0.9 + r * 1.6; p.g = 5.5; p.life = 750 * lf; p.size = (0.045 + r * 0.03) * sz; p.drag = 0.8; break;
      case 'stars': p.vy = 0.08; p.life = 1500 * lf; p.size = (0.07 + r * 0.08) * sz; p.twinkle = 1 + r * 6; p.square = r < 0.35; break;
      case 'bubbles': p.add = false; p.vy = 0.3 + r * 0.3; p.g = -0.25; p.life = 1500 * lf; p.size = (0.08 + r * 0.1) * sz; p.alpha = 0.6; p.grow = 0.5; p.flutter = r * 6; break;
      case 'petals': p.add = false; p.square = true; p.vy = 0.25; p.g = 0.4; p.life = 1700 * lf; p.size = (0.08 + r * 0.04) * sz; p.flutter = r * 6; break;
      case 'frost': p.vx *= 3; p.vz *= 3; p.vy = 0.3 + r * 0.4; p.g = 0.5; p.life = 1100 * lf; p.size = (0.05 + r * 0.05) * sz; p.twinkle = 2 + r * 5; break;
      case 'ribbon': p.vx = p.vz = 0; p.vy = 0; p.life = 700 * lf; p.size = 0.14 * sz; p.alpha = 0.9; break;
      case 'wisp': p.vy = 0.3 + r * 0.25; p.g = -0.12; p.life = 1000 * lf; p.size = (0.075 + r * 0.04) * sz; p.grow = 0.9; p.alpha = 0.36; p.flutter = r * 6; break;
      case 'drip': p.add = false; p.vy = -0.1; p.g = 2.4; p.life = 1100 * lf; p.size = (0.07 + r * 0.05) * sz; p.drag = 0.9; break;
      case 'bolt': p.x += (Math.random() - 0.5) * 0.22 * sz; p.y += (Math.random() - 0.5) * 0.22 * sz; p.z += (Math.random() - 0.5) * 0.22 * sz; p.vx = p.vz = p.vy = 0; p.life = 420 * lf; p.size = (0.08 + r * 0.06) * sz; p.twinkle = 4 + r * 4; break;
      // Season 2 (Nile Nights): river ripples spread flat and slow; scarab jewels hop and glint;
      // stars drift down from above the piece; lotus petals rise and turn outwards
      case 'ripple': p.vx = p.vz = 0; p.vy = -0.02; p.y -= 0.12; p.life = 1300 * lf; p.size = (0.06 + r * 0.03) * sz; p.grow = 2.4; p.alpha = 0.5; break;
      case 'scarab': p.square = true; p.vx *= 5; p.vz *= 5; p.vy = 0.5 + r * 0.5; p.g = 1.8; p.life = 900 * lf; p.size = (0.05 + r * 0.035) * sz; p.twinkle = 3 + r * 4; p.drag = 0.7; break;
      case 'starlit': p.y += 0.3 + r * 0.2; p.vy = -0.18 - r * 0.12; p.life = 1600 * lf; p.size = (0.05 + r * 0.06) * sz; p.twinkle = 2 + r * 5; break;
      case 'lotus': p.add = false; p.square = true; p.vx *= 4; p.vz *= 4; p.vy = 0.45; p.g = -0.05; p.life = 1800 * lf; p.size = (0.07 + r * 0.04) * sz; p.flutter = 2 + r * 6; break;
      default: p.g = 0.25; p.vy = 0.1; break;   // dust
    }
  }
  function stepParticles(now, dt) {
    particles = particles.filter((p) => now - p.born < p.life);
    for (const p of particles) {
      if (now < p.born) continue;
      p.vy -= p.g * dt;
      const d = Math.pow(p.drag, dt * 4);
      p.vx *= d; p.vz *= d;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.flutter) p.x += Math.sin(now / 200 + p.flutter) * dt * 0.4;
      if (p.y < 0.01 && p.kind !== 'mote') { p.y = 0.01; p.vy *= -0.25; p.vx *= 0.6; p.vz *= 0.6; }
    }
    if (motesOn() && particles.filter((p) => p.kind === 'mote').length < 80) {
      const n = 80 - particles.filter((p) => p.kind === 'mote').length;
      for (let i = 0; i < n; i++) spawn('mote', (Math.random() - 0.5) * 14, 0.3 + Math.random() * 6, (Math.random() - 0.5) * 14, ['#ffd8a8'], 1);
    }
  }
  function uploadParticles(now) {
    const A = pAdd.geometry, N = pNorm.geometry;
    const fill = (geo, list) => {
      const pos = geo.attributes.position.array, col = geo.attributes.color.array, size = geo.attributes.size.array, shape = geo.attributes.shape.array;
      let n = 0;
      for (const p of list) {
        if (now < p.born) continue;
        const t = (now - p.born) / p.life, fade = (p.kind === 'mote' ? Math.sin(Math.PI * t) : 1 - t * t) * (p.twinkle ? 0.55 + 0.45 * Math.sin(now / 70 + p.twinkle * 9) : 1);
        pos[n * 3] = p.x; pos[n * 3 + 1] = p.y; pos[n * 3 + 2] = p.z;
        const boost = p.add ? 2.2 : 1;
        col[n * 4] = p.color.r * boost; col[n * 4 + 1] = p.color.g * boost; col[n * 4 + 2] = p.color.b * boost; col[n * 4 + 3] = p.alpha * fade;
        size[n] = p.size * (p.grow ? 1 + t * p.grow : 1); shape[n] = p.square ? 1 : 0;
        n++;
      }
      geo.setDrawRange(0, n);
      ['position', 'color', 'size', 'shape'].forEach((k) => { geo.attributes[k].needsUpdate = true; });
    };
    fill(A, particles.filter((p) => p.add));
    fill(N, particles.filter((p) => !p.add));
  }
  const motesOn = () => hq() && lvl() < 4 && animations && !window.__SHOT;

  // ------------------------------------------------------------------ move trails
  // The equipped trail follows every moving piece, bolder for the grander pieces:
  //   level 1, the king and queen: a long, dense, glowing comet with a bright head;
  //   level 2, rooks, bishops and knights: a strong, full trail;
  //   level 3, pawns: a lighter one, still easy to see.
  // Particles are laid all along the path between two frames, so the trail reads as one
  // unbroken stroke even on a quick move. Each trail item has a style (data.style).
  const TRAIL_LEVEL = { 6: 1, 5: 1, 4: 2, 3: 2, 2: 2, 1: 3 };
  // Subtle, but never hard to see (user, 2026-11-06: the Mint Wisp was "too much"): the stroke is a
  // slim line of light, not a beam, and the three levels differ in length and weight, not glare.
  const TRAIL_K = { 1: { per: 30, size: 2.1, life: 1.7, head: 0.46, land: 28 }, 2: { per: 21, size: 1.6, life: 1.3, head: 0.3, land: 16 }, 3: { per: 13, size: 1.2, life: 1.0, head: 0, land: 9 } };
  // (the kit's own trails, trails3d.js; what follows below is for the website, which has no kit)
  const TRAIL_P = { 1: 1, 2: 0.72, 3: 0.5 };
  function trailOf(s) {
    const tr = fx.trail;
    if (!tr || !animations) { s.tp = s.way = null; return; }
    if (EL) { if (!s.way || s.way.of !== tr) { s.way = EL.trail(tr.style, tr.colors, TRAIL_P[TRAIL_LEVEL[kindOf(s.piece)] || 3]); s.way.of = tr; } s.way.at(s.x, worldY(s), s.z); return; }
    const here = [s.x, worldY(s) + 0.28 * s.scale, s.z], prev = s.tp;
    s.tp = here;
    if (!prev) return;
    const d = Math.hypot(here[0] - prev[0], here[1] - prev[1], here[2] - prev[2]);
    if (d < 0.004) return;
    // every colour of the trail shows: a ribbon runs through them in bands along the path, the
    // other styles mix them
    const cs = tr.colors && tr.colors.length ? tr.colors : ['#ffffff'], run = s.td || 0;
    s.td = run + d;
    const tint = (f) => [cs[tr.style === 'ribbon' ? Math.floor((run + f * d) * 1.6) % cs.length : Math.floor(Math.random() * cs.length)]];
    const k = TRAIL_K[TRAIL_LEVEL[kindOf(s.piece)] || 3], opt = { style: tr.style, size: k.size, life: k.life };
    // a wisp is a thin curl of mist, so it is laid more sparsely than the other styles
    const n = Math.min(48, Math.ceil(d * k.per * (tr.style === 'wisp' ? 0.55 : 1) * (lvl() >= 3 ? 0.5 : lvl() >= 1 ? 0.75 : 1)));
    for (let i = 0; i < n; i++) {
      const f = (i + Math.random()) / n, j = 0.05 * k.size;
      spawn('trail', lerp(prev[0], here[0], f) + (Math.random() - 0.5) * j, lerp(prev[1], here[1], f) + (Math.random() - 0.5) * j, lerp(prev[2], here[2], f) + (Math.random() - 0.5) * j, tint(f), 1, opt);
    }
    // the bright head of a king's or queen's comet
    if (k.head) spawn('trail', here[0], here[1], here[2], [tr.colors[tr.colors.length - 1] || '#ffffff'], 1, { style: 'ribbon', size: k.head / 0.14, life: 0.35 });
  }
  // the trail's flourish as a piece lands
  function trailLand(s) {
    const tr = fx.trail;
    if (!tr || !animations) return;
    if (s.way) { s.way.land(); s.way = null; return; }
    s.tp = null; s.td = 0;
    const k = TRAIL_K[TRAIL_LEVEL[kindOf(s.piece)] || 3];
    spawn('ring', s.x, 0.06, s.z, tr.colors, pn(k.land), { speed: 0.35 + 0.25 * k.size });
    if (k.head) spawn('trail', s.x, 0.5, s.z, tr.colors, pn(k.land), { style: tr.style === 'ribbon' ? 'stars' : tr.style, size: k.size, life: k.life });
  }

  // ------------------------------------------------------------------ element effects
  // Fire, lightning, petals or a stone shatter when a piece is taken, and a fire, lightning,
  // petal or stone storm when a game is won (elements3d.js). The equipped capture and victory
  // effects name their element (data.strike, data.storm); effects without one use the room's
  // own. The website has no elements.
  const filmSun = new THREE.Color(), filmSky = new THREE.Color();
  const EL = typeof ChacklateElements !== 'undefined' ? ChacklateElements(THREE, {
    scene, camera, renderer, level: () => Math.max(lvl(), fxPerf), rich: hq, calm: () => reducedMotion(), wake: () => requestRender(), reflect: REFLECT,
    // where things land: the board, or the table around it
    // the squares, the frame round them, the table
    floorY: (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)); return m < 4.03 ? 0 : m < 5.09 ? 0.062 : TABLE_Y; },
    // the room's light, for smoke and dust: its lamp from above, and what comes from all round
    lights: () => ({ sun: filmSun.copy(key.color).multiplyScalar(key.intensity * 0.42), sky: filmSky.copy(hemi.color).multiplyScalar(0.16 + hemi.intensity * 0.3) }),
  }) : null;
  let elementsOn = true, stormHint = false, fxPerf = 0;
  const element = () => (EL && ChacklateElements.ROOMS[roomId]) || (EL && ChacklateElements.ROOMS.salon);
  // the capture strike to play: the effect's own, else the room's ('none' plays nothing)
  const strikeKind = () => (fx.capture && fx.capture.kind === 'none' ? null : (fx.capture && fx.capture.strike) || element().strike);
  const stormKind = () => (fx.victory && fx.victory.kind === 'none' ? null : (fx.victory && fx.victory.storm) || element().storm);
  const strikeForm = () => (fx.capture && fx.capture.strike && fx.capture.form) || '';
  // for a calmer player (animations on, but less motion asked for): every capture and win in soft light, whatever the effect
  const takenBy = () => { const k = strikeKind(); return k && reducedMotion() ? 'calm' : k; }, wonBy = () => { const k = stormKind(); return k && reducedMotion() ? 'calm' : k; };
  const stormForm = () => (fx.victory && fx.victory.storm && fx.victory.form) || '';
  const stormColors = (own) => (own ? fx.victory.colors : stormKind() === 'petals' ? element().petals : null);
  const strikeColors = (kind) => (fx.capture && fx.capture.strike && fx.capture.colors) || (kind === 'petals' ? element().petals : null);
  // a short jolt of the camera at a hit (on top of any element shake)
  let jolt = 0, joltAt = 0;
  // effects that wait a moment to start (a capture's burst, a win's confetti): forgotten when the
  // board is replaced, a new game starts, the menus take the table or a tap ends the celebration
  const fxTimers = new Set();
  // light and sparks where a pawn has become a queen
  function crowned(s) { const c = ['#ffe28a', '#ffffff']; if (EL && animations) EL.cheer(s.x, 0.9, s.z, { k: 0.55, kind: 'sparks', colors: c }); else spawn('sparks', s.x, 0.6, s.z, c, pn(46)); }
  function later(fn, ms) { const id = setTimeout(() => { fxTimers.delete(id); fn(); }, ms); fxTimers.add(id); }
  function dropLater() { for (const id of fxTimers) clearTimeout(id); fxTimers.clear(); }
  function bump(k) { if (!animations || window.__SHOT || reducedMotion()) return; jolt = Math.max(k, jolt * Math.exp(-(performance.now() - joltAt) / 170)); joltAt = performance.now(); }

  // ------------------------------------------------------------------ effects made ready ahead of time
  // The first capture of a game must run as smoothly as the tenth. So while the table rests, the effects that are
  // equipped are made ready for the set on the board: their films are fetched, the capture, the win and the trail are played
  // through once unseen so that all they draw with exists, every kind of piece is cut into the parts it would break
  // into, and the shaders of it all are compiled in the background and drawn with once, where nobody looks. What is not
  // ready yet when a piece is taken is made then, as the attacker sets off.
  let armed = '', arming = '', armTimer = 0, backstage = null, tiny = null;
  const practised = new Set(), OFF_LAYER = 31, OFF_MIRROR = 30, offEye = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const showsStrikes = () => elementsOn && captureFxOn && animations;
  const armKey = () => [setId, !!P.pending(setId), fullDetail, hq(), lvl() >= 4, !!composer, roomId, !!(room && room.finished), showsStrikes() && takenBy(), strikeForm(), elementsOn && animations && wonBy(), stormForm(), animations && fx.trail && fx.trail.style].join('|');
  const armRest = () => !cine && !mate && !win && !stormWait && !drag && !paused && !glLost && !document.hidden && !compiling && !warmWanted && !holding && !EL.active() && !sprites.some((s) => s.anim);
  function armSoon() {
    if (!EL || attract || armTimer || arming || glLost || (window.__SHOT && !window.__ARM) || armed === armKey()) return;
    armTimer = setTimeout(() => { armTimer = 0; if (!attract && !arming && armed !== armKey()) arm(); }, 700);
  }
  async function arm() {
    const key = arming = armKey(), on = () => key === armKey() && !attract, X = EL.kit, wear = [];
    // gives way to whatever the table is doing; false once there is no point in going on
    const rest = async () => { for (;;) { await breath(); if (!on()) return false; if (armRest()) return true; await new Promise((r) => setTimeout(r, 240)); } };
    try {
      const strike = showsStrikes() ? takenBy() : null, form = strikeForm(), storm = elementsOn && animations ? wonBy() : null, trail = (animations && fx.trail) || null, way = trail && trail.style, w = EL.wants(strike, form);
      for (const f of EL.films(strike, form, storm, way)) X.film(f).want();
      if (!(strike || storm || trail)) { armed = key; return; }
      if (!(await rest())) return;
      const any = sprites.find((s) => s.obj && !s.dead), play = [strike, form, storm, stormForm(), way].join('|'); if (!any) return;
      if (!practised.has(play)) {
        const it = EL.rehearse({ strike, form, storm, stormForm: stormForm(), trail, cheer: fx.victory ? fx.victory.kind : '', obj: any.obj, el: element() });
        for (;;) {
          const t = performance.now(); let r; do r = it.next(); while (!r.done && performance.now() - t < 5);
          if (r.done) { if (!r.value) return; practised.add(play); break; }
          if (!(await rest())) { EL.halt(); return; }
        }
      }
      const compile = (g) => Promise.all([compileNow(g), compileMirrored(g)]);
      await compile(X.group); if (!(await rest())) return;
      // every kind of piece on the board (a captured one wears the effect's skin and breaks, the beaten king wears the win's)
      const kinds = new Map(); for (const s of sprites) if (s.obj && !s.dead && (strike || (storm && kindOf(s.piece) === 6))) { const k = cutKey(s); if (!kinds.has(k)) kinds.set(k, s); }
      for (const [k, s] of kinds) {
        const cut = w.cut && kindOf(s.piece) !== 6;
        if (cut) { X.prepare(k, s.obj); while (X.work(4)) if (!(await rest())) return; }
        if (!s.obj) continue;
        const c = X.costume(s.obj, cut ? k : null, strike === 'weld'); wear.push(c); await compile(c.group);
        if (!(await rest())) return;
      }
      // the films, one at a time, once they have arrived
      for (const f of EL.films(strike, form, storm, way)) { await Promise.race([X.film(f).want(), new Promise((r) => setTimeout(r, 4000))]); if (!(await rest())) return; X.film(f).upload(); }
      await new Promise((done) => { backstage = { wear, done }; requestRender(); });
      armed = key;
    } catch (e) { armed = key; if (window.console) console.warn('effects not made ready', e && e.message); } finally { for (const c of wear) c.end(); arming = ''; if (key !== armKey()) armSoon(); }
  }
  // Draws those pieces and the kit once into a few pixels beside the picture, by a camera that sees nothing else: their shapes
  // and pictures go to the graphics card, and every shader (their shadows' too) has its first use behind it.
  function drawBackstage() {
    const { wear, done } = backstage; backstage = null;
    offEye.position.set(0, 3, 6); offEye.lookAt(0, 0, 0); offEye.updateMatrixWorld();
    const see = (m) => m.layers.enable(OFF_LAYER);
    scene.traverse((o) => { if (o.isLight) see(o); });
    for (const c of wear) { c.group.traverse((m) => { m.layers.set(OFF_LAYER); m.layers.enable(OFF_MIRROR); m.frustumCulled = false; }); scene.add(c.group); }
    const fog = scene.fog, bg = scene.background;
    try {
      if (composer && !tiny) tiny = new THREE.WebGLRenderTarget(4, 4, { type: composer.readBuffer.texture.type });
      EL.kit.parade((g) => {
        g.traverse((m) => { see(m); if (m.layers.isEnabled(REFLECT)) m.layers.enable(OFF_MIRROR); });
        offEye.layers.set(OFF_LAYER); renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(composer ? tiny : null); renderer.render(scene, offEye);
        if (composer && reflectOn()) { scene.fog = scene.background = null; offEye.layers.set(OFF_MIRROR); renderer.render(scene, offEye); }
      });
    } finally { scene.fog = fog; scene.background = bg; renderer.setRenderTarget(null); for (const c of wear) scene.remove(c.group); shadowDirty = true; done(); }
  }

  // ------------------------------------------------------------------ capture scenes
  // A capture is one continuous sequence: the attacker sets off from its own square and the
  // taking happens inside that same movement, never a move and then a separate capture.
  // How grand it is follows the piece taken:
  //   level 1, the queen (4 s): the camera comes close, time slows as the attacker hangs over
  //     her, it lands with a boom and she is lifted on a spiral of the effect, bursts into
  //     light and floats down, small and safe, into the tray;
  //   level 2, a rook, bishop or knight (2 s): a charge that knocks it cartwheeling away, or a
  //     leap and a flip that bounces it up and out, taking turns;
  //   level 3, a pawn (1 s): a quick flick, or a hop that pops it like a bubble, taking turns.
  // These are the scenes of an effect without an element (and of the website): the taken piece
  // tumbles away and lands safely in its tray, and the effect gives the particles and colours.
  // An effect with an element takes the piece itself (TAKES, below). A tap on the table (or Space, Enter or Escape) skips
  // to the end. Scenes move only the two pieces and particles, so they cost no more to draw
  // than an ordinary move; on slow devices the particles are thinned and shadows refresh less.
  const lerp = (a, b, t) => a + (b - a) * t;
  const lerpA = (a, b, t) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * t; };
  const seg = (t, a, b) => clamp01((t - a) / (b - a));
  const bell = (t, a, b) => (t > a && t < b ? Math.sin(Math.PI * seg(t, a, b)) : 0);
  const easeIn = (t) => t * t * t;
  const pn = (n) => Math.max(1, Math.round(n * (lvl() >= 3 ? 0.45 : lvl() >= 1 ? 0.75 : 1)));
  // the level of each piece taken (by kind: 1 pawn ... 5 queen) and its sequences, which take turns
  const LEVEL = { 1: 3, 2: 2, 3: 2, 4: 2, 5: 1 };
  const SEQUENCES = { 1: ['queen'], 2: ['clash', 'vault'], 3: ['flick', 'pop'] };
  const turn = { 1: 0, 2: 0, 3: 0 };
  let cine = null, skipEl = null, skipTimer = 0;

  function once(c, key, at, t, fn) { if (t >= at && !c.fired.has(key)) { c.fired.add(key); fn(); } }
  function puff(c, kind, x, y, z, n) { if (c.kind !== 'none') spawn(kind, x, y, z, c.colors, pn(n)); }
  // a ring of the effect racing out over the board from (x, z)
  function shock(c, x, y, z, n, speed) { if (c.kind !== 'none') spawn('ring', x, y, z, c.colors, pn(n), { speed }); }
  const worldY = (s) => (s.grave ? TRAY_Y : 0) + s.y;
  // the attacker turns to face its run, and back to its resting way at the end
  function face(c, t, t0, t1) { if (t < t1 + 40) c.m.yaw = lerpA(c.mYaw, c.fM, easeOut(seg(t, t0, t1))); }
  function rest(c, t, t0, t1) { if (t >= t0) c.m.yaw = lerpA(c.fM, c.endYaw, easeInOut(seg(t, t0, t1))); }
  // the attacker at fraction f of the way from (ax, az) to (bx, bz), h above the board
  function at(s, ax, az, bx, bz, f, h) { s.x = lerp(ax, bx, f); s.z = lerp(az, bz, f); s.y = h || 0; }
  // the taken piece flies from where it is to its tray: o.arc (height), o.spin (turns about
  // its axis), o.tumble (head over heels turns), o.ease, o.from [x, y, z], o.scale (size it starts at)
  function exit(c, t, t0, t1, o) {
    if (t < t0) return;
    o = o || {};
    const k = seg(t, t0, t1), e = (o.ease || easeInOut)(k), v = c.v;
    const [fx0, fy0, fz0] = o.from || [c.vx, 0, c.vz];
    v.x = lerp(fx0, c.gx, e); v.z = lerp(fz0, c.gz, e);
    const h = lerp(fy0, TRAY_Y, e) + Math.sin(Math.PI * k) * (o.arc === undefined ? 1 : o.arc);
    v.grave = k > 0.5;
    v.y = v.grave ? h - TRAY_Y : h;
    v.scale = lerp(o.scale || 1, 0.72, e);
    v.bow = (o.tumble || 0) * TAU * e; v.tilt = 0;
    v.yaw = lerpA(c.fV, c.gYaw, e) + (o.spin || 0) * TAU * e;
  }
  // the little puff as the taken piece lands in its tray
  function landed(c, t, when) { once(c, 'tray', when, t, () => puff(c, c.kind, c.gx, TRAY_Y + 0.15, c.gz, 12)); }

  const SCENES = {
    // Level 1, the queen. The attacker gathers itself and leaps; time slows as it hangs over her
    // and turns in the air; it lands with a boom, and the queen is lifted, spinning, on a spiral
    // of the effect, bursts into light at the top and floats down to the tray.
    queen: { dur: 4000, impact: 1250, back: 2500, lean: 1, power: 1.5, fateAt: 2300, run(c, t) {
      const m = c.m, v = c.v;
      face(c, t, 0, 300);
      if (t < 260) { at(m, c.sx, c.sz, c.px, c.pz, 0, 0); m.bow = -0.26 * easeOut(seg(t, 0, 260)); }
      else if (t < 700) { const k = seg(t, 260, 700); at(m, c.sx, c.sz, c.px, c.pz, 0.7 * easeOut(k), 1.5 * easeOut(k)); m.bow = -0.26 * (1 - k); }
      else if (t < 1050) {
        // the slow moment: barely moving, turning once in the air above her
        const k = seg(t, 700, 1050);
        at(m, c.sx, c.sz, c.px, c.pz, 0.7 + 0.12 * k, 1.5 + 0.12 * Math.sin(Math.PI * k));
        m.yaw = c.fM + TAU * easeInOut(k); m.bow = 0.3 * Math.sin(Math.PI * k);
        if (Math.random() < 0.8) puff(c, c.kind, m.x, m.y + 0.5, m.z, 2);
      } else if (t < 1250) { const k = seg(t, 1050, 1250); at(m, c.sx, c.sz, c.px, c.pz, 0.82 + 0.18 * easeIn(k), 1.62 * (1 - easeIn(k))); m.bow = 0.2 * k; }
      else if (t < 2700) { at(m, c.px, c.pz, c.px, c.pz, 0, 0.32 * bell(t, 2350, 2700)); m.bow = 0.3 * bell(t, 1250, 1550) - 0.32 * bell(t, 2150, 2750); }
      // she sees it coming: turns, leans back and trembles
      if (t < 1250) {
        v.yaw = lerpA(c.vYaw, c.fV, easeInOut(seg(t, 250, 650)));
        v.bow = -0.24 * seg(t, 650, 1050); v.tilt = 0.07 * Math.sin(t / 24) * seg(t, 700, 1200);
      }
      once(c, 'gather', 700, t, () => shock(c, c.vx, 0.05, c.vz, 30, -0.35));
      once(c, 'boom', 1250, t, () => {
        puff(c, c.kind, c.vx, 0.45, c.vz, 70);
        puff(c, 'sparks', c.vx, 0.6, c.vz, 36);
        shock(c, c.vx, 0.06, c.vz, 56, 1.4);
        bump(0.09);
        // the camera lifts its eyes to follow her up
        if (!attract && !c.restored) { cam.tLookY = 1.15; cam.tZoom = Math.min(cam.tZoom * 1.3, c.saved.zoom); }
      });
      // lifted, spinning faster and faster, on a spiral of the effect
      if (t >= 1250 && t < 2350) {
        const k = seg(t, 1250, 2300);
        Object.assign(v, { x: c.vx, z: c.vz, y: 1.7 * easeOut(k), grave: false, scale: 1, bow: 0, tilt: 0.12 * Math.sin(k * TAU * 2) * (1 - k) });
        v.yaw = c.fV + TAU * 3 * k * k;
        const a = t / 70;
        puff(c, c.kind, c.vx + Math.cos(a) * 0.6, v.y + 0.25, c.vz + Math.sin(a) * 0.6, 2);
        puff(c, c.kind, c.vx - Math.cos(a) * 0.6, v.y + 0.55, c.vz - Math.sin(a) * 0.6, 1);
      }
      once(c, 'flare', 2300, t, () => {
        spawn('firework', c.vx, 2.3, c.vz, c.kind === 'none' ? ['#fff2c8'] : c.colors, pn(70));
        puff(c, c.kind, c.vx, 2.3, c.vz, 40);
        shock(c, c.vx, 2.0, c.vz, 30, 0.8);
        bump(0.03);
      });
      // and floats down, turning slowly, to the tray
      if (t >= 2350) {
        exit(c, t, 2350, 3550, { from: [c.vx, 1.7, c.vz], arc: 0.6, spin: 1 });
        if (t < 3500 && Math.random() < 0.5) puff(c, c.kind, v.x, worldY(v) + 0.5, v.z, 1);
      }
      landed(c, t, 3550);
      if (t >= 2700) { at(m, c.px, c.pz, c.tx, c.tz, easeInOut(seg(t, 2700, 3350)), 0.22 * bell(t, 2700, 3350)); rest(c, t, 2850, 3450); }
    } },
    // Level 2, a charge. The attacker rocks back, rushes in gathering speed (a knight leaps)
    // and knocks the piece off its square; it cartwheels away in a high arc to the tray while
    // the attacker skids to a stop on the square.
    clash: { dur: 2000, impact: 620, back: 1250, lean: 0.55, power: 0.85, run(c, t) {
      const m = c.m, cx = c.vx - c.dx * 0.45, cz = c.vz - c.dz * 0.45;
      face(c, t, 0, 200);
      if (t < 160) { at(m, c.sx, c.sz, cx, cz, 0, 0); m.bow = -0.22 * easeOut(seg(t, 0, 160)); }
      else if (t < 620) { const k = seg(t, 160, 620); at(m, c.sx, c.sz, cx, cz, k * k, Math.sin(Math.PI * k) * (c.knight ? 0.8 : 0.1)); m.bow = c.knight ? -0.3 * Math.sin(Math.PI * k) : 0.28 * k; }
      else { const k = seg(t, 620, 920); at(m, cx, cz, c.tx, c.tz, easeOut(k), 0.12 * bell(t, 620, 900)); m.bow = 0.28 * (1 - k); m.tilt = 0.06 * Math.sin(k * TAU) * (1 - k); }
      rest(c, t, 1150, 1550);
      if (t < 620) { c.v.bow = -0.26 * seg(t, 380, 620); c.v.tilt = 0.06 * Math.sin(t / 20) * seg(t, 380, 620); c.v.yaw = lerpA(c.vYaw, c.fV, easeInOut(seg(t, 100, 420))); }
      once(c, 'hit', 620, t, () => {
        puff(c, c.kind, c.vx, 0.5, c.vz, 42);
        puff(c, 'sparks', c.vx - c.dx * 0.3, 0.7, c.vz - c.dz * 0.3, 22);
        shock(c, c.vx, 0.06, c.vz, 34, 1);
        bump(0.05);
      });
      exit(c, t, 620, 1650, { arc: 1.7, spin: 1, tumble: 2, ease: (k) => 1 - Math.pow(1 - k, 2) });
      if (t > 620 && t < 1500 && Math.random() < 0.6) puff(c, c.kind, c.v.x, worldY(c.v) + 0.4, c.v.z, 1);
      landed(c, t, 1650);
    } },
    // Level 2, a vault. The attacker crouches and springs high, flips over and lands on the
    // square with a thump; the piece there is bounced straight up, spinning, and drops into
    // the tray.
    vault: { dur: 2000, impact: 760, back: 1300, lean: 0.55, power: 0.85, run(c, t) {
      const m = c.m, v = c.v;
      face(c, t, 0, 200);
      if (t < 200) { at(m, c.sx, c.sz, c.tx, c.tz, 0, 0); m.bow = -0.24 * easeOut(seg(t, 0, 200)); }
      else if (t < 820) { const k = seg(t, 200, 820); at(m, c.sx, c.sz, c.tx, c.tz, easeInOut(k), Math.sin(Math.PI * k) * 1.7); m.bow = TAU * easeInOut(seg(t, 300, 780)); }
      else { at(m, c.tx, c.tz, c.tx, c.tz, 0, 0.1 * bell(t, 950, 1150)); m.bow = 0.22 * bell(t, 820, 1060); }
      rest(c, t, 1200, 1600);
      if (t < 760) { v.bow = -0.32 * seg(t, 450, 760); v.yaw = lerpA(c.vYaw, c.fV, easeInOut(seg(t, 150, 500))); }
      once(c, 'hit', 760, t, () => {
        puff(c, c.kind, c.vx, 0.3, c.vz, 46);
        shock(c, c.vx, 0.06, c.vz, 40, 1.15);
        bump(0.06);
      });
      if (t >= 760 && t < 1150) {
        const k = seg(t, 760, 1150);
        Object.assign(v, { x: c.vx, z: c.vz, y: 1.9 * easeOut(k), grave: false, bow: 0.4 * Math.sin(k * Math.PI), tilt: 0 });
        v.yaw = c.fV + TAU * 2 * easeOut(k);
      }
      if (t >= 1150) exit(c, t, 1150, 1750, { from: [c.vx, 1.9, c.vz], arc: 0.45, spin: 1, tumble: 1 });
      if (t > 760 && t < 1650 && Math.random() < 0.6) puff(c, c.kind, v.x, worldY(v) + 0.4, v.z, 1);
      landed(c, t, 1750);
    } },
    // Level 3, a flick. The attacker slides in fast and flicks the pawn away; it spins off in a
    // low arc to the tray.
    flick: { dur: 1000, impact: 330, power: 0.5, run(c, t) {
      const m = c.m, cx = c.vx - c.dx * 0.4, cz = c.vz - c.dz * 0.4;
      face(c, t, 0, 120);
      if (t < 330) { const k = seg(t, 0, 330); at(m, c.sx, c.sz, cx, cz, k * k, c.knight ? Math.sin(Math.PI * k) * 0.6 : 0.05 * Math.abs(Math.sin(Math.PI * k * 2))); m.bow = c.knight ? 0 : 0.2 * k; }
      else { const k = seg(t, 330, 520); at(m, cx, cz, c.tx, c.tz, easeOut(k), 0); m.bow = 0.2 * (1 - k); }
      rest(c, t, 560, 860);
      if (t < 330) c.v.bow = -0.2 * seg(t, 180, 330);
      once(c, 'hit', 330, t, () => { puff(c, c.kind, c.vx, 0.35, c.vz, 20); shock(c, c.vx, 0.05, c.vz, 18, 0.7); bump(0.02); });
      exit(c, t, 330, 880, { arc: 0.75, spin: 1.5, tumble: 1, ease: easeOut });
      landed(c, t, 880);
    } },
    // Level 3, a pop. The attacker hops onto the square; the pawn shrinks with a pop like a
    // bubble and pops up again, small and safe, in the tray.
    pop: { dur: 1000, impact: 400, power: 0.5, run(c, t) {
      const m = c.m, v = c.v;
      face(c, t, 0, 120);
      if (t < 400) { const k = seg(t, 0, 400); at(m, c.sx, c.sz, c.tx, c.tz, easeInOut(k), Math.sin(Math.PI * k) * (c.knight ? 0.8 : 0.5)); }
      else { at(m, c.tx, c.tz, c.tx, c.tz, 0, 0); m.bow = 0.16 * bell(t, 400, 580); }
      rest(c, t, 560, 860);
      if (t < 400) v.bow = -0.22 * seg(t, 220, 400);
      else if (t < 560) { const k = seg(t, 380, 540); Object.assign(v, { x: c.vx, z: c.vz, scale: Math.max(0.03, 1 - easeIn(k)) }); v.yaw = c.fV + TAU * 2 * k; }
      once(c, 'hit', 400, t, () => { puff(c, c.kind, c.vx, 0.4, c.vz, 26); shock(c, c.vx, 0.05, c.vz, 16, 0.6); bump(0.015); });
      once(c, 'pop', 620, t, () => puff(c, c.kind, c.gx, TRAY_Y + 0.35, c.gz, 12));
      if (t >= 560) {
        const k = seg(t, 620, 900), back = k * k * (2.7 * k - 1.7);   // overshoots a little, like a pop
        Object.assign(v, { x: c.gx, z: c.gz, y: 0, grave: true, bow: 0, scale: Math.max(0.03, 0.03 + 0.69 * back), yaw: c.gYaw + TAU * (1 - k) });
      }
    } },
  };

  // ------------------------------------------------------------------ the effect takes the piece
  // With an effect on, the taken piece takes the hit: the attacker strikes it from the near edge of its
  // square, the effect has it there (elements3d.js: it burns to ash, shatters, melts, is drawn down a
  // whirlpool), and only then the attacker steps onto the square, through what is left of it. Then it
  // stands whole again in its tray, put together out of light.
  // impact: the blow; gone: nothing of the piece is left standing; on: the attacker steps onto the
  // square; tray: it comes back in its tray; slow: how long the queen's moment runs in slow motion.
  const TAKES = {
    1: { dur: 4000, impact: 1250, gone: 2700, on: [2660, 3240], tray: [3020, 3820], back: 2560, lean: 1, power: 1.5, slow: 560 },
    2: { dur: 2000, impact: 560, gone: 1260, on: [1090, 1500], tray: [1380, 1900], back: 1320, lean: 0.55, power: 0.85 },
    3: { dur: 1000, impact: 300, gone: 620, on: [570, 800], tray: [640, 960], power: 0.5 },
    // for a calmer player: it glides there, the piece goes in soft light, and it glides onto the square
    calm: { dur: 1500, impact: 420, gone: 1060, on: [760, 1180], tray: [1040, 1460], power: 0.7 },
  };
  function runTake(c, t) {
    const S = c.S, m = c.m, v = c.v, I = S.impact, [o0, o1] = S.on, k = seg(t, 0, I);
    face(c, t, 0, I * 0.45);
    if (S === TAKES.calm) {
      if (t < o0) at(m, c.sx, c.sz, c.px, c.pz, easeInOut(k), 0); else at(m, c.px, c.pz, c.tx, c.tz, easeInOut(seg(t, o0, o1)), 0);
    } else if (t < I) {
      if (c.level === 1) {
        // it gathers itself and leaps, hangs over her while it turns once in the air, and comes down like a hammer
        if (t < 280) { at(m, c.sx, c.sz, c.px, c.pz, 0, 0); m.bow = -0.2 * easeOut(seg(t, 0, 280)); m.squash = 0.1 * easeOut(seg(t, 0, 280)); }
        else if (t < 720) { const q = seg(t, 280, 720); at(m, c.sx, c.sz, c.px, c.pz, 0.74 * easeOut(q), 1.75 * easeOut(q)); m.bow = -0.2 * (1 - q); m.squash = 0.1 * (1 - q) - 0.08 * Math.sin(Math.PI * q); }
        else if (t < 1080) { const q = seg(t, 720, 1080); at(m, c.sx, c.sz, c.px, c.pz, 0.74 + 0.1 * q, 1.75 + 0.1 * Math.sin(Math.PI * q)); m.yaw = c.fM + TAU * easeInOut(q); m.bow = -0.22 * Math.sin(Math.PI * q); }
        else { const q = seg(t, 1080, I); at(m, c.sx, c.sz, c.px, c.pz, 0.84 + 0.16 * easeIn(q), 1.75 * (1 - easeIn(q))); m.bow = 0.34 * q; }
      } else if (c.leap) {
        const w = I * 0.27, q = seg(t, w, I);
        if (t < w) { at(m, c.sx, c.sz, c.px, c.pz, 0, 0); m.bow = -0.2 * easeOut(seg(t, 0, w)); m.squash = 0.1 * easeOut(seg(t, 0, w)); }
        else { at(m, c.sx, c.sz, c.px, c.pz, easeInOut(q), Math.sin(Math.PI * Math.pow(q, 0.82)) * (c.level === 2 ? 1.25 : 0.62)); m.bow = -0.2 + 0.52 * q; m.squash = -0.07 * Math.sin(Math.PI * q); }
      } else {
        const w = I * 0.3, q = seg(t, w, I);
        if (t < w) { const r = easeOut(seg(t, 0, w)); at(m, c.sx, c.sz, c.px, c.pz, -0.1 * r / Math.max(0.5, c.run), 0); m.bow = -0.24 * r; }
        else { at(m, c.sx, c.sz, c.px, c.pz, lerp(-0.1 / Math.max(0.5, c.run), 1, q * q), 0.05 * Math.sin(Math.PI * q)); m.bow = lerp(-0.24, 0.34, q); }
      }
      // it sees it coming: turns to face it, and leans away
      v.yaw = lerpA(c.vYaw, c.fV, easeInOut(seg(t, I * 0.2, I * 0.65))); v.bow = -0.2 * seg(t, I * 0.6, I); v.tilt = (c.level === 1 ? 0.05 : 0.03) * Math.sin(t / 22) * seg(t, I * 0.6, I);
    } else if (t < o0) {
      // the blow stops it dead; it draws back a little, and watches
      const r = easeOut(seg(t, I, I + 260)), b = c.ep ? 0 : 0.2 * r;
      m.x = c.px - c.dx * b; m.z = c.pz - c.dz * b; m.y = 0; m.bow = 0.34 * (1 - r) - 0.06 * Math.sin(Math.PI * seg(t, I, I + 420)); m.squash = 0.12 * bell(t, I - 20, I + 200);
    } else {
      // and steps onto the square, through what is left
      const q = easeInOut(seg(t, o0, o1)), b = c.ep ? 0 : 0.2, x0 = c.px - c.dx * b, z0 = c.pz - c.dz * b;
      at(m, x0, z0, c.tx, c.tz, q, (c.ep ? 0 : c.level === 3 ? 0.1 : 0.14) * bell(t, o0, o1)); m.bow = 0.12 * bell(t, o0, o1); m.squash = 0.06 * bell(t, o1 - 30, o1 + 170);
      if (c.take) c.take.walk(m.x, m.z);
    }
    rest(c, t, o1 - 60, Math.min(S.dur - 20, o1 + 380));
    // the taken piece, as the effect has it
    const E = c.take, P = E.pose;
    if (t < I) { Object.assign(v, { x: c.vx, z: c.vz }); E.run(I - t); }
    else if (t < S.gone) { Object.assign(v, { x: c.vx, z: c.vz, y: P.y, yaw: c.fV + P.yaw, tilt: P.tilt, bow: -0.2 * (1 - seg(t, I, I + 120)) + P.bow, squash: P.squash, scale: 1 }); E.step(seg(t, I, S.gone)); }
    else {
      if (!c.ended) { c.ended = true; E.end(); v.obj.visible = false; if (v.contact) v.contact.visible = false; }
      const q = seg(t, S.tray[0], S.tray[1]);
      Object.assign(v, { x: c.gx, z: c.gz, y: 0.05 * (1 - easeOut(q)), grave: true, scale: 0.72, yaw: c.gYaw, tilt: 0, bow: 0, squash: 0 });
      if (q > 0) { v.obj.visible = true; E.arrive(q); }
    }
    once(c, 'blow', I, t, () => {
      E.hit(); if (S === TAKES.calm) return; bump(0.03 + 0.05 * S.power); if (S.slow) EL.slow(0.32, S.slow); flinch(c);
      // the camera lifts its eyes after what goes up
      if (EL.kit && c.fate === 'fireworks' && c.form !== 'star' && !attract && !c.restored && S.lean) { cam.tLookY = c.level === 1 ? 1.7 : 1.1; cam.tZoom = Math.min(cam.tZoom * 1.35, c.saved.zoom); }
    });
  }
  // the pieces round the blow rock with it
  function flinch(c) {
    if (c.level === 3 || lvl() >= 3) return;
    const now = performance.now();
    for (const s of sprites) { if (s === c.m || s === c.v || s.dead || s.anim || !s.obj) continue; const x = s.x - c.vx, z = s.z - c.vz, d = Math.hypot(x, z); if (d > 2.4 || d < 0.1) continue; s.anim = { type: 'rock', start: now + d * 40, dur: 620, a: (0.1 + 0.05 * (c.level === 1)) * (1 - d / 2.9), dir: (x * Math.cos(s.yaw) - z * Math.sin(s.yaw)) / d, fwd: (x * Math.sin(s.yaw) + z * Math.cos(s.yaw)) / d }; }
  }
  // the pieces near the square, for the broken parts to come to rest against
  const postsNear = (c) => sprites.filter((s) => s !== c.m && s !== c.v && !s.dead && Math.hypot(s.x - c.vx, s.z - c.vz) < 2.6).map((s) => [s.x, s.z, 0.3, 1.1]);
  const cutKey = (s) => setId + ':' + TYPE[kindOf(s.piece)] + (s.piece > 0 ? 'w' : 'b') + (fullDetail ? '+' : '');

  // Castling: the king and the rook turn and bow to each other, the king strides two squares,
  // the rook hops over it into place, and both turn back to face the game with a gold shimmer.
  const CASTLE = { dur: 3000, impact: 2300, back: 2350, run(c, t) {
    const K = c.m, R = c.v;
    const toK = Math.atan2(K.x - R.x, K.z - R.z);
    if (t < 900) {
      K.yaw = lerpA(c.mYaw, c.fM, easeInOut(seg(t, 0, 450)));
      R.yaw = lerpA(c.vYaw, c.fV, easeInOut(seg(t, 0, 450)));
      K.bow = 0.3 * bell(t, 450, 900); R.bow = 0.3 * bell(t, 500, 900);
    }
    if (t >= 900 && t < 2400) {
      const k = seg(t, 900, 1650);
      K.x = lerp(c.sx, c.tx, easeInOut(k)); K.z = lerp(c.sz, c.tz, easeInOut(k));
      K.y = Math.abs(Math.sin(k * Math.PI * 3)) * 0.05;
      K.yaw = c.fM;
      const j = seg(t, 1550, 2300);
      R.x = lerp(c.vx, c.qx, easeInOut(j)); R.z = lerp(c.vz, c.qz, easeInOut(j));
      R.y = Math.sin(Math.PI * j) * 1.25;
      R.bow = j > 0 && j < 1 ? -0.25 * Math.sin(Math.PI * j) : 0;
      R.yaw = j < 0.5 ? c.fV : toK;
    }
    once(c, 'land', 2300, t, () => { puff(c, 'dust', c.qx, 0.05, c.qz, 12); puff(c, 'sparks', (c.tx + c.qx) / 2, 0.9, (c.tz + c.qz) / 2, 30); });
    if (t >= 2300) {
      const e = easeInOut(seg(t, 2350, 2850));
      K.x = c.tx; K.z = c.tz; R.x = c.qx; R.z = c.qz;
      K.yaw = lerpA(c.fM, c.endYaw, e); R.yaw = lerpA(Math.atan2(c.tx - c.qx, c.tz - c.qz), c.rookYaw, e);
      K.y = R.y = 0.16 * bell(t, 2500, 2850);
    }
  } };

  // the sequence for the piece taken: its level's, the two at a level taking turns
  function sceneFor(piece) {
    const level = LEVEL[kindOf(piece)] || 3, list = SEQUENCES[level];
    return list[turn[level]++ % list.length];
  }
  function startCine(name, info, m, v, grave, gYaw, toGrave, done, o) {
    const now = performance.now(), fate = !(o && o.elements === false) && EL && elementsOn && animations && v.obj ? takenBy() : null, level = LEVEL[kindOf(v.piece)] || 3;
    const S = fate ? TAKES[fate === 'calm' ? 'calm' : level] : SCENES[name];
    const sx = m.x, sz = m.z, vx = v.x, vz = v.z;
    const L = Math.hypot(vx - sx, vz - sz) || 1, dx = (vx - sx) / L, dz = (vz - sz) / L;
    const gap = fate ? 0.66 : S.gap || 0.8;
    m.anim = null; v.anim = null; v.dead = true; m.selected = false; m.tp = m.way = null;
    cine = { name, S, start: now, info, m, v, sx, sz, vx, vz, dx, dz, gap, px: vx - dx * gap, pz: vz - dz * gap,
      tx: sqX(info.to), tz: sqZ(info.to), gx: grave[0], gz: grave[1], gYaw,
      mYaw: m.yaw, vYaw: v.yaw, fM: Math.atan2(sqX(info.to) - sx, sqZ(info.to) - sz), fV: Math.atan2(-dx, -dz),
      endYaw: baseYaw(info.promo || m.piece, info.to), knight: kindOf(m.piece) === 2, far: L > 1.6,
      kind: !fx.capture || !fx.capture.kind ? 'dust' : fx.capture.kind === 'nibs' ? 'dust' : fx.capture.kind === 'rocket' ? 'sparks' : fx.capture.kind, colors: (fx.capture && fx.capture.colors) || [],
      fired: new Set(), toGrave, done, onImpact: o && o.onImpact, last: now, fate, level, run: L - gap,
      saved: { yaw: cam.tYaw, pitch: cam.tPitch, zoom: cam.tZoom, lookY: cam.tLookY, lookZ: cam.tLookZ } };
    if (fate) {
      const c = cine; c.form = strikeForm(); c.leap = c.knight || name === 'vault' || name === 'pop';
      // en passant: the pawn goes straight to its square, and the blow falls beside it
      if (Math.hypot(c.tx - vx, c.tz - vz) > 0.1) { const d = Math.hypot(vx - c.tx, vz - c.tz); Object.assign(c, { ep: true, px: c.tx, pz: c.tz, dx: (vx - c.tx) / d, dz: (vz - c.tz) / d }); }
      c.take = EL.take(fate, { obj: v.obj, key: cutKey(v), m, x: vx, z: vz, dx: c.dx, dz: c.dz, P: S.power, L: level, life: S.gone - S.impact - (S.slow || 0) * 0.62, el: element(), form: c.form,
        colors: strikeColors(fate), posts: postsNear(c) });
      if (!c.take) { c.fate = null; c.S = SCENES[name]; }
    }
    if (S.lean) leanIn((sx + vx) / 2 * 0.4 + vx * 0.6, (sz + vz) / 2 * 0.4 + vz * 0.6, S.lean);
    clearTimeout(skipTimer);
    if (!o || o.skipHint !== false) skipTimer = setTimeout(() => showSkip(true), 500);
    requestRender();
  }
  // lean in toward (midX, midZ), turned a little for depth; k from 0 (not at all) to 1 (close)
  function leanIn(midX, midZ, k) {
    if (k === undefined) k = 1;
    if (!attract) {
      // aim a little past the pair: the fitted view sits the board's middle high on the screen
      cam.tPanX = (midX - Math.sin(cam.tYaw) * 1.1) * k; cam.tPanZ = (midZ - Math.cos(cam.tYaw) * 1.1) * k;
      cam.tZoom = Math.max(ZOOM_MIN, cam.tZoom * (1 - 0.5 * k));
      cam.tPitch = Math.max(0.5, cam.tPitch - 0.22 * k);
      cam.tLookY = lerp(cam.tLookY, 0.45, k); cam.tLookZ = 0;
      cam.tYaw += (midX * Math.cos(cam.yaw) >= 0 ? -0.2 : 0.2) * k;
    }
  }
  function startCastle(info, K, R, done, o) {
    const qx = sqX(info.rook[1]), qz = sqZ(info.rook[1]), tx = sqX(info.to), tz = sqZ(info.to);
    K.anim = null; R.anim = null; K.selected = false;
    const dir = Math.sign(R.x - K.x) || 1;
    cine = { name: 'castle', S: CASTLE, castle: true, start: performance.now(), info, m: K, v: R,
      sx: K.x, sz: K.z, vx: R.x, vz: R.z, tx, tz, qx, qz, arrive: 900,
      mYaw: K.yaw, vYaw: R.yaw, fM: Math.atan2(dir, 0), fV: Math.atan2(-dir, 0),
      endYaw: baseYaw(K.piece, info.to), rookYaw: baseYaw(R.piece, info.rook[1]), colors: ['#ffe6a8', '#f6c25a', '#ffffff'],
      fired: new Set(), done, onImpact: o && o.onImpact,
      saved: { yaw: cam.tYaw, pitch: cam.tPitch, zoom: cam.tZoom, lookY: cam.tLookY, lookZ: cam.tLookZ } };
    leanIn((tx + qx) / 2, tz);
    clearTimeout(skipTimer);
    if (!o || o.skipHint !== false) skipTimer = setTimeout(() => showSkip(true), 500);
    requestRender();
  }
  function stepCine(now) {
    const c = cine, t = now - c.start;
    // the scene sets what it needs each frame; leaning and hopping start from upright
    c.m.bow = c.m.tilt = c.v.bow = c.v.tilt = 0; c.m.squash = c.v.squash = 0;
    if (!c.castle) c.v.y = 0;
    if (c.take) runTake(c, t); else c.S.run(c, t);
    if (!c.castle) trailOf(c.m);
    if (c.onImpact) once(c, 'impact', c.S.impact, t, c.onImpact);
    // pull back out once the taken piece heads for the tray
    once(c, 'pullback', c.S.back || c.S.dur - 1300, t, restoreCam);
    if (t >= c.S.dur) endCine(false);
  }
  function restoreCam() {
    const c = cine;
    if (!c || c.restored) return;
    c.restored = true;
    cam.tPanX = 0; cam.tPanZ = 0;
    if (!attract) { cam.tYaw = c.saved.yaw; cam.tPitch = c.saved.pitch; cam.tZoom = c.saved.zoom; cam.tLookY = c.saved.lookY; cam.tLookZ = c.saved.lookZ; }
  }
  // Ends the scene: skipped or finished, the pieces land where the move leaves them.
  // dropped: the board was replaced under it, so nothing is placed and nobody is told.
  function endCine(skipped, dropped) {
    const c = cine;
    if (!c) return;
    if (c.take) { c.take.drop(); EL.slow(1, 0); if (c.v.obj) c.v.obj.visible = true; if (skipped && !dropped) EL.kit.calm(400); }
    restoreCam();
    cine = null;
    clearTimeout(skipTimer); showSkip(false);
    if (dropped) return;
    if (skipped && c.onImpact && !c.fired.has('impact')) c.onImpact();
    const m = c.m, v = c.v;
    if (c.castle) {
      Object.assign(m, { x: c.tx, z: c.tz, y: 0, bow: 0, tilt: 0, yaw: c.endYaw });
      Object.assign(v, { x: c.qx, z: c.qz, y: 0, bow: 0, tilt: 0, yaw: c.rookYaw });
      placeSprite(m); placeSprite(v);
      if (skipped) particles = particles.filter((p) => p.kind === 'mote');
      requestRender();
      if (c.done) c.done();
      return;
    }
    Object.assign(v, { bow: 0, tilt: 0, squash: 0 });
    c.toGrave(v);
    Object.assign(m, { x: c.tx, z: c.tz, y: 0, bow: 0, tilt: 0, squash: 0, scale: 1, yaw: c.endYaw });
    if (c.info.promo) { m.piece = c.info.promo; rebuildSprite(m); if (!skipped) crowned(m); }
    placeSprite(m);
    if (!skipped) trailLand(m); else m.tp = m.way = null;
    if (skipped) particles = particles.filter((p) => p.kind === 'mote');
    requestRender();
    if (c.done) c.done();
  }
  function skipCine() { if (cine) endCine(true); }
  function showSkip(on) {
    if (on && !skipEl) {
      skipEl = document.createElement('button');
      skipEl.type = 'button'; skipEl.className = 'cine-skip'; skipEl.textContent = typeof ChacklateI18n !== 'undefined' ? ChacklateI18n.t('play.skip') : 'Tap to skip';   // the website shares this file, in English
      skipEl.addEventListener('click', (e) => { e.stopPropagation(); if (cine) skipCine(); else calmAll(); showSkip(false); });
      document.body.appendChild(skipEl);
    }
    if (skipEl) skipEl.classList.toggle('on', !!on && (!!cine || celebrating()));
  }
  document.addEventListener('keydown', (e) => {
    if (cine && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); e.stopImmediatePropagation(); skipCine(); }
    else if (e.key === 'Escape' && celebrating()) calmAll();
  }, true);

  // ------------------------------------------------------------------ the beaten king
  // The end of a won game is a show, and the beaten king never just lies down and sleeps. How
  // it ends depends on how it was lost:
  // - checkmate (and the variants' wins): the winning effect strikes him (it sets him alight, turns
  //   him to stone, freezes him); he rocks back on the edge of his base, hangs there, and goes over
  //   with all his weight. The moment his crown meets the board runs in slow motion while the camera
  //   circles him. Then it draws back, low over the board, and the win takes the whole room;
  // - resignation: he turns to face the winner and tips himself over, teetering on the edge of
  //   his base before he goes;
  // - time running out: he spins like a top running down, dizzier and dizzier, and topples.
  // The fall itself is real physics (fall3d.js) on the piece's own shape, so every set falls
  // its own way and nothing sinks into the board: he lands, rocks, knocks his crown on the
  // board, rolls round about his head and settles, with a sound for each knock. Of a few ways
  // he could fall, the one that stays clear of the other pieces and shows best is played. His
  // army faints in a wave from where he lands (and gets back up); the winners jump for joy. Then
  // he gets back up, hops home to his square and bows to the winner: a good game, kid-gentle.
  // A tap skips to the end.
  const FALL = typeof ChacklateFall !== 'undefined' ? ChacklateFall() : null;
  // when the effect strikes him, and the slow motion round the crash (how long, how slow, how much of the fall before it)
  const BLOW = 520, SLOW = { ms: 460, rate: 0.35, lead: 70 };
  // the fall's own time at v ms of the scene's, and back
  const slowed = (a, v) => (v < a.s0 ? v : v < a.s0 + SLOW.ms ? a.s0 + (v - a.s0) * SLOW.rate : v - SLOW.ms * (1 - SLOW.rate));
  const clockOf = (a, v) => (v < a.s0 ? v : v < a.s0 + SLOW.ms * SLOW.rate ? a.s0 + (v - a.s0) / SLOW.rate : v + SLOW.ms * (1 - SLOW.rate));
  let mate = null, stormWait = 0;
  const vcol = () => (fx.victory && fx.victory.kind !== 'none' && fx.victory.colors && fx.victory.colors.length ? fx.victory.colors : ['#ffe6a8', '#f6c25a', '#ffffff']);
  // the piece's body for the physics, from its meshes (once per set and piece)
  const bodies = new Map();
  function bodyOf(s) {
    const key = setId + ':' + s.piece + ':' + (fullDetail ? 'show' : 'play');
    if (bodies.has(key)) return bodies.get(key);
    const v = [];
    const e = new THREE.Vector3();
    s.obj.updateMatrix();
    s.obj.traverse((m) => {
      if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
      // in the piece's own frame: undo the group's place and turn, keep the meshes' own
      m.updateMatrix();
      const pos = m.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 5000));
      for (let i = 0; i < pos.count; i += step) { e.fromBufferAttribute(pos, i).applyMatrix4(m.matrix); v.push(e.x, e.y, e.z); }
    });
    let low = Infinity;
    for (let i = 1; i < v.length; i += 3) low = Math.min(low, v[i]);
    const sh = v.length ? FALL.shape(v) : null;
    if (sh) sh.low = low;
    if (bodies.size > 24) bodies.clear();
    bodies.set(key, sh);
    return sh;
  }
  // which way he falls: a few tries, kept clear of the other pieces and the board's edge, and
  // across the view rather than toward or away from the camera
  function planFall(k, sh, make, o) {
    const others = sprites.filter((s) => s !== k && !s.dead).map((s) => ({ x: s.x, z: s.z, r: 0.36, h: 1.7 }));
    const vx = Math.sin(cam.tYaw), vz = Math.cos(cam.tYaw);
    let best = null;
    const n = lvl() >= 3 ? 5 : 7, a0 = Math.random() * TAU;
    for (let i = 0; i < n; i++) {
      const ang = a0 + (i / n) * TAU, ux = Math.sin(ang), uz = Math.cos(ang);
      const tr = FALL.simulate(sh, make(ux, uz), { maxT: 5 });
      const bad = FALL.clash(sh, tr, others, 4.0) + 1.2 * Math.abs(ux * vx + uz * vz) + (o && o.away ? o.away(ux, uz) : 0);
      if (!best || bad < best.bad) best = { tr, bad, ux, uz };
    }
    return best;
  }
  function startMate(k, w, onHit, o) {
    const now = performance.now(), reason = o && o.reason;
    const style = reason === 'resignation' ? 'resign' : reason === 'timeout' ? 'time' : 'mate';
    const fam = style === 'mate' && EL && elementsOn && animations ? wonBy() : null;
    const face = w ? Math.atan2(w.x - k.x, w.z - k.z) : k.yaw;
    const sh = FALL && k.obj ? bodyOf(k) : null;
    const t0 = style === 'mate' ? BLOW : style === 'resign' ? 650 : 1500;
    // away from the winner
    const far = w ? Math.hypot(k.x - w.x, k.z - w.z) || 1 : 1, dx = w ? (k.x - w.x) / far : 0, dz = w ? (k.z - w.z) / far : 0;
    let plan = null;
    if (sh) {
      const r = () => Math.random();
      // the blow is only just enough: he hangs on the edge of his base before he goes, never toward the winner
      if (style === 'mate') plan = planFall(k, sh, (ux, uz) => FALL.tip(sh, [k.x, 0, k.z], FALL.qyaw(k.yaw), [ux, uz], 1.045 + r() * 0.035), { away: (ux, uz) => Math.max(0, -(ux * dx + uz * dz)) * 1.2 });
      else {
        // a push over the edge of his base: barely enough when he resigns (he teeters), a dizzy
        // stagger when his time ran out; never toward the winner he has just turned to
        const q = FALL.qyaw(style === 'resign' ? face : k.yaw + TAU * 2.5);
        plan = planFall(k, sh, (ux, uz) => FALL.tip(sh, [k.x, 0, k.z], q, [ux, uz], style === 'resign' ? 1.03 + r() * 0.05 : 1.25 + r() * 0.2),
          { away: (ux, uz) => Math.max(0, -(ux * dx + uz * dz)) * 0.8 });
      }
    }
    const tr = plan && plan.tr, crash = t0 + (tr ? tr.firstHit * 1000 : 400);
    const a = { s0: style === 'mate' && tr ? crash - SLOW.lead : Infinity };
    const hit = clockOf(a, crash), rest = tr ? clockOf(a, t0 + tr.dur * 1000) : hit + 300;
    const end = tr ? FALL.last(tr) : null;
    const upAt = rest + 800, bowAt = upAt + 650, dur = bowAt + 1250;
    k.pose = null;
    k.anim = Object.assign(a, { type: 'mate', style, start: now, dur, t0, tr, sh, hit, rest, upAt, bowAt, end, face, turn: style === 'mate' ? bestSide(k, sh, end) : 0, dx, dz, home: [k.x, k.z], yaw0: k.yaw, fired: new Set(), fam, last: now, sound: o && o.sound });
    mate = { k, w, onHit, saved: { yaw: cam.tYaw, pitch: cam.tPitch, zoom: cam.tZoom, lookY: cam.tLookY, lookZ: cam.tLookZ } };
    if (style !== 'mate' && !reducedMotion()) leanIn(k.x, k.z, 0.7);
    if (!fam) spawn('ring', k.x, 0.06, k.z, vcol(), pn(36), { speed: -0.3 });
    clearTimeout(skipTimer); skipTimer = setTimeout(() => showSkip(true), 600);
    return hit;
  }
  // The camera at a checkmate: close to him and low, circling slowly until he has settled. How far round, and which way, is
  // chosen so that as little as possible stands in front of him where he lies; else toward the middle of the board.
  const MATE_PITCH = 0.54;
  function bestSide(k, sh, end) {
    const toMid = k.x * Math.cos(cam.tYaw) - k.z * Math.sin(cam.tYaw) >= 0 ? -1 : 1, rise = Math.tan(MATE_PITCH);
    const top = end && sh ? FALL.rot(FALL.mat(end.q), [0, sh.h, 0]) : [0, 1, 0], foot = end ? end.p : [k.x, 0, k.z];
    const others = sprites.filter((s) => s !== k && !s.dead).map((s) => [s.x, s.z, 0.72 + 0.16 * kindOf(s.piece)]);
    let best = toMid * 0.62, least = Infinity;
    for (const t of [0.62, 0.45, 0.85, 0.25, 1.1]) for (const sd of [toMid, -toMid]) {
      const yaw = cam.tYaw + sd * t, ux = Math.sin(yaw), uz = Math.cos(yaw);
      let bad = Math.abs(t - 0.62) * 0.9 + (sd === toMid ? 0 : 0.35);
      for (let i = 0; i < 5; i++) {
        const u = i / 4, x = foot[0] + top[0] * u, z = foot[2] + top[2] * u, y = Math.max(0.12, foot[1] + top[1] * u);
        for (const [sx, sz, h] of others) { const ax = sx - x, az = sz - z, far = ax * ux + az * uz; if (far > 0.1 && Math.abs(ax * uz - az * ux) < 0.36 && y + far * rise < h) { bad += 0.5; break; } }
      }
      if (bad < least) { least = bad; best = sd * t; }
    }
    return best;
  }
  function mateView(a, ms) {
    const sv = mate.saved, near = easeInOut(seg(ms, 0, a.t0 + 220)), yaw = sv.yaw + a.turn * (0.3 * near + 0.7 * easeInOut(seg(ms, a.t0 * 0.5, a.hit + 700)));
    // it aims a little past him, and follows him down to where he comes to rest
    const f = a.end ? easeInOut(seg(ms, a.t0 + 300, a.hit)) * 0.9 : 0, x = lerp(a.home[0], a.end ? a.end.p[0] : 0, f), z = lerp(a.home[1], a.end ? a.end.p[2] : 0, f);
    cam.tYaw = yaw; cam.tPanX = (x - Math.sin(yaw) * 0.75) * 0.9 * near; cam.tPanZ = (z - Math.cos(yaw) * 0.75) * 0.9 * near;
    cam.tZoom = lerp(sv.zoom, sv.zoom * (portraitNow() ? 0.35 : 0.47), near); cam.tPitch = lerp(sv.pitch, Math.min(sv.pitch, MATE_PITCH), near); cam.tLookY = lerp(sv.lookY, 0.5, near); cam.tLookZ = lerp(sv.lookZ, 0, near);
  }
  // the king's end-of-game pose, at once (a skip, or animations off): home, facing the winner
  function mateHome(k, a) {
    k.anim = null; k.pose = null;
    if (a.skin) { a.skin.off(); a.skin = null; }
    Object.assign(k, { x: a.home[0], z: a.home[1], y: 0, tilt: 0, bow: 0, squash: 0, scale: 1, yaw: a.face });
    placeSprite(k);
  }
  function mateStep(s, a, ms) {
    const fire = (key, when, fn) => { if (ms >= when && !a.fired.has(key)) { a.fired.add(key); fn(); } };
    const lead = mate && mate.k === s && mate.saved && !attract;
    const say = (kind, v, d) => { if (a.sound) try { a.sound(kind, v, d); } catch (e) { /* sound is optional */ } };
    s.bow = 0; s.squash = 0; s.scale = 1;
    if (ms < a.t0) {
      s.pose = null;
      if (a.style === 'mate') {
        // he sees it coming: a shudder, and he shrinks back from the winner
        const r = bell(ms, 60, a.t0), lean = 0.07 * r, c = Math.cos(a.yaw0), n = Math.sin(a.yaw0);
        s.yaw = a.yaw0; s.y = 0; s.bow = lean * (a.dx * n + a.dz * c) + 0.02 * r * Math.sin(ms / 19); s.tilt = -lean * (a.dx * c - a.dz * n) + 0.03 * r * Math.sin(ms / 15);
      } else if (a.style === 'resign') {
        // he turns to face the winner, and sways as he makes up his mind
        const k = seg(ms, 0, a.t0);
        s.yaw = lerpA(a.yaw0, a.face, easeInOut(Math.min(1, k * 1.6)));
        s.y = 0.12 * Math.sin(Math.PI * Math.min(1, k * 1.6));
        s.tilt = 0.05 * Math.sin(k * TAU * 1.5) * k;
      } else {
        // the clock ran out: he spins like a top running down, wobbling wider as he slows
        const k = seg(ms, 0, a.t0);
        s.yaw = a.yaw0 + TAU * 2.5 * (1 - Math.pow(1 - k, 2));
        const wob = 0.03 + 0.12 * k * k;
        s.tilt = wob * Math.sin(ms / 70); s.bow = wob * Math.cos(ms / 70);
        if (Math.random() < 0.3) spawn('aura', s.x + (Math.random() - 0.5) * 0.5, 0.1, s.z + (Math.random() - 0.5) * 0.5, ['#e8eefc', '#9fb6e6'], 1);
      }
    } else if (ms < a.upAt) {
      // the fall, replayed from the physics
      s.tilt = 0; s.y = 0;
      if (a.tr) {
        const p = FALL.pose(a.tr, (slowed(a, ms) - a.t0) / 1000);
        p.low = a.sh.low; s.pose = p; s.x = p.p[0]; s.z = p.p[2];
      }
    } else if (ms < a.bowAt) {
      // he gets back up: rolls upright, hops home to his square, turned to the winner
      const u = easeInOut(seg(ms, a.upAt, a.bowAt - 120));
      if (a.end) {
        const q = FALL.slerp(a.end.q, FALL.qyaw(a.face), u);
        const x = lerp(a.end.p[0], a.home[0], u), z = lerp(a.end.p[2], a.home[1], u);
        const y = Math.max(0, -FALL.lowest(a.sh, q)) + 0.35 * Math.sin(Math.PI * u);
        s.pose = { p: [x, y, z], q, low: a.sh.low }; s.x = x; s.z = z;
      }
      if (ms >= a.bowAt - 120) { s.pose = null; mateHomeSoft(s, a); s.squash = 0.12 * Math.sin(Math.PI * seg(ms, a.bowAt - 120, a.bowAt)); }
    } else {
      // and bows to the winner: a good game
      s.pose = null; mateHomeSoft(s, a);
      const k = seg(ms, a.bowAt, a.dur);
      s.bow = 0.42 * (k < 0.35 ? easeInOut(k / 0.35) : k < 0.62 ? 1 : 1 - easeInOut((k - 0.62) / 0.38));
    }
    if (a.style === 'mate') {
      if (lead && !reducedMotion()) mateView(a, ms);
      // the winning effect strikes him, and has hold of him until his crown meets the board
      fire('blow', a.t0, () => {
        bump(0.05);
        if (!a.fam) { spawn('sparks', s.x, 0.9, s.z, vcol(), pn(40)); return; }
        const own = fx.victory && fx.victory.storm, d = EL.smite(a.fam, { obj: s.obj, x: s.x, z: s.z, H: a.sh ? a.sh.h : 1.7, dx: a.dx, dz: a.dz, colors: stormColors(own), form: stormForm(), el: element() });
        if (d) { a.skin = d.skin; a.most = d.most; }
      });
      if (a.skin) { const off = seg(ms, a.hit + 120, a.hit + 1300); if (off >= 1) { a.skin.off(); a.skin = null; } else a.skin.set(a.most * easeOut(seg(ms, a.t0, a.t0 + 520)) * (1 - off), 0); }
      fire('slow', a.s0, () => { if (EL) EL.slow(SLOW.rate, SLOW.ms); });
    }
    // each knock on the board, heard (by its weight and the part that hits) and seen
    if (a.tr) {
      a.tr.events.forEach((e, i) => fire('ev' + i, clockOf(a, a.t0 + e.t * 1000), () => {
        say(e.kind, e.v);
        if (e.v > 0.35 && ms < a.hit + 1500) { const p = s.pose ? s.pose.p : [s.x, 0, s.z]; spawn('dust', p[0], 0.05, p[2], ['#fff2dc', '#c8a27a'], pn(4 + 10 * e.v)); }
      }));
      a.tr.rolls.forEach((r, i) => fire('roll' + i, clockOf(a, a.t0 + r.t * 1000), () => say('roll', r.v, r.dur)));
    }
    fire('hit', a.hit, () => {
      const x = s.x, z = s.z;
      if (a.style === 'mate') { bump(0.14); crash(s, a); }
      else {
        spawn('ring', x, 0.06, z, vcol(), pn(40), { speed: 1.1 });
        spawn('dust', x, 0.08, z, ['#fff2dc', '#c8a27a'], pn(26));
        bump(0.07);
        // the camera follows him down to where he will come to rest
        if (lead && a.end && !reducedMotion()) { cam.tPanX = lerp(cam.tPanX, a.end.p[0] - Math.sin(cam.tYaw) * 0.8, 0.7); cam.tPanZ = lerp(cam.tPanZ, a.end.p[2] - Math.cos(cam.tYaw) * 0.8, 0.7); }
      }
      if (mate && mate.k === s && mate.onHit) mate.onHit();
    });
    fire('back', a.dur - 300, mateBack);
    fire('up', a.bowAt - 120, () => say('land', 0.45));
  }
  // He comes down along his whole length: dust is thrown up on both sides of him, and the board's own sparkle with it.
  function crash(s, a) {
    const p = s.pose, top = p ? FALL.rot(FALL.mat(p.q), [0, a.sh.h, 0]) : [0, 0, 0];
    if (a.fam && p) {
      const X = EL.kit, L = Math.hypot(top[0], top[2]) || 1, nx = -top[2] / L, nz = top[0] / L, tint = element().dust || '#d6c6ae';
      for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) { const u = (i + 0.5) / 5, v = 1.1 + 0.9 * u; X.play('mist', { x: p.p[0] + top[0] * u + nx * sd * 0.12, y: 0.02, z: p.p[2] + top[2] * u + nz * sd * 0.12, vx: nx * sd * v, vz: nz * sd * v, drag: 2.6, up: 1, s: 0.14, s1: 0.34 + 0.12 * u, life: 1500, f0: 2, fps: 8, a: 0.5, tint, fadeIn: 0.05, fadeOut: 0.7, pull: 0.2 }); }
      X.sparks(46, { x: p.p[0] + top[0] * 0.9, y: 0.06, z: p.p[2] + top[2] * 0.9, r: 0.12, speed: 3.4, low: 0.1, high: 1, life: 0.9, size: 0.02, colors: ['#ffe9b8', '#ffc870', '#ffffff'], gain: 2.2, streak: 0.02 });
      return;
    }
    spawn('ring', s.x, 0.06, s.z, vcol(), pn(70), { speed: 1.8 });
    spawn('dust', s.x, 0.1, s.z, ['#fff2dc', '#c8a27a'], pn(50));
    spawn('sparks', s.x, 0.4, s.z, vcol(), pn(50));
  }
  // home and turned to the winner, keeping whatever bow or squash this frame gives him
  function mateHomeSoft(s, a) { s.x = a.home[0]; s.z = a.home[1]; s.y = 0; s.tilt = 0; s.yaw = a.face; }
  function mateBack() {
    if (!mate || !mate.saved) return;
    const sv = mate.saved;
    mate.saved = null;
    cam.tPanX = 0; cam.tPanZ = 0;
    if (!attract) { cam.tYaw = sv.yaw; cam.tPitch = sv.pitch; cam.tZoom = sv.zoom; cam.tLookY = sv.lookY; cam.tLookZ = sv.lookZ; }
  }
  // the camera is taken over by something else (a new view, a new game): forget the lean
  function dropMate() { if (win || (mate && mate.saved)) { cam.tPanX = 0; cam.tPanZ = 0; } if (mate) mate.saved = null; win = null; }

  // The view of a win: when the king has settled the camera draws back, low over the board, so the whole room is behind it,
  // drifts slowly round while the win plays, and returns to the seat as it ends.
  const WIN = { ms: 9400, move: 1900, back: 1600, pitch: 0.24, lookY: 1.3, zoom: 1.02 };
  let win = null;
  function startWin(wait, side) {
    if (attract || reducedMotion()) return;
    const sv = mate && mate.saved ? mate.saved : { yaw: cam.tYaw, pitch: cam.tPitch, zoom: cam.tZoom, lookY: cam.tLookY, lookZ: cam.tLookZ };
    win = { start: performance.now() + wait, side, saved: sv, from: null };
  }
  function winView(now) {
    const t = now - win.start, v = win, sv = v.saved;
    if (t < 0) return;
    if (!v.from) { v.from = { yaw: cam.tYaw, pitch: cam.tPitch, zoom: cam.tZoom, lookY: cam.tLookY, lookZ: cam.tLookZ, panX: cam.tPanX, panZ: cam.tPanZ }; if (mate) mate.saved = null; }
    if (t >= WIN.ms) { winBack(); return; }
    const u = easeInOut(seg(t, 0, WIN.move)), out = easeInOut(seg(t, WIN.ms - WIN.back, WIN.ms)), f = v.from;
    const aim = { yaw: sv.yaw + v.side * (0.3 - 0.52 * easeInOut(seg(t, 0, WIN.ms - 600))), pitch: Math.min(sv.pitch, WIN.pitch), zoom: WIN.zoom, lookY: portraitNow() ? 3.1 : WIN.lookY, lookZ: 0 };
    for (const k of ['yaw', 'pitch', 'zoom', 'lookY', 'lookZ']) cam['t' + k[0].toUpperCase() + k.slice(1)] = lerp(lerp(f[k], aim[k], u), sv[k], out);
    cam.tPanX = f.panX * (1 - u); cam.tPanZ = f.panZ * (1 - u);
  }
  // back to the seat, now (the camera glides there by itself)
  function winBack() {
    if (!win) return;
    const sv = win.saved; win = null;
    if (mate) mate.saved = null;
    cam.tPanX = 0; cam.tPanZ = 0;
    if (!attract) { cam.tYaw = sv.yaw; cam.tPitch = sv.pitch; cam.tZoom = sv.zoom; cam.tLookY = sv.lookY; cam.tLookZ = sv.lookZ; }
  }
  // The room answers a win: its fires flare up and its stars shine brighter until the win has played.
  let cheerAt = 0, cheered = null;
  function cheerOn(now) { if (room && room.cheer && animations && !reducedMotion()) cheerAt = now; }
  function cheerStep(now) {
    const t = now - cheerAt, k = easeInOut(seg(t, 0, 700)) * (1 - easeInOut(seg(t, 8400, 10000)));
    if (room && room.cheer) { room.cheer(k); cheered = room; }
    if (t > 10000) cheerAt = 0;
  }
  function cheerOff() { if (cheerAt) cheerAt = Math.min(cheerAt, performance.now() - 8400); }
  // the wave through the beaten army, and the winners' jumps for joy
  function mateWave(k, w) {
    if (reducedMotion()) return;
    const now = performance.now();
    // the line the king lies along at rest, foot to crown
    const a = k.anim && k.anim.type === 'mate' ? k.anim : null;
    let near = () => false;
    if (a && a.end && a.sh && FALL) {
      const top = FALL.rot(FALL.mat(a.end.q), [0, a.sh.h, 0]);
      const x0 = a.end.p[0], z0 = a.end.p[2], dx = top[0], dz = top[2], L2 = dx * dx + dz * dz || 1;
      near = (s) => {
        const u = Math.max(0, Math.min(1, ((s.x - x0) * dx + (s.z - z0) * dz) / L2));
        return Math.hypot(s.x - x0 - dx * u, s.z - z0 - dz * u) < 1.45;
      };
    }
    for (const s of sprites) {
      if (s === k || s.dead) continue;
      if (Math.sign(s.piece) === Math.sign(k.piece)) {
        // a piece next to where the king comes to rest only flinches: fainting, it would lie
        // across him
        if (near(s)) { s.anim = { type: 'hop', start: now + 80, dur: 420 }; continue; }
        // the beaten army faints, in a wave out from the king, and gets back up
        s.anim = { type: 'faint', start: now + Math.hypot(s.x - k.x, s.z - k.z) * 70, dur: 2300, dir: (s.x - k.x) * Math.cos(s.yaw) - (s.z - k.z) * Math.sin(s.yaw) >= 0 ? -1 : 1 };
      } else {
        const d = w ? Math.hypot(s.x - w.x, s.z - w.z) : 0, big = kindOf(s.piece) >= 5;
        s.anim = { type: 'cheer', start: now + 250 + d * 60, dur: big ? 800 : 650, yaw0: s.yaw, big };
      }
    }
  }
  // true while the end of a game is still being celebrated (the result card waits for it)
  const celebrating = () => !!(mate && mate.k.anim && mate.k.anim.type === 'mate') || !!stormWait || !!win || !!(EL && EL.storming());
  // a tap: the king lands at once, the waves stop, and any storm calms
  function calmAll() {
    if (mate) {
      const k = mate.k;
      if (k.anim && k.anim.type === 'mate') mateHome(k, k.anim);
      for (const s of sprites) if (s.anim && (s.anim.type === 'faint' || s.anim.type === 'cheer')) { s.anim = null; s.y = 0; s.tilt = 0; s.bow = 0; placeSprite(s); }
      mateBack();
      mate = null;
    }
    winBack(); cheerOff();
    stormWait = 0;
    dropLater();
    if (EL) EL.calm();
    requestRender();
  }

  // ------------------------------------------------------------------ camera
  // The camera orbits the table. Its distance is fitted so the board, and the tallest pieces
  // on the far rank, fill the free part of the screen (what the HUD leaves, as insets in CSS
  // px), and the view is offset so the board sits in the middle of that space. On tall phone
  // screens the lens widens rather than backing the camera out of the room.
  // panX/panZ slide the whole view across the table; only capture scenes use them.
  // fov is the narrowest lens the fit may use and turn the side of the table the board is fitted
  // from: only a showcase framed by the page changes them (frameShow).
  // low (0 to 1) is the Room view: the eye close above the table behind the player's own pieces, the board
  // in the lower part of the free space and the place the table stands in above it.
  const LENS = 34, // [on a wide screen, on a tall one], lower still where a landmark stands far off; air: how much of the free
    // space's height is kept for the place
    ROOM_VIEW = { room: [{ pitch: 0.34, lookY: 0.9, air: 0.33, fov: 46 }, { pitch: 0.46, lookY: 0.7, air: 0.34, fov: 54 }], vista: [{ pitch: 0.29, lookY: 1, air: 0.35, fov: 50 }, { pitch: 0.4, lookY: 0.8, air: 0.36, fov: 58 }] },
    roomSeat = () => ROOM_VIEW[room && room.vista ? 'vista' : 'room'][portraitNow() ? 1 : 0];
  if (window.__SHOT) window.__roomView = ROOM_VIEW;   // (tried out by the screenshot tooling)
  const cam = { yaw: 0, pitch: 0.8, zoom: 1, lookY: 0, lookZ: 0, panX: 0, panZ: 0, tYaw: 0, tPitch: 0.8, tZoom: 1, tLookY: 0, tLookZ: 0, tPanX: 0, tPanZ: 0, fov: LENS, tFov: LENS, turn: 0, tTurn: 0, low: 0, tLow: 0, intro: null, free: 0,
    ins: { top: 0, right: 0, bottom: 0, left: 0 }, tIns: { top: 0, right: 0, bottom: 0, left: 0 } };
  if (window.__SHOT) { window.__cam = cam; window.__scene = scene; window.__effects = EL; window.__suites = W.SUITES; window.__cardView = () => { trays.visible = false; if (room.standing) room.standing([]); return cardView(room); }; }   // screenshot tooling reads the camera and scene
  const FIT = [], FIT_TALL = [];
  for (const x of [-5.05, 5.05]) for (const z of [-5.05, 5.05]) FIT.push([x, 0.06, z], [x, -0.46, z]);
  for (const z of [-3.5, 3.5]) FIT.push([-0.5, 1.62, z], [0.5, 1.62, z], [-3.5, 0.97, z], [3.5, 0.97, z]);
  // on tall screens the capture trays in front of each player belong in the frame too
  FIT_TALL.push(...FIT);
  for (const x of [-2.75, 2.75]) for (const z of [-7.0, 7.0]) FIT_TALL.push([x, -0.3, z]);
  const fitCam = new THREE.PerspectiveCamera(), fitV = new THREE.Vector3(), fitCache = new Map();
  const ROWS = 4.4;   // half the depth of the eight rows, and a little
  function extent(pitch, d, lookY, turn, low, roomy) {
    const c = Math.cos(turn), s = Math.sin(turn), tray = 1 - 0.28 * (low || 0);   // (from low down the trays need not be in the picture)
    fitCam.position.set(0, Math.sin(pitch) * d + lookY, Math.cos(pitch) * d);
    fitCam.lookAt(0, lookY, 0); fitCam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (const p of layoutPortrait ? FIT_TALL : FIT) {
      let z = Math.abs(p[2]) > 6 ? p[2] * tray : p[2]; if (roomy < 1 && Math.abs(z) > ROWS) z = Math.sign(z) * (ROWS + (Math.abs(z) - ROWS) * roomy);
      fitV.set(p[0] * c - z * s, p[1], p[0] * s + z * c).project(fitCam);
      if (fitV.x < x0) x0 = fitV.x; if (fitV.x > x1) x1 = fitV.x; if (fitV.y < y0) y0 = fitV.y; if (fitV.y > y1) y1 = fitV.y;
    }
    return [x0, x1, y0, y1];
  }
  function fitView(pitch, lookY, ins, W, H, lens, turn, low) {
    const k = [Math.round((low || 0) * 50), layoutPortrait, Math.round(lens * 10), Math.round(turn * 200), Math.round(pitch * 500), Math.round(lookY * 100), Math.round(ins.top), Math.round(ins.right), Math.round(ins.bottom), Math.round(ins.left), W, H].join();
    let f = fitCache.get(k);
    if (f) return f;
    const fw = Math.max(60, W - ins.left - ins.right), fh = Math.max(60, H - ins.top - ins.bottom);
    const m = Math.min(fw, fh) * 0.03;
    const ax = (fw / 2 - m) / (W / 2), ay = (fh / 2 - m) / (H / 2);
    // On a phone with the move list open there is no room for the trays as well: they, and then the board's frame,
    // may slip under the bars, so that the squares stay large enough for a fingertip (roomy 1: all of it is shown)
    const px = Math.min(fw / 10.7, 0.94 * fh / (14 * Math.sin(pitch) + 1.6 * Math.cos(pitch))), q = clamp01((px - 24) / 8), roomy = layoutPortrait ? q * q * (3 - 2 * q) : 1;
    fitCam.aspect = W / H;
    let fov = lens, dist = 0;
    for (;;) {
      fitCam.fov = fov; fitCam.updateProjectionMatrix();
      let lo = 3, hi = 90;
      for (let i = 0; i < 22; i++) {
        const mid = (lo + hi) / 2, e = extent(pitch, mid, lookY, turn, low, roomy);
        if (e[1] - e[0] <= 2 * ax && e[3] - e[2] <= 2 * ay) hi = mid; else lo = mid;
      }
      dist = hi;
      // steep views may rise above the ceiling (it is only drawn from below); low ones stay inside
      if (dist <= (pitch > 0.9 ? 23 : 16) || fov >= 70) break;
      fov += 4;
    }
    const e = extent(pitch, dist, lookY, turn, low, roomy);
    const fcx = ((ins.left + fw / 2) / W) * 2 - 1, fcy = 1 - ((ins.top + fh / 2) / H) * 2;
    f = { dist, fov, roomy, ox: (e[0] + e[1]) / 2 - fcx, oy: (e[2] + e[3]) / 2 - fcy };
    if (fitCache.size > 500) fitCache.clear();
    fitCache.set(k, f);
    return f;
  }
  // A showcase framed by the page (setAttract's third argument, in CSS px) stands still instead of circling
  // the table: the board fills the window the insets leave, the horizon lies `horizon` from the top and what
  // stands far off at the bearing `at` (0: straight ahead of White) stands `aim` from the left; without `aim`,
  // behind the board. `lens` is the narrowest lens to use: a wider one shows more of the place.
  // The eye is level, so towers and pillars stand upright. It sways a little about that place.
  let show = null, showT = 0;
  const EYE = 0.04, SWAY = 0.045, SWAY_S = 24;   // rad down from level; rad to either side, s there and back
  function frameShow() {
    const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1, lens = show.lens || LENS;
    let turn = 0, lookY = 2;
    for (let n = 0; n < 5; n++) {
      let lo = 0.2, hi = 12, f = null, tan = 1;
      for (let i = 0; i < 16; i++) {
        lookY = (lo + hi) / 2; f = fitView(EYE, lookY, cam.tIns, W, H, lens, turn); tan = Math.tan(f.fov * Math.PI / 360);
        // the higher the eye, the higher the horizon lies above the board
        if (H / 2 * (1 - Math.tan(EYE) / tan + f.oy) > show.horizon) lo = lookY; else hi = lookY;
      }
      if (show.aim === undefined) break;
      turn = Math.atan((show.aim / W * 2 - 1 + f.ox) * tan * W / H * Math.cos(EYE)) - (show.at || 0);
    }
    return { pitch: EYE, lookY, fov: lens, turn };
  }
  let viewOx = 0, viewOy = 0;   // the view offset last set, in px, so a glide can blend it
  function applyCamera() {
    if (fly.on) flyCamera(); else orbitCamera();
    if (fly.glide) blendGlide();
    if (EL && !fly.on && !reducedMotion()) { const k = EL.shake(); camera.position.x += k.x; camera.position.y += k.y; camera.position.z += k.z; }
    if (jolt && !fly.on) {
      const k = jolt * Math.exp(-(performance.now() - joltAt) / 170) * Math.cos((performance.now() - joltAt) / 22);
      if (Math.abs(k) < 0.001 && performance.now() - joltAt > 200) jolt = 0;
      else { camera.position.y += k; camera.position.x += k * 0.5; }
    }
    placeChandelier();
    calmRim(camera.position, rim);
  }
  // Dragging the seat's view down below LOOK_UP lifts the eyes from the board to the place
  // around it: the point the camera looks at rises and the view stops being fitted round the
  // board, until at the lowest pitch it looks straight out at the horizon, as the opening
  // shot does. Zooming out past 1 backs the camera away from the table, up to the walls.
  const LOOK_UP = 0.34, PITCH_MIN = 0.02, ZOOM_MAX = 2.3;
  const lookUpOf = (pitch) => { const u = clamp01((LOOK_UP - pitch) / (LOOK_UP - PITCH_MIN)); return u * u * (3 - 2 * u); };
  const lookUpNow = () => (cam.intro || attract ? 0 : lookUpOf(cam.pitch));
  const orbitV = new THREE.Vector3(), SEAT_TOP = 15.5, NEAR = camera.near, HOME_CLEAR = 12.5;
  function orbitCamera() {
    const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1;
    const up = lookUpNow();
    const lookY = cam.lookY + up * (room && room.vista ? 6.5 : 3.6);
    const free = Math.max(cam.free, up);
    // the Room view leaves the upper part of the free space to the place (tipped up toward the board, it is the seat again)
    const low = cam.low * (1 - clamp01((cam.pitch - 0.62) / 0.3)), ins = low > 0.001 ? Object.assign({}, cam.ins, { top: cam.ins.top + low * roomSeat().air * Math.max(60, H - cam.ins.top - cam.ins.bottom) }) : cam.ins;
    const f = fitView(cam.pitch, cam.lookY, ins, W, H, cam.fov, cam.turn, low);
    const d = f.dist * cam.zoom, cp = Math.cos(cam.pitch);
    // lookZ slides the point the camera turns around toward the near side of the table
    const tx = Math.sin(cam.yaw) * cam.lookZ + cam.panX, tz = Math.cos(cam.yaw) * cam.lookZ + cam.panZ;
    camera.position.set(tx + Math.sin(cam.yaw) * cp * d, Math.sin(cam.pitch) * d + lookY, tz + Math.cos(cam.yaw) * cp * d);
    // indoors the camera stays inside the walls and under the ceiling, however far it backs off.
    // A finished room's own bounds are the free camera's and may end lower, clear of lamps and
    // beams; the seat keeps its height there too, or a phone cuts off the board's outer files
    let wide = 1;
    if (room && room.bounds && !room.outdoor && !attract) {
      const b = room.bounds, lim = b.r + 2.4, top = Math.max(b.y1, SEAT_TOP);
      const allowed = (dist) => {   // the share of that distance the walls and the ceiling leave
        const dx = Math.sin(cam.yaw) * cp * dist, dy = Math.sin(cam.pitch) * dist, dz = Math.cos(cam.yaw) * cp * dist; let k = 1;
        if (Math.hypot(tx + dx, tz + dz) > lim) { const a = dx * dx + dz * dz, bb = 2 * (tx * dx + tz * dz), c = tx * tx + tz * tz - lim * lim; k = Math.min(k, (-bb + Math.sqrt(Math.max(0, bb * bb - 4 * a * c))) / (2 * a)); }
        if (lookY + dy > top && dy > 0) k = Math.min(k, (top - lookY) / dy);
        return Math.max(0.1, k);
      };
      const k = allowed(d), k1 = cam.zoom === 1 ? k : allowed(f.dist);
      if (k < 1) camera.position.lerpVectors(orbitV.set(tx, lookY, tz), camera.position, k);
      // Where the ceiling holds the eye too near the board for its rows to clear the bars, a wider lens makes up for
      // it (never to squares under 34 px). On a phone held upright only while the move list is open: otherwise
      // the board there is as wide as the screen, which is best for fingers.
      if (k1 < 1) wide = layoutPortrait ? Math.pow(1 / k1, 1 - f.roomy) : Math.max(1, Math.min(1 / k1, H / 2 / Math.tan(f.fov * Math.PI / 360) / (k1 * f.dist) / 34));
    }
    // On a phone Home backs off to where the coded rooms' pillars, chairs and window frames stand:
    // whatever is further out than HOME_CLEAR on the camera's side is cut away from before the lens.
    // (A finished room names the things that step aside itself: `aside` in rooms3d.js.)
    camera.near = attract && !(room && room.finished) ? Math.max(NEAR, Math.hypot(camera.position.x, camera.position.z) - HOME_CLEAR) : NEAR;
    camera.lookAt(tx, lookY, tz);
    camera.fov = wide > 1 ? Math.atan(Math.tan(f.fov * Math.PI / 360) * wide) * 360 / Math.PI : f.fov; camera.aspect = W / H;
    // the board is normally shifted into the space the menus leave; the opening shot of a
    // landmark looks straight out instead (cam.free 1), easing back as it sweeps in
    const fit = 1 - free;
    viewOx = (f.ox * W) / 2 * fit; viewOy = (-f.oy * H) / 2 * fit;
    camera.setViewOffset(W, H, viewOx, viewOy, W, H);
    camera.updateProjectionMatrix();
  }
  function placeChandelier() {
    // what hangs over the table steps aside when it would come between the camera and the board, and when
    // the free camera comes up close to it. hangs: from how low to how high it is, and how far out it reaches
    if (!room || !room.chandelier) return;
    const c = camera.position, [y0, y1, wide] = room.hangs || [room.chandelierY - 0.9, room.chandelierY + 1, room.chandelierR || 3], high = !!room.hangsHigh;
    let hide = false;
    if (fly.on || fly.glide) hide = Math.hypot(c.x, c.z) < wide + 0.6 && c.y > y0 - (high ? 0.6 : 2.3);
    else if (!high && (cam.free > 0.15 || lookUpNow() > 0.15)) hide = true;   // out of the way of the opening view
    else if (!high && attract && layoutPortrait) hide = true;   // it would hang right behind the title of the home screen
    else if (c.y > y0) {
      for (const [x, z] of [[0, 0], [4, 4], [-4, 4], [4, -4], [-4, -4], [0, 6.6], [0, -6.6], [2.7, 6.6], [-2.7, -6.6]]) {
        for (const h of [y0, y0 + 1.9, (y0 + y1) / 2, Math.min(y1, c.y)]) {
          if (h > c.y) continue;
          const t = (c.y - h) / c.y, px = c.x + (x - c.x) * t, pz = c.z + (z - c.z) * t;
          if (px * px + pz * pz < wide * wide) { hide = true; break; }
        }
        if (hide) break;
      }
    }
    if (room.chandelier.visible === hide) { room.chandelier.visible = !hide; dirtyShadows(); }
  }
  const portraitNow = () => (canvas.clientWidth || 1) / (canvas.clientHeight || 1) < 0.8;

  // ------------------------------------------------------------------ opening shot
  // At the start of a game the camera tours the place like the opening of a film: it looks
  // out at the landmark (or the room's far wall), holds, sweeps once round the table low and
  // looking out, so every side of the place is seen, then comes down into the player's seat.
  // A tap, a key or any camera change skips straight to the seat. Each key is
  // [yaw (turns from the start), pitch, zoom, lookY, free] and the keys are evenly spaced.
  const INTRO_DUR = 6400;
  function introKeys(fYaw, endYaw, outdoor, vista) {
    const turn = endYaw - fYaw, up = vista ? 7 : 3.6, z = outdoor ? 1.3 : vista ? 1.0 : 0.95;
    return [
      [fYaw, 0.02, z, up, 1],
      [fYaw + 0.05 * turn, 0.03, z, up, 1],   // a moment on the view straight ahead
      [fYaw + 0.3 * turn, 0.06, z * 1.02, up * 0.92, 1],
      [fYaw + 0.55 * turn, 0.1, z * 1.04, up * 0.82, 1],
      [fYaw + 0.8 * turn, 0.22, z * 1.06, up * 0.55, 0.7],
      [endYaw, cam.tPitch, cam.tZoom, cam.tLookY, 0],
    ];
  }
  // Catmull-Rom through the keys, so the move never jerks at one of them
  function introAt(keys, t) {
    const n = keys.length - 1, f = t * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
    const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n, i + 2)];
    return k1.map((_, c) => {
      const p0 = k0[c], p1 = k1[c], p2 = k2[c], p3 = k3[c];
      return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
    });
  }
  function stepIntro(now) {
    const it = cam.intro, t = clamp01((now - it.start) / it.dur);
    if (it.keys) {
      // gentle at both ends, an even glide in between
      const a = 0.14, b = 0.22, v = 1 / (1 - a / 2 - b / 2);
      const e = t < a ? (v * t * t) / (2 * a) : t > 1 - b ? 1 - (v * (1 - t) * (1 - t)) / (2 * b) : v * (a / 2 + t - a);
      const [yaw, pitch, zoom, lookY, free] = introAt(it.keys, clamp01(e));
      cam.yaw = yaw; cam.pitch = pitch; cam.zoom = zoom; cam.lookY = lookY; cam.free = clamp01(free);
    } else {
      const e = easeInOut(t);
      cam.yaw = it.fYaw + (cam.tYaw - it.fYaw) * e;
      cam.pitch = it.fPitch + (cam.tPitch - it.fPitch) * e;
      cam.zoom = it.fZoom + (cam.tZoom - it.fZoom) * e;
    }
    if (t >= 1) endIntro();
  }
  // finishes the opening shot (skip: jumps to the seat) and tells whoever waits on it
  let introDone = null;
  function endIntro(skip) {
    if (cam.intro && skip) { cam.yaw = cam.tYaw; cam.pitch = cam.tPitch; cam.zoom = cam.tZoom; cam.lookY = cam.tLookY; }
    cam.intro = null; cam.free = 0;
    const cb = introDone; introDone = null;
    if (cb) cb();
    requestRender();
  }
  window.addEventListener('keydown', (e) => {
    if (cam.intro && cam.intro.keys && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); e.stopImmediatePropagation(); endIntro(true); }
  }, true);

  // ------------------------------------------------------------------ free camera
  // After a game the player can leave the seat and look around the room. The camera circles a
  // point (fly.at) it looks at: dragging turns around it, the wheel or a pinch comes closer,
  // WASD or the arrows walk the point across the room, Q and E turn on the spot. The point
  // stays inside the room's bounds; the camera is pulled in along its line of sight wherever
  // it would pass a wall, the ceiling, the floor or the table top. Going in and out of it,
  // the view glides between the two poses unless motion is reduced.
  const fly = { on: false, yaw: 0, pitch: 0.5, dist: 10, at: new THREE.Vector3(), tYaw: 0, tPitch: 0.5, tDist: 10, tAt: new THREE.Vector3(), fov: 50, keys: new Set(), fast: false, glide: null };
  const FLY_PITCH = [-0.3, 1.45], FLY_DIST = [1.2, 26];
  if (window.__SHOT) window.__fly = fly;
  const flyV = new THREE.Vector3(), flyW = new THREE.Vector3();
  const reducedMotion = () => !animations || !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const roomBounds = () => (room && room.bounds) || { r: 14, y0: -4, y1: 12, tableR: 7.9, tableY: -0.46 };
  // the lowest the camera may be at a place: the floor, the table top, or a little above the
  // board's raised frame, so it never looks out from inside the wood
  function floorAt(x, z, b) {
    if (Math.abs(x) < 5.4 && Math.abs(z) < 5.4) return 0.45;
    return (b.tableS ? Math.max(Math.abs(x), Math.abs(z)) < b.tableS : Math.hypot(x, z) < b.tableR) ? b.tableY + 0.6 : b.y0;
  }
  // inside a side table, a chair, a lamp: a finished room says where they stand, as boxes [x0, y0, z0, x1, y1, z1]
  const solidAt = (p) => (roomBounds().solid || []).some((s) => p.x > s[0] && p.y > s[1] && p.z > s[2] && p.x < s[3] && p.y < s[4] && p.z < s[5]);
  function clearAt(p) {
    const b = roomBounds();
    return Math.hypot(p.x, p.z) <= b.r && p.y >= floorAt(p.x, p.z, b) && p.y <= b.y1;
  }
  function keepInside(p) {
    const b = roomBounds(), h = Math.hypot(p.x, p.z);
    if (h > b.r) { p.x *= b.r / h; p.z *= b.r / h; }
    p.y = Math.min(b.y1, Math.max(floorAt(p.x, p.z, b), p.y));
    return p;
  }
  // the camera's place for a pose: back from the point along yaw and pitch, as far as is clear
  function flyEye(at, yaw, pitch, dist, out) {
    const cp = Math.cos(pitch), dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp;
    if (!clearAt(at)) return keepInside(out.set(at.x + dx * dist, at.y + dy * dist, at.z + dz * dist));
    let d = 0;
    for (let i = 1, n = Math.ceil(dist / 0.25); i <= n || (!d && i < n + 40); i++) {   // further, if all of that way lies inside something
      const k = (dist * i) / n;
      if (!clearAt(out.set(at.x + dx * k, at.y + dy * k, at.z + dz * k))) break;
      if (!solidAt(out)) d = k;
    }
    return out.set(at.x + dx * d, at.y + dy * d, at.z + dz * d);
  }
  function flyCamera() {
    const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1;
    camera.position.copy(flyEye(fly.at, fly.yaw, fly.pitch, fly.dist, flyV));
    // right at the point, look along the heading rather than at it
    if (camera.position.distanceToSquared(fly.at) < 0.01) camera.lookAt(fly.at.x - Math.sin(fly.yaw), fly.at.y - Math.sin(fly.pitch), fly.at.z - Math.cos(fly.yaw));
    else camera.lookAt(fly.at);
    camera.fov = fly.fov; camera.aspect = W / H; camera.near = NEAR;
    viewOx = 0; viewOy = 0;
    camera.setViewOffset(W, H, 0, 0, W, H);
    camera.updateProjectionMatrix();
  }
  function startGlide(dur) {
    applyCamera();
    fly.glide = reducedMotion() ? null : { start: performance.now(), dur, pos: camera.position.clone(), quat: camera.quaternion.clone(), fov: camera.fov, ox: viewOx, oy: viewOy };
  }
  function blendGlide() {
    const g = fly.glide, t = clamp01((performance.now() - g.start) / g.dur), e = easeInOut(t);
    if (t >= 1) { fly.glide = null; return; }
    const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1;
    camera.position.lerpVectors(g.pos, camera.position, e);
    camera.quaternion.slerpQuaternions(g.quat, camera.quaternion, e);
    camera.fov = g.fov + (camera.fov - g.fov) * e;
    viewOx = g.ox + (viewOx - g.ox) * e; viewOy = g.oy + (viewOy - g.oy) * e;
    camera.setViewOffset(W, H, viewOx, viewOy, W, H);
    camera.updateProjectionMatrix();
  }
  function stepFly(dt) {
    const k = fly.keys;
    const fwd = (k.has('f') ? 1 : 0) - (k.has('b') ? 1 : 0), side = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0), turn = (k.has('tl') ? 1 : 0) - (k.has('tr') ? 1 : 0);
    if (turn) {
      // turn on the spot: the camera stays where it is and the point swings round in front
      const eye = flyEye(fly.tAt, fly.tYaw, fly.tPitch, fly.tDist, flyW), d = eye.distanceTo(fly.tAt);
      fly.tYaw += turn * 1.4 * dt;
      const cp = Math.cos(fly.tPitch);
      fly.tAt.set(eye.x - Math.sin(fly.tYaw) * cp * d, fly.tAt.y, eye.z - Math.cos(fly.tYaw) * cp * d);
    }
    if (fwd || side) {
      const sp = (fly.fast ? 11 : 5.5) * dt, sy = Math.sin(fly.tYaw), cy = Math.cos(fly.tYaw);
      fly.tAt.x += (-sy * fwd + cy * side) * sp; fly.tAt.z += (-cy * fwd - sy * side) * sp;
    }
    const b = roomBounds(), h = Math.hypot(fly.tAt.x, fly.tAt.z);
    if (h > b.r - 0.5) { fly.tAt.x *= (b.r - 0.5) / h; fly.tAt.z *= (b.r - 0.5) / h; }
    const f = 1 - Math.exp(-dt * 10);
    let busy = !!(fwd || side || turn) || !!fly.glide;
    for (const [a, t] of [['yaw', 'tYaw'], ['pitch', 'tPitch'], ['dist', 'tDist']]) {
      const d = fly[t] - fly[a];
      if (Math.abs(d) > 0.0005) { fly[a] += d * f; busy = true; } else fly[a] = fly[t];
    }
    if (fly.at.distanceToSquared(fly.tAt) > 1e-6) { fly.at.lerp(fly.tAt, f); busy = true; } else fly.at.copy(fly.tAt);
    return busy;
  }
  function flyDrag(dx, dy) {
    fly.tYaw -= dx * 0.008;
    fly.tPitch = Math.min(FLY_PITCH[1], Math.max(FLY_PITCH[0], fly.tPitch + dy * 0.006));
    requestRender();
  }
  function flyZoom(k) { fly.tDist = Math.min(FLY_DIST[1], Math.max(FLY_DIST[0], fly.tDist * k)); requestRender(); }
  // a two-finger slide on a touch screen walks the point, as the keys do
  function flyPan(dx, dy) {
    const sp = Math.max(0.006, fly.dist * 0.0022), sy = Math.sin(fly.tYaw), cy = Math.cos(fly.tYaw);
    fly.tAt.x += (-cy * dx + -sy * dy) * sp; fly.tAt.z += (sy * dx + -cy * dy) * sp;
    requestRender();
  }
  function startFly() {
    if (fly.on || !room) return false;
    if (cine) endCine(true);
    if (dragging) cancelDrag();
    attract = false; endIntro(true);
    startGlide(700);
    // start where the seat is, turning about a point just above the middle of the board
    const tx = Math.sin(cam.yaw) * cam.lookZ + cam.panX, tz = Math.cos(cam.yaw) * cam.lookZ + cam.panZ;
    fly.at.set(tx, 0.6, tz); fly.tAt.copy(fly.at);
    flyV.copy(fly.glide ? fly.glide.pos : camera.position).sub(fly.at);
    fly.dist = fly.tDist = Math.min(FLY_DIST[1], Math.max(FLY_DIST[0], flyV.length()));
    fly.yaw = fly.tYaw = Math.atan2(flyV.x, flyV.z);
    fly.pitch = fly.tPitch = Math.min(FLY_PITCH[1], Math.max(FLY_PITCH[0], Math.asin(Math.max(-1, Math.min(1, flyV.y / (flyV.length() || 1))))));
    // a wider lens than the seat's for looking round a room
    fly.fov = Math.max(50, camera.fov);
    fly.on = true; fly.keys.clear();
    canvas.style.cursor = 'grab';
    opts.onExplore(true, room.def.name);
    requestRender();
    return true;
  }
  function stopFly(instant) {
    if (!fly.on) { if (instant) fly.glide = null; return; }
    if (instant) { fly.on = false; fly.glide = null; } else { startGlide(1000); fly.on = false; }
    fly.keys.clear(); drag = null; pinch = 0;
    canvas.style.cursor = '';
    opts.onExplore(false);
    requestRender();
  }
  const FLY_KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyQ: 'tl', KeyE: 'tr' };
  window.addEventListener('keydown', (e) => {
    if (!fly.on || e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test((e.target && e.target.tagName) || '')) return;
    const k = FLY_KEYS[e.code];
    fly.fast = e.shiftKey;
    if (!k) return;
    e.preventDefault();
    fly.keys.add(k); requestRender();
  });
  window.addEventListener('keyup', (e) => { fly.fast = e.shiftKey; const k = FLY_KEYS[e.code]; if (k) fly.keys.delete(k); });
  window.addEventListener('blur', () => fly.keys.clear());

  // ------------------------------------------------------------------ animation loop
  let orbitSmooth = false, raf = 0, lastFrame = 0, calmDue = 0, renderWanted = false, paused = false, glLost = false, shadowAt = 0;
  function step(now) {
    const dt = Math.min(0.05, (now - (lastFrame || now)) / 1000);
    lastFrame = now;
    let busy = false;
    orbitSmooth = false;
    if (fly.on || fly.glide) busy = stepFly(dt);
    if (cam.intro) {
      stepIntro(now);
      busy = true;
    } else {
      // the idle orbit turns the camera directly, so it runs on the calm ambient timer
      if (attract && !window.__SHOT && !paused) {
        showT += dt;
        const v = show ? SWAY * TAU / SWAY_S * Math.cos(showT * TAU / SWAY_S) : 0.06;
        cam.tYaw += dt * v; cam.yaw += dt * v;
        // A turning camera moves every pixel, so on full detail it turns at about 60 fps: at the
        // calm 30 fps the whole room visibly stepped round on a fast screen, and on every display
        // frame a 120-144 Hz screen drew the whole room with bloom that often, which lagged fast
        // machines. A page that shows the room off (the website) asks for that one level further down too.
        if (lvl() === 0 || (opts.smoothOrbit && lvl() <= 1)) orbitSmooth = true;
      }
      for (const k of ['yaw', 'pitch', 'zoom', 'lookY', 'lookZ', 'panX', 'panZ', 'fov', 'turn', 'low']) {
        const t = 't' + k[0].toUpperCase() + k.slice(1);
        const d = cam[t] - cam[k];
        if (Math.abs(d) > 0.0005) { cam[k] += d * Math.min(1, dt * 7); busy = true; } else cam[k] = cam[t];
      }
    }
    for (const k of ['top', 'right', 'bottom', 'left']) {
      const d = cam.tIns[k] - cam.ins[k];
      if (Math.abs(d) > 0.5) { cam.ins[k] += d * Math.min(1, dt * 7); busy = true; } else cam.ins[k] = cam.tIns[k];
    }
    if (cine) { stepCine(now); busy = true; }
    if (win) { winView(now); busy = true; }
    if (cheerAt) { cheerStep(now); busy = true; }
    for (const s of sprites.concat(graveyard)) {
      const target = s.selected ? 0.16 : s.hover ? 0.06 : 0;
      if (Math.abs(s.lift - target) > 0.002) { s.lift += (target - s.lift) * Math.min(1, dt * 14); busy = true; } else s.lift = target;
      const a = s.anim;
      if (a) {
        if (now < a.start) { busy = true; placeSprite(s); continue; }
        const t = clamp01((now - a.start) / a.dur);
        if (a.type === 'move') {
          const e = easeOut(t);
          s.x = a.fx + (a.tx - a.fx) * e; s.z = a.fz + (a.tz - a.fz) * e;
          s.y = a.fy * (1 - e) + Math.sin(Math.PI * Math.min(1, t * 1.08)) * a.arc;
          if (!a.quick) { trailOf(s); if (t >= 1) trailLand(s); }
          if (t >= 1 && a.promoteTo) { s.piece = a.promoteTo; rebuildSprite(s); crowned(s); }
          if (t >= 1 && a.land) a.land();
        } else if (a.type === 'grave') {
          const e = easeInOut(t);
          s.x = a.fx + (a.tx - a.fx) * e; s.z = a.fz + (a.tz - a.fz) * e;
          s.y = Math.sin(Math.PI * t) * 1.2 + (TRAY_Y) * e * 0; s.grave = t > 0.5;
          if (s.grave) s.y -= 0;
          s.scale = 1 - 0.28 * e; s.yaw = a.fyaw + e * Math.PI * 1.5;
        } else if (a.type === 'taken') {
          const ms = t * a.dur - a.hit, E = a.take, P = E.pose;
          if (ms < 0) E.run(-ms);
          else if (ms < 320) { E.hit(); E.step(ms / 320); Object.assign(s, { y: P.y, yaw: a.yaw + P.yaw, tilt: P.tilt, bow: P.bow, squash: P.squash }); }
          else { if (!a.out) { a.out = true; E.end(); } const q = seg(ms, 420, 880); s.obj.visible = q > 0; Object.assign(s, { x: a.gx, z: a.gz, y: 0, grave: true, scale: 0.72, yaw: a.gYaw, tilt: 0, bow: 0, squash: 0 }); if (q > 0) E.arrive(q); }
          if (t >= 1) { E.drop(); s.obj.visible = true; }
        } else if (a.type === 'mate') {
          mateStep(s, a, t * a.dur);
        } else if (a.type === 'faint') {
          const f = t < 0.2 ? easeIn(t / 0.2) : t < 0.68 ? 1 : 1 - easeInOut((t - 0.68) / 0.32);
          s.tilt = a.dir * (1.45 * f + (t > 0.2 && t < 0.32 ? 0.08 * Math.sin((t - 0.2) / 0.12 * Math.PI) : 0)); s.y = 0;
          if (t >= 0.2 && !a.thud) { a.thud = true; spawn('dust', s.x, 0.05, s.z, ['#fff2dc', '#c8a27a'], pn(6)); }
        } else if (a.type === 'cheer') {
          s.y = (a.big ? 0.6 : 0.4) * Math.sin(Math.PI * t);
          if (a.big) s.yaw = a.yaw0 + TAU * easeInOut(t);
          if (t > 0.45 && !a.sparked) { a.sparked = true; spawn('aura', s.x, s.y + 0.8, s.z, vcol(), pn(a.big ? 10 : 4)); }
        } else if (a.type === 'glow') {
          s.glow = Math.sin(Math.PI * Math.min(1, t * 2));
        } else if (a.type === 'hop') {
          s.y = Math.sin(Math.PI * t) * 0.35;
        } else if (a.type === 'rock') {
          const w = a.a * Math.sin(t * 13) * (1 - t) * (1 - t); s.tilt = -a.dir * w; s.bow = a.fwd * w; if (t >= 1) s.tilt = s.bow = 0;
        } else if (a.type === 'back') {
          const e = easeOut(t);
          s.x = a.fx + (a.tx - a.fx) * e; s.z = a.fz + (a.tz - a.fz) * e; s.y = a.fy * (1 - e);
        }
        if (t < 1) busy = true;
        else { s.anim = null; if (a.done) a.done(); }
      }
      placeSprite(s);
    }
    if (EL && EL.active()) {
      busy = EL.step(now) || busy;
      if (EL.moved) dirtyShadows();
      if (stormHint && !celebrating()) { stormHint = false; if (!cine) showSkip(false); }
    }
    if (arrowLayer.shownAt && arrowLayer.mesh) {
      const k = Math.min(1, (now - arrowLayer.shownAt) / 260);
      arrowLayer.mesh.material.opacity = 1 - (1 - k) * (1 - k);
      if (k >= 1) arrowLayer.shownAt = 0; else busy = true;
    }
    if (particles.length || motesOn()) { stepParticles(now, dt); busy = busy || particles.some((p) => p.kind !== 'mote'); }
    // another game's table: a moving piece moves its shadow; a pulsing mark casts none
    const altStep = alt && alt.step ? alt.step(now) : 0;
    if (altStep) { busy = true; if (altStep !== 1) dirtyShadows(); }
    return busy;
  }
  const pulsing = () => (highlights.spots && highlights.spots.some((s) => s.pulse !== false)) || highlights.hintFrom >= 0 || highlights.hintTo >= 0;
  const ambient = () => !paused && !window.__SHOT && (attract || motesOn() || particles.length > 0 || ((highlights.check >= 0 || pulsing()) && animations) || (room && (room.flames.length || room.live) && animations && quality === 'high'));
  function render(now) {
    applyCamera();
    if (room && animations) room.update(now / 1000);
    if (room && room.cull) { camera.updateMatrixWorld(); room.cull(camera, fly.on || !!fly.glide); }
    for (const m of hlPool) {
      if (!m.visible) continue;
      const p = m.userData.pulse;
      if (p) m.material.opacity = p.base + p.amp * Math.sin(now / 160);
      if (m.userData.ripple) {
        // one ring every 1.4 s, growing from inside the square out past its edge as it fades
        const t = animations ? (now % 1400) / 1400 : 0.35;
        m.scale.set(0.7 + t * 0.9, 1, 0.7 + t * 0.9); m.material.opacity = 0.95 * (1 - t);
      }
    }
    drawClock();
    uploadParticles(now);
    if (backstage) drawBackstage();
    const lent = EL && EL.active() ? lendLights() : null;
    renderReflection();
    // set after the reflection pass: that one only sees the pieces' layer, and a shadow map
    // drawn there would be missing the board and the clock
    // during a capture scene slow devices refresh the shadows at about 12 fps
    if (shadowDirty && (!cine || lvl() < 3 || now - shadowAt > 80)) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; shadowAt = now; }
    if (composer) composer.render(); else renderer.render(scene, camera);
    if (lent) lent();
  }
  // A flash borrows the room's lamp for one frame: it stands where the flash is, and goes back after drawing. Nothing is
  // ever dimmed for an effect.
  function lendLights() {
    const l = EL.light();
    if (!l) return null;
    const was = { ch: chandLight.intensity, chC: chandLight.color.clone(), chP: chandLight.position.clone(), chD: chandLight.distance };
    chandLight.position.set(l.x, Math.max(l.y, 0.3), l.z); chandLight.color.copy(l.color); chandLight.intensity = l.power * 0.34; chandLight.distance = 16;
    // a finished room's walls carry their own light: the flash is added to it there
    const lit = room && room.flash ? room : null;
    if (lit) lit.flash(l);
    return () => { if (lit) lit.flash(null); chandLight.intensity = was.ch; chandLight.color.copy(was.chC); chandLight.position.copy(was.chP); chandLight.distance = was.chD; };
  }
  // the idle frame gap: 30 fps on full detail, 20 fps on phones and slower machines, 15 at the
  // bottom levels (candle flicker and the slow orbit don't need more)
  const ambientMs = () => (lvl() >= 3 ? 50 : 33);
  function frame(now) {
    raf = 0;
    // A calm frame waits out its gap on the display's own frames, so the slow orbit and the
    // flames move in even steps: a timer fired between display frames, and every other step came
    // a frame late, which showed as a stutter in the turning room.
    if (calmDue) {
      if (!renderWanted) {
        if (paused || document.hidden || glLost || !ambient()) { calmDue = 0; return; }
        if (now < calmDue - 4) { raf = requestAnimationFrame(frame); return; }
        reqAt = now;
      }
      calmDue = 0;
    }
    renderWanted = false;
    if (glLost || compileFirst()) return;   // asked for again once the shaders are ready
    const t0 = performance.now();
    const busy = step(now);
    render(now);
    stats.frames++; stats.drawMs += performance.now() - t0;
    if (!drawnOnce) { drawnOnce = true; readyWaits.splice(0).forEach((r) => r()); }
    if (afterDraw) { const f = afterDraw; afterDraw = null; f(); }
    govern(t0 - reqAt, performance.now() - t0);
    if (!busy) armSoon();
    if (busy) requestRender();
    else if (ambient() && !document.hidden && !raf) {
      // Candle flicker, dust in the light and the idle orbit run at a calm rate.
      // (the smooth orbit at about 60 fps: the first display frame 16 ms or more after this one)
      calmDue = now + (orbitSmooth ? 20 : ambientMs());
      raf = requestAnimationFrame(frame);
    }
  }
  let reqAt = 0;
  // frames drawn and the time spent drawing them, for the frame-rate readout in developer mode
  const stats = { frames: 0, drawMs: 0 };
  function requestRender() { renderWanted = true; if (!raf && !glLost) { reqAt = performance.now(); raf = requestAnimationFrame(frame); } }
  // Watches what each frame costs: how long the browser held it back after it was asked for
  // (that grows when the GPU falls behind) plus the time spent drawing it. When the average
  // stays more than ~22 ms over one display frame for 40 frames, the performance level steps
  // up. Single slow frames (shaders compiling for a new room) are capped so they can't do it
  // alone, and the level never steps back down in a session, so the view doesn't flicker.
  // The first two steps only lower the resolution and the edge smoothing, which hardly show,
  // so they come as soon as frames keep falling under about 37 fps; the later ones give up the
  // reflections and the glow, so they wait until frames fall under about 25 fps.
  // While an effect plays, the effects have a level of their own (fxPerf): when it makes the frames late, there is less of
  // it from then on, and the table stays as it is.
  let govLate = 0, govN = 0, fxLate = 0, fxN = 0;
  function govern(waitMs, drawMs) {
    if (window.__SHOT || document.hidden) { govN = fxN = 0; return; }
    const late = Math.min(80, Math.max(0, waitMs + drawMs - 17));
    if (EL && EL.active()) { govN = 0; fxLate = fxN ? fxLate * 0.92 + late * 0.08 : late; if (++fxN >= 30 && fxLate > 12 && fxPerf < 3) { fxPerf++; fxN = 0; } return; }
    fxN = 0; if (fullDetail || perf >= MAX_PERF) { govN = 0; return; }
    govLate = govN ? govLate * 0.94 + late * 0.06 : late;
    if (++govN >= 40 && govLate > (perf < 2 ? 10 : 22)) { setPerf(perf + 1); govN = 0; }
  }
  function shadowQuality() {
    const full = hq() && lvl() < 3;
    renderer.shadowMap.type = full ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    const size = full ? 2048 : 1024;
    if (key.shadow.mapSize.x !== size) {
      key.shadow.mapSize.set(size, size);
      if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
    }
    dirtyShadows();
  }
  function setPerf(level) {
    level = Math.max(0, Math.min(MAX_PERF, level));
    if (level === perf) return;
    const hadBloom = bloomOn(), hadLvl = lvl();
    perf = level;
    detailChanged(hadBloom, hadLvl);
  }
  function setFullDetail(on) {
    on = !!on;
    if (on === fullDetail) return;
    const hadBloom = bloomOn(), hadLvl = lvl();
    fullDetail = on;
    govN = 0;
    const was = heldBy(pieceGroup);
    for (const sp of sprites.concat(graveyard)) if (sp.obj) rebuildSprite(sp);
    releaseHeld(was);   // the other build of the pieces ('show' or 'play') comes off the GPU
    detailChanged(hadBloom, hadLvl);
  }
  function detailChanged(hadBloom, hadLvl) {
    // MSAA changes between levels 1 and 2, and the composer's target has to be rebuilt for it
    if (bloomOn() !== hadBloom || (composer && (hadLvl >= 2) !== (lvl() >= 2))) buildComposer();
    if (!motesOn()) particles = particles.filter((p) => p.kind !== 'mote');
    shadowQuality();
    lastW = 0; resize();
    opts.onPerf(perf);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) requestRender(); });

  // ------------------------------------------------------------------ input
  const raycaster = new THREE.Raycaster();
  const pointers = new Map();
  let drag = null, pinch = 0;
  const ZOOM_MIN = 0.42;   // close enough to look a piece in the eye, still outside it
  function ndc(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2);
  }
  function groundPoint(clientX, clientY, y) {
    applyCamera(); camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc(clientX, clientY), camera);
    const ray = raycaster.ray;
    if (ray.direction.y >= -1e-4) return null;
    const k = ((y || 0) - ray.origin.y) / ray.direction.y;
    return [ray.origin.x + ray.direction.x * k, ray.origin.z + ray.direction.z * k];
  }
  const sqAt = (x, z) => { const file = Math.floor(x + 4), rank = Math.floor(4 - z); return file >= 0 && file < 8 && rank >= 0 && rank < 8 ? rank * 8 + file : -1; };
  // every square a tap could mean, nearest first: the pieces along the line of sight, then the ground behind them
  function under(clientX, clientY) {
    applyCamera(); camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc(clientX, clientY), camera);
    const live = sprites.filter((s) => s.obj && !s.dead), out = [];
    for (const h of raycaster.intersectObjects(live.map((s) => s.obj), true)) {
      let o = h.object; while (o && !live.some((s) => s.obj === o)) o = o.parent;
      const s = live.find((x) => x.obj === o);
      if (s && !out.includes(s.sq)) out.push(s.sq);
    }
    const g = groundPoint(clientX, clientY, 0), sq = g ? sqAt(g[0], g[1]) : -1;
    if (sq >= 0 && !out.includes(sq)) out.push(sq);
    return out;
  }
  const canMove = (sq) => (opts.canMove || opts.canDrag)(sq), marked = () => (highlights.targets || []).concat(highlights.captures || []);
  // From low down one piece hides another, the king the pawn before him and the square that pawn may go to. So in the
  // Room view a tap on a piece of the player's that has no move goes on to what lies behind it: a mark of the piece in
  // hand, or a piece that can move. Marks shine through what hides them (drawHighlights); a tap right on one means it.
  function pick(clientX, clientY) {
    const all = under(clientX, clientY), s = all.length ? all[0] : -1;
    if (cam.low < 0.5 || all.length < 2) return s;
    const marks = marked(), held = highlights.selected, g = marks.length ? groundPoint(clientX, clientY, 0) : null, m = g ? sqAt(g[0], g[1]) : -1;
    if (m >= 0 && marks.includes(m)) { const x = g[0] - sqX(m), z = g[1] - sqZ(m), c = Math.cos(cam.yaw), n = Math.sin(cam.yaw); if (Math.abs(x * c - z * n) < 0.3 && Math.abs(x * n + z * c) < 0.5) return m; }
    if (!opts.canDrag(s) || canMove(s)) return s;
    const behind = all.find((q) => marks.includes(q) || (q !== held && canMove(q)));
    return behind !== undefined ? behind : all.includes(held) ? held : s;
  }
  // From low down the far squares are narrow strips and a fingertip covers two of them. So in the Room view a tap on
  // an empty square right above or below a mark (a square the piece in hand may go to) means the mark, and so does a
  // tap on a piece of the other side that hides one.
  function nearMark(clientX, clientY, sq) {
    const marks = marked();
    if (cam.low < 0.5 || !marks.length || marks.includes(sq)) return sq;
    const hid = under(clientX, clientY).find((q) => marks.includes(q)); if (hid !== undefined) return hid;
    if (sq >= 0 && sprites.some((s) => s.sq === sq && !s.dead)) return sq;
    const p = ndc(clientX, clientY), W = canvas.clientWidth / 2, H = canvas.clientHeight / 2; let best = sq, d = 20;
    for (const m of marks) {
      orbitV.set(sqX(m), 0, sqZ(m)).project(camera); const x = orbitV.x, dy = Math.abs(orbitV.y - p.y) * H;
      orbitV.set(sqX(m) + Math.cos(cam.yaw) * 0.55, 0, sqZ(m) - Math.sin(cam.yaw) * 0.55).project(camera);
      if (Math.abs(x - p.x) * W < Math.abs(orbitV.x - x) * W && dy < d) { d = dy; best = m; }
    }
    return best;
  }
  if (window.__SHOT) window.__pick = { pick, under, held: () => highlights.selected };   // (looked at by the screenshot tooling)
  function setHover(sq) {
    if (alt) sq = -1;
    if (sq === hoverSq) return;
    hoverSq = sq;
    for (const s of sprites) s.hover = s.sq === sq && opts.canDrag(sq);
    drawHighlights();
    canvas.style.cursor = sq >= 0 && opts.canDrag(sq) ? 'grab' : '';
    requestRender();
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (fly.on) {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointers.size === 1) { drag = { x: e.clientX, y: e.clientY, moved: false }; canvas.style.cursor = 'grabbing'; }
      if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); drag = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, moved: true }; }
      return;
    }
    if (fly.glide) return;
    if (cam.intro && cam.intro.keys) { endIntro(true); return; }
    if (cine) { skipCine(); return; }
    if (celebrating()) { calmAll(); return; }
    if (e.button > 0) return;   // a right or middle click picks up nothing (the flat board does the same)
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1) {
      const sq = pick(e.clientX, e.clientY);
      const sprite = sq >= 0 ? sprites.find((s) => s.sq === sq && !s.dead && !s.anim) : null;
      if (sprite && opts.canDrag(sq)) {
        // pressed again in the Room view: if it is not dragged away, what lies behind it is meant (see `end`)
        const all = cam.low > 0.5 && highlights.selected === sq ? under(e.clientX, e.clientY) : [], marks = marked(), row = all.filter(canMove), mark = all.find((q) => marks.includes(q));
        dragging = { sq, sprite, x: e.clientX, y: e.clientY, moved: false, over: sq, next: mark !== undefined ? mark : row[(row.indexOf(sq) + 1) % row.length] };
        opts.onSquare(sq, 'down');
      } else drag = { x: e.clientX, y: e.clientY, moved: false };
    }
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); drag = null; if (dragging) cancelDrag(); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && !fly.on && !fly.glide) setHover(pick(e.clientX, e.clientY));
      return;
    }
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fly.on) {
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        if (pinch) flyZoom(pinch / d);
        if (drag) flyPan(mx - drag.x, my - drag.y);
        pinch = d; drag = { x: mx, y: my, moved: true };
      } else if (drag && pointers.size === 1) { flyDrag(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; }
      return;
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) cam.tZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, cam.tZoom * (pinch / d)));
      pinch = d; requestRender();
      return;
    }
    if (dragging) {
      if (!dragging.moved && Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) < 6) return;
      dragging.moved = true;
      canvas.style.cursor = 'grabbing';
      const g = groundPoint(e.clientX, e.clientY, 0.35);
      if (g) {
        dragging.sprite.x = Math.max(-4.4, Math.min(4.4, g[0])); dragging.sprite.z = Math.max(-4.4, Math.min(4.4, g[1]));
        dragging.sprite.y = 0.35;
        dragging.over = sqAt(dragging.sprite.x, dragging.sprite.z);
        drawHighlights();
      }
      requestRender();
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    drag.moved = true;
    cam.intro = null; cam.free = 0;
    cam.tYaw -= dx * 0.008; cam.tPitch = Math.min(1.54, Math.max(PITCH_MIN, cam.tPitch + dy * 0.006));
    cam.yaw = cam.tYaw; cam.pitch = cam.tPitch;
    drag.x = e.clientX; drag.y = e.clientY;
    requestRender();
  });
  function cancelDrag() {
    if (!dragging) return;
    const s = dragging.sprite;
    s.anim = { type: 'back', start: performance.now(), dur: 170, fx: s.x, fz: s.z, fy: s.y, tx: sqX(s.sq), tz: sqZ(s.sq) };
    dragging = null;
    drawHighlights();
    requestRender();
  }
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (fly.on) {
      if (pointers.size === 1) { const [a] = [...pointers.values()]; drag = { x: a[0], y: a[1], moved: true }; pinch = 0; }
      if (pointers.size === 0) { drag = null; pinch = 0; canvas.style.cursor = 'grab'; }
      return;
    }
    if (dragging && pointers.size === 0) {
      const d = dragging;
      if (d.moved) {
        const to = d.over;
        dragging = null;
        if (!(to >= 0 && to !== d.sq && opts.onDrop(d.sq, to))) { dragging = d; cancelDrag(); }
      } else { dragging = null; if (d.next !== undefined && d.next !== d.sq) opts.onSquare(d.next, 'click'); }
      canvas.style.cursor = '';
    } else if (drag && !drag.moved && pointers.size === 0 && alt) {
      applyCamera(); camera.updateMatrixWorld();
      raycaster.setFromCamera(ndc(e.clientX, e.clientY), camera);
      alt.click(raycaster);
    } else if (drag && !drag.moved && pointers.size === 0) {
      const sq = nearMark(e.clientX, e.clientY, pick(e.clientX, e.clientY));
      if (sq >= 0) opts.onSquare(sq, 'click');
    }
    if (pointers.size === 0) { drag = null; pinch = 0; }
    requestRender();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); drag = null; pinch = 0; cancelDrag(); });
  canvas.addEventListener('pointerleave', () => setHover(-1));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    // Trackpads (and their pinch, which arrives as ctrl+wheel) send many small steps, a mouse
    // wheel a few big ones: zoom by how far it scrolled, not by how many events came.
    const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 4 : 1);
    if (fly.on) { flyZoom(Math.exp(Math.max(-120, Math.min(120, px)) * 0.0016)); return; }
    cam.tZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, cam.tZoom * Math.exp(Math.max(-120, Math.min(120, px)) * 0.0012)));
    requestRender();
  }, { passive: false });
  // Safari's own pinch gesture would zoom the page under the table. A trackpad pinch on a Mac
  // arrives only as these gesture events (Chrome and Firefox send it as ctrl+wheel), so Safari
  // zooms the camera from them. On iPhones and iPads a pinch also sends two pointers, which
  // zoom already, so there the gestures are only blocked.
  let gScale = 0;
  canvas.addEventListener('gesturestart', (e) => { e.preventDefault(); gScale = pointers.size ? 0 : (e.scale || 1); });
  canvas.addEventListener('gesturechange', (e) => {
    e.preventDefault();
    if (!gScale || pointers.size || !e.scale) return;
    zoomBy(gScale / e.scale); gScale = e.scale;
  });
  canvas.addEventListener('gestureend', (e) => { e.preventDefault(); gScale = 0; });
  // the zoom buttons, + and - keys, and Safari's trackpad pinch: k < 1 comes closer
  function zoomBy(k) {
    if (fly.on) { flyZoom(k); return; }
    if (fly.glide) return;
    if (cam.intro && cam.intro.keys) endIntro(true);
    cam.tZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, cam.tZoom * k));
    requestRender();
  }
  // If the GPU drops the context (memory pressure, a driver reset, the tab in the background),
  // three.js rebuilds its state when the browser gives it back. What lived only in GPU memory
  // is drawn again here: the room's reflection map and the shadows. The table then steps
  // down a performance level, since running out of memory is the usual cause.
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    glLost = true;
    compiling = null; warm(); armed = '';   // compiled again for the new context
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    calmDue = 0; renderWanted = false;
    // let go of what belonged to the old context now, while deleting it is still a no-op
    W.resetEnvironments(renderer);
    if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
    disposeComposer();
    if (reflRT) { reflRT.dispose(); reflRT = null; }
    opts.onContextLost();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    glLost = false;
    // a finished room let go of its pictures once they were on the card: it is unpacked again, and the
    // stand-in fills the moment until then
    if (holding || (room && room.finished)) { holding = false; showRoom(W.room(roomId)); finishRoom(roomId); } else if (room) scene.environment = W.environment(renderer, room.env);
    clockKey = '';
    if (!window.__SHOT) perf = Math.min(MAX_PERF, perf + 1);
    buildComposer();
    shadowQuality();
    lastW = 0; resize();
    opts.onContextRestored();
    opts.onPerf(perf);
    requestRender();
  });

  // ------------------------------------------------------------------ sizing
  let lastW = 0, lastH = 0;
  function resize() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    const fit = Math.sqrt(PERF_PIXELS[quality][lvl()] / (w * h));
    const dpr = Math.round(Math.min(window.devicePixelRatio || 1, Math.max(fullDetail ? 2 : PERF_DPR[quality][perf], fit)) * 8) / 8;
    if (w !== lastW || h !== lastH || renderer.getPixelRatio() !== dpr) {
      lastW = w; lastH = h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      // the glass piece sets refract a copy of the table drawn at half size: it is seen bent
      // and softened through the glass, and at full size it cost as much as the table itself
      renderer.transmissionResolutionScale = fullDetail || window.__SHOT ? 1 : 0.5;
      if (composer) sizeComposer(); else buildComposer();
      const rw = Math.max(1, Math.round(w * dpr / 2)), rh = Math.max(1, Math.round(h * dpr / 2));
      if (!reflectOn()) { if (reflRT) { reflRT.dispose(); reflRT = null; } }
      else if (reflRT) reflRT.setSize(rw, rh);
      else reflRT = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType });
      reflMat.uniforms.tRefl.value = reflRT ? reflRT.texture : null;
      reflPlane.visible = !!reflRT;
      pAdd.material.uniforms.scale.value = pNorm.material.uniforms.scale.value = h * dpr * 0.9;
    }
    // Tall screens put the capture trays in front of each player instead of beside the board.
    const portrait = portraitNow();
    if (portrait !== layoutPortrait) { layoutPortrait = portrait; placeTrays(); relayoutGrave(); placeClock(); }
    requestRender();
  }
  new ResizeObserver(resize).observe(canvas);

  // ------------------------------------------------------------------ captured pieces
  function settleGrave(captured) {
    graveyard.forEach(dropSprite);
    graveyard = [];
    for (const capturer of [1, -1]) {
      const list = (captured && captured[capturer > 0 ? 'byWhite' : 'byBlack']) || [];
      list.forEach((piece, i) => {
        const [x, z] = gravePos(capturer, i);
        const s = makeSprite(piece, -1);
        s.x = x; s.z = z; s.scale = 0.72; s.grave = true; s.yaw = graveYaw(capturer); s.cap = capturer; s.gi = i;
        placeSprite(s);
        graveyard.push(s);
      });
    }
  }

  // ------------------------------------------------------------------ snapshots for menus
  // Renders a set, board or room into an image (data URL) for cards and the collection.
  // Pictures are kept in memory and, between visits, in the browser's IndexedDB under the look
  // of the 3D code (CHACKLATE_LOOK_ID, made by the build from the 3D sources, so a change to a
  // piece, board or room draws them again). New ones are drawn one at a time with a pause
  // between them, so the menu keeps answering; one nobody waits for any more (its card was
  // closed or its tab left) is skipped. wanted() says whether it is still waited for.
  const LOOK_ID = typeof CHACKLATE_LOOK_ID !== 'undefined' ? CHACKLATE_LOOK_ID : 'dev';
  const snapCache = new Map(), snapPending = new Map();
  let snapQueue = Promise.resolve(), snapDB = null;
  // The sets a picture or the stage shows: its own, the set of a board's or a room's suite (as
  // buildSpec picks it) and a vignette's.
  const setsOf = (spec) => [spec.set || (spec.kind === 'board' ? (W.SUITES[W.suiteOf({ board: spec.board })] || {}).set || setId
    : spec.kind === 'room' ? (W.SUITES[spec.room] || {}).set || setId : null)].concat((spec.items || []).map((it) => it.set));
  function snapshot(spec, w, h, wanted) {
    // pictures of a modelled set wait for its meshes, so a card never keeps the stand-in pieces
    const sets = setsOf(spec).filter((x) => x && P.pending(x));
    if (sets.length) return Promise.all(sets.map((x) => P.ready(x))).then(() => snapshot(spec, w, h, wanted));
    const keyS = JSON.stringify([spec, w, h]);
    if (snapCache.has(keyS)) return Promise.resolve(snapCache.get(keyS));
    if (snapPending.has(keyS)) return snapPending.get(keyS);
    // Data URLs, not blob: URLs. Safari will not show a blob: URL inside a sandboxed frame
    // (the artifact viewer), and the card is left with a broken-image box.
    const keep = (blob) => new Promise((res) => {
      try {
        const fr = new FileReader();
        fr.onload = () => { snapCache.set(keyS, fr.result); res(fr.result); };
        fr.onerror = () => res(null);
        fr.readAsDataURL(blob);
      } catch (e) { res(null); }
    });
    const p = snapGet(keyS).then((blob) => {
      if (blob) return keep(blob);
      const turn = snapQueue.then(() => (wanted && !wanted() ? null : new Promise((res) => {
        let made;
        try { made = spec.kind === 'room' && finished(spec.room) ? roomCard(spec.room, w, h).catch(() => renderSnapshot(spec, w, h)) : renderSnapshot(spec, w, h); } catch (e) { made = Promise.resolve(null); }
        made.then((b) => { if (b) snapPut(keyS, b); if (b) keep(b).then(res); else res(null); }, () => res(null));
      })));
      snapQueue = turn.then(breath, breath);
      return turn;
    });
    snapPending.set(keyS, p);
    p.then(() => snapPending.delete(keyS), () => snapPending.delete(keyS));
    return p;
  }
  // Where a room's card and its close-up are seen from. Before a landmark the view lifts and widens
  // so the landmark stands in it whole.
  const cardView = (rm) => rm.card || (!rm.vista ? { eye: [5.5, 5.2, 12.5], at: [0, 1.6, -2], fov: 46 }
    : rm.finished ? { eye: [4.6, 4.2, 11.5], at: [0, 2.4, 0], fov: 54 } : { eye: [5.5, 4.4, 12.5], at: [0, 5.6, -4], fov: 54 });
  // A finished room's card is a picture taken of it beforehand (tools/room/card.js): nothing of the
  // room itself has to be fetched for it.
  async function roomCard(id, w, h) {
    const bmp = await createImageBitmap(await RF.card(id)), k = Math.max(w / bmp.width, h / bmp.height), cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, (w - bmp.width * k) / 2, (h - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
    if (bmp.close) bmp.close();
    return new Promise((res) => cv.toBlob(res, 'image/webp', 0.92));
  }
  const breath = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 150 }) : setTimeout(r, 40)));
  function openSnapDB() {
    if (snapDB) return snapDB;
    snapDB = new Promise((res) => {
      if (!window.indexedDB) return res(null);
      try {
        const rq = indexedDB.open('chacklate-pictures', 1);
        rq.onupgradeneeded = () => rq.result.createObjectStore('snaps');
        rq.onerror = rq.onblocked = () => res(null);
        rq.onsuccess = () => {
          const db = rq.result, tx = db.transaction('snaps', 'readwrite'), st = tx.objectStore('snaps');
          // pictures of an older look are thrown away
          const look = st.get('__look');
          look.onsuccess = () => { if (look.result !== LOOK_ID) { st.clear(); st.put(LOOK_ID, '__look'); } };
          tx.oncomplete = () => res(db);
          tx.onerror = tx.onabort = () => res(null);
        };
      } catch (e) { res(null); }
    });
    return snapDB;
  }
  const snapGet = (k) => openSnapDB().then((db) => (db ? new Promise((res) => {
    try { const r = db.transaction('snaps').objectStore('snaps').get(k); r.onsuccess = () => res(r.result instanceof Blob ? r.result : null); r.onerror = () => res(null); } catch (e) { res(null); }
  }) : null));
  const snapPut = (k, blob) => openSnapDB().then((db) => { try { if (db) db.transaction('snaps', 'readwrite').objectStore('snaps').put(blob, k); } catch (e) { /* storage full or private mode */ } });
  // The tone curve (ACES, graded 10% brighter) and sRGB encoding, for each 8-bit value.
  const SNAP_LUT = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * 1.1, t = Math.max(0, Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)));
    SNAP_LUT[i] = Math.round((t <= 0.0031308 ? 12.92 * t : 1.055 * Math.pow(t, 1 / 2.4) - 0.055) * 255);
  }
  // Builds the little scene for a set, a piece, a board or a room. envFor(style) gives the
  // reflection map for the renderer that will draw it (each GPU context needs its own).
  function buildEmblem(what) {
    const g = new THREE.Group();
    const gold = new THREE.MeshPhysicalMaterial({ color: '#f0c062', metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 1.4 });
    const gold2 = new THREE.MeshPhysicalMaterial({ color: '#c98a34', metalness: 1, roughness: 0.32, clearcoat: 0.3, envMapIntensity: 1.2 });
    const add = (geo, mat, x, y, z, rx, ry, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m; };
    const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg || 64);
    // lathed shapes are seen from both sides (a cup's inside, a bulb's back)
    const gold2s = gold2.clone(); gold2s.side = THREE.DoubleSide;
    const golds = gold.clone(); golds.side = THREE.DoubleSide; golds.roughness = 0.34;
    if (what === 'coins') {
      // Choco Coins: gold rims around glossy chocolate faces, stacked, with one standing in front
      const choc = new THREE.MeshPhysicalMaterial({ color: '#3a1a0b', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
      const coin = (x, y, z, rx, rz) => {
        const c = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.11, 64), gold2);
        const rim1 = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 12, 64), gold); rim1.rotation.x = Math.PI / 2; rim1.position.y = 0.055;
        const rim2 = rim1.clone(); rim2.position.y = -0.055;
        const face1 = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.12, 64), choc);
        // a raised gold ring and a little crown of studs on the chocolate
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.018, 8, 64), gold); ring.rotation.x = Math.PI / 2; ring.position.y = 0.062;
        c.add(body, rim1, rim2, face1, ring);
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const st = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), gold); st.position.set(Math.cos(a) * 0.17, 0.065, Math.sin(a) * 0.17); c.add(st); }
        const mid = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), gold); mid.scale.y = 0.4; mid.position.y = 0.065; c.add(mid);
        c.position.set(x, y, z); c.rotation.set(rx || 0, 0, rz || 0); g.add(c);
      };
      coin(-0.18, 0.055, -0.25); coin(-0.14, 0.17, -0.22, 0, 0.04); coin(-0.2, 0.285, -0.27, 0, -0.03); coin(-0.16, 0.4, -0.24, 0.05, 0.02);
      coin(0.38, 0.48, 0.12, Math.PI / 2 - 0.35, -0.18);
    } else if (what === 'hourglass') {
      // the day's missions: an hourglass of gold and glass with amber sand
      const glass = new THREE.MeshPhysicalMaterial({ color: '#fff4e0', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false });
      const sand = new THREE.MeshPhysicalMaterial({ color: '#e8a24a', roughness: 0.75, sheen: 0.6, sheenColor: new THREE.Color('#ffd28a') });
      const bulb = [[0.02, 0], [0.09, 0.02], [0.3, 0.14], [0.36, 0.3], [0.34, 0.46], [0.26, 0.58], [0.12, 0.64], [0.0, 0.66]];
      const top = add(lathe(bulb.map(([x, y]) => [x, 0.66 - y])), glass, 0, 0.72); top.renderOrder = 2;
      const bot = add(lathe(bulb), glass, 0, 0.06); bot.renderOrder = 2;
      add(lathe([[0, 0], [0.3, 0], [0.32, 0.1], [0.24, 0.2], [0.04, 0.32], [0, 0.32]]), sand, 0, 0.08);
      add(lathe([[0, 0], [0.12, 0.0], [0.26, 0.14], [0.28, 0.2], [0, 0.2]]), sand, 0, 0.9);
      add(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), sand, 0, 0.6);
      for (const y of [0, 1.38]) { add(new THREE.CylinderGeometry(0.48, 0.48, 0.07, 64), gold, 0, y + 0.035); add(new THREE.TorusGeometry(0.48, 0.03, 10, 64), gold, 0, y + (y ? 0.07 : 0), 0, Math.PI / 2); }
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; add(lathe([[0.03, 0], [0.045, 0.1], [0.03, 0.3], [0.04, 0.69], [0.03, 1.08], [0.045, 1.28], [0.03, 1.38]], 16), gold2s, Math.cos(a) * 0.41, 0, Math.sin(a) * 0.41); }
    } else if (what === 'laurel') {
      // the season: a gold laurel wreath around a ruby
      const leaf = new THREE.SphereGeometry(0.1, 16, 10);
      const ruby = new THREE.MeshPhysicalMaterial({ color: '#c2183f', roughness: 0.08, metalness: 0.1, clearcoat: 1, emissive: '#3a0010', emissiveIntensity: 0.4, envMapIntensity: 1.6 });
      for (const side of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI / 2 + side * (0.25 + i * 0.29), r = 0.62;
          const x = Math.cos(a) * r, y = Math.sin(a) * r + 0.75;
          for (const off of [-1, 1]) {
            const m = add(leaf, i % 2 ? gold : gold2, x + Math.cos(a) * off * 0.08, y + Math.sin(a) * off * 0.08, 0);
            m.scale.set(0.55, 1.5, 0.28);
            m.rotation.z = a + side * 0.5 * off + (side > 0 ? 0.6 : -0.6);
          }
        }
        add(new THREE.TorusGeometry(0.62, 0.018, 8, 64, 2.6), gold2, 0, 0.75, -0.02, 0, 0, side > 0 ? -Math.PI / 2 + 0.2 : Math.PI / 2 - 0.2 - 2.6 + Math.PI);
      }
      add(new THREE.OctahedronGeometry(0.17, 1), ruby, 0, 0.12, 0.05).scale.set(1, 1.15, 0.6);
      add(new THREE.TorusGeometry(0.15, 0.025, 10, 40), gold, 0, 0.12, 0.02);
    } else {
      // the Club: a gold trophy cup on a dark wooden base
      const wood = new THREE.MeshPhysicalMaterial({ color: '#3a1a0c', roughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.1 });
      add(new THREE.BoxGeometry(0.8, 0.22, 0.6), wood, 0, 0.11);
      add(new THREE.BoxGeometry(0.62, 0.05, 0.44), gold, 0, 0.245);
      add(lathe([[0, 0], [0.22, 0], [0.2, 0.04], [0.08, 0.1], [0.05, 0.34], [0.1, 0.4], [0.06, 0.44], [0, 0.44]]), gold2s, 0, 0.27);
      add(lathe([[0, 0.06], [0.2, 0.14], [0.32, 0.32], [0.38, 0.56], [0.4, 0.7], [0.44, 0.7], [0.42, 0.56], [0.36, 0.3], [0.24, 0.1], [0.08, 0.01], [0, 0]]), golds, 0, 0.7);
      add(new THREE.TorusGeometry(0.43, 0.025, 10, 64), gold, 0, 1.4, 0, Math.PI / 2);
      for (const side of [-1, 1]) add(new THREE.TorusGeometry(0.16, 0.035, 12, 32, Math.PI * 1.2), gold, side * 0.42, 1.07, 0, 0, 0, side > 0 ? -Math.PI * 0.6 : Math.PI * 0.4);
      add(new THREE.SphereGeometry(0.07, 16, 10), new THREE.MeshPhysicalMaterial({ color: '#c2183f', roughness: 0.1, clearcoat: 1, envMapIntensity: 1.5 }), 0, 1.0, 0.36);
    }
    // the meshes share materials; dispose them all with the group
    g.userData.dispose = () => g.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
    return g;
  }
  // A modelled piece made from one picture is a relief: broad from one side, thin from the other.
  // Returns which way it is meant to be seen ('front': from +z; 'side': from x, as the relief
  // knights, with ahead the way its head points along z), or null for a piece in the round.
  function reliefOf(g) {
    if (!g.userData || !g.userData.modelled) return null;
    g.updateMatrixWorld(true);
    const v = new THREE.Vector3(), pts = [];
    let y0 = Infinity, y1 = -Infinity;
    g.traverse((m) => {
      const pos = m.isMesh && m.geometry.attributes.position;
      if (!pos) return;
      const step = Math.max(1, Math.floor(pos.count / 4000));
      for (let i = 0; i < pos.count; i += step) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); pts.push(v.x, v.y, v.z); if (v.y < y0) y0 = v.y; if (v.y > y1) y1 = v.y; }
    });
    // the figure above its plinth: the round plinth would make every piece look round
    const cut = y0 + (y1 - y0) * 0.4, xs = [], zs = [];
    for (let i = 0; i < pts.length; i += 3) if (pts[i + 1] > cut) { xs.push(pts[i]); zs.push(pts[i + 2]); }
    if (xs.length < 50) return null;
    const span = (a) => { a.sort((p, q) => p - q); return a[Math.floor(a.length * 0.98)] - a[Math.floor(a.length * 0.02)]; };
    const mean = (a) => a.reduce((t, x) => t + x, 0) / a.length;
    const mz = mean(zs), dx = span(xs), dz = span(zs);
    if (dz < dx * 0.5) return { face: 'front' };
    if (dx < dz * 0.5) return { face: 'side', ahead: mz - (g.position.z || 0) >= 0 ? 1 : -1 };
    return null;
  }
  function buildSpec(spec, w, h, envFor) {
    const s2 = new THREE.Scene();
    s2.environment = envFor((W.ROOMS[roomId] || W.ROOMS.salon).env);
    s2.environmentIntensity = 0.95;
    const c2 = new THREE.PerspectiveCamera(spec.fov || 24, w / h, 0.05, 640);
    const l = new THREE.DirectionalLight('#fff0dd', 2.2); l.position.set(-3, 6, 5); s2.add(l);
    const r2 = new THREE.DirectionalLight('#ffd9a8', 1.1); r2.position.set(4, 3, -5); s2.add(r2);
    s2.add(new THREE.HemisphereLight('#ffe8d0', '#20120a', 0.4));
    const disposeList = [], look = new THREE.Vector3();
    if (spec.kind === 'pieces' || spec.kind === 'piece') {
      const types = spec.kind === 'piece' ? [spec.type || 'k'] : ['r', 'n', 'b', 'q', 'k', 'p'];
      const sides = spec.kind === 'piece' ? [spec.side || 'w'] : ['w', 'b'];
      // The line-up stands the pieces a square apart. A set of wide figures (a war elephant, a
      // horseman side on) is spread out so that neighbours do not overlap, and seen from further.
      const row = [], box = new THREE.Box3();
      let widest = 0;
      sides.forEach((side, r) => types.forEach((t, i) => {
        const g = P.make(spec.set, t, side, spec.detail);
        g.rotation.y = spec.turn !== undefined ? spec.turn : posedSet(spec.set) ? 0 : t === 'n' ? (side === 'w' ? -1.2 : -1.9) : t === 'b' ? 0.6 : 0;
        g.updateMatrixWorld(true); box.setFromObject(g);
        if (!box.isEmpty()) widest = Math.max(widest, box.max.x - box.min.x);
        row.push([g, i, r]);
        s2.add(g);
      }));
      const wide = spec.kind === 'pieces' ? Math.max(1, (widest + 0.04) / 0.78) : 1;
      // ... and far enough for the piece at each end of the front row to stand inside the picture
      const far = wide > 1 ? Math.max(wide, (1.95 * wide + widest / 2 + 0.05) / (Math.tan((c2.fov * Math.PI) / 360) * (w / h) * 5.95)) : 1;
      for (const [g, i, r] of row) g.position.set((i - (types.length - 1) / 2) * 0.78 * wide, 0, (r ? -0.85 : 0.2) * wide);
      if (spec.kind === 'piece') {
        // framed for the usual height of its kind; a taller figure (a foot soldier for a pawn,
        // an elephant for a rook) is framed whole instead of losing its head
        const all = new THREE.Box3().setFromObject(s2), hb = all.isEmpty() ? 0 : all.max.y, ht = Math.max(P.HEIGHT[types[0]] || 1, hb * 0.9);
        if (spec.level) { const h1 = hb || ht; c2.position.set(0, h1 * 0.5, h1 * 4.2 + 0.8); look.set(0, h1 * 0.5, 0); } else { c2.position.set(0.25 * ht, ht * 0.75, ht * 2.9 + 0.5); look.set(0, ht * 0.48, 0); }
      } else { c2.position.set(0, 1.9 * far, 6.0 * far); look.set(0, 0.55 * far, -0.3 * far); }
      // floor: false leaves the pieces standing on nothing (the menu medals, tools/shoot-art.js)
      if (spec.floor !== false) {
        const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshPhysicalMaterial({ color: '#1e130d', roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.15 }));
        floor.rotation.x = -Math.PI / 2; s2.add(floor); disposeList.push(floor);
      }
      // gild: every surface in polished gold, for the medals' gold pieces
      if (spec.gild) { const gold = new THREE.MeshPhysicalMaterial({ color: spec.gild, metalness: 1, roughness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.12, envMapIntensity: 1.35 }); s2.traverse((m) => { if (m.isMesh) m.material = gold; }); }
      s2.background = null;
    } else if (spec.kind === 'vignette') {
      // A few pieces on a velvet plinth with a gold rim, for menu cards.
      const gold = new THREE.MeshPhysicalMaterial({ color: '#e2b35e', metalness: 1, roughness: 0.24, clearcoat: 0.4 });
      // deep velvet: the colour is kept dark so the plinth reads as cloth, not painted candy
      const felt = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(spec.felt || '#5c1428').multiplyScalar(0.55), roughness: 0.92, sheen: 1, sheenColor: new THREE.Color(spec.sheen || '#b86a80').multiplyScalar(0.6), sheenRoughness: 0.6 });
      const R = spec.r || 1.3;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.12, 72), felt); top.position.y = -0.06;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.055, 18, 120), gold); rim.rotation.x = Math.PI / 2;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.06, R * 0.86, 0.22, 72), gold); base.position.y = -0.23;
      const foot = new THREE.Mesh(new THREE.TorusGeometry(R * 0.86, 0.04, 14, 96), gold); foot.rotation.x = Math.PI / 2; foot.position.y = -0.34;
      for (const m of [top, rim, base, foot]) { s2.add(m); disposeList.push(m); }
      // Props for lesson pictures: board tiles, glowing target rings and arrows lying on the velvet.
      const prop = (it) => {
        const col = new THREE.Color(it.color || '#e2b35e');
        let m;
        if (it.kind === 'tile') {
          m = new THREE.Mesh(new THREE.BoxGeometry(it.size || 0.42, 0.05, it.size || 0.42), new THREE.MeshPhysicalMaterial({ color: it.light ? '#ead6b4' : '#6b3f24', roughness: 0.45, clearcoat: 0.6 }));
          m.position.set(it.x || 0, 0.025, it.z || 0);
        } else if (it.kind === 'ring') {
          m = new THREE.Mesh(new THREE.TorusGeometry(it.r || 0.2, 0.045, 12, 48), new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0.8, metalness: 0.3, roughness: 0.3 }));
          m.rotation.x = Math.PI / 2; m.position.set(it.x || 0, 0.04, it.z || 0);
        } else if (it.kind === 'arrow') {
          const dx = it.x2 - it.x, dz = it.z2 - it.z, len = Math.hypot(dx, dz), head = Math.min(0.26, len * 0.42);
          const mat = new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.3 });
          m = new THREE.Group();
          const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, len - head), mat); shaft.position.z = (len - head) / 2;
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.15, head, 3), mat); tip.rotation.x = Math.PI / 2; tip.position.z = len - head / 2; tip.scale.y = 1;
          m.add(shaft, tip);
          m.position.set(it.x, 0.05, it.z); m.rotation.y = Math.atan2(dx, dz);
        }
        if (m) { s2.add(m); disposeList.push(m); }
      };
      (spec.items || []).forEach((it) => {
        if (it.kind) { prop(it); return; }
        const g = P.make(it.set || setId, it.type || 'k', it.side || 'w', spec.detail);
        g.position.set(it.x || 0, it.y || 0, it.z || 0);
        g.rotation.set(0, it.rot || 0, it.tilt || 0, 'YXZ');
        if (it.scale) g.scale.setScalar(it.scale);
        s2.add(g);
      });
      const tall = Math.max(0.8, ...(spec.items || []).filter((it) => !it.kind).map((it) => (P.HEIGHT[it.type || 'k'] || 1) * (it.scale || 1)));
      c2.fov = spec.fov || 23;
      c2.position.set(0, 1.3 + tall * 0.55, 6.8);
      look.set(0, tall * 0.45 - 0.1, 0);
      s2.background = null;
    } else if (spec.kind === 'lineup') {
      // A whole set on show, as a collector's cabinet shows it: black on the left and white on the
      // right, the king and queen at the back of a shallow arc, on a velvet plinth with a gold rim,
      // in a studio light (a key from above left, a soft fill, two rims behind) that shows the form.
      // A set modelled from pictures (reliefs) turns each piece's face to the front, its knights side on.
      s2.environment = envFor({ wall: '#2b1b13', floor: '#160d09', ceiling: '#22160f', key: '#fff4e4', keyI: 8, window: '#fff1e0', windowI: 3.6, rim: '#ffe0b4', rimI: 6.5, lamp: '#ffc27a', lampI: 6, fill: 0.42 });
      s2.environmentIntensity = 0.85;
      s2.children.filter((o) => o.isLight).forEach((o) => s2.remove(o));
      const key = new THREE.DirectionalLight('#fff1de', 2.7); key.position.set(-4, 7, 6); s2.add(key);
      const fill = new THREE.DirectionalLight('#ffe6c8', 0.45); fill.position.set(6, 2.5, 5); s2.add(fill);
      const rimA = new THREE.DirectionalLight('#ffd7a0', 1.7); rimA.position.set(3.5, 4, -6); s2.add(rimA);
      const rimB = new THREE.DirectionalLight('#ffe9cc', 1.0); rimB.position.set(-4, 3, -6); s2.add(rimB);
      s2.add(new THREE.HemisphereLight('#ffe8d0', '#1a0e08', 0.22));
      const order = spec.order || [['p', 'b'], ['r', 'b'], ['n', 'b'], ['q', 'b'], ['k', 'w'], ['b', 'w'], ['n', 'w'], ['p', 'w']];
      const box = new THREE.Box3(), made = order.map(([t, side], i) => {
        const g = P.make(spec.set, t, side, 'show');
        const rel = reliefOf(g), left = i < order.length / 2;
        let rot = 0;
        if (rel && rel.face === 'side') rot = (left ? 1 : -1) * rel.ahead * Math.PI / 2;
        else if (!rel && !posedSet(spec.set)) rot = t === 'n' ? (left ? 1.2 : -1.2) : t === 'b' ? (left ? -0.6 : 0.6) : 0;
        g.rotation.y = rot; g.updateMatrixWorld(true);
        box.setFromObject(g);
        return { g, rel, w: box.isEmpty() ? 0.6 : Math.min(box.max.x - box.min.x, 1.1), d: box.isEmpty() ? 0.6 : box.max.z - box.min.z, ht: box.isEmpty() ? 1 : box.max.y };
      });
      // in two staggered rows, so neighbours overlap from the front without touching: the king and
      // queen at the back in the middle, the pawns at the front at the ends (spread for wide figures)
      // (spec.slots places a shorter row, as the showroom's small thumbnails use)
      const SLOT = spec.slots || [[-1.7, 0.5], [-1.25, -0.15], [-0.8, 0.45], [-0.35, -0.4], [0.35, -0.4], [0.8, 0.4], [1.25, -0.15], [1.7, 0.5]];
      const k = Math.min(1.35, Math.max(0.9, made.reduce((t, m) => t + m.w, 0) / made.length / 0.6));
      let reach = 0;
      made.forEach((m, i) => {
        const [sx, sz] = SLOT[i] || [0, 0];
        m.g.position.set(sx * k, 0, sz * k);
        reach = Math.max(reach, Math.hypot(sx * k, sz * k) + Math.max(m.w, m.d) / 2);
        s2.add(m.g);
      });
      const gold = new THREE.MeshPhysicalMaterial({ color: '#e2b35e', metalness: 1, roughness: 0.22, clearcoat: 0.4 });
      // seen low across the plinth, velvet's sheen would wash the top out: kept deep and dark
      const felt = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(spec.felt || '#5c1428').multiplyScalar(0.36), roughness: 0.92, sheen: 0.5, sheenColor: new THREE.Color(spec.sheen || '#b86a80').multiplyScalar(0.28), sheenRoughness: 0.7 });
      const R = reach + 0.22;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.12, 96), felt); top.position.y = -0.06;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.06, 18, 160), gold); rim.rotation.x = Math.PI / 2;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.07, R * 0.9, 0.26, 96), gold); base.position.y = -0.25;
      const foot = new THREE.Mesh(new THREE.TorusGeometry(R * 0.9, 0.045, 14, 128), gold); foot.rotation.x = Math.PI / 2; foot.position.y = -0.38;
      for (const m of [top, rim, base, foot]) { s2.add(m); disposeList.push(m); }
      // framed on the row of pieces, seen from a little above (about 13 degrees), the plinth's front
      // rim near the bottom of the picture
      const tall = Math.max(...made.map((m) => m.ht));
      c2.fov = spec.fov || 30;
      // (spec.fit: the narrowest width to height the picture is shown at, when a page crops it, as
      // the website's stage does its 4:3 thumbnail to 50:43; every piece stays inside that crop)
      const tanV = Math.tan((c2.fov * Math.PI) / 360), tanH = tanV * Math.min(w / h, spec.fit || Infinity), el = 0.22;
      look.set(0, tall * 0.4, 0);
      // far enough back that every piece, nearer ones looking bigger, stands inside the picture
      let D = (tall * 0.62) / (tanV * 0.92);
      made.forEach((m) => { D = Math.max(D, m.g.position.z + (Math.abs(m.g.position.x) + m.w / 2) / (tanH * 0.93)); });
      let dist = D / Math.cos(el);
      c2.position.set(0, look.y + dist * Math.sin(el), dist * Math.cos(el));
      if (spec.centre) {
        // (spec.centre: the camera tilts so the pieces and plinth sit in the middle of the picture,
        // as the showroom's thumbnails show them; when they are too tall for it, as a set of tall
        // and wide pieces on its wide plinth can be, it first steps back until they fit)
        const p = new THREE.Vector3(), room = (c2.fov * Math.PI) / 180 * 0.94;
        let hi, lo;
        const span = () => {
          c2.lookAt(look); c2.updateMatrixWorld(true); s2.updateMatrixWorld(true);
          hi = -Infinity; lo = Infinity;
          s2.traverseVisible((o) => {
            const pos = o.isMesh && o.geometry.attributes.position;
            if (!pos) return;
            const step = Math.max(1, Math.floor(pos.count / 3000));
            for (let i = 0; i < pos.count; i += step) {
              p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(c2.matrixWorldInverse);
              const a = Math.atan2(p.y, -p.z);
              if (a > hi) hi = a; if (a < lo) lo = a;
            }
          });
        };
        span();
        for (let i = 0; i < 6 && hi - lo >= room; i++) {
          dist *= ((hi - lo) / room) * 1.02;
          c2.position.set(0, look.y + dist * Math.sin(el), dist * Math.cos(el));
          span();
        }
        const tilt = (hi + lo) / 2, e = Math.atan2(look.y - c2.position.y, c2.position.z - look.z) + tilt;
        if (hi - lo < room) look.set(0, c2.position.y + Math.sin(e) * dist, c2.position.z - Math.cos(e) * dist);
      }
      s2.background = null;
      // a set of reliefs only sways on the live stage, so a piece is never seen edge on
      if (made.some((m) => m.rel)) s2.userData.sway = 0.42;
    } else if (spec.kind === 'emblem') {
      // Small 3D objects for the home strips: a stack of Choco Coins, an hourglass for the day's
      // missions, a laurel wreath for the season and a trophy for the Club. Lit like the pieces.
      const g = buildEmblem(spec.what);
      s2.add(g); disposeList.push(g);
      // polished metal facing the camera mirrors the dark room: a brighter studio and a soft key from the front
      s2.environmentIntensity = 1.9;
      const fk = new THREE.DirectionalLight('#fff3dc', 1.6); fk.position.set(1.5, 2.5, 6); s2.add(fk);
      g.rotation.y = spec.yaw || 0;
      c2.fov = 22;
      const box = new THREE.Box3().setFromObject(g), ce = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
      const half = Math.max(sz.y * 0.5, (sz.x * 0.5) / Math.max(0.5, w / h)) * (spec.what === 'coins' ? 0.92 : 1.04);
      const d = half / Math.tan((c2.fov * Math.PI) / 360) + sz.z * 0.5;
      c2.position.set(ce.x, ce.y + d * 0.22, ce.z + d); look.copy(ce);
      s2.background = null;
    } else if (spec.kind === 'frame' && AV) {
      // a frame for the player's avatar, face on, for the menus (tools/shoot-art.js)
      s2.environment = envFor(AV.STUDIO);
      const f = AV.frame(spec.frame); s2.add(f); disposeList.push(f);
      c2.fov = 18; const d = 1.06 / Math.tan((c2.fov * Math.PI) / 360);
      c2.position.set(0, 0, d); look.set(0, 0, 0);
      s2.background = null;
    } else if (spec.kind === 'avatar' && AV) {
      // An emblem avatar, lit in a warm studio. floor: false is the menus' picture
      // (tools/shoot-art.js) on nothing; otherwise it stands on a velvet plinth, for the
      // Collection's stage. (The animal friends are Blender renders: tools/characters/.)
      s2.environment = envFor(AV.STUDIO);
      const a = AV.make(spec.art, { detail: spec.detail });
      a.rotation.y = spec.yaw === undefined ? (a.userData.portrait ? 0.32 : 0.2) : spec.yaw;
      s2.add(a); disposeList.push(a);
      c2.fov = 18;
      if (spec.floor === false && a.userData.portrait) { c2.position.set(0, 0.5, 6.3); look.set(0, -0.12, 0); }
      else {
        if (spec.floor !== false) {
          const gold = new THREE.MeshPhysicalMaterial({ color: '#e2b35e', metalness: 1, roughness: 0.24, clearcoat: 0.4 });
          const felt = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(spec.felt || '#5c1428').multiplyScalar(0.55), roughness: 0.92, sheen: 1, sheenColor: new THREE.Color(spec.sheen || '#b86a80').multiplyScalar(0.6), sheenRoughness: 0.6 });
          const box = new THREE.Box3().setFromObject(a), y0 = box.min.y, R = 1.0;
          const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.1, 72), felt); top.position.y = y0 - 0.05;
          const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 18, 120), gold); rim.rotation.x = Math.PI / 2; rim.position.y = y0;
          const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.06, R * 0.86, 0.2, 72), gold); base.position.y = y0 - 0.2;
          for (const m of [top, rim, base]) { s2.add(m); disposeList.push(m); }
        }
        // fit everything (bust and plinth, or the emblem) to the view
        const box = new THREE.Box3();
        s2.children.forEach((o) => { if (!o.isLight) box.expandByObject(o); });
        const ce = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
        const half = Math.max(sz.y * 0.5, (sz.x * 0.5) / Math.max(0.5, w / h)) * (spec.floor === false ? 1.12 : 1.08);
        const d = half / Math.tan((c2.fov * Math.PI) / 360);
        c2.position.set(ce.x, ce.y + d * 0.1, ce.z + d); look.copy(ce);
      }
      s2.background = null;
    } else if (spec.kind === 'room') {
      // The room from a seat at the table, with the board set up, for the collection.
      const rm = spec.made || W.room(spec.room);
      s2.add(rm.group); disposeList.push({ userData: { dispose: rm.dispose } });
      s2.environment = envFor(rm.finished ? rm : rm.env);
      if (rm.finished) {   // the board and the pieces are lit as on the table in the game (showRoom, placeLights)
        const k = rm.key || { from: [-6, 14, 7], color: '#ffeedd', power: 2.0 };
        l.position.set(...k.from); l.color.set(k.color); l.intensity = k.power;
        r2.position.set(8, 3, -8); r2.color.set('#ffd6a0'); r2.intensity = RIM;
        s2.environmentIntensity = rm.glow === undefined ? 0.45 : rm.glow;
      }
      s2.background = new THREE.Color(rm.fog);
      s2.fog = new THREE.FogExp2(rm.fog, rm.vista ? rm.fogDensity : Math.min(0.018, rm.fogDensity));
      const cl = new THREE.PointLight(rm.lights.color, rm.lights.chand, 40, 2); cl.position.set(0, 7.2, 0); s2.add(cl);
      s2.add(new THREE.HemisphereLight(rm.hemi[0], rm.hemi[1], Math.max(0, rm.lights.hemi - 0.4)));
      // a room is always shown with its own board and set (its suite)
      const su = W.SUITES[spec.room] || {};
      const rs = spec.set || su.set || setId;
      const b = W.board(spec.board || su.board || boardId, 'white'); s2.add(b); disposeList.push(b);
      let men = [['r', 'w', -3.5, 3.5], ['k', 'w', 0.5, 3.5], ['q', 'w', -0.5, 3.5], ['n', 'w', 1.5, 1.5], ['k', 'b', 0.5, -3.5], ['q', 'b', -0.5, -3.5], ['r', 'b', 3.5, -3.5], ['b', 'b', -1.5, -2.5]];
      if (rm.finished) {   // set for a game, as on the picture of its card
        softGlints(b);
        men = [...'rnbqkbnr'].flatMap((t, i) => [[t, 'w', i - 3.5, 3.5], ['p', 'w', i - 3.5, 2.5], ['p', 'b', i - 3.5, -2.5], [t, 'b', i - 3.5, -3.5]]);
      }
      men.forEach(([t, side, x, z]) => {
        const g = P.make(rs, t, side, 'play'); g.position.set(x, 0, z); if (side === 'b') g.rotation.y = Math.PI; s2.add(g);
      });
      const v = cardView(rm);
      c2.fov = spec.fov || v.fov; c2.position.set(...v.eye); look.set(...v.at);
    } else if (spec.kind === 'board') {
      const b = W.board(spec.board, 'white'); s2.add(b); disposeList.push(b);
      // a board is always shown with the pieces of its own suite
      const bs = spec.set || (W.SUITES[W.suiteOf({ board: spec.board })] || {}).set || setId;
      const g = P.make(bs, 'k', 'w', spec.detail || 'play'); g.position.set(-0.5, 0, 0.5); s2.add(g);
      const g2 = P.make(bs, 'n', 'b', spec.detail || 'play'); g2.position.set(0.5, 0, -0.5); g2.rotation.y = -0.9; s2.add(g2);
      // back far enough that both pieces fit, with the frame and its letters in front
      c2.position.set(3.0, 5.6, 11.2); look.set(0, 0.35, 1.6);
    }
    c2.lookAt(look);
    c2.aspect = w / h; c2.updateProjectionMatrix();
    // everything but the lights turns together on the live stage
    const spin = new THREE.Group();
    s2.children.filter((o) => !o.isLight).forEach((o) => spin.add(o));
    s2.add(spin);
    const dispose = () => {
      disposeList.forEach((o) => {
        if (o.userData && o.userData.dispose) o.userData.dispose();
        else o.traverse((m) => { if (m.geometry) m.geometry.dispose(); });
      });
      // a light that cast shadows (the live stage's key light) owns a shadow map on the GPU
      s2.traverse((o) => { if (o.isLight && o.shadow && o.shadow.map) o.shadow.dispose(); });
    };
    return { scene: s2, camera: c2, look, spin, dispose, room: spec.made || null, rim: r2 };
  }
  // The scene's shaders are compiled first without holding up the page (where the browser can
  // compile in the background), then it is drawn on the next frame.
  function renderSnapshot(spec, w, h) {
    const built = buildSpec(spec, w, h, (style) => W.environment(renderer, style));
    const ready = renderer.compileAsync ? renderer.compileAsync(built.scene, built.camera).catch(() => {}) : Promise.resolve();
    return ready.then(() => new Promise((res) => requestAnimationFrame(() => {
      if (glLost) { built.dispose(); res(null); return; }
      try { drawSnapshot(built, w, h).then(res, () => res(null)); } catch (e) { res(null); }
    })));
  }
  const snapCam = new THREE.PerspectiveCamera(), snapScene = new THREE.Scene();
  // puts a built scene inside a long-lived one, with its sky, fog and reflections
  function holdIn(outer, inner) {
    outer.environment = inner.environment; outer.environmentIntensity = inner.environmentIntensity;
    outer.background = inner.background; outer.fog = inner.fog;
    outer.add(inner);
  }
  function drawSnapshot({ scene: s2, camera: c2, dispose }, w, h) {
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
    const prevT = renderer.toneMapping;
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0); renderer.clear();
    // drawn through one long-lived scene and camera: three keeps a glass (transmission) buffer
    // per scene and camera it has drawn, so a new pair per picture left one behind each time
    snapCam.copy(c2); snapCam.updateMatrixWorld();
    holdIn(snapScene, s2);
    renderer.render(snapScene, snapCam);
    snapScene.remove(s2);
    renderer.setRenderTarget(null);
    renderer.setClearColor('#120a07', 1);
    renderer.toneMapping = prevT;
    // the pictured pieces' meshes and textures (another set's, often) leave the GPU unless the table uses them
    const held = heldBy(s2);
    dispose();
    releaseHeld(held);
    W.trimEnvironments(renderer, 2, [scene.environment]);
    // The pixels are read back without waiting on the GPU where WebGL 2 allows it: the plain
    // read stops the page until the picture is drawn, a long freeze on a slow phone.
    const px = new Uint8Array(w * h * 4);
    const read = renderer.readRenderTargetPixelsAsync
      ? renderer.readRenderTargetPixelsAsync(rt, 0, 0, w, h, px)
      : Promise.resolve().then(() => renderer.readRenderTargetPixels(rt, 0, 0, w, h, px));
    const done = () => rt.dispose();
    return read.then(() => { done(); return encodeSnapshot(px, w, h); }, (e) => { done(); throw e; });
  }
  function encodeSnapshot(px, w, h) {
    // render targets are linear: tone map and encode in the copy, rows flipped
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    // a canvas kept in memory, not on the GPU, so encoding it doesn't wait for the GPU again
    const g = cv.getContext('2d', { willReadFrequently: true }), img = g.createImageData(w, h), out = img.data, row = w * 4;
    for (let y = 0; y < h; y++) {
      for (let si = (h - 1 - y) * row, di = y * row, end = di + row; di < end; si += 4, di += 4) {
        out[di] = SNAP_LUT[px[si]]; out[di + 1] = SNAP_LUT[px[si + 1]]; out[di + 2] = SNAP_LUT[px[si + 2]]; out[di + 3] = px[si + 3];
      }
    }
    g.putImageData(img, 0, 0);
    // encoded off the main thread; WebP where the browser can write it, PNG elsewhere
    return new Promise((res) => cv.toBlob((b) => res(b), 'image/webp', 0.92));
  }

  // tooling (apps/website/tools/shoot-tabs.js) builds its own little scenes with the game's parts
  // and draws them as the snapshots are drawn
  if (window.__SHOT) window.__icon = (fn, w, h) => {
    const arrowsOn = (list) => { const m = arrowPlane(1024); paintArrows(m, list); return m; };
    const built = fn({ THREE, K, P, W, renderer, arrows: arrowsOn, buildSpec: (spec) => buildSpec(spec, w, h, (style) => W.environment(renderer, style)), envFor: (style) => W.environment(renderer, style) });
    return drawSnapshot(built, w, h).then((b) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }));
  };

  // ------------------------------------------------------------------ live stage
  // The museum card's model: the same little scene as the card picture, drawn live by a
  // second, small renderer at up to 2x resolution and turning slowly. Dragging turns it, a
  // pinch or the wheel brings it closer. One renderer is kept and moved from card to card: a
  // new GPU context for every card would leave the old ones' state on the shared piece meshes.
  let stageR = null, stageOn = null;
  const stageCam = new THREE.PerspectiveCamera(), stageScene = new THREE.Scene();
  function stageRenderer() {
    if (stageR) return stageR;
    let r;
    try {
      r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__SHOT });
    } catch (e) { return null; }
    if (!r.getContext()) return null;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    safeCompileAsync(r);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setClearColor(0x000000, 0);
    r.domElement.className = 'live3d';
    r.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (stageOn) stageOn.stop();
      W.resetEnvironments(r);
      if (stageR === r) stageR = null;   // the next card makes a fresh one
    });
    stageR = r;
    return r;
  }
  // host: the element to fill; spec: as for snapshot; aspect: the width/height the spec's
  // camera was framed for, so a narrower stage backs off instead of cropping the sides.
  function stage(host, spec, aspect) {
    const r = stageRenderer();
    if (!r) return null;
    if (stageOn) stageOn.stop();
    const cv = r.domElement;
    host.appendChild(cv);
    let built = null, base = null, fitK = 1, yaw = 0, zoom = 1, idleAt = 0, last = 0, loop = 0, pinchD = 0, drag = null, shown = false, sway = 0, phase = 0;
    // The stage draws at most about 2.4 million pixels (a big card on a 2x screen was drawing
    // 3.5 million, with a whole room in it), and gives up resolution in steps, never below 1x,
    // while its frames keep coming slower than about 40 fps.
    let scale = 1, slow = 0, slowN = 0;
    const pts = new Map();
    function size() {
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      // phones draw at 1.5x: a second full-size drawing buffer at 3x is a lot of GPU memory
      const budget = Math.sqrt(2.4e6 / (w * h));
      r.setPixelRatio(Math.max(1, Math.min(coarse ? 1.5 : 2, window.devicePixelRatio || 1, budget) * scale));
      r.setSize(w, h, false);
      fitK = Math.max(1, (aspect || w / h) / (w / h));
      if (built) {
        // a room's own walls are close behind the eye: there a narrow stage gets a wider lens
        // instead, so the live view lies exactly over the card's picture and goes on above and below it
        if (built.room) { built.camera.fov = Math.atan(Math.tan(lens * Math.PI / 360) * fitK) * 360 / Math.PI; fitK = 1; }
        built.camera.aspect = w / h; built.camera.updateProjectionMatrix();
      }
    }
    let asked = 0, lens = 24;
    function show(sp, asp) {
      if (asp) aspect = asp;
      const nth = ++asked;
      if (sp.kind === 'room' && !sp.made && finished(sp.room)) {
        // the picture on its card stays up until the finished room and its pieces are in; on a stage that
        // goes from item to item (the website's) the one before steps aside for that picture
        if (built) {
          if (loop) { cancelAnimationFrame(loop); loop = 0; }
          drop(built); built = null; stageScene.clear();
          r.setClearColor(0x000000, 0); r.clear();   // (a room's own backdrop colour would stay set)
          shown = false; host.classList.remove('live');
        }
        Promise.all([RF.load(sp.room, coarse ? 1 : 0)].concat(setsOf(sp).map((x) => P.pending(x) && P.ready(x)))).then(([kit]) => {
          if (stopped || nth !== asked) return;
          show(kit ? Object.assign({}, sp, { made: RF.make(kit, W.ROOMS[sp.room]) }) : sp);
        });
        return;
      }
      if (loop) { cancelAnimationFrame(loop); loop = 0; }
      const prev = built;
      const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
      built = buildSpec(sp, w, h, (style) => (style.finished ? style.environment(r) : W.environment(r, style)));
      if (prev) drop(prev);   // after the new one is built, so what both use stays on the GPU
      base = built.camera.position.clone(); lens = built.camera.fov;
      // a soft contact shadow under the pieces; rooms are lit by their own lamps
      const keyL = built.scene.children.find((o) => o.isDirectionalLight);
      if (built.room) { tableShadow(keyL); built.spin.traverse((m) => { if (m.isMesh) m.receiveShadow = true; }); }
      // (in a finished room only the eye moves, so its shadow is drawn once)
      r.shadowMap.autoUpdate = !built.room; r.shadowMap.needsUpdate = true;
      r.toneMappingExposure = built.room ? 1 : 1.1;   // the drawn card pictures are graded 10% brighter too
      if (keyL && sp.kind !== 'room') {
        keyL.castShadow = true;
        keyL.shadow.mapSize.set(1024, 1024);
        Object.assign(keyL.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 });
        keyL.shadow.bias = -0.0004; keyL.shadow.normalBias = 0.02; keyL.shadow.radius = 4;
        built.spin.traverse((m) => { if (m.isMesh) m.receiveShadow = true; });
      }
      yaw = 0; zoom = 1; idleAt = 0; last = 0; slowN = 0;
      // a set of reliefs sways a little either side instead of turning round (see buildSpec)
      sway = built.scene.userData.sway || 0; phase = 0;
      size();
      // a modelled set whose pack is still on its way stands in coded pieces; once it is in, the
      // item is built again, seen from where the visitor left it
      const waiting = setsOf(sp).filter((x) => x && P.pending(x));
      if (waiting.length && !built.room) {
        const was = built;
        Promise.all(waiting.map((x) => P.ready(x))).then(() => {
          if (built !== was || stopped) return;
          const y = yaw, z = zoom; show(sp); zoom = z; yaw = sway ? Math.max(-sway, Math.min(sway, y)) : y;
        });
      }
      // the card's picture stays up while the model's shaders compile in the background
      const mine = built, go = () => { if (built === mine && !stopped && !loop) loop = requestAnimationFrame(tick); };
      if (r.compileAsync) mine.compiling = r.compileAsync(built.scene, built.camera).catch(() => {}).then(() => { mine.compiling = null; go(); });
      else go();
    }
    // A scene still compiling is freed only once three.js has finished with it; freeing it
    // mid-compile throws inside three when the visitor flips quickly between items.
    // Whatever the old item's materials used and the new one doesn't comes off the GPU too.
    function drop(b) {
      const free = () => {
        const old = heldBy(b.scene);
        b.dispose();
        // kept: what the next item and the table itself use (a dispose frees it in both renderers)
        const keep = { tex: texturesOf(scene), geo: geometriesOf(scene) };
        if (built && built !== b) { texturesOf(built.scene, keep.tex); geometriesOf(built.scene, keep.geo); }
        releaseTextures(old.tex, keep.tex); releaseGeometries(old.geo, keep.geo);
        W.trimEnvironments(r, 1, built && built !== b ? [built.scene.environment] : []);
      };
      if (b.compiling) b.compiling.then(free); else free();
    }
    function tick(now) {
      loop = 0;
      if (!cv.isConnected || stageR !== r) { stop(); return; }
      const gap = last ? now - last : 16;
      const dt = Math.min(0.05, gap / 1000);
      last = now;
      if (!window.__SHOT && !document.hidden && scale > 0.6) {
        slow = slowN ? slow * 0.92 + gap * 0.08 : gap;
        if (++slowN >= 45 && slow > 25) { scale -= 0.2; slowN = 0; size(); }
      }
      if (!drag && pts.size === 0 && now > idleAt && animations && !window.__SHOT) {
        if (sway) { phase += dt * 0.45; yaw += (sway * Math.sin(phase) - yaw) * Math.min(1, dt * 1.5); } else yaw += dt * 0.35;
      }
      const eye = built.camera.position.copy(base).sub(built.look).multiplyScalar(zoom * fitK);
      // the sky, the river and the reflections of a finished room keep still: there the eye goes round
      if (built.room) eye.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw); else built.spin.rotation.y = yaw;
      eye.add(built.look);
      built.camera.lookAt(built.look);
      if (built.room) { built.camera.updateMatrixWorld(); built.room.cull(built.camera); calmRim(eye, built.rim); if (animations) built.room.update(now / 1000); }
      stageCam.copy(built.camera); stageCam.updateMatrixWorld();   // one scene and camera for every item: see snapCam
      if (built.scene.parent !== stageScene) { stageScene.clear(); holdIn(stageScene, built.scene); }
      r.render(stageScene, stageCam);
      if (!shown) { shown = true; host.classList.add('live'); }
      loop = requestAnimationFrame(tick);
    }
    const hold = () => { idleAt = performance.now() + 3500; };   // auto-turn waits after a touch
    const down = (e) => {
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      cv.setPointerCapture(e.pointerId);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinchD = Math.hypot(a[0] - b[0], a[1] - b[1]); drag = null; } else drag = { x: e.clientX };
      hold();
    };
    const move = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && pinchD) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        zoom = Math.min(1.5, Math.max(0.5, zoom * (pinchD / d))); pinchD = d;
      } else if (drag) { yaw += (e.clientX - drag.x) * 0.012; drag.x = e.clientX; if (sway) yaw = Math.max(-sway, Math.min(sway, yaw)); }
      hold();
    };
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinchD = 0; if (!pts.size) drag = null; hold(); };
    const wheel = (e) => {
      e.preventDefault();
      const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 4 : 1);
      zoom = Math.min(1.5, Math.max(0.5, zoom * Math.exp(Math.max(-120, Math.min(120, px)) * 0.0015)));
      hold();
    };
    cv.addEventListener('pointerdown', down);
    cv.addEventListener('pointermove', move);
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', wheel, { passive: false });
    const ro = new ResizeObserver(size); ro.observe(host);
    let stopped = false;
    function stop() {
      if (stopped) return;
      stopped = true;
      if (loop) cancelAnimationFrame(loop);
      loop = 0;
      ro.disconnect();
      cv.removeEventListener('pointerdown', down);
      cv.removeEventListener('pointermove', move);
      cv.removeEventListener('pointerup', up);
      cv.removeEventListener('pointercancel', up);
      cv.removeEventListener('wheel', wheel);
      if (built) { drop(built); built = null; }
      stageScene.clear(); stageScene.environment = stageScene.background = stageScene.fog = null;
      if (cv.parentNode === host) host.removeChild(cv);
      host.classList.remove('live');
      if (stageOn === api) stageOn = null;
    }
    const api = { show, stop };
    stageOn = api;
    show(spec);
    return api;
  }

  // ------------------------------------------------------------------ boot
  // the caller's room, board and set straight away, so nothing is built twice
  const look0 = opts.look || {};
  if (look0.set && P.SETS[look0.set]) setId = look0.set;
  firstRoom(look0.room || 'salon');
  loadBoard(look0.board || 'walnut');
  shadowQuality();
  resize();
  applyCamera();

  // ------------------------------------------------------------------- API
  return {
    three: { renderer, scene, camera, get room() { return room; } },
    // resolves when the table has drawn its first frame (shaders compiled, nothing frozen)
    ready: () => new Promise((r) => { if (drawnOnce) r(); else { readyWaits.push(r); requestRender(); } }),
    setBoard(pieces, captured) {
      endCine(false, true);
      dropLater();
      winBack();
      if (mate) { mateBack(); mate = null; if (stormWait === -1) stormWait = 0; }
      // an effect that still has hold of a piece lets go of it
      for (const s of sprites) if (s.anim) { if (s.anim.take) s.anim.take.drop(); if (s.anim.skin) s.anim.skin.off(); }
      sprites.forEach(dropSprite);
      sprites = pieces.map(([sq, piece]) => makeSprite(piece, sq));
      warm();
      for (const s of sprites) s.selected = s.sq === selectedSq;
      settleGrave(captured);
      dragging = null;
      requestRender();
    },
    setHighlights(h) {
      highlights = h || {};
      selectedSq = highlights.selected === undefined ? -1 : highlights.selected;
      for (const s of sprites) s.selected = s.sq === selectedSq && !s.anim;
      drawHighlights();
      requestRender();
    },
    setArrows(list) { arrows = list || []; drawArrows(); requestRender(); },
    // board and piece items from the catalog: { board: id } and { set: id }
    setTheme(board, pieces) {
      if (board) loadBoard(board.board || 'walnut');
      if (pieces) loadSet(pieces.set || 'regency');
      requestRender();
    },
    // Gets another look ready behind the one shown, so that a later setRoom/setTheme to it is quick. Nothing
    // of it is drawn. First its packs are fetched (`files`: that and no more), then they are unpacked and the
    // board's textures painted. A room takes up to 40 MB of memory until it is shown.
    prepare(look, files) {
      look = look || {};
      try {
        if (files) { if (look.room !== roomId && finished(look.room)) RF.ahead(look.room); P.ahead(look.set); return; }
        if (look.room && look.room !== roomId) { if (!finished(look.room)) W.room(look.room).dispose(); else if (!early || early.id !== look.room) early = kitOf(look.room); }
        if (look.board && look.board !== boardId) W.board(look.board, labelSide).userData.dispose();
        if (P.pending(look.set)) P.ready(look.set);
        else if (look.set && P.SETS[look.set]) for (const t of ['k', 'q', 'r', 'b', 'n', 'p']) for (const sd of (P.SETS[look.set].piecesB || P.SETS[look.set].sided || P.SETS[look.set].bySide) ? ['w', 'b'] : ['w']) P.geometry(look.set, t, fullDetail ? 'show' : 'play', sd);
      } catch (e) { /* a look that fails here fails again, visibly, when it is shown */ }
    },
    // resolves once the room shown is the best there is of it (its finished version, where it has one)
    roomReady: async () => { for (let i = 0; i < 400 && (holding || !isRoom(roomId) || (finished(roomId) && !room.finished)); i++) await new Promise((r) => setTimeout(r, 50)); return !!(room && room.finished); },
    setRoom(r) { if (r && EL && (r.room || 'salon') !== roomId) EL.clear(); if (r) loadRoom(r.room || 'salon', r.wait); particles = particles.filter((p) => p.kind !== 'mote'); requestRender(); },
    setFx(f) { fx = Object.assign({}, fx, f); if (!attract) requestRender(); },
    // resolves once the equipped effects are ready to play smoothly, at most ms later (the Collection's previews wait for it)
    fxReady: (ms) => new Promise((done) => {
      const end = performance.now() + (ms || 1500), look = () => {
        if (!EL || attract || armed === armKey() || performance.now() > end) return done();
        if (!arming && !glLost) { clearTimeout(armTimer); armTimer = 0; arm(); }
        setTimeout(look, 50);
      };
      look();
    }),
    setCaptureEffects(on) { captureFxOn = on; },
    // the room's element effects (Settings, Dramatic effects)
    setElements(on) { elementsOn = !!on; if (!on && EL) EL.clear(); },
    // plays one now, for developer mode and screenshots: ('strike', 'fire', sq) or ('storm', 'petals', sq)
    playElement(type, kind, sq) {
      if (!EL) return;
      const x = sq >= 0 ? sqX(sq) : 0, z = sq >= 0 ? sqZ(sq) : 0, el = element();
      if (type === 'storm') EL.storm(kind, x, z, { colors: kind === 'petals' ? el.petals : null, el });
    },
    setQuality(q) {
      q = q === 'low' ? 'low' : 'high';
      if (q === quality) return;   // settings are re-applied on every change
      quality = q;
      buildComposer();
      shadowQuality();
      lastW = 0; resize();
    },
    // 0 (full detail) to 5; the table also changes it by itself when frames run late
    perf: () => perf,
    stats: () => ({ frames: stats.frames, drawMs: stats.drawMs, perf }),
    setPerf,
    setFullDetail,
    setAnimations(on) { animations = on; if (!on) particles = []; requestRender(); },
    // The free camera after a game: true leaves the seat (returns the room's name, or null
    // when it can't), false glides back to it (or jumps, when instant). onExplore(on) reports every change, including
    // the ones the table makes itself (a new game, the home screen).
    explore(on, instant) { if (on) return startFly() ? room.def.name : null; stopFly(!!instant); return null; },
    exploring: () => fly.on,
    // The player's zoom: zoomBy(k) brings the camera closer (k < 1) or backs it off (k > 1);
    // zoom() reports where it is, with the limits, so the buttons can grey out at either end.
    zoomBy,
    zoom: () => ({ now: cam.tZoom, min: ZOOM_MIN, max: ZOOM_MAX }),
    // Home-screen showcase: a low, slowly circling view across the board, or one the page frames
    // itself ({ horizon, aim, lens }, see frameShow).
    setAttract(on, instant, frame) {
      stopFly(true); if (on) { winBack(); mateBack(); dropLater(); cheerOff(); if (EL) EL.calm(); }
      if (cam.intro) endIntro(true);
      attract = on; show = on && frame || null; showT = 0;
      cam.tLow = 0; if (instant || !animations) cam.low = 0;
      if (on) { takePose(); cam.tZoom = 1; }
      else { cam.tLookY = 0; cam.tFov = LENS; cam.tTurn = 0; }
      cam.tLookZ = 0;
      if (instant || !animations) {
        cam.pitch = cam.tPitch; cam.lookY = cam.tLookY; cam.lookZ = 0; cam.zoom = cam.tZoom; cam.fov = cam.tFov; cam.turn = cam.tTurn;
        if (show) cam.yaw = cam.tYaw;
      }
      requestRender();
    },
    // Screen space the HUD covers, in CSS px; the board is fitted into what is left.
    setInsets(ins, instant) {
      Object.assign(cam.tIns, { top: 0, right: 0, bottom: 0, left: 0 }, ins || {});
      if (instant || !animations) Object.assign(cam.ins, cam.tIns);
      requestRender();
    },
    // side: 'white' | 'black'; preset: 'player' | 'top' | 'low'
    setView(side, preset, instant) {
      stopFly(true); dropMate();
      if (cam.intro) endIntro(true);
      if (side !== labelSide) {
        labelSide = side; if (boardMesh) boardMesh.userData.relabel(side); placeTrays(); relayoutGrave(); placeClock(); clockKey = ''; placeLights(side);
        // a set that faces the viewer turns round with the board
        if (facesViewer(setId)) for (const s of sprites) if (!s.anim && !s.grave && !s.pose) { s.yaw = baseYaw(s.piece, s.sq); placeSprite(s); }
      }
      const room2 = preset === 'room' ? roomSeat() : null;
      attract = false; show = null; cam.tLookY = room2 ? room2.lookY : 0; cam.tLookZ = 0; cam.tZoom = 1; cam.tFov = room2 ? room2.fov : LENS; cam.tTurn = 0; cam.tLow = room2 ? 1 : 0; drawHighlights();
      let yaw = side === 'black' ? Math.PI : 0;
      while (yaw - cam.yaw > Math.PI) yaw -= TAU;
      while (cam.yaw - yaw > Math.PI) yaw += TAU;
      cam.tYaw = yaw;
      cam.tPitch = preset === 'top' ? 1.5 : room2 ? room2.pitch : portraitNow() ? 1.08 : 0.8;
      if (instant || !animations) { cam.yaw = cam.tYaw; cam.pitch = cam.tPitch; cam.zoom = 1; cam.lookY = cam.tLookY; cam.lookZ = 0; cam.fov = cam.tFov; cam.turn = 0; cam.low = cam.tLow; endIntro(); }
      requestRender();
    },
    // A closer camera for showing an item off: { pitch, zoom, lookY, lookZ }, each optional.
    // Pitch, zoom and height are what the player can still change by dragging and pinching.
    setFocus(f, instant) {
      f = f || {};
      if (f.pitch !== undefined) cam.tPitch = f.pitch;
      if (f.zoom !== undefined) cam.tZoom = Math.max(ZOOM_MIN, f.zoom);
      if (f.lookY !== undefined) cam.tLookY = f.lookY;
      if (f.lookZ !== undefined) cam.tLookZ = f.lookZ;
      if (instant || !animations) { cam.pitch = cam.tPitch; cam.zoom = cam.tZoom; cam.lookY = cam.tLookY; cam.lookZ = cam.tLookZ; }
      requestRender();
    },
    // Sweeping camera move into the player's seat at the start of a game.
    // done() runs once the camera is in the seat (at once when there is no tour), so the
    // game waits for the opening shot. Returns how long the tour lasts in ms (0 for none).
    intro(done) {
      stopFly(true); winBack(); mateBack(); mate = null;
      stormWait = 0;
      dropLater(); cheerOff();
      if (EL) EL.clear();
      if (introDone) { const cb = introDone; introDone = null; cb(); }
      if (!animations || reducedMotion() || !room) { cam.intro = null; cam.free = 0; if (done) done(); return 0; }
      // the tour starts looking out the way White faces (where the landmark stands), whichever
      // side the player takes, and goes once round to the seat
      const fYaw = 0.1;
      let endYaw = cam.tYaw;
      while (endYaw - fYaw < 1.5 * Math.PI) endYaw += TAU;
      while (endYaw - fYaw > 2.5 * Math.PI) endYaw -= TAU;
      cam.yaw = fYaw;
      cam.intro = { start: performance.now(), dur: INTRO_DUR, keys: introKeys(fYaw, endYaw, room.outdoor, room.vista) };
      cam.tYaw = endYaw;
      introDone = done || null;
      stepIntro(performance.now());
      requestRender();
      return INTRO_DUR;
    },
    skipIntro() { if (cam.intro) endIntro(true); },
    introPlaying: () => !!(cam.intro && cam.intro.keys),
    // o.quick: a bare move (low clock); o.cinema === false: no capture scene (lessons, puzzles,
    // online games); o.onImpact: called at the scene's moment of capture. Returns true when a
    // capture scene plays, so the caller can hold the clocks for it.
    animateMove(info, done, o) {
      if (cine) endCine(true);
      const now = performance.now();
      const quick = o && o.quick;
      const mover = sprites.find((s) => s.sq === info.from && !s.dead);
      const victim = info.capturedSq >= 0 ? sprites.find((s) => s.sq === info.capturedSq && s !== mover && !s.dead) : null;
      // Found before anything moves: in Chess960 the king can land on the rook's own square.
      const castleRook = info.rook ? sprites.find((s) => s.sq === info.rook[0] && s !== mover && !s.dead) : null;
      const finish = () => { if (done) done(); };
      const capturer = info.mover > 0 ? 1 : -1;
      const graveIdx = graveyard.filter((g) => g.cap === capturer).length;
      if (mover) mover.selected = false;
      const toGrave = (v) => {
        sprites = sprites.filter((s) => s !== v);
        const [gx, gz] = gravePos(capturer, graveIdx);
        v.x = gx; v.z = gz; v.scale = 0.72; v.yaw = graveYaw(capturer); v.sq = -1; v.grave = true; v.y = 0; v.dead = false; v.cap = capturer; v.gi = graveIdx;
        graveyard.push(v); placeSprite(v);
      };
      if (!animations || !mover) {
        if (victim) toGrave(victim);
        if (mover) { mover.sq = info.to; mover.x = sqX(info.to); mover.z = sqZ(info.to); mover.y = 0; if (info.promo) { mover.piece = info.promo; rebuildSprite(mover); } placeSprite(mover); }
        if (castleRook) { const r = castleRook; r.sq = info.rook[1]; r.x = sqX(r.sq); r.z = sqZ(r.sq); placeSprite(r); }
        requestRender(); finish();
        return;
      }
      const cinema = !quick && captureFxOn && !(o && o.cinema === false);
      const rook = cinema ? castleRook : null;
      if (rook) {
        mover.sq = info.to; rook.sq = info.rook[1];
        startCastle(info, mover, rook, finish, o);
        return true;
      }
      const scene = victim && cinema && sceneFor(victim.piece);
      if (scene) {
        mover.sq = info.to;
        startCine(scene, info, mover, victim, gravePos(capturer, graveIdx), graveYaw(capturer), toGrave, finish, o);
        return true;
      }
      const knight = kindOf(info.mover) === 2;
      const dist = Math.hypot(sqX(info.to) - mover.x, sqZ(info.to) - mover.z);
      // with a trail on, the grander pieces travel a touch slower so their trail can be seen
      const showy = fx.trail && !quick ? ({ 1: 160, 2: 90, 3: 40 })[TRAIL_LEVEL[kindOf(info.mover)] || 3] : 0;
      const dur = (dist < 0.6 ? 130 : Math.min(300, 200 + dist * 14) + (knight ? 50 : 0)) + showy;
      mover.tp = mover.way = null;
      const landX = sqX(info.to), landZ = sqZ(info.to);
      mover.anim = { type: 'move', start: now, dur, quick, fx: mover.x, fz: mover.z, fy: mover.y, tx: landX, tz: landZ,
        arc: dist < 0.6 ? 0 : knight ? 0.6 : 0.16, promoteTo: info.promo || 0, done: finish,
        land: () => { if (!victim && !quick) spawn('dust', landX, 0.02, landZ, ['#fff2dc'], 7); } };
      mover.sq = info.to;
      if (victim) {
        victim.dead = true;
        const [gx, gz] = gravePos(capturer, graveIdx);
        const vx = victim.x, vz = victim.z;
        const impact = now + dur * 0.8;
        const kind = !quick && captureFxOn && EL && elementsOn && !(o && o.elements === false) && victim.obj ? takenBy() : null;
        if (!kind && !quick && captureFxOn && fx.capture && fx.capture.kind !== 'none') {
          later(() => spawn(fx.capture.kind, vx, 0.4, vz, fx.capture.colors, fx.capture.kind === 'sparks' ? 46 : 30), Math.max(0, impact - performance.now()));
        }
        // without a scene (lessons, puzzles, online games) the effect takes it in the blink the move leaves
        const L = Math.hypot(vx - mover.x, vz - mover.z) || 1, take = kind && EL.take(kind, { obj: victim.obj, key: cutKey(victim), m: mover, x: vx, z: vz, dx: (vx - mover.x) / L, dz: (vz - mover.z) / L, P: 0.5, L: 3, life: 300, el: element(), form: strikeForm(), colors: strikeColors(kind) });
        if (take) victim.anim = { type: 'taken', start: now, hit: impact - now, dur: impact - now + 900, take, x: vx, z: vz, gx, gz, yaw: victim.yaw, gYaw: graveYaw(capturer), done: () => toGrave(victim) };
        else victim.anim = { type: 'grave', start: impact, dur: quick ? 220 : 560, fx: vx, fz: vz, tx: gx, tz: gz, fyaw: victim.yaw, done: () => toGrave(victim) };
      }
      if (castleRook) {
        const r = castleRook;
        r.anim = { type: 'move', start: now + 80, dur, quick, fx: r.x, fz: r.z, fy: 0, tx: sqX(info.rook[1]), tz: sqZ(info.rook[1]), arc: 0.34 }; r.sq = info.rook[1];
      }
      requestRender();
      return false;
    },
    skipCapture: skipCine,
    capturePlaying: () => !!cine,
    // true while a win storm plays (the result card waits for it)
    storming: () => celebrating(),
    // ends the celebration now (the king lands, any storm calms)
    calm: calmAll,
    // o.storm: a real game won, so the room's storm plays too (10 s; a tap calms it)
    celebrate(kind, loserSq, kingSqs, winnerSq, o) {
      const now = performance.now();
      if (kind === 'win') {
        if (win) winBack(); else dropMate();   // a win played again starts from the seat
        const k = loserSq >= 0 ? sprites.find((s) => s.sq === loserSq && !s.dead) : null;
        const w = winnerSq >= 0 ? sprites.find((s) => s.sq === winnerSq && !s.dead) : null;
        // a real game's end: the beaten king's fall (see startMate); the storm and the
        // victory effect wait for it to land
        const drama = !!(k && animations);
        let hit = 0;
        const storm = o && o.storm && EL && elementsOn && animations && stormKind();
        const go = () => {
          stormWait = 0;
          const el = element(), own = !!(fx.victory && fx.victory.storm), L = loserSq >= 0 ? [sqX(loserSq), sqZ(loserSq)] : [0, 0];
          // who stands on the table, and how tall: sparks leap to the crowns, ice and petals leave them free
          const men = sprites.filter((s) => s !== w && !s.dead && s.obj && Math.max(Math.abs(s.x), Math.abs(s.z)) < 4.1).map((s) => ({ x: s.x, z: s.z, h: EL.height(s.obj), own: !!w && Math.sign(s.piece) === Math.sign(w.piece) }));
          // for a calmer player, the same warm light whatever the effect
          // (behind the table, as the seat sees it: the camera may be circling the king just now)
          const yaw = mate && mate.saved ? mate.saved.yaw : cam.tYaw;
          EL.storm(wonBy(), w ? w.x : 0, w ? w.z : 0, { colors: stormColors(own), form: stormForm(), el, back: Math.atan2(-Math.sin(yaw), -Math.cos(yaw)), kx: L[0], kz: L[1], top: w && w.obj ? EL.height(w.obj) : 1.7, men, tall: portraitNow() });
          // the light gathers on the winner's king at the height of it
          later(() => { if (w && !w.dead && !w.anim) { w.anim = { type: 'glow', start: performance.now(), dur: 1800 }; requestRender(); } }, 6500);
          stormHint = true;
        };
        const side = () => (k && k.anim && k.anim.turn ? Math.sign(k.anim.turn) : 1);
        if (storm) {
          if (drama) stormWait = -1; else { go(); startWin(200, side()); cheerOn(now); }   // with the fall, it starts as the king lands (mateStep)
          stormHint = true;
          clearTimeout(skipTimer); skipTimer = setTimeout(() => showSkip(true), drama ? 600 : 1200);
        }
        if (drama) hit = startMate(k, w, () => { mateWave(k, w); if (stormWait === -1) { go(); startWin(750, side()); cheerOn(performance.now()); } }, o);
        // no animations: he is simply turned to face the winner
        else if (k) { k.anim = null; k.pose = null; if (w) k.yaw = Math.atan2(w.x - k.x, w.z - k.z); placeSprite(k); }
        if (w && animations && !drama) w.anim = { type: 'hop', start: now + 300, dur: 520 };
        // without a win of the whole room (a puzzle, a lost game): a small cheer, over the winner's king if there is one
        if (!storm && animations && fx.victory && fx.victory.kind !== 'none') {
          const v = fx.victory;
          const at = w ? [w.x, 1.4, w.z] : [0, 1.2, 0];
          const burst = (dx, dz, delay) => later(() => spawn(v.kind === 'fireworks' ? 'firework' : v.kind === 'petals' ? 'petals' : v.kind === 'sparks' ? 'sparks' : 'confetti', at[0] + dx, at[1] + (v.kind === 'fireworks' ? 2 : 0), at[2] + dz, v.colors, v.kind === 'fireworks' ? 80 : 100), delay + hit);
          if (EL) later(() => EL.cheer(at[0], at[1], at[2], { kind: v.kind, colors: v.colors }), 500 + hit);
          else { burst(0, 0, 500); if (v.kind === 'fireworks') { burst(-2, -1, 900); burst(2, 1, 1300); } if (v.kind === 'confetti') burst(0, 0, 900); }
        }
      } else if (kind === 'draw') {
        for (const sq of kingSqs || []) {
          const k = sprites.find((s) => s.sq === sq && !s.dead);
          if (k) { k.anim = { type: 'glow', start: now, dur: animations ? 1800 : 1 }; if (EL && animations) EL.cheer(k.x, 1.2, k.z, { k: 0.4, kind: 'sparks', colors: ['#ffe6a8', '#ffffff'] }); else spawn('sparks', k.x, 1.2, k.z, ['#ffe6a8', '#ffffff'], 30); }
        }
      }
      requestRender();
    },
    // The game sets the clock ten times a second; the table is drawn again only when what the
    // faces show changes (a second ticks, the turn passes), not on every display frame.
    setClock(state, skin) {
      const was = clockState, wasSkin = clockSkin;
      clockState = state; if (skin) clockSkin = skin;
      if (!was !== !state || clockSkin !== wasSkin) { dressClock(); placeClock(); clockKey = ''; requestRender(); }
      else if (clock.visible && clockShows() !== clockKey) requestRender();
    },
    showcase(on) { attract = !!on; if (on && EL) EL.clear(); requestRender(); },
    // Menu pages blur the room behind them; nothing there needs to move, so the idle frames stop.
    setPaused(on) { paused = !!on; if (!paused) requestRender(); },
    snapshot,
    stage,
    sets: P.list,
    boards: () => W.BOARDS,
    rooms: () => W.ROOMS,
    cancelDrag,
    requestRender,
    // Puts another game's table in place of the chessboard (null brings the chessboard back).
    setAlt(a) {
      if (alt && alt.group) scene.remove(alt.group);
      alt = a || null;
      if (alt && alt.group) scene.add(alt.group);
      boardGroup.visible = pieceGroup.visible = !alt;
      setHover(-1); dirtyShadows(); requestRender();
    },
    resize,
  };
}
if (typeof module !== 'undefined') module.exports = ChacklateScene;
