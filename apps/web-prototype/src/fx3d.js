// The effects kit: what captures and wins are made of (elements3d.js puts them together).
//
//   films    fire, dust and smoke worked out once as real fluids (tools/fx/) and played back on small
//            pictures that face the eye; the room's light and every flash fall on them
//   sparks   streaks and glows that fly, bounce off the board and go out, moved by the graphics card
//   bits     small solid things in the room's light: chips, petals, foil, drops, crystals, ash
//   bolts    lightning
//   traces   what stays on the square for a while: scorch, frost, a puddle, ink, powder, cracks
//   skin     what happens to a piece's own surface: it chars, freezes, turns to stone, is coated in
//            chocolate, glows, dissolves, and it can slump, twist and sink
//   parts    the piece broken into solid parts (break3d.js)
//   lights   flashes that fall on the pieces, the board and the walls
//
// Everything is made once, up front, so its shaders compile with the room's and nothing is allocated
// while an effect plays. A part that has nothing to show is not drawn. Counts follow the table's
// performance level.
function ChacklateFx(THREE, o0) {
  // unseen: a rehearsal is on (see `practice` below)
  let unseen = false; const o = Object.assign({}, o0, { wake() { if (!unseen && o0.wake) o0.wake(); } });
  const TAU = Math.PI * 2, { scene, camera } = o;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp01 = (v) => Math.max(0, Math.min(1, v)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const C = {}, tone = (h) => (h && h.isColor ? h : C[h] || (C[h] = new THREE.Color(h)));
  const floorY = o.floorY || (() => 0), white = new THREE.Color('#ffffff');
  const group = new THREE.Group(); group.name = 'effects'; scene.add(group);
  // how much of everything to draw: 1 at full detail, about a third on Low or a slow phone
  const amount = () => { if (unseen) return 0.004; const l = o.level(); return (o.rich() ? 1 : 0.6) * (l >= 4 ? 0.4 : l >= 3 ? 0.55 : l >= 1 ? 0.8 : 1); };
  const count = (n) => Math.max(1, Math.round(n * amount()));
  const shown = (m, order) => { m.frustumCulled = false; m.renderOrder = order; if (o.reflect) m.layers.enable(o.reflect); group.add(m); return m; };
  const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
  const STEP = 'float fxS(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }';
  const NOISE = `${STEP}
    float fxH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float fxN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(fxH(i), fxH(i + vec3(1,0,0)), f.x), mix(fxH(i + vec3(0,1,0)), fxH(i + vec3(1,1,0)), f.x), f.y), mix(mix(fxH(i + vec3(0,0,1)), fxH(i + vec3(1,0,1)), f.x), mix(fxH(i + vec3(0,1,1)), fxH(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fxB(vec3 p) { return 0.55 * fxN(p) + 0.3 * fxN(p * 2.1 + 3.0) + 0.15 * fxN(p * 4.3 + 7.0); }`;

  // ------------------------------------------------------------------ light
  // The brightest flash of the moment falls on the table through the room's own lamp (scene.js lends it
  // for a frame) and, as `fall`, on films, bits and the walls of a finished room.
  const flashes = [], fall = { at: { value: new THREE.Vector3(0, -50, 0) }, color: { value: new THREE.Color(0, 0, 0) }, k: { value: 1.6 } };
  const sun = { value: new THREE.Color(1, 1, 1) }, sky = { value: new THREE.Color(0.4, 0.4, 0.4) };
  // f: { x, y, z, color, power, rise (ms), hold (ms), fade (ms), flicker, walls, reach (1: a capture's; 3: it lights the whole room's smoke) }
  function flash(f) { const e = Object.assign({ rise: 30, hold: 0, fade: 400, power: 30, color: '#ffffff', flicker: 0, walls: 1, reach: 1, born: clock, life: 0 }, f); e.life = e.rise + e.hold + e.fade; flashes.push(e); return e; }
  const strength = (e) => { const t = clock - e.born; if (t < 0 || t > e.life) return 0; const k = t < e.rise ? t / e.rise : t < e.rise + e.hold ? 1 : Math.pow(1 - (t - e.rise - e.hold) / e.fade, 2); return e.power * k * (e.flicker ? 1 - e.flicker * (0.5 + 0.5 * Math.sin(t * 0.021 + 1.3 * Math.sin(t * 0.0131))) : 1); };

  // ------------------------------------------------------------------ films
  // Three grey pictures in one: how hot, how lit, how dense. wd: squares across a frame at size 1; up: where
  // its middle stands above the foot; loop: it goes round.
  const FILMS = {
    fire: { cols: 8, rows: 8, n: 64, fps: 42, wd: 3.9, up: 1.28, heat: 6.2, max: 22 },
    puff: { cols: 8, rows: 7, n: 56, fps: 36, wd: 3.9, up: 0.8, heat: 0, max: 48 },
    mist: { cols: 6, rows: 4, n: 24, fps: 10, wd: 3.9, up: 0.8, heat: 0, max: 64 },
    burn: { cols: 8, rows: 5, n: 40, fps: 30, wd: 1.25, tall: 2, up: 1.28, heat: 7.4, loop: true, max: 24 },
    flame: { cols: 8, rows: 4, n: 32, fps: 30, wd: 1, tall: 2, up: 1, heat: 5, loop: true, max: 100 },
    wisp: { cols: 8, rows: 6, n: 48, fps: 24, wd: 1.15, tall: 2, up: 1.15, heat: 0, loop: true, max: 16 },
  };
  Object.assign(FILMS, o.films || {});
  let press; const pressing = () => { if (press === undefined) { try { press = typeof ChacklatePress !== 'undefined' ? ChacklatePress(o.renderer.getContext()) : null; } catch (e) { press = null; } } return press; };
  const address = (f) => (typeof ChackmateRouter !== 'undefined' && typeof window !== 'undefined' ? ChackmateRouter.asset(window, f) : f);
  async function picture(id) {
    const r = await fetch(address('meshes/fx-' + id + '.webp')); if (!r.ok || /html/.test(r.headers.get('content-type') || '')) throw new Error(r.status);
    const blob = await r.blob(), as = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
    let bmp = await createImageBitmap(blob, as).catch(() => createImageBitmap(blob));
    if (o.level() >= 2) { const half = await createImageBitmap(bmp, Object.assign({ resizeWidth: bmp.width >> 1, resizeHeight: bmp.height >> 1, resizeQuality: 'high' }, as)).catch(() => null); if (half && !(half.width % 4) && !(half.height % 4)) { bmp.close(); bmp = half; } }
    let t; const p = pressing();
    if (p) { const q = await p.run(bmp, { srgb: false, levels: 1 }); t = new THREE.CompressedTexture(q.levels, q.width, q.height, q.kind === 'bc' ? THREE.RGBA_BPTC_Format : THREE.RGBA_ASTC_4x4_Format); t.onUpdate = () => { t.mipmaps.forEach((m) => { m.data = null; }); t.onUpdate = null; }; if (bmp.close) bmp.close(); }
    else { t = new THREE.Texture(bmp); t.flipY = false; t.generateMipmaps = false; t.premultiplyAlpha = false; }
    t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
    return t;
  }
  const quad = (() => { const g = new THREE.PlaneGeometry(2, 2); return { index: g.index, position: g.attributes.position }; })();
  function instanced(n, names) { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.position); const a = {}; for (const k of names) { a[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a[k]); } g.instanceCount = 0; return [g, a]; }
  const FILM_V = `${STEP} attribute vec4 iP, iA, iC, iD; uniform vec4 uGrid; uniform vec3 uFallAt, uFall; uniform float uFallK;
    varying vec2 vA, vB, vQ; varying float vMix, vEr, vAl, vSoft; varying vec4 vC; varying vec3 vFall;
    void main() {
      vec2 q = position.xy; vQ = q; float c = cos(iA.x), s = sin(iA.x); vec2 e = vec2(q.x, q.y * uGrid.w) * iP.w; e = vec2(c * e.x - s * e.y, s * e.x + c * e.y);
      vec3 rt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      if (up.y < 0.0) up = -up;   // the board's mirror looks up from below
      up = normalize(mix(up, vec3(0.0, 1.0, 0.0), iD.w));
      vec3 w = iP.xyz + rt * e.x + up * e.y; vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv;
      // drawn where it is, but tested as if it stood nearer to the eye, so the board does not cut it
      vec4 n = projectionMatrix * vec4(mv.xyz * (1.0 - min(iD.y / length(mv.xyz), 0.9)), 1.0); gl_Position.z = n.z / n.w * gl_Position.w;
      vSoft = iD.y > 0.01 ? 1.0 : 0.0; vSoft = max(vSoft, fxS(0.0, 0.12 * iP.w + 0.02, w.y));
      float f = iA.z, f0 = floor(f), f1 = uGrid.z < 0.0 ? mod(f0 + 1.0, -uGrid.z) : min(f0 + 1.0, uGrid.z - 1.0); vMix = f - f0;
      vec2 uv = vec2((q.x * iD.z) * 0.5 + 0.5, 0.5 - q.y * 0.5);
      vA = (vec2(mod(f0, uGrid.x), floor(f0 / uGrid.x + 0.001)) + uv) / vec2(uGrid.x, uGrid.y); vB = (vec2(mod(f1, uGrid.x), floor(f1 / uGrid.x + 0.001)) + uv) / vec2(uGrid.x, uGrid.y);
      vC = iC; vEr = iD.x; vAl = iA.w; vec3 d = uFallAt - w; vFall = uFall / (1.0 + uFallK * dot(d, d));
    }`;
  const FILM_F = `${STEP} uniform sampler2D map; uniform float uHeat; uniform vec3 uSun, uSky, uH0, uH1, uH2;
    varying vec2 vA, vB, vQ; varying float vMix, vEr, vAl, vSoft; varying vec4 vC; varying vec3 vFall;
    void main() {
      vec3 t = mix(texture2D(map, vA).rgb, texture2D(map, vB).rgb, vMix); float al = t.b;
      if (al < 0.004 && t.r < 0.02) discard;
      // it thins out from its edges and holes, never evenly like a fading picture
      float k = vEr <= 0.0 ? 1.0 : clamp((al - vEr) / max(1.05 - vEr, 0.05), 0.0, 1.0) / max(al, 0.02); k = min(k, 1.0) * vSoft * fxS(1.0, 0.80, abs(vQ.x)) * fxS(1.0, 0.82, vQ.y);   // and never with the edge of its little picture
      float h = t.r * t.r * uHeat * vC.a, m = h / (h + 1.1);
      vec3 hot = h * uH0 * (1.0 - m) + m * uH1 * min(h, 1.6) + max(h - 1.7, 0.0) * uH2;
      vec3 c = vC.rgb * (uSun * t.g + uSky * al + vFall * (0.35 * al + 0.65 * t.g));
      gl_FragColor = vec4(c * k * vAl + hot * vAl * vSoft, al * k * vAl);${END}
    }`;
  const films = {};
  function film(id) {
    if (films[id]) return films[id];
    const F = FILMS[id], [g, a] = instanced(F.max, ['iP', 'iA', 'iC', 'iD']), list = [];
    const u = { map: { value: null }, uGrid: { value: new THREE.Vector4(F.cols, F.rows, F.loop ? -F.n : F.n, F.tall || 1) }, uHeat: { value: F.heat }, uFallAt: fall.at, uFall: fall.color, uFallK: fall.k, uSun: sun, uSky: sky,
      uH0: { value: new THREE.Color(1.5, 0.36, 0.05) }, uH1: { value: new THREE.Color(2.6, 1.25, 0.34) }, uH2: { value: new THREE.Color(0.5, 0.46, 0.3) } };
    const m = shown(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: FILM_V, fragmentShader: FILM_F, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), 7);
    m.visible = false;
    const me = films[id] = { F, mesh: m, list, u, ready: null, want() { if (!me.ready) me.ready = picture(id).then((t) => { u.map.value = t; o.wake(); return true; }).catch((e) => { if (typeof console !== 'undefined') console.warn('fx: no film', id, e && e.message); return false; }); return me.ready; },
      upload() { if (u.map.value && o.renderer.initTexture) o.renderer.initTexture(u.map.value); },
      free() { if (u.map.value) u.map.value.dispose(); u.map.value = null; me.ready = null; list.length = 0; } };
    return me;
  }
  // One sprite of a film. s, s1: its size at the start and the end (1: as it was worked out); life in ms; f0, f1 or
  // fps: which part of it plays; a: how dense, fadeIn and fadeOut as parts of its life; er: it thins out to
  // this much at the end; gain, gain1: how hot; tint: the colour of the smoke; pull: how far it stands
  // before its place; up: 1 stands upright, 0 faces the eye
  function play(id, p) {
    const me = film(id), F = me.F; me.want();
    if (me.list.length >= F.max) me.list.shift();
    const q = Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, drag: 0, g: 0, s: 1, rot: 0, spin: 0, flip: Math.random() < 0.5 ? -1 : 1, delay: 0, a: 1, fadeIn: 0, fadeOut: 0.25, er: 0.9, erFrom: 0.35, gain: 1, tint: '#5a4f4a', pull: 1, up: 0, f0: F.loop ? rnd(0, F.n) : 0, fps: F.fps }, p);
    if (q.s1 === undefined) q.s1 = q.s; if (q.gain1 === undefined) q.gain1 = q.gain; if (!q.life) q.life = ((q.f1 === undefined ? F.n - 1 : q.f1) - q.f0) / q.fps * 1000;
    q.born = clock + q.delay; q.tint = tone(q.tint); me.list.push(q); o.wake();
    return q;
  }
  const eye = new THREE.Vector3();
  function stepFilms(dt) {
    for (const id in films) {
      const me = films[id], L = me.list, F = me.F, a = me.mesh.geometry.attributes; let n = 0;
      for (let i = L.length - 1; i >= 0; i--) { const q = L[i], t = clock - q.born; if (t >= q.life || q.dead) { L.splice(i, 1); continue; } if (t < 0) continue; const f = Math.exp(-q.drag * dt); q.vx *= f; q.vz *= f; q.vy = q.vy * f - q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rot += q.spin * dt; if (q.follow) q.follow(q, t / q.life, t); q.d = eye.set(q.x, q.y, q.z).distanceToSquared(camera.position); }
      if (me.u.map.value) {
        L.sort((p, q) => q.d - p.d);
        for (const q of L) {
          const t = clock - q.born; if (t < 0) continue;
          const k = t / q.life, al = q.a * (q.fadeIn ? smooth(0, q.fadeIn, k) : 1) * (q.fadeOut ? 1 - smooth(1 - q.fadeOut, 1, k) : 1), grow = 1 - Math.pow(1 - k, 2.2), s = lerp(q.s, q.s1, grow) * F.wd / 2;
          let f = q.f0 + t / 1000 * q.fps; f = F.loop ? f % F.n : Math.min(f, (q.f1 === undefined ? F.n - 1 : q.f1));
          a.iP.setXYZW(n, q.x, q.y + (q.up >= 0 ? F.up * lerp(q.s, q.s1, grow) : 0), q.z, s); a.iA.setXYZW(n, q.rot, 1, f, al); a.iC.setXYZW(n, q.tint.r, q.tint.g, q.tint.b, lerp(q.gain, q.gain1, k));
          a.iD.setXYZW(n, q.er * smooth(q.erFrom, 1, k), q.pull * s, q.flip, Math.max(0, q.up)); n++;
        }
      }
      me.mesh.geometry.instanceCount = n; me.mesh.visible = n > 0;
      if (n) for (const k of ['iP', 'iA', 'iC', 'iD']) { a[k].clearUpdateRanges(); a[k].addUpdateRange(0, n * 4); a[k].needsUpdate = true; }
    }
  }

  // ------------------------------------------------------------------ sparks
  // Each is thrown once; the graphics card works out where it is: it flies, slows in the air, falls,
  // bounces twice off the board (or the table beside it) and goes out.
  const SPARKS = 2600;
  const spark = (() => {
    const [g, a] = instanced(SPARKS, ['iO', 'iV', 'iK', 'iC', 'iE']);
    a.iO.array.fill(-1e6);
    const m = shown(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uTable: { value: floorY(20, 20) }, uPx: { value: 0.001 }, uSea: { value: 0 } }, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `${STEP} attribute vec4 iO, iV, iK, iC, iE; uniform float uT, uTable, uPx; varying vec2 vQ; varying vec3 vC; varying float vA, vTail;
        #ifdef SEA
          varying vec3 vW;
        #endif
        // iK: size, gravity, drag, streak (s); iE: bounce, flutter, twinkle, white
        vec3 at(float t) {
          float d = max(iK.z, 0.001), e = (1.0 - exp(-d * t)) / d; vec3 p = vec3(iO.x + iV.x * e, 0.0, iO.z + iV.z * e);
          float G = iK.y, v = iV.y, y = iO.y;
          if (G > 0.0) {
            float fl = 0.02, t1 = (v + sqrt(max(v * v + 2.0 * G * (y - fl), 0.0))) / G, e1 = (1.0 - exp(-d * t1)) / d; vec2 w = abs(iO.xz + iV.xz * e1);
            if (max(w.x, w.y) > 4.6) { fl = uTable; t1 = (v + sqrt(max(v * v + 2.0 * G * (y - fl), 0.0))) / G; }
            if (t < t1) p.y = y + v * t - 0.5 * G * t * t;
            else { float u = (G * t1 - v) * iE.x, t2 = 2.0 * u / G, r = t - t1; if (r < t2) p.y = fl + u * r - 0.5 * G * r * r; else { u *= iE.x; r -= t2; p.y = fl + max(0.0, u * r - 0.5 * G * r * r); } }
          } else p.y = y + v * e - 0.5 * G * t * t;
          if (iE.y > 0.0) p += iE.y * vec3(sin(t * 3.1 + iO.x * 40.0) + 0.5 * sin(t * 7.3 + iO.z * 31.0), 0.4 * sin(t * 4.3 + iO.y * 23.0), cos(t * 2.7 + iO.z * 37.0) + 0.5 * cos(t * 6.1 + iO.x * 29.0)) * min(t, 1.0);
          return p;
        }
        void main() {
          float t = uT - iO.w, k = t / iV.w; vQ = position.xy; vA = 0.0; vC = vec3(0.0);
          if (t < 0.0 || k >= 1.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
          float s = iK.x * (1.0 - 0.55 * k); vec3 pa = at(t), pb = iK.w > 0.0 ? at(max(0.0, t - iK.w)) : pa;
          #ifdef SEA
            // what the water shows: as far under it as the spark is over it, unsteady with the waves
            float wob = 0.05 * sin(pa.y * 9.0 + uT * 5.0) + 0.03 * sin(pa.y * 23.0 - uT * 7.0); pa.y = 2.0 * uTable - pa.y; pb.y = 2.0 * uTable - pb.y; pa.x += wob; pb.x += wob;
          #endif
          vec4 a = viewMatrix * vec4(pa, 1.0), b = viewMatrix * vec4(pb, 1.0);
          vec2 d = a.xy - b.xy; float l = length(d); d = l > 1e-4 ? d / l : vec2(0.0, 1.0);
          // never thinner than about a pixel and a half: a far spark gets fainter instead
          float sw = max(s, uPx * max(0.1, -a.z)); vec4 v = position.y > 0.0 ? a : b; v.xy += d * position.y * sw + vec2(-d.y, d.x) * position.x * sw;
          gl_Position = projectionMatrix * v; vTail = fxS(0.07, 0.16, iK.w);
          #ifdef SEA
            vW = cameraPosition + v.xyz * mat3(viewMatrix);
          #endif
          float f = pow(1.0 - k, 0.7) * fxS(0.0, 0.03, k); if (iE.z > 0.0) f *= 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uT * (14.0 + 9.0 * fract(iO.x * 91.7)) + iO.z * 77.0), 2.0 * iE.z);
          vA = f * iC.a * pow(s / sw, iK.w > 0.02 ? 1.0 : 1.6); vC = mix(iC.rgb, vec3(1.0), iE.w * (1.0 - fxS(0.0, 0.35, k)));
        }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vA, vTail;
        #ifdef SEA
          varying vec3 vW; uniform float uTable, uSea, uT; uniform mat4 projectionMatrix;
        #endif
        void main() {
          // a long streak is a comet: bright at its head, drawn out thin behind it
          float back = 0.5 - 0.5 * vQ.y, w = 1.0 - 0.72 * vTail * back, y = mix(vQ.y * vQ.y, pow(abs(vQ.y), vQ.y > 0.0 ? 2.0 : 7.0), vTail), r = vQ.x * vQ.x / (w * w) + y; if (r > 1.0 || vA <= 0.0) discard;
          float c = exp(-r * 5.5) - 0.004, k = (c + 1.6 * exp(-r * 22.0)) * mix(1.0, 1.25 * pow(1.0 - back, 1.1), vTail);
          #ifdef SEA
            // only where there is water to see it in: outside the board, and not behind anything that stands in front of it
            vec3 dr = vW - cameraPosition; if (dr.y > -0.001) discard; vec3 P = cameraPosition + dr * (uTable - cameraPosition.y) / dr.y; float l = length(P.xz);
            k *= uSea * fxS(5.06, 5.3, max(abs(P.x), abs(P.z))) * fxS(7.5, 7.0, l) * (0.45 + 0.55 * sin(P.z * 15.0 + 2.0 * sin(P.x * 3.0 + uT) + uT * 4.0)); if (k <= 0.002) discard;
            vec4 q = projectionMatrix * viewMatrix * vec4(P, 1.0); gl_FragDepth = 0.5 * q.z / q.w + 0.49998;
          #endif
          gl_FragColor = vec4(vC * vA * k, 1.0);${END} }` })), 9);
    m.material.fragmentShader = STEP + m.material.fragmentShader;
    g.instanceCount = SPARKS; m.visible = false;
    return { m, a, next: 0, until: 0, from: -1, to: -1, sea: null };
  })();
  // The sparks seen in water on the table round the board (a lake of `puddle`): k how clearly, 0 not at all.
  function makeSea() { if (spark.sea) return spark.sea; const mt = spark.m.material.clone(); mt.defines = { SEA: 1 }; mt.uniforms = spark.m.material.uniforms; spark.sea = shown(new THREE.Mesh(spark.m.geometry, mt), 4); spark.sea.visible = false; if (o.reflect) spark.sea.layers.disable(o.reflect); return spark.sea; }
  function sea(k) { if (k > 0) makeSea(); spark.m.material.uniforms.uSea.value = k; }
  // color: its glow, gain: how bright, streak: how long it draws out (seconds of its way), bounce, flutter (drifts like
  // an ember), twinkle, white: starts white-hot
  function throwSpark(x, y, z, vx, vy, vz, life, size, color, q) {
    q = q || {}; const i = spark.next, a = spark.a, c = tone(color), born = T + (q.delay || 0); spark.next = (i + 1) % SPARKS;
    a.iO.setXYZW(i, x, y, z, born); a.iV.setXYZW(i, vx, vy, vz, life); a.iK.setXYZW(i, size, q.g === undefined ? 9 : q.g, q.drag === undefined ? 0.8 : q.drag, q.streak === undefined ? 0.03 : q.streak);
    a.iC.setXYZW(i, c.r, c.g, c.b, q.gain === undefined ? 2.2 : q.gain); a.iE.setXYZW(i, q.bounce === undefined ? 0.42 : q.bounce, q.flutter || 0, q.twinkle || 0, q.white === undefined ? 0.8 : q.white);
    if (spark.from < 0) { spark.from = i; spark.to = i; } else if (i < spark.to) { spark.from = 0; spark.to = SPARKS - 1; } else spark.to = i;
    spark.until = Math.max(spark.until, born + life);
  }
  // n sparks out of one place: speed, up: how fast and how steep; spread: 1 all round, less is a cone along dir
  function sparks(n, p) {
    n = count(n); const cs = [].concat(p.colors || p.color || '#ffb347');
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), e = p.ball ? Math.acos(rnd(-1, 1)) - Math.PI / 2 : rnd(p.low === undefined ? 0.1 : p.low, p.high === undefined ? 1.35 : p.high), s = (p.speed || 4) * (p.even ? rnd(0.86, 1.06) : 0.3 + 0.7 * Math.sqrt(Math.random())), c = Math.cos(e), R = p.r || 0.05, w = rnd(0, TAU), rr = R * Math.sqrt(Math.random());
      throwSpark(p.x + Math.cos(w) * rr, p.y + rnd(-1, 1) * (p.ry || 0), p.z + Math.sin(w) * rr, Math.cos(a) * c * s + (p.dx || 0), Math.sin(e) * s + (p.dy || 0), Math.sin(a) * c * s + (p.dz || 0), rnd((p.life || 1.1) * (p.even ? 0.78 : 0.45), p.life || 1.1), (p.size || 0.035) * rnd(0.6, 1.3), cs[i % cs.length], p.delayed ? Object.assign({}, p, { delay: rnd(0, p.delayed) }) : p);
    }
    o.wake();
  }

  // ------------------------------------------------------------------ bits: small solid things
  // a leaf of a flower: wide(v) half its width at the height v, deep(u, v, w) how far it stands out; notch: a dip in its lip
  function flower(wide, deep, notch, U = 12, R = 18) { const g = new THREE.PlaneGeometry(1, 1, U, R), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = Math.pow(Math.sin(Math.PI / 2 * (p.getY(i) + 0.5)), 1.15), w = Math.max(wide(v), 0.012); p.setXYZ(i, u * w, v - notch * Math.pow(v, 6) * Math.pow(1 - Math.abs(u), 2) - 0.04 * v * u * u, deep(u, v, w)); c.push(u, v, 0); } g.setAttribute('aQ', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; }
  // several shapes as one
  function join(list) { const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const all = list.map((g) => (g.index ? g.toNonIndexed() : g).attributes[k].array), q = new Float32Array(all.reduce((n, a) => n + a.length, 0)); let at = 0; for (const a of all) { q.set(a, at); at += a.length; } out.setAttribute(k, new THREE.BufferAttribute(q, 3)); } return out; }
  // Several shapes as one, painted: list of [geometry, colour, or colour(x, y, z), or nothing if it is painted already]
  function paint(list) { const out = new THREE.BufferGeometry(), P = [], N = [], C = [], q = new THREE.Color(); for (const [g0, col] of list) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); if (col) q.set(typeof col === 'function' ? col(p.getX(i), p.getY(i), p.getZ(i)) : col); else q.setRGB(g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i)); C.push(q.r, q.g, q.b); } } out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return out; }
  // a shape from its own rule: at(u, v) gives [x, y, z] for u, v from 0 to 1
  function sheet(U, R, at) { const g = new THREE.PlaneGeometry(1, 1, U, R), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...at(p.getX(i) + 0.5, p.getY(i) + 0.5)); g.computeVertexNormals(); return g; }
  const q3 = new THREE.Color();
  const grey = (v) => '#' + Math.round(clamp01(v) * 255).toString(16).padStart(2, '0').repeat(3);
  const ROSE_W = (v) => 0.5 * (v < 0.56 ? 0.16 + 0.84 * Math.sin(Math.PI / 2 * v / 0.56) : Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.56) / 0.44, 2)))), ROSE_D = (u, v, w) => 0.50 * u * u * w - 0.13 * Math.sin(Math.PI * Math.min(1, v * 1.15)) + 0.34 * Math.pow(Math.max(0, v - 0.66) / 0.34, 2) * (1 - 0.25 * u * u) + 0.03 * Math.sin(u * 5 + v * 4) * v;
  const LOTUS_W = (v) => 0.37 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.09 + 0.91 * Math.pow(v, 0.80))), 0.8) * (1 - 0.10 * v), LOTUS_D = (u, v, w) => 0.85 * u * u * w - 0.24 * Math.sin(Math.PI * Math.min(1, v * 1.02)) + 0.10 * Math.pow(Math.max(0, v - 0.82) / 0.18, 2);
  const SHAPE = {
    // a cut stone: a flat table, a crown and a point below
    jewel: () => { const R = [[0, 0.42], [0.58, 0.42], [1, 0.08], [0, -0.82]], n = 8, p = [], at = (j, i) => { const a = (i + (j === 2 ? 0.5 : 0)) / n * TAU, [r, y] = R[j]; return [Math.cos(a) * r, y, Math.sin(a) * r]; }; for (let i = 0; i < n; i++) p.push(...at(0, 0), ...at(1, i + 1), ...at(1, i), ...at(1, i), ...at(1, i + 1), ...at(2, i), ...at(1, i + 1), ...at(2, i + 1), ...at(2, i), ...at(2, i), ...at(2, i + 1), ...at(3, 0)); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; },
    chip: () => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, mv = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(); const s = mv[k] || (mv[k] = 0.62 + 0.6 * Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5 % 1)); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.72, p.getZ(i) * s); } g.computeVertexNormals(); return g; },
    // a petal: narrow where it grew, cupped, with a lip that turns back
    petal: () => { const g = new THREE.PlaneGeometry(1, 1, 4, 5), p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, w = Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.16 + 0.72 * v)), 0.8) * (v > 0.9 ? 0.86 : 1) * 0.52; p.setXYZ(i, u * w, v - 0.5 - (v > 0.9 ? 0.05 * (1 - Math.abs(u)) : 0), 0.34 * u * u * w + 0.30 * Math.pow(v - 0.35, 2) - 0.12 * smooth(0.75, 1, v)); const k = 0.66 + 0.34 * smooth(0, 0.55, v) - 0.10 * (1 - Math.abs(u)) * (1 - v); c.push(k, k, k); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g; },
    // the petals of a whole flower, hinged at the foot: a rose's are broad with a lip that rolls back, a lotus's are spoons with a tip
    rose: () => flower(ROSE_W, ROSE_D, 0.02), lotus: () => flower(LOTUS_W, LOTUS_D, 0),
    // the same with fewer corners, for a whole garden of them
    rosette: () => flower(ROSE_W, ROSE_D, 0.02, 4, 7), lily: () => flower(LOTUS_W, LOTUS_D, 0, 4, 7),
    leaf: () => { const g = new THREE.PlaneGeometry(1, 1, 2, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5; p.setXYZ(i, u * 0.33 * Math.sin(Math.PI * Math.pow(v, 0.72)), v, 0.10 * Math.abs(u) * Math.sin(Math.PI * v) - 0.22 * v * v); } g.computeVertexNormals(); return g; },
    // a temple in parts: a fluted drum (radius 1, height 1), its capital, and the beam that lies across (length 1)
    drum: () => { const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); if (Math.hypot(x, z) < 0.5) continue; const f = 1 - 0.085 * Math.pow(Math.abs(Math.sin(Math.atan2(z, x) * 10)), 0.7); p.setX(i, x * f); p.setZ(i, z * f); } g.computeVertexNormals(); return g; },
    capital: () => { const l = new THREE.LatheGeometry([[0.93, 0], [0.99, 0.04], [0.95, 0.1], [1.06, 0.17], [1.29, 0.36], [1.36, 0.46], [1.3, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)), 28), b = new THREE.BoxGeometry(2.9, 0.34, 2.9); b.translate(0, 0.67, 0); return join([l, b]); },
    lintel: () => join([[1, 0.42, 0.86, 0.21], [1, 0.3, 0.94, 0.57], [1.02, 0.16, 1.12, 0.8], [1.04, 0.12, 1.26, 0.94]].map(([x, y, z, at]) => { const b = new THREE.BoxGeometry(x, y, z); b.translate(0, at, 0); return b; })),
    // a paper streamer, curled; a clay oil lamp, pinched to a spout where the wick lies
    streamer: () => { const n = 30, p = [], ix = [], g = new THREE.BufferGeometry(); for (let i = 0; i <= n; i++) { const k = i / n, w = k * 3.1 * TAU, r = 0.15 + 0.05 * Math.sin(k * 9); for (const s of [-1, 1]) p.push(Math.cos(w) * r, k - 0.5 + s * 0.04, Math.sin(w) * r); } for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; },
    // a clay oil lamp: a deep little bowl pinched to a spout, painted outside, gilded along its lip, oil inside
    lamp: () => { const P = [[0, 0.02], [0.34, 0], [0.42, 0.03], [0.66, 0.2], [0.86, 0.42], [0.97, 0.6], [1, 0.68], [0.93, 0.7], [0.84, 0.6], [0.72, 0.5], [0, 0.49]], N = P.length - 1, spout = (x, z, y) => { const r = Math.hypot(x, z); if (r < 0.3) return [x, y, z]; const q = Math.pow(Math.max(0, x / r), 6) * smooth(0.3, 0.85, r); return [x * (1 + 0.62 * q), y + 0.1 * q * smooth(0.4, 0.9, r), z * (1 - 0.42 * q)]; };
      const ring = (a, b, n) => sheet(36, n, (u, v) => { const f = lerp(a, b, v), i2 = Math.min(N - 1, Math.floor(f)), k = f - i2, r = lerp(P[i2][0], P[i2 + 1][0], k), y = lerp(P[i2][1], P[i2 + 1][1], k), g = -u * TAU; return spout(Math.cos(g) * r, Math.sin(g) * r, y); });
      const dots = (x, y, z) => { const g = Math.atan2(z, x), d = Math.hypot((((g / TAU) * 18 + 99.5) % 1 - 0.5) * 2.4, (y - 0.33) * 11); return d < 0.62 ? '#fff4dc' : y > 0.5 ? '#c4502a' : Math.abs(y - 0.15) < 0.035 ? '#f0b040' : '#8c3a1e'; };
      return paint([[ring(0, 5, 20), dots], [ring(5, 8, 5), '#f2b94a'], [ring(8, 9, 2), '#a8542c'], [ring(9, 10, 1), '#5a2c08']]); },
    // a marigold: a full ball of ruffled petals, the small ones in the middle still closed
    marigold: () => {
      const P = [], N = [], C = [], rows = [[5, 0.1, 0.34], [8, 0.34, 0.42], [10, 0.6, 0.47], [12, 0.88, 0.5], [13, 1.16, 0.52], [13, 1.44, 0.52], [11, 1.74, 0.48]], n = new THREE.Vector3(); let h = 1; const r = () => { h = (h * 16807) % 2147483647; return h / 2147483647; };
      rows.forEach(([k, e, R1], j) => { for (let i = 0; i < k; i++) {
        const a = (i + (j % 2) * 0.5) / k * TAU + (r() - 0.5) * 0.25, E = e + (r() - 0.5) * 0.1, d = [Math.cos(a) * Math.sin(E), Math.cos(E), Math.sin(a) * Math.sin(E)], t = [-Math.sin(a), 0, Math.cos(a)], up = [-Math.cos(a) * Math.cos(E), Math.sin(E), -Math.sin(a) * Math.cos(E)], w = (0.2 + 0.016 * j) * (0.9 + 0.2 * r()), R0 = 0.2, bend = lerp(0.16, -0.12, j / 6);
        const at = (u, v) => { const R = lerp(R0, R1, v), x = u * w * (0.5 + 0.5 * v), lift = bend * v + 0.05 * v * Math.cos(u * 5.5) - 0.02; return [0, 1, 2].map((c) => (d[c] * R + t[c] * x + up[c] * lift) * (c === 1 ? 0.84 : 1)); };
        const put = (u, v) => { const q = at(u, v), k2 = (0.62 + 0.38 * v) * (0.84 + 0.16 * smooth(0, 3, j)); P.push(...q); n.set(d[0] + t[0] * u * 0.7, d[1] * 0.9 + 0.25, d[2] + t[2] * u * 0.7).normalize(); N.push(n.x, n.y, n.z); C.push(k2, k2 * (0.86 + 0.14 * v), k2); };
        for (const [u0, u1] of [[-1, 0], [0, 1]]) { put(u0, 0); put(u1, 0); put(u1, 1); put(u0, 0); put(u1, 1); put(u0, 1); } } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return paint([[g, null], [new THREE.IcosahedronGeometry(0.33, 1), '#b0a080']]); },
    // a maple leaf: five lobes with teeth, curled; its stalk at the bottom
    maple: () => { const half = [[0.014, -0.5], [0.02, -0.27], [0.12, -0.31], [0.3, -0.34], [0.27, -0.24], [0.33, -0.2], [0.5, 0.02], [0.4, 0.03], [0.43, 0.12], [0.3, 0.08], [0.2, 0.03], [0.24, 0.2], [0.17, 0.19], [0.17, 0.27], [0.09, 0.27], [0, 0.5]], ring = half.concat(half.slice(0, -1).reverse().map(([x, y]) => [-x, y])), P = [], C = [], lift = (x, y) => 0.42 * (x * x + y * y) - 0.05 * Math.cos(x * 14) * Math.hypot(x, y), O = [0, -0.1];
      const put = (x, y, k) => { P.push(x, y, lift(x, y)); C.push(k, k * k, k * k * k); }; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], m = (p) => [lerp(O[0], p[0], 0.5), lerp(O[1], p[1], 0.5)], am = m(a), bm = m(b); put(...O, 1); put(...am, 0.96); put(...bm, 0.96); for (const [p, k] of [[am, 0.96], [a, 0.78], [b, 0.78], [am, 0.96], [b, 0.78], [bm, 0.96]]) put(...p, k); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g; },
    // a pumpkin, ribbed, with its stalk
    pumpkin: () => { const rib = (a) => Math.pow(Math.abs(Math.sin(a * 5)), 0.55), body = sheet(40, 12, (u, v) => { const a = u * TAU, e = v * Math.PI, r = (0.44 + 0.07 * rib(a)) * Math.sin(e), y = 0.36 + 0.36 * Math.cos(e) - 0.13 * Math.exp(-Math.pow(e / 0.5, 2)) + 0.06 * Math.exp(-Math.pow((Math.PI - e) / 0.5, 2)); return [Math.cos(a) * r, y, -Math.sin(a) * r]; });
      const stalk = sheet(7, 4, (u, v) => { const a = u * TAU, r = lerp(0.085, 0.045, v) * (1 + 0.18 * Math.cos(a * 4)); return [Math.cos(a) * r + 0.1 * v * v, 0.56 + 0.26 * v, -Math.sin(a) * r]; }); return paint([[body, (x, y, z) => { const k = 0.5 + 0.5 * rib(Math.atan2(-z, x)); return grey(k * (0.7 + 0.35 * y)); }], [stalk, (x, y) => (y > 0.8 ? '#9a9a5a' : '#4c6030')]]); },
    // a lily pad that floats: a notch to its middle, pale veins, its rim a little up
    pad: () => { const g = sheet(40, 5, (u, v) => { const a = lerp(0.13, TAU - 0.13, u), r = Math.pow(v, 0.8) * (1 + 0.025 * Math.sin(a * 7)); return [Math.cos(a) * r, 0.012 + 0.07 * smooth(0.82, 1, v) + 0.012 * Math.sin(a * 5) * v, -Math.sin(a) * r]; }); return paint([[g, (x, y, z) => { const r = Math.hypot(x, z), a = Math.atan2(-z, x), v = Math.pow(Math.abs(Math.cos(a * 6.5)), 26) * (1 - smooth(0.7, 1, r)) + 0.5 * smooth(0.13, 0, r), k = 0.8 + 0.2 * r; return q3.setRGB(lerp(0.055, 0.25, v) * k + 0.1 * smooth(0.9, 1, r), lerp(0.19, 0.40, v) * k, lerp(0.075, 0.14, v) * k).clone(); }]]); },
    // what stands in the middle of a lotus: the seed pod, and gold threads round it
    heart: () => { const L = [[sheet(14, 3, (u, v) => { const a = -u * TAU, r = lerp(0.06, 0.15, v); return [Math.cos(a) * r, 0.02 + 0.17 * v, Math.sin(a) * r]; }), '#c9b03a'], [sheet(14, 1, (u, v) => { const a = -u * TAU, r = 0.15 * (1 - v); return [Math.cos(a) * r, 0.19 + 0.01 * v, Math.sin(a) * r]; }), (x, y, z) => (Math.cos(x * 62) * Math.cos(z * 62) > 0.5 ? '#7a6a1a' : '#e8d45a')]]; for (let i = 0; i < 26; i++) { const a = i * 2.399963, r = 0.17 + 0.05 * (i % 3) / 2, t = new THREE.ConeGeometry(0.012, 0.16, 3).translate(0, 0.08, 0).rotateX(0.5).rotateY(a).translate(Math.sin(a) * r, 0.02, Math.cos(a) * r); L.push([t, (x, y) => (y > 0.13 ? '#ffe48a' : '#e0a030')]); } return paint(L); },
    // an ear of wheat on its stalk
    wheat: () => { const L = [], gr = new THREE.OctahedronGeometry(1, 0), m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(); const bend = (y) => 0.16 * y * y; L.push([sheet(3, 4, (u, v) => { const a = u * TAU; return [Math.cos(a) * 0.009 + bend(v * 0.72), v * 0.72, Math.sin(a) * 0.009]; }), '#b89a4a']);
      for (let j = 0; j < 7; j++) for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + j * 1.05, y = 0.62 + j * 0.048, k = 1 - 0.05 * j, g = gr.clone(); e.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.applyMatrix4(m4.compose(new THREE.Vector3(Math.cos(a) * 0.026 * k + bend(y), y, Math.sin(a) * 0.026 * k), q.setFromEuler(e), new THREE.Vector3(0.018 * k, 0.046 * k, 0.018 * k))); g.computeVertexNormals(); L.push([g, j % 2 ? '#f0c463' : '#dba843']); const t = new THREE.BufferGeometry(), x = bend(y) + Math.cos(a) * 0.03, z = Math.sin(a) * 0.03; t.setAttribute('position', new THREE.Float32BufferAttribute([x - 0.004, y, z, x + 0.004, y, z, x + Math.cos(a) * 0.09, y + 0.2, z + Math.sin(a) * 0.09], 3)); t.computeVertexNormals(); L.push([t, '#ecd088']); } return paint(L); },
    // a small boat of the Nile: a crescent hull, a mast and a sail the wind has filled
    boat: () => { const hull = sheet(14, 8, (u, v) => { const x = u * 2 - 1, w = 0.13 * Math.pow(Math.max(0, 1 - x * x), 0.6) + 0.006, a = (v - 0.5) * Math.PI, y0 = 0.16 + 0.24 * Math.pow(Math.abs(x), 2.8); return [x * 0.5, y0 - 0.13 * Math.pow(Math.max(0, 1 - x * x), 0.4) * Math.cos(a), w * Math.sin(a)]; }), deck = sheet(12, 1, (u, v) => { const x = (u * 2 - 1) * 0.86, w = 0.12 * Math.pow(Math.max(0, 1 - x * x), 0.6); return [x * 0.5, 0.15 + 0.2 * Math.pow(Math.abs(x), 2.8), (0.5 - v) * 2 * w]; }), mast = sheet(5, 1, (u, v) => { const a = u * TAU; return [0.06 + Math.cos(a) * 0.008, 0.1 + v * 0.62, Math.sin(a) * 0.008]; });
      const sail = sheet(8, 8, (u, v) => { const w = 1 - v, x = lerp(-0.3, 0.3, u * w + v * 0.72); return [x + 0.02, 0.22 + 0.86 * v + 0.14 * (1 - v) * u, 0.13 * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + 0.8 * v))]; }); return paint([[hull, (x, y) => (Math.abs(x) > 0.42 ? '#e8b850' : y > 0.15 && Math.abs(x) < 0.4 ? '#b07a3c' : '#6e4522')], [deck, '#8a5c30'], [mast, '#5c3a1e'], [sail, (x, y) => (Math.abs(y - 0.5) < 0.05 ? '#c8883a' : '#f4e8cc')]]); },
    foil: () => { const g = new THREE.PlaneGeometry(1, 1, 3, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.16 * Math.sin(p.getX(i) * 7 + p.getY(i) * 4) + 0.08 * Math.cos(p.getY(i) * 9)); g.computeVertexNormals(); return g; },
    drop: () => new THREE.SphereGeometry(1, 10, 7),
    crystal: () => { const g = new THREE.CylinderGeometry(0.41, 0.5, 0.68, 6, 1, true).toNonIndexed(), t = new THREE.ConeGeometry(0.41, 0.32, 6, 1, true).toNonIndexed(); g.translate(0, 0.34, 0); t.translate(0, 0.84, 0); { const P = t.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0.9) { P.setX(i, 0.14); P.setZ(i, -0.09); } t.computeVertexNormals(); } const all = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const A = g.attributes[k].array, B = t.attributes[k].array, q = new Float32Array(A.length + B.length); q.set(A); q.set(B, A.length); all.setAttribute(k, new THREE.BufferAttribute(q, g.attributes[k].itemSize)); } all.computeVertexNormals(); return all; },
    ash: () => { const g = new THREE.CircleGeometry(1, 6), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const s = 0.5 + 0.6 * Math.abs(Math.sin(i * 7.7) * 91.7 % 1); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.7, 0.25 * Math.sin(i * 2.1)); } g.computeVertexNormals(); return g; },
  };
  const LOOK = {
    chip: { max: 420, m: { roughness: 0.88, metalness: 0, flatShading: true }, shadow: true },
    petal: { max: 900, m: { roughness: 0.55, metalness: 0, side: THREE.DoubleSide, vertexColors: true }, glow: 0.16, shadow: true },
    rose: { max: 40, m: { roughness: 0.52, metalness: 0, side: THREE.DoubleSide }, flower: 1, shadow: true },
    lotus: { max: 40, m: { roughness: 0.42, metalness: 0, side: THREE.DoubleSide }, flower: 2, shadow: true },
    rosette: { max: 460, m: { roughness: 0.52, metalness: 0, side: THREE.DoubleSide }, flower: 1, shadow: true },
    lily: { max: 400, m: { roughness: 0.42, metalness: 0, side: THREE.DoubleSide }, flower: 2, shadow: true },
    leaf: { max: 130, m: { roughness: 0.46, metalness: 0, side: THREE.DoubleSide }, shadow: true },
    drum: { max: 60, m: { roughness: 0.78, metalness: 0 }, rock: true, shadow: true },
    capital: { max: 14, m: { roughness: 0.78, metalness: 0 }, rock: true, shadow: true },
    lintel: { max: 14, m: { roughness: 0.78, metalness: 0 }, rock: true, shadow: true },
    streamer: { max: 60, m: { roughness: 0.34, metalness: 0.45, side: THREE.DoubleSide }, shadow: true },
    lamp: { max: 30, m: { roughness: 0.42, metalness: 0, side: THREE.DoubleSide, vertexColors: true }, glow: 0.08, shadow: true },
    marigold: { max: 150, m: { roughness: 0.72, metalness: 0, side: THREE.DoubleSide, vertexColors: true }, glow: 0.12, shadow: true },
    maple: { max: 260, m: { roughness: 0.6, metalness: 0, side: THREE.DoubleSide, vertexColors: true }, glow: 0.1, shadow: true },
    pumpkin: { max: 14, m: { roughness: 0.42, metalness: 0, side: THREE.DoubleSide, vertexColors: true }, shadow: true },
    pad: { max: 26, m: { roughness: 0.34, metalness: 0, side: THREE.DoubleSide, vertexColors: true }, shadow: true },
    heart: { max: 30, m: { roughness: 0.5, metalness: 0, side: THREE.DoubleSide, vertexColors: true }, glow: 0.35, shadow: true },
    wheat: { max: 90, m: { roughness: 0.55, metalness: 0, side: THREE.DoubleSide, vertexColors: true }, glow: 0.12, shadow: true },
    boat: { max: 6, m: { roughness: 0.6, metalness: 0, side: THREE.DoubleSide, vertexColors: true }, glow: 0.1, shadow: true },
    foil: { max: 1000, m: { roughness: 0.24, metalness: 1, side: THREE.DoubleSide } },
    drop: { max: 300, m: { roughness: 0.1, metalness: 0 }, shadow: true },
    crystal: { max: 340, m: { roughness: 0.06, metalness: 0, flatShading: true }, ice: true },
    jewel: { max: 120, m: { roughness: 0.08, metalness: 0.35, flatShading: true }, glow: 0.22, shadow: true },
    ash: { max: 220, m: { roughness: 1, metalness: 0, side: THREE.DoubleSide } },
  };
  const bits = {};
  function bitKind(kind) {
    if (bits[kind]) return bits[kind];
    const L = LOOK[kind], m = new THREE.InstancedMesh(SHAPE[kind](), new THREE.MeshStandardMaterial(L.m), L.max); m.castShadow = !!L.shadow; m.material.shadowSide = THREE.DoubleSide; m.receiveShadow = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, white); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    if (L.glow) { m.material.emissive.set('#ffffff'); m.material.emissiveIntensity = L.glow; m.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= diffuseColor.rgb;'); }; m.material.customProgramCacheKey = () => 'fx-glow'; }
    // clear ice: the room seen through it, bent; white where it is cracked and frosted at the foot
    if (L.ice) { m.material.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uSky: sky, uFallC: fall.color, uFallAt: fall.at, uFallK: fall.k });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIq, vIw; varying float vIh;').replace('#include <project_vertex>', '#include <project_vertex>\nvIh = position.y; vIq = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + instanceMatrix[3].xyz; vIw = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vIq, vIw; varying float vIh; uniform vec3 uSky, uFallC, uFallAt; uniform float uFallK; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
          vec3 iceC = diffuseColor.rgb; float iceN = fxB(vIq * 5.0), iceF = clamp(0.85 * fxS(0.34, 0.0, vIh) + 0.5 * fxS(0.52, 0.80, iceN), 0.0, 1.0); diffuseColor.rgb = iceC * mix(0.07, 0.80, iceF);`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.05, 0.6, iceF);').replace('#include <emissivemap_fragment>', `{ vec3 iv = normalize(vViewPosition), d = uFallAt - vIw; float fr = pow(1.0 - clamp(abs(dot(iv, normal)), 0.0, 1.0), 2.0); vec3 inn = uSky * 0.5;
          #ifdef ENVMAP_TYPE_CUBE_UV
            inn = textureCubeUV(envMap, envMapRotation * inverseTransformDirection(refract(-iv, normal, 0.76), viewMatrix), 0.16).rgb * envMapIntensity * 2.0;
          #endif
          float crack = pow(1.0 - abs(2.0 * fxN(vIq * 4.2 + 2.0 * iceN) - 1.0), 16.0); totalEmissiveRadiance = iceC * ((inn + uSky * 0.16) * (1.0 - iceF) + (uSky * 0.7 + 0.05) * fr + uFallC / (1.0 + uFallK * dot(d, d)) * (0.35 + fr)) + vec3(0.8, 0.92, 1.0) * crack * (uSky * 0.6 + 0.06); }`); };
      m.material.customProgramCacheKey = () => 'fx-ice'; }
    // carved stone: clouded and veined, each block its own
    if (L.rock) { m.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRk = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + instanceColor.g * 91.0;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRk; ${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat kn = fxB(vRk * 3.2), kv = fxS(0.045, 0.0, abs(fxN(vRk * 2.1 + 2.0 * kn) - 0.5)); diffuseColor.rgb *= (0.74 + 0.42 * kn + 0.10 * fxN(vRk * 38.0)) * (1.0 - 0.28 * kv);'); }; m.material.customProgramCacheKey = () => 'fx-rock'; }
    // a flower's leaf: deeper at the foot (a lotus: paler), veined, light comes through it and its edge has a bloom
    if (L.flower) { m.material.onBeforeCompile = (s) => { s.uniforms.uSun = sun; s.uniforms.uFallC = fall.color; s.uniforms.uFallAt = fall.at; s.uniforms.uFallK = fall.k; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aQ; varying vec3 vQ, vQw; varying float vTurned;').replace('#include <project_vertex>', '#include <project_vertex>\nvQ = aQ; vTurned = determinant(mat3(instanceMatrix)) < 0.0 ? -1.0 : 1.0; vQw = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vQ, vQw; varying float vTurned; uniform vec3 uSun, uFallC, uFallAt; uniform float uFallK; ${NOISE}`).replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= vTurned;').replace('#include <color_fragment>', `#include <color_fragment>
        float qv = vQ.y, qe = abs(vQ.x), vein = pow(abs(sin(vQ.x * (17.0 - 7.0 * qv) + 0.6 * fxN(vec3(vQ.xy * vec2(4.0, 9.0), 1.0)))), 6.0); vec3 own = diffuseColor.rgb;
        ${L.flower === 1 ? 'diffuseColor.rgb = own * mix(0.34, 1.08, fxS(0.0, 0.75, qv)) * (1.0 - 0.10 * vein) + vec3(0.10, 0.04, 0.05) * fxS(0.72, 1.0, max(qv, qe * 0.9));' : 'diffuseColor.rgb = mix(mix(vec3(1.0, 0.97, 0.86), own, 0.25), own, fxS(0.1, 0.95, qv)) * (1.0 - 0.13 * vein * fxS(0.0, 0.3, qv));'}`).replace('#include <emissivemap_fragment>', `
        { vec3 d = uFallAt - vQw; float rim2 = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.0); totalEmissiveRadiance += diffuseColor.rgb * (uSun * (0.05 + 0.16 * rim2) + uFallC * 1.3 / (1.0 + uFallK * dot(d, d))); }`); };
      m.material.customProgramCacheKey = () => 'fx-flower' + L.flower; }
    shown(m, 4); m.count = 0; m.visible = false;
    return (bits[kind] = { m, list: [], L });
  }
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), M = new THREE.Matrix4();
  // One bit. s: size, or [x, y, z]; way: how it moves: 'fall' (bounces and comes to rest), 'flutter' (sinks swaying and
  // lies down), 'splat' (a drop: it is gone when it lands), 'stay' (placed by `pose`); life in ms, the last
  // `gone` ms of it it shrinks away; grow: ms until it has its full size
  function bit(kind, p) {
    const B = bitKind(kind); if (B.list.length >= B.L.max) B.list.shift();
    const q = Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0.05, life: 2500, gone: 500, grow: 0, way: 'fall', spin: 8, color: '#ffffff', shade: 1, delay: 0, seed: rnd(0, TAU), wx: 0, wy: 0, wz: 0 }, p);
    q.born = clock + q.delay; q.s = Array.isArray(q.s) ? q.s : [q.s, q.s, q.s]; q.color = tone(q.color); q.ax = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); q.q = new THREE.Quaternion().setFromAxisAngle(v0.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), rnd(0, TAU)); B.list.push(q); o.wake();
    return q;
  }
  const flatQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  function stepBits(dt, winds) {
    for (const kind in bits) {
      const B = bits[kind], L = B.list, m = B.m; let n = 0;
      for (let i = L.length - 1; i >= 0; i--) if (clock - L[i].born >= L[i].life) L.splice(i, 1);
      for (const b of L) {
        const t = clock - b.born; if (t < 0) continue;
        const fl = floorY(b.x, b.z) + 0.006, sm = (b.s[0] + b.s[1] + b.s[2]) / 3;
        b.wx = b.wy = b.wz = 0; if (b.way !== 'stay' && !b.calmed) for (const w of winds) w(b, t);
        if (b.pose) b.pose(b, t, dt);
        else if (b.way === 'flutter') {
          if (b.rest && !(b.wx || b.wy || b.wz)) { /* it lies */ } else {
            b.rest = false; const d = Math.exp(-2.1 * dt), f = t / 1000 * (2.2 + 0.8 * Math.sin(b.seed)) + b.seed;
            b.vx = b.vx * d + (b.wx * 2.1 + 0.9 * Math.cos(f)) * dt; b.vz = b.vz * d + (b.wz * 2.1 + 0.7 * Math.sin(f * 0.83)) * dt; b.vy = b.vy * d + (b.wy * 2.1 - 1.55 + 0.5 * Math.sin(f * 1.7)) * dt;
            b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; q0.setFromAxisAngle(b.ax, b.spin * dt * (0.35 + Math.min(1, Math.hypot(b.vx, b.vy, b.vz) * 0.5))); b.q.premultiply(q0);
            if (b.y < fl + sm * 0.12 && b.vy < 0) { b.y = fl + sm * 0.12 * (0.5 + 0.5 * Math.sin(b.seed * 7) ** 2); b.rest = true; b.vx = b.vy = b.vz = 0; b.to = new THREE.Quaternion().setFromAxisAngle(v0.set(0, 1, 0), b.seed).multiply(flatQ); b.to.premultiply(q0.setFromAxisAngle(v0.set(Math.cos(b.seed), 0, Math.sin(b.seed)), 0.16 * Math.sin(b.seed * 3))); }
          }
          if (b.to && b.rest) b.q.slerp(b.to, 1 - Math.exp(-9 * dt));
        } else {
          const r = b.way === 'splat' ? 0 : sm * 0.5;
          if (!b.rest) {
            b.vy -= (b.g === undefined ? 10 : b.g) * dt; if (b.drag) { const d = Math.exp(-b.drag * dt); b.vx *= d; b.vy *= d; b.vz *= d; } b.vx += b.wx * dt; b.vy += b.wy * dt; b.vz += b.wz * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
            if (b.way !== 'splat') { q0.setFromAxisAngle(b.ax, b.spin * dt); b.q.premultiply(q0); }
            if (b.y < fl + r && b.vy < 0) {
              if (b.way === 'splat') { if (b.land) b.land(b); b.life = Math.min(b.life, t + 1); }
              else { b.y = fl + r; if (b.vy > -0.9) { b.rest = true; b.vx = b.vz = 0; } else { b.vy *= -0.34; b.vx *= 0.55; b.vz *= 0.55; b.spin *= 0.5; } }
            }
          }
        }
        const left = b.life - t, k = Math.min(1, left / b.gone) * (b.grow ? smooth(0, b.grow, t) : 1); if (k <= 0) continue;
        if (b.way === 'splat') { const sp = Math.hypot(b.vx, b.vy, b.vz), e = Math.min(1.9, 1 + sp * 0.16); q0.setFromUnitVectors(v0.set(0, 1, 0), v1.set(b.vx, b.vy, b.vz).divideScalar(Math.max(sp, 1e-4))); M.compose(v0.set(b.x, b.y, b.z), q0, v1.set(b.s[0] * k / Math.sqrt(e), b.s[1] * k * e, b.s[2] * k / Math.sqrt(e))); }
        else M.compose(v0.set(b.x, b.y, b.z), b.q, v1.set(b.s[0] * k, b.s[1] * k, b.s[2] * k));
        m.setMatrixAt(n, M); m.instanceColor.setXYZ(n, b.color.r * b.shade, b.color.g * b.shade, b.color.b * b.shade); n++;
      }
      m.count = n; m.visible = n > 0;
      if (n) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, n * 3); m.instanceColor.needsUpdate = true; if (B.L.shadow) moved = true; }
    }
  }

  // ------------------------------------------------------------------ bolts
  // Ribbons that face the eye, a white core in a coloured glow; the path shifts a little while it burns.
  const SEGS = 1400, bolts = [], boltG = new THREE.BufferGeometry(), bP = new Float32Array(SEGS * 4 * 3), bU = new Float32Array(SEGS * 4 * 2), bC = new Float32Array(SEGS * 4 * 4);
  { const ix = new Uint16Array(SEGS * 6); for (let i = 0; i < SEGS; i++) ix.set([0, 1, 2, 2, 1, 3].map((k) => k + i * 4), i * 6); boltG.setIndex(new THREE.BufferAttribute(ix, 1)); for (const [k, a, s] of [['position', bP, 3], ['uv', bU, 2], ['aC', bC, 4]]) { const t = new THREE.BufferAttribute(a, s); t.setUsage(THREE.DynamicDrawUsage); boltG.setAttribute(k, t); } boltG.setDrawRange(0, 0); }
  const boltM = shown(new THREE.Mesh(boltG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 aC; varying vec2 vU; varying vec4 vC; void main() { vU = uv; vC = aC; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${STEP} varying vec2 vU; varying vec4 vC; void main() { float x = abs(vU.x), g = exp(-x * x * 7.0) - 0.0009, c = fxS(0.17, 0.05, x); gl_FragColor = vec4((vC.rgb * g * 1.5 + vec3(1.0, 0.97, 0.95) * c * 5.0) * vC.a, 1.0);${END} }` })), 10);
  boltM.visible = false;
  function zig(a, b, rough, deep) {
    let pts = [a, b]; const side = new THREE.Vector3(), d = new THREE.Vector3();
    for (let k = 0; k < deep; k++) { const out = [pts[0]]; for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1], l = p.distanceTo(q); d.subVectors(q, p); side.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).cross(d).normalize(); out.push(p.clone().lerp(q, rnd(0.38, 0.62)).addScaledVector(side, l * rough * rnd(-1, 1)), q); } pts = out; }
    return pts;
  }
  // from, to: points; q: { life (ms), width, branches, rough, color, deep, gain }
  function bolt(from, to, q) {
    const b = Object.assign({ life: 260, width: 0.09, branches: 3, rough: 0.2, color: '#7aa2ff', deep: 5, gain: 1, born: clock, seed: Math.random() }, q); b.color = tone(b.color);
    const main = zig(from, to, b.rough, b.deep), L = from.distanceTo(to); b.lines = [{ p: main, w: 1, a: 1 }];
    for (let i = 0; i < b.branches; i++) { const k = Math.floor(rnd(0.15, 0.8) * (main.length - 1)), p = main[k], d = new THREE.Vector3().subVectors(to, from).normalize().multiplyScalar(L * rnd(0.12, 0.32)).add(new THREE.Vector3(rnd(-1, 1), rnd(-0.5, 0.3), rnd(-1, 1)).multiplyScalar(L * 0.16)), e = p.clone().add(d), c = zig(p, e, b.rough * 1.1, Math.max(2, b.deep - 2)); b.lines.push({ p: c, w: 0.5, a: 0.6 }); if (Math.random() < 0.6) { const k2 = Math.floor(c.length * rnd(0.3, 0.7)); b.lines.push({ p: zig(c[k2], c[k2].clone().add(d.clone().multiplyScalar(0.5).add(new THREE.Vector3(rnd(-1, 1), rnd(-1, 0.5), rnd(-1, 1)).multiplyScalar(L * 0.07))), b.rough, 2), w: 0.3, a: 0.45 }); } }
    bolts.push(b); o.wake();
    return b;
  }
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), sA = new THREE.Vector3(), sB = new THREE.Vector3(), jA = new THREE.Vector3(), jB = new THREE.Vector3();
  function stepBolts() {
    let n = 0;
    for (let i = bolts.length - 1; i >= 0; i--) if (clock - bolts[i].born >= bolts[i].life) bolts.splice(i, 1);
    for (const b of bolts) {
      const t = clock - b.born, k = t / b.life; if (t < 0) continue;
      // it strikes in a moment, holds with a gentle waver and dies away
      const al = smooth(0, 0.04, k) * Math.pow(1 - k, 0.8) * (0.86 + 0.14 * Math.sin(t * 0.09 + b.seed * 9)) * b.gain, j = 0.014 * (1 + 4 * k), step = Math.floor(t / 42);
      const shift = (p, i2, out) => { const s = Math.sin(i2 * 12.9 + step * 78.2 + b.seed * 41) * 43758.5; out.set(p.x + ((s % 1) - 0) * j, p.y, p.z + ((s * 1.7) % 1) * j); };
      for (const l of b.lines) for (let i = 0; i + 1 < l.p.length && n < SEGS; i++) {
        shift(l.p[i], i, jA); shift(l.p[i + 1], i + 1, jB); const u = i / (l.p.length - 1), w = b.width * l.w * (l.w < 1 ? 1 - 0.7 * u : 1);
        tA.subVectors(jB, jA); sA.subVectors(camera.position, jA).cross(tA).normalize(); sB.copy(sA);
        // the joint shares the side of the piece before it, so the ribbon has no gaps
        if (i && n && l.last) sA.copy(l.last); l.last = l.last || new THREE.Vector3(); l.last.copy(sB); if (!i) sA.copy(sB);
        const q = n * 12; tB.copy(jA).addScaledVector(sA, w); bP.set([tB.x, tB.y, tB.z], q); tB.copy(jA).addScaledVector(sA, -w); bP.set([tB.x, tB.y, tB.z], q + 3); tB.copy(jB).addScaledVector(sB, w); bP.set([tB.x, tB.y, tB.z], q + 6); tB.copy(jB).addScaledVector(sB, -w); bP.set([tB.x, tB.y, tB.z], q + 9);
        bU.set([1, 0, -1, 0, 1, 1, -1, 1], n * 8); const a0 = al * l.a * (l.w < 1 ? 1 - u : 1), a1 = al * l.a * (l.w < 1 ? 1 - (i + 1) / (l.p.length - 1) : 1), c = b.color; bC.set([c.r, c.g, c.b, a0, c.r, c.g, c.b, a0, c.r, c.g, c.b, a1, c.r, c.g, c.b, a1], n * 16); n++;
      }
    }
    boltG.setDrawRange(0, n * 6); boltM.visible = n > 0;
    if (n) for (const [k, s] of [['position', 12], ['uv', 8], ['aC', 16]]) { const a = boltG.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; }
  }

  // ------------------------------------------------------------------ traces on the board
  // One shader draws them all; u: what it is, its age and how far it has come. 0 scorch, 1 burnt star, 2 frost,
  // 3 powder, 4 cracks, 5 ring of light, 6 ink whirl, 7 glow,
  // 8 rime that grows in from the board's edge, 9 a seam of fire that runs round it both ways, 10 a rangoli: petals of coloured powder laid on the table round the board
  const KIND = { scorch: 0, star: 1, frost: 2, powder: 3, cracks: 4, ring: 5, ink: 6, glow: 7, rime: 8, seam: 9, rangoli: 10 };
  const TRACE_F = `uniform vec4 u, uR; uniform float uFallK, uCool; uniform vec3 c0, c1, uSun, uSky, uFallAt, uFall; varying vec2 vP; varying vec3 vW; ${NOISE}
    float fern(vec2 p, float grown) {   // ice grows out in feathers: branches of branches
      float r = length(p), a = atan(p.y, p.x), v = 0.0;
      for (int i = 0; i < 3; i++) { float f = float(i), n = 6.0 + 5.0 * f, w = a * n / 6.2832 + uR.x * (1.7 + f) + 0.35 * (fxN(vec3(p * (3.0 + 2.0 * f), f)) - 0.5), k = abs(fract(w) - 0.5) * 6.2832 * r / n; float s = abs(fract((r * (11.0 + 6.0 * f) - k * 7.0)) - 0.5); v = max(v, fxS(0.016, 0.004, k) + 0.75 * fxS(0.20, 0.06, s) * fxS(0.13 - 0.03 * f, 0.02, k)); }
      return v * fxS(grown, grown - 0.12, r + 0.14 * (fxB(vec3(p * 4.0, 5.0)) - 0.5));
    }
    void main() {
      if (vW.y > -0.2 && max(abs(vW.x), abs(vW.z)) > 5.07) discard;
      vec2 p = vP; float r = length(p), al = u.w, a = 0.0, shine = u.w; vec3 glow = vec3(0.0), body = c0; vec3 q = vec3(p * uR.y, uR.x * 7.0);
      vec3 d = uFallAt - vW; vec3 light = uSun * 0.8 + uSky + uFall / (1.0 + uFallK * dot(d, d));
      if (u.x < 0.5) {          // scorch: burnt black in the middle, brown at a torn edge, its cracks glow and cool
        float n = fxB(q * 3.0), e = r + 0.42 * (n - 0.5); a = fxS(0.92, 0.30, e) * 0.88; body = mix(c0 * 2.6, c0, fxS(0.75, 0.35, e));
        float k = pow(1.0 - abs(2.0 * fxN(q * 7.0 + 4.0) - 1.0), 7.0) + 0.5 * pow(1.0 - abs(2.0 * fxN(q * 15.0) - 1.0), 7.0); float h = u.z * fxS(0.85, 0.15, e); glow = c1 * (k * h * 3.4 + 0.5 * h * h * fxS(0.55, 0.0, r)) + vec3(1.0, 0.8, 0.45) * pow(k * h, 3.0) * 1.5;
      } else if (u.x < 1.5) {   // burnt star: lightning's branches, seared into the square
        float g = atan(p.y, p.x), v = 0.0; for (int i = 0; i < 3; i++) { float f = float(i), n = 5.0 + 4.0 * f, w = g * n / 6.2832 + uR.x * (1.3 + f) + (fxN(vec3(r * (5.0 + 4.0 * f) + f * 9.0, floor(g * 2.0), uR.x)) - 0.5) * (0.5 + 0.8 * r) ; float k = abs(fract(w) - 0.5) * 6.2832 * r / n; v = max(v, fxS(0.035 * (1.1 - r), 0.0, k) * fxS(1.0 - 0.18 * f, 0.5 - 0.1 * f, r)); }
        float s = fxS(0.5, 0.05, r + 0.3 * (fxB(q * 3.0) - 0.5)); a = max(s * 0.75, v * 0.8); glow = c1 * (v * u.z * 3.2 + s * u.z * u.z * 1.5) + vec3(1.0) * pow(v * u.z, 3.0) * 2.0;
      } else if (u.x < 2.5) {   // frost: feathers of ice over a thin white breath
        float f = fern(p, u.z), b = fxS(u.z, u.z - 0.35, r + 0.25 * (fxB(q * 2.0) - 0.5)); a = clamp(f * 0.85 + b * 0.42, 0.0, 0.94) * fxS(1.0, 0.86, r); body = mix(c1, c0, clamp(f + 0.3, 0.0, 1.0)); glow = vec3(1.0) * fxS(0.80, 0.95, fxN(vec3(p * 130.0, 1.0))) * b * 0.8;
      } else if (u.x < 3.5) {   // powder: lies thick in the middle, thins out in grains and little drifts
        float n = fxB(q * 2.6), g = clamp(1.6 * fxN(vec3(p * uR.y * 105.0, 2.0)) - 0.3, 0.0, 1.0), e = r + 0.5 * (n - 0.5); a = fxS(0.95, 0.15, e); a = clamp(a * 1.5 - g * 0.8 * (1.0 - a * 0.6), 0.0, 0.96); body = c0 * (0.82 + 0.3 * n + 0.14 * g); body *= 0.9 + 0.5 * clamp(fxB(q * 2.6 + vec3(0.12, 0.1, 0.0)) - n, -0.3, 0.3);
      } else if (u.x < 4.5) {   // cracks: dark lines with a lit lip, and short ones between them
        vec2 w = p + 0.13 * vec2(fxN(q * 4.0) - 0.5, fxN(q * 4.0 + 9.0) - 0.5); float g = atan(w.y, w.x), v = 0.0, l = 0.0; for (int i = 0; i < 2; i++) { float f = float(i), n = 7.0 + 6.0 * f, c = g * n / 6.2832 + uR.x * (1.0 + f), id = floor(c), o = fract(c) - 0.5, k = o * 6.2832 * r / n, t = 0.016 * (1.0 - r) * (1.0 - 0.35 * f), h = fxH(vec3(id, f, uR.x)); float on = fxS(u.z, u.z - 0.1, r * (1.0 + 0.5 * f) + 0.45 * h); v = max(v, fxS(t, t * 0.35, abs(k)) * on); l = max(l, fxS(t * 0.9, 0.0, abs(k - t * 1.3)) * on);
          float r0 = 0.16 + 0.42 * fxH(vec3(id, 3.0 + f, uR.x)), a2 = abs(r - r0 - o * 0.3 * (h - 0.5)); v = max(v, fxS(0.011, 0.004, a2) * step(h, 0.55) * fxS(u.z, u.z - 0.1, r + 0.2)); }
        a = max(v * 0.85, l * 0.35); body = mix(c1, c0, step(l, v));
      } else if (u.x < 5.5) {   // a ring of light that runs out over the board
        float w = r - u.z * 0.92; glow = c0 * (exp(-w * w * 260.0) + 0.25 * exp(-max(-w, 0.0) * 9.0) * step(w, 0.0)) * fxS(1.0, 0.8, r) * al; shine = 1.0; al = 0.0;
      } else if (u.x < 6.5) {   // ink: it turns, deeper and darker toward the eye of the whirl, wet where it catches the light
        vec2 o = p / max(r, 1e-3); float e = u.z * (0.84 + 0.20 * fxN(vec3(o * 1.7, u.y * 0.9 + uR.x))), g = atan(p.y, p.x) + 2.6 * log(r + 0.06) + u.y * 5.0, n = fxB(vec3(p * 3.0, u.y * 0.4)), s = 0.5 + 0.5 * sin(g * 3.0 + 3.5 * n); a = fxS(e, e - 0.045, r) * 0.985; float hole = fxS(0.42 * u.z, 0.03, r), f = 0.5 + 0.5 * sin(g * 7.0 + 6.0 * n);
        body = mix(c0, c1, s * 0.5 * (1.0 - hole)) * (1.0 - 0.85 * hole); float rim = fxS(0.05, 0.0, abs(r - e + 0.03)); glow = (light * 0.22 + 0.03) * mix(c1 * 2.4, vec3(1.0), 0.22) * (pow(s, 9.0) * (0.35 + 0.65 * f) * (1.0 - hole) * fxS(0.0, 0.5, r) + rim * 0.5) * step(r, e);
      } else if (u.x < 7.5) { float g = exp(-r * r * 4.5) - 0.011; glow = c0 * max(g, 0.0) * u.z * al; shine = 1.0; al = 0.0;
      } else if (u.x < 8.5) {   // rime: feathers of ice that grow in from the edge of the board
        float top = step(abs(p.x), abs(p.y)), sx = mix(p.y, p.x, top), sd = top * 2.0 + step(0.0, mix(p.x, p.y, top)), d0 = 1.0 - max(abs(p.x), abs(p.y)), v = 0.0;
        for (int i = 0; i < 3; i++) { float f = float(i), n = 3.5 + 3.5 * f, w = sx * n + 3.7 * f + sd * 5.3 + 1.1 * (fxN(vec3(p * (2.0 + 2.0 * f), f + uR.x)) - 0.5) + 0.5 * sin(d0 * 6.0 + sd + 2.0 * f), id = floor(w), h0 = fxH(vec3(id, f, sd + uR.x)), h1 = fxH(vec3(id + 7.0, f, sd + uR.x)), k = abs(fract(w) - 0.5) / n, h = u.z * (0.30 + 0.85 * h0), m = d0 * (9.0 + 7.0 * f + 4.0 * h1) - k * (17.0 + 9.0 * f) + 7.0 * h1, b = abs(fract(m) - 0.5), b2 = abs(fract(m * 3.0 + k * 90.0) - 0.5), wd = (0.13 - 0.024 * f) * fxS(h, h * 0.35, d0);
          v = max(v, fxS(h, h - 0.10, d0) * (fxS(0.0065, 0.001, k) + (0.80 * fxS(0.17, 0.03, b) + 0.30 * fxS(0.24, 0.04, b2) * fxS(0.40, 0.16, b)) * fxS(wd, wd * 0.15, k)) * (1.0 - 0.16 * f)); }
        float n2 = fxB(q * 1.1), c = fxS(u.z * 0.55, u.z * 0.55 - 0.5, d0 + 0.5 * (n2 - 0.5)) * fxS(0.0, 0.012, d0); a = clamp(0.72 * v + 0.24 * c, 0.0, 0.84) * fxS(0.0, 0.01, d0); body = mix(c1, c0, clamp(0.25 + v, 0.0, 1.0)); glow = vec3(1.0) * fxS(0.84, 0.95, fxN(vec3(p * uR.y * 42.0, 1.0))) * max(c, v) * 0.6;
      } else if (u.x > 9.5) {   // rangoli: uR: half the board, size, where it starts, how many petals go round; c0, c1 two of its colours
        vec2 w = p * uR.y; float l = length(w), g = atan(w.y, w.x), N = uR.w, th = abs(fract((g - uR.z) * 0.1591549 + 0.5) - 0.5) * 2.0, grown = fxS(th, th + 0.05, u.z * 1.06), n = fxN(vec3(w * 34.0, 3.0)), n2 = fxB(vec3(w * 5.0, 1.0)); vec3 col = c1; float on = 0.0, e = 0.03 + 0.03 * n;
        for (int i = 0; i < 3; i++) { float f = float(i), k = (fract(g * N / 6.2832 + 0.5 * mod(f, 2.0)) - 0.5) * 2.0, r0 = 5.75 + 0.44 * f, tip = r0 + 0.86 * (1.0 - pow(abs(k), 1.5)), in2 = tip - 0.2, in3 = tip - 0.40; float a1 = fxS(tip + e, tip - e, l) * fxS(r0 - 0.42, r0 - 0.3, l); if (a1 > 0.01) { on = max(on, a1); vec3 cc = i == 0 ? c1 : i == 1 ? c0 : vec3(0.92, 0.9, 0.84); cc = mix(cc, vec3(0.95, 0.93, 0.88), fxS(in2 - e, in2 + e, l)); cc = mix(cc, i == 1 ? vec3(0.02, 0.30, 0.22) : vec3(0.95, 0.55, 0.05), fxS(in3 + e, in3 - e, l)); float dt = length(vec2(k * 3.1416 * l / N, l - (r0 - 0.02))); cc = mix(cc, vec3(0.95, 0.93, 0.88), fxS(0.075, 0.05, dt)); if (i == 0 || l > r0 + 0.2) col = mix(col, cc, a1); } }
        vec2 o2 = abs(w); if (max(o2.x, o2.y) < uR.x) discard; a = on * grown * (0.80 + 0.2 * n) * fxS(0.02, 0.22, n2 + 0.1); body = col * (0.8 + 0.34 * n + 0.1 * n2);
      } else {                  // seam: uR: half the square it runs along, size, where it starts, how long it takes; it is white where it has just passed
        vec2 w = p * uR.y; float m = max(abs(w.x), abs(w.y)), d = abs(m - uR.x), s = abs(w.y) >= abs(w.x) ? (w.y < 0.0 ? (w.x / m + 1.0) * 0.5 : 2.5 - w.x / m * 0.5) : (w.x > 0.0 ? 1.5 + w.y / m * 0.5 : 3.5 - w.y / m * 0.5);
        float age = u.y - abs(fract(s * 0.25 - uR.z + 0.5) - 0.5) * 2.0 * uR.w, on = fxS(0.0, 0.05, age), heat = on * exp(-max(age, 0.0) * uCool), n = fxN(vec3(w * 7.0, 2.0)), core = exp(-d * d * 700.0), halo = exp(-d * d * 26.0);
        glow = (c1 * (halo * 0.34 + core * 2.4) * heat * (0.7 + 0.6 * n) + vec3(1.0, 0.9, 0.7) * core * pow(heat, 5.0) * 4.0); a = on * fxS(0.11, 0.02, d + 0.05 * n) * 0.75;
      }
      gl_FragColor = vec4(body * light * a * al + glow * shine, a * al);${END}
    }`;
  const TRACE_V = 'varying vec2 vP; varying vec3 vW; void main() { vP = position.xy * 2.0; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const flatG = new THREE.PlaneGeometry(1, 1), traces = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(flatG, new THREE.ShaderMaterial({ uniforms: { uCool: { value: 0.5 }, u: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector4(0, 1, 0, 0) }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, uSun: sun, uSky: sky, uFallAt: fall.at, uFall: fall.color, uFallK: fall.k }, vertexShader: TRACE_V, fragmentShader: TRACE_F, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); shown(m, 2); if (o.reflect) m.layers.disable(o.reflect); m.rotation.x = -Math.PI / 2; m.visible = false; m.position.y = 0.003 + i * 0.0003; return m; });
  let traceAt = 0;
  // q: { x, z, y (if not where things land there), r (half its size), life (ms), c0, c1, grow (ms until `to`), from, to, heat (ms it
  // glows), fadeIn, fadeOut (ms) }; a seam: { half, start, cool }
  function trace(kind, q) {
    let m = traces.find((t) => !t.visible); if (!m) { m = traces[traceAt++ % traces.length]; }
    const e = Object.assign({ x: 0, z: 0, r: 0.6, life: 5000, c0: '#1a1210', c1: '#ff6a18', grow: 300, from: 0, to: 1, heat: 0, fadeIn: 120, fadeOut: 900, born: clock, delay: 0, a: 1 }, q); e.born += e.delay;
    m.material.uniforms.u.value.set(KIND[kind], 0, e.from, 0); if (kind === 'seam') { m.material.uniforms.uR.value.set(e.half, e.r, e.start || 0, e.grow / 1000); m.material.uniforms.uCool.value = e.cool || 0.5; } else if (kind === 'rangoli') m.material.uniforms.uR.value.set(e.half, e.r, e.start || 0, e.petals || 16); else m.material.uniforms.uR.value.set(q.seed === undefined ? rnd(0, 50) : q.seed, e.r, 0, 0); m.material.uniforms.c0.value.copy(tone(e.c0)); m.material.uniforms.c1.value.copy(tone(e.c1));
    m.scale.set(e.r * 2, e.r * 2, 1); m.position.x = e.x; m.position.z = e.z; m.position.y = (e.y === undefined ? floorY(e.x, e.z) : e.y) + 0.003 + traces.indexOf(m) * 0.0003; m.rotation.z = kind === 'ink' || KIND[kind] > 7 ? 0 : rnd(0, TAU); m.userData.e = e; m.visible = true; o.wake();
    return e;
  }
  function stepTraces() {
    for (const m of traces) {
      if (!m.visible) continue; const e = m.userData.e, t = clock - e.born, u = m.material.uniforms.u.value; if (t >= e.life) { m.visible = false; continue; }
      u.y = t / 1000; u.z = e.heat ? Math.pow(Math.max(0, 1 - t / e.heat), 1.6) * (t < e.grow ? t / e.grow : 1) : lerp(e.from, e.to, e.ease ? e.ease(clamp01(t / e.grow)) : 1 - Math.pow(1 - clamp01(t / e.grow), 2)); u.w = t < 0 ? 0 : e.a * smooth(0, e.fadeIn, t) * (1 - smooth(e.life - e.fadeOut, e.life, t));
      if (e.close && t > e.life - e.close) u.z = e.to * (1 - Math.pow((t - e.life + e.close) / e.close, 2));
    }
  }

  // ------------------------------------------------------------------ whirls
  // A turning funnel of dust, snow or ink: torn streaks on shells, one inside the other, lit like the smoke.
  const WHIRLS = 3, whirls = [];
  const funnel = (() => { const g = new THREE.BufferGeometry(), L = 4, A = 32, R = 11, p = [], ix = []; for (let l = 0; l < L; l++) for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) p.push(i / A, j / R, l / (L - 1)); for (let l = 0; l < L; l++) for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const o2 = (l * (R + 1) + j) * (A + 1) + i; ix.push(o2, o2 + 1, o2 + A + 1, o2 + A + 1, o2 + 1, o2 + A + 2); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; })();
  function makeWhirl() {
    const u = { uHot: { value: 0 }, uEdge: { value: new THREE.Color(0, 0, 0) }, uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uC: { value: new THREE.Vector4() }, uE: { value: new THREE.Vector4() }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, uSun: sun, uSky: sky, uFallAt: fall.at, uFall: fall.color, uFallK: fall.k };
    const m = shown(new THREE.Mesh(funnel, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      // uA: place, height; uB: radius at the foot and the top, how it flares, how it sways; uC: time, turns a second, how dense, glow; uE: twist, seed, thinned, open toward the eye
      vertexShader: `uniform vec4 uA, uB, uC; varying vec3 vP, vN, vW; void main() { float g = position.x * 6.28318, v = position.y, l = position.z, r = mix(uB.x, uB.y, pow(v, uB.z)) * (0.34 + 0.66 * l); vec2 c = uB.w * v * vec2(sin(v * 2.6 + uC.x * 1.9), cos(v * 2.1 + uC.x * 1.5)); vP = position; vN = vec3(cos(g), 0.0, sin(g)); vW = vec3(uA.x + c.x + vN.x * r, uA.y + v * uA.w, uA.z + c.y + vN.z * r); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `${NOISE} uniform vec4 uA, uB, uC, uE; uniform float uFallK, uHot; uniform vec3 uEdge, c0, c1, uSun, uSky, uFallAt, uFall; varying vec3 vP, vN, vW;
        void main() {
          float v = vP.y, l = vP.z, r = mix(uB.x, uB.y, pow(v, uB.z)) * (0.34 + 0.66 * l), a = vP.x * 6.28318 - uC.x * 6.28318 * uC.y * (1.45 - 0.45 * l) + v * uE.x; vec2 o = vec2(cos(a), sin(a));
          float h = v * uA.w, n = fxB(vec3(o * (1.1 + r * 2.0), h * 4.6 - uC.x * 1.1 + l * 7.0 + uE.y)), b = 0.5 + 0.5 * sin(2.0 * a + h * 11.0 + 7.0 * n + l * 2.0), f = fxN(vec3(o * (5.0 + 9.0 * r), h * 24.0 + uE.y));
          if (uE.w > 0.5) { float w = fxB(vec3(o * 0.34 * r, h * 0.7 - uC.x * 0.3 + l * 5.0 + uE.y)); n = 0.62 * fxB(vec3(o * 0.75 * r, h * 2.3 + 3.2 * w + uE.y)) + 0.38 * w; b = 0.5 * n + 0.5 * fxN(vec3(o * 2.6 * r, h * 11.0 + 7.0 * w)); f = 0.5 * n + 0.5 * fxN(vec3(o * 11.0 * r, h * 34.0 + 9.0 * w)); }
          float d = 0.62 * n + 0.26 * b + 0.12 * f, e = clamp(abs(dot(normalize(cameraPosition - vW), vN)), 0.0, 1.0);
          float al = fxS(0.38 + 0.3 * uE.z, 0.80 + 0.2 * uE.z, d) * uC.z * fxS(0.0, 0.10, v) * fxS(1.0, 0.62, v) * fxS(0.02, 0.55, e); al *= 1.0 - uE.w * fxS(-0.25, 0.45, dot(vN.xz, normalize(cameraPosition.xz - uA.xz))); if (al < 0.004) discard;
          vec3 q = uFallAt - vW; float s = clamp(0.55 + 0.45 * dot(vN, normalize(vec3(-0.55, 0.0, 0.6))) + 0.5 * (d - 0.55), 0.0, 1.2); vec3 c = mix(c1, c0, clamp(d * 1.5 - 0.35, 0.0, 1.0));
          gl_FragColor = vec4((c * (uSun * s + uSky + uFall / (1.0 + uFallK * dot(q, q)) + uC.w) + uHot * (c1 * d + c0 * pow(d, 4.0) * 3.0)) * al + uEdge * al * max(1.0 - al, 0.0) * 2.4, al * (1.0 - 0.55 * min(uHot, 1.0)));${END}
        }` })), 6);
    m.visible = false; const w = { m, u, e: null }; whirls.push(w); return w;
  }
  // q: { x, y, z, h (height), r0, r1 (foot and top), flare, sway, spin (turns a second), a (how dense), twist, c0, c1, glow, hot (it burns), edge (the colour its thin parts shine in), open (1: nothing of it between the eye and the board; over 0.5 it is soft and wide, like a storm), life (ms), fadeIn, fadeOut (ms), follow(e, k) }
  function whirl(q) {
    while (whirls.length < WHIRLS) makeWhirl(); const w = whirls.find((v) => !v.m.visible) || whirls[0], e = Object.assign({ x: 0, y: 0, z: 0, h: 1.4, r0: 0.16, r1: 0.5, flare: 1.4, sway: 0.08, spin: 1.5, a: 0.5, twist: 3, c0: '#e8cb95', c1: '#a8824a', glow: 0, hot: 0, open: 0, life: 1200, fadeIn: 200, fadeOut: 400, delay: 0, seed: rnd(0, 30), born: clock }, q); e.born += e.delay; w.e = e;
    w.u.c0.value.copy(tone(e.c0)); w.u.c1.value.copy(tone(e.c1)); if (e.edge) w.u.uEdge.value.copy(tone(e.edge)); else w.u.uEdge.value.setRGB(0, 0, 0); w.m.visible = true; stepWhirls(); o.wake();
    return e;
  }
  function stepWhirls() {
    for (const w of whirls) {
      if (!w.m.visible) continue; const e = w.e, t = clock - e.born; if (t >= e.life) { w.m.visible = false; continue; } if (e.follow) e.follow(e, clamp01(t / e.life), t);
      const in1 = smooth(0, e.fadeIn, t), out = smooth(e.life - e.fadeOut, e.life, t);
      w.u.uA.value.set(e.x, floorY(e.x, e.z) + e.y, e.z, e.h * (0.35 + 0.65 * in1)); w.u.uB.value.set(e.r0, e.r1 * (1 + 0.35 * out), e.flare, e.sway); w.u.uC.value.set(t / 1000 + 3, e.spin, e.a * in1 * (1 - out), e.glow); w.u.uE.value.set(e.twist, e.seed, out, e.open); w.u.uHot.value = e.hot * (1 - 0.6 * out);
    }
  }

  // ------------------------------------------------------------------ puddles
  // Liquid on the board: round blobs that flow into one another, with a swollen edge that catches the lamps.
  const POOLS = 2, BLOBS = 14, pools = [];
  const RINGS = 8;
  function makePool() {
    const u = { uB: { value: Array.from({ length: BLOBS }, () => new THREE.Vector4(0, 0, 0, 0)) }, uRim: { value: 0.07 }, uSheen: { value: new THREE.Color(0, 0, 0) }, uLake: { value: new THREE.Vector4(0, 0, 0, 0) }, uLk: { value: new THREE.Vector4(0, 1, 0, 1) }, uSky0: { value: new THREE.Color(0, 0, 0) }, uSky1: { value: new THREE.Color(0, 0, 0) }, uRg: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -1, 0)) } };
    const mt = new THREE.MeshPhysicalMaterial({ color: '#3a1a0c', roughness: 0.09, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.04, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    mt.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = position.xy * 2.0;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vPool; ${STEP} uniform vec4 uB[${BLOBS}]; uniform float uRim; uniform vec3 uSheen, uSky0, uSky1;
        uniform vec4 uLake, uLk, uRg[${RINGS}];   // uLake: half the board, how far out it reaches, where it starts, how far round it has come; uLk: time, scale, drawn back, how high its waves; uRg: rings on it: where, how old, how strong
        float lake(vec2 p) { vec2 w = p * uLk.y; float r = length(w), g = atan(w.x, -w.y), th = abs(fract((g - uLake.z) * 0.1591549 + 0.5) - 0.5) * 2.0, R = uLake.y + 0.20 * sin(g * 5.0 + 1.0) + 0.11 * sin(g * 11.0 + 3.0) - uLk.z; return clamp(0.5 + 2.4 * min(min(R - r, max(abs(w.x), abs(w.y)) - uLake.x + 0.35), (uLake.w * 1.08 - th) * 3.1416 * r + 0.3 * sin(r * 5.0 + uLk.x * 2.0)), 0.0, 1.3); }
        float pool(vec2 p) { float v = uLake.x > 0.0 ? lake(p) : 0.0; for (int i = 0; i < ${BLOBS}; i++) { vec4 b = uB[i]; if (b.z <= 0.0) continue; vec2 d = p - b.xy; v += exp(-max(dot(d, d) / (b.z * b.z) - 0.2, 0.0) * 2.6); } return v; }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat pv = pool(vPool), pe = fwidth(pv) + 1e-4; float pa = fxS(0.5 - pe, 0.5 + pe, pv); if (pa < 0.01) discard; diffuseColor.a *= pa;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float e = 0.01; vec2 g = vec2(pool(vPool + vec2(e, 0.0)) - pool(vPool - vec2(e, 0.0)), pool(vPool + vec2(0.0, e)) - pool(vPool - vec2(0.0, e))) / (2.0 * e); float h = 1.0 - fxS(0.5, 1.05, pv); g *= -h * h * uRim * 3.2; if (uLake.x > 0.0) { vec2 q = vPool * uLk.y; float a = uLk.x; vec2 gw = 0.055 * vec2(sin(q.x * 2.3 + a * 1.9 + 1.4 * sin(q.y * 1.7 - a)), sin(q.y * 2.6 - a * 1.6 + 1.3 * sin(q.x * 1.9 + a * 0.8))) + 0.022 * vec2(sin(q.x * 7.1 - a * 3.1 + q.y * 3.0), sin(q.y * 6.3 + a * 2.7 - q.x * 2.0)); g += gw * uLk.w;
            for (int i = 0; i < ${RINGS}; i++) { vec4 R = uRg[i]; if (R.z < 0.0) continue; vec2 d = q - R.xy; float l = length(d) + 1e-4, b = l - 0.25 - R.z * 1.25; g += d / l * sin(b * 17.0) * exp(-b * b * 7.0) * R.w * exp(-R.z * 0.9) * fxS(0.0, 0.12, R.z); } } vec3 w = normalize(vec3(g.x, 1.0, -g.y)); normal = normalize((viewMatrix * vec4(w, 0.0)).xyz); }`)
        .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal = normal;\n#endif').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uSheen * (1.0 - fxS(0.5, 0.9, pv));\nif (uSky1.b > 0.0) { vec3 kv = normalize(vViewPosition), kr = (vec4(reflect(-kv, normal), 0.0) * viewMatrix).xyz; float ku = clamp(kr.y, 0.0, 1.0), kf = 0.05 + 0.95 * pow(1.0 - clamp(dot(kv, normal), 0.0, 1.0), 5.0); totalEmissiveRadiance += mix(uSky1, uSky0, pow(ku, 0.5)) * (0.4 + 2.0 * kf); }');
    };
    mt.customProgramCacheKey = () => 'fx-pool';
    const m = shown(new THREE.Mesh(flatG, mt), 3); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.visible = false; if (o.reflect) m.layers.disable(o.reflect);
    const p = { m, u, e: null }; pools.push(p); return p;
  }
  // blobs: [{ x, z, r, delay, grow }] about (x, z) in squares; the puddle stays for life ms, then draws together and dries.
  // sky: [overhead, at the horizon], what water shows that lies open under a sky of its own, not under this room
  // lake: { half (of the board), out (how far it reaches), from (the angle where it starts), run (ms until it closes), still (1: no waves) }
  // runs round the board instead; clear: how much of the table it hides
  function puddle(q) {
    while (pools.length < POOLS) makePool(); const p = pools.find((w) => !w.m.visible) || pools[0], e = Object.assign({ x: 0, z: 0, r: 1.4, color: '#3a1a0c', rough: 0.09, life: 5000, dry: 1100, sheen: '#000000', blobs: [], born: clock }, q); p.e = e; if (!e.lake) p.u.uLake.value.set(0, 0, 0, 0);
    p.m.material.color.copy(tone(e.color)); p.m.material.roughness = e.rough; p.m.material.envMapIntensity = e.mirror || 1; p.m.material.opacity = e.clear || 1; e.rings = []; p.u.uSheen.value.copy(tone(e.sheen)); p.u.uSky0.value.copy(tone(e.sky ? e.sky[0] : '#000000')); p.u.uSky1.value.copy(tone(e.sky ? e.sky[1] : '#000000')); p.m.scale.set(e.r * 2, e.r * 2, 1); p.m.position.set(e.x, (e.y === undefined ? floorY(e.x, e.z) : e.y) + 0.006, e.z); p.m.visible = true; stepPools(); o.wake();
    return e;
  }
  // a ring runs out over the lake from (x, z), where something fell into it
  function ripple(e, x, z, k) { if (e.rings.length >= RINGS) e.rings.shift(); e.rings.push([x, z, clock, k || 0.3]); }
  function stepPools() {
    for (const p of pools) {
      if (!p.m.visible) continue; const e = p.e, t = clock - e.born; if (t >= e.life) { p.m.visible = false; continue; }
      const out = 1 - Math.pow(clamp01((t - e.life + e.dry) / e.dry), 2);
      if (e.lake) { const k = clamp01(t / e.lake.run); p.u.uLake.value.set(e.lake.half, e.lake.out, e.lake.from, k * (1.6 - 0.6 * k)); p.u.uLk.value.set(t / 1000, e.r, 3.2 * (1 - out), 1 - (e.lake.still || 0)); p.u.uRg.value.forEach((v, i) => { const q = e.rings[i]; if (q) v.set(q[0], -q[1], (clock - q[2]) / 1000, q[3]); else v.z = -1; }); }
      p.u.uB.value.forEach((v, i) => { const b = e.blobs[i]; if (!b) { v.set(0, 0, 0, 0); return; } const k = clamp01((t - (b.delay || 0)) / (b.grow || 300)), g = 1 - Math.pow(1 - k, 2.4); v.set((b.x0 === undefined ? b.x : lerp(b.x0, b.x, g)) / e.r, -(b.z0 === undefined ? b.z : lerp(b.z0, b.z, g)) / e.r, b.r * g * out / e.r, 0); });
    }
  }

  // ------------------------------------------------------------------ dunes
  // Sand that the wind has blown into dunes on the table round the board: long backs on the side it comes from, sharp crests,
  // steep fronts, low before the eye and high behind the board. They come with the wind, wander with it and go with it.
  // q: { back (the angle that is straight behind the board), wind (the angle it blows to), high, life, come, go (ms), c0, c1 }
  const DUNE = { len: 3.3, crest: 0.74, far: 9.6 };
  let dune = null;
  // how high the sand lies at a place; the shader has the same rule
  function duneAt(x, z) {
    if (!dune || !dune.m.visible) return 0; const D = dune.u.uD.value, W = dune.u.uW.value, u = x * W.x + z * W.y, v = z * W.x - x * W.y, back = x * W.z + z * W.w, r = Math.hypot(x, z), b = Math.max(Math.abs(x), Math.abs(z));
    const q = ((u + 0.55 * Math.sin(v * 0.85 + 0.7) + 0.22 * Math.sin(v * 2.3 + 2) - D.x * 0.22) / DUNE.len % 1 + 1) % 1, s = q < DUNE.crest ? Math.pow(Math.sin(q / DUNE.crest * 1.5708), 1.35) : Math.pow(1 - (q - DUNE.crest) / (1 - DUNE.crest), 1.35), wob = 0.6 * Math.sin(v * 1.7);
    let h = lerp(0.46, D.w, smooth(-1, 6, back)) * (0.16 + 0.84 * s * (0.74 + 0.26 * Math.sin(v * 0.9 + u * 0.35))); h *= smooth(7.6, 6.5, r + 0.25 * Math.sin(Math.atan2(z, x) * 5)) * smooth(0, 3, lerp(-DUNE.far, DUNE.far + 3.6, D.y) - u + wob) * (1 - smooth(0, 3, lerp(-DUNE.far, DUNE.far + 3.6, D.z) - u + wob)); const lim = lerp(0.42, 3, smooth(5.1, 6.6, b)); return Math.min(h, lim);
  }
  function makeDunes() {
    if (dune) return dune; const n = amount() < 1 ? 76 : 124, R = 7.75, P = [], I = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) P.push((i / n * 2 - 1) * R, 0, (j / n * 2 - 1) * R);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, x = ((i + 0.5) / n * 2 - 1) * R, z = ((j + 0.5) / n * 2 - 1) * R; if (Math.max(Math.abs(x), Math.abs(z)) < 4.9 || Math.hypot(x, z) > R) continue; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I);
    const u = { uD: { value: new THREE.Vector4(0, 0, 0, 1) }, uW: { value: new THREE.Vector4(1, 0, 0, -1) }, uS0: { value: new THREE.Color('#e6bd7c') }, uS1: { value: new THREE.Color('#9a6430') } };
    const fn = `uniform vec4 uD, uW; // uD: time (s), how far it has come, how far it has gone, how high behind the board; uW: the wind, what is behind
      float duneH(vec2 p) { float u = dot(p, uW.xy), v = p.y * uW.x - p.x * uW.y, back = dot(p, uW.zw), b = max(abs(p.x), abs(p.y));
        float q = fract((u + 0.55 * sin(v * 0.85 + 0.7) + 0.22 * sin(v * 2.3 + 2.0) - uD.x * 0.22) / ${DUNE.len.toFixed(2)}), s = q < ${DUNE.crest} ? pow(sin(q / ${DUNE.crest} * 1.5708), 1.35) : pow(max(0.0, 1.0 - (q - ${DUNE.crest}) / ${(1 - DUNE.crest).toFixed(2)}), 1.35), wob = 0.6 * sin(v * 1.7);
        float h = mix(0.46, uD.w, fxS(-1.0, 6.0, back)) * (0.16 + 0.84 * s * (0.74 + 0.26 * sin(v * 0.9 + u * 0.35)));
        h *= (1.0 - fxS(6.5, 7.6, length(p) + 0.25 * sin(atan(p.y, p.x) * 5.0))) * fxS(0.0, 3.0, mix(-${DUNE.far}, ${(DUNE.far + 3.6).toFixed(1)}, uD.y) - u + wob) * (1.0 - fxS(0.0, 3.0, mix(-${DUNE.far}, ${(DUNE.far + 3.6).toFixed(1)}, uD.z) - u + wob));
        float there = fxS(0.0, 3.0, mix(-${DUNE.far}, ${(DUNE.far + 3.6).toFixed(1)}, uD.y) - u + wob) * (1.0 - fxS(0.0, 3.0, mix(-${DUNE.far}, ${(DUNE.far + 3.6).toFixed(1)}, uD.z) - u + wob)); return max(min(h, mix(0.42, 3.0, fxS(5.1, 6.6, b))), there * (0.30 + 0.08 * sin(v * 2.1)) * (1.0 - fxS(5.0, 5.95, b))); }`;
    const mt = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.94, metalness: 0, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    mt.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec2 vDn; ${STEP} ${fn}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvDn = position.xz; transformed.y += duneH(vDn);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vDn; uniform vec3 uS0, uS1; ${NOISE} ${fn}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float dh = duneH(vDn), dn = fxN(vec3(vDn * 5.0, 1.0)), dg = fxN(vec3(vDn * 70.0, 2.0)); diffuseColor.a *= fxS(0.0, 0.045, dh - 0.012 - 0.03 * dn); if (diffuseColor.a < 0.01) discard;
          vec2 de = vec2(0.02, 0.0), dd = vec2(duneH(vDn + de.xy) - duneH(vDn - de.xy), duneH(vDn + de.yx) - duneH(vDn - de.yx)) / 0.04; float lee = fxS(0.1, 0.9, -dot(dd, uW.xy));
          diffuseColor.rgb = mix(uS0, uS1, 0.55 * lee + 0.16 * (1.0 - dn)) * (0.88 + 0.24 * dg);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float rp = dot(vDn, uW.xy) * 36.0 + 2.6 * fxN(vec3(vDn * 1.3, 4.0)) + 1.2 * fxN(vec3(vDn * 4.0, 8.0)) - uD.x * 1.1; vec2 rg = uW.xy * cos(rp) * 0.24 * (1.0 - 0.8 * lee) * (1.0 - fxS(0.25, 0.9, fwidth(rp))) + 0.10 * (vec2(dg, fxN(vec3(vDn * 70.0, 9.0))) - 0.5); normal = normalize((viewMatrix * vec4(normalize(vec3(-dd.x - rg.x, 1.0, -dd.y - rg.y)), 0.0)).xyz); }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.85, 0.55) * step(0.988, fxH(floor(vec3(vDn * 42.0, 1.0)))) * pow(0.5 + 0.5 * sin(uD.x * 3.0 + vDn.x * 90.0 + vDn.y * 70.0), 6.0) * 0.7;'); };
    mt.customProgramCacheKey = () => 'fx-dune';
    const m = shown(new THREE.Mesh(g, mt), 2); m.receiveShadow = true; m.visible = false; if (o.reflect) m.layers.disable(o.reflect); return dune = { m, u, e: null };
  }
  function dunes(q) { makeDunes(); const e = Object.assign({ life: 9000, come: 2600, go: 1700, high: 1.3, back: Math.PI, c0: '#e6bd7c', c1: '#9a6430', born: clock }, q), w = e.wind === undefined ? e.back + 1.35 : e.wind; dune.e = e; dune.u.uW.value.set(Math.sin(w), Math.cos(w), Math.sin(e.back), Math.cos(e.back)); dune.u.uS0.value.copy(tone(e.c0)); dune.u.uS1.value.copy(tone(e.c1)); dune.m.position.y = floorY(20, 20) + 0.004; dune.m.visible = true; stepDunes(); o.wake(); return e; }
  function stepDunes() { if (!dune || !dune.m.visible) return; const e = dune.e, t = clock - e.born; if (t >= e.life) { dune.m.visible = false; return; } dune.u.uD.value.set(t / 1000, smooth(0, e.come, t), smooth(e.life - e.go, e.life, t), e.high); }

  // ------------------------------------------------------------------ strokes
  // A stroke of a great brush through the air: a ribbon that always shows its flat side, wet and full where the brush was
  // pressed down, drawn out in single hairs where it runs dry, with leaf gold in the ink. q: { path: [[x, y, z], ...], w (half
  // its width), life, head(ms), tail(ms) (how far along it has been drawn, and wiped away: 0 to 1), c0, c1 (thick, thin), gold }
  const STROKES = 6, NIB = 110, strokes = [];
  function makeStroke() {
    const g = new THREE.BufferGeometry(), I = [], S = new Float32Array((NIB + 1) * 4); for (let i = 0; i <= NIB; i++) { S.set([-1, i / NIB, 1, i / NIB], i * 4); if (i < NIB) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); }
    for (const k of ['position', 'aT']) { const a = new THREE.BufferAttribute(new Float32Array((NIB + 1) * 6), 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.setAttribute('aS', new THREE.BufferAttribute(S, 2)); g.setIndex(I);
    const m = shown(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uE: { value: new THREE.Vector4(0, 0, 1, 0) }, uK: { value: new THREE.Vector4(0, 0.3, 1, 0.5) }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() } }, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false,
      vertexShader: `${STEP} attribute vec3 aT; attribute vec2 aS; uniform vec4 uE, uK; varying vec2 vS; // uE: head, tail, how long, which; uK: time, half its width, how thick, gold
        void main() { vS = aS; float s = aS.y; vec3 p = position + 0.07 * vec3(sin(uK.x * 1.3 + s * 9.0 + uE.w), sin(uK.x * 1.1 + s * 7.0), cos(uK.x * 1.2 + s * 8.0)), m = (viewMatrix * vec4(p, 1.0)).xyz, t = (viewMatrix * vec4(aT, 0.0)).xyz, n = normalize(cross(t, m));
          float w = uK.y * (0.22 + 0.78 * pow(sin(3.1416 * clamp(s * 0.86 + 0.1, 0.0, 1.0)), 0.8)) * (0.26 + 0.74 * pow(abs(sin(atan(t.y, t.x) - 0.9)), 0.8)) * (1.0 + 0.14 * sin(s * 15.0 + uE.w * 5.0)) * (0.35 + 0.65 * fxS(0.0, 0.05, uE.x - s)) * (0.3 + 0.7 * fxS(0.0, 0.08, s - uE.y)); gl_Position = projectionMatrix * vec4(m + n * aS.x * w, 1.0); }`,
      fragmentShader: `${NOISE} uniform vec4 uE, uK; uniform vec3 c0, c1; varying vec2 vS;
        void main() { float s = vS.y, q = vS.x, hd = uE.x - s, tl = s - uE.y; if (hd < 0.0 || tl < 0.0) discard; float l = s * uE.z;
          float h1 = fxN(vec3(q * 6.0 + uE.w * 9.0, l * 0.34, 1.0)), h2 = fxN(vec3(q * 24.0, l * 0.75, uE.w)), h3 = fxN(vec3(q * 58.0, l * 1.6, 3.0)), hairs = 0.42 * h1 + 0.36 * h2 + 0.22 * h3, load = fxN(vec3(l * 0.55, uE.w * 3.0, 2.0));
          float dry = mix(0.04, 0.66, fxS(0.12, 1.0, s + 0.4 * (load - 0.5))) + 0.3 * fxS(0.07, 0.0, hd), edge = 1.0 - fxS(0.68, 1.0, abs(q) + 0.55 * (h2 - 0.5) + 0.25 * (h1 - 0.5));
          float a = edge * fxS(dry - 0.07, dry + 0.07, hairs + 0.16 * (1.0 - abs(q))) * fxS(0.0, 0.012, hd) * fxS(0.0, 0.05, tl); if (a < 0.01) discard;
          float wet = fxS(0.5, 0.0, hd), ridge = q - 0.22 - 0.9 * (h1 - 0.5); vec3 col = mix(c1, c0, fxS(0.02, 0.24, hairs + 0.16 * (1.0 - abs(q)) - dry)); col += vec3(0.80, 0.80, 1.0) * exp(-ridge * ridge * 70.0) * fxS(0.40, 0.72, h2) * (0.07 + 0.5 * wet);
          // leaf gold that the ink has caught along one edge
          float gk = fxS(0.34, 0.80, -q + 0.5 * (h1 - 0.5)) * fxS(0.42, 0.54, 0.65 * fxN(vec3(q * 5.0, l * 1.9, 7.0)) + 0.35 * fxN(vec3(q * 17.0, l * 8.0, 9.0))); col = mix(col, mix(vec3(0.50, 0.24, 0.04), vec3(1.25, 0.90, 0.42), pow(0.5 + 0.5 * sin(l * 7.0 + h2 * 9.0 + uK.x * 1.6), 2.0)), gk * uK.w);
          gl_FragColor = vec4(col, a * uK.z);${END} }` })), 6);
    m.visible = false; const k = { m, e: null }; strokes.push(k); return k;
  }
  function stroke(q) {
    while (strokes.length < STROKES) makeStroke(); const k = strokes.find((w) => !w.m.visible) || strokes[0], e = Object.assign({ w: 0.34, life: 4000, c0: '#050409', c1: '#5a3fb0', gold: 0.9, a: 0.97, head: (ms) => ms / 800, tail: () => 0, born: clock + (q.delay || 0), seed: rnd(0, 9) }, q), c = new THREE.CatmullRomCurve3(e.path.map((p) => new THREE.Vector3(...p))), P = k.m.geometry.attributes.position, A = k.m.geometry.attributes.aT; e.curve = c; e.len = c.getLength();
    for (let i = 0; i <= NIB; i++) { const p = c.getPointAt(i / NIB), t = c.getTangentAt(i / NIB); for (const d of [0, 1]) { P.setXYZ(i * 2 + d, p.x, p.y, p.z); A.setXYZ(i * 2 + d, t.x, t.y, t.z); } } P.needsUpdate = A.needsUpdate = true;
    k.e = e; const u = k.m.material.uniforms; u.c0.value.copy(tone(e.c0)); u.c1.value.copy(tone(e.c1)); k.m.visible = true; stepStrokes(); o.wake(); return e;
  }
  function stepStrokes() { for (const k of strokes) { if (!k.m.visible) continue; const e = k.e, t = clock - e.born; if (t >= e.life) { k.m.visible = false; continue; } const u = k.m.material.uniforms; u.uE.value.set(t < 0 ? -1 : clamp01(e.head(t)), t < 0 ? 0 : clamp01(e.tail(t)), e.len, e.seed); u.uK.value.set(T, e.w, e.a * (e.fade ? clamp01((e.life - t) / e.fade) : 1), e.gold); } }

  // ------------------------------------------------------------------ jets
  // Chocolate that leaps through the air: a stream of drops that run together, each where its own flight has brought
  // it, thicker and thinner along its way. All of them are one mesh.
  const JETS = 12, jets = []; let jetM = null, jetA = null;
  function makeJets() {
    const L = 46, R = 9, g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let j = 0; j <= L; j++) for (let i = 0; i <= R; i++) p.push(j / L, i / R * TAU, 0); for (let j = 0; j < L; j++) for (let i = 0; i < R; i++) { const a = j * (R + 1) + i; ix.push(a, a + R + 1, a + 1, a + 1, a + R + 1, a + R + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); jetA = {}; for (const k of ['jA', 'jB', 'jC']) { jetA[k] = new THREE.InstancedBufferAttribute(new Float32Array(JETS * 4), 4); jetA[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, jetA[k]); } g.instanceCount = 0;
    const u = { uJT: { value: 0 } }, mt = new THREE.MeshPhysicalMaterial({ color: '#3a1a0c', roughness: 0.12, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.06 });
    mt.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      // jA: where it leaves, from when; jB: how fast, until when; jC: gravity, how thick, where it lands, seed
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 jA, jB, jC; uniform float uJT; ${NOISE}
        vec3 jetP, jetN; void jet() {
          float G = jC.x, T = (jB.y + sqrt(max(jB.y * jB.y + 2.0 * G * (jA.y - jC.z), 0.0))) / G, a0 = max(0.0, uJT - jB.w), a1 = min(uJT - jA.w, T), s = position.x; jetN = vec3(0.0, 1.0, 0.0); jetP = jA.xyz - vec3(0.0, 50.0, 0.0); if (a1 <= a0 || uJT < jA.w) return;
          float a = mix(a0, a1, s), tau = uJT - a, k = a / T; vec3 c = jA.xyz + jB.xyz * a - vec3(0.0, 0.5 * G * a * a, 0.0), t = normalize(jB.xyz - vec3(0.0, G * a, 0.0)), q = normalize(cross(t, abs(t.x) < 0.8 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0))), w = cross(q, t);
          float r = jC.y * (0.62 + 0.9 * fxN(vec3(tau * 9.0, jC.w, 0.0)) * (0.5 + 0.8 * k) + 0.3 * fxN(vec3(tau * 23.0, jC.w, 5.0)) * k); r *= sqrt(clamp(min((1.0 - s) * (a1 < T - 0.01 ? 16.0 : 400.0), s * (a0 > 0.0 ? 16.0 : 400.0)), 0.0, 1.0));
          jetN = cos(position.y) * q + sin(position.y) * w; jetP = c + jetN * r; }`).replace('#include <beginnormal_vertex>', 'jet(); vec3 objectNormal = jetN;').replace('#include <begin_vertex>', 'vec3 transformed = jetP;');
    };
    mt.customProgramCacheKey = () => 'fx-jets';
    jetM = shown(new THREE.Mesh(g, mt), 1); jetM.visible = false; jetM.userData.u = u; return jetM;
  }
  // q: { x, y, z, vx, vy, vz, g, r (how thick), floor, flow (ms it runs), color }; gives { T: its flight in ms, x, z: where it lands }
  function jet(q) {
    if (!jetM) makeJets(); const e = Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 6, vz: 0, g: 9, r: 0.1, floor: -0.46, flow: 1200, delay: 0, seed: rnd(0, 50) }, q), fl = (e.vy + Math.sqrt(Math.max(0, e.vy * e.vy + 2 * e.g * (e.y - e.floor)))) / e.g; e.born = clock + e.delay; e.life = e.flow + fl * 1000; if (q.color) jetM.material.color.copy(tone(q.color)); if (jets.length >= JETS) jets.shift(); jets.push(e); o.wake();
    e.T = fl * 1000; e.tx = e.x + e.vx * fl; e.tz = e.z + e.vz * fl; return e;
  }
  function stepJets() {
    if (!jetM) return; for (let i = jets.length - 1; i >= 0; i--) if (clock - jets[i].born >= jets[i].life) jets.splice(i, 1);
    jets.forEach((e, i) => { jetA.jA.setXYZW(i, e.x, e.y, e.z, e.born / 1000); jetA.jB.setXYZW(i, e.vx, e.vy, e.vz, (e.born + e.flow) / 1000); jetA.jC.setXYZW(i, e.g, e.r, e.floor, e.seed); });
    jetM.userData.u.uJT.value = clock / 1000; jetM.geometry.instanceCount = jets.length; jetM.visible = jets.length > 0; if (jets.length) for (const k in jetA) jetA[k].needsUpdate = true;
  }

  // ------------------------------------------------------------------ a vine
  // Two stems that wind round each other along the board's edge; they grow both ways from a place on it.
  let vineM = null, vine = null;
  function makeVine() {
    const N = 300, R = 5, p = [], n = [], c = [], ix = [], a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), q = new THREE.Vector3(), w = new THREE.Vector3();
    for (let j = 0; j < 2; j++) for (let i = 0; i <= N; i++) { vinePath(i / N, j, a); vinePath(i / N + 0.002, j, b); t.subVectors(b, a).normalize(); q.crossVectors(t, w.set(0, 1, 0)).normalize(); w.crossVectors(q, t); const r = 0.055 + 0.016 * Math.sin(i * 1.7 + j * 2); for (let k = 0; k <= R; k++) { const g = k / R * TAU, nx = q.x * Math.cos(g) + w.x * Math.sin(g), ny = q.y * Math.cos(g) + w.y * Math.sin(g), nz = q.z * Math.cos(g) + w.z * Math.sin(g); p.push(a.x, a.y, a.z); n.push(nx, ny, nz); c.push(i / N, r); } if (i < N) for (let k = 0; k < R; k++) { const o2 = (j * (N + 1) + i) * (R + 1) + k; ix.push(o2, o2 + 1, o2 + R + 1, o2 + R + 1, o2 + 1, o2 + R + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aV', new THREE.Float32BufferAttribute(c, 2)); g.setIndex(ix);
    const u = { uV: { value: new THREE.Vector4() } }, mt = new THREE.MeshStandardMaterial({ color: '#5a8038', roughness: 0.55, metalness: 0 });
    mt.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 aV; uniform vec4 uV; ${STEP}`).replace('#include <begin_vertex>', 'float vd = abs(fract(aV.x - uV.x + 0.5) - 0.5) * 2.0; vec3 transformed = position + normal * aV.y * fxS(uV.y, uV.y - 0.08, vd) * uV.z; if (vd > uV.y) transformed.y -= 60.0;'); }; mt.customProgramCacheKey = () => 'fx-vine';
    vineM = shown(new THREE.Mesh(g, mt), 1); vineM.visible = false; vineM.castShadow = true; vineM.userData.u = u; return vineM;
  }
  // a place on stem j: s from 0 to 1 round the board, its corners rounded
  const VINE = 4.56;
  function vinePath(s, j, out) { s = ((s % 1) + 1) % 1; const a = s * 4, i = Math.floor(a), f = (a - i) * 2 - 1, h = VINE, e = Math.pow(Math.abs(f), 14) * 0.16, w = s * TAU * 22 + j * Math.PI, d = h + 0.07 * Math.cos(w) - e + 0.05 * Math.sin(s * TAU * 7), y = 0.13 + 0.08 * Math.sin(w) + 0.05 * Math.sin(s * TAU * 9 + 1), l = f * (h - 0.02); return i === 0 ? out.set(l, y, d) : i === 1 ? out.set(d, y, -l) : i === 2 ? out.set(-l, y, -d) : out.set(-d, y, l); }
  // q: { start (0 to 1), grow (ms until it has gone all round), life, fadeOut (ms) }
  function grow(q) { if (!vineM) makeVine(); vine = Object.assign({ start: 0, grow: 3000, life: 9000, fadeOut: 900, born: clock }, q); vineM.visible = true; stepVine(); o.wake(); return vine; }
  function stepVine() { if (!vine) return; const t = clock - vine.born; if (t >= vine.life) { vine = null; vineM.visible = false; moved = true; return; } vineM.userData.u.uV.value.set(vine.start, 1.1 * smooth(0, 1, clamp01(t / vine.grow)), 1 - smooth(vine.life - vine.fadeOut, vine.life, t), 0); if (t < vine.grow) moved = true; }

  // ------------------------------------------------------------------ the chocolate fountain
  // Three tiers of gold rise out of the table, chocolate wells up at the top and falls from dish to dish.
  // Made for a height of 1; up to three stand at once.
  let fountG = null, fountC = null, fount = null;
  function makeFountain() {
    const pts = (l) => l.map(([x, y]) => new THREE.Vector2(x, y)), u = { uFt: { value: 0 }, uFk: { value: new THREE.Vector2(0, 0) }, uFy: { value: 0 }, uSun: sun, uSky: sky, uFallC: fall.color }, A = 48;
    // the gold: a foot, a dish, and three canopies on a stem; '1' marks an edge, which is fluted
    const G = [[0.2, 0], [0.21, 0.008], [0.2, 0.024], [0.13, 0.04], [0.06, 0.06], [0.05, 0.085], [0.08, 0.1], [0.2, 0.118], [0.3, 0.142], [0.345, 0.156, 1], [0.37, 0.167, 1], [0.379, 0.184, 1], [0.368, 0.2, 1], [0.35, 0.2, 1], [0.335, 0.184], [0.29, 0.166], [0.05, 0.15], [0.034, 0.17], [0.05, 0.21], [0.05, 0.25], [0.034, 0.3], [0.03, 0.37], [0.05, 0.4], [0.13, 0.409], [0.2, 0.401], [0.234, 0.391, 1], [0.245, 0.395, 1], [0.246, 0.405, 1], [0.238, 0.413, 1], [0.21, 0.43], [0.16, 0.462], [0.1, 0.49], [0.03, 0.514], [0.028, 0.53], [0.036, 0.56], [0.03, 0.605], [0.1, 0.629], [0.138, 0.622], [0.155, 0.615, 1], [0.164, 0.619, 1], [0.165, 0.628, 1], [0.158, 0.635, 1], [0.138, 0.65], [0.1, 0.68], [0.06, 0.702], [0.026, 0.712], [0.024, 0.73], [0.03, 0.755], [0.024, 0.785], [0.065, 0.8], [0.084, 0.795, 1], [0.092, 0.8, 1], [0.092, 0.808, 1], [0.086, 0.814, 1], [0.07, 0.828], [0.045, 0.85], [0.016, 0.866], [0.022, 0.892], [0.032, 0.907], [0.031, 0.92], [0.014, 0.938], [0.012, 0.958], [0.022, 0.972], [0.017, 0.989], [0, 1]];
    const gold = new THREE.LatheGeometry(pts(G), A); { const P = gold.attributes.position; for (let i = 0; i <= A; i++) for (let j = 0; j < G.length; j++) if (G[j][2]) { const n = i * G.length + j, k = 1 + 0.032 * Math.cos(i / A * TAU * 12); P.setX(n, P.getX(n) * k); P.setZ(n, P.getZ(n) * k); } gold.computeVertexNormals(); }
    const flow = new THREE.LatheGeometry(new THREE.SplineCurve(pts([[0.018, 0.88], [0.03, 0.875], [0.05, 0.862], [0.072, 0.842], [0.086, 0.825], [0.095, 0.812], [0.098, 0.799], [0.0985, 0.78], [0.099, 0.745], [0.1, 0.712], [0.103, 0.698], [0.112, 0.688], [0.128, 0.674], [0.145, 0.658], [0.158, 0.644], [0.168, 0.632], [0.172, 0.619], [0.173, 0.6], [0.1745, 0.56], [0.176, 0.51], [0.178, 0.476], [0.182, 0.463], [0.194, 0.455], [0.21, 0.443], [0.228, 0.429], [0.243, 0.416], [0.252, 0.403], [0.2545, 0.388], [0.256, 0.35], [0.2585, 0.29], [0.261, 0.23], [0.264, 0.2], [0.27, 0.184], [0.284, 0.18], [0.31, 0.181], [0.34, 0.187]])).getSpacedPoints(76), 40);
    const inst = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFu; varying vec2 vFy;').replace('#include <project_vertex>', '#include <project_vertex>\nvFu = uv; vFy = vec2((modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y, position.y);'); };
    const mg = new THREE.MeshStandardMaterial({ color: '#f0bf5c', metalness: 1, roughness: 0.2 }), mc = new THREE.MeshPhysicalMaterial({ color: '#54280f', metalness: 0, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
    mg.onBeforeCompile = (s) => { inst(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFy; uniform float uFy;').replace('#include <clipping_planes_fragment>', 'if (vFy.x < uFy) discard;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.05;'); };
    mg.customProgramCacheKey = () => 'fx-fount-gold';
    mc.onBeforeCompile = (s) => { inst(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vFu, vFy; uniform float uFy, uFt; uniform vec2 uFk; uniform vec3 uSun, uSky, uFallC; ${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `if (vFy.x < uFy) discard; float fa = vFu.x * 6.28318, fs = vFu.y, fy = vFy.y; vec2 fo = vec2(cos(fa), sin(fa)); float fn = fxN(vec3(fo * 3.0, 2.0)) + 0.4 * fxN(vec3(fo * 9.0, 6.0)); if (fs > uFk.x - 0.10 * fn || fs < uFk.y - 0.08 * fn) discard;
        float fh = 0.9 * fxN(vec3(fo * 5.0, fy * 2.0 + uFt * 0.7)) + 0.5 * fxN(vec3(fo * 13.0, fy * 4.0 + uFt * 1.5)) + 0.16 * fxN(vec3(fo * 30.0, fy * 9.0 + uFt * 2.2)) + 0.5 * fxN(vec3(fo * 3.0, fy * 15.0 + uFt * 1.9));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), dx = clamp(dFdx(fh), -0.3, 0.3), dy = clamp(dFdy(fh), -0.3, 0.3); normal = normalize(abs(det) * normal + 0.10 * sign(det) * (dx * r1 + dy * r2)); }`)
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\nclearcoatNormal = normal;')
      // wet: two tall windows always mirror in it, so it shines in a dark room too
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 iv = normalize(vViewPosition), rf = reflect(-iv, normal); float az = atan(rf.x, rf.z), fr = pow(1.0 - clamp(abs(dot(iv, normal)), 0.0, 1.0), 3.0), w1 = exp(-pow((az + 0.85) / 0.20, 2.0)), w2 = exp(-pow((az - 1.15) / 0.12, 2.0)), up = fxS(-0.55, 0.05, rf.y) * fxS(1.0, 0.55, rf.y); vec3 lt = uSun * 0.30 + uSky * 0.5 + uFallC * 0.045; totalEmissiveRadiance += diffuseColor.rgb * (uSky * 0.5 + 0.10 + 0.5 * fr) + lt * vec3(1.0, 0.90, 0.78) * ((0.85 * w1 + 0.45 * w2) * up + 0.20 * fxS(0.55, 0.95, rf.y) + 0.10 * fr); }`); };
    mc.customProgramCacheKey = () => 'fx-fount-choc';
    fountG = shown(new THREE.InstancedMesh(gold, mg, 3), 1); fountC = shown(new THREE.InstancedMesh(flow, mc, 3), 1); fountG.castShadow = true; for (const m of [fountG, fountC]) { m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); } fountC.userData.u = u; u.uFy.value = floorY(20, 20) + 0.004; return fountG;
  }
  // q: { list: [{ x, z, h (how tall), delay }], rise (ms), pour (ms until it runs over the last dish), life, sink (ms) }
  function fountain(q) { if (!fountG) makeFountain(); fount = Object.assign({ rise: 900, pour: 1900, life: 9000, sink: 900, born: clock }, q); fountG.count = fountC.count = Math.min(3, fount.list.length); fountG.visible = fountC.visible = true; stepFountain(); o.wake(); return fount; }
  function stepFountain() {
    if (!fount) return; const t = clock - fount.born, f = fount, u = fountC.userData.u; if (t >= f.life) { fount = null; fountG.visible = fountC.visible = false; moved = true; return; }
    f.list.forEach((e, i) => { if (i > 2) return; const k = smooth(0, f.rise, t - (e.delay || 0)) * (1 - smooth(f.life - f.sink, f.life, t)), y = floorY(20, 20) - e.h * 0.93 * (1 - k); M.makeScale(e.h, e.h, e.h).setPosition(e.x, y, e.z); fountG.setMatrixAt(i, M); fountC.setMatrixAt(i, M); });
    fountG.instanceMatrix.needsUpdate = fountC.instanceMatrix.needsUpdate = true; u.uFt.value = t / 1000; u.uFk.value.set(1.15 * clamp01((t - f.rise * 0.7) / f.pour), 1.15 * smooth(f.life - f.sink * 1.9, f.life - f.sink * 0.5, t)); if (t < f.rise * 1.4 || t > f.life - f.sink) moved = true;
  }

  // ------------------------------------------------------------------ skin: what happens to the piece itself
  // The piece's own materials are copied once with this shader in them and lent to the piece while the
  // effect has it, so gold still looks like gold where the fire has not reached yet.
  const MODE = { none: 0, burn: 1, volt: 2, petal: 3, stone: 4, choc: 5, frost: 6, cut: 7, ink: 8, sand: 9, light: 10, night: 11, gilt: 12 };
  const SKIN = `
    uniform vec4 uFx, uFxA, uFxP; uniform vec3 uFx0, uFx1, uFx2; varying vec3 vFxQ; ${NOISE}
    float fxMatte = 0.0;`;
  const SKIN_MAIN = `if (uFx.x > 0.5) {
      vec3 q = vFxQ; float H = uFxA.x, y = q.y / H, k = uFx.y, d = uFx.z, t = uFx.w, n = fxB(q * 7.0 + uFxA.y), rim = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.4);
      if (uFx.x < 1.5) {          // fire: it chars from the foot up, the front glows, cracks glow in the black; then it is eaten away from the head down
        float f = k * 1.75 - 0.2 - n * 0.55 - y * 0.5, c = fxS(0.0, 0.22, f), e = fxS(-0.14, 0.02, f) * (1.0 - fxS(0.02, 0.26, f)), v = pow(1.0 - abs(2.0 * fxN(q * 12.0 + 5.0) - 1.0), 8.0);
        diffuseColor.rgb *= mix(1.0, 0.04, c); roughnessFactor = mix(roughnessFactor, 0.95, c); metalnessFactor *= 1.0 - c; fxMatte = c; totalEmissiveRadiance += uFx0 * (e * 2.6 + c * (v * 2.6 + 0.10 * fxN(q * 5.0 - vec3(0.0, t * 2.0, 0.0))) * (1.0 - 0.4 * d)) + uFx1 * (pow(v, 3.0) * c * 2.2 + e * e * 0.9);
        float g = n * 0.5 + fxN(q * 21.0) * 0.22 + (1.0 - y) * 0.6, w = d * 1.42 - g; if (d > 0.0 && w > 0.0) discard; totalEmissiveRadiance += (uFx0 + uFx1 * 0.5) * 5.0 * fxS(-0.10, 0.0, w) * step(0.001, d);
      } else if (uFx.x < 2.5) {   // lightning: arcs crawl over it, its edges burn blue, at last it is white all over
        float l = abs(fxB(q * 5.0 + vec3(0.0, -t * 2.6, t)) - 0.5), a = fxS(0.045, 0.0, l) + 0.35 * fxS(0.13, 0.0, l); diffuseColor.rgb *= 1.0 - 0.75 * k; totalEmissiveRadiance += uFx0 * (a * 3.2 * k + rim * 2.2 * k) + uFx1 * (pow(a, 3.0) * 3.0 * k + d * d * 4.5);
      } else if (uFx.x < 3.5) {   // petals: it pales to their colour and comes apart from the head down, along soft scales
        vec2 s = vec2(atan(q.z, q.x) * 2.2, q.y * 7.5); s.x += 0.5 * mod(floor(s.y), 2.0); vec2 f = fract(s) - 0.5; float sc = fxH(vec3(floor(s), 3.0)), e = length(f * vec2(1.0, 0.8)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(uFx0, uFx1, sc) * (1.0 - 0.45 * fxS(0.3, 0.55, e)), fxS(0.0, 0.5, k * 1.5 - 0.5 * sc)); roughnessFactor = mix(roughnessFactor, 0.6, k); metalnessFactor *= 1.0 - k; fxMatte = k;
        float g = sc * 0.42 + (1.0 - y) * 0.75 - 0.10 * e, w = d * 1.3 - g; if (d > 0.0 && w > 0.0) discard; totalEmissiveRadiance += uFx0 * (0.14 * k + 1.1 * fxS(-0.12, 0.0, w) * step(0.001, d));
      } else if (uFx.x < 4.5) {   // stone: it greys from where it was struck
        float f = k * 1.6 - 0.1 - n * 0.4 - distance(q, uFxP.xyz) / H * 0.9, c = fxS(0.0, 0.10, f); vec3 s = mix(uFx0, uFx1, fxS(0.35, 0.7, n)) * (0.78 + 0.44 * fxN(q * 46.0)); diffuseColor.rgb = mix(diffuseColor.rgb, s, c); roughnessFactor = mix(roughnessFactor, 0.93, c); metalnessFactor *= 1.0 - c; fxMatte = c; float v = fxS(0.045, 0.0, abs(fxB(q * 4.2 + 11.0) - 0.5)); diffuseColor.rgb *= 1.0 - 0.8 * v * d; totalEmissiveRadiance += uFx2 * fxS(-0.10, 0.0, f) * (1.0 - c) * 0.6;
      } else if (uFx.x < 5.5) {   // chocolate: poured over its head, it runs down in tongues
        float g = atan(q.z, q.x), r = 0.34 * pow(fxN(vec3(g * 1.9, 4.0, uFxA.y)), 1.6) + 0.12 * fxN(vec3(g * 6.0, 1.0, uFxA.y)), f = k * (1.25 + 0.34) - (1.0 - y) - (0.34 - r) * fxS(0.02, 0.3, k), c = fxS(0.0, 0.025, f), e = fxS(0.10, 0.0, f) * c;
        diffuseColor.rgb = mix(diffuseColor.rgb, uFx0 * (1.0 + 0.35 * rim), c); roughnessFactor = mix(roughnessFactor, 0.13, c); metalnessFactor *= 1.0 - c; normal = normalize(mix(normal, normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), c)); normal = normalize(normal + e * 0.5 * (viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz); fxMatte = 0.0; totalEmissiveRadiance += uFx1 * (rim * 0.12 + e * 0.05) * c * (1.0 - d);
      } else if (uFx.x < 6.5) {   // frost: white feathers climb it, it glitters, its edges go blue
        float f = k * 1.6 - 0.12 - n * 0.35 - y * 0.95, c = fxS(0.0, 0.16, f), v = 1.0 - abs(2.0 * fxN(q * vec3(26.0, 9.0, 26.0)) - 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, mix(uFx1, uFx0, 0.35 + 0.65 * v), c * (0.72 + 0.2 * v)); roughnessFactor = mix(roughnessFactor, 0.38, c); metalnessFactor *= 1.0 - c; fxMatte = c * 0.6; totalEmissiveRadiance += c * (uFx1 * (0.10 + 0.55 * rim) + vec3(1.0) * step(0.985, fxH(floor(q * 95.0))) * 1.6) + uFx0 * fxS(-0.07, 0.0, f) * (1.0 - c) * 0.9;
      } else if (uFx.x < 7.5) {   // cut: a white-hot line; only one side of it is drawn, and the cut glows and cools
        float s = dot(q, uFxP.xyz) + uFxP.w; if (s * uFxA.z > 0.0) discard; float h = exp(-abs(s) * (9.0 + 26.0 * d)) * k; h *= 0.8 + 0.4 * n; totalEmissiveRadiance += uFx0 * h * 2.4 + uFx1 * h * h * 4.0 + vec3(1.0) * pow(h, 5.0) * 6.0; diffuseColor.rgb *= 1.0 - 0.7 * fxS(0.1, 0.6, h);
        if (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.02); metalnessFactor = 0.0; totalEmissiveRadiance = (uFx0 * 2.0 + uFx1 * (0.8 + 1.4 * k)) * (0.25 + k) * (0.7 + 0.6 * n); }
        float w = uFxA.w * 1.35 - n * 0.6 - fxN(q * 21.0) * 0.3 - 0.3 * (1.0 - h); if (uFxA.w > 0.0 && w > 0.0) discard; totalEmissiveRadiance += (uFx0 + uFx1 * 0.4) * 5.0 * fxS(-0.10, 0.0, w) * step(0.001, uFxA.w);
      } else if (uFx.x < 8.5) {   // ink: it climbs in waves, black and wet, violet where it catches the light
        float g = atan(q.z, q.x), f = k * 1.45 - 0.08 - y - 0.13 * sin(g * 3.0 + t * 5.0) * (1.0 - k) - 0.14 * n, c = fxS(0.0, 0.03, f); diffuseColor.rgb = mix(diffuseColor.rgb, uFx0, c); roughnessFactor = mix(roughnessFactor, 0.10, c); metalnessFactor *= 1.0 - c; normal = normalize(mix(normal, normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), c)); totalEmissiveRadiance += uFx1 * (rim * 0.5 + 0.35 * fxS(0.09, 0.0, f) * c) * c;
      } else if (uFx.x < 9.5) {   // sand: it turns to grains, and the wind takes them from one side
        float f = k * 1.6 - 0.1 - n * 0.5, c = fxS(0.0, 0.3, f), g = fxH(floor(q * 75.0)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(uFx0, uFx1, g) * (0.8 + 0.35 * n), c); roughnessFactor = mix(roughnessFactor, 1.0, c); metalnessFactor *= 1.0 - c; fxMatte = c; float w = d * 1.7 - (0.5 + dot(q.xz, uFxP.xz) * 0.9) - (1.0 - y) * 0.35 - 0.30 * n - 0.12 * g; if (d > 0.0 && w > 0.0) discard;
      } else if (uFx.x < 10.5) {  // light: it glows from inside (uFxP.w: it is lit from below, by a jet) and is gone in it, from the foot up (uFxP.z 1: from the head down)
        float w = d * 1.3 - n * 0.55 - fxN(q * 17.0) * 0.3 - mix(0.25 * y, 0.45 * (1.0 - y), uFxP.z); if (d > 0.0 && w > 0.0) discard; totalEmissiveRadiance += uFx0 * (k * (0.35 + 1.5 * rim)) + uFx1 * (3.0 * fxS(-0.12, 0.0, w) * step(0.001, d) ); if (uFxP.w > 0.0) totalEmissiveRadiance += uFx1 * uFxP.w * 5.0 * (diffuseColor.rgb + 0.035) * fxS(1.05, 0.0, y) * (0.25 + 0.75 * clamp(0.55 - inverseTransformDirection(normal, viewMatrix).y, 0.0, 1.0));
      } else if (uFx.x > 11.5) {  // gilt: leaf by leaf it is covered in gold, from the crown down
        vec2 s = vec2(atan(q.z, q.x) * 2.7, q.y * 6.5 + 0.9 * fxN(q * 3.0)); s.x += 0.5 * mod(floor(s.y), 2.0) + 0.5 * fxN(q * 4.0 + 9.0); vec2 fr = abs(fract(s) - 0.5); float leaf = fxH(vec3(floor(s), 7.0)), lap = fxS(0.44, 0.5, max(fr.x, fr.y));
        float f = k * 1.62 - 0.12 - (1.0 - y) * 0.95 - leaf * 0.34, c = fxS(0.0, 0.035, f), e = fxS(0.0, 0.02, f) * fxS(0.22, 0.0, f);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(1.0, 0.66, 0.24), vec3(1.0, 0.77, 0.36), leaf) * (1.0 - 0.16 * lap), c); roughnessFactor = mix(roughnessFactor, 0.17 + 0.10 * leaf + 0.22 * lap * fxN(q * 40.0), c); metalnessFactor = mix(metalnessFactor, 1.0, c); normal = normalize(mix(normal, normalize(normal + 0.05 * (viewMatrix * vec4(fxN(q * 11.0) - 0.5, fxN(q * 11.0 + 5.0) - 0.5, fxN(q * 11.0 + 9.0) - 0.5, 0.0)).xyz), c));
        totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(0.0), c) + (uFx0 * e * 1.5 + uFx1 * step(0.992, fxH(floor(q * 60.0))) * fxS(0.75, 1.0, sin(t * 7.0 + 40.0 * fxH(floor(q * 60.0) + 3.0))) * 2.6) * c;
      } else {                    // night: it turns into a piece of the night sky, full of stars, and goes up star by star
        float f = k * 1.5 - 0.1 - n * 0.35 - y * 0.35, c = fxS(0.0, 0.14, f), band = fxS(0.35, 0.75, fxB(q * 3.2 + vec3(0.0, t * 0.12, 4.0))), st = 0.0;
        for (int i = 0; i < 3; i++) { float z = i == 0 ? 8.0 : i == 1 ? 15.0 : 27.0; vec3 g = q * z, id = floor(g), o = fract(g) - 0.5 - 0.3 * (vec3(fxH(id + 1.0), fxH(id + 2.0), fxH(id + 3.0)) - 0.5); float h = fxH(id + 7.0); float l = length(o); st += (fxS(0.16, 0.02, l) + 0.35 * fxS(0.42, 0.0, l)) * step(0.5, h) * (0.5 + 0.5 * sin(t * (2.0 + 5.0 * h) + h * 40.0)) * (0.5 + 1.5 * fract(h * 17.0)); }
        diffuseColor.rgb = mix(diffuseColor.rgb, uFx0 * 0.05, c); roughnessFactor = mix(roughnessFactor, 0.16, c); metalnessFactor *= 1.0 - c; normal = normalize(mix(normal, normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0), 0.6 * c));
        totalEmissiveRadiance += c * (uFx0 * (0.012 + 0.16 * band * band + 0.42 * rim) + uFx2 * 0.12 * band * fxB(q * 9.0) + mix(vec3(1.0), uFx1, 0.35) * st * 3.0) + uFx1 * fxS(-0.07, 0.0, f) * (1.0 - c) * 0.9;
        float w = d * 1.34 - n * 0.42 - fxN(q * 19.0) * 0.28 - 0.38 * (1.0 - y); if (d > 0.0 && w > 0.0) discard; totalEmissiveRadiance += uFx1 * 2.4 * fxS(-0.07, 0.0, w) * step(0.001, d);
      }
    }`;
  const SHAPED = `${STEP}
    uniform mat4 uFxI, uFxW; uniform vec4 uFxA, uFxD; varying vec3 vFxQ;
    // the piece gives way: uFxD.x it slumps into a puddle, .y it is wrung about its axis, .z it is drawn down through the board, .w it stretches
    vec3 fxBend(vec3 q, inout vec3 n) {
      float H = uFxA.x, y = clamp(q.y / H, 0.0, 1.2);
      if (uFxD.x > 0.0) { float m = uFxD.x, a = atan(q.z, q.x), low = fxS(0.75, 0.0, y), s = 1.0 + m * m * (0.28 + 0.62 * low) + 0.16 * m * low * sin(a * 3.0 + uFxA.y) + 0.07 * m * sin(a * 7.0 + 2.0); float lean = 0.10 * sin(m * 3.14159) * y; q = vec3(q.x * s + lean, q.y * (1.0 - m * (0.93 + 0.05 * y)) + 0.012 * m - 0.075 * fxS(0.80, 1.0, m), q.z * s); n = normalize(mix(n, vec3(0.0, 1.0, 0.0), m * 0.75)); }
      if (uFxD.y != 0.0 || uFxD.z > 0.0) { float w = uFxD.y * y + uFxD.y * 0.35, c = cos(w), s = sin(w), p = uFxD.z; float thin = mix(1.0, 0.22 + 0.55 * y * (1.0 - p), fxS(0.0, 0.7, p) * fxS(1.3, 0.0, y - p * 0.6)); q.xz = mat2(c, s, -s, c) * q.xz * thin; n.xz = mat2(c, s, -s, c) * n.xz; q.y = q.y * (1.0 + 0.25 * sin(p * 3.14159)) - p * p * (H + 0.35); }
      if (uFxD.w != 0.0) { q.y *= 1.0 + uFxD.w; q.xz *= 1.0 - 0.4 * uFxD.w; }
      return q;
    }`;
  const skins = new WeakMap(), origin = new WeakMap();
  const block = () => ({ uFx: { value: new THREE.Vector4() }, uFxA: { value: new THREE.Vector4(1, 0, 1, 0) }, uFxP: { value: new THREE.Vector4() }, uFxD: { value: new THREE.Vector4() }, uFx0: { value: new THREE.Color() }, uFx1: { value: new THREE.Color() }, uFx2: { value: new THREE.Color() }, uFxI: { value: new THREE.Matrix4() }, uFxW: { value: new THREE.Matrix4() } });
  function patched(mat, u, tag) {
    const c = mat.clone(), old = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey.call(mat) : '';
    c.onBeforeCompile = function (s, r) {
      if (old) old.call(this, s, r); Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + SHAPED).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ vFxQ = (uFxI * modelMatrix * vec4(position, 1.0)).xyz; }\nvec3 fxT = position; if (dot(abs(uFxD), vec4(1.0)) > 0.0) { mat3 fxM = mat3(uFxI * modelMatrix); vec3 fn = fxM * objectNormal; fxT = (inverse(modelMatrix) * uFxW * vec4(fxBend(vFxQ, fn), 1.0)).xyz; objectNormal = fn * fxM; }').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = fxT;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + SKIN).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + SKIN_MAIN).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - fxMatte;\n#endif');
    };
    // (its shadow is drawn the way the piece's own is, so that needs no shader of its own either)
    c.shadowSide = mat.shadowSide !== null && mat.shadowSide !== undefined ? mat.shadowSide : mat.side === THREE.FrontSide ? THREE.BackSide : mat.side === THREE.BackSide ? THREE.FrontSide : THREE.DoubleSide;
    c.customProgramCacheKey = () => 'fx-skin|' + key; c.userData = Object.assign({}, mat.userData, { fx: tag });
    return c;
  }
  // the copies of a material: one for the standing piece, one (both sides drawn) for a cut, one for its parts
  const whole = block(), half = block(), broken = block();
  function skinOf(mat, which) { mat = origin.get(mat) || mat; let s = skins.get(mat); if (!s) skins.set(mat, s = {}); if (!s[which]) { s[which] = patched(mat, which === 'parts' ? broken : which === 'half' ? half : whole, which); origin.set(s[which], mat); if (which !== 'parts') s[which].side = THREE.DoubleSide; } return s[which]; }
  const colours = (u, c) => { if (c) [u.uFx0, u.uFx1, u.uFx2].forEach((v, i) => { if (c[i]) v.value.copy(tone(c[i])); }); };
  // Puts the effect's skin on a piece: dress(obj, 'burn', [colours]) gives { set(k, d), bend(melt, twist, sink, stretch), off() }
  function dress(obj, mode, cs, q) {
    q = q || {}; const u = q.half ? half : whole, was = []; obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj), H = Math.max(0.2, (box.max.y - box.min.y)) / (obj.scale.y || 1);
    obj.traverse((m) => { if (m.isMesh && m.material) { was.push([m, m.material, m.castShadow]); m.material = Array.isArray(m.material) ? m.material.map((x) => skinOf(x, q.half ? 'half' : 'whole')) : skinOf(m.material, q.half ? 'half' : 'whole'); } });
    u.uFx.value.set(MODE[mode] || 0, 0, 0, 0); u.uFxA.value.set(H, q.seed === undefined ? rnd(0, 20) : q.seed, q.side || 1, 0); u.uFxD.value.set(0, 0, 0, 0); colours(u, cs); u.uFxP.value.set(...(q.plane || [0, 0, 0, 0]));
    const born = clock, me = { H, u, obj, set(k, d, e) { u.uFx.value.y = k; u.uFx.value.z = d || 0; u.uFx.value.w = (clock - born) / 1000; if (e !== undefined) u.uFxA.value.w = e; me.place(); }, mode(n, c) { u.uFx.value.x = MODE[n] || 0; colours(u, c); }, bend(a, b, c, d) { u.uFxD.value.set(a || 0, b || 0, c || 0, d || 0); moved = true; },
      place() { obj.updateMatrixWorld(true); u.uFxW.value.copy(obj.matrixWorld); u.uFxI.value.copy(obj.matrixWorld).invert(); }, shadow(on) { for (const w of was) w[0].castShadow = on && w[2]; moved = true; }, off() { for (const [m, mt, s] of was) { m.material = mt; m.castShadow = s; } was.length = 0; u.uFxD.value.set(0, 0, 0, 0); } };
    me.place();
    return me;
  }

  // ------------------------------------------------------------------ a piece broken into parts
  const Break = (typeof ChacklateBreak !== 'undefined' ? ChacklateBreak : require('./break3d.js'))(THREE);
  const rawU = { uRaw0: { value: new THREE.Color('#9c8d7b') }, uRaw1: { value: new THREE.Color('#6d6155') }, uRawG: { value: new THREE.Color(0, 0, 0) }, uRaw: { value: new THREE.Vector4(0.94, 1, 0, 0) } };
  // what is inside: rough stone, clear ice, chocolate, or glowing where it was torn. uRaw: roughness, how rugged, clear, how bright it glows
  const rawM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, metalness: 0 });
  rawM.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, rawU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRq;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRq = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRq; uniform vec3 uRaw0, uRaw1, uRawG; uniform vec4 uRaw; ${NOISE}
      float rugged(vec3 p) { return abs(fxN(p * 9.0) - 0.5) * 1.2 + 0.7 * abs(fxN(p * 21.0 + 3.0) - 0.5) + 0.22 * fxN(p * 55.0); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat rh = rugged(vRq); roughnessFactor = uRaw.x; diffuseColor.rgb = mix(uRaw1, uRaw0, clamp(0.35 + rh * 1.1, 0.0, 1.0)) * (1.0 + uRaw.y * (0.24 * fxN(vRq * 120.0) - 0.12));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(vRq), sy = dFdy(vRq); float e = 0.006; vec3 g = (vec3(rugged(vRq + vec3(e,0,0)), rugged(vRq + vec3(0,e,0)), rugged(vRq + vec3(0,0,e))) - rh) / e; vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); normal = normalize(abs(det) * normal + 0.055 * uRaw.y * sign(det) * (dot(g, sx) * r1 + dot(g, sy) * r2)); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rr = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 2.0); totalEmissiveRadiance += uRawG * uRaw.w * (0.45 + 1.3 * rh) + uRaw0 * uRaw.z * (0.12 + 0.8 * rr);');
  };
  rawM.customProgramCacheKey = () => 'fx-raw';
  const cuttings = new Map(), jobs = [];
  // Cuts a kind of piece ahead of time, a few milliseconds a frame (key: the set, the piece and its side)
  function prepare(key, obj, cells) { if (!Break || cuttings.has(key) || !o.rich() || o.level() >= 4) return; cuttings.set(key, null); let h = 7; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; jobs.push({ key, job: Break.cut(obj, { cells: cells || 20, seed: h }) }); }
  function work(ms) { const end = performance.now() + ms; while (jobs.length && performance.now() < end) { const j = jobs[0]; let r; try { r = j.job.next(); } catch (e) { r = { done: true, value: null }; if (typeof console !== 'undefined') console.warn('fx: not cut', j.key, e && e.message); } if (r.done) { cuttings.set(j.key, r.value || null); jobs.shift(); if (r.value && warmParts) warmParts(r.value); } } return jobs.length > 0; }
  function finish(key) { const i = jobs.findIndex((j) => j.key === key); if (i >= 0) { const [j] = jobs.splice(i, 1); let r; do r = j.job.next(); while (!r.done); cuttings.set(key, r.value || null); } return cuttings.get(key) || null; }
  function forget(keep) { for (const [k, c] of cuttings) if (!keep || !keep(k)) { if (c) c.geometry.dispose(); cuttings.delete(k); } for (let i = jobs.length - 1; i >= 0; i--) if (!cuttings.has(jobs[i].key)) jobs.splice(i, 1); }
  let warmParts = null;
  const broke = [];
  // The piece in its parts, standing where it stood. look: { mode, colours } for the skin they keep, raw: what is inside.
  // Gives null when this piece has not been cut (yet): the effect then does without.
  function shatter(key, obj, look) {
    const c = finish(key); if (!c) return null;
    const L = look || {}, p = Break.parts(c, c.mats.map((m) => skinOf(m, 'parts')), rawM), r = L.raw || {};
    rawU.uRaw0.value.copy(tone(r.light || '#a8998a')); rawU.uRaw1.value.copy(tone(r.dark || '#6d6155')); rawU.uRawG.value.copy(tone(r.glow || '#000000')); rawU.uRaw.value.set(r.rough === undefined ? 0.94 : r.rough, r.rugged === undefined ? 1 : r.rugged, r.clear || 0, r.heat || 0);
    broken.uFxI.value.identity(); broken.uFxW.value.identity(); broken.uFxD.value.set(0, 0, 0, 0); broken.uFx.value.set(MODE[L.mode] || 0, L.k === undefined ? 1 : L.k, L.d || 0, 0); broken.uFxA.value.set(c.H, L.seed || 0, 1, 0); colours(broken, L.colors);
    obj.updateMatrixWorld(true); p.whole(obj.matrixWorld); shown(p.mesh, 0);
    const me = { p, c, heat(v) { rawU.uRaw.value.w = v; }, skin(k, d) { broken.uFx.value.y = k; broken.uFx.value.z = d || 0; broken.uFx.value.w = (clock - me.born) / 1000; }, born: clock, life: L.life || 3500, gone: L.gone || 700, rate: 1, posts: L.posts, walker: null, gravity: L.gravity, loose: false,
      burst(q) { me.loose = true; p.burst(q); }, end() { const i = broke.indexOf(me); if (i >= 0) broke.splice(i, 1); group.remove(p.mesh); p.dispose(); moved = true; } };
    broke.push(me); moved = true; o.wake();
    return me;
  }
  function stepParts(dt) {
    for (let i = broke.length - 1; i >= 0; i--) {
      const b = broke[i], t = clock - b.born; if (t >= b.life) { b.end(); continue; }
      const left = (b.life - t) / b.gone; if (left < 1) b.p.bodies.forEach((w, j) => { w.s = Math.max(0.001, clamp01(left * 1.6 - 0.6 * ((j * 0.37) % 1))); });
      if (b.loose) b.p.step(dt * b.rate, { posts: b.posts, walker: b.walker, gravity: b.gravity, floorY }); else b.p.pose();
      moved = true;
    }
  }

  // ------------------------------------------------------------------ places on a piece
  // Points spread over its skin (in the piece's own space, with the way each faces), for petals, flakes and
  // sparks that come off it. Kept for each shape.
  const spots = new WeakMap();
  function pointsOn(obj, n) {
    let key = null; obj.traverse((m) => { if (!key && m.isMesh) key = m.geometry; }); if (!key) return []; if (spots.has(key)) return spots.get(key);
    obj.updateMatrixWorld(true); const back = new THREE.Matrix4().copy(obj.matrixWorld).invert(), list = [], out = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), rel = new THREE.Matrix4(); let sum = 0;
    obj.traverse((m) => { if (!m.isMesh) return; const g = m.geometry, p = g.attributes.position, ix = g.index, cnt = (ix ? ix.count : p.count) / 3, step = Math.max(1, Math.floor(cnt / 3000)); rel.multiplyMatrices(back, m.matrixWorld); for (let t = 0; t < cnt; t += step) { const at = (k, v) => v.fromBufferAttribute(p, ix ? ix.getX(t * 3 + k) : t * 3 + k).applyMatrix4(rel); at(0, a); at(1, b); at(2, c); b.sub(a); c.sub(a); const ar = b.clone().cross(c), l = ar.length(); if (l < 1e-9) continue; sum += l; list.push([sum, a.clone(), b.clone(), c.clone(), ar.divideScalar(l)]); } });
    for (let i = 0; i < (n || 320); i++) { const v = (i + 0.5) / (n || 320) * sum; let lo = 0, hi = list.length - 1; while (lo < hi) { const w = (lo + hi) >> 1; if (list[w][0] < v) lo = w + 1; else hi = w; } const e = list[lo]; let u = (i * 0.618034) % 1, w = (i * 0.414214) % 1; if (u + w > 1) { u = 1 - u; w = 1 - w; } out.push({ p: e[1].clone().addScaledVector(e[2], u).addScaledVector(e[3], w), n: e[4] }); }
    out.sort((p, q) => q.p.y - p.p.y); spots.set(key, out);
    return out;
  }

  // ------------------------------------------------------------------ driving it
  // The effects have a clock of their own (ms, and T in seconds), so a moment can run in slow motion.
  let onTick = null, clock = 1, T = 0, moved = false, last = 0, slowTo = 1, slowFor = 0, rate = 1, pace = 1;
  const winds = [];
  // time runs at r (0.3: slow) for ms of real time, then picks up again
  function slow(r, ms) { slowTo = r; slowFor = ms; rate = r; }
  function step(now) {
    let real = last && now >= last && now - last < 400 ? (now - last) / 1000 : 1 / 60; last = now; moved = false;
    if (slowFor > 0) { slowFor -= real * 1000; if (slowFor <= 0) slowTo = 1; } rate += (slowTo - rate) * Math.min(1, real * 9); if (Math.abs(slowTo - rate) < 0.01) rate = slowTo;
    real = Math.min(0.1, real) * rate * pace; const n = Math.max(1, Math.ceil(real / 0.034)); let on = false;
    for (let i = 0; i < n; i++) on = tick(real / n, i === n - 1);
    return on;
  }
  function tick(dt, draws) {
    clock += dt * 1000; T += dt;
    for (let i = flashes.length - 1; i >= 0; i--) if (clock - flashes[i].born > flashes[i].life) flashes.splice(i, 1);
    const l = light(); if (l) { fall.at.value.set(l.x, l.y, l.z); fall.color.value.copy(l.color).multiplyScalar(l.power * 0.06); fall.k.value = 1.6 / (l.reach * l.reach); } else fall.color.value.setRGB(0, 0, 0);
    if (o.lights) { const q = o.lights(); sun.value.copy(q.sun); sky.value.copy(q.sky); }
    if (onTick) onTick(dt);
    stepParts(dt); stepBits(dt, winds); stepFilms(dt); if (!draws) return true; stepBolts(); stepTraces(); stepPools(); stepDunes(); stepStrokes(); stepWhirls(); stepJets(); stepVine(); stepFountain();
    const s = spark.m; s.visible = T < spark.until; s.material.uniforms.uT.value = T; if (o.camera) s.material.uniforms.uPx.value = 2.4 * Math.tan(o.camera.fov * Math.PI / 360) / Math.max(1, o.renderer.domElement.height); if (spark.sea) spark.sea.visible = s.visible && s.material.uniforms.uSea.value > 0.01;
    if (spark.from >= 0) { for (const k of ['iO', 'iV', 'iK', 'iC', 'iE']) { const a = spark.a[k]; a.addUpdateRange(spark.from * 4, (spark.to - spark.from + 1) * 4); a.needsUpdate = true; } spark.from = spark.to = -1; }
    return active();
  }
  function light() { let b = null, p = 0; for (const e of flashes) { const s = strength(e); if (s > p) { p = s; b = e; } } return b && p > 0.01 ? { x: b.x, y: b.y, z: b.z, color: tone(b.color), power: p, walls: b.walls, reach: b.reach } : null; }
  const active = () => !unseen && busy();
  const busy = () => T < spark.until || bolts.length > 0 || flashes.length > 0 || broke.length > 0 || traces.some((m) => m.visible) || pools.some((p) => p.m.visible) || (!!dune && dune.m.visible) || strokes.some((k) => k.m.visible) || whirls.some((w) => w.m.visible) || jets.length > 0 || !!vine || !!fount || Object.values(films).some((f) => f.list.length) || Object.values(bits).some((b) => b.list.length);
  // everything that is there fades within ms (a tap ends a celebration)
  function calm(ms) {
    for (const id in films) for (const q of films[id].list) { const t = clock - q.born; if (q.life - t > ms) { q.a *= q.fadeOut ? 1 : 1; q.life = t + ms; q.fadeOut = Math.min(1, ms / q.life); } }
    for (const k in bits) for (const b of bits[k].list) { const t = clock - b.born; if (b.life - t > ms) { b.life = t + ms; b.gone = ms; } }
    for (const m of traces) if (m.visible) { const e = m.userData.e, t = clock - e.born; if (e.life - t > ms) { e.life = t + ms; e.fadeOut = ms; } }
    for (const p of pools) if (p.m.visible) { const t = clock - p.e.born; if (p.e.life - t > ms) { p.e.life = t + ms; p.e.dry = ms; } }
    for (const b of broke) { const t = clock - b.born; if (b.life - t > ms) { b.life = t + ms; b.gone = ms; } }
    if (dune && dune.m.visible && dune.e.life - (clock - dune.e.born) > ms) { dune.e.life = clock - dune.e.born + ms; dune.e.go = ms; } for (const k of strokes) if (k.m.visible) { const t = clock - k.e.born; if (k.e.life - t > ms) { k.e.life = t + ms; k.e.fade = ms; } }
    for (const w of whirls) if (w.m.visible) { const t = clock - w.e.born; if (w.e.life - t > ms) { w.e.life = t + ms; w.e.fadeOut = ms; } }
    for (const e of jets) { e.flow = Math.max(0, Math.min(e.flow, clock - e.born)); e.life = Math.min(e.life, clock - e.born + ms); } if (vine && vine.life - (clock - vine.born) > ms) { vine.life = clock - vine.born + ms; vine.fadeOut = ms; } if (fount && fount.life - (clock - fount.born) > ms) { fount.life = clock - fount.born + ms; fount.sink = ms; }
    for (const f of flashes) { const t = clock - f.born; if (f.life - t > ms) { f.hold = 0; f.rise = Math.min(f.rise, t); f.fade = ms; f.life = f.rise + ms; } }
    for (const b of bolts) b.life = Math.min(b.life, clock - b.born + ms);
    if (spark.until - T > ms / 1000) { for (let i = 0; i < SPARKS; i++) { const born = spark.a.iO.getW(i), life = spark.a.iV.getW(i); if (born > T) spark.a.iO.setW(i, -1e6); else if (born + life - T > ms / 1000) spark.a.iV.setW(i, T - born + ms / 1000); } spark.from = 0; spark.to = SPARKS - 1; spark.until = T + ms / 1000; }
  }
  function clear() {
    flashes.length = 0; bolts.length = 0; for (const id in films) { films[id].list.length = 0; films[id].mesh.visible = false; } for (const k in bits) { bits[k].list.length = 0; bits[k].m.visible = false; bits[k].m.count = 0; } for (const m of traces) m.visible = false; for (const p of pools) p.m.visible = false; if (dune) dune.m.visible = false; for (const k of strokes) k.m.visible = false; for (const w of whirls) w.m.visible = false; jets.length = 0; if (jetM) jetM.visible = false; vine = fount = null; if (vineM) vineM.visible = false; if (fountG) fountG.visible = fountC.visible = false; while (broke.length) broke[0].end();
    slowFor = 0; slowTo = rate = 1; spark.until = 0; spark.a.iO.array.fill(-1e6); spark.from = 0; spark.to = SPARKS - 1; spark.m.visible = false; if (spark.sea) spark.sea.visible = false; spark.m.material.uniforms.uSea.value = 0; boltM.visible = false; fall.color.value.setRGB(0, 0, 0); winds.length = 0;
  }
  // ------------------------------------------------------------------ made ready ahead of time
  // A rehearsal: the clock is turned by hand, nothing shows and next to nothing of everything is made, but
  // afterwards every mesh, material and picture the effect draws with is there (elements3d.js, rehearse).
  const practice = { on() { unseen = true; group.visible = false; }, tick(dt) { tick(dt, true); }, off() { clear(); unseen = false; group.visible = true; } };
  // What one kind of piece needs when it is taken: its skins, and the parts it breaks into (once it is cut). Gives meshes to
  // compile and to draw once unseen, and how to put them away again.
  function costume(obj, key, two) {
    const g = new THREE.Group(), ends = [], c = key && cuttings.get(key), seen = new Set();
    obj.traverse((m) => { if (!m.isMesh || !m.material) return; for (const mt of [].concat(m.material)) for (const way of two ? ['whole', 'half'] : ['whole']) { const k = skinOf(mt, way); if (seen.has(k)) continue; seen.add(k); const x = new THREE.Mesh(m.geometry, k); x.castShadow = true; x.receiveShadow = m.receiveShadow; g.add(x); } });
    if (c) { const p = Break.parts(c, c.mats.map((m) => skinOf(m, 'parts')), rawM); p.pose(); g.add(p.mesh); ends.push(() => p.dispose()); }
    return { group: g, end() { for (const f of ends) f(); } };
  }
  // The kit's own meshes, all shown at once with what little is in them (to be drawn once where nobody looks)
  function parade(draw) { const was = []; group.traverse((m) => { if (m !== group) { was.push([m, m.visible]); m.visible = true; } }); try { draw(group); } finally { for (const [m, v] of was) m.visible = v; } }

  return { glsl: { END, NOISE, STEP }, sun, sky, practice, costume, parade, get unseen() { return unseen; }, THREE, TAU, rnd, clamp01, lerp, smooth, tone, count, amount, group, FILMS, film, play, flash, light, fall, spark: throwSpark, sparks, sea, makeSea, bit, bitKind, bits: (kind) => (bits[kind] ? bits[kind].list : []), bolt, zig, trace, puddle, ripple, dunes, duneAt, makeDunes, stroke, makeStroke, strokes, dress, skinOf, rawM, pointsOn, prepare, work, finish, forget, shatter, cuttings, winds, whirl, makeWhirl, jet, makeJets, grow, makeVine, vinePath, fountain, makeFountain, step, active, calm, clear, makePool, pools, get now() { return clock; }, slow, set pace(v) { pace = v; }, set onTick(f) { onTick = f; }, get rate() { return rate; }, get moved() { return moved; }, Break, set warmParts(f) { warmParts = f; } };
}
if (typeof module !== 'undefined') module.exports = ChacklateFx;
